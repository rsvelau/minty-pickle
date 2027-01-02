// The evidence realignment (designer, 2026-12-17; cards/evidence.js, docs/EVIDENCE_ART.md): the rules the set keeps.
import { test } from 'node:test';
import { APART, roomView } from '../src/render/clues/repeatingDoor.js';
import assert from 'node:assert/strict';
import { MONSTER_CARDS, MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { OBSERVATIONS, SPARE_OBSERVATIONS, LAIRS, RETIRED_OBSERVATIONS } from '../src/game/cards/evidence.js';
import { realignEvidence } from '../src/game/rules.js';

// One evidence set per family (siblings share theirs); a cousin is a set of its own.
const SETS = Object.values(Object.fromEntries(MONSTER_CARDS.map((c) => [c.family ?? c.id, c])));
const key = (c) => [c.evidence.attack, [...c.evidence.observations].sort().join(), c.evidence.lair].join('|');

test('every Observation is a card with a name, its one wrong detail and a board asset', () => {
  assert.equal(Object.keys(OBSERVATIONS).length, 29);
  for (const [code, o] of Object.entries(OBSERVATIONS)) {
    assert.ok(o.label && o.text && o.visual, code);
    assert.ok(!RETIRED_OBSERVATIONS.includes(code), code);
  }
  assert.equal(new Set(Object.values(OBSERVATIONS).map((o) => o.visual)).size, 29, 'one asset each');
  for (const c of MONSTER_CARDS) {
    for (const o of c.evidence.observations) assert.ok(OBSERVATIONS[o], `${c.name}: ${o}`);
    assert.ok(LAIRS[c.evidence.lair], c.name);
    assert.equal(new Set(c.evidence.observations).size, 3, c.name);
  }
});

test('a spare Observation is made and named, and no monster leaves it, so it is never dealt', () => {
  for (const [code, o] of Object.entries(SPARE_OBSERVATIONS)) {
    assert.ok(o.label && o.text && o.visual && !OBSERVATIONS[code] && !RETIRED_OBSERVATIONS.includes(code), code);
    assert.ok(MONSTER_CARDS.every((c) => !c.evidence.observations.includes(code)), code);
  }
});

test('every Observation and Lair is used by at least 3 evidence sets, and none by more than 7', () => {
  const uses = {};
  for (const c of SETS) for (const o of [...c.evidence.observations, `lair:${c.evidence.lair}`]) uses[o] = (uses[o] ?? 0) + 1;
  for (const code of Object.keys(OBSERVATIONS)) assert.ok(uses[code] >= 3 && uses[code] <= 7, `${OBSERVATIONS[code].label}: ${uses[code]}`);
  for (const code of Object.keys(LAIRS)) assert.ok(uses[`lair:${code}`] >= 3, `${LAIRS[code].label}: ${uses[`lair:${code}`]}`);
});

test('no two evidence sets match; outside a cousin pair none share 4 of their 5 pieces', () => {
  assert.equal(new Set(SETS.map(key)).size, SETS.length);
  // (A cousin of one is a cousin of its whole family: the Gloam, of the Shade's.)
  const kinOf = (a) => MONSTER_CARDS.find((c) => c.id === a.cousinOf);
  const of = (a, b) => !!kinOf(a) && (kinOf(a) === b || (!!b.family && kinOf(a).family === b.family));
  const cousins = (a, b) => of(a, b) || of(b, a);
  for (let i = 0; i < SETS.length; i++) {
    for (let j = i + 1; j < SETS.length; j++) {
      const a = SETS[i].evidence, b = SETS[j].evidence;
      const same = (a.attack === b.attack) + (a.lair === b.lair) + a.observations.filter((o) => b.observations.includes(o)).length;
      if (cousins(SETS[i], SETS[j])) assert.equal(same, 4, `${SETS[i].name} / ${SETS[j].name}`);
      else assert.ok(same <= 3, `${SETS[i].name} / ${SETS[j].name}: ${same} of 5`);
    }
  }
});

test('a hunt saved under the old evidence takes the new cards in the same places, found ones included', () => {
  const state = { mystery: {
    monster: 'wendigo',
    deck: [{ kind: 'observation', code: 'IS' }, { kind: 'lair', code: 'HC' }, { kind: 'observation', code: 'CM' }, { kind: 'observation', code: 'SD' }],
    found: [{ kind: 'observation', code: 'CM', cell: 4 }, { kind: 'lair', code: 'HC', cell: 9 }],
  } };
  realignEvidence(state);
  const ev = MONSTER_BY_ID.wendigo.evidence;
  assert.deepEqual(state.mystery.deck.map((c) => c.code), [ev.observations[0], ev.lair, ev.observations[1], ev.observations[2]]);
  assert.deepEqual(state.mystery.found.map((f) => f.code), [ev.observations[1], ev.lair]);
  assert.equal(state.mystery.found[0].cell, 4);
  // A hunt already on the new cards is left alone.
  const before = JSON.stringify(state);
  realignEvidence(state);
  assert.equal(JSON.stringify(state), before);
});

test('the Ushi-Oni swap (designer, 2026-12-29): a hunt under way changes only the Hoofprints, to Bones', () => {
  assert.deepEqual(MONSTER_BY_ID['ushi-oni'].evidence.observations, ['WT', 'BN', 'CP']);
  const state = { mystery: {
    monster: 'ushi-oni',
    deck: [{ kind: 'observation', code: 'CP' }, { kind: 'observation', code: 'HF' }, { kind: 'lair', code: 'HC' }, { kind: 'observation', code: 'WT' }],
    found: [{ kind: 'observation', code: 'HF', cell: 3 }, { kind: 'observation', code: 'CP', cell: 7 }],
  } };
  realignEvidence(state);
  assert.deepEqual(state.mystery.deck.map((c) => c.code), ['CP', 'BN', 'HC', 'WT']);
  assert.deepEqual(state.mystery.found.map((f) => f.code), ['BN', 'CP']);
});

test('every Observation has its board placeholder: a ground stain and a prop (render/clues.js, 2026-12-17)', async () => {
  const { CLUES } = await import('../src/render/clues.js');
  const lairs = Object.values(LAIRS).map((l) => l.visual).filter((v) => CLUES[v]);      // (those redesigned so far)
  const visuals = [...Object.values({ ...OBSERVATIONS, ...SPARE_OBSERVATIONS }).map((o) => o.visual), ...lairs].sort();
  assert.deepEqual(Object.keys(CLUES).sort(), visuals);
  for (const v of visuals) {
    assert.equal(typeof CLUES[v].paint, 'function', `${v} paints its stain`);
    assert.equal(typeof CLUES[v].prop, 'function', `${v} builds its prop`);
  }
});

test('a redesigned clue keeps the budget: 2,000 triangles, a 512 px texture, few draw calls (docs/EVIDENCE_ART.md)', async () => {
  const { createClueKit, buildClue } = await import('../src/render/clues.js');
  for (const visual of ['changedHands', 'tornWards', 'pawprints', 'lockedClaws', 'glassOut', 'eyeshine', 'stoppedClocks', 'dragMarks', 'lickedBowl', 'hollowShape', 'turnedMirrors', 'graveSoil', 'overnightRoots', 'childShoe', 'woundlessBlood', 'skyTorn', 'pickedBones', 'coldBurn', 'scorchedRoom', 'heapedEngine', 'missingPosters', 'crackedPavement', 'hoofprints', 'wetHair', 'sealedFlies', 'knottedSheets', 'ownerlessShadow', 'frostHands', 'emptyBarricade', 'repeatingDoor']) {
    const kit = createClueKit(() => {}, { lazy: true });
    const { group, tick } = buildClue(kit, visual, { sub: 'street', edge: ['eyeshine', 'frostHands'].includes(visual) ? 'window' : visual === 'scorchedRoom' ? 'wall' : 'door', corner: 1, side: 'wall' });
    let tris = 0, draws = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      draws++;
      tris += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
      assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), `${visual}: a broken vertex`);
      if (o.material.map) assert.ok(o.material.map.image.width <= 512 && o.material.map.image.height <= 512, `${visual}: its texture`);
    });
    assert.ok(tris <= 2000, `${visual}: ${tris} triangles`);
    assert.ok(draws <= 6, `${visual}: ${draws} draw calls`);
    for (let t = 0; t < 10; t += 0.5) tick(t);
  }
});

