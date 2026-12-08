// Movement and Defense (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §14): Speed, Sprained, light, the
// Defense pool and its formula, slots, fear, Close Call, the investigation lock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, movePreview } from '../src/game/rules.js';
import { applyDamage, defenseCalc, defenseValue, defenseSlotCalc } from '../src/game/combat.js';
import { SPEED_MOD, DEFENSE_MOD, CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { luckLeft } from '../src/game/stats.js';
import { calcText } from '../src/game/calc.js';

// A street along row 12, the Start (and the van's lit cells) at its east end; cell(5) is dark.
function setup({ players = 2, config = {}, investigation = false } = {}) {
  const g = new GridState(20, 26);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 12), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  if (investigation) for (let x = 10; x < 18; x++) g.apply(g.index(x, 12), { marker: 'investigation' }, { silent: true });
  const board = createBoard(g);
  const ids = ['mikey', 'dylan', 'monica', 'susan'].slice(0, players);
  const characterData = Object.fromEntries(ids.map((id) => [id, { ...CHARACTER_BY_ID[id] }]));
  const { state } = newGame(board, { seed: 5, config: { players, ...config }, characters: ids, characterData });
  const act = (a) => applyAction(state, board, { ...a, seat: state.cur });
  const logs = [];
  return { g, board, state, act, log: (s, m) => logs.push(m), logs, cell: (x) => g.index(x, 12) };
}
const dice = (pl, ...v) => { pl.defense = v.map((x) => ({ v: x })); };

test('the Speed and Defense modifier ladders', () => {
  assert.deepEqual(SPEED_MOD, { E: -2, D: -1, C: -1, B: 0, A: 1, S: 2, SS: 3 });
  assert.deepEqual(DEFENSE_MOD, { E: -1, D: -1, C: 0, B: 0, A: 1, S: 2, SS: 3 });
});

test('Move: dice, Speed, light once a turn, Sprained, one step per die at least; the formula adds up', () => {
  const { state, board, act, cell } = setup();
  const pl = state.players[0];                       // Mikey: Speed C (−1), at the van's lit start
  act({ type: 'roll' });
  state.pool = [{ kind: 'black', v: 4 }];
  act({ type: 'slot', die: 0 });
  let p = movePreview(state, board);
  assert.equal(p.total, 4 - 1 + 2);
  assert.ok(p.lit);
  assert.equal(calcText(p.calc.terms, p.calc.value), p.calc.text);
  assert.match(p.calc.text, /Speed C/);
  assert.match(p.calc.text, /light/);
  // The light bonus is spent once a turn; Sprained comes off the first commit, never below one per die.
  state.litMoveDone = true;
  pl.injuries = { P: 1, M: 0, S: 0 };
  state.pool = [{ kind: 'black', v: 2 }];
  p = movePreview(state, board);
  assert.equal(p.total, 1, '2 − 1 Speed − 2 Sprained → at least 1');
  // In the dark: no light term at all.
  pl.pos = cell(5);
  state.litMoveDone = false;
  pl.injuries = { P: 0, M: 0, S: 0 };
  state.pool = [{ kind: 'black', v: 4 }];
  p = movePreview(state, board);
  assert.equal(p.total, 3);
  assert.equal(p.lit, false);
});

test('Defense pool: dice, light (needs a die), stat defense (needs a source), the formula adds up', () => {
  const { state, board, cell } = setup();
  const ctx = { state, board };
  const pl = state.players[0];                       // Mikey: Fighting C (0), Faith D (−1), Arcane E (−1)
  pl.pos = cell(5);                                  // dark
  assert.equal(defenseValue(pl, 'S', ctx), 0, 'no dice, no bonus: no stat defense either');
  dice(pl, 3, 5);
  assert.equal(defenseValue(pl, 'P', ctx), 8);
  assert.equal(defenseValue(pl, 'S', ctx), 7);
  assert.equal(defenseValue(pl, 'M', ctx), 7);
  pl.pos = cell(18);                                 // lit
  assert.equal(defenseValue(pl, 'P', ctx), 10);
  dice(pl);
  assert.equal(defenseValue(pl, 'P', ctx), 0, 'light needs a die');
  pl.bonusDefense = [{ v: 2, label: 'Crowbar' }];
  assert.equal(defenseValue(pl, 'S', ctx), 1, 'a bonus is a source: 2 − 1 Faith D');
  // ignoreLowest removes the lowest die as counted, never the flat terms.
  pl.bonusDefense = [];
  dice(pl, 2, 6);
  const c = defenseCalc(pl, 'P', { ...ctx, ignoreLowest: true });
  assert.equal(c.value, 2 + 6 + 2 - 2);
  assert.equal(calcText(c.terms, c.value), c.text);
  assert.match(c.text, /lowest die ignored/);
});

