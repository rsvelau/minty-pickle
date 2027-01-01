// BN Bones Picked Clean (redesigned 2027-01-01, and again the same day: the first was a woodpile, and far too tidy; designer: "Make the
// bones scattered and gnawed on"). Something eats here, and lets fall what it has done with. One white bone by itself on the floor, its
// end chewed off; another, farther in; a third; and then the heap they come from, spilled out over the floor: long bones and short, ribs
// still on their spine, a hip, a run of backbone, jaws, skulls. All of it dry, and white, and bitten.
// Beat: it is not quite settled. The skull at the top rocks, and comes to rest.
//
// True of every holder (the Wendigo, the Redcaps, the Ghūl, the Hidebehind, the Ushi-Oni): they eat people, and come back to
// it. The bites are only scores and chewed ends: no shape of a mouth in them.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const rnd = (i, n = 0) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5), TAU = Math.PI * 2, RAD = Math.PI / 180;
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const srgb = (x) => 255 * (x <= 0.0031308 ? Math.max(0, x) * 12.92 : 1.055 * Math.min(1, x) ** (1 / 2.4) - 0.055);
const OLD = lin('#b3a587'), BONE = lin('#d8cfb8'), PALE = lin('#f1ecdf'), DIRT = lin('#4a3c2b'), BLACK = lin('#0b0806'), SCORE = lin('#6d5a43');

// --- where it all lies (metres; whoever finds it comes from +z) -----------------------------------------------------------------
const W = 3.5, D = 2.8, MID = -1.08, TOP = [0.02, -1.3];      // the sheet of it, and the middle of the heap
// The three on the way in: [x, z, which way, how long, how thick].
const TRAIL = [[0.1, 1.55, 0.5, 0.46, 0.043], [0.36, 0.78, -0.75, 0.4, 0.037], [-0.22, 0.14, 1.15, 0.43, 0.04]];
function heap(x, z) {
  const dx = (x - TOP[0]) / 1.32, dz = (z - TOP[1]) / 0.98, lump = (fbm(x * 1.7 + 4, z * 1.7 + 9, 2) - 0.5) * 0.75, r = Math.hypot(dx, dz) + lump;
  return 0.5 * step(1.05, 0.1, r) ** 0.9 * (0.72 + 0.6 * fbm(x * 3.4, z * 3.4 + 20, 2));
}
// How many of them lie there: all over in the heap, fewer and fewer round it.
const rim = (x, z, a, b) => step(a, b, W / 2 - Math.abs(x)) * step(a, b, D / 2 - Math.abs(z - MID));      // (nothing may be cut off by the edge of the sheet)
const thick = (x, z) => rim(x, z, 0.1, 0.42) * clamp01(1.5 - 1.05 * Math.hypot((x - TOP[0]) / 1.3, (z - TOP[1]) / 1.02) + 0.5 * (fbm(x * 1.3 + 30, z * 1.3, 2) - 0.5));

