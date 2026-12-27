// The Long Dark (designer, 2026-12-27; docs/SHADE_FAMILY.md): ☠, Spiritual, the apex of the Shade family (`family: 'shade'`).
// The town's lights go out a quarter at a time, and out of each dark quarter comes one of the family. A plain Kill.
//
// The rules (toughness 4; 6 in the dark, none in the light):
//   Behind its own   while any of its family is out, or due to re-form, nothing touches it: it can't be aimed at, and traps,
//                    fire and brews do it no harm either.
//   Lights Out       the map is four quarters. As it rises one goes dark, every light in it but the van's
//                    headlights (rooms too), and another every round. Which one is by lot, and known ahead (the row).
//   Its family       each time, the next in line rises in the dark quarter: a Shade, another Shade, a Lesser Gloam, a
//                    Lesser Snuffer. At most three out at once: the next waits until there's room.
//   Killed in the light, one of them is gone for good. Killed in the dark, it re-forms as the round ends,
//                    once: a second death is for good wherever it falls.
//   The Substation   beside it, on your turn, no die, once a round: throw the breaker, and a dark quarter, by lot, comes
//                    back on. Once a quarter: gone dark again, it stays dark.
//   When the Long Dark falls, what's left of its family goes with it, and the lights come back.
//
// The designer's answers (2026-12-27):
//   1. Build it as written: 40 health, 3 dice, four quarters, one every 2 rounds, three out at most.
//   2. Each of the family keeps only one trick, with one die each: the Shade its light, the Gloam its reach, the Snuffer
//      its snuffing. (The Gloam and the Snuffer have cards of their own for it, summon-only: `lesser-gloam`,
//      `lesser-snuffer`, with about half the health of the real ones.)
//   3. The block that comes back on is chosen at random. Elderwood Manor and Cape Lament are to get a Substation.
//   4. No balance runs until the whole family is built.
//   5. (After the first balance run, S teams winning 90%:) a quarter every round, not every 2; and untouchable while any
//      of its family is alive, where each only made it 1 tougher.
//      Found in testing that (2026-12-27): the first quarter goes dark as it rises, not as that round ends (an S team killed
//      it before any of its family came); and the dark gives each back once (a team with no lights killed the same Shades
//      for ever).
//
// Its family are minions (minions.js: `minion`, one log line a turn) with `darkOf`: its id.
// monster.night: { dark: [quarters], used: [quarters switched back on once], next: { q, round } | null, last (the last to
//   go dark), due, raised (how many of the line), back: [{ kind, cell }] (re-forming), thrown (the round of the breaker) }
// The numbers sit on the card (`longDark`). No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { armMonster } from './equipmentPlay.js';
import { litAt } from './light.js';
import { cellLabel } from '../core/state.js';

export const LONG_DARK_DEFAULTS = { atRise: true, backs: 1, every: 1, most: 3, line: ['shade', 'shade', 'lesser-gloam', 'lesser-snuffer'] };
export const longDarkOf = (kind) => (MONSTER_BY_ID[kind]?.longDark ? { ...LONG_DARK_DEFAULTS, ...MONSTER_BY_ID[kind].longDark } : null);
export const isLongDark = (monster) => !!longDarkOf(monster?.kind) && !monster.minion;
export const theLongDark = (state) => (state.monsters ?? []).find(isLongDark) ?? null;
export const familyOf = (state, monster) => (state.monsters ?? []).filter((m) => m.darkOf === monster.id);
// How many stand between it and the team: those out, and those the dark is keeping until the round ends.
export const guards = (state, monster) => familyOf(state, monster).length + (monster.night?.back?.length ?? 0);
export const veiled = (monster) => isLongDark(monster) && (monster.shield ?? 0) > 0;
const nightOf = (monster) => (monster.night ??= { dark: [], used: [], next: null, last: -1, due: 0, raised: 0, back: [] });

export const QUARTERS = ['north-west', 'north-east', 'south-west', 'south-east'];
export function quarterOf(grid, cell) {
  const { x, y } = grid.coords(cell);
  return (x >= grid.cols / 2 ? 1 : 0) + (y >= grid.rows / 2 ? 2 : 0);
}
// Every light of the town in it (lamps, rooms), but not the van's headlights.
const sourcesIn = (grid, q) => grid.cells.flatMap((c, i) => ((c.lit || grid.lampOn(i)) && quarterOf(grid, i) === q ? [i] : []));
const draw = (list, randInt) => (list.length ? list[randInt(list.length)] : -1);
const roll = (ctx) => (n) => ctx.randInt(ctx.state, n);

