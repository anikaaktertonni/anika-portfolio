// Lavender Rush · every model is built here from low poly primitives, flat shaded with
// vertex colours (one material for most of the world). Original shapes only.
import * as THREE from '../vendor/three.module.min.js';
import { part, merge, heartGeo, starShape, canvasTex } from './util.js';

const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8, ...r) => new THREE.CylinderGeometry(rt, rb, h, s, ...r);
const cone = (r, h, s = 8, ...x) => new THREE.ConeGeometry(r, h, s, ...x);
const tor = (r, t, rs = 6, ts = 12, arc) => new THREE.TorusGeometry(r, t, rs, ts, arc);
const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);

// palette
export const C = {
  cream: '#f1e3cf', cream2: '#fff6e8', pink: '#f2a7c3', pinkDeep: '#e47aa5', blush: '#f7c9dc',
  violet: '#8b5cf6', violet2: '#a78bfa', lav: '#cbb8ef', lilac: '#e7ddf8', ink: '#3a2c4a', gold: '#ffd27a', gold2: '#f5b94a',
  white: '#fffdfa', mint: '#9fdcb4', leaf: '#86c98a', leaf2: '#6fb57c', wood: '#b98a62', wood2: '#9c7050', sky: '#a7c4f2',
  red: '#ef7d8f', teal: '#7fcfc6', grey: '#8f86a8', slate: '#6a6188',
};

// =====================================================================
// the bear (soft low poly, faces +z; the player turns it around)
// =====================================================================
export function bearParts() {
  const torso = merge([
    part(ico(0.5, 1), C.cream, [0, 0.78, 0], 0, [1, 1.05, 0.92]),
    part(ico(0.32, 1), C.cream2, [0, 0.72, 0.3], 0, [1, 1.1, 0.55]),
    part(ico(0.11, 0), C.cream, [0, 0.62, -0.45]), // tail
    // little scarf in Anika's lavender
    part(tor(0.36, 0.09, 5, 12), C.violet2, [0, 1.16, 0], [Math.PI / 2, 0, 0], [1, 1, 0.9]),
    part(box(0.16, 0.3, 0.06), C.violet2, [0.18, 0.98, 0.32], [0.2, 0, 0.25]),
  ]);
  const head = merge([
    part(ico(0.47, 1), C.cream, [0, 0, 0], 0, [1.1, 0.96, 1]),
    part(ico(0.18, 1), C.cream, [-0.34, 0.34, -0.02], 0, [1, 1, 0.75]),
    part(ico(0.18, 1), C.cream, [0.34, 0.34, -0.02], 0, [1, 1, 0.75]),
    part(ico(0.1, 1), C.pink, [-0.34, 0.33, 0.1], 0, [1, 1, 0.45]),
    part(ico(0.1, 1), C.pink, [0.34, 0.33, 0.1], 0, [1, 1, 0.45]),
    part(ico(0.21, 1), C.cream2, [0, -0.11, 0.38], 0, [1.15, 0.8, 0.7]),
    part(ico(0.075, 1), C.ink, [0, -0.04, 0.54], 0, [1.35, 0.9, 0.8]),
    part(ico(0.058, 1), C.ink, [-0.17, 0.07, 0.42]),
    part(ico(0.058, 1), C.ink, [0.17, 0.07, 0.42]),
    part(ico(0.02, 0), C.white, [-0.155, 0.095, 0.475]),
    part(ico(0.02, 0), C.white, [0.185, 0.095, 0.475]),
    part(ico(0.085, 1), C.pink, [-0.31, -0.09, 0.33], 0, [1.3, 0.7, 0.4]),
    part(ico(0.085, 1), C.pink, [0.31, -0.09, 0.33], 0, [1.3, 0.7, 0.4]),
    // a small bow on one ear
    part(ico(0.07, 0), C.pinkDeep, [0.22, 0.42, 0.12], 0, [1.4, 0.8, 0.6]),
  ]);
  const leg = merge([
    part(ico(0.17, 1), C.cream, [0, -0.17, 0], 0, [1, 1.3, 1.1]),
    part(ico(0.08, 0), C.pink, [0, -0.33, 0.1], [0.4, 0, 0], [1.2, 0.7, 0.5]),
  ]);
  const arm = merge([part(ico(0.13, 1), C.cream, [0, -0.19, 0], 0, [1, 1.6, 1])]);
  const wand = merge([
    part(cyl(0.025, 0.03, 0.62, 5), C.gold, [0, 0, 0.31], [Math.PI / 2, 0, 0]),
    part(heartGeo(0.34, 0.12, 4), C.pinkDeep, [0, 0.02, 0.68], [0, 0, 0]),
    part(ico(0.04, 0), C.white, [0.06, 0.08, 0.72]),
  ]);
  return { torso, head, leg, arm, wand };
}

// =====================================================================
// collectibles
// =====================================================================
export function heartModel() {
  return merge([part(heartGeo(0.82, 0.2, 6), C.violet2, [0, 0, 0])]);
}
function mochiParts(body, sprout, leafC) {
  return [
    part(heartGeo(0.9, 0.34, 6), body, [0, 0, 0]),
    part(cyl(0.03, 0.04, 0.22, 4), sprout, [0, 0.36, 0]),
    part(ico(0.1, 0), leafC, [-0.1, 0.48, 0], [0, 0, 0.6], [1.6, 0.6, 0.6]),
    part(ico(0.1, 0), leafC, [0.1, 0.48, 0], [0, 0, -0.6], [1.6, 0.6, 0.6]),
    part(ico(0.045, 0), C.ink, [-0.16, 0.06, 0.25]),
    part(ico(0.045, 0), C.ink, [0.16, 0.06, 0.25]),
    part(ico(0.06, 0), body === C.pink ? C.pinkDeep : '#f39a4a', [-0.27, -0.04, 0.22], 0, [1.2, 0.6, 0.4]),
    part(ico(0.06, 0), body === C.pink ? C.pinkDeep : '#f39a4a', [0.27, -0.04, 0.22], 0, [1.2, 0.6, 0.4]),
  ];
}
export const mochiModel = () => merge(mochiParts(C.pink, C.leaf2, C.leaf));
export const goldenModel = () => merge(mochiParts('#ffd45c', '#e0a83a', '#f6c445'));

