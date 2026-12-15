// The Corrupted Yaksha (designer, 2026-12-15): a ★★★★ Spiritual guardian of a sacred grove, of South and Southeast
// Asian folklore, gone vengeful. A plain Kill. The question it asks: hold your ground or lose it?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. Yakshas guard sacred trees and groves; shrines at the roots of   -> its Lair is its old shrine (Occult Ritual),
//      old trees honour them.                                              the grove's root: grove cut off from it dies.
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
// After the first balance run (designer, 2026-12-15): severing in, the home bonus (+2 toughness, heal 3 in its grove)
// out. The bonus was worth nothing (it was fought outside its grove), and cutting cost about what it saved.
//
// The rules:
//   The Grove        state.grove: cells. At midnight its Lair and the spaces around it (`start`, 3); at the end of each
//                    of its turns `spread` (2) more, toward the nearest investigator, up to `cap` (20). Walls and doors
//                    don't stop it; salted ground does. Each grove space costs investigators 2 movement.
//   Cut the roots    on or beside a grove space, a die of your Fighting need (B 4+): that space is cleared. Not the
//                    shrine itself (state.groveRoot, its Lair).
//   Severing         grove no longer joined (side by side) to the shrine withers at once, after any cut, burn or salt.
//                    Each space severed wounds it for `wound` (1), toughness no help. Cut and severed ground is
//                    stumps: the roots never regrow there (designer, 2026-12-15).
//   Burn             a fire blow at it burns the grove on its space and the spaces around it.
//   Salt             a salt blow at it withers the grove on its space and around it, for good (state.salted).
//   Rooted           pl.rooted = the round of their next turn: their movement costs double.
//   Dead grove       when it dies: state.deadGrove (the grove's cells), 2 movement a space, for the rest of the night.
//
// The numbers sit on the card (`grove`), so CARD='{"corrupted-yaksha":{"grove":{"cap":14}}}' tries others.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { gradeIn } from './stats.js';

// budget: the cap counts every space it ever grew (cut ones are lost for good); stumps: cut and severed ground never regrows.
export const GROVE_DEFAULTS = { start: 3, spread: 2, cap: 20, cost: 2, budget: false, stumps: false, wound: 0 };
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
const growable = (state, board, c) => board.grid.cells[c]?.walkable !== false && !inGrove(state, c) && !(state.salted ?? []).includes(c) && !(state.stumps ?? []).includes(c);
// Room to grow: under the cap now (or, with a budget, over the whole night).
const room = (state, g, fresh) => (g.budget ? 1 + (state.groveGrown ?? 0) + fresh : state.grove.length) < g.cap;

// Severing: the grove spaces joined (side by side, through grove) to the shrine. Everything else withers.
function joined(state, board, grove = state.grove ?? []) {
  const root = state.groveRoot;
  const set = new Set(grove);
  if (root == null || !set.has(root)) return set;
  const seen = new Set([root]);
  const todo = [root];
  while (todo.length) for (const n of neighbours(board.grid, todo.pop())) if (set.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); }
  return seen;
}
// How many spaces clearing `cell` would remove (itself and all it cuts off).
export function severs(state, board, cell) {
  if (!inGrove(state, cell) || cell === state.groveRoot) return 0;
  return (state.grove.length) - joined(state, board, state.grove.filter((c) => c !== cell)).size;
}
// Drop what's cut off. Returns how many spaces withered.
export function sever(state, board) {
  const keep = joined(state, board);
  const gone = (state.grove ?? []).filter((c) => !keep.has(c));
  if (!gone.length) return 0;
  state.grove = state.grove.filter((c) => keep.has(c));
  stump(state, gone);
  state.groveSevered = (state.groveSevered ?? 0) + gone.length;
  return gone.length;
}
function stump(state, cells) {
  const m = yakshaIn(state);
  if (m && groveOf(m.kind).stumps) state.stumps = [...new Set([...(state.stumps ?? []), ...cells])];
}
const withered = (n) => n ? ` Cut off from its shrine, ${n} more space${n === 1 ? '' : 's'} of grove wither${n === 1 ? 's' : ''}.` : '';

// The grove at midnight: its Lair (where it rises) and the nearest spaces around it.
export function plantGrove(state, board, monster) {
  const g = groveOf(monster.kind);
  if (!g || state.grove?.length) return;
  state.grove = [monster.pos];
  state.groveRoot = monster.pos;
  grow(state, board, monster, g.start - 1, monster.pos);
}
// Grow `n` spaces, one at a time, toward `toward` (a cell; default the nearest investigator). Returns the new cells.
export function grow(state, board, monster, n, toward = null) {
  const g = groveOf(monster.kind);
  const grid = board.grid;
  state.grove ??= [];
  const fresh = [];
  for (let k = 0; k < n && room(state, g, fresh.length); k++) {
    const goal = toward ?? nearestInvestigator(state, board, monster)?.pos ?? monster.pos;
    const frontier = [...new Set(state.grove.flatMap((c) => neighbours(grid, c)))].filter((c) => growable(state, board, c));
    if (!frontier.length) break;
    frontier.sort((a, b) => cellRange(grid, a, goal) - cellRange(grid, b, goal) || a - b);
    state.grove.push(frontier[0]);
    fresh.push(frontier[0]);
  }
  state.groveGrown = (state.groveGrown ?? 0) + fresh.length;
  return fresh;
}
function nearestInvestigator(state, board, monster) {
  return state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0)
    .sort((a, b) => cellRange(board.grid, monster.pos, a.pos) - cellRange(board.grid, monster.pos, b.pos))[0] ?? null;
}

