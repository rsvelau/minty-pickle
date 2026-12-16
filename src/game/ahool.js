// The Ahool (designer, 2026-12-16): a ★★★★ Physical giant bat of West Javan folklore. A plain Kill, and a raider. The
// question it asks: who do you leave out in the open, and how close can the rest of you stand?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A bat with a wingspan as wide as a car, swooping out of the     -> the beats: it circles (aloft, nothing can
//      dark onto prey.                                                     touch it), then it dives and is Down.
//   2. Named for its call, a long "a-hool!" overhead.                   -> A-hool!: the circling cry.
//   3. It snatches fish from the rivers, and sometimes larger prey.     -> Talon Dive: Clutched, carried off, dropped.
//   4. It roosts in caves behind waterfalls.                            -> its Lair: Hidden Cavern.
//   Torches and spears (fire and iron) are its weaknesses.
//
// The designer's answers (2026-12-16):
//   1. The Quarry: the most isolated investigator outdoors (farthest from their nearest teammate).
//   2. Carried off: dropped up to 4 spaces away, where they end up as far from their nearest teammate as possible.
//   3. Weak to fire and iron.
//   4. Everyone indoors: it slams down on the roof of a building so hard that things topple and the roof caves in, a
//      Physical die to everyone in that building. On the roof, in the middle of it (not at the edge, like the
//      Banshee), Long-range weapons can hit it.
//
// The rules:
//   Beats          monster.beat: 'circle' then 'dive', over and over. It rises aloft (monster.aloft).
//   Aloft          nothing can hit it (equipmentPlay.js targetsFor).
//   Circling       it climbs (carrying anyone Clutched: see below), picks its Quarry (monster.quarry, a seat) and
//                  circles 2 spaces from them; A-hool!: a Mental die to everyone beside the Quarry.
//   The Quarry     the investigator outdoors farthest from their nearest teammate (ties: the most injured, then the
//                  lower seat). Indoors, you are never the Quarry.
//   Diving         it dives on the Quarry, wherever they are now (if they went indoors: the new Quarry), lands
//                  beside them (the free space nearest it) and is Down (toughness 3) until its next turn.
//                  Talon Dive (1-4): attacks for 2 dice, from above (`plunge`: the lowest Defense die doesn't count);
//                  through Defense, the Quarry is Clutched (monster.clutch).
//                  Low Pass (5-6): a die to everyone on or beside its flight line to the Quarry, the Quarry too.
//   Clutched       at the start of its next turn it climbs with them and drops them up to `carry` (4) spaces away,
//                  outdoors, as far from their nearest teammate as it can: a fall, one injury (Defense no help).
//                  While it's Down, a blow through its toughness, or a weakness hit, from a teammate beside the
//                  Clutched investigator makes it let go (designer, 2026-12-16: not from range, not the victim).
//   Grounded       a fire hit while it's Down (`ground`: 'fire'; true: any weakness): it can't climb on its next turn. It Thrashes (attacks someone
//                  beside it for 2 dice, crawling 2 spaces to reach them) and stays Down.
//   Roof Slam      circling with no one outdoors: it slams onto the middle of the roof of the building with the
//                  most investigators (ties: the nearest): `slam` (2) Physical dice to everyone inside. On the roof
//                  (monster.roofed) only Long-range weapons reach it, until its next turn.
//
// Tuning (2026-12-16, first balance runs): as pitched (30 health, toughness 3, any weakness grounds, a die from the
// Roof Slam) it died within 2-3 dives (B 80%, A 93%: ★★★); grounding came 2-4 times a game (fire and iron are common
// gear), a free round Down each. Now: 40 health, toughness 4, only fire grounds, the Slam 2 dice, the dive plunges.
// The numbers sit on the card (`dive`), so CARD='{"ahool":{"dive":{"carry":6}}}' tries others.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { cellLabel } from '../core/state.js';
import { applyDamage } from './combat.js';
import { buildingOf } from './sluagh.js';
import { parseAbility } from './monsterTurn.js';

// slam: the Roof Slam's dice; plunge: the Talon Dive ignores the lowest Defense die (a strike from above); ground: a
// weakness hit while Down grounds it.
export const DIVE_DEFAULTS = { cry: 1, carry: 4, slam: 1, fall: 1, hover: 2, crawl: 2, talon: 2, plunge: false, ground: true, clutch: true, free: 'any' };
export const diveOf = (kind) => (MONSTER_BY_ID[kind]?.dive ? { ...DIVE_DEFAULTS, ...MONSTER_BY_ID[kind].dive } : null);
export const isAhool = (monster) => !!diveOf(monster?.kind);
export const ahoolIn = (state) => (state.monsters ?? []).find(isAhool) ?? null;
const name = (monster) => MONSTER_BY_ID[monster.kind].name;
const label = (board, c) => cellLabel(board.grid.coords(c).x, board.grid.coords(c).y);
const alive = (state) => state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0);
const targetable = (state) => alive(state).filter((pl) => pl.hiddenRound !== state.round && !pl.hiding && !pl.enveloped);
const indoors = (board, c) => board.grid.cells[c]?.area === 'indoor';
const hurt = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);

