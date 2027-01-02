// SC Spontaneous Combustion (2027-01-01; a spare: no monster leaves it yet). Somebody sat here, and burned away to ash where they sat. What is left of the
// chair is its shell: whole from behind; in front burned out to the springs, where they were, and through the seat to the floor. Under it a
// heap of ash, and the floor burned black, and that stops dead. In front of it, side by side, their feet, still in their shoes; and by
// those a newspaper, that isn't so much as yellowed. In a house an armchair; anywhere else a folding chair, that somebody carried there.
// Beat: the embers round the edge of it brighten and sink again, slowly, as at a breath; smoke goes up from it all the time.
// (Nothing of what did it: no shape in the burn, no tracks. The fire may be hellfire, a spark, or anything at all.)
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, W = 2.6, D = 2.6, TURN = Math.PI + 0.9, EVERY = 12;
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
// From the chair's own frame (x its left, z ahead of it) to the clue's: whoever finds it comes to its back.
const CO = Math.cos(TURN), SI = Math.sin(TURN);
const out = (x, z) => [CO * x + SI * z, -SI * x + CO * z], into = (x, z) => [CO * x - SI * z, SI * x + CO * z];

// --- the floor -----------------------------------------------------------------------------------------------------------
const COAL = lin('#0a0807'), CHAR = lin('#1c1512'), BROWN = lin('#3d2413'), ASH = lin('#78726c'), PALE = lin('#d2ccc0'), PAPER = lin('#b9b29c'), INK = lin('#2b2925');
const SHEET = [0.66, 0.5, 0.35, 0.19, 0.26];        // the newspaper: where, which way, half its width and height
function edge(x, z) {   // how far inside the burn, metres
  const a = Math.atan2(z - 0.22, x), r = Math.hypot(x / 0.94, (z - 0.22) / 1.06);
  return 0.57 + 0.09 * (fbm(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + 5, 3) - 0.5) * 2 + 0.05 * (fbm(x * 9, z * 9, 2) - 0.5) - r;
}
const heapAt = (x, z) => 0.17 * step(1, 0.05, Math.hypot(x / 0.4, (z - 0.16) / 0.45) + 0.5 * (fbm(x * 5 + 3, z * 5, 2) - 0.5)) * (0.65 + 0.7 * fbm(x * 8, z * 8 + 4, 2));
function floor(x0, z0) {
  const [x, z] = into(x0, z0), d = edge(x, z), ash = heapAt(x, z), [sx, sz, sa, sw, sh] = SHEET, px = (x - sx) * Math.cos(sa) + (z - sz) * Math.sin(sa), pz = -(x - sx) * Math.sin(sa) + (z - sz) * Math.cos(sa);
  const sheet = Math.min(sw - Math.abs(px) + 0.004 * noise(pz * 40, 3), sh - Math.abs(pz) + 0.004 * noise(px * 40, 8)), paper = sheet > 0 ? 1 : 0;
  const crack = Math.min(1, Math.abs(fbm(x * 8 + 30, z * 8, 2) - 0.5) * 16), burn = step(0, 0.018, d);
  return { h: paper ? 0.012 + 0.004 * noise(px * 9, pz * 7) : burn ? 0.004 + 0.012 * crack * step(0, 0.1, d) + ash : 0, d, ash, paper, px, pz, crack, a: Math.max(burn, paper, 0.55 * step(-0.045, 0, d)) };
}
function look(x0, z0, s, dent) {
  let c, a = s.a;
  if (s.paper) {
    // Folded in half, three columns of it, a headline and a picture.
    const [, , , w, h] = SHEET, u = (s.px + w) / (2 * w), v = (s.pz + h) / (2 * h), col = (u * 3) % 1, line = Math.sin(v * 150) > 0.1 && noise(u * 90, Math.floor(v * 24) * 3) > 0.25, inCol = col > 0.07 && col < 0.93 && u > 0.03 && u < 0.97;
    const head = v > 0.1 && v < 0.2 && u > 0.06 && u < 0.94 && noise(u * 26, 4) > 0.3, photo = u > 0.36 && u < 0.95 && v > 0.27 && v < 0.55, rule = Math.abs(v - 0.065) < 0.006;
    c = lerp3(PAPER, INK, head || rule ? 0.9 : photo ? 0.45 + 0.5 * fbm(u * 9, v * 9, 2) : v > 0.25 && v < 0.97 && inCol && line ? 0.5 : 0.06 * fbm(u * 8, v * 8, 2));
  } else {
    const g = fbm(x0 * 30, z0 * 30, 2);
    c = lerp3(COAL, CHAR, g * 1.3 * s.crack); c = lerp3(c, BROWN, step(0.05, 0.0, s.d) * 0.8);
    // Ash: grey, flaked, black bits all through it, and a few pale ones that aren't wood.
    const k = Math.max(step(0.012, 0.05, s.ash), 0.5 * step(0.5, 0.75, fbm(x0 * 6 + 9, z0 * 6, 3)) * step(0.08, 0.3, s.d)), bits = fbm(x0 * 38 + 3 * noise(x0 * 9, z0 * 9), z0 * 38, 2), bone = step(0.73, 0.79, fbm(x0 * 52 + 7, z0 * 52, 2)) * step(0.02, 0.05, s.ash);
    c = lerp3(c, lerp3(CHAR, ASH, 0.15 + 1.05 * fbm(x0 * 17, z0 * 17, 3)), k * (1 - 0.75 * step(0.6, 0.72, bits))); c = lerp3(c, PALE, 0.85 * bone);
  }
  return { c: c.map((n) => n * (1 - 0.5 * clamp01(dent * 14)) * (1 + 3 * clamp01(-dent))), wet: s.paper ? 0.05 : 0.16 * (1 - step(0, 0.03, s.ash)), a };
}

