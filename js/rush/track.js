// Lavender Rush · what lives on the track: obstacles, breakable walls, hearts, Mochi, themed
// extras, power-ups, the "one more episode" portal and heart bolts. Pooled, and hearts are instanced.
import * as THREE from '../vendor/three.module.min.js';
import { LANES, LANE, BOLT_SPEED } from './config.js';
import { bent, rand, randi, pick, chance, weighted, clamp, heartGeo } from './util.js';
import {
  heartModel, mochiModel, goldenModel, extraModel, powerModel, obstacleModel, wallMaterials,
  bannerTexture, algoTexture, WALL_W, WALL_H, WALL_D,
} from './models.js';

const OB = {
  // kind: hit box [halfWidth, y0, y1, halfDepth], how to pass
  files: { box: [0.85, 0, 1.08, 0.55], pass: 'jump' },
  email: { box: [0.8, 0, 0.98, 0.5], pass: 'jump' },
  algo: { box: [0.95, 0, 1.42, 0.12], pass: 'jump' },
  phone: { box: [0.5, 0, 0.8, 0.4], pass: 'jump' },
  puddle: { box: [0.85, 0, 0.1, 0.7], pass: 'puddle' },
  banner1: { box: [1.05, 1.12, 2.6, 0.12], pass: 'slide' },
  banner3: { box: [3.4, 1.12, 2.6, 0.12], pass: 'slide' },
  spam: { box: [0.85, 1.12, 2.7, 0.5], pass: 'slide' },
  wall: { box: [WALL_W / 2, 0, 9, WALL_D / 2], pass: 'wall' },
};
const BANNERS = [['TRENDING', '#f27aa0', '#fff'], ['SALE 50%', '#ffd27a', '#5a1830'], ['NEW POST', '#a78bfa', '#fff'], ['GO VIRAL', '#7fcfc6', '#1f3b44'], ['LIKE + SHARE', '#f7b8cf', '#5a1830'], ['BREAKING', '#ef7d8f', '#fff']];
const EXTRA_KINDS = ['scroll', 'mic', 'coffee', 'pen', 'polaroid', 'megaphone'];
const POWER_KINDS = ['shield', 'magnet', 'x2', 'boost'];

