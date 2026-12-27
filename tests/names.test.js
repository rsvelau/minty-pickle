// Short names for tight places (play/names.js): the first name, no rank; never two alike when they differ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callName } from '../src/play/names.js';

const team = (...names) => {
  const s = { characters: {}, players: [] };
  names.forEach(([name, short], k) => { s.characters[`c${k}`] = { name, short }; s.players.push({ seat: k, character: `c${k}`, name }); });
  return s;
};

test('a first name, without the rank', () => {
  const s = team(['Military Police Specialist Elliot Novak', 'Elliot Novak'], ['Rachel Hawkins-Brooks', 'Rachel Hawkins-Brooks'], ['Mikey']);
  assert.deepEqual(s.players.map((p) => callName(s, p)), ['Elliot', 'Rachel', 'Mikey']);
  assert.equal(callName(s, undefined), '');
});

test('two with the same first name keep their last names', () => {
  const s = team(['Officer Nadia Gutierrez', 'Nadia Gutierrez'], ['Nadia Vance', 'Nadia Vance'], ['Mikey']);
  assert.deepEqual(s.players.map((p) => callName(s, p)), ['Nadia Gutierrez', 'Nadia Vance', 'Mikey']);
});
