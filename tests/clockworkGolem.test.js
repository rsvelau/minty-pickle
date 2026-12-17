// The Clockwork Golem (designer, 2026-12-16 pitch; 2026-12-17): ★★★★, the first cousin: the Golem's rules (Emet,
// Literal, Topple) with the Gremlin's Sabotage; the Golem's evidence with Sabotaged Machinery for Odd Tracks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { spoilsFor } from '../src/game/gremlin.js';

const CG = MONSTER_BY_ID['clockwork-golem'];
const GO = MONSTER_BY_ID.golem;
const item = (id, more = {}) => ({ id, label: EQUIPMENT_BY_ID[id].name, ...more });

function setup() {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...[[6, 4], [12, 4]][n]); pl.defense = []; pl.inventory.equipment = []; });
  const monster = { id: 'm1', kind: 'clockwork-golem', pos: g.index(5, 4), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => 5, random: () => 0.5 };
  return { g, board, state, monster, ctx };
}

test('a cousin: the Golem\'s evidence but one Observation, the Gremlin\'s Sabotaged Machinery; its own set', () => {
  assert.equal(CG.cousinOf, 'golem');
  assert.equal(CG.family, undefined, 'a cousin, not a sibling');
  assert.deepEqual([CG.evidence.attack, CG.evidence.lair], [GO.evidence.attack, GO.evidence.lair]);
  const shared = CG.evidence.observations.filter((o) => GO.evidence.observations.includes(o));
  assert.equal(shared.length, 2);
  assert.ok(CG.evidence.observations.includes('SM'));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== CG) assert.notEqual(key(c.evidence), key(CG.evidence), c.name);
});

test('the Golem\'s rules and the Gremlin\'s Sabotage on the card; every ability parses', () => {
  assert.deepEqual([CG.stars, CG.emet, CG.literal], [4, GO.emet, true]);
  assert.ok(CG.sabotage);
  assert.equal(spoilsFor('clockwork-golem', () => 0).length, 3);
  for (const a of CG.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT['clockwork-golem'].says[a.name], a.name); }
});

test('Literal and Sabotage: it goes for whoever struck it, and its blow jams their best weapon', () => {
  const s = setup();
  const far = s.state.players[1];
  far.inventory.equipment = [item('witch-hunters-sword')];
  s.monster.grudge = far.seat;   // they struck at it
  const a = CG.abilities.find((x) => x.name === 'Unbidden');
  s.monster.intents = [{ roll: 6, ability: 2, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
  executeIntent(s.state, s.board, s.monster, s.ctx, []);
  const { x } = s.g.coords(s.monster.pos);
  assert.equal(x, 11, 'it walked to the one it hates, past the nearer one');
  assert.ok(far.inventory.equipment[0].jammed, 'the blow got through and jammed their sword');
});

test('killed: everything comes unjammed', () => {
  const s = setup();
  s.state.players[0].inventory.equipment = [item('witch-hunters-sword', { jammed: true })];
  s.monster.hp = 1;
  hurtMonster(s.state, s.board, s.monster, 20, null, () => 6, s.ctx, []);
  assert.ok(!s.state.monsters.includes(s.monster));
  assert.ok(!s.state.players[0].inventory.equipment[0].jammed);
});
