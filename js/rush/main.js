// Lavender Rush · a 3D endless runner for Anika's corner.
// main.js wires everything together: game state, scoring, levels, bosses, camera,
// easter eggs, adaptive quality, the leaderboard and a debug hook (?debug=1).
import * as THREE from '../vendor/three.module.min.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Track } from './track.js';
import { Bosses } from './bosses.js';
import { Particles } from './particles.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import {
  LANES, SPEED, LEVEL_LEN, BOSS_EVERY, POINTS, EXTRAS, POWERS, SPOTLIGHT_TIME, METER, BIOMES, BIOME_LEVELS, BOSSES, TIPS, BOLT_COOLDOWN,
} from './config.js';
import { clamp, lerp, damp, rand, randi, pick, chance, weighted, reduced, isTouch, store } from './util.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';

class Game {
  constructor() {
    this.stage = document.getElementById('rush');
    this.canvas = document.getElementById('rush-cv');
    this.touch = isTouch();
    this.stage.classList.toggle('touch', this.touch);
    this.audio = new Audio();
    this.world = new World(this.canvas);
    this.player = new Player(this.world.scene);
    this.track = new Track(this.world.scene, this);
    this.bosses = new Bosses(this.world.scene, this);
    this.fx = new Particles(this.world.scene);
    this._buildSpotBeams();
    this.ui = new UI(this);
    this.input = new Input(this.stage, this);
    this.best = window.LB ? LB.best('rush') : Number(store.get('best-rush', 0)) || 0;
    this.state = 'menu';
    this.t = 0; this.dist = 0; this.speed = 8;
    this.shakeAmt = 0; this.timeScale = 1; this.slowT = 0;
    this.camPos = new THREE.Vector3(0, 4, 8); this.camLook = new THREE.Vector3(0, 1, -8);
    this.camRoll = 0; this.fov = 62;
    this.auto = DEBUG && params.get('auto') === '1';
    this.god = DEBUG && params.get('god') === '1';
    this.lockQuality = params.get('q');
    this.qualityMode = this.lockQuality || store.get('rush-quality', 'auto');
    this.pr = Math.min(window.devicePixelRatio || 1, this.touch ? 1.5 : 1.75);
    this.prCap = this.pr;
    this.emaDt = 1 / 60; this.perfT = 0; this.slowFor = 0; this.fastFor = 0;
    this.applyQuality(this.qualityMode === 'low' ? 'low' : 'high');
    this.ui.quality(this.qualityMode);
    this.dark = document.documentElement.getAttribute('data-theme') === 'dark';
    this.world.setTheme(this.dark);
    new MutationObserver(() => {
      const d = document.documentElement.getAttribute('data-theme') === 'dark';
      if (d !== this.dark) { this.dark = d; this.world.setTheme(d); }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.resize();
    if ('ResizeObserver' in window) new ResizeObserver(() => this.resize()).observe(this.stage);
    else addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => { this.stage.classList.toggle('is-fs', !!document.fullscreenElement); setTimeout(() => this.resize(), 50); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'run') this.pause(); });
    // first tap anywhere unlocks audio
    const unlock = () => this.audio.unlock();
    addEventListener('pointerdown', unlock, { passive: true });
    this.world.setBiomeNow(0, 0);
    this.ui.menuBest(this.best);
    this.ui.screen('menu');
    this.ui.showHud(false);
    this.ui.renderBoard('r-side-lb');
    this.resetRun();
    this.state = 'menu';
    this.audio.setMode('menu');
    this.last = performance.now();
    this.frozen = false;
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
    if (DEBUG) this._debug();
    document.documentElement.classList.add('rush-ready');
  }

