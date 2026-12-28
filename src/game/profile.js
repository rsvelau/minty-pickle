// Profiles (designer, 2026-12-01): each is one campaign, from the four starters up. A profile holds its own roster
// (game/roster.js), a tally, the game it has under way and anything a finished game still asks of the player.
//
//   { version, id, name, created, updated,
//     roster,                       game/roster.js
//     tally: { games, wins, losses, abandoned },
//     obols,                        the purse: Obols, the game's currency, kept between games (designer, 2026-12-02)
//     active: { id, characters: [ids], toc?: [ids], monster? } | null,   the game being played (its saves carry
//                                   state.gameId); toc: who sits in the van (game/toc.js)
//     tocSeats,                     TOC seats the profile has (game/toc.js tocSeats: kept if the roster rank drops)
//     pending: { game, outcome, monster, stars, survivor?, fallen: [ids], earned: { carried, bonus, stolen? } } | null,
//                                   rewards and revivals not yet decided (shown before anything else)
//     settled: [game ids],          the last games settled (a save of one loaded again doesn't count twice)
//     home,                         Home Base (home/base.js; docs/HOME_BASE_SPEC.md): stations, assignments, the
//                                   Armory's field gear (home/gear.js); the roster's cap and the TOC's seats come from it
//     scrap,                        Scrap, the field gear currency (docs/FIELD_GEAR_SPEC.md §4)
//     tutorial,                     'pending' | 'done' | 'skipped' (game/tutorial.js; docs/TUTORIAL.md)
//     operation,                    the Operation under way (game/operation.js; docs/OPERATIONS.md) | null
//     ops: { done: { [id]: n } },   the Operations ladder (cards/operations.js): unlocks Operations and solo stars
//     seen }                        the cards met so far (game/collection.js): the Card viewer shows only those
// A settled game is a Home Base day (home/base.js advanceDay); a won hunt's pile waits in pending.pile (home/gear.js), and
// an Incursion's report in pending.incursion (home/incursion.js).
//
// Pure data; the app keeps profiles on the device (core/storage.js profiles, play/profileStore.js).
import { stolenObols } from './redMonarch.js';
import { rescuedCharacters } from './rescue.js';
import { tocSeats } from './toc.js';
import { newRoster, readRoster, settleGame, rewardSurvivor, reviveWithQuirk, layToRest, revivalCost, findInRoster, addToRoster, retire, DEMORALIZED_GAMES, REVIVED_MAX_TIER } from './roster.js';
import { newHome, readHome, rosterMax, advanceDay, leaveForMission, forget, countQuirks, seeded, unlockedRecipes } from './home/base.js';
import { spoilsFor } from './gremlin.js';
import { gearDay, loadoutFor, newPick, carriedOf, settleLoadout, receive, cardName } from './home/gear.js';
import { maybeIncursion, startIncursion, finishIncursion, resolveWaitingRaid } from './home/incursion.js';
import { EQUIPMENT_CARDS } from './cards/equipment.js';
import { reviveTerms, huntSynergies } from './home/synergies.js';
import { QUIRK_MAX } from './cards/quirks.js';
import { readTutorial } from './tutorial.js';
import { readSeen } from './collection.js';

// Version 2 (designer, 2026-12-08): Home Base. Older profiles are deleted, not migrated (docs/HOME_BASE_SPEC.md §1):
// readProfile refuses them, and the app clears them (play/profileStore.js).
export const PROFILE_VERSION = 2;
const SETTLED_KEEP = 50;

// The purse (designer, 2026-12-02): win, and every Obol your roster's investigators still hold at the end comes
// home (any colour: after a game they are just Obols), plus a bonus for the monster's stars. Lose, and none do.
export const STAR_BONUS = { 1: 0, 2: 5, 3: 10, 4: 15, 5: 20 };
export const starBonus = (stars) => STAR_BONUS[Math.max(1, Math.min(5, stars | 0))] ?? 0;

