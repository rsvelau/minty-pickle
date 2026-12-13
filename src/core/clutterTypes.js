// How each building type is dressed (core/clutter.js plans it; render/props.js, marketProps.js and interiorProps.js
// draw the pieces). Designer, 2026-12-13: the Market first ("aisles, signs, fruit bins, etc arranged in contextual,
// realistic-looking configurations"), then every other type.
//
// Each layout gets a planner P for one group of cells (the Market: its whole building; every other type: one room),
// seen from its entrance: u across, v from the entrance wall (v = 0) into the room, in subs (N = 6 a cell, 7/6 m
// each). P.piece(kind, u, v, w, d, face, opts) puts a piece w subs across its front and d deep at corner (u, v),
// facing F.front / F.back / F.left / F.right; P.alongWalls(pick) lines the walls; P.group(fn) places all or none;
// P.loose scatters; P.decor draws without blocking (rugs, runners, chandeliers); P.sign hangs a sign;
// P.blockedPool / P.blockedBig say what blocked cells are packed with. Every placement is checked: walkable cells
// stay walkable (core/clutter.js), so a layout can simply try things and let the misfits drop.
// Room kinds: P.lobby (a door to outside), P.unit (a hotel room or flat: core/buildings.js unitRooms), P.hall (a
// corridor one cell wide), else a plain room.

const mod = (a, n) => ((a % n) + n) % n;
const pickOf = (rnd, list) => list[Math.floor(rnd() * list.length)];
// The u of the room's middle (left of the two middle subs).
const midU = (P) => Math.round((P.u0 + P.u1 + 1) / 2) - 1;

// --- shared pieces of layout -----------------------------------------------------------------------------------------

// Double-sided shelf runs (gondolas, library stacks, outdoor-store shelving): one sub thick on every third u, up to
// four subs long, across each cell's v boundary, from vFrom in; a cross aisle through each cell's middle. kinds:
// { mid: (g, u) => kind, end, single }.
function shelfRuns(P, { mid, end, single, vFrom = P.N, skip = () => false }) {
  const { L, N, F } = P;
  for (let u = P.u0; u <= P.u1; u++) {
    if (mod(u, 3) !== 1) continue;
    for (let vs = vFrom; vs <= P.vMax; vs += N) {
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          run.forEach((g, n) => {
            const it = L.items[L.occ[g] - 1];
            const e = n === 0 ? -1 : n === run.length - 1 ? 1 : 0;
            it.kind = e ? end : mid(g, u);
            if (e) it.rot = P.rotFacing(e < 0 ? F.front : F.back);
          });
        } else for (const g of run) L.items[L.occ[g] - 1].kind = single;
        run = [];
      };
      for (let v = vs; v < vs + 4; v++) {
        const g = P.gAt(u, v);
        if (g < 0 || L.occ[g] !== 0 || skip(P.cellOfSub(g), v)) { flush(); continue; }
        const access = [P.gAt(u - 1, v), P.gAt(u + 1, v)].filter((a) => a >= 0 && L.occ[a] !== -1);
        if (access.length < 2) { flush(); continue; }
        if (P.place(single, [g], access, { rot: P.rotFacing(F.right) })) run.push(g); else flush();
      }
      flush();
    }
  }
}
// A sign over each aisle between shelf runs (kinds matching `isRun`), at its front end: number and name.
function aisleSigns(P, names, { colour = '#1e4a7a', isRun, numbered = true, vFrom = P.N }) {
  const { L } = P;
  let n = 1;
  for (let u = P.u0; u <= P.u1; u++) {
    if (mod(u, 3) !== 2) continue;
    for (let v = vFrom; v <= P.vMax; v++) {
      const a = P.gAt(u, v), b = P.gAt(u + 1, v);
      if (a < 0 || b < 0 || L.occ[a] !== 0 || L.occ[b] !== 0) continue;
      const run = (g) => g >= 0 && L.occ[g] > 0 && isRun(L.items[L.occ[g] - 1].kind);
      if (!run(P.gAt(u - 1, v)) && !run(P.gAt(u + 2, v))) continue;
      const name = names[(n - 1) % names.length];
      P.sign(numbered ? String(n) : name, u + 1, v + 0.5, { sub: numbered ? name : null, width: 1.6, height: 2.55, colour });
      n++;
      break;
    }
  }
}
// Checkout lanes in the entrance row, on every third u, up to `max`, nearest the door on one side of it.
function checkouts(P, { max = 4, side = P.rnd() < 0.5 ? -1 : 1, kind = 'mkCheckout' } = {}) {
  const { F } = P;
  let lane = 1;
  for (const i of P.cells.filter(P.frontRow)) {
    const v0 = P.cellV0(i);
    for (let w = 0; w < P.N; w++) {
      const u = P.cellU(i) + w;
      if (mod(u, 3) !== 1 || lane > max || Math.sign(u - P.doorU) !== side || Math.abs(u - P.doorU) > 3 * P.N) continue;
      const subs = [P.gAt(u, v0 + 2), P.gAt(u, v0 + 3)];
      if (P.place(kind, subs, [P.gAt(u - 1, v0 + 2), P.gAt(u + 1, v0 + 2)], { rot: P.rotFacing(F.right) })) {
        P.sign(String(lane++), u + 0.5, v0 + 2.5, { lamp: true, width: 0.45, height: 2.25, colour: '#b8222a' });
      }
    }
  }
  return side;
}
// A sofa facing a coffee table, an armchair either side: four subs across, two deep, the sofa's back towards +v
// (corner u, v). With a rug under it.
function sittingArea(P, u, v, { sofa = 'sofa', chair = 'armchair', table = 'ixCoffeeTable', rug = 'ixRug' } = {}) {
  const { F } = P;
  return P.group(() => {
    if (!P.piece(sofa, u + 1, v + 1, 2, 1, F.front, { depth: 0.9 })) return false;
    if (!P.piece(table, u + 1, v, 2, 1, F.front, { depth: 0.6 })) return false;
    P.piece(chair, u, v, 1, 1, F.right);
    P.piece(chair, u + 3, v, 1, 1, F.left);
    const p = P.uvPoint(u + 2, v + 1);
    if (p) P.decor(rug, p[0], p[1], F.front);
    return true;
  });
}
// A table with chairs round it (one piece; its footprint w x d).
const tableSets = (P, kind, w, d, { vFrom = 1, gap = 1, face = P.F.front } = {}) => {
  for (let v = vFrom; v + d - 1 <= P.vMax - 1; v += d + gap) {
    for (let u = P.u0 + 1; u + w - 1 <= P.u1 - 1; u += w + gap) P.piece(kind, u, v, w, d, face);
  }
};
// A corridor: things against its walls now and then, a runner down it.
// Pieces two subs long against a wall.
const LONG = { gurney: 2, screen: 2, bookshelf: 2, sofa: 2, chairRow: 2 };
const wallPiece = (kind, depth = 0.5) => ({ kind, len: LONG[kind] ?? 1, depth });
function hallway(P, { wall, runner = 'ixRunner', every = 3 }) {
  P.alongWalls((c) => (mod(c.w + c.i, every) === 0 ? wallPiece(pickOf(P.rnd, wall)) : null), { sides: ['left', 'right', 'back'] });
  if (runner) for (const i of P.cells) { const p = P.uvPoint(P.cellU(i) + 3, P.cellV0(i) + 3); if (p) P.decor(runner, p[0], p[1], P.spanU > P.spanV ? P.F.right : P.F.back); }
}
// Pieces in each free corner of the room (a plant, a lamp, a coat stand).
function corners(P, kinds, chance = 0.7) {
  for (const [u, v] of [[P.u0, 0], [P.u1, 0], [P.u0, P.vMax], [P.u1, P.vMax]]) if (P.rnd() < chance) P.piece(pickOf(P.rnd, kinds), u, v, 1, 1, P.F.front);
}
// Rows of seats facing `face` (pews, funeral chairs, waiting chairs): w subs long, every other row, a middle aisle
// on the door's line kept clear, from v = vFrom to vTo.
function seatRows(P, { kind, short, vFrom, vTo, face = P.F.back, depth = 0.9 }) {
  const a0 = Math.round(P.doorU) - 1, a1 = a0 + 1;
  const inAisle = (u) => u >= a0 && u <= a1;
  for (let v = vFrom; v <= vTo; v += 2) {
    for (let u = P.u0 + 1; u <= P.u1 - 1;) {
      if (inAisle(u)) { u++; continue; }
      if (u + 1 <= P.u1 - 1 && !inAisle(u + 1) && P.piece(kind, u, v, 2, 1, face, { depth })) { u += 2; continue; }
      if (short) P.piece(short, u, v, 1, 1, face, { depth });
      u++;
    }
  }
}

