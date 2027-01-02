// How a clue is found (docs/EVIDENCE_ART.md, "Finding it"): its clip, act and shot are there, it's short, it plays right
// through, and the place is as it was afterwards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { LAIRS, OBSERVATIONS as DEALT, SPARE_OBSERVATIONS } from '../src/game/cards/evidence.js';
import { FIND, FINDS as SEEN, LAIR_FINDS, findClip, findFor, findSight, findSights, leadOf, stopsFor } from '../src/play/findSights.js';
import { ACTS } from '../src/play/eventActs.js';
import { createEventStage } from '../src/play/eventStage.js';
import { SHOTS } from '../src/play/eventSights.js';
import { CLUES, buildClue, createClueKit } from '../src/render/clues.js';
import { handPropOf, propBuilt } from '../src/render/handProps.js';
import { createCharacters, EVENT_LIBRARY_9 } from '../src/render/characters.js';

const OBSERVATIONS = { ...DEALT, ...SPARE_OBSERVATIONS, ...LAIRS }, FINDS = { ...SEEN, ...LAIR_FINDS };
const file = async (f) => { const b = await readFile(new URL(f, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
async function someone() {
  const chars = createCharacters(), lib = await file('../public/models/investigators/event-clips-9.glb');
  assert.ok(lib.byteLength <= 450 * 1024);
  await chars.fromBuffer('inv:a', await file('./fixtures/placeholder-investigator.glb'));
  await chars.fromBuffer(EVENT_LIBRARY_9, lib);
  return { chars, ch: chars.make('inv:a', { keepStatic: true }) };
}

test('every way of finding a clue has its clip, its act and its shot, and is over in a few seconds', async () => {
  const { ch } = await someone(), all = Object.entries(FINDS).flatMap(([code, l]) => l.map((s) => [code, s]));
  assert.equal(new Set(all.map(([, s]) => s.id)).size, all.length);
  for (const [code, s] of all) {
    assert.equal(s.visual, OBSERVATIONS[code].visual, s.id);
    assert.ok(ACTS[s.act] && SHOTS[s.shot]?.turns.length, s.id);
    assert.ok(!s.gear || propBuilt(handPropOf(s.gear)), s.id);
    assert.equal(findSight(s.id), s);
    for (const [short, most] of [[false, 7.5], [true, 4]]) {
      const clip = findClip(s, short);
      assert.ok(ch.has(clip), clip);
      const len = ch.actions[clip].getClip().duration;
      assert.ok(len + leadOf(s, short) <= (short ? most : s.most ?? most), `${clip}: ${len}`);
      for (const at of Object.values(ch.events[clip])) assert.ok(at < len, clip);
    }
  }
});

test('a clue found again is found another way, if it has one; an Attack has none, nor a Lair not redesigned yet', () => {
  for (const code of Object.keys(FINDS)) {
    const n = findSights(code).length;
    assert.equal(new Set(Array.from({ length: n }, (_, k) => findFor(LAIR_FINDS[code] ? 'lair' : 'observation', code, k))).size, n);
  }
  assert.equal(findFor('lair', 'UD'), null);
  assert.equal(findFor('lair', 'TS').id, 'changed');
  assert.equal(findFor('attack', 'M'), null);
  assert.equal(findFor('observation', 'none'), null);
});

test('Eyes in the Dark: the window goes black, they watch, they go, and it is an ordinary window again', async () => {
  assert.ok(CLUES.eyeshine.passing, 'nothing of it stays on the board');
  const [sight] = FINDS.EY;
  for (const variant of [0, 1, 2, 3]) for (const short of [false, true]) {
    const { chars, ch } = await someone(), group = new THREE.Group();
    const clue = buildClue(createClueKit(), 'eyeshine', { edge: 'window', variant });
    const { show } = clue.ctx, stage = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} });
    const scene = stage.start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip: findClip(sight, short), lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, away: 1.2 } } });
    group.add(ch.root);
    let darkest = 0, faced = 0, t = 0;
    const places = new Set();
    let glass = null;
    clue.group.traverse((o) => { if (o.isMesh) glass = o; });
    assert.ok(Math.abs(ch.body.position.x) > 0.05, 'they start off to one side');
    for (; !scene.over && t < 12; t += 0.05) {
      ch.update(0.05); scene.tick(0.05); if (scene.over) break;
      clue.tick(t);
      darkest = Math.max(darkest, show.dark);
      for (const k of ['dark', 'lid', 'far']) assert.ok(show[k] >= 0 && show[k] <= 1, `${k} ${show[k]}`);
      if (show.lid > 0.5) { places.add(show.eyes); assert.ok(show.dark > 0.3, 'never eyes on a lit window'); }
      if (show.lid > 0.6 && Math.abs(ch.body.rotation.y) < 0.01 && !scene.leading) faced += 0.05;
    }
    assert.ok(scene.over, 'it ends');
    assert.equal(darkest, 1);
    assert.deepEqual([...places], [0, 2], 'two panes, one after the other');
    assert.ok(faced > 0.4, 'faced, they stay a moment');
    assert.equal(show.dark, 0); assert.equal(show.lid, 0);
    assert.ok(show.mist.every((x) => x < 0.05), `${show.mist}`);
    assert.equal(glass.visible, show.mist.some((x) => x > 0.01));
    assert.equal(ch.body.position.length(), 0);
  }
});

