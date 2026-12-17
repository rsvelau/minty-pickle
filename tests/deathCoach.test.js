// The Death Coach (designer, 2026-12-16 pitch; answers 2026-12-17): ★★★★, the dullahan family's second rung. The Coach
// and its Driver; Back to the Box, Rein In and Driven; the Driver's health into the Coach; Broken Down; the linchpin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, hurtMonster, targetsFor } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { spawnMonsters, monstersAct } from '../src/game/monsters.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { raiderPool } from '../src/game/minions.js';
import { cellRange } from '../src/game/cards/injuries.js';
import { theCoach, theDriver, driven, pinNeed } from '../src/game/deathCoach.js';

const CO = MONSTER_BY_ID['death-coach'];
const DR = MONSTER_BY_ID['death-coach-driver'];
const DU = MONSTER_BY_ID.dullahan;

function yard() {
  const g = new GridState(24, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 24; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(23, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  return { g, board: createBoard(g) };
}
// The Coach at `at`, its Driver at `dr`, players at `ps`.
function setup({ at = [5, 4], dr = [12, 4], ps = [[16, 4], [2, 1]] } = {}) {
  const { g, board } = yard();
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = [{ id: 'witch-hunters-sword' }]; });
  const coach = { id: 'm1', kind: 'death-coach', pos: g.index(...at), prev: -1, revealed: true };
  const driver = { id: 'm2', kind: 'death-coach-driver', pos: g.index(...dr), prev: -1, revealed: true, packOf: 'm1' };
  armMonster(coach); armMonster(driver);
  state.monsters = [coach, driver];
  const ctx = { state, log: () => {}, randInt: () => 2, random: () => 0.5 };
  const turn = (m, name) => {
    const card = MONSTER_BY_ID[m.kind];
    const a = card.abilities.find((x) => x.name === name);
    m.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    executeIntent(state, board, m, ctx, []);
  };
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, coach, driver, ctx, turn, pool };
}

test('the cards: ★★★★, the Dullahan\'s evidence, two bodies; the Driver comes only with its Coach', () => {
  assert.deepEqual([CO.stars, CO.family, DR.family, DU.family, CO.raider, DR.summonOnly], [4, 'dullahan', 'dullahan', 'dullahan', undefined, true]);
  assert.deepEqual(CO.pack, { kind: 'death-coach-driver', count: 1 });
  assert.deepEqual(CO.evidence, DU.evidence);
  assert.deepEqual(DR.evidence, DU.evidence);
  for (const c of [CO, DR]) for (const a of c.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT[c.id].says[a.name], a.name); }
  assert.ok(!raiderPool('devastating').includes(CO));
});

test('at midnight the Coach rises with its Driver', () => {
  const { g, board } = yard();
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'death-coach' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(1 + n, 1); });
  spawnMonsters(state, board, [], () => 0.5, () => {});
  assert.deepEqual(state.monsters.map((m) => m.kind), ['death-coach', 'death-coach-driver']);
  assert.deepEqual(state.monsters.map((m) => m.hp), [CO.hp, DR.hp]);
});

test('Back to the Box: the Driver lands beside its Coach; Rein In: the Coach rolls to its Driver', () => {
  const s = setup();
  s.turn(s.driver, 'Back to the Box');
  assert.equal(cellRange(s.board.grid, s.driver.pos, s.coach.pos), 1);
  const t = setup({ at: [3, 4], dr: [12, 4] });
  t.turn(t.coach, 'Rein In');
  assert.equal(cellRange(t.board.grid, t.driver.pos, t.coach.pos), 1);
});

