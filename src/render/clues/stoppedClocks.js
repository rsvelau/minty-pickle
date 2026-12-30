// CK Every Clock Stopped (redesigned 2026-12-30). A tall-case clock rotting where it stands, its trunk door hanging open
// and its pendulum stopped at the end of its swing, where nothing holds it. A clock on the wall and one on a stool, at the
// same minute. Beside them a mirror hung with black crape, as in a house with somebody dead in it: moth-eaten, and
// slipped off one corner, and the glass there is black.
// Beat: on every clock at once the second hand strains to go on, and falls back to the same second.
//
// True of every holder: omens of a death. No track, no touch of anything; nothing here moves that a clock can't.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

// What isn't wood, in a row of patches at the foot of the picture: tarnished brass, a lead weight, ink, the dark in the case, black glass.
const BRASS = '#8f6d33', LEAD = '#5d4a2c', BLACK = '#0b0808', DARK_IN = '#150e0a', GLASS = '#07090d', PLAIN = [BRASS, LEAD, BLACK, DARK_IN, GLASS];
const PX = 512, HALF = PX / 2, TAU = Math.PI * 2;
// Midnight, on them all (designer, 2026-12-30): they are found before it, stopped at an hour that hasn't come yet.
const HOUR = 0, MINUTE = 0, SECOND = 0;     // clockwise from the top

// One picture: old wood on its left half; a dial top right; crape below it (the only part with holes).
function bakeClocks() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const OAK = lin('#573824'), PALE = lin('#86694f'), DARK = lin('#22130c'), MOULD = lin('#7c8070'), ENAMEL = lin('#cfc09a'), STAIN = lin('#5b3c1c'), INK = lin('#15100c'), BRASS = lin('#6e5426'), GREEN = lin('#3f5a48'), CRAPE = lin('#2f2d33');
  const plain = PLAIN.map(lin);
  const wood = (x, y) => {      // x across the grain, y along it (0..1, 0..2)
    const g = fbm(x * 46, y * 3.2, 3), ring = Math.abs(((x * 7 + fbm(x * 3, y * 1.3, 2) * 2.2) % 1) - 0.5) * 2;
    let c = OAK.map((v, i) => mix(v, DARK[i], clamp01(g * 1.1 - 0.15) * 0.75 + ring ** 6 * 0.3));
    const worn = step(0.6, 0.78, fbm(x * 9 + 4, y * 5, 3)), rot = step(0.56, 0.75, fbm(x * 6 + 20, y * 4 + 7, 3));
    c = c.map((v, i) => mix(mix(v, PALE[i], worn * 0.3), MOULD[i], rot * 0.2));
    if (noise(x * 95 + 3, y * 95) > 0.93) c = DARK;                                            // worm
    const split = Math.abs(x - 0.31 - 0.03 * fbm(y * 5, 3, 2)) < 0.0035 || Math.abs(x - 0.77 + 0.04 * fbm(y * 4, 9, 2)) < 0.004;
    return split ? DARK : c;
  };
  const dial = (x, y) => {
    const r = Math.hypot(x, y), a = (Math.atan2(x, y) / TAU + 1) % 1;
    if (r > 0.95) { const v = step(0.4, 0.75, fbm(x * 6, y * 6 + 5, 3)), k = 0.55 + 0.45 * Math.abs(Math.sin(r * 26 + a * 40)); return BRASS.map((b, i) => mix(b, GREEN[i], v * 0.7) * k * (r < 0.98 ? 0.25 : 1)); }
    let c = ENAMEL.map((v, i) => mix(v, STAIN[i], clamp01(0.75 * r ** 5 + step(0.5, 0.8, fbm(x * 3.2 + 8, y * 3.2, 4)) * 0.6)));
    // Rust run down from where the hands turn; the enamel crazed.
    c = c.map((v, i) => mix(v, STAIN[i] * 0.6, step(0.10, 0, Math.abs(x + 0.03 * Math.sin(y * 9))) * step(-0.85, 0, y) * (y < 0.05 ? 0.75 : 0)));
    const n = fbm(x * 5 + 31, y * 5 + 2, 3), craze = Math.abs(n - 0.5) < 0.006 || Math.abs(fbm(x * 4 - 9, y * 4 + 12, 3) - 0.47) < 0.005;
    if (craze) c = c.map((v) => v * 0.35);
    // The numerals, what is left of them: strokes, and the minutes' ring.
    const wear = step(0.34, 0.55, fbm(x * 7 + 60, y * 7, 3)), h = (a * 12 + 0.5) % 1 - 0.5, which = Math.floor(a * 12 + 0.5) % 12, strokes = [4, 1, 2, 3, 3, 2, 2, 3, 4, 2, 1, 2][which], along = h * r * TAU / 12;
    let ink = 0;
    if (r > 0.62 && r < 0.83) for (let k = 0; k < strokes; k++) if (Math.abs(along - (k - (strokes - 1) / 2) * 0.052) < 0.014) ink = 1;
    if (r > 0.885 && r < 0.9) ink = 1;
    if (r > 0.86 && r < 0.925 && Math.abs((a * 60 + 0.5) % 1 - 0.5) < 0.09) ink = 1;
    return c.map((v, i) => mix(v, INK[i], ink * wear * 0.92));
  };
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4; let c, a = 1;
        if (j < 16 && i < PLAIN.length * 16) c = plain[i >> 4];
        else if (i < HALF) c = wood((i + 0.5) / HALF, (j + 0.5) / HALF);
        else if (j >= HALF) c = dial(((i - HALF + 0.5) / HALF - 0.5) * 2.02, ((j - HALF + 0.5) / HALF - 0.5) * 2.02);
        else {
          const x = (i - HALF + 0.5) / HALF, y = (j + 0.5) / HALF, weave = 0.82 + 0.18 * Math.sin(i * 1.7) * Math.sin(j * 1.7), dust = step(0.45, 0.8, fbm(x * 5, y * 5 + 3, 3));
          c = CRAPE.map((v) => v * weave * (0.8 + 0.7 * dust));
          // Moth, and the hem gone to threads.
          const hem = 0.05 + 0.2 * fbm(x * 9, 4, 2) + 0.12 * noise(x * 60, 1), hole = fbm(x * 8 + 3, y * 8, 3) + 0.10 * (1 - y);
          if (y < hem || hole > 0.735 || (y < 0.42 && noise(x * 70, y * 5) > 0.86)) a = 0;
        }
        data[o] = 255 * srgb(c[0]); data[o + 1] = 255 * srgb(c[1]); data[o + 2] = 255 * srgb(c[2]); data[o + 3] = 255 * a;
      }
      if (j % 6 === 5) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}
