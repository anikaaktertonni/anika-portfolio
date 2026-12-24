// Shared leaderboard for the games on /projects.
//
// Storage: a free Upstash Redis database connected in Vercel (Storage > Upstash for Redis).
// Vercel adds KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + _TOKEN).
//
// Optional env vars:
//   LB_SECRET        HMAC key for run tokens. Falls back to the Redis token if not set.
//   LB_ADMIN_SECRET  value for the x-admin-secret header on DELETE. Falls back to LB_SECRET.
//                    If neither is set, DELETE is disabled.
//   LB_ORIGINS       extra allowed origins, comma separated (e.g. https://anika.example).
//
// API
//   GET    /api/scores?game=catch            top 10 for a game: catch, memory or rush (CDN cached briefly)
//   POST   /api/scores {action:"start",game} returns a signed, single-use run token
//   POST   /api/scores {game,name,score,token,pid}  submit a finished run
//   DELETE /api/scores?game=catch&name=foo   admin: remove entries by display name
//          (or &member=name%23pid, or &pid=..., or &all=1), header x-admin-secret required
//
// Anti-cheat: the token says when the run started (server clock). A score is only
// accepted if it is reachable in that much time (see CEILING below), and each token
// works once. It will not stop a determined cheater, but it stops casual spoofing.

const crypto = require('crypto');

const GAMES = ['catch', 'memory', 'rush'];
const TOP_N = 10;            // returned to the browser
const KEEP_N = 100;          // kept in Redis
const MAX_RUN_MS = 3 * 60 * 60 * 1000; // a token is valid for 3 hours
const HARD_CAP = 5000000;
const RL_SUBMIT = 12;        // submits per IP per minute
const RL_START = 40;         // run tokens per IP per minute

function env() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const secret = process.env.LB_SECRET || token;
  const admin = process.env.LB_ADMIN_SECRET || process.env.LB_SECRET || '';
  return { url, token, secret, admin };
}

// ---------- redis over REST ----------
async function call(path, body) {
  const { url, token } = env();
  const r = await fetch(url.replace(/\/$/, '') + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok && !Array.isArray(j)) throw new Error((j && j.error) || 'redis http ' + r.status);
  return j;
}
async function redis(cmd) {
  const j = await call('', cmd);
  if (j.error) throw new Error(j.error);
  return j.result;
}
// MULTI/EXEC: all commands run atomically, results in order
async function tx(cmds) {
  const j = await call('/multi-exec', cmds);
  if (!Array.isArray(j)) throw new Error((j && j.error) || 'tx failed');
  return j.map((x) => {
    if (x.error) throw new Error(x.error);
    return x.result;
  });
}

// ---------- score ceilings (derived from js/game-catch.js, js/game-memory.js and js/rush/config.js) ----------
// Both functions return the most points a very strong player could have after `sec`
// seconds since the run token was issued. They are deliberately generous.
//
// Catch: items spawn every spawn*(0.7..1.3) s, spawn = max(0.3, 0.95*0.88^(L-1)),
// with an extra drop chance from level 8. A share `bad` of drops are clouds/bolts
// (never points). Good drops average 14.4 base points (hearts 10, mics 15, mochi 30,
// stars 20, lives 5). Combo multiplier tops out at x4, double points makes it x8 for
// 8 s at a time. Level factor 1 + (L-1)*0.1, plus L*50 on each level up (14 catches).
// The bound assumes every good drop is caught, drops come 15% faster than average,
// each is worth 18 base points at an x5 multiplier, then adds 50% and 500 on top.
function catchCeiling(sec) {
  let t = 0.6, L = 1, inLevel = 0, score = 0;
  for (let guard = 0; guard < 200000; guard++) {
    const spawn = Math.max(0.3, 0.95 * Math.pow(0.88, L - 1));
    const extra = L >= 8 ? Math.min(0.35, (L - 7) * 0.1) : 0;
    const bad = Math.min(0.42, 0.1 + L * 0.035);
    const goodPerSec = ((1 + extra) * (1 - bad)) / (spawn * 0.85);
    t += 1 / goodPerSec;
    if (t > sec) break;
    score += 18 * 5 * (1 + (L - 1) * 0.1);
    if (++inLevel >= 14) { L++; inLevel = 0; score += L * 50; }
  }
  return Math.ceil(score * 1.5 + 500);
}

