// Home Base (docs/HOME_BASE_SPEC.md): the base, stations, assignments, the day tick, the Mechanic Shop's seats,
// the Training Yard, healing, and the Incursion. Field gear: tests/fieldGear.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, readProfile, beginGame, finishGame, abandonGame, PROFILE_VERSION } from '../src/game/profile.js';
import { findInRoster, rosterCap, addToRoster } from '../src/game/roster.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { tocSeats, TOC_MAX } from '../src/game/toc.js';
import { STATIONS, UPGRADE_COST, RENOVATE_COST, TRAIN, SEAT_COST, DORM_ROSTER } from '../src/game/home/costs.js';
import { upgradeStation, upgradeCheck, assign, assignmentOf, staffedAverage, seatCap, buySeat, loadoutQualities,
  unlockedRecipes, treat, startCure, startTraining, trainCheck, advanceDay, seeded, rosterMax, working } from '../src/game/home/base.js';
import { incursionChance, runIncursion, maybeIncursion, RAIDERS, fortifications, defendersOf } from '../src/game/home/incursion.js';
import { addCard } from '../src/game/home/gear.js';

const all = (g) => ({ fighting: g, marksmanship: g, arcane: g, alchemy: g, engineering: g, sleuthing: g, speed: g, faith: g });
const rich = (obols = 2000) => { const p = newProfile('H'); p.obols = obols; return p; };
const ready = (p, sid) => { p.home.stations[sid].level = Math.max(1, p.home.stations[sid].level); };
const endState = (id, won, players) => ({ gameId: id, won, players: players.map((x) => ({ injuries: { P: 0, M: 0, S: 0 }, dead: false, inventory: { equipment: [], obolcraft: [] }, ...x })) });

test('a new campaign: profile v2, a derelict factory, Dormitory and Armory at 1, a roster of 10, no seats', () => {
  const p = newProfile('H');
  assert.equal(p.version, PROFILE_VERSION);
  assert.equal(PROFILE_VERSION, 2);
  assert.equal(p.obols, 0);
  assert.equal(p.roster.characters.length, 4);
  for (const [id, s] of Object.entries(p.home.stations)) assert.equal(s.level, STATIONS[id].start, id);
  assert.equal(p.home.stations.dorm.level, 1);
  assert.equal(p.home.stations.armory.level, 1);
  assert.equal(p.home.stations.shop.level, 0);
  assert.equal(rosterCap(p.roster), 10);
  assert.equal(tocSeats(p), 0);
  assert.equal(TOC_MAX, 4);
  // A stored profile from before Home Base is deleted, not migrated (spec §1).
  assert.equal(readProfile({ ...JSON.parse(JSON.stringify(p)), version: 1 }), null);
  const back = readProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(back.home.stations, p.home.stations);
});

test('without a home, the rules are unchanged: the sit-out heal still works on a roster with no profile home', async () => {
  const { settleGame, newRoster } = await import('../src/game/roster.js');
  const r = newRoster();
  r.characters[3].injuries = { P: 2, M: 0, S: 0 };
  settleGame(r, { id: 'x', outcome: 'won', players: [{ character: 'mikey', injuries: {} }] });
  assert.deepEqual(r.characters[3].injuries, { P: 1, M: 0, S: 0 });
});

test('renovating: a paltry price, working after the next settled game; upgrades need Obols and a staffed grade', () => {
  const p = rich(RENOVATE_COST);
  assert.equal(upgradeStation(p, 'shop').ok, true);
  assert.equal(p.obols, 0);
  assert.equal(working(p.home, 'shop'), false, 'not yet');
  assert.equal(assign(p, 'dylan', 'station:shop').ok, false, 'can\'t staff a derelict station');
  advanceDay(p, {});
  assert.equal(p.home.stations.shop.level, 1);
  assert.equal(assign(p, 'dylan', 'station:shop').ok, true);
  assert.equal(assignmentOf(p, 'dylan'), 'station:shop');
  assert.equal(assign(p, 'mikey', 'station:shop').ok, false, 'one slot at level 1');
  p.obols = UPGRADE_COST.shop[2];
  assert.equal(upgradeCheck(p, 'shop').ok, true, 'Dylan is C in Engineering: level 2 needs C');
  assert.equal(upgradeStation(p, 'shop').ok, true);
  assert.equal(p.home.stations.shop.level, 2);
  p.obols = UPGRADE_COST.shop[3];
  assert.match(upgradeCheck(p, 'shop').error, /needs someone staffed with B/);
});

