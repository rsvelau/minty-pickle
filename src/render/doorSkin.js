// What the town's doors are made of (designer, 2027-01-01: "a variety of different wood and paint types depending on building, all worn and
// aging, with antique doorknobs"). Each building has a front door and doors between its rooms: how the leaf is made (`make`), its wood, its paint
// (or only varnish), how far gone it is, and the metal of its knob. The leaf's face is flat, at HALF_T (doorSize.js), for whatever a clue puts
// on it; its panels, planks and straps are drawn in the shader, lit by a slope of their own.
// render/board.js draws them instanced (doorLeafGeometry, doorKnobs); a clue with a leaf of its own skins that (skinLeaf), in the same look (ctx.doorLook).
import * as THREE from 'three';
import { HALF_T, KNOB_OUT } from './doorSize.js';
import { METERS_PER_CELL } from '../core/scale.js';

export const MAKES = { four: 0, six: 1, plank: 2, five: 3, craftsman: 4, ward: 5, trim: 9 };
const LEAF = [1.176, 2.058], KNOB_AT = [1.06, 0.995], KEYHOLE = 0.868;
const OAK = '#6b4a2c', WALNUT = '#4a3020', PINE = '#8a6a44', GREY = '#6f675a', CHERRY = '#5e3222';
const BRASS = '#8f7136', BRONZE = '#5b4630', IRON = '#3b3a3a', PORCELAIN = '#a59c88', NICKEL = '#85857f';
const look = (make, wood, paint, worn, knob, plate = knob === PORCELAIN ? BRONZE : knob) => ({ make: MAKES[make], wood, paint, worn, knob, plate });
// [the front door, the doors inside]
const BY_TYPE = {
  church: [look('plank', OAK, null, 0.6, IRON), look('four', OAK, null, 0.45, IRON)],
  hotel: [look('six', WALNUT, '#2c4236', 0.45, BRASS), look('six', PINE, '#b7a88a', 0.5, BRASS)],
  apartments: [look('craftsman', PINE, '#55302a', 0.65, BRONZE), look('five', PINE, '#8e8a72', 0.65, PORCELAIN)],
  boutique: [look('craftsman', OAK, '#6d2c30', 0.4, BRASS), look('four', PINE, '#c0b2a0', 0.45, PORCELAIN)],
  market: [look('craftsman', PINE, '#8c3a2a', 0.65, IRON), look('five', PINE, '#6f7a5c', 0.6, IRON)],
  bar: [look('six', WALNUT, '#1f2b26', 0.6, BRASS), look('four', WALNUT, null, 0.65, BRASS)],
  library: [look('six', OAK, null, 0.4, BRASS), look('five', OAK, null, 0.4, BRASS)],
  curio: [look('four', WALNUT, '#2f5258', 0.65, BRONZE), look('four', CHERRY, null, 0.6, BRASS)],
  florist: [look('four', PINE, '#a39878', 0.6, BRASS), look('plank', PINE, '#7d8c78', 0.6, IRON)],
  cafe: [look('craftsman', PINE, '#35566a', 0.55, BRASS), look('four', PINE, '#a89468', 0.5, PORCELAIN)],
  outdoor: [look('plank', GREY, '#6b3526', 0.75, IRON), look('plank', PINE, null, 0.6, IRON)],
  funeral: [look('six', WALNUT, '#1d1c1e', 0.35, BRASS), look('six', WALNUT, null, 0.35, BRASS)],
  hospital: [look('ward', OAK, '#5d7868', 0.5, NICKEL), look('ward', OAK, '#9a9c86', 0.55, NICKEL)],
  pharmacy: [look('craftsman', OAK, '#2c4c3c', 0.45, NICKEL), look('five', PINE, '#b4b59c', 0.5, PORCELAIN)],
  mansion: [look('four', WALNUT, '#5e2428', 0.85, BRONZE), look('six', WALNUT, '#8a8370', 0.85, PORCELAIN)],
};
// Houses, and whatever has no name on it.
const HOUSES = [
  [look('four', PINE, '#3f5548', 0.65, BRASS), look('four', PINE, '#b3a68c', 0.6, PORCELAIN)],
  [look('six', OAK, '#5c2622', 0.6, BRASS), look('five', OAK, null, 0.55, BRASS)],
  [look('craftsman', OAK, null, 0.6, BRONZE), look('five', PINE, '#7f8c86', 0.65, PORCELAIN)],
  [look('plank', GREY, '#39505f', 0.75, IRON), look('four', PINE, null, 0.6, IRON)],
  [look('five', PINE, '#96803f', 0.7, BRONZE), look('six', PINE, '#9c8f7d', 0.6, BRASS)],
  [look('four', WALNUT, '#25292c', 0.6, BRASS), look('four', CHERRY, null, 0.55, PORCELAIN)],
];
export const DOOR_LOOKS = { ...BY_TYPE };
// The look of a door: of a building of `type` (or null: the `seed` of an unnamed one says), at its front or inside; `nth`: which door it is.
export function doorLook(type, seed, front, nth = 0) {
  const pair = BY_TYPE[type] ?? HOUSES[Math.abs(seed | 0) % HOUSES.length];
  return { ...pair[front ? 0 : 1], seed: (Math.abs(nth * 0.6180339) % 1) * 40 };
}
// The frame round it: the same paint or wood, a shade down, so that the doorway still reads from above.
export const trimOf = (l) => ({ ...l, make: MAKES.trim });

