// The Shambler (designer, 2026-12-02): it chases, Envelops, splits on three different elements, bursts after 12 (designer's numbers: 4 spaces, +1 every other turn).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState, edgeKey } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, doorElementHit, hurtMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, declareIntent, onPlayerEnters } from '../src/game/monsterTurn.js';
import { turnLimits } from '../src/game/combat.js';
import { gameDoorOverride } from '../src/game/doors.js';
import { shamblerNight, checkAllEnveloped, shamblers } from '../src/game/shambler.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';

// A long street (row 5) with a small building (x 5-7, y 2-4) whose door is at (6,4)|(6,5).
function setup(players = 2) {
  const g = new GridState(40, 10);
  for (let x = 0; x < 40; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(39, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (let y = 2; y < 5; y++) for (let x = 5; x < 8; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'hardwood' }, { silent: true });
  for (let x = 5; x < 8; x++) { g.setEdge('h', x, 2, 'wall'); g.setEdge('h', x, 5, x === 6 ? 'door' : 'wall'); }
  for (let y = 2; y < 5; y++) { g.setEdge('v', 5, y, 'wall'); g.setEdge('v', 8, y, 'wall'); }
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 9, config: { players, monster: 'none' } });
  const shambler = (x, y = 5) => {
    const m = { id: `m${state.monsters.length + 1}`, kind: 'shambler', pos: g.index(x, y), prev: -1, revealed: true };
    armMonster(m);
    state.monsters.push(m);
    return m;
  };
  const ctx = { state, log: () => {}, randInt: () => 3 };   // every die rolls 4
  const turn = (m) => {
    const events = [];
    board.grid.edgeOverride = gameDoorOverride(state, board);
    declareIntent(state, board, m, ctx, events);
    executeIntent(state, board, m, ctx, events);
    board.grid.edgeOverride = null;
    return events;
  };
  return { g, board, state, shambler, ctx, turn };
}
const at = (s, pl, x, y = 5) => { pl.pos = s.g.index(x, y); };

test('the card: no dice, no health or toughness, weak to every element', () => {
  const c = MONSTER_BY_ID.shambler;
  assert.equal(c.badge, 0);
  assert.equal(c.hp, null);
  assert.equal(c.toughness, null);
  assert.deepEqual(c.weakness.sort(), ['crystal', 'fire', 'holy', 'iron', 'salt', 'silver']);
  assert.deepEqual(c.evidence, { attack: 'M', observations: ['LH', 'BA', 'VN'], lair: 'IL' });
});

test('it chases the nearest investigator by walking distance: 4 spaces, then 1 more every other turn', () => {
  const s = setup();
  const [a, b] = s.state.players;
  at(s, a, 30); at(s, b, 38);
  const m = s.shambler(10);
  s.turn(m);
  assert.equal(m.pos, s.g.index(14, 5), '4 spaces toward the nearest');
  s.turn(m);
  assert.equal(m.pos, s.g.index(18, 5), 'then 4 again');
  s.turn(m);
  assert.equal(m.pos, s.g.index(23, 5), 'then 5');
  s.turn(m);
  assert.equal(m.pos, s.g.index(28, 5), 'then 5 again');
});

test('reaching an investigator Envelops them and ends its turn; they are carried, Encumbered, and untouchable', () => {
  const s = setup();
  const [a, b] = s.state.players;
  at(s, a, 13); at(s, b, 14);
  const m = s.shambler(10);
  const ev = s.turn(m);
  assert.equal(m.pos, s.g.index(13, 5), 'it stopped on the first one it reached');
  assert.equal(a.enveloped, m.id);
  assert.equal(b.enveloped ?? null, null);
  assert.ok(ev.some((e) => e.type === 'enveloped' && e.seat === 0));
  const lim = turnLimits(s.state, s.board, a);
  assert.equal(lim.dice, 1);
  assert.equal(lim.encumbered, true);
  assert.equal(a.injuries.P + a.injuries.M + a.injuries.S, 0, 'no damage');
  // Next turn it chases the other one, carrying the first.
  at(s, b, 30);
  s.turn(m);
  assert.equal(a.pos, m.pos, 'carried along');
});

test('walking into a Shambler Envelops you', () => {
  const s = setup();
  const [a] = s.state.players;
  const m = s.shambler(12);
  at(s, a, 12);
  onPlayerEnters(s.state, s.board, a, a.pos, s.ctx, []);
  assert.equal(a.enveloped, m.id);
});

