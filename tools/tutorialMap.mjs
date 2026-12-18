// The tutorial's map, first draft (docs/TUTORIAL.md §2; designer, 2026-12-18: "draft the tutorial map, I'll adjust
// it in the editor"). Builds src/maps/hawthorn-bend-tutorial.json from Hawthorn Bend: the south-west corner made a
// closed loop (an overturned school bus, sawhorse barricades, a cemetery gate), every marker of the town cleared and
// the tutorial's own hand-placed. Once the designer edits the map in the editor, the JSON is the source: run this
// again only to start over.
//
//   node tools/tutorialMap.mjs            write the map and print its check
//   node tools/tutorialMap.mjs --check    only check (nothing written)
import { readFileSync, writeFileSync } from 'fs';
import { gridFromMap, writeMap } from '../src/core/mapFormat.js';
import { checkMap } from '../src/core/mapCheck.js';
import { cellLabel } from '../src/core/state.js';
import { PLACES } from '../src/game/cluePlaces.js';
import { OBSERVATIONS, LAIRS } from '../src/game/cards/evidence.js';

const EVIDENCE = { ...OBSERVATIONS, ...LAIRS };

const SRC = new URL('../src/maps/hawthorn-bend.json', import.meta.url);
const OUT = new URL('../src/maps/hawthorn-bend-tutorial.json', import.meta.url);

// The route, beat by beat (docs/TUTORIAL.md §4). `card`: the evidence the spot is scripted to turn (its place must fit).
export const ROUTE = [
  { at: 'D16', marker: 'whiteDice', beat: 3, note: 'first roll from the van' },
  { at: 'D12', marker: 'blackDice', beat: 4 },
  { at: 'B11', marker: 'investigation', beat: 5, card: 'PA', note: 'cemetery path: Pawprints Too Large' },
  { at: 'D8', marker: 'objective', site: 'substation', beat: 6, note: 'before the Substation\'s breaker box, by the overturned bus: Throw the Breaker' },
  { at: 'E10', marker: 'investigation', beat: 8, note: 'in the D10 lamp\'s light once the power is on: an Attack Obol' },
  { at: 'I10', marker: 'key', beat: 9, note: 'outside the Market: opens its front door' },
  { at: 'G9', marker: 'research', beat: 10, card: 'CM', note: 'inside the Market\'s locked front door: Claw Marks in a Locked Room' },
  { at: 'J8', marker: 'equipment', beat: 11, note: 'the Silver Letter Opener' },
  { at: 'K10', marker: 'investigation', beat: 12, note: 'an Event Obol' },
  { at: 'K15', marker: 'investigation', beat: 12, card: 'GL', note: 'the Bar, by its window: Glass Broken Outward (the second wolf hides here)' },
  { at: 'G13', marker: 'investigation', beat: 14, card: 'TS', note: 'the Boutique: the Transformation Site (the Lair)' },
];

// What closes the loop. Cells by label; the bus is three cells across Main Street (its road under the middle one).
const BUS = ['C7', 'D7', 'E7'];
const BARRICADES = ['L9', 'M10', 'M14'];   // blocked street: two sawhorses across the lanes, cones on the curbs
const GATES = ['B8'];                       // blocked cemetery path: a wrought-iron gate
const WRECKS = [{ at: 'J14', face: 2 }];     // a wrecked car in the ditch (walkable: dressing, not a block)
// The Laundromat (E8-E9, facing Main Street) becomes the Substation, the same size (designer, 2026-12-18).
const SWAPS = [{ from: 'laundromat', to: 'substation' }];
// Edges: [orientation, x, y, type]; 'h' x,y lies between (x, y-1) and (x, y), 'v' between (x-1, y) and (x, y).
const EDGES = [
  ['h', 6, 9, 'lockedDoor', 'the Market\'s front door (G9-G10): locked, its Key at I10'],
  ['h', 8, 7, 'wall', 'the Market\'s one-way back door (I8-I7) walled up: it led out of the loop'],
];

