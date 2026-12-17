// The Gremlin (designer, 2026-12-15): ★, a Physical plain Kill and raider; Sabotage jams your gear (Engineering fixes
// it), it hunts the best-equipped, Spare Parts snatches an item and bolts, and what it broke comes home Broken with
// spoils a rarity up (game/gremlin.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, useEquipment, hurtMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { dealPile, receive } from '../src/game/home/gear.js';
import { jamPick, tinkererPrey, fixNeed, spoilsFor, spoilsRarity, dropLoot, pickUpGear } from '../src/game/gremlin.js';

const GR = MONSTER_BY_ID.gremlin;
const item = (id, more = {}) => ({ id, label: EQUIPMENT_BY_ID[id].name, ...more });

// An open yard 20 x 9; players at `ps`; it stands at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [9, 4], [14, 4]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  const monster = { id: 'm1', kind: 'gremlin', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (...names) => {
    monster.intents = names.map((name) => {
      const a = GR.abilities.find((x) => x.name === name);
      return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, turn, pool, ctx, P: state.players };
}

test('the card: 14 health, toughness 3, 2 dice, ★; Physical, weak to Magic and salt; a raider', () => {
  assert.deepEqual([GR.hp, GR.toughness, GR.badge, GR.stars], [14, 3, 2, 1]);
  assert.deepEqual(GR.weakness, ['crystal', 'salt']);
  assert.match(GR.objective, /^Kill/);
  assert.ok(RAIDERS.includes(GR));
  assert.equal(MONSTER_TEXT.gremlin.track.length, GR.weaknessTrack.length);
  for (const a of GR.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  assert.deepEqual(parseAbility('Pursue (6) and Snatch (6)').ops.map((o) => o.op), ['pursue', 'snatch']);
});

test('its evidence is its own (2026-12-17): Physical, Machinery Gone Wrong, A Burn That Didn\'t Spread, Eyeshine That Isn\'t Animal, Unsettling Room', () => {
  assert.deepEqual(GR.evidence, { attack: 'P', observations: ['SM', 'BU', 'EY'], lair: 'UR' });
  assert.ok(OBSERVATIONS.SM);
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  // Within its family (the Gremlin Swarm, 2026-12-16) the evidence is shared exactly.
  for (const c of MONSTER_CARDS) if (c !== GR && c.family !== 'gremlin') assert.notEqual(key(c.evidence), key(GR.evidence), c.name);
});

test('Sabotage: a blow that gets through jams the best weapon; a blocked one jams nothing', () => {
  const s = setup({ die: 3 });
  s.P[0].inventory.equipment = [item('medical-kit'), item('rock-salt-shotgun'), item('rebar-spear-gun')];
  assert.equal(jamPick(s.P[0]), 2);   // the rarest weapon first
  s.P[0].defense = [{ v: 10, label: 'test' }];
  s.P[0].bonusDefense = [{ v: 10, label: 'test' }];
  s.turn('Gnaw');
  assert.ok(!s.P[0].inventory.equipment.some((it) => it.jammed), 'blocked: nothing jams');
  delete s.P[0].bonusDefense; s.P[0].defense = [];
  s.turn('Gnaw');
  assert.ok(s.P[0].inventory.equipment[2].jammed);
  assert.ok(s.P[0].inventory.equipment[2].sabotaged);
  s.turn('Gnaw');
  assert.ok(s.P[0].inventory.equipment[1].jammed, 'then the next weapon');
});

test('a blocked blow still jams on a 6', () => {
  const s = setup({ die: 6 });
  s.P[0].inventory.equipment = [item('rock-salt-shotgun')];
  s.P[0].bonusDefense = [{ v: 30, label: 'test' }];
  s.turn('Gnaw');
  assert.ok(s.P[0].inventory.equipment[0].jammed);
});

test('a jammed item can’t be used; a die of your Engineering need fixes it, yours or a teammate’s beside you', () => {
  const s = setup({ ps: [[6, 4], [7, 4], [14, 4]] });
  s.P[0].inventory.equipment = [item('rock-salt-shotgun', { jammed: true })];
  s.pool(0, [6]);
  const err = useEquipment(s.state, s.board, s.P[0], { item: 0, ability: 0, dice: [0] }, s.ctx, []);
  assert.match(err, /jammed/);
  const need = fixNeed(s.state, s.P[1]);
  assert.ok(need >= 2 && need <= 6);
  // P1 (beside) fixes P0's: a die below the need won't do, one at it will.
  if (need > 1) { s.pool(1, [need - 1]); assert.match(applyAction(s.state, s.board, { type: 'fix', seat: 1, owner: 0, item: 0, die: 0 }).error, /Engineering/); }
  s.pool(1, [need]);
  assert.ok(applyAction(s.state, s.board, { type: 'fix', seat: 1, owner: 0, item: 0, die: 0 }).ok);
  assert.ok(!s.P[0].inventory.equipment[0].jammed);
  assert.ok(s.state.pool[0].spent);
  // Too far: P2 can't fix it.
  s.P[0].inventory.equipment[0].jammed = true;
  s.pool(2, [6]);
  assert.match(applyAction(s.state, s.board, { type: 'fix', seat: 2, owner: 0, item: 0, die: 0 }).error, /beside/);
});

test('Tinkerer: it hunts whoever carries the most working Equipment', () => {
  const s = setup();
  s.P[0].inventory.equipment = [item('medical-kit', { jammed: true }), item('rock-salt-shotgun', { jammed: true })];
  s.P[1].inventory.equipment = [item('medical-kit')];
  s.P[2].inventory.equipment = [item('medical-kit'), item('singing-bowl')];
  assert.deepEqual(tinkererPrey(s.P).map((p) => p.seat), [2]);
  s.turn('Gnaw');
  assert.equal(s.monster.pos !== s.g.index(5, 4), true);
  assert.ok(Math.abs(s.g.coords(s.monster.pos).x - 14) <= 1 || s.g.coords(s.monster.pos).x === 11, 'it heads for P2');
});

test('Spare Parts: it snatches two items (jammed ones first) and bolts; a blow through its toughness drops it, and stepping there picks it up', () => {
  const s = setup({ ps: [[6, 4], [12, 4], [16, 4]] });
  s.P[0].inventory.equipment = [item('singing-bowl'), item('rock-salt-shotgun'), item('medical-kit', { jammed: true })];
  const before = s.monster.pos;
  s.turn('Spare Parts');
  assert.deepEqual(s.P[0].inventory.equipment.map((it) => it.id), ['singing-bowl']);
  assert.deepEqual(s.monster.loot.map((it) => it.id), ['medical-kit', 'rock-salt-shotgun']);
  assert.notEqual(s.monster.pos, before, 'it bolts');
  // A blow through its toughness: it drops what it carries on its space.
  const at = s.monster.pos;
  hurtMonster(s.state, s.board, s.monster, 2, null, () => 6, s.ctx, []);
  assert.deepEqual(s.monster.loot, []);
  assert.deepEqual(s.state.gear.map((gr) => [gr.cell, gr.item.id]), [[at, 'medical-kit'], [at, 'rock-salt-shotgun']]);
  // Anyone stepping there (or starting their turn there) picks it up (rules.js takes these lines).
  const pl = s.P[1];
  assert.deepEqual(pickUpGear(s.state, pl, at + 1), []);
  assert.equal(pickUpGear(s.state, pl, at).length, 2);
  assert.ok(pl.inventory.equipment.some((it) => it.id === 'medical-kit' && it.from === undefined));
  assert.deepEqual(s.state.gear, []);
});

test('Killed: every jammed item comes unjammed, and it drops what it carries', () => {
  const s = setup();
  s.P[0].inventory.equipment = [item('rock-salt-shotgun', { jammed: true })];
  s.monster.loot = [item('medical-kit')];
  s.monster.hp = 1;
  hurtMonster(s.state, s.board, s.monster, 2, null, () => 6, s.ctx, []);
  assert.ok(!s.state.monsters.includes(s.monster));
  assert.ok(!s.P[0].inventory.equipment[0].jammed);
  assert.deepEqual(s.state.gear.map((gr) => gr.item.id), ['medical-kit']);
});

test('Out of Your Kit: it lands beside its prey (the most working gear, not the nearest) and attacks', () => {
  const s = setup({ ps: [[6, 4], [15, 4], [2, 1]] });
  s.P[1].inventory.equipment = [item('medical-kit')];
  s.turn('Out of Your Kit');
  const { x, y } = s.g.coords(s.monster.pos);
  assert.equal(Math.abs(x - 15) + Math.abs(y - 4), 1);
});

test('homecoming: what it jammed comes home Broken; the spoils are Broken cards a rarity up', () => {
  // The found record marks it, and the pile deals it Broken (never Cursed); it goes to the Armory Broken.
  const s = setup();
  s.state.home = { found: [{ id: 'rock-salt-shotgun', quality: 0 }] };
  s.P[0].inventory.equipment = [item('rock-salt-shotgun', { found: 0 })];
  s.turn('Gnaw');
  assert.equal(s.state.home.found[0].broken, true);
  const [card] = dealPile(s.state.home.found, () => 0);
  assert.deepEqual(card, { cardId: 'rock-salt-shotgun', quality: 0, broken: true });
  const profile = { home: { armory: [], equipped: {}, stations: {} }, roster: [] };
  receive(profile, card);
  assert.equal(profile.home.armory[0].state, 'broken');
  // The spoils: 3 distinct Broken Uncommon cards (★), by id or by name.
  assert.equal(spoilsRarity(1), 'uncommon');
  assert.equal(spoilsRarity(3), 'rare');
  assert.equal(spoilsRarity(5), 'legendary');
  let k = 0;
  const r = () => ((k++ * 0.37) % 1);
  const sp = spoilsFor('Gremlin', r);
  assert.equal(sp.length, 3);
  assert.equal(new Set(sp.map((c) => c.id)).size, 3);
  for (const c of sp) { assert.equal(EQUIPMENT_BY_ID[c.id].rarity, 'uncommon'); assert.equal(c.broken, true); }
  assert.deepEqual(spoilsFor('kappa', r), []);
  assert.equal(dropLoot(s.state, s.monster), null);
});
