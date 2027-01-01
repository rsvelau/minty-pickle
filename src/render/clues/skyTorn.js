// SY Torn Open From Above (redesigned 2027-01-01). Something took hold of the roof from outside and pulled. What it didn't
// carry off came down into the room: a piece of roof, boards, rafters and shingles still nailed together, propped on its own
// broken struts; laths, plaster, splinters. Cold moonlight comes in where it was. On a nail in the torn edge, a scrap of
// something: feather or hide, nobody could say (a bat leaves it as well as a bird; designer, 2026-12-29).
// Beat: the scrap lifts in the draught; and every so often, slowly, it curls up on its nail like a hand, and opens again.
//
// True of every holder (the Manananggal, the Aswang, the Sluagh, the Ahool): they come and go by the roof. It never shows
// anything up there but the sky. On the board a room has no ceiling; in a scene it has (render/sceneShell.js), and
// tornCeiling() is the hole in it, over this same spot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, rnd = (i, n = 0) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const srgb = (x) => 255 * (x <= 0.0031308 ? Math.max(0, x) * 12.92 : 1.055 * Math.min(1, x) ** (1 / 2.4) - 0.055);

// The hole, round its middle, as the plaster broke: [x, z] metres, 34 corners.
const HOLE = Array.from({ length: 34 }, (_, i) => {
  const a = (i / 34) * TAU, r = 1 + 0.34 * (fbm(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + 5, 2) - 0.5) + 0.24 * (rnd(i, 4) - 0.5);
  return [Math.cos(a) * 1.06 * r, Math.sin(a) * 0.86 * r];
});

// --- its pictures ------------------------------------------------------------------------------------------------------
// One sheet: in rows of 64, each as wide as 2 m and as deep as 0.25: old wood, wood just split, shingle, plaster; and under them the scrap, its two sides.
const PX = 512, ROWS = { wood: 0, raw: 1, slate: 2, plaster: 3 }, RAG = [200, 250];
// How far inside the scrap a spot is (u across, v down, 0..1): ragged all round, torn into tongues at the foot.
function ragged(u, v) {
  const half = 0.24 + 0.22 * Math.sin(Math.PI * clamp01(v * 0.85 + 0.12)) + 0.1 * (fbm(v * 7 + 3, u < 0.5 ? 2 : 9, 3) - 0.5) * 2;
  const tongue = 0.98 - 0.27 * Math.abs(Math.sin((u - 0.1) * 8.2 + 1.4 * noise(u * 4, 3))) ** 1.6 * (0.5 + noise(u * 5, 8)) - 0.05 * noise(u * 60, 4);
  return Math.min(half - Math.abs(u - 0.5) + 0.03 * (noise(v * 60, u < 0.5 ? 1 : 6) - 0.5), (tongue - v) * 0.8, v * 0.7 + 0.01);
}
function bakeSheet() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const OLD = lin('#5b4631'), GREY = lin('#7c705e'), DARK = lin('#1b130d'), RAW = lin('#c39a63'), PALE = lin('#dcc08d'), RED = lin('#8a5a34'), SLATE = lin('#45423f'), MOSS = lin('#4b5434'), TAR = lin('#1d1b1b'), LIME = lin('#b4aa96'), HAIR = lin('#6a5a44'), STAIN = lin('#7a5e3c');
  const HIDE = lin('#17110f'), SHEEN = lin('#42342f'), FLESH = lin('#5a2420'), GUM = lin('#8a5146'), VEIN = lin('#2a0c0e');
  const row = [
    (x, y) => { const g = fbm(x * 5, y * 46, 3), knot = Math.hypot((x % 1.1) - 0.5, (y - 0.12) * 2.4); let c = lerp3(OLD, GREY, 1.3 * step(0.35, 0.75, g)); c = lerp3(c, DARK, 0.85 * step(0.52, 0.7, fbm(x * 3 + 40, y * 60, 2))); return lerp3(c, DARK, knot < 0.05 ? 0.8 : 0.5 * step(0.09, 0.05, knot)); },
    (x, y) => { const g = fbm(x * 7 + 9, y * 70, 3); const c = lerp3(lerp3(RAW, PALE, 1.5 * (g - 0.3)), RED, 0.9 * step(0.5, 0.62, fbm(x * 4, y * 110 + 30, 2))); return lerp3(c, DARK, 0.75 * step(0.6, 0.68, fbm(x * 6 + 50, y * 130, 2))); },
    (x, y) => { const g = fbm(x * 20, y * 20, 3); let c = lerp3(SLATE, TAR, 1.4 * (g - 0.3)); c = lerp3(c, MOSS, 0.8 * step(0.56, 0.7, fbm(x * 6 + 70, y * 9, 3))); return lerp3(c, GREY, 0.35 * step(0.7, 0.9, noise(x * 90, y * 90))); },
    (x, y) => { const g = fbm(x * 12, y * 12 + 50, 3); let c = lerp3(LIME, STAIN, 0.7 * step(0.5, 0.75, fbm(x * 3 + 20, y * 5, 2))); c = lerp3(c, DARK, 0.5 * step(0.55, 0.8, g)); return Math.abs(fbm(x * 14 + 7, y * 14, 2) - 0.5) < 0.006 ? HAIR : c; },
  ];
  // Front: near black, a nap on it that lies like hair and like barbs; back: what it was torn from.
  const rag = (u, v, back) => {
    const d = ragged(u, v), lie = (u - 0.5) * 1.3, strand = fbm((u - 0.5 - lie * v * 0.3) * 62, v * 5 + Math.abs(u - 0.5) * 5, 2), rib = 1 - step(0.006, 0.02, Math.abs(u - 0.5 - 0.05 * Math.sin(v * 4)));
    let c;
    if (!back) { c = lerp3(HIDE, SHEEN, 1.7 * step(0.42, 0.72, strand) * (0.4 + 0.6 * step(0, 0.16, d))); c = lerp3(c, SHEEN, 0.5 * rib); } else {
      const w = Math.abs(fbm(u * 6 + 3, v * 5, 3) - 0.5); c = lerp3(FLESH, GUM, 1.4 * step(0.45, 0.75, fbm(u * 9, v * 8 + 20, 3))); c = lerp3(c, VEIN, 0.9 * step(0.03, 0.012, w)); c = lerp3(c, HIDE, step(0.06, 0.015, d));
    }
    return [c, d > 0 || (d > -0.035 && strand > 0.53 && v > 0.1) ? 1 : 0];      // (and the nap stands out past the edge)
  };
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4; let c = HIDE, a = 1;
        if (j < 256) c = row[j >> 6]((i / PX) * 2, ((j & 63) / 64) * 0.25);
        else { const side = i >> 8, u = ((i & 255) - 20) / RAG[0], v = (j - 259) / RAG[1]; [c, a] = u >= 0 && u <= 1 && v >= 0 && v <= 1 ? rag(u, v, side) : [HIDE, 0]; }
        data[o] = srgb(c[0]); data[o + 1] = srgb(c[1]); data[o + 2] = srgb(c[2]); data[o + 3] = 255 * a;
      }
      if (j % 8 === 7) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// --- broken wood -------------------------------------------------------------------------------------------------------
