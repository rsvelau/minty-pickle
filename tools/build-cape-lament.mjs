// Cape Lament: a fog-bound fishing town on the Oregon coast, 1994 (Claude's design, 2026-12-14).
//
//   node tools/build-cape-lament.mjs        → maps-src/cape-lament.export.json
//   node tools/import-map.mjs cape-lament   → src/maps/cape-lament.json (then node tools/markerSeeds.mjs cape-lament)
//
// The board is written out here as a plan (one character a space) and a list of buildings, so it can be read
// and changed as a whole; the export opens in the map editor like any board (File → Open a copy).
//
// How it plays (what makes it unlike Hawthorn Bend's street grid or Elderwood Manor's wooded maze):
//   - The Pacific along the whole west edge and a harbour bay cutting the town in two. Three ways across the bay:
//     the Highway 101 bridge (fast, three spaces of open deck: a choke point), the sandbar at the bay mouth (a ford
//     out on the beach, far from everything) and the trail round the bay head through the shore pines (long).
//   - The van comes in from the east on Front Street, the waterfront row of shops; the north shore holds the
//     chapel, the cliff-top cemetery, the hotel and the library; the lighthouse stands at the end of a dead-end
//     trail out on the headland: the farthest, darkest, most exposed spot on the map.
//   - A long beach runs the whole west side (driftwood, kelp, sea stacks offshore, a trawler driven up the sand),
//     a lonely second route north and south that only the brave or the hunted take.
//
// Where you can walk (designer, 2026-12-14: "be intentional about the player's path ... make all other spaces
// unwalkable so the bots don't wander into nooks"): one-space lanes, everything between them blocked.
//   - Highway 101 (Q) north-south through town, over the bridge; barricaded where it leaves the map (Q1-2, Q20-22).
//   - Front Street (row 15, the van at its east end) and Harbor Road (row 19), joined by the highway, the alley
//     between the market and the pharmacy (N16-18, a shortcut) and the beach.
//   - Bay Street (row 6) from the highway west to the beach; the headland trail (row 4) from the beach to the
//     lighthouse steps (C4) and east along the cemetery path to the chapel's side door. The cemetery gate (J5) joins
//     them; the chapel itself is a shortcut from the cemetery path to the highway (side door in, front door out).
//   - The bay-head trail (R8-T8, then U down to Front Street): the long way round the bridge.
//   - The beach (D, from the headland trail to Harbor Road) over the sandbar: the far way round.
//   - Spurs that lead somewhere: the Unmarked Grave (K2-K3), the chapel's doorstep (P3), the cannery pier (J13-J14).
import { writeFileSync } from 'node:fs';
import { GridState, edgeKey, normalizeCell } from '../src/core/state.js';
import { checkMap } from '../src/core/mapCheck.js';

// --- the plan: 24 columns (A-X) by 22 rows ----------------------------------------------------------------------
// Ground:  ~ ocean   = sandbar (walkable ocean)   # Highway 101 bridge over the bay
//          . beach   : driftwood jam   , dune grass   D dune   P shore pine   p shore pines (blocked)
//          t tide pools   b basalt   S street   R street (barricaded)   s path   g ground   G ground (blocked)
//          F ferns   h ferns (blocked)   f forest
//          m mixed woods   c cemetery   C cemetery (blocked)   k cemetery path   y forest cemetery
// Landmarks: L lighthouse  N cannery  K sea stack  T beached trawler  Z tsunami siren  B bait shack  E gas station
//            X missing-person memorial  A headless angel  Q payphone  Y trailer park  d fishing dock  V the van
// Buildings: digits and $ % @ (BUILDINGS below).
const PLAN = [
  //        1111111111222
  //234567890123456789 0123
  '~bbbbDppyyyypppGRpppffff', //  1
  '~bLLbDDpCCcC111GR%%Gppff', //  2
  '~bLLbDDpCCcC111gS%%Gppff', //  3
  '~bssssssskkk111GSGGGppmf', //  4
  '~bb.DDDDCkACGGGGSEEGpppm', //  5
  '~~b.,sssSSSSSSSSSEEGpppf', //  6
  '~K:.DDDDG222333GSEEZpppf', //  7
  '~~:.:DDGG222333XSgggspff', //  8
  '~~~.:D:bbbbbbbbbSbGGspff', //  9
  '~~~=~~~~~~~~~~~~#~~hsppf', // 10
  '~~~=~~~~~~~~~~~~#~~hsppf', // 11
  '~~~=~~~~~dd~~~~~#~~hsppf', // 12
  '~~~.:DNNNtbbbbGGS444sppf', // 13
  '~~~.:DNNNgGQGBGGS444sppp', // 14
  '~~~.,SSSSSSSSSSSSSSSSSSV', // 15
  '~~K.D55566777g88S999Gppf', // 16
  '~~~.D55566777g88S999GZpf', // 17
  '~~~.D555GG777gGGSGGGGpmh', // 18
  '~~~.,SSSSSSSSSSSSSSSSppm', // 19
  '~~~TD000G@@@@@hGR$$$YYYf', // 20
  '~K~TD000G@@@@@fGR$$$YYYf', // 21
  '~~~:DDppf@@@@@ffR$$$mfff', // 22
];

