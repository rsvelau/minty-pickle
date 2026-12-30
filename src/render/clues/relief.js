// Sculpted ground for the clues (the evidence redesign, designer, 2026-12-29): a height field worked out in code, drawn
// as one low mesh wearing one baked texture. The mesh carries the big shapes (at most ~1,500 triangles); the texture,
// from the same heights at about 90 px a metre, carries the fine ones: colour with the shade in its hollows, the
// slope of every ridge (a normal map) and how wet each spot is, so wet mud glints under the moon and the flashlights.
//
// Its rim fades out (the one transparent layer a ground stain already is), so it has no edge on grass, sand or road.
//
// The board's ground slopes, and a space's tile is one flat quad between its corners: a mesh lifted by the terrain
// shader would sink into the tile or float. So these are laid on the tile on the CPU: drape() gives every vertex the
// ground under it (render/discoveries.js calls it once the clue is placed).
import * as THREE from 'three';

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const step = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

// Value noise, and a few octaves of it (each turned, so no grid shows), the same on every device.
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y, n = 3) => { let s = 0, a = 0.5, t = 0; const v = x * 0.8 - y * 0.6; y = x * 0.6 + y * 0.8; x = v; for (let k = 0; k < n; k++) { s += a * noise(x, y); t += a; const u = x * 1.62 - y * 1.2 + 17.1; y = x * 1.2 + y * 1.62 + 9.7; x = u; a *= 0.5; } return s / t; };

const toByte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
// Linear light to the texture's sRGB bytes.
const SRGB = Uint8Array.from({ length: 4096 }, (_, k) => { const x = k / 4095; return toByte(x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055); });
const srgb = (x) => SRGB[x <= 0 ? 0 : x >= 1 ? 4095 : (x * 4095) | 0];
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// Bake a patch `w` x `d` metres (x across, z toward the reader), centred on the origin:
//   sample(x, z)            { h, ... }: metres above the ground, and whatever `surface` wants to know of the spot
//   surface(x, z, s, dent)  s: that sample. Returns { c: [r, g, b] linear, wet: 0..1, a: 0..1 }; dent: how far below its surroundings (+) or
//                           above them (-) the spot is, in metres, for the shade in a hollow
//   beat                    { x, z, r, sample, surface, well(x, z) }: a round of ground that changes: `sample` and `surface` are
//                           the same ground before, `well` (0..1) the order in which it then fills. Baked beside the patch.
//   flood                   water can stand in it: `surface` also gives `flood`, 0..1, how soon it comes to a spot (0: never)
// Returns { map, normal, ... } for reliefMaterial, and `work`, which paints them a row at a time (work.next() until
// done; nothing shows before): a phone does it over many frames, so turning up a clue never stops the game.
export function bakeRelief({ w, d, sample, surface, beat = null, px = 512, flood = false }) {
  const s = px / w, main = Math.round(d * s), side = beat ? Math.ceil(beat.r * 2 * s) + 4 : 0, H = main + side;
  const map = new Uint8Array(px * H * 4), nor = new Uint8Array(px * H * 4);
  function* field(fn, surface, x0, z0, W, D, row, well) {
    const h = new Float32Array((W + 2) * (D + 2)), spots = new Array(h.length);
    for (let j = 0; j < D + 2; j++) {
      for (let i = 0; i < W + 2; i++) { const q = j * (W + 2) + i; spots[q] = fn(x0 + (i - 0.5) / s, z0 + (j - 0.5) / s); h[q] = spots[q].h; }
      yield;
    }
    // The height of the ground round about (two box blurs), for the shade in the hollows.
    const R = Math.max(2, Math.round(0.07 * s)), soft = blur(blur(h, W + 2, D + 2, R), W + 2, D + 2, R);
    for (let j = 0; j < D; j++) {
      for (let i = 0; i < W; i++) {
        const q = (j + 1) * (W + 2) + i + 1, o = ((row + j) * px + i) * 4, x = x0 + (i + 0.5) / s, z = z0 + (j + 0.5) / s;
        const gx = (h[q + 1] - h[q - 1]) * s / 2, gz = (h[q + W + 2] - h[q - W - 2]) * s / 2, l = Math.hypot(gx, gz, 1);
        const p = surface(x, z, spots[q], soft[q] - h[q]);
        map[o] = srgb(p.c[0]); map[o + 1] = srgb(p.c[1]); map[o + 2] = srgb(p.c[2]); map[o + 3] = toByte(well ? well(x, z) : p.a);
        nor[o] = toByte(0.5 - gx / l / 2); nor[o + 1] = toByte(0.5 - gz / l / 2); nor[o + 2] = toByte(flood ? p.flood : 0.5 + 0.5 / l); nor[o + 3] = toByte(p.wet);
      }
      yield;
    }
  }
  function* paint() {
    yield* field(sample, surface, -w / 2, -d / 2, px, main, 0, null);
    if (beat) yield* field(beat.sample, beat.surface, beat.x - beat.r - 2 / s, beat.z - beat.r - 2 / s, side, side, main, beat.well);
    baked.map.needsUpdate = baked.normal.needsUpdate = true;
  }
  const tex = (data, colour) => {
    const t = new THREE.DataTexture(data, px, H, THREE.RGBAFormat);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    return t;
  };
  const baked = {
    map: tex(map, true), normal: tex(nor, false), w, d, vMax: main / H, beat,
    // From a spot of the beat's round to the same spot in its picture from before.
    shift: beat ? new THREE.Vector2(-(beat.x - beat.r - 2 / s + w / 2) / w, (main - (beat.z - beat.r - 2 / s + d / 2) * s) / H) : new THREE.Vector2(),
  };
  baked.work = paint();
  return baked;
}
function blur(src, W, D, R) {
  const a = new Float32Array(src.length), b = new Float32Array(src.length), n = 2 * R + 1;
  for (let j = 0; j < D; j++) { let s = 0; for (let i = -R; i <= R; i++) s += src[j * W + Math.max(0, Math.min(W - 1, i))]; for (let i = 0; i < W; i++) { a[j * W + i] = s / n; s += src[j * W + Math.min(W - 1, i + R + 1)] - src[j * W + Math.max(0, i - R)]; } }
  for (let i = 0; i < W; i++) { let s = 0; for (let j = -R; j <= R; j++) s += a[Math.max(0, Math.min(D - 1, j)) * W + i]; for (let j = 0; j < D; j++) { b[j * W + i] = s / n; s += a[Math.min(D - 1, j + R + 1) * W + i] - a[Math.max(0, j - R) * W + i]; } }
  return b;
}

