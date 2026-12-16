// The Gremlin Swarm (designer, 2026-12-16): ★★★, the gremlin family's second rung. Three Gremlins, the Gremlin's rules
// unchanged (game/gremlin.js); the jams hold until the last of them falls; every one must die.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster } from '../src/game/equipmentPlay.js';
import { parseAbility } from '../src/game/monsterTurn.js';
import { spawnMonsters } from '../src/game/monsters.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { raiderPool } from '../src/game/minions.js';
import { gremlinStatus, spoilsFor, spoilsRarity } from '../src/game/gremlin.js';

const SW = MONSTER_BY_ID['gremlin-swarm'];
const GR = MONSTER_BY_ID.gremlin;
const item = (id, more = {}) => ({ id, label: EQUIPMENT_BY_ID[id].name, ...more });

function yard() {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  return { g, board: createBoard(g) };
}
// Three swarm bodies already on the board.
function setup() {
  const { g, board } = yard();
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(2 + n, 1); pl.defense = []; pl.inventory.equipment = []; });
  state.monsters = [[5, 4], [9, 4], [13, 4]].map(([x, y], n) => {
    const m = { id: `m${n + 1}`, kind: 'gremlin-swarm', pos: g.index(x, y), prev: -1, revealed: true, ...(n ? { packOf: 'm1' } : {}) };
    armMonster(m);
    return m;
  });
  const ctx = { state, log: () => {}, randInt: () => 2, random: () => 0.5 };
  return { g, board, state, ctx };
}

test('the card: ★★★, the Gremlin\'s rules and evidence, smaller bodies; three of them; not a raider', () => {
  assert.deepEqual([SW.stars, SW.family, GR.family, SW.raider], [3, 'gremlin', 'gremlin', undefined]);
  assert.deepEqual(SW.pack, { kind: 'gremlin-swarm', count: 2 });
  assert.deepEqual([SW.hp, SW.toughness, SW.badge], [10, GR.toughness, GR.badge]);   // tuned 2026-12-16
  assert.deepEqual(SW.evidence, GR.evidence);
  assert.deepEqual(SW.sabotage, GR.sabotage);
  assert.deepEqual(SW.abilities.map((a) => [a.name, a.roll]), GR.abilities.map((a) => [a.name, a.roll]));
  assert.equal(SW.abilities[0].text, 'Pursue (6) and Attack (die)');   // the Gremlin's die + 2 (tuned)
  assert.deepEqual(SW.abilities.slice(1), GR.abilities.slice(1));
  for (const a of SW.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT['gremlin-swarm'].says[a.name], a.name); }
  assert.ok(!raiderPool('devastating').includes(SW), 'a pack never rises as one minion');
  assert.equal(spoilsFor('gremlin-swarm', () => 0).length, 3);
  assert.equal(spoilsRarity(SW.stars), 'rare');
});

test('Out of Your Kit (the Gremlin\'s 6) parses as a landing beside its prey', () => {
  assert.deepEqual(parseAbility(GR.abilities[2].text).ops.map((o) => o.op), ['teleport', 'attack']);
  assert.equal(GR.abilities[2].name, 'Out of Your Kit');
});

test('at midnight three of them rise, each its own body', () => {
  const { g, board } = yard();
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'gremlin-swarm' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(1 + n, 1); });
  spawnMonsters(state, board, [], () => 0.5, () => {});
  const swarm = state.monsters.filter((m) => m.kind === 'gremlin-swarm');
  assert.equal(swarm.length, 3);
  assert.equal(new Set(swarm.map((m) => m.pos)).size, 3);
  for (const m of swarm) assert.equal(m.hp, SW.hp);
});

test('one swarm: the jams hold until the last one falls; each drops its own loot; the night waits on all three', () => {
  const s = setup();
  const [a, b, c] = s.state.monsters;
  s.state.players[0].inventory.equipment = [item('rock-salt-shotgun', { jammed: true })];
  a.loot = [item('medical-kit')];
  b.loot = [item('rock-salt-shotgun')];
  assert.match(gremlinStatus(s.state), /Medical Kit.*Rock Salt Shotgun|Rock Salt Shotgun.*Medical Kit/);
  a.hp = 1;
  hurtMonster(s.state, s.board, a, 5, null, () => 6, s.ctx, []);
  assert.ok(!s.state.monsters.includes(a));
  assert.ok(s.state.players[0].inventory.equipment[0].jammed, 'two still about: the jam holds');
  assert.deepEqual(s.state.gear.map((gr) => [gr.cell, gr.item.id]), [[a.pos, 'medical-kit']]);
  assert.ok(!s.state.won);
  b.hp = 1;
  hurtMonster(s.state, s.board, b, 5, null, () => 6, s.ctx, []);
  assert.ok(s.state.players[0].inventory.equipment[0].jammed);
  assert.ok(!s.state.won);
  c.hp = 1;
  hurtMonster(s.state, s.board, c, 5, null, () => 6, s.ctx, []);
  assert.ok(!s.state.players[0].inventory.equipment[0].jammed, 'the last one gone: everything works again');
  assert.ok(s.state.won);
});
