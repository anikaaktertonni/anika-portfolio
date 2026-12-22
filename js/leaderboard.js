// Leaderboard helper: tries the shared online board first, falls back to this device.
// Flow: LB.startRun(game) when a run starts (gets a signed one-time token from the
// server), then LB.submit(game, name, score) when the player saves their score.
// If the API is missing or down, everything still works with scores kept on this device.
const LB = (() => {
  const API = '/api/scores';
  const MAX_LOCAL = 10;

  // ---------- safe storage ----------
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { window.localStorage.removeItem(k); } catch (e) {} },
  };
  const cleanLocalName = (n) => n == null ? '' : Array.from(String(n).normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/[<>"'`\\#]/g, '').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim();
  const validEntry = (x) => x && typeof x.name === 'string' && x.name.trim() && Number.isFinite(Number(x.score)) && Number(x.score) > 0;

  const localKey = (g) => 'lb-' + g;
  function readLocal(g) {
    const raw = store.get(localKey(g));
    if (!raw) return [];
    try {
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) throw new Error('not a list');
      return list.filter(validEntry).map((x) => ({ name: cleanLocalName(x.name) || 'mystery army', score: Math.floor(Number(x.score)) }))
        .sort((a, b) => b.score - a.score).slice(0, MAX_LOCAL);
    } catch (e) {
      store.del(localKey(g)); // corrupted: start fresh instead of breaking the game
      return [];
    }
  }
  const writeLocal = (g, list) => store.set(localKey(g), JSON.stringify(list.slice(0, MAX_LOCAL)));

  // stable random id for this browser, so two players called "Toni" are two entries
  function pid() {
    let id = store.get('lb-pid');
    if (!id || !/^[A-Za-z0-9_-]{8,32}$/.test(id)) {
      const bytes = new Uint8Array(12);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
      id = Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'[b & 63]).join('');
      store.set('lb-pid', id);
    }
    return id;
  }

  // ---------- network ----------
  let online = null; // null = unknown, then true/false
  async function api(opts, timeoutMs) {
    const ctl = 'AbortController' in window ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs || 6000) : null;
    try {
      const r = await fetch(API + (opts.query || ''), {
        method: opts.method || 'GET',
        headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        cache: 'no-cache',
        signal: ctl ? ctl.signal : undefined,
      });
      let data = null;
      try { data = await r.json(); } catch (e) {}
      return { ok: r.ok, status: r.status, data: data || {} };
    } catch (e) {
      return { ok: false, status: 0, data: {} };
    } finally { if (timer) clearTimeout(timer); }
  }
  const apiDown = (r) => r.status === 0 || r.status === 404 || r.status === 405 || r.status === 501 || r.status === 503 || r.status >= 500;

  async function top(game) {
    if (online !== false) {
      const r = await api({ query: '?game=' + encodeURIComponent(game) });
      if (r.ok && Array.isArray(r.data.top)) { online = true; return { online: true, list: r.data.top.filter(validEntry) }; }
      if (apiDown(r)) online = false;
    }
    return { online: false, list: readLocal(game) };
  }

  // ---------- runs ----------
  const runs = {}; // game -> promise of token (or null)
  function startRun(game) {
    if (online === false) { runs[game] = Promise.resolve(null); return runs[game]; }
    runs[game] = api({ method: 'POST', body: { action: 'start', game } }, 5000).then((r) => {
      if (r.ok && r.data.token) { online = true; return r.data.token; }
      if (apiDown(r)) online = false;
      return null;
    });
    return runs[game];
  }
  function cancelRun(game) { delete runs[game]; }

  function saveLocal(game, name, score) {
    const list = readLocal(game);
    const mine = list.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (mine) mine.score = Math.max(mine.score, score); else list.push({ name, score });
    list.sort((a, b) => b.score - a.score);
    writeLocal(game, list);
    const rank = list.findIndex((x) => x.name.toLowerCase() === name.toLowerCase()) + 1;
    return rank > 0 && rank <= MAX_LOCAL ? rank : null;
  }

  // returns { online, rank, list?, error?, message? }
  //   error 'name'  : the board refused the name, ask for another one (nothing saved)
  async function submit(game, name, score, opts) {
    name = cleanLocalName(name) || 'mystery army';
    score = Math.floor(Number(score) || 0);
    const localOnly = opts && opts.localOnly;
    const tokenP = runs[game];
    const token = !localOnly && tokenP ? await tokenP : null;
    if (token && online !== false) {
      const r = await api({ method: 'POST', body: { game, name, score, token, pid: pid() } });
      if (r.ok) {
        delete runs[game];
        saveLocal(game, r.data.name || name, score);
        return { online: true, rank: r.data.rank || null, list: Array.isArray(r.data.top) ? r.data.top.filter(validEntry) : null, name: r.data.name || name };
      }
      if (r.data && r.data.error === 'name') {
        return { online: true, error: 'name', message: r.data.reason === 'blocked' ? 'that name is not allowed here, try another one' : 'please type a name' };
      }
      delete runs[game]; // token used, expired or refused: keep the score on this device
      if (apiDown(r)) online = false;
      const rank = saveLocal(game, name, score);
      const message = r.status === 429 ? 'the board is busy, saved on this device' : 'saved on this device';
      return { online: false, rank, message, name };
    }
    delete runs[game];
    return { online: false, rank: saveLocal(game, name, score), message: localOnly ? 'saved on this device' : null, name };
  }

  // ---------- small bits ----------
  function best(game) { const n = Number(store.get('best-' + game)); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }
  function setBest(game, s) { if (s > best(game)) { store.set('best-' + game, String(Math.floor(s))); return true; } return false; }
  function lastName() { return cleanLocalName(store.get('lb-name') || ''); }
  function saveName(n) { store.set('lb-name', cleanLocalName(n)); }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // highlight: a rank number (1 based) or a name
  function render(el, res, highlight) {
    if (!el) return;
    const list = (res && Array.isArray(res.list) ? res.list : []).filter(validEntry);
    if (!list.length) { el.innerHTML = '<li class="lb-empty">no scores yet. be the first 💜</li>'; return; }
    const medal = ['🥇', '🥈', '🥉'];
    el.innerHTML = list.slice(0, 10).map((x, i) => {
      const me = typeof highlight === 'number' ? highlight === i + 1 : highlight && x.name.toLowerCase() === String(highlight).toLowerCase();
      return `<li class="${me ? 'me' : ''}"${me ? ' aria-current="true"' : ''}><span class="lb-rank" aria-label="rank ${i + 1}">${medal[i] || i + 1}</span><span class="lb-name">${esc(x.name)}</span><span class="lb-score">${Math.floor(Number(x.score)).toLocaleString()}</span></li>`;
    }).join('');
  }

  return { top, startRun, cancelRun, submit, best, setBest, lastName, saveName, render, isOnline: () => online };
})();
