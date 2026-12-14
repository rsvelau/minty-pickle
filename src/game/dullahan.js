// The Dullahan (designer, 2026-12-14): the Irish headless rider on a black horse, cracking a whip made of a human
// spine; gates fly open before it, and where it stops, someone dies. The second ★★ monster built against
// docs/MONSTER_DESIGN.md, and the Mare's opposite: the Mare punishes an investigator caught alone, the Dullahan a team
// that bunches up. Which way to stand at midnight depends on naming the right one. A standalone monster, a plain Kill.
//
// The designer's answers (2026-12-14):
//   1. Silver only (folklore's gold; silver is the deck's nearest, and one of its least-used weaknesses).
//   2. Gates: not slipping through like the Mare's Keyholes, but leaving the doors wide open. It smashes through
//      every locked, blocked (nailed, chained) and one-way door it passes, and each is breached for good: an open
//      doorway to everyone after.
//   3. The Lash deals half damage to those beside its target. Changed the same day, after the balance run (half of a
//      die was mostly blocked by Defense, so standing apart hardly mattered): full damage to everyone beside them.
//   4. A new Observation: Gates Flung Open.
//
// The rules:
//   Bloody Lash  its Lash (Gallop's attack) hits its target for the roll, and everyone within 1 space of them
//                (as the crow flies) for the same roll. Two fighters on opposite sides of it are 2 apart, so
//                flanking still works. Its weakness track's last step (6 Silver hits) leaves the Lash on its target
//                alone (monster.lashBroken).
//   Gates Flung Open (card flag `flingsGates`): it plans and walks through any door, locked, blocked, boarded or
//                one-way, and every such door it crosses is breached (state.doors: 'breached'). Walls, windows, salt
//                and Wooden Boards still stop it. Also when it is pulled through one (a Harpoon's Reel In).
//   Ride Down    the Ushi-Oni's Trample: a charge that hits everyone in its path.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { anyDoor, gameDoorOverride } from './doors.js';
import { edgeKey } from '../core/state.js';

export const LASH_SPLASH = 1;   // spaces around the target the Lash reaches
export const flingsGates = (monster) => !!MONSTER_BY_ID[monster?.kind]?.flingsGates;

// The bystanders a Lash on `t` also hits: everyone else among `pool` within LASH_SPLASH of them.
export function lashed(board, monster, t, pool) {
  if (!t || monster?.lashBroken) return [];
  return pool.filter((pl) => pl !== t && cellRange(board.grid, pl.pos, t.pos) <= LASH_SPLASH);
}


// The edge key between two neighbouring cells.
function edgeOf(grid, a, b) {
  const p = grid.coords(a), q = grid.coords(b);
  const dx = q.x - p.x, dy = q.y - p.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
  return dx ? edgeKey('v', dx > 0 ? p.x + 1 : p.x, p.y) : edgeKey('h', p.x, dy > 0 ? p.y + 1 : p.y);
}

// It is about to step from `from` to `to`: a door there that would stop anyone else (locked, nailed, chained,
// boarded, or one-way against it) flies open for good. Returns true if it breached one. (Whether anyone else could
// cross: the grid's canStep with the game's doors, keys found included.)
export function flingGate(state, board, monster, from, to, ctx, events) {
  if (!flingsGates(monster)) return false;
  const g = board.grid;
  const k = edgeOf(g, from, to);
  if (!k) return false;
  const t = g.edgeAt(k);
  if (!anyDoor(t) || state.doors?.[k] === 'breached') return false;
  const p = g.coords(from), q = g.coords(to);
  if (g.canStep(p.x, p.y, q.x - p.x, q.y - p.y, undefined, gameDoorOverride(state, board))) return false;   // a plain door, or one already open to it
  if (state.doorHp) delete state.doorHp[k];
  if (state.doorElement) delete state.doorElement[k];
  (state.doors ??= {})[k] = 'breached';
  events.push({ type: 'doors', edge: k, change: 'breach' });
  ctx?.log?.(state, `The gates fly open before the ${MONSTER_BY_ID[monster.kind].name}: the door is smashed wide, an open doorway now.`);
  return true;
}
