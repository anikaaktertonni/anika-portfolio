// Lavender Rush · burst particles (hearts, sparkles, confetti, debris) in one instanced mesh.
import * as THREE from '../vendor/three.module.min.js';
import { bent, heartGeo, rand, reduced } from './util.js';

export class Particles {
  constructor(scene, cap = 360) {
    this.cap = cap;
    const heart = heartGeo(0.3, 0.08, 3);
    this.heart = new THREE.InstancedMesh(heart, bent(new THREE.MeshBasicMaterial({ color: '#ffffff' })), cap);
    this.cube = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), bent(new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: new THREE.Color('#2a1a3a') })), cap);
    for (const m of [this.heart, this.cube]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color('#fff'));
      m.count = 0; m.frustumCulled = false;
      scene.add(m);
    }
    this.list = [];
    this.scale = 1;
    this._o = new THREE.Object3D();
    this._c = new THREE.Color();
  }
  setLow(low) { this.scale = low ? 0.45 : 1; }
  burst(x, y, z, opts = {}) {
    const n = Math.round((opts.n || 12) * this.scale * (reduced() ? 0.4 : 1));
    const colors = opts.colors || ['#a78bfa', '#f7a8c8', '#ffffff'];
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.cap * 2) this.list.shift();
      const a = Math.random() * Math.PI * 2, up = rand(0.2, 1);
      const sp = (opts.speed || 6) * rand(0.5, 1.2);
      this.list.push({
        type: opts.type || (Math.random() < 0.5 ? 'heart' : 'cube'),
        x, y, z, vx: Math.cos(a) * sp * (opts.spreadX || 1), vy: up * sp * (opts.up || 1), vz: Math.sin(a) * sp * 0.6 + (opts.vz || 0),
        life: rand(0.5, 1) * (opts.life || 1), max: 0, rot: rand(0, 6), vr: rand(-8, 8), s: rand(0.6, 1.2) * (opts.size || 1),
        g: opts.gravity ?? 14, color: colors[i % colors.length],
      });
      this.list[this.list.length - 1].max = this.list[this.list.length - 1].life;
    }
  }
  confetti(x, y, z, n = 60) {
    this.burst(x, y, z, { n, type: 'cube', speed: 11, up: 1.3, gravity: 9, life: 2.2, colors: ['#a78bfa', '#f7a8c8', '#ffd27a', '#9fdcb4', '#7fb3e8', '#ffffff'], size: 1.2 });
    this.burst(x, y, z, { n: n * 0.5, type: 'heart', speed: 9, up: 1.2, gravity: 7, life: 2, colors: ['#a78bfa', '#f7a8c8', '#ff7fb6'], size: 1.4 });
  }
  update(dt) {
    let nh = 0, nc = 0;
    const o = this._o;
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
      p.rot += p.vr * dt;
      const k = Math.min(1, p.life / p.max * 2.5);
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.rot * 0.5, p.rot, p.rot * 0.3);
      o.scale.setScalar(p.s * k);
      o.updateMatrix();
      this._c.set(p.color);
      if (p.type === 'heart') { if (nh < this.cap) { this.heart.setMatrixAt(nh, o.matrix); this.heart.setColorAt(nh, this._c); nh++; } }
      else if (nc < this.cap) { this.cube.setMatrixAt(nc, o.matrix); this.cube.setColorAt(nc, this._c); nc++; }
    }
    this.list = this.list.filter((p) => p.life > 0);
    this.heart.count = nh; this.cube.count = nc;
    this.heart.instanceMatrix.needsUpdate = true; this.cube.instanceMatrix.needsUpdate = true;
    if (this.heart.instanceColor) this.heart.instanceColor.needsUpdate = true;
    if (this.cube.instanceColor) this.cube.instanceColor.needsUpdate = true;
  }
  clear() { this.list = []; }
}
