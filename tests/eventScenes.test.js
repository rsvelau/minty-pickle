// The event scenes (docs/EVENT_SCENES.md): every sight has its props, its words and its place; the clips are there, in
// order, on every investigator; a Mindset's stance replaces the plain idle while it lasts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { SIGHTS, MINDSET_CLIPS, EVENT_PARTS, PARTS_OF, SHOTS, clipFor, sightFor, sightById, placesOf, firstTime, mindsetIdle } from '../src/play/eventSights.js';
import { CURSED, CURSED_PARTS, CURSED_SIGHTS, LEAVE, cursedClip, cursedPart } from '../src/play/cursedSights.js';
import { MINDSET_BY_ID } from '../src/game/cards/events.js';
import { BUILDING_TYPES } from '../src/core/buildings.js';
import { ART } from '../src/play/eventArt.js';
import { ACTS } from '../src/play/eventActs.js';
import { createCharacters, EVENT_LIBRARY } from '../src/render/characters.js';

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
      assert.ok(CURSED_PARTS.has(s.stand) && CURSED_PARTS.has(s.thing), `${id}/${s.id}`);
      if (s.card) assert.ok(EVENT_PARTS.has(s.card) && ART[s.art], `${id}/${s.id}`);
      assert.equal(sightById(id, s.id), s);
    }
    for (const use of [null, ...Object.keys(BUILDING_TYPES)]) assert.ok(sightFor(id, board({ area: 'indoor', sub: 'wood', use, walkable: true }), 0), `${id} in ${use}`);
    for (const sub of ['street', 'grass']) assert.ok(sightFor(id, board({ area: 'outdoor', sub, walkable: true }), 0), `${id}: ${sub}`);
    for (const part of ['find', 'leave', ...c.endings]) for (const short of [false, true]) assert.ok(clips.has(cursedClip(id, part, short)), `${id}: ${part}`);
    assert.ok(clips.has(c.clips.hold) && clips.has(LEAVE.full));
  }
  const id = 'enigmatic-hourglass', says = CURSED[id].says;
  assert.equal(cursedPart(id, { choice: 'skip' }), 'leave');
  assert.equal(cursedPart(id, { choice: 'use', heads: true }), 'heads');
  assert.equal(cursedPart(id, { choice: 'use', heads: false }), 'tails');
  assert.match(says({ heads: true, moved: true }), /turns back/);
  assert.match(says({ heads: true, late: true }), /cancelled/);
  assert.match(says({ heads: false, lost: 'event' }), /an? Event Obol/);
  assert.match(says({ heads: false, lost: null }), /no Obol/);
});
