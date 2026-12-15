// The Ghūl (designer, 2026-12-15): ★★, One Blow: only the first blow that wounds it each round counts (game/ghul.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { woundedThisRound } from '../src/game/ghul.js';

const GH = MONSTER_BY_ID.ghul;

function setup() {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(6, 3 + n * 2); pl.defense = []; pl.inventory.equipment = [{ id: 'witch-hunters-sword' }]; });
  const monster = { id: 'm1', kind: 'ghul', pos: g.index(5, 4), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  // `seat` swings the Witch-Hunter's Sword (Smite: the die's value) with a 6.
  const swing = (seat) => {
    state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1;
    state.pool = [{ v: 6, kind: 'black' }]; state.slots = []; state.defSlots = [];
    return applyAction(state, board, { type: 'use', seat, item: 0, ability: 0, dice: [0], target: { monster: 'm1' } });
  };
  return { state, board, monster, swing };
}

test('the card: 16 health, toughness 3, 2 dice, ★★; a Mental raider weak to silver, with One Blow', () => {
  assert.deepEqual([GH.hp, GH.toughness, GH.badge, GH.stars], [16, 3, 2, 2]);
  assert.deepEqual(GH.weakness, ['silver']);
  assert.match(GH.objective, /^Kill/);
  assert.ok(GH.oneBlow);
  assert.ok(RAIDERS.includes(GH));
  assert.equal(MONSTER_TEXT.ghul.track.length, GH.weaknessTrack.length);
  for (const a of GH.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('the first blow that wounds it this round counts; a second does nothing (and heals nothing)', () => {
  const s = setup();
  const r1 = s.swing(0);
  assert.ok(r1.ok, r1.error);
  const after1 = s.monster.hp;
  assert.ok(after1 < 16, 'the first blow wounds it');
  assert.ok(woundedThisRound(s.state, s.monster));
  assert.ok(s.swing(1).ok);
  assert.equal(s.monster.hp, after1, 'the second blow does nothing');
  s.state.round++;
  assert.ok(!woundedThisRound(s.state, s.monster));
  assert.ok(s.swing(1).ok);
  assert.ok(s.monster.hp < after1, 'a new round: a new blow');
});

test('a blow its toughness stops doesn’t use up the round’s one blow', () => {
  const s = setup();
  s.monster.toughLost = -10;   // nothing gets through
  assert.ok(s.swing(0).ok);
  assert.equal(s.monster.hp, 16);
  assert.ok(!woundedThisRound(s.state, s.monster));
});
