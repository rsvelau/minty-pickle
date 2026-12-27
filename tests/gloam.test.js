// The Gloam (designer, 2026-12-27): ★★, the Shade's cousin; it stands in the dark, reaches into your light and pulls you
// out of it (game/gloam.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, previewRoute, wouldHit, refreshThreat } from '../src/game/monsterTurn.js';
import { shadeLight } from '../src/game/shade.js';
import { litAt } from '../src/game/light.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { gloamStatus } from '../src/game/gloam.js';

const G = MONSTER_BY_ID.gloam;

// An open yard 20 x 9, dark but for the columns in `lit`; players at `ps`; it stands at `at`; every die rolls `die`.
function setup({ at = [2, 4], ps = [[12, 4]], lit = [], die = 3, reach } = {}) {
  const g = new GridState(20, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  g.cells.forEach((_, i) => { board.light[i] = lit.includes(g.coords(i).x) ? 1 : 0; });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'gloam', pos: g.index(...at), prev: -1, revealed: true, ...(reach ? { reach } : {}) };
  armMonster(monster);
  state.monsters = [monster];
  const logs = [];
  const ctx = { state, log: (_, t) => logs.push(t), randInt: () => die - 1 };
  const declare = (name) => {
    const a = G.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
  };
  const turn = (name) => { declare(name); const events = []; executeIntent(state, board, monster, ctx, events); return events; };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]);
  const hold = (seat, kind, r = 1) => { (state.lights ??= []).push({ kind, seat, until: state.round + 1, turn: true, r }); };
  return { g, board, state, monster, declare, turn, hits, hold, logs, P: state.players, x: () => g.coords(monster.pos).x };
}

test('the card: 16 health, toughness 3, 1 die, ★★, Spiritual; a cousin of the Shade, one Observation apart', () => {
  assert.deepEqual([G.hp, G.toughness, G.badge, G.stars, G.cousinOf], [16, 3, 1, 2, 'shade']);
  assert.deepEqual(G.weakness, ['fire', 'holy']);
  const shade = MONSTER_BY_ID.shade.evidence;
  assert.equal(G.evidence.observations.filter((o) => shade.observations.includes(o)).length, 2);
  assert.deepEqual([G.evidence.attack, G.evidence.lair], [shade.attack, shade.lair]);
  for (const a of G.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT.gloam.says[a.name], a.name); }
  assert.equal(MONSTER_TEXT.gloam.track.length, G.weaknessTrack.length);
});

test('toughness 5 in the dark, none in the light', () => {
  const s = setup();
  shadeLight(s.state, s.board, s.monster);
  assert.equal(toughnessOf(s.monster), 5);
  s.board.light[s.monster.pos] = 1;
  shadeLight(s.state, s.board, s.monster);
  assert.equal(toughnessOf(s.monster), 0);
});

test('Long Arms: it stops as soon as someone is in reach, strikes from there, and drags them 2 spaces towards it', () => {
  const s = setup({ at: [2, 4], ps: [[9, 4]] , reach: 4 });
  const ev = s.turn('Long Arms');
  assert.equal(s.x(), 5, '3 steps: 4 spaces from them is enough');
  assert.deepEqual(s.hits(ev), [[0, 4]]);
  assert.equal(s.P[0].pos, s.g.index(7, 4));
  assert.equal(s.monster.reach, 2, 'a strike sets its reach back');
});

test('it reaches into the light from the dark, and never steps in', () => {
  const s = setup({ at: [2, 4], ps: [[7, 4]], lit: [6, 7, 8, 9, 10] });
  s.turn('Long Arms');
  assert.equal(s.x(), 5);
  assert.equal(litAt(s.state, s.board, s.monster.pos), false);
  assert.ok(s.g.coords(s.P[0].pos).x < 7, 'pulled');
});

test('it crosses a lit strip to the dark beyond, but never ends its move in the light', () => {
  const s = setup({ at: [2, 4], ps: [[14, 4]], lit: [4, 5] });
  s.turn('Long Arms');
  assert.equal(s.x(), 8);
  const wide = setup({ at: [3, 4], ps: [[14, 4]], lit: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] });
  wide.turn('Long Arms');
  assert.equal(litAt(wide.state, wide.board, wide.monster.pos), false);
});

test('caught in the light, it goes to the nearest dark on its turn, Close the Dark too', () => {
  const s = setup({ at: [6, 4], ps: [[14, 4]], lit: [5, 6, 7, 8] });
  s.turn('Close the Dark');
  assert.equal(s.x(), 4);
});

test('Hungry: no one in reach, +1 a turn up to 5; Unfurl: +1 as well', () => {
  const s = setup({ at: [0, 4], ps: [[19, 4]] });
  s.monster.mods = { immobile: true };
  const seen = [];
  for (const name of ['Long Arms', 'Close the Dark', 'Unfurl', 'Long Arms']) { s.monster.mods.immobile = true; s.turn(name); seen.push(s.monster.reach); }
  assert.deepEqual(seen, [3, 4, 5, 5]);
  assert.match(gloamStatus(s.state, s.monster), /Reach 5/);
});