// The mesh: a grid of nx by nz over the patch, without the squares the rim has faded from (`alpha`), its corners on the
// heights. `aOpen` is how much higher the beat's round stood before. Or `xs`, `zs`: the grid's own lines, where it must
// step over something. `mirror`: the patch's mirror image in z (its material too).
export function reliefGeometry(baked, { nx, nz, xs, zs, sample, alpha, mirror = false }) {
  const { w, d, vMax, beat } = baked;
  xs ??= Array.from({ length: nx + 1 }, (_, i) => (i / nx - 0.5) * w); zs ??= Array.from({ length: nz + 1 }, (_, j) => (j / nz - 0.5) * d);
  nx = xs.length - 1; nz = zs.length - 1;
  const pos = [], uv = [], open = [], idx = [];
  const at = new Map(), corner = (i, j) => {
    const key = j * (nx + 1) + i;
    if (!at.has(key)) {
      const x = xs[i], z = zs[j], h = sample(x, z).h;
      at.set(key, pos.length / 3); pos.push(x, h, mirror ? -z : z); uv.push(x / w + 0.5, (z / d + 0.5) * vMax);
      open.push(beat && Math.hypot(x - beat.x, z - beat.z) < beat.r ? beat.sample(x, z).h - h : 0);
    }
    return at.get(key);
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2, hx = (xs[i + 1] - xs[i]) / 2, hz = (zs[j + 1] - zs[j]) / 2;
      if (![[0, 0], [-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].some(([a, b]) => alpha(cx + a, cz + b) > 0.01)) continue;
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), e = corner(i + 1, j + 1);
      if ((i + j) % 2) idx.push(a, c, b, b, c, e); else idx.push(a, c, e, a, e, b);
    }
  }
  if (mirror) idx.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));   // (the slopes are in the normal map)
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aOpen', new THREE.Float32BufferAttribute(open, 1));
  g.setIndex(idx);
  return g;
}

