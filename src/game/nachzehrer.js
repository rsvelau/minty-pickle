// The Nachzehrer (designer, 2026-12-16): ★★★, Spiritual, a plain Kill, an Incursion raider.
//
// The legend (northern Germany, Silesia, Kashubia): a corpse that won't stay dead. In its grave it chews its own
// shroud, and as it chews its living family waste away. It grows ruddy and fat as it feeds; risen, it climbs the church
// tower and tolls the bell, and those who hear it die. A coin (or a stone) in its mouth, or fire, puts it to rest.
//
// The rules, from the legend:
//   - Kin. When it rises, one investigator is drawn by lot: its Kin, marked for everyone to see. If the Kin dies, a new
//     one is drawn by lot, and the Shroud stays where it was.
//   - Grave Hunger (1-2): Pursue (6) and Attack (2 dice).
//   - Chewing the Shroud (3-5). If it can see the Kin within `sight` spaces, it stays where it is and chews: Shroud +1
//     (up to `cap`). Walls, doors and investigators standing in the line block its view: a teammate in the way guards
//     the Kin at the cost of where they stand, not of their health. It deals no injuries.
//       It feeds: each point of Shroud is +1 toughness. The Kin wastes: at `waste` Shroud or more, the Kin has −1 die
//       until dawn (nothing to carry home).
//       When it can't chew (the Kin out of sight, a body in the way, the coin in its mouth, the Shroud full), it goes
//       for the Kin instead: Pursue (6) the Kin and Attack (2 dice), Defense as usual.
//   - The Bell (6). Declared a turn ahead like every action: "the bell swings" over the Kin's row (the board row the
//     Kin stands in when it rolls). On its turn it tolls: everyone still in that row takes the die, Defense as usual.
//   - The coin in its mouth. Beside it, spend an Obol and a free die of the giver's Faith need (D 6+, C 5+, B 4+): its Shroud to 0, and it chews no more
//     this night. Once a night (there is nothing left to stop).
//
// The designer's answers (2026-12-16, "use your defaults"):
//   1. Shroud cap 4 (up to +4 toughness). The lever if too steep: +1 toughness per 2 Shroud (`per: 2`).
//   2. The Kin: −1 die until dawn from Shroud 2.
//   3. The coin: an Obol and a 5+. Changed (designer, 2026-12-16, option 2): an Obol and a die of the giver's Faith
//      need, so the counterplay grows with grade.
//   4. The Kin dies: a new Kin by lot; the Shroud stays.
//   5. Raider (summoned, an Incursion): no Kin and no Shroud; its chew rolls hunt the nearest, the bell swings over the
//      nearest investigator's row.
//
// Tuning (2026-12-16, docs/PLAYTEST.md): toughness 3 rated ★★ (C 90%); toughness 5 rates ★★★ (D 25, C 65, B 80). Chew
// on 3-5 rather than the pitch's 4-5 (more of its rolls go to the Shroud than to blows). Rising fed (`start: 2`) also
// rated ★★★ but made the coin a first-turn play and the rest moot: not used.
//
// Design notes (docs/MONSTER_DESIGN.md §1.3a, §1.3b, 2026-12-16): no damage gets past Defense, the bell can be stepped
// out of, the Kin's Wasting lifts at dawn; it never heals, never resets the team's progress, never runs. Its Shroud is a
// capped gain the team can answer (guard the line, the coin): urgency to act sooner, not a clock run down.
//
// The numbers sit on the card (`nach`), so CARD='{"nachzehrer":{"nach":{"cap":2}}}' tries others in a playtest.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { edgeKey } from '../core/state.js';
import { cellRange, RANGE } from './cards/injuries.js';
import { faithNeed } from './kuchisake.js';

export const NACH_DEFAULTS = { cap: 4, per: 1, waste: 2, sight: 6, need: 'faith', start: 0 };
export const nachOf = (kind) => (MONSTER_BY_ID[kind]?.nach ? { ...NACH_DEFAULTS, ...MONSTER_BY_ID[kind].nach } : null);
export const isNach = (monster) => !!nachOf(monster?.kind);
const living = (p) => p && !p.dead && !p.dying && !p.escaped && p.pos >= 0;
const bump = (state, key, n = 1) => { state[key] = (state[key] ?? 0) + n; };

// The hunted Nachzehrer, the one with a Kin (state.nach.id), or null.
export function nachIn(state) {
  if (!state.nach) return null;
  return (state.monsters ?? []).find((m) => m.id === state.nach.id && m.pos >= 0) ?? null;
}
const nameOf = (monster) => MONSTER_BY_ID[monster.kind].name;

// --- Kin ---------------------------------------------------------------------------------