function darken(state, board, monster, q, ctx, events) {
  const night = nightOf(monster), g = board.grid;
  night.dark = [...night.dark, q];
  night.last = q;
  state.lampsOut = [...new Set([...(state.lampsOut ?? []), ...sourcesIn(g, q)])];
  board.syncLamps?.(state);
  ctx.log(state, `The lights go out across the ${QUARTERS[q]} of town.${night.dark.length === 4 ? ' There are none left but your own.' : ''}`);
  events.push({ type: 'objStep', cell: monster.pos, text: `The ${QUARTERS[q]} goes dark` });
}

// Where one of them rises: a free dark space in the quarter (or any dark one), as near the team as it can be from 4
// spaces off, or as far off as there is.
function riseIn(state, board, q, from) {
  const g = board.grid, { x, y } = g.coords(from);
  const field = g.moveField(x, y, { keys: false });
  const team = state.players.filter((p) => !p.dead && !p.escaped && p.pos >= 0);
  const taken = new Set([...team.map((p) => p.pos), ...state.monsters.map((m) => m.pos)]);
  let best = -1, bs = -Infinity;
  g.cells.forEach((c, i) => {
    if (!c.walkable || taken.has(i) || field.dist[i] < 0 || litAt(state, board, i)) return;
    const near = team.length ? Math.min(...team.map((p) => cellRange(g, p.pos, i))) : 4;
    const s = (quarterOf(g, i) === q ? 1000 : 0) + (near >= 4 ? 100 - near : near);
    if (s > bs) { best = i; bs = s; }
  });
  return best;
}
// Back where it fell, or the free space nearest.
function reform(state, board, cell) {
  const g = board.grid;
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.map((m) => m.pos)]);
  const { x, y } = g.coords(cell);
  const field = g.moveField(x, y, { keys: false });
  let best = -1;
  field.dist.forEach((d, i) => { if (d >= 0 && g.cells[i].walkable && !taken.has(i) && (best < 0 || d < field.dist[best])) best = i; });
  return best;
}
function raise(state, board, monster, kind, cell, ctx, events, line) {
  const m = { id: `s${1 + Math.max(0, ...state.monsters.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0))}`, kind, pos: cell, prev: -1, revealed: true, minion: true, darkOf: monster.id };
  armMonster(m);
  state.monsters.push(m);
  const { x, y } = board.grid.coords(cell);
  ctx.log(state, line(MONSTER_BY_ID[kind].name, cellLabel(x, y)));
  events.push({ type: 'monsterSpawn', id: m.id, kind, cell, minion: true, raised: true });
  return m;
}

// It rises (monsters.js spawnMonsters), or the round is over (monstersAct, after everyone has acted): what was killed in the dark re-forms, the next
// quarter goes dark, the next in line rises. Returns those that rose (they still have to roll).
export function nightFalls(state, board, ctx, events) {
  const monster = theLongDark(state);
  if (!monster) return [];
  const spec = longDarkOf(monster.kind), night = nightOf(monster), out = [];
  for (const b of night.back.splice(0)) {
    const cell = reform(state, board, b.cell);
    if (cell >= 0) { const m = raise(state, board, monster, b.kind, cell, ctx, events, (n, at) => `The dark gives the ${n} back: it re-forms at ${at}.${spec.backs ? ' Not a second time.' : ''}`); m.returns = b.returns; out.push(m); }
    else night.back.push(b);
    if (cell < 0) break;
  }
  const lit = () => QUARTERS.flatMap((_, q) => (night.dark.includes(q) ? [] : [q]));
  if (!night.next && night.last < 0) night.next = { q: draw(lit(), roll(ctx)), round: state.round };   // the first, as it rises
  // (All four were dark, and one is back on: that one is next.)
  if (!night.next && lit().length) night.next = { q: draw(lit(), roll(ctx)), round: state.round + spec.every };
  if (night.next && state.round >= night.next.round) {
    darken(state, board, monster, night.next.q, ctx, events);
    night.due = Math.min(spec.line.length, night.due + 1);
    const left = lit();
    night.next = left.length ? { q: draw(left, roll(ctx)), round: state.round + spec.every } : null;
  }
  while (night.raised < night.due && familyOf(state, monster).length + night.back.length < spec.most) {
    const cell = riseIn(state, board, night.last, monster.pos);
    if (cell < 0) break;
    out.push(raise(state, board, monster, spec.line[night.raised++], cell, ctx, events, (n, at) => `Out of the dark comes a ${n}, at ${at}. While it lives, nothing touches the ${MONSTER_BY_ID[monster.kind].name}.`));
  }
  monster.shield = guards(state, monster);
  return out;
}

