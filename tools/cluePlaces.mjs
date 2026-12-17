// How often a clue shows where it was found, and how far the trail runs when it doesn't (src/game/cluePlaces.js).
// For each map and each evidence set, on random marker layouts: four investigation or research spots are searched in
// random order, and each turns over a card the way the rules deal it (a fitting card first).
//   node tools/cluePlaces.mjs [layouts per map = 25]
import { readFileSync } from 'node:fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { shuffleMarkers, applyLayout } from '../src/core/markerLayout.js';
import { MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { OBSERVATIONS, LAIRS } from '../src/game/cards/evidence.js';
import { cardFits, shownCell } from '../src/game/cluePlaces.js';

const N = Number(process.argv[2] ?? 25);
const SETS = Object.values(Object.fromEntries(MONSTER_CARDS.map((c) => [c.family ?? c.id, c])));
let s = 7;
const rand = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
const q = (a, f) => { const v = [...a].sort((x, y) => x - y); return v.length ? v[Math.floor(f * (v.length - 1))] : '-'; };
const label = (c) => (c.kind === 'lair' ? LAIRS : OBSERVATIONS)[c.code].label;

for (const map of ['hawthorn-bend', 'elderwood-manor', 'cape-lament']) {
  const json = JSON.parse(readFileSync(new URL(`../src/maps/${map}.json`, import.meta.url)));
  const seeds = JSON.parse(readFileSync(new URL(`../src/maps/${map}.layouts.json`, import.meta.url))).seeds.slice(0, N);
  let n = 0, fit = 0;
  const moves = [], misfit = {};
  for (const seed of seeds) {
    const g = gridFromMap(json).grid;
    applyLayout(g, shuffleMarkers(g, seed).cells);
    const spots = g.cells.map((c, i) => (c.marker === 'investigation' || c.marker === 'research' ? i : -1)).filter((i) => i >= 0);
    for (const set of SETS) {
      const left = [...set.evidence.observations.map((code) => ({ kind: 'observation', code })), { kind: 'lair', code: set.evidence.lair }];
      const order = [...spots].sort(() => rand() - 0.5).slice(0, 4);
      const shown = [];
      for (const spot of order) {
        const ok = left.map((c, j) => (cardFits(g, c, spot) ? j : -1)).filter((j) => j >= 0);
        const k = ok.length ? ok[Math.floor(rand() * ok.length)] : Math.floor(rand() * left.length);
        const card = left.splice(k, 1)[0];
        const at = shownCell(g, card, spot, shown);
        shown.push(at);
        n++;
        if (at === spot) { fit++; continue; }
        misfit[label(card)] = (misfit[label(card)] ?? 0) + 1;
        const a = g.coords(spot), b = g.coords(at);
        moves.push(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)));
      }
    }
  }
  console.log(`\n${map} (${seeds.length} layouts)`);
  console.log(`  shows where found: ${(100 * fit / n).toFixed(0)}% of ${n} cards`);
  console.log(`  the trail: median ${q(moves, 0.5)}, 90th percentile ${q(moves, 0.9)}, longest ${q(moves, 1)} spaces; within 2: ${(100 * moves.filter((d) => d <= 2).length / Math.max(1, moves.length)).toFixed(0)}%`);
  console.log(`  most trails: ${Object.entries(misfit).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
