// WT Drag Marks to the Water (redesigned 2026-12-30). Two heel furrows through wet silt, shallow scuffs where they begin,
// deeper and wetter toward the water, and off the space into it. One heel kicked free for a moment. In the other furrow a
// shoe stands stuck by its heel, full of water; past it the furrow is narrower: a bare heel. Pondweed lies across them.
// Beat: the water rises in the furrows by itself, all along them at once, brims, and sinks away again.
//
// True of every holder (they all take people under): no blood, no track, nothing of what did the dragging.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';
import { GROUNDS } from './pawprints.js';

const W = 8.2, D = 2.5;                    // the patch, metres (drawn at 80%: the whole length of a space); the water is at +x
const SHOE = [0.5, 0.34];                  // where the shoe came off
const bump = (x, at, r) => Math.exp(-(((x - at) / r) ** 2));
// The furrows: where each runs, how wide it is, how deep (0..1).
// Not two rails: they waver, dig in and skid, and twice a heel kicks out sideways and comes back.
const waver = (x, n) => 0.20 * (fbm(x * 0.75 + n, n, 2) - 0.5) + 0.07 * (noise(x * 3.1, n) - 0.5);
const dig = (x, n) => 0.72 + 0.56 * noise(x * 1.9 + n, n * 3);
const FURROWS = [
  { z: (x) => 0.24 + waver(x, 7) + 0.12 * bump(x, 0.35, 0.4) - 0.10 * bump(x, 2.1, 0.4), w: (x) => mix(0.105, 0.064, step(0.42, 0.62, x)) * dig(x, 4), d: (x) => step(-3.1, -0.4, x) * (1 - 0.8 * step(0.22, 0.06, Math.abs(x - 2.75))) },
  { z: (x) => -0.24 + waver(x, 19) - 0.26 * bump(x, -0.35, 0.28) - 0.10 * bump(x, 1.5, 0.3), w: (x) => 0.092 * dig(x, 11), d: (x) => step(-2.4, 0, x) * (1 - 0.97 * step(0.3, 0.1, Math.abs(x + 0.95))) },
];

function sculpt(x, z) {
  const tongue = fbm(x * 1.2 + 31, z * 1.6 + 3, 4) - 0.5, wet = step(-3.6, 1.5, x);
  const m = 0.2 + 0.75 * wet - Math.abs(z) / (0.8 + 0.35 * wet) + tongue * 1.1;       // above 0: silt
  let sink = 0, rim = 0;
  for (const f of FURROWS) {
    const d = f.d(x), off = Math.abs(z - f.z(x)) / f.w(x) + (fbm(x * 6, z * 6, 2) - 0.5) * 0.7;
    sink = Math.max(sink, (1 - step(0.45, 1.05, off)) * d);
    rim = Math.max(rim, Math.exp(-(((off - 1.45) / 0.38) ** 2)) * d * (0.45 + 0.8 * fbm(x * 5 + 9, z * 5, 2)));   // what the heels pushed up
  }
  const bank = Math.max(step(0, 0.4, m), 0.4 * Math.max(sink, rim));
  let h = 0.006 + bank * (0.045 + 0.03 * fbm(x * 1.6, z * 1.6, 2) + 0.02 * (fbm(x * 6, z * 6, 3) - 0.5) + 0.045 * rim * (1 - sink));
  // Drawn-out streaks in the furrow's bed, the way they were pulled.
  h = mix(h, 0.012 + 0.012 * noise(x * 1.5, z * 42), sink * 0.92);
  const edge = step(0, 0.18, x + W / 2) * step(0, 0.06, W / 2 - x) * step(0, 0.15, D / 2 - Math.abs(z));
  return { h, sink, rim, wet, a: Math.max(step(0, 0.4, m) * mix(0.25, 0.96, wet), step(0.05, 0.5, sink) * mix(0.55, 0.96, wet)) * edge };
}
const SILT = lin('#40372c'), WET = lin('#211b15'), PALE = lin('#665845');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function surface(x, z, s, dent) {
  const grain = fbm(x * 14, z * 14, 2);
  let c = lerp3(WET, SILT, clamp01(0.4 + grain * 0.7 - dent * 8 - 0.25 * s.wet));
  c = lerp3(c, PALE, clamp01(-dent * 22 - 0.1) * 0.55);
  c = c.map((n) => n * (1 - 0.6 * clamp01(dent * 15)) * (0.86 + 0.28 * grain));
  // How soon the water comes to it: the bed first, a little sooner nearer the water.
  const flood = s.sink < 0.08 ? 0 : clamp01(s.sink * mix(0.35, 1, step(-2.4, -0.4, x)) * mix(0.78, 1, step(-2.6, 3.4, x)) - 0.10 * noise(x * 4, z * 9));
  return { c, wet: clamp01(0.12 + 0.22 * s.wet + (grain - 0.5) * 0.3), a: s.a, flood };
}
const LOW = 0.16, FULL = 0.86;             // the water's level (reliefMaterial's uLevel)
const level = (s) => mix(LOW, FULL, step(2, 4.6, s) * (1 - step(6.4, 9.6, s)));

