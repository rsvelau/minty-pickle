// Home Base (docs/HOME_BASE_SPEC.md; designer, 2026-12-08 / 09): where the roster lives between missions. A rusted-out
// factory of station plots; characters staff stations for their benefits. Time passes one settled game at a time
// (a "day"): advanceDay() is called once per settled game (won, lost or abandoned).
//
// Pure data and pure functions (the caller passes a seeded 0..1 generator), kept on the profile (game/profile.js):
//   profile.home = {
//     version, day,                       day: settled games since the base was founded
//     stations: { <id>: { level, staff: [ids], renovating?, damaged? } },   (cards: costs.js STATIONS)
//     assign: { <character id>: 'watch' | 'station:<id>' | 'training' },   absent: Resting (the default)
//     rest: { <id>: games rested toward the Dormitory's next heal },
//     training: [{ id, stat, to, daysLeft }], runs: { <id>: days left on the Dispatch run },
//     treatments: [{ id, track }], cures: [{ id, quirk, daysLeft }],
//     tocSeats,                            seats bought at the Mechanic Shop (kept: TOC.md decision 10)
//     sinceIncursion, lastStars, incursions,
//     armory: [stacks], equipped: { <id>: item }, book: { <cardId>: day }, claimed: [milestone ids]   (gear.js)
//   }
//   character.trained = { <stat>: true }   at most 4 (the Training Yard)
//   character.quirksEver                    quirks gained in all (the Sanctuary's cure price)
// The mission team and the TOC are the game under way (profile.active): picking someone for a hunt takes them off
// their station or the Watch (beginGame: leaveForMission).
//
// Hard rule (spec §1): the pure game rules only see Home Base through a game's setup (setup.home, config.recipes,
// setup.toc): without a home every rule is as before, so playtests, balance runs and stars are unchanged.
import { GRADES, STATS } from '../cards/characters.js';
import { quirksOf } from '../cards/quirks.js';
import { RECIPE_BY_ID, learnRecipe, recipeName } from '../cards/recipes.js';
import { rollSynergies, synergyRng, hashText, SYNERGY_BY_ID } from '../cards/synergies.js';
import { STATIONS, STATION_IDS, RENOVATE_COST, UPGRADE_COST, UPGRADE_GRADE, GRADE_NUM, DORM_ROSTER, DORM_HEAL, SEATS_FOR_AVERAGE,
  SEAT_COST, TREAT_COST, TREAT_INSTANT_LEVEL, RECIPE_UNLOCK, BASIC_RECIPES, CURE_DAYS, cureCost, DISPATCH, TRAIN, TRAIN_MAX } from './costs.js';
import { homeGrade, upgradeCut, treatCost, usedFreeHeal, cureTerms, poacherQuality, poacherAlways, linimentTrainees, linimentWatch, hospiceEvery, hospiceFull, chaplainCount } from './synergies.js';

export const HOME_VERSION = 1;
const TRACKS = ['P', 'M', 'S'];
const gradeNum = (g) => GRADE_NUM[g] ?? -1;
export const atLeast = (g, min) => !min || (g != null && gradeNum(g) >= gradeNum(min));

// A new base: everything derelict but the Dormitory, the Armory, the Pawn Shop and the altar (decided).
export function newHome() {
  return {
    version: HOME_VERSION, day: 0,
    stations: Object.fromEntries(STATION_IDS.map((id) => [id, { level: STATIONS[id].start, staff: [] }])),
    assign: {}, rest: {}, training: [], runs: {}, treatments: [], cures: [],
    tocSeats: 0, sinceIncursion: 0, lastStars: 1, incursions: 0,
    armory: [], equipped: {}, book: {}, claimed: [], log: [],
  };
}