// --- the many, in the floor of it (they are in its relief, not in the mesh) ---------------------------------------------------------
// [grid, shortest, longest, thickness, how high it may lie on others]
const SIZES = [[0.3, 0.3, 0.44, 0.043, 0.09], [0.22, 0.26, 0.36, 0.038, 0.03], [0.26, 0.24, 0.38, 0.038, 0.06], [0.16, 0.12, 0.2, 0.026, 0.02], [0.13, 0.05, 0.11, 0.019, 0.05]];
// (And under those, close together, more of them: only in the heap itself. [grid, shortest, longest, thickness, how far down])
const UNDER = [[0.125, 0.2, 0.3, 0.038, 0.035], [0.1, 0.14, 0.2, 0.032, 0.065]];
function strewn(x, zIn) {
  const z = zIn + MID; let h = -1, who = -1, u0 = 0, v0 = 0; const all = thick(x, z);
  [...SIZES, ...UNDER].forEach(([g, a, b, r, up], n) => {
    const under = n >= SIZES.length; if (under && (all < 0.5 || (who >= 0 && h > 0.01))) return;
    const I = Math.floor(x / g), J = Math.floor(z / g);
    for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) {
      const id = (i + 50) * 173 + (j + 50) * 7 + n * 9001, cx = (i + 0.5 + 0.7 * (rnd(id, 1) - 0.5)) * g, cz = (j + 0.5 + 0.7 * (rnd(id, 2) - 0.5)) * g;
      const few = thick(cx, cz); if (under ? few < 0.62 + 0.25 * rnd(id, 3) : rnd(id, 3) * 0.8 + 0.12 + (n % 2 ? 0.35 * (1 - few) : 0) > few) continue;
      const len = mix(a, b, rnd(id, 4)), w = rnd(id, 5) * TAU, c = Math.cos(w), s = Math.sin(w), dx = x - cx, dz = z - cz, u = (dx * c + dz * s) / (len / 2);
      if (Math.abs(u) >= 1) continue;
      const v = dz * c - dx * s + 0.05 * len * (rnd(id, 6) - 0.5) * (1 - u * u) * 4, end = step(0.55, 0.86, Math.abs(u)), half = r * (0.5 + end * (0.5 + 0.06 * Math.sin(u * 40))) * step(1, 0.93, Math.abs(u) + (rnd(id, 7) > 0.5 && u > 0 ? 0.05 * noise(v * 300, id) : 0));
      if (Math.abs(v) >= half) continue;
      const split = end * 0.3 * step(0.35, 0, Math.abs(v) / half), t = Math.sqrt(1 - (v / half) ** 2) * half * (1 - split) + (under ? -up : up * rnd(id, 8));
      if (t > h) { h = t; who = id; u0 = u; v0 = v / half; }
    }
  });
  return { h: who < 0 ? 0.002 - 0.06 * step(0.5, 0.8, all) : h + 0.002, who, u: u0, v: v0, t: all, near: 0 };
}
function face(x, z, s, dent) {
  if (s.who < 0) return { c: lerp3(BLACK, DIRT, 0.35 * step(0.6, 1, s.t)), wet: 0, a: Math.max(step(0.5, 0.85, s.t) , clamp01(dent * 70) * 0.7) * rim(x, z + MID, 0.01, 0.16) };      // (between them in the heap it's dark; out on the floor, only their shadow)
  let c = lerp3(lerp3(OLD, BONE, 0.2 + 1.1 * rnd(s.who, 9)), PALE, 1.1 * rnd(s.who, 10) * (0.4 + 0.9 * fbm(x * 26, z * 26, 2)));
  c = lerp3(c, DIRT, 0.4 * step(0.55, 0.8, noise(x * 120, z * 120)) + 0.45 * step(0.9, 1, Math.abs(s.u)) + 0.3 * step(0.6, 0.85, fbm(x * 9, z * 9 + 7, 2)));
  c = lerp3(c, SCORE, 0.6 * step(0.66, 0.8, noise(s.u * 22 + s.who, s.v * 1.3)) * step(0.3, 0.6, Math.abs(s.u)));
  const edge = 1 - 0.72 * s.v ** 2, deep = clamp01(1 - dent * 15) * mix(0.3, 1, step(-0.07, 0.04, s.h));
  return { c: c.map((n) => n * 0.7 * edge * (0.12 + 0.88 * deep)), wet: 0.12, a: 1 };
}

