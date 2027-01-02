// HF Hoofprints From Nowhere (2027-01-02). Out in the open, in a great splash of mud, four hooves came down together, and deep: nothing leads
// up to them. From there it walked to the nearest front door. It stood about there, and trod the ground to a mess; it reared, its hind
// feet dug in; and it knocked: two hooves, at the height of a face, through the paint and into the wood. Nobody is hurt, and it is not in there.
// Beat (every 12 s): the mud is still wet. A lump of it lets go of the lower dent, slides down the door, and drops.
//
// True of every holder (the headless rider's horse, the coach's, the Ankou's, the kelpie): a big horse, unshod, and no rider's foot.
// The mud takes the colour of the ground it lies on (GROUNDS), as the pawprints do.
import * as THREE from 'three';
import { HALF_T as FACE } from '../doorSize.js';
import { GROUNDS } from './pawprints.js';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, EVERY = 12, LEAF_W = 1.2, GROUND = 0.06;
const R = 0.115;                                  // a hoof, half across: a big horse's
// The trail, +x to the door: `W` by `D` metres, its middle MID metres out from the door.
const W = 5.3, D = 2.1, MID = 2.8, at = (out) => MID - out;
// [x, z, turn, how deep, how much mud is on it]. The four it came down on; the walk; and what it did at the door.
const LAND = [[at(4.62), -0.2, -0.06, 1, 1], [at(4.55), 0.21, 0.09, 1, 1], [at(3.92), -0.17, -0.05, 1, 1], [at(3.97), 0.2, 0.06, 1, 1]];
const WALK = [[at(3.42), 0.2, 0.05, 0.9, 0.8], [at(3.1), 0.15, 0.1, 0.9, 0.8], [at(2.92), -0.2, -0.06, 0.8, 0.65], [at(2.6), -0.15, -0.02, 0.8, 0.65], [at(2.36), 0.19, 0.08, 0.75, 0.55], [at(2.06), 0.14, 0.0, 0.75, 0.55]];
const STOOD = [[at(1.72), -0.34, 0.5, 0.6, 0.7], [at(1.62), 0.4, -0.55, 0.6, 0.7], [at(1.36), -0.19, -0.1, 1, 1], [at(1.32), 0.21, 0.12, 1, 1], [at(1.02), -0.44, 0.25, 0.6, 0.7], [at(0.9), 0.05, -0.3, 0.6, 0.75], [at(0.84), 0.42, 0.1, 0.6, 0.7], [at(0.62), -0.22, 0.15, 0.6, 0.7]];
const HOOVES = [...LAND, ...WALK, ...STOOD];