export function extraModel(kind) {
  switch (kind) {
    case 'scroll': return merge([
      part(cyl(0.2, 0.2, 0.9, 8), C.cream2, [0, 0, 0], [0, 0, Math.PI / 2]),
      part(cyl(0.23, 0.23, 0.08, 8), C.wood, [0.48, 0, 0], [0, 0, Math.PI / 2]),
      part(cyl(0.23, 0.23, 0.08, 8), C.wood, [-0.48, 0, 0], [0, 0, Math.PI / 2]),
      part(cyl(0.215, 0.215, 0.12, 8), C.violet, [0, 0, 0], [0, 0, Math.PI / 2]),
      part(cyl(0.12, 0.12, 0.05, 8), C.gold, [0, 0, 0.21], [Math.PI / 2, 0, 0]),
      part(box(0.06, 0.26, 0.02), C.pinkDeep, [0.05, -0.2, 0.2], [0, 0, 0.3]),
      part(box(0.06, 0.26, 0.02), C.pinkDeep, [-0.05, -0.2, 0.2], [0, 0, -0.3]),
    ]);
    case 'mic': return merge([
      part(cyl(0.07, 0.04, 0.6, 6), C.slate, [0, -0.25, 0]),
      part(cyl(0.1, 0.1, 0.08, 8), C.gold, [0, 0.07, 0]),
      part(ico(0.2, 1), '#d9d3ea', [0, 0.25, 0]),
      part(tor(0.2, 0.02, 4, 12), C.gold, [0, 0.25, 0], [Math.PI / 2, 0, 0]),
    ]);
    case 'coffee': return merge([
      part(cyl(0.24, 0.17, 0.56, 8), C.cream2, [0, 0, 0]),
      part(cyl(0.25, 0.23, 0.2, 8), C.pink, [0, 0, 0]),
      part(cyl(0.26, 0.26, 0.07, 8), C.lav, [0, 0.31, 0]),
      part(cyl(0.16, 0.22, 0.06, 8), C.lav, [0, 0.37, 0]),
      part(heartGeo(0.12, 0.03, 3), C.pinkDeep, [0, 0.02, 0.24]),
    ]);
    case 'pen': return merge([
      part(box(0.62, 0.8, 0.12), C.lav, [0, 0, 0]),
      part(box(0.56, 0.74, 0.12), C.cream2, [0.04, 0, 0.02]),
      part(box(0.08, 0.8, 0.13), C.violet, [-0.29, 0, 0.01]),
      part(cyl(0.045, 0.045, 0.82, 6), C.pinkDeep, [0.12, 0.02, 0.16], [0, 0, -0.6]),
      part(cone(0.045, 0.12, 6), C.ink, [0.38, -0.33, 0.16], [0, 0, Math.PI - 0.6]),
    ]);
    case 'polaroid': return merge([
      part(box(0.72, 0.86, 0.05), C.white, [0, 0, 0]),
      part(box(0.6, 0.56, 0.03), '#b79be8', [0, 0.08, 0.03]),
      part(box(0.6, 0.2, 0.03), '#f6a6c1', [0, -0.12, 0.035]),
      part(ico(0.07, 0), '#ffe0a0', [0.16, 0.22, 0.05]),
      part(heartGeo(0.12, 0.02, 3), C.pinkDeep, [-0.22, -0.32, 0.04]),
    ]);
    case 'megaphone': return merge([
      part(cyl(0.34, 0.1, 0.7, 8, 1), C.pinkDeep, [0, 0, 0], [0, 0, -Math.PI / 2]),
      part(tor(0.34, 0.04, 4, 10), C.white, [0.35, 0, 0], [0, Math.PI / 2, 0]),
      part(box(0.1, 0.3, 0.1), C.slate, [-0.12, -0.2, 0]),
      part(cyl(0.1, 0.1, 0.14, 6), C.slate, [-0.42, 0, 0], [0, 0, Math.PI / 2]),
    ]);
  }
  return merge([part(ico(0.3), C.gold)]);
}

export function powerModel(kind) {
  switch (kind) {
    case 'shield': return merge([
      part(cyl(0.42, 0.42, 0.1, 12), C.gold, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(cyl(0.34, 0.34, 0.12, 12), '#7fb3e8', [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(new THREE.ExtrudeGeometry(starShape(0.22, 0.1), { depth: 0.06, bevelEnabled: false }), C.white, [0, 0, 0.05]),
      part(box(0.14, 0.42, 0.04), C.pinkDeep, [-0.14, -0.5, 0], [0, 0, 0.25]),
      part(box(0.14, 0.42, 0.04), C.pinkDeep, [0.14, -0.5, 0], [0, 0, -0.25]),
    ]);
    case 'magnet': return merge([
      part(box(0.56, 0.92, 0.1), C.ink, [0, 0, 0]),
      part(box(0.48, 0.78, 0.04), '#ffd9e8', [0, 0.02, 0.06]),
      part(heartGeo(0.3, 0.06, 4), C.pinkDeep, [0, 0.08, 0.1]),
      part(cone(0.07, 0.14, 4), C.violet, [0, -0.22, 0.1]),
      part(box(0.04, 0.14, 0.04), C.violet, [0, -0.32, 0.1]),
    ]);
    case 'x2': return merge([
      part(new THREE.ExtrudeGeometry(starShape(0.55, 0.25), { depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 }), C.gold, [0, 0, -0.09]),
      part(ico(0.05, 0), C.ink, [-0.1, 0.04, 0.16]), part(ico(0.05, 0), C.ink, [0.1, 0.04, 0.16]),
      part(ico(0.06, 0), '#f39a4a', [-0.2, -0.06, 0.15], 0, [1.2, 0.6, 0.4]), part(ico(0.06, 0), '#f39a4a', [0.2, -0.06, 0.15], 0, [1.2, 0.6, 0.4]),
    ]);
    case 'boost': return merge([
      part(cyl(0.3, 0.27, 0.56, 10), '#fff2f6', [0, 0, 0]),
      part(cyl(0.26, 0.26, 0.04, 10), '#8a5a3c', [0, 0.27, 0]),
      part(tor(0.15, 0.05, 4, 8), '#fff2f6', [0.31, 0, 0], [0, 0, 0]),
      part(heartGeo(0.18, 0.04, 3), C.pinkDeep, [0, 0, 0.29]),
      part(ico(0.07, 0), C.white, [-0.08, 0.46, 0]), part(ico(0.06, 0), C.white, [0.06, 0.6, 0]), part(ico(0.05, 0), C.white, [-0.03, 0.74, 0]),
    ]);
  }
  return merge([part(ico(0.3), C.gold)]);
}

// =====================================================================
// obstacles
// =====================================================================
function textTex(lines, o = {}) {
  const w = o.w || 512, h = o.h || 256;
  return canvasTex(w, h, (x) => {
    if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, w, h); }
    if (o.draw) o.draw(x, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((ln, i) => {
      x.font = ln.font || `700 ${ln.size || 64}px Inter, system-ui, sans-serif`;
      if (ln.stroke) { x.lineWidth = ln.stroke; x.strokeStyle = ln.strokeColor || 'rgba(0,0,0,.35)'; x.strokeText(ln.t, w / 2, ln.y * h); }
      x.fillStyle = ln.color || '#fff';
      x.fillText(ln.t, w / 2, ln.y * h);
    });
  });
}

function bricks(x, w, h, base, mortar, rows = 8) {
  x.fillStyle = mortar; x.fillRect(0, 0, w, h);
  const bh = h / rows, bw = w / 4;
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < 5; c++) {
      const ox = (r % 2) * bw / 2;
      const l = 40 + ((r * 7 + c * 13) % 5) * 4;
      x.fillStyle = shade(base, (l - 48) / 100);
      x.beginPath();
      const bx = c * bw + ox + 4, by = r * bh + 4, ww = bw - 8, hh = bh - 8;
      x.roundRect ? x.roundRect(bx, by, ww, hh, 6) : x.rect(bx, by, ww, hh);
      x.fill();
    }
  }
}
function shade(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt > 0) c.lerp(new THREE.Color('#ffffff'), amt); else c.lerp(new THREE.Color('#000000'), -amt);
  return '#' + c.getHexString();
}

