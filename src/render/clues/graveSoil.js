// GS Grave Soil Indoors (redesigned 2026-12-30). Churchyard earth carried in and spread on the floor of a room as deep as a
// mattress, and the shape of somebody pressed into it: their head, shoulders, hips and heels, where the weight was. A length of
// rotten coffin with its handle still on; the funeral lilies, brown, as they slid off.
// Beat: a few beetles come up in the hollow, cross it, and dig themselves in again.
//
// True of every holder: something that belongs in a grave has brought the grave with it. No bones, no track, no blood.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const W = 2.7, D = 3.7, TAU = Math.PI * 2;      // the patch, metres (drawn at 80%): x across them, z along them, their head at -z
const CHEST = [0.02, -0.46];
const oval = (x, z, cx, cz, rx, rz) => Math.hypot((x - cx) / rx, (z - cz) / rz);
const limb = (x, z, ax, az, bx, bz, r0, r1) => { const dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - ax - dx * t, z - az - dz * t) / mix(r0, r1, t), t]; };
// How deep they lay, 0..1, at a spot: each part of them [how far from it (1 its edge), how hard it pressed].
function pressed(x0, z0) {
  const x = x0 + 0.05 * (fbm(x0 * 5 + 3, z0 * 5, 3) - 0.5), z = z0 + 0.05 * (fbm(x0 * 5 + 40, z0 * 5 + 7, 3) - 0.5);
  const parts = [[oval(x, z, 0.03, -1.06, 0.115, 0.15), 1], [oval(x, z, 0.02, -0.86, 0.075, 0.13), 0.4], [oval(x, z, 0.01, -0.58, 0.27, 0.22), 1], [oval(x, z, 0.01, -0.3, 0.2, 0.3), 0.62], [oval(x, z, 0.0, 0.03, 0.225, 0.2), 1]];
  let q = limb(x, z, -0.105, 0.1, -0.13, 0.6, 0.115, 0.08); parts.push([q[0], 0.85 - 0.45 * q[1]]); q = limb(x, z, -0.13, 0.6, -0.125, 1.1, 0.075, 0.06); parts.push([q[0], 0.45 + 0.55 * q[1]]);
  q = limb(x, z, 0.11, 0.1, 0.2, 0.58, 0.115, 0.08); parts.push([q[0], 0.85 - 0.45 * q[1]]); q = limb(x, z, 0.2, 0.58, 0.15, 1.08, 0.075, 0.06); parts.push([q[0], 0.45 + 0.55 * q[1]]);
  q = limb(x, z, -0.27, -0.58, -0.37, -0.02, 0.065, 0.05); parts.push([q[0], 0.7]); q = limb(x, z, 0.28, -0.56, 0.33, -0.22, 0.065, 0.05); parts.push([q[0], 0.7]); q = limb(x, z, 0.33, -0.22, 0.12, -0.12, 0.05, 0.05); parts.push([q[0], 0.5]);
  // (Run together, as earth does: one hollow, not a doll's parts.)
  let sum = 0, hard = 0, all = 0; for (const [d, w] of parts) { const e = Math.exp(-4.2 * d); sum += e; hard += w * e * e; all += e * e; }
  const near = -Math.log(sum + 1e-9) / 4.2;
  return [(0.45 + 0.55 * hard / (all + 1e-9)) * (1 - step(0.62, 1.08, near)), near];
}
function sculpt(x, z) {
  const ragged = fbm(x * 2.1 + 11, z * 2.1 + 5, 4) - 0.5, m = 1.0 - Math.max(Math.abs(x) / 0.92, 0.9 * Math.hypot(x / 0.95, z / 1.56), Math.abs(z) / 1.56) + ragged * 0.5;        // above 0: the bed of earth
  const bed = step(0, 0.34, m), [deep, near] = pressed(x, z), lip = Math.exp(-(((near - 1.4) / 0.3) ** 2)) * (0.5 + 0.8 * fbm(x * 4, z * 4 + 9, 2));
  const clod = fbm(x * 7, z * 7, 3), lump = step(0.6, 0.78, clod), crumb = noise(x * 33, z * 33);
  let h = 0.004 + bed * (0.12 + 0.05 * (fbm(x * 2.6, z * 2.6 + 30, 2) - 0.4) + 0.05 * lip + 0.055 * lump + 0.022 * (clod - 0.5) + 0.007 * crumb);
  h = mix(h, 0.022 + 0.006 * fbm(x * 12, z * 12, 2) + 0.004 * lump, deep * 0.95);
  // Past its edge, crumbs by themselves on the floor.
  const loose = (1 - bed) * step(0.76, 0.84, noise(x * 27 + 5, z * 27)) * step(-0.52, -0.05, m), edge = step(0, 0.12, W / 2 - Math.abs(x)) * step(0, 0.12, D / 2 - Math.abs(z));
  return { h: h + 0.014 * loose, bed, deep, lump, a: Math.max(step(0.0, 0.1, m), loose) * edge };
}
const LOAM = lin('#463424'), BLACK = lin('#1c140d'), CLAY = lin('#6b4e33'), ROOT = lin('#8d7a5c'), DAMP = lin('#19110b'), CHALK = lin('#a39a85');
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
function surface(x, z, s, dent) {
  const grain = fbm(x * 17, z * 17, 2), speck = noise(x * 48, z * 48);
  let c = lerp3(BLACK, LOAM, 0.35 + grain * 0.85 - dent * 6);
  c = lerp3(c, CLAY, 0.75 * step(0.56, 0.74, fbm(x * 3.1 + 60, z * 3.1, 3)) * (0.5 + 0.5 * grain));
  c = lerp3(c, DAMP, 0.86 * s.deep);                                                          // pressed smooth, and damp, where they were
  const root = Math.abs(fbm(x * 6 + 20, z * 6 + 80, 2) - 0.5); if (root < 0.006 && noise(x * 5, z * 5 + 3) > 0.68) c = lerp3(c, ROOT, 0.32 * (1 - 0.6 * s.deep));
  if (speck > 0.975) c = lerp3(c, CHALK, 0.65 * (1 - 0.7 * s.deep));
  c = c.map((n) => n * (1 - 0.55 * clamp01(dent * 13)) * (0.84 + 0.32 * grain) * (1 + 6 * clamp01(-dent)));
  return { c, wet: clamp01(0.08 + 0.2 * s.deep * grain + (grain - 0.5) * 0.25), a: s.a };
}

