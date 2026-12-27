// Kage-onna (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★, Mental, one of the Shade's kindred: Japan's shadow woman,
// seen on a paper screen by moonlight, in a house where no one is standing. A plain Kill, no site needed.
//
// The rules (18 health, 1 die):
//   In the Wall      she is a shadow on the wall of a building: nothing can be aimed at her there.
//   Forced out       one of the team's own lights on any space inside her building brings her out, onto the free space
//                    beside the building nearest her wall. So do two investigators inside it as a round ends. (The house's
//                    own lamps don't: she lives by them.) Out, her toughness is 1, until her next turn.
//   Her turn         she goes back into the wall first, then acts. If the light is still burning in her building once she
//                    has acted, she is out again. Held (a trap, a pin, the salt lamp's light on her) she can't go back: she
//                    acts from where she stands, toughness 4 until she is free, or lit out again.
//   Paper Screen     everyone inside her building, or beside it (diagonals too).
//   Through the Wall to the building nearest an investigator, one without a light of the team's in it if there is any;
//                    then she strikes one person inside.
//   Beckon           the nearest investigator walks up to 3 spaces toward her building.
//
// The designer's answers (2026-12-27): build it as written; two investigators inside her building at the end of a round
// also force her out, so a team with no light card can still win. No balance runs until the whole family is built.
//
// monster.wall: she is in it. monster.house: the building's id (sluagh.js buildingOf). monster.home: her space in it (she
// stands there while in the wall). monster.out: 'lit' (toughness 1) | 'held' (4), while she is out.
// The numbers sit on the card (`kage`). No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { buildingOf } from './sluagh.js';
import { lightOn, anchored } from './lights.js';
import { pillarLights } from './tocSkills.js';
import { lampLights } from './brews.js';
import { cellLabel } from '../core/state.js';

export const KAGE_DEFAULTS = { out: -3, inside: 2 };   // on the card's toughness once forced out: 4 → 1; how many inside bring her out
export const kageOf = (kind) => (MONSTER_BY_ID[kind]?.kage ? { ...KAGE_DEFAULTS, ...MONSTER_BY_ID[kind].kage } : null);
export const isKage = (monster) => !!kageOf(monster?.kind);
export const inWall = (monster) => isKage(monster) && !!monster.wall;
export const kageTough = (monster) => (isKage(monster) && monster.out === 'lit' ? kageOf(monster.kind).out : 0);

const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };
const standing = (state) => state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0);

// The buildings: { id: its walkable spaces }.
const HOUSES = new WeakMap();
export function houses(board) {
  let all = HOUSES.get(board);
  if (all) return all;
  all = new Map();
  board.grid.cells.forEach((c, i) => { if (c.area === 'indoor' && c.walkable) { const b = buildingOf(board, i); all.set(b, [...(all.get(b) ?? []), i]); } });
  HOUSES.set(board, all);
  return all;
}
export const roomsOf = (board, house) => houses(board).get(house) ?? [];
export const insideHouse = (board, house, cell) => house >= 0 && buildingOf(board, cell) === house;
// Who Paper Screen falls on: inside her building, or beside it.
export const atScreen = (board, monster, pool) => {
  const cells = roomsOf(board, monster.house);
  return pool.filter((pl) => cells.some((c) => cellRange(board.grid, c, pl.pos) <= 1));
};
// One of the team's own lights on a space inside this building.
export const teamLit = (state, board, house) => roomsOf(board, house).some((c) => lightOn(state, board, c) || pillarLights(state, c) || lampLights(state, board, c));

const takenBy = (state, monster) => new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.filter((m) => m !== monster && m.id !== monster?.id).map((m) => m.pos)]);
// Her space in a building: against an outside wall if there is one free, nearest to `near`.
function wallCell(state, board, monster, house, near) {
  const g = board.grid, taken = takenBy(state, monster), cells = roomsOf(board, house);
  const edge = (c) => { const { x, y } = g.coords(c); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !g.inBounds(x + dx, y + dy) || g.cells[g.index(x + dx, y + dy)].area !== 'indoor'); };
  const rank = (c) => (taken.has(c) ? 2 : 0) + (edge(c) ? 0 : 1);
  return [...cells].sort((a, b) => rank(a) - rank(b) || cellRange(g, near, a) - cellRange(g, near, b) || a - b)[0] ?? -1;
}
// The space beside her building she is forced out onto (the nearest open ground if every one is taken). -1: none.
export function outCell(state, board, monster) {
  const g = board.grid, taken = takenBy(state, monster), cells = roomsOf(board, monster.house);
  const from = monster.home ?? monster.pos;
  let best = -1, score = null;
  g.cells.forEach((c, i) => {
    if (!c.walkable || c.area === 'indoor' || taken.has(i)) return;
    const d = [cells.some((r) => cellRange(g, r, i) <= 1) ? 0 : 1, cellRange(g, from, i)];
    if (!score || d[0] < score[0] || (d[0] === score[0] && d[1] < score[1])) { best = i; score = d; }
  });
  return best;
}

