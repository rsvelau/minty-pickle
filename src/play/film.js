// How a companion's turn is filmed (designer, 2026-12-23; docs/PACE.md step 6): few shots, each long enough to read.
//   1. The plan: one wide shot of them, the way they mean to go and where to, as they set off.
//   2. One cut to what comes next that matters: a search, a skill, or where their walk ends. What they picked up on the
//      way is listed there, all at once.
//   3. Another cut only for another scene. After one, a walk with nothing in it just leaves the shot.
// The pure parts are here (tests/film.test.js); play.js moves the figures and the camera, bots.js decides when.
import { canSee } from '../game/sight.js';

export const PLAN_LOOK = 1100;     // ms on the plan before they set off
export const MIN_SHOT = 2300;      // ms: no shot is shorter
export const SET_OFF = 0.7;        // seconds of your own last walk before it's cut, once your turn has ended
export const ARRIVE = 0.9;         // seconds: coming into the shot
export const SEARCH_BEAT = 700;    // ms in the dark, there, before they look
export const SEARCH_HOLD = 1700;   // ms on what turned up
export const SKILL_HOLD = 1200;    // ms on a skill used
export const WALK_OFF = 700;       // ms of them leaving a shot before the next cut
export const HAUL_EACH = 350;      // ms more for each thing picked up on the way (HAUL_MAX at most)
export const HAUL_MAX = 1400;

// What an action is to the camera: 'plan' (the roll), 'search', 'found' (what a search turned up asks something: the same
// shot), 'end', 'skill' (anything worth a look), or null: done at once, unseen until the next scene.
const QUIET = new Set(['slot', 'unslot', 'move', 'choose', 'rollWhite', 'craft', 'crate', 'crateSpot', 'give', 'order', 'discard',
  'keepObols', 'stashSurvivor', 'park', 'react', 'luck', 'scout']);
export function sceneOf(a) {
  if (a.type === 'roll') return 'plan';
  if (a.type === 'investigate') return a.yes ? 'search' : null;
  if (a.type === 'reveal' || a.type === 'event') return 'found';
  if (a.type === 'end') return 'end';
  return QUIET.has(a.type) ? null : 'skill';
}
// Does this scene need a new shot? `walked`: they have moved since the last; `shot`: what's on screen, of them ('plan',
// 'search', 'view' or null: not them); `scenes`: how many this turn; `haul`: things picked up and not yet shown.
export function needsCut(kind, { walked, shot, scenes, haul }) {
  if (kind === 'search') return walked || shot !== 'search';
  if (kind === 'skill') return walked || shot === null || shot === 'plan';
  return haul > 0 || (walked && scenes === 0);   // the end of the turn
}

// Events that belong to the walk itself: play.js already times these to the space they happen on.
export const ON_THE_WAY = new Set(['step', 'quirkMove', 'sighted', 'looked', 'light', 'collect', 'objStep', 'escaped', 'crateHere', 'rolled', 'turn',
  'truck', 'truckBoard', 'travel', 'hide', 'loaded', 'start']);
// A walk stops for these where they happen, however far there is still to go.
export const BIG = new Set(['damage', 'attacked', 'monsterAttack', 'monsterSpawn', 'monsterStep', 'hazard', 'trap']);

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
