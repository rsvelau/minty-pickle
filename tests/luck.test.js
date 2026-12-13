// Luck (designer's replacement for the spec's "bend", phase 4): every investigator may nudge a die by 1 a few
// times a game, set by their Power Level rating (E 0 … SS 6). The current four are D: 1 Luck each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { GRADES, STATS, CHARACTERS, CHARACTER_BY_ID, powerLevel, LUCK_BY_RATING } from '../src/game/cards/characters.js';
import { luckPerGame, luckLeft } from '../src/game/stats.js';

for (const g of GRADES) CHARACTER_BY_ID[`all-${g}`] = { id: `all-${g}`, name: `All ${g}`, stats: Object.fromEntries(STATS.map((s) => [s.id, g])) };

test('Power Level: stat points (E 0 … SS 6) set the rating; the four investigators are D, with 1 Luck', () => {
  for (const c of CHARACTERS) {
    const p = powerLevel(c);
    assert.ok(p.score === 7 || p.score === 8, `${c.name} ${p.score}`);   // Mikey 7, the others 8 (with Faith)
    assert.equal(p.rating, 'D', c.name);
    assert.equal(p.luck, 1, c.name);
    assert.deepEqual(p.parts, { stats: p.score, synergies: 0, quirks: 0 });
  }
  assert.deepEqual(GRADES.map((g) => powerLevel(CHARACTER_BY_ID[`all-${g}`]).rating), GRADES);
  assert.deepEqual(GRADES.map((g) => powerLevel(CHARACTER_BY_ID[`all-${g}`]).luck), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LUCK_BY_RATING, { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6 });
});

function fight(character, { items = [], pool = [], kind = 'wendigo', config = {} } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 1, monster: 'none', ...config }, characters: [character] });
  const pl = state.players[0];
  pl.pos = g.index(10, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = []; state.phase = 'slotting';
  const monster = { id: 'm1', kind, pos: g.index(11, 5), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const act = (a) => applyAction(state, board, { seat: 0, ...a });
  return { state, board, pl, monster, act };
}

test('Luck nudges a die by 1, up or down, within 1 to 6, as many times a game as the rating gives', () => {
  const { state, pl, act } = fight('mikey', { pool: [3, 6, 1] });
  assert.equal(luckPerGame(state, pl), 1);
  assert.match(act({ type: 'luck', die: 1, dir: 1 }).error, /above 6/);
  assert.match(act({ type: 'luck', die: 2, dir: -1 }).error, /below 1/);
  assert.ok(act({ type: 'luck', die: 0, dir: 1 }).ok);
  assert.equal(state.pool[0].v, 4);
  assert.equal(state.pool[0].luck, true);              // the tray draws a clover on it
  assert.ok(!state.pool[1].luck);
  assert.equal(luckLeft(state, pl), 0);
  assert.match(act({ type: 'luck', die: 0, dir: 1 }).error, /no Luck left/);
  assert.match(state.log.join('\n'), /uses Luck: 3 → 4 \(0 left this game\)/);
  const e = fight('all-E', { pool: [3] });
  assert.match(e.act({ type: 'luck', die: 0, dir: 1 }).error, /has no Luck/);
});

test('no character, Character stats off, or Luck off: no Luck (the game as it was)', () => {
  assert.equal(luckPerGame(fight(null).state, { character: null }), 0);
  const off = fight('all-SS', { config: { stats: false } });
  assert.equal(luckPerGame(off.state, off.pl), 0);
  const noLuck = fight('all-SS', { config: { luck: false } });
  assert.equal(luckPerGame(noLuck.state, noLuck.pl), 0);
  assert.equal(luckPerGame(fight('all-SS').state, fight('all-SS').pl), 6);
});

test('Luck works on a narrow spell: Bind [4, 6] with a 4 and a 5', () => {
  const { state, monster, act } = fight('mikey', { items: ['crystal-talisman'], pool: [4, 5] });
  assert.match(act({ type: 'use', item: 0, ability: 1, dice: [0, 1] }).error, /\[4, 6\]/);
  assert.ok(act({ type: 'luck', die: 1, dir: 1 }).ok);
  assert.ok(act({ type: 'use', item: 0, ability: 1, dice: [0, 1] }).ok);
  assert.ok(monster.mods.moveDown > 0);
  void state;
});

test('the expert bot spends Luck when a nudge lands a real hit, and not without Luck', () => {
  // Pierce [2-3] with a 4: one down makes a 3; 5 − toughness 1 = 4 through the Wendigo.
  const f = fight('all-B', { items: ['kitchen-knife'], pool: [4] });
  const a = makeBot(f.board, { expert: true }).act(publicState(f.state));
  assert.deepEqual({ type: a.type, die: a.die, dir: a.dir }, { type: 'luck', die: 0, dir: -1 });
  assert.ok(f.act(a).ok);
  assert.equal(makeBot(f.board, { expert: true }).act(publicState(f.state)).type, 'use', 'then it strikes');
  const e = fight('all-E', { items: ['kitchen-knife'], pool: [4] });
  assert.notEqual(makeBot(e.board, { expert: true }).act(publicState(e.state))?.type, 'luck');
});
