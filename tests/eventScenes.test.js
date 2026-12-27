// The event scenes (docs/EVENT_SCENES.md): every sight has its props, its words and its place; the clips are there, in
// order, on every investigator; a Mindset's stance replaces the plain idle while it lasts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { SIGHTS, MINDSET_CLIPS, EVENT_PARTS, PARTS_OF, SHOTS, clipFor, sightFor, sightById, placesOf, firstTime, mindsetIdle } from '../src/play/eventSights.js';
import { CURSE, CURSED, CURSED_PARTS, CURSED_SIGHTS } from '../src/play/cursedSights.js';
import { OPPORTUNITIES, OPPORTUNITY_PARTS, OPPORTUNITY_SIGHTS } from '../src/play/opportunitySights.js';
import { TOWN, TOWN_PARTS, TOWN_SIGHTS, townClip } from '../src/play/townSights.js';
import { STAND_PARTS, SURVIVORS, SURVIVOR_PARTS, SURVIVOR_SIGHTS, lookOf, mateOf, theirClip } from '../src/play/survivorSights.js';
import { PLACES, PLACE_SIGHTS } from '../src/play/placeSights.js';
import { SURVIVOR_SPEC } from '../src/game/rescue.js';
import { GLOBALS } from '../src/play/globalSights.js';
import { GridState as Grid } from '../src/core/state.js';
import { offerClip, offerClips, offerPart } from '../src/play/offers.js';
import { PORTRAIT_CURSE } from '../src/game/eventPlay.js';
import { EVENT_CARDS, MINDSET_BY_ID } from '../src/game/cards/events.js';
import { BUILDING_TYPES } from '../src/core/buildings.js';
import { ART } from '../src/play/eventArt.js';
import { ACTS } from '../src/play/eventActs.js';
import { HAZARDS, HAZARD_PARTS, HAZARD_SIGHTS, flicker, hazardCells } from '../src/play/hazardSights.js';
import { createCharacters, EVENT_LIBRARY, EVENT_LIBRARY_2, EVENT_LIBRARY_3, EVENT_LIBRARY_4, EVENT_LIBRARY_5, EVENT_LIBRARY_6, EVENT_LIBRARY_7, LOOPS } from '../src/render/characters.js';

