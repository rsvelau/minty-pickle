// Faith, Rites and the sacred weapons (designer, 2026-12-03): the Bone Rosary, the Aspergillum, the Swinging Censer
// and the Ninth Nail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, migrateState } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent } from '../src/game/monsterTurn.js';
import { checkRequirement, requirementWords } from '../src/game/cards/requirements.js';
import { CHARACTER_BY_ID, STATS, powerLevel } from '../src/game/cards/characters.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';

function setup(kinds, { items = [], pool = [] } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 2, monster: 'none', stats: false } });
  const pl = state.players[0];
  pl.pos = g.index(4, 5);
  state.players[1].pos = g.index(0, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = [];
  state.phase = 'slotting';
  state.monsters = kinds.map(([kind, x], k) => { const m = { id: `m${k + 1}`, kind, pos: g.index(x, 5), prev: -1, revealed: true }; armMonster(m); return m; });
  const use = (item, ability, dice, more = {}) => applyAction(state, board, { type: 'use', item, ability, dice, ...more });
  return { state, board, pl, monster: state.monsters[0], use, g };
}

test('Rites: matching dice (pair, pair 5+, pair 2-, triple), in words', () => {
  assert.ok(checkRequirement('pair', [3, 3]));
  assert.ok(!checkRequirement('pair', [3, 4]));
  assert.ok(checkRequirement('pair 5+', [6, 6]) && !checkRequirement('pair 5+', [4, 4]));
  assert.ok(checkRequirement('pair 2-', [1, 1]) && !checkRequirement('pair 2-', [3, 3]));
  assert.ok(checkRequirement('triple', [2, 2, 2]) && !checkRequirement('triple', [2, 2]));
  assert.equal(requirementWords('pair 5+', 2), 'a pair of 5s or higher');
  assert.equal(requirementWords('triple', 3), 'three of a kind');
  // Bless, Seal and Ethereal Tap are Rites now, at the old odds (2 in 36).
  for (const [id, name, req] of [['witch-hunters-sword', 'Bless', 'pair 5+'], ['heavy-silver-crucifix', 'Seal', 'pair 2-'], ['singing-bowl', 'Ethereal Tap', 'pair 2-']])
    assert.equal(EQUIPMENT_BY_ID[id].abilities.find((a) => a.name === name).req, req);
});

test('Faith: the eighth stat; the starters stay D; an old save’s character is D in it', () => {
  assert.equal(STATS.at(-1).id, 'faith');
  assert.deepEqual(['mikey', 'dylan', 'monica', 'susan'].map((id) => CHARACTER_BY_ID[id].stats.faith), ['E', 'D', 'D', 'C']);
  for (const id of ['mikey', 'dylan', 'monica', 'susan']) assert.equal(powerLevel(CHARACTER_BY_ID[id]).rating, 'D');
  const s = setup([]);
  s.state.characters = { old: { id: 'old', name: 'Old', stats: { fighting: 'C' } } };
  migrateState(s.state);
  assert.equal(s.state.characters.old.stats.faith, 'D');
});

test('Bone Rosary: Decade deals the pair’s face × 2, badged with Faith', () => {
  const s = setup([['werewolf', 5]], { items: ['bone-rosary'], pool: [3, 4, 4, 4] });   // toughness 4
  assert.match(s.use(0, 0, [0, 1]).error, /dice don't meet/);
  assert.ok(s.use(0, 0, [1, 2]).ok);
  assert.equal(s.monster.hp, 20 - (8 - 4));
  // Faith below B costs half: Mikey (Faith E, −3) loses 1: 8 − 1 = 7; Susan (Faith C, −1) loses nothing.
  for (const [who, dmg] of [['mikey', 7], ['susan', 8], ['all-A', 9]]) {
    const m = setup([['werewolf', 5]], { items: ['bone-rosary'], pool: [4, 4] });
    m.state.config.stats = true; m.pl.character = who;
    m.state.characters = { 'all-A': { id: 'all-A', name: 'A', stats: { faith: 'A' } } };   // Faith A: +1 in full
    assert.ok(m.use(0, 0, [0, 1]).ok, who);
    assert.equal(m.monster.hp, 20 - (dmg - 4), who);
  }
});

test('Aspergillum: Sprinkle at Mid range, 3 through toughness, two weakness hits on a monster weak to Holy', () => {
  const s = setup([['ushi-oni', 6]], { items: ['aspergillum'], pool: [2, 2] });           // toughness 5, weak to Holy
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.hp, 27);
  assert.equal(s.monster.weakHits, 2);
});

