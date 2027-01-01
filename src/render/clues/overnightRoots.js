// RF Roots Grown Overnight (designer, 2027-01-01: "a root system growing near the center of that space. The gnarled vines ever
// so gently undulate as they crawl centimeters at a time towards the outer edge of the tile"). Since yesterday a boss of old
// roots has come up through the floor (or the ground), and it hasn't stopped: each root pushes on by itself, a few centimetres
// and a rest, all of them stirring a little, till it is at the side of its space; and there its end goes on feeling about.
// It is rough going, like Overgrown Brambles (game/mystery.js). Cut down or torn up (`cut`), it lies still, short of where it was.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';
import { GROUNDS } from './pawprints.js';

const TAU = Math.PI * 2, W = 6.5, D = 6.5, EDGE = 3.2;      // metres; they come to it from -x
const rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// --- the roots, each a line of [x, y, z, r], `s` metres along it at each of its points ------------------------------------
// Up out of the hole, over the lip of it, and away along the floor, crooked. (Never arched beyond the boss: on the board that
// is a spider.) ROOTS[LEAD] is the one the scene follows out to its end, on their right (and finer, being seen from nearby).
const LEAD = 2;
const along = (p) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])); return s; };
const ROOTS = [[0.15, 0.13], [0.8, 0.09], [1.35, 0.15], [2.2, 0.1], [2.75, 0.14], [3.6, 0.11], [4.25, 0.15], [4.95, 0.09], [5.6, 0.13]].map(([a, r], i) => {
  const far = Math.min(3.75, (EDGE - 0.1) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))), N = i === LEAD ? 18 : 12;
  const p = Array.from({ length: N + 1 }, (_, k) => {
    const u = k / N, q = 0.1 + u ** 1.12 * far, w = step(0.1, 0.45, u), b = a + 0.35 * Math.sin(i * 2.3) * (1 - u) + (0.3 * Math.sin(u * 7 + i * 2.1) + 0.1 * Math.sin(u * 12 + i * 4)) * w * (1 - 0.45 * u);
    const rr = r * (1.25 - 0.95 * u ** 0.8) * (1 + 0.3 * (rnd(i * 20 + k, 3) - 0.4)), up = (0.2 + 0.16 * rnd(i, 7)) * Math.exp(-(((q - 0.36) / 0.22) ** 2));
    return [Math.min(EDGE, Math.max(-EDGE, Math.cos(b) * q)), k ? rr * 0.72 + up : -0.12, Math.min(EDGE, Math.max(-EDGE, Math.sin(b) * q)), rr];
  });
  return { p, s: along(p), root: i, from: 0 };
});
const FORKS = [[0, 4, 0.7], [0, 7, -0.75], [1, 5, -0.6], [2, 5, -0.75], [2, 8, 0.8], [3, 6, 0.65], [4, 4, -0.7], [4, 7, 0.7], [5, 5, 0.7], [6, 4, -0.75], [6, 7, 0.6], [7, 6, -0.6], [8, 5, 0.7]].map(([n, at, turn], i) => {
  const R = ROOTS[n], [x, y, z, r] = R.p[at], [x1, , z1] = R.p[at + 1], a = Math.atan2(z1 - z, x1 - x) + turn, far = Math.min(1.5, 0.8 * (R.s.at(-1) - R.s[at]));
  const p = Array.from({ length: 5 }, (_, k) => { const u = k / 4, b = a - turn * 0.5 * u + 0.35 * Math.sin(u * 6 + i * 2) * u, rr = r * (0.66 - 0.5 * u); return [Math.min(EDGE, Math.max(-EDGE, x + Math.cos(b) * far * u)), mix(y, rr * 0.7, step(0, 0.3, u)), Math.min(EDGE, Math.max(-EDGE, z + Math.sin(b) * far * u)), rr]; });
  return { p, s: along(p).map((d) => d + R.s[at]), root: n, from: R.s[at] };
});
// The boss: old roots grown over and through each other.
const BOSS = Array.from({ length: 5 }, (_, i) => {
  const a = i * 1.25 + 0.4, q = 0.16 + 0.12 * rnd(i, 31), top = 0.26 + 0.2 * rnd(i, 32), r = 0.1 + 0.05 * rnd(i, 33), turn = 1.5 + rnd(i, 34);
  const p = Array.from({ length: 6 }, (_, k) => { const u = k / 5, b = a + turn * u, h = Math.sin(u * Math.PI); return [Math.cos(b) * (q + 0.3 * Math.abs(u - 0.5)), -0.14 + (top + 0.14) * h ** 0.8, Math.sin(b) * (q + 0.3 * Math.abs(u - 0.5)), r * (1 + 0.35 * (rnd(i * 9 + k, 35) - 0.5))]; });
  return { p, s: p.map(() => 0), root: -1, from: 0 };
});
// How far each has got at `t` seconds: a push of a few centimetres, a rest, another; each in its own time.
const LENGTH = ROOTS.map(({ s }) => s.at(-1)), PUSH = ROOTS.map((_, i) => ({ every: 1.7 + 1.1 * rnd(i, 41), by: 0.045 + 0.03 * rnd(i, 42), at: rnd(i, 43) }));
const reach = (i, t) => { const { every, by, at } = PUSH[i], n = t / every + at, k = Math.floor(n); return Math.min(LENGTH[i], LENGTH[i] * 0.66 + by * (k + step(0, 0.6, n - k))); };
const onRoot = (i, d) => { const { p, s } = ROOTS[i]; let k = 1; while (k < s.length - 1 && s[k] < d) k++; const u = clamp01((d - s[k - 1]) / (s[k] - s[k - 1])); return [0, 1, 2].map((n) => mix(p[k - 1][n], p[k][n], u)); };

