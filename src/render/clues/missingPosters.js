// VN A Wall of Missing Posters (2027-01-02). Old plywood hoarding at the back of the sidewalk, pasted over with faces: the oldest, at one
// end, brown and worn almost away; whiter and whiter toward the other. The newest is only just up: the paste is still running, and its top
// half has come away with the weight of it and hangs down over whoever it is. (Whoever finds it lifts that, and it's them: findActs.js.)
// Beat: every 13 s a gust gets under the loose corners. The wet one only swings.
//
// True of every holder: people have gone missing here for longer than anyone has lived, and somebody has always put up a notice. Nothing on
// any of them says how; no face is anybody's in the game.
// Its metres: x along it, y up, and 0 the face of the boards (which stand BACK from the middle of the space).
import * as THREE from 'three';
import { clamp01, step, noise } from './relief.js';

export const BACK = -3.08, NEW = [1.02, 1.55];         // how far back it stands; the middle of the newest
const EVERY = 13, PW = 0.3, PH = 0.42, NW = 0.34, NH = 0.47, FOLD = 0.46, HUNG = 3.0, ROWS = 18;
const COLS = 4, LINES = 3, CW = 128, CH = 170;

// --- the faces: each is a photograph copied too often, drawn by what its light would do -------------------------------------------
const spot = (x, y, a, b) => Math.exp(-(x * x) / (a * a) - (y * y) / (b * b));
const r0 = (u, v) => Math.hypot(u, v + 0.06);
function faceOf(rnd) {
  const wide = 0.4 + rnd() * 0.07, tall = 0.54 + rnd() * 0.07, skin = 0.45 + rnd() * 0.45, hair = rnd() < 0.3 ? 0.55 + rnd() * 0.25 : 0.06 + rnd() * 0.2, long = rnd(), part = (rnd() - 0.5) * 0.5, line = -0.44 + rnd() * 0.16, full = 1.07 + rnd() * 0.2, short = rnd() < 0.4, beard = rnd() < 0.22 ? 0.35 + rnd() * 0.3 : 0;
  const smile = rnd() * 0.07 - 0.02, side = rnd() < 0.5 ? -1 : 1, cloth = 0.12 + rnd() * 0.6, wall = 0.35 + rnd() * 0.4, specs = rnd() < 0.2, lean = (rnd() - 0.5) * 0.14, seed = rnd() * 90;
  return (u0, v) => {            // u -1..1 across, v -1 (top)..1.2
    const u = u0 + lean * v; let l = wall * (0.75 + 0.25 * v) + 0.1 * (noise(u * 2 + seed, v * 2) - 0.5);
    // Shoulders, a collar; the hair behind; the neck.
    const sh = 0.72 + 0.34 * Math.abs(u) ** 2.2; if (v > sh) l = cloth * (0.7 + 0.3 * side * u) * (0.85 + 0.3 * noise(u * 9 + seed, v * 9)) * (v < sh + 0.03 ? 0.5 : 1);
    const hr = Math.hypot(u / (wide * full), (v + 0.06) / (tall * full)), fall = Math.atan2(u - part * wide, v + 0.9), strands = (0.55 + 0.75 * noise(fall * 30 + seed, r0(u, v) * 2.4)) * (1 + 1.5 * spot(u + side * -0.16, v + 0.42, 0.16, 0.1)), ragged = 0.11 * (noise(u * 17 + seed, v * 5) - 0.5);
    if (!short && long > 0.35 && Math.abs(u) < wide * (full + 0.1 * v) && v > -0.1 && v < 0.35 + 0.55 * long + 0.06 * noise(u * 14, seed)) l = hair * strands * 0.8;
    if (Math.abs(u) < 0.2 && v > 0.3 && v < 0.84 - 0.3 * Math.abs(u)) l = skin * (0.42 + 0.3 * side * u);
    const r = Math.hypot(u / (wide * (v > 0.1 ? 1 - 0.34 * (v - 0.1) : 1)), v / tall);
    if (r < 1) {
      const nz = Math.sqrt(1 - r * r), lit = clamp01(0.22 + 0.62 * nz + 0.42 * (side * u) / wide - 0.16 * v);
      let f = skin * lit; const ex = Math.abs(u) - 0.165, ey = v + 0.06;
      f *= 1 - 0.5 * spot(ex, ey + 0.01, 0.11, 0.075);                                       // the sockets
      if (Math.abs(ey) < 0.032 * (1 - (ex / 0.075) ** 2)) f = Math.hypot(ex, ey) < 0.032 ? 0.02 : 0.62 * lit;
      if (Math.abs(ey + 0.095 - 0.25 * ex * ex) < 0.02 && Math.abs(ex) < 0.095) f *= 0.35;   // brows
      f *= 1 - 0.42 * spot(u + side * 0.055, v - 0.08, 0.035, 0.13); f += 0.14 * spot(u - side * 0.012, v - 0.1, 0.022, 0.12); f *= 1 - 0.6 * spot(Math.abs(u) - 0.035, v - 0.185, 0.022, 0.014);     // the nose
      const m = v - 0.315 + smile * (u / 0.14) ** 2; if (Math.abs(u) < 0.15) { f *= 1 - 0.8 * spot(0, m, 1, 0.012); f *= 1 - 0.28 * spot(u, m - 0.03, 0.1, 0.03); }
      f *= 1 - 0.25 * spot(u, v - 0.42, 0.1, 0.025); if (beard) f *= 1 - beard * step(0.14, 0.3, v + 0.5 * Math.abs(u) ** 2 - 0.06) * (0.7 + 0.6 * noise(u * 40, v * 20 + seed));
      if (specs) { const g = Math.abs(Math.hypot(ex, ey * 1.15) - 0.1); if (g < 0.011 || (Math.abs(u) < 0.07 && Math.abs(ey + 0.02) < 0.01)) f = 0.05; }
      l = f;
    }
    if (hr < 1 + 0.5 * ragged && (v < line + ragged + (u - part * wide) ** 2 * (u > part * wide ? 2.1 : 1.2) || (r >= 1 && v < (short ? -0.08 : 0.12)))) l = hair * strands * (0.65 + 0.5 * clamp01(0.5 + side * u));
    return l;
  };
}
const HEADS = ['MISSING', 'MISSING', 'HAVE YOU SEEN ME?', 'MISSING', 'LOST', 'MISSING', 'PLEASE HELP', 'MISSING'];
// Paper and ink on one canvas: white, black. `photo`: [x, y, w, h].
function words(g, w, h, head, foot, photo, rnd) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (text, y, size, most) => { g.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`; const wide = g.measureText(text).width; if (wide > most) g.font = `900 ${size * most / wide}px Impact, "Arial Narrow", sans-serif`; g.fillText(text, w / 2, y); };
  fit(head, photo[1] * 0.54, photo[1] * 0.82, w * 0.88);
  const y0 = photo[1] + photo[3];
  if (foot) { foot.forEach((t, i) => fit(t, y0 + (h - y0) * (foot.length > 1 ? [0.3, 0.7][i] : 0.45), (h - y0) * (i ? 0.44 : 0.3), w * 0.86)); return; }
  for (let y = y0 + h * 0.05; y < h * 0.95; y += h * 0.042) { const l = w * (0.45 + 0.35 * rnd()); for (let x = (w - l) / 2; x < (w + l) / 2;) { const q = w * (0.03 + 0.07 * rnd()); g.globalAlpha = 0.75; g.fillRect(x, y, q, h * 0.018); x += q + w * 0.022; } } g.globalAlpha = 1;
}
// Thirty-six of them: twelve to a channel.
function bakeFaces() {
  const W = COLS * CW, H = W, data = new Uint8Array(W * H * 4).fill(255), map = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  function* paint() {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = CW; c.height = CH;
    for (let n = 0; n < COLS * LINES * 3; n++) {
      let seed = 4177 + n * 7919; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed % 10007) / 10007; }; rnd(); rnd();
      const photo = [22, 32, 84, 88], face = faceOf(rnd), ch = Math.floor(n / (COLS * LINES)), at = n % (COLS * LINES), x0 = (at % COLS) * CW, y0 = Math.floor(at / COLS) * CH;
      words(g, CW, CH, HEADS[n % HEADS.length], null, photo, rnd);
      const px = g.getImageData(0, 0, CW, CH).data;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        let l = px[(y * CW + x) * 4] / 255; const u = (x - photo[0]) / photo[2], v = (y - photo[1]) / photo[3];
        if (u >= 0 && u < 1 && v >= 0 && v < 1) { l = face(u * 1.7 - 0.85, v * 1.75 - 0.78); l = step(0.04, 0.72, l + 0.16 * (noise(x * 1.9, y * 1.9 + n * 31) - 0.5)); }
        data[((y0 + y) * W + x0 + x) * 4 + ch] = 255 * l;
      }
      yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// --- what is pasted where: oldest first, so that each lies over what was there before it -------------------------------------------
function sheets() {
  let seed = 90173; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed % 10007) / 10007 * (b - a); }, out = [];
  const age = (x) => clamp01(0.5 - x / 3.3 + rnd(-0.13, 0.13));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const x = -1.6 + i * 0.291 + rnd(-0.05, 0.05), y = 0.5 + j * 0.445 + rnd(-0.06, 0.06); if (rnd() > 0.06) out.push({ x, y, old: age(x) }); }
  for (let i = 0; i < 15; i++) { const x = rnd(-1.62, 1.62); out.push({ x, y: rnd(0.45, 1.9), old: age(x) * 0.85 }); }
  out.sort((a, b) => b.old - a.old);
  // (And some have come down.)
  for (const [x, z, t] of [[-1.3, 0.34, 0.5], [-0.72, 0.5, 2.2], [0.1, 0.3, 4.4], [0.52, 0.56, 1.1], [1.55, 0.42, 5.3]]) out.push({ x, z, turn: t, old: age(x), down: true });
  return out.map((s, n) => ({ tilt: rnd(-0.07, 0.07), face: (n * 11) % 36, loose: rnd() < 0.45 ? 0.5 + rnd() * 0.5 : 0.12, side: rnd() < 0.5 ? 0 : 1, seed: rnd(0, 50), ...s }));
}
function posters(sx) {
  const pos = [], nor = [], uv = [], cell = [], how = [], flat = [], idx = [], N = 2;
  for (const s of sheets()) {
    const b = pos.length / 3, c = Math.cos(s.down ? s.turn : s.tilt), n = Math.sin(s.down ? s.turn : s.tilt);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N, x = (u - 0.5) * PW, y = (v - 0.5) * PH;      // (v: up)
      if (s.down) { pos.push(s.x + x * c - y * n + sx, 0.014 + 0.03 * ((i + j) % 2) * s.loose, BACK + s.z - (x * n + y * c)); nor.push(0, 1, 0); flat.push(s.x, -9); } else { pos.push(s.x + x * c - y * n + sx, s.y + x * n + y * c, BACK + 0.006); nor.push(0, 0, 1); flat.push(s.x + x * c - y * n, s.y + x * n + y * c); }
      uv.push(u, v); cell.push(s.face % COLS, Math.floor(s.face / COLS) % LINES, Math.floor(s.face / (COLS * LINES)));
      const corner = (s.side ? u : 1 - u) * (1 - v); how.push(s.old, s.seed, s.down ? 0 : corner * corner * s.loose);
      if (i < N && j < N) { const a = b + j * (N + 1) + i; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 3)); g.setAttribute('aHow', new THREE.Float32BufferAttribute(how, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(flat, 2)); g.setIndex(idx);
  return g;
}
// The boards: three sheets, none quite in line, on posts with a rail and struts behind.
function hoarding(sx) {
  const pos = [], nor = [], own = [], box = (w, h, d, x, y, z, id, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x + sx, y, z + BACK).toNonIndexed(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) own.push(g.attributes.position.getX(i) - sx, g.attributes.position.getY(i), id); g.dispose();
  };
  [[-1.222, 1.11, 0.006, 1], [0, 1.08, -0.008, 2], [1.222, 1.12, 0.002, 3]].forEach(([x, y, r, id], i) => box(1.214, 2.17, 0.02, x, y, -0.011 - (i === 1 ? 0.004 : 0), id, 0, r));
  for (const x of [-1.72, -0.61, 0.61, 1.72]) { box(0.09, 2.3, 0.07, x, 1.14, -0.06, 0); box(0.07, 1.5, 0.05, x, 0.66, -0.2, 0, 0.2); }
  box(3.6, 0.09, 0.05, 0, 2.02, -0.12, 0); box(3.6, 0.09, 0.05, 0, 0.3, -0.12, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 3)); return g;
}

// --- their light, and the paste that has run down from the newest over everything below it -----------------------------------------
const SHARED = `
uniform vec3 uSpot; uniform float uBase;
float s1( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float s2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( s1( i ), s1( i + vec2( 1, 0 ) ), f.x ), mix( s1( i + vec2( 0, 1 ) ), s1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float pasted( vec2 q ) {
  vec2 o = q - vec2( ${NEW[0].toFixed(3)}, ${NEW[1].toFixed(3)} ); vec2 e = abs( o + vec2( 0.0, -0.01 ) ) - vec2( ${(NW / 2 + 0.035).toFixed(3)}, ${(NH / 2 + 0.03).toFixed(3)} );
  float brush = smoothstep( 0.012, -0.012, max( e.x, e.y ) + 0.05 * ( s2( q * vec2( 9.0, 40.0 ) ) - 0.5 ) );
  float lane = floor( o.x / 0.045 ), in_ = fract( o.x / 0.045 ) - 0.5, len = s1( vec2( lane, 4.0 ) ) * s1( vec2( lane, 9.0 ) ) * 1.1, down = - o.y - ${(NH / 2).toFixed(3)};
  float run = step( abs( o.x ), 0.2 ) * step( 0.0, down ) * smoothstep( 0.17, 0.08, abs( in_ + 0.12 * sin( down * 9.0 + lane ) ) ) * smoothstep( len, len - 0.03, down );
  return max( brush, run );
}
vec3 glowOf( vec2 q, vec3 c ) { vec2 o = q - uSpot.xy; return c * ( vec3( 0.26 * uBase ) + vec3( 1.0, 0.9, 0.74 ) * uSpot.z * exp( - dot( o, o ) * 3.4 ) ); }`;
const PAPER = `
// Old paper: brown, its edges darker, stained by rain; the ink going with it.
vec3 aged( float ink, vec2 p, float old, float seed ) {
  float blot = s2( p * 5.0 + seed ), drip = s2( vec2( p.x * 13.0 + seed, p.y * 1.3 ) ), edge = min( min( p.x, 1.0 - p.x ), min( p.y, 1.0 - p.y ) );
  vec3 paper = mix( vec3( 0.55, 0.54, 0.5 ), vec3( 0.25, 0.175, 0.1 ), smoothstep( 0.0, 0.85, old ) ) * ( 1.0 - 0.45 * old * smoothstep( 0.45, 0.8, blot ) ) * ( 1.0 - 0.38 * smoothstep( 0.5, 0.85, drip ) * ( 0.25 + old ) ) * ( 0.9 + 0.2 * s2( p * 60.0 + seed ) );
  paper *= 1.0 - ( 0.25 + 0.4 * old ) * smoothstep( 0.1, 0.0, edge + 0.05 * blot );
  float worn = old * ( 0.12 + 0.55 * smoothstep( 0.35, 0.75, s2( p * 3.0 + seed * 1.7 ) ) );
  return mix( paper * mix( vec3( 0.05 ), vec3( 0.2, 0.16, 0.13 ), old ), paper, clamp( ink + worn * ( 1.0 - ink ), 0.0, 1.0 ) );
}`;
const withLight = (mat, u, key, vert, move, head, colour, pos) => {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${vert}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${move}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${head}\nfloat gloss;\n${SHARED}`).replace('#include <color_fragment>', `#include <color_fragment>\n{ ${colour} }`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = gloss;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += glowOf( ${pos}, diffuseColor.rgb );`);
  };
  mat.customProgramCacheKey = () => key; return mat;
};
const phong = (o = {}) => new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#b8b4a8', shininess: 46, ...o });

function wood(u) {
  return withLight(phong(), u, 'clue-hoarding', 'attribute vec3 aOwn; varying vec3 vOwn; varying float vFront;', 'vOwn = aOwn; vFront = step( 0.5, normal.z );', 'varying vec3 vOwn; varying float vFront;', `
    vec2 q = vOwn.xy; float id = floor( vOwn.z + 0.5 ), bend = s2( q * vec2( 1.1, 2.3 ) + id * 7.0 ), grain = s2( vec2( q.x * 70.0 + bend * 9.0, q.y * 2.5 + id * 9.0 ) ), ring = smoothstep( 0.35, 0.65, abs( fract( ( q.x + bend * 0.5 ) * 6.0 + id * 0.37 ) - 0.5 ) * 2.0 );
    vec3 c = mix( vec3( 0.105, 0.088, 0.066 ), vec3( 0.19, 0.17, 0.14 ), 0.55 * grain + 0.35 * ring ); if ( id < 0.5 ) c *= 0.6;
    // Wet up from the ground, black with it; old paste, and the corners of what is gone.
    c = mix( c, vec3( 0.03, 0.033, 0.024 ), 0.85 * smoothstep( 0.5, 0.02, q.y + 0.35 * s2( q * vec2( 7.0, 2.0 ) ) - 0.1 ) ); c *= 1.0 - 0.4 * smoothstep( 0.55, 0.8, s2( vec2( q.x * 15.0, q.y * 0.9 ) ) );
    float old = smoothstep( 0.66, 0.7, 0.75 * s2( q * vec2( 13.0, 11.0 ) + 20.0 ) + 0.35 * s2( q * 47.0 ) ) * vFront * smoothstep( 0.2, 0.4, q.y ); c = mix( c, vec3( 0.23, 0.2, 0.15 ) * ( 0.6 + 0.6 * s2( q * 50.0 ) ), 0.6 * old );
    float wet = pasted( q ) * vFront; c = mix( c * ( 1.0 - 0.3 * wet ), vec3( 0.3, 0.29, 0.25 ), 0.35 * wet ); gloss = 0.03 + 2.2 * wet; diffuseColor.rgb = c;`, 'vOwn.xy');
}
function pasteUp(u) {
  // (They are one on another with nothing between: drawn in the order they went up.)
  const mat = phong({ side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  return withLight(mat, u, 'clue-posters', 'attribute vec3 aCell, aHow; attribute vec2 aQ; uniform float uGust, uTime; varying vec2 vLeaf, vQ; varying vec3 vCell, vHow;', `
    vLeaf = uv; vCell = aCell; vHow = aHow; vQ = aQ;
    float up = aHow.z * ( 0.075 + uGust * ( 0.1 + 0.07 * sin( uTime * ( 13.0 + fract( aHow.y ) * 6.0 ) + aHow.y ) ) ); transformed += vec3( 0.0, 0.45 * up, up );`, `varying vec2 vLeaf, vQ; varying vec3 vCell, vHow; uniform sampler2D uFaces;`, `
    vec2 p = vLeaf; float old = vHow.x, edge = min( min( p.x, 1.0 - p.x ), min( p.y, 1.0 - p.y ) );
    // What years of weather have had off it: the edges; of some, a corner, or a long strip.
    float torn = 0.11 * old * old * s2( p * vec2( 7.0, 10.0 ) + vHow.y ) + 0.012 * s2( p * 40.0 + vHow.y );
    float gone = fract( vHow.y * 3.7 ) < 0.42 * old + 0.06 ? dot( p - vec2( fract( vHow.y * 5.3 ), 0.18 ), vec2( fract( vHow.y * 7.1 ) - 0.5, -1.0 ) ) + 0.14 * s2( p * 6.0 + vHow.y ) + 0.04 * s2( p * 30.0 ) : -1.0;
    if ( edge < torn - 0.004 || gone > 0.02 ) discard;
    vec2 at = ( vCell.xy * vec2( ${CW}.0, ${CH}.0 ) + vec2( p.x, 1.0 - p.y ) * vec2( ${CW}.0, ${CH}.0 ) ) / ${COLS * CW}.0; vec3 all = texture2D( uFaces, at ).rgb; float ink = vCell.z < 0.5 ? all.r : vCell.z < 1.5 ? all.g : all.b;
    vec3 c = aged( ink, p, old, vHow.y ); c = mix( c, vec3( 0.4, 0.33, 0.23 ), 0.5 * max( smoothstep( 0.014, 0.0, edge - torn ), smoothstep( -0.03, 0.02, gone ) ) * old );
    c *= 1.0 - 0.25 * clamp( vHow.z * 2.0, 0.0, 1.0 ); float wet = vQ.y > 0.0 ? pasted( vQ ) : 0.0; c *= 1.0 - 0.28 * wet; gloss = 0.04 + 2.0 * wet; diffuseColor.rgb = c;`, 'vQ');
}
// (`aged` reads s2, which SHARED brings: put after it.)
const paperAfter = (mat) => { const was = mat.onBeforeCompile; mat.onBeforeCompile = (sh) => { was(sh); sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${PAPER}\nvoid main() {`); }; return mat; };