export const WALL_W = 2.1, WALL_H = 4.3, WALL_D = 0.7;
export function wallMaterials() {
  const font = (s) => `700 ${s}px Fraunces, Georgia, serif`;
  const make = (base, mortar, lines, extra) => {
    const tex = textTex(lines, { w: 512, h: 880, draw: (x, w, h) => { bricks(x, w, h, base, mortar, 11); if (extra) extra(x, w, h); } });
    const side = new THREE.MeshLambertMaterial({ color: base });
    return [side, side, side, side, new THREE.MeshLambertMaterial({ map: tex }), side];
  };
  const panel = (x, w, h, y0, y1, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(36, y0 * h, w - 72, (y1 - y0) * h, 26); x.fill(); };
  return {
    block: make('#a99cc6', '#7d6f9e', [
      { t: "WRITER'S", y: 0.4, font: font(86), color: '#3a2c4a' },
      { t: 'BLOCK', y: 0.52, font: font(110), color: '#3a2c4a' },
      { t: '. . . blank page . . .', y: 0.64, font: 'italic 500 36px Fraunces, Georgia, serif', color: '#3a2c4a' },
    ], (x, w, h) => panel(x, w, h, 0.32, 0.7, 'rgba(255,250,243,.88)')),
    reply: make('#8fb0d8', '#607fae', [
      { t: 'NO', y: 0.39, font: font(110), color: '#24324f' },
      { t: 'REPLY', y: 0.51, font: font(110), color: '#24324f' },
      { t: 'seen 2 days ago', y: 0.63, font: '600 38px Inter, system-ui, sans-serif', color: '#5a6a8a' },
    ], (x, w, h) => panel(x, w, h, 0.31, 0.69, 'rgba(255,255,255,.88)')),
    deadline: make('#ee8ea3', '#c0607a', [
      { t: 'DEAD', y: 0.39, font: font(116), color: '#5a1830' },
      { t: 'LINE', y: 0.51, font: font(116), color: '#5a1830' },
      { t: 'due: 5 minutes ago', y: 0.63, font: '600 36px Inter, system-ui, sans-serif', color: '#8a3050' },
    ], (x, w, h) => panel(x, w, h, 0.31, 0.69, 'rgba(255,246,240,.9)')),
  };
}

