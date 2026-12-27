// Playtests: whole games played by a simple bot, headless, on a built-in map,
// for every monster and team size, to find what breaks and how often the
// investigators win.
//
//   node tools/playtest.mjs [games per setup = 8] [monster ids, comma-separated] [team sizes = 1,2,3,4]
//   Follow streets is on, as in the game (STREETS=0 turns it off). LAYOUT=random: random marker layouts.
//   The seats are Mikey, Dylan, Monica and Susan, with their stats; STATS=0 plays everyone as grade B (as before);
//   STAT_ONLY=speed (or fighting,marksmanship...) keeps their grades in only those stats; LUCK=0 turns Luck off;
//   TEAM_GRADE=B seats four investigators with every stat at that grade (the balance protocol: tools/balance.mjs).
//   CARD='{"id":{...}}' overrides any card's numbers for the run (toughness, hp, badge, regenUnweak...).
//   SHAMBLER='{...}' overrides the Shambler's chase numbers (start, grow, splitAt, cap, burstAfter).
//   REPLAY=1 replays every game from its record and reports any that come out differently (game/replay.js).
//   TOC_GRADE=B: a TOC (game/toc.js) with every stat at that grade; TOC_STAT=speed:A,fighting:S sets single stats (on
//   top of TOC_GRADE, or alone). The TOC's members aren't seated: only their grades count.
//   CONFIG='{"equipmentFind":1}': any game setting (rules.js DEFAULT_CONFIG).
//   FROM=100: other games than the usual ones (every run plays the same seeds, so a second look at a number needs this).
//   TURNS=8: rounds before midnight (default: the game's own).
//   SURVIVORS=1 seats four survivors dealt for a 1★ fight (2…5 for more stars).
//   SYNERGY=tripwire:SS,profiler:A gives the hunt those synergies (every hunter, the TOC, Home Base: game/synergies.js);
//   GEAR=0:ranged gives seat 0 a random reloading projectile weapon (by seed); GEAR=0:compact-revolver gives seat 0 that Equipment at the start (on top of its own).
//   OVERWATCH=V1|V2|V3 picks Overwatch's leg-shot variant (synergies.js OVERWATCH_VARIANTS).
//   SYNERGY_SEAT=0 gives a forced field synergy to that hunter only; SYNERGIES=0 turns synergies off (survivor teams roll their own).
//   QUIRKS=jumpy,numb gives the seated investigators those quirks (cards/quirks.js); QUIRK_SEATS=1 only the first
//   n seats (default all four). QUIRK_FREE=1: quirks cost no Power (so no Luck), to measure the rule alone.
//
// The bot: before midnight it investigates the nearest markers; once the
// monster is known it follows the monster's objective script (collect,
// deliver, upgrade, cleanse, escape, hold, destroy) or hunts it; it uses any
// skill the Skills menu calls "Use now" on a monster (and heals when hurt),
// crafts heals from Obols, slots its best die to Defense when it is in danger,
// and says yes to investigating, reactions and sacrifices.
//
// Checks while it plays (anomalies): an exception; an action the bot expected
// to work failing over and over; no progress for many actions; a player or
// monster off the board, NaN health, health above its maximum.
import { appendFileSync, readFileSync } from 'fs';
import { makeBot } from '../src/game/bot.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { QUIRKS } from '../src/game/cards/quirks.js';
import { rollRecipes } from '../src/game/cards/recipes.js';
import { synergyRng, hashText } from '../src/game/cards/synergies.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { MONSTER_CARDS, MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { knownMonster } from '../src/game/objectives/scripts.js';
import { publicState } from '../src/game/mystery.js';
import { verifyReplay } from '../src/game/replay.js';

