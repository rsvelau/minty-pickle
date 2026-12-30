// HL A Hollow Body (redesigned 2026-12-30; rebuilt that day at the designer's word, to be true of all its monsters). Somebody asleep in an
// iron bed, their back to the room, the covers up to their chin, their slippers by the bed. It is only the outside of them: a dry shell,
// thin as paper, split down the back as an insect splits its cocoon, and nothing in it.
// Beat: it breathes; then the breath goes out of it, and goes on going out, till the covers lie flat; and slowly it fills again.
//
// True of every holder: a skin climbed out of, a false body left in a bed, somebody emptied and tucked back in, the half of herself she
// leaves at home. The tear says only that it is open: not whether something came out, was taken out, or left.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, TAU = Math.PI * 2, BED = { l: 2.0, d: 0.9, y: 0.54 }, FRONT = 0.455, ROUND = 1.32;
const CHIN = -0.62, WAIST = 0.06, DOWN = 0.27, LIGHT = -0.08;       // along the bed: the covers' edge as they lie and drawn down; the light at the split

// --- the shape of them, on their side: [x, the middle's height, half the height, half the depth, the middle's z] ----------------
const SIDE = [[-0.925, 0.155, 0.015, 0.015, 0.01], [-0.9, 0.155, 0.055, 0.06, 0.01], [-0.85, 0.158, 0.082, 0.09, 0.0], [-0.78, 0.158, 0.088, 0.1, -0.01], [-0.71, 0.15, 0.075, 0.085, -0.01], [-0.668, 0.142, 0.046, 0.052, 0],
  [-0.63, 0.145, 0.055, 0.056, 0], [-0.59, 0.172, 0.12, 0.085, 0], [-0.55, 0.19, 0.175, 0.105, 0], [-0.48, 0.187, 0.176, 0.118, 0.005], [-0.38, 0.168, 0.156, 0.122, 0.005], [-0.28, 0.15, 0.138, 0.116, 0], [-0.235, 0.142, 0.13, 0.11, 0], [-0.12, 0.118, 0.106, 0.092, 0], [-0.07, 0.112, 0.1, 0.09, 0], [WAIST - 0.06, 0.114, 0.104, 0.092, 0],
  [WAIST + 0.12, 0.14, 0.13, 0.11, -0.005], [0.24, 0.155, 0.145, 0.118, -0.01], [0.3, 0.145, 0.14, 0.12, -0.04], [0.42, 0.115, 0.11, 0.11, -0.1], [0.56, 0.1, 0.09, 0.1, -0.13], [0.74, 0.08, 0.07, 0.08, -0.07], [0.88, 0.075, 0.07, 0.09, -0.02], [0.95, 0.05, 0.04, 0.06, 0]];
function at(x, out = []) {
  let i = 0; while (i < SIDE.length - 2 && SIDE[i + 1][0] < x) i++;
  const a = SIDE[i], b = SIDE[i + 1], t = clamp01((x - a[0]) / (b[0] - a[0])); for (let n = 1; n < 5; n++) out[n - 1] = mix(a[n], b[n], t); return out;
}
// The arm along the side of them, the shoulder to the elbow; the hollow behind it.
const arm = (x, w) => { const l = step(-0.6, -0.55, x) * (1 - step(-0.255, -0.235, x)), a = w > Math.PI ? w - TAU : w; return l * (0.2 * Math.exp(-(((a + 0.3) / 0.42) ** 2)) - 0.06 * Math.exp(-(((a - 0.4) / 0.25) ** 2))); };
const o4 = [];
function under(x, z) {                      // how high the covers lie over them
  if (x > 0.97) return 0;
  const [cy, ry, rz, cz] = at(x, o4), d = Math.abs(z - cz) / rz, end = 1 - step(0.9, 0.97, x);
  return end * (d < 1 ? cy + ry * Math.sqrt(1 - d * d) * (1 + 0.16 * step(-0.6, -0.55, x) * (1 - step(-0.25, -0.1, x))) + 0.012 : cy * (1 - step(0.9, 2.6, d) ** 0.7));
}
const crease = (x, z) => 0.016 * (fbm(x * 6 + z * 3, z * 8, 3) - 0.4) + 0.007 * Math.sin(x * 19 + 6 * fbm(x * 3, z * 3, 2));

