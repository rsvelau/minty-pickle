// Quirks in play (game/quirkRules.js and the hooks it names), one rule at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { turnLimits, applyDamage, defenseValue } from '../src/game/combat.js';
import { gradeIn } from '../src/game/stats.js';
import { blocked, recipeFor, RECIPE_BY_ID } from '../src/game/obolcraft.js';
import { endTurnQuirks, roundEndQuirks, jumpAway, dropObol } from '../src/game/quirkRules.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';

// A street along row 12, the Start at its east end; four investigators (the starters), quirks given per seat.
function setup(quirks = [], { players = 2 } = {}) {
  const g = new GridState(20, 26);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 12), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const ids = ['mikey', 'dylan', 'monica', 'susan'].slice(0, players);
  const characterData = Object.fromEntries(ids.map((id, k) => [id, { ...CHARACTER_BY_ID[id], quirks: (quirks[k] ?? []).map((q) => ({ id: q, from: 'death' })) }]));
  const { state } = newGame(board, { seed: 5, config: { players }, characters: ids, characterData });
  const act = (a) => applyAction(state, board, { ...a, seat: state.cur });
  const logs = [];
  return { g, board, state, act, log: (s, m) => logs.push(m), logs, cell: (x) => g.index(x, 12) };
}

test('each player carries their character\'s quirks; Death Wish starts Doomed', () => {
  const { state } = setup([['old-wound', 'death-wish'], []]);
  assert.deepEqual(state.players[0].quirks, ['old-wound', 'death-wish']);
  assert.equal(state.players[1].quirks, undefined);
  assert.deepEqual(state.players[0].injuries, { P: 0, M: 0, S: 1 });
});

test('Old Wound: Speed a grade lower for their first 5 turns', () => {
  const { state, act } = setup([['old-wound'], []]);
  const pl = state.players[0];
  for (let t = 1; t <= 6; t++) {
    while (state.cur !== 0) { if (state.phase === 'idle') act({ type: 'roll' }); act({ type: 'end' }); }
    act({ type: 'roll' });
    assert.equal(pl.turnsTaken, t);
    assert.equal(gradeIn(state, pl, 'speed'), t <= 5 ? 'D' : 'C', `turn ${t}`);   // Mikey's C
    act({ type: 'end' });
  }
});

test('grades in play: Heavy-Footed, Light Traveller, Dropout', () => {
  const { state } = setup([['heavy-footed'], ['light-traveller', 'dropout']]);
  const [a, b] = state.players;
  assert.equal(gradeIn(state, a, 'speed'), 'D');                 // Mikey's C, one lower
  b.inventory.equipment = [];
  assert.equal(gradeIn(state, b, 'speed'), 'D');                 // Dylan's E, one higher carrying nothing
  b.inventory.equipment = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
  assert.equal(gradeIn(state, b, 'speed'), 'E');                 // (already E: no lower)
  assert.equal(gradeIn(state, b, 'engineering'), 'E');           // Dropout: Dylan's C counts as E
});

test('turn limits: Night Eyes, Hot-Headed, Night Owl, Numb, Death Wish, Bad Influence', () => {
  const { state, board } = setup([['night-eyes'], []]);
  const [a, b] = state.players;
  // Night Eyes (reworked 2026-12-05): the same slots; each Defense die 1 higher from a dark start, 1 lower from a lit one.
  assert.equal(turnLimits(state, board, a).defense, turnLimits(state, board, b).defense);
  a.defense = [{ v: 3 }, { v: 6 }]; b.defense = [{ v: 3 }, { v: 6 }];
  a.turnLit = false;
  assert.equal(defenseValue(a), defenseValue(b) + 1, 'dark: 4 + 6 (6 at most)');
  a.turnLit = true;
  assert.equal(defenseValue(a), defenseValue(b) - 2, 'lit: 2 + 5');
  a.defense = []; b.defense = [];
  a.quirks = ['hot-headed'];
  state.config.defenseSlots = 3;
  assert.equal(turnLimits(state, board, a).defense, 1);
  a.quirks = ['night-owl'];
  const plain = turnLimits(state, board, b).dice;
  assert.equal(turnLimits(state, board, a).dice, plain - 1);
  state.midnightDone = true;
  assert.equal(turnLimits(state, board, a).dice, plain + 1);
  state.midnightDone = false;
  a.quirks = ['numb'];
  a.injuries = { P: 1, M: 1, S: 1 };
  b.injuries = { P: 1, M: 1, S: 1 };
  assert.equal(turnLimits(state, board, a).dice, turnLimits(state, board, b).dice + 1);
  assert.equal(turnLimits(state, board, a).defense, turnLimits(state, board, b).defense + 1);
  a.defense = [{ v: 6 }]; b.defense = [{ v: 6 }];
  assert.equal(defenseValue(a), 6);
  assert.equal(defenseValue(b), 1);                              // Doomed: a 6 counts 1
  a.quirks = ['death-wish'];
  a.injuries = { P: 3, M: 0, S: 0 };
  assert.equal(turnLimits(state, board, a).dice, 2);
  a.injuries = { P: 0, M: 2, S: 0 };
  b.injuries = { P: 0, M: 0, S: 0 };
  b.pos = a.pos + 10 > 19 * 1 ? a.pos - 10 : a.pos + 10;
  const far = turnLimits(state, board, b).defense;
  a.quirks = ['bad-influence'];
  assert.equal(turnLimits(state, board, b).defense, far - 1);   // Terrified, at any range
});

