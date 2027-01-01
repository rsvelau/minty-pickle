// SM A Dismantled Engine (2027-01-01). A car at the kerb, its hood up, its lamps on, and nothing under the hood: a bare bay, cut hoses
// hanging. In front of it, on the car's own cover, is all that was in there: the block up on two timbers, its head off; and the rest by
// size, in rows: head and valve cover; air cleaner, carburettor, dynamo, filter; six pistons; ten valves; nine bolts. It is running.
// The fan goes round, and the pistons, on the ground, keep time with it; what comes up in the open cylinders is red, with fat in it.
// Beat: every 15 s it stops dead, lamps and all; then catches again, hard, and settles.
// (No tools by it, no tracks, no hand: only the order it is in. Nothing here says who wants an engine out, or what it runs on.)
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, EVERY = 15;
const CAR = -1.6;                                 // the middle of the car, across the road; its nose is at x = 0.35, its tail at -3.4
const BLOCK = [1.42, -1.5], TOP = 0.62;             // the block: its middle, and the height of its open face
const CLOTH = { x: 1.48, z: -0.5, w: 0.86, d: 1.72 };       // the cover: its middle, half its sides
const ROWS = { head: -0.66, parts: -0.3, pistons: 0.1, valves: 0.52, bolts: 0.86 };
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
// What each thing is made of (the shader's numbers).
const PAINT = 0, GLASS = 1, CHROME = 2, RUBBER = 3, IRON = 4, ALLOY = 5, LAMP = 6, RED = 7, DARK = 8, WOOD = 9, GRILLE = 10, TAIL = 11;

// --- the ground: the cover, creased as it was folded, and what runs out from under the block over it and on to the road ----------
const CANVAS = lin('#a2967a'), DIRT = lin('#3f3728'), DEEP = lin('#250403'), THIN = lin('#5d100a'), FAT = lin('#a98d6c'), OIL = lin('#1d1712');
const W = 2.3, D = 4.1, MID = [1.5, -0.42];
const clothIn = (x, z) => Math.min(CLOTH.w - Math.abs(x - CLOTH.x) + 0.03 * (fbm(z * 2.2, 3, 2) - 0.5), CLOTH.d - Math.abs(z - CLOTH.z) + 0.05 * (fbm(x * 2.2, 8, 2) - 0.5));
function slick(x, z) {        // how far inside it, metres
  const w = 0.3 * (fbm(x * 2.6 + 4, z * 2.6, 3) - 0.5), pool = 0.46 - Math.hypot((x - BLOCK[0]) * 0.82, (z - BLOCK[1] - 0.05) * 0.78);
  // (Runnels of it: one off down the road, one that gets in among the rows, and gives out.)
  const way = 1.62 + 0.3 * (fbm(z * 1.7, 20, 3) - 0.5) * 2 + 0.12 * z, one = 0.075 - 0.07 * step(-0.6, 0.5, z) + 0.09 * (fbm(x * 6, z * 6 + 30, 2) - 0.5) - Math.abs(x - way), two = 0.09 - 0.05 * (x - 1.5) + 0.1 * (fbm(x * 5, z * 5 + 50, 2) - 0.5) - Math.abs(z + 1.28 - 0.3 * (fbm(x * 2.2, 40, 2) - 0.5) - 0.18 * (x - 1.5));
  return Math.max(pool + w, Math.min(one, z + 1.5, 0.45 - z), Math.min(two, x - 1.5, 2.62 - x));
}
function ground(x0, z0) {
  const x = x0 + MID[0], z = z0 + MID[1], c = clothIn(x, z), s = slick(x, z), on = c > 0 ? 1 : 0;
  const fold = (v) => Math.exp(-((((v + 50) % 0.43) - 0.215) ** 2) * 9000), crease = Math.max(fold(x - CLOTH.x + 0.215), fold(z - CLOTH.z));
  const rumple = Math.abs(fbm(x * 3.1 + 2 * noise(z * 1.5, 4), z * 3.1, 3) - 0.5), h = on * (0.012 + 0.008 * crease + 0.05 * Math.max(0, 0.16 - rumple) + 0.012 * step(0.1, 0, c)) + step(0, 0.05, s) * 0.006;
  return { h, c, s, on, crease, a: Math.max(on ? 1 : 0, step(-0.012, 0.015, s)) };
}
function look(x0, z0, p, dent) {
  const x = x0 + MID[0], z = z0 + MID[1], grime = fbm(x * 2.1 + 9, z * 2.1, 4);
  let c = lerp3(CANVAS, DIRT, 0.02 + 0.6 * step(0.48, 0.8, grime) + 0.3 * step(0.04, 0, p.c) + 0.3 * p.crease);
  c = c.map((v) => v * (0.9 + 0.16 * noise(x * 210, z * 210)) * (1 - 0.6 * clamp01(dent * 60)) * (1 + 7 * clamp01(-dent)));
  if (p.c > 0.016 && p.c < 0.022) c = lerp3(c, DIRT, 0.7);       // (its hem)
  // Under each row, what has come off it.
  for (const [k, at, x1, gap, r, n] of [['o', ROWS.head, 1.08, 0.8, 0.2, 2], ['o', ROWS.parts, 0.86, 0.29, 0.13, 5], ['r', ROWS.pistons, 0.81, 0.262, 0.14, 6], ['o', ROWS.valves, 0.77, 0.158, 0.05, 10], ['o', ROWS.bolts, 0.79, 0.172, 0.045, 9]]) {
    const i = Math.max(0, Math.min(n - 1, Math.round((x - x1) / gap))), d = Math.hypot((x - x1 - i * gap) / (k === 'o' && n === 2 ? 2 : 1), (z - at) * (k === 'r' ? 0.62 : 1)) / r + 1.1 * (fbm(x * 8 + i * 3, z * 8, 3) - 0.5);
    if (p.on && d < 1.1) c = lerp3(c, k === 'r' ? lerp3(DEEP, THIN, d) : OIL, (k === 'r' ? 0.9 : 0.72) * step(1.1, 0.45, d));
  }
  const wet = step(-0.004, 0.012, p.s);
  if (wet > 0) {
    const fat = step(0.64, 0.7, fbm(x * 19 + 3 * fbm(z * 6, x * 6, 2), z * 30, 3)) * step(0.03, 0.1, p.s), red = lerp3(THIN, DEEP, step(0.0, 0.07, p.s));
    c = lerp3(c, lerp3(red, FAT, 0.75 * fat), wet);
  }
  return { c, wet: Math.max(0.7 * wet, 0.05), a: p.a };
}

