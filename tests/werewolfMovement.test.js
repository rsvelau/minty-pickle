// The werewolves (designer, 2026-12-06): all three leap through windows, in or out, straight across (never
// diagonally), and move at half speed indoors (each step onto an indoor space costs 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { parseAbility, previewRoute } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';

// A street 16×7; a house x 4-10, y 1-4, walled, with a window on its bottom wall at x 5 and a door at x 10.
function setup(kind) {
  const g = new GridState(16, 7);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (let y = 1; y < 5; y++) for (let x = 4; x < 11; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'house' }, { silent: true });
  for (let x = 4; x < 11; x++) { g.setEdge('h', x, 1, 'wall', { silent: true }); g.setEdge('h', x, 5, x === 5 ? 'window' : x === 10 ? 'door' : 'wall', { silent: true }); }
  for (let y = 1; y < 5; y++) { g.setEdge('v', 4, y, 'wall', { silent: true }); g.setEdge('v', 11, y, 'wall', { silent: true }); }
  g.apply(g.index(15, 6), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 2, config: { players: 1, monster: 'none' } });
  const m = { id: 'm1', kind, pos: g.index(5, 6), prev: -1, revealed: true };
  armMonster(m);
  state.monsters.push(m);
  const pursue = (n) => ({ name: 'Run', roll: 1, kind: 'none', ops: parseAbility(`Pursue (${n})`).ops });
  return { g, board, state, m, pl: state.players[0], pursue };
}

test('all three werewolves carry both rules', () => {
  for (const id of ['werewolf', 'malformed-werewolf', 'prime-werewolf']) {
    assert.ok(MONSTER_BY_ID[id].leapsWindows && MONSTER_BY_ID[id].halfIndoors, id);
  }
});

test('through the window and in, at half speed indoors', () => {
  const s = setup('werewolf');
  s.pl.pos = s.g.index(5, 1);                              // deep in the house, straight up from the window
  s.m.intents = [s.pursue(8)];
  const [r] = previewRoute(s.state, s.board, s.m);
  assert.equal(r.steps[0], s.g.index(5, 5), 'up to the window');
  assert.equal(r.steps[1], s.g.index(5, 4), 'through it');
  // 1 (outdoor) + 2 + 2 + 2 = 7 of 8: three indoor steps, the fourth would cost 9.
  assert.deepEqual(r.steps, [s.g.index(5, 5), s.g.index(5, 4), s.g.index(5, 3), s.g.index(5, 2)]);
});

test('and out the window again', () => {
  const s = setup('malformed-werewolf');
  s.m.pos = s.g.index(5, 3);
  s.pl.pos = s.g.index(5, 6);
  s.m.intents = [s.pursue(8)];
  const [r] = previewRoute(s.state, s.board, s.m);
  assert.deepEqual(r.steps.slice(0, 2), [s.g.index(5, 4), s.g.index(5, 5)]);
});

test('another monster (the Redcap) can\'t: it goes round by the door', () => {
  const s = setup('redcap');
  s.pl.pos = s.g.index(5, 1);
  s.m.intents = [s.pursue(20)];
  const [r] = previewRoute(s.state, s.board, s.m);
  assert.ok(!r.steps.includes(s.g.index(5, 4)) || r.steps.indexOf(s.g.index(5, 4)) > 5, 'not through the window');
  assert.ok(r.steps.includes(s.g.index(10, 4)), 'in by the door');
});
