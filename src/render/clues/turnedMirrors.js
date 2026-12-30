// IR Mirrors Turned to the Wall (redesigned 2026-12-30). Every mirror in the house hung with its back to the room: old
// boards, torn brown paper, twisted cord; one too tall to hang, leant on its face; one put face down on the floor. The plaster
// is clawed raw round every hook, by somebody in a hurry. Turned round, the glass is black with age, and scratched out where a face would be.
// Beat: the oval one, on a cord twisted by the turning, comes slowly round, shows the edge of its glass, and goes back.
//
// True of every holder: somebody couldn't bear what the glass showed. It never says what that was: no figure in it but whoever
// looks, and no face.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, HALF = PX / 2, TAU = Math.PI * 2, FACE = 0.18;
const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.min(1, x) ** (1 / 2.4) - 0.055);
const CORD = '#8d7850', IRON = '#2b2522', EDGE = '#b9b29c', PLAIN = [CORD, IRON, EDGE];

// Scratches: strokes of four nails, laid into a square mask. `put(rnd, stroke)` for each stroke: from x, y (0..1), its way, length, how hard.
function clawed(strokes) {
  const mask = new Float32Array(HALF * HALF);
  for (const [x, y, way, len, hard, gap] of strokes) for (let n = 0; n < 4; n++) {
    const nail = hard * (n === 0 || n === 3 ? 0.7 : 1), off = (n - 1.5) * gap, late = 0.12 * noise(n * 7 + x * 40, y * 30), steps = Math.ceil(len * HALF * 1.6);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; if (t < late) continue;
      const a = way + 0.5 * (t - 0.5) * (noise(x * 50, y * 50) - 0.5) * 2, px = (x + Math.cos(a) * len * t - Math.sin(a) * off + 0.006 * (noise(t * 14, n + x * 90) - 0.5)) * HALF, py = (y + Math.sin(a) * len * t + Math.cos(a) * off) * HALF;
      const w = nail * (1.9 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) ** 0.6), r = Math.ceil(w + 1);
      if (noise(t * 22 + n * 5, x * 70 + y * 30) > 0.95) continue;      // (it skips)
      for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
        const X = Math.round(px) + k, Y = Math.round(py) + j; if (X < 1 || Y < 1 || X > HALF - 2 || Y > HALF - 2) continue;
        const v = clamp01(w + 0.5 - Math.hypot(X - px, Y - py)), o = Y * HALF + X; if (v > mask[o]) mask[o] = v;
      }
    }
  }
  return mask;
}
function random(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

// One picture: a backing board top left, brown paper under it; the glass top right; the clawed plaster under that (the only part with holes); and
// along the foot, gilt, and the plain things.
function bakeMirrors() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const PINE = lin('#6e4f33'), PALE = lin('#9a7c58'), DARK = lin('#22150d'), TIDE = lin('#3a2817'), MOULD = lin('#6f7566'), LABEL = lin('#bfae88'), INK = lin('#2a211b'), PAPER = lin('#7d6242'), SCUFF = lin('#a58a63'), TAPE = lin('#5b4327');
  const GILT = lin('#7d6433'), BOLE = lin('#5e2a1a'), GESSO = lin('#c4b795'), SILVER = lin('#56595c'), ROT = lin('#0b0a0c'), FOX = lin('#4b3018'), BARE = lin('#b3a98f'), PLASTER = lin('#cfc4ae'), UNDER = lin('#6d5d4b'), plain = PLAIN.map(lin);
  const to = (a, b, t) => { const k = clamp01(t); return k ? [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)] : a; };
  const nails = (x, y) => { let d = 9; for (let i = 0; i < 5; i++) for (const [u, v] of [[0.06, 0.1 + i * 0.2], [0.94, 0.1 + i * 0.2], [0.1 + i * 0.2, 0.05], [0.1 + i * 0.2, 0.95]]) d = Math.min(d, Math.hypot(x - u, y - v)); return d; };
  const rusted = (c, x, y) => { const d = nails(x, y); return d > 0.03 ? c : to(to(c, FOX, 0.8 * (1 - step(0.008, 0.028, d))), DARK, d < 0.0085 ? 1 : 0); };
  const board = (x, y) => {
    const g = fbm(x * 34, y * 2.6, 3), plank = Math.min(Math.abs(x - 0.34 - 0.004 * noise(y * 9, 3)), Math.abs(x - 0.71));
    let c = to(to(PINE, DARK, 0.75 * clamp01(g * 1.2 - 0.25)), PALE, 0.45 * step(0.55, 0.8, fbm(x * 5 + 3, y * 3, 3)));
    const tide = 0.36 + 0.16 * fbm(x * 4, 5, 3), over = y - tide;      // damp has come up it
    c = to(c, TIDE, over < 0 ? 0.45 : 0.85 * (1 - step(0, 0.022, over))); c = to(c, MOULD, 0.55 * step(0.6, 0.76, fbm(x * 9 + 8, y * 9, 3)) * (1 - step(-0.05, 0.25, over)));
    c = to(c, DARK, 1 - step(0.003, 0.008, plank)); if (noise(x * 90, y * 90 + 4) > 0.94) c = DARK;
    // The framer's label, half peeled.
    const u = (x - 0.56) * 0.99 + (y - 0.7) * 0.14, v = (y - 0.7) * 0.99 - (x - 0.56) * 0.14, torn = 0.02 * fbm(y * 40, x * 40, 2);
    if (Math.abs(u) < 0.17 - torn && Math.abs(v) < 0.085 - torn && u + v < 0.15) { c = to(LABEL, FOX, 0.6 * step(0.45, 0.75, fbm(x * 9, y * 9 + 30, 3))); const line = Math.abs(((v * 24) % 1 + 1) % 1 - 0.5); if (line < 0.13 && Math.abs(u) < 0.12 && noise(u * 80, Math.floor(v * 24)) > 0.35) c = to(c, INK, 0.75); }
    return rusted(c, x, y);
  };
  const paper = (x, y) => {
    const f = fbm(x * 8, y * 8, 4), crease = Math.abs(fbm(x * 3 + 5, y * 3 + 9, 2) - 0.5);
    let c = to(to(PAPER, TIDE, 0.8 * step(0.45, 0.75, f)), SCUFF, 0.6 * (1 - step(0.002, 0.012, crease)));
    // Torn open, and what is behind it: dark, and the back of the glass.
    const d = Math.hypot((x - 0.66) * 1.1, (y - 0.36) * 0.9) - 0.13 - 0.16 * (fbm(x * 7 + 40, y * 7, 3) - 0.35);
    if (d < 0) c = to(ROT, SILVER, 0.35 * step(0.4, 0.7, fbm(x * 14, y * 4, 3))); else if (d < 0.022) c = to(SCUFF, LABEL, noise(x * 60, y * 60));
    else if (Math.min(x, 1 - x, y, 1 - y) < 0.085 + 0.012 * noise(x * 20, y * 20)) c = to(TAPE, DARK, 0.6 * f);
    return rusted(c, x, y);
  };
  // On the glass: over and over, where a face would be. On the wall: from the hook, down and out.
  const r = random(77), face = [], wall = [];
  for (let i = 0; i < 46; i++) { const a = r() * TAU, q = Math.sqrt(r()), way = -Math.PI / 2 + (r() - 0.5) * 2.6, len = 0.1 + r() * 0.17; face.push([0.5 + Math.cos(a) * q * 0.17 - Math.cos(way) * len / 2, 0.6 + Math.sin(a) * q * 0.16 - Math.sin(way) * len / 2, way, len, 0.5 + r() * 0.55, 0.021 + r() * 0.008]); }
  for (let i = 0; i < 2; i++) face.push([0.4 + i * 0.16, 0.52, -Math.PI / 2 + (i ? 0.75 : -0.55), 0.2 + r() * 0.06, 0.6, 0.026]);
  for (const [x, y, way, len, hard] of [[0.36, 0.88, -1.8, 0.5, 1.5], [0.64, 0.8, -1.38, 0.55, 1.35], [0.52, 0.97, -1.15, 0.3, 0.9], [0.24, 0.62, -0.42, 0.34, 1.15], [0.8, 0.6, -1.9, 0.4, 1.2]]) wall.push([x, y, way, len, hard, 0.036 + r() * 0.012]);
  const out = clawed(face), raw = clawed(wall);
  const at = (m, i, j) => m[Math.max(0, Math.min(HALF - 1, j)) * HALF + Math.max(0, Math.min(HALF - 1, i))];
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, x = ((i % HALF) + 0.5) / HALF, y = ((j % HALF) + 0.5) / HALF; let c, a = 1;
        if (i < HALF && j >= HALF) c = board(x, y);
        else if (i < HALF && j >= 40) c = paper(x, (j - 40) / (HALF - 40));
        else if (i < HALF && j < 12) c = plain[Math.min(PLAIN.length - 1, i >> 4)];
        else if (i < HALF) {      // gilt, cracked across, rubbed to the red and the white under it
          const v = (j - 12) / 28, n = fbm(x * 14, v * 2 + 3, 3), crack = Math.abs(((x * 26 + 0.7 * noise(v * 3, x * 30)) % 1) - 0.5) < 0.03 && noise(x * 40, 8) > 0.6;
          c = to(to(GILT, BOLE, step(0.5, 0.7, n)), GESSO, step(0.72, 0.8, fbm(x * 20 + 9, v * 4, 3))); c = to(c, DARK, crack ? 0.6 : 0.5 * step(0.5, 0.9, noise(x * 25 + 4, v * 2)) + 0.25 * (1 - v));
        } else if (j >= HALF) {
          // Silver gone black from the edges in, and brown at the edge of the black. (Alpha: how much of a mirror is left.)
          const q = Math.hypot(x - 0.5, y - 0.5) * 2, black = clamp01(step(0.52, 0.98, q + 0.5 * (fbm(x * 6 + 2, y * 6, 4) - 0.5)) + step(0.66, 0.74, fbm(x * 11 + 50, y * 11, 3))), g = at(out, i - HALF, j - HALF), lip = Math.max(0, at(out, i - HALF, j - HALF + 2) - g);
          c = to(to(SILVER, FOX, 0.9 * Math.sin(Math.PI * black)), ROT, black * black); c = to(c, BARE, 0.92 * g * (0.55 + 0.45 * noise(x * 60, y * 60))); c = to(c, ROT, 0.7 * lip);
          a = Math.max(0.1, (1 - black) * (1 - g) * (1 - 0.5 * step(0.4, 0.7, fbm(x * 20, y * 5, 3))));
        } else {
          const g = at(raw, i - HALF, j), lit = at(raw, i - HALF, j - 2), spall = step(0.62, 0.66, fbm(x * 14, y * 14 + 3, 3) + 0.34 * (1 - step(0.0, 0.16, Math.hypot(x - 0.5, y - 0.68))) - 0.06 - 0.5 * step(0.12, 0.3, Math.hypot(x - 0.5, y - 0.68)));
          const k = Math.max(g, spall); c = to(to(PLASTER, UNDER, spall * (0.55 + 0.45 * noise(x * 40, y * 40))), UNDER, 0.45 * step(0.7, 1, g) * noise(x * 24, y * 24)); c = to(c, UNDER, 0.6 * Math.max(0, 1 - lit) * step(0.4, 0.9, g));
          a = Math.max(k, 0.2 * Math.max(0, lit - g)); if (k < 0.1) c = DARK;
        }
        data[o] = 255 * srgb(c[0]); data[o + 1] = 255 * srgb(c[1]); data[o + 2] = 255 * srgb(c[2]); data[o + 3] = 255 * a;
      }
      if (j % 6 === 5) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// The shapes a mirror comes in, round an outline from -1 to 1.
