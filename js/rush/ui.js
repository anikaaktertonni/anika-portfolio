// Lavender Rush · the DOM side: HUD, score pops, banners, tips, the phone coach,
// power-up timer pills, boss bar and the menu / pause / run over / leaderboard screens.
import * as THREE from '../vendor/three.module.min.js';
import { POWERS, RANKS } from './config.js';
import { reduced, store } from './util.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.floor(n).toLocaleString('en-US');

export class UI {
  constructor(game) {
    this.g = game;
    this.stage = $('rush');
    this.el = {
      hud: $('r-hud'), score: $('r-score'), best: $('r-best'), mult: $('r-mult'), meter: $('r-meter'), meterFill: $('r-meter-fill'),
      combo: $('r-combo'), hearts: $('r-hearts'), level: $('r-level'), boss: $('r-boss'), bossName: $('r-boss-name'), bossFill: $('r-boss-fill'),
      powers: $('r-powers'), touch: $('r-touch'), spot: $('r-spot'), coach: $('r-coach'), flash: $('r-flash'), tip: $('r-tip'),
      pops: $('r-pops'), banner: $('r-banner'), letterbox: $('r-letterbox'), announce: $('r-announce'),
      music: $('r-music'), sfx: $('r-sfx'), pauseBtn: $('r-pause-btn'), fs: $('r-fs'),
    };
    this.screens = { menu: $('r-menu'), pause: $('r-pause'), over: $('r-over'), board: $('r-board') };
    this.cache = {};
    this.popPool = [];
    this._v = new THREE.Vector3();
    this.pills = {};
    for (const k of [...Object.keys(POWERS), 'spotlight']) {
      const p = document.createElement('div');
      p.className = 'r-pill ' + (POWERS[k] ? POWERS[k].cls : 'p-spot');
      p.innerHTML = `<span>${POWERS[k] ? POWERS[k].label : 'Spotlight'}</span><i></i>`;
      p.hidden = true;
      this.el.powers.appendChild(p);
      this.pills[k] = p;
    }
    this._wire();
  }
  _wire() {
    const g = this.g;
    const on = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', (ev) => { g.audio.unlock(); g.audio.sfx('click'); fn(ev); }); };
    on('r-start', () => g.start());
    on('r-board-btn', () => g.openBoard());
    on('r-board-close', () => g.closeBoard());
    on('r-resume', () => g.resume());
    on('r-quit', () => g.quitToMenu());
    on('r-again', () => g.start());
    on('r-pause-btn', () => (g.state === 'run' ? g.pause() : g.state === 'pause' ? g.resume() : null));
    on('r-music', () => g.setMusic(!g.audio.music));
    on('r-sfx', () => g.setFx(!g.audio.fx));
    on('r-fs', () => g.toggleFullscreen());
    on('r-quality', () => g.cycleQuality());
    const form = $('r-form');
    form.addEventListener('submit', (e) => { e.preventDefault(); g.saveScore($('r-name').value); });
    $('r-name').value = window.LB ? LB.lastName() : '';
    this.syncSound();
  }
  syncSound() {
    const a = this.g.audio;
    this.el.music.setAttribute('aria-pressed', a.music ? 'true' : 'false');
    this.el.music.classList.toggle('off', !a.music);
    this.el.sfx.setAttribute('aria-pressed', a.fx ? 'true' : 'false');
    this.el.sfx.classList.toggle('off', !a.fx);
    document.querySelectorAll('[data-sound-state]').forEach((el) => { el.textContent = `music ${a.music ? 'on' : 'off'} · effects ${a.fx ? 'on' : 'off'}`; });
  }
  _set(key, el, val, fn) {
    if (this.cache[key] === val) return;
    this.cache[key] = val;
    if (fn) fn(val); else el.textContent = val;
  }

