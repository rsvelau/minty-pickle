// The Umbra (designer, 2026-12-27): ★★★★★, the Shade's cousin: each light works on it once a night (game/umbra.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, previewRoute, refreshThreat } from '../src/game/monsterTurn.js';
import { refreshShades } from '../src/game/shade.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { umbraStatus } from '../src/game/umbra.js';

const U = MONSTER_BY_ID.umbra;

function setup({ at = [4, 4], ps = [[12, 4]], lamps = [] } = {}) {
  const g = new GridState(24, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'grass' }, { silent: true });
  g.apply(g.index(23, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const kinds = new Set(lamps.map((c) => g.index(...c)));
  for (const i of kinds) g.cells[i].lamp = true;
  g.lampKind = (i) => (kinds.has(i) ? 'lantern' : null);
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'umbra', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => 2 };
  const declare = (name) => { const a = U.abilities.find((x) => x.name === name); monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }]; };
  const turn = (name) => { declare(name); const events = []; monster.moving = true; executeIntent(state, board, monster, ctx, events); delete monster.moving; return events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]); };
  const shine = (kind) => { state.lights = [{ kind, seat: 0, until: state.round + 1, at: monster.pos, cells: [monster.pos] }]; refreshShades(state, board); return toughnessOf(monster); };
  const dark = () => { state.lights = []; refreshShades(state, board); return toughnessOf(monster); };
  return { g, board, state, monster, declare, turn, shine, dark, at: (x, y) => g.index(x, y) };
}

test('the card: 30 health, toughness 5, 3 dice, ★★★★★; one piece of evidence off the Shade\'s', () => {
  assert.deepEqual([U.hp, U.toughness, U.badge, U.stars, U.cousinOf], [30, 5, 3, 5, 'shade']);
  assert.deepEqual(U.evidence, { attack: 'S', observations: ['US', 'BU', 'GS'], lair: 'UG' });
  for (const a of U.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT.umbra.says[a.name], a.name); }
});

test('a light works for one round, then never again; another kind still does', () => {
  const s = setup();
  assert.equal(s.dark(), 7);
  assert.equal(s.shine('torch'), 0);
  assert.equal(s.dark(), 7);
  assert.equal(s.shine('torch'), 0, 'the same round');
  s.state.round++;
  assert.equal(s.shine('torch'), 5, 'used to it: only the dark\'s +2 goes');
  assert.equal(s.shine('salt'), 0);
  assert.match(umbraStatus(s.state, s.monster), /Works this round: the salt lamp · Used to: the torch/);
});

test('one card is one light: the flashlight\'s beam and glare, the flare gun\'s flares', () => {
  const s = setup();
  s.shine('beam'); s.shine('flare');
  s.state.round++;
  assert.deepEqual([s.shine('glare'), s.shine('signal')], [5, 5]);
});

test('the town\'s lights are one light; walking under a lamp exposes it through the next round', () => {
  const s = setup({ at: [4, 4], ps: [[11, 4]], lamps: [[10, 4], [4, 1]] });
  s.turn('Eclipse');
  assert.equal(s.monster.pos, s.at(10, 4));
  assert.equal(toughnessOf(s.monster), 0);
  s.state.round++;
  refreshShades(s.state, s.board);
  assert.equal(toughnessOf(s.monster), 0);
  s.state.round++;
  s.monster.pos = s.at(4, 1);
  refreshShades(s.state, s.board);
  assert.equal(toughnessOf(s.monster), 5, 'another lamp, the same town');
});

test('Eclipse: up to 6, then 7. Swallow the Light: within 2, worse for a light it knows', () => {
  const s = setup({ at: [4, 4], ps: [[9, 4]] });
  assert.deepEqual(s.turn('Eclipse'), [[0, 7]]);
  const t = setup({ at: [4, 4], ps: [[6, 4], [4, 6], [8, 4]] });
  t.shine('torch');
  t.state.lights = [{ kind: 'torch', seat: 0, until: t.state.round + 1, r: 0 }, { kind: 'candle', seat: 1, until: t.state.round + 1, r: 0 }];
  assert.deepEqual(t.turn('Swallow the Light'), [[0, 6], [1, 4]]);
});

test('Lengthen: to the dark beside whoever is most alone, not the nearest', () => {
  const s = setup({ at: [1, 1], ps: [[4, 4], [5, 4], [18, 4]] });
  s.declare('Lengthen');
  refreshThreat(s.state, s.board);
  assert.deepEqual(s.monster.danger, [2]);
  assert.deepEqual(previewRoute(s.state, s.board, s.monster)[0].strikes.map((x) => x.seat), [2]);
  assert.deepEqual(s.turn('Lengthen'), [[2, 5]]);
});

test('looking ahead teaches it nothing', () => {
  const s = setup({ at: [4, 4], ps: [[11, 4]], lamps: [[10, 4]] });
  s.declare('Eclipse');
  refreshThreat(s.state, s.board); previewRoute(s.state, s.board, s.monster);
  assert.equal(s.monster.seen, undefined);
});
