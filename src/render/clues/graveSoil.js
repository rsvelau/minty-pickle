// GS Coffin Under the Floorboards (until 2026-12-31 Grave Soil Indoors; rebuilt 2026-12-30; designer: a heap of earth with a coffin in it, on top of a floor, made no sense).
// The house stands on an old grave. The floor is burst open from below, its boards snapped upward round a ragged hole, the
// carpet torn back with them, and only as much earth about as came up with it. Down in the hole: a coffin, its lid broken
// outward, its lining in shreds. Empty.
// Beat: a little loose earth runs over the edge and falls in.
//
// The hole is one flat piece whose shader looks down into it (as render/pit.js does), here at a sculpted bed: the ray from
// the eye is followed until it meets the baked heights of the grave. Nothing is cut out of the board's floor.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const TAU = Math.PI * 2, W = 3.2, D = 3.9;         // the floor round it, metres (drawn at 80%): x along the boards, z along the coffin, its head at -z
const PW = 1.9, PD = 2.8, DEEP = 1.4;              // the grave
const BW = 0.158, N = 15, Z0 = -1.16;              // the floorboards that broke: how wide, how many, from where
const rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

// Where each board broke off, left (-1) and right (1).
const half = (j) => 0.66 * Math.sqrt(Math.max(0, 1 - Math.abs((Z0 + (j + 0.5) * BW) / 1.25) ** 3.2));
const ends = Array.from({ length: N }, (_, j) => [-(half(j) + 0.17 * (rnd(j, 1) - 0.5) + 0.03), half(j) + 0.2 * (rnd(j, 2) - 0.5) + 0.05]);
const tooth = (z, j, s) => 0.13 * (noise(z * 34 + 40, j * 3.3 + s) - 0.5);
const brink = (z, s) => { const j = Math.max(0, Math.min(N - 1, Math.floor((z - Z0) / BW))); return ends[j][s < 0 ? 0 : 1] + tooth(z, j, s); };
// (A little inside its edge: what lies round it laps over.)
const inHole = (x, z) => z > Z0 + 0.02 && z < Z0 + N * BW - 0.02 && [-0.012, 0, 0.012].every((e) => x > brink(z + e, -1) + 0.02 && x < brink(z + e, 1) - 0.02);
// How far outside the hole a spot is, roughly, metres.
const off = (x, z) => ((Math.abs(x / 0.68) ** 3 + Math.abs(z / 1.22) ** 3) ** (1 / 3) - 1) * 0.8;

