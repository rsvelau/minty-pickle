// The open sea past a coastline edge (Cape Lament, 2026-12-14). A side of the board whose edge is mostly ocean
// opens onto the Pacific: no forest ring out there, but swells rolling in toward the board (the same colours and
// swell as the board's own sea, render/water.js), fading into the fog. Along the neighbouring sides the sea
// reaches in as far as the ocean runs along their edge cells, so the trees there stop at the shore.
//
// coastOf(grid) works the coast out from the board; isOpenSea(coast, x, z) says whether a point off the board
// (world units, board centred on the origin) is sea: the forest ring skips those, the sea plane draws only there.
import * as THREE from 'three';
import { shoreDistance } from './water.js';
import { terrainSmoothAt } from './terrain.js';

const SEA_SIDE = 0.6;   // a side is a coast when this much of its edge is ocean

export function coastOf(grid) {
  const { cols, rows } = grid;
  const sea = (x, y) => grid.cells[grid.index(x, y)]?.sub === 'sea';
  const col = (x) => Array.from({ length: rows }, (_, y) => sea(x, y));
  const row = (y) => Array.from({ length: cols }, (_, x) => sea(x, y));
  const frac = (list) => list.filter(Boolean).length / list.length;
  const run = (list) => { let k = 0; while (k < list.length && list[k]) k++; return k; };
  const w = frac(col(0)) >= SEA_SIDE, e = frac(col(cols - 1)) >= SEA_SIDE, n = frac(row(0)) >= SEA_SIDE, s = frac(row(rows - 1)) >= SEA_SIDE;
  if (!(w || e || n || s)) return null;
  // How far the sea runs in from a corner along a neighbouring edge (cells), counted only from a coast's end.
  const reach = {
    nw: w ? run(row(0)) : 0, ne: e ? run(row(0).reverse()) : 0,
    sw: w ? run(row(rows - 1)) : 0, se: e ? run(row(rows - 1).reverse()) : 0,
    wn: n ? run(col(0)) : 0, ws: s ? run(col(0).reverse()) : 0,
    en: n ? run(col(cols - 1)) : 0, es: s ? run(col(cols - 1).reverse()) : 0,
  };
  // Sea level: the board's sea is levelled at its lowest cell (terrain.js updateOverrides); how far the edge
  // cells are from the shore, on average, so the swells carry on from the board's own.
  let level = Infinity, edgeD = 0, edgeN = 0;
  const dist = shoreDistance(grid);
  grid.cells.forEach((c, i) => {
    if (c.sub !== 'sea') return;
    const { x, y } = grid.coords(i);
    level = Math.min(level, terrainSmoothAt(x - cols / 2 + 0.5, y - rows / 2 + 0.5));
    const onEdge = (w && x === 0) || (e && x === cols - 1) || (n && y === 0) || (s && y === rows - 1);
    if (onEdge && Number.isFinite(dist[i])) { edgeD += dist[i]; edgeN++; }
  });
  return { w, e, n, s, reach, level: Number.isFinite(level) ? level : 0, edgeD: edgeN ? edgeD / edgeN : 4, halfW: cols / 2, halfD: rows / 2 };
}

// Is (x, z), off the board, open sea?
export function isOpenSea(coast, x, z) {
  if (!coast) return false;
  const { w, e, n, s, reach: r, halfW, halfD } = coast;
  const west = x < -halfW, east = x > halfW, north = z < -halfD, south = z > halfD;
  if (west && north) return w || n;
  if (west && south) return w || s;
  if (east && north) return e || n;
  if (east && south) return e || s;
  if (west) return w || z < -halfD + r.wn || z > halfD - r.ws;
  if (east) return e || z < -halfD + r.en || z > halfD - r.es;
  if (north) return n || x < -halfW + r.nw || x > halfW - r.ne;
  if (south) return s || x < -halfW + r.sw || x > halfW - r.se;
  return false;
}

