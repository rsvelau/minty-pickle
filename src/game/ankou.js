// The Ankou (designer, 2026-12-14): a ★★ (placeholder) Spirit, Death's servant in Breton folklore. Redesigned from
// the legend (docs/MONSTER_DESIGN.md §1.13) after a first pitch that wasn't: what the folklore gives, and the rule each
// item became:
//   1. He drives a creaking cart along the roads; he and the cart go together.  -> the cart keeps to the streets
//      (outdoorsOnly, as the Barghest) and is the monster.
//   2. He comes for one whose time has come; where the cart stops, someone dies.  -> the Mark.
//   3. Two companions: one opens the gates and doors, one lifts the dead in.  -> Fetch: a companion walks in.
//   4. His head turns all the way round: he sees everything.  -> The Head Turns (an LoS Attack on all he can see).
//   5. His scythe's blade faces outward.  -> The Scythe (everyone beside the cart).
//   6. The man who mended the cart's broken linchpin died soon after.  -> pull the linchpins; you become the Marked,
//      and Death's touch hurts you as you do.
//   7. He can't be killed.  -> no health; the objective is the only win.
//   8. He belongs to the churchyard.  -> a new Lair, the Ossuary (the charnel house in a Breton churchyard).
//
// The designer's answers (2026-12-14):
//   1. Breaking the cart by its linchpins: yes.
//   2. Weak to Magic (the legend gives him no weakness).
//   3. The companion follows the marked indoors, to keep the pressure on them: a building is no refuge.
//   4. A new Lair with broad use (the Ossuary), not a fifth Uncovered Grave; later, see whether any Uncovered Grave
//      monster fits it better.
//
// The rules:
//   The Mark    from midnight he has come for one investigator: the most hurt (the highest injury on one track, then
//               the most in all; ties: the nearest the cart, then the lowest seat). If they die or escape, the next.
//   Drive On    "Pursue (8) and Fetch (2 dice)": the cart rolls along the streets to a space from which a companion
//               reaches the Marked: of those within the move, the one farthest from every other investigator (Death
//               keeps his distance). Then a companion walks from the cart up to `reach` spaces, through any door (he
//               opens them) but not walls or salt, and strikes the Marked if he reaches them (beside them, or theirs).
//   Linchpins   an investigator beside the cart (Close range) can spend a rolled 6 (free, not slotted) to pull one, one a
//               round (`perRound`). Death's touch: they take `touch` Spiritual at once, and become the Marked; then the
//               horses bolt, `bolt` spaces down the streets away from everyone. With `pins` pulled the wheel comes off:
//               the cart can't move, and the objective is done (it takes hold 3 rounds after he rises: FINISH_AFTER).
//   Shying      a blow that gets through his toughness, or any Magic blow, makes the horses shy: the cart doesn't
//               move on its next turn (its other actions still happen). Horses that have just stood shying are
//               steady for the turn after (no shying two turns running: 2026-12-14, ranged teams held the cart out
//               of reach all night and lost to the dawn).
//   On the road he rises at the street space nearest his Lair (the cart sets out from the churchyard).
//
// Tuning (2026-12-14, expert bots, 4 players, 40 games a cell; the record in docs/PLAYTEST.md). As pitched (2 pins,
// reach 4, Fetch die + 1, The Head Turns on the nearest): 100% wins at D, C and B: the cart drove into the team's arms
// and both pins came out in a round. Then, in turn: the cart keeps its distance, the bolt, Death's touch, one pin a
// round, 4 pins, reach 8, Fetch 2 dice and The Head Turns on all he can see: D 48%, C 80%, B 83%. Then steady horses
// (no shying twice running; ranged teams had frozen the cart out of reach): D 50%, C 75%, B 78%, A 93%.
// Departures from the legend these added: 4 linchpins (a cart has 2; read it as 2 a wheel), the bolt and one a round.
//
// The numbers sit on the card (`ankou`), so CARD='{"ankou":{"ankou":{"reach":6}}}' tries others in a playtest.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellLabel } from '../core/state.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { anyDoor } from './doors.js';

export const ANKOU_DEFAULTS = { reach: 8, pins: 4, bolt: 8, touch: '2 dice', perRound: true };
export const ankouOf = (kind) => ({ ...ANKOU_DEFAULTS, ...(MONSTER_BY_ID[kind]?.ankou ?? {}) });
export const marks = (kind) => !!MONSTER_BY_ID[kind]?.marks;

