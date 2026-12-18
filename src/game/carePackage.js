// Care Packages and the night's end (after midnight).
//
// The night: 24 turns after midnight. At 19 a warning (5 left); when the 24th
// is over and the monster still stands, the team is Lost in the night and
// everyone loses.
//
// Care Packages: every 6 turns after midnight (6, 12, 18) a military crate
// falls from a purple portal onto a random Investigation marker (investigated
// or not); the marker is a crate from then on. It holds the players' number + the
// TOC's Speed bonus of Equipment cards from the deck (toc.js; 5 before the TOC), each with its quality (the TOC's
// Engineering: +1 / +2), at least one with a skill in the monster's weakness elements
// (guaranteeWeakness); whoever stands on it takes what they want ('crate' action), and
// what they leave stays for the others. An empty crate is gone.
//   state.crates = [{ cell, items: [equipment id], quality?: [0 | 1 | 2, parallel to items] }]
//   state.midnightRound: the round midnight struck
import { weaknessesOf } from './rakshasa.js';
import { shamblerNight } from './shambler.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { drawCard, noteFound } from './decks.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { offerCount, dealQualities } from './toc.js';
import { arcaneSpec, crateSpots } from './tocSkills.js';
import { crateEarly, crateExtraCard, crateObols, crateAtMidnight } from './synergies.js';

export const NIGHT_TURNS = 24;
export const NIGHT_WARNING = 19;
export const CRATE_EVERY = 6;
export const CRATE_ITEMS = 5;   // (before the TOC, 2026-12-06: now offerCount)

// Turns since midnight (0 the turn it strikes), or null before it.
export const turnsAfterMidnight = (state) => (state.midnightRound === undefined || state.midnightRound === null ? null : state.round - state.midnightRound);
export const turnsLeftInNight = (state) => { const n = turnsAfterMidnight(state); return n === null ? null : Math.max(0, NIGHT_TURNS - n); };

export const crateAt = (state, cell) => (state.crates ?? []).find((c) => c.cell === cell) ?? null;

// A new turn after midnight has begun (endRound, after the round count moved on).
export function nightTurn(state, board, ctx, events) {
  const n = turnsAfterMidnight(state);
  if (n === null || state.phase === 'over' || state.won) return;   // a won game is over for the night too
  if (shamblerNight(state, board, n, ctx, events)) return;          // the Shambler: grows every 5 turns, bursts after 20
  if (n >= NIGHT_TURNS && state.secured) {   // the Red Monarch fell; its court is still about: a win all the same
    state.won = true; state.phase = 'over';
    ctx.log(state, 'Dawn comes. The Red Monarch fell in the night: the investigators win.');
    events.push({ type: 'won' });
    return;
  }
  if (n >= NIGHT_TURNS) {
    state.phase = 'over';
    state.lostInNight = true;
    ctx.log(state, `Dawn never comes. ${NIGHT_TURNS} turns after midnight the monster still stands: the team is Lost in the night, and everyone loses.`);
    events.push({ type: 'gameOver', lostInNight: true });
    return;
  }
  if (n === NIGHT_WARNING) {
    ctx.log(state, `The night is closing in: ${NIGHT_TURNS - n} turns left. Finish the monster before the night swallows the team.`);
    events.push({ type: 'nightWarning', left: NIGHT_TURNS - n });
  }
  // The TOC's Arcane (tocSkills.js): at SS one more at midnight (turn 0); from A the team picks where it lands (the
  // player whose turn it is: rules.js 'crateSpot').
  // Express Delivery (synergies.js): every crate comes 1 / 2 turns sooner.
  const early = Math.min(crateEarly(state), CRATE_EVERY - 1);
  if ((n > 0 && (n + early) % CRATE_EVERY === 0) || (n === 0 && (arcaneSpec(state).midnight || crateAtMidnight(state)))) crateDue(state, board, ctx, events);
}
// A Care Package is due: it falls (or, with the TOC's Arcane at A and up, waits for the team to choose where).
export function crateDue(state, board, ctx, events) {
  if (state.tutorial) return;   // the tutorial has none (docs/TUTORIAL.md §8: later systems)
  if (arcaneSpec(state).pick && crateSpots(state, board).length > 1) {
    state.cratePick = { round: state.round };
    ctx.log(state, 'A purple portal is opening: the TOC can steer it. Choose the Investigation marker the Care Package lands on.');
    events.push({ type: 'cratePick' });
  } else dropCrate(state, board, ctx, events);
}

