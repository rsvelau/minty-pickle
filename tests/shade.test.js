// The Shade (designer, 2026-12-09): ★ fodder, a plain Kill with two light mechanics (game/shade.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, refreshThreat } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { SHADE_DARK } from '../src/game/shade.js';

const SH = MONSTER_BY_ID.shade;

// An open yard 16 x 9, all dark; P1 at (8,4), P2 at (14,4); the Shade at `at`; every die rolls `die`.
function setup({ at = [1, 4], die = 4 } = {}) {
  const g = new GridState(16, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(15, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  board.light.fill(0);
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  const [pl, mate] = state.players;
  pl.pos = g.index(8, 4); mate.pos = g.index(14, 4);
  pl.defense = []; mate.defense = [];
  const monster = { id: 'm1', kind: 'shade', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const light = (cells) => { for (const [x, y] of cells) board.light[g.index(x, y)] = 1; };
  const turn = (name) => {
    const a = SH.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  return { g, board, state, pl, mate, monster, ctx, light, turn };
}

test('the card: 8 health, 2 toughness, 1 die, ★; a Semi-Corporeal Spirit weak to Fire and Holy, immune to nothing; a raider', () => {
  assert.deepEqual([SH.hp, SH.toughness, SH.badge, SH.stars], [8, 2, 1, 1]);
  assert.deepEqual(SH.traits, ['Semi-Corporeal', 'Spirit']);
  assert.deepEqual(SH.weakness, ['fire', 'holy']);
  assert.deepEqual(SH.immune, []);
  assert.match(SH.objective, /^Kill/);
  assert.ok(RAIDERS.includes(SH), 'an Incursion raider');
  assert.ok(MONSTER_TEXT.shade);
  for (const a of SH.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its family\'s own (2026-12-17): Spiritual, A Shadow With No Owner, Frost That Won\'t Melt, Coffin Under the Floorboards, Uncovered Grave', () => {
  assert.deepEqual(SH.evidence, { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c.family !== 'shade') assert.notEqual(key(c.evidence), key(SH.evidence), c.name);
});

test('Shadow-bound: toughness +2 in the dark, none in the light, read where it stands when the blow lands', () => {
  const s = setup({ at: [3, 4] });
  s.monster.hp = s.monster.maxHp = 99;
  const six = () => 6;
  assert.equal(hurtMonster(s.state, s.board, s.monster, 1, null, six, s.ctx, []), 6 - (2 + SHADE_DARK));
  assert.equal(toughnessOf(s.monster), 2 + SHADE_DARK);
  s.light([[3, 4]]);
  assert.equal(hurtMonster(s.state, s.board, s.monster, 1, null, six, s.ctx, []), 6);
  assert.equal(toughnessOf(s.monster), 0);
  // A lamp lit (or the monster moved) between turns: refreshed after every action.
  s.board.light[s.monster.pos] = 0;
  refreshThreat(s.state, s.board);
  assert.equal(toughnessOf(s.monster), 2 + SHADE_DARK);
  // Other monsters don't care about the light.
  const gob = { id: 'm2', kind: 'goblin', pos: s.g.index(3, 4) };
  armMonster(gob);
  s.state.monsters.push(gob);
  refreshThreat(s.state, s.board);
  assert.equal(gob.shadow, undefined);
  assert.equal(toughnessOf(gob), 3);
});

test('Slip Through Shadows: it steps out of the dark space nearest the nearest player, and strikes', () => {
  const s = setup();
  // P1 stands in a pool of light 1 wide: the nearest dark is 2 away, out of Close range.
  s.light([[7, 3], [8, 3], [9, 3], [7, 4], [8, 4], [9, 4], [7, 5], [8, 5], [9, 5]]);
  const ev = s.turn('Slip Through Shadows');
  const { x, y } = s.g.coords(s.monster.pos);
  assert.equal(Math.max(Math.abs(x - 8), Math.abs(y - 4)), 2, 'beside the pool, in the dark');
  assert.equal(s.board.light[s.monster.pos], 0);
  assert.ok(ev.some((e) => e.type === 'monsterTeleport'));
  assert.ok(!ev.some((e) => e.type === 'monsterAttack'), 'out of reach: the blow finds no one');
  // In the dark, it lands right beside them and the blow comes.
  const t = setup();
  const ev2 = t.turn('Slip Through Shadows');
  const c = t.g.coords(t.monster.pos);
  assert.equal(Math.max(Math.abs(c.x - 8), Math.abs(c.y - 4)), 1);
  assert.ok(ev2.some((e) => e.type === 'monsterAttack' && e.seat === t.pl.seat));
});

test('Fade: it retreats into the dark, away from everyone', () => {
  const s = setup({ at: [9, 4] });
  // The yard is lit but for two dark spaces in its reach of 6, and one beyond it.
  s.board.light.fill(1);
  for (const [x, y] of [[9, 2], [5, 2], [1, 0]]) s.board.light[s.g.index(x, y)] = 0;
  s.turn('Fade');
  assert.deepEqual(s.g.coords(s.monster.pos), { x: 5, y: 2 }, 'the dark space farthest from both players, in 6');
  assert.equal(s.monster.shadow, 'dark');
});

test('its weakness track: the first Fire or Holy hit takes 2 health, the third stops Slip Through Shadows', () => {
  const s = setup({ at: [3, 4] });
  const hit = () => hurtMonster(s.state, s.board, s.monster, 1, 'fire', () => 1, s.ctx, []);
  hit();
  assert.equal(s.monster.maxHp, 6);
  hit(); hit();
  assert.ok(s.monster.disabled['Slip Through Shadows']);
});
