/* ==========================================================
   BORAHAE CATCH
   Move the bear, catch the falling love, dodge the storm.
   All art is drawn in code here (original, no outside images).
   ========================================================== */
(function () {
  const stage = document.getElementById('stage');
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const say = (msg) => { const el = $('announce'); if (!el) return; el.textContent = ''; setTimeout(() => { el.textContent = msg; }, 30); };

  // ---------- sizing ----------
  let W = 800, H = 560, DPR = 1, S = 1; // S = scale for sprite sizes
  function resize() {
    const r = stage.getBoundingClientRect();
    W = r.width; H = Math.max(420, Math.min(r.width * 0.72, window.innerHeight - 150));
    if (r.width < 600) H = Math.max(480, Math.min(window.innerHeight - 190, r.width * 1.7));
    stage.style.height = H + 'px';
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    S = Math.max(0.72, Math.min(1.15, W / 780));
    makeScenery();
    if (player) player.y = H - 70 * S;
  }

  // ---------- sound (tiny synth, no files) ----------
  let AC = null, muted = false;
  try { muted = localStorage.getItem('catch-mute') === '1'; } catch (e) {}
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return AC; }
  function tone(f, d = 0.09, type = 'sine', v = 0.12, slide = 0) {
    if (muted) return; const a = ac(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), a.currentTime + d);
    g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d + 0.02);
  }
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  const sfx = {
    catch: (c) => tone(SCALE[Math.min(c, SCALE.length - 1)], 0.11, 'triangle', 0.11),
    big: () => { tone(784, 0.1, 'triangle', 0.1); setTimeout(() => tone(1175, 0.14, 'triangle', 0.1), 70); },
    hurt: () => { tone(220, 0.25, 'sawtooth', 0.09, -140); },
    miss: () => tone(330, 0.12, 'sine', 0.06, -120),
    power: () => [659, 880, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'square', 0.05), i * 60)),
    level: () => [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.09), i * 90)),
    over: () => [784, 659, 523, 392].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.09), i * 140)),
  };
  function setMute(m) {
    muted = m; try { localStorage.setItem('catch-mute', m ? '1' : '0'); } catch (e) {}
    const b = $('mute'); b.textContent = m ? '🔇' : '🔊'; b.setAttribute('aria-pressed', m ? 'true' : 'false'); b.setAttribute('aria-label', 'mute game sounds');
  }

  // ---------- scenery ----------
  let stars = [], hills = [], crowd = [];
  function makeScenery() {
    stars = Array.from({ length: Math.round(W * H / 5200) }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.7, r: Math.random() * 1.6 + 0.3, t: Math.random() * 6, s: Math.random() * 0.8 + 0.4 }));
    hills = [];
    for (let k = 0; k < 2; k++) { const pts = []; for (let x = -40; x <= W + 40; x += 40) pts.push([x, H - 40 - k * 26 - Math.sin(x / 90 + k * 2) * 12 - Math.random() * 6]); hills.push(pts); }
    crowd = Array.from({ length: Math.round(W / 16) }, (_, i) => ({ x: i * 16 + Math.random() * 8, h: 10 + Math.random() * 14, p: Math.random() * 6, c: ['#d8b4fe', '#f7c9dc', '#a78bfa', '#fff'][i % 4] }));
  }
  function drawScenery(t) {
    // moon
    const mx = W * 0.82, my = H * 0.16;
    const g = ctx.createRadialGradient(mx, my, 4, mx, my, 70 * S); g.addColorStop(0, 'rgba(255,240,250,.55)'); g.addColorStop(1, 'rgba(255,240,250,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 70 * S, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3fa'; ctx.beginPath(); ctx.arc(mx, my, 22 * S, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(42,29,77,.9)'; ctx.beginPath(); ctx.arc(mx + 9 * S, my - 5 * S, 19 * S, 0, 7); ctx.fill();
    // stars
    for (const s of stars) { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.s + s.t)); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    // hills
    hills.forEach((pts, k) => {
      ctx.fillStyle = k === 0 ? 'rgba(122,63,124,.55)' : 'rgba(58,32,92,.85)';
      ctx.beginPath(); ctx.moveTo(0, H); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(W, H); ctx.fill();
    });
    // concert crowd lights
    for (const c of crowd) {
      const sway = Math.sin(t * 2.2 + c.p) * 5;
      const bx = c.x + sway, by = H - 18;
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x, H); ctx.lineTo(bx, by - c.h * 0.4); ctx.stroke();
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3 + c.p);
      ctx.fillStyle = c.c; ctx.shadowColor = c.c; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(bx, by - c.h * 0.4 - 4, 3.2, 0, 7); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
  }

  // ---------- sprites ----------
  function heartPath(x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 0.95, y - s * 0.25, x - s * 0.5, y - s * 0.95, x, y - s * 0.42);
    ctx.bezierCurveTo(x + s * 0.5, y - s * 0.95, x + s * 0.95, y - s * 0.25, x, y + s * 0.35); ctx.closePath();
  }
  const OUT = '#2c2340';
  function drawHeart(x, y, s, fill, glow) {
    if (glow) { ctx.shadowColor = fill; ctx.shadowBlur = 18; }
    heartPath(x, y + s * 0.2, s); ctx.fillStyle = fill; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 2.4; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(x - s * 0.36, y - s * 0.22, s * 0.12, s * 0.08, -0.6, 0, 7); ctx.fill();
  }
  function drawMochi(x, y, s, t) {
    drawHeart(x, y, s, '#f7a8c8', true);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x - s * 0.24, y + s * 0.02, s * 0.09, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + s * 0.24, y + s * 0.02, s * 0.09, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + s * 0.14, s * 0.08, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = '#e8618f'; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(x - s * 0.42, y + s * 0.15, s * 0.1, s * 0.06, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + s * 0.42, y + s * 0.15, s * 0.1, s * 0.06, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    // sprout
    ctx.fillStyle = '#b9e4b0'; ctx.beginPath(); ctx.ellipse(x + s * 0.12, y - s * 0.62, s * 0.16, s * 0.08, -0.5 + Math.sin(t * 6) * 0.2, 0, 7); ctx.fill(); ctx.stroke();
  }
  function drawMic(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
    ctx.lineWidth = 2.4; ctx.strokeStyle = OUT;
    ctx.fillStyle = '#efe6ff'; ctx.beginPath(); ctx.roundRect(-s * 0.13, s * 0.05, s * 0.26, s * 0.75, s * 0.1); ctx.fill(); ctx.stroke();
    ctx.shadowColor = '#d8b4fe'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#b99cf2'; ctx.beginPath(); ctx.arc(0, -s * 0.18, s * 0.3, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
    ctx.strokeStyle = 'rgba(44,35,64,.45)'; ctx.lineWidth = 1.4;
    for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(-s * 0.26, -s * 0.18 + k * s * 0.11); ctx.lineTo(s * 0.26, -s * 0.18 + k * s * 0.11); ctx.stroke(); }
    ctx.restore();
  }
  function drawStar(x, y, s, t, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2);
    ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillStyle = col;
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.25 : s * 0.62; const a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 2.2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.restore();
  }
  function drawLife(x, y, s, t) {
    const p = 1 + Math.sin(t * 8) * 0.08;
    drawHeart(x, y, s * p, '#ff6b9a', true);
    ctx.fillStyle = '#fff'; ctx.fillRect(x - s * 0.05, y - s * 0.12, s * 0.1, s * 0.38); ctx.fillRect(x - s * 0.19, y + s * 0.02, s * 0.38, s * 0.1);
  }
  function drawCloud(x, y, s, t) {
    ctx.fillStyle = '#6d6585'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x - s * 0.35, y, s * 0.3, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(x - s * 0.08, y - s * 0.22, s * 0.32, Math.PI, Math.PI * 1.85);
    ctx.arc(x + s * 0.3, y - s * 0.04, s * 0.3, Math.PI * 1.3, Math.PI * 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // grumpy face
    ctx.strokeStyle = '#1b1430'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - s * 0.24, y - s * 0.12); ctx.lineTo(x - s * 0.1, y - s * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + s * 0.2, y - s * 0.12); ctx.lineTo(x + s * 0.06, y - s * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - s * 0.02, y + s * 0.13, s * 0.08, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    // rain
    ctx.strokeStyle = 'rgba(170,200,255,.8)'; ctx.lineWidth = 2;
    for (let k = -1; k <= 1; k++) { const dy = ((t * 90 + k * 13) % 18); ctx.beginPath(); ctx.moveTo(x + k * s * 0.24, y + s * 0.34 + dy); ctx.lineTo(x + k * s * 0.24 - 3, y + s * 0.44 + dy); ctx.stroke(); }
  }
  function drawBolt(x, y, s) {
    ctx.shadowColor = '#ffe066'; ctx.shadowBlur = 20; ctx.fillStyle = '#ffe066'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + s * 0.1, y - s * 0.6); ctx.lineTo(x - s * 0.32, y + s * 0.06); ctx.lineTo(x - s * 0.02, y + s * 0.06);
    ctx.lineTo(x - s * 0.14, y + s * 0.62); ctx.lineTo(x + s * 0.34, y - s * 0.1); ctx.lineTo(x + s * 0.04, y - s * 0.1); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
  }
  function drawBear(p, t) {
    const x = p.x, y = p.y, s = 1.15 * S * (p.big > 0 ? 1.35 : 1);
    const lean = Math.max(-0.22, Math.min(0.22, p.vx / 1600));
    ctx.save(); ctx.translate(x, y); ctx.rotate(lean);
    if (p.shield > 0) { ctx.strokeStyle = `rgba(247,201,220,${0.5 + 0.3 * Math.sin(t * 10)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -16 * s, 62 * s, 0, 7); ctx.stroke(); }
    if (p.hurt > 0 && Math.floor(p.hurt * 14) % 2) ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2.6; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    // basket
    const bw = 58 * s;
    ctx.fillStyle = '#cbb8ef'; ctx.beginPath(); ctx.moveTo(-bw, -8 * s); ctx.lineTo(bw, -8 * s); ctx.lineTo(bw * 0.78, 22 * s); ctx.lineTo(-bw * 0.78, 22 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(44,35,64,.35)'; ctx.lineWidth = 1.5;
    for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(k * bw / 3.6, -8 * s); ctx.lineTo(k * bw / 4.6, 22 * s); ctx.stroke(); }
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
    ctx.fillStyle = '#f7c9dc'; ctx.beginPath(); ctx.roundRect(-bw - 4 * s, -14 * s, bw * 2 + 8 * s, 10 * s, 5 * s); ctx.fill(); ctx.stroke();
    // head (peeking over basket)
    ctx.fillStyle = '#e9d8c4';
    ctx.beginPath(); ctx.arc(-22 * s, -58 * s, 11 * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(22 * s, -58 * s, 11 * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f7c9dc'; ctx.beginPath(); ctx.arc(-22 * s, -58 * s, 5 * s, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(22 * s, -58 * s, 5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#e9d8c4'; ctx.beginPath(); ctx.ellipse(0, -36 * s, 34 * s, 28 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
    // paws on basket rim
    ctx.beginPath(); ctx.ellipse(-30 * s, -12 * s, 10 * s, 7 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(30 * s, -12 * s, 10 * s, 7 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
    // face
    ctx.fillStyle = '#fffaf3'; ctx.beginPath(); ctx.ellipse(0, -28 * s, 12 * s, 8.5 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(0, -31 * s, 3.6 * s, 2.6 * s, 0, 0, 7); ctx.fill();
    ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    if (p.happy > 0) { // ^^ eyes
      ctx.beginPath(); ctx.moveTo(-17 * s, -40 * s); ctx.lineTo(-13 * s, -45 * s); ctx.lineTo(-9 * s, -40 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9 * s, -40 * s); ctx.lineTo(13 * s, -45 * s); ctx.lineTo(17 * s, -40 * s); ctx.stroke();
    } else if (p.hurt > 0) { // > < eyes
      ctx.beginPath(); ctx.moveTo(-17 * s, -46 * s); ctx.lineTo(-10 * s, -42 * s); ctx.lineTo(-17 * s, -38 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17 * s, -46 * s); ctx.lineTo(10 * s, -42 * s); ctx.lineTo(17 * s, -38 * s); ctx.stroke();
    } else {
      const blink = (t % 3.4) < 0.12;
      ctx.fillStyle = OUT;
      if (blink) { ctx.beginPath(); ctx.moveTo(-17 * s, -42 * s); ctx.lineTo(-9 * s, -42 * s); ctx.moveTo(9 * s, -42 * s); ctx.lineTo(17 * s, -42 * s); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(-13 * s, -42 * s, 3.4 * s, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(13 * s, -42 * s, 3.4 * s, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-12 * s, -43.4 * s, 1.2 * s, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(14 * s, -43.4 * s, 1.2 * s, 0, 7); ctx.fill(); }
    }
    ctx.beginPath(); ctx.moveTo(-4 * s, -25 * s); ctx.quadraticCurveTo(0, -21 * s, 4 * s, -25 * s); ctx.stroke();
    ctx.fillStyle = 'rgba(232,97,143,.55)'; ctx.beginPath(); ctx.ellipse(-24 * s, -30 * s, 6 * s, 3.6 * s, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(24 * s, -30 * s, 6 * s, 3.6 * s, 0, 0, 7); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // ---------- item catalogue ----------
  const TYPES = {
    heart: { pts: 10, good: true, size: 26, draw: (o, t) => drawHeart(o.x, o.y, o.sz, '#a78bfa', true) },
    mic: { pts: 15, good: true, size: 30, draw: (o) => drawMic(o.x, o.y, o.sz) },
    mochi: { pts: 30, good: true, size: 32, draw: (o, t) => drawMochi(o.x, o.y, o.sz, t) },
    star: { pts: 20, good: true, power: true, size: 34, draw: (o, t) => drawStar(o.x, o.y, o.sz, t, '#ffd966') },
    life: { pts: 5, good: true, life: true, size: 30, draw: (o, t) => drawLife(o.x, o.y, o.sz, t) },
    cloud: { bad: true, size: 46, draw: (o, t) => drawCloud(o.x, o.y, o.sz, t) },
    bolt: { bad: true, size: 34, draw: (o) => drawBolt(o.x, o.y, o.sz) },
  };
  const POWERS = {
    magnet: { label: 'heart magnet', icon: '🧲', dur: 7 },
    slow: { label: 'slow motion', icon: '🐢', dur: 6 },
    big: { label: 'big basket', icon: '🧺', dur: 8 },
    shield: { label: 'storm shield', icon: '🛡️', dur: 9 },
    double: { label: 'double points', icon: '✨', dur: 8 },
  };
  const LEVEL_NAMES = ['warm up', 'first stage', 'encore!', 'rain check', 'thunder fan chant', 'windy night', 'zig zag love', 'the big concert', 'world tour', 'forever purple'];
  const RANKS = [[0, 'trainee bear 🐻'], [400, 'rookie stan 🌱'], [1200, 'certified army 💜'], [2500, 'fan chant pro 📣'], [4500, 'front row legend 🎤'], [7000, 'borahae royalty 👑'], [11000, 'forever purple ✨']];
  const rankFor = (sc) => RANKS.filter(([m]) => sc >= m).pop()[1];

  // ---------- state ----------
  let player, items, parts, floats, keys = {}, pointerX = null;
  let score, lives, level, caught, combo, bestCombo, misses, spawnT, elapsed, running = false, paused = false, last = 0, power = {}, levelCaught;
  const PER_LEVEL = 14;

  function lvlParams(L) {
    return {
      speed: (125 + (L - 1) * 24) * (H / 560),
      spawn: Math.max(0.3, 0.95 * Math.pow(0.88, L - 1)),
      bad: Math.min(0.42, 0.1 + L * 0.035),
      bolts: L >= 5,
      wind: L >= 4 ? Math.min(90, (L - 3) * 18) : 0,
      zig: L >= 6 ? Math.min(0.5, (L - 5) * 0.12) : 0,
      double: L >= 8 ? Math.min(0.35, (L - 7) * 0.1) : 0,
    };
  }

  function reset() {
    player = { x: W / 2, y: H - 70 * S, vx: 0, hurt: 0, happy: 0, big: 0, shield: 0 };
    items = []; parts = []; floats = []; power = {};
    score = 0; lives = 3; level = 1; caught = 0; levelCaught = 0; combo = 0; bestCombo = 0; misses = 0; spawnT = 0.6; elapsed = 0;
    updateHud();
  }

  function spawn() {
    const P = lvlParams(level);
    const r = Math.random();
    let type;
    if (r < P.bad) type = P.bolts && Math.random() < 0.35 ? 'bolt' : 'cloud';
    else {
      const g = Math.random();
      type = g < 0.05 ? 'star' : g < 0.075 && lives < 5 ? 'life' : g < 0.22 ? 'mochi' : g < 0.45 ? 'mic' : 'heart';
    }
    const T = TYPES[type];
    const sz = T.size * S;
    const o = { type, x: sz + Math.random() * (W - sz * 2), y: -sz, sz, vy: P.speed * (type === 'bolt' ? 1.55 : type === 'mochi' ? 1.12 : 1) * (0.85 + Math.random() * 0.3), ph: Math.random() * 6, zig: Math.random() < P.zig ? 60 + Math.random() * 60 : 0, rot: 0 };
    o.x0 = o.x;
    items.push(o);
  }

  function burst(x, y, col, n = 12, spd = 220) {
    if (RM.matches) { n = Math.ceil(n / 3); spd *= 0.5; }
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = spd * (0.4 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.7 + Math.random() * 0.4, col, r: 2 + Math.random() * 3.5, heart: Math.random() < 0.3 }); }
  }
  function floatText(x, y, txt, col = '#fff', size = 22) { floats.push({ x, y, txt, col, size, life: 1 }); }

  function shake() { if (RM.matches) return; stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); }

  function banner(big, small) {
    const b = $('banner'); b.innerHTML = `<b>${big}</b><span>${small}</span>`; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('go'), 1750);
  }

  function mult() { return Math.min(4, 1 + Math.floor(combo / 5) * 0.5) * (power.double > 0 ? 2 : 1); }

  function collect(o) {
    const T = TYPES[o.type];
    if (T.bad) {
      if (player.shield > 0) { burst(o.x, o.y, '#f7c9dc', 16); floatText(o.x, o.y - 10, 'blocked!', '#f7c9dc'); tone(880, 0.1, 'square', 0.05); return; }
      lives--; combo = 0; player.hurt = 1; player.happy = 0; shake(); sfx.hurt(); burst(o.x, o.y, '#8e86a8', 18, 260);
      if (lives > 0) say((o.type === 'bolt' ? 'Zapped by lightning. ' : 'Hit by a storm cloud. ') + lives + (lives === 1 ? ' life' : ' lives') + ' left.');
      floatText(o.x, o.y - 10, o.type === 'bolt' ? 'zap! -1 💔' : 'stormy! -1 💔', '#ffb3c7', 24);
      if (lives <= 0) return end();
      updateHud(); return;
    }
    combo++; bestCombo = Math.max(bestCombo, combo); caught++; levelCaught++;
    const gain = Math.round(T.pts * mult() * (1 + (level - 1) * 0.1));
    score += gain; player.happy = 0.35;
    if (T.life) { lives = Math.min(5, lives + 1); floatText(o.x, o.y - 18, '+1 life 💗', '#ffb3c7', 24); sfx.big(); say('Extra life. ' + lives + ' lives.'); }
    else if (T.power) {
      const keysP = Object.keys(POWERS); const k = keysP[Math.floor(Math.random() * keysP.length)];
      power[k] = POWERS[k].dur; if (k === 'big') player.big = POWERS[k].dur; if (k === 'shield') player.shield = POWERS[k].dur;
      floatText(o.x, o.y - 20, POWERS[k].icon + ' ' + POWERS[k].label + '!', '#ffe9a3', 24); sfx.power(); say('Power up: ' + POWERS[k].label + '.');
    } else if (o.type === 'mochi') sfx.big(); else sfx.catch(Math.min(combo, 8));
    floatText(o.x, o.y, '+' + gain, o.type === 'mochi' ? '#ffd1e3' : '#fff');
    burst(o.x, o.y, o.type === 'mochi' ? '#f7a8c8' : o.type === 'star' ? '#ffd966' : '#d8b4fe', o.type === 'mochi' ? 18 : 10);
    if (combo > 0 && combo % 10 === 0) { floatText(W / 2, H * 0.3, ['fighting! 💪', 'so good! 💜', 'unstoppable!', 'army power!', 'legendary!'][Math.min(4, combo / 10 - 1)], '#f7c9dc', 34); }
    if (levelCaught >= PER_LEVEL) levelUp();
    updateHud();
  }

  function levelUp() {
    level++; levelCaught = 0; score += level * 50;
    banner('level ' + level, LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)] + ' · +' + level * 50);
    say('Level ' + level + ', ' + LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)] + '. Score ' + score.toLocaleString() + '.');
    sfx.level(); for (let i = 0; i < 4; i++) burst(Math.random() * W, H * 0.4 + Math.random() * 80, ['#f7c9dc', '#d8b4fe', '#ffd966'][i % 3], 14, 300);
    const hint = { 4: 'the wind picks up 🌬️', 5: 'watch for lightning ⚡', 6: 'hearts start to zig zag', 8: 'double drops!' }[level];
    if (hint) setTimeout(() => floatText(W / 2, H * 0.55, hint, '#ffe9a3', 22), 900);
  }

  function updateHud() {
    $('h-score').textContent = score.toLocaleString();
    $('h-level').textContent = level;
    $('h-lives').textContent = '💜'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, 3 - lives));
    $('h-lives').setAttribute('aria-label', lives + (lives === 1 ? ' life' : ' lives'));
    $('h-combo').textContent = 'x' + mult().toFixed(mult() % 1 ? 1 : 0);
    $('h-combo-wrap').style.opacity = combo >= 5 || power.double > 0 ? 1 : 0.55;
    $('h-prog').style.width = (levelCaught / PER_LEVEL * 100) + '%';
  }

  // ---------- loop ----------
  let gen = 0;
  function step(now, g) {
    if (!running || g !== gen) return;
    let dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (paused) { requestAnimationFrame((n) => step(n, g)); return; }
    const t = now / 1000;
    const slow = power.slow > 0 ? 0.55 : 1;
    elapsed += dt;
    for (const k in power) { power[k] -= dt; if (power[k] <= 0) delete power[k]; }
    player.big = power.big || 0; player.shield = power.shield || 0;
    renderPowers();

    // player movement
    const spd = 900 * (W / 780 + 0.3);
    let target = null;
    if (keys.left || keys.right) { player.vx += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * spd * 5 * dt; player.vx *= Math.pow(0.0008, dt); }
    else if (pointerX != null) { target = pointerX; const nx = player.x + (target - player.x) * Math.min(1, dt * 16); player.vx = (nx - player.x) / Math.max(dt, 0.001); player.x = nx; }
    else player.vx *= Math.pow(0.001, dt);
    if (target == null) player.x += player.vx * dt;
    const half = 58 * S * (player.big > 0 ? 1.35 : 1);
    if (player.x < half) { player.x = half; player.vx = 0; } if (player.x > W - half) { player.x = W - half; player.vx = 0; }
    player.hurt = Math.max(0, player.hurt - dt); player.happy = Math.max(0, player.happy - dt);

    // spawn
    const P = lvlParams(level);
    spawnT -= dt * slow;
    if (spawnT <= 0) { spawn(); if (Math.random() < P.double) spawn(); spawnT = P.spawn * (0.7 + Math.random() * 0.6); }

    // items
    const catchY = player.y - 12 * S;
    for (let i = items.length - 1; i >= 0; i--) {
      const o = items[i]; const T = TYPES[o.type];
      o.y += o.vy * dt * slow;
      if (o.zig) o.x = o.x0 + Math.sin(o.y / 50 + o.ph) * o.zig;
      if (P.wind) { o.x0 += Math.sin(t * 0.7) * P.wind * dt; if (!o.zig) o.x = o.x0; }
      if (power.magnet > 0 && T.good && o.y > H * 0.25) { o.x0 += (player.x - o.x) * dt * 3.2; if (!o.zig) o.x = o.x0; else o.x += (player.x - o.x) * dt * 3.2; }
      o.x = Math.max(o.sz * 0.6, Math.min(W - o.sz * 0.6, o.x));
      if (o.y > catchY - o.sz * 0.6 && o.y < catchY + 26 * S && Math.abs(o.x - player.x) < half + o.sz * 0.35) { items.splice(i, 1); collect(o); if (!running) return; continue; }
      if (o.y > H + o.sz) {
        items.splice(i, 1);
        if (T.good && !T.power && !T.life) {
          misses++; combo = 0; sfx.miss(); floatText(o.x, H - 30, 'missed', 'rgba(255,255,255,.6)', 16);
          if (misses % 6 === 0) { lives--; player.hurt = 0.8; shake(); sfx.hurt(); floatText(W / 2, H * 0.4, 'too many misses! -1 💔', '#ffb3c7', 26); if (lives <= 0) return end(); say('Too many missed hearts. ' + lives + (lives === 1 ? ' life' : ' lives') + ' left.'); }
          updateHud();
        }
      }
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life <= 0) parts.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life -= dt * 0.9; f.y -= 46 * dt; if (f.life <= 0) floats.splice(i, 1); }

    draw(t);
    requestAnimationFrame((n) => step(n, g));
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    if (power.slow > 0) { ctx.fillStyle = 'rgba(120,180,255,.08)'; ctx.fillRect(0, 0, W, H); }
    drawScenery(t);
    for (const o of items) TYPES[o.type].draw(o, t);
    drawBear(player, t);
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4)); ctx.fillStyle = p.col;
      if (p.heart) { heartPath(p.x, p.y, p.r * 2.4); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6)); ctx.font = `700 ${f.size * Math.max(0.85, S)}px "Caveat", cursive`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,18,55,.7)'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function renderPowers() {
    const el = $('h-powers');
    const html = Object.keys(power).map((k) => `<span class="pill">${POWERS[k].icon} ${Math.ceil(power[k])}s</span>`).join('');
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }

  // ---------- screens ----------
  function show(id) {
    document.querySelectorAll('.ov').forEach((o) => {
      const on = o.id === id; o.classList.toggle('show', on);
      o.inert = !on; if (on) o.removeAttribute('aria-hidden'); else o.setAttribute('aria-hidden', 'true');
    });
  }
  const focusEl = (el) => { if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } };

  function start() {
    if (running) return; // Enter + click on the same button must not start two loops
    ac(); reset(); show(null); running = true; paused = false; last = performance.now();
    $('pause').textContent = '⏸'; $('pause').setAttribute('aria-label', 'pause');
    LB.startRun('catch');
    banner('level 1', LEVEL_NAMES[0]);
    focusEl(stage);
    say('Game started. Level 1. Move with the arrow keys or A and D. P pauses.');
    const g = ++gen;
    requestAnimationFrame((n) => step(n, g));
  }

  function end() {
    running = false; sfx.over(); updateHud();
    const newBest = LB.setBest('catch', score);
    $('o-score').textContent = score.toLocaleString();
    $('o-rank').textContent = rankFor(score);
    $('o-stats').innerHTML = `<span>level ${level}</span><span>${caught} caught</span><span>best combo ${bestCombo}</span><span>${Math.round(elapsed)}s</span>`;
    $('o-best').textContent = newBest && score > 0 ? 'new personal best! 🎉' : 'your best: ' + LB.best('catch').toLocaleString();
    $('o-name').value = LB.lastName(); $('o-saved').textContent = '';
    $('o-form').style.display = score > 0 ? '' : 'none';
    show('ov-over'); loadLb($('o-lb'));
    focusEl(score > 0 ? $('o-name') : $('btn-again'));
    say('Game over. You scored ' + score.toLocaleString() + ', ' + rankFor(score).replace(/[^\p{L}\p{N} ]/gu, '').trim() + '.' + (newBest && score > 0 ? ' New personal best.' : '') + (score > 0 ? ' Type a name to save your score.' : ''));
    if (newBest && score > 0) confetti();
  }

  function setNote(isOnline) { document.querySelectorAll('[data-lb-note="catch"]').forEach((n) => n.textContent = isOnline ? 'live, worldwide' : 'saved on this device'); }
  async function loadLb(el, hi, res) {
    if (!res) { el.innerHTML = '<li class="ghost"></li><li class="ghost"></li><li class="ghost"></li>'; el.setAttribute('aria-busy', 'true'); res = await LB.top('catch'); }
    LB.render(el, res, hi); el.removeAttribute('aria-busy');
    setNote(res.online);
  }

  function confetti() {
    if (RM.matches) return;
    const box = $('confetti'); box.innerHTML = '';
    for (let i = 0; i < 70; i++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = ['#f7c9dc', '#d8b4fe', '#ffd966', '#fff', '#a78bfa'][i % 5]; c.style.animationDuration = 1.6 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * 0.6 + 's'; box.appendChild(c); }
    setTimeout(() => box.innerHTML = '', 4200);
  }

  function setPause(p) {
    if (!running || paused === p) return; paused = p; show(p ? 'ov-pause' : null);
    $('pause').textContent = p ? '▶' : '⏸'; $('pause').setAttribute('aria-label', p ? 'resume' : 'pause');
    if (p) { focusEl($('btn-resume')); say('Paused.'); } else { focusEl(stage); last = performance.now(); }
  }

  // ---------- input ----------
  // typing in the name box or pressing Enter/Space on a button must never be eaten by the game
  const typing = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]');
  const control = (t) => t && t.closest && t.closest('button, a, input, textarea, select, summary, [contenteditable="true"]');
  addEventListener('keydown', (e) => {
    if (typing(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (running && !paused) {
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { keys.left = true; pointerX = null; e.preventDefault(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { keys.right = true; pointerX = null; e.preventDefault(); }
    }
    if (e.key === 'p' || e.key === 'P' || (e.key === 'Escape' && running)) setPause(!paused);
    if ((e.key === ' ' || e.key === 'Enter') && !running && !control(e.target) && $('ov-start').classList.contains('show')) { e.preventDefault(); start(); }
  });
  addEventListener('keyup', (e) => { if (['ArrowLeft', 'a', 'A'].includes(e.key)) keys.left = false; if (['ArrowRight', 'd', 'D'].includes(e.key)) keys.right = false; });
  const px = (e) => e.clientX - stage.getBoundingClientRect().left;
  stage.addEventListener('pointermove', (e) => { if (running && !paused) pointerX = px(e); });
  stage.addEventListener('pointerdown', (e) => { if (running && !paused && !e.target.closest('button')) pointerX = px(e); });
  addEventListener('blur', () => setPause(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

  $('btn-start').addEventListener('click', start);
  $('btn-again').addEventListener('click', start);
  $('btn-resume').addEventListener('click', () => setPause(false));
  $('pause').addEventListener('click', () => setPause(!paused));
  $('mute').addEventListener('click', () => setMute(!muted));
  let saving = false;
  $('o-form').addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (saving || running) return;
    const name = $('o-name').value.trim(); if (!name) { $('o-saved').textContent = 'type a name first'; focusEl($('o-name')); return; }
    saving = true; $('o-form').querySelector('button').disabled = true;
    LB.saveName(name); $('o-saved').textContent = 'saving...';
    let r;
    try { r = await LB.submit('catch', name, score); } catch (err) { r = { online: false, rank: null, message: 'could not save, sorry' }; }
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
  show('ov-start');
  resize(); reset();
  addEventListener('resize', () => { resize(); if (!running) draw(performance.now() / 1000); });
  $('start-best').textContent = LB.best('catch') ? 'your best: ' + LB.best('catch').toLocaleString() : 'no score yet, go!';
  loadLb($('side-lb'));
  // idle animation behind the start screen
  (function idle(now) { if (running) return; const t = now / 1000; player.x = W / 2 + Math.sin(t) * W * 0.25; player.vx = Math.cos(t) * 300; draw(t); requestAnimationFrame(idle); })(0);
})();
