// FL Flies at a Sealed Door (redesigned 2026-12-31). From in here, somebody taped a door shut, every edge of it and across, stuffed
// rags along its foot, sat down against it, and stayed there. They are gone. What soaked into the wood is not, and the flies are on
// it so thick that it only looks like a dark door, till they lift. The old tape is black with those that stuck; the rest lie at its foot.
// Beat: they crawl; now and then a few get up, go round, and settle again.
//
// How it got there: they shut themselves in. The flies come for the stain, which is on THIS side; the room behind is only a room
// (designer: "will it be weird ... for the room behind to be normal and clean?"), so nothing here goes under the door or points
// through it, and nothing is written on it. No blood (it is years old), no body. True of every holder: a swarm, a plague, a hunger
// that tape doesn't stop.
import { HALF_T as FACE, RAIL_OUT } from '../doorSize.js';
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

// The board's leaf (render/board.js), in metres: u along it from the hinge, v up it (see lockedClaws.js).
const LEAF_W = 1.2, RAILS = [[0.617, 0.687], [1.441, 1.511]], RAIL_U = [0.168, 1.032];
const W = 2.04, D = 1.19, MID = 1.04;            // the patch: x runs down the door from its top, z across it (toward the hinge)
const TAU = Math.PI * 2, rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5);
const seg = (u, v, a, b, c, d) => { const x = c - a, y = d - b, t = clamp01(((u - a) * x + (v - b) * y) / (x * x + y * y)); return [Math.hypot(u - a - x * t, v - b - y * t), t]; };

// --- what they left -----------------------------------------------------------------------------------------------------
// A hand laid flat, and dragged down out of its own print: how much of it is on this spot.
function hand(u, v, cu, cv) {
  const wob = 0.012 * (fbm(u * 26, v * 26, 2) - 0.5), y = v - cv + wob, x = u - cu + wob + (y < 0 ? 0.16 * y : -0.05 * y), dry = 0.55 + 0.6 * noise(u * 120, v * 40); let m = 0;
  m = Math.max(m, (1 - step(0.55, 1.15, Math.hypot(x / 0.042, (y + 0.004) / 0.046))) * (0.55 + 0.45 * step(0.2, 0.8, Math.hypot(x / 0.042, y / 0.046))));
  for (let i = 0; i < 4; i++) { const fx = (i - 1.5) * 0.023, [d, t] = seg(x, y, fx, 0.05, fx * 1.35 + 0.006, 0.098 + [0.008, 0.024, 0.018, -0.006][i]); m = Math.max(m, (1 - step(0.55, 1.15, d / 0.0098)) * (0.55 + 0.45 * step(0.5, 1, t))); }
  { const [d] = seg(x, y, 0.036, -0.012, 0.075, 0.026); m = Math.max(m, 0.8 * (1 - step(0.55, 1.15, d / 0.011))); }
  m *= dry;
  // The drag: four streaks and the heel's, bending in toward where they went down.
  if (y < 0.05 && y > -0.85) { const q = clamp01(-y / 0.85), bend = x - 0.02 * q; for (let i = 0; i < 5; i++) { const c = (i - 2) * 0.021 * (1 - 0.3 * q), w = (0.009 + 0.005 * noise(y * 9, i)) * (1 - 0.5 * q); m = Math.max(m, (1 - step(0.4, 1.1, Math.abs(bend - c) / w)) * (1 - q) ** 0.6 * step(0.22, 0.6, noise(y * 7 + i * 9, i * 3)) * 0.85); } }
  return m;
}
function left(u, v) {
  const warp = fbm(u * 3.2 + 4, v * 2.6, 3) - 0.5, x = u - 0.63 + 0.16 * warp + 0.10 * (v - 0.7), rag = 0.5 * (fbm(u * 11 + 2, v * 6, 3) - 0.5);
  // Their back, all the way down it, wider and blacker to where they sat; and what ran from it to the floor.
  const w = mix(0.33, 0.21, step(0.15, 0.75, v)) + 0.07 * step(0.85, 1.12, v) - 0.215 * step(1.13, 1.27, v + 0.25 * warp), side = Math.abs(x) / w + rag * (0.6 + 0.4 * step(1.3, 0.9, v));
  const top = 1 - step(1.24, 1.44, v + 0.3 * warp), skull = Math.hypot(x / 0.1, (v - 1.4) / (v > 1.4 ? 0.11 : 0.19)) + 0.5 * rag;      // (the back of their head, and its slide)
  const pull = 0.62 + 0.55 * noise(u * 34, v * 1.7) * (0.6 + 0.8 * fbm(u * 7, v * 3, 2));      // (drawn downward)
  let core = Math.max((1 - step(0.35, 1.15, side)) * top * mix(1, 0.62, step(0.2, 1.0, v)), 0.66 * (1 - step(0.25, 1.15, skull))) * pull * 1.15;
  for (let i = 0; i < 11; i++) { const c = 0.62 + (rnd(i, 1) - 0.5) * 0.66, t = 0.3 + 0.6 * rnd(i, 2), end = t - 0.2 - 0.6 * rnd(i, 3), wd = 0.004 + 0.007 * rnd(i, 4); if (v < t && v > end) core = Math.max(core, 0.85 * step(t, t - 0.12, v) * (1 - step(0.4, 1, Math.abs(u - c - 0.006 * Math.sin(v * 13 + i * 2)) / (wd * (1 + 0.8 * step(end + 0.05, end, v)))))); }
  core = Math.max(core, hand(u, v, 0.3, 1.5));
  // The grease that crept out into the wood from it.
  const halo = (1 - step(0.7, 2.0, side + 0.6 * warp)) * (1 - step(1.3, 1.75, v + 0.3 * warp)) * 0.75;
  return [clamp01(core), clamp01(halo)];
}

