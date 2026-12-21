// Survivors in the night (rescue.js; designer, 2026-12-04): Live pays the cost and they follow you to the van (a
// Live once within 5 walking spaces and in sight of it); a hit through your defense kills them; Die leaves them for
// the monster; they join the roster after a win only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent } from '../src/game/monsterTurn.js';
import { applyDamage } from '../src/game/combat.js';
import { rescuedCharacters, syncRescues, SAFE_RUN } from '../src/game/rescue.js';
import { newProfile, finishGame, takeSurvivor } from '../src/game/profile.js';

// A long street (row 5), the van at the east end (x 39), investigation spots at x 6-17: far from the van.
function setup({ players = 1 } = {}) {
  const g = new GridState(40, 10);
  for (let x = 0; x < 40; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(39, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (let x = 6; x < 18; x++) g.apply(g.index(x, 5), { marker: 'investigation' }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players, monster: 'none' } });
  const act = (a) => applyAction(state, board, a);
  // Stand at x = 18 and draw `id` at the spot one step west (x 17).
  const draw = (id, { obols = [] } = {}) => {
    for (const p of state.players) p.pos = g.index(18, 5);
    state.decks.events.push(id);
    state.bag = ['event'];
    state.players[state.cur].inventory.obolcraft = obols.map((type) => ({ type }));
    assert.ok(act({ type: 'roll' }).ok);
    state.pool = [{ kind: 'black', v: 1 }];
    act({ type: 'slot', die: 0, to: 'move' });
    act({ type: 'move' });
    for (let k = 0; k < 5 && state.phase === 'choosing'; k++) act({ type: 'choose', cell: Math.min(...state.options.map((o) => o.i)) });
    assert.equal(state.phase, 'asking');
    act({ type: 'investigate', yes: true });
  };
  return { g, board, state, act, draw };
}
const quiet = { log: () => {} };

test('Live: pay, take the benefit, and they follow; near the van and in sight of it, they run for it', () => {
  const s = setup();
  s.draw('insane-survivor');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  const r = s.state.rescues[0];
  assert.equal(r.status, 'following');
  assert.equal(r.cell, s.g.index(17, 5));
  assert.deepEqual(s.state.survivors ?? { live: 0, die: 0 }, { live: 0, die: 0 }, 'not counted until settled');
  // Walk east: the van's front space is x 38; at x 33 (5 away, in sight) they break away.
  const pl = s.state.players[0];
  for (let x = 18; x <= 38 - SAFE_RUN; x++) {
    pl.pos = s.g.index(x, 5);
    syncRescues(s.state, s.board, quiet, [], undefined);   // (the rules do this after every action)
    if (r.status !== 'following') break;
  }
  assert.equal(r.status, 'safe');
  assert.equal(s.g.coords(pl.pos).x, 38 - SAFE_RUN);
  assert.deepEqual(s.state.survivors, { live: 1, die: 0 });
});

test('a hit that gets through the escort’s defense kills them; a blocked one doesn’t', () => {
  const s = setup();
  s.draw('trapped-survivor');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  const pl = s.state.players[0];
  const r = s.state.rescues[0];
  pl.defense = [{ v: 6 }]; pl.defenseUsed = 0;
  applyDamage(s.state, s.board, pl, 'P', 3, quiet, []);
  assert.equal(r.status, 'following', 'blocked');
  pl.defense = []; pl.defenseUsed = 0;
  applyDamage(s.state, s.board, pl, 'P', 3, quiet, []);
  assert.equal(r.status, 'dead');
  assert.deepEqual(s.state.survivors, { live: 0, die: 1 });
});