// The newest: a sheet of its own. bend(l): 0, its top half hangs down over the rest; 1, it lies flat.
function newest(sx) {
  const g = new THREE.PlaneGeometry(NW, NH, 6, ROWS), p = g.attributes.position, base = Array.from(p.array), row = [], dd = NH / ROWS;
  const bend = (l, swing = 0) => {
    const turn = HUNG * (1 - clamp01(l)); let y = -NH / 2, z = 0.006, a = 0;
    for (let j = ROWS; j >= 0; j--) {
      row[j] = [y, z]; const s = (ROWS - j + 0.5) * dd - FOLD * NH, over = 0.05 + 0.1 * clamp01(l); a = s < 0 ? 0 : (turn + swing * clamp01(s / NH)) * step(0, over, s); y += Math.cos(a) * dd; z += Math.sin(a) * dd;
    }
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= 6; i++) {
      const n = j * 7 + i, x = base[n * 3], curl = (1 - clamp01(l * 1.05)) * clamp01((FOLD * 18 - j + 1) / 5) * (Math.abs(x) / NW) ** 2 * 0.05;
      p.setXYZ(n, x + NEW[0] + sx, row[j][0] + NEW[1], BACK + Math.max(0.005, row[j][1] + curl));
    }
    p.needsUpdate = true; g.computeVertexNormals();
  };
  bend(0); return { g, bend };
}
const LEAF = [256, 354];
// Its picture: nobody's yet (and nobody sees that), or `who`: a canvas of them.
function draw(canvas, who) {
  const g = canvas.getContext('2d'), [w, h] = LEAF, photo = [34, 66, 188, 200]; let seed = 311; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed % 10007) / 10007; };
  words(g, w, h, 'MISSING', ['LAST SEEN', 'TONIGHT'], photo, rnd);
  const [x, y, pw, ph] = photo, b = g.createLinearGradient(0, y, 0, y + ph); b.addColorStop(0, '#8c8c88'); b.addColorStop(1, '#5c5c58'); g.fillStyle = b; g.fillRect(x, y, pw, ph);
  if (who) { const s = Math.max(pw / who.width, ph / who.height) * 1.32; g.save(); g.beginPath(); g.rect(x, y, pw, ph); g.clip(); g.drawImage(who, x + (pw - who.width * s) / 2, y + ph * 0.47 - who.height * s * 0.47, who.width * s, who.height * s); g.restore(); }
  // Copied: grey, hard, and grained.
  const im = g.getImageData(x, y, pw, ph), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const l = (0.35 * d[i] + 0.5 * d[i + 1] + 0.15 * d[i + 2]) / 255, v = 255 * clamp01((l + 0.06 * (rnd() - 0.5)) * 0.96 + 0.03); d[i] = d[i + 1] = d[i + 2] = v; }
  g.putImageData(im, x, y);
}
function sheetMat(u, map) {
  return withLight(phong({ side: THREE.DoubleSide, shininess: 70 }), { ...u, uLeaf: { value: map } }, 'clue-newest', 'varying vec2 vLeaf, vQ;', `vLeaf = uv; vQ = vec2( ${NEW[0].toFixed(3)}, ${NEW[1].toFixed(3)} ) + ( uv - 0.5 ) * vec2( ${NW}, ${NH} );`, 'varying vec2 vLeaf, vQ; uniform sampler2D uLeaf;', `
    float lump = s2( vLeaf * vec2( 9.0, 30.0 ) ), fold = s2( vLeaf * vec2( 3.0, 7.0 ) + 4.0 ); vec3 c;
    if ( gl_FrontFacing ) { c = mix( vec3( 0.02 ), vec3( 0.72, 0.72, 0.7 ), texture2D( uLeaf, vLeaf ).r ) * ( 0.9 + 0.12 * fold ); gloss = 0.35 + 1.1 * smoothstep( 0.6, 0.8, fold ); }
    else { c = vec3( 0.58, 0.575, 0.54 ) * ( 0.72 + 0.34 * lump ); gloss = 1.0 + 1.6 * smoothstep( 0.4, 0.7, lump ); }
    diffuseColor.rgb = c;`, 'vQ');
}

