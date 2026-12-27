// Facing (designer, 2026-12-15: game/facing.js), the Pontianak (★, the nail from behind) and the Jiangshi (★★★, Breath
// and the talisman from in front).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent, wouldHit } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { skillStatus } from '../src/game/skills.js';
import { faceToward, inFront, objectiveCell, objectiveCells, sideCell } from '../src/game/facing.js';
import { breathPrey } from '../src/game/jiangshi.js';
import { scriptOf } from '../src/game/objectives/scripts.js';

const PO = MONSTER_BY_ID.pontianak, JS = MONSTER_BY_ID.jiangshi;

// An open yard 20 x 9; players at `ps`; the monster `kind` at `at`; every die rolls `die`. Midnight 3 rounds ago
// (the seal holds), unless `early`.
function setup({ kind = 'pontianak', at = [5, 4], ps = [[8, 4], [16, 8]], die = 3, early = false } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  state.mystery = { ...state.mystery, monster: kind, revealed: true };
  state.midnightRound = state.round - (early ? 1 : 3);
  const monster = { id: 'm1', kind, pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const card = MONSTER_BY_ID[kind];
  const turn = (name) => {
    const a = card.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const dmg = (events, pl) => events.filter((e) => e.type === 'damage' && e.seat === pl.seat).map((e) => e.amount);
  const pool = (vals, seat = 0) => { state.cur = seat; state.phase = 'slotting'; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, ctx, turn, dmg, pool, P: state.players };
}

test('the cards: the Pontianak ★ Mental, the Jiangshi ★★★ Physical, both with no health; their abilities parse', () => {
  assert.deepEqual([PO.hp, PO.badge, PO.stars, PO.facing, PO.seal.item], [null, 2, 1, 'behind', 'nail']);
  assert.deepEqual([JS.hp, JS.badge, JS.stars, JS.facing, JS.seal.item, JS.seal.mark, JS.seal.min], [null, 2, 3, 'front', 'paper', 'written', 5]);
  assert.deepEqual(PO.weakness, ['iron']);
  assert.deepEqual(JS.weakness, ['fire']);
  assert.ok(JS.breath);
  for (const c of [PO, JS]) {
    assert.doesNotMatch(c.objective, /^Kill/);
    assert.equal(MONSTER_TEXT[c.id].track.length, c.weaknessTrack.length);
    for (const a of c.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  }
  assert.deepEqual(scriptOf('pontianak').needs, ['outdoor']);
  assert.deepEqual(scriptOf('jiangshi').needs, ['curio', 'church']);
});

test('their evidence is their own', () => {
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const m of [PO, JS, MONSTER_BY_ID.ghul]) for (const c of MONSTER_CARDS) if (c !== m) assert.notEqual(key(c.evidence), key(m.evidence), `${m.name} / ${c.name}`);
});

test('it faces the one it hunts along the longer axis; behind and in front are the spaces either side', () => {
  const s = setup({ ps: [[9, 5], [16, 8]] });
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.deepEqual(s.monster.facing, [1, 0], 'P1 is 4 east, 1 south: east');
  const back = (cells) => objectiveCells(s.board, s.monster).sort((a, b) => a - b).join() === cells.map(([x, y]) => s.g.index(x, y)).sort((a, b) => a - b).join();
  assert.ok(back([[4, 3], [4, 4], [4, 5]]), 'her back: the three spaces west of her');
  assert.equal(sideCell(s.board, s.monster, 'front'), s.g.index(6, 4));
  faceToward(s.board, s.monster, s.g.index(5, 0));
  assert.deepEqual(s.monster.facing, [0, -1]);
  assert.ok(back([[4, 5], [5, 5], [6, 5]]));
  // A diagonal keeps the way it faced, if that's one of the two.
  faceToward(s.board, s.monster, s.g.index(7, 2));
  assert.deepEqual(s.monster.facing, [0, -1]);
});

test('in front is the half of the board it faces, and its own space; beside and behind are not', () => {
  const s = setup();
  s.monster.facing = [1, 0];
  const at = (x, y) => inFront(s.board, s.monster, s.g.index(x, y));
  assert.ok(at(6, 4) && at(6, 3) && at(6, 5) && at(5, 4));
  assert.ok(!at(5, 3) && !at(5, 5) && !at(4, 4) && !at(4, 3));
});

test('no open space behind her (a wall, the board edge): the nail can’t go in from there', () => {
  const s = setup({ at: [0, 4], ps: [[2, 4], [16, 8]] });
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(objectiveCell(s.board, s.monster), -1);
});

test('the nail: from directly behind her, with a free 4+, once it holds; then she is beaten', () => {
  const s = setup({ ps: [[8, 4], [1, 4]] });
  declareIntent(s.state, s.board, s.monster, s.ctx, []);   // she faces P1, to the east
  const P2 = s.P[1];
  s.pool([3, 2], 1);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 }).ok, false, 'no nail');
  P2.carry = [{ item: 'nail' }];
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 }).ok, false, 'not behind her yet');
  P2.pos = s.g.index(4, 4);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 }).ok, false, 'a 3 won’t do');
  s.pool([4, 2], 1);
  const sk = skillStatus(s.state, s.board, P2).find((e) => e.item === 'seal');
  assert.equal(sk.status, 'now', sk.why);
  assert.ok(applyAction(s.state, s.board, sk.action).ok);
  assert.ok(s.state.objectiveDone);
  assert.ok(s.state.won);
  assert.equal(P2.carry.length, 0, 'the nail is in');
});