// TUNE='{"werewolf":{"toughness":3}}': try card changes in this run only (hp,
// toughness, badge...), to see what a balance change would do before making it.
if (process.env.TUNE) {
  const { MONSTER_BY_ID: CARDS } = await import('../src/game/cards/monsters.js');
  for (const [id, change] of Object.entries(JSON.parse(process.env.TUNE))) Object.assign(CARDS[id], change);
}
// SHAMBLER='{"grow":0.5,"burstAfter":12}': try other numbers on the Shambler's card (cards/monsters.js chase).
if (process.env.SHAMBLER) Object.assign(MONSTER_BY_ID.shambler.chase, JSON.parse(process.env.SHAMBLER));
// PACK=2: the night's monster brings 2 more of itself at the nearest road spaces (monsters.js spawnPack; a test hook).
// PACK_OFF='Death Gaze': abilities the extra ones don't have.
// CARD='{"lesser-rakshasa":{"toughness":2,"regenUnweak":4}}': try other numbers on any monster card (a test, not saved).
if (process.env.CARD) for (const [id, patch] of Object.entries(JSON.parse(process.env.CARD))) Object.assign(MONSTER_BY_ID[id], patch);
// MAP=elderwood-manor: play another built-in map (default Hawthorn Bend).
const MAP_NAME = process.env.MAP ?? 'hawthorn-bend';
const MAP = JSON.parse(readFileSync(new URL(`../src/maps/${MAP_NAME}.json`, import.meta.url)));
const GAMES = Number(process.argv[2] ?? 8);
const ONLY = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : null;
const FROM = Number(process.env.FROM ?? 0);
const SIZES = (process.argv[4] ?? '1,2,3,4').split(',').map(Number);
const MAX_ROUNDS = 60;
const TRACE = process.env.TRACE === '1';   // print every log line of each game
// BOT=expert: a team that knows every rule and plays to it (but not which monster was drawn).
const EXPERT = process.env.BOT === 'expert';

// --- the bot: src/game/bot.js ------------------------------------------------------