// A stored home, checked (anything missing comes from a new one).
export function readHome(stored) {
  const h = newHome();
  if (!stored || typeof stored !== 'object') return h;
  for (const k of Object.keys(h)) if (stored[k] !== undefined && typeof stored[k] === typeof h[k]) h[k] = JSON.parse(JSON.stringify(stored[k]));
  for (const id of STATION_IDS) {
    const s = stored.stations?.[id];
    h.stations[id] = { level: Math.max(0, Math.min(STATIONS[id].max, s?.level | 0)), staff: Array.isArray(s?.staff) ? s.staff.filter((x) => typeof x === 'string') : [],
      ...(s?.renovating ? { renovating: true } : {}), ...(s?.damaged ? { damaged: true } : {}) };
  }
  // The last after-action report (the Log tab), kept as it was.
  if (stored.lastReport && typeof stored.lastReport === 'object' && Array.isArray(stored.lastReport.lines)) h.lastReport = JSON.parse(JSON.stringify(stored.lastReport));
  // A raid waiting to be fought on the factory board (home/incursion.js maybeIncursion with fight).
  const w = stored.raid;
  if (w && Array.isArray(w.raiders) && w.raiders.every((id) => typeof id === 'string')) h.raid = { raiders: [...w.raiders], stars: Math.max(1, w.stars | 0), seed: w.seed >>> 0 };
  return h;
}

const note = (home, text) => { home.log = [...(home.log ?? []), { day: home.day, text }].slice(-40); return text; };
const findC = (roster, id) => roster.characters.find((c) => c.id === id) ?? null;

// --- stations ---------------------------------------------------------------------------------------------------
// Does it work? Level 1 and up, not damaged (an Incursion's loss: offline until repaired).
export const working = (home, sid) => (home.stations[sid]?.level ?? 0) >= 1 && !home.stations[sid]?.damaged;
export const slotsOf = (home, sid) => (STATIONS[sid].staffed ? (working(home, sid) ? home.stations[sid].level : 0) : 0);
// A character's grade for a station (the Guard Post: the better of Fighting and Marksmanship).
export function stationGrade(c, sid) {
  const stat = STATIONS[sid]?.stat;
  if (!stat || !c?.stats) return null;
  if (stat === 'guard') return gradeNum(c.stats.fighting) >= gradeNum(c.stats.marksmanship) ? c.stats.fighting : c.stats.marksmanship;
  return c.stats[stat] ?? 'E';
}
const staffOf = (home, roster, sid) => (home.stations[sid]?.staff ?? []).map((id) => findC(roster, id)).filter(Boolean);
// The staffed average (E0 ... SS6, round half up: spec §3), or null (no one staffed, or the station isn't working).
export function staffedAverage(home, roster, sid) {
  if (!working(home, sid)) return null;
  const staff = staffOf(home, roster, sid);
  if (!staff.length) return null;
  const avg = staff.reduce((s, c) => s + gradeNum(stationGrade(c, sid)), 0) / staff.length;
  return GRADES[Math.max(0, Math.min(6, Math.floor(avg + 0.5)))];
}
// The best staffed grade (the upgrade gate).
export function staffedBest(home, roster, sid) {
  const staff = staffOf(home, roster, sid);
  if (!staff.length) return null;
  return staff.map((c) => stationGrade(c, sid)).sort((a, b) => gradeNum(b) - gradeNum(a))[0];
}

