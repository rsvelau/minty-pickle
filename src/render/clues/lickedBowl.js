// OF Offerings Licked Clean (redesigned 2026-12-30). A low stone where something was left for the dead or the spirits, black with
// years of soot, wax and dirt; and through the dirt, all round the bowl, broad pale strokes where a tongue has been, down
// to the bare stone. The bowl is spotless, its rim bitten away to the clay. A cup on its side, licked too; a spoon chewed to
// splinters; dead flowers; candles burnt down, one still alight.
// Beat: spit gathers on the bitten rim, draws out into a thread and lets go; the candle gutters low, and comes back.
//
// True of every holder (hungry ghosts, river and shrine spirits, the dead): no one people's shrine, no food left to name, no track.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, TOP = 340, TAU = Math.PI * 2;
const W = 1.7, D = W * TOP / PX, H = 0.3;              // the stone, metres
const BOWL = [0.02, H, 0.15], R = 0.3, CUP = [-0.52, 0.3], SPOON = [0.5, 0.3];
const PLAIN = { wax: '#b7a884', wick: '#0c0a09', stem: '#2e2a18', petal: '#4b2f2c', wood: '#6d5136', raw: '#a98d63' }, NAMES = Object.keys(PLAIN);

// The tongue's strokes over the stone: [x, z, way, length, bend].
const STROKES = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU + (noise(i * 3.3, 1) - 0.5) * 1.1, r = 0.17 + 0.16 * noise(i * 1.3, 9); return [BOWL[0] + Math.cos(a) * r * 1.15, BOWL[2] + Math.sin(a) * r, a + (noise(i * 1.7, 5) - 0.5) * 2.6, 0.14 + 0.34 * noise(i * 2.9, 7), (noise(i * 5.1, 3) - 0.5) * 3]; });
STROKES.push([CUP[0] - 0.12, CUP[1] - 0.16, 0.9, 0.3, 1.2], [CUP[0] + 0.1, CUP[1] - 0.2, 1.9, 0.26, -1], [0.42, -0.2, 0.2, 0.3, 1], [0.44, -0.12, 0.35, 0.28, 1]);
const PATHS = STROKES.map(([x, z, a, len, bend]) => { const p = []; for (let i = 0; i <= 8; i++) { p.push([x, z]); x += Math.cos(a) * len / 8; z += Math.sin(a) * len / 8; a += bend * len / 8; } return p; });
// How clean it has been licked here, 0..1, with the drag of the tongue in it.
function licked(x, z) {
  let best = 0;
  for (const p of PATHS) {
    if (Math.abs(x - p[4][0]) > 0.35 || Math.abs(z - p[4][1]) > 0.35) continue;
    let near = 9, at = 0, side = 0;
    for (let i = 0; i < 8; i++) {
      const [ax, az] = p[i], ux = p[i + 1][0] - ax, uz = p[i + 1][1] - az, l2 = ux * ux + uz * uz, t = clamp01(((x - ax) * ux + (z - az) * uz) / l2), dx = x - ax - ux * t, dz = z - az - uz * t, d = Math.hypot(dx, dz);
      if (d < near) { near = d; at = (i + t) / 8; side = (dx * uz - dz * ux) / Math.sqrt(l2); }
    }
    const w = (0.04 + 0.03 * noise(p[0][0] * 31, p[0][1] * 31)) * Math.sqrt(clamp01(at * 7)) * mix(1, 0.7, at), k = (1 - step(0.72, 1.05, near / Math.max(0.001, w) + (fbm(x * 26, z * 26, 2) - 0.5) * 0.7)) * (1 - 0.55 * step(0.55, 1, at));
    best = Math.max(best, k * (0.72 + 0.4 * (noise(side * 90 + p[0][0] * 50, at * 2.5) - 0.3)));
  }
  return best;
}

