// Shared by the replay tests: whole expert-bot games, and the every-monster check in shards (node --test runs each
// file in its own process, so four files share the work; between them they cover every monster card).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../../src/core/mapFormat.js';
import { mapWithLayout } from '../../src/core/markerLayout.js';
import { createBoard } from '../../src/game/board.js';
import { newGame, applyAction } from '../../src/game/rules.js';
import { makeBot } from '../../src/game/bot.js';
import { publicState } from '../../src/game/mystery.js';
import { MONSTER_CARDS } from '../../src/game/cards/monsters.js';
import { verifyReplay } from '../../src/game/replay.js';

const MAP = JSON.parse(readFileSync(new URL('../../src/maps/hawthorn-bend.json', import.meta.url)));
export const LAYOUTS = JSON.parse(readFileSync(new URL('../../src/maps/hawthorn-bend.layouts.json', import.meta.url))).seeds;
export const freshBoard = (layout) => createBoard(gridFromMap(layout == null ? MAP : mapWithLayout(MAP, layout)).grid);

// A whole game played by expert bots (as tools/playtest.mjs does).
export function botGame(monster, seed, { players = 4, layout = null, characters = ['mikey', 'dylan', 'monica', 'susan'], injuries = null, characterData } = {}) {
  const board = freshBoard(layout);
  const { state } = newGame(board, { seed, scout: true, config: { players, monsterPick: monster }, characters, injuries, characterData, gameId: `g-${seed}` });
  const bot = makeBot(board, { expert: true });
  for (let k = 0; k < 20000 && state.phase !== 'over' && state.round <= 40; k++) {
    const a = bot.act(publicState(state)) ?? { type: 'end', seat: state.cur };
    const r = applyAction(state, board, a);
    if (!r.ok && a.type !== 'end' && !applyAction(state, board, { type: 'end', seat: state.cur }).ok) break;
  }
  return state;
}

export const SHARDS = 4;
export function everyMonster(shard) {
  for (const [k, card] of MONSTER_CARDS.entries()) {
    if (k % SHARDS !== shard) continue;
    test(`${card.id}: a full bot game replays to the very same state`, () => {
      const state = botGame(card.id, 1000 + k);
      assert.ok(state.replay.actions.length > 50, `${card.id}: ${state.replay.actions.length} actions logged`);
      const v = verifyReplay(freshBoard(null), state);
      assert.ok(v.ok, `${card.id}: ${v.error}`);
    });
  }
}
