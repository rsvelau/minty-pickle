// Installs a built-in map (src/maps/<slug>.json) from a board exported from the editor (File → Export JSON):
//   node tools/import-map.mjs <slug> [export.json]
// Defaults to maps-src/<slug>.export.json, the designer's latest export. The board is read and re-written through
// the normal map loader, so it opens exactly as it does in the editor; the Ready to play? report is printed.
// Then rerun `node tools/markerSeeds.mjs <slug>` for its random marker layouts.
import fs from 'node:fs';
import { gridFromMap, writeMap } from '../src/core/mapFormat.js';
import { checkMap } from '../src/core/mapCheck.js';

export const BUILTINS = {
  'hawthorn-bend': {
    name: 'Hawthorn Bend',
    description: 'Hawthorn Bend at night: Main Street, the church, the hospital, the river and the old cemetery.',
    created: '2026-11-22T00:00:00.000Z',
  },
  'elderwood-manor': {
    name: 'Elderwood Manor',
    description: 'Elderwood Manor at night: the creepy mansion on the hilltop, the wooded trails, the hermit\'s cabin and the town below.',
    created: '2026-12-11T00:00:00.000Z',
  },
  // Made by tools/build-cape-lament.mjs (Claude's design, 2026-12-14).
  'cape-lament': {
    name: 'Cape Lament',
    description: 'Cape Lament at night: a fog-bound fishing town on the Oregon coast, 1994. The harbour cuts the town in two under the Highway 101 bridge; the cannery, the waterfront, the chapel and cemetery on the cliff, the long beach and the lighthouse out on the headland.',
    created: '2026-12-14T00:00:00.000Z',
  },
};

const slug = process.argv[2];
const meta = BUILTINS[slug];
if (!meta) { console.error(`usage: node tools/import-map.mjs <${Object.keys(BUILTINS).join('|')}> [export.json]`); process.exit(1); }
const src = process.argv[3] ?? new URL(`../maps-src/${slug}.export.json`, import.meta.url);
const { grid } = gridFromMap(JSON.parse(fs.readFileSync(src, 'utf8')));
const report = checkMap(grid);
for (const p of report.problems) console.log(`${p.level}: ${p.text}`);
const file = writeMap(grid, { id: `builtin-${slug}`, ...meta, updated: new Date().toISOString() });
fs.writeFileSync(new URL(`../src/maps/${slug}.json`, import.meta.url), JSON.stringify(file));
console.log(`wrote src/maps/${slug}.json (${grid.cols}x${grid.rows}):`, report.ok ? 'ready to play' : 'NOT ready to play');
