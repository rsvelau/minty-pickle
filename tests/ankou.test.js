// The Ankou (designer, 2026-12-14): ★★★, Death's servant of Breton folklore, built from the legend: the Mark, the cart
// on the streets, a companion who walks in, the linchpins (game/ankou.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, applyTrackEffect } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS, LAIRS } from '../src/game/cards/evidence.js';
import { cellRange } from '../src/game/cards/injuries.js';
import { ensureMark, markedOf, canFetch, cartRises, pinsPulled, ankouOf, shyHorses } from '../src/game/ankou.js';

const AN = MONSTER_BY_ID.ankou;

// A street 20 x 9 with a house in the top right: floors (12..16, 0..3), walled, one door at (14,3)-(14,4).
// Players at `ps`; the Ankou at `at`; every die rolls `die`.
function setup({ at = [2, 6], ps = [[14, 1], [6, 6]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (let y = 0; y < 4; y++) for (let x = 12; x < 17; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'floor' }, { silent: true });
  for (let x = 12; x < 17; x++) g.setEdge('h', x, 4, x === 14 ? 'door' : 'wall', { silent: true });
  for (let y = 0; y < 4; y++) { g.setEdge('v', 12, y, 'wall', { silent: true }); g.setEdge('v', 17, y, 'wall', { silent: true }); }
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'ankou', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const act = (name) => {
    const a = AN.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const dmg = (events, pl) => events.filter((e) => e.type === 'damage' && e.seat === pl.seat).map((e) => e.amount);
  // Seat `seat` acts with `dice` rolled and none slotted.
  const roll = (seat, dice) => { state.cur = seat; state.pool = dice.map((v) => ({ kind: 'black', v })); state.slots = []; state.defSlots = []; state.phase = 'slotting'; };
  return { g, board, state, monster, ctx, act, dmg, roll, P: state.players, at: (x, y) => g.index(x, y) };
}

test('the card: no health, toughness 4, 2 dice, ★★★; a Semi-Corporeal Spirit weak to Magic alone; an objective, not a Kill', () => {
  assert.deepEqual([AN.hp, AN.toughness, AN.badge, AN.stars], [null, 4, 2, 3]);
  assert.deepEqual(AN.traits, ['Semi-Corporeal', 'Spirit']);
  assert.deepEqual(AN.weakness, ['crystal']);
  assert.ok(AN.outdoorsOnly && AN.marks);
  assert.match(AN.objective, /^Break the Cart/);
  assert.ok(!AN.raider, 'no health: not an Incursion raider');
  assert.ok(MONSTER_TEXT.ankou);
  for (const a of AN.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence (2026-12-17): Spiritual, Every Clock Stopped, Hoofprints From Nowhere, Coffin Under the Floorboards, Ossuary', () => {
  assert.deepEqual(AN.evidence, { attack: 'S', observations: ['CK', 'HF', 'GS'], lair: 'OS' });
  assert.ok(AN.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  assert.equal(LAIRS.OS.label, 'Ossuary');
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== AN) assert.notEqual(key(c.evidence), key(AN.evidence), c.name);
});

test('Fetch parses as its own op with 2 dice; "die + 1" and "LoS Attack (die, nearest)" parse too', () => {
  assert.deepEqual(parseAbility('Pursue (8) and Fetch (2 dice)').ops.map((o) => o.op), ['pursue', 'fetch']);
  assert.deepEqual(parseAbility('Fetch (die + 1)').ops[0].dmg, { dice: 1, fixed: 1 });
  const los = parseAbility('LoS Attack (die, nearest)').ops[0];
  assert.equal(los.op, 'los'); assert.ok(los.nearest);
  assert.ok(!parseAbility('LoS Attack (die)').ops[0].nearest);
});

test('the Mark: the most hurt investigator; when they die, the next most hurt', () => {
  const s = setup({ ps: [[14, 1], [6, 6], [8, 8]] });
  s.P[1].injuries = { P: 0, M: 0, S: 2 };
  s.P[2].injuries = { P: 1, M: 1, S: 0 };
  assert.equal(ensureMark(s.state, s.board, s.monster), s.P[1]);
  s.P[1].dead = true;
  assert.equal(markedOf(s.state, s.monster), null);
  assert.equal(ensureMark(s.state, s.board, s.monster), s.P[2]);
});

test('Drive On: the cart keeps to the streets; a companion walks in through the door and strikes the one he has come for indoors', () => {
  const s = setup();
  s.monster.marked = 0;   // P1, inside the house
  const ev = s.act('Drive On');
  assert.equal(s.g.cells[s.monster.pos].area, 'outdoor', 'never into the building');
  assert.ok(canFetch(s.board, s.monster, s.monster.pos, s.P[0]));
  assert.deepEqual(s.dmg(ev, s.P[0]), [6], 'struck for 2 dice (3 + 3)');
  assert.deepEqual(s.dmg(ev, s.P[1]), [], 'no one else');
});

test('the companion reaches only `reach` spaces from the cart, and never through a wall', () => {
  const s = setup();
  const reach = ankouOf('ankou').reach;
  s.P[0].pos = s.at(14, 0);
  assert.ok(canFetch(s.board, s.monster, s.at(14, 4), s.P[0]), 'through the door');
  assert.ok(!canFetch(s.board, s.monster, s.at(14, 4 + reach + 2), s.P[0]), 'too far to walk');
  // From just outside the west wall (3 spaces as the crow flies) it's 11 steps round by the door: too far.
  assert.ok(!canFetch(s.board, s.monster, s.at(11, 0), s.P[0]), 'round by the door, not through the wall');
});

test('Death keeps his distance: of the spaces within the drive from which the companion reaches the Marked, the one farthest from the rest', () => {
  const s = setup({ at: [2, 4], ps: [[9, 6], [9, 7]] });
  s.monster.marked = 0;
  s.act('Drive On');
  assert.ok(canFetch(s.board, s.monster, s.monster.pos, s.P[0]), 'still in reach of the Marked');
  assert.ok(cellRange(s.g, s.monster.pos, s.P[1].pos) >= 4, `kept away from P2 (stopped at ${s.monster.pos})`);
});

test('a linchpin: beside the cart, a 6; Death\'s touch, the Mark moves to whoever pulled it, and the horses bolt away', () => {
  const s = setup({ at: [6, 5], ps: [[14, 1], [6, 6]] });
  s.monster.marked = 0;
  s.state.midnightRound = s.state.round;
  s.roll(1, [5]);
  assert.equal(applyAction(s.state, s.board, { type: 'unpin', seat: 1, die: 0 }).ok, false, 'a 5 will not do');
  s.roll(1, [6, 2]);
  const r = applyAction(s.state, s.board, { type: 'unpin', seat: 1, die: 0 });
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.pins, 1);
  assert.equal(s.monster.marked, 1, 'he has come for P2 now');
  assert.ok(r.events.some((e) => e.type === 'damage' && e.seat === 1), 'Death\'s touch');
  assert.ok(cellRange(s.g, s.monster.pos, s.P[1].pos) > 1, 'the cart bolted');
});

test('one linchpin a round; with all of them pulled the wheel comes off and the objective is done', () => {
  const s = setup({ at: [6, 5], ps: [[14, 1], [6, 6]] });
  s.state.midnightRound = s.state.round - 3;   // (an objective takes hold 3 rounds after he rises)
  const pull = () => {
    s.P[1].pos = s.monster.pos === s.at(6, 6) ? s.at(6, 7) : s.monster.pos;   // beside (or on) the cart
    s.P[1].injuries = { P: 0, M: 0, S: 0 };
    s.roll(1, [6]);
    return applyAction(s.state, s.board, { type: 'unpin', seat: 1, die: 0 });
  };
  assert.ok(pull().ok);
  const again = pull();
  assert.equal(again.ok, false);
  assert.match(again.error, /next round/);
  for (let k = 1; k < ankouOf('ankou').pins; k++) { s.state.round++; s.state.midnightRound = s.state.round - 3; const r = pull(); assert.ok(r.ok, r.error); }
  assert.equal(pinsPulled(s.monster), ankouOf('ankou').pins);
  assert.ok(s.monster.wheelOff || !s.state.monsters.includes(s.monster));
  assert.ok(s.state.objectiveDone, 'the Break the Cart objective');
});

test('shying horses: a blow through his toughness, or Magic, and the cart does not move on its next turn', () => {
  const s = setup();
  s.monster.marked = 0;
  assert.equal(shyHorses(s.monster, 0, 'iron'), '', 'nothing through, not Magic: no shying');
  assert.match(shyHorses(s.monster, 0, 'crystal'), /shy/);
  const from = s.monster.pos;
  s.act('Drive On');
  assert.equal(s.monster.pos, from, 'held where it was');
  assert.ok(!s.monster.shy, 'for that turn only');
  assert.doesNotMatch(shyHorses(s.monster, 5, 'iron'), /the cart won't move/, 'steady the turn after: no shying twice running');
  assert.ok(!s.monster.shy);
  s.act('Drive On');
  assert.notEqual(s.monster.pos, from);
});

test('The Head Turns hits everyone he can see; the Scythe everyone beside the cart', () => {
  const s = setup({ at: [5, 6], ps: [[8, 6], [5, 2]] });
  s.monster.marked = 0;
  s.monster.intents = [{ roll: 4, ability: 1, name: 'The Head Turns', kind: 'spiritual', text: 'LoS Attack (die)', ...parseAbility('LoS Attack (die)') }];
  const ev = [];
  executeIntent(s.state, s.board, s.monster, s.ctx, ev);
  assert.equal(s.dmg(ev, s.P[0]).length, 1);
  assert.equal(s.dmg(ev, s.P[1]).length, 1, 'behind him too: his head turns all the way round');
  const t = setup({ at: [5, 6], ps: [[6, 6], [9, 6]] });
  t.monster.marked = 0;
  const e2 = t.act('The Scythe');
  assert.equal(t.dmg(e2, t.P[0]).length, 1);
  assert.equal(t.dmg(e2, t.P[1]).length, 0);
});

test('the weakness track: 4 Magic hits work a linchpin loose', () => {
  const s = setup();
  applyTrackEffect(s.monster, AN, 'A linchpin works loose', s.state);
  assert.equal(pinsPulled(s.monster), 1);
  assert.equal(AN.weaknessTrack.find((w) => w.hits === 4).text, 'A linchpin works loose');
});

test('the cart rises in the street nearest his Lair when the Lair is indoors', () => {
  const s = setup();
  const c = cartRises(s.board, s.at(14, 1));
  assert.equal(s.g.cells[c].area, 'outdoor');
  assert.equal(c, s.at(14, 4), 'out through the door');
  assert.equal(cartRises(s.board, s.at(3, 3)), s.at(3, 3), 'outdoors already: there');
});
