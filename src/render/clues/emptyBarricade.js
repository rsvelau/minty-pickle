// BA Barricaded From Inside (redesigned 2026-12-31). Everything in the room is stacked against its door: a wardrobe jammed into the
// frame, a chest and an upended table to either side, a mattress, a case and a chair on top. They shut themselves in the wardrobe,
// and tied its doors together with a belt, from inside. The belt is still tied. There is only their coat, and the shape of them, worn
// into the back of it by however long they sat there.
// Beat (once it has been opened): one of its doors drifts slowly to, on its bad hinge, and slowly open.
//
// How it got there: they built it themselves, then hid. How anyone got in: where the door stands ajar into the room, it has been forced,
// and has shoved the pile back with it (the stack hangs on the leaf's own angle, `pose`). No creature moves anything; no blood, no body,
// nothing written. True of every holder: all of them come for somebody shut in alone at night, and a wardrobe is no use against them.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5), V = (...a) => new THREE.Vector3(...a);
const blend = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const seg = (u, v, a, b, c, d) => { const x = c - a, y = d - b, t = clamp01(((u - a) * x + (v - b) * y) / (x * x + y * y)); return Math.hypot(u - a - x * t, v - b - y * t); };

// --- one texture for all of it: [x, y, w, h] in pixels ----------------------------------------------------------------------------------
const R = { front: [0, 0, 128, 256], inside: [128, 0, 128, 256], back: [256, 0, 256, 256], wood: [0, 256, 256, 128], drawer: [256, 256, 128, 64], pale: [256, 320, 128, 64], coat: [0, 384, 192, 128], tick: [192, 384, 128, 128], plain: [320, 384, 192, 128], case: [384, 256, 128, 128] };
const PLAIN = ['#15100c', '#6e6552', '#38261b', '#5d574c', '#8d8166', '#2c2622'];      // dark; bone and wax; belt; iron; linen; wick
const OAK = lin('#46332a'), DEEP = lin('#1b100a'), VENEER = lin('#64503d'), RAW = lin('#8d7b60'), BLOOM = lin('#7f7868'), GREASE = lin('#0f0a07'), INNER = lin('#4a3726'), SCORE = lin('#b79a70'), WOOL = lin('#3f4038'), WORN = lin('#67624f'), SALT = lin('#7a745f');
const TICK = lin('#7b725d'), STRIPE = lin('#3b424d'), SWEAT = lin('#5f4a25'), HIDE = lin('#4b3221');
const grain = (x, y) => 0.62 * noise(x * 3, y * 46) + 0.38 * noise(x * 9 + 40, y * 130);
// Somebody sitting with their knees drawn up, seen from the front: how far off them a spot is, in their own widths. x across from the middle, y up, metres.
const sat = (x, y) => Math.min(Math.hypot(x / 0.1, (y - 0.86) / 0.125), seg(x, y, 0, 0.66, 0, 0.2) / 0.2, seg(x, y, -0.16, 0.6, 0.16, 0.6) / 0.11, seg(x, y, -0.17, 0.06, -0.14, 0.42) / 0.1, seg(x, y, 0.17, 0.06, 0.14, 0.42) / 0.1);
// Nails, four to a pull, down and in to where the doors met.
const SCORES = Array.from({ length: 15 }, (_, i) => ({ x: 0.1 + 0.75 * rnd(i, 1), y: 0.12 + 0.72 * rnd(i, 2), dx: 0.1 + 0.16 * rnd(i, 3), dy: -0.09 - 0.15 * rnd(i, 4) }));
const scored = (u, v) => { let d = 1; for (const s of SCORES) { if (Math.abs(u - s.x) > 0.4 || Math.abs(v - s.y) > 0.32) continue; for (let f = 0; f < 4; f++) d = Math.min(d, seg(u * 0.465, v * 1.5, (s.x + f * 0.045) * 0.465, (s.y + 0.012 * Math.abs(f - 1.4)) * 1.5, (s.x + s.dx + f * 0.038) * 0.465, (s.y + s.dy) * 1.5) + 0.0016 * f); } return d; };
const PAINT = {
  front(u, v) {      // a door from outside: two sunk panels, the varnish gone to scales, the veneer lifting off at the foot
    const pv = v > 0.52 ? (v - 0.56) / 0.36 : (v - 0.08) / 0.38, edge = Math.min(Math.min(u - 0.17, 0.83 - u) * 0.46, Math.min(pv, 1 - pv) * 0.55), g = grain(v, u), old = fbm(u * 3, v * 7, 4), scale = 0.7 * noise(u * 38 + 5 * old, v * 7) + 0.3 * noise(u * 90, v * 40);
    let c = blend(OAK, VENEER, 0.2 + 0.75 * g); c = blend(c, DEEP, 0.7 * step(0.5, 0.68, scale) * step(0.38, 0.6, old)); c = blend(c, BLOOM, 0.5 * step(0.6, 0.78, fbm(u * 5 + 30, v * 9, 3)));
    const lift = step(0.02, 0.05, 0.3 * (fbm(u * 5, v * 11 + 60, 4) - 0.32) - 0.55 * v); c = blend(c, blend(RAW, DEEP, 0.4 + 0.5 * noise(v * 9, u * 50)), lift * 0.85);
    c = blend(c, GREASE, 0.6 * (1 - step(0.02, 0.2, Math.hypot((u - 0.93) * 0.46, (v - 0.64) * 1.5))));      // round the knob
    return c.map((q) => q * (1 - 0.62 * (1 - step(0, 0.012, Math.abs(edge)))) * (edge > 0 ? 0.84 : 1.04) * (0.6 + 0.4 * step(0, 0.12, v)));
  },
  inside(u, v) {      // and from inside
    const g = grain(v, u), n = scored(u, v), near = step(0.55, 1, u) * (1 - Math.abs(v - 0.52));
    let c = blend(INNER, DEEP, 0.65 * g); c = blend(c, GREASE, 0.75 * near * step(0.3, 0.62, fbm(u * 6, v * 13, 3)));
    c = blend(c, SCORE, (1 - step(0.0015, 0.0042, n)) * (0.6 + 0.4 * noise(u * 70, v * 90))); return c.map((q) => q * (n > 0.0042 && n < 0.0075 ? 0.5 : 1));
  },
  back(u, v) {      // the boards at the back, and who sat against them
    const x = (u - 0.5) * 0.93, y = v * 1.5, plank = (u * 5) % 1, d = sat(x, y) + 0.5 * (fbm(u * 9, v * 14, 4) - 0.5) + 0.12 * (noise(u * 60, v * 90) - 0.5);
    let c = blend(INNER, DEEP, 0.55 * grain(v * 1.5, u * 0.9 + Math.floor(u * 5) * 3)); c = blend(c, BLOOM, 0.5 * step(1.15, 1.5, d) * (1 - step(1.7, 2.7, d)) * step(0.35, 0.6, fbm(u * 8 + 5, v * 12, 3)));
    c = blend(c, SCORE, 0.32 * (1 - step(0.03, 0.2, Math.abs(d - 1.22)))); c = blend(c, GREASE, 0.96 * (1 - step(0.75, 1.15, d)));
    const n = scored((u * 1.9) % 1, clamp01(v * 1.15 - 0.1)); c = blend(c, SCORE, 0.75 * (1 - step(0.0015, 0.004, n)) * step(0.9, 1.3, d) * step(0.3, 0.5, v));
    return c.map((q) => q * (plank < 0.035 ? 0.25 : 1));
  },
  wood(u, v) { const g = grain(u * 1.6, v * 0.8), old = fbm(u * 7, v * 5 + 11, 4); let c = blend(OAK, VENEER, 0.8 * g); c = blend(c, DEEP, 0.7 * step(0.5, 0.75, old)); c = blend(c, BLOOM, 0.4 * step(0.6, 0.75, fbm(u * 9 + 50, v * 8, 3))); return blend(c, RAW, 0.8 * step(0.86, 0.93, noise(u * 14, v * 120)) * step(0.4, 0.6, old)); },
  drawer(u, v) { const e = Math.min(Math.min(u, 1 - u) * 2, Math.min(v, 1 - v)); return PAINT.wood(u, v * 0.5).map((q) => q * (e < 0.07 ? 0.2 : e < 0.14 ? 1.35 : 0.95)); },
  pale(u, v) {      // the table's top: scrubbed, ringed, burnt
    let c = blend(RAW, OAK, 0.35 + 0.6 * grain(u, v * 0.5)); for (const [x, y, r] of [[0.3, 0.4, 0.13], [0.36, 0.55, 0.13], [0.72, 0.6, 0.12]]) c = blend(c, DEEP, 0.55 * (1 - step(0.008, 0.025, Math.abs(Math.hypot(u - x, (v - y) * 0.6) - r * 0.6))) * step(0.3, 0.5, noise(u * 9, v * 9)));
    return blend(c, GREASE, 0.7 * step(0.6, 0.78, fbm(u * 6, v * 4 + 20, 3)));
  },
  coat(u, v) {      // round it, and up it from the hem: heavy wool, its front at u 0.25, the salt come out of it at the back and under the arms
    const w = 0.72 + 0.5 * noise(u * 190, v * 130), old = fbm(u * 8, v * 6, 4), open = Math.abs(u - 0.25); let c = blend(WOOL, WORN, 0.4 * step(0.42, 0.7, old)); c = blend(c, SALT, 0.6 * (1 - step(0.02, 0.1, Math.abs(old - 0.47 - 0.1 * (v - 0.6)))) * step(0.35, 0.7, v)); c = blend(c, SWEAT, 0.3 * step(0.86, 0.99, v));
    if (open < 0.012 + 0.05 * step(0.6, 1, v)) c = GREASE; if (Math.abs(u - 0.29) < 0.008 && Math.abs(((v * 6) % 1) - 0.5) < 0.09 && v > 0.25 && v < 0.75) c = SALT;
    return c.map((q) => q * w * (0.65 + 0.35 * step(0, 0.1, v)));
  },
  tick(u, v) { const f = (v * 9) % 1, old = fbm(u * 5, v * 5 + 9, 4); let c = blend(TICK, STRIPE, f > 0.3 && f < 0.56 ? 0.85 : 0); c = blend(c, SWEAT, 0.8 * step(0.42, 0.62, old)); return blend(c, DEEP, 0.6 * step(0.62, 0.75, fbm(u * 9 + 7, v * 9, 3))); },
  plain(u, v) { return lin(PLAIN[Math.min(5, Math.floor(u * 6))]).map((q) => q * (0.75 + 0.5 * noise(u * 90, v * 40))); },
  case(u, v) { const e = Math.min(u, 1 - u, v, 1 - v), s = Math.min(Math.abs(u - 0.27), Math.abs(u - 0.73)); let c = blend(HIDE, DEEP, step(0.4, 0.7, fbm(u * 6, v * 6, 4))); c = blend(c, SALT, 0.5 * step(0.66, 0.8, noise(u * 22, v * 22))); if (s < 0.045) c = blend(DEEP, HIDE, 0.35); return c.map((q) => q * (e < 0.03 ? 0.4 : 1)); },
};
function bakeAll() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  function* paint() {
    for (const [name, [x, y, w, h]] of Object.entries(R)) for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) { const o = ((y + j) * PX + x + i) * 4, c = PAINT[name]((i + 0.5) / w, (j + 0.5) / h); for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055); data[o + 3] = 255; }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}
