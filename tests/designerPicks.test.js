// The designer's picks from the gap list (2026-12-04): the new rules they brought.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, abilityAt, gradeBlocks } from '../src/game/equipmentPlay.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';

function setup(kind, { items = [], pool = [], mx = 5, grades = null } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 2, monster: 'none', stats: false } });
  const pl = state.players[0];
  // A Legendary's top skill needs an A: this player's grades (the rest B).
  if (grades) { state.config.stats = true; state.characters = { tester: { stats: grades } }; pl.character = 'tester'; }
  pl.pos = g.index(4, 5);
  state.players[1].pos = g.index(3, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = [];
  state.phase = 'slotting';
  const monster = { id: 'm1', kind, pos: g.index(mx, 5), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const use = (item, ability, dice, more = {}) => applyAction(state, board, { type: 'use', item, ability, dice, ...more });
  return { state, board, pl, monster, use, g };
}

test('a requirement of one stat or another: the better one counts (the Flamethrower)', () => {
  const gout = EQUIPMENT_BY_ID['bug-sprayer-flamethrower'].abilities[0];
  const st = (alchemy, engineering) => ({ config: { stats: true }, characters: { x: { stats: { alchemy, engineering } } } });
  const pl = { character: 'x', name: 'X' };
  assert.equal(gradeBlocks(st('D', 'C'), pl, gout), null);
  assert.equal(gradeBlocks(st('B', 'E'), pl, gout), null);
  assert.match(gradeBlocks(st('D', 'E'), pl, gout), /Alchemy or Engineering C/);
});

test('Silvered Pocket Watch: Stop the Clock cancels its next declared action, then winds on a 6', () => {
  const s = setup('werewolf', { items: ['silvered-pocket-watch'], pool: [1, 6, 5, 6], mx: 6 });
  s.monster.intents = [{ name: 'Vicious Pursuit', roll: 3, ops: [] }, { name: 'Howl', roll: 5, ops: [] }];
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.deepEqual(s.monster.intents.map((i) => i.name), ['Howl']);
  assert.equal(abilityAt(s.pl.inventory.equipment[0], 0).name, 'Wind the Watch');
  s.state.turn++;
  assert.ok(s.use(0, 0, [3]).ok);
  assert.equal(abilityAt(s.pl.inventory.equipment[0], 0).name, 'Stop the Clock');
});

test('Smite the Serpent: +2 on attacks this round; double against a Demon', () => {
  const s = setup('werewolf', { items: ['saint-michaels-lance', 'kitchen-knife'], pool: [4, 4, 4, 2], grades: { faith: 'A' } });   // hp 20, toughness 4
  assert.ok(s.use(0, 2, [0, 1, 2]).ok);
  assert.ok(s.use(1, 0, [3]).ok);               // Pierce: 5 + 2 − 4
  assert.equal(s.monster.hp, 20 - 3);
  const d = setup('hellhounds', { items: ['saint-michaels-lance', 'kitchen-knife'], pool: [4, 4, 4, 2], grades: { faith: 'A' } });
  d.monster.hp = d.monster.maxHp = 30;
  assert.ok(d.use(0, 2, [0, 1, 2]).ok);
  assert.ok(d.use(1, 0, [3]).ok);               // 10 − toughness 2
  assert.equal(d.monster.hp, 30 - 8);
});

test('Hand of Glory: unseen (it won’t come for you) and you can still move', () => {
  const s = setup('werewolf', { items: ['hand-of-glory'], pool: [1, 3, 5] });
  assert.ok(s.use(0, 0, [0, 1, 2]).ok);
  assert.equal(s.pl.camoRound, s.state.round);
  assert.ok(!s.state.noMove);
});

test('Pyre-Keeper’s Torch: Firewall sets the spaces next to you burning until the end of next round; Inferno burns', () => {
  const s = setup('werewolf', { items: ['pyre-keepers-torch'], pool: [2, 5, 6, 6, 6], mx: 8, grades: { alchemy: 'A' } });
  assert.ok(s.use(0, 1, [0, 1]).ok);
  const fire = s.state.hazards.filter((h) => h.id === 'bonfire');
  assert.ok(fire.length >= 2);
  assert.ok(fire.every((h) => h.until === s.state.round + 2 && h.cell !== s.pl.pos));
  s.monster.pos = s.g.index(5, 5);
  assert.ok(s.use(0, 2, [2, 3, 4]).ok);
  assert.deepEqual(s.monster.bleed, { n: 3, dmg: 3, name: 'Inferno', kind: 'fire' });
});

test('Riot Shield: Cover turns a die into 6 defense for a teammate next to you', () => {
  const s = setup('werewolf', { items: ['riot-shield'], pool: [2] });
  assert.ok(s.use(0, 0, [0], { target: { seat: 1 } }).ok);
  assert.deepEqual(s.state.players[1].bonusDefense, [{ type: null, v: 6, label: 'Cover' }]);
});

test('Bear Spray: 2 through toughness and Blind; Sledgehammer: the total − 2, then winded', () => {
  const s = setup('werewolf', { items: ['bear-spray', 'sledgehammer'], pool: [1, 5, 6] });
  assert.ok(s.use(0, 0, [0]).ok);
  assert.equal(s.monster.hp, 18);
  assert.ok(s.monster.mods.blind);
  assert.ok(s.use(0, 0, [1, 2]).ok);           // (the spray is spent and gone) 11 − 2 − 4
  assert.equal(s.monster.hp, 13);
  assert.equal(abilityAt(s.pl.inventory.equipment[0], 0).name, 'Catch Your Breath');
});

test('Sniper Shots: the dice it needs follow Marksmanship (D [3-], B and S [4-], SS [5-])', async () => {
  const { reqFor } = await import('../src/game/equipmentPlay.js');
  const a = EQUIPMENT_BY_ID['hunting-rifle'].abilities[0];
  const at = (g) => reqFor({ config: { stats: true }, characters: { x: { stats: { marksmanship: g } } } }, { character: 'x' }, a);
  assert.equal(at('D'), '3-');
  assert.equal(at('B'), '4-');
  assert.equal(at('S'), '4-');
  assert.equal(at('SS'), '5-');
  assert.equal(reqFor({ config: { stats: false } }, {}, a), '4-');
});

test('offensive spells backfire below Arcane B: the spell fizzles and the caster takes a Physical injury', () => {
  const card = EQUIPMENT_BY_ID['grimoire'].abilities[0];
  assert.ok(card.spell);
  assert.ok(!EQUIPMENT_BY_ID['hunting-rifle'].abilities[0].spell);
  // Arcane E backfires on 1-3: try seeds until one backfires and one holds.
  let fizzled = 0, held = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = setup('werewolf', { items: ['grimoire'], pool: [1, 6], grades: { arcane: 'E' } });
    s.state.rng = seed * 7777;
    const r = s.use(0, 0, [0, 1]);
    assert.ok(r.ok, r.error);
    if (s.monster.hp === 20) { fizzled++; assert.equal(s.pl.injuries.P, 1); } else { held++; assert.equal(s.pl.injuries?.P ?? 0, 0); }
  }
  assert.ok(fizzled > 0 && held > 0, `${fizzled} / ${held}`);
  // Arcane B: never.
  const b = setup('werewolf', { items: ['grimoire'], pool: [1, 6], grades: { arcane: 'B' } });
  assert.ok(b.use(0, 0, [0, 1]).ok);
  assert.ok(b.monster.hp < 20);
});
