// HF Hoofprints From Nowhere (the designer's own, 2027-01-02). A line of hoofprints, as regular as any horse's at a walk, across the open ground.
// Followed back, they come to a wall. They don't begin there: they come down it, in the same stride, from over the top, each one bitten into the
// wall as if it had been the ground. The mud is thick on them at the wall, and wears off as they go.
// Beat (every 12 s): the mud is still wet. A lump of it lets go of a print on the wall, slides, and drops.
//
// True of every holder (the headless rider's horse, the coach's, the Ankou's, the kelpie): a big horse, unshod, and no rider's foot.
// The mud takes the colour of the ground it lies on (GROUNDS), as the pawprints do.
import * as THREE from 'three';
import { GROUNDS } from './pawprints.js';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, EVERY = 12, WALL = 0.184;
const R = 0.115;                                  // a hoof, half across: a big horse's
const TOP = 2.6, TALL = 8.6;                       // the wall's height on the board, and the tallest there is while a scene is filmed (sceneShell.js ROOMS).
                                                  // (TOP is two strides: the picture of them goes on and on, upward.)
// `s`: how far along they have come, metres: up the wall below 0, out over the ground above. Near side, off side, and so on, STRIDE / 2 apart; the hind
// foot of a side comes down PAIR behind the fore. (Nothing in it is random but a hair's breadth: a horse at a walk is a clock.)
// So that none comes down across the foot of the wall, or the curb a metre out from it, FIRST is where it is.
const STRIDE = 1.3, PAIR = 0.28, FIRST = 0.775, WIDE = 0.19;
const HOOVES = Array.from({ length: 30 }, (_, i) => {
  const j = (i >> 1) - 5, fore = i % 2 === 0, side = j % 2 ? 1 : -1, hair = (k) => noise(i * 7.3 + k, k * 5.1) - 0.5;
  return { s: FIRST + j * STRIDE / 2 - (fore ? 0 : PAIR) + 0.012 * hair(1), z: side * (fore ? WIDE : WIDE - 0.02) + 0.014 * hair(2), r: side * 0.06 + 0.05 * hair(3) };
});
const mudAt = (s) => 1 - 0.6 * step(1.2, 6.4, s);          // how much is left on them

// One hoof, `u` to its toe, in hooves: how far inside its edge (1: on it), and what of it bears: the wall all round, the frog behind.
function hoof(u, v) {
  const heel = step(-0.55, -1.0, u), q = Math.hypot(u * (u > 0 ? 0.95 : 1.02), v * (1.02 + 0.1 * heel)), notch = step(0.34, 0.1, Math.abs(v)) * step(-0.5, -0.8, u);
  const wall = step(0.62, 0.76, q) * step(1.06, 0.97, q) * (1 - notch), sole = step(1.0, 0.9, q), frog = step(0.05, -0.05, Math.abs(v) - 0.3 * clamp01(0.35 - u)) * step(-0.95, -0.85, u) * step(0.4, 0.25, u);
  return [q, clamp01(Math.max(wall, sole * (0.5 - 0.46 * frog)) - 0.4 * notch * sole)];
}
const into = (s, z, h) => { const c = Math.cos(h.r), n = Math.sin(h.r), u = s - h.s, v = z - h.z; return [(u * c + v * n) / R, (v * c - u * n) / R]; };