export const newGameId = () => `g-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export function newProfile(name = 'Player 1', { id, roster } = {}) {
  const now = new Date().toISOString();
  id ??= `prof-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;   // (the starters' recipes are dealt from it)
  const p = {
    version: PROFILE_VERSION,
    id,
    name: cleanName(name),
    created: now, updated: now,
    roster: roster ? readRoster(roster, id) : newRoster(id),
    tally: { games: 0, wins: 0, losses: 0, abandoned: 0 },
    obols: 0, scrap: 0,
    tocSeats: 0,
    home: newHome(),
    active: null, pending: null, settled: [],
    operation: null,       // an Operation under way (game/operation.js)
    ops: { done: {} },     // the Operations ladder's progress (cards/operations.js)
    seen: readSeen(null),  // the cards met so far: the collection (game/collection.js)
    tutorial: 'pending',   // a new profile is offered the tutorial (game/tutorial.js)
  };
  syncHome(p);
  return p;
}
// The roster's cap and the TOC's seats, from the base (after an upgrade, a purchase, a load).
export function syncHome(profile) {
  profile.roster.cap = rosterMax(profile.home);
  profile.tocSeats = tocSeats(profile);
  return profile;
}
// The TOC's seats (bought at the Mechanic Shop: home/base.js buySeat). Returns the count.
export function refreshSeats(profile) {
  return syncHome(profile).tocSeats;
}
export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Player';

// A stored profile, checked.
export function readProfile(stored) {
  if (!stored || typeof stored !== 'object' || typeof stored.id !== 'string') return null;
  if (stored.version !== PROFILE_VERSION) return null;   // from before Home Base: deleted (spec §1)
  const p = newProfile(stored.name, { id: stored.id, roster: stored.roster });
  p.created = stored.created ?? p.created;
  p.updated = stored.updated ?? p.updated;
  p.tally = { ...p.tally, ...(stored.tally ?? {}) };
  p.obols = Math.max(0, Number(stored.obols) | 0);
  p.active = stored.active && typeof stored.active.id === 'string' ? stored.active : null;
  p.pending = stored.pending && typeof stored.pending.game === 'string' ? stored.pending : null;
  p.settled = Array.isArray(stored.settled) ? stored.settled.slice(-SETTLED_KEEP) : [];
  p.scrap = Math.max(0, Number(stored.scrap) | 0);
  p.home = readHome(stored.home);
  p.tutorial = readTutorial(stored.tutorial);   // profiles from before the tutorial: done (never prompted)
  p.operation = stored.operation && typeof stored.operation.id === 'string' && Array.isArray(stored.operation.missions) ? stored.operation : null;
  p.ops = stored.ops && typeof stored.ops === 'object' ? { ...stored.ops, done: { ...(stored.ops.done ?? {}) } } : { done: {} };
  p.seen = readSeen(stored.seen);
  syncHome(p);
  return p;
}

// A game starts: it's the profile's game under way (one that was still under way is abandoned first: returns
// what settling it did, or null).
export function beginGame(profile, { id, characters, toc = [], monster = null }) {
  // A raid left waiting at the base: the bots play it out before anyone leaves (the shell asks to fight it first).
  if (profile.home?.raid) {
    const report = resolveWaitingRaid(profile);
    if (report) profile.home.lastReport = { lines: report.lines, incursion: report, unread: false };
  }
  let abandoned = null;
  if (profile.active && profile.active.id !== id) abandoned = abandonGame(profile);
  profile.active = { id, characters: [...characters].filter(Boolean), monster };
  const seated = [...toc].filter((t) => t && !profile.active.characters.includes(t));
  if (seated.length) profile.active.toc = seated;
  // Home Base: the hunters and the TOC leave their stations and the Watch (one assignment each: spec §1).
  if (profile.home) leaveForMission(profile, [...profile.active.characters, ...seated]);
  return abandoned;
}