const SHADER = `
  float dHash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
  float dNoise(vec2 v) { vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(dHash(i), dHash(i + vec2(1.0, 0.0)), f.x), mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float dFbm(vec2 v) { return 0.55 * dNoise(v) + 0.3 * dNoise(v * 2.3 + 7.1) + 0.15 * dNoise(v * 5.1 + 3.7); }
  // How far from the crack between two scales of old paint.
  float dScales(vec2 v) {
    vec2 c = floor(v), f = fract(v); float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float d = length(g + 0.15 + 0.7 * vec2(dHash(c + g), dHash(c + g + 37.0)) - f); if (d < a) { b = a; a = d; } else b = min(b, d); }
    return b - a;
  }
  // How far into a panel (a to b): down over its bevel, and up again to the raised field in the middle of it.
  float dPanel(vec2 p, vec2 a, vec2 b) { vec2 q = min(p - a, b - p); float d = min(q.x, q.y); return d < 0.0 ? 0.0 : -0.02 * smoothstep(0.0, 0.02, d) + 0.014 * smoothstep(0.045, 0.09, d); }
  // A strap hinge: tapering from the hinge to a round end, with its bolts.
  float dStrap(vec2 p, float y) { float w = mix(0.036, 0.017, clamp(p.x / 0.74, 0.0, 1.0)); return max(step(p.x, 0.74) * step(abs(p.y - y), w), step(length(p - vec2(0.76, y)), 0.034)); }
  float dMetal(vec2 p, float make) {
    if (make > 1.5 && make < 2.5) return max(dStrap(p, 0.34), dStrap(p, 1.72));
    if (make > 4.5 && make < 5.5) return step(0.05, p.x) * step(p.x, 1.126) * step(0.04, p.y) * step(p.y, 0.3);
    return 0.0;
  }
  float dRelief(vec2 p, float make) {      // metres out from its face
    float h = 0.0;
    if (make < 0.5) { for (int i = 0; i < 2; i++) { float x = i == 0 ? 0.14 : 0.633; h += dPanel(p, vec2(x, 0.24), vec2(x + 0.403, 0.79)) + dPanel(p, vec2(x, 1.1), vec2(x + 0.403, 1.91)); } }
    else if (make < 1.5) { for (int i = 0; i < 2; i++) { float x = i == 0 ? 0.14 : 0.633; h += dPanel(p, vec2(x, 0.22), vec2(x + 0.403, 0.77)) + dPanel(p, vec2(x, 1.08), vec2(x + 0.403, 1.53)) + dPanel(p, vec2(x, 1.64), vec2(x + 0.403, 1.93)); } }
    else if (make < 2.5) { float f = abs(fract(p.x / 0.147 + 0.5) - 0.5) * 0.147; h = -0.012 * (1.0 - smoothstep(0.0, 0.009, f)) + 0.006 * dMetal(p, make); }
    else if (make < 3.5) { float n = clamp(floor((p.y - 0.17) / 0.362), 0.0, 4.0), y = 0.17 + n * 0.362; h = dPanel(p, vec2(0.14, y), vec2(1.036, y + 0.27)); }
    else if (make < 4.5) { h = dPanel(p, vec2(0.14, 0.24), vec2(1.036, 0.8)); float n = clamp(floor((p.x - 0.14) / 0.3187), 0.0, 2.0), x = 0.14 + n * 0.3187; h += dPanel(p, vec2(x, 1.1), vec2(x + 0.2587, 1.91)); }
    else if (make < 5.5) h = 0.003 * dMetal(p, make);
    return h;
  }
  // p: metres along it from the hinge, and up it. slope: how its face leans there.
  vec3 doorSkin(vec2 p, vec3 wood, vec4 paint, vec3 o, out vec2 slope) {
    float make = o.x, seed = o.y, worn = o.z, px = max(length(fwidth(p)), 0.0005), fine = 1.0 - smoothstep(0.004, 0.02, px), e = max(0.003, px);
    bool trim = make > 8.5;
    vec2 q = p + vec2(seed * 3.1, seed * 1.7);
    float h = dRelief(p, make); slope = vec2(dRelief(p + vec2(e, 0.0), make) - h, dRelief(p + vec2(0.0, e), make) - h) / e;
    float metal = dMetal(p, make);
    // The wood: long grain, a plank or a board at a time, dried out and split.
    float board = make > 1.5 && make < 2.5 ? floor(p.x / 0.147 + 0.5) : 0.0, bend = 0.05 * dNoise(vec2(q.y * 1.3, board + q.x * 2.0));
    float grain = 0.6 * dNoise(vec2((q.x + bend) * 46.0 + board * 9.0, q.y * 1.6)) + 0.4 * mix(0.5, dNoise(vec2((q.x + bend) * 170.0, q.y * 5.0)), fine);
    float split = fine * smoothstep(0.8, 0.86, dNoise(vec2((q.x + bend) * 75.0, q.y * 2.2)));
    vec3 bare = wood * (0.62 + 0.72 * grain) * (0.86 + 0.28 * dHash(vec2(board, seed)));
    float old = dFbm(q * vec2(2.6, 1.9));
    bare = mix(bare, vec3(dot(bare, vec3(0.34))) * vec3(1.16, 1.06, 0.94), 0.5 * smoothstep(0.45, 0.75, old));      // (silvered, where the weather got at it)
    bare = mix(bare, vec3(dot(bare, vec3(0.36))), 0.22) * (1.0 - 0.6 * split);
    // Where hands, feet and weather have been: the foot of it, its edges, round the knob, and whatever stands proud.
    float side = trim ? 0.2 : min(p.x, ${LEAF[0]} - p.x), hand = trim ? 9.0 : length((p - vec2(${KNOB_AT[0]}, ${KNOB_AT[1]})) * vec2(1.0, 0.7));
    float where = 0.5 * (1.0 - smoothstep(0.0, 0.55, p.y)) + 0.3 * (1.0 - smoothstep(0.0, 0.07, side)) + 0.35 * (1.0 - smoothstep(0.05, 0.26, hand)) + 0.16 * smoothstep(0.25, 0.7, length(slope));
    float n = 0.5 * dFbm(q * vec2(7.0, 3.4)) + 0.32 * dNoise(q * vec2(31.0, 12.0)) + 0.18 * mix(0.5, dNoise(q * vec2(120.0, 50.0)), fine);
    float gone = (0.2 + 0.24 * worn + 0.34 * worn * where) - n, soft = max(0.012, px * 1.5);
    vec3 col;
    if (paint.a > 0.5) {
      float chip = smoothstep(-soft, soft, gone), under = smoothstep(-soft, soft, gone + 0.022 + 0.05 * smoothstep(0.5, 0.75, dNoise(q * 6.0 + 2.0))) * (1.0 - chip);
      vec3 coat = paint.rgb * (0.82 + 0.3 * old) * (0.94 + 0.12 * grain);
      // Alligatored: the top coat shrunk into scales.
      float crack = fine > 0.01 ? dScales(q * vec2(52.0, 30.0)) : 1.0;
      coat *= 1.0 - 0.45 * fine * (1.0 - smoothstep(0.02, 0.1, crack)) * smoothstep(0.42, 0.66, dFbm(q * 3.3 + 5.0));
      col = mix(coat, mix(paint.rgb, vec3(0.3, 0.27, 0.2), 0.5) * 0.85, under);       // (an older coat, at the lip of what has come off)
      col = mix(col, bare * 0.95, chip);
      slope += fine * 0.5 * vec2(dFdx(chip), dFdy(chip));
    } else {
      // Varnish: dark and glossy where it holds; gone in scales.
      float off = smoothstep(-0.1, 0.06, gone);
      col = mix(bare * vec3(0.62, 0.5, 0.4), bare * 1.12, off);
    }
    if (metal > 0.5) { float rust = smoothstep(0.4, 0.7, dFbm(q * vec2(9.0, 14.0))); col = make > 4.5 ? mix(vec3(0.17, 0.17, 0.155), vec3(0.09, 0.07, 0.05), rust) : mix(vec3(0.035, 0.034, 0.036), vec3(0.12, 0.05, 0.022), rust); }
    // Dirt: in the corners of its panels, up from the floor, run down from above, and off the hands that opened it.
    col *= mix(1.0, 0.45, smoothstep(0.002, 0.016, -h));
    col *= 1.0 - (trim ? 0.3 : 0.5) * (1.0 - smoothstep(0.0, 0.34, p.y + 0.16 * (dNoise(q * vec2(9.0, 3.0)) - 0.5)));
    col *= 1.0 - 0.2 * smoothstep(0.62, 0.85, dNoise(vec2(q.x * 34.0, q.y * 0.9))) * old;
    col *= 1.0 - 0.42 * clamp(slope.y, -0.7, 1.0) - 0.16 * clamp(slope.x, -1.0, 1.0);      // (the sky is above it: the lower bevels catch what light there is)
    col *= 1.0 - 0.45 * (1.0 - smoothstep(0.06, 0.2, hand + 0.08 * (n - 0.5)));
    return trim ? col * 0.62 : col;
  }`;

