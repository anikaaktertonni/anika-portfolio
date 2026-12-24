// Tests for api/scores.js with a fake Upstash REST API (no network, no dependencies).
// Run: node tests/scores.test.js
'use strict';
const assert = require('assert');
const path = require('path');

process.env.KV_REST_API_URL = 'https://fake-redis.test';
process.env.KV_REST_API_TOKEN = 'kv-token-for-tests';
process.env.LB_ADMIN_SECRET = 'admin-secret-for-tests';
delete process.env.LB_SECRET; // exercise the fallback to the KV token

// ---------- tiny in-memory Redis that speaks the Upstash REST format ----------
const db = new Map();
const zset = (k) => { if (!db.has(k)) db.set(k, new Map()); return db.get(k); };
const hash = zset;
const sorted = (k) => [...zset(k).entries()].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
function run(cmd) {
  const [op, ...a] = cmd.map(String);
  switch (op.toUpperCase()) {
    case 'SET': { const nx = a.includes('NX'); if (nx && db.has(a[0])) return null; db.set(a[0], a[1]); return 'OK'; }
    case 'INCR': { const n = Number(db.get(a[0]) || 0) + 1; db.set(a[0], String(n)); return n; }
    case 'DEL': { let n = 0; for (const k of a) if (db.delete(k)) n++; return n; }
    case 'HGET': return hash(a[0]).get(a[1]) ?? null;
    case 'HSET': { const h = hash(a[0]); const isNew = !h.has(a[1]); h.set(a[1], a[2]); return isNew ? 1 : 0; }
    case 'ZADD': {
      let i = 1, gt = false; if (a[i] === 'GT') { gt = true; i++; }
      const z = zset(a[0]), s = Number(a[i]), m = a[i + 1];
      if (!z.has(m)) { z.set(m, s); return 1; }
      if (!gt || s > z.get(m)) z.set(m, s); return 0;
    }
    case 'ZSCORE': { const z = zset(a[0]); return z.has(a[1]) ? String(z.get(a[1])) : null; }
    case 'ZREM': { const z = zset(a[0]); let n = 0; for (const m of a.slice(1)) if (z.delete(m)) n++; return n; }
    case 'ZCARD': return zset(a[0]).size;
    case 'ZREMRANGEBYRANK': {
      const list = sorted(a[0]); const len = list.length;
      let s = Number(a[1]), e = Number(a[2]); if (s < 0) s += len; if (e < 0) e += len;
      let n = 0; for (let i = Math.max(0, s); i <= Math.min(e, len - 1); i++) { zset(a[0]).delete(list[i][0]); n++; }
      return n;
    }
    case 'ZREVRANK': { const list = sorted(a[0]).reverse(); const i = list.findIndex((x) => x[0] === a[1]); return i < 0 ? null : i; }
    case 'ZRANGE': return sorted(a[0]).map((x) => x[0]);
    case 'ZREVRANGE': {
      const list = sorted(a[0]).reverse().slice(Number(a[1]), Number(a[2]) + 1);
      return a.includes('WITHSCORES') ? list.flatMap(([m, s]) => [m, String(s)]) : list.map((x) => x[0]);
    }
    default: throw new Error('fake redis: unsupported ' + op);
  }
}
let redisCalls = 0;
global.fetch = async (url, opts) => {
  redisCalls++;
  assert.strictEqual(opts.headers.Authorization, 'Bearer kv-token-for-tests');
  const body = JSON.parse(opts.body);
  const p = new URL(url).pathname;
  let out;
  if (p === '/multi-exec' || p === '/pipeline') out = body.map((c) => ({ result: run(c) }));
  else out = { result: run(body) };
  return { ok: true, status: 200, json: async () => out };
};

// ---------- fake clock ----------
let now = 1_800_000_000_000;
Date.now = () => now;
const later = (sec) => { now += sec * 1000; };

