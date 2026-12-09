// What the people at home do between missions (designer, 2026-12-09: "pace, wander, and stop to think, tinker,
// sleep"). Pure and seeded: play/homeBoard.js asks for the next little plan and plays it out on the factory board.
//
// A plan is a list of steps:
//   { walk: [[x, y], ...] }                     walk these squares in order (not including where they stand)
//   { pose: 'idle'|'think'|'tinker'|'sleep', secs, face }   stay put doing that; face = radians to turn to (or null)
//
// Who: 'rest' (unassigned) does everything; 'staff' stays at their station, tinkering and thinking in place;
// 'watch' stays by their gate, pacing a few squares and looking round.
import { walkableAt, isInside, PLOTS } from './factory.js';
import { STATION_IDS } from './costs.js';

// How often each choice comes up (unassigned characters).
export const IDLE_WEIGHTS = { wander: 30, pace: 18, think: 20, tinker: 16, sleep: 16 };
export const FACE_NORTH = Math.PI;   // facing the station bays (rotation.y on the board)

const key = (x, y) => `${x},${y}`;
const open = (x, y, blocked) => walkableAt(x, y) && isInside(x, y) && !blocked.has(key(x, y));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Shortest path (4-way) from `from` to `to` over open floor, or null. blocked: Set of "x,y" (the goal may be in it).
export function pathTo(from, to, blocked = new Set(), maxLen = 30) {
  if (from[0] === to[0] && from[1] === to[1]) return [];
  const prev = new Map([[key(...from), null]]);
  let frontier = [from];
  for (let d = 0; d < maxLen && frontier.length; d++) {
    const next = [];
    for (const [x, y] of frontier) for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (prev.has(k)) continue;
      const goal = nx === to[0] && ny === to[1];
      if (!goal && !open(nx, ny, blocked)) continue;
      if (goal && !(walkableAt(nx, ny) && isInside(nx, ny))) continue;
      prev.set(k, [x, y]);
      if (goal) {
        const path = [];
        for (let c = [nx, ny]; c && !(c[0] === from[0] && c[1] === from[1]); c = prev.get(key(...c))) path.unshift(c);
        return path;
      }
      next.push([nx, ny]);
    }
    frontier = next;
  }
  return null;
}

// Squares reachable within `max` steps (and at least `min` away), with their paths.
function reach(from, blocked, min, max) {
  const out = [];
  const seen = new Map([[key(...from), []]]);
  let frontier = [from];
  for (let d = 1; d <= max && frontier.length; d++) {
    const next = [];
    for (const c of frontier) for (const [dx, dy] of DIRS) {
      const nx = c[0] + dx, ny = c[1] + dy, k = key(nx, ny);
      if (seen.has(k) || !open(nx, ny, blocked)) continue;
      const path = [...seen.get(key(...c)), [nx, ny]];
      seen.set(k, path);
      next.push([nx, ny]);
      if (d >= min) out.push({ at: [nx, ny], path });
    }
    frontier = next;
  }
  return out;
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const between = (rng, a, b) => a + rng() * (b - a);
function weighted(rng, weights) {
  const total = Object.values(weights).reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (const [k, w] of Object.entries(weights)) { if ((r -= w) < 0) return k; }
  return Object.keys(weights)[0];
}

// Where someone can tinker: the floor squares in front of a working station (level 1+), facing its bay.
export function benches(home) {
  const out = [];
  for (const id of STATION_IDS) {
    const st = home?.stations?.[id];
    if (!st || st.level < 1 || st.damaged || id === 'dorm') continue;
    const f = PLOTS[id].floor;
    for (let k = 0; k < f.w; k++) out.push([f.x + k, f.y]);
  }
  return out;
}
// Where someone can sleep: the Dormitory's floor.
export function bunks() {
  const f = PLOTS.dorm.floor;
  return Array.from({ length: f.w }, (_, k) => [f.x + k, f.y]);
}

// A pacing walk: out along a line and back, a few times. Null when there's no room.
function pace(rng, at, blocked, len) {
  const lines = [];
  for (const [dx, dy] of DIRS) {
    let n = 0;
    while (n < len && open(at[0] + dx * (n + 1), at[1] + dy * (n + 1), blocked)) n++;
    if (n >= Math.min(2, len)) lines.push({ dx, dy, n });
  }
  if (!lines.length) return null;
  const { dx, dy, n } = pick(rng, lines);
  const out = Array.from({ length: n }, (_, k) => [at[0] + dx * (k + 1), at[1] + dy * (k + 1)]);
  const back = [...out].reverse().slice(1).concat([at]);
  const steps = [];
  const laps = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < laps; i++) {
    steps.push({ walk: out }, { pose: 'idle', secs: between(rng, 0.3, 0.8), face: null });
    steps.push({ walk: back }, { pose: 'idle', secs: between(rng, 0.3, 0.8), face: null });
  }
  return steps;
}

