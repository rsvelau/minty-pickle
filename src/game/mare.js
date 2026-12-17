// The Mare (designer, 2026-12-14): a ★★ (placeholder) Semi-Corporeal Spirit, the night-rider of Germanic and Slavic
// folklore that gave the nightmare its name. It creeps in through keyholes, sits on a sleeper's chest and knots their
// hair. The question it asks the team: don't get caught alone (docs/MONSTER_DESIGN.md: one signature mechanic, Ride,
// and one small rule, Keyholes).
//
// The designer's answers (2026-12-14, the pitch):
//   1. Weak to Iron (a knife in the bed) and Magic (hag stones); immune to nothing.
//   2. Keyholes, as pitched. Watch for other Semi-Corporeal creatures that could use it, and maybe a piece of
//      equipment one day.
//   3. While riding it needs a way to break up the rescue, not necessarily damage: Ridden Hard (Claude's proposal,
//      built on the designer's go-ahead): it steers its rider away from the team, so the rescuers have to chase.
//
// The rules:
//   Ride         faces 4-5: "Ride (8)". The nearest lone investigator (no teammate within Mid, 2 spaces) it can reach
//                within 8 steps: it walks to them, climbs on and at once rides them hard (below). No one alone within
//                reach: it pursues the nearest and Attacks instead.
//   Ridden       the rider is Encumbered (one die a turn, as in the Shambler), can't move on their own and can't harm
//                it ("you can't wake yourself"). While it rides, the Mare rolls no dice; its turn is the ride:
//   Ridden Hard  it steers the rider up to `steer` spaces along their walking routes, to the space farthest from the
//                nearest teammate (as the crow flies).
//   Nightmare    then Mental damage to the rider: `nightmare` the first turn, 1 more each turn after (3, 4, 5...).
//   Thrown off   a blow from beside the rider (Close range) that gets through its toughness, or any Iron or Magic
//                blow from there: it lands beside the rider and the ride is over. Hits from farther off hurt it but
//                don't wake the rider: you have to reach them (2026-12-14, after the first balance run: with ranged
//                hits throwing it off, it never got a turn on anyone's back; D teams won 100%). A trap it is carried
//                into throws it off too. So does the rider's death, and its own.
//   Keyholes     it slips through any door, locked, chained, nailed or blocked (monsterTurn.js canWalk). Walls,
//                salt and Wooden Boards still stop it.
//
// The numbers sit on the card (`ride`), so CARD='{"mare":{"ride":{"steer":3}}}' tries others in a playtest.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellLabel } from '../core/state.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { applyDamage } from './combat.js';
import { litAt } from './light.js';

export const RIDE_DEFAULTS = { reach: 8, lone: 2, steer: 4, nightmare: 3, dark: 2 };
export const rideOf = (kind) => ({ ...RIDE_DEFAULTS, ...(MONSTER_BY_ID[kind]?.ride ?? {}) });
// Deep Sleep (the Mother of Mares, 2026-12-17): only a blow of her weakness (Iron or Magic) from beside her rider throws
// her off; one that only gets through her toughness doesn't. `through`: it got through; `weak`: a weakness blow.
export const deepSleep = (kind) => !!MONSTER_BY_ID[kind]?.ride?.deep;
export const wakingBlow = (kind, through, weak) => (deepSleep(kind) ? !!weak : !!(through || weak));

const alive = (state) => state.players.filter((pl) => !pl.dead && !pl.dying && !pl.escaped);
const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };
export const riding = (monster) => monster?.riding !== undefined && monster?.riding !== null;
export const riderOf = (state, monster) => (riding(monster) ? state.players[monster.riding] ?? null : null);

// No teammate within `lone` spaces (as the crow flies): alone in the night.
export function isLone(state, board, pl, lone = RIDE_DEFAULTS.lone) {
  return !alive(state).some((o) => o !== pl && cellRange(board.grid, o.pos, pl.pos) <= lone);
}

// Ride a straggler (the Mother of Mares, 2026-12-17 trial: `ride.straggler`): alone, or the one standing farthest from
// their nearest teammate (as the crow flies; ties all count). The expert bots keep together, so "alone" rarely happens.
const gap = (state, board, pl) => Math.min(Infinity, ...alive(state).filter((o) => o !== pl).map((o) => cellRange(board.grid, o.pos, pl.pos)));
export function rideable(state, board, kind, pl) {
  const r = rideOf(kind);
  if (isLone(state, board, pl, r.lone)) return true;
  if (!r.straggler) return false;
  const g = gap(state, board, pl);
  return alive(state).every((o) => o === pl || gap(state, board, o) <= g);
}

