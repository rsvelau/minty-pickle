// The Duppy (designer, 2026-12-15): a ★ Spiritual Spirit of Caribbean folklore (Jamaica above all), the restless dead
// that walks at night. A standalone base monster and a plain Kill, whose counterplay sends the team to the sites: the
// hybrid the win-condition mix leaves room for (docs/MONSTER_DESIGN.md §3.5). The question it asks: when to spend
// what you went out of your way to fetch?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. The duppy is a person's spirit that hasn't gone to rest; it   -> a Spiritual Spirit; Echoing Voices; its Lair
//      calls your name in the dark, and lingers by graves.             the Ossuary (the death-bound Lair).
//   2. It can't count past what it sees: seeds, rice or salt         -> Scatter (below): it stops to count.
//      scattered in its path must all be counted, and it's dawn
//      before it's done.
//   3. People keep seeds and peas by the door for it.                -> the handfuls are fetched: dry beans at the
//                                                                      Market, beads at the Boutique (the designer).
//   4. Its breath and touch bring sickness and wither.               -> Withered Remains; Duppy Breath.
//   5. Salt keeps it off; fire too.                                  -> weak to salt and fire.
//
// The designer's answers (2026-12-15):
//   1. Build it, with the scatter collected from objective markers: dry beans at the Market, beads at the Boutique.
//   5. How many scatters: "this should sort itself out with the objective markers" (one handful of each at a time,
//      fetched again from the site: objectives/verbs.js collect).
//
// The rules:
//   Handfuls   the script (objectives/scripts.js) has two collect steps: dry beans at the Market, beads at the
//              Boutique. Each investigator carries one handful of each at a time, and can go back for more.
//   Scatter    on your turn, scatter a handful you carry on your own space (the 'scatter' action, any time on your
//              turn: before midnight too). It lies there until the Duppy counts it.
//   Counting   when the Duppy starts an action beside or on a scattered space, or steps onto or beside one, it stops
//              and counts every grain: the handful is used up and the rest of its turn is lost. (`stall` on the
//              card, in turns: 1 for now.)
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Spiritual; Roots Grown Overnight, Offerings Licked Clean, Esoteric Symbols; Ossuary.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { cellLabel } from '../core/state.js';

export const HANDFULS = { beans: 'dry beans', beads: 'beads' };
export const counts = (monster) => !!MONSTER_BY_ID[monster?.kind]?.counts;

const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };
const handfulOf = (pl) => (pl.carry ?? []).findIndex((c) => HANDFULS[c.item]);

// Can `pl` scatter now? An error, or null.
export function scatterError(state, pl) {
  if (handfulOf(pl) < 0) return 'carry a handful of dry beans (the Market) or beads (the Boutique)';
  if ((state.scatters ?? []).some((s) => s.cell === pl.pos)) return 'this space is scattered already';
  return null;
}

// `pl` scatters a handful (beans first) on their own space. A line for the log.
export function scatter(state, board, pl, item = null) {
  const k = item ? (pl.carry ?? []).findIndex((c) => c.item === item) : handfulOf(pl);
  const [h] = pl.carry.splice(k < 0 ? handfulOf(pl) : k, 1);
  (state.scatters ??= []).push({ cell: pl.pos, item: h.item });
  return `${pl.name} scatters ${HANDFULS[h.item]} on ${label(board, pl.pos)}.`;
}

// A scattered space on or beside `cell`, or null.
export function scatterNear(state, board, cell) {
  return (state.scatters ?? []).find((s) => cellRange(board.grid, s.cell, cell) <= RANGE.close) ?? null;
}

// The Duppy at `cell` (starting an action, or having stepped there): a handful on or beside it makes it stop and count.
// True when it does (its turn is over); the handful is used up.
export function countHere(state, board, monster, cell, ctx, events) {
  if (!counts(monster)) return false;
  const s = scatterNear(state, board, cell);
  if (!s) return false;
  state.scatters = state.scatters.filter((x) => x !== s);
  monster.counting = true;
  ctx.log(state, `The ${MONSTER_BY_ID[monster.kind].name} stops at the ${HANDFULS[s.item]} scattered on ${label(board, s.cell)} and must count every one. Its turn is lost to counting.`);
  events.push({ type: 'objStep', cell: s.cell, text: 'It stops to count' });
  return true;
}