const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.min(1, x) ** (1 / 2.4) - 0.055);

// Many small pieces as one mesh. Wood by default, its grain up the longest side; `c`: a plain colour instead.
function builder() {
  const pos = [], uv = [], M = new THREE.Matrix4(), L = new THREE.Matrix4(), v = new THREE.Vector3();
  let frame = new THREE.Matrix4(), seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tri = (pts, uvs) => { for (let i = 0; i < 3; i++) { v.set(...pts[i]).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(...uvs[i]); } };
  const quad = (a, b, c, d, uvs) => { tri([a, b, c], [uvs[0], uvs[1], uvs[2]]); tri([a, c, d], [uvs[0], uvs[2], uvs[3]]); };
  const put = (x, y, z, rx = 0, ry = 0, rz = 0) => { L.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z); M.multiplyMatrices(frame, L); };
  const patch = (c) => { const u = (PLAIN.indexOf(c) * 16 + 8) / PX, v = 8 / PX; return [[u, v], [u, v], [u, v], [u, v]]; };
  const grain = (w, h, c) => {     // a piece of the wood w by h metres, from somewhere in it
    if (c) return patch(c);
    const long = h >= w, a = Math.min(0.48, (long ? w : h) * 0.62), b = Math.min(0.98, (long ? h : w) * 0.62), u = 0.01 + rnd() * (0.48 - a), q = 0.01 + rnd() * (0.98 - b);
    return long ? [[u, q], [u + a, q], [u + a, q + b], [u, q + b]] : [[u, q], [u, q + b], [u + a, q + b], [u + a, q]];
  };
  const k = {
    in(m) { frame = m; },
    // A box standing on y.
    box(w, h, d, x, y, z, { c = null, rx = 0, ry = 0, rz = 0, bottom = false } = {}) {
      put(x, y, z, rx, ry, rz);
      const X = w / 2, Z = d / 2, p = (sx, sy, sz) => [sx * X, sy * h, sz * Z];
      quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), grain(w, h, c));
      quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), grain(w, h, c));
      quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), grain(d, h, c));
      quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), grain(d, h, c));
      quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), grain(w, d, c));
      if (bottom) quad(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1), grain(w, d, c));
    },
    // A round thing facing the room (z), `deep` thick: a dial on the front of it, or plain.
    disc(r, deep, x, y, z, { c = null, n = 20, dial = false, rz = 0 } = {}) {
      put(x, y, z, 0, 0, rz);
      const at = (i, h) => { const a = i / n * TAU; return [Math.sin(a) * r, Math.cos(a) * r, h]; }, face = (i) => { const a = i / n * TAU; return dial ? [0.75 + Math.sin(a) * 0.236, 0.75 + Math.cos(a) * 0.236] : c ? patch(c)[0] : [0.2 + Math.sin(a) * r * 0.3, 0.6 + Math.cos(a) * r * 0.3]; };
      for (let i = 0; i < n; i++) {
        tri([[0, 0, deep], at(i + 1, deep), at(i, deep)], [dial ? [0.75, 0.75] : c ? patch(c)[0] : [0.2, 0.6], face(i + 1), face(i)]);
        if (deep > 0.012) quad(at(i, 0), at(i, deep), at(i + 1, deep), at(i + 1, 0), c ? patch(c) : [[0.1, 0.3], [0.13, 0.3], [0.13, 0.34], [0.1, 0.34]]);
      }
    },
    panel(w, h, x, y, z, uvs, c = null, rx = 0) { put(x, y, z, rx); quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], uvs ?? grain(w, h, c)); },
    // The hour and the minute, on a dial of radius r.
    hands(r, x, y, z, rz = 0) {
      for (const [a, len, w] of [[HOUR, 0.5, 0.085], [MINUTE, 0.78, 0.055]]) {
        put(x, y, z, 0, 0, rz - a);
        const W = w * r, l = len * r, uvs = patch(BLACK);
        tri([[-W * 0.4, -l * 0.16, 0], [W * 0.4, -l * 0.16, 0], [W, l * 0.62, 0]], uvs); tri([[-W * 0.4, -l * 0.16, 0], [W, l * 0.62, 0], [-W, l * 0.62, 0]], uvs); tri([[-W, l * 0.62, 0], [W, l * 0.62, 0], [0, l, 0]], uvs);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    },
  };
  return k;
}