// The split down their back, at x along them and a round them (0 the top, a quarter the side to the room): from between the shoulder blades
// to under the waist, widest low down. `split` how far from its middle, in half-widths, smooth (the shape); `ragged` as it is torn (the skin).
const once = (f) => { const had = new Map(); return (x) => { let v = had.get(x); if (v === undefined) had.set(x, v = f(x)); return v; }; };      // (a column of the picture asks the same again and again)
const middle = once((x) => 0.135 + 0.05 * (fbm(x * 6 + 4, 11, 2) - 0.5) + 0.009 * Math.sin(x * 19));
const half = once((x) => { const u = clamp01((x + 0.52) / 0.74); return 0.1 * Math.sin(Math.PI * u ** 1.6) ** 0.75 * (0.65 + 0.7 * fbm(x * 8 + 9, 3, 2)) + 1e-4; });
const split = (x, a) => (x < -0.53 || x > 0.23 ? 99 : Math.abs((a > 0.75 ? a - 1 : a) - middle(x)) / Math.max(0.006, half(x)));
const CRACKS = [[-0.36, 1, 0.1, -0.05], [-0.2, -1, -0.09, -0.07], [-0.06, 1, 0.07, 0.1], [0.07, 1, -0.06, 0.075], [0.03, -1, 0.09, -0.06], [-0.5, -1, -0.09, -0.02]];   // [from x, which lip, how far along, how far round]
const THREADS = [[-0.31, 0.02, 1], [-0.235, -0.03, 0], [-0.15, 0.035, 1], [-0.118, -0.02, 1], [-0.03, 0.03, 0], [0.028, -0.035, 1], [0.05, 0.015, 1], [0.125, 0.02, 1]];                 // [where, its slant, whole or snapped]
function ragged(x, a) {
  if (x < -0.66 || x > 0.3 || (a > 0.45 && a < 0.8)) return 99;
  const b = a > 0.75 ? a - 1 : a, m = middle(x), w = half(x), side = b > m ? 1 : -1; if (Math.abs(b - m) > w * 3 + 0.12) return 98; let d = x < -0.53 || x > 0.23 ? 99 : Math.abs(b - m + 0.02 * (fbm(x * 26, b * 45, 3) - 0.5)) / w;
  // Shreds along the lips; pinholes and thin places by them.
  d += 0.75 * (noise(x * 62 + 3 * fbm(x * 20, b * 20, 2), side * 7 + 20) - 0.45) * noise(x * 19, side * 3 + 40) + 0.35 * (fbm(x * 90, b * 110, 2) - 0.5);
  if (d > 1.1 && d < 2.0 && noise(x * 75, b * 95 + 9) > 0.86) d = 0.8;
  for (const [x0, lip, dx, da] of CRACKS) {
    const a0 = middle(x0) + lip * half(x0) * 0.8, t = clamp01(((x - x0) * dx + (b - a0) * da * 0.6) / (dx * dx + da * da * 0.6)), jag = 0.012 * (noise(t * 9, x0 * 50) - 0.5);
    const off = Math.hypot(x - x0 - dx * t + jag, (b - a0 - da * t + jag) * 0.75); d = Math.min(d, 0.6 + off / (0.0065 * (1 - t) + 0.0012) * 0.4);
  }
  if (d < 1.05) for (const [x0, slant, whole] of THREADS) {
    const t = (b - m) / w; if (!whole && t > -0.15) continue;
    const off = Math.abs(x - x0 - slant * t - 0.006 * Math.sin(t * 5 + x0 * 40)) / (0.0028 + 0.0085 * t * t); if (off < 1) d = 1.06 + 0.1 * (1 - off);
  }
  return d;
}
const dip = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

