// The props made in Blender (public/models/props/pack-*.glb, by tools/blender/make_set_*.py): every one has a use, and
// stays inside docs/ASSET_BUDGET.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildKinds } from '../src/render/props.js';
import { BASE_PIECES } from '../src/render/factoryProps.js';

const models = new URL('../public/models/', import.meta.url);
const { pieces } = JSON.parse(readFileSync(new URL('manifest.json', models)));
const code = buildKinds();
// The pieces that aren't props: parts the landmarks, the clocktower and the Home Base are put together from.
const src = new URL('../src/render/', import.meta.url);
const drawing = readdirSync(src).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(f, src), 'utf8')).join('\n');
const used = (k) => BASE_PIECES.includes(k) || drawing.includes(`'${k}'`) || drawing.includes(`\`${k.slice(0, -1)}$`);

for (const [name, pack] of Object.entries(pieces)) {
  test(`pack ${name}: every piece is used, and inside the budget`, async () => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const url = new URL(pack.file, models), buf = readFileSync(url);
    assert.ok(statSync(url).size <= 1100 * 1024, `${statSync(url).size} bytes`);
    const gltf = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
    gltf.scene.updateMatrixWorld(true);
    const found = new Map();
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      let n = o; while (n && !pack.kinds.includes(n.name)) n = n.parent;
      assert.ok(n, `${o.name} isn't in the manifest`);
      found.set(n.name, (found.get(n.name) ?? 0) + (o.geometry.index ?? o.geometry.attributes.position).count / 3);
    });
    for (const kind of pack.kinds) {
      const tris = found.get(kind);
      assert.ok(tris, `${kind} is in the file`);
      assert.ok(code[kind] || used(kind), `${kind} is used`);
      if (name !== 'base' && name !== 'tower') assert.ok(tris <= 3300, `${kind}: ${tris} triangles`);
    }
  });
}

test('the Home Base has every piece its bays are made of', () => {
  for (const k of BASE_PIECES) assert.ok(pieces.base.kinds.includes(k), k);
  for (const k of pieces.base.kinds) assert.ok(BASE_PIECES.includes(k), `${k} is used`);
});

test('a .glb the host lacks is fetched as its wrapped .glb.json twin; a missing one still fails', async () => {
  const { fetchModel } = await import('../src/render/buildingModels.js');
  const asked = [];
  const host = (has) => async (u) => {
    asked.push(u.split('/').pop());
    return has.some((h) => u.endsWith(h)) ? { ok: true, json: async () => ({ glb: btoa('glTF') }) } : { ok: false, status: 404 };
  };
  const got = await fetchModel('props/x.glb', host(['x.glb.json']));
  assert.equal(new TextDecoder().decode(got), 'glTF');
  assert.deepEqual(asked, ['x.glb', 'x.glb.json']);
  await assert.rejects(fetchModel('props/y.glb', host([])));
});