// One hoof, `u` to its toe, in hooves: how far inside its edge (1: on it), and what of it bears: the wall all round, the frog behind.
function hoof(u, v) {
  const heel = step(-0.55, -1.0, u), q = Math.hypot(u * (u > 0 ? 0.95 : 1.02), v * (1.02 + 0.1 * heel)), notch = step(0.34, 0.1, Math.abs(v)) * step(-0.5, -0.8, u);
  const wall = step(0.62, 0.76, q) * step(1.06, 0.97, q) * (1 - notch), sole = step(1.0, 0.9, q), frog = step(0.05, -0.05, Math.abs(v) - 0.3 * clamp01(0.35 - u)) * step(-0.95, -0.85, u) * step(0.4, 0.25, u);
  return [q, clamp01(Math.max(wall, sole * (0.5 - 0.46 * frog)) - 0.4 * notch * sole)];
}
const local = (x, z, [px, pz, r]) => { const c = Math.cos(r), s = Math.sin(r), u = x - px, v = z - pz; return [(u * c + v * s) / R, (v * c - u * s) / R]; };
function tread(x, z) {
  let sink = 0, rim = 0, own = 0;
  for (const h of HOOVES) {
    const [u, v] = local(x, z, h); if (Math.abs(u) > 2.6 || Math.abs(v) > 2.4) continue;
    const [q, s] = hoof(u + 0.07 * (noise(x * 40, z * 40) - 0.5), v), lump = clamp01(noise(x * 17 + 9, z * 17) * 1.9 - 0.3);
    if (q < 1.05) { rim *= step(0.9, 1.05, q); sink = Math.max(s * h[3], sink * step(0.9, 1.05, q)); } else rim = Math.max(rim, Math.exp(-(((q - 1.2 - 0.25 * lump) / 0.24) ** 2)) * lump ** 1.5 * (0.55 + 0.45 * clamp01(0.5 - u)) * h[4]);
    own = Math.max(own, h[4] * step(1.25 + 1.3 * lump, 0.95, q));
  }
  return [sink, rim, own];
}
// The splash it came down in, thrown out in tongues; and the mess at the door.
function splash(x, z) {
  const wx = 0.5 * (fbm(x * 3.1 + 5, z * 3.1, 3) - 0.5), wz = 0.5 * (fbm(x * 3.1 + 40, z * 3.1 + 8, 3) - 0.5), u = x - at(4.27) + wx; z += wz;
  const a = Math.atan2(z, u), r = Math.hypot(u * 0.92, z), ray = noise(Math.cos(a) * 4.2 + 7, Math.sin(a) * 4.2 + 3), fine = noise(Math.cos(a) * 11 + 2, Math.sin(a) * 11 + 9);
  const reach = 0.6 + 0.42 * ray ** 2 + 0.22 * (fine - 0.5), fleck = step(0.74, 0.8, noise(x * 24 + wx * 30, z * 24)) * step(1.15, 0.7, r);
  return Math.max(step(reach, reach - 0.2, r), 0.8 * fleck);
}
const mess = (x, z) => { const q = Math.hypot((x - at(1.05)) / 0.86, z / 0.78) + 0.75 * (fbm(x * 2.8 + 3, z * 2.8 + 1, 3) - 0.5); return 0.85 * step(1.02, 0.72, q); };

function sculpt(x, z) {
  const [sink, rim, own] = tread(x, z), s = splash(x, z), m = mess(x, z), body = Math.max(s, m, own), edge = step(0, 0.1, W / 2 - Math.abs(x)) * step(0, 0.1, D / 2 - Math.abs(z));
  // (Thrown outward from under it: ridges round the four.)
  const r = Math.hypot(x - at(4.27), z), wave = s * 0.5 * (1 + Math.sin(r * 26 + 5 * noise(x * 3, z * 3))) * step(0.3, 0.6, r);
  let h = 0.005 + body * (0.014 + 0.03 * fbm(x * 5, z * 5, 3) + 0.012 * (noise(x * 21, z * 21) - 0.5)) + rim * 0.03 + 0.012 * wave;
  h = mix(h, 0.004, 0.94 * sink);
  return { h, sink, rim, body, a: clamp01(Math.max(step(0.06, 0.45, body) * 0.97, sink * 0.95, rim)) * edge };
}
const MUD = lin('#443629'), WET = lin('#1f1811'), PALE = lin('#6d5a45'), POOL = lin('#2b3436');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function surface(x, z, s, dent) {
  const grain = fbm(x * 18, z * 18, 2);
  let c = lerp3(lerp3(WET, MUD, clamp01(0.3 + grain * 0.75 - dent * 16)), PALE, clamp01(-dent * 42 - 0.12) * 0.75);
  c = c.map((n) => n * (1 - 0.72 * clamp01(dent * 42)) * (0.84 + 0.32 * grain));
  const pool = 0.7 * step(0.4, 0.5, s.sink) * step(0.95, 0.8, s.sink) * step(at(3.7), at(4.0), x);       // (rain stands in the four, they are so deep)
  c = lerp3(c, POOL, 0.6 * pool);
  return { c, wet: clamp01(0.3 + 0.45 * pool + 0.1 * s.sink - 6 * Math.abs(dent) + (grain - 0.5) * 0.3), a: s.a };
}

