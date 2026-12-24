/* ==========================================================
   Anika's corner · motion + easter eggs (needs main.js)
   - receipt prints line by line, ticket tilt + ADMITTED stamp
   - peek-bear tucks away on mobile scroll, waits on blog posts
   - December hearts snowfall + bear scarf, "borahae" ocean,
     Konami bear spin + Mochi confetti, 10 taps = bear nap
   Everything respects prefers-reduced-motion.
   ========================================================== */
(function () {
  'use strict';
  if (window.__anikaFx) return;
  window.__anikaFx = true;

  const root = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => RM.matches;
  const toast = (m, ms) => { if (window.anika && window.anika.toast) window.anika.toast(m, ms); };
  const play = (n) => { if (window.sfx) window.sfx.play(n); };
  const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  const params = new URLSearchParams(location.search);

  // ---------- receipt print effect (home) ----------
  function receipt() {
    const r = document.querySelector('.receipt');
    if (!r || reduced() || !('IntersectionObserver' in window)) return;
    if (r.getBoundingClientRect().top < innerHeight) return; // already on screen: leave it be
    let i = 0;
    Array.from(r.children).forEach((c) => {
      if (c.tagName === 'UL') c.querySelectorAll('li').forEach((li) => { li.classList.add('pl'); li.style.setProperty('--i', i++); });
      else { c.classList.add('pl'); c.style.setProperty('--i', i++); }
    });
    r.classList.add('will-print');
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) { r.classList.add('printing'); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(r);
  }

  // ---------- tickets: tilt on hover, ADMITTED stamp on click ----------
  function tickets() {
    const ts = document.querySelectorAll('.ticket');
    if (!ts.length) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    ts.forEach((t) => {
      if (fine && !reduced()) {
        t.addEventListener('pointermove', (e) => {
          const r = t.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
          t.style.setProperty('--ry', (px * 16).toFixed(2) + 'deg');
          t.style.setProperty('--rx', (-py * 12).toFixed(2) + 'deg');
          t.classList.add('tilting');
        });
        t.addEventListener('pointerleave', () => t.classList.remove('tilting'));
      }
      t.addEventListener('click', (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (t.classList.contains('admitted')) return;
        if (!t.querySelector('.admit-stamp')) t.insertAdjacentHTML('beforeend', '<span class="admit-stamp" aria-hidden="true">ADMITTED ✿</span>');
        t.classList.add('admitted');
        play('thunk');
        if (reduced() || !t.href) return;
        e.preventDefault();
        setTimeout(() => { location.href = t.href; }, 480);
      });
    });
  }

  // ---------- peek-bear: tuck on mobile scroll down, wait on blog posts ----------
  function peekBear() {
    const bear = document.getElementById('peek-bear');
    if (!bear) return;
    const path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '');
    const isPost = /^\/blog\/[^/]+$/.test(path) && !/\/(index|feed)$/.test(path) && !!document.querySelector('.prose, article[data-slug]');
    const mq = matchMedia('(max-width: 700px)');
    let ticking = false;
    let target = null;
    if (isPost) {
      bear.classList.add('post-hide');
      target = document.querySelector('.author-box, [data-author-box], .post-author, .related-posts, .related, .prose .sign');
    }
    const update = () => {
      ticking = false;
      const y = scrollY;
      if (isPost) {
        const docH = document.documentElement.scrollHeight;
        const nearEnd = y + innerHeight > docH - 900 || (target && target.getBoundingClientRect().top < innerHeight * 0.9);
        bear.classList.toggle('post-hide', !nearEnd);
      }
      // on small screens the bear stays tucked (ears only) so it never covers text or buttons,
      // and comes out to say hi once the reader reaches the end of the page
      const atBottom = y + innerHeight > document.documentElement.scrollHeight - 140;
      bear.classList.toggle('tucked', mq.matches && !atBottom);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update, { passive: true });
    update();
  }

  // ---------- 10 taps on the bear: nap time ----------
  function napTaps() {
    let n = 0, lastTap = 0;
    document.addEventListener('click', (e) => {
      const bear = e.target.closest && e.target.closest('#peek-bear');
      if (!bear) return;
      if (bear.classList.contains('napping')) { e.stopImmediatePropagation(); toast('zzz... 💤'); return; }
      const now = Date.now();
      n = now - lastTap < 1600 ? n + 1 : 1;
      lastTap = now;
      if (n >= 10) {
        n = 0;
        e.stopImmediatePropagation();
        bear.classList.add('napping');
        bear.setAttribute('aria-label', 'The bear is napping');
        toast('shh... the bear is taking a nap 💤', 3200);
        setTimeout(() => { bear.classList.remove('napping'); bear.setAttribute('aria-label', 'Say hi to the bear'); toast('the bear is awake again ʕ•ᴥ•ʔ'); }, 7000);
      }
    }, true);
  }

  // ---------- December: tiny hearts snowfall + bear scarf ----------
  function december() {
    const force = params.get('fx') === 'december';
    if (new Date().getMonth() !== 11 && !force) return;
    root.classList.add('december');
    if (reduced() || document.querySelector('canvas')) return;
    const layer = document.createElement('div');
    layer.className = 'fx-layer fx-snow';
    layer.setAttribute('aria-hidden', 'true');
    const glyphs = ['♡', '✦', '✿', '♡', '·', '✧'];
    const count = innerWidth < 700 ? 9 : 16;
    let left = count;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      s.textContent = glyphs[i % glyphs.length];
      s.style.left = (Math.random() * 100).toFixed(1) + '%';
      s.style.fontSize = (10 + Math.random() * 10).toFixed(0) + 'px';
      s.style.color = i % 3 === 0 ? '#f2a7c3' : i % 3 === 1 ? '#b99cf2' : '#cbb8ef';
      s.style.setProperty('--sway', (Math.random() * 60 - 30).toFixed(0) + 'px');
      s.style.animationDuration = (10 + Math.random() * 8).toFixed(1) + 's';
      s.style.animationDelay = (-Math.random() * 10).toFixed(1) + 's';
      s.addEventListener('animationend', () => { s.remove(); if (--left <= 0) layer.remove(); });
      layer.appendChild(s);
    }
    document.body.appendChild(layer);
  }

  // ---------- type "borahae": purple ocean for 8 seconds ----------
  function borahae() {
    let buf = '';
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || !e.key || e.key.length !== 1) return;
      if (document.body && document.body.hasAttribute('data-own-borahae')) return; // a page (Lavender Rush) runs its own version
      buf = (buf + e.key.toLowerCase()).slice(-7);
      if (buf === 'borahae') { buf = ''; ocean(); }
    });
    if (params.get('fx') === 'borahae') setTimeout(ocean, 300);
  }
  function ocean() {
    if (document.querySelector('.fx-ocean')) return;
    const o = document.createElement('div');
    o.className = 'fx-layer fx-ocean';
    o.setAttribute('aria-hidden', 'true');
    o.innerHTML = '<div class="wave w1"></div><div class="wave w2"></div><div class="wave w3"></div><p class="ocean-text">borahae 💜<small>i purple you</small></p>';
    document.body.appendChild(o);
    play('musicbox');
    toast('borahae 💜 i purple you', 2600);
    requestAnimationFrame(() => o.classList.add('show'));
    let gone = false;
    const close = () => {
      if (gone) return; gone = true;
      o.classList.remove('show');
      document.removeEventListener('keydown', esc);
      setTimeout(() => o.remove(), reduced() ? 0 : 700);
    };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    o.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    setTimeout(close, 8000);
  }

  // ---------- Konami code: bear spin + Mochi confetti ----------
  function konami() {
    const code = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
    let pos = 0;
    document.addEventListener('keydown', (e) => {
      if (typing(e.target) || !e.key) return;
      const k = e.key.toLowerCase();
      pos = k === code[pos] ? pos + 1 : (k === code[0] ? 1 : 0);
      if (pos === code.length) { pos = 0; party(); }
    });
    if (params.get('fx') === 'konami') setTimeout(party, 300);
  }
  const MOCHI = '<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M4 26 C 2 12, 12 4, 20 4 C 28 4, 38 12, 36 26 C 36 30, 4 30, 4 26 Z" fill="#fffaf3" stroke="#2c2340" stroke-width="2"/><circle cx="14" cy="18" r="1.8" fill="#2c2340"/><circle cx="26" cy="18" r="1.8" fill="#2c2340"/><ellipse cx="10" cy="22" rx="3" ry="1.8" fill="#f2a7c3"/><ellipse cx="30" cy="22" rx="3" ry="1.8" fill="#f2a7c3"/><path d="M18 21 Q20 23 22 21" fill="none" stroke="#2c2340" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const HEART = (c) => `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M20 33 C 6 23, 2 15, 6 8 C 10 1, 18 3, 20 10 C 22 3, 30 1, 34 8 C 38 15, 34 23, 20 33 Z" fill="${c}"/></svg>`;
  function party() {
    toast('mochi party! ʕ•ᴥ•ʔ 💜', 2600);
    play('chime');
    if (reduced()) return;
    document.querySelectorAll('#peek-bear, .bear-sit, .foot-bear, .brand svg, [data-bear="sit"]').forEach((b) => {
      b.classList.remove('fx-spin'); void b.offsetWidth; b.classList.add('fx-spin');
      setTimeout(() => b.classList.remove('fx-spin'), 1300);
    });
    const layer = document.createElement('div');
    layer.className = 'fx-layer fx-confetti';
    layer.setAttribute('aria-hidden', 'true');
    const colors = ['#8b5cf6', '#b99cf2', '#f2a7c3', '#cbb8ef'];
    for (let i = 0; i < 40; i++) {
      const p = document.createElement('span');
      p.innerHTML = i % 4 === 0 ? MOCHI : HEART(colors[i % colors.length]);
      p.style.left = (Math.random() * 100).toFixed(1) + '%';
      p.style.width = (i % 4 === 0 ? 30 + Math.random() * 12 : 12 + Math.random() * 12).toFixed(0) + 'px';
      p.style.setProperty('--dx', (Math.random() * 160 - 80).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360).toFixed(0) + 'deg');
      p.style.animationDuration = (2.2 + Math.random() * 1.6).toFixed(2) + 's';
      p.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      layer.appendChild(p);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 4600);
  }

  // ---------- console hello for curious recruiters ----------
  function hello() {
    const L = (window.anika && window.anika.LINKS) || {};
    try {
      console.log('%cʕ•ᴥ•ʔ hi there, curious one!', 'font: 600 18px Georgia, serif; color: #7a58c2;');
      console.log('%cHiring a marketer who loves stories? Say hi to Anika: ' + (L.email || 'anikaaktertonni90@gmail.com') + (L.linkedin ? '\nLinkedIn: ' + L.linkedin : '') + '\n(psst: try typing "borahae", or the Konami code)', 'font: 13px system-ui, sans-serif; color: #a8357a;');
    } catch (e) {}
  }

  function start() {
    receipt();
    tickets();
    peekBear();
    napTaps();
    december();
    borahae();
    konami();
    hello();
  }
  if (window.anika && window.anika.ready) start();
  else document.addEventListener('anika:ready', start, { once: true });
})();
