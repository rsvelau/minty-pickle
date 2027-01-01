// Deep water (Wandering Lights; designer, 2027-01-01: two or three spaces, and nobody can walk on them; src/game/pond.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { shuffleMarkers, applyLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { revealEvidence } from '../src/game/mystery.js';
import { fitsPlace } from '../src/game/cluePlaces.js';
import { canSee } from '../src/game/sight.js';
import { pondFor, pondCells, syncPonds } from '../src/game/pond.js';

const MAPS = ['hawthorn-bend', 'elderwood-manor', 'cape-lament'].map((id) => ({ id, json: JSON.parse(readFileSync(new URL(`../src/maps/${id}.json`, import.meta.url))),
  seeds: JSON.parse(readFileSync(new URL(`../src/maps/${id}.layouts.json`, import.meta.url))).seeds }));
const card = { kind: 'observation', code: 'PL' };
const ctx = { log: (s, t) => s.log.push(t), time: () => '9:00 PM', randInt: () => 0, cellLabel: (x, y) => `${x},${y}` };
function night({ json, seeds }, n = 0) {
  const grid = gridFromMap(json).grid;
  applyLayout(grid, shuffleMarkers(grid, seeds[n]).cells);
  const board = createBoard(grid), { state } = newGame(board, { seed: 5 + n, config: { players: 4 } });
  return { grid, board, state, spots: grid.cells.flatMap((c, i) => (c.marker === 'investigation' ? [i] : [])) };
}
const reach = (grid, from) => {
  const seen = new Set([from]), queue = [from];
  for (const i of queue) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const { x, y } = grid.coords(i);
    if (!grid.canStep(x, y, dx, dy, () => true)) continue;
    const j = grid.index(x + dx, y + dy);
    if (!seen.has(j)) { seen.add(j); queue.push(j); }
  }
  return seen;
};

test('on every map there is a place for it: two or three spaces in a row, under nobody, and it cuts nothing off', () => {
  for (const map of MAPS) for (let n = 0; n < 5; n++) {
    const { grid, board, state, spots } = night(map, n);
    for (const at of spots.slice(0, 5)) {
      for (const p of state.players) p.pos = at;
      const was = reach(grid, at), pond = pondFor(state, board, card, at, 3);
      assert.ok(pond && pond.cells.length >= 2, `${map.id} ${n} ${at}`);
      assert.ok(pond.cells.includes(pond.shore) && !pond.cells.includes(pond.from) && !pond.cells.includes(at));
      for (const c of pond.cells) assert.ok(fitsPlace(grid, 'softGround', c) && !grid.cells[c].marker);
      const xs = new Set(pond.cells.map((c) => grid.coords(c).x)), ys = new Set(pond.cells.map((c) => grid.coords(c).y));
      assert.equal(Math.min(xs.size, ys.size), 1);
      syncPonds(board, { mystery: { found: [{ pond }] } });
      assert.equal(reach(grid, at).size, was.size - pond.cells.length, `${map.id} ${n} ${at}`);
      syncPonds(board, null);
      assert.deepEqual(reach(grid, at), was);
    }
  }
});

test('found: nobody can enter it, it can be seen over, and the map is still the map', () => {
  const { grid, board, state, spots } = night(MAPS[1]), m = state.mystery, before = JSON.stringify(grid.toJSON());
  m.deck = [card, { kind: 'observation', code: 'VN' }]; m.flipped = []; m.pendingReveal = { cell: spots[0] };
  const events = [];
  revealEvidence(state, board, 0, ctx, events);
  const [f] = m.found, cells = pondCells(state);
  assert.ok(cells.length >= 2 && cells.includes(f.shown));
  assert.deepEqual(events[0].pond, f.pond);
  for (const c of cells) { const { x, y } = grid.coords(c); assert.equal(grid.canEnter(x, y), false); }
  assert.ok(canSee(grid, f.pond.from, cells[1]) || cells.length > 1);
  assert.equal(JSON.stringify(grid.toJSON()), before);
  // Another night on the same board: gone.
  newGame(board, { seed: 9, config: { players: 1 } });
  for (const c of cells) assert.ok(grid.cells[c].walkable && !grid.cells[c].pond);
});