// The game under way is given up: everyone hunting in it Demoralized (the TOC never is: it just counts as playing).
export function abandonGame(profile, players = null, { fight = false } = {}) {
  const a = profile.active;
  if (!a) return null;
  profile.active = null;
  if (profile.settled.includes(a.id)) return null;
  const out = settleGame(profile.roster, {
    id: a.id, outcome: 'abandoned', seated: a.toc ?? [], heal: !profile.home,
    players: players ?? a.characters.map((character) => ({ character, injuries: findInRoster(profile.roster, character)?.injuries })),
  });
  profile.tally.abandoned++;
  markSettled(profile, a.id);
  // A Home Base day all the same (the loadout comes home as it left; the pile is lost).
  const home = profile.home ? homeDay(profile, { played: [...a.characters, ...(a.toc ?? [])], stars: a.stars ?? 1, seed: hashId(a.id), fight }) : null;
  if (home?.incursion?.died?.length) {
    profile.pending = { game: a.id, outcome: 'abandoned', monster: null, stars: 0, survivor: null, rescued: [], fallen: [...home.incursion.died], earned: { carried: 0, bonus: 0 }, home };
  } else if (home && profile.home) profile.home.lastReport = home;
  return { ...out, characters: a.characters, home };
}
export const markSettled = (profile, id) => { profile.settled = [...profile.settled.filter((x) => x !== id), id].slice(-SETTLED_KEEP); };

// A finished game (state: the rules state at the end). Settles the roster, fills the purse, lines up the rescued (a win), and
// leaves the choices (pending) for the player. Returns the game's record (survivor, fallen, what the purse gained; it is
// also profile.pending while there is something to decide), or null (not this profile's game, or already settled).
// `stars`: the monster's stars; `seed`: for the survivor (default: random).
// `fight`: an Incursion after it waits for the player to fight it on the factory board (profile.home.raid; startRaid,
// endRaid); otherwise the bots play it out at once.
export function finishGame(profile, state, { stars = 1, monster = null, seed = (Math.random() * 2 ** 32) >>> 0, fight = false } = {}) {
  const id = state?.gameId;
  if (!id || profile.settled.includes(id)) return null;
  const outcome = state.won ? 'won' : 'lost';
  // Quirks gained in the game (a Resurrect) come home with the character (state.characters: their game copy).
  // (A Cursed piece's quirk stays on the card: from 'curse', home/gear.js.)
  const players = state.players.map((pl) => ({ character: pl.character, injuries: pl.injuries, dead: !!pl.dead,
    ...(Array.isArray(state.characters?.[pl.character]?.quirks) ? { quirks: state.characters[pl.character].quirks.filter((q) => q.from !== 'curse') } : {}) }));
  const { fallen } = settleGame(profile.roster, { id, outcome, monster, players, seated: state.toc?.members ?? [], heal: !profile.home });
  if (profile.active?.id === id) profile.active = null;
  profile.tally.games++;
  profile.tally[state.won ? 'wins' : 'losses']++;
  markSettled(profile, id);
  // Into the purse (a win only): the Obols this profile's investigators hold, and the stars' bonus.
  const carried = state.won ? state.players.filter((pl) => findInRoster(profile.roster, pl.character))
    .reduce((n, pl) => n + (pl.inventory?.obolcraft?.length ?? 0), 0) : 0;
  // The Red Monarch's Goblins that got away took 5 Obols each from the bonus (redMonarch.js).
  const stolen = state.won ? Math.min(starBonus(stars), stolenObols(state)) : 0;
  const bonus = state.won ? starBonus(stars) - stolen : 0;
  profile.obols += carried + bonus;
  const record = {
    game: id, outcome, monster, stars,
    // No survivor for a won hunt any more (designer, 2026-12-20): new investigators come only from the survivors
    // brought to the van in the game (rescue.js, a win only) and from the Operations ladder (cards/operations.js).
    survivor: null,
    rescued: rescuedCharacters(state, stars).filter((c) => !findInRoster(profile.roster, c.id)),
    fallen, earned: { carried, bonus, ...(stolen ? { stolen } : {}) },
  };
  // Home Base: the loadout comes home, a win's pile waits to be picked, a day passes (and maybe an Incursion).
  if (profile.home) {
    const r = seeded(seed ^ 0x5bd1e995);
    const lines = settleLoadout(profile, { outcome, players: state.players.map((pl) => ({ character: pl.character, dead: !!pl.dead })),
      held: heldLoadout(state) }, r);
    // The Gremlin (gremlin.js): on a win it leaves Broken spoils a rarity up, in the pile with the rest.
    if (state.won && state.home) record.pile = newPick(profile, [...state.home.found, ...spoilsFor(monster, r)], r, state.players.flatMap((pl) => carriedOf(pl.inventory?.equipment)));
    record.home = homeDay(profile, { played: [...state.players.map((pl) => pl.character), ...(state.toc?.members ?? [])], stars, r, fight });
    record.home.lines.unshift(...lines);
    if (record.home.lines.length) record.home.unread = true;   // shown in the after-action report, then closed
    if (record.home.incursion) record.incursion = record.home.incursion;
    record.fallen.push(...(record.home.incursion?.died ?? []));
  }
  profile.pending = record;
  tidyPending(profile);   // nothing to decide (a loss with no one fallen): nothing pending
  return record;
}

