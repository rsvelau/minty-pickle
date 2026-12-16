// The Kelpie (designer, 2026-12-16): a ★ Spiritual water horse of the Scottish lochs and rivers. A Kill, or Bridle it.
// The question it asks: who goes in after the one it takes, and who fetches the bridle?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A fine, gentle grey horse waits by the water.                -> Gentle Nuzzle: it comes close, soft as you like.
//   2. Whoever lays a hand on it sticks fast to its hide.            -> Stuck Fast.
//   3. It gallops into the water and drags them under.               -> To the Water, then Held Under.
//   4. Slip its bridle off, or a bridle on, and it must obey you.     -> the Bridle (the alternate win).
//   Iron (the bit) and salt (salt water breaks a freshwater spirit) are its weaknesses.
//
// The designer's answers (2026-12-16):
//   1. Pulling free is a general cost (any free die of 4+), not a Fighting die.
//   2. Pulled Under: they are dragged into the shallow water and fight for their lives. Teammates on the shore have only
//      2 turns once the victim enters the water to free them, or the victim dies outright.
//   3. The bridle is fetched from the Outdoor Store; then a free 6, slotted from beside the Kelpie.
//   4. Weak to iron and salt.
//
// The rules:
//   Stuck Fast     its Gentle Nuzzle (1-3), or Mist off the Water (6), through Defense: the one hit is Stuck Fast to
//                  its hide (monster.stuck = seat, pl.stuck = its id). They can't move on their own; it shares their
//                  space. While someone is stuck it rolls no dice: its turn is the drag.
//   To the Water   it drags its victim up to `drag` (5) spaces toward the nearest shore (a space beside open water). On
//                  reaching it, the victim goes into the shallows (the water space beside it); it stands at the edge.
//   Held Under     from the turn they go in, the team has `drown` (2) turns: at the end of the second round after, the
//                  Kelpie's turn comes and they drown, whatever their health.
//   Pull free      any free die of `free` (4)+, by the victim (on land or in the water) or by a teammate beside them.
//                  Freed from the water, they climb out onto the nearest free shore space. The Kelpie steps off them.
//   The Bridle     whoever carries the bridle (Outdoor Store {12}) spends a free 6 from beside the Kelpie (or on its
//                  space): it must obey, and the night is won. Killing it wins too. There is only one (designer,
//                  2026-12-16), and it sinks if its carrier drowns.
//
// The numbers sit on the card (`lure`), so CARD='{"kelpie":{"lure":{"drown":3}}}' tries others in a playtest.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellLabel } from '../core/state.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { killPlayer } from './combat.js';

// count: how `drown` is counted. 'turns': teammates' turns (each teammate's turn that ends with them still under, one
// less; the victim's own turn doesn't count: they fight for their lives); 'rounds': whole rounds, at the Kelpie's turn.
export const LURE_DEFAULTS = { drag: 5, drown: 2, free: 4, count: 'turns' };
export const lureOf = (kind) => (MONSTER_BY_ID[kind]?.lure ? { ...LURE_DEFAULTS, ...MONSTER_BY_ID[kind].lure } : null);
export const isKelpie = (monster) => !!lureOf(monster?.kind);
const name = (monster) => MONSTER_BY_ID[monster.kind].name;
const label = (board, c) => cellLabel(board.grid.coords(c).x, board.grid.coords(c).y);
const has = (v) => v !== undefined && v !== null;

// The one it holds, or null.
export const stuckTo = (state, monster) => (isKelpie(monster) && has(monster.stuck) ? state.players[monster.stuck] ?? null : null);
// The Kelpie `pl` is stuck to, or null.
export const kelpieHolding = (state, pl) => (has(pl?.stuck) ? (state.monsters ?? []).find((m) => m.id === pl.stuck && isKelpie(m)) ?? null : null);
export const drowning = (pl) => has(pl?.drowning);
// Turns the team has left (of `drown`) before the one held under drowns: 2, then 1.
export const breathLeft = (state, monster, pl) => (lureOf(monster.kind).count === 'turns' ? Math.max(0, pl.breath ?? 0)
  : Math.max(0, lureOf(monster.kind).drown - (state.round - pl.drowning)));

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const openWater = (g, i) => g.cells[i]?.area === 'water' && !g.cells[i].bridge;
// The open water beside a walkable space (orthogonal), or -1.
function waterBeside(g, c) {
  const { x, y } = g.coords(c);
  for (const [dx, dy] of DIRS) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const n = g.index(x + dx, y + dy);
    if (openWater(g, n)) return n;
  }
  return -1;
}
export const isShore = (board, c) => !!board.grid.cells[c]?.walkable && !openWater(board.grid, c) && waterBeside(board.grid, c) >= 0;