test('Pawprints, claw marks, broken glass, clocks, drag marks, the shrine, the hollow body, the mirrors, the coffin, the flies, the braided sheets, the shadow, the frost, the barricade, the repeating door, the roots, the child\'s shoe, the hair and the blood: what the clue does is done while they look, and it stays there', async () => {
  const at = { changedHands: [{ indoor: true, floor: 'hardwood' }, { sub: 'cemetery' }], tornWards: [{ edge: 'door', face: 1 }, { edge: 'lockedDoor', face: -1 }], hoofprints: [{ sub: 'street', edge: 'wall', face: 1 }, { sub: 'path', edge: 'lockedDoor', face: -1 }], heapedEngine: [{ sub: 'street' }], crackedPavement: [{ sub: 'street' }], missingPosters: [{ sub: 'street' }, { sub: 'street', byDoor: true }], scorchedRoom: [{ edge: 'wall', corner: 1, side: 'wall' }, { edge: 'wall', corner: -1, side: 'window' }], coldBurn: [{ floor: 'hardwood' }, { sub: 'cemetery' }], pickedBones: [{ sub: 'hardwood' }, { sub: 'street' }], skyTorn: [{ sub: 'hardwood' }], woundlessBlood: [{ sub: 'street' }, { sub: 'carpet' }], wetHair: [{ edge: 'door', face: 1 }, { edge: 'lockedDoor', face: -1 }], repeatingDoor: [{ edge: 'door', face: 1 }, { edge: 'lockedDoor', face: -1 }], emptyBarricade: [{ edge: 'door', face: 1 }, { edge: 'lockedDoor', face: -1 }], frostHands: [0, 1, 2, 3].map((variant) => ({ edge: 'window', variant })), pawprints: [{ sub: 'street' }], childShoe: [{ sub: 'street', toward: true }, { sub: 'path', edge: 'door' }], dragMarks: [{ sub: 'beach' }], hollowShape: [{ edge: null }, { edge: 'wall' }], turnedMirrors: [{ edge: 'wall' }], graveSoil: [{ sub: 'carpet' }], overnightRoots: [{ sub: 'street' }, { sub: 'carpet' }], lickedBowl: [{ edge: null }, { edge: 'wall', corner: 1, side: 'wall' }, { edge: 'wall', corner: -1, side: 'window' }], lockedClaws: [{ edge: 'door', face: 1 }, { edge: 'lockedDoor', face: -1 }], knottedSheets: [{ edge: null }, { edge: 'wall' }], ownerlessShadow: [{ edge: 'wall' }], sealedFlies: [{ edge: 'door', face: 1 }, { edge: 'lockedDoor', face: -1 }], glassOut: [{ edge: 'window', variant: 0 }, { edge: 'window', variant: 2 }], stoppedClocks: [{ edge: 'wall' }, { edge: null }] };
  const ends = { changedHands: 3.2, tornWards: 3.3, hoofprints: 3, heapedEngine: 3.2, crackedPavement: 3.2, missingPosters: 3.2, scorchedRoom: 3, coldBurn: 3, pickedBones: 3, skyTorn: 3, woundlessBlood: 3, wetHair: 2.8, repeatingDoor: 3.2, emptyBarricade: 3.95, pawprints: 4.8, dragMarks: 4.6, lickedBowl: 3, hollowShape: 3, turnedMirrors: 3, graveSoil: 1, sealedFlies: 3.9, knottedSheets: 3, overnightRoots: 3, childShoe: 3, ownerlessShadow: 3, frostHands: 3, lockedClaws: 4.6, glassOut: 2.42, stoppedClocks: 1.82 };      // (seconds into its own beat, when it has happened: the print full, the shavings down, the splinter in pieces)
  for (const sight of [...FINDS.TS, ...FINDS.PA, ...FINDS.SM, ...FINDS.VN, ...FINDS.HF, ...FINDS.WD, ...FINDS.CP, ...FINDS.BU, ...FINDS.SC, ...FINDS.CM, ...FINDS.GL, ...FINDS.CK, ...FINDS.WT, ...FINDS.OF, ...FINDS.HL, ...FINDS.IR, ...FINDS.GS, ...FINDS.FL, ...FINDS.TB, ...FINDS.US, ...FINDS.CS, ...FINDS.BA, ...FINDS.LH, ...FINDS.RF, ...FINDS.CH, ...FINDS.HR, ...FINDS.PB, ...FINDS.SY, ...FINDS.BN]) for (const ctx of at[sight.visual]) for (const short of [false, true]) {
    assert.equal(!!CLUES[sight.visual].passing, sight.id === 'repeat');      // (it was never there)
    const { chars, ch } = await someone(), group = new THREE.Group(), name = `${sight.id} ${short}`;
    const clue = buildClue(createClueKit(), sight.visual, { ...ctx, indoor: sight.area === 'indoor' }), { show } = clue.ctx;
    const stops = stopsFor(sight, show);
    assert.ok(stops.length && stops.every((q) => Number.isFinite(q.x + q.z + q.worse)), name);
    assert.equal(show.beat, null, 'on the board it goes by the clock');
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} })
      .start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip: findClip(sight, short), lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, stop: stops[0], away: 0.6 } } });
    group.add(ch.root);
    let was = 0, begun = 0;
    for (let t = 0; !scene.over && t < 12; t += 0.05) {
      ch.update(0.05); scene.tick(0.05); if (scene.over) break;
      clue.tick(t);
      assert.ok(show.beat >= was, `${name}: it doesn't go back`);
      if (show.beat > 0) { begun ||= t; assert.ok(!scene.leading, `${name}: not before they are there`); }
      was = show.beat;
      if (sight.id === 'repeat') for (const n of [0, 1]) assert.ok(show.lights[n] === 1 || show.lights[n + 1] < 0.5, 'the farthest room goes dark first');
    }
    assert.ok(scene.over && begun, name);
    assert.ok(was >= ends[sight.visual] - 0.05, `${name}: ${was}`);
    assert.equal(ch.body.position.length() + Math.abs(ch.body.rotation.y), 0, name);
  }
});