// Who Ride goes for from `from`: the nearest lone investigator among `prey` whose space it can reach within n steps
// (beside them), by `field` (the monster's walking field). { pl, d, path } or null.
export function rideTarget(state, board, kind, prey, field, n) {
  let best = null;
  for (const pl of prey) {
    if (!rideable(state, board, kind, pl)) continue;
    const d = field.dist[pl.pos];
    if (d < 0 || d > n + 1) continue;
    if (!best || d < best.d) best = { pl, d, path: field.path(pl.pos) };
  }
  return best;
}

// It climbs on (the rider must be beside it, or on its space, and still alone). Returns the rider, or null.
export function mount(state, board, monster, pl, ctx, events) {
  if (!pl || riding(monster) || pl.ridden !== undefined && pl.ridden !== null) return null;
  if (cellRange(board.grid, monster.pos, pl.pos) > RANGE.close) return null;
  if (!rideable(state, board, monster.kind, pl)) return null;
  const card = MONSTER_BY_ID[monster.kind];
  if (monster.pos !== pl.pos) {
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: pl.pos });
    monster.prev = monster.pos;
    monster.pos = pl.pos;
  }
  monster.riding = pl.seat;
  monster.rideTurns = 0;
  pl.ridden = monster.id;
  ctx.log(state, `The ${card.name} climbs onto ${pl.name}'s chest and rides them: Encumbered, one die, no moving on their own, and they can't harm it. A teammate's blow from beside them through its toughness, or Iron or Magic from there, throws it off.`);
  events.push({ type: 'ridden', seat: pl.seat, id: monster.id });
  return pl;
}

// Can `pl` wake the rider (throw it off)? Only from beside them: Close range. (The rider can't: equipmentPlay.js
// targetsFor keeps it off their list.)
export const wakes = (board, pl, monster) => riding(monster) && pl?.ridden !== monster.id && cellRange(board.grid, pl.pos, monster.pos) <= RANGE.close;

// The ride is over (no move: see throwOff for that).
export function endRide(state, monster) {
  const pl = riderOf(state, monster);
  monster.riding = null;
  monster.rideTurns = 0;
  if (pl && pl.ridden === monster.id) delete pl.ridden;
  return pl;
}

// Thrown off: it lands on a free space beside the rider (one it could step to), and the ride is over. Returns a line
// for the log, or null if it wasn't riding.
export function throwOff(state, board, monster, ctx, events, canStep = null) {
  if (!riding(monster)) return null;
  const pl = endRide(state, monster);
  const card = MONSTER_BY_ID[monster.kind];
  const g = board.grid;
  const { x, y } = g.coords(monster.pos);
  const taken = (i) => state.players.some((p) => !p.dead && p.pos === i) || state.monsters.some((m) => m !== monster && m.pos === i);
  let land = -1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (!g.cells[c]?.walkable || (canStep && !canStep(monster.pos, c))) continue;
    if (land < 0 || (taken(land) && !taken(c))) land = c;
  }
  if (land >= 0) {
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: land });
    monster.prev = monster.pos;
    monster.pos = land;
  }
  events.push({ type: 'rideOver', seat: pl?.seat, id: monster.id });
  const line = `the ${card.name} is thrown off ${pl ? pl.name : 'its rider'}${land >= 0 ? ` onto ${label(board, land)}` : ''}`;
  ctx?.log?.(state, `${line[0].toUpperCase()}${line.slice(1)}.`);
  return line;
}

// Keep the rides straight after anything happens: a rider dead, escaped or gone, a Mare gone (killed), or the rider
// moved by something else (a pull, a passage): the Mare stays on their back.
export function syncRides(state) {
  for (const pl of state.players) {
    if (pl.ridden === undefined || pl.ridden === null) continue;
    const m = state.monsters?.find((x) => x.id === pl.ridden);
    if (!m || m.riding !== pl.seat || pl.dead || pl.escaped) { delete pl.ridden; if (m && m.riding === pl.seat) endRide(state, m); continue; }
    if (m.pos !== pl.pos) m.pos = pl.pos;
  }
  for (const m of state.monsters ?? []) {
    if (!riding(m)) continue;
    const pl = state.players[m.riding];
    if (!pl || pl.dead || pl.escaped || pl.ridden !== m.id) endRide(state, m);
  }
}

// The declared "action" while it rides: no dice, just the ride.
export function rideIntent(state, monster) {
  const r = rideOf(monster.kind);
  const dmg = r.nightmare + (monster.rideTurns ?? 0);
  return { roll: 0, ability: -1, name: 'Ridden Hard', kind: 'mental', text: `Steer (${r.steer}) away from the team, then Nightmare (${dmg})`, ops: [], unknown: [], ride: true };
}