// The piece of coffin, its handle, and the lilies.
function buried() {
  const pos = [], col = [], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const tri = (a, b, c, hex) => { tint.set(hex); for (const p of [a, b, c]) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b); } };
  const quad = (a, b, c, d, hex) => { tri(a, b, c, hex); tri(a, c, d, hex); };
  const rod = (a, b, r, hex) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), s = new THREE.Vector3(0.3, 1, 0.2).cross(d).normalize(), t = d.clone().normalize().cross(s), at = (i, e) => { const q = i / 4 * TAU; return A.clone().addScaledVector(d, e).addScaledVector(s, Math.cos(q) * r).addScaledVector(t, Math.sin(q) * r).toArray(); }; for (let i = 0; i < 4; i++) quad(at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), hex); };
  // Side board of it: split off along the grain at both ends, black at the edges, one end sunk in the earth.
  M.makeRotationFromEuler(new THREE.Euler(-0.95, 1.25, 0.12, 'YXZ')).setPosition(0.72, 0.17, -0.92);
  const L = [-0.52, -0.45, -0.5, -0.36, -0.43, -0.33], R = [0.4, 0.55, 0.43, 0.6, 0.47, 0.52], WOOD = ['#5a4431', '#4a3727', '#604a35', '#503c2a', '#564130'];
  for (let i = 0; i < 5; i++) {
    const y0 = -0.13 + i * 0.052, y1 = y0 + 0.052, l = [L[i], L[i + 1]], q = [R[i], R[i + 1]];
    quad([l[0], y0, 0.013], [q[0], y0, 0.013], [q[1], y1, 0.013], [l[1], y1, 0.013], WOOD[i]); quad([q[0], y0, -0.013], [l[0], y0, -0.013], [l[1], y1, -0.013], [q[1], y1, -0.013], '#2c2018');
    quad([q[0], y0, 0.013], [q[0], y0, -0.013], [q[1], y1, -0.013], [q[1], y1, 0.013], '#a5835a'); quad([l[0], y0, -0.013], [l[0], y0, 0.013], [l[1], y1, 0.013], [l[1], y1, -0.013], '#a5835a');
  }
  quad([L[5], 0.13, 0.013], [R[5], 0.13, 0.013], [R[5], 0.13, -0.013], [L[5], 0.13, -0.013], '#6a5340');
  for (const x of [-0.12, 0.2]) { quad([x - 0.035, -0.05, 0.016], [x + 0.035, -0.05, 0.016], [x + 0.03, 0.05, 0.016], [x - 0.03, 0.05, 0.016], '#6d6143'); rod([x, 0, 0.014], [x, -0.02, 0.055], 0.008, '#54492f'); rod([x, -0.02, 0.055], [x, -0.07, 0.05], 0.007, '#54492f'); }
  rod([-0.17, -0.07, 0.05], [0.25, -0.07, 0.05], 0.013, '#7c6c45');
  // Lilies, brown at the lip, on slack stalks, tied with black.
  M.identity();
  for (const [turn, len, y, open] of [[2.5, 0.5, 0.15, 1], [2.72, 0.56, 0.17, 0.8], [2.95, 0.47, 0.15, 1.1], [2.3, 0.4, 0.14, 0.6]]) {
    const kx = 0.47, kz = 0.18, dx = Math.sin(turn), dz = Math.cos(turn), tip = [kx + dx * len, y + 0.01, kz + dz * len], mid = [kx + dx * len * 0.55, y + 0.035, kz + dz * len * 0.55];
    rod([kx - dx * 0.26, y - 0.03, kz - dz * 0.26], [kx, y, kz], 0.008, '#4b4a28'); rod([kx, y, kz], mid, 0.007, '#55532e'); rod(mid, tip, 0.006, '#5e5a34');
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + turn, w = 0.075 * open, out = [Math.cos(a), Math.sin(a)], at = (f, r, s) => { const cx = out[0] * r - out[1] * s, cy = out[1] * r + out[0] * s; return [tip[0] + dx * f + dz * cx, Math.max(y - 0.03, tip[1] + cy * 0.8 - f * 0.25), tip[2] + dz * f - dx * cx]; };
      const root = at(0, 0.008, 0), l = at(0.085, w * 0.62, -0.024), r = at(0.085, w * 0.62, 0.024), end = at(0.12 + 0.02 * (i % 2), w * 1.35, 0.012);
      tri(root, l, r, i % 2 ? '#b8a881' : '#a89870'); tri(l, end, r, i % 3 ? '#7c5c38' : '#8f7247');
    }
  }
  for (let i = 0; i < 3; i++) rod([0.43 + i * 0.012, 0.165, 0.13 + i * 0.02], [0.53 + i * 0.01, 0.16, 0.19 + i * 0.02], 0.014, '#141114');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

