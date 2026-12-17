// The Pishtaco (designer, 2026-12-15): ★★★, a Physical plain Kill. Render drains black dice into jars of tallow at its
// Lair, the jars heal it until they're empty (and the die is gone), the team burns them at its Lair, and Sleeping
// Powder takes away Defense for a turn (game/pishtaco.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { turnLimits } from '../src/game/combat.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { skillStatus } from '../src/game/skills.js';
import { drain, feedOnTallow, burnError, burnNeedFor } from '../src/game/pishtaco.js';

const PI = MONSTER_BY_ID.pishtaco;

function setup({ at = [5, 4], ps = [[6, 4], [9, 4], [14, 4]], die = 3, lair = [2, 2] } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  const monster = { id: 'm1', kind: 'pishtaco', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  state.mystery = { spawnCell: g.index(...lair) };
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (...names) => {
    monster.intents = names.map((name) => {
      const a = PI.abilities.find((x) => x.name === name);
      return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, turn, pool, ctx, P: state.players };
}

test('the card: 22 health, toughness 4, 2 dice, ★★★; Physical, weak to fire and iron; not a raider', () => {
  assert.deepEqual([PI.hp, PI.toughness, PI.badge, PI.stars], [22, 4, 2, 3]);
  assert.deepEqual(PI.weakness, ['fire', 'iron']);
  assert.match(PI.objective, /^Kill/);
  assert.ok(!RAIDERS.includes(PI));
  assert.equal(MONSTER_TEXT.pishtaco.track.length, PI.weaknessTrack.length);
  for (const a of PI.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Physical, A Hollow Shape, Machinery Gone Wrong, A Wall of Missing Posters, Unsettling Room', () => {
  assert.deepEqual(PI.evidence, { attack: 'P', observations: ['HL', 'SM', 'VN'], lair: 'UR' });
  assert.ok(PI.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== PI) assert.notEqual(key(c.evidence), key(PI.evidence), c.name);
});

test('Render: a blow through Defense drains a black die and leaves a jar; a blocked one drains nothing; cap 2', () => {
  const s = setup({ die: 3 });
  s.P[0].bonusDefense = [{ v: 20, label: 'test' }];
  s.turn('Cleaver');
  assert.equal(s.P[0].drained ?? 0, 0);
  assert.equal(s.state.tallow?.length ?? 0, 0);
  delete s.P[0].bonusDefense;
  s.turn('Cleaver');
  assert.equal(s.P[0].drained, 1);
  assert.deepEqual(s.state.tallow, [{ seat: 0, left: 6 }]);
  const before = turnLimits(s.state, s.board, s.P[1]).dice;
  assert.equal(turnLimits(s.state, s.board, s.P[0]).dice, before - 1);
  drain(s.state, s.monster, s.P[0]);
  assert.equal(drain(s.state, s.monster, s.P[0]), null, 'at most 2');
  assert.equal(s.P[0].drained, 2);
  assert.equal(s.state.tallow.length, 2);
});

test('Render never leaves fewer than one black die', () => {
  const s = setup();
  s.state.blackCount = 2;
  s.P[0].drained = 2;
  assert.equal(turnLimits(s.state, s.board, s.P[0]).dice, 1);
});

test('the tallow heals it, oldest jar first; an emptied jar is gone and its die with it', () => {
  const s = setup();
  s.state.tallow = [{ seat: 0, left: 3 }, { seat: 1, left: 6 }];
  s.P[0].drained = 1; s.P[1].drained = 1;
  s.monster.hp = s.monster.maxHp - 10;
  let r = feedOnTallow(s.state, s.monster);
  assert.equal(r.healed, 4);
  assert.deepEqual(s.state.tallow, [{ seat: 0, left: 1 }, { seat: 1, left: 4 }]);
  r = feedOnTallow(s.state, s.monster);
  assert.equal(r.healed, 3);
  assert.deepEqual(s.state.tallow, [{ seat: 1, left: 2 }]);
  assert.equal(s.P[0].drained, 1, 'the die is lost for the night');
  s.monster.hp = s.monster.maxHp;
  r = feedOnTallow(s.state, s.monster);
  assert.equal(r.healed, 0, 'unhurt: it keeps the jar');
  assert.deepEqual(s.state.tallow, [{ seat: 1, left: 2 }]);
});

test('burning the tallow: on or beside its Lair, a die of your Alchemy need (any with fire); the dice come back', () => {
  const s = setup({ ps: [[2, 3], [9, 4], [14, 4]] });
  s.state.tallow = [{ seat: 0, left: 6 }, { seat: 1, left: 4 }];
  s.P[0].drained = 1; s.P[1].drained = 1;
  assert.match(burnError(s.state, s.board, s.P[1], 6), /Lair/);
  const need = burnNeedFor(s.state, s.P[0]);
  assert.ok(need > 1);
  s.pool(0, [need - 1, need]);
  const row = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'burn');
  assert.equal(row.status, 'now');
  assert.equal(row.action.die, 1);
  const hp = s.monster.hp;
  const r = applyAction(s.state, s.board, row.action);
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.hp, hp - 4, '2 jars: 4 damage through toughness 4');
  assert.deepEqual(s.state.tallow, []);
  assert.equal(s.P[0].drained, 0);
  assert.equal(s.P[1].drained, 0);
});

test('Sleeping Powder: the one it strikes gets no Defense slots on their next turn', () => {
  const s = setup();
  s.P[0].bonusDefense = [{ v: 20, label: 'test' }];
  s.turn('Sleeping Powder');
  assert.equal(s.P[0].drowsy, s.state.round + 1);
  s.state.round += 1;
  s.pool(0, [3, 4]);
  s.state.maxDefense = 2;
  const r = applyAction(s.state, s.board, { type: 'slot', seat: 0, die: 0, to: 'defense' });
  assert.ok(!r.ok);
  assert.match(r.error, /Sleeping Powder/);
});