// Pieces built into one mesh, wearing that sheet: `frame` places each (a Matrix4 or a list [x, y, z, rx, ry, rz]).
function builder() {
  const pos = [], uv = [], col = [], V = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  let M = new THREE.Matrix4(), seed = 0;
  const tri = (a, b, c, row, ax, shade = 1) => {
    A.set(...a).applyMatrix4(M); B.set(...b).applyMatrix4(M); C.set(...c).applyMatrix4(M);
    N.copy(B).sub(A).cross(V.copy(C).sub(A)).normalize();
    const l = shade * (0.62 + 0.3 * N.y + 0.14 * N.z - 0.1 * N.x);
    for (const [p, q] of [[a, A], [b, B], [c, C]]) {
      pos.push(q.x, q.y, q.z); col.push(l, l, l);
      // (Along the piece, the grain; across it, whichever of the other two this face shows.)
      const along = p[ax[0]], over = p[ax[1]];
      uv.push(along / 2 + rnd(seed, 1), (row * 64 + 6 + 52 * clamp01(0.5 + over / 0.25)) / PX);
    }
  };
  const quad = (a, b, c, d, row, ax, shade) => { tri(a, b, c, row, ax, shade); tri(a, c, d, row, ax, shade); };
  return {
    at(f) { seed++; if (f.isMatrix4) M = f.clone(); else M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(f[3] ?? 0, f[4] ?? 0, f[5] ?? 0)).setPosition(f[0], f[1], f[2]); return this; },
    under(P, f) { this.at(f); M.premultiply(P); return this; },
    // A length of wood along x from x0 to x1, h tall, d deep, about its own middle; `snap`: which ends are broken, into teeth as long as `long`.
    wood(x0, x1, h, d, { row = ROWS.wood, snap = [0, 0], long = 0.16, teeth = 3, shade = 1, thin = false } = {}) {
      const y = h / 2, n = teeth, zs = Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * d), end = (s, i) => (snap[s] ? (s ? 1 : -1) * long * (rnd(seed * 3 + i, s + 5) - 0.35) : 0);
      const x = [0, 1].map((s) => Array.from({ length: n }, (_, i) => (s ? x1 : x0) + end(s, i)));
      if (!snap[0] && !snap[1]) { quad([x0, y, d / 2], [x1, y, d / 2], [x1, y, -d / 2], [x0, y, -d / 2], row, [0, 2], shade); if (!thin) quad([x0, -y, -d / 2], [x1, -y, -d / 2], [x1, -y, d / 2], [x0, -y, d / 2], row, [0, 2], shade); } else for (let i = 0; i < n; i++) {
        const a = zs[i], b = zs[i + 1], l = x[0][i], r = x[1][i], mid = (a + b) / 2, tip = [snap[0] ? l - long * 0.5 * rnd(seed + i, 7) : l, snap[1] ? r + long * 0.5 * rnd(seed + i, 8) : r];
        quad([l, y, b], [r, y, b], [r, y, a], [l, y, a], row, [0, 2], shade); if (!thin) quad([l, -y, a], [r, -y, a], [r, -y, b], [l, -y, b], row, [0, 2], shade);
        // (Each tooth: split wood, drawn out to a point.)
        if (snap[1]) { tri([r, y, b], [tip[1], y * 0.2, mid], [r, y, a], ROWS.raw, [0, 2], shade * 0.95); tri([r, -y, a], [tip[1], y * 0.2, mid], [r, -y, b], ROWS.raw, [0, 2], shade * 0.85); tri([r, y, a], [tip[1], y * 0.2, mid], [r, -y, a], ROWS.raw, [0, 1], shade * 0.85); tri([r, -y, b], [tip[1], y * 0.2, mid], [r, y, b], ROWS.raw, [0, 1], shade * 0.85); }
        if (snap[0]) { tri([l, y, a], [tip[0], y * 0.2, mid], [l, y, b], ROWS.raw, [0, 2], shade * 0.95); tri([l, -y, b], [tip[0], y * 0.2, mid], [l, -y, a], ROWS.raw, [0, 2], shade * 0.85); tri([l, -y, a], [tip[0], y * 0.2, mid], [l, y, a], ROWS.raw, [0, 1], shade * 0.85); tri([l, y, b], [tip[0], y * 0.2, mid], [l, -y, b], ROWS.raw, [0, 1], shade * 0.85); }
      }
      const e = [x[0][n - 1], x[1][n - 1], x[0][0], x[1][0]];
      quad([e[0], -y, d / 2], [e[1], -y, d / 2], [e[1], y, d / 2], [e[0], y, d / 2], row, [0, 1], shade); quad([e[3], -y, -d / 2], [e[2], -y, -d / 2], [e[2], y, -d / 2], [e[3], y, -d / 2], row, [0, 1], shade);
      if (!snap[1]) quad([x1, -y, d / 2], [x1, -y, -d / 2], [x1, y, -d / 2], [x1, y, d / 2], row, [2, 1], shade); if (!snap[0]) quad([x0, -y, -d / 2], [x0, -y, d / 2], [x0, y, d / 2], [x0, y, -d / 2], row, [2, 1], shade);
      return this;
    },
    // A flat broken lump (plaster; a shingle): n corners round, r across, t thick.
    lump(r, t, n, row, shade = 1, long = 1) {
      const P = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = r * (0.62 + 0.6 * rnd(seed * 5 + i, 3)); return [Math.cos(a) * q * long, Math.sin(a) * q]; });
      for (let i = 0; i < n; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % n]; tri([0, t, 0], [c, t, d], [a, t, b], row, [0, 2], shade); quad([a, 0, b], [a, t, b], [c, t, d], [c, 0, d], row, [0, 1], shade * 0.9); }
      return this;
    },
    shingle(w, l, t, chip, shade) {
      const f = l / 2, q = w / 2, c = chip * l * 0.5;
      const P = [[-f, -q], [f - c, -q], [f - c * 0.3, -q * 0.1], [f, q * 0.3], [f - c * 0.6, q], [-f, q]];
      for (let i = 1; i < 5; i++) tri([P[0][0], t, P[0][1]], [P[i + 1][0], t, P[i + 1][1]], [P[i][0], t, P[i][1]], ROWS.slate, [0, 2], shade);
      for (let i = 1; i < 4; i++) quad([P[i + 1][0], 0, P[i + 1][1]], [P[i][0], 0, P[i][1]], [P[i][0], t, P[i][1]], [P[i + 1][0], t, P[i + 1][1]], ROWS.slate, [1, 0], shade * 0.7);
      return this;
    },
    get matrix() { return M; },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; },
  };
}

