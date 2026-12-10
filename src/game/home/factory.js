// The Home Base board: the rusted factory (designer, 2026-12-09: "players literally return here after missions and
// fight here during incursions; tap a station to use it"). Pure layout, no DOM: the board (factoryMap, in the game's
// map format), the station plots, the gates, and the cells the Incursion is fought over (home/raid.js).
//
//   x:  0 yard | 1 aisle | 2-4 plot | 5 aisle | 6-8 plot | 9 aisle | 10-12 plot | 13 aisle | 14 yard
//   y:  0 yard | 1 aisle | five plot rows of 3 (2 rows of station, 1 row of floor in front) | 17 aisle | 18-20 yard
//
// Each station's plot (costs.js STATIONS[id].plot = [column, row]) holds its building at the back (blocked) and a
// strip of floor in front of it (where its staff stand). The Dormitory's plot is two wide. The yard round the walls is
// outside; four gates lead in (north, west, east, and the loading gate south, where the van parks).
import { STATIONS, STATION_IDS } from './costs.js';
import { GridState } from '../../core/state.js';

export const FACTORY = { cols: 15, rows: 21 };
const PLOT_X = [2, 6, 10], PLOT_Y = [2, 5, 8, 11, 14];
export const INSIDE = { x0: 1, y0: 1, x1: 13, y1: 17 };   // the walls run round this rectangle (inclusive)
const inside = (x, y) => x >= INSIDE.x0 && x <= INSIDE.x1 && y >= INSIDE.y0 && y <= INSIDE.y1;

// Station sub (the board's landmark for each station; render/factoryProps.js draws them by level).
export const STATION_SUB = Object.fromEntries(STATION_IDS.map((id) => [id, `hb${id[0].toUpperCase()}${id.slice(1)}`]));
export const SUB_STATION = Object.fromEntries(Object.entries(STATION_SUB).map(([id, sub]) => [sub, id]));
export const RUBBLE_SUB = 'hbRubble';

// The plot of a station: its building { x, y, w, h } and the floor strip in front { x, y, w } (one row).
export function plotOf(id) {
  const st = STATIONS[id];
  const [px, py] = st?.plot ?? [0, 0];
  const w = st?.wide ? 7 : 3;
  const x = PLOT_X[px], y = PLOT_Y[py];
  return { id, building: { x, y, w, h: 2 }, floor: { x, y: y + 2, w } };
}
export const PLOTS = Object.fromEntries(STATION_IDS.map((id) => [id, plotOf(id)]));
// Plots with no station: rubble.
export const SPARE_PLOTS = (() => {
  const taken = new Set();
  for (const id of STATION_IDS) {
    const { building: b } = PLOTS[id];
    for (let dx = 0; dx < b.w; dx += 4) taken.add(`${b.x + dx},${b.y}`);
  }
  const out = [];
  for (const y of PLOT_Y) for (const x of PLOT_X) if (!taken.has(`${x},${y}`)) out.push({ building: { x, y, w: 3, h: 2 }, floor: { x, y: y + 2, w: 3 } });
  return out;
})();

// The station a board cell belongs to (its building or the floor in front of it), or null.
export function stationAt(x, y) {
  for (const id of STATION_IDS) {
    const { building: b, floor: f } = PLOTS[id];
    if (x >= b.x && x < b.x + b.w && ((y >= b.y && y < b.y + b.h) || y === f.y)) return id;
  }
  return null;
}

// The gates: the wall edge they sit on (between `in` and `out`), by side.
export const GATES = [
  { id: 'north', in: [7, 1], out: [7, 0] },
  { id: 'west', in: [1, 9], out: [0, 9] },
  { id: 'east', in: [13, 9], out: [14, 9] },
  { id: 'south', in: [7, 17], out: [7, 18] },
];
// Where raiders come from (outside each gate but the van's), and where the van parks.
export const RAID_GATES = ['north', 'west', 'east'];
export const VAN = { x: 7, y: 20, facing: 0 };   // the 'start' cell; the team steps out onto (7, 19)