// --- down in it --------------------------------------------------------------------------------------------------------
const EARTH = lin('#4a3828'), CLAY = lin('#6e5138'), BLACK = lin('#17110c'), WOOD = lin('#4c3521'), RAW = lin('#a5835a'), SILK = lin('#938468'), STAIN = lin('#33241a'), ROOT = lin('#9a8763');
// The coffin's outline: how far inside it a spot is (metres; below 0 outside).
function within(x, z) {
  const w = z < -0.5 ? mix(0.19, 0.335, (z + 1.02) / 0.52) : mix(0.335, 0.18, (z + 0.5) / 1.52);
  return Math.min(w - Math.abs(x), z + 1.02, 1.02 - z);
}
function grave(x0, z0) {
  const x = x0 * 0.998 - z0 * 0.06 - 0.03, z = z0 * 0.998 + x0 * 0.06, d = within(x, z), lump = fbm(x0 * 7, z0 * 7, 3), tilt = 0.05 * z;
  const wall = step(0.42, 0.95, (Math.abs(x0) / 0.86) ** 5 + (Math.abs(z0) / 1.3) ** 5 + 0.35 * (fbm(x0 * 4, z0 * 4, 2) - 0.5));
  let h = mix(-0.93 + 0.16 * (lump - 0.5), -0.05, wall), what = 'earth';
  if (d > 0) {
    // The lid, in five lengths: whole over the feet, burst from there up, each length broken off where it would.
    const s = Math.floor((x + 0.34) / 0.136), stop = [-0.34, 0.3, 0.52, 0.2, 0.44][Math.max(0, Math.min(4, s))] + 0.2 * (noise(x * 26 + s * 3, 3) - 0.5) + 0.07 * noise(x * 75, 9), past = z - stop, seam = Math.abs(((x + 0.34) / 0.136 % 1) - 0.5) > 0.46;
    if (past > 0) { h = -0.83 + tilt + 0.17 * (0.5 + rnd(s, 8)) * (1 - step(0, 0.32, past)) - (seam ? 0.03 : 0); what = past < 0.012 + 0.05 * noise(x * 40, 21) ? 'raw' : 'lid'; }
    else if (d < 0.032) { h = -0.86 + tilt; what = 'side'; }
    else {
      // The lining: buttoned in diamonds, slack, gone in places; a pillow; and where somebody lay.
      const u = (x + z * 0.7) * 6.2, v = (x - z * 0.7) * 6.2, puff = Math.abs(Math.sin(u * Math.PI / 2) * Math.sin(v * Math.PI / 2)) ** 0.5, gone = fbm(x * 5 + 9, z * 3.4, 3) + 0.25 * step(-0.15, 0.4, z);
      const pillow = step(1, 0.6, Math.hypot(x / 0.19, (z + 0.78) / 0.17)) * (1 - 0.75 * step(1, 0.2, Math.hypot(x / 0.1, (z + 0.77) / 0.1)));
      h = -1.3 + tilt + 0.045 * puff + 0.1 * pillow + 0.16 * (1 - step(0, 0.09, d - 0.03)) + 0.02 * fbm(x * 22, z * 9, 2); what = 'silk';
      if (gone > 0.66 && pillow < 0.1) { h -= 0.05; what = gone < 0.69 ? 'silk' : 'bare'; }
    }
  }
  // Earth come down on the foot of it, and in at one shoulder.
  const heap = Math.max(0.27 * (1 - step(0.05, 0.5, Math.hypot(x0 - 0.5, (z0 - 1.0) * 0.8))), 0.17 * (1 - step(0.0, 0.42, Math.hypot(x0 + 0.5, (z0 + 0.25) * 0.7) + 0.2 * (lump - 0.5)))) + 0.16 * (lump - 0.5), over = -0.98 + heap * 1.5;
  if (heap > 0.05 && over > h) { h = over; what = 'earth'; }
  return { h, what, x, z, wall, stain: (1 - step(0.4, 1.05, Math.hypot(x / 0.24, (z + 0.32) / 0.62))) };
}
function graveSurface(x, z, s, dent) {
  const g = fbm(x * 21, z * 21, 2); let c;
  if (s.what === 'earth') { c = lerp3(BLACK, EARTH, 0.35 + g); c = lerp3(c, CLAY, 0.8 * step(0.52, 0.7, fbm(x * 4 + 60, z * 4, 3))); if (Math.abs(fbm(x * 6 + 20, z * 6 + 80, 2) - 0.5) < 0.005 && noise(x * 5, z * 5) > 0.6) c = lerp3(c, ROOT, 0.3); }
  else if (s.what === 'silk') { c = lerp3(SILK, STAIN, 0.95 * s.stain * (0.55 + 0.6 * fbm(s.x * 9, s.z * 9, 3)) + 0.5 * step(0.5, 0.75, fbm(s.x * 6 + 4, s.z * 6, 3))); }
  else { c = lerp3(s.what === 'raw' ? RAW : WOOD, BLACK, (s.what === 'bare' ? 0.6 : 0.1) + 0.6 * Math.abs(fbm(s.x * 46, s.z * 2.4, 2) - 0.5) * 2); }
  return { c: c.map((n) => n * (1 - 0.62 * clamp01(dent * 9)) * (1 + 3 * clamp01(-dent))), wet: s.what === 'silk' ? 0.1 : 0.05, a: clamp01(1 + s.h / DEEP) };
}
function holeGeometry() {
  const pos = [], idx = [], SEG = 5;
  for (let j = 0; j < N; j++) for (let i = 0; i <= SEG; i++) {
    const z = Z0 + (j + i / SEG) * BW, q = Math.min(z, Z0 + (j + 1) * BW - 1e-4) + (i ? 0 : 1e-4); pos.push(brink(q, -1), 0, z, brink(q, 1), 0, z);
    if (i < SEG) { const a = (j * (SEG + 1) + i) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i], pos[i + 2]])), 2)); g.setIndex(idx);
  return g;
}
function holeMaterial(baked) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  const u = { uGrave: { value: baked.map }, uSlope: { value: baked.normal }, uTorch: { value: new THREE.Vector3() }, uFall: { value: new THREE.Vector4(0, 0.1, 0, 0) }, uTime: { value: 0 } };   // (uFall: earth going in: where along the edge, how wide, from and to what depth)
  mat.userData.pit = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec2 vAt;\nvarying vec3 vEye;\n${sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vAt = position.xz;
  vEye = ( vec4( ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz, 0.0 ) * modelMatrix ).xyz;`)}`;
    sh.fragmentShader = `varying vec2 vAt;\nvarying vec3 vEye;\nuniform sampler2D uGrave, uSlope;\nuniform vec3 uTorch;\nuniform vec4 uFall;\nuniform float uTime;\nvec3 inLight;
float bed( vec2 q ) { return ( 1.0 - textureLod( uGrave, q / vec2( ${PW.toFixed(2)}, ${PD.toFixed(2)} ) + 0.5, 0.0 ).a ) * ${DEEP.toFixed(2)}; }
float hash1( vec2 q ) { return fract( sin( dot( q, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 d = normalize( vEye );
    d.y = min( d.y, -0.06 );
    vec2 run = d.xz / -d.y;
    float a = 0.0, b = ${DEEP.toFixed(2)};
    for ( int i = 1; i <= 34; i ++ ) { float y = ${DEEP.toFixed(2)} * float( i ) / 34.0; if ( bed( vAt + run * y ) <= y ) { b = y; break; } a = y; }
    for ( int i = 0; i < 6; i ++ ) { float y = 0.5 * ( a + b ); if ( bed( vAt + run * y ) <= y ) b = y; else a = y; }
    vec2 q = vAt + run * b, st = q / vec2( ${PW.toFixed(2)}, ${PD.toFixed(2)} ) + 0.5;
    vec3 col = textureLod( uGrave, st, 0.0 ).rgb, n = textureLod( uSlope, st, 0.0 ).xyz * 2.0 - 1.0;
    float steep = smoothstep( 0.75, 0.35, n.z );
    // A sheer side has its own clods, by how deep: the picture from above only smears there.
    vec2 cl = vec2( ( abs( n.x ) > abs( n.y ) ? q.y : q.x ) * 15.0, b * 17.0 ); cl.x += 0.5 * mod( floor( cl.y ), 2.0 ) + 0.3 * sin( cl.y * 2.3 );
    col *= mix( 1.0, 0.55 + 0.8 * hash1( floor( cl ) ), steep );
    float gloom = exp( -b * 1.15 );
    // Loose earth falling in, in front of all that.
    float lean = d.x + 0.42 * d.y, s = ( -0.6 - vAt.x ) / ( abs( lean ) < 1e-3 ? 1e-3 : lean ), y = -d.y * s, z = vAt.y + d.z * s, w = uFall.y * ( 0.6 + 0.5 * y );
    if ( s > 0.0 && y < b && y > uFall.z && y < uFall.w && abs( z - uFall.x ) < w ) {
      vec2 g = vec2( z * 55.0, y * 20.0 - uTime * 50.0 );
      float thick = 1.0 - abs( z - uFall.x ) / w;
      if ( hash1( floor( g ) ) < thick * 1.15 ) { col = vec3( 0.06, 0.04, 0.025 ) * ( 0.7 + 0.9 * hash1( floor( g ) + 7.0 ) ); n = vec3( 0.0, 0.0, 1.0 ); b = y; q = vec2( -0.6 + 0.42 * y, z ); gloom = exp( -b * 0.8 ); }
    }
    vec3 L = normalize( vec3( uTorch.xy + vec2( -0.45, 0.1 ) - q, 0.45 + b ).xyz );
    float pool = uTorch.z * exp( -dot( q - uTorch.xy, q - uTorch.xy ) * 5.0 ) * exp( -0.55 * b ) * mix( 1.0, 0.6, steep );
    inLight = col * ( 0.48 * gloom + vec3( 1.0, 0.9, 0.72 ) * pool * ( 0.12 + 1.35 * max( 0.0, dot( normalize( vec3( n.xy * 1.3, max( n.z, 0.05 ) ) ), L ) ) ) );
    diffuseColor.rgb = col * gloom * ( 0.55 + 0.45 * n.z );
  }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += inLight;')}`;
  };
  mat.customProgramCacheKey = () => 'clue-grave';
  return mat;
}

