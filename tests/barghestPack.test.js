// The Pack of Barghests (★★★★) and the Alpha Pack (★★★★★) (designer, 2026-12-06), and melee damage breaking blocked doors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, targetsFor, hurtDoor, meleeDamage } from '../src/game/equipmentPlay.js';
import { parseAbility } from '../src/game/monsterTurn.js';
import { flushChoices, flushOut, FLUSH_DOOR_HP } from '../src/game/barghestPack.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { OBJECTIVES } from '../src/game/objectives/scripts.js';
import { applyTrackEffect } from '../src/game/equipmentPlay.js';

const PACK = MONSTER_BY_ID['barghest-pack'];
const ALPHA = MONSTER_BY_ID['alpha-pack'];

// A street 20×8 with two houses: A (x 2-4, y 1-3, doors below at x 3 and right at y 2) and B (x 10-12, y 1-3, a
// door below at x 11).
function setup() {
  const g = new GridState(20, 8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  const house = (x0, doors) => {
    for (let y = 1; y < 4; y++) for (let x = x0; x < x0 + 3; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'house' }, { silent: true });
    for (let x = x0; x < x0 + 3; x++) { g.setEdge('h', x, 1, 'wall', { silent: true }); g.setEdge('h', x, 4, doors.includes(`h${x}`) ? 'door' : 'wall', { silent: true }); }
    for (let y = 1; y < 4; y++) { g.setEdge('v', x0, y, 'wall', { silent: true }); g.setEdge('v', x0 + 3, y, doors.includes(`v${y}`) ? 'door' : 'wall', { silent: true }); }
  };
  house(2, ['h3', 'v2']);
  house(10, ['h11']);
  g.apply(g.index(19, 7), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, config: { players: 3, monster: 'none' } });
  const alpha = { id: 'm1', kind: 'alpha-pack', pos: g.index(3, 6), prev: -1, revealed: true };
  armMonster(alpha);
  state.monsters.push(alpha);
  const ctx = { state, log: () => {}, randInt: () => 0, random: () => 0.5 };
  return { g, board, state, alpha, ctx };
}

test('the cards: three Barghests (★★★★); the Alpha and two (★★★★★); every ability parses; the family\'s evidence', () => {
  // The barghest family (2026-12-10): the Barghest's evidence exactly, its Underground lair included.
  assert.deepEqual([PACK.stars, PACK.pack, PACK.evidence.lair, PACK.family], [4, { kind: 'barghest', count: 2 }, 'UD', 'barghest']);
  assert.deepEqual([ALPHA.stars, ALPHA.pack, ALPHA.evidence.lair, ALPHA.family], [5, { kind: 'barghest', count: 2 }, 'UD', 'barghest']);
  for (const c of [PACK, ALPHA]) {
    assert.deepEqual(c.evidence.observations, ['PA', 'EY', 'CK']);
    assert.equal(c.evidence.attack, 'M');
    for (const a of c.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.name);
    assert.equal(OBJECTIVES[c.id], OBJECTIVES.barghest);
  }
  assert.deepEqual(parseAbility(ALPHA.abilities.find((a) => a.name === 'Flush Out').text).ops, [{ op: 'flush', n: 8 }]);
  assert.deepEqual(ALPHA.abilities.map((a) => a.roll), ['Persistent', '1-2', '3-5', '6']);
});

test('the pack spawns with its card: two more Barghests on the roads beside the first', async () => {
  const { readFileSync } = await import('node:fs');
  const { gridFromMap } = await import('../src/core/mapFormat.js');
  const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
  const board = createBoard(gridFromMap(MAP).grid);
  for (const id of ['barghest-pack', 'alpha-pack']) {
    const { state } = newGame(board, { seed: 3, config: { players: 4, monster: id } });
    state.mystery && (state.mystery.revealed = true);
    // (Before midnight the monster isn't on the board: spawn it the way midnight does.)
    const { spawnMonsters } = await import('../src/game/monsters.js');
    if (!state.monsters.length) spawnMonsters(state, board, [], Math.random, () => {});
    const kinds = state.monsters.map((m) => m.kind).sort();
    assert.deepEqual(kinds, [id, 'barghest', 'barghest'].sort(), id);
  }
});

