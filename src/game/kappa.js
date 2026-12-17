// The Kappa (designer, 2026-12-15): a ★ Physical yōkai of Japanese folklore, the river imp. A standalone base monster,
// a plain Kill. The question it asks: spend your dice on blows, or on manners?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A child-sized river imp, webbed and beaked, that lives in    -> Wet Trail and Claw Marks; its Lair a Hidden
//      rivers and ponds and leaves wet footprints.                     Cavern (the riverbank hollow).
//   2. It challenges people to sumo and drags them into the water. -> Wrestle; Pull Under (2 dice).
//   3. The dish on its head holds water, the source of its          -> the Dish (below).
//      strength; spilled, it is weak until it refills it.
//   4. It is compulsively polite: bow to it, it bows back, and      -> Bow: the mirror (below).
//      the water spills.
//   5. It refills the dish at the river.                            -> it refills after its next turn; Back to the
//                                                                      River, its face-6 retreat.
//   6. It hates iron (and sesame, and ginger).                       -> weak to iron.
//   7. People leave it cucumbers.                                    -> (not used)
// Fae: the folk-spirit trait the cards already know (the Rusty Bear Trap holds a Fae 2 turns).
//
// The designer's answers (2026-12-15):
//   1. Build it.
//   4. Bowing: "maybe a 'mirror' effect, where the Kappa rolls specific dice and the player must exactly match them to
//      bow".
//
// The rules:
//   The Dish   each round, as it rolls its action dice, it also rolls its Dish (`dish` dice: kappaOf), shown to everyone.
//   Bow        on your turn, beside it (Close range), spend free rolled dice (not slotted or spent) that mirror its Dish
//              exactly, the same faces (a Dish of 3 and 5 takes a 3 and a 5). It bows back and the water spills.
//   Spilled    no toughness, and its attacks deal half (rounded down), through its next turn. As it rolls for the next
//              round it refills the dish and rolls a new Dish. So a bow pays off for the teammates still to play this
//              round: bow early, then strike.
//   (First built with the spill lasting until a face-6 Refill the Dish: a bow spilled it for the rest of the fight,
//   about 1.3 bows and 0.35 refills a game, and all-D won 98%. A round's spill makes the bow a timing play.)
//
// The numbers sit on the card (`kappa`), so CARD='{"kappa":{"kappa":{"dish":1}}}' tries others in a playtest.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Physical; Drag Marks to the Water, Offerings Licked Clean, A Child's Shoe; Hidden Cavern; the Weeping Kappa:
//   Physical; Drag Marks to the Water, Offerings Licked Clean, Long Wet Hair; Hidden Cavern.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { inFlood } from './eventPlay.js';

// `flooded`: the Weeping Kappa's Overflowing, a bigger Dish while it stands in floodwater (2026-12-17; needs `board`).
export const KAPPA_DEFAULTS = { dish: 2, flooded: 0 };
export const kappaOf = (kind) => ({ ...KAPPA_DEFAULTS, ...(MONSTER_BY_ID[kind]?.kappa ?? {}) });
export const hasDish = (monster) => !!MONSTER_BY_ID[monster?.kind]?.dish;
export const spilled = (monster) => hasDish(monster) && !!monster.spilled;

const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
export const dishText = (dish) => (dish ?? []).map((v) => FACES[v] ?? v).join('');

// A new round: refill the dish if it spilled, and roll the Dish. `roll` gives one die (1-6).
export function rollDish(state, monster, roll, ctx = null, board = null) {
  if (!hasDish(monster)) return;
  if (monster.spilled) { const line = refill(state, monster); if (line) ctx?.log?.(state, line); }
  const k = kappaOf(monster.kind);
  const over = overflowing(state, board, monster);
  monster.dish = Array.from({ length: over ? k.flooded : k.dish }, roll).sort((a, b) => a - b);
  if (over) ctx?.log?.(state, `The ${MONSTER_BY_ID[monster.kind].name} stands in floodwater: its dish overflows (${k.flooded} dice).`);
  ctx?.log?.(state, `The ${MONSTER_BY_ID[monster.kind].name}'s dish brims with water: bow to it with ${monster.dish.join(' and ')} to spill it.`);
}

// Overflowing: a Dish of `flooded` dice while it stands in floodwater (eventPlay.js inFlood).
export const overflowing = (state, board, monster) => !!(board && kappaOf(monster.kind).flooded && monster.pos >= 0 && inFlood(state, board, monster.pos));

// A Kappa beside `pl` with a full dish, or null.
export function kappaBeside(state, board, pl) {
  return (state.monsters ?? []).find((m) => hasDish(m) && m.pos >= 0 && !m.spilled && (m.dish ?? []).length
    && cellRange(board.grid, pl.pos, m.pos) <= RANGE.close) ?? null;
}

// Do these dice values mirror the Dish exactly?
export function mirrors(dish, values) {
  if (!dish?.length || values.length !== dish.length) return false;
  const a = [...values].sort((x, y) => x - y);
  return dish.every((v, k) => v === a[k]);
}

// The free dice (indices into the pool) that mirror the Dish, or null: for the skill and the bots.
export function mirrorDice(dish, free) {
  const left = [...free];
  const out = [];
  for (const v of dish ?? []) {
    const k = left.findIndex((d) => d.v === v);
    if (k < 0) return null;
    out.push(left[k].n);
    left.splice(k, 1);
  }
  return out.length ? out : null;
}

// `pl` bows; it bows back and spills its dish. A line for the log.
export function bow(state, monster, pl) {
  monster.spilled = true;
  const was = monster.dish ?? [];
  monster.dish = [];
  return `${pl.name} bows deeply to the ${MONSTER_BY_ID[monster.kind].name} (${was.join(' and ')}). It bows back, and the water spills from its dish: no toughness, and its blows are half as strong through its next turn.`;
}

// Its Refill the Dish action: full again. A line for the log, or ''.
export function refill(state, monster) {
  if (!spilled(monster)) return '';
  monster.spilled = false;
  return `The ${MONSTER_BY_ID[monster.kind].name} scoops water into its dish: its strength returns.`;
}

// What the monster row shows: "Dish 3 · 5" or "Spilled".
export const kappaStatus = (monster) => (!hasDish(monster) ? '' : monster.spilled ? 'Spilled' : (monster.dish ?? []).length ? `Dish ${monster.dish.join(' · ')}` : '');
