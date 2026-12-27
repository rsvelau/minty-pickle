// Character stats in play, phase 1 (docs/STATS_AND_CARDS_SPEC.md): grades, badged numbers, characters on
// players, the switch and the save migration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GridState } from '../src/core/state.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, migrateState, RULES_VERSION } from '../src/game/rules.js';
import { armMonster, scaledFx, statShift } from '../src/game/equipmentPlay.js';
import { EQUIPMENT_CARDS, EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { GRADE_MOD, GRADES, STATS, CHARACTER_BY_ID, statMod } from '../src/game/cards/characters.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';

// Test characters: everything at one grade.
for (const g of GRADES) CHARACTER_BY_ID[`all-${g}`] = { id: `all-${g}`, name: `All ${g}`, stats: Object.fromEntries(STATS.map((s) => [s.id, g])) };
const as = (character) => ({ state: { config: { stats: true } }, pl: { character } });
const ability = (card, name) => EQUIPMENT_BY_ID[card].abilities.find((a) => a.name === name);
const fxAt = (card, name, character, stats = true) => {
  const a = ability(card, name);
  return scaledFx(a.fx, a, { character }, { config: { stats } });
};

test('grades: E −3 … B 0 … SS +3; no character (or stats off) is B in everything', () => {
  assert.deepEqual(GRADE_MOD, { E: -3, D: -2, C: -1, B: 0, A: 1, S: 2, SS: 3 });
  assert.equal(statMod(CHARACTER_BY_ID.monica, 'marksmanship'), -2);
  assert.equal(statMod(null, 'fighting'), 0);
  assert.equal(fxAt('kitchen-knife', 'Pierce', null).dmg, 5);
  assert.equal(fxAt('kitchen-knife', 'Pierce', 'monica', false).dmg, 5, 'Character stats off');
  assert.equal(statShift(as('all-B').state, as('all-B').pl, ability('kitchen-knife', 'Pierce')).shift, 0);
});

test('badged numbers: max(1, printed + modifier × badges)', () => {
  assert.equal(fxAt('kitchen-knife', 'Pierce', 'monica').dmg, 3);            // 5 − 2 (Marksmanship D)
  assert.equal(fxAt('hunting-rifle', 'Sniper Shots', 'all-E').dmg, 9);       // 18 − 3 × 3
  assert.equal(fxAt('hunting-rifle', 'Sniper Shots', 'all-SS').dmg, 27);     // 18 + 3 × 3
  assert.equal(fxAt('molotov-cocktail', 'Immolate', 'all-E').dmg, 1);       // 3 − 3, at least 1
  assert.equal(fxAt('iron-chain', 'Lock', 'all-B').hp, 12);
  assert.equal(fxAt('iron-chain', 'Lock', 'all-E').hp, 8);                   // 12 − 2 × 2 (Engineering Potency)
  assert.equal(fxAt('fencing-shoes', 'Close Gap', 'all-SS').move, 7);
  assert.equal(fxAt('crystal-talisman', 'Bind', 'all-A').moveDown, 9);
  assert.equal(fxAt('dragons-breath-shotgun', 'Stock Strike', 'all-E').bonusNext, 1);
  assert.equal(fxAt('salt-lick', 'Salt Circle', 'all-SS').saltTurns, 4);
  assert.equal(fxAt('salt-lick', 'Salt Circle', 'all-C').saltTurns, 1);
  assert.equal(fxAt('salt-lick', 'Salt Circle', 'all-A').saltTurns, 2);
  // Unbadged skills never change.
  assert.equal(fxAt('witch-hunters-sword', 'Bless', 'all-E'), ability('witch-hunters-sword', 'Bless').fx);
  // 'die' damage keeps the die, with the shift to apply.
  assert.equal(fxAt('baseball-bat', 'Bludgeon', 'all-E').dmgShift, -3);
});

test('every badge is on the skills the spec lists, one badged number per skill', () => {
  const badged = EQUIPMENT_CARDS.flatMap((c) => c.abilities.filter((a) => a.stat).map((a) => `${a.name}:${a.stat.id}:${a.stat.n}:${a.stat.on}`));
  for (const want of ['Pierce:marksmanship:1:dmg', 'Sniper Shots:marksmanship:3:dmg', 'Controlled Shots:marksmanship:2:dmg', 'Shatter:fighting:2:dmg',
    'Lock:engineering:2:hp', 'Bind:arcane:1:moveDown', 'Salt Circle:alchemy:1:saltTurns', 'Close Gap:speed:1:move', 'Stock Strike:fighting:1:bonusNext', 'Gaffe:fighting:1:dmg'])
    assert.ok(badged.includes(want), want);
  for (const c of EQUIPMENT_CARDS) for (const a of c.abilities) if (a.stat) {
    const v = a.fx[a.stat.on];
    assert.ok(typeof v === 'number' || v === 'die' || v === 'sum' || v === 'face' || v === 'high', `${c.name} ${a.name}: ${a.stat.on} is ${v}`);
  }
  for (const name of ['Bless', 'Seal', 'Breach', 'Illuminate', 'Spotlight', 'Barrier', 'Rally', 'Drink', 'Lunge'])
    assert.ok(EQUIPMENT_CARDS.every((c) => c.abilities.every((a) => a.name !== name || !a.stat)), `${name} has no badge`);
});

// A street; the player at (10,5) with `character`, a Wendigo (health 20, toughness 1) next to them.
function fight(character, { items = [], pool = [], kind = 'wendigo' } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 1, monster: 'none' }, characters: [character] });
  const pl = state.players[0];
  pl.pos = g.index(10, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = [];
  state.phase = 'slotting';
  const monster = { id: 'm1', kind, pos: g.index(11, 5), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  state.midnightRound = state.round - 3;
  const use = (item, ab, dice) => applyAction(state, board, { type: 'use', item, ability: ab, dice });
  return { state, pl, monster, use };
}

test('in play: Monica’s Pierce deals 5 − 2 = 3, logged with the working', () => {
  const { state, monster, use } = fight('monica', { items: ['kitchen-knife'], pool: [3] });
  assert.ok(use(0, 0, [0]).ok);
  assert.equal(monster.hp, 18);                       // 3 − toughness 1
  assert.match(state.log.join('\n'), /5 − 2 \(Marksmanship D\) = 3 damage − toughness 1: 2 gets through/);
});

test('in play: a die skill at E is the die − 3, at least 1', () => {
  const { monster, use } = fight('all-E', { items: ['firemans-axe'], pool: [4] });   // Chop [4+]: toughness −1, then 🎲
  assert.ok(use(0, 0, [0]).ok);
  assert.equal(monster.hp, 19);                       // max(1, 4 − 3) = 1, toughness 1 − 1 = 0
});

test('order: stat, then Stock Strike’s bonus, then doubling, then toughness', () => {
  const { pl, monster, use } = fight('monica', { items: ['kitchen-knife'], pool: [3] });
  pl.mods = { doubleAttack: true };                   // Bless
  monster.mods = { bonusNext: 3 };                    // Stock Strike at B
  assert.ok(use(0, 0, [0]).ok);
  assert.equal(monster.hp, 20 - ((3 + 3) * 2 - 1));   // (5 − 2 + 3) × 2 = 12, − toughness 1
});

test('stats off, or no character: the game as it was', () => {
  for (const [ch, stats] of [[null, true], ['all-E', false]]) {
    const f = fight(ch, { items: ['kitchen-knife'], pool: [3] });
    if (!stats) f.state.config.stats = false;
    assert.ok(f.use(0, 0, [0]).ok);
    assert.equal(f.monster.hp, 16);                   // 5 − 1
  }
});

test('players carry their character; the Character stats switch is on by default', () => {
  const { grid } = gridFromMap(JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url))));
  const board = createBoard(grid);
  const { state } = newGame(board, { seed: 2, config: { players: 3 }, characters: ['mikey', 'nobody', null] });
  assert.deepEqual(state.players.map((p) => p.character), ['mikey', null, null]);
  assert.equal(state.config.stats, true);
  assert.equal(state.version, RULES_VERSION);
});

