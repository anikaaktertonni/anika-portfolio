// Lavender Rush · renderer, sky, fog, lights, the track, the purple ocean, biome scenery
// and ambient petals. The player runs towards -z; world position z = -distance.
import * as THREE from '../vendor/three.module.min.js';
import { BEND, bent, BEND_CHUNK, BEND_APPLY, canvasTex, rand, pick, clamp, lerp, reduced } from './util.js';
import { BIOMES } from './config.js';
import { propModel, BIOME_PROPS } from './models.js';

export const TILE = 36;
const TILES = 8;            // 288 units of track
export const AHEAD = 230;   // scenery is spawned this far ahead of the player
const PATH_W = 7.4;

const col = (h) => new THREE.Color(h);
function mergeSimple(geos) {
  const parts = geos.map((g) => g.toNonIndexed());
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const n = parts.reduce((a, g) => a + g.attributes[k].array.length, 0), arr = new Float32Array(n);
    let o = 0; for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, parts[0].attributes[k].itemSize));
  }
  return out;
}

// ---------------------------------------------------------------- textures
function pathTexture(id) {
  return canvasTex(256, 256, (x, w, h) => {
    const lane = (yy, c, dash) => { x.fillStyle = c; for (let y = 0; y < h; y += dash ? 64 : 4) x.fillRect(yy - 3, y, 6, dash ? 34 : 4); };
    if (id === 'dhaka') {
      x.fillStyle = '#5f4f80'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      lane(w / 3, '#ffe7c2', true); lane((2 * w) / 3, '#ffe7c2', true);
      x.fillStyle = '#ffd2a1'; x.fillRect(0, 0, 8, h); x.fillRect(w - 8, 0, 8, h);
    } else if (id === 'campus') {
      x.fillStyle = '#b87d76'; x.fillRect(0, 0, w, h);
      const bw = 32, bh = 16;
      for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) {
        x.fillStyle = ['#cf958c', '#c98f86', '#d6a097', '#c4877f'][(r * 3 + c * 7) & 3];
        x.fillRect(c * bw + (r % 2) * 16 + 1, r * bh + 1, bw - 2, bh - 2);
      }
      x.fillStyle = 'rgba(255,243,226,.75)'; x.fillRect(w / 3 - 3, 0, 6, h); x.fillRect((2 * w) / 3 - 3, 0, 6, h);
    } else if (id === 'desk') {
      x.fillStyle = '#fdf6ea'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3cdf0'; for (let y = 8; y < h; y += 16) x.fillRect(0, y, w, 2);
      x.fillStyle = '#f2a7c3'; x.fillRect(w / 3 - 2, 0, 4, h); x.fillRect((2 * w) / 3 - 2, 0, 4, h);
      x.fillStyle = '#e8d9c4'; x.fillRect(0, 0, 6, h); x.fillRect(w - 6, 0, 6, h);
    } else if (id === 'beach') {
      x.fillStyle = '#c99c76'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 21) {
        x.fillStyle = ['#d2a782', '#c4946c', '#cda07a'][(y / 21) % 3 | 0]; x.fillRect(0, y, w, 19);
        x.fillStyle = 'rgba(80,50,30,.35)'; x.fillRect(0, y + 19, w, 2);
        x.fillStyle = 'rgba(80,50,30,.4)'; x.fillRect(20 + ((y * 7) % 60), y + 8, 3, 3); x.fillRect(w - 30 - ((y * 5) % 40), y + 8, 3, 3);
      }
      x.fillStyle = 'rgba(255,241,220,.6)'; x.fillRect(w / 3 - 2, 0, 4, h); x.fillRect((2 * w) / 3 - 2, 0, 4, h);
    } else {
      x.fillStyle = '#f6f1ff'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#cfc4f5'; for (let y = 8; y < h; y += 16) x.fillRect(0, y, w, 2);
      x.fillStyle = '#b9a7f2'; x.fillRect(w / 3 - 2, 0, 4, h); x.fillRect((2 * w) / 3 - 2, 0, 4, h);
      x.fillStyle = '#f2a7c3'; x.fillRect(14, 0, 3, h);
      for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(167,139,250,.35)'; const sx = Math.random() * w, sy = Math.random() * h; x.fillRect(sx, sy, 3, 3); }
    }
  }, { repeat: true });
}
function groundTexture() {
  return canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const v = 215 + Math.random() * 40; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  }, { repeat: true });
}