function bakeBowl() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const STONE = lin('#8b877b'), GRIME = lin('#1d1813'), SOOT = lin('#0d0b0a'), MOSS = lin('#3a4428'), WAX = lin('#a89a78'), GLAZE = lin('#bdb9a9'), TEA = lin('#a08a64'), CLAY = lin('#8a5a3c'), plain = NAMES.map((n) => lin(PLAIN[n]));
  const to = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const stone = (x, z) => {
    const g = fbm(x * 9, z * 9, 4), c = to(STONE, GRIME, 0.25 + 0.5 * g), crack = Math.abs(fbm(x * 2.3 + 4, z * 2.3 + 1, 3) - 0.5);
    return crack < 0.006 ? SOOT : c;
  };
  const top = (x, z) => {
    const lick = licked(x, z), g = fbm(x * 7 + 3, z * 7, 4), edge = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z));
    let dirty = to(GRIME, SOOT, step(0.35, 0.65, g));
    dirty = to(dirty, MOSS, step(0.52, 0.72, fbm(x * 4 + 20, z * 4, 3)) * step(0.35, 0.05, edge) * 0.8);
    dirty = to(dirty, stone(x, z), step(0.05, 0, edge + 0.03 * (g - 0.5)) * 0.6);
    // Wax run out over it round the candles.
    for (const [cx, cz] of CANDLES) dirty = to(dirty, WAX, 0.85 * (1 - step(0.8, 1, Math.hypot(x - cx, z - cz) / (0.075 + 0.05 * noise(Math.atan2(z - cz, x - cx) * 2.2 + cx * 9, 4)))));
    return to(dirty, stone(x, z).map((v) => Math.min(1, v * 1.5 + 0.03)), lick);
  };
  const glaze = (u, v) => {     // u round it, v from the foot to the rim
    const craze = Math.abs(fbm(u * 26, v * 9, 3) - 0.5) < 0.012 || Math.abs(fbm(u * 21 + 7, v * 8, 3) - 0.48) < 0.01;
    const c = to(GLAZE, TEA, craze ? 0.5 : 0.1 * fbm(u * 8, v * 4, 2));
    return to(c, CLAY, step(0.93, 0.965, v + 0.03 * (noise(u * 60, v * 20) - 0.5)));
  };
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4;
        const c = j < TOP ? top(((i + 0.5) / PX - 0.5) * W, ((j + 0.5) / TOP - 0.5) * D) : j >= PX - 12 ? plain[Math.min(NAMES.length - 1, i >> 4)] : i < PX / 2 ? stone(i / 90, j / 90) : glaze((i - PX / 2) / (PX / 2), (j - TOP) / (PX - 12 - TOP));
        for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055);
        data[o + 3] = 255;
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}
const CANDLES = [[0.62, -0.32], [-0.66, -0.3], [0.44, -0.42]], TALL = [0.17, 0.06, 0.035];      // the first is alight

function maker() {
  const pos = [], uv = [], ix = [];
  const vert = (p, t) => { pos.push(...p); uv.push(...t); return pos.length / 3 - 1; };
  const patch = (n) => [(NAMES.indexOf(n) * 16 + 8) / PX, (PX - 6) / PX];
  const quad = (a, b, c, d, t) => { const u = typeof t === 'string' ? [0, 0, 0, 0].map(() => patch(t)) : t, k = [a, b, c, d].map((p, i) => vert(p, u[i])); ix.push(k[0], k[1], k[2], k[0], k[2], k[3]); };
  return { quad, patch, vert, ix,
    // A round thing: profile [radius, y] turned about (x, z); uv from t(k, i) or a plain colour. `at` moves each point.
    turned(pts, n, colour, at = (p) => p, t = null) {
      const first = pos.length / 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j < pts.length; j++) { const a = i / n * TAU, [r, y] = pts[j]; vert(at([Math.sin(a) * r, y, Math.cos(a) * r], i, j), t ? t(i / n, j) : patch(colour)); }
      const m = pts.length;
      for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = first + i * m + j; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
    },
    geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; } };
}
const glazeAt = (u, v) => [0.5 + 0.004 + u * 0.492, (TOP + 3 + v * (PX - 12 - TOP - 6)) / PX];