const inR = (name, u, v) => { const [x, y, w, h] = R[name]; return [(x + 1.5 + clamp01(u) * (w - 3)) / PX, (y + 1.5 + clamp01(v) * (h - 3)) / PX]; };

// --- pieces ---------------------------------------------------------------------------------------------------------------------------------
function joiner(flip = 1) {
  const pos = [], uv = [], col = [], ix = [];
  let n = 0, M = new THREE.Matrix4();
  const quad = (P, U, shade) => { const at = pos.length / 3; P.forEach((p, i) => { p.applyMatrix4(M); pos.push(p.x * flip, p.y, p.z); uv.push(...U[i]); const s = shade[i] ?? shade[0]; col.push(s, s, s); }); if (flip > 0) ix.push(at, at + 1, at + 2, at, at + 2, at + 3); else ix.push(at, at + 2, at + 1, at, at + 3, at + 2); };
  return {
    quad,
    at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z); return this; },
    // A box about (x, y, z). `skin`: what is on a face, {f, b, l, r, t, d} or all; wood is cut from the plank along its length. `skip`: faces nobody sees.
    box(w, h, d, x, y, z, tone = 1, skin = {}, skip = '') {
      const a = [w / 2, h / 2, d / 2], faces = { f: [0, 1, 2, 1], b: [0, 1, 2, -1], r: [2, 1, 0, 1], l: [2, 1, 0, -1], t: [0, 2, 1, 1], d: [0, 2, 1, -1] };
      for (const [k, [i, j, m, s]] of Object.entries(faces)) {
        if (skip.includes(k)) continue;
        const turn = (m === 0 ? -s : m === 1 ? -s : s), pt = (p, q) => { const v = [x, y, z]; v[i] += p * a[i] * turn; v[j] += q * a[j]; v[m] += s * a[m]; return V(...v); };
        const P = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], name = typeof skin === 'string' ? skin : skin[k], plain = typeof name === 'number'; let U;
        if (plain) { const u = (name + 0.5) / 6; U = [inR('plain', u, 0.3), inR('plain', u, 0.3), inR('plain', u, 0.7), inR('plain', u, 0.7)]; }
        else if (name) U = [inR(name, 0, 0), inR(name, 1, 0), inR(name, 1, 1), inR(name, 0, 1)];
        else { const A = a[i] * 2, B = a[j] * 2, long = Math.min(1, Math.max(A, B) / 1.5), wide = Math.min(1, Math.min(A, B) / 0.75), u0 = (1 - long) * rnd(n, 3), v0 = (1 - wide) * rnd(n, 5), c = [[0, 0], [1, 0], [1, 1], [0, 1]]; U = c.map(([p, q]) => (A >= B ? inR('wood', u0 + p * long, v0 + q * wide) : inR('wood', u0 + q * long, v0 + p * wide))); n++; }
        const lit = tone * { f: 1, b: 0.6, l: 0.78, r: 0.86, t: 1.15, d: 0.4 }[k];
        quad(P, U, P.map((p) => lit * (0.55 + 0.45 * step(0, 0.35, p.y)) * (0.9 + 0.2 * rnd(n, p.x * 7))));
      }
      return this;
    },
    // A tube through `pts`, `r` thick, of `sides`, with ends.
    tube(pts, r, sides, name, tone = 1, ends = null) {
      const L = pts.map((p) => V(...p)), rings = L.map((p, i) => { const d = V().subVectors(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)]).normalize(), a = V(0, 1, 0).cross(d); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = V().crossVectors(d, a); return Array.from({ length: sides + 1 }, (_, s) => { const w = s / sides * Math.PI * 2; return V().copy(p).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r); }); });
      const U = (i, s) => (typeof name === 'number' ? inR('plain', (name + 0.5) / 6, 0.5) : inR(name, i / (L.length - 1), s / sides));
      for (let i = 0; i < L.length - 1; i++) for (let s = 0; s < sides; s++) quad([rings[i][s].clone(), rings[i][s + 1].clone(), rings[i + 1][s + 1].clone(), rings[i + 1][s].clone()], [U(i, s), U(i, s + 1), U(i + 1, s + 1), U(i + 1, s)], [s, s + 1, s + 1, s].map((q) => tone * (0.75 + 0.35 * Math.sin(q / sides * Math.PI * 2 + 0.6))));
      if (ends !== null) for (const [e, o] of [[0, 1], [L.length - 1, -1]]) for (let s = 0; s < sides; s += 2) { const g = rings[e], c = L[e], q = [c.clone(), g[s].clone(), g[s + 1].clone(), g[Math.min(sides, s + 2)].clone()], u = inR('plain', (ends + 0.5) / 6, 0.5); if (o > 0) q.reverse(); quad(q, [u, u, u, u], [0.5, 0.75, 0.75, 0.75].map((x) => x * tone)); }
      return this;
    },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; },
  };
}
function chair(j) {      // on its feet at the origin, its back at -z
  j.box(0.42, 0.035, 0.4, 0, 0.44, 0, 1);
  for (const x of [-0.18, 0.18]) { j.box(0.035, 0.43, 0.035, x, 0.215, 0.17, 0.9, {}, 'td'); j.box(0.035, 0.93, 0.035, x, 0.465, -0.18, 0.9, {}, 'd'); }
  for (const y of [0.62, 0.86]) j.box(0.33, 0.07, 0.018, 0, y, -0.18, 1, {}, 'lr');
  j.box(0.33, 0.02, 0.02, 0, 0.2, 0.17, 0.8, {}, 'lr');
}

