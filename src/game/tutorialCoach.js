// The tutorial's coach (docs/TUTORIAL.md §4): the next thing to do on the planned route, as an action, and the beat
// it belongs to. The view (src/play/tutorial.js) shows it as a hint and highlights it; the tests play the whole night
// with it (tests/tutorial.test.js), which is how the script's dice (tutorialNight.js DICE) are tuned.
//
// The night is taught with Tap to go (designer, 2026-12-25: the default movement), so a suggestion there is one tap:
//   first   the dice the screen slots by itself on that tap (play/tapMove.js), as actions; tutorialActions plays them
//   light   the space to go to: the view stands a pillar of light on it
// With Quick or Tactical movement chosen under More, the dice and directions are suggested one at a time instead.
import { ROUTE, FIGHT_SPOT, cellAt, breakerLive, isTutorial } from './tutorialNight.js';
import { luckLeft } from './stats.js';
import { isMidnight, unlockedFn, canSkipToMidnight } from './rules.js';
import { skillStatus } from './skills.js';
import { cellRange, RANGE } from './cards/injuries.js';
import { planDice, walkBudget, diceFor, moveActions, braceActions, reservedDie } from './autoDice.js';
import { reachable } from './route.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { RECIPE_BY_ID, blocked, payFor } from './obolcraft.js';

// The next route space still to do (a ROUTE entry with its cell), or null once all are done.
export function nextStop(state, board) {
  const grid = board.grid;
  for (const r of ROUTE) {
    const i = cellAt(grid, r.at);
    if (r.marker === 'objective') { if (!state.tutorial?.power) return { ...r, i }; continue; }
    if (r.marker === 'key') { const g = board.keyGroups().cellGroup.get(i); if (g !== undefined && !(state.keys & (1 << g))) return { ...r, i }; continue; }
    if (!(state.used ?? []).includes(i)) return { ...r, i };
  }
  return null;
}

// Walking distance to `goal` from every cell (doors as the team has them unlocked).
function field(state, board, goal) {
  const g = board.grid, open = unlockedFn(state, board);
  const dist = new Int32Array(g.cells.length).fill(-1);
  dist[goal] = 0;
  const q = [goal];
  for (let k = 0; k < q.length; k++) {
    const i = q[k], { x, y } = g.coords(i);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.inBounds(x + dx, y + dy) || !g.canStep(x + dx, y + dy, -dx, -dy, open)) continue;
      const j = g.index(x + dx, y + dy);
      if (dist[j] >= 0) continue;
      dist[j] = dist[i] + 1;
      q.push(j);
    }
  }
  return dist;
}

// Where to head: the next route space; with every one done, the lit street where the fight will be (beat 14); after
// midnight, the wolf.
function goalCell(state, board) {
  if (isMidnight(state)) {
    const more = resupply(state, board);
    if (more >= 0) return more;
    const wolf = state.monsters.find((m) => m.pos >= 0 && m.hp > 0);
    return wolf ? wolf.pos : -1;
  }
  return nextStop(state, board)?.i ?? cellAt(board.grid, FIGHT_SPOT);
}
// The silver first; a skill that breaks its card (the Bat's Shatter) last.
const sliverFirst = (e) => (e.a.limit === 'breaks' ? 2 : e.a.kind === 'silver' ? 0 : 1);
// Weapons that last. The Letter Opener wants a 2 or a 3, so with nothing else in hand he should make another.
const weapons = (pl) => pl.inventory.equipment.filter((it) => EQUIPMENT_BY_ID[it.id]?.abilities
  .some((a) => a.fx?.target === 'monster' && a.fx.dmg !== undefined && a.limit !== 'breaks')).map((it) => it.id);
