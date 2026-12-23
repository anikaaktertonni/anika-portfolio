/* ==========================================================
   Anika's corner · shared script (safe to load with defer)
   - nav + footer: uses the static markup in #site-nav / #site-footer
     when present, builds it only when those hosts are empty
   - dark / light mode with a desk-lamp reveal
   - accessible mobile menu, scroll reveal, reading bar, the little bear
   - exposes window.anika (toast, hearts, bears, links) for fx.js / sfx.js
   ========================================================== */

// ---- the bear (original doodle, used as logo + mascot) ----
const BEAR_HEAD = `
<svg viewBox="0 0 40 40" aria-hidden="true">
  <circle cx="10" cy="11" r="6" fill="currentColor"/><circle cx="30" cy="11" r="6" fill="currentColor"/>
  <circle cx="10" cy="11" r="2.6" fill="#f2a7c3"/><circle cx="30" cy="11" r="2.6" fill="#f2a7c3"/>
  <ellipse cx="20" cy="22" rx="14" ry="12.5" fill="currentColor"/>
  <ellipse cx="20" cy="26" rx="6" ry="4.4" fill="var(--paper-soft)"/>
  <path d="M13 20 Q15 18 17 20 M23 20 Q25 18 27 20" fill="none" stroke="var(--paper-soft)" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M18.6 24.6 h2.8 l-1.4 1.6z" fill="currentColor"/>
</svg>`;

const BEAR_SIT = `
<svg viewBox="0 0 100 100" role="img" aria-label="A little bear holding a purple heart">
  <g stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="M30 54 C 16 68, 16 92, 30 96 L 70 96 C 84 92, 84 68, 70 54 Z" fill="#e9d8c4"/>
    <circle cx="30" cy="20" r="9" fill="#e9d8c4"/><circle cx="70" cy="20" r="9" fill="#e9d8c4"/>
    <ellipse cx="50" cy="38" rx="25" ry="21" fill="#e9d8c4"/>
    <ellipse cx="50" cy="45" rx="9" ry="6.5" fill="#fffaf3"/>
    <path d="M39 36 Q42 33 45 36 M55 36 Q58 33 61 36" fill="none"/>
    <path d="M47.5 42.5 h5 l-2.5 2.6z" fill="var(--ink)"/>
    <path d="M42 96 C 42 90, 48 90, 48 96 M52 96 C 52 90, 58 90, 58 96" fill="none"/>
  </g>
  <circle cx="30" cy="20" r="4" fill="#f2a7c3"/><circle cx="70" cy="20" r="4" fill="#f2a7c3"/>
  <ellipse cx="35" cy="45" rx="4" ry="2.6" fill="#f2a7c3"/><ellipse cx="65" cy="45" rx="4" ry="2.6" fill="#f2a7c3"/>
  <path class="heart-beat" d="M50 82 C 38 74, 36 66, 41 62 C 45 59, 49 61, 50 65 C 51 61, 55 59, 59 62 C 64 66, 62 74, 50 82 Z" fill="#8b5cf6" stroke="var(--ink)" stroke-width="2"/>
</svg>`;

const BEAR_PEEK = `
<svg viewBox="0 0 90 80" aria-hidden="true">
  <g stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="22" cy="24" r="10" fill="#e9d8c4"/><circle cx="68" cy="24" r="10" fill="#e9d8c4"/>
    <path d="M10 80 C 8 40, 30 22, 45 22 C 60 22, 82 40, 80 80 Z" fill="#e9d8c4"/>
    <ellipse cx="45" cy="56" rx="11" ry="8" fill="#fffaf3"/>
    <path d="M32 44 Q35 41 38 44 M52 44 Q55 41 58 44" fill="none"/>
    <path d="M42.5 53 h5 l-2.5 2.6z" fill="var(--ink)"/>
    <path d="M14 70 C 18 62, 26 62, 28 70 M62 70 C 64 62, 72 62, 76 70" fill="#e9d8c4"/>
  </g>
  <circle cx="22" cy="24" r="4.4" fill="#f2a7c3"/><circle cx="68" cy="24" r="4.4" fill="#f2a7c3"/>
  <ellipse cx="27" cy="54" rx="4" ry="2.6" fill="#f2a7c3"/><ellipse cx="63" cy="54" rx="4" ry="2.6" fill="#f2a7c3"/>
</svg>`;

