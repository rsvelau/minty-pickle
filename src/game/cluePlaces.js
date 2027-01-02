// Where each clue makes sense on the board (designer, 2026-12-17: "specific clues (observations or lairs) appear only in
// locations they contextually make sense"). Every Observation and Lair names a place (cards/evidence.js `place`);
// this file says which spaces are that place, and what the rules do when a card turns up somewhere else.
//
//   - Fit first: when a card is turned at a spot, the rules hand over a face-down card that fits the spot, if any
//     still does (mystery.js revealEvidence). The face-down order is secret, so nobody can tell.
//   - The trail: if none fits, the card still turns, but its picture appears at the nearest space that does fit
//     (shownCell), and the camera follows a trail to it. That narrows the suspects a little (none of the cards left
//     fits here); the designer accepted it (2026-12-17).
//   - The Lair rises where its picture is (the spawn point moves with it), and a Lair still hidden at midnight is
//     dealt to an open spot that fits it.
//
// Pure: reads only the grid (cells and edges), so the rules, the bots and the board agree.
import { edgeKey, isDoor } from '../core/state.js';
import { LAIRS, OBSERVATIONS, SPARE_OBSERVATIONS } from './cards/evidence.js';

// The four sides of a cell: the edge key's (o, x, y), and the step to the cell beyond.
const SIDES = [
  { side: 'n', o: 'h', ex: 0, ey: 0, dx: 0, dy: -1 },
  { side: 'e', o: 'v', ex: 1, ey: 0, dx: 1, dy: 0 },
  { side: 's', o: 'h', ex: 0, ey: 1, dx: 0, dy: 1 },
  { side: 'w', o: 'v', ex: 0, ey: 0, dx: -1, dy: 0 },
];
// Cell i's sides, each with the edge's type (null: open).
export function sidesOf(grid, i) {
  const { x, y } = grid.coords(i);
  return SIDES.map((s) => ({ ...s, x: x + s.ex, y: y + s.ey, type: grid.edgeAt(edgeKey(s.o, x + s.ex, y + s.ey)) ?? null }));
}
const cell = (grid, i) => grid.cells[i];
const near = (grid, i, r, pred) => {
  const { x, y } = grid.coords(i);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > r) continue;
      const X = x + dx, Y = y + dy;
      if (grid.inBounds(X, Y) && pred(grid.index(X, Y))) return true;
    }
  }
  return false;
};
const isWindow = (t) => t === 'window';
const hasSide = (grid, i, test) => sidesOf(grid, i).some((s) => test(s.type));
const outdoor = (grid, i) => cell(grid, i).area === 'outdoor';
const indoor = (grid, i) => cell(grid, i).area === 'indoor';
const street = (grid, i) => outdoor(grid, i) && cell(grid, i).sub === 'street';
const ground = (grid, i) => outdoor(grid, i) && cell(grid, i).sub !== 'street';
// Within 3 spaces of open water (designer's example: "Drag Marks Towards Water needs to be within 3 spaces of water").
const water = (grid, i) => outdoor(grid, i) && near(grid, i, 3, (j) => cell(grid, j).area === 'water');
// A front door: a door on an outdoor space's side (the other side is a building).
const frontDoor = (grid, i) => outdoor(grid, i) && hasSide(grid, i, isDoor);

// A corner of a room: a plain wall, and beside it another (or a window): the wall's side, and the step to the other (`turn`).
function cornerSide(grid, i) {
  const sides = sidesOf(grid, i);
  for (const other of ['wall', 'window']) for (let k = 0; k < 4; k++) for (const n of [1, 3]) {
    const s = sides[k], q = sides[(k + n) % 4];
    if (s.type === 'wall' && q.type === other) return { ...s, turn: { dx: q.dx, dy: q.dy, type: other } };
  }
  return null;
}

// The places. Each is a test of space i (the space is already walkable and not water).
export const PLACES = {
  any: () => true,
  outdoor,
  room: indoor,
  door: (grid, i) => hasSide(grid, i, isDoor),
  roomDoor: (grid, i) => indoor(grid, i) && hasSide(grid, i, isDoor),
  wall: (grid, i) => indoor(grid, i) && hasSide(grid, i, (t) => t === 'wall'),
  corner: (grid, i) => indoor(grid, i) && !!cornerSide(grid, i),
  window: (grid, i) => hasSide(grid, i, isWindow),
  roomWindow: (grid, i) => indoor(grid, i) && hasSide(grid, i, isWindow),
  water,
  ground,
  street,
  // A street, or a wreck in the woods: where an engine could be.
  machine: (grid, i) => street(grid, i) || (outdoor(grid, i) && cell(grid, i).sub === 'wreckedCar'),
  // Outside, against a plain wall of a building.
  outsideWall: (grid, i) => outdoor(grid, i) && hasSide(grid, i, (t) => t === 'wall'),
  nearFrontDoor: (grid, i) => outdoor(grid, i) && near(grid, i, 2, (j) => frontDoor(grid, j)),
  // In a building, or outside against one of its walls.
  byBuilding: (grid, i) => indoor(grid, i) || (outdoor(grid, i) && hasSide(grid, i, (t) => t !== null)),
  notStreet: (grid, i) => !street(grid, i),
  // Ground you could sink into: no street, no rock.
  softGround: (grid, i) => ground(grid, i) && cell(grid, i).sub !== 'basalt',
  waterOrWild: (grid, i) => water(grid, i) || ground(grid, i),
  roomOrCemetery: (grid, i) => indoor(grid, i) || /cemetery/i.test(cell(grid, i).sub ?? ''),
};