// --- on the ground ---------------------------------------------------------------------------------------------
function tread(s, z) {
  let sink = 0, rim = 0, own = 0;
  for (const h of HOOVES) {
    const [u, v] = into(s, z, h); if (Math.abs(u) > 2.4 || Math.abs(v) > 2.4) continue;
    const [q, k] = hoof(u + 0.06 * (noise(s * 40, z * 40) - 0.5), v), lump = clamp01(noise(s * 17 + 9, z * 17) * 1.9 - 0.3), mud = mudAt(h.s);
    if (q < 1.05) { rim *= step(0.9, 1.05, q); sink = Math.max(k, sink * step(0.9, 1.05, q)); } else rim = Math.max(rim, Math.exp(-(((q - 1.2 - 0.2 * lump) / 0.22) ** 2)) * lump ** 1.5 * (0.55 + 0.45 * clamp01(0.5 - u)) * mud);
    own = Math.max(own, mud * step(1.22 + 0.95 * lump * mud, 0.95, q));
  }
  return [sink, rim, own];
}
const D = 1.0;
function sculpt(s, z) {
  const [sink, rim, own] = tread(s, z), fleck = step(0.76, 0.81, noise(s * 26, z * 26)) * step(0.48, 0.2, Math.abs(z)) * step(3.2, 0.3, s) * 0.8, body = Math.max(own, fleck), mud = mudAt(s);
  let h = 0.004 + body * (0.01 + 0.022 * fbm(s * 5, z * 5, 3) + 0.01 * (noise(s * 21, z * 21) - 0.5)) + rim * 0.024;
  h = mix(h, 0.003, 0.94 * sink);
  return { h, sink, body, a: clamp01(Math.max(step(0.06, 0.45, body) * 0.97, sink * 0.95, rim)) * step(0, 0.08, D / 2 - Math.abs(z)) * (0.3 + 0.7 * mud) * step(6.55, 5.6, s) };
}
const MUD = lin('#443629'), WET = lin('#1f1811'), PALE = lin('#6d5a45');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function surface(s, z, p, dent) {
  const grain = fbm(s * 18, z * 18, 2);
  const c = lerp3(lerp3(WET, MUD, clamp01(0.3 + grain * 0.75 - dent * 16)), PALE, clamp01(-dent * 42 - 0.12) * 0.75).map((n) => n * (1 - 0.72 * clamp01(dent * 42)) * (0.84 + 0.32 * grain));
  return { c, wet: clamp01(mudAt(s) * (0.34 + 0.15 * p.sink) - 6 * Math.abs(dent) + (grain - 0.5) * 0.3), a: p.a };
}
// Two lengths of it, each with its own picture (so that a hoof is as sharp as it should be): they meet between two prints.
const PARTS = [[0.02, 2.95], [2.95, 6.6]].map(([a, b]) => ({ w: b - a, mid: (a + b) / 2, sample: (x, z) => sculpt(x + (a + b) / 2, z), surface: (x, z, p, d) => surface(x + (a + b) / 2, z, p, d) }));

// --- on the wall: x runs down it, from the middle of it; z across ----------------------------------------------------
const WD = 1.1, ON = HOOVES.filter((h) => h.s < 0);
function bitten(s, z) {
  let sink = 0, crack = 0, raw = 0, mud = 0, bed = 0;
  ON.forEach((h, i) => {
    const [u0, v0] = into(s, z, h); if (Math.hypot(u0, v0) > 5) return;
    const u = u0 * 0.93 + 0.34 * (fbm(s * 11 + i * 3, z * 11, 3) - 0.5), v = v0 * (1.03 + 0.05 * u0) + 0.34 * (fbm(s * 11 + 50, z * 11 + i * 3, 3) - 0.5), [q, k0] = hoof(u, v), k = k0 * (0.85 + 0.15 * step(-0.7, 0.3, u0)) * (0.82 + 0.18 * step(0.3, 0.6, noise(s * 60, z * 60))), rag = fbm(s * 16 + i * 7, z * 16, 3) - 0.5;
    sink = Math.max(sink, k); if (q < 1) bed = Math.max(bed, step(1.0, 0.92, q));
    // One crack from some of them, off the toe, the way they were going.
    if (i % 3 === 0 && u0 > 0.8) { const t = (u0 - 0.9) / (1.4 + 1.6 * noise(i, 3)), d = Math.abs(v0 - 0.9 * (fbm(s * 7 + i, i * 3, 3) - 0.5)) * R, w = 0.006 * (1 - t) + 0.001; if (t > 0 && t < 1) { crack = Math.max(crack, step(w, w * 0.45, d)); raw = Math.max(raw, 0.6 * step(w * 3, w, d) * (1 - t)); } }
    raw = Math.max(raw, 0.5 * step(1.16 + 0.7 * rag, 1.03 + 0.7 * rag, q) * step(0.94, 1.0, q));
    const col = noise(z * 34, i * 9 + 2), run = step(0.55, 0.8, col) * step(0.05, 0.12, s - h.s) * step(1.1, 0.7, Math.abs(v)) * step(0.1 + 0.4 * col, 0.02 + 0.3 * col, s - h.s - 0.08);
    mud = Math.max(mud, step(1.75 + 1.3 * rag, 1.1 + 0.8 * rag, q) * step(0.22, 0.4, noise(z * 13 + 4, s * 13 + i)), run * 0.9, step(0.8, 0.85, noise(z * 40, s * 40)) * step(2.4, 1.3, q));
  });
  return { sink, crack, raw, mud, bed };
}
const wallAt = (x, z) => {
  const s = x - TOP / 2, k = bitten(s, z), edge = step(0, 0.03, WD / 2 - Math.abs(z));
  return { h: 0.03 - 0.008 * k.bed - 0.02 * k.sink - 0.01 * k.crack + 0.005 * k.mud * noise(z * 40, s * 40) + 0.003 * k.raw * noise(z * 90, s * 90), ...k, s, z, a: clamp01(Math.max(k.bed, k.crack, k.raw, k.mud * 0.94)) * edge };
};
const GRIT = lin('#8f8375'), DUST = lin('#4d443b'), HOLE = lin('#070605');
function wallSurface(x, z, p, dent) {
  const grain = fbm(p.s * 22, z * 22, 2);
  let c = lerp3(DUST, GRIT, clamp01(0.1 + 1.1 * noise(p.s * 70, z * 70)));
  const old = clamp01(p.mud * (p.raw > 0.3 ? 0.35 : 1)); c = lerp3(c, lerp3(WET, MUD, clamp01(0.2 + grain)), Math.max(old * (1 - p.bed), 0.8 * p.bed));
  c = lerp3(c, PALE, 0.42 * p.bed * step(0.3, 0.05, p.sink));      // (the frog, and the heel behind it: they stand proud)
  c = lerp3(c, HOLE, Math.max(p.crack, 0.9 * step(0.5, 0.85, p.sink) + 0.3 * p.bed * step(0.3, 0.5, p.sink)));
  return { c: c.map((n) => n * (1 - 0.35 * clamp01(dent * 40))), wet: 0.5 * old * (1 - p.crack), a: p.a };
}
const flat = () => ({ h: 0.004 });

