// HR Long Wet Hair (redesigned 2027-01-01). The board's own door. It comes out of the lock: black hair, wet, yards of it. It is
// wound round and round the knob, drawn so tight that it shines; it has plastered itself to the wood, up it as well as down;
// it hangs to the floor and lies there in its own water. Nobody is on the other side: an open door shows as much.
// Beat (every 13 s): it draws tight by itself, and turns the knob; and lets it go. It drips all the while, on a dry night.
//
// True of every holder (six of them, and all with long black hair): no comb, no dress, no river weed, no blood.
import { HALF_T as FACE, KNOB_OUT, RAIL_OUT } from '../doorSize.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, GROUND = 0.06, LEAF_W = 1.2, RAILS = [[0.617, 0.687], [1.441, 1.511]], RAIL_U = [0.168, 1.032];
const KNOB = [1.06, 0.995], LOCK = [1.06, 0.845];
const W = 2.0, D = 1.16, MID = 1.03;              // the patch on the leaf: x runs down the door, z across it (toward the hinge)
const FW = 2.3, FD = 1.5, OUT = 0.5;              // and the one on the floor
const rnd = (i, k) => noise(i * 7.31 + k * 3.7 + 0.5, k * 11.13 + i * 1.9 + 0.5);

// The locks of it on the wood: each sets off from the lock its own way (0: straight down, half a turn: straight up), and sinks as it goes.
const LOCKS = Array.from({ length: 34 }, (_, i) => {
  const fine = i >= 19, a = fine ? -0.3 + 3.3 * rnd(i, 1) : -0.22 + 3.1 * (i / 18) ** 1.25;
  return { a, len: (fine ? 0.55 : 0.5) + 0.62 * rnd(i, 2) - (a > 2 ? 0.12 : 0), w: fine ? 0.0045 : 0.02 + 0.021 * rnd(i, 3), sink: 0.28 + 0.3 * rnd(i, 4), at: i * 5.3 };
});
const uv = (x, z) => [LEAF_W / 2 - z, MID - x];
function hairAt(u, v) {
  const dx = LOCK[0] - u, dy = LOCK[1] + 0.04 - v, r = Math.hypot(dx, dy), phi = Math.atan2(dx, dy);
  let on = 0, top = 0, off = 0, by = 0, near = 9;
  for (const k of LOCKS) {
    if (r > k.len) continue;
    const q = r / k.len, at = k.a * (1 - k.sink * q) + 0.16 * Math.sin(r * 9 + k.at) * q + 0.3 * (noise(r * 5, k.at) - 0.5) * q;
    let d = phi - at; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
    const o = d * Math.max(r, 0.03), w = k.w * (1 - q ** 2.2) * (0.6 + 0.6 * step(0, 0.25, q)) + 0.0015, e = Math.abs(o) / w;
    near = Math.min(near, Math.abs(o) - w);
    if (e < 1) { const c = 1 - e ** 4, h = Math.sqrt(1 - e * e) * Math.min(1, w / 0.02); if (h > top) { top = h; off = o; by = k.at; } on = Math.max(on, c); }
  }
  return { on, top, off, by, r, near };
}
const onRail = (x, z) => { const [u, v] = uv(x, z); return u > RAIL_U[0] - 1e-4 && u < RAIL_U[1] + 1e-4 && RAILS.some(([a, b]) => v > a - 0.001 && v < b + 0.001) ? RAIL_OUT : 0; };
const sculpt = (x, z) => {
  const [u, v] = uv(x, z), s = hairAt(u, v), strand = noise(s.off * 230 + s.by, s.r * 5);
  // What has run out of it, down the wood.
  const col = u * 26, run = step(0.46, 0.7, noise(col, 3.1)) * step(LOCK[1] + 0.25, LOCK[1] - 0.15, v) * step(0.52, 0.1, Math.abs(u - LOCK[0] + 0.12)) * (0.6 + 0.4 * noise(col, v * 4));
  const edge = step(0, 0.015, D / 2 - Math.abs(z)) * step(0, 0.03, W / 2 - Math.abs(x)), damp = Math.max(run, step(0.05, 0, s.near) * 0.75);
  return { h: 0.004 + 0.010 * s.top + 0.0035 * strand * s.on, s, strand, damp, a: Math.max(s.on, damp * 0.62) * edge };
};
const INK = lin('#0b090b'), SHEEN = lin('#2c272b'), SOAK = lin('#120d09');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const surface = (x, z, { s, strand, damp, a }) => (s.on > 0.05
  ? { c: lerp3(INK, SHEEN, step(0.45, 0.95, strand) * (0.35 + 0.65 * s.top)), wet: 0.14 + 0.62 * step(0.62, 0.95, strand) * s.top, a }
  : { c: SOAK, wet: 0.5 * damp, a });