test('three different elements release everyone inside beside it (outdoors first) and split it; the same element twice does not count', () => {
  const s = setup();
  const [a, b] = s.state.players;
  at(s, b, 30);
  const m = s.shambler(6);                     // right outside the building's door
  at(s, a, 6); m.inside = [0]; a.enveloped = m.id;
  const hit = (kind) => hurtMonster(s.state, s.board, m, 0, kind, () => 1, s.ctx, []);
  hit('iron'); hit('iron');
  assert.deepEqual(m.elementsHit, ['iron']);
  hit('silver');
  assert.equal(shamblers(s.state).length, 1);
  hit('fire');
  assert.equal(a.enveloped, null, 'released');
  assert.notEqual(a.pos, m.pos);
  assert.equal(s.g.cells[a.pos].area, 'outdoor', 'beside it, out in the street (not shut in the building)');
  const all = shamblers(s.state);
  assert.equal(all.length, 2, 'split in two');
  for (const x of all) { assert.equal(x.stunned, true); assert.deepEqual(x.elementsHit, []); assert.equal(x.speed, 4); }
  // Stunned: the next turn it does nothing; the one after, 4 spaces.
  const before = m.pos;
  s.turn(m);
  assert.equal(m.pos, before);
});

test('each Shambler keeps its own elements; at 8 there is no more splitting', () => {
  const s = setup();
  for (let k = 0; k < 8; k++) s.shambler(2 + k * 3);
  const m = s.state.monsters[0];
  for (const kind of ['iron', 'silver', 'fire']) hurtMonster(s.state, s.board, m, 0, kind, () => 1, s.ctx, []);
  assert.equal(shamblers(s.state).length, 8);
  assert.equal(m.stunned, true, 'still stunned and reset');
  assert.deepEqual(s.state.monsters[1].elementsHit ?? [], []);
});

test('an elemental door counts as an element; a blocked door stops it and it batters it', () => {
  const s = setup();
  const [a, b] = s.state.players;
  at(s, a, 6, 3);                               // inside the building
  at(s, b, 39, 4);
  const door = edgeKey('h', 6, 5);
  s.state.doors = { [door]: 'blocked' };
  s.state.doorElement = { [door]: ['silver'] };
  const m = s.shambler(3);                       // 3 spaces from the door, 4 to go: one left to batter it
  s.turn(m);
  assert.equal(m.pos, s.g.index(6, 5), 'it walked up to the door and stopped');
  assert.ok((s.state.doorHp?.[door] ?? 10) < 10, 'it batters the door');
  assert.deepEqual(m.elementsHit, ['silver'], 'the silver door counted');
  doorElementHit(s.state, s.board, m, door, s.ctx, []);
  assert.deepEqual(m.elementsHit, ['silver'], 'the same element again does not');
});

test('12 turns after midnight every Shambler bursts and the investigators win; everyone Enveloped is a loss', () => {
  const s = setup();
  s.shambler(5); s.shambler(20);
  const [a] = s.state.players;
  s.state.monsters[0].inside = [0]; a.enveloped = s.state.monsters[0].id;
  assert.equal(shamblerNight(s.state, s.board, 11, s.ctx, []), false);
  assert.equal(s.state.monsters[0].grown, 2, 'grown every 5 turns');
  assert.equal(shamblerNight(s.state, s.board, 12, s.ctx, []), true);
  assert.equal(s.state.won, true);
  assert.equal(s.state.monsters.length, 0);
  assert.equal(a.enveloped, null, 'everyone let out');

  const t = setup();
  const m = t.shambler(5);
  for (const pl of t.state.players) { pl.enveloped = m.id; (m.inside ??= []).push(pl.seat); }
  assert.equal(checkAllEnveloped(t.state, t.ctx, []), true);
  assert.equal(t.state.phase, 'over');
  assert.equal(t.state.allEnveloped, true);
  assert.ok(!t.state.won);
});

test('With 4 investigators it starts at 5 spaces and bursts at 14 turns, not 12', () => {
  const s = setup(4);
  const m = s.shambler(5);
  s.state.players.forEach((p, i) => { p.pos = s.g.index(30 + i, 5); });
  const from = m.pos;
  s.turn(m);
  assert.equal(m.pos - from, 5);
  assert.equal(shamblerNight(s.state, s.board, 12, s.ctx, []), false);
  assert.equal(shamblerNight(s.state, s.board, 14, s.ctx, []), true);
  assert.equal(s.state.won, true);
});
