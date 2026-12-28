// Operations (designer, 2026-12-20; docs/OPERATIONS.md): a campaign of several nights back to back, the same squad,
// no Home Base between them. A night is an Investigation (the usual game: find the monster, then survive or beat it)
// or a Cleanup (the monster is already known and it is already midnight: rules.js startMode 'midnight', the monster
// picked). The squad keeps what it holds from night to night (Equipment and Obols in hand) and its injuries too: there
// is no healing on an Operation. With TOC seats, the player picks every night who hunts and who sits in the van.
//
// Operations are designed, not dealt (cards/operations.js: the ladder, its unlocks and rewards; designer, 2026-12-20).
//
// profile.operation (game/profile.js; null when none is under way):
//   { id, opId (cards/operations.js), started: <home day>, squad: [ids], seats,
//     missions: [{ kind: 'investigation' | 'cleanup', map, monster?, gameId?, outcome?: 'won' | 'lost', fought?, stars? }],
//     at,                                 the night now (or next): an index into missions
//     night: <gameId> | null,             the night being played (profile.active is its game)
//     lineup: { hunters: [ids], toc: [ids] } | null,   the last night's split (the next one starts from it)
//     carry: { [id]: { injuries, equipment: [items], obolcraft: [obols] } },   what each squad member has now
//     dead: [ids], quirks: { [id]: [quirks] },
//     found: [{ id, quality }],           Equipment found on the nights won (the pile at the end, as one hunt's)
//     survivors: [characters],            brought to the van on the nights won (rescue.js; they join at the end)
//     bonus, stolen }                     the stars' Obols earned on the nights won
//
// profile.ops = { done: { [operation id]: completions } }: the ladder's progress. The first completion of an Operation
// saves a survivor (cards/operations.js rewardFor).
//
// The end (settleOperation): 'complete' (every night won), 'called-off' (the player brings the squad home between
// nights), 'failed' (a night lost) or 'abandoned' (given up in the middle of a night). It settles on the roster as one
// game, counts a Home Base day per night played (one Incursion roll), and leaves the after-action in profile.pending.
//
// Pure data, as profile.js.
import { MONSTER_CARDS, MONSTER_BY_ID, SKULL } from './cards/monsters.js';
import { OPERATION_BY_ID, rewardFor, opUnlocked } from './cards/operations.js';
import { generateSurvivor, TEMPLATES } from './cards/survivors.js';
import { powerLevel } from './cards/characters.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { rescuedCharacters } from './rescue.js';
import { stolenObols } from './redMonarch.js';
import { settleGame, findInRoster, DEMORALIZED_GAMES, REVIVED_MAX_TIER } from './roster.js';
import { seeded } from './home/base.js';
import { loadoutFor, settleLoadout, newPick, carriedOf } from './home/gear.js';
import { operationPicks } from './home/costs.js';
import { spoilsFor } from './gremlin.js';
import { starBonus, markSettled, hashId, homeDay, tidyPending, beginGame, refreshSeats } from './profile.js';

// Every night won: half the stars' Obols again, rounded up (Proposed: the reward for not going home in between).
export const COMPLETION_SHARE = 0.5;
export const MAX_HUNTERS = 4;