function stoneAndRest() {
  const b = maker(), NX = 10, NZ = 6;
  // The stone: its top's edge worn and broken, its sides.
  const p = (i, j) => { const x = (i / NX - 0.5) * W, z = (j / NZ - 0.5) * D, rim = i === 0 || i === NX || j === 0 || j === NZ, chip = rim ? 0.05 * noise(i * 1.9 + 3, j * 2.3 + 1) : 0; return { q: [x * (1 - chip), H - (rim ? 0.012 + chip * 0.9 : 0.006 * noise(i * 2, j * 2)), z * (1 - chip)], t: [x / W + 0.5, (z / D + 0.5) * TOP / PX] }; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const c = [p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j)]; b.quad(...c.map((k) => k.q), c.map((k) => k.t)); }
  const around = [...Array.from({ length: NX }, (_, i) => [i, NZ]), ...Array.from({ length: NZ }, (_, j) => [NX, NZ - j]), ...Array.from({ length: NX }, (_, i) => [NX - i, 0]), ...Array.from({ length: NZ }, (_, j) => [0, j])];
  around.forEach(([i, j], n) => {
    const [i2, j2] = around[(n + 1) % around.length], a = p(i, j).q, c = p(i2, j2).q, low = (q) => [q[0] * 1.03, -0.05, q[2] * 1.03], u0 = 0.02 + (n % 16) * 0.028;
    b.quad(low(a), low(c), c, a, [[u0, 0.68], [u0 + 0.028, 0.68], [u0 + 0.028, 0.84], [u0, 0.84]]);
  });
  // Candles, slumped, their wax run down.
  CANDLES.forEach(([x, z], n) => { const h = TALL[n]; b.turned([[0.07, 0], [0.05, 0.014], [0.042, h * 0.6], [0.045, h], [0.034, h - 0.012], [0, h - 0.018]], 10, 'wax', (q, i) => [x + q[0] * (0.8 + 0.4 * noise(i % 10, n)) + q[1] * 0.15, H + q[1] * (0.85 + 0.3 * noise(i % 10 + 5, n)), z + q[2]]);
    const y = H + h - 0.02; b.quad([x + h * 0.13 - 0.005, y, z], [x + h * 0.13 + 0.005, y, z], [x + h * 0.13 + 0.012, y + 0.04, z], [x + h * 0.13 + 0.002, y + 0.04, z], 'wick'); });
  // The cup on its side.
  b.turned([[0, 0.004], [0.045, 0], [0.066, 0.06], [0.074, 0.13], [0.068, 0.13], [0.058, 0.06], [0, 0.02]], 14, null, ([x, y, z]) => { const a = 0.6; return [CUP[0] + (y - 0.06) * Math.cos(a) + z * Math.sin(a), H + 0.072 + x, CUP[1] + (y - 0.06) * Math.sin(a) - z * Math.cos(a)]; }, (u, j) => glazeAt(u, [0.1, 0.2, 0.6, 0.96, 0.96, 0.5, 0.1][j]));
  // The spoon: its bowl chewed off to splinters.
  const [sx, sz] = SPOON, way = [Math.cos(2.5), Math.sin(2.5)], along = (l, s, y) => [sx - way[0] * l - way[1] * s, H + y, sz - way[1] * l + way[0] * s];
  b.quad(along(0, -0.012, 0.012), along(0, 0.012, 0.012), along(0.3, 0.017, 0.016), along(0.3, -0.017, 0.016), 'wood');
  b.quad(along(0, 0.012, 0), along(0, 0.012, 0.012), along(0.3, 0.017, 0.016), along(0.3, 0.017, 0), 'wood'); b.quad(along(0, -0.012, 0.012), along(0, -0.012, 0), along(0.3, -0.017, 0), along(0.3, -0.017, 0.016), 'wood');
  for (const [s, l] of [[-0.014, 0.05], [-0.004, 0.09], [0.007, 0.04], [0.014, 0.075]]) b.quad(along(0.3, s - 0.005, 0.014), along(0.3, s + 0.005, 0.014), along(0.3 + l, s + 0.002, 0.02), along(0.3 + l, s - 0.001, 0.02), 'raw');
  // Dead flowers laid along the back.
  for (let n = 0; n < 5; n++) {
    const x = -0.36 + n * 0.055, z = -0.4 + 0.05 * noise(n, 2), a = 0.35 + 0.5 * noise(n * 2, 6), l = 0.34, ex = x + Math.cos(a) * l, ez = z + Math.sin(a) * l * 0.35, y = H + 0.012 + n * 0.004;
    b.quad([x, y, z - 0.005], [x, y, z + 0.005], [ex, y + 0.02, ez + 0.005], [ex, y + 0.02, ez - 0.005], 'stem');
    for (let k = 0; k < 5; k++) { const q = k / 5 * TAU + n, c = Math.cos(q), s = Math.sin(q), r = 0.05 + 0.02 * noise(k, n); b.quad([ex, y + 0.022, ez], [ex + c * r * 0.6 - s * 0.016, y + 0.036, ez + s * r * 0.6 + c * 0.016], [ex + c * r, y + 0.012, ez + s * r], [ex + c * r * 0.6 + s * 0.016, y + 0.036, ez + s * r * 0.6 - c * 0.016], 'petal'); }
  }
  return b.geometry();
}
// The rim, bitten in small half rounds: how deep, 48 round it.
const N = 48, BITES = Array.from({ length: N }, (_, i) => { const n = Math.floor(i / 4), on = noise(n * 1.37, 2) > 0.38; return on ? [0.006, 0.8, 1, 0.75][i % 4] * (0.012 + 0.05 * noise(n * 3.1, 8) ** 1.5) : 0.002 * noise(i, 3); });
function bowl() {
  const b = maker(), P = [[0, 0.012], [0.12, 0], [0.125, 0.03], [0.2, 0.062], [0.268, 0.13], [R, 0.205], [R - 0.022, 0.205], [0.246, 0.135], [0.17, 0.076], [0, 0.058]], V = [0, 0.05, 0.12, 0.35, 0.65, 0.985, 0.985, 0.6, 0.3, 0.02];
  b.turned(P, N, null, ([x, y, z], i, j) => (j === 5 || j === 6 ? [x * (1 - BITES[i % N] * 0.7), y - BITES[i % N], z * (1 - BITES[i % N] * 0.7)] : [x, y, z]), (u, j) => glazeAt((u * 2) % 1.0001, V[j]));
  return b.geometry();
}