  // ------------------------------------------------ HUD
  hud(s) {
    const e = this.el;
    this._set('score', e.score, fmt(s.score));
    this._set('best', e.best, fmt(Math.max(s.best, s.score)));
    this._set('mult', e.mult, s.x2 ? 1 : 0, (v) => { e.mult.hidden = !v; });
    const mp = Math.round(s.meter);
    this._set('meter', e.meterFill, mp, (v) => { e.meterFill.style.setProperty('--p', v / 100); });
    this._set('ready', e.meter, s.meter >= 100 ? 1 : 0, (v) => { e.meter.classList.toggle('ready', !!v); e.spot.classList.toggle('ready', !!v); e.spot.setAttribute('aria-disabled', v ? 'false' : 'true'); });
    this._set('spotOn', e.meter, s.spotlight ? 1 : 0, (v) => e.meter.classList.toggle('live', !!v));
    this._set('hearts', e.hearts, fmt(s.hearts));
    this._set('level', e.level, `lvl ${s.level}`);
    const combo = s.chainMult > 1 ? `Heart chain x${s.chainMult}` : s.chain >= 2 ? `Heart chain ${s.chain}` : '';
    this._set('combo', e.combo, combo, (v) => {
      e.combo.textContent = v; e.combo.classList.toggle('on', !!v);
      e.combo.classList.remove('bump'); void e.combo.offsetWidth; if (v) e.combo.classList.add('bump');
    });
    this._set('comboTier', e.combo, s.chainMult, (v) => { e.combo.dataset.tier = v; });
    // power pills
    for (const k in this.pills) {
      const r = s.powers[k] || 0;
      const p = this.pills[k];
      const vis = r > 0;
      if (p.hidden === vis) p.hidden = !vis;
      if (vis) {
        const q = Math.round(r * 100);
        if (p._q !== q) { p._q = q; p.style.setProperty('--r', r); p.classList.toggle('low', r < 0.25); }
      }
    }
    // boss
    this._set('bossOn', e.boss, s.boss ? 1 : 0, (v) => { e.boss.hidden = !v; this.stage.classList.toggle('boss-on', !!v); });
    if (s.boss) {
      this._set('bossName', e.bossName, s.boss.name);
      this._set('bossHp', e.bossFill, Math.round(s.boss.ratio * 200), (v) => e.bossFill.style.setProperty('--p', v / 200));
    }
  }
  showHud(v) { this.el.hud.hidden = !v; if (!v) this.el.coach.hidden = true; this.el.powers.hidden = !v; this.el.touch.hidden = !v || !this.g.touch; this.stage.classList.toggle('playing', v); document.documentElement.classList.toggle('rush-playing', v); }