const ring = (n) => Array.from({ length: n }, (_, i) => [Math.sin((i + 0.5) / n * TAU), Math.cos((i + 0.5) / n * TAU)]);
const SHAPES = {
  square: [[-1, -1], [1, -1], [1, 1], [-1, 1]], oval: ring(24), round: ring(16),
  arch: [[-1, -1], [1, -1], ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [Math.cos(a), 0.45 + 0.55 * Math.sin(a)]; })],
};
function builder() {
  const pos = [], uv = [], glass = [], v = new THREE.Vector3(); let frame = new THREE.Matrix4(), seed = 0;
  const tri = (pts, uvs, g = 0) => { for (let i = 0; i < 3; i++) { v.set(...pts[i]).applyMatrix4(frame); pos.push(v.x, v.y, v.z); uv.push(...uvs[i]); glass.push(g); } };
  const quad = (a, b, c, d, q) => { tri([a, b, c], [q[0], q[1], q[2]]); tri([a, c, d], [q[0], q[2], q[3]]); };
  const patch = (c) => { const u = (PLAIN.indexOf(c) * 16 + 8) / PX; return Array(4).fill([u, 6 / PX]); };
  const k = {
    in(m) { frame = m; },
    // A stick from a to b.
    rod(a, b, r, c) {
      const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), s = new THREE.Vector3(0, 0, 1).cross(d); if (s.length() < 1e-4) s.set(1, 0, 0); s.normalize(); const t = d.clone().normalize().cross(s);
      const at = (i, e) => { const q = i / 3 * TAU; return A.clone().addScaledVector(d, e).addScaledVector(s, Math.cos(q) * r).addScaledVector(t, Math.sin(q) * r).toArray(); };
      for (let i = 0; i < 3; i++) quad(at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), patch(c));
    },
    box(w, h, d, x, y, z, c = null) {
      const p = (a, b, e) => [x + a * w / 2, y + b * h / 2, z + e * d / 2], q = c ? patch(c) : [[0.01, 0.6], [0.01 + Math.min(0.45, w * 0.5), 0.6], [0.01 + Math.min(0.45, w * 0.5), 0.6 + Math.min(0.38, h * 0.4)], [0.01, 0.6 + Math.min(0.38, h * 0.4)]];
      quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), q); quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), q); quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), q); quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), q);
    },
    // A mirror w by h, its middle at 0, its back to the room (+z). `front`: seen from the front too.
    mirror(shape, w, h, { back = 'board', m = 0.045, front = false, d = 0.026 } = {}) {
      const o = SHAPES[shape], n = o.length, flip = seed++ % 2 ? -1 : 1, P = (i, s, z) => { const [x, y] = o[i % n]; return [x * (w / 2 + s), y * (h / 2 + s), z]; };
      const y0 = back === 'board' ? 0.5 : 40 / PX, H = back === 'board' ? 0.5 : 0.5 - 40 / PX, face = (i, s) => { const [x, y] = o[i % n]; return [0.25 + flip * 0.248 * x * s, y0 + H * (0.5 + 0.496 * y * s)]; };
      let run = 0;
      for (let i = 0; i < n; i++) {
        const a = P(i, 0, 0), b = P(i + 1, 0, 0), L = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.55, u = run % 0.3, U = Math.min(0.495, u + L); run += L;
        const strip = (v0, v1) => [[u, v0 / PX], [U, v0 / PX], [U, v1 / PX], [u, v1 / PX]];
        quad(P(i, 0, d), P(i + 1, 0, d), P(i + 1, -m, d), P(i, -m, d), Array.from({ length: 4 }, (_, e) => [0.03 + (e % 3 ? 0.03 : 0), 0.62 + ((e >> 1) ? L * 1.2 : 0)]));    // bare wood behind
        quad(P(i, 0, -d), P(i + 1, 0, -d), P(i + 1, 0, d), P(i, 0, d), strip(26, 39));
        quad(P(i, -m, d), P(i + 1, -m, d), P(i + 1, -m, d - 0.014), P(i, -m, d - 0.014), strip(13, 15));
        tri([[0, 0, d - 0.014], P(i, -m, d - 0.014), P(i + 1, -m, d - 0.014)], [[0.25, y0 + H / 2], face(i, 1), face(i + 1, 1)]);
        if (!front) continue;
        quad(P(i, 0, -d), P(i + 1, 0, -d), P(i + 1, -m * 0.45, -d - 0.016), P(i, -m * 0.45, -d - 0.016), strip(14, 38)); quad(P(i, -m * 0.45, -d - 0.016), P(i + 1, -m * 0.45, -d - 0.016), P(i + 1, -m, -d + 0.006), P(i, -m, -d + 0.006), strip(38, 14));
        const q = (e) => { const [x, y] = o[e % n]; return [0.75 - 0.248 * x, 0.75 + 0.248 * y]; };
        tri([[0, 0, -d + 0.006], P(i + 1, -m, -d + 0.006), P(i, -m, -d + 0.006)], [[0.75, 0.75], q(i + 1), q(i)], 1);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aGlass', new THREE.Float32BufferAttribute(glass, 1)); g.computeVertexNormals();
      return g;
    },
  };
  return k;
}