// A walking field from `from` over walkable spaces (walls and shut doors stop it; salt too). { dist, path(c) }.
function field(board, from, salted = []) {
  const g = board.grid;
  const dist = new Array(g.cells.length).fill(-1), prev = new Array(g.cells.length).fill(-1);
  dist[from] = 0;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const { x, y } = g.coords(c);
    for (const [dx, dy] of DIRS) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      const n = g.index(x + dx, y + dy);
      if (dist[n] >= 0 || !g.cells[n].walkable || openWater(g, n) || salted.includes(n) || !g.canStep(x, y, dx, dy)) continue;
      dist[n] = dist[c] + 1; prev[n] = c; q.push(n);
    }
  }
  return { dist, path: (c) => { if (dist[c] < 0) return null; const out = [c]; while (out[0] !== from) out.unshift(prev[out[0]]); return out; } };
}

// Stuck Fast: its blow got through `pl`'s Defense. Returns true if they stick.
export function stickFast(state, board, monster, pl, ctx, events) {
  if (!isKelpie(monster) || has(monster.stuck) || pl.dead || pl.dying || has(pl.stuck)) return false;
  monster.stuck = pl.seat;
  pl.stuck = monster.id;
  if (monster.pos !== pl.pos) { events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: pl.pos }); monster.prev = monster.pos; monster.pos = pl.pos; }
  state.kelpieStuck = (state.kelpieStuck ?? 0) + 1;
  const l = lureOf(monster.kind);
  ctx.log(state, `${pl.name}'s hand sinks into the ${name(monster)}'s wet hide and sticks fast: Stuck Fast, no moving on their own. It will drag them to the water. Any free die of ${l.free}+ pulls them loose (theirs, or a teammate's from beside them).`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'Stuck Fast' });
  return true;
}

// Let go of the one it holds: out of the water onto the shore, and it steps off them. `how`: a line for the log, or ''.
export function release(state, board, monster, ctx, events, how = '') {
  const pl = stuckTo(state, monster);
  if (has(monster)) monster.stuck = null;
  if (!pl) return null;
  const wet = drowning(pl);
  delete pl.stuck;
  delete pl.drowning;
  delete pl.breath;
  const g = board.grid;
  const taken = (i) => state.players.some((p) => p !== pl && !p.dead && p.pos === i) || state.monsters.some((m) => m.pos === i);
  const beside = (c) => { const { x, y } = g.coords(c); return [...DIRS, [1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([dx, dy]) => g.inBounds(x + dx, y + dy)).map(([dx, dy]) => g.index(x + dx, y + dy)).filter((n) => g.cells[n].walkable && !openWater(g, n)); };
  if (!pl.dead && g.cells[pl.pos] && (openWater(g, pl.pos) || !g.cells[pl.pos].walkable)) {
    // Out of the shallows: the nearest free walkable space beside them (else the Kelpie's own edge).
    const out = beside(pl.pos);
    const to = out.find((n) => !taken(n)) ?? out[0] ?? monster.pos;
    events.push({ type: 'step', seat: pl.seat, from: pl.pos, to });
    pl.pos = to;
  }
  if (monster.pos === pl.pos && monster.hp !== 0 && state.monsters.includes(monster)) {
    // It shies off them, onto a free space beside.
    const { x, y } = g.coords(monster.pos);
    const off = DIRS.filter(([dx, dy]) => g.inBounds(x + dx, y + dy) && g.canStep(x, y, dx, dy)).map(([dx, dy]) => g.index(x + dx, y + dy)).filter((n) => g.cells[n].walkable && !openWater(g, n));
    const to = off.find((n) => !taken(n)) ?? off[0];
    if (to !== undefined) { events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to }); monster.prev = monster.pos; monster.pos = to; }
  }
  if (how) ctx?.log?.(state, how);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: wet ? 'Out of the water' : 'Pulled free' });
  return pl;
}