// ---------------------------------------------------------------- sky
const skyVert = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // always at the far plane
}`;
const skyFrag = `
uniform vec3 uTop, uMid, uHor, uSun;
uniform vec3 uSunDir;
uniform float uStars, uTime, uMoon;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHor, uMid, smoothstep(-0.02, 0.22, h));
  c = mix(c, uTop, smoothstep(0.2, 0.75, h));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSun * (pow(sd, 6.0) * 0.35 + pow(sd, 60.0) * 0.6);
  float disc = smoothstep(0.9975, 0.9985, sd);
  // moon: carve a crescent out of the disc
  vec3 off = normalize(uSunDir + vec3(0.03, 0.02, 0.0));
  float carve = smoothstep(0.9975, 0.9985, max(dot(d, off), 0.0)) * uMoon;
  c = mix(c, uSun * 1.15 + 0.1, clamp(disc - carve, 0.0, 1.0));
  // stars
  if (uStars > 0.01 && h > 0.04) {
    vec3 g = floor(d * 140.0);
    float r = hash(g);
    float tw = 0.6 + 0.4 * sin(uTime * (1.5 + r * 3.0) + r * 40.0);
    float star = step(0.985, r) * tw * smoothstep(0.04, 0.35, h);
    c += vec3(1.0, 0.95, 1.0) * star * uStars;
  }
  // soft horizon haze band
  c = mix(c, uHor * 1.05, exp(-abs(h) * 18.0) * 0.35);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- ocean
