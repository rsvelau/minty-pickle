// Tap to go (designer, 2026-12-22): the route finder, the 'walk' action, and the dice that slot themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { GridState } from '../src/core/state.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { reachable, routeTo } from '../src/game/route.js';
import { planDice, walkBudget, diceFor, moveActions, braceActions, restanceActions, reservedDie, worstHit, stanceReach } from '../src/game/autoDice.js';
import { skillStatus } from '../src/game/skills.js';
import { verifyReplay } from '../src/game/replay.js';

// A street along row 5 with the van at the east end (players start at 18,5), crossed at x = 10.
function setup({ marks = {}, config = {}, dice = [6, 3] } = {}) {
  const g = new GridState(20, 12);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (let y = 0; y < 12; y++) g.apply(g.index(10, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (const [k, marker] of Object.entries(marks)) { const [x, y] = k.split(',').map(Number); g.apply(g.index(x, y), { marker }, { silent: true }); }
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 7, config: { players: 1, monster: 'none', litMoveBonus: 0, stats: false, ...config } });
  const act = (a) => applyAction(state, board, { ...a, seat: state.cur });
  assert.ok(act({ type: 'roll' }).ok);
  state.pool = dice.map((v) => ({ kind: 'black', v }));
  return { g, board, state, act, at: (x, y) => g.index(x, y), pl: state.players[0] };
}
const slotted = (s, ...dice) => { for (const die of dice) assert.ok(s.act({ type: 'slot', die, to: 'move' }).ok); };

test('reachable: every space within the steps, at its cheapest; the way there is that long', () => {
  const s = setup();
  const field = reachable(s.state, s.board, 9);
  assert.equal(field.get(s.at(9, 5)).cost, 9);
  assert.equal(field.get(s.at(10, 4)).cost, 9);
  assert.equal(field.has(s.at(8, 5)), false);
  assert.deepEqual(routeTo(s.state, s.board, s.at(10, 4), 9).map((o) => o.i).slice(-2), [s.at(10, 5), s.at(10, 4)]);
  assert.equal(routeTo(s.state, s.board, s.at(8, 5), 9), null);
});

test('walk goes round the fork to the space tapped and stops there, the steps left over kept', () => {
  const s = setup();
  slotted(s, 0, 1);
  assert.ok(s.act({ type: 'walk', cell: s.at(14, 5) }).ok);
  assert.equal(s.pl.pos, s.at(14, 5));
  assert.equal(s.state.phase, 'choosing');
  assert.equal(s.state.steps, 5);
  assert.ok(s.act({ type: 'walk', cell: s.at(10, 4) }).ok);   // on from there, through the fork without a question
  assert.equal(s.pl.pos, s.at(10, 4));
  assert.equal(s.state.walk, undefined);
});

test('walk: too far, nowhere, or with no dice slotted is refused, and nothing is spent', () => {
  const s = setup();
  assert.equal(s.act({ type: 'walk', cell: s.at(17, 5) }).ok, false);
  slotted(s, 1);
  for (const cell of [s.at(14, 5), s.pl.pos, s.at(0, 0), -1, undefined, 1e9]) assert.equal(s.act({ type: 'walk', cell }).ok, false);
  assert.equal(s.state.pool.some((d) => d.spent), false);
});

test('Investigate? on the way: No walks on to the space tapped, Yes ends the walk there', () => {
  for (const yes of [false, true]) {
    const s = setup({ marks: { '15,5': 'investigation' } });
    slotted(s, 0);
    assert.ok(s.act({ type: 'walk', cell: s.at(13, 5) }).ok);
    assert.equal(s.state.phase, 'asking');
    assert.equal(s.pl.pos, s.at(15, 5));
    assert.ok(s.act({ type: 'investigate', yes }).ok);
    if (!yes) assert.equal(s.pl.pos, s.at(13, 5));
    assert.equal(s.state.walk, undefined);
  }
});

test('a walk picks up what it passes without stopping, and never carries over into the next move', () => {
  const s = setup({ marks: { '16,5': 'whiteDice' } });
  slotted(s, 1);
  assert.ok(s.act({ type: 'walk', cell: s.at(15, 5) }).ok);
  assert.equal(s.pl.white, 1);
  assert.equal(s.pl.pos, s.at(15, 5));
  assert.equal(s.state.walk, undefined);
});

test('stances: Run moves with every die, Balanced keeps one back, Guarded keeps the best back', () => {
  const s = setup({ dice: [2, 5] });
  assert.deepEqual(planDice(s.state, 'run'), { move: [1, 0], defense: [] });
  assert.deepEqual(planDice(s.state, 'balanced'), { move: [1], defense: [0] });
  assert.deepEqual(planDice(s.state, 'guarded'), { move: [0], defense: [1] });
  assert.equal(walkBudget(s.state, s.board, [1, 0]), 7);
  assert.deepEqual([s.state.slots, s.state.defSlots], [[], []]);   // only a plan: the dice are still in hand for a skill
});

