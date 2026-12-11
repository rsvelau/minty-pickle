// The Equipment marker (designer, 2026-12-11): touching it gives an Equipment Obol and an Equipment card; random
// layouts deal one into each sealed room (a locked room no key on the map opens) first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { GridState, MARKERS } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { layoutRegions, shuffleMarkers, applyLayout, checkLayout } from '../src/core/markerLayout.js';
import { checkMap } from '../src/core/mapCheck.js';
import { cellLabel } from '../src/core/state.js';

test('touching an Equipment marker: an Equipment Obol and an Equipment card, once', () => {
  assert.ok(MARKERS.equipment);
  const g = new GridState(20, 26);
  const paint = (x, y, patch) => g.apply(g.index(x, y), patch, { silent: true });
  for (let x = 0; x < 20; x++) paint(x, 12, { area: 'outdoor', sub: 'street' });
  paint(19, 12, { area: 'outdoor', sub: 'start', walkable: false, facing: 3 });
  for (let x = 2; x < 18; x++) paint(x, 12, { marker: 'equipment' });   // whichever way it goes, it touches one
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5 });
  const pl = state.players[state.cur];
  const cards = pl.inventory.equipment.length, obols = pl.inventory.obolcraft.length;
  const act = (a) => applyAction(state, board, { ...a, seat: state.cur });
  assert.ok(act({ type: 'roll' }).ok);
  act({ type: 'slot', die: 0 });
  const events = [...act({ type: 'move' }).events];
  for (let guard = 0; guard < 20 && state.phase === 'choosing'; guard++) events.push(...act({ type: 'choose', cell: state.options[0].i }).events);
  const got = events.filter((e) => e.type === 'collect' && e.marker === 'equipment');
  assert.ok(got.length >= 1, 'touched one');
  assert.equal(pl.inventory.obolcraft.length, obols + got.length, 'an Equipment Obol each');
  assert.equal(pl.inventory.equipment.length, cards + got.length, 'an Equipment card each');
  for (const e of got) assert.ok(state.used.includes(e.cell), 'used up');
});

test('Elderwood Manor: every layout has an Equipment marker in each sealed hotel room (E7, F7)', () => {
  const map = JSON.parse(readFileSync(new URL('../src/maps/elderwood-manor.json', import.meta.url), 'utf8'));
  const seeds = JSON.parse(readFileSync(new URL('../src/maps/elderwood-manor.layouts.json', import.meta.url), 'utf8')).seeds;
  const { grid } = gridFromMap(map);
  const sealed = layoutRegions(grid).sealedRooms.map((r) => r.map((i) => { const { x, y } = grid.coords(i); return cellLabel(x, y); }).join(',')).sort();
  assert.deepEqual(sealed, ['E7', 'F7']);
  assert.ok(!checkMap(grid).problems.some((p) => p.code === 'unreachable'), 'no warning for sealed Equipment');
  assert.deepEqual(checkLayout(grid), []);
  for (const seed of seeds.slice(0, 200)) {
    const deal = shuffleMarkers(grid, seed);
    assert.ok(deal.ok, `seed ${seed}`);
    const g = gridFromMap(map).grid;
    applyLayout(g, deal.cells);
    for (const id of ['E7', 'F7']) {
      const i = g.cells.findIndex((c, k) => { const { x, y } = g.coords(k); return cellLabel(x, y) === id; });
      assert.equal(g.cells[i].marker, 'equipment', `seed ${seed}: ${id}`);
    }
  }
});

// Every door opener gets in (designer, 2026-12-11: "weren't there others?"): Cut the Lock, and every Breach.
const OPENERS = ['bolt-cutters', 'crowbar', 'firemans-axe', 'dragons-breath-shotgun', 'splitting-maul', 'sledgehammer', 'thermite-charge'];
for (const id of OPENERS) {
  test(`an expert bot with the ${id} opens a sealed room for its Equipment`, async () => {
    const { makeBot } = await import('../src/game/bot.js');
    const { publicState } = await import('../src/game/mystery.js');
    const { EQUIPMENT_BY_ID } = await import('../src/game/cards/equipment.js');
    const map = JSON.parse(readFileSync(new URL('../src/maps/elderwood-manor.json', import.meta.url), 'utf8'));
    const { grid } = gridFromMap(map);
    const sealed = layoutRegions(grid).sealedRooms.flat();
    grid.cells.forEach((c, i) => { if (c.marker && c.marker !== 'objective' && !sealed.includes(i)) c.marker = null; });   // nothing else to go for
    const board = createBoard(grid);
    const { state } = newGame(board, { seed: 11, followStreets: true, config: { players: 1, monsterPick: 'werewolf' } });
    state.players[0].inventory.equipment.push({ id, label: EQUIPMENT_BY_ID[id].name });
    state.seenMarkers = [...new Set([...(state.seenMarkers ?? []), ...sealed])];   // the team has seen them through the windows
    const bot = makeBot(board, { expert: true });
    for (let n = 0; n < 3000 && state.phase !== 'over' && !sealed.some((i) => state.used.includes(i)); n++) {
      const r = applyAction(state, board, bot.act(publicState(state)) ?? { type: 'end', seat: state.cur });
      if (!r.ok) applyAction(state, board, { type: 'end', seat: state.cur });
    }
    assert.ok(sealed.some((i) => state.used.includes(i)), `took a sealed cache by round ${state.round}`);
  });
}