export const missingPosters = {
  full: true,
  curb: true,       // (it stands at the back of a sidewalk: discoveries.js)
  clears: (c) => [-1.4, -0.5, 0.4, 1.3].map((x) => [x + (c.edge === 'door' ? 1.6 : 0), BACK + 0.3, 0.75]),
  paint() {},
  prop(k, P, c) {
    const sx = c.byDoor ? -1.68 : 0;      // (clear of a door, if there's one behind)
    const baked = k.bake('missingPosters', bakeFaces), u = { uFaces: { value: baked.map }, uSpot: { value: new THREE.Vector3() }, uBase: { value: 1 }, uGust: { value: 0 }, uTime: { value: 0 } };
    const map = typeof document === 'undefined' ? new THREE.Texture() : k.tex('poster-newest', ...LEAF, (g) => draw(g.canvas, null)), leaf = newest(sx);
    const boards = k.lay(P, hoarding(sx), k.ground(wood(u))); boards.castShadow = boards.receiveShadow = true;
    const pasted = k.lay(P, posters(sx), k.ground(paperAfter(pasteUp(u)))); pasted.receiveShadow = true; pasted.renderOrder = 4;
    const sheet = k.lay(P, leaf.g, k.ground(sheetMat(u, map))); sheet.castShadow = sheet.receiveShadow = true; sheet.renderOrder = 5;
    // How the sheet stood on the ground under it once it was laid there (the board's own slope): kept, whatever it does after.
    let lie = null, was = null;
    const bend = (l, swing) => {
      if (`${l.toFixed(4)}|${swing.toFixed(4)}` === was) return; was = `${l.toFixed(4)}|${swing.toFixed(4)}`;
      const p = leaf.g.attributes.position, flat = sheet.userData.flat; if (flat) lie ??= Float32Array.from({ length: p.count }, (_, i) => p.getY(i) - flat[i * 3 + 1]);
      leaf.bend(l, swing); if (lie) for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + lie[i]);
    };
    const at = [NEW[0] + sx, NEW[1]];
    const show = c.show = { beat: null, frame: 'wall', stands: true, hand: at, hinge: [NEW[1] + (FOLD - 0.5) * NH, FOLD], hung: HUNG, back: BACK, shift: sx, lift: 0, swing: 0, zoom: 0, close: { at: [0, 0, 0], from: [0, 0, 0] },
      who(canvas) { if (canvas) { draw(map.image, canvas); map.needsUpdate = true; } },
      light(x, y, a, lit) { u.uSpot.value.set(x - sx, y, a); u.uBase.value = lit; } };
    return (t) => {
      u.uTime.value = t;
      if (show.beat !== null) { u.uGust.value = 0; bend(show.lift, show.swing); return; }
      const q = t % EVERY - 8, gust = step(0, 0.5, q) * step(3, 1.6, q); u.uGust.value = gust; u.uSpot.value.set(0, 0, 0); u.uBase.value = 1;
      bend(0, gust * (-0.28 + 0.1 * Math.sin(t * 4)));
    };
  },
};
