// Markers in sight (src/game/sight.js): line of sight, the team's shared memory, the switch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, migrateState } from '../src/game/rules.js';
import { canSee, lookAround, lookAtCells, markerKnown, sightOn } from '../src/game/sight.js';

// An open 12 x 8 lot of street; a wall line, a door and a window down x = 6; a blocked building at (3, 1).
function lot() {
  const g = new GridState(12, 8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(11, 7), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (let y = 0; y < 8; y++) g.setEdge('v', 6, y, y === 3 ? 'door' : y === 5 ? 'window' : 'wall');
  g.apply(g.index(3, 1), { area: 'outdoor', sub: 'forest', walkable: false }, { silent: true });
  return g;
}

test('line of sight: open ground, walls, doors and windows, blocked spaces', () => {
  const g = lot();
  assert.ok(canSee(g, g.index(0, 0), g.index(5, 7)), 'far across open ground');
  assert.ok(!canSee(g, g.index(2, 0), g.index(9, 0)), 'not through a wall');
  assert.ok(canSee(g, g.index(5, 3), g.index(10, 3)), 'through an open doorway');
  assert.ok(canSee(g, g.index(4, 5), g.index(9, 5)), 'through a window');
  assert.ok(!canSee(g, g.index(1, 1), g.index(5, 1)), 'not past a blocked space');
  assert.ok(canSee(g, g.index(1, 1), g.index(3, 1)), 'a blocked space itself can be seen');
  g.setEdge('v', 6, 3, 'boardedDoor');
  assert.ok(!canSee(g, g.index(5, 3), g.index(10, 3)), 'a boarded-up door is a wall');
});

test('the team remembers: a marker seen once stays known; Objective markers are never hidden', () => {
  const g = lot();
  g.apply(g.index(9, 1), { marker: 'investigation' }, { silent: true });
  g.apply(g.index(8, 6), { marker: 'whiteDice' }, { silent: true });
  g.apply(g.index(9, 6), { marker: 'objective' }, { silent: true });
  const board = createBoard(g);
  const state = { players: [], seenMarkers: [] };
  assert.deepEqual(lookAround(state, board, [g.index(2, 1)]), [], 'all behind the wall');
  assert.deepEqual(lookAround(state, board, [g.index(5, 3)]).sort(), [g.index(9, 1), g.index(8, 6)].sort(), 'through the door');
  assert.deepEqual(lookAround(state, board, [g.index(0, 0)]), [], 'nothing new');
  assert.ok(markerKnown(state, g.index(9, 1), 'investigation'));
  assert.ok(markerKnown(state, g.index(9, 6), 'objective'), 'objective markers keep their own rules');
  state.markerSight = false;
  assert.ok(!sightOn(state) && markerKnown({ ...state, seenMarkers: [] }, g.index(9, 1), 'investigation'), 'switched off: everything shows');
});

test('in a game: the start sees what it can; walking reveals; the switch; old saves show everything', () => {
  const g = lot();
  g.apply(g.index(9, 1), { marker: 'investigation' }, { silent: true });
  const board = createBoard(g);
  const { state, events } = newGame(board, { seed: 2, config: { players: 1 } });
  assert.ok(Array.isArray(state.seenMarkers));
  assert.ok(state.seenMarkers.includes(g.index(9, 1)) === events.some((e) => e.type === 'sighted'));
  assert.ok(applyAction(state, board, { type: 'setting', key: 'markerSight', value: false, seat: 0 }).ok);
  assert.equal(state.markerSight, false);
  const old = structuredClone(state); delete old.seenMarkers; delete old.markerSight;
  assert.equal(migrateState(old).markerSight, false, 'a game saved before: every marker stays shown');
});

test('a shut door blocks the view: locked (until a key opens it), nailed shut; an open one does not', () => {
  const g = lot();
  g.setEdge('v', 6, 3, 'lockedDoor');
  const a = g.index(5, 3), b = g.index(10, 3);
  assert.ok(!canSee(g, a, b), 'a locked door is shut');
  assert.ok(canSee(g, a, b, (k) => k === 'v6,3'), 'a key has opened it');
  g.setEdge('v', 6, 3, 'door');
  assert.ok(canSee(g, a, b), 'a plain door stands open');
  g.edgeOverride = (k, t) => (k === 'v6,3' ? 'wall' : t);   // nailed shut by an event (rules set this while they run)
  assert.ok(!canSee(g, a, b), 'nailed shut');
  g.edgeOverride = null;
});

test('the team remembers the spaces it has seen (the map darkens the rest)', () => {
  const g = lot();
  const board = createBoard(g);
  const state = { players: [], seenCells: [] };
  const first = lookAtCells(state, board, [g.index(2, 1)]);
  assert.ok(first.includes(g.index(0, 7)) && !first.includes(g.index(9, 1)), 'this side of the wall only');
  assert.ok(!first.includes(g.index(3, 1)), 'blocked spaces are not kept: the map does not draw them');
  lookAtCells(state, board, [{ cell: g.index(5, 3), range: 3 }]);
  assert.ok(state.seenCells.includes(g.index(8, 3)) && !state.seenCells.includes(g.index(9, 3)), 'through the door, as far as they can see');
  assert.equal(new Set(state.seenCells).size, state.seenCells.length, 'each kept once');
  const old = { players: [] };
  assert.deepEqual(lookAtCells(old, board, [0]), []);
  assert.equal(old.seenCells, undefined, 'a game saved before is not tracked');
  const { state: game } = newGame(board, { seed: 2, config: { players: 1 } });
  assert.ok(game.seenCells.includes(game.players[0].pos), 'a new game knows what is in sight of the start');
});
