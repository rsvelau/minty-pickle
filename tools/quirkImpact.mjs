// What each quirk costs a team (designer, 2026-12-04): every investigator carries the quirk, against the same team
// without it, for every grade, every monster, expert bots, 4 players. Prints a table of win rates and the change
// (a quirk on one investigator in a real team costs about a quarter of this). The quirks cost no Power here
// (QUIRK_FREE: no Luck lost), so the table measures the rule alone: tools/quirkPower.mjs turns it into Power.
//
//   node tools/quirkImpact.mjs [games per monster = 10] [grades = D,C,B,A,S] [quirks = all]
//
// Runs tools/playtest.mjs as separate processes, as many at a time as there are cores.
import { spawn } from 'child_process';
import { cpus } from 'os';
import { writeFileSync } from 'fs';
import { QUIRKS } from '../src/game/cards/quirks.js';

const GAMES = Number(process.argv[2] ?? 10);
const GRADES = (process.argv[3] ?? 'D,C,B,A,S').split(',');
const ONLY = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',') : QUIRKS.map((q) => q.id);
const PARALLEL = Math.max(1, cpus().length);

function run(grade, quirk) {
  return new Promise((resolve) => {
    const env = { ...process.env, BOT: 'expert', TEAM_GRADE: grade, QUIRKS: quirk ?? '', QUIRK_FREE: '1' };
    const p = spawn(process.execPath, ['tools/playtest.mjs', String(GAMES), 'all', '4'], { env });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', () => {
      const m = /Wins: (\d+) of (\d+)/.exec(out);
      const anomalies = /(\d+) anomal/.exec(out)?.[1] ?? '?';
      resolve({ grade, quirk, wins: m ? +m[1] : NaN, games: m ? +m[2] : NaN, anomalies });
    });
  });
}

const jobs = [];
for (const g of GRADES) for (const q of [null, ...ONLY]) jobs.push([g, q]);
const results = [];
let next = 0;
async function worker() {
  while (next < jobs.length) {
    const [g, q] = jobs[next++];
    const r = await run(g, q);
    results.push(r);
    process.stderr.write(`${g} ${q ?? '(none)'}: ${r.wins}/${r.games}, ${r.anomalies} anomalies\n`);
  }
}
await Promise.all(Array.from({ length: PARALLEL }, worker));

// JSON_OUT=file: the raw results too (tools/quirkPower.mjs reads them).
if (process.env.JSON_OUT) writeFileSync(process.env.JSON_OUT, JSON.stringify({ games: GAMES, seats: Number(process.env.QUIRK_SEATS ?? 4), results }, null, 1));
const pct = (r) => (r ? (100 * r.wins) / r.games : NaN);
const get = (g, q) => results.find((r) => r.grade === g && r.quirk === q);
const games = get(GRADES[0], null)?.games;
console.log(`Quirk impact: every investigator carries the quirk; ${games} games a cell (${GAMES} per monster), expert bots, 4 players.\n`);
console.log(`| Quirk | Power | ${GRADES.join(' | ')} | Mean change |`);
console.log(`|---|---|${GRADES.map(() => '---').join('|')}|---|`);
console.log(`| (none) | | ${GRADES.map((g) => `${pct(get(g, null)).toFixed(0)}%`).join(' | ')} | |`);
const rows = ONLY.map((q) => {
  const d = GRADES.map((g) => pct(get(g, q)) - pct(get(g, null)));
  return { q, d, mean: d.reduce((a, b) => a + b, 0) / d.length };
}).sort((a, b) => a.mean - b.mean);
for (const { q, d, mean } of rows) {
  const card = QUIRKS.find((x) => x.id === q);
  console.log(`| ${card?.name ?? q} | ${card?.power ?? ''} | ${d.map((x) => `${x >= 0 ? '+' : ''}${x.toFixed(0)}`).join(' | ')} | ${mean >= 0 ? '+' : ''}${mean.toFixed(1)} |`);
}
const bad = results.filter((r) => r.anomalies !== '0');
if (bad.length) console.log(`\nAnomalies: ${bad.map((r) => `${r.grade} ${r.quirk ?? '(none)'} ${r.anomalies}`).join(', ')}`);
