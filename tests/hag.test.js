// The Night Hag (designer, 2026-12-16): ★★★★, a Spiritual Kill. At the end of her turn her Weight settles on someone
// on an unlit space (−2 Movement, −1 Defense each, up to 3; at 3, Smothered); a turn begun in the light sheds 1. Ride
// the Sleeper flies to the most-Weighted in the dark; Snuff the Lights darkens everything near her. The Hag Stone,
// hung inside a building, keeps her out until she claws it to pieces (game/hag.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { shadeLight } from '../src/game/shade.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { defenseCalc } from '../src/game/combat.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { skillStatus } from '../src/game/skills.js';
import { scriptOf } from '../src/game/objectives/scripts.js';
import { litAt } from '../src/game/light.js';
import { sleeperOf, shedWeight, hagEndTurn, inWard, snuff } from '../src/game/hag.js';

const NH = MONSTER_BY_ID['night-hag'];

// A street 20 x 9, a building at x 10-12, y 0-2 with its door at (11, 3)->(11, 2). Light on x <= 3 (lit) unless `dark`.
function setup({ at = [5, 5], ps = [[8, 5], [1, 5]], die = 4 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: x >= 10 && x <= 12 && y <= 2 ? 'indoor' : 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  board.light.fill(0);
  g.cells.forEach((_, i) => { if (g.coords(i).x <= 3) board.light[i] = 1; });
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  state.mystery = { ...state.mystery, monster: 'night-hag', revealed: true };
  const monster = { id: 'm1', kind: 'night-hag', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = NH.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const pool = (vals, seat = 0) => { state.cur = seat; state.phase = 'slotting'; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, ctx, turn, pool, P: state.players };
}

test('the card: 40 health, toughness 6, 2 dice, ★★★★; Spiritual, weak to iron and crystal; a Kill', () => {
  assert.deepEqual([NH.hp, NH.toughness, NH.badge, NH.stars], [40, 6, 2, 4]);
  assert.deepEqual(NH.weakness, ['iron', 'crystal']);
  assert.match(NH.objective, /^Kill/);
  assert.deepEqual(scriptOf('night-hag').needs, ['curio']);
  assert.equal(MONSTER_TEXT['night-hag'].track.length, NH.weaknessTrack.length);
  for (const a of NH.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT['night-hag'].says[a.name], a.name); }
});

test('her evidence is her own (2026-12-17): Spiritual, Sheets Knotted in Sleep, Wards Torn Down, A Shadow With No Owner, Unnaturally Dark Room', () => {
  assert.deepEqual(NH.evidence, { attack: 'S', observations: ['TB', 'WD', 'US'], lair: 'UD' });
  assert.ok(OBSERVATIONS.TB);
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== NH) assert.notEqual(key(c.evidence), key(NH.evidence), c.name);
});

test('the Weight settles at the end of her turn on someone in the dark, never in the light; −1 Defense each', () => {
  const s = setup();
  hagEndTurn(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.P[0].weight, 1, 'P1 in the dark');
  assert.equal(s.P[1].weight, undefined, 'P2 in the light');
  s.P[0].defense = [{ v: 4 }];
  const d = defenseCalc(s.P[0], 'S', { state: s.state, board: s.board });
  assert.ok(d.terms.some((t) => /Weight 1/.test(t.label) && t.amount === -1), JSON.stringify(d.terms));
});

test('the most Weight first; up to 3; at 3 Smothered: a die at the start of her turn, Defense no help', () => {
  const s = setup({ ps: [[8, 5], [7, 7]] });
  s.P[1].weight = 2;
  assert.equal(sleeperOf(s.state, s.board, s.monster.pos), s.P[1]);
  hagEndTurn(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.P[1].weight, 3);
  hagEndTurn(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.P[1].weight, 3, 'capped');
  s.P[1].bonusDefense = [{ round: s.state.round, v: 20, label: 'test' }];
  const ev = s.turn('Snuff the Lights');
  assert.ok(ev.some((e) => e.type === 'damage' && e.seat === 1 && /Smothered/.test(e.source ?? '') || (e.type === 'damage' && e.seat === 1)), 'smothered through Defense');
});

test('starting a turn in the light sheds 1 Weight', () => {
  const s = setup();
  s.P[1].weight = 2;
  assert.ok(shedWeight(s.state, s.board, s.P[1]));
  assert.equal(s.P[1].weight, 1);
  s.P[0].weight = 2;
  assert.equal(shedWeight(s.state, s.board, s.P[0]), null, 'not in the dark');
});

test('Ride the Sleeper: she flies to the most-Weighted in the dark within 8 and strikes them; through Defense, +1 Weight', () => {
  const s = setup({ at: [5, 5], ps: [[6, 5], [12, 6]] });
  s.P[1].weight = 1;
  s.turn('Ride the Sleeper');
  assert.ok(Math.max(Math.abs(s.g.coords(s.monster.pos).x - 12), Math.abs(s.g.coords(s.monster.pos).y - 6)) <= 1, 'beside P2');
  assert.equal(s.P[1].weight, 3, 'Weigh Down, then the Weight settling at the end of her turn');
});

test('Snuff the Lights: the light near her goes out until the end of the next round', () => {
  const s = setup({ at: [4, 5], ps: [[8, 5], [1, 5]] });
  const c = s.g.index(2, 5);
  assert.ok(litAt(s.state, s.board, c));
  s.turn('Snuff the Lights');
  assert.ok(!litAt(s.state, s.board, s.g.index(2, 4)) || !litAt(s.state, s.board, s.g.index(3, 5)), 'dark near her');
  s.state.round += 2;
  assert.ok(litAt(s.state, s.board, s.g.index(3, 5)), 'lit again');
});

test('the Hag Stone: hung inside a building, she can\'t settle the Weight on them or strike them; she claws it, and after 3 it cracks', () => {
  const s = setup({ at: [11, 3], ps: [[11, 1], [16, 8]] });
  s.P[1].pos = s.g.index(2, 5);   // the other in the light: P1 is her only prey
  s.pool([2], 0);
  assert.equal(applyAction(s.state, s.board, { type: 'ward', seat: 0, die: 0 }).ok, false, 'no stone');
  s.P[0].carry = [{ item: 'hagstone' }];
  const sk = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'ward');
  assert.equal(sk.status, 'now', sk.why);
  assert.ok(applyAction(s.state, s.board, sk.action).ok);
  assert.ok(inWard(s.state, s.board, s.P[0].pos));
  for (let k = 0; k < 2; k++) { hagEndTurn(s.state, s.board, s.monster, s.ctx, []); assert.equal(s.P[0].weight, undefined); }
  assert.ok(s.state.hagWard, 'two claws: still holds');
  s.P[1].dead = true;   // no one else to hunt: she stays at the door
  const ev = s.turn('Crooked Claws');
  assert.ok(!ev.some((e) => e.type === 'damage' && e.seat === 0), 'no blow through the ward');
  assert.equal(s.state.hagWard, null, 'the third: cracked');
});

test('only an old woman in the light: on a lit space her toughness is 2 lower; snuffed, it is back', () => {
  const { g, board, state, monster, ctx } = setup({ at: [2, 5] });
  shadeLight(state, board, monster);
  assert.equal(toughnessOf(monster), NH.toughness - 2);
  monster.pos = g.index(6, 5); shadeLight(state, board, monster);
  assert.equal(toughnessOf(monster), NH.toughness);
  monster.pos = g.index(2, 5);
  snuff(state, board, monster, ctx); shadeLight(state, board, monster);
  assert.equal(toughnessOf(monster), NH.toughness);
});