const TALL = -0.62, STOOL = 1.3;
const DIAL = { y: 1.71, r: 0.165 };      // the tall clock's

function tallClock(b, x, z) {
  // (Leaning a little, its feet gone on one side.)
  b.in(new THREE.Matrix4().makeRotationZ(0.022).setPosition(x, 0, z));
  b.box(0.54, 0.09, 0.36, 0, 0, 0); b.box(0.47, 0.42, 0.31, 0, 0.09, 0); b.box(0.53, 0.045, 0.35, 0, 0.51, 0);
  // The trunk, open in front.
  b.box(0.07, 0.86, 0.26, -0.155, 0.55, 0); b.box(0.07, 0.86, 0.26, 0.155, 0.55, 0); b.box(0.24, 0.09, 0.26, 0, 0.55, 0); b.box(0.24, 0.07, 0.26, 0, 1.34, 0, { bottom: true });
  b.panel(0.24, 0.72, 0, 0.63, -0.1, null, DARK_IN); b.box(0.38, 0.86, 0.01, 0, 0.55, -0.13);
  b.box(0.25, 0.70, 0.022, -0.12 - 0.045, 0.64, 0.13 + 0.115, { ry: -1.95, rz: -0.03 });           // its door, hanging by one hinge
  // The pendulum, at the end of its swing; the weights run right down.
  b.box(0.012, 0.52, 0.008, 0, 1.33, 0.01, { c: BRASS, rz: Math.PI - 0.17 }); b.disc(0.062, 0.02, -0.088, 0.82, 0.005, { c: BRASS, n: 14 });
  b.box(0.045, 0.14, 0.045, 0.065, 0.64, -0.03, { c: LEAD }); b.box(0.005, 0.56, 0.005, 0.065, 0.78, -0.03, { c: BLACK });
  // The hood: the dial in its frame, a pillar each side, a broken pediment.
  b.box(0.50, 0.05, 0.34, 0, 1.41, 0); b.box(0.42, 0.46, 0.27, 0, 1.46, 0);
  b.box(0.04, 0.44, 0.04, -0.21, 1.47, 0.14); b.box(0.04, 0.44, 0.04, 0.21, 1.47, 0.14); b.box(0.54, 0.05, 0.36, 0, 1.92, 0);
  b.box(0.25, 0.075, 0.04, -0.15, 1.96, 0.13, { rz: 0.42 }); b.box(0.13, 0.075, 0.04, 0.19, 1.955, 0.13, { rz: -0.42 }); b.disc(0.035, 0.05, -0.05, 2.09, 0.11, { n: 10 });
  b.panel(0.37, 0.37, 0, DIAL.y - 0.185, 0.137, [[0.5, 0.5], [1, 0.5], [1, 1], [0.5, 1]]);
  b.hands(DIAL.r, 0, DIAL.y, 0.147);
}
function stoolClock(b, x, z) {
  b.in(new THREE.Matrix4().makeRotationY(-0.12).setPosition(x, 0, z));
  b.box(0.44, 0.035, 0.32, 0, 0.5, 0, { bottom: true });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.035, 0.5, 0.035, sx * 0.18, 0, sz * 0.12, { rz: sx * -0.05 });
  b.box(0.36, 0.045, 0.17, 0, 0.535, 0); b.box(0.26, 0.21, 0.13, 0, 0.58, 0); b.box(0.32, 0.03, 0.16, 0, 0.79, 0); b.disc(0.1, 0.13, 0, 0.82, -0.065, { n: 16 });
  b.disc(0.085, 0.01, 0, 0.69, 0.066, { dial: true, n: 18 }); b.hands(0.085, 0, 0.69, 0.08);
}
function wallClock(b, x, y, z) {
  b.in(new THREE.Matrix4().makeRotationZ(-0.07).setPosition(x, y, z));
  b.disc(0.235, 0.07, 0, 0, 0, { n: 8, rz: Math.PI / 8 }); b.box(0.2, 0.2, 0.06, 0, -0.38, 0.03, { bottom: true });
  b.disc(0.185, 0.02, 0, 0, 0.065, { dial: true, n: 22 }); b.hands(0.175, 0, 0, 0.095);
}
function mirror(b, x, z) {
  b.in(new THREE.Matrix4().makeRotationY(-0.1).setPosition(x, 0, z));
  for (const s of [-1, 1]) { b.box(0.05, 1.45, 0.05, s * 0.37, 0.06, 0); b.box(0.06, 0.06, 0.4, s * 0.37, 0, 0); b.disc(0.035, 0.05, s * 0.37, 1.53, -0.025, { n: 8 }); }
  b.box(0.7, 0.05, 0.05, 0, 0.25, 0);
  const t = { rx: -0.07 };
  b.box(0.64, 1.36, 0.035, 0, 0.38, 0.02, t); b.panel(0.53, 1.24, 0, 0.44, 0.035, null, GLASS, -0.07);
}
// The crape: over the top of the glass, off its right corner, and down in folds.
function crape() {
  const NX = 14, NY = 12, pos = [], uv = [], ix = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const s = i / NX, t = j / NY, top = 1.79 - 0.03 * Math.sin(s * 9) - 0.50 * step(0.55, 1, s), low = 0.10 + 0.22 * s;
    const over = t < 0.08, k = over ? 0 : (t - 0.08) / 0.92, y = mix(top, low, k), x = (s - 0.5) * mix(0.76, 0.60, k ** 0.7) - 0.07 * k * s;
    const fold = (0.012 + 0.045 * k) * Math.sin(s * 21 + 2.2 * Math.sin(k * 3)) + 0.02 * k * Math.sin(s * 47 + 1);
    pos.push(x, over ? top - 0.12 : y, over ? -0.05 : 0.055 - (y - 0.38) * 0.07 + fold + 0.06 * k + (k === 0 ? -0.02 : 0)); uv.push(0.505 + s * 0.49, (1 - t) * 0.49 + 0.003);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, c = a + NX + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

// The second hands of some clocks, [x, y, z, radius, lean], as one mesh: set(angle).
function seconds(list) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(list.length * 9);
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(list.length * 9).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  return { g, set(angle) {
    list.forEach(([x, y, z, r, lean], n) => {
      const q = angle - lean, s = Math.sin(q), c = Math.cos(q), w = 0.022 * r + 0.0015;
      [[-w, -0.22 * r], [w, -0.22 * r], [0, 0.86 * r]].forEach(([u, v], i) => a.set([x + u * c + v * s, y - u * s + v * c, z], (n * 3 + i) * 3));
    });
    g.attributes.position.needsUpdate = true;
  } };
}
// How far it strains (0..1), seconds into a try: up, a tremble at the top, and back.
const strain = (s) => (s < 0 || s > 0.6 ? 0 : s < 0.1 ? s / 0.1 : s < 0.34 ? 1 - 0.12 * Math.abs(Math.sin(s * 70)) : 1 - step(0.34, 0.42, s) + 0.12 * Math.max(0, Math.sin((s - 0.42) * 17)) * step(0.6, 0.42, s));

