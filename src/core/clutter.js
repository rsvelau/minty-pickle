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
import { buildingIds, roomIds, roomTypes, typeAt, frontDoor, unitRooms } from './buildings.js';
import { DRESS } from './clutterTypes.js';
import { edgeKey } from './state.js';
import { m } from './scale.js';

export const N = 6;

// Every building type is cluttered (designer, 2026-12-13: "Let's do all other building types now"). The Market is
// planned across its whole building (one store, its aisles running on through inner doorways); every other type
// room by room (a hotel's lobby, halls and guest rooms each get their own furniture). Layouts: core/clutterTypes.js.
export const CLUTTER_TYPES = new Set(Object.keys(DRESS));
const BY_BUILDING = new Set(['market']);

const passable = (t) => !t || t === 'door' || t === 'lockedDoor' || t === 'boardedDoor' || (t && t.startsWith('oneWayDoor'));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const edgeOf = (x, y, dx, dy) => (dx ? edgeKey('v', dx > 0 ? x + 1 : x, y) : edgeKey('h', x, dy > 0 ? y + 1 : y));
function hashRnd(seed) {
  let s = (seed * 2654435761) % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// The whole board's clutter, cached on the grid until it changes (state.js forgetDerived).
export function clutterOf(grid) {
  if (grid._clutter) return grid._clutter;
  const W = grid.cols * N, H = grid.rows * N;
  const L = {
    W, H,
    occ: new Int32Array(W * H),     // 0 free, -1 not cluttered floor, k > 0: piece k - 1
    keep: new Uint8Array(W * H),    // kept clear: door aprons, cell middles, the side pieces are used from
    cells: new Set(),               // cluttered cells
    items: [],                      // pieces: { kind, subs: [g], x, z (board space centre), rot, scale, cell, y }
    signs: [],                      // hanging signs: { text, sub, x, z, rot, width, height, cell, colour, lamp }
    spots: new Map(),               // cell -> standing spots [[lx, lz] x 4] and the middle
  };
  L.occ.fill(-1);
  const groups = new Map();
  const rooms = roomIds(grid), ids = buildingIds(grid), wings = roomTypes(grid);
  grid.cells.forEach((c, i) => {
    const type = c.area === 'indoor' ? typeAt(grid, i) : null;
    if (!CLUTTER_TYPES.has(type)) return;
    const key = `${type}:${BY_BUILDING.has(type) && !wings.has(rooms[i]) ? `b${ids[i]}` : `r${rooms[i]}`}`;
    if (!groups.has(key)) groups.set(key, { type, cells: [] });
    groups.get(key).cells.push(i);
  });
  for (const [, { cells }] of groups) {
    for (const i of cells) {
      L.cells.add(i);
      const { x, y } = grid.coords(i);
      for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) L.occ[(y * N + j) * W + x * N + k] = 0;
    }
  }
  const units = unitRooms(grid);
  for (const [, { type, cells }] of groups) {
    const P = planner(grid, L, cells, type, units);
    DRESS[type](P);
    P.fillBlocked(P.blockedPool ?? FILL);
  }
  for (const i of L.cells) L.spots.set(i, standingSpots(grid, L, i));
  return (grid._clutter = L);
}
export const isCluttered = (grid, i) => clutterOf(grid).cells.has(i);

// What a blocked cell is packed with when its type says nothing else: [kind, weight].
const FILL = [['ixCrateStack', 3], ['boxes', 3], ['ixRubble', 2], ['ixFurniturePile', 2]];

// --- the planner -----------------------------------------------------------------------------------------------------
// A group of cells (a store, a room) seen from its entrance: u runs across, v from the entrance wall (v = 0) into the
// room. Faces are board directions: P.F.front points back towards the entrance, P.F.back away from it, P.F.left and
// P.F.right across. A piece faces the way its front (+z, as modelled) points.

