// The investigators' Walk and Run (tools/blender/gait.py), as the game plays them: planted feet ride the ground,
// the body turns the right way over them, and nobody waddles (2026-12-23).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createCharacters } from '../src/render/characters.js';

const root = new URL(process.env.MODELS_DIR ? `file://${process.env.MODELS_DIR}/` : '../public/models/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('../public/models/manifest.json', import.meta.url), 'utf8'));

async function noTextures(url) {   // node can't decode a texture
  const b = await readFile(url), len = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  for (const m of json.materials ?? []) delete m.pbrMetallicRoughness?.baseColorTexture;
  delete json.textures; delete json.images; delete json.samplers;
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const head = Buffer.from(b.subarray(0, 20)), rest = b.subarray(20 + len);
  head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12);
  const out = Buffer.concat([head, text, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

test('every investigator walks and runs on planted feet, turning the right way, the head steady', async () => {
  const chars = createCharacters({ base: '/' });
  for (const [id, entry] of Object.entries(manifest.investigators)) {
    const key = `inv:${id}`;
    await chars.fromBuffer(key, await noTextures(new URL(entry.file ?? entry, root)));
    const ch = chars.make(key, { keepStatic: true });
    const M = ch.model.scale.x, at = (n) => ch.model.getObjectByName(n).getWorldPosition(new THREE.Vector3()).divideScalar(M);
    for (const [clip, stride, stance] of [['Walk', ch.stride, 0.5], ['Run', ch.strideRun, 0.34]]) {
      const a = ch.actions[clip], T = a.getClip().duration, N = 48;
      ch.mixer.stopAllAction(); a.reset().play();
      const pose = Array.from({ length: N }, (_, i) => {
        a.time = (T * i) / N; ch.mixer.update(0); ch.root.updateMatrixWorld(true);
        return Object.fromEntries(['toe_L', 'toe_R', 'thigh_L', 'thigh_R', 'upperarm_L', 'upperarm_R', 'head'].map((n) => [n, at(n)]));
      });
      // The figure faces +Z, its left at +X. Phase 0: the left foot lands; 0.5: the right.
      for (const [s, from] of [['L', 0], ['R', 0.5]]) {
        const ground = [];
        for (let u = 0.08; u <= stance; u += 1 / N) ground.push(pose[Math.round((from + u) * N) % N][`toe_${s}`].z + u * stride);
        const slip = Math.max(...ground) - Math.min(...ground);
        assert.ok(slip < 0.035, `${id} ${clip}: foot ${s} slides ${(slip * 100).toFixed(1)} cm`);
      }
      const p = pose[0];
      assert.ok(p.toe_L.z > p.toe_R.z, `${id} ${clip}: the left foot leads at 0`);
      assert.ok(p.thigh_L.z > p.thigh_R.z, `${id} ${clip}: the hip goes with the leading leg`);
      assert.ok(p.upperarm_L.z < p.upperarm_R.z, `${id} ${clip}: the shoulders turn against it`);
      const xs = pose.map((q) => q.head.x), sway = Math.max(...xs) - Math.min(...xs);
      assert.ok(sway < 0.05, `${id} ${clip}: the head sways ${(sway * 100).toFixed(1)} cm`);
    }
  }
});