const needsWeapon = (pl) => !weapons(pl).some((id) => id !== 'silver-letter-opener');
const canCraft = (state, pl) => !blocked(state, pl, RECIPE_BY_ID.equipment);
// Nothing at all to fight with, and too few Obols to make something: the nearest marker that gives either (or -1).
function resupply(state, board) {
  const pl = state.players[state.cur];
  if (weapons(pl).length || canCraft(state, pl)) return -1;
  const dist = field(state, board, pl.pos);
  return ROUTE.filter((r) => ['investigation', 'equipment'].includes(r.marker)).map((r) => cellAt(board.grid, r.at))
    .filter((i) => !(state.used ?? []).includes(i) && dist[i] >= 0).sort((a, b) => dist[a] - dist[b])[0] ?? -1;
}

// Tap to go: the space to tap now. The goal if it is in reach, else the space in reach that leaves the least way to go;
// after midnight, the nearest space beside the wolf. Null when nothing in reach is any nearer.
function walkNext(state, board, goal, midnight, stance) {
  const plan = planDice(state, stance, board);
  const budget = walkBudget(state, board, plan.move);
  if (budget <= 0 || goal < 0) return null;
  const seat = state.cur, from = state.players[seat].pos;
  const dist = field(state, board, goal);
  const left = (i) => (midnight && cellRange(board.grid, i, goal) <= RANGE.close ? 0 : dist[i]);
  const best = [...reachable(state, board, budget)]
    .filter(([i, r]) => r.cost > 0 && dist[i] >= 0 && !(midnight && i === goal) && left(i) < left(from))
    .sort(([i, a], [j, b]) => left(i) - left(j) || a.cost - b.cost)[0];
  if (!best) return null;
  const [cell, { cost }] = best;
  const need = state.phase === 'choosing' && cost <= state.steps ? [] : diceFor(state, board, plan.move, cost);
  return { type: 'walk', seat, cell, light: cell, first: moveActions(state, need).map((a) => ({ ...a, seat })) };
}

// A suggestion as the plain actions that carry it out, in order.
export function tutorialActions(a) {
  const { first = [], light, ...act } = a;
  return [...first, act];
}

