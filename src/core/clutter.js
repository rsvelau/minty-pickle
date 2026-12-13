// Realistic clutter inside typed buildings (experiment, designer 2026-12-13: "buildings with types become a lot
// more realistically cluttered with objects ... the market to have aisles, signs, fruit bins, etc arranged in
// contextual, realistic-looking configurations ... this applies to both blocked and walkable tiles, but I want
// players to path around the obstructions in walkable tiles". Market only for now; other types later if it works).
//
// Pure and deterministic (no DOM, no three.js): the renderer draws the pieces (render/props.js, render/clutterSigns.js)
// and the play view walks pawns round them (play/play.js). The rules don't change: movement is still cell to cell.
//
// How it works. Every cluttered cell is split into an N x N sub-grid (N = 6: a sub is 7/6 m, the depth of a
// double-sided gondola; two subs are a 2.3 m aisle). Pieces occupy whole subs. A building is dressed by zones, from
// its front door (the entrance; aisles run front to back):
//   front row   checkout lanes on one side of the entrance, produce tables and fruit barrels on the other, a cart
//               corral by the door;
//   back wall   refrigerated cases; side walls: wall shelving;
//   the rest    gondola runs (4 subs long, double-sided, end caps) with aisles between and a cross aisle through
//               every cell's middle, aisle number signs hanging over them;
//   loose       a few stray carts and spilled stock on the floor.
// Blocked cells are dressed the same way and then packed solid (pallets, box stacks, toppled shelving).
//
// Walkable cells must stay walkable. A piece is only placed if, afterwards, every walkable cell it touches still
// has its free subs in one connected piece, keeps a free crossing to every walkable neighbour it is joined to
// (open floor; doors keep a clear apron), and keeps its middle clear (where monsters stand and markers show).
// Shelves and counters also keep the subs they're used from (their aisle side) free.
//
// Coordinates. "Board space": cell (x, y) spans [x, x + 1) x [y, y + 1) (its centre is x + 0.5, y + 0.5).
// A sub (gx, gy) spans [gx / N, (gx + 1) / N) in board space. Cell-local offsets (lx, lz) are from the centre,
// in cells, as render/props.js and play/play.js use them.
import { buildingIds, roomIds, roomTypes, typeAt, frontDoor } from './buildings.js';
import { edgeKey } from './state.js';
import { m } from './scale.js';

export const N = 6;

export const CLUTTER_TYPES = new Set(['market']);

const passable = (t) => !t || t === 'door' || t === 'lockedDoor' || t === 'boardedDoor' || (t && t.startsWith('oneWayDoor'));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const edgeOf = (x, y, dx, dy) => (dx ? edgeKey('v', dx > 0 ? x + 1 : x, y) : edgeKey('h', x, dy > 0 ? y + 1 : y));
function hashRnd(seed) {
  let s = (seed * 2654435761) % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// The aisle signs' categories, in order.
const AISLES = ['CEREAL · BREAKFAST', 'CANNED GOODS', 'PASTA · RICE', 'BAKING', 'SNACKS · CHIPS', 'BEVERAGES', 'HOUSEHOLD', 'PET · PAPER', 'CANDY', 'SOUPS'];
const COOLERS = ['DAIRY', 'FROZEN', 'MEAT', 'DELI'];

// The whole board's clutter, cached on the grid until it changes (state.js forgetDerived).
export function clutterOf(grid) {
  if (grid._clutter) return grid._clutter;
  const W = grid.cols * N, H = grid.rows * N;
  const L = {
    W, H,
    occ: new Int32Array(W * H),     // 0 free, -1 not cluttered floor, k > 0: piece k - 1
    keep: new Uint8Array(W * H),    // kept clear: door aprons, cell middles, the aisle side of shelves
    cells: new Set(),               // cluttered cells
    items: [],                      // pieces: { kind, subs: [g], x, z (board space centre), rot, scale, cell }
    signs: [],                      // hanging signs: { text, sub, x, z, rot, width, cell, colour }
    spots: new Map(),               // cell -> standing spots [[lx, lz] x 4] and the middle
  };
  L.occ.fill(-1);
  const groups = new Map();
  const rooms = roomIds(grid), ids = buildingIds(grid), wings = roomTypes(grid);
  grid.cells.forEach((c, i) => {
    if (c.area !== 'indoor' || !CLUTTER_TYPES.has(typeAt(grid, i))) return;
    const key = wings.has(rooms[i]) ? `r${rooms[i]}` : `b${ids[i]}`;
    (groups.get(key) ?? groups.set(key, []).get(key)).push(i);
  });
  for (const [, cells] of groups) {
    for (const i of cells) {
      L.cells.add(i);
      const { x, y } = grid.coords(i);
      for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) L.occ[(y * N + j) * W + x * N + k] = 0;
    }
  }
  for (const [, cells] of groups) dressMarket(grid, L, cells);
  for (const i of L.cells) L.spots.set(i, standingSpots(grid, L, i));
  return (grid._clutter = L);
}
export const isCluttered = (grid, i) => clutterOf(grid).cells.has(i);

