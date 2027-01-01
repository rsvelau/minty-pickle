import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDING_TYPES } from '../src/core/buildings.js';
import { HALF_T, KNOB_OUT } from '../src/render/doorSize.js';
import { DOOR_LOOKS, KNOB, MAKES, doorLook, knobGeometry } from '../src/render/doorSkin.js';

test('every building has doors of its own: one at its front, one inside, all of them worn', () => {
  assert.deepEqual(Object.keys(DOOR_LOOKS).sort(), Object.keys(BUILDING_TYPES).sort());
  for (const type of [...Object.keys(BUILDING_TYPES), null]) for (const front of [true, false]) for (let seed = 0; seed < 8; seed++) {
    const l = doorLook(type, seed, front, seed);
    assert.ok(Object.values(MAKES).includes(l.make) && l.make !== MAKES.trim && l.worn >= 0.3 && l.wood && l.knob && l.plate, `${type} ${front}`);
  }
  assert.notDeepEqual(doorLook('hotel', 0, true, 1), doorLook('hotel', 0, false, 1));
  assert.deepEqual(doorLook(null, 3, true, 5), doorLook(null, 3, true, 5), 'the same door, every time it is drawn');
});

test('its knob stands on both faces, no farther out than clues allow for', () => {
  const g = knobGeometry(); g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(Math.abs(max.z - KNOB_OUT) < 1e-6 && Math.abs(min.z + KNOB_OUT) < 1e-6);
  assert.ok(KNOB.u + max.x < 1.176 && KNOB.key < KNOB.v && HALF_T < KNOB_OUT);
  assert.ok(g.index.count / 3 <= 420, `${g.index.count / 3} triangles`);
});
