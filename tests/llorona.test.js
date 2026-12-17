// La Llorona (designer, 2026-12-15): ★★, a Spiritual plain Kill and raider; the Cry finds the farthest; Into the River
// sweeps its victim downstream and floods the ground behind them (game/llorona.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, log } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { playerStepCost, inFlood } from '../src/game/eventPlay.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { cryTargets, recede } from '../src/game/llorona.js';

const LL = MONSTER_BY_ID['la-llorona'];

// An open yard 20 x 9; players at `ps`; she stands at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [9, 4], [14, 4]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'la-llorona', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (...names) => {
    monster.intents = names.map((name) => {
      const a = LL.abilities.find((x) => x.name === name);
      return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount, e.source]);
  return { g, board, state, monster, turn, hits, P: state.players };
}

test('the card: 20 health, toughness 3, 2 dice, ★★; Spiritual, weak to holy and salt; a raider', () => {
  assert.deepEqual([LL.hp, LL.toughness, LL.badge, LL.stars], [20, 3, 2, 2]);
  assert.deepEqual(LL.weakness, ['holy', 'salt']);
  assert.match(LL.objective, /^Kill/);
  assert.ok(RAIDERS.includes(LL));
  assert.equal(MONSTER_TEXT['la-llorona'].track.length, LL.weaknessTrack.length);
  for (const a of LL.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('her evidence is her own (2026-12-17): Spiritual, Drag Marks to the Water, A Child\'s Shoe, Long Wet Hair, Hidden Cavern', () => {
  assert.deepEqual(LL.evidence, { attack: 'S', observations: ['WT', 'CH', 'HR'], lair: 'HC' });
  assert.ok(LL.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== LL) assert.notEqual(key(c.evidence), key(LL.evidence), c.name);
});

test('the Cry: at the end of her turn, 1 die Spiritual on the farthest from her, wherever they are', () => {
  const s = setup();
  const ev = s.turn('Clutching Hands');
  const cry = s.hits(ev).filter(([, , src]) => /Cry/.test(src ?? ''));
  assert.deepEqual(cry.map(([seat, amount]) => [seat, amount]), [[2, 3]], 'P3, 9 spaces off: a die of 3');
});

test('¡Ay, mis hijos!: the Cry finds the two farthest', () => {
  const s = setup();
  const ev = s.turn('¡Ay, mis hijos!');
  const cry = s.hits(ev).filter(([, , src]) => /Cry/.test(src ?? ''));
  assert.deepEqual(cry.map(([seat]) => seat).sort(), [1, 2]);
  assert.deepEqual(cryTargets(s.board, s.monster, s.P, 1).map((p) => p.seat), [2]);
});

test('Into the River: a blow that gets through sweeps them 4 spaces away, and floods the ground behind them', () => {
  const s = setup({ ps: [[6, 4], [3, 8], [2, 8]] });
  const from = s.P[0].pos;
  s.turn('Into the River');
  assert.equal(s.P[0].pos, s.g.index(10, 4), 'swept straight on, away from her');
  const wet = s.state.hazards.filter((h) => h.llorona).map((h) => h.cell).sort((a, b) => a - b);
  assert.deepEqual(wet, [6, 7, 8, 9].map((x) => s.g.index(x, 4)), 'where they stood and each space after, not where they land');
  assert.ok(inFlood(s.state, s.board, from));
  assert.ok(!inFlood(s.state, s.board, s.g.index(6, 3)), 'that space only, not the spaces around it');
  assert.equal(playerStepCost(s.state, s.board, s.g.index(9, 4), 0), 2, 'running back costs 2 a space');
  assert.equal(playerStepCost(s.state, s.board, s.g.index(11, 4), 0), 1);
});

test('a blocked blow sweeps no one', () => {
  const s = setup({ ps: [[6, 4], [3, 8], [2, 8]] });
  s.P[0].bonusDefense = [{ v: 99, label: 'test' }];
  s.turn('Into the River');
  assert.equal(s.P[0].pos, s.g.index(6, 4));
  assert.ok(!(s.state.hazards ?? []).some((h) => h.llorona));
});

test('her floodwater lasts the players\' next 2 rounds, then recedes', () => {
  const s = setup({ ps: [[6, 4], [3, 8], [2, 8]] });
  s.turn('Into the River');
  const c = s.g.index(7, 4);
  for (let k = 1; k <= 2; k++) {
    s.state.round += 1;
    assert.equal(playerStepCost(s.state, s.board, c, 0), 2, `round ${k} after`);
    if (k === 1) recede(s.state);
  }
  recede(s.state);
  assert.ok(!(s.state.hazards ?? []).some((h) => h.llorona), 'gone at the end of her turn in the second round');
  s.state.round += 1;
  assert.equal(playerStepCost(s.state, s.board, c, 0), 1);
});

test('a name with its own article: "the La Llorona" reads "La Llorona" in the log', () => {
  const s = setup();
  log(s.state, 'The La Llorona moves; P1 hits the La Llorona. P2 enters the Lair.');
  assert.equal(s.state.log[0], 'La Llorona moves; P1 hits La Llorona. P2 enters the Lair.');
});
