// BA Barricaded From Inside (redesigned 2026-12-31; the designer's scene). Everything in the room is stacked against its door, a
// wardrobe leaning on it over a heap of broken furniture. Whoever finds it puts a shoulder to the wardrobe and sends it over; then they
// open the door, and see the side of it that was turned away: scored, gouged, and whole chunks of it gone.
// Beat (once it has been opened): the door swings slowly on what is left of its hinges.
//
// How it got there: somebody in here heard that begin, and dragged all they had to the door. It held. They are not here all the same.
// The marks are no one's in particular (blows, scores every way, wood torn out: never four in a row, that is CM). No blood, no body.
// The leaf is the clue's own, in place of the board's (`ownLeaf`: render/board.js takes its own away), the same wood, so that its holes are
// holes. It opens into this room, being barricaded from in here. A locked one stays shut: the rules say so, and it is seen from beyond.
import { HALF_T, KNOB_OUT, LEAF_T, RAIL_OUT } from '../doorSize.js';
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5), V = (...a) => new THREE.Vector3(...a);
const blend = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const seg = (u, v, a, b, c, d) => { const x = c - a, y = d - b, t = clamp01(((u - a) * x + (v - b) * y) / (x * x + y * y)); return Math.hypot(u - a - x * t, v - b - y * t); };

// --- the furniture's texture: [x, y, w, h] in pixels -------------------------------------------------------------------------------------
const R = { front: [0, 0, 128, 256], inside: [128, 0, 128, 256], wood: [0, 256, 256, 128], drawer: [256, 256, 128, 64], pale: [256, 320, 128, 64], tick: [256, 0, 256, 256], plain: [320, 384, 192, 128], case: [384, 256, 128, 128], sack: [0, 384, 256, 128] };
const PLAIN = ['#15100c', '#6e6552', '#38261b', '#5d574c', '#8d8166', '#2c2622'];      // dark; bone; strap; iron; linen; soot
const OAK = lin('#46332a'), DEEP = lin('#1b100a'), VENEER = lin('#64503d'), RAW = lin('#8d7b60'), BLOOM = lin('#7f7868'), GREASE = lin('#0f0a07'), INNER = lin('#4a3726'), SALT = lin('#7a745f');
const TICK = lin('#7b725d'), STRIPE = lin('#3b424d'), SWEAT = lin('#5f4a25'), HIDE = lin('#4b3221'), JUTE = lin('#5d5340');
const grain = (x, y) => 0.62 * noise(x * 3, y * 46) + 0.38 * noise(x * 9 + 40, y * 130);
const PAINT = {
  front(u, v) {      // a door from outside: two sunk panels, the varnish gone to scales, the veneer lifting off at the foot
    const pv = v > 0.52 ? (v - 0.56) / 0.36 : (v - 0.08) / 0.38, edge = Math.min(Math.min(u - 0.17, 0.83 - u) * 0.46, Math.min(pv, 1 - pv) * 0.55), g = grain(v, u), old = fbm(u * 3, v * 7, 4), scale = 0.7 * noise(u * 38 + 5 * old, v * 7) + 0.3 * noise(u * 90, v * 40);
    let c = blend(OAK, VENEER, 0.2 + 0.75 * g); c = blend(c, DEEP, 0.7 * step(0.5, 0.68, scale) * step(0.38, 0.6, old)); c = blend(c, BLOOM, 0.5 * step(0.6, 0.78, fbm(u * 5 + 30, v * 9, 3)));
    const lift = step(0.02, 0.05, 0.3 * (fbm(u * 5, v * 11 + 60, 4) - 0.32) - 0.55 * v); c = blend(c, blend(RAW, DEEP, 0.4 + 0.5 * noise(v * 9, u * 50)), lift * 0.85);
    c = blend(c, GREASE, 0.6 * (1 - step(0.02, 0.2, Math.hypot((u - 0.93) * 0.46, (v - 0.64) * 1.5))));      // round the knob
    return c.map((q) => q * (1 - 0.62 * (1 - step(0, 0.012, Math.abs(edge)))) * (edge > 0 ? 0.84 : 1.04) * (0.6 + 0.4 * step(0, 0.12, v)));
  },
  inside(u, v) { return blend(blend(INNER, DEEP, 0.7 * grain(v, u)), BLOOM, 0.35 * step(0.55, 0.75, fbm(u * 5, v * 9, 3))); },
  wood(u, v) { const g = grain(u * 1.6, v * 0.8), old = fbm(u * 7, v * 5 + 11, 4); let c = blend(OAK, VENEER, 0.8 * g); c = blend(c, DEEP, 0.7 * step(0.5, 0.75, old)); c = blend(c, BLOOM, 0.4 * step(0.6, 0.75, fbm(u * 9 + 50, v * 8, 3))); return blend(c, RAW, 0.8 * step(0.86, 0.93, noise(u * 14, v * 120)) * step(0.4, 0.6, old)); },
  drawer(u, v) { const e = Math.min(Math.min(u, 1 - u) * 2, Math.min(v, 1 - v)); return PAINT.wood(u, v * 0.5).map((q) => q * (e < 0.07 ? 0.2 : e < 0.14 ? 1.35 : 0.95)); },
  pale(u, v) {      // the table's top: scrubbed, ringed, burnt
    let c = blend(RAW, OAK, 0.35 + 0.6 * grain(u, v * 0.5)); for (const [x, y, r] of [[0.3, 0.4, 0.13], [0.36, 0.55, 0.13], [0.72, 0.6, 0.12]]) c = blend(c, DEEP, 0.55 * (1 - step(0.008, 0.025, Math.abs(Math.hypot(u - x, (v - y) * 0.6) - r * 0.6))) * step(0.3, 0.5, noise(u * 9, v * 9)));
    return blend(c, GREASE, 0.7 * step(0.6, 0.78, fbm(u * 6, v * 4 + 20, 3)));
  },
  tick(u, v) { const f = (v * 9) % 1, old = fbm(u * 5, v * 5 + 9, 4); let c = blend(TICK, STRIPE, f > 0.3 && f < 0.56 ? 0.85 : 0); c = blend(c, SWEAT, 0.8 * step(0.42, 0.62, old)); return blend(c, DEEP, 0.6 * step(0.62, 0.75, fbm(u * 9 + 7, v * 9, 3))); },
  plain(u, v) { return lin(PLAIN[Math.min(5, Math.floor(u * 6))]).map((q) => q * (0.75 + 0.5 * noise(u * 90, v * 40))); },
  case(u, v) { const e = Math.min(u, 1 - u, v, 1 - v), s = Math.min(Math.abs(u - 0.27), Math.abs(u - 0.73)); let c = blend(HIDE, DEEP, step(0.4, 0.7, fbm(u * 6, v * 6, 4))); c = blend(c, SALT, 0.5 * step(0.66, 0.8, noise(u * 22, v * 22))); if (s < 0.045) c = blend(DEEP, HIDE, 0.35); return c.map((q) => q * (e < 0.03 ? 0.4 : 1)); },
  sack(u, v) { return blend(blend(JUTE, DEEP, 0.6 * step(0.4, 0.7, fbm(u * 7, v * 5, 4))), SALT, 0.3 * noise(u * 120, v * 90)).map((q) => q * (0.7 + 0.5 * noise(u * 9, v * 14))); },
};