const TRACKS = ['P', 'M', 'S'];
const clone = (x) => JSON.parse(JSON.stringify(x));
const newOperationId = () => `op-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
export const missionName = (m) => (m.kind === 'cleanup' ? 'Cleanup' : 'Investigation');

// Monsters a Cleanup can be against: hunted (not summon-only), of these stars (0: any short of ☠), on this map.
export function cleanupMonsters(stars, available = null) {
  return MONSTER_CARDS.filter((c) => !c.summonOnly && (stars ? c.stars === stars : (c.stars ?? 1) < SKULL)
    && (!available || available.includes(c.id))).map((c) => c.id);
}

// An Armory piece as it goes into a hunter's hands (rules.js giveLoadout), with its curse kept on it for the nights.
function armoryItem(g) {
  const card = EQUIPMENT_BY_ID[g.id];
  const q = Math.max(0, Math.min(2, g.quality | 0));
  return { id: g.id, label: `${card?.name ?? g.id}${q ? ` +${q}` : ''}`, from: 'Armory', loadout: String(g.key ?? g.character),
    ...(q ? { quality: q } : {}), ...(g.curse ? { curse: g.curse } : {}) };
}
// An item at a night's end, as it is carried into the next: the card, its quality and its Armory key. What belongs to
// one night (spent once-a-night skills, an empty magazine, a build half done) is gone by the next: they reload in the
// van. A piece the Gremlin jammed (gremlin.js sabotaged) doesn't come along.
export function carriedItem(it) {
  if (!it || !EQUIPMENT_BY_ID[it.id] || it.sabotaged) return null;
  const card = EQUIPMENT_BY_ID[it.id];
  const q = Math.max(0, Math.min(2, it.quality | 0));
  return { id: it.id, label: it.loadout ? (it.label ?? card.name) : `${card.name}${q ? ` +${q}` : ''}`, from: it.loadout ? 'Armory' : 'Carried',
    ...(q ? { quality: q } : {}), ...(it.loadout ? { loadout: String(it.loadout) } : {}), ...(it.curse ? { curse: it.curse } : {}) };
}
const injuriesOf = (inj) => Object.fromEntries(TRACKS.map((t) => [t, Math.max(0, Math.min(3, inj?.[t] | 0))]));

// Start an Operation of the ladder (`opId`: cards/operations.js) with its squad (hunters and TOC together: everyone
// going in the van). Each squad member's Armory piece goes with them for the whole Operation. Returns the operation
// (also profile.operation), or { error }. (`missions`: the nights, for tests; default the Operation's own.)
export function startOperation(profile, { opId, squad, missions = null, id = newOperationId() }) {
  if (profile.operation) return { error: 'an Operation is already under way' };
  const def = OPERATION_BY_ID[opId];
  if (!def && !missions) return { error: 'no such Operation' };
  if (def && !opUnlocked(profile, opId)) return { error: 'not unlocked yet' };
  missions ??= def.nights;
  if (profile.active) return { error: 'a hunt is under way' };
  const ids = [...new Set(squad)].filter((x) => findInRoster(profile.roster, x));
  if (!ids.length) return { error: 'no one to send' };
  const seats = refreshSeats(profile);
  if (ids.length > MAX_HUNTERS + seats) return { error: `the van holds ${MAX_HUNTERS + seats}` };
  if (!Array.isArray(missions) || missions.length < 1) return { error: 'no nights planned' };
  const gear = loadoutFor(profile, ids);
  const carry = {};
  for (const x of ids) {
    const c = findInRoster(profile.roster, x);
    const g = gear.find((p) => p.character === x);
    carry[x] = { injuries: injuriesOf(c.injuries), equipment: g ? [armoryItem(g)] : [], obolcraft: [] };
  }
  profile.operation = {
    id, opId: def?.id ?? null, started: profile.home?.day ?? 0, squad: ids, seats,
    missions: clone(missions), at: 0, night: null, lineup: null,
    carry, dead: [], quirks: {}, found: [], survivors: [], bonus: 0, stolen: 0,
  };
  return profile.operation;
}

// Who can go out tonight: the squad, less the dead.
export const standing = (op) => op.squad.filter((x) => !op.dead.includes(x));
// The split the briefing starts from: last night's where it still holds, else the first standing up to four hunt and
// the rest fill the TOC's seats.
export function defaultLineup(op) {
  const up = standing(op);
  const last = op.lineup;
  let hunters = (last?.hunters ?? []).filter((x) => up.includes(x));
  let toc = (last?.toc ?? []).filter((x) => up.includes(x) && !hunters.includes(x)).slice(0, op.seats);
  for (const x of up) {
    if (hunters.includes(x) || toc.includes(x) || last?.bench?.includes(x)) continue;
    if (hunters.length < MAX_HUNTERS) hunters.push(x); else if (toc.length < op.seats) toc.push(x);
  }
  if (!hunters.length && toc.length) hunters = [toc.shift()];
  return { hunters, toc };
}
// A night's split, checked: 1-4 hunters, the TOC within its seats, everyone standing. Returns null or the reason.
export function lineupProblem(op, { hunters = [], toc = [] }) {
  const up = standing(op);
  if (!hunters.length) return 'someone has to go out';
  if (hunters.length > MAX_HUNTERS) return `at most ${MAX_HUNTERS} go out`;
  if (toc.length > op.seats) return `the van has ${op.seats} TOC seat${op.seats === 1 ? '' : 's'}`;
  if ([...hunters, ...toc].some((x) => !up.includes(x))) return 'only the squad\'s living can go';
  if (new Set([...hunters, ...toc]).size !== hunters.length + toc.length) return 'one job each';
  return null;
}

// Tonight's game: the setup pieces for play.reset (the shell adds Home Base's synergies and recipes, the seats and
// the map). Marks the night begun (profile.active). Returns { gameId, startMode, config, characters, injuries, toc,
// carry, mission } or { error }.
export function beginNight(profile, lineup, { gameId }) {
  const op = profile.operation;
  if (!op) return { error: 'no Operation under way' };
  const m = op.missions[op.at];
  if (!m || m.outcome) return { error: 'no night left' };
  const why = lineupProblem(op, lineup);
  if (why) return { error: why };
  const hunters = [...lineup.hunters], toc = [...(lineup.toc ?? [])];
  const bench = standing(op).filter((x) => !hunters.includes(x) && !toc.includes(x));
  op.lineup = { hunters, toc, bench };
  op.night = gameId;
  m.gameId = gameId;
  beginGame(profile, { id: gameId, characters: hunters, toc, monster: m.monster ?? null });
  return {
    gameId, mission: m,
    startMode: m.kind === 'cleanup' ? 'midnight' : 'standard',
    // An Investigation's monster is a secret of the Operation's stars; a Cleanup's is the one named from the start.
    config: m.kind === 'cleanup' ? { monster: 'mystery', monsterPick: m.monster } : { monster: 'mystery', monsterPick: 'random', monsterPool: 'all', monsterStars: m.stars | 0 },
    characters: hunters,
    injuries: hunters.map((x) => clone(op.carry[x].injuries)),
    toc: toc.map((x) => ({ character: x, injuries: clone(op.carry[x].injuries) })),
    carry: Object.fromEntries(hunters.map((x) => [x, { equipment: clone(op.carry[x].equipment), obolcraft: clone(op.carry[x].obolcraft) }])),
  };
}

// The game this profile's Operation is playing now (or null).
export const operationNight = (profile) => (profile.operation?.night && profile.operation.night === profile.active?.id ? profile.operation.missions[profile.operation.at] : null);
export const isOperationGame = (profile, gameId) => !!gameId && profile.operation?.missions.some((m) => m.gameId === gameId);

// A night of the Operation is over (state: the rules state at its end): carry what they hold and their wounds on,
// count the dead, save the night's survivor. A lost night ends the Operation ('failed'); the last night won ends it
// 'complete'. Returns { night, over: null | outcome, record? (the after-action, when over) }, or null (not this
// Operation's night, or already settled).
export function finishNight(profile, state, { stars = 1, monster = null, seed = (Math.random() * 2 ** 32) >>> 0 } = {}) {
  const op = profile.operation;
  const id = state?.gameId;
  if (!op || !id || op.night !== id || profile.settled.includes(id)) return null;
  const m = op.missions[op.at];
  const won = !!state.won;
  m.outcome = won ? 'won' : 'lost';
  m.fought = monster; m.stars = stars;
  for (const pl of state.players) {
    const x = pl.character;
    if (!op.carry[x]) continue;
    op.carry[x].injuries = injuriesOf(pl.injuries);
    op.carry[x].equipment = (pl.inventory?.equipment ?? []).map(carriedItem).filter(Boolean);
    op.carry[x].obolcraft = (pl.inventory?.obolcraft ?? []).map((o) => ({ type: o.type, at: o.at ?? 'Carried', turn: 0 }));
    if (pl.dead && !op.dead.includes(x)) op.dead.push(x);
    const q = state.characters?.[x]?.quirks;
    if (Array.isArray(q)) op.quirks[x] = q.filter((k) => k.from !== 'curse');
  }
  for (const x of state.toc?.members ?? []) if (op.carry[x] && state.toc.injuries?.[x]) op.carry[x].injuries = injuriesOf(state.toc.injuries[x]);
  if (profile.active?.id === id) profile.active = null;
  op.night = null;
  profile.tally.games++;
  profile.tally[won ? 'wins' : 'losses']++;
  markSettled(profile, id);
  if (won) {
    const stolen = Math.min(starBonus(stars), stolenObols(state));
    op.bonus += starBonus(stars) - stolen;
    op.stolen += stolen;
    if (state.home) op.found.push(...clone(state.home.found), ...spoilsFor(monster, seeded(seed ^ 0x2545f491)));
    // Those brought to the van (rescue.js). (An Operation's own survivor is its reward: rewardSurvivorFor.)
    op.survivors.push(...rescuedCharacters(state, stars).filter((c) => !findInRoster(profile.roster, c.id) && !op.survivors.some((s) => s.id === c.id)));
    op.at++;
  }
  const over = !won || !standing(op).length ? 'failed' : op.at >= op.missions.length ? 'complete' : null;
  return { night: m, over, ...(over ? { record: settleOperation(profile, over, { seed }) } : {}) };
}

// Bring the squad home between nights (called off): they keep what the nights won so far.
export function callOffOperation(profile, { seed } = {}) {
  const op = profile.operation;
  if (!op || op.night) return null;
  return settleOperation(profile, op.at >= op.missions.length ? 'complete' : 'called-off', { seed });
}
// Give the Operation up in the middle of a night (the menu's Abandon, or a new mission started over it): the night's
// hunters are Demoralized and its deaths don't stand (as any abandoned game: roster.js settleGame), and the Operation
// ends as a failure. `players`: [{ character, injuries, dead }] from the night's latest state (null: as it began).
export function abandonOperation(profile, players = null, { seed } = {}) {
  const op = profile.operation;
  if (!op) return null;
  const tonight = op.night ? op.lineup?.hunters ?? [] : [];
  for (const p of players ?? []) {
    if (!op.carry[p.character] || !tonight.includes(p.character)) continue;
    op.carry[p.character].injuries = Object.fromEntries(TRACKS.map((t) => [t, Math.min(p.dead ? REVIVED_MAX_TIER : 3, p.injuries?.[t] | 0)]));
  }
  if (op.night) {
    if (profile.active?.id === op.night) profile.active = null;
    markSettled(profile, op.night);
    profile.tally.abandoned++;
    op.night = null;
  }
  const record = settleOperation(profile, 'abandoned', { seed, demoralize: tonight });
  return record;
}

// The Operation's end, on the profile: one settlement for the whole squad. Returns the after-action record (also
// profile.pending while there is something to decide).
export function settleOperation(profile, outcome, { seed = (Math.random() * 2 ** 32) >>> 0, demoralize = [] } = {}) {
  const op = profile.operation;
  if (!op) return null;
  const kept = outcome === 'complete' || outcome === 'called-off';   // what they hold comes home (a failure loses it)
  const r = seeded((seed ^ hashId(op.id)) >>> 0);
  const players = op.squad.map((x) => ({ character: x, injuries: op.carry[x]?.injuries, dead: op.dead.includes(x), ...(op.quirks[x] ? { quirks: op.quirks[x] } : {}) }));
  const lastFought = [...op.missions].reverse().find((m) => m.fought)?.fought ?? null;
  const { fallen } = settleGame(profile.roster, { id: op.id, outcome: kept ? 'won' : 'lost', monster: lastFought, players, heal: !profile.home });
  for (const x of demoralize) { const c = findInRoster(profile.roster, x); if (c && !c.down) c.demoralized = DEMORALIZED_GAMES; }
  // The Obols: in hand at the end (any colour: after the Operation they are just Obols), the stars' bonus of every
  // night won, and on a complete one, half that bonus again.
  const carried = kept ? standing(op).reduce((n, x) => n + (op.carry[x]?.obolcraft?.length ?? 0), 0) : 0;
  const extra = outcome === 'complete' ? Math.ceil(op.bonus * COMPLETION_SHARE) : 0;
  profile.obols += carried + op.bonus + extra;
  const played = op.missions.filter((m) => m.outcome || m.gameId).length;
  const won = op.missions.filter((m) => m.outcome === 'won').length;
  const maxStars = Math.max(1, ...op.missions.map((m) => m.stars ?? 0));
  // The ladder (cards/operations.js): a completion counts; the first saves the Operation's survivor, first in line.
  const def = OPERATION_BY_ID[op.opId];
  let reward = null;
  if (outcome === 'complete' && def) {
    profile.ops = { ...(profile.ops ?? {}), done: { ...(profile.ops?.done ?? {}) } };
    const first = !profile.ops.done[def.id];
    profile.ops.done[def.id] = (profile.ops.done[def.id] ?? 0) + 1;
    if (first) { reward = rewardSurvivorFor(profile, def, seed); op.survivors.unshift(reward); }
  }
  const record = {
    game: op.id, outcome: kept ? 'won' : outcome === 'abandoned' ? 'abandoned' : 'lost', monster: lastFought, stars: maxStars,
    survivor: op.survivors[0] ?? null, rescued: op.survivors.slice(1), fallen,
    earned: { carried, bonus: op.bonus + extra, ...(op.stolen ? { stolen: op.stolen } : {}) },
    operation: { opId: op.opId, firstReward: !!reward, outcome, nights: op.missions.map((m) => ({ kind: m.kind, outcome: m.outcome ?? null, fought: m.fought ?? null, ...(m.monster ? { monster: m.monster } : {}) })), won, played: Math.max(1, played), extra },
  };
  if (profile.home) {
    const held = standing(op).flatMap((x) => op.carry[x]?.equipment ?? []).concat(op.dead.flatMap((x) => op.carry[x]?.equipment ?? []))
      .map((it) => it.loadout).filter(Boolean);
    const lines = settleLoadout(profile, { outcome: outcome === 'abandoned' ? 'lost' : kept ? 'won' : 'lost', players: op.squad.map((x) => ({ character: x, dead: op.dead.includes(x) })), held }, r);
    if (kept && op.found.length) record.pile = newPick(profile, op.found, r, op.squad.flatMap((x) => carriedOf(op.carry[x]?.equipment)), operationPicks(won, outcome === 'complete'));
    // Away the whole time: no healing, no Watch; a day at the base for every night played, one Incursion roll.
    record.home = homeDay(profile, { played: op.squad, stars: maxStars, r, days: Math.max(1, played), fight: true });
    record.home.lines.unshift(...lines);
    if (record.home.lines.length) record.home.unread = true;
    if (record.home.incursion) record.incursion = record.home.incursion;
    record.fallen.push(...(record.home.incursion?.died ?? []));
  }
  markSettled(profile, op.id);
  profile.operation = null;
  profile.pending = record;
  tidyPending(profile);
  return record;
}

// An Operation's first-completion survivor (cards/operations.js rewardFor): their Power in the reward's window, on a
// look the roster doesn't have where it can. The same seed gives the same survivor.
export function rewardSurvivorFor(profile, def, seed = 1) {
  const want = rewardFor(def);
  const have = new Set([...profile.roster.characters, ...profile.roster.graveyard].map((c) => c.template ?? c.model));
  const looks = TEMPLATES.filter((t) => !have.has(t.id));
  const pool = looks.length ? looks : TEMPLATES;
  let best = null;
  for (let k = 0; k < 200; k++) {
    const sd = (seed + k * 7919) >>> 0;
    const c = generateSurvivor(sd, want.stars, { template: pool[sd % pool.length].id, taken: have, power: want.power[0] + (k % (want.power[1] - want.power[0] + 1)) });
    const p = powerLevel(c);
    if (profile.roster.characters.some((x) => x.id === c.id)) continue;
    const off = p.score < want.power[0] ? want.power[0] - p.score : p.score > want.power[1] ? p.score - want.power[1] : 0;
    if (!best || off < best.off) best = { c, off };
    if (!off && p.rating === want.rating) { best = { c, off }; break; }
  }
  const c = best.c;
  c.survivor = { ...c.survivor, operation: def.id };
  return c;
}

// For the briefing: the nights as text.
export function nightLabel(m, k) {
  const card = m.monster ? MONSTER_BY_ID[m.monster] : null;
  return `Night ${k + 1}: ${missionName(m)}${card ? ` · ${card.name}` : ''}`;
}
