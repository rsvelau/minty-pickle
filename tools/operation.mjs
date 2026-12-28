// Operations, whole (game/operation.js; docs/OPERATIONS.md): each designed Operation of the ladder
// (cards/operations.js) played night after night by the expert bots, injuries and what they hold carried, the dead
// gone, through the real operation.js code (a profile, startOperation, beginNight, finishNight).
//
//   node tools/operation.mjs <runs> [operation ids | series ids | all] [team grade]
//   e.g. node tools/operation.mjs 20 starter          (the starter Operation, the four starters)
//        node tools/operation.mjs 20 C                (the C series, every stat at C)
//        node tools/operation.mjs 20 d3,d4 C          (two D Operations with a C team)
// The team: the four starters for the starter Operation, else four investigators with every stat at the series'
// grade (TEAM_GRADE= or the third argument overrides). No TOC. Reports completion, nights won, and on a completion:
// deaths and injury tiers carried home.
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { monsterAvailability } from '../src/game/objectives/scripts.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { newProfile } from '../src/game/profile.js';
import { registerRoster } from '../src/game/roster.js';
import { OPERATIONS, OPERATION_BY_ID, SERIES_BY_ID } from '../src/game/cards/operations.js';
import { startOperation, beginNight, finishNight } from '../src/game/operation.js';

const MAPS = {};
for (const f of ['hawthorn-bend', 'elderwood-manor', 'cape-lament']) {
  const map = JSON.parse(readFileSync(new URL(`../src/maps/${f}.json`, import.meta.url)));
  MAPS[map.meta.id] = { map, seeds: JSON.parse(readFileSync(new URL(`../src/maps/${f}.layouts.json`, import.meta.url))).seeds };
}
const RUNS = Number(process.argv[2] ?? 10);
const want = (process.argv[3] ?? 'all').split(',');
const OPS = OPERATIONS.filter((o) => want.includes('all') || want.includes(o.id) || want.includes(o.series));
const GRADE = (process.env.TEAM_GRADE ?? process.argv[4] ?? '').toUpperCase() || null;

let seedN = 1;
const rand = () => { seedN = (Math.imul(seedN, 1103515245) + 12345) >>> 0; return seedN / 2 ** 32; };
function boardFor(night) {
  const { map, seeds } = MAPS[night.map];
  for (let k = 0; k < 40; k++) {
    const dealt = mapWithLayout(map, seeds[Math.floor(rand() * seeds.length)]);
    const grid = dealt && gridFromMap(dealt).grid;
    if (grid && (night.kind !== 'cleanup' || monsterAvailability(grid).available.includes(night.monster))) return createBoard(grid);
  }
  return createBoard(gridFromMap(map).grid);
}
// What went wrong in the machinery, not the hunt: moves the rules turned down, nights that never ended, crashes.
const anomalies = new Map();
const odd = (what) => anomalies.set(what, (anomalies.get(what) ?? 0) + 1);
function playNight(board, setup) {
  const { state } = newGame(board, setup);
  const bot = makeBot(board, { expert: true });
  let fails = 0;
  for (let k = 0; k < 40000 && state.phase !== 'over' && state.round <= 60; k++) {
    const a = bot.act(publicState(state)) ?? { type: 'end', seat: state.cur };
    const r = applyAction(state, board, a);
    if (!r.ok) odd(`rejected ${a.type}: ${r.reason ?? r.error ?? '?'} (${state.mystery?.monster})`);
    if (!r.ok && a.type !== 'end') { if (++fails > 40) { fails = 0; } if (!applyAction(state, board, { type: 'end', seat: state.cur }).ok) break; }
  }
  if (state.phase !== 'over') odd(`unfinished night: round ${state.round}, ${state.phase} (${state.mystery?.monster}, seed ${setup.seed})`);
  return state;
}
function runOp(def, run) {
  const p = newProfile('Harness');
  p.ops.all = true;
  const grade = GRADE ?? (def.series === 'starter' ? null : SERIES_BY_ID[def.series].rank);
  if (grade) for (const c of p.roster.characters) c.stats = Object.fromEntries(Object.keys(c.stats).map((k) => [k, grade]));
  registerRoster(p.roster);
  startOperation(p, { opId: def.id, squad: p.roster.characters.map((c) => c.id) });
  const nights = [];
  let rec = null;
  for (let n = 0; n < def.nights.length && !rec; n++) {
    const op = p.operation;
    const hunters = op.squad.filter((x) => !op.dead.includes(x));
    const gameId = `h-${def.id}-${run}-${n}`;
    const night = beginNight(p, { hunters, toc: [] }, { gameId });
    const m = night.mission;
    const state = playNight(boardFor(m), { seed: (run * 7919 + n * 104729 + 17) >>> 0, scout: true, startMode: night.startMode,
      config: { players: hunters.length, ...night.config }, characters: night.characters, injuries: night.injuries, carry: night.carry, home: { gear: [] }, gameId });
    const card = MONSTER_BY_ID[state.mystery?.monster];
    const r = finishNight(p, state, { stars: card?.stars ?? 1, monster: card?.name ?? null, seed: run + 1 });
    nights.push({ won: !!state.won, monster: card?.id, dead: state.players.filter((x) => x.dead).length });
    if (r?.over) rec = r;
  }
  const done = rec?.record?.operation?.outcome === 'complete';
  const tiers = done ? p.roster.characters.reduce((t, c) => t + Object.values(c.injuries ?? {}).reduce((a, b) => a + b, 0), 0) : 0;
  return { done, won: nights.filter((x) => x.won).length, dead: done ? rec.record.fallen.length : null, tiers, nights };
}

console.log(`| Operation | Series | Nights | Team | Complete | Nights won (avg) | On completion: dead / tiers home | Lost on night |`);
console.log('|---|---|---|---|---|---|---|---|');
const t0 = Date.now();
for (const def of OPS) {
  const res = [];
  for (let run = 0; run < RUNS; run++) { seedN = (run + 1) * 2654435761 >>> 0; try { res.push(runOp(def, run)); } catch (e) { odd(`crash in ${def.id} run ${run}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } }
  const done = res.filter((r) => r.done);
  const lostOn = {};
  for (const r of res) if (!r.done) { const k = r.nights.length; const m = r.nights.at(-1)?.monster ?? '?'; lostOn[k] = (lostOn[k] ?? 0) + 1; void m; }
  const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-');
  console.log(`| ${def.name} (${def.id}) | ${def.series} | ${def.nights.length} | ${GRADE ?? (def.series === 'starter' ? 'starters' : SERIES_BY_ID[def.series].rank)} | ${done.length}/${RUNS} (${Math.round(100 * done.length / RUNS)}%) | ${avg(res.map((r) => r.won))} | ${avg(done.map((r) => r.dead))} / ${avg(done.map((r) => r.tiers))} | ${Object.entries(lostOn).map(([k, v]) => `${k}: ${v}`).join(', ') || '-'} |`);
}
console.log(`\n${OPS.length} Operations, ${RUNS} runs each (${Math.round((Date.now() - t0) / 1000)}s)`);
console.log(anomalies.size ? `Anomalies:\n${[...anomalies].map(([k, v]) => `- ${v}x ${k}`).join('\n')}` : 'No anomalies.');