const BEAR_SLEEP = `
<svg viewBox="0 -24 140 92" role="img" aria-label="A sleeping bear">
  <g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 60 C 10 60, 8 40, 28 30 C 46 20, 94 20, 110 38 C 120 50, 116 60, 102 60 Z" fill="#e9d8c4"/>
    <circle cx="20" cy="22" r="7" fill="#e9d8c4"/><circle cx="44" cy="20" r="7" fill="#e9d8c4"/>
    <ellipse cx="32" cy="40" rx="20" ry="16" fill="#e9d8c4"/>
    <ellipse cx="32" cy="46" rx="7" ry="5" fill="#fffaf3"/>
    <path d="M22 38 Q25.5 41 29 38 M35 38 Q38.5 41 42 38" fill="none"/>
  </g>
  <ellipse cx="18" cy="45" rx="3.2" ry="2" fill="#f2a7c3"/><ellipse cx="46" cy="45" rx="3.2" ry="2" fill="#f2a7c3"/>
  <path d="M30.8 44 h2.4 l-1.2 1.4z" fill="currentColor"/>
  <path d="M86 46 C 80 42, 79 37, 82 35 C 84.5 33.5, 86.5 35, 87 37 C 87.5 35, 89.5 33.5, 92 35 C 95 37, 94 42, 86 46 Z" fill="#8b5cf6"/>
  <g class="zz" font-family="Fraunces, Georgia, serif" font-style="italic" fill="currentColor">
    <text x="54" y="10" font-size="12" opacity=".7">z</text><text x="62" y="0" font-size="15" opacity=".55">z</text><text x="72" y="-10" font-size="18" opacity=".4">z</text>
  </g>
</svg>`;

const PAW = `<svg viewBox="-7 -8 14 14" aria-hidden="true"><g fill="currentColor"><ellipse cx="0" cy="2.6" rx="4.2" ry="3.4"/><ellipse cx="-4.6" cy="-2.6" rx="1.7" ry="2.1"/><ellipse cx="-1.6" cy="-5" rx="1.7" ry="2.1"/><ellipse cx="1.8" cy="-5" rx="1.7" ry="2.1"/><ellipse cx="4.8" cy="-2.6" rx="1.7" ry="2.1"/></g></svg>`;
const HEART = `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M20 33 C 6 23, 2 15, 6 8 C 10 1, 18 3, 20 10 C 22 3, 30 1, 34 8 C 38 15, 34 23, 20 33 Z" fill="currentColor"/></svg>`;
const LINKS = {
  email: 'anikaaktertonni90@gmail.com',
  linkedin: 'https://www.linkedin.com/in/anikaaktertonni',
  facebook: 'https://www.facebook.com/anika.tonni.604251',
  instagram: 'https://www.instagram.com/anikaanu19/',
  github: 'https://github.com/anikaaktertonni',
  resume: '/files/Anika-Akter-Toni-Resume.pdf',
};

// top menu (certificates lives in the footer and in page links)
const PAGES = [
  ['/', 'home'], ['/about', 'about'], ['/experience', 'experience'],
  ['/gallery', 'gallery'], ['/projects', 'projects'], ['/blog', 'blog'], ['/contact', 'contact'],
];

