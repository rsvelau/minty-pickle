// PL Wandering Lights (redesigned 2027-01-01). Pale lights hang low over what looks like mossy ground, and isn't: a skin
// of weed over a deep black pool. Where the weed is broken, far down on the bottom, a flashlight shines up, still on, among
// older ones that went out long ago. That is what the lights are for, and why there is a dropped flashlight at all.
// Beat: the lights hang and drift; the one on the bottom stutters.
//
// True of every holder (they all bring people where they shouldn't go by what they see, or take the light from them): no one
// down there, nothing that holds the lights, no track.
//
// It lies on up to three spaces in a row, which nobody can enter (designer, 2027-01-01; game/pond.js): `c.long` of them.
//
// The water is one flat piece whose shader looks down into it (as graveSoil.js does), at a baked bed; the beam in the murk is
// added up along the same ray. Nothing is cut out of the board's ground.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';
import { GROUNDS } from './pawprints.js';

const TAU = Math.PI * 2, CELL = 7, WIDE = 6.72;     // metres, at true size: it reaches nearly to the sides of its spaces
const PW = 4.6, PD = 3.9, DEEP = 2.0;               // the bed, and how far down
const WAY = new THREE.Vector3(-0.2, 1, -0.06).normalize();
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
const shapes = new Map(), shapeOf = (n) => { if (!shapes.has(n)) shapes.set(n, shape(n)); return shapes.get(n); };

// It lies along x, on n spaces; they come to it from -x. Everything about one of that length.
function shape(n) {
const LONG = n * CELL - (CELL - WIDE), END = -n * CELL / 2;
const GAP = [END + 2.1, 0.02];                     // where the weed is broken: a step in from the near bank
const LENS = [GAP[0] + 0.22, 0.06, -1.3];           // the glass of the one still on (x, z, height), and the way it shines
const BED = GAP[0] + 0.9;                           // the middle of the bed's picture
// How far in from the water's edge a spot is, roughly, metres (below 0: on the bank): a long round-cornered shape, its near bank wider.
const X0 = END + 1.3, X1 = -END - 0.62, HX = (X1 - X0) / 2, CX = (X0 + X1) / 2, HZ = 2.84, CORNER = 2.3;
const inside = (x, z) => {
  const a = Math.abs(x - CX) - HX + CORNER, b = Math.abs(z) - HZ + CORNER;
  const soft = CORNER - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(0, Math.max(a, b)) + 1.3 * (fbm(x * 0.62 + 12, z * 0.62 + 4, 3) - 0.58);
  return Math.min(soft, Math.min(LONG / 2 - Math.abs(x), WIDE / 2 - Math.abs(z)) - 0.62 + 0.45 * (fbm(x * 1.7 + 3, z * 1.7 + 60, 2) - 0.5));     // (always room for a bank)
};
// The water's edge on either side, at x: z (null: past its ends).
const shore = (x, side) => { let z = 3.4; while (z > -3.4 && inside(x, z * side) <= -0.1) z -= 0.03; return z > -3.4 ? z * side : null; };

// --- the bottom -------------------------------------------------------------------------------------------------------
const SILT = lin('#5a5138'), DARK = lin('#141510'), LEAF = lin('#6b4f2c');
// What lies on it: [from, to (x, z, height), thickness, thickness of its head, colour]. The first is the one still on.
const DROPPED = [
  [[GAP[0] + 0.54, 0.12, -1.72], [LENS[0], LENS[1], LENS[2]], 0.055, 0.1, '#8f949a'],
  [[GAP[0] + 0.02, 0.42, -1.74], [GAP[0] + 0.44, 0.62, -1.68], 0.05, 0.085, '#7a4a2a'],
  [[GAP[0] - 0.18, -0.28, -1.7], [GAP[0] + 0.15, -0.5, -1.74], 0.05, 0.085, '#4c5648'],
  [[GAP[0] + 1.17, -0.42, -1.72], [GAP[0] + 0.82, -0.55, -1.66], 0.05, 0.085, '#6d3a26'],
].map(([a, b, r, head, hex]) => ({ a, b, r, head, c: lin(hex) }));
function bed(u, z) {
  const x = u + BED;     // (its picture is round its own middle)
  const wall = step(0.5, 0.02, inside(x, z)), lump = fbm(x * 3.4, z * 3.4, 3);
  let h = mix(-1.78 + 0.26 * (lump - 0.5) + 0.03 * fbm(x * 15, z * 15, 2), -0.04, wall ** 1.6), what = null, rust = 0;
  for (const o of DROPPED) {
    const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], n = dx * dx + dz * dz, t = clamp01(((x - o.a[0]) * dx + (z - o.a[1]) * dz) / n), r = mix(o.r, o.head, step(0.68, 0.8, t));
    const off = Math.hypot(x - o.a[0] - t * dx, z - o.a[1] - t * dz);
    if (off < r) { const y = mix(o.a[2], o.b[2], t) + Math.sqrt(r * r - off * off); if (y > h) { h = y; what = o; rust = o === DROPPED[0] ? 0 : fbm(x * 30, z * 30, 2); } }
  }
  return { h, what, rust };
}
function bedSurface(x, z, s, dent) {
  const g = fbm(x * 17, z * 17, 2);
  let c = lerp3(DARK, SILT, 0.35 + g * 0.9);
  if (noise(x * 9 + 3, z * 9) > 0.7) c = lerp3(c, LEAF, 0.7);                                   // dead leaves
  if (s.what) c = lerp3(s.what.c, SILT, s.rust > 0.5 ? 0.75 : 0.1);
  return { c: c.map((n) => n * (1 - 0.6 * clamp01(dent * 8)) * (1 + 2.5 * clamp01(-dent))), wet: 0, a: clamp01(1 + s.h / DEEP) };
}