// What lives in it. Beetles that come up round a spot, run from the light, and dig in; worms that draw themselves back down.
const BUGS = 42, WORMS = 7, SEG = 7;
function crawlers(at) {
  const rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5), tris = BUGS * 8 + WORMS * SEG * 4, p = new Float32Array(tris * 9), n = new Float32Array(tris * 9), col = new Float32Array(tris * 9), g = new THREE.BufferGeometry(), c = new THREE.Color();
  for (let i = 0; i < tris * 3; i++) { if (i < BUGS * 24) c.set((i % 24) < 12 ? '#33241a' : '#0c090a'); else c.set(((i / 12) | 0) % 2 ? '#a8705f' : '#8d5548'); c.toArray(col, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
  const bugs = Array.from({ length: BUGS }, (_, i) => { const a = i * 2.4, r = 0.05 + 0.15 * rnd(i, 1); return { x: at[0] + Math.cos(a) * r, z: at[1] + Math.sin(a) * r * 1.3, a: a + (rnd(i, 2) - 0.5) * 1.3, from: 0.04 * i * (0.5 + rnd(i, 3)), last: 1.3 + 1.2 * rnd(i, 4), v: 0.34 + 0.3 * rnd(i, 5), size: 1.15 + 0.9 * rnd(i, 6), bend: (rnd(i, 7) - 0.5) * 2.4 }; });
  const worms = Array.from({ length: WORMS }, (_, i) => ({ x: at[0] + (rnd(i, 11) - 0.5) * 0.42, z: at[1] + (rnd(i, 12) - 0.5) * 0.5, a: i * 1.9, from: 0.1 * i, last: 1.9 + rnd(i, 13), len: 0.2 + 0.12 * rnd(i, 14) }));
  const O = [[0, 0.95], [0.62, 0.5], [0.72, -0.2], [0.4, -0.95], [-0.4, -0.95], [-0.72, -0.2], [-0.62, 0.5]];
  let k = 0;
  const put = (x, y, z, nx, ny, nz) => { p[k] = x; n[k++] = nx; p[k] = y; n[k++] = ny; p[k] = z; n[k++] = nz; };
  return { g, set(s, many = 1) {      // s: seconds since they were disturbed
    k = 0;
    bugs.forEach((b, i) => {
      const t = i < BUGS * many ? s - b.from : -1, u = t / b.last;
      if (!(u > 0 && u < 1)) { for (let j = 0; j < 24; j++) put(0, -1, 0, 0, 1, 0); return; }
      // In little runs, stopping between.
      const go = t - 0.075 * Math.sin(t * 13 + i), a = b.a + b.bend * u + 0.22 * Math.sin(t * 9 + i * 2), x = b.x + Math.cos(b.a + b.bend * u * 0.5) * go * b.v, z = b.z + Math.sin(b.a + b.bend * u * 0.5) * go * b.v;
      const y = sculpt(x, z).h + 0.018 - 0.042 * Math.max(1 - step(0, 0.16, u), step(0.86, 1, u)), S = 0.021 * b.size, ca = Math.cos(a), sa = Math.sin(a);
      const P = (e) => { const [q, f] = O[(e + 7) % 7]; return [x + ca * f * S * 1.25 - sa * q * S, y - 0.004, z + sa * f * S * 1.25 + ca * q * S]; };
      for (let e = 0; e < 7; e++) { const A = P(e), B = P(e + 1), nx = (A[0] + B[0]) / 2 - x, nz = (A[2] + B[2]) / 2 - z, l = 0.6 / S; put(x, y + 0.013 * b.size, z, 0, 1, 0); put(...B, nx * l, 0.7, nz * l); put(...A, nx * l, 0.7, nz * l); }
      const wig = Math.sin(t * 60 + i) * 0.25;                                                         // (its legs, a blur)
      put(x - sa * S * 1.7 + ca * S * wig, y - 0.003, z + ca * S * 1.7 + sa * S * wig, 0, 1, 0); put(x + sa * S * 1.7 - ca * S * wig, y - 0.003, z - ca * S * 1.7 - sa * S * wig, 0, 1, 0); put(x + ca * S * 0.5, y, z + sa * S * 0.5, 0, 1, 0);
    });
    worms.forEach((w, i) => {
      const t = s - w.from, u = many < 1 ? -1 : t / w.last, out = u > 0 && u < 1 ? step(0, 0.25, u) * (1 - step(0.45, 1, u)) : 0;
      let prev = null, x = w.x, z = w.z, a = w.a;
      for (let e = 0; e <= SEG; e++) {
        const f = e / SEG, d = out * w.len / SEG; a += 0.62 * Math.sin(t * 3.1 + e * 0.8 + i * 2); if (e) { x += Math.cos(a) * d; z += Math.sin(a) * d; }
        const y = out ? sculpt(x, z).h + 0.010 + 0.02 * out * Math.max(0, Math.sin(t * 3.7 + e * 1.1 + i)) - (e ? 0 : 0.015) : -1, r = 0.0105 * (1 - 0.6 * f ** 3) * (e ? 1 : 0.6);
        const now = [[x - Math.sin(a) * r, y, z + Math.cos(a) * r], [x, y + r * 1.6, z], [x + Math.sin(a) * r, y, z - Math.cos(a) * r]];
        if (prev) for (const [q, side] of [[0, -1], [1, 1]]) { const N = [Math.sin(a) * side * 0.7, 0.7, -Math.cos(a) * side * 0.7]; for (const v of [prev[q], now[q], now[q + 1], prev[q], now[q + 1], prev[q + 1]]) put(...v, ...N); }
        prev = now;
      }
    });
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  } };
}
const XS = Array.from({ length: 23 }, (_, i) => (i / 22 - 0.5) * W * 0.98), ZS = Array.from({ length: 28 }, (_, i) => (i / 27 - 0.5) * D * 0.96);

export const graveSoil = {
  clears: () => [[0, 0, 0.85], [0, -0.8, 0.7], [0, 0.8, 0.7], [-0.95, -0.35, 0.5]],
  paint(g, r) {   // the dirt ground into the floor round it
    const s = g.createRadialGradient(128, 128, 20, 128, 128, 88); s.addColorStop(0, 'rgba(14,10,7,0.75)'); s.addColorStop(0.55, 'rgba(14,10,7,0.42)'); s.addColorStop(1, 'rgba(14,10,7,0)');
    g.save(); g.translate(128, 128); g.scale(0.72, 1); g.translate(-128, -128); g.fillStyle = s; g.fillRect(20, 20, 216, 216); g.restore();
    for (let i = 0; i < 170; i++) { const a = r() * TAU, q = 34 + r() ** 0.7 * 62; g.fillStyle = `rgba(${26 + r() * 22},${18 + r() * 14},${11 + r() * 9},${0.45 + r() * 0.5})`; g.beginPath(); g.arc(128 + Math.cos(a) * q * 0.75, 128 + Math.sin(a) * q, 0.4 + r() ** 3 * 2, 0, TAU); g.fill(); }
  },
  prop(k, P, c) {
    const baked = k.bake('graveSoil', () => bakeRelief({ w: W, d: D, sample: sculpt, surface, px: 372 }));
    const mat = k.ground(reliefMaterial(baked, { shine: 0.22, lift: 0.42 }));
    const earth = k.lay(P, reliefGeometry(baked, { xs: XS, zs: ZS, sample: sculpt, alpha: (x, z) => sculpt(x, z).a }), mat);
    earth.receiveShadow = true;
    k.lay(P, buried(), k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#2a221a', emissiveIntensity: 0.5 }))).castShadow = true;
    const life = crawlers(CHEST), alive = k.add(P, life.g, k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    alive.castShadow = false; alive.renderOrder = 4;
    const u = mat.userData.beat, K = c.size ?? 0.8;
    // (For whoever finds it: along is across them, from their right side; right is toward their feet.) `body`: where the light goes, feet to head.
    const show = c.show = { beat: null, frame: 'trail', prints: [[CHEST[0] * K, CHEST[1] * K]], last: [0.3 * K, 0], body: [[0, 1.05 * K], [0, -1.05 * K]], zoom: 0, close: { at: [-0.3 * K, 0.05, 0.02], from: [0.55, 1.75, 0.6] },
      light(along, right, a) { u.uTorch.value.set(along / K, right / K, a); u.uLamp.value.set(-0.6, 0, 0.8); } };
    let was = null;
    return (t) => {
      const own = show.beat === null, s = own ? t % 13 - 7 : show.beat, now = s > 0 && s < 6 ? s : -1;
      if (own) u.uTorch.value.z = 0;
      if (now === was) return;
      was = now; alive.visible = now >= 0; if (!alive.visible) return;
      alive.position.y = earth.userData.flat ? earth.geometry.attributes.position.getY(0) - earth.userData.flat[1] : 0;      // (the floor of a room is level: as high as the earth was laid)
      life.set(now, own ? 0.25 : 1);
    };
  },
};
