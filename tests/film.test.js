// Filming a companion's turn (src/play/film.js): what a cut may pass over, and where the search shot stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { canSee } from '../src/game/sight.js';
import { sceneOf, needsCut, stepsToCut, filmSides } from '../src/play/film.js';

test('a cut passes over the walk, never over something that happens on it', () => {
  assert.equal(stepsToCut([]), 0);
  assert.equal(stepsToCut([{}, {}, {}, {}]), 3, 'straight to the last step');
  assert.equal(stepsToCut([{}, { big: true }, {}, {}]), 1, 'stops where they are struck');
});

test('a turn cuts only for a scene: the plan, a search, a skill, the end of the walk', () => {
  for (const type of ['slot', 'move', 'choose', 'craft', 'crate', 'rollWhite']) assert.equal(sceneOf({ type }), null, type);
  assert.equal(sceneOf({ type: 'investigate', yes: false }), null);
  assert.equal(sceneOf({ type: 'investigate', yes: true }), 'search');
  assert.equal(sceneOf({ type: 'use' }), 'skill');
  const base = { walked: true, shot: 'plan', scenes: 0, haul: 0 };
  assert.ok(needsCut('end', base), 'a quiet walk: one cut, to where it ends');
  assert.ok(!needsCut('end', { ...base, walked: false }), 'stayed put: the plan was the whole turn');
  assert.ok(!needsCut('end', { ...base, shot: 'search', scenes: 1 }), 'after a search they just walk off');
  assert.ok(needsCut('end', { ...base, shot: 'search', scenes: 1, haul: 2 }), 'unless they picked something up');
  assert.ok(needsCut('search', base) && needsCut('skill', base));
  assert.ok(!needsCut('skill', { ...base, walked: false, shot: 'search' }), 'a skill on the spot: the same shot');
  assert.ok(needsCut('skill', { ...base, walked: false, shot: null }), 'the camera was on someone else');
});

test('the search shot never stands behind a wall, on any space of the map', () => {
  const { grid } = gridFromMap(JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url))));
  let sided = 0, marks = 0;
  grid.cells.forEach((c, i) => {
    if (c.marker !== 'investigation') return;
    marks++;
    for (const face of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const sides = filmSides(grid, i, face);
      if (sides.length) sided++;
      const { x, y } = grid.coords(i);
      for (const [dx, dy] of sides) assert.ok(canSee(grid, i, grid.index(x + dx, y + dy)));
    }
  });
  assert.ok(marks > 20 && sided > marks * 3, 'most searches get the low shot');
});
