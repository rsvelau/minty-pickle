// The Malformed Werewolf (designer, 2026-12-06): a straight downgrade of the Werewolf for ★ (starters ~75%).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';

const MW = MONSTER_BY_ID['malformed-werewolf'];
const WW = MONSTER_BY_ID.werewolf;

test('the card: 12 health, 2 toughness, 1 die, ★; a Corporeal Beast weak to silver', () => {
  assert.deepEqual([MW.hp, MW.toughness, MW.badge, MW.stars], [12, 2, 1, 1]);
  assert.deepEqual(MW.traits, ['Corporeal', 'Beast']);
  assert.deepEqual(MW.weakness, ['silver']);
  assert.ok(MONSTER_TEXT['malformed-werewolf']);
});

test('a straight downgrade: the Werewolf\'s abilities, every number at or below its own', () => {
  assert.ok(MW.hp < WW.hp && MW.toughness < WW.toughness && MW.badge < WW.badge);
  assert.deepEqual(MW.abilities.map((a) => [a.kind, a.name, a.roll]), WW.abilities.map((a) => [a.kind, a.name, a.roll]));
  const nums = (t) => (t.match(/\d+/g) ?? []).map(Number);
  MW.abilities.forEach((a, i) => {
    const w = nums(WW.abilities[i].text);
    nums(a.text).forEach((n, k) => assert.ok(n <= w[k], `${a.name}: ${n} > ${w[k]}`));
    assert.deepEqual(parseAbility(a.text).unknown ?? [], [], a.text);
  });
});

test('its evidence (2026-12-17): Physical, Pawprints Too Large, Claw Marks in a Locked Room, Glass Broken Outward, Transformation Site', () => {
  assert.deepEqual(MW.evidence, { attack: 'P', observations: ['PA', 'CM', 'GL'], lair: 'TS' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== MW && c.family !== 'werewolf') assert.notEqual(key(c.evidence), key(MW.evidence), c.name);
});

test('silver wears it down: −1 toughness at 2 hits and 4 (it never loses its only die), then the Howl stops', () => {
  const g = new GridState(10, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 10; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(9, 3), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, config: { players: 2, monster: 'none' } });
  const ctx = { state, log: () => {}, randInt: () => 0 };
  const m = { id: 'm1', kind: 'malformed-werewolf', pos: g.index(2, 2), prev: -1, revealed: true };
  armMonster(m);
  state.monsters.push(m);
  m.hp = 999; m.maxHp = 999;   // stays up for the whole track
  const hit = () => hurtMonster(state, board, m, 1, 'silver', () => 1, ctx, []);
  hit(); hit();
  assert.equal(toughnessOf(m), 1);
  hit(); hit();
  assert.equal(toughnessOf(m), 0);
  assert.equal(m.diceLost, 0);
  hit(); hit();
  assert.ok(m.disabled['Terrifying Howl']);
});