const GROUND = {
  '~': ['water', 'sea', false], '=': ['water', 'sea', true], '#': ['water', 'sea', true, { bridge: true }],
  '.': ['outdoor', 'beach', true], ':': ['outdoor', 'beach', false], ',': ['outdoor', 'dunes', true], D: ['outdoor', 'dunes', false],
  P: ['outdoor', 'shorePines', true], p: ['outdoor', 'shorePines', false], t: ['outdoor', 'basalt', true], b: ['outdoor', 'basalt', false],
  S: ['outdoor', 'street', true], R: ['outdoor', 'street', false], s: ['outdoor', 'path', true], g: ['outdoor', 'ground', true], G: ['outdoor', 'ground', false],
  F: ['outdoor', 'ferns', true], h: ['outdoor', 'ferns', false], f: ['outdoor', 'forest', false], m: ['outdoor', 'mixedWoods', false],
  c: ['outdoor', 'cemetery', true], C: ['outdoor', 'cemetery', false], k: ['outdoor', 'cemeteryPath', true], y: ['outdoor', 'forestCemetery', false],
  Y: ['outdoor', 'trailerPark', false], d: ['water', 'dock', false], K: ['water', 'seaStack', false],
};
// Premade buildings: the cell letter, its sub and the way it faces (0 N, 1 E, 2 S, 3 W).
const LANDMARKS = {
  L: ['lighthouse', 2], N: ['cannery', 2], T: ['trawler', 1], Z: ['tsunamiSiren', 3], B: ['baitShop', 2],
  E: ['gasStation', 3], X: ['memorial', 1], A: ['headlessAngel', 2], Q: ['payphone', 2],
};

