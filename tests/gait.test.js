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

// The monsters' (tools/blender/monster_gait.py). Floaters, the crab, the hopping Jiangshi and the limping Malformed
// Werewolf go their own ways.
const OWN_WAY = new Set(['jiangshi', 'malformed-werewolf', 'ahool']);
test('every monster on two or four legs walks and runs on planted feet', async () => {
  const chars = createCharacters({ base: '/' });
  let seen = 0;
  for (const [id, entry] of Object.entries(manifest.monsters)) {
    if (OWN_WAY.has(id)) continue;
    const key = `monster:${id}`;
    await chars.fromBuffer(key, await noTextures(new URL(entry.file ?? entry, root)));
    const ch = chars.make(key, { keepStatic: true }), get = (n) => ch.model.getObjectByName(n);
    if (!get('foot_L') || !get('thigh_L')) continue;
    seen++;
    const M = ch.model.scale.x, four = !get('toe_L'), cycles = four ? 2 : 1;
    // [bone, when it lands in Walk, in Run]
    const feet = four ? [['foot_L', 0, 0], ['foot_R', 0.5, 0.92], ['hand_L', 0.75, 0.5], ['hand_R', 0.25, 0.42]] : [['toe_L', 0, 0], ['toe_R', 0.5, 0.5]];
    for (const [k, clip, stride, stance] of [[0, 'Walk', ch.stride, four ? 0.46 : 0.48], [1, 'Run', ch.strideRun, four ? 0.2 : 0.34]]) {
      const a = ch.actions[clip], T = a.getClip().duration, N = 48;
      ch.mixer.stopAllAction(); a.reset().play();
      const names = [...feet.map((f) => f[0]), 'thigh_L', 'thigh_R', 'head'];
      const pose = Array.from({ length: N }, (_, i) => {
        a.time = (T * i) / N / cycles; ch.mixer.update(0); ch.root.updateMatrixWorld(true);
        return Object.fromEntries(names.map((n) => [n, { p: get(n).getWorldPosition(new THREE.Vector3()).divideScalar(M), q: get(n).getWorldQuaternion(new THREE.Quaternion()) }]));
      });
      const size = pose[0].head.p.y;
      for (const [bone, ...lands] of feet) {
        const run = [];
        for (let u = four ? 0.04 : 0.08; u <= stance; u += 1 / N) run.push([u, pose[Math.round((lands[k] + u) * N) % N][bone]]);
        // What it turns on: the spot of the sole (or hoof) that keeps its place best.
        const mid = run[run.length >> 1][1];
        let slip = Infinity;
        for (let d = four ? -0.1 : 0; d <= (four ? 0.3 : 0); d += 0.02) {
          const at = new THREE.Vector3(0, four ? -mid.p.y : 0, d).applyQuaternion(mid.q.clone().invert());
          const z = run.map(([u, b]) => at.clone().applyQuaternion(b.q).add(b.p).z + (u * stride) / cycles);
          slip = Math.min(slip, Math.max(...z) - Math.min(...z));
        }
        assert.ok(slip < 0.03 * Math.max(1, size), `${id} ${clip}: ${bone} slides ${(slip * 100).toFixed(1)} cm`);
      }
      if (!four) {
        assert.ok(pose[0].thigh_L.p.z > pose[0].thigh_R.p.z, `${id} ${clip}: the hip goes with the leading leg`);
        const xs = pose.map((q) => q.head.p.x), sway = Math.max(...xs) - Math.min(...xs);
        assert.ok(sway < 0.05 * Math.max(1, size), `${id} ${clip}: the head sways ${(sway * 100).toFixed(1)} cm`);
      }
    }
  }
  assert.ok(seen > 30, `${seen} seen`);
});
