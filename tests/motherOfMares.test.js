// The Mother of Mares (designer, 2026-12-17: the defaults): the mare family's apex, ☠. The Mare's Ride on bigger numbers,
// Brood (Night Foals, at most 2) and Deep Sleep (only an Iron or Magic blow from beside her rider throws her off). The
// Night Foal: the family's summon-only ★1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, hurtMonster, applyTrackEffect } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { raiderPool, chooseRaider } from '../src/game/minions.js';
import { mount, rideOf, deepSleep, wakingBlow } from '../src/game/mare.js';

const MO = MONSTER_BY_ID['mother-of-mares'];
const FO = MONSTER_BY_ID['night-foal'];
const MA = MONSTER_BY_ID.mare;

function setup({ at = [5, 4], p1 = [14, 4], p2 = [6, 4] } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  board.light.fill(0);
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  const [pl, mate] = state.players;
  pl.pos = g.index(...p1); mate.pos = g.index(...p2);
  pl.defense = []; mate.defense = [];
  const monster = { id: 'm1', kind: 'mother-of-mares', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => 3 };
  const turn = (name) => {
    const a = MO.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 5, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  return { g, board, state, pl, mate, monster, ctx, turn };
}

test('the card: ☠, the mare family apex, the Mare\'s evidence exactly; bigger Ride numbers; every ability parses and is told', () => {
  assert.deepEqual([MO.stars, MO.family, MA.family, FO.family], [6, 'mare', 'mare', 'mare']);
  assert.deepEqual(MO.evidence, MA.evidence);
  assert.deepEqual(FO.evidence, MA.evidence);
  assert.ok(MO.keyholes);
  assert.ok(!MO.raider, 'an apex is no raider');
  const r = rideOf('mother-of-mares');
  assert.ok(r.reach > rideOf('mare').reach && r.steer > rideOf('mare').steer && r.nightmare > rideOf('mare').nightmare);
  for (const c of [MO, FO]) for (const a of c.abilities) {
    assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
    assert.ok(MONSTER_TEXT[c.id].says[a.name], `${c.id}: ${a.name}`);
  }
});

test('the Night Foal: a summon-only ★1 raider, a plain Kill; a Savage Attack in a mare hunt raises it', () => {
  assert.deepEqual([FO.stars, FO.raider, FO.summonOnly, FO.ride, FO.keyholes], [1, true, true, undefined, undefined]);
  assert.ok(raiderPool('savage').includes(FO));
  assert.equal(chooseRaider('savage', 'mare', () => 0), 'night-foal');
  assert.equal(chooseRaider('savage', 'mother-of-mares', () => 0), 'night-foal');
});

test('Deep Sleep: only a weakness blow wakes her rider; the Mare still wakes to any blow through', () => {
  assert.ok(deepSleep('mother-of-mares') && !deepSleep('mare'));
  assert.equal(wakingBlow('mother-of-mares', true, false), false);
  assert.equal(wakingBlow('mother-of-mares', false, true), true);
  assert.equal(wakingBlow('mare', true, false), true);
  // A trap biting through her toughness: hurt, but she rides on.
  const s = setup();
  assert.ok(mount(s.state, s.board, s.monster, s.mate, s.ctx, []));
  const through = hurtMonster(s.state, s.board, s.monster, 3, null, () => 6, s.ctx, []);
  assert.ok(through > 0);
  assert.equal(s.monster.riding, s.mate.seat, 'still riding');
});

test('Deep Sleep in play: an Iron Crowbar from beside her rider throws her off', () => {
  const s = setup();
  assert.ok(mount(s.state, s.board, s.monster, s.mate, s.ctx, []));
  s.pl.pos = s.g.index(7, 4);
  s.pl.inventory.equipment = [{ id: 'crowbar', label: 'crowbar' }];
  s.state.pool = [{ kind: 'black', v: 5 }];
  s.state.slots = []; s.state.defSlots = [];
  s.state.phase = 'slotting';
  const r = applyAction(s.state, s.board, { type: 'use', item: 0, ability: 0, dice: [0], target: { monster: s.monster.id } });
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.riding, null, 'thrown off');
});