  // ------------------------------------------------ pops, banners, tips
  pop(text, pos, cls = '') {
    const cam = this.g.world.camera;
    const r = this.stage.getBoundingClientRect();
    let x = 50, y = 45;
    if (pos) {
      this._v.set(pos.x, pos.y, pos.z).project(cam);
      x = (this._v.x * 0.5 + 0.5) * 100; y = (-this._v.y * 0.5 + 0.5) * 100;
      if (this._v.z > 1) return;
    }
    let el = this.popPool.find((p) => !p._busy);
    if (!el) {
      if (this.popPool.length > 16) return;
      el = document.createElement('span'); el.className = 'r-pop';
      el.addEventListener('animationend', () => { el._busy = false; el.style.display = 'none'; });
      this.el.pops.appendChild(el); this.popPool.push(el);
    }
    // stack pops that arrive together so they do not overlap
    const now = performance.now();
    this._stack = now - (this._lastPop || 0) < 450 ? (this._stack || 0) + 1 : 0;
    this._lastPop = now;
    y -= (this._stack % 4) * 6;
    el._busy = true;
    el.className = 'r-pop ' + cls;
    el.textContent = text;
    el.style.left = Math.max(6, Math.min(94, x)) + '%';
    el.style.top = Math.max(12, Math.min(88, y)) + '%';
    el.style.display = 'block';
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    if (reduced()) setTimeout(() => { el._busy = false; el.style.display = 'none'; }, 700);
  }
  banner(big, small, cls = '', ms = 1900) {
    const b = this.el.banner;
    b.className = 'r-banner ' + cls;
    b.innerHTML = `<b>${big}</b>${small ? `<span>${small}</span>` : ''}`;
    void b.offsetWidth;
    b.classList.add('go');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => b.classList.remove('go'), ms);
    this.say(big + (small ? '. ' + small : ''));
  }
  tip(title, text, ms = 3600) {
    if (!this.el.coach.hidden) return; // the phone coach has the floor
    const t = this.el.tip;
    t.innerHTML = `<b>${title}</b> ${text}`;
    t.classList.add('show');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => t.classList.remove('show'), ms);
  }
  tipFlash(text) { this.tip('', text, 1600); }
  flash(color = '#ff6b93', a = 0.45) {
    const f = this.el.flash;
    f.style.background = color;
    f.style.opacity = a;
    clearTimeout(this._ft);
    this._ft = setTimeout(() => { f.style.opacity = 0; }, 80);
  }
  letterbox(on) { this.el.letterbox.classList.toggle('on', on); }
  say(text) { if (this.el.announce) this.el.announce.textContent = text; }

  // ------------------------------------------------ coach (first run on a phone)
  coach(step) {
    const c = this.el.coach;
    const steps = {
      lane: ['swipe', 'Swipe left or right to switch lanes'],
      jump: ['up', 'Tap or swipe up to jump, twice for a double jump'],
      slide: ['down', 'Swipe down to slide, or slam down from the air'],
      shoot: ['shoot', 'Tap the heart button to shoot walls'],
    };
    if (!step) { c.hidden = true; return; }
    const [icon, text] = steps[step];
    c.dataset.icon = icon;
    c.querySelector('b').textContent = text;
    c.hidden = false;
    this.say(text);
  }

  // ------------------------------------------------ screens
  screen(name) {
    for (const k in this.screens) {
      const s = this.screens[k], on = k === name;
      s.classList.toggle('vis', on);
      s.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (on) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    }
    this.stage.dataset.screen = name || 'none';
  }
  menuBest(best) { $('r-menu-best').textContent = best ? fmt(best) : 'none yet'; }
  rankFor(score) { let r = RANKS[0][1]; for (const [s, n] of RANKS) if (score >= s) r = n; return r; }
  over(st) {
    $('r-o-title').innerHTML = st.title;
    $('r-o-score').textContent = fmt(st.score);
    $('r-o-best').textContent = fmt(st.best);
    $('r-o-hearts').textContent = fmt(st.hearts);
    $('r-o-walls').textContent = fmt(st.walls);
    $('r-o-bosses').textContent = fmt(st.bosses);
    $('r-o-rank').textContent = this.rankFor(st.score);
    $('r-o-new').hidden = !st.newBest;
    $('r-o-extra').textContent = `level ${st.level} · ${fmt(st.distance)} m · ${st.time}`;
    $('r-saved').textContent = '';
    $('r-form').hidden = st.score <= 0;
    $('r-form').querySelector('button').disabled = false;
    this.say(`Run over. Score ${fmt(st.score)}. Rank: ${this.rankFor(st.score)}.`);
  }
  saved(msg) { $('r-saved').textContent = msg; }
  async renderBoard(listId, highlight, res) {
    const el = $(listId);
    if (!res) {
      el.innerHTML = '<li class="ghost"></li><li class="ghost"></li><li class="ghost"></li>';
      res = await LB.top('rush');
    }
    LB.render(el, res, highlight);
    document.querySelectorAll('[data-lb-note="rush"]').forEach((n) => { n.textContent = res.online ? 'live, worldwide' : 'saved on this device'; });
    return res;
  }
  setPaused(nap) {
    const p = this.screens.pause;
    p.classList.toggle('napping', !!nap);
    $('r-pause-h').textContent = nap ? 'Shh, nap time.' : 'Paused';
    $('r-pause-p').textContent = nap ? 'The bear dozed off while you were away. Tap keep going to wake it up.' : 'Take a breath, sip some tea. The bear will wait.';
  }
  quality(q) { const b = $('r-quality'); if (b) b.textContent = 'quality: ' + q; }
}