const alive = (state) => state.players.filter((pl) => !pl.dead && !pl.dying && !pl.escaped && pl.pos >= 0);
const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };
const hurt = (pl) => { const v = Object.values(pl.injuries ?? {}); return [Math.max(0, ...v), v.reduce((a, b) => a + b, 0)]; };

// The Marked investigator, if they're still in the night.
export function markedOf(state, monster) {
  const pl = monster?.marked !== undefined && monster?.marked !== null ? state.players[monster.marked] : null;
  return pl && alive(state).includes(pl) ? pl : null;
}

// Who he comes for now: the Marked; or, with no one marked (midnight, or they died or escaped), the most hurt.
export function ensureMark(state, board, monster, ctx = null, events = null) {
  if (!marks(monster.kind) || markedOf(state, monster)) return markedOf(state, monster);
  const g = board.grid;
  const pick = [...alive(state)].sort((a, b) => {
    const [ma, ta] = hurt(a), [mb, tb] = hurt(b);
    return mb - ma || tb - ta || (monster.pos >= 0 ? cellRange(g, monster.pos, a.pos) - cellRange(g, monster.pos, b.pos) : 0) || a.seat - b.seat;
  })[0];
  if (!pick) { monster.marked = null; return null; }
  const again = monster.marked !== undefined && monster.marked !== null;
  monster.marked = pick.seat;
  ctx?.log?.(state, `${again ? 'The cart creaks on: the' : 'Wheels creak in the street. The'} ${MONSTER_BY_ID[monster.kind].name} has come for ${pick.name}.`);
  events?.push({ type: 'marked', seat: pick.seat, id: monster.id });
  return pick;
}

// A companion's walk from `from`: through any door (he opens them) and over every floor; not walls, windows or salt.
// { dist, path } like moveField.
export function companionField(board, from, salted = []) {
  const g = board.grid;
  const { x, y } = g.coords(from);
  const real = g.edgeOverride;
  const block = salted.filter((i) => i !== from);
  const was = block.map((i) => g.cells[i].walkable);
  g.edgeOverride = (k, t) => (anyDoor(t) ? 'door' : real ? real(k, t) : t);
  for (const i of block) g.cells[i].walkable = false;
  try { return g.moveField(x, y, { keys: false }); } finally {
    g.edgeOverride = real;
    block.forEach((i, n) => { g.cells[i].walkable = was[n]; });
  }
}

// Can a companion walking from the cart at `from` reach `pl` (beside them, or their space) within `reach` steps?
export function canFetch(board, monster, from, pl, salted = []) {
  if (!pl || from < 0) return false;
  const d = companionField(board, pl.pos, salted).dist[from];
  return d >= 0 && d <= ankouOf(monster.kind).reach + 1;
}

// Where a move of `n` heads from `pos` (`field`: its walking field). Of the spaces within the move from which a
// companion reaches the Marked, the one farthest from every other investigator (as the crow flies; ties: the shorter
// drive): Death keeps his distance from the living who'd stop him (2026-12-14: stopping right beside the Marked, the
// cart drove into the team's arms every time and lost both linchpins in a round; 100% wins at D). None within the
// move: the space with the shortest companion's walk to them (ties: the shorter drive), to close in.
// The path there (from `pos`), or null.
export function cartPath(state, board, monster, pos, field, n = Infinity, salted = []) {
  const pl = markedOf(state, monster);
  if (!pl) return null;
  const g = board.grid;
  const walk = companionField(board, pl.pos, salted).dist;
  const reach = ankouOf(monster.kind).reach;
  const others = alive(state).filter((o) => o !== pl);
  const spread = (i) => (others.length ? Math.min(...others.map((o) => cellRange(g, o.pos, i))) : 0);
  const drive = (i) => (i === pos ? 0 : field.dist[i]);
  let best = -1, bestS = -1;
  for (let i = 0; i < walk.length; i++) {
    const d = drive(i);
    if (i === pl.pos || d < 0 || d > n || walk[i] < 0 || walk[i] > reach + 1) continue;
    const sp = spread(i);
    if (sp > bestS || (sp === bestS && d < drive(best))) { best = i; bestS = sp; }
  }
  if (best < 0) {
    for (let i = 0; i < walk.length; i++) {
      const d = drive(i);
      if (i === pl.pos || walk[i] < 0 || d < 0) continue;
      if (best < 0 || walk[i] < walk[best] || (walk[i] === walk[best] && d < drive(best))) best = i;
    }
  }
  return best < 0 ? null : best === pos ? [pos] : field.path(best);
}

