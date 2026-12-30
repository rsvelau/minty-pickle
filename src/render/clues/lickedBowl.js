// OF Offerings Licked Clean (redesigned 2026-12-30; the designer's scene). In a dark corner of a room, a small shrine on a low table,
// and what was set out before it: rows of bowls, and antique brown bottles, under years of dust. Every bowl was licked
// clean, but the last two: those were never touched, and have dried and gone over. Something was fed here, night after
// night, and then it stopped coming. The one wrong detail: the dust lies on everything, and the candles are burning.
// Beat: with no draught, every flame leans in toward the shrine together, sinks, and stands up again.
//
// True of every holder (hungry ghosts, river and shrine spirits, the dead): no one people's shrine, and the figure in it has no face.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, TAU = Math.PI * 2, WALL = 0.18;                    // (the wall's face, from its line)
const W = 1.75, D = 0.78, H = 0.62, Z = WALL + 0.03 + D / 2;       // the table, its middle
const OUT = 2.3, SIDE = 3.32;                                      // how far along the wall it stands; where the side wall's face is
const BOWLS = [[-0.66, 0.27], [-0.41, 0.28], [-0.15, 0.27], [0.11, 0.28], [0.37, 0.27], [-0.34, 0.07], [-0.1, 0.065], [0.16, 0.07]], FULL = [3, 4], BOWL_R = 0.095;
const CANDLES = [[-0.54, 0.04, 0.13], [0.36, 0.08, 0.09], [0.66, 0.26, 0.05], [-0.8, 0.05, 0.07], [0.03, 0.135, 0.04]];
const BOTTLES = [[-0.62, -0.24, 0.3, 0.055], [-0.76, -0.17, 0.22, 0.06], [0.6, -0.25, 0.34, 0.05], [0.75, -0.18, 0.25, 0.062]];
const RINGS = [[0.52, 0.17], [0.79, 0.12]];                  // where something stood once, and was taken away

