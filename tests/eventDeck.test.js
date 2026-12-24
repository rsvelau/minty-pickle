// The Event play deck (decks.js dealEventDeck; designer, 2026-12-04): 40 cards, 10% Globals, 10% Mindsets, 80% the
// rest; a share short of cards isn't filled from another.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, migrateState } from '../src/game/rules.js';
import { eventDeckShares, eventShare, EVENT_PLAY_DECK } from '../src/game/decks.js';
import { EVENT_CARDS, EVENT_DECK, MINDSET_CARDS } from '../src/game/cards/events.js';

function board() {
  const g = new GridState(10, 10);
  for (let x = 0; x < 10; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(9, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  g.apply(g.index(2, 5), { marker: 'investigation' }, { silent: true });
  return createBoard(g);
}
const count = (deck) => deck.reduce((n, id) => (n[eventShare(id)]++, n), { global: 0, mindset: 0, rest: 0 });

test('shares: 40 cards = 4 Globals, 4 Mindsets, 32 the rest', () => {
  assert.equal(EVENT_PLAY_DECK, 40);
  assert.deepEqual(eventDeckShares(40), { global: 4, mindset: 4, rest: 32 });
});

test('a game deals the Event deck by shares, never topping one share up from another', () => {
  const pool = count([...EVENT_DECK.map((c) => c.id), ...MINDSET_CARDS.map((c) => c.id)]);
  const want = { global: Math.min(4, pool.global), mindset: Math.min(4, pool.mindset), rest: Math.min(32, pool.rest) };
  const seen = new Set();
  for (let seed = 1; seed <= 10; seed++) {
    const { state } = newGame(board(), { seed, config: { monsterPick: 'werewolf' } });
    assert.deepEqual(count(state.decks.events), want);
    assert.equal(new Set(state.decks.events).size, state.decks.events.length);
    state.decks.events.filter((id) => eventShare(id) === 'mindset').forEach((id) => seen.add(id));
  }
  assert.ok(seen.size > 4, 'different games deal different Mindsets');
});

test('eventDeck 0 keeps every card', () => {
  const { state } = newGame(board(), { seed: 3, config: { monsterPick: 'werewolf', eventDeck: 0 } });
  assert.equal(state.decks.events.length, EVENT_DECK.length + MINDSET_CARDS.length);
});

test('the Lost Child and the Frightened Twins are out of the game: never dealt, and gone from a saved deck', () => {
  assert.deepEqual(EVENT_CARDS.filter((c) => !EVENT_DECK.includes(c)).map((c) => c.id).sort(), ['frightened-twins', 'lost-child']);
  const { state } = newGame(board(), { seed: 3, config: { monsterPick: 'werewolf', eventDeck: 0 } });
  for (const id of ['lost-child', 'frightened-twins']) {
    assert.ok(!state.decks.events.includes(id));
    state.decks.events.push(id);
    assert.ok(!migrateState(JSON.parse(JSON.stringify(state))).decks.events.includes(id));
  }
});
