// Roots Grown Overnight (designer, 2027-01-01: "treated in game just like the overgrown brambles event regarding movement penalties").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { shuffleMarkers, applyLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { revealEvidence } from '../src/game/mystery.js';
import { playerStepCost, monsterEnters, bramblesAt, hurtBrambles, BRAMBLE_HP } from '../src/game/eventPlay.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { reachable } from '../src/game/route.js';

const json = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const { seeds } = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.layouts.json', import.meta.url)));
function found(code = 'RF') {
  const grid = gridFromMap(json).grid;
  applyLayout(grid, shuffleMarkers(grid, seeds[0]).cells);
  const board = createBoard(grid), { state } = newGame(board, { seed: 5, config: { players: 2 } }), m = state.mystery;
  const cell = grid.cells.findIndex((c, i) => c.marker === 'investigation' && reachableFrom(state, board, i).length > 1);
  const log = [], ctx = { state, log: (s, t) => log.push(t), time: () => '9:00 PM', randInt: () => 0, label: () => 'there', cellLabel: (x, y) => `${x},${y}` };
  state.cur = 0; state.players[0].pos = cell;
  m.deck = [{ kind: 'observation', code }, { kind: 'observation', code: 'VN' }]; m.flipped = []; m.pendingReveal = { cell };
  revealEvidence(state, board, 0, ctx, []);
  return { grid, board, state, cell, log, ctx };
}
function reachableFrom(state, board, i) { const was = state.players[0].pos; state.players[0].pos = i; const r = [...reachable(state, board, 1).keys()]; state.players[0].pos = was; return r; }

test('found, it covers its space: whoever found it walks off freely, and entering it ends the movement', () => {
  const { board, state, cell, log } = found(), [h] = state.hazards;
  assert.equal(state.hazards.length, 1);
  assert.deepEqual([h.cell, h.roots, h.waitFor], [cell, true, 0]);
  assert.equal(playerStepCost(state, board, cell, 0), 1, 'the finder is not caught where they stand');
  assert.equal(playerStepCost(state, board, cell, 1), Infinity);
  assert.match(log.join(' '), /roots cover the space/);
  // Nothing lies beyond it.
  const beside = reachableFrom(state, board, cell).find((i) => i !== cell);
  state.cur = 1; state.players[1].pos = beside;
  assert.ok(reachable(state, board, 6).get(cell).end);
  assert.equal(found('VN').state.hazards.length, 0, 'no other clue does');
});

test('a monster is held up once and tears them apart; Fire and blades cut them down', () => {
  const a = found(), m = { id: 'm1', kind: 'werewolf', pos: a.cell };
  armMonster(m); a.state.monsters = [m];
  assert.equal(monsterEnters(a.state, a.board, m, a.cell, a.ctx, []).stop, true);
  assert.equal(a.state.hazards[0].used, true);
  assert.match(a.log.join(' '), /held up in the roots/);
  assert.equal(playerStepCost(a.state, a.board, a.cell, 1), 1);
  const b = found(), [h] = bramblesAt(b.state);
  assert.match(hurtBrambles(b.state, h, BRAMBLE_HP - 1, b.ctx, []), /roots are cut back/);
  assert.match(hurtBrambles(b.state, h, 1, b.ctx, []), /roots are cut down/);
  assert.equal(bramblesAt(b.state).length, 0);
  assert.ok(b.state.mystery.found.some((f) => f.code === 'RF'), 'it is still evidence');
});
