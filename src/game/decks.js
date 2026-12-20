// Decks: which cards are in a game, shuffled with the game's seeded dice.
//
// Game settings choose the cards (Settings → Cards in the game). The config
// holds only changes from the default of one copy each:
//   config.deckCounts = { 'equipment:crowbar': 0, 'events:sinkhole': 2, 'monsters:wendigo': 0, ... }
// Monsters set to 0 leave the random mystery pool (a specific monster chosen
// in New game is still played).
//
// In the game state:
//   state.decks = { equipment: [ids, top last], events: [...], eventDiscard: [...] }
// Mindsets are shuffled into the Event deck: they are discovered like events.
// Drawing takes from the top; a card drawn is out of the deck (one copy = once
// per game), except where a card says it goes back (Haunted Portrait, later).
import { EQUIPMENT_CARDS, EQUIPMENT_BY_ID } from './cards/equipment.js';
import { EVENT_CARDS, EVENT_BY_ID, MINDSET_CARDS, MINDSET_BY_ID } from './cards/events.js';
import { MONSTER_CARDS, MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { overallValue, gradeValue } from './cards/characters.js';
import { characterOf } from './stats.js';

export const DECKS = {
  equipment: { label: 'Equipment', cards: EQUIPMENT_CARDS },
  events: { label: 'Events', cards: EVENT_CARDS },
  mindsets: { label: 'Mindsets', cards: MINDSET_CARDS },
  monsters: { label: 'Monsters', cards: MONSTER_CARDS.filter((c) => !c.summonOnly), maxCopies: 1 },   // (summon-only raiders are never hunted)
};
export const MAX_COPIES = 3;

// How many copies of a card the config puts in the game.
export function copiesOf(config, deck, id) {
  const n = config?.deckCounts?.[`${deck}:${id}`];
  const max = DECKS[deck]?.maxCopies ?? MAX_COPIES;
  return Number.isInteger(n) ? Math.max(0, Math.min(max, n)) : 1;
}
// Card ids in a deck, one entry per copy (unshuffled).
export function deckList(config, deck) {
  return DECKS[deck].cards.flatMap((c) => Array(copiesOf(config, deck, c.id)).fill(c.id));
}

function shuffle(list, randInt, state) {
  for (let i = list.length - 1; i > 0; i--) { const j = randInt(state, i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

// Build and shuffle the decks for a new game. `owned` equipment (from an older
// save) stays out of the deck.
export function setupDecks(state, randInt, owned = []) {
  const equipment = deckList(state.config, 'equipment');
  for (const id of owned) { const k = equipment.indexOf(id); if (k >= 0) equipment.splice(k, 1); }
  state.decks = {
    equipment: shuffle(equipment, randInt, state),
    events: shuffle([...deckList(state.config, 'events'), ...deckList(state.config, 'mindsets')], randInt, state),
    eventDiscard: [],
  };
}

// The play deck (designer, 2026-12-04). A game doesn't use the whole Equipment pool: it deals a deck of
// config.playDeck cards (default 50; 0 = the whole pool) once the monster is chosen:
//   35% non-elemental (cards with no elemental skill), the rest split across the six elements, each element's
//   share weighted 1, the monster's weaknesses 1.5 (a slight bias: the players are a little likelier to draw
//   what hurts it). Immunities aren't weighed. A card counts toward every element it has a skill of. The Lesser
//   Rakshasa's secret weaknesses count; the Shambler, weak to everything, gets an even split.
//   Rarity: within each share, cards are picked by weight, a rarer card weighing less, and less still for a weaker
//   team: the team's grade (the average of its characters' overall grades; B without characters) moves each rarity's
//   weight by its factor per grade above or below B. A D team still sees Rares and Legendaries, just fewer.
//   An element short of cards passes its places on to the rest of the pool.
// Hidden from the players (publicState): the deck's make-up would point at the monster.
export const PLAY_DECK = 50;
export const NON_ELEMENTAL_SHARE = 0.35;
export const WEAKNESS_BIAS = 1.5;
export const RARITY_WEIGHT = {   // [weight at grade B, × per grade above B (÷ per grade below)]
  common: [1, 0.9], uncommon: [0.7, 1], rare: [0.45, 1.1], epic: [0.35, 1.15], legendary: [0.25, 1.2],
};
export const NONE_WEAPON_BIAS = 2;   // in the non-elemental share, a card that deals damage weighs double
export const isWeapon = (card) => card.abilities.some((a) => a.fx?.dmg !== undefined);
export const ELEMENTS_IN_DECK = Object.keys(DAMAGE_KINDS);
export const elementsOf = (card) => [...new Set(card.abilities.map((a) => a.kind).filter((k) => k && DAMAGE_KINDS[k]))];

// The team's grade as a number (E 0 … SS 6; B 3).
export function teamGrade(state) {
  const vals = (state.players ?? []).map((pl) => characterOf(state, pl)).filter(Boolean).map(overallValue);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : gradeValue('B');
}
export function rarityWeight(rarity, grade) {
  const [w, f] = RARITY_WEIGHT[rarity] ?? RARITY_WEIGHT.common;
  return w * f ** (grade - gradeValue('B'));
}
// How many cards of each share: { none, silver, salt, ... } adding up to `size`.
export function deckShares(size, weak = []) {
  const none = Math.round(size * NON_ELEMENTAL_SHARE);
  const rest = size - none;
  const w = ELEMENTS_IN_DECK.map((e) => (weak.includes(e) ? WEAKNESS_BIAS : 1));
  const total = w.reduce((a, b) => a + b, 0);
  const exact = w.map((x) => (rest * x) / total);
  const n = exact.map(Math.floor);
  let left = rest - n.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (left <= 0) break; n[i]++; left--; }
  return Object.fromEntries([['none', none], ...ELEMENTS_IN_DECK.map((e, i) => [e, n[i]])]);
}
// The monster's weaknesses as the deck sees them (the Rakshasa's secret two included).
function deckWeakness(state) {
  const id = state.mystery?.monster ?? state.config?.monster;
  const card = MONSTER_BY_ID[id];
  if (!card) return [];
  if (card.hiddenWeakness) return state.secretWeak?.kinds ?? [];
  return card.weakness ?? [];
}
// Deal the play deck from state.decks.equipment (setupDecks' shuffled pool), with the game's seeded dice.
export function dealPlayDeck(state, randInt) {
  const size = Number(state.config?.playDeck ?? PLAY_DECK);
  const pool = state.decks?.equipment ?? [];
  if (!size || pool.length <= size) return;
  const grade = teamGrade(state);
  const left = pool.map((id) => ({ id, els: elementsOf(EQUIPMENT_BY_ID[id]), wpn: isWeapon(EQUIPMENT_BY_ID[id]), w: Math.max(1, Math.round(1000 * rarityWeight(EQUIPMENT_BY_ID[id].rarity, grade))) }));
  const fits = (c, share) => (share === 'none' ? !c.els.length : c.els.includes(share));
  const pick = (share) => {
    const can = left.filter((c) => share === null || fits(c, share));
    if (!can.length) return null;
    const wt = (c) => c.w * (share === 'none' && c.wpn ? NONE_WEAPON_BIAS : 1);
    let r = randInt(state, can.reduce((s, c) => s + wt(c), 0));
    const c = can.find((x) => (r -= wt(x)) < 0) ?? can[can.length - 1];
    left.splice(left.indexOf(c), 1);
    return c.id;
  };
  const shares = deckShares(size, deckWeakness(state));
  // The shares with the fewest cards to choose from go first, so a card in two elements isn't spent where it's spare.
  const order = Object.keys(shares).sort((a, b) => left.filter((c) => fits(c, a)).length - left.filter((c) => fits(c, b)).length);
  const deck = [];
  let short = 0;
  for (const share of order) for (let k = 0; k < shares[share]; k++) { const id = pick(share); if (id) deck.push(id); else short++; }
  for (; short > 0; short--) { const id = pick(null); if (id) deck.push(id); }
  state.decks.equipment = shuffle(deck, randInt, state);
}

// The Event play deck (designer, 2026-12-04): a game deals config.eventDeck cards (default 40; 0 = every card) from
// the Event pool: 10% Globals, 10% Mindsets, 80% the rest (Events, Decisions, Cursed Objects, Hazards,
// Opportunities). Globals and Mindsets stay a small part of the deck: a share short of cards is NOT filled from
// another, so the deck is smaller than 40 while the pool is (2026-12-04: 4 Globals + 4 Mindsets + 28 others = 36).
// Picked evenly within each share, with the game's seeded dice.
export const EVENT_PLAY_DECK = 40;
export const EVENT_SHARES = { global: 0.1, mindset: 0.1 };   // the rest: 80%
export const eventShare = (id) => (MINDSET_BY_ID[id] ? 'mindset' : EVENT_BY_ID[id]?.category === 'global' ? 'global' : 'rest');
export function eventDeckShares(size) {
  const global = Math.round(size * EVENT_SHARES.global), mindset = Math.round(size * EVENT_SHARES.mindset);
  return { global, mindset, rest: size - global - mindset };
}
export function dealEventDeck(state, randInt) {
  const size = Number(state.config?.eventDeck ?? EVENT_PLAY_DECK);
  const pool = state.decks?.events ?? [];
  if (!size) return;
  const shares = eventDeckShares(size);
  const deck = [];
  for (const share of ['global', 'mindset', 'rest']) {
    const can = pool.filter((id) => eventShare(id) === share);
    for (let k = 0; k < shares[share] && can.length; k++) deck.push(can.splice(randInt(state, can.length), 1)[0]);
  }
  state.decks.events = shuffle(deck, randInt, state);
}

// Draw the top card; null when the deck is empty.
export function drawCard(state, deck) {
  const id = state.decks?.[deck]?.pop();
  if (!id) return null;
  if (deck === 'events') state.decks.eventDiscard.push(id);
  else if (deck === 'equipment') {   // seen by the team (the collection: game/collection.js)
    state.seenCards ??= { equipment: [] };
    if (!state.seenCards.equipment.includes(id)) state.seenCards.equipment.push(id);
  }
  return id;
}

// Give the current player an Equipment card from the deck. Returns the card or null.
export function drawEquipment(state, pl, from) {
  const id = drawCard(state, 'equipment');
  if (!id) return null;
  const card = EQUIPMENT_BY_ID[id];
  pl.inventory.equipment.push(noteFound(state, { id, label: card.name, from }));
  return card;
}

// Home Base (docs/FIELD_GEAR_SPEC.md §2): with a home (state.home, setup.home), every Equipment card the team gains in
// the hunt is noted (state.home.found), broken or spent later or not: after a win the pile is dealt from it. The loadout
// (brought from the Armory) isn't. Returns the item. No home: nothing noted (balance runs unchanged).
export function noteFound(state, item) {
  if (!state?.home || item.loadout) return item;
  item.found = state.home.found.length;
  state.home.found.push({ id: item.id, quality: item.quality | 0 });
  return item;
}
// The item's quality changed after it was noted (the Equipment recipe at the TOC's Alchemy).
export function renoteFound(state, item) {
  if (state?.home && item?.found !== undefined && state.home.found[item.found]) state.home.found[item.found].quality = item.quality | 0;
}

export const eventCard = (id) => EVENT_BY_ID[id] ?? (MINDSET_BY_ID[id] ? { ...MINDSET_BY_ID[id], category: 'mindset' } : null);
export const isMindset = (id) => !!MINDSET_BY_ID[id];