const vec = (c) => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; };
// Skins a Lambert material. `own`: one leaf of a clue's, in `look`, its geometry in metres from the foot of its hinge; else the board's instances,
// a unit box apiece. `keep`: its own picture shows where the picture's alpha is under 1 (wood torn out of it).
function skin(material, { own = null, keep = false } = {}) {
  const lift = { value: 0.13 };
  material.userData.lift = lift;       // (how much it shows in the dark)
  const before = material.onBeforeCompile, key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = function doorOBC(shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.uDoorLift = lift;
    if (own) Object.assign(shader.uniforms, { uDoorWood: { value: new THREE.Vector3(...vec(own.wood)) }, uDoorPaint: { value: new THREE.Vector4(...vec(own.paint ?? '#000'), own.paint ? 1 : 0) }, uDoorHow: { value: new THREE.Vector3(own.make, own.seed ?? 0, own.worn) } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        ${own ? 'uniform vec3 uDoorWood; uniform vec4 uDoorPaint; uniform vec3 uDoorHow;' : 'attribute vec3 aDoorWood; attribute vec4 aDoorPaint; attribute vec3 aDoorHow;'}
        varying vec2 vDoorP; varying vec3 vDoorT, vDoorB; varying float vDoorFace; varying vec3 vDoorWood; varying vec4 vDoorPaint; varying vec3 vDoorHow;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${own ? `vDoorWood = uDoorWood; vDoorPaint = uDoorPaint; vDoorHow = uDoorHow; vDoorP = position.xy; vDoorT = normalMatrix * vec3(1.0, 0.0, 0.0); vDoorB = normalMatrix * vec3(0.0, 1.0, 0.0);`
    : `vDoorWood = aDoorWood; vDoorPaint = aDoorPaint; vDoorHow = aDoorHow;
        mat3 doorM = mat3(instanceMatrix); vec3 doorS = vec3(length(doorM[0]), length(doorM[1]), length(doorM[2])) * ${METERS_PER_CELL.toFixed(1)};
        vDoorP = vec2(position.x + 0.5, position.y) * (aDoorHow.x > 8.5 ? doorS.xy : vec2(${LEAF[0]}, ${LEAF[1]}));
        if (aDoorHow.x > 8.5 && doorS.x > doorS.y) vDoorP = vec2(vDoorP.y, vDoorP.x + 2.0);      // (the head of a frame: its grain runs along it)
        vDoorT = normalMatrix * normalize(doorM[0]); vDoorB = normalMatrix * vec3(0.0, 1.0, 0.0);`}
        vDoorFace = abs(normal.z);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uDoorLift; varying vec2 vDoorP; varying vec3 vDoorT, vDoorB; varying float vDoorFace; varying vec3 vDoorWood; varying vec4 vDoorPaint; varying vec3 vDoorHow;
        ${SHADER}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 doorSlope; vec3 doorCol = doorSkin(vDoorP, vDoorWood, vDoorPaint, vDoorHow, doorSlope);
        float doorHere = ${keep ? 'texture2D(map, vMapUv).a' : '1.0'};
        ${keep ? 'diffuseColor.rgb = mix(diffuseColor.rgb, doorCol, doorHere);' : 'diffuseColor.rgb = doorCol;'}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vDoorFace > 0.5) normal = normalize(normal - (normalize(vDoorT) * doorSlope.x + normalize(vDoorB) * doorSlope.y) * 0.9 * doorHere);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${keep ? 'totalEmissiveRadiance *= 1.0 - doorHere;' : ''} totalEmissiveRadiance += diffuseColor.rgb * uDoorLift * (1.0 + 0.05 / max(dot(diffuseColor.rgb, vec3(0.34)), 0.018));`      // (a dark door more than a pale one: it must be found on the board)
    );
  };
  material.customProgramCacheKey = () => `${key}|door-skin${own ? '-own' : ''}${keep ? '-keep' : ''}`;
  return material;
}
export const boardDoorMaterial = (opts) => skin(new THREE.MeshLambertMaterial(opts));
export const skinLeaf = (material, l, keep = false) => skin(material, { own: l ?? doorLook(null, 0, false), keep });

// The board's leaves and frames: a unit box apiece, each told its look.
export function doorLeafGeometry(box, n) {
  const g = box.clone();
  for (const [name, size] of [['aDoorWood', 3], ['aDoorPaint', 4], ['aDoorHow', 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
  return g;
}
export function setLook(g, i, l) {
  const a = g.attributes;
  a.aDoorWood.setXYZ(i, ...vec(l.wood)); a.aDoorPaint.setXYZW(i, ...vec(l.paint ?? '#000'), l.paint ? 1 : 0); a.aDoorHow.setXYZ(i, l.make, l.seed ?? 0, l.worn);
}
export const looksChanged = (g) => { for (const name of ['aDoorWood', 'aDoorPaint', 'aDoorHow']) g.attributes[name].needsUpdate = true; };

// --- the knob ---------------------------------------------------------------------------------------------------------------------------------
// An old one, on both faces: a round knob on a long plate with rounded ends, and the keyhole under it. In metres, from the middle of the leaf at
// the knob's own height. `aPart`: 0 the knob; 1 its plate; 2 the keyhole.
export const KNOB = { u: KNOB_AT[0], v: KNOB_AT[1], key: KEYHOLE, r: 0.038 };
export function knobGeometry() {
  const pos = [], nor = [], part = [], idx = [], key = KEYHOLE - KNOB_AT[1];
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (const f of [1, -1]) {
    const put = (x, y, z, nx, ny, nz, p) => { pos.push(x, y, f * z); nor.push(nx, ny, f * nz); part.push(p); return part.length - 1; };
    const face = (a, b, c, d) => (f > 0 ? quad(a, b, c, d) : quad(d, c, b, a));
    // Turned: a collar, a thin neck, and the knob, flattened in front.
    const turned = [[0.024, HALF_T + 0.006, 0.4, 0.9], [0.022, HALF_T + 0.013, 0.8, 0.6], [0.0125, HALF_T + 0.018, 0.9, 0.3], [0.0125, HALF_T + 0.027, 0.8, -0.6], [0.032, HALF_T + 0.032, 0.6, -0.8], [0.038, HALF_T + 0.044, 1, 0.1], [0.029, KNOB_OUT - 0.006, 0.6, 0.8], [0, KNOB_OUT, 0, 1]], AROUND = 9;
    const first = part.length;
    for (const [r, z, n, nz] of turned) for (let i = 0; i <= AROUND; i++) { const a = i / AROUND * Math.PI * 2; put(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * n, Math.sin(a) * n, nz, 0); }
    for (let j = 0; j + 1 < turned.length; j++) for (let i = 0; i < AROUND; i++) { const a = first + j * (AROUND + 1) + i; face(a, a + 1, a + AROUND + 2, a + AROUND + 1); }
    // Its plate: long, with a rounded head and foot.
    const top = 0.062, foot = key - 0.055, rim = [], W = 0.031;
    for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI; rim.push([Math.cos(a) * W, top + Math.sin(a) * 0.024]); }
    for (let i = 0; i <= 4; i++) { const a = Math.PI + i / 4 * Math.PI; rim.push([Math.cos(a) * W, foot + Math.sin(a) * 0.024]); }
    const mid = put(0, (top + foot) / 2, HALF_T + 0.007, 0, 0, 1, 1), up = rim.map(([x, y]) => put(x, y, HALF_T + 0.006, x * 9, 0, 1, 1)), low = rim.map(([x, y]) => put(x * 1.12, y + Math.sign(y - key / 2) * 0.004, HALF_T, x * 30, 0, 0.4, 1));
    rim.forEach((_, i) => { const n = (i + 1) % rim.length; if (f > 0) idx.push(mid, up[i], up[n]); else idx.push(mid, up[n], up[i]); face(up[i], low[i], low[n], up[n]); });
    // The keyhole.
    const hole = [[0.0085, 0.004], [0.004, 0.0105], [-0.004, 0.0105], [-0.0085, 0.004], [-0.0042, -0.004], [-0.0075, -0.021], [0.0075, -0.021], [0.0042, -0.004]], h0 = put(0, key - 0.004, HALF_T + 0.0085, 0, 0, 1, 2), hs = hole.map(([x, y]) => put(x, key + y, HALF_T + 0.0085, 0, 0, 1, 2));
    hs.forEach((a, i) => { const b = hs[(i + 1) % hs.length]; if (f > 0) idx.push(h0, a, b); else idx.push(h0, b, a); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  return g;
}
// (The board's: instanceColor is the knob's, `aPlate` its plate's. A clue's own: uniforms.)
export function knobMaterial(own = null, opts = {}) {
  const mat = new THREE.MeshPhongMaterial({ color: own?.knob ?? '#ffffff', specular: '#8a8272', shininess: 46, ...opts });
  mat.onBeforeCompile = (shader) => {
    if (own) shader.uniforms.uPlate = { value: new THREE.Color(own.plate) };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float aPart; ${own ? 'uniform vec3 uPlate;' : 'attribute vec3 aPlate;'} varying float vPart; varying vec3 vPlate; varying vec3 vKnobP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPart = aPart; vPlate = ${own ? 'uPlate' : 'aPlate'}; vKnobP = position;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart; varying vec3 vPlate; varying vec3 vKnobP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vPart > 1.5) diffuseColor.rgb = vec3(0.004); else if (vPart > 0.5) diffuseColor.rgb = vPlate;
        // Tarnish: dark in its corners, worn bright where it's held.
        float tarnish = 0.5 + 0.5 * sin(vKnobP.x * 210.0 + sin(vKnobP.y * 150.0) * 2.0) * sin(vKnobP.y * 130.0 + vKnobP.z * 90.0);
        diffuseColor.rgb *= vPart < 0.5 ? mix(0.6, 1.1, smoothstep(${(HALF_T + 0.02).toFixed(3)}, ${(KNOB_OUT - 0.01).toFixed(3)}, abs(vKnobP.z))) * (0.86 + 0.14 * tarnish) : 0.55 + 0.3 * tarnish;`)
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nif (vPart > 1.5) specularStrength = 0.0; else if (vPart > 0.5) specularStrength = 0.4;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.16;');
  };
  mat.customProgramCacheKey = () => `door-knob${own ? '-own' : ''}`;
  return mat;
}
export function knobsGeometry(n) { const g = knobGeometry(); g.setAttribute('aPlate', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); return g; }
export const setPlate = (g, i, l) => g.attributes.aPlate.setXYZ(i, ...vec(l.plate));
