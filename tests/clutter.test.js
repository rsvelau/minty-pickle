// Market clutter (core/clutter.js): realistic aisles, tills and produce on a sub-grid, and walking routes round
// them. The pieces may go anywhere in a blocked cell, but a walkable cell must stay walkable: every pawn's spot is
// on free floor and every step to a joined walkable neighbour has a route round the clutter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GridState } from '../src/core/state.js';
import { buildingCells } from '../src/core/buildings.js';
import { clutterOf, clutterPath, clutterSpot, isCluttered, N } from '../src/core/clutter.js';

const load = (name) => {
  const g = new GridState();
  g.load(g.parse(JSON.parse(fs.readFileSync(new URL(`../src/maps/${name}.json`, import.meta.url)))));
  return g;
};
// A W x H market with its door in the middle of the street side (south), on a street.
function market(W, H, { use = 'market' } = {}) {
  const g = new GridState(W + 4, H + 4);
  for (let x = 0; x < W + 4; x++) g.apply(g.index(x, H + 2), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (let y = 1; y <= H; y++) for (let x = 2; x < W + 2; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'hardwood', use }, { silent: true });
  for (let x = 2; x < W + 2; x++) { g.setEdge('h', x, 1, 'wall', { silent: true }); g.setEdge('h', x, H + 1, x === 2 + (W >> 1) ? 'door' : 'window', { silent: true }); }
  for (let y = 1; y <= H; y++) { g.setEdge('v', 2, y, 'wall', { silent: true }); g.setEdge('v', W + 2, y, 'wall', { silent: true }); }
  g.forgetDerived();
  return g;
}
const sub = (L, px, pz) => Math.floor(pz * N) * L.W + Math.floor(px * N);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every walkable cluttered cell: its spots on free floor, and a route from each spot to the same seat's spot in
// every walkable neighbour it can step to, never through a piece.
function checkWalkable(g) {
  const L = clutterOf(g);
  let routes = 0;
  for (const i of L.cells) {
    if (!g.cells[i].walkable) continue;
    const { x, y } = g.coords(i);
    for (let k = 0; k < 4; k++) {
      const [lx, lz] = clutterSpot(g, i, k);
      assert.equal(L.occ[sub(L, x + 0.5 + lx, y + 0.5 + lz)], 0, `seat ${k}'s spot in ${x},${y} is on free floor`);
    }
    assert.equal(L.occ[sub(L, x + 0.5, y + 0.5)], 0, 'the middle is free');
    for (const [dx, dy] of DIRS) {
      if (!g.canStep(x, y, dx, dy, () => true)) continue;
      const j = g.index(x + dx, y + dy);
      for (let k = 0; k < 4; k++) {
        const a = clutterSpot(g, i, k), b = clutterSpot(g, j, k) ?? [0.2, 0.2];
        const path = clutterPath(g, i, j, [x + 0.5 + a[0], y + 0.5 + a[1]], [x + dx + 0.5 + b[0], y + dy + 0.5 + b[1]]);
        assert.ok(path, `a route from ${x},${y} to ${x + dx},${y + dy} (seat ${k})`);
        // Walk it finely: never on a piece.
        for (let n = 1; n < path.length; n++) {
          const [p, q] = [path[n - 1], path[n]];
          const steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * N * 8) + 1;
          for (let s = 0; s <= steps; s++) {
            const f = s / steps, px = p[0] + (q[0] - p[0]) * f, pz = p[1] + (q[1] - p[1]) * f;
            assert.ok(L.occ[sub(L, px, pz)] <= 0, `route ${x},${y} -> ${x + dx},${y + dy} stays off the clutter`);
          }
        }
        routes++;
      }
    }
  }
  return routes;
}

test('the market is dressed: aisles, tills, produce, coolers and signs', () => {
  const g = market(5, 4);
  const L = clutterOf(g);
  assert.equal(L.cells.size, 20);
  const kinds = new Set(L.items.map((it) => it.kind.replace(/[ABC]$/, '')));
  for (const k of ['mkGondola', 'mkGondolaEnd', 'mkCheckout', 'mkProduceTable', 'mkCooler', 'mkWallShelf']) assert.ok(kinds.has(k), k);
  assert.ok(L.items.some((it) => it.kind.startsWith('mkBarrel')), 'fruit barrels');
  const signs = L.signs.map((s) => s.text);
  for (const t of ['1', 'PRODUCE', 'DAIRY']) assert.ok(signs.includes(t), t);
  assert.ok(L.signs.some((s) => s.sub), 'aisle signs name their aisle');
});

test('only markets are cluttered (for now)', () => {
  const g = market(4, 3, { use: 'library' });
  assert.equal(clutterOf(g).cells.size, 0);
  assert.equal(isCluttered(g, g.index(3, 2)), false);
  assert.equal(clutterPath(g, g.index(3, 2), g.index(4, 2), [3.3, 2.3], [4.3, 2.3]), null, 'walk straight elsewhere');
});

test('the same board always gets the same clutter', () => {
  const a = clutterOf(market(5, 4)), b = clutterOf(market(5, 4));
  assert.deepEqual(a.items.map((it) => [it.kind, it.subs]), b.items.map((it) => [it.kind, it.subs]));
});

test('walkable market cells stay walkable: spots on free floor, routes round the clutter', () => {
  for (const [w, h] of [[2, 2], [3, 2], [5, 4], [6, 3], [1, 4], [7, 5]]) assert.ok(checkWalkable(market(w, h)) > 0, `${w}x${h}`);
  for (const name of ['hawthorn-bend', 'elderwood-manor']) assert.ok(checkWalkable(load(name)) > 0, name);
});

test('blocked market cells are packed solid; their walkable neighbours still get through', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = market(5, 4);
    // Block a few cells (never all of one row, so the store stays one piece most of the time).
    let s = seed * 7919;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const cells = buildingCells(g, g.index(3, 2));
    for (let n = 0; n < 4; n++) g.apply(cells[Math.floor(rnd() * cells.length)], { walkable: false });
    g.forgetDerived();
    const L = clutterOf(g);
    for (const i of L.cells) {
      if (g.cells[i].walkable) continue;
      const { x, y } = g.coords(i);
      let free = 0;
      for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) if (L.occ[(y * N + j) * L.W + x * N + k] === 0) free++;
      assert.equal(free, 0, `blocked ${x},${y} is packed`);
    }
    checkWalkable(g);
  }
});

test('through a door the route passes the middle of the doorway', () => {
  const g = market(4, 3);
  const inside = g.index(4, 3), outside = g.index(4, 4);   // the door is at x = 4 on the south wall
  const path = clutterPath(g, inside, outside, [4.3, 3.3], [4.7, 4.7]);
  assert.ok(path.some(([px, pz]) => Math.abs(px - 4.5) < 1e-9 && Math.abs(pz - 4) < 1e-9));
});
