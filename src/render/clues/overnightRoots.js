// RF Roots Grown Overnight (the redesign, 2027-01-01). Since yesterday thick roots have burst up through the floor (or the
// ground), and round somebody who was standing there: a knot of them as high as a person on their knees, a dark sleeve between
// its strands, one boot left at the foot of it. Pale blossoms have opened all over it.
// Beat: the roots swell and sink and the blossoms open and close with them, all together, slowly, as if asleep.
// Found (`show`): the strands part (`part`), a hand falls out between them (`pull` -1 to 0); every blossom opens (`open`); the roots
// tighten (`clench`) and it is drawn down in (`pull` 1). What stays on the board is how that leaves it.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';
import { GROUNDS } from './pawprints.js';

const TAU = Math.PI * 2, W = 6.5, D = 6.3;      // the broken ground, metres; they come to it from -x
const KX = 0.3;                                 // the middle of the knot (x; z 0)
const rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// --- the roots, as [x, y, z, r] -----------------------------------------------------------------------------------------
// Out from under the knot, low, in and out of the ground as they go, till they are gone in it. (Never arched: on the board
// that is a spider.) And what forks off them.
const SPREAD = [[0.2, 2.5, 0.15], [1.25, 2.7, 0.12], [1.95, 2.3, 0.14], [2.65, 2.9, 0.1], [3.75, 3.0, 0.11], [4.5, 2.6, 0.15], [5.35, 2.7, 0.12]].map(([a, far, r], i) =>
  Array.from({ length: 9 }, (_, k) => {
    const u = k / 8, q = 0.22 + u * far, b = a + (0.5 * Math.sin(u * 5.2 + i * 2.1) + 0.22 * Math.sin(u * 11 + i)) * u ** 0.7, rr = r * (1.25 - 0.85 * u) * (1 + 0.16 * Math.sin(u * 19 + i * 3));
    return [KX + Math.cos(b) * q, mix(0.16, rr * (0.55 + 0.6 * Math.sin(u * 13 + i * 1.7)), step(0, 0.25, u)) - 0.12 * step(0.82, 1, u), Math.sin(b) * q, rr];
  }));
const FORKS = [[0, 3, 0.7], [0, 5, -0.8], [1, 4, 0.8], [2, 3, -0.7], [3, 5, 0.6], [4, 4, -0.7], [5, 3, 0.8], [5, 5, -0.6], [6, 4, 0.7]].map(([n, at, turn], i) => {
  const [x, y, z, r] = SPREAD[n][at], [x1, , z1] = SPREAD[n][at + 1], a = Math.atan2(z1 - z, x1 - x) + turn, far = 0.7 + 0.6 * rnd(i, 61);
  return Array.from({ length: 5 }, (_, k) => { const u = k / 4, b = a + 0.5 * Math.sin(u * 5 + i * 2) * u, rr = r * (0.66 - 0.5 * u); return [x + Math.cos(b) * far * u, mix(y, rr * 0.5, step(0, 0.3, u)) - 0.06 * step(0.7, 1, u), z + Math.sin(b) * far * u, rr]; });
});
// Up and round somebody: wide at the knees, in at the waist, out at the shoulders, bowed over at the top.
const ROUND = [[0, 0.42], [0.3, 0.41], [0.6, 0.33], [0.9, 0.36], [1.15, 0.29], [1.36, 0.13]];
const wide = (y) => { let k = 0; while (k < ROUND.length - 2 && y > ROUND[k + 1][0]) k++; const [y0, r0] = ROUND[k], [y1, r1] = ROUND[k + 1]; return mix(r0, r1, step(0, 1, (y - y0) / (y1 - y0))); };
const bow = (y) => -0.16 * step(0.6, 1.4, y);
const KNOT = Array.from({ length: 8 }, (_, i) => {
  const a0 = i / 8 * TAU + 0.25 * (rnd(i, 1) - 0.5), turn = (i % 3 === 1 ? -1 : 1) * (0.9 + 0.8 * rnd(i, 2)), top = 1.15 + 0.38 * rnd(i, 5), r = 0.075 + 0.04 * rnd(i, 6);
  return Array.from({ length: 7 }, (_, k) => {
    const u = k / 6, y = -0.1 + u * (top + 0.1), a = a0 + turn * u + 0.2 * Math.sin(u * 8 + i) + 0.9 * step(0.7, 1, u) * (i % 2 ? 1 : -1), q = wide(Math.max(0, y)) * (1 + 0.09 * Math.sin(u * 11 + i * 2)) + (i % 2 ? 0.03 : -0.02);
    return [KX + bow(y) + Math.cos(a) * q, y, Math.sin(a) * q, r * (1.25 - 1.08 * u ** 1.3) * (1 + 0.16 * Math.sin(u * 15 + i * 5))];
  });
});

