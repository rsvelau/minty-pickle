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
// moves, ROUTE in src/game/tutorialNight.js moves with it (the script reads which marker is which beat from there).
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

// The scripted night (docs/TUTORIAL.md §3-4; game/tutorialNight.js, played by game/tutorialCoach.js).
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { publicState } from '../src/game/mystery.js';
import { verifyReplay } from '../src/game/replay.js';
import { tutorialSetup, cellAt, AMBUSH } from '../src/game/tutorialNight.js';
import { tutorialNext, tutorialActions } from '../src/game/tutorialCoach.js';

const tutorialBoard = () => {
  const map = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend-tutorial.json', import.meta.url), 'utf8'));
  return createBoard(gridFromMap(map).grid);
};
// Play the night with the coach; `mess(action)` may change or drop (null) what the coach suggests.
function playNight(mess = (a) => a, config = {}) {
  const board = tutorialBoard();
  const setup = tutorialSetup(board.grid);
  const { state } = newGame(board, { ...setup, config: { ...setup.config, ...config } });
  const events = [];
  for (let n = 0; n < 800; n++) {
    const next = tutorialNext(state, board);
    if (!next) break;
    for (const a of tutorialActions(next)) {
      const b = mess(a, state);
      if (!b) continue;
      const r = applyAction(state, board, b);
      assert.ok(r.ok, `${b.type}: ${r.error} (${state.phase})`);
      events.push(...r.events);
    }
  }
  return { board, state, events };
}

test('the tutorial night starts dark, alone, against the Malformed Werewolf, with its two Scouting cards', () => {
  const board = tutorialBoard();
  const { state } = newGame(board, tutorialSetup(board.grid));
  assert.equal(state.players.length, 1);
  assert.equal(state.players[0].character, 'mikey');
  assert.equal(state.players[0].name, 'Mikey');
  assert.equal(state.mystery.monster, 'malformed-werewolf');
  assert.equal(state.global?.id, 'power-outage');
  assert.deepEqual(state.scouting.offer, ['baseball-bat', 'medical-kit']);
  assert.ok(state.mystery.pool.length > 1, 'the Field Guide has suspects to narrow');
  assert.equal(publicState(state).script, undefined, 'the dice to come are never shown');
});

test('the coached night: every marker, the breaker, the name, midnight, the kill, then the second wolf', () => {
  const { state, events } = playNight();
  const kinds = new Set(events.map((e) => e.type));
  for (const k of ['powerOn', 'evidence', 'identified', 'monsterDefeated', 'monsterSpawn', 'tutorialEnd']) assert.ok(kinds.has(k), `no ${k}`);
  assert.ok(!kinds.has('won'), 'the night is never won');
  assert.deepEqual(state.tutorial.end.reason, 'ambush');
  const pl = state.players[0];
  assert.equal(pl.dead, false);
  assert.equal(pl.injuries.P, 3, "Death's Door");
  assert.equal(state.phase, 'over');
  assert.ok(state.mystery.guess?.correct, 'named it: Initiative');
  // Every route marker was used, and the evidence came where it was planned.
  const found = Object.fromEntries(state.mystery.found.filter((f) => f.kind !== 'attack').map((f) => [f.cell, f.code]));
  const { board } = playNight();
  for (const [at, code] of [['B11', 'PA'], ['G9', 'CM'], ['K15', 'GL'], ['G13', 'TS']]) assert.equal(found[cellAt(board.grid, at)], code, at);
  // Only scripted Obols came out: one Attack (Sluggish), one Event.
  assert.equal(state.mystery.tiersSeen.join(), 'sluggish');
  // The ambusher came out of the Bar's window.
  const spawn = events.find((e) => e.type === 'monsterSpawn' && e.ambush);
  assert.equal(spawn.cell, cellAt(board.grid, AMBUSH.from));
  // About 15 minutes: the whole night in under 20 turns.
  assert.ok(state.turn <= 20, `${state.turn} turns`);
});

test('the scripted night replays exactly', () => {
  const { board, state } = playNight();
  const v = verifyReplay(board, state);
  assert.ok(v.ok, v.error);
});

test("a careless Mikey (no Defense in the fight) reaches Death's Door early: the night ends, he never dies", () => {
  const { state, events } = playNight((a, s) => (a.type === 'slot' && a.to === 'defense' && s.round > 8 ? null : a));
  assert.equal(state.tutorial.end.reason, 'early');
  assert.equal(state.players[0].dead, false);
  assert.ok(Object.values(state.players[0].injuries).some((v) => v >= 3));
  assert.ok(events.some((e) => e.type === 'tutorialEnd' && e.reason === 'early'));
  assert.ok(!events.some((e) => e.type === 'won'));
});

// Tap to go (designer, 2026-12-25): the default movement is the one taught, and the pillar of light says where.
test('the night is taught with Tap to go: each walk ends on its pillar of light, or stops on the way for something', () => {
  const board = tutorialBoard();
  const { state } = newGame(board, tutorialSetup(board.grid));
  assert.equal(state.config.movement, 'tap');
  let walks = 0;
  for (let n = 0; n < 800; n++) {
    const a = tutorialNext(state, board);
    if (!a) break;
    assert.ok(!['move', 'choose'].includes(a.type), `${a.type}: the old controls`);
    const from = state.players[0].pos;
    for (const x of tutorialActions(a)) { const r = applyAction(state, board, x); assert.ok(r.ok, `${x.type}: ${r.error}`); }
    if (a.type !== 'walk') continue;
    walks++;
    assert.equal(a.light, a.cell);
    assert.notEqual(state.players[0].pos, from);
  }
  assert.ok(walks >= 11, `${walks} walks`);
});

for (const [movement, stances] of [['tap', ['run', 'balanced', 'guarded']], ['quick', ['balanced']], ['tactical', ['balanced']]]) {
  for (const stance of stances) test(`the coach reaches the ambush with ${movement} movement, ${stance}`, () => {
    const board = tutorialBoard(), setup = tutorialSetup(board.grid);
    const { state } = newGame(board, { ...setup, config: { ...setup.config, movement } });
    for (let n = 0; n < 1500; n++) {
      const a = tutorialNext(state, board, stance);
      if (!a) break;
      for (const x of tutorialActions(a)) { const r = applyAction(state, board, x); assert.ok(r.ok, `${x.type}: ${r.error}`); }
    }
    assert.equal(state.tutorial.end?.reason, 'ambush');
  });
}
