// TS Transformation Site (a Lair; redesigned 2027-01-02). Somebody knew it was coming. They took their shoes off and set them side by side, folded their clothes,
// put their glasses on top; and got down on their hands and knees. Their hands go off across the floor, left and right, and every one is longer than the last, until
// the fingers are gouges. Along the way lies what they had no more use for: their nails, some teeth, a ring too small. Then the prints stop.
// Beat: it has only just happened. The last of them still steam; it comes and goes, as a breath does.
//
// True of every holder: someone who was a person, and then was not. Five fingers to the end, and no fur, paw, wing or hoof: nothing says what they became.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';
import { parts } from './parts.js';
import { smoke } from './coldBurn.js';

const W = 2.85, D = 2.8, SEAM = 0.3, CYCLE = 9, TAU = Math.PI * 2;      // metres; x the way they went, z to their right; painted in two halves, that meet at SEAM
// Each print: where the palm came down, how far gone they were (0 a person, 1 not), turned how far outward. z < 0: the left hand.
export const HANDS = [[-1.78, -0.22, 0, 0.1], [-1.72, 0.25, 0.02, 0.16], [-1.33, -0.27, 0.1, 0.02], [-0.95, 0.31, 0.22, 0.24], [-0.53, -0.34, 0.36, 0.05], [-0.07, 0.4, 0.52, 0.27], [0.43, -0.46, 0.7, 0.1], [1.02, 0.46, 0.86, 0.14], [1.6, -0.6, 1, 0.0], [2.02, 0.62, 1.06, 0.3]];
const HELD = 7, CLOTHES = [-2.42, 0.02];
const FINGERS = [[-0.030, -0.30, 0.9], [-0.010, -0.09, 1.06], [0.011, 0.08, 1], [0.030, 0.27, 0.8]];      // [where on the palm, which way, how long]: from the thumb's side
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - ax - dx * t, z - az - dz * t), t]; };

