// The Corrupted Yaksha (designer, 2026-12-15): ★★★★, a Spiritual plain Kill. Its grove spreads toward the
// investigators (cap 20); cut it (Fighting), burn it (fire), salt it, and what's cut off from its shrine withers;
// Rooted doubles movement; dead, the grove stays as rough ground (game/yaksha.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf, strikeMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { playerStepCost } from '../src/game/eventPlay.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { skillStatus } from '../src/game/skills.js';
import { plantGrove, grow, groveTurn, groveBlow, inGrove, severs, cutError } from '../src/game/yaksha.js';

const YK = MONSTER_BY_ID['corrupted-yaksha'];

function setup({ at = [5, 4], ps = [[12, 4], [15, 4], [18, 4]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  const monster = { id: 'm1', kind: 'corrupted-yaksha', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (...names) => {
    monster.intents = names.map((name) => {
      const a = YK.abilities.find((x) => x.name === name);
      return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, turn, pool, ctx, P: state.players };
}

test('the card: 34 health, toughness 5, 2 dice, ★★★★; Spiritual, weak to fire and salt; a Kill', () => {
  assert.deepEqual([YK.hp, YK.toughness, YK.badge, YK.stars], [34, 5, 2, 4]);
  assert.deepEqual(YK.weakness, ['fire', 'salt']);
  assert.match(YK.objective, /^Kill/);
  assert.equal(MONSTER_TEXT['corrupted-yaksha'].track.length, YK.weaknessTrack.length);
  for (const a of YK.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  assert.deepEqual(parseAbility('Root Surge (3)').ops, [{ op: 'rootSurge', n: 3 }]);
  assert.deepEqual(parseAbility('Through the Trees and Attack (2 dice)').ops.map((o) => o.op), ['teleport', 'attack']);
});

test('its evidence is its own (2026-12-17): Spiritual, Roots Overnight, Offerings Licked Clean, Eyeshine That Isn\'t Animal, Occult Ritual', () => {
  assert.deepEqual(YK.evidence, { attack: 'S', observations: ['RF', 'OF', 'EY'], lair: 'OR' });
  assert.ok(OBSERVATIONS.RF);
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== YK) assert.notEqual(key(c.evidence), key(YK.evidence), c.name);
});

test('the grove: 3 spaces at midnight, then 2 a turn toward the nearest investigator, up to 20', () => {
  const s = setup();
  plantGrove(s.state, s.board, s.monster);
  assert.equal(s.state.grove.length, 3);
  const fresh = grow(s.state, s.board, s.monster, 2);
  assert.equal(fresh.length, 2);
  for (const c of fresh) assert.ok(s.g.coords(c).x >= 6, 'toward the investigators, east');
  grow(s.state, s.board, s.monster, 40);
  assert.equal(s.state.grove.length, 20);
});

test('no home bonus: its grove neither toughens nor heals it', () => {
  const s = setup();
  plantGrove(s.state, s.board, s.monster);
  assert.equal(toughnessOf(s.monster), 5);
  s.monster.hp = 20;
  groveTurn(s.state, s.board, s.monster);
  assert.equal(s.monster.hp, 20);
});

test('severing: cut a neck and the grove beyond it withers; the shrine itself cannot be cut', () => {
  const s = setup({ ps: [[8, 4], [15, 4], [18, 4]] });
  const row = (xs) => xs.map((x) => s.g.index(x, 4));
  s.state.grove = row([5, 6, 7, 8, 9]);
  s.state.groveRoot = s.g.index(5, 4);
  assert.equal(severs(s.state, s.board, s.g.index(7, 4)), 3, 'itself and the two beyond');
  assert.equal(severs(s.state, s.board, s.g.index(9, 4)), 1);
  s.P[0].pos = s.g.index(6, 4);
  assert.match(cutError(s.state, s.board, s.P[0], s.g.index(5, 4), 6), /shrine/);
  s.pool(0, [6]);
  const cut = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'cut');
  assert.equal(cut.action.cell, s.g.index(6, 4), 'the cut that severs most first');
  assert.ok(applyAction(s.state, s.board, cut.action).ok);
  assert.deepEqual(s.state.grove, row([5]));
  assert.equal(s.state.groveSevered, 3);
  assert.equal(s.monster.hp, 34 - 3, 'each space severed: 1 damage, toughness no help');
  grow(s.state, s.board, s.monster, 10, s.g.index(9, 4));
  for (const x of [6, 7, 8, 9]) assert.ok(!inGrove(s.state, s.g.index(x, 4)), 'stumps never regrow');
});

test('grove spaces cost 2 movement; Rooted doubles it', () => {
  const s = setup();
  plantGrove(s.state, s.board, s.monster);
  const c = s.state.grove[1];
  assert.equal(playerStepCost(s.state, s.board, c, 0), 2);
  assert.equal(playerStepCost(s.state, s.board, s.g.index(12, 6), 0), 1);
  s.P[0].rooted = s.state.round;
  assert.equal(playerStepCost(s.state, s.board, c, 0), 4);
  assert.equal(playerStepCost(s.state, s.board, s.g.index(12, 6), 0), 2);
});

test('cut the roots: on or beside a grove space, a die of your Fighting need', () => {
  const s = setup({ ps: [[6, 4], [15, 4], [18, 4]] });
  s.state.grove = [s.g.index(5, 4), s.g.index(7, 4)];
  s.pool(0, [1, 6]);
  const row = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'cut');
  assert.equal(row.status, 'now');
  assert.equal(row.action.die, 1);
  assert.equal(row.action.cell, s.g.index(5, 4), 'the one nearest it first');
  assert.ok(applyAction(s.state, s.board, row.action).ok);
  assert.ok(!inGrove(s.state, s.g.index(5, 4)));
});

test('fire burns the grove around it; salt withers it there for good', () => {
  const s = setup();
  plantGrove(s.state, s.board, s.monster);
  grow(s.state, s.board, s.monster, 4);
  s.monster.pos = s.state.grove.find((c) => c !== s.state.groveRoot && s.g.coords(c).x > 6) ?? s.state.grove[1];
  const before = s.state.grove.length;
  assert.match(groveBlow(s.state, s.board, s.monster, 'fire'), /burn/);
  assert.ok(s.state.grove.length < before);
  assert.ok(!inGrove(s.state, s.monster.pos));
  groveBlow(s.state, s.board, s.monster, 'salt');
  assert.ok(s.state.salted.includes(s.monster.pos));
  grow(s.state, s.board, s.monster, 20, s.monster.pos);
  assert.ok(!inGrove(s.state, s.monster.pos), 'salted ground never grows again');
});

test('Strangling Roots roots someone it strikes on the grove; Root Surge strikes and roots those it claims', () => {
  const s = setup({ ps: [[6, 4], [15, 4], [18, 4]] });
  plantGrove(s.state, s.board, s.monster);
  s.state.grove.push(s.P[0].pos);
  s.turn('Strangling Roots');
  assert.equal(s.P[0].rooted, s.state.round + 1);
  const t = setup({ ps: [[7, 4], [15, 4], [18, 4]] });
  t.state.grove = [t.g.index(5, 4), t.g.index(6, 4)];
  t.turn('Root Surge');
  assert.ok(inGrove(t.state, t.P[0].pos));
  assert.equal(t.P[0].rooted, t.state.round + 1);
});

test('when it dies the grove stays, dead rough ground', () => {
  const s = setup();
  plantGrove(s.state, s.board, s.monster);
  const cells = [...s.state.grove];
  strikeMonster(s.state, s.board, s.monster, 99, null, s.ctx, []);
  assert.ok(!s.state.monsters.includes(s.monster));
  assert.deepEqual(s.state.grove, []);
  assert.deepEqual([...s.state.deadGrove].sort(), [...cells].sort());
  assert.equal(playerStepCost(s.state, s.board, cells[1], 0), 2);
});
