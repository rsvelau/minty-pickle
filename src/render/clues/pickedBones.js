// BN Bones Picked Clean (redesigned 2027-01-01). A woodpile, and it is bones. Somebody has laid them up as carefully as a winter's
// firewood: crisscrossed stacks at both ends to hold it, the longest at the bottom, course by course shorter; ribs nested in a
// sheaf; the small ones out in rows beside it, each row by size. It was begun a while ago: the lowest are dry and yellow.
// The top ones are wet, and in the cold they steam. And there is a space left in the top course.
// Beat: the steam comes off them thicker, and thins.
//
// True of every holder (the Wendigo, the Redcaps, the Ghūl, the Hidebehind, the Ushi-Oni): they eat people, and come back to
// it. No skull, no toothmark, nothing of what did it: the neatness does the work.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const rnd = (i, n = 0) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5), TAU = Math.PI * 2;
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const srgb = (x) => 255 * (x <= 0.0031308 ? Math.max(0, x) * 12.92 : 1.055 * Math.min(1, x) ** (1 / 2.4) - 0.055);

// --- how it is laid (metres; x along the pile, whoever finds it comes from +z) --------------------------------------------
const Z = -0.42, HALF = 0.64, ROW = 0.098, COLS = 12;
const STEPS = [0.62, 0.5, 0.39];      // how long the bones of each pair of rows are: thighs, shins, upper arms
const TOP = ROW * 6, FORE = 0.33;      // the top course: forearms
// Its places, by size from the left: how long each is, and the one that is empty.
const SLOTS = 9, EMPTY = 6, slotX = (i) => -HALF + 0.075 + i * ((HALF * 2 - 0.15) / (SLOTS - 1));
const GAP = slotX(EMPTY);

