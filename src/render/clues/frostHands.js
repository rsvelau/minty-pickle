// CS Frost That Won't Melt (redesigned 2026-12-31). Frost grown over the inside of one of the board's own windows, off the sill, down the
// wall and over the floor. Whoever lives here tried to be rid of it: an old paraffin stove dragged right up to the glass and lit, a kettle
// boiled on it, a scraper; what they scraped off lies in a heap beside the stove, as dry as when it fell. In the frost are the prints of
// hands, long in the finger, all of them put to the glass from outside, and some of them higher than anybody could reach.
// Beat: the stove clears a patch of the glass; then the frost feathers back over it, and the prints in it are where they were.
// Being found (the designer's scene, 2026-12-31): they had scraped it all off but for one print, and a little frost round it. A finger laid
// on that, and it is over the whole window again, and every hand in it (`show.spread`).
//
// True of every holder: the cold of something dead, or starved, that has been at the window, and wanted to be let in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { holeIn } from '../brokenGlass.js';
import { clamp01, mix, noise, step } from './relief.js';
import { parts } from './parts.js';

const PX = 512, TILE = 1.05, PRINTS = { w: 1.4, y0: 0.7, h: 1.86 }, SPOT = [0.02, 1.43];
// The board's window (render/board.js), metres: the wall's face, the glass's, the rail's; how wide, and the heights of sill, rail and top.
const FACE = 0.18, GLASS = 0.071, RAIL = 0.166, WIDE = 3.15, SILL = 0.6, RAIL_TOP = 0.72, TOP = 2.6;
const texture = (data) => { const map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; return map; };

// Frost as it grows, in feathers off one another, to be laid edge to edge. r: how thick; g: its light and shade; b: where it glitters.
function bakeFrost() {
  const data = new Uint8Array(PX * PX * 4), map = texture(data), H = new Float32Array(PX * PX);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dot = (x, y, r, h) => { for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) { const d = Math.hypot(i, j) / r; if (d >= 1) continue; const o = ((Math.round(y) + j) & (PX - 1)) * PX + ((Math.round(x) + i) & (PX - 1)); H[o] = Math.max(H[o], h * (1 - 0.6 * d)); } };
  function* grow() {
    const barb = (x, y, a, l, h, deep) => { const bend = (rnd() - 0.5) * 0.012; for (let s = 0; s < l; s++) { const u = s / l; dot(x, y, 1 + 1.6 * (1 - u) * (deep ? 1 : 0.4), h * (1 - 0.55 * u)); if (deep && s % 7 === 3) for (const w of [-1, 1]) barb(x, y, a + w * 1.02, l * (0.42 - 0.12 * deep + 0.08 * rnd()) * Math.sin(Math.PI * (0.15 + 0.8 * u)), h * 0.86, deep - 1); a += bend; x += Math.cos(a); y += Math.sin(a); } };
    for (let i = 0; i < 46; i++) { barb(rnd() * PX, rnd() * PX, rnd() * 6.283, 80 + rnd() * 120, 0.62 + 0.38 * rnd(), 2); yield; }
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = j * PX + i, h = H[o], dx = H[j * PX + ((i + 1) & (PX - 1))] - H[j * PX + ((i - 1) & (PX - 1))], dy = H[((j + 1) & (PX - 1)) * PX + i] - H[((j - 1) & (PX - 1)) * PX + i];
        data[o * 4] = 255 * clamp01(0.12 + 0.88 * h); data[o * 4 + 1] = 255 * clamp01(0.36 + 0.36 * h - 0.4 * dx - 0.42 * dy); data[o * 4 + 2] = noise(i * 0.71 + 3, j * 0.73) > 0.9 && h > 0.3 ? 255 : 0; data[o * 4 + 3] = 255;
      }
      if (j % 32 === 31) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: grow() };
}