// Its turn while riding: Ridden Hard, then the Nightmare. `field(from)`: the rider's walking field (moveField).
// `salted`: cells it can't cross. Returns nothing; the rider may die.
export function rideTurn(state, board, monster, ctx, events, { field, salted = [] }) {
  const pl = riderOf(state, monster);
  const card = MONSTER_BY_ID[monster.kind];
  if (!pl || pl.dead) { endRide(state, monster); return; }
  const r = rideOf(monster.kind);
  events.push({ type: 'monsterAct', id: monster.id, ability: 'Ridden Hard', attacks: true });
  ridHard(state, board, monster, pl, ctx, events, { field, salted });
  // The Nightmare: 3, then 4, then 5...
  const dmg = r.nightmare + (monster.rideTurns ?? 0);
  monster.rideTurns = (monster.rideTurns ?? 0) + 1;
  events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell: pl.pos, attack: 'M' });
  applyDamage(state, board, pl, 'M', dmg, { log: ctx.log, source: `The ${card.name}'s Nightmare`, monster: true, attacker: monster }, events);
  if (pl.dead) endRide(state, monster);
}

// Ridden Hard: it steers its rider up to `steer` spaces along their walking routes, away from their nearest teammate
// (as the crow flies) and into the dark: a dark space counts as `dark` spaces farther (light gives the rider Defense).
// Ties: the shorter ride. Also the moment it climbs on (monsterTurn.js).
export function ridHard(state, board, monster, pl, ctx, events, { field, salted = [] }) {
  const card = MONSTER_BY_ID[monster.kind];
  const r = rideOf(monster.kind);
  const mates = alive(state).filter((o) => o !== pl);
  if (mates.length && r.steer > 0) {
    const f = field(pl.pos);
    const g = board.grid;
    const far = (c) => Math.min(...mates.map((o) => cellRange(g, o.pos, c))) + (litAt(state, board, c) ? 0 : r.dark);
    let best = pl.pos, bestFar = far(pl.pos), bestD = 0;
    for (let c = 0; c < g.cells.length; c++) {
      const d = f.dist[c];
      if (d <= 0 || d > r.steer || !g.cells[c].walkable || salted.includes(c)) continue;
      const path = f.path(c);
      if (!path || path.some((s) => salted.includes(s))) continue;
      const v = far(c);
      if (v > bestFar || (v === bestFar && d < bestD)) { best = c; bestFar = v; bestD = d; }
    }
    if (best !== pl.pos) {
      for (const to of f.path(best).slice(1)) {
        events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true });
        events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to });
        pl.pos = to;
        monster.prev = monster.pos;
        monster.pos = to;
      }
      ctx.log(state, `The ${card.name} rides ${pl.name} hard through the night, away from the others: ${label(board, pl.pos)}.`);
    }
  }
}

// Dragged Off (the Night Foal, 2026-12-17 trial: `drag`): a blow that gets through drags its victim up to `n` spaces
// away from their nearest teammate (each step farther, by ways they could walk; never onto a monster), and the foal
// follows into the space they left. So a straggler is made for its mother. Returns the cells they moved through.
export const dragOf = (kind) => MONSTER_BY_ID[kind]?.drag ?? null;
export function dragOff(state, board, monster, pl, ctx, events) {
  const d = dragOf(monster.kind);
  if (!d || pl.dead || pl.dying || pl.pos < 0 || (pl.ridden !== undefined && pl.ridden !== null)) return [];
  const g = board.grid;
  const mates = alive(state).filter((o) => o !== pl);
  if (!mates.length) return [];
  const e2 = (a, b) => { const p = g.coords(a), q = g.coords(b); return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; };
  const far = (i) => Math.min(...mates.map((o) => e2(o.pos, i)));   // straight-line (squared): a sideways step counts
  const blocked = (i) => state.monsters.some((m) => m.pos === i) || mates.some((o) => o.pos === i);
  const path = [pl.pos];
  for (let k = 0; k < (d.n ?? 2); k++) {
    const cur = path[path.length - 1];
    const { x, y } = g.coords(cur);
    let best = -1, bd = far(cur);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.canStep(x, y, dx, dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (blocked(j) || path.includes(j)) continue;
      if (far(j) > bd) { bd = far(j); best = j; }
    }
    if (best < 0) break;
    path.push(best);
  }
  if (path.length < 2) return [];
  for (const to of path.slice(1)) { events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true }); pl.pos = to; }
  pl.prev = -1;
  const follow = path[path.length - 2];
  if (follow !== monster.pos) { events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: follow }); monster.prev = monster.pos; monster.pos = follow; }
  ctx.log(state, `The ${MONSTER_BY_ID[monster.kind].name} drags ${pl.name} ${path.length - 1} space${path.length === 2 ? '' : 's'} away from the others.`);
  return path;
}