// What it takes to raise a station a level: { ok, cost, error? } (level 0: renovate).
export function upgradeCheck(profile, sid) {
  const home = profile.home, st = home.stations[sid], card = STATIONS[sid];
  if (!card) return { ok: false, error: 'no such station' };
  if (st.renovating) return { ok: false, error: 'already being renovated (ready after the next hunt)' };
  if (st.damaged) return { ok: false, error: 'damaged: repair it first' };
  if (st.level >= card.max) return { ok: false, error: 'at its best' };
  if (st.level === 0) return RENOVATE_COST > profile.obols ? { ok: false, cost: RENOVATE_COST, error: `renovating takes ${RENOVATE_COST} Obols` } : { ok: true, cost: RENOVATE_COST, renovate: true };
  const to = st.level + 1;
  const base = UPGRADE_COST[sid]?.[to] ?? 0;
  const cost = base - upgradeCut(profile, base);   // Pit Crew (home/synergies.js)
  const need = card.stat ? UPGRADE_GRADE[to] : null;
  if (need && !atLeast(staffedBest(home, profile.roster, sid), need)) return { ok: false, cost, need, error: `needs someone staffed with ${need} or better` };
  if (cost > profile.obols) return { ok: false, cost, need, error: `takes ${cost} Obols (${profile.obols} in the purse)` };
  return { ok: true, cost, need };
}
// Renovate or upgrade. Returns { ok, error? }.
export function upgradeStation(profile, sid) {
  const chk = upgradeCheck(profile, sid);
  if (!chk.ok) return chk;
  profile.obols -= chk.cost;
  const st = profile.home.stations[sid];
  if (chk.renovate && homeGrade(profile, 'pit-crew')) { st.level = Math.max(1, st.level); note(profile.home, `Pit Crew: the ${STATIONS[sid].name} is renovated at once and working.`); }
  else if (chk.renovate) { st.renovating = true; note(profile.home, `The ${STATIONS[sid].name} is being renovated: ready after the next hunt.`); }
  else { st.level++; note(profile.home, `The ${STATIONS[sid].name} is upgraded to level ${st.level}.`); }
  return { ok: true };
}
// A damaged station back online.
export function repairStation(profile, sid, cost) {
  const st = profile.home.stations[sid];
  if (!st?.damaged) return { ok: false, error: 'not damaged' };
  if (cost > profile.obols) return { ok: false, error: `repairs take ${cost} Obols` };
  profile.obols -= cost;
  delete st.damaged;
  note(profile.home, `The ${STATIONS[sid].name} is repaired.`);
  return { ok: true };
}

// --- assignments (spec §1) -------------------------------------------------------------------------------------------
// 'rest' | 'watch' | 'station:<id>' | 'training' | 'mission' | 'toc' | 'down' (fallen, waiting on the after-action).
export function assignmentOf(profile, id) {
  const c = findC(profile.roster, id);
  if (!c) return null;
  if (c.down) return 'down';
  if (profile.active?.characters?.includes(id)) return 'mission';
  if (profile.active?.toc?.includes(id)) return 'toc';
  if (profile.operation?.squad?.includes(id)) return 'mission';   // away on an Operation (game/operation.js), between nights too
  return profile.home?.assign?.[id] ?? 'rest';
}
const unstaff = (home, id) => { for (const sid of STATION_IDS) home.stations[sid].staff = home.stations[sid].staff.filter((x) => x !== id); delete home.runs[id]; };
// Set a character's home assignment: 'rest' | 'watch' | 'station:<id>'. (Training: startTraining.) Returns { ok, error? }.
export function assign(profile, id, what) {
  const home = profile.home, c = findC(profile.roster, id);
  if (!c) return { ok: false, error: 'not on the roster' };
  if (c.down) return { ok: false, error: 'fallen: revive or bury first' };
  const now = assignmentOf(profile, id);
  if (now === 'mission' || now === 'toc') return { ok: false, error: 'away on the hunt' };
  if (now === 'training') return { ok: false, error: 'in the Training Yard' };
  if (what === 'rest' || what === 'watch') {
    unstaff(home, id);
    if (what === 'rest') delete home.assign[id]; else home.assign[id] = 'watch';
    return { ok: true };
  }
  const sid = /^station:(.+)$/.exec(what ?? '')?.[1];
  if (!sid || !STATIONS[sid]?.staffed) return { ok: false, error: 'no such station' };
  const st = home.stations[sid];
  if (st.staff.includes(id)) return { ok: true };
  if (st.staff.length >= slotsOf(home, sid)) return { ok: false, error: working(home, sid) ? `the ${STATIONS[sid].name} is full (${slotsOf(home, sid)})` : `the ${STATIONS[sid].name} isn't working` };
  unstaff(home, id);
  st.staff.push(id);
  home.assign[id] = `station:${sid}`;
  if (sid === 'dispatch') home.runs[id] = DISPATCH[st.level].days;
  return { ok: true };
}
// The hunt's team and the TOC leave their posts (spec §1: exactly one assignment each).
export function leaveForMission(profile, ids) {
  for (const id of ids) { unstaff(profile.home, id); delete profile.home.assign[id]; }
}
// A character leaves the roster (retired, buried): off every post and queue.
export function forget(home, id) {
  unstaff(home, id);
  delete home.assign[id]; delete home.rest[id]; delete home.equipped?.[id];
  home.training = home.training.filter((t) => t.id !== id);
  home.treatments = home.treatments.filter((t) => t.id !== id);
  home.cures = home.cures.filter((t) => t.id !== id);
}
// Busy at home in a way that keeps them off a hunt (training).
export const homeBusyWhy = (profile, id) => (profile.operation?.squad?.includes(id) ? 'away on an Operation'
  : profile.home?.assign?.[id] === 'training' ? 'in the Training Yard' : null);