test('Driven: with its Driver beside it, Ride Down charges further, and the Driver rides along', () => {
  const s = setup({ at: [5, 4], dr: [5, 5], ps: [[9, 4], [2, 1]] });
  assert.ok(driven(s.state, s.board, s.coach));
  const a = CO.abilities.find((x) => x.name === 'Ride Down');
  s.coach.intents = [{ roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
  s.driver.intents = [{ roll: 0, ability: -1, name: 'Waits', text: '', ops: [], unknown: [] }];
  monstersAct(s.state, s.board, [], () => 0.5, () => {});
  assert.equal(s.board.grid.coords(s.coach.pos).x, 5 + 8 + 2, 'it charges 8 + 2 spaces');
  assert.equal(cellRange(s.board.grid, s.driver.pos, s.coach.pos), 1, 'the Driver rode along');
  assert.ok(Object.keys(s.state.players[0].injuries ?? {}).length || s.state.players[0].dying || s.state.players[0].dead, 'run down');
  // Apart: no Driven (a plain 8).
  const t = setup({ at: [5, 4], dr: [5, 8], ps: [[9, 4], [2, 1]] });
  t.coach.intents = [{ roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
  t.driver.intents = [{ roll: 0, ability: -1, name: 'Waits', text: '', ops: [], unknown: [] }];
  monstersAct(t.state, t.board, [], () => 0.5, () => {});
  assert.equal(t.board.grid.coords(t.coach.pos).x, 5 + 8);
});

test('Back to the Carriage: kill the Driver and its health goes into the Coach; it climbs down after the Coach\'s turn', () => {
  const s = setup();
  s.driver.hp = 1;
  hurtMonster(s.state, s.board, s.driver, 5, null, () => 6, s.ctx, []);
  assert.equal(theDriver(s.state), null);
  assert.equal(s.coach.hp, CO.hp - DR.hp);
  assert.ok(s.coach.driverAway);
  assert.ok(!s.state.won);
  s.coach.intents = [{ roll: 0, ability: -1, name: 'Waits', text: '', ops: [], unknown: [] }];
  monstersAct(s.state, s.board, [], () => 0.5, () => {});
  const d = theDriver(s.state);
  assert.ok(d, 'a new Driver');
  assert.equal(d.hp, DR.hp);
  assert.equal(cellRange(s.board.grid, d.pos, s.coach.pos), 1);
});

test('Broken Down: at 0 it stays, can\'t be struck or move; the linchpin (a die of your Fighting need) ends the night', () => {
  const s = setup({ at: [5, 4], dr: [12, 4], ps: [[6, 4], [2, 1]] });
  s.coach.hp = 2;
  hurtMonster(s.state, s.board, s.coach, 10, null, () => 6, s.ctx, []);
  assert.ok(s.state.monsters.includes(s.coach));
  assert.ok(s.coach.brokenDown);
  assert.equal(s.coach.hp, 0);
  const pl = s.state.players[0];
  const sword = EQUIPMENT_BY_ID['witch-hunters-sword'].abilities.find((a) => a.fx?.dmg !== undefined);
  assert.ok(!targetsFor(s.state, s.board, pl, sword).some((t) => t.monster === s.coach.id), 'nothing left to strike');
  const at = s.coach.pos;
  monstersAct(s.state, s.board, [], () => 0.5, () => {});
  assert.equal(s.coach.pos, at, 'it can’t move');
  const need = pinNeed(s.state, pl);
  s.pool(0, [need - 1]);
  assert.match(applyAction(s.state, s.board, { type: 'linchpin', seat: 0, die: 0 }).error, /Fighting/);
  s.pool(0, [need]);
  assert.ok(applyAction(s.state, s.board, { type: 'linchpin', seat: 0, die: 0 }).ok);
  assert.equal(theCoach(s.state), null);
  assert.equal(theDriver(s.state), null);
  assert.ok(s.state.won);
});

test('the Coach\'s 6th silver hit: its Trample stops at the first it runs down', () => {
  const s = setup({ at: [3, 4], dr: [3, 1], ps: [[6, 4], [8, 4]] });
  s.coach.trampleShort = true;
  const before = s.state.players.map((p) => JSON.stringify(p.injuries ?? {}));
  s.turn(s.coach, 'Ride Down');
  const after = s.state.players.map((p) => JSON.stringify(p.injuries ?? {}));
  assert.notEqual(after[0], before[0], 'the first is run down');
  assert.equal(after[1], before[1], 'the second is spared');
});
