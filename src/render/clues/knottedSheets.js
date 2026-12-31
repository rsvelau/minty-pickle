// TB Knotted Bedsheets (redesigned 2026-12-31). A mattress dragged out onto the floor, cold coffee round its head. The sheets have been
// braided, tight and even as a horse's mane, from its corners to a knot over the sleeper's chest, and on to four cuffs, for wrists and
// ankles, drawn shut to nothing. Under the knot the mattress is crushed in to its springs. Nobody is in it.
// Beat: all the braids draw tight at once, and the mattress folds up a little round the hollow; and slowly they give again.
//
// How it got there: somebody afraid of their own bed slept anywhere else, and as little as they could; it found them there too. So it can
// lie in any room. No blood, no body; nothing sits on it or walks. True of every holder: all of them come by night to a sleeper, weigh
// on them and drain them; none is named (no hair, no hoof, no grave cloth).
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, HALF = [0.94, 0.46], TOP = 0.19, CHEST = [-0.28, 0];
const seg = (u, v, a, b, c, d) => { const x = c - a, y = d - b, t = clamp01(((u - a) * x + (v - b) * y) / (x * x + y * y)); return Math.hypot(u - a - x * t, v - b - y * t); };

// --- the mattress: x along it from its head, z toward the room -----------------------------------------------------------------------
const rim = (x, z) => { const a = Math.abs(x) - HALF[0] + 0.07, b = Math.abs(z) - HALF[1] + 0.07; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.07; };      // metres out of its edge
const crushed = (x, z) => Math.hypot((x - CHEST[0]) / 0.35, (z - CHEST[1]) / 0.3) + 0.3 * (fbm(x * 5 + 3, z * 5, 2) - 0.5);
function bed(x, z) {      // the big shapes
  const out = rim(x, z), q = crushed(x, z);
  const sag = 0.03 * Math.exp(-((x / 0.7) ** 2) - ((z / 0.3) ** 2)), in_ = 0.145 * (1 - step(0.4, 1.12, q)), lip = 0.016 * Math.exp(-(((q - 1.22) / 0.16) ** 2));
  return Math.max(0, (TOP - sag - in_ + lip + 0.012 * (fbm(x * 3, z * 3 + 5, 2) - 0.5)) * (1 - step(-0.035, 0.04, out)));
}
// Where the sleeper lay: how far (in body-widths) a spot is from them.
const lain = (x, z) => Math.min(Math.hypot((x + 0.72) / 0.1, z / 0.085), seg(x, z, -0.5, 0, 0.0, 0) / 0.16, seg(x, z, -0.48, 0.16, 0.05, 0.27) / 0.055, seg(x, z, -0.48, -0.16, 0.05, -0.27) / 0.055, seg(x, z, 0, 0.07, 0.75, 0.13) / 0.075, seg(x, z, 0, -0.07, 0.75, -0.13) / 0.075);
function sculpt(x, z) {
  const out = rim(x, z), q = crushed(x, z), a = Math.atan2((z - CHEST[1]) / 0.3, (x - CHEST[0]) / 0.35);
  // Buttons in rows; the ticking puckered round each, and into the hollow; piping along the edge; the springs up through where it is thin.
  const bx = ((x + 10.0) / 0.24) % 1 - 0.5, bz = ((z + 10.02) / 0.23) % 1 - 0.5, b = Math.hypot(bx, bz) * 0.24, button = q > 1.1 && out < -0.07 ? 1 : 0;
  const pull = 0.006 * Math.sin(a * 17 + 4 * fbm(x * 6, z * 6, 2)) * step(0.45, 0.9, q) * (1 - step(1.1, 1.75, q));
  const sx = ((x + 10.03) / 0.115) % 1 - 0.5, sz = ((z + 10.05) / 0.115) % 1 - 0.5, ring = Math.abs(Math.hypot(sx, sz) - 0.33), coil = (1 - step(0.04, 0.12, ring)) * (1 - step(0.72, 0.95, q));
  const torn = 1 - step(0.58, 0.68, q + 0.7 * (fbm(x * 14, z * 14 + 7, 3) - 0.5));
  return { h: bed(x, z) - button * (0.02 * Math.exp(-((b / 0.022) ** 2)) + 0.012 * Math.exp(-((b / 0.06) ** 2))) + pull + 0.007 * coil + 0.006 * Math.exp(-(((out + 0.03) / 0.009) ** 2)) + 0.004 * (fbm(x * 16, z * 16, 3) - 0.5) - 0.012 * torn * (1 - coil), out, q, b: button ? b : 9, coil, torn, a: 1 - step(0.042, 0.046, out) };
}
const TICK = lin('#7b725d'), STRIPE = lin('#3b424d'), THIN = lin('#5d5049'), SWEAT = lin('#5f4a25'), TIDE = lin('#4e3a1c'), DARK = lin('#1a1411'), MOULD = lin('#3c4236'), RUST = lin('#5e3218'), IRON = lin('#77706a'), WAD = lin('#6b5c46');
const blend = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
function surface(x, z, s, dent) {
  const f = ((z + 5) / 0.052) % 1, thin = ((z + 5.02) / 0.052) % 1, cloud = fbm(x * 5 + 8, z * 5, 4), weave = 0.88 + 0.24 * noise(x * 210, z * 210);
  let c = blend(TICK, STRIPE, f > 0.3 && f < 0.56 ? 0.85 : 0); if (thin > 0.05 && thin < 0.1) c = blend(c, THIN, 0.8);
  // Night after night of sweat, in the shape of them; its tide lines.
  const l = lain(x, z) + 1.5 * (fbm(x * 4.5, z * 4.5 + 30, 4) - 0.5) + 0.5 * (noise(x * 19, z * 19) - 0.5), old = fbm(x * 3 + 60, z * 3, 3);
  c = blend(c, SWEAT, (1 - step(0.5, 2.3, l)) * (0.6 + 0.5 * cloud)); c = blend(c, TIDE, 0.55 * (1 - step(0.02, 0.22, Math.abs(l - 1.5))) * step(0.35, 0.6, old) + 0.4 * (1 - step(0, 0.16, Math.abs(l - 2.3))) * step(0.5, 0.65, old) + 0.35 * (1 - step(0.2, 1, l)));
  c = blend(c, MOULD, 0.75 * step(0.52, 0.75, cloud)); c = blend(c, DARK, 0.5 * step(0.62, 0.8, noise(x * 34, z * 34)) * step(0.5, 0.7, cloud)); c = blend(c, TIDE, 0.6 * step(-0.05, 0.02, s.out) * (0.4 + cloud));
  c = blend(c, blend(WAD, DARK, 0.75 * noise(x * 40, z * 40)), s.torn); c = blend(c, blend(IRON, RUST, 0.4 + 0.6 * noise(x * 50, z * 50)), s.coil * s.torn); c = blend(c, TIDE, 0.5 * s.coil * (1 - s.torn));
  if (s.b < 0.013) c = DARK;
  const shade = (1 - 0.6 * step(0, 0.03, dent)) * (1 - 0.72 * (1 - step(0.35, 1.1, s.q))) * weave;
  return { c: c.map((v) => v * shade), wet: 0.04 + 0.4 * s.coil * s.torn, a: s.a };
}
const XS = [-0.985, -0.955, -0.92, -0.82, -0.7, -0.59, -0.5, -0.43, -0.36, -0.28, -0.2, -0.13, -0.05, 0.06, 0.2, 0.4, 0.62, 0.82, 0.92, 0.955, 0.985], ZS = [-0.505, -0.475, -0.44, -0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33, 0.44, 0.475, 0.505];
// How it folds as the braids draw in: the edges come up round the hollow.
const fold = (x, z) => 0.1 * step(0.35, 1.0, Math.hypot((x - CHEST[0]) / 1.15, z / 0.62)) * (1 - step(-0.02, 0.04, rim(x, z)));

