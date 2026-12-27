// The Hidebehind (designer, 2026-12-27; docs/SHADE_FAMILY.md): a ★★ Physical beast, the Shade family's standalone
// kindred. The lumberjacks' beast that is always behind you: however fast you turn, it is behind something. Men who
// went out alone didn't come back, and it could not bear the smell of drink. You can't get it into the open alone.
// A plain Kill; the one bottle of Whiskey needs the Bar.
//
// The rules (toughness 4 on the card; 6 hidden, 1 exposed):
//   Always Behind Something   exposed only while it stands on a lit space (any light, a streetlight too) with
//                    investigators on two opposite sides of it, both within Mid range (2). Otherwise hidden.
//                    Opposite: the two directions are at least 135° apart.
//   Its Mark         as it rises it marks whoever is farthest from the others, and hunts only them. As each round ends
//                    it changes its mark only when they are down, or someone else is more alone. (More alone: farther
//                    from their nearest teammate.)
//   At Your Back     up to 8 spaces to the space beside its mark that is farthest from their teammates; the blow.
//   Drag Off         a blow that gets through carries them 3 spaces away from the team, and it goes with them (mare.js
//                    dragOff, the Night Foal's; `drag` on the card).
//   Not There        up to 6 spaces to a dark or indoor space, out of everyone's sight if it can.
//   Whiskey          one bottle, at the Bar. Drunk (no die needed): it can't choose you as its mark this round or the
//                    next, and lets go of you if you are; your next roll is 1 die fewer.
//
// The designer's answers (2026-12-27): 1. build it as written; 3. no balance runs until the whole family is built.
//
// Its cover is kept on the monster (monster.cover: 'hidden' | 'open'), as the Shade's light is, because toughnessOf
// (equipmentPlay.js) has no board to hand; shade.js shadeLight keeps it current.
// The numbers sit on the card (`cover`). No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange, RANGE } from './cards/injuries.js';
import { litAt } from './light.js';
import { canSee } from './sight.js';

export const COVER_DEFAULTS = { hidden: 2, open: -3 };   // on the card's toughness: 4 → 6 hidden, 1 exposed
export const WHISKEY_ROUNDS = 2;
export const coverOf = (kind) => (MONSTER_BY_ID[kind]?.cover ? { ...COVER_DEFAULTS, ...MONSTER_BY_ID[kind].cover } : null);
export const hidesBehind = (monster) => !!coverOf(monster?.kind);
const standing = (state) => state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0);
const name = (monster) => MONSTER_BY_ID[monster.kind].name;

// --- Always Behind Something --------------------------------------------------------------------------------------
const OPPOSITE = -0.7;   // the cosine of 135°, and a hair
export function opposite(grid, at, a, b) {
  const o = grid.coords(at), p = grid.coords(a), q = grid.coords(b);
  const [ax, ay, bx, by] = [p.x - o.x, p.y - o.y, q.x - o.x, q.y - o.y];
  const len = Math.hypot(ax, ay) * Math.hypot(bx, by);
  return len > 0 && (ax * bx + ay * by) / len <= OPPOSITE;
}
export function flanked(state, board, cell) {
  const near = standing(state).filter((p) => p.pos !== cell && cellRange(board.grid, p.pos, cell) <= RANGE.mid);
  return near.some((a, i) => near.slice(i + 1).some((b) => opposite(board.grid, cell, a.pos, b.pos)));
}
export function readCover(state, board, monster) {
  if (!hidesBehind(monster) || !board || monster.pos < 0) return null;
  monster.cover = litAt(state, board, monster.pos) && flanked(state, board, monster.pos) ? 'open' : 'hidden';
  return monster.cover;
}
export const coverTough = (monster) => (monster?.cover ? coverOf(monster.kind)?.[monster.cover] ?? 0 : 0);
export const coverNote = (monster) => (!hidesBehind(monster) || !monster.cover ? null
  : monster.cover === 'open' ? 'it is caught in the open, in the light, with someone on both sides' : 'it is behind something');

