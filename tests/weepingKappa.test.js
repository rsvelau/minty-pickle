// The Weeping Kappa (designer, 2026-12-17): ★★★, a cousin of the Kappa fused with La Llorona: the Kappa's Dish and Bow,
// her Into the River, and Overflowing (a 3-die Dish while it stands in floodwater).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { rollDish, overflowing, hasDish } from '../src/game/kappa.js';
import { sweepOf } from '../src/game/llorona.js';
import { wetTrail } from '../src/game/eventPlay.js';

const WK = MONSTER_BY_ID['weeping-kappa'];
const KA = MONSTER_BY_ID.kappa;

function setup() {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  const monster = { id: 'm1', kind: 'weeping-kappa', pos: g.index(5, 4), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  return { g, board, state, monster };
}

test('weeping kappa: a ★★★ cousin of the Kappa, one Observation swapped for La Llorona\'s Long Wet Hair (2026-12-17), a unique set', () => {
  assert.equal(WK.stars, 3);
  assert.equal(WK.cousinOf, 'kappa');
  assert.equal(WK.family, undefined);
  assert.equal(WK.raider, true);
  assert.equal(WK.evidence.attack, KA.evidence.attack);
  assert.equal(WK.evidence.lair, KA.evidence.lair);
  const kept = WK.evidence.observations.filter((o) => KA.evidence.observations.includes(o));
  assert.equal(kept.length, 2);
  assert.ok(WK.evidence.observations.includes('HR'));
  assert.ok(MONSTER_BY_ID['la-llorona'].evidence.observations.includes('HR'));   // the fusion: her clue marks the borrowed rule
  const key = (c) => [c.evidence.attack, [...c.evidence.observations].sort().join(), c.evidence.lair].join('|');
  assert.equal(MONSTER_CARDS.filter((c) => key(c) === key(WK)).length, 1);
});

test('weeping kappa: the Kappa whole (Dish, a water dweller), with Into the River sweeping on 4-5; every ability parses', () => {
  assert.ok(hasDish({ kind: 'weeping-kappa' }));
  assert.ok(wetTrail('weeping-kappa'));
  assert.equal(sweepOf('weeping-kappa').ability, 'Into the River');
  assert.equal(WK.cry, undefined);   // no Cry: one borrowed mechanic
  for (const a of WK.abilities) {
    assert.deepEqual(parseAbility(a.text).unknown, [], a.name);
    assert.ok(MONSTER_TEXT['weeping-kappa'].says[a.name], a.name);
  }
});

test('weeping kappa: Overflowing, a 3-die Dish in floodwater and 2 on dry ground', () => {
  const { board, state, monster } = setup();
  rollDish(state, monster, () => 3, null, board);
  assert.equal(monster.dish.length, 2);
  state.hazards = [{ id: 'flooded-out', cell: monster.pos, by: 'found', r: 0, llorona: true, until: state.round + 3 }];
  assert.ok(overflowing(state, board, monster));
  rollDish(state, monster, () => 3, null, board);
  assert.deepEqual(monster.dish, [3, 3, 3]);
});

test('weeping kappa: the plain Kappa never overflows, even in floodwater', () => {
  const { board, state, monster } = setup();
  monster.kind = 'kappa';
  state.hazards = [{ id: 'flooded-out', cell: monster.pos, by: 'found', r: 0, llorona: true, until: state.round + 3 }];
  assert.ok(!overflowing(state, board, monster));
  rollDish(state, monster, () => 2, null, board);
  assert.equal(monster.dish.length, 2);
});