// --- what lies about: clods off the hooves, and a crumb or two off the wall -----------------------------------------
function bits(seed0) {
  const pos = [], col = [], C = new THREE.Color(); let seed = seed0;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % 10007) / 10007 * (b - a); };
  const tri = (a, b, c, hex, k) => { C.set(hex); pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(C.r * k, C.g * k, C.b * k); };
  const clod = (x, y, z, s, hex = '#33281d', flatten = 0.6) => {
    const a = rnd(0, TAU), ring = (y0, r) => Array.from({ length: 5 }, (_, i) => { const q = a + i / 5 * TAU, k = s * r * rnd(0.75, 1.15); return [x + Math.cos(q) * k, y + y0 * s * flatten, z + Math.sin(q) * k]; }), lo = ring(0, 1), hi = ring(0.75, 0.7), top = [x, y + s * flatten, z];
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5, k = rnd(0.7, 1.3); tri(lo[i], hi[j], lo[j], hex, k * 0.8); tri(lo[i], hi[i], hi[j], hex, k); tri(hi[i], top, hi[j], hex, k * 1.15); }
  };
  const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
  return { rnd, clod, geo };
}
function about() {
  const b = bits(90210);
  for (let i = 0; i < 12; i++) b.clod(b.rnd(0.04, 0.4), 0.004, b.rnd(-0.5, 0.5), b.rnd(0.012, 0.04), i % 3 ? '#33281d' : '#7d7266');
  for (let i = 0; i < 9; i++) b.clod(b.rnd(0.5, 3.4), 0.004, b.rnd(-0.42, 0.42), b.rnd(0.012, 0.028));
  return b.geo();
}

