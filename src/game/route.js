// Tap to go (designer, 2026-12-22): every space the current player can walk to with so many steps, and the way there.
// Built on the rules' own steps (rules.js waysFrom), so walls, doors, roads, rough ground and crossings all count.
// Pure: it reads the state and never changes it.
import { waysFrom } from './rules.js';
import { markerKnown } from './sight.js';
import { MONSTER_BY_ID } from './cards/monsters.js';

// cell -> { cost, prev, o }: the cheapest way to every space within `steps`, the start included (cost 0). Of two ways as
// long, the one that passes fewer spaces that would stop the walk. A Shambler can be walked into only on purpose (it is a
// destination, never on the way), and brambles end the move, so nothing lies beyond them.
export function reachable(state, board, steps) {
  const pl = state.players[state.cur];
  const cells = board.grid.cells;
  const chasers = new Set((state.monsters ?? []).filter((m) => MONSTER_BY_ID[m.kind]?.actsBy === 'chase').map((m) => m.pos));
  const used = new Set(state.used ?? []);
  const asks = (i) => (cells[i].marker === 'investigation' && !used.has(i) && markerKnown(state, i, 'investigation') ? 1 : 0);   // (never a hint of one nobody has seen)
  const out = new Map([[pl.pos, { cost: 0, prev: -1, stops: 0, o: null }]]);
  const buckets = [[pl.pos]];
  const closed = new Set();
  for (let c = 0; c <= steps; c++) {
    // (Fewest stops first, so a space is closed by its best way.)
    for (const i of (buckets[c] ?? []).sort((a, b) => out.get(a).stops - out.get(b).stops)) {
      const here = out.get(i);
      if (closed.has(i) || here.cost !== c) continue;
      closed.add(i);
      if (here.end || (chasers.has(i) && i !== pl.pos)) continue;
      for (const o of waysFrom(state, board, i)) {
        const end = o.cost === Infinity;
        const cost = c + (end ? 1 : o.cost);
        if (cost > steps || closed.has(o.i)) continue;
        const stops = here.stops + asks(o.i);
        const was = out.get(o.i);
        if (was && (was.cost < cost || (was.cost === cost && was.stops <= stops))) continue;
        out.set(o.i, { cost, prev: i, stops, o, end });
        (buckets[cost] ??= []).push(o.i);
      }
    }
  }
  return out;
}

// The steps from where they stand to `to` within `steps` ([{ i, dx, dy, name, cost }...]), or null.
export function routeTo(state, board, to, steps) {
  const field = reachable(state, board, steps);
  const from = state.players[state.cur].pos;
  if (to === from || !field.has(to)) return null;
  const way = [];
  for (let i = to; i !== from; i = field.get(i).prev) way.unshift(field.get(i).o);
  return way;
}
