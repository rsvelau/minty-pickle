import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sceneProblems, stepKind, readingTime, ease, polyline, orbit } from '../src/app/cutsceneSteps.js';
import { CUTSCENES } from '../src/play/cutscenes.js';
import { LINES } from '../src/play/cutsceneText.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { cellAt } from '../src/game/tutorialNight.js';

const tutorialGrid = () => gridFromMap(JSON.parse(fs.readFileSync(new URL('../src/maps/hawthorn-bend-tutorial.json', import.meta.url)))).grid;

test('every cutscene checks out (on the tutorial map, for the rescue)', () => {
  const grid = tutorialGrid();
  for (const [id, scene] of Object.entries(CUTSCENES)) {
    assert.deepEqual(sceneProblems(scene, { cellOk: (l) => cellAt(grid, l) >= 0 }), [], id);
  }
});

test('the rescue: Mikey down at the fight spot, the three come in, the wolf runs', () => {
  const r = CUTSCENES.rescue;
  assert.equal(r.cast.mikey.down, true);
  assert.equal(r.cast.mikey.at, 'D14');
  for (const k of ['dylan', 'monica', 'susan']) assert.equal(r.cast[k].hidden, true);
  const flat = (steps) => steps.flatMap((s) => (s.together ? flat(s.together) : [s]));
  const all = flat(r.steps);
  assert.ok(all.some((s) => s.move === 'wolf') && all.some((s) => s.hide === 'wolf'), 'the wolf runs off');
  assert.ok(!all.some((s) => s.die === 'wolf'), 'and does not die');
  assert.equal(all.at(-1).fade, 'out');
});

test('no lines are drafted: the designer writes them', () => {
  assert.deepEqual(Object.keys(LINES), []);
});

test('the format catches mistakes', () => {
  const scene = {
    cast: { a: { investigator: 'mikey', at: 'D14' }, b: { at: 'D14' } },
    steps: [
      { move: 'c', path: ['D15'] },
      { cam: { look: 'nowhere' } },
      { dance: 'a' },
      { face: 'a', to: '@zed' },
      { together: [{ fade: 'sideways' }] },
      { move: 'a', path: ['ZZ99'] },
    ],
  };
  const p = sceneProblems(scene, { cellOk: (l) => l !== 'ZZ99' });
  assert.ok(p.some((s) => /cast b: needs an investigator or a monster/.test(s)));
  assert.ok(p.some((s) => /step 1: nobody called c/.test(s)));
  assert.ok(p.some((s) => /step 2.*isn't a cell label/.test(s)));
  assert.ok(p.some((s) => /step 2: a camera needs/.test(s)));
  assert.ok(p.some((s) => /step 3: unknown step/.test(s)));
  assert.ok(p.some((s) => /step 4: nobody called zed/.test(s)));
  assert.ok(p.some((s) => /step 5\.1: fade is/.test(s)));
  assert.ok(p.some((s) => /ZZ99 isn't on this map/.test(s)));
  assert.equal(stepKind({ say: 'x', who: 'Dylan' }), 'say');
});

test('the helpers: reading pace, eases, walking a path, the orbit camera', () => {
  assert.equal(readingTime(''), 2.5);
  assert.equal(readingTime('word '.repeat(100)), 9);
  for (const e of ['inOut', 'in', 'out', 'linear']) { assert.equal(ease(e, 0), 0); assert.equal(ease(e, 1), 1); }
  const line = polyline([{ x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }, { x: 3, y: 0, z: 4 }]);
  assert.equal(line.total, 7);
  assert.deepEqual(line.at(5), { x: 3, y: 0, z: 2, dx: 0, dz: 4 });
  assert.deepEqual(line.at(99), { x: 3, y: 0, z: 4, dx: 0, dz: 4 });
  const o = orbit({ x: 0, y: 0, z: 0 }, 0, 0, 2);   // yaw 0: from the south (+z)
  assert.ok(Math.abs(o.z - 2) < 1e-9 && Math.abs(o.x) < 1e-9);
  const e = orbit({ x: 0, y: 0, z: 0 }, 90, 0, 2);  // yaw 90: from the east (+x)
  assert.ok(Math.abs(e.x - 2) < 1e-9);
});
