// BU Scorched Room (the designer's clue, 2027-01-01). Two walls of a room, where they meet: black burns run along them, on and off, level
// with the floor, and go on round the corner. Round the burns the paper is browned, and sooted above them; at their edges it has let go and
// curled away. In one place a hole is burned right through: broken lath, and behind it old wires, brown cloth on white porcelain.
// Beat: a thread of fire creeps along the edges of the burns, from the corner out, and dies.
//
// True of every holder: something hot went along the walls, or ran inside them. The burns have no shape of their own, and the wires are
// only what is in the walls of any old house. The paper is the room's own (wallGlsl.js): plaster, paint and panelling peel the same way.
// Along: u, metres from the corner along the wall it stands against; below 0, along the other wall, out from the corner.
import * as THREE from 'three';
import { WALL_GLSL } from '../wallGlsl.js';
import { clamp01, step, fbm, noise } from './relief.js';

const WALL = 0.18, SIDE = 3.32, EVERY = 14, U0 = -3.5, U1 = 6.6, TOP = 2.56;
const HOLE = [2.76, 1.25];                       // its middle
// The burns: from u, to u, how high, half as thick.
const BURNS = [[-1.9, 1.3, 1.2, 0.085], [-3.1, -2.35, 1.14, 0.05], [1.62, 3.95, 1.17, 0.11], [4.2, 4.55, 1.22, 0.04], [4.95, 6.2, 1.12, 0.075],
  [-0.7, 0.9, 2.06, 0.05], [3.3, 5.3, 1.99, 0.06], [0.45, 1.05, 0.5, 0.04], [3.55, 5.6, 0.42, 0.055], [-2.6, -1.5, 0.46, 0.05]];
// Where the paper has come away: [the middle of it along the wall, the height it still hangs by, up or down from there, width, length, how
// far it has rolled (radians), more at one side]. The first is the one over the hole.
const STRIPS = [[2.76, 0.74, 1, 0.84, 0.92, 4.3, 0.25], [0.72, 1.92, -1, 0.62, 0.66, 3.7, 0.4], [1.72, 2.5, -1, 0.56, 1.1, 3.2, -0.45], [3.62, 0.72, 1, 0.3, 0.4, 3.6, -0.6], [3.78, 1.74, -1, 0.34, 0.42, 2.7, 0.7],
  [5.35, 1.78, -1, 0.72, 0.58, 3.9, -0.3], [5.0, 0.14, 1, 0.42, 0.3, 2.9, 0.5], [4.45, 2.52, -1, 0.44, 0.46, 2.4, 0.6], [0.28, 2.5, -1, 0.4, 0.4, 3.1, -0.5],
  [-0.72, 1.78, -1, 0.66, 0.5, 3.6, -0.4], [-1.5, 0.76, 1, 0.4, 0.36, 3.1, 0.6], [-2.6, 1.72, -1, 0.46, 0.54, 3.2, 0.5], [-1.6, 2.5, -1, 0.5, 0.95, 3.3, 0.4]];