// One of its family has fallen (equipmentPlay.js checkDefeat): for good, or only until the round ends.
export function memberFalls(state, board, member, ctx) {
  const monster = (state.monsters ?? []).find((m) => m.id === member.darkOf);
  if (!monster) return;
  const name = MONSTER_BY_ID[member.kind].name;
  if (litAt(state, board, member.pos)) { ctx.log(state, `The ${name} burns away in the light: it won't be back.`); monster.shield = guards(state, monster); if (!monster.shield) ctx.log(state, `Nothing stands before the ${MONSTER_BY_ID[monster.kind].name} now: it can be hurt.`); return; }
  const backs = longDarkOf(monster.kind).backs, returns = (member.returns ?? 0) + 1;
  if (backs && returns > backs) {
    monster.shield = guards(state, monster);
    ctx.log(state, `The ${name} falls a second time, and the dark has nothing left of it: it won't be back.`);
    if (!monster.shield) ctx.log(state, `Nothing stands before the ${MONSTER_BY_ID[monster.kind].name} now: it can be hurt.`);
    return;
  }
  nightOf(monster).back.push({ kind: member.kind, cell: member.pos, returns });
  monster.shield = guards(state, monster);
  ctx.log(state, `The ${name} fell in the dark, and the dark keeps it: it re-forms as this round ends.`);
}
// The Long Dark has fallen: its family goes with it, and the lights come back on.
export function nightBreaks(state, board, monster, ctx, events) {
  if (!isLongDark(monster)) return;
  const left = familyOf(state, monster);
  state.monsters = state.monsters.filter((m) => m.darkOf !== monster.id);
  for (const m of left) events.push({ type: 'monsterDefeated', id: m.id, kind: m.kind, minion: true });
  state.lampsOut = [];
  board?.syncLamps?.(state);
  ctx.log(state, `The dark breaks. Street by street the lights come back on${left.length ? ', and what it raised is gone with it' : ''}.`);
}

// --- The Substation (snuffer.js calls these while the Long Dark is about) --------------------------------------------
// The quarters the breaker could bring back.
export const relightable = (state) => { const n = theLongDark(state)?.night; return n ? n.dark.filter((q) => !n.used.includes(q)) : []; };
export function quarterError(state) {
  const night = theLongDark(state)?.night;
  if (!night?.dark.length) return 'no quarter of the town is dark';
  if (!relightable(state).length) return 'every dark quarter has had its power back once';
  return night.thrown === state.round ? 'the breaker is still hot: once a round' : '';
}
export function relight(state, board, pl, log, randInt, events) {
  const monster = theLongDark(state), night = nightOf(monster), g = board.grid;
  const q = draw(relightable(state), randInt);
  night.dark = night.dark.filter((x) => x !== q);
  night.used = [...night.used, q];
  night.thrown = state.round;
  state.lampsOut = (state.lampsOut ?? []).filter((c) => quarterOf(g, c) !== q);
  board.syncLamps?.(state);
  log(state, `${pl.name} throws the breaker at the Substation: the lights come back on across the ${QUARTERS[q]} of town. If they go out again, that's for good.`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `The ${QUARTERS[q]} is lit` });
}

// What the monster row shows.
export function longDarkStatus(state, monster) {
  if (!isLongDark(monster)) return '';
  const night = monster.night ?? {}, n = guards(state, monster);
  const next = night.next ? `next: the ${QUARTERS[night.next.q]}, ${night.next.round <= state.round ? 'as this round ends' : `in ${night.next.round - state.round} round${night.next.round - state.round === 1 ? '' : 's'}`}` : '';
  return [n ? `Can’t be hurt: ${n} of its family left` : 'Can be hurt', night.dark?.length ? `Dark: ${night.dark.map((q) => QUARTERS[q]).join(', ')}` : 'Every quarter lit', next].filter(Boolean).join(' · ');
}