// Keep it straight after anything happens: a victim dead, escaped or gone, a Kelpie gone (killed or bridled: the one
// in the water climbs out), or a stuck victim moved by something else (it stays on them).
export function syncKelpie(state, board) {
  for (const pl of state.players) {
    if (!has(pl.stuck)) continue;
    const m = (state.monsters ?? []).find((x) => x.id === pl.stuck);
    if (!m || m.stuck !== pl.seat || pl.dead || pl.escaped) {
      if (m && m.stuck === pl.seat) m.stuck = null;
      const fake = { kind: 'kelpie', stuck: pl.seat, pos: -1, hp: 0 };
      release(state, board, fake, null, []);
      continue;
    }
    if (!drowning(pl) && m.pos !== pl.pos) m.pos = pl.pos;
  }
  for (const m of state.monsters ?? []) {
    if (!isKelpie(m) || !has(m.stuck)) continue;
    const pl = state.players[m.stuck];
    if (!pl || pl.dead || pl.escaped || pl.stuck !== m.id) m.stuck = null;
  }
}

// Who can pull `victim` free: the victim, or a teammate beside them.
export const canPull = (board, pl, victim) => !!victim && has(victim.stuck) && !pl.dead && !pl.dying && (pl === victim || cellRange(board.grid, pl.pos, victim.pos) <= RANGE.close);
// The stuck investigator `pl` could pull free from where they stand (themselves first), or null.
export function pullable(state, board, pl) {
  if (has(pl.stuck)) return pl;
  return state.players.find((v) => v !== pl && !v.dead && has(v.stuck) && kelpieHolding(state, v) && canPull(board, pl, v)) ?? null;
}

// The declared action while it holds someone: no dice.
export function kelpieIntent(state, monster) {
  const pl = stuckTo(state, monster);
  const l = lureOf(monster.kind);
  if (pl && drowning(pl)) {
    const left = breathLeft(state, monster, pl);
    return { roll: 0, ability: -1, name: 'Held Under', kind: 'spiritual', text: left <= 1 ? `${pl.name} drowns at the end of this round unless pulled free` : `${pl.name} is held under: ${left} turns to pull them free`, ops: [], unknown: [], kelpie: true };
  }
  return { roll: 0, ability: -1, name: 'To the Water', kind: 'spiritual', text: `drags ${pl?.name ?? 'its victim'} up to ${l.drag} spaces toward the water, and under`, ops: [], unknown: [], kelpie: true };
}
// Who's in danger: the one it holds (drowning only on the last turn, but every turn brings them nearer).
export const kelpieDanger = (state, monster) => { const pl = stuckTo(state, monster); return pl ? [pl.seat] : []; };