// --- placing ---------------------------------------------------------------------------------------------------------

function dressMarket(grid, L, cells) {
  const { W } = L;
  const inGroup = new Set(cells);
  const rnd = hashRnd(cells[0] + 7);
  // The entrance: aisles run away from it (v grows into the store), u runs across.
  const door = frontDoor(grid, cells);
  let out = door?.out;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const i of cells) { const { x, y } = grid.coords(i); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (!out) out = (x1 - x0) >= (y1 - y0) ? [-1, 0] : [0, -1];
  const along = out[0] ? 'x' : 'y';
  // Sub index -> (u, v) and back. v = 0 at the front wall's row of subs.
  const frontCellLine = along === 'x' ? (out[0] < 0 ? x0 : x1) : (out[1] < 0 ? y0 : y1);
  const toUV = (gx, gy) => (along === 'y'
    ? { u: gx, v: out[1] < 0 ? gy - frontCellLine * N : (frontCellLine + 1) * N - 1 - gy }
    : { u: gy, v: out[0] < 0 ? gx - frontCellLine * N : (frontCellLine + 1) * N - 1 - gx });
  const fromUV = (u, v) => (along === 'y'
    ? [u, out[1] < 0 ? v + frontCellLine * N : (frontCellLine + 1) * N - 1 - v]
    : [out[0] < 0 ? v + frontCellLine * N : (frontCellLine + 1) * N - 1 - v, u]);
  const gAt = (u, v) => { const [gx, gy] = fromUV(u, v); return gx < 0 || gy < 0 || gx >= L.W || gy >= L.H ? -1 : gy * W + gx; };
  // Turn that faces a piece's front (+z) into the store along -v (towards the front) etc.: [dx, dy] in board space.
  const vDir = along === 'y' ? [0, -out[1]] : [-out[0], 0];          // +v on the board
  const uDir = along === 'y' ? [1, 0] : [0, 1];                       // +u on the board
  const rotFacing = ([dx, dy]) => Math.atan2(dx, dy);                 // local +z onto board (dx, dy)

  const cellOfSub = (g) => grid.index(Math.floor((g % W) / N), Math.floor(g / W / N));
  const free = (g) => g >= 0 && L.occ[g] === 0;
  const walk = (i) => grid.cells[i].walkable;

  // Door aprons (both sides of every passable edge of a cluttered cell, two subs deep, the middle two subs wide;
  // the front door's three deep) and walkable cells' middles stay clear.
  for (const i of cells) {
    const { x, y } = grid.coords(i);
    for (const [dx, dy] of DIRS) {
      const t = grid.edgeAt(edgeOf(x, y, dx, dy));
      if (!t || !passable(t)) continue;
      const deep = door && door.cell === i && door.out[0] === dx && door.out[1] === dy ? 3 : 2;
      for (let d = 0; d < deep; d++) for (const w of [2, 3]) {
        const lx = dx ? (dx > 0 ? N - 1 - d : d) : w, ly = dy ? (dy > 0 ? N - 1 - d : d) : w;
        L.keep[(y * N + ly) * W + x * N + lx] = 1;
      }
    }
    if (walk(i)) for (const a of [2, 3]) for (const b of [2, 3]) L.keep[(y * N + a) * W + x * N + b] = 1;
  }

  // Would these subs (a piece) and its access subs fit, keeping every walkable cell walkable?
  const crossEdge = (ga, gb) => {
    const ca = cellOfSub(ga), cb = cellOfSub(gb);
    if (ca === cb) return null;
    const a = grid.coords(ca), b = grid.coords(cb);
    return grid.edgeAt(edgeOf(a.x, a.y, b.x - a.x, b.y - a.y));
  };
  function fits(subs, access, { blockedOnly = false } = {}) {
    for (const g of subs) {
      if (!free(g) || L.keep[g]) return false;
      if (blockedOnly && walk(cellOfSub(g))) return false;
    }
    // A piece never straddles a wall.
    for (const a of subs) for (const b of subs) {
      if (a < b && (Math.abs(a - b) === 1 || Math.abs(a - b) === W) && crossEdge(a, b)) return false;
    }
    for (const g of access) if (!free(g) || subs.includes(g)) return false;
    const touched = new Set(subs.map(cellOfSub).filter(walk));
    if (!touched.size) return true;
    for (const g of subs) L.occ[g] = -2;
    let ok = true;
    for (const i of touched) if (!cellWalkable(grid, L, i)) { ok = false; break; }
    for (const g of subs) L.occ[g] = 0;
    return ok;
  }
  function place(kind, subs, access, { rot = 0, scale = 1, at = null, blockedOnly = false } = {}) {
    if (subs.some((g) => g < 0) || access.some((g) => g < 0)) return false;
    if (!fits(subs, access, { blockedOnly })) return false;
    const id = L.items.length;
    for (const g of subs) L.occ[g] = id + 1;
    for (const g of access) L.keep[g] = 1;
    let sx = 0, sz = 0;
    for (const g of subs) { sx += (g % W + 0.5) / N; sz += (Math.floor(g / W) + 0.5) / N; }
    const pos = at ?? [sx / subs.length, sz / subs.length];
    L.items.push({ kind, subs, x: pos[0], z: pos[1], rot, scale, cell: cellOfSub(subs[0]) });
    return true;
  }
  const sideOf = (i, [dx, dy]) => {
    // Is the side (dx, dy) of cell i closed: a wall or window, or the edge of the store?
    const { x, y } = grid.coords(i);
    const t = grid.edgeAt(edgeOf(x, y, dx, dy));
    if (t) return !passable(t);
    const n = grid.inBounds(x + dx, y + dy) ? grid.index(x + dx, y + dy) : -1;
    return n < 0 || !inGroup.has(n);
  };
  // The subs of cell i along its side (dx, dy), depth d in from it, in order across.
  const strip = (i, [dx, dy], d) => {
    const { x, y } = grid.coords(i);
    const out = [];
    for (let w = 0; w < N; w++) {
      const lx = dx ? (dx > 0 ? N - 1 - d : d) : w, ly = dy ? (dy > 0 ? N - 1 - d : d) : w;
      out.push((y * N + ly) * W + x * N + lx);
    }
    return out;
  };
  const neg = ([a, b]) => [-a, -b];
  const cornerV = (i) => { const { x, y } = grid.coords(i); return [toUV(x * N, y * N).v, toUV(x * N + N - 1, y * N + N - 1).v]; };
  const frontRow = (i) => Math.min(...cornerV(i)) < N;
  const wallPos = (g, [dx, dy], inset) => {
    // A wall piece's centre: its sub's middle, pushed back to the wall (inset: half the piece's depth, cells).
    const cx = (g % W + 0.5) / N, cz = (Math.floor(g / W) + 0.5) / N;
    const back = 0.5 / N - inset - 0.004;
    return [cx + dx * back, cz + dy * back];
  };

  // Back wall (the far side, +v): refrigerated cases, their glass towards the store. Side walls: wall shelving.
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  let coolerRun = 0;
  for (const i of cells) {
    for (const side of [vDir, uDir, neg(uDir)]) {
      if (!sideOf(i, side)) continue;
      const isBack = same(side, vDir);
      if (!isBack && frontRow(i)) continue;              // the front row has the tills and the produce
      const depth = isBack ? m(0.85) : m(0.55);
      const row = strip(i, side, 0), inner = strip(i, side, 1);
      let placed = 0;
      row.forEach((g, w) => {
        const kind = isBack ? `mkCooler${'AB'[(g * 7) % 2]}` : `mkWallShelf${'ABC'[(g * 7) % 3]}`;
        if (place(kind, [g], [inner[w]], { rot: rotFacing(neg(side)), at: wallPos(g, side, depth / 2) })) placed++;
      });
      if (isBack && placed >= 3 && coolerRun < COOLERS.length && !(i % 2)) {
        const p = subPos(L, inner[2], 0.5 * Math.abs(side[1]) || 0, 0.5 * Math.abs(side[0]) || 0);
        L.signs.push({ text: COOLERS[coolerRun++ % COOLERS.length], x: p.x, z: p.z, rot: rotFacing(neg(side)), width: 2.0, height: 2.45, colour: '#2a5a8a', cell: i });
      }
    }
  }

  // The front row: tills on one side of the entrance, produce on the other. Lanes run along v, on every third u.
  const uvOf = (g) => toUV(g % W, Math.floor(g / W));
  const cellU = (i) => { const { x, y } = grid.coords(i); return Math.min(uvOf(y * N * W + x * N).u, uvOf((y * N + N - 1) * W + x * N + N - 1).u); };
  const cellV0 = (i) => { const { x, y } = grid.coords(i); return Math.min(uvOf(y * N * W + x * N).v, uvOf((y * N + N - 1) * W + x * N + N - 1).v); };
  const doorU = door ? uvOf(strip(door.cell, door.out, 0)[2]).u + 0.5 : -1;
  const tillsLeft = rnd() < 0.5;
  let lane = 1, produceSigned = false, bakerySigned = false;
  for (const i of cells.filter(frontRow)) {
    const v0 = cellV0(i);
    for (let w = 0; w < N; w++) {
      const u = cellU(i) + w;
      if (((u % 3) + 3) % 3 !== 1) continue;
      const tillSide = doorU < 0 ? w < N / 2 : (u < doorU) === tillsLeft;
      // Up to four lanes, nearest the door; further along that side, the bakery racks.
      const tills = tillSide && lane <= 4 && (doorU < 0 || Math.abs(u - doorU) < 3 * N);
      if (tillSide && !tills) {
        place('mkBakery', [gAt(u, v0 + 2), gAt(u, v0 + 3)], [gAt(u - 1, v0 + 2)], { rot: rotFacing(uDir) });
        if (!bakerySigned) { bakerySigned = true; const p = subPos(L, gAt(u, v0 + 2), 0, 0.5); L.signs.push({ text: 'BAKERY', x: p.x, z: p.z, rot: rotFacing(neg(vDir)), width: 1.8, height: 2.5, colour: '#8a4a1e', cell: i }); }
      } else if (tills) {
        const subs = [gAt(u, v0 + 2), gAt(u, v0 + 3)];
        const access = [gAt(u - 1, v0 + 2), gAt(u + 1, v0 + 2)];
        if (place('mkCheckout', subs, access, { rot: rotFacing(uDir) })) {
          const p = subPos(L, subs[0], 0, 0);
          L.signs.push({ text: String(lane++), x: p.x, z: p.z, lamp: true, rot: rotFacing(neg(vDir)), width: 0.45, height: 2.25, colour: '#b8222a', cell: i });
        }
      } else {
        const table = [gAt(u, v0 + 1), gAt(u, v0 + 2)];
        if (place('mkProduceTable', table, [], { rot: rotFacing(uDir) }) && !produceSigned) {
          produceSigned = true;
          const p = subPos(L, table[1], 0, 0);
          L.signs.push({ text: 'PRODUCE', x: p.x, z: p.z, rot: rotFacing(neg(vDir)), width: 2.0, height: 2.5, colour: '#3a6a2a', cell: i });
        }
        const kinds = ['mkBarrelApples', 'mkBarrelMelons', 'mkBarrelOranges'];
        place(kinds[Math.floor(rnd() * 3)], [gAt(u, v0 + 4)], [], { rot: rnd() * 6 });
        if (rnd() < 0.6) place(kinds[Math.floor(rnd() * 3)], [gAt(u + 1, v0 + 4)], [], { rot: rnd() * 6 });
      }
    }
  }
  // A cart corral beside the front door, against the front wall.
  if (door) {
    const g0 = strip(door.cell, door.out, 0);
    for (const w of [1, 4, 0, 5]) {
      const pair = w < 3 ? [g0[w - 1 < 0 ? 0 : w - 1], g0[w]] : [g0[w], g0[Math.min(N - 1, w + 1)]];
      if (pair[0] === pair[1]) continue;
      if (place('mkCartCorral', pair, [], { rot: rotFacing(vDir) })) break;
    }
  }

  // Gondola runs: double-sided, four subs long, on every third u, across each cell's v boundary, end caps at
  // both ends; an aisle sign hangs over each aisle near its front end.
  const vMax = Math.max(...cells.flatMap(cornerV));
  const uAll = cells.flatMap((i) => { const { x, y } = grid.coords(i); return [toUV(x * N, y * N).u, toUV(x * N + N - 1, y * N + N - 1).u]; });
  const u0 = Math.min(...uAll), u1 = Math.max(...uAll);
  const aisleSigned = new Set();
  let aisleNo = 1;
  for (let u = u0; u <= u1; u++) {
    if (((u % 3) + 3) % 3 !== 1) continue;
    for (let vs = N; vs <= vMax; vs += N) {
      // A run is the subs v = vs .. vs + 3 that fit; shorter where something is in the way.
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          run.forEach((g, n) => {
            const end = n === 0 ? -1 : n === run.length - 1 ? 1 : 0;
            L.items[L.occ[g] - 1].kind = end ? 'mkGondolaEnd' : `mkGondola${'ABC'[(g * 5 + u) % 3]}`;
            if (end) L.items[L.occ[g] - 1].rot = rotFacing(end < 0 ? neg(vDir) : vDir);
          });
        } else for (const g of run) { const it = L.items[L.occ[g] - 1]; it.kind = 'mkDisplay'; }
        run = [];
      };
      for (let v = vs; v < vs + 4; v++) {
        const g = gAt(u, v);
        if (g < 0 || L.occ[g] !== 0) { flush(); continue; }
        const c = cellOfSub(g);
        if (frontRow(c)) { flush(); continue; }
        const access = [gAt(u - 1, v), gAt(u + 1, v)].filter((a) => a >= 0 && L.occ[a] !== -1);
        if (access.length < 2) { flush(); continue; }
        if (place('mkGondolaA', [g], access, { rot: rotFacing(uDir) })) run.push(g); else flush();
      }
      flush();
    }
  }
  // Aisle signs: over the aisle between two gondola lines, at the first cross aisle in from the front.
  for (let u = u0; u <= u1; u++) {
    if (((u % 3) + 3) % 3 !== 2) continue;
    for (let v = N; v <= vMax; v++) {
      const a = gAt(u, v), b = gAt(u + 1, v);
      if (a < 0 || b < 0 || L.occ[a] !== 0 || L.occ[b] !== 0) continue;
      const lg = gAt(u - 1, v), rg = gAt(u + 2, v);
      const gond = (g) => g >= 0 && L.occ[g] > 0 && /^mkGondola/.test(L.items[L.occ[g] - 1].kind);
      if (!gond(lg) && !gond(rg)) continue;
      if (aisleSigned.has(u)) break;
      aisleSigned.add(u);
      const pa = subPos(L, a, 0, 0), pb = subPos(L, b, 0, 0);
      L.signs.push({ text: String(aisleNo), sub: AISLES[(aisleNo - 1) % AISLES.length], x: (pa.x + pb.x) / 2, z: (pa.z + pb.z) / 2, rot: rotFacing(neg(vDir)), width: 1.6, height: 2.55, colour: '#1e4a7a', cell: cellOfSub(a) });
      aisleNo++;
      break;
    }
  }

  // Loose: a stray cart or a spill now and then on walkable floor.
  for (const i of cells) {
    if (!walk(i)) continue;
    const r = rnd();
    if (r > 0.55) continue;
    const { x, y } = grid.coords(i);
    const tries = 6;
    for (let n = 0; n < tries; n++) {
      const g = (y * N + Math.floor(rnd() * N)) * W + x * N + Math.floor(rnd() * N);
      const kind = r < 0.25 ? (rnd() < 0.15 ? 'mkCartTipped' : 'mkCart') : r < 0.4 ? 'mkSpill' : 'mkBoxes';
      if (place(kind, [g], [], { rot: rnd() * Math.PI * 2 })) break;
    }
  }

  // Blocked cells: packed solid with stock and wreckage.
  for (const i of cells) {
    if (walk(i)) continue;
    const { x, y } = grid.coords(i);
    // Maybe a toppled gondola lying across two subs first.
    if (rnd() < 0.5) {
      const k = Math.floor(rnd() * (N - 1)), j = Math.floor(rnd() * N);
      const a = (y * N + j) * W + x * N + k;
      place('mkGondolaFallen', [a, a + 1], [], { rot: Math.PI / 2 + (rnd() - 0.5) * 0.3, blockedOnly: true });
    }
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const g = (y * N + j) * W + x * N + k;
      if (L.occ[g] !== 0) continue;
      const r = rnd();
      const kind = r < 0.35 ? 'mkPallet' : r < 0.65 ? 'mkBoxStack' : r < 0.8 ? 'mkCartPile' : r < 0.92 ? 'mkBoxes' : 'mkSpill';
      L.keep[g] = 0;
      place(kind, [g], [], { rot: Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.4, blockedOnly: true });
    }
  }
}
// The board-space centre of sub g, nudged (du, dv in subs along x and y).
function subPos(L, g, dx, dy) {
  return { x: (g % L.W + 0.5 + dx) / N, z: (Math.floor(g / L.W) + 0.5 + dy) / N };
}
// Is walkable cell i still walkable: its free subs in one piece, its middle free, a free crossing to each joined
// walkable neighbour? (L.occ: 0 free; anything else taken.)
function cellWalkable(grid, L, i) {
  const { W, occ } = L;
  const { x, y } = grid.coords(i);
  const at = (k, j) => (y * N + j) * W + x * N + k;
  const freeAt = (k, j) => occ[at(k, j)] === 0;
  let first = -1, count = 0;
  for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) if (freeAt(k, j)) { count++; if (first < 0) first = j * N + k; }
  if (count < 4) return false;
  const seen = new Uint8Array(N * N);
  const stack = [first];
  seen[first] = 1;
  let reached = 1;
  while (stack.length) {
    const s = stack.pop(), k = s % N, j = Math.floor(s / N);
    for (const [dx, dy] of DIRS) {
      const nk = k + dx, nj = j + dy;
      if (nk < 0 || nj < 0 || nk >= N || nj >= N) continue;
      const t = nj * N + nk;
      if (seen[t] || !freeAt(nk, nj)) continue;
      seen[t] = 1; reached++; stack.push(t);
    }
  }
  if (reached !== count) return false;
  // A crossing to every walkable neighbour joined by open floor (doors keep their aprons).
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (!grid.inBounds(nx, ny)) continue;
    const n = grid.index(nx, ny);
    if (!grid.cells[n].walkable) continue;
    const t = grid.edgeAt(edgeOf(x, y, dx, dy));
    if (t) continue;
    let ok = false;
    for (let w = 0; w < N && !ok; w++) {
      const k = dx ? (dx > 0 ? N - 1 : 0) : w, j = dy ? (dy > 0 ? N - 1 : 0) : w;
      const nk = dx ? (dx > 0 ? 0 : N - 1) : w, nj = dy ? (dy > 0 ? 0 : N - 1) : w;
      const og = (ny * N + nj) * W + nx * N + nk;
      ok = freeAt(k, j) && (occ[og] === 0 || occ[og] === -1);
    }
    if (!ok) return false;
  }
  return true;
}

