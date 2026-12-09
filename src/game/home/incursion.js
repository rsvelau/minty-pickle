// The Incursion (docs/HOME_BASE_SPEC.md §7; designer, 2026-12-08 / 09): while the team is out, raiders may hit the
// base. A chance after every settled mission (decided: mostly random; nudged up by the last monster's stars and the
// missions since the last one, down a little by the Guard Post and the Situation Room, never by station levels; a
// pity timer). Everyone at home defends, played by bots; the raiders go for the Armory, grab an item and run.
//
// v1 plays it out here as a deterministic, round-by-round fight on the base's layout in the abstract (the perimeter,
// the Armory's door, the Armory, the exit), not yet on a 3D factory board with tokens to watch: the defenders' bot is
// `defend` below, the raiders' `raid`. Same rules every time from the same seed, so it can be replayed and tested
// (tests/homeBase.test.js, tools/incursion.mjs).
//
// Raiders (decided): monsters from the investigations with plain "Kill" objectives (cards/monsters.js `raider: true`),
// only their health, toughness and dice (badge); their special rules are not used. They come in groups.
// Fortifications (decided): the perimeter and the Armory's door have health; every station level builds them.
// Unconsciousness (decided): a defender at Death's Door falls unconscious instead of dying; if every defender is
// unconscious, each has a 10% chance to die (revival is offered for Obols in the after-action report).
import { MONSTER_CARDS } from '../cards/monsters.js';
import { EQUIPMENT_BY_ID } from '../cards/equipment.js';
import { GRADE_MOD, powerLevel } from '../cards/characters.js';
import { DEATHS_DOOR } from '../cards/injuries.js';
import { INCURSION, FORT, STATIONS, STATION_IDS, RARITY_LADDER } from './costs.js';
import { staffedAverage, assignmentOf, working } from './base.js';
import { takeCard, stackKey, addCard, cardName, equippable, gearScore } from './gear.js';

export const RAIDERS = MONSTER_CARDS.filter((c) => c.raider);
const DEATH_CHANCE = 0.1;

// The chance of an Incursion after this mission (0 in the first INCURSION.grace missions; 1 at the pity timer).
export function incursionChance(profile, stars = profile.home.lastStars ?? 1) {
  const home = profile.home, I = INCURSION;
  if (home.day < I.grace) return 0;
  if (home.sinceIncursion >= I.pity) return 1;
  const p = I.base + I.perStar * Math.max(1, stars | 0) + I.perMission * home.sinceIncursion
    - (I.guardCut[staffedAverage(home, profile.roster, 'guard')] ?? 0) - (I.situationCut[staffedAverage(home, profile.roster, 'situation')] ?? 0);
  return Math.max(I.min, Math.min(I.max, p));
}

// Who defends: everyone at home (not hunting, not in the TOC, not on a Dispatch run, not fallen). Armed from the
// start: the Watch and the Guard Post's staff, with their equipped piece.
export function defendersOf(profile) {
  const home = profile.home;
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
  return party;
}

// The fortifications' health: the perimeter from every station level, the Armory's door from the Armory's.
export function fortifications(home) {
  const levels = STATION_IDS.reduce((s, id) => s + (home.stations[id].damaged ? 0 : home.stations[id].level), 0);
  return { perimeter: FORT.base + FORT.perLevel * levels, door: FORT.door + FORT.doorPerArmory * home.stations.armory.level };
}

const d6 = (r) => 1 + Math.floor(r() * 6);
const weaponBonus = (card) => (card ? RARITY_LADDER.indexOf(EQUIPMENT_BY_ID[card.cardId]?.rarity ?? 'common') + 2 + (card.quality | 0) : -1);
const attackGrade = (c) => Math.max(GRADE_MOD[c.stats?.fighting] ?? -3, GRADE_MOD[c.stats?.marksmanship] ?? -3);
const down = (d) => d.out;