// (TOC Fighting's flat Defense, with no die: tests/toc.test.js.)

test('Close Call is not offered to the Jinxed', () => {
  const { state, board, log, cell } = setup();
  const pl = state.players[0];
  pl.pos = cell(5);
  pl.quirks = ['jinxed'];
  dice(pl, 3);
  applyDamage(state, board, pl, 'P', 4, { log }, []);
  assert.equal((state.reactions ?? []).length, 0);
});

test('Defense slots: one, plus one per 2 black dice past 2', () => {
  const { state } = setup();
  for (const [black, slots] of [[2, 1], [3, 1], [4, 2], [5, 2], [6, 3]]) {
    state.blackCount = black;
    assert.equal(defenseSlotCalc(state).value, slots, `${black} black dice`);
  }
});

test('Close Call: asked only when 1 short; Luck blocks it; one pip a hit; off with config.luck false', () => {
  const { state, board, act, log, cell } = setup();
  const pl = state.players[0];
  pl.pos = cell(5);                                  // dark: no light bonus
  const ev = [];
  const luck = luckLeft(state, pl);
  assert.ok(luck > 0, 'starters have Luck');
  dice(pl, 3);
  // 2 short: no prompt.
  assert.equal(applyDamage(state, board, pl, 'P', 5, { log }, ev), 'injured');
  assert.equal((state.reactions ?? []).length, 0);
  pl.injuries = { P: 0, M: 0, S: 0 };
  pl.defenseUsed = 0;
  // 1 short: injured now, then asked.
  assert.equal(applyDamage(state, board, pl, 'P', 4, { log }, ev), 'injured');
  assert.equal(state.reactions.length, 1);
  assert.ok(state.reactions[0].luck);
  const r = act({ type: 'react', yes: true, seat: 0 });
  assert.ok(r.ok !== false);
  assert.equal(pl.injuries.P, 0, 'undone');
  assert.equal(luckLeft(state, pl), luck - 1);
  assert.equal(pl.defenseUsed, 4, 'the pool wears down by the damage');
  // Off with config.luck false.
  const off = setup({ config: { luck: false } });
  const q = off.state.players[0];
  q.pos = off.cell(5);
  dice(q, 3);
  applyDamage(off.state, off.board, q, 'P', 4, { log: off.log }, []);
  assert.equal((off.state.reactions ?? []).length, 0);
});

test('Close Call at Death\'s Door: a no lets them die; a yes keeps them alive', () => {
  for (const yes of [false, true]) {
    const { state, board, act, log, cell } = setup();
    const pl = state.players[0];
    pl.pos = cell(5);
    pl.injuries = { P: 3, M: 0, S: 0 };
    dice(pl, 3);
    applyDamage(state, board, pl, 'P', 4, { log }, []);
    assert.equal(state.reactions?.length, 1);
    assert.ok(pl.dying && !pl.dead, 'held down while asked');
    act({ type: 'react', yes, seat: 0 });
    assert.equal(!!pl.dead, !yes);
  }
});

test('Investigating locks the Defense dice slotted until the next turn', () => {
  const { state, act } = setup({ players: 1, investigation: true, config: { litMoveBonus: 0 } });
  state.bag = ['evidence'];
  act({ type: 'roll' });
  state.pool = [{ kind: 'black', v: 1 }, { kind: 'black', v: 5 }];
  act({ type: 'slot', die: 1, to: 'defense' });
  act({ type: 'slot', die: 0 });
  act({ type: 'move' });
  if (state.phase === 'choosing') act({ type: 'choose', cell: state.options.reduce((a, o) => (o.i < a.i ? o : a)).i });
  assert.equal(state.phase, 'asking');
  act({ type: 'investigate', yes: true });
  assert.deepEqual(state.defLocked, [1]);
  const r = act({ type: 'slot', die: 1, to: 'defense' });
  assert.equal(r.ok, false);
  assert.ok(state.defSlots.includes(1));
});
