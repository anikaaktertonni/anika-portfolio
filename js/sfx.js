/* ==========================================================
   Anika's corner · tiny sound effects (WebAudio, no files)
   OFF by default. The speaker button next to the theme toggle
   turns it on; the choice is saved in localStorage ('sfx').
   Other scripts: window.sfx.play('pop' | 'rustle' | 'thunk' |
   'musicbox' | 'musicboxDown' | 'tape' | 'boop' | 'chime')
   Any element with data-sfx="name" plays that sound on click.
   ========================================================== */
(function () {
  'use strict';
  if (window.sfx) return;
  const KEY = 'sfx';
  let on = false;
  try { on = localStorage.getItem(KEY) === '1'; } catch (e) {}
  let ctx = null, master = null, noiseBuf = null, last = 0;

  function audio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  // one oscillator note with a soft envelope
  function tone(type, f0, f1, dur, vol, delay) {
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // filtered noise burst
  function noise(filterType, f0, f1, dur, vol, delay, q) {
    const t = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    f.type = filterType; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.2); src.stop(t + dur + 0.02);
  }

  const SOUNDS = {
    pop() { tone('sine', 520, 1180, 0.09, 0.5); tone('triangle', 1400, 1800, 0.05, 0.12, 0.01); },
    rustle() { noise('bandpass', 2400, 4200, 0.09, 0.35, 0, 0.8); noise('bandpass', 3200, 1800, 0.12, 0.25, 0.06, 0.8); },
    thunk() { tone('sine', 150, 55, 0.16, 0.9); noise('lowpass', 900, 200, 0.06, 0.4); },
    musicbox() { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => { tone('triangle', f, f, 0.55, 0.22, i * 0.09); tone('sine', f * 2, f * 2, 0.25, 0.05, i * 0.09); }); },
    musicboxDown() { [2093, 1568, 1318.5, 1046.5].forEach((f, i) => { tone('triangle', f, f, 0.55, 0.22, i * 0.09); tone('sine', f * 2, f * 2, 0.25, 0.05, i * 0.09); }); },
    tape() { noise('highpass', 700, 5200, 0.22, 0.45, 0, 0.7); noise('bandpass', 1800, 3600, 0.08, 0.2, 0.12, 2); },
    boop() { tone('sine', 560, 360, 0.14, 0.55); },
    chime() { tone('triangle', 1318.5, 1318.5, 0.35, 0.2); tone('triangle', 1975.5, 1975.5, 0.45, 0.16, 0.08); },
  };

  function play(name, force) {
    if ((!on && !force) || !SOUNDS[name]) return;
    const now = performance.now();
    if (now - last < 90) return; // one sound per gesture
    last = now;
    try { if (!audio()) return; SOUNDS[name](); } catch (e) {}
  }

  function set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    document.querySelectorAll('#sfx-btn').forEach((b) => b.setAttribute('aria-pressed', on ? 'true' : 'false'));
    if (on) play('chime');
  }

  window.sfx = { play, set, enabled: () => on };
  window.SFX = window.sfx;

  const ICONS = `<svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg><svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;

  function setupButton() {
    let b = document.getElementById('sfx-btn');
    if (!b) {
      const theme = document.getElementById('theme-btn');
      if (!theme) return;
      theme.insertAdjacentHTML('beforebegin', `<button class="sfx-btn" id="sfx-btn" type="button" aria-label="Sound effects" aria-pressed="false" title="sound effects">${ICONS}</button>`);
      b = document.getElementById('sfx-btn');
    }
    b.hidden = false;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (b._sfx) return;
    b._sfx = true;
    b.addEventListener('click', () => {
      set(!on);
      if (window.anika && window.anika.toast) window.anika.toast(on ? 'sound on ♪' : 'sound off');
    });
  }

  function hooks() {
    // paper rustle on nav clicks: wait a beat so the sound is heard before the page changes
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('.nav-links a, .brand');
      if (!a || !on) return;
      play('rustle');
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.hasAttribute('download') || a.target === '_blank' || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.hash) return;
      e.preventDefault();
      setTimeout(() => { location.href = a.href; }, 130);
    });
    // generic hook
    document.addEventListener('click', (e) => {
      const el = e.target.closest && e.target.closest('[data-sfx]');
      if (el) play(el.getAttribute('data-sfx'));
    });
    // tape rip when any lightbox / dialog opens
    const isOpen = (el) => (el.tagName === 'DIALOG' ? el.open : (el.classList.contains('open') || el.classList.contains('show') || el.classList.contains('is-open'))) && !el.hidden;
    const watch = (el) => {
      if (el._sfxWatch) return;
      el._sfxWatch = true;
      let was = isOpen(el);
      new MutationObserver(() => { const now = isOpen(el); if (now && !was) play('tape'); was = now; })
        .observe(el, { attributes: true, attributeFilter: ['class', 'open', 'hidden'] });
    };
    document.querySelectorAll('[role="dialog"], dialog, .lightbox').forEach(watch);
    new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      if (n.matches('[role="dialog"], dialog, .lightbox')) watch(n);
      n.querySelectorAll && n.querySelectorAll('[role="dialog"], dialog, .lightbox').forEach(watch);
    }))).observe(document.body, { childList: true, subtree: true });
  }

  function start() { setupButton(); hooks(); }
  if (window.anika && window.anika.ready) start();
  else document.addEventListener('anika:ready', start, { once: true });
})();
