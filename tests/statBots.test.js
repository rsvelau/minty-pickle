// Character stats, phase 3: bots judge skills by their own grades, and hand weapons to whoever does more
// with them (docs/STATS_AND_CARDS_SPEC.md §8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { STATS, CHARACTER_BY_ID } from '../src/game/cards/characters.js';

const only = (id, grades) => ({ id, name: id, stats: { ...Object.fromEntries(STATS.map((s) => [s.id, 'B'])), ...grades } });
CHARACTER_BY_ID.brute = only('brute', { fighting: 'SS', marksmanship: 'E' });
CHARACTER_BY_ID.shot = only('shot', { fighting: 'E', marksmanship: 'SS' });

function scene(characters, { items = [], pool = [], players = 1 } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players, monster: 'none' }, characters });
  for (const p of state.players) p.pos = g.index(10, 5);
  state.players[0].inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = []; state.phase = 'slotting';
  const monster = { id: 'm1', kind: 'werewolf', pos: g.index(11, 5), prev: -1, revealed: true };   // toughness 4
  armMonster(monster);
  state.monsters = [monster];
  return { state, board, bot: makeBot(board, { expert: true }) };
}

test('the expert picks the attack that does most at its own grades', () => {
  // A bat (🎲, Fighting) and a knife (5, Marksmanship); a 5 and a 3. At B the bat's 5 − 4 beats the knife's 5 − 4 = 1… tie-broken by the die.
  for (const [who, item] of [['brute', 0], ['shot', 1], [null, 0]]) {
    const { state, bot } = scene([who], { items: ['baseball-bat', 'kitchen-knife'], pool: [5, 3] });
    const a = bot.act(publicState(state));
    assert.equal(a.type, 'use', `${who}`);
    assert.equal(a.item, item, `${who}: ${item === 0 ? 'bat' : 'knife'}`);
  }
});

test('bots hand a weapon to a teammate on their space who does clearly more with it', () => {
  // Brute holds a rifle (Marksmanship E: 18 − 9) and a bat; Shot (Marksmanship SS) is beside them with nothing.
  const { state, board, bot } = scene(['brute', 'shot'], { items: ['hunting-rifle', 'baseball-bat'], players: 2 });
  state.phase = 'idle';
  const a = bot.act(publicState(state));
  assert.equal(a.type, 'give');
  assert.equal(a.to, 1);
  assert.equal(state.players[0].inventory.equipment[a.item].id, 'hunting-rifle');
  assert.ok(applyAction(state, board, a).ok);
  assert.notEqual(bot.act(publicState(state)).type, 'give', 'once a turn');
});

test('bots never hand over their only weapon', () => {
  const { state, bot } = scene(['brute', 'shot'], { items: ['hunting-rifle'], players: 2 });
  state.phase = 'idle';
  assert.notEqual(bot.act(publicState(state))?.type, 'give');
});