// The Armory's door: the floor in front of the Armory (raiders bash it from there; the unarmed arm there).
export const ARMORY_FRONT = (() => { const f = PLOTS.armory.floor; return Array.from({ length: f.w }, (_, k) => [f.x + k, f.y]); })();

// Is this cell open floor (not a building, not outside the board)?
export function walkableAt(x, y) {
  if (x < 0 || y < 0 || x >= FACTORY.cols || y >= FACTORY.rows) return false;
  if (x === VAN.x && y === VAN.y) return false;
  for (const id of STATION_IDS) { const b = PLOTS[id].building; if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return false; }
  for (const s of SPARE_PLOTS) { const b = s.building; if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return false; }
  return true;
}
export const isInside = inside;
// A wall between two neighbouring cells (one in, one out), and not a gate? Gates are walls with a door.
export function wallBetween(a, b) {
  if (inside(a[0], a[1]) === inside(b[0], b[1])) return false;
  return true;
}
export function gateBetween(a, b) {
  return GATES.find((g) => (g.in[0] === a[0] && g.in[1] === a[1] && g.out[0] === b[0] && g.out[1] === b[1])
    || (g.in[0] === b[0] && g.in[1] === b[1] && g.out[0] === a[0] && g.out[1] === a[1])) ?? null;
}

// Where everyone stands at home: staff in front of their station, the Watch at the gates, the rest by the Dormitory.
// assignments: [{ id, where }] with where 'station:<id>', 'watch', 'rest', ... Returns Map id -> [x, y].
export function posts(assignments) {
  const used = new Set();
  const out = new Map();
  const free = (cands) => cands.find(([x, y]) => walkableAt(x, y) && !used.has(`${x},${y}`));
  const take = (id, cands) => { const c = free(cands); if (c) { used.add(`${c[0]},${c[1]}`); out.set(id, c); } };
  const around = (x0, y0, w = 3) => { const c = []; for (let r = 0; r < 3; r++) for (let k = 0; k < w; k++) c.push([x0 + k, y0 + r]); return c; };
  for (const { id, where } of assignments) {
    if (where?.startsWith('station:')) { const f = PLOTS[where.slice(8)]?.floor; if (f) take(id, [...Array.from({ length: f.w }, (_, k) => [f.x + k, f.y]), ...around(f.x, f.y + 1, f.w)]); }
  }
  let g = 0;
  for (const { id, where } of assignments) {
    if (where !== 'watch') continue;
    const side = RAID_GATES[g++ % RAID_GATES.length];
    const gate = GATES.find((x) => x.id === side);
    const [ix, iy] = gate.in;
    take(id, [[ix, iy], [ix + (ix === 1 ? 1 : ix === 13 ? -1 : 0), iy + (iy === 1 ? 1 : 0)], [ix, iy + 1], [ix, iy - 1], [ix + 1, iy], [ix - 1, iy]]);
  }
  const dorm = PLOTS.dorm.floor;
  const rest = [...Array.from({ length: dorm.w }, (_, k) => [dorm.x + k, dorm.y]), ...around(1, 17, 13), ...around(1, 1, 13)];
  for (const { id } of assignments) if (!out.has(id)) take(id, rest);
  return out;
}

