// Stone steps down from a door that stands high over open ground (the Elderwood mansion's back door, S7: designer,
// 2026-12-26). Streets come to their doors (terrain.js), so this is for the ground at the back: any door more than
// STEPS_FROM above it gets a flight. No three.js here: board.js draws the boxes, and play.js walks figures up it.
import { m } from '../core/scale.js';
import { isDoor, isLandmark, parseEdgeKey } from '../core/state.js';
import { cellLevel, terrainHeight } from './terrain.js';

export const STEPS_FROM = m(0.6);
const RISE = m(0.2), TREAD = m(0.25), LANDING = m(0.5), HALF = m(0.8), CHEEK = m(0.18), MAX_RUN = 0.42;

// [{ x, z (the middle of the doorway), dx, dz (the way down), top, foot (heights), run, n (steps below the landing) }]
// floorTop, groundTop(i): how far a floor's and a cell's surface stand over their ground level.
export function doorFlights(grid, floorTop, groundTop) {
  const out = [];
  for (const [k, t] of grid.allEdges()) {
    if (!isDoor(t)) continue;
    const { o, x, y } = parseEdgeKey(k);
    const [a, b] = grid.edgeCells(o, x, y);
    if (!grid.inBounds(a.x, a.y) || !grid.inBounds(b.x, b.y)) continue;
    const cell = (c) => grid.cells[grid.index(c.x, c.y)];
    const [inn, yard] = cell(a).area === 'indoor' ? [a, b] : [b, a];
    const c = cell(yard);
    if (cell(inn).area !== 'indoor' || c.area !== 'outdoor' || c.bridge || c.sub === 'street' || c.sub === 'start' || isLandmark(c.sub)) continue;
    const dx = yard.x - inn.x, dz = yard.y - inn.y;
    const px = inn.x - grid.cols / 2 + 0.5 + dx * 0.5, pz = inn.y - grid.rows / 2 + 0.5 + dz * 0.5;
    const top = cellLevel(inn.x, inn.y) + floorTop, over = groundTop(grid.index(yard.x, yard.y));
    const ground = (d) => terrainHeight(px + dx * d, pz + dz * d) + over;
    if (top - ground(0.1) < STEPS_FROM) continue;
    // As many steps as reach the ground where the flight ends (it may fall away from the door).
    let n = 1;
    const runOf = (q) => Math.min(MAX_RUN, LANDING + q * TREAD);
    while (n < 40 && top - (n + 1) * RISE > ground(runOf(n))) n++;
    const run = runOf(n);
    out.push({ x: px, z: pz, dx, dz, top, foot: ground(run), run, n });
  }
  return out;
}

// The boxes a flight is made of: [{ x, z, y0, y1, w (across east-west), d (across north-south) }]
export function flightBoxes(f) {
  const out = [], tread = (f.run - LANDING) / f.n, rise = (f.top - f.foot) / (f.n + 1), base = f.foot - m(0.4);
  const add = (from, to, side, half, y1) => {
    const mid = (from + to) / 2;
    out.push({ x: f.x + f.dx * mid + Math.abs(f.dz) * side, z: f.z + f.dz * mid + Math.abs(f.dx) * side, y0: base, y1,
      w: f.dx ? to - from : half * 2, d: f.dz ? to - from : half * 2 });
  };
  for (let k = 0; k <= f.n; k++) {
    const from = k ? LANDING + (k - 1) * tread : 0, to = LANDING + k * tread, y = f.top - k * rise;
    add(from, to, 0, HALF, y - 0.002);   // (a hair under the floor, so the landing never shares a plane with the mark under the door)
    for (const s of [-1, 1]) add(from, to, s * (HALF + CHEEK / 2), CHEEK / 2, y + m(0.16));   // a low kerb each side
  }
  return out;
}

// How far a figure at (x, z) is lifted over the bare ground (surface at `ground`) by a flight there: 0 off them all.
export function flightLift(flights, x, z, ground) {
  for (const f of flights) {
    const d = (x - f.x) * f.dx + (z - f.z) * f.dz, side = Math.abs((x - f.x) * f.dz) + Math.abs((z - f.z) * f.dx);
    if (d < 0 || d > f.run || side > HALF) continue;
    const y = f.top - (f.top - f.foot) * Math.max(0, (d - LANDING * 0.5) / (f.run - LANDING * 0.5));
    return Math.max(0, y - ground);
  }
  return 0;
}
