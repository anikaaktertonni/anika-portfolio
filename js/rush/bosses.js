// Lavender Rush · four bosses, each with its own model, arena mood, attack patterns,
// three phases and a victory moment. They float ahead of the bear and keep pace with it.
import * as THREE from '../vendor/three.module.min.js';
import { BOSSES, LANES, LANE } from './config.js';
import { bent, part, merge, rand, randi, pick, chance, clamp, lerp, heartGeo, canvasTex } from './util.js';
import { C } from './models.js';

const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 12, ...r) => new THREE.CylinderGeometry(a, b, h, s, ...r);

// projectile hit boxes: [halfWidth, y0, y1, halfDepth]
const PROJ = {
  timer: [0.62, 0, 1.15, 0.35],
  bell: [0.85, 0, 1.5, 0.6],
  sweepLow: [3.6, 0, 0.95, 0.2],
  sweepHigh: [3.6, 1.1, 3.2, 0.2],
  page: [0.75, 0.15, 1.7, 0.45],
  shock: [3.6, 0, 0.75, 0.35],
  spamBolt: [0.5, 0.2, 1.5, 0.35],
  strike: [0.95, 0, 9, 0.6],
  slideHigh: [3.6, 1.1, 3.4, 0.15],
  slideLow: [1.2, 0, 0.95, 0.15],
  bar: [0.9, 0, 3.2, 0.5],
  beam: [0.75, 0, 2.2, 14],
};

