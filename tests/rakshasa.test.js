// The Lesser Rakshasa (designer, 2026-12-03): hidden weaknesses, the Library, rituals, regeneration, Fog, disguise,
// and its illusory clones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { publicState } from '../src/game/mystery.js';
import { armMonster, hurtMonster, targetsFor } from '../src/game/equipmentPlay.js';
import { executeIntent, declareIntent, refreshThreat } from '../src/game/monsterTurn.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import {
  setupSecretWeak, weaknessesOf, revealWeaknesses, disruptRitual, noteDamage, regenerate, trickBlocks,
  summonIllusions, dispelIllusion, isIllusion, realMonsters, ELEMENTS,
} from '../src/game/rakshasa.js';

// An open yard (no walls): a street row and a few rows of pavement.
function setup(players = 2) {
  const g = new GridState(30, 8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 30; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(29, 7), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, config: { players, monster: 'none' } });
  const ctx = { state, log: () => {}, randInt: (_s, n) => 0 };
  const rak = (x, y = 4) => {
    const m = { id: `m${state.monsters.length + 1}`, kind: 'lesser-rakshasa', pos: g.index(x, y), prev: -1, revealed: true };
    armMonster(m);
    state.monsters.push(m);
    return m;
  };
  return { g, board, state, ctx, rak };
}

test('the card: 12 health, 1 toughness, 2 dice, a Corporeal Demon; no printed weaknesses', () => {
  const c = MONSTER_BY_ID['lesser-rakshasa'];
  assert.deepEqual([c.hp, c.toughness, c.badge, c.regenUnweak], [12, 1, 2, 4]);
  assert.ok(c.traits.includes('Corporeal') && c.traits.includes('Demon'));
  assert.deepEqual(c.weakness, []);
  assert.deepEqual(c.evidence, { attack: 'M', observations: ['LH', 'WN', 'PB'], lair: 'OR' });
});

test('two secret weaknesses: unused and unseen until the Library; a ritual adds a different one, known at once', () => {
  const s = setup();
  const m = s.rak(5);
  setupSecretWeak(s.state, (_st, n) => n - 1);
  assert.equal(s.state.secretWeak.kinds.length, 2);
  assert.deepEqual(weaknessesOf(s.state, m), [], 'unknown and unused');
  assert.equal(publicState(s.state).secretWeak.kinds, undefined, 'players are never sent them');
  revealWeaknesses(s.state, s.state.players[0], s.ctx, []);
  assert.deepEqual(weaknessesOf(s.state, m), s.state.secretWeak.kinds);
  assert.deepEqual(publicState(s.state).secretWeak.kinds, s.state.secretWeak.kinds, 'now everyone knows');
  disruptRitual(s.state, s.state.players[0], 10, s.ctx, []);
  const extra = s.state.extraWeak[0];
  assert.ok(ELEMENTS.includes(extra) && !s.state.secretWeak.kinds.includes(extra), 'a new element, not one of the Library\'s');
  assert.equal(weaknessesOf(s.state, m).length, 3);
  assert.equal(disruptRitual(s.state, s.state.players[0], 10, s.ctx, []), false, 'each ritual once');
});

test('regeneration: up to 4 a turn of what it took from things it is not weak to; weakness damage stays', () => {
  const s = setup();
  const m = s.rak(5);
  s.state.secretWeak = { kinds: ['fire', 'salt'], revealed: true };
  m.hp = 3;                                   // 9 lost: 7 to Iron, 2 to Fire
  noteDamage(s.state, m, 7, 'iron');
  noteDamage(s.state, m, 2, 'fire');
  assert.equal(regenerate(s.state, m, s.ctx, []), 4);
  assert.equal(m.hp, 7);
  assert.equal(regenerate(s.state, m, s.ctx, []), 0, 'once per turn');
  // Unrevealed: a hit of a secret weakness is an ordinary one (it regenerates).
  s.state.secretWeak.revealed = false;
  noteDamage(s.state, m, 3, 'fire');
  assert.equal(regenerate(s.state, m, s.ctx, []), 3);
});

test('Fog keeps Mid and Long range attacks off it; a disguise keeps every attack off; only a teammate-targeting skill reaches', () => {
  const s = setup();
  const m = s.rak(10);
  m.fog = true;
  assert.equal(trickBlocks(m, { range: 'long' }), 'fog');
  assert.equal(trickBlocks(m, { range: 'mid' }), 'fog');
  assert.equal(trickBlocks(m, { range: 'close' }), null);
  m.fog = false; m.disguise = 0;
  assert.equal(trickBlocks(m, { range: 'close' }), 'disguised');
  const pl = s.state.players[0];
  pl.pos = s.g.index(9, 4);
  const card = EQUIPMENT_BY_ID['railroad-hammer'] ?? Object.values(EQUIPMENT_BY_ID).find((c) => c.abilities.some((a) => a.range === 'close' && a.fx?.target === 'monster'));
  const a = card.abilities.find((x) => x.fx?.target === 'monster');
  assert.deepEqual(targetsFor(s.state, s.board, pl, a), [], 'disguised: no target');
  m.disguise = null;
  assert.equal(targetsFor(s.state, s.board, pl, a).length, 1);
});

