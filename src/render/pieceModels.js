// Props and furniture made in Blender (tools/blender/set_kit.py), in packs: one .glb a family, one mesh a kind, each
// taking the place of the code-built prop of the same name (render/props.js buildKinds). public/models/manifest.json:
//   "pieces": { "market": { "file": "props/pack-market.glb", "kinds": ["mkCart", ...] } }
// A pack is fetched the first time a board has one of its kinds; the code-built ones stand there meanwhile (and in the
// tests, where there's no page). What glows is in the same mesh, marked by the attribute `aGlow` (one draw call a kind):
// pieceMaterial() draws it unlit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fetchModel, modelManifest, readBuilding } from './buildingModels.js';

const loaded = new Map();     // kind -> { geo, cast }
const pending = new Map();    // pack -> Promise<bool>

// The kind's model { geo (cells, front to +z; position, normal, color, aGlow), cast }, or null while there is none.
export const piecesLoaded = () => loaded.size;
export const pieceModel = (kind) => loaded.get(kind) ?? null;

// A parsed pack -> Map kind -> { geo, cast }.
export function readPack(gltf) {
  const out = new Map();
  for (const node of [...gltf.scene.children]) {
    const holder = new THREE.Group();
    holder.add(node);
    const { plain, extras } = readBuilding({ scene: holder });
    const geos = [];
    for (const [geo, lit] of [[plain.body, 0], [plain.glow, 1]]) {
      if (!geo) continue;
      const n = geo.attributes.position.count;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(lit), 1));
      geos.push(geo);
    }
    const geo = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    out.set(node.name, { geo, cast: extras.cast !== 0 });
  }
  return out;
}

// Fetch the packs these kinds come in, those not asked for before. `done` is called once for each pack that arrives.
export function wantPieces(kinds, done, { fetchFn = globalThis.fetch } = {}) {
  if (typeof document === 'undefined') return;
  modelManifest(fetchFn).then((man) => {
    for (const [pack, { file, kinds: has }] of Object.entries(man.pieces ?? {})) {
      if (!has.some((k) => kinds.has(k)) || has.every((k) => loaded.has(k))) continue;
      if (!pending.has(pack)) {
        pending.set(pack, (async () => {
          try {
            const loader = new GLTFLoader();
            loader.setMeshoptDecoder(MeshoptDecoder);
            for (const [k, v] of readPack(await loader.parseAsync(await fetchModel(file, fetchFn), ''))) loaded.set(k, v);
            return true;
          } catch (err) { console.warn(`Pieces ${pack} didn't load; keeping the built-in ones.`, err); return false; }
        })());
      }
      pending.get(pack).then((ok) => { if (ok) done(pack); });
    }
  }).catch((err) => console.warn('No list of pieces; keeping the built-in ones.', err));
}

// All of these kinds loaded? Or a promise of it: for what a landmark is put together from.
export const piecesHere = (kinds) => kinds.every((k) => loaded.has(k));
export function piecesFor(kinds) {
  if (piecesHere(kinds)) return Promise.resolve(true);
  return new Promise((ok) => { wantPieces(new Set(kinds), () => { if (piecesHere(kinds)) ok(true); }); });
}

// The lit material all pieces share: vertex colours, their own normals, and aGlow drawn at full brightness whatever the
// moon does. `extend`: for the terrain and the midnight flicker (part 'emissive').
export function pieceMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;\ndiffuseColor.rgb *= 1.0 - vGlow;');
  };
  mat.customProgramCacheKey = () => 'pieces';
  return mat;
}