// The loadout keys still in someone's hands at the end of a game (rules.js giveLoadout: key = the owner's id).
// A piece the Gremlin jammed (gremlin.js: sabotaged) counts as not held: it comes home Broken.
export const heldLoadout = (state) => state.players.flatMap((pl) => (pl.inventory?.equipment ?? []).filter((it) => !it.sabotaged).map((it) => it.loadout).filter(Boolean));
export const hashId = (id) => [...String(id)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);

// A Home Base day after a settled game: the day tick (base.js advanceDay, with the Library and the shop: gear.js
// gearDay), Dispatch's finds into the Armory, and the Incursion roll. Returns { lines, obols, scrap, incursion? }.
// `days`: an Operation's nights (game/operation.js) are a day each at the base, with one Incursion roll at the end.
export function homeDay(profile, { played = [], stars = 1, r = null, seed = 1, fight = false, days = 1 }) {
  r ??= seeded(seed);
  resolveWaitingRaid(profile);   // (one left unfought from before: the bots have played it)
  countQuirks(profile.roster);
  const day = advanceDay(profile, { played: new Set(played), r, gear: gearDay });
  for (let k = 1; k < days; k++) {
    const more = advanceDay(profile, { played: new Set(played), r, gear: gearDay });
    day.lines.push(...more.lines); day.found.push(...more.found); day.obols += more.obols; day.scrap += more.scrap;
  }
  // A Dispatch runner's field card: a Common or Uncommon, through identification.
  for (let n = day.found.length; n > 0; n--) {
    const pool = EQUIPMENT_CARDS.filter((c) => ['common', 'uncommon'].includes(c.rarity ?? 'common'));
    const card = { cardId: pool[Math.floor(r() * pool.length)].id, quality: day.found[n - 1]?.quality ?? 0 };   // (Poacher)
    day.lines.push(`Dispatch brought home a ${cardName(card)}.`, ...receive(profile, card));
  }
  const incursion = maybeIncursion(profile, { stars, r, fight });
  if (incursion) day.lines.push(...incursion.lines);
  syncHome(profile);
  if (incursion?.deferred) return { lines: day.lines, obols: day.obols, scrap: day.scrap, raid: true };
  return { lines: day.lines, obols: day.obols, scrap: day.scrap, ...(incursion ? { incursion } : {}) };
}

// --- the Incursion on the factory board (home/raid.js; designer, 2026-12-09) ------------------------------------
// The raid waiting at the base (profile.home.raid), set up to be fought: a raid state for play/homeBoard.js, or null.
export function startRaid(profile) {
  const w = profile.home?.raid;
  return w ? startIncursion(profile, w) : null;
}
// The raid fought (raid.over): settle it. The fallen (10% each when the base falls) wait in the after-action screen
// for revival; the report becomes the base's latest. Returns the report.
export function endRaid(profile, raid) {
  if (!profile.home?.raid || !raid?.over) return null;
  delete profile.home.raid;
  const report = finishIncursion(profile, raid);
  syncHome(profile);
  const home = { lines: report.lines, incursion: report, unread: false };
  if (report.died.length) {
    if (profile.pending) { profile.pending.fallen.push(...report.died); profile.pending.incursion = report; }
    else profile.pending = { game: `raid-${profile.home.incursions}`, outcome: 'raid', monster: null, stars: 0, survivor: null, rescued: [], fallen: [...report.died], earned: { carried: 0, bonus: 0 }, home, incursion: report };
  }
  profile.home.lastReport = home;
  return report;
}