export function obstacleModel(kind) {
  switch (kind) {
    case 'files': { // stack of folders, jump over (h ~1.05)
      const cols = ['#f4d79b', '#cbb8ef', '#f7b8cf', '#f4d79b'];
      const ps = [];
      for (let i = 0; i < 4; i++) {
        const y = 0.13 + i * 0.25, r = (i % 2 ? 0.08 : -0.06);
        ps.push(part(box(1.7, 0.22, 1.1), cols[i], [((i * 37) % 5 - 2) * 0.04, y, 0], [0, r, 0]));
        ps.push(part(box(1.6, 0.06, 1.04), C.white, [((i * 37) % 5 - 2) * 0.04 + 0.03, y + 0.1, 0.02], [0, r, 0]));
        ps.push(part(box(0.4, 0.06, 0.06), cols[(i + 1) % 4], [-0.4, y + 0.08, 0.56], [0, r, 0]));
      }
      return merge(ps);
    }
    case 'email': { // pile of unread envelopes with a red badge
      const ps = [];
      const spots = [[-0.5, 0.12, 0.1, 0.2], [0.4, 0.12, -0.15, -0.3], [0, 0.12, 0.3, 0.6], [-0.2, 0.34, -0.1, -0.5], [0.3, 0.34, 0.15, 0.25], [0, 0.56, 0, 0.1], [-0.55, 0.3, -0.35, 0.9]];
      for (const [x, y, z, r] of spots) {
        ps.push(part(box(0.9, 0.2, 0.62), C.white, [x, y, z], [0.1 * r, r, 0.12 * r]));
        ps.push(part(cone(0.32, 0.22, 3), '#f3a3bf', [x, y + 0.1, z], [Math.PI / 2, r + Math.PI, 0], [1.3, 1, 0.25]));
      }
      ps.push(part(ico(0.22, 1), '#ef5a76', [0.32, 0.85, 0.2]));
      ps.push(part(box(0.2, 0.06, 0.02), C.white, [0.32, 0.86, 0.42]));
      return merge(ps);
    }
    case 'phone': return merge([ // retro ringing phone
      part(box(0.9, 0.42, 0.72), '#f59fbd', [0, 0.21, 0], [0.15, 0, 0]),
      part(box(0.84, 0.12, 0.6), '#f7b8cf', [0, 0.44, 0.02], [0.15, 0, 0]),
      part(cyl(0.18, 0.18, 0.06, 10), C.white, [0, 0.46, 0.12], [0.15, 0, 0]),
      part(cyl(0.09, 0.09, 1.0, 6), '#e2789e', [0, 0.62, -0.08], [0, 0, Math.PI / 2]),
      part(ico(0.16, 1), '#e2789e', [-0.5, 0.62, -0.08], 0, [1, 0.8, 1]),
      part(ico(0.16, 1), '#e2789e', [0.5, 0.62, -0.08], 0, [1, 0.8, 1]),
    ]);
    case 'puddle': return merge([
      part(cyl(0.95, 0.95, 0.04, 12), '#a8b8f0', [0, 0.03, 0], 0, [1, 1, 0.75]),
      part(cyl(0.7, 0.7, 0.05, 10), '#c9d4ff', [0.1, 0.04, 0.05], 0, [1, 1, 0.7]),
      part(tor(0.4, 0.025, 3, 14), C.white, [-0.15, 0.07, 0], [Math.PI / 2, 0, 0]),
    ]);
    case 'algo': { // "algorithm" barrier to jump over
      return merge([
        part(box(0.14, 1.35, 0.14), C.slate, [-0.95, 0.67, 0]),
        part(box(0.14, 1.35, 0.14), C.slate, [0.95, 0.67, 0]),
        part(box(2.0, 0.08, 0.1), C.gold, [0, 1.36, 0]),
      ]);
    }
    case 'banner1': case 'banner3': { // slide under: poles + crossbar (the banner cloth is a textured plane)
      const w = kind === 'banner1' ? 2.1 : 6.6;
      return merge([
        part(cyl(0.06, 0.07, 2.6, 6), C.wood2, [-w / 2, 1.3, 0]),
        part(cyl(0.06, 0.07, 2.6, 6), C.wood2, [w / 2, 1.3, 0]),
        part(cyl(0.035, 0.035, w + 0.2, 5), C.gold, [0, 2.45, 0], [0, 0, Math.PI / 2]),
        part(ico(0.1, 0), C.gold, [-w / 2, 2.62, 0]), part(ico(0.1, 0), C.gold, [w / 2, 2.62, 0]),
      ]);
    }
    case 'spam': { // grumpy floating cloud, slide under or pop it
      const ps = [];
      const puffs = [[0, 0, 0, 0.55], [-0.5, -0.08, 0, 0.42], [0.5, -0.05, 0, 0.44], [-0.25, 0.25, -0.05, 0.4], [0.28, 0.25, 0, 0.38], [0, -0.2, 0.1, 0.42]];
      for (const [x, y, z, r] of puffs) ps.push(part(ico(r, 1), '#8a7fa6', [x, y, z]));
      ps.push(part(ico(0.07, 0), C.white, [-0.18, 0.02, 0.5])); ps.push(part(ico(0.07, 0), C.white, [0.18, 0.02, 0.5]));
      ps.push(part(ico(0.04, 0), C.ink, [-0.17, 0.0, 0.56])); ps.push(part(ico(0.04, 0), C.ink, [0.17, 0.0, 0.56]));
      ps.push(part(box(0.16, 0.03, 0.03), C.ink, [-0.18, 0.12, 0.54], [0, 0, -0.5]));
      ps.push(part(box(0.16, 0.03, 0.03), C.ink, [0.18, 0.12, 0.54], [0, 0, 0.5]));
      ps.push(part(box(0.2, 0.03, 0.03), C.ink, [0, -0.14, 0.55]));
      ps.push(part(cone(0.08, 0.4, 3), C.gold, [0.1, -0.6, 0.1], [0, 0, 0.4]));
      ps.push(part(cone(0.08, 0.32, 3), C.gold, [0.0, -0.85, 0.1], [Math.PI, 0, -0.4]));
      return merge(ps);
    }
  }
  return merge([part(box(1, 1, 1), C.grey)]);
}

export function bannerTexture(text, bg, fg) {
  return canvasTex(512, 160, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.25)';
    for (let i = 0; i < w; i += 40) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 20, h - 16); x.lineTo(i + 40, h); x.fill(); }
    x.font = '700 70px Fraunces, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = fg; x.fillText(text, w / 2, h / 2 - 6);
  });
}
export function algoTexture() {
  return canvasTex(512, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#7a58c2'); g.addColorStop(0.5, '#b07cf0'); g.addColorStop(1, '#7a58c2');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3;
    for (let i = -h; i < w; i += 36) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); }
    x.fillStyle = '#fff'; x.font = '800 54px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('# ALGORITHM #', w / 2, h / 2 + 2);
  });
}

// =====================================================================
// scenery props: each returns { lit, glow } geometries (glow parts are unlit, they shine at dusk)
// =====================================================================
const P = (lit, glow) => ({ lit: merge(lit), glow: glow && glow.length ? merge(glow) : null });

function building(w, h, d, body, roof, winC, seed) {
  const lit = [part(box(w, h, d), body, [0, h / 2, 0]), part(box(w + 0.3, 0.3, d + 0.3), roof, [0, h + 0.15, 0])];
  const glow = [];
  const cols = Math.max(2, Math.floor(w / 1.1)), rows = Math.max(2, Math.floor(h / 1.4));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (((r * 31 + c * 17 + seed) % 7) < 3) continue;
    const x = -w / 2 + (c + 0.5) * (w / cols), y = 1 + r * ((h - 1.4) / rows) + 0.4;
    glow.push(part(box(0.5, 0.62, 0.05), ((r + c + seed) % 3) ? winC : '#ffe9b8', [x, y, d / 2 + 0.03]));
  }
  // water tank / AC boxes
  lit.push(part(box(0.8, 0.6, 0.8), roof, [w * 0.25, h + 0.6, 0]));
  return { lit, glow };
}

