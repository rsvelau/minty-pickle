// Quirk Power, calibrated from play (designer, 2026-12-04): each quirk's Power is what it does to a team's win rate,
// in the currency of Power points (stat points: a grade in one stat is one point).
//
//   node tools/quirkImpact.mjs 10 D,C,B,A with JSON_OUT=free.json            (every investigator carries it)
//   QUIRK_SEATS=1 node tools/quirkImpact.mjs 20 D,C,B <ids> with JSON_OUT=seat1.json   (quirks that need a team
//                                                                       without them: Lightning Rod, Compulsive)
//   node tools/quirkPower.mjs free.json [seat1.json]
//
// A Power point's worth at a grade: the team's win rate one grade up less one grade down, over the 16 points per
// investigator between them (8 stats; at D, D to C over 8). The quirk's Power: its win-rate change over that worth,
// pooled over D, C and B (A and up win nearly always: no signal). A quirk on one seat of four counts ×4. Negative
// changes cost Power (a positive number, taken off the score); positive ones add it (a negative number). Rounded, at
// least 1 either way. A quirk whose change is within one standard error of nothing (noise at this many games, or a
// rule the bots never feel) falls back on the design: a pure drawback costs 1, a quirk with an upside 0.
import { readFileSync } from 'fs';
import { QUIRKS } from '../src/game/cards/quirks.js';

const [free, seat1] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const cell = (data, g, q = null) => data.results.find((x) => x.grade === g && (x.quirk ?? null) === q);
const rate = (data, g, q = null) => { const r = cell(data, g, q); return r ? r.wins / r.games : NaN; };
const variance = (data, g, q = null) => { const r = cell(data, g, q); const p = r.wins / r.games; return p * (1 - p) / r.games; };
const LADDER = ['D', 'C', 'B', 'A'];
const USE = ['D', 'C', 'B'];
const worth = Object.fromEntries(USE.map((g) => {
  const k = LADDER.indexOf(g);
  const lo = LADDER[Math.max(0, k - 1)], hi = LADDER[k + 1];
  return [g, (rate(free, hi) - rate(free, lo)) / (8 * (LADDER.indexOf(hi) - LADDER.indexOf(lo)))];
}));

const rows = [];
for (const q of QUIRKS) {
  const one = seat1?.results.some((r) => r.quirk === q.id);
  const data = one ? seat1 : free;
  const scale = one ? 4 / (seat1.seats || 1) : 1;
  const change = USE.map((g) => (rate(data, g, q.id) - rate(data, g)) * scale);
  const total = USE.reduce((a, g) => a + worth[g], 0);
  const points = -change.reduce((a, b) => a + b, 0) / total;
  const se = Math.sqrt(USE.reduce((a, g) => a + (variance(data, g, q.id) + variance(data, g)) * scale * scale, 0)) / total;
  const noise = Math.abs(points) < se;
  let power = noise ? (q.upside ? 0 : 1) : Math.round(points);
  if (!noise && power === 0) power = points < 0 ? -1 : 1;
  rows.push({ id: q.id, name: q.name, change, points, se, noise, power, one });
}
rows.sort((a, b) => b.points - a.points);
console.log(`A Power point is worth ${USE.map((g) => `${g} ${(100 * worth[g]).toFixed(1)}`).join(', ')} win-rate points (team of four).\n`);
console.log(`| Quirk | ${USE.join(' | ')} | Points (± s.e.) | Power |`);
console.log(`|---|${USE.map(() => '---').join('|')}|---|---|`);
for (const r of rows) console.log(`| ${r.name}${r.one ? ' (1 seat ×4)' : ''} | ${r.change.map((x) => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(0)}`).join(' | ')} | ${(-r.points).toFixed(1)} ± ${r.se.toFixed(1)} | ${r.power > 0 ? `−${r.power}` : r.power < 0 ? `+${-r.power}` : '0'}${r.noise ? ' (noise)' : ''} |`);
console.log(`\nPOWER ${JSON.stringify(Object.fromEntries(rows.map((r) => [r.id, r.power])))}`);