// Its turn while it holds someone. `mods.immobile` (a trap, Choke): it can't drag, but the one under the water still
// runs out of breath.
export function kelpieTurn(state, board, monster, ctx, events, { mods = {}, salted = [] } = {}) {
  const pl = stuckTo(state, monster);
  if (!pl || pl.dead) { monster.stuck = null; return; }
  const l = lureOf(monster.kind);
  const nm = name(monster);
  const g = board.grid;
  if (drowning(pl)) {
    events.push({ type: 'monsterAct', id: monster.id, ability: 'Held Under', attacks: true });
    if (l.count !== 'turns' && state.round - pl.drowning >= l.drown) drownNow(state, board, monster, pl, ctx, events);
    else ctx.log(state, `The ${nm} holds ${pl.name} under the water. ${breathLeft(state, monster, pl)} turn${breathLeft(state, monster, pl) === 1 ? '' : 's'} left to pull them free.`);
    return;
  }
  events.push({ type: 'monsterAct', id: monster.id, ability: 'To the Water', attacks: true });
  if (mods.immobile) { ctx.log(state, `The ${nm} strains toward the water, but it is held fast: ${pl.name} stays where they are.`); return; }
  const f = field(board, pl.pos, salted);
  let best = -1;
  for (let c = 0; c < g.cells.length; c++) if (f.dist[c] >= 0 && isShore(board, c) && (best < 0 || f.dist[c] < f.dist[best])) best = c;
  if (best < 0) { ctx.log(state, `The ${nm} tosses its head, finding no way to the water.`); return; }
  const path = f.path(best);
  const walk = path.slice(1, 1 + l.drag);
  for (const to of walk) {
    events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true });
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to });
    pl.pos = to; monster.prev = monster.pos; monster.pos = to;
  }
  if (pl.pos === best) {
    const w = waterBeside(g, best);
    events.push({ type: 'step', seat: pl.seat, from: pl.pos, to: w, pulled: true });
    pl.pos = w;
    pl.drowning = state.round;
    pl.breath = l.drown;
    state.kelpieUnder = (state.kelpieUnder ?? 0) + 1;
    ctx.log(state, `The ${nm} plunges into the shallows at ${label(board, best)} and drags ${pl.name} under. The team has ${l.drown} ${l.count === 'turns' ? 'teammates\' turns' : 'turns'} to pull them free (any free die of ${l.free}+, from beside them, or theirs), or they drown.`);
    events.push({ type: 'objStep', seat: pl.seat, cell: w, text: 'Under the water' });
  } else ctx.log(state, `The ${nm} gallops for the water, ${pl.name} stuck fast to its side: ${label(board, pl.pos)}, ${f.dist[best] - walk.length} space${f.dist[best] - walk.length === 1 ? '' : 's'} from the shore.`);
}

// They drown: the struggling stops.
function drownNow(state, board, monster, pl, ctx, events) {
  const g = board.grid;
  monster.stuck = null;
  delete pl.stuck; delete pl.drowning; delete pl.breath;
  // The river gives back what they carried, at the edge.
  events.push({ type: 'step', seat: pl.seat, from: pl.pos, to: monster.pos, pulled: true });
  pl.pos = monster.pos;
  state.kelpieDrowned = (state.kelpieDrowned ?? 0) + 1;
  // The one bridle (designer, 2026-12-16) sinks with them.
  const k = (pl.carry ?? []).findIndex((c) => c.item === 'bridle');
  if (k >= 0) { pl.carry.splice(k, 1); state.kelpieBridleLost = true; ctx.log(state, `The bridle sinks with ${pl.name}: there was only the one.`); }
  killPlayer(state, pl, { log: ctx.log, text: `The ${name(monster)} holds ${pl.name} under the black water until the struggling stops` });
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `${pl.name} drowns` });
  // It shies off the body.
  const { x, y } = g.coords(monster.pos);
  const off = DIRS.filter(([dx, dy]) => g.inBounds(x + dx, y + dy) && g.canStep(x, y, dx, dy)).map(([dx, dy]) => g.index(x + dx, y + dy)).filter((n) => g.cells[n].walkable && !openWater(g, n) && !state.players.some((p) => !p.dead && p.pos === n));
  if (off.length) { events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: off[0] }); monster.prev = monster.pos; monster.pos = off[0]; }
}

// The end of `pl`'s turn (rules.js endTurn): a teammate's turn gone by, and the one under the water is a breath
// nearer drowning (count 'turns'). The victim's own turn doesn't count.
export function breathOut(state, board, pl, ctx, events) {
  for (const m of state.monsters ?? []) {
    const v = stuckTo(state, m);
    if (!v || !drowning(v) || v === pl || lureOf(m.kind).count !== 'turns') continue;
    v.breath = (v.breath ?? lureOf(m.kind).drown) - 1;
    if (v.breath <= 0) drownNow(state, board, m, v, ctx, events);
    else ctx.log(state, `${v.name} is still under the water: ${v.breath} more turn${v.breath === 1 ? '' : 's'} to pull them free.`);
  }
}

// For the monster row: who it holds, and how long they have.
export function kelpieStatus(state, monster) {
  const pl = stuckTo(state, monster);
  if (!pl) return '';
  return drowning(pl) ? `🌊 ${pl.name} under the water: ${breathLeft(state, monster, pl)} turn${breathLeft(state, monster, pl) === 1 ? '' : 's'}` : `🐴 ${pl.name} stuck fast`;
}