// ---------- request helpers ----------
const handler = require(path.join(__dirname, '..', 'api', 'scores.js'));
let ipCounter = 0;
async function call({ method = 'POST', body, query = {}, headers = {}, rawBody, ip } = {}) {
  const res = { code: 0, headers: {}, data: null,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    status(c) { this.code = c; return this; },
    json(d) { this.data = d; return this; } };
  const req = {
    method, query,
    headers: { host: 'anikatonni.vercel.app', origin: 'https://anikatonni.vercel.app', 'content-type': 'application/json', 'x-real-ip': ip || '10.0.0.' + (++ipCounter % 250), ...headers },
  };
  // behave like Vercel's lazy body parser, which throws on bad JSON
  Object.defineProperty(req, 'body', { get() { if (rawBody !== undefined) return JSON.parse(rawBody); return body; } });
  await handler(req, res);
  return res;
}
const start = async (game, extra) => (await call({ body: { action: 'start', game }, ...extra })).data.token;
const PID_A = 'browserAAAA1111', PID_B = 'browserBBBB2222';

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('valid run is accepted and shows on the board', async () => {
  const token = await start('catch');
  assert.ok(token && token.includes('.'));
  later(90);
  const r = await call({ body: { game: 'catch', name: 'Toni', score: 4200, token, pid: PID_A } });
  assert.strictEqual(r.code, 200, JSON.stringify(r.data));
  assert.strictEqual(r.data.rank, 1);
  assert.deepStrictEqual(r.data.top, [{ name: 'Toni', score: 4200 }]);
  const g = await call({ method: 'GET', query: { game: 'catch' } });
  assert.strictEqual(g.code, 200);
  assert.deepStrictEqual(g.data.top, [{ name: 'Toni', score: 4200 }]);
  assert.match(g.headers['cache-control'], /s-maxage=\d+/);
});

test('spoofed score (too high for the time played) is rejected', async () => {
  const token = await start('catch');
  later(5);
  const r = await call({ body: { game: 'catch', name: 'Cheater', score: 999999, token, pid: PID_B } });
  assert.strictEqual(r.code, 422);
  assert.strictEqual(r.data.error, 'score');
  const m = await start('memory');
  later(3);
  const r2 = await call({ body: { game: 'memory', name: 'Cheater', score: 50000, token: m, pid: PID_B } });
  assert.strictEqual(r2.code, 422);
});

test('score without a token, or with a forged / wrong game token, is rejected', async () => {
  const none = await call({ body: { game: 'catch', name: 'NoToken', score: 100, pid: PID_B } });
  assert.strictEqual(none.code, 400);
  const real = await start('catch');
  const [payload, sig] = real.split('.');
  const forgedPayload = Buffer.from(JSON.stringify({ v: 1, g: 'catch', n: 'x', t: now - 3600e3 })).toString('base64').replace(/=+$/, '');
  const forged = await call({ body: { game: 'catch', name: 'Forger', score: 100, token: forgedPayload + '.' + sig, pid: PID_B } });
  assert.strictEqual(forged.code, 400);
  const tampered = await call({ body: { game: 'catch', name: 'Forger', score: 100, token: payload + '.' + sig.slice(0, -2) + 'AA', pid: PID_B } });
  assert.strictEqual(tampered.code, 400);
  const wrongGame = await call({ body: { game: 'memory', name: 'Forger', score: 100, token: real, pid: PID_B } });
  assert.strictEqual(wrongGame.code, 400);
});

test('a token works once', async () => {
  const token = await start('memory');
  later(120);
  const first = await call({ body: { game: 'memory', name: 'Once', score: 3000, token, pid: PID_B } });
  assert.strictEqual(first.code, 200, JSON.stringify(first.data));
  const again = await call({ body: { game: 'memory', name: 'Once', score: 3100, token, pid: PID_B } });
  assert.strictEqual(again.code, 409);
  assert.strictEqual(again.data.reason, 'used');
});

test('expired token is rejected', async () => {
  const token = await start('catch');
  later(4 * 3600);
  const r = await call({ body: { game: 'catch', name: 'Late', score: 100, token, pid: PID_B } });
  assert.strictEqual(r.code, 400);
  assert.strictEqual(r.data.reason, 'expired');
});

test('names are cleaned: NFKC, invisible and bidi characters, markup, length', async () => {
  const { cleanName } = handler._test;
  assert.strictEqual(cleanName('  Ｔｏｎｉ  '), 'Toni');
  assert.strictEqual(cleanName('To\u200Bni\u202E'), 'Toni');
  assert.strictEqual(cleanName('<script>alert(1)</script>'), 'scriptalert(1)/s');
  assert.strictEqual(cleanName('a#b'), 'ab');
  assert.strictEqual(cleanName('line\nbreak\ttab'), 'linebreaktab');
  assert.strictEqual(Array.from(cleanName('💜'.repeat(30))).length, 16);
  const token = await start('catch');
  later(60);
  const r = await call({ body: { game: 'catch', name: '  <b>Mo\u200Bchi</b>  ', score: 900, token, pid: 'browserCCCC3333' } });
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.data.name, 'bMochi/b');
});