test('given the choice, it grabs someone without a light in hand, though they are farther', () => {
  const s = setup({ at: [2, 4], ps: [[4, 4], [8, 2]] });
  s.hold(0, 'torch');
  const ev = s.turn('Long Arms');
  assert.deepEqual(s.hits(ev).map(([seat]) => seat), [1]);
  const both = setup({ at: [2, 4], ps: [[5, 4]] });
  both.hold(0, 'torch', 0);
  assert.deepEqual(both.hits(both.turn('Long Arms')).map(([seat]) => seat), [0], 'no choice: the one with the light');
});

test('a light left on the ground is not a light in hand', () => {
  const s = setup({ at: [2, 4], ps: [[4, 4], [8, 2]] });
  s.state.lights = [{ kind: 'lantern', seat: 0, until: s.state.round + 1, at: s.P[0].pos, cells: [s.P[0].pos] }];
  assert.deepEqual(s.hits(s.turn('Long Arms')).map(([seat]) => seat), [0], 'the nearest');
});

test('someone dragged brings the light they hold: it can light the Gloam up', () => {
  const s = setup({ at: [2, 4], ps: [[4, 4]] });
  s.hold(0, 'candle', 1);
  s.turn('Long Arms');
  assert.equal(s.P[0].pos, s.g.index(3, 4));
  assert.equal(litAt(s.state, s.board, s.monster.pos), true);
  assert.equal(toughnessOf(s.monster), 0);
});

test('a blow that Defense stops drags no one', () => {
  const s = setup({ at: [2, 4], ps: [[4, 4]] });
  s.P[0].defense = [{ v: 6 }, { v: 6 }];
  s.turn('Long Arms');
  assert.equal(s.P[0].pos, s.g.index(4, 4));
});

test('Close the Dark: everyone in the dark within its reach, not those in the light; alone, they are Held', () => {
  const s = setup({ at: [4, 4], ps: [[6, 4], [2, 4], [4, 6]], lit: [2] });
  const ev = s.turn('Close the Dark');
  assert.deepEqual(s.hits(ev), [[0, 3], [2, 3]]);
  assert.equal(s.P[0].darkHeld, 'm1');
  assert.equal(s.P[2].darkHeld, 'm1');
  assert.equal(s.P[1].darkHeld, undefined);
  s.P[1].pos = s.g.index(7, 4);
  refreshThreat(s.state, s.board);
  assert.equal(s.P[0].darkHeld, undefined, 'a teammate beside them');
  s.board.light[s.P[2].pos] = 1;
  refreshThreat(s.state, s.board);
  assert.equal(s.P[2].darkHeld, undefined, 'light on them');
});

test('Held: no moving on your turn, until light falls on you, mid-turn too', () => {
  const s = setup({ at: [4, 4], ps: [[6, 4]] });
  s.P[0].darkHeld = 'm1';
  assert.ok(applyAction(s.state, s.board, { type: 'roll' }).ok);
  assert.equal(s.state.noMove, true);
  s.hold(0, 'torch');
  refreshThreat(s.state, s.board);
  assert.equal(s.state.noMove, false);
  // Pinned as well: the light doesn't undo that.
  const p = setup({ at: [4, 4], ps: [[6, 4]] });
  p.P[0].darkHeld = 'm1'; p.P[0].pinned = true;
  applyAction(p.state, p.board, { type: 'roll' });
  p.hold(0, 'torch');
  refreshThreat(p.state, p.board);
  assert.equal(p.state.noMove, true);
});

test('the torch that cuts its walk short, or a trap, leaves it standing in the light', () => {
  const s = setup({ at: [2, 4], ps: [[14, 4]], lit: [4, 5, 6] });
  s.monster.mods.moveDown = 3;   // Bind
  s.turn('Long Arms');
  assert.equal(litAt(s.state, s.board, s.monster.pos), true);
  assert.equal(toughnessOf(s.monster), 0);
});

test('the preview and the danger marks show its reach', () => {
  const s = setup({ at: [2, 4], ps: [[6, 4], [18, 8]] });
  s.declare('Long Arms');
  const [r] = previewRoute(s.state, s.board, s.monster);
  assert.equal(s.g.coords(r.to).x, 4);
  assert.deepEqual(r.strikes.map((x) => x.seat), [0]);
  assert.equal(wouldHit(s.state, s.board, s.monster, 1, s.g.index(6, 5)), false, 'the first in reach');
  s.declare('Close the Dark');
  assert.equal(wouldHit(s.state, s.board, s.monster, 1, s.g.index(4, 5)), true);
});