export const stoppedClocks = {
  lean: 'wall',
  paint(g, r) {   // the dark they stand in, and what has dropped off them
    const s = g.createRadialGradient(128, 34, 10, 128, 34, 105);
    s.addColorStop(0, 'rgba(8,6,6,0.6)'); s.addColorStop(1, 'rgba(8,6,6,0)');
    g.fillStyle = s; g.fillRect(0, 0, 256, 150);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${90 + r() * 50},${70 + r() * 40},${50 + r() * 30},${0.25 + r() * 0.3})`; g.fillRect(50 + r() * 156, 14 + r() ** 2 * 70, 1 + r() * 2, 1 + r()); }
  },
  prop(k, P, c) {
    const baked = k.bake('stoppedClocks', bakeClocks), wall = !!c.edge, G = wall ? P : k.group(P, -0.3, 0, -0.35), face = 0.18, K = wall ? 1 : 0.8;
    const night = { map: baked.map, emissive: '#ffffff', emissiveMap: baked.map, emissiveIntensity: 0.12, alphaTest: 0 };
    const solid = k.texMat(baked.map, { ...night, transparent: false, side: THREE.FrontSide }), b = builder();
    const z = [face + 0.19, face + 0.25, face + 0.24];
    tallClock(b, TALL, z[0]); mirror(b, 0.42, z[1]); stoolClock(b, STOOL, z[2]);
    const body = k.add(G, b.geometry(), solid);
    body.castShadow = true;
    const cloth = k.add(G, crape(), k.texMat(baked.map, { ...night, transparent: false, alphaTest: 0.5, emissiveIntensity: 0.10 }), 0.42, 0, z[1], 0, -0.1);
    cloth.castShadow = true;
    const red = k.lit('#7a1a12', { side: THREE.DoubleSide, flatShading: false });
    const lx = -Math.sin(0.022) * DIAL.y, cs = Math.cos(0.12), sn = Math.sin(0.12);
    const sets = [seconds([[TALL + lx, DIAL.y, z[0] + 0.152, DIAL.r, 0.022], [STOOL - 0.085 * sn, 0.69, z[2] + 0.085 * cs, 0.08, 0]])];
    k.add(G, sets[0].g, red);
    if (wall) {
      const w = builder();
      wallClock(w, STOOL + 0.02, 1.66, face); k.add(c.wall, w.geometry(), solid);
      sets.push(seconds([[STOOL + 0.02, 1.66, face + 0.1, 0.165, -0.07]])); k.add(c.wall, sets[1].g, red);
    }
    // (For whoever finds it: where its trunk and its dial are; the others, for the light to go to.)
    const at = (x, y) => [(x + (wall ? 0 : -0.3)) * K, y * K], out = (face + 0.36 + (wall ? 0 : -0.35)) * K;
    const show = c.show = { beat: null, frame: 'wall', stands: true, hand: at(TALL + 0.13, 1.2), dial: at(TALL, DIAL.y), others: [at(STOOL, wall ? 1.66 : 0.69), at(0.42, 1.2)], out, tries: 1.4 };
    return (t) => { const s = show.beat ?? t % 4, q = SECOND + 0.105 * strain(show.beat === null ? s - 1 : s % show.tries); for (const o of sets) o.set(q); };
  },
};
