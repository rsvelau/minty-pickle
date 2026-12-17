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
import { MONSTER_CARDS, starLabel } from '../src/game/cards/monsters.js';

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
      // "| Werewolf | 4 | 31 | 9 | 2 | 0 | ..." (Win | Loss | Lost in the night | Undecided) -> name → wins. "Lost in the
      // night" counts games already among the others: not more games (2026-12-14: from 2026-12-10, when that column
      // came in, it was added to the count, so every rate with a game lost in the night came out low).
      // The cost of a win (designer, 2026-12-16: a bloody win is barely better than a loss) from the same row's last
      // columns: "| Clean wins | dead / tiers home / at Death's Door |" (averages over its wins).
      const rows = {};
      for (const line of out.split('\n')) {
        const m = /^\| ([^|]+) \| 4 \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|/.exec(line);
        if (!m) continue;
        const c = line.split('|').map((x) => x.trim());
        const [dead, tiers, doors] = (c[11] ?? '').split('/').map((x) => Number.parseFloat(x));
        rows[m[1].trim()] = { win: +m[2], games: +m[2] + +m[3] + +m[5], clean: Number.parseInt(c[10], 10) || 0, dead, tiers, doors };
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

const monsters = MONSTER_CARDS.filter((c) => !c.summonOnly && (ONLY === 'all' || ONLY.split(',').includes(c.id)));
const pct = (r) => (r ? Math.round((100 * r.win) / Math.max(1, r.games)) : null);
// Its rating by the designer's rule (2026-12-06): the lowest grade whose team wins 75% (D ★ … S ★★★★★, SS ☠).
const RATED = { D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6 };
const rated = (c) => { const g = GRADES.find((x) => (pct(results[x]?.rows[c.name]) ?? -1) >= 75); return g ? starLabel(RATED[g]) : 'beyond ☠'; };
const head = `| Monster | Card | ${GRADES.map((g) => `All ${g}`).join(' | ')} | By the rule |\n|---|---|${GRADES.map(() => '---').join('|')}|---|`;
const body = monsters.map((c) => `| ${c.name} | ${starLabel(c.stars)} | ${GRADES.map((g) => { const v = pct(results[g]?.rows[c.name]); return v === null ? '–' : `${v}%`; }).join(' | ')} | ${rated(c)} |`).join('\n');
const table = `${head}\n${body}`;
console.log(table);
// The cost of the wins, by grade (CLAUDE.md: report clean wins and the deaths / tiers / Death's Door per win beside
// every win table). Clean: no one dead and at most CLEAN_TIERS injury tiers carried home (default 4).
const costRow = (g) => {
  const rs = monsters.map((c) => results[g]?.rows[c.name]).filter(Boolean);
  const games = rs.reduce((a, r) => a + r.games, 0), wins = rs.reduce((a, r) => a + r.win, 0), clean = rs.reduce((a, r) => a + r.clean, 0);
  const per = (k) => (wins ? (rs.reduce((a, r) => a + (Number.isFinite(r[k]) ? r[k] * r.win : 0), 0) / wins).toFixed(2) : '–');
  return `| All ${g} | ${games ? Math.round((100 * wins) / games) : 0}% | ${games ? Math.round((100 * clean) / games) : 0}% | ${per('dead')} | ${per('tiers')} | ${per('doors')} |`;
};
const cost = `| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |\n|---|---|---|---|---|---|\n${GRADES.map(costRow).join('\n')}`;
console.log(`\n${cost}`);

const date = new Date().toISOString().slice(0, 10);
// Only a full run (every monster, D to SS) replaces docs/BALANCE.md; a narrower one just prints.
if (ONLY !== 'all' || GRADES.join() !== 'D,C,B,A,S,SS' || process.env.TOC_GRADE || process.env.TOC_STAT) { console.error('(A partial run: docs/BALANCE.md left as it is.)'); process.exit(0); }
writeFileSync(new URL('../docs/BALANCE.md', import.meta.url), `# Monster balance by team grade

The protocol (\`node tools/balance.mjs [games] [grades] [monsters]\`): every monster against full 4-investigator teams
whose stats are all one grade, played by the expert bots. A ★ hunt saves survivors about D, ★★ C, ★★★ B, ★★★★ A,
★★★★★ S, ☠ S with an SS (cards/survivors.js; slow, 2026-12-07), so a campaign's team climbs this table as it wins.

Grade B is the cards as printed.

**Star ratings (designer, 2026-12-06):** a monster's rating is the lowest team grade that wins **75%** of its games
(4 investigators, every stat at that grade, expert bots, no TOC): ★ all D, ★★ all C, ★★★ all B, ★★★★ all A,
★★★★★ all S, ☠ (1 Skull) all SS. "By the rule" below applies it to this run; "Card" is the rating the card carries
(the old rule's for most, until the designer re-rates them). With few games a cell a monster near 75% can land a
grade either side by chance.

${date} · ${GAMES} games per cell (${GAMES * monsters.length * GRADES.length} games) · expert bots · 4 investigators

${table}

The cost of the wins, every monster together (clean: no one dead and at most ${process.env.CLEAN_TIERS ?? 4} injury tiers carried home):

${cost}

Anomalies (stuck or broken games): ${GRADES.map((g) => `${g} ${results[g]?.anomalies ?? '?'}`).join(', ')}.
`);
console.error(`Written to docs/BALANCE.md (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