test('dice slotted by hand are left alone, and a short walk spends only the die it needs', () => {
  const s = setup({ dice: [2, 5, 4] });
  s.state.maxSlots = 2;
  assert.deepEqual(diceFor(s.state, s.board, [1, 2], 3), [2]);
  assert.deepEqual(diceFor(s.state, s.board, [1, 2], 8).sort(), [1, 2]);
  slotted(s, 0);
  assert.deepEqual(planDice(s.state, 'balanced'), { move: [0], defense: [1] });
  for (const a of moveActions(s.state, [1])) assert.ok(s.act(a).ok);
  assert.deepEqual(s.state.slots, [1]);
});

test('the end of the turn: dice in hand go to Defense, best first, as many as fit', () => {
  const s = setup({ dice: [2, 5] });
  assert.deepEqual(braceActions(s.state), [{ type: 'slot', die: 1, to: 'defense' }]);
  assert.ok(s.act(braceActions(s.state)[0]).ok);
  assert.deepEqual(braceActions(s.state), []);
});

test('whole nights of walks on the real map: always legal, never stuck, and they replay the same', () => {
  const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
  for (const seed of [3, 11, 29]) {
    const board = createBoard(gridFromMap(MAP).grid);
    const { state } = newGame(board, { seed, config: { players: 2 } });
    const act = (a) => applyAction(state, board, { ...a, seat: state.cur });
    let walks = 0;
    for (let k = 0; k < 4000 && state.phase !== 'over' && state.round <= 20; k++) {
      let r;
      if (state.phase === 'idle') r = act({ type: 'roll' });
      else if (state.phase === 'asking') r = act({ type: 'investigate', yes: k % 3 > 0 });
      else if (state.phase === 'revealing') r = act({ type: 'reveal', card: state.mystery.deck.findIndex((_, n) => !state.mystery.flipped.includes(n)) });
      else if (state.phase === 'obolPicking') r = act({ type: 'keepObols', keep: [0] });
      else if (state.phase === 'eventing') { for (let c = 0; c < 6 && !r?.ok; c++) r = act({ type: 'event', choice: c }); if (!r?.ok) break; }
      else if (state.reactions?.length || state.sacrifice?.length) break;   // (a discard to answer: not what this checks)
      else {
        const plan = planDice(state, 'balanced');
        const field = [...reachable(state, board, walkBudget(state, board, plan.move))].filter(([, v]) => v.cost > 0);
        if (!field.length) { r = act({ type: 'end' }); } else {
          const [cell, { cost }] = field[(k * 7919) % field.length];
          for (const a of moveActions(state, state.phase === 'choosing' && cost <= state.steps ? [] : diceFor(state, board, plan.move, cost))) assert.ok(act(a).ok);
          const from = state.players[state.cur].pos;
          r = act({ type: 'walk', cell });
          assert.ok(r.ok, `${r.error} (${from} to ${cell}, ${cost} steps)`);
          walks++;
        }
      }
      assert.ok(r.ok, `${state.phase}: ${r.error}`);
      if (state.phase === 'idle' || state.phase === 'slotting') assert.equal(state.walk, undefined);
    }
    assert.ok(walks > 20, `${walks} walks`);
    const v = verifyReplay(createBoard(gridFromMap(MAP).grid), state);
    assert.ok(v.ok, v.error);
  }
});

test('a stance picked mid-turn deals the free dice again: from Defense to walking and back, locked dice stay', () => {
  const s = setup({ dice: [2, 5] });
  const pick = (stance) => { for (const a of restanceActions(s.state, stance)) assert.ok(s.act(a).ok); const p = planDice(s.state, stance); return walkBudget(s.state, s.board, p.move); };
  assert.ok(s.act({ type: 'slot', die: 1, to: 'defense' }).ok);   // the 5 guards (as after an Investigate? turned down)
  assert.equal(pick('guarded'), 2);
  assert.deepEqual(s.state.defSlots, [1], 'it would guard anyway: it stays');
  assert.equal(pick('balanced'), 5);
  assert.equal(pick('run'), 7);
  assert.deepEqual(s.state.defSlots, []);
  // Part way: 2 spent, the 5 in Defense comes back out to walk with.
  for (const a of moveActions(s.state, [0])) assert.ok(s.act(a).ok);
  assert.ok(s.act({ type: 'walk', cell: s.at(17, 5) }).ok);
  assert.ok(s.act({ type: 'slot', die: 1, to: 'defense' }).ok);
  assert.equal(pick('guarded'), 1);
  assert.equal(pick('run'), 6);
  // Locked in by investigating: no stance moves it.
  assert.ok(s.act({ type: 'slot', die: 1, to: 'defense' }).ok);
  s.state.defLocked = [1];
  assert.equal(pick('run'), 1);
  assert.deepEqual(s.state.defSlots, [1]);
});
test('a stance takes over from dice slotted to move by hand', () => {
  const s = setup({ dice: [2, 5] });
  slotted(s, 0);
  assert.equal(walkBudget(s.state, s.board, planDice(s.state, 'run').move), 2);
  for (const a of restanceActions(s.state, 'run')) assert.ok(s.act(a).ok);
  assert.equal(walkBudget(s.state, s.board, planDice(s.state, 'run').move), 7);
});

