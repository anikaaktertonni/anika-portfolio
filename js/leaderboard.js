// Leaderboard helper: tries the shared online board first, falls back to this device.
const LB = (() => {
  const localKey = (g) => 'lb-' + g;
  const readLocal = (g) => { try { return JSON.parse(localStorage.getItem(localKey(g)) || '[]'); } catch (e) { return []; } };
  const writeLocal = (g, list) => { try { localStorage.setItem(localKey(g), JSON.stringify(list)); } catch (e) {} };
  let online = null; // null = unknown, true/false after first call

  async function top(game) {
    if (online !== false) {
      try {
        const r = await fetch('/api/scores?game=' + game, { cache: 'no-store' });
        if (r.ok) { online = true; return { online: true, list: (await r.json()).top }; }
        online = false;
      } catch (e) { online = false; }
    }
    return { online: false, list: readLocal(game) };
  }

  async function submit(game, name, score) {
    name = String(name).trim().slice(0, 16) || 'mystery army';
    const list = readLocal(game);
    const mine = list.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (mine) mine.score = Math.max(mine.score, score); else list.push({ name, score });
    list.sort((a, b) => b.score - a.score); writeLocal(game, list.slice(0, 10));
    if (online !== false) {
      try {
        const r = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, name, score }) });
        if (r.ok) { online = true; return { online: true, rank: (await r.json()).rank }; }
      } catch (e) {}
    }
    const rank = readLocal(game).findIndex((x) => x.name.toLowerCase() === name.toLowerCase()) + 1;
    return { online: false, rank: rank || null };
  }

  function best(game) { try { return Number(localStorage.getItem('best-' + game) || 0); } catch (e) { return 0; } }
  function setBest(game, s) { if (s > best(game)) { try { localStorage.setItem('best-' + game, s); } catch (e) {} return true; } return false; }
  function lastName() { try { return localStorage.getItem('lb-name') || ''; } catch (e) { return ''; } }
  function saveName(n) { try { localStorage.setItem('lb-name', n); } catch (e) {} }

  function render(el, res, highlight) {
    if (!res.list.length) { el.innerHTML = '<li class="lb-empty">no scores yet. be the first 💜</li>'; return; }
    const medal = ['🥇', '🥈', '🥉'];
    el.innerHTML = res.list.slice(0, 10).map((x, i) => {
      const me = highlight && x.name.toLowerCase() === highlight.toLowerCase();
      const safe = String(x.name).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      return `<li class="${me ? 'me' : ''}"><span class="lb-rank">${medal[i] || i + 1}</span><span class="lb-name">${safe}</span><span class="lb-score">${x.score.toLocaleString()}</span></li>`;
    }).join('');
  }

  return { top, submit, best, setBest, lastName, saveName, render };
})();