const MODELS = new URL('../public/models/', import.meta.url);
const bytes = async (file) => { const b = await readFile(new URL(file, MODELS)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('every sight names built props, words for them, and places that exist', () => {
  const places = new Set(['indoor', 'outdoor', 'street', 'ground', ...Object.keys(BUILDING_TYPES)]);
  assert.deepEqual(Object.keys(SIGHTS).sort(), Object.keys(MINDSET_BY_ID).sort(), 'every Mindset has its sights');
  for (const [id, list] of Object.entries(SIGHTS)) {
    assert.ok(MINDSET_BY_ID[id], id);
    assert.ok(MINDSET_CLIPS[id] && ACTS[id] && SHOTS[id]?.turns.length, `${id} has clips, an act and a shot`);
    assert.equal(new Set(list.map((s) => s.id)).size, list.length, `${id}: ids`);
    for (const s of list) {
      assert.ok(EVENT_PARTS.has(s.stand), `${id}/${s.id}: stand ${s.stand}`);
      for (const k of PARTS_OF[id]) if (s[k] !== undefined) assert.ok(EVENT_PARTS.has(s[k]), `${id}/${s.id}: ${k} ${s[k]}`);
      if (s.art) assert.equal(typeof ART[s.art], 'function', `${id}/${s.id}: ${s.art} is drawn`);
      if (s.art) assert.equal(ART[s.art].length, 3, `${id}/${s.id}: ${s.art} is a board's own picture (canvas, w, h), not one another shares its name with`);
      assert.ok(id !== 'reckless' || (s.box && s.loose), `${id}/${s.id}: a box and what's in it`);
      for (const p of s.at) assert.ok(places.has(p), `${id}/${s.id}: ${p}`);
      assert.ok(Object.values(s.words).every((w) => w && w.length <= 40), `${id}/${s.id}: short words`);
      assert.equal(sightById(id, s.id), s);
    }
  }
});

// A board of one space of each kind (typeAt reads the building's `use`).
const board = (cell) => ({ cols: 1, rows: 1, cells: [cell], _bids: new Int32Array([cell.area === 'indoor' ? 0 : -1]),
  _rooms: new Int32Array([cell.area === 'indoor' ? 0 : -1]), coords: () => ({ x: 0, y: 0 }), index: () => 0, inBounds: (x, y) => x === 0 && y === 0,
  edges: new Map(), edgeAt: () => null, allEdges: () => [] });

test('there is a sight for every place, and a building\'s own comes before the general one', () => {
  for (const id of Object.keys(SIGHTS)) {
    for (const use of [null, ...Object.keys(BUILDING_TYPES)]) {
      const g = board({ area: 'indoor', sub: 'wood', use, walkable: true });
      const own = SIGHTS[id].filter((s) => s.at.includes(use));
      for (let seed = 0; seed < 5; seed++) {
        const s = sightFor(id, g, 0, seed);
        assert.ok(s, `${id} in ${use}`);
        assert.ok(own.length ? own.includes(s) : s.at.includes('indoor'), `${id} in ${use}: ${s.id}`);
      }
    }
    for (const sub of ['street', 'grass']) assert.ok(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0), `${id} outdoors: ${sub}`);
  }
  assert.deepEqual(placesOf(board({ area: 'outdoor', sub: 'street' }), 0), ['street', 'outdoor']);
  assert.equal(sightFor('nobody', board({ area: 'outdoor', sub: 'street' }), 0), null);
});

test('a sight plays in full the first time only', () => {
  const kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  assert.equal(firstTime('reckless:reports', store), true);
  assert.equal(firstTime('reckless:reports', store), false);
  assert.equal(firstTime('reckless:pool', store), true);
  assert.equal(firstTime('x', { getItem() { throw new Error('private'); } }), true);
});

test('the event props hold exactly the parts listed, within budget', async () => {
  const buf = Buffer.from(await bytes('props/event-props.glb'));
  const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  assert.deepEqual(gltf.scenes[gltf.scene ?? 0].nodes.map((i) => gltf.nodes[i].name).sort(), [...EVENT_PARTS].sort());
  assert.ok((await stat(new URL('props/event-props.glb', MODELS))).size <= 150 * 1024);
  assert.ok((await stat(new URL('investigators/event-clips.glb', MODELS))).size <= 450 * 1024);
});

// What happens in each Mindset's clips, in order (the short ones may leave some out).
const EVENTS = { reckless: ['take', 'toss', 'grab', 'hit'], rushed: ['take', 'drop'], meticulous: ['take', 'set'], protective: ['wipe', 'wipe2'],
  curious: ['press'], mighty: ['grab', 'slip', 'lift', 'shove'], shepherd: ['take'] };

test('the clips bind to an investigator, timed in order; the stance holds while the Mindset does', async () => {
  const chars = createCharacters();
  const glb = await readFile(new URL('./fixtures/placeholder-investigator.glb', import.meta.url));
  await chars.fromBuffer('inv:a', glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength));
  await chars.fromBuffer(EVENT_LIBRARY, await bytes('investigators/event-clips.glb'));
  const ch = chars.make('inv:a', { keepStatic: true });
  for (const [id, c] of Object.entries(MINDSET_CLIPS)) {
    for (const s of SIGHTS[id]) for (const [short, most] of [[false, 6], [true, 2.5]]) {
      const clip = clipFor(id, s, short);
      assert.ok(ch.has(clip), clip);
      const len = ch.actions[clip].getClip().duration, ev = ch.events[clip];
      assert.ok(len <= most, `${clip}: ${len} s`);
      const times = EVENTS[id].map((n) => ev[n]).filter((t) => t !== undefined);
      assert.ok(times.length >= 1 && times.every((t, i) => t > (times[i - 1] ?? 0) && t < len), `${clip}: ${times}`);
    }
    ch.stand(mindsetIdle(id));
    ch.update(0.1);
    assert.equal(ch.baseName, c.idle);
    assert.ok(ch.loops(c.idle), `${c.idle} loops`);
    ch.update(0.1, { moving: true, speed: 1.2 });
    assert.equal(ch.baseName, 'Walk');
    ch.play(c.full);
    ch.stopShot();
    ch.stand(null);
    ch.update(0.1);
    assert.equal(ch.baseName, 'Idle');
  }
});