// Guarded keeps a die back (designer, 2026-12-25): the one that matches the worst attack coming, from skills too.
function fight({ dice, dmg = { fixed: 3 }, ops = null }) {
  const s = setup({ dice, config: { litDefenseBonus: 0 } });
  const pos = s.board.grid.index(17, 5);
  s.state.monsters = [{ id: 'm1', kind: 'malformed-werewolf', pos, prev: -1, hp: 12, maxHp: 12, revealed: true, danger: ops ? [] : [0], dangerTypes: { 0: ['P'] },
    intents: [{ roll: 1, ability: 0, name: 'Blow', kind: 'physical', text: '', ops: ops ?? [{ op: 'attack', dmg }] }] }];
  s.pl.inventory.equipment = [{ id: 'railroad-hammer', label: 'Hammer' }];
  return s;
}
test('Guarded keeps the lowest die that matches the worst attack, the best one when none does, none when nothing is coming', () => {
  const kept = (o) => { const s = fight(o), n = reservedDie(s.state, s.board); return n < 0 ? null : s.state.pool[n].v; };
  assert.equal(kept({ dice: [6, 3, 4] }), 3);
  assert.equal(kept({ dice: [6, 2, 5] }), 5);
  assert.equal(kept({ dice: [1, 2] }), 2);
  assert.equal(kept({ dice: [4, 6, 2], dmg: { dice: 1 } }), 6);   // a rolled attack: its most
  assert.equal(kept({ dice: [6, 3], ops: [{ op: 'heal', n: 3 }] }), null);
  const s = fight({ dice: [6, 3, 4] });
  assert.equal(worstHit(s.state).dmg, 3);
  s.state.monsters = [];
  assert.equal(s.state.pool[reservedDie(s.state, s.board)].v, 6);   // before the monster: an Attack Obol
  const p = planDice(fight({ dice: [6, 3] }).state, 'guarded');
  assert.deepEqual(p, { move: [0], defense: [1] });
});
test('skills leave the kept die alone; one that needs it is marked, and using it anyway is allowed', () => {
  const s = fight({ dice: [6, 3] });
  const swing = () => skillStatus(s.state, s.board, s.pl, { reserve: reservedDie(s.state, s.board) }).find((e) => e.name === 'Bludgeon');
  assert.deepEqual(swing().action.dice, [0], 'the 6, though the 3 would do');
  assert.equal(swing().guard, undefined);
  assert.deepEqual(skillStatus(s.state, s.board, s.pl).find((e) => e.name === 'Bludgeon').action.dice, [1]);   // (no stance: the lowest)
  s.state.pool[0].spent = true;
  assert.deepEqual([swing().status, swing().guard, swing().action.dice], ['now', true, [1]]);
  assert.ok(s.act(swing().action).ok);
  // Kept to the end of the turn: it guards.
  const k = fight({ dice: [6, 3] });
  k.state.pool[0].spent = true;
  for (const a of braceActions(k.state)) assert.ok(k.act(a).ok);
  assert.deepEqual(k.state.defSlots, [1]);
});

test('Guarded after midnight: a walk that ends on an unsearched marker keeps the best die for an Attack Obol', () => {
  // The wolf's 3 lets the 6 walk; the markers are 3 and 5 steps off.
  const s = setup({ dice: [6, 3], marks: { '15,5': 'investigation', '13,5': 'investigation' }, config: { litDefenseBonus: 0 } });
  const wolf = [{ id: 'm1', kind: 'malformed-werewolf', pos: s.at(1, 5), prev: -1, hp: 12, maxHp: 12, revealed: true, danger: [],
    intents: [{ roll: 1, ability: 0, name: 'Blow', kind: 'physical', text: '', ops: [{ op: 'attack', dmg: { fixed: 3 } }] }] }];
  s.state.monsters = wolf;
  const g = stanceReach(s.state, s.board, 'guarded');
  assert.equal(g.budget, 6);
  assert.deepEqual([14, 13, 12].map((x) => g.field.has(s.at(x, 5))), [true, false, true], 'only the far marker is out of reach');
  assert.deepEqual(g.diceTo(s.at(15, 5)), [1], 'the 3 walks to the near one');
  assert.deepEqual(g.diceTo(s.at(12, 5)), [0], 'the 6 walks elsewhere');
  s.state.used.push(s.at(13, 5));
  assert.ok(stanceReach(s.state, s.board, 'guarded').field.has(s.at(13, 5)), 'a searched marker is an ordinary space');
  s.state.used.pop();
  for (const [stance, move] of [['balanced', [0]], ['run', [0]]]) assert.deepEqual(stanceReach(s.state, s.board, stance).diceTo(s.at(13, 5)), move);
  // Walked there: the 6 is what guards at the prompt.
  for (const a of moveActions(s.state, g.diceTo(s.at(15, 5)))) assert.ok(s.act(a).ok);
  assert.ok(s.act({ type: 'walk', cell: s.at(15, 5) }).ok);
  assert.equal(s.state.phase, 'asking');
  assert.deepEqual(braceActions(s.state), [{ type: 'slot', die: 0, to: 'defense' }]);
});
