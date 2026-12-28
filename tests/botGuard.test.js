// How companions spend dice when it's dangerous (designer's playtest, 2026-12-28: white dice hoarded, then thrown away;
// blows that do nothing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const BLOW = { roll: 1, name: 'Blow', kind: 'physical', ops: [{ op: 'attack', dmg: { fixed: 9 } }] };
function beside(kind = 'redcap', pool = [3, 2]) {
  const board = createBoard(gridFromMap(MAP).grid), g = board.grid;
  const { state } = newGame(board, { seed: 6, startMode: 'midnight', config: { players: 1, monsterPick: kind } });
  applyAction(state, board, { type: 'roll', seat: 0 });
  const m = state.monsters[0], p = state.players[0], at = g.coords(p.pos);
  m.pos = g.cells.findIndex((c, i) => c.walkable && Math.abs(g.coords(i).x - at.x) + Math.abs(g.coords(i).y - at.y) === 1);
  m.intents = [BLOW]; m.danger = [0]; m.dangerTypes = { 0: ['P'] };
  p.inventory.equipment = [];
  state.pool = pool.map((v) => ({ kind: 'black', v })); state.slots = []; state.defSlots = []; p.defense = [];
  return { board, state, m, p };
}
const turn = ({ board, state }) => {
  const bot = makeBot(board), took = [];
  for (let k = 0; k < 80 && state.cur === 0 && state.phase === 'slotting'; k++) {
    const a = bot.act(publicState(state));
    if (!a) break;
    took.push(a);
    assert.ok(applyAction(state, board, a).ok, JSON.stringify(a));
  }
  return took;
};

test('a good die guards, and the white ones stay saved', () => {
  const w = beside('redcap', [6, 2]);
  w.p.white = 8;
  turn(w);
  assert.equal(w.p.white, 8);
  assert.equal(w.state.pool[w.state.defSlots[0]].v, 6);
});

test('with poor dice, white ones are rolled until one guards, and it does', () => {
  const w = beside('redcap', [1, 1]);
  w.p.white = 8;
  const rolls = turn(w).filter((a) => a.type === 'rollWhite').length;
  assert.ok(rolls >= 1);
  const guard = w.state.pool[w.state.defSlots[0]].v;
  assert.equal(guard, Math.max(...w.state.pool.filter((d) => !d.spent).map((d) => d.v)), 'the best die in hand is the guard');
  assert.ok(guard >= 4 || w.p.white === 0);
});

test('a blow that would do nothing isn’t struck', () => {
  const w = beside('pontianak', [5, 5]);
  w.m.trackDone = [0, 1]; w.m.weakHits = 3;   // no health, and both her interruptions spent
  w.p.inventory.equipment = [{ id: 'pipe-wrench', spent: [] }, { id: 'crowbar', spent: [] }];
  assert.equal(turn(w).filter((a) => a.type === 'use').length, 0);
});

test('about to search with white dice to spare: a guard first', () => {
  const w = beside('redcap', []);
  w.state.monsters = []; w.state.phase = 'asking'; w.state.ask = { i: w.p.pos };
  w.p.white = 6;
  const a = makeBot(w.board).act(publicState(w.state));
  assert.equal(a.type, 'rollWhite');
});

test('Doomed (a 6 guards as a 1): the bot settles on a guard, and its turn ends', () => {
  const w = beside('redcap', [6, 4]);
  w.p.injuries = { P: 0, M: 0, S: 1 };
  const took = turn(w);
  assert.ok(took.length < 20, `${took.length} actions`);
  assert.equal(w.state.pool[w.state.defSlots[0]].v, 4);
});

test('Reckless allows no Defense dice: the bot doesn’t try one', () => {
  const w = beside('redcap', [5, 4]);
  w.p.mindset = 'reckless'; w.p.white = 5;
  assert.equal(turn(w).filter((a) => a.type === 'slot' && a.to === 'defense').length, 0);
  assert.equal(w.p.white, 5);
});