const shape = (x, z) => ({ h: 0.005 + onRail(x, z) });
const lines = (from, to, n, pairs) => { const out = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); for (const p of pairs) out.push(p - 0.0015, p + 0.0015); return out.sort((a, b) => a - b); };
const XS = lines(-W / 2, W / 2, 11, RAILS.flat().map((v) => MID - v)), ZS = lines(-D / 2, D / 2, 7, RAIL_U.map((u) => LEAF_W / 2 - u));

// On the floor it lies as it fell, combed by its own weight: the strands run along the lines of a slow field. Round it, the water.
function fallen(x, z) {
  const q = Math.hypot(x / 0.86, (z + 0.08) / 0.56), rag = fbm(x * 2.6 + 9, z * 2.6 + 4, 3) - 0.5;
  const turn = fbm(x * 1.5 + 31, z * 1.5 + 12, 2) * 3.1 + 0.55 * q, clump = noise(turn * 9 + 4, q * 1.2), strand = noise(turn * 46, q * 3 + 7);
  const hair = step(0.2, 0.42, 0.98 - q + 0.5 * rag + 0.75 * (clump - 0.5) * step(0.1, 0.8, q)), pool = step(0, 0.07, 1.06 - q * 0.94 + 0.95 * rag);
  const edge = step(0, 0.12, FW / 2 - Math.abs(x)) * step(0, 0.1, FD / 2 - Math.abs(z));
  return { h: 0.012 + hair * (0.012 + 0.02 * clump * (1 - 0.6 * q) + 0.006 * strand), hair, strand, clump, pool, a: Math.max(hair, pool * 0.72) * edge };
}
const WATER = lin('#10151a');
const fallenSurface = (x, z, { hair, strand, clump, pool, a }, dent) => ({ c: lerp3(WATER, lerp3(INK, SHEEN, step(0.5, 0.95, strand) * (0.3 + 0.6 * clump) * (1 - 14 * clamp01(dent))), hair), wet: mix(pool * 0.7, 0.16 + 0.6 * step(0.6, 0.95, strand), hair), a });

