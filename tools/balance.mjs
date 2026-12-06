// The monster balance protocol (designer, 2026-12-03): every monster against full 4-investigator teams whose stats are
// all one grade, D through SS, played by the expert bots. Shows how each monster holds up as a campaign's roster
// improves (cards/survivors.js: a ★ hunt saves D+ survivors, ★★ C+, ★★★ B+, ★★★★ A+, ★★★★★ SS).
//
//   node tools/balance.mjs [games per cell = 40] [grades = D,C,B,A,S,SS] [monsters = all]
//   With TOC_GRADE / TOC_STAT (tools/playtest.mjs) every game has that TOC; such a run never rewrites docs/BALANCE.md.
//
// Each grade runs as its own process (tools/playtest.mjs with TEAM_GRADE), a few at a time. Prints a win-rate table
// (monster × grade) and writes it to docs/BALANCE.md with the date and the number of games.
// The star rating still comes from the starters (all about D) at 4 players: docs/PLAYTEST.md.
import { spawn } from 'child_process';
import { cpus } from 'os';
import { writeFileSync } from 'fs';
import { MONSTER_CARDS } from '../src/game/cards/monsters.js';

const GAMES = Number(process.argv[2] ?? 40);
const GRADES = (process.argv[3] ?? 'D,C,B,A,S,SS').split(',');
const ONLY = process.argv[4] ?? 'all';
const PARALLEL = Math.max(1, Math.min(GRADES.length, cpus().length));

function runGrade(grade) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['tools/playtest.mjs', String(GAMES), ONLY, '4'], { env: { ...process.env, BOT: 'expert', TEAM_GRADE: grade } });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => {
      if (code) { reject(new Error(`grade ${grade}: exit ${code}\n${out.slice(-800)}`)); return; }
      // "| Werewolf | 4 | 31 | 9 | 0 | 0 | ..." -> name → wins
      const rows = {};
      for (const line of out.split('\n')) {
        const m = /^\| ([^|]+) \| 4 \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|/.exec(line);
        if (m) rows[m[1].trim()] = { win: +m[2], games: +m[2] + +m[3] + +m[4] + +m[5] };
      }
      const anomalies = /(\d+) anomalies/.exec(out)?.[1] ?? '?';
      resolve({ grade, rows, anomalies });
    });
  });
}

const t0 = Date.now();
const results = {};
const queue = [...GRADES];
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  for (let g = queue.shift(); g; g = queue.shift()) {
    const r = await runGrade(g);
    results[g] = r;
    console.error(`  ${g} done (${((Date.now() - t0) / 1000).toFixed(0)}s, ${r.anomalies} anomalies)`);
  }
}));

const monsters = MONSTER_CARDS.filter((c) => ONLY === 'all' || ONLY.split(',').includes(c.id));
const pct = (r) => (r ? Math.round((100 * r.win) / Math.max(1, r.games)) : null);
const head = `| Monster | ★ | ${GRADES.map((g) => `All ${g}`).join(' | ')} |\n|---|---|${GRADES.map(() => '---').join('|')}|`;
const body = monsters.map((c) => `| ${c.name} | ${'★'.repeat(c.stars)} | ${GRADES.map((g) => { const v = pct(results[g]?.rows[c.name]); return v === null ? '–' : `${v}%`; }).join(' | ')} |`).join('\n');
const table = `${head}\n${body}`;
console.log(table);

const date = new Date().toISOString().slice(0, 10);
// Only a full run (every monster, D to SS) replaces docs/BALANCE.md; a narrower one just prints.
if (ONLY !== 'all' || GRADES.join() !== 'D,C,B,A,S,SS' || process.env.TOC_GRADE || process.env.TOC_STAT) { console.error('(A partial run: docs/BALANCE.md left as it is.)'); process.exit(0); }
writeFileSync(new URL('../docs/BALANCE.md', import.meta.url), `# Monster balance by team grade

The protocol (\`node tools/balance.mjs [games] [grades] [monsters]\`): every monster against full 4-investigator teams
whose stats are all one grade, played by the expert bots. A ★ hunt saves D+ survivors, ★★ C+, ★★★ B+, ★★★★ A+ (now
and then S+), ★★★★★ SS (cards/survivors.js), so a campaign's team climbs this table as it wins.

Grade B is the cards as printed. The star rating comes from the starters at 4 players (docs/PLAYTEST.md); this table
shows how each monster holds up as the roster improves.

${date} · ${GAMES} games per cell (${GAMES * monsters.length * GRADES.length} games) · expert bots · 4 investigators

${table}

Anomalies (stuck or broken games): ${GRADES.map((g) => `${g} ${results[g]?.anomalies ?? '?'}`).join(', ')}.
`);
console.error(`Written to docs/BALANCE.md (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
