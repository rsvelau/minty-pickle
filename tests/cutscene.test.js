import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sceneProblems, stepKind, stepOn, readingTime, ease, polyline, orbit } from '../src/app/cutsceneSteps.js';
import { CUTSCENES, RESCUE, HOMECOMING, rescueVars } from '../src/play/cutscenes.js';
import { factoryMap } from '../src/game/home/factory.js';
import { LINES } from '../src/play/cutsceneText.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { cellAt } from '../src/game/tutorialNight.js';

const tutorialGrid = () => gridFromMap(JSON.parse(fs.readFileSync(new URL('../src/maps/hawthorn-bend-tutorial.json', import.meta.url)))).grid;

test('every cutscene checks out (on the tutorial map, for the rescue)', () => {
  const grid = tutorialGrid();
  for (const [id, scene] of Object.entries(CUTSCENES)) {
    if (scene === HOMECOMING) continue;
    assert.deepEqual(sceneProblems(scene, { cellOk: (l) => cellAt(grid, l) >= 0 }), [], id);
  }
  for (const fall of ['D14', 'G14', 'I14']) {
    assert.deepEqual(sceneProblems(RESCUE, { cellOk: (l) => cellAt(grid, l) >= 0, vars: { fall } }), [], fall);
  }
  assert.ok(sceneProblems(RESCUE, { vars: {} }).some((p) => /no \$fall given/.test(p)));
});

test('the rescue: Mikey down where he fell, the van comes, the three get out, the wolf runs', () => {
  const r = RESCUE;
  assert.equal(r.cast.mikey.at, '$fall');
  assert.equal(r.cast.van.prop, 'van');
  for (const k of ['dylan', 'monica', 'susan', 'van']) assert.equal(r.cast[k].hidden, true);
  const flat = (steps) => steps.flatMap((s) => (s.together ? flat(s.together) : [s]));
  const all = flat(r.steps);
  assert.ok(all.some((s) => s.move === 'van') && all.some((s) => s.act === 'van' && s.do === 'door'), 'the van drives up and opens');
  assert.ok(all.some((s) => s.knock), 'it clips the road closure');
  assert.ok(all.some((s) => s.move === 'wolf') && all.some((s) => s.hide === 'wolf'), 'the wolf runs off');
  assert.ok(!all.some((s) => s.die === 'wolf'), 'and does not die');
  assert.ok(all.some((s) => s.drag === 'mikey' && s.by?.includes('susan')), 'Susan drags him to the van');
  assert.equal(all.at(-1).fade, 'out');
  // Two ways in: after the ambush (the second wolf leaps out of the window and fells him), or already down.
  assert.ok(all.some((s) => s.if === '!ambush' && s.die === 'mikey' && s.instant), 'an early fall opens on him down');
  assert.ok(r.steps.some((s) => s.if === 'ambush' && flat([s]).some((t) => t.die === 'mikey' && !t.instant)), 'the ambush plays his Death');
  assert.ok(r.steps.some((s) => s.if === 'ambush' && s.together?.some((t) => t.move === 'wolf' && t.lift && t.leap)), 'out of the window');
});

test('a step can play one way in only (if)', () => {
  assert.equal(stepOn({ if: 'ambush', wait: 1 }, { ambush: true }), true);
  assert.equal(stepOn({ if: 'ambush', wait: 1 }, {}), false);
  assert.equal(stepOn({ if: '!ambush', wait: 1 }, {}), true);
  assert.equal(stepOn({ wait: 1 }, {}), true);
  assert.ok(sceneProblems({ cast: {}, steps: [{ if: 'a b', wait: 1 }] }).some((p) => /if must name a var/.test(p)));
});

test('where the rescue is staged: where Mikey fell on the street, else the fight spot', () => {
  const grid = tutorialGrid();
  const at = (label) => ({ players: [{ pos: cellAt(grid, label) }] });
  assert.deepEqual(rescueVars(at('G14'), grid), { fall: 'G14', ambush: false });
  assert.deepEqual(rescueVars(at('D10'), grid), { fall: 'D14', ambush: false });
  assert.deepEqual(rescueVars(at('K14'), grid), { fall: 'D14', ambush: false });   // (the van stops there)
  assert.deepEqual(rescueVars(null, grid), { fall: 'D14', ambush: false });
  assert.deepEqual(rescueVars({ ...at('G14'), tutorial: { end: { reason: 'ambush' } } }, grid), { fall: 'G14', ambush: true });
});