// As she rises: into the wall of the building nearest her Lair.
export function riseInWall(state, board, monster) {
  if (!isKage(monster) || !houses(board).size) return;
  const g = board.grid, away = (cells) => Math.min(...cells.map((c) => cellRange(g, monster.pos, c)));
  const [house] = [...houses(board)].sort((a, b) => away(a[1]) - away(b[1]) || a[0] - b[0])[0];
  enter(monster, house, wallCell(state, board, monster, house, monster.pos));
}
function enter(monster, house, cell) {
  Object.assign(monster, { house, home: cell, pos: cell, wall: true });
  delete monster.out;
}

// The team has acted, or the round is over: does something bring her out?
export function kageCheck(state, board, log, events, { roundEnd = false } = {}) {
  for (const m of state.monsters ?? []) {
    if (!isKage(m) || m.house === undefined || m.out === 'lit') continue;
    const lit = teamLit(state, board, m.house);
    const many = roundEnd && m.wall && standing(state).filter((p) => insideHouse(board, m.house, p.pos)).length >= kageOf(m.kind).inside;
    if (!lit && !many) continue;
    const name = MONSTER_BY_ID[m.kind].name;
    if (!m.wall) { m.out = 'lit'; log(state, `The light finds the ${name} where she is held: toughness ${m.tough + kageOf(m.kind).out}.`); continue; }
    const to = outCell(state, board, m);
    if (to < 0) continue;
    const from = m.pos;
    m.pos = to; m.wall = false; m.out = 'lit';
    log(state, `${lit ? 'Light fills the room' : 'There are too many shadows in the room for hers'}: the ${name} is forced out of the wall, to ${label(board, to)}. Until her next turn her toughness is ${m.tough + kageOf(m.kind).out}.`);
    events.push({ type: 'monsterTeleport', id: m.id, from, to }, { type: 'objStep', cell: to, text: 'Out of the wall!' });
  }
}

// As her turn starts: back into the wall she came from, unless something holds her.
export function backToWall(state, board, monster, ctx, events) {
  if (!isKage(monster) || monster.wall || monster.house === undefined) return;
  const name = MONSTER_BY_ID[monster.kind].name;
  const salt = anchored(state, board, monster.pos) || anchored(state, board, monster.home);
  if (salt || monster.mods?.immobile || (monster.immobileRounds ?? 0) > 0) {
    monster.out = 'held';
    ctx.log(state, `The ${name} reaches for the wall, but ${salt ? 'the salt light holds her' : 'she is held'} where she is.`);
    return;
  }
  const from = monster.pos;
  enter(monster, monster.house, wallCell(state, board, monster, monster.house, monster.home));
  ctx.log(state, `The ${name} slips back into the wall at ${label(board, monster.pos)}.`);
  events.push({ type: 'monsterTeleport', id: monster.id, from, to: monster.pos });
}

// Through the Wall: { house, cell } she goes to, from the investigators she comes for (`drawn`: the skull lantern's holder
// first, light or no light).
export function nextWall(state, board, monster, pool, drawn = []) {
  const g = board.grid, prey = drawn.length ? drawn : pool;
  if (!prey.length || !houses(board).size) return null;
  const from = monster.home ?? monster.pos;
  const list = [...houses(board)].map(([house, cells]) => {
    let d = Infinity, near = prey[0];
    for (const pl of prey) for (const c of cells) { const r = insideHouse(board, house, pl.pos) ? 0 : 1 + cellRange(g, c, pl.pos); if (r < d) { d = r; near = pl; } }
    return { house, d, near, lit: !drawn.length && teamLit(state, board, house) ? 1 : 0, away: Math.min(...cells.map((c) => cellRange(g, from, c))) };
  }).sort((a, b) => a.lit - b.lit || a.d - b.d || a.away - b.away || a.house - b.house);
  const to = list[0];
  return { house: to.house, cell: wallCell(state, board, monster, to.house, to.near.pos) };
}
// ... she has stepped out of the plaster there.
export function arrive(board, monster) {
  const house = buildingOf(board, monster.pos);
  if (house >= 0) enter(monster, house, monster.pos);
}
// Whom she strikes there: the one inside nearest her space.
export const atWall = (board, house, cell, pool) => pool.filter((pl) => insideHouse(board, house, pl.pos))
  .sort((a, b) => cellRange(board.grid, cell, a.pos) - cellRange(board.grid, cell, b.pos) || a.seat - b.seat)[0] ?? null;

// What the monster row shows.
export function kageStatus(state, monster) {
  if (!isKage(monster) || monster.house === undefined) return '';
  return monster.wall ? 'In the wall: can’t be hurt' : monster.out === 'lit' ? 'Forced out, until her next turn' : 'Held outside';
}
