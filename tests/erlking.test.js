// The Erlking (designer, 2026-12-16): ★★★, a Mental Fae, an escort objective. The Child waits at an Objective marker
// when he rises; carry them home to the Start. His Whisper through the carrier's Defense, a Daughter walked through
// with the Child, or the Child alone beside him: +1 Enchantment. At 3 the Child is Lured and walks to him; beside him,
// Taken (+1 toughness, another Child; the third ends the night). Calm: a teammate beside the Child, a free 4+: −1.
// A blow through his toughness: −1, once a round (game/erlking.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { skillStatus } from '../src/game/skills.js';
import { scriptOf } from '../src/game/objectives/scripts.js';
import { pickUpHere } from '../src/game/objectives/verbs.js';
import { childOf, placeChild, enchant, loosen, daughterStep, childTurn, homeCheck } from '../src/game/erlking.js';

const EK = MONSTER_BY_ID.erlking;

// A yard 20 x 9, the van at the top right (the Start space in front of it). Objective markers at `marks`. Players at
// `ps`; the Erlking at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [16, 2]], die = 6, marks = [[2, 7], [10, 7], [17, 6]] } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 0), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (const m of marks) g.apply(g.index(...m), { marker: 'objective' }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  state.mystery = { ...state.mystery, monster: 'erlking', revealed: true, spawnCell: g.index(0, 0) };
  state.midnightRound = state.round - 3;
  const monster = { id: 'm1', kind: 'erlking', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const lines = [];
  const ctx = { state, log: (_s, t) => lines.push(t), randInt: () => die - 1 };
  const turn = (name) => {
    const a = EK.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const pool = (vals, seat = 0) => { state.cur = seat; state.phase = 'slotting'; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  // The Child in `pl`'s arms (or on the ground at `cell`), at Enchantment `ench`.
  const give = (pl, ench = 0) => { state.objective = { delivered: {}, dropped: [] }; (pl.carry ??= []).push({ item: 'child', ench }); };
  const lay = (cell, ench = 0, lured = false) => { state.objective = { delivered: {}, dropped: [{ item: 'child', ench, cell, ...(lured ? { lured } : {}) }] }; };
  return { g, board, state, monster, ctx, turn, pool, give, lay, lines, P: state.players };
}
const noDefense = (pl) => { pl.bonusDefense = []; };

test('the card: no health, toughness 4, ★★★; Mental Fae, weak to silver and Magic; Bring the Child Home', () => {
  assert.deepEqual([EK.hp, EK.toughness, EK.badge, EK.stars], [null, 4, 2, 3]);
  assert.deepEqual(EK.weakness, ['silver', 'crystal']);
  assert.deepEqual(EK.traits, ['Semi-Corporeal', 'Fae']);
  assert.match(EK.objective, /^Bring the Child Home/);
  assert.deepEqual(scriptOf('erlking').steps.map((s) => s.do), ['find', 'escort']);
  assert.equal(MONSTER_TEXT.erlking.track.length, EK.weaknessTrack.length);
  for (const a of EK.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT.erlking.says[a.name], a.name); }
  assert.deepEqual(parseAbility('Pursue (6) and Whisper (die + 1)').ops.map((o) => o.op), ['pursue', 'attack']);
  assert.ok(parseAbility('Pursue (6) and Whisper (die + 1)').ops[1].whisper);
  assert.deepEqual(parseAbility('Pursue (4) and Daughters (2)').ops.map((o) => [o.op, o.n]), [['pursue', 4], ['daughters', 2]]);
});

test('his evidence is his own (2026-12-17): Mental, A Child\'s Shoe, Roots Overnight, Lights Where No One Walks, Impossible Labyrinth', () => {
  assert.deepEqual(EK.evidence, { attack: 'M', observations: ['CH', 'RF', 'PL'], lair: 'IL' });
  assert.ok(EK.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== EK) assert.notEqual(key(c.evidence), key(EK.evidence), c.name);
});

test('when he rises the Child waits at an Objective marker in the far half from the Start', () => {
  const s = setup({ marks: [[2, 7], [3, 8], [17, 1], [18, 2]] });
  const cell = placeChild(s.state, s.board, s.monster, { ...s.ctx, randInt: (_st, n) => n - 1 }, []);
  const { x } = s.g.coords(cell);
  assert.ok(x <= 3, 'one of the two markers far from the van');
  const c = childOf(s.state);
  assert.equal(c.holder, null);
  assert.equal(c.thing.ench, 0);
});

test('stepping onto the Child takes them by the hand; a Lured Child can\'t be picked up', () => {
  const s = setup();
  s.lay(s.P[0].pos);
  pickUpHere(s.state, s.P[0], s.P[0].pos, () => {});
  assert.equal(childOf(s.state).holder, s.P[0]);
  s.P[0].carry = [];
  s.lay(s.P[1].pos, 3, true);
  pickUpHere(s.state, s.P[1], s.P[1].pos, () => {});
  assert.equal(childOf(s.state).holder, null);
});

test('he comes only for whoever carries the Child: his Whisper is +1 Enchantment', () => {
  // P0 beside him; P1 carries the Child, 6 spaces off.
  const s = setup({ at: [5, 4], ps: [[6, 4], [11, 4]] });
  s.give(s.P[1]);
  noDefense(s.P[1]);
  s.turn('Soft Whispers');
  assert.equal(s.g.coords(s.monster.pos).x, 10, 'he walks past P0 to the carrier');
  assert.equal(childOf(s.state).thing.ench, 1);
  assert.equal(s.P[0].injuries.M ?? 0, 0, 'P0 untouched');
});

test('only the Child hears him: a Whisper the carrier\'s Defense stops still reaches the Child', () => {
  const s = setup({ at: [5, 4], ps: [[6, 4]] });
  s.give(s.P[0]);
  s.P[0].bonusDefense = [{ round: s.state.round, v: 20, label: 'test' }];
  s.turn('Soft Whispers');
  assert.equal(childOf(s.state).thing.ench, 1);
  assert.equal(s.P[0].injuries.M ?? 0, 0, 'the carrier unharmed');
});

test('at 3 the Child lets go, Lured, and runs 3 toward him at once; 3 more each of his turns; beside him, Taken', () => {
  const s = setup({ at: [2, 4], ps: [[12, 4]] });
  s.give(s.P[0], 2);
  enchant(s.state, s.board, s.monster, s.ctx, [], 'test');
  let c = childOf(s.state);
  assert.equal(c.holder, null);
  assert.ok(c.thing.lured);
  assert.equal(s.g.coords(c.cell).x, 9, 'out of their arms and 3 spaces toward him at once');
  const tough = toughnessOf(s.monster);
  childTurn(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.g.coords(childOf(s.state).cell).x, 6);
  childTurn(s.state, s.board, s.monster, s.ctx, []);   // x 3: beside him, Taken
  assert.equal(s.state.erlTaken, 1);
  assert.equal(toughnessOf(s.monster), tough + 1);
  c = childOf(s.state);
  assert.ok(c && !c.thing.lured && c.thing.ench === 0, 'another Child appears');
});

test('Lured beside him, the Child is Taken at once', () => {
  const s = setup({ at: [5, 4], ps: [[6, 4]] });
  s.give(s.P[0], 2);
  enchant(s.state, s.board, s.monster, s.ctx, [], 'test');
  assert.equal(s.state.erlTaken, 1);
  assert.equal(childOf(s.state).holder, null);
});

test('the third Child taken ends the night', () => {
  const s = setup({ at: [2, 4], ps: [[12, 4]] });
  s.state.erlTaken = 2;
  s.lay(s.g.index(3, 4), 3, true);
  childTurn(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.state.phase, 'over');
  assert.ok(!s.state.won);
});

test('a Child alone beside him hears him: +1 at the start of his turn', () => {
  const s = setup({ at: [5, 4], ps: [[12, 4]] });
  s.lay(s.g.index(6, 4));
  childTurn(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(childOf(s.state).thing.ench, 1);
});

test('Calm: a teammate beside the Child spends a free 4+: −1; the carrier can\'t', () => {
  const s = setup({ at: [2, 2], ps: [[10, 4], [11, 4]] });
  s.give(s.P[0], 2);
  s.pool([5, 3], 0);
  assert.ok(!skillStatus(s.state, s.board, s.P[0]).some((e) => e.item === 'calm'), 'not the carrier');
  s.pool([3, 5], 1);
  const e = skillStatus(s.state, s.board, s.P[1]).find((x) => x.item === 'calm');
  assert.equal(e.status, 'now');
  assert.equal(e.action.die, 1, 'the 5 (the 3 won\'t do)');
  assert.ok(applyAction(s.state, s.board, e.action).ok);
  assert.equal(childOf(s.state).thing.ench, 1);
  s.pool([3], 1);
  assert.ok(!applyAction(s.state, s.board, { type: 'calm', seat: 1, die: 0 }).ok);
});

test('a Lured Child calmed below 3 takes the calmer\'s hand', () => {
  const s = setup({ at: [2, 2], ps: [[10, 4], [11, 4]] });
  s.lay(s.g.index(10, 4), 3, true);
  s.pool([6], 1);
  assert.ok(applyAction(s.state, s.board, { type: 'calm', seat: 1, die: 0 }).ok);
  const c = childOf(s.state);
  assert.equal(c.holder, s.P[1]);
  assert.equal(c.thing.ench, 2);
  assert.ok(!c.thing.lured);
});

test('a blow through his toughness loosens his hold: −1, once a round', () => {
  const s = setup();
  s.give(s.P[0], 2);
  assert.equal(loosen(s.state, s.monster, 0), '');
  assert.match(loosen(s.state, s.monster, 2), /loosens/);
  assert.equal(childOf(s.state).thing.ench, 1);
  loosen(s.state, s.monster, 3);
  assert.equal(childOf(s.state).thing.ench, 1, 'once a round');
});

test('His Daughters rise on the road home; the carrier walking through one +1, anyone else disperses it', () => {
  const s = setup({ at: [2, 2], ps: [[6, 4], [7, 4]] });
  s.give(s.P[0]);
  s.turn('His Daughters');
  const d = s.state.erlDaughters;
  assert.equal(d.length, 2);
  // On the carrier's road to the van, ahead of them.
  const start = s.board.startCell();
  const far = (c) => Math.abs(s.g.coords(c).x - s.g.coords(start).x) + Math.abs(s.g.coords(c).y - s.g.coords(start).y);
  for (const c of d) assert.ok(far(c) < far(s.P[0].pos), 'nearer the van than the carrier');
  daughterStep(s.state, s.board, s.P[0], d[0], s.ctx, []);
  assert.equal(childOf(s.state).thing.ench, 1);
  assert.equal(s.state.erlDaughters.length, 2, 'she dances on');
  daughterStep(s.state, s.board, s.P[1], d[1], s.ctx, []);
  assert.equal(s.state.erlDaughters.length, 1, 'only mist');
});

test('home: the carrier on the Start space wins, but only from 3 rounds after he rises', () => {
  const s = setup();
  s.give(s.P[0]);
  s.P[0].pos = s.board.startCell();
  let done = false;
  const opts = (open) => ({ open: () => open, achieve: () => { done = true; } });
  assert.equal(homeCheck(s.state, s.board, s.ctx, [], opts(false)), false);
  assert.ok(!done);
  assert.equal(homeCheck(s.state, s.board, s.ctx, [], opts(true)), true);
  assert.ok(done);
});
