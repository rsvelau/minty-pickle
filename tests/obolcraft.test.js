import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { RECIPES, RECIPE_BY_ID, autoPay, payFits, recipeKnown, tocCost } from '../src/game/obolcraft.js';

const setup = (players = 2) => {
  const g = new GridState(20, 26);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 12), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 2, config: { players } });
  const give = (pl, ...types) => { for (const type of types) pl.inventory.obolcraft.push({ type }); };
  return { board, state, give, act: (a) => applyAction(state, board, { ...a, seat: state.cur }) };
};

test('the recipes (the Resonant die recipe removed, 2026-12-05)', () => {
  assert.equal(RECIPES.filter((r) => !r.brew).length, 5);
  // Baselines (designer, 2026-12-05): heals 3 of the colour + 1 black, Equipment 4 black, Resurrect Y R Bl G Y + 1 black.
  assert.deepEqual(RECIPE_BY_ID['heal-P'].cost, ['attack', 'attack', 'attack', 'any']);
  assert.deepEqual(RECIPE_BY_ID.equipment.cost, ['any', 'any', 'any', 'any']);
  assert.deepEqual(RECIPE_BY_ID.resurrect.cost, ['evidence', 'attack', 'event', 'equipment', 'evidence', 'any']);
});

test('the TOC\'s Alchemy discounts (not in play yet): the designer\'s ladders', () => {
  const h = RECIPE_BY_ID['heal-P'], e = RECIPE_BY_ID.equipment, r = RECIPE_BY_ID.resurrect;
  const at = (rec, g) => tocCost(rec, g).cost.map((c) => ({ attack: 'R', event: 'Bl', equipment: 'G', evidence: 'Y', any: 'B' })[c]).join(' ');
  assert.deepEqual(['C', 'B', 'A', 'S', 'SS'].map((g) => at(h, g)), ['R R R B', 'R R B', 'R R', 'R B', 'R']);
  assert.deepEqual(['C', 'B', 'A', 'S', 'SS'].map((g) => at(r, g)), ['Y R Bl G Y B', 'Y R Bl G Y', 'Y R Bl G B', 'Y R Bl G', 'Y R Bl B']);
  assert.deepEqual(['C', 'B', 'A', 'S', 'SS'].map((g) => [at(e, g), tocCost(e, g).quality]), [['B B B B', 0], ['B B B', 0], ['B B B', 1], ['B B', 1], ['B B', 2]]);
});

test('black slots take any colour; named slots need their colour', () => {
  const r = RECIPE_BY_ID['heal-P'];
  const A = { type: 'attack' };
  assert.ok(payFits(r, [A, A, A, { type: 'evidence' }], [0, 1, 2, 3]));
  assert.ok(!payFits(r, [A, A, { type: 'event' }, { type: 'evidence' }], [0, 1, 2, 3]));
  assert.deepEqual(autoPay(r, [{ type: 'evidence' }, A, A, A, { type: 'event' }, { type: 'event' }]), [1, 2, 3, 4]);
});

test('healing a tier spends the Obols', () => {
  const { state, give, act } = setup(1);
  const pl = state.players[0];
  pl.injuries.P = 2;
  give(pl, 'attack', 'attack', 'attack', 'event');
  assert.ok(act({ type: 'craft', recipe: 'heal-P' }).ok);
  assert.equal(pl.injuries.P, 1);
  assert.equal(pl.inventory.obolcraft.length, 0);
  assert.equal(act({ type: 'craft', recipe: 'heal-P' }).ok, false);
});

test('can\'t heal what isn\'t hurt, or pay with the wrong colours', () => {
  const { state, give, act } = setup(1);
  const pl = state.players[0];
  give(pl, 'event', 'event');
  pl.injuries.P = 1;
  assert.equal(act({ type: 'craft', recipe: 'heal-M' }).ok, false);
  assert.equal(act({ type: 'craft', recipe: 'heal-P' }).ok, false);
});

test('draw Equipment (the Resonant die recipe is gone)', () => {
  const { state, give, act } = setup(1);
  const pl = state.players[0];
  give(pl, 'attack', 'attack', 'event', 'evidence', 'equipment');
  assert.ok(act({ type: 'craft', recipe: 'equipment' }).ok);
  assert.equal(pl.inventory.equipment.length, 1);
  assert.equal(act({ type: 'craft', recipe: 'resonant' }).ok, false);
});

test('resurrect a dead player at your location', () => {
  const { state, give, act } = setup(2);
  const [a, b] = state.players;
  b.dead = true; b.injuries = { P: 3, M: 0, S: 0 }; b.pos = 0;
  give(a, 'attack', 'event', 'equipment', 'evidence', 'attack', 'attack', 'evidence');
  const r = act({ type: 'craft', recipe: 'resurrect', target: 1 });
  assert.ok(r.ok, r.error);
  assert.equal(b.dead, false);
  assert.equal(b.pos, a.pos);
  assert.deepEqual(b.injuries, { P: 0, M: 0, S: 0 });
});

test('only the recipes unlocked in this hunt are listed (no list: all of them)', () => {
  const known = (config) => RECIPES.filter((r) => config.recipes === undefined || !r.brew).filter((r) => recipeKnown({ config }, r)).map((r) => r.id);
  assert.deepEqual(known({ recipes: ['heal-P', 'heal-M', 'heal-S'] }), ['heal-P', 'heal-M', 'heal-S']);
  assert.equal(known({}).length, RECIPES.length - 3);   // (no character: B; the A and S brews stay shut)
});