// --- what stands on it, in the chair's own frame. aBurn: what the fire may do to it (0 burn away, by how near it was; 1 nothing; 2 char,
// and stay; 0.7 blacken, by how near it was; 1.2 the back of its frame). Its corners' colours are its own.
function build(kind, blades) {
  const pos = [], nor = [], col = [], burn = [], idx = [], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const vert = (p, m, c, b) => { pos.push(...p); nor.push(...m); col.push(c.r, c.g, c.b); burn.push(b); return pos.length / 3 - 1; };
  // A padded block: w, h, d; r, how round its edges are; `bend` moves each of its corners.
  const pad = (w, h, d, r, at, hex, b = 0, { mid = true, bend = null, rot = null, no = [] } = {}) => {
    const half = [w / 2, h / 2, d / 2], ax = half.map((H) => (mid ? [-H, -(H - r), 0, H - r, H] : [-H, -(H - r), H - r, H]));
    M.makeRotationFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))); tint.set(hex);
    for (let f = 0; f < 6; f++) {
      if (no.includes(f)) continue;
      const a = f >> 1, s = f & 1 ? 1 : -1, [i, j] = [[1, 2], [2, 0], [0, 1]][a], N = ax[0].length, base = pos.length / 3;
      for (const y of ax[j]) for (const x of ax[i]) {
        const p = [0, 0, 0]; p[a] = s * half[a]; p[i] = x; p[j] = y;
        const inn = p.map((t, k) => Math.max(-(half[k] - r), Math.min(half[k] - r, t))); n.set(p[0] - inn[0], p[1] - inn[1], p[2] - inn[2]).normalize();
        v.set(inn[0] + n.x * r, inn[1] + n.y * r, inn[2] + n.z * r); if (bend) bend(v);
        v.applyMatrix4(M); n.applyMatrix4(M); vert([v.x + at[0], v.y + at[1], v.z + at[2]], [n.x, n.y, n.z], tint, b);
      }
      for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const A = base + y * N + x; if (s > 0) idx.push(A, A + 1, A + N, A + 1, A + N + 1, A + N); else idx.push(A, A + N, A + 1, A + 1, A + N, A + N + 1); }
    }
  };
  // A pipe through points, its radius at each (and how flat); ends open.
  const tube = (pts, seg, hex, b) => {
    const base = pos.length / 3;
    pts.forEach(([x, y, z, rx, rz = rx, c = hex], i) => {
      const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)]; q.setFromUnitVectors(UP, v.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize()); tint.set(c);
      for (let s = 0; s <= seg; s++) { const a = (s / seg) * TAU; n.set(Math.cos(a), 0, Math.sin(a)); v.set(n.x * rx, 0, n.z * rz).applyQuaternion(q); n.applyQuaternion(q); vert([x + v.x, y + v.y, z + v.z], [n.x, n.y, n.z], tint, b); }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < seg; s++) { const a = base + i * (seg + 1) + s; idx.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); }
  };
  const fan = (c, ring, hex, b, m = [0, 1, 0]) => { tint.set(hex); const o = vert(c, m, tint, b), k = ring.map((p) => vert(p, m, tint, b)); for (let i = 0; i < ring.length; i++) idx.push(o, k[(i + 1) % ring.length], k[i]); };

  const lean = (v3) => { v3.z -= 0.16 * Math.max(0, v3.y + 0.3); };
  if (kind === 'arm') {
    const CLOTH = '#5d6448', DARK = '#33251a';
    pad(0.71, 0.34, 0.07, 0.02, [0, 0.27, -0.345], CLOTH, 1.2, { mid: false, no: [0, 1, 2, 3, 5] }); pad(0.72, 0.66, 0.2, 0.07, [0, 0.72, -0.3], CLOTH, 0, { bend: (p) => { lean(p); if (p.y > 0.2) p.y += 0.045 * (1 - (p.x / 0.36) ** 2); } });
    for (const s of [-1, 1]) { pad(0.17, 0.5, 0.78, 0.06, [s * 0.4, 0.37, 0.02], CLOTH, 0, { mid: false, no: [2] }); pad(0.2, 0.1, 0.8, 0.048, [s * 0.405, 0.62, 0.03], CLOTH, 0, { mid: false }); }
    pad(0.66, 0.14, 0.66, 0.055, [0, 0.42, 0.07], CLOTH, 0); pad(0.66, 0.2, 0.1, 0.03, [0, 0.25, 0.36], CLOTH, 0, { mid: false });
    for (const [x, z] of [[-0.4, 0.34], [0.4, 0.34], [-0.38, -0.3], [0.38, -0.3]]) tube([[x, 0.14, z, 0.03], [x * 1.03, 0, z * 1.04, 0.018]], 5, DARK, 1);
    // Its springs, bare; and the slats of its back.
    for (const [x, z, h, t] of [[-0.19, 0.02, 0.3, 0.1], [0.02, -0.08, 0.34, -0.15], [0.2, 0.06, 0.26, 0.2], [-0.05, 0.2, 0.2, -0.3]]) {
      const P = []; for (let i = 0; i <= 20; i++) { const a = i / 20, w = a * TAU * 2.6 + x * 9, r = 0.062 - 0.02 * Math.sin(a * Math.PI); P.push([x + Math.cos(w) * r + t * a * 0.2, 0.1 + a * h, z + Math.sin(w) * r]); }
      const base = pos.length / 3; tint.set('#4a413a'); P.forEach((p) => { for (const y of [-0.006, 0.006]) vert([p[0], p[1] + y, p[2]], [0, 0.6, 0.8], tint, 1); });
      for (let i = 0; i < 20; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    for (const [x, y] of [[-0.2, 0.0], [0.0, 0.03], [0.2, -0.02]]) pad(0.055, 0.58, 0.03, 0.008, [x, 0.72 + y, -0.33], '#1a1310', 2, { mid: false, bend: lean, no: [2, 3, 4] });
  } else {
    // A folding chair: a canvas back and seat, slung in a frame of ash wood.
    const CANVAS = '#6b5f45', WOOD = '#8a6f4c';
    pad(0.56, 0.44, 0.05, 0.022, [0, 0.78, -0.27], CANVAS, 0, { bend: lean }); pad(0.56, 0.035, 0.5, 0.016, [0, 0.44, 0.02], CANVAS, 0, { bend: (p) => { p.y -= 0.05 * (1 - (p.x / 0.28) ** 2); } });
    for (const s of [-1, 1]) {
      const x = s * 0.3; tube([[x, 0.42, -0.24, 0.018], [x, 1.03, -0.345, 0.016]], 5, WOOD, 0.7);
      tube([[x, 0.64, -0.3, 0.024, 0.012], [x, 0.655, 0.28, 0.03, 0.012]], 5, WOOD, 0.7); tube([[x, 0.65, 0.22, 0.016], [x, 0.42, 0.22, 0.016]], 5, WOOD, 0.7); tube([[x, 0.44, -0.25, 0.018], [x, 0.44, 0.27, 0.018]], 5, WOOD, 0.7);
      for (const z of [-0.2, 0.22]) tube([[x, 0.43, z, 0.017], [-x, 0.02, z + s * 0.02, 0.017]], 5, WOOD, 0.7);
      tube([[x, 0.02, -0.26, 0.018], [x, 0.02, 0.28, 0.018]], 5, WOOD, 0.7);
    }
  }
  // Their feet, in their shoes: one flat on the floor, one fallen over outward. Burned off above the ankle.
  const shoe = kind === 'arm' ? '#4a1f1c' : '#3a2617', sock = kind === 'arm' ? '#8b8577' : '#5c5a50', sole = '#171210';
  for (const s of [-1, 1]) {
    const from = pos.length, z0 = 0.62, x0 = s * 0.115, over = s > 0 ? 1.18 : 0, yaw = s * 0.16 + (over ? 0.35 : 0);
    // Along the foot, heel to toe: how wide, how high. One ring of ten to each.
    const R = [[-0.1, 0.022, 0.045], [-0.088, 0.034, 0.082], [-0.03, 0.037, 0.098], [0.03, 0.038, 0.088], [0.09, 0.046, 0.062], [0.145, 0.044, 0.052], [0.18, 0.024, 0.036]], S = 10, base = pos.length / 3;
    for (const [z, w, h] of R) for (let i = 0; i < S; i++) { const a = (i / S) * TAU - Math.PI / 2, y = Math.max(0, 0.5 + 0.5 * Math.sin(a)) * h, low = Math.sin(a) < -0.5; tint.set(low ? sole : shoe); const x = Math.cos(a) * w * (low ? 1.25 : 1); vert([x, y, z], [Math.cos(a), Math.sin(a), 0], tint, 1); }
    for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < S; i++) { const a = base + r * S + i, b = base + r * S + (i + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
    fan([0, 0.022, -0.106], Array.from({ length: S }, (_, i) => [pos[(base + i) * 3], pos[(base + i) * 3 + 1], pos[(base + i) * 3 + 2]]).reverse(), shoe, 1, [0, 0, -1]); const e = base + (R.length - 1) * S;
    fan([0, 0.016, 0.192], Array.from({ length: S }, (_, i) => [pos[(e + i) * 3], pos[(e + i) * 3 + 1], pos[(e + i) * 3 + 2]]), shoe, 1, [0, 0, 1]);
    // The cuff of it, the sock, the ankle: black at the top, and a knob of bone.
    tube([[0, 0.07, -0.045, 0.045, 0.055, shoe], [0, 0.108, -0.045, 0.046, 0.054, shoe], [0, 0.104, -0.045, 0.036, 0.042, sock], [0, 0.15, -0.045, 0.033, 0.038, sock], [0, 0.166, -0.045, 0.034, 0.038, '#120d0b'], [0, 0.2, -0.04, 0.026, 0.03, '#0d0908'], [0, 0.192, -0.042, 0.012, 0.013, '#a89a82'], [0, 0.216, -0.042, 0.009, 0.01, '#8f826c'], [0, 0.218, -0.042, 0.001, 0.001, '#5a5044']], 8, sock, 1);
    M.makeRotationFromEuler(new THREE.Euler(0, yaw, -over, 'YXZ'));
    for (let i = from; i < pos.length; i += 3) { v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(M); n.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix4(M); pos[i] = v.x + x0 + (over ? 0.06 : 0); pos[i + 1] = v.y + (over ? 0.042 : 0.006); pos[i + 2] = v.z + z0; nor[i] = n.x; nor[i + 1] = n.y; nor[i + 2] = n.z; }
  }
  // Out of doors: dry grass, right up to the edge of it, and standing.
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * TAU + 0.4 * noise(i * 7.3, 2), x1 = Math.cos(a), z1 = Math.sin(a); let r = 0.3; while (edge(x1 * r, z1 * r + 0.22) > -0.02 - 0.62 * noise(i * 3.1, 9) ** 1.7) r += 0.01;
    const x = x1 * r, z = z1 * r + 0.22; if (Math.hypot(x - SHEET[0], z - SHEET[1]) < 0.34) continue;      // (none through the newspaper)
    const h = 0.11 + 0.14 * noise(i * 5.7, 4), t = noise(i * 9.1, 6) * TAU, w = 0.012; tint.set(noise(i * 4.3, 1) > 0.5 ? '#7a7044' : '#4f5632');
    idx.push(vert([x - Math.cos(t) * w, 0, z - Math.sin(t) * w], [0, 1, 0], tint, 1), vert([x + Math.cos(t) * w, 0, z + Math.sin(t) * w], [0, 1, 0], tint, 1), vert([x + 0.07 * (noise(i, 3) - 0.5) + 0.03 * x1, h, z + 0.07 * (noise(i, 5) - 0.5) + 0.03 * z1], [0, 1, 0], tint, 1));
  }
  const g = new THREE.BufferGeometry(), own = new Float32Array(pos);
  for (let i = 0; i < pos.length; i += 3) { [pos[i], pos[i + 2]] = out(pos[i], pos[i + 2]); [nor[i], nor[i + 2]] = out(nor[i], nor[i + 2]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aOwn', new THREE.BufferAttribute(own, 3)); g.setAttribute('aBurn', new THREE.Float32BufferAttribute(burn, 1)); g.setIndex(idx);
  return g;
}

// The fire's own shape, in the chair's frame: how near each bit of it was, and what that did: gone, an edge that still glows, black, brown, untouched.
const NOISE = `float h3( vec3 p ) { return fract( sin( dot( p, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.55 ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;
function burned(u, arm) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOwn;\nattribute float aBurn;\nvarying vec3 vOwn, vFlat;\nvarying float vBurn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = aOwn; vBurn = aBurn; vFlat = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOwn, vFlat;\nvarying float vBurn;\nuniform vec3 uSpot;\nuniform float uBase, uHeat, uTime;\nvec3 ember;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vOwn;
    float rough = 0.6 * n3( p * 7.0 ) + 0.28 * n3( p * 19.0 ) + 0.12 * n3( p * 47.0 ) - 0.5, away = p.z + 0.16 * max( 0.0, p.y - 0.42 );
    vec3 e = ( p - vec3( 0.0, 0.6, ${arm ? '0.14' : '0.04'} ) ) / vec3( ${arm ? '0.35, 0.5, 0.4' : '0.27, 0.46, 0.37'} );
    float f = length( e ) + rough * 0.62 + smoothstep( ${arm ? '-0.345, -0.385' : '-0.268, -0.288'}, away ) * 1.3 * step( 0.36, p.y );
    ember = vec3( 0.0 );
    if ( vBurn < 0.3 ) {
      if ( f < 0.9 ) discard;
      ${arm ? `// Velvet, striped, worn bald where hands and heads were.
      float stripe = smoothstep( 0.35, 0.65, abs( fract( ( abs( p.x ) > 0.33 && p.y < 0.66 ? p.z : p.x ) * 9.0 ) - 0.5 ) * 2.0 );
      diffuseColor.rgb *= ( 0.72 + 0.45 * stripe ) * ( 0.75 + 0.5 * n3( p * 11.0 ) ) + 0.1 * n3( p * 160.0 );`
    : 'diffuseColor.rgb *= ( 0.8 + 0.4 * n3( p * 9.0 ) ) * ( 0.88 + 0.12 * sin( p.x * 900.0 ) * sin( p.y * 900.0 + p.z * 900.0 ) );'}
      float black = smoothstep( 1.28, 1.08, f ), plate = smoothstep( 0.0, 0.16, abs( n3( p * 26.0 ) - 0.5 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.42, 0.27, 0.17 ), smoothstep( 1.5, 1.22, f ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.004 ), vec3( 0.019, 0.016, 0.015 ), plate ), black );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.07, 0.065, 0.06 ), smoothstep( 1.0, 0.93, f ) * smoothstep( 0.45, 0.7, n3( p * 34.0 ) ) * 0.8 );
      if ( ! gl_FrontFacing ) diffuseColor.rgb = vec3( 0.008, 0.006, 0.005 );
      float live = smoothstep( 0.35, 0.75, n3( p * 8.0 + vec3( 0.0, - uTime * 0.12, 0.0 ) ) ), rim = smoothstep( 0.965, 0.9, f );
      ember = vec3( 1.0, 0.2, 0.03 ) * ( rim * ( 0.2 + 0.8 * live ) + 0.3 * live * smoothstep( 1.1, 0.95, f ) * ( 1.0 - plate ) ) * uHeat;
      ember += vec3( 0.35, 0.2, 0.03 ) * rim * rim * live * uHeat;
    } else if ( vBurn < 0.8 ) { diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.02, 0.016, 0.014 ), smoothstep( 1.75, 1.25, f ) ); }
    else if ( vBurn > 1.1 && vBurn < 1.5 ) { diffuseColor.rgb = gl_FrontFacing ? diffuseColor.rgb * ( 0.72 + 0.45 * smoothstep( 0.35, 0.65, abs( fract( p.x * 9.0 ) - 0.5 ) * 2.0 ) ) * ( 0.7 + 0.4 * n3( p * 11.0 ) ) : vec3( 0.012, 0.009, 0.007 ); }
    else if ( vBurn > 1.5 ) { diffuseColor.rgb *= 0.5 + n3( p * 30.0 ); ember = vec3( 1.0, 0.18, 0.02 ) * smoothstep( 0.62, 0.8, n3( p * vec3( 22.0, 13.0, 22.0 ) ) ) * 0.5 * uHeat; }
  }`).replace('#include <emissivemap_fragment>', `vec2 spotOff = vFlat.xz - uSpot.xy;
  totalEmissiveRadiance += diffuseColor.rgb * ( vec3( 0.34 * uBase ) + vec3( 1.0, 0.9, 0.74 ) * uSpot.z * ( 0.45 + 0.55 * abs( normalize( vNormal ).z ) ) * exp( - dot( spotOff, spotOff ) * 2.6 ) ) + ember;`);
  };
  mat.customProgramCacheKey = () => `clue-burned-${arm}`;
  return mat;
}