// A tube round each: `position` is the middle of its ring (so the board can lay that on the ground's slope), `aOut` the way out to
// the skin and how far; `aWas` the ring before it, `aRun` [metres along, the ring before's, its root, where it left its root].
function rootGeometry() {
  const pos = [], out = [], run = [], was = [], side = [], way = [], idx = [], back = [];
  const tube = ({ p, s, root, from }, S, seed) => {
    const path = new THREE.CatmullRomCurve3(p.map(([x, y, z]) => V(x, y, z))), at = pos.length / 3, lie = ROOTS[root];
    for (let i = 0; i < p.length; i++) {
      const t = path.getTangent(i / (p.length - 1)), u = V(0, 1, 0).cross(t); if (u.lengthSq() < 0.02) u.set(1, 0, 0).cross(t); u.normalize(); const v = t.clone().cross(u), q = p[Math.max(0, i - 1)];
      // (Where it forks it moves as what it grew from does there.)
      let base = u; if (from) { const k = lie.s.indexOf(from), a = lie.p[k - 1], b = lie.p[k + 1]; base = V(b[2] - a[2], 0, a[0] - b[0]).normalize(); }
      for (let n = 0; n <= S; n++) {
        const a = n / S * TAU + i * 0.35, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), lump = p[i][3] * (1 + 0.22 * (rnd(seed * 31 + i, 50 + n % S) - 0.5));
        pos.push(...p[i].slice(0, 3)); out.push(d.x, d.y, d.z, lump); was.push(q[0], q[1], q[2]); run.push(s[i], s[Math.max(0, i - 1)], root, from); side.push(u.x, u.z, base.x, base.z); way.push(n / S + i * 0.05, s[i] * 1.1 + seed * 2.3 + (root < 0 ? i * 0.2 : 0));
        back.push(i ? at + (i - 1) * (S + 1) + n : at + n);
      }
      if (i) for (let n = 0; n < S; n++) { const q0 = at + i * (S + 1) + n, q1 = q0 - S - 1; idx.push(q1, q0, q1 + 1, q0, q0 + 1, q1 + 1); }
    }
  };
  ROOTS.forEach((r, i) => tube(r, i === LEAD ? 7 : 5, i)); BOSS.forEach((r, i) => tube(r, 5, 20 + i)); FORKS.forEach((r, i) => tube(r, 3, 30 + i));
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', pos, 3], ['normal', out.filter((_, i) => i % 4 < 3), 3], ['aOut', out, 4], ['aWas', was, 3], ['aRun', run, 4], ['aSide', side, 4], ['aWay', way, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(idx); g.userData.back = back; return g;
}
// Once the ground under it is known, the ring before each ring is where the ground has put it.
function settle(g) {
  const p = g.attributes.position, w = g.attributes.aWas;
  g.userData.back.forEach((b, i) => w.setXYZ(i, p.getX(b), p.getY(b), p.getZ(b))); w.needsUpdate = true;
}
const GROW = `attribute vec4 aOut, aRun, aSide;
attribute vec3 aWas;
uniform float uTime, uStir, uReach[${ROOTS.length}];
// How far to its side a root is swayed, s metres along: each bend of it swells and sinks where it is, none travels.
float sway( float s, float n ) { return uStir * smoothstep( 0.45, 1.5, s ) * ( 0.05 * sin( s * 3.1 + n * 1.7 ) * sin( uTime * 0.8 + n * 2.3 ) + 0.032 * sin( s * 5.3 + n * 3.1 ) * sin( uTime * 0.57 + n * 1.1 ) ); }
vec3 grown( out float girth ) {
  float n = aRun.z; vec3 at = position; girth = aOut.w;
  if ( n < -0.5 ) { girth *= 1.0 + uStir * 0.035 * sin( uTime * 1.1 + aWay.y ); return at; }
  float end = uReach[ int( n + 0.5 ) ], span = max( 1e-4, aRun.x - aRun.y ), k = clamp( ( end - aRun.y ) / span, 0.0, 1.0 ), s = mix( aRun.y, aRun.x, k );
  at = mix( aWas, position, k );
  float left = max( 0.0, end - aRun.x ), tip = 1.0 - smoothstep( 0.0, 0.7, end - s );
  girth *= ( 0.75 * pow( clamp( left / 1.5, 0.0, 1.0 ), 0.8 ) + 0.25 * clamp( left / 0.3, 0.0, 1.0 ) ) * ( 1.0 + uStir * 0.05 * sin( uTime * 1.1 + n * 2.0 + floor( s * 1.5 ) ) );
  float own = sway( s, n ) + uStir * 0.1 * tip * tip * sin( uTime * 0.9 + n * 2.7 + aRun.w * 3.0 );
  at.xz += aRun.w > 0.0 ? aSide.zw * sway( aRun.w, n ) + aSide.xy * own * smoothstep( 0.0, 0.5, s - aRun.w ) : aSide.xy * own;
  // Its end is off the ground, feeling ahead.
  at.y += uStir * 0.07 * tip * tip * ( 0.55 + 0.45 * sin( uTime * 1.3 + n * 4.1 ) );
  return at;
}`;
const GROWN = '  float girth; transformed = grown( girth ); transformed += aOut.xyz * girth;';