// A crate falls on a random Investigation marker that doesn't hold one yet.
// Every Care Package holds at least one card with a skill in one of the
// monster's weakness elements (one that deals damage, if the deck has one). If
// none was drawn, one is swapped in from further down the Equipment deck: the
// card it replaces goes back where that one was. With none left in the deck
// (all in hands or spent), the package stays as drawn.
export function weakCard(id, weak) {
  return (EQUIPMENT_BY_ID[id]?.abilities ?? []).some((a) => a.kind && weak.includes(a.kind));
}
function guaranteeWeakness(state, items, ctx) {
  const m = state.monsters?.[0];
  const weak = m ? weaknessesOf(state, m) : [];   // (a Lesser Rakshasa's: only those uncovered)
  const deck = state.decks?.equipment;
  if (!weak.length || !items.length || !deck || items.some((id) => weakCard(id, weak))) return;
  const hits = (id) => (EQUIPMENT_BY_ID[id]?.abilities ?? []).some((a) => a.kind && weak.includes(a.kind) && a.fx?.dmg !== undefined);
  const candidates = deck.map((id, i) => i).filter((i) => weakCard(deck[i], weak));
  if (!candidates.length) return;
  const striking = candidates.filter((i) => hits(deck[i]));
  const pool = striking.length ? striking : candidates;
  const at = pool[ctx.randInt(state, pool.length)];
  const slot = ctx.randInt(state, items.length);
  [deck[at], items[slot]] = [items[slot], deck[at]];
}

export function dropCrate(state, board, ctx, events) {
  const g = board.grid;
  const spots = g.cells.map((c, i) => (c.marker === 'investigation' && !crateAt(state, i) ? i : -1)).filter((i) => i >= 0);
  if (!spots.length) return null;
  const cell = spots.includes(ctx.spot) ? ctx.spot : spots[ctx.randInt(state, spots.length)];   // (ctx.spot: the team's pick)
  const items = [];
  for (let k = 0; k < offerCount(state) + crateExtraCard(state); k++) { const id = drawCard(state, 'equipment'); if (id) items.push(id); }
  guaranteeWeakness(state, items, ctx);
  if (!items.length) { ctx.log(state, 'A purple portal opens in the sky, but the Care Package it drops is empty: the Equipment deck has run out.'); return null; }
  const quality = dealQualities(state, items.length);
  // Supply Drop (synergies.js): Obols from the bag ride along, for the first to take from the crate.
  const nth = state.cratesDropped ?? 0;
  state.cratesDropped = nth + 1;
  const obols = [];
  for (let k = crateObols(state, nth); k > 0 && state.bag?.length; k--) obols.push(state.bag.splice(ctx.randInt(state, state.bag.length), 1)[0]);
  (state.crates ??= []).push({ cell, items, ...(quality.some(Boolean) ? { quality } : {}), ...(obols.length ? { obols } : {}) });
  if (obols.length) ctx.log(state, `Supply Drop: ${obols.length} Obol${obols.length === 1 ? '' : 's'} packed in with it.`);
  const { x, y } = g.coords(cell);
  ctx.log(state, `A Care Package falls from a purple portal at ${String.fromCharCode(65 + x)}${y + 1}: ${items.length} pieces of Equipment inside. Stand on it to take what you need.`);
  events.push({ type: 'carePackage', cell, items: items.length });
  return cell;
}

// Take item `k` from the crate under the current player.
export function takeFromCrate(state, pl, k, ctx, events) {
  const crate = crateAt(state, pl.pos);
  if (!crate) return 'no Care Package here';
  const id = crate.items[k];
  if (!id) return 'not in the crate';
  crate.items.splice(k, 1);
  const q = crate.quality?.splice(k, 1)[0] ?? 0;
  const card = EQUIPMENT_BY_ID[id];
  const name = `${card?.name ?? id}${q ? ` +${q}` : ''}`;
  pl.inventory.equipment.push(noteFound(state, { id, label: name, from: 'Care Package', ...(q ? { quality: q } : {}) }));
  if (crate.obols?.length) {
    for (const type of crate.obols) pl.inventory.obolcraft.push({ type, at: 'Care Package', turn: state.round });
    ctx.log(state, `${pl.name} also takes the Supply Drop's ${crate.obols.length} Obol${crate.obols.length === 1 ? '' : 's'}.`);
    delete crate.obols;
  }
  ctx.log(state, `${pl.name} takes the ${name} from the Care Package${crate.items.length ? ` (${crate.items.length} left)` : ': it is empty'}.`);
  events.push({ type: 'crateTake', seat: pl.seat, cell: crate.cell, item: id, left: crate.items.length });
  if (!crate.items.length) state.crates = state.crates.filter((c) => c !== crate);
  return null;
}