test('Eyes in the Dark need a window: where there is none, only the card says it', async () => {
  const { buildClue, createClueKit } = await import('../src/render/clues.js');
  assert.equal(OBSERVATIONS.EY.place, 'window');
  for (const edge of ['window', null, 'door']) {
    const { group, tick, ctx } = buildClue(createClueKit(), 'eyeshine', { sub: 'street', edge });
    let meshes = 0;
    group.traverse((o) => { if (o.isMesh) meshes++; });
    assert.equal(meshes, edge === 'window' ? 1 : 0);
    assert.equal(!!ctx.show, edge === 'window');
    assert.equal(!!tick, edge === 'window');
  }
});

test('A Doorway That Repeats: each room is seen through its own doorway, from as far back as the rooms are apart', () => {
  const at = { x: 0.4, y: 1.6, z: 3 }, win = { x: 0, y: 1, w: 1.2, h: 2, z: -0.13 };
  // A spot in the first room beyond is where the same spot of this room is, a room farther on: both are seen on one line.
  for (const n of [1, 2, 3]) {
    const v = roomView(n, at, win);
    assert.equal(v.z - at.z, n * APART);
    assert.ok(Math.abs(v.near - (v.z - (win.z + APART))) < 1e-9, 'it sees no nearer than the doorway it looks through');
    assert.ok(Math.abs(v.left + v.x - (win.x - win.w / 2)) < 1e-9 && Math.abs(v.top + v.y - (win.y + win.h / 2)) < 1e-9);
  }
});
