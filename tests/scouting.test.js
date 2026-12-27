// Scouting: before the first turn, players + the TOC's Speed bonus Equipment cards are offered (no TOC: players + 0)
// and each player takes one, in seat order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';

function setup(players = 3, scout = true, tocGrades = { speed: 'B' }) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state, events } = newGame(board, { seed: 9, scout, tocGrades, config: { players, monster: 'none' } });
  return { board, state, events, act: (a) => applyAction(state, board, a) };
}

test('the offer: players + 0 with no TOC; + 1 a grade of the TOC\'s Speed from B', () => {
  for (const [speed, n] of [[null, 3], ['C', 3], ['B', 4], ['A', 5], ['S', 6], ['SS', 7]]) {
    assert.equal(setup(3, true, speed ? { speed } : null).state.scouting.offer.length, n, `Speed ${speed}`);
  }
});

test('the offer (TOC Speed B): players + 1 cards from the Equipment deck, face up, before anyone rolls', () => {
  const s = setup(3);
  assert.equal(s.state.phase, 'scouting');
  assert.equal(s.state.scouting.offer.length, 4);
  assert.ok(s.events.some((e) => e.type === 'scouting'));
  assert.match(s.act({ type: 'roll', seat: 0 }).error, /cannot roll/);
});

test('(TOC Speed B) each takes one in seat order; the rest are shuffled back in; then P1 rolls', () => {
  const s = setup(3);
  const deck = s.state.decks.equipment.length;
  const offer = [...s.state.scouting.offer];
  assert.match(s.act({ type: 'scout', seat: 1, card: 0 }).error, /not your turn/);
  assert.ok(s.act({ type: 'scout', seat: 0, card: 1 }).ok);
  assert.deepEqual(s.state.players[0].inventory.equipment.map((e) => [e.id, e.from]), [[offer[1], 'Scouting']]);
  assert.equal(s.state.cur, 1);
  assert.ok(s.act({ type: 'scout', seat: 1, card: 0 }).ok);
  assert.equal(s.state.players[1].inventory.equipment[0].id, offer[0]);
  assert.ok(s.act({ type: 'scout', seat: 2, card: 1 }).ok);
  assert.equal(s.state.players[2].inventory.equipment[0].id, offer[3]);
  assert.equal(s.state.phase, 'idle');
  assert.equal(s.state.cur, 0);
  assert.equal(s.state.scouting, null);
  assert.equal(s.state.decks.equipment.length, deck + 1, 'the one left over is back');
  assert.ok(s.state.decks.equipment.includes(offer[2]), 'shuffled into the deck');
  assert.ok(s.act({ type: 'roll', seat: 0 }).ok);
});

test('(TOC Speed B) solo: two cards, one choice; turned off, no scouting', () => {
  const s = setup(1);
  assert.equal(s.state.scouting.offer.length, 2);
  assert.ok(s.act({ type: 'scout', seat: 0, card: 0 }).ok);
  assert.equal(s.state.phase, 'idle');
  assert.equal(setup(2, false).state.phase, 'idle');
});

test('the story follows the night’s monster’s stars (re-rated by the 75% rule, 2026-12-27)', async () => {
  const { SCOUTING_STORY } = await import('../src/game/rules.js');
  const { MONSTER_CARDS } = await import('../src/game/cards/monsters.js');
  const by = Object.fromEntries(MONSTER_CARDS.map((c) => [c.id, c.stars]));
  for (const id of ['barghest', 'malformed-werewolf', 'goblin']) assert.equal(by[id], 1, id);
  for (const id of ['white-lady', 'poltergeist', 'skinwalker', 'ushi-oni']) assert.equal(by[id], 2, id);
  assert.equal(by.shambler, 4);
  for (const id of ['redcap', 'banshee', 'hellhounds', 'shadow-people', 'strigoi']) assert.equal(by[id], 3, id);
  for (const id of ['werewolf', 'wendigo', 'lesser-rakshasa', 'adze', 'barghest-pack']) assert.equal(by[id], 4, id);
  for (const id of ['alpha-pack', 'red-monarch']) assert.equal(by[id], 5, id);
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 3, scout: true, config: { players: 2, monster: 'mystery' } });
  const stars = MONSTER_CARDS.find((c) => c.id === state.mystery.monster).stars;
  assert.equal(state.scouting.stars, stars);
  assert.equal(state.scouting.story, SCOUTING_STORY[stars]);
  assert.equal(Object.keys(SCOUTING_STORY).length, 5);
});
