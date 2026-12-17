// The Kelpie (designer, 2026-12-16): ★, a Spiritual Kill, or Bridle it. Its blow through Defense sticks the one hit
// fast to its hide; it gallops for the water with them and drags them under. From then the teammates have 2 turns to
// pull them free (any free 4+, from beside them; or theirs) before they drown. The bridle (Outdoor Store) slipped on
// with a free 6 from beside it wins the night (game/kelpie.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, declareIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { skillStatus } from '../src/game/skills.js';
import { scriptOf } from '../src/game/objectives/scripts.js';
import { stuckTo, isShore } from '../src/game/kelpie.js';

const KE = MONSTER_BY_ID.kelpie;

// A yard 20 x 9 with a river along the bottom row (y 8). Players at `ps`; the Kelpie at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [16, 2]], die = 6 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), y === 8 ? { area: 'water', sub: 'river' } : { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 0), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  state.mystery = { ...state.mystery, monster: 'kelpie', revealed: true };
  state.midnightRound = state.round - 3;
  const monster = { id: 'm1', kind: 'kelpie', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = KE.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  // The Kelpie's own turn (holding someone): declared, then played.
  const hold = () => { declareIntent(state, board, monster, ctx, []); const ev = []; executeIntent(state, board, monster, ctx, ev); return ev; };
  const pool = (vals, seat = 0) => { state.cur = seat; state.phase = 'slotting'; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, ctx, turn, hold, pool, P: state.players };
}
const at = (s, pl) => s.g.coords(pl.pos);

test('the card: 14 health, toughness 5, 2 dice, ★; Spiritual, weak to iron and salt; Kill or Bridle', () => {
  assert.deepEqual([KE.hp, KE.toughness, KE.badge, KE.stars], [14, 5, 2, 1]);
  assert.deepEqual(KE.weakness, ['iron', 'salt']);
  assert.match(KE.objective, /^Kill or Bridle/);
  assert.deepEqual([KE.seal.item, KE.seal.min, KE.seal.from], ['bridle', 6, 'beside']);
  assert.deepEqual(scriptOf('kelpie').needs, ['outdoor']);
  assert.equal(MONSTER_TEXT.kelpie.track.length, KE.weaknessTrack.length);
  for (const a of KE.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT.kelpie.says[a.name], a.name); }
});

test('its evidence is its own (2026-12-17): Spiritual, Drag Marks to the Water, Hoofprints From Nowhere, A Wall of Missing Posters, Hidden Cavern', () => {
  assert.deepEqual(KE.evidence, { attack: 'S', observations: ['WT', 'HF', 'VN'], lair: 'HC' });
  assert.ok(KE.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== KE) assert.notEqual(key(c.evidence), key(KE.evidence), c.name);
});

test('Stuck Fast: a Gentle Nuzzle through Defense sticks them, and it gallops for the water with them at once', () => {
  const s = setup({ ps: [[6, 1], [16, 2]] });
  s.turn('Gentle Nuzzle');
  assert.equal(stuckTo(s.state, s.monster), s.P[0]);
  // 6 spaces from the river: 5 this turn, one short of the shore (y 7).
  assert.equal(at(s, s.P[0]).y, 6);
  assert.equal(s.monster.pos, s.P[0].pos, 'it shares their space');
  assert.equal(s.P[0].drowning, undefined);
});

test('a blocked blow doesn\'t stick', () => {
  const s = setup({ ps: [[6, 4], [16, 2]] });
  s.P[0].defense = [{ v: 6 }, { v: 6 }, { v: 6 }];
  s.state.defSlots = [];
  s.P[0].bonusDefense = [{ round: s.state.round, v: 20, label: 'test' }];
  s.turn('Gentle Nuzzle');
  assert.equal(stuckTo(s.state, s.monster), null);
});