// Pulled off its wheel, or held by shying horses: no move this turn.
export const cartStuck = (monster) => !!monster.wheelOff || !!monster.shy;
export const pinsPulled = (monster) => (monster.pins ?? 0) + (monster.pinsLoose ?? 0);
export const cartBroken = (monster) => marks(monster?.kind) && pinsPulled(monster) >= ankouOf(monster.kind).pins;

// Beside the cart (or on its space), with a 6 to spend: the Ankou `pl` could unpin, or null.
export function cartBeside(state, board, pl) {
  return (state.monsters ?? []).find((m) => marks(m.kind) && m.pos >= 0 && !m.wheelOff && cellRange(board.grid, pl.pos, m.pos) <= RANGE.close) ?? null;
}

// `pl` pulls a linchpin: they become the Marked. Returns true when the wheel comes off (the caller then achieves the
// objective: equipmentPlay.js achieveObjective).
export function pullPin(state, board, monster, pl, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  const need = ankouOf(monster.kind).pins;
  monster.pins = (monster.pins ?? 0) + 1;
  const was = markedOf(state, monster);
  monster.marked = pl.seat;
  const n = pinsPulled(monster);
  const off = n >= need;
  if (off) monster.wheelOff = true;
  ctx.log(state, `${pl.name} pulls a linchpin from the ${card.name}'s cart (${Math.min(n, need)} of ${need})` +
    `${off ? ': the wheel comes off, and the cart lurches to a stop' : ''}. ${was === pl ? `He is still coming for ${pl.name}.` : `Death's servant turns his head: now he has come for ${pl.name}.`}`);
  events.push({ type: 'objStep', seat: pl.seat, cell: monster.pos, text: off ? 'The wheel comes off' : `Linchpin ${n} of ${need}` });
  if (was !== pl) events.push({ type: 'marked', seat: pl.seat, id: monster.id });
  return off;
}

// The weakness track's "A linchpin works loose" (Magic): one pin, without moving the Mark.
export function loosenPin(monster) {
  monster.pinsLoose = (monster.pinsLoose ?? 0) + 1;
  if (cartBroken(monster)) monster.wheelOff = true;
}

// A blow on the cart (equipmentPlay.js damageMonster): through his toughness, or Magic, the horses shy. A line for the
// log, or ''.
export function shyHorses(monster, through, kind) {
  if (!marks(monster.kind) || monster.wheelOff || (through <= 0 && kind !== 'crystal')) return '';
  if (monster.steady) return '; the horses are steady now and won\'t shy again this turn';
  monster.shy = true;
  return '; the horses shy: the cart won\'t move on its next turn';
}

// The cart rises on the road nearest its Lair (a street space; none to be had, any outdoor one): the cart sets out
// along the road (2026-12-14: a Lair in a walled yard left it stranded there all night). Returns the cell, or the Lair.
export function cartRises(board, cell) {
  const g = board.grid;
  if (g.cells[cell]?.sub === 'street' || (g.cells[cell]?.area !== 'indoor' && !g.cells.some((c) => c.sub === 'street'))) return cell;
  const { x, y } = g.coords(cell);
  const f = g.moveField(x, y, { keys: false });
  let best = -1;
  for (let i = 0; i < g.cells.length; i++) {
    const c = g.cells[i];
    if (c.area === 'indoor' || !c.walkable || f.dist[i] < 0) continue;
    const road = (j) => (g.cells[j].sub === 'street' ? 0 : 1);
    if (best < 0 || road(i) < road(best) || (road(i) === road(best) && f.dist[i] < f.dist[best])) best = i;
  }
  return best < 0 ? cell : best;
}

// What the monster row shows: "Marked: Ada · Linchpins 1 of 2".
export function ankouStatus(state, monster) {
  if (!marks(monster?.kind)) return '';
  const pl = markedOf(state, monster);
  const need = ankouOf(monster.kind).pins;
  return [pl && `Come for ${pl.name}`, `Linchpins ${Math.min(pinsPulled(monster), need)} of ${need}`, monster.shy && 'horses shying', monster.steady && 'horses steady'].filter(Boolean).join(' · ');
}

export { label as ankouLabel };