// The end of its turn: the grove spreads. Returns the log lines.
export function groveTurn(state, board, monster) {
  const g = groveOf(monster.kind);
  const lines = [];
  const fresh = grow(state, board, monster, g.spread);
  if (fresh.length) lines.push(`Its roots spread: ${fresh.length} more space${fresh.length === 1 ? '' : 's'} of grove (${state.grove.length} of ${g.cap}).`);
  return { lines };
}

// Cut the roots: a grove space on or beside you, with a die of your Fighting need.
export const CUT_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const cutNeed = (state, pl) => CUT_NEED[gradeIn(state, pl, 'fighting')] ?? 4;
// The grove spaces in your reach (not the shrine), the one that severs most first, then nearest the Yaksha.
export function cuttable(state, board, pl) {
  const m = yakshaIn(state);
  if (!m || !state.grove?.length) return [];
  const cut = new Map(state.grove.map((c) => [c, severs(state, board, c)]));
  return state.grove.filter((c) => c !== state.groveRoot && cellRange(board.grid, pl.pos, c) <= RANGE.close)
    .sort((a, b) => cut.get(b) - cut.get(a) || cellRange(board.grid, a, m.pos) - cellRange(board.grid, b, m.pos) || a - b);
}
export function cutError(state, board, pl, cell, v) {
  if (!yakshaIn(state)) return 'no grove to cut';
  if (!inGrove(state, cell)) return 'no roots there';
  if (cell === state.groveRoot) return 'the shrine itself cannot be cut';
  if (cellRange(board.grid, pl.pos, cell) > RANGE.close) return 'stand on or beside the roots';
  const need = cutNeed(state, pl);
  if (v < need) return `cutting the roots takes a ${need}+ (Fighting)`;
  return null;
}
// How much a cut's severing wounds it (rules.js deals it, through toughness, with strikeMonster).
export const severWound = (state, n) => { const m = yakshaIn(state); return m ? n * groveOf(m.kind).wound : 0; };
export function cut(state, board, pl, cell) {
  state.grove = state.grove.filter((c) => c !== cell);
  state.groveCut = (state.groveCut ?? 0) + 1;
  stump(state, [cell]);
  const n = sever(state, board);
  state.lastSevered = n;
  return `${pl.name} hacks the roots apart: a space of grove cleared.${withered(n)} (${state.grove.length} left.)`;
}

// A fire or salt blow at it (equipmentPlay.js weaknessHit): the grove on its space and around it burns, or withers
// for good. Returns the line, or null.
export function groveBlow(state, board, monster, kind) {
  if (!isYaksha(monster) || (kind !== 'fire' && kind !== 'salt') || !board) return null;
  const near = [monster.pos, ...neighbours(board.grid, monster.pos)].filter((c) => c !== state.groveRoot);
  const gone = (state.grove ?? []).filter((c) => near.includes(c));
  state.grove = (state.grove ?? []).filter((c) => !near.includes(c));
  if (kind === 'salt') state.salted = [...new Set([...(state.salted ?? []), ...near])];
  state[kind === 'fire' ? 'groveBurnt' : 'groveSalted'] = (state[kind === 'fire' ? 'groveBurnt' : 'groveSalted'] ?? 0) + gone.length;
  const n = sever(state, board);
  // Severed by a blow: the wound (the blow's own defeat check follows; never below 1 here).
  const w = n * groveOf(monster.kind).wound;
  if (w && monster.hp != null) { monster.hp = Math.max(1, monster.hp - w); state.groveWounds = (state.groveWounds ?? 0) + w; }
  if (kind === 'salt') return `The salt sinks into the soil: ${gone.length ? `${gone.length} space${gone.length === 1 ? '' : 's'} of grove wither${gone.length === 1 ? 's' : ''}` : 'nothing will grow'} there for good.${withered(n)}${w ? ` It shudders: ${w} damage (${monster.hp}/${monster.maxHp}).` : ''}`;
  return gone.length ? `The fire catches its roots: ${gone.length} space${gone.length === 1 ? '' : 's'} of grove burn.${withered(n)}${w ? ` It shudders: ${w} damage (${monster.hp}/${monster.maxHp}).` : ''}` : null;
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
  if (m) return `The grove: ${state.grove?.length ?? 0} of ${groveOf(m.kind).cap} spaces · cut it off from the shrine and it withers`;
  if (state.deadGrove?.length) return `Dead grove: ${state.deadGrove.length} spaces of rough ground`;
  return null;
}