// --- its picture: the blanket; the shell, opened out (round them, by along them); the ticking and the bedsheet; plain colours --------
const PLAIN = { iron: '#2a2522', rust: '#5b3320', felt: '#4a3a3a', lining: '#8b8272', dark: '#120e0c' }, NAMES = Object.keys(PLAIN), WOOL = 280, SKIN = 440;
function bakeBed() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const LINEN = lin('#a69e88'), GREY = lin('#6f6a5e'), SEEP = lin('#6f5730'), DARK = lin('#2a2019'), MOULD = lin('#4a5042'), TICK = lin('#8f8570'), STRIPE = lin('#3d4654'), BLANKET = lin('#5a5148'), FADED = lin('#7a6e5e'), BAND = lin('#4b2f2c');
  const HUSK = lin('#b5a283'), PALE = lin('#cdbf9f'), UMBER = lin('#6d5236'), HAIR = lin('#2e2620'), OCHRE = lin('#94803f'), SCAB = lin('#523420'), GORE = lin('#4a2d28'), WET = lin('#dcc794'), plain = NAMES.map((n) => lin(PLAIN[n]));
  const to = (a, b, t) => { const k = clamp01(t); return k ? [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)] : [a[0], a[1], a[2]]; };
  const wool = (x, s) => {                 // x 0..1 from the covers' edge to the feet; s metres round
    const nap = 0.86 + 0.28 * noise(x * 260, s * 200); let c = to(BLANKET, FADED, step(0.35, 0.7, fbm(x * 7, s * 6, 4)));
    if (x > 0.78 && x < 0.86 || x > 0.89 && x < 0.91) c = to(c, BAND, 0.8);
    c = to(c, MOULD, 0.6 * step(0.58, 0.78, fbm(x * 9 + 70, s * 8, 3))); const spot = step(0.7, 0.8, noise(x * 26, s * 22 + 5)); if (spot) c = to(c, DARK, 0.6 * spot * step(0.5, 0.7, fbm(x * 5, s * 5 + 9, 2)));
    if (x < 0.13) { c = to(LINEN, GREY, 0.2 + 0.7 * step(0.4, 0.75, fbm(x * 9 + 8, s * 5, 4))); c = to(c, SEEP, 0.6 * step(0.5, 0.75, fbm(x * 12, s * 7 + 3, 3))); if (x > 0.12) c = to(c, DARK, 0.7); }    // the sheet, turned down over it
    return c.map((v) => v * nap);
  };
  const skin = (x, a) => {                 // x in metres along them, a round them (0 the top, a quarter their back)
    const w = a * TAU, px = Math.cos(w) * 1.3, pz = Math.sin(w) * 1.3, fine = fbm(x * 40, px * 9 + pz * 7 + 20, 3);
    let c = to(HUSK, PALE, step(0.35, 0.7, fbm(x * 8, px * 2 + pz * 1.7 + 9, 4)));
    c = to(c, UMBER, 0.55 * step(0.52, 0.75, fbm(x * 9 + 30, px * 2.4 - pz * 2 + 9, 4)));
    const line = 1 - step(0, 0.05, Math.abs(((x * 11 + 0.9 * fine) % 1) - 0.5)), FOLD = line && line * step(0.4, 0.6, fbm(x * 5, px + pz, 2));
    // Dry folds round them, like paper that was wet once; the seam of the backbone; the ribs' faint rows; the torn edges browned.
    c = to(c, UMBER, 0.6 * FOLD);
    c = to(c, UMBER, 0.45 * (1 - step(0, 0.012, Math.abs(a - 0.25 - 0.01 * (fine - 0.5)))) * step(-0.62, -0.5, x));
    if (x > -0.5 && x < -0.12) c = c.map((v) => v * (0.93 + 0.07 * Math.sin(x * 110 + 2 * pz)));
// Its veins, that show inside, when the light is in it.
    if (a > 0.4 && a < 0.76) c = to(c, DARK, 0.6 * step(0.8, 1, 1 - Math.abs(2 * fbm(x * 13 + 2 * fine, px * 3 - pz * 3 + 40, 3) - 1)) * step(0.4, 0.5, a) * (1 - step(0.68, 0.76, a)));
    // The split: past it, sour yellow soaked into the skin, and runs of it dried down the side; its lips thick, brown and wet, drawn into fibres.
    const d = ragged(x, a), b = a > 0.75 ? a - 1 : a, past = b - middle(x) - half(x);
    if (d <= 98) {
      const fibre = noise(x * 150 + 5 * fine, 3 + (b > middle(x) ? 5 : 0));
      c = to(c, OCHRE, 0.85 * (1 - step(1.3, 2.8, d + 0.8 * (fine - 0.5))));
      if (past > 0) { const run = noise(x * 42, 77); c = to(c, SCAB, 0.7 * step(0.55, 0.72, run) * (1 - step(0.02, 0.05 + 0.13 * run, past))); }
      c = to(c, SCAB, (1 - step(1.15, 1.75, d + 0.5 * (fibre - 0.5))) * (0.65 + 0.35 * fibre)); c = to(c, GORE, 0.9 * (1 - step(1.1, 1.4, d)) * step(0.35, 0.6, fibre));
      if (d < 1.22) c = to(c, WET, (1 - step(1.06, 1.22, d)) * (0.45 + 0.5 * noise(x * 80, b * 60 + 3)));                  // the torn edge itself: pale, wet membrane
      if (d > 1.1 && d < 1.9) c = to(c, WET, 0.8 * step(0.78, 0.9, noise(x * 85, b * 110 + 30)));
    }
    if (x > -0.6 && x < -0.225) c = to(c, UMBER, 0.75 * (1 - step(0.004, 0.022, Math.abs(a - 0.045 - 0.008 * (fine - 0.5)))) + 0.6 * step(-0.25, -0.232, x) * (a < 0.05 || a > 0.84 ? 1 : 0));     // under the arm; the elbow
    c = to(c, UMBER, 0.4 * dip(x, a, -0.44, 0.235, 0.05, 0.025));                                                                                                            // the shoulder blade
    // What hair is left.
    const h = step(-0.69, -0.73, x + 0.05 * (noise(a * 60, 3) - 0.5)) * step(0.1, 0.3, noise(a * 70, x * 5) + 0.12); c = to(c, HAIR, 0.92 * h);
    c.open = d < 1; return c;
  };
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, x = (i + 0.5) / PX, y = (j + 0.5 - SKIN) / (PX - SKIN - 12); let c;
        if (j < WOOL) c = wool(x, (j + 0.5) / WOOL * ROUND);
        else if (j < SKIN) c = skin(mix(-0.93, 0.6, x), (j + 0.5 - WOOL) / (SKIN - WOOL));
        else if (j >= PX - 12) c = plain[Math.min(NAMES.length - 1, i >> 4)];
        else if (i < 200) { const f = (x * 26) % 1; c = to(f > 0.42 && f < 0.6 ? STRIPE : TICK, SEEP, 0.9 * step(0.42, 0.7, fbm(x * 12, y * 3, 3))); }
        else { c = to(LINEN, GREY, 0.2 + 0.7 * step(0.4, 0.75, fbm(x * 9, y * 4, 4))); const by = Math.hypot((x - 0.66) / 0.24, (y - 0.5) / 0.42) + 0.5 * (fbm(x * 14, y * 5, 3) - 0.5);      // where they lay, and its tide line
          c = to(c, SEEP, 0.55 * (1 - step(0.7, 1.0, by)) * (0.5 + 0.7 * fbm(x * 20, y * 7, 3)) + 0.55 * (1 - step(0, 0.07, Math.abs(by - 0.95)))); c = to(c, DARK, 0.35 * (1 - step(0.1, 0.6, by)) + 0.12); }
        for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055);
        data[o + 3] = c.open ? 0 : 255;
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// --- the bed, and their slippers ------------------------------------------------------------------------------------------------------
function furniture() {
  const pos = [], uv = [], M = new THREE.Matrix4(), v = new THREE.Vector3();
  const patch = (n) => { const t = [(NAMES.indexOf(n) * 16 + 8) / PX, (PX - 6) / PX]; return [t, t, t, t]; };
  const part = (name) => { if (PLAIN[name]) return patch(name); const [u0, w] = name === 'tick' ? [0.01, 0.36] : [0.41, 0.58], y0 = (SKIN + 3) / PX, y1 = (PX - 15) / PX; return [[u0, y0], [u0 + w, y0], [u0 + w, y1], [u0, y1]]; };
  const quad = (p, t) => { for (const i of [0, 1, 2, 0, 2, 3]) { v.set(...p[i]).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(...t[i]); } };
  const put = (x, y, z, rx = 0, ry = 0, rz = 0) => M.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  const box = (w, h, d, name, bottom = false, top = name) => {
    const X = w / 2, Z = d / 2, a = () => part(name);
    quad([[-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z]], a()); quad([[X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z]], a()); quad([[-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z]], a()); quad([[-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z]], part(top));
    if (bottom) quad([[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z]], a());
  };
  // The bedstead: posts, rails and bars, the head higher than the foot, one bar gone.
  for (const [s, high] of [[-1, 1.12], [1, 0.86]]) {
    const x = s * (BED.l / 2 + 0.03);
    for (const z of [-1, 1]) { put(x, 0, z * 0.45); box(0.045, high, 0.045, 'iron'); put(x, high, z * 0.45, 0, 0.78); box(0.06, 0.05, 0.06, 'rust'); }
    for (const y of [0.3, high - 0.07]) { put(x, y, 0); box(0.028, 0.032, 0.88, 'iron', true); }
    for (let i = 0; i < 5; i++) if (!(s > 0 && i === 3)) { put(x, 0.32, -0.3 + i * 0.15, i === 1 ? 0.04 : 0); box(0.016, high - 0.38, 0.016, i % 2 ? 'rust' : 'iron'); }
  }
  put(0, 0.29, 0.43); box(BED.l, 0.05, 0.03, 'iron'); put(0, 0.34, 0); box(BED.l, BED.y - 0.345, BED.d - 0.02, 'tick', false, 'sheet');
  // The pillow: a dent where the head lies.
  put(0, BED.y - 0.004, 0);
  const PXS = [-0.99, -0.93, -0.86, -0.78, -0.7, -0.62], PZ = [-0.37, -0.25, -0.12, 0, 0.12, 0.25, 0.37], w = (i, n) => (i === 0 || i === n - 1 ? 0 : 1);
  const P = (i, j) => [PXS[i], w(i, 6) * w(j, 7) * (0.105 - 0.045 * (j > 1 && j < 5 ? 1 : 0) + 0.008 * Math.sin(i * 5 + j * 3)), PZ[j]], U = (i, j) => [0.42 + 0.2 * i / 5, (SKIN + 4 + 50 * j / 6) / PX];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) quad([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], [U(i, j), U(i, j + 1), U(i + 1, j + 1), U(i + 1, j)]);
  // The slippers, side by side, as they stepped out of them.
  for (const [x, a] of [[0.5, 0.08], [0.63, -0.05]]) {
    put(x, 0.012, 0.66, 0, a);
    const R = (t, k, y) => [Math.sin(t) * 0.05 * k * (1 + 0.12 * Math.cos(t)), y, -Math.cos(t) * 0.135 * k], n = 10;
    for (let i = 0; i < n; i++) {
      const t0 = i / n * TAU, t1 = (i + 1) / n * TAU, toe = (t) => (Math.cos(t) < -0.1 ? 0.055 : 0.022);
      quad([R(t1, 1, 0), R(t0, 1, 0), R(t0, 0.9, toe(t0)), R(t1, 0.9, toe(t1))], patch('felt'));
      quad([R(t1, 0.9, toe(t1)), R(t0, 0.9, toe(t0)), [0, Math.cos((t0 + t1) / 2) < -0.1 ? 0.062 : 0.012, 0.03], [0, Math.cos((t0 + t1) / 2) < -0.1 ? 0.062 : 0.012, 0.03]], patch(Math.cos((t0 + t1) / 2) < -0.1 ? 'felt' : 'lining'));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

// --- what moves: the covers and the shell --------------------------------------------------------------------------------------------------
// The breath in it at x: 1 as it lay, 0 gone; the legs first, the head last.
const left = (x, gone) => 1 - step(0, 0.5, gone * 1.5 - clamp01((0.9 - x) / 1.75));
const L = new THREE.Vector3();
function moving(pos, uv, ix) {
  const g = new THREE.BufferGeometry(), n = pos.length / 3, glow = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1)); g.setIndex(ix);
  return { g, done(own) {
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); const N = g.attributes.normal;
    for (let k = 0; k < n; k++) glow[k] = own(k, (l) => { L.set(l[0] - pos[k * 3], l[1] - pos[k * 3 + 1], l[2] - pos[k * 3 + 2]).normalize(); return Math.max(0, N.getX(k) * L.x + N.getY(k) * L.y + N.getZ(k) * L.z); });
    g.attributes.aGlow.needsUpdate = true;
  } };
}
const US = [0, 0.02, 0.05, 0.09, 0.14, 0.19, 0.25, 0.31, 0.37, 0.43, 0.5, 0.57, 0.64, 0.71, 0.78, 0.85, 0.91, 0.95, 1];
const ZS = [-0.44, -0.27, -0.17, -0.1, -0.04, 0.02, 0.08, 0.14, 0.21, 0.31, 0.4, FRONT, 0.54, 0.68, 0.82];
function covers() {
  const nx = US.length, n = nx * ZS.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), rumple = new Float32Array(n), ix = [];
  ZS.forEach((z, j) => US.forEach((u, i) => { const k = j * nx + i; rumple[k] = crease(mix(CHIN, 1, u), Math.min(z, FRONT)); uv.set([u, (z + 0.45) / ROUND * WOOL / PX], k * 2); if (i < nx - 1 && j < ZS.length - 1) ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }));
  const m = moving(pos, uv, ix);
  return { g: m.g, set({ gone, press, drawn, at: [hx, hz], light, lamp }) {
    const edge = mix(CHIN, DOWN, drawn);
    ZS.forEach((z, j) => US.forEach((u, i) => {
      // Drawn down, they gather: closest at the edge, in folds.
      const k = j * nx + i, x0 = mix(CHIN, 1, u), x = mix(x0, mix(edge, 1, u ** mix(1, 1.35, drawn)), 1) + 0.02 * Math.sin(z * 9) * (1 - u), on = Math.min(z, FRONT), roll = Math.exp(-(((u - 0.02) / 0.035) ** 2));
      const fold = drawn * 0.045 * (0.6 + 0.6 * Math.sin(u * 34 + z * 5)) * (1 - step(0.25, 0.8, u)), into = press * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / 0.016);
      const lie = under(x, on), y = BED.y + 0.024 + rumple[k] + fold + 0.02 * roll + Math.max(lie * left(x, gone) * (1 - 0.35 * into), Math.min(lie, 0.07)) - (u === 0 ? 0.03 : 0), down = Math.max(0, z - FRONT), wave = Math.sin(x0 * 13 + 2 * Math.sin(x0 * 5));
      pos[k * 3] = x; pos[k * 3 + 1] = down ? BED.y + 0.014 + rumple[k] + fold * 0.5 - down * (1 + 0.06 * wave) : y; pos[k * 3 + 2] = down ? FRONT + 0.012 + down * 0.05 + (0.035 + 0.045 * wave) * step(0, 0.12, down) : z;
    }));
    m.done((k, facing) => { const f = facing(lamp), d = Math.hypot(pos[k * 3] - light[0], (pos[k * 3 + 2] - light[1]) * 1.1); return 0.08 * (0.35 + 0.65 * f * f) + light[2] * f ** 1.6 * Math.exp(-d * d * 5); });
  } };
}
const XR = [-0.925, -0.9, -0.85, -0.78, -0.71, -0.668, -0.63, -0.59, -0.55, -0.5, -0.45, -0.39, -0.33, -0.28, -0.235, -0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18, 0.24, 0.32];
const AR = [0, 0.03, 0.055, 0.08, 0.105, 0.13, 0.155, 0.18, 0.205, 0.23, 0.26, 0.3, 0.37, 0.45, 0.54, 0.63, 0.72, 0.81, 0.89, 0.95, 1], ROUNDS = AR.length - 1;     // (closest by the split)
function shell() {
  const nr = ROUNDS + 1, n = XR.length * nr, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
  XR.forEach((x, i) => { for (let a = 0; a < nr; a++) {
    const k = i * nr + a; uv.set([(x + 0.93) / 1.53, (WOOL + 1 + (SKIN - WOOL - 2) * AR[a]) / PX], k * 2);
    if (i < XR.length - 1 && a < ROUNDS) ix.push(k, k + 1, k + nr, k + nr, k + 1, k + nr + 1);
  } });
  const m = moving(pos, uv, ix);
  return { g: m.g, set({ gone, press, drawn, at: [hx, hz], light, lamp, lit }) {
    const edge = mix(CHIN, DOWN, drawn);
    XR.forEach((x0, i) => {
      const [cy, ry, rz, cz] = at(x0, o4), l = left(x0, gone);
      for (let a = 0; a < nr; a++) {
        const k = i * nr + a, w = AR[a % ROUNDS] * TAU, c = Math.cos(w), s = Math.sin(w), rag = noise((a % ROUNDS) * 3.7 + 2, i * 5.3), dry = (1 + 0.05 * (noise((a % ROUNDS) * 2.1, i * 1.7) - 0.5) + arm(x0, w)) * (1 - 0.2 * step(edge, edge + 0.05, x0));       // (well under the covers)
        // As it goes it folds in, unevenly, like a paper bag: the top comes down on what lies under it.
        const buckle = (1 - l) * (0.03 * noise((a % ROUNDS) * 1.9 + 9, i * 2.3)), d = split(x0, AR[a % ROUNDS]);
        // The lips of the split stand up and curl back, unevenly.
        const flare = 1 + (0.1 + 0.17 * rag) * Math.exp(-(((d - 1.05) / 0.45) ** 2)) * (x0 < -0.45 ? 0.4 : 1);
        let y = cy + ry * c * dry * flare; y = mix(0.012 + buckle + (c > 0 ? 0.02 : 0) + 0.03 * (x0 < -0.66 ? 1 : 0), y, l);
        const z = cz + rz * s * dry * flare * (1 + 0.3 * (1 - l)), into = press * Math.exp(-((x0 - hx) ** 2 + (z - hz) ** 2) / 0.012) * step(0, 0.1, c);
        pos[k * 3] = x0 + (1 - l) * 0.02 * (rag - 0.5); pos[k * 3 + 1] = BED.y + 0.01 + y - 0.085 * into * l; pos[k * 3 + 2] = z;
      }
    });
    // The torch on it from outside; and `lit`, the torch put to the tear: it shines through, brightest by the light, and as far as the head.
    m.done((k, facing) => {
      const f = facing(lamp), x = pos[k * 3], d = Math.hypot(x - light[0], (pos[k * 3 + 2] - light[1]) * 1.1);
      return 0.1 * (0.35 + 0.65 * f * f) + light[2] * f ** 1.4 * Math.exp(-d * d * 5) * (1 - 0.75 * lit) + 1.05 * lit * Math.exp(-Math.abs(x - LIGHT) * 1.6);
    });
  } };
}
// Lit by hand: aGlow. Seen from inside, the shell is dark, unless there is a light in it.
const lamplit = (inside) => ({
  onBeforeCompile(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `${inside ? 'if (!gl_FrontFacing) { diffuseColor.rgb *= vec3(0.15, 0.1, 0.085); totalEmissiveRadiance += diffuseColor.rgb * vec3(7.0, 5.6, 3.0) * max(0.0, vGlow - 0.5); } else' : ''} totalEmissiveRadiance += diffuseColor.rgb * ${inside ? 'mix(vec3(1.0, 0.86, 0.66), vec3(1.25, 0.72, 0.34) * (0.35 + 1.3 * diffuseColor.g), smoothstep(0.3, 0.8, vGlow))' : 'vec3(1.0, 0.86, 0.66)'} * vGlow;`);
  },
  customProgramCacheKey: () => `clue-lamplit${inside ? '-shell' : ''}`,
});