// --- the tape -----------------------------------------------------------------------------------------------------------
// [from u, v, to u, v]: round every edge of it, three times across, and corner to corner.
const TAPE = [[0.025, 0, 0.03, 2.08], [1.175, 0, 1.17, 2.08], [0, 2.035, 1.2, 2.03], [0, 0.115, 1.2, 0.10], [0, 0.065, 1.2, 0.08], [0, 0.03, 1.2, 0.035], [0, 1.80, 1.2, 1.77], [0, 0.98, 1.2, 1.03], [0, 0.30, 1.2, 0.27], [0, 1.92, 1.2, 0.16], [0, 0.14, 1.2, 1.90]];
const HALF = 0.03;
function taped(u, v) {
  let on = 0, age = 0, along = 0, n = 0, edge = 0;
  TAPE.forEach(([a, b, c, d], i) => {
    const [r, t] = seg(u, v, a, b, c, d), len = Math.hypot(c - a, d - b), q = t * len, w = HALF * (0.96 + 0.1 * noise(q * 30, i));
    // Torn through here and there where it has dried out.
    const gone = noise(q * 3.1 + i * 7, i * 3.3) > 0.8 && noise(q * 60, r * 90) > 0.25 ? 1 : 0, k = (1 - step(0.93, 1.02, r / w)) * (1 - gone);
    if (k > 0.05) { on = Math.max(on, k); age = i; along = q; n++; edge = r / w; }
  });
  return { on, age, along, n, edge };
}
// One of the dead ones on it: a dark grain lying anyhow.
const stuck = (u, v, much) => { const s = 58, i = Math.floor(u * s), j = Math.floor(v * s), h = noise(i * 7.13 + 3, j * 5.77); if (h > much) return 0; const a = h * 90, x = u * s - i - 0.5 + 0.3 * (noise(i, j * 3) - 0.5), y = v * s - j - 0.5 + 0.3 * (noise(i * 3, j) - 0.5), c = Math.cos(a), t = Math.sin(a); return 1 - step(0.75, 1.1, Math.hypot((x * c + y * t) / 0.42, (y * c - x * t) / 0.23)); };