// --- the door: u along the leaf from its hinge, v up it ----------------------------------------------------------
const DW = 1.9, DD = 1.18, DM = 1.05;             // the patch on it: x runs down the leaf, z across it, toward the hinge
const KNOCK = [[0.4, 1.66, 1.4, 1], [0.79, 1.5, 1.72, 1]];     // the two: where, which way the toe points (up), how deep
const uv = (x, z) => [LEAF_W / 2 - z, DM - x];
function knocked(u, v) {
  let sink = 0, near = 9, crack = 0, raw = 0, mud = 0;
  KNOCK.forEach(([cu, cv, a], i) => {
    const c = Math.cos(a), s = Math.sin(a), du = (u - cu) / R, dv = (v - cv) / R, [q, k] = hoof(du * c + dv * s, dv * c - du * s), rag = fbm(u * 23 + i * 7, v * 9, 3) - 0.5;
    sink = Math.max(sink, k, 0.75 * step(1.02, 0.9, q)); near = Math.min(near, q);
    // Split along the grain, up and down from it; and the paint off round the edge.
    for (const [o, up, down] of [[-0.92, 0.3, 0.42], [-0.35, 0.16, 0.2], [0.4, 0.26, 0.14], [0.95, 0.2, 0.5]]) {
      const way = v - cv, len = way > 0 ? up : down, t = Math.abs(way) / len, d = Math.abs(u - cu - o * R - 0.014 * (noise(v * 9, i * 5 + o * 9) - 0.5) * 2);
      if (t < 1 && q > 0.75) { const w = 0.0065 * (1 - t) + 0.0012; crack = Math.max(crack, step(w, w * 0.45, d)); raw = Math.max(raw, step(w * 3.4, w * 1.1, d + 0.006 * (noise(v * 60, u * 20) - 0.5)) * (1 - t)); }
    }
    raw = Math.max(raw, step(1.36 + 0.9 * rag, 1.16 + 0.9 * rag, q) * step(0.92, 1.0, q));
    // What was on it: all round, and run down from it.
    const col = noise(u * 34, i * 9 + 2), run = step(0.42, 0.75, col) * step(cv + 0.02, cv - 0.06, v) * step(1.25, 0.85, Math.abs(du)) * step(cv - 0.35 - 1.1 * col, cv - 0.15 - 0.8 * col, v);
    mud = Math.max(mud, step(2.0 + 1.6 * rag, 1.0 + 0.9 * rag, q) * step(0.34, 0.5, noise(u * 15 + 4, v * 15 + i)), run * 0.95, step(0.74, 0.8, noise(u * 46, v * 46)) * step(4.2, 1.6, q));
  });
  return { sink, near, crack, raw, mud };
}
const dented = (x, z) => {
  const [u, v] = uv(x, z), k = knocked(u, v), edge = step(0, 0.02, DD / 2 - Math.abs(z)) * step(0, 0.05, DW / 2 - Math.abs(x));
  return { h: 0.03 - 0.022 * k.sink - 0.01 * k.crack + 0.005 * k.mud * noise(u * 40, v * 40) + 0.003 * k.raw * noise(u * 130, v * 9), ...k, u, v, a: clamp01(Math.max(k.sink, k.crack, k.raw, k.mud * 0.94)) * edge };
};
const WOOD = lin('#8d6c47'), DARK = lin('#3a2a1b'), HOLE = lin('#070605');
function dentedSurface(x, z, s, dent) {
  const fibre = noise(s.u * 150, s.v * 7), grain = fbm(s.u * 20, s.v * 20, 2);
  let c = lerp3(DARK, WOOD, clamp01(0.15 + 1.1 * fibre));
  const old = clamp01(s.mud * (s.raw > 0.3 ? 0.35 : 1)); c = lerp3(c, lerp3(WET, MUD, clamp01(0.2 + grain)), Math.max(old, step(0.2, 0.6, s.sink) * 0.55));
  c = lerp3(c, HOLE, Math.max(s.crack, 0.62 * step(0.55, 1, s.sink)));
  return { c: c.map((n) => n * (1 - 0.6 * clamp01(dent * 40))), wet: 0.5 * old * (1 - s.crack), a: s.a };
}
const flat = () => ({ h: 0.004 });