const SFX_ICONS = `<svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg><svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;

// ---- theme + js flag (the inline head snippet does this first; this is the fallback) ----
(function () {
  const d = document.documentElement;
  d.classList.add('js');
  let t = null;
  try { t = localStorage.getItem('theme'); } catch (e) {}
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (!d.getAttribute('data-theme')) d.setAttribute('data-theme', t);
})();

const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
function reducedMotion() { return RM.matches; }
function sfxPlay(name) { if (window.sfx && typeof window.sfx.play === 'function') window.sfx.play(name); }

function currentPath() {
  let p = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  if (p.startsWith('/blog')) return '/blog';
  if (p.startsWith('/projects')) return '/projects';
  return p || '/';
}

// ---- canonical markup (also written statically into every page by the integrator) ----
function navHTML() {
  return `<a class="skip-link" href="#main">skip to content</a>
  <div class="progress" aria-hidden="true"><span id="progress"></span></div>
  <nav class="nav" aria-label="Main">
    <div class="nav-inner">
      <a class="brand" href="/" aria-label="anika's corner, Anika Akter Toni home page"><span style="color:var(--violet)">${BEAR_HEAD}</span><span>anika's corner</span></a>
      <div class="nav-links" id="nav-links">
        ${PAGES.map(([href, label]) => `<a href="${href}">${label}</a>`).join('\n        ')}
        <a class="resume-pill" href="${LINKS.resume}" download>résumé ↓</a>
      </div>
      <div class="nav-tools">
        <button class="sfx-btn" id="sfx-btn" type="button" aria-label="Sound effects" aria-pressed="false" title="sound effects" hidden>${SFX_ICONS}</button>
        <button class="theme-btn" id="theme-btn" type="button" aria-label="Dark mode" aria-pressed="false" title="dark or light mode">
          <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        </button>
        <button class="burger" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nav-links"><span></span></button>
      </div>
    </div>
  </nav>`;
}

function footerHTML() {
  return `<footer class="site-footer">
    <div class="foot-bear">${BEAR_SLEEP}</div>
    <p class="bye">thanks for stopping by.</p>
    <nav class="foot-links" aria-label="Footer">
      <a href="/certificates">certificates</a>
      <a href="${LINKS.resume}" download>résumé ↓</a>
      <a href="mailto:${LINKS.email}">email</a>
      <a href="${LINKS.linkedin}" target="_blank" rel="noopener">linkedin ↗</a>
      <a href="${LINKS.instagram}" target="_blank" rel="noopener">instagram ↗</a>
      <a href="${LINKS.facebook}" target="_blank" rel="noopener">facebook ↗</a>
      <a href="${LINKS.github}" target="_blank" rel="noopener">github ↗</a>
      <a href="/blog/feed.xml">rss</a>
    </nav>
    <p class="copy">© <span data-year>${new Date().getFullYear()}</span> Anika Akter Toni · made with dramas, coffee &amp; a lot of purple 💜</p>
      <p class="copy credit">designed &amp; developed by <a href="https://fardinraafi.com" target="_blank" rel="noopener" title="Fardin Rahman Khan Raafi, web designer and marketer">Fardin Raafi</a></p>
  </footer>
  <button class="peek-bear" id="peek-bear" type="button" aria-label="Say hi to the bear">${BEAR_PEEK}</button>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
}

// ---- nav: use static markup when present, build only when the host is empty ----
function setupNav() {
  const host = document.getElementById('site-nav');
  if (!host) return;
  if (!host.querySelector('.nav')) host.innerHTML = navHTML();

  // active state is always decided here, so the static markup can be identical on every page
  const here = currentPath();
  host.querySelectorAll('.nav-links a').forEach((a) => {
    let href = a.getAttribute('href') || '';
    const on = !a.classList.contains('resume-pill') && href === here;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  // skip link target
  const main = document.getElementById('main') || document.querySelector('main');
  if (main && !main.id) main.id = 'main';

  const themeBtn = document.getElementById('theme-btn');
  if (themeBtn) {
    const sync = () => themeBtn.setAttribute('aria-pressed', document.documentElement.getAttribute('data-theme') === 'dark' ? 'true' : 'false');
    sync();
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      setTheme(next, themeBtn).then(sync);
      sfxPlay(next === 'dark' ? 'musicboxDown' : 'musicbox');
      toast(next === 'dark' ? 'night mode, borahae 💜' : 'good morning ☀');
    });
  }
  setupMenu(host);
}

