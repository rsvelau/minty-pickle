// The fixes from the campaign playtest of 2026-12-28 (docs/playtests/2026-12-28.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GridState } from '../src/core/state.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { publicState, nameMonster, revealEvidence, keepMark } from '../src/game/mystery.js';
import { spawnMonsters } from '../src/game/monsters.js';
import { outdoorsBy } from '../src/game/barghestPack.js';
import { cardFits } from '../src/game/cluePlaces.js';
import { makeBot } from '../src/game/bot.js';
import { EQUIPMENT_BY_ID, EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';
import { newProfile } from '../src/game/profile.js';
import { operationPicks } from '../src/game/home/costs.js';
import { newPick, pickPile, chooseCarried, carriedOf, picksLeft, dealPile } from '../src/game/home/gear.js';
import { seeded } from '../src/game/home/base.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const hunt = (monster, seed) => {
  const board = createBoard(gridFromMap(MAP).grid);
  const { state } = newGame(board, { seed, config: { players: 2, monster: 'mystery', monsterPick: monster } });
  return { board, state };
};
const ctx = { log: () => {}, randInt: () => 0, time: () => '', cellLabel: (x, y) => `${x},${y}` };

test('the mark is true: searching it turns the Lair over, and no other search does while a card is left', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { board, state } = hunt('malformed-werewolf', seed);
    const m = state.mystery;
    assert.equal(nameMonster(state, m.monster, ctx, []), null);
    const mark = m.spawnCell, lairN = m.deck.findIndex((c) => c.kind === 'lair');
    // Somewhere else first, with the Lair's own card chosen: another turns over.
    const other = board.grid.cells.findIndex((c, i) => c.marker === 'investigation' && i !== mark);
    m.pendingReveal = { cell: other, seat: 0 };
    revealEvidence(state, board, lairN, ctx, []);
    assert.notEqual(m.found.at(-1).kind, 'lair', `seed ${seed}`);
    assert.equal(m.spawnCell, mark);
    // Then the mark.
    m.pendingReveal = { cell: mark, seat: 0 };
    revealEvidence(state, board, m.deck.findIndex((c, n) => !m.flipped.includes(n)), ctx, []);
    assert.equal(m.found.at(-1).kind, 'lair', `seed ${seed}`);
    if (cardFits(board.grid, m.deck[lairN], mark)) assert.equal(m.spawnCell, mark);
  }
});

test('the marked space searched, and no Lair there: the mark moves at once, to an open spot', () => {
  const { board, state } = hunt('malformed-werewolf', 4);
  const m = state.mystery;
  keepMark(state, board, ctx);
  nameMonster(state, m.monster, ctx, []);
  const mark = m.spawnCell;
  keepMark(state, board, ctx);
  assert.equal(m.spawnCell, mark, 'nothing searched: it stays');
  state.used.push(mark);
  const lines = [];
  keepMark(state, board, { ...ctx, log: (_, t) => lines.push(t) });
  assert.notEqual(m.spawnCell, mark);
  assert.ok(!state.used.includes(m.spawnCell));
  assert.match(lines[0], /The mark moves/);
  assert.equal(publicState(state).mystery.spawnCell, m.spawnCell, 'the players see it');
});