// The way into a group: its door to outside (core/buildings.js frontDoor), else any door or opening to the rest
// of the building. { cell, out: [dx, dy] } or null.
function entrance(grid, cells) {
  const d = frontDoor(grid, cells);
  if (d) return d;
  const inGroup = new Set(cells);
  let best = null;
  for (const i of cells) {
    const { x, y } = grid.coords(i);
    for (const [dx, dy] of DIRS) {
      const t = grid.edgeAt(edgeOf(x, y, dx, dy));
      if (!grid.inBounds(x + dx, y + dy) || inGroup.has(grid.index(x + dx, y + dy))) continue;
      if (!passable(t) || grid.cells[grid.index(x + dx, y + dy)].area !== 'indoor') continue;
      const score = t ? 2 : 1;           // a doorway over open floor
      if (!best || score > best.score) best = { cell: i, out: [dx, dy], score, open: !t };
    }
  }
  return best;
}

function planner(grid, L, cells, type, units) {
  const { W } = L;
  const inGroup = new Set(cells);
  const rnd = hashRnd(cells[0] * 31 + type.length * 7 + 7);
  const door = entrance(grid, cells);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const i of cells) { const { x, y } = grid.coords(i); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const out = door?.out ?? ((x1 - x0) >= (y1 - y0) ? [-1, 0] : [0, -1]);
  const along = out[0] ? 'x' : 'y';
  const frontLine = along === 'x' ? (out[0] < 0 ? x0 : x1) : (out[1] < 0 ? y0 : y1);
  const toUVxy = (gx, gy) => (along === 'y'
    ? { u: gx, v: out[1] < 0 ? gy - frontLine * N : (frontLine + 1) * N - 1 - gy }
    : { u: gy, v: out[0] < 0 ? gx - frontLine * N : (frontLine + 1) * N - 1 - gx });
  const fromUV = (u, v) => (along === 'y'
    ? [u, out[1] < 0 ? v + frontLine * N : (frontLine + 1) * N - 1 - v]
    : [out[0] < 0 ? v + frontLine * N : (frontLine + 1) * N - 1 - v, u]);
  // A sub of this group, or -1 (off the board, or in another room: a group never reaches into its neighbours).
  const gAt = (u, v) => {
    const [gx, gy] = fromUV(u, v);
    if (gx < 0 || gy < 0 || gx >= L.W || gy >= L.H) return -1;
    return inGroup.has(grid.index(Math.floor(gx / N), Math.floor(gy / N))) ? gy * W + gx : -1;
  };
  const uvOf = (g) => toUVxy(g % W, Math.floor(g / W));
  const vDir = along === 'y' ? [0, -out[1]] : [-out[0], 0];          // +v on the board
  const uDir = along === 'y' ? [1, 0] : [0, 1];                       // +u on the board
  const neg = ([a, b]) => [-a, -b];
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  const F = { back: vDir, front: neg(vDir), right: uDir, left: neg(uDir) };
  const rotFacing = ([dx, dy]) => Math.atan2(dx, dy);                 // local +z onto board (dx, dy)
  const cellOfSub = (g) => grid.index(Math.floor((g % W) / N), Math.floor(g / W / N));
  const free = (g) => g >= 0 && L.occ[g] === 0;
  const walk = (i) => grid.cells[i].walkable;
  const corners = (i) => { const { x, y } = grid.coords(i); return [uvOf(y * N * W + x * N), uvOf((y * N + N - 1) * W + x * N + N - 1)]; };
  const cellU = (i) => Math.min(...corners(i).map((c) => c.u));
  const cellV0 = (i) => Math.min(...corners(i).map((c) => c.v));
  let u0 = Infinity, u1 = -Infinity, vMax = 0;
  for (const i of cells) { u0 = Math.min(u0, cellU(i)); u1 = Math.max(u1, cellU(i) + N - 1); vMax = Math.max(vMax, cellV0(i) + N - 1); }
  const doorU = door ? uvOf(stripOf(door.cell, door.out, 0)[2]).u + 0.5 : (u0 + u1 + 1) / 2;
  const unit = units.has(roomIds(grid)[cells[0]]);
  const lobby = !!frontDoor(grid, cells);
  const spanU = (u1 - u0 + 1) / N, spanV = (vMax + 1) / N;
  const hall = Math.min(spanU, spanV) <= 1 && cells.length >= 3;

  // Door aprons (both sides of every passable edge of a cell, two subs deep, the middle two subs wide; the
  // entrance three deep) and walkable cells' middles stay clear.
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

  const crossEdge = (ga, gb) => {
    const ca = cellOfSub(ga), cb = cellOfSub(gb);
    if (ca === cb) return null;
    const a = grid.coords(ca), b = grid.coords(cb);
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return 'apart';
    return grid.edgeAt(edgeOf(a.x, a.y, b.x - a.x, b.y - a.y));
  };
  // Would these subs (a piece) and its access subs fit, keeping every walkable cell walkable?
  function fits(subs, access, { blockedOnly = false, ignoreKeep = false } = {}) {
    for (const g of subs) {
      if (!free(g) || (L.keep[g] && !ignoreKeep)) return false;
      if (blockedOnly && walk(cellOfSub(g))) return false;
    }
    for (const a of subs) for (const b of subs) {   // never straddling a wall
      if (a < b && (b - a === 1 || b - a === W) && crossEdge(a, b)) return false;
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
  // The journal, so a group of pieces can be taken back if one of them doesn't fit.
  let journal = null;
  function place(kind, subs, access = [], { rot = 0, scale = 1, at = null, y = 0, blockedOnly = false, ignoreKeep = false } = {}) {
    if (!subs.length || subs.some((g) => g < 0) || access.some((g) => g < 0)) return false;
    if (!fits(subs, access, { blockedOnly, ignoreKeep })) return false;
    const id = L.items.length;
    for (const g of subs) L.occ[g] = id + 1;
    const kept = access.filter((g) => !L.keep[g]);
    for (const g of kept) L.keep[g] = 1;
    let sx = 0, sz = 0;
    for (const g of subs) { sx += (g % W + 0.5) / N; sz += (Math.floor(g / W) + 0.5) / N; }
    const pos = at ?? [sx / subs.length, sz / subs.length];
    L.items.push({ kind, subs, x: pos[0], z: pos[1], rot, scale, y, cell: cellOfSub(subs[0]) });
    journal?.push({ id, kept });
    return true;
  }
  function undo(entries) {
    for (const { id, kept } of entries.reverse()) {
      const it = L.items[id];
      for (const g of it.subs) L.occ[g] = 0;
      for (const g of kept) L.keep[g] = 0;
      it.kind = null;   // dropped: the renderer skips it
    }
  }
  // All of fn's pieces, or none.
  function group(fn) {
    const outer = journal;
    journal = [];
    const ok = fn() !== false;
    const mine = journal;
    journal = outer;
    if (!ok) { undo(mine); return false; }
    outer?.push(...mine);
    return true;
  }

  // A piece by its footprint: corner (u, v), w subs across its front, d subs deep (front to back), facing `face`.
  // opts: depth (metres; the piece stands back against the far side of its footprint), access ('front', 'sides',
  // 'around' or none: subs kept free for using it), yaw (a model built along another axis), scale, lift.
  function piece(kind, u, v, w, d, face, opts = {}) {
    const faceIsV = same(face, F.back) || same(face, F.front);
    const uExt = faceIsV ? w : d, vExt = faceIsV ? d : w;
    const subs = [];
    for (let a = 0; a < uExt; a++) for (let b = 0; b < vExt; b++) subs.push(gAt(u + a, v + b));
    const access = [];
    const ring = (du, dv) => { for (let a = 0; a < uExt; a++) for (let b = 0; b < vExt; b++) access.push(gAt(u + a + du, v + b + dv)); };
    const fu = same(face, F.right) ? 1 : same(face, F.left) ? -1 : 0, fv = same(face, F.back) ? 1 : same(face, F.front) ? -1 : 0;
    const acc = new Set();
    const addRing = (du, dv) => { const before = access.length; ring(du, dv); for (const g of access.splice(before)) if (!subs.includes(g)) acc.add(g); };
    if (opts.access === 'front' || opts.access === 'sides' || opts.access === 'around') addRing(fu, fv);
    if (opts.access === 'sides' || opts.access === 'around') { if (fu) { addRing(0, 1); addRing(0, -1); } else { addRing(1, 0); addRing(-1, 0); } }
    if (opts.access === 'around') addRing(-fu, -fv);
    let at = null;
    if (subs.every((g) => g >= 0)) {
      let sx = 0, sz = 0;
      for (const g of subs) { sx += (g % W + 0.5) / N; sz += (Math.floor(g / W) + 0.5) / N; }
      at = [sx / subs.length, sz / subs.length];
      if (opts.depth !== undefined) {
        const back = d / N / 2 - m(opts.depth) / 2 - 0.004;
        at = [at[0] - face[0] * back, at[1] - face[1] * back];
      }
    }
    return place(kind, subs, [...acc].filter((g) => g >= 0 && L.occ[g] !== -1), { rot: rotFacing(face) + (opts.yaw ?? 0), scale: opts.scale ?? 1, at, y: opts.lift ?? 0, blockedOnly: opts.blockedOnly, ignoreKeep: opts.ignoreKeep });
  }
  // Is side (dx, dy) of cell i closed ('wall', 'window'), or open (false)?
  const sideOf = (i, [dx, dy]) => {
    const { x, y } = grid.coords(i);
    const t = grid.edgeAt(edgeOf(x, y, dx, dy));
    if (t) return passable(t) ? false : /window/i.test(t) ? 'window' : 'wall';
    const n = grid.inBounds(x + dx, y + dy) ? grid.index(x + dx, y + dy) : -1;
    return n < 0 || !inGroup.has(n) ? 'wall' : false;
  };
  function stripOf(i, [dx, dy], d) {
    const { x, y } = grid.coords(i);
    const s = [];
    for (let w = 0; w < N; w++) {
      const lx = dx ? (dx > 0 ? N - 1 - d : d) : w, ly = dy ? (dy > 0 ? N - 1 - d : d) : w;
      s.push((y * N + ly) * W + x * N + lx);
    }
    return s;
  }
  // Pieces along the closed sides of the cells. pick(ctx) -> null (leave a gap) or { kind, len (subs along the
  // wall), deep (subs out from it), depth (metres), access (default 'front'), yaw, scale }. ctx: { i, side
  // ('back'...), dir, wall ('wall' | 'window'), w (sub along the strip), n (pieces placed on this side so far),
  // front (cell in the entrance row) }.
  function alongWalls(pick, { sides = ['back', 'left', 'right', 'front'] } = {}) {
    for (const i of cells) {
      for (const side of sides) {
        const dir = F[side];
        const wall = sideOf(i, dir);
        if (!wall) continue;
        let n = 0;
        for (let w = 0; w < N;) {
          const p = pick({ i, side, dir, wall, w, n, front: cellV0(i) < N });
          if (!p) { w++; continue; }
          const len = p.len ?? 1, deep = p.deep ?? 1;
          if (w + len > N) { w++; continue; }
          const subs = [];
          for (let d = 0; d < deep; d++) { const s = stripOf(i, dir, d); for (let k = w; k < w + len; k++) subs.push(s[k]); }
          const inner = stripOf(i, dir, deep);
          const acc = (p.access ?? 'front') === 'front' ? inner.slice(w, w + len) : [];
          let sx = 0, sz = 0;
          for (const g of subs) { sx += (g % W + 0.5) / N; sz += (Math.floor(g / W) + 0.5) / N; }
          let at = [sx / subs.length, sz / subs.length];
          const back = deep / N / 2 - m(p.depth ?? 0.6) / 2 - 0.006;
          at = [at[0] + dir[0] * back, at[1] + dir[1] * back];
          if (place(p.kind, subs, acc, { rot: rotFacing(neg(dir)) + (p.yaw ?? 0), scale: p.scale ?? 1, at, y: p.lift ?? 0 })) { n++; w += len; } else w++;
        }
      }
    }
  }
  // Loose things on walkable floor: in each walkable cell with chance `chance`, one of pool (kinds) somewhere free.
  function loose(pool, chance = 0.5, { tries = 6, perCell = 1 } = {}) {
    for (const i of cells) {
      if (!walk(i)) continue;
      const { x, y } = grid.coords(i);
      for (let k = 0; k < perCell; k++) {
        if (rnd() > chance) continue;
        const kind = pool[Math.floor(rnd() * pool.length)];
        for (let n = 0; n < tries; n++) {
          const g = (y * N + Math.floor(rnd() * N)) * W + x * N + Math.floor(rnd() * N);
          if (place(kind, [g], [], { rot: rnd() * Math.PI * 2 })) break;
        }
      }
    }
  }
  // Blocked cells: packed solid. pool: [[kind, weight], ...] of one-sub pieces; big: [[kind, w, d], ...] tried first.
  function fillBlocked(pool, big = P.blockedBig ?? []) {
    const total = pool.reduce((s, [, wt]) => s + wt, 0);
    const pick = () => { let r = rnd() * total; for (const [k, wt] of pool) if ((r -= wt) < 0) return k; return pool[0][0]; };
    for (const i of cells) {
      if (walk(i)) continue;
      const { x, y } = grid.coords(i);
      for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) L.keep[(y * N + j) * W + x * N + k] = 0;
      for (const [kind, w, d] of big) {
        if (rnd() < 0.5) continue;
        const k = Math.floor(rnd() * (N - w + 1)), j = Math.floor(rnd() * (N - d + 1));
        const subs = [];
        for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) subs.push((y * N + j + b) * W + x * N + k + a);
        place(kind, subs, [], { rot: (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.3, blockedOnly: true });
      }
      for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
        const g = (y * N + j) * W + x * N + k;
        if (L.occ[g] !== 0) continue;
        place(pick(), [g], [], { rot: Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.4, blockedOnly: true });
      }
    }
  }
  // Decor: drawn, but no obstacle (rugs, runners, things hung from the ceiling or on a wall). Board space.
  function decor(kind, x, z, face = F.front, { scale = 1, y = 0, yaw = 0 } = {}) {
    const cell = grid.index(Math.min(grid.cols - 1, Math.floor(x)), Math.min(grid.rows - 1, Math.floor(z)));
    if (!inGroup.has(cell)) return false;
    L.items.push({ kind, subs: [], x, z, rot: rotFacing(face) + yaw, scale, y, cell });
    return true;
  }
  // The board-space point at (u, v) in subs, fractions allowed: (u + 0.5, v + 0.5) is the middle of sub (u, v).
  const uvPoint = (u, v) => {
    const fu = Math.floor(u), fv = Math.floor(v);
    const g = gAt(fu, fv);
    if (g < 0) return null;
    const cx = (g % W + 0.5) / N, cz = (Math.floor(g / W) + 0.5) / N;
    const du = (u - fu - 0.5) / N, dv = (v - fv - 0.5) / N;
    return [cx + uDir[0] * du + vDir[0] * dv, cz + uDir[1] * du + vDir[1] * dv];
  };
  // A hanging sign at (u, v) (sub units, fractions allowed), facing `face`.
  function sign(text, u, v, { face = F.front, sub = null, width = 1.8, height = 2.5, colour = '#2a3a4a', lamp = false } = {}) {
    const p = uvPoint(u, v);
    if (!p) return false;
    const cell = grid.index(Math.floor(p[0]), Math.floor(p[1]));
    if (!inGroup.has(cell)) return false;
    L.signs.push({ text, sub, x: p[0], z: p[1], rot: rotFacing(face), width, height, colour, lamp, cell });
    return true;
  }
  const P = {
    grid, L, N, type, cells, rnd, walk, door, F, neg, same, rotFacing, gAt, uvOf, cellU, cellV0, cellOfSub, free,
    u0, u1, vMax, doorU, unit, lobby, hall, spanU, spanV, sideOf, strip: stripOf, place, piece, group, alongWalls,
    loose, fillBlocked, decor, sign, uvPoint, m,
    // Is (u, v) in this group's floor?
    inside: (u, v) => { const g = gAt(u, v); return g >= 0 && L.occ[g] !== -1; },
    frontRow: (i) => cellV0(i) < N,
    blockedPool: null, blockedBig: null,
  };
  return P;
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