// --- the piece of roof --------------------------------------------------------------------------------------------------
// It slopes up to the left (-x), its torn edge there, and stands on the struts that broke with it.
const PITCH = 0.7, LONG = 1.42, MID = [0.6, 0.48, -0.42], TURN = 0.3;
const SLAB = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, TURN, -PITCH, 'YXZ')).setPosition(...MID);
const on = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(SLAB).toArray();
const NAIL = on(-0.87, 0.04, 0.46);      // in the end of the nearest rafter
const RAG_W = 0.27, RAG_L = 0.42;
function wreck() {
  const b = builder(), HALF = LONG / 2;
  for (const [i, z] of [[0, -0.5], [1, 0], [2, 0.46]]) b.under(SLAB, [0, -0.07, z]).wood(-HALF - 0.06 - 0.1 * i, HALF + 0.08 * (1 - i), 0.15, 0.065, { snap: [1, 1], long: 0.3, teeth: 2 });
  for (let k = 0; k < 9; k++) b.under(SLAB, [-HALF + 0.08 + k * 0.158, 0.017, 0.05 * (rnd(k, 1) - 0.5), 0, Math.PI / 2, 0]).wood(-0.62 - 0.22 * rnd(k, 2), 0.6 + 0.22 * rnd(k, 3), 0.024, 0.148, { snap: [1, 1], long: 0.2, teeth: 2 });
  for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) {
    const gone = rnd(r * 7 + q, 11); if (gone > 0.7 || (r < 2 && gone > 0.3)) continue;
    b.under(SLAB, [-0.5 + r * 0.215, 0.036 + 0.004 * (r % 2), -0.48 + q * 0.195 + (r % 2) * 0.09, 0.1 * (rnd(r + q * 3, 6) - 0.5), 0.14 * (rnd(r * 3 + q, 5) - 0.5), 0.05 + 0.12 * (gone > 0.6 ? 1 : 0)]).shingle(0.18, 0.27, 0.014, rnd(q * 5 + r, 9), 0.85 + 0.4 * rnd(r * 6 + q, 2));
  }
  // The struts: from the rafters' high ends down to the floor.
  for (const [x, z, lean, tilt] of [[-0.52, 0.4, 0.14, 0.1], [-0.46, -0.44, -0.1, -0.12]]) {
    const top = on(x, -0.1, z), foot = [top[0] - lean, 0, top[2] + tilt], d = new THREE.Vector3(...top).sub(V3(foot)), l = d.length();
    b.at(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize())).setPosition(...foot)).wood(0.03, l + 0.05, 0.09, 0.055, { snap: [1, 0], long: 0.07, teeth: 2 });
  }
  // The long nail the scrap is on, and a few like it.
  for (const [x, z, l, a] of [[-0.87, 0.46, 0.1, 0.3], [-0.72, 0.02, 0.07, -0.5], [-0.66, -0.46, 0.08, 0.7]]) b.under(SLAB, [x, -0.01 + l / 2, z, 0, 0, Math.PI / 2 + a]).wood(-l / 2, l / 2, 0.008, 0.008, { row: ROWS.slate, shade: 0.6 });
  // On the floor: laths, splinters, plaster, shingles that let go.
  const LATHS = [[-0.75, 0.75, 0.5, 0.8], [-0.3, 1.0, -0.25, 0.66], [0.5, 0.82, 0.14, 0.95], [-1.15, 0.1, 1.3, 0.7], [-0.9, -0.7, -0.7, 0.85], [0.15, -1.15, 0.2, 0.7], [1.35, 0.55, 1.0, 0.6], [-0.1, 0.55, 0.9, 0.45]];
  LATHS.forEach(([x, z, a, l], i) => b.at([x, 0.03 + 0.016 * (i % 3), z, 0, a, 0.035 * (i % 2 ? 1 : -1)]).wood(-l / 2, l / 2, 0.01, 0.034, { snap: [1, 1], long: 0.12, teeth: 1, shade: 1.1, thin: true }));
  for (const [x, z, r, a, t] of [[-0.55, 0.4, 0.19, 0, 0.12], [-1.05, 0.55, 0.13, 1, 0], [0.15, 1.02, 0.15, 2, -0.1], [-0.72, -0.35, 0.16, 3, 0.2], [0.75, 1.12, 0.1, 4, 0], [-1.25, -0.35, 0.1, 5, 0], [-0.2, -1.02, 0.14, 6, 0.1], [-0.25, 0.72, 0.09, 7, 0]]) b.at([x, 0.006, z, t, a, t * 0.6]).lump(r, 0.035, 7, ROWS.plaster, 1.1, 1.3);
  for (const [x, z, a, t] of [[-0.95, 0.9, 0.4, 0.1], [1.45, 0.15, 1.2, 0], [1.2, -1.0, 2, 0.1], [0.45, 1.3, 2.7, 0], [-0.45, 1.25, 0.9, 0.06], [-1.35, 0.35, 1.8, 0]]) b.at([x, 0.014, z, t, a, t]).shingle(0.18, 0.28, 0.014, rnd(a * 9, 2), 1);
  return b.done();
}
const V3 = (a) => new THREE.Vector3(...a);