export const hollowShape = {
  lean: 'wall',
  // (The furniture along that wall makes way, and what would stand between them and the bed.)
  clears: (c) => [-1.0, -0.35, 0.35, 1.0].flatMap((x) => [[x, c.edge ? 0.7 : 0, 0.72], [x, c.edge ? 1.6 : 0.9, 0.6]]),
  paint(g) {
    const s = g.createRadialGradient(128, 128, 10, 128, 128, 60); s.addColorStop(0, 'rgba(6,5,6,0.75)'); s.addColorStop(0.6, 'rgba(6,5,6,0.5)'); s.addColorStop(1, 'rgba(6,5,6,0)');
    g.save(); g.translate(0, -104); g.fillStyle = s; g.fillRect(60, 60, 136, 136); g.restore();
  },
  prop(k, P, c) {
    const baked = k.bake('hollowShape', bakeBed), wall = !!c.edge, Z = wall ? 0.18 + 0.05 + BED.d / 2 : 0, K = wall ? 1 : 0.8, G = k.group(P, 0, 0, Z);
    const frame = k.texMat(baked.map, { transparent: false, emissive: '#ffe0b8', emissiveMap: baked.map, emissiveIntensity: 0.1 });
    k.add(G, furniture(), frame).castShadow = true;
    const cloth = covers(), husk = shell();
    k.add(G, cloth.g, k.texMat(baked.map, { transparent: false, ...lamplit(false) })).castShadow = true;
    k.add(G, husk.g, k.texMat(baked.map, { transparent: false, alphaTest: 0.5, ...lamplit(true) })).castShadow = true;
    // (For whoever finds it, in their own metres: x along the wall, z out from it. `close`: where the camera goes, and at what.)
    const spot = (x, y, z) => [x * K, y * K, (z + Z) * K];
    const show = c.show = { beat: null, frame: 'wall', stands: true, hand: [-0.36 * K, BED.y * K], out: (Z + FRONT + 0.06) * K, K, Z, sleeper: spot(-0.5, BED.y + 0.25, 0.06), tear: spot(LIGHT, BED.y + 0.22, 0.07), CHIN, DOWN,
      gone: 0, press: 0, drawn: 0, lit: 0, at: [-0.45, 0], light: [-0.5, 0, 0], zoom: 0, close: { at: spot(-0.25, BED.y + 0.08, 0.04), from: spot(0.36, BED.y + 1.1, 0.42) } };
    const still = { press: 0, drawn: 0, lit: 0, at: [0, 0], light: [0, 0, 0], lamp: [-1.6, 2, 1.1] }, lamp = [-0.1, 1.75, 0.95];
    let was = '';
    return (t) => {
      const own = show.beat === null, s = t % 16, breath = 0.09 * (0.5 - 0.5 * Math.cos(Math.min(s, 7.5) / 2.5 * TAU / 1)), gone = own ? Math.max(breath, step(7, 10, s) * (1 - step(11.5, 15.5, s))) : show.gone;
      const now = own ? { ...still, gone } : { gone, press: show.press, drawn: show.drawn, lit: show.lit, at: show.at, light: show.light, lamp }, key = [gone, now.press, now.drawn, now.lit, ...now.at, ...now.light].map((x) => x.toFixed(3)).join();
      if (key === was) return;
      was = key;
      cloth.set(now); husk.set(now);
      frame.emissiveIntensity = 0.1 + 0.05 * now.light[2];
    };
  },
};