// A hand laid flat: its pads and the joints of its fingers, each [x, y, r, x, y, r] in metres, up its own way. `long`: its fingers.
const hand = (s, long, way = 0) => {      // (`way`: how its fingers happen to lie)
  const out = [[-0.022, -0.056, 0.017, -0.034, -0.02, 0.022], [-0.034, -0.02, 0.022, -0.031, 0.004, 0.014], [0.018, -0.056, 0.016, 0.028, -0.024, 0.0175], [0.028, -0.024, 0.0175, 0.032, 0.006, 0.0125], [-0.012, -0.061, 0.012, 0.01, -0.062, 0.012],
    [-0.033, 0.021, 0.0125, -0.011, 0.031, 0.0135], [-0.011, 0.031, 0.0135, 0.013, 0.029, 0.013], [0.013, 0.029, 0.013, 0.033, 0.016, 0.0115], [-0.045, -0.026, 0.0145, -0.064, 0.002, 0.0105], [-0.066, 0.007, 0.0102, -0.081, 0.035, 0.0085], [-0.081, 0.035, 0.0088, -0.084, 0.042, 0.0078]];
  for (const [x, l, a0] of [[-0.033, 0.07, 0.17], [-0.011, 0.08, 0.04], [0.012, 0.075, -0.06], [0.033, 0.058, -0.2]]) { const a = a0 * (way ? 0.7 + 1.1 * noise(way, 4) : 1.25) + (way ? 0.34 * (noise(way + x * 90, 8) - 0.5) : 0);
    for (const [u, v, r] of [[0.16, 0.4, 0.0088], [0.52, 0.7, 0.0078], [0.86, 0.97, 0.0086]]) { const at = (k) => [x - Math.sin(a) * l * long * k, 0.04 + Math.cos(a) * l * long * k]; out.push([...at(u), r, ...at(v), r * 0.92]); } }
  return out.map((c) => c.map((v) => v * s));
};
// [x from the middle of it all, y, its lean, 1 or -1: which hand, how far it was dragged down]
const OLD = [[-0.47, 1.14, 0.55, 1, 0], [-0.3, 1.66, 0.22, 1, 0.3], [-0.14, 1.75, -0.02, 1, 0], [0.4, 1.63, -0.5, -1, 0.44], [0.33, 1.2, -0.75, -1, 0], [-0.55, 1.47, 0.8, 1, 0.24], [0.13, 1.04, 0.2, -1, 0], [-0.17, 0.93, 1.05, 1, 0],
  [0.52, 1.33, -0.3, -1, 0], [-0.36, 2.0, 0.35, 1, 0.5], [0.2, 1.93, -0.25, -1, 0.26], [0.32, 1.99, -0.1, -1, 0], [-0.11, 2.36, 0.12, 1, 0], [0.12, 2.42, -0.3, -1, 0.3], [-0.55, 2.33, 0.6, 1, 0], [0.47, 0.9, 1.3, -1, 0], [0.56, 2.3, -0.7, -1, 0], [-0.4, 1.22, 0.3, 1, 0], [-0.02, 1.98, 0.5, 1, 0], [0.27, 0.86, -0.3, -1, 0]];
