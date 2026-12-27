// The Hidebehind (designer, 2026-12-27): ★★, the lumberjacks' beast that is always behind you (game/hidebehind.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, refreshThreat, declareIntent } from '../src/game/monsterTurn.js';
import { litAt } from '../src/game/light.js';
import { turnLimits } from '../src/game/combat.js';
import { scriptOf } from '../src/game/objectives/scripts.js';
import { skillStatus } from '../src/game/skills.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { flanked, chooseMark, hidebehindStatus } from '../src/game/hidebehind.js';

const H = MONSTER_BY_ID.hidebehind;

function setup({ at = [2, 4], ps = [[10, 4], [16, 4], [17, 4]], lit = [], die = 3, mark } = {}) {
  const g = new GridState(20, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  g.cells.forEach((_, i) => { board.light[i] = lit.includes(g.coords(i).x) ? 1 : 0; });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'hidebehind', pos: g.index(...at), prev: -1, revealed: true, ...(mark !== undefined ? { markSeat: mark } : {}) };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  if (mark === undefined) chooseMark(state, board, monster);
  const turn = (name) => {
    const a = H.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]);
  const tough = () => { refreshThreat(state, board); return toughnessOf(monster); };
  return { g, board, state, monster, ctx, turn, hits, tough, P: state.players };
}

test('the card: 20 health, toughness 4, 1 die, ★★, Physical, weak to fire; every ability is played', () => {
  assert.deepEqual([H.hp, H.toughness, H.badge, H.stars], [20, 4, 1, 2]);
  assert.deepEqual(H.weakness, ['fire']);
  for (const a of H.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT.hidebehind.says[a.name], a.name); }
  assert.deepEqual(parseAbility(H.abilities[0].text).ops.map((o) => o.op), ['behind', 'attack']);
});

test('toughness 6 hidden; 1 on a lit space with investigators on two opposite sides, both within 2', () => {
  const s = setup({ at: [5, 4], ps: [[4, 4], [7, 4]], lit: [5] });
  assert.equal(s.tough(), 1);
  s.board.light[s.monster.pos] = 0;
  assert.equal(s.tough(), 6, 'in the dark');
  s.board.light[s.monster.pos] = 1;
  s.P[1].pos = s.g.index(8, 4);
  assert.equal(s.tough(), 6, 'too far off');
  s.P[1].pos = s.g.index(4, 5);
  assert.equal(s.tough(), 6, 'the same side');
  s.P[1].pos = s.g.index(6, 3);
  assert.equal(s.tough(), 1, 'round the corner from opposite: 135° is enough');
  s.P[1].pos = s.g.index(5, 3);
  assert.equal(flanked(s.state, s.board, s.monster.pos), false, 'a right angle is not');
  s.tough();
  assert.match(hidebehindStatus(s.state, s.monster), /Hidden · marked/);
});

test('its mark: the farthest from the others; kept until they are down or someone else is more alone', () => {
  const s = setup();
  assert.equal(s.monster.markSeat, 0);
  s.P[0].pos = s.g.index(16, 5); s.P[1].pos = s.g.index(16, 4); s.P[2].pos = s.g.index(17, 4);
  assert.equal(chooseMark(s.state, s.board, s.monster), null, 'all as close: it keeps its mark');
  assert.equal(s.monster.markSeat, 0);
  s.P[2].pos = s.g.index(8, 4);
  assert.match(chooseMark(s.state, s.board, s.monster), /marked/);
  assert.equal(s.monster.markSeat, 2);
  s.P[2].dead = true;
  refreshThreat(s.state, s.board);
  assert.notEqual(s.monster.markSeat, 2);
});

test('it marks someone as it declares', () => {
  const s = setup();
  delete s.monster.markSeat;
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.monster.markSeat, 0);
});

test('At Your Back: past everyone nearer, to the side of its mark away from the team', () => {
  const s = setup({ at: [4, 4], ps: [[10, 4], [7, 4], [6, 4]], mark: 0 });
  const ev = s.turn('At Your Back');
  assert.deepEqual(s.hits(ev), [[0, 5]], 'only its mark');
  assert.equal(s.g.coords(s.monster.pos).x, 11);
});

test('Drag Off: through Defense, it carries them 3 spaces away from the team; blocked, it does not', () => {
  const s = setup({ at: [9, 4], ps: [[10, 4], [16, 4], [17, 4]], mark: 0 });
  s.turn('Drag Off');
  const gap = (a, b) => Math.abs(s.g.coords(a).x - s.g.coords(b).x) + Math.abs(s.g.coords(a).y - s.g.coords(b).y);
  assert.equal(gap(s.P[0].pos, s.g.index(10, 4)), 3);
  assert.equal(gap(s.P[0].pos, s.monster.pos), 1, 'it goes with them');
  const b = setup({ at: [9, 4], ps: [[10, 4], [16, 4], [17, 4]], mark: 0 });
  b.P[0].defense = [{ v: 6 }];
  b.turn('Drag Off');
  assert.equal(b.P[0].pos, b.g.index(10, 4));
  const c = setup({ at: [9, 4], ps: [[10, 4], [16, 4], [17, 4]], mark: 0 });
  c.turn('At Your Back');
  assert.equal(c.P[0].pos, c.g.index(10, 4), 'At Your Back drags no one');
});

test('Not There: it ends in the dark, away from everyone', () => {
  const s = setup({ at: [12, 4], ps: [[14, 4]], lit: [6, 7, 8, 11, 12, 13] });
  s.turn('Not There');
  assert.equal(litAt(s.state, s.board, s.monster.pos), false);
  assert.ok(s.g.coords(s.monster.pos).x <= 10);
});

test('Whiskey: one bottle at the Bar; drunk, it lets go and marks another, for this round and the next; 1 die fewer once', () => {
  assert.deepEqual(scriptOf('hidebehind').needs, ['bar']);
  assert.ok(scriptOf('hidebehind').steps[0].unique);
  const s = setup();
  assert.match(applyAction(s.state, s.board, { type: 'drink' }).error, /whiskey/);
  s.P[0].carry = [{ item: 'whiskey' }];
  assert.ok(skillStatus(s.state, s.board, s.P[0]).some((e) => e.item === 'drink' && e.status === 'now'));
  const dice = turnLimits(s.state, s.board, s.P[0]).dice;
  assert.ok(applyAction(s.state, s.board, { type: 'drink' }).ok);
  assert.equal(s.P[0].carry.length, 0);
  assert.notEqual(s.monster.markSeat, 0);
  assert.equal(turnLimits(s.state, s.board, s.P[0]).dice, dice - 1);
  applyAction(s.state, s.board, { type: 'roll' });
  assert.equal(s.state.pool.length, dice - 1);
  assert.equal(turnLimits(s.state, s.board, s.P[0]).dice, dice, 'the next roll only');
  s.state.round += 1;
  chooseMark(s.state, s.board, s.monster);
  assert.notEqual(s.monster.markSeat, 0, 'the next round too');
  s.state.round += 1;
  s.P[0].pos = s.g.index(1, 1);
  chooseMark(s.state, s.board, s.monster);
  assert.equal(s.monster.markSeat, 0);
});

test('with everyone smelling of drink it has no mark, and strikes no one', () => {
  const s = setup({ at: [9, 4], ps: [[10, 4]] });
  s.P[0].whiskeyUntil = s.state.round + 1;
  chooseMark(s.state, s.board, s.monster);
  assert.equal(s.monster.markSeat, undefined);
  assert.deepEqual(s.hits(s.turn('At Your Back')), []);
});
