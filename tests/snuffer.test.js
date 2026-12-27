// The Snuffer (designer, 2026-12-27): ★★★★, the Shade family's third rung: it puts a light out as each of its turns
// starts (game/snuffer.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard, boardFromJSON } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, previewRoute, refreshThreat } from '../src/game/monsterTurn.js';
import { litAt } from '../src/game/light.js';
import { skillStatus } from '../src/game/skills.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { snufferStatus, breakerCells } from '../src/game/snuffer.js';

const S = MONSTER_BY_ID.snuffer;

// An open park 24 x 9, dark but for a path lantern at each of `lamps`; players at `ps`; it stands at `at`.
function setup({ at = [4, 4], ps = [[12, 4]], lamps = [], die = 3, sub = null } = {}) {
  const g = new GridState(24, 9);
  for (let i = 0; i < g.cells.length; i++) g.apply(i, { area: 'outdoor', sub: 'grass' }, { silent: true });
  g.apply(g.index(23, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (const c of lamps) { const i = g.index(...c); g.cells[i].lamp = true; }
  if (sub) g.apply(g.index(...sub), { area: 'outdoor', sub: 'substation', walkable: false }, { silent: true });
  const kinds = new Set(lamps.map((c) => g.index(...c)));
  g.lampKind = (i) => (kinds.has(i) ? 'lantern' : null);
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'snuffer', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const logs = [];
  const ctx = { state, log: (_, t) => logs.push(t), randInt: () => die - 1 };
  const declare = (...names) => { monster.intents = names.map((name) => { const a = S.abilities.find((x) => x.name === name); return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }; }); };
  const turn = (...names) => { declare(...names); const events = []; executeIntent(state, board, monster, ctx, events); return events; };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]);
  const light = (kind, seat, more = { r: 1 }) => { (state.lights ??= []).push({ kind, seat, until: state.round + 1, ...more }); };
  const kindsLit = () => (state.lights ?? []).map((l) => l.kind);
  return { g, board, state, monster, declare, turn, hits, light, kindsLit, logs, P: state.players, at: (x, y) => g.index(x, y) };
}

test('the card: 26 health, toughness 4, 2 dice, ★★★★; the Shade\'s evidence exactly', () => {
  assert.deepEqual([S.hp, S.toughness, S.badge, S.stars, S.family], [26, 4, 2, 4, 'shade']);
  assert.deepEqual(S.evidence, MONSTER_BY_ID.shade.evidence);
  for (const a of S.abilities) { assert.deepEqual(parseAbility(a.text).unknown, []); assert.ok(MONSTER_TEXT.snuffer.says[a.name], a.name); }
  assert.equal(MONSTER_TEXT.snuffer.track.length, S.weaknessTrack.length);
});

test('one light a turn: in a hand first, then one set down, then a lamp; never the candle', () => {
  const s = setup({ ps: [[7, 4], [6, 4], [20, 8]], lamps: [[4, 2]] });
  s.light('candle', 1);
  s.light('salt', 2, { at: s.at(5, 4), cells: [s.at(5, 4)] });
  s.light('torch', 0);
  s.turn('Breath of Soot');
  assert.deepEqual(s.kindsLit(), ['candle', 'salt']);
  s.turn('Breath of Soot');
  assert.deepEqual(s.kindsLit(), ['candle']);
  assert.equal(litAt(s.state, s.board, s.at(4, 2)), true);
  s.turn('Breath of Soot');
  assert.deepEqual(s.state.lampsOut, [s.at(4, 2)]);
  assert.equal(litAt(s.state, s.board, s.at(4, 2)), false);
  s.turn('Breath of Soot');
  assert.deepEqual(s.kindsLit(), ['candle']);
  assert.match(snufferStatus(s.state, s.monster), /1 lamp out/);
});

test('nothing beyond 4 spaces goes out; and none while it is stunned', () => {
  const s = setup({ lamps: [[9, 4]] });
  s.turn('Breath of Soot');
  assert.equal(s.state.lampsOut, undefined);
  s.monster.pos = s.at(6, 4); s.monster.stunned = true;
  s.turn('Breath of Soot');
  assert.equal(s.state.lampsOut, undefined);
});

test('lit where it stands: no toughness until its turn, 6 again once it has put the light out', () => {
  const s = setup({ lamps: [[4, 4]] });
  refreshThreat(s.state, s.board);
  assert.equal(toughnessOf(s.monster), 0);
  s.turn('Breath of Soot');
  assert.equal(toughnessOf(s.monster), 6);
});

