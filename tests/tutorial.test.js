// The tutorial's profile flag (docs/TUTORIAL.md §1; game/tutorial.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, readProfile } from '../src/game/profile.js';
import { offersTutorial, setTutorial, readTutorial, TUTORIAL_READY } from '../src/game/tutorial.js';

const stored = (p) => JSON.parse(JSON.stringify(p));

test('a new profile is offered the tutorial; it survives a save', () => {
  const p = newProfile('New');
  assert.equal(p.tutorial, 'pending');
  assert.equal(readProfile(stored(p)).tutorial, 'pending');
  assert.equal(offersTutorial(p, true), true);
});

test('profiles from before the tutorial are never prompted (designer, 2026-12-18)', () => {
  const old = stored(newProfile('Old'));
  delete old.tutorial;
  const p = readProfile(old);
  assert.equal(p.tutorial, 'done');
  assert.equal(offersTutorial(p, true), false);
  assert.equal(readTutorial('nonsense'), 'done');
});

test('skipping or finishing stops the offer, and it is kept', () => {
  for (const s of ['skipped', 'done']) {
    const p = setTutorial(newProfile('P'), s);
    assert.equal(offersTutorial(p, true), false);
    assert.equal(readProfile(stored(p)).tutorial, s);
  }
  assert.throws(() => setTutorial(newProfile('P'), 'maybe'));
});

test('nothing is offered until the tutorial night is ready', () => {
  assert.equal(offersTutorial(newProfile('P')), TUTORIAL_READY);
});

// The tutorial's map (docs/TUTORIAL.md §2): the committed file, as the designer leaves it after the editor. If a marker
// moves, ROUTE in tools/tutorialMap.mjs moves with it (the script reads which marker is which beat from there).
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { checkTutorialMap, ROUTE } from '../tools/tutorialMap.mjs';
import { siteOf } from '../src/core/sites.js';

test('the tutorial map: playable, closed, every marker reachable, each scripted card fits its spot', () => {
  const map = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend-tutorial.json', import.meta.url), 'utf8'));
  const { grid } = gridFromMap(map);
  const chk = checkTutorialMap(grid);
  assert.ok(chk.ok, chk.lines.join('\n'));
  const markers = grid.cells.filter((c) => c.marker).length;
  assert.equal(markers, ROUTE.length, 'only the route\'s markers');
  const sub = grid.cells.findIndex((c) => c.marker === 'objective');
  assert.equal(siteOf(grid.cells[sub], grid, sub), 'substation');
});
