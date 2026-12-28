// The Alpha Pack of Barghests' Flush Out (designer, 2026-12-06).
//   1. It can only flush a building with a wall within Mid range (2) of the Alpha: one whose outside, across a wall,
//      door or window, has a space within 2 of it. "The alpha should feel intelligent": it weighs every such building
//      with someone inside and picks where it does the most harm: a crowd, a cleansed investigator close to the way
//      out, the hurt (the next hit could finish them).
//   2. Everyone inside is put out at the door furthest from the Alpha (on the space just outside it).
//   3. Then every door of the building is blocked, each with 25 health. Investigators break them with melee skill
//      damage (equipmentPlay.js hurtDoor), every point counting, no toughness. Blocks don't wear off.
import { edgeKey, cellLabel } from '../core/state.js';
import { anyDoor, blockDoor } from './doors.js';
import { RANGE, cellRange } from './cards/injuries.js';

export const FLUSH_DOOR_HP = 25;

const inside = (pl) => !pl.dead && !pl.dying && !pl.escaped;

// A monster that can't enter buildings (card.outdoorsOnly) has to come out on the open side of the walls: the outdoor
// space nearest `cell` with the run of the town (not a walled yard). `cell` itself when it already is one.
export function outdoorsBy(board, cell) {
  const g = board.grid;
  const open = (i) => g.cells[i].walkable && g.cells[i].area !== 'indoor';
  const part = new Int32Array(g.cells.length).fill(-1), sizes = [];
  g.cells.forEach((_, s) => {
    if (part[s] >= 0 || !open(s)) return;
    const id = sizes.length, queue = [s];
    part[s] = id;
    for (let q = 0; q < queue.length; q++) {
      const { x, y } = g.coords(queue[q]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!g.inBounds(x + dx, y + dy)) continue;
        const j = g.index(x + dx, y + dy);
        if (part[j] < 0 && open(j) && g.canStep(x, y, dx, dy)) { part[j] = id; queue.push(j); }
      }
    }
    sizes.push(queue.length);
  });
  if (!sizes.length) return cell;
  const town = sizes.indexOf(Math.max(...sizes));
  if (part[cell] === town) return cell;
  const a = g.coords(cell);
  let best = cell, bd = Infinity;
  part.forEach((p, i) => {
    if (p !== town) return;
    const b = g.coords(i), d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// The indoor cells joined to `cell`, and every edge between them and the outside: [{ k, out, door }].
export function buildingShell(board, cell) {
  const g = board.grid;
  if (g.cells[cell]?.area !== 'indoor') return null;
  const seen = new Set([cell]);
  const queue = [cell];
  const edges = [];
  for (let q = 0; q < queue.length; q++) {
    const { x, y } = g.coords(queue[q]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = dx ? edgeKey('v', dx > 0 ? x + 1 : x, y) : edgeKey('h', x, dy > 0 ? y + 1 : y);
      if (!g.inBounds(x + dx, y + dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (g.cells[j].area === 'indoor') { if (!seen.has(j)) { seen.add(j); queue.push(j); } continue; }
      edges.push({ k, out: j, from: queue[q], door: anyDoor(g.edgeAt(k)) });
    }
  }
  return { cells: [...seen], edges };
}

// Every building it could flush now, scored; the best first. [{ cells, edges, who, score, exit }]
export function flushChoices(state, board, monster, { anyReach = false } = {}) {
  const g = board.grid;
  const start = board.startCell?.() ?? -1;
  const done = new Set();
  const out = [];
  for (const pl of state.players) {
    if (!inside(pl) || pl.pos < 0 || g.cells[pl.pos]?.area !== 'indoor' || done.has(pl.pos)) continue;
    const b = buildingShell(board, pl.pos);
    for (const c of b.cells) done.add(c);
    if (!anyReach && !b.edges.some((e) => cellRange(g, monster.pos, e.out) <= RANGE.mid)) continue;   // no wall within Mid range
    const exit = flushExit(state, board, monster, b);
    if (!exit) continue;
    const cellSet = new Set(b.cells);
    const who = state.players.filter((p) => inside(p) && cellSet.has(p.pos));
    // The value: a head for everyone inside (a crowd is worth the most), a cleansed one close to the way out (they
    // are the ones who can win), the hurt (one more hit), and less the closer the exit is to the way out.
    let score = 0;
    for (const p of who) {
      score += 10;
      if (p.status?.cleanse) score += 10 + (start >= 0 ? Math.max(0, 14 - cellRange(g, p.pos, start)) : 0);
      score += 3 * (p.injuries?.length ?? 0);
    }
    out.push({ ...b, who, score, exit });
  }
  return out.sort((a, b) => b.score - a.score);
}

// The door it drives them out of: the one furthest from the Alpha (a blocked one doesn't count; with none open, none).
function flushExit(state, board, monster, b) {
  const g = board.grid;
  const doors = b.edges.filter((e) => e.door && state.doors?.[e.k] !== 'blocked' && g.cells[e.out]?.area !== 'indoor');
  if (!doors.length) return null;
  return doors.map((e) => ({ ...e, d: cellRange(g, monster.pos, e.out) })).sort((a, b) => b.d - a.d || a.out - b.out)[0];
}

// Where it closes in first (designer's build, 2026-12-06: 'it closes in 5 first'; 8 on the card, approved by the
// designer 2026-12-08): with no building in reach, it walks
// up to `n` spaces toward the building it values most, stopping as soon as one is in reach. `field(pos)` is its walk
// field from a space (monsterTurn.js monsterField); `canWalk(a, b)` whether it can step. Returns the spaces it walks.
export function flushApproach(state, board, monster, n, field, canWalk) {
  if (flushChoices(state, board, monster).length) return [];
  const best = flushChoices(state, board, monster, { anyReach: true })[0];
  if (!best) return [];
  const f = field(monster.pos);
  const outs = best.edges.map((e) => e.out).filter((c) => f.dist[c] >= 0).sort((a, b) => f.dist[a] - f.dist[b]);
  if (!outs.length) return [];
  const steps = [];
  let pos = monster.pos;
  for (const cell of (f.path(outs[0]) ?? []).slice(1, 1 + n)) {
    if (!canWalk(pos, cell)) break;
    steps.push(cell); pos = cell;
    if (flushChoices(state, board, { ...monster, pos }).length) break;
  }
  return steps;
}

// Flush Out: returns the investigators driven out (empty when no building is in reach).
export function flushOut(state, board, monster, card, ctx, events) {
  const pick = flushChoices(state, board, monster)[0];
  if (!pick) { ctx.log(state, `The ${card.name}'s Flush Out: no one is inside a building in reach.`); return []; }
  const { x, y } = board.grid.coords(pick.exit.out);
  for (const pl of pick.who) {
    events.push({ type: 'step', seat: pl.seat, from: pl.pos, to: pick.exit.out, pulled: true });
    pl.pos = pick.exit.out;
  }
  const blocked = [];
  for (const e of pick.edges) {
    if (!e.door || !blockDoor(state, e.k)) continue;
    (state.doorHp ??= {})[e.k] = FLUSH_DOOR_HP;
    (state.doorMax ??= {})[e.k] = FLUSH_DOOR_HP;
    blocked.push(e.k);
    events.push({ type: 'doors', edge: e.k, change: 'block' });
  }
  ctx.log(state, `The ${card.name} Flushes Out ${pick.who.map((p) => p.name).join(', ')}: driven out at ${cellLabel(x, y)}, `
    + `and ${blocked.length} door${blocked.length === 1 ? '' : 's'} barred behind them (${FLUSH_DOOR_HP} health each).`);
  return pick.who;
}

// Who a declared Flush Out would put out (the danger list).
export const flushVictims = (state, board, monster) => flushChoices(state, board, monster)[0]?.who ?? [];