// Those in the panes beside it, the same way.
const MORE = Array.from({ length: 20 }, (_, i) => { const n = (k) => noise(i * 7.31 + k * 13.7, k * 3.1 + 5); return [-0.5 + (i % 4) * 0.33 + 0.2 * (n(1) - 0.5), 0.9 + Math.floor(i / 4) * 0.36 + 0.26 * (n(2) - 0.5), 1.7 * (n(3) - 0.5), n(4) > 0.5 ? 1 : -1, n(5) > 0.62 ? 0.2 + 0.3 * n(6) : 0]; }).filter((_, i) => i % 7 !== 3);
// The prints. r: those round the one; g: that one; b: those in the panes on either side.
function bakePrints() {
  const data = new Uint8Array(PX * PX * 4).fill(0), map = texture(data), sx = PRINTS.w / PX, sy = PRINTS.h / PX;
  const stamp = (caps, cx, cy, lean, side, ch, value, reach) => {
    const c = Math.cos(lean), n = Math.sin(lean), i0 = Math.max(0, Math.floor((cx - reach + PRINTS.w / 2) / sx)), i1 = Math.min(PX - 1, Math.ceil((cx + reach + PRINTS.w / 2) / sx)), j0 = Math.max(0, Math.floor((cy - reach - PRINTS.y0) / sy)), j1 = Math.min(PX - 1, Math.ceil((cy + reach - PRINTS.y0) / sy));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const X = (i + 0.5) * sx - PRINTS.w / 2 - cx, Y = (j + 0.5) * sy + PRINTS.y0 - cy, x = (X * c + Y * n) * side, y = Y * c - X * n; let d = 9;
      for (const [a, b, r, e, f, q] of caps) { const u = e - a, v = f - b, t = clamp01(((x - a) * u + (y - b) * v) / (u * u + v * v)); const h = Math.hypot(x - a - u * t, y - b - v * t) - mix(r, q, t), m = Math.max(0, 0.009 - Math.abs(h - d)) / 0.009; d = Math.min(d, h) - m * m * 0.00225; }      // (flesh: one runs into the next)
      const k = value(1 - step(-0.004, 0.0045, d + 0.004 * (noise(X * 160 + cx * 70, Y * 160 + cy * 50) - 0.5) + 0.007 * (noise(X * 48 + cy * 90, Y * 48 + cx * 60) - 0.5)), x, y), o = (j * PX + i) * 4 + ch; if (k > 0) data[o] = Math.max(data[o], 255 * k);
    }
  };
  function* put() {
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    for (const [ch, list] of [[0, OLD], [2, MORE]]) for (const [x, y, lean, side, drag] of list) {
      const size = 1.02 + 0.3 * noise(x * 40, y * 30), caps = hand(size, 1.35 + 0.35 * noise(y * 31, x * 17), x * 37 + y * 11);
      stamp(caps, x, y, lean, side, ch, (k, u, v) => k * (0.52 + 0.48 * noise(y * 23, x * 23)) * (1 - 0.55 * step(0.45, 0.8, noise(u * 34 + x * 50, v * 34 + y * 50))), 0.26); yield;
      if (drag) { stamp(caps.filter((_, i) => i > 10 && (i - 11) % 3 === 2).map(([a, b, r]) => { const c = Math.cos(lean), n = Math.sin(lean), X = (a * c * side - b * n), Y = (a * side * n + b * c); return [X, Y, r * 0.8, X + 0.02 * side, Y - drag, r * 0.35]; }), x, y, 0, 1, ch, (k, _x, v) => k * 0.8 * clamp01(1 + (v - 0.1) / (drag + 0.05)), 0.24 + drag); yield; }
    }
    stamp(hand(1.22, 1.9), ...SPOT, -0.05, -1, 1, (k) => k, 0.36);
    map.needsUpdate = true;
  }
  return { map, work: put() };
}