// --- what stands off it: clods, splinters. Flat faces, each with its colour ------------------------------------------
function bits(seed0) {
  const pos = [], col = [], C = new THREE.Color(); let seed = seed0;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % 10007) / 10007 * (b - a); };
  const tri = (a, b, c, hex, k = 1) => { C.set(hex); pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(C.r * k, C.g * k, C.b * k); };
  const clod = (x, y, z, s, hex = '#33281d', flatten = 0.6) => {
    const a = rnd(0, TAU), ring = (y0, r) => Array.from({ length: 5 }, (_, i) => { const q = a + i / 5 * TAU, k = s * r * rnd(0.75, 1.15); return [x + Math.cos(q) * k, y + y0 * s * flatten, z + Math.sin(q) * k]; }), lo = ring(0, 1), hi = ring(0.75, 0.7), top = [x, y + s * flatten, z];
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5, k = rnd(0.7, 1.3); tri(lo[i], hi[j], lo[j], hex, k * 0.8); tri(lo[i], hi[i], hi[j], hex, k); tri(hi[i], top, hi[j], hex, k * 1.15); }
  };
  const splint = (a, b, w, hex) => { const n = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = Math.hypot(n[1], n[2], n[0]) || 1, side = Math.abs(n[1]) > 0.5 * s ? [w, 0, 0] : [0, w, w * 0.5], up = Math.abs(n[1]) > 0.5 * s ? [0, 0, w * 0.8] : [0, w, 0]; const p = side.map((v, i) => a[i] + v), q = side.map((v, i) => a[i] - v), r = up.map((v, i) => a[i] + v); tri(p, r, b, hex, 1.15); tri(r, q, b, hex, 0.8); tri(q, p, b, hex, 0.6); };
  const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
  return { rnd, clod, splint, geo };
}
const RAW = ['#a5845a', '#8d6c47', '#6d5136'];
function onGround() {
  const b = bits(90210);
  for (let i = 0; i < 15; i++) { const a = b.rnd(0, TAU), r = b.rnd(0.62, 1.0); b.clod(at(4.27) + Math.cos(a) * r, 0.006, Math.sin(a) * r * 0.95, b.rnd(0.02, 0.055)); }
  for (let i = 0; i < 9; i++) b.clod(at(b.rnd(0.35, 0.75)), 0.006, b.rnd(-0.5, 0.5), b.rnd(0.02, 0.05));
  for (let i = 0; i < 9; i++) { const x = at(b.rnd(0.4, 1.25)), z = b.rnd(-0.6, 0.6), a = b.rnd(0, TAU), l = b.rnd(0.06, 0.2); b.splint([x, 0.03, z], [x + Math.cos(a) * l, 0.045, z + Math.sin(a) * l], b.rnd(0.006, 0.012), RAW[i % 3]); }
  return b.geo();
}
function onDoor(f) {
  const b = bits(5557);
  for (const [cu, cv, a] of KNOCK) for (let i = 0; i < 11; i++) {
    const q = a + Math.PI + (i / 10 - 0.5) * 5.2, r = R * b.rnd(0.98, 1.16), u = cu + Math.cos(q) * r, v = cv + Math.sin(q) * r, up = Math.sin(q) > 0 ? 1 : -1, l = b.rnd(0.03, 0.1);
    b.splint([u, v, f * (FACE + 0.002)], [u + b.rnd(-0.015, 0.015), v - up * l * 0.75, f * (FACE + b.rnd(0.018, 0.055))], b.rnd(0.004, 0.009), RAW[i % 3]);
  }
  return b.geo();
}