const NONE = { h: 0, film: 0, cut: 0, rim: 0, damp: 0, s: 0 };
function sculpt(x, z) {
  let film = 0, cut = 0, rim = 0, damp = 0, far = 0;
  for (let n = 0; n < HANDS.length; n++) {
    const [px, pz, s, turn] = HANDS[n], dx = x - px, dz = z - pz; if (dx < -0.75 || dx > 1.15 || Math.abs(dz) > 0.85) continue;
    const side = pz > 0 ? 1 : -1, a = dx * Math.cos(turn) + dz * side * Math.sin(turn), b = dz * side * Math.cos(turn) - dx * Math.sin(turn);      // (b: outward from the thumb)
    const K = 1.3 * (1 + 0.95 * s), long = 0.088 * 1.3 * (1 + 4.1 * s ** 1.25), wide = 0.0115 * K * (1 - 0.15 * s);
    const rough = (fbm(x * 55 + n, z * 55, 2) - 0.5) * 0.012;
    let d = Math.hypot(a / 1.1, (b * (1 + 0.1 * s)) * 1.05) - 0.044 * K;
    const reach = (ax, az, ang, len, w, f) => {
      // (Two lengths of it, with a knuckle between; no two bent alike, and some of them the wrong way, the farther gone they were.)
      const crook = s * (0.75 * (noise(n * 5.3 + 2, f * 3.7) - 0.5) + 0.12 * (f - 1.5)), l1 = len * (0.5 + 0.12 * noise(f * 7, n)), kx = ax + Math.cos(ang) * l1, kz = az + Math.sin(ang) * l1;
      const [q0, t0] = seg(a, b, ax, az, kx, kz); d = Math.min(d, q0 - w * mix(1.05, 0.82, t0), Math.hypot(a - kx, b - kz) - w * 1.12);
      ang += crook; ax = kx; az = kz; len = (len - l1) * (0.8 + 0.5 * noise(n * 3.1, f * 9.7 + 4));
      const ex = ax + Math.cos(ang) * len, ez = az + Math.sin(ang) * len, [q, t] = seg(a, b, ax, az, ex, ez); d = Math.min(d, q - w * mix(0.85, 0.72 - 0.25 * s, t));
      // What was at the end of it: into the floor, and dragged back.
      const claw = step(0.28, 0.8, s); if (!claw) return;
      const from = 0.3 - 0.3 * s, sx = mix(ax, ex, from), sz = mix(az, ez, from), on = 0.04 + 0.1 * s, [r, u] = seg(a, b, sx, sz, ex + Math.cos(ang) * on, ez + Math.sin(ang) * on);
      const half = (0.008 + 0.017 * s) * step(0, 0.55, u) * (1 - 0.9 * step(0.78, 1, u)) * (0.75 + 0.5 * fbm(u * 9 + n, ang * 9, 2)) + 1e-4, e = r + rough * 0.45;
      cut = Math.max(cut, claw * step(half, half * 0.25, e)); rim = Math.max(rim, claw * step(half * (1.15 + 1.5 * noise(u * 15 + n * 3, f * 7) ** 2), half, e) * (0.15 + 0.85 * step(0.3, 0.75, noise(u * 11 + n * 3, e * 260))) * step(0, 0.15, u));
    };
    FINGERS.forEach(([off, ang, len], f) => reach(0.036 * K, off * K, ang * (1 - 0.2 * s), long * len, wide, f));
    reach(-0.005 * K, -0.03 * K, -0.95 + 0.15 * s, long * 0.7, wide * 1.15, 4);
    const worn = 0.62 + 0.62 * fbm(x * 24 + n * 7, z * 24, 3); film = Math.max(film, step(0.006, -0.006, d + rough) * mix(0.5, 0.95, s ** 0.6) * Math.min(1, worn));
    // (Their knees after them, while they still went on their knees.)
    if (s < 0.45) { const [q] = seg(x, z, px - 0.62, pz * 0.72, px - 0.36, pz * 0.72); film = Math.max(film, 0.5 * (1 - s / 0.5) * step(0.07, 0.02, q + (fbm(x * 9, z * 30, 2) - 0.5) * 0.07) * step(0.3, 0.6, fbm(x * 12, z * 46, 3))); }
    if (s > 0.3) { damp = Math.max(damp, step(0.3, 0.9, s) * step(1, 0.35, Math.hypot((a - 0.14) / 0.55, b / 0.36) + (fbm(x * 4, z * 4 + 9, 3) - 0.5) * 0.9)); }
    far = Math.max(far, s);
  }
  if (!film && !rim && !damp) return NONE;
  rim *= 1 - cut;
  return { h: -0.034 * cut + 0.011 * rim, film, cut, rim, damp, s: far };
}
// Where nothing is left of it at the panel's edge.
const edge = (x, z) => step(D / 2, D / 2 - 0.12, Math.abs(z));
const GRIME = lin('#2c1b15'), SOILED = lin('#271911'), DARK = lin('#0a0605'), DAMP = lin('#15100d');
const RAW = { wood: lin('#94714b'), soil: lin('#5d4731'), tile: lin('#a39c90') };
const surface = (raw) => (x, z, s, dent) => {
  const g = 0.8 + 0.4 * noise(x * 130, z * 130); let c = GRIME.map((v, i) => mix(v, SOILED[i], step(0.1, 0.6, s.s)) * g), a = s.film * 0.88;
  if (s.damp) { const w = s.damp * 0.5; if (w > a) { c = DAMP; a = w; } }
  if (s.rim > 0.02) { const w = Math.min(1, s.rim * 1.25); c = c.map((v, i) => mix(v, RAW[raw][i] * (0.6 + 0.55 * noise(x * 40, z * 210)), w)); a = Math.max(a, w * 0.96); }
  if (s.cut) { const w = clamp01(s.cut * 1.5); c = c.map((v, i) => mix(v, mix(RAW[raw][i] * 0.4, DARK[i], step(0.25, 0.7, s.cut)), w)); a = Math.max(a, w); }
  return { c: c.map((v) => v * (1 - clamp01(dent * 9) * 0.5)), wet: 0.16 * s.film * (1 - s.rim) + 0.12 * s.damp, a: a * edge(x, z) };
};