const uv = (x, z) => [LEAF_W / 2 - z, MID - x];
function sculpt(x, z) {
  const [u, v] = uv(x, z), [core, halo] = left(u, v), t = taped(u, v), bug = t.on > 0.4 ? stuck(u, v, 0.75 * step(0.3, 0.75, fbm(u * 5 + 50, v * 5, 2)) + 0.12 * core) : stuck(u, v, 0.1 * step(0.2, 0.7, core));
  const crease = t.on * 0.0012 * (Math.abs(noise(t.along * 44, t.age) - 0.5) * 2);
  return { h: 0.004 + 0.0022 * t.on * Math.min(2, t.n) - crease + 0.007 * bug, core, halo, t, bug, a: Math.max(t.on, bug, clamp01(core * 1.15) * 0.94, halo * 0.6) };
}
const TARRED = lin('#120b06'), BROWN = lin('#2e1d0f'), GREASE = lin('#54401f'), OLD = lin('#6f5f3e'), GRIME = lin('#2f2516'), FLY = lin('#08080a'), SHEEN = lin('#1f3032');
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
function surface(x, z, s) {
  const [u, v] = uv(x, z), grain = noise(u * 150, v * 5), cloud = fbm(u * 8 + 3, v * 8, 3);
  let c = lerp3(GREASE, BROWN, s.core * 1.4 + 0.35 * cloud - 0.1); c = lerp3(c, TARRED, step(0.45, 0.95, s.core) * (0.55 + 0.5 * cloud)); c = c.map((n) => n * (0.7 + 0.5 * grain));
  if (s.t.on > 0.02) {
    let p = lerp3(OLD, GRIME, 0.25 + 0.9 * cloud * noise(s.t.along * 16, s.t.age) + 0.5 * step(0.72, 1, s.t.edge)); p = p.map((n) => n * (0.78 + 0.3 * noise(s.t.along * 90, s.t.age * 7)));
    c = lerp3(c, lerp3(p, BROWN, 0.72 * s.core), s.t.on * 0.95);      // (soaked through, where they were)
  }
  if (s.bug) c = lerp3(c, lerp3(FLY, SHEEN, step(0.7, 0.9, noise(u * 58, v * 58 + 9))), s.bug);
  return { c, wet: clamp01(0.06 + 0.3 * step(0.35, 0.9, s.core) * cloud + 0.3 * s.t.on * (1 - s.bug) * noise(s.t.along * 30, s.t.age + 4) + 0.3 * s.bug), a: s.a };
}
const lines = (from, to, n, pairs) => { const out = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); for (const p of pairs) out.push(p - 0.0015, p + 0.0015); return out.sort((a, b) => a - b); };
const XS = lines(-W / 2, W / 2, 12, RAILS.flat().map((v) => MID - v)), ZS = lines(-D / 2, D / 2, 7, RAIL_U.map((u) => LEAF_W / 2 - u));
const onRail = (u, v) => (u > RAIL_U[0] - 1e-4 && u < RAIL_U[1] + 1e-4 && RAILS.some(([a, b]) => v > a - 0.001 && v < b + 0.001) ? RAIL_OUT : 0);
const shape = (x, z) => ({ h: 0.004 + onRail(...uv(x, z)) });

