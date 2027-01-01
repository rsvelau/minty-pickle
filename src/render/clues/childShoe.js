// CH A Child's Shoe (redesigned 2027-01-01). A child got up in the night and walked out of the front door, one shoe on and one
// foot bare, and let go of everything on the way: a blanket, then a toy rabbit dragged along by its ear. They stood still, both
// feet together; and there the tracks end, and the shoe stands, laces still tied. Nobody untied it, and nothing leads away.
// What is wrong: there are others. Old ones, of every kind, standing in the mud beyond it, all pointing the
// same way: away from home. Whoever finds the clue sees each of them once their light has reached it; and from then on they all stand there.
//
// True of every holder (each of them takes children): no water, no candy, no song, nothing of who was waiting. No blood.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';
import { GROUNDS } from './pawprints.js';

const W = 6.7, D = 4.4;                      // metres, at true size; home is at -x
const SHOE = [0.55, 0.1], TOY = [-0.5, -0.5], BLANKET = [-1.95, 0.62];
const rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

// The tracks: [x, z, turn, shod]. A child's steps, not quite straight, till both feet are together.
const wander = (x) => 0.1 * Math.sin(x * 1.3 + 0.4);
const PRINTS = [...Array.from({ length: 9 }, (_, i) => { const x = -3.05 + i * 0.385, s = (i + 1) % 2; return [x, wander(x) + (s ? 0.085 : -0.085), 0.07 * (s ? -1 : 1) + 0.1 * (rnd(i, 3) - 0.5), s]; }), [SHOE[0], SHOE[1] - 0.17, 0.06, 0]];
// Where the rabbit's feet dragged, till they let go of it.
const dragZ = (x) => -0.34 + wander(x) + 0.09 * (fbm(x * 1.4 + 3, 2, 2) - 0.5) - 0.12 * step(-1.2, -0.6, x);

function sculpt(x, z) {
  const m = 1.15 - Math.hypot((x - 0.1) / 3.4, z / 1.75) + 1.25 * (fbm(x * 0.9 + 12, z * 1.1 + 4, 4) - 0.5);       // above 0: mud
  const off = Math.abs(z - dragZ(x)) / 0.07 + (fbm(x * 7, z * 7, 2) - 0.5) * 0.9, on = step(-3.3, -2.9, x) * step(-0.55, -0.75, x);
  const sink = (1 - step(0.4, 1.1, off)) * on * (0.55 + 0.45 * noise(x * 3, 4)), rim = Math.exp(-(((off - 1.5) / 0.4) ** 2)) * on;
  // Rain stands in the low places.
  const low = step(0.47, 0.36, fbm(x * 1.5 + 50, z * 1.9 + 21, 3)) * step(0.15, 0.5, m) * step(0.3, 0.55, Math.abs(z - wander(x)));
  const bank = step(0, 0.4, m), edge = step(0, 0.3, W / 2 - Math.abs(x)) * step(0, 0.3, D / 2 - Math.abs(z));
  const h = mix(0.005 + bank * (0.012 + 0.012 * fbm(x * 2, z * 2, 2) + 0.016 * (fbm(x * 8, z * 8, 3) - 0.5) + 0.012 * rim - 0.012 * sink), 0.006, low);
  return { h, sink, low, a: edge * Math.max(bank * 0.94, sink * 0.6) };
}
// (What stands in it stands on the top of it.)
const over = (x, z) => 0.002 + Math.max(...[[0, 0], [0.1, 0.03], [-0.1, 0.03], [0.1, -0.03], [-0.1, -0.03]].map(([p, q]) => sculpt(x + p, z + q).h));
const MUD = lin('#43382b'), DARK = lin('#1d1813'), PALE = lin('#6a5a45'), SKY = lin('#161d24'), RAIN = lin('#3f474d');
function surface(x, z, s, dent) {
  const grain = fbm(x * 15, z * 15, 2), leaf = 0.6 * step(0.8, 0.84, noise(x * 9 + 40, z * 13 + 7)) * (1 - s.low);
  let c = lerp3(DARK, MUD, 0.35 + grain * 0.75 - dent * 14); c = lerp3(c, PALE, 0.5 * clamp01(-dent * 30)); c = lerp3(c, DARK, s.sink * 0.6);
  c = lerp3(lerp3(c, lin('#4a2c17'), leaf * 0.7), SKY, s.low * 0.85);
  return { c: c.map((n) => n * (1 - 0.5 * clamp01(dent * 20))), wet: clamp01(0.16 + 0.25 * s.sink + 0.7 * s.low + (grain - 0.5) * 0.3), a: s.a };
}

