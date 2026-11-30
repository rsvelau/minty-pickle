// Markers in sight: the team only knows the markers one of them has seen.
//
// Every marker except Objective markers (which keep their own timing) starts unknown. Whenever an
// investigator stands in a space, every marker in line of sight from it becomes known to the whole team,
// for the rest of the game (state.seenMarkers: cell indices). Line of sight runs in every direction, as
// far as the board goes, and is stopped only by walls (boarded-up doors and windows count as walls) and
// blocked spaces (buildings, forest...). Doors, doorways and windows don't stop it; water doesn't either.
//
// On by default; state.markerSight === false turns it off (the 'setting' action, key 'markerSight':
// More → Hidden markers, a switch for testing that the finished game won't have).
import { edgeKey } from '../core/state.js';

export const sightOn = (state) => state?.markerSight !== false;
// The markers that hide until seen (Objective markers never do).
export const hidesUntilSeen = (marker) => !!marker && marker !== 'objective';

const BLOCKING_EDGES = new Set(['wall', 'boardedDoor', 'boardedWindow']);
function edgeOpen(grid, a, b) {
  const p = grid.coords(a), q = grid.coords(b);
  const dx = q.x - p.x, dy = q.y - p.y;
  const k = dx ? edgeKey('v', dx > 0 ? p.x + 1 : p.x, p.y) : edgeKey('h', p.x, dy > 0 ? p.y + 1 : p.y);
  return !BLOCKING_EDGES.has(grid.edgeAt(k));
}
const cellOpen = (grid, i) => { const c = grid.cells[i]; return !!c && (c.walkable || c.area === 'water'); };

// Can someone in cell `from` see cell `to`? A straight line between the two centres, walked in small
// steps; every space it enters must be open (the last one, `to`, may hold anything) and every edge it
// crosses must not be a wall. Through a corner (the line passes exactly between two spaces), one of the
// two ways round must be clear.
export function canSee(grid, from, to) {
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
      ok = (cellOpen(grid, m1) && edgeOpen(grid, cur, m1) && edgeOpen(grid, m1, c))
        || (cellOpen(grid, m2) && edgeOpen(grid, cur, m2) && edgeOpen(grid, m2, c));
    } else ok = edgeOpen(grid, cur, c);
    if (!ok) return false;
    if (c !== to && !cellOpen(grid, c)) return false;
    cur = c;
  }
  return true;
}

// From these cells, add every hidden marker now in sight to state.seenMarkers. Returns the new ones.
export function lookAround(state, board, fromCells) {
  if (!sightOn(state)) return [];
  const grid = board.grid;
  const seen = new Set(state.seenMarkers ?? []);
  const found = [];
  const eyes = [...new Set(fromCells)].filter((i) => i >= 0 && i < grid.cells.length);
  if (!eyes.length) return [];
  grid.cells.forEach((c, i) => {
    if (!hidesUntilSeen(c.marker) || seen.has(i)) return;
    if (eyes.some((e) => canSee(grid, e, i))) { seen.add(i); found.push(i); }
  });
  if (found.length) state.seenMarkers = [...seen];
  return found;
}
// Everyone on the board looks around (the start, a load, after anyone is moved by the monster...).
export function teamLooks(state, board) {
  const cells = state.players.filter((p) => !p.dead && !p.escaped && p.pos >= 0).map((p) => p.pos);
  return lookAround(state, board, cells);
}
// Is this marker shown to the players? (Objective markers: always, by this rule.)
export const markerKnown = (state, cell, marker) => !sightOn(state) || !hidesUntilSeen(marker) || (state.seenMarkers ?? []).includes(cell);