// The next plan for someone standing at `at`.
// opts: { who: 'rest'|'staff'|'watch', home, blocked: Set of "x,y" (others' squares and destinations), post: [x, y] }
// Returns { act, steps, to } (to: where they end up).
export function nextIdle(rng, at, { who = 'rest', home = null, blocked = new Set(), post = null } = {}) {
  const look = () => between(rng, -Math.PI, Math.PI);
  const stay = (act, pose, secs, face = null) => ({ act, steps: [{ pose, secs, face }], to: at });
  if (who === 'staff') {
    const act = weighted(rng, { tinker: 55, think: 25, idle: 20 });
    if (act === 'tinker') return stay('tinker', 'tinker', between(rng, 4, 9), FACE_NORTH);
    if (act === 'think') return stay('think', 'think', between(rng, 3, 6));
    return stay('idle', 'idle', between(rng, 2, 5), FACE_NORTH + between(rng, -0.8, 0.8));
  }
  if (who === 'watch') {
    const home_ = post ?? at;
    const away = Math.abs(at[0] - home_[0]) + Math.abs(at[1] - home_[1]);
    if (away > 0 && rng() < 0.6) {
      const p = pathTo(at, home_, blocked, 6);
      if (p) return { act: 'return', steps: [{ walk: p }, { pose: 'idle', secs: between(rng, 2, 4), face: look() }], to: home_ };
    }
    const act = weighted(rng, { pace: 40, look: 40, think: 20 });
    if (act === 'pace') { const s = pace(rng, at, blocked, 2); if (s) return { act, steps: s, to: at }; }
    if (act === 'think') return stay('think', 'think', between(rng, 3, 5));
    return stay('look', 'idle', between(rng, 2, 4), look());
  }
  const act = weighted(rng, IDLE_WEIGHTS);
  if (act === 'pace') {
    const s = pace(rng, at, blocked, 3);
    if (s) return { act, steps: s, to: at };
  }
  if (act === 'tinker' || act === 'sleep') {
    const spots = (act === 'tinker' ? benches(home) : bunks()).filter(([x, y]) => (x === at[0] && y === at[1]) || !blocked.has(key(x, y)));
    const paths = spots.map((s) => ({ at: s, path: pathTo(at, s, blocked) })).filter((s) => s.path);
    if (paths.length) {
      paths.sort((a, b) => a.path.length - b.path.length);
      const near = paths.slice(0, 4);
      const { at: to, path } = pick(rng, near);
      const steps = path.length ? [{ walk: path }] : [];
      if (act === 'tinker') steps.push({ pose: 'tinker', secs: between(rng, 5, 10), face: FACE_NORTH });
      else steps.push({ pose: 'sleep', secs: between(rng, 8, 16), face: null });
      return { act, steps, to };
    }
  }
  if (act === 'think') return stay('think', 'think', between(rng, 3, 6));
  // wander (and whatever had no room): somewhere a few squares off, then a moment's pause
  const spots = reach(at, blocked, 2, 6);
  if (!spots.length) return stay('idle', 'idle', between(rng, 1.5, 3));
  const { at: to, path } = pick(rng, spots);
  return { act: 'wander', steps: [{ walk: path }, { pose: 'idle', secs: between(rng, 0.8, 2.5), face: null }], to };
}
