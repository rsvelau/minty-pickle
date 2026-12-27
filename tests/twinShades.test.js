// The Twin Shades (designer, 2026-12-27): ★★★, the Shade family's second rung: two bodies that mend in the dark and
// bring each other back (game/twinShades.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, toughnessOf, strikeMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, previewRoute } from '../src/game/monsterTurn.js';
import { refreshShades } from '../src/game/shade.js';
import { spawnMonsters, monstersAct } from '../src/game/monsters.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { twinsRoundEnd, twinStatus, twinBackIn } from '../src/game/twinShades.js';

const T = MONSTER_BY_ID['twin-shades'];

// An open yard 24 x 9, dark but for the columns in `lit`; players at `ps`; the twins at `at`; every die rolls `die`.
function setup({ at = [[2, 4], [20, 4]], ps = [[12, 0]], lit = [], die = 3 } = {}) {
  const g = new GridState(24, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(23, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  g.cells.forEach((_, i) => { board.light[i] = lit.includes(g.coords(i).x) ? 1 : 0; });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  state.monsters = at.map((c, k) => { const m = { id: `m${k + 1}`, kind: 'twin-shades', pos: g.index(...c), prev: -1, revealed: true }; armMonster(m); return m; });
  const logs = [];
  const ctx = { state, log: (_, t) => logs.push(t), randInt: () => die - 1 };
  const [a, b] = state.monsters;
  const declare = (name, m = a) => { const x = T.abilities.find((q) => q.name === name); m.intents = [{ roll: 1, ability: 0, name, kind: x.kind, text: x.text, ...parseAbility(x.text) }]; };
  const turn = (name, m = a) => { declare(name, m); const events = []; executeIntent(state, board, m, ctx, events); return events; };
  const kill = (m) => { const ev = []; strikeMonster(state, board, m, 99, null, ctx, ev); return ev; };
  const end = () => { const ev = []; const up = twinsRoundEnd(state, board, ctx, ev); state.round++; return { up, ev }; };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]);
  return { g, board, state, a, b, declare, turn, kill, end, hits, logs, P: state.players, x: (m) => g.coords(m.pos).x };
}

test('the card: two bodies of 10 health, toughness 2, 1 die, ★★★; the Shade\'s evidence exactly', () => {
  assert.deepEqual([T.hp, T.toughness, T.badge, T.stars, T.family, T.pack.count], [10, 2, 1, 3, 'shade', 1]);
  assert.deepEqual(T.evidence, MONSTER_BY_ID.shade.evidence);
  for (const a of T.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT['twin-shades'].says[a.name], a.name); }
  assert.equal(MONSTER_TEXT['twin-shades'].track.length, T.weaknessTrack.length);
});

test('at midnight two rise', () => {
  const s = setup();
  s.state.monsters = []; s.state.config.monster = 'twin-shades';
  s.state.mystery = { ...(s.state.mystery ?? {}), monster: 'twin-shades', spawnCell: s.g.index(5, 5) };
  spawnMonsters(s.state, s.board, [], () => 0.5, () => {});
  assert.deepEqual(s.state.monsters.map((m) => [m.kind, m.hp]), [['twin-shades', 10], ['twin-shades', 10]]);
});

test('toughness 4 in the dark, none in the light', () => {
  const s = setup({ lit: [20] });
  refreshShades(s.state, s.board);
  assert.deepEqual([toughnessOf(s.a), toughnessOf(s.b)], [4, 0]);
});

test('Rush: 6 spaces, into the light too, and 5', () => {
  const s = setup({ at: [[2, 4], [20, 0]], ps: [[8, 4]], lit: [6, 7, 8, 9] });
  assert.deepEqual(s.hits(s.turn('Rush')), [[0, 5]]);
  assert.equal(s.x(s.a), 7);
  assert.equal(s.a.litRound, s.state.round);
});

test('Trade Places: they swap, and each strikes everyone beside it; the danger marks say so', () => {
  const s = setup({ ps: [[3, 4], [19, 4], [12, 0]] });
  s.declare('Trade Places');
  assert.deepEqual(previewRoute(s.state, s.board, s.a)[0].strikes.map((h) => h.seat).sort(), [0, 1]);
  const ev = s.turn('Trade Places');
  assert.deepEqual([s.x(s.a), s.x(s.b)], [20, 2]);
  assert.deepEqual(s.hits(ev).sort(), [[0, 3], [1, 3]]);
});

test('Trade Places: salt light on either holds both; alone it only strikes', () => {
  const s = setup({ ps: [[3, 4]] });
  s.state.lights = [{ kind: 'salt', seat: 0, until: s.state.round + 1, at: s.b.pos, cells: [s.b.pos] }];
  assert.deepEqual(s.hits(s.turn('Trade Places')), [[0, 3]]);
  assert.equal(s.x(s.a), 2);
  s.kill(s.b);
  assert.deepEqual(s.hits(s.turn('Trade Places')), [[0, 3]]);
  assert.equal(s.x(s.a), 2);
});

test('Part Ways: both run up to 6 for the dark, away from each other; one in a trap stays', () => {
  const s = setup({ at: [[10, 4], [12, 4]], lit: [5, 17] });
  s.turn('Part Ways');
  assert.ok(s.x(s.a) <= 6 && s.x(s.b) >= 16, `${s.x(s.a)}, ${s.x(s.b)}`);
  for (const m of [s.a, s.b]) assert.equal(s.board.light[m.pos], 0);
  const h = setup({ at: [[10, 4], [12, 4]] });
  h.b.immobileRounds = 1;
  h.turn('Part Ways');
  assert.equal(h.x(h.b), 12);
});

test('the round over: a hurt twin in the dark heals 3; not if both were lit that round; not in the light', () => {
  const s = setup({ lit: [20] });
  s.a.hp = 2; s.b.hp = 2;
  s.end();
  assert.deepEqual([s.a.hp, s.b.hp], [5, 2], 'the other stands in the light');
  s.a.litRound = s.state.round;            // lit earlier in the round, in the dark again now
  s.end();
  assert.deepEqual([s.a.hp, s.b.hp], [5, 2], 'both were lit');
  s.a.hp = 9;
  s.end();
  assert.equal(s.a.hp, 10, 'up to its full health');
});

test('one falls: no win; it is back beside the other at half health as the second round after ends', () => {
  const s = setup();
  s.kill(s.a);
  assert.notEqual(s.state.phase, 'over');
  assert.equal(twinBackIn(s.state), 2);
  assert.match(twinStatus(s.state, s.b), /2 rounds/);
  assert.equal(s.end().up, null);
  assert.equal(s.end().up, null);
  const { up } = s.end();
  assert.equal(up.hp, 5);
  assert.equal(up.maxHp, 10);
  assert.equal(s.state.monsters.length, 2);
  assert.ok(Math.abs(s.x(up) - s.x(s.b)) <= 1);
  assert.equal(s.state.twinDown, undefined);
});

test('the second falls before that: the night is won', () => {
  const s = setup();
  s.kill(s.a); s.end(); s.end();
  s.kill(s.b);
  assert.equal(s.state.monsters.length, 0);
  assert.ok(s.state.won);
});

test('through the monsters\' own turn: the one that comes back rolls its die at once', () => {
  const s = setup();
  s.kill(s.a);
  s.state.twinDown.round = s.state.round - 2;
  s.declare('Part Ways', s.b);
  monstersAct(s.state, s.board, [], () => 0.5, () => {});
  assert.equal(s.state.monsters.length, 2);
  for (const m of s.state.monsters) { assert.equal(m.intents.length, 1); assert.ok(Array.isArray(m.danger)); }
});
