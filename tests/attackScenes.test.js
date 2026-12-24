// The Attack Obols' scenes (docs/ATTACK_SCENES.md): several ways for each type everywhere, the right clips in order, and
// nothing in the choice that would give the monster away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ATTACK_SIGHTS, FORCE, attackClips, attackLine, attackSight, attackSightFor, attackSightsAt, falls, lands } from '../src/play/attackSights.js';
import { EVENT_PARTS, SHOTS } from '../src/play/eventSights.js';
import { TOWN_PARTS } from '../src/play/townSights.js';
import { STAND_PARTS } from '../src/play/survivorSights.js';
import { ACTS } from '../src/play/eventActs.js';
import { BUILDING_TYPES } from '../src/core/buildings.js';
import { ATTACK_TYPES } from '../src/game/cards/evidence.js';
import { TIERS } from '../src/game/attackTiers.js';
import { createCharacters, EVENT_LIBRARY_8 } from '../src/render/characters.js';

const board = (cell) => ({ cols: 1, rows: 1, cells: [cell], _bids: new Int32Array([cell.area === 'indoor' ? 0 : -1]),
  _rooms: new Int32Array([cell.area === 'indoor' ? 0 : -1]), coords: () => ({ x: 0, y: 0 }), index: () => 0, inBounds: (x, y) => x === 0 && y === 0,
  edges: new Map(), edgeAt: () => null, allEdges: () => [] });
const PLACES = [...[null, ...Object.keys(BUILDING_TYPES)].map((use) => board({ area: 'indoor', sub: 'wood', use, walkable: true })),
  ...['street', 'grass', 'cemetery', 'path'].map((sub) => board({ area: 'outdoor', sub, walkable: true }))];
const file = (f) => readFile(new URL(f, import.meta.url));
const cut = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

test('every type has at least two ways everywhere, and never the same one twice running', () => {
  for (const type of Object.keys(ATTACK_TYPES)) for (const g of PLACES) {
    const hows = new Set(attackSightsAt(type, g, 0).map((s) => s.how));
    assert.ok(hows.size >= 2, `${type} in ${g.cells[0].use ?? g.cells[0].sub}: ${[...hows]}`);
    let last = null;
    for (let seed = 0; seed < 20; seed++) { const s = attackSightFor(type, g, 0, seed, last); assert.notEqual(s.how, last); last = s.how; }
  }
});

test('every sight has real places, a built prop, an act and a shot', () => {
  assert.equal(new Set(ATTACK_SIGHTS.map((s) => s.id)).size, ATTACK_SIGHTS.length);
  const places = new Set(['indoor', 'street', 'ground', ...Object.keys(BUILDING_TYPES)]);
  for (const s of ATTACK_SIGHTS) {
    for (const p of s.at) assert.ok(places.has(p), `${s.id}: ${p}`);
    assert.ok(!s.thing || [EVENT_PARTS, TOWN_PARTS, STAND_PARTS].some((set) => set.has(s.thing)), `${s.id}: ${s.thing}`);
    assert.ok(ACTS[s.act] && SHOTS[s.shot]?.turns.length, s.id);
    assert.equal(attackSight(s.id), s);
  }
});

test('the clips follow what came of it, on every investigator, within a few seconds', async () => {
  const chars = createCharacters(), lib = await file('../public/models/investigators/event-clips-8.glb');
  assert.ok(lib.byteLength <= 450 * 1024);
  await chars.fromBuffer('inv:a', cut(await file('./fixtures/placeholder-investigator.glb')));
  await chars.fromBuffer(EVENT_LIBRARY_8, cut(lib));
  const ch = chars.make('inv:a', { keepStatic: true });
  for (const sight of ATTACK_SIGHTS) for (const tier of TIERS) for (const outcome of ['none', 'blocked', 'healed', 'injured', 'dying', 'killed', 'dead']) for (const short of [false, true]) {
    const rises = tier === 'savage' || tier === 'devastating', list = attackClips(sight, { type: sight.type, tier, outcome, rises }, short);
    assert.equal(list.filter((n) => ch.events[n].hurt !== undefined).length, 1, 'it lands once');
    assert.equal(list.some((n) => ch.events[n].rise !== undefined), rises && !falls(outcome), `${list}`);
    if (tier !== 'sluggish') assert.equal(list.some((n) => n.startsWith('Blow_')), lands(outcome));
    const secs = list.reduce((a, n) => a + ch.actions[n].getClip().duration, 0), main = secs - (rises && !falls(outcome) ? ch.actions[list.at(-1)].getClip().duration : 0);
    assert.ok(main <= (short ? 2.8 : 4.4), `${list}: ${main}`);
    for (const n of list) { assert.ok(ch.has(n), n); for (const at of Object.values(ch.events[n])) assert.ok(+at <= ch.actions[n].getClip().duration + 0.01, n); }
  }
  assert.ok(!attackClips(ATTACK_SIGHTS[0], { type: 'P', tier: 'savage', outcome: 'injured' }, false).some((n) => n.startsWith('Rise')), 'nothing comes up unless something did');
});

test('a harder Attack looks harder, and the line names its tier', () => {
  assert.deepEqual(TIERS.map((t) => FORCE[t]), TIERS.map((t) => FORCE[t]).sort((a, b) => a - b));
  assert.equal(attackLine('savage', 'Hurt: Sprained'), 'Savage Attack. Hurt: Sprained');
});