// --- the picture on the big ones: strips of bone, a skull laid out flat, and a hip's ---------------------------------------------------
const PX = 512, SKULL = { x: 0, y: 192, w: 256, h: 256 }, PLATE = { x: 256, y: 192, s: 256 };
// Scored by teeth: short cuts side by side across it, thickest by the ends.
function scored(u, v, seed) {
  let k = 0;
  for (let n = 0; n < 6; n++) {
    const at = n < 4 ? (n % 2 ? 0.7 : 0.1) + 0.2 * rnd(seed * 7 + n, 1) : 0.3 + 0.4 * rnd(seed * 7 + n, 1), v1 = rnd(seed * 7 + n, 2), w = 0.1 + 0.16 * rnd(seed * 7 + n, 3), dv = (v - v1) / w; if (Math.abs(dv) > 1) continue;
    const du = (u - at + 0.05 * dv * (rnd(seed + n, 4) - 0.5)) * 52 + 0.9 * (noise(u * 40, n * 5 + seed) - 0.5); if (Math.abs(du) > 2.6) continue;
    k = Math.max(k, step(0.34, 0.12, Math.abs(du - Math.round(du))) * (1 - dv * dv) * (0.4 + 0.6 * rnd(seed * 7 + n, 5)));
  }
  return k;
}
function skin(kind, u, v, seed) {
  const end = Math.max(step(0.2, 0.04, u), step(0.8, 0.96, u)), grain = fbm(u * 5 + seed * 9, v * 26, 3), pit = noise(u * 130, v * 34 + seed * 7);
  let c = lerp3(kind ? BONE : OLD, kind ? PALE : BONE, 1.6 * (grain - 0.2));
  // (Chewed, the ends are open bone, like a sponge. A hair crack runs the length of the oldest.)
  c = lerp3(c, DIRT, end * (0.45 + 0.25 * kind) * step(0.5, 0.72, pit) + (kind ? 0.1 : 0.3) * step(0.45, 0.8, fbm(u * 9 + seed * 20, v * 4 + 3, 3)));
  if (kind === 0) c = lerp3(c, DIRT, 0.9 * step(0.02, 0.008, Math.abs(v - 0.4 - 0.1 * fbm(u * 6 + seed, 2, 2))) * step(0.15, 0.3, u) * step(0.9, 0.7, u));
  return lerp3(c, SCORE, 0.95 * scored(u, v, seed + kind * 3 + 1));
}
// A skull, by where on it: PHI round it from the middle of its face, THETA up. How far each corner is from the middle of its head.
const PHI = [-180, -120, -75, -45, -20, 0, 20, 45, 75, 120, 180], THETA = [55, 25, 3, -18, -43, -58];
const SHAPE = [[0.087, 0.087, 0.085, 0.084, 0.088, 0.09], [0.09, 0.089, 0.081, 0.074, 0.09, 0.103], [0.091, 0.068, 0.085, 0.07, 0.085, 0.097], [0.083, 0.091, 0.096, 0.07, 0.078, 0.086], [0.118, 0.114, 0.09, 0.066, 0.074, 0.08], [0.148, 0.14, 0.096, 0.062, 0.068, 0.072]];
const ROUND = [5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5];
function skullAt(i, j) {
  const q = (i / SKULL.w) * 10, n = Math.min(9, Math.floor(q)), phi = mix(PHI[n], PHI[n + 1], q - n), th = mix(90, -90, j / SKULL.h), x = Math.sin(phi * RAD), g = fbm(phi * 0.05 + 9, th * 0.06, 3), a = Math.abs(phi);
  let c = lerp3(lerp3(BONE, PALE, 1.7 * (g - 0.2)), DIRT, 0.35 * step(0.55, 0.8, fbm(phi * 0.1, th * 0.1 + 30, 2)) + 0.25 * step(0.6, 0.8, noise(phi * 1.5, th * 1.5)));
  // The seams of it, wandering; the hollow at the temple.
  const wob = 5 * (noise(th * 0.5, 3) - 0.5) + 3 * (noise(th * 1.7, 8) - 0.5); if (th > 22) c = lerp3(c, DIRT, 0.7 * step(2.2, 0.8, Math.min(Math.abs(th - 48 + 5 * (noise(phi * 0.4, 1) - 0.5)) * (a < 80 ? 1 : 9), Math.abs(180 - a - wob) * Math.cos(th * RAD))));
  c = lerp3(c, DIRT, 0.55 * step(30, 8, Math.hypot((a - 66) * 0.9, th + 1)));
  // The eyes: squared at the top, leaning out and down. The nose: a pear upside down.
  const ex = (a - 20) / 11.5, ey = (th - 1 + 0.25 * (a - 20)) / 12.5, eye = (Math.abs(ex) ** 2.6 + Math.abs(ey) ** 2.6), ny = (th + 21) / 9.5, nose = Math.hypot(a / (5.4 - 2.6 * ny * 0.9), ny);
  c = lerp3(c, BLACK, Math.max(step(1.25, 0.85, eye), step(1.15, 0.85, nose))); if (eye > 1.1 && eye < 1.9) c = lerp3(c, PALE, 0.4);
  // Its teeth; some are gone.
  if (a < 46 && th < -43 && th > -58) { const k = phi / 7.5, id = Math.floor(k), f = Math.abs(k - id - 0.5) * 2, gone = noise(id * 3.1 + 40, 2) > 0.72; c = gone ? lerp3(BLACK, DIRT, 0.3) : lerp3(PALE, BLACK, 0.85 * step(0.72, 0.98, f)); if (th > -45.5) c = lerp3(c, DIRT, 0.4); } else if (a < 48 && th <= -58) c = lerp3(c, BLACK, 0.75);
  // And it has been gnawed, over the brow and behind.
  const s = scored(clamp01((phi + 100) / 200), clamp01((th + 10) / 80), 5); return lerp3(c, SCORE, 0.8 * s * (th > 15 ? 1 : 0) + 0 * x);
}
function bakeSheet() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  function* paint() {
    const set = (i, j, c) => { const o = (j * PX + i) * 4; data[o] = srgb(c[0]); data[o + 1] = srgb(c[1]); data[o + 2] = srgb(c[2]); data[o + 3] = 255; };
    for (let j = 0; j < 192; j++) { for (let i = 0; i < PX; i++) set(i, j, skin(j >> 6, ((i & 255) + 0.5) / 256, (j & 63) / 64, i >> 8)); if (j % 8 === 7) yield; }
    for (let j = 0; j < 256; j++) {
      for (let i = 0; i < 256; i++) {
        set(SKULL.x + i, SKULL.y + j, skullAt(i, j));
        const r = Math.hypot(i - 128, j - 128) / 128; let c = lerp3(BONE, PALE, 1.5 * (fbm(i * 0.03, j * 0.03, 3) - 0.2)); c = lerp3(c, DIRT, step(0.8, 1, r) * 0.6 * step(0.35, 0.6, noise(i * 0.3, j * 0.3)) + 0.4 * step(0.5, 0.1, r) * fbm(i * 0.05, j * 0.05 + 9, 2)); set(PLATE.x + i, PLATE.y + j, lerp3(c, SCORE, 0.8 * scored(i / 256, j / 256, 11)));
      }
      if (j % 6 === 5) yield;
    }
    for (let j = 448; j < PX; j++) for (let i = 0; i < PX; i++) set(i, j, BLACK);
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// --- the big ones -------------------------------------------------------------------------------------------------------------------
// A long bone: thick and split in two at the ends, waisted between. [how far along, how thick, how much wider than high]
const LONG = [[0, 0.6, 1.3], [0.07, 1, 1.4], [0.22, 0.52, 1], [0.78, 0.47, 1], [0.93, 0.9, 1.3], [1, 0.58, 1.25]];
const CHEWED = [[0, 0.6, 1.3], [0.07, 1, 1.4], [0.22, 0.52, 1], [0.7, 0.47, 1], [0.86, 0.6, 1.1], [0.93, 0.56, 1]];      // (one end of it gone: what is left is a broken tube)
function bones() {
  const pos = [], nor = [], uv = [], col = [], idx = [], V = new THREE.Vector3(), N = new THREE.Vector3();
  const vert = (M, x, y, z, nx, ny, nz, u, v, light) => { V.set(x, y, z).applyMatrix4(M); N.set(nx, ny, nz).normalize().transformDirection(M); pos.push(V.x, V.y, V.z); nor.push(N.x, N.y, N.z); uv.push(u, v); const l = light * (0.74 + 0.4 * N.y + 0.14 * N.z); col.push(l, l, l); return pos.length / 3 - 1; };
  const api = {
    at: (x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll, yaw, pitch, 'YZX')).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z),
    long(M, len, r, { kind = 1, seed = 0, sides = 4, chewed = false, light = 1, bow = 0.02 } = {}) {
      const form = chewed ? CHEWED : LONG, n = sides + 1, base = pos.length / 3, last = base + (form.length - 1) * n;
      form.forEach(([f, t, wide], j) => { for (let i = 0; i <= sides; i++) { const w = (i / sides) * TAU + 0.3, c = Math.cos(w), s = Math.sin(w), jag = chewed && j === form.length - 1 ? 0.13 * (rnd(seed * 9 + (i % sides), 3) - 0.45) : 0; vert(M, (f + jag - 0.5) * len, s * r * t + Math.sin(Math.PI * f) * bow, c * r * t * wide, f < 0.05 ? -0.8 : f > 0.98 ? 0.8 : 0, s, c, ((seed % 2) * 256 + 3 + 250 * f) / PX, (kind * 64 + 3 + 58 * (i / sides)) / PX, light); } });
      for (let j = 0; j < form.length - 1; j++) for (let i = 0; i < sides; i++) { const p = base + j * n + i, q = p + n; idx.push(p, q, p + 1, q, q + 1, p + 1); }
      for (let i = 1; i < sides - 1; i++) idx.push(base, base + i, base + i + 1);
      // (Chewed through, it's hollow: dark, down the middle of it.)
      if (chewed) { const c = vert(M, 0.3 * len, bow * 0.5, 0, 1, 0, 0, 0.5, 0.95, 0.3); for (let i = 0; i < sides; i++) { const a = [last + i, last + i + 1].map((k) => { pos.push(...pos.slice(k * 3, k * 3 + 3)); nor.push(...nor.slice(k * 3, k * 3 + 3)); uv.push(0.5, 0.95); col.push(0.3, 0.3, 0.3); return pos.length / 3 - 1; }); idx.push(a[0], c, a[1]); } } else for (let i = 1; i < sides - 1; i++) idx.push(last, last + i + 1, last + i);
      return api;
    },
    // Anything else: corners [x, y, z, u, v] and triangles, each turned away from `mid`.
    solid(M, P, T, { mid = [0, 0, 0], light = 1 } = {}) {
      const n = P.map(() => [0, 0, 0]), F = T.map(([a, b, c]) => {
        const [A, B, C] = [P[a], P[b], P[c]], e = [0, 1, 2].map((k) => B[k] - A[k]), f = [0, 1, 2].map((k) => C[k] - A[k]); let q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const out = q[0] * (A[0] + B[0] + C[0] - 3 * mid[0]) + q[1] * (A[1] + B[1] + C[1] - 3 * mid[1]) + q[2] * (A[2] + B[2] + C[2] - 3 * mid[2]) >= 0; if (!out) q = q.map((x) => -x);
        for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i][k] += q[k]; return out ? [a, b, c] : [a, c, b];
      });
      const b = pos.length / 3; P.forEach((p, i) => vert(M, p[0], p[1], p[2], ...n[i], p[3], p[4], light * (p[5] ?? 1))); for (const t of F) idx.push(...t.map((i) => i + b)); return api;
    },
    skull(M, light = 1) {
      const P = [], T = [], put = (r, phi, th, i, j) => P.push([r * Math.sin(phi * RAD) * Math.cos(th * RAD) * 1.12, r * Math.sin(th * RAD), r * Math.cos(phi * RAD) * Math.cos(th * RAD), (SKULL.x + 1 + 254 * i / 10) / PX, (SKULL.y + 1 + 254 * j) / PX]);
      THETA.forEach((th, j) => PHI.forEach((phi, i) => put(SHAPE[j][ROUND[i]], phi, th, i, (90 - th) / 180)));
      for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) { const p = j * 11 + i; T.push([p, p + 1, p + 11], [p + 1, p + 12, p + 11]); }
      put(0.083, 0, 90, 5, 0.01); put(0.05, 0, -90, 5, 0.99); for (let i = 0; i < 10; i++) T.push([66, i, i + 1], [67, 55 + i, 56 + i]);
      return api.solid(M, P, T, { light });
    },
    // A tube through points: [x, y, z]; `r` at its thickest, thin at the far end.
    tube(M, pts, r, { sides = 3, kind = 1, seed = 0, flat = 1, light = 1 } = {}) {
      const P = [], T = []; pts.forEach((p, j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3(0, 0, 1).cross(d).normalize(), q = d.clone().cross(s), k = r * (1 - 0.45 * j / (pts.length - 1)); for (let i = 0; i <= sides; i++) { const w = (i / sides) * TAU, c = Math.cos(w) * k * flat, e = Math.sin(w) * k; P.push([p[0] + s.x * c + q.x * e, p[1] + s.y * c + q.y * e, p[2] + s.z * c + q.z * e, ((seed % 2) * 256 + 3 + 250 * j / (pts.length - 1)) / PX, (kind * 64 + 3 + 58 * i / sides) / PX]); } });
      // (Each bit of it faces out from its own middle.)
      for (let j = 0; j < pts.length - 1; j++) { const t = [], n = sides + 1; for (let i = 0; i < sides; i++) { const a = j * n + i; t.push([a, a + n, a + 1], [a + n, a + n + 1, a + 1]); } T.push(t); }
      const b = pos.length / 3; P.forEach((p, i) => { const o = pts[Math.floor(i / (sides + 1))]; vert(M, p[0], p[1], p[2], p[0] - o[0], p[1] - o[1], p[2] - o[2], p[3], p[4], light); }); for (const t of T.flat()) idx.push(...t.map((i) => i + b)); return api;
    },
    // One bone of a back: its drum (along x), a wing either side, the spur behind (up, here).
    vertebra(M, s, seed, light = 1) {
      const u = (k) => (20 + 30 * k + (seed % 5) * 36) / PX, v = (k) => (70 + 40 * k) / PX, P = [], T = [], a = 0.022 * s, h = 0.027 * s; for (const x of [-a, a]) for (const [y, z] of [[-h, 0], [0, h * 1.15], [h * 0.8, 0], [0, -h * 1.15]]) P.push([x, y, z, u(x > 0 ? 1 : 0), v(z > 0 ? 1 : 0)]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.push([i, i + 4, j], [i + 4, j + 4, j]); } T.push([4, 5, 7], [5, 6, 7]);
      const n = P.length; P.push([-a * 0.6, h * 0.5, 0, u(0), v(0)], [a * 0.8, h * 0.5, 0, u(1), v(0)], [-a * 1.3, h * 2.1, 0, u(0.5), v(1)], [-a * 0.4, h * 0.8, h * 1.9, u(0.3), v(1)], [-a * 0.4, h * 0.8, -h * 1.9, u(0.3), v(1)]); T.push([n, n + 1, n + 2], [n, n + 1, n + 3], [n, n + 1, n + 4]);
      return api.solid(M, P, T, { light });
    },
    size: () => pos.length / 3,
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; },
  };
  return api;
}
const BIG = 1.22;      // (a little over their true size, all of them: they must be told apart from across the board)
const CROWN = [0.1, -1.12];      // the skull at the top
function all() {
  const b = bones(), on = (x, z, up, ...r) => b.at(x, heap(x, z) + up, z, ...r);
  TRAIL.forEach(([x, z, yaw, len, r], i) => b.long(b.at(x, r * 0.75, z, yaw, 0, 0.4 * i), len, r, { kind: i === 1 ? 2 : 1, seed: i, sides: 6, chewed: true, light: 1.12 }));
  // Long ones, stuck in it every way: [x, z, up, yaw, pitch, length, thick, chewed].
  [[-0.75, -0.86, 0.05, 0.5, -0.25, 0.5, 0.045, 1], [0.66, -0.68, 0.04, -0.5, 0.2, 0.46, 0.042, 0], [-0.3, -0.62, 0.045, -0.25, 0.1, 0.44, 0.038, 1], [0.95, -1.15, 0.1, 0.9, 0.5, 0.52, 0.046, 1], [-0.22, -1.6, 0.16, 1.9, 0.95, 0.5, 0.044, 1],
    [0.42, -1.42, 0.1, 0.25, -0.45, 0.48, 0.04, 0], [-1.12, -1.5, 0.05, 1.3, 0.15, 0.42, 0.036, 0], [0.42, -0.92, 0.06, 0.5, -0.2, 0.46, 0.041, 1], [-0.95, -1.2, 0.07, -0.5, 0.5, 0.45, 0.04, 1], [1.38, -0.5, 0.032, 0.4, 0, 0.36, 0.033, 1], [-1.42, -0.55, 0.03, -0.8, 0, 0.34, 0.03, 1]].forEach(([x, z, up, yaw, pitch, len, r, chewed], i) => b.long(on(x, z, up, yaw, pitch, i), len, r, { kind: i % 3, seed: i, chewed: chewed > 0, light: 1.05 }));
  // Two more skulls: one on its side, low on the right; one on the left, looking up out of it.
  b.skull(on(0.72, -0.4, 0.075, -0.35, 0.5, 0.1, BIG), 1.06); b.skull(on(-0.62, -0.42, 0.06, 0.45, -0.25, -0.5, BIG), 1.06); b.skull(on(-0.16, -0.78, 0.03, -0.5, -0.6, 0.35, BIG), 1.04);
  // What is left of somebody's chest: the ribs up out of it like the timbers of a boat, on their spine.
  const C = on(-0.66, -1.08, 0.05, 0.95, 0.12, 0.35, BIG);
  for (let i = 0; i < 9; i++) b.vertebra(C.clone().multiply(b.at((i - 4) * 0.05, 0, 0, 0, 0, Math.PI)), 1.15, i);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const wide = 0.125 + 0.03 * Math.sin((i + 1) * 0.5), x = (i - 2.5) * 0.062, most = s > 0 ? [1, 0.62, 1, 1, 0.8, 1][i] : [0.9, 1, 1, 0.45, 1, 0.75][i];      // (some are bitten short)
    b.tube(C, Array.from({ length: 5 }, (_, k) => { const w = (k / 4) * most * 2.75; return [x + 0.035 * k / 4, 0.115 - 0.125 * Math.cos(w) + 0.01, s * wide * Math.sin(w)]; }), 0.0125, { sides: 2, seed: i, flat: 1.1, light: 1.08 });
  }
  // A run of backbone, down the front of it and out over the floor.
  for (let i = 0; i < 12; i++) { const k = i / 11, x = -0.06 + 0.62 * k - 0.1 * Math.sin(k * 3.1), z = -0.74 + 0.52 * k ** 0.8, yaw = -Math.atan2(0.45, 0.62 - 0.31 * Math.cos(k * 3.1)); b.vertebra(on(x, z, 0.045, yaw, -0.2 * (1 - k), 0.5 * k + 0.15), 1.7 - 0.45 * k, i, 1.08); }
  // A hip: two wings, and the ring under each.
  const H = on(0.95, -0.86, 0.1, -0.3, 0.16, -0.5, BIG * 1.15), p = (k) => (PLATE.y + 128 + 124 * k) / PX, q = (k) => (PLATE.x + 128 + 124 * k) / PX;
  for (const s of [-1, 1]) {
    const rim = [[0.03, 0.015, -0.03], [0.03, 0.085, -0.06], [0.06, 0.135, -0.055], [0.115, 0.15, -0.015], [0.155, 0.118, 0.045], [0.125, 0.065, 0.04], [0.085, 0.01, 0.015]];
    b.solid(H, [[s * 0.075, 0.07, -0.035, q(0), p(0)], ...rim.map(([x, y, z], i) => [s * x, y, z, q(Math.cos(i * 0.9)), p(Math.sin(i * 0.9))])], rim.map((_, i) => [0, i + 1, (i + 1) % 7 + 1]), { mid: [0, 0.02, -0.4], light: 1.15 });
    b.tube(H, [[s * 0.085, 0.02, 0.01], [s * 0.05, -0.01, 0.055], [s * 0.005, -0.03, 0.06], [s * 0.045, -0.085, 0.03], [s * 0.085, 0.02, 0.0]], 0.017, { sides: 3, seed: 1, light: 1.05 });
  }
  b.solid(H, [[-0.036, 0.085, -0.055, q(0.3), p(0)], [0.036, 0.085, -0.055, q(-0.3), p(0)], [0, 0.05, -0.035, q(0), p(0.3)], [0, -0.03, -0.05, q(0), p(1)]], [[0, 1, 2], [0, 2, 3], [1, 2, 3]], { mid: [0, 0.03, -0.4], light: 1.1 });
  // A jaw, fallen away from whoever's it was.
  b.tube(on(-0.2, -0.3, 0.03, 0.5, 0, 0.1, BIG), [[-0.06, 0.06, -0.06], [-0.055, 0, -0.045], [-0.035, -0.005, 0.03], [0, -0.004, 0.05], [0.035, -0.005, 0.03], [0.055, 0, -0.045], [0.06, 0.06, -0.06]], 0.018, { sides: 3, light: 1.08 });
  // The one at the top, last: how each corner of it lies from what it stands on, for it to rock there.
  const was = b.size(), [cx, cz] = CROWN, y = heap(cx, cz) - 0.01; b.skull(b.at(cx, y + 0.126 * BIG, cz, 0.12, -0.08, -0.08, BIG), 1.12);
  const g = b.done(), at = g.attributes.position, off = new Float32Array(at.count * 3), spot = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) { spot[i * 2] = at.getX(i); spot[i * 2 + 1] = at.getZ(i); if (i >= was) { off[i * 3] = at.getX(i) - cx; off[i * 3 + 1] = at.getY(i) - y; off[i * 3 + 2] = at.getZ(i) - cz; } }
  g.setAttribute('aOff', new THREE.BufferAttribute(off, 3)); g.setAttribute('aSpot', new THREE.BufferAttribute(spot, 2)); return g;
}

