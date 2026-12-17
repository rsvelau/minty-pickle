// The Hungry Host (designer, 2026-12-16; answers 2026-12-17): ★★★★, the preta family's second rung. Three Pretas
// with one Hunger: it grows once a round, every body attacks at it, one offering resets it for all (game/preta.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster, discardOptions, discardForWeakness } from '../src/game/equipmentPlay.js';
import { parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { spawnMonsters } from '../src/game/monsters.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { raiderPool } from '../src/game/minions.js';
import { growHunger, hostOf } from '../src/game/preta.js';

const HH = MONSTER_BY_ID['hungry-host'];
const PR = MONSTER_BY_ID.preta;
const item = (id) => ({ id, label: EQUIPMENT_BY_ID[id].name });

function yard() {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  return { g, board: createBoard(g) };
}
function setup() {
  const { g, board } = yard();
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(2 + n, 1); pl.defense = []; pl.inventory.equipment = []; });
  state.monsters = [[5, 4], [9, 4], [13, 4]].map(([x, y], n) => {
    const m = { id: `m${n + 1}`, kind: 'hungry-host', pos: g.index(x, y), prev: -1, revealed: true, ...(n ? { packOf: 'm1' } : {}) };
    armMonster(m);
    return m;
  });
  const ctx = { state, log: () => {}, randInt: () => 2, random: () => 0.5 };
  return { g, board, state, ctx };
}

test('the card: ★★★★, the Preta\'s rules and evidence, three bodies, one Hunger; not a raider', () => {
  assert.deepEqual([HH.stars, HH.family, PR.family, HH.raider, HH.sharedHunger], [4, 'preta', 'preta', undefined, true]);
  assert.deepEqual(HH.pack, { kind: 'hungry-host', count: 2 });
  assert.deepEqual(HH.evidence, PR.evidence);
  assert.deepEqual([HH.hp, HH.toughness, HH.badge], [12, PR.toughness, PR.badge]);   // tuned 2026-12-17
  assert.deepEqual(HH.abilities.map((a) => a.name), PR.abilities.map((a) => a.name));
  assert.deepEqual(HH.weaknessTrack, PR.weaknessTrack);
  for (const a of HH.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT['hungry-host'].says[a.name], a.name); }
  assert.ok(!raiderPool('devastating').includes(HH));
});

test('at midnight three bodies rise, each its own health, sharing a Hunger of 1', () => {
  const { g, board } = yard();
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'hungry-host' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(1 + n, 1); });
  spawnMonsters(state, board, [], () => 0.5, () => {});
  const host = state.monsters.filter((m) => m.kind === 'hungry-host');
  assert.equal(host.length, 3);
  assert.deepEqual(host.map((m) => m.hp), [HH.hp, HH.hp, HH.hp]);
  assert.deepEqual(host.map((m) => m.hunger), [1, 1, 1]);
});

test('one Hunger: it grows once a round, not once a body; every body attacks at it', () => {
  const s = setup();
  for (let round = 1; round <= 3; round++) for (const m of s.state.monsters) declareIntent(s.state, s.board, m, s.ctx, []);
  assert.deepEqual(s.state.monsters.map((m) => m.hunger), [3, 3, 3]);
  // The first body falls: the next one keeps the count going.
  s.state.monsters.shift();
  for (const m of s.state.monsters) growHunger(s.state, m, s.ctx);
  assert.deepEqual(s.state.monsters.map((m) => m.hunger), [4, 4]);
});

test('Fire\'s 6th hit on any one body stops the Hunger for all', () => {
  const s = setup();
  for (const m of s.state.monsters) growHunger(s.state, m, s.ctx);
  s.state.monsters[2].hungerStopped = true;
  for (const m of s.state.monsters) growHunger(s.state, m, s.ctx);
  assert.deepEqual(s.state.monsters.map((m) => m.hunger), [1, 1, 1]);
});

test('one offering, beside any body, resets the Hunger of all three; a death takes nothing off it; all must die', () => {
  const s = setup();
  for (const m of s.state.monsters) m.hunger = 4;
  const [a, b, c] = s.state.monsters;
  const pl = s.state.players[0];
  pl.pos = s.g.index(13, 3);   // beside the third body only
  pl.inventory.equipment = [item('medical-kit')];
  const opt = discardOptions(s.state, pl, s.board).find((o) => o.monster === c.id);
  assert.ok(opt);
  assert.equal(discardForWeakness(s.state, pl, { item: opt.item, track: opt.track, monster: c.id }, s.ctx, [], s.board), null);
  assert.deepEqual(s.state.monsters.map((m) => m.hunger), [0, 0, 0]);
  for (const m of s.state.monsters) m.hunger = 2;
  a.hp = 1;
  hurtMonster(s.state, s.board, a, 5, null, () => 6, s.ctx, []);
  assert.deepEqual(s.state.monsters.map((m) => m.hunger), [2, 2]);
  assert.ok(!s.state.won);
  b.hp = 1; hurtMonster(s.state, s.board, b, 5, null, () => 6, s.ctx, []);
  assert.ok(!s.state.won);
  c.hp = 1; hurtMonster(s.state, s.board, c, 5, null, () => 6, s.ctx, []);
  assert.ok(s.state.won);
  assert.deepEqual(hostOf(s.state, c), [c]);
});
