// The dice that slot themselves (designer, 2026-12-22: Tap to go). The player picks a stance; this says which rolled
// dice would move them and which would guard them. It only plans: the dice stay in hand (a skill can still take them)
// until the screen (play/tapMove.js) plays them as ordinary 'slot' actions, so the rules, replays and online play see
// the same moves as slotting by hand. Dice the player has slotted by hand are left as they are. Pure.
import { movePreview, firstMoveExtra } from './rules.js';
import { reachable } from './route.js';
import { markerKnown } from './sight.js';
import { crateAt } from './carePackage.js';
import { cantInvestigate } from './rescue.js';
import { defenseCalc } from './combat.js';
import { MONSTER_BY_ID } from './cards/monsters.js';

export const STANCES = {
  run: { label: 'Run', note: 'Every die can move you; what you don’t use guards you at the end of the turn' },
  balanced: { label: 'Balanced', note: 'Your best die moves you, the next guards you' },
  guarded: { label: 'Guarded', note: 'Keeps back a die that blocks the worst attack coming, from skills too; the rest move you' },
};
const spent = (state, n) => !!state.pool[n]?.spent;
// Dice still in hand: not spent, not slotted. Best first.
const inHand = (state) => state.pool.map((d, n) => ({ v: d.v, n }))
  .filter(({ n }) => !spent(state, n) && !state.slots.includes(n) && !state.defSlots.includes(n)).sort((a, b) => b.v - a.v || a.n - b.n);

// The most damage one attack could do before their next turn: { dmg, type } from what the monsters have declared, whether
// or not it reaches them where they stand (they may still walk). An Attack Obol's 6 before the monster is out, and for a
// monster whose blows aren't printed as numbers.
const TYPE = { physical: 'P', mental: 'M', spiritual: 'S' };
export function worstHit(state) {
  const seat = state.cur, out = (state.monsters ?? []).filter((m) => m.pos >= 0 && m.hp !== 0 && !m.stunned && !m.fleeing);
  if (!out.length) return (state.monsters ?? []).some((m) => m.pos >= 0 && m.hp !== 0) ? { dmg: 0, type: null } : { dmg: 6, type: null };
  let worst = { dmg: 0, type: null };
  for (const m of out) {
    let known = false;
    for (const it of m.intents ?? []) for (const o of it.ops ?? []) {
      if (!o.dmg) continue;
      known = true;
      const dmg = (o.dmg.fixed ?? 0) + (o.dmg.dice ?? 0) * 6;
      if (dmg > worst.dmg) worst = { dmg, type: TYPE[it.kind] ?? MONSTER_BY_ID[m.kind]?.evidence?.attack ?? null };
    }
    if (!known && (!m.intents?.length || (m.danger ?? []).includes(seat)) && worst.dmg < 6) worst = { dmg: 6, type: null };
  }
  return worst;
}
// Guarded always keeps a die back (designer, 2026-12-25): the lowest in hand that matches that attack, else the one that
// blocks the most. -1: nothing to keep (Defense already holds, no slot free, no dice, or nothing coming). `search`: they
// are about to investigate, where an Attack Obol can do 6 whatever the monster has declared.
export function reservedDie(state, board = null, search = false) {
  const dice = inHand(state), pl = state.players?.[state.cur];
  if (!pl || !dice.length || state.defSlots.length >= state.maxDefense) return -1;
  let { dmg, type } = worstHit(state);
  if (search && dmg < 6) { dmg = 6; type = null; }
  if (!dmg) return -1;
  const value = (ns) => {
    const defense = ns.map((n) => ({ ...state.pool[n] }));
    return board ? Math.max(0, defenseCalc({ ...pl, defense }, type, { state, board }).value - (pl.defenseUsed ?? 0)) : defense.reduce((t, d) => t + d.v, 0);
  };
  if (state.defSlots.length && value(state.defSlots) >= dmg) return -1;
  const can = dice.map(({ v, n }) => ({ v, n, block: value([...state.defSlots, n]) })).sort((a, b) => a.v - b.v || a.n - b.n);
  const match = can.find((d) => d.block >= dmg && (d.v >= dmg || state.defSlots.length));
  return (match ?? can.reduce((a, d) => (d.block > a.block ? d : a))).n;
}

// { move: [die...], defense: [die...] }: the dice in hand (and any slotted by hand) as the stance would play them.
export function planDice(state, stance = 'balanced', board = null, search = false) {
  const dice = inHand(state);
  const move = state.slots.filter((n) => !spent(state, n)), defense = [...state.defSlots];
  const canMove = () => dice.length > 0 && !state.noMove && !byHand && state.slots.filter((n) => spent(state, n)).length + move.length < state.maxSlots;
  const canGuard = () => dice.length > 0 && defense.length < state.maxDefense;
  const byHand = move.length > 0;   // dice put in Movement by hand: those are the move
  const moved = state.pool.some((d) => d.spent && !d.usedFor);
  const take = (to) => to.push(dice.shift().n);
  if (stance === 'guarded') {
    const kept = reservedDie(state, board, search);
    if (kept >= 0) defense.push(...dice.splice(dice.findIndex((d) => d.n === kept), 1).map((d) => d.n));
    while (canGuard()) take(defense);
  }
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
export function restanceActions(state, stance, board = null) {
  const fixed = state.defSlots.filter((n) => spent(state, n) || (state.defLocked ?? []).includes(n));
  const loose = state.defSlots.filter((n) => !fixed.includes(n));
  const freed = { ...state, slots: state.slots.filter((n) => spent(state, n)), defSlots: fixed };
  const plan = planDice(freed, stance, board);
  const keep = loose.filter((n) => plan.defense.includes(n));
  const same = planDice({ ...freed, defSlots: [...fixed, ...keep] }, stance, board).move.join() === plan.move.join();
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

// A space that asks "Investigate?" when they stop on it (rules.js enter), as far as the team knows: a marker still
// unseen in the dark stays an ordinary space, or a gap in the lit spaces would give it away.
const searchable = (state, board, i) => board.grid.cells[i]?.marker === 'investigation' && !(state.used ?? []).includes(i) && markerKnown(state, i, 'investigation') && !crateAt(state, i) && !cantInvestigate(state, state.players[state.cur]);
// Everything in reach in this stance: { plan, budget, field, diceTo(cell) } (field: route.js reachable; diceTo: the dice to
// put in Movement to walk there). In Guarded, a walk that ends on an unsearched marker keeps back the die for an Attack
// Obol too (designer, 2026-12-26), so such a marker may be out of reach while the spaces round it aren't.
export function stanceReach(state, board, stance) {
  const plan = planDice(state, stance, board), budget = walkBudget(state, board, plan.move);
  const field = budget > 0 ? reachable(state, board, budget) : new Map();
  let search = plan;
  if (stance === 'guarded') {
    search = planDice(state, stance, board, true);
    const most = walkBudget(state, board, search.move);
    for (const [i, r] of field) if (r.cost > most && searchable(state, board, i)) field.delete(i);
  }
  const diceTo = (cell) => {
    const { cost } = field.get(cell);
    return state.phase === 'choosing' && cost <= state.steps ? [] : diceFor(state, board, (searchable(state, board, cell) ? search : plan).move, cost);
  };
  return { plan, budget, field, diceTo };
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