// The wardrobe, its back on z = 0, in metres: its doors meet at x = 0 in the plane z = DEEPTH.
const CLEAR = 0.21;      // from the middle of the board's leaf: its knob stands out that far
const HALF = 0.49, DEEPTH = 0.5, TALL = 1.78, SILL = 0.17, DOOR = [0.465, 1.5], HINGE = 0.468, KNOB = 1.13;
function stack(side) {      // side: +1, the chest stands at its +x; -1: at its -x
  const j = joiner(side);
  j.at().box(0.98, SILL, 0.5, 0, SILL / 2, 0.25, 0.75, {}, 'bd'); j.box(1.06, 0.07, 0.55, 0, TALL - 0.035, 0.27, 1.05, {}, 'b'); j.box(1.0, 0.05, 0.51, 0, TALL - 0.092, 0.25, 0.7, {}, 'bt');
  for (const x of [-1, 1]) j.box(0.022, TALL - 0.28, 0.5, x * (HALF - 0.011), SILL + (TALL - 0.28) / 2, 0.25, 0.9, {}, 'td');
  j.box(0.94, 1.5, 0.016, 0, SILL + 0.75, 0.012, 0.95, { f: 'back' }, 'tdlr');
  j.tube([[-0.47, 1.6, 0.26], [0.47, 1.6, 0.26]], 0.012, 5, 3, 0.8);
  for (const [x, r] of [[-0.3, 0.3], [0.31, -0.5]]) { j.at(x, 1.6, 0.26, 0, r + 1.5, 0); j.box(0.36, 0.012, 0.014, 0, -0.1, 0, 0.8, 1); j.box(0.01, 0.09, 0.01, 0, -0.05, 0, 0.8, 3, 'td'); }
  // What they had with them: a quilt trodden to a nest, candle ends, a cup.
  const nest = (u, v) => V((u - 0.5) * 0.92, SILL + 0.015 + 0.13 * Math.hypot((u - 0.5) * 2, (v - 0.45) * 1.7) ** 1.6 * (0.6 + 0.8 * noise(u * 6, v * 5 + 3)), 0.03 + v * 0.43);
  j.at(); for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) { const q = [[a, b + 1], [a + 1, b + 1], [a + 1, b], [a, b]]; j.quad(q.map(([u, v]) => nest(u / 7, v / 4)), q.map(([u, v]) => inR('tick', u / 7, v / 4)), q.map(([u, v]) => 0.45 + 0.75 * (nest(u / 7, v / 4).y - SILL) / 0.16)); }
  for (const [x, z, h] of [[-0.34, 0.42, 0.05], [-0.28, 0.44, 0.025], [0.36, 0.43, 0.035]]) { j.tube([[x, SILL + 0.05, z], [x, SILL + 0.06 + h, z]], 0.019, 5, 1, 1.1, 1); j.box(0.004, 0.016, 0.004, x, SILL + 0.068 + h, z, 1, 0, 'td'); }
  // On top: a mattress, rolled and roped, a case, and a chair on its head.
  j.at(0, TALL + 0.145, 0.16, 0, 0, 0.02).tube([[-0.5, 0, 0], [-0.17, 0.006, 0], [0.17, -0.004, 0], [0.5, 0, 0]], 0.145, 9, 'tick', 1.05, 4);
  for (const x of [-0.27, 0.25]) j.tube([[x, 0, 0], [x + 0.022, 0, 0]], 0.151, 9, 2, 0.9);
  j.at(-0.2, TALL + 0.075, 0.42, 0, 0.22, 0).box(0.56, 0.15, 0.32, 0, 0, 0, 1, { f: 'case', t: 'case', b: 'case' }, 'd');
  j.at(0.16, TALL + 0.62, 0.3, Math.PI - 0.42, 0.5, 0.16); chair(j);
  // Beside it: the chest of drawers, one of them out, and another chair thrown on it.
  j.at(0.95, 0, 0.39, 0, 0.06, 0).box(0.56, 0.86, 0.4, 0, 0.43, 0, 0.95, {}, 'bd'); j.box(0.62, 0.03, 0.44, 0, 0.875, 0.01, 1.05, {}, 'd');
  for (let i = 0; i < 3; i++) { const y = 0.17 + i * 0.265, out = i === 1 ? 0.13 : 0.012; j.box(0.5, 0.235, out, 0, y, 0.2 + out / 2, i === 1 ? 1.1 : 1, { f: 'drawer', t: i === 1 ? 0 : undefined }, 'bd'); for (const x of [-0.14, 0.14]) j.box(0.045, 0.02, 0.022, x, y, 0.21 + out, 1.2, 3, 'bd'); }
  j.at(0.74, 1.1, 0.4, 0.12, 0.35, -1.5); chair(j);
  return j.done();
}
function table(side) {      // stood on its end against the wall by the door, its legs at the room. x from 0 away from the door, z out from the wall.
  const j = joiner(-side).at(0.33, 0, 0.055, -0.07, 0, 0.03);
  j.box(0.64, 1.12, 0.028, 0, 0.56, 0, 1, { b: 'pale' }, 'd'); for (const x of [-0.24, 0.24]) { j.box(0.02, 0.96, 0.09, x, 0.56, 0.058, 0.85, {}, 'b'); for (const y of [0.1, 1.02]) j.box(0.05, 0.05, 0.66, x, y, 0.34, 1, {}, 'b'); }
  for (const y of [0.1, 1.02]) j.box(0.46, 0.09, 0.02, 0, y, 0.058, 0.85, {}, 'blr');
  return j.done();
}
function door(s) {      // hinged at the origin; it runs to -s along x, shut; outside is +z
  const j = joiner(s), [w, h] = DOOR; j.at();
  const P = (x, y, z) => V(x - w, y, z), f = [[0, 0], [1, 0], [1, 1], [0, 1]];
  j.quad(f.map(([u, v]) => P(u * w, v * h, 0.022)), f.map(([u, v]) => inR('front', 1 - u, v)), [0.9, 0.9, 1.05, 1.05]);
  j.quad(f.map(([u, v]) => P(w - u * w, v * h, 0)), f.map(([u, v]) => inR('inside', u, v)), [0.9, 0.9, 1.05, 1.05]);
  j.box(w, h, 0.022, -w / 2, h / 2, 0.011, 0.9, {}, 'fb');
  for (const y of [0.12, 0.84]) for (const x of [0.085, w - 0.085]) j.box(0.012, y < 0.5 ? 0.57 : 0.54, 0.01, x - w, y + (y < 0.5 ? 0.285 : 0.27), 0.026, 1.25, {}, 'btd');
  j.tube([[0.035 - w, KNOB - SILL, 0.02], [0.035 - w, KNOB - SILL, 0.055]], 0.018, 6, 3, 1.4, 3);
  // Inside: a hook, and its end of the belt.
  j.box(0.02, 0.05, 0.02, 0.06 - w, KNOB - SILL, -0.012, 1, 3, 'f'); j.quad([[0.045, 0], [0.078, 0], [0.09, -0.3], [0.056, -0.3]].map(([x, y]) => P(x, KNOB - SILL + y, -0.03)).reverse(), f.map(() => inR('plain', 2.5 / 6, 0.5)), [0.9, 0.9, 0.9, 0.9]);
  return j.done();
}

