// Marker layout seeds: deals out random marker layouts for a built-in map and keeps the seeds that
// pass the layout rules (src/core/markerLayout.js), as the map's seed list for New game → Markers: Random.
//
//   node tools/markerSeeds.mjs [map = hawthorn-bend] [how many = 1000]
//   → src/maps/<map>.layouts.json   { map: <map id>, seeds: [...] }
//
// The seeds are drawn at random (from a fixed master seed, so rerunning gives the same list) and a seed
// is kept only if its layout puts a marker in every building and every locked room, and every marker can
// be reached from the van. Rerun it after editing the map: tests/markerLayout.test.js fails when a listed
// seed no longer passes.
import { readFileSync, writeFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { rng, shuffleMarkers } from '../src/core/markerLayout.js';

const name = process.argv[2] ?? 'hawthorn-bend';
const want = Number(process.argv[3] ?? 1000);
const map = JSON.parse(readFileSync(new URL(`../src/maps/${name}.json`, import.meta.url), 'utf8'));
const { grid } = gridFromMap(map);
const draw = rng(0x6a77);
const seeds = [], seen = new Set();
let tried = 0;
const t0 = Date.now();
while (seeds.length < want && tried < want * 20) {
  const seed = 1 + Math.floor(draw() * 0x7ffffffe);
  if (seen.has(seed)) continue;
  seen.add(seed); tried++;
  if (shuffleMarkers(grid, seed).ok) seeds.push(seed);
}
writeFileSync(new URL(`../src/maps/${name}.layouts.json`, import.meta.url), `${JSON.stringify({ map: map.meta.id, seeds })}\n`);
console.log(`${name}: ${seeds.length} layouts kept of ${tried} dealt (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