// --- the water --------------------------------------------------------------------------------------------------------
const COLS = 10 * n + 4, ROWS = 3;
const SPAN = (() => { let a = CX, b = CX; while (shore(a, 1) !== null) a -= 0.02; while (shore(b, 1) !== null) b += 0.02; return [a + 0.02, b - 0.02]; })();
// Its columns, closer together toward the ends, where it rounds off.
const XW = Array.from({ length: COLS + 1 }, (_, i) => mix(SPAN[0], SPAN[1], 0.5 - 0.5 * Math.cos(Math.PI * i / COLS) * (0.55 + 0.45 * Math.abs(Math.cos(Math.PI * i / COLS)))));
function waterGeometry() {
  const pos = [], idx = [];
  for (const x of XW) { const a = shore(x, -1) ?? 0, b = shore(x, 1) ?? 0; for (let j = 0; j <= ROWS; j++) pos.push(x, 0, mix(a, b, j / ROWS)); }
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { const a = i * (ROWS + 1) + j, b = a + ROWS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i], pos[i + 2]])), 2)); g.setIndex(idx);
  return g;
}
const f = (n) => n.toFixed(3);
function waterMaterial(baked, tint) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  const u = { uBed: { value: baked.map }, uSlope: { value: baked.normal }, uTorch: { value: new THREE.Vector3() }, uDeep: { value: 1 }, uOpen: { value: 1 }, uRing: { value: new THREE.Vector2(9, 0) },
    uTime: { value: 0 }, uMoss: { value: new THREE.Color(...tint) }, uAt: { value: HOME.map(() => new THREE.Vector4()) } };   // (uAt: the lights: x, z, height, how bright)
  mat.userData.pool = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec2 vAt;\nvarying vec3 vEye;\n${sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vAt = position.xz;
  vEye = ( vec4( ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz, 0.0 ) * modelMatrix ).xyz;`)}`;
    sh.fragmentShader = `varying vec2 vAt;\nvarying vec3 vEye;\nuniform sampler2D uBed, uSlope;\nuniform vec3 uTorch, uMoss;\nuniform vec2 uRing;\nuniform vec4 uAt[${HOME.length}];\nuniform float uDeep, uOpen, uTime;\nvec3 glowHere;
float hash1( vec2 q ) { return fract( sin( dot( q, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float soft( vec2 q ) { vec2 i = floor( q ), w = fract( q ); w = w * w * ( 3.0 - 2.0 * w ); return mix( mix( hash1( i ), hash1( i + vec2( 1.0, 0.0 ) ), w.x ), mix( hash1( i + vec2( 0.0, 1.0 ) ), hash1( i + 1.0 ), w.x ), w.y ); }
float cloud( vec2 q ) { return 0.5 * soft( q ) + 0.3 * soft( q * 2.1 + 7.0 ) + 0.2 * soft( q * 4.3 + 3.0 ); }
// Duckweed: little round leaves, and how near this is to the middle of one.
vec2 leaf( vec2 q ) { vec2 i = floor( q ), best = vec2( 9.0, 0.0 ); for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 c = i + vec2( x, y ); float d = length( q - c - 0.15 - 0.7 * vec2( hash1( c ), hash1( c + 31.0 ) ) ); if ( d < best.x ) best = vec2( d, hash1( c + 11.0 ) ); } return best; }
float bed( vec2 q ) { return ( 1.0 - textureLod( uBed, ( q - vec2( ${f(BED)}, 0.0 ) ) / vec2( ${f(PW)}, ${f(PD)} ) + 0.5, 0.0 ).a ) * ${f(DEEP)}; }
${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    // The weed: whole, but where it is broken, with a ragged edge and pieces adrift in it.
    vec2 off = vAt - vec2( ${f(GAP[0])}, ${f(GAP[1])} );
    float far = length( off * vec2( 0.92, 1.12 ) ) + 0.55 * ( cloud( vAt * 3.2 + 5.0 ) - 0.5 ), hole = uOpen * 1.0;
    float adrift = smoothstep( 0.6, 0.66, cloud( vAt * 5.5 + vec2( 0.02 * uTime, 20.0 ) ) ) * smoothstep( 0.25, 0.7, far / max( 0.01, hole ) );
    vec2 lf = leaf( vAt * 31.0 );
    float weed = max( smoothstep( -0.03, 0.05, far - hole ), adrift );
    // Farther out, black water between the mats.
    float lead = smoothstep( 0.57, 0.61, cloud( vAt * vec2( 0.34, 0.62 ) + vec2( 31.0, 3.0 + 0.004 * uTime ) ) ) * smoothstep( 1.9, 3.0, vAt.x - ${f(GAP[0])} );
    weed = min( weed, 1.0 - lead * ( 1.0 - 0.9 * smoothstep( 0.62, 0.66, cloud( vAt * 4.0 + 9.0 ) ) ) );
    weed = smoothstep( 0.35, 0.6, weed - 0.45 * smoothstep( 0.35, 0.62, lf.x ) * ( 1.0 - smoothstep( 0.0, 0.3, far - hole ) ) );
    // Down through the water, bent as water bends it, to the bottom.
    vec3 d = normalize( vEye );
    d = refract( d, vec3( 0.0, 1.0, 0.0 ), 0.78 );
    vec2 sway = 0.012 * vec2( sin( vAt.y * 9.0 + uTime * 1.1 ), sin( vAt.x * 8.0 - uTime * 0.9 ) );
    float wave = uRing.y * exp( -pow( ( length( off ) - uRing.x ) * 9.0, 2.0 ) ) * sin( ( length( off ) - uRing.x ) * 40.0 );
    vec3 water = vec3( 0.006, 0.010, 0.008 );
    if ( weed < 0.995 ) {     // (most of it is weed: nothing to look down for)
    vec2 run = d.xz / -d.y, from = vAt + sway + 0.1 * wave;
    float a = 0.0, b = ${f(DEEP)};
    for ( int i = 1; i <= 26; i ++ ) { float y = ${f(DEEP)} * float( i ) / 26.0; if ( bed( from + run * y ) <= y ) { b = y; break; } a = y; }
    for ( int i = 0; i < 5; i ++ ) { float y = 0.5 * ( a + b ); if ( bed( from + run * y ) <= y ) b = y; else a = y; }
    vec2 q = from + run * b, st = ( q - vec2( ${f(BED)}, 0.0 ) ) / vec2( ${f(PW)}, ${f(PD)} ) + 0.5;
    vec3 col = textureLod( uBed, st, 0.0 ).rgb, n = textureLod( uSlope, st, 0.0 ).xyz * 2.0 - 1.0;
    vec3 lens = vec3( ${f(LENS[0])}, ${f(LENS[2])}, ${f(LENS[1])} ), way = vec3( ${f(WAY.x)}, ${f(WAY.y)}, ${f(WAY.z)} ), p = vec3( q.x, -b, q.y );
    // The bottom, by what light gets round the one that is on; and by theirs.
    float near = length( p - lens ), pool = uTorch.z * exp( -dot( q - uTorch.xy, q - uTorch.xy ) * 2.5 ) * exp( -0.75 * b );
    vec3 under = col * ( vec3( 1.0, 0.82, 0.45 ) * uDeep * 1.5 * exp( -near * 2.6 ) + vec3( 0.9, 1.0, 0.75 ) * pool * ( 0.3 + 0.9 * max( 0.0, n.z ) ) ) * exp( -b * 0.25 );
    // Its beam, hanging in the murk, and the silt in it.
    float beam = 0.0, path = b / 14.0;
    for ( int i = 0; i < 14; i ++ ) {
      float y = ( float( i ) + 0.5 ) * path; vec3 at = vec3( from.x + run.x * y, -y, from.y + run.y * y ) - lens;
      float on = dot( at, way ), r = length( at - way * on ), w = 0.07 + 0.24 * max( 0.0, on );
      beam += path * step( 0.0, on ) * exp( -r * r / ( w * w ) * 1.6 ) * exp( -on * 0.9 ) * ( 0.05 / w ) * exp( -y * 0.35 ) * ( 0.55 + 0.9 * cloud( at.xz * 6.0 + vec2( at.y * 5.0 - uTime * 0.12, uTime * 0.05 ) ) );
    }
    // (The glass of it: how near this sight passes.)
    vec3 o = vec3( from.x, 0.0, from.y ) - lens, v = vec3( run.x, -1.0, run.y ); float s = clamp( -dot( o, v ) / dot( v, v ), 0.0, b + 0.05 ), miss = length( o + v * s );
    float glare = exp( -miss * miss * 260.0 ) * 1.3 + exp( -miss * 7.0 ) * 0.28;
    water += under * step( abs( st.x - 0.5 ), 0.5 ) * step( abs( st.y - 0.5 ), 0.5 ) + uDeep * ( vec3( 0.95, 0.86, 0.46 ) * beam * 3.2 + vec3( 1.0, 0.93, 0.66 ) * glare );
    }
    // The moss on top: clumps, dead stalks, the leaves themselves.
    float clump = cloud( vAt * 2.3 + 40.0 ), old = smoothstep( 0.42, 0.66, cloud( vAt * 1.5 + 90.0 ) ), fine = 1.0 - smoothstep( 0.18, 0.6, lf.x ), felt = soft( vAt * 60.0 );
    vec3 moss = mix( vec3( 0.022, 0.026, 0.014 ), mix( vec3( 0.062, 0.078, 0.027 ), vec3( 0.105, 0.085, 0.042 ), lf.y * lf.y ), fine * ( 0.35 + 0.9 * clump ) );
    moss = mix( moss, vec3( 0.062, 0.050, 0.031 ) * ( 0.45 + 1.1 * felt ) * ( 0.5 + clump ), old * 0.85 ) * ( 0.7 + 0.7 * smoothstep( 0.35, 0.65, cloud( vAt * 4.0 ) ) ) * uMoss;
    // What the lights lay on it, and in the water their pale streaks.
    vec3 pale = vec3( 0.0 ); float streak = 0.0;
    for ( int i = 0; i < ${HOME.length}; i ++ ) {
      vec2 to = vAt - uAt[ i ].xy; float h = uAt[ i ].z; pale += uAt[ i ].w * vec3( 0.62, 0.9, 0.78 ) * 0.42 / ( 0.16 + dot( to, to ) + h * h * 0.6 );
      vec2 mir = vAt + d.xz / max( 0.15, -normalize( vEye ).y ) * h * 0.9 - uAt[ i ].xy; streak += uAt[ i ].w * exp( -dot( mir, mir ) * 30.0 );
    }
    float torch = uTorch.z * exp( -dot( vAt - uTorch.xy, vAt - uTorch.xy ) * 2.6 );
    vec3 top = moss * ( 0.35 + pale * 1.1 + vec3( 1.0, 0.9, 0.72 ) * torch * 1.7 ) + 0.25 * max( 0.0, wave ) * moss;
    vec3 wet = water + vec3( 0.55, 0.8, 0.7 ) * streak * 0.35 + vec3( 0.5, 0.6, 0.6 ) * max( 0.0, wave ) * ( 0.05 + 0.1 * torch );
    diffuseColor.rgb = moss * weed;
    glowHere = mix( wet, top, weed );
  }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glowHere;')}`;
  };
  mat.customProgramCacheKey = () => `clue-marsh-${n}`;
  return mat;
}

