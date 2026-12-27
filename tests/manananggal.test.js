// The Manananggal (designer, 2026-12-15): ★★★, a plain Kill. Her legs stand at her Lair; salt and fire blows struck at
// them build up and ruin them (no more Rejoin, −2 toughness); she flies, and drops through the roof onto whoever is
// alone indoors (game/manananggal.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf, targetsFor } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { standLegs } from '../src/game/manananggal.js';

const MA = MONSTER_BY_ID.manananggal;

// A yard 20 x 9 with a walled house (x 10-14, y 2-6, no door); players at `ps`; she stands at `at`, her
// legs at `legs`; every die rolls `die`.
function setup({ at = [5, 4], legs = [2, 7], ps = [[6, 4], [16, 8]], die = 3, house = false } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  if (house) {
    for (let y = 2; y <= 6; y++) for (let x = 10; x <= 14; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'house' }, { silent: true });
    for (let y = 2; y <= 6; y++) { g.setEdge('v', 10, y, 'wall', { silent: true }); g.setEdge('v', 15, y, 'wall', { silent: true }); }   // walls all round, no door
    for (let x = 10; x <= 14; x++) { g.setEdge('h', x, 2, 'wall', { silent: true }); g.setEdge('h', x, 7, 'wall', { silent: true }); }
  }
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = [{ id: 'hairspray-lighter' }]; });
  const monster = { id: 'm1', kind: 'manananggal', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  standLegs(monster, g.index(...legs));
  state.monsters = [monster];
  state.mystery = { ...(state.mystery ?? {}), spawnCell: g.index(...legs) };
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = MA.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const dmg = (events) => events.filter((e) => e.type === 'damage').map((e) => e.seat);
  // `seat` flicks the Hairspray & Lighter (Fire, Close, any die) at `target`.
  const burn = (seat, target) => {
    state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1;
    state.pool = [{ v: 4, kind: 'black' }]; state.slots = []; state.defSlots = [];
    return applyAction(state, board, { type: 'use', seat, item: 0, ability: 0, dice: [0], target });
  };
  return { g, board, state, monster, ctx, turn, dmg, burn, P: state.players };
}

test('the card: 22 health, toughness 4, 2 dice, ★★★; Physical, weak to salt and fire; not a raider (her legs)', () => {
  assert.deepEqual([MA.hp, MA.toughness, MA.badge, MA.stars], [22, 4, 2, 3]);
  assert.deepEqual(MA.weakness, ['salt', 'fire']);
  assert.match(MA.objective, /^Kill/);
  assert.ok(MA.flies && MA.legs);
  assert.ok(!RAIDERS.includes(MA));
  assert.equal(MONSTER_TEXT.manananggal.track.length, MA.weaknessTrack.length);
  for (const a of MA.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  assert.deepEqual(parseAbility('Through the Thatch (8) and Attack (2 dice)').ops.map((o) => o.op), ['thatch', 'attack']);
});

test('her evidence is her own (2026-12-17): Physical, A Hollow Shape, Torn Open From the Sky Side, Blood Without a Wound, Hidden Cavern', () => {
  assert.deepEqual(MA.evidence, { attack: 'P', observations: ['HL', 'SY', 'PB'], lair: 'HC' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== MA) assert.notEqual(key(c.evidence), key(MA.evidence), c.name);
});

test('her legs are a target for salt and fire blows in reach, not for other elements', () => {
  const s = setup({ ps: [[3, 7], [16, 8]] });
  const fire = EQUIPMENT_BY_ID['hairspray-lighter'].abilities[0];
  assert.ok(targetsFor(s.state, s.board, s.P[0], fire).some((t) => t.legs === 'm1'));
  const holy = EQUIPMENT_BY_ID['witch-hunters-sword'].abilities[0];
  assert.ok(!targetsFor(s.state, s.board, s.P[0], holy).some((t) => t.legs !== undefined));
  assert.ok(!targetsFor(s.state, s.board, s.P[1], fire).some((t) => t.legs !== undefined), 'out of reach');
});

test('3 blows build up and ruin them: −2 toughness, no more Rejoin; her health untouched', () => {
  const s = setup({ ps: [[3, 7], [16, 8]] });
  for (let k = 1; k <= 3; k++) {
    const r = s.burn(0, { legs: 'm1' });
    assert.ok(r.ok, r.error);
    assert.equal(s.monster.legs.built, k);
  }
  assert.ok(s.monster.legs.ruined);
  assert.equal(s.monster.hp, 22);
  assert.equal(toughnessOf(s.monster), 2);
  assert.ok(!targetsFor(s.state, s.board, s.P[0], EQUIPMENT_BY_ID['hairspray-lighter'].abilities[0]).some((t) => t.legs !== undefined), 'ruined: no target');
  // Her 6 is a frenzy now.
  s.monster.intents = null;
  declareIntent(s.state, s.board, s.monster, { ...s.ctx, randInt: () => 5 }, []);
  assert.ok(s.monster.intents.every((i) => i.name === 'Stranded'));
});

test('Rejoin: home to her legs, and she heals', () => {
  const s = setup();
  s.monster.hp = 8;
  s.turn('Rejoin');
  assert.equal(s.monster.pos, s.monster.legs.cell);
  assert.equal(s.monster.hp, 14);
});

test('Guard: while her legs stand, whoever is beside them is hunted first', () => {
  const s = setup({ at: [5, 4], legs: [2, 7], ps: [[6, 4], [3, 7]] });
  assert.deepEqual(s.dmg(s.turn('Swooping Claws')), [1], 'past P1, to P2 at her legs');
});

test('Wings: she flies over walls, into a house with no door', () => {
  const s = setup({ house: true, at: [9, 4], ps: [[12, 4], [1, 1]] });
  assert.deepEqual(s.dmg(s.turn('Swooping Claws')), [0]);
  assert.equal(s.board.grid.cells[s.monster.pos].area, 'indoor');
});

test('Through the Thatch: past someone nearer, to whoever is alone indoors, and the blow falls on them', () => {
  const s = setup({ house: true, at: [5, 4], ps: [[6, 5], [12, 4]] });
  assert.deepEqual(s.dmg(s.turn('Through the Thatch')), [1]);
  // Not alone (a teammate within 2): the nearest, as usual.
  const t = setup({ house: true, at: [5, 4], ps: [[6, 5], [12, 4], [13, 4]] });
  assert.deepEqual(t.dmg(t.turn('Through the Thatch')), [0]);
});