test('the disguise falls when no investigator can see it within 3 spaces', () => {
  const s = setup();
  const m = s.rak(10);
  const [a, b] = s.state.players;
  a.pos = s.g.index(12, 4); b.pos = s.g.index(25, 4);
  m.disguise = 1;
  refreshThreat(s.state, s.board);
  assert.equal(m.disguise, 1, 'someone 2 away sees it');
  a.pos = s.g.index(20, 4);
  refreshThreat(s.state, s.board);
  assert.equal(m.disguise, null, 'no one near: it falls');
});

test('Illusory Allies: two clones, it swaps with one; they look the same to players, vanish when hit; both gone: stunned', () => {
  const s = setup();
  const m = s.rak(10);
  m.hp = 9;
  summonIllusions(s.state, s.board, m, s.ctx, []);
  const clones = s.state.monsters.filter((x) => isIllusion(s.state, x));
  assert.equal(clones.length, 2);
  assert.notEqual(m.pos, s.g.index(10, 4), 'it swapped places with one');
  const pub = publicState(s.state);
  assert.equal(pub.illusions, undefined);
  for (const c of pub.monsters) assert.deepEqual([c.hp, c.maxHp, c.tough, c.of], [9, 12, 1, undefined], 'all three look the same');
  assert.equal(realMonsters(s.state).length, 1);
  hurtMonster(s.state, s.board, clones[0], 1, 'iron', () => 6, s.ctx, []);
  assert.ok(!s.state.monsters.includes(clones[0]), 'struck, it vanished');
  assert.ok(!m.stunned);
  dispelIllusion(s.state, clones[1], s.ctx, []);
  assert.equal(m.stunned, true, 'both broken: stunned');
  // A 6 again: the vanished clones come back.
  summonIllusions(s.state, s.board, m, s.ctx, []);
  assert.equal(s.state.monsters.filter((x) => isIllusion(s.state, x)).length, 2);
});

test('its clones act as it does, but their blows deal nothing; killing the real one ends them and wins', () => {
  const s = setup(1);
  const m = s.rak(3);
  const pl = s.state.players[0];
  pl.pos = s.g.index(6, 4);
  summonIllusions(s.state, s.board, m, s.ctx, []);
  const clone = s.state.monsters.find((x) => isIllusion(s.state, x));
  clone.pos = s.g.index(7, 4);
  m.pos = s.g.index(20, 4);
  const ev = [];
  declareIntent(s.state, s.board, m, s.ctx, ev);
  m.intents = [{ roll: 1, ability: 0, name: 'Impenetrable Fog', kind: 'physical', text: '', ops: [{ op: 'pursue', n: 6 }, { op: 'attack', dmg: { dice: 1 } }], unknown: [] }];
  declareIntent(s.state, s.board, clone, s.ctx, ev);
  assert.equal(clone.intents.length, 1, 'the clone copies its roll');
  executeIntent(s.state, s.board, clone, { ...s.ctx, randInt: () => 5 }, ev);
  assert.deepEqual(pl.injuries, { P: 0, M: 0, S: 0 }, 'a clone\'s blow is nothing');
  m.hp = 1;
  hurtMonster(s.state, s.board, m, 1, null, () => 6, { ...s.ctx }, ev);
  assert.equal(s.state.monsters.length, 0, 'its clones fade with it');
  assert.equal(s.state.won, true);
  void applyAction;
});

test('a ritual takes a 4+ (the lowest that will do); an anchor still takes a 6', async () => {
  const { sixToSpend, RITUAL_MIN } = await import('../src/game/objectives/verbs.js');
  const state = { pool: [{ v: 3 }, { v: 6 }, { v: 4 }, { v: 5 }], slots: [], defSlots: [] };
  assert.equal(RITUAL_MIN, 4);
  assert.deepEqual(sixToSpend(state, RITUAL_MIN), { n: 2 });
  assert.deepEqual(sixToSpend(state), { n: 1 });
  state.pool[1].spent = true;
  assert.equal(sixToSpend(state), null);
  state.pool = [{ v: 3 }]; assert.equal(sixToSpend(state, RITUAL_MIN), null);
});