test('Pinch Out: 6, or 8 for a light just put out', () => {
  const s = setup({ ps: [[7, 4]] });
  assert.deepEqual(s.hits(s.turn('Pinch Out')), [[0, 6]]);
  const h = setup({ ps: [[7, 4]], lamps: [[4, 2]] });
  assert.deepEqual(h.hits(h.turn('Pinch Out')), [[0, 8]]);
});

test('Breath of Soot: 4 to everyone in the dark within 3; the danger marks know which light goes out first', () => {
  const s = setup({ at: [6, 4], ps: [[8, 4], [6, 6], [12, 4]], lamps: [[8, 4], [6, 7]] });
  s.declare('Breath of Soot');
  refreshThreat(s.state, s.board);
  assert.deepEqual(s.monster.danger, [0], 'the nearer lamp goes; the other still shines');
  assert.deepEqual(previewRoute(s.state, s.board, s.monster)[0].strikes.map((h) => h.seat), [0]);
  assert.equal(s.state.lampsOut, undefined, 'looking ahead puts nothing out');
  assert.equal(litAt(s.state, s.board, s.at(8, 4)), true);
  assert.deepEqual(s.hits(s.turn('Breath of Soot')), [[0, 4]]);
});

test('Draw the Dark: a second light out, then up to 4 through the dark, no blow', () => {
  const s = setup({ ps: [[9, 4]], lamps: [[4, 2], [4, 7]] });
  const ev = s.turn('Draw the Dark');
  assert.equal(s.state.lampsOut.length, 2);
  assert.deepEqual(s.hits(ev), []);
  assert.equal(s.g.coords(s.monster.pos).x, 8);
});

test('the Substation: throw the breaker beside it, no die, and every lamp is back; once a night', () => {
  const s = setup({ ps: [[15, 4]], lamps: [[4, 2], [4, 6]], sub: [16, 4] });
  assert.ok(breakerCells(s.g).includes(s.at(15, 4)));
  const act = () => applyAction(s.state, s.board, { type: 'breaker', seat: 0 });
  const offered = () => skillStatus(s.state, s.board, s.P[0]).some((e) => e.item === 'breaker');
  assert.equal(act().ok, false, 'every lamp is lit');
  assert.equal(offered(), false);
  s.turn('Breath of Soot'); s.turn('Breath of Soot');
  assert.equal(s.state.lampsOut.length, 2);
  assert.equal(offered(), true);
  assert.equal(act().ok, true);
  assert.equal(litAt(s.state, s.board, s.at(4, 2)), true);
  s.turn('Breath of Soot');
  assert.equal(act().ok, false, 'burnt out');
  s.P[0].pos = s.at(10, 4);
});

test('a saved night: the lamps are out again on a fresh board', async () => {
  const { readFileSync } = await import('node:fs');
  const json = readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url), 'utf8');
  const board = boardFromJSON(json), g = board.grid;
  assert.ok(breakerCells(g).length, 'Hawthorn Bend has its Substation');
  const lamp = g.cells.findIndex((c, i) => c.walkable && g.lampOn(i));
  assert.ok(board.light[lamp] >= 0.5);
  board.syncLamps({ lampsOut: [lamp] });
  assert.ok(board.light[lamp] < 0.5);
  board.syncLamps({});
  assert.ok(board.light[lamp] >= 0.5);
});

test('every map has its Substation (designer, 2026-12-27), and the breaker is thrown from outside', async () => {
  const { readFileSync } = await import('node:fs');
  const { gridFromMap } = await import('../src/core/mapFormat.js');
  const { cellLabel } = await import('../src/core/state.js');
  const where = { 'hawthorn-bend': ['E8', 'E9'], 'elderwood-manor': ['I15', 'J15'], 'cape-lament': ['O14', 'P14'] };
  for (const [map, cells] of Object.entries(where)) {
    const { grid: g } = gridFromMap(JSON.parse(readFileSync(new URL(`../src/maps/${map}.json`, import.meta.url), 'utf8')));
    const name = (i) => { const { x, y } = g.coords(i); return cellLabel(x, y); };
    assert.deepEqual(g.cells.flatMap((c, i) => (c.sub === 'substation' ? [name(i)] : [])), cells, map);
    const van = g.coords(g.startFront(g.cells.findIndex((c) => c.sub === 'start')));
    const walk = g.moveField(van.x, van.y, { keys: false });
    const by = breakerCells(g);
    assert.ok(by.length >= 3 && by.every((c) => g.cells[c].area !== 'indoor'), map);
    assert.ok(by.some((c) => walk.dist[c] >= 0), `${map}: within reach of the van`);
  }
});
