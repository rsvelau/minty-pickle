// The Long Dark (designer, 2026-12-27): ☠, the apex of the Shade family: the town goes dark a quarter at a time, and its
// family comes out of the dark (game/longDark.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard, boardFromJSON } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf, strikeMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, refreshThreat } from '../src/game/monsterTurn.js';
import { refreshShades } from '../src/game/shade.js';
import { litAt } from '../src/game/light.js';
import { cellRange } from '../src/game/cards/injuries.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { breakerCells, breakerError } from '../src/game/snuffer.js';
import { nightFalls, familyOf, quarterOf, relightable, longDarkStatus } from '../src/game/longDark.js';

const L = MONSTER_BY_ID['long-dark'];
const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));

function setup(players = 4, risen = false) {
  const { grid: g } = gridFromMap(MAP);
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, startMode: 'midnight', config: { players, monsterPick: 'long-dark' } });
  const monster = state.monsters.find((m) => m.kind === 'long-dark');
  // (Unless `risen`: as it was before its first quarter went dark, so each test can call the nights itself.)
  if (!risen) { state.monsters = [monster]; delete monster.night; monster.shield = 0; state.lampsOut = []; board.syncLamps(state); }
  const logs = [];
  const ctx = { state, log: (_, t) => logs.push(t), randInt: () => 0 };
  const night = (round = state.round) => { state.round = round; const r = nightFalls(state, board, ctx, []); refreshShades(state, board); return r; };
  const cell = (want) => g.cells.findIndex((c, i) => c.walkable && c.area === 'outdoor' && litAt(state, board, i) === want && !state.monsters.some((m) => m.pos === i) && !state.players.some((p) => p.pos === i));
  const turn = (name) => { const a = L.abilities.find((x) => x.name === name); monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }]; const events = []; executeIntent(state, board, monster, ctx, events); return events; };
  const kinds = () => familyOf(state, monster).map((m) => m.kind);
  const kill = (m) => strikeMonster(state, board, m, 99, null, ctx, []);
  return { g, board, state, monster, ctx, logs, night, cell, turn, kinds, kill, R: state.round };
}
const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]);

test('the card: 40 health, toughness 4, 3 dice, ☠; the Shade\'s evidence exactly; its family are never hunted', () => {
  assert.deepEqual([L.hp, L.toughness, L.badge, L.stars, L.family], [40, 4, 3, 6, 'shade']);
  assert.deepEqual(L.evidence, MONSTER_BY_ID.shade.evidence);
  for (const id of ['long-dark', 'lesser-gloam', 'lesser-snuffer']) {
    for (const a of MONSTER_BY_ID[id].abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT[id].says[a.name], a.name); }
    assert.equal(MONSTER_TEXT[id].track.length, MONSTER_BY_ID[id].weaknessTrack.length);
  }
  for (const id of ['lesser-gloam', 'lesser-snuffer']) assert.deepEqual([MONSTER_BY_ID[id].badge, MONSTER_BY_ID[id].summonOnly, MONSTER_BY_ID[id].raider], [1, true, undefined]);
});

test('a quarter goes dark as it rises, then one every round, rooms and all; each raises the next, in the dark', () => {
  const s = setup();
  assert.deepEqual(s.night().map((m) => m.kind), ['shade']);
  const q = s.monster.night.dark[0];
  s.g.cells.forEach((c, i) => { if ((c.lit || s.g.lampOn(i)) && quarterOf(s.g, i) === q) assert.ok(s.state.lampsOut.includes(i)); });
  const m = familyOf(s.state, s.monster)[0];
  assert.equal(litAt(s.state, s.board, m.pos), false);
  assert.equal(quarterOf(s.g, m.pos), q);
  assert.deepEqual(s.night(s.R + 1).map((x) => x.kind), ['shade']);
  assert.deepEqual(s.night(s.R + 2).map((x) => x.kind), ['lesser-gloam']);
  assert.deepEqual(s.night(s.R + 3), [], 'three out already: the next waits');
  assert.equal(s.monster.night.dark.length, 4);
  assert.match(longDarkStatus(s.state, s.monster), /^Can’t be hurt: 3 of its family left · Dark: /);
});

test('behind its family nothing touches it, in the light too; killed in the light one is gone, and the one that waited comes', () => {
  const s = setup();
  for (const r of [0, 1, 2, 3]) s.night(s.R + r);
  s.monster.pos = s.cell(false);
  refreshShades(s.state, s.board);
  assert.equal(toughnessOf(s.monster), Infinity);
  s.state.lights = [{ kind: 'salt', seat: 0, until: 99, at: s.monster.pos, cells: [s.monster.pos] }];
  refreshShades(s.state, s.board);
  assert.equal(toughnessOf(s.monster), Infinity);
  s.kill(s.monster);   // (what ignores toughness too)
  assert.equal(s.monster.hp, 40);
  const m = familyOf(s.state, s.monster)[0];
  s.state.lights.push({ kind: 'lantern', seat: 0, until: 99, at: m.pos, cells: [m.pos] });
  s.kill(m);
  assert.equal(toughnessOf(s.monster), Infinity, 'two left');
  assert.deepEqual(s.night(s.R + 4).map((x) => x.kind), ['lesser-snuffer']);
  for (const f of familyOf(s.state, s.monster)) { s.state.lights.push({ kind: 'lantern', seat: 0, until: 99, at: f.pos, cells: [f.pos] }); s.kill(f); }
  assert.equal(toughnessOf(s.monster), 0);
  s.kill(s.monster);
  assert.equal(s.state.won, true);
});