// The fire's picture of the two walls, coarse (the shader roughens it): how far inside a burn, how browned, how far inside bare plaster.
function bakeField() {
  const w = 512, h = 144, data = new Uint8Array(w * h * 4), map = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  const put = (x) => 255 * clamp01(x);
  function* paint() {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const u = U0 + (i + 0.5) / w * (U1 - U0), y = (j + 0.5) / h * TOP, o = (j * w + i) * 4; let d = -9, hot = 0, bare = -9;
        for (const [a, b, at, r] of BURNS) {
          const wob = at + 0.05 * (fbm(u * 1.3 + at * 9, 3, 2) - 0.5), du = Math.max(a - u, 0, u - b), dy = y - wob, thick = r * (0.55 + 0.9 * fbm(u * 2.3 + at * 5, at * 7, 2));
          // (It licked up the wall: black tongues, here and there, each from a wide foot to nothing.)
          const lick = dy > 0 ? 0.5 * step(0.42, 0.8, fbm(u * 3.4 + at * 13, 7, 2)) ** 1.4 * clamp01((Math.min(u - a, b - u) + 0.05) / 0.25) : 0, near = thick - Math.hypot(du, lick ? dy * thick / (thick + lick) : dy); d = Math.max(d, near);
          // Heat goes up the wall: brown a hand's breadth under a burn, and an arm's length over it.
          const up = dy > 0 ? 0.3 + 0.5 * fbm(u * 1.7, at * 3, 2) : 0.17, far = Math.hypot(du / 0.4, Math.max(0, Math.abs(dy) - thick * 0.6) / up); hot = 1 - (1 - hot) * (1 - 0.9 * Math.exp(-1.9 * far));
        }
        const hole = 0.27 - Math.hypot((u - HOLE[0]) / 1.35, y - HOLE[1]); d = Math.max(d, hole + 0.06);
        for (const q of STRIPS) bare = Math.max(bare, inside(q, u, y));
        data[o] = put(d + 0.5); data[o + 1] = put(hot); data[o + 2] = put(bare + 0.5); data[o + 3] = 255;
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}
// How far inside the strip's own piece of wall (its foot, where it still hangs, is no edge).
const inside = ([u, y, way, w, len], U, Y) => Math.min(w / 2 - Math.abs(U - u), len - (Y - y) * way, (Y - y) * way + 0.02);

// --- the shader they share: where the fire went, on the wall and on what has come off it -----------------------------------------
const BURNT = `
uniform sampler2D uField; uniform vec3 uSpot; uniform vec2 uRun; uniform float uHeat;
float s1( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float s2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( s1( i ), s1( i + vec2( 1, 0 ) ), f.x ), mix( s1( i + vec2( 0, 1 ) ), s1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
vec3 field( vec2 q ) { return texture2D( uField, vec2( ( q.x - ${U0.toFixed(2)} ) / ${(U1 - U0).toFixed(2)}, q.y / ${TOP.toFixed(2)} ) ).rgb; }
float torn( vec2 q ) { return ( s2( q * 11.0 + 3.0 ) - 0.5 ) * 0.09 + ( s2( q * 41.0 ) - 0.5 ) * 0.03; }
float rough( vec2 q ) { return ( s2( q * vec2( 5.0, 8.0 ) ) - 0.5 ) * 0.13 + ( s2( q * 21.0 ) - 0.5 ) * 0.07 + ( s2( q * 67.0 ) - 0.5 ) * 0.025; }
vec3 ember;
// Over whatever colour is there (rgb, and how much of it is ours): browned, then black.
void scorch( vec2 q, vec3 f, inout vec3 c, inout float a ) {
  q += 0.05 * vec2( s2( q * 3.0 ), s2( q * 3.0 + 20.0 ) ); float r = rough( q ), d = f.r - 0.5 + r, soot = s2( q * vec2( 8.0, 1.6 ) + 9.0 ), hot = f.g * ( 0.6 + 0.75 * soot ) + r * 0.9;
  vec3 tan_ = mix( vec3( 0.3, 0.16, 0.052 ), vec3( 0.03, 0.015, 0.008 ), smoothstep( 0.42, 1.0, hot ) );
  float b = smoothstep( 0.03, 0.75, hot ) * 0.9;
  // Blisters in it, where it was hot and didn't burn.
  float bub = s2( q * 31.0 ), blister = smoothstep( 0.66, 0.76, bub ) * smoothstep( 0.35, 0.6, hot );
  tan_ *= 1.0 - 0.16 * smoothstep( 0.05, 0.0, abs( bub - 0.69 ) ) * step( 0.35, hot ) + 0.35 * blister;
  c = mix( c, tan_, b / max( b + a * ( 1.0 - b ), 1e-4 ) ); a = b + a * ( 1.0 - b );
  float black = smoothstep( -0.012, 0.012, d ), crack = smoothstep( 0.0, 0.13, abs( s2( q * 27.0 + s2( q * 9.0 ) ) - 0.5 ) ), grey = smoothstep( 0.55, 0.8, s2( q * 13.0 + 40.0 ) ) * smoothstep( 0.02, 0.08, d );
  vec3 coal = mix( vec3( 0.0025 ), mix( vec3( 0.013, 0.0105, 0.0095 ), vec3( 0.05, 0.046, 0.043 ), grey * s2( q * 90.0 ) ), crack );
  c = mix( c, coal, black / max( black + a * ( 1.0 - black ), 1e-4 ) ); a = black + a * ( 1.0 - black );
  float live = smoothstep( 0.62, 0.86, s2( q * 9.0 ) ), rim = smoothstep( 0.017, 0.0, abs( d - 0.006 ) ), run = exp( - pow( ( abs( q.x ) - uRun.x ) * 1.7, 2.0 ) ) * uRun.y;
  ember = vec3( 1.0, 0.21, 0.03 ) * rim * ( live * 0.16 * uHeat + smoothstep( 0.3, 0.6, s2( q * 17.0 ) ) * 0.42 * run );
}
float lamp( vec2 q ) { vec2 o = q - uSpot.xy; return uSpot.z * exp( - dot( o, o ) * 3.2 ); }`;

// The walls themselves: what is left of their finish shows through wherever this has nothing to say.
function wallMaterial(u) {
  const mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute vec2 aFlat;\nvarying vec2 vFlat;\nvarying vec3 vEye;\n${sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vFlat = aFlat;
  vEye = ( vec4( ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz, 0.0 ) * modelMatrix ).xyz;`)}`;
    sh.fragmentShader = `varying vec2 vFlat;\nvarying vec3 vEye;\nuniform float uWay;\n${BURNT}
vec3 inHole;
// Into the hole, ${'`'}run${'`'} along and up for each metre in: lath, a timber, the wires, and the back of the next room's lath.
vec3 cavity( vec2 q, vec2 run, float in_ ) {
  vec2 p = q + run * 0.012;
  if ( in_ < 0.006 + 0.022 * s2( q * 26.0 ) ) return mix( vec3( 0.008 ), vec3( 0.13, 0.11, 0.085 ), smoothstep( 0.35, 0.8, s2( p * 19.0 ) ) ) * ( 0.4 + 0.7 * s2( p * 80.0 ) );                 // the broken edge of the plaster
  p = q + run * 0.03; float row = floor( p.y / 0.05 ), f = fract( p.y / 0.05 ), grain = s2( vec2( p.x * 9.0, p.y * 190.0 ) );
  vec2 o = ( p - vec2( ${HOLE[0].toFixed(2)}, ${HOLE[1].toFixed(2)} ) ) / vec2( 1.35, 1.0 ); float end = 0.11 + 0.11 * s1( vec2( row, o.x > 0.0 ? 3.0 : 8.0 ) ) + 0.012 * s2( vec2( p.y * 210.0, row ) );
  if ( f > 0.16 && abs( o.x ) > end ) return mix( vec3( 0.004 ), vec3( 0.062, 0.038, 0.022 ) * ( 0.4 + 0.9 * grain ), smoothstep( 0.0, 0.11, abs( o.x ) - end ) ) * ( 0.65 + 0.5 * f );
  float shade = 1.0;
  // The wires, brown cloth on them, each through a white tube in the timber; one of them burned bare.
  for ( int i = 0; i < 2; i ++ ) {
    float k = float( i ); p = q + run * 0.062;
    float y = ${(HOLE[1] + 0.07).toFixed(3)} - 0.135 * k + 0.008 * sin( p.x * 7.0 + k * 2.0 ), e = ( p.y - y ) / 0.0095, tube = abs( p.x - ${(HOLE[0] + 0.1).toFixed(3)} ), t = ( p.y - y ) / 0.0175;
    if ( tube < 0.075 && abs( t ) < 1.0 ) return vec3( 0.3, 0.28, 0.235 ) * ( 0.25 + 0.75 * sqrt( 1.0 - t * t ) ) * ( 0.6 + 0.5 * s2( p * 60.0 ) ) * ( tube > 0.066 ? 0.5 : 1.0 );
    if ( abs( e ) < 1.0 ) {
      float weave = 0.72 + 0.28 * sin( p.x * 900.0 + e * 2.4 ), bare = smoothstep( 0.03, 0.02, abs( p.x - ${(HOLE[0] - 0.05).toFixed(3)} ) + 0.008 * s2( p * 120.0 ) ) * k, fray = smoothstep( 0.055, 0.03, abs( p.x - ${(HOLE[0] - 0.05).toFixed(3)} ) ) * k;
      vec3 cloth = mix( vec3( 0.15, 0.082, 0.038 ) * weave, vec3( 0.006 ), fray );
      return mix( cloth, vec3( 0.3, 0.115, 0.04 ), bare * step( abs( e ), 0.55 ) ) * ( 0.3 + 0.8 * sqrt( 1.0 - e * e ) );
    }
    // A porcelain knob the wire is held by, on the lath behind.
    vec2 n = ( p - vec2( ${(HOLE[0] - 0.155).toFixed(3)}, y - 0.004 ) ) / 0.024; float r = length( n );
    if ( r < 1.0 ) return vec3( 0.28, 0.26, 0.22 ) * ( 0.3 + 0.8 * sqrt( 1.0 - r * r ) ) * ( r < 0.24 ? 0.25 : 1.0 );
    shade *= 1.0 - 0.5 * smoothstep( 2.6, 0.6, abs( e + 1.6 ) );
  }
  p = q + run * 0.07; float stud = abs( p.x - ${(HOLE[0] + 0.1).toFixed(3)} );
  if ( stud < 0.045 ) return vec3( 0.05, 0.03, 0.017 ) * ( 0.45 + 0.8 * s2( vec2( p.x * 170.0, p.y * 7.0 ) ) ) * shade;
  p = q + run * 0.15; f = fract( p.y / 0.052 + 0.3 );
  return vec3( 0.034, 0.021, 0.0125 ) * ( 0.4 + 0.7 * s2( vec2( p.x * 6.0, p.y * 150.0 ) ) ) * step( 0.17, f ) * shade * smoothstep( 0.0, 0.09, stud - 0.045 + 0.03 );
}
${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 q = vFlat; vec3 f = field( q ), c = vec3( 0.0 ); float a = 0.0, off = f.b - 0.5 + torn( q );
    // Bare plaster, where the paper has come away: the torn edge of it pale, and shaded.
    float bare = smoothstep( -0.002, 0.002, off ); c = vec3( 0.27, 0.225, 0.165 ) * ( 0.62 + 0.5 * s2( q * 7.0 ) ) * ( 0.85 + 0.3 * s2( q * 60.0 ) ); a = bare;
    c *= 1.0 - 0.55 * smoothstep( 0.022, 0.002, off ); c = mix( c, vec3( 0.5, 0.45, 0.36 ), step( off, 0.0045 ) * 0.7 );
    scorch( q, f, c, a );
    inHole = vec3( 0.0 );
    vec2 h = ( q - vec2( ${HOLE[0].toFixed(2)}, ${HOLE[1].toFixed(2)} ) ) / vec2( 1.35, 1.0 ); float in_ = 0.235 + 0.15 * ( s2( q * 7.0 + 5.0 ) - 0.5 ) + 0.07 * ( s2( q * 30.0 ) - 0.5 ) - length( h );
    if ( in_ > 0.0 ) {
      vec3 e = normalize( vEye ); vec2 run = clamp( vec2( - uWay * e.x, e.y ) / max( - e.z, 0.12 ), -3.0, 3.0 );
      c = cavity( q, run, in_ ); a = 1.0; ember *= 0.0; inHole = c * ( 0.28 + 0.5 * lamp( q + run * 0.05 ) ); c *= 0.3;
    }
    diffuseColor = vec4( c, a );
  }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * ( 0.06 + 0.6 * lamp( vFlat ) ) + inHole + ember;')}`;
  };
  mat.customProgramCacheKey = () => 'clue-scorched-wall';
  return mat;
}

// The paper that has come off: the pattern it had on the wall, and what the fire did to it there; its back brown.
function paperMaterial(u) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24 });      // (over the wall's own picture, where it lies flat)
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute vec2 aFlat;\nattribute vec3 aRest, aIn;\nvarying vec2 vFlat;\nvarying vec3 vRest, vIn;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = aFlat; vIn = aIn; vRest = ( modelMatrix * vec4( aRest, 1.0 ) ).xyz;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize( objectNormal * vec3( 1.0, 0.3, 1.0 ) );')}`;
    sh.fragmentShader = `varying vec2 vFlat;\nvarying vec3 vRest, vIn;\nuniform vec3 uPaper;\nuniform float uFinish;\n${WALL_GLSL}\n${BURNT}
${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 q = vFlat; vec3 f = field( q ), c = uPaper * wallTint( vRest, uFinish );
    float a = 1.0, edge = min( vIn.x, vIn.y ) + torn( q ), tip = vIn.y + rough( q * 1.3 ) * 0.7;
    if ( edge < 0.0 || vIn.y + torn( q * 2.0 ) * 1.3 < 0.0 ) discard;
    f.r = max( f.r, 0.5 + 0.045 - tip ); f.g = max( f.g, max( 1.0 - tip * 3.2, 0.62 * smoothstep( 0.0, 0.2, vIn.z + rough( q ) * 0.5 ) ) );       // (its loose end was in the fire)
    if ( ! gl_FrontFacing ) c = vec3( 0.2, 0.13, 0.072 ) * ( 0.75 + 0.4 * s2( q * 24.0 ) );
    scorch( q, f, c, a );
    if ( ! gl_FrontFacing ) ember *= 0.4;
    diffuseColor.rgb = c;
  }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * ( 0.02 + 0.3 * lamp( vFlat ) ) + ember;')}`;
  };
  mat.customProgramCacheKey = () => 'clue-scorched-paper';
  return mat;
}