// desk-lamp reveal: the new theme grows as a circle out of the toggle button
function setTheme(next, btn) {
  const d = document.documentElement;
  const apply = () => {
    d.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  };
  if (!document.startViewTransition || reducedMotion() || !btn) { apply(); return Promise.resolve(); }
  const r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  d.classList.add('theme-vt');
  let vt;
  try { vt = document.startViewTransition(apply); } catch (e) { d.classList.remove('theme-vt'); apply(); return Promise.resolve(); }
  vt.ready.then(() => {
    d.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.45,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  return vt.finished.catch(() => {}).then(() => d.classList.remove('theme-vt'));
}

// mobile menu: aria-expanded, Escape, outside click, link click, inert page behind
function setupMenu(host) {
  const burger = host.querySelector('#burger');
  const links = host.querySelector('#nav-links');
  if (!burger || !links) return;
  const behind = () => [document.querySelector('main'), document.getElementById('site-footer')].filter(Boolean);
  const isOpen = () => links.classList.contains('open');
  const set = (open, focusBack) => {
    links.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    burger.classList.toggle('is-open', open);
    behind().forEach((el) => { if (open) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
    if (open) { const first = links.querySelector('a'); if (first) first.focus(); }
    else if (focusBack) burger.focus();
  };
  burger.addEventListener('click', () => set(!isOpen(), false));
  links.addEventListener('click', (e) => { if (e.target.closest('a') && isOpen()) set(false, false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.preventDefault(); set(false, true); } });
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !links.contains(e.target) && !burger.contains(e.target)) set(false, false);
  });
  const mq = matchMedia('(min-width: 961px)');
  const onMq = () => { if (mq.matches && isOpen()) set(false, false); };
  if (mq.addEventListener) mq.addEventListener('change', onMq);
}

// ---- footer ----
function setupFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;
  if (!host.querySelector('.site-footer')) host.innerHTML = footerHTML();
  host.querySelectorAll('[data-year]').forEach((y) => { y.textContent = new Date().getFullYear(); });
  // older static footers may still miss the bear or toast
  if (!document.getElementById('peek-bear')) host.insertAdjacentHTML('beforeend', `<button class="peek-bear" id="peek-bear" type="button" aria-label="Say hi to the bear">${BEAR_PEEK}</button>`);
  if (!document.getElementById('toast')) host.insertAdjacentHTML('beforeend', '<div class="toast" id="toast" role="status" aria-live="polite"></div>');

  const lines = ['borahae 💜', 'i purple you!', 'hi! ʕ•ᴥ•ʔ', 'one more episode? 📺', 'stay soft, stay ambitious ✿', 'fighting! 💪'];
  let i = 0;
  const bear = document.getElementById('peek-bear');
  bear.addEventListener('click', (e) => {
    sfxPlay('boop');
    toast(lines[i++ % lines.length]);
    const r = bear.getBoundingClientRect();
    hearts(e.clientX || r.left + r.width / 2, e.clientY || r.top, 7, true);
  });
}

function toast(msg, ms) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms || 1800);
}

function hearts(x, y, n = 7, quiet) {
  if (reducedMotion()) return;
  if (!quiet) sfxPlay('pop');
  for (let k = 0; k < n; k++) {
    const h = document.createElement('span');
    h.className = 'hearts-burst';
    h.setAttribute('aria-hidden', 'true');
    h.textContent = ['💜', '🤍', '✿'][k % 3];
    h.style.left = x + 'px';
    h.style.top = y + 'px';
    h.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    h.style.setProperty('--dy', (-60 - Math.random() * 90) + 'px');
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1300);
  }
}

function reveal() {
  const els = document.querySelectorAll('.rv, .scribble');
  if (reducedMotion() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
  els.forEach((e) => io.observe(e));
  // anything added later (stickers, gallery cards) still gets revealed
  if ('MutationObserver' in window) {
    new MutationObserver((muts) => {
      muts.forEach((m) => m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.matches('.rv, .scribble') && !n.classList.contains('in')) io.observe(n);
        n.querySelectorAll && n.querySelectorAll('.rv:not(.in), .scribble:not(.in)').forEach((c) => io.observe(c));
      }));
    }).observe(document.body, { childList: true, subtree: true });
  }
}