// Rising at midnight: aloft, circling first.
export function riseAhool(monster) {
  if (!isAhool(monster)) return;
  monster.aloft = true;
  monster.beat = 'circle';
  monster.quarry = null;
  monster.clutch = null;
}

// How alone `pl` would be at `cell`: the distance to their nearest teammate (as the crow flies).
function loneness(state, board, pl, cell) {
  const mates = alive(state).filter((p) => p !== pl);
  return mates.length ? Math.min(...mates.map((p) => cellRange(board.grid, p.pos, cell))) : 99;
}
// The Quarry: the most isolated investigator outdoors. `view` lets the bots ask "what if".
export function quarryOf(state, board) {
  const out = targetable(state).filter((pl) => !indoors(board, pl.pos));
  if (!out.length) return null;
  return out.sort((a, b) => loneness(state, board, b, b.pos) - loneness(state, board, a, a.pos) || hurt(b) - hurt(a) || a.seat - b.seat)[0];
}
const quarryNow = (state, board, monster) => {
  const q = state.players[monster.quarry];
  return q && targetable(state).includes(q) && !indoors(board, q.pos) ? q : quarryOf(state, board);
};

const taken = (state, monster) => new Set([...alive(state).map((p) => p.pos), ...state.monsters.filter((m) => m !== monster && m.pos >= 0).map((m) => m.pos)]);
// Free walkable spaces at exactly `r` from `cell` (as the crow flies), nearest `from` first.
function ring(state, board, monster, cell, r, from) {
  const g = board.grid;
  const busy = taken(state, monster);
  const out = [];
  const { x, y } = g.coords(cell);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (g.cells[c].walkable !== false && !busy.has(c)) out.push(c);
  }
  return out.sort((a, b) => cellRange(g, a, from) - cellRange(g, b, from) || a - b);
}
// Where it lands beside the Quarry: the free space beside them nearest it (farther out if they're boxed in).
export function landingFor(state, board, monster, q) {
  for (let r = 1; r <= 3; r++) { const c = ring(state, board, monster, q.pos, r, monster.pos)[0]; if (c !== undefined) return c; }
  return monster.pos;
}
// The cells of a straight flight line from a to b (Bresenham), both ends included.
function line(g, a, b) {
  let { x: x0, y: y0 } = g.coords(a);
  const { x: x1, y: y1 } = g.coords(b);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  const out = [];
  for (;;) {
    out.push(g.index(x0, y0));
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return out;
}
export function passVictims(state, board, from, to, q) {
  const path = line(board.grid, from, to);
  return targetable(state).filter((pl) => pl === q || path.some((c) => cellRange(board.grid, c, pl.pos) <= RANGE.close));
}
// Roof Slam: the building with the most investigators (ties: the nearest to it), the middle of its roof, and who is in it.
export function slamTarget(state, board, monster) {
  const g = board.grid;
  const by = new Map();
  for (const pl of targetable(state)) { const b = buildingOf(board, pl.pos); if (b >= 0) by.set(b, [...(by.get(b) ?? []), pl]); }
  if (!by.size) return null;
  const [b, inside] = [...by.entries()].sort((x, y) => y[1].length - x[1].length || cellRange(g, monster.pos, x[0]) - cellRange(g, monster.pos, y[0]) || x[0] - y[0])[0];
  const cells = g.cells.map((_, i) => i).filter((i) => buildingOf(board, i) === b);
  const cx = cells.reduce((s, i) => s + g.coords(i).x, 0) / cells.length, cy = cells.reduce((s, i) => s + g.coords(i).y, 0) / cells.length;
  const mid = cells.sort((p, q) => Math.hypot(g.coords(p).x - cx, g.coords(p).y - cy) - Math.hypot(g.coords(q).x - cx, g.coords(q).y - cy) || p - q)[0];
  return { building: b, cell: mid, inside };
}

// --- Its declared action (monsterTurn.js declareIntent), by beat ----------------------------------------------------
const intentFor = (card, nameOf, roll = 0) => {
  const idx = card.abilities.findIndex((a) => a.name === nameOf);
  const a = card.abilities[idx];
  const { ops, unknown } = parseAbility(a.text);
  return { roll, ability: idx, name: a.name, kind: a.kind, text: a.text, ops, unknown, beat: true };
};
export function ahoolIntents(state, board, monster, rollDie) {
  const card = MONSTER_BY_ID[monster.kind];
  if (monster.grounded) return [intentFor(card, 'Thrash')];
  if (monster.beat === 'dive') {
    const roll = rollDie();
    return [intentFor(card, roll <= 4 ? 'Talon Dive' : 'Low Pass', roll)];
  }
  return [intentFor(card, quarryOf(state, board) ? 'A-hool!' : 'Roof Slam')];
}
// Who its declared action puts in danger now (monsterTurn.js predictVictims).
export function ahoolDanger(state, board, monster) {
  const intent = monster.intents?.[0];
  if (!intent) return [];
  const seats = new Set();
  if (intent.name === 'Thrash') {
    const t = thrashTarget(state, board, monster);
    if (t) seats.add(t.seat);
  } else if (intent.name === 'A-hool!' || intent.name === 'Roof Slam') {
    // Clutching someone: it carries them off first, so where its Quarry and call land then can't be told yet (and
    // standing beside the Clutched to free them isn't standing in the call's way).
    const carrying = monster.clutch !== null && monster.clutch !== undefined && state.players[monster.clutch] && !state.players[monster.clutch].dead;
    const q = carrying ? null : quarryOf(state, board);
    if (carrying) { /* the fall, below */ } else if (q) { for (const pl of targetable(state)) if (pl !== q && cellRange(board.grid, pl.pos, q.pos) <= RANGE.close) seats.add(pl.seat); }
    else for (const pl of slamTarget(state, board, monster)?.inside ?? []) seats.add(pl.seat);
    // (Clutched: the fall at the start of its turn.)
    if (monster.clutch !== null && monster.clutch !== undefined && state.players[monster.clutch] && !state.players[monster.clutch].dead) seats.add(monster.clutch);
  } else {
    const q = quarryNow(state, board, monster);
    if (q) {
      seats.add(q.seat);
      if (intent.name === 'Low Pass') for (const pl of passVictims(state, board, monster.pos, landingFor(state, board, monster, q), q)) seats.add(pl.seat);
    } else for (const pl of slamTarget(state, board, monster)?.inside ?? []) seats.add(pl.seat);
  }
  monster.dangerTypes = Object.fromEntries([...seats].map((s) => [s, [intent.name === 'A-hool!' ? 'M' : 'P']]));
  return [...seats];
}

// --- Its turn (monsterTurn.js executeIntent) ---------------------------------------------------------------------
// `mods`: this turn's effects on it (immobile: held, it can't climb). `rollDie()`: a die.
export function ahoolTurn(state, board, monster, ctx, events, { mods = {}, rollDie }) {
  const card = MONSTER_BY_ID[monster.kind];
  const d = diveOf(monster.kind);
  const nm = name(monster);
  const hit = (pl, amount, source, opts = {}) => {
    events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell: pl.pos, attack: opts.type ?? 'P' });
    return applyDamage(state, board, pl, opts.type ?? 'P', amount, { log: ctx.log, source: `The ${nm}'s ${source}`, monster: true, attacker: monster, area: !!opts.area, pierce: !!opts.pierce, ignoreLowest: !!opts.ignoreLowest }, events);
  };
  const dice = (n) => { let t = 0; for (let k = 0; k < n; k++) t += rollDie(); return t; };
  const held = !!(mods.immobile || mods.choked);
  monster.roofed = false;
  // Clutched: it climbs with them and drops them where they'll be most alone.
  const victim = monster.clutch !== null && monster.clutch !== undefined ? state.players[monster.clutch] : null;
  monster.clutch = null;
  if (victim && !victim.dead && !victim.dying && !held && !monster.grounded) carry(state, board, monster, victim, d, ctx, events, hit);
  // Grounded or held: it can't climb. It Thrashes.
  if (monster.grounded || (held && !monster.aloft)) {
    monster.grounded = false;
    events.push({ type: 'monsterAct', id: monster.id, ability: 'Thrash', attacks: true });
    const t = thrashTarget(state, board, monster);
    if (t) {
      if (cellRange(board.grid, monster.pos, t.pos) > RANGE.close && !held) { const to = landingFor(state, board, monster, t); events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to }); monster.pos = to; }
      ctx.log(state, `The ${nm} can't get off the ground: it thrashes at ${t.name}.`);
      hit(t, dice(2), 'Thrash');
    } else ctx.log(state, `The ${nm} flaps on the ground, unable to climb.`);
    monster.beat = 'circle';
    return;
  }
  if (monster.beat !== 'dive') {
    circle(state, board, monster, d, ctx, events, hit, dice);
    return;
  }
  // The dive.
  const intent = monster.intents?.[0];
  const q = quarryNow(state, board, monster);
  monster.beat = 'circle';
  if (!q) { slam(state, board, monster, d, ctx, events, hit, dice); return; }
  if (monster.quarry !== q.seat) ctx.log(state, `Its Quarry is out of the open: the ${nm} wheels onto ${q.name} instead.`);
  monster.quarry = q.seat;
  const to = landingFor(state, board, monster, q);
  const low = intent?.name === 'Low Pass';
  events.push({ type: 'monsterAct', id: monster.id, ability: low ? 'Low Pass' : 'Talon Dive', attacks: true });
  const from = monster.pos;
  const struck = low ? passVictims(state, board, from, to, q) : [];
  events.push({ type: 'monsterTeleport', id: monster.id, from, to });
  monster.pos = to;
  monster.aloft = false;
  state.ahoolDives = (state.ahoolDives ?? 0) + 1;
  if (low) {
    ctx.log(state, `The ${nm} skims low over the street toward ${q.name} and lands at ${label(board, to)}: Down.`);
    for (const pl of struck) hit(pl, dice(1), 'Low Pass');
    return;
  }
  ctx.log(state, `The ${nm} dives on ${q.name} and lands at ${label(board, to)}: Down.`);
  const out = hit(q, dice(d.talon), 'Talon Dive', { ignoreLowest: d.plunge });
  if (d.clutch && out === 'injured' && !q.dead && !q.dying) {
    monster.clutch = q.seat;
    state.ahoolClutches = (state.ahoolClutches ?? 0) + 1;
    ctx.log(state, `Its talons close on ${q.name}: Clutched. At the start of its next turn it will carry them off, unless a teammate beside them lands a blow through its toughness (or a fire or iron hit) first.`);
    events.push({ type: 'objStep', seat: q.seat, cell: q.pos, text: 'Clutched' });
  }
}