// The picture's parts, [u, v, w, h] in 256ths of it.
const PART = { wood: [0, 0, 128, 256], top: [128, 0, 128, 64], glaze: [128, 64, 64, 64], glass: [192, 64, 64, 64], food: [128, 128, 64, 64], wax: [192, 128, 64, 64], web: [128, 192, 64, 64], cloth: [192, 192, 64, 64] };
function bakeShrine() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const C = (h) => lin(h), to = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp01(t)));
  const DUST = C('#6e6658'), WOOD = C('#3a2318'), PALE = C('#6b4a34'), DARK = C('#160d09'), GLAZE = C('#a8a28e'), BLUE = C('#39506a'), TEA = C('#7a6444'), GLASS = C('#3b1c0a'), AMBER = C('#8a4a16'), LABEL = C('#a8946c'), RICE = C('#a59a74'), MOULD = C('#4c5a48'), ROT = C('#1c1712'), WAX = C('#b9aa86'), SOOT = C('#241c15'), CLOTH = C('#5a2520'), FADED = C('#8a6a58'), THREAD = C('#5f5b52');
  const wood = (x, y) => {      // its grain up v; worn, split, dust in it
    const g = fbm(x * 40, y * 6, 3), c = to(to(WOOD, DARK, g * 1.1 - 0.1), PALE, step(0.6, 0.8, fbm(x * 9 + 4, y * 9, 3)) * 0.5), split = Math.abs(((x * 5 + 0.05 * fbm(y * 8, 3, 2)) % 1) - 0.5) < 0.012;
    return split ? DARK : to(c, DUST, 0.12 + 0.3 * step(0.45, 0.75, fbm(x * 12 + 9, y * 12, 3)));
  };
  const top = (x, z) => {       // metres from the table's middle
    const base = wood(z * 1.1 + 0.6, x * 0.6 + 0.6); let dust = 0.62 + 0.3 * fbm(x * 9, z * 9, 3) + 0.12 * (noise(x * 160, z * 160) - 0.5), wax = 0;
    for (const [rx, rz] of RINGS) { const r = Math.hypot(x - rx, z - rz); if (r < 0.056) dust *= 0.12 + 0.2 * noise(x * 60, z * 60); else if (r < 0.064) dust = 1; }
    for (const [bx, bz] of BOWLS) dust = Math.max(dust, 0.95 * step(0.075, 0.05, Math.abs(Math.hypot(x - bx, z - bz) - 0.05)));
    for (const [cx, cz] of CANDLES) wax = Math.max(wax, 1 - step(0.85, 1, Math.hypot(x - cx, z - cz) / (0.05 + 0.05 * noise(Math.atan2(z - cz, x - cx) * 2.4 + cx * 9, 4))));
    const edge = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z));
    return to(to(base, DUST, dust * step(0, 0.05, edge + 0.02)), WAX, wax * 0.9);
  };
  const glaze = (u, v) => {     // v: 0 its foot, 0.5 the rim, 1 the middle inside (licked clean once, dust since)
    const craze = Math.abs(fbm(u * 18, v * 8, 3) - 0.5) < 0.014, band = Math.abs(v - 0.4) < 0.02 || Math.abs(v - 0.34) < 0.008;
    let c = to(GLAZE, TEA, craze ? 0.7 : 0.15 + 0.3 * step(0.5, 0.8, fbm(u * 6, v * 6, 3)));
    if (band && noise(u * 30, 1) > 0.25) c = to(c, BLUE, 0.75);
    return to(c, DUST, v > 0.52 ? 0.25 + 0.6 * step(0.6, 0.95, v + 0.15 * fbm(u * 7, v * 7, 2)) : 0.18 + 0.2 * fbm(u * 9, v * 9, 2));
  };
  const glass = (u, v) => {     // v up it
    let c = to(GLASS, AMBER, 0.55 * step(0.25, 0, Math.abs(u - 0.32)) * step(0, 0.2, v));
    if (v > 0.16 && v < 0.5 && u > 0.12 && u < 0.62 && fbm(u * 9, v * 9 + 7, 3) > 0.4) { c = to(LABEL, TEA, fbm(u * 14, v * 14, 3)); if (((v * 32) % 1) < 0.35 && noise(u * 50, Math.floor(v * 32)) > 0.45) c = to(c, SOOT, 0.6); }
    return to(c, DUST, 0.12 + 0.75 * step(0.52, 0.72, v) * step(0.86, 0.74, v) + 0.35 * step(0.55, 0.8, fbm(u * 5, v * 7, 3)) + 0.6 * step(0.95, 1, v));
  };
  const food = (u, v) => {      // grains, caked and grey, black where it has gone over
    const g = noise(u * 34, v * 34), c = to(to(RICE, TEA, fbm(u * 6, v * 6, 3)), ROT, 0.55 * (1 - g));
    return to(to(to(c, MOULD, step(0.5, 0.68, fbm(u * 5 + 3, v * 5, 3)) * 0.8), ROT, step(0.58, 0.72, fbm(u * 6 + 30, v * 6, 3))), DUST, 0.25);
  };
  const cloth = (u, v) => { const fold = 0.8 + 0.2 * Math.sin(u * 40 + 3 * fbm(u * 4, v * 3, 2)); return to(to(CLOTH, FADED, fbm(u * 5, v * 5, 3) * 0.9).map((c) => c * fold), DUST, 0.25 + 0.3 * step(0.5, 0.8, fbm(u * 9, v * 9, 2))); };
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, X = (i + 0.5) / 2, Y = (j + 0.5) / 2; let c, a = 1;
        if (X < 128) c = wood(X / 128, Y / 128);
        else if (Y < 64) c = top(((X - 128) / 128 - 0.5) * W, (Y / 64 - 0.5) * D);
        else {
          const u = (X % 64) / 64, v = (Y % 64) / 64, right = X >= 192;
          if (Y < 128) c = right ? glass(u, v) : glaze(u, v);
          else if (Y < 192) c = right ? to(to(WAX, SOOT, step(0.75, 1, v) * 0.7), DUST, 0.3 * fbm(u * 8, v * 8, 2)) : food(u, v);
          else if (right) c = cloth(u, v);
          else {                // a web, spun from one corner
            const r = Math.hypot(u, v), q = Math.atan2(v, u) / (Math.PI / 2) * 7, spoke = Math.abs(q - Math.round(q)) * r < 0.035, ring = Math.abs(((r + 0.035 * Math.cos(q * TAU)) * 8) % 1 - 0.5) < 0.1;
            c = THREAD; a = r < 0.96 && (spoke || ring) && fbm(u * 4 + 7, v * 4, 2) > 0.3 ? 1 : 0;
          }
        }
        for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055);
        data[o + 3] = 255 * a;
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