function rootGeometry() {
  const pos = [], nor = [], way = [], part = [], idx = [];
  const tube = (pts, n, knot, S) => {
    const path = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), at = pos.length / 3, mid = pts.reduce((a, b) => (Math.abs(b[1] - 0.72) < Math.abs(a[1] - 0.72) ? b : a));
    const side = knot && mid[0] < KX - 0.05 ? (mid[2] < 0 ? -1 : 1) : 0;     // (a strand across the front goes to the side it is on)
    for (let i = 0; i < pts.length; i++) {
      const t = path.getTangent(i / (pts.length - 1)), r = pts[i][3], u = V(0, 1, 0).cross(t); if (u.lengthSq() < 0.02) u.set(1, 0, 0).cross(t); u.normalize(); const v = t.clone().cross(u), [x, y, z] = pts[i];
      for (let s = 0; s <= S; s++) {
        const a = s / S * TAU, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
        pos.push(x + d.x * r, y + d.y * r, z + d.z * r); nor.push(d.x, d.y, d.z); way.push(s / S, i / (pts.length - 1) * n * 0.35 + n * 7.3);
        part.push(side * Math.exp(-(((y - 0.74) / 0.34) ** 2)), knot ? step(0.1, 0.6, y) : 0);
      }
      if (i) for (let s = 0; s < S; s++) { const q = at + i * (S + 1) + s, p = q - S - 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
    }
  };
  SPREAD.forEach((p, i) => tube(p, 5 + i, false, 4)); KNOT.forEach((p, i) => tube(p, 15 + i, true, 5)); FORKS.forEach((p, i) => tube(p, 30 + i, false, 3));
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['aWay', way, 2], ['aPart', part, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(idx); return g;
}

// Their bark, wet, painted once (a pattern worked out at every pixel flickers, its fibres being finer than one): furrowed
// along its length, and raw in places where it has split.
function bakeBark() {
  const B = 256, L = 512, px = new Uint8Array(B * L * 4), map = new THREE.DataTexture(px, B, L, THREE.RGBAFormat), to = (v) => Math.round(255 * clamp01(v) ** (1 / 2.2));
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 });
  function* work() {
    for (let j = 0; j < L; j++) {
      const y = j / L * 6;
      for (let i = 0; i < B; i++) {
        const x = i / B + 0.22 * (noise(i / B * 1.5 + 9, y * 1.6) - 0.5), a = noise(x * 11, y * 0.9), b = noise(x * 27 + 7, y * 2.2 + 7), c = noise(x * 50, y * 9);
        const furrow = Math.min(Math.abs(a - 0.5) * 4.5, Math.abs(b - 0.5) * 4 + 0.25), deep = step(0.05, 0.75, furrow), scar = 0.6 * step(0.66, 0.76, noise(x * 4 + 23, y * 1.9 + 23)), q = (j * B + i) * 4;
        [0, 1, 2].forEach((n) => { px[q + n] = to(mix(mix([0.016, 0.012, 0.01][n], mix([0.062, 0.05, 0.04][n], [0.125, 0.104, 0.084][n], c), deep), [0.12, 0.042, 0.03][n] * (0.5 + c) * (0.35 + 0.65 * deep), scar)); });
        px[q + 3] = Math.round(255 * step(0.6, 1, c) * step(0.3, 0.9, furrow));
      }
      yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: work() };
}