test('bad names are blocked, the token stays usable for a second try', async () => {
  const { isBlocked } = handler._test;
  for (const bad of ['fuck', 'FuCk3r', 'sh1t', 'f u c k', 'ｆｕｃｋ', 'khanki', 'admin', 'a\u200Bdmin', 'b!tch', 'Madarchod']) {
    assert.ok(isBlocked(handler._test.cleanName(bad)), 'should block ' + bad);
  }
  for (const ok of ['Toni', 'Nazia', 'Hancock', 'grape', 'Iqbal', 'class act', 'Dennis', 'Mochi 💜', 'Raafi']) {
    assert.ok(!isBlocked(handler._test.cleanName(ok)), 'should allow ' + ok);
  }
  const token = await start('catch');
  later(60);
  const r = await call({ body: { game: 'catch', name: 'sh1thead', score: 800, token, pid: 'browserDDDD4444' } });
  assert.strictEqual(r.code, 422);
  assert.strictEqual(r.data.error, 'name');
  const retry = await call({ body: { game: 'catch', name: 'Shy', score: 800, token, pid: 'browserDDDD4444' } });
  assert.strictEqual(retry.code, 200);
});

test('unique members: same name on two browsers = two rows, renaming keeps one row with the best score', async () => {
  for (const [pid, score] of [['browserEEEE5555', 1000], ['browserFFFF6666', 1500]]) {
    const token = await start('memory'); later(120);
    const r = await call({ body: { game: 'memory', name: 'Same', score, token, pid } });
    assert.strictEqual(r.code, 200);
  }
  let g = await call({ method: 'GET', query: { game: 'memory' } });
  assert.strictEqual(g.data.top.filter((x) => x.name === 'Same').length, 2);
  const token = await start('memory'); later(120);
  const r = await call({ body: { game: 'memory', name: 'Renamed', score: 200, token, pid: 'browserEEEE5555' } });
  assert.strictEqual(r.code, 200);
  g = await call({ method: 'GET', query: { game: 'memory' } });
  assert.strictEqual(g.data.top.filter((x) => x.name === 'Same').length, 1);
  assert.deepStrictEqual(g.data.top.find((x) => x.name === 'Renamed'), { name: 'Renamed', score: 1000 });
  assert.ok(!g.data.top.some((x) => x.name.includes('#')));
});

test('board keeps only the top 100', async () => {
  for (let i = 0; i < 110; i++) run(['ZADD', 'lb:catch', 'GT', String(10 + i), `bot${i}#browser${String(i).padStart(8, '0')}`]);
  const token = await start('catch'); later(30);
  const r = await call({ body: { game: 'catch', name: 'Trim', score: 50, token, pid: 'browserGGGG7777' } });
  assert.strictEqual(r.code, 200);
  assert.strictEqual(run(['ZCARD', 'lb:catch']), 100);
});

test('rate limit: 13th submit in a minute from one IP gets 429', async () => {
  const ip = '10.9.9.9';
  const codes = [];
  for (let i = 0; i < 13; i++) {
    const token = await start('catch'); later(1);
    codes.push((await call({ ip, body: { game: 'catch', name: 'Spam', score: 10, token, pid: 'browserHHHH8888' } })).code);
  }
  assert.deepStrictEqual(codes.slice(0, 12).every((c) => c === 200), true, codes.join(','));
  assert.strictEqual(codes[12], 429);
});

test('origin check, bad JSON, bad content type, bad method', async () => {
  const evil = await call({ body: { action: 'start', game: 'catch' }, headers: { origin: 'https://evil.example' } });
  assert.strictEqual(evil.code, 403);
  const noOrigin = await call({ body: { action: 'start', game: 'catch' }, headers: { origin: '' } });
  assert.strictEqual(noOrigin.code, 403);
  const preview = await call({ body: { action: 'start', game: 'catch' }, headers: { host: 'anika-git-x.vercel.app', origin: 'https://anika-git-x.vercel.app' } });
  assert.strictEqual(preview.code, 200);
  const bad = await call({ rawBody: '{not json' });
  assert.strictEqual(bad.code, 400);
  assert.strictEqual(bad.data.error, 'bad json');
  const text = await call({ body: { action: 'start', game: 'catch' }, headers: { 'content-type': 'text/plain' } });
  assert.strictEqual(text.code, 415);
  const badGame = await call({ method: 'GET', query: { game: 'tetris' } });
  assert.strictEqual(badGame.code, 400);
  const put = await call({ method: 'PUT' });
  assert.strictEqual(put.code, 405);
});