function maker() {
  const pos = [], uv = [], ix = [], M = new THREE.Matrix4(), v = new THREE.Vector3(); let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const vert = (p, t) => { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(...t); return pos.length / 3 - 1; };
  const at = (name, u, w) => { const [x, y, a, b] = PART[name]; return [(x + 0.8 + clamp01(u) * (a - 1.6)) / 256, (y + 0.8 + clamp01(w) * (b - 1.6)) / 256]; };
  const quad = (p, t) => { const k = p.map((q, i) => vert(q, t[i])); ix.push(k[0], k[1], k[2], k[0], k[2], k[3]); };
  const b = { at, quad,
    put(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { M.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z); return b; },
    // A piece of the wood, its grain along its longest side, standing on y = 0.
    box(w, h, d) {
      const X = w / 2, E = d / 2, g = (p, q) => { const long = q >= p, a = Math.min(0.9, (long ? p : q) * 0.9), c = Math.min(0.9, (long ? q : p) * 0.5), s = rnd() * (0.98 - a), r = rnd() * (0.98 - c), f = (i, j) => at('wood', s + i * a, r + j * c); return long ? [f(0, 0), f(1, 0), f(1, 1), f(0, 1)] : [f(0, 0), f(0, 1), f(1, 1), f(1, 0)]; };
      quad([[-X, 0, E], [X, 0, E], [X, h, E], [-X, h, E]], g(w, h)); quad([[X, 0, E], [X, 0, -E], [X, h, -E], [X, h, E]], g(d, h)); quad([[-X, 0, -E], [-X, 0, E], [-X, h, E], [-X, h, -E]], g(d, h));
      quad([[-X, h, E], [X, h, E], [X, h, -E], [-X, h, -E]], g(w, d));
      return b;
    },
    // A round thing: [radius, y, how far up its picture], `wob`: how uneven.
    turned(pts, n, name, wob = 0, k = 1) {
      const first = pos.length / 3, m = pts.length;
      for (let i = 0; i <= n; i++) for (const [r, y, t] of pts) { const a = i / n * TAU, q = r * (1 + wob * (noise((i % n) * 1.7 + y * 30, k * 7) - 0.5)); vert([Math.sin(a) * q, y * (1 + wob * 0.6 * (noise((i % n) * 2.3, k * 3) - 0.5)), Math.cos(a) * q], at(name, i / n, t)); }
      for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = first + i * m + j; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
      return b;
    },
    geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; } };
  return b;
}
const flatPart = (b, name) => [b.at(name, 0, 0), b.at(name, 1, 0), b.at(name, 1, 1), b.at(name, 0, 1)];

