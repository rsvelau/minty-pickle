// The buildings made in Blender: what's in the file is inside docs/ASSET_BUDGET.md, and it unpacks the way
// render/landmarks.js draws it (cells, front to +z, on its own footprint, signs readable when laid flipped).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { readBuilding, unmirrorText } from '../src/render/buildingModels.js';
import { LANDMARK_SUBS } from '../src/core/state.js';

const models = new URL('../public/models/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', models)));
const tris = (g) => g.attributes.position.count / 3;
async function open(sub) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const buf = readFileSync(new URL(manifest.buildings[sub], models));
  return readBuilding(await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), ''));
}

for (const sub of Object.keys(manifest.buildings)) {
  test(`${sub}: inside the budget, on its footprint`, async () => {
    const [w, d] = [...LANDMARK_SUBS[sub].footprint].sort((a, b) => b - a);
    const { plain } = await open(sub);
    const drawn = tris(plain.body) + (plain.glow ? tris(plain.glow) : 0);
    assert.ok(drawn <= 2500 * w * d, `${drawn} triangles`);
    assert.ok(tris(plain.shadow) <= drawn / 2, `shadow ${tris(plain.shadow)}`);
    assert.ok(statSync(new URL(manifest.buildings[sub], models)).size <= 151 * 1024);
    for (const g of [plain.body, plain.glow, plain.shadow]) {
      if (!g) continue;   // (nothing lit on it)
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      assert.ok(min.x >= -w / 2 && max.x <= w / 2 && min.z >= -d / 2 && max.z <= d / 2, `${JSON.stringify(g.boundingBox)} on ${w} x ${d}`);
      assert.ok(min.y >= -0.01);
    }
    assert.ok(plain.body.attributes.normal && plain.body.attributes.color && (!plain.glow || plain.glow.attributes.color));
  });
}

test('the diner laid flipped: only its lettering changes, and nothing is lost', async () => {
  const { plain, make } = await open('diner');
  const flipped = make(true);
  const a = plain.glow.attributes.position, b = flipped.glow.attributes.position;
  assert.equal(a.count, b.count);
  let moved = 0;
  for (let i = 0; i < a.count; i++) {
    if (Math.abs(a.getX(i) - b.getX(i)) > 1e-4) moved++;
  }
  assert.ok(moved > 500 && moved < a.count * 0.8, `${moved} of ${a.count} moved`);
});

test('unmirrorText turns a triangle over inside its sign, still facing the same way', () => {
  const tri = new Float32Array([1, 0, 0, 2, 0, 0, 1, 1, 0]);
  assert.deepEqual([...unmirrorText(tri, [[1, 0, 0, 4, 1, 0]])], [4, 0, 0, 4, 1, 0, 3, 0, 0]);
  assert.deepEqual([...unmirrorText(tri, [[5, 0, 0, 6, 1, 0]])], [...tri]);
});
