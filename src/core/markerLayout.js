// Marker layouts: the map's own marker placement is the Default; a layout seed deals every marker out
// somewhere else (New game → Markers: Random).
//
// From a seed (any integer), shuffleMarkers() moves every marker:
//   - Objective markers stay in their own building (outdoors: in the same connected stretch of the same
//     ground, so the cemetery's stays in the cemetery), which keeps the site they stand for;
//   - Keys stay in their own building too: a key opens the locked and one-way doors of the building it
//     is in (GridState.keyDoors), so it can't leave it without changing what it opens;
//   - every other marker (Investigation, white and black dice, research) goes anywhere of its own kind,
//     indoors or outdoors, as on the map, so the town keeps its feel.
// A layout is kept only if (checkLayout):
//   1. every building holds at least one marker;
//   2. every locked room (one you can't reach from the start without a key) holds at least one;
//   3. every marker can be reached from the start (fetching keys on the way), so no key sits behind the
//      door it opens.
// The seeds that pass are listed per map (src/maps/<map>.layouts.json, made by tools/markerSeeds.mjs and
// re-checked by tests/markerLayout.test.js); a new game picks one of them.
import { edgeKey } from './state.js';
import { gridFromMap } from './mapFormat.js';

// A small seeded generator (mulberry32): the same seed always deals the same layout.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickOne = (list, r) => list[Math.floor(r() * list.length)];
function shuffle(list, r) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

const startCellOf = (grid) => { const s = grid.cells.findIndex((c) => c.sub === 'start'); return s < 0 ? -1 : grid.startFront(s); };
const edgeBetween = (grid, a, b) => {
  const p = grid.coords(a), q = grid.coords(b), dx = q.x - p.x, dy = q.y - p.y;
  return dx ? edgeKey('v', dx > 0 ? p.x + 1 : p.x, p.y) : edgeKey('h', p.x, dy > 0 ? p.y + 1 : p.y);
};
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// The map's regions: buildings (connected indoor cells), rooms (indoor cells joined without crossing any
// wall or door) and which rooms are locked (no cell of them reachable from the start without a key).
export function layoutRegions(grid) {
  const n = grid.cells.length;
  const buildingOf = new Int32Array(n).fill(-1), buildings = [];
  for (let i = 0; i < n; i++) {
    if (grid.cells[i].area !== 'indoor' || buildingOf[i] >= 0) continue;
    const b = [...grid.keyBuilding(i)];
    for (const j of b) buildingOf[j] = buildings.length;
    buildings.push(b);
  }
  const roomOf = new Int32Array(n).fill(-1), rooms = [];
  for (let i = 0; i < n; i++) {
    if (grid.cells[i].area !== 'indoor' || roomOf[i] >= 0) continue;
    const room = [i];
    roomOf[i] = rooms.length;
    for (let q = 0; q < room.length; q++) {
      const { x, y } = grid.coords(room[q]);
      for (const [dx, dy] of NEIGHBOURS) {
        if (!grid.inBounds(x + dx, y + dy)) continue;
        const j = grid.index(x + dx, y + dy);
        if (roomOf[j] >= 0 || grid.cells[j].area !== 'indoor' || grid.edgeAt(edgeBetween(grid, room[q], j))) continue;
        roomOf[j] = rooms.length;
        room.push(j);
      }
    }
    rooms.push(room);
  }
  const start = startCellOf(grid);
  let lockedRooms = [], sealedRooms = [];
  const reachable = new Uint8Array(n);   // reachable from the start with every door open (spaces a marker can go)
  if (start >= 0) {
    const { x, y } = grid.coords(start);
    const free = grid.moveField(x, y, { keys: false }).dist;
    reachable[start] = 1;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const { x: cx, y: cy } = grid.coords(queue[q]);
      for (const [dx, dy] of NEIGHBOURS) {
        if (!grid.canStep(cx, cy, dx, dy, () => true)) continue;
        const j = grid.index(cx + dx, cy + dy);
        if (!reachable[j]) { reachable[j] = 1; queue.push(j); }
      }
    }
    // A room no key on the map can ever open (a locked door whose building holds no key) is sealed: no marker
    // goes in it (Elderwood Manor, 2026-12-11: the hotel's two locked rooms have no key in the hotel).
    // Equipment markers are dealt into them first (one each, designer 2026-12-11): Bolt Cutters or any Breach item gets in.
    const withKeys = grid.moveField(x, y, { keys: true }).dist;
    const open = reachable.slice();
    for (let i = 0; i < n; i++) if (reachable[i] && withKeys[i] < 0 && grid.cells[i].area === 'indoor') reachable[i] = 0;
    sealedRooms = rooms.filter((r) => r.some((i) => open[i] && !reachable[i] && grid.cells[i].walkable));
    lockedRooms = rooms.filter((r) => r.some((i) => reachable[i]) && r.every((i) => free[i] < 0));
  }
  return { buildingOf, buildings, rooms, lockedRooms, sealedRooms, start, reachable };
}