// --- the bank ---------------------------------------------------------------------------------------------------------
const PEAT = lin('#2c241a'), MUD = lin('#4a4030'), MOSS = lin('#47512a');
function bank(x, z) {     // (trodden flat where they come to it)
  const i = inside(x, z), lump = fbm(x * 2.6 + 9, z * 2.6, 3), reach = 0.9 + 0.9 * (fbm(x * 0.9 + 50, z * 0.9 + 9, 3) - 0.5);
  const fade = step(0, 0.3, LONG / 2 - Math.abs(x)) * step(0, 0.3, WIDE / 2 - Math.abs(z)), wet = step(reach, reach * 0.15, -i);
  return { h: 0.006 + wet * (0.02 + 0.07 * lump) * step(0.02, 0.3, -i) * mix(0.1, 1, step(0.9, 2.2, Math.hypot(x - GAP[0] + 0.9, z))), i, lump, wet, a: fade * step(0, 0.55, wet) * step(0.2, -0.06, i) };
}
function bankSurface(x, z, s, dent) {
  const g = fbm(x * 15, z * 15, 2);
  let c = lerp3(PEAT, MUD, 0.2 + g * 0.8); c = lerp3(c, MOSS, 0.85 * step(0.42, 0.62, fbm(x * 2.2 + 70, z * 2.2, 3)) * (0.5 + 0.7 * noise(x * 26, z * 26)));
  return { c: c.map((n) => n * (1 - 0.5 * clamp01(dent * 14)) * (1 + 2.5 * clamp01(-dent))), wet: clamp01(0.45 * s.wet * (1 - s.lump)), a: s.a };
}