// --- the living ---------------------------------------------------------------------------------------------------------
const FLIES = 290, TRI = 3;
// How thick they are on a spot: a heap with no shape to it.
const thick = (u, v) => 1 - step(0.45, 1.25, Math.hypot((u - 0.6) / 0.52, (v - 0.78) / 0.9) + 0.7 * (fbm(u * 4 + 1, v * 4 + 6, 3) - 0.5));
// The heap itself, under the ones that are drawn one by one: a flat piece whose shader draws layer on layer of them, each in its own
// little square, walking about in it. uCover: how many are there, 1 all.
function heap(f) {
  const geo = new THREE.PlaneGeometry(LEAF_W - 0.02, 1.9, 6, 12), at = geo.attributes.position, d = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) d[i] = thick(at.getX(i) * f + LEAF_W / 2, at.getY(i) + 0.98);
  geo.setAttribute('aThick', new THREE.BufferAttribute(d, 1));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10 }), u = { uCover: { value: 1 }, uTime: { value: 0 }, uTorch: { value: new THREE.Vector3() } };
  mat.userData.heap = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute float aThick;\nvarying float vThick;\nvarying vec2 vOn;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvThick = aThick; vOn = position.xy;')}`;
    sh.fragmentShader = `varying float vThick;\nvarying vec2 vOn;\nuniform float uCover, uTime;\nuniform vec3 uTorch;\nvec3 lampOn;
float h1( vec2 q ) { q = fract( q * vec2( 0.1031, 0.1130 ) ); q += dot( q, q.yx + 33.33 ); return fract( ( q.x + q.y ) * q.y * 7.31 ); }
${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec4 c = vec4( 0.0 );
    for ( int l = 0; l < 4; l ++ ) {
      float fl = float( l ), size = 40.0 - 3.0 * fl;
      float lean = 0.5 + 0.83 * fl;      // (each layer's squares lie at their own slant, or they show as rows)
      vec2 g = mat2( cos( lean ), sin( lean ), -sin( lean ), cos( lean ) ) * vOn * size + vec2( 77.3, 91.7 ) * ( fl + 1.0 ), id = floor( g ) + 60.0 * fl, p = fract( g ) - 0.5;
      float a = h1( id + 200.0 ), b = h1( id + 311.0 );
      if ( a > uCover * ( 0.15 + 1.6 * vThick ) * smoothstep( 0.02, 0.2, vThick ) ) continue;
      float t = uTime * ( 0.5 + b ) + b * 40.0, turn = 6.283 * b + 1.2 * sin( t * 0.6 ) + 0.25 * sin( t * 9.0 ) * step( 0.6, sin( t ) );
      p -= 0.17 * vec2( sin( t * 0.7 + a * 9.0 ), cos( t * 0.53 + b * 7.0 ) );
      vec2 q = mat2( cos( turn ), sin( turn ), -sin( turn ), cos( turn ) ) * p;
      float body = 1.0 - smoothstep( 0.8, 1.0, length( q / vec2( 0.31, 0.135 ) ) ), head = 1.0 - smoothstep( 0.8, 1.0, length( ( q - vec2( 0.31, 0.0 ) ) / vec2( 0.09, 0.11 ) ) );
      vec2 w = vec2( q.x + 0.17, abs( q.y ) - 0.12 );
      float wing = 1.0 - smoothstep( 0.8, 1.0, length( vec2( w.x + 0.45 * w.y, w.y - 0.3 * w.x ) / vec2( 0.27, 0.095 ) ) );
      vec3 shade = mix( vec3( 0.006, 0.006, 0.008 ), b > 0.8 ? vec3( 0.02, 0.05, 0.05 ) : vec3( 0.03, 0.028, 0.03 ), smoothstep( 0.1, -0.02, abs( q.y - 0.03 ) ) );
      shade = mix( shade, vec3( 0.045, 0.043, 0.045 ), wing * ( 0.4 + 0.35 * step( 0.5, fract( q.x * 14.0 ) ) ) * ( 1.0 - 0.75 * body ) );
      shade = mix( shade, vec3( 0.05, 0.010, 0.008 ), head * step( 0.04, abs( q.y ) ) );
      float on = max( body, max( head, wing * 0.75 ) );
      c.rgb = mix( c.rgb, shade * ( 0.55 + 0.15 * fl ), on ); c.a = max( c.a, on );
    }
    float under = clamp( uCover * 1.4 - 0.4, 0.0, 1.0 ) * smoothstep( 0.2, 0.6, vThick ) * 0.97;      // (between them, more of them)
    c.rgb = mix( vec3( 0.004 ), c.rgb, c.a ); c.a = max( c.a, under );
    if ( c.a < 0.02 ) discard;
    diffuseColor = c;
    vec2 far = vOn - uTorch.xy;
    lampOn = c.rgb * vec3( 1.0, 0.9, 0.72 ) * ( 0.15 + 1.5 * uTorch.z * exp( -dot( far, far ) * 2.6 ) );
  }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lampOn;')}`;
  };
  mat.customProgramCacheKey = () => 'clue-flies';
  return { geo, mat, u };
}
function swarm(f) {
  const n = FLIES * TRI * 3, p = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), g = new THREE.BufferGeometry(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { c.set(i % 9 < 3 ? (((i / 9) | 0) % 5 ? '#0b0b0d' : '#16292b') : '#4d4a48').toArray(col, i * 3); nor[i * 3 + 1] = 0.35; nor[i * 3 + 2] = f * 0.94; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  // Where each sits: where there is most for it.
  const bugs = []; let k = 0;
  while (bugs.length < FLIES && k < 9000) { const u = 0.04 + 1.12 * rnd(k, 51), v = 0.05 + 1.72 * rnd(k, 52); if (thick(u, v) > 0.2 + 0.7 * rnd(k, 53) || rnd(k, 54) > 0.985) bugs.push({ u, v }); k++; }
  bugs.forEach((b, i) => Object.assign(b, { a: rnd(i, 61) * TAU, ph: rnd(i, 62) * TAU, size: 0.015 + 0.008 * rnd(i, 63), rise: 0.26 * rnd(i, 64) ** 2, w: (rnd(i, 65) > 0.5 ? 1 : -1) * (3.5 + 3.5 * rnd(i, 66)), r: 0.18 + 0.5 * rnd(i, 67), h: 0.35 + 1.5 * rnd(i, 68), out: 0.3 + 0.75 * rnd(i, 69), go: 1.15 + 1.35 * rnd(i, 70), off: (rnd(i, 71) - 0.5) * 2, wander: rnd(i, 72) < 0.09 }));
  // t: the clock; s: seconds since they were disturbed (below 0: not yet). They go up off it, round and round, and
  // away into the dark of the room, smaller and smaller. `idle`: nobody is here; a few get up by themselves.
  const at = [0, 0, 0, 1];
  function where(b, t, s, i) {
    const run = Math.sin(t * 0.7 + b.ph * 3) > 0.55 ? Math.sin(t * 5 + b.ph) : 0, u0 = b.u + 0.012 * Math.sin(t * 0.31 + b.ph) + 0.004 * run, v0 = b.v + 0.012 * Math.cos(t * 0.27 + b.ph * 2), z0 = FACE + 0.012 + onRail(u0, v0);
    const q = s - b.rise;
    at[3] = 1;
    if (q <= 0) { at[0] = u0; at[1] = v0; at[2] = z0; return 0; }
    const a = b.ph + b.w * q, up = step(0, 0.4, q), x = LEAF_W / 2 + Math.cos(a) * b.r * 1.1 + 0.08 * Math.sin(q * 17 + i), y = b.h + 0.16 * Math.sin(a * 1.7 + i) + 0.05 * Math.sin(q * 23 + i * 2), z = FACE + 0.1 + b.out * (0.65 + 0.35 * Math.sin(a)) + 0.05 * Math.cos(q * 19 + i);
    at[0] = mix(u0, x, up); at[1] = mix(v0, y, up); at[2] = mix(z0, z, up);
    const d = step(b.go, b.go + 1.15, q);        // off, each its own way, out into the room
    at[0] += b.off * 1.5 * d; at[1] += (0.2 + 0.9 * rnd(i, 73)) * d; at[2] += (0.5 + 1.6 * rnd(i, 76)) * d; at[3] = 1 - d;
    return q > b.go + 1.15 ? -1 : 1;
  }
  const put = (o, x, y, z) => { p[o] = x; p[o + 1] = y; p[o + 2] = z * f; };
  return { g, set(t, s, idle, many = 1) {
    bugs.forEach((b, i) => {
      const o = i * TRI * 9; let fly;
      if (rnd(i, 75) > many) { p.fill(0, o, o + TRI * 9); return; }
      if (idle) {      // (a round trip, now and then, each in its turn)
        const T = 9 + 4 * rnd(i, 74), q = (t + b.ph * 3) % T; fly = 0; where(b, t, -1, i);
        if (b.wander && q < 2.4) { const k = Math.sin(Math.PI * q / 2.4), a = b.ph + q * 5; at[0] += k * 0.22 * Math.cos(a); at[1] += k * 0.18 * Math.sin(a * 1.3); at[2] += k * (0.16 + 0.12 * Math.sin(a)); fly = k > 0.06 ? 1 : 0; }
      } else fly = where(b, t, s, i);
      if (fly < 0) { p.fill(0, o, o + TRI * 9); return; }
      const [x, y, z] = at, S = b.size * at[3], head = b.a + 0.8 * Math.sin(t * 0.5 + b.ph) + (fly ? t * b.w : 0), hx = Math.cos(head), hy = Math.sin(head), sx = -hy, sy = hx, beat = fly === 1 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 47 + i)) : 0.12;
      put(o, x + hx * S * 0.75, y + hy * S * 0.75, z); put(o + 3, x - hx * S * 0.6 + sx * S * 0.42, y - hy * S * 0.6 + sy * S * 0.42, z); put(o + 6, x - hx * S * 0.6 - sx * S * 0.42, y - hy * S * 0.6 - sy * S * 0.42, z);
      for (const e of [1, -1]) { const w = o + (e > 0 ? 9 : 18), wide = fly === 1 ? 1.15 : 0.62; put(w, x + hx * S * 0.2, y + hy * S * 0.2, z + 0.002); put(w + 3, x - hx * S * 1.05 + e * sx * S * wide, y - hy * S * 1.05 + e * sy * S * wide, z + S * beat); put(w + 6, x - hx * S * 0.9 + e * sx * S * 0.12, y - hy * S * 0.9 + e * sy * S * 0.12, z + S * beat * 0.4); }
    });
    g.attributes.position.needsUpdate = true;
  } };
}
// The dead at its foot, and what hangs or bridges of the tape.
function litter(c) {
  const pos = [], col = [], tint = new THREE.Color();
  const tri = (a, b, d, hex) => { tint.set(hex); for (const q of [a, b, d]) { pos.push(...q); col.push(tint.r, tint.g, tint.b); } };
  for (let i = 0; i < 95; i++) {
    const x = (rnd(i, 81) + rnd(i, 82) - 1) * 0.62, z = 0.2 + 0.75 * rnd(i, 83) ** 2.4, y = 0.058 + 0.02 * rnd(i, 84) * (1 - z), a = rnd(i, 85) * TAU, S = 0.017 + 0.009 * rnd(i, 86), C = Math.cos(a) * S, T = Math.sin(a) * S;
    tri([x + C, y, z + T], [x - C * 0.7 - T * 0.5, y + 0.004, z - T * 0.7 + C * 0.5], [x - C * 0.7 + T * 0.5, y + 0.009, z - T * 0.7 - C * 0.5], i % 6 ? '#0e0d0f' : '#4a4642');
  }
  const strip = (pts, w, hex) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], q = (o, e) => [o[0], o[1] + e * w, o[2]]; tri(q(a, -1), q(b, -1), q(b, 1), hex); tri(q(a, -1), q(b, 1), q(a, 1), hex); } };
  // A rag rolled up and pushed in: rings along it, no two alike.
  const rag = (x0, x1, y, z, R, n, at, hexes) => {
    const N = 6, ring = (i) => Array.from({ length: N }, (_, j) => { const a = j / N * TAU + i * 0.22, w = R * (0.86 + 0.2 * rnd(j, at) + 0.16 * Math.sin(i * 1.9 + j)) * (i === 0 || i === n ? 0.55 : 1); return [mix(x0, x1, i / n), y + 0.8 * w * Math.sin(a) + 0.008 * Math.sin(i * 1.3 + at), z + 1.1 * w * Math.cos(a) + 0.016 * Math.sin(i * 0.9 + at)]; });
    for (let i = 0; i < n; i++) { const A = ring(i), B = ring(i + 1); for (let j = 0; j < N; j++) { const q = (j + 1) % N, hex = hexes[(j + (i % 4 === 3 ? 1 : 0)) % hexes.length]; tri(A[j], B[q], A[q], hex); tri(A[j], B[j], B[q], hex); } }
  };
  // The roll of tape, nearly used up, on its side; the end of it still stuck to the floor.
  const roll = (x, y, z) => {
    const N = 10, at = (i, r, up) => { const a = i / N * TAU; return [x + Math.cos(a) * r, y + up, z + Math.sin(a) * r]; };
    for (let i = 0; i < N; i++) { const h = 0.052, a = 0.062, b = 0.048, Q = (p, q, r, s, hex) => { tri(p, q, r, hex); tri(p, r, s, hex); }; Q(at(i, a, 0), at(i, a, h), at(i + 1, a, h), at(i + 1, a, 0), '#8a7850'); Q(at(i, b, 0), at(i + 1, b, 0), at(i + 1, b, h), at(i, b, h), '#a08d6b'); Q(at(i, a, h), at(i, b, h), at(i + 1, b, h), at(i + 1, a, h), i % 3 ? '#b09a70' : '#8d7a55'); }
    const T = [[x + 0.02, z + 0.062], [x + 0.1, z + 0.075], [x + 0.17, z + 0.05], [x + 0.21, z + 0.07]]; for (let i = 1; i < T.length; i++) { const [a, b] = [T[i - 1], T[i]], h = (k) => y + [0.05, 0.03, 0.012, 0.004][k]; tri([a[0], h(i - 1), a[1]], [b[0], h(i), b[1]], [b[0], h(i) - 0.002, b[1] - 0.05], '#7a6843'); tri([a[0], h(i - 1), a[1]], [b[0], h(i) - 0.002, b[1] - 0.05], [a[0], h(i - 1) - 0.002, a[1] - 0.05], '#6d5d3b'); }
  };
  return { pos, col, strip, rag, roll, geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; } };
}