// --- buildings ------------------------------------------------------------------------------------------------
// floor: hardwood or carpet. blocked: cells packed with heavy furniture. Edges by cell and side (N E S W):
// doors and windows on the outside walls (every other outside edge is a wall), and walls / doors / locked doors
// inside. A locked room with no key in its building is sealed (an Equipment marker waits there).
const BUILDINGS = {
  // The Seamen's Chapel on the cliff top, its door to the highway and a side door to the cemetery; the bell
  // stair behind a locked door no key opens.
  1: { type: 'church', floor: 'hardwood', doors: [[14, 2, 'E'], [12, 3, 'W']], windows: [[14, 1, 'E'], [14, 3, 'E'], [13, 1, 'N'], [13, 3, 'S']],
    inner: [[12, 1, 'E', 'wall'], [12, 1, 'S', 'lockedDoor']] },
  2: { type: 'library', floor: 'carpet', blocked: [[11, 7]], doors: [[10, 6, 'N']], windows: [[9, 6, 'N'], [11, 6, 'N'], [9, 7, 'S']] },
  // The Driftwood Hotel: a lobby on the road, two guest rooms behind it (the corner one locked; its key is in the lobby).
  3: { type: 'hotel', floor: 'carpet', doors: [[13, 6, 'N']], windows: [[12, 6, 'N'], [14, 6, 'N'], [14, 6, 'E'], [12, 7, 'S'], [14, 7, 'S']],
    inner: [[12, 6, 'S', 'door'], [13, 6, 'S', 'wall'], [14, 6, 'S', 'lockedDoor'], [13, 7, 'E', 'wall']] },
  // Marine supply on the waterfront (the Outdoor Store's site).
  4: { type: 'outdoor', floor: 'hardwood', blocked: [[19, 12]], doors: [[18, 13, 'S']], windows: [[17, 13, 'S'], [19, 13, 'S'], [17, 12, 'W']] },
  // The Rusty Anchor tavern; its storeroom locked for good.
  5: { type: 'bar', floor: 'hardwood', blocked: [[7, 17]], doors: [[6, 15, 'N']], windows: [[5, 15, 'N'], [7, 15, 'N']],
    inner: [[5, 17, 'N', 'lockedDoor'], [5, 17, 'E', 'wall']] },
  6: { type: 'curio', floor: 'carpet', blocked: [[9, 16]], doors: [[8, 15, 'N']], windows: [[9, 15, 'N']] },
  7: { type: 'market', floor: 'hardwood', blocked: [[12, 17]], doors: [[11, 15, 'N']], windows: [[10, 15, 'N'], [12, 15, 'N']] },
  8: { type: 'pharmacy', floor: 'hardwood', blocked: [[15, 16]], doors: [[14, 15, 'N']], windows: [[15, 15, 'N'], [15, 15, 'E']] },
  9: { type: 'boutique', floor: 'hardwood', doors: [[18, 15, 'N']], windows: [[17, 15, 'N'], [19, 15, 'N'], [17, 16, 'W']] },
  // Halloran & Sons funeral home; the embalming room locked (the key is in the front parlour).
  0: { type: 'funeral', floor: 'carpet', doors: [[6, 19, 'N']], windows: [[5, 19, 'N'], [7, 19, 'N']],
    inner: [[7, 19, 'S', 'lockedDoor'], [6, 20, 'E', 'wall']] },
  // Lament Bay Community Clinic: a waiting room, and the ward beyond a locked door (the key is at the front desk).
  '@': { type: 'hospital', floor: 'hardwood', blocked: [[13, 21], [9, 21]], doors: [[11, 19, 'N']], windows: [[9, 19, 'N'], [10, 19, 'N'], [13, 19, 'N'], [13, 20, 'E']],
    inner: [[12, 19, 'S', 'wall'], [13, 19, 'S', 'wall'], [11, 20, 'E', 'lockedDoor'], [11, 21, 'E', 'wall']] },
  // Harbor View Apartments: a hall and two flats.
  $: { type: 'apartments', floor: 'carpet', doors: [[18, 19, 'N']], windows: [[17, 19, 'N'], [19, 19, 'N'], [17, 20, 'W'], [19, 20, 'E']],
    inner: [[19, 19, 'S', 'wall'], [18, 20, 'E', 'door'], [17, 20, 'S', 'wall'], [18, 20, 'S', 'door'], [18, 21, 'E', 'wall']] },
  // The espresso stand by the highway (a Cafe: no objective site).
  '%': { type: 'cafe', floor: 'hardwood', doors: [[17, 2, 'W']], windows: [[17, 1, 'W'], [17, 2, 'S'], [18, 2, 'S']] },
};

// --- markers --------------------------------------------------------------------------------------------------
// Columns as letters, rows from 1, as the board shows them.
const at = (label) => { const x = label.charCodeAt(0) - 65; return [x, Number(label.slice(1)) - 1]; };
const MARKERS = {
  // Twelve sites (one per building type with one, and the cliff-top cemetery's Unmarked Grave) and two with no
  // site: the lighthouse steps and the old cannery pier.
  objective: ['N3', 'K2', 'J8', 'N8', 'S13', 'G17', 'I17', 'L17', 'O17', 'S17', 'G21', 'K22', 'C4', 'J14'],
  investigation: ['H4', 'D5', 'J5', 'P3', 'S2', 'T8', 'J7', 'N7', 'D8', 'L6', 'U11', 'U14', 'D14', 'K15', 'G18', 'N17',
    'T17', 'N18', 'D18', 'I19', 'L21', 'S21', 'P19'],
  whiteDice: ['E4', 'K3', 'L4', 'Q5', 'U9', 'M4', 'R8', 'Q8', 'G6', 'D9', 'U13', 'U12', 'R13', 'J13', 'H15', 'D16', 'J16', 'N16', 'T15', 'H20', 'S22', 'T19'],
  blackDice: ['D6', 'U10', 'K18'],
  key: ['O7', 'J21', 'F21'],
  equipment: ['M2', 'F18'],
  research: ['K7'],
};
// Lit lamps: every street lamp and path lantern that has one, but these (dark: broken, or never fixed).
const DARK_LAMPS = new Set(['Q16', 'Q6', 'I6']);
// Light sources (cell: radius): lit rooms, a porch light, the gas station canopy, the bait shack's bare bulb.
const LIGHTS = { R2: 1, M7: 1, F16: 1, O16: 1, K20: 1, R14: 0.5, N14: 1, R5: 1.5, D3: 1, H14: 0.5 };

