// CP Pavement Cracked by Footsteps (2027-01-02). Something walked down the middle of the road, and every footfall went through it: four
// craters, one stride apart, left and right; the asphalt heaved up round each in plates, its cracks running from one to the next. One
// of them came down on a bicycle. What is in the crater is pressed flat; what is not stands up bent, and its front wheel still turns.
// (No foot can be made out in any of them: it is true of every holder. No rider, and no blood. Nothing walks there again: no footfall lands.)
// Beat: every 13 s a gust takes the wheel a little way round, and lets it settle back.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise } from './relief.js';

const TAU = Math.PI * 2, EVERY = 13, HALF = 1.28, PX = 256, DEPTH = 0.19;      // (metres, the bottom of a crater below the road)
// The craters, in the order it made them: [along, right of the middle, how wide].
const CRATERS = [[-2.62, 0.72, 0.37], [-0.84, -0.8, 0.4], [1.05, 0.62, 0.42], [2.62, -0.74, 0.4]], ON = 2;
// The crack that hasn't run yet: out of the third, to whoever kneels there.
const NEW = Math.atan2(-0.57, -1.3), FAR = 1.38;
// The bicycle: from its back wheel, in the crater, to its front one; the front wheel's middle, and the way its axle points.
const BACK = [1.13, 0.6], U = [-0.743, -0.669], V = [0.669, -0.743];
const HUB = new THREE.Vector3(0.36, 0.31, -0.09), AXLE = new THREE.Vector3(0.79, 0.6, 0.12).normalize(), R = 0.32;

const wrap = (a) => a - TAU * Math.round(a / TAU);
// What runs out of each: [angle, from, to, width, seed, how fast it swings away].
const CRACKS = CRATERS.map(([x, z], c) => {
  const out = [], n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i + 1.5 * noise(i * 7.3, c * 5.1)) / n * TAU, l = 0.72 + 0.62 * noise(i * 3.7 + 9, c * 8.3), w = 0.014 + 0.012 * noise(i * 5.1, c + 40);
    out.push([a, 0, l, w, i * 11 + c * 37, 0]);
    if (i % 2) out.push([a, 0.55, l * 0.95, w * 0.75, i * 11 + c * 37, i % 4 === 1 ? 0.75 : -0.75]);
  }
  for (const o of [c - 1, c + 1]) if (CRATERS[o]) out.push([Math.atan2(CRATERS[o][1] - z, CRATERS[o][0] - x), 0, 1.5, 0.024, c * 50 + o, 0]);      // (to the ones before it and after)
  return out;
});
const runs = ([a, from, , , seed, turn], r) => a + 0.8 * (noise(r * 2.2, seed) - 0.5) * Math.min(1, r * 1.4) + 0.14 * (noise(r * 13, seed + 5) - 0.5) + turn * Math.max(0, r - from);
const wide = (c, a) => CRATERS[c][2] * (1 + 0.34 * (noise(Math.cos(a) * 1.6 + c * 9, Math.sin(a) * 1.6 + 4) - 0.5)) * (1 + 0.14 * Math.abs(Math.cos(a)));