// The shrine: a little house of black wood, its doors open, and somebody in it wrapped in old cloth, with no face.
const SW = 0.5, SH = 0.52, SD = 0.24, SZ = -0.205;
function shrine(s) {
  const b = maker(), y = H;
  b.put(0, y, SZ).box(SW + 0.14, 0.05, SD + 0.12); b.put(0, y + 0.05, SZ).box(SW + 0.04, 0.04, SD + 0.04);
  for (const q of [-1, 1]) b.put(q * (SW / 2 - 0.02), y + 0.09, SZ).box(0.04, SH, SD);
  b.put(0, y + 0.09, SZ - SD / 2 + 0.01).box(SW, SH, 0.02);
  b.put(0, y + 0.09 + SH - 0.07, SZ + SD / 2 - 0.015).box(SW, 0.07, 0.03);
  // Its roof: two slopes, one slipped; the ridge.
  b.put(-0.17, y + SH + 0.075, SZ, 0, 0, 0.42).box(0.46, 0.03, SD + 0.18); b.put(0.18, y + SH + 0.065, SZ + 0.015, 0, 0.04, -0.46).box(0.45, 0.03, SD + 0.17); b.put(0, y + SH + 0.155, SZ).box(0.06, 0.045, SD + 0.2);
  // The doors: one wide, one hanging.
  b.put(-SW / 2 - 0.1, y + 0.1, SZ + SD / 2 + 0.05, 0, 0.45).box(0.23, SH - 0.09, 0.016); b.put(SW / 2 + 0.105, y + 0.085, SZ + SD / 2 + 0.045, 0, -0.35, -0.07).box(0.23, SH - 0.09, 0.016);
  // The one in it, leaning.
  b.put(0.01, y + 0.09, SZ + 0.01, 0.05, 0.3, -0.07).turned([[0.115, 0, 0], [0.095, 0.14, 0.35], [0.075, 0.23, 0.6], [0.035, 0.265, 0.7], [0.056, 0.31, 0.82], [0.045, 0.36, 0.93], [0, 0.385, 1]], 9, 'cloth', 0.12);
  // Webs: under its roof, from its side to the wall in the corner, off the table.
  const web = flatPart(b, 'web');
  b.put(-SW / 2 + 0.03, y + 0.09 + SH - 0.06, SZ + SD / 2 - 0.02); b.quad([[0, 0, 0], [0.15, 0, 0], [0.15, -0.15, 0.0], [0, -0.15, 0]], web);
  b.put(s * (SW / 2), y + SH + 0.06, SZ - 0.02); b.quad([[0, 0, 0], [0, -0.5, 0.05], [s * 0.6, -0.5, -0.1], [s * 0.6, 0.06, -0.12]], web);
  b.put(-s * (W / 2 - 0.05), H - 0.06, D / 2 - 0.06); b.quad([[0, 0, 0], [0, -0.42, 0], [s * 0.5, -0.42, 0], [s * 0.5, 0, 0]], web);
  return b.geometry();
}
function offerings() {
  const b = maker();
  // The table, a rag of cloth down its front.
  b.put(0, H - 0.045, 0).box(W, 0.04, D);
  b.put(0, H, 0); b.quad([[-W / 2, 0, D / 2], [W / 2, 0, D / 2], [W / 2, 0, -D / 2], [-W / 2, 0, -D / 2]], [b.at('top', 0, 1), b.at('top', 1, 1), b.at('top', 1, 0), b.at('top', 0, 0)]);
  b.put(0, H - 0.15, D / 2 - 0.05).box(W - 0.12, 0.11, 0.025);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.put(x * (W / 2 - 0.07), 0, z * (D / 2 - 0.07), 0, 0, x * 0.03).box(0.06, H - 0.04, 0.06);
  const NX = 8, hang = (i) => 0.19 + 0.1 * noise(i * 1.9, 3) - 0.08 * (i % 3 === 1), cx = (i) => -0.36 + i * 0.78 / NX, fold = (i) => 0.012 + 0.016 * Math.sin(i * 1.9);
  b.put(0, H + 0.004, D / 2);
  for (let i = 0; i < NX; i++) { const t = (n, v) => b.at('cloth', n / NX, v); b.quad([[cx(i), -hang(i), fold(i) + 0.01], [cx(i + 1), -hang(i + 1), fold(i + 1) + 0.01], [cx(i + 1), 0, fold(i + 1) * 0.5], [cx(i), 0, fold(i) * 0.5]], [t(i, 0), t(i + 1, 0), t(i + 1, 1), t(i, 1)]); }
  // The bowls, in their rows; what is left in the last of them.
  BOWLS.forEach(([x, z], n) => {
    const r = BOWL_R; b.put(x, H, z, 0, n * 1.3, 0).turned([[r * 0.45, 0, 0], [r * 0.5, 0.018, 0.08], [r, 0.075, 0.5], [r * 0.9, 0.073, 0.55], [0, 0.024, 1]], 10, 'glaze');
    if (FULL.includes(n)) b.turned([[r * 0.88, 0.062, 0], [r * 0.62, 0.098, 0.4], [0, n === 4 ? 0.122 : 0.1, 1]], 10, 'food', 0.35, n);
  });
  // Bottles: four standing, one gone over.
  const bottle = (h, r, k) => b.turned([[r, 0, 0], [r, h * 0.56, 0.55], [r * 0.36, h * 0.72, 0.74], [r * 0.36, h * 0.95, 0.94], [r * 0.2, h, 1]], 8, 'glass', 0.03, k);
  BOTTLES.forEach(([x, z, h, r], n) => { b.put(x, H, z, 0, n * 2.1 + 1.6, 0.02 * (n - 1)); bottle(h, r, n); });
  b.put(0.73, H + 0.052, 0.0, Math.PI / 2, 0, 1.75); bottle(0.24, 0.05, 6);
  CANDLES.forEach(([x, z, h], n) => b.put(x, H, z).turned([[0.036, 0, 0], [0.027, h * 0.5, 0.4], [0.03, h, 0.85], [0, h - 0.008, 1]], 7, 'wax', 0.3, n));
  // Fruit, or it was.
  for (const [x, z, r] of [[0.6, 0.13, 0.034], [0.68, 0.17, 0.03], [0.67, 0.1, 0.028]]) b.put(x, H, z, 0, x * 9, 0).turned([[r * 0.5, 0, 0.2], [r, r * 0.7, 0.45], [r * 0.6, r * 1.3, 0.7], [0, r * 1.1, 0.9]], 6, 'food', 0.5, x);
  return b.geometry();
}

