// Markers in sight: the team only knows the markers one of them has seen.
//
// Every marker except Objective markers (which keep their own timing) starts unknown. Whenever an
// investigator stands in a space, every marker in line of sight from it becomes known to the whole team,
// for the rest of the game (state.seenMarkers: cell indices). Line of sight runs in every direction, as
// far as the board goes, and is stopped by walls and blocked spaces (buildings, forest...). Doors follow
// how they're drawn: a shut door stops it (a locked door, until a found key opens it; one nailed shut or
// locked down by an event; a boarded-up door), an open one doesn't (a plain door, a one-way door standing
// ajar, a breached doorway). Windows and water don't stop it; boarded-up windows do.
//
// The spaces themselves are remembered the same way (state.seenCells; designer, 2026-12-23), for the map to draw what
// no one has seen yet darker (play/minimap.js): a dark space may still hold a marker the team doesn't know of. A game
// saved before this has no seenCells, and is not tracked.
//
// On by default; state.markerSight === false turns it off (the 'setting' action, key 'markerSight':
// More → Hidden markers, a switch for testing that the finished game won't have).
import { edgeKey } from '../core/state.js';
import { sightRange } from './stats.js';
import { secondSight } from './synergies.js';

export const sightOn = (state) => state?.markerSight !== false;
// The markers that hide until seen (Objective markers never do).
export const hidesUntilSeen = (marker) => !!marker && marker !== 'objective';

const BLOCKING_EDGES = new Set(['wall', 'boardedDoor', 'boardedWindow']);
// `unlocked(edgeKey)`: doors a found key has opened (rules.js unlockedFn). The game's own door changes
// (nailed, breached, Lockdown) come through grid.edgeOverride, which the rules set while they run.
function edgeOpen(grid, a, b, unlocked) {
  const p = grid.coords(a), q = grid.coords(b);
  const dx = q.x - p.x, dy = q.y - p.y;
  const k = dx ? edgeKey('v', dx > 0 ? p.x + 1 : p.x, p.y) : edgeKey('h', p.x, dy > 0 ? p.y + 1 : p.y);
  const drawn = grid.edgeAt(k);
  const t = grid.edgeOverride ? grid.edgeOverride(k, drawn) : drawn;
  if (BLOCKING_EDGES.has(t)) return false;
  if (t === 'lockedDoor') return !!unlocked?.(k);   // shut, until a key opens it
  return true;
}
const cellOpen = (grid, i) => { const c = grid.cells[i]; return !!c && (c.walkable || c.pond || c.area === 'water'); };

// Can someone in cell `from` see cell `to`? A straight line between the two centres, walked in small
// steps; every space it enters must be open (the last one, `to`, may hold anything) and every edge it
// crosses must not be a wall. Through a corner (the line passes exactly between two spaces), one of the
// two ways round must be clear.
export function canSee(grid, from, to, unlocked) {
  if (from === to) return true;
  const A = grid.coords(from), B = grid.coords(to);
  const dx = B.x - A.x, dy = B.y - A.y;
  const n = Math.max(Math.abs(dx), Math.abs(dy)) * 4;
  let cur = from;
  for (let k = 1; k <= n; k++) {
    const x = Math.floor(A.x + 0.5 + (dx * k) / n), y = Math.floor(A.y + 0.5 + (dy * k) / n);
    const c = grid.index(x, y);
    if (c === cur) continue;
    const p = grid.coords(cur);
    let ok;
    if (p.x !== x && p.y !== y) {
      // Diagonally into the next space: round either corner.
      const m1 = grid.index(x, p.y), m2 = grid.index(p.x, y);
      ok = (cellOpen(grid, m1) && edgeOpen(grid, cur, m1, unlocked) && edgeOpen(grid, m1, c, unlocked))
        || (cellOpen(grid, m2) && edgeOpen(grid, cur, m2, unlocked) && edgeOpen(grid, m2, c, unlocked));
    } else ok = edgeOpen(grid, cur, c, unlocked);
    if (!ok) return false;
    if (c !== to && !cellOpen(grid, c)) return false;
    cur = c;
  }
  return true;
}

// How far an eye sees: a cell (no limit), or { cell, range } (lookAround).
const eyesOf = (grid, fromCells) => fromCells.map((e) => (typeof e === 'number' ? { cell: e, range: Infinity } : e)).filter((e) => e.cell >= 0 && e.cell < grid.cells.length);
function near(grid, e, i) {
  if (e.range === Infinity) return true;
  const a = grid.coords(e.cell), b = grid.coords(i);
  return Math.hypot(a.x - b.x, a.y - b.y) <= e.range + 1e-9;
}
// Remember every space `test(i)` accepts (only those the map draws: ground, water and the van). Returns the new ones.
export function rememberCells(state, grid, test) {
  if (!state.seenCells) return [];
  const seen = new Set(state.seenCells);
  const found = [];
  grid.cells.forEach((c, i) => { if (!seen.has(i) && (c.walkable || c.pond || c.area === 'water' || c.sub === 'start') && test(i)) found.push(i); });
  if (found.length) state.seenCells = [...state.seenCells, ...found];
  return found;
}
// From these cells (eyes, as lookAround), remember every space in sight. Returns the new ones.
export function lookAtCells(state, board, fromCells, unlocked) {
  const grid = board.grid;
  const eyes = eyesOf(grid, fromCells);
  return rememberCells(state, grid, (i) => eyes.some((e) => near(grid, e, i) && canSee(grid, e.cell, i, unlocked)));
}

// From these cells, add every hidden marker now in sight to state.seenMarkers. Returns the new ones.
// Each eye is a cell, or { cell, range }: how many spaces away that investigator reveals markers
// (Sleuthing below B: stats.js sightRange; measured centre to centre along the line).
export function lookAround(state, board, fromCells, unlocked) {
  if (!sightOn(state)) return [];
  const grid = board.grid;
  const seen = new Set(state.seenMarkers ?? []);
  const found = [];
  const eyes = eyesOf(grid, fromCells);
  if (!eyes.length) return [];
  grid.cells.forEach((c, i) => {
    if (!hidesUntilSeen(c.marker) || seen.has(i)) return;
    if (eyes.some((e) => near(grid, e, i) && canSee(grid, e.cell, i, unlocked))) { seen.add(i); found.push(i); }
  });
  if (found.length) state.seenMarkers = [...seen];
  return found;
}
// Everyone on the board looks around (the start, a load, after anyone is moved by the monster...).
export function teamLooks(state, board, unlocked) {
  const eyes = state.players.filter((p) => !p.dead && !p.escaped && p.pos >= 0).map((p) => ({ cell: p.pos, range: sightRange(state, p) }));
  const seen = lookAround(state, board, eyes, unlocked);
  lookAtCells(state, board, eyes, unlocked);
  for (const i of secondSight(state, board)) if (!seen.includes(i)) seen.push(i);   // (Second Sight: synergies.js)
  return seen;
}
// Is this marker shown to the players? (Objective markers: always, by this rule.)
export const markerKnown = (state, cell, marker) => !sightOn(state) || !hidesUntilSeen(marker) || (state.seenMarkers ?? []).includes(cell);