test('a Cursed Object can be found anywhere, its props are built and each ending has its clip and its words', async () => {
  const buf = Buffer.from(await bytes('props/cursed-props.glb'));
  const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  assert.deepEqual(gltf.scenes[gltf.scene ?? 0].nodes.map((i) => gltf.nodes[i].name).sort(), [...CURSED_PARTS].sort());
  assert.ok(buf.length <= 150 * 1024);
  const chars = createCharacters();
  await chars.fromBuffer(EVENT_LIBRARY, await bytes('investigators/event-clips.glb'));
  const lib = Buffer.from(await bytes('investigators/event-clips.glb'));
  const clips = new Set(JSON.parse(lib.subarray(20, 20 + lib.readUInt32LE(12)).toString('utf8')).animations.map((a) => a.name));
  for (const [id, c] of Object.entries(CURSED)) {
    assert.ok(ACTS[id] ?? ACTS[c.name], id);
    for (const s of CURSED_SIGHTS[id]) {
      assert.ok(CURSED_PARTS.has(s.stand) && (!s.thing || CURSED_PARTS.has(s.thing)), `${id}/${s.id}`);
      if (s.art) assert.equal(typeof ART[s.art], 'function');
      if (s.art) assert.equal(ART[s.art].length, 3, `${id}/${s.id}: ${s.art} is a board's own picture (canvas, w, h), not one another shares its name with`);
      if (s.card) assert.ok(EVENT_PARTS.has(s.card) && ART[s.art], `${id}/${s.id}`);
      assert.equal(sightById(id, s.id), s);
    }
    for (const use of [null, ...Object.keys(BUILDING_TYPES)]) assert.ok(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0), `${id} in ${use}`);
    for (const sub of ['street', 'grass']) assert.ok(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0), `${id}: ${sub}`);
    for (const part of ['find', 'leave', ...c.endings]) for (const short of [false, true]) assert.ok(clips.has(offerClip(id, part, short)), `${id}: ${part}`);
    assert.ok(clips.has(c.clips.hold) && LOOPS.has(c.clips.hold), `${id}: holds`);
    // Every answer the review shows has its clips and its words.
    for (const a of c.review) {
      for (const short of [false, true]) for (const n of offerClips(id, a, short)) assert.ok(clips.has(n), `${id}: ${n}`);
      if (a.choice !== 'skip') { assert.ok(c.says(a).length < 80); assert.equal(typeof c.good(a), 'boolean'); }
    }
  }
  assert.deepEqual(Object.keys(CURSED).sort(), EVENT_CARDS.filter((c) => c.category === 'cursedObject').map((c) => c.id).sort(), 'every Cursed Object has its scene');
  assert.equal(CURSE.id, PORTRAIT_CURSE);
  assert.ok(clips.has(CURSE.clip) && ACTS[CURSE.act] && SHOTS[CURSE.id] && sightFor(CURSE.id, board({ area: 'outdoor', sub: 'street', walkable: true }), 0));
  const vhs = CURSED['ominous-vhs'];
  assert.deepEqual(offerClips('ominous-vhs', { choice: 'use', exposed: 3, attacks: 2 }, false), ['Use_Tape', 'Jolt_Tape', 'Jolt_Tape'], 'one recoil an Attack');
  assert.deepEqual(offerClips('ominous-vhs', { choice: 'use', exposed: 3, attacks: 0 }, true), ['Use_Tape_Short', 'Quiet_Tape']);
  assert.match(vhs.says({ exposed: 1, attacks: 1 }), /a place in town: something waits in it/);
  assert.match(vhs.says({ exposed: 0, attacks: 0 }), /static/);
  const id = 'enigmatic-hourglass', says = CURSED[id].says;
  assert.equal(offerPart(id, { choice: 'skip' }), 'leave');
  assert.equal(offerPart(id, { choice: 'use', heads: true }), 'heads');
  assert.equal(offerPart(id, { choice: 'use', heads: false }), 'tails');
  assert.match(says({ heads: true, moved: true }), /turns back/);
  assert.match(says({ heads: true, late: true }), /cancelled/);
  assert.match(says({ heads: false, lost: 'event' }), /an? Event Obol/);
  assert.match(says({ heads: false, lost: null }), /no Obol/);
});