export class Track {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.mat = bent(new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.matGlow = bent(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#5a2a8a'), emissiveIntensity: 0.6 }));
    this.matGold = bent(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#8a5a10'), emissiveIntensity: 0.9 }));
    const wm = wallMaterials();
    for (const k in wm) wm[k].forEach((m, i) => { if (i === 4 || i === 0) bent(m); });
    this.wallMats = wm;
    this.wallGeo = new THREE.BoxGeometry(WALL_W, WALL_H, WALL_D); this.wallGeo.translate(0, WALL_H / 2, 0);
    this.geos = {};
    for (const k of ['files', 'email', 'phone', 'puddle', 'algo', 'banner1', 'banner3', 'spam']) this.geos[k] = obstacleModel(k);
    this.algoMat = bent(new THREE.MeshLambertMaterial({ map: algoTexture(), emissive: new THREE.Color('#40206a'), side: THREE.DoubleSide }));
    this.algoPanel = new THREE.PlaneGeometry(1.9, 0.5); this.algoPanel.translate(0, 1.08, 0);
    this.bannerMats = BANNERS.map(([t, bg, fg]) => bent(new THREE.MeshLambertMaterial({ map: bannerTexture(t, bg, fg), side: THREE.DoubleSide })));
    this.banner1Cloth = new THREE.PlaneGeometry(2.0, 0.9); this.banner1Cloth.translate(0, 1.95, 0);
    this.banner3Cloth = new THREE.PlaneGeometry(6.5, 0.9); this.banner3Cloth.translate(0, 1.95, 0);
    this.extraGeos = {}; for (const k of EXTRA_KINDS) this.extraGeos[k] = extraModel(k);
    this.powerGeos = {}; for (const k of POWER_KINDS) this.powerGeos[k] = powerModel(k);
    this.bubbleGeo = new THREE.IcosahedronGeometry(0.85, 1);
    this.bubbleMat = bent(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false }));
    this.ringGeo = new THREE.TorusGeometry(0.95, 0.06, 4, 24);
    this.ringMat = bent(new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.8 }));
    // hearts + mochi: instanced
    this.hearts = this._inst(heartModel(), this.matGlow, 180);
    this.mochis = this._inst(mochiModel(), this.mat, 24);
    this.goldens = this._inst(goldenModel(), this.matGold, 24);
    // portal
    this.portalMat = bent(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, map: this._portalTex() }));
    // bolts
    this.boltGeo = heartGeo(0.36, 0.1, 4);
    this.boltMat = bent(new THREE.MeshBasicMaterial({ color: '#ff9fd0' }));
    this.trailGeo = new THREE.PlaneGeometry(0.16, 1.6); this.trailGeo.rotateX(-Math.PI / 2); this.trailGeo.translate(0, 0, 0.8);
    this.trailMat = bent(new THREE.MeshBasicMaterial({ color: '#ffc4e6', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.pools = {};
    this.reset();
  }
  _inst(geo, mat, cap) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.frustumCulled = false; m.castShadow = false;
    this.scene.add(m);
    return { mesh: m, cap, list: [] };
  }
  _portalTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,240,250,1)'); g.addColorStop(0.45, 'rgba(247,168,200,.85)'); g.addColorStop(0.8, 'rgba(167,139,250,.6)'); g.addColorStop(1, 'rgba(167,139,250,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 5;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(128, 128, 30 + i * 18, i, i + 3.6); x.stroke(); }
    x.fillStyle = '#5b3fa0'; x.font = 'italic 600 30px Fraunces, Georgia, serif'; x.textAlign = 'center';
    x.fillText('one more', 128, 122); x.fillText('episode?', 128, 156);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  reset() {
    for (const k in this.pools) for (const m of this.pools[k]) { m.visible = false; m.userData.busy = false; }
    this.obs = []; this.items = []; this.bolts = [];
    for (const h of [this.hearts, this.mochis, this.goldens]) { h.list = []; h.mesh.count = 0; }
    this.nextRow = 40; this.rowN = 0; this.lastPower = 0; this.lastExtra = 0; this.lastPortal = -9999;
    this.spawning = true; this.goldenRun = 0;
  }

  // ---------------- pooling ----------------
  _get(key, make) {
    const pool = this.pools[key] || (this.pools[key] = []);
    for (const m of pool) if (!m.userData.busy) { m.userData.busy = true; m.visible = true; return m; }
    const m = make();
    m.userData.busy = true;
    pool.push(m);
    this.scene.add(m);
    return m;
  }
  _free(m) { if (!m) return; m.userData.busy = false; m.visible = false; }

  // ---------------- spawning ----------------
  addObstacle(kind, lane, d, opt = {}) {
    let mesh;
    if (kind === 'wall') {
      const wk = opt.wall || pick(['block', 'reply', 'deadline']);
      mesh = this._get('wall-' + wk, () => { const m = new THREE.Mesh(this.wallGeo, this.wallMats[wk]); m.castShadow = true; return m; });
      opt.wall = wk;
    } else if (kind === 'algo') {
      mesh = this._get('algo', () => { const g = new THREE.Group(); const a = new THREE.Mesh(this.geos.algo, this.mat); a.castShadow = true; g.add(a, new THREE.Mesh(this.algoPanel, this.algoMat)); return g; });
    } else if (kind === 'banner1' || kind === 'banner3') {
      const bi = opt.banner ?? randi(0, BANNERS.length - 1);
      mesh = this._get(kind + '-' + bi, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(this.geos[kind], this.mat), new THREE.Mesh(kind === 'banner1' ? this.banner1Cloth : this.banner3Cloth, this.bannerMats[bi])); return g; });
    } else {
      mesh = this._get(kind, () => { const m = new THREE.Mesh(this.geos[kind], this.mat); m.castShadow = kind !== 'puddle'; return m; });
    }
    const x = kind === 'banner3' ? 0 : LANES[lane];
    mesh.position.set(x, 0, -d);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    const o = { kind, lane, d, x, mesh, hp: kind === 'wall' ? (opt.wall === 'deadline' ? 3 : 2) : 1, wall: opt.wall, def: OB[kind], seed: Math.random() * 10, alive: true, scored: false, airOver: false, slideUnder: false, nearMiss: false, boss: !!opt.boss };
    this.obs.push(o);
    return o;
  }
  addItem(type, lane, d, y = 0.9, extra) {
    const it = { type, lane, d, x: LANES[lane], y, baseY: y, alive: true, spin: Math.random() * 6, kind: extra, pull: 0 };
    if (type === 'heart') { if (this.hearts.list.length >= this.hearts.cap) return null; this.hearts.list.push(it); }
    else if (type === 'mochi') { if (this.mochis.list.length >= this.mochis.cap) return null; this.mochis.list.push(it); }
    else if (type === 'golden') { if (this.goldens.list.length >= this.goldens.cap) return null; this.goldens.list.push(it); }
    else if (type === 'extra') {
      it.mesh = this._get('x-' + extra, () => new THREE.Mesh(this.extraGeos[extra], this.matGlow));
      this.items.push(it);
    } else if (type === 'power') {
      it.mesh = this._get('p-' + extra, () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(this.powerGeos[extra], this.matGlow));
        const b = new THREE.Mesh(this.bubbleGeo, this.bubbleMat); g.add(b);
        const r = new THREE.Mesh(this.ringGeo, this.ringMat); g.add(r);
        return g;
      });
      it.y = it.baseY = 1.25;
      this.items.push(it);
    } else if (type === 'portal') {
      it.mesh = this._get('portal', () => {
        const g = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), this.portalMat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.12, 6, 32), this.matGlow);
        g.add(disc, ring);
        return g;
      });
      it.y = it.baseY = 1.3;
      this.items.push(it);
    }
    return it;
  }
  heartLine(lane, d0, d1, step = 3.1) {
    for (let d = d0; d <= d1; d += step) this.addItem('heart', lane, d, 0.85);
  }
  heartArc(lane, dCenter, len = 9, h = 2.0) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      this.addItem('heart', lane, dCenter - len / 2 + t * len, 0.9 + Math.sin(t * Math.PI) * h);
    }
  }

  // one row of the course, chosen by level
  spawnRow(d, level, speed, gap) {
    this.rowN++;
    const g = this.game;
    const free = [0, 1, 2];
    const take = (l) => free.splice(free.indexOf(l), 1);
    const jumpKinds = level >= 2 ? ['files', 'email', 'algo', 'phone'] : ['files', 'email'];
    const L = Math.min(level, 12);
    const type = this.rowN <= 2 ? 'single' : weighted([
      ['single', 4], ['double', 1 + L * 0.5], ['jumpAll', L >= 2 ? 1.2 : 0], ['slideAll', L >= 2 ? 1.1 : 0.4],
      ['wall', this.rowN > 4 ? 1.6 : 0], ['wall3', L >= 4 && gap > 14 ? 0.5 : 0], ['spam', L >= 2 ? 1.2 : 0.3],
      ['hearts', 1.3], ['puddle', 0.7], ['mixed', L >= 3 ? 1.5 : 0],
    ]);
    const lane = randi(0, 2);
    const randomOb = () => weighted([[pick(jumpKinds), 3], ['banner1', 1.4], ['spam', L >= 2 ? 1 : 0], ['puddle', 0.5]]);
    switch (type) {
      case 'single': { const k = randomOb(); this.addObstacle(k, lane, d); take(lane); if (k !== 'puddle' && OB[k].pass === 'jump') this.heartArc(lane, d, 8, 1.9); break; }
      case 'double': {
        const keep = randi(0, 2);
        for (const l of [0, 1, 2]) if (l !== keep) { this.addObstacle(randomOb(), l, d + rand(-0.5, 0.5)); take(l); }
        break;
      }
      case 'jumpAll': {
        for (const l of [0, 1, 2]) this.addObstacle(pick(jumpKinds.filter((k) => k !== 'phone')), l, d);
        free.length = 0; this.heartArc(randi(0, 2), d, 9, 2.1);
        break;
      }
      case 'slideAll': { this.addObstacle('banner3', 1, d, {}); free.length = 0; this.heartLine(lane, d - 4, d + 4, 2.6); break; }
      case 'wall': {
        const n = L >= 3 && chance(0.5) ? 2 : 1;
        const ls = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, n);
        for (const l of ls) { this.addObstacle('wall', l, d); take(l); }
        // hearts tucked behind a wall reward shooting it down
        this.heartLine(ls[0], d + 2, d + 8, 3);
        break;
      }
      case 'wall3': {
        const wk = pick(['block', 'reply', 'deadline']);
        for (const l of [0, 1, 2]) this.addObstacle('wall', l, d, { wall: wk === 'deadline' ? 'block' : wk });
        free.length = 0; this.heartLine(lane, d + 2, d + 9, 3);
        break;
      }
      case 'spam': {
        const n = chance(0.5) ? 2 : 1;
        const ls = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, n);
        for (const l of ls) { this.addObstacle('spam', l, d); take(l); }
        break;
      }
      case 'puddle': { this.addObstacle('puddle', lane, d); take(lane); break; }
      case 'mixed': {
        // jump in one lane, slide in another, wall in the third: every lane is passable with a different move
        const kinds = [pick(jumpKinds.filter((k) => k !== 'phone')), chance(0.5) ? 'banner1' : 'spam', chance(0.6) ? 'wall' : 'puddle'].sort(() => Math.random() - 0.5);
        for (const l of [0, 1, 2]) this.addObstacle(kinds[l], l, d);
        free.length = 0;
        break;
      }
      case 'hearts': default: {
        // zig zag of hearts across lanes
        let l = lane;
        for (let i = 0; i < 6; i++) { this.addItem('heart', l, d - gap * 0.4 + i * 2.6, 0.85); if (i % 2 === 1) l = clamp(l + (chance(0.5) ? 1 : -1), 0, 2); }
        break;
      }
    }
    // guide hearts into the row through a free lane
    if (free.length && type !== 'hearts') {
      const hl = pick(free);
      if (chance(0.75)) this.heartLine(hl, d - gap * 0.55, d - 2, 3.1);
      free.splice(free.indexOf(hl), 1);
    }
    // collectibles
    const spot = () => (free.length ? pick(free) : null);
    const t = g.runTime;
    if (g.canSpawnPower(t) && chance(0.5)) {
      const l = spot();
      if (l != null) { this.addItem('power', l, d - gap * 0.5, 1.25, g.pickPower()); this.lastPower = t; take(l); }
    }
    if (chance(0.16)) { const l = spot(); if (l != null) { this.addItem('mochi', l, d - gap * 0.45, 1.0); take(l); } }
    if (t - this.lastExtra > 5 && chance(0.45)) { const l = spot(); if (l != null) { this.addItem('extra', l, d - gap * 0.35, 1.0, pick(EXTRA_KINDS)); this.lastExtra = t; take(l); } }
    if (chance(0.006 + (g.forceGolden ? 1 : 0))) { const l = spot() ?? randi(0, 2); this.addItem('golden', l, d + 4, 2.6); g.forceGolden = false; }
    if (level >= 2 && t - this.lastPortal > 50 && chance(g.forcePortal ? 1 : 0.035)) {
      const l = spot(); if (l != null) { this.addItem('portal', l, d - gap * 0.5, 1.3); this.lastPortal = t; g.forcePortal = false; }
    }
  }
  goldenTrail(d, lanePick) {
    // the secret golden Mochi run: a long sparkly trail that weaves between lanes
    let l = lanePick ?? 1;
    for (let i = 0; i < 10; i++) {
      this.addItem('golden', l, d + i * 3.2, 1.0).run = true;
      if (i % 3 === 2) l = clamp(l + (chance(0.5) ? 1 : -1), 0, 2);
    }
  }
  clearAhead(dist, range, smash) {
    for (const o of this.obs) if (o.alive && o.d > dist - 1 && o.d < dist + range) { o.alive = false; if (smash) smash(o); this._free(o.mesh); }
    this.obs = this.obs.filter((o) => o.alive);
  }

  // ---------------- bolts ----------------
  shoot(x, y, dist) {
    const m = this._get('bolt', () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(this.boltGeo, this.boltMat));
      g.add(new THREE.Mesh(this.trailGeo, this.trailMat));
      return g;
    });
    const b = { x, y, d: dist + 0.8, start: dist, mesh: m, alive: true, lane: LANES.indexOf(LANES.reduce((a, c) => (Math.abs(c - x) < Math.abs(a - x) ? c : a))) };
    m.position.set(x, y, -b.d);
    this.bolts.push(b);
    return b;
  }

  // ---------------- per frame ----------------
  update(dt, t, dist, player, state) {
    const g = this.game;
    // spawn rows ahead
    if (this.spawning) {
      while (this.nextRow < dist + 150) {
        const gap = clamp(state.speed * state.rowTime, 11, 40);
        this.spawnRow(this.nextRow, state.level, state.speed, gap);
        this.nextRow += gap * rand(0.9, 1.15) * (state.boostOn ? 1.6 : 1);
      }
    } else {
      this.nextRow = Math.max(this.nextRow, dist + 60);
    }
    const px = player.x, py = player.y, ptop = py + player.top;
    const magnet = state.magnet || state.spotlight;
    // ---- obstacles ----
    for (const o of this.obs) {
      if (!o.alive) continue;
      const def = o.def, dd = o.d - dist;
      if (dd < -12) { o.alive = false; this._free(o.mesh); continue; }
      // animation
      if (o.kind === 'phone') {
        o.hop = Math.abs(Math.sin(t * 7 + o.seed)) * 0.55;
        o.mesh.position.y = o.hop;
        o.mesh.rotation.z = Math.sin(t * 40) * 0.08;
        if (dd < 34 && dd > 0 && !o.rang) { o.rang = true; g.audio.sfx('ring'); }
      } else if (o.kind === 'spam') {
        o.mesh.position.y = 1.85 + Math.sin(t * 2 + o.seed) * 0.12;
        o.mesh.position.x = o.x + Math.sin(t * 1.3 + o.seed) * 0.12;
        o.mesh.rotation.y = Math.sin(t + o.seed) * 0.2;
      } else if (o.kind === 'banner1' || o.kind === 'banner3') {
        o.mesh.children[1].rotation.x = Math.sin(t * 3 + o.seed) * 0.08;
      } else if (o.kind === 'wall' && o.shake > 0) {
        o.shake -= dt; o.mesh.position.x = o.x + Math.sin(t * 80) * 0.06 * (o.shake * 8);
      }
      // collision
      const hd = def.box[3] + 0.3;
      const overlapX = Math.abs(px - o.x) < def.box[0] + 0.36;
      let y0 = def.box[1], y1 = def.box[2];
      if (o.kind === 'phone') { y0 += o.hop || 0; y1 += o.hop || 0; }
      if (Math.abs(dd) < hd && overlapX) {
        const overlapY = py < y1 && ptop > y0;
        if (overlapY) {
          if (def.pass === 'puddle') { if (!o.splashed && py < 0.1) { o.splashed = true; g.onPuddle(o); } }
          else if (state.spotlight || state.boostOn) { o.alive = false; this._free(o.mesh); g.onSmash(o); continue; }
          else { g.onHit(o); if (!o.alive) continue; }
        } else {
          if (def.pass === 'jump' && py >= y1 - 0.02) o.airOver = true;
          if (def.pass === 'slide' && player.sliding) o.slideUnder = true;
        }
      }
      // passed the bear: skill bonuses
      if (!o.scored && dd < -hd) {
        o.scored = true;
        if (o.airOver) g.onSkill('clean', o);
        else if (o.slideUnder) g.onSkill('slide', o);
        else if (o.nearMiss && !o.hitPlayer) g.onSkill('close', o);
      }
    }
    // ---- bolts ----
    for (const b of this.bolts) {
      if (!b.alive) continue;
      const step = BOLT_SPEED * dt;
      const prev = b.d;
      b.d += step;
      b.mesh.position.set(b.x, b.y + Math.sin(t * 20) * 0.03, -b.d);
      b.mesh.rotation.z = t * 6;
      if (b.d - b.start > 70) { b.alive = false; continue; }
      // obstacles
      for (const o of this.obs) {
        if (!o.alive || o.d < prev - 0.6 || o.d > b.d + 0.6) continue;
        if (Math.abs(b.x - o.x) > o.def.box[0] + 0.1) continue;
        let y0 = o.def.box[1], y1 = o.def.box[2];
        if (o.kind === 'phone') { y0 += o.hop || 0; y1 += o.hop || 0; }
        if (o.kind === 'puddle' || b.y < y0 - 0.2 || b.y > y1 + 0.3) continue;
        b.alive = false;
        if (o.kind === 'wall') {
          o.hp--; o.shake = 0.15;
          if (o.hp <= 0) { o.alive = false; this._free(o.mesh); g.onWallBreak(o); }
          else g.onWallHit(o, b);
        } else if (o.kind === 'spam' || o.kind === 'phone') { o.alive = false; this._free(o.mesh); g.onPop(o); }
        else g.onBoltBlocked(b);
        break;
      }
      if (b.alive && g.boltHitsBoss(b)) b.alive = false;
    }
    for (const b of this.bolts) if (!b.alive && b.mesh) { this._free(b.mesh); b.mesh = null; }
    this.bolts = this.bolts.filter((b) => b.alive);
    this.obs = this.obs.filter((o) => o.alive);

    // ---- collectibles ----
    const collect = (it) => {
      const dd = it.d - dist;
      if (magnet && dd < 16 && dd > -1 && it.type !== 'portal') {
        it.pull = Math.min(1, it.pull + dt * 3.2);
      }
      if (it.pull > 0) {
        const k = 1 - Math.exp(-it.pull * 14 * dt);
        it.x += (px - it.x) * k; it.y += (py + 0.9 - it.y) * k; it.d += (dist + 0.3 - it.d) * k;
      }
      const r = it.type === 'portal' ? 1.1 : it.type === 'power' ? 0.95 : 0.8;
      if (Math.abs(it.d - dist) < r && Math.abs(it.x - px) < r + 0.1 && it.y > py - 0.5 && it.y < ptop + 0.6) {
        it.alive = false;
        g.onCollect(it);
        return;
      }
      if (dd < -4) it.alive = false;
    };
    const updInst = (h, scaleBase, spinRate) => {
      const m = h.mesh, o = _o;
      let n = 0;
      for (const it of h.list) {
        if (!it.alive) continue;
        collect(it);
        if (!it.alive) continue;
        if (it.d - dist > 175) continue;
        o.position.set(it.x, it.y + (it.pull ? 0 : Math.sin(t * 3 + it.d) * 0.1), -it.d);
        o.rotation.set(0, t * spinRate + it.spin, 0);
        o.scale.setScalar(scaleBase * (it.pull ? 1 - it.pull * 0.4 : 1));
        o.updateMatrix();
        m.setMatrixAt(n++, o.matrix);
      }
      h.list = h.list.filter((it) => it.alive);
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    };
    updInst(this.hearts, 1, 2.4);
    updInst(this.mochis, 1, 1.6);
    updInst(this.goldens, 1.1, 3);
    for (const it of this.items) {
      if (!it.alive) continue;
      collect(it);
      if (!it.alive) { this._free(it.mesh); continue; }
      const m = it.mesh;
      m.position.set(it.x, it.y + (it.type === 'portal' ? 0 : Math.sin(t * 2.6 + it.d) * 0.14), -it.d);
      if (it.type === 'portal') { m.rotation.set(0, 0, 0); m.children[0].rotation.z = -t * 1.5; m.children[1].rotation.z = t * 0.8; const s = 1 + Math.sin(t * 4) * 0.05; m.scale.set(s, s, s); }
      else if (it.type === 'power') { m.children[0].rotation.y = t * 2; m.children[2].rotation.set(Math.PI / 2 + Math.sin(t * 2) * 0.3, t, 0); }
      else m.rotation.set(Math.sin(t * 2 + it.d) * 0.2, t * 2 + it.spin, 0);
    }
    this.items = this.items.filter((it) => { if (!it.alive && it.mesh && it.mesh.userData.busy) this._free(it.mesh); return it.alive; });
  }

  // when the bear switches lanes at the last moment, mark the obstacle it dodged
  markNearMiss(fromLane, dist, speed) {
    const x = LANES[fromLane];
    for (const o of this.obs) {
      if (!o.alive || o.def.pass === 'puddle' || o.kind === 'banner3') continue;
      const dd = o.d - dist;
      if (dd > 0 && dd < Math.max(2.2, speed * 0.2) && Math.abs(o.x - x) < 0.5) o.nearMiss = true;
    }
  }
  nearestWallAhead(x, dist) {
    let best = null;
    for (const o of this.obs) if (o.alive && o.kind === 'wall' && Math.abs(o.x - x) < 0.5 && o.d > dist && (!best || o.d < best.d)) best = o;
    return best;
  }
  hideAll() {
    for (const k in this.pools) for (const m of this.pools[k]) { m.visible = false; m.userData.busy = false; }
    for (const h of [this.hearts, this.mochis, this.goldens]) { h.list = []; h.mesh.count = 0; }
    this.obs = []; this.items = []; this.bolts = [];
  }
}
const _o = new THREE.Object3D();
export { OB };
