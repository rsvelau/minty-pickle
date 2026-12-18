// Synergies (cards/synergies.js, game/synergies.js, home/synergies.js; docs/SYNERGIES.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { SYNERGIES, SYNERGIES_BY_PAIR, SYNERGY_MAX, rollSynergies, synergyRng, synergiesOf, openPairs } from '../src/game/cards/synergies.js';
import { synergyActions, teamSynergies } from '../src/game/synergies.js';
import { monsterEnters } from '../src/game/eventPlay.js';
import { pingWait } from '../src/game/tocSkills.js';
import { powerLevel } from '../src/game/cards/characters.js';
import { newProfile } from '../src/game/profile.js';
import { addToRoster } from '../src/game/roster.js';
import { assign } from '../src/game/home/base.js';
import { homeGrade, huntSynergies, upgradeCut, treatCost, reviveTerms, incursionCut, raidSynergies } from '../src/game/home/synergies.js';
import { newRaid, endTurn } from '../src/game/home/raid.js';
import { RAIDERS } from '../src/game/home/incursion.js';

const all = (g) => ({ fighting: g, marksmanship: g, arcane: g, alchemy: g, engineering: g, sleuthing: g, speed: g, faith: g });
function setup(extra = {}, config = {}) {
  const g = new GridState(30, 10);
  for (let x = 0; x < 30; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (const x of [3, 9]) g.apply(g.index(x, 4), { area: 'outdoor', sub: 'street', marker: 'investigation' }, { silent: true });
  g.apply(g.index(29, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 7, config: { players: 2, monster: 'none', ...config }, characters: ['mikey', 'dylan'], ...extra });
  return { g, board, state, act: (a) => applyAction(state, board, { ...a, seat: state.cur }) };
}

test('the cards: two for each of the 28 pairs, in two different places; 19 field, 18 TOC, 19 Home Base', () => {
  assert.equal(SYNERGIES.length, 56);
  assert.equal(Object.keys(SYNERGIES_BY_PAIR).length, 28);
  for (const [pair, two] of Object.entries(SYNERGIES_BY_PAIR)) {
    assert.equal(two.length, 2, pair);
    assert.notEqual(two[0].place, two[1].place, pair);
  }
  const by = (p) => SYNERGIES.filter((s) => s.place === p).length;
  assert.deepEqual([by('field'), by('toc'), by('home')], [19, 18, 19]);
  for (const s of SYNERGIES.filter((x) => x.place === 'home')) assert.ok(s.post, s.id);
});

test('dealing: deterministic from the seed, at most three, never above the pair\'s lower grade, rolled once per pair', () => {
  const c = () => ({ id: 'x', stats: { ...all('A'), speed: 'SS', faith: 'S' } });
  const a = c(), b = c();
  rollSynergies(a, synergyRng(42));
  rollSynergies(b, synergyRng(42));
  assert.deepEqual(a.synergies, b.synergies);
  const sure = c();
  rollSynergies(sure, synergyRng(1), { chance: 1 });
  assert.equal(synergiesOf(sure).length, SYNERGY_MAX);
  for (const x of synergiesOf(sure)) {
    const [s1, s2] = SYNERGIES.find((s) => s.id === x.id).pair;
    const low = ['A', 'S', 'SS'].indexOf(sure.stats[s1]) < ['A', 'S', 'SS'].indexOf(sure.stats[s2]) ? sure.stats[s1] : sure.stats[s2];
    assert.ok(['A', 'S', 'SS'].indexOf(x.grade) <= ['A', 'S', 'SS'].indexOf(low), `${x.id} ${x.grade} > ${low}`);
  }
  assert.equal(openPairs(sure).length, 0, 'every pair rolled');
  assert.equal(rollSynergies(sure, synergyRng(9), { chance: 1 }).length, 0, 'no second roll');
  const low = { id: 'y', stats: all('B') };
  rollSynergies(low, synergyRng(3), { chance: 1 });
  assert.equal(synergiesOf(low).length, 0, 'below A: none');
});

test('Power Level counts synergies', () => {
  const c = { id: 'p', stats: all('B') };
  const before = powerLevel(c).score;
  c.synergies = [{ id: 'scout-ahead', grade: 'SS' }, { id: 'profiler', grade: 'A' }];
  const p = powerLevel(c);
  assert.ok(p.parts.synergies > 0);
  assert.equal(p.score, before + p.parts.synergies);
});

test('off: config.synergies false, or stats off, and no synergy acts', () => {
  const { state, board } = setup({}, { synergies: false, synergyForce: { tripwire: 'SS' } });
  assert.deepEqual(synergyActions(state, board, state.players[0]), []);
  assert.deepEqual(teamSynergies(state), []);
});

test('Tripwire: set on your space; a monster stepping on it loses 2 steps (SS: once a night it stops)', () => {
  const { state, board, g, act } = setup({}, { synergyForce: { tripwire: 'A' } });
  const pl = state.players[state.cur];
  const list = synergyActions(state, board, pl);
  const tw = list.find((x) => x.id === 'tripwire');
  assert.ok(tw);
  assert.ok(act({ type: 'synergy', id: 'tripwire', target: tw.targets[0] }).ok);
  assert.ok(state.hazards.some((h) => h.id === 'syn-tripwire' && h.cell === pl.pos));
  const monster = { id: 1, kind: 'ushi-oni', pos: g.index(20, 5) };
  const ctx = { log: () => {}, label: () => '' };
  const r = monsterEnters(state, board, monster, pl.pos, ctx, [], () => {});
  assert.equal(r.cut, 2);
  assert.equal(r.stop, false);
  assert.ok(state.hazards.find((h) => h.id === 'syn-tripwire').used, 'once');
});

test('Radio Relay: the TOC\'s Ping recharges sooner', () => {
  const base = setup({ tocGrades: { sleuthing: 'B' } });
  const fast = setup({ tocGrades: { sleuthing: 'B' } }, { synergyForce: { 'radio-relay': 'SS' } });
  for (const s of [base, fast]) { s.state.tocUses.pingAt = s.state.round; }
  assert.equal(pingWait(base.state), 5);
  assert.equal(pingWait(fast.state), 3);
});

// --- Home Base -------------------------------------------------------------------------------------------------------
function homeWith(id, grade, where) {
  const p = newProfile('H');
  p.obols = 1000;
  const c = { id: 'syn-holder', name: 'Holder', stats: all('A'), synergies: [{ id, grade }], synergyRolls: [] };
  addToRoster(p.roster, c);
  if (where) {
    const sid = where.replace('station:', '');
    if (where.startsWith('station:')) p.home.stations[sid].level = Math.max(1, p.home.stations[sid].level);
    assert.ok(assign(p, c.id, where).ok, where);
  }
  return p;
}

test('Home Base synergies work only at their post', () => {
  const idle = homeWith('pit-crew', 'S', null);
  assert.equal(homeGrade(idle, 'pit-crew'), null, 'resting: not at the shop');
  const shop = homeWith('pit-crew', 'S', 'station:shop');
  assert.equal(homeGrade(shop, 'pit-crew'), 'S');
  assert.equal(upgradeCut(shop, 50), 5);
  const altar = homeWith('altar-keeper', 'SS', null);
  assert.equal(homeGrade(altar, 'altar-keeper'), 'SS', 'the Altar: anyone at home');
  assert.deepEqual(reviveTerms(altar, 16), { cost: 8, maxTier: 1 });
  const watch = homeWith('drill-sergeant', 'SS', 'watch');
  assert.equal(homeGrade(watch, 'drill-sergeant'), 'SS', 'the Watch counts as the Guard Post');
  assert.ok(incursionCut(watch) > 0);
  assert.deepEqual(raidSynergies(watch), { watchHit: 2, allArmed: true });
});

test('Distillery: an Apothecary heal is cheaper; SS: the first each day free', () => {
  const a = homeWith('distillery', 'A', 'station:apothecary');
  assert.equal(treatCost(a, 'P', 4), 3);
  assert.equal(treatCost(a, 'S', 4), 4, 'Spiritual: the Sanctuary, not the Apothecary');
  const ss = homeWith('distillery', 'SS', 'station:apothecary');
  assert.equal(treatCost(ss, 'M', 4), 0);
});

test('the hunt carries Home Base\'s field effects (setup.home.synergies)', () => {
  const p = homeWith('supply-runner', 'S', 'station:dispatch');
  assert.deepEqual(huntSynergies(p), { 'supply-runner': 'S' });
  const { state } = setup({ home: { synergies: huntSynergies(p) } });
  const got = state.players.filter((pl) => pl.inventory.obolcraft.some((o) => o.at === 'Dispatch')).length;
  assert.equal(got, 2, 'S: two hunters start with an Obol');
});

test('Watch Commander: the raiders lose their first round at the gates', () => {
  const party = [RAIDERS[0].id, RAIDERS[0].id];
  const home = newProfile('H').home;
  const mk = (syn) => newRaid({ defenders: [{ c: { id: 'd', name: 'D', stats: all('B') }, where: 'watch', ready: true }], party, fort: { perimeter: 6, door: 4 }, home, seed: 5, syn });
  const held = mk({ firstRound: true });
  endTurn(held, home);
  assert.ok(held.lines.some((l) => /hesitate/.test(l)));
  assert.ok(held.units.filter((u) => u.side === 'raid').every((u) => !u.inside && !u.carrying));
});

// --- the retune (2026-12-18) ---------------------------------------------------------------------------------------
test('Courier of Secrets: the Dossier\'s safe houses start sanctified and known', () => {
  const { state, g } = setup({ home: { synergies: { 'courier-of-secrets': 'S' } } });
  assert.equal(state.sanctified.length, 2);
  for (const i of state.sanctified) assert.equal(g.cells[i].marker, 'investigation');
});

test('Transmuter: crafting, coloured slots take any colour (A: 1, SS: all)', async () => {
  const { recipeFor, RECIPE_BY_ID } = await import('../src/game/obolcraft.js');
  const a = setup({}, { synergyForce: { transmuter: 'A' } });
  const pl = a.state.players[0];
  assert.deepEqual(recipeFor(pl, RECIPE_BY_ID['heal-P'], a.state).cost, ['any', 'attack', 'attack', 'any']);
  const ss = setup({}, { synergyForce: { transmuter: 'SS' } });
  assert.ok(recipeFor(ss.state.players[0], RECIPE_BY_ID['heal-P'], ss.state).cost.every((c) => c === 'any'));
});

test('Last Stand: two Black dice at Death\'s Door (A), all of them (SS); one hunter only with synergySeat', async () => {
  const { turnLimits } = await import('../src/game/combat.js');
  for (const [g, want] of [['A', 2], ['SS', 3]]) {
    const { state, board } = setup({}, { synergyForce: { 'last-stand': g }, synergySeat: 0 });
    state.blackCount = 3;
    for (const p of state.players) p.injuries = { P: 3, M: 0, S: 0 };
    assert.equal(turnLimits(state, board, state.players[0]).dice, want, g);
    assert.equal(turnLimits(state, board, state.players[1]).dice, 1, 'the other hunter has none');
  }
});

test('Overwatch, a toggle: no dice; it fires a loaded gun at its own damage once a round, empties it, and a leg shot slows (V1-V4)', async () => {
  const { armMonster } = await import('../src/game/equipmentPlay.js');
  // [variant, grade, aim for the legs, damage halved, steps lost, stops]
  for (const [variant, grade, legs, half, cut, stop] of [
    ['V1', 'A', true, true, 2, false], ['V1', 'A', false, false, 0, false], ['V2', 'S', false, false, 3, false],
    ['V3', 'SS', false, false, 0, false], ['V4', 'A', false, true, 3, false], ['V4', 'S', false, false, 5, false], ['V4', 'SS', false, false, 0, true]]) {
    const tag = `${variant} ${grade}${legs ? ' legs' : ''}`;
    const { state, board, g, act } = setup({}, { synergyForce: { overwatch: grade }, overwatch: variant });
    const pl = state.players[state.cur];
    pl.pos = g.index(10, 5);
    pl.inventory.equipment = [{ id: 'compact-revolver', label: 'Compact Revolver' }];
    assert.ok(!synergyActions(state, board, pl).some((x) => x.id === 'overwatch'), 'not before midnight');
    state.midnightDone = true;
    const before = state.pool.filter((d) => d.spent).length;
    assert.ok(act({ type: 'synergy', id: 'overwatch', target: { legs } }).ok, tag);
    assert.ok(pl.overwatch, tag);
    assert.equal(state.pool.filter((d) => d.spent).length, before, 'no dice');
    const monster = { id: 1, kind: 'ushi-oni', pos: g.index(20, 5) };
    armMonster(monster);
    state.monsters = [monster];
    const ctx = { log: () => {}, label: () => '' };
    const r = monsterEnters(state, board, monster, g.index(12, 5), ctx, [], () => {});
    assert.ok(monster.hp < 30 || half, `${tag}: it fired`);
    assert.equal(r.stop, stop, `${tag}: stop`);
    assert.equal(r.cut, cut, `${tag}: steps`);
    assert.ok((pl.inventory.equipment[0].empty ?? []).length === 1, `${tag}: one skill empty after`);
    // Once a round: the other loaded skill (Hip Fire) doesn't fire on the next step.
    const hp = monster.hp;
    monsterEnters(state, board, monster, g.index(11, 5), ctx, [], () => {});
    assert.equal(monster.hp, hp, `${tag}: once a round`);
    assert.ok(pl.overwatch, `${tag}: it stays on`);
  }
});

test('Overwatch: V2 is the rule; dice damage is a random roll that meets the requirement, not the most it could do', async () => {
  const { owDamage, overwatchVariant } = await import('../src/game/synergies.js');
  const { state } = setup({}, { synergyForce: { overwatch: 'A' } });
  assert.equal(overwatchVariant(state), 'V2');
  const pl = state.players[0];
  const a = { name: 'Test Blast', dice: 2, req: '8+', fx: { target: 'monster', dmg: 'sum' } };
  let seed = 1;
  const roll = () => { seed = (seed * 16807) % 2147483647; return 1 + (seed % 6); };
  const seen = new Set();
  for (let k = 0; k < 200; k++) { const d = owDamage(state, pl, a, roll); assert.ok(d >= 8 && d <= 12, String(d)); seen.add(d); }
  assert.ok(seen.size >= 4, 'it varies');
  assert.equal(owDamage(state, pl, { ...a, fx: { target: 'monster', dmg: 7 } }, roll), 7, 'a printed number as printed');
});
