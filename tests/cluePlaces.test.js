// Clue places (designer, 2026-12-17; src/game/cluePlaces.js): every clue shows where it makes sense. A fitting card
// is dealt first; if none fits, the picture appears at the nearest space that does, and the Lair rises there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { revealEvidence, revealMonster } from '../src/game/mystery.js';
import { OBSERVATIONS, LAIRS } from '../src/game/cards/evidence.js';
import { PLACES, placeOf, cardFits, fitsPlace, shownCell, anchorOf, standable } from '../src/game/cluePlaces.js';
import { shuffleMarkers, applyLayout } from '../src/core/markerLayout.js';

const MAPS = ['hawthorn-bend', 'elderwood-manor', 'cape-lament'].map((name) => ({
  name, json: JSON.parse(readFileSync(new URL(`../src/maps/${name}.json`, import.meta.url))),
}));
const CARDS = [...Object.keys(OBSERVATIONS).map((code) => ({ kind: 'observation', code })), ...Object.keys(LAIRS).map((code) => ({ kind: 'lair', code }))];
const name = (c) => (c.kind === 'lair' ? LAIRS : OBSERVATIONS)[c.code].label;
const cheb = (g, a, b) => { const p = g.coords(a), q = g.coords(b); return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)); };
const ctx = { log: () => {}, cellLabel: (x, y) => `${x},${y}`, time: () => '', randInt: (s, n) => n - 1 };

test('every Observation and Lair names a place the rules know', () => {
  for (const c of CARDS) assert.ok(PLACES[placeOf(c)], `${name(c)}: ${placeOf(c)}`);
});

test('every clue\'s place is somewhere on each of the three maps, and what leans on a door, wall or window finds one', () => {
  for (const { name: map, json } of MAPS) {
    const { grid } = gridFromMap(json);
    for (const c of CARDS) {
      const at = grid.cells.map((_, i) => i).filter((i) => cardFits(grid, c, i));
      assert.ok(at.length > 0, `${map}: nowhere for ${name(c)} (${placeOf(c)})`);
      if (['door', 'roomDoor', 'wall', 'corner', 'window', 'roomWindow', 'water', 'outsideWall', 'nearFrontDoor'].includes(placeOf(c))) {
        for (const i of at) assert.ok(anchorOf(grid, c, i), `${map}: ${name(c)} at ${i} has nothing to lean on`);
      }
    }
  }
});

// A game on Hawthorn Bend with a known deck: every Observation but one belongs in a room; the Lair too.
function game() {
  const board = createBoard(gridFromMap(MAPS[0].json).grid);
  const { state } = newGame(board, { seed: 5, config: { players: 1 } });
  const m = state.mystery;
  m.deck = [{ kind: 'observation', code: 'CK' }, { kind: 'observation', code: 'VN' }, { kind: 'observation', code: 'GS' }, { kind: 'lair', code: 'UR' }];
  m.flipped = []; m.found = [];
  const g = board.grid;
  const street = g.cells.findIndex((c, i) => c.sub === 'street' && standable(g, i) && fitsPlace(g, 'street', i));
  return { board, state, m, g, street };
}

test('fit first: a card that belongs where it was found is dealt before one that does not', () => {
  const { board, state, m, street } = game();
  m.pendingReveal = { cell: street };
  revealEvidence(state, board, 0, ctx, []);    // the stopped clocks were on top, but this is a street
  assert.equal(m.found[0].code, 'VN', 'the missing posters, the one card that fits a street');
  assert.equal(m.found[0].shown, street);
  assert.deepEqual(m.flipped, [0]);
  assert.equal(m.deck.filter((c) => c.code === 'CK').length, 1, 'the clocks are still face down');
});

test('the trail: with no card left that fits, the picture shows at the nearest space that does', () => {
  const { board, state, m, g, street } = game();
  m.deck = m.deck.filter((c) => c.code !== 'VN');
  const events = [];
  m.pendingReveal = { cell: street };
  revealEvidence(state, board, 0, ctx, events);
  const f = m.found[0];
  assert.equal(f.cell, street, 'found on the street');
  assert.ok(cardFits(g, f, f.shown) && g.cells[f.shown].area === 'indoor', 'its picture is in a room');
  const best = Math.min(...g.cells.map((_, i) => i).filter((i) => cardFits(g, f, i)).map((i) => cheb(g, street, i)));
  assert.equal(cheb(g, street, f.shown), best, 'the nearest room');
  assert.equal(events[0].shown, f.shown, 'the board is told where');
  // A second one avoids the space the first one shows on, when another is as near.
  m.pendingReveal = { cell: street };
  revealEvidence(state, board, 1, ctx, []);
  const ties = g.cells.map((_, i) => i).filter((i) => cardFits(g, m.found[1], i) && cheb(g, street, i) === best);
  if (ties.length > 1) assert.notEqual(m.found[1].shown, f.shown);
});

test('the Lair rises where its picture is', () => {
  const { board, state, m, g, street } = game();
  m.deck = [{ kind: 'lair', code: 'UR' }];
  m.pendingReveal = { cell: street };
  revealEvidence(state, board, 0, ctx, []);
  assert.notEqual(m.spawnCell, street);
  assert.equal(m.spawnCell, m.found[0].shown);
  assert.equal(g.cells[m.spawnCell].area, 'indoor');
});

test('a Lair still hidden at midnight is dealt to an open investigation spot that fits it', () => {
  for (const { name: map, json } of MAPS) {
    const layouts = JSON.parse(readFileSync(new URL(`../src/maps/${map}.layouts.json`, import.meta.url))).seeds.slice(0, 6);
    for (const [n, seed] of layouts.entries()) {
      const grid = gridFromMap(json).grid;
      applyLayout(grid, shuffleMarkers(grid, seed).cells);
      const board = createBoard(grid);
      const { state } = newGame(board, { seed: 11 + n, config: { players: 1 } });
      const m = state.mystery;
      const lair = m.deck.find((c) => c.kind === 'lair');
      const fitting = grid.cells.map((c, i) => i).filter((i) => grid.cells[i].marker === 'investigation' && cardFits(grid, lair, i));
      if (fitting.length) assert.ok(fitting.includes(m.spawnCell), `${map} ${seed}: the planned Lair spot fits`);
      else assert.ok(cardFits(grid, lair, m.spawnCell), `${map} ${seed}: the planned Lair space fits`);
      revealMonster(state, board, ctx, []);
      const found = m.found.find((f) => f.kind === 'lair');
      assert.ok(cardFits(grid, found, found.shown), `${map} ${seed}: ${name(found)} at a place it belongs`);
      assert.equal(m.spawnCell, found.shown);
    }
  }
});
