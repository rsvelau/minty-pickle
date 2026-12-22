// Bots don't stand about (designer, 2026-12-22): the monster named and nothing to do before midnight, they search on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, isMidnight } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/maps/${f}`, import.meta.url)));
const MAP = read('hawthorn-bend.json'), SEEDS = read('hawthorn-bend.layouts.json').seeds;

// Nights in which a bot waited three turns or more at an objective site, before midnight, with markers left to search.
// (All-B teams, as tools/playtest.mjs TEAM_GRADE=B; each seed idled before the errands.)
const TEAM = ['mikey', 'dylan', 'monica', 'susan'].map((id) => {
  const c = CHARACTER_BY_ID[id];
  CHARACTER_BY_ID[`${id}-B`] = { ...c, id: `${id}-B`, stats: Object.fromEntries(Object.keys(c.stats).map((k) => [k, 'B'])) };
  return `${id}-B`;
});
const NIGHTS = [['manananggal', 313841], ['duppy', 92109]];
for (const [monster, seed] of NIGHTS) {
  test(`${monster}: no bot stands still for three turns before midnight while there is something to search nearby`, () => {
    const board = createBoard(gridFromMap(mapWithLayout(MAP, SEEDS[seed % SEEDS.length])).grid);
    const { state } = newGame(board, { seed, scout: true, characters: TEAM, config: { players: 4, monsterPick: monster } });
    const bot = makeBot(board, { expert: true });
    const still = [0, 0, 0, 0], from = [];
    for (let k = 0; k < 20000 && state.phase !== 'over' && !isMidnight(state); k++) {
      const seat = state.cur, round = state.round;
      if (state.phase === 'idle') from[seat] = state.players[seat].pos;
      const a = bot.act(publicState(state)) ?? { type: 'end', seat };
      if (!applyAction(state, board, a).ok) assert.ok(applyAction(state, board, { type: 'end', seat }).ok);
      if (state.cur === seat && state.round === round) continue;
      const waiting = !state.monsters.length && state.players[seat].pos === from[seat] && state.bag.length > 0;
      still[seat] = waiting ? still[seat] + 1 : 0;
      // (The last turns are for being back in place.)
      if (state.round <= state.config.turnsToMidnight - 2) assert.ok(still[seat] < 3, `${state.players[seat].name} idle for ${still[seat]} turns at round ${state.round}`);
    }
  });
}