// Threads of spit, each a narrow strip: set(n, from, to, width), to null for none.
function threads(count) {
  const SEG = 6, g = new THREE.BufferGeometry(), p = new Float32Array(count * SEG * 18);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  return { g, set(n, a, b, w = 0.008) {
    const at = (t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], wide = (t) => w * (0.35 + 0.65 * (2 * t - 1) ** 2);
    for (let i = 0; i < SEG; i++) {
      const o = (n * SEG + i) * 18;
      if (!b) { p.fill(0, o, o + 18); continue; }
      const t0 = i / SEG, t1 = (i + 1) / SEG, q = at(t0), r = at(t1), u = wide(t0), v = wide(t1);
      p.set([q[0] - u, q[1], q[2], q[0] + u, q[1], q[2], r[0] + v, r[1], r[2], q[0] - u, q[1], q[2], r[0] + v, r[1], r[2], r[0] - v, r[1], r[2]], o);
    }
    g.attributes.position.needsUpdate = true;
  } };
}
const LIP = [0.12, 0.16, 0.272];           // where on the bowl it gathers

export const lickedBowl = {
  paint(g, r) {  // the dirt it stands in, wax and fallen petals
    const s = g.createRadialGradient(128, 128, 14, 128, 128, 70);
    s.addColorStop(0, 'rgba(8,7,6,0.7)'); s.addColorStop(0.55, 'rgba(12,10,8,0.4)'); s.addColorStop(1, 'rgba(12,10,8,0)');
    g.fillStyle = s; g.fillRect(40, 40, 176, 176);
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = 30 + r() * 34, k = r() < 0.5; g.fillStyle = k ? `rgba(120,108,80,${0.3 + r() * 0.3})` : `rgba(70,42,38,${0.4 + r() * 0.3})`; g.beginPath(); g.ellipse(128 + Math.cos(a) * q * 1.2, 128 + Math.sin(a) * q, k ? 1.2 : 2.2, 1.1, a * 3, 0, 6.29); g.fill(); }
  },
  prop(k, P, c) {
    const baked = k.bake('lickedBowl', bakeBowl), K = c.size ?? 0.8, night = { transparent: false, emissive: '#ffffff', emissiveMap: baked.map, side: THREE.DoubleSide };
    k.add(P, stoneAndRest(), k.texMat(baked.map, { ...night, emissiveIntensity: 0.12 })).castShadow = true;
    const dish = k.group(P, ...BOWL), body = k.add(dish, bowl(), k.texMat(baked.map, { ...night, emissiveIntensity: 0.12 }));
    body.castShadow = true;
    const spit = threads(4), wet = k.add(P, spit.g, k.own('#dfe6e2', { opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, emissive: '#9aa8a4', emissiveIntensity: 0.35, flatShading: false }));
    wet.frustumCulled = false;
    const [cx, cz] = CANDLES[0], flame = k.orb(P, '#ffb050', 0.026, cx + 0.03, H + TALL[0] + 0.04, cz);
    flame.core.scale.y = 1.9;
    // (For whoever finds it: where the bowl is; `held`: where they have it, [x, y, z, lean], the clue's own metres; `flame`: how high.)
    const show = c.show = { beat: null, frame: 'wall', stands: true, hand: [BOWL[0] * K, (H + 0.2) * K], out: 0.3 * K, K, rest: BOWL, held: null, rock: 0, flame: 1, strings: 0 };
    const v = new THREE.Vector3(), rim = (x, y, z) => { v.set(x, y, z).applyEuler(dish.rotation).add(dish.position); return [v.x, v.y, v.z]; };
    return (t) => {
      const own = show.beat === null, s = t % 7;
      dish.position.set(...(show.held ?? BOWL).slice(0, 3)); dish.rotation.set(show.held?.[3] ?? 0, 0, own ? 0 : show.rock);
      for (let n = 0; n < 4; n++) spit.set(n, [0, 0, 0], null);
      if (own) {     // it gathers, draws out, and lets go
        const from = rim(...LIP), low = H + 0.012, y = mix(from[1] - 0.01, low, s < 4 ? step(0.5, 4, s) ** 2 : 1);
        if (s < 4.4) spit.set(0, from, [from[0], y, from[2] + 0.02], 0.009); else if (s < 4.65) spit.set(0, [from[0], mix(from[1], low, (s - 4.4) / 0.25), from[2] + 0.02], [from[0], low, from[2] + 0.02], 0.01);
      } else if (show.strings > 0) [[-0.1, 0.02, 0.05], [0.09, 0.0, 0.1], [0.02, 0.01, -0.06], [0.15, 0.03, 0.04]].forEach(([x, y, z], n) => { if (show.strings > n * 0.2) spit.set(n, rim(x, y, z), [BOWL[0] + x * 1.1, H + 0.008, BOWL[2] + z * 1.1], 0.012 * Math.min(1, show.strings * 1.5)); });
      const gutter = own ? 1 - 0.75 * step(4.4, 4.8, s) * (1 - step(5.4, 6.2, s)) : show.flame, f = gutter * (0.82 + 0.18 * Math.sin(t * 13) * Math.sin(t * 7.1));
      flame.set(f); flame.core.scale.set(0.6 + 0.4 * gutter, 0.5 + 1.4 * gutter, 0.6 + 0.4 * gutter);
    };
  },
};