test('as it rises a quarter is dark already, and one of its family stands before it', () => {
  const s = setup(4, true);
  assert.deepEqual([s.monster.night.dark.length, s.kinds(), toughnessOf(s.monster)], [1, ['shade'], Infinity]);
  assert.ok(familyOf(s.state, s.monster)[0].intents.length);
});

test('killed in the dark, it re-forms as the round ends, once', () => {
  const s = setup();
  s.night();
  const m = familyOf(s.state, s.monster)[0], at = m.pos;
  s.kill(m);
  assert.deepEqual(s.kinds(), []);
  assert.equal(toughnessOf(s.monster), Infinity, 'the one the dark is keeping still counts');
  assert.ok(!s.state.won);
  assert.deepEqual(s.night(s.R + 1).map((x) => [x.kind, x.pos, x.hp])[0], ['shade', at, 8]);
  s.kill(s.state.monsters.find((x) => x.darkOf && x.pos === at));   // a second time in the dark: for good
  assert.deepEqual(s.monster.night.back, []);
  assert.equal(s.monster.shield, 1, 'only the second Shade is left');
});

test('when it falls its family goes with it, the lights come back and the night is won', () => {
  const s = setup();
  s.night();
  s.monster.shield = 0;   // (as if its guard were down)
  s.kill(s.monster);
  assert.deepEqual(s.state.monsters, []);
  assert.deepEqual(s.state.lampsOut, []);
  assert.equal(s.state.won, true);
});

test('Nightfall: 6, and 1 more for each dark quarter. No Stars: everyone in the dark, anywhere', () => {
  const s = setup(2);
  const P = s.state.players;
  s.state.config.litThreshold = 0.5;
  for (const p of P) p.defense = [];
  P[1].pos = s.cell(true);
  const free = s.g.cells.findIndex((c, i) => c.walkable && c.area === 'outdoor' && !litAt(s.state, s.board, i) && cellRange(s.g, i, P[1].pos) > 9);
  P[0].pos = free;
  s.monster.pos = s.g.cells.findIndex((c, i) => c.walkable && i !== free && s.g.moveField(s.g.coords(free).x, s.g.coords(free).y, { keys: false }).dist[i] === 1);
  assert.deepEqual(hits(s.turn('Nightfall')), [[0, 6]]);
  s.monster.night = { dark: [0, 3], used: [], next: null, last: 3, due: 2, raised: 2, back: [] };
  P[0].defense = [];
  assert.deepEqual(hits(s.turn('Nightfall')), [[0, 8]]);
  P[0].dead = P[0].dying = false; P[0].defense = [];
  assert.deepEqual(hits(s.turn('No Stars')), [[0, 3]]);
});

test('Call Them Home: each of its family comes up to 4 nearer', () => {
  const s = setup();
  s.night();
  const m = familyOf(s.state, s.monster)[0], from = m.pos;
  const steps = s.turn('Call Them Home').filter((e) => e.type === 'monsterStep' && e.id === m.id).length;
  assert.ok(steps > 0 && steps <= 4);
  assert.notEqual(m.pos, from);
});

test('the Substation: a dark quarter comes back on, once a round, each once', () => {
  const s = setup();
  const pl = s.state.players[s.state.cur];
  pl.pos = breakerCells(s.g).find((c) => !s.state.monsters.some((m) => m.pos === c));
  assert.match(breakerError(s.state, s.board, pl), /no quarter/);
  for (const r of [0, 1]) s.night(s.R + r);
  const dark = [...s.monster.night.dark];
  assert.ok(applyAction(s.state, s.board, { type: 'breaker', seat: pl.seat }).ok);
  assert.equal(s.monster.night.dark.length, 1);
  const back = dark.find((q) => !s.monster.night.dark.includes(q));
  assert.ok(!s.state.lampsOut.some((c) => quarterOf(s.g, c) === back));
  assert.match(breakerError(s.state, s.board, pl), /once a round/);
  s.state.round++;
  assert.ok(applyAction(s.state, s.board, { type: 'breaker', seat: pl.seat }).ok);
  for (const r of [2, 3, 4, 5, 6, 7]) s.night(s.R + r);
  assert.equal(relightable(s.state).length, 2);
  assert.equal(s.monster.night.dark.length, 4, 'they can go out again');
});

test('a night saved and loaded is as dark', () => {
  const s = setup();
  s.night();
  const copy = JSON.parse(JSON.stringify(s.state)), board = boardFromJSON(JSON.stringify(s.g.toJSON()));
  board.syncLamps(copy);
  refreshThreat(copy, board);
  assert.deepEqual([...board.light], [...s.board.light]);
});