test('a blow in a scene is told as it fell', async () => {
  const { hurtLine } = await import('../src/play/play.js');
  assert.deepEqual(hurtLine({ outcome: 'injured' }, 'Shaken', 'Ann'), ['Hurt: Shaken', false]);
  assert.deepEqual(hurtLine({ outcome: 'blocked' }, null, 'Ann'), ['Ann takes no harm', true]);
  assert.equal(hurtLine({ outcome: 'healed' }, null, 'Ann')[1], true);
  assert.match(hurtLine({ outcome: 'killed' }, null, 'Ann')[0], /Ann can’t take any more/);
  assert.match(hurtLine({ outcome: 'dying' }, null, 'Ann')[0], /Fetish/);
});

test('a Hazard can be found anywhere, its props are built, and it stays on the board as itself', async () => {
  const names = async (f, pick) => { const b = Buffer.from(await bytes(f)); return [b, pick(JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')))]; };
  const [props, parts] = await names('props/hazard-props.glb', (g) => g.scenes[g.scene ?? 0].nodes.map((i) => g.nodes[i].name));
  assert.deepEqual(parts.sort(), [...HAZARD_PARTS].sort());
  assert.ok(props.length <= 150 * 1024);
  const [lib, clips] = await names('investigators/event-clips-2.glb', (g) => g.animations.map((a) => a.name));
  assert.ok(lib.length <= 450 * 1024);
  const chars = createCharacters();
  const glb = await readFile(new URL('./fixtures/placeholder-investigator.glb', import.meta.url));
  await chars.fromBuffer('inv:a', glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength));
  await chars.fromBuffer(EVENT_LIBRARY, await bytes('investigators/event-clips.glb'));
  await chars.fromBuffer(EVENT_LIBRARY_2, await bytes('investigators/event-clips-2.glb'));
  const ch = chars.make('inv:a', { keepStatic: true });
  assert.ok(ch.has('React_Reckless'), 'both libraries at once');
  for (const [id, h] of Object.entries(HAZARDS)) {
    assert.ok(ACTS[id] && SHOTS[id] && EVENT_CARDS.some((c) => c.id === id && c.category === 'hazard'), id);
    assert.ok(h.says.length < 40 && h.rule.length < 60 && h.reach > 0);
    if (h.enter) assert.ok(ch.has(h.enter) && ch.actions[h.enter].getClip().duration < 1, h.enter);
    for (const s of HAZARD_SIGHTS[id]) assert.ok((!s.stand || HAZARD_PARTS.has(s.stand)) && s.made, `${id}/${s.id}`);
    for (const use of [null, ...Object.keys(BUILDING_TYPES)]) assert.ok(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0), `${id} in ${use}`);
    for (const sub of ['street', 'ground', 'cemetery', 'path']) assert.ok(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0), `${id}: ${sub}`);
    for (const [short, most] of [[false, 5], [true, 2.5]]) {
      const n = clipFor(id, HAZARD_SIGHTS[id][0], short);
      assert.ok(clips.includes(n) && ch.has(n), n);
      assert.ok(ch.actions[n].getClip().duration <= most && ch.events[n].reveal, n);
    }
  }
});

test("a flood covers just the spaces it slows; a bad lamp is never steady, never out for good", () => {
  const cheb = (a, b) => Math.max(Math.abs((a % 5) - (b % 5)), Math.abs(Math.floor(a / 5) - Math.floor(b / 5)));
  const cells = (h) => hazardCells({ id: 'flooded-out', cell: 12, ...h }, 25, cheb, (i) => i !== 7);
  assert.deepEqual(cells({}), [6, 8, 11, 12, 13, 16, 17, 18]);
  assert.deepEqual(cells({ r: 0 }), [12]);                                // (La Llorona's)
  assert.deepEqual(hazardCells({ id: 'sinkhole', cell: 3 }, 25, cheb, () => true), [3]);
  const seen = Array.from({ length: 600 }, (_, k) => flicker(k / 10));
  assert.ok(seen.every((v) => v >= 0 && v <= 1) && Math.max(...seen) === 1 && Math.min(...seen) < 0.2);
});

