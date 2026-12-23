// How a companion's turn is filmed (designer, 2026-12-23; docs/PACE.md step 6): brief, but nothing is announced before
// it's seen. A walk is cut like a film: they set off, the shot cuts, they arrive; any distance takes under two seconds.
// A search gets a low shot beside them and a beat before what they find. The pure parts are here (tests/film.test.js);
// play.js moves the figures and the camera, bots.js waits for it all before the bot's next action.
import { canSee } from '../game/sight.js';

export const SET_OFF = 0.7;    // seconds of the walk before the cut
export const ARRIVE = 0.9;     // seconds of it after
export const SEARCH_BEAT = 1100;   // ms in the dark before they look
export const SEARCH_HOLD = 1700;   // ms on what turned up

// Events that belong to the walk itself: play.js already times these to the space they happen on.
export const ON_THE_WAY = new Set(['step', 'quirkMove', 'sighted', 'light', 'collect', 'objStep', 'escaped', 'crateHere', 'rolled', 'turn',
  'truck', 'truckBoard', 'travel', 'hide', 'loaded', 'start']);
// A walk stops for these where they happen, however far there is still to go.
export const BIG = new Set(['damage', 'attacked', 'monsterAttack', 'monsterSpawn', 'monsterStep', 'hazard', 'trap']);

// Is this action only more walking (a fork taken with nothing to see), so the next goes into the same shot?
export const walksOn = (action, phase, events) => ['move', 'choose'].includes(action?.type) && phase === 'choosing'
  && (events ?? []).every((e) => ON_THE_WAY.has(e.type));

// The queued steps to jump over: up to the last one, or the first with something big waiting on it.
export function stepsToCut(queue) {
  const big = queue.findIndex((q) => q.big);
  return big >= 0 ? big : Math.max(0, queue.length - 1);
}

// Where the low shot of someone in `cell`, facing `face` (a yaw, 0 = +y on the board), could stand: the directions
// [dx, dy] of the neighbouring spaces they can see, best first (in front and to one side). Empty: walled in.
export function filmSides(grid, cell, face, unlocked) {
  const { x, y } = grid.coords(cell), out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (!grid.inBounds(x + dx, y + dy)) continue;
    const to = grid.index(x + dx, y + dy);
    if (!grid.cells[to].walkable || !canSee(grid, cell, to, unlocked)) continue;
    const off = Math.abs(((Math.atan2(dx, dy) - face + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    out.push({ d: [dx, dy], s: Math.abs(off - Math.PI / 4) });
  }
  return out.sort((a, b) => a.s - b.s).map((o) => o.d);
}