// Memory: a pair is worth 100 * combo (max x4) * (1 + (L-1)*0.15). Clearing a level adds
// ceil(timeLeft)*10 + L*150. Every level starts locked while cards deal and show
// (0.5 + cards*0.022 + peek + 0.6 s), and the next level needs a click on "next".
// The bound assumes x4 on every pair, a full time bonus, and a superhuman 0.25 s per
// pair (two clicks), then adds 15% and 300 on top.
const MEM_LEVELS = [[3, 2, 25, 1.6], [4, 3, 45, 1.8], [4, 4, 60, 1.8], [5, 4, 70, 1.4], [6, 4, 80, 1.2], [6, 5, 95, 1.0], [6, 6, 110, 0.9]];
function memCfg(L) {
  if (L <= MEM_LEVELS.length) return MEM_LEVELS[L - 1];
  const extra = L - MEM_LEVELS.length;
  return [6, 6, Math.max(60, 110 - extra * 8), Math.max(0.6, 0.9 - extra * 0.05)];
}
function memoryCeiling(sec) {
  let t = 0, L = 1, score = 0;
  for (let guard = 0; guard < 100000; guard++) {
    const [c, r, time, peek] = memCfg(L);
    const cards = c * r, pairs = cards / 2, lf = 1 + (L - 1) * 0.15;
    const locked = 0.5 + cards * 0.022 + peek + 0.6;
    const play = pairs * 0.25;
    if (t + locked + play > sec) {
      const done = Math.max(0, Math.min(pairs, Math.floor((sec - t - locked) / 0.25)));
      score += done * 400 * lf;
      break;
    }
    score += pairs * 400 * lf + time * 10 + L * 150;
    t += locked + play + 0.7 + 0.3;
    L++;
  }
  return Math.ceil(score * 1.15 + 300);
}
// Rush (Lavender Rush, js/rush/*): a 3D runner. Levels are LEVEL_LEN = 520 world units long
// and speed is min(38, 15 + (L-1)*1.6 + bosses*1.4) units/s; a coffee boost adds x1.55 for
// 4.2 s at most every 13 s, so the bound runs 25% faster than that all the time.
// Points per second while running are bounded by:
//   distance  0.5/unit, x2 power, x2 more while boosted          -> 2 * v
//   hearts    10 x chain (max x5) x2 power, one heart per 4 units
//             of track (play tests average one per 10 units)      -> v/4 * 100
//   the rest  Mochi, themed extras, skill bonuses, pops, smashes  -> 160
// Each level up adds 150*L (x2). Every 3rd level ends in a boss: 70 units of empty road,
// a 2.4 s intro, then hp / (twice the max bolt rate of 4.2/s) seconds at the very least,
// 1.6 s of victory, and 2000 * cycle (x2) for the win. Bosses have 40/32/42/48 hp, x1.45
// more each cycle. Rare extras are added on top: golden Mochi (+1000 x2, one a minute),
// golden Mochi runs (10 x 250 x2, one per two minutes) and portals (+500 x2 every 50 s).
// The result is padded by 30% and 3000 points.
const RUSH_HP = [40, 32, 42, 48];
function rushCeiling(sec) {
  let t = 0, L = 1, bosses = 0, score = 0;
  const rate = (v) => 2 * v + (v / 4) * 100 + 160;
  for (let guard = 0; guard < 10000 && t < sec; guard++) {
    const v = Math.min(38, 15 + (L - 1) * 1.6 + bosses * 1.4) * 1.25;
    const lt = 520 / v;
    if (t + lt >= sec) { score += rate(v) * (sec - t); t = sec; break; }
    score += rate(v) * lt; t += lt;
    score += 150 * (L + 1) * 2;
    if (L % 3 === 0) {
      const cycle = Math.floor(bosses / 4) + 1;
      const hp = RUSH_HP[bosses % 4] * (1 + (cycle - 1) * 0.45);
      const bt = 70 / v + 2.4 + hp / 8.4 + 1.6;
      const used = Math.min(bt, sec - t);
      score += rate(v) * used + 84 * used;
      t += used;
      if (used < bt) break;
      score += 2000 * cycle * 2;
      bosses++;
    }
    L++;
  }
  const extras = 2000 * (1 + sec / 60) + 5000 * (1 + sec / 120) + 1000 * (1 + sec / 50);
  return Math.ceil((score + extras) * 1.3 + 3000);
}
const CEILING = { catch: catchCeiling, memory: memoryCeiling, rush: rushCeiling };

// ---------- run tokens ----------
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
function sign(data) { return b64u(crypto.createHmac('sha256', env().secret).update(data).digest()); }
function makeToken(game, now) {
  const payload = b64u(JSON.stringify({ v: 1, g: game, n: b64u(crypto.randomBytes(16)), t: now }));
  return payload + '.' + sign(payload);
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function readToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || parts[0].length > 400) return null;
  if (!safeEqual(sign(parts[0]), parts[1])) return null;
  try {
    const p = JSON.parse(unb64u(parts[0]).toString('utf8'));
    if (p.v !== 1 || !GAMES.includes(p.g) || typeof p.n !== 'string' || !Number.isFinite(p.t)) return null;
    return p;
  } catch (e) { return null; }
}