// --- the Market -------------------------------------------------------------------------------------------------------
// From its front door: tills on one side of the entrance, produce tables and fruit barrels on the other, bakery
// racks past the tills, a cart corral by the door; refrigerated cases along the back wall, wall shelving down the
// sides; gondola runs with end caps between, numbered aisle signs hanging over them; the odd stray cart or spill.
const AISLES = ['CEREAL · BREAKFAST', 'CANNED GOODS', 'PASTA · RICE', 'BAKING', 'SNACKS · CHIPS', 'BEVERAGES', 'HOUSEHOLD', 'PET · PAPER', 'CANDY', 'SOUPS'];
const COOLERS = ['DAIRY', 'FROZEN', 'MEAT', 'DELI'];
function market(P) {
  const { F, rnd, N } = P;
  P.alongWalls((c) => {
    if (c.side === 'back') return { kind: `mkCooler${'AB'[(c.i + c.w) % 2]}`, depth: 0.85 };
    if (c.front) return null;
    return { kind: `mkWallShelf${'ABC'[(c.i * 7 + c.w) % 3]}`, depth: 0.55 };
  }, { sides: ['back', 'left', 'right'] });
  let coolers = 0;
  for (const i of P.cells) {
    if (coolers >= COOLERS.length || i % 2 || !P.sideOf(i, F.back)) continue;
    P.sign(COOLERS[coolers++], P.cellU(i) + 3, P.cellV0(i) + N - 1.5, { width: 2.0, height: 2.45, colour: '#2a5a8a' });
  }
  const tillSide = checkouts(P, { max: 4 });
  let produceSigned = false, bakerySigned = false;
  for (const i of P.cells.filter(P.frontRow)) {
    const v0 = P.cellV0(i);
    for (let w = 0; w < N; w++) {
      const u = P.cellU(i) + w;
      if (mod(u, 3) !== 1) continue;
      if (Math.sign(u - P.doorU) === tillSide) {
        // Past the tills: bakery racks.
        if (P.place('mkBakery', [P.gAt(u, v0 + 2), P.gAt(u, v0 + 3)], [P.gAt(u - 1, v0 + 2)], { rot: P.rotFacing(F.right) }) && !bakerySigned) {
          bakerySigned = P.sign('BAKERY', u + 0.5, v0 + 3, { width: 1.8, colour: '#8a4a1e' });
        }
        continue;
      }
      if (P.place('mkProduceTable', [P.gAt(u, v0 + 1), P.gAt(u, v0 + 2)], [], { rot: P.rotFacing(F.right) }) && !produceSigned) {
        produceSigned = P.sign('PRODUCE', u + 0.5, v0 + 2.5, { width: 2.0, colour: '#3a6a2a' });
      }
      const kinds = ['mkBarrelApples', 'mkBarrelMelons', 'mkBarrelOranges'];
      P.place(pickOf(rnd, kinds), [P.gAt(u, v0 + 4)], [], { rot: rnd() * 6 });
      if (rnd() < 0.6) P.place(pickOf(rnd, kinds), [P.gAt(u + 1, v0 + 4)], [], { rot: rnd() * 6 });
    }
  }
  if (P.door) {
    const g0 = P.strip(P.door.cell, P.door.out, 0);
    for (const [a, b] of [[0, 1], [4, 5]]) if (P.place('mkCartCorral', [g0[a], g0[b]], [], { rot: P.rotFacing(F.back) })) break;
  }
  shelfRuns(P, { mid: (g, u) => `mkGondola${'ABC'[(g * 5 + u) % 3]}`, end: 'mkGondolaEnd', single: 'mkDisplay', skip: (c) => P.frontRow(c) });
  aisleSigns(P, AISLES, { isRun: (k) => /^mkGondola/.test(k) });
  P.loose(['mkCart', 'mkCart', 'mkCartTipped', 'mkSpill', 'mkBoxes'], 0.5);
  P.blockedPool = [['mkPallet', 3], ['mkBoxStack', 3], ['mkCartPile', 1.5], ['mkBoxes', 1.2], ['mkSpill', 0.8]];
  P.blockedBig = [['mkGondolaFallen', 2, 1]];
}