// The coast for the shaders: shared uniform objects (the sea plane draws only where openSea() is true, and the
// forest floor round the board steps aside there: scene.js holedGround) and the test itself, in GLSL.
export const coastUniforms = {
  uSides: { value: new THREE.Vector4() },      // w e n s: 1 where that side is a coast
  uReachNS: { value: new THREE.Vector4() },    // nw ne sw se
  uReachWE: { value: new THREE.Vector4() },    // wn ws en es
  uHalf: { value: new THREE.Vector2(1, 1) },
};
export function setCoast(coast) {
  const b = (v) => (v ? 1 : 0), r = coast?.reach;
  coastUniforms.uSides.value.set(b(coast?.w), b(coast?.e), b(coast?.n), b(coast?.s));
  coastUniforms.uReachNS.value.set(r?.nw ?? 0, r?.ne ?? 0, r?.sw ?? 0, r?.se ?? 0);
  coastUniforms.uReachWE.value.set(r?.wn ?? 0, r?.ws ?? 0, r?.en ?? 0, r?.es ?? 0);
  coastUniforms.uHalf.value.set(coast?.halfW ?? 1, coast?.halfD ?? 1);
}
export const OPEN_SEA_GLSL = /* glsl */ `
  uniform vec4 uSides;
  uniform vec4 uReachNS;
  uniform vec4 uReachWE;
  uniform vec2 uHalf;
  bool openSea(vec2 p) {
    bool west = p.x < -uHalf.x, east = p.x > uHalf.x, north = p.y < -uHalf.y, south = p.y > uHalf.y;
    if (west && north) return uSides.x > 0.5 || uSides.z > 0.5;
    if (west && south) return uSides.x > 0.5 || uSides.w > 0.5;
    if (east && north) return uSides.y > 0.5 || uSides.z > 0.5;
    if (east && south) return uSides.y > 0.5 || uSides.w > 0.5;
    if (west) return uSides.x > 0.5 || p.y < -uHalf.y + uReachWE.x || p.y > uHalf.y - uReachWE.y;
    if (east) return uSides.y > 0.5 || p.y < -uHalf.y + uReachWE.z || p.y > uHalf.y - uReachWE.w;
    if (north) return uSides.z > 0.5 || p.x < -uHalf.x + uReachNS.x || p.x > uHalf.x - uReachNS.y;
    if (south) return uSides.w > 0.5 || p.x < -uHalf.x + uReachNS.z || p.x > uHalf.x - uReachNS.w;
    return false;
  }
`;

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform float uTime, uEdgeD;
  uniform vec3 uSeaDeep, uSeaLight;
  varying vec3 vW;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  ${OPEN_SEA_GLSL}
  void main() {
    vec2 p = vW.xz;
    if (!openSea(p)) discard;
    float out_ = max(abs(p.x) - uHalf.x, abs(p.y) - uHalf.y);
    float d = uEdgeD + max(out_, 0.0);
    float wob = noise(p * 0.7 + uTime * 0.05) * 0.9;
    float crest = pow(0.5 + 0.5 * sin((d + wob) * 3.1 + uTime * 1.15), 6.0);
    float n = noise(p * 1.1 + vec2(uTime * 0.05, -uTime * 0.04)) * 0.6 + noise(p * 3.7 - uTime * 0.09) * 0.4;
    vec3 col = mix(uSeaDeep, uSeaLight, smoothstep(0.35, 0.95, n) * 0.7 + crest * 0.35);
    col += vec3(0.62, 0.72, 0.74) * pow(n, 10.0) * 0.4;   // moonlight glinting on the swell
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

// The sea plane: one big plane round the board, drawn only where isOpenSea (the shader's openSea is the same
// test). `waterY`: the board's water surface below ground level (cells).
export function createOpenSea(coast, waterY) {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uEdgeD: { value: 4 },
    uSeaDeep: { value: new THREE.Color('#0a1a22') }, uSeaLight: { value: new THREE.Color('#2a4652') },
  }]);
  Object.assign(uniforms, coastUniforms);   // (shared, not cloned: setCoast updates them)
  setCoast(coast);
  uniforms.uEdgeD.value = coast.edgeD;
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, fog: true });
  const size = 2 * (Math.max(coast.halfW, coast.halfD) + 160);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material);
  mesh.position.y = waterY + coast.level;
  mesh.raycast = () => {};
  mesh.userData.tick = (t) => { uniforms.uTime.value = t; };
  return mesh;
}