// Their bark, wet, painted once (a pattern worked out at every pixel flickers, its fibres being finer than one): furrowed
// along its length, and raw in places where it has split.
function bakeBark() {
  const B = 256, L = 512, px = new Uint8Array(B * L * 4), map = new THREE.DataTexture(px, B, L, THREE.RGBAFormat), to = (v) => Math.round(255 * clamp01(v) ** (1 / 2.2));
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 });
  function* work() {
    for (let j = 0; j < L; j++) {
      const y = j / L * 6;
      for (let i = 0; i < B; i++) {
        const x = i / B + 0.22 * (noise(i / B * 1.5 + 9, y * 1.6) - 0.5), a = noise(x * 11, y * 0.9), b = noise(x * 27 + 7, y * 2.2 + 7), c = noise(x * 50, y * 9);
        const furrow = Math.min(Math.abs(a - 0.5) * 4.5, Math.abs(b - 0.5) * 4 + 0.25), deep = step(0.05, 0.75, furrow), scar = 0.6 * step(0.66, 0.76, noise(x * 4 + 23, y * 1.9 + 23)), q = (j * B + i) * 4;
        [0, 1, 2].forEach((n) => { px[q + n] = to(mix(mix([0.016, 0.012, 0.01][n], mix([0.062, 0.05, 0.04][n], [0.125, 0.104, 0.084][n], c), deep), [0.12, 0.042, 0.03][n] * (0.5 + c) * (0.35 + 0.65 * deep), scar)); });
        px[q + 3] = Math.round(255 * step(0.6, 1, c) * step(0.3, 0.9, furrow));
      }
      yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: work() };
}