// ---------- names ----------
// Profanity and slur roots (English + romanised Bangla). Matched after lowercasing,
// undoing common look-alike swaps and dropping everything that is not a letter.
const BLOCK_ANYWHERE = [
  'fuck', 'fuk', 'shit', 'cunt', 'nigg', 'nigga', 'faggot', 'fagot', 'whore', 'slut', 'bitch', 'rapist',
  'porn', 'pussy', 'penis', 'vagina', 'asshole', 'bastard', 'retard', 'dildo', 'boob', 'hitler', 'kkk',
  'motherf', 'wank', 'twat', 'jizz', 'horny', 'nude', 'sexy', 'onlyfans',
  'khanki', 'magir', 'chudi', 'choda', 'chodna', 'bokachod', 'banchod', 'bainchod', 'bhenchod', 'madarchod', 'motherchod',
  'haramjada', 'haramzada', 'haramjadi', 'kuttarbaccha', 'kuttarbacha', 'shuorerbaccha', 'shuyorer', 'gandu', 'baal', 'bessha', 'beshya',
];
const BLOCK_EXACT = ['ass', 'rape', 'nazi', 'cock', 'cocks', 'cum', 'sex', 'tit', 'tits', 'fag', 'kys', 'magi', 'bal', 'dick', 'admin', 'moderator', 'anikaofficial'];
const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't' };

