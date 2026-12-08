/* ==========================================================
   Anika's corner · shared script
   - builds the nav + footer on every page (edit them once, here)
   - dark / light mode
   - scroll reveal, reading bar, the little bear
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
};

const PAGES = [
  ['/', 'home'], ['/about', 'about'], ['/experience', 'experience'], ['/certificates', 'certificates'],
  ['/gallery', 'gallery'], ['/projects', 'projects'], ['/blog', 'blog'], ['/contact', 'contact'],
];

// ---- theme (runs early so there is no flash) ----
(function () {
  let t = null;
  try { t = localStorage.getItem('theme'); } catch (e) {}
  if (!t) t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
})();

function currentPath() {
  let p = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  if (p.startsWith('/blog')) return '/blog';
  if (p.startsWith('/projects')) return '/projects';
  return p || '/';
}

function buildNav() {
  const host = document.getElementById('site-nav');
  if (!host) return;
  const here = currentPath();
  host.innerHTML = `
  <div class="progress" aria-hidden="true"><span id="progress"></span></div>
  <nav class="nav" aria-label="Main">
    <div class="nav-inner">
      <a class="brand" href="/" aria-label="Anika Akter Toni, home"><span style="color:var(--violet)">${BEAR_HEAD}</span><span>anika's corner</span></a>
      <div class="nav-links" id="nav-links">
        ${PAGES.map(([href, label]) => `<a href="${href}"${href === here ? ' class="active" aria-current="page"' : ''}>${label}</a>`).join('')}
      </div>
      <div class="nav-tools">
        <button class="theme-btn" id="theme-btn" aria-label="Switch dark or light mode">
          <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        </button>
        <button class="burger" id="burger" aria-label="Open menu" aria-expanded="false" aria-controls="nav-links"><span></span></button>
      </div>
    </div>
  </nav>`;

  document.getElementById('theme-btn').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    toast(next === 'dark' ? 'night mode, borahae 💜' : 'good morning ☀');
  });
  const burger = document.getElementById('burger');
  const links = document.getElementById('nav-links');
  burger.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });
}

function buildFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;
  host.innerHTML = `
  <footer class="site-footer">
    <div class="foot-bear">${BEAR_SLEEP}</div>
    <p class="bye">thanks for stopping by.</p>
    <div class="foot-links">
      <a href="mailto:${LINKS.email}">email</a>
      <a href="${LINKS.linkedin}" target="_blank" rel="noopener">linkedin ↗</a>
      <a href="${LINKS.instagram}" target="_blank" rel="noopener">instagram ↗</a>
      <a href="${LINKS.facebook}" target="_blank" rel="noopener">facebook ↗</a>
      <a href="${LINKS.github}" target="_blank" rel="noopener">github ↗</a>
    </div>
    <p class="copy">© ${new Date().getFullYear()} Anika Akter Toni · made with dramas, coffee &amp; a lot of purple 💜</p>
  </footer>
  <button class="peek-bear" id="peek-bear" aria-label="Say hi to the bear">${BEAR_PEEK}</button>
  <div class="toast" id="toast" role="status"></div>`;

  const lines = ['borahae 💜', 'i purple you!', 'hi! ʕ•ᴥ•ʔ', 'one more episode? 📺', 'stay soft, stay ambitious ✿', 'fighting! 💪'];
  let i = 0;
  document.getElementById('peek-bear').addEventListener('click', (e) => {
    toast(lines[i++ % lines.length]);
    hearts(e.clientX, e.clientY);
  });
}

function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 1800);
}

function hearts(x, y, n = 7) {
  for (let k = 0; k < n; k++) {
    const h = document.createElement('span');
    h.className = 'hearts-burst';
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
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
  els.forEach((e) => io.observe(e));
}

function progress() {
  const bar = document.getElementById('progress');
  if (!bar) return;
  const update = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

// fill any element with data-bear="sit|sleep|head", data-icon="paw|heart"
function fillIcons() {
  const map = { sit: BEAR_SIT, sleep: BEAR_SLEEP, head: BEAR_HEAD, peek: BEAR_PEEK, paw: PAW, heart: HEART };
  document.querySelectorAll('[data-bear],[data-icon]').forEach((el) => {
    el.innerHTML = map[el.dataset.bear || el.dataset.icon] || '';
  });
}

// copy email buttons: <button data-copy="text">
function copyButtons() {
  document.querySelectorAll('[data-copy]').forEach((b) => {
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast('email copied 💜'); }
      catch (e) { toast(b.dataset.copy); }
    });
  });
}

// ---- custom cursor (dot + ring), hearts on click ----
function cursor() {
  if (!matchMedia('(pointer: fine)').matches) {
    document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') hearts(e.clientX, e.clientY, 5); }, { passive: true });
    return;
  }
  document.documentElement.classList.add('has-cursor');
  const dot = document.createElement('div'); dot.className = 'c-dot';
  const ring = document.createElement('div'); ring.className = 'c-ring';
  document.body.append(dot, ring);
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
  addEventListener('mousemove', (e) => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px,${y}px)`; dot.classList.remove('hide'); ring.classList.remove('hide'); });
  (function loop() { rx += (x - rx) * 0.18; ry += (y - ry) * 0.18; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
  const sel = 'a,button,.polaroid,.ticket,.sticky,.post-card,.card,.moment,.vi-item,.notebook,.trait,.skill-note,input';
  document.addEventListener('mouseover', (e) => { const on = !!e.target.closest(sel); ring.classList.toggle('hover', on); dot.classList.toggle('hover', on); });
  addEventListener('mousedown', () => ring.classList.add('down'));
  addEventListener('mouseup', () => ring.classList.remove('down'));
  document.addEventListener('mouseleave', () => { dot.classList.add('hide'); ring.classList.add('hide'); });
  document.addEventListener('click', (e) => hearts(e.clientX, e.clientY, 4));
}

document.addEventListener('DOMContentLoaded', () => {
  buildNav();
  buildFooter();
  fillIcons();
  reveal();
  progress();
  copyButtons();
  cursor();
});