// An online game's end (server/room.js results), for this player (`you`: their public id in the room). Only their
// own investigators count. Their Armory pieces come home as from any hunt, and a win's pile is the same for everyone,
// each picking into their own Armory. The designer's online rules (2026-12-02): everyone on a winning team takes a copy of the
// same survivor; a player who dropped had a bot play their investigator, who is Demoralized afterwards and never
// dies for it (their wounds close to tier 2 if the bot's investigator fell). Returns the pending record, or null.
export function finishOnlineGame(profile, results, you) {
  const id = results?.gameId;
  if (!id || profile.settled.includes(id)) return null;
  const mine = (results.players ?? []).filter((p) => p.owner === you && findInRoster(profile.roster, p.character));
  if (!mine.length) return null;   // not one of ours in the game (watching): nothing to take home
  const players = mine.map((p) => (p.dropped
    ? { character: p.character, injuries: p.dead ? Object.fromEntries(Object.entries(p.injuries ?? {}).map(([t, v]) => [t, Math.min(v, REVIVED_MAX_TIER)])) : p.injuries, dead: false }
    : { character: p.character, injuries: p.injuries, dead: !!p.dead, ...(p.quirks?.length ? { quirks: withQuirks(findInRoster(profile.roster, p.character), p.quirks) } : {}) }));
  const outcome = results.won ? 'won' : 'lost';
  const van = results.toc?.owner === you ? results.toc.members : [];   // the host's TOC: a seat counts as playing
  const { fallen } = settleGame(profile.roster, { id, outcome, monster: results.monster, players, seated: van, heal: !profile.home });
  for (const p of mine) if (p.dropped) findInRoster(profile.roster, p.character).demoralized = DEMORALIZED_GAMES;
  profile.tally.games++;
  profile.tally[results.won ? 'wins' : 'losses']++;
  markSettled(profile, id);
  const carried = results.won ? mine.reduce((n, p) => n + (p.obols | 0), 0) : 0;
  const bonus = results.won ? starBonus(results.stars) : 0;
  profile.obols += carried + bonus;
  const survivor = null;   // no survivor for a won hunt (2026-12-20; finishGame)
  // The survivors the team saved: a copy each, taken or let go one by one, as after any won hunt.
  const rescued = (results.won ? results.rescued ?? [] : []).filter((c) => !findInRoster(profile.roster, c.id));
  const record = { game: id, outcome, monster: results.monster, stars: results.stars, survivor, rescued, fallen, earned: { carried, bonus }, online: true };
  if (profile.home) {
    const played = [...mine.map((p) => p.character), ...van];
    leaveForMission(profile, played);
    // Only the pieces that were in the game (a player who came back after a reload may have changed what's equipped).
    const geared = mine.filter((p) => p.gear && profile.home.equipped[p.character]?.cardId === p.gear.id);
    const lines = settleLoadout(profile, { outcome, wiped: results.players.every((p) => p.dead),
      players: geared.map((p) => ({ character: p.character, dead: !!p.dead && !p.dropped })),
      held: geared.filter((p) => p.gear.held).map((p) => p.character) }, seeded(hashId(id) ^ 0x5bd1e995));
    if (results.won && results.pile) record.pile = newPick(profile, results.pile.found, seeded(results.pile.seed), results.pile.carried);
    record.home = homeDay(profile, { played, stars: results.stars, seed: hashId(id), fight: true });
    record.home.lines.unshift(...lines);
    if (record.home.lines.length) record.home.unread = true;   // (as after any hunt)
    record.fallen.push(...(record.home.incursion?.died ?? []));
    if (record.home.incursion) record.incursion = record.home.incursion;
  }
  profile.pending = record;
  tidyPending(profile);
  return record;
}

// Their quirks with the ones gained tonight (a Resurrect's: none for a player who dropped, whose investigator never
// really died).
const withQuirks = (c, gained) => [...(c.quirks ?? []), ...gained.filter((q) => !(c.quirks ?? []).some((x) => x.id === q.id))].slice(0, QUIRK_MAX);