// Its material: wet where the bake says, a little of its own colour as glow (it must read on a dark street), and the
// beat: uShut 1 → 0 is the ground giving way, uWell 0 → 1 what wells up in it afterwards (`well`: its colour). `bare`:
// there is nothing but the clue's bare ground where the beat's mark isn't, so the mark fades out with uShut. `grow`: the
// ground gives way little by little as uWell goes 0 → 1, in the order `well` was baked with, and nothing wells up. `flood`: the colour of the water that stands in it, as high as
// uLevel says (0..1; baked with `flood`).
export function reliefMaterial(baked, { tint = '#ffffff', well = '#000000', lift = 0.3, shine = 0.6, bare = false, grow = false, mirror = false, flood = null } = {}) {
  const mat = new THREE.MeshPhongMaterial({ map: baked.map, normalMap: baked.normal, color: tint, specular: new THREE.Color('#d6d4cc').multiplyScalar(shine), shininess: 46, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });   // (a few millimetres off what it lies on: from afar, they would flicker)
  const u = { uShut: { value: 0 }, uWell: { value: 0 }, uWellCol: { value: new THREE.Color(well) }, uShift: { value: baked.shift },
    uBeat: { value: new THREE.Vector3(baked.beat ? baked.beat.x / baked.w + 0.5 : -9, baked.beat ? (baked.beat.z / baked.d + 0.5) * baked.vMax : -9, baked.beat?.r ?? 0.01) },
    uSize: { value: new THREE.Vector2(baked.w, baked.d / baked.vMax) }, uLift: { value: lift }, uBare: { value: bare ? 1 : 0 },
    uGrow: { value: grow ? 1 : 0 }, uMirror: { value: mirror ? -1 : 1 },
    uFlood: { value: flood ? 1 : 0 }, uLevel: { value: 0 }, uFloodCol: { value: new THREE.Color(flood ?? 0) },
    // Somebody's flashlight on it: where (metres from its middle, x and z), how strong; and the way to the lamp (x, z, up).
    uTorch: { value: new THREE.Vector3(0, 0, 0) }, uLamp: { value: new THREE.Vector3(0, 0, 1) } };
  mat.userData.beat = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aOpen;\nuniform float uShut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += aOpen * uShut;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uShut, uWell, uLift, uBare, uGrow, uMirror, uFlood, uLevel;\nuniform vec3 uFloodCol, uWellCol, uBeat, uTorch, uLamp;\nuniform vec2 uShift, uSize;\nfloat beatIn, beatWell, wetness, shutHere, water;')
      .replace('#include <map_fragment>', `
        beatIn = 1.0 - smoothstep(uBeat.z * 0.82, uBeat.z * 0.97, length((vMapUv - uBeat.xy) * uSize));
        vec4 reliefC = texture2D(map, vMapUv), reliefWas = texture2D(map, vMapUv + uShift);
        shutHere = max(uShut, uGrow * (1.0 - smoothstep(reliefWas.a, reliefWas.a + 0.03, uWell * 1.04)));
        beatWell = (1.0 - uGrow) * beatIn * smoothstep(1.0 - reliefWas.a, 1.12 - reliefWas.a, uWell * 1.12) * step(0.02, reliefWas.a);
        reliefC.rgb = mix(mix(reliefC.rgb, reliefWas.rgb, beatIn * shutHere), uWellCol, beatWell * 0.9);
        reliefC.a *= 1.0 - uBare * beatIn * shutHere * smoothstep(0.0, 0.03, reliefWas.a);
        diffuseColor *= reliefC;`)
      .replace('#include <specularmap_fragment>', `
        vec4 reliefN = mix(texture2D(normalMap, vNormalMapUv), texture2D(normalMap, vNormalMapUv + uShift), beatIn * shutHere);
        water = uFlood * smoothstep(1.0 - uLevel, 1.05 - uLevel, reliefN.z) * step(0.02, reliefN.z);
        diffuseColor = mix(diffuseColor, vec4(uFloodCol, max(diffuseColor.a, 0.9)), water * 0.9);
        wetness = max(max(reliefN.a, beatWell * 0.8), water * 0.95);
        float specularStrength = wetness * wetness * (1.0 - 0.55 * smoothstep(0.0, 0.04, diffuseColor.r - 3.0 * diffuseColor.g));`)
      // The patch lies in its own x-z plane: the slope is turned with it, no tangents needed.
      .replace('#include <normal_fragment_maps>', `
        vec3 rn = reliefN.xyz * 2.0 - 1.0;
        if (uFlood > 0.5) rn = mix(vec3(rn.xy, sqrt(max(0.01, 1.0 - dot(rn.xy, rn.xy)))), vec3(0.0, 0.0, 1.0), water);
        rn = normalize(rn);
        normal = normalize((viewMatrix * vec4(normalize(vReliefX * rn.x + vReliefZ * rn.y * uMirror + cross(vReliefZ, vReliefX) * rn.z), 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `
        if (uTorch.z > 0.0) {
          vec2 off = (vMapUv - 0.5) * uSize - uTorch.xy;
          float pool = uTorch.z * exp(-dot(off, off) * 2.6), face = max(0.0, dot(normalize(vec3(rn.xy * 1.6, rn.z)), uLamp));
          totalEmissiveRadiance += vec3(1.0, 0.90, 0.72) * pool * (diffuseColor.rgb * (0.25 + 1.5 * face * face) + 0.10 * wetness * wetness * smoothstep(0.55, 1.0, face));
        }
        totalEmissiveRadiance += diffuseColor.rgb * uLift * (1.0 + 0.9 * smoothstep(0.0, 0.05, diffuseColor.r - 3.0 * diffuseColor.g));   // (blood reads by night)
      `);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vReliefX, vReliefZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReliefX = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)); vReliefZ = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vReliefX, vReliefZ;');
  };
  mat.customProgramCacheKey = () => 'clue-relief';
  return mat;
}

// Lay a mesh on the ground it stands over: every vertex is raised by groundAt(world x, world z) (world units above the
// clue's own origin). Called again whenever the clue moves.
const v = new THREE.Vector3();
export function drape(mesh, groundAt) {
  const p = mesh.geometry.attributes.position;
  const base = mesh.userData.flat ??= Float32Array.from(p.array);
  mesh.updateWorldMatrix(true, false);
  const up = v.setFromMatrixScale(mesh.matrixWorld).y;
  for (let i = 0; i < p.count; i++) {
    v.set(base[i * 3], 0, base[i * 3 + 2]).applyMatrix4(mesh.matrixWorld);
    p.setY(i, base[i * 3 + 1] + groundAt(v.x, v.z) / up);
  }
  p.needsUpdate = true;
}