// Where the four investigators stand in cluttered cell i (each the free sub nearest their usual quarter, no two
// on one sub), and the middle (for monsters).
const SLOTS = [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]];
function standingSpots(grid, L, i) {
  const { x, y } = grid.coords(i);
  const freeSubs = [];
  for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    if (L.occ[(y * N + j) * L.W + x * N + k] === 0) freeSubs.push([(k + 0.5) / N - 0.5, (j + 0.5) / N - 0.5]);
  }
  const taken = new Set();
  const slots = SLOTS.map(([sx, sz]) => {
    let best = -1, bd = Infinity;
    freeSubs.forEach(([fx, fz], n) => {
      const d = (fx - sx) ** 2 + (fz - sz) ** 2 + (taken.has(n) ? 10 : 0);
      if (d < bd) { bd = d; best = n; }
    });
    if (best < 0) return [sx, sz];
    taken.add(best);
    return freeSubs[best];
  });
  return { slots, middle: [0, 0] };
}

// --- paths -----------------------------------------------------------------------------------------------------------

// A walking route from board-space point a (in cell `from`) to b (in cell `to`) round the clutter, as board-space
// points [[x, z], ...] from a to b; null when neither cell is cluttered (walk straight) or no route is found.
// Orthogonal and diagonal steps; through a door the route passes the door's middle.
export function clutterPath(grid, from, to, a, b) {
  const L = clutterOf(grid);
  if (!L.cells.has(from) && !L.cells.has(to)) return null;
  const A = grid.coords(from), B = grid.coords(to);
  const dx = B.x - A.x, dy = B.y - A.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    const t = grid.edgeAt(edgeOf(A.x, A.y, dx, dy));
    if (t) {
      // Through the doorway: to the middle of the edge, then on.
      const mid = [A.x + 0.5 + dx * 0.5, A.y + 0.5 + dy * 0.5];
      const inA = [mid[0] - dx * 0.5 / N, mid[1] - dy * 0.5 / N], inB = [mid[0] + dx * 0.5 / N, mid[1] + dy * 0.5 / N];
      const p = route(grid, L, [from], a, inA), q = route(grid, L, [to], inB, b);
      if (!p || !q) return null;
      return [...p, mid, ...q];
    }
    return route(grid, L, [from, to], a, b);
  }
  // Diagonal: through either corner cell that's open on both sides.
  const region = [from, to];
  for (const [cx, cy] of [[B.x, A.y], [A.x, B.y]]) {
    if (!grid.inBounds(cx, cy)) continue;
    const c = grid.index(cx, cy);
    if (!grid.cells[c].walkable) continue;
    if (grid.edgeAt(edgeOf(A.x, A.y, cx - A.x, cy - A.y)) || grid.edgeAt(edgeOf(cx, cy, B.x - cx, B.y - cy))) continue;
    region.push(c);
  }
  return route(grid, L, region, a, b);
}