test('Swinging Censer: Incense hits every monster within Close with the pair’s face + 1', () => {
  const s = setup([['banshee', 5], ['banshee', 3], ['banshee', 8]], { items: ['swinging-censer'], pool: [3, 3] });   // toughness 2
  assert.ok(s.use(0, 1, [0, 1], { target: { monster: 'm1' } }).ok);
  assert.deepEqual(s.state.monsters.map((m) => m.hp), [13, 13, 15]);                     // 3 + 1 − 2; the one 4 away is spared
});

test('The Ninth Nail: Fix needs Faith C, holds for two monster turns at toughness 0, and no teleport frees it', () => {
  const s = setup([['werewolf', 5]], { items: ['ninth-nail'], pool: [6, 6, 5, 5] });
  s.state.config.stats = true;
  s.pl.character = 'monica';                                                              // Faith D
  assert.match(s.use(0, 1, [0, 1]).error, /needs Faith C or better/);
  s.pl.character = 'susan';                                                               // Faith C
  assert.ok(s.use(0, 1, [0, 1]).ok);
  assert.equal(s.monster.immobileRounds, 2);
  assert.equal(toughnessOf(s.monster), 0);
  const ctx = { state: s.state, log: (st, t) => st.log.push(t), randInt: () => 2 };
  s.monster.intents = [{ roll: 5, name: 'Swoop', kind: 'physical', ops: [{ op: 'teleport', to: 'player' }], unknown: [] }];
  executeIntent(s.state, s.board, s.monster, ctx, []);
  assert.equal(s.monster.pos, s.g.index(5, 5), 'the Werewolf (not weak to Iron) still can’t vanish out of it');
  assert.equal(toughnessOf(s.monster), 0, 'still nailed after its first turn');
  s.monster.intents = [];
  executeIntent(s.state, s.board, s.monster, ctx, []);
  assert.equal(toughnessOf(s.monster), 4, 'free after its second');
});

test('Demons: Sprinkle blisters (−2 toughness), Incense chokes (−4 movement), Seal stops teleports, Fix holds 3 turns', () => {
  const a = setup([['ushi-oni', 6]], { items: ['aspergillum'], pool: [2, 2] });          // a Demon
  assert.ok(a.use(0, 0, [0, 1]).ok);
  assert.equal(a.monster.mods.toughDown, 2);
  const w = setup([['werewolf', 6]], { items: ['aspergillum'], pool: [2, 2] });          // not a Demon
  assert.ok(w.use(0, 0, [0, 1]).ok);
  assert.equal(w.monster.mods.toughDown, undefined);
  const c = setup([['hellhounds', 5]], { items: ['swinging-censer'], pool: [3, 3] });
  assert.ok(c.use(0, 1, [0, 1]).ok);
  assert.equal(c.monster.mods.moveDown, 4);
  const s = setup([['ushi-oni', 5]], { items: ['heavy-silver-crucifix'], pool: [1, 1] });
  assert.ok(s.use(0, 1, [0, 1]).ok);
  assert.equal(s.monster.mods.sealed, true);
  const ctx = { state: s.state, log: (st, t) => st.log.push(t), randInt: () => 2 };
  s.monster.pos = s.g.index(12, 5);
  s.monster.intents = [{ roll: 5, name: 'Swoop', kind: 'physical', ops: [{ op: 'teleport', to: 'player' }], unknown: [] }];
  executeIntent(s.state, s.board, s.monster, ctx, []);
  assert.equal(s.monster.pos, s.g.index(12, 5), 'sealed: it stays');
  const n = setup([['ushi-oni', 5]], { items: ['ninth-nail'], pool: [6, 6] });
  assert.ok(n.use(0, 1, [0, 1]).ok);
  assert.equal(n.monster.immobileRounds, 3);
});