export class Bosses {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.mat = bent(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(0, 0, 0) }));
    this.glow = bent(new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.models = {};
    this.projGeos = this._projGeos();
    this.projPool = {};
    this.active = false;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.teleMat = bent(new THREE.MeshBasicMaterial({ color: '#ff5f8f', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    this.teleGeo = new THREE.RingGeometry(0.4, 0.95, 24); this.teleGeo.rotateX(-Math.PI / 2);
    this.fogMat = bent(new THREE.MeshLambertMaterial({ color: '#4a3d6e', transparent: true, opacity: 0.88, depthWrite: false }));
    this.fogGeo = new THREE.BoxGeometry(2.3, 3.4, 26); this.fogGeo.translate(0, 1.6, 0);
  }

  // ------------------------------------------------ models
  _model(id) {
    if (this.models[id]) return this.models[id];
    const g = new THREE.Group();
    const M = (geo, mat = this.mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m; };
    const parts = {};
    if (id === 'deadline') {
      g.add(M(merge([
        part(cyl(2.2, 2.2, 0.7, 20), '#ef7d8f', [0, 0, 0], [Math.PI / 2, 0, 0]),
        part(cyl(1.9, 1.9, 0.72, 20), '#fff6ea', [0, 0, 0.02], [Math.PI / 2, 0, 0]),
        ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return part(box(0.1, i % 3 ? 0.22 : 0.4, 0.05), C.ink, [Math.sin(a) * 1.6, Math.cos(a) * 1.6, 0.4], [0, 0, -a]); }),
        part(ico(0.62, 1), '#f5b94a', [-1.4, 2.0, 0], 0, [1, 0.8, 1]),
        part(ico(0.62, 1), '#f5b94a', [1.4, 2.0, 0], 0, [1, 0.8, 1]),
        part(box(0.18, 0.7, 0.18), C.ink, [0, 2.2, 0]),
        part(ico(0.22, 0), C.ink, [0, 2.6, 0]),
        part(cyl(0.3, 0.5, 0.3, 8), '#c0607a', [-1.3, -1.95, 0], [0, 0, 0.5]),
        part(cyl(0.3, 0.5, 0.3, 8), '#c0607a', [1.3, -1.95, 0], [0, 0, -0.5]),
        // angry face
        part(ico(0.26, 1), C.white, [-0.6, 0.55, 0.42], 0, [1, 1, 0.4]), part(ico(0.26, 1), C.white, [0.6, 0.55, 0.42], 0, [1, 1, 0.4]),
        part(ico(0.13, 1), C.ink, [-0.55, 0.5, 0.52]), part(ico(0.13, 1), C.ink, [0.55, 0.5, 0.52]),
        part(box(0.6, 0.12, 0.08), C.ink, [-0.6, 0.92, 0.45], [0, 0, -0.45]), part(box(0.6, 0.12, 0.08), C.ink, [0.6, 0.92, 0.45], [0, 0, 0.45]),
        part(box(1.1, 0.34, 0.08), '#5a1830', [0, -0.8, 0.42]),
        part(box(0.14, 0.14, 0.09), C.white, [-0.3, -0.7, 0.45]), part(box(0.14, 0.14, 0.09), C.white, [0.3, -0.7, 0.45]),
      ])));
      parts.min = M(merge([part(box(0.12, 1.3, 0.06), C.ink, [0, 0.62, 0])])); parts.min.position.z = 0.48;
      parts.hour = M(merge([part(box(0.16, 0.85, 0.06), '#c0607a', [0, 0.4, 0])])); parts.hour.position.z = 0.5;
      parts.hub = M(merge([part(cyl(0.16, 0.16, 0.1, 10), C.gold, [0, 0, 0], [Math.PI / 2, 0, 0])])); parts.hub.position.z = 0.55;
      g.add(parts.min, parts.hour, parts.hub);
    } else if (id === 'golem') {
      const pageBlock = (w, h, d, x, y, z, r = 0) => {
        const ps = [part(box(w, h, d), '#f4efe6', [x, y, z], [0, r, 0])];
        for (let i = 1; i < 5; i++) ps.push(part(box(w + 0.02, 0.02, d + 0.02), '#c9c0d8', [x, y - h / 2 + (h * i) / 5, z], [0, r, 0]));
        return ps;
      };
      g.add(M(merge([
        ...pageBlock(2.6, 2.4, 1.6, 0, 0, 0),
        ...pageBlock(1.6, 1.3, 1.3, 0, 1.95, 0, 0.1),
        ...pageBlock(1.0, 2.0, 1.0, -1.9, 0.1, 0, 0.2),
        ...pageBlock(1.0, 2.0, 1.0, 1.9, 0.1, 0, -0.2),
        ...pageBlock(1.2, 0.9, 1.1, -1.95, -1.3, 0.1),
        ...pageBlock(1.2, 0.9, 1.1, 1.95, -1.3, 0.1),
        ...pageBlock(0.9, 1.2, 1.0, -0.7, -1.9, 0), ...pageBlock(0.9, 1.2, 1.0, 0.7, -1.9, 0),
        part(box(1.4, 0.06, 0.02), '#e8a0b8', [0, -0.3, 0.81]),
      ])));
      g.add(new THREE.Mesh(merge([part(ico(0.16, 1), '#7a58c2', [-0.38, 2.05, 0.66]), part(ico(0.16, 1), '#7a58c2', [0.38, 2.05, 0.66])]), this.glow));
      parts.core = new THREE.Mesh(merge([part(heartGeo(0.9, 0.3, 6), '#ff7fb6', [0, 0, 0])]), this.glow);
      parts.core.position.set(0, 0.1, 0.72);
      parts.doorL = M(merge([part(box(0.66, 1.4, 0.12), '#e9e2d6', [0.33, 0, 0])])); parts.doorL.position.set(-0.66, 0.1, 0.86);
      parts.doorR = M(merge([part(box(0.66, 1.4, 0.12), '#e9e2d6', [-0.33, 0, 0])])); parts.doorR.position.set(0.66, 0.1, 0.86);
      g.add(parts.core, parts.doorL, parts.doorR);
    } else if (id === 'storm') {
      parts.swirl = new THREE.Group();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, r = 1.6 + (i % 3) * 0.5;
        const m = M(merge([part(ico(0.8 + (i % 4) * 0.18, 1), i % 2 ? '#5d4d8a' : '#73619e', [0, 0, 0])]));
        m.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.55, Math.sin(a * 2) * 0.4);
        m.castShadow = false;
        parts.swirl.add(m);
      }
      g.add(parts.swirl);
      g.add(M(merge([part(ico(1.5, 1), '#3f3466', [0, 0, -0.3])])));
      parts.eye = new THREE.Mesh(merge([part(ico(0.55, 1), '#e7ddff', [0, 0, 0], 0, [1.3, 1, 0.4]), part(ico(0.25, 1), '#9b7cf0', [0, 0, 0.2]), part(ico(0.11, 0), '#120c2a', [0, 0, 0.3])]), this.glow);
      parts.eye.position.set(0, 0.1, 1.2);
      g.add(parts.eye);
      parts.orbit = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const m = M(merge([part(box(0.7, 0.45, 0.06), C.white, [0, 0, 0]), part(new THREE.ConeGeometry(0.36, 0.24, 3), '#f3a3bf', [0, 0.08, 0.04], [Math.PI / 2, Math.PI, 0], [1.3, 1, 0.2])]));
        const a = (i / 5) * Math.PI * 2;
        m.position.set(Math.cos(a) * 3.4, Math.sin(a) * 1.2, Math.sin(a) * 1.4);
        parts.orbit.add(m);
      }
      g.add(parts.orbit);
    } else if (id === 'pitch') {
      this.pitchTex = canvasTex(1024, 600, (x, w, h) => this._drawPitch(x, w, h, 0));
      const screenMat = bent(new THREE.MeshBasicMaterial({ map: this.pitchTex }));
      g.add(M(merge([
        part(box(7.0, 4.2, 0.3), '#3a2c4a', [0, 0, 0]),
        part(box(0.25, 1.9, 0.25), '#3a2c4a', [0, -3.0, -0.2]),
        part(box(0.2, 2.0, 0.2), '#3a2c4a', [-1.0, -3.2, -0.4], [0.3, 0, -0.5]),
        part(box(0.2, 2.0, 0.2), '#3a2c4a', [1.0, -3.2, -0.4], [0.3, 0, 0.5]),
        part(box(7.2, 0.18, 0.5), C.gold, [0, -2.15, 0.1]),
      ])));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.8), screenMat); scr.position.z = 0.16; g.add(scr);
      parts.screen = scr;
      parts.dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bent(new THREE.MeshBasicMaterial({ color: '#ff3b6b' })));
      parts.dot.position.set(0, 0, 0.3); g.add(parts.dot);
    }
    g.visible = false;
    this.root.add(g);
    this.models[id] = { g, parts };
    return this.models[id];
  }
  _drawPitch(x, w, h, state) {
    // state: 0 pitching, 1 rattled, 2 won
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, state === 2 ? '#fff7e0' : '#fdf8ff'); g.addColorStop(1, state === 2 ? '#ffe7f1' : '#efe6ff');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#7a58c2'; x.fillRect(0, 0, w, 70);
    x.fillStyle = '#fff'; x.font = '700 40px Inter, system-ui, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText(state === 2 ? 'CLIENT WON' : 'THE FINAL PITCH  ·  slide 47 of 212', 34, 36);
    if (state === 2) {
      x.fillStyle = '#5b3fa0'; x.font = 'italic 600 120px Fraunces, Georgia, serif'; x.textAlign = 'center';
      x.fillText('deal signed', w / 2, h / 2 + 10);
      x.fillStyle = '#e47aa5'; x.font = '600 50px Caveat, cursive'; x.fillText('thank you for your time 💜', w / 2, h / 2 + 110);
      return;
    }
    // bar chart
    const bars = state === 1 ? [0.3, 0.5, 0.25, 0.7, 0.35] : [0.35, 0.5, 0.62, 0.78, 0.95];
    bars.forEach((v, i) => { x.fillStyle = ['#cbb8ef', '#f7b8cf', '#a78bfa', '#f2a7c3', '#7a58c2'][i]; x.fillRect(80 + i * 110, h - 60 - v * 330, 80, v * 330); });
    // face on the right
    x.fillStyle = '#3a2c4a';
    const fx = w - 240, fy = 300;
    x.beginPath(); x.arc(fx - 60, fy - 30, 22, 0, 7); x.arc(fx + 60, fy - 30, 22, 0, 7); x.fill();
    x.lineWidth = 12; x.strokeStyle = '#3a2c4a'; x.lineCap = 'round';
    x.beginPath(); x.moveTo(fx - 95, fy - 85); x.lineTo(fx - 30, fy - 65); x.moveTo(fx + 95, fy - 85); x.lineTo(fx + 30, fy - 65); x.stroke();
    x.beginPath();
    if (state === 1) x.arc(fx, fy + 70, 46, Math.PI * 1.1, Math.PI * 1.9); else { x.moveTo(fx - 50, fy + 50); x.lineTo(fx + 50, fy + 50); }
    x.stroke();
    x.fillStyle = '#e47aa5'; x.font = '600 44px Caveat, cursive'; x.textAlign = 'center';
    x.fillText(state === 1 ? 'hmm... go on' : 'convince me.', fx, fy + 150);
  }

  _projGeos() {
    return {
      timer: merge([
        part(cyl(0.55, 0.55, 0.3, 14), '#ef7d8f', [0, 0.55, 0], [0, 0, Math.PI / 2]),
        part(cyl(0.45, 0.45, 0.32, 14), '#fff6ea', [0, 0.55, 0], [0, 0, Math.PI / 2]),
        part(box(0.34, 0.06, 0.06), C.ink, [0.17, 0.62, 0]), part(box(0.34, 0.06, 0.06), C.ink, [0.17, 0.55, 0.12], [0.8, 0, 0]),
      ]),
      bell: merge([
        part(cyl(0.3, 0.85, 1.1, 10), '#f5b94a', [0, 0.65, 0]),
        part(ico(0.3, 1), '#f5b94a', [0, 1.25, 0]),
        part(ico(0.16, 0), C.ink, [0, 0.12, 0]),
        part(tor(0.85, 0.06), '#e0a83a', [0, 0.12, 0], [Math.PI / 2, 0, 0]),
      ]),
      sweepLow: merge([part(box(7.2, 0.3, 0.3), C.ink, [0, 0.5, 0]), part(cone(0.3, 0.6, 4), C.ink, [3.8, 0.5, 0], [0, 0, -Math.PI / 2])]),
      sweepHigh: merge([part(box(7.2, 0.5, 0.3), '#c0607a', [0, 1.9, 0]), part(box(7.2, 0.12, 0.32), C.gold, [0, 1.62, 0])]),
      page: merge([
        part(box(1.3, 1.3, 0.6), '#f4efe6', [0, 0.95, 0], [0.2, 0.3, 0.1]),
        part(box(1.32, 0.03, 0.62), '#c9c0d8', [0, 1.2, 0], [0.2, 0.3, 0.1]),
        part(box(1.32, 0.03, 0.62), '#c9c0d8', [0, 0.75, 0], [0.2, 0.3, 0.1]),
      ]),
      shock: merge([part(tor(3.6, 0.28, 4, 24, Math.PI), '#cbb8ef', [0, 0.1, 0], [-Math.PI / 2, 0, 0], [1, 0.4, 1]), part(box(7.2, 0.5, 0.4), '#e7ddf8', [0, 0.25, 0])]),
      spamBolt: merge([
        part(box(0.9, 0.6, 0.08), C.white, [0, 0.9, 0]), part(new THREE.ConeGeometry(0.45, 0.3, 3), '#ef5a76', [0, 1.0, 0.05], [Math.PI / 2, Math.PI, 0], [1.3, 1, 0.2]),
        part(ico(0.18, 0), '#9b7cf0', [0, 0.9, -0.2]),
      ]),
      strike: merge([part(cyl(0.35, 0.18, 9, 6), '#fff2b8', [0, 4.5, 0]), part(cyl(0.7, 0.7, 0.1, 12), '#ffe9a8', [0, 0.06, 0])]),
      slideHigh: merge([part(box(7.0, 2.0, 0.15), '#fdf8ff', [0, 2.3, 0]), part(box(7.0, 0.4, 0.17), '#7a58c2', [0, 3.1, 0]), part(box(2.4, 0.9, 0.17), '#f2a7c3', [-1.8, 2.1, 0]), part(box(2.4, 0.15, 0.17), '#a78bfa', [1.8, 2.3, 0]), part(box(2.0, 0.15, 0.17), '#a78bfa', [1.6, 1.9, 0])]),
      slideLow: merge([part(box(2.2, 0.9, 0.15), '#fdf8ff', [0, 0.45, 0]), part(box(2.2, 0.2, 0.17), '#7a58c2', [0, 0.8, 0])]),
      bar: merge([part(box(1.6, 3.2, 1.0), '#a78bfa', [0, 1.6, 0]), part(box(1.62, 0.3, 1.02), '#f2a7c3', [0, 3.05, 0])]),
      beam: merge([part(box(0.45, 0.45, 28), '#ff6b93', [0, 1.0, 0])]),
    };
  }
  _proj(kind) {
    const pool = this.projPool[kind] || (this.projPool[kind] = []);
    for (const m of pool) if (!m.userData.busy) { m.userData.busy = true; m.visible = true; return m; }
    const glowy = kind === 'strike' || kind === 'beam';
    const m = new THREE.Mesh(this.projGeos[kind], glowy ? this.glow : this.mat);
    m.castShadow = !glowy;
    m.userData.busy = true;
    pool.push(m);
    this.scene.add(m);
    return m;
  }

  // ------------------------------------------------ lifecycle
  start(index, cycle, dist) {
    const def = BOSSES[index];
    this.def = def; this.index = index; this.cycle = cycle;
    this.maxHp = Math.round(def.hp * (1 + (cycle - 1) * 0.45));
    this.hp = this.maxHp;
    this.phase = 0;
    this.active = true; this.state = 'intro'; this.t = 0; this.attackT = 2.8; this.heartT = 1.5;
    this.x = 0; this.tx = 0; this.lane = 1; this.y = 18; this.flash = 0; this.dead = 0;
    this.projs = []; this.teles = []; this.fogs = [];
    this.coreOpen = 0; this.coreLane = 1;
    this.laser = null;
    for (const k in this.models) this.models[k].g.visible = false;
    this.m = this._model(def.id);
    this.m.g.visible = true;
    this.base = { deadline: [2.0, 4.8], golem: [1.9, 4.8], storm: [2.1, 5.0], pitch: [1.6, 6.4] }[def.id];
    this.m.g.scale.setScalar(this.base[0]);
    this.m.g.rotation.set(0, 0, 0);
    this.mat.emissive.setRGB(0, 0, 0);
    if (def.id === 'pitch') this._pitchState(0);
    this.d = dist + 30;
  }
  _pitchState(s) {
    if (this.pitchStateNow === s) return;
    this.pitchStateNow = s;
    const c = this.pitchTex.image, x = c.getContext('2d');
    this._drawPitch(x, c.width, c.height, s);
    this.pitchTex.needsUpdate = true;
  }
  stop() {
    this.active = false;
    for (const k in this.models) this.models[k].g.visible = false;
    for (const k in this.projPool) for (const m of this.projPool[k]) { m.visible = false; m.userData.busy = false; }
    for (const t of this.teles || []) { this.scene.remove(t.mesh); }
    for (const f of this.fogs || []) { this.scene.remove(f.mesh); }
    this.projs = []; this.teles = []; this.fogs = [];
  }
  get ratio() { return this.active ? this.hp / this.maxHp : 0; }

  // ------------------------------------------------ attacks
  _spawn(kind, lane, dOff, opt = {}) {
    const mesh = this._proj(kind);
    const x = opt.x != null ? opt.x : LANES[lane];
    const p = { kind, lane, x, d: opt.d != null ? opt.d : this.d + (dOff || 0), v: opt.v != null ? opt.v : 10, y: opt.y || 0, box: PROJ[kind], mesh, alive: true, life: opt.life || 99, t: 0, shootable: !!opt.shootable, hp: opt.hp || 1, zig: opt.zig, scored: false };
    mesh.position.set(x, p.y, -p.d);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.setScalar(1);
    this.projs.push(p);
    return p;
  }
  _telegraph(lane, d, time, then) {
    const mesh = new THREE.Mesh(this.teleGeo, this.teleMat);
    mesh.position.set(LANES[lane], 0.06, -d);
    this.scene.add(mesh);
    this.teles.push({ mesh, lane, d, t: time, then });
  }
  _attack(dist, player) {
    const id = this.def.id, ph = this.phase, cyc = this.cycle;
    const pl = player.lane;
    const others = [0, 1, 2].filter((l) => l !== pl);
    const g = this.game;
    if (id === 'deadline') {
      const a = pick(ph >= 1 ? ['timers', 'bells', 'sweep', 'timers', 'bells'] : ['timers', 'bells', 'timers']);
      if (a === 'timers') {
        const lanes = ph >= 2 ? [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, 2) : [this.lane];
        lanes.forEach((l, i) => this._spawn('timer', l, -1 - i * 3, { v: 9 + cyc * 2 }));
        g.audio.sfx('tick');
      } else if (a === 'bells') {
        const n = ph >= 1 ? 2 : 1;
        const lanes = [pl, ...others].slice(0, n);
        lanes.forEach((l, i) => {
          const d = dist + 26 + i * 6;
          this._telegraph(l, d, 0.9, () => { const p = this._spawn('bell', l, 0, { d, v: 0, y: 9 }); p.fall = true; g.audio.sfx('bell'); });
        });
      } else {
        const low = chance(0.5);
        this._spawn(low ? 'sweepLow' : 'sweepHigh', 1, -1, { x: 0, v: 7 + cyc * 1.5 });
        g.audio.sfx('swoosh');
        g.ui.tipFlash(low ? 'jump the clock hand!' : 'slide under the clock hand!');
      }
    } else if (id === 'golem') {
      const a = pick(ph >= 1 ? ['pages', 'slam', 'core', 'pages'] : ['pages', 'core', 'pages']);
      if (a === 'pages') {
        const lanes = ph >= 1 ? [pl, pick(others)] : [pl];
        lanes.forEach((l, i) => this._spawn('page', l, -1 - i * 4, { v: 11 + cyc * 2, shootable: true }));
        g.audio.sfx('whoosh');
      } else if (a === 'slam') {
        this.slamT = 0.5;
        setTimeout(() => { if (this.active) { this._spawn('shock', 1, -2, { x: 0, v: 12 + cyc * 2 }); g.shake(0.35); g.audio.sfx('slam'); } }, 450);
      }
      // the core opens in a lane for a while: that's when bolts hurt
      if (a === 'core' || this.coreOpen <= 0) { this.coreOpen = 2.6 - ph * 0.3; this.coreLane = randi(0, 2); this.tx = LANES[this.coreLane]; g.ui.tipFlash('the core is open: shoot it!'); }
    } else if (id === 'storm') {
      const a = pick(ph >= 1 ? ['bolts', 'strike', 'fog', 'bolts', 'strike'] : ['bolts', 'fog', 'bolts']);
      if (a === 'bolts') {
        const n = 2 + ph;
        for (let i = 0; i < n; i++) this._spawn('spamBolt', randi(0, 2), -i * 5, { v: 12 + cyc * 2, shootable: true, zig: chance(0.5) ? 1 : 0 });
        g.audio.sfx('zap');
      } else if (a === 'strike') {
        const lanes = ph >= 2 ? [pl, pick(others)] : [pl];
        lanes.forEach((l) => this._telegraph(l, dist + 18, 0.85, () => { this._spawn('strike', l, 0, { d: dist + 18 + (this.game.speed * 0.85), v: 0, life: 0.6 }); g.audio.sfx('thunder'); g.shake(0.25); g.flash('#e8ddff', 0.25); }));
      } else {
        // hide a lane under a dark cloud for a few seconds
        const l = pick(others.concat([pl]));
        const mesh = new THREE.Mesh(this.fogGeo, this.fogMat);
        mesh.position.set(LANES[l], 0, -(dist + 20));
        this.scene.add(mesh);
        this.fogs.push({ mesh, lane: l, t: 5, dOff: 20 });
        g.ui.tipFlash('a lane is hidden, stay sharp');
        this._spawn('spamBolt', l, -2, { v: 10, shootable: true });
      }
    } else if (id === 'pitch') {
      const a = pick(ph >= 1 ? ['slides', 'bars', 'laser', 'slides', 'bars'] : ['slides', 'bars', 'slides']);
      if (a === 'slides') {
        if (chance(0.55)) { this._spawn('slideHigh', 1, -1, { x: 0, v: 8 + cyc * 1.5 }); g.ui.tipFlash('slide under the slide!'); }
        else { this._spawn('slideLow', pl, -1, { v: 9 + cyc * 1.5 }); if (ph >= 1) this._spawn('slideLow', pick(others), -4, { v: 9 + cyc * 1.5 }); }
        g.audio.sfx('swoosh');
      } else if (a === 'bars') {
        const lanes = ph >= 2 ? [pl, pick(others)] : [pl];
        lanes.forEach((l) => this._telegraph(l, dist + 20, 0.7, () => { const p = this._spawn('bar', l, 0, { d: dist + 20 + this.game.speed * 0.7, v: 0 }); p.rise = 0; g.audio.sfx('thunk'); }));
      } else {
        this.laser = { lane: pl, t: 1.0, fired: false };
        g.audio.sfx('charge');
      }
    }
  }

  // ------------------------------------------------ update
  update(dt, t, dist, player, state) {
    if (!this.active) return;
    const g = this.game;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 4);
    this.d = lerp(this.d, dist + (this.state === 'dying' ? 30 : 23), 1 - Math.exp(-3 * dt));
    const m = this.m, P = m.parts, id = this.def.id;
    // move
    if (this.state === 'intro') {
      this.y = lerp(this.y, this.base[1], 1 - Math.exp(-2.2 * dt));
      if (this.t > 2.4) { this.state = 'fight'; }
    } else if (this.state === 'fight') {
      this.y = lerp(this.y, this.base[1], 1 - Math.exp(-3 * dt));
      if (Math.random() < dt * (0.5 + this.phase * 0.25) && id !== 'golem') { this.lane = randi(0, 2); this.tx = LANES[this.lane] * 0.9; }
      this.attackT -= dt;
      const interval = Math.max(0.75, 1.75 - this.phase * 0.28 - (this.cycle - 1) * 0.15);
      if (this.attackT <= 0) { this.attackT = interval * rand(0.85, 1.2); this._attack(dist, player); }
      // hearts keep coming in the arena so the chain can grow
      this.heartT -= dt;
      if (this.heartT <= 0) { this.heartT = rand(2.2, 3.2); g.track.heartLine(randi(0, 2), dist + 14, dist + 26, 3); }
      const ph = this.hp / this.maxHp < 0.34 ? 2 : this.hp / this.maxHp < 0.67 ? 1 : 0;
      if (ph !== this.phase) { this.phase = ph; g.onBossPhase(ph); if (id === 'pitch') this._pitchState(1); }
    } else if (this.state === 'dying') {
      this.dead += dt;
      m.g.rotation.z = Math.sin(this.dead * 30) * 0.08 * (1 - this.dead / 1.6);
      m.g.scale.setScalar(this.base[0] * Math.max(0.01, 1 + this.dead * 0.3 - Math.max(0, this.dead - 1.2) * 2.5));
      this.y = lerp(this.y, this.base[1] + 1, dt * 2);
      if (this.dead > 1.6) { this.stop(); g.onBossDefeated(); return; }
    }
    this.x = lerp(this.x, this.tx, 1 - Math.exp(-2.5 * dt));
    const bob = Math.sin(t * 1.8) * 0.25;
    m.g.position.set(this.x, this.y + bob, -this.d);
    this.mat.emissive.setRGB(this.flash * 0.9, this.flash * 0.6, this.flash * 0.8);
    // per boss animation
    if (id === 'deadline') {
      const speedUp = 1 + this.phase;
      P.min.rotation.z = -t * 3 * speedUp; P.hour.rotation.z = -t * 0.5 * speedUp;
      m.g.rotation.z = Math.sin(t * 9) * 0.03 * (1 + this.phase);
    } else if (id === 'golem') {
      this.coreOpen -= dt;
      const open = this.coreOpen > 0 ? 1 : 0;
      P.doorL.position.x = lerp(P.doorL.position.x, -0.66 - open * 0.75, 1 - Math.exp(-8 * dt));
      P.doorR.position.x = lerp(P.doorR.position.x, 0.66 + open * 0.75, 1 - Math.exp(-8 * dt));
      P.core.scale.setScalar(0.85 + Math.sin(t * 8) * 0.08 + open * 0.15);
      m.g.rotation.y = Math.sin(t * 0.8) * 0.15;
      if (this.slamT > 0) { this.slamT -= dt; m.g.position.y -= Math.sin((1 - this.slamT / 0.5) * Math.PI) * 1.2; }
    } else if (id === 'storm') {
      P.swirl.rotation.z = t * (0.8 + this.phase * 0.5);
      P.orbit.rotation.y = t * 1.2; P.orbit.rotation.z = Math.sin(t * 0.5) * 0.3;
      P.eye.position.x = Math.sin(t * 2) * 0.25;
    } else if (id === 'pitch') {
      const lx = this.laser ? LANES[this.laser.lane] - this.x : Math.sin(t * 1.7) * 2.4;
      P.dot.position.x = lerp(P.dot.position.x, clamp(lx, -3, 3), 1 - Math.exp(-6 * dt));
      P.dot.position.y = this.laser ? -1.4 : Math.sin(t * 2.3) * 1.2;
      P.dot.scale.setScalar(this.laser ? 1.6 + Math.sin(t * 30) * 0.3 : 1);
    }
    // laser (pitch)
    if (this.laser) {
      const L = this.laser;
      L.t -= dt;
      if (!L.fired && L.t <= 0.35) { L.lane = L.lane; }
      if (!L.fired && L.t <= 0) {
        L.fired = true;
        const p = this._spawn('beam', L.lane, 0, { d: dist + 13, v: 0, life: 0.45 });
        p.follow = 13;
        g.audio.sfx('laser'); g.shake(0.2);
      }
      if (L.fired && L.t < -0.5) this.laser = null;
    }
    // telegraphs
    for (const tl of this.teles) {
      tl.t -= dt;
      tl.mesh.material.opacity = 0.35 + Math.sin(t * 20) * 0.2;
      tl.mesh.scale.setScalar(1 + (1 - Math.max(0, tl.t)) * 0.4);
      if (tl.t <= 0 && !tl.done) { tl.done = true; this.scene.remove(tl.mesh); tl.then(); }
      if (tl.d < dist - 5 && !tl.done) { tl.done = true; this.scene.remove(tl.mesh); }
    }
    this.teles = this.teles.filter((x) => !x.done);
    // fog
    for (const f of this.fogs) {
      f.t -= dt;
      f.mesh.position.z = -(dist + f.dOff);
      f.mesh.material.opacity = Math.min(0.88, f.t * 0.9);
      if (f.t <= 0) { this.scene.remove(f.mesh); f.gone = true; }
    }
    this.fogs = this.fogs.filter((f) => !f.gone);
    // projectiles
    const px = player.x, py = player.y, ptop = py + player.top;
    for (const p of this.projs) {
      if (!p.alive) continue;
      p.t += dt;
      p.d -= p.v * dt;
      if (p.follow) p.d = dist + p.follow;
      if (p.fall) { p.y = Math.max(0, p.y - dt * 22); if (p.y <= 0 && !p.landed) { p.landed = true; g.shake(0.2); g.audio.sfx('thunk'); } }
      if (p.zig) { p.x = LANES[1] + Math.sin(p.t * 3.2) * LANE; }
      if (p.rise != null) { p.rise = Math.min(1, p.rise + dt * 6); p.mesh.scale.set(1, p.rise, 1); }
      p.mesh.position.set(p.x, p.y, -p.d);
      if (p.kind === 'timer') p.mesh.rotation.x += dt * 8;
      if (p.kind === 'page') p.mesh.rotation.y += dt * 3;
      if (p.kind === 'spamBolt') p.mesh.rotation.z = Math.sin(t * 12) * 0.3;
      if (p.kind === 'beam') { p.mesh.material = this.glow; p.mesh.scale.set(1 + Math.sin(t * 50) * 0.2, 1, 1); }
      // hidden inside a fog lane
      let hidden = false;
      for (const f of this.fogs) if (Math.abs(p.x - LANES[f.lane]) < 0.8 && p.d - dist > 4 && Math.abs(p.d - (dist + f.dOff)) < 13) hidden = true;
      p.mesh.visible = !hidden;
      p.life -= dt;
      if (p.life <= 0 || p.d < dist - 12) { p.alive = false; continue; }
      // collision with the bear
      const b = p.box, dd = p.d - dist;
      if (Math.abs(dd) < b[3] + 0.35 && Math.abs(px - p.x) < b[0] + 0.36) {
        const y0 = b[1] + (p.fall ? p.y : 0), y1 = b[2] + (p.fall ? p.y : 0);
        if (py < y1 && ptop > y0) {
          if (state.spotlight) { p.alive = false; g.onSmash({ kind: p.kind, x: p.x, d: p.d, boss: true }); continue; }
          g.onHit({ kind: p.kind, x: p.x, d: p.d, boss: true, proj: p });
          p.alive = false; continue;
        } else if (!p.scored && Math.abs(dd) < 0.5) {
          if (b[1] < 0.2 && py >= y1 - 0.05) { p.scored = true; g.onSkill('clean', p); }
          else if (b[1] > 0.9 && player.sliding) { p.scored = true; g.onSkill('slide', p); }
        }
      }
    }
    for (const p of this.projs) if (!p.alive && p.mesh) { p.mesh.visible = false; p.mesh.userData.busy = false; p.mesh = null; }
    this.projs = this.projs.filter((p) => p.alive);
    // spotlight melts the boss
    if (state.spotlight && this.state === 'fight') this.damage(dt * 2.2, true);
  }

  damage(n, silent) {
    if (this.state !== 'fight') return;
    this.hp = Math.max(0, this.hp - n);
    if (!silent) this.flash = 1;
    if (this.hp <= 0) { this.state = 'dying'; this.dead = 0; for (const p of this.projs) { p.alive = false; } this.game.onBossDying(); if (this.def.id === 'pitch') this._pitchState(2); }
  }
  // returns true if the bolt hit (or was blocked by) the boss or one of its projectiles
  hitTest(b) {
    if (!this.active) return false;
    for (const p of this.projs) {
      if (!p.alive || !p.shootable || !p.mesh.visible) continue;
      if (Math.abs(p.d - b.d) < 1.0 && Math.abs(p.x - b.x) < p.box[0] + 0.2) { p.alive = false; this.game.onPopProj(p); return true; }
    }
    if (this.state !== 'fight') return false;
    if (Math.abs(b.d - this.d) > 1.6) return false;
    const id = this.def.id;
    if (id === 'golem') {
      if (this.coreOpen > 0 && Math.abs(b.x - this.x) < 1.3) { this.damage(1.5); this.game.onBossHit(b, true); return true; }
      if (Math.abs(b.x - this.x) < 3.6) { this.game.onBossBlocked(b); return true; }
      return false;
    }
    const w = id === 'pitch' ? 4.6 : id === 'storm' ? 3.4 : 2.9;
    if (Math.abs(b.x - this.x) < w) { this.damage(1); this.game.onBossHit(b, false); return true; }
    return false;
  }
}
const tor = (r, t, rs = 6, ts = 16, arc) => new THREE.TorusGeometry(r, t, rs, ts, arc);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