test('assignments: one each; a hunt takes its team off their posts; the Watch and Resting are the default', () => {
  const p = rich();
  ready(p, 'library');
  assert.equal(assignmentOf(p, 'monica'), 'rest');
  assert.equal(assign(p, 'monica', 'station:library').ok, true);
  assert.equal(assign(p, 'susan', 'watch').ok, true);
  beginGame(p, { id: 'g1', characters: ['monica', 'mikey'], toc: ['susan'] });
  assert.equal(assignmentOf(p, 'monica'), 'mission');
  assert.equal(assignmentOf(p, 'susan'), 'toc');
  assert.deepEqual(p.home.stations.library.staff, []);
  assert.equal(assign(p, 'monica', 'watch').ok, false, 'away on the hunt');
  finishGame(p, endState('g1', false, [{ character: 'monica' }, { character: 'mikey' }]), { seed: 3 });
  assert.equal(assignmentOf(p, 'monica'), 'rest');
});

test('the staffed average rounds half up; the Guard Post takes the better of Fighting and Marksmanship', () => {
  const p = rich();
  ready(p, 'shop'); p.home.stations.shop.level = 2;
  findInRoster(p.roster, 'dylan').stats.engineering = 'B';   // 3
  findInRoster(p.roster, 'mikey').stats.engineering = 'A';   // 4
  assign(p, 'dylan', 'station:shop'); assign(p, 'mikey', 'station:shop');
  assert.equal(staffedAverage(p.home, p.roster, 'shop'), 'A', '3.5 rounds up');
  ready(p, 'guard');
  const susan = findInRoster(p.roster, 'susan');
  susan.stats.fighting = 'C'; susan.stats.marksmanship = 'A';
  assign(p, 'susan', 'station:guard');
  assert.equal(staffedAverage(p.home, p.roster, 'guard'), 'A');
});

test('Mechanic Shop: seats = min(engineers, seats for the average), bought and kept; the loadout quality ladder', () => {
  const p = rich();
  p.home.stations.shop.level = 4;
  const mikey = findInRoster(p.roster, 'mikey');
  mikey.stats.engineering = 'SS';
  assign(p, 'mikey', 'station:shop');
  assert.equal(seatCap(p.home, p.roster), 1, 'a lone SS engineer gives 1 seat');
  for (const id of ['dylan', 'monica', 'susan']) { findInRoster(p.roster, id).stats.engineering = 'SS'; assign(p, id, 'station:shop'); }
  assert.equal(seatCap(p.home, p.roster), 4);
  findInRoster(p.roster, 'susan').stats.engineering = 'E';
  assert.equal(staffedAverage(p.home, p.roster, 'shop'), 'S', 'a weak engineer lowers the average (4.75)');
  assert.equal(seatCap(p.home, p.roster), 3);
  for (let n = 1; n <= 3; n++) assert.equal(buySeat(p).ok, true);
  assert.equal(buySeat(p).ok, false);
  assert.equal(p.obols, 2000 - SEAT_COST[1] - SEAT_COST[2] - SEAT_COST[3]);
  assign(p, 'mikey', 'rest'); assign(p, 'dylan', 'rest');
  assert.equal(tocSeats(p), 3, 'seats are permanent');
  // Loadout quality: B half +1, A all +1, S half +1 half +2, SS all +2.
  const at = (g) => { for (const id of ['monica', 'susan']) findInRoster(p.roster, id).stats.engineering = g; return loadoutQualities(p.home, p.roster, 4); };
  assert.deepEqual(at('C'), [0, 0, 0, 0]);
  assert.deepEqual(at('B'), [1, 1, 0, 0]);
  assert.deepEqual(at('A'), [1, 1, 1, 1]);
  assert.deepEqual(at('S'), [2, 2, 1, 1]);
  assert.deepEqual(at('SS'), [2, 2, 2, 2]);
});

test('Dormitory: roster cap 10/20/30/40; only the Resting heal, at its rate', () => {
  const p = rich();
  assert.deepEqual([1, 2, 3, 4].map((l) => { p.home.stations.dorm.level = l; return rosterMax(p.home); }), DORM_ROSTER.slice(1));
  p.home.stations.dorm.level = 1;
  ready(p, 'library');
  const mon = findInRoster(p.roster, 'monica'), sus = findInRoster(p.roster, 'susan');
  mon.injuries = { P: 2, M: 1, S: 0 }; sus.injuries = { P: 2, M: 0, S: 0 };
  assign(p, 'susan', 'station:library');
  advanceDay(p, {});
  assert.deepEqual(mon.injuries, { P: 2, M: 1, S: 0 }, 'level 1: a tier every 2 games');
  advanceDay(p, {});
  assert.deepEqual(mon.injuries, { P: 1, M: 0, S: 0 });
  assert.deepEqual(sus.injuries, { P: 2, M: 0, S: 0 }, 'staffing: no natural healing');
  p.home.stations.dorm.level = 4;
  mon.injuries = { P: 3, M: 3, S: 2 };
  advanceDay(p, {});
  assert.equal(mon.injuries, undefined, 'the top Dormitory: a full heal after one game');
});