// --- Dormitory (spec §4) -------------------------------------------------------------------------------------------
export const rosterMax = (home) => DORM_ROSTER[Math.max(1, home?.stations?.dorm?.level ?? 1)] ?? DORM_ROSTER[1];

// --- Mechanic Shop (spec §3.1) -----------------------------------------------------------------------------------------
// Seats the staffing allows now: min(engineers staffed, seatsForAverage(average)).
export function seatCap(home, roster) {
  const avg = staffedAverage(home, roster, 'shop');
  return Math.min(staffOf(home, roster, 'shop').length, SEATS_FOR_AVERAGE[avg] ?? 0, 4);
}
export function buySeat(profile) {
  const home = profile.home, n = home.tocSeats + 1;
  if (n > 4) return { ok: false, error: 'the van is full (4 seats)' };
  if (n > seatCap(home, profile.roster)) return { ok: false, error: 'the Mechanic Shop\'s engineers can\'t fit another seat (B average: 1, A: 2, S: 3, SS: 4; one engineer a seat)' };
  if (SEAT_COST[n] > profile.obols) return { ok: false, error: `seat ${n} takes ${SEAT_COST[n]} Obols` };
  profile.obols -= SEAT_COST[n];
  home.tocSeats = n;
  note(home, `A TOC seat is fitted in the van (${n}).`);
  return { ok: true };
}
// The +1 / +2 the shop gives `n` loadout cards (best first), by its staffed Engineering average (spec §3.1:
// B half +1 · A all +1 · S half +1 half +2 · SS all +2; "half" rounds up).
export function loadoutQualities(home, roster, n) {
  const g = staffedAverage(home, roster, 'shop');
  const half = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, k) => (g === 'B' ? (k < half ? 1 : 0) : g === 'A' ? 1 : g === 'S' ? (k < half ? 2 : 1) : g === 'SS' ? 2 : 0));
}