// A* over the subs of the region's cells (8-way, no corner cutting, no crossing an edge between cells), then the
// corners pulled tight. Points in board space.
function route(grid, L, region, a, b) {
  const { W, occ } = L;
  const inRegion = new Set(region);
  const cellOf = (g) => grid.index(Math.floor((g % W) / N), Math.floor(g / W / N));
  const open = (g) => {
    if (g < 0 || g >= occ.length) return false;
    if (!inRegion.has(cellOf(g))) return false;
    return occ[g] <= 0;   // free, or floor that isn't cluttered
  };
  const subAt = ([px, pz]) => Math.min(L.H - 1, Math.max(0, Math.floor(pz * N))) * W + Math.min(W - 1, Math.max(0, Math.floor(px * N)));
  const blockedBetween = (g, h) => {
    const cg = cellOf(g), ch = cellOf(h);
    if (cg === ch) return false;
    const p = grid.coords(cg), q = grid.coords(ch);
    const ddx = q.x - p.x, ddy = q.y - p.y;
    if (Math.abs(ddx) + Math.abs(ddy) !== 1) return true;
    return !!grid.edgeAt(edgeOf(p.x, p.y, ddx, ddy));
  };
  const s = nearestOpen(subAt(a)), t = nearestOpen(subAt(b));
  function nearestOpen(g) {
    if (open(g)) return g;
    let best = -1, bd = Infinity;
    const gx = g % W, gy = Math.floor(g / W);
    for (let r = 1; r <= 3 && best < 0; r++) {
      for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
        const h = (gy + j) * W + gx + k;
        if (gx + k < 0 || gx + k >= W || !open(h)) continue;
        const d = j * j + k * k;
        if (d < bd) { bd = d; best = h; }
      }
    }
    return best;
  }
  if (s < 0 || t < 0) return null;
  const gScore = new Map([[s, 0]]), prev = new Map();
  const hx = (g) => Math.hypot((g % W) - (t % W), Math.floor(g / W) - Math.floor(t / W));
  const heap = [[hx(s), s]];
  const closed = new Set();
  while (heap.length) {
    let bi = 0;
    for (let n = 1; n < heap.length; n++) if (heap[n][0] < heap[bi][0]) bi = n;
    const [, g] = heap.splice(bi, 1)[0];
    if (g === t) break;
    if (closed.has(g)) continue;
    closed.add(g);
    const gx = g % W, gy = Math.floor(g / W);
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      if (!j && !k) continue;
      if (gx + k < 0 || gx + k >= W || gy + j < 0 || gy + j >= L.H) continue;
      const h = g + j * W + k;
      if (!open(h) || blockedBetween(g, h)) continue;
      if (j && k) {
        const o1 = g + k, o2 = g + j * W;
        if (!open(o1) || !open(o2) || blockedBetween(g, o1) || blockedBetween(g, o2) || blockedBetween(o1, h) || blockedBetween(o2, h)) continue;
      }
      const cost = gScore.get(g) + (j && k ? Math.SQRT2 : 1);
      if (cost < (gScore.get(h) ?? Infinity)) {
        gScore.set(h, cost); prev.set(h, g);
        heap.push([cost + hx(h), h]);
      }
    }
  }
  if (s !== t && !prev.has(t)) return null;
  const subs = [t];
  while (subs[subs.length - 1] !== s) subs.push(prev.get(subs[subs.length - 1]));
  subs.reverse();
  const centre = (g) => [(g % W + 0.5) / N, (Math.floor(g / W) + 0.5) / N];
  const pts = [a, ...subs.slice(1, -1).map(centre), b];
  // Pull tight: drop a corner when the straight line past it stays on open subs, with a pawn's width to spare
  // (the lines a third of a sub either side must stay open too).
  const line = (p, q) => {
    const steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * N * 24) + 1;
    let last = subAt(p);
    if (!open(last)) return false;
    for (let n = 1; n <= steps; n++) {
      const f = n / steps;
      const g = subAt([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      if (g === last) continue;
      if (!open(g) || blockedBetween(last, g)) return false;
      last = g;
    }
    return true;
  };
  const R = 0.33 / N;
  const clear = (p, q) => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 1e-9) return true;
    const nx = (-(q[1] - p[1]) / len) * R, nz = ((q[0] - p[0]) / len) * R;
    return line(p, q) && line([p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz]) && line([p[0] - nx, p[1] - nz], [q[0] - nx, q[1] - nz]);
  };
  const out = [pts[0]];
  let k = 0;
  while (k < pts.length - 1) {
    let far = k + 1;
    for (let n = pts.length - 1; n > k + 1; n--) if (clear(pts[k], pts[n])) { far = n; break; }
    out.push(pts[far]);
    k = far;
  }
  return out;
}

// Where investigator k stands in cluttered cell i (cell-local), or null; the middle for monsters is [0, 0].
export function clutterSpot(grid, i, k) {
  const sp = clutterOf(grid).spots.get(i);
  return sp ? sp.slots[k % 4] : null;
}