// --- Its Mark (monster.markSeat) ----------------------------------------------------------------------------------
export const drunk = (state, pl) => pl.whiskeyUntil !== undefined && state.round <= pl.whiskeyUntil;
// How alone: the distance to the nearest teammate (no teammate left: as alone as can be).
export function alone(state, board, pl) {
  const mates = standing(state).filter((o) => o !== pl);
  return mates.length ? Math.min(...mates.map((o) => cellRange(board.grid, o.pos, pl.pos))) : Infinity;
}
// Choose or keep the mark. Returns a line for the log when it changes, or null.
export function chooseMark(state, board, monster) {
  if (!hidesBehind(monster)) return null;
  const pool = standing(state).filter((p) => !drunk(state, p));
  const was = pool.find((p) => p.seat === monster.markSeat) ?? null;
  const lonely = [...pool].sort((a, b) => alone(state, board, b) - alone(state, board, a) || a.seat - b.seat)[0] ?? null;
  const now = was && !(alone(state, board, lonely) > alone(state, board, was)) ? was : lonely;
  if (!now) { const had = monster.markSeat !== undefined; delete monster.markSeat; return had ? `The ${name(monster)} has lost the scent: it has no mark.` : null; }
  if (now.seat === monster.markSeat) return null;
  monster.markSeat = now.seat;
  return `The ${name(monster)} has marked ${now.name}, the most alone: it hunts only them.`;
}
export const markPrey = (monster, all) => all.filter((p) => p.seat === monster.markSeat);

// --- Its moves: the cells it walks, in order. `field`: its walking field from `from`; `can(a, b)`: may it step there. ---
function open(state, field, can, n, from, monster) {
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.filter((m) => m.pos !== monster.pos).map((m) => m.pos)]);
  const paths = new Map([[from, []]]);
  field.dist.forEach((d, c) => {
    if (d < 1 || d > n || taken.has(c)) return;
    const path = field.path(c) ?? [];
    for (let k = 1; k < path.length; k++) if (!can(path[k - 1], path[k])) return;
    paths.set(c, path.slice(1));
  });
  return paths;
}
// At Your Back: beside `pl`, on the side farthest from their teammates; no such space in reach: as near as it gets.
export function atTheirBack(state, board, monster, from, pl, n, field, can) {
  const g = board.grid;
  const mates = standing(state).filter((o) => o !== pl);
  const e2 = (a, b) => { const p = g.coords(a), q = g.coords(b); return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; };
  const far = (c) => (mates.length ? Math.min(...mates.map((o) => e2(o.pos, c))) : 0);
  const spots = [...open(state, field, can, n, from, monster)].filter(([c]) => c !== pl.pos && cellRange(g, c, pl.pos) <= RANGE.close);
  if (spots.length) return spots.reduce((a, b) => (far(b[0]) > far(a[0]) || (far(b[0]) === far(a[0]) && b[1].length < a[1].length) ? b : a))[1];
  const out = [];
  let pos = from;
  for (const c of (field.path(pl.pos) ?? []).slice(1, 1 + n)) { if (c === pl.pos || !can(pos, c)) break; out.push(c); pos = c; }
  return out;
}
// Not There: a dark or indoor space nobody can see, the farthest from everyone; else any dark or indoor one; else away.
export function notThere(state, board, monster, from, n, field, can) {
  const g = board.grid;
  const all = standing(state);
  const score = ([c, path]) => [
    !litAt(state, board, c) || g.cells[c].area === 'indoor' ? 1 : 0,
    all.some((p) => p.pos === c || canSee(g, p.pos, c)) ? 0 : 1,
    all.length ? Math.min(...all.map((p) => cellRange(g, p.pos, c))) : 0,
    -path.length,
  ];
  const better = (a, b) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] > b[k]; return false; };
  return [...open(state, field, can, n, from, monster)].reduce((a, b) => (better(score(b), score(a)) ? b : a))[1];
}

// --- Whiskey ------------------------------------------------------------------------------------------------------
export function drinkError(state, pl) {
  if (!(pl.carry ?? []).some((c) => c.item === 'whiskey')) return 'you have no whiskey';
  return '';
}
export function drink(state, board, pl, log) {
  pl.carry.splice(pl.carry.findIndex((c) => c.item === 'whiskey'), 1);
  pl.whiskeyUntil = state.round + WHISKEY_ROUNDS - 1;
  pl.tipsy = true;   // combat.js turnLimits: 1 die fewer on the next roll
  log(state, `${pl.name} empties the bottle. The Hidebehind can't bear the smell: it won't mark them this round or the next. Their next roll is 1 die fewer.`);
  for (const m of state.monsters) { const line = chooseMark(state, board, m); if (line) log(state, line); }
}

// What the monster row shows.
export function hidebehindStatus(state, monster) {
  if (!hidesBehind(monster)) return '';
  const mark = state.players[monster.markSeat];
  return `${monster.cover === 'open' ? 'In the open' : 'Hidden'} · ${mark ? `marked ${mark.name}` : 'no mark'}`;
}