// --- the sheets: a strip of braid, wrapped round ropes; and plain colours --------------------------------------------------------------
const PX = 256, BRAID = 160, SLIP = 200, PLAIN = ['#6f6753', '#8f846c', '#1c120b', '#4a4438'], PLAIT = 0.15;      // (the braid repeats every PLAIT metres)
function bakeBraid() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat), plain = PLAIN.map(lin);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const LINEN = lin('#a09479'), GREY = lin('#6a624f'), SOUR = lin('#6f5629'), DEEP = lin('#1e1812');
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, u = i / PX, v = j / BRAID; let c;
        if (j < BRAID) {
          // Two faces round it; on each the strands come down from both sides and go under in the middle, one after the other.
          const w = (v * 2) % 1 - 0.5, side = w < 0 ? 0 : 1, p = u * 3 + Math.abs(w) * 1.7 + side * 0.5, n = Math.floor(p), k = p - n, round = Math.sin(Math.PI * k) ** 0.6;
          const id = ((n % 3) + 3) % 3, thread = noise(k * 26 + id * 9, (u * 3 - Math.abs(w) * 0.6) * 5 + side * 40), edge = 1 - 0.55 * (1 - step(0, 0.07, Math.abs(w)));
          c = blend(LINEN, GREY, 0.15 + 0.35 * (id === 1 ? 1 : 0) + 0.5 * step(0.5, 0.8, noise(i / 21, j / 17 + 60))); c = blend(c, SOUR, 0.55 * step(0.55, 0.8, noise(i / 32 % 8 + 20, j / 23)));
          c = blend(DEEP, c, round * edge * (0.62 + 0.55 * thread));
        } else if (j >= SLIP) {      // the pillow: sweated through, over and over; a dark hollow where a head was
          const w = (j - SLIP) / (PX - SLIP), n = fbm(i / 28, w * 5 + 70, 4), d = Math.hypot((u - 0.5) / 0.3, (w - 0.5) / 0.36) + 0.9 * (fbm(i / 36 + 9, w * 4, 3) - 0.5);
          c = blend(LINEN, GREY, 0.2 + 0.7 * step(0.4, 0.7, n)); c = blend(c, SOUR, 0.8 * (1 - step(0.8, 1.7, d))); c = blend(c, DEEP, 0.55 * (1 - step(0.02, 0.2, Math.abs(d - 1.3))) * step(0.35, 0.6, n) + 0.5 * (1 - step(0.1, 0.75, d)));
          c = c.map((x) => x * (0.72 + 0.5 * noise(i / 5 + w * 9, w * 14)) * (1 - 0.5 * step(0.9, 1, Math.max(Math.abs(u - 0.5), Math.abs(w - 0.5)) * 2)));
        } else c = plain[Math.min(PLAIN.length - 1, i >> 6)].map((x) => x * (0.8 + 0.4 * noise(i * 0.7, j * 0.7)));
        for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055);
        data[o + 3] = 255;
      }
      if (j % 8 === 7) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// The ropes: [the way each goes, x and z], how thick, how it starts (a corner of the sheet, gathered); `tie`: the cuff at its end.