test('admin DELETE needs the secret header', async () => {
  const no = await call({ method: 'DELETE', query: { game: 'memory', name: 'Renamed' } });
  assert.strictEqual(no.code, 403);
  const wrong = await call({ method: 'DELETE', query: { game: 'memory', name: 'Renamed' }, headers: { 'x-admin-secret': 'nope' } });
  assert.strictEqual(wrong.code, 403);
  const ok = await call({ method: 'DELETE', query: { game: 'memory', name: 'renamed' }, headers: { 'x-admin-secret': 'admin-secret-for-tests' } });
  assert.strictEqual(ok.code, 200);
  assert.deepStrictEqual(ok.data.removed, ['Renamed']);
  const g = await call({ method: 'GET', query: { game: 'memory' } });
  assert.ok(!g.data.top.some((x) => x.name === 'Renamed'));
});

test('ceilings are generous for real play and grow with time', async () => {
  const { catchCeiling, memoryCeiling } = handler._test;
  assert.ok(catchCeiling(60) > catchCeiling(30) && catchCeiling(30) > catchCeiling(5));
  assert.ok(memoryCeiling(60) > memoryCeiling(30));
  assert.ok(catchCeiling(10) < 5000, 'a 10 second run cannot claim 5000');
  assert.ok(memoryCeiling(10) < 10000, 'a 10 second memory run cannot claim 10000');
});

test('rush (Lavender Rush) runs are accepted, spoofed ones are not', async () => {
  const token = await start('rush');
  assert.ok(token);
  later(95);
  const ok = await call({ body: { game: 'rush', name: 'Bear', score: 6400, token, pid: 'browserRUSH0001' } });
  assert.strictEqual(ok.code, 200, JSON.stringify(ok.data));
  assert.deepStrictEqual(ok.data.top, [{ name: 'Bear', score: 6400 }]);
  const g = await call({ method: 'GET', query: { game: 'rush' } });
  assert.deepStrictEqual(g.data.top, [{ name: 'Bear', score: 6400 }]);
  // too high for 6 seconds of play
  const t2 = await start('rush');
  later(6);
  const bad = await call({ body: { game: 'rush', name: 'Spoof', score: 250000, token: t2, pid: 'browserRUSH0002' } });
  assert.strictEqual(bad.code, 422);
  // a rush token cannot be used for another game, and the other way round
  const t3 = await start('rush');
  later(30);
  const cross = await call({ body: { game: 'catch', name: 'Cross', score: 100, token: t3, pid: 'browserRUSH0003' } });
  assert.strictEqual(cross.code, 400);
  const t4 = await start('memory');
  later(30);
  const cross2 = await call({ body: { game: 'rush', name: 'Cross', score: 100, token: t4, pid: 'browserRUSH0003' } });
  assert.strictEqual(cross2.code, 400);
});

test('rush ceiling is generous for real play, grows with time and stops quick spoofs', async () => {
  const { rushCeiling } = handler._test;
  assert.ok(rushCeiling(60) > rushCeiling(30) && rushCeiling(30) > rushCeiling(5));
  assert.ok(rushCeiling(10) < 30000, 'a 10 second run cannot claim 30000');
  // strong real runs seen in play testing (autopilot with every pickup): ~3.7k at 40 s, ~16k at 60 s with bosses
  assert.ok(rushCeiling(40) > 3700 * 3 && rushCeiling(60) > 16000 * 2);
  // first boss at level 3 is reachable in about 100 s; its 4000 point win must fit
  assert.ok(rushCeiling(120) > 30000);
  for (let s = 1; s < 3600; s += 37) assert.ok(rushCeiling(s + 1) >= rushCeiling(s), 'monotonic at ' + s);
});

test('503 when Redis is not connected (the site then uses local scores)', async () => {
  const keep = process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_URL;
  const r = await call({ method: 'GET', query: { game: 'catch' } });
  assert.strictEqual(r.code, 503);
  process.env.KV_REST_API_URL = keep;
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); }
  }
  console.log(`\n${tests.length - failed}/${tests.length} passed (${redisCalls} fake redis calls)`);
  process.exit(failed ? 1 : 0);
})();