// When it rises (the hunted one only: a summoned raider has no Kin). `randInt(n)`: 0..n-1.
export function markKin(state, monster, randInt, log) {
  if (!isNach(monster) || monster.minion) return;
  state.nach = { id: monster.id, kin: null, coined: false };
  monster.shroud = nachOf(monster.kind).start;   // `start`: it rises already fed (it has chewed in its grave)
  drawKin(state, randInt, log);
}
function drawKin(state, randInt, log) {
  const pool = state.players.filter(living);
  if (!pool.length) { state.nach.kin = null; return null; }
  const pl = pool[randInt(pool.length)];
  state.nach.kin = pl.seat;
  bump(state, 'nachKinDrawn');
  log?.(state, `The lot falls on ${pl.name}: the Nachzehrer's Kin. While it can see them, it chews its shroud, and they waste.`);
  return pl;
}
// The Kin now (a dead Kin's place drawn again by lot, the Shroud kept). `randInt` may be left out to only read.
export function kinOf(state, randInt = null, log = null) {
  if (!state.nach || !nachIn(state)) return null;
  const pl = state.nach.kin === null ? null : state.players[state.nach.kin];
  if (living(pl)) return pl;
  return randInt ? drawKin(state, randInt, log) : null;
}

// --- the line between it and the Kin -----------------------------------------------------

// The board's edge between two neighbouring cells (as sight.js reads them).
function edgeType(g, a, b) {
  const p = g.coords(a), q = g.coords(b);
  const dx = q.x - p.x, dy = q.y - p.y;
  const k = dx ? edgeKey('v', dx > 0 ? p.x + 1 : p.x, p.y) : edgeKey('h', p.x, dy > 0 ? p.y + 1 : p.y);
  const drawn = g.edgeAt(k);
  return g.edgeOverride ? g.edgeOverride(k, drawn) : drawn;
}
// Its sight goes through open ground and windows; any wall or door stops it (as monsterTurn.js lineOfSight).
const clearEdge = (g, a, b) => { const t = edgeType(g, a, b); return !t || t === 'window'; };
const openCell = (g, c, target) => c === target || !!g.cells[c]?.walkable || g.cells[c]?.area === 'water';

// The spaces its gaze crosses from `a` to `b` (not a, not b), or null if a wall, door or blocked space stops it.
export function gazeCells(board, a, b) {
  const g = board.grid;
  if (a === b) return [];
  const A = g.coords(a), B = g.coords(b);
  const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y)) * 4;
  const out = [];
  let cur = a;
  for (let k = 1; k <= n; k++) {
    const x = Math.floor(A.x + 0.5 + ((B.x - A.x) * k) / n), y = Math.floor(A.y + 0.5 + ((B.y - A.y) * k) / n);
    const c = g.index(x, y);
    if (c === cur) continue;
    const p = g.coords(cur);
    const dx = x - p.x, dy = y - p.y;
    if (dx && dy) {
      // A diagonal step: clear if either way round the corner is clear.
      const m1 = g.index(p.x + dx, p.y), m2 = g.index(p.x, p.y + dy);
      const ok = (openCell(g, m1, b) && clearEdge(g, cur, m1) && clearEdge(g, m1, c)) || (openCell(g, m2, b) && clearEdge(g, cur, m2) && clearEdge(g, m2, c));
      if (!ok) return null;
    } else if (!clearEdge(g, cur, c)) return null;
    if (!openCell(g, c, b)) return null;
    if (c !== b) out.push(c);
    cur = c;
  }
  return out;
}

// Can it chew from `pos`? { ok, why, guard }: why 'none' (no Kin), 'coin', 'full', 'far', 'walls', 'guard'.
export function chewCheck(state, board, pos) {
  const m = nachIn(state);
  if (!m) return { ok: false, why: 'none' };
  const n = nachOf(m.kind);
  if (state.nach.coined) return { ok: false, why: 'coin' };
  if ((m.shroud ?? 0) >= n.cap) return { ok: false, why: 'full' };
  const kin = kinOf(state);
  if (!kin) return { ok: false, why: 'none' };
  if (cellRange(board.grid, pos, kin.pos) > n.sight) return { ok: false, why: 'far', kin };
  const cells = gazeCells(board, pos, kin.pos);
  if (!cells) return { ok: false, why: 'walls', kin };
  const guard = state.players.find((p) => living(p) && p !== kin && cells.includes(p.pos));
  if (guard) return { ok: false, why: 'guard', kin, guard };
  return { ok: true, kin };
}
export const canChew = (state, board, pos) => chewCheck(state, board, pos).ok;

