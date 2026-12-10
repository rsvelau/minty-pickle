// The Prime Werewolf (designer, 2026-12-06): ☠, Rallying Call summons, the Pack, Alpha’s Hide; every monster must die.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster, strikeMonster } from '../src/game/equipmentPlay.js';
import { parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { summonWolf, summonCell, cantSummon, packBonus, hideHeal, summonedBy } from '../src/game/primeWerewolf.js';
import { MONSTER_BY_ID, MONSTER_CARDS, starsText } from '../src/game/cards/monsters.js';

const PW = MONSTER_BY_ID['prime-werewolf'];
const call = PW.abilities.find((a) => a.name === 'Rallying Call');
const op = () => parseAbility(call.text).ops[0];

function setup(markers = [[5, 1], [10, 1], [20, 1], [25, 1]]) {
  const g = new GridState(30, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 30; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(29, 3), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, config: { players: 2, monster: 'none' } });
  for (const [x, y] of markers) board.grid.cells[g.index(x, y)].marker = 'investigation';
  const ctx = { state, log: () => {}, randInt: () => 0, random: () => 0.5 };
  const prime = { id: 'm1', kind: 'prime-werewolf', pos: g.index(8, 2), prev: -1, revealed: true };
  armMonster(prime);
  state.monsters.push(prime);
  return { g, board, state, ctx, prime };
}

test('the card: 32 health, toughness 5, 4 dice, ☠; the Werewolf\'s evidence exactly (the werewolf family)', () => {
  assert.deepEqual([PW.hp, PW.toughness, PW.badge, PW.stars], [32, 5, 4, 6]);
  assert.equal(starsText(PW.stars), '☠');
  assert.deepEqual(PW.evidence, { attack: 'P', observations: ['CM', 'MW', 'SH'], lair: 'TS' });
  assert.deepEqual(PW.evidence, MONSTER_BY_ID.werewolf.evidence);
  assert.equal(PW.family, 'werewolf');
  for (const a of PW.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.name);
});

test('Rallying Call parses as a summon, with the howl only when it can\'t', () => {
  const { ops } = parseAbility(call.text);
  assert.deepEqual(ops[0], { op: 'summon', name: 'Malformed Werewolf', cap: 3 });
  assert.equal(ops[1].op, 'area');
  assert.equal(ops[1].orElse, true);
});

test('a wolf answers at the nearest marker with no summoned wolf on it; three at most', () => {
  const s = setup();
  const g = s.g;
  const w1 = summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);
  assert.equal(w1.pos, g.index(10, 1));     // 2 away (the 5,1 marker is 3)
  assert.equal(w1.kind, 'malformed-werewolf');
  const w2 = summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);
  assert.equal(w2.pos, g.index(5, 1));
  const w3 = summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);
  assert.equal(w3.pos, g.index(20, 1));
  assert.equal(cantSummon(s.state, s.board, s.prime, op()), 'cap');
  assert.equal(summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent), null);
  assert.equal(summonedBy(s.state, s.prime).length, 3);
  // One walks off its marker: that marker is free again.
  w1.pos = g.index(12, 3);
  s.state.monsters = s.state.monsters.filter((m) => m !== w3);
  assert.equal(summonCell(s.state, s.board, s.prime), g.index(10, 1));
});

test('the Pack: +1 for each other wolf within 3 spaces', () => {
  const s = setup();
  assert.equal(packBonus(s.state, s.board, s.prime), 0);
  summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);   // at 10,1: 2 away
  summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);   // at 5,1: 3 away
  summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);   // at 20,1: 12 away
  assert.equal(packBonus(s.state, s.board, s.prime), 2);
  assert.equal(packBonus(s.state, s.board, s.state.monsters[1]), 0, 'only the Prime hunts as a pack');
});

test('Alpha’s Hide heals 3, not in a round silver hit it; silver silences the Call at 4 hits and ends the Hide at 6', () => {
  const s = setup();
  assert.equal(hideHeal(s.state, s.prime, PW), 3);
  s.prime.hp = 999; s.prime.maxHp = 999;
  const hit = () => hurtMonster(s.state, s.board, s.prime, 1, 'silver', () => 1, s.ctx, []);
  hit();
  assert.equal(hideHeal(s.state, s.prime, PW), 0, 'silver this round');
  s.state.round++;
  assert.equal(hideHeal(s.state, s.prime, PW), 3);
  hit(); hit(); hit();
  assert.equal(cantSummon(s.state, s.board, s.prime, op()), 'silenced');
  hit(); hit();
  s.state.round++;
  assert.ok(s.prime.disabled['Alpha’s Hide']);
  assert.equal(hideHeal(s.state, s.prime, PW), 0);
  hit(); hit();
  assert.equal(s.prime.diceLost, 1);
});

test('the night is won only when every wolf is dead, the summoned ones too', () => {
  const s = setup();
  const wolf = summonWolf(s.state, s.board, s.prime, PW, op(), s.ctx, [], declareIntent);
  strikeMonster(s.state, s.board, s.prime, 99, null, s.ctx, []);
  assert.ok(!s.state.won);
  assert.deepEqual(s.state.monsters, [wolf]);
  strikeMonster(s.state, s.board, wolf, 99, null, s.ctx, []);
  assert.ok(s.state.won);
});

test('"Any" difficulty never draws a ☠ monster; ☠ chosen always does', async () => {
  const { readFileSync } = await import('node:fs');
  const { gridFromMap } = await import('../src/core/mapFormat.js');
  const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
  const drawn = (monsterStars) => new Set(Array.from({ length: 40 }, (_, seed) =>
    newGame(createBoard(gridFromMap(MAP).grid), { seed, config: { players: 2, monster: 'mystery', monsterStars } }).state.mystery.monster));
  const any = drawn(0);
  assert.ok(any.size > 5);
  for (const id of any) assert.ok(MONSTER_BY_ID[id].stars < 6, id);
  assert.deepEqual([...drawn(6)].sort(), MONSTER_CARDS.filter((c) => c.stars === 6).map((c) => c.id).sort());
});