// --- the car and the engine: one mesh. aMat what it is, aOwn where it is, aMove [how, how far, when], aPin what it goes round ------
function build() {
  const pos = [], nor = [], mats = [], move = [], pin = [], A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  let mat = PAINT, mv = [0, 0, 0], pv = [0, 0];
  const as = (m, how = [0, 0, 0], round = [0, 0]) => { mat = m; mv = how; pv = round; };
  const vert = (p, n) => { pos.push(...p); nor.push(n.x, n.y, n.z); mats.push(mat); move.push(...mv); pin.push(...pv); };
  // A flat piece through its corners, in order; `out`: roughly the way it faces.
  const face = (pts, out) => {
    N.copy(A.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2])).cross(B.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2])).normalize();
    if (N.x * out[0] + N.y * out[1] + N.z * out[2] < 0) { N.negate(); pts = [...pts].reverse(); }
    const n = N.clone(); for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) vert(p, n);
  };
  // A block about `c`, w by h by d; `top`: how much narrower it is up there. Without the sides in `no` ('b' its foot).
  const block = ([x, y, z], w, h, d, { top = 1, no = 'b', turn = 0 } = {}) => {
    const co = Math.cos(turn), si = Math.sin(turn), P = (sx, sy, sz) => { const k = sy > 0 ? top : 1, a = sx * w / 2 * k, b = sz * d / 2 * k; return [x + a * co + b * si, y + sy * h / 2, z - a * si + b * co]; }, o = (a, b) => [a * co + b * si, 0, -a * si + b * co];
    if (!no.includes('b')) face([P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], [0, -1, 0]);
    face([P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], [0, 1, 0]);
    for (const s of [-1, 1]) { face([P(s, -1, -1), P(s, -1, 1), P(s, 1, 1), P(s, 1, -1)], o(s, 0)); face([P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s)], o(0, s)); }
  };
  // Round: rings [how far along the axis, radius] from `c`, along `ax` (x, y or z); `cap`: its far end closed ('both': the near one too).
  const round = (c, ax, rings, seg, cap = 'far') => {
    const at = (k, r, a) => { const u = Math.cos(a) * r, w = Math.sin(a) * r; return ax === 'x' ? [c[0] + k, c[1] + u, c[2] + w] : ax === 'y' ? [c[0] + u, c[1] + k, c[2] + w] : [c[0] + u, c[1] + w, c[2] + k]; };
    const dir = (a) => { const u = Math.cos(a), w = Math.sin(a); return ax === 'x' ? new THREE.Vector3(0, u, w) : ax === 'y' ? new THREE.Vector3(u, 0, w) : new THREE.Vector3(u, w, 0); };
    for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < seg; s++) {
      const a = s / seg * TAU, b = (s + 1) / seg * TAU, [k0, r0] = rings[i], [k1, r1] = rings[i + 1], flat = Math.abs(k1 - k0) < 1e-4, sgn = r1 > r0 ? -1 : 1;
      if (flat) { const o = [0, 0, 0]; o[{ x: 0, y: 1, z: 2 }[ax]] = sgn * (rings[rings.length - 1][0] >= rings[0][0] ? 1 : -1); face([at(k0, r0, a), at(k0, r0, b), at(k1, r1, b), at(k1, r1, a)], o); continue; }
      const q = [[k0, r0, a], [k0, r0, b], [k1, r1, b], [k1, r1, a]], up = (ax === 'x' ? 1 : ax === 'y' ? -1 : 1) * Math.sign(k1 - k0);
      for (const j of up > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) vert(at(...q[j]), dir(q[j][2]));
    }
    const end = (k, r, s) => { const o = [0, 0, 0]; o[{ x: 0, y: 1, z: 2 }[ax]] = s; if (r > 0) face(Array.from({ length: seg }, (_, i) => at(k, r, i / seg * TAU)), o); };
    const last = rings[rings.length - 1], far = Math.sign(last[0] - rings[0][0]) || 1;
    if (cap) end(...last, far); if (cap === 'both') end(...rings[0], -far);
  };
  const hose = (pts, r, seg = 4) => { for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < seg; s++) {
    const ring = (p, a) => [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r], a = s / seg * TAU, b = (s + 1) / seg * TAU;
    face([ring(pts[i], a), ring(pts[i], b), ring(pts[i + 1], b), ring(pts[i + 1], a)], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)]);
  } };

  // The car. Along it: [x, how wide, its sill, its shoulder].
  const S = [[-3.4, 0.92, 0.4, 0.8], [-3.22, 1, 0.24, 0.86], [-2.95, 1, 0.2, 0.88], [-1.0, 1, 0.2, 0.86], [0.18, 0.98, 0.24, 0.8], [0.35, 0.92, 0.36, 0.72]];
  const side = ([x, w, lo, hi], s) => [[0.74, lo], [0.81, lo + 0.16], [0.82, lo + (hi - lo) * 0.62], [0.78, hi - 0.03], [0.71, hi]].map(([z, y]) => [x, y, CAR + s * z * w]);
  as(PAINT);
  for (const s of [-1, 1]) for (let i = 0; i < S.length - 1; i++) { const a = side(S[i], s), b = side(S[i + 1], s); for (let j = 0; j < 4; j++) face([a[j], b[j], b[j + 1], a[j + 1]], [0, j === 3 ? 1 : 0.1, s]); }
  const across = (i, j) => [side(S[i], -1)[j], side(S[i], 1)[j]];
  for (const [i, o] of [[0, -1], [5, 1]]) for (let j = 0; j < 4; j++) { const [a, b] = across(i, j), [c, d] = across(i, j + 1); face([a, b, d, c], [o, 0, 0]); }
  for (const [i, j] of [[0, 1], [1, 2], [4, 5]]) { const [a, b] = across(i, 4), [c, d] = across(j, 4); face([a, b, d, c], [0, 1, 0]); }
  // Its roof, and the glass all round under it.
  const R = (x, z, y = 1.3) => [x, y, CAR + z], roof = [R(-1.56, -0.55), R(-1.56, 0.55), R(-2.46, 0.55), R(-2.46, -0.55)], foot = [R(-1.0, -0.7, 0.86), R(-1.0, 0.7, 0.86), R(-2.95, 0.71, 0.88), R(-2.95, -0.71, 0.88)];
  face(roof, [0, 1, 0]);
  for (let i = 0; i < 4; i++) {
    const a = foot[i], b = foot[(i + 1) % 4], c = roof[(i + 1) % 4], d = roof[i], o = [[1, 0.3, 0], [0, 0.3, 1], [-1, 0.3, 0], [0, 0.3, -1]][i], P = (u, v) => { const l = (k) => mix(mix(a[k], b[k], u), mix(d[k], c[k], u), v) + o[k] * 0.006; return [l(0), l(1), l(2)]; };
    as(PAINT); face([a, b, c, d], o); as(GLASS);
    for (const [u, v] of i % 2 ? [[0.07, 0.5], [0.55, 0.93]] : [[0.05, 0.95]]) face([P(u, 0.08), P(v, 0.08), P(v, 0.9), P(u, 0.9)], o);
  }
  // The bay: its walls, its floor, what is left in it.
  as(DARK);
  const bay = (x, y, z) => [x, y, CAR + z * 0.6];
  face([bay(-1, 0.84, -1), bay(-1, 0.84, 1), bay(-1, 0.24, 1), bay(-1, 0.24, -1)], [1, 0, 0]); face([bay(0.18, 0.79, -1), bay(0.18, 0.79, 1), bay(0.18, 0.24, 1), bay(0.18, 0.24, -1)], [-1, 0, 0]); face([bay(-1, 0.24, -1), bay(0.18, 0.24, -1), bay(0.18, 0.24, 1), bay(-1, 0.24, 1)], [0, 1, 0]);
  for (const s of [-1, 1]) { as(DARK); face([bay(-1, 0.84, s), bay(0.18, 0.79, s), bay(0.18, 0.24, s), bay(-1, 0.24, s)], [0, 0, -s]); round([-0.5, 0.25, CAR + s * 0.5], 'y', [[0, 0.16], [0.44, 0.11]], 6); as(PAINT); face([[-1, 0.86, CAR + s * 0.71], [0.18, 0.8, CAR + s * 0.696], bay(0.18, 0.8, s), bay(-1, 0.86, s)], [0, 1, 0]); }
  as(RUBBER); for (const [x, z, l, k] of [[-0.9, -0.3, 0.42, 0.1], [-0.88, 0.22, 0.34, -0.06], [0.08, 0.1, 0.4, -0.12]]) hose([[x, 0.76, CAR + z], [x + k, 0.74, CAR + z + 0.03], [x + k * 1.5, 0.76 - l, CAR + z + 0.05]], 0.022, 3);
  as(ALLOY); for (const z of [-0.32, 0.38]) block([-0.42, 0.34, CAR + z], 0.2, 0.08, 0.1);      // (what it was bolted to)
  // The hood, up, and the rod that holds it.
  const lid = (u, z, dy = 0) => [-0.99 + 0.62 * u - dy * 0.8, 0.88 + 0.98 * u + dy * 0.5, CAR + z * (0.7 - 0.03 * u)];
  as(PAINT); face([lid(0, -1, 0.025), lid(0, 1, 0.025), lid(1, 1, 0.025), lid(1, -1, 0.025)], [-1, 0.6, 0]); face([lid(1, -1), lid(1, 1), lid(1, 1, 0.025), lid(1, -1, 0.025)], [0.5, 1, 0]); for (const s of [-1, 1]) face([lid(0, s), lid(1, s), lid(1, s, 0.025), lid(0, s, 0.025)], [0, 0, s]);
  as(DARK); face([lid(0, -1), lid(0, 1), lid(1, 1), lid(1, -1)], [1, -0.6, 0]);
  as(ALLOY); hose([[0.1, 0.78, CAR - 0.56], [-0.47, 1.66, CAR - 0.56]], 0.008, 3);
  // Bumpers, grille, lamps, wheels.
  as(CHROME); block([0.4, 0.44, CAR], 0.08, 0.12, 1.56, { no: '' }); block([-3.44, 0.48, CAR], 0.08, 0.12, 1.56, { no: '' });
  as(GRILLE); face([[0.357, 0.53, CAR - 0.42], [0.357, 0.53, CAR + 0.42], [0.357, 0.7, CAR + 0.42], [0.357, 0.7, CAR - 0.42]], [1, 0, 0]);
  for (const s of [-1, 1]) {
    as(CHROME); round([0.35, 0.61, CAR + s * 0.57], 'x', [[0, 0.105], [0.03, 0.1]], 10, ''); as(LAMP); round([0.362, 0.61, CAR + s * 0.57], 'x', [[0, 0.098]], 10);
    as(TAIL); face([[-3.408, 0.56, CAR + s * 0.42], [-3.408, 0.56, CAR + s * 0.66], [-3.408, 0.7, CAR + s * 0.66], [-3.408, 0.7, CAR + s * 0.42]], [-1, 0, 0]);
    for (const x of [-0.42, -2.78]) {
      const z = CAR + s * 0.6; as(DARK); face(Array.from({ length: 8 }, (_, i) => { const a = i / 7 * Math.PI, y = 0.3 + Math.sin(a) * 0.37; return [x + Math.cos(a) * 0.37, y, CAR + s * (y < 0.4 ? 0.819 : 0.829)]; }), [0, 0, s]);
      as(RUBBER); round([x, 0.3, z], 'z', [[0, 0.3], [s * 0.225, 0.3], [s * 0.235, 0.19]], 9, ''); as(CHROME); round([x, 0.3, z + s * 0.235], 'z', [[0, 0.19], [s * 0.012, 0.07]], 6);
    }
  }

  // The engine, on two timbers: wider at the foot. Everything of it shakes (1). Its open face is up, its fan toward the road.
  const [bx, bz] = BLOCK, L = 0.43;
  as(WOOD); for (const z of [-0.28, 0.28]) block([bx, 0.055, bz + z], 0.66, 0.09, 0.11);
  const shake = [1, 0, 0], cut = [[-0.2, 0.1], [-0.25, 0.27], [-0.17, 0.35], [-0.17, TOP], [0.17, TOP], [0.17, 0.35], [0.25, 0.27], [0.2, 0.1]];
  as(IRON, shake);
  for (let i = 0; i < 7; i++) { const [x0, y0] = cut[i], [x1, y1] = cut[i + 1]; face([[bx + x0, y0, bz - L], [bx + x0, y0, bz + L], [bx + x1, y1, bz + L], [bx + x1, y1, bz - L]], [y1 - y0 || 0, i === 3 ? 1 : 0, 0].map((v, k) => (k ? v : i < 3 ? -1 : i > 3 ? 1 : 0))); }
  for (const s of [-1, 1]) for (const [a, b, c, d] of [[0, 1, 6, 7], [1, 2, 5, 6], [2, 3, 4, 5]]) face([a, b, c, d].map((i) => [bx + cut[i][0], cut[i][1], bz + s * L]), [0, 0, s]);
  // Six cylinders: a collar each, and what is in them, going up and down (2).
  for (let i = 0; i < 6; i++) {
    const z = bz - 0.345 + i * 0.138, when = [0, 4, 2, 5, 1, 3][i] / 6;
    as(ALLOY, shake); round([bx, TOP, z], 'y', [[0, 0.064], [0.03, 0.062], [0.03, 0.052]], 7, '');
    as(RED, [2, 0.022, when]); round([bx, TOP + 0.014, z], 'y', [[0, 0.056]], 7);
  }
  as(ALLOY, shake); block([bx, 0.36, bz + L + 0.02], 0.3, 0.46, 0.04, { top: 0.9 }); block([bx + 0.24, 0.4, bz + 0.26], 0.13, 0.13, 0.2, { no: '' });
  // Its pulleys and its fan go round (3); the belt over them.
  const zf = bz + L + 0.05, W3 = [[0, 0.22, 0.1, 1], [0, 0.5, 0.075, 1.33], [0.24, 0.41, 0.05, 2]];
  for (const [x, y, r, k] of W3) { as(CHROME, [3, k, 0], [bx + x, y]); round([bx + x, y, zf], 'z', [[0, r], [0.035, r]], 9); }
  as(RUBBER, shake); { const T = [[-0.1, 0.2], [-0.078, 0.5], [0, 0.58], [0.07, 0.55], [0.28, 0.44], [0.285, 0.38], [0.06, 0.13], [-0.06, 0.13]]; T.forEach(([x, y], i) => { const [x1, y1] = T[(i + 1) % T.length]; face([[bx + x, y, zf + 0.006], [bx + x1, y1, zf + 0.006], [bx + x1, y1, zf + 0.03], [bx + x, y, zf + 0.03]], [x + x1 - 0.1, y + y1 - 0.7, 0]); }); }
  as(ALLOY, [3, 1.33, 0], [bx, 0.5]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, P = (r, w, dz) => [bx + Math.cos(a + w) * r, 0.5 + Math.sin(a + w) * r, zf + 0.06 + dz]; face([P(0.05, -0.3, 0), P(0.05, 0.3, 0.02), P(0.25, 0.2, 0.045), P(0.25, -0.2, -0.01)], [0, 0, 1]); }

  // The rows. On the cover, each thing square to the next, the biggest first. They tremble (4); the pistons go to and fro (5).
  const y = 0.02, rest = (i) => [4, 0.004, i * 0.37];
  as(IRON, rest(1)); block([1.08, y + 0.06, ROWS.head], 0.74, 0.12, 0.2); as(CHROME, rest(1)); for (let i = 0; i < 6; i++) face([[0.77 + i * 0.123, y + 0.0805, ROWS.head + 0.103], [0.83 + i * 0.123, y + 0.0805, ROWS.head + 0.103], [0.83 + i * 0.123, y + 0.03, ROWS.head + 0.103], [0.77 + i * 0.123, y + 0.03, ROWS.head + 0.103]], [0, 0, 1]);
  as(PAINT, rest(2)); block([1.88, y + 0.05, ROWS.head], 0.66, 0.1, 0.17, { top: 0.86 });
  as(ALLOY, rest(3)); round([0.86, y, ROWS.parts], 'y', [[0, 0.16], [0.075, 0.16], [0.085, 0.13]], 8); as(DARK, rest(3)); round([0.86, y + 0.086, ROWS.parts], 'y', [[0, 0.05]], 7);
  as(ALLOY, rest(4)); block([1.19, y + 0.05, ROWS.parts], 0.15, 0.1, 0.13); round([1.19, y + 0.1, ROWS.parts], 'y', [[0, 0.055], [0.05, 0.062]], 8);
  as(IRON, rest(5)); round([1.4, y + 0.07, ROWS.parts], 'x', [[0, 0.07], [0.19, 0.07]], 9, 'both'); as(CHROME, rest(5)); round([1.6, y + 0.07, ROWS.parts], 'x', [[0, 0.045], [0.025, 0.045]], 8);
  as(PAINT, rest(6)); round([1.78, y, ROWS.parts], 'y', [[0, 0.05], [0.14, 0.05]], 9); as(RUBBER, rest(7)); round([2.02, y, ROWS.parts], 'y', [[0, 0.055], [0.06, 0.055], [0.1, 0.03]], 8);
  for (let i = 0; i < 6; i++) {
    const x = 0.81 + i * 0.262, z = ROWS.pistons, when = [0, 4, 2, 5, 1, 3][i] / 6;
    as(ALLOY, [5, 0.045, when]); round([x, y + 0.058, z - 0.04], 'z', [[0, 0.057], [-0.11, 0.057]], 6); as(IRON, [5, 0.045, when]); block([x, y + 0.035, z + 0.06], 0.035, 0.03, 0.2); round([x, y + 0.015, z + 0.18], 'y', [[0, 0.046], [0.035, 0.046]], 7); as(DARK, [5, 0.045, when]); round([x, y + 0.052, z + 0.18], 'y', [[0, 0.027]], 5);
  }
  for (let i = 0; i < 10; i++) { const x = 0.77 + i * 0.158, z = ROWS.valves; as(ALLOY, rest(i)); round([x, y + 0.03, z - 0.07], 'z', [[0, 0.034], [0.025, 0.008]], 6, ''); round([x, y + 0.03, z - 0.07], 'z', [[0, 0.034]], 6); face([[x - 0.008, y + 0.032, z - 0.05], [x + 0.008, y + 0.032, z - 0.05], [x + 0.008, y + 0.008, z + 0.13], [x - 0.008, y + 0.008, z + 0.13]], [0, 1, 0]); }
  for (let i = 0; i < 9; i++) { const k = 1 - i * 0.07; as(CHROME, rest(i + 3)); round([0.79 + i * 0.172, y, ROWS.bolts], 'y', [[0, 0.036 * k], [0.03 * k, 0.036 * k]], 6); as(IRON, rest(i + 3)); round([0.79 + i * 0.172, y + 0.03 * k, ROWS.bolts], 'y', [[0, 0.016 * k], [0.09 * k, 0.014 * k]], 3); }

  const g = new THREE.BufferGeometry(), put = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  put('position', pos, 3); put('aOwn', [...pos], 3); put('normal', nor, 3); put('aMat', mats, 1); put('aMove', move, 3); put('aPin', pin, 2);
  return g;
}