test('Die: left where found (a Die at once); a monster goes for them, if nearer, and kills them', () => {
  const s = setup();
  s.draw('injured-survivor');
  assert.ok(s.act({ type: 'event', choice: 'die' }).ok);
  const r = s.state.rescues[0];
  assert.equal(r.status, 'left');
  assert.equal(r.cell, s.g.index(17, 5));
  assert.deepEqual(s.state.survivors, { live: 0, die: 1 });
  s.state.players[0].pos = s.g.index(30, 5);
  const m = { id: 'm1', kind: 'werewolf', pos: s.g.index(10, 5), prev: -1, revealed: true };
  armMonster(m);
  s.state.monsters = [m];
  m.intents = [{ roll: 1, name: 'Vicious Pursuit', kind: 'physical', ops: [{ op: 'pursue', n: 8 }], unknown: [] }];
  executeIntent(s.state, s.board, m, { state: s.state, log: () => {}, randInt: () => 2 }, []);
  assert.equal(s.g.coords(m.pos).x, 16, 'it went for the survivor (nearer), stopping beside them');
  assert.equal(r.status, 'dead');
  assert.deepEqual(s.state.survivors, { live: 0, die: 1 }, 'still one Die');
});

test('a survivor can be handed to a teammate on the same space', () => {
  const s = setup({ players: 2 });
  s.draw('insane-survivor');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  const r = s.state.rescues[0];
  s.state.players[1].pos = s.g.index(0, 5);
  assert.match(s.act({ type: 'passSurvivor', survivor: r.id, to: 1 }).error, /on your space/);
  s.state.players[1].pos = s.state.players[0].pos;
  assert.ok(s.act({ type: 'passSurvivor', survivor: r.id, to: 1 }).ok);
  assert.equal(r.seat, 1);
});

test('the rescued join the roster after a win only, as they were met', () => {
  const s = setup();
  s.draw('insane-survivor');
  s.act({ type: 'event', choice: 'live' });
  const r = s.state.rescues[0];
  r.status = 'safe';
  assert.deepEqual(rescuedCharacters({ ...s.state, won: false }, 2), []);
  const [c] = rescuedCharacters({ ...s.state, won: true }, 2);
  assert.equal(c.name, r.name);
  assert.deepEqual(c.stats, r.character.stats, 'as they were dealt when met');
  assert.equal(c.survivor.rescued, 'insane-survivor');
  // Through the profile: the rescued one (a won hunt deals no survivor of its own any more, 2026-12-20).
  const prof = newProfile('t');
  s.state.won = true; s.state.gameId = 'g1';
  const rec = finishGame(prof, s.state, { stars: 2, seed: 7 });
  assert.equal(rec.survivor?.name, r.name);                       // the rescued one, first in line
  assert.equal(rec.rescued.length, 0);
  assert.ok(takeSurvivor(prof).ok);
  assert.ok(prof.roster.characters.some((x) => x.name === r.name));
});

// Sleuthing (designer, 2026-12-04): B reads a survivor's overall rank; A adds their two best stats; S every stat;
// SS quirks and synergies too. Below B, nothing. The full character stays hidden from the players.
test('Sleuthing reads a survivor on first meeting: more detail from B up; the rest stays hidden', async () => {
  const { publicState } = await import('../src/game/mystery.js');
  const seen = {};
  for (const grade of ['C', 'B', 'A', 'S', 'SS']) {
    const s = setup();
    s.state.characters = { tester: { id: 'tester', name: 'T', stats: { sleuthing: grade } } };
    s.state.players[0].character = 'tester';
    s.draw('insane-survivor');
    const r = s.state.rescues[0];
    assert.equal(r.status, 'met');
    seen[grade] = r.known;
    const pub = publicState(s.state).rescues[0];
    assert.equal(pub.character, undefined, 'the full character is hidden');
    assert.deepEqual(pub.known, r.known);
  }
  assert.equal(seen.C, null);
  assert.deepEqual(Object.keys(seen.B), ['rating']);
  assert.deepEqual(Object.keys(seen.A), ['rating', 'best']);
  assert.equal(seen.A.best.length, 2);
  assert.deepEqual(Object.keys(seen.S), ['rating', 'best', 'stats']);
  assert.deepEqual(Object.keys(seen.SS), ['rating', 'best', 'stats', 'quirks', 'synergies']);
});