// --- the floor round it -----------------------------------------------------------------------------------------------
// The torn edge of a floor with something laid over the boards: how far from the hole.
const torn = (x, z) => 0.2 + 0.24 * fbm(x * 3.1 + 7, z * 3.1, 3);
const floorOf = (laid) => (x, z) => {
  const o = off(x, z), clod = fbm(x * 8, z * 8, 3), hole = inHole(x, z) ? 1 : 0;
  const reach = 0.25 + 0.5 * fbm(x * 1.5 + 31, z * 1.5 + 8, 2) + 0.75 * (fbm(x * 3.2 + 11, z * 3.2 + 5, 3) - 0.5), m = (reach - o) / 0.4;
  const bed = step(0, 0.7, m) * (0.45 + 0.55 * step(0.36, 0.56, fbm(x * 2.6 + 3, z * 2.6 + 70, 3))), loose = step(0.74, 0.84, noise(x * 25 + 5, z * 25)) * step(-1.6, -0.1, m) * (1 - bed);
  const bare = laid ? step(0.03, 0, o - torn(x, z)) : 0;
  const j = (z - Z0) / BW, gap = Math.min(j - Math.floor(j), 1 - (j - Math.floor(j))) * BW, on = laid ? bare : step(0.62, 0.1, o + 0.5 * (noise(x * 3, Math.floor(j) * 7) - 0.5)), seam = step(0.009, 0.003, gap) * on, crack = step(0.012, 0.004, Math.abs(fbm(x * 1.3 + Math.floor(j) * 5, z * 24, 2) - 0.5)) * on;
  const dirt = Math.max(bed * step(0.42, 0.6, bed + 0.5 * (clod - 0.35)), loose), edge = step(0, 0.3, W / 2 - Math.abs(x) - 0.2 * noise(z * 4, 7)) * step(0, 0.35, D / 2 - Math.abs(z) - 0.25 * noise(x * 4, 3));
  const h = 0.004 + 0.075 * bed * (0.35 + clod) + 0.012 * loose - 0.006 * (seam + 0.6 * crack) * (1 - dirt);
  return { h: h * (1 - hole), dirt, bare, line: Math.max(seam, 0.7 * crack), a: (1 - hole) * edge * Math.max(dirt, bare, 0.8 * Math.max(seam, crack), 0.5 * step(0.75, 0, o)) };
};
const DUST = lin('#1b130d'), BOARD = lin('#6b5138');
const floorSurface = (x, z, s, dent) => {
  const g = fbm(x * 19, z * 19, 2); let c = lerp3(BLACK, EARTH, 0.3 + g * 0.95); c = lerp3(c, CLAY, 0.7 * step(0.55, 0.72, fbm(x * 3.6 + 60, z * 3.6, 3)));
  const under = s.bare > 0.5 ? lerp3(BOARD, BLACK, 0.25 + 0.9 * Math.abs(fbm(x * 2.4, z * 46, 2) - 0.5) * 2) : DUST;
  c = lerp3(lerp3(under, BLACK, s.line), c, s.dirt);
  return { c: c.map((n) => n * (1 - 0.55 * clamp01(dent * 14)) * (1 + 4 * clamp01(-dent))), wet: 0.12 * s.dirt * g, a: s.a };
};