const ROLL = [-0.27, 0.055, 0.52];               // where the roll lies: [right of the middle of it, up, out from the wall]

export const sealedFlies = {
  on: 'door',
  paint(g, r) {      // what ran out under it, long dry
    for (const [x, y, q, a] of [[128, 6, 34, 0.75], [118, 14, 24, 0.5], [142, 12, 26, 0.5], [128, 8, 58, 0.35]]) { const s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, `rgba(20,13,7,${a})`); s.addColorStop(0.7, `rgba(26,17,9,${a * 0.75})`); s.addColorStop(1, 'rgba(26,17,9,0)'); g.fillStyle = s; g.fillRect(60, 0, 140, 80); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(8,7,8,${0.5 + r() * 0.4})`; g.fillRect(100 + (r() + r()) * 28, 5 + r() ** 2 * 42, 0.8, 0.6); }
  },
  prop(k, P, c) {
    const f = c.face, baked = k.bake('sealedFlies', () => bakeRelief({ w: W, d: D, sample: sculpt, surface }));
    const mat = k.ground(reliefMaterial(baked, { shine: 0.4, lift: 0.34, mirror: f < 0 }));
    const panel = k.add(c.leaf, reliefGeometry(baked, { xs: XS, zs: ZS, sample: shape, alpha: (x, z) => sculpt(x, z).a + 1, mirror: f < 0 }), mat, LEAF_W / 2, MID, f * FACE);
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, f), new THREE.Vector3(-f, 0, 0)));
    panel.castShadow = false; panel.receiveShadow = true; panel.renderOrder = 3;
    // (`transparent`, though it isn't: so that it is drawn after the stain on the floor, which would cover it.)
    const paper = k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, emissive: '#2a221a', emissiveIntensity: 0.3 }));
    const floor = litter(c); floor.roll(...ROLL); k.lay(P, floor.geo(), paper);
    // Shut: the tape runs on over the frame. Forced since: it has torn there, and its ends hang off the leaf.
    const shut = c.edge === 'lockedDoor';
    const T = litter(c); T.pos.length = T.col.length = 0;
    for (const [i, v] of [1.80, 0.98, 0.30].entries()) for (const side of [-1, 1]) {
      const y = side < 0 ? v : v + [-0.03, 0.05, -0.03][i], e = side < 0 ? 0 : LEAF_W, hex = ['#5f5236', '#54482f', '#463c27'][i];
      if (shut) T.strip([[e - side * 0.19, y, f * (FACE + 0.007)], [e - side * 0.165, y, f * 0.187], [e + side * (0.03 + 0.06 * rnd(i, 90 + side)), y + 0.004, f * 0.189]], HALF, hex);
      else if (side > 0) T.strip([[e - 0.03, y, f * (FACE + 0.008)], [e + 0.02, y - 0.012, f * (FACE + 0.03)], [e + 0.045, y - 0.06 - 0.03 * i, f * (FACE + 0.055)], [e + 0.03, y - 0.13 - 0.04 * i, f * (FACE + 0.05)]], HALF * 0.9, hex);
    }
    T.rag(0.02, 0.68, 0.115, f * (FACE + 0.095), 0.062, 8, 31, ['#4d4130', '#3b3123', '#574a36']); T.rag(0.56, 1.18, 0.12, f * (FACE + 0.1), 0.055, 7, 47, ['#3a3f3c', '#2b302e', '#474b45']);
    { const o = k.add(c.leaf, T.geo(), paper); o.castShadow = false; o.renderOrder = 3.2; }
    const flies = swarm(f), black = k.add(c.leaf, flies.g, k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    black.castShadow = false; black.renderOrder = 4;
    const crust = heap(f), pile = k.add(c.leaf, crust.geo, k.ground(crust.mat), LEAF_W / 2, 0.98, f * (FACE + RAIL_OUT + 0.006), 0, f < 0 ? Math.PI : 0, 0);
    pile.castShadow = false; pile.renderOrder = 3.5;
    const u = mat.userData.beat;
    // (For whoever finds it: where the light goes, [across the leaf's face, up]: `on` where they are thickest, `hands`.)
    const show = c.show = { beat: null, frame: 'leaf', hand: [0, 1.3], on: [0, 0.95], hands: [f * (0.27 - LEAF_W / 2), 1.5], roll: ROLL, reach: LEAF_W / 2, out: FACE, side: f, zoom: 0, close: { at: [-0.1, 0.5, 0.2], from: [-0.95, 1.75, 2.15] },
      light(x, y, a) { u.uTorch.value.set(MID - y, -f * x, a); u.uLamp.value.set(0.35, 0.5, 0.8); crust.u.uTorch.value.set(f * x, y - 0.98, a); } };
    let gone = null;      // when they were last driven off it, on the board's clock
    return (t) => {
      const own = show.beat === null;
      if (own) { u.uTorch.value.z = 0; crust.u.uTorch.value.z = 0; }
      // (They come back to it, a few at a time.)
      if (!own) gone = show.beat > 0 ? t : gone;
      const back = own && gone !== null ? 0.15 + 0.85 * step(0, 14, t - gone) : 1;
      crust.u.uTime.value = t % 600; crust.u.uCover.value = own ? back : 1 - step(0.02, 0.5, show.beat);
      flies.set(t, own ? -1 : show.beat > 0 ? show.beat : -1, own, back);
    };
  },
};