test('Brood: Night Foals at the nearest Investigation markers, at most 2; then it Creeps; "No more foals" silences it', () => {
  const s = setup({ p2: [16, 4] });
  for (const [x, y] of [[3, 2], [3, 6], [12, 4]]) s.g.cells[s.g.index(x, y)].marker = 'investigation';
  const at0 = s.monster.pos;
  s.turn('Brood');
  assert.equal(s.monster.pos, at0, 'a Brood that answers: she stays put');
  s.turn('Brood');
  const foals = s.state.monsters.filter((m) => m.kind === 'night-foal');
  assert.equal(foals.length, 2);
  assert.ok(foals.every((f) => f.summonedBy === s.monster.id));
  const at = s.monster.pos;
  s.turn('Brood');
  assert.equal(s.state.monsters.filter((m) => m.kind === 'night-foal').length, 2, 'capped');
  assert.notEqual(s.monster.pos, at, 'it creeps instead');
  // The weakness track's last step.
  const t = setup();
  t.g.cells[t.g.index(3, 2)].marker = 'investigation';
  applyTrackEffect(t.monster, MO, MO.weaknessTrack.at(-1).text, t.state);
  assert.ok(t.monster.callSilenced);
  t.turn('Brood');
  assert.equal(t.state.monsters.filter((m) => m.kind === 'night-foal').length, 0);
});

test('no card outside the mare family shares its evidence', () => {
  const key = (c) => JSON.stringify([c.evidence.attack, [...c.evidence.observations].sort(), c.evidence.lair]);
  for (const c of MONSTER_CARDS) if (c.family !== 'mare') assert.notEqual(key(c), key(MA), c.name);
});

test('trials (off on the cards): ride a straggler, and the foal drags its victim away from the team', async () => {
  const { rideable, dragOff } = await import('../src/game/mare.js');
  const s = setup({ p1: [10, 4], p2: [12, 4] });   // 2 apart: neither alone
  assert.equal(rideable(s.state, s.board, 'mother-of-mares', s.pl), false);
  MO.ride.straggler = true;
  try { assert.equal(rideable(s.state, s.board, 'mother-of-mares', s.pl), true, 'a tie: both are the straggler'); }
  finally { delete MO.ride.straggler; }
  const foal = { id: 'm2', kind: 'night-foal', pos: s.g.index(9, 4), prev: -1, revealed: true };
  armMonster(foal);
  s.state.monsters.push(foal);
  FO.drag = { n: 2 };
  try {
    const path = dragOff(s.state, s.board, foal, s.pl, s.ctx, []);
    assert.equal(path.length, 3);
    assert.ok(Math.abs(s.g.coords(s.pl.pos).x - 12) + Math.abs(s.g.coords(s.pl.pos).y - 4) > 2, 'farther from P2');
    assert.equal(foal.pos, path[1], 'the foal follows');
  } finally { delete FO.drag; }
});

test('Stampede: a charge through the nearest player and straight on; everyone in its line takes 2 dice', () => {
  const s = setup({ at: [3, 4], p1: [6, 4], p2: [8, 4] });
  const a = MO.abilities.find((x) => x.name === 'Stampede');
  assert.equal(a.roll, '1-2');
  const hp0 = [s.pl, s.mate].map((p) => Object.values(p.injuries ?? {}).reduce((t, v) => t + v, 0));
  s.turn('Stampede');
  const hp1 = [s.pl, s.mate].map((p) => Object.values(p.injuries ?? {}).reduce((t, v) => t + v, 0));
  assert.ok(hp1[0] > hp0[0] && hp1[1] > hp0[1], 'both in the line are run over');
  assert.ok(s.g.coords(s.monster.pos).x > 8, 'on through them');
});