// One bare foot and one shoe's sole, pressed in mud, each half of a picture of its own (they are far too small for the ground's).
const FW = 0.3, FD = 0.3;
const oval = (x, z, cx, cz, a, b) => Math.hypot((x - cx) / a, (z - cz) / b);
function foot(x, z0) {
  const shod = z0 > 0, z = shod ? z0 - FD / 4 : z0 + FD / 4, w = (noise(x * 60, z0 * 60) - 0.5) * 0.18;
  let d;
  if (shod) {
    d = Math.min(oval(x, z, -0.06, 0, 0.035, 0.03), oval(x, z, 0.045, -0.003, 0.055, 0.037), Math.max(Math.abs(x) / 0.07, Math.abs(z) / 0.024));
  } else {
    d = Math.min(oval(x, z, -0.066, 0, 0.026, 0.023), oval(x, z, 0.035, 0, 0.03, 0.033), oval(x, z, -0.015, -0.011, 0.055, 0.015));
    [[0.083, 0.021, 0.013], [0.085, 0.003, 0.0095], [0.08, -0.0115, 0.0085], [0.072, -0.0235, 0.008], [0.06, -0.0335, 0.0075]].forEach(([tx, tz, r]) => { d = Math.min(d, oval(x, z, tx, tz, r, r * 0.85)); });
  }
  d += w;
  const sink = 1 - step(0.72, 1.06, d), tread = shod ? 0.5 * step(0.35, 0.65, Math.abs(((x * 75 + Math.abs(z) * 40) % 1 + 1) % 1 - 0.5) * 2) : 0.12 * noise(x * 90, z * 90);
  const rim = Math.exp(-(((d - 1.28) / 0.2) ** 2)) * noise(x * 40 + 9, z0 * 40);
  return { h: 0.01 - 0.01 * sink * (1 - tread) + 0.006 * rim, sink, a: Math.max(sink * 0.97, rim * 0.8) };
}
const footSurface = (x, z, s, dent) => ({ c: lerp3(lerp3(DARK, lerp3([0.006, 0.005, 0.004], RAIN, step(0.55, 0.95, s.sink) * (0.55 + 0.6 * noise(x * 30, z * 30))), step(0.1, 0.4, s.sink)), PALE, clamp01(-dent * 130) * 0.9), wet: 0.5, a: s.a });

