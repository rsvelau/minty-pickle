// The Corrupted Yaksha (designer, 2026-12-15): a ★★★★ Spiritual guardian of a sacred grove, of South and Southeast
// Asian folklore, gone vengeful. A plain Kill. The question it asks: hold your ground or lose it?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. Yakshas guard sacred trees and groves; shrines at the roots of   -> its Lair is its old shrine (Occult Ritual);
//      old trees honour them.                                              inside its grove it is at home (+2
//                                                                          toughness, heals 3 a turn).
//   2. A yaksha whose tree is felled turns vengeful and takes its       -> the Grove: it spreads 2 spaces a turn toward
//      forest back (the town was built on its felled grove).               the nearest investigator, through walls.
//   3. It strangles and devours travellers.                             -> Strangling Roots (Rooted); Root Surge.
//   4. It steps from tree to tree.                                      -> Through the Trees: from any grove space.
//   Fire burns the roots, salt poisons the soil (its weaknesses; each a hit on it and a blow at the grove).
//
// The designer's answers (2026-12-15):
//   1. The grove is capped at 20 spaces.
//   2. Cutting takes a die of your Fighting need.
//   3. Rooted: your movement costs double on your next turn.
//   4. When it dies the grove stays, as ugly, rooty, dead rough ground (2 movement a space) for the rest of the night.
//
// The rules:
//   The Grove        state.grove: cells. At midnight its Lair and the spaces around it (`start`, 3); at the end of each
//                    of its turns `spread` (2) more, toward the nearest investigator, up to `cap` (20). Walls and doors
//                    don't stop it; salted ground does. Each grove space costs investigators 2 movement.
//   At home          standing in its grove: +`tough` (2) toughness (monster.groveTough, read by toughnessOf), and at
//                    the end of its turn it heals `heal` (3).
//   Cut the roots    on or beside a grove space, a die of your Fighting need (B 4+): that space is cleared.
//   Burn             a fire blow at it burns the grove on its space and the spaces around it.
//   Salt             a salt blow at it withers the grove on its space and around it, for good (state.salted).
//   Rooted           pl.rooted = the round of their next turn: their movement costs double.
//   Dead grove       when it dies: state.deadGrove (the grove's cells), 2 movement a space, for the rest of the night.
//
// The numbers sit on the card (`grove`), so CARD='{"corrupted-yaksha":{"grove":{"cap":14}}}' tries others.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { gradeIn } from './stats.js';

export const GROVE_DEFAULTS = { start: 3, spread: 2, cap: 20, tough: 2, heal: 3, cost: 2 };
export const groveOf = (kind) => (MONSTER_BY_ID[kind]?.grove ? { ...GROVE_DEFAULTS, ...MONSTER_BY_ID[kind].grove } : null);
export const isYaksha = (monster) => !!groveOf(monster?.kind);
export const yakshaIn = (state) => (state.monsters ?? []).find(isYaksha) ?? null;
const name = (monster) => MONSTER_BY_ID[monster.kind].name;

export const inGrove = (state, cell) => (state.grove ?? []).includes(cell);
export const roughGround = (state, cell) => inGrove(state, cell) || (state.deadGrove ?? []).includes(cell);
const neighbours = (g, c) => {
  const { x, y } = g.coords(c);
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.inBounds(x + dx, y + dy)) out.push(g.index(x + dx, y + dy));
  return out;
};
const growable = (state, board, c) => board.grid.cells[c]?.walkable !== false && !inGrove(state, c) && !(state.salted ?? []).includes(c);

// Its toughness bonus where it stands (call after it moves, or the grove changes).
export function syncGrove(state) {
  const m = yakshaIn(state);
  if (!m) return;
  const g = groveOf(m.kind);
  m.groveTough = inGrove(state, m.pos) ? g.tough : 0;
}

// The grove at midnight: its Lair (where it rises) and the nearest spaces around it.
export function plantGrove(state, board, monster) {
  const g = groveOf(monster.kind);
  if (!g || state.grove?.length) return;
  state.grove = [monster.pos];
  grow(state, board, monster, g.start - 1, monster.pos);
  syncGrove(state);
}
// Grow `n` spaces, one at a time, toward `toward` (a cell; default the nearest investigator). Returns the new cells.
export function grow(state, board, monster, n, toward = null) {
  const g = groveOf(monster.kind);
  const grid = board.grid;
  state.grove ??= [];
  const fresh = [];
  for (let k = 0; k < n && state.grove.length < g.cap; k++) {
    const goal = toward ?? nearestInvestigator(state, board, monster)?.pos ?? monster.pos;
    const frontier = [...new Set(state.grove.flatMap((c) => neighbours(grid, c)))].filter((c) => growable(state, board, c));
    if (!frontier.length) break;
    frontier.sort((a, b) => cellRange(grid, a, goal) - cellRange(grid, b, goal) || a - b);
    state.grove.push(frontier[0]);
    fresh.push(frontier[0]);
  }
  state.groveGrown = (state.groveGrown ?? 0) + fresh.length;
  syncGrove(state);
  return fresh;
}
function nearestInvestigator(state, board, monster) {
  return state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0)
    .sort((a, b) => cellRange(board.grid, monster.pos, a.pos) - cellRange(board.grid, monster.pos, b.pos))[0] ?? null;
}