test('Bones Picked Clean: they stop with the first bone at their feet; the light goes from it to the next, the third, the heap; then the skull rocks', async () => {
  const [sight] = FINDS.BN, { chars, ch } = await someone(), group = new THREE.Group(), clue = buildClue(createClueKit(), 'pickedBones', { indoor: true }), { show } = clue.ctx, ev = ch.events.Find_Bones, stop = stopsFor(sight, show)[0];
  const lit = [], light = show.light; show.light = (along, right, a, base) => { lit.push([show.beat, along, right, a]); light(along, right, a, base); };
  const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} })
    .start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip: 'Find_Bones', lead: { clip: 'Walk', secs: leadOf(sight, false) }, out: { clue: { show, stop, away: 0.6 } } });
  group.add(ch.root);
  const [first] = show.trail, feet = Math.hypot(first[0] + stop.z, first[1] - stop.x); assert.ok(feet > 0.3 && feet < 0.7, `at their feet: ${feet}`);
  while (!scene.over) {
    ch.update(0.05); scene.tick(0.05); if (scene.over) break;
    clue.tick(0); assert.equal(show.zoom, 1, 'the camera is theirs all through');
    if (show.beat < ev.rock) assert.equal(show.rocks ?? 0, 0, 'still, till the light is on it');
  }
  const at = (t) => lit.find((l) => l[0] >= t), near = (l, [along, right]) => Math.hypot(l[1] - along, l[2] - right) < 0.12;
  [[ev.second - 0.06, show.trail[0]], [ev.third - 0.06, show.trail[1]], [ev.heap - 0.06, show.trail[2]], [ev.rock + 0.5, show.heap[2]]].forEach(([t, spot], i) => assert.ok(near(at(t), spot) && at(t)[3] > 0.9, `${i}: ${at(t)} for ${spot}`));
});

