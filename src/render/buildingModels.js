// Premade buildings made in Blender (docs/ASSET_BUDGET.md): public/models/manifest.json lists them by tile,
//   "buildings": { "diner": "props/diner.glb" }
// and render/landmarks.js draws each in place of its code-built one once it has loaded. Fetched the first time a board
// has that building, then kept: every copy shares its geometry.
//
// A file is packed by tools/blender/meshopt_glb.mjs --building: `<name>` (vertex colours; its emissive material is the
// glow) and `shadow` (an unseen stand-in that casts), in metres, facing +X, no normals. Here it's unpacked into cells,
// facing +z as the code-built ones do, with normals made: smooth across edges flatter than `crease`.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { m } from '../core/scale.js';
import { base64Buffer } from './characters.js';

const FRONT = new THREE.Matrix4().makeRotationY(-Math.PI / 2);   // +x (the models) to +z (the board's buildings)
const loaded = new Map();     // sub -> { plain, flipped (made when first asked for), make }
const pending = new Map();    // sub -> Promise<bool>
let manifest = null;

const base = () => `${((typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './').replace(/\/?$/, '/')}models/`;

// One mesh's triangles, loose, in metres, turned to the front: { position, color }.
function unpack(mesh) {
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const src = geo.attributes.position, n = src.count, position = new Float32Array(n * 3);
  const v = new THREE.Vector3(), mat = new THREE.Matrix4().multiplyMatrices(FRONT, mesh.matrixWorld);
  for (let i = 0; i < n; i++) v.fromBufferAttribute(src, i).applyMatrix4(mat).toArray(position, i * 3);
  const col = geo.attributes.color;
  if (!col) return { position, color: null };
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    color[i * 3] = col.getX(i) ** 2; color[i * 3 + 1] = col.getY(i) ** 2; color[i * 3 + 2] = col.getZ(i) ** 2;
  }
  return { position, color };
}

// A building laid flipped is drawn mirrored (scale.x = -1). Its lettering would read backwards, so in that copy every
// triangle of a text box is mirrored once more, about the middle of its sign. Boxes: [x0, y0, z0, x1, y1, z1], metres.
export function unmirrorText(position, boxes) {
  const out = position.slice();
  for (let t = 0; t < out.length; t += 9) {
    const box = boxes.find((b) => {
      for (let i = t; i < t + 9; i += 3) for (let c = 0; c < 3; c++) if (position[i + c] < b[c] || position[i + c] > b[c + 3]) return false;
      return true;
    });
    if (!box) continue;
    const mid = box[0] + box[3];
    for (let i = t; i < t + 9; i += 3) out[i] = mid - position[i];
    for (let c = 0; c < 3; c++) [out[t + 3 + c], out[t + 6 + c]] = [out[t + 6 + c], out[t + 3 + c]];   // its front stays its front
  }
  return out;
}

// Blender's text boxes (x to the front, y to the right, z up) in the board's axes (x right, y up, z to the front).
const turnBox = ([x0, y0, z0, x1, y1, z1]) => [y0, z0, x0, y1, z1, x1].map((v, i) => v + (i < 3 ? -0.003 : 0.003));   // (and the packing's rounding)

// A parsed .glb -> { plain, flipped() }, each { body, glow, shadow } of BufferGeometry in cells.
export function readBuilding(gltf) {
  gltf.scene.updateMatrixWorld(true);
  const raw = { body: null, glow: null, shadow: null };
  let extras = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const holder = o.name.startsWith('shadow') || o.parent?.name === 'shadow' ? 'shadow' : null;
    const e = o.material?.emissive;
    raw[holder ?? (e && e.r + e.g + e.b > 0 ? 'glow' : 'body')] = unpack(o);
    if (!holder) extras = { ...extras, ...o.parent?.userData, ...o.userData };
  });
  let boxes = [];
  try { boxes = JSON.parse(extras.text_boxes ?? '[]').map(turnBox); } catch { /* no lettering */ }
  const crease = THREE.MathUtils.degToRad(extras.crease ?? 33);
  const make = (flip) => Object.fromEntries(Object.entries(raw).map(([part, r]) => {
    if (!r) return [part, null];
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(flip && part !== 'shadow' ? unmirrorText(r.position, boxes) : r.position.slice(), 3));
    if (r.color) geo.setAttribute('color', new THREE.BufferAttribute(r.color, 3));
    if (part === 'body') geo = toCreasedNormals(geo, crease);
    geo.scale(m(1), m(1), m(1));
    return [part, geo];
  }));
  let halos = [];   // the soft glows round it: [colour, metres across, strength, [x, y, z] metres]
  try { halos = JSON.parse(extras.halos ?? '[]'); } catch { /* none */ }
  return { make, plain: Object.assign(make(false), { halos }), flipped: null, extras };
}

// The list of models (once), and one model's bytes.
export const modelManifest = (fetchFn = globalThis.fetch) => (manifest ??= fetchFn(`${base()}manifest.json`).then((r) => (r.ok ? r.json() : {})));
export async function fetchModel(file, fetchFn = globalThis.fetch) {
  const res = await fetchFn(base() + file);
  // (The manifest names a .glb this host doesn't have: try its wrapped twin.)
  if (!res.ok && file.endsWith('.glb')) return fetchModel(`${file}.json`, fetchFn);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // (A .json file is a model wrapped as { "glb": base64 }, for hosts that won't serve .glb: as in characters.js.)
  return file.endsWith('.json') ? base64Buffer((await res.json()).glb) : res.arrayBuffer();
}

// Fetch a building's model (once): a promise of true when buildingModel(sub) has it, false when there's none. null
// where there's no page to load it for (the tests).
export function wantBuilding(sub, { fetchFn = globalThis.fetch } = {}) {
  if (typeof document === 'undefined') return null;
  if (pending.has(sub)) return pending.get(sub);
  const job = (async () => {
    try {
      const file = (await modelManifest(fetchFn)).buildings?.[sub];
      if (!file) return false;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loaded.set(sub, readBuilding(await loader.parseAsync(await fetchModel(file, fetchFn), '')));
      return true;
    } catch (err) { console.warn(`Building ${sub} didn't load; keeping the built-in one.`, err); return false; }
  })();
  pending.set(sub, job);
  return job;
}

// The model's geometry, or null while there is none.
export function buildingModel(sub, flip = false) {
  const b = loaded.get(sub);
  if (!b) return null;
  if (!flip) return b.plain;
  return (b.flipped ??= Object.assign(b.make(true), { halos: b.plain.halos }));
}