test("the rescue's lines are the designer's: every say has one", () => {
  const flat = (steps) => steps.flatMap((s) => (s.together ? flat(s.together) : [s]));
  for (const st of flat(RESCUE.steps).filter((s) => s.say)) assert.ok(LINES[st.say], st.say);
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
  assert.ok(p.some((s) => /cast b: needs an investigator, a monster, a prop or a model/.test(s)));
  assert.equal(stepKind({ place: 'a', at: 'D14', face: 'E14' }), 'place');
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

test('Extras → Cutscenes lists every scene once, each with a title and a known stage', async () => {
  const { CUTSCENES, CUTSCENE_LIST } = await import('../src/play/cutscenes.js');
  assert.deepEqual([...new Set(CUTSCENE_LIST.map((c) => c.id))].sort(), Object.keys(CUTSCENES).sort());
  for (const c of CUTSCENE_LIST) { assert.ok(c.title && c.where); assert.ok(['tutorial-end', 'home'].includes(c.stage), c.id); }
});

test('the homecoming: on the factory board; the gate, the drag to the Dormitory, three days, Mikey up and out', () => {
  const { grid } = gridFromMap(factoryMap());
  assert.deepEqual(sceneProblems(HOMECOMING, { cellOk: (l) => cellAt(grid, l) >= 0 }), []);
  const flat = (steps) => steps.flatMap((s) => (s.together ? flat(s.together) : [s]));
  const all = flat(HOMECOMING.steps);
  assert.ok(all.some((s) => s.act === 'shutter' && s.do === 'door' && s.to === 1), 'Monica raises the gate');
  const drag = all.find((s) => s.drag === 'mikey');
  assert.deepEqual(drag.by, ['dylan', 'susan']);
  assert.equal(drag.path.at(-1).at, 'F17', 'in through the Dormitory\'s door');
  assert.ok(all.some((s) => s.days === 3), 'three days and nights');
  assert.ok(all.some((s) => s.live === true && s.without.includes('mikey')) && all.some((s) => s.live === false), 'the home goes about its days');
  const out = all.findLast((s) => s.move === 'mikey');
  assert.ok(out.stagger, 'he stumbles out');
  assert.notEqual(all.at(-1).fade, 'out', 'and the players have him (no fade to black)');
  assert.ok(all.some((s) => s.move === 'mikey' && s.path.some((p) => p.at === '#altar')), 'and he walks up to the ??? room\'s altar');
});

test('the Blender assets are hooked in (docs/BLENDER_ASSETS.md P1): clips by name, hand props, the glass', () => {
  const flat = (steps) => steps.flatMap((s) => (s.together ? flat(s.together) : [s]));
  const r = flat(RESCUE.steps), h = flat(HOMECOMING.steps);
  const clip = (all, who, name) => all.some((s) => (s.anim === who || s.pose === who || s.move === who) && s.clip === name);
  // A: the wolf's own clips, by name (no code-built lunge).
  for (const c of ['Leap', 'Attack_Close', 'Hit']) assert.ok(clip(r, 'wolf', c), `wolf ${c}`);
  assert.ok(!r.some((s) => s.anim === 'wolf' && s.clip === 'Attack'), 'no clip called Attack');
  // B: the investigators' cutscene clips.
  assert.ok(clip(r, 'mikey', 'Startle_Turn'));
  assert.ok(clip(r, 'dylan', 'Aim_Pistol') && r.some((s) => s.pose === 'dylan' && s.clip === null), 'Dylan aims, then lowers it');
  assert.ok(clip(r, 'monica', 'Flashlight_Raise'));
  assert.ok(clip(r, 'susan', 'Kneel_Check') && clip(r, 'susan', 'Kneel_Rise'));
  assert.ok(clip(h, 'monica', 'Press_Button'));
  assert.ok(clip(h, 'mikey', 'Lie_Rest') && clip(h, 'mikey', 'Stumble_Walk'));
  assert.ok(h.some((s) => s.drag === 'mikey' && s.by.length === 2), 'Drag_Pull and Dragged come with the drag step');
  // D: the hand props; E: the glass, out of the window as the wolf leaps.
  assert.deepEqual(RESCUE.cast.dylan.carry, ['revolver']);
  assert.deepEqual(RESCUE.cast.monica.carry, ['flashlight']);
  assert.equal(RESCUE.cast.glass.model, 'glass-burst');
  const leap = RESCUE.steps.find((s) => s.together?.some((t) => t.anim === 'wolf' && t.clip === 'Leap'));
  assert.ok(leap.together.some((t) => t.act === 'glass' && t.do === 'burst') && leap.together.some((t) => t.show === 'glass'));
  // The format knows the new parts.
  const bad = sceneProblems({ cast: { a: { investigator: 'mikey', at: 'D14', carry: ['sword'] }, g: { model: 'no good', at: 'D14' } }, steps: [{ pose: 'a', clip: 3 }, { pose: 'zed', clip: null }] });
  assert.ok(bad.some((p) => /can't carry sword/.test(p)));
  assert.ok(bad.some((p) => /a model is a manifest prop id/.test(p)));
  assert.ok(bad.some((p) => /pose needs a clip/.test(p)));
  assert.ok(bad.some((p) => /nobody called zed/.test(p)));
});