// --- the door: its other side, and this one ------------------------------------------------------------------------------------------------
// In metres, as the board makes it: u along it from its hinge, v up it.
const WIDE = 1.176, HIGH = 2.058, RAILS = [0.617, 1.441], KNOB = [1.06, 0.995];
const OUTER = [0, 0, 288, 512], INSIDE = [288, 0, 224, 400], TORN = [288, 400, 224, 112];
// The holes right through it, and what is gone from its edges. Wood breaks along its grain: long up and down, with splinters
// left standing in it at the top and the foot, and short breaks across.
const HOLES = [
  [[0.47, 1.17], [0.485, 1.05], [0.53, 1.09], [0.545, 0.96], [0.6, 1.0], [0.63, 0.9], [0.66, 1.03], [0.73, 0.98], [0.76, 1.06], [0.82, 1.04], [0.84, 1.18], [0.81, 1.22], [0.83, 1.33], [0.785, 1.29], [0.75, 1.41], [0.72, 1.3], [0.67, 1.35], [0.635, 1.27], [0.6, 1.4], [0.565, 1.26], [0.51, 1.3]],
  [[0.22, 0.37], [0.25, 0.27], [0.29, 0.31], [0.315, 0.2], [0.36, 0.28], [0.43, 0.25], [0.46, 0.34], [0.44, 0.4], [0.455, 0.52], [0.41, 0.46], [0.375, 0.56], [0.345, 0.45], [0.3, 0.5], [0.265, 0.43]],
  [[0.2, 1.74], [0.225, 1.62], [0.25, 1.67], [0.28, 1.58], [0.305, 1.68], [0.35, 1.7], [0.335, 1.78], [0.35, 1.9], [0.3, 1.82], [0.27, 1.88], [0.24, 1.8]],
];
const EDGE = [[0, 0], [0.62, 0], [0.66, 0.13], [0.74, 0.07], [0.79, 0.21], [0.88, 0.16], [0.93, 0.05], [1.0, 0], [WIDE, 0], [WIDE, 1.3], [1.1, 1.38], [1.13, 1.45], [1.0, 1.53], [1.06, 1.6], [1.02, 1.72], [1.12, 1.76], [WIDE, 1.86], [WIDE, HIGH], [0, HIGH]];
const LOST = [...HOLES, EDGE.slice(1, 8), EDGE.slice(9, 17)];
const off = LOST.map((ps, k) => ps.map((p, i) => [p, ps[(i + 1) % ps.length]]).slice(0, k < HOLES.length ? undefined : -1));
// (Farther than this from any, how far makes no difference.)
const NEAR = 0.2, REACH = LOST.map((ps) => [0, 1].flatMap((n) => [Math.min(...ps.map((q) => q[n])) - NEAR, Math.max(...ps.map((q) => q[n])) + NEAR]));
const toLost = (u, v) => { let d = NEAR; for (const [k, e] of off.entries()) { const [a0, a1, b0, b1] = REACH[k]; if (u < a0 || u > a1 || v < b0 || v > b1) continue; for (const [a, b] of e) d = Math.min(d, seg(u, v, a[0], a[1], b[0], b[1])); } return d; };
// Scores, any way and any length; and the blows: short, wide, and deep.
const SCORES = Array.from({ length: 58 }, (_, i) => { const a = -Math.PI / 2 + (rnd(i, 5) - 0.5) * 2.5, l = 0.12 + 0.5 * rnd(i, 6) ** 2, u = 0.06 + 1.05 * rnd(i, 1), v = 0.2 + 1.75 * rnd(i, 2); return { u, v, x: u + Math.cos(a) * l, y: v + Math.sin(a) * l, w: 0.0025 + 0.0045 * rnd(i, 3), deep: 0.35 + 0.5 * rnd(i, 4) }; });
const BLOWS = Array.from({ length: 17 }, (_, i) => { const a = rnd(i, 25) * Math.PI, l = 0.04 + 0.1 * rnd(i, 26), u = 0.1 + 0.95 * rnd(i, 21), v = 0.25 + 1.55 * rnd(i, 22); return { u, v, x: u + Math.cos(a) * l, y: v + Math.sin(a) * l, w: 0.014 + 0.022 * rnd(i, 23), deep: 1 }; });
// (Below nought: a score, not a blow.)
const depthAt = (u, v, d) => { let h = 0; for (const s of SCORES) { if (u < Math.min(s.u, s.x) - 0.02 || u > Math.max(s.u, s.x) + 0.02 || v < Math.min(s.v, s.y) - 0.02 || v > Math.max(s.v, s.y) + 0.02) continue; const q = seg(u, v, s.u, s.v, s.x, s.y); if (q < 0.02) h = Math.max(h, s.deep * (1 - step(0.35 * s.w, s.w * 1.3, q))); } const line = h; for (const s of BLOWS) { if (Math.abs(u - s.u) > 0.2 || Math.abs(v - s.v) > 0.2) continue; const q = seg(u, v, s.u, s.v, s.x, s.y) + 0.012 * (noise(u * 60, v * 22) - 0.5); h = Math.max(h, 1 - step(0.2 * s.w, s.w, q)); } h = Math.max(h, 1.1 * (1 - step(0.0, 0.105, d + 0.07 * (noise(u * 70, v * 9) - 0.5)))); return h > line ? h : -h; };
const LEAF = lin('#8a5a34'), LEAF_DARK = LEAF.map((q) => q * 0.4), PULP = lin('#a98a5e'), STAIN = lin('#3a281a');
const bareLeaf = (u, v) => LEAF.map((q) => q * (0.86 + 0.22 * grain(v * 0.7, u)));
// How deep the far side is cut, a row at a time, kept: each spot is lit by the ones above and beside it.
function cutRows() {
  const rows = new Map();
  return (i, j, w, h) => {
    if (!rows.has(j)) { rows.delete(j - 2); const row = new Float32Array(w + 1), v = (j + 0.5) / h * HIGH; for (let n = 0; n <= w; n++) { const u = (n + 0.5) / w * WIDE; row[n] = depthAt(u, v, toLost(u, v)); } rows.set(j, row); }
    return rows.get(j)[i];
  };
}
function paintDoor(name, i, j, w, h, cut) {
  if (name === 'torn') { const u = i / w, v = j / h; return blend(PULP, STAIN, 0.75 * noise(u * 6, v * 60) + 0.35 * noise(u * 30, v * 9)).map((q) => q * 0.72); }
  const u = i / w * WIDE, v = j / h * HIGH;
  if (name === 'inside') { const d = toLost(u, v); const crack = 1 - step(0.0, 0.05, d + 0.05 * (noise(u * 60, v * 8) - 0.5)); return blend(bareLeaf(u, v), PULP, 0.85 * crack * noise(u * 90, v * 12)); }
  const x = Math.floor(i), y = Math.floor(j), raw = cut(x, y, w, h), at = Math.abs(raw), up = Math.abs(cut(x, y + 1, w, h)), across = Math.abs(cut(x + 1, y, w, h));
  const fibre = noise(u * 150, v * 14), old = fbm(u * 5, v * 4, 4);
  let c = blend(bareLeaf(u, v), LEAF_DARK, 0.7 * step(0.45, 0.75, old)); c = blend(c, blend(PULP, STAIN, 0.15 + 0.7 * fibre), step(0.12, 0.5, at)); c = blend(c, GREASE, 0.55 * step(0.75, 1.05, at) * (1 - fibre)); if (raw < 0) c = blend(c, GREASE, 0.7 * step(0.3, 0.6, at));      // (a score is dark at the bottom, pale at its lips)
  const slope = clamp01(1 + 0.75 * (up - at) - 0.5 * (across - at)) * (1 + 0.5 * Math.max(0, at - up)); return c.map((q) => q * mix(0.35, 1, slope));
}
function bake(paints) {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  function* paint() {
    for (const [[x, y, w, h], fn] of paints) for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) { const o = ((y + j) * PX + x + i) * 4, c = fn(i + 0.5, j + 0.5, w, h); for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055); data[o + 3] = 255; }
      yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}
