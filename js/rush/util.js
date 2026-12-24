// Lavender Rush · small helpers: math, seeded random, geometry merging, canvas textures,
// and the "world bend" shader patch that makes the straight track look like a winding road.
import * as THREE from '../vendor/three.module.min.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export function weighted(list) {
  // list: [[item, weight], ...]
  let total = 0;
  for (const x of list) total += x[1];
  let r = Math.random() * total;
  for (const x of list) { if ((r -= x[1]) <= 0) return x[0]; }
  return list[list.length - 1][0];
}

export const RM = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => RM.matches;
export const isTouch = () => matchMedia('(hover: none) and (pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} },
};

// ---------- world bend (shared by every bent material) ----------
// x bends sideways (winding road), y bends down (curved horizon). Both scale with depth squared.
export const BEND = { value: new THREE.Vector2(0, 0.0016) };
const BEND_GLSL = `
  mvPosition.x += uBend.x * mvPosition.z * mvPosition.z;
  mvPosition.y -= uBend.y * mvPosition.z * mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
`;
function bendCompile(shader) {
  shader.uniforms.uBend = BEND;
  shader.vertexShader = 'uniform vec2 uBend;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + BEND_GLSL);
}
export function bent(mat) {
  mat.onBeforeCompile = bendCompile;
  mat.customProgramCacheKey = () => 'bend1';
  return mat;
}
export const BEND_CHUNK = 'uniform vec2 uBend;\n';
export const BEND_APPLY = `
  mvPosition.x += uBend.x * mvPosition.z * mvPosition.z;
  mvPosition.y -= uBend.y * mvPosition.z * mvPosition.z;
`;

// ---------- vertex coloured, flat shaded geometry building ----------
// part(geo, color, [x,y,z], [rx,ry,rz], [sx,sy,sz]) bakes the transform and a vertex colour,
// merge(parts) returns one non indexed BufferGeometry with position, normal and color.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color();
export function part(geo, color, pos, rot, scl) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  _e.set(...(rot || [0, 0, 0]));
  _q.setFromEuler(_e);
  _p.set(...(pos || [0, 0, 0]));
  if (typeof scl === 'number') _s.set(scl, scl, scl); else _s.set(...(scl || [1, 1, 1]));
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function merge(parts) {
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

// heart shape for extrusion (centered, ~1 unit tall)
export function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.5 * s);
  h.bezierCurveTo(-0.15 * s, -0.36 * s, -0.55 * s, -0.12 * s, -0.55 * s, 0.14 * s);
  h.bezierCurveTo(-0.55 * s, 0.42 * s, -0.22 * s, 0.56 * s, 0, 0.3 * s);
  h.bezierCurveTo(0.22 * s, 0.56 * s, 0.55 * s, 0.42 * s, 0.55 * s, 0.14 * s);
  h.bezierCurveTo(0.55 * s, -0.12 * s, 0.15 * s, -0.36 * s, 0, -0.5 * s);
  return h;
}
export function heartGeo(s = 1, depth = 0.22, seg = 6) {
  const g = new THREE.ExtrudeGeometry(heartShape(s), { depth, bevelEnabled: true, bevelThickness: 0.08 * s, bevelSize: 0.07 * s, bevelSegments: 2, curveSegments: seg });
  g.translate(0, 0, -depth / 2);
  return g;
}
export function starShape(r1 = 0.5, r2 = 0.22, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? r2 : r1;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = opts.aniso || 4;
  return t;
}
export function softDot(size = 64, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(size, size, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)')); g.addColorStop(1, outer);
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
}