// The stove, the kettle on it, the can, the scraper, and the scrapings; and the ice along the sill. `sx`: where the stove is.
function things(sx, cx) {
  const k = parts([1, 0.97, 0.92]), BLACK = '#3b3836', RUST = '#5a4030', TIN = '#77736b', ICE = '#c3d8ec', z = 0.66;
  for (const a of [0.5, 2.6, 4.7]) k.rod([sx + 0.17 * Math.cos(a), 0, z + 0.17 * Math.sin(a)], [sx + 0.12 * Math.cos(a), 0.09, z + 0.12 * Math.sin(a)], 0.014, RUST, 4);
  k.rod([sx, 0.07, z], [sx, 0.2, z], 0.17, RUST, 14, 0.165); k.rod([sx, 0.2, z], [sx, 0.24, z], 0.13, TIN, 12); k.rod([sx, 0.24, z], [sx, 0.62, z], 0.138, BLACK, 14, 0.13); k.rod([sx, 0.62, z], [sx, 0.67, z], 0.15, RUST, 14, 0.12);
  k.ring(0.152, 0.007, [sx, 0.21, z], TIN, 16); for (const s of [-1, 1]) k.rod([sx + s * 0.16, 0.56, z], [sx + s * 0.19, 0.33, z + 0.1], 0.005, TIN, 3);
  for (const a of [-0.45, -0.08, 0.29, 0.66, 1.03]) k.rod([sx + 0.146 * Math.sin(a), 0.305, z + 0.146 * Math.cos(a)], [sx + 0.146 * Math.sin(a), 0.495, z + 0.146 * Math.cos(a)], 0.0045, BLACK, 3);
  // The kettle.
  k.rod([sx, 0.67, z], [sx, 0.77, z], 0.1, TIN, 12, 0.075); k.rod([sx, 0.77, z], [sx, 0.795, z], 0.05, BLACK, 9, 0.02); k.rod([sx + 0.08, 0.7, z], [sx + 0.16, 0.79, z + 0.02], 0.018, TIN, 5, 0.01);
  for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.49, b = a + 0.49; k.rod([sx + 0.085 * Math.cos(a), 0.77 + 0.09 * Math.sin(a), z], [sx + 0.085 * Math.cos(b), 0.77 + 0.09 * Math.sin(b), z], 0.007, BLACK, 4); }
  k.box(0.17, 0.26, 0.09, [sx - 0.36, 0.13, 0.52], [0, 0.4, 0], RUST); k.rod([sx - 0.31, 0.26, 0.5], [sx - 0.3, 0.3, 0.5], 0.018, TIN, 6);
  k.box(0.1, 0.006, 0.075, [cx - 0.24, 0.05, 0.72], [0.1, 0.5, 0.05], TIN); k.rod([cx - 0.2, 0.05, 0.75], [cx - 0.09, 0.02, 0.83], 0.012, '#7a5a3a', 5);
  // What they scraped off: shavings and flakes, heaped where the heat falls on them.
  for (let i = 0; i < 42; i++) { const a = i * 2.4, r = 0.25 * Math.sqrt(i / 42), h = 0.1 * (1 - r / 0.25), s = 0.02 + 0.03 * noise(i * 3.7, 5); k.box(s * 2.1, s * 0.5, s * 1.2, [cx - 0.36 + r * Math.cos(a) * 1.2, 0.012 + h * noise(i * 1.9, 2), 0.42 + r * Math.sin(a) * 0.72], [noise(i, 1) * 2 - 1, a, noise(i, 7) * 2 - 1], ICE); }
  k.rod([cx - 0.36, 0, 0.42], [cx - 0.36, 0.07, 0.42], 0.22, ICE, 9, 0.07);
  const low = k.done(), ice = parts([0.94, 1, 1.06]);
  for (let i = 0; i < 30; i++) { const x = cx - 1.35 + 2.7 * ((i * 0.618) % 1), l = (0.05 + 0.17 * noise(i * 5.3, 3) ** 2 * 1.6) * (1 - 0.6 * Math.abs(x - cx) / 1.4); if (Math.abs(x) < WIDE) ice.rod([x, SILL - 0.006, FACE + 0.006], [x + 0.004, SILL - l, FACE + 0.012], 0.011 + 0.03 * l, ICE, 5, 0.001); }
  return [low, ice.done()];
}
const haze = () => { const N = 48, data = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const q = Math.min(1, Math.hypot((i % N) - 23.5, (i / N | 0) - 23.5) / 23), v = 255 * (1 - q) ** 2; data.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { map: t, work: [][Symbol.iterator]() }; };