const NOISE = `float h3( vec3 p ) { return fract( sin( dot( p, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.55 ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;
function metal(u) {
  const mat = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#b9b4a8', shininess: 38, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aOwn, aMove; attribute float aMat; attribute vec2 aPin;
uniform float uTurn, uRun; varying vec3 vOwn, vFace; varying float vMat;`).replace('#include <begin_vertex>', `#include <begin_vertex>
  vOwn = aOwn; vFace = normal; vMat = aMat;
  if ( aMove.x > 0.5 ) {
    float a = uTurn + aMove.z * 6.2832, shiver = sin( uTurn * 3.0 + aMove.z * 9.0 );
    if ( aMove.x < 3.5 ) transformed += vec3( 0.005 * sin( uTurn * 3.0 ), 0.004 * sin( uTurn * 3.0 + 1.0 ), 0.0 ) * uRun;
    if ( aMove.x > 1.5 && aMove.x < 2.5 ) transformed.y += aMove.y * sin( a ) * min( uRun, 1.5 ) * 0.6;
    if ( aMove.x > 2.5 && aMove.x < 3.5 ) { float s = sin( - uTurn * aMove.y ), c = cos( uTurn * aMove.y ); vec2 o = aOwn.xy - aPin; transformed.xy += vec2( c * o.x - s * o.y, s * o.x + c * o.y ) - o; }
    if ( aMove.x > 3.5 && aMove.x < 4.5 ) transformed.xz += aMove.y * vec2( shiver, 0.6 * sin( uTurn * 3.0 + aMove.z * 5.0 ) ) * uRun;
    if ( aMove.x > 4.5 ) transformed.z += aMove.y * ( 1.0 + sin( a ) ) * min( uRun, 1.3 );
  }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uSpot; uniform float uBase, uLamps, uTurn; varying vec3 vOwn, vFace; varying float vMat; float gloss;
${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vOwn, c; float rough = 0.6 * n3( p * 5.0 ) + 0.4 * n3( p * 17.0 ), fine = n3( p * 70.0 ); gloss = 0.1;
    int m = int( vMat + 0.5 );
    if ( m == 0 ) {
      // Paint gone dull, a stripe of trim, the doors' edges, rust from the bottom up and wherever water sat.
      c = mix( vec3( 0.16, 0.19, 0.135 ), vec3( 0.235, 0.245, 0.185 ), rough ) * ( 0.9 + 0.2 * fine ); gloss = 0.35;
      float flank = step( 0.7, abs( p.z + 1.6 ) ) * step( p.x, 0.3 ) * step( abs( p.z + 1.6 ), 0.9 );
      float seam = min( min( abs( p.x + 1.12 ), abs( p.x + 2.2 ) ), 1.0 );
      c *= 1.0 - 0.75 * flank * step( p.y, 1.4 ) * step( 0.27, p.y ) * smoothstep( 0.012, 0.004, seam );
      c = mix( c, vec3( 0.33, 0.32, 0.29 ), flank * smoothstep( 0.012, 0.008, abs( p.y - 0.6 ) ) );
      float rust = smoothstep( 0.52, 0.66, rough + 0.42 * smoothstep( 0.5, 0.2, p.y ) * step( p.x, 0.5 ) + 0.1 * fine - 0.04 );
      c = mix( c, mix( vec3( 0.14, 0.05, 0.02 ), vec3( 0.05, 0.022, 0.012 ), fine ), rust ); gloss *= 1.0 - rust;
      c = mix( c, vec3( 0.1, 0.085, 0.065 ), 0.5 * smoothstep( 0.55, 0.22, p.y ) * step( p.x, 0.5 ) );
    } else if ( m == 1 ) { c = mix( vec3( 0.012, 0.015, 0.018 ), vec3( 0.075, 0.073, 0.065 ), smoothstep( 0.35, 0.8, rough ) * 0.6 ); gloss = 1.1; }
    else if ( m == 2 ) { c = mix( vec3( 0.15, 0.15, 0.147 ), vec3( 0.1, 0.07, 0.05 ), 0.6 * smoothstep( 0.5, 0.8, rough ) ) * ( 0.85 + 0.25 * n3( p * 60.0 ) ); gloss = 1.5; }
    else if ( m == 3 ) { c = vec3( 0.022, 0.021, 0.02 ) * ( 0.7 + 0.8 * rough ); gloss = 0.18; }
    else if ( m == 4 ) { c = mix( vec3( 0.085, 0.082, 0.078 ), vec3( 0.13, 0.065, 0.035 ), smoothstep( 0.45, 0.75, rough ) ) * ( 0.75 + 0.5 * fine ); gloss = 0.4; }
    else if ( m == 5 ) { c = mix( vec3( 0.12, 0.118, 0.11 ), vec3( 0.045, 0.036, 0.028 ), 0.85 * smoothstep( 0.4, 0.8, rough ) ) * ( 0.84 + 0.24 * n3( p * vec3( 90.0, 14.0, 90.0 ) ) ); gloss = 0.8; }
    else if ( m == 6 ) { c = vec3( 0.5, 0.46, 0.34 ); gloss = 1.0; }
    else if ( m == 7 ) { c = mix( vec3( 0.1, 0.008, 0.006 ), vec3( 0.28, 0.17, 0.115 ), 0.8 * smoothstep( 0.6, 0.72, n3( p * 38.0 + vec3( 0.0, uTurn * 0.05, 0.0 ) ) ) ); gloss = 2.2; }
    else if ( m == 8 ) { c = vec3( 0.03, 0.028, 0.025 ) * ( 0.5 + rough ); c = mix( c, vec3( 0.075, 0.035, 0.018 ), 0.6 * smoothstep( 0.5, 0.75, rough ) ); }
    else if ( m == 9 ) c = mix( vec3( 0.16, 0.105, 0.06 ), vec3( 0.06, 0.04, 0.025 ), n3( p * vec3( 9.0, 60.0, 60.0 ) ) );
    else if ( m == 10 ) { c = mix( vec3( 0.012 ), vec3( 0.3, 0.3, 0.28 ), step( 0.62, fract( p.y * 32.0 ) ) ); gloss = 0.7; }
    else { c = vec3( 0.17, 0.015, 0.01 ); gloss = 0.8; }
    // What comes over the top of the cylinders runs down the block.
    if ( ( m == 4 || m == 5 ) && abs( p.z + 1.5 ) < 0.52 && p.y > 0.08 && p.x > 1.1 && p.x < 1.75 ) {
      float side = abs( vFace.x ) > 0.5 ? p.z : p.x, run = n3( vec3( side * 26.0, p.y * 1.4, 2.0 ) ) + 0.35 * n3( vec3( side * 60.0, p.y * 3.0, 7.0 ) );
      float red = abs( vFace.y ) > 0.9 ? smoothstep( 0.35, 0.5, rough + 0.1 ) : smoothstep( 0.66, 0.74, run * ( 0.5 + 0.8 * p.y ) );
      c = mix( c, mix( vec3( 0.06, 0.006, 0.005 ), vec3( 0.2, 0.125, 0.085 ), 0.5 * smoothstep( 0.66, 0.78, n3( p * 30.0 ) ) ), red ); gloss = mix( gloss, 2.0, red );
    }
    diffuseColor.rgb = c;
  }`).replace('#include <specularmap_fragment>', 'float specularStrength = gloss;').replace('#include <emissivemap_fragment>', `
  vec2 off = vOwn.xz - uSpot.xy; vec3 up = normalize( vFace );
  // Its own lamps, on what lies in front of it.
  float shone = 0.0; for ( int i = 0; i < 2; i ++ ) { vec3 l = vec3( 0.4, 0.61, i == 0 ? -2.17 : -1.03 ) - vOwn; float d = length( l ); shone += step( l.x, 0.0 ) * smoothstep( 0.35, 0.8, - l.x / d ) * ( 0.25 + 0.75 * max( 0.0, dot( up, l / d ) ) ) / ( 0.4 + d * d ); }
  totalEmissiveRadiance += diffuseColor.rgb * ( vec3( 0.34 * uBase ) + vec3( 1.0, 0.72, 0.38 ) * shone * uLamps * 1.5 + vec3( 1.0, 0.9, 0.74 ) * uSpot.z * ( 0.4 + 0.6 * abs( normalize( vNormal ).z ) ) * exp( - dot( off, off ) * 1.7 ) );
  if ( vMat > 5.5 && vMat < 6.5 ) totalEmissiveRadiance += vec3( 1.0, 0.72, 0.36 ) * uLamps * 1.3;
  if ( vMat > 10.5 ) totalEmissiveRadiance += vec3( 0.35, 0.01, 0.005 ) * uLamps;`);
  };
  mat.customProgramCacheKey = () => 'clue-engine';
  return mat;
}
// The lamps' light on the road, weak and yellow, and the haze about each.
function beams(u) {
  const g = new THREE.BufferGeometry(), pos = [], at = [], idx = [], NX = 3, NZ = 3;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { pos.push(0.45 + i / NX * 2.6, 0.035, CAR - 0.85 + j / NZ * 1.7); at.push(i / NX, j / NZ * 2 - 1, 0); if (i < NX && j < NZ) { const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); } }
  for (const s of [-1, 1]) { const b = pos.length / 3; for (const [y, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { pos.push(0.4, 0.61 + y * 0.32, CAR + s * 0.57 + z * 0.32); at.push(y, z, 1); } idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffbf6b', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLamps = u.uLamps;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aAt; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = aAt;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uLamps;').replace('#include <color_fragment>', `#include <color_fragment>
  { float a; if ( vAt.z > 0.5 ) a = 0.55 * pow( max( 0.0, 1.0 - length( vAt.xy ) ), 2.2 );
    else { float w = 0.1 + 0.3 * vAt.x; a = 0.0; for ( int i = 0; i < 2; i ++ ) { float d = ( vAt.y - ( i == 0 ? -0.67 : 0.67 ) * 0.95 ) / w; a += exp( - d * d ); } a *= 0.17 * smoothstep( 0.0, 0.18, vAt.x ) * smoothstep( 1.0, 0.25, vAt.x ) * smoothstep( 1.0, 0.8, abs( vAt.y ) ); }
    diffuseColor.a = a * uLamps; }`);
  };
  mat.customProgramCacheKey = () => 'clue-engine-beams';
  return { g, mat };
}