// --- the floor under it ------------------------------------------------------------------------------------------------
const W = 3.9, D = 3.4, DUST = lin('#8f8778'), CHALK = lin('#c2b9a6'), SOOT = lin('#2c2620'), SPLIT = lin('#b28c5a');
function litter(x, z) {
  const d = Math.hypot((x - 0.05) / 1.72, z / 1.48), edge = 1 - step(0.42, 0.98, d + 0.42 * (fbm(x * 2.2 + 8, z * 2.2, 3) - 0.5));
  // Crumbs of plaster: one to a square of 12 cm, more of them under the hole.
  let h = 0, lump = 0;
  for (const [s, k] of [[0.13, 0], [0.07, 50]]) {
    const i = Math.floor(x / s), j = Math.floor(z / s), q = s * (0.06 + 0.4 * rnd(i + k, j) ** 2), cx = (i + 0.15 + 0.7 * rnd(i, j + k + 9)) * s, cz = (j + 0.15 + 0.7 * rnd(i + k, j + 30)) * s;
    const w = rnd(i, j + 4) * 3, px = (x - cx) * Math.cos(w) + (z - cz) * Math.sin(w), pz = (z - cz) * Math.cos(w) - (x - cx) * Math.sin(w), r = Math.max(Math.abs(px) * (0.75 + 0.5 * rnd(i, j + 5)), Math.abs(pz), 0.8 * (Math.abs(px) + Math.abs(pz)) * (0.8 + 0.4 * rnd(i + 3, j)));
    if (rnd(i + 70 + k, j) < 0.62 * edge * (0.3 + 1.2 * fbm(x * 1.6 + 30, z * 1.6, 2)) && r < q) { h = Math.max(h, 0.2 * s * Math.min(1, (q - r) / (0.3 * q))); lump = 1; }
  }
  // Splinters, all ways.
  const a = Math.floor(fbm(x * 1.5, z * 1.5 + 9, 1) * 7) * 0.9, u = x * Math.cos(a) + z * Math.sin(a), v = -x * Math.sin(a) + z * Math.cos(a), sp = noise(u * 7, Math.floor(v / 0.03) * 3.1) > 0.9 - 0.12 * edge && Math.abs(((v / 0.03) % 1 + 1) % 1 - 0.5) < 0.2 && edge > 0.2;
  const dust = edge * (0.38 + 0.6 * step(0.35, 0.7, fbm(x * 5, z * 5 + 20, 3)));
  return { h: h + (sp && !lump ? 0.006 : 0) + 0.004 * dust, lump, sp: sp && !lump, a: lump || sp ? 1 : Math.min(0.72, dust * 0.72), edge };
}
function dusty(x, z, s, dent) {
  if (s.a < 0.004) return { c: DUST, wet: 0, a: 0 };
  const n = noise(x * 60, z * 60);
  const c = s.sp ? lerp3(SPLIT, SOOT, 0.5 * n) : s.lump ? lerp3(lerp3(CHALK, DUST, n), SOOT, 0.45 * rnd(Math.floor(x / 0.1), Math.floor(z / 0.1))) : lerp3(DUST, SOOT, 0.5 * step(0.5, 0.8, fbm(x * 9 + 4, z * 9, 2)) + 9 * Math.max(0, dent));
  return { c, wet: 0.05, a: s.a };
}