export function propModel(id) {
  switch (id) {
    // ---------------- Dhaka dusk ----------------
    case 'rickshaw': return P([
      part(tor(0.55, 0.06, 4, 12), C.ink, [0.6, 0.6, -0.6], [0, Math.PI / 2, 0]),
      part(tor(0.55, 0.06, 4, 12), C.ink, [0.6, 0.6, 0.6], [0, Math.PI / 2, 0]),
      part(tor(0.45, 0.05, 4, 10), C.ink, [-1.4, 0.5, 0], [0, Math.PI / 2, 0]),
      part(box(1.2, 0.5, 1.2), '#4fb7a5', [0.5, 1.15, 0]),
      part(box(1.0, 0.12, 1.1), '#f04f7a', [0.55, 1.45, 0]),
      part(cyl(0.8, 0.8, 1.2, 8, 1, false, 0, Math.PI), '#f7c64f', [0.45, 2.0, 0], [Math.PI / 2, 0, Math.PI / 2], [1, 1, 0.9]),
      part(box(1.8, 0.08, 0.1), C.slate, [-0.5, 0.9, 0]),
      part(box(0.1, 0.9, 0.1), C.slate, [-1.4, 0.95, 0]),
      part(box(0.5, 0.06, 0.3), '#f04f7a', [-1.3, 1.4, 0]),
      part(heartGeo(0.3, 0.05, 3), '#ff8fb5', [1.12, 1.2, 0], [0, Math.PI / 2, 0]),
    ]);
    case 'bus': {
      const lit = [
        part(box(2.6, 2.4, 6.4), '#e85a5a', [0, 1.6, 0]),
        part(box(2.62, 0.5, 6.42), '#3fa36b', [0, 0.65, 0]),
        part(box(2.62, 0.18, 6.42), '#ffe28a', [0, 1.95, 0]),
        part(cyl(0.45, 0.45, 2.7, 10), C.ink, [0, 0.45, 2.0], [0, 0, Math.PI / 2]),
        part(cyl(0.45, 0.45, 2.7, 10), C.ink, [0, 0.45, -2.0], [0, 0, Math.PI / 2]),
        part(box(2.4, 0.15, 6.2), '#c94848', [0, 2.85, 0]),
      ];
      const glow = [];
      for (let i = 0; i < 5; i++) { glow.push(part(box(0.05, 0.7, 0.9), '#fff0c8', [1.32, 2.3, -2.4 + i * 1.2])); glow.push(part(box(0.05, 0.7, 0.9), '#fff0c8', [-1.32, 2.3, -2.4 + i * 1.2])); }
      glow.push(part(box(2.0, 0.8, 0.05), '#fff0c8', [0, 2.2, 3.22]));
      return P(lit, glow);
    }
    case 'teaStall': return P([
      part(box(2.2, 1.1, 1.4), C.wood, [0, 0.55, 0]),
      part(box(2.3, 0.1, 1.5), C.wood2, [0, 1.12, 0]),
      part(box(0.1, 1.5, 0.1), C.wood2, [-1.05, 1.85, 0.65]), part(box(0.1, 1.5, 0.1), C.wood2, [1.05, 1.85, 0.65]),
      part(box(0.1, 1.5, 0.1), C.wood2, [-1.05, 1.85, -0.65]), part(box(0.1, 1.5, 0.1), C.wood2, [1.05, 1.85, -0.65]),
      part(box(2.6, 0.12, 1.9), '#f27aa0', [0, 2.62, 0.1], [0.12, 0, 0]),
      part(box(2.6, 0.12, 0.5), '#ffffff', [0, 2.55, 1.0], [0.5, 0, 0]),
      part(cyl(0.22, 0.28, 0.4, 8), '#c0c6d8', [-0.5, 1.37, 0]),
      part(tor(0.12, 0.03, 3, 8, Math.PI), '#c0c6d8', [-0.5, 1.6, 0]),
      part(cyl(0.08, 0.06, 0.14, 6), C.white, [0.3, 1.24, 0.3]), part(cyl(0.08, 0.06, 0.14, 6), C.white, [0.55, 1.24, 0.2]),
      part(box(0.9, 0.5, 0.4), C.wood2, [1.6, 0.25, 0.6]),
    ], [part(ico(0.13, 0), '#ffd58a', [0, 2.3, 0.4])]);
    case 'building': { const b = building(4.6, 7.5, 4, '#c78fb3', '#9a6a8f', '#ffd9a0', 1); return P(b.lit, b.glow); }
    case 'building2': { const b = building(3.6, 10.5, 3.6, '#9a87c7', '#6f5e9e', '#ffe4b0', 3); b.lit.push(part(box(3.8, 0.12, 0.8), '#f27aa0', [0, 3.2, 2.1])); return P(b.lit, b.glow); }
    case 'lamp': return P([
      part(cyl(0.07, 0.1, 4.2, 6), C.slate, [0, 2.1, 0]),
      part(box(1.1, 0.08, 0.08), C.slate, [0.5, 4.1, 0]),
      part(cone(0.3, 0.3, 6), C.slate, [1.0, 4.0, 0]),
    ], [part(ico(0.2, 1), '#ffe2a6', [1.0, 3.82, 0])]);
    case 'pole': return P([
      part(cyl(0.09, 0.12, 6, 6), C.wood2, [0, 3, 0]),
      part(box(1.8, 0.1, 0.1), C.wood2, [0, 5.4, 0]),
      part(cyl(0.012, 0.012, 9, 3), C.ink, [0.8, 5.2, 0], [Math.PI / 2, 0, 0]),
      part(cyl(0.012, 0.012, 9, 3), C.ink, [-0.8, 5.2, 0], [Math.PI / 2, 0, 0]),
    ]);

    // ---------------- campus ----------------
    case 'hall': {
      const lit = [
        part(box(8, 4.4, 4), '#efe0cf', [0, 2.2, 0]),
        part(cone(5.0, 1.6, 4), '#c98f86', [0, 5.2, 0], [0, Math.PI / 4, 0], [1.15, 1, 0.6]),
        part(box(8.4, 0.3, 4.4), '#d9c4b0', [0, 4.45, 0]),
        part(box(8.6, 0.35, 1.4), '#d9c4b0', [0, 0.17, 2.5]),
        part(box(8.4, 0.35, 1.0), '#d9c4b0', [0, 0.52, 2.3]),
      ];
      for (let i = 0; i < 6; i++) lit.push(part(cyl(0.22, 0.25, 3.8, 8), C.white, [-3.3 + i * 1.32, 2.6, 2.3]));
      const glow = [];
      for (let i = 0; i < 5; i++) glow.push(part(box(0.7, 1.1, 0.05), '#ffe4ad', [-2.65 + i * 1.32, 2.5, 2.02]));
      return P(lit, glow);
    }
    case 'blossom': return P([
      part(cyl(0.16, 0.24, 2.4, 6), C.wood2, [0, 1.2, 0]),
      part(ico(1.3, 1), '#f7b8d2', [0, 3.2, 0]),
      part(ico(0.9, 1), '#fbcfe0', [0.8, 2.7, 0.3]),
      part(ico(0.85, 1), '#f3a3c4', [-0.75, 2.9, -0.2]),
      part(ico(0.7, 1), '#fbd9e7', [0.1, 4.0, 0.2]),
    ]);
    case 'tree': return P([
      part(cyl(0.16, 0.22, 2, 6), C.wood2, [0, 1, 0]),
      part(ico(1.2, 1), '#9fcf98', [0, 2.8, 0]),
      part(ico(0.8, 1), '#b5dca8', [0.6, 3.4, 0.3]),
      part(ico(0.75, 1), '#8ac08a', [-0.6, 2.4, 0.4]),
    ]);
    case 'bench': return P([
      part(box(1.8, 0.1, 0.5), C.wood, [0, 0.55, 0]),
      part(box(1.8, 0.45, 0.08), C.wood, [0, 0.9, -0.24]),
      part(box(0.08, 0.55, 0.45), C.slate, [-0.8, 0.28, 0]), part(box(0.08, 0.55, 0.45), C.slate, [0.8, 0.28, 0]),
      part(heartGeo(0.25, 0.04, 3), C.pinkDeep, [0, 0.9, -0.18]),
    ]);
    case 'tower': {
      const lit = [
        part(box(2.2, 9, 2.2), '#e3cdb8', [0, 4.5, 0]),
        part(box(2.6, 0.4, 2.6), '#c98f86', [0, 9.2, 0]),
        part(cone(1.8, 2.4, 4), '#c98f86', [0, 10.6, 0], [0, Math.PI / 4, 0]),
        part(cyl(0.75, 0.75, 0.1, 16), C.white, [0, 7.4, 1.12], [Math.PI / 2, 0, 0]),
        part(box(0.06, 0.6, 0.06), C.ink, [0, 7.6, 1.2]), part(box(0.45, 0.06, 0.06), C.ink, [0.18, 7.4, 1.2]),
      ];
      return P(lit, [part(box(0.6, 0.9, 0.05), '#ffe4ad', [0, 3, 1.12]), part(box(0.6, 0.9, 0.05), '#ffe4ad', [0, 5, 1.12])]);
    }
    case 'bookSign': return P([
      part(box(0.1, 1.6, 0.1), C.wood2, [0, 0.8, 0]),
      part(box(1.4, 0.8, 0.12), '#7a58c2', [0, 1.7, 0]),
      part(box(1.2, 0.08, 0.13), C.cream2, [0, 1.85, 0.01]), part(box(0.9, 0.08, 0.13), C.cream2, [0, 1.65, 0.01]),
    ]);

    // ---------------- desk world ----------------
    case 'books': {
      const cols = ['#a78bfa', '#f7a8c8', '#9fdcb4', '#ffd27a', '#7fb3e8', '#f39a8a'];
      const ps = [];
      let y = 0;
      for (let i = 0; i < 5; i++) {
        const h = 0.5 + ((i * 7) % 3) * 0.15;
        ps.push(part(box(2.6 - i * 0.12, h, 1.8), cols[i % cols.length], [((i * 13) % 3 - 1) * 0.12, y + h / 2, 0], [0, ((i * 5) % 3 - 1) * 0.12, 0]));
        ps.push(part(box(2.5 - i * 0.12, h - 0.1, 1.72), C.cream2, [((i * 13) % 3 - 1) * 0.12 + 0.07, y + h / 2, 0.02], [0, ((i * 5) % 3 - 1) * 0.12, 0]));
        y += h;
      }
      return P(ps);
    }
    case 'shelfBooks': {
      const cols = ['#a78bfa', '#f7a8c8', '#9fdcb4', '#ffd27a', '#7fb3e8', '#cbb8ef', '#f39a8a'];
      const ps = [];
      let x = -1.6;
      for (let i = 0; i < 7; i++) {
        const w = 0.35 + (i % 3) * 0.08, h = 2.6 + ((i * 5) % 4) * 0.35;
        ps.push(part(box(w, h, 1.6), cols[i], [x + w / 2, h / 2, 0], [0, 0, i === 6 ? -0.25 : 0]));
        ps.push(part(box(w + 0.01, 0.12, 1.61), C.gold, [x + w / 2, h * 0.75, 0], [0, 0, i === 6 ? -0.25 : 0]));
        x += w + 0.04;
      }
      return P(ps);
    }
    case 'mug': return P([
      part(cyl(0.9, 0.82, 1.8, 12), '#fff2f6', [0, 0.9, 0]),
      part(cyl(0.82, 0.82, 0.05, 12), '#8a5a3c', [0, 1.72, 0]),
      part(tor(0.5, 0.14, 5, 10), '#fff2f6', [0.95, 0.95, 0]),
      part(heartGeo(0.7, 0.08, 4), '#f2a7c3', [0, 1.0, 0.86]),
      part(cyl(1.3, 1.3, 0.06, 12), '#e7ddf8', [0, 0.03, 0]),
    ]);
    case 'polaroidStand': return P([
      part(box(1.8, 2.1, 0.08), C.white, [0, 1.3, 0], [-0.15, 0, 0]),
      part(box(1.5, 1.4, 0.05), '#c4a8f0', [0, 1.5, 0.05], [-0.15, 0, 0]),
      part(box(1.5, 0.5, 0.05), '#f6a6c1', [0, 1.0, 0.1], [-0.15, 0, 0]),
      part(ico(0.18, 0), '#ffe0a0', [0.4, 1.8, 0.1]),
      part(box(0.3, 0.12, 0.3), '#f27aa0', [0, 2.3, 0.05], [-0.15, 0, 0.3]),
    ]);
    case 'pencils': return P([
      part(cyl(0.55, 0.5, 1.4, 10), '#cbb8ef', [0, 0.7, 0]),
      part(cyl(0.08, 0.08, 2.6, 6), '#ffd27a', [-0.2, 1.6, 0], [0, 0, 0.15]),
      part(cone(0.08, 0.25, 6), C.cream2, [-0.4, 2.95, 0], [0, 0, 0.15]),
      part(cyl(0.08, 0.08, 2.4, 6), '#f7a8c8', [0.2, 1.5, 0.1], [0.1, 0, -0.12]),
      part(cyl(0.09, 0.09, 2.2, 6), '#7fb3e8', [0, 1.5, -0.2], [-0.12, 0, 0]),
    ]);
    case 'deskLamp': return P([
      part(cyl(0.8, 0.9, 0.2, 10), '#7a58c2', [0, 0.1, 0]),
      part(cyl(0.08, 0.08, 3, 6), '#7a58c2', [0.3, 1.6, 0], [0, 0, -0.2]),
      part(cyl(0.08, 0.08, 2, 6), '#7a58c2', [-0.2, 3.5, 0], [0, 0, 1.0]),
      part(cone(0.7, 0.9, 10, 1), '#a78bfa', [-1.1, 3.9, 0], [0, 0, 2.3]),
    ], [part(ico(0.3, 1), '#fff0c0', [-1.25, 3.55, 0])]);
    case 'plant': return P([
      part(cyl(0.6, 0.45, 0.9, 8), '#f39a8a', [0, 0.45, 0]),
      part(ico(0.4, 0), C.leaf, [0.25, 1.2, 0], [0, 0, -0.5], [0.6, 1.6, 0.4]),
      part(ico(0.4, 0), C.leaf2, [-0.25, 1.25, 0.1], [0, 0, 0.5], [0.6, 1.7, 0.4]),
      part(ico(0.38, 0), C.leaf, [0, 1.45, -0.15], [0.3, 0, 0], [0.5, 1.8, 0.4]),
    ]);
    case 'fairy': { // fairy light string on two posts
      const lit = [part(cyl(0.05, 0.05, 3.2, 5), C.wood2, [-3, 1.6, 0]), part(cyl(0.05, 0.05, 3.2, 5), C.wood2, [3, 1.6, 0])];
      const glow = [];
      const cols = ['#fff0b8', '#ffc4dc', '#d8c4ff'];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, x = -3 + t * 6, y = 3.1 - Math.sin(t * Math.PI) * 0.9;
        glow.push(part(ico(0.11, 0), cols[i % 3], [x, y - 0.12, 0]));
        if (i < 12) lit.push(part(cyl(0.015, 0.015, 0.55, 3), C.ink, [x + 0.25, y + (3.1 - Math.sin((t + 1 / 12) * Math.PI) * 0.9 - y) / 2, 0], [0, 0, Math.PI / 2 + Math.atan2((3.1 - Math.sin((t + 1 / 12) * Math.PI) * 0.9) - y, 0.5)]));
      }
      return P(lit, glow);
    }

    // ---------------- beach ----------------
    case 'palm': {
      const ps = [];
      for (let i = 0; i < 6; i++) ps.push(part(cyl(0.17 - i * 0.01, 0.19 - i * 0.01, 0.8, 6), i % 2 ? '#b98a62' : '#a87a55', [i * 0.12, 0.4 + i * 0.78, 0], [0, 0, -0.1]));
      const top = [0.75, 4.8, 0];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ps.push(part(box(2.2, 0.06, 0.5), i % 2 ? '#7cc08a' : '#90cf96', [top[0] + Math.cos(a) * 1.0, top[1] - 0.25, Math.sin(a) * 1.0], [0, -a, -0.45]));
      }
      ps.push(part(ico(0.18, 0), '#8a5a3c', [0.7, 4.5, 0.2]), part(ico(0.18, 0), '#8a5a3c', [0.9, 4.45, -0.15]));
      return P(ps);
    }
    case 'umbrella': return P([
      part(cyl(0.05, 0.05, 2.6, 5), C.white, [0, 1.3, 0], [0, 0, 0.12]),
      part(cone(1.5, 0.6, 8), '#f7a8c8', [0.15, 2.6, 0]),
      part(cone(1.52, 0.58, 8, 1, true, 0, Math.PI / 4), C.white, [0.15, 2.6, 0]),
      part(cone(1.52, 0.58, 8, 1, true, Math.PI, Math.PI / 4), C.white, [0.15, 2.6, 0]),
      part(box(0.8, 0.08, 1.8), '#cbb8ef', [1.0, 0.35, 0.4], [0, 0.3, 0]),
      part(box(0.8, 0.08, 0.7), '#cbb8ef', [1.25, 0.65, -0.35], [0.9, 0.3, 0]),
    ]);
    case 'sandcastle': return P([
      part(box(1.6, 0.6, 1.6), '#e9c38f', [0, 0.3, 0]),
      part(cyl(0.3, 0.35, 0.9, 6), '#e9c38f', [-0.6, 0.75, -0.6]), part(cyl(0.3, 0.35, 0.9, 6), '#e9c38f', [0.6, 0.75, -0.6]),
      part(cyl(0.3, 0.35, 0.9, 6), '#e9c38f', [-0.6, 0.75, 0.6]), part(cyl(0.3, 0.35, 0.9, 6), '#e9c38f', [0.6, 0.75, 0.6]),
      part(cyl(0.45, 0.5, 1.2, 6), '#efcd9d', [0, 1.1, 0]),
      part(cone(0.32, 0.4, 6), '#e3b57d', [0, 1.9, 0]),
      part(box(0.02, 0.5, 0.02), C.ink, [0, 2.2, 0]), part(box(0.3, 0.18, 0.02), '#f27aa0', [0.15, 2.35, 0]),
    ]);
    case 'hut': return P([
      part(box(0.12, 2.4, 0.12), C.wood2, [-0.8, 1.2, -0.8]), part(box(0.12, 2.4, 0.12), C.wood2, [0.8, 1.2, -0.8]),
      part(box(0.12, 2.4, 0.12), C.wood2, [-0.8, 1.2, 0.8]), part(box(0.12, 2.4, 0.12), C.wood2, [0.8, 1.2, 0.8]),
      part(box(2.0, 1.4, 2.0), '#f6f0ff', [0, 3.0, 0]),
      part(box(2.02, 0.3, 2.02), '#f27aa0', [0, 3.2, 0]),
      part(cone(1.7, 1.0, 4), '#7a58c2', [0, 4.2, 0], [0, Math.PI / 4, 0]),
      part(box(0.9, 0.08, 0.6), C.wood, [0, 2.3, 1.3]),
    ], [part(box(1.2, 0.6, 0.04), '#ffe9b8', [0, 3.0, 1.02])]);
    case 'buoy': return P([
      part(cyl(0.45, 0.55, 0.6, 8), '#f27aa0', [0, 0.1, 0]),
      part(cyl(0.46, 0.46, 0.18, 8), C.white, [0, 0.25, 0]),
      part(cone(0.3, 0.8, 6), '#f27aa0', [0, 0.8, 0]),
    ], [part(ico(0.12, 0), '#fff0b8', [0, 1.25, 0])]);
    case 'boat': return P([
      part(box(1.2, 0.5, 3.4), C.white, [0, 0.2, 0]),
      part(cone(0.6, 1.0, 4), C.white, [0, 0.2, 2.1], [Math.PI / 2, Math.PI / 4, 0], [1, 1, 0.5]),
      part(cyl(0.05, 0.05, 4, 5), C.wood2, [0, 2.4, 0]),
      part(new THREE.ShapeGeometry(sailShape()), '#fbe4f0', [0.04, 0.6, -0.2], [0, Math.PI / 2, 0]),
    ]);

    // ---------------- notebook night ----------------
    case 'page': { // floating notebook page with ruled lines
      const ps = [part(box(2.4, 3.2, 0.04), '#fbf8ff', [0, 0, 0])];
      for (let i = 0; i < 8; i++) ps.push(part(box(2.2, 0.03, 0.05), '#b9c6f2', [0.05, 1.2 - i * 0.34, 0]));
      ps.push(part(box(0.03, 3.1, 0.05), '#f2a7c3', [-0.85, 0, 0]));
      return P(ps);
    }
    case 'paperStar': return P([], [part(new THREE.ExtrudeGeometry(starShape(0.7, 0.32), { depth: 0.15, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1 }), '#fff2b8', [0, 0, 0])]);
    case 'lantern': return P([
      part(cyl(0.22, 0.22, 0.08, 8), '#8a5a3c', [0, 0.62, 0]),
      part(cyl(0.18, 0.18, 0.08, 8), '#8a5a3c', [0, -0.55, 0]),
    ], [part(cyl(0.42, 0.32, 1.1, 8), '#ffc9a8', [0, 0.03, 0])]);
    case 'crane': return P([
      part(cone(0.5, 1.2, 3), C.white, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.35]),
      part(box(2.2, 0.03, 0.7), '#f7e8ff', [0, 0.15, 0], [0, 0, 0.25]),
      part(cone(0.1, 0.9, 3), C.white, [0, 0.45, 0.85], [0.6, 0, 0]),
      part(cone(0.08, 0.7, 3), C.white, [0, 0.35, -0.8], [-0.9, 0, 0]),
    ]);
    case 'moon': return P([], [
      part(ico(6, 2), '#fff4dc', [0, 0, 0]),
    ]);
    case 'cloudPuff': return P([
      part(ico(1.4, 1), '#e9e0ff', [0, 0, 0]), part(ico(1.0, 1), '#f4eeff', [1.3, -0.2, 0]), part(ico(1.1, 1), '#ddd2fa', [-1.3, -0.25, 0.2]), part(ico(0.9, 1), '#f7f2ff', [0.4, 0.8, 0]),
    ]);
  }
  return P([part(box(1, 1, 1), C.grey)]);
}
function sailShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.6, 0); s.lineTo(0, 3.2); s.lineTo(0, 0);
  return s;
}

