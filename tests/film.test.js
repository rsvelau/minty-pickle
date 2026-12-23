// Filming a companion's turn (src/play/film.js): what a cut may pass over, and where the search shot stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { canSee } from '../src/game/sight.js';
import { walksOn, stepsToCut, filmSides } from '../src/play/film.js';

test('a cut passes over the walk, never over something that happens on it', () => {
  assert.equal(stepsToCut([]), 0);
  assert.equal(stepsToCut([{}, {}, {}, {}]), 3, 'straight to the last step');
  assert.equal(stepsToCut([{}, { big: true }, {}, {}]), 1, 'stops where they are struck');
});

test('a fork with nothing to see stays in the same shot; anything else is waited for', () => {
  const steps = [{ type: 'step' }, { type: 'light' }, { type: 'collect' }];
  assert.ok(walksOn({ type: 'move' }, 'choosing', steps));
  assert.ok(walksOn({ type: 'choose' }, 'choosing', steps));
  assert.ok(!walksOn({ type: 'choose' }, 'asking', steps), 'arrived somewhere to search');
  assert.ok(!walksOn({ type: 'choose' }, 'choosing', [...steps, { type: 'damage' }]), 'hurt on the way');
  assert.ok(!walksOn({ type: 'use' }, 'choosing', []));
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