// --- shapes ---------------------------------------------------------------------------------------------------------------------
// Where u, y, and z out from the wall are, for a corner that way.
const spotOf = (s) => (u, y, z) => (u >= 0 ? [s * (SIDE - u), y, WALL + z] : [s * (SIDE - z), y, WALL - u]);
function walls(s, side) {
  const at = spotOf(s), pos = [], flat = [], nor = [], idx = [];
  const piece = (a, b, n) => { const o = pos.length / 3; for (const [u, y] of [[a, 0], [b, 0], [b, TOP], [a, TOP]]) { pos.push(...at(u, y, 0.004)); flat.push(u, y); nor.push(...n); } idx.push(...(s > 0 ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); };
  piece(0, U1, [0, 0, 1]); if (side) piece(U0, -1e-4, [-s, 0, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aFlat', new THREE.Float32BufferAttribute(flat, 2)); g.setIndex(idx);
  return g;
}
// The strips, as they have rolled; `roll(i, amount)` (0 flat on the wall, 1 as it ends) moves one.
function strips(s, side) {
  const at = spotOf(s), list = STRIPS.filter(([u]) => side || u > 0), g = new THREE.BufferGeometry(), pos = [], flat = [], rest = [], ins = [], idx = [], start = [];
  const size = (i) => (i ? [4, 9] : [10, 16]);
  list.forEach(([u, y, way, w, len], n) => {
    const [I, J] = size(n), o = pos.length / 3; start.push(o);
    for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) {
      const U = u + (i / I - 0.5) * (w + 0.08), d = (j / J) * (len + 0.05), Y = y + way * d;
      pos.push(0, 0, 0); flat.push(U, Y); rest.push(...at(U, Y, 0)); ins.push(w / 2 - Math.abs(U - u), len - d, d);
      if (i < I && j < J) { const a = o + j * (I + 1) + i, b = a + 1, c = a + I + 1, e = c + 1; idx.push(...((way > 0) === (s > 0) ? [a, c, b, b, c, e] : [a, b, c, b, e, c])); }
    }
  });
  // (`aIn`: how far from its sides, its loose end, and where it still hangs. Across it, |x| is no straight line: a middle column keeps it true.)
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aFlat', new THREE.Float32BufferAttribute(flat, 2)); g.setAttribute('aRest', new THREE.Float32BufferAttribute(rest, 3)); g.setAttribute('aIn', new THREE.Float32BufferAttribute(ins, 3)); g.setIndex(idx);
  const P = g.attributes.position, was = [];
  const roll = (n, amount) => {
    if (was[n] === amount || !list[n]) return false;
    was[n] = amount;
    const [u, y, way, w, len, turn, skew] = list[n], [I, J] = size(n), ds = (len + 0.05) / J;
    for (let i = 0; i <= I; i++) {
      const c = i / I - 0.5, U = u + c * (w + 0.08); let along = 0, out = 0.01;
      for (let j = 0; j <= J; j++) {
        const v = j / J, lag = clamp01(amount * 1.5 - 0.5 * (1 - v)), A = turn * lag * (1 + skew * c) * v ** 1.15 + 0.12 * amount * Math.sin(v * 5 + c * 4 + n) * v;
        P.setXYZ(start[n] + j * (I + 1) + i, ...at(U + 0.05 * amount * skew * v * v, y + way * along, Math.max(0.01, out)));
        along += Math.cos(A) * ds; out += Math.sin(A) * ds;
      }
    }
    return true;
  };
  list.forEach((_, n) => roll(n, 1));
  const done = () => { P.needsUpdate = true; g.computeVertexNormals(); };
  done();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 1.5), 5);
  return { g, move(n, a) { if (roll(n, a)) done(); } };
}

