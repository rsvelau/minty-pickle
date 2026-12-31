import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as THREE from 'three';
import { createCharacters, LIBRARY, SOCKET_SCALE } from '../src/render/characters.js';
import { KIT } from '../src/render/handProps.js';

const root = new URL('../public/models/', import.meta.url);
// A model's bytes without its textures (node has no image decoder).
async function shapes(p) {
  const b = await readFile(new URL(p, root)), len = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + len).toString());
  for (const m of json.materials ?? []) { delete m.pbrMetallicRoughness?.baseColorTexture; delete m.pbrMetallicRoughness?.metallicRoughnessTexture; delete m.normalTexture; delete m.emissiveTexture; delete m.occlusionTexture; }
  delete json.textures; delete json.images; delete json.samplers;
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const rest = b.subarray(20 + len), head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([head, text, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
const chars = createCharacters({ base: '/' });
const quiet = async (fn) => { const { warn, error } = console; console.warn = console.error = () => {}; try { return await fn(); } finally { Object.assign(console, { warn, error }); } };
await quiet(async () => {
  await chars.fromBuffer(LIBRARY, await shapes(manifest.skillClips));
  await chars.fromBuffer(`prop:${KIT}`, await shapes(manifest.props[KIT]));
});
const load = (id) => quiet(async () => { await chars.fromBuffer(`inv:${id}`, await shapes(manifest.investigators[id]?.file ?? `investigators/${id}.glb`)); return chars.templateOf(`inv:${id}`).scene; });

test('every investigator has hands of a person\'s size, with three joints to a finger', async () => {
  const ids = (await readdir(new URL('investigators/', root))).filter((f) => f.endsWith('.glb') && !/clips/.test(f)).map((f) => f.slice(0, -4));
  assert.ok(ids.length > 80);
  for (const id of ids) {
    const scene = await load(id), v = new THREE.Vector3();
    scene.updateMatrixWorld(true);
    const hips = scene.getObjectByName('hips').getWorldPosition(new THREE.Vector3()).y;
    for (const side of ['L', 'R']) {
      const hand = scene.getObjectByName(`hand_${side}`), inv = hand.matrixWorld.clone().invert(), seen = new Set();
      let long = 0;
      scene.traverse((o) => {
        if (!o.isSkinnedMesh || o.name === 'shadow' || o.parent?.name === 'shadow') return;
        const { skinIndex, skinWeight, position } = o.geometry.attributes;
        for (let k = 0; k < position.count; k++) for (let c = 0; c < 2; c++) {
          const b = skinWeight.getComponent(k, c) > 0 && o.skeleton.bones[skinIndex.getComponent(k, c)];
          if (!b || !new RegExp(`^finger_._._${side}$`).test(b.name)) continue;
          seen.add(b.name); long = Math.max(long, v.fromBufferAttribute(position, k).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[o.skeleton.bones.indexOf(hand)]).applyMatrix4(hand.matrixWorld).applyMatrix4(inv).y);
        }
      });
      // A person's hand is 10.8% of their height, and the hips stand at 53% of it.
      assert.ok(long / hips > 0.19 && long / hips < 0.215, `${id} ${side}: ${(long / hips).toFixed(3)} of the hips' height`);
      assert.ok(seen.size === 15, `${id} ${side}: ${seen.size} joints`);
    }
  }
});

test('a hand closes round what it holds, which stays the way the clip has it; let go, it opens', async () => {
  await load('mikey');
  const bare = chars.make('inv:mikey', { keepStatic: true }), ch = chars.make('inv:mikey', { keepStatic: true });
  const scene = new THREE.Scene(); scene.add(bare.root, ch.root);
  const part = chars.propPart(KIT, 'bat'), holder = new THREE.Group();
  holder.scale.setScalar(SOCKET_SCALE); holder.add(part); ch.socket('socket_hand_R').add(holder);
  const fist = (c) => [0, 1, 2, 3].reduce((s, f) => s + [0, 1, 2].reduce((q, j) => q + 2 * Math.acos(Math.min(1, Math.abs(c.model.getObjectByName(`finger_${f}_${j}_R`).quaternion.w))), 0), 0) / 4;
  const at = (c, name) => { c.root.updateMatrixWorld(true); const o = c.socket(name); return [o.getWorldPosition(new THREE.Vector3()), o.getWorldQuaternion(new THREE.Quaternion())]; };
  bare.wrists = [];
  for (const c of [bare, ch]) { c.play('Swing_1H'); for (let k = 0; k < 24; k++) c.update(1 / 60); }
  const [p0, q0] = at(bare, 'socket_hand_R'), [p1, q1] = at(ch, 'socket_hand_R');
  assert.ok(q0.angleTo(q1) < 0.01, 'held the way it was');
  assert.ok(p0.distanceTo(p1) / ch.model.scale.x < 0.02, 'and where it was');
  assert.ok(fist(ch) > 2.2, `closed: ${fist(ch)}`);
  holder.removeFromParent();
  for (let k = 0; k < 60; k++) ch.update(1 / 60);
  assert.ok(fist(ch) < 1.6, `open: ${fist(ch)}`);
});

test('standing still, nothing drifts', async () => {
  await load('mikey');
  const ch = chars.make('inv:mikey', { keepStatic: true });
  ch.actions.Idle.timeScale = 0;
  for (let k = 0; k < 30; k++) ch.update(1 / 60);
  const upper = ch.model.getObjectByName('upperarm_R').quaternion.clone();
  for (let k = 0; k < 120; k++) ch.update(1 / 60);
  assert.ok(ch.model.getObjectByName('upperarm_R').quaternion.angleTo(upper) < 1e-3);
});