// Sedge in tussocks round it, thin in front where they come; a drowned branch; and a storm lantern, gone in up to its glass.
function growth() {
  const pos = [], col = [], tint = new THREE.Color(), rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
  const tri = (a, b, c, hex, k = 1) => { tint.set(hex).multiplyScalar(k); for (const p of [a, b, c]) { pos.push(...p); col.push(tint.r, tint.g, tint.b); } };
  const quad = (a, b, c, d, hex, k) => { tri(a, b, c, hex, k); tri(a, c, d, hex, k); };
  const TUFTS = 10 * n + 5;
  for (let t = 0; t < TUFTS; t++) {
    // Along either side by turns, and round the far end.
    const side = t % 2 ? 1 : -1, x = mix(SPAN[0] + 0.25, SPAN[1] - 0.05, clamp01((t + rnd(t, 1)) / TUFTS)), z = shore(x, side) ?? 0, cx = x, cz = z + side * (0.1 + 0.22 * rnd(t, 2));
    if (cx < GAP[0] + 0.2 && Math.abs(cz) < 1.3) continue;
    const many = 7 + Math.round(4 * rnd(t, 3)), tall = 0.75 + 1.0 * rnd(t, 4);
    for (let b = 0; b < many; b++) {
      const a = b / many * TAU + rnd(t * 20 + b, 5), lean = 0.12 + 0.5 * rnd(t * 20 + b, 6) ** 1.5, h = tall * (0.55 + 0.6 * rnd(t * 20 + b, 7)), w = 0.024 + 0.016 * rnd(b, t), cs = Math.cos(a), sn = Math.sin(a), r0 = 0.11 * rnd(t * 20 + b, 8);
      const P = (u) => [cx + cs * (r0 + lean * h * u * u), h * (u - 0.28 * lean * u * u * 1.6), cz + sn * (r0 + lean * h * u * u)], [p0, p1, p2] = [P(0), P(0.55), P(1)], hex = rnd(t * 20 + b, 9) > 0.45 ? '#6d6336' : '#3f4a26';
      const side = (p, k) => [[p[0] - sn * w * k, p[1], p[2] + cs * w * k], [p[0] + sn * w * k, p[1], p[2] - cs * w * k]], [a0, b0] = side(p0, 1), [a1, b1] = side(p1, 0.8);
      quad(a0, b0, b1, a1, hex, 0.55); tri(a1, b1, p2, hex);
    }
  }
  // (A tube of `n` sides through points [x, y, z, r].)
  const tube = (pts, n, hex, k = 1) => { for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < n; s++) { const P = (p, q) => { const a = q / n * TAU; return [p[0], p[1] + Math.cos(a) * p[3], p[2] + Math.sin(a) * p[3]]; }; quad(P(pts[i], s), P(pts[i + 1], s), P(pts[i + 1], s + 1), P(pts[i], s + 1), hex, k * (s % 2 ? 0.8 : 1.1)); } };
  // (A dead tree, gone over into it.)
  const TX = GAP[0] + (n > 1 ? 5.2 : 2.2), TZ = (shore(TX + 2.2, -1) ?? -2.6) + 2.1, log = (pts) => pts.map(([x, y, z, r]) => [TX + (x - 0.55) * 1.55, y * 1.5, TZ + (z + 0.72) * 2.2, r * 1.5]);
  tube(log([[0.55, -0.08, -0.72, 0.06], [1.0, 0.1, -0.95, 0.07], [1.55, 0.17, -1.2, 0.075], [2.15, 0.07, -1.55, 0.09]]), 5, '#4b4234'); tube(log([[1.0, 0.1, -0.95, 0.04], [0.8, 0.4, -1.2, 0.025], [0.7, 0.66, -1.2, 0.007]]), 4, '#4b4234'); tube(log([[1.5, 0.16, -1.18, 0.036], [1.2, 0.46, -0.9, 0.02], [1.1, 0.55, -0.7, 0.006]]), 4, '#4b4234');
  // The lantern, leaning.
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.3, 0.5, -0.42)).setPosition(GAP[0] + 0.5, -0.04, (shore(GAP[0] + 0.5, 1) ?? 1.6) + 0.1), v = new THREE.Vector3(), at = (x, y, z) => v.set(x, y, z).multiplyScalar(1.9).applyMatrix4(M).toArray();
  const drum = (y0, r0, y1, r1, hex, k = 1) => { for (let s = 0; s < 8; s++) { const a = s / 8 * TAU, b = (s + 1) / 8 * TAU; quad(at(Math.cos(a) * r0, y0, Math.sin(a) * r0), at(Math.cos(b) * r0, y0, Math.sin(b) * r0), at(Math.cos(b) * r1, y1, Math.sin(b) * r1), at(Math.cos(a) * r1, y1, Math.sin(a) * r1), hex, k * (0.75 + 0.35 * rnd(s, y0 * 90))); } };
  drum(-0.02, 0.085, 0.06, 0.085, '#6b3c22'); drum(0.06, 0.085, 0.075, 0.045, '#55301d'); drum(0.075, 0.045, 0.13, 0.062, '#2b2f28'); drum(0.13, 0.062, 0.2, 0.038, '#33382f'); drum(0.2, 0.055, 0.225, 0.055, '#6b3c22'); drum(0.225, 0.055, 0.265, 0.02, '#7a4a2a');
  for (const s of [-1, 1]) { const P = [[0.088, 0.04], [0.098, 0.2], [0.045, 0.255]]; for (let i = 0; i < 2; i++) { const [p, q] = [P[i], P[i + 1]]; quad(at(s * p[0], p[1], -0.008), at(s * p[0], p[1], 0.008), at(s * q[0], q[1], 0.008), at(s * q[0], q[1], -0.008), '#7a4a2a'); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

// --- the lights -------------------------------------------------------------------------------------------------------
// Each: a small cold flame that gives no shape away, its haze, and the mist it lights. One mesh of quads that face the eye.
// Where they hang [x, height, z]: one in reach of whoever comes, the others on and on over the water.
const HOME = [[0.77, 0.7, 0.4], [2.2, 1.05, -0.9], [3.1, 0.62, 1.2], ...(n > 1 ? [[6.9, 0.95, 0.3]] : []), ...(n > 2 ? [[11.2, 0.75, -1.1], [14.6, 1.1, 0.7]] : [])].map(([x, y, z]) => [GAP[0] + x, y, z]);
const MIST = Array.from({ length: 5 * n + 1 }, (_, i) => [mix(SPAN[0] + 0.6, SPAN[1] - 0.6, (i + 0.5) / (5 * n + 1)), 0.2 + 0.1 * noise(i * 3.1, 2), 3.6 * (noise(i * 5.3, 7) - 0.5), 2.1 + 0.9 * noise(i * 1.7, 5)]);
function lightGeometry() {
  // (Each stands over its own spot of the ground, however that lies: drape() raises `position`; `aRnd` is how a drop flies.)
  const pos = [], kind = [], uv = [], idx = [], rnd = [];
  const quad = (c, w, h, which, q = [0, 0, 0]) => { const k = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...c); uv.push(a, b); kind.push(w, h, which); rnd.push(...q); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  MIST.forEach(([x, y, z, w]) => quad([x, y, z], w, 0.62, -1)); HOME.forEach(([x, , z], i) => quad([x, 0, z], 0.62, 0.62, i));
  for (let i = 0; i < 26; i++) quad([GAP[0], 0, GAP[1]], 0.022 + 0.03 * noise(i * 2.9, 4), 0.03 + 0.05 * noise(i * 2.3, 8), -2, [noise(i * 7.3, 1), noise(i * 5.1, 9), noise(i * 3.7, 17)]);      // (the splash: how each drop flies)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 12);
  return g;
}
const lightMaterial = (uAt, uTime, uDrops) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uAt, uTime, uDrops },
  vertexShader: `attribute vec3 aKind, aRnd; uniform vec4 uAt[${HOME.length}]; uniform float uDrops; varying vec2 vUv; varying float vWhich, vLit; varying vec2 vAt;
  void main() { vUv = uv; vWhich = aKind.z; int i = int( aKind.z + 0.5 ); vec3 c = position; vLit = 0.0;
    if ( aKind.z > -0.5 ) { c = vec3( uAt[ i ].x, uAt[ i ].z + position.y, uAt[ i ].y ); vLit = uAt[ i ].w; }
    else if ( aKind.z < -1.5 ) { float a = aRnd.x * 6.283, up = 1.5 + 1.7 * aRnd.y, out_ = 0.3 + 0.9 * aRnd.z, s = uDrops;
      c = vec3( ${f(GAP[0])} - 0.25 + cos( a ) * ( 0.1 + out_ * s ), up * s - 4.9 * s * s, ${f(GAP[1])} + sin( a ) * ( 0.1 + out_ * s ) ); vLit = s > 0.0 && c.y > 0.0 ? 1.0 : 0.0; c.y += vLit > 0.0 ? position.y : -50.0; }
    else for ( int k = 0; k < ${HOME.length}; k ++ ) { vec2 to = c.xz - uAt[ k ].xy; vLit += uAt[ k ].w * 0.3 / ( 0.3 + dot( to, to ) ); }
    vAt = c.xz; vec4 p = modelViewMatrix * vec4( c, 1.0 ); if ( aKind.z < -0.5 && aKind.z > -1.5 ) p.xyz *= 1.0 - 0.09 / max( 0.3, -p.z );   // (mist: a little nearer, so the ground doesn't cut it off in a line)
    p.xy += uv * aKind.xy * length( modelMatrix[ 0 ].xyz ) * 0.5; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float uTime; varying vec2 vUv, vAt; varying float vWhich, vLit;
  float h1( vec2 q ) { return fract( sin( dot( q, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
  float n2( vec2 q ) { vec2 i = floor( q ), w = fract( q ); w = w * w * ( 3.0 - 2.0 * w ); return mix( mix( h1( i ), h1( i + vec2( 1.0, 0.0 ) ), w.x ), mix( h1( i + vec2( 0.0, 1.0 ) ), h1( i + 1.0 ), w.x ), w.y ); }
  void main() { vec3 c; float r = length( vUv );
    if ( vWhich < -1.5 ) c = vec3( 0.12, 0.155, 0.125 ) * smoothstep( 1.0, 0.3, r ) * vLit;
    else if ( vWhich < -0.5 ) { float m = n2( vUv * vec2( 2.6, 2.0 ) + vAt * 7.0 + vec2( uTime * 0.05, 0.0 ) ) * n2( vUv * vec2( 4.5, 3.5 ) - vec2( uTime * 0.08, vAt.x * 5.0 ) ); c = vec3( 0.5, 0.72, 0.64 ) * m * 0.34 * pow( max( 0.0, 1.0 - r ), 1.6 ) * ( vLit + 0.05 ); }
    else { vec2 q = vUv; q.x += 0.05 * ( n2( vec2( q.y * 5.0 - uTime * 1.6, vWhich * 9.0 ) ) - 0.5 ) * ( 1.0 + 3.0 * max( 0.0, q.y ) );
      float tail = q.y > 0.0 ? 3.2 : 11.0, core = exp( -( q.x * q.x * 150.0 + q.y * q.y * tail * 9.0 ) ), haze = exp( -r * 4.2 ) - exp( -4.2 );
      c = ( vec3( 0.86, 1.0, 0.92 ) * core + vec3( 0.34, 0.62, 0.5 ) * max( 0.0, haze ) * 0.62 ) * vLit; }
    gl_FragColor = vec4( c, 1.0 );
    #include <colorspace_fragment>
  }` });