// --- blossoms: a stalk's end on a root, five petals that fold shut over a dark throat --------------------------------------
const BLOOMS = [[KNOT[0], 5], [KNOT[1], 4], [KNOT[2], 6], [KNOT[3], 3], [KNOT[3], 6], [KNOT[4], 5], [KNOT[5], 3], [KNOT[6], 6], [SPREAD[3], 3], [SPREAD[1], 4], [SPREAD[5], 2], [SPREAD[0], 5], [SPREAD[4], 6]].map(([root, i], n) => {
  const [x, y, z, r] = root[i], out = y > 0.4 ? V(x - KX - bow(y), 0.1, z).normalize() : V(0.3 * (rnd(n, 1) - 0.5), 1, 0.3 * (rnd(n, 2) - 0.5)).normalize();
  return { at: V(x, y, z).addScaledVector(out, r * 0.85), out, size: 0.11 + 0.06 * rnd(n, 3), n };
}).filter(({ at }) => !(at.x < KX && at.y > 0.3 && at.y < 1));     // (none over the hand)
function bloomGeometry() {
  const pos = [], dir = [], up = [], far = [], idx = [];
  for (const { at, out, size, n } of BLOOMS) {
    const u = V(0, 1, 0).cross(out); if (u.lengthSq() < 0.05) u.set(1, 0, 0).cross(out); u.normalize(); const v = out.clone().cross(u);
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * TAU + rnd(n, 9) * 3, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), s = out.clone().cross(d), b = pos.length / 3, len = size * (0.85 + 0.3 * rnd(n * 5 + p, 4));
      for (const [l, w] of [[0, 0], [0.6, -0.34], [0.5, 0], [0.6, 0.34], [1, 0.05]]) {
        pos.push(at.x + s.x * w * len, at.y + s.y * w * len, at.z + s.z * w * len); dir.push(d.x, d.y, d.z); up.push(out.x, out.y, out.z); far.push(l, len, rnd(n, 12));
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 1, b + 4, b + 2, b + 2, b + 4, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', pos], ['normal', up], ['aDir', dir], ['aFar', far]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(idx); return g;
}

// --- who was standing there: the back of a dark coat inside, an arm come down out of it, and one boot ------------------------
const HAND = [KX - 0.44, 0.66, 0.02];
function someoneGeometry() {
  const pos = [], col = [], arm = [], tint = new THREE.Color();
  const tri = (a, b, c, hex, k, m) => { tint.set(hex).multiplyScalar(k); for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); col.push(tint.r, tint.g, tint.b); arm.push(m); } };
  const tube = (pts, S, hex, m, flat = 1, across = V(0, 0, 1)) => {     // (pts: [x, y, z, r])
    const ring = pts.map(([x, y, z, r], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = across.clone().addScaledVector(t, -across.dot(t)).normalize(), v = t.clone().cross(u);
      return Array.from({ length: S }, (_, s) => V(x, y, z).addScaledVector(u, Math.cos(s / S * TAU) * r).addScaledVector(v, Math.sin(s / S * TAU) * r * flat));
    });
    for (let i = 1; i < ring.length; i++) for (let s = 0; s < S; s++) { const q = (s + 1) % S, k = 0.82 + 0.3 * rnd(i * 7 + s, 15); tri(ring[i - 1][s], ring[i][s], ring[i - 1][q], hex, k, m); tri(ring[i][s], ring[i][q], ring[i - 1][q], hex, k, m); }
    const e = ring.at(-1); for (let s = 1; s < S - 1; s++) tri(e[0], e[s], e[s + 1], hex, 1, m);
  };
  const COAT = '#41382d', SKIN = '#b8a08c', [hx, hy, hz] = HAND;
  tube([[KX + 0.02, 0, 0, 0.3], [KX, 0.55, 0, 0.2], [KX - 0.03, 0.95, 0, 0.24], [KX - 0.13, 1.18, 0, 0.1]], 6, COAT, 0);
  tube([[KX - 0.08, 1.0, 0.12, 0.075], [KX - 0.22, 0.9, 0.08, 0.068], [hx + 0.05, hy + 0.15, hz + 0.01, 0.06]], 5, COAT, 1);
  tube([[hx + 0.05, hy + 0.15, hz + 0.01, 0.034], [hx + 0.025, hy + 0.08, hz, 0.032], [hx, hy + 0.03, hz, 0.05], [hx - 0.02, hy - 0.045, hz, 0.048]], 6, SKIN, 1, 0.45);
  for (let f = 0; f < 4; f++) {     // (hanging, half curled toward them)
    const z = hz - 0.039 + f * 0.026, l = [0.07, 0.083, 0.078, 0.06][f], c = 0.3 + 0.18 * f;
    tube([[hx - 0.02, hy - 0.04, z, 0.0135], [hx - 0.034 - 0.01 * c, hy - 0.04 - l * 0.55, z + (f - 1.5) * 0.006, 0.012], [hx - 0.034 - 0.07 * c, hy - 0.04 - l * (1.08 - 0.3 * c), z + (f - 1.5) * 0.009, 0.0085]], 4, SKIN, 1);
  }
  tube([[hx - 0.005, hy + 0.02, hz - 0.045, 0.016], [hx - 0.03, hy - 0.03, hz - 0.07, 0.013], [hx - 0.05, hy - 0.07, hz - 0.066, 0.008]], 4, SKIN, 1);
  // The boot, on its side a little, as it came off.
  const B = (a, h, s) => { const q = -0.5, c = Math.cos(q), n = Math.sin(q); return [KX - 0.4 + a * c - s * n, 0.02 + h, 1.6 + a * n + s * c]; };
  tube([[...B(-0.17, 0.045, 0), 0.03], [...B(-0.12, 0.055, 0), 0.055], [...B(0.02, 0.065, 0), 0.055], [...B(0.1, 0.09, 0), 0.062]], 6, '#5c3d27', 0, 0.9, V(0.4, 0, 1));
  tube([[...B(0.07, 0.06, 0), 0.062], [...B(0.08, 0.17, 0.02), 0.058], [...B(0.085, 0.26, 0.05), 0.066]], 6, '#5c3d27', 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aArm', new THREE.Float32BufferAttribute(arm, 1)); g.computeVertexNormals();
  const N = g.attributes.normal, sum = new Map(), key = (i) => [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] * 5000)).join();      // (rounded, not faceted)
  for (let i = 0; i < N.count; i++) { const k = key(i), v = sum.get(k) ?? V(0, 0, 0); sum.set(k, v.add(V(N.getX(i), N.getY(i), N.getZ(i)))); }
  for (let i = 0; i < N.count; i++) { const v = sum.get(key(i)).clone().normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

// --- what they came up through ------------------------------------------------------------------------------------------
const EARTH = lin('#35291e'), BLACK = lin('#120d09'), CLAY = lin('#4a382a');
const crack = (x, z) => {     // (0..1: lines out from under it, each splitting farther on)
  const q = Math.hypot(x - KX, z), a = Math.atan2(z, x - KX) / TAU * 11 + 1.1 * (fbm(x * 1.6 + 4, z * 1.6 + 9, 3) - 0.5) * (0.5 + q), f = Math.abs(a - Math.round(a)) / 11 * TAU * q, w = 0.06 * (1 - step(0.8, 3.0, q + 0.7 * rnd(Math.round(a) + 20, 3)));
  return w > 0 ? step(w, w * 0.3, f) * step(0.008, 0.022, w) : 0;
};
const RUNS = [...SPREAD, ...FORKS].flatMap((p) => p.slice(1).map((b, i) => [p[i][0], p[i][2], b[0], b[2], (p[i][3] + b[3]) / 2]));
const groundOf = (boards) => (x, z) => {
  const q = Math.hypot((x - KX) * 0.95, z), clod = fbm(x * 7, z * 7, 3), near = step(1.15, 0.45, q + 0.5 * (fbm(x * 2 + 30, z * 2, 3) - 0.5)), c = crack(x, z) * (1 - near);
  const loose = step(0.7, 0.8, noise(x * 21 + 5, z * 21)) * step(1.9, 0.8, q) * (1 - near), seam = boards ? step(0.011, 0.004, Math.abs(z / 0.16 - Math.round(z / 0.16)) * 0.16) * step(1.9, 1.1, q) : 0;
  // Pushed up in a ridge, split along the top, wherever a root runs under it.
  let ridge = 0; for (const [ax, az, bx, bz, rr] of RUNS) { const ux = bx - ax, uz = bz - az, k = clamp01(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)), o = Math.hypot(x - ax - ux * k, z - az - uz * k); if (o < rr * 2.6) ridge = Math.max(ridge, step(rr * 2.3, rr * 0.9, o + 0.3 * (clod - 0.5)) * step(-0.1, 0.55, fbm(x * 4 + 12, z * 4 + 50, 2))); }
  const edge = step(0, 0.35, W / 2 - Math.abs(x)) * step(0, 0.35, D / 2 - Math.abs(z));
  return { h: 0.004 + 0.1 * near * (0.5 + 0.8 * clod) + 0.02 * loose + 0.05 * ridge * (0.5 + clod) + (boards ? 0 : 0.05 * step(1.7, 0.7, q)) * (1 - c), near: Math.max(near, ridge), c: Math.max(c, seam), loose, clod, a: edge * Math.max(near, c, loose, 0.75 * seam, step(0, 0.9, ridge), 0.5 * step(2.3, 0.7, q)) };
};
const groundSurface = (x, z, s, dent) => {
  const g = fbm(x * 19, z * 19, 2); let c = lerp3(BLACK, EARTH, 0.3 + g * 0.9); c = lerp3(c, CLAY, 0.6 * step(0.55, 0.72, fbm(x * 3.6 + 60, z * 3.6, 3))); c = lerp3(lerp3(BLACK, c, 0.35), c, Math.max(s.near, s.loose)); c = lerp3(c, BLACK, s.c);
  return { c: c.map((n) => n * (1 - 0.55 * clamp01(dent * 12)) * (1 + 3 * clamp01(-dent))), wet: 0.35 * s.near * g, a: s.a };
};
// Floorboards, slabs or turf, heaved up round it and broken.
function plates(kind, top) {
  const pos = [], col = [], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3(), n = kind === 'boards' ? 12 : 7;
  const quad = (a, b, c, d, hex, k) => { tint.set(hex).multiplyScalar(k); for (const p of [a, b, c, a, c, d]) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b); } };
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, board = kind === 'boards', T = board ? 0.03 : kind === 'turf' ? 0.1 : 0.075, l = board ? 0.65 + 0.5 * rnd(i, 51) : 0.6 + 0.3 * rnd(i, 52), w = board ? 0.076 : 0.26 + 0.14 * rnd(i, 53), a = i / n * TAU + 0.3 + 0.5 * (rnd(i, 62) - 0.5), z = board ? (Math.floor(i / 2) - 2.5) * 0.16 : 0;
    if (board ? s < 0 && Math.abs(z) < 0.2 : Math.abs(a - Math.PI) < 0.4) continue;     // (the side they come to it from)
    const up = board ? 0.35 + 0.6 * rnd(i, 54) : 0.12 + 0.75 * rnd(i, 55), q = 0.5 + 0.6 * rnd(i, 56);
    if (board) M.makeRotationFromEuler(new THREE.Euler(0.3 * (rnd(i, 57) - 0.5), s > 0 ? Math.PI : 0, up, 'YXZ')).setPosition(KX + s * (0.5 + l * 0.8), 0.01, z);
    else M.makeRotationFromEuler(new THREE.Euler(0.6 * (rnd(i, 57) - 0.5), Math.PI - a + 1.1 * (rnd(i, 63) - 0.5), up, 'YXZ')).setPosition(KX + Math.cos(a) * (q + l * 0.5), 0.02, Math.sin(a) * (q + l * 0.5));
    // (Along +x from its hinge on the ground to its broken end, over the roots.)
    const e0 = l * (0.8 + 0.3 * rnd(i, 58)), e1 = l * (0.8 + 0.3 * rnd(i, 59)), k = 0.85 + 0.3 * rnd(i, 60), side = board ? '#8f6a42' : kind === 'turf' ? '#35271b' : '#5d5a55';
    const A = [0, 0, -w], B = [0, 0, w], C = [e1, 0, w * (board ? 1 : 0.7)], E = [e0, 0, -w * (board ? 1 : 0.8)], low = (p) => [p[0], -T, p[2]];
    quad(A, B, C, E, top, k); quad(low(A), low(E), low(C), low(B), side, 0.5); quad(E, C, low(C), low(E), side, 1); quad(B, low(B), low(C), C, side, 0.8); quad(A, E, low(E), low(A), side, 0.8);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