export const hoofKnock = {
  on: 'door',
  paint() {},
  prop(k, P, c) {
    const f = c.face, L = c.leaf;
    const road = k.bake('hoofKnock', () => bakeRelief({ w: W, d: D, sample: sculpt, surface })), door = k.bake('hoofKnockDoor', () => bakeRelief({ w: DW, d: DD, sample: dented, surface: dentedSurface }));
    const Q = k.group(P, 0, 0, MID, Math.PI / 2), mud = k.ground(reliefMaterial(road, { tint: new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1])), shine: 0.42, lift: 0.36 }));
    k.lay(Q, reliefGeometry(road, { nx: 42, nz: 9, sample: (x, z) => ({ h: 0.5 * sculpt(x, z).h }), alpha: (x, z) => sculpt(x, z).a }), mud).receiveShadow = true;
    const loose = k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#2a2119', emissiveIntensity: 0.35 }));
    k.lay(Q, onGround(), loose).castShadow = true;
    const mat = k.ground(reliefMaterial(door, { shine: 0.4, lift: 0.3, mirror: f < 0 }));
    const panel = k.add(L, reliefGeometry(door, { nx: 2, nz: 2, sample: flat, alpha: () => 1, mirror: f < 0 }), mat, LEAF_W / 2, DM, f * FACE);
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, f), new THREE.Vector3(-f, 0, 0)));
    panel.castShadow = false; panel.receiveShadow = true; panel.renderOrder = 3;
    k.add(L, onDoor(f), loose).castShadow = true;
    // The lump that lets go: from under the lower of the two, down the wood, and off it.
    const lump = bits(333); lump.clod(0, 0, 0, 0.036, '#3a2e22', 0.9);
    const gob = k.add(L, lump.geo(), loose), [gu, gv] = KNOCK[1]; gob.castShadow = false;
    const u = mud.userData.beat, w = mat.userData.beat, X = (q) => f * (q - LEAF_W / 2);
    // (For whoever finds it: `hand` the lower dent, across the leaf's face from its middle, and up; `land`, `line`: how far out from the door it came down, and
    // came by. `fall` 0..1: how far the lump has got: to a half down the wood, from there through the air.)
    const show = c.show = { beat: null, frame: 'leaf', hand: [X(gu), gv], high: [X(KNOCK[0][0]), KNOCK[0][1]], reach: LEAF_W / 2, out: FACE,
      // (The door may hang ajar, and whoever finds it faces the leaf: where a spot of the trail is from there. `x` along the wall, `out` from it.)
      road(x, out) { const r = L.rotation.y, b = r + (f < 0 ? Math.PI : 0), dx = x - L.position.x - Math.cos(r) * LEAF_W / 2, dz = out + Math.sin(r) * LEAF_W / 2; return [dx * Math.cos(b) - dz * Math.sin(b), dz * Math.cos(b) + dx * Math.sin(b)]; },
      side: f, land: 4.27, far: 5.6, fall: 0, zoom: 0, close: { at: [0, 1, 1], from: [1, 1.5, 3] },
      light(x, z, a) { u.uTorch.value.set(at(z), x, a); u.uLamp.value.set(0.72, 0, 0.69); }, lightDoor(x, y, a) { w.uTorch.value.set(DM - y, -f * x, a); w.uLamp.value.set(0.4, 0.3, 0.86); } };
    return (t) => {
      if (show.beat === null) { const s = t % EVERY; show.fall = s < 6 ? 0 : s < 9 ? 0.5 * ((s - 6) / 3) ** 1.6 : Math.min(1, 0.5 + (s - 9) / 0.9); u.uTorch.value.z = w.uTorch.value.z = 0; }
      const q = Math.min(1, show.fall * 2), d = clamp01(show.fall * 2 - 1), y = gv - 0.1 - 0.34 * q, drop = (y - GROUND) * d * d;
      gob.position.set(gu + 0.015 * Math.sin(q * 5), y - drop, f * (FACE + 0.012 + 0.09 * d)); gob.scale.set(1, 1 + 0.5 * q * (1 - d), 0.7); gob.visible = show.fall < 0.999 && show.fall > 0.001;
    };
  },
};
