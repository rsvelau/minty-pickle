// A clue that covers spaces (Wandering Lights; designer, 2027-01-01: "make this pond 2 or 3 cells large", "make the cells
// this appears on unwalkable"): deep water under a skin of weed. An Observation with `pond: n` (cards/evidence.js) lies on n
// spaces in a row, fewer only where n don't fit, and nobody and nothing that walks gets onto them for the rest of the night.
//
// It is never under anyone, on a marker, on anything left lying, or where it would cut a space off or leave a landmark
// with no side to work from. So it is always a little way from where its card turned up (`shown`: the space of it that
// whoever found it comes to; `from`: the space they come from).
//
// mystery.found[].pond = { cells, from }. While the game's rules run, those cells aren't `walkable`, and say `pond` (the
// board draws them as the ground they were, they don't stop a line of sight, and a saved map is the map as it was).
import { isLandmark } from '../core/state.js';
import { fitsPlace, placeOf } from './cluePlaces.js';

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const open = () => true, drawn = (k, t) => t;
const beside = (g, i) => { const { x, y } = g.coords(i); return STEPS.filter(([a, b]) => g.inBounds(x + a, y + b)).map(([a, b]) => g.index(x + a, y + b)); };
// The spaces a step from i on foot, whatever is locked now.
const ways = (g, i) => { const { x, y } = g.coords(i); return STEPS.filter(([a, b]) => g.inBounds(x + a, y + b) && g.canStep(x, y, a, b, open, drawn)).map(([a, b]) => g.index(x + a, y + b)); };
function walk(links, from, shut) {
  const dist = new Map([[from, 0]]), queue = [from];
  for (let q = 0; q < queue.length; q++) for (const j of links[queue[q]]) if (!dist.has(j) && !shut.includes(j)) { dist.set(j, dist.get(queue[q]) + 1); queue.push(j); }
  return dist;
}

// Where somebody or something already is.
const LISTS = ['salted', 'sanctified', 'grove', 'deadGrove', 'stumps'];
function taken(state) {
  const out = new Set();
  const add = (o) => { if (!o || typeof o !== 'object') return; for (const c of [o.pos, o.cell, ...(Array.isArray(o.cells) ? o.cells : [])]) if (Number.isInteger(c) && c >= 0) out.add(c); };
  for (const [key, v] of Object.entries(state)) {
    if (key === 'mystery' || key === 'log' || key === 'replay') continue;
    if (LISTS.includes(key)) for (const c of v ?? []) out.add(c);
    else if (Array.isArray(v)) v.forEach(add); else add(v);
  }
  for (const c of Object.keys(state.exposed ?? {})) out.add(+c);
  for (const f of state.mystery?.found ?? []) { out.add(f.cell); out.add(f.shown ?? f.cell); }
  const m = state.mystery;
  if (m && (m.initiative || m.lairSeen)) out.add(m.spawnCell);     // (the Lair's place, once it's marked for all to see)
  return out;
}

const inLine = (g, cells, j) => { const a = g.coords(cells[0]), b = g.coords(cells.at(-1)), p = g.coords(j); return cells.length === 1 || (a.x === b.x ? p.x === a.x : p.y === a.y); };

// The pond for `card`, found at space `at` by somebody standing at it: { cells, shore, from }, or null.
export function pondFor(state, board, card, at, n) {
  const g = board.grid, busy = taken(state), place = placeOf(card), van = board.startCell();
  const links = g.cells.map((c, i) => (c.walkable ? ways(g, i) : []));
  const before = walk(links, at, []);
  const free = (i) => i !== at && i !== van && before.has(i) && !g.cells[i].marker && !isLandmark(g.cells[i].sub) && !busy.has(i) && fitsPlace(g, place, i);
  const works = (cells) => {     // (every landmark beside it keeps a side to stand at)
    for (const s of new Set(cells.flatMap((i) => beside(g, i)).filter((j) => !g.cells[j].walkable && isLandmark(g.cells[j].sub)))) {
      const all = [s], sub = g.cells[s].sub;
      for (let q = 0; q < all.length; q++) for (const j of beside(g, all[q])) if (!all.includes(j) && g.cells[j].sub === sub && !g.cells[j].walkable) all.push(j);
      if (!all.some((i) => beside(g, i).some((j) => g.cells[j].walkable && !cells.includes(j)))) return false;
    }
    return true;
  };
  let best = null;
  for (let size = n; size >= 1; size--) {
    for (let i = 0; i < g.cells.length; i++) for (const [dx, dy] of size > 1 ? [[1, 0], [0, 1]] : [[1, 0]]) {
      const { x, y } = g.coords(i);
      if (!g.inBounds(x + dx * (size - 1), y + dy * (size - 1))) continue;
      const cells = Array.from({ length: size }, (_, k) => g.index(x + dx * k, y + dy * k));
      if (!cells.every(free) || cells.some((c, k) => k && !links[cells[k - 1]].includes(c))) continue;
      const less = size > 1 || n === 1 ? 3 * (n - size) : 99;     // (a single space: only where there's no room for more)
      // The nearest way to it, at one end or the other: the space they come from, and the one they come to.
      let to = null;
      for (const c of new Set([cells[0], cells.at(-1)])) for (const j of links[c]) if (!cells.includes(j) && inLine(g, cells, j) && before.has(j) && (!to || before.get(j) < to.d)) to = { d: before.get(j), shore: c, from: j };
      if (!to || (best && to.d + less >= best.k) || !works(cells)) continue;
      const after = walk(links, at, cells);
      if (after.size !== before.size - size) continue;
      // (And how much longer the longest way round it gets: two more steps are nothing.)
      let round = 0;
      for (const [c, d] of after) round = Math.max(round, d - before.get(c));
      const k = after.get(to.from) + less + Math.max(0, round - 2);
      if (!best || k < best.k) best = { k, cells, shore: to.shore, from: to.from };
    }
  }
  return best && { cells: best.cells, shore: best.shore, from: best.from };
}

// The spaces under water in this state.
export const pondCells = (state) => (state?.mystery?.found ?? []).flatMap((f) => f.pond?.cells ?? []);

// The board's spaces as this state has them: every pond's shut, every other's as the map has it.
export function syncPonds(board, state) {
  const g = board.grid, now = pondCells(state);
  const had = board.ponds ?? [];
  if (had.length === now.length && now.every((c, k) => c === had[k] && g.cells[c].pond)) return;
  for (const c of had) if (g.cells[c]?.pond) { g.cells[c].walkable = true; delete g.cells[c].pond; }
  for (const c of now) if (g.cells[c]?.walkable) { g.cells[c].walkable = false; g.cells[c].pond = true; }
  board.ponds = now;
}