// Chewing the Shroud: Shroud +1. Returns the log line.
export function chew(state, monster, kin) {
  const n = nachOf(monster.kind);
  monster.shroud = Math.min(n.cap, (monster.shroud ?? 0) + 1);
  bump(state, 'nachChews');
  const fed = shroudTough(monster);
  const waste = monster.shroud >= n.waste ? ` ${kin.name} wastes: −1 die until dawn.` : '';
  return `The ${nameOf(monster)} chews its shroud, its eyes on ${kin.name}: Shroud ${monster.shroud} of ${n.cap} (+${fed} toughness).${waste}`;
}
// Why it couldn't chew, for the log (then it goes for the Kin).
export function noChewLine(state, monster, check) {
  const nm = `The ${nameOf(monster)}`;
  if (check.why === 'guard') { bump(state, 'nachGuarded'); return `${nm} can't see ${check.kin.name} past ${check.guard.name}: it comes for its Kin instead.`; }
  if (check.why === 'walls' || check.why === 'far') { bump(state, 'nachHidden'); return `${nm} has lost sight of ${check.kin.name}: it comes for its Kin.`; }
  if (check.why === 'coin') return `${nm} works at the coin in its mouth, and comes for its Kin.`;
  if (check.why === 'full') return `${nm} has eaten its shroud to the last thread: it comes for its Kin.`;
  return null;
}

// Toughness from its feeding (equipmentPlay.js toughnessOf).
export const shroudTough = (monster) => (isNach(monster) ? Math.floor((monster.shroud ?? 0) / nachOf(monster.kind).per) : 0);

// The Kin's Wasting: −1 die until dawn (combat.js turnLimits). 0 or 1.
export function wasting(state, pl) {
  const m = nachIn(state);
  if (!m || state.nach.kin !== pl.seat) return 0;
  return (m.shroud ?? 0) >= nachOf(m.kind).waste ? 1 : 0;
}

// Where Pursue goes on a chew roll it couldn't chew: the Kin's space (-1: no Kin, the usual nearest).
export function kinCell(state) {
  const kin = kinOf(state);
  return kin ? kin.pos : -1;
}

// --- the Bell ----------------------------------------------------------------------------

// The row the bell swings over (fixed when it rolls): the Kin's, else the nearest investigator's, else its own.
export function bellRow(state, board, monster) {
  const g = board.grid;
  const kin = state.nach?.id === monster.id ? kinOf(state) : null;
  if (kin) return g.coords(kin.pos).y;
  const near = state.players.filter(living).sort((a, b) => cellRange(g, monster.pos, a.pos) - cellRange(g, monster.pos, b.pos) || a.seat - b.seat)[0];
  return g.coords(near ? near.pos : monster.pos).y;
}
export const bellTargets = (board, row, players) => players.filter((p) => board.grid.coords(p.pos).y === row);

// --- the coin in its mouth ----------------------------------------------------------------

const obolsOf = (pl) => pl.inventory?.obolcraft ?? [];
// Can `pl` give it the coin now (beside it, an Obol in hand, not done yet)? An error, or null.
export function coinError(state, board, pl) {
  const m = nachIn(state);
  if (!m) return 'no Nachzehrer to put to rest';
  if (state.nach.coined) return 'it already has the coin in its mouth';
  if (cellRange(board.grid, pl.pos, m.pos) > RANGE.close) return 'stand beside it';
  if (!obolsOf(pl).length) return 'it takes an Obol';
  return null;
}
// `need`: 'faith' (designer, 2026-12-16: the giver's Faith test, kuchisake.js FAITH_NEED: D 6+, C 5+, B 4+, A 3+, S 2+),
// or a flat number (the pitch's 5+).
export function coinNeed(state, pl) {
  const need = nachOf(nachIn(state)?.kind ?? 'nachzehrer')?.need ?? NACH_DEFAULTS.need;
  return need === "faith" ? faithNeed(state, pl) : need;
}
// Spend an Obol (of the colour held most): its Shroud to 0, and it chews no more tonight. Returns the log line.
export function feedCoin(state, pl) {
  const m = nachIn(state);
  const bag = obolsOf(pl);
  const counts = {};
  for (const o of bag) counts[o.type] = (counts[o.type] ?? 0) + 1;
  const most = Object.entries(counts).sort((x, y) => y[1] - x[1])[0][0];
  bag.splice(bag.findIndex((o) => o.type === most), 1);
  const was = m.shroud ?? 0;
  m.shroud = 0;
  state.nach.coined = true;
  bump(state, 'nachCoins');
  return `${pl.name} forces an Obol between the ${nameOf(m)}'s teeth. It chews no more tonight${was ? `: the Shroud falls from ${was} to 0, and its toughness with it` : ''}.`;
}

// --- the status line ---------------------------------------------------------------------

export function nachStatus(state) {
  const m = nachIn(state);
  if (!m) return '';
  const n = nachOf(m.kind);
  const kin = kinOf(state);
  const who = kin ? `Kin: ${kin.name}${wasting(state, kin) ? ' (Wasting, −1 die)' : ''}` : 'no Kin';
  return state.nach.coined ? `🪙 coin in its mouth · ${who}` : `🕯 Shroud ${m.shroud ?? 0}/${n.cap} · ${who}`;
}