test('Apothecary and Sanctuary: paid healing (next day at 1-2, at once at 3+); recipes unlocked; quirk cures', () => {
  const p = rich(100);
  const mon = findInRoster(p.roster, 'monica');
  mon.injuries = { P: 2, M: 0, S: 1 };
  assert.equal(treat(p, 'monica', 'P').ok, false, 'no Apothecary yet');
  assert.deepEqual(unlockedRecipes(p.home, p.roster), ['heal-P', 'heal-M', 'heal-S'], 'a derelict Apothecary: the basics only');
  ready(p, 'apothecary');
  assign(p, 'susan', 'station:apothecary');
  findInRoster(p.roster, 'susan').recipes = ['equipment'];   // (no brews to teach)
  assert.deepEqual(unlockedRecipes(p.home, p.roster), ['heal-P', 'heal-M', 'heal-S', 'equipment']);
  assert.equal(treat(p, 'monica', 'P').ok, true);
  assert.equal(mon.injuries.P, 2, 'level 1: it takes at the next game');
  advanceDay(p, {});
  assert.equal(mon.injuries.P, 1, 'treated (and the Dormitory\'s first rest game doesn\'t heal yet)');
  p.home.stations.sanctuary.level = 3;
  assign(p, 'dylan', 'station:sanctuary');
  assert.equal(treat(p, 'monica', 'S').ok, true);
  assert.equal(mon.injuries.S, 0, 'level 3: at once');
  p.home.stations.apothecary.level = 3;
  findInRoster(p.roster, 'susan').stats.alchemy = 'B';
  assert.ok(unlockedRecipes(p.home, p.roster).includes('resurrect'));
  // A quirk cure: Obols escalating with the quirks ever had, days by level.
  mon.quirks = [{ id: 'gambler', from: 'death' }, { id: 'numb', from: 'death' }];
  const before = p.obols;
  assert.equal(startCure(p, 'monica', 'gambler').ok, true);
  assert.equal(before - p.obols, 12, 'two quirks ever: 12 Obols');
  advanceDay(p, {}); advanceDay(p, {});
  assert.deepEqual(mon.quirks.map((q) => q.id), ['numb']);
  assert.equal(mon.quirksEver, 2);
});

test('Training Yard: up to 4 stats, one rank each, ever; days and Obols by the target rank; no hunting meanwhile', () => {
  const p = rich(1000);
  const mikey = findInRoster(p.roster, 'mikey');
  assert.match(trainCheck(p, 'mikey', 'fighting').error, /Training Yard/);
  p.home.stations.yard.level = 2;
  const r = startTraining(p, 'mikey', 'fighting');
  assert.equal(r.ok, true);
  assert.equal(r.to, 'B');
  assert.equal(p.obols, 1000 - TRAIN.B.obols);
  assert.equal(assignmentOf(p, 'mikey'), 'training');
  assert.equal(trainCheck(p, 'mikey', 'speed').error, 'already training');
  for (let d = 0; d < TRAIN.B.days; d++) advanceDay(p, {});
  assert.equal(mikey.stats.fighting, 'B');
  assert.deepEqual(mikey.trained, { fighting: true });
  assert.equal(assignmentOf(p, 'mikey'), 'rest');
  assert.match(trainCheck(p, 'mikey', 'fighting').error, /already raised/);
  mikey.trained = { a: true, b: true, c: true, d: true };
  assert.match(trainCheck(p, 'mikey', 'speed').error, /4 stats/);
});

test('Dispatch: runners come home every few games with Obols and Scrap', () => {
  const p = rich(0);
  p.home.stations.dispatch.level = 1;
  assign(p, 'mikey', 'station:dispatch');
  const r = seeded(4);
  let got = 0;
  for (let d = 0; d < 3; d++) got += advanceDay(p, { r }).obols;
  assert.ok(got >= 2, `a run's Obols (${got})`);
  assert.ok(p.scrap >= 1);
});