// Circling: climb, pick the Quarry, circle near them, and cry. No one outdoors: the Roof Slam.
function circle(state, board, monster, d, ctx, events, hit, dice) {
  const nm = name(monster);
  monster.aloft = true;
  const q = quarryOf(state, board);
  if (!q) { slam(state, board, monster, d, ctx, events, hit, dice); monster.beat = 'circle'; return; }
  monster.quarry = q.seat;
  monster.beat = 'dive';
  const to = ring(state, board, monster, q.pos, d.hover, monster.pos)[0] ?? monster.pos;
  if (to !== monster.pos) { events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to }); monster.pos = to; }
  events.push({ type: 'monsterAct', id: monster.id, ability: 'A-hool!', attacks: true });
  ctx.log(state, `The ${nm} climbs into the dark and circles over ${q.name}: "A-hool!" ${q.name} is its Quarry.`);
  events.push({ type: 'objStep', seat: q.seat, cell: q.pos, text: 'Quarry' });
  for (const pl of targetable(state)) if (pl !== q && cellRange(board.grid, pl.pos, q.pos) <= RANGE.close) hit(pl, dice(d.cry), 'call', { type: 'M', area: true });
}

// Roof Slam: down on the middle of the roof; things topple, the roof caves in.
function slam(state, board, monster, d, ctx, events, hit, dice) {
  const nm = name(monster);
  const t = slamTarget(state, board, monster);
  if (!t) { monster.aloft = true; ctx.log(state, `The ${nm} circles, finding no one.`); return; }
  events.push({ type: 'monsterAct', id: monster.id, ability: 'Roof Slam', attacks: true });
  events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to: t.cell });
  monster.pos = t.cell;
  monster.aloft = false;
  monster.roofed = true;
  monster.quarry = null;
  state.ahoolSlams = (state.ahoolSlams ?? 0) + 1;
  ctx.log(state, `No one is out in the open. The ${nm} slams down on the roof at ${label(board, t.cell)}: shelves topple and the ceiling caves in. Only Long-range weapons reach it up there.`);
  for (const pl of t.inside) hit(pl, dice(d.slam), 'Roof Slam', { area: true });
}