// The end of its turn: at home it heals; then the grove spreads. Returns the log lines (and the heal, for the event).
export function groveTurn(state, board, monster) {
  const g = groveOf(monster.kind);
  const lines = [];
  let healed = 0;
  if (inGrove(state, monster.pos) && monster.hp !== null && monster.hp < monster.maxHp) {
    healed = Math.min(g.heal, monster.maxHp - monster.hp);
    monster.hp += healed;
    state.groveHealed = (state.groveHealed ?? 0) + healed;
    lines.push(`The ${name(monster)} draws on its grove: it heals ${healed} (${monster.hp}/${monster.maxHp}).`);
  }
  const fresh = grow(state, board, monster, g.spread);
  if (fresh.length) lines.push(`Its roots spread: ${fresh.length} more space${fresh.length === 1 ? '' : 's'} of grove (${state.grove.length} of ${g.cap}).`);
  return { healed, lines };
}

// Cut the roots: a grove space on or beside you, with a die of your Fighting need.
export const CUT_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const cutNeed = (state, pl) => CUT_NEED[gradeIn(state, pl, 'fighting')] ?? 4;
// The grove spaces in your reach, nearest the Yaksha first.
export function cuttable(state, board, pl) {
  const m = yakshaIn(state);
  if (!m || !state.grove?.length) return [];
  return state.grove.filter((c) => cellRange(board.grid, pl.pos, c) <= RANGE.close)
    .sort((a, b) => cellRange(board.grid, a, m.pos) - cellRange(board.grid, b, m.pos) || a - b);
}
export function cutError(state, board, pl, cell, v) {
  if (!yakshaIn(state)) return 'no grove to cut';
  if (!inGrove(state, cell)) return 'no roots there';
  if (cellRange(board.grid, pl.pos, cell) > RANGE.close) return 'stand on or beside the roots';
  const need = cutNeed(state, pl);
  if (v < need) return `cutting the roots takes a ${need}+ (Fighting)`;
  return null;
}
export function cut(state, pl, cell) {
  state.grove = state.grove.filter((c) => c !== cell);
  state.groveCut = (state.groveCut ?? 0) + 1;
  syncGrove(state);
  return `${pl.name} hacks the roots apart: a space of grove cleared (${state.grove.length} left).`;
}

// A fire or salt blow at it (equipmentPlay.js weaknessHit): the grove on its space and around it burns, or withers
// for good. Returns the line, or null.
export function groveBlow(state, board, monster, kind) {
  if (!isYaksha(monster) || (kind !== 'fire' && kind !== 'salt') || !board) return null;
  const near = [monster.pos, ...neighbours(board.grid, monster.pos)];
  const gone = (state.grove ?? []).filter((c) => near.includes(c));
  state.grove = (state.grove ?? []).filter((c) => !near.includes(c));
  if (kind === 'salt') state.salted = [...new Set([...(state.salted ?? []), ...near])];
  state[kind === 'fire' ? 'groveBurnt' : 'groveSalted'] = (state[kind === 'fire' ? 'groveBurnt' : 'groveSalted'] ?? 0) + gone.length;
  syncGrove(state);
  if (kind === 'salt') return `The salt sinks into the soil: ${gone.length ? `${gone.length} space${gone.length === 1 ? '' : 's'} of grove wither${gone.length === 1 ? 's' : ''}` : 'nothing will grow'} there for good.`;
  return gone.length ? `The fire catches its roots: ${gone.length} space${gone.length === 1 ? '' : 's'} of grove burn.` : null;
}

// Rooted: their movement costs double on their next turn.
export const rootedNow = (state, pl) => pl?.rooted === state.round;
export function root(state, pl) {
  pl.rooted = state.round + 1;
  state.rootings = (state.rootings ?? 0) + 1;
  return `Roots coil around ${pl.name}'s legs: Rooted (movement costs double on their next turn).`;
}

// Through the Trees: the grove space beside the most injured (or nearest them), from anywhere in the grove.
const hurt = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);
export function treesSpot(state, board, monster, pool) {
  if (!state.grove?.length || !pool.length) return null;
  const most = Math.max(...pool.map(hurt));
  const t = pool.filter((p) => hurt(p) === most).sort((a, b) => cellRange(board.grid, monster.pos, a.pos) - cellRange(board.grid, monster.pos, b.pos))[0];
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.filter((m) => m !== monster).map((m) => m.pos)]);
  const spots = state.grove.filter((c) => !taken.has(c)).sort((a, b) => cellRange(board.grid, a, t.pos) - cellRange(board.grid, b, t.pos) || a - b);
  return spots[0] ?? null;
}

// It dies: the grove stays, dead.
export function groveDies(state, monster) {
  if (!isYaksha(monster)) return [];
  state.deadGrove = [...new Set([...(state.deadGrove ?? []), ...(state.grove ?? [])])];
  state.grove = [];
  return state.deadGrove.length ? [`The grove dies with it: ${state.deadGrove.length} spaces of ugly, rooty, dead ground (2 movement a space) for the rest of the night.`] : [];
}

// The status line (play view).
export function yakshaStatus(state) {
  const m = yakshaIn(state);
  if (m) return `The grove: ${state.grove?.length ?? 0} of ${groveOf(m.kind).cap} spaces${inGrove(state, m.pos) ? ' · it stands in its grove (+2 toughness, heals 3)' : ''}`;
  if (state.deadGrove?.length) return `Dead grove: ${state.deadGrove.length} spaces of rough ground`;
  return null;
}