// --- Apothecary (spec §3.3) and Sanctuary (§3.2) -------------------------------------------------------------------
// The brews the Apothecary's staff teach: everyone on the hunt can use them, if their own Alchemy is up to it
// (designer, 2026-12-26). [{ id, by: [names] }]
export function taughtRecipes(home, roster) {
  if (!working(home, 'apothecary')) return [];
  const by = new Map();
  for (const c of staffOf(home, roster, 'apothecary')) for (const id of c.recipes ?? []) if (RECIPE_BY_ID[id]?.brew) by.set(id, [...(by.get(id) ?? []), c.name]);
  return [...by].map(([id, names]) => ({ id, by: names }));
}
// The recipes the next hunt has (config.recipes), on top of what its hunters know themselves.
export function unlockedRecipes(home, roster) {
  const lvl = working(home, 'apothecary') ? home.stations.apothecary.level : 0;
  const avg = staffedAverage(home, roster, 'apothecary');
  return [...BASIC_RECIPES, ...Object.entries(RECIPE_UNLOCK).filter(([, u]) => lvl >= u.level && atLeast(avg, u.grade)).map(([id]) => id), ...taughtRecipes(home, roster).map((t) => t.id)];
}
const treatStation = (track) => (track === 'S' ? 'sanctuary' : 'apothecary');
// Heal one injury tier for Obols (Physical, Mental: the Apothecary; Spiritual: the Sanctuary). It needs the station
// working and staffed. Levels 1-2: it takes at the next settled game; 3-4: at once.
export function treat(profile, id, track) {
  const home = profile.home, c = findC(profile.roster, id);
  if (!c || c.down) return { ok: false, error: 'not here to treat' };
  if (!TRACKS.includes(track)) return { ok: false, error: 'no such injury' };
  const sid = treatStation(track), st = home.stations[sid];
  if (!working(home, sid) || !st.staff.length) return { ok: false, error: `the ${STATIONS[sid].name} needs to be working and staffed` };
  const queued = home.treatments.filter((t) => t.id === id && t.track === track).length;
  if ((c.injuries?.[track] ?? 0) - queued <= 0) return { ok: false, error: 'nothing to heal there' };
  const cost = treatCost(profile, track, TREAT_COST[st.level]);   // Distillery (home/synergies.js)
  if (cost > profile.obols) return { ok: false, error: `takes ${cost} Obols` };
  profile.obols -= cost;
  usedFreeHeal(profile, cost);
  if (st.level >= TREAT_INSTANT_LEVEL) healTier(c, track, 1);
  else home.treatments.push({ id, track });
  return { ok: true, instant: st.level >= TREAT_INSTANT_LEVEL, cost };
}
function healTier(c, track, n) {
  if (!c.injuries) return;
  c.injuries[track] = Math.max(0, (c.injuries[track] ?? 0) - n);
  if (!TRACKS.some((t) => c.injuries[t] > 0)) delete c.injuries;
}
// Begin curing a quirk at the Sanctuary (the player picks which: helpful quirks exist). Obols now; it's gone after
// CURE_DAYS[level] settled games with the Sanctuary working and staffed.
export const quirksEver = (c) => Math.max(c?.quirksEver ?? 0, quirksOf(c).length);
export function startCure(profile, id, quirk) {
  const home = profile.home, c = findC(profile.roster, id);
  if (!c || !quirksOf(c).some((q) => q.id === quirk)) return { ok: false, error: 'they don\'t have that quirk' };
  if (quirksOf(c).find((q) => q.id === quirk)?.from === 'curse') return { ok: false, error: 'a curse: lift it from the card instead' };
  if (home.cures.some((x) => x.id === id && x.quirk === quirk)) return { ok: false, error: 'already being cured' };
  const st = home.stations.sanctuary;
  if (!working(home, 'sanctuary') || !st.staff.length) return { ok: false, error: 'the Sanctuary needs to be working and staffed' };
  const { cost, days } = cureTerms(profile, CURE_DAYS[st.level], cureCost(quirksEver(c)));   // Exorcist (home/synergies.js)
  if (cost > profile.obols) return { ok: false, error: `takes ${cost} Obols` };
  profile.obols -= cost;
  home.cures.push({ id, quirk, daysLeft: days });
  return { ok: true, cost };
}

// --- Training Yard (spec §6) -----------------------------------------------------------------------------------------
export const trainedCount = (c) => Object.keys(c?.trained ?? {}).length;
export function trainCheck(profile, id, stat) {
  const home = profile.home, c = findC(profile.roster, id);
  if (!c) return { ok: false, error: 'not on the roster' };
  if (!STATS.some((s) => s.id === stat)) return { ok: false, error: 'no such stat' };
  const now = assignmentOf(profile, id);
  if (['mission', 'toc', 'down', 'training'].includes(now)) return { ok: false, error: now === 'training' ? 'already training' : 'not here' };
  if (c.demoralized > 0) return { ok: false, error: 'Demoralized' };
  if (c.trained?.[stat]) return { ok: false, error: 'already raised once' };
  if (trainedCount(c) >= TRAIN_MAX) return { ok: false, error: `has raised ${TRAIN_MAX} stats already` };
  const g = c.stats?.[stat] ?? 'E';
  if (g === 'SS') return { ok: false, error: 'already SS' };
  const to = GRADES[gradeNum(g) + 1];
  const busy = home.training.length;
  if (busy >= (working(home, 'yard') ? home.stations.yard.level : 0)) return { ok: false, error: working(home, 'yard') ? 'the Training Yard is full' : 'the Training Yard isn\'t working' };
  const { days, obols } = TRAIN[to];
  if (obols > profile.obols) return { ok: false, to, days, obols, error: `takes ${obols} Obols` };
  return { ok: true, to, days, obols };
}
export function startTraining(profile, id, stat) {
  const chk = trainCheck(profile, id, stat);
  if (!chk.ok) return chk;
  profile.obols -= chk.obols;
  unstaff(profile.home, id);
  profile.home.assign[id] = 'training';
  profile.home.training.push({ id, stat, to: chk.to, daysLeft: chk.days });
  return chk;
}