function cleanName(raw) {
  let s = String(raw == null ? '' : raw).normalize('NFKC');
  // control, format (zero width, bidi overrides), surrogates on their own, private use, line/para separators
  s = s.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Zl}\p{Zp}]/gu, '');
  s = s.replace(/[<>"'`\\#{}[\]]/g, '');   // markup-ish characters and our member separator
  s = s.replace(/\p{M}{3,}/gu, '');        // stacked combining marks ("zalgo")
  s = s.replace(/\s+/g, ' ').trim();
  s = Array.from(s).slice(0, 16).join('').trim();
  return s;
}
function isBlocked(name) {
  const lower = name.toLowerCase();
  const swapped = Array.from(lower).map((c) => LEET[c] || c).join('');
  const letters = swapped.normalize('NFKD').replace(/[^a-z]/g, '');
  const squashed = letters.replace(/(.)\1+/g, '$1');
  if (!letters) return false;
  for (const w of BLOCK_ANYWHERE) if (letters.includes(w) || squashed.includes(w)) return true;
  const words = swapped.normalize('NFKD').split(/[^a-z]+/).filter(Boolean);
  for (const w of BLOCK_EXACT) if (letters === w || squashed === w || words.includes(w)) return true;
  return false;
}
const displayName = (member) => String(member).replace(/#[^#]*$/, '');

// ---------- helpers ----------
function send(res, code, obj, cache) {
  res.setHeader('Cache-Control', cache || 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(code).json(obj);
}
function clientIp(req) {
  const h = req.headers || {};
  return String(h['x-real-ip'] || (h['x-forwarded-for'] || '').split(',')[0] || 'x').trim().slice(0, 64) || 'x';
}
function originOk(req) {
  const h = req.headers || {};
  const origin = h.origin || '';
  if (!origin) return false;
  let host;
  try { host = new URL(origin).host; } catch (e) { return false; }
  const self = String(h['x-forwarded-host'] || h.host || '').split(',')[0].trim();
  if (self && host === self) return true;
  const extra = String(process.env.LB_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const allowed = ['https://anikatonni.vercel.app', ...extra];
  if (process.env.VERCEL_URL) allowed.push('https://' + process.env.VERCEL_URL);
  return allowed.includes(origin);
}
function readBody(req) {
  // Vercel parses JSON bodies lazily and throws on bad JSON, so guard every access.
  let b;
  try { b = req.body; } catch (e) { return { bad: true }; }
  if (b == null || b === '') return { body: {} };
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') {
    if (b.length > 4096) return { bad: true };
    try { b = JSON.parse(b); } catch (e) { return { bad: true }; }
  }
  if (typeof b !== 'object' || Array.isArray(b)) return { bad: true };
  return { body: b };
}
async function rateLimited(key, limit) {
  const k = 'rl:' + key;
  const [, n] = await tx([['SET', k, '0', 'EX', '60', 'NX'], ['INCR', k]]);
  return Number(n) > limit;
}
function toTop(raw) {
  const top = [];
  for (let i = 0; i + 1 < (raw || []).length; i += 2) top.push({ name: displayName(raw[i]), score: Number(raw[i + 1]) });
  return top;
}

// ---------- handler ----------
async function handler(req, res) {
  const { url, token } = env();
  if (!url || !token) return send(res, 503, { error: 'leaderboard not connected' });
  const method = req.method || 'GET';
  try {
    if (method === 'GET' || method === 'HEAD') {
      const game = String((req.query && req.query.game) || '');
      if (!GAMES.includes(game)) return send(res, 400, { error: 'bad game' });
      const raw = await redis(['ZREVRANGE', `lb:${game}`, 0, TOP_N - 1, 'WITHSCORES']);
      return send(res, 200, { top: toTop(raw) }, 'public, max-age=0, s-maxage=15, stale-while-revalidate=60');
    }

    if (method === 'POST') {
      if (!originOk(req)) return send(res, 403, { error: 'origin' });
      const ct = String((req.headers && req.headers['content-type']) || '');
      if (!/application\/json/i.test(ct)) return send(res, 415, { error: 'json only' });
      const { body, bad } = readBody(req);
      if (bad) return send(res, 400, { error: 'bad json' });
      const ip = clientIp(req);
      const game = String(body.game || '');
      if (!GAMES.includes(game)) return send(res, 400, { error: 'bad game' });

      if (body.action === 'start') {
        if (await rateLimited('start:' + ip, RL_START)) return send(res, 429, { error: 'slow down' });
        const now = Date.now();
        const tok = makeToken(game, now);
        const nonce = readToken(tok).n;
        await redis(['SET', `run:${nonce}`, game, 'EX', String(Math.ceil(MAX_RUN_MS / 1000)), 'NX']);
        return send(res, 200, { token: tok });
      }

      // submit
      const name = cleanName(body.name);
      if (!name) return send(res, 400, { error: 'name', reason: 'empty' });
      if (isBlocked(name)) return send(res, 422, { error: 'name', reason: 'blocked' });
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,32}$/.test(pid)) return send(res, 400, { error: 'pid' });
      const score = Number(body.score);
      if (!Number.isInteger(score) || score < 1 || score > HARD_CAP) return send(res, 400, { error: 'score', reason: 'range' });
      const run = readToken(body.token);
      if (!run || run.g !== game) return send(res, 400, { error: 'token', reason: 'invalid' });
      const now = Date.now();
      const age = now - run.t;
      if (age < 0 || age > MAX_RUN_MS) return send(res, 400, { error: 'token', reason: 'expired' });
      if (await rateLimited('submit:' + ip, RL_SUBMIT)) return send(res, 429, { error: 'slow down' });
      // single use: DEL returns 1 only for the first caller
      const fresh = await redis(['DEL', `run:${run.n}`]);
      if (Number(fresh) !== 1) return send(res, 409, { error: 'token', reason: 'used' });
      const limit = CEILING[game](age / 1000);
      if (score > limit) return send(res, 422, { error: 'score', reason: 'too high for run time' });

      const key = `lb:${game}`, who = `lbwho:${game}`;
      const member = `${name}#${pid}`;
      const old = await redis(['HGET', who, pid]);
      let best = score;
      const cmds = [];
      if (old && old !== member) {
        const oldScore = await redis(['ZSCORE', key, old]);
        if (oldScore != null) best = Math.max(best, Number(oldScore));
        cmds.push(['ZREM', key, old]);
      }
      cmds.push(['HSET', who, pid, member]);
      cmds.push(['ZADD', key, 'GT', String(best), member]);
      cmds.push(['ZREMRANGEBYRANK', key, '0', String(-(KEEP_N + 1))]);
      cmds.push(['ZREVRANK', key, member]);
      cmds.push(['ZREVRANGE', key, '0', String(TOP_N - 1), 'WITHSCORES']);
      const out = await tx(cmds);
      const rank = out[out.length - 2];
      return send(res, 200, { ok: true, name, rank: rank == null ? null : Number(rank) + 1, top: toTop(out[out.length - 1]) });
    }

    if (method === 'DELETE') {
      const { admin } = env();
      const given = (req.headers && req.headers['x-admin-secret']) || '';
      if (!admin || !given || !safeEqual(given, admin)) return send(res, 403, { error: 'forbidden' });
      const q = req.query || {};
      const game = String(q.game || '');
      if (!GAMES.includes(game)) return send(res, 400, { error: 'bad game' });
      const key = `lb:${game}`, who = `lbwho:${game}`;
      if (q.all === '1') { await tx([['DEL', key], ['DEL', who]]); return send(res, 200, { ok: true, removed: 'all' }); }
      const members = await redis(['ZRANGE', key, '0', '-1']) || [];
      const target = q.name ? String(q.name).normalize('NFKC').toLowerCase() : null;
      const hit = members.filter((m) =>
        (q.member && m === String(q.member)) ||
        (q.pid && m.endsWith('#' + String(q.pid))) ||
        (target && displayName(m).toLowerCase() === target));
      if (hit.length) await redis(['ZREM', key, ...hit]);
      return send(res, 200, { ok: true, removed: hit.map(displayName) });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'leaderboard error' });
  }
}

module.exports = handler;
module.exports._test = { cleanName, isBlocked, catchCeiling, memoryCeiling, rushCeiling, makeToken, readToken };