// --- what was let go of: one mesh, its colours in its corners -----------------------------------------------------------------
function maker() {
  const pos = [], col = [], off = [], mid = [0, 0, 0], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const tri = (a, b, c, hex, k = 1) => { for (const p of [a, b, c]) { const s = typeof k === 'function' ? k(p) : k; tint.set(hex).multiplyScalar(s); v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b); off.push((v.x - mid[0]) * mid[2], v.y * mid[2], (v.z - mid[1]) * mid[2]); } };
  const quad = (a, b, c, d, hex, k) => { tri(a, b, c, hex, k); tri(a, c, d, hex, k); };
  return {
    M, tri, quad,
    about(x, z, k) { mid.splice(0, 3, x, z, k); },      // (what comes next is drawn larger on the board, by `k` of uGrown, about here)
    solid(g, hex, k) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, at = (i) => [p.getX(i), p.getY(i), p.getZ(i)]; for (let i = 0; i < p.count; i += 3) tri(at(i), at(i + 1), at(i + 2), hex, k); },
    ribbon(list, w, hex, k) { for (let i = 1; i < list.length; i++) { const [a, b] = [list[i - 1], list[i]]; quad([a[0], a[1], a[2] - w], [b[0], b[1], b[2] - w], [b[0], b[1] + w * 0.5, b[2] + w], [a[0], a[1] + w * 0.5, a[2] + w], hex, k); } },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3)); g.computeVertexNormals(); return g; },
  };
}
// A child's shoe, heel at -x, 19 cm. `tall`: how high it comes up at the ankle; `fine`: the one they pick up.
function shoe(o, { body, sole, trim, tall = 1, fine = false }) {
  const S = fine ? [[-0.095, 0.014, 0.072], [-0.088, 0.03, 0.078], [-0.06, 0.035, 0.076], [-0.03, 0.034, 0.07], [-0.002, 0.034, 0.064], [0.025, 0.037, 0.054], [0.052, 0.039, 0.043], [0.076, 0.033, 0.035], [0.092, 0.019, 0.026], [0.097, 0.004, 0.018]]
    : [[-0.095, 0.02, 0.072], [-0.06, 0.035, 0.076], [-0.002, 0.034, 0.064], [0.052, 0.039, 0.042], [0.096, 0.01, 0.022]];
  const N = fine ? 5 : 2, open = fine ? 4 : 2, base = 0.018;
  // The mud it stood in, up its sides; worn, and blotched with damp.
  const worn = (p) => (0.55 + 0.6 * noise(p[0] * 60 + 3, p[1] * 50 + p[2] * 30)) * mix(0.35, 1, step(0.016, 0.05, p[1]));
  const ring = ([x, w, h], j, s) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N, H = (h - base) * (j < open ? tall : 1); return j < open ? [x, base + H * t, s * w * (1 - 0.3 * t * t)] : [x, base + H * Math.sin(t * Math.PI / 2), s * w * Math.cos(t * Math.PI / 2) ** 0.75]; });
  const heel = [ring(S[0], 0, -1), ring(S[0], 0, 1)], hx = S[0][0];
  for (let i = 0; i < N; i++) o.quad(heel[0][i], heel[0][i + 1], heel[1][i + 1], heel[1][i], fine && i === N - 1 ? trim : body, worn);
  o.quad([hx * 1.02, 0, -S[0][1] - 0.003], [hx * 1.02, base + 0.003, -S[0][1] - 0.003], [hx * 1.02, base + 0.003, S[0][1] + 0.003], [hx * 1.02, 0, S[0][1] + 0.003], sole, worn);
  for (const s of [-1, 1]) {
    for (let j = 0; j < S.length - 1; j++) {
      const a = ring(S[j], j, s), b = ring(S[j + 1], j + 1, s), cap = fine && j >= 6;
      for (let i = 0; i < N; i++) o.quad(a[i], b[i], b[i + 1], a[i + 1], cap ? sole : fine && i === N - 1 && j < open ? trim : body, worn);
      const e = (q) => [[q[0] * 1.02, 0, s * (q[1] + 0.003)], [q[0] * 1.02, base + 0.003, s * (q[1] + 0.003)]], [p0, p1] = e(S[j]), [q0, q1] = e(S[j + 1]);
      o.quad(p0, q0, q1, p1, sole, worn);
      // Inside it: dark.
      if (j < open) { const y = (q, n) => base + (q[2] - base) * (n < open ? tall : 1) * 0.72; o.quad([S[j][0], y(S[j], j), 0], [S[j + 1][0], y(S[j + 1], j + 1), 0], [S[j + 1][0], y(S[j + 1], j + 1), s * S[j + 1][1] * 0.8], [S[j][0], y(S[j], j), s * S[j][1] * 0.8], '#0a0807'); }
    }
  }
  if (!fine) { o.quad([0.0, 0.066, -0.016], [0.045, 0.049, -0.018], [0.045, 0.049, 0.018], [0.0, 0.066, 0.016], trim, worn); return; }
  // Its tongue, its laces across, and the bow: still tied, twice.
  const lace = '#cfc6b0', pale = () => 0.8;
  o.quad([0.03, 0.055, -0.016], [-0.016, 0.088, -0.018], [-0.016, 0.088, 0.018], [0.03, 0.055, 0.016], body, worn);
  for (let i = 0; i < 4; i++) { const x = 0.003 + i * 0.011, y = 0.071 - i * 0.0062; o.quad([x, y, -0.021], [x + 0.005, y, -0.021], [x + 0.008, y, 0.021], [x + 0.003, y, 0.021], lace, pale); }
  o.solid(new THREE.BoxGeometry(0.012, 0.01, 0.013).translate(0.004, 0.077, 0), lace, pale);
  for (const s of [-1, 1]) {
    const loop = Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI * 2; return [0.004 + 0.013 * Math.sin(a), 0.078 + 0.008 * Math.sin(a / 2) - 0.012 * (1 - Math.cos(a)) / 2, s * (0.004 + 0.021 * (1 - Math.cos(a)))]; });
    o.ribbon(loop, 0.0026, lace, pale);
    o.ribbon([[0.004, 0.077, s * 0.004], [0.018, 0.068, s * 0.024], [0.022, 0.045, s * 0.043], [0.016, 0.021, s * 0.05], [0.024, 0.006, s * 0.062]], 0.0026, lace, pale);
  }
}
const BIG = 1.25, GROWN = 0.65;      // (a little over life size; and on the board larger by so much, to be seen from up there)
function things() {
  const o = maker(), at = ([x, z], y, turn, k = 1, tip = 0, roll = 0) => o.M.makeRotationFromEuler(new THREE.Euler(roll, turn, tip, 'YXZ')).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, z);
  o.about(...SHOE, 1); at(SHOE, over(...SHOE), -0.04, BIG); shoe(o, { body: '#7e2023', sole: '#968d79', trim: '#6c1a1c', fine: true });
  // The rabbit, on its back, the ear they had it by stretched out after them.
  o.about(...TOY, 0.5); at(TOY, over(...TOY) - 0.012, -0.35, 1);
  const fur = '#8d7f6c', grime = (p) => (0.35 + 0.75 * step(0.3, 0.7, noise(p[0] * 17 + 5, p[2] * 17 + p[1] * 9))) * mix(0.45, 1, step(0.0, 0.07, p[1]));
  const blob = (x, y, z, a, b, c, hex = fur, n = 1) => o.solid(new THREE.IcosahedronGeometry(1, n).scale(a, b, c).translate(x, y, z), hex, grime);
  const limb = (a, b, r0, r1, hex = fur) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.solid(new THREE.CylinderGeometry(r1, r0, l, 5).translate(0, l / 2, 0).applyQuaternion(q).translate(...a), hex, grime); };
  blob(0, 0.075, 0, 0.115, 0.075, 0.085); blob(0.175, 0.075, 0.01, 0.075, 0.07, 0.07);
  limb([-0.08, 0.045, 0.045], [-0.2, 0.03, 0.085], 0.042, 0.036); blob(-0.215, 0.045, 0.09, 0.036, 0.045, 0.032, fur, 0); limb([-0.08, 0.045, -0.045], [-0.2, 0.03, -0.06], 0.042, 0.036); blob(-0.21, 0.045, -0.065, 0.036, 0.045, 0.032, fur, 0);
  limb([0.06, 0.07, 0.065], [-0.03, 0.03, 0.125], 0.026, 0.024); limb([0.07, 0.07, -0.065], [-0.01, 0.03, -0.13], 0.026, 0.024);
  // (Its ears are flat, and dirty pink inside: one drawn out long, the other folded under.)
  const ear = (list) => { for (let n = 1; n < list.length; n++) { const [a, b] = [list[n - 1], list[n]], w = [a[3], b[3]], e = (q, h, d) => [q[0], q[1] + d, q[2] + h]; o.quad(e(a, -w[0], 0), e(a, w[0], 0), e(b, w[1], 0), e(b, -w[1], 0), fur, grime); o.quad(e(a, -w[0] * 0.55, 0.004), e(a, w[0] * 0.55, 0.004), e(b, w[1] * 0.55, 0.004), e(b, -w[1] * 0.55, 0.004), '#8a5a50', grime); } };
  ear([[0.22, 0.09, 0.03, 0.022], [0.3, 0.05, 0.045, 0.034], [0.39, 0.032, 0.05, 0.038], [0.47, 0.03, 0.04, 0.026], [0.5, 0.028, 0.035, 0.008]]); ear([[0.22, 0.085, -0.03, 0.022], [0.285, 0.05, -0.05, 0.034], [0.33, 0.032, -0.085, 0.034], [0.345, 0.03, -0.13, 0.014]]);
  blob(0.205, 0.137, 0.034, 0.011, 0.007, 0.011, '#060505', 0);                                      // the eye it has
  o.quad([0.195, 0.139, -0.036], [0.199, 0.139, -0.03], [0.213, 0.134, -0.04], [0.209, 0.134, -0.046], '#171210'); o.quad([0.211, 0.139, -0.034], [0.207, 0.139, -0.029], [0.194, 0.135, -0.042], [0.198, 0.134, -0.046], '#171210');      // and a cross of thread
  for (let i = 0; i < 4; i++) o.quad([-0.07 + i * 0.04, 0.143 - 0.1 * Math.abs(i * 0.04 - 0.07), -0.014], [-0.062 + i * 0.04, 0.145 - 0.1 * Math.abs(i * 0.04 - 0.07), -0.014], [-0.056 + i * 0.04, 0.145 - 0.1 * Math.abs(i * 0.04 - 0.07), 0.014], [-0.064 + i * 0.04, 0.143 - 0.1 * Math.abs(i * 0.04 - 0.07), 0.014], '#2a1d16');      // where it was sewn up
  // The blanket, trodden on and let go: drawn out the way they went, in folds.
  o.about(0, 0, 0); at(BLANKET, 0.01, 0.12);
  const NX = 13, NZ = 8, cloth = (i, j) => {
    const u = i / NX, w = j / NZ - 0.5, pull = step(0.35, 1, u), x = -0.6 + u * 1.25 + 0.05 * Math.sin(w * 9), z = w * mix(0.82, 0.17, pull) + 0.1 * Math.sin(u * 4);
    const fold = Math.abs(Math.sin(w * mix(13, 22, pull) + u * 3 + 2 * noise(u * 4, w * 4))), y = 0.018 + (0.05 + 0.05 * pull) * fold * (1 - 0.7 * step(0.38, 0.5, Math.abs(w))) + 0.05 * noise(u * 6, w * 5 + 4) * step(0, 0.2, u);
    return [x, y, z];
  };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const a = cloth(i, j), b = cloth(i + 1, j), c = cloth(i + 1, j + 1), d = cloth(i, j + 1), hem = j === 0 || j === NZ - 1 || i === 0;
    const soil = (p) => (0.5 + 0.55 * noise(p[0] * 30, p[2] * 30)) * mix(0.3, 1, step(0.02, 0.08, p[1])) * (0.45 + 0.55 * step(0.35, 0.6, noise(p[0] * 4 + 8, p[2] * 5)));
    o.quad(a, d, c, b, hem ? '#7d725f' : (i >> 1) % 3 === 0 ? '#4b5a66' : '#736f64', soil);
  }
  return o.done();
}
// The others: old ones, no two alike, in loose ranks to the sides of the space.
const KINDS = [['#4a3524', '#2a211a', '#1d1510', 1.5], ['#2b2624', '#1c1917', '#7d7664', 1], ['#7c7668', '#4b463c', '#3b352c', 1], ['#33465a', '#a29a86', '#8a8270', 1.25], ['#5c2a2a', '#2c211c', '#1f1512', 1], ['#5d5433', '#332c20', '#20190f', 1.6]];
const OTHERS = Array.from({ length: 13 }, (_, i) => { const r = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2][i], n = [3, 4, 6][r], k = i - [0, 3, 7][r]; return [1.35 + r * 0.72 + 0.35 * (rnd(i, 11) - 0.5), ((k + 0.5) / n - 0.5) * (1.5 + r * 1.1) + 0.25 * (rnd(i, 12) - 0.5) + 0.05, 0.22 * (rnd(i, 13) - 0.5), BIG * (0.85 + 0.35 * rnd(i, 14)), 0.1 * (rnd(i, 15) - 0.5)]; });
function others() {
  const o = maker();
  OTHERS.forEach(([x, z, turn, k, roll], i) => { o.about(x, z, 1); const [body, sole, trim, tall] = KINDS[i * 5 % KINDS.length]; o.M.makeRotationFromEuler(new THREE.Euler(roll, turn, 0, 'YXZ')).scale(new THREE.Vector3(k, k, k)).setPosition(x, over(x, z), z); shoe(o, { body, sole, trim, tall }); });
  return o.done();
}
function tracks() {
  const pos = [], uv = [], off = [], idx = [];
  PRINTS.forEach(([x, z, turn, shod], i) => {
    const c = Math.cos(turn), s = Math.sin(turn), a = FW / 2 * BIG, b = FD / 4 * BIG, y = 0.004 + Math.max(...[[0, 0], [0.1, 0], [-0.1, 0], [0, 0.05], [0, -0.05]].map(([p, q]) => sculpt(x + p, z + q).h));
    for (const [p, q] of [[-a, -b], [a, -b], [a, b], [-a, b]]) { pos.push(x + p * c - q * s, y, z + p * s + q * c); off.push(p * c - q * s, 0, p * s + q * c); uv.push(p / a / 2 + 0.5, (shod ? 0.5 : 0) + (q / b / 2 + 0.5) * 0.5); }
    idx.push(...[0, 2, 1, 0, 3, 2].map((n) => i * 4 + n));
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3)); g.setIndex(idx);
  return g;
}