// Hair hanging: RIB ribbons of SEG pieces, along a line that is worked out anew each time.
const RIB = 18, SEG = 12;
function hank(mat) {
  const n = RIB * (SEG + 1) * 2, p = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = [];
  for (let i = 0; i < RIB; i++) for (let j = 0; j < SEG; j++) { const a = (i * (SEG + 1) + j) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(), own = Array.from({ length: RIB }, (_, i) => ({ a: rnd(i, 21) * TAU, r: 0.35 + 0.65 * rnd(i, 22), w: 0.005 + 0.008 * rnd(i, 23), ph: rnd(i, 24) * TAU, cut: 0.86 + 0.14 * rnd(i, 25) }));
  const tint = new Float32Array(n * 3).map((_, q) => { const i = Math.floor(q / 3 / (SEG + 1) / 2); return 0.25 + 1.5 * rnd(i, 26) ** 2; });
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(1, 0.6, 0), 3);
  const c = [0, 0, 0, 0];
  // line(s, c): where it is at s (0: the top; 1: its ends), and how far it has come apart there.
  return { g, mat, set(line, sway, t, thick = 1) {
    own.forEach((b, i) => {
      for (let j = 0; j <= SEG; j++) {
        const s = j / SEG, o = (i * (SEG + 1) + j) * 6; line(s * b.cut, c);
        const wob = sway * Math.sin(t * 1.1 + b.ph + s * 3) * s, a = b.a + s * 2.2, x = c[0] + Math.cos(a) * b.r * c[3] + wob, z = c[2] + Math.sin(a) * b.r * c[3] * 0.55, w = b.w * thick * (1 - 0.75 * s ** 3) * (0.55 + 0.45 * Math.min(1, c[3] / 0.03));
        const lean = 0.5 * Math.sin(a);
        p[o] = x - w; p[o + 1] = c[1]; p[o + 2] = z - lean * w; p[o + 3] = x + w; p[o + 4] = c[1]; p[o + 5] = z + lean * w;
        const f = Math.sign(c[2]) || 1, tilt = 0.75 * Math.sin(a * 1.7 + s * 5); nor[o] = tilt - 0.35; nor[o + 3] = tilt + 0.35; nor[o + 1] = nor[o + 4] = 0.35; nor[o + 2] = nor[o + 5] = f * 0.8;
      }
    });
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  } };
}
// A strand as a tube of three sides: pts(s) → [x, y, z], r(s).
function strands(list) {
  const pos = [], idx = [], A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Vector3(), UP = new THREE.Vector3();
  for (const { at, r, n, up } of list) {
    const first = pos.length / 3; UP.set(...up);
    for (let i = 0; i <= n; i++) {
      const s = i / n; A.set(...at(s)); B.set(...at(s + 0.004)); T.subVectors(B, A).normalize(); N.crossVectors(T, UP).normalize(); M.crossVectors(N, T);
      for (let e = 0; e < 3; e++) { const a = e / 3 * TAU + 0.5, w = r(s); pos.push(A.x + (N.x * Math.cos(a) + M.x * Math.sin(a)) * w, A.y + (N.y * Math.cos(a) + M.y * Math.sin(a)) * w, A.z + (N.z * Math.cos(a) + M.z * Math.sin(a)) * w); }
      if (i) for (let e = 0; e < 3; e++) { const a = first + (i - 1) * 3 + e, b = first + (i - 1) * 3 + (e + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Everything of one piece in one mesh, each with its own colour: [geometry, colour, x, y, z].
function joined(list) {
  const c = new THREE.Color();
  return mergeGeometries(list.map(([g, col, x = 0, y = 0, z = 0]) => {
    c.set(col); g.deleteAttribute('uv'); g.translate(x, y, z);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => c.toArray()[i % 3]), 3));
    return g;
  }));
}
const EVERY = 13;

export const wetHair = {
  on: 'door',
  paint() {},
  prop(k, P, c) {
    const f = c.face, L = c.leaf, side = Math.sign(c.latchX) || 1;
    const baked = k.bake('wetHair', () => bakeRelief({ w: W, d: D, sample: sculpt, surface })), floor = k.bake('wetHairFloor', () => bakeRelief({ w: FW, d: FD, sample: fallen, surface: fallenSurface }));
    const mat = k.ground(reliefMaterial(baked, { shine: 0.75, lift: 0.3, mirror: f < 0 }));
    const panel = k.add(L, reliefGeometry(baked, { xs: XS, zs: ZS, sample: shape, alpha: (x, z) => sculpt(x, z).a + (Math.abs(x) < 0.95 && z < 0.3 ? 1 : 0), mirror: f < 0 }), mat, LEAF_W / 2, MID, f * FACE);
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, f), new THREE.Vector3(-f, 0, 0)));
    panel.castShadow = false; panel.receiveShadow = true; panel.renderOrder = 3;
    const Q = k.group(P, side * 0.34, 0, OUT), wet = k.ground(reliefMaterial(floor, { shine: 0.9, lift: 0.3 }));
    k.lay(Q, reliefGeometry(floor, { nx: 11, nz: 7, sample: fallen, alpha: (x, z) => fallen(x, z).a }), wet).receiveShadow = true;

    const wetMat = (color, vertexColors, specular = '#5d646e') => k.ground(new THREE.MeshPhongMaterial({ color, vertexColors, specular, shininess: 26, emissive: '#1c181b', emissiveIntensity: 0.3, side: THREE.DoubleSide })), wound = wetMat('#ffffff', true, '#3a3f46'), loose = wetMat('#171316', true);
    const INKY = '#0d0b0d';
    // The plate of the lock, under the knob, and the hole in it, stopped up with hair.
    const plate = [new THREE.BoxGeometry(0.072, 0.15, 0.008), '#4a4036', LOCK[0], LOCK[1], f * (FACE + 0.005)];
    // Round the knob, over and over; it turns with it.
    const K = k.group(L, KNOB[0], KNOB[1], 0);
    const deep = KNOB_OUT - FACE - 0.014, wind = (turns, r0, ph, over) => ({ n: turns * 11, up: [0, 0, 1], r: (s) => 0.0125 * (0.75 + 0.4 * noise(s * 20, ph)), at: (s) => { const a = s * turns * TAU + ph, q = over ? 1 - s : s, r = r0 + 0.006 * Math.sin(a * 2.3 + ph); return [Math.cos(a) * r, Math.sin(a) * r, f * (FACE + 0.012 + deep * q)]; } });
    const across = [[0.5, 0.012], [2.3, -0.016], [1.2, 0.022]].map(([a, o], i) => ({ n: 4, up: [0, 0, 1], r: () => 0.0085, at: (s) => { const q = (s - 0.5) * 0.15; return [Math.cos(a) * q - Math.sin(a) * o, Math.sin(a) * q + Math.cos(a) * o, f * (KNOB_OUT + 0.006 + 0.004 * i - 0.03 * (2 * s - 1) ** 6)]; } }));
    k.add(K, joined([[strands([wind(4, 0.063, 0.3, false), wind(3, 0.078, 2.1, true), ...across]), INKY], [new THREE.BoxGeometry(0.093, 0.093, 0.004), '#7d6428', 0, 0, f * (KNOB_OUT + 0.003)]]), wound);
    // Out of the lock and up to it.
    const out = [-0.5, 0.1, 0.7].map((e, i) => ({ n: 5, up: [1, 0, 0], r: () => 0.011, at: (s) => [LOCK[0] + e * 0.03 * Math.sin(s * 3), LOCK[1] + s * 0.11, f * (FACE + 0.006 + 0.045 * Math.sin(Math.min(1, s) * 2.2) + 0.004 * i)] }));
    // What more of it is drawn out falls in loops here.
    const heap = strands([0, 1, 2].map((i) => ({ n: 18, up: [0, 1, 0], r: (s) => 0.017 * (1 - 0.4 * s), at: (s) => { const a = s * TAU * 1.3 + i * 2.2, r = 0.13 + 0.07 * i + 0.03 * Math.sin(a * 3 + i); return [Math.cos(a) * r * 1.3, 0.02 + 0.03 * i + 0.02 * Math.sin(a * 2 + i), Math.sin(a) * r]; } })));
    const many = heap.attributes.position.count, rest = heap.attributes.position.array.slice(), still = joined([[heap, INKY], [strands(out), INKY], plate]);
    k.add(L, still, wound).frustumCulled = false;
    const pile = (wide, high) => { const p = still.attributes.position; for (let i = 0; i < many; i++) p.setXYZ(i, KNOB[0] + rest[i * 3] * wide, GROUND + rest[i * 3 + 1] * high, f * 0.3 + rest[i * 3 + 2] * wide); p.needsUpdate = true; };
    const fall = hank(loose), hung = k.add(L, fall.g, loose); hung.frustumCulled = false; hung.castShadow = true;
    const water = k.own('#9cc4d8', { opacity: 0.8 }), bead = new THREE.SphereGeometry(0.014, 5, 3), round = bead.attributes.position, each = round.count, rain = mergeGeometries([bead, bead, bead]), falling = k.add(L, rain, water); falling.frustumCulled = false;

    const u = mat.userData.beat, w = wet.userData.beat;
    // (For whoever finds it, across the leaf's face and up: `hand` the hair at the lock. `hold` 0..1: it is in their hand, at `at`, [u, v, out] on the
    // leaf; `taut` 0..1: how tight it is drawn; `turn`: how far round the knob is; `more`: how much lies on the floor.)
    const show = c.show = { beat: null, frame: 'leaf', hand: [f * (LOCK[0] - LEAF_W / 2), 0.97], reach: LEAF_W / 2, out: FACE, side: f, hold: 0, at: [LOCK[0], 0.95, 0.4], taut: 0, turn: 0, more: 0, zoom: 0, close: { at: [0, 0.95, 0.25], from: [0.9, 1.25, 1.5] },
      light(x, y, a) { u.uTorch.value.set(MID - y, -f * x, a); u.uLamp.value.set(0.35, 0.55, 0.76); w.uTorch.value.set(0, 0, 0.35 * a); wound.emissiveIntensity = loose.emissiveIntensity = 0.35 + 0.3 * a; } };
    const line = (s, o) => {
      // At rest: from under the knob to the floor, and out along it.
      const d = s / 0.86, low = step(0.86, 1, s), lay = Math.max(0, s - 0.86) / 0.14, tight = show.taut;
      let x = KNOB[0] - 0.01, y = mix(KNOB[1] - 0.06, GROUND + 0.02, Math.min(1, d)), z = 0.075 + 0.03 * Math.sin(Math.min(1, d) * 2.6) * (1 - 0.8 * tight) + 0.2 * lay, wide = mix(0.03, 0.095, Math.min(1, d) ** 0.7) * (1 - 0.6 * tight) + 0.07 * low;
      if (show.hold > 0.001) {
        // Out of the lock, to the hand, and down from it.
        const [hx, hy, hz] = show.at, q = Math.min(1, s / 0.5), r = clamp01((s - 0.5) / 0.38), e = clamp01((s - 0.88) / 0.12), sag = (1 - tight) * 0.2 * Math.sin(q * Math.PI) * Math.min(1, hz);
        const X = s < 0.5 ? mix(LOCK[0], hx, q) : mix(hx, mix(hx, KNOB[0], 0.5), r), Y = s < 0.5 ? mix(LOCK[1], hy, q) - sag : mix(hy, GROUND + 0.03, r), Z = s < 0.5 ? mix(FACE + 0.01, hz, q) : mix(hz, mix(hz, 0.3, 0.7), r * r) - 0.1 * e;
        const fat = s < 0.5 ? 0.012 + 0.045 * Math.sin(q * Math.PI) * (1 - 0.7 * tight) : 0.02 + 0.08 * r + 0.08 * e;
        x = mix(x, X, show.hold); y = mix(y, Y, show.hold); z = mix(z, Z, show.hold); wide = mix(wide, fat, show.hold);
      }
      o[0] = x; o[1] = y; o[2] = z * f; o[3] = wide;
    };
    return (t) => {
      if (show.beat === null) {
        const s = t % EVERY, pull = step(6, 7.4, s) * (1 - step(9.2, 9.6, s));
        Object.assign(show, { hold: 0, taut: pull, turn: 0.85 * pull + 0.05 * pull * Math.sin(t * 31), more: 0 });
        u.uTorch.value.z = w.uTorch.value.z = 0; wound.emissiveIntensity = loose.emissiveIntensity = 0.5;
      }
      K.rotation.z = -show.turn;
      pile(0.55 + 0.45 * show.more, 0.5 + 1.1 * show.more);
      fall.set(line, 0.014 * (1 - show.taut), t, 1 + 0.7 * show.hold);
      falling.visible = show.hold < 0.5;
      for (let d = 0; d < 3; d++) {
        const q = (t * 0.62 + d * 0.37) % 1, y0 = [0.5, 0.72, 0.34][d], y = y0 - (y0 - GROUND) * q * q;
        for (let i = 0; i < each; i++) rain.attributes.position.setXYZ(d * each + i, KNOB[0] + (d - 1) * 0.045 + round.getX(i), y + round.getY(i) * (1 + 1.2 * q), f * (0.1 + 0.02 * d) + round.getZ(i));
      }
      rain.attributes.position.needsUpdate = true;
    };
  },
};
