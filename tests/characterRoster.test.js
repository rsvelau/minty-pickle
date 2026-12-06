import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { CHARACTERS, STATS, GRADES, gradeValue, overallGrade } from '../src/game/cards/characters.js';

const manifest = JSON.parse(readFileSync(new URL('../public/models/manifest.json', import.meta.url), 'utf8'));

test('every character has a known grade in every stat, and a unique id', () => {
  assert.deepEqual(STATS.map((s) => s.label), ['Fighting', 'Marksmanship', 'Arcane', 'Alchemy', 'Engineering', 'Sleuthing', 'Speed', 'Faith']);
  assert.deepEqual(GRADES, ['E', 'D', 'C', 'B', 'A', 'S', 'SS']);
  assert.equal(new Set(CHARACTERS.map((c) => c.id)).size, CHARACTERS.length);
  for (const c of CHARACTERS) {
    for (const s of STATS) assert.ok(GRADES.includes(c.stats[s.id]), `${c.name} ${s.label}`);
    assert.equal(Object.keys(c.stats).length, STATS.length, `${c.name} has an unknown stat`);
    if (c.model) assert.ok(manifest.investigators[c.model], `${c.name}'s model ${c.model} isn't in the manifest`);
  }
});

test('the first four: top stat C, average D', () => {
  for (const id of ['mikey', 'dylan', 'monica', 'susan']) {
    const c = CHARACTERS.find((x) => x.id === id);
    const v = STATS.map((s) => gradeValue(c.stats[s.id]));
    assert.equal(Math.max(...v), gradeValue('C'), c.name);
    assert.equal(overallGrade(c), 'D', c.name);
  }
});