// Where a marker may go: a walkable space that isn't the van's or the one in front of it.
// (and that someone can get to, given every key).
const placeable = (grid, i, regions) => {
  const c = grid.cells[i];
  return c.walkable && c.sub !== 'start' && i !== regions.start && !!regions.reachable[i] && (c.area === 'indoor' || c.area === 'outdoor');
};

// The cells an Objective marker may move to: its building, or outdoors its connected stretch of the same ground.
function objectiveRegion(grid, i, regions) {
  if (regions.buildingOf[i] >= 0) return regions.buildings[regions.buildingOf[i]];
  const sub = grid.cells[i].sub, out = [i], seen = new Set(out);
  for (let q = 0; q < out.length; q++) {
    const { x, y } = grid.coords(out[q]);
    for (const [dx, dy] of NEIGHBOURS) {
      if (!grid.inBounds(x + dx, y + dy)) continue;
      const j = grid.index(x + dx, y + dy);
      if (seen.has(j) || grid.cells[j].sub !== sub || grid.cells[j].area === 'indoor') continue;
      seen.add(j); out.push(j);
    }
  }
  return out;
}

// The three rules on the markers as they lie on `grid`. Returns the problems ([] = a good layout).
export function checkLayout(grid, regions = layoutRegions(grid)) {
  const problems = [];
  const has = (cells) => cells.some((i) => grid.cells[i].marker);
  regions.buildings.forEach((b, k) => { if (!has(b)) problems.push(`building ${k + 1} has no marker`); });
  regions.lockedRooms.forEach((r, k) => { if (!has(r)) problems.push(`locked room ${k + 1} has no marker`); });
  if (regions.start >= 0) {
    const { x, y } = grid.coords(regions.start);
    const dist = grid.moveField(x, y, { keys: true }).dist;
    const sealed = new Set(regions.sealedRooms.flat());
    const stuck = grid.cells.map((c, i) => (c.marker && c.walkable && dist[i] < 0 && !(c.marker === 'equipment' && sealed.has(i)) ? i : -1)).filter((i) => i >= 0);
    if (stuck.length) problems.push(`${stuck.length} marker(s) can't be reached`);
  }
  return problems;
}

