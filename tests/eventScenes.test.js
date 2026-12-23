// The event scenes (docs/EVENT_SCENES.md): every sight has its props, its words and its place; the clips are there, in
// order, on every investigator; a Mindset's stance replaces the plain idle while it lasts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { SIGHTS, MINDSET_CLIPS, EVENT_PARTS, sightFor, sightById, placesOf, firstTime, mindsetIdle } from '../src/play/eventSights.js';
import { MINDSET_BY_ID } from '../src/game/cards/events.js';
import { BUILDING_TYPES } from '../src/core/buildings.js';
import { createCharacters, EVENT_LIBRARY } from '../src/render/characters.js';

const MODELS = new URL('../public/models/', import.meta.url);
const bytes = async (file) => { const b = await readFile(new URL(file, MODELS)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('every sight names built props, words for them, and places that exist', () => {
  const places = new Set(['indoor', 'outdoor', 'street', 'ground', ...Object.keys(BUILDING_TYPES)]);
  for (const [id, list] of Object.entries(SIGHTS)) {
    assert.ok(MINDSET_BY_ID[id], id);
    assert.ok(MINDSET_CLIPS[id], `${id} has clips`);
    assert.equal(new Set(list.map((s) => s.id)).size, list.length, `${id}: ids`);
    for (const s of list) {
      for (const k of ['stand', 'box', 'loose']) assert.ok(EVENT_PARTS.has(s[k]), `${id}/${s.id}: ${k} ${s[k]}`);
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

test('the clips bind to an investigator, timed in order; the stance holds while the Mindset does', async () => {
  const chars = createCharacters();
  const glb = await readFile(new URL('./fixtures/placeholder-investigator.glb', import.meta.url));
  await chars.fromBuffer('inv:a', glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength));
  await chars.fromBuffer(EVENT_LIBRARY, await bytes('investigators/event-clips.glb'));
  const ch = chars.make('inv:a', { keepStatic: true });
  for (const [id, c] of Object.entries(MINDSET_CLIPS)) {
    for (const [k, most] of [['full', 6], ['short', 2.5]]) {
      assert.ok(ch.has(c[k]), c[k]);
      const len = ch.actions[c[k]].getClip().duration, ev = ch.events[c[k]];
      assert.ok(len <= most, `${c[k]}: ${len} s`);
      const times = ['take', 'toss', 'grab', 'hit'].map((n) => ev[n]).filter((t) => t !== undefined);
      assert.ok(times.length >= 1 && times.every((t, i) => t > (times[i - 1] ?? 0) && t < len), `${c[k]}: ${times}`);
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