// --- its pictures ---------------------------------------------------------------------------------------------------------
// One sheet of 512. Up the side, strips of bone, 256 long (a whole bone, end to end) and 64 round: dry, clean, wet, two of each. Under them the
// face of the pile: 6 rows of knuckled ends.
const PX = 512, FACE = { y: 196, h: 312 };
const OLD = lin('#b59d6c'), BONE = lin('#dccdaa'), PALE = lin('#efe5cc'), DIRT = lin('#3a2c1b'), BLACK = lin('#0c0806'), PINK = lin('#c98a78'), RED = lin('#6b1512'), GRISTLE = lin('#dfc3b4'), FAT = lin('#d9bd7c');
function skin(kind, u, v, seed) {
  const end = Math.max(step(0.24, 0.08, u), step(0.76, 0.92, u)), x = u * 9 + seed * 20, y = v * 4, grain = fbm(u * 5 + seed * 9, v * 26, 3), pit = noise(u * 130, v * 34 + seed * 7);
  let c = lerp3(kind ? BONE : OLD, kind ? PALE : BONE, 1.3 * (grain - 0.25));
  // (The ends are open bone, like a sponge; a hair crack or two runs the length of the dry ones.)
  c = lerp3(c, DIRT, end * 0.6 * step(0.5, 0.75, pit) + (kind ? 0.12 : 0.34) * step(0.45, 0.8, fbm(x, y + 3, 3)));
  if (kind === 0) c = lerp3(c, DIRT, 0.9 * step(0.02, 0.008, Math.abs(v - 0.4 - 0.1 * fbm(u * 6 + seed, 2, 2))) * step(0.2, 0.3, u) * step(0.85, 0.7, u));
  if (kind === 2) {
    // Just picked: pink, red in the hollows at its ends, strings of sinew left by the joints.
    c = lerp3(c, PINK, 0.55 * step(0.3, 0.7, fbm(x * 0.6 + 8, y, 2))); c = lerp3(c, RED, (0.25 + 0.75 * end) * step(0.46, 0.68, fbm(u * 14 + seed * 5, v * 9, 3)));
    c = lerp3(c, GRISTLE, step(0.38, 0.2, Math.min(u, 1 - u)) * step(0.6, 0.72, noise(u * 6 + seed, v * 30)) * 0.85); c = lerp3(c, FAT, 0.5 * end * step(0.6, 0.75, noise(u * 40, v * 14 + seed)));
  }
  return c;
}
// An end as it is seen from the front: two knuckles side by side, a groove between; x, y from its middle in its own radius.
const knuckle = (x, y, two) => { const q = (a, b, r) => Math.max(0, 1 - (a * a + b * b) / (r * r)) ** 0.5, all = q(x, y * 1.15, 0.96); return two > 0.4 ? Math.max(q(x - 0.4, y * 0.8, 0.6), q(x + 0.42, y * 0.85, 0.55) * 0.92, all * 0.66) : all * (1 - 0.32 * step(0.42, 0.1, Math.hypot(x + 0.1, y - 0.06))); };
// The face at x (0..1 along it), y (0..6 rows, up): how far out it stands (0..1, and 0 is the dark between), and which bone that is.
function face(x, y) {
  let best = 0, who = 0, r0 = 0;
  for (let r = Math.floor(y) - 1; r <= Math.floor(y) + 1; r++) {
    if (r < 0 || r > 5) continue;
    const n = COLS, off = (r % 2) * 0.5, u = x * n - off; for (let i = Math.floor(u); i <= Math.floor(u) + 1; i++) {
      const id = r * 31 + i, s = 0.55 + 0.07 * (rnd(id, 2) - 0.5), a = rnd(id, 3) * Math.PI * 1.3 + 0.3 * (fbm(x * 90, y * 7, 2) - 0.5), dx = u - i - 0.5 + 0.1 * (rnd(id, 4) - 0.5) + 0.5 - 0.5, dy = y - r - 0.5 + 0.1 * (rnd(id, 5) - 0.5), px = (dx * Math.cos(a) + dy * Math.sin(a)) / s, py = (dy * Math.cos(a) - dx * Math.sin(a)) / s;
      const h = knuckle(px, py, r > 3 ? 0 : rnd(id, 6)) * (0.8 + 0.3 * rnd(id, 7)); if (h > best) { best = h; who = id; r0 = r; }
    }
  }
  return { h: best, who, r: r0 };
}
function bakeSheet() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  function* paint() {
    const set = (i, j, c, l = 1) => { const o = (j * PX + i) * 4; data[o] = srgb(c[0] * l); data[o + 1] = srgb(c[1] * l); data[o + 2] = srgb(c[2] * l); data[o + 3] = 255; };
    for (let j = 0; j < 192; j++) { for (let i = 0; i < PX; i++) set(i, j, skin(j >> 6, ((i & 255) + 0.5) / 256, (j & 63) / 64, i >> 8)); if (j % 8 === 7) yield; }
    for (let j = 192; j < PX; j++) {
      const y = clamp01((j - FACE.y) / FACE.h) * 6;
      for (let i = 0; i < PX; i++) {
        const x = i / PX, f = face(x, y), e = 0.02, gx = (face(x + e / COLS, y).h - f.h) / e, gy = (face(x, y + e).h - f.h) / e, l = Math.hypot(gx, gy, 2.2);
        const age = clamp01((f.r + rnd(f.who, 8) - 0.3) / 5.5), pit = noise(x * 420, y * 60);
        let c = lerp3(lerp3(OLD, BONE, 1.5 * age), PALE, 0.8 * step(0.4, 0.8, fbm(x * 60, y * 9, 2)) * (0.4 + 0.6 * age));
        c = lerp3(c, DIRT, 0.55 * step(0.52, 0.78, pit) + 0.5 * step(0.5, 0.75, fbm(x * 30 + 9, y * 5, 3)) * (1 - 0.6 * age)); c = lerp3(c, RED, 0.6 * step(0.72, 1, age) * step(0.48, 0.66, fbm(x * 44, y * 7 + 30, 2)));
        set(i, j, lerp3(BLACK, c, step(0.08, 0.5, f.h)), (0.55 + 0.6 * step(0.1, 0.85, f.h)) * (0.8 + 0.6 * clamp01((-gy * 0.75 + 0.35 * -gx + 2.2 * 0.5) / l)));
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// --- the bones --------------------------------------------------------------------------------------------------------------
// A long bone: thick and split in two at the ends, waisted between. [how far along, how thick, how much wider than high]
const LONG = [[0, 0.62, 1.3], [0.075, 1, 1.35], [0.25, 0.5, 1], [0.78, 0.46, 1], [0.935, 0.92, 1.3], [1, 0.58, 1.25]];
const RIB = [[0, 1, 1], [0.06, 0.8, 1], [0.2, 0.8, 1], [0.38, 0.75, 1], [0.56, 0.72, 1], [0.74, 0.68, 1], [0.9, 0.62, 1], [1, 0.45, 1]];
function bones() {
  const pos = [], nor = [], uv = [], col = [], idx = [], V = new THREE.Vector3(), N = new THREE.Vector3();
  const api = {
    // From `a`, along `dir` for `len`, `r` thick at its thickest; kind: 0 dry, 1 clean, 2 wet; `light`: how much of it gets there; `bow`: metres it bends up in the middle.
    bone(a, yaw, pitch, len, r, { kind = 1, seed = 0, sides = 5, form = LONG, light = 1, roll = 0, bow = 0, flip = false } = {}) {
      const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll, yaw, pitch, 'YZX')).setPosition(...a), base = pos.length / 3;
      form.forEach(([f, t, wide]) => {
        for (let i = 0; i <= sides; i++) {
          const w = (i / sides) * TAU + 0.3, c = Math.cos(w), s = Math.sin(w), arc = Math.sin(Math.PI * f) * bow;
          V.set((f - 0.5) * len, s * r * t + arc, c * r * t * wide).applyMatrix4(M); N.set(f < 0.05 ? -0.8 : f > 0.95 ? 0.8 : 0, s, c).normalize().transformDirection(M);
          pos.push(V.x, V.y, V.z); nor.push(N.x, N.y, N.z); const l = light * (0.72 + 0.42 * N.y + 0.12 * N.z - 0.06 * N.x); col.push(l, l, l);
          uv.push(((seed % 2) * 256 + 3 + 250 * (flip ? 1 - f : f)) / PX, (kind * 64 + 3 + 58 * (i / sides)) / PX);
        }
      });
      const n = sides + 1, last = base + (form.length - 1) * n;
      for (let j = 0; j < form.length - 1; j++) for (let i = 0; i < sides; i++) { const p = base + j * n + i, q = p + n; idx.push(p, q, p + 1, q, q + 1, p + 1); }
      for (let i = 1; i < sides - 1; i++) idx.push(base, base + i, base + i + 1, last, last + i + 1, last + i);
      return api;
    },
    // A flat piece of the face of it: corners [x, y, z, u, v].
    sheet(P, nx, n) { const b = pos.length / 3; for (const [x, y, z, u, v, l = 1, m = n] of P) { pos.push(x, y, z); nor.push(...m); uv.push(u, v); col.push(l, l, l); } for (let i = 0; i < nx; i++) idx.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2); return api; },
    knob(P, tip, l) { const b = pos.length / 3; for (const [x, y, z, u, v] of [...P, tip]) { pos.push(x, y, z); uv.push(u, v); } for (const [x, y] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6], [0, 0.1]]) { nor.push(x, y, 0.6); const q = l * (x ? 0.8 + 0.2 * y : 1.05); col.push(q, q, q); } for (let i = 0; i < 4; i++) idx.push(b + i, b + (i + 1) % 4, b + 4); return api; },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; },
  };
  return api;
}
function pile() {
  const b = bones(), v = (row) => (FACE.y + (row / 6) * FACE.h) / PX;
  STEPS.forEach((len, s) => {
    const y0 = s * 2 * ROW, y1 = y0 + 2 * ROW, z = len / 2, up = STEPS[s + 1] ?? FORE - 0.06, l = 0.95 + 0.12 * s;
    // The ends, in and out a little, each row by itself; then the tops of the ones that stick out under the next pair.
    // (Each end a low point of its own, out of the dark between them. Every other row is half a bone along.)
    for (let r = 0; r < 2; r++) for (let i = r ? -1 : 0; i < COLS; i++) {
      const row = s * 2 + r, a = clamp01((i + r * 0.5) / COLS), e = clamp01((i + 1 + r * 0.5) / COLS), m = (a + e) / 2, X = (x) => (x * 2 - 1) * HALF, ya = y0 + r * ROW, yb = ya + ROW, zz = Z + z;
      b.knob([[X(a), ya, zz, a, v(row)], [X(e), ya, zz, e, v(row)], [X(e), yb, zz, e, v(row + 1)], [X(a), yb, zz, a, v(row + 1)]], [X(m), (ya + yb) / 2, zz + 0.014 + 0.016 * rnd(i, row), m, v(row + 0.5)], l);
    }
    const flat = (za, zb) => b.sheet([[-HALF, y1, Z + za, 0, v(s * 2 + 1.9), l * 0.9], [-HALF, y1, Z + zb, 0, v(s * 2 + 1.35), l], [HALF, y1, Z + za, 1, v(s * 2 + 1.9), l * 0.9], [HALF, y1, Z + zb, 1, v(s * 2 + 1.35), l]], 1, [0, 1, 0]);
    flat(up / 2 - 0.02, z + 0.005); flat(-z, -up / 2 + 0.02);
    b.sheet([[HALF, y1, Z - z, 0, v(s * 2 + 2), l], [HALF, y0, Z - z, 0, v(s * 2), l * 0.7], [-HALF, y1, Z - z, 1, v(s * 2 + 2), l], [-HALF, y0, Z - z, 1, v(s * 2), l * 0.7]], 1, [0, 0.3, -0.95]);
  });
  // (What the top course lies on: shafts, side by side.)
  for (let i = 0; i < COLS - 1; i++) { const w = HALF * 2 / (COLS - 1), x = -HALF + w * i, q = (i % 2) * 256, P = [0, 0.5, 1].flatMap((f) => [-1, 1].map((e) => [x + w * f, TOP - (f === 0.5 ? 0 : 0.03), Z + e * 0.185, (q + (e < 0 ? 40 : 216)) / PX, (6 + 50 * f) / PX, f === 0.5 ? 0.74 : 0.26, [(f - 0.5) * 1.7, 0.6, 0]])); b.sheet(P, 2, [0, 1, 0]); }
  // The stacks at its ends: two one way, two across them, and so up.
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) for (const q of [-1, 1]) {
    const across = j % 2, id = j * 4 + q + s * 50 + 60, len = across ? 0.43 : 0.6 - j * 0.03, x = s * (HALF + 0.21), y = 0.055 + j * 0.108, k = 0.008 * (rnd(id, 1) - 0.5) * 2;
    if (across) b.bone([x + k, y, Z + q * (0.21 - 0.012 * j)], 0.08 * (rnd(id, 2) - 0.5), 0, len, 0.056, { kind: j > 3 ? 1 : 0, seed: id, sides: 4, light: 0.95 + 0.06 * j, roll: rnd(id, 3), flip: q > 0 });
    else b.bone([x + q * 0.165, y, Z + k], Math.PI / 2 + 0.08 * (rnd(id, 2) - 0.5), 0, len, 0.058, { kind: j > 2 ? 1 : 0, seed: id, sides: 4, light: 0.95 + 0.06 * j, roll: rnd(id, 3), flip: q > 0 });
  }
  // The ribs, one in the other.
  for (let i = 0; i < 5; i++) b.bone([1.62, 0.024, Z + 0.5], 0.05 * (rnd(i, 9) - 0.5), 0, 1.0 - i * 0.16, 0.026, { kind: i > 3 ? 1 : 0, seed: i, sides: 3, form: RIB, bow: 0.56 - i * 0.092, light: 1.05, roll: -1.5 });
  return b.done();
}
// The last of it: the top course, two and two as they are in an arm, shortest on the left.
function fresh() {
  const b = bones();
  for (let i = 0; i < SLOTS; i++) {
    if (i === EMPTY) continue;
    const len = FORE * (0.78 + 0.045 * i), x = slotX(i), t = 0.05 * (rnd(i, 1) - 0.5);
    b.bone([x, TOP + 0.03, Z], Math.PI / 2 + t, 0, len, 0.034, { kind: 2, seed: i, sides: 5, light: 1.25, roll: rnd(i, 4) * 3, flip: i % 2 > 0 });
  }
  return b.done();
}