// The place a card needs ({ kind, code }; attacks and unknown codes: anywhere).
export function placeOf(card) {
  const def = card?.kind === 'lair' ? LAIRS[card.code] : card?.kind === 'observation' ? OBSERVATIONS[card.code] ?? SPARE_OBSERVATIONS[card.code] : null;
  return def?.place ?? 'any';
}
// Can a picture stand on space i at all?
export const standable = (grid, i) => i >= 0 && i < grid.cells.length && !!cell(grid, i).walkable && cell(grid, i).area !== 'water';
export const fitsPlace = (grid, place, i) => standable(grid, i) && (PLACES[place] ?? PLACES.any)(grid, i);
export const cardFits = (grid, card, i) => fitsPlace(grid, placeOf(card), i);

// Where the picture of `card`, found at space `at`, appears: `at` if it fits, else the nearest space that does
// (by king's moves, then steps, preferring a space no other clue shows on (`taken`), then the lowest index). If no
// space on the map fits (a custom map with no water, say), it stays where it was found.
export function shownCell(grid, card, at, taken = []) {
  if (cardFits(grid, card, at)) return at;
  const a = grid.coords(at);
  const busy = new Set(taken);
  let best = -1, key = null;
  for (let j = 0; j < grid.cells.length; j++) {
    if (!cardFits(grid, card, j)) continue;
    const b = grid.coords(j);
    const k = [Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), busy.has(j) ? 1 : 0, Math.abs(a.x - b.x) + Math.abs(a.y - b.y)];
    if (!key || before(k, key)) { best = j; key = k; }   // j rises, so the lowest index wins a full tie
  }
  return best >= 0 ? best : at;
}

const before = (a, b) => { for (let n = 0; n < a.length; n++) if (a[n] !== b[n]) return a[n] < b[n]; return false; };

// What a picture on space i leans on (for the board, src/render/clues.js): the side of the cell it stands against
// and the edge's type, or the way it points. Null when the place has nothing to lean on (it stands in the middle).
//   corner: the wall it backs onto, with `turn`, the step to the other;
//   door places: a door side (a front door first when outdoors); wall: a wall side; window places: a window side;
//   water: toward the nearest water; nearFrontDoor: toward the nearest front door; byBuilding outdoors: the wall it
//   is against. Ties go n, e, s, w.
export function anchorOf(grid, card, i) {
  const place = placeOf(card);
  const sides = sidesOf(grid, i);
  const pick = (test) => sides.find((s) => test(s.type)) ?? null;
  switch (place) {
    case 'door': case 'roomDoor': return pick(isDoor);
    case 'corner': return indoor(grid, i) ? cornerSide(grid, i) : null;
    case 'wall': return pick((t) => t === 'wall');
    case 'window': case 'roomWindow': return pick(isWindow);
    case 'byBuilding': return outdoor(grid, i) ? pick((t) => t !== null) : null;
    case 'water': case 'waterOrWild': case 'softGround': return toward(grid, i, (j) => cell(grid, j).area === 'water', 3);
    case 'outsideWall': return pick((t) => t === 'wall');
    case 'nearFrontDoor': return frontDoor(grid, i) ? pick(isDoor) : toward(grid, i, (j) => frontDoor(grid, j), 2);
    default: return null;
  }
}
// The step (dx, dy) toward the nearest space within r that passes `test` (null if none, or if it's this one).
function toward(grid, i, test, r) {
  const { x, y } = grid.coords(i);
  let best = null;
  for (let d = 1; d <= r && !best; d++) {
    for (let dy = -d; dy <= d && !best; dy++) {
      for (let dx = -d; dx <= d; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== d) continue;
        const X = x + dx, Y = y + dy;
        if (grid.inBounds(X, Y) && test(grid.index(X, Y))) { best = { dx, dy }; break; }
      }
    }
  }
  return best ? { toward: best } : null;
}