// The shoe, laced and worn, its toe toward where they came from and up; the weed.
function lost() {
  const pos = [], col = [], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const tri = (a, b, c, hex) => { tint.set(hex); for (const p of [a, b, c]) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b); } };
  const quad = (a, b, c, d, hex) => { tri(a, b, c, hex); tri(a, c, d, hex); };
  M.makeRotationFromEuler(new THREE.Euler(0.16, Math.PI - 0.2, 0.36, 'YXZ')).scale(new THREE.Vector3(1.25, 1.25, 1.25)).setPosition(SHOE[0] + 0.14, 0.0, SHOE[1] + 0.02);
  // Slices from heel to toe: [along, half width, height, open].
  const L = [[0, 0.03, 0.15, 1], [0.02, 0.062, 0.165, 1], [0.09, 0.072, 0.16, 1], [0.16, 0.068, 0.145, 1], [0.21, 0.07, 0.125, 0], [0.28, 0.08, 0.098, 0], [0.36, 0.078, 0.08, 0], [0.415, 0.055, 0.062, 0], [0.435, 0.02, 0.045, 0]];
  const N = 5, ring = ([x, w, h, open], side) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return open ? [x, 0.025 + h * t, side * w * (1 - 0.22 * t * t)] : [x, 0.025 + h * Math.sin(t * Math.PI / 2), side * w * Math.cos(t * Math.PI / 2) ** 0.7]; });
  for (const side of [-1, 1]) {
    for (let j = 0; j < L.length - 1; j++) {
      const a = ring(L[j], side), b = ring(L[j + 1], side);
      for (let i = 0; i < N; i++) quad(a[i], b[i], b[i + 1], a[i + 1], i === 0 ? '#33241a' : j > 5 ? '#8a6242' : (i + j) % 3 ? '#6b4830' : '#5e3f2b');
      const s0 = [L[j][0], 0, side * (L[j][1] + 0.01)], s1 = [L[j + 1][0], 0, side * (L[j + 1][1] + 0.01)];
      quad(s0, s1, [s1[0], 0.028, s1[2]], [s0[0], 0.028, s0[2]], '#120d0a');                          // the welt
    }
    for (let j = 0; j < 4; j++) quad([L[j][0], 0.12, 0], [L[j + 1][0], 0.12, 0], [L[j + 1][0], 0.12, side * L[j + 1][1] * 0.86], [L[j][0], 0.12, side * L[j][1] * 0.86], '#1c2628');   // the water in it
    const lace = (x0, x1, z1) => quad([x0, 0.02, side * 0.075], [x0 + 0.012, 0.02, side * 0.075], [x1 + 0.012, 0.004, side * z1], [x1, 0.004, side * z1], '#c0b391');
    quad([0.2, 0.142, side * 0.045], [0.212, 0.142, side * 0.045], [0.212, 0.03, side * 0.086], [0.2, 0.03, side * 0.086], '#c0b391'); lace(0.2, 0.25 + side * 0.03, 0.19);
  }
  for (let i = 0; i < 3; i++) { const x = 0.215 + i * 0.028, y = 0.153 - i * 0.011; quad([x, y, -0.04], [x + 0.01, y, -0.04], [x + 0.014, y, 0.04], [x + 0.004, y, 0.04], '#c0b391'); }
  quad([0.17, 0.135, -0.04], [0.215, 0.145, -0.035], [0.215, 0.145, 0.035], [0.17, 0.135, 0.04], '#4d3524'); quad([0.17, 0.135, -0.04], [0.17, 0.135, 0.04], [0.125, 0.215, 0.032], [0.125, 0.215, -0.032], '#4d3524');   // its tongue
  M.identity();
  for (const [x0, z0, turn, len, bend] of [[1.3, 0.62, -2.3, 1.1, 0.9], [1.42, 0.55, -2.05, 0.8, -0.7], [2.5, -0.55, 1.9, 1.0, 0.8], [2.62, -0.62, 2.4, 0.7, -0.9], [3.0, 0.05, 0.3, 0.9, 0.7], [-0.5, -0.55, 1.2, 0.6, 1.2]]) {
    let x = x0, z = z0, a = turn, last = null;
    for (let i = 0; i <= 7; i++) {
      const w = 0.026 * (1 - (i / 7) ** 3) + 0.003, y = sculpt(x, z).h + 0.022, now = [[x - Math.sin(a) * w, y, z + Math.cos(a) * w], [x + Math.sin(a) * w, y + 0.006, z - Math.cos(a) * w]];
      if (last) quad(last[0], now[0], now[1], last[1], i % 2 ? '#26331c' : '#1d2a18');
      last = now; a += bend * len / 7 + 0.5 * Math.sin(i * 2.1 + x0); x += Math.cos(a) * len / 7; z += Math.sin(a) * len / 7;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
const XS = Array.from({ length: 47 }, (_, i) => (i / 46 - 0.5) * W), ZS = [-1.25, -0.8, -0.5, -0.38, -0.3, -0.2, -0.1, 0.08, 0.2, 0.28, 0.38, 0.5, 0.8, 1.25];

export const dragMarks = {
  along: true,   // (with no water near, along the street)
  paint(g, r) {  // the damp round it, more toward the water
    for (let k = 0; k < 18; k++) {
      const x = 40 + Math.sqrt(r()) * 200, z = 128 + (r() - 0.5) * 40, q = 16 + r() * 16 + x * 0.05, gr = g.createRadialGradient(x, z, 0, x, z, q);
      gr.addColorStop(0, 'rgba(12,12,11,0.24)'); gr.addColorStop(1, 'rgba(12,12,11,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, z, q, 0, Math.PI * 2); g.fill();
    }
  },
  prop(k, P, c) {
    const baked = k.bake('dragMarks', () => bakeRelief({ w: W, d: D, sample: sculpt, surface, flood: true }));
    const mat = k.ground(reliefMaterial(baked, { tint: new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1])), shine: 0.34, flood: '#1c2628' }));
    k.lay(P, reliefGeometry(baked, { xs: XS, zs: ZS, sample: sculpt, alpha: (x, z) => sculpt(x, z).a }), mat).receiveShadow = true;
    k.lay(P, lost(), k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#2a221a', emissiveIntensity: 0.5 }))).castShadow = true;
    const u = mat.userData.beat, K = c.size ?? 0.8, spot = (x, z) => [x * K, z * K];
    // (For whoever finds it: where they can kneel: short of the shoe, or of a bit of furrow; the shoe; a light on it.)
    const show = c.show = { beat: null, frame: 'trail', prints: [spot(SHOE[0] - 0.42, SHOE[1]), spot(-0.9, FURROWS[0].z(-0.9)), spot(1.2, FURROWS[0].z(1.2))], last: spot(W / 2, 0),
      light(along, right, a) { u.uTorch.value.set(along / K, right / K, a); u.uLamp.value.set(-0.72, 0, 0.69); } };
    return (t) => { u.uLevel.value = level(show.beat ?? t % 11); };
  },
};