// --- what they came up through ------------------------------------------------------------------------------------------
const EARTH = lin('#35291e'), BLACK = lin('#120d09'), CLAY = lin('#4a382a');
const crack = (x, z) => {     // (0..1: lines out from under it, each splitting farther on)
  const q = Math.hypot(x, z), a = Math.atan2(z, x) / TAU * 11 + 1.1 * (fbm(x * 1.6 + 4, z * 1.6 + 9, 3) - 0.5) * (0.5 + q), f = Math.abs(a - Math.round(a)) / 11 * TAU * q, w = 0.06 * (1 - step(0.7, 2.3, q + 0.7 * rnd(Math.round(a) + 20, 3)));
  return w > 0 ? step(w, w * 0.3, f) * step(0.008, 0.022, w) : 0;
};
// (What a root has dragged along with it, as far as it had got when it was found.)
const RUNS = ROOTS.flatMap(({ p, s }, n) => p.slice(1).flatMap((b, i) => (s[i + 1] < LENGTH[n] * 0.66 ? [[p[i][0], p[i][2], b[0], b[2], (p[i][3] + b[3]) / 2]] : [])));
const groundOf = (boards) => (x, z) => {
  const q = Math.hypot(x, z), clod = fbm(x * 7, z * 7, 3), near = step(1.15, 0.5, q + 0.6 * (fbm(x * 2 + 30, z * 2, 3) - 0.5)), c = crack(x, z) * (1 - near);
  const loose = step(0.7, 0.8, noise(x * 21 + 5, z * 21)) * step(2.1, 0.8, q) * (1 - near), seam = boards ? step(0.011, 0.004, Math.abs(z / 0.16 - Math.round(z / 0.16)) * 0.16) * step(1.9, 1.1, q) : 0;
  let drag = 0; for (const [ax, az, bx, bz, rr] of RUNS) { const ux = bx - ax, uz = bz - az, k = clamp01(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)), o = Math.hypot(x - ax - ux * k, z - az - uz * k); if (o < 0.3) drag = Math.max(drag, step(rr + 0.16, rr * 0.6, o + 0.35 * (clod - 0.5)) * step(0.1, 0.6, fbm(x * 4 + 12, z * 4 + 50, 2))); }
  const edge = step(0, 0.35, W / 2 - Math.abs(x)) * step(0, 0.35, D / 2 - Math.abs(z));
  return { h: 0.004 + 0.12 * near * (0.5 + 0.8 * clod) + 0.02 * loose + 0.012 * drag * clod + (boards ? 0 : 0.05 * step(1.7, 0.7, q)) * (1 - c), near: Math.max(near, drag), c: Math.max(c, seam), loose, clod, a: edge * Math.max(near, c, loose, 0.75 * seam, 0.8 * drag, 0.5 * step(2.1, 0.7, q)) };
};
const groundSurface = (x, z, s, dent) => {
  const g = fbm(x * 19, z * 19, 2); let c = lerp3(BLACK, EARTH, 0.3 + g * 0.9); c = lerp3(c, CLAY, 0.6 * step(0.55, 0.72, fbm(x * 3.6 + 60, z * 3.6, 3))); c = lerp3(lerp3(BLACK, c, 0.35), c, Math.max(s.near, s.loose)); c = lerp3(c, BLACK, s.c);
  return { c: c.map((n) => n * (1 - 0.55 * clamp01(dent * 12)) * (1 + 3 * clamp01(-dent))), wet: 0.35 * s.near * g, a: s.a };
};
// Floorboards, slabs or turf, heaved up round it and broken.
function plates(kind, top) {
  const pos = [], col = [], tint = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3(), n = kind === 'boards' ? 9 : 7;
  const quad = (a, b, c, d, hex, k) => { tint.set(hex).multiplyScalar(k); for (const p of [a, b, c, a, c, d]) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b); } };
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, board = kind === 'boards', T = board ? 0.03 : kind === 'turf' ? 0.1 : 0.075, l = board ? 0.65 + 0.5 * rnd(i, 51) : 0.6 + 0.3 * rnd(i, 52), w = board ? 0.076 : 0.26 + 0.14 * rnd(i, 53), a = i / n * TAU + 0.3 + 0.5 * (rnd(i, 62) - 0.5), z = board ? (Math.floor(i / 2) - 2.5) * 0.16 : 0;
    if (board ? s < 0 && Math.abs(z) < 0.1 : Math.abs(a - Math.PI) < 0.4) continue;     // (the side they come to it from)
    const up = board ? 0.35 + 0.6 * rnd(i, 54) : 0.12 + 0.75 * rnd(i, 55), q = 0.5 + 0.6 * rnd(i, 56);
    if (board) M.makeRotationFromEuler(new THREE.Euler(0.3 * (rnd(i, 57) - 0.5), s > 0 ? Math.PI : 0, up, 'YXZ')).setPosition(s * (0.5 + l * 0.8), 0.01, z);
    else M.makeRotationFromEuler(new THREE.Euler(0.6 * (rnd(i, 57) - 0.5), Math.PI - a + 1.1 * (rnd(i, 63) - 0.5), up, 'YXZ')).setPosition(Math.cos(a) * (q + l * 0.5), 0.02, Math.sin(a) * (q + l * 0.5));
    // (Along +x from its hinge on the ground to its broken end, over the roots.)
    const e0 = l * (0.8 + 0.3 * rnd(i, 58)), e1 = l * (0.8 + 0.3 * rnd(i, 59)), k = 0.85 + 0.3 * rnd(i, 60), side = board ? '#8f6a42' : kind === 'turf' ? '#35271b' : '#5d5a55';
    const A = [0, 0, -w], B = [0, 0, w], C = [e1, 0, w * (board ? 1 : 0.7)], E = [e0, 0, -w * (board ? 1 : 0.8)], low = (p) => [p[0], -T, p[2]];
    quad(A, B, C, E, top, k); quad(low(A), low(E), low(C), low(B), side, 0.5); quad(E, C, low(C), low(E), side, 1); quad(B, low(B), low(C), C, side, 0.8); quad(A, E, low(E), low(A), side, 0.8);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