// --- the small ones, in their rows, on the floor beside it ------------------------------------------------------------------
const FW = 1.5, FD = 1.34, FX = -1.72, FZ = -0.3;
// Rows, front to back: [z, how far apart, how long (toward the reader), how wide, what]. In each, the biggest at the right.
const SMALL = [[0.52, 0.075, 0.1, 0.05, 'finger'], [0.36, 0.085, 0.13, 0.05, 'finger'], [0.17, 0.095, 0.16, 0.055, 'finger'], [-0.05, 0.125, 0.11, 0.11, 'spine'], [-0.24, 0.145, 0.13, 0.13, 'spine'], [-0.45, 0.16, 0.12, 0.13, 'heel']], RING = [1, 4];
function rows(x, z) {
  let h = 0, who = -1, along = 0, gold = 0;
  SMALL.forEach(([z0, gap, l, w, what], r) => {
    const i = Math.round((0.62 - x) / gap), cx = 0.62 - i * gap; if (i < 0 || cx < -0.6) return;
    const s = 1 - 0.5 * (i * gap) / 1.24, id = r * 40 + i, a = 0.16 * (rnd(id, 1) - 0.5), dx = x - cx - 0.008 * (rnd(id, 2) - 0.5), dz = z - z0 - 0.012 * (rnd(id, 3) - 0.5), u = (dx + a * dz) / (w * s / 2), v = (dz - a * dx) / (l * s / 2);
    if (Math.abs(u) > 1.3 || Math.abs(v) > 1.2) return;
    let q;
    if (what === 'finger') { const half = 0.52 + 0.45 * step(0.45, 0.85, Math.abs(v)) * (v > 0 ? 1 : 0.8); q = Math.min(1, (1 - Math.abs(v)) * 6) * Math.sqrt(Math.max(0, 1 - (u / half) ** 2)) * half; } else if (what === 'spine') {
      const body = Math.sqrt(Math.max(0, 1 - (u * u + (v - 0.3) ** 2) / 0.36)), arch = Math.abs(Math.hypot(u, v + 0.25) - 0.42) < 0.15 ? 0.6 : 0, wing = Math.abs(v + 0.25) < 0.16 && Math.abs(u) < 0.98 ? 0.5 : 0, tail = Math.abs(u) < 0.13 && v < -0.5 && v > -1 ? 0.6 : 0; q = Math.max(body, arch, wing, tail) * (Math.hypot(u, v + 0.25) < 0.24 ? 0.1 : 1);
    } else q = Math.sqrt(Math.max(0, 1 - (u * u) / (0.5 + 0.3 * rnd(id, 5)) - (v * v) / (0.7 + 0.3 * rnd(id, 6)))) * (0.8 + 0.4 * fbm(x * 30, z * 30, 2));
    if (q > 0.06) { const t = q * 0.03 * s; if (t > h) { h = t; who = id; along = v; gold = r === RING[0] && i === RING[1] && Math.abs(v - 0.1) < 0.14 ? 1 : 0; if (gold) h += 0.006; } }
  });
  return { h: h + 0.002, who, along, gold, near: 0 };
}
const GOLD = lin('#d9a13a'), SHADE = lin('#0a0705');
function small(x, z, s, dent) {
  if (s.who < 0) return { c: SHADE, wet: 0, a: clamp01(dent * 90) * 0.75 };      // (their shadow on the floor: nothing else of it is theirs)
  if (s.gold) return { c: GOLD, wet: 0.95, a: 1 };
  let c = lerp3(lerp3(OLD, BONE, 0.3 + 0.9 * rnd(s.who, 7)), PALE, 0.9 * (fbm(x * 40, z * 40, 2) - 0.2)); c = lerp3(c, DIRT, 0.5 * step(0.5, 0.75, noise(x * 130, z * 130)) + 0.35 * step(0.55, 0.8, fbm(x * 18, z * 18 + 7, 2)));
  return { c: c.map((n) => n * 0.62 * (1 - clamp01(dent * 25))), wet: 0.2, a: 1 };
}

