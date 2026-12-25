// The dice that slot themselves (designer, 2026-12-22: Tap to go). The player picks a stance; this says which rolled
// dice would move them and which would guard them. It only plans: the dice stay in hand (a skill can still take them)
// until the screen (play/tapMove.js) plays them as ordinary 'slot' actions, so the rules, replays and online play see
// the same moves as slotting by hand. Dice the player has slotted by hand are left as they are. Pure.
import { movePreview, firstMoveExtra } from './rules.js';

export const STANCES = {
  run: { label: 'Run', note: 'Every die can move you; what you don’t use guards you at the end of the turn' },
  balanced: { label: 'Balanced', note: 'Your best die moves you, the next guards you' },
  guarded: { label: 'Guarded', note: 'Your best dice guard you; the rest move you' },
};
const spent = (state, n) => !!state.pool[n]?.spent;
// Dice still in hand: not spent, not slotted. Best first.
const inHand = (state) => state.pool.map((d, n) => ({ v: d.v, n }))
  .filter(({ n }) => !spent(state, n) && !state.slots.includes(n) && !state.defSlots.includes(n)).sort((a, b) => b.v - a.v || a.n - b.n);

// { move: [die...], defense: [die...] }: the dice in hand (and any slotted by hand) as the stance would play them.
export function planDice(state, stance = 'balanced') {
  const dice = inHand(state);
  const move = state.slots.filter((n) => !spent(state, n)), defense = [...state.defSlots];
  const canMove = () => dice.length > 0 && !state.noMove && !byHand && state.slots.filter((n) => spent(state, n)).length + move.length < state.maxSlots;
  const canGuard = () => dice.length > 0 && defense.length < state.maxDefense;
  const byHand = move.length > 0;   // dice put in Movement by hand: those are the move
  const moved = state.pool.some((d) => d.spent && !d.usedFor);
  const take = (to) => to.push(dice.shift().n);
  if (stance === 'guarded') while (canGuard()) take(defense);
  if (stance === 'balanced') {
    if (canMove() && !(moved && dice.length === 1 && canGuard())) take(move);   // (once they have moved, the last die guards)
    if (canGuard()) take(defense);
  }
  while (canMove()) take(move);
  return { move, defense };
}

// A stance picked mid-turn deals the dice again (designer, 2026-12-25): the slot actions that take back every die it would
// use otherwise, from Movement and from Defense. Dice already walked with, and Defense dice locked in by investigating,
// stay. A die that would guard anyway stays in Defense, as long as that leaves the same dice to move with.
export function restanceActions(state, stance) {
  const fixed = state.defSlots.filter((n) => spent(state, n) || (state.defLocked ?? []).includes(n));
  const loose = state.defSlots.filter((n) => !fixed.includes(n));
  const freed = { ...state, slots: state.slots.filter((n) => spent(state, n)), defSlots: fixed };
  const plan = planDice(freed, stance);
  const keep = loose.filter((n) => plan.defense.includes(n));
  const same = planDice({ ...freed, defSlots: [...fixed, ...keep] }, stance).move.join() === plan.move.join();
  return [
    ...state.slots.filter((n) => !spent(state, n)).map((die) => ({ type: 'slot', die, to: 'move' })),
    ...loose.filter((n) => !same || !keep.includes(n)).map((die) => ({ type: 'slot', die, to: 'defense' })),
  ];
}

// Steps they could walk now with these dice in Movement (default: the ones slotted), what's left of the move included.
export function walkBudget(state, board, move = null) {
  if (!['slotting', 'choosing'].includes(state.phase) || state.noMove) return 0;
  const slots = move ? [...state.slots.filter((n) => spent(state, n)), ...move] : state.slots;
  const dice = movePreview({ ...state, slots }, board)?.total ?? 0;
  if (state.phase === 'choosing') return state.steps + dice;
  return dice ? Math.max(0, dice + firstMoveExtra(state)) : 0;
}

// Of the dice that may move, the fewest pips that still cover `cost` steps: the others stay in hand.
export function diceFor(state, board, move, cost) {
  let best = move, bestPips = Infinity;
  for (let mask = 0; mask < 1 << move.length; mask++) {
    const pick = move.filter((_, k) => mask & (1 << k));
    if (walkBudget(state, board, pick) < cost) continue;
    const pips = pick.reduce((t, n) => t + state.pool[n].v, 0);
    if (pips < bestPips) { best = pick; bestPips = pips; }
  }
  return best;
}

// The slot actions that put `want` in Movement (dice there and not wanted come out first).
export const moveActions = (state, want) => [
  ...state.slots.filter((n) => !spent(state, n) && !want.includes(n)),
  ...want.filter((n) => !state.slots.includes(n)),
].map((n) => ({ type: 'slot', die: n, to: 'move' }));

// The best dice in hand into the free Defense slots: before an investigation, and at the end of the turn (where they
// would otherwise be lost).
export const braceActions = (state) => inHand(state).slice(0, Math.max(0, state.maxDefense - state.defSlots.length))
  .map(({ n }) => ({ type: 'slot', die: n, to: 'defense' }));
