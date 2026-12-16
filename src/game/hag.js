// The Night Hag (designer, 2026-12-16): a ★★★★ Spiritual hag of British and Newfoundland folklore (the Old Hag, the
// mara, hag-riding): she crouches on a sleeper's chest until they can't move or breathe. A Kill. The question she asks:
// who stands in the dark tonight, and where do we hold out?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A crooked old woman crouched on a sleeper's chest, pressing down. -> the Weight; Ride the Sleeper.
//   2. She comes only in the dark, heavier every night.                  -> the Weight settles only on the unlit;
//                                                                            light sheds it; Snuff the Lights.
//   3. A hag stone (a stone with a hole worn through) over the door.     -> the Hag Stone: a warded building.
//   Iron (a horseshoe over the bed) and crystal (the hag stone itself) are her weaknesses.
//
// The designer's answers (2026-12-16): every default of the pitch.
//   1. Each Weight: −2 Movement and −1 Defense; at 3 (the cap), Smothered.
//   2. One Hag Stone (Curio Shop {7}); it cracks after 3 of her turns clawing at it.
//   3. Snuff the Lights is her 6.
//   4. Spiritual; weak to iron and crystal.
//
// The rules:
//   The Weight     at the end of her turn she settles on an investigator on an unlit space (not in the warded
//                  building): the most Weight first, then the nearest to her. +1 Weight (pl.weight), up to `cap` (3).
//                  Each: −2 Movement, −1 Defense (combat.js).
//   Smothered      at 3 Weight: at the start of each of her turns, a Spiritual die that Defense doesn't stop.
//   Shaking it off start your turn on a lit space: 1 Weight less (rules.js).
//   Ride the Sleeper (4-5) she flies up to 8 (over anything) to the most-Weighted investigator in the dark and lands
//                  beside them; 2 dice; through Defense, +1 Weight. No one in the dark in reach: she pursues (6).
//   Snuff the Lights (6) every light within 3 of her goes out until the end of the next round (light.js), then she
//                  pursues (4).
//   The Hag Stone  one, at the Curio Shop {7}. Inside a building, its carrier spends any free die to hang it over the
//                  door: she can't enter that building, strike anyone inside or settle the Weight on them. With no one
//                  else to hunt she comes to its door; each of her turns she ends beside the building, she claws at
//                  the stone: after `claws` (3) it cracks and is gone.
//
// The numbers sit on the card (`hag`), so CARD='{"night-hag":{"hag":{"claws":4}}}' tries others in a playtest.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { applyDamage } from './combat.js';
import { litAt } from './light.js';
import { buildingOf } from './sluagh.js';

export const HAG_DEFAULTS = { cap: 3, move: 2, def: 1, claws: 3, snuff: 3, smother: 1, feed: 0, lit: 2 };   // lit: toughness lost on a lit space (shade.js)
export const hagOf = (kind) => (MONSTER_BY_ID[kind]?.hag ? { ...HAG_DEFAULTS, ...MONSTER_BY_ID[kind].hag } : null);
export const isHag = (monster) => !!hagOf(monster?.kind);
export const hagIn = (state) => (state.monsters ?? []).find(isHag) ?? null;
const name = (monster) => MONSTER_BY_ID[monster.kind].name;
const alive = (state) => state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0);
export const weightOf = (pl) => pl?.weight | 0;

// The warded building (the Hag Stone over its door), or -1.
export const wardedBuilding = (state) => (state.hagWard ? state.hagWard.b : -1);
export const inWard = (state, board, cell) => !!state.hagWard && cell >= 0 && buildingOf(board, cell) === state.hagWard.b;
export const warded = (state, board, pl) => inWard(state, board, pl?.pos);

// Snuffed light (Snuff the Lights): is `cell` dark by her hand right now?
export const snuffed = (state, cell) => !!state.snuff && state.round <= state.snuff.until && state.snuff.cells.includes(cell);

// Who she can come for: those outside the warded building; with no one else, those inside (she comes to its door).
export function hagPrey(state, board, all) {
  if (!board || !state.hagWard) return all;
  const out = all.filter((pl) => !warded(state, board, pl));
  return out.length ? out : all;
}

// The sleeper: on an unlit space, not warded. The most Weight first, then the nearest to `from` (as the crow flies),
// then the lower seat. `within`: as the crow flies (Ride the Sleeper's 8).
export function sleeperOf(state, board, from, within = Infinity, pool = alive(state)) {
  const g = board.grid;
  return pool
    .filter((pl) => !litAt(state, board, pl.pos) && !warded(state, board, pl) && cellRange(g, from, pl.pos) <= within)
    .sort((a, b) => weightOf(b) - weightOf(a) || cellRange(g, from, a.pos) - cellRange(g, from, b.pos) || a.seat - b.seat)[0] ?? null;
}

