import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { shuffleMarkers, checkLayout, layoutRegions, mapWithLayout, applyLayout } from '../src/core/markerLayout.js';

const map = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url), 'utf8'));
const list = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.layouts.json', import.meta.url), 'utf8'));
const { grid } = gridFromMap(map);
const regions = layoutRegions(grid);
const tally = (g) => { const o = {}; g.cells.forEach((c) => { if (c.marker) o[c.marker] = (o[c.marker] ?? 0) + 1; }); return o; };

test('the default Hawthorn Bend layout keeps the layout rules', () => {
  assert.deepEqual(checkLayout(grid, regions), []);
  assert.ok(regions.buildings.length > 5 && regions.lockedRooms.length > 0);
});

test('the seed list is for this map and every listed seed still deals a good layout', () => {
  assert.equal(list.map, map.meta.id);
  assert.ok(list.seeds.length >= 500);
  assert.equal(new Set(list.seeds).size, list.seeds.length);
  for (const seed of list.seeds) assert.ok(shuffleMarkers(grid, seed).ok, `seed ${seed} no longer passes: rerun tools/markerSeeds.mjs`);
});

test('a layout moves the markers but keeps them, and keeps objectives and keys in their building', () => {
  for (const seed of list.seeds.slice(0, 40)) {
    const deal = shuffleMarkers(grid, seed);
    const g = gridFromMap(map).grid;
    applyLayout(g, deal.cells);
    assert.deepEqual(tally(g), tally(grid));
    assert.deepEqual(checkLayout(g), []);
    let same = 0;
    grid.cells.forEach((c, i) => { if (c.marker && g.cells[i].marker === c.marker) same++; });
    assert.ok(same < 30, `seed ${seed} left ${same} markers where they were`);
    // Every building's objectives and keys stay in it (same count, same sites).
    regions.buildings.forEach((b) => {
      for (const kind of ['objective', 'key']) {
        const before = b.filter((i) => grid.cells[i].marker === kind).map((i) => grid.cells[i].site ?? '').sort();
        const after = b.filter((i) => g.cells[i].marker === kind).map((i) => g.cells[i].site ?? '').sort();
        assert.deepEqual(after, before, `seed ${seed}: ${kind} markers left their building`);
      }
      assert.ok(b.some((i) => g.cells[i].marker), `seed ${seed}: a building without markers`);
    });
    regions.lockedRooms.forEach((r) => assert.ok(r.some((i) => g.cells[i].marker), `seed ${seed}: a locked room without markers`));
  }
});

test('the same seed always deals the same layout, and mapWithLayout gives a playable map file', () => {
  const a = [...shuffleMarkers(grid, list.seeds[3]).cells].sort((x, y) => x[0] - y[0]);
  const b = [...shuffleMarkers(grid, list.seeds[3]).cells].sort((x, y) => x[0] - y[0]);
  assert.deepEqual(a, b);
  const file = mapWithLayout(map, list.seeds[3]);
  assert.equal(file.meta.layout, list.seeds[3]);
  const g = gridFromMap(file).grid;
  assert.deepEqual(tally(g), tally(grid));
  assert.deepEqual(checkLayout(g), []);
});