// --- what they took off, and what came off them ---------------------------------------------------------------------------------------
// Folded cloth: a soft flat slab, its edges showing that it goes round.
function folded(w, h, d, at, turn, seed) {
  const g = new THREE.BoxGeometry(w, h, d, 5, 2, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (w / 2), ez = Math.abs(z) / (d / 2), e = Math.max(ex, ez) ** 6, mid = Math.abs(y) < h * 0.1;
    p.setXYZ(i, x * (mid ? 1.03 : 1 - 0.07 * e) + 0.008 * (noise(z * 20 + seed, y * 50) - 0.5), y * (1 - 0.1 * e) + (y > 0 ? 0.016 * (fbm(x * 12 + seed, z * 12, 2) - 0.5) : 0), z * (mid ? 1.03 : 1 - 0.07 * e) + 0.01 * (noise(x * 18, seed) - 0.5));
  }
  return g.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(at[0], at[1] + h / 2, at[2]));
}
// A shoe, its toe along +x.
function shoe(at, turn) {
  const ROWS = [[-0.145, 0.03, 0.062], [-0.13, 0.038, 0.088], [-0.07, 0.039, 0.092], [-0.02, 0.041, 0.078], [0.03, 0.047, 0.058], [0.09, 0.05, 0.046], [0.135, 0.04, 0.036], [0.158, 0.018, 0.022]], pos = [], RING = 7;
  const P = (i, j) => { const [x, w, h] = ROWS[i], t = Math.PI * j / (RING - 1); return [x, 0.006 + h * Math.sin(t) ** 0.6, w * Math.cos(t) * (1 + 0.12 * Math.sin(t))]; };
  for (let i = 0; i < ROWS.length - 1; i++) for (let j = 0; j < RING - 1; j++) { if (i < 3 && (j === 2 || j === 3)) continue; const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(...at));
}
function left() {
  const p = parts(), [X, Z] = CLOTHES, top = 0.215;
  p.geo(folded(0.36, 0.07, 0.3, [X, 0.004, Z], 0.05, 1), '#39435a'); p.geo(folded(0.34, 0.085, 0.29, [X + 0.004, 0.068, Z - 0.003], -0.03, 7), '#7a4432'); p.geo(folded(0.31, 0.062, 0.265, [X, 0.15, Z + 0.004], 0.04, 15), '#d3cab4');
  // The shirt's collar and its buttons, done up; the belt, rolled, by the rest.
  for (const s of [-1, 1]) p.box(0.075, 0.012, 0.05, [X + 0.105, top - 0.001, Z + s * 0.036], [0.12 * s, s * 0.5, -0.06], '#e2d9c2');
  for (const q of [0.06, -0.13]) p.box(0.011, 0.006, 0.011, [X + q, top, Z + 0.003], [0, 0.6, 0], '#6d6250');
  p.ring(0.045, 0.014, [X + 0.02, 0.018, Z - 0.235], '#4b2d1c', 10); p.ring(0.022, 0.012, [X + 0.02, 0.018, Z - 0.235], '#4b2d1c', 7);
  // Their glasses, folded, on the top.
  { const G = (a, b) => [X - 0.06 + 0.8 * a + 0.6 * b, top + 0.009, Z + 0.03 - 0.6 * a + 0.8 * b], dark = '#1c1714';      // (askew: laid down, not looking at anybody)
    for (const s of [-1, 1]) { p.ring(0.025, 0.0032, G(0, s * 0.032), dark, 9); p.rod(G(0.004, s * 0.058), G(0.03 + 0.008 * s, -s * 0.05), 0.003, dark, 3); }
    p.rod(G(0.004, -0.008), G(0.004, 0.008), 0.0032, dark, 3); }
  // Their shoes, side by side, toes the way they went.
  for (const s of [-1, 1]) { const at = [X + 0.03, 0, Z + 0.3 + s * 0.055]; p.geo(shoe(at, 0.03 * s), '#4f3423'); p.box(0.3, 0.014, 0.075, [at[0] + 0.005, 0.007, at[2]], [0, 0.03 * s, 0], '#1e1713'); p.box(0.1, 0.004, 0.055, [at[0] - 0.08, 0.03, at[2]], [0, 0, 0], '#120c0a'); }
  // The ring that got too tight, split; the nails; the teeth.
  p.ring(0.0135, 0.0035, [-0.33, 0.007, -0.06], '#e0b34c', 8);
  [[-0.06, -0.12, 0.4], [0.2, 0.2, 1.9], [0.31, 0.44, 2.7], [0.72, -0.08, 0.9], [0.86, -0.3, 2.2], [0.98, 0.1, 0.2]].forEach(([x, z, a], i) => { p.box(0.021, 0.0035, 0.015, [x, 0.007, z], [0.25, a, 0.16], i % 2 ? '#dcc3a0' : '#cfae8c'); p.box(0.007, 0.0037, 0.014, [x - 0.011 * Math.cos(a), 0.006, z + 0.011 * Math.sin(a)], [0.25, a, 0.16], '#5a1410'); });
  for (const [x, z, a] of [[0.9, 0.02, 0.5], [0.96, -0.05, 2.3], [1.36, 0.02, 1.2], [1.44, 0.09, 3.9], [1.52, -0.06, 5.1]]) { const c = Math.cos(a), s = Math.sin(a); p.rod([x, 0.01, z], [x + 0.013 * c, 0.011, z + 0.013 * s], 0.0085, '#efe6cd', 5, 0.0075); p.rod([x, 0.01, z], [x - 0.02 * c, 0.006, z - 0.02 * s], 0.0075, '#8d4a3a', 4, 0.0025); }
  return p.done();
}