// Quads whose corners fade: points [x, y, z, how much].
function sheet(list, rgb) {
  const p = [], c = []; for (const q of list) for (const i of [0, 1, 2, 0, 2, 3]) { p.push(q[i][0], q[i][1], q[i][2]); c.push(...rgb, q[i][3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return g;
}
// A grid of them over a flat piece: to(u, v) its points, a(u, v) how much.
function veil(nu, nv, to, a) { const l = [], at = (i, j) => [...to(i / nu, j / nv), a(i / nu, j / nv)]; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) l.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]); return l; }

export const lickedBowl = {
  lean: 'wall',
  // (The furniture that stood in that corner makes way: x along the wall, z out from it, and how far round, in metres.)
  clears: (c) => (c.edge ? [[c.corner * OUT - 0.45, Z + 0.1, 0.95], [c.corner * OUT + 0.45, Z + 0.1, 0.95]] : [[0, 0, 1.1]]),
  paint(g) { void g; },
  prop(k, P, c) {
    const baked = k.bake('lickedBowl', bakeShrine), wall = !!c.edge, s = c.corner || 1, x0 = wall ? (c.corner || 0) * OUT : 0, G = k.group(P, x0, 0, wall ? Z : 0), K = wall ? 1 : 0.8;
    const mat = () => k.texMat(baked.map, { transparent: false, alphaTest: 0.5, emissive: '#ffd09a', emissiveMap: baked.map, emissiveIntensity: 0.2 }), house = mat(), table = mat();
    k.add(G, shrine(s), house).castShadow = true; k.add(G, offerings(), table).castShadow = true;
    // The dark of the corner, on both walls and over the floor: no lamp in the room gets into it.
    const dark = () => k.flat('#ffffff', { vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), fall = (d, r) => 0.86 * (1 - step(0.25, 1, d / r));
    if (wall && c.corner) {
      const far = SIDE * s, w = 2.9, up = 2.55, black = [0.012, 0.009, 0.012];
      const sheets = [...veil(6, 3, (u, v) => [far - s * u * w, v * up, WALL + 0.012], (u, v) => fall(Math.hypot(Math.max(0, u * w - 1.1), (v * up - 0.9) * 0.35), 1.9))];
      if (c.side === 'wall') sheets.push(...veil(5, 3, (u, v) => [far - s * 0.012, v * up, WALL + u * w], (u, v) => fall(Math.hypot(Math.max(0, u * w - 0.5), (v * up - 0.9) * 0.35), 1.7)));
      k.add(c.wall, sheet(sheets, black), dark()).renderOrder = 3;
      k.add(P, sheet(veil(6, 5, (u, v) => [far - s * u * 3.6, 0.022, WALL + v * 2.8], (u, v) => fall(Math.hypot(Math.max(0, u * 3.6 - 1.3), Math.max(0, v * 2.8 - 0.6)), 2.1)), black), dark()).renderOrder = 3;
    }
    // The flames, and the light they throw: on the wall behind, on the table, round themselves.
    const n = CANDLES.length, geo = new THREE.BufferGeometry(), RAYS = 12, per = 4 + RAYS * 2, p = new Float32Array(n * per * 9), col = new Float32Array(p.length);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    CANDLES.forEach((_, i) => { for (let t = 0; t < per; t++) for (let q = 0; q < 3; q++) col.set(t < 4 ? [1, t % 2 ? 0.55 : 0.72, 0.22] : q ? [0, 0, 0] : t < 4 + RAYS ? [0.2, 0.1, 0.035] : [0.045, 0.021, 0.007], ((i * per + t) * 3 + q) * 3); });
    const fire = k.add(G, geo, k.flat('#ffffff', { vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    fire.renderOrder = 5; fire.castShadow = false;
    // (For whoever finds it. Their own metres: x along the wall, z out from it. `close`: where the camera ends, and at what.)
    const at = (x, y, z) => [(x0 + x) * K, y * K, (z + (wall ? Z : 0)) * K];
    const show = c.show = { beat: null, frame: 'wall', stands: true, side: wall ? s : 0, corner: wall ? s : 0, hand: [x0 * K, H * K], out: ((wall ? Z : 0) + D / 2) * K, shrine: at(0, H + 0.33, SZ + 0.1), food: at(-0.02, H + 0.05, 0.17), light: [0, 0], zoom: 0,
      close: { at: at(0.1, H + 0.05, 0.13), from: at(0.1 - s * 0.62, H + 0.52, 0.95) } };
    const spot = (o, a, b, d, e) => { p.set(a, o); p.set(b, o + 3); p.set(d, o + 6); void e; };
    return (t) => {
      const own = show.beat === null, q = own ? t % 9 - 6 : show.beat - (show.draw ?? 99), lean = q < 0 ? 0 : step(0, 0.5, q) * (1 - step(1.5, 2.1, q)); let sum = 0;
      CANDLES.forEach(([x, z, h], i) => {
        const f = (1 - 0.55 * lean) * (0.86 + 0.14 * Math.sin(t * (11 + i) + i * 2) * Math.sin(t * 6.3 + i)), y = H + h - 0.004, len = 0.062 * f, dx = -x * 0.026 * lean / Math.max(0.2, Math.abs(x)) + 0.004 * Math.sin(t * 5 + i * 3), dz = -0.016 * lean; sum += f / n;
        const o = i * per * 9, w = 0.013, foot = [x, y, z], tip = [x + dx, y + len, z + dz], mid = [x + dx * 0.3, y + len * 0.36, z + dz * 0.3];
        spot(o, foot, [mid[0] + w, mid[1], mid[2]], tip); spot(o + 9, foot, [mid[0] - w, mid[1], mid[2]], tip); spot(o + 18, foot, [mid[0], mid[1], mid[2] + w], tip); spot(o + 27, foot, [mid[0], mid[1], mid[2] - w], tip);
        for (let g = 0; g < 2; g++) { const R = (g ? 0.26 : 0.075) * (0.6 + 0.4 * f), ring = (j) => [x + Math.cos(j / RAYS * TAU) * R, y + 0.03 + Math.sin(j / RAYS * TAU) * R * 0.8, z + 0.02 - Math.sin(j / RAYS * TAU) * R * 0.55];
        for (let j = 0; j < RAYS; j++) spot(o + 36 + (g * RAYS + j) * 9, [x, y + 0.03, z + 0.02], ring(j), ring(j + 1)); }
      });
      geo.attributes.position.needsUpdate = true;
      house.emissiveIntensity = 0.04 + 0.1 * sum + 0.55 * show.light[0]; table.emissiveIntensity = 0.05 + 0.15 * sum + 0.42 * show.light[1];
    };
  },
};