export const runningEngine = {
  full: true,
  along: true,      // (the car is parked along the street...)
  tail: true,       // (...its tail, the clue's -x, where the road goes on)
  clears: () => [[-2.9, CAR, 1], [-1.9, CAR, 1], [-0.9, CAR, 1], [0.2, CAR, 1], [1.4, -1.5, 1], [1.4, -0.4, 1], [1.4, 0.7, 0.9]],
  paint() {},
  prop(k, P, c) {
    const baked = k.bake('runningEngine', () => bakeRelief({ w: W, d: D, px: 286, sample: ground, surface: look })), base = k.ground(reliefMaterial(baked, { shine: 0.9, lift: 0.3 })), b = base.userData.beat;
    const g0 = reliefGeometry(baked, { nx: 7, nz: 11, sample: ground, alpha: (x, z) => ground(x, z).a }); g0.translate(MID[0], 0, MID[1]); k.lay(P, g0, base).receiveShadow = true;
    const u = { uTurn: { value: 0 }, uRun: { value: 1 }, uLamps: { value: 1 }, uSpot: { value: new THREE.Vector3() }, uBase: { value: 1 } };
    const all = k.lay(P, build(), k.ground(metal(u))); all.castShadow = all.receiveShadow = true;
    const shine = beams(u), glow = k.lay(P, shine.g, k.ground(shine.mat)); glow.renderOrder = 6;
    // (For whoever finds it: along is ahead of them, right to their right. They come over the road to the side of it, by the open hood.)
    const spot = (x, z, y) => [-z, x, y];
    const show = c.show = { beat: null, frame: 'trail', way: Math.PI / 2, prints: [[0.72, -0.16]], zoom: 0, run: 1, lamps: 1, bay: spot(-0.3, CAR + 0.05, 0.4), row: spot(1.4, ROWS.pistons, 0.06), bolts: spot(0.95, ROWS.bolts, 0.05), block: spot(BLOCK[0], BLOCK[1], TOP), close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, a, lit) { u.uSpot.value.set(right, -along, 0.95 * a); u.uBase.value = lit; b.uTorch.value.set(right - MID[0], -along - MID[1], 0.6 * a); b.uLamp.value.set(0, 0.45, 0.9); b.uLift.value = 0.3 * lit; } };
    let was = null;
    return (t) => {
      const dt = was === null ? 0 : Math.max(0, Math.min(0.1, t - was)); was = t;
      let run = show.run, lamps = show.lamps;
      if (show.beat === null) {
        const s = t % EVERY - 9, out = step(0, 0.25, s) * (s < 2 ? 1 : 0), go = s > 2 ? Math.exp(-(s - 2) * 1.3) : 0;
        run = (1 - out) * (1 + 1.3 * go); lamps = (1 - out) * (0.85 + 0.9 * go);
        u.uSpot.value.set(0, 0, 0); u.uBase.value = 1; b.uTorch.value.set(0.2, -0.6, 0.12 * lamps); b.uLamp.value.set(-0.6, 0, 0.5); b.uLift.value = 0.3;
      }
      u.uTurn.value = (u.uTurn.value + dt * 7.5 * run) % (TAU * 300); u.uRun.value = Math.min(1.8, run); u.uLamps.value = lamps * (0.94 + 0.06 * Math.sin(u.uTurn.value * 3));
    };
  },
};