// The steam: two cards over the top course, its picture drawn up through them.
function bakeSteam() {
  const N = 128, data = new Uint8Array(N * N * 4), map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter;
  // (It meets itself top and bottom.)
  const at = (x, y) => fbm(x * 9 + 2.5 * fbm(x * 3, y * 2.5 + 9, 2), y * 3.2, 3);
  function* paint() { for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = i / N, y = j / N, n = mix(at(x, y), at(x, y + 1), 1 - step(0, 0.35, y)), a = 0.75 * step(0.4, 0.85, n); data.set([255, 255, 255, 255 * a], (j * N + i) * 4); } if (j % 16 === 15) yield; } map.needsUpdate = true; }
  return { map, work: paint() };
}
function steamGeometry() {
  const pos = [], uv = [], col = [], idx = [], X = [-1, -0.55, 0.55, 1], Y = [0, 0.2, 0.55, 1], A = [0, 1, 0.45, 0];
  for (const [z, lean, o] of [[-0.05, 0.12, 0], [0.07, -0.1, 0.37]]) { const b = pos.length / 3; Y.forEach((y, j) => X.forEach((x, i) => { pos.push(x * (HALF - 0.02) * (1 + 0.12 * y), TOP + 0.02 + y * 0.62, Z + z + lean * y); uv.push(x * 0.5 + o, y * 0.62); const a = A[j] * (Math.abs(x) === 1 ? 0 : 1); col.push(1, 1, 1, a); })); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = b + j * 4 + i; idx.push(p, p + 1, p + 4, p + 4, p + 1, p + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}

const EVERY = 12;
export const pickedBones = {
  full: true,
  clears: () => [[0, -0.42, 1.0], [-0.9, -0.42, 0.5], [-1.72, -0.3, 0.8], [1.3, -0.3, 0.6], [0.2, 0.35, 0.5]],
  paint() {},
  prop(k, P, c) {
    const sheet = k.bake('pickedBones-sheet', bakeSheet), baked = k.bake('pickedBones-rows', () => bakeRelief({ w: FW, d: FD, sample: rows, surface: small })), vapour = k.bake('pickedBones-steam', bakeSteam);
    const floor = k.ground(reliefMaterial(baked, { shine: 0.35, lift: 0.3 }));
    const g0 = reliefGeometry(baked, { nx: 4, nz: 4, sample: () => ({ h: 0.006 }), alpha: () => 1 }); g0.translate(FX, 0, FZ); k.lay(P, g0, floor).receiveShadow = true;
    // (What light doesn't reach is dark by its own glow too.)
    const shaded = (mat) => { mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb * vColor.rgb;'); }; mat.customProgramCacheKey = () => 'clue-bones'; return mat; };
    const dry = k.ground(shaded(new THREE.MeshLambertMaterial({ map: sheet.map, emissiveMap: sheet.map, emissive: '#5c5a55', vertexColors: true, side: THREE.DoubleSide })));
    const wet = k.ground(shaded(new THREE.MeshPhongMaterial({ map: sheet.map, emissiveMap: sheet.map, emissive: '#5a5250', vertexColors: true, specular: '#8a7f78', shininess: 48 })));
    const stack = k.lay(P, pile(), dry), top = k.lay(P, fresh(), wet); stack.castShadow = stack.receiveShadow = top.castShadow = top.receiveShadow = true;
    const steam = k.lay(P, steamGeometry(), k.ground(new THREE.MeshBasicMaterial({ map: vapour.map, vertexColors: true, color: '#b3bbbf', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }))); steam.castShadow = steam.receiveShadow = false; steam.renderOrder = 5;
    const base = Float32Array.from(steam.geometry.attributes.uv.array), cool = [new THREE.Color('#5c5a55'), new THREE.Color('#5a5250')], warm = new THREE.Color('#c9b48e');
    const rise = (t, a) => { const u = steam.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, base[i * 2] + 0.03 * Math.sin(t * 0.5 + base[i * 2 + 1] * 5), base[i * 2 + 1] - t * 0.11); u.needsUpdate = true; steam.material.opacity = Math.min(1, 0.95 * a); };
    const u = floor.userData.beat;
    // (For whoever finds it: along is ahead of them, right to their right. They stop before the space in it.)
    const show = c.show = { beat: null, frame: 'trail', way: Math.PI / 2, prints: [[-Z, GAP]], zoom: 0, steam: 0.5, gap: [-Z, GAP, TOP], ends: [[-Z - 0.3, -0.7, 0.1], [-Z - 0.25, 0.5, 0.25]], rows: [-FZ - 0.2, FX + 0.1], close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, y, a) { u.uTorch.value.set(right - FX, -along - FZ, y < 0.3 ? a : 0); u.uLamp.value.set(0.3, 0.6, 0.7); const on = a * step(-1.5, -0.6, right); dry.emissive.copy(cool[0]).lerp(warm, clamp01(on * 0.1)); wet.emissive.copy(cool[1]).lerp(warm, clamp01(on * 0.12)); } };
    return (t) => {
      if (show.beat !== null) { rise(t, show.steam); return; }
      u.uTorch.value.set(0, 0, 0.1); u.uLamp.value.set(0.1, 0.3, 0.95);
      const s = t % EVERY; rise(t, 0.35 + 0.5 * step(6, 8, s) * (1 - step(9.5, 12, s)));
    };
  },
};
