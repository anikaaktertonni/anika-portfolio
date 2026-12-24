// Lavender Rush · the bear: lanes, jump + double jump, slide, slam, and all the little animations.
import * as THREE from '../vendor/three.module.min.js';
import { bearParts } from './models.js';
import { bent, damp, clamp, lerp } from './util.js';
import { LANES, GRAVITY, JUMP_V, JUMP2_V, SLAM_V, SLIDE_TIME } from './config.js';

export class Player {
  constructor(scene) {
    const p = bearParts();
    this.mat = bent(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#000000') }));
    const M = (g) => { const m = new THREE.Mesh(g, this.mat); m.castShadow = true; return m; };
    this.root = new THREE.Group();          // world position
    this.body = new THREE.Group();          // lean, squash, flips (pivot at hips)
    this.root.add(this.body);
    this.torso = M(p.torso);
    this.headPivot = new THREE.Group(); this.headPivot.position.set(0, 1.42, 0);
    this.head = M(p.head); this.headPivot.add(this.head);
    this.legL = new THREE.Group(); this.legL.position.set(-0.22, 0.4, 0); this.legL.add(M(p.leg));
    this.legR = new THREE.Group(); this.legR.position.set(0.22, 0.4, 0); this.legR.add(M(p.leg));
    this.armL = new THREE.Group(); this.armL.position.set(-0.44, 1.04, 0); this.armL.add(M(p.arm));
    this.armR = new THREE.Group(); this.armR.position.set(0.44, 1.04, 0); this.armR.add(M(p.arm));
    const wand = M(p.wand); wand.position.set(0, -0.36, 0.02); wand.rotation.x = 0.0; this.armR.add(wand);
    this.wand = wand;
    this.body.add(this.torso, this.headPivot, this.legL, this.legR, this.armL, this.armR);
    this.body.rotation.y = Math.PI; // model faces +z, we run to -z
    // shield bubble
    this.bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), bent(new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.22, depthWrite: false })));
    this.bubble.position.y = 0.85; this.bubble.visible = false;
    this.root.add(this.bubble);
    // spotlight halo ring on the floor
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.25, 32), bent(new THREE.MeshBasicMaterial({ color: '#ffd6f0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
    this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = 0.04;
    this.root.add(this.halo);
    // blob shadow (always, even in low quality)
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), bent(new THREE.MeshBasicMaterial({ color: '#2a1840', transparent: true, opacity: 0.28, depthWrite: false })));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02;
    this.blob = sh;
    scene.add(this.root, sh);
    this.reset();
  }
  reset() {
    this.lane = 1; this.x = 0; this.prevX = 0; this.y = 0; this.vy = 0; this.jumps = 0;
    this.slide = 0; this.slamming = false; this.phase = 0; this.lean = 0; this.flip = 0;
    this.laneChangeT = 9; this.lastLaneFrom = 1;
    this.hitT = 0; this.shootT = 0; this.glow = 0; this.nap = 0; this.landSquash = 0; this.dead = false; this.deadT = 0;
    this.body.rotation.set(0, Math.PI, 0); this.body.position.set(0, 0, 0); this.body.scale.set(1, 1, 1);
    this.root.rotation.set(0, 0, 0);
  }
  get onGround() { return this.y <= 0.0001 && this.vy <= 0; }
  get sliding() { return this.slide > 0; }
  // hit box (feet y to top y)
  get top() { return this.sliding ? 0.78 : 1.72; }

  moveLane(dir) {
    const n = clamp(this.lane + dir, 0, 2);
    if (n === this.lane) return false;
    this.lastLaneFrom = this.lane;
    this.lane = n;
    this.laneChangeT = 0;
    return true;
  }
  jump() {
    if (this.onGround) { this.vy = JUMP_V; this.jumps = 1; this.slide = 0; return 1; }
    if (this.jumps < 2) { this.vy = JUMP2_V; this.jumps = 2; this.flip = 1; this.slamming = false; return 2; }
    return 0;
  }
  down() {
    if (!this.onGround) { this.vy = SLAM_V; this.slamming = true; this.slide = SLIDE_TIME * 0.7; return 'slam'; }
    const was = this.slide > 0;
    this.slide = SLIDE_TIME;
    return was ? 'hold' : 'slide';
  }

  update(dt, speed, dist, t) {
    // lanes
    this.prevX = this.x;
    const tx = LANES[this.lane];
    this.x = damp(this.x, tx, 16, dt);
    this.laneChangeT += dt;
    const vx = (this.x - this.prevX) / Math.max(dt, 1e-4);
    this.lean = damp(this.lean, clamp(-vx * 0.045, -0.45, 0.45), 12, dt);
    // vertical
    let landed = false;
    if (this.y > 0 || this.vy > 0) {
      this.vy -= GRAVITY * dt * (this.vy < 0 ? 1.25 : 1);
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; landed = this.vy < -2; this.vy = 0; this.jumps = 0; if (landed) this.landSquash = this.slamming ? 1 : 0.6; }
    }
    const slammed = landed && this.slamming;
    if (landed) this.slamming = false;
    if (this.slide > 0) this.slide = Math.max(0, this.slide - dt);
    this.flip = Math.max(0, this.flip - dt * 2.1);
    this.landSquash = Math.max(0, this.landSquash - dt * 4);
    this.hitT = Math.max(0, this.hitT - dt);
    if (this.shootT > 0) this.shootT -= dt;

    // ---- pose ----
    const run = this.onGround && !this.sliding && !this.dead && this.nap <= 0;
    this.phase += dt * (run ? 4 + speed * 0.42 : 2);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    this.root.position.set(this.x, this.y, -dist);
    this.blob.position.set(this.x, 0.02, -dist);
    const bs = clamp(1 - this.y * 0.12, 0.45, 1);
    this.blob.scale.setScalar(bs);
    this.blob.material.opacity = 0.28 * bs;

    let bodyY = 0, rotX = 0, sy = 1, sxz = 1;
    if (this.dead) {
      this.deadT += dt;
      rotX = -Math.min(1.45, this.deadT * 5);
      bodyY = Math.max(0, 0.6 - this.deadT * 1.5) * Math.sin(Math.min(1, this.deadT * 3) * Math.PI);
      this.legL.rotation.x = 0.8; this.legR.rotation.x = 0.6; this.armL.rotation.z = -1.3; this.armR.rotation.z = 1.3;
    } else if (this.nap > 0) {
      // nap pose: curled on the floor, breathing
      rotX = -1.35; bodyY = 0.05; sy = 1 + Math.sin(t * 2.2) * 0.03;
      this.legL.rotation.x = 1.2; this.legR.rotation.x = 1.1; this.armL.rotation.set(-1.3, 0, -0.2); this.armR.rotation.set(-1.2, 0, 0.2);
      this.headPivot.rotation.set(0.3, 0, 0.2);
    } else if (this.sliding) {
      rotX = -1.1; bodyY = 0.05;
      this.legL.rotation.x = -1.3; this.legR.rotation.x = -1.2;
      this.armL.rotation.set(-2.6, 0, -0.3); this.armR.rotation.set(-2.3, 0, 0.3);
      this.headPivot.rotation.set(0.5, 0, 0);
    } else if (!this.onGround) {
      const tuck = this.vy > 0 ? 0.9 : 0.4;
      this.legL.rotation.x = -tuck; this.legR.rotation.x = -tuck * 0.7;
      this.armL.rotation.set(-2.4, 0, -0.5); this.armR.rotation.set(-1.4, 0, 0.4);
      this.headPivot.rotation.set(-0.15, 0, 0);
      if (this.slamming) { rotX = 0.4; sy = 1.15; sxz = 0.9; }
    } else {
      this.legL.rotation.x = s * 0.95; this.legR.rotation.x = -s * 0.95;
      this.armL.rotation.set(-s * 0.8, 0, -0.12); this.armR.rotation.set(s * 0.55 - 0.7, 0, 0.12);
      this.headPivot.rotation.set(Math.abs(c) * 0.06 - 0.03, 0, s * 0.05);
      bodyY = Math.abs(c) * 0.12;
    }
    if (this.shootT > 0 && !this.dead && this.nap <= 0) this.armR.rotation.set(-1.45, 0, 0.1);
    if (this.landSquash > 0) { sy *= 1 - this.landSquash * 0.22; sxz *= 1 + this.landSquash * 0.16; }
    // double jump flip (a full forward roll)
    const flipA = this.flip > 0 ? (1 - this.flip) * Math.PI * 2 : 0;
    this.body.position.y = bodyY + (this.flip > 0 ? 0.8 * Math.sin((1 - this.flip) * Math.PI) * 0.4 : 0) + (rotX < -1 ? 0.35 : 0);
    this.body.rotation.set(rotX + flipA, Math.PI, this.lean);
    this.body.scale.set(sxz, sy, sxz);

    // glow (spotlight) + hit flash
    const flash = this.hitT > 0 && Math.floor(this.hitT * 20) % 2 === 0;
    const e = this.mat.emissive;
    if (flash) e.setRGB(0.6, 0.15, 0.25);
    else e.setRGB(0.16 * this.glow, 0.08 * this.glow, 0.15 * this.glow);
    this.halo.material.opacity = this.glow * (0.4 + Math.sin(t * 8) * 0.12);
    this.halo.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
    this.bubble.rotation.y += dt * 0.8;
    this.bubble.scale.setScalar(1 + Math.sin(t * 6) * 0.03);
    return { landed, slammed };
  }
}