export const changedHands = {
  full: true,
  clears: () => [[CLOTHES[0], 0.1, 0.5], [-1.4, 0, 0.6], [-0.6, 0, 0.65], [0.3, 0, 0.75], [1.1, 0, 0.9], [2.1, 0, 0.85]],
  paint() {},
  prop(k, P, c) {
    const raw = !c.indoor ? 'soil' : c.floor === 'hospital' || c.floor === 'tile' || c.floor === 'concrete' ? 'tile' : 'wood', mats = [];
    for (const [i, mid] of [SEAM - W / 2, SEAM + W / 2].entries()) {
      const baked = k.bake(`changedHands-${raw}-${i}`, () => bakeRelief({ w: W, d: D, sample: (x, z) => sculpt(x + mid, z), surface: (x, z, s, dent) => surface(raw)(x + mid, z, s, dent) }));
      const mat = k.ground(reliefMaterial(baked, { shine: 0.3, lift: 0.34 })), g = reliefGeometry(baked, { nx: 7, nz: 6, sample: () => ({ h: 0.006 }), alpha: () => 1 }); g.translate(mid, 0, 0);
      k.lay(P, g, mat).receiveShadow = true; mats.push([mat.userData.beat, mid]);
    }
    const glow = { uSpot: { value: new THREE.Vector3() }, uBase: { value: 1 } };
    const made = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#5c5852' });
    made.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, glow);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;\nuniform vec3 uSpot;\nuniform float uBase;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 spotOff = vSpot - uSpot.xy;\ntotalEmissiveRadiance *= vColor.rgb * (vec3(uBase) + vec3(1.0, 0.9, 0.74) * uSpot.z * exp(-dot(spotOff, spotOff) * 2.6));');
    };
    made.customProgramCacheKey = () => 'clue-changed-things';
    k.lay(P, left(), k.ground(made)).castShadow = true;
    const g = { uTime: { value: 0 }, uSmoke: { value: 0.4 }, uBase: { value: 1 } }, fume = smoke(g, 0.95, { at: [[2.05, -0.55], [1.45, 0.45], [2.45, 0.7]], base: 0.01, wide: 0.36 }), up = k.lay(P, fume.g, k.ground(fume.mat)); up.renderOrder = 6;
    // (For whoever finds it: along is ahead of them, right to their right. They kneel at the one that is `held`.)
    const at = (i) => [HANDS[i][0], HANDS[i][1]], show = c.show = { beat: null, frame: 'trail', prints: [at(HELD)], held: at(HELD), hands: HANDS.map((_, i) => at(i)), clothes: CLOTHES, steam: 0.4, zoom: 0, close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, a, base = 1) { for (const [u, mid] of mats) { u.uTorch.value.set(along - mid, right, a); u.uLamp.value.set(-0.6, 0.1, 0.78); } glow.uSpot.value.set(along, right, 1.6 * a); glow.uBase.value = base; } };
    return (t) => {
      g.uTime.value = t;
      if (show.beat !== null) { g.uSmoke.value = show.steam; return; }
      for (const [u] of mats) { u.uTorch.value.set(0, 0, 0); u.uLamp.value.set(-0.4, 0.2, 0.89); } glow.uSpot.value.z = 0; glow.uBase.value = 1;
      g.uSmoke.value = 0.34 + 0.3 * Math.sin(t / CYCLE * TAU) ** 2;
    };
  },
};