// Carried off: up to `carry` spaces, outdoors, as far from their nearest teammate as it can; the fall.
function carry(state, board, monster, pl, d, ctx, events, hit) {
  const g = board.grid;
  const busy = taken(state, monster);
  busy.delete(pl.pos);
  let best = pl.pos, bestFar = loneness(state, board, pl, pl.pos), bestD = 0;
  const { x, y } = g.coords(pl.pos);
  for (let dy = -d.carry; dy <= d.carry; dy++) for (let dx = -d.carry; dx <= d.carry; dx++) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (g.cells[c].walkable === false || indoors(board, c) || busy.has(c)) continue;
    const far = loneness(state, board, pl, c), dd = cellRange(g, pl.pos, c);
    if (far > bestFar || (far === bestFar && dd < bestD)) { best = c; bestFar = far; bestD = dd; }
  }
  const nm = name(monster);
  if (best !== pl.pos) {
    events.push({ type: 'step', seat: pl.seat, from: pl.pos, to: best, pulled: true });
    pl.pos = best;
  }
  monster.aloft = true;
  state.ahoolCarries = (state.ahoolCarries ?? 0) + 1;
  ctx.log(state, `The ${nm} climbs with ${pl.name} in its talons and drops them at ${label(board, best)}, alone.`);
  hit(pl, d.fall, 'drop', { pierce: true });
}

