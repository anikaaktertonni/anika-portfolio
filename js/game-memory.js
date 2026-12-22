/* ==========================================================
   PURPLE MEMORY MATCH
   Flip cards, find pairs, beat the clock. Levels add cards,
   cut time and bring sneaky twists. All icons are original SVG.
   ========================================================== */
(function () {
  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const say = (msg) => { const el = $('announce'); if (!el) return; el.textContent = ''; setTimeout(() => { el.textContent = msg; }, 30); };
  const focusEl = (el) => { if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } };
  let relaxed = false;
  try { relaxed = localStorage.getItem('mem-relaxed') === '1'; } catch (e) {}
  const O = 'stroke="#2c2340" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
  const svg = (i) => `<svg viewBox="0 0 64 64" aria-hidden="true">${i}</svg>`;

  // ---------- original icon set ----------
  const ICONS = {
    sax: ['saxophone', svg(`<path d="M40 6 h8 v6 h-4 v22 c0 14-8 22-18 22 c-9 0-15-6-15-14 v-6 h8 v6 c0 4 3 7 7 7 c6 0 10-5 10-15 V12 h-4 z" fill="#f6d27a" ${O}/><circle cx="30" cy="28" r="2.6" fill="#2c2340"/><circle cx="30" cy="36" r="2.6" fill="#2c2340"/><path d="M11 36 h8" ${O}/>`)],
    pom: ['fluffy pomeranian', svg(`<path d="M14 30 c-6-4-6-14 2-18 c2 6 6 8 10 8 h12 c4 0 8-2 10-8 c8 4 8 14 2 18 c4 6 2 16-6 20 c-6 4-18 4-24 0 c-8-4-10-14-6-20 z" fill="#d9a066" ${O}/><path d="M22 40 c4 6 16 6 20 0 c-2-4-18-4-20 0z" fill="#fff3e0" ${O}/><circle cx="25" cy="32" r="3" fill="#2c2340"/><circle cx="39" cy="32" r="3" fill="#2c2340"/><ellipse cx="32" cy="39" rx="3" ry="2.2" fill="#2c2340"/><path d="M32 46 q0 4 3 4" fill="#ff8fb0" ${O}/>`)],
    cam: ['film camera', svg(`<rect x="8" y="20" width="48" height="32" rx="6" fill="#cbb8ef" ${O}/><path d="M22 20 l4-7 h12 l4 7" fill="#a78bfa" ${O}/><circle cx="32" cy="36" r="11" fill="#fff" ${O}/><circle cx="32" cy="36" r="5" fill="#5b3fa0"/><circle cx="30" cy="34" r="1.6" fill="#fff"/><rect x="45" y="25" width="6" height="4" rx="1.5" fill="#ffd966" ${O}/>`)],
    sun: ['sunflower', svg(`<g fill="#ffd34d" ${O}>${Array.from({ length: 10 }, (_, i) => `<ellipse cx="32" cy="14" rx="5" ry="10" transform="rotate(${i * 36} 32 30)"/>`).join('')}</g><circle cx="32" cy="30" r="10" fill="#8a5a2b" ${O}/><path d="M32 40 v20 M32 52 c-6-2-10-6-10-10 c6 0 10 4 10 10" fill="#8fd18c" ${O}/>`)],
    tape: ['cassette', svg(`<rect x="6" y="14" width="52" height="36" rx="5" fill="#f7c9dc" ${O}/><rect x="14" y="20" width="36" height="14" rx="4" fill="#fffaf3" ${O}/><circle cx="23" cy="27" r="4" fill="#fff" ${O}/><circle cx="41" cy="27" r="4" fill="#fff" ${O}/><path d="M16 50 l4-9 h24 l4 9" fill="#cbb8ef" ${O}/>`)],
    heart: ['purple heart', svg(`<path d="M32 54 C 10 40, 4 26, 12 17 C 18 10, 28 12, 32 21 C 36 12, 46 10, 52 17 C 60 26, 54 40, 32 54 Z" fill="#a78bfa" ${O}/><ellipse cx="20" cy="22" rx="4" ry="2.6" fill="#fff" transform="rotate(-35 20 22)"/>`)],
    beret: ['beret', svg(`<path d="M8 36 c0-12 12-20 26-20 c14 0 22 8 22 16 c0 6-8 8-24 8 c-12 0-24 0-24-4z" fill="#e05570" ${O}/><path d="M34 16 v-6" ${O}/><circle cx="34" cy="9" r="2.5" fill="#2c2340"/><path d="M12 42 c8 4 32 4 40 0" fill="none" ${O}/>`)],
    coffee: ['iced coffee', svg(`<path d="M16 18 h32 l-4 38 h-24 z" fill="#e7ddf8" ${O}/><path d="M18 30 h28 l-2.6 24 h-22.8 z" fill="#b07a4f"/><path d="M16 18 h32 l-4 38 h-24 z" fill="none" ${O}/><rect x="13" y="12" width="38" height="7" rx="3" fill="#f7c9dc" ${O}/><path d="M36 12 l6-8" ${O}/><rect x="24" y="32" width="7" height="7" rx="1.5" fill="#fff" opacity=".8"/><rect x="33" y="38" width="6" height="6" rx="1.5" fill="#fff" opacity=".8"/>`)],
    palette: ['paint palette', svg(`<path d="M32 8 c14 0 26 10 26 22 c0 8-6 10-12 9 c-4 0-6 3-4 7 c3 5-1 10-10 10 c-14 0-26-10-26-24 s12-24 26-24z" fill="#fff3d6" ${O}/><circle cx="20" cy="26" r="4.5" fill="#e05570"/><circle cx="30" cy="18" r="4.5" fill="#ffd34d"/><circle cx="43" cy="21" r="4.5" fill="#8fd18c"/><circle cx="19" cy="39" r="4.5" fill="#a78bfa"/>`)],
    vinyl: ['vinyl record', svg(`<circle cx="32" cy="32" r="25" fill="#2c2340" ${O}/><circle cx="32" cy="32" r="18" fill="none" stroke="#4d4266" stroke-width="1.4"/><circle cx="32" cy="32" r="13" fill="none" stroke="#4d4266" stroke-width="1.4"/><circle cx="32" cy="32" r="8" fill="#f7c9dc"/><circle cx="32" cy="32" r="2" fill="#2c2340"/><path d="M16 20 a20 20 0 0 1 10 -8" stroke="#fff" stroke-width="2.2" fill="none" opacity=".5" stroke-linecap="round"/>`)],
    tulip: ['tulip', svg(`<path d="M32 36 v22" ${O}/><path d="M32 50 c-8-2-12-8-12-12 c8 0 12 6 12 12z M32 46 c6-2 10-6 10-10 c-6 0-10 4-10 10z" fill="#8fd18c" ${O}/><path d="M20 14 l6 8 l6-12 l6 12 l6-8 c2 14-2 22-12 22 s-14-8-12-22z" fill="#ff8fb0" ${O}/>`)],
    moon: ['crescent moon', svg(`<path d="M40 8 c-14 2-24 14-22 28 c2 14 16 22 30 18 c-12-2-20-12-20-24 c0-10 4-18 12-22z" fill="#ffe9a3" ${O}/><path d="M48 16 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5-4 -4-1.5 4-1.5z" fill="#fff" ${O}/>`)],
    bear: ['little bear', svg(`<circle cx="18" cy="16" r="8" fill="#e9d8c4" ${O}/><circle cx="46" cy="16" r="8" fill="#e9d8c4" ${O}/><ellipse cx="32" cy="34" rx="22" ry="19" fill="#e9d8c4" ${O}/><ellipse cx="32" cy="40" rx="8" ry="6" fill="#fffaf3" ${O}/><ellipse cx="32" cy="37" rx="3" ry="2.2" fill="#2c2340"/><circle cx="24" cy="31" r="2.6" fill="#2c2340"/><circle cx="40" cy="31" r="2.6" fill="#2c2340"/><ellipse cx="17" cy="38" rx="3.5" ry="2" fill="#ff8fb0" opacity=".7"/><ellipse cx="47" cy="38" rx="3.5" ry="2" fill="#ff8fb0" opacity=".7"/>`)],
    mochi: ['mochi heart', svg(`<path d="M32 56 C 10 42, 4 28, 11 18 C 16 10, 27 10, 32 19 C 37 10, 48 10, 53 18 C 60 28, 54 42, 32 56 Z" fill="#f7a8c8" ${O}/><path d="M32 19 c0-6 2-10 6-12 c4 0 5 4 1 6 c-2 1-4 0-7 6" fill="#b9e4b0" ${O}/><path d="M22 30 q2.5-3 5 0 M37 30 q2.5-3 5 0 M29 36 q3 3 6 0" fill="none" ${O}/><ellipse cx="19" cy="36" rx="3.5" ry="2" fill="#e8618f"/><ellipse cx="45" cy="36" rx="3.5" ry="2" fill="#e8618f"/>`)],
    mic: ['microphone', svg(`<rect x="26" y="30" width="12" height="26" rx="5" fill="#efe6ff" ${O}/><circle cx="32" cy="20" r="13" fill="#b99cf2" ${O}/><path d="M21 16 h22 M20 22 h24" stroke="#2c2340" stroke-width="1.4" opacity=".5"/><circle cx="26" cy="15" r="2.2" fill="#fff"/>`)],
    clap: ['film clapper', svg(`<rect x="8" y="26" width="48" height="30" rx="4" fill="#2c2340" ${O}/><path d="M8 16 l46-8 l2 10 l-46 8z" fill="#fff" ${O}/><path d="M18 14 l6 10 M30 12 l6 10 M42 10 l6 10" stroke="#2c2340" stroke-width="5"/><path d="M16 38 h20 M16 46 h28" stroke="#f7c9dc" stroke-width="3" stroke-linecap="round"/>`)],
    piano: ['piano keys', svg(`<rect x="6" y="14" width="52" height="38" rx="5" fill="#fff" ${O}/><path d="M16.4 14 v38 M26.8 14 v38 M37.2 14 v38 M47.6 14 v38" stroke="#2c2340" stroke-width="2"/><rect x="13" y="14" width="7" height="22" rx="1.5" fill="#2c2340"/><rect x="23.4" y="14" width="7" height="22" rx="1.5" fill="#2c2340"/><rect x="44.2" y="14" width="7" height="22" rx="1.5" fill="#2c2340"/><circle cx="34" cy="44" r="3" fill="#a78bfa"/>`)],
    letter: ['love letter', svg(`<rect x="8" y="16" width="48" height="34" rx="4" fill="#fffaf3" ${O}/><path d="M8 18 l24 18 l24-18" fill="none" ${O}/><path d="M32 46 C 24 40, 22 35, 25 32 C 27 30, 30 31, 32 34 C 34 31, 37 30, 39 32 C 42 35, 40 40, 32 46 Z" fill="#e05570" ${O}/>`)],
  };
  const KEYS = Object.keys(ICONS);

  // ---------- levels ----------
  //            cols rows  time  peek  twist
  const LEVELS = [
    [3, 2, 25, 1.6, null, 'warm up'],
    [4, 3, 45, 1.8, null, 'first date'],
    [4, 4, 60, 1.8, null, 'getting serious'],
    [5, 4, 70, 1.4, 'swap', 'sneaky swaps'],
    [6, 4, 80, 1.2, 'swap', 'the long night'],
    [6, 5, 95, 1.0, 'shuffle', 'chaos concert'],
    [6, 6, 110, 0.9, 'shuffle', 'final encore'],
  ];
  const lvlCfg = (L) => {
    const base = LEVELS[Math.min(L, LEVELS.length) - 1];
    if (L <= LEVELS.length) return base;
    const extra = L - LEVELS.length; // endless: less time each round
    return [6, 6, Math.max(60, 110 - extra * 8), Math.max(0.6, 0.9 - extra * 0.05), 'shuffle', 'endless encore ' + (extra + 1)];
  };
  const RANKS = [[0, 'goldfish brain 🐟'], [800, 'sticky note 📝'], [2000, 'sharp eyes 👀'], [3800, 'memory queen 👑'], [6000, 'photographic army 📸'], [9000, 'forever purple ✨']];
  const rankFor = (sc) => RANKS.filter(([m]) => sc >= m).pop()[1];

  // ---------- sound ----------
  let AC = null, muted = false;
  try { muted = localStorage.getItem('mem-mute') === '1'; } catch (e) {}
  function tone(f, d = 0.1, type = 'triangle', v = 0.1) {
    if (muted) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d + 0.02);
  }
  const sfx = {
    flip: () => tone(700 + Math.random() * 120, 0.05, 'sine', 0.06),
    match: (c) => { tone(660 * Math.pow(1.06, c), 0.12); setTimeout(() => tone(990 * Math.pow(1.06, c), 0.16), 80); },
    miss: () => tone(240, 0.16, 'sine', 0.07),
    swap: () => [500, 420, 500, 420].forEach((f, i) => setTimeout(() => tone(f, 0.07, 'square', 0.04), i * 60)),
    level: () => [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.16), i * 90)),
    tick: () => tone(1200, 0.03, 'square', 0.03),
    over: () => [784, 659, 523, 392].forEach((f, i) => setTimeout(() => tone(f, 0.22), i * 140)),
  };
  function setMute(m) {
    muted = m; try { localStorage.setItem('mem-mute', m ? '1' : '0'); } catch (e) {}
    const b = $('mute'); b.textContent = m ? '🔇' : '🔊'; b.setAttribute('aria-pressed', m ? 'true' : 'false');
  }

  // ---------- state ----------
  let gen = 0;
  let level, score, timeLeft, combo, bestCombo, moves, pairsFound, totalPairs, missStreak, missCount, first, lock, timer, running = false, paused = false, hintsLeft, cards;

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const hiddenLabel = (c) => 'card ' + (cards ? cards.indexOf(c) + 1 : ''), shownLabel = (c) => hiddenLabel(c) + ', ' + ICONS[c.dataset.k][0];
  function relabel() { (cards || []).forEach((c) => c.setAttribute('aria-label', c.classList.contains('done') ? shownLabel(c) + ', matched' : c.classList.contains('up') ? shownLabel(c) : hiddenLabel(c) + ', face down')); }
  function cardHTML(k, i) {
    return `<button type="button" class="mcard" data-k="${k}" data-i="${i}" aria-label="card ${i + 1}, face down">
      <span class="mc-in">
        <span class="mc-back"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 31 C 9 24, 6 17, 10 12 C 13 8, 18 9, 20 14 C 22 9, 27 8, 30 12 C 34 17, 31 24, 20 31 Z" fill="rgba(255,255,255,.9)"/></svg></span>
        <span class="mc-front">${ICONS[k][1]}<em>${ICONS[k][0]}</em></span>
      </span></button>`;
  }

  function buildLevel() {
    const [cols, rows, time, peek] = lvlCfg(level);
    totalPairs = (cols * rows) / 2;
    const picks = shuffle(KEYS.slice()).slice(0, totalPairs);
    const deck = shuffle([...picks, ...picks]);
    board.style.setProperty('--cols', cols); board.style.setProperty('--rows', rows);
    board.innerHTML = deck.map(cardHTML).join('');
    cards = [...board.children];
    cards.forEach((c, i) => { c.style.animationDelay = i * 22 + 'ms'; if (!RM.matches) c.classList.add('deal'); });
    pairsFound = 0; first = null; missStreak = 0; missCount = 0; hintsLeft = 1; timeLeft = time;
    updateHud();
    lock = true;
    // memorize peek
    const me = ++gen;
    say('Level ' + level + ': ' + cards.length + ' cards. Memorize them.');
    setTimeout(() => { if (me !== gen) return; cards.forEach((c) => c.classList.add('up')); relabel(); banner('memorize!', lvlCfg(level)[5]); }, 500 + cards.length * 22);
    setTimeout(() => {
      if (me !== gen) return;
      cards.forEach((c) => c.classList.remove('up')); lock = false; relabel();
      say('Cards are face down. Find the pairs.');
      if (!board.contains(document.activeElement)) focusEl(cards[0]);
    }, 500 + cards.length * 22 + peek * 1000 + 600);
  }

  function updateHud() {
    $('h-score').textContent = score.toLocaleString();
    $('h-level').textContent = level;
    $('h-moves').textContent = moves;
    $('h-pairs').textContent = pairsFound + '/' + totalPairs;
    $('h-combo').textContent = 'x' + comboMult().toFixed(comboMult() % 1 ? 1 : 0);
    $('h-combo-wrap').style.opacity = combo >= 2 ? 1 : 0.55;
    const tl = Math.max(0, Math.ceil(timeLeft));
    $('h-time').textContent = relaxed ? 'relaxed' : Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0');
    $('h-time-wrap').classList.toggle('urgent', !relaxed && running && timeLeft <= 10);
    const total = lvlCfg(level)[2];
    $('h-tbar').style.width = relaxed ? '100%' : Math.max(0, timeLeft / total * 100) + '%';
    $('hint').textContent = '👀 peek ×' + hintsLeft;
    $('hint').disabled = hintsLeft <= 0;
  }
  const comboMult = () => Math.min(4, 1 + Math.max(0, combo - 1) * 0.5);

  function floatAt(el, txt, col = '#fff') {
    const r = el.getBoundingClientRect(), s = $('stage').getBoundingClientRect();
    const f = document.createElement('span'); f.className = 'mfloat'; f.textContent = txt; f.style.color = col;
    f.style.left = r.left - s.left + r.width / 2 + 'px'; f.style.top = r.top - s.top + 'px';
    $('stage').appendChild(f); setTimeout(() => f.remove(), 1100);
  }
  function sparkle(el) {
    if (RM.matches) return;
    const r = el.getBoundingClientRect(), s = $('stage').getBoundingClientRect();
    for (let i = 0; i < 10; i++) {
      const p = document.createElement('i'); p.className = 'mspark'; p.textContent = ['💜', '✿', '✦', '💗'][i % 4];
      p.style.left = r.left - s.left + r.width / 2 + 'px'; p.style.top = r.top - s.top + r.height / 2 + 'px';
      const a = Math.random() * 7, d = 40 + Math.random() * 50; p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px');
      $('stage').appendChild(p); setTimeout(() => p.remove(), 800);
    }
  }

  function flip(c) {
    if (!running || paused || lock || c.classList.contains('up') || c.classList.contains('done')) return;
    sfx.flip(); c.classList.add('up'); c.setAttribute('aria-label', shownLabel(c));
    if (!first) { first = c; say(ICONS[c.dataset.k][0]); return; }
    moves++;
    const a = first, b = c; first = null;
    if (a.dataset.k === b.dataset.k) {
      combo++; bestCombo = Math.max(bestCombo, combo); missStreak = 0; pairsFound++;
      const gain = Math.round(100 * comboMult() * (1 + (level - 1) * 0.15));
      score += gain; sfx.match(combo);
      say('Match: ' + ICONS[a.dataset.k][0] + '. ' + pairsFound + ' of ' + totalPairs + ' pairs.');
      setTimeout(() => {
        const hadFocus = a === document.activeElement || b === document.activeElement;
        [a, b].forEach((x) => { x.classList.add('done'); x.disabled = true; x.setAttribute('aria-label', shownLabel(x) + ', matched'); });
        if (hadFocus) { const nx = cards.find((x) => !x.disabled); if (nx) focusEl(nx); }
        sparkle(b); floatAt(b, '+' + gain, '#ffe9a3'); if (combo >= 3) floatAt(a, ['nice!', 'combo!', 'so sharp!', 'on fire!', 'genius!'][Math.min(4, combo - 3)] + ' 🔥', '#f7c9dc'); }, 260);
      updateHud();
      if (pairsFound === totalPairs) setTimeout(clearLevel, 700);
    } else {
      combo = 0; missStreak++; missCount++; lock = true; sfx.miss();
      say('No match: ' + ICONS[a.dataset.k][0] + ' and ' + ICONS[b.dataset.k][0] + '.');
      setTimeout(() => { a.classList.add('nope'); b.classList.add('nope'); }, 380);
      setTimeout(() => { a.classList.remove('up', 'nope'); b.classList.remove('up', 'nope'); lock = false; twist(); relabel(); }, 900);
      updateHud();
    }
  }

  // sneaky twists in later levels
  function twist() {
    const kind = lvlCfg(level)[4];
    if (!kind) return;
    const hidden = cards.filter((c) => !c.classList.contains('done') && !c.classList.contains('up'));
    if (hidden.length < 4) return;
    if (kind === 'swap' && missCount % 3 === 0) {
      const [x, y] = shuffle(hidden.slice()).slice(0, 2); swapCards(x, y); banner('sneaky swap!', 'two cards switched places 👀', true); say('Sneaky swap: two cards switched places.');
    }
    if (kind === 'shuffle' && missStreak >= 3) {
      missStreak = 0; const list = shuffle(hidden.slice());
      for (let i = 0; i + 1 < list.length && i < 6; i += 2) swapCards(list[i], list[i + 1]);
      banner('shuffle!', 'three misses in a row 🌀', true); say('Shuffle: some cards moved.');
    }
  }
  function swapCards(x, y) {
    sfx.swap();
    const rx = x.getBoundingClientRect(), ry = y.getBoundingClientRect();
    const tmp = document.createElement('span'); board.insertBefore(tmp, x); board.insertBefore(x, y); board.insertBefore(y, tmp); tmp.remove();
    [[x, rx], [y, ry]].forEach(([el, old]) => {
      const now = el.getBoundingClientRect();
      if (!RM.matches && el.animate) el.animate([{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px) scale(1.1)`, zIndex: 3 }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,1.3,.5,1)' });
      el.classList.add('swapped'); setTimeout(() => el.classList.remove('swapped'), 900);
    });
    cards = [...board.querySelectorAll('.mcard')];
    relabel();
  }

  function clearLevel() {
    lock = true;
    const tb = relaxed ? 0 : Math.ceil(timeLeft) * 10, lb = level * 150;
    score += tb + lb; sfx.level(); confetti(40);
    $('l-title').textContent = 'level ' + level + ' cleared!';
    $('l-stats').innerHTML = `${relaxed ? '' : `<span>time bonus +${tb}</span>`}<span>level bonus +${lb}</span><span>${moves} moves so far</span>`;
    $('l-score').textContent = score.toLocaleString();
    const nx = lvlCfg(level + 1);
    $('l-next').textContent = `next: ${nx[0] * nx[1]} cards${relaxed ? '' : ' · ' + nx[2] + 's'}${nx[4] === 'swap' ? ' · sneaky swaps 👀' : nx[4] === 'shuffle' ? ' · shuffles 🌀' : ''}`;
    show('ov-level'); updateHud();
    say('Level ' + level + ' cleared. Score ' + score.toLocaleString() + '.');
    focusEl($('btn-next'));
  }

  function nextLevel() { level++; show(null); buildLevel(); }

  function tickLoop() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (!running || paused || lock || relaxed) return;
      const before = Math.ceil(timeLeft);
      timeLeft -= 0.1;
      if (Math.ceil(timeLeft) !== before && timeLeft <= 10 && timeLeft > 0) sfx.tick();
      if (timeLeft <= 0) { timeLeft = 0; end(); }
      updateHud();
    }, 100);
  }

  // ---------- screens ----------
  function show(id) {
    document.querySelectorAll('.ov').forEach((o) => {
      const on = o.id === id; o.classList.toggle('show', on);
      o.inert = !on; if (on) o.removeAttribute('aria-hidden'); else o.setAttribute('aria-hidden', 'true');
    });
    // nothing behind an open screen should be reachable with Tab
    board.inert = !!id; $('hint').disabled = !!id || hintsLeft <= 0;
  }
  function banner(big, small, quick) {
    const b = $('banner'); b.innerHTML = `<b>${big}</b><span>${small}</span>`; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('go'), 1750);
  }
  function confetti(n = 70) {
    if (RM.matches) return;
    const box = $('confetti');
    for (let i = 0; i < n; i++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = ['#f7c9dc', '#d8b4fe', '#ffd966', '#fff', '#a78bfa'][i % 5]; c.style.animationDuration = 1.6 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * 0.5 + 's'; box.appendChild(c); setTimeout(() => c.remove(), 4200); }
  }

  function start() {
    if (running) return; // Enter + click on the same button must not deal twice
    relaxed = $('relaxed').checked;
    try { localStorage.setItem('mem-relaxed', relaxed ? '1' : '0'); } catch (e) {}
    level = 1; score = 0; combo = 0; bestCombo = 0; moves = 0; running = true; paused = false;
    $('pause').textContent = '⏸'; $('pause').setAttribute('aria-label', 'pause');
    if (relaxed) LB.cancelRun('memory'); else LB.startRun('memory');
    show(null); buildLevel(); tickLoop();
  }

  function end(finished) {
    if (!running) return;
    running = false; paused = false; clearInterval(timer); sfx.over(); gen++;
    board.classList.remove('blur');
    cards.forEach((c) => c.classList.add('up')); relabel();
    const newBest = relaxed ? false : LB.setBest('memory', score);
    $('ov-over-h').textContent = relaxed ? 'all done ·' : finished ? 'that\'s a wrap ·' : 'time\'s up ·';
    $('o-score').textContent = score.toLocaleString();
    $('o-rank').textContent = rankFor(score);
    $('o-stats').innerHTML = `<span>reached level ${level}</span><span>${moves} moves</span><span>best combo ${bestCombo}</span>`;
    $('o-best').textContent = newBest && score > 0 ? 'new personal best! 🎉' : 'your best: ' + LB.best('memory').toLocaleString();
    $('o-name').value = LB.lastName(); $('o-saved').textContent = '';
    $('o-form').style.display = score > 0 && !relaxed ? '' : 'none';
    if (relaxed) { $('o-best').textContent = 'relaxed mode: this score stays off the leaderboard'; }
    const canSave = score > 0 && !relaxed;
    say((relaxed ? 'Game finished. ' : finished ? 'Game finished. ' : 'Time is up. ') + 'You scored ' + score.toLocaleString() + '.' + (newBest && score > 0 ? ' New personal best.' : '') + (canSave ? ' Type a name to save your score.' : ''));
    setTimeout(() => {
      show('ov-over'); loadLb($('o-lb')); if (newBest && score > 0) confetti();
      focusEl(canSave ? $('o-name') : $('btn-again'));
    }, finished || RM.matches ? 300 : 1200);
  }

  async function loadLb(el, hi, res) {
    if (!res) { el.innerHTML = '<li class="ghost"></li><li class="ghost"></li><li class="ghost"></li>'; el.setAttribute('aria-busy', 'true'); res = await LB.top('memory'); }
    LB.render(el, res, hi); el.removeAttribute('aria-busy');
    document.querySelectorAll('[data-lb-note="memory"]').forEach((n) => n.textContent = res.online ? 'live, worldwide' : 'saved on this device');
  }

  function setPause(p) {
    if (!running || paused === p) return;
    if ($('ov-level').classList.contains('show')) return; // between levels there is nothing to pause
    paused = p; show(p ? 'ov-pause' : null); $('pause').textContent = p ? '▶' : '⏸'; $('pause').setAttribute('aria-label', p ? 'resume' : 'pause');
    board.classList.toggle('blur', p);
    if (p) { focusEl($('btn-resume')); say('Paused.'); } else { const c = cards.find((x) => !x.disabled); if (c) focusEl(c); }
  }

  // ---------- events ----------
  board.addEventListener('click', (e) => { const c = e.target.closest('.mcard'); if (c) flip(c); });
  $('btn-start').addEventListener('click', start);
  $('btn-finish').addEventListener('click', () => { if (running) end(true); });
  $('relaxed').checked = relaxed;
  $('btn-again').addEventListener('click', start);
  $('btn-next').addEventListener('click', nextLevel);
  $('btn-resume').addEventListener('click', () => setPause(false));
  $('pause').addEventListener('click', () => setPause(!paused));
  $('mute').addEventListener('click', () => setMute(!muted));
  $('hint').addEventListener('click', () => {
    if (!running || paused || lock || hintsLeft <= 0) return;
    say('Peek: all cards shown for a second, minus 150 points.');
    hintsLeft--; score = Math.max(0, score - 150); lock = true; first && first.classList.remove('up'); first = null;
    const hidden = cards.filter((c) => !c.classList.contains('done'));
    hidden.forEach((c) => c.classList.add('up', 'peek')); relabel();
    setTimeout(() => { hidden.forEach((c) => c.classList.remove('up', 'peek')); lock = false; relabel(); }, 1100);
    updateHud(); floatAt($('hint'), '-150', '#ffb3c7');
  });
  addEventListener('keydown', (e) => {
    const t = e.target;
    if ((t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'p' || e.key === 'P' || (e.key === 'Escape' && running)) setPause(!paused);
    // Enter on a focused button already clicks it, so only start from the page itself
    if (e.key === 'Enter' && !running && !(t && t.closest && t.closest('button, a, summary')) && $('ov-start').classList.contains('show')) { e.preventDefault(); start(); }
  });
  addEventListener('blur', () => setPause(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
  let saving = false;
  $('o-form').addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (saving || running || relaxed) return;
    const name = $('o-name').value.trim(); if (!name) { $('o-saved').textContent = 'type a name first'; focusEl($('o-name')); return; }
    saving = true; $('o-form').querySelector('button').disabled = true;
    LB.saveName(name); $('o-saved').textContent = 'saving...';
    let r;
    try { r = await LB.submit('memory', name, score); } catch (err) { r = { online: false, rank: null, message: 'could not save, sorry' }; }
    saving = false; $('o-form').querySelector('button').disabled = false;
    if (r.error === 'name') { $('o-saved').textContent = r.message; say(r.message); focusEl($('o-name')); $('o-name').select(); return; }
    const msg = r.rank ? `you're #${r.rank} on the board 💜` : (r.message || 'saved 💜');
    $('o-saved').textContent = msg; say(msg.replace(/💜/g, '').trim());
    $('o-form').style.display = 'none';
    const hi = r.rank || r.name || name;
    if (r.online && r.list) { loadLb($('o-lb'), hi, { online: true, list: r.list }); loadLb($('side-lb'), hi, { online: true, list: r.list }); }
    else { loadLb($('o-lb'), hi); loadLb($('side-lb'), hi); }
    focusEl($('btn-again'));
  });

  // ---------- boot ----------
  setMute(muted);
  level = 1; score = 0; combo = 0; moves = 0; totalPairs = 6; pairsFound = 0; timeLeft = 45; hintsLeft = 1;
  // decorative board behind the start screen
  board.style.setProperty('--cols', 4); board.style.setProperty('--rows', 3);
  board.innerHTML = shuffle(KEYS.slice()).slice(0, 12).map(cardHTML).join('');
  cards = [...board.children]; cards.forEach((c, i) => i % 3 === 0 && c.classList.add('up'));
  show('ov-start');
  updateHud();
  $('start-best').textContent = LB.best('memory') ? 'your best: ' + LB.best('memory').toLocaleString() : 'no score yet, go!';
  loadLb($('side-lb'));
})();