// One picture for the four, a quarter each: how deep, how cracked, the lie of it (for its slopes), and when the new crack gets there.
function bake() {
  const N = PX * 2, data = new Uint8Array(N * N * 4), by = (v) => Math.round(clamp01(v) * 255);
  function* work() {
    for (let c = 0; c < 4; c++) for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const x = ((i + 0.5) / PX * 2 - 1) * HALF, z = ((j + 0.5) / PX * 2 - 1) * HALF, r = Math.hypot(x, z), th = Math.atan2(z, x), edge = step(0, 0.16, HALF - Math.max(Math.abs(x), Math.abs(z)));
        const w0 = wide(c, th), q = r + 0.07 * (fbm(x * 9 + c * 4, z * 9, 2) - 0.5), deep = 0.62 * step(w0 * 1.04, w0 * 0.9, q) + 0.38 * step(w0 * 0.92, w0 * 0.45, q);
        let cut = 0, late = 0;
        for (const k of CRACKS[c]) {
          if (r < k[1] || r > k[2]) continue;
          const d = Math.abs(wrap(th - runs(k, r))) * r, w = k[3] * (1.15 - r / k[2]) + 0.003;
          cut = Math.max(cut, step(w * 3.2, 0, d) * 0.45 + step(w, w * 0.4, d) * 0.55);
        }
        // Round it: broken rings.
        for (const [rr, s] of [[0.72, 3], [1.02, 8]]) { const at = rr + 0.2 * (noise(Math.cos(th) * 2 + s, Math.sin(th) * 2 + c * 6) - 0.5) + 0.05 * (noise(th * 9, s) - 0.5), d = Math.abs(r - at), on = step(0.5, 0.6, noise(Math.cos(th) * 2.4 + s * 3, Math.sin(th) * 2.4 + c * 11)); cut = Math.max(cut, on * (0.4 * step(0.045, 0, d) + 0.5 * step(0.012, 0.004, d))); }
        if (c === ON && r > 0.3 && r < FAR) {
          const d = Math.abs(wrap(th - runs([NEW, 0, FAR, 0, 91, 0], r))) * r, w = 0.026 * (1.1 - r / FAR) + 0.005;
          const k = step(w * 3.2, 0, d) * 0.45 + step(w, w * 0.4, d) * 0.55; if (k > cut) { if (k > 0.05) late = 0.02 + 0.94 * (r - 0.3) / (FAR - 0.3); cut = k; }
        }
        const o = (((c >> 1) * PX + j) * N + (c & 1) * PX + i) * 4, rubble = fbm(x * 15, z * 15 + c * 9, 3);
        data[o] = by(deep); data[o + 1] = by(cut * edge); data[o + 2] = by(0.75 - 0.5 * deep - 0.22 * cut + (0.08 + 0.3 * deep) * (rubble - 0.5)); data[o + 3] = by(late);
      }
      if (j % 2) yield;
    }
    map.needsUpdate = true;
  }
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  return { map, work: work() };
}
function patches() {
  const pos = [], uv = [], idx = [], M = 4, e = 0.5 / PX;
  CRATERS.forEach(([x, z], c) => { const b = pos.length / 3; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { pos.push(x + (i / M * 2 - 1) * HALF, 0.004 + c * 0.001, z + (j / M * 2 - 1) * HALF); uv.push(((c & 1) + mix(e, 1 - e, i / M)) / 2, ((c >> 1) + mix(e, 1 - e, j / M)) / 2); if (i < M && j < M) { const a = b + j * (M + 1) + i; idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aOwn', new THREE.Float32BufferAttribute([...pos], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// --- what stands up: the plates, the rubble, the bicycle. aMat what it is, aMove [how far it drops as the crack runs, is it the wheel] -----
const TOP = 0, BROKEN = 1, PAINT = 2, TYRE = 3, CHROME = 4, LEATHER = 5, GLINT = 6, IRON = 7;
function build() {
  const pos = [], nor = [], mats = [], move = [], A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  let mat = TOP, mv = [0, 0], seed = 4711;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed % 10007) / 10007 * (b - a); };
  const as = (m, drop = 0, wheel = 0) => { mat = m; mv = [drop, wheel]; };
  const face = (pts, out) => {
    N.copy(A.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2])).cross(B.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2])).normalize();
    if (N.x * out[0] + N.y * out[1] + N.z * out[2] < 0) { N.negate(); pts = [...pts].reverse(); }
    for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(...p); nor.push(N.x, N.y, N.z); mats.push(mat); move.push(...mv); }
  };
  // A tube along points, `n` sides; `flat`: how much of its height it keeps.
  const tube = (pts, r, n = 4, flat = 1) => {
    const d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const ring = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); s.crossVectors(d, Math.abs(d.y) > 0.9 ? A.set(1, 0, 0) : up).normalize(); u.crossVectors(s, d); return Array.from({ length: n }, (_, k) => { const q = (k + 0.5) / n * TAU, x = Math.cos(q) * r, y = Math.sin(q) * r * flat; return [p[0] + s.x * x + u.x * y, p[1] + s.y * x + u.y * y, p[2] + s.z * x + u.z * y]; }); });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const l = (k + 1) % n, m = (ring[i][k][0] + ring[i][l][0]) / 2 - pts[i][0], y = (ring[i][k][1] + ring[i][l][1]) / 2 - pts[i][1], z = (ring[i][k][2] + ring[i][l][2]) / 2 - pts[i][2]; face([ring[i][k], ring[i + 1][k], ring[i + 1][l], ring[i][l]], [m, y, z]); }
  };
  const lump = (x, y, z, s) => {      // a broken piece: five-sided, no two alike
    const a = rnd(0, TAU), t = rnd(-0.5, 0.5), p = Array.from({ length: 5 }, (_, i) => { const q = a + i / 5 * TAU, r = s * rnd(0.65, 1.1); return [Math.cos(q) * r, Math.sin(q) * r]; }), h = s * rnd(0.5, 0.9), at = (i, k) => [x + p[i][0] * (k ? 0.75 : 1), y + (k ? h : 0) + t * p[i][0] * (y < 0 ? 1 : 0.3), z + p[i][1] * (k ? 0.75 : 1)];
    as(rnd(0, 1) < 0.4 ? TOP : BROKEN); face([0, 1, 2, 3, 4].map((i) => at(i, 1)), [0, 1, 0]); as(BROKEN); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; face([at(i, 0), at(j, 0), at(j, 1), at(i, 1)], [p[i][0] + p[j][0], 0, p[i][1] + p[j][1]]); }
  };

  // The plates: what lies between one crack and the next, its inner edge thrown up, its outer one still in the road.
  const bike = Math.atan2(U[1], U[0]);
  CRATERS.forEach(([cx, cz], c) => {
    const main = CRACKS[c].filter((k) => !k[1] && k[2] !== 1.5).sort((a, b) => a[0] - b[0]);
    main.forEach((k, i) => {
      const n = main[(i + 1) % main.length], more = i === main.length - 1 ? TAU : 0, mid = (k[0] + n[0] + more) / 2, under = (c === ON && Math.abs(wrap(mid - bike)) < 0.75) || (c === ON - 1 && Math.abs(wrap(mid - 0.95)) < 0.8),      // (flat, under the bicycle; and where whoever finds it stands)
        out = [0.16, 0.42, 0.24, 0.5, 0.12, 0.33][(i * 5 + c * 2) % 6] + rnd(0, 0.1);
      if (!under && (rnd(0, 1) < 0.2 || wrap(n[0] - k[0] + 0.001) < 0.3 && n[0] > k[0])) return;      // (one that has gone to pieces)
      const high = under ? 0.02 : rnd(0, 1) < 0.3 ? 0.03 : rnd(0.07, 0.2), slant = under ? 0 : rnd(-0.055, 0.055), drop = c === ON && Math.abs(wrap(mid - NEW)) < 1.1 && !under ? 0.05 : 0;
      const at = (q, s, y) => { const r = wide(c, mid) * (0.9 + 0.07 * Math.sin(q * 9 + c)) + s * (out + 0.13 * Math.sin(q * 5 + i * 2.3 + c)), a = mix(runs(k, r), runs(n, r) + more, 0.06 + 0.88 * q + s * 0.1 * Math.sin(i * 3.1 + c)); return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
      const lip = [0, 0.5, 1].map((q) => Math.max(0.012, high + slant * (q * 2 - 1) + rnd(-0.02, 0.02))), In = [0, 1, 2].map((j) => at(j / 2, 0, lip[j])), Out = [0, 1, 2].map((j) => at(j / 2, 1, 0.006)), foot = [0, 1, 2].map((j) => { const p = at(j / 2, 0.07, Math.max(0.005, lip[j] - 0.065)); return p; }), dir = [Math.cos(mid), 0, Math.sin(mid)];
      as(TOP, drop); for (const j of [0, 1]) face([In[j], In[j + 1], Out[j + 1], Out[j]], [0, 1, 0]);
      as(BROKEN, drop); for (const j of [0, 1]) face([In[j], In[j + 1], foot[j + 1], foot[j]], [-dir[0], 0, -dir[2]]);
      for (const j of [0, 2]) face([In[j], Out[j], foot[j]], j ? [-dir[2], 0, dir[0]] : [dir[2], 0, -dir[0]]);
    });
    for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), inside = i < 7, r = inside ? wide(c, a) * rnd(0.1, 0.8) : rnd(0.72, 1.15); if (c === ON && inside && i > 3) continue; lump(cx + Math.cos(a) * r, inside ? -DEPTH * (r < wide(c, a) * 0.5 ? 0.98 : 0.8) : 0.004, cz + Math.sin(a) * r, inside ? rnd(0.035, 0.085) : rnd(0.018, 0.045)); }
  });

  // The bicycle, on its side: `s` along it from the back wheel, `h` up it. In the crater it is flat; over the edge it stands.
  const on = (s, h, y = 0) => { const x = BACK[0] + U[0] * s + V[0] * h, z = BACK[1] + U[1] * s + V[1] * h, d = Math.hypot(x - CRATERS[ON][0], z - CRATERS[ON][1]); return [x, y + mix(-DEPTH + 0.035, 0.1, step(0.24, 0.5, d)), z]; };
  const bent = (a, b, r, n, sag = 0) => tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = on(mix(a[0], b[0], t) + 0.02 * Math.sin(t * 9 + a[0] * 20), mix(a[1], b[1], t) + sag * Math.sin(t * Math.PI), mix(a[2] ?? 0, b[2] ?? 0, t)); return p; }), r, 4, 0.8);
  const bb = [0.42, -0.04], seat = [0.29, 0.46], head = [0.85, 0.46, 0.13], low = [0.9, 0.34, 0.1];
  as(PAINT); bent(bb, seat, 0.019, 2, 0.02); bent(seat, head, 0.018, 4, -0.15); bent(bb, low, 0.021, 4, 0.1); bent([0, 0], bb, 0.011, 2); bent([0, 0], seat, 0.01, 2, -0.03); bent(low, head, 0.022, 1);
  // The fork, wrenched up, to both ends of the axle.
  const fork = on(...low); for (const s of [-1, 1]) tube([fork, [mix(fork[0], HUB.x, 0.45) + AXLE.x * 0.05 * s, mix(fork[1], HUB.y, 0.3) + 0.03, mix(fork[2], HUB.z, 0.45) + AXLE.z * 0.05 * s], [HUB.x + AXLE.x * 0.05 * s, HUB.y + AXLE.y * 0.05 * s, HUB.z + AXLE.z * 0.05 * s]], 0.011, 3);
  as(CHROME); const stem = on(0.84, 0.58, 0.07); tube([on(...head), stem], 0.014, 3); const bar = (x, y, z) => [stem[0] + x, Math.max(0.02, stem[1] + y), stem[2] + z]; tube([bar(0.1, -0.16, -0.2), bar(0.03, -0.13, -0.1), stem, bar(0.04, 0.12, 0.05), bar(0.13, 0.19, 0.06)], 0.012, 4); as(TYRE); tube([bar(0.1, 0.17, 0.055), bar(0.2, 0.24, 0.07)], 0.019, 4); tube([bar(0.08, -0.15, -0.17), bar(0.16, -0.17, -0.27)], 0.019, 4);
  as(CHROME); tube([on(...seat), on(0.26, 0.57)], 0.012, 3); as(LEATHER); { const a = on(0.14, 0.58), b = on(0.4, 0.62), w = (p, k, y) => [p[0] + V[0] * k, p[1] + y, p[2] + V[1] * k]; face([w(a, -0.055, 0.04), w(a, 0.055, 0.06), w(b, 0.022, 0.06), w(b, -0.022, 0.04)], [0, 1, 0]); face([w(a, -0.055, 0.04), w(a, -0.055, 0), w(b, -0.022, 0.02), w(b, -0.022, 0.04)], [-V[0], 0, -V[1]]); }
  as(IRON); face(Array.from({ length: 9 }, (_, i) => on(bb[0] + Math.cos(i / 9 * TAU) * 0.075, bb[1] + Math.sin(i / 9 * TAU) * 0.075, 0.02 + 0.02 * Math.sin(i * 1.4))), [0, 1, 0]); bent(bb, [0.36, -0.2], 0.01, 1);
  // Its back wheel: folded nearly in two, and trodden into the bottom.
  const back = (a, r, y) => { const k = 1 - 0.3 * Math.cos(a * 2 + 0.6) ** 2, p = on(Math.cos(a) * r * k, Math.sin(a) * r * k); return [p[0], p[1] + y + 0.035 * Math.max(0, Math.sin(a * 2)) * r / R, p[2]]; };
  as(TYRE); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = (i + 1) / 14 * TAU, m = on(Math.cos(a), Math.sin(a)), o = on(0, 0), d = [m[0] - o[0], 0, m[2] - o[2]]; face([back(a, R * 0.88, 0.016), back(b, R * 0.88, 0.016), back(b, R * 1.02, 0.014), back(a, R * 1.02, 0.014)], [0, 1, 0]); face([back(a, R * 1.02, 0.014), back(b, R * 1.02, 0.014), back(b, R * 1.05, -0.01), back(a, R * 1.05, -0.01)], d); }
  as(CHROME); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, b = a + 0.5; const p = back(a, 0.02, 0.014), q = back(b, R * 0.88, 0.014); face([p, [q[0] + 0.005, q[1], q[2]], [q[0] - 0.005, q[1], q[2] + 0.006]], [0, 1, 0]); }

  // Its front one: buckled, and free to turn.
  const e = new THREE.Vector3().crossVectors(AXLE, A.set(0, 1, 0)).normalize(), f = new THREE.Vector3().crossVectors(e, AXLE);
  const rim = (a, r, o) => { const w = o + 0.035 * Math.sin(a * 2 + 1) * (r / R) ** 2; return [0, 1, 2].map((k) => HUB.getComponent(k) + (e.getComponent(k) * Math.cos(a) + f.getComponent(k) * Math.sin(a)) * r + AXLE.getComponent(k) * w); };
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU, b = (i + 1) / 18 * TAU, d = [0, 1, 2].map((k) => e.getComponent(k) * Math.cos(a) + f.getComponent(k) * Math.sin(a)), x = AXLE.toArray();
    as(TYRE, 0, 1); face([rim(a, R * 0.93, 0.017), rim(b, R * 0.93, 0.017), rim(b, R * 1.04, 0), rim(a, R * 1.04, 0)], [0, 1, 2].map((k) => d[k] + x[k])); face([rim(a, R * 0.93, -0.017), rim(b, R * 0.93, -0.017), rim(b, R * 1.04, 0), rim(a, R * 1.04, 0)], [0, 1, 2].map((k) => d[k] - x[k]));
    as(CHROME, 0, 1); face([rim(a, R * 0.93, 0.017), rim(b, R * 0.93, 0.017), rim(b, R * 0.9, -0.017), rim(a, R * 0.9, -0.017)], d.map((v) => -v));
  }
  as(CHROME, 0, 1); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, s = i % 2 ? 0.03 : -0.03, b = a + (i % 4 < 2 ? 0.45 : -0.45); if (i === 5 || i === 6) continue; face([rim(a, 0.02, s), rim(b - 0.011, R * 0.92, 0), rim(b + 0.011, R * 0.92, 0)], AXLE.toArray()); }
  as(GLINT, 0, 1); face([rim(1.0, R * 0.5, 0.02), rim(1.22, R * 0.5, 0.02), rim(1.16, R * 0.74, 0.02), rim(1.04, R * 0.74, 0.02)], AXLE.toArray());

  const g = new THREE.BufferGeometry(), put = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  put('position', pos, 3); put('aOwn', [...pos], 3); put('normal', nor, 3); put('aMat', mats, 1); put('aMove', move, 2);
  return g;
}