// SURVIVORS=1 (or 2…5): seat four survivors dealt for a fight of that many stars instead (cards/survivors.js),
// a fresh team each game.
function survivorTeam(seed) {
  return [0, 1, 2, 3].map((k) => {
    const c = generateSurvivor((seed * 131 + k * 7919) >>> 0, Number(process.env.SURVIVORS));
    CHARACTER_BY_ID[c.id] = c;
    return c.id;
  });
}
// The seats: the four characters. STAT_ONLY=speed,sleuthing keeps their real grades in just those stats
// (B in the rest), to see what each stat does to the game.
// TOC_GRADE / TOC_STAT: a stand-in TOC (rules.js newGame setup.tocGrades), or none. TOC_GRADE=same: the team's grade (TEAM_GRADE).
const TOC_GRADES = process.env.TOC_GRADE || process.env.TOC_STAT
  ? { ...(process.env.TOC_GRADE ? { all: (process.env.TOC_GRADE === 'same' ? process.env.TEAM_GRADE ?? 'B' : process.env.TOC_GRADE).toUpperCase() } : {}),
    ...Object.fromEntries((process.env.TOC_STAT ?? '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split(':'); return [k, v.toUpperCase()]; })) }
  : null;
// TEAM_GRADE=B: four investigators with every stat at that grade (E…SS): the balance protocol (tools/balance.mjs).
const SEATED = withQuirks((() => {
  const ids = ['mikey', 'dylan', 'monica', 'susan'];
  if (process.env.TEAM_GRADE) {
    const g = process.env.TEAM_GRADE.toUpperCase();
    return ids.map((id) => {
      const c = CHARACTER_BY_ID[id];
      // TEAM_STAT=sleuthing:S,speed:A overrides single stats (to find what a grade's stat does).
      const over = Object.fromEntries((process.env.TEAM_STAT ?? '').split(',').filter(Boolean).map((kv) => kv.split(':')));
      CHARACTER_BY_ID[`${id}-${g}`] = { ...c, id: `${id}-${g}`, stats: Object.fromEntries(Object.keys(c.stats).map((k) => [k, over[k] ?? g])) };
      return `${id}-${g}`;
    });
  }
  if (!process.env.STAT_ONLY) return ids;
  const only = process.env.STAT_ONLY.split(',');
  return ids.map((id) => {
    const c = CHARACTER_BY_ID[id];
    CHARACTER_BY_ID[`${id}-only`] = { ...c, id: `${id}-only`, stats: Object.fromEntries(Object.entries(c.stats).map(([k, g]) => [k, only.includes(k) ? g : 'B'])) };
    return `${id}-only`;
  });
})());
if (process.env.QUIRK_FREE === '1') for (const q of QUIRKS) q.power = 0;
// QUIRKS=a,b: the seated investigators (the first QUIRK_SEATS) carry those quirks.
function withQuirks(ids) {
  const qs = (process.env.QUIRKS ?? '').split(',').filter(Boolean);
  if (!qs.length) return ids;
  const n = Number(process.env.QUIRK_SEATS ?? ids.length);
  return ids.map((id, k) => {
    if (k >= n) return id;
    CHARACTER_BY_ID[`${id}-q`] = { ...CHARACTER_BY_ID[id], id: `${id}-q`, quirks: qs.map((q) => ({ id: q, from: 'death' })) };
    return `${id}-q`;
  });
}

// --- one game -------------------------------------------------------------------------
const RANGED = ['rock-salt-shotgun', 'dragons-breath-shotgun', 'compact-revolver', 'hunting-rifle', 'eccentric-crossbow', 'flare-gun', 'harpoon-gun', 'silver-bullets', 'brine-soaker', 'hunting-bow'];
const gearCount = new Map(), owCount = new Map();
function play(monster, players, seed) {
  // Each game deals the team their recipes afresh, by their Alchemy (cards/recipes.js). RECIPES_ALL=1: all their grade is up to.
  for (const id of SEATED) { const c = CHARACTER_BY_ID[id]; if (process.env.RECIPES_ALL === '1') delete c.recipes; else rollRecipes(c, synergyRng(hashText(`${seed}:${monster}:${id}`))); }
  // LAYOUT=random: each game on one of the map's random marker layouts (New game → Markers: Random).
  const seeds = process.env.LAYOUT === 'random' ? JSON.parse(readFileSync(new URL(`../src/maps/${MAP_NAME}.layouts.json`, import.meta.url))).seeds : null;
  const { grid } = gridFromMap(seeds ? mapWithLayout(MAP, seeds[seed % seeds.length]) : MAP);
  const board = createBoard(grid);
  // Follow streets off: the bot's walking distances don't know the road's lanes.
  const { state } = newGame(board, { seed, scout: true, ...(process.env.START === 'midnight' ? { startMode: 'midnight' } : {}), followStreets: process.env.STREETS !== "0", config: { players, monsterPick: monster, ...(process.env.TURNS ? { turnsToMidnight: Number(process.env.TURNS) } : {}), ...JSON.parse(process.env.CONFIG ?? '{}'), ...(process.env.PACK ? { pack: Number(process.env.PACK) } : {}), ...(process.env.PACK_OFF ? { packDisabled: process.env.PACK_OFF.split(',') } : {}), stats: process.env.STATS !== '0', ...(process.env.SYNERGIES === '0' ? { synergies: false } : {}), ...(process.env.SYNERGY_SEAT !== undefined ? { synergySeat: Number(process.env.SYNERGY_SEAT) } : {}), ...(process.env.OVERWATCH ? { overwatch: process.env.OVERWATCH } : {}), ...(process.env.SYNERGY ? { synergyForce: Object.fromEntries(process.env.SYNERGY.split(',').map((kv) => kv.split(':')).map(([k, g]) => [k, g || 'A'])) } : {}), luck: process.env.LUCK !== '0', ...(process.env.PLAY_DECK !== undefined ? { playDeck: Number(process.env.PLAY_DECK) } : {}), ...(process.env.EVENT_DECK !== undefined ? { eventDeck: Number(process.env.EVENT_DECK) } : {}) }, characters: process.env.SURVIVORS ? survivorTeam(seed) : SEATED, tocGrades: TOC_GRADES, ...(process.env.HOME_BASE === '1' ? { home: {} } : {}) });
  // GEAR=0:compact-revolver,1:hunting-bow gives those seats that Equipment at the start (on top of their own).
  // GEAR=0:ranged: a projectile weapon that reloads (what Overwatch fires), picked by the game's seed.
  for (const kv of (process.env.GEAR ?? '').split(',').filter(Boolean)) {
    const [seat, want] = kv.split(':');
    const id = want === 'ranged' ? RANGED[(((seed + 1) * 2654435761 + [...monster].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)) >>> 0) % RANGED.length] : want;
    state.players[Number(seat)]?.inventory.equipment.push({ id, label: id });
    if (want === 'ranged') gearCount.set(id, (gearCount.get(id) ?? 0) + 1);
  }
  if (process.env.SIGHT === '0') state.markerSight = false;   // every marker known (as before hidden markers)
  const bot = makeBot(board, { expert: EXPERT, trace: TRACE });
  state.fullLog = [];
  let seenN = state.logN ?? 0;
  const anomalies = [];
  let actions = 0, lastRound = state.round, sinceRound = 0, fails = 0;
  const note = (kind, text) => { if (anomalies.length < 6) anomalies.push({ kind, text, round: state.round, log: state.log.slice(0, 3) }); };
  try {
    while (state.phase !== 'over' && state.round <= MAX_ROUNDS && actions < 20000) {
      actions++;
      // The bot sees what the players see (as in the game: no hidden monster, no face-down cards).
      let a = bot.act(publicState(state));
      if (!a) a = { type: 'end', seat: state.cur };
      if (process.env.ACTS === '1') console.log('ACT', state.phase, state.players[state.cur].pos, JSON.stringify(a), state.options?.map((o) => o.i).join(','));
      let r = applyAction(state, board, a);
      if (!r.ok && process.env.ACTS === '1') console.log('FAIL', r.error);
      if (!r.ok && a.type !== 'end') {
        fails++;
        if (fails > 40) { note('stuck', `${a.type} keeps failing: ${r.error}`); fails = 0; }
        r = applyAction(state, board, { type: 'end', seat: state.cur });
        if (!r.ok) {
          // Something waits that the bot can't answer.
          note('blocked', `${state.phase}: can't end the turn (${r.error})`);
          break;
        }
      } else fails = 0;
      { const n = state.logN ?? 0; state.fullLog.push(...state.log.slice(0, Math.min(n - seenN, state.log.length)).reverse()); seenN = n; }
      // Invariants.
      for (const p of state.players) if (!(p.pos >= 0 && p.pos < grid.cells.length)) note('position', `${p.name} at ${p.pos}`);
      for (const m of state.monsters) {
        if (!(m.pos >= 0 && m.pos < grid.cells.length)) note('position', `${m.kind} at ${m.pos}`);
        if (m.hp !== null && m.hp !== undefined && (Number.isNaN(m.hp) || m.hp > (m.maxHp ?? Infinity))) note('health', `${m.kind} hp ${m.hp}/${m.maxHp}`);
      }
      if (state.round !== lastRound) { lastRound = state.round; sinceRound = 0; } else if (++sinceRound > 3000) { note('no progress', `phase ${state.phase} for 3000 actions`); break; }
    }
  } catch (err) {
    note('crash', String(err.stack ?? err).split('\n').slice(0, 3).join(' | '));
  }
  // Overwatch use (synergies.js): shots held, fired, leg shots.
  for (const l of state.fullLog ?? []) {
    if (l.includes(' is on Overwatch')) owCount.set('switched on', (owCount.get('switched on') ?? 0) + 1);
    if (l.startsWith('Overwatch: ')) owCount.set('fired', (owCount.get('fired') ?? 0) + 1);
    if (l.startsWith('The leg shot slows')) owCount.set('slowed', (owCount.get('slowed') ?? 0) + 1);
    if (l.startsWith('The leg shot stops')) owCount.set('stopped', (owCount.get('stopped') ?? 0) + 1);
  }
  // REPLAY=1: the game must replay to the same state from its record (game/replay.js), on a fresh board.
  if (process.env.REPLAY === '1') {
    const v = verifyReplay(createBoard(gridFromMap(seeds ? mapWithLayout(MAP, seeds[seed % seeds.length]) : MAP).grid), state);
    if (!v.ok) note('replay', v.error);
  }
  if (TRACE) console.log(state.fullLog.join('\n') + `\n=== END ${state.won ? 'win' : state.phase === 'over' ? 'loss' : 'undecided'} players=${state.players.length} round=${state.round} lair=${state.mystery?.spawnCell}`);
  const won = !!state.won;
  // EVENTS_OUT=file: one line a game, the Event cards drawn (for weighing them: bot.js EVENT_RISK).
  if (process.env.EVENTS_OUT) appendFileSync(process.env.EVENTS_OUT, JSON.stringify({ monster, won: won || state.players.some((p) => p.escaped), rounds: state.round, events: state.decks?.eventDiscard ?? [], rescues: (state.rescues ?? []).map((r) => r.status), tally: state.survivors ?? null }) + '\n');
  const escaped = state.players.filter((p) => p.escaped).length;
  // Damage that got through, by skill ("Hunting Rifle: Sniper Shots"), from the log.
  const skillDmg = {}, skillUses = {};
  for (const line of state.fullLog) {
    const u = /uses ([^:]+): ([^(.]+?)(?: \(|\.| on | at |$)/.exec(line);
    if (u) { const k = `${u[1].trim()}: ${u[2].trim()}`; skillUses[k] = (skillUses[k] ?? 0) + 1; }
    // A trap or hazard springing (Live Wire, Spring Snare...): counted as 'Sprung: <name>'.
    const t = /(Live Wire|Homemade Spring Snare|Tripwire Alarm|Rusty Bear Trap|Coil of Razor Wire|Deadfall Trap|Summoning Circle): the /.exec(line);
    if (t) { const k = `Sprung: ${t[1]}`; skillUses[k] = (skillUses[k] ?? 0) + 1; }
    const m = /uses ([^:]+): ([^(.]+?)(?: \(| on |\.).*?: (\d+) gets through/.exec(line);
    if (m) { const k = `${m[1].trim()}: ${m[2].trim()}`; skillDmg[k] = (skillDmg[k] ?? 0) + Number(m[3]); }
  }
  return {
    skillDmg, skillUses,
    result: won || escaped ? 'win' : state.phase === 'over' ? 'loss' : 'undecided',
    rounds: state.round, dead: state.players.filter((p) => p.dead).length,
    // The cost of the hunt (docs/MONSTER_DESIGN.md §1.4b, designer 2026-12-16): injury tiers the living carry home, and
    // how many of them are at Death's Door on some track.
    tiers: state.players.filter((p) => !p.dead).reduce((t, p) => t + Object.values(p.injuries ?? {}).reduce((a, v) => a + (v | 0), 0), 0),
    doors: state.players.filter((p) => !p.dead && Object.values(p.injuries ?? {}).some((v) => v >= 3)).length,
    // HOME_BASE=1 (docs/HOME_BASE_SPEC.md §10.4, FIELD_GEAR_SPEC.md §2): the purse a win brings home before the stars'
    // bonus (the Obols still held) and the Equipment cards the team collected (the pile).
    carried: state.players.reduce((n, p) => n + (p.inventory?.obolcraft?.length ?? 0), 0),
    found: state.home?.found?.length ?? 0,
    identified: !!state.mystery?.revealed || !!knownMonster(state),
    objective: !!state.objectiveDone,
    lostInNight: !!state.lostInNight,
    monsterHp: state.monsters[0] ? `${state.monsters[0].hp ?? '∞'}/${state.monsters[0].maxHp ?? '∞'}` : 'gone',
    // STATE_STATS=<prefix>: the game's own counters whose names start with it (e.g. erl: the Erlking's erlTaken...).
    counters: process.env.STATE_STATS ? Object.fromEntries(Object.entries(state).filter(([k, v]) => k.startsWith(process.env.STATE_STATS) && typeof v === 'number')) : {},
    anomalies,
  };
}

// --- all of them ---------------------------------------------------------------------
const ids = MONSTER_CARDS.filter((c) => !c.summonOnly).map((c) => c.id).filter((id) => !ONLY || ONLY.includes(id));
const rows = [];
const problems = [];
const skillTotals = {}, useTotals = {};
const t0 = Date.now();
for (const id of ids) {
  for (const n of SIZES) {
    const games = Array.from({ length: GAMES }, (_, k) => play(id, n, 1000 + (k + FROM) * 7919 + n * 31));
    const tally = (f) => games.filter(f).length;
    rows.push({
      monster: MONSTER_BY_ID[id].name, players: n,
      win: tally((x) => x.result === 'win'), loss: tally((x) => x.result === 'loss'), undecided: tally((x) => x.result === 'undecided'),
      rounds: (games.reduce((s, x) => s + x.rounds, 0) / games.length).toFixed(1),
      dead: (games.reduce((s, x) => s + x.dead, 0) / games.length).toFixed(1),
      objective: tally((x) => x.objective),
      night: tally((x) => x.lostInNight),
      // Wins only: deaths, injury tiers carried home, investigators at Death's Door; a clean win: no one dead and at most
      // CLEAN_TIERS (default 4: one a head) tiers carried home.
      cost: (() => {
        const w = games.filter((x) => x.result === 'win');
        const avg = (f) => (w.length ? (w.reduce((t, x) => t + f(x), 0) / w.length).toFixed(1) : '-');
        const clean = games.filter((x) => x.result === 'win' && !x.dead && x.tiers <= Number(process.env.CLEAN_TIERS ?? 4)).length;
        return { dead: avg((x) => x.dead), tiers: avg((x) => x.tiers), doors: avg((x) => x.doors), clean };
      })(),
      ...(process.env.HOME_BASE === '1' ? (() => {
        const w = games.filter((x) => x.result === 'win');
        const avg = (xs, f) => (xs.length ? (xs.reduce((s, x) => s + f(x), 0) / xs.length).toFixed(1) : '-');
        return { home: `carried on a win ${avg(w, (x) => x.carried)} · pile on a win ${avg(w, (x) => x.found)} · pile overall ${avg(games, (x) => x.found)}` };
      })() : {}),
    });
    for (const x of games) for (const [k, v] of Object.entries(x.skillDmg)) skillTotals[k] = (skillTotals[k] ?? 0) + v;
    for (const x of games) for (const [k, v] of Object.entries(x.skillUses)) useTotals[k] = (useTotals[k] ?? 0) + v;
    if (process.env.STATE_STATS) {
      const keys = [...new Set(games.flatMap((x) => Object.keys(x.counters)))].sort();
      console.log(`${id} ×${n} counters (avg a game): ${keys.map((k) => `${k} ${(games.reduce((t, x) => t + (x.counters[k] ?? 0), 0) / games.length).toFixed(2)}`).join(', ')}`);
    }
    games.forEach((x, k) => x.anomalies.forEach((an) => problems.push({ monster: id, players: n, game: k, ...an })));
  }
}
console.log(`| Monster | Team | Win | Loss | Lost in the night | Undecided | Avg rounds | Avg dead | Objective done | Clean wins | On a win: dead / tiers home / at Death's Door |`);
console.log(`|---|---|---|---|---|---|---|---|---|---|---|`);
for (const r of rows) console.log(`| ${r.monster} | ${r.players} | ${r.win} | ${r.loss} | ${r.night} | ${r.undecided} | ${r.rounds} | ${r.dead} | ${r.objective} | ${r.cost.clean} | ${r.cost.dead} / ${r.cost.tiers} / ${r.cost.doors} |${r.home ? ` ${r.home}` : ''}`);
const total = rows.reduce((a, r) => a + r.win, 0), all = rows.length * GAMES;
console.log(`\nWins: ${total} of ${all} (${Math.round((100 * total) / Math.max(1, all))}%)`);
console.log(`\nDamage through, by skill (top 12):`);
for (const [k, v] of Object.entries(skillTotals).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`- ${k}: ${v}`);
// Every skill: uses and damage through (for weighing single cards across grades).
console.log(`\nSkill uses (uses / damage through):`);
for (const [k, v] of Object.entries(useTotals).sort((a, b) => b[1] - a[1])) console.log(`* ${k}: ${v} / ${skillTotals[k] ?? 0}`);
if (owCount.size) console.log(`\nOverwatch: ${[...owCount].map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (gearCount.size) console.log(`Gear given: ${[...gearCount].map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`\n${problems.length} anomalies in ${rows.length * GAMES} games (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
const seen = new Set();
for (const p of problems) {
  const key = `${p.kind}:${p.text.slice(0, 60)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  console.log(`- [${p.kind}] ${p.monster} ×${p.players} game ${p.game}, round ${p.round}: ${p.text}\n    last log: ${p.log.join(' / ').slice(0, 300)}`);
}