// --- Pharmacy ----------------------------------------------------------------------------------------------------------
// A small drugstore: the pharmacy counter at the back under its sign, shelves of medicine behind it and down the
// walls, a drinks cooler, aisles of gondolas (pain relief, cold & flu...), a till or two by the door, a spinner rack
// and a blood pressure machine, waiting chairs by the counter.
const PHARMA = ['PAIN RELIEF', 'COLD & FLU', 'VITAMINS', 'FIRST AID', 'BABY CARE', 'BEAUTY', 'DIGESTIVE', 'ALLERGY'];
function pharmacy(P) {
  const { F, rnd } = P;
  const um = midU(P);
  if (P.piece('pharmCounter', um, P.vMax - 2, 2, 1, F.front, { depth: 0.66, access: 'front' })) P.sign('✚ PHARMACY', um + 1, P.vMax - 2.5, { width: 2.4, colour: '#1e6a3a' });
  let cooler = false;
  P.alongWalls((c) => {
    if (c.front && c.side !== 'back') return c.side === 'front' ? null : (c.w % 3 === 1 ? { kind: 'phSpinner', depth: 0.6 } : null);
    if (!cooler && c.side === 'right' && c.w >= 3) { cooler = true; return { kind: 'mkCoolerA', depth: 0.85 }; }
    return { kind: `phWallShelf${'AB'[(c.i + c.w) % 2]}`, depth: 0.5 };
  }, { sides: ['back', 'left', 'right'] });
  checkouts(P, { max: 2 });
  shelfRuns(P, { mid: (g) => `phGondola${'AB'[g % 2]}`, end: 'phGondolaEnd', single: 'phSpinner', skip: (c, v) => P.frontRow(c) || v >= P.vMax - 3 });
  aisleSigns(P, PHARMA, { isRun: (k) => /^phGondola/.test(k), numbered: false, colour: '#1e6a5a' });
  P.piece('chairRow', um - 3, P.vMax - 3, 2, 1, F.right, { depth: 0.5 });
  P.piece('phBPMachine', P.u0, 1, 1, 1, F.right);
  P.loose(['mkBoxes', 'papers', 'bottles'], 0.35);
  P.blockedPool = [['mkBoxStack', 3], ['mkPallet', 1], ['boxes', 2], ['ixRubble', 1]];
  void rnd;
}

// --- Church ------------------------------------------------------------------------------------------------------------
// A nave from the door to the altar: a red runner up the middle aisle between rows of pews facing the altar; the
// altar on the back wall with candle stands either side, the pulpit and the lectern before it; statues and votive
// candle racks along the walls; the font and a table of hymnals by the door.
function church(P) {
  const { F } = P;
  const a = Math.round(P.doorU) - 1;            // the middle aisle: subs a and a + 1
  const vA = P.vMax - 1;
  P.group(() => P.piece('chAltar', a, vA, 2, 1, F.front, { depth: 1.0 }));
  P.piece('chCandleStand', a - 1, vA, 1, 1, F.front);
  P.piece('chCandleStand', a + 2, vA, 1, 1, F.front);
  P.piece('chPulpit', a - 3, vA - 1, 1, 1, F.front) || P.piece('chPulpit', a - 2, vA - 1, 1, 1, F.front);
  P.piece('chLectern', a + 4, vA - 1, 1, 1, F.front) || P.piece('chLectern', a + 3, vA - 1, 1, 1, F.front);
  P.alongWalls((c) => {
    if (c.side === 'back') return mod(c.w, 3) === 0 ? { kind: 'chStatue', depth: 0.7 } : null;
    if (c.wall === 'window') return null;
    return mod(c.w + c.i, 3) === 1 ? { kind: pickOf(P.rnd, ['chCandleRack', 'chStatue', 'chCandleRack']), depth: 0.55 } : null;
  }, { sides: ['back', 'left', 'right'] });
  seatRows(P, { kind: 'chPew', short: 'chPewShort', vFrom: 2, vTo: vA - 3 });
  P.piece('chFont', a - 2, 1, 1, 1, F.back);
  P.piece('chHymnals', a + 3, 0, 1, 1, F.back, { depth: 0.5 });
  for (let v = 0; v <= vA; v++) { const p = P.uvPoint(a + 1, v + 0.5); if (p) P.decor('chRunner', p[0], p[1], F.back); }
  P.blockedPool = [['chPewPile', 3], ['ixRubble', 3], ['chStatueFallen', 1], ['ixCrateStack', 1]];
}

