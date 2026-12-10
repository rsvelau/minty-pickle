// Wrecks lie across a road (designer, 2026-12-10). The school bus: its middle
// cell is road under the bus, joined to the streets on both sides, and stays blocked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState, streetMask, wreckRoadCells, wreckedCarFace } from '../src/core/state.js';

const put = (g, x, y, props) => g.apply(g.index(x, y), { area: 'outdoor', ...props }, { silent: true });

test('a bus along x has a north-south road under its middle cell that joins the street', () => {
  const g = new GridState(12, 12);
  for (let y = 0; y < 12; y++) put(g, 5, y, { sub: 'street' });
  for (const x of [4, 5, 6]) put(g, x, 6, { sub: 'schoolBus', walkable: false, facing: 0 });
  const roads = wreckRoadCells(g);
  assert.deepEqual([...roads.keys()], [g.index(5, 6)]);
  assert.equal(streetMask(g, 5, 6), 1 | 4);
  assert.equal(streetMask(g, 5, 5) & 4, 4, 'the street north joins the road under the bus');
  assert.equal(streetMask(g, 5, 7) & 1, 1, 'the street south joins it too');
  assert.equal(g.cells[g.index(5, 6)].walkable, false, 'the bus cell stays blocked');
  // The bus ends are verge, not road: nothing beside them joins them.
  assert.ok(!g.wreckRoads().has(g.index(4, 6)));
});

test('a bus along y lies on an east-west road; side streets stay closed to its ends', () => {
  const g = new GridState(12, 12);
  for (let x = 0; x < 12; x++) put(g, x, 5, { sub: 'street' });
  for (const y of [4, 5, 6]) put(g, 5, y, { sub: 'schoolBus', walkable: false, facing: 1 });
  put(g, 6, 4, { sub: 'street' });
  assert.equal(streetMask(g, 5, 5), 2 | 8);
  assert.equal(streetMask(g, 4, 5) & 2, 2);
  assert.equal(streetMask(g, 6, 4) & 8, 0, 'a street beside the bus end does not join the bus');
});

test('a wrecked car is road under the car, running across its facing, and walkable', () => {
  const g = new GridState(12, 12);
  for (let x = 0; x < 12; x++) put(g, x, 5, { sub: 'street' });
  put(g, 5, 5, { sub: 'wreckedCar', facing: 2 });   // nose south, off an east-west street
  assert.equal(streetMask(g, 5, 5), 2 | 8);
  assert.equal(streetMask(g, 4, 5) & 2, 2, 'the street west joins it');
  assert.equal(streetMask(g, 6, 5) & 8, 8, 'the street east joins it');
  assert.equal(g.cells[g.index(5, 5)].walkable, true, 'pawns stand behind the car');
  const h = new GridState(12, 12);
  put(h, 5, 5, { sub: 'wreckedCar', walkable: false, facing: 1 });
  assert.equal(streetMask(h, 5, 5), 1 | 4, 'a car facing east lies on a north-south road');
});

test('a wrecked car with no stored facing turns its nose away from the street', () => {
  const g = new GridState(12, 12);
  for (let y = 0; y < 12; y++) put(g, 5, y, { sub: 'street' });
  put(g, 5, 5, { sub: 'wreckedCar', walkable: false, facing: null });
  assert.equal(wreckedCarFace(g, 5, 5, null) % 2, 1);
  assert.equal(streetMask(g, 5, 5), 1 | 4);
});