// --- how they are lit and moved --------------------------------------------------------------------------------------------
// `u`: what the beat and the scene set. `bend`: GLSL moving `transformed`; `skin`: GLSL for its colour (diffuseColor) and bump.
function living(u, key, { head = '', bend = '', frag = '', skin = '', ...opts }) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...opts });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec3 vSpot;\nvarying vec3 vOut;\nuniform float uFloor;\n${head}\n${sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${bend}\n  vSpot = transformed - vec3( 0.0, uFloor, 0.0 ); vOut = normal;`)}`;
    sh.fragmentShader = `varying vec3 vSpot;\nvarying vec3 vOut;\nuniform vec4 uBeam;\nvec3 inLight;\n${frag}\n${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    float bump = 0.0;
    ${skin}
    // Their flashlight, from where they stand.
    vec3 from = vec3( -1.9, 1.15, 0.0 ) - vSpot, n = normalize( vOut ), off = vSpot - uBeam.xyz;
    inLight = diffuseColor.rgb * vec3( 1.0, 0.9, 0.74 ) * uBeam.w * exp( -dot( off, off ) * 1.5 ) * ( 0.1 + 0.9 * max( 0.0, dot( n, normalize( from ) ) ) ) * ( 1.0 + bump );
  }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += inLight + diffuseColor.rgb * 0.17;')}`;
  };
  mat.customProgramCacheKey = () => `clue-roots-${key}`;
  return mat;
}
const HASH = `float h1( ivec2 p ) { uint h = uint( p.x + 4096 ) * 374761393u + uint( p.y + 4096 ) * 668265263u; h = ( h ^ ( h >> 13 ) ) * 1274126177u; return float( ( h ^ ( h >> 16 ) ) & 65535u ) / 65535.0; }      // (whole numbers: two cells must agree on the corner they share)
float n2( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = clamp( p - vec2( i ), 0.0, 1.0 ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + ivec2( 1, 0 ) ), f.x ), mix( h1( i + ivec2( 0, 1 ) ), h1( i + 1 ), f.x ), f.y ); }`;

const LINES = Array.from({ length: 11 }, (_, i) => (i / 10 - 0.5) * W * 0.98);