test('Spontaneous Combustion: whole from behind, and the embers brighten only once they have seen it', async () => {
  const [sight] = FINDS.SC, { chars, ch } = await someone();
  for (const ctx of [{ indoor: true, floor: 'hardwood' }, { indoor: false, sub: 'cemetery' }]) {
    const group = new THREE.Group(), clue = buildClue(createClueKit(), 'coldBurn', ctx), { show } = clue.ctx, ev = ch.events.Find_Burn, stop = stopsFor(sight, show)[0];
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} })
      .start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip: 'Find_Burn', lead: { clip: 'Walk', secs: leadOf(sight, false) }, out: { clue: { show, stop, away: 0.6 } } });
    group.add(ch.root);
    let most = 0;
    while (!scene.over) {
      ch.update(0.05); scene.tick(0.05); if (scene.over) break; clue.tick(0);
      if (show.beat < ev.flare) assert.ok(show.heat <= 0.3, 'low, till then');
      if (show.beat < ev.cut) assert.ok(show.close.from[2] > 1.5, 'seen from behind');
      most = Math.max(most, show.heat);
    }
    assert.ok(most > 1.2);
  }
});

test('Scorched Room: the paper hides the hole till they have had a hand near it; then it is down, as it is on the board', async () => {
  const [sight] = FINDS.BU, { chars, ch } = await someone(), ev = ch.events.Find_Scorch;
  for (const ctx of [{ corner: 1, side: 'wall' }, { corner: -1, side: 'window' }]) {
    const group = new THREE.Group(), clue = buildClue(createClueKit(), 'scorchedRoom', { indoor: true, edge: 'wall', ...ctx }), { show } = clue.ctx, stop = stopsFor(sight, show)[0];
    assert.equal(show.peel, 1, 'down, on the board');
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} })
      .start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip: 'Find_Scorch', lead: { clip: 'Walk', secs: leadOf(sight, false) }, out: { clue: { show, stop, away: 0.6 } } });
    group.add(ch.root);
    while (!scene.over) {
      ch.update(0.05); scene.tick(0.05); if (scene.over) break; clue.tick(0);
      if (show.beat < ev.touch) assert.equal(show.peel, 0);
      if (show.beat < ev.look) assert.equal(show.zoom, 0, 'the whole wall first');
    }
    assert.ok(Math.abs(show.peel - 1) < 0.01);
  }
});

