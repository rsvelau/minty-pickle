// The Incursion (docs/HOME_BASE_SPEC.md §7; designer, 2026-12-08 / 09): while the team is out, raiders may hit the
// base. A chance after every settled mission (decided: mostly random; nudged up by the last monster's stars and the
// missions since the last one, down a little by the Guard Post and the Situation Room, never by station levels; a
// pity timer). Everyone at home defends, played by bots; the raiders go for the Armory, grab an item and run.
//
// It is fought on the factory board (home/raid.js): by the player, after a mission, at the Home Base (profile.home.raid
// waits for it), or by bots on both sides (runIncursion: tests, tools/incursion.mjs, a raid left unfought).
//
// Raiders (decided): monsters from the investigations with plain "Kill" objectives (cards/monsters.js `raider: true`),
// only their health, toughness and dice (badge); their special rules are not used. They come in groups.
// Fortifications (decided): the perimeter and the Armory's door have health; every station level builds them.
// Unconsciousness (decided): a defender at Death's Door falls unconscious instead of dying; if every defender is
// unconscious, each has a 10% chance to die (revival is offered for Obols in the after-action report).
import { MONSTER_CARDS } from '../cards/monsters.js';
import { INCURSION, FORT, STATION_IDS } from './costs.js';
import { staffedAverage, assignmentOf } from './base.js';
import { newRaid, autoRaid, settleRaid, attackGrade, weaponBonus } from './raid.js';
import { incursionCut, omenSmaller, raidSynergies } from './synergies.js';

export const RAIDERS = MONSTER_CARDS.filter((c) => c.raider);

// The chance of an Incursion after this mission (0 in the first INCURSION.grace missions; 1 at the pity timer).
export function incursionChance(profile, stars = profile.home.lastStars ?? 1) {
  const home = profile.home, I = INCURSION;
  if (home.day < I.grace) return 0;
  if (home.sinceIncursion >= I.pity) return 1;
  const p = I.base + I.perStar * Math.max(1, stars | 0) + I.perMission * home.sinceIncursion
    - (I.guardCut[staffedAverage(home, profile.roster, 'guard')] ?? 0) - (I.situationCut[staffedAverage(home, profile.roster, 'situation')] ?? 0)
    - incursionCut(profile);   // Omen Reader, Drill Sergeant SS (home/synergies.js)
  return Math.max(I.min, Math.min(I.max, p));
}

// Who defends: everyone at home (not hunting, not in the TOC, not on a Dispatch run, not fallen). Armed from the
// start: the Watch and the Guard Post's staff, with their equipped piece.
export function defendersOf(profile) {
  return profile.roster.characters.filter((c) => {
    const a = assignmentOf(profile, c.id);
    return !['mission', 'toc', 'down'].includes(a) && a !== 'station:dispatch';
  }).map((c) => {
    const a = assignmentOf(profile, c.id);
    return { c, ready: a === 'watch' || a === 'station:guard' };
  });
}

// The raiding party (spec §7: picked by the last monster's stars and the defenders' Power): raiders up to those stars,
// their health (weighted by toughness) adding up to about what the defenders can deal in a few rounds (more rounds
// for a higher-star monster: INCURSION.holdRounds), 1 to 6 of them. Tuned with tools/incursion.mjs.
export function raidingParty(profile, stars, r) {
  const defs = defendersOf(profile);
  const perRound = defs.reduce((s, d) => s + Math.max(1, 5 + attackGrade(d.c) + weaponBonus(profile.home.equipped[d.c.id] ?? { cardId: 'baseball-bat' })), 0);
  let budget = Math.max(1, perRound) * (INCURSION.holdRounds[0] + INCURSION.holdRounds[1] * Math.max(1, Math.min(5, stars | 0)));
  const pool = RAIDERS.filter((m) => m.stars <= Math.max(1, stars | 0));
  const list = pool.length ? pool : RAIDERS.filter((m) => m.stars === 1);
  const weight = (m) => m.hp * (1 + (m.toughness ?? 0) / 4);
  const party = [];
  while (party.length < 6) {
    const fits = list.filter((m) => weight(m) <= budget);
    if (!fits.length) break;
    const m = fits[Math.min(fits.length - 1, Math.floor(r() * fits.length))];
    party.push(m.id);
    budget -= weight(m);
  }
  if (!party.length) party.push(list.slice().sort((a, b) => weight(a) - weight(b))[0].id);
  if (party.length > 1 && omenSmaller(profile)) party.pop();   // Omen Reader S, SS: one raider fewer
  return party;
}

// The fortifications' health: the perimeter from every station level, the Armory's door from the Armory's.
export function fortifications(home) {
  const levels = STATION_IDS.reduce((s, id) => s + (home.stations[id].damaged ? 0 : home.stations[id].level), 0);
  return { perimeter: FORT.base + FORT.perLevel * levels, door: FORT.door + FORT.doorPerArmory * home.stations.armory.level };
}

// The Incursion is fought on the factory board (home/raid.js, home/factory.js; designer, 2026-12-09). A raid for this
// profile: the defenders where their assignments put them, the party, the fortifications. `seed` makes it repeat.
export function startIncursion(profile, { stars = 1, seed = 1, raiders }) {
  const defenders = defendersOf(profile).map(({ c, ready }) => ({ c, ready, where: assignmentOf(profile, c.id) }));
  return newRaid({ defenders, party: raiders, fort: fortifications(profile.home), home: profile.home, seed, stars, syn: raidSynergies(profile) });
}
// Settle a raid fought on the board (by the player, or the bots) into the profile. Returns the report.
export const finishIncursion = (profile, raid) => settleRaid(profile, raid, profile.roster.characters);

// Play it out with bots on both sides. Mutates the profile (injuries, items, Obols, a damaged station, the fallen) and
// returns the report: { raiders: [ids], outcome: 'won' | 'partial' | 'lost', rounds, stolen: [cards], obolsLost,
// loot: { obols, scrap }, damaged, unconscious: [ids], died: [ids], lines }.
export function runIncursion(profile, { stars = 1, r = Math.random, raiders = null } = {}) {
  const party = raiders ?? raidingParty(profile, stars, r);
  const raid = startIncursion(profile, { stars, seed: Math.floor(r() * 2 ** 32), raiders: party });
  autoRaid(raid, profile.home);
  return finishIncursion(profile, raid);
}

// After a settled mission: roll for an Incursion and play it if it comes. Returns the report or null.
// `fight`: the player fights it on the board (the raid waits in profile.home.raid: { raiders, stars, seed }, and
// this returns { deferred: true, ... } with a warning line); otherwise the bots play it out at once.
export function maybeIncursion(profile, { stars = 1, r = Math.random, fight = false } = {}) {
  const p = incursionChance(profile, stars);
  profile.home.lastStars = Math.max(1, stars | 0);
  if (!(r() < p)) { profile.home.sinceIncursion++; return null; }
  if (fight) {
    const raid = { raiders: raidingParty(profile, stars, r), stars: Math.max(1, stars | 0), seed: Math.floor(r() * 2 ** 32) };
    profile.home.raid = raid;
    return { deferred: true, ...raid, lines: ['Raiders are at the gates of the base! Everyone at home must hold them off.'] };
  }
  return runIncursion(profile, { stars, r });
}
// A raid still waiting when it can't be fought (a new hunt is starting): the bots play it out. Returns the report.
export function resolveWaitingRaid(profile) {
  const w = profile.home?.raid;
  if (!w) return null;
  delete profile.home.raid;
  const raid = startIncursion(profile, w);
  autoRaid(raid, profile.home);
  return finishIncursion(profile, raid);
}