const bakeAll = () => bake(Object.entries(R).map(([name, r]) => [r, (i, j, w, h) => PAINT[name](i / w, j / h)]));
const bakeDoor = (cut = cutRows()) => bake([[OUTER, 'outer'], [INSIDE, 'inside'], [TORN, 'torn']].map(([r, name]) => [r, (...a) => paintDoor(name, ...a, cut)]));
const into = ([x, y, w, h], u, v) => [(x + 1.5 + clamp01(u) * (w - 3)) / PX, (y + 1.5 + clamp01(v) * (h - 3)) / PX];
const inR = (name, u, v) => into(R[name], u, v);

// The leaf, hinged at the origin and running along +x, this room's face at +z.
function leafGeometry() {
  const shape = new THREE.Shape(EDGE.map(([u, v]) => new THREE.Vector2(u, v)));
  shape.holes = HOLES.map((h) => new THREE.Path([...h].reverse().map(([u, v]) => new THREE.Vector2(u, v))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: HALF_T * 2, bevelEnabled: false }).translate(0, 0, -HALF_T), p = g.attributes.position, n = g.attributes.normal, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(...(n.getZ(i) < -0.5 ? into(OUTER, p.getX(i) / WIDE, p.getY(i) / HIGH) : n.getZ(i) > 0.5 ? into(INSIDE, p.getX(i) / WIDE, p.getY(i) / HIGH) : into(TORN, (p.getX(i) * 2.3 + p.getY(i) * 1.7) % 1, p.getZ(i) / LEAF_T + 0.5)));
  const pos = [...p.array], nor = [...n.array], col = new Array(pos.length).fill(1);
  const tri = (a, b, c, tone, where) => { const q = V().subVectors(b, a).cross(V().subVectors(c, a)).normalize(); for (const [k, x] of [a, b, c].entries()) { pos.push(x.x, x.y, x.z); nor.push(q.x, q.y, q.z); uv.push(...where[k]); col.push(...tone); } };
  const box = (x, y, z, w, h, d, tone) => { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z).attributes.position, at = (i) => V(b.getX(i), b.getY(i), b.getZ(i)), k = into(INSIDE, 0.9, 0.5); for (let i = 0; i < b.count; i += 3) tri(at(i), at(i + 1), at(i + 2), tone, [k, k, k]); };
  // Its rails (the lower one broken out of the far side), and the knob.
  const dark = [0.34, 0.36, 0.44]; for (const y of RAILS) box(0.6, y + 0.035, HALF_T + RAIL_OUT / 2, 0.86, 0.07, RAIL_OUT, dark);
  box(0.6, RAILS[1] + 0.035, -HALF_T - RAIL_OUT / 2, 0.86, 0.07, RAIL_OUT, dark); box(0.27, RAILS[0] + 0.035, -HALF_T - RAIL_OUT / 2, 0.2, 0.07, RAIL_OUT, dark); box(0.98, RAILS[0] + 0.028, -HALF_T - RAIL_OUT, 0.1, 0.06, RAIL_OUT, dark);
  for (const z of [-1, 1]) box(KNOB[0], KNOB[1], z * (HALF_T + KNOB_OUT) / 2, 0.09, 0.09, KNOB_OUT - HALF_T, [2.6, 3.0, 1.2]);
  // Splinters, standing out of the holes into the room, and hanging off the far side.
  LOST.forEach((ps, k) => ps.forEach(([u, v], i) => { if (rnd(k, i + 40) < 0.35) return; const cu = ps.reduce((q, x) => q + x[0], 0) / ps.length, cv = ps.reduce((q, x) => q + x[1], 0) / ps.length, z = rnd(k, i) < 0.6 ? 1 : -1, l = 0.05 + 0.1 * rnd(k, i + 9), a = V(u, v - 0.014, z * HALF_T * 0.9), b = V(u, v + 0.014, z * HALF_T * 0.9), c = V(u + (cu - u) * 0.5, v + (cv - v) * 0.35 + 0.03 * (rnd(k, i + 5) - 0.5), z * (HALF_T + l)); tri(a, b, c, [1.2, 1.2, 1.2], [into(TORN, 0.1, 0.1), into(TORN, 0.1, 0.3), into(TORN, 0.7, 0.2)]); }));
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// --- the furniture ------------------------------------------------------------------------------------------------------------------------
function joiner(flip = 1) {
  const pos = [], uv = [], col = [], ix = [];
  let n = 0, M = new THREE.Matrix4();
  const quad = (P, U, shade) => { const at = pos.length / 3; P.forEach((p, i) => { p.applyMatrix4(M); pos.push(p.x * flip, p.y, p.z); uv.push(...U[i]); const s = shade[i] ?? shade[0]; col.push(s, s, s); }); if (flip > 0) ix.push(at, at + 1, at + 2, at, at + 2, at + 3); else ix.push(at, at + 2, at + 1, at, at + 3, at + 2); };
  return {
    quad,
    at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z); return this; },
    // A box about (x, y, z). `skin`: what is on a face, {f, b, l, r, t, d} or all; wood is cut from the plank along its length. `skip`: faces nobody sees.
    box(w, h, d, x, y, z, tone = 1, skin = {}, skip = '') {
      const a = [w / 2, h / 2, d / 2], faces = { f: [0, 1, 2, 1], b: [0, 1, 2, -1], r: [2, 1, 0, 1], l: [2, 1, 0, -1], t: [0, 2, 1, 1], d: [0, 2, 1, -1] };
      for (const [k, [i, j, m, s]] of Object.entries(faces)) {
        if (skip.includes(k)) continue;
        const turn = (m === 0 ? -s : m === 1 ? -s : s), pt = (p, q) => { const v = [x, y, z]; v[i] += p * a[i] * turn; v[j] += q * a[j]; v[m] += s * a[m]; return V(...v); };
        const P = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], name = typeof skin === 'string' ? skin : skin[k], plain = typeof name === 'number'; let U;
        if (plain) { const u = (name + 0.5) / 6; U = [inR('plain', u, 0.3), inR('plain', u, 0.3), inR('plain', u, 0.7), inR('plain', u, 0.7)]; }
        else if (name) U = [inR(name, 0, 0), inR(name, 1, 0), inR(name, 1, 1), inR(name, 0, 1)];
        else { const A = a[i] * 2, B = a[j] * 2, long = Math.min(1, Math.max(A, B) / 1.5), wide = Math.min(1, Math.min(A, B) / 0.75), u0 = (1 - long) * rnd(n, 3), v0 = (1 - wide) * rnd(n, 5), c = [[0, 0], [1, 0], [1, 1], [0, 1]]; U = c.map(([p, q]) => (A >= B ? inR('wood', u0 + p * long, v0 + q * wide) : inR('wood', u0 + q * long, v0 + p * wide))); n++; }
        const lit = tone * { f: 1, b: 0.6, l: 0.78, r: 0.86, t: 1.15, d: 0.4 }[k];
        quad(P, U, P.map((p) => lit * (0.55 + 0.45 * step(0, 0.35, p.y)) * (0.9 + 0.2 * rnd(n, p.x * 7))));
      }
      return this;
    },
    // A tube through `pts`, `r` thick, of `sides`, with ends.
    tube(pts, r, sides, name, tone = 1, ends = null) {
      const L = pts.map((p) => V(...p)), rings = L.map((p, i) => { const d = V().subVectors(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)]).normalize(), a = V(0, 1, 0).cross(d); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = V().crossVectors(d, a); return Array.from({ length: sides + 1 }, (_, s) => { const w = s / sides * Math.PI * 2; return V().copy(p).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r); }); });
      const U = (i, s) => (typeof name === 'number' ? inR('plain', (name + 0.5) / 6, 0.5) : inR(name, i / (L.length - 1), s / sides));
      for (let i = 0; i < L.length - 1; i++) for (let s = 0; s < sides; s++) quad([rings[i][s].clone(), rings[i][s + 1].clone(), rings[i + 1][s + 1].clone(), rings[i + 1][s].clone()], [U(i, s), U(i, s + 1), U(i + 1, s + 1), U(i + 1, s)], [s, s + 1, s + 1, s].map((q) => tone * (0.75 + 0.35 * Math.sin(q / sides * Math.PI * 2 + 0.6))));
      if (ends !== null) for (const [e, o] of [[0, 1], [L.length - 1, -1]]) for (let s = 0; s < sides; s += 2) { const g = rings[e], c = L[e], q = [c.clone(), g[s].clone(), g[s + 1].clone(), g[Math.min(sides, s + 2)].clone()], u = inR('plain', (ends + 0.5) / 6, 0.5); if (o > 0) q.reverse(); quad(q, [u, u, u, u], [0.5, 0.75, 0.75, 0.75].map((x) => x * tone)); }
      return this;
    },
    // How many corners so far: where the next piece begins.
    get count() { return pos.length / 3; },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; },
  };
}
function chair(j) {      // on its feet at the origin, its back at -z
  j.box(0.42, 0.035, 0.4, 0, 0.44, 0, 1);
  for (const x of [-0.18, 0.18]) { j.box(0.035, 0.43, 0.035, x, 0.215, 0.17, 0.9, {}, 'td'); j.box(0.035, 0.93, 0.035, x, 0.465, -0.18, 0.9, {}, 'd'); }
  for (const y of [0.62, 0.86]) j.box(0.33, 0.07, 0.018, 0, y, -0.18, 1, {}, 'lr');
  j.box(0.33, 0.02, 0.02, 0, 0.2, 0.17, 0.8, {}, 'lr');
}


