// The Golem (designer, 2026-12-15): ★★, a plain Kill; Emet (rub out the letters on its brow, an Arcane test), Literal
// (it hunts whoever last struck at it) and Topple (game/golem.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { skillStatus } from '../src/game/skills.js';
import { ERASE_NEED, eraseNeed } from '../src/game/golem.js';

const GO = MONSTER_BY_ID.golem;

// An open yard 20 x 9; players at `ps`; the Golem at `at`.
function setup({ at = [5, 4], ps = [[6, 4], [4, 4]] } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = [{ id: 'witch-hunters-sword' }]; });
  const monster = { id: 'm1', kind: 'golem', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  const erase = (seat, v) => { pool(seat, [v]); return applyAction(state, board, { type: 'erase', seat, die: 0 }); };
  const turn = (name) => {
    const a = GO.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, { state, log: () => {}, randInt: () => 2 }, events);
    return events;
  };
  return { g, board, state, monster, pool, erase, turn, P: state.players };
}

test('the card: 18 health, toughness 8, 2 dice, ★★; a Corporeal Construct weak to Magic, immune to fire; a raider', () => {
  assert.deepEqual([GO.hp, GO.toughness, GO.badge, GO.stars], [18, 8, 2, 2]);
  assert.deepEqual(GO.traits, ['Corporeal', 'Construct']);
  assert.deepEqual([GO.weakness, GO.immune], [['crystal'], ['fire']]);
  assert.match(GO.objective, /^Kill/);
  assert.ok(RAIDERS.includes(GO), 'an Incursion raider');
  assert.equal(MONSTER_TEXT.golem.track.length, GO.weaknessTrack.length);
  for (const a of GO.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Physical, Esoteric Symbols, Glass Broken Outward, Pavement Cracked by Footsteps, Ritual Site', () => {
  assert.deepEqual(GO.evidence, { attack: 'P', observations: ['WD', 'GL', 'CP'], lair: 'OR' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== GO) assert.notEqual(key(c.evidence), key(GO.evidence), c.name);
});

test('the Arcane need: B 4+, a grade up one less, a grade down one more, never above 6', () => {
  assert.deepEqual(ERASE_NEED, { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 });
  const s = setup();
  assert.equal(eraseNeed(s.state, s.P[0]), 4, 'no character: B in everything');
});

test('a letter rubbed out from beside it: −2 toughness, and it turns on whoever did it', () => {
  const s = setup();
  assert.equal(toughnessOf(s.monster), 8);
  const r = s.erase(0, 4);
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.letters, 1);
  assert.equal(toughnessOf(s.monster), 6);
  assert.equal(s.monster.grudge, 0);
  assert.ok(s.state.pool[0].spent);
});

test('rubbing out takes a die of your need, beside it, once a turn', () => {
  const s = setup({ ps: [[6, 4], [12, 4]] });
  assert.match(s.erase(0, 3).error, /4\+/);
  assert.match(s.erase(1, 6).error, /beside/);
  s.pool(0, [5, 6]);
  assert.ok(applyAction(s.state, s.board, { type: 'erase', seat: 0, die: 0 }).ok);
  assert.match(applyAction(s.state, s.board, { type: 'erase', seat: 0, die: 1 }).error, /one letter a turn/);
});

test('the skill shows up beside it, ready with a free die of the need', () => {
  const s = setup();
  s.pool(0, [2, 5]);
  const e = skillStatus(s.state, s.board, s.P[0]).find((x) => x.item === 'erase');
  assert.equal(e.status, 'now');
  assert.deepEqual(e.action, { type: 'erase', seat: 0, die: 1 });
});

test('Topple: the third letter makes emet met: it falls on the eraser, lies still a turn, keeps 4 toughness', () => {
  const s = setup();
  s.erase(0, 6); s.erase(1, 6);
  const before = JSON.stringify(s.P[0].injuries);
  const r = s.erase(0, 6);
  assert.ok(r.ok, r.error);
  assert.equal(toughnessOf(s.monster), 4, 'it keeps half its toughness (fallen 4)');
  assert.ok(s.monster.stunned);
  assert.notEqual(JSON.stringify(s.P[0].injuries), before, 'the clay fell on them (2 dice, no Defense)');
  assert.ok(!skillStatus(s.state, s.board, s.P[1]).some((x) => x.item === 'erase'), 'no letters left');
  const ev = s.turn('Clay Fists');
  assert.ok(!ev.some((e) => e.type === 'damage'), 'it lies still through its next turn');
});

test('Topple falls on everyone beside it (designer: everyone), not on those away from it', () => {
  const s = setup({ ps: [[6, 4], [4, 4], [12, 4]] });
  s.erase(0, 6); s.erase(1, 6);
  const before = s.P.map((p) => JSON.stringify(p.injuries));
  const r = s.erase(0, 6);
  assert.ok(r.ok, r.error);
  assert.notEqual(JSON.stringify(s.P[0].injuries), before[0], 'the eraser is under it');
  assert.notEqual(JSON.stringify(s.P[1].injuries), before[1], 'so is the one beside it');
  assert.equal(JSON.stringify(s.P[2].injuries), before[2], 'the one across the yard is not');
});

test('Literal: it hunts whoever last struck at it, even past someone nearer', () => {
  const s = setup({ at: [5, 4], ps: [[6, 4], [9, 4]] });
  // A blow struck at it: the striker is the one it hates now.
  s.pool(0, [6]);
  const r = applyAction(s.state, s.board, { type: 'use', seat: 0, item: 0, ability: 0, dice: [0], target: { monster: 'm1' } });
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.grudge, 0);
  s.monster.grudge = 1;
  const ev = s.turn('Clay Fists');
  const hit = ev.filter((e) => e.type === 'damage').map((e) => e.seat);
  assert.deepEqual(hit, [1], 'it walks past P1 to P2');
});