// Smoke: a card at each of `at`, turned to whoever looks, two threads of it going up and coming apart.
export function smoke(u, tall, { at = [out(0, 0.02)], base = 0.34, wide = 0.3 } = {}) {
  const g = new THREE.BufferGeometry(), pos = [], side = [], idx = [];
  at.forEach(([x, z], n) => {
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { pos.push(x, base + (i / 6) * tall, z); side.push(s, i / 6); }
    for (let i = n * 7; i < n * 7 + 6; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: '#8f8d8c', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSide;\nvarying vec2 vSide;').replace('#include <project_vertex>', `#include <project_vertex>\nvSide = aSide;\nmvPosition.x += aSide.x * ${wide.toFixed(3)} * length( modelMatrix[0].xyz );\ngl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vSide;\nuniform float uTime, uSmoke, uBase;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
  {
    float y = vSide.y, a = 0.0;
    for ( int i = 0; i < 2; i ++ ) {
      float k = float( i ), rise = y * 2.6 - uTime * ( 0.32 + 0.07 * k ), x = ( n3( vec3( rise, k * 7.0, 1.5 ) ) - 0.5 ) * ( 0.25 + 1.3 * y ) + ( k - 0.5 ) * 0.3 * ( 1.0 - y ), w = 0.07 + 0.34 * y;
      float d = ( vSide.x - x ) / w;
      a += exp( - d * d * 2.2 ) * ( 0.35 + 0.85 * n3( vec3( vSide.x * 5.0, rise * 2.4, k * 3.0 + uTime * 0.15 ) ) ) * ( 0.6 - 0.25 * k );
    }
    diffuseColor.a = a * smoothstep( 0.0, 0.12, y ) * smoothstep( 1.0, 0.35, y ) * smoothstep( 1.0, 0.75, abs( vSide.x ) ) * uSmoke;
  }`);
  };
  mat.customProgramCacheKey = () => `clue-smoke-${wide}`;
  return { g, mat };
}

export const coldBurn = {
  full: true,
  clears: () => [[0, 0, 0.95], [...out(0, 0.7), 0.5], [...out(0.66, 0.5), 0.45]],
  paint() {},
  prop(k, P, c) {
    const ground = c.floor ?? c.sub, arm = c.indoor && (!ground || ground === 'hardwood' || ground === 'carpet'), grass = !c.indoor && /grass|wood|forest|field|park|yard|grave|cemetery|fern|farm|meadow/.test(c.sub ?? 'grass');
    const baked = k.bake('coldBurn', () => bakeRelief({ w: W, d: D, sample: floor, surface: look })), base = k.ground(reliefMaterial(baked, { shine: 0.2, lift: 0.3 })), u = base.userData.beat;
    k.lay(P, reliefGeometry(baked, { nx: 16, nz: 17, sample: floor, alpha: (x, z) => floor(x, z).a }), base).receiveShadow = true;
    const g = { uSpot: { value: new THREE.Vector3() }, uBase: { value: 1 }, uHeat: { value: 0.5 }, uTime: { value: 0 }, uSmoke: { value: 0.5 } };
    const chair = k.lay(P, build(arm ? 'arm' : 'fold', grass ? 150 : 0), k.ground(burned(g, arm))); chair.castShadow = chair.receiveShadow = true;
    const fume = smoke(g, 1.5), up = k.lay(P, fume.g, k.ground(fume.mat)); up.renderOrder = 6;
    // (For whoever finds it: along is ahead of them, right to their right.)
    const spot = (x, z, y) => { const [a, b] = out(x, z); return [-b, a, y]; };
    const show = c.show = { beat: null, frame: 'trail', way: Math.PI / 2, zoom: 0, heat: 0.5, top: spot(0.25, -0.43, 1.03), seat: spot(0, 0.1, 0.45), feet: spot(0.03, 0.66, 0.1), ahead: spot(0, 1, 0), close: { at: [0, 0, 0], from: [0, 0, 0] },
      light(along, right, a, lit) { g.uSpot.value.set(right, -along, 0.85 * a); g.uBase.value = lit; u.uTorch.value.set(right, -along, 0.5 * a); u.uLamp.value.set(0, 0.45, 0.9); u.uLift.value = 0.3 * lit; } };
    show.prints = [[show.top[0], show.top[1]]];
    return (t) => {
      g.uTime.value = t % 600;
      if (show.beat !== null) { g.uHeat.value = show.heat; g.uSmoke.value = 0.5 + 0.25 * show.heat; return; }
      const s = t % EVERY - 7, breath = s > 0 ? step(0, 1.3, s) * step(4.4, 1.6, s) : 0;
      g.uSpot.value.set(0, 0, 0); g.uBase.value = 1; u.uTorch.value.set(0, 0, 0); u.uLift.value = 0.3;
      g.uHeat.value = 0.55 + 1.1 * breath; g.uSmoke.value = 0.5 + 0.3 * breath;
    };
  },
};
