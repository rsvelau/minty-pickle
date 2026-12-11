// More PNW ground and trail set pieces (designer, 2026-12-10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, LANDMARK_SUBS, TILE_CATEGORIES, defaultWalkable, FOLLOW_GROUND, WRECKS } from '../src/core/state.js';

test('the new nature tiles: understory is walkable, woods and rock are blocked', () => {
  for (const sub of ['ferns', 'mossyClearing', 'stumps']) assert.equal(defaultWalkable('outdoor', sub), true, sub);
  for (const sub of ['mixedWoods', 'oldGrowth', 'windfall', 'boulders', 'forest', 'brambles']) assert.equal(defaultWalkable('outdoor', sub), false, sub);
  for (const sub of ['ferns', 'mossyClearing', 'stumps', 'mixedWoods', 'oldGrowth', 'windfall', 'boulders']) assert.equal(AREAS.outdoor.subs[sub].cat, 'nature', sub);
});

test('trail set pieces are blocked landmarks in their own menu category', () => {
  assert.ok(TILE_CATEGORIES.some((c) => c.id === 'trail'));
  const trail = Object.entries(LANDMARK_SUBS).filter(([, d]) => d.cat === 'trail').map(([s]) => s);
  assert.deepEqual(trail, ['trailhead', 'campsite', 'trailShelter', 'mineAdit', 'hermitCabin']);
  for (const s of trail) assert.equal(defaultWalkable('outdoor', s), false, s);
});

test("the hermit's cabin follows the ground (never levelled, no retaining walls), like the wrecks", () => {
  assert.ok(FOLLOW_GROUND.has('hermitCabin'));
  for (const s of WRECKS) assert.ok(FOLLOW_GROUND.has(s));
  assert.ok(!WRECKS.has('hermitCabin'), 'no road under the cabin');
});