// Deal the markers out by `seed`. Returns { cells: Map(cell -> { marker, site }), ok, problems }; the
// caller applies it (applyLayout). `grid` isn't changed.
export function shuffleMarkers(grid, seed) {
  const r = rng(seed);
  const regions = layoutRegions(grid);
  const markers = grid.cells.map((c, i) => (c.marker ? { i, marker: c.marker, site: c.site ?? null, indoor: c.area === 'indoor' } : null)).filter(Boolean);
  const out = new Map();
  const free = (i) => !out.has(i) && placeable(grid, i, regions);
  const put = (i, m) => out.set(i, { marker: m.marker, site: m.site });
  // Keys first, within their own building, each where it can be fetched with the keys already dealt
  // (so no key ends up behind a door only it opens).
  const work = gridFromMap(grid.toJSON()).grid;
  work.cells.forEach((c) => { if (c.marker === 'key') c.marker = null; });
  const startAt = regions.start >= 0 ? work.coords(regions.start) : null;
  for (const m of shuffle(markers.filter((x) => x.marker === 'key'), r)) {
    const region = regions.buildingOf[m.i] >= 0 ? regions.buildings[regions.buildingOf[m.i]] : [m.i];
    const dist = startAt ? work.moveField(startAt.x, startAt.y, { keys: true }).dist : null;
    const spots = region.filter(free), safe = dist ? spots.filter((i) => dist[i] >= 0) : spots;
    const at = safe.length ? pickOne(safe, r) : spots.length ? pickOne(spots, r) : m.i;
    put(at, m);
    work.cells[at].marker = 'key';
  }
  // Objective markers: within their own building (or stretch of outdoor ground).
  for (const m of markers.filter((x) => x.marker === 'objective')) {
    const spots = objectiveRegion(grid, m.i, regions).filter(free);
    put(spots.length ? pickOne(spots, r) : m.i, m);
  }
  // Equipment markers: first one into every sealed room (a locked room no key opens), then with the rest.
  let rest = shuffle(markers.filter((x) => x.marker !== 'objective' && x.marker !== 'key'), r);
  for (const room of shuffle([...regions.sealedRooms], r)) {
    const k = rest.findIndex((m) => m.marker === 'equipment');
    const spots = room.filter((i) => !out.has(i) && grid.cells[i].walkable);
    if (k < 0 || !spots.length) break;
    put(pickOne(spots, r), rest.splice(k, 1)[0]);
  }
  // The rest: first one into every locked room and every building still without a marker, then anywhere
  // of their kind (indoors or outdoors).
  const take = (indoor) => { const k = rest.findIndex((m) => m.indoor === indoor); return k < 0 ? null : rest.splice(k, 1)[0]; };
  const fill = (cells) => {
    if (cells.some((i) => out.has(i))) return;
    const spots = cells.filter(free);
    const m = spots.length ? take(true) : null;
    if (m) put(pickOne(spots, r), m);
  };
  for (const room of shuffle([...regions.lockedRooms], r)) fill(room);
  for (const b of shuffle([...regions.buildings], r)) fill(b);
  const indoorSpots = shuffle(grid.cells.map((c, i) => (c.area === 'indoor' && free(i) ? i : -1)).filter((i) => i >= 0), r);
  const outdoorSpots = shuffle(grid.cells.map((c, i) => (c.area !== 'indoor' && free(i) ? i : -1)).filter((i) => i >= 0), r);
  for (const m of rest) {
    const pool = m.indoor ? indoorSpots : outdoorSpots;
    while (pool.length && !free(pool[pool.length - 1])) pool.pop();
    if (pool.length) put(pool.pop(), m);
  }
  // Check it on a copy.
  const probe = gridFromMap(grid.toJSON()).grid;
  applyLayout(probe, out);
  const problems = out.size === markers.length ? checkLayout(probe) : ['not every marker found a space'];
  return { cells: out, ok: !problems.length, problems };
}

// Put a dealt layout on a grid (every old marker cleared first).
export function applyLayout(grid, cells) {
  grid.cells.forEach((c) => { if (c.marker) { c.marker = null; delete c.site; } });
  for (const [i, m] of cells) {
    grid.cells[i].marker = m.marker;
    if (m.site) grid.cells[i].site = m.site;
  }
}

// A map file with layout `seed` dealt onto it (a new object; the map's meta notes the layout).
export function mapWithLayout(mapJson, seed) {
  const { grid, meta } = gridFromMap(mapJson);
  const deal = shuffleMarkers(grid, seed);
  if (!deal.ok) return null;
  applyLayout(grid, deal.cells);
  return { ...grid.toJSON(), meta: { ...(meta ?? mapJson.meta ?? {}), layout: seed } };
}