// The suggested action now, or null (the night is over). `stance`: how the player has their dice slot themselves.
export function tutorialNext(state, board, stance = 'balanced') {
  const tap = state.config?.movement === 'tap';
  const a = suggest(state, board, stance, tap);
  if (!a) return a;
  const seat = state.cur;
  if (tap) return ['end', 'investigate'].includes(a.type) ? { ...a, first: braceActions(state).map((b) => ({ ...b, seat })) } : a;
  // One step at a time: the light stands on the goal itself.
  const goal = a.type === 'choose' || a.type === 'move' || (a.type === 'slot' && a.to === 'move') ? goalCell(state, board) : -1;
  return goal >= 0 ? { ...a, light: goal } : a;
}
function suggest(state, board, stance, tap) {
  if (!isTutorial(state) || state.phase === 'over' || state.tutorial.end) return null;
  const pl = state.players[state.cur];
  const seat = state.cur;
  const m = state.mystery;
  const grid = board.grid;
  switch (state.phase) {
    case 'scouting': return { type: 'scout', seat, card: 0 };
    case 'revealing': return { type: 'reveal', seat, card: m.deck.findIndex((_, n) => !m.flipped.includes(n)) };
    case 'asking': return { type: 'investigate', seat, yes: true };
    default: break;
  }
  if (state.reactions?.length) return { type: 'react', seat, yes: true };
  if (state.pendingEvent) return { type: 'event', seat, choice: 0 };
  // Name it as soon as the evidence leaves one suspect (Initiative); then, from the lit street, skip to midnight.
  if (m && !m.guess && !m.revealed && m.identified) return { type: 'name', seat, monster: m.monster };
  if (state.phase === 'idle' && !canSkipToMidnight(state) && pl.pos === cellAt(grid, FIGHT_SPOT)) return { type: 'midnight', seat };
  if (breakerLive(state, grid, pl.pos) && ['slotting', 'choosing', 'idle'].includes(state.phase)) return { type: 'objective', seat };
  // In the fight with the Bat broken (or never taken): Alchemy makes a weapon that lasts (tutorialNight.js CRAFTED).
  if (isMidnight(state) && ['idle', 'slotting', 'choosing'].includes(state.phase) && needsWeapon(pl) && canCraft(state, pl)) {
    return { type: 'craft', seat, recipe: 'equipment', pay: payFor(pl, RECIPE_BY_ID.equipment, state) };
  }
  if (state.phase === 'idle') return { type: 'roll', seat };
  const midnight = isMidnight(state) && resupply(state, board) < 0;   // (fetching something to fight with: as before midnight)
  const free = state.pool.map((d, n) => ({ ...d, n })).filter((d) => !d.spent && !state.slots.includes(d.n) && !state.defSlots.includes(d.n));
  const high = () => free.reduce((a, d) => (d.v > a.v ? d : a));
  const goal = goalCell(state, board);
  const near = midnight && goal >= 0 && cellRange(grid, pl.pos, goal) <= RANGE.close;
  const stopped = ['slotting', 'choosing'].includes(state.phase);
  if (midnight && stopped) {
    // The fight (beat 15): the white die first, then Defense if the wolf's action threatens him, then the silver.
    if (pl.white > 0 && !state.deathsDoor) return { type: 'rollWhite', seat };
    const danger = state.monsters.some((mo) => (mo.danger ?? []).includes(seat));
    // (Tap to go: the best die still in hand guards at the end of the turn, so a skill never takes the last one.)
    if (tap && danger && free.length === 1 && !state.defSlots.length) return { type: 'end', seat };
    if (!tap && danger && !state.defSlots.length && free.length) return { type: 'slot', seat, die: high().n, to: 'defense' };
    const reserve = tap && stance === 'guarded' ? reservedDie(state, board) : -1;   // (kept back for Defense: never suggested for a skill)
    const skills = skillStatus(state, board, pl, { reserve }).filter((e) => !e.guard && e.a.fx?.target === 'monster');
    const ready = skills.filter((e) => e.status === 'now' && e.action).sort((a, b) => sliverFirst(a) - sliverFirst(b));
    if (ready.length) return ready[0].action;
    // A pip short for the silver (Pierce on 2-3): Luck nudges a 4 down (or a 1 up).
    const pierce = skills.find((e) => e.card.id === 'silver-letter-opener' && e.status === 'almost' && /don’t make/.test(e.why));
    const nudge = pierce && free.find((d) => d.n !== reserve && (d.v === 4 || d.v === 1));
    if (nudge && luckLeft(state, pl) > 0) return { type: 'luck', seat, die: nudge.n, dir: nudge.v === 4 ? -1 : 1 };
  }
  if (tap) return (stopped && !near && walkNext(state, board, goal, midnight, stance)) || { type: 'end', seat };
  // Defense before the Attack Obol (beat 7): the highest free die.
  if (!midnight && nextStop(state, board)?.obol === 'attack' && !state.defSlots.length && free.length && stopped) {
    return { type: 'slot', seat, die: high().n, to: 'defense' };
  }
  // Ending the turn with a die left over: put it into Defense first (unused dice are lost).
  const endTurn = () => (!midnight && free.length && state.defSlots.length < state.maxDefense ? { type: 'slot', seat, die: high().n, to: 'defense' } : { type: 'end', seat });
  if (state.phase === 'choosing') {
    if (goal < 0 || near || (!midnight && pl.pos === goal)) return endTurn();
    const dist = field(state, board, goal);
    const opts = state.options.filter((o) => dist[o.i] >= 0).sort((a, b) => dist[a.i] - dist[b.i]);
    return opts.length ? { type: 'choose', seat, cell: opts[0].i } : { type: 'end', seat };
  }
  if (state.phase === 'slotting') {
    if (near || goal < 0 || (!midnight && pl.pos === goal)) return endTurn();
    // Move with what's free (in the fight, the wolf comes to him: a short step, a die kept for the silver).
    const keep = midnight ? 2 : 0;
    if (free.length > keep && state.slots.length < state.maxSlots) return { type: 'slot', seat, die: high().n, to: 'move' };
    return state.slots.some((n) => !state.pool[n].spent) ? { type: 'move', seat } : endTurn();
  }
  return { type: 'end', seat };
}
