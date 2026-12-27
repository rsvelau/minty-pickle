// The Snuffer (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★★, the Shade family's third rung: the thing that goes
// down the street at night with two long fingers, and leaves it darker behind it.
//
// The rules (toughness 4; 6 in the dark, none in the light: `shadowBound`, shade.js):
//   Snuff           as its turn starts it puts out one light within 4 spaces (walls are no help): the nearest light in
//                   someone's hand; else the nearest one the team has set down, thrown or fired; else the nearest of the
//                   town's lamps. The Votive Candle can't be put out. A lamp put out stays out all night.
//   Pinch Out       Pursue (6) and Attack (6), 2 more if it has put out a light this turn.
//   Breath of Soot  everyone it can see on a dark space within 3.
//   Draw the Dark   it puts out another light, then goes up to 4 into the dark.
//   The breaker     from a space beside the Substation, on your turn, no die: every lamp it put out comes back on. Once a
//                   night. (Hawthorn Bend E8-E9, Elderwood Manor I15-J15, Cape Lament O14-P14; from outside, not through a shop's wall.)
//
// The designer's answers (2026-12-27): 1. build it as written; 2. the lamps stay out all night, the Substation turns
// them back on once (this also tries out the Long Dark's rule). No balance runs until the whole family is built.
// Claude's: the town's lamps are its street lamps, path lanterns and gaslights, not a room's own light or the van's
// headlights; it can't snuff while stunned, hoisted or interrupted, but can in a trap.
//
// state.lampsOut: the cells whose lamps are out (always a new list, never changed in place: board.js syncLamps).
// The numbers sit on the card (`snuffer`), so CARD='{"snuffer":{"snuffer":{"reach":3}}}' tries others.
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { theLongDark, quarterError, relight } from './longDark.js';
import { cellRange } from './cards/injuries.js';
import { litAt } from './light.js';
import { canSee } from './sight.js';
import { cellLabel } from '../core/state.js';

export const SNUFFER_DEFAULTS = { reach: 4, bonus: 2 };
export const snufferOf = (kind) => (MONSTER_BY_ID[kind]?.snuffer ? { ...SNUFFER_DEFAULTS, ...MONSTER_BY_ID[kind].snuffer } : null);
export const isSnuffer = (monster) => !!snufferOf(monster?.kind);

const HELD = new Set(['torch', 'skull', 'beam', 'glare']);   // in someone's hand (the candle too, but it can't be put out)
const NAMES = { torch: 'torch', skull: 'skull lantern', beam: 'flashlight', glare: 'flashlight', lantern: 'lantern', salt: 'salt lamp', flare: 'flare', signal: 'signal flare', road: 'road flare' };

// The light it puts out next, from where it stands: { light } (one of state.lights), { lamp: cell }, or null.
export function nextSnuff(state, board, monster) {
  const g = board.grid, { reach } = snufferOf(monster.kind);
  const near = (list) => list.map((e) => ({ ...e, d: e.at >= 0 ? cellRange(g, monster.pos, e.at) : Infinity })).filter((e) => e.d <= reach).sort((a, b) => a.d - b.d || a.at - b.at)[0];
  const team = (state.lights ?? []).filter((l) => l.kind !== 'candle' && l.until >= state.round);
  const hand = near(team.filter((l) => HELD.has(l.kind) && !state.players[l.seat]?.dead).map((light) => ({ light, at: state.players[light.seat]?.pos ?? -1 })));
  if (hand) return hand;
  const set = near(team.filter((l) => !HELD.has(l.kind)).map((light) => ({ light, at: light.at ?? -1 })));
  if (set) return set;
  if (board.powerOut) return null;   // a Power Outage: the lamps are out already
  const out = new Set(state.lampsOut ?? []);
  return near(g.cells.flatMap((c, at) => (c.lamp && g.lampOn(at) && !out.has(at) ? [{ lamp: at, at }] : []))) ?? null;
}
const without = (state, it) => (it.light ? { lights: state.lights.filter((l) => l !== it.light) } : { lampsOut: [...(state.lampsOut ?? []), it.lamp] });

// It puts one out. Returns whether it did.
export function snuffOne(state, board, monster, ctx, events) {
  const it = nextSnuff(state, board, monster);
  if (!it) return false;
  Object.assign(state, without(state, it));
  board.syncLamps?.(state);
  monster.snuffedNow = true;
  const { x, y } = board.grid.coords(it.at);
  const what = it.light ? (HELD.has(it.light.kind) ? `${state.players[it.light.seat].name}'s ${NAMES[it.light.kind]}` : `the ${NAMES[it.light.kind] ?? 'light'} at ${cellLabel(x, y)}`) : `the lamp at ${cellLabel(x, y)}, for the night`;
  ctx.log(state, `The ${MONSTER_BY_ID[monster.kind].name} pinches out ${what}.`);
  events.push({ type: 'objStep', cell: it.at, text: 'Light out' });
  return true;
}
// The state as it will be once it has put out its next light (the danger marks and the preview; nothing changes).
// Whoever asks puts the board's lamps back after (board.syncLamps).
export function dimmed(state, board, monster) {
  const it = nextSnuff(state, board, monster);
  if (!it) return state;
  const next = { ...state, ...without(state, it) };
  board.syncLamps?.(next);
  return next;
}

// Who Breath of Soot falls on: everyone it can see on a dark space within n.
export const inSoot = (state, board, pos, n, pool) =>
  pool.filter((pl) => cellRange(board.grid, pos, pl.pos) <= n && !litAt(state, board, pl.pos) && (pl.pos === pos || canSee(board.grid, pos, pl.pos)));

// --- The Substation's breaker ---------------------------------------------------------------------------------------
// (Outside only: not through the wall of the shop next door; designer, 2026-12-27.)
const byIt = (g, cell) => cell >= 0 && g.cells[cell].area !== 'indoor' && g.cells.some((c, i) => c.sub === 'substation' && cellRange(g, i, cell) <= 1);
export const breakerCells = (g) => g.cells.flatMap((c, i) => (c.walkable && byIt(g, i) ? [i] : []));
// Why they can't throw it ('' : they can).
export function breakerError(state, board, pl) {
  if (theLongDark(state)) { const e = quarterError(state); if (e) return e; }   // the Long Dark: a quarter at a time (longDark.js)
  else if (!state.lampsOut?.length) return 'every lamp in town is lit';
  else if (state.breakerThrown) return 'the breaker has burnt out';
  return byIt(board.grid, pl.pos) ? '' : 'stand beside the Substation, outside';
}
export function resetBreaker(state, board, pl, log, events, randInt = () => 0) {
  if (theLongDark(state)) { relight(state, board, pl, log, randInt, events); return; }
  const n = state.lampsOut.length;
  state.lampsOut = [];
  state.breakerThrown = true;
  board.syncLamps?.(state);
  log(state, `${pl.name} throws the breaker at the Substation: ${n === 1 ? 'the lamp comes' : `${n} lamps come`} back on. It sparks and burns out; it won't work again tonight.`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'Power back' });
}

// What the monster row shows.
export function snufferStatus(state, monster) {
  if (!isSnuffer(monster) || monster.minion) return '';
  const n = state.lampsOut?.length ?? 0;
  return n ? `${n} lamp${n === 1 ? '' : 's'} out` : 'Every lamp lit';
}
