// The Borrowed Shadow (designer, 2026-12-27): ★★★★, one of the Shade's kindred: it steals a shadow, and turns its owner's
// best attack on their teammates (game/borrowed.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, previewRoute, refreshThreat } from '../src/game/monsterTurn.js';
import { refreshShades } from '../src/game/shade.js';
import { playerLit } from '../src/game/light.js';
import { candleDefense, flareSteps } from '../src/game/lights.js';
import { ownerOf, ownHand, winBack, borrowedStatus } from '../src/game/borrowed.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';

const B = MONSTER_BY_ID['borrowed-shadow'];

function setup({ at = [4, 4], ps = [[7, 4], [14, 4]], gear = [] } = {}) {
  const g = new GridState(24, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'grass' }, { silent: true });
  g.apply(g.index(23, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = gear[n] ? [{ id: gear[n] }] : []; });
  const monster = { id: 'm1', kind: 'borrowed-shadow', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const logs = [];
  const ctx = { state, log: (_, t) => logs.push(t), randInt: () => 2 };
  const declare = (name) => { const a = B.abilities.find((x) => x.name === name); monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }]; };
  const turn = (name) => { declare(name); const events = []; executeIntent(state, board, monster, ctx, events); return events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]); };
  const shine = (cell, kind = 'torch') => { state.lights = [{ kind, seat: 0, until: 99, at: cell, cells: [cell] }]; refreshShades(state, board); };
  return { g, board, state, monster, declare, turn, shine, logs, P: state.players, at: (x, y) => g.index(x, y) };
}

test('the card: 24 health, toughness 4 (6 dark, 0 light), 2 dice, ★★★★, Mental', () => {
  assert.deepEqual([B.hp, B.toughness, B.badge, B.stars], [24, 4, 2, 4]);
  assert.deepEqual(B.evidence, { attack: 'M', observations: ['LH', 'IR', 'PL'], lair: 'IL' });
  for (const a of B.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT['borrowed-shadow'].says[a.name], a.name); }
  const s = setup();
  refreshShades(s.state, s.board);
  assert.equal(toughnessOf(s.monster), 6);
  s.shine(s.monster.pos);
  assert.equal(toughnessOf(s.monster), 0);
});

test('Step Into Your Place: through Defense, it steals their shadow; one at a time', () => {
  const s = setup({ ps: [[7, 4], [20, 4]] });
  assert.deepEqual(s.turn('Step Into Your Place'), [[0, 4]]);
  assert.equal(ownerOf(s.state, s.monster), s.P[0]);
  s.P[0].pos = s.at(23, 0); s.P[1].pos = s.at(9, 4);
  s.turn('Step Into Your Place');
  assert.equal(s.monster.stole, 1);
  assert.match(borrowedStatus(s.state, s.monster), new RegExp(s.P[1].name));
});

test('light does nothing for whoever lost their shadow; for the others it still does', () => {
  const s = setup({ ps: [[7, 4], [7, 5]] });
  s.board.light.fill(1);
  s.monster.stole = 0;
  assert.deepEqual(s.P.map((p) => playerLit(s.state, s.board, p)), [false, true]);
  s.state.lights = [{ kind: 'candle', seat: 1, until: 99, r: 1 }, { kind: 'road', seat: 1, until: 99, at: s.P[0].pos, cells: [s.P[0].pos, s.P[1].pos] }];
  assert.deepEqual(s.P.map((p) => candleDefense(s.state, s.board, p) > 0), [false, true]);
  assert.deepEqual(s.P.map((p) => flareSteps(s.state, s.board, p, s.at(0, 0)) > 0), [false, true]);
});

test('a blow that gets through in the light wins it back; in the dark it doesn\'t', () => {
  const s = setup();
  s.monster.stole = 0;
  refreshShades(s.state, s.board);
  assert.equal(winBack(s.state, s.monster), null);
  assert.equal(s.monster.stole, 0);
  s.shine(s.monster.pos);
  assert.match(winBack(s.state, s.monster), /comes back/);
  assert.equal(ownerOf(s.state, s.monster), null);
});

test('Your Own Hand: the owner\'s best attack that reaches, on their nearest teammate, 8 at most', () => {
  const big = EQUIPMENT_CARDS.find((c) => c.abilities.some((a) => a.range === 'close' && a.fx?.target === 'monster' && typeof a.fx.dmg === 'number' && a.fx.dmg >= 8 && !a.blueprint)).id;
  const s = setup({ ps: [[7, 4], [8, 4], [10, 4]], gear: [big] });
  s.monster.stole = 0;
  s.declare('Your Own Hand'); refreshThreat(s.state, s.board);
  assert.deepEqual(s.monster.danger, [1]);
  assert.deepEqual(previewRoute(s.state, s.board, s.monster)[0].strikes.map((x) => x.seat), [1]);
  const from = s.monster.pos;
  assert.deepEqual(s.turn('Your Own Hand'), [[1, 8]]);
  assert.equal(s.monster.pos, from, 'it doesn\'t move');
  s.P[1].pos = s.at(23, 0);   // the next nearest is 3 off: out of a Close attack's reach
  assert.equal(ownHand(s.state, s.board, s.monster, s.P).mate, null);
  assert.deepEqual(s.turn('Your Own Hand'), []);
});

test('Your Own Hand, holding no shadow: it comes itself', () => {
  const s = setup();
  s.declare('Your Own Hand'); refreshThreat(s.state, s.board);
  assert.deepEqual(s.monster.danger, [0]);
  assert.deepEqual(s.turn('Your Own Hand'), [[0, 5]]);
});

test('Trade Places: it swaps with the owner; the salt light stops it; with no shadow it retreats', () => {
  const s = setup();
  const [a, b] = [s.monster.pos, s.P[0].pos];
  s.monster.stole = 0;
  s.turn('Trade Places');
  assert.deepEqual([s.monster.pos, s.P[0].pos], [b, a]);
  s.shine(s.monster.pos, 'salt');
  s.turn('Trade Places');
  assert.deepEqual([s.monster.pos, s.P[0].pos], [b, a]);
  delete s.monster.stole; s.state.lights = [];
  s.turn('Trade Places');
  assert.notEqual(s.monster.pos, b);
  assert.equal(s.P[0].pos, a);
});

test('dead, it lets go; an owner who falls leaves it with nothing', () => {
  const s = setup();
  s.monster.stole = 0;
  s.P[0].dead = true;
  assert.equal(ownerOf(s.state, s.monster), null);
  s.P[0].dead = false; s.state.monsters = [];
  s.board.light.fill(1);
  assert.equal(playerLit(s.state, s.board, s.P[0]), true);
});
