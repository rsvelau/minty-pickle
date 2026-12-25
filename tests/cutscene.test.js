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
  assert.ok(all.some((s) => s.drag === 'mikey' && s.by.includes('susan')), 'Susan drags him to the van');
  // The Blender clips and props (docs/BLENDER_ASSETS.md P1): the window bursts, Dylan aims the revolver and fires,
  // Monica's light comes up, Susan kneels to check him and rises.
  assert.ok(all.some((s) => s.shatter === 'glass') && r.cast.glass.model === 'glass-burst', 'the window bursts');
  assert.ok(all.some((s) => s.anim === 'wolf' && s.clip === 'Leap'), 'the wolf leaps out');
  assert.ok(all.some((s) => s.anim === 'mikey' && s.clip === 'Startle_Turn'), 'Mikey turns into the blow');
  assert.ok(all.some((s) => s.grip === 'dylan' && s.R === 'revolver'), 'Dylan draws the revolver');
  const aim = all.findIndex((s) => s.anim === 'dylan' && s.clip === 'Aim_Pistol');
  const shot = all.findIndex((s) => s.anim === 'dylan' && s.clip === 'Shoot_Pistol');
  assert.ok(aim >= 0 && aim < shot, 'he aims, then fires');
  assert.equal(r.cast.monica.holds.L, 'flashlight');
  assert.ok(all.some((s) => s.anim === 'monica' && s.clip === 'Flashlight_Raise') && all.some((s) => s.light === 'beam:monica'), 'her light comes up');
  assert.ok(all.some((s) => s.clip === 'Kneel_Check') && all.some((s) => s.clip === 'Kneel_Rise'), 'Susan checks on him');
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
  // (the ambush needs the street in front of him for the camera: one space clear of the Boutique's wall)
  for (const l of ['D14', 'D10']) assert.deepEqual(rescueVars({ ...at(l), tutorial: { end: { reason: 'ambush' } } }, grid), { fall: 'E14', ambush: true });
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
  // The Blender clips and the close-up altar (docs/BLENDER_ASSETS.md P1).
  assert.ok(all.some((s) => s.anim === 'monica' && s.clip === 'Press_Button'), 'Monica presses the gate button');
  assert.ok(all.some((s) => s.anim === 'mikey' && s.clip === 'Lie_Rest'), 'he lies on the cot');
  assert.ok(out.gait === 'Stumble_Walk', 'stumbling');
  assert.equal(HOMECOMING.cast.altar.model, 'altar-hero');
  assert.equal(HOMECOMING.cast.altar.replaces, 'altar');
});

// (Designer, 2026-12-25: the cutscene wolf's blow named a clip it doesn't have, and played none.)
test('the monsters in a cutscene have every clip it asks of them', () => {
  const clipsOf = (file) => { const d = fs.readFileSync(new URL(`../public/models/${file}`, import.meta.url)); return JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12))).animations.map((a) => a.name); };
  const flat = (steps) => steps.flatMap((s) => (s.together ? flat(s.together) : [s]));
  let n = 0;
  for (const def of Object.values(CUTSCENES)) for (const s of flat(def.steps)) {
    const kind = s.anim && def.cast[s.anim]?.monster;
    if (kind) { n++; assert.ok(clipsOf(`monsters/${kind}.glb`).includes(s.clip), `${kind}: ${s.clip}`); }
  }
  assert.ok(n > 0);
});
test('a cutscene has the board\'s own van, barricades and cones, from Blender', () => {
  const kinds = new Set(Object.values(JSON.parse(fs.readFileSync(new URL('../public/models/manifest.json', import.meta.url))).pieces).flatMap((p) => p.kinds));
  for (const k of ['van', 'barricade', 'cone', 'carWreck']) assert.ok(kinds.has(k), k);
  // One mesh, taken apart by where things are on it: its axles and its door are where the cutscene looks for them.
  const py = fs.readFileSync(new URL('../tools/blender/make_set_street.py', import.meta.url), 'utf8');
  assert.match(py, /for z in \(1\.55, -1\.6\):/);
  assert.match(py, /for z in \(\.62, 1\.5, -\.62\):/);
});