const KNOT = [CHEST[0] + 0.02, 0.0], FORK = [0.42, 0.0];
const CUFFS = [[0.09, 0.32, 0.3], [0.09, -0.27, -0.3], [0.75, 0.15, 0.15], [0.75, -0.15, -0.15]];      // [x, z, how it is turned]
const ROPES = [
  { way: [[-0.965, -0.33], [-0.86, -0.3], [-0.55, -0.16], KNOT, CUFFS[0]], n: 17, r: 0.034, flare: 1, tie: 0 }, { way: [[-0.965, 0.33], [-0.86, 0.3], [-0.55, 0.13], KNOT, CUFFS[1]], n: 17, r: 0.034, flare: 1, tie: 1 },
  { way: [KNOT, [0.08, 0.03], FORK, CUFFS[2]], n: 13, r: 0.036, tie: 2 }, { way: [FORK, CUFFS[3]], n: 5, r: 0.03, tie: 3 },
  { way: [KNOT, [-0.2, 0.22], [-0.24, 0.42], [-0.22, 0.5], [-0.13, 0.62], [0.0, 0.68]], n: 11, r: 0.03, tail: 1 },
];
const SIDES = 5, up = new THREE.Vector3(), way = new THREE.Vector3(), a_ = new THREE.Vector3(), b_ = new THREE.Vector3();
function linen() {
  const pos = [], uv = [], ix = [];
  const tube = (n, plain) => { const at = pos.length / 3; for (let i = 0; i <= n; i++) for (let s = 0; s <= SIDES; s++) { pos.push(0, 0, 0); uv.push(0, plain ?? (s / SIDES * (BRAID - 2) + 1) / PX); if (i < n && s < SIDES) { const k = at + i * (SIDES + 1) + s; ix.push(k, k + SIDES + 1, k + 1, k + 1, k + SIDES + 1, k + SIDES + 2); } } return at; };
  const ropes = ROPES.map((q, j) => {
    // Even steps along its way.
    const P = q.way.map((p) => new THREE.Vector3(p[0], 0, p[1])), c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), pts = c.getSpacedPoints(q.n);
    return { ...q, j, pts, long: c.getLength(), at: tube(q.n), p: pts.map(() => new THREE.Vector3()) };
  });
  const cuffs = CUFFS.map(() => tube(9)), wraps = [0, 1, 2].map(() => tube(8));
  // What doesn't move: the pillow, half off; three mugs, and what is left in them.
  const swatch = (i) => [(i * 64 + 32) / PX, (BRAID + 20) / PX], M = new THREE.Matrix4(), v = new THREE.Vector3();
  const tri = (list, sw) => { const t = swatch(sw), k = pos.length / 3; for (const p of list) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(...t); } for (let i = 1; i < list.length - 1; i++) ix.push(k, k + i, k + i + 1); };
  M.makeRotationFromEuler(new THREE.Euler(-0.16, 0.35, 0.05)).setPosition(-0.83, TOP - 0.02, -0.12);
  const W = (i, n) => (i === 0 || i === n ? 0 : 1), pil = (i, j) => [(i / 4 - 0.5) * 0.3 * (1 + 0.12 * W(j, 5)), W(i, 4) * W(j, 5) * (0.15 - 0.085 * (i === 2 && j > 1 && j < 4 ? 1 : 0) - 0.03 * ((i + j) % 2)), (j / 5 - 0.5) * 0.52 * (1 + 0.06 * W(i, 4))];
  const p0 = pos.length / 3; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 5; j++) { v.set(...pil(i, j)).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(0.02 + 0.96 * j / 5, (SLIP + 3 + (PX - SLIP - 5) * i / 4) / PX); if (i < 4 && j < 5) { const q = p0 + i * 6 + j; ix.push(q, q + 1, q + 7, q, q + 7, q + 6); } }
  for (const [x, z, tip, sw] of [[-0.78, 0.66, 0, 1], [-0.95, 0.72, 0, 3], [-0.6, 0.78, 1.45, 1]]) {
    M.makeRotationFromEuler(new THREE.Euler(0, x * 9, tip)).setPosition(x, tip ? 0.055 : 0.016, z);
    const N = 7, at = (i, r, y) => [Math.cos(i / N * TAU) * r, y, Math.sin(i / N * TAU) * r];
    for (let i = 0; i < N; i++) { tri([at(i + 1, 0.04, 0), at(i, 0.04, 0), at(i, 0.045, 0.1), at(i + 1, 0.045, 0.1)], sw); }
    tri(Array.from({ length: N }, (_, i) => at(N - i, 0.041, tip ? 0.02 : 0.065)), 2);
    tri([[0.044, 0.085, 0.008], [0.075, 0.07, 0.008], [0.075, 0.03, -0.008], [0.044, 0.018, -0.008]], sw);
  }
  const P = new Float32Array(pos), U = new Float32Array(uv), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  // One ring of a rope: at p, going along `d`, r thick, `wide` as much flatter; `s` metres along.
  const ringAt = (k, p, d, r, wide, s, turn = 0) => {
    a_.crossVectors(up.set(0, 1, 0), d); if (a_.lengthSq() < 1e-6) a_.set(1, 0, 0); a_.normalize(); b_.crossVectors(d, a_).normalize();
    for (let q = 0; q <= SIDES; q++) { const w = q / SIDES * TAU + turn, c = Math.cos(w) * r * wide, e = Math.sin(w) * r / Math.sqrt(wide), o = (k + q) * 3; P[o] = p.x + a_.x * c + b_.x * e; P[o + 1] = p.y + a_.y * c + b_.y * e; P[o + 2] = p.z + a_.z * c + b_.z * e; U[(k + q) * 2] = s / PLAIT; }
  };
  const loop = (k, n, cx, cy, cz, R, r, frame) => { for (let i = 0; i <= n; i++) { const w = i / n * TAU, p = frame(Math.cos(w) * R, Math.sin(w) * R), q = frame(-Math.sin(w), Math.cos(w)), z = frame(0, 0); way.set(q[0] - z[0], q[1] - z[1], q[2] - z[2]).normalize(); up.set(cx + p[0], cy + p[1], cz + p[2]); const at = up.clone(); ringAt(k + i * (SIDES + 1), at, way, r, 1, w * R * 1.5); } };
  const over = (x, z, tight) => bed(x, z) + tight * fold(x, z);
  // `tight` 0..1; `held` 0..1: the first cuff is round a wrist, at `hand` [x, y, z].
  return { g, set({ tight, held, hand }) {
    const ends = CUFFS.map(([x, z], i) => { const y = over(x, z, tight) + 0.042 - 0.012 * tight, h = i ? 0 : held; return [mix(x - 0.03 * tight, hand[0], h), mix(y, hand[1], h), mix(z * (1 - 0.1 * tight), hand[2], h)]; });
    for (const q of ropes) {
      const n = q.n, last = q.tie === undefined ? null : ends[q.tie];
      q.pts.forEach((p, i) => {
        const t = i / n, near = q.tie === undefined ? 0 : step(q.tie < 2 ? 0.68 : q.tie === 2 ? 0.62 : 0, 1, t), loose = Math.sin(Math.PI * t) * (1 - tight), wave = 0.028 * Math.sin(t * 13 + q.j * 2.1) * loose;
        const e = q.pts[n], x = p.x + wave + (last ? (last[0] - e.x) * near : 0), z = p.z + wave * 0.9 + (last ? (last[2] - e.z) * near : 0), r = q.r * (1 - 0.12 * tight);
        const lies = q.tail && t > 0.42 ? Math.max(over(x, z, tight), 0) + r * 0.7 : over(x, z, tight) + r * 0.75;
        q.p[i].set(x, last ? Math.max(lies, mix(lies, last[1], held * near * (q.tie === 0 ? 1 : 0))) : lies, z);
      });
      // Drawn tight they leave the hollow, and lie in straight lines.
      const k0 = q.p.length - 1; if (!q.tail) for (let i = 1; i < k0; i++) { const h = q.flare && i > 3 ? 1 : q.flare ? 0 : 1; q.p[i].y += tight * h * Math.max(0, 0.13 - (q.p[i].y - q.r)) * 0.75; }
      q.p.forEach((p, i) => { way.subVectors(q.p[Math.min(n, i + 1)], q.p[Math.max(0, i - 1)]).normalize(); const f = q.flare ? 1 - step(0, 0.2, i / n) : q.tail ? step(0.8, 1, i / n) : 0; ringAt(q.at + i * (SIDES + 1), p, way, q.r * (1 - 0.12 * tight) * (1 + 0.5 * f), 1 + 1.6 * f, i / n * q.long, 0.3 * q.j); });
    }
    cuffs.forEach((k, i) => {
      const [x, y, z] = ends[i], h = i ? 0 : held, turn = CUFFS[i][2] + h * 1.25, c = Math.cos(turn), s = Math.sin(turn), R = (i < 2 ? 0.05 : 0.055) * (1 - 0.18 * tight * (1 - h)) * (1 + 0.1 * h);
      loop(k, 9, x, y, z, R, 0.021, (u, w) => [-s * u, w, c * u]);
    });
    const ky = over(KNOT[0], 0, tight) + 0.06 + 0.075 * tight, tr = 0.9 - 0.12 * tight;
    wraps.forEach((k, i) => { const w = i * 1.05 + 0.4 + tight * 0.5, c = Math.cos(w), s = Math.sin(w), l = [0.25, 1.1, -0.9][i], cl = Math.cos(l), sl = Math.sin(l); loop(k, 8, KNOT[0], ky, KNOT[1], 0.052 * tr, 0.042 * tr, (u, v) => [c * u - s * v * cl, v * sl + (i - 1) * 0.008, s * u + c * v * cl]); });
    g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; g.computeVertexNormals();
  } };
}