test('Cursebreaker Dagger: Bind is gone; Break the Curse (Arcane A, three of a kind) breaks an ability for this turn and the next', () => {
  assert.ok(!EQUIPMENT_BY_ID['cursebreaker-dagger'].abilities.some((a) => a.name === 'Bind'));
  assert.ok(!EQUIPMENT_BY_ID['witch-hunters-sword'].abilities.some((a) => a.name === 'Bind'));
  const s = setup([['werewolf', 5]], { items: ['cursebreaker-dagger'], pool: [4, 4, 4] });
  s.state.config.stats = true; s.pl.character = 'susan';                                  // Arcane D
  assert.match(s.use(0, 2, [0, 1, 2]).error, /needs Arcane A or better/);
  s.pl.character = null;                                                                   // B: still not enough
  assert.match(s.use(0, 2, [0, 1, 2]).error, /needs Arcane A/);
  s.state.characters = { mage: { id: 'mage', name: 'Mage', stats: { arcane: 'A' } } };
  s.pl.character = 'mage';
  const name = 'Vicious Pursuit';
  s.monster.intents = [{ roll: 3, name, kind: 'physical', ops: [{ op: 'pursue', n: 8 }], unknown: [] }];
  assert.ok(s.use(0, 2, [0, 1, 2], { curse: name }).ok);
  assert.equal(s.monster.disabled[name], 2);
  assert.match(s.monster.intents[0].name, /broken/);
  const ctx = { state: s.state, log: (st, t) => st.log.push(t), randInt: () => 2 };
  executeIntent(s.state, s.board, s.monster, ctx, []);
  assert.equal(s.monster.pos, s.g.index(5, 5), 'the pursuit fizzled');
  assert.equal(s.monster.disabled[name], 1, 'and next turn too');
  s.monster.intents = [];
  executeIntent(s.state, s.board, s.monster, ctx, []);
  assert.equal(s.monster.disabled[name], undefined, 'then it’s back');
});

test('Legendary skills: Pyre (Faith A), Open House (Fighting A), Stigmata (Faith A)', () => {
  const A = { 'all-A': { id: 'all-A', name: 'A', stats: { faith: 'A', fighting: 'A' } } };
  const ctx = (s) => ({ state: s.state, log: (st, t) => st.log.push(t), randInt: () => 2 });
  // Pyre: toughness 0 through the next round, then back.
  const p = setup([['werewolf', 6]], { items: ['witch-hunters-sword'], pool: [3, 3, 3] });
  p.state.config.stats = true; p.state.characters = A; p.pl.character = 'all-A';
  p.pl.character = 'susan';                                                                // Faith C
  assert.match(p.use(0, 2, [0, 1, 2]).error, /needs Faith A/);
  p.pl.character = 'all-A';
  assert.ok(p.use(0, 2, [0, 1, 2]).ok);
  assert.equal(toughnessOf(p.monster), 0);
  p.monster.intents = []; executeIntent(p.state, p.board, p.monster, ctx(p), []);
  assert.equal(toughnessOf(p.monster), 0, 'still through the next round');
  p.monster.intents = []; executeIntent(p.state, p.board, p.monster, ctx(p), []);
  assert.equal(toughnessOf(p.monster), 4, 'then it’s out');
  // Open House: Knock Knock counts the team's tiers.
  const k = setup([['werewolf', 5]], { items: ['deaths-door-knocker'], pool: [5, 4] });
  k.state.config.stats = true; k.state.characters = A; k.pl.character = 'all-A';
  k.pl.injuries = { P: 1, M: 0, S: 0 };
  k.state.players[1].injuries = { P: 1, M: 1, S: 0 };
  assert.ok(k.use(0, 2, [0]).ok);
  assert.ok(k.use(0, 1, [1]).ok);
  assert.equal(k.monster.hp, 20 - (4 + 1 + 2 * 3 - 4));                                    // the die 4, Fighting A +1, 3 team tiers × 2, − toughness 4
  // Stigmata: 3 a turn for 3 turns, through toughness.
  const n = setup([['ushi-oni', 5]], { items: ['ninth-nail'], pool: [2, 2, 2] });          // hp 30, toughness 5
  n.state.config.stats = true; n.state.characters = A; n.pl.character = 'all-A';
  assert.ok(n.use(0, 2, [0, 1, 2]).ok);
  for (let t = 0; t < 4; t++) { n.monster.intents = []; executeIntent(n.state, n.board, n.monster, ctx(n), []); }
  assert.equal(n.monster.hp, 30 - 9);
  assert.equal(n.monster.bleed, undefined);
});