// --- how they are lit and moved --------------------------------------------------------------------------------------------
// `u`: what the beat and the scene set. `bend`: GLSL moving `transformed`; `skin`: GLSL for its colour (diffuseColor) and bump.
function living(u, key, { head = '', bend = '', frag = '', skin = '', thin = false, ...opts }) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...opts });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec3 vSpot;\nvarying vec3 vOut;\nuniform float uSwell, uPart, uClench, uOpen, uPull, uFloor;\n${head}\n${sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${bend}\n  vSpot = transformed - vec3( 0.0, uFloor, 0.0 ); vOut = normal;`)}`;
    sh.fragmentShader = `varying vec3 vSpot;\nvarying vec3 vOut;\nuniform vec4 uBeam;\nvec3 inLight;\n${frag}\n${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    float bump = 0.0;
    ${skin}
    // Their flashlight, from where they stand.
    vec3 from = vec3( -1.3, 1.3, 0.0 ) - vSpot, n = normalize( vOut ) * ( dot( vOut, from ) < 0.0 && ${thin} ? -1.0 : 1.0 );
    vec3 off = vSpot - uBeam.xyz;
    inLight = diffuseColor.rgb * vec3( 1.0, 0.9, 0.74 ) * uBeam.w * exp( -dot( off, off ) * 3.2 ) * ( 0.1 + 0.9 * max( 0.0, dot( n, normalize( from ) ) ) ) * ( 1.0 + bump );
  }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += inLight + diffuseColor.rgb * 0.09;')}`;
  };
  mat.customProgramCacheKey = () => `clue-roots-${key}`;
  return mat;
}
const HASH = `float h1( ivec2 p ) { uint h = uint( p.x + 4096 ) * 374761393u + uint( p.y + 4096 ) * 668265263u; h = ( h ^ ( h >> 13 ) ) * 1274126177u; return float( ( h ^ ( h >> 16 ) ) & 65535u ) / 65535.0; }      // (whole numbers: two cells must agree on the corner they share)
float n2( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = clamp( p - vec2( i ), 0.0, 1.0 ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + ivec2( 1, 0 ) ), f.x ), mix( h1( i + ivec2( 0, 1 ) ), h1( i + 1 ), f.x ), f.y ); }`;

