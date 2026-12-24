// Figures through the ground: for every clip an investigator can play (its own and the shared skill-clip library),
// pose it at 30 moments and find how far the lowest point of the body goes below where it stands at rest (the soles
// in the rest pose). The ground is the rest pose's lowest point: a clip that goes deeper than that sinks into the road.
//
//   node tools/sink_check.mjs [who=mikey|all|monsters|monster:<id>] [min cm=1]
// LIB=investigators/event-clips-8.glb: only that library's clips, and how high off the ground each one gets too.
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createCharacters, LIBRARY } from '../src/render/characters.js';

const [whoArg = 'mikey', minArg = '1'] = process.argv.slice(2);
const MIN = Number(minArg);
const root = new URL('../public/models/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
async function buf(p) {   // (textures out: node has no image decoder)
  const b = await readFile(new URL(p, root));
  const len = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  for (const m of json.materials ?? []) {
    if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
    delete m.normalTexture; delete m.emissiveTexture; delete m.occlusionTexture;
  }
  delete json.textures; delete json.images; delete json.samplers;
  let text = Buffer.from(JSON.stringify(json), 'utf8');
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const rest = b.subarray(20 + len), head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + text.length + rest.length, 8);
  head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([head, text, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}
// `monster:<id>` checks a monster figure (its own clips only).
const fileOf = (w) => (w.startsWith('monster:') ? manifest.monsters[w.slice(8)] : manifest.investigators[w]?.file ?? manifest.investigators[w]);
const keyOf = (w) => (w.startsWith('monster:') ? w.slice(8) : `inv:${w}`);
const whos = whoArg === 'all' ? Object.keys(manifest.investigators) : whoArg === 'monsters' ? Object.keys(manifest.monsters).map((k) => `monster:${k}`) : whoArg.split(',');
const warn = console.warn; console.warn = () => {}; const err = console.error; console.error = () => {};
const chars = createCharacters({ base: '/' });
await chars.fromBuffer(LIBRARY, await buf(process.env.LIB ?? manifest.skillClips));
const only = process.env.LIB ? new Set(chars.templateOf(LIBRARY).animations.map((a) => a.name)) : null;
console.warn = warn; console.error = err;

const v = new THREE.Vector3();
for (const who of whos) {
  console.warn = () => {}; console.error = () => {};
  await chars.fromBuffer(keyOf(who), await buf(fileOf(who)));
  console.warn = warn; console.error = err;
  const ch = chars.make(keyOf(who), { keepStatic: true });
  const scene = new THREE.Scene(); scene.add(ch.root);
  const M = 1 / ch.model.scale.x;   // cells -> metres
  const meshes = [];
  ch.model.traverse((o) => { if (o.isSkinnedMesh && o.name !== 'shadow' && o.parent?.name !== 'shadow') meshes.push(o); });
  const lowest = () => {
    scene.updateMatrixWorld(true);
    let lo = Infinity, bone = '';
    for (const s of meshes) {
      s.skeleton.update();
      const si = s.geometry.attributes.skinIndex, sw = s.geometry.attributes.skinWeight;
      for (let i = 0; i < s.geometry.attributes.position.count; i++) {
        s.getVertexPosition(i, v); s.localToWorld(v);
        if (v.y < lo) { lo = v.y; let best = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k; bone = s.skeleton.bones[si.getComponent(i, best)]?.name ?? ''; }
      }
    }
    return [lo * M * 100, bone];
  };
  ch.mixer.stopAllAction(); ch.mixer.update(0);
  const [soles] = lowest();
  const ground = soles > 5 ? 0 : soles;   // one that hovers at rest is measured from the road itself
  const found = [];
  for (const [name, action] of Object.entries(ch.actions)) {
    if (only && !only.has(name)) continue;
    ch.mixer.stopAllAction();
    action.reset(); action.setEffectiveWeight(1); action.play();
    const dur = action.getClip().duration;
    let deep = 0, at = 0, bone = '', high = 0, when = 0;
    for (let k = 0; k <= 30; k++) {
      action.time = (dur * k) / 30; ch.mixer.update(0);
      const [y, b] = lowest();
      if (ground - y > deep) { deep = ground - y; at = action.time; bone = b; }
      if (y - ground > high) { high = y - ground; when = action.time; }
    }
    if (only && high >= MIN) found.push(`  ${high.toFixed(1).padStart(5)} cm  ${name.padEnd(16)} at ${when.toFixed(2)}/${dur.toFixed(2)} s  (off the ground)`);
    if (deep >= MIN) found.push(`  ${deep.toFixed(1).padStart(5)} cm  ${name.padEnd(16)} at ${at.toFixed(2)}/${dur.toFixed(2)} s  (${bone})`);
  }
  found.sort((a, b) => parseFloat(b) - parseFloat(a));
  console.log(`${who}: rest soles at ${soles.toFixed(1)} cm, ${Object.keys(ch.actions).length} clips, ${found.length} below by ${MIN} cm or more`);
  if (found.length) console.log(found.join('\n'));
}
