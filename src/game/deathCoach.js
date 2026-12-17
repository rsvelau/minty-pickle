// The Death Coach (designer, 2026-12-16 pitch; answers 2026-12-17): ★★★★, the dullahan family's second rung. The
// Dullahan's horse grew a carriage out of its own ribs, and something drives it. Two bodies (monsters.js spawnPack):
// the Coach (the hunted card) and its Driver (a summon-only card, `death-coach-driver`). The Dullahan's rules split
// between them, and three rules that tie them together.
//
// The designer's answers (2026-12-17):
//   1. They move separately, "but there should be a mechanic that draws them back together. Maybe a combo attack or
//      something where the driver phases back to the carriage?"  -> Back to the Box (the Driver's 6), Rein In (the
//      Coach's 5), and Driven (the combo).
//   2. The split as proposed: the Coach Rides Down (Trample) and flings the gates; the Driver Gallops and Lashes.
//   3. "The coach has the main health bar and the driver has its own health, but by killing it, you send that damage
//      back to the carriage. Maybe pulling a pin out is how you kill it once and for all after depleting the health?"
//      -> Back to the Carriage, Broken Down and the Linchpin (below).
//   4. Weakness tracks: the Driver's 6th silver hit leaves the Lash on its target alone (the Dullahan's); the Coach's
//      makes its Trample stop at the first it runs down.
//   5. (No more than the above when one falls.)
// Claude's defaults (not asked): the Driver re-forms beside the Coach after the Coach's next turn; the linchpin is a die
// of your Fighting need (B 4+); Driven is checked as the Coach acts (split them up on your turn and it isn't).
//
// The rules:
//   Back to the Box     the Driver's 6: it vanishes and lands beside the Coach, and Lashes whoever is beside it there.
//   Rein In (n)         the Coach's 5: it rolls up to n spaces toward its Driver (stopping beside it).
//   Driven              as the Coach acts, if its Driver stands beside it: its Ride Down tramples for 2 dice (not a
//                       die) and charges `drivenExtra` (2) spaces further, and the Driver rides along (it ends beside the
//                       Coach).
//   Back to the Carriage  the Driver killed: its full health is dealt to the Coach (no toughness), and it re-forms
//                       beside the Coach after the Coach's next turn, at full health.
//   Broken Down         the Coach at 0 health doesn't fall: its wheel hangs loose. It can't move or act, and takes no
//                       more harm; the Driver fights on (and its Back to the Box guards the pin).
//   The Linchpin        beside a Broken Down Coach, spend a free rolled die of your Fighting need (PIN_NEED: B 4+, one
//                       less a grade above, one more below): the pin is out, the Coach and its Driver are destroyed,
//                       and the night is won.
//
// The numbers sit on the card (`coach`), so CARD='{"death-coach":{"coach":{"drivenExtra":4}}}' tries others.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { gradeIn } from './stats.js';

export const COACH_DEFAULTS = { drivenExtra: 2, drivenDmg: { dice: 2 } };
export const coachOf = (kind) => ({ ...COACH_DEFAULTS, ...(MONSTER_BY_ID[kind]?.coach ?? {}) });
export const isCoach = (m) => !!MONSTER_BY_ID[m?.kind]?.coach;
export const isDriver = (m) => !!MONSTER_BY_ID[m?.kind]?.driverOf;

// The die it takes to pull the linchpin, by Fighting grade.
export const PIN_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const pinNeed = (state, pl) => PIN_NEED[gradeIn(state, pl, 'fighting')] ?? 4;

// The Coach on the board (the Driver's), and the Driver of a Coach.
export const theCoach = (state) => (state.monsters ?? []).find((m) => isCoach(m) && !m.minion) ?? null;
export const theDriver = (state) => (state.monsters ?? []).find((m) => isDriver(m) && !m.minion) ?? null;

// Driven: the Driver stands beside the Coach (Close range), and the Coach can still roll.
export function driven(state, board, coach) {
  const d = theDriver(state);
  return !!(d && coach && !coach.brokenDown && d.pos >= 0 && coach.pos >= 0 && cellRange(board.grid, d.pos, coach.pos) <= RANGE.close);
}

// A free walkable space beside `cell` (the nearest to `from`), or the nearest free one reachable from it; -1 if none.
export function freeBeside(state, board, cell, from = cell) {
  const g = board.grid;
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...(state.monsters ?? []).map((m) => m.pos)]);
  const { x, y } = g.coords(cell);
  const d = (a, b) => { const p = g.coords(a), q = g.coords(b); return Math.abs(p.x - q.x) + Math.abs(p.y - q.y); };
  let best = -1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (g.cells[c].walkable === false || taken.has(c) || !g.canStep(x, y, dx, dy)) continue;
    if (best < 0 || d(c, from) < d(best, from)) best = c;
  }
  if (best >= 0) return best;
  const f = g.moveField(x, y, { keys: false });
  for (let i = 0; i < g.cells.length; i++) {
    if (f.dist[i] <= 0 || taken.has(i) || g.cells[i].walkable === false) continue;
    if (best < 0 || f.dist[i] < f.dist[best]) best = i;
  }
  return best;
}

// A Broken Down Coach beside `pl`, or null.
export function brokenCoachBeside(state, board, pl) {
  const c = theCoach(state);
  return c && c.brokenDown && c.pos >= 0 && pl?.pos >= 0 && cellRange(board.grid, pl.pos, c.pos) <= RANGE.close ? c : null;
}
// Why `pl` can't pull the linchpin now (with a free die `v`), or null.
export function pinError(state, board, pl, v) {
  const c = theCoach(state);
  if (!c) return 'there is no Coach';
  if (!c.brokenDown) return 'the Coach must be Broken Down first (wear its health to 0)';
  if (!brokenCoachBeside(state, board, pl)) return 'stand beside the Coach';
  const need = pinNeed(state, pl);
  if (v < need) return `pulling the linchpin takes a ${need}+ (Fighting)`;
  return null;
}

// The status line (play view).
export function coachStatus(state) {
  const c = theCoach(state);
  if (!c) return null;
  const parts = [];
  if (c.brokenDown) parts.push('Broken Down: pull its linchpin (beside it, a die of your Fighting need)');
  if (c.driverAway) parts.push('Its Driver re-forms after the Coach’s turn');
  return parts.length ? parts.join(' · ') : null;
}