test('the Barghests rise out of doors, by the Lair, with the run of the town', () => {
  for (const id of ['barghest', 'barghest-pack', 'alpha-pack']) for (let seed = 1; seed <= 5; seed++) {
    const { board, state } = hunt(id, seed);
    const lair = board.grid.cells.findIndex((c) => c.walkable && c.area === 'indoor');
    state.mystery.spawnCell = lair;
    spawnMonsters(state, board, [], () => 0.5, () => {});
    for (const mon of state.monsters) assert.equal(board.grid.cells[mon.pos].area, 'outdoor', `${id} ${seed}`);
  }
  // A walled yard is no way out.
  const g = new GridState(8, 3);
  for (let i = 0; i < 24; i++) g.apply(i, { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(0, 0), { area: 'indoor', sub: 'house' }, { silent: true });
  g.setEdge('v', 2, 0, 'wall', { silent: true }); g.setEdge('h', 1, 1, 'wall', { silent: true });
  assert.equal(outdoorsBy(createBoard(g), g.index(0, 0)), g.index(0, 1));
});

test('companions: no card to someone without the dice for it, and never a gift straight back', () => {
  const { board, state } = hunt('malformed-werewolf', 2);
  state.phase = 'idle'; state.cur = 0; state.mystery.guess = { id: 'x', seat: 0, correct: false };
  const [a, b] = state.players;
  b.pos = a.pos; a.white = b.white = 0;
  const three = EQUIPMENT_CARDS.find((c) => c.id === 'compact-revolver');
  const item = (id) => ({ id, label: EQUIPMENT_BY_ID[id].name });
  const set = () => { a.inventory.equipment = [item(three.id), item('baseball-bat')]; b.inventory.equipment = []; state.handedOver = null; b.injuries = { P: 0, M: 0, S: 0 }; };
  const act = () => makeBot(board, { expert: true }).act(publicState(state));
  set();
  assert.equal(act().type, 'give', 'they share with an empty-handed teammate');
  set();
  b.injuries.P = 3;
  const x = act();
  assert.ok(x.type !== 'give' || a.inventory.equipment[x.item].id !== three.id, "not three dice's worth of gun at Death's Door");
  // A gift given: not handed back.
  set();
  b.inventory.equipment = [item('baseball-bat')];
  a.inventory.equipment = [item(three.id)];
  assert.ok(applyAction(state, board, { type: 'give', item: 0, to: 1, seat: 0 }).ok);
  state.cur = 1; state.handedOver = null; state.phase = 'idle';
  const y = act();
  assert.ok(y.type !== 'give' || b.inventory.equipment[y.item].id !== three.id);
});

test('an Operation brings home more cards the longer it is, one a night by name (designer, 2026-12-28)', () => {
  assert.deepEqual([2, 3, 4, 5].map((n) => operationPicks(n, true).picks), [5, 7, 9, 11]);
  assert.deepEqual(operationPicks(3, false), { picks: 6, open: 3 }, 'called off after three');
  assert.deepEqual(operationPicks(0, false), { picks: 2, open: 1 }, 'called off with nothing won');
  const p = newProfile('O');
  const found = EQUIPMENT_CARDS.slice(0, 14).map((c) => ({ id: c.id, quality: 0 }));
  const pick = newPick(p, found, seeded(6), carriedOf(found.slice(0, 3)), operationPicks(2, true));
  assert.equal(pick.open, 2);
  const mine = pick.cards.map((c, k) => (c.carried ? k : -1)).filter((k) => k >= 0);
  assert.ok(chooseCarried(p, pick, mine[0]).ok);
  assert.equal(chooseCarried(p, pick, mine[0]).ok, false, 'not the same one twice');
  assert.ok(chooseCarried(p, pick, mine[1]).ok);
  assert.equal(pick.open, 0);
  assert.equal(picksLeft(pick), 3);
  // Fewer cards than picks: all of them, and what they carried comes home identified.
  const q = newProfile('P'), all = newPick(q, found.slice(0, 4), seeded(1), carriedOf(found.slice(0, 1)), operationPicks(2, true));
  assert.ok(all.done && all.taken.length === 4 && !all.open);
  assert.equal(q.home.armory.find((s) => s.cardId === found[0].id).state, 'known');
});

test('the pick: one card the team carried, by name; the rest blind', () => {
  const p = newProfile('G');
  const found = EQUIPMENT_CARDS.filter((c) => c.rarity && c.rarity !== 'common').slice(0, 8).map((c) => ({ id: c.id, quality: 0 }));
  const carried = carriedOf([{ id: found[3].id }, { id: found[5].id, loadout: 'x' }, { id: 'not-in-the-pile' }]);
  const pick = newPick(p, found, seeded(6), carried);
  assert.deepEqual(pick.cards.filter((c) => c.carried).map((c) => c.cardId), [found[3].id], 'an Armory piece comes home by itself');
  assert.equal(pick.open, 1);
  const k = pick.cards.findIndex((c) => c.carried);
  assert.equal(pickPile(p, pick, 0).ok, false, 'the carried card first');
  assert.equal(chooseCarried(p, pick, k === 0 ? 1 : 0).ok, false, 'only what they carried');
  assert.ok(chooseCarried(p, pick, k).ok);
  assert.equal(p.home.armory.find((s) => s.cardId === found[3].id).state, 'known');
  assert.equal(picksLeft(pick), 1);
  assert.equal(chooseCarried(p, pick, k).ok, false, 'once');
  for (const n of [0, 1, 2].filter((n) => n !== k).slice(0, 1)) assert.ok(pickPile(p, pick, n).ok);
  assert.ok(pick.done);
  // Passed: both blind. Nothing carried: as it always was.
  const q = newPick(newProfile('H'), found, seeded(6), carried);
  assert.ok(chooseCarried(p, q, null).ok);
  assert.equal(picksLeft(q), 2);
  assert.equal(newPick(newProfile('I'), found, seeded(6)).open, 0);
  assert.ok(dealPile(found, () => 0, carried).every((c) => !(c.carried && c.cursed)), 'never Cursed');
});