test('damage: Glass Jaw, Thin-Skinned, Grave Chill, Butterfingers', () => {
  const { state, board, log } = setup([['glass-jaw', 'thin-skinned', 'grave-chill', 'butterfingers'], []]);
  const pl = state.players[0];
  pl.defense = []; pl.injuries = { P: 0, M: 0, S: 0 };
  pl.inventory.obolcraft = [{ type: 'attack' }];
  const ev = [];
  applyDamage(state, board, pl, 'P', 3, { log }, ev);
  assert.equal(pl.injuries.P, 2);                                // two tiers, the first time
  assert.equal(pl.inventory.obolcraft.length, 0);                // ...and an Obol dropped
  assert.deepEqual(state.droppedObols.map((o) => o.type), ['attack']);
  pl.injuries.P = 0;
  applyDamage(state, board, pl, 'P', 3, { log }, ev);
  assert.equal(pl.injuries.P, 1);                                // one, after
  pl.defense = [{ v: 3 }]; pl.defenseUsed = 0;
  assert.equal(applyDamage(state, board, pl, 'M', 3, { log, area: true }, ev), 'injured');   // 3 + 1 against 3
  pl.defense = [{ v: 2 }]; pl.defenseUsed = 0;
  assert.equal(applyDamage(state, board, pl, 'S', 3, { log }, ev), 'blocked');               // 3 − 1 against 2
});

test('Butterfingers: whoever ends a turn on the dropped Obol picks it up', () => {
  const { state, board, log } = setup([['butterfingers'], []]);
  const [a, b] = state.players;
  a.inventory.obolcraft = [{ type: 'event' }];
  dropObol(state, a, log, []);
  b.pos = a.pos;
  endTurnQuirks(state, board, b, { log }, []);
  assert.deepEqual(b.inventory.obolcraft.map((o) => o.type), ['event']);
  assert.equal(state.droppedObols.length, 0);
});

test('Alchemy: Numb pays a heal one more, Hoarder keeps a coin of each colour, Grave Chill can\'t heal the spirit', () => {
  const { state } = setup([['numb'], ['hoarder', 'grave-chill']]);
  const [a, b] = state.players;
  assert.equal(recipeFor(a, RECIPE_BY_ID['heal-P']).cost.length, 5);
  assert.equal(recipeFor(b, RECIPE_BY_ID['heal-P']).cost.length, 4);
  a.injuries.P = 1;
  a.inventory.obolcraft = [{ type: 'attack' }, { type: 'attack' }, { type: 'attack' }, { type: 'event' }];
  assert.equal(blocked(state, a, RECIPE_BY_ID['heal-P']), 'Not enough Obols');
  b.injuries = { P: 1, M: 0, S: 1 };
  b.inventory.obolcraft = [{ type: 'attack' }, { type: 'attack' }, { type: 'attack' }, { type: 'event' }];
  assert.match(blocked(state, b, RECIPE_BY_ID['heal-P']), /Hoarder/);
  b.inventory.obolcraft.push({ type: 'attack' }, { type: 'event' });
  assert.equal(blocked(state, b, RECIPE_BY_ID['heal-P']), null);
  b.inventory.obolcraft.push({ type: 'equipment' }, { type: 'equipment' });
  assert.match(blocked(state, b, RECIPE_BY_ID['heal-S']), /Grave Chill/);
});

test('Hoarder won\'t hand Obols over; Sentimental won\'t part with their first card', () => {
  const { state, act } = setup([['hoarder', 'sentimental'], []]);
  const [a, b] = state.players;
  b.pos = a.pos;
  a.inventory.obolcraft = [{ type: 'attack' }];
  a.inventory.equipment = [{ id: 'flashlight' }, { id: 'flashlight' }];
  assert.match(act({ type: 'give', to: 1, obol: 0 }).error, /Hoarder/);
  act({ type: 'roll' });                                            // the first card is marked on rolling
  assert.match(act({ type: 'give', to: 1, item: 0 }).error, /Sentimental/);
  assert.ok(act({ type: 'give', to: 1, item: 1 }).ok);
});

