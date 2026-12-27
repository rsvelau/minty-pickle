// The Redcap's beginner and expert levels (designer, 2026-12-06): the Goblin (★) and the Red Monarch (★★★★★).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, strikeMonster } from '../src/game/equipmentPlay.js';
import { parseAbility, declareIntent, executeIntent } from '../src/game/monsterTurn.js';
import { summonWolf } from '../src/game/primeWerewolf.js';
import { crownMark, crownTurnEnd, edgeCells, stolenObols, STOLEN_PER_GOBLIN } from '../src/game/redMonarch.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { newProfile, finishGame } from '../src/game/profile.js';

const GOB = MONSTER_BY_ID.goblin;
const RM = MONSTER_BY_ID['red-monarch'];
const muster = () => parseAbility(RM.abilities.find((a) => a.name === 'Muster the Court').text).ops[0];

function setup() {
  const g = new GridState(20, 6);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, config: { players: 2, monster: 'none' } });
  for (const [x, y] of [[8, 2], [12, 3]]) board.grid.cells[g.index(x, y)].marker = 'investigation';
  const ctx = { state, log: () => {}, randInt: () => 0, random: () => 0.5 };
  const king = { id: 'm1', kind: 'red-monarch', pos: g.index(10, 2), prev: -1, revealed: true };
  armMonster(king);
  state.monsters.push(king);
  for (const pl of state.players) pl.pos = g.index(2, 4);
  return { g, board, state, ctx, king };
}

test('the Goblin: a Redcap for beginners (7 health, toughness 3, 1 die, no extra dice from its track; it Skulks)', () => {
  assert.deepEqual([GOB.hp, GOB.toughness, GOB.badge, GOB.stars], [7, 3, 1, 1]);
  assert.ok(GOB.pierceSpares && MONSTER_BY_ID.redcap.pierceSpares);
  assert.deepEqual(GOB.weakness, ['iron', 'holy']);
  assert.ok(GOB.weaknessTrack.every((w) => !/die/.test(w.text)));
  assert.equal(parseAbility(GOB.abilities[2].text).ops[0].op, 'retreat');
});

test('every card\'s evidence is its own, but within a family (the Goblin, the Red Monarch and the Redcap share it)', () => {
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  const byKey = new Map();
  for (const c of MONSTER_CARDS) {
    const k = key(c.evidence);
    const other = byKey.get(k);
    if (other) assert.ok(c.family && c.family === other.family, `${c.name} shares ${other.name}'s evidence outside a family`);
    else byKey.set(k, c);
  }
  for (const id of ['goblin', 'red-monarch']) assert.deepEqual(MONSTER_CARDS.find((c) => c.id === id).evidence, MONSTER_CARDS.find((c) => c.id === 'redcap').evidence, id);
});

test('the Red Monarch: 22 health, toughness 8, 2 dice, ★★★★★; Muster the Court summons Goblins, 2 at most', () => {
  assert.deepEqual([RM.hp, RM.toughness, RM.badge, RM.stars], [22, 8, 2, 5]);
  for (const a of RM.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.name);
  const s = setup();
  const a = summonWolf(s.state, s.board, s.king, RM, muster(), s.ctx, [], declareIntent);
  const b = summonWolf(s.state, s.board, s.king, RM, muster(), s.ctx, [], declareIntent);
  assert.deepEqual([a.kind, b.kind], ['goblin', 'goblin']);
  assert.equal(summonWolf(s.state, s.board, s.king, RM, muster(), s.ctx, [], declareIntent), null);
});

test('the Blood-Soaked Crown: heals 2 after a turn that drew blood, withers 3 after one that didn\'t', () => {
  const s = setup();
  s.king.hp = 10;
  const fx = { heal: (n) => { s.king.hp += n; }, strike: (n) => strikeMonster(s.state, s.board, s.king, n, null, s.ctx, []) };
  crownMark(s.state, s.king);
  crownTurnEnd(s.state, s.board, s.king, RM, s.ctx, [], fx);
  assert.equal(s.king.hp, 7);
  crownMark(s.state, s.king);
  s.state.players[0].injuries = { physical: 1 };
  crownTurnEnd(s.state, s.board, s.king, RM, s.ctx, [], fx);
  assert.equal(s.king.hp, 9);
});

test('when the Monarch falls the win is secured; its Goblins run for the edge, Retreat, and are gone two turns later', () => {
  const s = setup();
  const gob = summonWolf(s.state, s.board, s.king, RM, muster(), s.ctx, [], declareIntent);
  strikeMonster(s.state, s.board, s.king, 99, null, s.ctx, []);
  assert.ok(s.state.secured && !s.state.won);
  assert.ok(gob.fleeing);
  const edge = new Set(edgeCells(s.board));
  for (let turn = 0; turn < 6 && s.state.monsters.length; turn++) executeIntent(s.state, s.board, gob, s.ctx, []);
  assert.ok(edge.has(gob.pos), 'it got to the edge');
  assert.equal(s.state.monsters.length, 0);
  assert.equal(s.state.goblinsEscaped, 1);
  assert.ok(s.state.won, 'the last of the court gone: the night is over');
  assert.equal(stolenObols(s.state), STOLEN_PER_GOBLIN);
});

test('a Goblin that escapes takes 5 Obols from the bonus loot', () => {
  const profile = newProfile();
  const state = { gameId: 'g1', won: true, players: [], goblinsEscaped: 1 };
  const rec = finishGame(profile, state, { stars: 5, monster: 'Red Monarch' });
  const clean = finishGame(newProfile(), { ...state, gameId: 'g2', goblinsEscaped: 0 }, { stars: 5, monster: 'Red Monarch' });
  assert.equal(rec.earned.stolen, STOLEN_PER_GOBLIN);
  assert.equal(clean.earned.bonus - rec.earned.bonus, STOLEN_PER_GOBLIN);
});