const EVERY = 13;
export const pickedBones = {
  full: true,
  clears: () => [[0, -1.25, 1.15], [-0.9, -1.1, 0.8], [0.95, -1.1, 0.8], [0, -0.2, 0.7], [0.1, 0.8, 0.5], [0, 1.6, 0.5]],
  paint() {},
  prop(k, P, c) {
    const sheet = k.bake('pickedBones-sheet', bakeSheet), baked = k.bake('pickedBones-heap', () => bakeRelief({ w: W, d: D, sample: strewn, surface: face }));
    const floor = k.ground(reliefMaterial(baked, { shine: 0.25, lift: 0.3 })), u = floor.userData.beat;
    const g0 = reliefGeometry(baked, { nx: 13, nz: 11, sample: (x, z) => ({ h: 0.006 + heap(x, z + MID) }), alpha: (x, z) => (thick(x, z + MID) > 0.12 ? 1 : 0) }); g0.translate(0, 0, MID); k.lay(P, g0, floor).receiveShadow = true;
    // (Its own glow goes by the light that falls on it: uSpot, where a flashlight is, how strong; uBase, everywhere.)
    const glow = { uSpot: { value: new THREE.Vector3() }, uBase: { value: 1 }, uRock: { value: new THREE.Vector2() } };
    const shaded = (mat) => { mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, glow);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSpot;\nattribute vec3 aOff;\nuniform vec2 uRock;\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = aSpot;\ntransformed += vec3(-uRock.y * aOff.y, uRock.y * aOff.x - uRock.x * aOff.z, uRock.x * aOff.y);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;\nuniform vec3 uSpot;\nuniform float uBase;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 spotOff = vSpot - uSpot.xy;\ntotalEmissiveRadiance *= vColor.rgb * vColor.rgb * (vec3(uBase) + vec3(1.0, 0.9, 0.74) * uSpot.z * exp(-dot(spotOff, spotOff) * 2.6));');
    }; mat.customProgramCacheKey = () => 'clue-strewn'; return mat; };
    const dry = k.ground(shaded(new THREE.MeshLambertMaterial({ map: sheet.map, emissiveMap: sheet.map, emissive: '#5c5b58', vertexColors: true, side: THREE.DoubleSide })));
    const lot = k.lay(P, all(), dry); lot.castShadow = lot.receiveShadow = true;
    // It rocks on what it lies on, less and less: a nod, and a little to the side.
    const rock = (s) => { const a = s > 0 && s < 2.4 ? Math.exp(-s * 1.7) * step(0, 0.12, s) : 0; glow.uRock.value.set(0.34 * a * Math.cos(s * 7.5), 0.12 * a * Math.sin(s * 7.5)); };
    rock(0);
    // (For whoever finds it: along is ahead of them, right to their right. They stop with the first of it at their feet.)
    const show = c.show = { beat: null, frame: 'trail', way: Math.PI / 2, prints: [[-TRAIL[0][1], TRAIL[0][0]]], zoom: 0, rocks: null, trail: TRAIL.map(([x, z]) => [-z, x, 0.03]), heap: [[1.3, -0.6, 0.35], [0.55, 0.5, 0.15], [-CROWN[1], CROWN[0], heap(...CROWN) + 0.12]], close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, a, base) { glow.uSpot.value.set(right, -along, 1.9 * a); glow.uBase.value = base; u.uTorch.value.set(right, -along - MID, 0.95 * a); u.uLamp.value.set(0, 0.6, 0.8); u.uLift.value = 0.3 * base; } };
    return (t) => {
      if (show.beat !== null) { rock(show.rocks ?? 0); return; }
      glow.uSpot.value.set(0, 0, 0); glow.uBase.value = 1; u.uLift.value = 0.3; u.uTorch.value.set(0, 0, 0.1); u.uLamp.value.set(0.1, 0.3, 0.95);
      rock(t % EVERY - 7);
    };
  },
};