test('a Hiding Spot can be found anywhere, its parts are built, and each way through its scene has its clip', async () => {
  const { HIDEOUT_KINDS, createHideouts } = await import('../src/play/hideouts.js');
  const read = async (f) => { const b = Buffer.from(await bytes(f)); return { b, j: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) }; };
  const props = await read('props/opportunity-props.glb'), lib = await read('investigators/event-clips-2.glb');
  assert.deepEqual(props.j.scenes[props.j.scene ?? 0].nodes.map((i) => props.j.nodes[i].name).sort(), [...OPPORTUNITY_PARTS].sort());
  assert.ok(props.b.length <= 150 * 1024 && lib.b.length <= 450 * 1024);
  const id = 'hiding-spot', clips = new Set(lib.j.animations.map((a) => a.name)), c = OPPORTUNITIES[id];
  assert.ok(ACTS[c.name] && SHOTS[id]);
  assert.deepEqual(OPPORTUNITY_SIGHTS[id].map((s) => s.made).sort(), [...HIDEOUT_KINDS].sort(), 'one of each');
  for (const s of OPPORTUNITY_SIGHTS[id]) {
    assert.equal(sightById(id, s.id), s);
    assert.ok(s.way[0][0] === 0 && s.way.at(-1)[0] === 1 && s.near > 0.9 && s.near < 1.4);
    for (const short of [false, true]) for (const part of ['find', 'use', 'leave']) assert.ok(clips.has(offerClip(id, part, short, s)), `${s.id}: ${part}`);
  }
  for (const use of [null, ...Object.keys(BUILDING_TYPES)]) assert.ok(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0), `in ${use}`);
  for (const [use, made] of [['church', 'confessional'], ['hotel', 'cart'], ['bar', 'hatch']]) assert.equal(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0).made, made);
  for (const sub of ['street', 'grass']) assert.equal(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0).made, 'den');
  assert.ok(clips.has(c.clips.hold) && LOOPS.has(c.clips.hold) && clips.has(c.clips.out));
  assert.equal(offerPart(id, { choice: 'later' }), 'leave');
  assert.deepEqual(offerClips(id, { choice: 'hide' }, true), ['Use_Hide_Short']);
  assert.ok(c.says({}).length < 40);
  // Not there until its models are.
  assert.equal(createHideouts({ characters: { propPart: () => null }, terrainify() {} }).make('den', { at: null, yaw: 0 }), null);
});