// --- Hotel -------------------------------------------------------------------------------------------------------------
// Guest rooms: a double bed against the far wall between two nightstands, a dresser with a TV, an armchair and a
// floor lamp, a luggage rack by the door, a rug at the foot of the bed. The lobby: the front desk facing the door, a
// sitting area, potted palms, a luggage cart, a grandfather clock. Corridors: console tables and plants, a runner.
// Other rooms: a breakfast room of tables.
// Big rooms: each walkable cell still fairly bare (at least `min` of its 36 subs free) gets one of `list`, a little
// scene placed round the cell's middle (never on it): fn(P, u, v) with (u, v) the cell's corner sub. Cells in the
// front row are left to the entrance unless `front`.
function vignettes(P, list, { min = 24, chance = 0.9, front = false } = {}) {
  const order = [...P.cells];
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(P.rnd() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  for (const i of order) {
    if (!P.walk(i) || (!front && P.frontRow(i)) || P.rnd() > chance) continue;
    const u = P.cellU(i), v = P.cellV0(i);
    let free = 0;
    for (let a = 0; a < P.N; a++) for (let b = 0; b < P.N; b++) if (P.free(P.gAt(u + a, v + b))) free++;
    if (free >= min) pickOf(P.rnd, list)(P, u, v);
  }
}
// Vignettes. Corners of a cell's 6 x 6: (u, v) .. (u + 5, v + 5); its middle 2 x 2 at + 2..3 stays clear.
const V = {
  // A sofa, coffee table and chairs, along the cell's far or near side.
  sitting: (o = {}) => (P, u, v) => sittingArea(P, u + 1, v + 4, o) || sittingArea(P, u + 1, v, o),
  // A kitchen corner: the kitchenette and fridge, a little table with two chairs.
  kitchen: (P, u, v) => {
    const { F } = P;
    P.piece('kitchenette', u + 1, v + 5, 2, 1, F.front, { depth: 0.62 }) && P.piece('apFridge', u + 3, v + 5, 1, 1, F.front, { depth: 0.7 });
    P.group(() => P.piece('apTable', u + 4, v + 1, 1, 1, F.front) && P.piece('chair', u + 5, v + 1, 1, 1, F.left) && (P.piece('chair', u + 4, v, 1, 1, F.back) || true));
  },
  // A bed with its nightstand and a dresser.
  bedroom: (bed = 'apBed') => (P, u, v) => {
    const { F } = P;
    P.group(() => P.piece(bed, u + 5, v + 4, 1, 2, F.front, { depth: 2.0 }) && (P.piece('nightstand', u + 4, v + 5, 1, 1, F.front, { depth: 0.4 }) || true));
    P.piece('dresser', u, v + 5, 1, 1, F.front, { scale: 0.9 });
    P.piece('ixClothes', u + 1, v + 1, 1, 1, F.front);
  },
  // Stored things: boxes, a bike, bins, a crate stack.
  storage: (P, u, v) => {
    const { F, rnd } = P;
    for (const [a, b] of [[0, 0], [5, 0], [0, 5], [5, 5], [1, 5], [4, 0]]) if (rnd() < 0.7) P.piece(pickOf(rnd, ['boxes', 'apBike', 'apTrash', 'ixCrateStack', 'boxes']), u + a, v + b, 1, 1, F.front);
  },
  // A desk and chair with a lamp, and an armchair.
  desk: (P, u, v) => {
    const { F } = P;
    P.piece('ixDesk', u + 4, v + 5, 1, 1, F.front, { access: 'front' });
    P.group(() => P.piece('armchair', u, v + 1, 1, 1, F.right) && (P.piece('floorLamp', u, v, 1, 1, F.right) || true));
  },
  // Pieces in the four corners of the cell.
  corners: (kinds) => (P, u, v) => { for (const [a, b] of [[0, 0], [5, 0], [0, 5], [5, 5]]) if (P.rnd() < 0.8) P.piece(pickOf(P.rnd, kinds), u + a, v + b, 1, 1, P.F.front); },
  // Table sets (2 x 2) in up to two quarters of the cell.
  tables: (kind) => (P, u, v) => {
    let n = 0;
    for (const [a, b] of [[0, 0], [4, 4], [4, 0], [0, 4]]) if (n < 2 && P.piece(kind, u + a, v + b, 2, 2, P.F.front)) n++;
  },
  // A florist's work table with buckets, or a flower stand with potted plants.
  flowerTable: (P, u, v) => {
    const { F } = P;
    P.piece('flWorkTable', u + 1, v + 4, 2, 1, F.front, { access: 'sides' });
    P.piece('flBuckets', u + 4, v + 5, 1, 1, F.front); P.piece('flBuckets', u + 5, v + 4, 1, 1, F.front);
    P.piece('flPotted', u, v, 1, 1, F.front);
  },
  flowerStand: (P, u, v) => {
    const { F } = P;
    P.piece('flowerStand', u + 1, v, 2, 1, F.back, { depth: 0.8 }) && P.piece('flowerStand', u + 3, v + 5, 2, 1, F.front, { depth: 0.8 });
    P.piece('flPotted', u + 5, v, 1, 1, F.front); P.piece('flBuckets', u, v + 5, 1, 1, F.front);
  },
  // Hospital bays: two beds head to the cell's far side, a drip stand and a monitor each, curtains between.
  bays: (P, u, v) => {
    const { F } = P;
    for (const [a, side] of [[0, 1], [5, -1]]) {
      P.group(() => {
        if (!P.piece('hsBed', u + a, v + 4, 1, 2, F.front, { depth: 2.0 })) return false;
        const bed = P.L.items[P.L.items.length - 1];
        P.piece(P.rnd() < 0.5 ? 'ivStand' : 'monitorCart', u + a + side, v + 5, 1, 1, F.front);
        P.decor('hsCurtain', bed.x, bed.z, F.front);
        return true;
      });
    }
    P.piece('hsCabinet', u + 2, v, 1, 1, F.back);
  },
  // A mansion's rooms: sheeted chairs and a little table; armour and candelabra; a piano; the long table.
  sheeted: (P, u, v) => {
    const { F } = P;
    P.piece('sheeted', u + 1, v + 1, 1, 1, F.right); P.piece('sheeted', u + 4, v + 1, 1, 1, F.left);
    P.piece('sheetedSofa', u + 1, v + 5, 2, 1, F.front, { depth: 0.9 }) || P.piece('sheeted', u + 1, v + 5, 1, 1, F.front);
    P.piece('candelabra', u + 5, v + 5, 1, 1, F.front);
  },
  piano: (P, u, v) => { P.piece('grandPiano', u + 4, v, 2, 3, P.F.front); P.piece('sheeted', u, v + 5, 1, 1, P.F.front); },
  // Outdoor store: freestanding racks of jackets back to back, mannequins dressed for the trail, a barrel of poles.
  gear: (P, u, v) => {
    const { F } = P;
    P.piece('gearRack', u, v + 4, 2, 1, F.front, { depth: 0.45 }) && P.piece('gearRack', u, v + 5, 2, 1, F.back, { depth: 0.45 });
    P.piece('odMannequin', u + 5, v + 1, 1, 1, F.left); P.piece('odMannequin', u + 5, v + 4, 1, 1, F.left);
    P.piece('odBarrel', u, v, 1, 1, F.front); P.piece('odRodRack', u + 4, v, 1, 1, F.back);
  },
  // Outdoor store: a pitched tent, a canoe on its stand, barrels of poles.
  campsite: (P, u, v) => {
    const { F } = P;
    P.piece('tent', u, v + 4, 2, 2, F.front) || P.piece('tent', u + 4, v, 2, 2, F.front) || P.piece('tent', u, v, 2, 2, F.front);
    P.piece('odBarrel', u + 5, v + 5, 1, 1, F.front); P.piece('odMannequin', u + 5, v, 1, 1, F.front);
    P.piece('lantern', u + 4, v + 5, 1, 1, F.front);
  },
};

function guestRoom(P, { bed = 'htBed', single = false } = {}) {
  const { F } = P;
  const um = midU(P);
  const bedU = single ? P.u1 - 1 : um;
  const placed = single
    ? P.group(() => P.piece('apBed', bedU, P.vMax - 1, 1, 2, F.front, { depth: 2.0 }) && (P.piece('nightstand', bedU - 1, P.vMax, 1, 1, F.front, { depth: 0.4 }) || true))
    : P.group(() => {
      if (!P.piece(bed, bedU, P.vMax - 1, 2, 2, F.front, { depth: 2.1 })) return false;
      P.piece('nightstand', bedU - 1, P.vMax, 1, 1, F.front, { depth: 0.4 });
      P.piece('nightstand', bedU + 2, P.vMax, 1, 1, F.front, { depth: 0.4 });
      return true;
    });
  if (placed && !single) { const p = P.uvPoint(bedU + 1, P.vMax - 2); if (p) P.decor('ixRug', p[0], p[1], F.front, { scale: 0.8 }); }
  let dresser = false;
  P.alongWalls((c) => {
    if (c.side === 'front' || dresser || c.w > 3) return null;
    dresser = true;
    return { kind: 'htDresserTV', len: 2, depth: 0.55 };
  }, { sides: ['left', 'right'] });
  P.group(() => P.piece('armchair', P.u0, 1, 1, 1, F.right) && (P.piece('floorLamp', P.u0, 0, 1, 1, F.back) || true));
  P.piece('htLuggageRack', P.u1, 0, 1, 1, F.left);
}
function hotel(P) {
  const { F } = P;
  if (P.unit) { guestRoom(P); vignettes(P, [V.desk, V.sitting()], { front: true }); P.loose(['suitcase', 'ixClothes', 'papers'], 0.5); }
  else if (P.hall) hallway(P, { wall: ['ixConsole', 'plant', 'chair', 'portrait'] });
  else if (P.lobby) {
    const um = midU(P);
    if (P.piece('frontDesk', um, P.vMax - 1, 2, 1, F.front, { depth: 0.9, access: 'front', scale: 0.93 })) P.sign('RECEPTION', um + 1, P.vMax - 2, { width: 1.8, colour: '#5a1e24' });
    sittingArea(P, P.u0 + 1, 2) || sittingArea(P, P.u1 - 4, 2);
    P.piece('htLuggageCart', um + 3, P.vMax - 2, 1, 1, F.front);
    corners(P, ['plant', 'plant', 'clock']);
    P.alongWalls((c) => (c.side !== 'front' && mod(c.w + c.i, 4) === 1 ? { kind: pickOf(P.rnd, ['plant', 'ixConsole', 'armchair']), depth: 0.6 } : null));
    vignettes(P, [V.sitting(), V.corners(['plant', 'armchair', 'ixConsole'])]);
    P.loose(['suitcase', 'papers'], 0.3);
  } else {
    tableSets(P, 'ixDiningSet', 2, 2);
    P.alongWalls((c) => (c.side === 'back' && c.w === 1 ? { kind: 'msSideboard', len: 2, depth: 0.5 } : null));
    corners(P, ['plant']);
  }
  P.blockedPool = [['ixFurniturePile', 3], ['ixRubble', 1], ['suitcase', 1], ['ixCrateStack', 1]];
}

// --- Apartments --------------------------------------------------------------------------------------------------------
// Flats: a bed in a corner with a nightstand, a kitchenette and a fridge along a wall, a little table with two
// chairs, a sofa facing a TV, a bookcase, moving boxes. The lobby: a bank of mailboxes by the door, the stairs in a
// back corner, bikes and bins; corridors: bikes, bins, a chair.
function apartments(P) {
  const { F, rnd } = P;
  if (P.unit) {
    guestRoom(P, { single: true });
    let kitchen = false, shelf = false;
    P.alongWalls((c) => {
      if (c.side === 'front' || c.front && c.side !== 'back') return null;
      if (!kitchen && c.w <= 3) { kitchen = true; return { kind: 'kitchenette', len: 2, depth: 0.62 }; }
      if (kitchen && !shelf && c.w <= 3) { shelf = true; return { kind: 'bookshelf', len: 2, depth: 0.4 }; }
      return null;
    }, { sides: ['left', 'right', 'back'] });
    P.alongWalls((c) => (c.w === 0 && c.side === 'left' ? { kind: 'apFridge', depth: 0.7 } : null), { sides: ['left'] });
    P.group(() => P.piece('apTable', P.u0 + 2, 1, 1, 1, F.front) && P.piece('chair', P.u0 + 1, 1, 1, 1, F.right) && P.piece('chair', P.u0 + 3, 1, 1, 1, F.left));
    vignettes(P, [V.sitting(), V.kitchen, V.bedroom(), V.desk], { front: true });
    P.loose(['boxes', 'ixClothes', 'papers', 'bottles'], 0.6);
  } else if (P.hall) hallway(P, { wall: ['apBike', 'apTrash', 'chair', 'boxes'], runner: null });
  else {
    let boxes = false;
    P.alongWalls((c) => {
      if (!boxes && c.side === 'front' && c.w <= 3) { boxes = true; return { kind: 'mailboxes', len: 2, depth: 0.35, access: 'front' }; }
      if (c.side === 'left' || c.side === 'right') return mod(c.w + c.i, 3) === 0 ? { kind: pickOf(rnd, ['apBike', 'apTrash', 'plant']), depth: 0.6 } : null;
      return null;
    });
    P.piece('apStairs', P.u1 - 1, P.vMax - 2, 2, 3, F.front, { depth: 3.4 }) || P.piece('apStairs', P.u0, P.vMax - 2, 2, 3, F.front, { depth: 3.4 });
    // A lobby bigger than a lobby: the rest is a flat of its own (an open-plan loft over the shop floor).
    vignettes(P, [V.storage, V.sitting(), V.kitchen, V.bedroom()]);
    P.loose(['boxes', 'papers'], 0.3);
  }
  P.blockedPool = [['ixFurniturePile', 3], ['boxes', 2], ['ixCrateStack', 1], ['ixRubble', 1]];
}

// --- Boutique ----------------------------------------------------------------------------------------------------------
// Mannequins in the front window, clothes rails in rows, round racks and display tables of folded sweaters,
// cubbies and mirrors on the walls, fitting rooms at the back, the counter facing the door.
function boutique(P) {
  const { F, rnd } = P;
  const um = midU(P);
  P.piece('counter', um, P.vMax - 1, 2, 1, F.front, { depth: 0.66, access: 'front' });
  let fitting = 0;
  P.alongWalls((c) => {
    if (c.side === 'front') return c.wall === 'window' && mod(c.w, 2) === 0 ? { kind: 'btWindowMannequin', depth: 0.7, access: 'none' } : null;
    if (fitting < 2 && c.side !== 'back' && !c.front && c.w <= 3) { fitting++; return { kind: 'btFitting', len: 2, depth: 1.1 }; }
    return mod(c.w + c.i, 2) ? { kind: pickOf(rnd, ['btCubby', 'btCubby', 'btMirror']), depth: 0.45 } : null;
  });
  for (let v = 2; v <= P.vMax - 3; v += 3) {
    for (let u = P.u0 + 1; u <= P.u1 - 2; u += 3) {
      if (rnd() < 0.5) P.piece('rack', u, v, 2, 1, F.back, { access: 'front' });
      else P.piece(pickOf(rnd, ['btRoundRack', 'btTable', 'mannequin']), u, v, 1, 1, F.front);
    }
  }
  P.sign(pickOf(rnd, ['SALE 50%', 'NEW ARRIVALS', 'WINTER SALE']), P.doorU, 2.5, { width: 1.8, colour: '#7a3a52' });
  P.loose(['ixClothes', 'shoe', 'boxes'], 0.35);
  P.blockedPool = [['ixClothesPile', 3], ['boxes', 2], ['btRoundRack', 1], ['mannequinFallen', 1]];
}

// --- Bar ---------------------------------------------------------------------------------------------------------------
// The back bar of bottles against the far wall, a walkway for the barman, the long counter with stools; booths
// along the side walls; high tables with stools and a pool table in the room; a jukebox; a dartboard on a wall.
function bar(P) {
  const { F, rnd } = P;
  const vB = P.vMax;
  let counter = 0;
  for (let u = P.u0 + 1; u <= P.u1 - 1; u++) {
    if (P.piece('brBackBar', u, vB, 1, 1, F.front, { depth: 0.5 })) {
      // The counter two subs out, the stools on its front (the barman walks behind it).
      if (u < P.u1 - 1 && P.piece('brCounter', u, vB - 3, 1, 2, F.front)) counter++;
    }
  }
  P.alongWalls((c) => {
    if (c.side === 'front') return mod(c.w, 5) === 1 ? { kind: 'brJukebox', depth: 0.6 } : null;
    if (c.side === 'back') return null;
    return mod(c.w, 2) === 0 ? { kind: 'brBooth', deep: 2, depth: 2.2, access: 'front' } : null;
  });
  const um = midU(P);
  if (P.spanU >= 2 && P.spanV >= 2) P.piece('brPoolTable', um - 1, 2, 2, 1, F.back, { access: 'around' });
  for (let v = 1; v <= vB - 5; v += 2) for (let u = P.u0 + 2; u <= P.u1 - 2; u += 3) if (rnd() < 0.6) P.piece('brHighTop', u, v, 1, 1, F.front);
  for (const i of P.cells) if (P.sideOf(i, F.left) === 'wall' && rnd() < 0.5) { const p = P.uvPoint(P.cellU(i) + 0.08, P.cellV0(i) + 3); if (p) { P.decor('brDartboard', p[0], p[1], F.right); break; } }
  P.loose(['stoolTipped', 'bottles', 'stool', 'papers'], 0.45);
  P.blockedPool = [['brKegs', 3], ['ixCrateStack', 2], ['brStoolPile', 2], ['boxes', 1]];
  void counter;
}

// --- Library -----------------------------------------------------------------------------------------------------------
// The circulation desk by the door and the card catalogue beside it, reading tables in the front of the room,
// stacks of double-sided shelving behind with their subjects hung over the aisles, bookcases round the walls (a
// reading chair and lamp under the windows), a globe.
const SUBJECTS = ['FICTION A–F', 'FICTION G–M', 'FICTION N–Z', 'HISTORY', 'SCIENCE', 'BIOGRAPHY', 'REFERENCE', 'LOCAL HISTORY', 'POETRY', 'TRAVEL'];
function library(P) {
  const { F, rnd } = P;
  const side = P.doorU - P.u0 > P.u1 - P.doorU ? -1 : 1;
  const du = side < 0 ? Math.round(P.doorU) - 4 : Math.round(P.doorU) + 2;
  if (P.piece('lbDesk', du, 2, 2, 1, F.front, { depth: 0.8, access: 'front' })) {
    P.sign('QUIET PLEASE', du + 1, 2.5, { width: 1.8, colour: '#3a2a1a' });
    P.piece('lbCatalog', du + (side < 0 ? -1 : 2), 2, 1, 1, F.front);
  }
  P.alongWalls((c) => {
    if (c.wall === 'window') return mod(c.w, 3) === 1 ? { kind: 'lbReadingChair', depth: 0.9 } : null;
    if (c.side === 'front') return null;
    return mod(c.w, 2) === 0 ? { kind: 'bookshelf', len: 2, depth: 0.4 } : null;
  });
  const deep = P.spanV >= 2;
  if (deep) {
    shelfRuns(P, { mid: (g) => `lbStack${'AB'[g % 2]}`, end: 'lbStackEnd', single: 'lbGlobe', vFrom: P.N });
    aisleSigns(P, SUBJECTS, { isRun: (k) => /^lbStack/.test(k), numbered: false, colour: '#2a3a4a' });
  }
  for (let v = deep ? 1 : 3; v <= (deep ? 3 : P.vMax - 2); v += 3) for (let u = P.u0 + 1; u + 1 <= P.u1 - 1; u += 3) P.piece('lbTableSet', u, v, 2, 2, F.front);
  vignettes(P, [V.tables('lbTableSet'), V.tables('lbTableSet'), V.corners(['lbReadingChair', 'lbGlobe', 'plant'])], { front: true });
  P.loose(['bookPile', 'papers', 'lbGlobe'], 0.35);
  P.blockedPool = [['lbBookHeap', 3], ['bookshelfFallen', 1], ['bookPile', 2], ['ixCrateStack', 1]];
  void rnd;
}

// --- Curio Shop --------------------------------------------------------------------------------------------------------
// Crammed: cabinets of oddities and a grandfather clock along the walls, glass display cases and tables heaped with
// bric-a-brac in narrow lanes, a stuffed stag and a suit of armour by the door, the counter with its brass till at
// the back, crates and a gramophone on the floor.
function curio(P) {
  const { F, rnd } = P;
  const um = midU(P);
  P.piece('cuCounter', um, P.vMax - 1, 2, 1, F.front, { depth: 0.7, access: 'front' });
  P.alongWalls((c) => {
    if (c.side === 'front') return c.w === 0 || c.w === 5 ? { kind: pickOf(rnd, ['cuArmour', 'cuStag']), depth: 0.8 } : null;
    return { kind: pickOf(rnd, ['curioCabinet', 'cuShelf', 'cuShelf', 'clock', 'curioCabinet']), depth: 0.5 };
  });
  for (let v = 2; v <= P.vMax - 2; v += 2) {
    for (let u = P.u0 + 2; u <= P.u1 - 2; u += 2) {
      const k = pickOf(rnd, ['cuCase', 'cuTable', 'cuCase', 'cuGramophone', 'crate']);
      if (k === 'cuTable') P.piece(k, u, v, 2, 1, F.front) || P.piece('cuCase', u, v, 1, 1, F.front);
      else P.piece(k, u, v, 1, 1, rnd() < 0.5 ? F.front : F.right);
    }
  }
  P.loose(['crate', 'boxes', 'cuRolledRug', 'bookPile', 'candles'], 0.7, { perCell: 2 });
  P.blockedPool = [['ixCrateStack', 3], ['cuJunkPile', 3], ['curioCabinet', 1], ['sheeted', 1]];
}

// --- Florist -----------------------------------------------------------------------------------------------------------
// A glass-fronted flower cooler along the back wall, tiered stands of buckets down the sides, buckets in the window,
// the work table with its rolls of paper, the counter, big potted plants, a wreath on its stand.
function florist(P) {
  const { F, rnd } = P;
  P.alongWalls((c) => {
    if (c.side === 'back') return { kind: 'flCooler', depth: 0.85 };
    if (c.side === 'front') return c.wall === 'window' && c.w % 2 === 0 ? { kind: 'flBuckets', depth: 0.6, access: 'none' } : null;
    return mod(c.w, 2) === 0 ? { kind: 'flowerStand', len: 2, depth: 0.8 } : null;
  });
  const um = midU(P);
  P.piece('flWorkTable', um, P.vMax - 3, 2, 1, F.front, { access: 'sides' });
  P.piece('counter', P.u0 + 1, 2, 2, 1, F.right, { depth: 0.66, access: 'front' }) || P.piece('counter', P.u1 - 1, 2, 2, 1, F.left, { depth: 0.66, access: 'front' });
  corners(P, ['flPotted', 'flPotted', 'wreath']);
  vignettes(P, [V.flowerTable, V.flowerStand, V.corners(['flBuckets', 'flPotted', 'flowerBucket'])], { front: true });
  P.loose(['flowerBucket', 'flBuckets', 'bucketTipped', 'flPotted'], 0.6);
  P.blockedPool = [['flBuckets', 3], ['flPotted', 2], ['ixCrateStack', 1], ['deadFlowers', 1]];
  void rnd;
}

// --- Cafe --------------------------------------------------------------------------------------------------------------
// The counter across the back (pastry case, espresso machine, till) with the back counter behind it and the menu
// hung over it; a window bar with stools; little tables for two; a sofa nook; the milk and sugar station.
function cafe(P) {
  const { F, rnd } = P;
  const vC = P.vMax - 2;
  let n = 0;
  for (let u = P.u0 + 1; u <= P.u1 - 1; u++) {
    const k = ['cfCounterCase', 'cfCounterCase', 'cfCounterMachine', 'cfCounterTill'][n % 4];
    if (P.piece(k, u, vC, 1, 1, F.front, { depth: 0.7 })) {
      n++;
      P.piece(pickOf(rnd, ['cfBackCounter', 'cfBackCounter', 'cfFridge']), u, P.vMax, 1, 1, F.front, { depth: 0.6 });
    }
  }
  if (n) P.sign('COFFEE · TEA · PASTRY', midU(P) + 1, vC + 0.5, { width: 2.6, colour: '#3a2418' });
  P.alongWalls((c) => {
    if (c.wall === 'window') return { kind: 'cfWindowBar', depth: 0.9, access: 'none' };
    if (c.side === 'back' || c.front) return null;
    return c.w === 2 ? { kind: 'cfCondiments', depth: 0.5 } : null;
  });
  sittingArea(P, P.u1 - 4, vC - 4, { sofa: 'sofa', chair: 'armchair' });
  tableSets(P, 'cfTable2', 2, 1, { vFrom: 2, gap: 1 });
  P.loose(['chairTipped', 'papers', 'bottles'], 0.3);
  P.blockedPool = [['cfChairStack', 3], ['ixCrateStack', 2], ['boxes', 1], ['ixFurniturePile', 1]];
}

// --- Outdoor Store -----------------------------------------------------------------------------------------------------
// A tent pitched by the door and a canoe on its stands, racks of jackets and packs on the walls, a wall of boots,
// a rack of fishing rods, wooden shelving in aisles (CAMPING, FISHING...), a mannequin in a parka, the counter.
const GEAR = ['CAMPING', 'FISHING', 'FOOTWEAR', 'OUTERWEAR', 'CLIMBING', 'HUNTING'];
function outdoor(P) {
  const { F, rnd } = P;
  P.piece('tent', P.u0 + 1, 1, 2, 2, F.back) || P.piece('tent', P.u1 - 2, 1, 2, 2, F.back);
  P.piece('counter', P.u1 - 1, 2, 2, 1, F.left, { depth: 0.66, access: 'front' }) || P.piece('counter', P.u0, 2, 2, 1, F.right, { depth: 0.66, access: 'front' });
  P.alongWalls((c) => {
    if (c.side === 'front') return c.wall === 'wall' && c.w === 1 ? { kind: 'odMannequin', depth: 0.6 } : null;
    const r = mod(c.w + c.i * 3, 6);
    if (r === 0) return { kind: 'gearRack', len: 2, depth: 0.45 };
    if (r === 2) return { kind: 'odBootWall', depth: 0.45 };
    if (r === 3) return { kind: 'odRodRack', depth: 0.45 };
    return r === 4 ? { kind: 'gearRack', len: 2, depth: 0.45 } : null;
  });
  if (P.spanV >= 2 && P.spanU >= 2) P.piece('canoe', midU(P) - 1, P.N - 1, 4, 1, F.back);
  shelfRuns(P, { mid: () => 'odShelf', end: 'odShelfEnd', single: 'odBarrel', skip: (c) => P.frontRow(c) });
  aisleSigns(P, GEAR, { isRun: (k) => /^odShelf/.test(k), numbered: false, colour: '#2e3a24' });
  vignettes(P, [V.campsite, V.gear, V.gear, V.corners(['odBarrel', 'odMannequin', 'boxes'])], { front: true });
  P.loose(['lantern', 'boxes', 'odBarrel'], 0.35);
  P.blockedPool = [['ixCrateStack', 3], ['boxes', 2], ['odBarrel', 1], ['gearRackFallen', 1]];
  void rnd;
}

// --- Funeral Parlor ----------------------------------------------------------------------------------------------------
// The viewing room: the casket on its draped bier at the far end, flower sprays and wreaths either side, a kneeler
// before it, rows of chairs facing it with an aisle down the middle, the guest book on its stand by the door.
// Its other rooms: a reception with sofas and side tables, corridors with chairs.
function funeral(P) {
  const { F } = P;
  const viewing = !P.hall && (P.lobby ? P.spanV >= 2 : P.rnd() < 0.7);
  if (P.hall) hallway(P, { wall: ['chair', 'ixConsole', 'plant', 'wreath'] });
  else if (viewing) {
    const a = Math.round(P.doorU) - 1;
    P.group(() => P.piece('casket', a, P.vMax - 1, 2, 1, F.front, { depth: 0.9 }));
    P.piece('flowerStand', a - 2, P.vMax, 2, 1, F.front, { depth: 0.7 });
    P.piece('wreath', a + 2, P.vMax - 1, 1, 1, F.front) && P.piece('wreath', a + 3, P.vMax, 1, 1, F.front);
    P.piece('fnKneeler', a, P.vMax - 2, 1, 1, F.back);
    seatRows(P, { kind: 'chairRow', short: 'chair', vFrom: 2, vTo: P.vMax - 4, depth: 0.5 });
    P.alongWalls((c) => (c.side !== 'front' && c.side !== 'back' && mod(c.w + c.i, 4) === 1 ? { kind: pickOf(P.rnd, ['ixConsole', 'plant', 'candelabra']), depth: 0.5 } : null));
    P.piece('fnPodium', a + 3, 0, 1, 1, F.back) || P.piece('fnPodium', a - 2, 0, 1, 1, F.back);
  } else {
    sittingArea(P, P.u0 + 1, 2) || sittingArea(P, P.u1 - 4, 2);
    corners(P, ['plant', 'ixCoatStand', 'ixConsole']);
    P.piece('fnPodium', Math.round(P.doorU) + 1, 1, 1, 1, F.back);
    vignettes(P, [V.sitting(), V.corners(['plant', 'wreath', 'ixConsole', 'armchair'])], { front: true });
  }
  P.loose(['papers', 'deadFlowers', 'candles'], 0.25);
  P.blockedPool = [['fnChairStack', 3], ['fnCasketStand', 2], ['boxes', 1], ['deadFlowers', 1]];
}

// --- Hospital ----------------------------------------------------------------------------------------------------------
// The waiting room (by the doors out): the nurses' station across the back, rows of chairs facing it, a vending
// machine, wheelchairs by the door. Wards: beds head to the side walls with a cabinet and a drip stand each,
// curtain rails between, monitors. Small rooms: an exam room (a bed, a cabinet, a screen, a monitor, a desk).
// Corridors: gurneys and wheelchairs parked along the walls, supply cabinets.
function hospital(P) {
  const { F, rnd } = P;
  if (P.hall) hallway(P, { wall: ['gurney', 'wheelchair', 'hsCabinet', 'ivStand'], runner: null, every: 2 });
  else if (P.lobby) {
    const um = midU(P);
    if (P.piece('hsNurseStation', um, P.vMax - 1, 2, 1, F.front, { depth: 0.9, access: 'front' })) P.sign('WAITING', um + 1, P.vMax - 2, { width: 1.8, colour: '#a3201c' });
    seatRows(P, { kind: 'chairRow', short: 'chair', vFrom: 2, vTo: Math.min(P.vMax - 4, P.N + 2), face: F.back, depth: 0.5 });
    P.alongWalls((c) => (c.side !== 'front' && c.w === 1 ? { kind: pickOf(rnd, ['hsVending', 'plant', 'hsCabinet']), depth: 0.8 } : null));
    P.piece('wheelchair', P.u0, 0, 1, 1, F.right);
    vignettes(P, [V.bays, V.bays, V.corners(['wheelchair', 'gurney', 'hsCabinet', 'ivStand'])]);
  } else if (P.cells.length >= 3) {
    P.alongWalls((c) => {
      if (c.side === 'front' || c.side === 'back') return c.side === 'back' && c.w === 2 ? { kind: 'hsCabinet', depth: 0.5 } : null;
      if (mod(c.w, 3) === 0) return { kind: 'hsBed', deep: 2, depth: 2.1, access: 'none' };
      if (mod(c.w, 3) === 1) return { kind: pickOf(rnd, ['ivStand', 'monitorCart', 'nightstand']), depth: 0.5, access: 'none' };
      return null;
    }, { sides: ['left', 'right', 'back'] });
    for (const it of P.L.items.slice(-60)) if (it.kind === 'hsBed' && P.cells.includes(it.cell)) P.decor('hsCurtain', it.x, it.z, [Math.sin(it.rot), Math.cos(it.rot)]);
    vignettes(P, [V.bays]);
    P.L.wards = (P.L.wards ?? 0) + 1;
    P.sign(`WARD ${'ABCDEFGH'[(P.L.wards - 1) % 8]}`, midU(P) + 1, 1.5, { width: 1.6, colour: '#1e4a6a' });
  } else {
    P.piece('hsBed', midU(P), P.vMax - 1, 1, 2, F.front, { depth: 2.1 }) || P.piece('hsBed', P.u0, P.vMax - 1, 1, 2, F.front, { depth: 2.1 });
    P.alongWalls((c) => (c.side !== 'front' && c.w % 3 === 0 ? wallPiece(pickOf(rnd, ['hsCabinet', 'monitorCart', 'screen', 'ixDesk']), 0.6) : null));
  }
  P.loose(['wheelchairTipped', 'ivFallen', 'papers', 'gurney'], 0.3);
  P.blockedPool = [['hsBedJam', 3], ['ixCrateStack', 1], ['hsCabinet', 1], ['ixRubble', 1]];
}

// --- Creepy Mansion ----------------------------------------------------------------------------------------------------
// The foyer: the grand staircase, a grandfather clock, a suit of armour, a coat stand, a chandelier. Corridors:
// portraits, side tables, candelabra, a runner. The rooms, one of: a bedroom (four-poster, wardrobe, vanity,
// dresser), a dining room (the long table laid for a dinner long ago, a sideboard, a chandelier), a parlour (sheeted
// sofa and chairs, the grand piano, a fireplace), a study (a desk, bookcases, a globe). Dust sheets over everything.
function mansion(P) {
  const { F, rnd } = P;
  const um = midU(P);
  const chandelier = () => { const p = P.uvPoint(um + 1, (P.vMax + 1) / 2); if (p) P.decor('msChandelier', p[0], p[1], F.front, { y: 0 }); };
  if (P.hall) hallway(P, { wall: ['portrait', 'ixConsole', 'candelabra', 'clock', 'cuArmour'] });
  else if (P.lobby) {
    P.piece('msStairs', um, P.vMax - 2, 2, 3, F.front, { depth: 3.4 }) || P.piece('msStairs', P.u0, P.vMax - 2, 2, 3, F.front, { depth: 3.4 });
    P.alongWalls((c) => (c.side !== 'front' && mod(c.w + c.i, 3) === 0 ? { kind: pickOf(rnd, ['clock', 'cuArmour', 'portrait', 'ixConsole']), depth: 0.6 } : null));
    corners(P, ['ixCoatStand', 'candelabra']);
    chandelier();
    vignettes(P, [V.sheeted, V.corners(['cuArmour', 'clock', 'candelabra', 'ixConsole']), V.sitting({ sofa: 'sheetedSofa', chair: 'sheeted', rug: 'ixRugOld' })]);
  } else {
    const kind = pickOf(rnd, ['bedroom', 'dining', 'parlour', 'study']);
    if (kind === 'bedroom') {
      P.piece('fourPoster', um, P.vMax - 1, 2, 2, F.front, { depth: 2.1, yaw: -Math.PI / 2 });
      P.alongWalls((c) => (c.side === 'front' ? null : c.w === 0 ? { kind: pickOf(rnd, ['msWardrobe', 'dresser', 'msVanity']), depth: 0.6 } : c.w === 4 ? { kind: 'candelabra', depth: 0.4 } : null), { sides: ['left', 'right', 'back'] });
    } else if (kind === 'dining') {
      P.piece('msDiningTable', um - 1, 1, 4, 2, F.front) || P.piece('msDiningTable', um, 1, 2, 3, F.right);
      P.alongWalls((c) => (c.side === 'back' && c.w === 1 ? { kind: 'msSideboard', len: 2, depth: 0.5 } : c.side !== 'front' && c.w === 4 ? { kind: 'candelabra', depth: 0.4 } : null));
      chandelier();
    } else if (kind === 'parlour') {
      P.alongWalls((c) => (c.side === 'back' && c.w === 2 ? { kind: 'msFireplace', len: 2, depth: 0.6 } : c.side !== 'front' && c.w === 0 ? { kind: 'portrait', depth: 0.3 } : null));
      sittingArea(P, um - 1, P.vMax - 3, { sofa: 'sheetedSofa', chair: 'sheeted', table: 'ixCoffeeTable', rug: 'ixRugOld' });
      P.piece('grandPiano', P.u0 + 1, 1, 2, 3, F.front);
    } else {
      P.piece('msDesk', um, P.vMax - 2, 2, 1, F.front, { access: 'front' });
      P.alongWalls((c) => (c.side !== 'front' && c.w % 2 === 0 ? { kind: 'bookshelf', len: 2, depth: 0.4 } : null));
      P.piece('lbGlobe', P.u0 + 1, 1, 1, 1, F.front);
      P.piece('armchair', P.u1 - 1, 1, 1, 1, F.left);
    }
    // A big room: more of the same.
    vignettes(P, kind === 'bedroom' ? [V.bedroom('apBed'), V.sheeted] : kind === 'dining' ? [V.tables('ixDiningSet'), V.sheeted] : kind === 'parlour' ? [V.sheeted, V.piano] : [V.desk, V.tables('lbTableSet')], { front: true });
  }
  P.loose(['sheeted', 'candles', 'bookPile', 'frameDown', 'chairTipped', 'doll'], 0.45);
  P.blockedPool = [['sheeted', 3], ['ixFurniturePile', 3], ['ixRubble', 2], ['ixCrateStack', 1]];
  P.blockedBig = [['sheetedSofa', 2, 1]];
}

export const DRESS = { market, pharmacy, church, hotel, apartments, boutique, bar, library, curio, florist, cafe, outdoor, funeral, hospital, mansion };
