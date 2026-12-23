// The shorter evening (docs/PACE.md step 5): 9 rounds to midnight, and each search finds more.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, startMinutes, formatClock, defaultConfig } from '../src/game/rules.js';
import { tutorialSetup } from '../src/game/tutorialNight.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const board = () => createBoard(gridFromMap(MAP).grid);

// The evening played by the bots: what each search brought.
function searches(config) {
  const b = board();
  const { state } = newGame(b, { seed: 4, config: { players: 4, monsterPick: 'goblin', ...config } });
  const bot = makeBot(b, { expert: true }), out = [];
  for (let k = 0; k < 3000 && !state.midnightDone && state.phase !== 'over'; k++) {
    const seat = state.cur, white = state.players[seat].white;
    let r = applyAction(state, b, bot.act(publicState(state)) ?? { type: 'end', seat });
    if (!r.ok) r = applyAction(state, b, { type: 'end', seat });
    const obols = r.events.filter((e) => e.type === 'obol');
    if (obols.length === 1 && r.events.some((e) => e.type === 'collect' && e.marker === 'investigation')) {
      out.push({ obol: obols[0].obol, dice: state.players[seat].white - white, cards: r.events.filter((e) => e.type === 'card' && e.deck === 'equipment').length });
    }
  }
  return { state, out };
}

test('the evening is 9 rounds, from 11:15 PM', () => {
  assert.equal(defaultConfig().turnsToMidnight, 9);
  const { state } = newGame(board(), { seed: 1 });
  assert.equal(formatClock(startMinutes(state)), '11:15 PM');
});

test('a search gives a white die, and an Equipment find two cards', () => {
  const { state, out } = searches({});
  assert.equal(state.midnightRound, 10 - (state.clockShift ?? 0));
  const plain = out.filter((s) => s.obol === 'evidence' || s.obol === 'equipment'), eq = out.filter((s) => s.obol === 'equipment');
  assert.ok(plain.length && eq.length);
  for (const s of plain) assert.equal(s.dice, 1);
  for (const s of eq) assert.equal(s.cards, 2);
});

test('a game saved before keeps its own rules; the tutorial keeps its 12 rounds', () => {
  const { out } = searches({ searchDie: undefined, equipmentFind: undefined, turnsToMidnight: 12 });
  const eq = out.filter((s) => s.obol === 'equipment');
  assert.ok(eq.length);
  for (const s of eq) assert.deepEqual([s.dice, s.cards], [0, 1]);
  const c = tutorialSetup(board().grid).config;
  assert.deepEqual([c.turnsToMidnight, c.searchDie, c.equipmentFind], [12, 0, 1]);
});