// What this profile's Home Base sends to an online night with these investigators (`hunters`, `toc`: roster ids; the
// server cleans it: server/investigator.js cleanHome): the hunters' Armory pieces, the Home Base synergies, and the
// recipes, all as they are once everyone going has left their station. The profile itself isn't touched.
export function onlineHome(profile, hunters, toc = []) {
  if (!profile.home) return null;
  const p = structuredClone(profile);
  leaveForMission(p, [...hunters, ...toc]);
  const away = new Set(p.operation?.squad ?? []);   // (out on an Operation: their piece is out there)
  return { gear: loadoutFor(p, hunters.filter((id) => !away.has(id))), synergies: huntSynergies(p), recipes: unlockedRecipes(p.home, p.roster) };
}

// Leaving an online game before its end (the menu's Leave): the investigators this player brought are Demoralized at
// once (a bot plays them on; the designer's rule for a dropped player). If the results reach this player later (they
// rejoin), finishOnlineGame settles the rest. `ids`: their roster ids.
export function leaveOnlineGame(profile, ids) {
  for (const id of ids) { const c = findInRoster(profile.roster, id); if (c) c.demoralized = DEMORALIZED_GAMES; }
}

// The survivor of the pending reward: take them on (retiring `retireId` first if the roster is full), or let
// them go. Returns { ok, error? }.
export function takeSurvivor(profile, { retireId = null, decline = false } = {}) {
  const p = profile.pending;
  if (!p?.survivor && p?.rescued?.length) p.survivor = p.rescued.shift();
  if (!p?.survivor) return { ok: false, error: 'no survivor waiting' };
  if (!decline) {
    if (retireId) { retire(profile.roster, retireId); if (profile.home) forget(profile.home, retireId); }
    const r = addToRoster(profile.roster, p.survivor);
    if (!r.ok) return r;
  }
  // Next: a survivor the team rescued, if any are waiting.
  p.survivor = p.rescued?.shift() ?? null;
  tidyPending(profile);
  refreshSeats(profile);   // a stronger roster may open a TOC seat
  return { ok: true };
}

// A fallen investigator: revived (if the Obols left cover their cost; they gain a quirk: `quirk` in the result,
// the card or null) or laid to rest.
export function decideFallen(profile, id, reviveThem, r = Math.random) {
  const p = profile.pending;
  if (!p?.fallen.includes(id)) return { ok: false, error: 'not waiting on a revival' };
  const c = findInRoster(profile.roster, id);
  if (reviveThem) {
    const { cost, maxTier } = reviveTerms(profile, revivalCost(c));   // Altar Keeper (home/synergies.js)
    if (cost > profile.obols) return { ok: false, error: `reviving ${c.name} takes ${cost} Obols (${profile.obols} in the purse)` };
    profile.obols -= cost;
    const { quirk } = reviveWithQuirk(profile.roster, id, r);
    if (maxTier !== null && c.injuries) { for (const t of ['P', 'M', 'S']) c.injuries[t] = Math.min(maxTier, c.injuries[t] ?? 0); if (!Object.values(c.injuries).some(Boolean)) delete c.injuries; }
    p.fallen = p.fallen.filter((x) => x !== id);
    tidyPending(profile);
    return { ok: true, quirk };
  }
  layToRest(profile.roster, id);
  if (profile.home) forget(profile.home, id);
  p.fallen = p.fallen.filter((x) => x !== id);
  tidyPending(profile);
  return { ok: true };
}
// Survivor joined and the fallen settled: all done. (The fallen come first: each laid to rest leaves a place.)
export function tidyPending(profile) {
  const p = profile.pending;
  if (p && !p.survivor && p.rescued?.length) p.survivor = p.rescued.shift();
  if (p && !p.survivor && !p.fallen.length && (!p.pile || p.pile.done) && !p.home?.unread) {
    if (profile.home && p.home) profile.home.lastReport = p.home;
    profile.pending = null;
  }
}
// Done with the after-action's pick (the pile's flips seen) and the base's report: close what's left.
export function closePile(profile) {
  const p = profile.pending;
  if (p?.pile) { p.pile.done = true; p.pile.rescue = false; }
  tidyPending(profile);
}
export function closeReport(profile) {
  const p = profile.pending;
  if (p?.home) p.home.unread = false;
  tidyPending(profile);
}