const NOISE = `float h3( vec3 p ) { return fract( sin( dot( p, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.55 ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;
// Somebody's flashlight on it: where, and how strong (and it is darker round about, while they look: uBase).
const LIT = (n) => `{ vec2 off = vOwn.xz - uSpot.xy; totalEmissiveRadiance += diffuseColor.rgb * ( vec3( 0.34 * uBase ) + vec3( 1.0, 0.9, 0.74 ) * uSpot.z * ( 0.35 + 0.75 * ${n} ) * exp( - dot( off, off ) * 1.5 ) ); }`;
function road(baked, u) {
  const mat = new THREE.MeshPhongMaterial({ map: baked.map, specular: '#4a4844', shininess: 20, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOwn; varying vec3 vOwn, vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = aOwn; vEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz - position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uSpot; uniform float uBase, uRun; varying vec3 vOwn, vEye; vec2 slope;
${NOISE}`).replace('#include <map_fragment>', `{
    vec2 q = vMapUv, e = vec2( 1.0 / 512.0, 0.0 ); vec4 t = texture2D( map, q ); vec3 p = vOwn;
    slope = vec2( texture2D( map, q + e.xy ).b - texture2D( map, q - e.xy ).b, texture2D( map, q + e.yx ).b - texture2D( map, q - e.yx ).b );
    // Into the hole, the way it is looked at: down through it till the ground stops it.
    float down = 0.0;
    if ( t.r > 0.02 ) {
      vec3 way = normalize( - vEye ); vec2 run = way.xz / max( 0.12, - way.y ) * ${DEPTH} / ${(HALF * 4).toFixed(2)}; float was = 0.0;
      for ( int i = 1; i <= 14; i ++ ) { float k = float( i ) / 14.0; down = k; vec2 at = q + run * k; float h = textureLod( map, at, 0.0 ).r; if ( h <= k ) { float lo = was; for ( int j = 0; j < 4; j ++ ) { float m = 0.5 * ( lo + down ); if ( textureLod( map, q + run * m, 0.0 ).r <= m ) down = m; else lo = m; } break; } was = k; }
      q += run * down; p.xz += run * down * ${(HALF * 4).toFixed(2)}; t.r = max( t.r, 0.3 ); vec4 b = textureLod( map, q, 0.0 ); slope = vec2( textureLod( map, q + e.xy, 0.0 ).b - textureLod( map, q - e.xy, 0.0 ).b, textureLod( map, q + e.yx, 0.0 ).b - textureLod( map, q - e.yx, 0.0 ).b ); p.y -= down * ${DEPTH};
    }
    float deep = t.r, cut = t.g * smoothstep( t.a - 0.03, t.a, uRun * 1.02 ), fine = n3( p * 95.0 ), stone = n3( p * 34.0 ), patch_ = n3( p * 5.0 );
    // The bottom: gravel and the earth it lay on, trodden hard, black at the edge where the road stands over it.
    vec3 c = mix( vec3( 0.045, 0.034, 0.025 ), vec3( 0.085, 0.076, 0.064 ), smoothstep( 0.4, 0.9, stone ) ) * ( 0.75 + 0.4 * fine );
    // Its walls: the road's own thickness, broken, and the black under it.
    c = mix( c, mix( vec3( 0.034, 0.032, 0.029 ), vec3( 0.075, 0.069, 0.06 ), smoothstep( 0.3, 0.9, stone ) ) * ( 0.7 + 0.6 * fine ), smoothstep( 0.42, 0.34, down ) );
    c *= mix( 1.0, 0.25, smoothstep( 0.3, 0.45, down ) * smoothstep( 0.92, 0.6, down ) ) * mix( 1.0, 0.7, down );
    // The cracks: black, their edges chipped pale. And the dust of it, over the road about.
    float black = smoothstep( 0.5, 0.8, cut ), chip = smoothstep( 0.06, 0.42, cut ) * ( 1.0 - black ) * smoothstep( 0.35, 0.6, n3( p * 48.0 ) ), dust = 0.3 * smoothstep( 0.42, 0.75, patch_ * 0.7 + 0.3 * fine ) * smoothstep( 0.0, 0.5, max( deep, cut * 2.0 ) );
    float hole = smoothstep( 0.02, 0.12, deep ), a = max( max( black * 0.95, chip * 0.5 ), dust );
    diffuseColor = vec4( mix( mix( vec3( 0.16, 0.155, 0.145 ) * ( 0.8 + 0.4 * fine ), vec3( 0.006 ), black ), c, hole ), max( a, hole ) );
  }`).replace('#include <normal_fragment_maps>', 'vec3 lie = normalize( vec3( - slope.x * 5.0, 1.0, - slope.y * 5.0 ) ); normal = normalize( normal + ( viewMatrix * vec4( lie.x, 0.0, lie.z, 0.0 ) ).xyz );')
      .replace('#include <specularmap_fragment>', 'float specularStrength = 0.15;').replace('#include <emissivemap_fragment>', LIT('max( 0.0, 1.0 - 5.0 * ( slope.x + 0.3 * slope.y ) )'));
  };
  mat.customProgramCacheKey = () => 'clue-stamped-road';
  return mat;
}
function solid(u) {
  const mat = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#b9b4a8', shininess: 38, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const P = (v) => `vec3( ${v.toArray().map((n) => n.toFixed(4)).join(', ')} )`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aOwn; attribute float aMat; attribute vec2 aMove; uniform float uSpin, uRun; varying vec3 vOwn, vFace; varying float vMat;
vec3 about( vec3 v, float a ) { vec3 n = ${P(AXLE)}; return v * cos( a ) + cross( n, v ) * sin( a ) + n * dot( n, v ) * ( 1.0 - cos( a ) ); }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( aMove.y > 0.5 ) objectNormal = about( objectNormal, uSpin );')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vOwn = aOwn; vFace = objectNormal; vMat = aMat; transformed.y -= min( aMove.x, max( 0.0, aOwn.y - 0.012 ) ) * smoothstep( 0.1, 0.45, uRun );
  if ( aMove.y > 0.5 ) { vec3 arm = aOwn - ${P(HUB)}; transformed += about( arm, uSpin ) - arm; }
  // What lies in a crater lies under the road, which would hide it: brought up along the line it is seen by, to just over it. (It looks as it would down there.)
  if ( aOwn.y < - 0.005 ) { vec3 eye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; float top = position.y - aOwn.y + 0.05 + 0.12 * aOwn.y; if ( eye.y > top + 0.1 ) transformed = mix( eye, transformed, ( eye.y - top ) / max( 0.05, eye.y - transformed.y ) ); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uSpot; uniform float uBase; varying vec3 vOwn, vFace; varying float vMat; float gloss;
${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vOwn, c; float rough = 0.6 * n3( p * 7.0 ) + 0.4 * n3( p * 21.0 ), fine = n3( p * 95.0 ), stone = n3( p * 38.0 ); int m = int( vMat + 0.5 ); gloss = 0.08;
    if ( m == 0 ) { c = vec3( 0.052, 0.045, 0.036 ) * ( 0.75 + 0.5 * fine ) * ( 0.85 + 0.3 * rough ); c = mix( c, vec3( 0.1, 0.095, 0.085 ), 0.22 * smoothstep( 0.65, 0.85, stone ) ); gloss = 0.02; }
    else if ( m == 1 ) { c = mix( vec3( 0.05, 0.046, 0.042 ), vec3( 0.14, 0.13, 0.115 ), smoothstep( 0.4, 0.85, stone ) ) * ( 0.75 + 0.45 * fine ); }
    else if ( m == 2 ) { c = mix( vec3( 0.045, 0.1, 0.09 ), vec3( 0.12, 0.05, 0.025 ), smoothstep( 0.47, 0.62, rough ) ) * ( 0.85 + 0.3 * fine ); gloss = 0.7; }
    else if ( m == 3 ) { c = vec3( 0.03, 0.029, 0.027 ) * ( 0.7 + 0.8 * rough ); gloss = 0.2; }
    else if ( m == 4 ) { c = mix( vec3( 0.24, 0.235, 0.22 ), vec3( 0.13, 0.065, 0.035 ), 0.7 * smoothstep( 0.55, 0.75, rough ) ); gloss = 1.5; }
    else if ( m == 5 ) { c = vec3( 0.07, 0.04, 0.025 ) * ( 0.7 + 0.6 * rough ); gloss = 0.4; }
    else if ( m == 6 ) { c = vec3( 0.6, 0.2, 0.03 ); gloss = 1.5; }
    else { c = mix( vec3( 0.08, 0.075, 0.07 ), vec3( 0.13, 0.06, 0.03 ), smoothstep( 0.45, 0.65, rough ) ); gloss = 0.4; }
    if ( m > 1 ) c = mix( c, vec3( 0.12, 0.112, 0.1 ), 0.55 * smoothstep( 0.45, 0.7, n3( p * 13.0 + 3.0 ) ) * smoothstep( 0.1, -0.05, p.y ) );      // (the dust of the road, on what it was pressed into)
    diffuseColor.rgb = c;
  }`).replace('#include <specularmap_fragment>', 'float specularStrength = gloss;').replace('#include <emissivemap_fragment>', `float lift = vMat < 0.5 ? 0.06 : vMat < 1.5 ? 0.3 : 0.34;\n` + LIT('abs( normalize( vNormal ).z )').replace('0.34 * uBase', 'lift * uBase'));
  };
  mat.customProgramCacheKey = () => 'clue-stamped-things';
  return mat;
}

export const stampedRoad = {
  full: true,
  along: true,      // it went down the street
  clears: () => [...CRATERS.map(([x, z]) => [x, z, 0.8]), [HUB.x, HUB.z, 0.6], [-0.3, 0, 0.5]],
  paint() {},
  prop(k, P, c) {
    const u = { uSpot: { value: new THREE.Vector3() }, uBase: { value: 1 }, uRun: { value: 1 }, uSpin: { value: 0 } };
    k.lay(P, patches(), k.ground(road(k.bake('stampedRoad', bake), u))).receiveShadow = true;
    const all = k.lay(P, build(), k.ground(solid(u))); all.castShadow = all.receiveShadow = true;
    // (For whoever finds it: along is ahead of them, right to their right. They come up the middle, with the wheel in front of them.)
    const show = c.show = { beat: null, frame: 'trail', prints: [[-0.36, -0.25]], zoom: 0, run: 1, spin: 0, craters: CRATERS, wheel: [HUB.x, HUB.z, HUB.y], rim: [HUB.x - 0.19, HUB.z, 0.58], near: [0.25, 0.2, 0.02], close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, a, lit) { u.uSpot.value.set(along, right, 0.95 * a); u.uBase.value = lit; } };
    return (t) => {
      u.uRun.value = show.beat === null ? 1 : show.run;
      if (show.beat !== null) { u.uSpin.value = show.spin; return; }
      const s = t % EVERY - 8;                    // a gust: a little way round, and back, and still
      u.uSpin.value = show.spin + (s > 0 ? 0.9 * step(0, 1.1, s) * Math.exp(-Math.max(0, s - 1.1) * 0.9) * Math.cos(Math.max(0, s - 1.1) * 2.6) * step(5, 4, s) : 0);
      u.uSpot.value.set(0, 0, 0); u.uBase.value = 1;
    };
  },
};
