// The roster (phase 3): the starters to begin with, at most 30, retiring, the Graveyard, kept on the device;
// games carry their own characters (save format 7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { createStorage, memoryBackend } from '../src/core/storage.js';
import { newRoster, readRoster, addToRoster, retire, bury, registerRoster, rosterFull, ROSTER_MAX } from '../src/game/roster.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { characterOf } from '../src/game/stats.js';

test('a new roster is the four starters', () => {
  const r = newRoster();
  assert.deepEqual(r.characters.map((c) => c.id), ['mikey', 'dylan', 'monica', 'susan']);
  assert.ok(r.characters.every((c) => c.starter));
  assert.deepEqual(r.graveyard, []);
});

test('at most 30: then someone has to go (starters too)', () => {
  const r = newRoster();
  for (let k = 0; r.characters.length < ROSTER_MAX; k++) assert.ok(addToRoster(r, generateSurvivor(k + 1, 1)).ok);
  assert.ok(rosterFull(r));
  const extra = generateSurvivor(999, 2);
  assert.match(addToRoster(r, extra).error, /full/);
  assert.equal(retire(r, 'mikey').name, 'Mikey');
  assert.ok(addToRoster(r, extra).ok);
  assert.match(addToRoster(r, extra).error, /already/);
  assert.equal(r.characters.length, ROSTER_MAX);
});

test('the Graveyard: fallen and not revived, for good', () => {
  const r = newRoster();
  const dead = bury(r, 'dylan', { monster: 'Werewolf', at: '2026-12-01T00:00:00.000Z' });
  assert.equal(dead.fallen.monster, 'Werewolf');
  assert.equal(r.characters.length, 3);
  assert.deepEqual(r.graveyard.map((c) => c.id), ['dylan']);
  assert.equal(bury(r, 'dylan'), null, 'only once');
});

test('kept on the device: stored, read back, malformed entries dropped', () => {
  const storage = createStorage(memoryBackend());
  assert.equal(storage.roster.get(), null);
  const r = newRoster();
  const s = generateSurvivor(7, 1);
  addToRoster(r, s);
  storage.roster.set(r);
  const back = readRoster(storage.roster.get());
  assert.deepEqual(back.characters.map((c) => c.id), r.characters.map((c) => c.id));
  assert.equal(back.characters.at(-1).name, s.name);
  assert.deepEqual(readRoster({ characters: [{ id: 'x' }, null, r.characters[0]] }).characters.map((c) => c.id), ['mikey']);
  assert.deepEqual(readRoster(null).characters.length, 4, 'nothing stored: a new roster');
});

test('a game carries its characters: it still plays after one leaves the roster', () => {
  const r = newRoster();
  const s = generateSurvivor(11, 2);
  addToRoster(r, s);
  registerRoster(r);
  assert.equal(CHARACTER_BY_ID[s.id].name, s.name);
  const g = new GridState(10, 3);
  for (let x = 0; x < 10; x++) g.apply(g.index(x, 1), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(9, 1), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const { state } = newGame(createBoard(g), { seed: 1, config: { players: 1, monster: 'none' }, characters: [s.id] });
  assert.equal(state.characters[s.id].name, s.name);
  retire(r, s.id);
  delete CHARACTER_BY_ID[s.id];
  assert.equal(characterOf(state, state.players[0])?.name, s.name, 'from the game’s own copy');
});