const FACES = ['north', 'east', 'south', 'west'];
const at = (grid, label) => {
  const m = /^([A-Z])(\d+)$/.exec(label);
  return grid.index(m[1].charCodeAt(0) - 65, Number(m[2]) - 1);
};

export function buildTutorialMap() {
  const src = JSON.parse(readFileSync(SRC, 'utf8'));
  const { grid } = gridFromMap(src);
  // Clear every marker in town (and the Key's door list).
  grid.cells.forEach((c, i) => { if (c.marker) grid.apply(i, { marker: null, site: null }, { silent: true }); });
  for (const label of BUS) grid.apply(at(grid, label), { area: 'outdoor', sub: 'schoolBus', walkable: false, lamp: false, facing: 0, faces: FACES[0], flip: false, bridge: false }, { silent: true });
  for (const label of BARRICADES) grid.apply(at(grid, label), { walkable: false, lamp: false }, { silent: true });
  for (const label of GATES) grid.apply(at(grid, label), { walkable: false }, { silent: true });
  for (const w of WRECKS) grid.apply(at(grid, w.at), { area: 'outdoor', sub: 'wreckedCar', walkable: true, lamp: false, facing: w.face, faces: FACES[w.face], flip: false }, { silent: true });
  for (const { from, to } of SWAPS) grid.cells.forEach((c, i) => { if (c.sub === from) grid.apply(i, { sub: to }, { silent: true }); });
  for (const [o, x, y, type] of EDGES) grid.setEdge(o, x, y, type, { silent: true });
  for (const r of ROUTE) grid.apply(at(grid, r.at), { marker: r.marker, ...(r.site ? { site: r.site } : {}) }, { silent: true });
  grid.forgetDerived();
  const map = writeMap(grid, {
    id: 'builtin-hawthorn-bend-tutorial',
    name: 'Hawthorn Bend (Closed Roads)',
    description: 'The tutorial: the south-west corner of Hawthorn Bend, its roads closed by a bus, barricades and a gate, the power out.',
    created: '2026-12-18T00:00:00.000Z',
    updated: '2026-12-18T00:00:00.000Z',
  });
  return { grid, map };
}

// Checks: the map is playable, every marker is reachable, and each scripted card fits its spot.
export function checkTutorialMap(grid) {
  const out = [];
  const res = checkMap(grid);
  for (const p of res.problems) out.push(`${p.level}: ${p.text}`);
  for (const r of ROUTE) {
    const i = at(grid, r.at);
    const c = grid.cells[i];
    if (c.marker !== r.marker) out.push(`error: ${r.at} should hold ${r.marker}`);
    if (r.card) {
      const place = EVIDENCE[r.card]?.place ?? 'any';
      if (!PLACES[place]?.(grid, i)) out.push(`error: ${r.at} doesn't fit ${EVIDENCE[r.card]?.label} (${place})`);
    }
  }
  // The loop is closed: nothing reachable from the start lies outside the corner (x <= M, rows 8-20).
  const { x, y } = grid.coords(grid.startFront(grid.cells.findIndex((c) => c.sub === 'start')));
  const field = grid.moveField(x, y, { keys: true });
  const leaks = [];
  field.dist.forEach((d, i) => { const p = grid.coords(i); if (d >= 0 && (p.x > 12 || p.y < 7)) leaks.push(cellLabel(p.x, p.y)); });
  if (leaks.length) out.push(`error: the loop leaks: ${leaks.slice(0, 8).join(', ')}`);
  const reach = field.dist.filter((d) => d >= 0).length;
  return { ok: res.ok && !out.some((l) => l.startsWith('error')), lines: out, reach };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { grid, map } = buildTutorialMap();
  const chk = checkTutorialMap(grid);
  console.log(`${chk.ok ? 'ok' : 'NOT OK'}: ${chk.reach} reachable spaces`);
  for (const l of chk.lines) console.log(`  ${l}`);
  if (!process.argv.includes('--check')) {
    writeFileSync(OUT, `${JSON.stringify(map)}\n`);
    console.log(`wrote ${OUT.pathname}`);
  }
}