test('Torn Open From Above: the scrap closes only once it is touched, and the hole has an edge of its own', async () => {
  const { tornEdge } = await import('../src/render/clues/skyTorn.js');
  assert.ok(tornEdge().every(([x, z]) => Math.hypot(x, z) > 0.5 && Math.abs(x) < 1.75 && Math.abs(z) < 1.75), 'inside its space, and open in the middle');
  const [sight] = FINDS.SY, { chars, ch } = await someone(), group = new THREE.Group(), clue = buildClue(createClueKit(), 'skyTorn', { indoor: true }), { show } = clue.ctx, ev = ch.events.Find_Sky;
  const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} })
    .start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip: 'Find_Sky', lead: { clip: 'Walk', secs: leadOf(sight, false) }, out: { clue: { show, stop: stopsFor(sight, show)[0], away: 0.6 } } });
  group.add(ch.root);
  let most = 0, up = false;
  while (!scene.over) { ch.update(0.05); scene.tick(0.05); if (scene.over) break; if (show.beat < ev.curl) assert.equal(show.curl, 0); most = Math.max(most, show.curl); up ||= show.up > 0; if (show.up) assert.ok(show.beat > ev.snatch); }
  assert.ok(most > 0.95 && up);
});

test('broken glass is found from the side they are on', () => {
  for (const [area, id] of [['indoor', 'glass-in'], ['outdoor', 'glass-out']]) for (const n of [0, 1, 2]) assert.equal(findFor('observation', 'GL', n, area).id, id);
});

test('A Dismantled Engine: nothing in it moves until a hand is put to the heap; then the top of it slides, once, and it lies still; and the camera is one slow move', async () => {
  const [sight] = FINDS.SM;
  for (const short of [false, true]) {
    const { chars, ch } = await someone(), clip = findClip(sight, short), ev = ch.events[clip], group = new THREE.Group(), { show } = buildClue(createClueKit(), 'heapedEngine', { sub: 'street' }).ctx, stop = stopsFor(sight, show)[0];
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} }).start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip, lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, stop, away: 0.6 } } }), seen = [], eye = []; group.add(ch.root);
    while (!scene.over) { ch.update(0.05); scene.tick(0.05); eye.push([...show.close.from, ...show.close.at]); if (show.beat !== null) seen.push([show.beat, show.slip]); }
    const went = eye.slice(1).map((e, i) => Math.hypot(...e.slice(0, 3).map((v, j) => v - eye[i][j]))), turned = went.slice(1).map((d, i) => Math.abs(d - went[i]));
    assert.ok(Math.max(...went) < (short ? 0.16 : 0.1), `no cut and no rush (${Math.max(...went).toFixed(3)} m in a twentieth of a second)`); assert.ok(Math.max(...turned) < (short ? 0.05 : 0.025), `no jerk (${Math.max(...turned).toFixed(3)})`);
    assert.ok(seen.filter(([t]) => t < ev.slip).every(([, slip]) => slip === 0), 'dead still');
    assert.ok(seen.filter(([t]) => t > ev.slip + 0.55).every(([, slip]) => slip === 1), 'it has slid, and lies there');
  }
});