// On the wall: [shape, x, y, w, h, back, lean, how far its hook is over it]. The oval one is OVAL.
const HUNG = [['square', -0.96, 1.7, 0.6, 0.8, 'board', 0.05, 0.16], ['square', -0.43, 2.04, 0.2, 0.26, 'paper', -0.17, 0.07], ['square', -0.44, 1.47, 0.24, 0.3, 'board', 0.03, 0.08], ['round', 0.53, 1.93, 0.36, 0.36, 'paper', 0, 0.12], ['arch', 1.02, 1.66, 0.4, 0.62, 'paper', -0.1, 0.13], ['square', 0.5, 1.45, 0.2, 0.26, 'board', 0.12, 0.07]];
const OVAL = { x: 0, y: 1.62, w: 0.46, h: 0.62, hook: 2.13 }, TIE = [0.17, 0.27];      // its cord is tied there, each side
const OUT = 0.034;                       // off the wall

// The cord, from the hook to the two sides of the oval one, as it turns.
function cord() {
  const g = new THREE.BufferGeometry(), p = new Float32Array(2 * 18 * 3), uv = new Float32Array(2 * 18 * 2).map((_, i) => (i % 2 ? 6 : 8) / PX), A = new THREE.Vector3(), B = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Vector3();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('aGlass', new THREE.BufferAttribute(new Float32Array(36), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(OVAL.x, OVAL.y, FACE), 1);
  return { g, set(matrix) {
    let o = 0;
    for (const side of [-1, 1]) {
      A.set(OVAL.x, OVAL.hook, FACE + 0.05); B.set(side * TIE[0], TIE[1], 0.026).applyMatrix4(matrix); d.subVectors(B, A); s.crossVectors(Z, d).normalize(); t.crossVectors(d, s).normalize();
      for (let i = 0; i < 3; i++) for (const [e, f] of [[i, 0], [i + 1, 0], [i + 1, 1], [i, 0], [i + 1, 1], [i, 1]]) { const a = e / 3 * TAU; q.copy(A).addScaledVector(d, f).addScaledVector(s, Math.cos(a) * 0.0055).addScaledVector(t, Math.sin(a) * 0.0055); q.toArray(p, o); o += 3; }
    }
    g.attributes.position.needsUpdate = true;
  } };
}

export const turnedMirrors = {
  on: 'wall',
  clears: (c) => (c.edge ? [-1.1, -0.4, 0.4, 1.1].map((x) => [x, 0.55, 0.55]) : []),
  paint(g, r) {   // plaster down the wall and along its foot
    const s = g.createRadialGradient(128, 20, 8, 128, 20, 100); s.addColorStop(0, 'rgba(8,6,6,0.45)'); s.addColorStop(1, 'rgba(8,6,6,0)'); g.fillStyle = s; g.fillRect(0, 0, 256, 130);
    for (let i = 0; i < 150; i++) { const v = r(); g.fillStyle = `rgba(${200 - 60 * v},${188 - 60 * v},${165 - 55 * v},${0.3 + r() * 0.5})`; const w = 0.5 + r() ** 4 * 2.6; g.fillRect(56 + r() * 146, 6 + r() ** 2.4 * 44, w, w * (0.5 + r() * 0.6)); }
  },
  prop(k, P, c) {
    const baked = k.bake('turnedMirrors', bakeMirrors), wall = !!c.edge, W = c.wall, uniforms = { uLit: { value: 0 }, uAt: { value: 0 } };
    const night = { map: baked.map, emissive: '#ffffff', emissiveMap: baked.map, emissiveIntensity: 0.2, side: THREE.DoubleSide };
    const solid = k.texMat(baked.map, { ...night, transparent: false, alphaTest: 0 });
    // The oval one's glass: what the flashlight finds in it. The light, and a dim shape of whoever holds it: and there is nothing
    // left of the mirror where its face would be.
    const seen = new THREE.MeshLambertMaterial(night);
    seen.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlass; varying float vGlass; varying vec2 vPane;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlass = aGlass; vPane = vec2(-position.x / ${(OVAL.w / 2).toFixed(3)}, position.y / ${(OVAL.h / 2).toFixed(3)});`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit; uniform float uAt; varying float vGlass; varying vec2 vPane;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vGlass > 0.5) {
          vec4 pane = texture2D(map, vMapUv);
          vec2 p = vPane - vec2(uAt, 0.0);
          float head = length((p - vec2(0.0, 0.2)) / vec2(0.40, 0.36)), body = length((p - vec2(0.0, -0.92)) / vec2(0.86, 0.88)), who = 1.0 - smoothstep(0.86, 1.06, min(head, body));
          float glare = exp(-dot(p - vec2(-0.66, -0.36), p - vec2(-0.66, -0.36)) * 16.0);
          vec3 room = vec3(0.17, 0.14, 0.10) * (1.0 - 0.97 * who) + vec3(0.9, 0.7, 0.42) * glare;
          totalEmissiveRadiance = pane.rgb * (0.05 + uLit * vec3(0.95, 0.84, 0.66) * (0.75 * (1.0 - pane.a) + 0.06)) + pane.a * uLit * room;
          diffuseColor.rgb *= 0.25;
        }`);
    };
    seen.customProgramCacheKey = () => 'clue-turned-mirror'; k.ground(seen);
    const b = builder(), place = (x, y, z, rx = 0, ry = 0, rz = 0) => b.in(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const floor = builder(), lay = (x, y, z, rx, ry, rz) => floor.in(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    // The tall one, leant on its face; battens across its back.
    const tall = 0.17, H = 1.5; lay(1.62, wall ? H / 2 * Math.cos(tall) : 0.03, wall ? FACE + 0.05 + H / 2 * Math.sin(tall) : 0.3, wall ? -tall : -Math.PI / 2, 0, wall ? 0.012 : 0.3);
    floor.mirror('square', 0.62, H, { m: 0.05 }); for (const y of [-0.42, 0.38]) floor.box(0.54, 0.07, 0.02, 0, y, 0.022);
    // One for the hand, put down on its face.
    lay(0.86, 0.022, 0.86, -Math.PI / 2, 0.7, 0); floor.mirror('round', 0.19, 0.19, { back: 'paper', m: 0.014, d: 0.012 }); floor.box(0.03, 0.15, 0.018, 0, -0.165, 0, IRON);
    if (wall) {
      const marks = [], muv = [], mark = (x, y, s, flip, turn) => { const cs = Math.cos(turn) * s, sn = Math.sin(turn) * s, p = [[-0.5, -0.68], [0.5, -0.68], [0.5, 0.32], [-0.5, 0.32]].map(([u, v]) => [x + u * cs - v * sn, y + u * sn + v * cs, FACE + 0.006]), q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [0.502 + 0.496 * (flip ? 1 - u : u), 0.002 + 0.496 * v]); for (const i of [0, 1, 2, 0, 2, 3]) { marks.push(...p[i]); muv.push(...q[i]); } };
      HUNG.forEach(([shape, x, y, w, h, back, lean, over], i) => {
        place(x, y, FACE + OUT, 0, 0, lean); b.mirror(shape, w, h, { back, m: Math.min(0.05, w * 0.13) });
        const top = h / 2 + over; for (const s of [-1, 1]) b.rod([0, top, 0.016], [s * w * 0.4, h * 0.27, 0.03], 0.0045, CORD);
        const hx = x - Math.sin(lean) * top, hy = y + Math.cos(lean) * top; b.in(new THREE.Matrix4()); b.rod([hx, hy - 0.006, FACE - 0.02], [hx, hy + 0.012, FACE + 0.075], 0.009, IRON); b.rod([hx, hy + 0.01, FACE + 0.07], [hx, hy + 0.034, FACE + 0.075], 0.008, IRON);
        mark(hx, hy, 0.55 + Math.min(0.55, w * 0.9), i % 2, lean * 2 + [0.1, -0.3, 0.35, -0.12, 0.28, -0.2][i]);
      });
      b.in(new THREE.Matrix4()); b.rod([OVAL.x, OVAL.hook - 0.006, FACE - 0.02], [OVAL.x, OVAL.hook + 0.012, FACE + 0.085], 0.01, IRON); b.rod([OVAL.x, OVAL.hook + 0.01, FACE + 0.08], [OVAL.x, OVAL.hook + 0.04, FACE + 0.085], 0.009, IRON);
      mark(OVAL.x, OVAL.hook, 1.0, 0, 0.05);
      k.add(W, b.geometry(), solid).castShadow = true;
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(marks, 3)); mg.setAttribute('uv', new THREE.Float32BufferAttribute(muv, 2)); mg.computeVertexNormals();
      k.add(W, mg, k.texMat(baked.map, { emissive: '#ffffff', emissiveMap: baked.map, emissiveIntensity: 0.08, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    } else HUNG.slice(0, 5).forEach(([shape, , , w, h, back], i) => { lay([-1.0, -0.35, -0.5, 0.3, 0.75][i], 0.03, [0.1, 0.55, -0.45, -0.3, 0.2][i], -Math.PI / 2, i * 1.3, 0); floor.mirror(shape, w, h, { back }); });      // (no wall for them: all put down on their faces)
    k.add(P, floor.geometry(), solid).castShadow = true;
    if (!wall) return () => {};
    b.in(new THREE.Matrix4());
    const one = builder(); one.mirror('oval', OVAL.w, OVAL.h, { front: true, m: 0.05 });
    const oval = k.add(W, one.geometry(), seen), line = cord(); oval.castShadow = true; k.add(W, line.g, solid);
    // (For whoever finds it. `turn`: how far round it is, 0 its back to the room, 1 its face; `swing`: a last rocking.)
    const show = c.show = { beat: null, frame: 'wall', hand: [OVAL.x, 1.55], out: FACE + 0.1, others: HUNG.map(([, x, y]) => [x, y]), glass: [OVAL.x, OVAL.y], half: OVAL.w / 2, turn: 0, lit: 0, zoom: 0, swing: 0, close: { at: [0.0, 1.62, 0.4], from: [0.62, 1.76, 1.2] } };
    let now = 0, was = null, last = 0;
    return (t) => {
      const own = show.beat === null, s = t % 15, dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      const want = own ? 0.3 * step(6, 9.5, s) * (1 - step(9.8, 12.2, s)) + 0.02 * Math.sin((s - 12.2) * 7) * Math.exp(-(s - 12.2) * 2.4) * (s > 12.2 ? 1 : 0) : show.turn;
      now = own && now > want + 0.02 ? Math.max(want, now - dt * 0.9) : want;      // (left turned round, it goes back by itself)
      uniforms.uLit.value = own ? 0 : show.lit; uniforms.uAt.value = 0;
      if (now === was) return;
      was = now;
      const a = -now * (Math.PI - 0.32), off = OVAL.w / 2 * Math.abs(Math.sin(a)), up = Math.sqrt(Math.max(0, 0.25 ** 2 - off * off)) - 0.25;
      oval.position.set(OVAL.x, OVAL.y - up * 0.35, FACE + OUT + off + 0.03 * now); oval.rotation.set(0, a, own ? 0 : show.swing); oval.updateMatrix(); line.set(oval.matrix);
    };
  },
};
