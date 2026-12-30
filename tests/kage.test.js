// Kage-onna (designer, 2026-12-27): ★★★, one of the Shade's kindred: a shadow in a building's wall, until a light in the
// room forces her out (game/kage.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, targetsFor, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, previewRoute, refreshThreat } from '../src/game/monsterTurn.js';
import { cellRange } from '../src/game/cards/injuries.js';
import { buildingOf } from '../src/game/sluagh.js';
import { riseInWall, kageCheck, inWall, kageStatus } from '../src/game/kage.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';

const K = MONSTER_BY_ID['kage-onna'];
// A park 24 x 9 with two houses, 3 x 3: A at x 3-5, B at x 15-17 (y 3-5); she rises by A.
function setup(ps = [[9, 4]]) {
  const g = new GridState(24, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'grass' }, { silent: true });
  for (const x0 of [3, 15]) for (let y = 3; y < 6; y++) for (let x = x0; x < x0 + 3; x++) g.apply(g.index(x, y), { area: 'indoor' }, { silent: true });
  g.apply(g.index(23, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'kage-onna', pos: g.index(1, 4), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  riseInWall(state, board, monster);
  const logs = [];
  const ctx = { state, log: (_, t) => logs.push(t), randInt: () => 2 };
  const declare = (name) => { const a = K.abilities.find((x) => x.name === name); monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }]; };
  const turn = (name) => { declare(name); const events = []; executeIntent(state, board, monster, ctx, events); return events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]); };
  const check = (more) => { const ev = []; kageCheck(state, board, ctx.log, ev, more); return ev; };
  const at = (x, y) => g.index(x, y);
  const lamp = (x, y, kind = 'lantern', until = state.round) => { (state.lights ??= []).push({ kind, seat: 0, until, at: at(x, y), cells: [at(x, y)] }); };
  return { g, board, state, monster, declare, turn, check, lamp, at, logs, P: state.players, A: buildingOf(board, at(3, 3)), B: buildingOf(board, at(15, 3)) };
}
const BLOW = { range: 'close', fx: { target: 'monster', dmg: 9, ignoreToughness: true } };

test('the card: 18 health, toughness 4, 1 die, ★★★, Mental', () => {
  assert.deepEqual([K.hp, K.toughness, K.badge, K.stars], [18, 4, 1, 3]);
  assert.deepEqual(K.evidence, { attack: 'M', observations: ['LH', 'IR', 'BA'], lair: 'UD' });
  for (const a of K.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT['kage-onna'].says[a.name], a.name); }
  assert.equal(MONSTER_TEXT['kage-onna'].track.length, K.weaknessTrack.length);
});

test('she rises in the wall of the nearest building, and nothing can be aimed at her there', () => {
  const s = setup();
  assert.equal(s.monster.house, s.A);
  assert.ok(inWall(s.monster));
  assert.equal(toughnessOf(s.monster), Infinity);
  s.P[0].pos = s.monster.pos;
  assert.deepEqual(targetsFor(s.state, s.board, s.P[0], BLOW), []);
});

test('a light of the team\'s in the house forces her out beside it, toughness 1, until her next turn', () => {
  const s = setup();
  s.lamp(9, 4);
  assert.deepEqual(s.check(), [], 'a light in the park does nothing');
  s.lamp(4, 4);
  assert.ok(s.check().some((e) => e.type === 'monsterTeleport'));
  assert.equal(s.g.cells[s.monster.pos].area, 'outdoor');
  assert.equal(cellRange(s.g, s.monster.pos, s.monster.home), 1);
  assert.equal(toughnessOf(s.monster), 1);
  s.P[0].pos = s.monster.pos;
  assert.equal(targetsFor(s.state, s.board, s.P[0], BLOW).length, 1);
  s.state.lights = [];
  s.check();
  assert.equal(toughnessOf(s.monster), 1, 'the light gone, she is still out');
  s.turn('Paper Screen');
  assert.ok(inWall(s.monster));
  assert.equal(s.monster.house, s.A);
});

test('the house\'s own lamps don\'t; a light still burning after her turn has her out again', () => {
  const s = setup();
  s.g.cells[s.at(4, 4)].lit = true; s.board.light.fill(1);
  assert.deepEqual(s.check(), []);
  s.lamp(4, 4);
  s.check(); s.turn('Paper Screen');
  assert.ok(inWall(s.monster));
  s.check({ roundEnd: true });
  assert.equal(s.monster.out, 'lit');
});

test('two investigators inside as the round ends force her out; one, or mid-round, doesn\'t', () => {
  const s = setup([[4, 4], [9, 4]]);
  s.check({ roundEnd: true });
  assert.ok(inWall(s.monster));
  s.P[1].pos = s.at(3, 4);
  s.check();
  assert.ok(inWall(s.monster));
  s.check({ roundEnd: true });
  assert.equal(toughnessOf(s.monster), 1);
});

test('held outside (a pin, the salt light) she can\'t go back: toughness 4, and she acts all the same', () => {
  const s = setup([[4, 4]]);
  s.lamp(4, 4); s.check(); s.state.lights = [];
  s.monster.immobileRounds = 1;
  assert.deepEqual(s.turn('Paper Screen'), [[0, 4]]);
  assert.deepEqual([s.monster.wall, toughnessOf(s.monster), kageStatus(s.state, s.monster)], [false, 4, 'Held outside']);
  s.turn('Paper Screen');
  assert.ok(inWall(s.monster));
  s.lamp(4, 4); s.check(); s.state.lights = [];
  s.lamp(...Object.values(s.g.coords(s.monster.pos)), 'salt');
  s.turn('Paper Screen');
  assert.equal(s.monster.wall, false);
});

test('Paper Screen: everyone inside or beside her building, and no one else', () => {
  const s = setup([[4, 4], [6, 6], [8, 4]]);
  s.declare('Paper Screen'); refreshThreat(s.state, s.board);
  assert.deepEqual(s.monster.danger, [0, 1]);
  assert.deepEqual(s.turn('Paper Screen'), [[0, 4], [1, 4]]);
});

test('Through the Wall: to the building nearest an investigator, and one person inside', () => {
  const s = setup([[16, 4], [17, 5]]);
  s.declare('Through the Wall'); refreshThreat(s.state, s.board);
  const told = [...s.monster.danger], strikes = previewRoute(s.state, s.board, s.monster)[0].strikes.map((x) => x.seat);
  const hit = s.turn('Through the Wall');
  assert.equal(s.monster.house, s.B);
  assert.ok(inWall(s.monster));
  assert.equal(hit.length, 1);
  assert.equal(hit[0][1], 3);
  assert.deepEqual(told, [hit[0][0]]);
  assert.deepEqual(strikes, told);
});

test('Through the Wall: she passes over a house with your light in it', () => {
  const s = setup([[16, 4]]);
  s.lamp(16, 4);
  assert.deepEqual(s.turn('Through the Wall'), []);
  assert.equal(s.monster.house, s.A);
});

test('Beckon: the nearest walks up to 3 toward her building', () => {
  const s = setup([[12, 4], [20, 4]]);
  s.turn('Beckon');
  assert.deepEqual([s.P[0].pos, s.P[1].pos], [s.at(9, 4), s.at(20, 4)]);
});