test('the nail won’t hold until 3 rounds after she rises', () => {
  const s = setup({ ps: [[8, 4], [4, 4]], early: true });
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  s.P[1].carry = [{ item: 'nail' }];
  s.pool([6], 1);
  const r = applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 });
  assert.equal(r.ok, false);
  assert.ok(!s.state.objectiveDone);
});

test('she strikes the one she hunts; someone straight beside or behind her is out of reach of her blows', () => {
  const s = setup({ ps: [[6, 4], [4, 4]], die: 3 });
  s.monster.facing = [-1, 0];   // she faced P2 last; P1 (east, beside her now) is the nearest by seat
  const ev = s.turn('Frangipani on the Wind');
  assert.equal(s.dmg(ev, s.P[0]).length, 1);
  assert.equal(s.dmg(ev, s.P[1]).length, 0);
});

test('Breath: the Jiangshi hunts only those who moved this round; no one moved, it finds everyone', () => {
  const s = setup({ kind: 'jiangshi', ps: [[6, 4], [12, 4]] });
  const [A, B] = s.P;
  assert.deepEqual(breathPrey(s.state, s.P), s.P, 'no one moved: everyone');
  B.movedRound = s.state.round;
  assert.deepEqual(breathPrey(s.state, s.P), [B]);
  // A, standing still beside it, is not struck: it goes for B.
  const ev = s.turn('Hop');
  assert.equal(s.dmg(ev, A).length, 0);
  assert.equal(s.dmg(ev, B).length, 1);
});

test('Breath: its Drain Qi strikes only those who moved, of those in reach', () => {
  const s = setup({ kind: 'jiangshi', ps: [[6, 4], [7, 4]] });
  s.P[1].movedRound = s.state.round;
  const ev = s.turn('Drain Qi');
  assert.equal(s.dmg(ev, s.P[0]).length, 0);
  assert.equal(s.dmg(ev, s.P[1]).length, 1);
});

test('a bot looking for a safe space knows that moving is what it hears', () => {
  const s = setup({ kind: 'jiangshi', ps: [[7, 4], [12, 4]] });
  s.P[1].movedRound = s.state.round;
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  s.monster.intents = [{ roll: 1, ability: 0, name: 'Hop', text: 'Pursue (6) and Attack (die + 2)', ...parseAbility('Pursue (6) and Attack (die + 2)') }];
  assert.equal(wouldHit(s.state, s.board, s.monster, 0, s.P[0].pos), false, 'stood still: unheard');
  assert.equal(wouldHit(s.state, s.board, s.monster, 0, s.g.index(6, 4)), true, 'a step closer: heard, and nearest');
});

test('the talisman: written yellow paper, from directly in front of it, with a free 5+', () => {
  const s = setup({ kind: 'jiangshi', ps: [[9, 4], [6, 4]] });
  s.P[0].movedRound = s.state.round;
  declareIntent(s.state, s.board, s.monster, s.ctx, []);   // it faces P1, east: its front is (6,4), where P2 stands
  assert.equal(objectiveCell(s.board, s.monster), s.g.index(6, 4));
  const P2 = s.P[1];
  P2.carry = [{ item: 'paper' }];
  s.pool([6], 1);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 }).ok, false, 'not written yet');
  P2.carry = [{ item: 'paper', written: true }];
  s.pool([4], 1);
  assert.equal(applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 }).ok, false, 'a 4 won’t do');
  s.pool([5], 1);
  assert.ok(applyAction(s.state, s.board, { type: 'seal', seat: 1, die: 0 }).ok);
  assert.ok(s.state.won);
});

test('every step of your own counts as moving (the Jiangshi hears it)', () => {
  const s = setup({ kind: 'jiangshi', ps: [[12, 4], [16, 8]] });
  s.state.cur = 0; s.state.phase = 'idle';
  assert.ok(applyAction(s.state, s.board, { type: 'roll', seat: 0 }).ok);
  s.state.pool = [{ v: 2, kind: 'black' }];
  assert.ok(applyAction(s.state, s.board, { type: 'slot', seat: 0, die: 0, to: 'move' }).ok);
  assert.ok(applyAction(s.state, s.board, { type: 'move', seat: 0 }).ok);
  for (let k = 0; k < 4 && s.state.phase === 'choosing'; k++) applyAction(s.state, s.board, { type: 'choose', seat: 0, cell: s.state.options[0].i });
  assert.equal(s.P[0].movedRound, s.state.round);
  assert.notEqual(s.P[1].movedRound, s.state.round);
});