test('A Wall of Missing Posters: the newest hangs over itself till they lift it; flat, it has their face; and it comes down again, as it is on the board', async () => {
  const [sight] = FINDS.VN;
  for (const short of [false, true]) {
    const { chars, ch } = await someone(), clip = findClip(sight, short), ev = ch.events[clip], group = new THREE.Group(), { show } = buildClue(createClueKit(), 'missingPosters', { sub: 'street' }).ctx, stop = stopsFor(sight, show)[0];
    let asked = null, given = null; const face = {}; show.who = (c) => { given = c; };
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} }).start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip, likeness: () => { asked = show.beat; return face; }, lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, stop, away: 0.6 } } }), seen = [], eye = []; group.add(ch.root);
    while (!scene.over) { ch.update(0.05); scene.tick(0.05); eye.push([...show.close.from, ...show.close.at]); if (!scene.leading && !scene.over) seen.push([show.beat, show.lift]); }
    const at = (t) => seen.find(([s]) => s >= t)[1];
    assert.equal(given, face); assert.ok(asked < ev.take, 'theirs before it is lifted');
    assert.ok(at(ev.see) < 0.05, 'it hides whoever it is'); assert.ok(at(ev.flat + 0.05) > 0.98 && at(ev.snatch) > 0.98, 'flat, and held'); assert.ok(at(ev.down + 0.06) < 0.01 && seen.at(-1)[1] < 0.01, 'and down again');
    assert.ok(seen.every(([t, l], i) => !i || t > ev.fall || l >= seen[i - 1][1] - 1e-6), 'it goes up with their hand, and does not flap');
    const went = eye.slice(1).map((e, i) => Math.hypot(...e.slice(0, 3).map((v, j) => v - eye[i][j]))), turned = went.slice(1).map((d, i) => Math.abs(d - went[i]));
    assert.ok(Math.max(...went) < (short ? 0.16 : 0.1) && Math.max(...turned) < (short ? 0.05 : 0.025), `one slow move (${Math.max(...went).toFixed(3)}, ${Math.max(...turned).toFixed(3)})`);
  }
});

test('Pavement Cracked by Footsteps: the wheel runs down by itself, and stops under their hand; then the road cracks, and stays so; nothing treads there', async () => {
  const [sight] = FINDS.CP;
  for (const short of [false, true]) {
    const { chars, ch } = await someone(), clip = findClip(sight, short), ev = ch.events[clip], group = new THREE.Group(), { show } = buildClue(createClueKit(), 'crackedPavement', { sub: 'street' }).ctx, stop = stopsFor(sight, show)[0];
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} }).start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip, lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, stop, away: 0.6 } } }), seen = [], spins = [], eye = []; group.add(ch.root);
    while (!scene.over) { ch.update(0.05); scene.tick(0.05); eye.push([...show.close.from, ...show.close.at]); spins.push(show.spin); if (!scene.leading && !scene.over) seen.push([show.beat, show.spin, show.run]); }
    const at = (t) => seen.find(([s]) => s >= t), step = spins.slice(1).map((s, i) => s - spins[i]).filter((d) => Math.abs(d) > 1e-6);      // (the frame it is handed over in may stand still)
    assert.ok(step.every((d) => d >= -1e-9), 'one way round'); assert.ok(step.every((d, i) => !i || d <= step[i - 1] + 0.02), 'never faster');
    assert.ok(at(ev.touch)[1] > at(ev.see)[1] + 0.5, 'turning till they have it'); assert.ok(Math.abs(at(ev.still + 0.05)[1] - seen.at(-1)[1]) < 1e-6, 'then still');
    assert.equal(at(ev.still)[2], 0, 'the road holds till then'); assert.ok(seen.at(-1)[2] === 1 && seen.every(([, , r], i) => !i || r >= seen[i - 1][2]), 'and stays cracked');
    const went = eye.slice(1).map((e, i) => Math.hypot(...e.slice(0, 3).map((v, j) => v - eye[i][j]))), turned = went.slice(1).map((d, i) => Math.abs(d - went[i]));
    assert.ok(Math.max(...went) < (short ? 0.16 : 0.1) && Math.max(...turned) < (short ? 0.05 : 0.025), `one slow move (${Math.max(...went).toFixed(3)}, ${Math.max(...turned).toFixed(3)})`);
  }
});

