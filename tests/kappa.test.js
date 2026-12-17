// The Kappa (designer, 2026-12-15): ★, the river imp; a plain Kill with one mechanic, the Dish and the bow that
// mirrors it (game/kappa.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { skillStatus } from '../src/game/skills.js';
import { mirrors, mirrorDice } from '../src/game/kappa.js';

const KP = MONSTER_BY_ID.kappa;

// An open yard 20 x 9; players at `ps`; the Kappa at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [16, 8]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'kappa', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = KP.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const dmg = (events, pl) => events.filter((e) => e.type === 'damage' && e.seat === pl.seat).map((e) => e.amount);
  // The current player's rolled pool, as if just rolled.
  const pool = (vals) => { state.cur = 0; state.phase = 'slotting'; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, ctx, turn, dmg, pool, P: state.players };
}

test('the card: 14 health, toughness 5, 2 dice, ★; a Corporeal Fae weak to iron; a raider with a Dish', () => {
  assert.deepEqual([KP.hp, KP.toughness, KP.badge, KP.stars], [14, 5, 2, 1]);
  assert.deepEqual(KP.traits, ['Corporeal', 'Fae']);
  assert.deepEqual(KP.weakness, ['iron']);
  assert.match(KP.objective, /^Kill/);
  assert.ok(KP.dish);
  assert.ok(RAIDERS.includes(KP), 'an Incursion raider');
  assert.equal(MONSTER_TEXT.kappa.track.length, KP.weaknessTrack.length);
  for (const a of KP.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Physical, Drag Marks to the Water, Offerings Licked Clean, A Child\'s Shoe, Hidden Cavern', () => {
  assert.deepEqual(KP.evidence, { attack: 'P', observations: ['WT', 'OF', 'CH'], lair: 'HC' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== KP) assert.notEqual(key(c.evidence), key(KP.evidence), c.name);
});

test('a mirror is the same faces, in any order; doubles take two', () => {
  assert.ok(mirrors([3, 5], [5, 3]));
  assert.ok(!mirrors([3, 5], [3, 6]));
  assert.ok(!mirrors([4, 4], [4]));
  assert.deepEqual(mirrorDice([4, 4], [{ v: 4, n: 0 }, { v: 2, n: 1 }, { v: 4, n: 2 }]), [0, 2]);
  assert.equal(mirrorDice([4, 4], [{ v: 4, n: 0 }, { v: 2, n: 1 }]), null);
});

test('it rolls its Dish with its action dice, for everyone to see', () => {
  const s = setup({ die: 4 });
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.deepEqual(s.monster.dish, [4, 4]);
});

test('a bow from beside it with dice that mirror the Dish spills it: no toughness, blows halved', () => {
  const s = setup({ die: 4 });
  s.monster.dish = [2, 5];
  s.pool([5, 1, 2]);
  assert.equal(applyAction(s.state, s.board, { type: 'bow', seat: 0, dice: [0, 1] }).ok, false, 'a 5 and a 1 is no mirror');
  const bow = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'bow');
  assert.equal(bow.status, 'now');
  assert.deepEqual([...bow.action.dice].sort(), [0, 2]);
  assert.ok(applyAction(s.state, s.board, bow.action).ok);
  assert.ok(s.monster.spilled);
  assert.equal(toughnessOf(s.monster), 0);
  assert.ok(s.state.pool[0].spent && s.state.pool[2].spent && !s.state.pool[1].spent, 'the mirroring dice are spent');
  assert.deepEqual(s.dmg(s.turn('Wrestle'), s.P[0]), [Math.floor((4 + 2) / 2)]);
});

test('a bow needs you beside it, and a full dish', () => {
  const s = setup({ ps: [[9, 4], [16, 8]] });
  s.monster.dish = [3, 3];
  s.pool([3, 3]);
  assert.equal(applyAction(s.state, s.board, { type: 'bow', seat: 0, dice: [0, 1] }).ok, false, 'too far');
  s.P[0].pos = s.g.index(6, 4);
  s.monster.spilled = true; s.monster.dish = [];
  assert.equal(applyAction(s.state, s.board, { type: 'bow', seat: 0, dice: [0, 1] }).ok, false, 'already spilled');
});

test('spilled through its next turn: as it rolls for the next round, it refills and rolls a new Dish', () => {
  const s = setup({ die: 2 });
  s.monster.spilled = true; s.monster.dish = [];
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.ok(!s.monster.spilled);
  assert.deepEqual(s.monster.dish, [2, 2]);
  assert.equal(toughnessOf(s.monster), 5);
});