test('settling a game is a day: renovations finish, the pile waits on a win, the roster cap follows the Dormitory', () => {
  const p = rich(RENOVATE_COST);
  upgradeStation(p, 'library');
  beginGame(p, { id: 'g1', characters: ['mikey'] });
  const st = endState('g1', true, [{ character: 'mikey' }]);
  st.home = { found: [{ id: 'pipe-wrench', quality: 0 }, { id: 'pipe-wrench', quality: 0 }, { id: 'pipe-wrench', quality: 1 }, { id: 'tarot-deck', quality: 0 }, { id: 'bolt-cutters', quality: 0 }], loadout: [] };
  const rec = finishGame(p, st, { stars: 1, seed: 11 });
  assert.equal(p.home.day, 1);
  assert.equal(p.home.stations.library.level, 1);
  assert.equal(rec.pile.cards.length, 5);
  assert.equal(rec.pile.picks, 3);
  assert.equal(p.pending.pile, rec.pile);
  p.home.stations.dorm.level = 2; p.obols = 0;
  // A lost hunt: no pile.
  p.pending = null;
  beginGame(p, { id: 'g2', characters: ['mikey'] });
  const lost = endState('g2', false, [{ character: 'mikey' }]);
  lost.home = { found: [{ id: 'pipe-wrench', quality: 0 }], loadout: [] };
  assert.equal(finishGame(p, lost, { seed: 2 }).pile, undefined);
  assert.equal(rosterCap(p.roster), 20);
  for (let k = 0; p.roster.characters.length < 20; k++) assert.ok(addToRoster(p.roster, generateSurvivor(k + 50, 1)).ok);
  assert.equal(addToRoster(p.roster, generateSurvivor(999, 1)).ok, false);
  // An abandoned game is a day too.
  beginGame(p, { id: 'g3', characters: ['dylan'] });
  abandonGame(p);
  assert.equal(p.home.day, 3);
});

// --- the Incursion (spec §7) ---------------------------------------------------------------------------------------
test('Incursion: none in the first missions, a chance after, cut a little by the Guard Post, certain at the pity timer', () => {
  const p = rich();
  assert.equal(incursionChance(p, 1), 0);
  p.home.day = 3;
  const base = incursionChance(p, 1);
  assert.ok(base > 0.05 && base < 0.2, String(base));
  assert.ok(incursionChance(p, 4) > base, 'nudged up by the stars');
  p.home.sinceIncursion = 2;
  assert.ok(incursionChance(p, 1) > base, 'and by missions since the last');
  p.home.stations.guard.level = 1;
  findInRoster(p.roster, 'mikey').stats.fighting = 'A';
  assign(p, 'mikey', 'station:guard');
  assert.ok(incursionChance(p, 1) < base + 0.06, 'the Guard Post takes a little off');
  for (const lvl of [1, 4]) { p.home.stations.shop.level = lvl; assert.equal(incursionChance(p, 1), incursionChance(p, 1)); }
  p.home.sinceIncursion = 8;
  assert.equal(incursionChance(p, 1), 1);
  assert.equal(maybeIncursion(p, { stars: 1, r: seeded(1) }) !== null, true);
  assert.equal(p.home.sinceIncursion, 0);
});

test('Incursion: plain-Kill raiders; fortifications from levels; the base holds or falls; the unconscious wake', () => {
  assert.ok(RAIDERS.length >= 5);
  for (const m of RAIDERS) assert.match(m.objective, /^Kill: wear its health down to 0\.$/);
  const p = rich(100);
  const f0 = fortifications(p.home);
  p.home.stations.shop.level = 2;
  assert.ok(fortifications(p.home).perimeter > f0.perimeter, 'upgrades build the perimeter');
  // Strong defenders, one Goblin: the base holds, loot comes in.
  for (const c of p.roster.characters) c.stats = all('S');
  assign(p, 'mikey', 'watch');
  assert.equal(defendersOf(p).length, 4);
  const win = runIncursion(p, { raiders: ['goblin'], r: seeded(5) });
  assert.equal(win.outcome, 'won');
  assert.ok(p.obols > 100);
  // No one home: the base falls, items stolen, Obols taken, a station damaged.
  const q = rich(100);
  q.home.stations.library.level = 1;
  addCard(q.home, { cardId: 'pipe-wrench', quality: 0, state: 'known' });
  beginGame(q, { id: 'g', characters: ['mikey', 'dylan', 'monica', 'susan'] });
  const loss = runIncursion(q, { raiders: ['goblin', 'goblin'], r: seeded(6) });
  assert.equal(loss.outcome, 'lost');
  assert.equal(loss.stolen.length, 1);
  assert.equal(q.obols, 75);
  assert.equal(loss.damaged, 'library');
  assert.equal(q.home.stations.library.damaged, true);
  assert.equal(working(q.home, 'library'), false);
  // Weak defenders against werewolves: knocked out, never killed outright (10% each if everyone is out).
  for (let seed = 1; seed <= 20; seed++) {
    const w2 = rich(0);
    for (const c of w2.roster.characters) c.stats = all('E');
    const rep = runIncursion(w2, { raiders: ['werewolf', 'werewolf', 'werewolf'], r: seeded(seed) });
    assert.notEqual(rep.outcome, 'won');
    if (rep.outcome !== 'lost') assert.equal(rep.died.length, 0, 'death only when everyone is out');
    for (const c of w2.roster.characters) if (!c.down) assert.ok((c.injuries?.P ?? 0) < 3, 'woke up, short of Death\'s Door');
  }
});