// The wardrobe, its back on z = 0, in metres: its doors meet at x = 0 in the plane z = DEEPTH.
const HALF = 0.49, DEEPTH = 0.5, TALL = 1.78, SILL = 0.17, DOOR = [0.465, 1.5], HINGE = 0.468;
function wardrobeDoor(j, s) {      // hinged at the origin; it runs to -s along x, shut; outside is +z
  const [w, h] = DOOR, X = (x) => s * (x - w), order = (q) => (s > 0 ? q : [q[1], q[0], q[3], q[2]]), f = [[0, 0], [1, 0], [1, 1], [0, 1]];
  j.quad(order(f.map(([u, v]) => V(X(u * w), v * h, 0.022))), order(f.map(([u, v]) => inR('front', 1 - u, v))), [0.9, 0.9, 1.05, 1.05]);
  j.quad(order(f.map(([u, v]) => V(X(w - u * w), v * h, 0))), order(f.map(([u, v]) => inR('inside', u, v))), [0.9, 0.9, 1.05, 1.05]);
  j.box(w, h, 0.022, -s * w / 2, h / 2, 0.011, 0.9, {}, 'fb');
  for (const y of [0.12, 0.84]) for (const x of [0.085, w - 0.085]) j.box(0.012, y < 0.5 ? 0.57 : 0.54, 0.01, X(x), y + (y < 0.5 ? 0.285 : 0.27), 0.026, 1.25, {}, 'btd');
  j.tube([[X(0.035), 0.96, 0.02], [X(0.035), 0.96, 0.055]], 0.018, 6, 3, 1.4, 3);
}
// Every piece, built where it is easy to build; and where it is: stacked (`on`: up on the wardrobe, in its frame), and after: [x, y, z, rx, ry, rz].
const PIECES = [
  { name: 'wardrobe', make(j) {
    j.at().box(0.98, SILL, 0.5, 0, SILL / 2, 0.25, 0.75, {}, ''); j.box(1.06, 0.07, 0.55, 0, TALL - 0.035, 0.27, 1.05, {}, ''); j.box(1.0, 0.05, 0.51, 0, TALL - 0.092, 0.25, 0.7, {}, 'bt');
    for (const x of [-1, 1]) j.box(0.022, TALL - 0.28, 0.5, x * (HALF - 0.011), SILL + (TALL - 0.28) / 2, 0.25, 0.9, {}, 'td');
    j.box(0.94, 1.5, 0.016, 0, SILL + 0.75, 0.012, 0.6, { f: 'inside' }, 'tdlr'); j.box(0.94, 0.02, 0.46, 0, 1.36, 0.25, 0.8, {}, 'lr'); j.tube([[-0.47, 1.28, 0.26], [0.47, 1.28, 0.26]], 0.012, 5, 3, 0.8);
    j.at(HINGE, SILL, DEEPTH); wardrobeDoor(j, 1);
  } },
  { name: 'door', make(j) { j.at(); wardrobeDoor(j, -1); }, on: [-HINGE, SILL, DEEPTH, 0, 0, 0], then: [1.02, 0.045, 2.35, -Math.PI / 2 + 0.03, 0.42, 0] },
  { name: 'mattress', make(j) { j.at().tube([[-0.5, 0, 0], [-0.17, 0.006, 0], [0.17, -0.004, 0], [0.5, 0, 0]], 0.145, 9, 'tick', 1.05, 4); for (const x of [-0.27, 0.25]) j.tube([[x, 0, 0], [x + 0.022, 0, 0]], 0.151, 9, 2, 0.9); }, on: [0, TALL + 0.145, 0.16, 0, 0, 0.02], then: [2.95, 0.15, 0.75, 0, 1.05, 0], up: 0.1 },
  { name: 'case', make(j) { j.at().box(0.56, 0.15, 0.32, 0, 0, 0, 1, { f: 'case', t: 'case', b: 'case' }, ''); }, on: [-0.2, TALL + 0.075, 0.42, 0, 0.22, 0], then: [2.55, 0.08, 1.55, 0, 0.7, 0], up: 0.15 },
  { name: 'chair', make(j) { j.at(); chair(j); }, on: [0.16, TALL + 0.62, 0.3, Math.PI - 0.42, 0.5, 0.16], then: [2.1, 0.2, 1.75, -1.45, 0.4, 0.3], up: 0.35 },
  // The heap it comes down on: a chair, two crates, a table's top and its legs, a sack.
  { name: 'chair2', make(j) { j.at(); chair(j); }, from: [0.88, 0.0, 0.62, 0, -0.5, 0], then: [1.15, 0.19, 1.12, -1.5, -0.9, 0.12], up: 0.12 },
  { name: 'crate', make: (j) => crate(j), from: [1.3, 0.19, 0.5, 0, 0.2, 0], then: [2.42, 0.17, 0.42, 0.1, 0.8, 0.12], up: 0.1 },
  { name: 'crate2', make: (j) => crate(j), from: [1.24, 0.56, 0.48, 0, -0.25, 0.04], then: [2.0, 0.12, 0.55, 0.25, 0.3, 1.35], up: 0 },
  { name: 'top', make(j) { j.at().box(0.72, 1.2, 0.03, 0, 0.6, 0, 1, { f: 'pale' }, ''); for (const x of [-0.28, 0.28]) j.box(0.05, 0.05, 0.5, x, 0.12, 0.26, 1, {}, 'b'); }, from: [1.0, 0, 0.3, -0.1, 0, 0.06], then: [1.62, 0.02, 0.86, -1.5, 0.1, 0.9], up: 0 },
  { name: 'leg', make(j) { j.at().box(0.05, 0.62, 0.05, 0, 0, 0, 1); }, from: [0.7, 0.3, 0.42, 0.3, 0, 0.35], then: [1.5, 0.035, 1.75, 1.5, 0.8, 0], up: 0.25 },
  { name: 'sack', make: (j) => sack(j), from: [1.72, 0, 0.55, 0, 0.4, 0], then: [2.75, 0, 0.35, 0, 0.9, 0], up: 0 },
];
function crate(j) {
  j.at(); for (const z of [-0.18, 0.18]) for (const y of [-0.13, 0, 0.13]) j.box(0.42, 0.1, 0.016, 0, y, z, 0.95, {}, z > 0 ? 'blr' : 'flr');
  for (const x of [-0.2, 0.2]) for (const y of [-0.09, 0.09]) j.box(0.016, 0.15, 0.36, x, y, 0, 0.9, {}, 'fb'); j.box(0.4, 0.016, 0.36, 0, -0.17, 0, 0.8, {}, 'lr'); j.box(0.13, 0.016, 0.4, -0.12, 0.18, 0, 1.1); j.box(0.12, 0.016, 0.4, 0.09, 0.185, 0, 1.0);
}
function sack(j) {
  j.at(); const at = (a, k) => { const w = a / 8 * Math.PI * 2, r = [0.24, 0.27, 0.2, 0.05][k] * (0.85 + 0.3 * rnd(a % 8, k + 60)); return V(Math.cos(w) * r, [0, 0.16, 0.38, 0.46][k], Math.sin(w) * r); };
  for (let k = 0; k < 3; k++) for (let a = 0; a < 8; a++) j.quad([at(a + 1, k), at(a, k), at(a, k + 1), at(a + 1, k + 1)], [[a + 1, k], [a, k], [a, k + 1], [a + 1, k + 1]].map(([p, q]) => inR('sack', p / 8, q / 3)), [0.5, 0.5, 1, 1].map((x) => x * (0.7 + 0.15 * k)));
}
const REST = 1.415;      // how far over it comes to lie, on what was under it
const pose = ([x, y, z, rx, ry, rz], out) => out.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);

