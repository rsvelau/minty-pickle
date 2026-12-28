// Orders for the companions (game/orders.js; designer, 2026-12-22): kept, carried out, and over when they're done.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { cellRange } from '../src/game/cards/injuries.js';
import { hitsAt } from '../src/game/monsterTurn.js';
import { inSearch } from '../src/game/orders.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/maps/${f}`, import.meta.url)));
const MAP = read('hawthorn-bend.json'), SEEDS = read('hawthorn-bend.layouts.json').seeds;
function night(seed = 11) {
  const board = createBoard(gridFromMap(mapWithLayout(MAP, SEEDS[seed % SEEDS.length])).grid);
  const { state } = newGame(board, { seed, characters: ['mikey', 'dylan', 'monica', 'susan'], config: { players: 4, bots: 3, monsterPick: 'werewolf' } });
  const bot = makeBot(board, { expert: true, controls: (s) => state.players[s].bot });
  const log = [];
  const act = (a) => applyAction(state, board, a);
  // The player (seat 0) just ends their turns; the companions play, until `stop` or `rounds` are up.
  const play = (rounds, stop = () => false) => {
    const last = state.round + rounds;
    for (let k = 0; k < 8000 && state.round < last && state.phase !== 'over' && !stop(); k++) {
      const seat = state.cur;
      const a = state.players[seat].bot ? bot.act(publicState(state)) ?? { type: 'end', seat } : { type: state.phase === 'idle' ? 'roll' : 'end', seat };
      log.push({ seat, round: state.round, ...a });
      assert.ok(act(a).ok, `${state.players[seat].name}: ${JSON.stringify(a)}`);
    }
  };
  return { board, state, act, play, log };
}

test('stay with me: they come, and stay within two spaces', () => {
  const { board, state, act, play } = night();
  const there = board.grid.cells.findIndex((c, i) => c.walkable && cellRange(board.grid, i, state.players[0].pos) === 12);
  state.players[0].pos = there;
  assert.ok(act({ type: 'order', to: 1, order: { kind: 'with', seat: 0 } }).ok);
  play(6);
  assert.ok(cellRange(board.grid, state.players[1].pos, there) <= 4, 'beside the player, or at a marker right there');
  assert.equal(state.players[1].order.kind, 'with', 'it stands until taken back');
  assert.ok(act({ type: 'order', to: 1, order: null }).ok);
  assert.equal(state.players[1].order, undefined);
});

test('bring me: the card changes hands, and the order is over', () => {
  const { state, act, play } = night();
  state.players[2].inventory.equipment.push({ id: 'crowbar', spent: [] });
  assert.equal(act({ type: 'order', to: 2, order: { kind: 'bring', seat: 0, item: 'medical-kit' } }).ok, false, 'not a card of theirs');
  assert.ok(act({ type: 'order', to: 2, order: { kind: 'bring', seat: 0, item: 'crowbar' } }).ok);
  play(5, () => !state.players[2].order);
  assert.ok(state.players[0].inventory.equipment.some((e) => e.id === 'crowbar'));
  assert.equal(state.players[2].order, undefined);
  assert.match(state.players[2].orderNote, /brought/);
});

test('search here: they search there and nowhere else, then say it is done', () => {
  const { board, state, act, play, log } = night();
  const mark = board.grid.cells.findIndex((c, i) => c.marker === 'investigation' && cellRange(board.grid, i, state.players[0].pos) > 8);
  assert.ok(act({ type: 'order', to: 3, order: { kind: 'search', cell: mark } }).ok);
  const order = state.players[3].order;
  play(11, () => !state.players[3].order);
  assert.ok(state.used.some((c) => inSearch(board.grid, order, c)), 'something there was searched');
  assert.equal(state.players[3].order, undefined, 'over within the evening');
  assert.equal(log.filter((a) => a.type === 'order' && a.to === 3).length, 1);
});

test('an order never keeps someone at Death’s Door in the way of a blow they can step out of', () => {
  // The Redcap beside both of them, about to strike; the companion (seat 0 here) was told to stay with seat 1.
  const where = (tier) => {
    const board = createBoard(gridFromMap(MAP).grid);
    const { state } = newGame(board, { seed: 6, startMode: 'midnight', config: { players: 2, monsterPick: 'redcap' } });
    const [p, lead] = state.players, m = state.monsters[0], from = p.pos;
    p.bot = true; lead.bot = false;
    p.injuries.P = tier;
    assert.ok(applyAction(state, board, { type: 'order', to: 0, order: { kind: 'with', seat: 1 } }).ok);
    applyAction(state, board, { type: 'roll', seat: 0 });
    state.pool = [{ v: 6, kind: 'black', spent: false }];
    m.pos = from;
    m.intents = [{ roll: 1, name: 'Blow', kind: 'physical', ops: [{ op: 'attack', dmg: { dice: 1 } }] }];
    m.danger = [0]; m.dangerTypes = { 0: ['P'] };
    const bot = makeBot(board, { expert: true });
    for (let k = 0; k < 40 && state.cur === 0; k++) { const a = bot.act(publicState(state)); if (!a || a.type === 'end') break; assert.ok(applyAction(state, board, a).ok, JSON.stringify(a)); }
    return { away: p.pos !== from, hit: hitsAt(state, board, m, 0, p.pos).length > 0 };
  };
  assert.deepEqual(where(0), { away: false, hit: true }, 'unhurt, they stay as told, and guard');
  assert.deepEqual(where(3), { away: true, hit: false }, 'at Death’s Door they get out of the way first');
});