test('every plain Event has its scene anywhere, its props are built, and each way it can go has its clip and its words', async () => {
  const read = async (f) => { const b = Buffer.from(await bytes(f)); return { b, j: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) }; };
  const parts = (j) => j.scenes[j.scene ?? 0].nodes.map((i) => j.nodes[i].name).sort();
  const props = await read('props/town-props.glb'), lib = await read('investigators/event-clips-3.glb');
  assert.deepEqual(parts(props.j), [...TOWN_PARTS].sort());
  assert.ok(props.b.length <= 150 * 1024 && lib.b.length <= 450 * 1024);
  for (const f of ['cruiser', 'helicopter']) assert.ok((await read(`props/${f}.glb`)).b.length <= 100 * 1024, f);
  const chars = createCharacters();
  const glb = await readFile(new URL('./fixtures/placeholder-investigator.glb', import.meta.url));
  await chars.fromBuffer('inv:a', glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength));
  await chars.fromBuffer(EVENT_LIBRARY_3, await bytes('investigators/event-clips-3.glb'));
  const plain = EVENT_CARDS.filter((c) => c.category === 'event' && !c.off).map((c) => c.id).sort();
  assert.deepEqual([...Object.keys(TOWN).filter((id) => !GLOBALS[id]), 'hidden-passage'].sort(), plain, 'every plain Event');
  assert.deepEqual(Object.keys(GLOBALS).sort(), EVENT_CARDS.filter((c) => c.category === 'global' && !c.off).map((c) => c.id).sort(), 'every Global');
  const seventh = await bytes('investigators/event-clips-7.glb');
  assert.ok(seventh.byteLength <= 450 * 1024);
  await chars.fromBuffer(EVENT_LIBRARY_7, seventh);
  const ch = chars.make('inv:a', { keepStatic: true });
  for (const n of ['Hold_Passage', 'Sit_Talk', 'Carry_Walk', 'Carried']) assert.ok(ch.has(n) && LOOPS.has(n), n);
  for (const id of plain) {
    for (const use of [null, ...Object.keys(BUILDING_TYPES)]) assert.ok(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0), `${id} in ${use}`);
    for (const sub of ['street', 'grass']) assert.ok(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0), `${id}: ${sub}`);
    for (const s of TOWN_SIGHTS[id]) assert.equal(sightById(id, s.id), s);
  }
  for (const [id, t] of Object.entries(TOWN)) {
    assert.ok(ACTS[t.act ?? id], `${id} has an act`);
    for (const out of t.review) {
      assert.ok(t.says(out).length < 80, t.says(out));
      assert.equal(typeof t.good(out), 'boolean');
      for (const [short, most] of [[false, 6], [true, 4]]) {
        const n = townClip(id, out, short);
        assert.ok(ch.has(n) && ch.events[n].reveal, `${id}: ${n}`);
        assert.ok(ch.actions[n].getClip().duration <= most, `${n}: ${ch.actions[n].getClip().duration}`);
        if (t.visit) assert.ok(Object.keys(ch.events[n]).some((k) => /^cut/.test(k)), `${n} cuts away`);
      }
    }
  }
  for (const part of ['find', 'use', 'leave']) for (const short of [false, true]) if (part !== 'leave') assert.ok(ch.has(offerClip('hidden-passage', part, short)), part);
});

test('a Global: its reaction is on them once the camera is back from over the town, and in the short version too', () => {
  for (const [id, x] of Object.entries(GLOBALS)) {
    assert.equal(x.visit, 'town', id);
    assert.notEqual(x.clips.full, x.clips.short);
    if (x.inside) assert.equal(townClip(id, { inside: true }, false), x.inside.full);
    assert.equal(townClip(id, {}, false), x.clips.full);
  }
});

test('the lights that have gone out so far in a Power Outage give none, and the rest do as before', () => {
  const g = new Grid(8, 1);
  for (const c of g.cells) Object.assign(c, { area: 'outdoor', sub: 'street', walkable: true });
  Object.assign(g.cells[1], { lit: true, radius: 0 }); Object.assign(g.cells[6], { lit: true, radius: 0 });
  const all = g.lightLevels(), half = g.lightLevels(null, { powerOut: (i) => i < 4 }), none = g.lightLevels(null, { powerOut: true });
  assert.ok(all[1] > 0 && half[1] === 0 && half[6] === all[6] && none[6] === 0);
});