// --- the coat: a loft along its back from hem to collar, and two sleeves -----------------------------------------------------------------------
const ROWS = 9, ROUND = 10, ARM = 5, ROUND2 = 6, BELT = 24;
// [y, z] of its back, hem to collar; the ends of the sleeves [x, y, z]; how thick: on its hanger, falling out, against someone, and down.
const POSES = [
  { back: [[0.44, 0.27], [0.72, 0.26], [1.0, 0.26], [1.28, 0.26], [1.52, 0.26]], cuff: [0.27, 0.84, 0.3], thick: 0.085 },
  { back: [[0.4, 0.33], [0.66, 0.42], [0.92, 0.54], [1.18, 0.7], [1.38, 0.86]], cuff: [0.25, 0.95, 1.05], thick: 0.085 },
  { back: [[0.36, 0.36], [0.6, 0.5], [0.84, 0.65], [1.06, 0.82], [1.24, 0.98]], cuff: [0.28, 0.88, 1.24], thick: 0.075 },
  { back: [[0.29, 0.2], [0.225, 0.47], [0.075, 0.64], [0.05, 0.92], [0.045, 1.16]], cuff: [0.52, 0.03, 1.36], thick: 0.034 },
];
function coat() {
  const N = (ROWS + 1) * (ROUND + 1) + 2 * (ARM + 1) * (ROUND2 + 1) + BELT, BELT0 = N - BELT, pos = new Float32Array(N * 3), uv = [], ix = [];
  const mesh = (at, rows, round) => { for (let i = 0; i < rows; i++) for (let s = 0; s < round; s++) { const k = at + i * (round + 1) + s; ix.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2); } };
  for (let i = 0; i <= ROWS; i++) for (let s = 0; s <= ROUND; s++) uv.push(...inR('coat', s / ROUND, i / ROWS)); mesh(0, ROWS, ROUND);
  for (const a of [0, 1]) { const at = (ROWS + 1) * (ROUND + 1) + a * (ARM + 1) * (ROUND2 + 1); for (let i = 0; i <= ARM; i++) for (let s = 0; s <= ROUND2; s++) uv.push(...inR('coat', 0.4 + 0.5 * s / ROUND2, 0.1 + 0.75 * (1 - i / ARM))); mesh(at, ARM, ROUND2); }
  // (And in the same mesh, the belt: six strips, `tie` below.)
  const col = new Float32Array(N * 3).fill(1);
  for (let i = 0; i < BELT; i++) { const knot = i > 7 && i < 16; uv.push(...inR('plain', ((i > 7 && i < 12 ? 3 : 2) + [0.2, 0.8, 0.8, 0.2][i % 4]) / 6, 0.1 + 0.8 * (i % 7) / 7)); col.fill([0.45, 0.45, 1.15, 1.15][i % 4] * (knot ? 1.5 : 1), (BELT0 + i) * 3, (BELT0 + i) * 3 + 3); if (i % 4 === 0) ix.push(...[0, 1, 2, 0, 2, 3].map((q) => BELT0 + i + q)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V(0, 0.8, 0.6), 2);
  const lines = POSES.map((p) => new THREE.CatmullRomCurve3(p.back.map(([y, z]) => V(0, y, z)))), A = V(), B = V(), d = V(), nrm = V(), q = V(), across = V(1, 0, 0);
  // fall: 0 on its hanger .. 1 out .. 2 on them .. 3 on the floor
  return { g, belt: BELT0, set(fall, sway = 0) {
    const i0 = Math.min(2, Math.floor(fall)), f = fall - i0, on = (t, v) => { lines[i0].getPoint(t, v); lines[i0 + 1].getPoint(t, q); return v.lerp(q, f); };
    const thick = mix(POSES[i0].thick, POSES[i0 + 1].thick, f), flat = step(2, 3, fall), x0 = 0.05 * flat + sway;
    let k = 0;
    const put = (x, y, z) => { pos[k++] = x; pos[k++] = Math.max(0.012, y); pos[k++] = z; };
    for (let i = 0; i <= ROWS; i++) {
      const t = i / ROWS, neck = step(0.88, 1, t), wide = mix(mix(0.25, 0.19, step(0, 0.55, t)), 0.225, step(0.55, 0.85, t)) * (1 - 0.68 * neck) * (1 + 0.16 * flat), deep = thick * (1 - 0.3 * neck);
      on(t, A); on(Math.max(0, t - 0.04), B); on(Math.min(1, t + 0.04), d).sub(B).normalize(); nrm.crossVectors(across, d).normalize();
      for (let s = 0; s <= ROUND; s++) { const w = s / ROUND * Math.PI * 2, r = 1 + (1 - neck) * 0.16 * Math.sin(w * 3 + t * 5) * (1 - 0.6 * t), c = Math.cos(w) * wide * r, e = -Math.sin(w) * deep * r * (1 + 0.5 * flat * noise(s * 2.1, i * 1.7)); put(x0 + c, A.y + nrm.y * e, A.z + nrm.z * e); }
    }
    const [C0, C1] = [POSES[i0].cuff, POSES[i0 + 1].cuff];
    for (const a of [-1, 1]) {
      on(0.84, A); const end = V(a * mix(C0[0], C1[0], f), mix(C0[1], C1[1], f), mix(C0[2], C1[2], f)), root = V(a * 0.17, A.y, A.z); if (a > 0) end.z -= 0.22 * flat;
      const elbow = root.clone().lerp(end, 0.5).add(V(a * (0.05 + 0.1 * flat), 0.02 * (1 - flat), 0.05 * flat)), arm = new THREE.QuadraticBezierCurve3(root, elbow, end);
      for (let i = 0; i <= ARM; i++) { const t = i / ARM; arm.getPoint(t, B); arm.getTangent(t, d); const u = V(0, 0, 1).cross(d); if (u.lengthSq() < 0.05) u.copy(across); u.normalize(); const v = V().crossVectors(d, u); for (let s = 0; s <= ROUND2; s++) { const w = s / ROUND2 * Math.PI * 2, r = mix(0.075, 0.062, t), h = flat * 0.55; const c = Math.cos(w) * r, e = Math.sin(w) * r; put(x0 + B.x + u.x * c + v.x * e, B.y + (u.y * c + v.y * e) * (1 - h), B.z + u.z * c + v.z * e); } }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  } };
}

export const emptyBarricade = {
  on: 'door',
  // (Room for the pile, for its doors, and for whoever opens them.)
  clears: (c) => { const l = Math.sign(c.latchX || 1); return [[-l * 0.95, 0.5, 0.6], [0, 0.6, 0.8], [l * 0.95, 0.6, 0.7], [l * 1.1, 1.0, 0.5], [0, 1.6, 0.6], [l * 0.2, 2.1, 0.5]]; },
  paint(g, r) {      // the floor scored, from all over the room to here
    for (let i = 0; i < 6; i++) { const x = 104 + i * 9 + r() * 5, to = 40 + r() * 170, y = 120 + r() * 90, off = 5 + r() * 4; for (const k of [0, off]) { g.strokeStyle = `rgba(${k ? '170,146,110' : '14,10,8'},${0.13 + 0.15 * r()})`; g.lineWidth = 0.7 + r() * 0.8; g.beginPath(); g.moveTo(x + k, 22); g.quadraticCurveTo(x + k + r() * 8, 70, to + k, y); g.stroke(); } }
  },
  prop(k, P, c) {
    const side = Math.sign(c.latchX || 1), baked = k.bake('emptyBarricade', bakeAll), uTorch = { value: new THREE.Vector4() };
    const G = k.group(P), T = k.group(P);
    const skin = () => { const uAt = { value: new THREE.Matrix4() }; const mat = k.texMat(baked.map, { transparent: false, alphaTest: 0, vertexColors: true, emissive: '#ffffff', emissiveMap: baked.map, emissiveIntensity: 0.2,
      onBeforeCompile(sh) {
        Object.assign(sh.uniforms, { uTorch, uAt });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn; uniform mat4 uAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = (uAt * vec4(position, 1.)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn; uniform vec4 uTorch;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 far = vIn - uTorch.xyz; far.z *= .55; totalEmissiveRadiance = totalEmissiveRadiance * vColor + diffuseColor.rgb * vec3(1., .88, .68) * uTorch.w * (exp(-dot(far, far) / .07) + .3 * exp(-dot(far, far) / .4));');
      }, customProgramCacheKey: () => 'clue-barricade' }); return { mat, uAt }; };
    const all = [], put = (par, geo, cast = true) => { const s = skin(), o = k.add(par, geo, s.mat); o.castShadow = cast; o.receiveShadow = true; all.push([o, s.uAt]); return o; };
    k.under(G, 2.3, 1.5).position.set(side * 0.2, 0, 0.35);
    put(G, stack(side)); put(T, table(side));
    const doors = [-1, 1].map((s) => { const o = put(G, door(s)); o.position.set(s * HINGE, SILL, DEEPTH); return o; });      // (-x, +x)
    const cloth = coat(), body = put(G, cloth.g); body.castShadow = true;
    // The belt, from hook to hook, knotted in the middle.
    const hook = [V(), V()], mid = V(), sp = cloth.g.attributes.position;
    const tie = () => {
      doors.forEach((o, i) => { const s = i ? 1 : -1; hook[i].set(-s * (DOOR[0] - 0.06), KNOB - SILL, -0.03).applyEuler(o.rotation).add(o.position); });
      mid.lerpVectors(hook[0], hook[1], 0.5); let n = cloth.belt;
      const quad = (a, b, h0, h1, z = 0) => { for (const [p, y] of [[a, -h0], [b, -h1], [b, h1], [a, h0]]) sp.setXYZ(n++, p.x, p.y + y, p.z + z); };
      const l = mid.clone().add(V(-0.022, 0, 0)), r = mid.clone().add(V(0.022, 0, 0)); quad(hook[0], l, 0.017, 0.012); quad(r, hook[1], 0.012, 0.017); quad(l, r, 0.027, 0.027, 0.01); quad(l.clone().add(V(0.007, 0, 0)), r.clone().add(V(-0.007, 0, 0)), 0.018, 0.018, 0.014); quad(mid, mid.clone().add(V(0.03, -0.1, 0)), 0.012, 0.014, 0.014); quad(mid, mid.clone().add(V(-0.04, -0.08, 0)), 0.012, 0.014, 0.014);
      sp.needsUpdate = true; cloth.g.computeVertexNormals();
    };
    // (For whoever finds it, metres in the wardrobe's own frame: x across it, y up, z out from its back.)
    const show = c.show = { beat: null, frame: 'own', hand: [0, KNOB], out: DEEPTH, pull: 0, open: 0, fall: 0, torch: [0, 0, 0, 0], KNOB, zoom: 0, close: null, gap: { at: [0.03, 1.12, 0.5], from: [-0.36, 1.5, 0.88] }, within: { at: [0, 0.76, 0.12], from: [0.2, 1.42, 1.16] } };
    // The stack stands on the leaf, as it hangs: shoved back with it, if it is ajar this way. Else hard in the frame.
    const reach = Math.abs(c.hingeX ?? 0.6);
    const pose = () => {
      const l = c.leaf, s = l && l.visible ? clamp01(Math.max(0, -Math.sin(l.rotation.y))) : 0, a = Math.asin(s), u = 0.6 + 0.04 * Math.min(1, s / 0.39), dir = side;
      G.position.set(-side * reach + dir * u * Math.cos(a) - dir * CLEAR * s, 0, u * s + CLEAR * Math.cos(a)); G.rotation.y = -dir * a;
      const off = 0.03 + Math.max(0, (CLEAR + 0.5) * s - 0.11); T.position.set(-side * (reach + off), 0, off > 0.13 ? 0.19 : 0.275);
      // What they face is the wardrobe, wherever it has come to.
      show.turn = G.rotation.y; show.mid = [G.position.x, G.position.z];
    };
    show.settle = pose; pose();
    let was = '', tied = true;
    const S = (t, a, b) => step(a, b, t);
    return (t) => {
      pose();
      const own = show.beat === null;
      const w = t % 15, drift = 1.2 * S(w, 5, 9) * (1 - S(w, 10.5, 14.5));
      // Found, it stays as it was left: open. (On the board it has been found.)
      const now = own ? { r: 1.95 - drift, l: 1.9, fall: 3, tied: false } : { r: show.open > 0 ? mix(show.pull, 1.95, show.open) : show.pull, l: show.open > 0 ? mix(0.35 * show.pull, 1.9, show.open) : 0.35 * show.pull, fall: show.fall, tied: show.open <= 0 };
      if (own) uTorch.value.set(0, 0, 0, 0); else uTorch.value.set(...show.torch);
      doors[0].rotation.y = -now.l; doors[1].rotation.y = now.r; 
      const key = now.fall.toFixed(3); if (key !== was) { was = key; cloth.set(now.fall); }
      if (now.tied) tie(); else if (tied) { for (let i = 0; i < BELT; i++) sp.setXYZ(cloth.belt + i, 0, 0.9, 0.2); sp.needsUpdate = true; } tied = now.tied;      // (given way: folded to nothing)
      for (const [o, u] of all) { o.updateMatrix(); u.value.copy(o.matrix); }
    };
  },
};