export const emptyBarricade = {
  on: 'door',
  // (Room for the pile, for it to go over, and for whoever does it.)
  clears: () => [[-1.0, 0.55, 0.55], [-1.7, 0.6, 0.5], [0, 0.6, 0.9], [0.9, 0.6, 0.7], [1.6, 0.7, 0.8], [2.5, 0.7, 0.75], [1.4, 1.6, 0.8], [2.3, 1.6, 0.6], [0.2, 1.7, 0.7], [0, 2.4, 0.5]],
  paint(g, r) {      // the floor scored, from all over the room to here
    for (let i = 0; i < 6; i++) { const x = 104 + i * 9 + r() * 5, to = 40 + r() * 170, y = 120 + r() * 90, off = 5 + r() * 4; for (const k of [0, off]) { g.strokeStyle = `rgba(${k ? '170,146,110' : '14,10,8'},${0.13 + 0.15 * r()})`; g.lineWidth = 0.7 + r() * 0.8; g.beginPath(); g.moveTo(x + k, 22); g.quadraticCurveTo(x + k + r() * 8, 70, to + k, y); g.stroke(); } }
  },
  prop(k, P, c) {
    const uTorch = { value: new THREE.Vector4() }, locked = c.edge === 'lockedDoor';
    c.ownLeaf = true;
    const lit = (map, glow) => { const uAt = { value: new THREE.Matrix4() }, mat = k.texMat(map, { transparent: false, alphaTest: 0, vertexColors: true, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow,
      onBeforeCompile(sh) {
        Object.assign(sh.uniforms, { uTorch, uAt });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn; uniform mat4 uAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = (uAt * vec4(position, 1.)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn; uniform vec4 uTorch;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 far = vIn - uTorch.xyz; totalEmissiveRadiance = totalEmissiveRadiance * vColor + diffuseColor.rgb * vec3(1., .88, .68) * uTorch.w * (exp(-dot(far, far) / .09) + .4 * exp(-dot(far, far) / .5));');
      }, customProgramCacheKey: () => 'clue-barricade' }); return { mat, uAt }; };
    // The door.
    const swung = k.group(P), wood = lit(k.bake('barricadeDoor', bakeDoor).map, 0.107), leaf = k.add(swung, leafGeometry(), wood.mat); leaf.castShadow = leaf.receiveShadow = true; swung.position.x = -0.6;
    // The rest, all in one mesh, each piece moved on its own.
    const j = joiner(), parts = PIECES.map((q) => { const from = j.count; q.make(j); return { ...q, a: from, b: j.count }; }), geo = j.done(), stuff = k.add(P, geo, lit(k.bake('emptyBarricade', bakeAll).map, 0.2).mat);
    stuff.castShadow = stuff.receiveShadow = true; geo.boundingSphere = new THREE.Sphere(V(1, 1, 1), 3.5);
    const gp = geo.attributes.position, gn = geo.attributes.normal, bp = gp.array.slice(), bn = gn.array.slice(), v = V(), W = new THREE.Matrix4(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), A = V(), B = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), one = V(1, 1, 1);
    k.under(P, 3.4, 1.7).position.set(1.0, 0, 0.75);
    const write = (q, mx) => { for (let i = q.a; i < q.b; i++) { v.fromArray(bp, i * 3).applyMatrix4(mx); gp.setXYZ(i, v.x, v.y, v.z); v.fromArray(bn, i * 3).transformDirection(mx); gn.setXYZ(i, v.x, v.y, v.z); } };
    // over: how far the wardrobe has gone (radians); flung: 0..1, what was on and under it; dropped: 0..1, its door; shift: shoved along (metres).
    const set = (over, flung, dropped, shift) => {
      const lean = 0.072 * (1 - step(0, 0.5, over));
      W.makeTranslation(shift + HALF, 0, 0.29 + 0.12 * step(0, 0.6, over)).multiply(T.makeRotationZ(-over)).multiply(T.makeRotationX(-lean)).multiply(T.makeTranslation(-HALF, 0, 0));
      for (const q of parts) {
        if (q.name === 'wardrobe') { write(q, W); continue; }
        const f = q.name === 'door' ? dropped : flung;
        if (q.on) M.multiplyMatrices(W, pose(q.on, T)); else pose(q.from, M);
        if (f > 0) { M.decompose(A, qa, v); pose(q.then, T).decompose(B, qb, v); const u = q.name === 'door' ? f * f : 1 - (1 - f) ** 1.6; A.lerp(B, u); A.y += (q.up ?? 0) * 4 * f * (1 - f) + 0.05 * Math.sin(clamp01((f - 0.7) / 0.3) * Math.PI); M.compose(A, qa.slerp(qb, u), one); }
        write(q, M);
      }
      gp.needsUpdate = gn.needsUpdate = true;
    };
    // (For whoever finds it, metres from the middle of the doorway: x across it, y up, z into the room.)
    const show = c.show = { beat: null, frame: 'wall', hand: [-HALF, 1.2], out: 0, over: 0, flung: 0, dropped: 0, shift: 0, open: 0, shake: 0, torch: [0, 0, 0, 0], zoom: 0, close: null, locked, REST, KNOB, WIDE, swing: 1.75,
      // Its other side: from this room, once it stands open; or from beyond it, if it never does.
      beyond: locked ? { at: [0.02, 1.08, -0.1], from: [0.35, 1.32, -1.95] } : { at: [-0.72, 1.06, 0.5], from: [1.0, 1.4, 1.35] } };
    let was = '';
    return (t) => {
      const own = show.beat === null, w = t % 14, ajar = 0.4 + 0.3 * step(1, 6.5, w) * (1 - step(7, 13.5, w));
      const now = own ? [REST, 1, 1, 0.12] : [show.over, show.flung, show.dropped, show.shift];
      swung.rotation.y = -(own ? (locked ? 0 : ajar) : show.open); swung.scale.y = c.leaf?.scale.y ?? 1; swung.visible = c.leaf?.visible !== false;
      if (own) uTorch.value.set(0, 0, 0, 0); else uTorch.value.set(...show.torch);
      const key = now.map((x) => x.toFixed(3)).join(); if (key !== was) { was = key; set(...now); }
      swung.updateMatrix(); wood.uAt.value.copy(swung.matrix);
    };
  },
};
