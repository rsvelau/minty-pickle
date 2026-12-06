// The play deck (decks.js dealPlayDeck; designer, 2026-12-04): 50 cards, 35% non-elemental, the rest spread over the
// six elements with the monster's weaknesses weighted 1.5, rarer cards likelier for stronger teams, hidden from players.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { publicState } from '../src/game/mystery.js';
import { deckShares, elementsOf, rarityWeight, ELEMENTS_IN_DECK, PLAY_DECK } from '../src/game/decks.js';
import { EQUIPMENT_BY_ID, EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';
import { gradeValue } from '../src/game/cards/characters.js';

function board() {
  const g = new GridState(10, 10);
  for (let x = 0; x < 10; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(9, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  g.apply(g.index(2, 5), { marker: 'investigation' }, { silent: true });
  return createBoard(g);
}

test('shares: 35% non-elemental, the rest even, a weakness 1.5×', () => {
  const even = deckShares(50, []);
  assert.equal(even.none, 18);
  assert.equal(Object.values(even).reduce((a, b) => a + b, 0), 50);
  for (const e of ELEMENTS_IN_DECK) assert.ok(even[e] === 5 || even[e] === 6);
  const wolf = deckShares(50, ['silver']);
  assert.equal(wolf.silver, 7);
  for (const e of ELEMENTS_IN_DECK.filter((x) => x !== 'silver')) assert.ok(wolf[e] <= 5);
});

test('every element has at least 10 cards in the pool', () => {
  for (const e of ELEMENTS_IN_DECK) assert.ok(EQUIPMENT_CARDS.filter((c) => elementsOf(c).includes(e)).length >= 10, e);
});

test('a game deals 50 cards, leaning to the weakness; the deck is hidden from players', () => {
  const b = board();
  let silver = 0, fire = 0, none = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { state } = newGame(b, { seed, config: { monsterPick: 'werewolf' } });
    assert.equal(state.mystery.monster, 'werewolf');
    assert.equal(state.decks.equipment.length, PLAY_DECK);
    const els = state.decks.equipment.map((id) => elementsOf(EQUIPMENT_BY_ID[id]));
    silver += els.filter((x) => x.includes('silver')).length;
    fire += els.filter((x) => x.includes('fire')).length;
    none += els.filter((x) => !x.length).length;
    const pub = publicState(state);
    assert.equal(pub.decks.equipment.length, PLAY_DECK);
    assert.ok(pub.decks.equipment.every((x) => x === null));
  }
  assert.ok(none / 20 >= 17 && none / 20 <= 18, `non-elemental ${none / 20}`);
  assert.ok(silver > fire, `silver ${silver} vs fire ${fire}`);
});

test('the same seed deals the same deck; playDeck 0 keeps the whole pool', () => {
  const b = board();
  const a = newGame(b, { seed: 9 }).state.decks.equipment;
  const c = newGame(b, { seed: 9 }).state.decks.equipment;
  assert.deepEqual(a, c);
  assert.equal(newGame(b, { seed: 9, config: { playDeck: 0 } }).state.decks.equipment.length, EQUIPMENT_CARDS.length);
});

test('rarity: rarer cards weigh more for stronger teams, never nothing for weak ones', () => {
  const D = gradeValue('D'), S = gradeValue('S');
  for (const r of ['uncommon', 'rare', 'legendary']) {
    assert.ok(rarityWeight(r, S) > rarityWeight(r, D) || r === 'uncommon');
    assert.ok(rarityWeight(r, D) > 0.1);
  }
  assert.ok(rarityWeight('common', D) > rarityWeight('common', S));
  assert.ok(rarityWeight('legendary', S) / rarityWeight('common', S) > rarityWeight('legendary', D) / rarityWeight('common', D));
});

test('the non-elemental share leans to weapons (2×)', async () => {
  const { isWeapon } = await import('../src/game/decks.js');
  const b = board();
  const poolNone = EQUIPMENT_CARDS.filter((c) => !elementsOf(c).length);
  const poolShare = poolNone.filter(isWeapon).length / poolNone.length;
  let w = 0, n = 0;
  for (let seed = 1; seed <= 20; seed++) {
    for (const id of newGame(b, { seed }).state.decks.equipment) {
      const c = EQUIPMENT_BY_ID[id];
      if (elementsOf(c).length) continue;
      n++; if (isWeapon(c)) w++;
    }
  }
  assert.ok(w / n > poolShare + 0.1, `${w / n} vs pool ${poolShare}`);
});