// --- how they are lit --------------------------------------------------------------------------------------------------------
// uBeam: where a flashlight falls (along, right, how strong, how wide); `ghost`: seen only as far as uOthers says (x: everywhere; y: where the light falls, and has been: as far across as z).
function lit(u, key, ghost, opts) {
  const mat = new THREE.MeshLambertMaterial(opts);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec3 vSpot;\nattribute vec3 aOff;\nuniform float uGrown;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += aOff * uGrown; vSpot = position + aOff * uGrown;')}`;
    sh.fragmentShader = `varying vec3 vSpot;\nuniform vec4 uBeam;\nuniform vec3 uOthers;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec2 off = vSpot.xz - uBeam.xy; float fall = exp( -dot( off, off ) / ( uBeam.w * uBeam.w ) );
    vec3 n = normalize( cross( dFdx( vSpot ), dFdy( vSpot ) ) ), way = normalize( vec3( -0.75, 0.6, 0.1 ) );
    totalEmissiveRadiance += diffuseColor.rgb * ( 0.22 + vec3( 1.0, 0.9, 0.74 ) * uBeam.z * fall * ( 0.35 + 0.65 * abs( dot( n, way ) ) ) );
    ${ghost ? 'diffuseColor.a *= max( uOthers.x, uOthers.y * max( smoothstep( 0.12, 0.5, fall ), smoothstep( uOthers.z + 0.3, uOthers.z - 0.1, vSpot.z ) ) );\n    if ( diffuseColor.a < 0.01 ) discard;' : ''}
  }`)}`;
  };
  mat.customProgramCacheKey = () => `clue-shoe-${key}`;
  return mat;
}
const XS = Array.from({ length: 16 }, (_, i) => (i / 15 - 0.5) * W), ZS = Array.from({ length: 10 }, (_, i) => (i / 9 - 0.5) * D);
// (Nearer than the mud they stand in, which is itself drawn a little nearer than it is: it would cover their soles.)
const SOLID = { vertexColors: true, flatShading: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -14 };

export const childShoe = {
  full: true,      // (drawn at true size: from the door's side of its space to the other)
  clears: (c) => (c?.edge ? [[0, 3.5, 1.2], [0, 5.4, 1.3], [0, 1.6, 0.9]] : [[0, 0, 1.2], [-1.9, 0, 1.3], [1.9, 0, 0.9]]),
  paint() {},
  prop(k, P, c) {
    // Everything here goes along +x, away from home: the door is at its side of the space, or beyond it (discoveries.js build()).
    const way = c.edge ? -Math.PI / 2 : c.toward ? Math.PI : 0, Q = k.group(P, 0, 0, c.edge ? 3.5 : 0, way);      // (by a door, the clue starts at the door)
    const baked = k.bake('shoeGround', () => bakeRelief({ w: W, d: D, sample: sculpt, surface })), feet = k.bake('shoeFeet', () => bakeRelief({ w: FW, d: FD, sample: foot, surface: footSurface, px: 256 }));
    const mat = k.ground(reliefMaterial(baked, { tint: new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1])), shine: 0.4 }));
    k.lay(Q, reliefGeometry(baked, { xs: XS, zs: ZS, sample: sculpt, alpha: (x, z) => sculpt(x, z).a }), mat).receiveShadow = true;
    const g = mat.userData.beat, u = { uBeam: { value: new THREE.Vector4(0, 0, 0, 0.6) }, uOthers: { value: new THREE.Vector3(0, 0, -9) }, uGrown: { value: GROWN } };
    const marks = k.lay(Q, tracks(), k.ground(lit(u, 'feet', false, { map: feet.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 }))); marks.renderOrder = 4;
    k.lay(Q, things(), k.ground(lit(u, 'things', false, { ...SOLID }))).castShadow = true;
    const rest = k.lay(Q, others(), k.ground(lit(u, 'others', true, { ...SOLID, transparent: true }))); rest.castShadow = false; rest.renderOrder = 5;
    // (For whoever finds it: they come along the tracks, and stop short of the shoe.)
    const show = c.show = { beat: null, frame: 'trail', way, prints: [[SHOE[0] - 0.14, SHOE[1]]], shoe: SHOE, far: 2.1, seen: 0, found: -9, zoom: 0, close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, a, wide = 0.6) { u.uBeam.value.set(along, right, a, wide); g.uTorch.value.set(along, right, a * 0.8); g.uLamp.value.set(-0.72, 0, 0.69); } };
    return (t) => {
      const own = show.beat === null;
      u.uOthers.value.set(own ? 1 : 0, own ? 0 : show.seen, show.found);
      u.uGrown.value = own ? GROWN : 0;
      // (On the board a little light lies on the shoe: it is what there is to see.)
      if (own) { u.uBeam.value.set(SHOE[0], SHOE[1], 0.75, 0.9); g.uTorch.value.set(SHOE[0] - 0.1, SHOE[1], 0.35); }
      rest.visible = own ? u.uOthers.value.x > 0.01 : show.seen > 0.01;
    };
  },
};