test('To the Water: at the shore it drags them into the shallows; after 2 teammates\' turns they drown', () => {
  const s = setup({ ps: [[6, 6], [16, 2], [17, 2]] });
  s.turn('Gentle Nuzzle');
  const v = s.P[0];
  assert.ok(v.drowning !== undefined, 'one step to the shore, and under');
  assert.ok(s.g.cells[v.pos].area === 'water');
  assert.ok(isShore(s.board, s.monster.pos), 'it stands at the edge');
  // The victim's own turn doesn't count; each teammate's does.
  s.pool([1], 0); assert.ok(applyAction(s.state, s.board, { type: 'end', seat: 0 }).ok);
  assert.ok(!v.dead);
  s.pool([1], 1); assert.ok(applyAction(s.state, s.board, { type: 'end', seat: 1 }).ok);
  assert.ok(!v.dead, 'one teammate turn gone');
  s.pool([1], 2); assert.ok(applyAction(s.state, s.board, { type: 'end', seat: 2 }).ok);
  assert.ok(v.dead, 'the second: drowned');
  assert.equal(stuckTo(s.state, s.monster), null);
  assert.equal(s.g.cells[v.pos].area, 'outdoor', 'what they carried washes up at the edge');
});

test('pull free: a teammate beside them with any free 4+, even from the water', () => {
  const s = setup({ ps: [[6, 6], [7, 7]] });
  s.turn('Gentle Nuzzle');
  const v = s.P[0], h = s.P[1];
  assert.ok(v.drowning !== undefined);
  s.pool([3], 1);
  assert.equal(applyAction(s.state, s.board, { type: 'unstick', seat: 1, die: 0 }).ok, false, 'a 3 won\'t do');
  s.pool([4], 1);
  const sk = skillStatus(s.state, s.board, h).find((e) => e.item === 'unstick');
  assert.equal(sk.status, 'now', sk.why);
  assert.ok(applyAction(s.state, s.board, sk.action).ok);
  assert.equal(stuckTo(s.state, s.monster), null);
  assert.equal(v.stuck, undefined);
  assert.notEqual(s.g.cells[v.pos].area, 'water', 'back up on the shore');
});

test('pull free: the victim themselves, on land; not a teammate from afar', () => {
  const s = setup({ ps: [[6, 2], [16, 2]] });
  s.turn('Gentle Nuzzle');
  s.pool([5], 1);
  assert.equal(applyAction(s.state, s.board, { type: 'unstick', seat: 1, die: 0 }).ok, false, 'too far');
  s.pool([5], 0);
  assert.ok(applyAction(s.state, s.board, { type: 'unstick', seat: 0, die: 0 }).ok);
  assert.equal(stuckTo(s.state, s.monster), null);
  assert.notEqual(s.monster.pos, s.P[0].pos, 'it steps off them');
});

test('holding someone it rolls no dice: its turn is the drag', () => {
  const s = setup({ ps: [[6, 1], [16, 2]] });
  s.turn('Gentle Nuzzle');
  assert.equal(at(s, s.P[0]).y, 6);
  s.hold();
  assert.ok(s.P[0].drowning !== undefined, 'the next turn: the shore, and under');
});

test('the bridle: from beside it with a free 6, the night is won; not while stuck fast to it', () => {
  const s = setup({ ps: [[6, 4], [16, 2]] });
  const P1 = s.P[0];
  s.pool([6], 0);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 0, die: 0 }).ok, false, 'no bridle');
  P1.carry = [{ item: 'bridle' }];
  s.pool([5], 0);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 0, die: 0 }).ok, false, 'a 5 won\'t do');
  P1.stuck = s.monster.id; s.monster.stuck = 0; P1.pos = s.monster.pos;
  s.pool([6], 0);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 0, die: 0 }).ok, false, 'hands stuck fast');
  delete P1.stuck; s.monster.stuck = null; P1.pos = s.g.index(6, 5);   // diagonally beside it
  s.pool([6], 0);
  const sk = skillStatus(s.state, s.board, P1).find((e) => e.item === 'seal');
  assert.equal(sk.status, 'now', sk.why);
  assert.ok(applyAction(s.state, s.board, sk.action).ok);
  assert.ok(s.state.won);
  assert.equal(s.state.monsters.length, 0);
});

test('there is only one bridle, and it sinks with a carrier who drowns', () => {
  assert.equal(scriptOf('kelpie').steps.find((st) => st.item === 'bridle').unique, true);
  const s = setup({ ps: [[6, 6], [16, 2], [17, 2]] });
  s.P[0].carry = [{ item: 'bridle' }];
  s.turn('Gentle Nuzzle');
  s.pool([1], 1); applyAction(s.state, s.board, { type: 'end', seat: 1 });
  s.pool([1], 2); applyAction(s.state, s.board, { type: 'end', seat: 2 });
  assert.ok(s.P[0].dead);
  assert.ok(!(s.state.objective?.dropped ?? []).some((d) => d.item === 'bridle'), 'not washed up');
});