export const scorchedRoom = {
  on: 'wall', lean: 'wall',
  // (Nothing stands along a wall that burned.)
  clears: (c) => (c.edge ? [...[0.5, 1.3, 2.1, 2.9, 3.7, 4.5, 5.3, 6.1].map((u) => [(c.corner || 1) * (SIDE - u), 0.55, 0.8]), ...(c.side === 'wall' ? [1.5, 2.4, 3.3].map((z) => [c.corner * (SIDE - 0.4), z, 0.75]) : [])] : []),
  paint(g, r) {   // soot down the foot of the wall, and flakes of it
    const s = g.createLinearGradient(0, 0, 0, 46); s.addColorStop(0, 'rgba(9,7,6,0.62)'); s.addColorStop(1, 'rgba(9,7,6,0)'); g.fillStyle = s; g.fillRect(0, 0, 256, 46);
    for (let i = 0; i < 190; i++) { const v = r(), w = 0.5 + r() ** 3 * 3.2; g.fillStyle = v > 0.8 ? `rgba(120,112,104,${0.3 + r() * 0.4})` : `rgba(${14 + v * 26},${10 + v * 15},${8 + v * 8},${0.5 + r() * 0.45})`; g.fillRect(8 + r() * 240, 3 + r() ** 2.2 * 62, w, w * (0.4 + r() * 0.8)); }
  },
  prop(k, P, c) {
    if (!c.edge) return () => {};
    const baked = k.bake('scorchedRoom', bakeField), s = c.corner || 1, side = c.side === 'wall', look = c.wallLook ?? { colour: '#cfaaa2', tex: 5 }, W = c.wall;
    const u = { uField: { value: baked.map }, uSpot: { value: new THREE.Vector3() }, uRun: { value: new THREE.Vector2(-9, 0) }, uHeat: { value: 1 }, uWay: { value: s }, uPaper: { value: new THREE.Color(look.colour) }, uFinish: { value: look.tex } };
    const on = k.add(W, walls(s, side), k.ground(wallMaterial(u))); on.castShadow = false; on.receiveShadow = true; on.renderOrder = -1;      // (a flashlight's beam goes over it)
    const paper = strips(s, side), hung = k.add(W, paper.g, k.ground(paperMaterial(u))); hung.castShadow = hung.receiveShadow = true;
    // (For whoever finds it. `at`: a spot on the walls, in the clue's own metres; `peel`: how far the strip over the hole has come down.)
    const at = spotOf(s), hx = at(HOLE[0], 0, 0)[0];
    const show = c.show = { beat: null, frame: 'wall', corner: c.corner || 0, hand: [hx, HOLE[1]], out: WALL, hole: [hx, HOLE[1], WALL - 0.04], at: (a, y) => at(a, y, 0.01), ends: 0.55, peel: 1, spot: [0, 0, 0], run: [-9, 0], heat: 1, zoom: 0,
      close: { at: [hx, HOLE[1] - 0.01, WALL - 0.05], from: [hx + 0.3, HOLE[1] + 0.14, WALL + 0.9] } };
    return (t) => {
      if (show.beat !== null) { u.uSpot.value.set(...show.spot); u.uRun.value.set(...show.run); u.uHeat.value = show.heat; paper.move(0, show.peel); return; }
      const q = t % EVERY - 7; u.uSpot.value.set(0, 0, 0); paper.move(0, 1);
      u.uHeat.value = 1 + 0.25 * Math.sin(t * 1.3); u.uRun.value.set(q * 1.15, q > 0 ? step(0, 0.5, q) * step(5.6, 3.8, q) : 0);
    };
  },
};