export const knottedSheets = {
  lean: 'wall',
  // (The furniture along that wall makes way, and what would stand between them and it.)
  clears: (c) => [-1.0, -0.35, 0.35, 1.0].flatMap((x) => [[x, c.edge ? 0.75 : 0, 0.75], [x, c.edge ? 1.65 : 0.9, 0.6]]),
  paint(g, r, c) {
    const z = c?.edge ? -100 : 0;
    const s = g.createRadialGradient(128, 128, 14, 128, 128, 58); s.addColorStop(0, 'rgba(6,5,6,0.7)'); s.addColorStop(0.65, 'rgba(6,5,6,0.45)'); s.addColorStop(1, 'rgba(6,5,6,0)');
    g.save(); g.translate(0, z); g.fillStyle = s; g.fillRect(64, 64, 128, 128); g.restore();
  },
  prop(k, P, c) {
    const wall = !!c.edge, Z = wall ? 0.18 + 0.1 + HALF[1] : 0, K = wall ? 1 : 0.8, G = k.group(P, 0, 0, Z);
    const baked = k.bake('knottedSheets', () => bakeRelief({ w: 2.0, d: 1.04, sample: sculpt, surface })), mat = reliefMaterial(baked, { shine: 0.2, lift: 0.26 }), u = mat.userData.beat, uTight = { value: 0 };
    mat.depthWrite = true;
    const was = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => { was(sh); sh.uniforms.uTight = uTight; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFold; uniform float uTight;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += aFold * uTight;'); };
    mat.customProgramCacheKey = () => 'clue-relief-fold';
    const geo = reliefGeometry(baked, { xs: XS, zs: ZS, sample: (x, z) => ({ h: bed(x, z) }), alpha: (x, z) => (rim(x, z) < 0.046 ? 1 : 0) }), at = geo.attributes.position;
    geo.setAttribute('aFold', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => fold(at.getX(i), at.getZ(i))), 1));
    k.lay(G, geo, k.ground(mat));
    const braid = k.bake('knottedSheets-braid', bakeBraid), sheet = linen(), uTorch = { value: new THREE.Vector3() };
    const cloth = k.texMat(braid.map, { transparent: false, emissive: '#ffffff', emissiveMap: braid.map, emissiveIntensity: 0.13,
      onBeforeCompile(sh) {
        sh.uniforms.uTorch = uTorch;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position.xz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn; uniform vec3 uTorch;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 far = vOn - uTorch.xy; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.9, 0.72) * uTorch.z * 0.9 * exp(-dot(far, far) * 2.6);');
      }, customProgramCacheKey: () => 'clue-braid' });
    k.add(G, sheet.g, cloth).castShadow = true;
    // (For whoever finds it, in their own metres: x along the wall, z out from it.)
    const spot = (x, y, z) => [x * K, y * K, (z + Z) * K];
    const show = c.show = { beat: null, frame: 'wall', stands: true, hand: [CUFFS[0][0] * K, 0.24 * K], out: (Z + HALF[1]) * K, K, Z, tight: 0, held: 0, at: [CUFFS[0][0], 0.25, CUFFS[0][1]], chest: spot(CHEST[0], 0.12, 0), feet: spot(0.8, 0.2, 0), cuff: spot(CUFFS[0][0], 0.22, CUFFS[0][1]),
      zoom: 0, close: { at: spot(-0.18, 0.12, 0.02), from: spot(-0.42, 1.35, 0.62) },
      light(x, z, a) { u.uTorch.value.set(x / K, z / K - Z, a); u.uLamp.value.set(0.45, 0.5, 0.74); uTorch.value.copy(u.uTorch.value); } };
    let before = '';
    return (t) => {
      const own = show.beat === null, s = t % 14; if (own) show.light(0, 0, 0);
      const now = own ? { tight: step(8, 9.4, s) * (1 - step(10.6, 13.6, s)), held: 0, hand: [0, 0, 0] } : { tight: show.tight, held: show.held, hand: show.at }, key = [now.tight, now.held, ...now.hand].map((x) => x.toFixed(3)).join();
      if (key === before) return;
      before = key; uTight.value = now.tight; sheet.set(now);
    };
  },
};