const oceanVert = `
${BEND_CHUNK}
uniform float uTime;
varying vec3 vW;
varying float vWave;
#include <fog_pars_vertex>
void main() {
  vec3 p = position;
  vec4 w = modelMatrix * vec4(p, 1.0);
  float wave = sin(w.x * 0.35 + uTime * 1.3) * 0.18 + sin(w.z * 0.27 - uTime * 1.1) * 0.22 + sin((w.x + w.z) * 0.8 + uTime * 2.0) * 0.06;
  w.y += wave;
  vWave = wave;
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  ${BEND_APPLY}
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const oceanFrag = `
uniform vec3 uDeep, uShallow, uSun, uGlow;
uniform float uTime, uGlowAmt;
uniform vec3 uCam;
varying vec3 vW;
varying float vWave;
#include <fog_pars_fragment>
void main() {
  float n = sin(vW.x * 1.3 + sin(vW.z * 0.7) * 2.0 + uTime * 1.7) * sin(vW.z * 1.1 + sin(vW.x * 0.5) * 2.0 - uTime * 1.3);
  float sparkle = pow(max(0.0, n), 18.0);
  vec3 c = mix(uDeep, uShallow, clamp(vWave * 1.8 + 0.5, 0.0, 1.0));
  float dist = length(vW.xz - uCam.xz);
  float streak = exp(-abs(vW.x - uCam.x) * 0.05) * smoothstep(20.0, 120.0, dist);
  c += uSun * (sparkle * (0.18 + streak * 0.7) + streak * 0.18);
  c = mix(c, uGlow, uGlowAmt * (0.35 + 0.25 * sin(vW.z * 0.2 + uTime * 3.0)));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ---------------------------------------------------------------- ambient particles (petals + sparkles)
const partVert = `
${BEND_CHUNK}
uniform vec3 uCam;
uniform float uTime, uSize, uBox;
attribute vec4 aSeed;
varying float vSeed;
varying float vRot;
void main() {
  vec3 drift = vec3(sin(uTime * 0.6 + aSeed.w * 6.28) * 1.2 + 0.4, -0.7 - aSeed.w * 0.6, 0.6) * uTime;
  vec3 local = mod(aSeed.xyz * uBox + drift - uCam, uBox) - uBox * 0.5;
  vec3 w = uCam + local + vec3(0.0, uBox * 0.18, -uBox * 0.25);
  vec4 mvPosition = viewMatrix * vec4(w, 1.0);
  ${BEND_APPLY}
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * (0.6 + aSeed.w) * (300.0 / max(1.0, -mvPosition.z));
  vSeed = aSeed.w;
  vRot = uTime * (0.5 + aSeed.w * 2.0) + aSeed.x * 6.28;
}`;
const petalFrag = `
uniform vec3 uA, uB;
uniform float uOpacity;
varying float vSeed;
varying float vRot;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float s = sin(vRot), c = cos(vRot);
  p = mat2(c, -s, s, c) * p;
  p.x *= 1.8;
  float d = length(p + vec2(0.0, abs(p.x) * 0.6));
  float a = smoothstep(0.42, 0.3, d);
  if (a < 0.02) discard;
  vec3 col = mix(uA, uB, vSeed);
  gl_FragColor = vec4(col, a * uOpacity);
  #include <colorspace_fragment>
}`;
const sparkFrag = `
uniform vec3 uA;
uniform float uOpacity, uTime;
varying float vSeed;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  float star = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 2.4) + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 2.4);
  float a = (smoothstep(0.5, 0.0, d) * 0.6 + star) * (0.55 + 0.45 * sin(uTime * 3.0 + vSeed * 40.0));
  if (a < 0.02) discard;
  gl_FragColor = vec4(uA, a * uOpacity);
  #include <colorspace_fragment>
}`;

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 300);
    this.scene.fog = new THREE.Fog('#d9a0b8', 40, 170);
    this.time = 0;
    this.dark = false;
    this.borahae = 0; this.borahaeTarget = 0;
    this.quality = 'high';
    this._buildSky();
    this._buildLights();
    this._buildOcean();
    this._buildTrack();
    this._buildScenery();
    this._buildParticles();
    this.biomeIdx = 0;
    this.frontierBiome = 0;
    this.pending = [];
    this.pal = this._palette(0);
    this.palTarget = this._palette(0);
    this._applyPalette(1);
  }

  // ------------------------------------------------ build
  _buildSky() {
    this.skyU = {
      uTop: { value: col('#3a2a6e') }, uMid: { value: col('#a774b8') }, uHor: { value: col('#ffb38f') }, uSun: { value: col('#ffd7a8') },
      uSunDir: { value: new THREE.Vector3(0.35, 0.12, -1) }, uStars: { value: 0.3 }, uTime: { value: 0 }, uMoon: { value: 0 },
    };
    const m = new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(250, 32, 16), m);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }
  _buildLights() {
    this.hemi = new THREE.HemisphereLight('#f3d9ff', '#6b4a7a', 1.55);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffd7a8', 1.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -9; sc.right = 9; sc.top = 14; sc.bottom = -10; sc.near = 1; sc.far = 50;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    // stage spotlight for Spotlight mode (cheap: a point light that follows the bear)
    this.stageLight = new THREE.PointLight('#ffd6f0', 0, 14, 1.6);
    this.scene.add(this.stageLight);
  }
  _buildOcean() {
    this.oceanU = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uDeep: { value: col('#4b2f86') }, uShallow: { value: col('#9a6fd0') }, uSun: { value: col('#ffd7a8') },
      uGlow: { value: col('#c084fc') }, uGlowAmt: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBend: BEND,
    }]);
    this.oceanU.uBend = BEND;
    const m = new THREE.ShaderMaterial({ uniforms: this.oceanU, vertexShader: oceanVert, fragmentShader: oceanFrag, fog: true });
    const g = new THREE.PlaneGeometry(420, 420, 70, 70);
    g.rotateX(-Math.PI / 2);
    this.ocean = new THREE.Mesh(g, m);
    this.ocean.position.y = -1.6;
    this.ocean.frustumCulled = false;
    this.scene.add(this.ocean);
  }
  _buildTrack() {
    this.pathMats = BIOMES.map((b) => {
      const t = pathTexture(b.id); t.repeat.set(1, TILE / PATH_W);
      return bent(new THREE.MeshLambertMaterial({ map: t }));
    });
    const gtex = groundTexture(); gtex.repeat.set(12, 3);
    this.groundMats = BIOMES.map((b) => bent(new THREE.MeshLambertMaterial({ color: b.ground, map: gtex })));
    this.sideMats = BIOMES.map((b) => bent(new THREE.MeshLambertMaterial({ color: col(b.path).multiplyScalar(0.72) })));
    this.edgeMats = BIOMES.map((b) => bent(new THREE.MeshLambertMaterial({ color: b.edge, emissive: col(b.edge).multiplyScalar(0.25) })));
    const pathTop = new THREE.PlaneGeometry(PATH_W, TILE); pathTop.rotateX(-Math.PI / 2);
    const pathSide = new THREE.BoxGeometry(PATH_W, 1.2, TILE); pathSide.translate(0, -0.62, 0);
    // both curbs in one geometry, and the ground as one wide plane (or the left half only)
    const e1 = new THREE.BoxGeometry(0.28, 0.16, TILE); e1.translate(-PATH_W / 2 + 0.1, 0.05, 0);
    const e2 = new THREE.BoxGeometry(0.28, 0.16, TILE); e2.translate(PATH_W / 2 - 0.1, 0.05, 0);
    const edges = mergeSimple([e1, e2]);
    const gBoth = new THREE.PlaneGeometry(PATH_W + 140, TILE); gBoth.rotateX(-Math.PI / 2);
    const gLeft = new THREE.PlaneGeometry(70, TILE); gLeft.rotateX(-Math.PI / 2); gLeft.translate(-PATH_W / 2 - 35, 0, 0);
    this.groundGeos = { both: gBoth, left: gLeft };
    this.tiles = [];
    for (let i = 0; i < TILES; i++) {
      const g = new THREE.Group();
      const top = new THREE.Mesh(pathTop, this.pathMats[0]); top.receiveShadow = true;
      const side = new THREE.Mesh(pathSide, this.sideMats[0]);
      const edge = new THREE.Mesh(edges, this.edgeMats[0]);
      const gnd = new THREE.Mesh(gBoth, this.groundMats[0]); gnd.position.y = -0.12; gnd.receiveShadow = true;
      g.add(top, side, edge, gnd);
      g.userData = { top, side, edge, gnd, biome: 0 };
      g.position.z = -i * TILE + TILE / 2;
      this._skinTile(g, 0);
      this.scene.add(g);
      this.tiles.push(g);
    }
  }
  _skinTile(g, b) {
    const u = g.userData, def = BIOMES[b];
    u.biome = b;
    u.top.material = this.pathMats[b];
    u.side.material = this.sideMats[b];
    u.edge.material = this.edgeMats[b];
    u.gnd.material = this.groundMats[b];
    u.gnd.visible = def.sides[0] || def.sides[1];
    u.gnd.geometry = def.sides[0] && def.sides[1] ? this.groundGeos.both : this.groundGeos.left;
  }
  _buildScenery() {
    this.litMat = bent(new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.glowMat = bent(new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.props = {}; // biome id -> [{def, lit, glow, ring, next: [l, r]}]
    const dummy = new THREE.Object3D();
    dummy.scale.setScalar(0); dummy.updateMatrix();
    for (const b of BIOMES) {
      this.props[b.id] = BIOME_PROPS[b.id].map((def) => {
        const geo = propModel(def.id);
        const cap = Math.ceil((AHEAD + 40) / def.step) * (def.side ? 1 : 2) + 4;
        const lit = geo.lit && geo.lit.attributes.position.count ? new THREE.InstancedMesh(geo.lit, this.litMat, cap) : null;
        const glow = geo.glow ? new THREE.InstancedMesh(geo.glow, this.glowMat, cap) : null;
        for (const m of [lit, glow]) {
          if (!m) continue;
          for (let i = 0; i < cap; i++) m.setMatrixAt(i, dummy.matrix);
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          m.frustumCulled = false;
          m.visible = false;
          this.scene.add(m);
        }
        if (lit && ['building', 'building2', 'hall', 'tower', 'bus', 'palm', 'blossom', 'tree', 'shelfBooks', 'mug'].includes(def.id)) lit.castShadow = false;
        return { def, lit, glow, cap, ring: 0, used: 0, next: [0, 0], z: new Float32Array(cap).fill(1e9) };
      });
    }
    this._dummy = new THREE.Object3D();
  }
  _buildParticles() {
    const mk = (n, frag, uniforms, blending) => {
      const g = new THREE.BufferGeometry();
      const seeds = new Float32Array(n * 4);
      for (let i = 0; i < n * 4; i++) seeds[i] = Math.random();
      g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.ShaderMaterial({
        uniforms: Object.assign({ uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSize: { value: 1 }, uBox: { value: 60 }, uOpacity: { value: 1 }, uBend: BEND }, uniforms),
        vertexShader: partVert, fragmentShader: frag, transparent: true, depthWrite: false, blending,
      });
      const p = new THREE.Points(g, m);
      p.frustumCulled = false;
      this.scene.add(p);
      return p;
    };
    this.petals = mk(200, petalFrag, { uA: { value: col('#f7b8d2') }, uB: { value: col('#fff0f6') } }, THREE.NormalBlending);
    this.petals.material.uniforms.uSize.value = 0.55;
    this.sparks = mk(90, sparkFrag, { uA: { value: col('#ffe9b0') } }, THREE.AdditiveBlending);
    this.sparks.material.uniforms.uSize.value = 0.7;
    this.sparks.material.uniforms.uBox.value = 70;
  }

  // ------------------------------------------------ palette + biome switching
  _palette(i) {
    const b = BIOMES[i];
    const p = {
      top: col(b.sky[0]), mid: col(b.sky[1]), hor: col(b.sky[2]), sun: col(b.sun), fog: col(b.fog),
      hemiS: col(b.hemi[0]), hemiG: col(b.hemi[1]), sunDir: new THREE.Vector3(b.sunPos[0], b.sunPos[1], -1),
      stars: b.id === 'night' ? 1 : b.id === 'dhaka' ? 0.25 : 0.05, moon: b.id === 'night' ? 1 : 0,
      deep: col(b.id === 'night' ? '#1c1446' : '#4b2f86'), shallow: col(b.id === 'night' ? '#3b2c7a' : '#a274d6'),
      light: b.id === 'night' ? 0.75 : 1,
    };
    if (this.dark) {
      const night = col('#140f2a');
      p.top.lerp(night, 0.55); p.mid.lerp(col('#3a2a62'), 0.45); p.hor.lerp(col('#7a4f8e'), 0.35);
      p.fog.lerp(col('#3a2a5a'), 0.45); p.hemiS.lerp(col('#9b8ad0'), 0.3); p.stars = Math.max(p.stars, 0.8);
      p.deep.lerp(night, 0.4); p.shallow.lerp(col('#3b2c7a'), 0.4); p.light *= 0.8;
    }
    return p;
  }
  _applyPalette(t) {
    const a = this.pal, b = this.palTarget;
    for (const k of ['top', 'mid', 'hor', 'sun', 'fog', 'hemiS', 'hemiG', 'deep', 'shallow']) a[k].lerp(b[k], t);
    a.sunDir.lerp(b.sunDir, t);
    a.stars = lerp(a.stars, b.stars, t); a.moon = lerp(a.moon, b.moon, t); a.light = lerp(a.light, b.light, t);
    const bor = this.borahae;
    const S = this.skyU;
    S.uTop.value.copy(a.top).lerp(col('#2a0f5c'), bor * 0.8);
    S.uMid.value.copy(a.mid).lerp(col('#7b3fd6'), bor * 0.8);
    S.uHor.value.copy(a.hor).lerp(col('#e08cff'), bor * 0.7);
    S.uSun.value.copy(a.sun); S.uSunDir.value.copy(a.sunDir);
    S.uStars.value = Math.max(a.stars, bor); S.uMoon.value = a.moon;
    this.scene.fog.color.copy(a.fog).lerp(col('#b07ae8'), bor * 0.7);
    this.hemi.color.copy(a.hemiS); this.hemi.groundColor.copy(a.hemiG);
    this.hemi.intensity = 1.55 * a.light; this.sun.intensity = 1.9 * a.light;
    this.sun.color.copy(a.sun);
    this.oceanU.uDeep.value.copy(a.deep); this.oceanU.uShallow.value.copy(a.shallow); this.oceanU.uSun.value.copy(a.sun);
    this.oceanU.uGlowAmt.value = bor;
  }
  setTheme(dark) {
    this.dark = dark;
    this.palTarget = this._palette(this.biomeIdx);
    this._applyPalette(1);
  }
  // spawn the next biome ahead (scenery + track), the sky changes when the player gets there
  queueBiome(i, dist) {
    this.frontierBiome = i;
    this.pending.push({ at: dist + AHEAD - 12, from: dist, biome: i });
  }
  setBiomeNow(i, dist) {
    this.frontierBiome = i; this.biomeIdx = i; this.pending.length = 0;
    this.palTarget = this._palette(i); this.pal = this._palette(i); this._applyPalette(1);
    this.resetScenery(dist);
  }
  resetScenery(dist) {
    for (const t of this.tiles) t.userData.biome = -1;
    for (const id in this.props) for (const p of this.props[id]) {
      p.next = [dist - 20, dist - 20 + p.def.step * 0.5];
      p.z.fill(1e9); p.used = 0;
      const d = this._dummy; d.scale.setScalar(0); d.position.set(0, -50, 0); d.updateMatrix();
      for (let i = 0; i < p.cap; i++) { if (p.lit) p.lit.setMatrixAt(i, d.matrix); if (p.glow) p.glow.setMatrixAt(i, d.matrix); }
      if (p.lit) { p.lit.instanceMatrix.needsUpdate = true; p.lit.visible = false; }
      if (p.glow) { p.glow.instanceMatrix.needsUpdate = true; p.glow.visible = false; }
    }
    this._layoutTiles(dist, true);
    this._spawnScenery(dist, true);
  }
  _layoutTiles(dist, force) {
    const pz = -dist;
    for (const t of this.tiles) {
      // keep tiles in [pz + 2*TILE, pz - (TILES-2)*TILE]
      if (force) {
        const i = this.tiles.indexOf(t);
        t.position.z = Math.round(pz / TILE) * TILE + TILE * 1.5 - i * TILE;
        this._skinTile(t, this.frontierBiome);
        continue;
      }
      if (t.position.z - TILE / 2 > pz + TILE * 1.5) {
        t.position.z -= TILES * TILE;
        // the tile now sits far ahead: give it the biome that is being spawned there
        this._skinTile(t, this._biomeAt(-t.position.z));
      }
    }
  }
  _biomeAt(d) {
    // which biome should live at distance d (pending switches are spawned ahead)
    let b = this.biomeIdx;
    for (const p of this.pending) if (d >= p.from + AHEAD - 20) b = p.biome;
    return b;
  }
  _spawnScenery(dist, all) {
    const frontier = dist + AHEAD;
    const biomeId = BIOMES[this.frontierBiome].id;
    for (const id in this.props) {
      const list = this.props[id];
      for (const p of list) {
        const d = p.def;
        const active = id === biomeId;
        for (let s = 0; s < 2; s++) {
          const side = s === 0 ? -1 : 1;
          if (d.side && d.side !== side) continue;
          if (!active) { p.next[s] = Math.max(p.next[s], frontier); continue; }
          let guard = 0;
          while (p.next[s] < frontier && guard++ < 80) {
            const at = p.next[s];
            p.next[s] += d.step * rand(0.75, 1.35);
            if (at < dist - 15) continue;
            if (this.quality === 'low' && !all && Math.random() < 0.4) continue; // thinner scenery on slow devices
            this._placeProp(p, side, at);
          }
        }
      }
    }
  }
  _placeProp(p, side, at) {
    const d = p.def, o = this._dummy;
    const off = rand(d.near, d.far) + 3.7;
    let y = 0;
    if (d.float) y = d.high ? rand(3.5, 8) : rand(0.8, 4.5);
    if (d.water) y = -1.5;
    o.position.set(side * off, y, -at);
    let ry;
    if (d.id === 'rickshaw') ry = Math.PI / 2 + (side > 0 ? Math.PI : 0);
    else if (d.id === 'bus') ry = side > 0 ? Math.PI : 0;
    else if (d.id === 'fairy') ry = Math.PI / 2;
    else if (d.id === 'pole') ry = 0;
    else if (d.inward) ry = side < 0 ? 0 : Math.PI;
    else if (d.float) ry = rand(0, Math.PI * 2);
    else ry = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    if (!d.inward && !['rickshaw', 'bus', 'fairy', 'pole'].includes(d.id)) ry += rand(-0.25, 0.25);
    o.rotation.set(d.id === 'page' ? rand(-0.5, 0.5) : 0, ry, d.id === 'page' ? rand(-0.4, 0.4) : 0);
    const sc = d.id === 'building' || d.id === 'building2' ? rand(0.85, 1.25) : rand(0.85, 1.12);
    o.scale.set(sc, d.id.startsWith('building') ? rand(0.8, 1.3) : sc, sc);
    o.updateMatrix();
    const i = p.ring; p.ring = (p.ring + 1) % p.cap;
    if (p.lit) { p.lit.setMatrixAt(i, o.matrix); p.lit.instanceMatrix.needsUpdate = true; p.lit.visible = true; }
    if (p.glow) { p.glow.setMatrixAt(i, o.matrix); p.glow.instanceMatrix.needsUpdate = true; p.glow.visible = true; }
    p.z[i] = -at;
  }

  setQuality(q) {
    this.quality = q;
    const low = q === 'low';
    this.renderer.shadowMap.enabled = !low;
    this.sun.castShadow = !low;
    this.petals.geometry.setDrawRange(0, low ? 70 : reduced() ? 60 : 200);
    this.sparks.geometry.setDrawRange(0, low ? 30 : 90);
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }

  // ------------------------------------------------ per frame
  update(dt, dist, cam, opts = {}) {
    this.time += dt;
    // biome switch when the player reaches it
    while (this.pending.length && dist >= this.pending[0].at) {
      const p = this.pending.shift();
      this.biomeIdx = p.biome;
      this.palTarget = this._palette(p.biome);
      if (opts.onBiome) opts.onBiome(p.biome);
    }
    this.borahae = lerp(this.borahae, this.borahaeTarget, 1 - Math.exp(-2.2 * dt));
    this._applyPalette(1 - Math.exp(-1.4 * dt));
    this._layoutTiles(dist, false);
    this._spawnScenery(dist, false);
    // hide instanced meshes of biomes that are completely behind us
    for (const id in this.props) for (const p of this.props[id]) {
      if (!p.lit && !p.glow) continue;
      let any = false;
      for (let i = 0; i < p.cap; i++) if (p.z[i] < -dist + 30 && p.z[i] > -dist - AHEAD - 60) { any = true; break; }
      if (p.lit) p.lit.visible = any;
      if (p.glow) p.glow.visible = any;
    }
    // follow
    this.sky.position.copy(cam.position);
    this.skyU.uTime.value = this.time;
    this.oceanU.uTime.value = this.time;
    this.oceanU.uCam.value.copy(cam.position);
    this.ocean.position.x = Math.round(cam.position.x / 10) * 10;
    this.ocean.position.z = Math.round((cam.position.z - 150) / 10) * 10;
    const oceanY = BIOMES[this.biomeIdx].id === 'night' ? -2.2 : -1.6;
    this.ocean.position.y = lerp(oceanY, -0.55, this.borahae);
    const px = opts.playerX || 0;
    this.sun.position.set(px + 6, 18, -dist + 10);
    this.sun.target.position.set(px, 0, -dist - 4);
    for (const p of [this.petals, this.sparks]) {
      p.material.uniforms.uCam.value.copy(cam.position);
      p.material.uniforms.uTime.value = this.time;
    }
    // world bend: gentle winding that changes slowly
    const wind = Math.sin(dist * 0.0045) * 0.0011 + Math.sin(dist * 0.0013 + 1.7) * 0.0007;
    BEND.value.x = reduced() ? wind * 0.4 : wind;
    BEND.value.y = 0.0017;
  }
  resize(w, h, pr) {
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the track readable on tall phones: widen the fov when the screen is narrow
    this.baseFov = w / h < 0.8 ? 74 : w / h < 1.2 ? 66 : 60;
    this.camera.updateProjectionMatrix();
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