// --- build -----------------------------------------------------------------------------------------------------
const rows = PLAN.map((r) => [...r]);
const ROWS = rows.length, COLS = rows[0].length;
for (const [k, r] of rows.entries()) if (r.length !== COLS) throw new Error(`row ${k + 1} has ${r.length} columns, not ${COLS}`);
const grid = new GridState(COLS, ROWS);
grid.terrain = 'coastal';
const idx = (x, y) => y * COLS + x;
const cell = (x, y, props) => { grid.cells[idx(x, y)] = normalizeCell({ ...grid.cells[idx(x, y)], ...props }); };

let van = null;
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
  const ch = rows[y][x];
  if (GROUND[ch]) {
    const [area, sub, walkable, extra] = GROUND[ch];
    cell(x, y, { area, sub, walkable, ...extra });
  } else if (LANDMARKS[ch]) {
    const [sub, facing] = LANDMARKS[ch];
    cell(x, y, { area: 'outdoor', sub, walkable: false, facing, flip: false });
  } else if (ch === 'V') {
    van = [x, y];
    cell(x, y, { area: 'outdoor', sub: 'start', walkable: false, facing: 3 });
  } else if (BUILDINGS[ch]) {
    const b = BUILDINGS[ch];
    const blocked = (b.blocked ?? []).some(([bx, by]) => bx === x && by === y);
    cell(x, y, { area: 'indoor', sub: b.floor, walkable: !blocked, use: b.type });
  } else throw new Error(`unknown plan character "${ch}" at ${x},${y}`);
}

// Walls round every building; its doors and windows; the walls and doors inside.
const SIDE = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const edgeOf = (x, y, s) => (s === 'N' ? edgeKey('h', x, y) : s === 'S' ? edgeKey('h', x, y + 1) : s === 'W' ? edgeKey('v', x, y) : edgeKey('v', x + 1, y));
for (const [ch, b] of Object.entries(BUILDINGS)) {
  const mine = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && rows[y][x] === ch;
  let cells = 0;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!mine(x, y)) continue;
    cells++;
    for (const [s, [dx, dy]] of Object.entries(SIDE)) if (!mine(x + dx, y + dy)) grid.edges.set(edgeOf(x, y, s), 'wall');
  }
  if (!cells) throw new Error(`building ${ch} is not on the plan`);
  for (const [x, y, s] of b.doors) grid.edges.set(edgeOf(x, y, s), 'door');
  for (const [x, y, s] of b.windows ?? []) grid.edges.set(edgeOf(x, y, s), 'window');
  for (const [x, y, s, t] of b.inner ?? []) grid.edges.set(edgeOf(x, y, s), t);
}

for (const [marker, list] of Object.entries(MARKERS)) {
  for (const label of list) {
    const [x, y] = at(label);
    const c = grid.cells[idx(x, y)];
    if (!c.walkable) throw new Error(`${marker} marker on a blocked space: ${label}`);
    if (c.marker) throw new Error(`two markers on ${label}`);
    cell(x, y, { marker });
  }
}
for (const [label, radius] of Object.entries(LIGHTS)) { const [x, y] = at(label); cell(x, y, { lit: true, radius }); }
grid.cells.forEach((c, i) => {
  const { x, y } = grid.coords(i);
  const label = `${String.fromCharCode(65 + x)}${y + 1}`;
  if (grid.lampKind(i) && !DARK_LAMPS.has(label)) cell(x, y, { lamp: true, lit: true });
});

const out = new URL('../maps-src/cape-lament.export.json', import.meta.url);
writeFileSync(out, JSON.stringify(grid.toJSON()));
const report = checkMap(grid);
for (const p of report.problems) console.log(`${p.level}: ${p.text}`);
console.log(`wrote maps-src/cape-lament.export.json (${COLS}x${ROWS}, van at ${van}):`, report.ok ? 'ready to play' : 'NOT ready to play');