test('migration 5 → 7: characters from the names, stats off so the save plays as it did', () => {
  const state = { version: 5, config: {}, players: [{ name: 'Monica' }, { name: 'P2' }], seenMarkers: [] };
  migrateState(state);
  assert.equal(state.version, RULES_VERSION);
  assert.deepEqual(state.players.map((p) => p.character), ['monica', null]);
  assert.equal(state.characters.monica.name, 'Monica', 'and it carries her (save format 7)');
  assert.equal(state.config.stats, false);
});

test('golden: with stats off, a seeded bot game with characters plays exactly as one without', () => {
  const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
  const run = (setup) => {
    const board = createBoard(gridFromMap(MAP).grid);
    const { state } = newGame(board, { seed: 4242, scout: true, followStreets: true, config: { players: 4, monsterPick: 'werewolf', ...setup.config }, characters: setup.characters });
    const bot = makeBot(board, { expert: true });
    for (let n = 0; n < 2500 && state.phase !== 'over'; n++) {
      const a = bot.act(publicState(state)) ?? { type: 'end', seat: state.cur };
      if (!applyAction(state, board, a).ok) applyAction(state, board, { type: 'end', seat: state.cur });
    }
    return state.log.join('\n');
  };
  assert.equal(run({ config: { stats: false }, characters: ['mikey', 'dylan', 'monica', 'susan'] }), run({ config: {} }));
});