test('Jinxed nudges only down; Impatient rolls every white die; Gambler rolls the highest again', () => {
  // (Three quirks would take Mikey's Luck: Jinxed alone leaves him 1.)
  const { state, act } = setup([['jinxed'], []]);
  const pl = state.players[0];
  act({ type: 'roll' });
  pl.quirks = ['jinxed', 'impatient', 'gambler'];
  pl.white = 3;
  const d = state.pool.findIndex((x) => x.v > 1 && x.v < 6);
  if (d >= 0) {
    assert.match(act({ type: 'luck', die: d, dir: 1 }).error ?? '', /Jinxed/);
    assert.ok(act({ type: 'luck', die: d, dir: -1 }).ok);
  }
  const before = state.pool.length;
  assert.ok(act({ type: 'rollWhite' }).ok);
  assert.equal(state.pool.length, before + 3);
  assert.equal(pl.white, 0);
  act({ type: 'end' });
  act({ type: 'end' }); act({ type: 'roll' });   // round the table to P1 again
  while (state.cur !== 0 && state.phase !== 'over') { act({ type: 'end' }); if (state.phase === 'idle') act({ type: 'roll' }); }
  if (state.phase === 'idle') act({ type: 'roll' });
  assert.ok(state.log.some((l) => /Gambler/.test(l)));
});

test('Restless: ending a turn without moving moves 1 first', () => {
  const { state, act } = setup([['restless'], []]);
  const pl = state.players[0];
  act({ type: 'roll' });
  const from = pl.pos;
  const r = act({ type: 'end' });
  assert.ok(r.ok, r.error);
  if (state.phase === 'choosing') act({ type: 'choose', cell: state.options[0].i });
  assert.notEqual(pl.pos, from);
  assert.ok(state.log.some((l) => /Restless/.test(l)));
  // Ending again ends it.
  if (state.cur === 0) assert.ok(act({ type: 'end' }).ok);
  assert.equal(state.cur, 1);
});

test('end of turn: Claustrophobic / Agoraphobic, Creature of Habit and Loner lose the lowest Defense die', () => {
  const { state, board, log } = setup([['agoraphobic', 'creature-of-habit', 'loner'], []]);
  const [a, b] = state.players;
  a.defense = [{ v: 5 }, { v: 2 }, { v: 4 }, { v: 6 }];
  a.pos = b.pos;
  endTurnQuirks(state, board, a, { log }, []);                   // outdoors and with a teammate: two lost
  assert.deepEqual(a.defense.map((d) => d.v), [5, 6]);
  b.pos = -5;
  endTurnQuirks(state, board, a, { log }, []);                   // outdoors, and back where they ended before
  assert.deepEqual(a.defense.map((d) => d.v), []);
});

test('end of round: Sleepwalker drifts to the dark; Bleeder bleeds at midnight and every 4 rounds', () => {
  const { state, board, log, cell } = setup([['sleepwalker', 'bleeder'], []]);
  const pl = state.players[0];
  pl.pos = cell(10);
  const light = Array.from(board.light).fill(1);
  light[cell(10)] = 0.5; light[cell(9)] = 0.1; light[cell(11)] = 0.3;
  const dark = Object.create(board);
  Object.defineProperty(dark, 'light', { value: light });
  roundEndQuirks(state, dark, { log, midnight: false }, []);
  assert.equal(pl.pos, cell(9));
  pl.injuries = { P: 1, M: 0, S: 0 };
  state.midnightRound = 13; state.round = 14;
  roundEndQuirks(state, dark, { log, midnight: true }, []);
  assert.equal(pl.injuries.P, 1);
  state.round = 17;
  roundEndQuirks(state, dark, { log, midnight: true }, []);
  assert.equal(pl.injuries.P, 2);
});

test('Jumpy steps away from a monster that ends a move close by', () => {
  const { state, board, log, cell } = setup([['jumpy'], []]);
  const pl = state.players[0];
  pl.pos = cell(10);
  jumpAway(state, board, { pos: cell(8) }, { log }, []);
  assert.equal(pl.pos, cell(11));
  jumpAway(state, board, { pos: cell(5) }, { log }, []);
  assert.equal(pl.pos, cell(11));                                // out of Mid range: stays
});

test('Compulsive investigates whatever it says', () => {
  const { state, act } = setup([['compulsive'], []]);
  state.phase = 'asking';
  state.ask = { i: state.players[0].pos };
  act({ type: 'investigate', yes: false });
  assert.ok(state.log.some((l) => /Compulsive/.test(l)));
});

test('with Character stats off no one has quirks', () => {
  const g = new GridState(20, 26);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 12), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const characterData = { mikey: { ...CHARACTER_BY_ID.mikey, quirks: [{ id: 'death-wish' }] } };
  const { state } = newGame(createBoard(g), { seed: 1, config: { players: 1, stats: false }, characters: ['mikey'], characterData });
  assert.equal(state.players[0].quirks, undefined);
  assert.equal(state.players[0].injuries.S, 0);
});
