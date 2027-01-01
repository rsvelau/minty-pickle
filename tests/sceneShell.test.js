// A filmed room has a roof over it (src/render/sceneShell.js): from eye level, in every indoor space of every map, there is no
// sky above the walls; only the buildings meant to have high windows have them; and nothing of it is left afterwards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { gridFromMap } from '../src/core/mapFormat.js';
import { parseEdgeKey } from '../src/core/state.js';
import { BUILDING_TYPES, typeAt } from '../src/core/buildings.js';
import { m } from '../src/core/scale.js';

const ctx = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
const { ROOMS, createSceneShell, roomOf } = await import('../src/render/sceneShell.js');

const FLOOR = 0.06, WALL_T = 0.05, LOW = m(2.6);
const finish = { colour: '#888888', tex: 3 };
function shellOn(name) {
  const { grid } = gridFromMap(JSON.parse(readFileSync(new URL(`../src/maps/${name}.json`, import.meta.url))));
  const edges = [...grid.allEdges()].map(([k, type]) => {
    const { o, x, y } = parseEdgeKey(k), vertical = o === 'v';
    return { k, o, x, y, type, vertical, cx: vertical ? x - grid.cols / 2 : x - grid.cols / 2 + 0.5, cz: vertical ? y - grid.rows / 2 + 0.5 : y - grid.rows / 2, top: FLOOR + LOW, ends: [0, 0], neg: finish, pos: finish, end: finish, frame: '#222222' };
  });
  const looks = { edges, cells: new Map(), rev: 1 }, scene = new THREE.Scene(), toWorld = (x, y) => new THREE.Vector3(x - grid.cols / 2 + 0.5, 0, y - grid.rows / 2 + 0.5);
  const shell = createSceneShell({ scene, wallMat: new THREE.MeshBasicMaterial(), unitBox: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), grid, toWorld, cellLevel: () => 0, floor: FLOOR, wallT: WALL_T, walls: () => looks });
  return { grid, shell, looks, scene, root: scene.children[0], toWorld };
}

for (const name of ['hawthorn-bend', 'elderwood-manor', 'cape-lament']) {
  test(`${name}: no sky over the walls from anywhere indoors`, () => {
    const { grid, shell, root, toWorld } = shellOn(name), ray = new THREE.Raycaster(), from = new THREE.Vector3(), dir = new THREE.Vector3();
    const rooms = grid.cells.map((c, i) => i).filter((i) => grid.cells[i].area === 'indoor');
    assert.ok(rooms.length > 20);
    for (const i of rooms.filter((_, k) => k % 3 === 0)) {
      shell.enter(i); root.updateMatrixWorld(true);
      const { x, y } = grid.coords(i), p = toWorld(x, y), roof = shell.ceilingAt(i), hits = [];
      assert.ok(Math.abs(roof - FLOOR - m(roomOf(typeAt(grid, i)).h)) < 1e-9);
      for (let a = 0; a < 8; a++) for (const pitch of [0.25, 0.6, 1.1]) {
        const yaw = a * Math.PI / 4 + 0.13;
        from.set(p.x, FLOOR + m(1.6), p.z); dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
        // (The wall below 2.6 m is the board's own: a ray that leaves the building under it is no business of the shell's.)
        ray.set(from, dir); hits.length = 0;
        for (const o of root.children) (o.isInstancedMesh ? THREE.InstancedMesh : THREE.Mesh).prototype.raycast.call(o, ray, hits);
        if (hits.length) continue;
        let t = 0, out = false;
        for (; t < 40 && !out; t += 0.02) { const X = Math.floor(from.x + dir.x * t + grid.cols / 2), Y = Math.floor(from.z + dir.z * t + grid.rows / 2); out = !grid.inBounds(X, Y) || grid.cells[grid.index(X, Y)].area !== 'indoor'; }
        assert.ok(from.y + dir.y * (t - 0.06) < FLOOR + LOW + m(0.05), `${name} space ${i} (${typeAt(grid, i) ?? 'house'}), yaw ${yaw.toFixed(2)}, pitch ${pitch}: sky`);
      }
    }
  });
}

test('the ceilings: one storey for most, higher where the building is, high windows only in those', () => {
  for (const [id, r] of Object.entries(ROOMS)) {
    assert.ok(id === 'home' || BUILDING_TYPES[id], id);
    if (r.high) assert.ok(r.h >= 4.4, id); else assert.ok(r.h >= 3.2 && r.h <= 4.5, id);
  }
  assert.ok(ROOMS.church.h > ROOMS.library.h);
});

test('it is drawn again when the board is, and gone when the scene is', () => {
  const { grid, shell, looks, root } = shellOn('hawthorn-bend'), i = grid.cells.findIndex((c) => c.area === 'indoor');
  shell.enter(i); const first = root.children[0]; assert.ok(root.visible && first);
  assert.ok(root.children.every((o) => !o.castShadow) && root.children.length <= 9, `${root.children.length} draws`);
  shell.tick(); assert.equal(root.children[0], first);
  looks.rev++; shell.tick(); assert.notEqual(root.children[0], first);
  shell.leave(); assert.ok(!root.visible && !root.children.length); shell.tick(); assert.equal(root.children.length, 0);
  assert.equal(shell.ceilingAt(grid.cells.findIndex((c) => c.area !== 'indoor')), null);
});