// The moonlight: on the floor, the shape of the hole; and as much of it as hangs in the dust between. One mesh, its strength in its corners.
const COLD = new THREE.Color('#a9c4ff'), TOP = 2.5;
function moonlight() {
  const pos = [], col = [], n = HOLE.length, put = (x, y, z, k) => { pos.push(x, y, z); col.push(COLD.r * k, COLD.g * k, COLD.b * k); };
  const at = (i, s, y) => { const [x, z] = HOLE[i % n]; return [x * s - 0.1 * y * 0.4, y, z * s]; };
  for (let i = 0; i < n; i++) {
    const a = at(i, 0.9, 0), b = at(i + 1, 0.9, 0), c = at(i, 1.06, 0), d = at(i + 1, 1.06, 0);
    const a_ = 0.045; a[1] = b[1] = c[1] = d[1] = a_;      // (over what lies there, not cut by it)
    put(0, a_, 0, 0.05); put(...b, 0.042); put(...a, 0.042);
    put(...a, 0.042); put(...b, 0.042); put(...d, 0); put(...a, 0.042); put(...d, 0); put(...c, 0);
    const up = (j, y) => { const q = (j / n) * TAU; return [Math.cos(q) * 0.9 - 0.04 * y, y, Math.sin(q) * 0.72]; }, e = up(i, TOP), f = up(i + 1, TOP), g0 = up(i, 0.02), g1 = up(i + 1, 0.02);
    put(...g0, 0.009); put(...g1, 0.009); put(...f, 0); put(...g0, 0.009); put(...f, 0); put(...e, 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// The scrap, hung by its top from the nail, as far curled up as `curl` (0..1), `lift` of the way out on the draught.
const NU = 6, NV = 12;
function scrapGeometry() {
  const uv = [], idx = [], n = (NU + 1) * (NV + 1);
  for (const side of [0, 1]) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) uv.push((side * 256 + 20 + (i / NU) * RAG[0]) / PX, (259 + (j / NV) * RAG[1]) / PX);
  for (const side of [0, 1]) for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = side * n + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(...(side ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function hang(g, curl, lift, t) {
  const p = g.attributes.position, n = (NU + 1) * (NV + 1), ds = RAG_L / NV; let y = 0, z = 0, a = lift;
  for (let j = 0; j <= NV; j++) {
    const v = j / NV, cup = curl * 2.1 * step(0.1, 0.7, v) + 0.35;
    for (let i = 0; i <= NU; i++) {
      const u = (i / NU - 0.5) * RAG_W, th = (u / RAG_W) * cup * 1.5, r = RAG_W / (cup * 1.5), x = Math.sin(th) * r, out = (1 - Math.cos(th)) * r + 0.006 * Math.sin(v * 9 + i * 1.3 + t * 1.7) * v;
      // (It closes toward whoever stands before it.)
      const X = x, Y = y + out * Math.sin(a), Z = z + out * Math.cos(a), k = j * (NU + 1) + i;
      p.setXYZ(k, X, Y, Z); p.setXYZ(n + k, X, Y - 0.0015 * Math.sin(a), Z - 0.0015 * Math.cos(a));
    }
    a += (ds * (16 * curl * step(0.15, 0.8, v) + 1.6 * lift * (1 - 2 * v)) + 0.05 * Math.sin(t * 2.3 - v * 4) * lift * 0.5);
    y -= Math.cos(a) * ds; z += Math.sin(a) * ds;
  }
  p.needsUpdate = true; g.computeVertexNormals();
}

const EVERY = 13, SHUT = 2.6;      // on the board: how often it curls, how long it takes
export const skyTorn = {
  full: true,
  clears: () => [[0.6, -0.4, 1.0], [-0.5, 0.3, 0.8], [0.3, 0.9, 0.6], [-1, -0.4, 0.5]],
  paint() {},
  prop(k, P, c) {
    const baked = k.bake('skyTorn', () => bakeRelief({ w: W, d: D, sample: litter, surface: dusty })), sheet = k.bake('skyTorn-sheet', bakeSheet), floor = k.ground(reliefMaterial(baked, { shine: 0.1, lift: 0.3 }));
    k.lay(P, reliefGeometry(baked, { nx: 13, nz: 11, sample: (x, z) => ({ ...litter(x, z), h: 0.004 }), alpha: (x, z) => litter(x, z).a }), floor).receiveShadow = true;
    // (What lights it: the moon on all of it, and somebody's light.)
    const own = (o = {}) => k.ground(new THREE.MeshLambertMaterial({ map: sheet.map, emissiveMap: sheet.map, emissive: '#6a7288', ...o }));
    const wood = k.lay(P, wreck(), own({ vertexColors: true })); wood.receiveShadow = wood.castShadow = true; wood.renderOrder = 0;
    // (How far the floor lifts it, once it is laid there: the rest goes up with it.)
    const y0 = wood.geometry.attributes.position.getY(0), lifted = () => wood.geometry.attributes.position.getY(0) - y0;
    const scrap = k.add(P, scrapGeometry(), own({ alphaTest: 0.5 }), NAIL[0] - 0.03, NAIL[1] - 0.01, NAIL[2] + 0.05); scrap.rotation.y = -0.35; scrap.frustumCulled = false;
    const moon = k.lay(P, moonlight(), k.ground(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -14 }))); moon.renderOrder = 4; moon.receiveShadow = false;
    // Dust, coming down through it.
    const N = 26, fleck = k.add(P, new THREE.BufferGeometry(), k.ground(new THREE.MeshBasicMaterial({ color: '#b9c8e6', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }))); fleck.castShadow = false; fleck.frustumCulled = false;
    fleck.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 9), 3));
    const fall = (t) => {
      const p = fleck.geometry.attributes.position;
      for (let i = 0; i < N; i++) {
        const u = (t * (0.07 + 0.06 * rnd(i, 1)) + rnd(i, 2)) % 1, a = rnd(i, 3) * TAU, r = Math.sqrt(rnd(i, 4)) * 0.85, s = (0.003 + 0.005 * rnd(i, 5)) * Math.min(1, u * 8), y = TOP * (1 - u), x = Math.cos(a) * r + 0.06 * Math.sin(t + i) - 0.04 * y, z = Math.sin(a) * r * 0.8 + 0.05 * Math.cos(t * 0.8 + i), w = t * 2 + i;
        p.setXYZ(i * 3, x + s * Math.cos(w), y + s * Math.sin(w), z); p.setXYZ(i * 3 + 1, x - s * Math.cos(w), y, z + s); p.setXYZ(i * 3 + 2, x, y - s, z - s * Math.sin(w));
      }
      p.needsUpdate = true;
    };
    const g = floor.userData.beat, warm = new THREE.Color(), cold = new THREE.Color('#6a7288'), glowOn = (mat, a) => mat.emissive.copy(cold).lerp(warm.set('#d8c7a4'), clamp01(a));
    // (For whoever finds it: along is ahead of them, right to their right. They stop before the nail.)
    const tip = [NAIL[0] - 0.03, NAIL[1] - 0.24, NAIL[2] + 0.07];
    const show = c.show = { beat: null, frame: 'trail', way: Math.PI / 2, prints: [[-tip[2], tip[0]]], zoom: 0, curl: 0, pull: 0, mid: 0,
      tip: [-tip[2], tip[0], tip[1]], slab: [[-on(0.5, 0, 0.3)[2], on(0.5, 0, 0.3)[0], on(0.5, 0, 0.3)[1]], [-on(-0.4, 0, -0.1)[2], on(-0.4, 0, -0.1)[0], on(-0.4, 0, -0.1)[1]]],
      hole: [0, 0], up: 0, close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, y, a) { g.uTorch.value.set(right, -along, a * (y < 0.3 ? 1 : 0.35)); g.uLamp.value.set(0, 0.6, 0.8); glowOn(wood.material, a * 0.5); glowOn(scrap.material, a * 0.9); skyGlow(a * step(1.6, 2.6, y)); } };
    return (t) => {
      fleck.position.y = lifted(); scrap.position.y = NAIL[1] - 0.01 + fleck.position.y;
      fall(t);
      if (show.beat !== null) { hang(scrap.geometry, show.curl, 0.22 + 0.1 * Math.sin(t * 2.1) + 0.9 * show.pull, t); return; }
      g.uTorch.value.set(-0.1, 0.1, 0.14); g.uLamp.value.set(0.1, 0.3, 0.95);
      const u = t % EVERY, c = step(EVERY - SHUT - 2.4, EVERY - 2.4, u) * (1 - step(EVERY - 1.6, EVERY - 0.1, u));
      hang(scrap.geometry, c, (0.3 + 0.22 * Math.sin(t * 1.3) * Math.sin(t * 0.47 + 1)) * (1 - 0.6 * c), t);
    };
  },
};