test('Hoofprints From Nowhere: nothing shows on the wall till their light climbs it, then the prints go to its top and stay; one slow camera move', async () => {
  const [sight] = FINDS.HF;
  for (const short of [false, true]) for (const roof of [3.3, 8.5]) {
    const { chars, ch } = await someone(), clip = findClip(sight, short), ev = ch.events[clip], group = new THREE.Group(), { ctx } = buildClue(createClueKit(), 'hoofprints', { sub: 'street', edge: 'wall', face: 1 }), { show } = ctx, seen = [], eye = [];
    show.roof = roof;
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} }).start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip, lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, stop: stopsFor(sight, show)[0], away: 0.6 } } }); group.add(ch.root);
    for (let n = 0; !scene.over && n < 400; n++) { ch.update(0.05); scene.tick(0.05); if (scene.over) break; eye.push([...show.close.from, ...show.close.at]); seen.push([scene.leading ? -1 : show.beat, show.seen]); }
    assert.ok(scene.over && seen.every(([t, s]) => t >= ev.climb * 0.9 || s < 0), 'a bare wall till then');
    const up = seen.slice(0, -1).map(([, s]) => s);
    assert.ok(up.every((s, i) => !i || s >= up[i - 1]) && up.at(-1) >= roof, 'then all of them, and they stay');
    const went = eye.slice(1).map((e, i) => Math.hypot(...e.slice(0, 3).map((v, j) => v - eye[i][j]))).filter((d, i, all) => d > 1e-6 || !(all[i - 1] > 0.05 && all[i + 1] > 0.05)), turned = went.slice(1).map((d, i) => Math.abs(d - went[i]));
    // (The frame it is handed over in may stand still.)
    assert.ok(Math.max(...went) < (short ? 0.27 : 0.16) && Math.max(...turned) < (short ? 0.07 : 0.03), `one slow move (${Math.max(...went).toFixed(3)}, ${Math.max(...turned).toFixed(3)})`);
  }
});

test('Esoteric Symbols: the last charm lifts before it is touched, holds while their back is turned to it, and hangs still at the end; one slow camera move', async () => {
  const [sight] = FINDS.WD;
  for (const short of [false, true]) for (const face of [1, -1]) {
    const { chars, ch } = await someone(), clip = findClip(sight, short), ev = ch.events[clip], group = new THREE.Group(), { ctx } = buildClue(createClueKit(), 'tornWards', { edge: 'door', face }), { show } = ctx, was = [], eye = [];
    const scene = createEventStage({ group, characters: { ...chars, propPart: () => null }, terrainify: () => {} }).start({ id: FIND, ch, at: new THREE.Vector3(), yaw: 0, sight, clip, lead: { clip: 'Walk', secs: leadOf(sight, short) }, out: { clue: { show, stop: stopsFor(sight, show)[0], away: 0.6 } } }); group.add(ch.root);
    for (let n = 0; !scene.over && n < 400; n++) { ch.update(0.05); scene.tick(0.05); if (scene.over) break; eye.push([...show.close.from, ...show.close.at]); if (!scene.leading) was.push([show.beat, show.lift, ch.body.rotation.y]); }
    was.pop();
    assert.ok(scene.over && was.every(([t, up]) => t >= ev.lift || up === 0), 'it hangs till then');
    assert.ok(was.filter(([t]) => t > ev.round && t < ev.knock - 0.35).every(([, up, turn]) => up > 1.3 && Math.cos(turn) < -0.95), 'it holds, and they have their back to it');
    assert.ok(was.at(-1)[1] < 0.02 && Math.cos(was.at(-1)[2]) > 0.95, 'and it hangs again, and they are facing it');
    const went = eye.slice(1).map((e, i) => Math.hypot(...e.slice(0, 3).map((v, j) => v - eye[i][j]))).filter((d, i, all) => d > 1e-6 || !(all[i - 1] > 0.05 && all[i + 1] > 0.05)), turned = went.slice(1).map((d, i) => Math.abs(d - went[i]));
    assert.ok(Math.max(...went) < (short ? 0.27 : 0.16) && Math.max(...turned) < (short ? 0.07 : 0.03), `one slow move (${Math.max(...went).toFixed(3)}, ${Math.max(...turned).toFixed(3)})`);
  }
});
