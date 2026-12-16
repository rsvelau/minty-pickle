// The Nachzehrer (designer, 2026-12-16): ★★★, Spiritual, a plain Kill, an Incursion raider. Its Kin, by lot. Chewing
// the Shroud: it sees the Kin within 6: Shroud +1 (+1 toughness each; from 2 the Kin has −1 die until dawn); walls,
// doors and investigators in the line block it, and then it comes for the Kin. The Bell: the Kin's row, fixed as it
// rolls. The coin: beside it, an Obol and a free 5+: Shroud to 0, no more chewing (game/nachzehrer.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { turnLimits } from '../src/game/combat.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { publicState } from '../src/game/mystery.js';
import { markKin, kinOf, chewCheck, gazeCells, wasting, bellRow, nachStatus, coinNeed } from '../src/game/nachzehrer.js';
import { faithNeed } from '../src/game/kuchisake.js';

const NZ = MONSTER_BY_ID.nachzehrer;

// An open yard 20 x 9. Players at `ps` (the first is the Kin); the Nachzehrer at `at`; every die rolls `die`.
function setup({ at = [2, 4], ps = [[6, 4], [10, 1]], die = 6 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 0), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; pl.bonusDefense = []; });
  state.mystery = { ...state.mystery, monster: 'nachzehrer', revealed: true, spawnCell: g.index(0, 0) };
  const monster = { id: 'm1', kind: 'nachzehrer', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  markKin(state, monster, () => 0, null);   // the lot falls on the first
  const lines = [];
  const ctx = { state, log: (_s, t) => lines.push(t), randInt: () => die - 1 };
  const turn = (name, row) => {
    const a = NZ.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...(row !== undefined ? { row } : {}), ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  return { g, board, state, monster, ctx, turn, lines, P: state.players };
}

test('the card: 30 health, toughness 5, ★★★; Corporeal Revenant, weak to silver and fire; a plain Kill and a raider', () => {
  assert.deepEqual([NZ.hp, NZ.toughness, NZ.badge, NZ.stars, NZ.raider], [30, 5, 2, 3, true]);
  assert.deepEqual(NZ.weakness, ['silver', 'fire']);
  assert.match(NZ.objective, /^Kill/);
  assert.deepEqual(NZ.evidence, { attack: 'S', observations: ['UI', 'SL', 'BT'], lair: 'OS' });
  assert.ok(OBSERVATIONS.BT && MONSTER_TEXT.nachzehrer.says['Chewing the Shroud']);
  assert.deepEqual(parseAbility(NZ.abilities[1].text).ops.map((o) => o.op), ['chew', 'pursue', 'attack']);
  assert.equal(parseAbility(NZ.abilities[1].text).ops[1].kin, true);
  assert.deepEqual(parseAbility(NZ.abilities[2].text).ops.map((o) => o.op), ['bell']);
});

test('Kin by lot when it rises; a dead Kin is drawn again, the Shroud kept', () => {
  const { state, monster, P } = setup();
  assert.equal(kinOf(state), P[0]);
  monster.shroud = 3;
  P[0].dead = true;
  assert.equal(kinOf(state, () => 0), P[1]);
  assert.equal(monster.shroud, 3);
});

test('Chewing the Shroud: it sees the Kin: Shroud +1, +1 toughness, no move, no injury; from 2 the Kin wastes (−1 die)', () => {
  const { state, monster, turn, P } = setup();
  const start = monster.pos;
  const dice = turnLimits(state, null, P[0]).dice;
  turn('Chewing the Shroud');
  assert.equal(monster.shroud, 1);
  assert.equal(monster.pos, start);
  assert.equal(toughnessOf(monster), 6);
  assert.deepEqual(P[0].injuries, { P: 0, M: 0, S: 0 });
  assert.equal(wasting(state, P[0]), 0);
  turn('Chewing the Shroud');
  assert.equal(wasting(state, P[0]), 1);
  assert.equal(turnLimits(state, null, P[0]).dice, dice - 1);
  assert.equal(wasting(state, P[1]), 0, 'only the Kin');
  for (let k = 0; k < 4; k++) turn('Chewing the Shroud');
  assert.equal(monster.shroud, 4, 'capped');
});

test('a body in the line guards the Kin: no chew; it comes for the Kin instead', () => {
  const { g, board, state, monster, turn, P } = setup({ ps: [[8, 4], [5, 4]] });
  assert.ok(gazeCells(board, monster.pos, P[0].pos).includes(P[1].pos));
  assert.equal(chewCheck(state, board, monster.pos).why, 'guard');
  turn('Chewing the Shroud');
  assert.equal(monster.shroud ?? 0, 0);
  assert.notEqual(monster.pos, g.index(2, 4), 'it moved, toward the Kin');
  assert.equal(state.nachGuarded, 1);
});

test('a wall hides the Kin; beyond 6 spaces it can\'t see them either', () => {
  const { g, board, state, monster, P } = setup({ ps: [[6, 4], [10, 1]] });
  assert.ok(chewCheck(state, board, monster.pos).ok);
  for (let y = 0; y < 9; y++) g.setEdge('v', 5, y, 'wall', { silent: true });
  assert.equal(chewCheck(state, board, monster.pos).why, 'walls');
  for (let y = 0; y < 9; y++) g.setEdge('v', 5, y, null, { silent: true });
  P[0].pos = g.index(12, 4);
  assert.equal(chewCheck(state, board, monster.pos).why, 'far');
});

test('the Bell: the Kin\'s row, fixed as it rolls; everyone still in it takes the die; step out and it misses', () => {
  const { g, board, state, monster, turn, P, ctx } = setup({ ps: [[6, 4], [10, 4]] });
  assert.equal(bellRow(state, board, monster), 4);
  const before = P.map((p) => p.injuries.S);
  P[1].pos = g.index(10, 2);   // stepped out
  turn('The Bell', 4);
  assert.ok(P[0].injuries.S > before[0]);
  assert.equal(P[1].injuries.S, before[1]);
  // declared: the row goes on the intent
  monster.intents = null;
  const rolls = [6, 6];
  declareIntent(state, board, monster, { ...ctx, randInt: () => rolls.shift() - 1 }, []);
  assert.ok(monster.intents.every((i) => i.row === g.coords(P[0].pos).y));
});

test('the coin: beside it, an Obol and a free die of the giver\'s Faith need: Shroud to 0, no more chewing tonight', () => {
  const { g, board, state, monster, turn, P } = setup({ ps: [[3, 4], [10, 1]] });
  monster.shroud = 3;
  const me = P[0];
  me.inventory.obolcraft = [{ type: 'attack' }];
  assert.equal(coinNeed(state, me), faithNeed(state, me));
  assert.equal(coinNeed(state, me), 4, 'no character: Faith B, 4+');
  state.cur = 0; state.phase = 'slotting'; state.pool = [{ v: 3, kind: 'black' }, { v: 4, kind: 'black' }]; state.slots = []; state.defSlots = [];
  assert.equal(applyAction(state, board, { type: 'coin', seat: 0, die: 0 }).ok, false, 'a 3 is not enough at Faith B');
  assert.ok(applyAction(state, board, { type: 'coin', seat: 0, die: 1 }).ok);
  assert.equal(monster.shroud, 0);
  assert.equal(me.inventory.obolcraft.length, 0);
  assert.equal(state.nach.coined, true);
  assert.equal(NZ.nach.need, 'faith');
  me.pos = g.index(6, 4);
  turn('Chewing the Shroud');
  assert.equal(monster.shroud, 0, 'no more chewing');
  assert.match(nachStatus(state), /coin/);
});

test('a raider (summoned) has no Kin: its chew roll hunts the nearest', () => {
  const { board, state, monster } = setup();
  delete state.nach;
  monster.minion = true;
  markKin(state, monster, () => 0, null);
  assert.equal(state.nach, undefined);
  assert.equal(chewCheck(state, board, monster.pos).why, 'none');
});

test('nothing hidden: the Kin and the Shroud are in the public state', () => {
  const { state, monster } = setup();
  monster.shroud = 2;
  state.mystery.deck = []; state.mystery.flipped = [];
  const s = publicState(state);
  assert.equal(s.nach.kin, 0);
  assert.equal(s.monsters[0].shroud, 2);
});