function progress() {
  const bar = document.getElementById('progress');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

// fill any element with data-bear="sit|sleep|head|peek", data-icon="paw|heart"
function fillIcons() {
  const map = { sit: BEAR_SIT, sleep: BEAR_SLEEP, head: BEAR_HEAD, peek: BEAR_PEEK, paw: PAW, heart: HEART };
  document.querySelectorAll('[data-bear],[data-icon]').forEach((el) => {
    if (el.firstElementChild && el.firstElementChild.tagName.toLowerCase() === 'svg') return;
    el.innerHTML = map[el.dataset.bear || el.dataset.icon] || '';
  });
}

// copy email buttons: <button data-copy="text">
function copyButtons() {
  document.querySelectorAll('[data-copy]').forEach((b) => {
    b.addEventListener('click', async () => {
      sfxPlay('thunk');
      try { await navigator.clipboard.writeText(b.dataset.copy); toast('email copied 💜'); }
      catch (e) { toast(b.dataset.copy, 4000); }
    });
  });
}

// ---- custom cursor: decoration only, native cursor stays visible ----
function cursor() {
  const fine = matchMedia('(pointer: fine)').matches;
  if (!fine) {
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !e.target.closest('input, textarea, select, canvas, .game, [data-no-hearts]')) hearts(e.clientX, e.clientY, 5, true);
    }, { passive: true });
    return;
  }
  if (reducedMotion() || matchMedia('(forced-colors: active)').matches) return;
  let dot = null, ring = null, raf = 0;
  let x = 0, y = 0, rx = 0, ry = 0;
  const sel = 'a,button,.polaroid,.ticket,.sticky,.post-card,.card,.moment,.vi-item,.notebook,.trait,.skill-note,input,[role="button"]';
  const loop = () => {
    rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
    raf = (Math.abs(x - rx) > 0.2 || Math.abs(y - ry) > 0.2) ? requestAnimationFrame(loop) : 0;
  };
  const start = () => {
    dot = document.createElement('div'); dot.className = 'c-dot'; dot.setAttribute('aria-hidden', 'true');
    ring = document.createElement('div'); ring.className = 'c-ring'; ring.setAttribute('aria-hidden', 'true');
    document.body.append(dot, ring);
    rx = x; ry = y;
    document.documentElement.classList.add('has-cursor');
    document.addEventListener('mouseover', (e) => { const on = !!(e.target.closest && e.target.closest(sel)); ring.classList.toggle('hover', on); dot.classList.toggle('hover', on); });
    addEventListener('mousedown', () => ring.classList.add('down'));
    addEventListener('mouseup', () => ring.classList.remove('down'));
    document.addEventListener('mouseleave', () => { dot.classList.add('hide'); ring.classList.add('hide'); });
    document.addEventListener('click', (e) => { if (e.detail > 0) hearts(e.clientX, e.clientY, 4, !!(e.target.closest && e.target.closest('a,button,label,[data-sfx],[role="button"]'))); });
  };
  addEventListener('mousemove', (e) => {
    x = e.clientX; y = e.clientY;
    if (!dot) start();
    dot.style.transform = `translate(${x}px,${y}px)`;
    dot.classList.remove('hide'); ring.classList.remove('hide');
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
}

function init() {
  if (init.done) return;
  init.done = true;
  setupNav();
  setupFooter();
  fillIcons();
  reveal();
  progress();
  copyButtons();
  cursor();
  window.anika.ready = true;
  document.dispatchEvent(new CustomEvent('anika:ready'));
}

window.anika = {
  ready: false, toast, hearts, reducedMotion, currentPath, navHTML, footerHTML, setTheme, LINKS,
  bears: { head: BEAR_HEAD, sit: BEAR_SIT, peek: BEAR_PEEK, sleep: BEAR_SLEEP },
};
window.toast = toast;
window.hearts = hearts;

// safe with or without defer
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