test('Flush Out: only a building with a wall within Mid range; everyone inside put out at the door furthest from it', () => {
  const s = setup();
  const [p0, p1, p2] = s.state.players;
  p0.pos = s.g.index(3, 2); p1.pos = s.g.index(4, 3);     // two in house A
  p2.pos = s.g.index(11, 2);                               // one in house B, far away
  let choices = flushChoices(s.state, s.board, s.alpha);
  assert.deepEqual(choices.map((c) => c.who.length), [2], 'house B is out of reach');
  const who = flushOut(s.state, s.board, s.alpha, ALPHA, s.ctx, []);
  assert.deepEqual(who, [p0, p1]);
  // The Alpha is below A's bottom door (3,4): the right-hand door (5,2) is further, so they come out there.
  assert.equal(p0.pos, s.g.index(5, 2));
  assert.equal(p1.pos, s.g.index(5, 2));
  for (const k of ['h3,4', 'v5,2']) {
    assert.equal(s.state.doors[k], 'blocked', k);
    assert.equal(s.state.doorHp[k], FLUSH_DOOR_HP);
  }
  assert.equal(p2.pos, s.g.index(11, 2), 'house B untouched');
  // Now no building in reach has anyone inside (A is empty; B is far).
  choices = flushChoices(s.state, s.board, s.alpha);
  assert.equal(choices.length, 0);
});

test('Flush Out weighs its targets: a crowd over a lone one; a cleansed one near the way out over a crowd', () => {
  const s = setup();
  const [p0, p1, p2] = s.state.players;
  s.alpha.pos = s.g.index(7, 4);                            // between the houses, both within Mid range
  for (const c of flushChoices(s.state, s.board, s.alpha)) assert.fail('no one inside yet');
  p0.pos = s.g.index(3, 2); p1.pos = s.g.index(2, 2);     // two in A
  p2.pos = s.g.index(11, 2);                               // one in B
  s.alpha.pos = s.g.index(7, 2);
  const crowd = flushChoices(s.state, s.board, s.alpha);
  assert.equal(crowd.length, 2);
  assert.equal(crowd[0].who.length, 2, 'the crowd first');
  p2.status = { ...(p2.status ?? {}), cleanse: true };      // the cleansed one, nearer the Start space (19,7)
  assert.deepEqual(flushChoices(s.state, s.board, s.alpha)[0].who, [p2]);
});

test('the Alpha\'s track: Death Gaze off ⌛, Flush Out off ⌛, then Flush Out for good', () => {
  const s = setup();
  for (const [i, want] of [[0, ['Death Gaze', 1]], [1, ['Flush Out', 1]], [2, ['Flush Out', 'perm']]]) {
    applyTrackEffect(s.alpha, ALPHA, ALPHA.weaknessTrack[i].text, s.state);
    assert.ok(s.alpha.disabled?.[want[0]], ALPHA.weaknessTrack[i].text);
  }
  assert.equal(s.alpha.disabled['Flush Out'], 'perm');
});

test('melee skill damage breaks a blocked door (no toughness, every point counts); ranged damage can\'t', () => {
  const s = setup();
  const [p0] = s.state.players;
  s.state.doors = { 'h3,4': 'blocked' };
  s.state.doorHp = { 'h3,4': FLUSH_DOOR_HP };
  p0.pos = s.g.index(3, 4);                                 // just outside A's bottom door
  const knife = EQUIPMENT_BY_ID['kitchen-knife'].abilities[0];
  assert.ok(meleeDamage(s.state, knife));
  const opts = targetsFor(s.state, s.board, p0, knife);
  assert.ok(opts.some((o) => o.blockedDoor === 'h3,4'), JSON.stringify(opts));
  hurtDoor(s.state, 'h3,4', 20, []);
  assert.equal(s.state.doors['h3,4'], 'blocked');
  assert.equal(s.state.doorHp['h3,4'], 5);
  const ev = [];
  hurtDoor(s.state, 'h3,4', 5, ev);
  assert.equal(s.state.doors['h3,4'], 'breached');
  assert.ok(ev.some((e) => e.type === 'doors'));
  const ranged = Object.values(EQUIPMENT_BY_ID).flatMap((c) => c.abilities ?? []).find((a) => a.fx?.dmg !== undefined && !meleeDamage(s.state, a));
  assert.ok(ranged, 'some damage is out of melee');
});

test('Flush Out closes in on the building it wants when none is in reach, and stops once one is', async () => {
  const { flushApproach } = await import('../src/game/barghestPack.js');
  const s = setup();
  s.state.players[0].pos = s.g.index(3, 2);                // in house A
  s.alpha.pos = s.g.index(14, 6);                           // far off
  const field = (from) => { const { x, y } = s.g.coords(from); return s.g.moveField(x, y, { keys: false }); };
  const steps = flushApproach(s.state, s.board, s.alpha, 20, field, () => true);
  assert.ok(steps.length > 3);
  assert.ok(flushChoices(s.state, s.board, { ...s.alpha, pos: steps.at(-1) }).length, 'in reach at the end');
  assert.ok(!flushChoices(s.state, s.board, { ...s.alpha, pos: steps.at(-2) }).length, 'not a step further than needed');
  assert.deepEqual(flushApproach(s.state, s.board, { ...s.alpha, pos: steps.at(-1) }, 20, field, () => true), [], 'in reach: stays');
  assert.equal(flushApproach(s.state, s.board, s.alpha, 3, field, () => true).length, 3, 'no further than it may');
});