// Thrash: someone beside it, or the nearest within its crawl.
function thrashTarget(state, board, monster) {
  const d = diveOf(monster.kind);
  return targetable(state).filter((pl) => cellRange(board.grid, monster.pos, pl.pos) <= RANGE.close + d.crawl)
    .sort((a, b) => cellRange(board.grid, monster.pos, a.pos) - cellRange(board.grid, monster.pos, b.pos) || a.seat - b.seat)[0] ?? null;
}

// --- Hits on it (equipmentPlay.js) ---------------------------------------------------------------------------------
// Can this ability reach it? Aloft: nothing. On a roof: Long range only.
export function ahoolReach(monster, ability) {
  if (!isAhool(monster)) return true;
  if (monster.aloft) return false;
  if (monster.roofed) return ability?.range === 'long' || ability?.range === 'any';
  return true;
}
// Can `pl`'s blow free whoever it Clutches? `free`: 'beside' (designer, 2026-12-16): only a teammate beside the
// Clutched investigator (not the victim, not from range, not a trap); 'any': any blow (the first build).
export function canFree(state, board, monster, pl) {
  if (!isAhool(monster) || monster.clutch === null || monster.clutch === undefined) return false;
  if (diveOf(monster.kind).free !== 'beside') return true;
  const v = state.players[monster.clutch];
  return !!pl && !!v && pl !== v && cellRange(board.grid, pl.pos, v.pos) <= RANGE.close;
}
// A blow through its toughness, or a weakness hit, from someone who can free them: it lets go. Returns the line, or null.
export function letGo(state, monster, board = null, by = null) {
  if (!isAhool(monster) || monster.clutch === null || monster.clutch === undefined) return null;
  if (diveOf(monster.kind).free === 'beside' && !(board && canFree(state, board, monster, by))) return null;
  const pl = state.players[monster.clutch];
  monster.clutch = null;
  state.ahoolRescues = (state.ahoolRescues ?? 0) + 1;
  return pl ? `the ${name(monster)} lets go of ${pl.name}` : null;
}
// A weakness hit while it's Down: Grounded (it can't climb next turn). (With `free: 'any'` it lets go too; with
// 'beside', the blow frees them only from beside: equipmentPlay.js.)
export function groundAhool(state, monster, kind = null) {
  const gr = isAhool(monster) ? diveOf(monster.kind).ground : false;
  if (!gr || monster.aloft || (gr !== true && gr !== kind)) return null;
  const parts = [];
  if (!monster.grounded) { monster.grounded = true; state.ahoolGrounded = (state.ahoolGrounded ?? 0) + 1; parts.push(`the ${name(monster)} is Grounded: it can't climb on its next turn`); }
  if (diveOf(monster.kind).free !== 'beside') { const off = letGo(state, monster); if (off) parts.push(off); }
  return parts.length ? parts.join('; ') : null;
}

// The status line (play view).
export function ahoolStatus(state) {
  const m = ahoolIn(state);
  if (!m) return null;
  const q = m.quarry !== null && m.quarry !== undefined ? state.players[m.quarry] : null;
  const where = m.aloft ? 'aloft: nothing can reach it' : m.roofed ? 'on the roof: Long range only' : m.grounded ? 'Grounded' : 'Down: strike now';
  const c = m.clutch !== null && m.clutch !== undefined ? state.players[m.clutch] : null;
  return `The Ahool: ${where}${q && m.beat === 'dive' ? ` · Quarry: ${q.name}` : ''}${c ? ` · ${c.name} Clutched` : ''}`;
}