// which props live where (side: distance band from the track)
export const BIOME_PROPS = {
  dhaka: [
    { id: 'building', w: 3, near: 9, far: 14, step: 6.5 },
    { id: 'building2', w: 3, near: 10, far: 16, step: 6 },
    { id: 'rickshaw', w: 2, near: 5.6, far: 7, step: 11, face: true },
    { id: 'bus', w: 1, near: 6.5, far: 8, step: 26 },
    { id: 'teaStall', w: 2, near: 5.8, far: 7, step: 13 },
    { id: 'lamp', w: 3, near: 4.9, far: 5.1, step: 9, inward: true },
    { id: 'pole', w: 1, near: 5.2, far: 5.5, step: 14 },
  ],
  campus: [
    { id: 'hall', w: 2, near: 11, far: 15, step: 10 },
    { id: 'tower', w: 1, near: 14, far: 18, step: 20 },
    { id: 'blossom', w: 4, near: 5.5, far: 9, step: 5 },
    { id: 'tree', w: 3, near: 6, far: 11, step: 6 },
    { id: 'bench', w: 2, near: 5.1, far: 5.4, step: 9, inward: true },
    { id: 'lamp', w: 2, near: 4.9, far: 5.1, step: 10, inward: true },
    { id: 'bookSign', w: 1, near: 5.2, far: 6, step: 14 },
  ],
  desk: [
    { id: 'shelfBooks', w: 3, near: 7, far: 12, step: 6 },
    { id: 'books', w: 3, near: 5.4, far: 8, step: 6 },
    { id: 'mug', w: 2, near: 6, far: 9, step: 9 },
    { id: 'polaroidStand', w: 2, near: 5.5, far: 7.5, step: 8, face: true },
    { id: 'pencils', w: 2, near: 5.5, far: 8, step: 9 },
    { id: 'deskLamp', w: 1, near: 7, far: 10, step: 14 },
    { id: 'plant', w: 1, near: 6, far: 9, step: 11 },
    { id: 'fairy', w: 2, near: 9, far: 11, step: 12, along: true },
  ],
  beach: [
    { id: 'palm', w: 4, near: 6, far: 11, step: 5.5, side: -1 },
    { id: 'umbrella', w: 3, near: 5.5, far: 9, step: 6, side: -1 },
    { id: 'sandcastle', w: 2, near: 5.2, far: 7, step: 8, side: -1 },
    { id: 'hut', w: 1, near: 9, far: 12, step: 14, side: -1 },
    { id: 'buoy', w: 2, near: 7, far: 14, step: 7, side: 1, water: true },
    { id: 'boat', w: 1, near: 16, far: 26, step: 16, side: 1, water: true },
  ],
  night: [
    { id: 'page', w: 4, near: 6, far: 14, step: 4.5, float: true },
    { id: 'paperStar', w: 3, near: 6, far: 16, step: 5, float: true, high: true },
    { id: 'lantern', w: 3, near: 5.5, far: 12, step: 5, float: true },
    { id: 'crane', w: 2, near: 7, far: 14, step: 8, float: true, high: true },
    { id: 'cloudPuff', w: 2, near: 12, far: 22, step: 9, float: true },
  ],
};