// The inner walls (designer, 2026-12-09: "internal walls with doors to separate the stations from each other"): each
// plot (station or rubble) is a room, walled on its west and east sides from its back to its floor strip, with a door
// onto the aisle at the floor strip; the bottom row's rooms are also walled along the south, a door in the middle.
// Front to back the bays' own back walls close the rooms. Edges as [orientation, x, y] ('v' x y: the west side of
// cell (x, y); 'h' x y: its north side) with type 'wall' or 'door'.
export const INNER_WALLS = (() => {
  const out = [];
  for (const { building: b, floor: f } of [...STATION_IDS.map((id) => PLOTS[id]), ...SPARE_PLOTS]) {
    for (let y = b.y; y <= f.y; y++) for (const x of [b.x, b.x + b.w]) out.push({ o: 'v', x, y, type: y === f.y ? 'door' : 'wall' });
    if (f.y === INSIDE.y1 - 1) for (let x = b.x; x < b.x + b.w; x++) out.push({ o: 'h', x, y: f.y + 1, type: x === b.x + Math.floor(b.w / 2) ? 'door' : 'wall' });
  }
  return out;
})();
const INNER_SHUT = new Set(INNER_WALLS.filter((e) => e.type === 'wall').map((e) => `${e.o}${e.x},${e.y}`));
// Is there a solid inner wall between two side-by-side cells? (Doors and the outer walls are not counted.)
export function innerWallBetween(a, b) {
  const [ax, ay] = a, [bx, by] = b;
  if (ay === by && Math.abs(ax - bx) === 1) return INNER_SHUT.has(`v${Math.max(ax, bx)},${ay}`);
  if (ax === bx && Math.abs(ay - by) === 1) return INNER_SHUT.has(`h${ax},${Math.max(ay, by)}`);
  return false;
}
// Can someone step from a to b (side by side) without going through a wall? (Not the outer walls: see gates.)
export function stepOpen(a, b) { return !innerWallBetween(a, b); }
// Diagonal neighbours touch round a corner only if one of the two L-shaped routes has no inner wall in it.
export function cornerOpen(a, b) {
  const c1 = [b[0], a[1]], c2 = [a[0], b[1]];
  return (stepOpen(a, c1) && stepOpen(c1, b)) || (stepOpen(a, c2) && stepOpen(c2, b));
}

// The board in the game's map format (core/mapFormat.js readMap): the factory floor, the stations (landmarks with a
// fixed footprint, facing south), rubble in the spare plots, the yard round it, the walls and gates, the van.
export function factoryMap(home = null) {
  const lights = lightSources(home);
  const { cols, rows } = FACTORY;
  const label = (x, y) => `${colName(x)}${y + 1}`;
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let area = 'outdoor', sub = 'ground', walkable = true, facing;
    if (inside(x, y)) { area = 'indoor'; sub = 'factory'; }
    else if (x === VAN.x && y >= 18) sub = 'path';
    else if ((x === 0 || x === cols - 1) && (y === 0 || y === rows - 1)) { sub = 'junkyard'; walkable = false; }
    for (const id of STATION_IDS) {
      const b = PLOTS[id].building;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) { area = 'outdoor'; sub = STATION_SUB[id]; walkable = false; facing = 2; }
    }
    for (const s of SPARE_PLOTS) {
      const b = s.building;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) { area = 'outdoor'; sub = RUBBLE_SUB; walkable = false; facing = 2; }
    }
    if (x === VAN.x && y === VAN.y) { sub = 'start'; walkable = false; facing = VAN.facing; }
    cells.push({ x, y, id: label(x, y), area, sub, walkable, bridge: false, lit: lights.has(key(x, y)), ...(lights.has(key(x, y)) ? { radius: lights.get(key(x, y)) } : {}), lamp: false, marker: null, elevation: 0,
      ...(facing !== undefined ? { facing } : {}) });
  }
  const edges = [];
  const wall = (o, x, y, a, b) => {
    const gate = gateBetween(a, b);
    edges.push({ edge: o, x, y, type: gate ? 'door' : 'wall', between: [label(...a), label(...b)] });
  };
  const { x0, y0, x1, y1 } = INSIDE;
  // ('h' x y: the north side of cell (x, y); 'v' x y: its west side.)
  for (let x = x0; x <= x1; x++) { wall('h', x, y0, [x, y0 - 1], [x, y0]); wall('h', x, y1 + 1, [x, y1], [x, y1 + 1]); }
  for (let y = y0; y <= y1; y++) { wall('v', x0, y, [x0 - 1, y], [x0, y]); wall('v', x1 + 1, y, [x1, y], [x1 + 1, y]); }
  for (const e of INNER_WALLS) {
    const [a, b] = e.o === 'v' ? [[e.x - 1, e.y], [e.x, e.y]] : [[e.x, e.y - 1], [e.x, e.y]];
    edges.push({ edge: e.o, x: e.x, y: e.y, type: e.type, between: [label(...a), label(...b)] });
  }
  return { format: 'minty-pickle-grid', version: 3, cols, rows, terrain: 'flat', cells, edges,
    meta: { id: 'builtin-home-base', name: 'Home Base', description: 'The rusted factory the team calls home.', created: '2026-12-09T00:00:00.000Z', updated: '2026-12-09T00:00:00.000Z' } };
}
const colName = (x) => { let s = ''; x += 1; while (x > 0) { const r = (x - 1) % 26; s = String.fromCharCode(65 + r) + s; x = Math.floor((x - 1) / 26); } return s; };