// --- the day tick ------------------------------------------------------------------------------------------------------
// One settled game has passed. `played`: the hunters and the TOC (they don't rest). `r`: a 0..1 generator. `gear`
// (gear.js dayTick: identification and repairs, and Dispatch's found cards) is passed in to keep the files apart.
// Returns { lines: [text], obols, scrap, found: [cards] } (Obols and Scrap already added to the profile).
export function advanceDay(profile, { played = new Set(), r = Math.random, gear = null } = {}) {
  const home = profile.home, roster = profile.roster;
  home.day++;
  const lines = [], found = [];
  let obols = 0, scrap = 0;
  const say = (t) => lines.push(note(home, t));
  // Renovations finish.
  for (const sid of STATION_IDS) {
    const st = home.stations[sid];
    if (st.renovating) { delete st.renovating; st.level = Math.max(1, st.level); say(`The ${STATIONS[sid].name} is renovated and working.`); }
  }
  // Training.
  for (const t of [...home.training]) {
    const c = findC(roster, t.id);
    if (!c) { home.training = home.training.filter((x) => x !== t); continue; }
    if (--t.daysLeft > 0) continue;
    c.stats = { ...c.stats, [t.stat]: t.to };
    c.trained = { ...(c.trained ?? {}), [t.stat]: true };
    home.training = home.training.filter((x) => x !== t);
    delete home.assign[t.id];
    say(`${c.name} finishes training: ${STATS.find((s) => s.id === t.stat)?.label} ${t.to}.`);
    // Better at Alchemy: one more recipe.
    const learned = t.stat === 'alchemy' ? learnRecipe(c, synergyRng(hashText(`${c.id}:${home.day}:recipe`))) : null;
    if (learned) say(`${c.name} learns a recipe in training: ${recipeName(learned)}.`);
    // A pair newly at A or better rolls its synergy chance (once ever; cards/synergies.js).
    for (const g of rollSynergies(c, synergyRng(hashText(`${c.id}:${home.day}`)))) say(`${c.name} finds a synergy in training: ${SYNERGY_BY_ID[g.id].name} (${g.grade}).`);
  }
  // Dispatch runs.
  if (working(home, 'dispatch')) {
    const lv = DISPATCH[home.stations.dispatch.level];
    for (const id of home.stations.dispatch.staff) {
      const c = findC(roster, id);
      if (!c) continue;
      home.runs[id] = (home.runs[id] ?? lv.days) - 1;
      if (home.runs[id] > 0) continue;
      home.runs[id] = lv.days;
      const o = lv.obols + Math.max(0, gradeNum(c.stats?.speed) - 1);
      obols += o; scrap += lv.scrap;
      let what = `${o} Obols and ${lv.scrap} Scrap`;
      // Poacher (the runner's own synergy: home/synergies.js): the card at +1 / +2; from S, a run always brings one.
      if (poacherAlways(c) || r() < lv.item) { found.push({ from: 'dispatch', by: id, quality: poacherQuality(c) }); what += ' and a field card'; }
      if (r() < lv.injury) { c.injuries = { P: 0, M: 0, S: 0, ...(c.injuries ?? {}) }; c.injuries.P = Math.min(2, c.injuries.P + 1); what += ', hurt on the way (1 Physical tier)'; }
      say(`${c.name} is back from a Dispatch run: ${what}.`);
    }
  }
  // Queued treatments (Apothecary, Sanctuary at levels 1-2).
  for (const t of home.treatments) { const c = findC(roster, t.id); if (c) healTier(c, t.track, 1); }
  if (home.treatments.length) say(`The ${home.treatments.length === 1 ? 'treatment takes' : `${home.treatments.length} treatments take`}.`);
  home.treatments = [];
  // Cures (the Sanctuary working and staffed).
  if (working(home, 'sanctuary') && home.stations.sanctuary.staff.length) {
    for (const cu of [...home.cures]) {
      if (--cu.daysLeft > 0) continue;
      const c = findC(roster, cu.id);
      home.cures = home.cures.filter((x) => x !== cu);
      if (!c) continue;
      c.quirksEver = quirksEver(c);
      c.quirks = quirksOf(c).filter((q) => q.id !== cu.quirk);
      if (!c.quirks.length) delete c.quirks;
      say(`${c.name} is cured of a quirk at the Sanctuary.`);
    }
  }
  // Natural healing: only the Resting (decided 2026-12-09), at the Dormitory's rate.
  const heal = DORM_HEAL[home.stations.dorm.level] ?? DORM_HEAL[1];
  // Liniment (home/synergies.js): some trainees (SS: and the Watch) heal as the Resting do. Hospice: the Resting heal
  // one tier more every 2 games / every game; SS: the most hurt Resting character heals fully.
  let trainees = linimentTrainees(profile);
  const watchHeals = linimentWatch(profile), hEvery = hospiceEvery(profile);
  const resting = [];
  for (const c of roster.characters) {
    const a = assignmentOf(profile, c.id);
    const rests = a === 'rest' || (a === 'training' && trainees > 0 && c.injuries) || (a === 'watch' && watchHeals);
    if (played.has(c.id) || c.down || !rests) { delete home.rest[c.id]; continue; }
    if (!c.injuries) { delete home.rest[c.id]; continue; }
    if (a === 'training') { trainees--; say(`Liniment: ${c.name} heals while training.`); }
    if (a === 'rest') resting.push(c);
    home.rest[c.id] = (home.rest[c.id] ?? 0) + 1;
    if (hEvery && a === 'rest' && (home.day % hEvery === 0)) for (const t of TRACKS) healTier(c, t, 1);
    if (home.rest[c.id] < heal.every) continue;
    home.rest[c.id] = 0;
    for (const t of TRACKS) healTier(c, t, heal.tiers);
  }
  if (hospiceFull(profile)) {
    const worst = resting.filter((c) => c.injuries).sort((a, b) => TRACKS.reduce((s, t) => s + (b.injuries[t] ?? 0), 0) - TRACKS.reduce((s, t) => s + (a.injuries[t] ?? 0), 0))[0];
    if (worst) { delete worst.injuries; say(`Hospice: ${worst.name} is fully healed.`); }
  }
  // Chaplain: some Demoralized characters count down one game more (1 / 2 / all).
  let lift = chaplainCount(profile);
  for (const c of roster.characters) {
    if (lift <= 0) break;
    if (!(c.demoralized > 0)) continue;
    lift--;
    if (!--c.demoralized) delete c.demoralized;
    say(`Chaplain: ${c.name} ${c.demoralized ? 'takes heart' : 'is ready to hunt again'}.`);
  }
  // Field gear: the Library identifies, the shop repairs (gear.js).
  if (gear) lines.push(...gear(profile, r).map((t) => note(home, t)));
  profile.obols += obols;
  profile.scrap = (profile.scrap ?? 0) + scrap;
  return { lines, obols, scrap, found };
}

// Every character's quirk count, kept as they gain quirks (the Sanctuary's escalating price).
export function countQuirks(roster) {
  for (const c of roster.characters) { const n = quirksOf(c).filter((q) => q.from !== 'curse').length; if (n > (c.quirksEver ?? 0)) c.quirksEver = n; }
}

// A seeded 0..1 generator (mulberry32): Home Base's randomness comes from the game's seed, so a settlement repeats.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
