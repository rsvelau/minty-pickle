// Replays (roadmap phase 1): a game is its setup plus its actions, and plays out the same from them. Full expert-bot
// games against every monster, replayed on a fresh board and compared field by field.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { replay, replayOf, verifyReplay } from '../src/game/replay.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const LAYOUTS = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.layouts.json', import.meta.url))).seeds;
const freshBoard = (layout) => createBoard(gridFromMap(layout == null ? MAP : mapWithLayout(MAP, layout)).grid);

// A whole game played by expert bots (as tools/playtest.mjs does).
function botGame(monster, seed, { players = 4, layout = null, characters = ['mikey', 'dylan', 'monica', 'susan'], injuries = null, characterData } = {}) {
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

test('every monster: a full bot game replays to the very same state', () => {
  for (const [k, card] of MONSTER_CARDS.entries()) {
    const state = botGame(card.id, 1000 + k);
    assert.ok(state.replay.actions.length > 50, `${card.id}: ${state.replay.actions.length} actions logged`);
    const v = verifyReplay(freshBoard(null), state);
    assert.ok(v.ok, `${card.id}: ${v.error}`);
  }
});

test('random layouts, survivors, carried injuries and fewer players replay too', () => {
  const sv = [generateSurvivor(7, 2), generateSurvivor(8, 4)];
  const state = botGame('werewolf', 4242, { players: 2, layout: LAYOUTS[3], characters: sv.map((c) => c.id), injuries: [{ P: 2 }, null], characterData: Object.fromEntries(sv.map((c) => [c.id, c])) });
  assert.equal(state.players[0].character, sv[0].id);
  assert.deepEqual(state.players[0].injuries.P >= 0, true);
  // The survivors aren't in the lookup (a server has no roster): the setup and the record carry their data.
  assert.ok(state.replay.setup.characterData[sv[0].id]);
  assert.ok(verifyReplay(freshBoard(LAYOUTS[3]), state).ok);
});

test('stepping through: the first n actions, and a record from other rules or a tampered one is caught', () => {
  const state = botGame('barghest', 77);
  const rec = replayOf(state);
  const half = Math.floor(rec.actions.length / 2);
  const mid = replay(freshBoard(null), rec, { upTo: half });
  assert.ok(mid.ok);
  assert.equal(mid.state.replay.actions.length, half);
  assert.equal(replay(freshBoard(null), { ...rec, rulesVersion: 1 }).ok, false);
  const bad = replayOf(state);
  bad.setup.seed += 1;                                    // another seed: another night
  assert.equal(verifyReplay(freshBoard(null), { ...state, replay: bad }).ok, false);
});

test('players never receive the record (its seed gives the game away); saves keep it', () => {
  const board = freshBoard(null);
  const { state } = newGame(board, { seed: 5, config: { players: 1 } });
  applyAction(state, board, { type: 'roll', seat: 0 });
  assert.equal(publicState(state).replay, undefined);
  assert.equal(JSON.parse(JSON.stringify(state)).replay.actions.length, 1);
});