  // ------------------------------------------------ setup helpers
  _buildSpotBeams() {
    // stage light beams for Spotlight mode: additive cones that follow the bear
    const g = new THREE.ConeGeometry(1.6, 14, 20, 1, true);
    g.translate(0, -7, 0);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffe3f4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.beams = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(g, mat.clone());
      m.material.color.set(['#ffd6f0', '#e0ccff', '#fff1c9'][i]);
      m.frustumCulled = false;
      this.world.scene.add(m);
      this.beams.push(m);
    }
  }
  resize() {
    const r = this.stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    this.vw = w; this.vh = h;
    this.world.resize(w, h, this.pr);
    this.fov = this.world.baseFov;
  }
  stageVisible() { const r = this.stage.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 80; }

  // ------------------------------------------------ run lifecycle
  resetRun() {
    this.dist = 0; this.levelDist = 0; this.level = 1; this.bossesBeaten = 0; this.bossCycle = 0;
    this.score = 0; this.hearts = 0; this.walls = 0; this.chain = 0; this.chainMult = 1; this.chainT = 0;
    this.meter = 0; this.spotlight = 0; this.powers = { shield: 0, magnet: 0, x2: 0, boost: 0 };
    this.invuln = 0; this.runTime = 0; this.speed = SPEED.start; this.targetSpeed = SPEED.start;
    this.lastShot = 0; this.skillStreak = 0; this.skillT = 0; this.bossPending = null; this.forceGolden = false; this.forcePortal = false;
    this.borahaeT = 0; this.kdramaT = 0; this.goldenRunUsed = false; this.borahaeRain = false; this.deadT = 0; this.powerCount = 0; this.lastPowerT = -5;
    this.tipsShown = new Set(); this.tipT = 6; this.stats = { golden: 0, skills: 0, portal: 0 };
    this.bossCycleIndex = 0;
    this.player.reset();
    this.track.reset();
    this.bosses.stop();
    this.fx.clear();
    this.world.borahaeTarget = 0;
    this.world.setBiomeNow(0, 0);
    this.coachStep = this.touch && store.get('rush-coached') !== '1' ? 'lane' : null;
  }
  start() {
    this.audio.unlock();
    this.resetRun();
    this.state = 'run';
    this.ui.screen(null);
    this.ui.showHud(true);
    this.audio.setMode('run');
    this.audio.setIntensity(0);
    this.debugRun = DEBUG;
    if (window.LB) LB.startRun('rush');
    this.ui.banner('Lavender <em>Rush</em>', BIOMES[0].name + ' · ' + BIOMES[0].note, 'intro', 2300);
    if (this.coachStep) this.ui.coach(this.coachStep);
    else if (!this.touch && store.get('rush-tip0') !== '1') { setTimeout(() => this.state === 'run' && this.ui.tip('Tip', 'Space jumps, press it again in the air to double jump. F shoots walls.'), 2600); store.set('rush-tip0', '1'); }
    // short landscape phones: the fixed site nav would cover the HUD, so play over the whole screen
    if (this.touch && innerHeight < 560 && !document.fullscreenElement && !this.stage.classList.contains('pseudo-fs')) { this.autoFs = true; this._pseudoFs(); }
    this.stage.focus({ preventScroll: true });
    if (this.touch && !document.fullscreenElement && this.stage.getBoundingClientRect().top !== 0) this.stage.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    this.last = performance.now();
  }
  pause() {
    if (this.state !== 'run') return;
    this.state = 'pause';
    this.pauseT = 0;
    this.ui.setPaused(false);
    this.ui.screen('pause');
    this.ui.coach(null);
    this.audio.setMode('pause');
    this.audio.spotlightSwell(false);
  }
  resume() {
    if (this.state !== 'pause') return;
    this.state = 'run';
    this.player.nap = 0;
    this.ui.screen(null);
    if (this.coachStep) this.ui.coach(this.coachStep);
    this.audio.setMode(this.bosses.active ? 'boss' : 'run');
    if (this.spotlight > 0) this.audio.spotlightSwell(true);
    this.last = performance.now();
    this.stage.focus({ preventScroll: true });
  }
  quitToMenu() {
    if (this.autoFs) { this.autoFs = false; this.stage.classList.remove('pseudo-fs'); document.documentElement.classList.remove('rush-lock'); setTimeout(() => this.resize(), 30); }
    if (window.LB) LB.cancelRun('rush');
    this.resetRun();
    this.state = 'menu';
    this.ui.showHud(false);
    this.ui.screen('menu');
    this.ui.menuBest(this.best);
    this.audio.setMode('menu');
  }
  gameOver() {
    this.state = 'dying';
    this.player.dead = true; this.player.deadT = 0;
    this.audio.sfx('hit');
    this.audio.spotlightSwell(false);
    this.shake(0.8); this.ui.flash('#ff6b93', 0.55);
    this.fx.burst(this.player.x, 1, -this.dist, { n: 26, colors: ['#f7a8c8', '#a78bfa', '#fff'] });
    this.timeScale = 0.35;
    setTimeout(() => {
      this.state = 'over';
      this.timeScale = 1;
      const newBest = this.score > this.best;
      if (window.LB) LB.setBest('rush', this.score); else store.set('best-rush', this.score);
      this.best = Math.max(this.best, Math.floor(this.score));
      const mins = Math.floor(this.runTime / 60), secs = Math.floor(this.runTime % 60);
      const titles = ["That's a wrap.", 'Cut! Print it.', 'Story continues...', 'And scene.'];
      this.ui.over({
        title: (this.bossesBeaten >= 2 ? titles[3] : this.bossesBeaten === 1 ? titles[2] : this.score > 2500 ? titles[1] : titles[0]).replace('.', '<span>.</span>'),
        score: this.score, best: this.best, hearts: this.hearts, walls: this.walls, bosses: this.bossesBeaten, newBest,
        level: this.level, distance: this.dist, time: `${mins}:${String(secs).padStart(2, '0')}`,
      });
      this.ui.showHud(false);
      this.ui.screen('over');
      this.ui.renderBoard('r-o-lb');
      this.audio.setMode('over');
      this.audio.sfx('over');
      if (newBest && this.score > 0) setTimeout(() => this.fx.confetti(this.player.x, 2, -this.dist - 3, 40), 200);
      this.stage.focus({ preventScroll: true });
    }, 1300);
  }
  async saveScore(name) {
    if (this.state !== 'over' || this.saving) return;
    const btn = document.querySelector('#r-form button');
    if (!name || !name.trim()) { this.ui.saved('type a name first 💜'); return; }
    this.saving = true; btn.disabled = true;
    this.ui.saved('saving...');
    const res = await LB.submit('rush', name, Math.floor(this.score), { localOnly: this.debugRun });
    this.saving = false;
    if (res.error === 'name') { this.ui.saved(res.message); btn.disabled = false; return; }
    LB.saveName(res.name || name);
    this.ui.saved((res.rank ? `you're #${res.rank} on the board! ` : 'saved! ') + (res.message ? '(' + res.message + ')' : ''));
    document.getElementById('r-form').hidden = true;
    const list = res.list ? { online: res.online, list: res.list } : null;
    await this.ui.renderBoard('r-o-lb', res.rank || res.name, list || undefined);
    this.ui.renderBoard('r-side-lb', res.name);
  }
  openBoard() { this.prevState = this.state; this.state = 'board'; this.ui.screen('board'); this.ui.renderBoard('r-b-lb'); }
  closeBoard() { this.state = this.prevState === 'over' ? 'over' : 'menu'; this.ui.screen(this.state); }

  // ------------------------------------------------ sound + quality + fullscreen
  setMusic(on) { this.audio.unlock(); this.audio.setMusic(on); this.ui.syncSound(); }
  setFx(on) { this.audio.unlock(); this.audio.setFx(on); this.ui.syncSound(); }
  toggleMute() {
    const anyOn = this.audio.music || this.audio.fx;
    this.audio.setMusic(!anyOn); this.audio.setFx(!anyOn);
    this.ui.syncSound();
    this.ui.tipFlash(anyOn ? 'sound off' : 'sound on ♪');
  }
  toggleFullscreen() {
    const st = this.stage;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (st.classList.contains('pseudo-fs')) { st.classList.remove('pseudo-fs'); document.documentElement.classList.remove('rush-lock'); setTimeout(() => this.resize(), 30); return; }
    if (st.requestFullscreen && !/iPhone|iPod/.test(navigator.userAgent)) st.requestFullscreen({ navigationUI: 'hide' }).catch(() => this._pseudoFs());
    else this._pseudoFs();
  }
  _pseudoFs() { this.stage.classList.add('pseudo-fs'); document.documentElement.classList.add('rush-lock'); setTimeout(() => this.resize(), 30); }
  applyQuality(q) {
    this.quality = q;
    this.world.setQuality(q);
    this.fx.setLow(q === 'low');
    if (q === 'low') this.pr = Math.min(this.pr, 1);
    this.world.resize(this.vw || 800, this.vh || 600, this.pr);
  }
  cycleQuality() {
    const order = ['auto', 'high', 'low'];
    this.qualityMode = order[(order.indexOf(this.qualityMode) + 1) % 3];
    store.set('rush-quality', this.qualityMode);
    this.pr = this.prCap;
    this.applyQuality(this.qualityMode === 'low' ? 'low' : 'high');
    this.ui.quality(this.qualityMode);
  }
  _adapt(realDt) {
    if (this.lockQuality || this.qualityMode !== 'auto' || this.state !== 'run') return;
    this.emaDt = lerp(this.emaDt, realDt, 0.05);
    this.perfT += realDt;
    if (this.perfT < 1.2) return;
    this.perfT = 0;
    if (this.emaDt > 1 / 48) {
      if (this.pr > 0.6) { this.pr = Math.max(0.6, this.pr - 0.15); this.world.resize(this.vw, this.vh, this.pr); }
      else if (this.quality !== 'low') { this.applyQuality('low'); }
    } else if (this.emaDt < 1 / 58 && this.pr < this.prCap) {
      this.fastFor++;
      if (this.fastFor > 3) { this.fastFor = 0; this.pr = Math.min(this.prCap, this.pr + 0.1); this.world.resize(this.vw, this.vh, this.pr); }
    }
  }

  // ------------------------------------------------ actions
  act(a, how) {
    if (this.state !== 'run' || this.player.dead) return;
    const p = this.player;
    if (p.nap > 0) return;
    switch (a) {
      case 'left': case 'right': {
        const from = p.lane;
        if (p.moveLane(a === 'left' ? -1 : 1)) { this.audio.sfx('lane'); this.track.markNearMiss(from, this.dist, this.speed); this._coachDone('lane'); }
        break;
      }
      case 'jump': { const j = p.jump(); if (j === 1) this.audio.sfx('jump'); else if (j === 2) { this.audio.sfx('jump2'); this.fx.burst(p.x, p.y + 0.3, -this.dist, { n: 6, type: 'heart', speed: 3, colors: ['#f7a8c8', '#fff'] }); } if (j) this._coachDone('jump'); break; }
      case 'down': { const r = p.down(); if (r === 'slam') this.audio.sfx('swoosh'); else if (r === 'slide') this.audio.sfx('slide'); this._coachDone('slide'); break; }
      case 'shoot': {
        if (this.runTime - this.lastShot < BOLT_COOLDOWN) return;
        this.lastShot = this.runTime;
        this.track.shoot(p.x, p.y + (p.sliding ? 0.5 : 1.05), this.dist);
        this.audio.sfx('shoot');
        p.shootT = 0.18;
        this._coachDone('shoot');
        break;
      }
      case 'spotlight': this.activateSpotlight(); break;
    }
  }
  _coachDone(step) {
    if (this.coachStep !== step) return;
    const order = ['lane', 'jump', 'slide', 'shoot'];
    const i = order.indexOf(step);
    this.coachStep = order[i + 1] || null;
    if (!this.coachStep) { store.set('rush-coached', '1'); this.ui.coach(null); this.ui.tipFlash('you got it. go get those hearts!'); }
    else setTimeout(() => this.ui.coach(this.coachStep), 350);
    this.ui.coach(null);
  }
  activateSpotlight() {
    if (this.meter < 100 || this.spotlight > 0) return;
    this.meter = 0;
    this.spotlight = SPOTLIGHT_TIME;
    this.audio.sfx('spotlight');
    this.audio.spotlightSwell(true);
    this.ui.banner('Spotlight!', 'the stage is yours', 'spot', 1500);
    this.ui.flash('#fff1fa', 0.5);
    this.fx.burst(this.player.x, 1.2, -this.dist, { n: 30, colors: ['#ffe3f4', '#ffd27a', '#e0ccff'], speed: 8 });
  }

  // ------------------------------------------------ scoring events (called by track + bosses)
  mul() { return this.powers.x2 > 0 ? 2 : 1; }
  add(pts, pos, label, cls) {
    const v = Math.round(pts * this.mul());
    this.score += v;
    if (label !== null) this.ui.pop((label ? label + ' ' : '') + '+' + v, pos, cls);
    return v;
  }
  addMeter(n) {
    if (this.spotlight > 0) return;
    const was = this.meter;
    this.meter = Math.min(100, this.meter + n);
    if (was < 100 && this.meter >= 100) { this.audio.sfx('ready'); this.ui.tip('Spotlight ready', this.touch ? 'tap the star button to shine' : 'press E to shine'); }
  }
  canSpawnPower(t) { return t - this.lastPowerT > 13 && this.level >= 1; }
  pickPower() {
    this.lastPowerT = this.runTime; this.powerCount++;
    const opts = [['shield', this.powers.shield > 0 ? 0.3 : 3], ['magnet', 3], ['x2', 2.5], ['boost', this.level >= 2 ? 2 : 0.6]];
    return weighted(opts);
  }
  onCollect(it) {
    const pos = { x: it.x, y: it.y, z: -it.d };
    switch (it.type) {
      case 'heart': {
        this.hearts++; this.chain++; this.chainT = POINTS.chainGrace;
        const m = Math.min(POINTS.chainMax, 1 + Math.floor(this.chain / POINTS.chainStep));
        if (m > this.chainMult) { this.chainMult = m; this.audio.sfx('chain', m * 2); this.ui.pop('x' + m, { x: this.player.x, y: 2.6, z: -this.dist }, 'chain'); }
        this.add(POINTS.heart * this.chainMult, pos, null);
        this.audio.sfx('heart', Math.min(9, this.chain % 10));
        if (this.fx.list.length < 200) this.fx.burst(it.x, it.y, -it.d, { n: 4, type: 'heart', speed: 2.5, colors: ['#c4a8ff', '#f7c9dc'], life: 0.6 });
        break;
      }
      case 'mochi': this.add(POINTS.mochi, pos, 'Mochi', 'mochi'); this.addMeter(METER.mochi); this.audio.sfx('mochi'); this.fx.burst(it.x, it.y, -it.d, { n: 12, colors: ['#f7a8c8', '#86c98a', '#fff'] }); break;
      case 'golden': {
        this.stats.golden++;
        const pts = it.run ? POINTS.goldenRun : POINTS.golden;
        this.add(pts, pos, it.run ? 'golden' : 'Golden Mochi!', 'golden');
        this.audio.sfx('golden');
        this.fx.burst(it.x, it.y, -it.d, { n: 18, colors: ['#ffd45c', '#fff2b8', '#f6c445'], speed: 7 });
        if (!it.run) { this.ui.banner('Golden Mochi', 'a rare one. +1,000', 'gold', 1500); this.ui.flash('#ffe9a8', 0.35); }
        break;
      }
      case 'extra': { const e = EXTRAS[it.kind]; this.add(e.pts, pos, e.label, 'extra'); this.audio.sfx('extra'); this.fx.burst(it.x, it.y, -it.d, { n: 8 }); break; }
      case 'power': this.givePower(it.kind, pos); break;
      case 'portal': this.kdrama(); break;
    }
  }
  givePower(k, pos) {
    this.powers[k] = POWERS[k].time;
    this.audio.sfx('power');
    this.ui.pop(POWERS[k].label, pos || { x: this.player.x, y: 2.2, z: -this.dist }, 'power');
    this.fx.burst(this.player.x, 1.2, -this.dist, { n: 16, colors: ['#ffe9a8', '#a78bfa', '#fff'] });
    if (k === 'boost') { this.track.clearAhead(this.dist, 45, (o) => this._smashFx(o)); this.ui.flash('#ffe2c0', 0.3); }
    if (!this.tipsShown.has('p-' + k)) {
      this.tipsShown.add('p-' + k);
      const txt = { shield: 'survives one hit. Thank you, club service!', magnet: 'your post went viral: hearts come to you', x2: 'Best Intern energy: double points', boost: 'a short burst of speed, obstacles cleared' }[k];
      this.ui.tip(POWERS[k].label, txt, 3000);
    }
  }
  onSkill(type, o) {
    const label = { clean: 'Clean jump', slide: 'Smooth slide', close: 'Close call', wall: 'Wall break' }[type];
    this.skillStreak = this.skillT > 0 ? this.skillStreak + 1 : 1;
    this.skillT = 2.5;
    this.stats.skills++;
    this.add(POINTS.skill, { x: this.player.x, y: 2.3, z: -this.dist }, label, 'skill');
    this.addMeter(METER[type]);
    this.audio.sfx(type === 'close' ? 'close' : 'skill', this.skillStreak);
  }
  _smashFx(o) { this.fx.burst(o.x, 0.8, -o.d, { n: 14, type: 'cube', colors: ['#cbb8ef', '#fff', '#f7a8c8', '#ffd27a'], speed: 9 }); }
  onSmash(o) {
    this.add(POINTS.smash, { x: o.x, y: 1.2, z: -o.d }, 'smash', 'skill');
    this._smashFx(o);
    this.audio.sfx('wallbreak');
    this.shake(0.12);
  }
  onWallHit(o, b) {
    this.audio.sfx('wallhit');
    this.fx.burst(o.x, b.y, -o.d + 0.4, { n: 6, type: 'cube', colors: ['#fff', '#cbb8ef'], speed: 4 });
  }
  onWallBreak(o) {
    this.walls++;
    this.add(POINTS.wallBreak, { x: o.x, y: 2, z: -o.d }, '', 'skill');
    this.onSkill('wall', o);
    this.audio.sfx('wallbreak');
    this.shake(0.22);
    const cols = { block: ['#a99cc6', '#fffaf3', '#7d6f9e'], reply: ['#8fb0d8', '#fff', '#607fae'], deadline: ['#ee8ea3', '#fff6f0', '#c0607a'] }[o.wall];
    this.fx.burst(o.x, 1.6, -o.d, { n: 26, type: 'cube', colors: cols, speed: 10, size: 1.6 });
    const words = { block: ['idea!', 'flow', 'draft 2'], reply: ['seen ✓', 'replied!', 'hi :)'], deadline: ['done!', 'shipped', 'on time'] }[o.wall];
    this.ui.pop(pick(words), { x: o.x, y: 3, z: -o.d }, 'word');
  }
  onPop(o) {
    this.add(POINTS.pop, { x: o.x, y: 1.8, z: -o.d }, o.kind === 'spam' ? 'unsubscribed' : 'silenced', 'skill');
    this.addMeter(METER.pop);
    this.audio.sfx('pop');
    this.fx.burst(o.x, o.kind === 'spam' ? 1.9 : 0.6, -o.d, { n: 14, colors: o.kind === 'spam' ? ['#8a7fa6', '#ffd27a', '#fff'] : ['#f59fbd', '#fff'] });
  }
  onPopProj(p) {
    this.add(POINTS.pop, { x: p.x, y: 1.4, z: -p.d }, '', 'skill');
    this.audio.sfx('pop');
    this.fx.burst(p.x, 1, -p.d, { n: 10, type: 'cube', colors: ['#f4efe6', '#fff', '#9b7cf0'] });
  }
  onBoltBlocked(b) { this.audio.sfx('blocked'); this.fx.burst(b.x, b.y, -b.d, { n: 4, type: 'heart', speed: 2, colors: ['#ffc4e6'] }); }
  onPuddle(o) {
    this.audio.sfx('puddle');
    this.fx.burst(o.x, 0.3, -o.d, { n: 14, type: 'cube', colors: ['#a8b8f0', '#e0e8ff', '#fff'], speed: 5, up: 1.4 });
    this.slowT = 0.9;
    if (this.chain > 0) { this.chain = 0; this.chainMult = 1; this.ui.pop('splash! chain lost', { x: o.x, y: 1.6, z: -o.d }, 'bad'); }
    else this.ui.pop('splash!', { x: o.x, y: 1.6, z: -o.d }, 'bad');
  }
  onHit(o) {
    if (this.god || this.invuln > 0) { if (o.alive !== undefined) o.hitPlayer = true; return; }
    o.hitPlayer = true;
    if (this.powers.shield > 0) {
      this.powers.shield = 0;
      this.invuln = 1.3;
      this.audio.sfx('shield');
      this.ui.flash('#9fd0ff', 0.4);
      this.ui.pop('shield saved you', { x: this.player.x, y: 2.4, z: -this.dist }, 'power');
      this.shake(0.3);
      this.player.hitT = 1.2;
      if (o.mesh && o.kind !== 'wall') { o.alive = false; this.track._free(o.mesh); this._smashFx(o); }
      return;
    }
    this.gameOver();
  }
  boltHitsBoss(b) { return this.bosses.hitTest(b); }
  onBossHit(b, crit) {
    this.add(POINTS.bossHit * (crit ? 2 : 1), null, null);
    this.audio.sfx('bosshit');
    const id = this.bosses.def.id;
    const words = id === 'golem' ? ['story', 'idea', 'spark', 'voice', 'hook', 'plot'] : null;
    if (words) this.ui.pop(pick(words), { x: b.x, y: b.y + 2.2, z: -b.d }, 'word');
    this.fx.burst(b.x, b.y + 2.5, -b.d, { n: 5, type: 'heart', speed: 4, colors: ['#ff9fd0', '#fff'] });
  }
  onBossBlocked(b) { this.audio.sfx('bossblock'); this.fx.burst(b.x, b.y + 2, -b.d, { n: 3, type: 'cube', speed: 3, colors: ['#fff'] }); }
  onBossPhase(ph) {
    this.ui.tipFlash(ph === 1 ? 'it is getting angry...' : 'last stretch, finish it!');
    this.shake(0.3);
  }
  onBossDying() {
    this.audio.sfx('bossdie');
    this.shake(0.9);
    this.slowmo(0.4, 0.9);
  }
  onBossDefeated() {
    const def = this.bosses.def;
    const pts = POINTS.bossWin * this.bossCycle;
    this.bossesBeaten++;
    this.score += pts * this.mul();
    const wins = { deadline: ['Deadline met!', 'and the weekend is yours'], golem: ['Block broken!', 'the words are flowing again'], storm: ['Storm cleared!', 'the algorithm loves you now'], pitch: ['Client won!', 'the deal is signed. take a bow'] }[def.id];
    this.ui.banner(wins[0], wins[1] + ` · +${(pts * this.mul()).toLocaleString('en-US')}`, 'win', 2600);
    this.audio.sfx('victory');
    this.fx.confetti(this.player.x, 3, -this.dist - 6, 70);
    this.ui.flash('#fff6d8', 0.5);
    this.audio.setMode('run');
    // hearts rain to celebrate, then on with the run, a bit faster
    for (let l = 0; l < 3; l++) this.track.heartLine(l, this.dist + 12, this.dist + 40, 3.2);
    this.track.spawning = true;
    this.track.nextRow = this.dist + 55;
    this.levelUp(true);
  }
  slowmo(scale, secs) { this.timeScale = scale; this.tsT = secs; }
  shake(a) { if (!reduced()) this.shakeAmt = Math.max(this.shakeAmt, a); }
  flash(c, a) { this.ui.flash(c, a); }

  // ------------------------------------------------ levels, bosses, biomes
  levelUp(afterBoss) {
    this.level++;
    this.levelDist = 0;
    this.add(POINTS.levelUp * this.level, null, null);
    const b = Math.floor((this.level - 1) / BIOME_LEVELS) % BIOMES.length;
    const prevB = Math.floor((this.level - 2) / BIOME_LEVELS) % BIOMES.length;
    if (b !== prevB) this.world.queueBiome(b, this.dist);
    if (!afterBoss) { this.ui.banner(`Level ${this.level}`, 'a little faster now', 'lvl', 1600); this.audio.sfx('level'); }
    this.audio.setIntensity(this.level >= 5 ? 3 : this.level >= 3 ? 2 : this.level >= 2 ? 1 : 0);
    // secret: a golden Mochi run now and then
    if (this.level >= 4 && chance(0.12)) setTimeout(() => this.secret('toni', true), 4000);
  }
  startBoss() {
    const idx = this.bossCycleIndex % 4;
    this.bossCycle = Math.floor(this.bossCycleIndex / 4) + 1;
    this.bossCycleIndex++;
    this.bosses.start(idx, this.bossCycle, this.dist);
    const def = BOSSES[idx];
    this.ui.banner(def.name, def.sub + (this.bossCycle > 1 ? ` · round ${this.bossCycle}` : ''), 'boss', 2600);
    this.audio.sfx('bossintro');
    this.audio.setMode('boss');
    this.shake(0.3);
  }
  onBiome(i) {
    const b = BIOMES[i];
    this.ui.banner(b.name, b.note, 'biome', 2200);
  }

  // ------------------------------------------------ easter eggs
  secret(word, auto) {
    if (word === 'borahae') {
      this.borahaeT = 10;
      this.world.borahaeTarget = 1;
      this.audio.sfx('borahae');
      this.ui.banner('borahae 💜', 'purple ocean mode, 10 seconds', 'bor', 2400);
      // the heart rain only comes once per run (the purple sky can come back any time)
      if (this.state === 'run' && !this.borahaeRain) { this.borahaeRain = true; for (let l = 0; l < 3; l++) this.track.heartLine(l, this.dist + 20, this.dist + 60, 3.4); }
    } else if (word === 'toni') {
      if (this.state !== 'run' || (this.goldenRunUsed && !auto)) return;
      this.goldenRunUsed = true;
      this.track.goldenTrail(this.dist + 30, this.player.lane);
      this.ui.banner('Golden Mochi run', auto ? 'something shiny is up ahead' : 'shh, you found the secret', 'gold', 2200);
      this.audio.sfx('golden');
    }
  }
  kdrama() {
    this.stats.portal++;
    this.kdramaT = 6;
    this.add(POINTS.portal, { x: this.player.x, y: 2.2, z: -this.dist }, 'one more episode', 'golden');
    this.ui.letterbox(true);
    this.ui.banner('Episode 2', 'one more episode, I promise', 'drama', 2600);
    this.audio.sfx('portal');
    this.slowmo(0.55, 1.2);
    this.world.petals.material.uniforms.uSize.value = 1.1;
    for (let l = 0; l < 3; l++) this.track.heartLine(l, this.dist + 10, this.dist + 50, 3.1);
    this.fx.burst(this.player.x, 1.5, -this.dist - 2, { n: 30, type: 'heart', colors: ['#f7a8c8', '#ff7fb6', '#fff'], speed: 6 });
  }

  // ------------------------------------------------ main update
  update(dt) {
    const p = this.player;
    this.runTime += dt;
    // timers
    if (this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) { this.chain = 0; this.chainMult = 1; } }
    if (this.skillT > 0) this.skillT -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    for (const k in this.powers) if (this.powers[k] > 0) this.powers[k] = Math.max(0, this.powers[k] - dt);
    if (this.spotlight > 0) { this.spotlight -= dt; if (this.spotlight <= 0) { this.spotlight = 0; this.audio.spotlightSwell(false); this.invuln = 0.8; } }
    if (this.borahaeT > 0) { this.borahaeT -= dt; if (this.borahaeT <= 0) this.world.borahaeTarget = 0; }
    if (this.kdramaT > 0) { this.kdramaT -= dt; if (this.kdramaT <= 0) { this.ui.letterbox(false); this.world.petals.material.uniforms.uSize.value = 0.55; } }

    // speed
    this.targetSpeed = Math.min(SPEED.max, SPEED.start + (this.level - 1) * SPEED.perLevel + this.bossesBeaten * SPEED.perBoss);
    let sp = this.targetSpeed * (this.bosses.active ? 0.92 : 1);
    if (this.powers.boost > 0) sp *= SPEED.boost;
    if (this.slowT > 0) sp *= 0.72;
    if (this.coachStep && this.runTime < 30) sp *= 0.8;
    this.speed = damp(this.speed, sp, 2.2, dt);
    const step = this.speed * dt;
    this.dist += step;
    if (!this.bosses.active && this.bossPending == null) this.levelDist += step;
    this.score += step * POINTS.distance * this.mul() * (this.powers.boost > 0 ? 2 : 1);

    // level progress / boss gate
    if (this.bossPending == null && !this.bosses.active && this.levelDist >= LEVEL_LEN) {
      if (this.level % BOSS_EVERY === 0) {
        this.bossPending = this.dist + 70;
        this.track.spawning = false;
        this.ui.tip('Boss ahead', 'something big is coming. Get your heart bolts ready', 3000);
      } else this.levelUp(false);
    }
    if (this.bossPending != null && this.dist >= this.bossPending) { this.bossPending = null; this.startBoss(); }

    // player
    const r = p.update(dt, this.speed, this.dist, this.t);
    if (r.slammed) { this.audio.sfx('slam'); this.shake(0.18); this.fx.burst(p.x, 0.1, -this.dist, { n: 10, type: 'cube', colors: ['#fff', '#e7ddf8'], speed: 5, up: 0.6 }); }
    else if (r.landed) this.audio.sfx('land');
    p.glow = damp(p.glow, this.spotlight > 0 ? 1 : 0, 6, dt);
    p.bubble.visible = this.powers.shield > 0 || (this.invuln > 0 && this.spotlight <= 0 && Math.floor(this.invuln * 10) % 2 === 0);

    // world objects
    const st = { speed: this.speed, level: this.level, rowTime: Math.max(0.62, 1.12 - (this.level - 1) * 0.045), magnet: this.powers.magnet > 0, spotlight: this.spotlight > 0, boostOn: this.powers.boost > 0 };
    this.track.update(dt, this.t, this.dist, p, st);
    this.bosses.update(dt, this.t, this.dist, p, st);

    // tips early in a run
    this.tipT -= dt;
    if (this.tipT <= 0 && this.runTime < 140 && !this.coachStep && !this.bosses.active && this.bossPending == null) {
      this.tipT = 22;
      const next = TIPS.find(([k]) => !this.tipsShown.has(k));
      if (next) { this.tipsShown.add(next[0]); this.ui.tip(next[0], next[1]); }
    }
    // autopilot (debug)
    if (this.auto) this._autopilot();
  }

  // ------------------------------------------------ camera + render
  updateCamera(dt) {
    const p = this.player;
    const boss = this.bosses.active || this.bossPending != null;
    const pull = boss || this.spotlight > 0 ? 1 : 0;
    this.camPull = damp(this.camPull || 0, pull, 2.2, dt);
    const rm = reduced();
    const slideDip = p.sliding ? 0.55 : 0;
    const targetPos = _v1.set(p.x * 0.55, 3.35 + p.y * 0.38 - slideDip + this.camPull * 1.5, -this.dist + 7.4 + this.camPull * 3.2);
    this.bossLook = damp(this.bossLook || 0, this.bosses.active ? 1 : 0, 1.5, dt);
    const targetLook = _v2.set(p.x * 0.75, 1.25 + p.y * 0.3 - slideDip * 0.5 + this.camPull * 0.8 + this.bossLook * 2.8, -this.dist - 9 - this.camPull * 4);
    if (this.state === 'menu' || this.state === 'board') {
      // attract mode: a slow orbit-ish side view of the bear
      const a = Math.sin(this.t * 0.25) * 0.5;
      targetPos.set(p.x + 3.8 * Math.sin(a + 0.6), 2.0, -this.dist - 4.2 * Math.cos(a + 0.6) + 1);
      targetLook.set(p.x - (this.vw > 900 ? 1.5 : 0), this.vw > 900 ? 1.1 : 1.6, -this.dist - 1.5);
    }
    const k = this.state === 'menu' ? 2 : 7;
    this.camPos.x = damp(this.camPos.x, targetPos.x, k, dt);
    this.camPos.y = damp(this.camPos.y, targetPos.y, k * 0.8, dt);
    this.camPos.z = targetPos.z + (this.camPos.z - targetPos.z) * Math.exp(-k * 1.6 * dt);
    this.camLook.x = damp(this.camLook.x, targetLook.x, k, dt);
    this.camLook.y = damp(this.camLook.y, targetLook.y, k, dt);
    this.camLook.z = targetLook.z + (this.camLook.z - targetLook.z) * Math.exp(-k * 2 * dt);
    const cam = this.world.camera;
    cam.position.copy(this.camPos);
    if (this.shakeAmt > 0.001 && !rm) {
      const s = this.shakeAmt * 0.35;
      cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s;
      this.shakeAmt *= Math.exp(-7 * dt);
    }
    cam.lookAt(this.camLook);
    this.camRoll = damp(this.camRoll, rm || this.state !== 'run' ? 0 : -p.lean * 0.32, 8, dt);
    cam.rotateZ(this.camRoll);
    const fovT = this.world.baseFov + this.camPull * 5 + (this.powers.boost > 0 ? 10 : 0) + Math.min(6, (this.speed - SPEED.start) * 0.25);
    const nf = damp(cam.fov, rm ? this.world.baseFov + this.camPull * 4 : fovT, 3, dt);
    if (Math.abs(nf - cam.fov) > 0.01) { cam.fov = nf; cam.updateProjectionMatrix(); }
  }
  _spotFx(dt) {
    const on = this.spotlight > 0 ? 1 : 0;
    const p = this.player;
    this.spotA = damp(this.spotA || 0, on, 5, dt);
    this.beams.forEach((b, i) => {
      const a = this.t * (0.9 + i * 0.3) + i * 2.1;
      b.position.set(p.x + Math.sin(a) * 2.2, 13, -this.dist - 1 + Math.cos(a) * 1.5);
      b.lookAt(p.x, 0, -this.dist);
      b.rotateX(-Math.PI / 2);
      b.material.opacity = this.spotA * 0.075;
      b.visible = this.spotA > 0.01;
    });
    this.world.stageLight.intensity = this.spotA * 1.4;
    this.world.stageLight.position.set(p.x, 3.5, -this.dist + 1);
  }
  _loop(now) {
    requestAnimationFrame(this._loop);
    if (this.frozen) return;
    const real = Math.min(0.1, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.frame(Math.min(0.05, real), real);
  }
  frame(dt0, real, noRender) {
    if (this.tsT > 0) { this.tsT -= dt0; if (this.tsT <= 0) this.timeScale = this.state === 'dying' ? this.timeScale : 1; }
    const dt = dt0 * this.timeScale;
    this.t += dt;
    if (this.state === 'run') this.update(dt);
    else if (this.state === 'dying') {
      this.player.update(dt, 0, this.dist, this.t);
      this.speed = damp(this.speed, 0, 4, dt); this.dist += this.speed * dt * 0.3;
    } else if (this.state === 'menu' || this.state === 'board') {
      this.speed = 7; this.dist += this.speed * dt;
      this.player.update(dt, this.speed, this.dist, this.t);
    } else if (this.state === 'pause') {
      this.pauseT += dt0;
      if (this.pauseT > 12 && !this.player.nap) { this.player.nap = 1; this.ui.setPaused(true); this.audio.sfx('yawn'); }
      if (this.player.nap) this.player.update(dt0, 0, this.dist, this.t);
    } else if (this.state === 'over') {
      this.player.update(dt, 0, this.dist, this.t);
    }
    if (this.state !== 'pause' || this.player.nap) {
      this.fx.update(this.state === 'pause' ? 0 : dt);
    }
    this.updateCamera(dt0);
    this._spotFx(dt0);
    this.world.update(this.state === 'pause' ? 0 : dt, this.dist, this.world.camera, { playerX: this.player.x, onBiome: (i) => this.state === 'run' && this.onBiome(i) });
    if (!noRender) this.world.render();
    if (this.state === 'run' || this.state === 'dying') {
      this.ui.hud({
        score: this.score, best: this.best, x2: this.powers.x2 > 0, meter: this.spotlight > 0 ? (this.spotlight / SPOTLIGHT_TIME) * 100 : this.meter, spotlight: this.spotlight > 0,
        hearts: this.hearts, level: this.level, chain: this.chain, chainMult: this.chainMult,
        powers: { shield: this.powers.shield / POWERS.shield.time, magnet: this.powers.magnet / POWERS.magnet.time, x2: this.powers.x2 / POWERS.x2.time, boost: this.powers.boost / POWERS.boost.time, spotlight: this.spotlight / SPOTLIGHT_TIME },
        boss: this.bosses.active ? { name: this.bosses.def.name, ratio: this.bosses.ratio } : null,
      });
    }
    if (real) this._adapt(real);
  }

  // ------------------------------------------------ autopilot + debug hook
  _autopilot() {
    const p = this.player, d = this.dist, sp = this.speed;
    const danger = (lane, range) => {
      const x = LANES[lane];
      let best = null;
      for (const o of this.track.obs) {
        if (!o.alive || o.kind === 'puddle') continue;
        const dd = o.d - d;
        if (dd < -0.6 || dd > range) continue;
        if (Math.abs(o.x - x) > o.def.box[0] + 0.3) continue;
        if (!best || dd < best.dd) best = { dd, pass: o.def.pass, o };
      }
      for (const q of this.bosses.projs || []) {
        const dd = q.d - d;
        if (dd < -0.6 || dd > range) continue;
        if (Math.abs(q.x - x) > q.box[0] + 0.3) continue;
        const pass = q.box[1] > 0.9 ? 'slide' : q.box[2] < 1.6 && q.box[1] < 0.2 ? 'jump' : 'wall';
        if (!best || dd < best.dd) best = { dd, pass, q };
      }
      for (const t of this.bosses.teles || []) if (t.lane === lane && t.d - d < range && t.d - d > -1) { if (!best || t.d - d < best.dd) best = { dd: t.d - d, pass: 'wall' }; }
      if (this.bosses.laser && this.bosses.laser.lane === lane) best = { dd: 3, pass: 'wall' };
      return best;
    };
    const look = sp * 0.75 + 4;
    const here = danger(p.lane, look);
    if (here) {
      if (here.pass === 'wall') {
        if (here.o && here.o.kind === 'wall' && here.dd > 7 && here.o.hp <= 2) this.act('shoot');
        else {
          const opts = [p.lane - 1, p.lane + 1].filter((l) => l >= 0 && l <= 2).sort((a, b) => ((danger(a, look) ? 1 : 0) - (danger(b, look) ? 1 : 0)));
          const safe = opts.find((l) => !danger(l, look) || danger(l, look).pass !== 'wall');
          if (safe != null && here.dd < sp * 0.5 + 2) this.act(safe < p.lane ? 'left' : 'right');
          else if (here.o && here.o.kind === 'wall') this.act('shoot');
        }
      } else if (here.pass === 'jump' && here.dd < sp * 0.2 + 1.6 && p.onGround) this.act('jump');
      else if (here.pass === 'slide' && here.dd < sp * 0.16 + 1.4 && !p.sliding) { if (!p.onGround) this.act('down'); else this.act('down'); }
    } else if (Math.random() < 0.02) {
      // wander toward hearts
      const target = this.track.hearts.list.find((h) => h.d > d + 3 && h.d < d + 20);
      if (target && target.lane !== p.lane && !danger(target.lane, look)) this.act(target.lane < p.lane ? 'left' : 'right');
    }
    if (this.bosses.active && this.bosses.state === 'fight') {
      const bx = this.bosses.def.id === 'golem' && this.bosses.coreOpen > 0 ? LANES[this.bosses.coreLane] : this.bosses.x;
      const bl = LANES.reduce((a, c, i) => (Math.abs(c - bx) < Math.abs(LANES[a] - bx) ? i : a), 0);
      if (bl !== p.lane && !danger(bl, look) && Math.random() < 0.08) this.act(bl < p.lane ? 'left' : 'right');
      this.act('shoot');
    }
    if (this.meter >= 100 && (this.bosses.active || Math.random() < 0.01)) this.act('spotlight');
  }
  _debug() {
    const g = this;
    window.__rush = {
      game: g,
      start: () => g.start(),
      auto: (on = true) => { g.auto = on; },
      god: (on = true) => { g.god = on; },
      freeze: (on = true) => { g.frozen = on; g.last = performance.now(); },
      step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) g.frame(dt, 0, i < n - 1); },
      level: (n) => { while (g.level < n) g.levelUp(true); g.levelDist = 0; g.world.setBiomeNow(Math.floor((g.level - 1) / BIOME_LEVELS) % BIOMES.length, g.dist); },
      biome: (i) => g.world.setBiomeNow(i, g.dist),
      boss: (i, cycle = 1) => { g.bossCycleIndex = i + (cycle - 1) * 4; g.track.spawning = false; g.track.clearAhead(g.dist, 300); g.startBoss(); g.bosses.t = 2.3; },
      bossHp: (r) => { g.bosses.hp = g.bosses.maxHp * r; },
      killBoss: () => g.bosses.damage(9999),
      spotlight: () => { g.meter = 100; g.activateSpotlight(); },
      meter: (v) => { g.meter = v; },
      power: (k) => g.givePower(k),
      borahae: () => g.secret('borahae'),
      golden: () => g.secret('toni'),
      portal: () => g.kdrama(),
      over: () => g.gameOver(),
      nap: () => { g.pause(); g.pauseT = 13; },
      score: (s) => { g.score = s; },
      quality: (q) => g.applyQuality(q),
      info: () => {
        const i = g.world.renderer.info;
        return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, pr: g.pr, quality: g.quality, state: g.state, level: g.level, score: Math.floor(g.score), dist: Math.floor(g.dist), speed: +g.speed.toFixed(1), runTime: +g.runTime.toFixed(1), boss: g.bosses.active ? g.bosses.def.id + ' ' + g.bosses.hp.toFixed(1) : null, hearts: g.hearts, walls: g.walls };
      },
    };
  }
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

function boot() {
  try {
    window.__rushGame = new Game();
    window.__rushGame.bossCycleIndex = 0;
  } catch (e) {
    console.error(e);
    const st = document.getElementById('rush');
    if (st) st.classList.add('no-webgl');
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