// The boards that broke, standing up out of it; what was laid over them, torn and curled; a length of the lid.
function wreck(top, laid, only = null) {
  const pos = [], col = [], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const tri = (a, b, c, hex, k = 1) => { tint.set(hex).multiplyScalar(k); for (const p of [a, b, c]) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b); } };
  const quad = (a, b, c, d, hex, k) => { tri(a, b, c, hex, k); tri(a, c, d, hex, k); };
  // One of them: from its hinge (x 0) out to a snapped end at `len`; `s` 1 lies along +x. T: how thick.
  const board = (len, i, face, shade = 1) => {
    const T = 0.03, w = BW / 2 - 0.004, a = len - 0.3 * len * rnd(i, 21), b = len - 0.3 * len * rnd(i, 22), n1 = len + 0.16 * rnd(i, 23) ** 2, n2 = len - 0.12 * len + 0.2 * rnd(i, 24) ** 2, y1 = -0.75 + 0.6 * rnd(i, 25), y2 = 0.15 + 0.7 * rnd(i, 26), at = [[a, -w], [n1, w * y1], [Math.min(n1, n2) - 0.03 - 0.1 * rnd(i, 27), w * (y1 + y2) / 2], [n2, w * y2], [b, w]];
    for (const [y, hex, k] of [[0, face, shade], [-T, '#3a2a1c', 1]]) { const P = (p) => [p[0], y, p[1]]; quad([0, y, -w], [0, y, w], P(at[4]), P(at[0]), hex, k); for (const [p, q, r] of [[0, 1, 2], [2, 3, 4], [0, 2, 4]]) tri(P(at[p]), P(at[q]), P(at[r]), hex, k); }
    for (const z of [-w, w]) { const e = z < 0 ? a : b; quad([0, 0, z], [e, 0, z], [e, -T, z], [0, -T, z], '#4a3624'); }
    for (let e = 0; e < 4; e++) { const p = at[e], q = at[e + 1]; quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], -T, q[1]], [p[0], -T, p[1]], '#c09a68'); }
  };
  const face = laid ? '#6b5138' : top;
  if (only) { board(only, 40, face, 0.95); } else {
    for (let j = 0; j < N; j++) for (const s of [-1, 1]) {
      const z = Z0 + (j + 0.5) * BW, near = s < 0 && Math.abs(z - 0.02) < 0.62;      // (the side somebody comes to it from: broken off short, and low)
      if (near || rnd(j, 30 + s) < 0.16) continue;
      const len = Math.min(0.62, half(j) * (0.45 + 0.5 * rnd(j, 32 + s))) + 0.06, up = s > 0 ? 0.5 + 0.85 * rnd(j, 34) : 0.3 + 0.55 * rnd(j, 35);
      M.makeRotationFromEuler(new THREE.Euler((rnd(j, 36 + s) - 0.5) * 0.35, s > 0 ? Math.PI : 0, up, 'YXZ')).setPosition(ends[j][s < 0 ? 0 : 1] + s * 0.03, 0.014, z); board(len, j * 2 + s, face, 0.8 + 0.3 * rnd(j, 37 + s));
    }
    // A length of the lid, thrown out on the floor with it.
    M.makeRotationFromEuler(new THREE.Euler(0.05, 0.75, 0.05, 'YXZ')).setPosition(0.78, 0.09, 1.02); board(0.52, 51, '#38261a');
    if (laid) {
      const R = 19, under = laid === 'hospital' ? '#2b2723' : '#4a3f30'; M.identity();
      const rim = (a) => { let r = 0.6; const cx = Math.cos(a), cz = Math.sin(a); while (r < 2 && off(cx * r, cz * r) < torn(cx * r, cz * r) + 0.02) r += 0.01; return r; };
      for (let i = 0; i < R; i++) {
        const a0 = i / R * TAU, a1 = (i + 1) / R * TAU, am = mix(a0, a1, 0.3 + 0.4 * rnd(i, 41)), far = 0.05 + 0.24 * rnd(i, 42) ** 1.5, lift = 0.025 + 0.07 * rnd(i, 43);
        if (Math.cos(am) < -0.72) continue;
        const p = (a, d, y, w = 1) => { const q = mix(am, a, w), r = rim(q) + d; return [Math.cos(q) * r, y, Math.sin(q) * r]; };
        const l0 = p(a0, 0, 0.01), r0 = p(a1, 0, 0.01), l1 = p(a0, far * 0.25, lift, 0.8), r1 = p(a1, far * 0.25, lift, 0.75), l2 = p(a0, far * 0.75, lift * 0.9, 0.45), r2 = p(a1, far * 0.75, lift * 0.8, 0.5), t = p(am, far, 0.02);
        quad(l0, r0, r1, l1, under, 0.6); quad(l1, r1, r2, l2, under); tri(l2, r2, t, rnd(i, 44) > 0.5 ? top : under, 0.9);
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

const XS = Array.from({ length: 19 }, (_, i) => (i / 18 - 0.5) * W * 0.98), ZS = Array.from({ length: 23 }, (_, i) => (i / 22 - 0.5) * D * 0.98);
const GIVES = -0.02;       // where along its edge (z) the board that breaks under a hand is

export const graveSoil = {
  clears: () => [[0, 0, 0.95], [0, -0.85, 0.75], [0, 0.85, 0.75], [-1.05, 0, 0.5]],
  paint(g, r) {   // grit, thrown further
    for (let i = 0; i < 190; i++) { const a = r() * TAU, q = 26 + r() ** 1.6 * 66; g.fillStyle = `rgba(${26 + r() * 22},${18 + r() * 14},${11 + r() * 9},${0.4 + r() * 0.5})`; g.beginPath(); g.arc(128 + Math.cos(a) * q * 0.85, 128 + Math.sin(a) * q * 1.1, 0.35 + r() ** 4 * 1.7, 0, TAU); g.fill(); }
  },
  prop(k, P, c) {
    const floor = c.floor ?? c.sub ?? 'hardwood', laid = floor === 'carpet' || floor === 'hospital' ? floor : null, top = c.floorTint ?? '#7a5338';
    const down = k.bake('grave', () => bakeRelief({ w: PW, d: PD, sample: grave, surface: graveSurface, px: 300 }));
    const pit = k.ground(holeMaterial(down)); k.lay(P, holeGeometry(), pit).renderOrder = 2.5;
    const sample = floorOf(laid), baked = k.bake(`graveFloor${laid ? 1 : 0}`, () => bakeRelief({ w: W, d: D, sample, surface: floorSurface, px: 372 }));
    const mat = k.ground(reliefMaterial(baked, { shine: 0.15, lift: 0.3 }));
    k.lay(P, reliefGeometry(baked, { xs: XS, zs: ZS, sample, alpha: (x, z) => sample(x, z).a }), mat).receiveShadow = true;
    const wood = k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#2a221a', emissiveIntensity: 0.4 }));
    k.lay(P, wreck(top, laid), wood).castShadow = true;
    const slat = k.lay(P, wreck(top, laid, 0.34), wood); slat.position.set(ends[7][0] - 0.02, 0.016, GIVES); slat.castShadow = true;
    const u = mat.userData.beat, p = pit.userData.pit, K = c.size ?? 0.8;
    // (For whoever finds it: along is across the grave, from the side they come to; right is toward its foot.)
    const show = c.show = { beat: null, frame: 'trail', prints: [[-0.46, GIVES * K]], last: [-0.2, 0], body: [[-0.75, 0.5 * K], [0.02, 0.5 * K], [0.02, -0.62 * K]], zoom: 0, close: { at: [-0.12, -0.45, 0], from: [0.62, 1.95, 0.5] },
      light(along, right, a) { u.uTorch.value.set(along / K, right / K, a); u.uLamp.value.set(-0.6, 0, 0.8); p.uTorch.value.set(along / K, right / K, a); } };
    return (t) => {
      const own = show.beat === null, s = own ? t % 11 - 6 : show.beat, wide = own ? 0.035 : 0.24, last = own ? 1.6 : 1.5;
      if (own) { u.uTorch.value.z = 0; p.uTorch.value.z = 0; }
      // From the edge down, till it stops; the last of it goes on falling.
      p.uTime.value = t % 60;
      p.uFall.value.set(own ? 0.36 : GIVES, wide * (s > 0 ? 1 - 0.5 * clamp01(s / last) : 0), 4 * Math.max(0, s - last) ** 2, s > 0 ? 4 * s * s + 0.02 : 0);
      slat.rotation.z = own ? 0 : -1.9 * clamp01(s / 0.2) ** 2; slat.visible = own || s < 0.2;
    };
  },
};