// --- light (designer, 2026-12-09: "spotty and uneven inside, for light and dark bonuses; the first factory very dark,
// the top one consistently lit") ------------------------------------------------------------------------------------
// The factory's progress: its stations' levels over their top levels (0..1).
export function factoryProgress(home) {
  if (!home?.stations) return 0;
  let have = 0, top = 0;
  for (const id of STATION_IDS) { have += Math.max(0, home.stations[id]?.level ?? 0); top += STATIONS[id].max; }
  return top ? have / top : 0;
}
// The ceiling lamps that still work, in the order they come back on as the factory is done up (aisle crossings and
// halfway down the long aisles; spread so the early ones light scattered pools, not one corner).
export const CEILING_LAMPS = [[5, 10], [1, 4], [13, 14], [5, 16], [9, 2], [13, 6], [1, 12], [7, 17], [5, 7], [9, 12],
  [3, 1], [11, 17], [1, 16], [13, 1], [9, 16], [5, 2], [11, 1], [3, 17], [7, 4], [13, 10]];
const key = (x, y) => `${x},${y}`;
// Where the light comes from: Map "x,y" -> radius (the board's light sources). Each working station lights the floor
// in front of it, wider a level (1: a dim bulb; 4: a bright work light; the Dormitory two lamps; at its top level the
// whole strip, TOP_LIGHT); the ceiling lamps come on as the factory progresses (none at first, all 20 near the top).
// Even at the top the halls keep their dark (designer, 2026-12-10, replacing "the top one consistently lit": "enough
// dark in it spread out in clumps around the facility, for monster effects that rely on dark areas; the stations all
// lit, most of the halls between them dark"): every station's floor lit, about 60% of the hall squares dark, in
// clumps down the aisles between the station doors, in the corners and on the rubble plots.
export function lightSources(home) {
  const out = new Map();
  const p = factoryProgress(home);
  if (!home) return out;
  for (const id of STATION_IDS) {
    const st = home.stations?.[id];
    if (!st || st.level < 1 || st.damaged) continue;
    const f = PLOTS[id].floor;
    const r = st.level >= STATIONS[id].max ? TOP_LIGHT : 0.5 + 0.5 * st.level;   // (at its top level: the whole floor in front)
    const spots = f.w > 3 ? [f.x + 1, f.x + f.w - 2] : [f.x + 1];
    for (const x of spots) out.set(key(x, f.y), Math.max(out.get(key(x, f.y)) ?? 0, r));
  }
  const n = Math.round(p * p * CEILING_LAMPS.length * 1.1);
  for (const [x, y] of CEILING_LAMPS.slice(0, n)) if (!out.has(key(x, y))) out.set(key(x, y), 1.5);
  return out;
}
const TOP_LIGHT = 2.5;
export const LIT = 0.5;   // the game's lit threshold (rules.js config.litThreshold)
// The light on every square (0..1), as the board shows it (walls stop it): { at(x, y), lit(x, y), litKeys() }.
export function factoryLight(home) {
  const map = factoryMap(home);
  const g = new GridState(map.cols, map.rows);
  g.load(g.parse(map));
  const lv = g.lightLevels();
  const at = (x, y) => (x < 0 || y < 0 || x >= map.cols || y >= map.rows ? 0 : lv[y * map.cols + x]);
  return { at, lit: (x, y) => at(x, y) >= LIT, litKeys: () => { const o = []; for (let y = 0; y < map.rows; y++) for (let x = 0; x < map.cols; x++) if (at(x, y) >= LIT) o.push(key(x, y)); return o; } };
}