// A free walkable space beside `pl` where she can land (not inside the warded building): the nearest to `from`.
export function landBeside(state, board, pl, from) {
  const g = board.grid;
  const { x, y } = g.coords(pl.pos);
  const taken = (c) => state.players.some((p) => !p.dead && p.pos === c) || state.monsters.some((m) => m.pos === c);
  let best = -1, bd = Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (!g.cells[c].walkable || taken(c) || inWard(state, board, c)) continue;
    const d = cellRange(g, from, c);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

// +1 Weight on `pl` (up to the cap). Returns a line for the log, or null.
export function addWeight(state, monster, pl) {
  const h = hagOf(monster.kind);
  if (!pl || pl.dead || pl.dying || weightOf(pl) >= h.cap) return null;
  pl.weight = weightOf(pl) + 1;
  state.hagWeights = (state.hagWeights ?? 0) + 1;
  // Feeding on their breath (a trial lever, `feed`): health back with each Weight she settles.
  if (h.feed && monster.hp !== null && monster.hp > 0) { const was = monster.hp; monster.hp = Math.min(monster.maxHp ?? monster.hp, monster.hp + h.feed); state.hagFed = (state.hagFed ?? 0) + monster.hp - was; }
  return pl.weight >= h.cap
    ? `The ${name(monster)} presses down on ${pl.name}'s chest: Weight ${pl.weight}. Smothered: they can't breathe (a Spiritual die each of her turns, Defense no help) until they shake it off in the light.`
    : `The ${name(monster)} presses down on ${pl.name}'s chest: Weight ${pl.weight} (−${h.move * pl.weight} Movement, −${h.def * pl.weight} Defense). Start a turn in the light to shake 1 off.`;
}

// Start of `pl`'s turn (rules.js): on a lit space, 1 Weight less.
export function shedWeight(state, board, pl) {
  if (!weightOf(pl) || !litAt(state, board, pl.pos)) return null;
  pl.weight = weightOf(pl) - 1;
  state.hagShed = (state.hagShed ?? 0) + 1;
  if (!pl.weight) delete pl.weight;
  return `${pl.name} gulps air in the light: the weight on their chest eases (Weight ${weightOf(pl)}).`;
}

// The start of her turn: the Smothered can't breathe.
export function smother(state, board, monster, ctx, events, rollDie) {
  const h = hagOf(monster.kind);
  for (const pl of alive(state)) {
    if (weightOf(pl) < h.cap) continue;
    let n = 0;
    for (let k = 0; k < h.smother; k++) n += rollDie();
    state.hagSmothers = (state.hagSmothers ?? 0) + 1;
    events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell: pl.pos, attack: 'S' });
    applyDamage(state, board, pl, 'S', n, { log: ctx.log, source: `The ${name(monster)}'s weight (Smothered)`, monster: true, attacker: monster, pierce: true }, events);
  }
}

// Snuff the Lights: every light within `snuff` of her goes out until the end of the next round.
export function snuff(state, board, monster, ctx) {
  const h = hagOf(monster.kind);
  const g = board.grid;
  const cells = [];
  for (let c = 0; c < g.cells.length; c++) if (cellRange(g, monster.pos, c) <= h.snuff) cells.push(c);
  state.snuff = { cells, until: state.round + 1 };
  state.hagSnuffs = (state.hagSnuffs ?? 0) + 1;
  ctx.log(state, `The ${name(monster)} breathes on the lights: every lamp within ${h.snuff} spaces gutters out until the end of the next round.`);
}

// The end of her turn: the Weight settles on a sleeper; she claws at the Hag Stone if she's beside its building.
export function hagEndTurn(state, board, monster, ctx, events) {
  const h = hagOf(monster.kind);
  if (state.snuff && state.round > state.snuff.until) delete state.snuff;
  const s = sleeperOf(state, board, monster.pos);
  if (s) {
    const line = addWeight(state, monster, s);
    if (line) { ctx.log(state, line); events.push({ type: 'objStep', seat: s.seat, cell: s.pos, text: `Weight ${s.weight}` }); }
  }
  if (state.hagWard && !monster.mods?.immobile) {
    const g = board.grid;
    const { x, y } = g.coords(monster.pos);
    let beside = false;
    for (let dx = -1; dx <= 1 && !beside; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      if (inWard(state, board, g.index(x + dx, y + dy))) { beside = true; break; }
    }
    if (beside) {
      state.hagWard.claws = (state.hagWard.claws ?? 0) + 1;
      state.hagClaws = (state.hagClaws ?? 0) + 1;
      if (state.hagWard.claws >= h.claws) {
        state.hagWard = null;
        state.hagCracked = (state.hagCracked ?? 0) + 1;
        ctx.log(state, `The ${name(monster)} claws at the hag stone over the door until it cracks in two: the ward is gone.`);
        events.push({ type: 'objStep', cell: monster.pos, text: 'The Hag Stone cracks' });
      } else ctx.log(state, `The ${name(monster)} claws at the hag stone over the door (${state.hagWard.claws} of ${h.claws}).`);
    }
  }
}

// Hang the Hag Stone: why `pl` can't (no die checked), or ''.
export function wardError(state, board, pl) {
  if (!(pl.carry ?? []).some((c) => c.item === 'hagstone')) return 'you have no hag stone';
  if (buildingOf(board, pl.pos) < 0) return 'stand inside a building';
  return '';
}
export function hangStone(state, board, pl) {
  const k = pl.carry.findIndex((c) => c.item === 'hagstone');
  pl.carry.splice(k, 1);
  state.hagWard = { b: buildingOf(board, pl.pos), claws: 0, round: state.round };
  state.hagHung = (state.hagHung ?? 0) + 1;
  return `${pl.name} hangs the hag stone over the door: the Night Hag can't come in, or touch anyone inside, while it holds.`;
}

// For the monster row.
export function hagStatus(state) {
  const m = hagIn(state);
  if (!m) return '';
  const weighed = alive(state).filter((pl) => weightOf(pl)).map((pl) => `${pl.name} ${'●'.repeat(weightOf(pl))}`);
  const ward = state.hagWard ? `🪨 warded (${state.hagWard.claws ?? 0}/${hagOf(m.kind).claws} claws)` : '';
  return [weighed.length ? `Weight: ${weighed.join(', ')}` : '', ward].filter(Boolean).join(' · ');
}
