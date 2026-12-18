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
