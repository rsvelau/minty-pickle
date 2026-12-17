// The Sluagh (designer, 2026-12-15): ★★★, a Spiritual plain Kill. The host takes souls (+1 damage each, cap 3; a
// weakness hit frees one), Soul Pull and the Westward Sweep can't reach inside a building whose west side is shut,
// and it hunts the most injured (game/sluagh.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { skillStatus } from '../src/game/skills.js';
import { takeSoul, freeSoul, sheltered, buildingOf, soulDice, soulDamage, soulsOf, sweepRow } from '../src/game/sluagh.js';

const SL = MONSTER_BY_ID.sluagh;

// An open yard 20 x 9 with a 3 x 3 building at x 10-12, y 0-2.
function setup({ at = [5, 4], ps = [[6, 4], [9, 4], [14, 4]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: x >= 10 && x <= 12 && y <= 2 ? 'indoor' : 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  const monster = { id: 'm1', kind: 'sluagh', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (...names) => {
    monster.intents = names.map((name) => {
      const a = SL.abilities.find((x) => x.name === name);
      return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text), row: g.coords(monster.pos).y };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, turn, pool, ctx, P: state.players };
}
const hurt = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);

test('the card: 30 health, toughness 5, 2 dice, ★★★; Spiritual, weak to holy and iron; flies', () => {
  assert.deepEqual([SL.hp, SL.toughness, SL.badge, SL.stars], [30, 5, 2, 3]);
  assert.deepEqual(SL.weakness, ['holy', 'iron']);
  assert.ok(SL.flies);
  assert.equal(MONSTER_TEXT.sluagh.track.length, SL.weaknessTrack.length);
  for (const a of SL.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  assert.deepEqual(parseAbility('Soul Pull (6)').ops, [{ op: 'soulPull', n: 6 }]);
  assert.deepEqual(parseAbility('Westward Sweep (die)').ops.map((o) => o.op), ['westSweep']);
});

test('its evidence is its own (2026-12-17): Spiritual, Torn Open From the Sky Side, Every Clock Stopped, A Shadow With No Owner, Uncovered Grave', () => {
  assert.deepEqual(SL.evidence, { attack: 'S', observations: ['SY', 'CK', 'US'], lair: 'UG' });
  assert.ok(SL.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== SL) assert.notEqual(key(c.evidence), key(SL.evidence), c.name);
});

test('the host: a blow to Death\'s Door takes a soul, one more die each, at most 3; a weakness hit frees one; never behind a shut west side', () => {
  const s = setup();
  const t = s.P[0];
  t.injuries = { P: 0, M: 0, S: 2 };
  assert.equal(takeSoul(s.state, s.monster, t, false, 'injured'), null, 'not at Death\'s Door yet');
  t.injuries.S = 3;
  assert.ok(takeSoul(s.state, s.monster, t, false, 'injured'));
  assert.equal(s.monster.souls, 1);
  assert.equal(takeSoul(s.state, s.monster, t, true, 'blocked'), null);
  s.monster.souls = 3;
  assert.equal(takeSoul(s.state, s.monster, s.P[1], false, 'dead'), null, 'cap 3');
  assert.ok(freeSoul(s.state, s.monster));
  assert.equal(s.monster.souls, 2);
  assert.equal(soulDice(s.monster), 2);
  assert.equal(soulDamage(s.monster), 0);
  const ctx = { state: s.state, log: () => {}, randInt: () => 0 };
  declareIntent(s.state, s.board, s.monster, ctx, []);
  assert.equal(s.monster.intents.length, 4, '2 dice + 2 souls');
  // Behind a shut west side, no soul.
  const u = setup({ ps: [[11, 1], [9, 4], [14, 4]] });
  u.state.shut = [buildingOf(u.board, u.P[0].pos)];
  u.P[0].injuries = { P: 0, M: 0, S: 3 };
  assert.match(takeSoul(u.state, u.monster, u.P[0], false, 'injured', u.board), /can't take it/);
  assert.equal(soulsOf(u.monster), 0);
});

test('Westward Sweep strafes the row of the most injured unsheltered investigator', () => {
  const s = setup({ ps: [[2, 6], [9, 6], [14, 2]], at: [5, 4] });
  s.P[2].injuries = { P: 2, M: 0, S: 0 };
  assert.equal(sweepRow(s.state, s.board, s.monster), 2);
  s.P[0].injuries = { P: 3, M: 0, S: 0 };
  assert.equal(sweepRow(s.state, s.board, s.monster), 6);
});

test('Soul Pull: the most injured within 6 takes an injury through any Defense, unless the west side is shut', () => {
  const s = setup({ ps: [[6, 4], [11, 1], [14, 4]], at: [9, 3] });
  s.P[1].injuries = { P: 1, M: 0, S: 0 };
  s.P[1].bonusDefense = [{ v: 30, label: 'test' }];
  s.turn('Soul Pull');
  assert.equal(hurt(s.P[1]), 2, 'Defense no help');
  assert.equal(buildingOf(s.board, s.P[1].pos), buildingOf(s.board, s.g.index(10, 0)));
  s.state.shut = [buildingOf(s.board, s.P[1].pos)];
  assert.ok(sheltered(s.state, s.board, s.P[1]));
  s.P[0].injuries = { P: 0, M: 0, S: 0 };
  s.turn('Soul Pull');
  assert.equal(hurt(s.P[1]), 2, 'sheltered');
  assert.equal(hurt(s.P[0]), 1, 'the next most injured, unsheltered, takes it');
});

test('Westward Sweep: everyone in its row, unless sheltered; the row shows as danger when it rolls', () => {
  const s = setup({ ps: [[2, 4], [9, 4], [14, 5]], die: 6 });
  s.turn('Westward Sweep');
  assert.equal(hurt(s.P[0]), 1);
  assert.equal(hurt(s.P[1]), 1);
  assert.equal(hurt(s.P[2]), 0, 'another row');
  const ctx = { state: s.state, log: () => {}, randInt: () => 5 };
  declareIntent(s.state, s.board, s.monster, ctx, []);
  assert.ok(s.monster.intents.every((i) => i.row === 4));
  assert.deepEqual([...s.monster.danger].sort(), [0, 1]);
});

test('shutting the west side: inside a building, any free die; once', () => {
  const s = setup({ ps: [[11, 1], [9, 4], [14, 4]] });
  s.pool(0, [1]);
  const row = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'shut');
  assert.equal(row.status, 'now');
  assert.ok(applyAction(s.state, s.board, row.action).ok);
  assert.ok(sheltered(s.state, s.board, s.P[0]));
  assert.ok(!skillStatus(s.state, s.board, s.P[0]).some((e) => e.item === 'shut'), 'already shut');
  assert.ok(!skillStatus(s.state, s.board, s.P[1]).some((e) => e.item === 'shut'), 'outdoors');
});

test('trial `refuge: batter`: a Flock blow at the sheltered lands on the shutters; at `latch` they give way', async () => {
  const { MONSTER_BY_ID: M } = await import('../src/game/cards/monsters.js');
  const keep = M.sluagh.host;
  M.sluagh.host = { ...keep, refuge: 'batter', latch: 10 };   // (the card's own is 12)
  try {
    const s = setup({ ps: [[11, 1], [16, 7], [18, 7]], at: [13, 1], die: 3 });
    s.state.shut = [buildingOf(s.board, s.P[0].pos)];
    s.P[0].injuries = { P: 1, M: 0, S: 0 };
    s.turn('The Flock');
    assert.equal(hurt(s.P[0]), 1, 'the shutters take it');
    assert.equal(s.state.shutters[s.state.shut[0]], 6);
    s.turn('The Flock');
    assert.deepEqual(s.state.shut, [], 'given way at 12 of 10');
    s.turn('The Flock');
    assert.equal(hurt(s.P[0]), 2, 'open again: the blow lands');
  } finally { M.sluagh.host = keep; }
});