test('taking over a companion, and handing them back; someone always stays yours', () => {
  const { state, act } = night();
  assert.equal(act({ type: 'control', of: 0, bot: true }).ok, false);
  act({ type: 'order', to: 1, order: { kind: 'guard', seat: 0 } });
  assert.ok(act({ type: 'control', of: 1, bot: false }).ok);
  assert.equal(state.players[1].bot, false);
  assert.equal(state.players[1].order, undefined, 'your own investigator takes no orders');
  assert.equal(act({ type: 'order', to: 1, order: { kind: 'guard', seat: 0 } }).ok, false);
  assert.ok(act({ type: 'control', of: 0, bot: true }).ok, 'you play the other one now');
  assert.ok(act({ type: 'control', of: 0, bot: false }).ok);
});

test('with the Lost Child in tow, a companion told to search sees the child to safety first, however far', () => {
  const { board, state, act } = night();
  const g = board.grid, van = board.startCell();
  const far = g.cells.map((c, i) => i).filter((i) => g.cells[i].marker === 'investigation').sort((a, b) => cellRange(g, b, van) - cellRange(g, a, van))[0];
  state.players[1].pos = far;
  state.rescues = [{ id: 'sv1', card: 'lost-child', name: 'The Lost Child', status: 'following', seat: 1, pos: far }];
  state.cur = 1; state.phase = 'idle';
  assert.ok(act({ type: 'order', to: 1, order: { kind: 'search', cell: far } }).ok);
  const bot = makeBot(board, { expert: true }), was = cellRange(g, far, van);
  for (let k = 0; k < 60 && state.cur === 1; k++) assert.ok(act(bot.act(publicState(state)) ?? { type: 'end', seat: 1 }).ok);
  assert.ok(cellRange(g, state.players[1].pos, van) < was, 'on the way to the van, not circling the marker');
  assert.equal(state.players[1].order.kind, 'search', 'and the order waits');
});

test('go there, attack it, get away (designer’s playtest, 2026-12-28)', () => {
  const { board, state, act, play } = night();
  assert.equal(act({ type: 'order', to: 1, order: { kind: 'attack' } }).ok, false, 'nothing out there yet');
  const there = board.grid.cells.findIndex((c, i) => c.walkable && !c.marker && cellRange(board.grid, i, state.players[1].pos) === 9);
  assert.ok(act({ type: 'order', to: 1, order: { kind: 'go', cell: there } }).ok);
  play(6);
  assert.equal(state.players[1].pos, there, 'there, and waiting');
  assert.equal(state.players[1].order.kind, 'go');
});

test('get away: they keep out of its reach; attack it: they go for it', () => {
  const far = (kind) => {
    const board = createBoard(gridFromMap(MAP).grid);
    const { state } = newGame(board, { seed: 6, startMode: 'midnight', config: { players: 3, bots: 2, monsterPick: 'goblin' } });
    const m = state.monsters[0], p = state.players[1];
    p.pos = board.grid.cells.findIndex((c, i) => c.walkable && cellRange(board.grid, i, m.pos) === 4);
    const from = cellRange(board.grid, p.pos, m.pos);
    const bot = makeBot(board, { expert: true });
    assert.ok(applyAction(state, board, { type: 'order', to: 1, order: { kind } }).ok);
    state.cur = 1; state.phase = 'idle';
    for (let k = 0; k < 60 && state.cur === 1 && state.phase !== 'over'; k++) assert.ok(applyAction(state, board, bot.act(publicState(state)) ?? { type: 'end', seat: 1 }).ok);
    return cellRange(board.grid, p.pos, m.pos) - from;
  };
  assert.ok(far('away') > 0, 'farther off');
  assert.ok(far('attack') < 0, 'closer');
});

test('the bot knows whether a space is worth a search order', () => {
  const { board, state } = night();
  const bot = makeBot(board, { expert: true });
  const mark = board.grid.cells.findIndex((c) => c.marker === 'investigation');
  assert.equal(bot.canSearch(publicState(state), 1, mark), true);
  board.grid.cells.forEach((c, i) => { if (c.marker) state.used.push(i); });
  // Someone has walked all round it.
  board.grid.cells.forEach((c, i) => { if (c.walkable && cellRange(board.grid, i, mark) <= 4) { state.players[0].pos = i; bot.canSearch(publicState(state), 1, mark); } });
  assert.equal(bot.canSearch(publicState(state), 1, mark), false, 'all looked into');
});
