// Shared leaderboard for the games on /projects.
// Needs a free Upstash Redis database connected in Vercel (Storage > Upstash for Redis).
// Vercel then adds KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + _TOKEN) for us.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const GAMES = { catch: 100000, memory: 100000 };

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

function clean(name) {
  return String(name || '').replace(/[<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'leaderboard not connected' });
  try {
    if (req.method === 'GET') {
      const game = String(req.query.game || '');
      if (!GAMES[game]) return res.status(400).json({ error: 'bad game' });
      const raw = await redis(['ZREVRANGE', `lb:${game}`, 0, 9, 'WITHSCORES']);
      const top = [];
      for (let i = 0; i < raw.length; i += 2) top.push({ name: raw[i], score: Number(raw[i + 1]) });
      return res.status(200).json({ top });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const game = String(body.game || '');
      const name = clean(body.name);
      const score = Math.floor(Number(body.score));
      if (!GAMES[game] || !name || !Number.isFinite(score) || score < 1 || score > GAMES[game]) return res.status(400).json({ error: 'bad score' });
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
      const n = await redis(['INCR', `rl:${ip}`]);
      if (n === 1) await redis(['EXPIRE', `rl:${ip}`, 60]);
      if (n > 12) return res.status(429).json({ error: 'slow down' });
      await redis(['ZADD', `lb:${game}`, 'GT', score, name]);
      const rank = await redis(['ZREVRANK', `lb:${game}`, name]);
      return res.status(200).json({ ok: true, rank: rank == null ? null : rank + 1 });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: 'leaderboard error' });
  }
};