export const frostHands = {
  on: 'window',
  glow: true,
  clears: (c) => { const { u } = holeIn(c.variant); return [-1.25, -0.85, -0.4, 0, 0.4].flatMap((x) => [[u + x, 0.4, 0.55], [u + x, 1.1, 0.5]]); },
  paint() {},
  prop(k, P, c) {
    const W = c.wall, cx = holeIn(c.variant).u, sx = cx - 0.86, frost = k.bake('frostHands', bakeFrost), prints = k.bake('frostHands-prints', bakePrints), f = (x) => x.toFixed(3);
    const u = { uTile: { value: frost.map }, uPrints: { value: prints.map }, uMid: { value: cx }, uStove: { value: sx }, uMelt: { value: 0 }, uFire: { value: 1 }, uSpread: { value: 1 }, uTorch: { value: new THREE.Vector3() } };
    // One frost over glass, wall and floor: `aOn` is where a spot is on it, across and up, the floor running on down from the wall's foot.
    const mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: '#ffffff', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOn; varying vec2 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = aOn;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vOn; uniform sampler2D uTile, uPrints; uniform float uMid, uStove, uMelt, uFire, uSpread; uniform vec3 uTorch; vec3 frostGlow;`)
        .replace('#include <map_fragment>', `
        vec3 T = texture2D(uTile, vOn / ${f(TILE)}).rgb; float wide = texture2D(uTile, vOn / 5.3 + 0.37).r, n = T.r;
        float far = length(vec2((vOn.x - uMid) / mix(2.3, 3.5, smoothstep(0.4, 1.2, vOn.y)), (vOn.y - 1.0) / (vOn.y > 1.0 ? 3.2 : 2.15))) + (wide - 0.4) * 0.42;
        vec2 hot = (vOn - vec2(uStove, 1.05)) / vec2(0.46, 0.6); float melt = uMelt * exp(-dot(hot, hot));
        // How far it has run from the one print, racing along its own feathers.
        float run = length((vOn - vec2(uMid + ${f(SPOT[0])}, ${f(SPOT[1] + 0.05)})) * vec2(1.25, 1.0)) - (n - 0.4) * (0.12 + 0.9 * uSpread * (1.0 - uSpread) * 2.0) + (wide - 0.35) * 0.16, reached = mix(0.27, 6.5, uSpread * uSpread * (0.35 + 0.65 * uSpread));
        float cover = min(1.0 - smoothstep(0.5, 1.02, far), 1.0 - smoothstep(reached - 0.12, reached + 0.06, run)) - 1.75 * melt;
        float a = smoothstep(0.0, 0.32, cover * 1.25 + n - 0.95) * (0.86 + 0.14 * n);
        float pane = floor((vOn.x - uMid) / ${f(PRINTS.w)} + 0.5); vec2 e = vec2((vOn.x - uMid) / ${f(PRINTS.w)} + 0.5 - pane, (vOn.y - ${f(PRINTS.y0)}) / ${f(PRINTS.h)});
        if (pane < 0.0) e.x = 1.0 - e.x;
        vec3 h = (e.y > 0.0 && e.y < 1.0) ? texture2D(uPrints, e).rgb : vec3(0.0);
        float print_ = abs(pane) < 0.5 ? max(h.r, h.g) : abs(pane) < 1.5 ? h.b : 0.0, rim = 4.0 * print_ * (1.0 - print_);
        // (Under a hand it is wet, and dark: lit glass or black, what shows is the print.)
        float bare = print_; a *= 1.0 - 0.12 * print_;
        vec3 ice = vec3(0.60, 0.72, 0.84) * (0.10 + 1.25 * T.g * (0.55 + 0.8 * wide) + 0.3 * rim) * (1.0 - 0.96 * bare);
        a = min(1.0, a + 0.22 * rim * a);
        vec2 s = vOn - vec2(uStove, 0.42); float warm = uFire * 0.42 / (0.5 + 3.2 * dot(s, s)); vec2 b = vOn - uTorch.xy; float beam = uTorch.z * exp(-dot(b, b) * 5.5);
        frostGlow = ice * (vec3(0.055, 0.068, 0.085) + vec3(1.0, 0.42, 0.13) * warm + vec3(0.85, 0.92, 1.0) * beam * 0.62 + vec3(0.5, 0.7, 1.0) * 0.5 * uSpread * (1.0 - uSpread) * 4.0 * smoothstep(reached - 0.5, reached, run)) + vec3(0.9, 0.95, 1.0) * T.b * (1.0 - bare) * (beam * 0.9 + 0.05 + 0.25 * warm);
        if (vOn.y < 0.0) { a *= 0.62; frostGlow += ice * 0.10; }      // (thin, on the floor)
        diffuseColor = vec4(ice * 0.95, a);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = frostGlow;');
    };
    mat.customProgramCacheKey = () => 'clue-frost'; k.ground(mat);
    const sheet = (y0, y1, z0, z1, nx = 1, on = (y) => y) => { const g = new THREE.PlaneGeometry(WIDE * 2, 1, nx, z1 > z0 && y0 === y1 ? 3 : 1), p = g.attributes.position, at = [], nor = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, y = mix(y0, y1, v), z = mix(z0, z1, v); p.setXYZ(i, p.getX(i), y, z); if (y0 === y1) nor.setXYZ(i, 0, 1, 0); at.push(p.getX(i), on(y, z)); } g.setAttribute('aOn', new THREE.Float32BufferAttribute(at, 2)); return g; };
    const pane = k.add(W, mergeGeometries([sheet(SILL, TOP, GLASS, GLASS), sheet(RAIL_TOP + 0.002, RAIL_TOP + 0.002, GLASS, RAIL, 1, () => RAIL_TOP), sheet(SILL, RAIL_TOP, RAIL, RAIL)]), mat);
    pane.castShadow = false; pane.renderOrder = 4;
    k.lay(P, sheet(0, 0, FACE, FACE + 1.35, 8, (_y, z) => FACE - z), mat);
    const [low, ice] = things(sx, cx), solid = { transparent: false, vertexColors: true, onBeforeCompile(sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor * 0.10;'); }, customProgramCacheKey: () => 'clue-frost-things' };
    k.add(P, low, k.own('#ffffff', solid)).castShadow = true;
    const foot = c.foot = k.group(W), iced = new THREE.BufferGeometry(), at = ice.attributes.position;      // (render/discoveries.js: out on the stone, where there is stone)
    iced.setAttribute('position', at); iced.setAttribute('normal', ice.attributes.normal); iced.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.count * 2), 2)); iced.setAttribute('aOn', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i)]).flat(), 2));
    const skirt = k.add(foot, mergeGeometries([sheet(0, SILL, FACE + 0.006, FACE + 0.006), sheet(SILL + 0.004, SILL + 0.004, FACE - 0.1, FACE + 0.007, 1, () => SILL), iced].map((g) => (g.index ? g.toNonIndexed() : g))), mat);
    skirt.castShadow = false; skirt.renderOrder = 4;
    // The fire, behind its little window; and its light over the floor, and the heap.
    const fire = k.flat('#ff8a30'), glow = k.ground(new THREE.MeshBasicMaterial({ map: k.bake('frostHands-haze', haze).map, color: '#ff7a28', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    k.add(P, new THREE.CylinderGeometry(0.139, 0.139, 0.17, 7, 1, true, -0.55, 1.75), fire, sx, 0.4, 0.66).castShadow = false;
    const pool = k.lay(P, new THREE.PlaneGeometry(1.7, 1.5, 4, 4).rotateX(-Math.PI / 2).translate(sx + 0.1, 0.01, 0.98), glow); pool.renderOrder = 5;
    // (For whoever finds it. `spread`: how far it has run from the one print, 0 to 1; `melt`; `beam`: x, y on the frost, and how bright, and how wide.)
    const show = c.show = { beat: null, frame: 'wall', hand: [cx + SPOT[0] - 0.14, SPOT[1]], out: FACE, stove: [sx, 0.45, 0.66], spot: [cx + SPOT[0], SPOT[1], GLASS], high: [cx + 0.3, 2.25, GLASS], over: [cx + 1.3, 1.6, GLASS], melt: 0, spread: 1, beam: [0, 0, 0], zoom: 0,
      close: { at: [cx - 0.04, 1.47, GLASS + 0.1], from: [cx + 0.68, 1.6, 0.5] } };
    return (t) => {
      const own = show.beat === null, s = t % 15, fl = 0.86 + 0.14 * noise(t * 5, 3) + 0.05 * Math.sin(t * 17) * noise(t * 2, 9);
      u.uMelt.value = own ? step(1, 6, s) * (1 - step(7.5, 12, s)) : show.melt; u.uSpread.value = own ? 1 : show.spread; u.uTorch.value.set(...(own ? [0, 0, 0] : show.beam));
      u.uFire.value = fl; fire.color.set('#ff7a22').multiplyScalar(0.75 + 0.75 * fl); glow.opacity = 0.34 * fl;
    };
  },
};