const XS = Array.from({ length: 13 }, (_, i) => (i / 12 - 0.5) * W * 0.98), ZS = Array.from({ length: 13 }, (_, i) => (i / 12 - 0.5) * D * 0.98);

export const overnightRoots = {
  full: true,      // (drawn at true size: it reaches nearly to the sides of its space)
  clears: () => [[KX, 0, 1.6], [-1.1, 0, 0.7]],
  paint() {},
  prop(k, P, c) {
    const kind = c.indoor ? 'boards' : c.sub === 'street' || c.sub === 'path' || c.sub === 'cemeteryPath' ? 'slabs' : 'turf', sample = groundOf(kind === 'boards'), K = 1;
    const baked = k.bake(`rootGround${kind === 'boards' ? 1 : 0}`, () => bakeRelief({ w: W, d: D, sample, surface: groundSurface, px: 512 }));
    const mat = k.ground(reliefMaterial(baked, { shine: 0.15, lift: 0.3, ...(kind === 'turf' ? { tint: new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1])) } : {}) }));
    k.lay(P, reliefGeometry(baked, { xs: XS, zs: ZS, sample, alpha: (x, z) => sample(x, z).a }), mat).receiveShadow = true;
    const u = Object.fromEntries(['uSwell', 'uPart', 'uClench', 'uOpen', 'uPull', 'uFloor'].map((n) => [n, { value: 0 }])); u.uBeam = { value: new THREE.Vector4(KX, 0.6, 0, 0) };
    u.uBark = { value: k.bake('rootBark', bakeBark).map };
    const put = (g, m) => { const o = k.lay(P, g, k.ground(m)); o.castShadow = true; o.renderOrder = 0; return o; };
    put(plates(kind, c.floorTint ?? '#5a4a3a'), living(u, 'plate', { vertexColors: true, flatShading: true, frag: HASH,
      skin: `float grime = n2( vSpot.xz * 7.0 ) * 0.6 + n2( vSpot.xz * 23.0 + vSpot.y * 9.0 ) * 0.4;
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.62 + 0.55 * n2( vSpot.xz * 60.0 ) ), vec3( 0.028, 0.021, 0.015 ), smoothstep( 0.48, 0.68, grime ) * 0.9 );` }));
    put(rootGeometry(), living(u, 'root', {
      color: '#ffffff', head: 'attribute vec2 aWay, aPart;\nvarying vec2 vWay;',
      bend: `  vWay = aWay;
  transformed += normal * ( 0.011 * uSwell + 0.02 * uClench * aPart.y );
  transformed.z += aPart.x * uPart * 0.17; transformed.x += abs( aPart.x ) * uPart * 0.04;
  transformed.xz = mix( transformed.xz, vec2( ${(KX - 0.03).toFixed(2)}, 0.0 ), 0.15 * uClench * aPart.y );`,
      frag: 'varying vec2 vWay;\nuniform sampler2D uBark;',
      // (Wider than it is long on the picture's two halves: its mirror image round the back.)
      skin: `vec4 bark = texture2D( uBark, vec2( vWay.x * 2.0, vWay.y / 6.0 ) );
    diffuseColor.rgb = bark.rgb;
    bump = bark.a * 1.1;`,
    }));
    put(bloomGeometry(), living(u, 'bloom', {
      thin: true, head: 'attribute vec3 aDir, aFar;\nvarying vec2 vPetal;',
      bend: `  float lift = mix( 1.5, 1.15 - ( 1.35 + 0.3 * aFar.z ) * aFar.x, uOpen );
  transformed += ( aDir * cos( lift ) + normal * sin( lift ) ) * aFar.x * aFar.y;
  vPetal = vec2( aFar.x, aFar.z );`,
      frag: `varying vec2 vPetal;\n${HASH}`,
      skin: `float vein = smoothstep( 0.55, 0.8, n2( vSpot.xy * 90.0 + vSpot.z * 70.0 ) );
    diffuseColor.rgb = mix( vec3( 0.1, 0.006, 0.014 ), mix( vec3( 0.5, 0.42, 0.34 ), vec3( 0.34, 0.14, 0.13 ), vein * 0.7 ), smoothstep( 0.1, 0.62, vPetal.x ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.13, 0.07, 0.035 ), smoothstep( 0.7, 1.0, vPetal.x + 0.35 * ( n2( vSpot.xz * 60.0 + vSpot.y * 50.0 ) - 0.5 ) ) * 0.85 );
    bump = 0.2;`,
    }));
    const who = put(someoneGeometry(), living(u, 'who', { vertexColors: true, head: 'attribute float aArm;', bend: '  transformed += aArm * ( max( uPull, 0.0 ) * vec3( 0.16, -0.62, 0.0 ) + max( -uPull, 0.0 ) * vec3( 0.37, 0.16, 0.0 ) );' }));
    who.castShadow = false;
    const spot = who.geometry.attributes.position, was = spot.getY(0);      // (laid on its space, all of it is raised by the floor's height)
    const g = mat.userData.beat;
    // (For whoever finds it: along is toward it from where they come, right is to their right.)
    const show = c.show = { beat: null, frame: 'trail', prints: [[(KX - 0.46) * K, 0]], hand: [HAND[0] * K, HAND[1] * K, HAND[2] * K], root: [-1.7 * K, 0.3 * K], top: 1.2 * K, part: 0, pull: 1, open: 0, clench: 0, zoom: 0,
      close: { at: [HAND[2] * K, 0.62 * K, (-HAND[0] - 0.05) * K], from: [0.95, 1.3, 0.72] },
      light(along, right, y, a) { g.uTorch.value.set(along / K, right / K, a * clamp01(1 - y / (0.9 * K))); g.uLamp.value.set(-0.6, 0, 0.8); u.uBeam.value.set(along / K, y / K, right / K, a); } };
    return (t) => {
      const own = show.beat === null, s = own ? t : show.beat, breath = 0.5 - 0.5 * Math.cos(s / 5.2 * TAU);
      u.uFloor.value = spot.getY(0) - was;
      if (own) { u.uBeam.value.w = 0; g.uTorch.value.z = 0; }
      u.uSwell.value = breath; u.uOpen.value = own ? 0.3 + 0.55 * breath : Math.max(show.open, 0.16 + 0.1 * breath);
      u.uPart.value = own ? 0 : show.part; u.uClench.value = own ? 0.35 : show.clench; u.uPull.value = own ? 1 : show.pull;
    };
  },
};