export const hoofWall = {
  on: 'wall',
  // (Nothing stands on the line of them.)
  clears: () => [0.5, 1.4, 2.3, 3.2, 4.1, 5, 5.9].map((z) => [0, z, 0.6]),
  paint() {},
  prop(k, P, c) {
    const Q = k.group(P, 0, 0, WALL, -Math.PI / 2), tint = new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1]));      // (Q's x: out from the wall)
    const road = PARTS.map((part, i) => {
      const baked = k.bake(`hoofWall${i}`, () => bakeRelief({ w: part.w, d: D, sample: part.sample, surface: part.surface })), mat = k.ground(reliefMaterial(baked, { tint, shine: 0.42, lift: 0.36 }));
      const g = reliefGeometry(baked, { nx: 24, nz: 7, sample: (x, z) => ({ h: 0.5 * part.sample(x, z).h }), alpha: (x, z) => part.sample(x, z).a }); g.translate(part.mid, 0, 0);
      k.lay(Q, g, mat).receiveShadow = true; return { u: mat.userData.beat, mid: part.mid };
    });
    const loose = k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#2a2119', emissiveIntensity: 0.35 }));
    k.lay(Q, about(), loose).castShadow = true;
    const on = k.bake('hoofWallUp', () => bakeRelief({ w: TOP, d: WD, sample: wallAt, surface: wallSurface })), mat = k.ground(reliefMaterial(on, { shine: 0.4, lift: 0.3 }));
    const hung = reliefGeometry(on, { xs: Array.from({ length: 41 }, (_, i) => TOP / 2 - TALL * (1 - i / 40)), zs: [-WD / 2, 0, WD / 2], sample: flat, alpha: () => 1 }), rest = hung.attributes.position.array.slice(), tone = new Float32Array(rest.length / 3 * 4).fill(1);
    for (const t of [on.map, on.normal]) t.wrapS = THREE.RepeatWrapping;
    hung.setAttribute('color', new THREE.BufferAttribute(tone, 4)); mat.vertexColors = true;
    // As high as the wall is, and, of that, as high as has been seen.
    const reach = (tall, seen) => {
      const at = hung.attributes.position, uv = hung.attributes.uv;
      for (let i = 0; i < at.count; i++) { const x = Math.max(rest[i * 3], TOP / 2 - tall); at.setX(i, x); uv.setX(i, x / TOP + 0.5); tone[i * 4 + 3] = step(seen + 0.2, seen - 0.1, TOP / 2 - x); }
      at.needsUpdate = uv.needsUpdate = hung.attributes.color.needsUpdate = true;
    };
    const panel = k.add(c.wall, hung, mat, 0, TOP / 2, WALL); let was = '';
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
    panel.castShadow = false; panel.receiveShadow = true; panel.renderOrder = 3;
    // The lump that lets go: from under one of them, at the height of a face.
    const lump = bits(333); lump.clod(0, 0, 0, 0.036, '#3a2e22', 0.9);
    const from = HOOVES.reduce((a, b) => (Math.abs(b.s + 1.5) < Math.abs(a.s + 1.5) ? b : a)), gob = k.add(c.wall, lump.geo(), loose); gob.castShadow = false;
    const w = mat.userData.beat;
    // (For whoever finds it: `hand` the foot of the wall where they come down it; `roof`: how high the wall is (play.js); `seen`: how far up it their light has been. `fall` 0..1: how far the lump has got.)
    const show = c.show = { beat: null, frame: 'wall', hand: [0, 0.16], out: WALL, seen: TALL, roof: TOP, fall: 0, zoom: 0, up: 0, close: { at: [0, 1, 1], from: [-1, 1, 3] },
      light(x, out, a) { for (const r of road) { r.u.uTorch.value.set(out - WALL - r.mid, -x, a); r.u.uLamp.value.set(0.55, 0, 0.83); } },
      lightWall(x, y, a) { w.uTorch.value.set(TOP / 2 - y, -x, a); w.uLamp.value.set(0.5, 0.3, 0.8); } };
    return (t) => {
      if (show.beat === null) { const q = t % EVERY; show.fall = q < 6 ? 0 : q < 9 ? 0.5 * ((q - 6) / 3) ** 1.6 : Math.min(1, 0.5 + (q - 9) / 0.9); for (const r of road) r.u.uTorch.value.z = 0; w.uTorch.value.z = 0; }
      if (show.beat === null) { show.roof = TOP; show.seen = TALL; }
      const now = `${show.roof}|${show.seen.toFixed(2)}`; if (now !== was) { was = now; reach(Math.min(TALL, show.roof), show.seen); }
      const q = Math.min(1, show.fall * 2), d = clamp01(show.fall * 2 - 1), y = -from.s - 0.12 - 0.3 * q;
      gob.position.set(-from.z + 0.015 * Math.sin(q * 5), y - (y - 0.02) * d * d, WALL + 0.012 + 0.1 * d); gob.scale.set(1, 1 + 0.5 * q * (1 - d), 0.7); gob.visible = show.fall < 0.999 && show.fall > 0.001;
    };
  },
};