const XS = Array.from({ length: 9 * n + 4 }, (_, i) => (i / (9 * n + 3) - 0.5) * LONG), ZS = [-1, -0.91, -0.8, -0.68, -0.5, -0.25, 0, 0.25, 0.5, 0.68, 0.8, 0.91, 1].map((z) => z * WIDE / 2);
return { n, GAP, HOME, BED, bed, bedSurface, bank, bankSurface, LONG, XS, ZS, waterGeometry, waterMaterial, growth, lightGeometry, lightMaterial };
}

export const marshLights = {
  // (Whatever stands on its spaces, corners and all.)
  clears: (c) => Array.from({ length: c.long ?? 1 }, (_, i) => (i + 0.5 - (c.long ?? 1) / 2) * CELL).flatMap((x) => [[x, 0, 3.3], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [x + a * 2.5, b * 2.5, 1.35])]),
  paint() {},
  prop(k, P, c) {
    const tint = GROUNDS[c.sub] ?? [1, 1, 1], n = c.long ?? 1, s = shapeOf(n), { GAP, HOME } = s;
    const down = k.bake(`marshBed${n}`, () => bakeRelief({ w: PW, d: PD, sample: s.bed, surface: s.bedSurface, px: 340 })), baked = k.bake(`marshBank${n}`, () => bakeRelief({ w: s.LONG, d: WIDE, sample: s.bank, surface: s.bankSurface, px: 512 }));
    const water = k.ground(s.waterMaterial(down, tint)); k.lay(P, s.waterGeometry(), water).renderOrder = 2.5;
    const mat = k.ground(reliefMaterial(baked, { tint: new THREE.Color(...tint), shine: 0.14 }));
    k.lay(P, reliefGeometry(baked, { xs: s.XS, zs: s.ZS, sample: s.bank, alpha: (x, z) => s.bank(x, z).a }), mat).receiveShadow = true;
    k.lay(P, s.growth(), k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#232a1e', emissiveIntensity: 0.5 }))).castShadow = true;
    const drops = { value: -1 }, u = water.userData.pool, b = mat.userData.beat, K = 1;
    const lights = k.lay(P, s.lightGeometry(), k.ground(s.lightMaterial(u.uAt, u.uTime, drops))); lights.castShadow = lights.receiveShadow = false; lights.renderOrder = 6; lights.frustumCulled = false;
    // (For whoever finds it: `lure`: how far the nearest has drawn off over the water, and up to a hand first; `lit`: all of
    // them; `open`: how far the weed is broken; `ring`: seconds since somebody's foot went in; `deep`: the one on the bottom.)
    const show = c.show = { beat: null, frame: 'trail', prints: [[GAP[0] * K, GAP[1] * K]], last: [HOME[1][0] * K, 0], mid: -GAP[0] * K + 1, lure: 0, lit: 1, open: 1, ring: -1, deep: 1, zoom: 0, close: { at: [0.02, -0.3, (-GAP[0] - 0.1) * K], from: [0.62, 1.95, (-GAP[0] + 0.25) * K] },
      at: (i) => [u.uAt.value[i].x * K, u.uAt.value[i].z * K, u.uAt.value[i].y * K],
      light(along, right, a) { u.uTorch.value.set(along / K, right / K, a); b.uTorch.value.set(along / K, right / K, a); b.uLamp.value.set(-0.6, 0, 0.8); } };
    return (t) => {
      const own = show.beat === null;
      if (own) { u.uTorch.value.z = b.uTorch.value.z = 0; Object.assign(show, { lure: 0, lit: 1, open: 1, ring: -1, deep: 1 }); }
      u.uTime.value = t % 600; u.uOpen.value = show.open;
      HOME.forEach(([x, y, z], i) => {
        // Before they reach for it the nearest is nearer them, at the height of a hand; it draws off, and does not hurry.
        const n = !own && i === 0 ? 1 - show.lure : 0, a = t * 0.33 + i * 2.3, breath = 0.82 + 0.18 * Math.sin(t * 1.3 + i * 1.9);
        u.uAt.value[i].set(x + 0.13 * Math.sin(a) - 0.1 * n, z + 0.12 * Math.cos(a * 1.27) - 0.24 * n, y + 0.07 * Math.sin(a * 1.9) + 0.42 * n, breath * show.lit);
      });
      // Bad batteries: steady, then a stutter.
      const s = t % 9, bad = s > 6.1 && s < 7.2 ? (Math.sin(s * 47) + Math.sin(s * 31) > 0.1 ? 0.25 : 0.95) : 1;
      u.uDeep.value = show.deep * bad;
      drops.value = show.ring;
      u.uRing.value.set(show.ring < 0 ? 9 : 0.1 + show.ring * 0.75, show.ring < 0 ? 0 : Math.max(0, 1 - show.ring / 1.7));
    };
  },
};
