// The Tactical Operations Center (game/toc.js; docs/TOC.md): members, grades, and the always-on stats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { publicState } from '../src/game/mystery.js';
import { turnLimits, defenseValue } from '../src/game/combat.js';
import { runRange } from '../src/game/rescue.js';
import { dropCrate } from '../src/game/carePackage.js';
import { abilityAt, statShift, gradeBlocks, reqFor, targetsFor, isProjectile, reloadFor } from '../src/game/equipmentPlay.js';
import { recipeFor, RECIPE_BY_ID } from '../src/game/obolcraft.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { tocGradesOf, dealQualities, rosterRank, tocSeats } from '../src/game/toc.js';
import { newProfile, beginGame, abandonGame, finishGame } from '../src/game/profile.js';
import { findInRoster } from '../src/game/roster.js';

const all = (g) => ({ fighting: g, marksmanship: g, arcane: g, alchemy: g, engineering: g, sleuthing: g, speed: g, faith: g });
// A street along row 5 with the Start at its east end. setup: newGame's extras (toc, tocGrades, characterData...).
function setup(extra = {}, players = 2) {
  const g = new GridState(30, 10);
  for (let x = 0; x < 30; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (const x of [3, 9]) g.apply(g.index(x, 4), { area: 'outdoor', sub: 'street', marker: 'investigation' }, { silent: true });
  g.apply(g.index(29, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 7, config: { players, monster: 'none' }, characters: ['mikey', 'dylan'].slice(0, players), ...extra });
  return { g, board, state, act: (a) => applyAction(state, board, { ...a, seat: state.cur }) };
}
const spec = (id, stats, injuries) => ({ id, name: id, stats: { ...all('D'), ...stats }, ...(injuries ? { injuries } : {}) });

test('the TOC: the best grade per stat; below B counts for nothing; Death\'s Door a grade lower', () => {
  const grades = tocGradesOf([spec('a', { fighting: 'A', speed: 'C' }), spec('b', { fighting: 'S', sleuthing: 'B' })]);
  assert.equal(grades.fighting, 'S');
  assert.equal(grades.sleuthing, 'B');
  assert.equal(grades.speed, null);
  const hurt = tocGradesOf([spec('a', { fighting: 'S', engineering: 'B' }, { P: 3, M: 0, S: 0 })]);
  assert.equal(hurt.fighting, 'A');
  assert.equal(hurt.engineering, null);
});

test('members come into the game as their own copies, never a hunter; the grades are public', () => {
  const characterData = { t1: spec('t1', { speed: 'A' }), t2: spec('t2', { fighting: 'B' }) };
  const { state } = setup({ toc: ['t1', { character: 't2', injuries: { P: 1, M: 0, S: 0 } }, 'mikey'], characterData });
  assert.deepEqual(state.toc.members, ['t1', 't2']);
  assert.equal(state.characters.t1.stats.speed, 'A');
  assert.deepEqual(state.toc.injuries.t2, { P: 1, M: 0, S: 0 });
  assert.equal(publicState(state).toc.grades.speed, 'A');
  assert.ok(state.log.some((l) => /The TOC \(t1, t2\)/.test(l.text ?? l)));
  assert.equal(setup().state.toc, null, 'no TOC: none');
});

test('Fighting: flat Defense for every hunter by the TOC\'s grade, any type, lit or dark, no slots (2026-12-08)', () => {
  for (const [g, plus] of [[null, 0], ['C', 0], ['B', 1], ['A', 2], ['S', 3], ['SS', 4]]) {
    const { state, board } = setup({ tocGrades: g ? { fighting: g } : undefined });
    const pl = state.players[0];
    state.config.stats = true;
    board.light[pl.pos] = 0;
    assert.equal(turnLimits(state, board, pl).defense, 1, `${g}: one slot`);
    pl.defense = [];
    assert.equal(defenseValue(pl, null, { state, board }), plus, `${g}: even with no die`);
    pl.defense = [{ v: 3 }];
    assert.equal(defenseValue(pl, null, { state, board }), 3 + plus, `${g} dark`);
    board.light[pl.pos] = 1;
    assert.equal(defenseValue(pl, null, { state, board }), 3 + 2 + plus, `${g} lit`);
  }
});

test('Speed: Care Packages hold players + its bonus; survivors run from 3 to 7', () => {
  for (const [g, crate, run] of [[null, 2, 3], ['B', 3, 4], ['A', 4, 5], ['S', 5, 6], ['SS', 6, 7]]) {
    const { state, board } = setup({ tocGrades: g ? { speed: g } : undefined });
    const ctx = { log: () => {}, randInt: (s, n) => 0 };
    dropCrate(state, board, ctx, []);
    assert.equal(state.crates[0].items.length, crate, `${g} crate`);
    assert.equal(runRange(state, null), run, `${g} run`);
    state.global = { id: 'searchlight' };
    assert.equal(runRange(state, null), run + 5, 'the Searchlight stacks');
  }
});

test('Engineering: quality of the cards dealt, best first, half rounding up', () => {
  const q = (g, n) => dealQualities({ toc: { grades: { engineering: g } } }, n);
  assert.deepEqual(q(null, 3), [0, 0, 0]);
  assert.deepEqual(q('B', 3), [1, 1, 0]);
  assert.deepEqual(q('A', 3), [1, 1, 1]);
  assert.deepEqual(q('S', 3), [2, 2, 1]);
  assert.deepEqual(q('SS', 2), [2, 2]);
  // Scouting deals them: the first to choose may take the +1.
  const { state, act } = setup({ scout: true, tocGrades: { engineering: 'B' } });
  assert.deepEqual(state.scouting.quality, [1, 0]);
  assert.ok(act({ type: 'scout', card: 0 }).ok);
  const item = state.players[0].inventory.equipment[0];
  assert.equal(item.quality, 1);
  assert.match(item.label, /\+1$/);
});

test('quality: every grade rule on the card moves; past SS only the badge climbs', () => {
  const { state } = setup({ characterData: { mikey: { ...CHARACTER_BY_ID.mikey, stats: { ...CHARACTER_BY_ID.mikey.stats, marksmanship: 'D', faith: 'B' } } } });
  const pl = state.players[0];
  const shot = { id: 'rock-salt-shotgun' };
  assert.equal(statShift(state, pl, abilityAt(shot, 0)).shift, -2, 'D: −2');
  assert.equal(statShift(state, pl, abilityAt({ ...shot, quality: 2 }, 0)).shift, 0, 'D +2 = B');
  // Legendary minimum grade: Pyre needs Faith A (Mikey here: B).
  const sword = { id: 'witch-hunters-sword' };
  assert.ok(gradeBlocks(state, pl, abilityAt(sword, 2)));
  assert.equal(gradeBlocks(state, pl, abilityAt({ ...sword, quality: 1 }, 2)), null);
  // The Sniper Shots' bracket follows the raised grade.
  assert.equal(reqFor(state, pl, abilityAt({ id: 'hunting-rifle', quality: 2 }, 0)), '4-');
  // An SS marksman with a +2 card: SS's +3, then +4, +5.
  state.characters.mikey.stats.marksmanship = 'SS';
  assert.equal(statShift(state, pl, abilityAt({ ...shot, quality: 2 }, 0)).shift, 5);
});

test('Marksmanship: projectiles; reloads one pip easier, quick on a 5 at S; range', () => {
  const card = (id) => EQUIPMENT_BY_ID[id];
  assert.ok(isProjectile(card('rock-salt-shotgun').abilities[0]), 'shotguns\' Close shots');
  assert.ok(isProjectile(card('brine-soaker').abilities[0]));
  assert.ok(!isProjectile(card('kitchen-knife').abilities[0]), 'not Pierce');
  const at = (g) => setup({ tocGrades: g ? { marksmanship: g } : undefined }).state;
  assert.deepEqual(reloadFor(at(null), card('compact-revolver'), card('compact-revolver').abilities[0]), { req: '4+', quick: 6 });
  assert.deepEqual(reloadFor(at('B'), card('compact-revolver'), card('compact-revolver').abilities[0]), { req: '3+', quick: 6 });
  assert.deepEqual(reloadFor(at('S'), card('compact-revolver'), card('compact-revolver').abilities[0]), { req: '3+', quick: 5 });
  assert.deepEqual(reloadFor(at('B'), card('flare-gun'), card('flare-gun').abilities[1]), { req: '3+', quick: 6 }, 'the Flare Gun\'s Illuminate');
  assert.deepEqual(reloadFor(at('B'), card('chainsaw'), card('chainsaw').abilities[0]), { req: '6', quick: 6 }, 'not Rip');
  // The fired gun's Reload view carries it.
  assert.equal(abilityAt({ id: 'compact-revolver', empty: [0] }, 0, { state: at('B'), pl: null }).req, '3+');
  // Range: a Mid shot at 3 spaces only from A; Long from 2 at A, from 1 at SS.
  for (const [g, mid3, long2, long1] of [[null, false, false, false], ['A', true, true, false], ['SS', true, true, true]]) {
    const { state, board, g: grid } = setup({ tocGrades: g ? { marksmanship: g } : undefined });
    const pl = state.players[0];
    pl.pos = grid.index(10, 5);
    const mo = { id: 'm1', kind: 'werewolf', pos: grid.index(13, 5) };
    state.monsters = [mo];
    assert.equal(targetsFor(state, board, pl, card('compact-revolver').abilities[0]).length > 0, mid3, `${g} mid at 3`);
    mo.pos = grid.index(12, 5);
    assert.equal(targetsFor(state, board, pl, card('hunting-bow').abilities[0]).length > 0, long2, `${g} long at 2`);
    mo.pos = grid.index(11, 5);
    assert.equal(targetsFor(state, board, pl, card('hunting-bow').abilities[0]).length > 0, long1, `${g} long at 1`);
    assert.equal(targetsFor(state, board, pl, card('kitchen-knife').abilities[0]).length, 1, 'Pierce: Close as ever');
  }
});

test('Alchemy: the recipes at the TOC\'s grade; Numb after; the Equipment recipe\'s quality', () => {
  const { state, act } = setup({ tocGrades: { alchemy: 'A' } });
  const pl = state.players[0];
  assert.deepEqual(recipeFor(pl, RECIPE_BY_ID['heal-P'], state).cost, ['attack', 'attack']);
  assert.equal(recipeFor(pl, RECIPE_BY_ID.equipment, state).quality, 1);
  pl.quirks = ['numb'];
  assert.equal(recipeFor(pl, RECIPE_BY_ID['heal-P'], state).cost.length, 3);
  assert.equal(recipeFor(pl, RECIPE_BY_ID['heal-P'], setup().state).cost.length, 5, 'no TOC: the baseline, + Numb');
  pl.quirks = [];
  pl.inventory.obolcraft = [{ type: 'event' }, { type: 'event' }, { type: 'event' }];
  const deck = state.decks.equipment.length;
  const r = act({ type: 'craft', recipe: 'equipment' });
  assert.ok(r.ok, r.error);
  assert.equal(state.decks.equipment.length, deck - 1);
  assert.equal(pl.inventory.equipment.at(-1).quality, 1);
  assert.equal(pl.inventory.obolcraft.length, 0, 'three Obols at A');
});

test('the account: seats from the Mechanic Shop (kept), the TOC plays but never Demoralized', () => {
  const p = newProfile('T');
  assert.equal(rosterRank(p.roster), 'D');
  assert.equal(tocSeats(p), 0);
  for (const c of p.roster.characters) c.stats = all('B');
  assert.equal(tocSeats(p), 0, 'no roster-rank gate any more (docs/HOME_BASE_SPEC.md §3.1)');
  p.home.tocSeats = 2;
  for (const c of p.roster.characters) c.stats = all('D');
  assert.equal(tocSeats(p), 2, 'bought seats are kept');
  // Seated: no rest (no healing), and not Demoralized by an abandoned game.
  findInRoster(p.roster, 'susan').injuries = { P: 1, M: 0, S: 0 };
  findInRoster(p.roster, 'monica').injuries = { P: 1, M: 0, S: 0 };
  beginGame(p, { id: 'g1', characters: ['mikey', 'dylan'], toc: ['susan'] });
  abandonGame(p);
  assert.equal(findInRoster(p.roster, 'mikey').demoralized, 3);
  assert.equal(findInRoster(p.roster, 'susan').demoralized, undefined);
  assert.deepEqual(findInRoster(p.roster, 'susan').injuries, { P: 1, M: 0, S: 0 }, 'seated: no healing');
  assert.deepEqual(findInRoster(p.roster, 'monica').injuries, { P: 1, M: 0, S: 0 }, 'resting: a level-1 Dormitory heals every 2 games');
  // A finished game: the same.
  findInRoster(p.roster, 'monica').injuries = { P: 1, M: 0, S: 0 };
  const state = { gameId: 'g2', won: false, players: [], toc: { members: ['monica'] } };
  finishGame(p, state);
  assert.deepEqual(findInRoster(p.roster, 'monica').injuries, { P: 1, M: 0, S: 0 });
});

// --- the active skills (tocSkills.js) ------------------------------------------------------------------------------
import { pingWait, faithLeft, pillarAt } from '../src/game/tocSkills.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { summonIllusions, isIllusion } from '../src/game/rakshasa.js';
import { applyDamage } from '../src/game/combat.js';
import { nightTurn } from '../src/game/carePackage.js';

// An open yard with hidden markers; `toc`: tocGrades.
function yard(toc, players = 2) {
  const g = new GridState(30, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 30; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(29, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  // Markers far off west, out of sight of the van.
  for (const [x, m] of [[2, 'investigation'], [4, 'investigation'], [8, 'blackDice'], [14, 'blackDice'], [20, 'blackDice'], [6, 'investigation']]) g.apply(g.index(x, 0), { marker: m }, { silent: true });
  const board = createBoard(g);
  // (Sleuthing D: they see 5 spaces, so the markers far off stay hidden.)
  const { state } = newGame(board, { seed: 3, config: { players, monster: 'none' }, tocGrades: toc, characters: ['mikey', 'dylan'] });
  return { g, board, state, act: (a) => applyAction(state, board, { ...a, seat: state.cur }) };
}

test('Ping: recharging from the start; reveals hidden markers in its square; B every 5 rounds', () => {
  const { g, state, act } = yard({ sleuthing: 'B' });
  assert.equal(pingWait(state), 5);
  assert.match(act({ type: 'ping', cell: g.index(3, 1) }).error, /recharging/);
  state.round += 5;
  assert.equal(pingWait(state), 0);
  assert.ok(act({ type: 'ping', cell: g.index(3, 3) }).ok);
  assert.ok(state.seenMarkers.includes(g.index(2, 0)) && state.seenMarkers.includes(g.index(4, 0)) && state.seenMarkers.includes(g.index(6, 0)));
  assert.ok(!state.seenMarkers.includes(g.index(8, 0)), 'out of the radius');
  assert.equal(pingWait(state), 5);
  assert.match(yard(null).act({ type: 'ping', cell: 0 }).error, /no Ping/);
  const s = yard({ sleuthing: 'SS' });
  assert.equal(pingWait(s.state), 2);
});

test('Ping: a disguise breaks; clones in it vanish (both: the Rakshasa is stunned)', () => {
  const { g, board, state, act } = yard({ sleuthing: 'S' });
  state.round += 3;
  const m = { id: 'm1', kind: 'lesser-rakshasa', pos: g.index(10, 4), prev: -1, revealed: true };
  armMonster(m);
  state.monsters.push(m);
  summonIllusions(state, board, m, { state, log: () => {}, randInt: () => 0 }, [], { swap: false });
  for (const c of state.monsters.filter((x) => isIllusion(state, x))) c.pos = g.index(12, 5);
  m.disguise = 0;
  assert.ok(act({ type: 'ping', cell: g.index(10, 4) }).ok);
  assert.equal(m.disguise, null);
  assert.equal(state.monsters.length, 1);
  assert.ok(m.stunned);
});

test('Sanctify: on a known, uninvestigated Investigation space; its Attack Obol strikes no one', () => {
  const { g, state, act } = yard({ faith: 'B' });
  const spot = g.index(2, 0);
  assert.match(act({ type: 'sanctify', cell: spot }).error, /known Investigation space/);
  state.seenMarkers.push(spot);
  assert.ok(act({ type: 'sanctify', cell: spot }).ok);
  assert.equal(faithLeft(state, 'sanctify'), 0);
  state.seenMarkers.push(g.index(4, 0));
  assert.match(act({ type: 'sanctify', cell: g.index(4, 0) }).error, /used up/);
  assert.deepEqual(state.sanctified, [spot]);
});

test('Pillar of Light: after midnight; a salt circle that lights; a Close Physical blow fails and stuns', () => {
  const { g, board, state, act } = yard({ faith: 'A' });
  const pl = state.players[0];
  pl.pos = g.index(10, 4);
  assert.match(act({ type: 'pillar', cell: pl.pos }).error, /after midnight/);
  state.midnightDone = true;
  assert.ok(act({ type: 'pillar', cell: pl.pos }).ok);
  assert.ok(pillarAt(state, pl.pos));
  assert.equal(state.saltCircles.at(-1).until, state.round + 2, 'the monster\'s next 3 turns');
  board.light[pl.pos] = 0;
  assert.ok(turnLimits(state, board, pl).lit, 'it lights its space');
  const m = { id: 'm1', kind: 'werewolf', pos: g.index(11, 4), prev: -1, revealed: true };
  armMonster(m);
  state.monsters.push(m);
  const log = () => {};
  assert.equal(applyDamage(state, board, pl, 'P', 9, { log, source: 'test', monster: true, attacker: m }, []), 'blocked');
  assert.ok(m.stunned);
  assert.notEqual(applyDamage(state, board, pl, 'M', 1, { log, source: 'test', monster: true, attacker: m }, []), undefined);
  assert.equal(pl.injuries.M + pl.injuries.P >= 0, true);
});

test('Arcane: Black Dice markers known from the start; the team picks where a Care Package lands', () => {
  assert.equal(yard({ arcane: 'B' }).state.seenMarkers.filter((i) => i < 30).length, 1);
  const s = yard({ arcane: 'S' });
  assert.equal(s.state.seenMarkers.filter((i) => i < 30).length, 2);
  assert.ok(s.state.seenMarkers.includes(s.g.index(20, 0)), 'the nearest to the van first');
  // A: the team chooses (the player whose turn it is).
  const a = yard({ arcane: 'A' });
  a.state.midnightDone = true;
  a.state.midnightRound = a.state.round - 6;
  nightTurn(a.state, a.board, { state: a.state, log: () => {}, randInt: () => 0 }, []);
  assert.ok(a.state.cratePick);
  assert.match(a.act({ type: 'roll' }).error, /Care Package/);
  assert.ok(a.act({ type: 'crateSpot', cell: a.g.index(4, 0) }).ok);
  assert.equal(a.state.crates[0].cell, a.g.index(4, 0));
  // SS: one more at midnight.
  const ss = yard({ arcane: 'SS' });
  ss.state.midnightDone = true;
  ss.state.midnightRound = ss.state.round;
  nightTurn(ss.state, ss.board, { state: ss.state, log: () => {}, randInt: () => 0 }, []);
  assert.ok(ss.state.cratePick, 'turn 0 at SS');
});