export const overnightRoots = {
  full: true,      // (drawn at true size: it reaches to the sides of its space)
  clears: () => [[0, 0, 1.3], [-1.6, 0, 0.7], [0.9, 2.3, 1.0], [2.1, 2.2, 0.8]],     // (the last two: where the scene looks along one of them)
  paint() {},
  prop(k, P, c) {
    const kind = c.indoor ? 'boards' : c.sub === 'street' || c.sub === 'path' || c.sub === 'cemeteryPath' ? 'slabs' : 'turf', sample = groundOf(kind === 'boards');
    const baked = k.bake(`rootGround${kind === 'boards' ? 1 : 0}`, () => bakeRelief({ w: W, d: D, sample, surface: groundSurface, px: 512 }));
    const mat = k.ground(reliefMaterial(baked, { shine: 0.15, lift: 0.3, ...(kind === 'turf' ? { tint: new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1])) } : {}) }));
    k.lay(P, reliefGeometry(baked, { xs: LINES, zs: LINES, sample, alpha: (x, z) => sample(x, z).a }), mat).receiveShadow = true;
    const u = { uFloor: { value: 0 }, uTime: { value: 0 }, uStir: { value: 1 }, uReach: { value: LENGTH.map((_, i) => reach(i, 0)) }, uBeam: { value: new THREE.Vector4(0, 0.3, 0, 0) }, uBark: { value: k.bake('rootBark', bakeBark).map } };
    const put = (g, m) => { const o = k.lay(P, g, k.ground(m)); o.castShadow = true; o.renderOrder = 0; return o; };
    const broken = put(plates(kind, c.floorTint ?? '#5a4a3a'), living(u, 'plate', { vertexColors: true, flatShading: true, frag: HASH,
      skin: `float grime = n2( vSpot.xz * 7.0 ) * 0.6 + n2( vSpot.xz * 23.0 + vSpot.y * 9.0 ) * 0.4;
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.62 + 0.55 * n2( vSpot.xz * 60.0 ) ), vec3( 0.028, 0.021, 0.015 ), smoothstep( 0.48, 0.68, grime ) * 0.9 );` }));
    const roots = put(rootGeometry(), living(u, 'root', {
      color: '#ffffff', head: `attribute vec2 aWay;\nvarying vec2 vWay;\n${GROW}`, bend: `  vWay = aWay;\n${GROWN}`,
      frag: 'varying vec2 vWay;\nuniform sampler2D uBark;',
      // (Wider than it is long on the picture's two halves: its mirror image round the back.)
      skin: `vec4 bark = texture2D( uBark, vec2( vWay.x * 2.0, vWay.y / 6.0 ) );
    diffuseColor.rgb = bark.rgb;
    bump = bark.a * 1.1;`,
    }));
    // (Its shadow grows with it.)
    const dark = roots.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    dark.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = `attribute vec2 aWay;\n${GROW}\n${sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${GROWN}`)}`; };
    dark.customProgramCacheKey = () => 'clue-roots-depth';
    const spot = broken.geometry.attributes.position, was = spot.getY(0), g = mat.userData.beat;
    let laid = -1, last = null, age = 0, still = 0;
    // (For whoever finds it: along is toward it from where they come, right is to their right.)
    const show = c.show = { beat: null, frame: 'trail', prints: [[-1.05, 0]], zoom: 0, heart: [0, 0], close: { at: [0, 0, 0], from: [0, 0, 0] },
      // The way out along the root the light follows, u from 0 (the boss) to 1 (its end, now): [along, right, up].
      out(f) { const [x, y, z] = onRoot(LEAD, mix(0.35, reach(LEAD, age), f)); return [x, z, y]; },
      light(along, right, y, a) { g.uTorch.value.set(along, right, a * clamp01(1 - y / 0.9)); g.uLamp.value.set(-0.6, 0, 0.8); u.uBeam.value.set(along, y, right, a); } };
    return (t) => {
      if (laid !== roots.geometry.attributes.position.version) { laid = roots.geometry.attributes.position.version; settle(roots.geometry); u.uFloor.value = spot.getY(0) - was; }
      const own = show.beat === null;
      // (What is on the board goes on from where whoever found it left it.)
      if (own) { last ??= t; age = 8 + Math.max(0, t - last); u.uBeam.value.w = 0; g.uTorch.value.z = 0; } else age = 1 + show.beat * 1.15;
      still = c.cut ? Math.min(1, still + 0.02) : 0;
      u.uTime.value = age; u.uStir.value = 1 - still;
      for (let i = 0; i < LENGTH.length; i++) u.uReach.value[i] = reach(i, c.cut ? 0 : age) * (1 - 0.4 * still);
    };
  },
};