test('a survivor looks like their card, and each part of their scene has its clip for both, as long as each other', async () => {
  const read = async (f) => { const b = Buffer.from(await bytes(f)); return { b, j: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) }; };
  for (const [file, parts] of [['survivor-props', SURVIVOR_PARTS], ['survivor-stands', STAND_PARTS]]) {
    const props = await read(`props/${file}.glb`);
    assert.deepEqual(props.j.scenes[props.j.scene ?? 0].nodes.map((i) => props.j.nodes[i].name).sort(), [...parts].sort());
    assert.ok(props.b.length <= 150 * 1024, file);
  }
  const built = new Set([...SURVIVOR_PARTS, ...STAND_PARTS, ...TOWN_PARTS, ...OPPORTUNITY_PARTS]);
  const chars = createCharacters();
  const glb = await readFile(new URL('./fixtures/placeholder-investigator.glb', import.meta.url));
  await chars.fromBuffer('inv:a', glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength));
  for (const [key, n] of [[EVENT_LIBRARY_4, 4], [EVENT_LIBRARY_5, 5], [EVENT_LIBRARY_6, 6]]) {
    const b = await bytes(`investigators/event-clips-${n}.glb`);
    assert.ok(b.byteLength <= 450 * 1024, key);
    await chars.fromBuffer(key, b);
  }
  const ch = chars.make('inv:a', { keepStatic: true }), long = (n) => { assert.ok(ch.has(n), n); return ch.actions[n].getClip().duration; };
  assert.deepEqual(Object.keys(SURVIVORS).sort(), Object.keys(SURVIVOR_SPEC).filter((id) => !EVENT_CARDS.find((c) => c.id === id)?.off).sort(), 'every survivor in the deck has a scene');
  for (const [id, s] of Object.entries(PLACES)) {
    assert.ok(ACTS[s.name] && SHOTS[id] && long(s.clips.hold) && LOOPS.has(s.clips.hold), id);
    for (const part of ['find', ...s.endings]) assert.ok(long(offerClip(id, part, false)) <= 6 && long(offerClip(id, part, true)) < long(offerClip(id, part, false)), `${id}: ${part}`);
    if (s.leave) assert.ok(long(s.leave));
    for (const area of ['indoor', 'outdoor']) assert.ok(sightFor(id, board({ area, sub: area === 'indoor' ? 'wood' : 'street', walkable: true }), 0), `${id} ${area}`);
    for (const x of PLACE_SIGHTS[id]) assert.ok(built.has(x.stand), x.id);
  }
  // A short version made of the full one keeps its moments in proportion.
  const of = ch.events ?? {}, a = of.Use_Injured, b = of.Use_Injured_Short;
  if (a && b) assert.ok(Math.abs(a.wrap / long('Use_Injured') - b.wrap / long('Use_Injured_Short')) < 1e-6);
  for (const [id, s] of Object.entries(SURVIVORS)) {
    assert.ok(ACTS[s.name] && (SHOTS[id]?.pair || id === 'barricaded-shopkeeper') && SURVIVOR_SPEC[id].looks.length > 1, id);
    for (const l of SURVIVOR_SPEC[id].looks) assert.ok((await stat(new URL(`investigators/${l}.glb`, MODELS))).size > 0, l);
    assert.equal(lookOf(id), SURVIVOR_SPEC[id].looks[0]);
    if (s.mate) for (const l of SURVIVOR_SPEC[id].looks) assert.ok((await stat(new URL(`investigators/${mateOf(id, l)}.glb`, MODELS))).size > 0, l);
    for (const d of [...(s.dress ?? []), ...(s.wears ? [s.wears] : [])]) assert.ok(built.has(d.part), d.part);
    for (const n of [s.clips.hold, s.theirs.hold, s.rest, ...(s.mate ? [s.mate.theirs.hold, s.mate.rest] : [])]) assert.ok(long(n) && LOOPS.has(n), n);
    for (const part of ['find', ...s.endings, 'leave']) for (const short of [false, true]) {
      const mine = part === 'leave' ? s.leave : offerClip(id, part, short);
      for (const who of [s, ...(s.mate ? [s.mate] : [])]) { const c = theirClip(id, part, short, who); assert.ok(LOOPS.has(c) || Math.abs(long(mine) - long(c)) < 0.06, `${id}: ${part}`); }
      assert.ok(long(mine) <= 6);
    }
    for (const use of [null, ...Object.keys(BUILDING_TYPES)]) assert.ok(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0), `${id} in ${use}`);
    for (const sub of ['street', 'grass']) assert.ok(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0), `${id} on ${sub}`);
    for (const x of SURVIVOR_SIGHTS[id]) assert.ok(x.car || [x.stand ?? x.thing, x.thing, x.also].every((p) => !p || built.has(p)), x.id);
    for (const a of [{ got: [], gave: [] }, { got: [{ label: 'Silvered Pocket Watch' }], gave: [{ label: 'Silvered Pocket Watch' }] }]) assert.ok(s.says(a).length < 90);
  }
});

test('the Lost Child and the Frightened Twins are out of the Event deck, their rules kept', async () => {
  const { EVENT_DECK, EVENT_BY_ID } = await import('../src/game/cards/events.js');
  for (const id of ['lost-child', 'frightened-twins']) assert.ok(EVENT_BY_ID[id]?.off && !EVENT_DECK.some((c) => c.id === id), id);
});