// Play it out. Mutates the profile (injuries, items, Obols, a damaged station, the fallen) and returns the report:
// { raiders: [ids], outcome: 'won' | 'partial' | 'lost', rounds, stolen: [cards], obolsLost, loot: { obols, scrap },
//   damaged, unconscious: [ids], died: [ids], lines }.
export function runIncursion(profile, { stars = 1, r = Math.random, raiders = null } = {}) {
  const home = profile.home;
  const lines = [];
  const party = raiders ?? raidingParty(profile, stars, r);
  const foes = party.map((id, k) => { const m = MONSTER_CARDS.find((x) => x.id === id); return { k, id, name: m.name, hp: m.hp, tough: m.toughness ?? 0, dice: Math.max(1, m.badge ?? 1), at: 'outside', carrying: null, gone: false, dead: false }; });
  const defs = defendersOf(profile).map(({ c, ready }) => ({ c, ready, weapon: ready ? home.equipped[c.id] ?? null : null, out: false }));
  const fort = fortifications(home);
  lines.push(`Raiders at the gates: ${foes.map((f) => f.name).join(', ')}. ${defs.length ? `${defs.length} at home to hold them (${defs.map((d) => d.c.name).join(', ')}).` : 'No one is home.'}`);
  const stolen = [];
  let round = 0;
  // The defenders' bot: the unarmed run to the Armory first (their own piece, else a random one); then everyone
  // hits the raider nearest the Armory's loot (a carrier first, then the one inside, then at the door, then the wall).
  const defend = () => {
    for (const d of defs) {
      if (down(d)) continue;
      if (!d.ready) {
        d.ready = true;
        d.weapon = home.equipped[d.c.id] ?? null;
        if (!d.weapon) {
          const pool = home.armory.filter(equippable);
          if (pool.length) d.weapon = takeCard(home, stackKey(pool[Math.floor(r() * pool.length)])), d.grabbed = true;
        }
        continue;
      }
      const order = { escaping: 0, inside: 1, door: 2, outside: 3 };
      const target = foes.filter((f) => !f.dead && !f.gone).sort((a, b) => (order[a.at] - order[b.at]) || a.hp - b.hp)[0];
      if (!target) return;
      const hit = d6(r) + d6(r) + attackGrade(d.c) + weaponBonus(d.weapon) - target.tough - (target.at === 'outside' ? 1 : 0);
      if (hit > 0) {
        target.hp -= hit;
        if (target.hp <= 0) {
          target.dead = true;
          lines.push(`${d.c.name} brings down the ${target.name}${target.carrying ? `, and the ${cardName(target.carrying)} is recovered` : ''}.`);
          if (target.carrying) { addCard(home, target.carrying); target.carrying = null; }
        }
      }
    }
  };
  // The raiders' bot: break the perimeter, then the door; inside, grab an item and run; anyone in reach is mauled.
  const raid = () => {
    for (const f of foes) {
      if (f.dead || f.gone) continue;
      const blow = Array.from({ length: f.dice }, () => d6(r)).reduce((a, b) => a + b, 0);
      if (f.at === 'outside' && fort.perimeter <= 0) f.at = 'door';
      if (f.at === 'door' && fort.door <= 0) f.at = 'inside';
      if (f.at === 'outside') { fort.perimeter -= blow; if (fort.perimeter <= 0) { f.at = 'door'; lines.push(`The ${f.name} breaks through the perimeter.`); } continue; }
      const awake = defs.filter((d) => !down(d));
      // A raider in reach of a defender mauls one (a 5+ on any die: one tier on their Physical track).
      if (awake.length && blow >= 4 + f.dice) {
        const v = awake[Math.floor(r() * awake.length)];
        v.c.injuries = { P: 0, M: 0, S: 0, ...(v.c.injuries ?? {}) };
        v.c.injuries.P = Math.min(DEATHS_DOOR, v.c.injuries.P + 1);
        if (v.c.injuries.P >= DEATHS_DOOR) { v.out = true; lines.push(`${v.c.name} is knocked unconscious by the ${f.name}.`); }
      }
      if (f.at === 'door') { fort.door -= blow; if (fort.door <= 0) { f.at = 'inside'; lines.push(`The ${f.name} smashes into the Armory.`); } continue; }
      if (f.at === 'inside') {
        const pool = home.armory.filter((s) => s.count > 0).sort((a, b) => gearScore(b) - gearScore(a));
        if (pool.length) { f.carrying = takeCard(home, stackKey(pool[0])); lines.push(`The ${f.name} grabs the ${cardName(f.carrying)} and runs.`); }
        f.at = 'escaping'; f.run = 2; continue;
      }
      if (f.at === 'escaping' && --f.run <= 0) { f.gone = true; if (f.carrying) stolen.push(f.carrying); lines.push(`The ${f.name} escapes${f.carrying ? ` with the ${cardName(f.carrying)}` : ''}.`); }
    }
  };
  while (round < 30 && foes.some((f) => !f.dead && !f.gone) && defs.some((d) => !down(d))) { round++; defend(); raid(); }
  // Weapons grabbed from the Armory go back (those of the unconscious too).
  for (const d of defs) if (d.grabbed && d.weapon) addCard(home, d.weapon);
  const allOut = defs.length > 0 && defs.every(down) || !defs.length;
  const killed = foes.filter((f) => f.dead).length;
  // The rest of the raiders loot freely when no one is standing.
  if (allOut) {
    for (const f of foes) {
      if (f.dead || f.gone) continue;
      if (f.carrying) stolen.push(f.carrying);
      else { const pool = home.armory.filter((s) => s.count > 0).sort((a, b) => gearScore(b) - gearScore(a)); if (pool.length) stolen.push(takeCard(home, stackKey(pool[0]))); }
    }
  }
  const outcome = foes.every((f) => f.dead) ? 'won' : allOut ? 'lost' : 'partial';
  // Partial: at most INCURSION.stealCap items lost (the rest dropped on the way out).
  if (outcome === 'partial') while (stolen.length > INCURSION.stealCap) addCard(home, stolen.pop());
  const report = { raiders: party, outcome, rounds: round, stolen, obolsLost: 0, loot: { obols: 0, scrap: 0 }, damaged: null, unconscious: defs.filter(down).map((d) => d.c.id), died: [], lines };
  if (outcome === 'won') {
    const [lo, hi] = INCURSION.lootObols;
    report.loot = { obols: Math.min(hi, lo + party.length), scrap: killed * 2 };
    profile.obols += report.loot.obols; profile.scrap = (profile.scrap ?? 0) + report.loot.scrap;
    lines.push(`The base holds! Loot from the raiders: ${report.loot.obols} Obols and ${report.loot.scrap} Scrap.`);
  } else if (outcome === 'partial') {
    lines.push(`The raiders are driven off${stolen.length ? `, but they got away with ${stolen.map(cardName).join(', ')}` : ''}.`);
  } else {
    report.obolsLost = Math.floor(profile.obols * INCURSION.obolShare);
    profile.obols -= report.obolsLost;
    const targets = STATION_IDS.filter((id) => STATIONS[id].staffed && working(home, id));
    if (targets.length) { report.damaged = targets[Math.floor(r() * targets.length)]; home.stations[report.damaged].damaged = true; }
    lines.push(`The base falls. ${stolen.length ? `Stolen: ${stolen.map(cardName).join(', ')}. ` : ''}${report.obolsLost ? `${report.obolsLost} Obols taken. ` : ''}${report.damaged ? `The ${STATIONS[report.damaged].name} is damaged (offline until repaired).` : ''}`.trim());
    // Everyone unconscious: each has a 10% chance to die (revival for Obols in the after-action report).
    for (const d of defs) {
      if (r() < DEATH_CHANCE) { d.c.down = { game: null, monster: 'Incursion', at: new Date().toISOString() }; report.died.push(d.c.id); lines.push(`${d.c.name} doesn't wake up.`); }
    }
  }
  // The unconscious wake after it, carrying their injuries (at Death's Door, eased to just short of it).
  for (const d of defs) if (down(d) && !d.c.down && d.c.injuries?.P >= DEATHS_DOOR) d.c.injuries.P = DEATHS_DOOR - 1;
  home.sinceIncursion = 0;
  home.incursions = (home.incursions ?? 0) + 1;
  return report;
}

// After a settled mission: roll for an Incursion and play it if it comes. Returns the report or null.
export function maybeIncursion(profile, { stars = 1, r = Math.random } = {}) {
  const p = incursionChance(profile, stars);
  profile.home.lastStars = Math.max(1, stars | 0);
  if (!(r() < p)) { profile.home.sinceIncursion++; return null; }
  return runIncursion(profile, { stars, r });
}
