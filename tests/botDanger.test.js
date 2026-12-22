// The bots and danger (designer, 2026-12-22: "a bot must not die foolishly"): what a monster's declared actions would do
// to an investigator counts every blow, and Death's Door means any of them kills.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { hitsAt } from '../src/game/monsterTurn.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const redcap = () => {
  const board = createBoard(gridFromMap(MAP).grid);
  const { state } = newGame(board, { seed: 6, startMode: 'midnight', config: { players: 1, monsterPick: 'redcap' } });
  applyAction(state, board, { type: 'roll', seat: 0 });
  const m = state.monsters[0], p = state.players[0];
  const beside = board.grid.cells.findIndex((c, i) => c.walkable && Math.abs(board.grid.coords(i).x - board.grid.coords(p.pos).x) + Math.abs(board.grid.coords(i).y - board.grid.coords(p.pos).y) === 1);
  m.pos = beside;
  return { board, state, m, p };
};

test('two declared attacks on the same investigator are two hits', () => {
  const { board, state, m, p } = redcap();
  const blow = { roll: 1, name: 'Blow', kind: 'physical', ops: [{ op: 'attack', dmg: { dice: 1 } }] };
  m.intents = [blow];
  assert.deepEqual(hitsAt(state, board, m, 0, p.pos), ['P']);
  m.intents = [blow, blow];
  assert.deepEqual(hitsAt(state, board, m, 0, p.pos), ['P', 'P']);
});

test('asking about another space changes nothing', () => {
  const { board, state, m } = redcap();
  const was = JSON.stringify(state);
  hitsAt(state, board, m, 0, board.startCell());
  assert.equal(JSON.stringify(state), was);
});

// One bot turn for seat 0, as the game runs it. Returns the actions it took.
function botTurn(board, state) {
  const bot = makeBot(board, { expert: true }), did = [];
  for (let k = 0; k < 60 && state.phase !== 'over' && (k === 0 || state.cur === 0); k++) {
    const a = bot.act(publicState(state)) ?? { type: 'end', seat: 0 };
    did.push(a);
    if (!applyAction(state, board, a).ok) applyAction(state, board, { type: 'end', seat: 0 });
    if (a.type === 'end') break;
  }
  return did;
}

test('a bot with a Medical Kit treats a badly hurt teammate beside it', () => {
  const board = createBoard(gridFromMap(MAP).grid);
  const { state } = newGame(board, { seed: 6, config: { players: 2 } });
  state.players[0].inventory.equipment = [{ id: 'medical-kit' }];
  state.players[1].injuries = { P: 2, M: 0, S: 0 };
  assert.equal(state.players[0].pos, state.players[1].pos);
  botTurn(board, state);
  assert.equal(state.players[1].injuries.P, 0);
});

test('at Death’s Door a bot leaves an Investigation to its teammates, and refuses to calm the Insane Survivor', () => {
  const board = createBoard(gridFromMap(MAP).grid);
  const { state } = newGame(board, { seed: 6, config: { players: 2 } });
  const bot = makeBot(board, { expert: true });
  const ask = (injuries) => {
    state.players[0].injuries = injuries;
    state.phase = 'asking'; state.ask = { i: state.players[0].pos };
    return bot.act(publicState(state)).yes;
  };
  assert.equal(ask({ P: 0, M: 0, S: 0 }), true);
  assert.equal(ask({ P: 0, M: 0, S: 3 }), false);
  const event = (injuries) => {
    state.players[0].injuries = injuries;
    state.phase = 'eventing'; state.pendingEvent = { id: 'insane-survivor' };
    return bot.act(publicState(state)).choice;
  };
  assert.equal(event({ P: 0, M: 0, S: 0 }), 'live');
  assert.equal(event({ P: 0, M: 0, S: 3 }), 'die');
});