// --- the hole overhead, in a scene ---------------------------------------------------------------------------------------
let mats = null;
function clouds() {
  const N = 192, data = new Uint8Array(N * N * 4), NIGHT = lin('#0b111c'), EDGE = lin('#33456a'), LIT = lin('#8fa6d0'), MOON = lin('#e6edff');
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N, c = fbm(x * 5 + 3, y * 6.5 + 8, 4), d = Math.hypot(x - 0.56, y - 0.43), near = Math.exp(-d * d * 26), q = lerp3(lerp3(NIGHT, EDGE, step(0.38, 0.72, c) + 0.5 * near), LIT, near * (0.35 + 0.9 * step(0.35, 0.65, c)));
    data.set([...lerp3(q, MOON, step(0.052, 0.044, d) * (1 - 0.75 * step(0.5, 0.66, c))).map(srgb), 255], (j * N + i) * 4);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const DIM = 0.5;
function skyGlow(a) { mats?.wood.color.setScalar(DIM + 1.3 * clamp01(a)); }
// The plaster round it, for the ceiling to be cut by: [x, z], metres from the middle of its space.
export const tornEdge = () => HOLE;
// What is seen up through it: the plaster's broken lip, laths, joists snapped and bent up and out, the roof boards past them, and
// the night. Two meshes, in metres about the hole, y up from the ceiling. `flat` readies a material for the scene.
export function tornCeiling(flat) {
  if (!mats) {
    const sheet = bakeSheet(); for (const _ of sheet.work);      // eslint-disable-line no-unused-vars
    mats = { wood: flat(new THREE.MeshBasicMaterial({ map: sheet.map, vertexColors: true, side: THREE.DoubleSide, fog: false })), sky: flat(new THREE.MeshBasicMaterial({ map: clouds(), fog: false })) };
  }
  const b = builder(), n = HOLE.length, lips = [];
  // The lip: plaster 3 cm thick, pale where it broke; and the dark between it and the roof.
  const ring = (row, y0, y1, s0, s1, shade) => { const pos = [], uv = [], col = []; for (let i = 0; i < n; i++) { const a = HOLE[i], c = HOLE[(i + 1) % n], q = [[a, y0, s0], [c, y0, s0], [c, y1, s1], [a, y0, s0], [c, y1, s1], [a, y1, s1]]; q.forEach(([p, y, s], k) => { pos.push(p[0] * s, y, p[1] * s); uv.push(i * 0.07 + (k % 2) * 0.05, (row * 64 + (y === y0 ? 10 : 54)) / PX); col.push(shade, shade, shade); }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); lips.push(g); };
  ring(ROWS.plaster, 0, 0.035, 1, 1.03, 1.5); ring(ROWS.wood, 0.03, 0.03, 1.03, 2.2, 0.25);
  const reach = (z, s) => { let x = 0; for (let i = 0; i < n; i++) { const [a, c] = HOLE[i], [d, e] = HOLE[(i + 1) % n]; if ((c - z) * (e - z) <= 0 && c !== e) { const q = a + ((z - c) / (e - c)) * (d - a); if (Math.sign(q) === s && Math.abs(q) > Math.abs(x)) x = q; } } return x; };
  for (let k = 0; k < 15; k++) for (const s of [-1, 1]) {      // laths, broken off short, some hanging
    const z = -0.82 + k * 0.118, x = reach(z, s); if (!x) continue;
    const l = 0.08 + 0.34 * rnd(k, s + 3) ** 2, droop = rnd(k, s + 8) > 0.72 ? 0.5 : 0.06 * (rnd(k, s + 5) - 0.3);
    b.at([x + s * 0.25, 0.045, z, 0, s > 0 ? Math.PI : 0, -droop]).wood(-0.2, 0.25 + l, 0.01, 0.036, { snap: [0, 1], long: 0.12, teeth: 1, shade: 0.95 });
  }
  for (const [x, cut, up] of [[-0.52, 0.12, 0.5], [0.06, -0.3, 0.75], [0.62, 0.2, 0.42]]) for (const s of [-1, 1]) {      // joists, wrenched upward from where they break
    const l = s > 0 ? 1.5 - cut : 1.5 + cut, lift = up * (s > 0 ? 1 : 0.55), out = (l - 0.62) * 1;
    b.at([x, 0.14, s * 1.5, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0]).wood(0, 0.62, 0.17, 0.06, { shade: 0.8 });
    b.at([x, 0.14 + Math.sin(lift) * out * 0.5, s * (1.5 - 0.6 - Math.cos(lift) * out * 0.5), 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, lift]).wood(-out / 2, out / 2, 0.17, 0.06, { snap: [0, 1], long: 0.4, teeth: 2, shade: 0.95 });
  }
  for (let k = 0; k < 17; k++) for (const s of [-1, 1]) {      // the roof's own boards, split, their ends turned up and out
    const z = -1.9 + k * 0.235, e = reach(Math.max(-0.8, Math.min(0.8, z * 0.86)), s), open = Math.abs(z) < 1.02 ? Math.abs(e) * (0.86 + 0.34 * rnd(k, s + 12)) : -0.05, bend = Math.abs(z) < 1.02 ? 0.25 + 0.5 * rnd(k, s + 15) : 0;
    b.at([s * (open + 1.5), 0.6, z, 0, s > 0 ? Math.PI : 0, 0]).wood(-1.5, 1.2, 0.03, 0.232, { shade: 0.42, teeth: 1 });
    if (bend) b.at([s * (open + 0.16), 0.6 + Math.sin(bend) * 0.16, z, 0, s > 0 ? Math.PI : 0, bend]).wood(-0.17, 0.17, 0.03, 0.225, { snap: [0, 1], long: 0.2, teeth: 2, shade: 0.75 });
  }
  const sky = new THREE.PlaneGeometry(5, 5).rotateX(Math.PI / 2).translate(0, 1.5, 0);
  skyGlow(0);
  return [new THREE.Mesh(mergeGeometries([b.done(), ...lips]), mats.wood), new THREE.Mesh(sky, mats.sky)];
}
