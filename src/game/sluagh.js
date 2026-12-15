// The Sluagh (designer, 2026-12-15): a ★★★ Spiritual host of the unforgiven dead, of Highland and Hebridean
// folklore. A plain Kill. The question it asks: who is weakest, and what can you shut in their way?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. The host of the unforgiven dead, flying in a black flock       -> it flies (over walls and rooftops); The
//      like starlings.                                                    Flock, its blow.
//   2. They come for the dying, to carry off their souls.             -> it hunts the most injured; the Host: each
//                                                                         blow that drops someone to Death's Door (or
//                                                                         kills) takes a soul: +1 to its damage.
//   3. They come from the west.                                        -> Westward Sweep: the flock crosses its row.
//   4. They come in through west-facing windows, so families kept     -> Shut the west side: a building latched
//      them shut when someone was sick.                                   against it; Soul Pull and the Sweep can't
//                                                                         reach anyone inside.
//
// The designer's answers (2026-12-15):
//   1. Souls cap at +3.
//   2. Shutting is a new action (not the Wooden Boards card: the counter shouldn't hang on a draw). West windows
//      are rare on the maps (Hawthorn Bend has 5 west-facing window edges, Cape Lament 4), so it is the building's
//      west side: any building can be shut, from inside.
//
// The rules:
//   The Host          monster.souls (0..cap): +1 a soul to every blow (The Flock, the Sweep). A blow of its that
//                     drops an investigator to Death's Door, or kills them, takes a soul. A weakness hit (holy, iron)
//                     frees one.
//   Shut the west side  inside a building, spend any free die: shut for the night (state.shut, the building's id).
//   Soul Pull         no movement: the most injured investigator within `pull` (6) takes one injury, Spiritual,
//                     Defense no help, unless sheltered (inside a shut building).
//   Westward Sweep    the flock crosses its row (the row it stood in when it rolled; shown as danger): die + souls
//                     to everyone in that row who isn't sheltered (Defense counts).
//
// The numbers sit on the card (`host`), so CARD='{"sluagh":{"host":{"cap":2}}}' tries others.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { atDeathsDoor } from './combat.js';

// Trial options (off by default; 2026-12-15 analytics): `soulDice`, each soul is one more ability die instead of +1
// damage; `shelterSouls`, a sheltered investigator's soul can't be taken; `sweepAt: 'injured'`, the Sweep crosses the row of the most injured unsheltered investigator.
const hurt = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);
// `refuge`: The Flock can't reach anyone behind a shut west side either.
// `refuge: 'batter'`: a Flock blow at someone behind a shut west side lands on the shutters instead; at `latch`
// damage (all its blows on that building, all night) the west side gives way and is open again.
export const HOST_DEFAULTS = { cap: 3, pull: 6, soulDice: false, shelterSouls: false, refuge: false, latch: 12, sweepAt: 'self' };
export const hostOf = (kind) => (MONSTER_BY_ID[kind]?.host ? { ...HOST_DEFAULTS, ...MONSTER_BY_ID[kind].host } : null);
export const isHost = (monster) => !!hostOf(monster?.kind);
export const sluaghIn = (state) => (state.monsters ?? []).find(isHost) ?? null;
export const soulsOf = (monster) => (isHost(monster) ? monster.souls ?? 0 : 0);
export const soulDice = (monster) => (hostOf(monster?.kind)?.soulDice ? soulsOf(monster) : 0);
export const soulDamage = (monster) => (hostOf(monster?.kind)?.soulDice ? 0 : soulsOf(monster));
// The row the Sweep will cross (fixed as it rolls).
export function sweepRow(state, board, monster) {
  const h = hostOf(monster.kind);
  if (h.sweepAt === 'injured') {
    const pool = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0 && !sheltered(state, board, p));
    if (pool.length) {
      const most = Math.max(...pool.map(hurt));
      const t = pool.filter((p) => hurt(p) === most).sort((a, b) => cellRange(board.grid, monster.pos, a.pos) - cellRange(board.grid, monster.pos, b.pos))[0];
      return board.grid.coords(t.pos).y;
    }
  }
  return board.grid.coords(monster.pos).y;
}

// A building's id: the lowest index among its joined indoor cells (memoized per grid). -1 outdoors.
const BUILDINGS = new WeakMap();
export function buildingOf(board, cell) {
  const g = board.grid;
  if (g.cells[cell]?.area !== 'indoor') return -1;
  let memo = BUILDINGS.get(g);
  if (!memo) BUILDINGS.set(g, (memo = new Map()));
  if (memo.has(cell)) return memo.get(cell);
  const seen = [cell];
  const set = new Set(seen);
  for (let q = 0; q < seen.length; q++) {
    const { x, y } = g.coords(seen[q]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (!set.has(j) && g.cells[j].area === 'indoor') { set.add(j); seen.push(j); }
    }
  }
  const id = Math.min(...seen);
  for (const c of seen) memo.set(c, id);
  return id;
}
export const sheltered = (state, board, pl) => {
  const b = buildingOf(board, pl.pos);
  return b >= 0 && (state.shut ?? []).includes(b);
};

// Shut the west side (a die, any).
export function shutError(state, board, pl) {
  if (!sluaghIn(state)) return 'nothing is coming from the west';
  const b = buildingOf(board, pl.pos);
  if (b < 0) return 'stand inside a building';
  if ((state.shut ?? []).includes(b)) return 'its west side is already shut';
  return null;
}
export function shut(state, board, pl) {
  (state.shut ??= []).push(buildingOf(board, pl.pos));
  return `${pl.name} latches the west windows of the building: shut against the Sluagh for the night.`;
}
export const canShutHere = (state, board, pl) => !shutError(state, board, pl);

// A shut west side, beaten at (refuge: 'batter').
export const batters = (state, board, monster, pl) => hostOf(monster.kind)?.refuge === 'batter' && sheltered(state, board, pl);
export function batter(state, board, monster, pl, n) {
  const h = hostOf(monster.kind);
  const b = buildingOf(board, pl.pos);
  state.shutters ??= {};
  state.shutters[b] = (state.shutters[b] ?? 0) + n;
  state.batterBlows = (state.batterBlows ?? 0) + 1;
  const name = MONSTER_BY_ID[monster.kind].name;
  if (state.shutters[b] < h.latch) return `The ${name} beats at the shut west windows where ${pl.name} shelters: ${n} (the shutters have taken ${state.shutters[b]} of ${h.latch}).`;
  state.shut = (state.shut ?? []).filter((x) => x !== b);
  delete state.shutters[b];
  state.shuttersBroken = (state.shuttersBroken ?? 0) + 1;
  return `The ${name} beats at the shut west windows where ${pl.name} shelters: ${n}. The shutters give way: the west side is open again.`;
}

// The Host: after one of its blows on `pl` (was they at Death's Door before, and what landed).
// `shelterSouls` (trial option): inside a shut building, a soul can't be taken.
export function takeSoul(state, monster, pl, wasDoor, landed, board = null) {
  const h = hostOf(monster.kind);
  if (!h || !landed || landed === 'blocked') return null;
  const took = landed === 'dead' ? !wasDoor || pl.dead : !wasDoor && atDeathsDoor(pl);
  if (!took || soulsOf(monster) >= h.cap) return null;
  const name = MONSTER_BY_ID[monster.kind].name;
  if (h.shelterSouls && board && sheltered(state, board, pl)) {
    state.soulsDenied = (state.soulsDenied ?? 0) + 1;
    return `The ${name} reaches for ${pl.name}'s ${pl.dead ? 'soul' : 'breath'}, but the west side is shut: the host can't take it.`;
  }
  monster.souls = soulsOf(monster) + 1;
  state.soulsTaken = (state.soulsTaken ?? 0) + 1;
  return h.soulDice
    ? `The ${name} takes ${pl.name}'s ${pl.dead ? 'soul' : 'breath'} into the host: ${monster.souls} soul${monster.souls === 1 ? '' : 's'}, ${monster.souls} more ${monster.souls === 1 ? 'die' : 'dice'} a turn.`
    : `The ${name} takes ${pl.name}'s ${pl.dead ? 'soul' : 'breath'} into the host: +${monster.souls} to its blows.`;
}
// A weakness hit frees a soul.
export function freeSoul(state, monster) {
  if (!soulsOf(monster)) return null;
  monster.souls -= 1;
  state.soulsFreed = (state.soulsFreed ?? 0) + 1;
  return `A soul tears free of the host: +${monster.souls} to its blows now.`;
}

// Soul Pull: who it reaches (the most injured within range, not sheltered; null if none).
export function pullTarget(state, board, monster, pos, pool) {
  const h = hostOf(monster.kind);
  const near = pool.filter((pl) => cellRange(board.grid, pos, pl.pos) <= h.pull);
  if (!near.length) return null;
  const most = Math.max(...near.map(hurt));
  return near.filter((pl) => hurt(pl) === most).sort((a, b) => cellRange(board.grid, pos, a.pos) - cellRange(board.grid, pos, b.pos))[0];
}
// Westward Sweep: who stands in `row` and isn't sheltered.
export const sweepTargets = (state, board, row, pool) => pool.filter((pl) => pl.pos >= 0 && board.grid.coords(pl.pos).y === row && !sheltered(state, board, pl));

// The status line (play view).
export function sluaghStatus(state) {
  const m = sluaghIn(state);
  if (!m) return null;
  const n = (state.shut ?? []).length;
  const rows = [...new Set((m.intents ?? []).filter((i) => i.row !== undefined).map((i) => i.row + 1))];
  const h = hostOf(m.kind);
  const sh = Object.values(state.shutters ?? {});
  return `The host: ${soulsOf(m)}/${h.cap} souls (${h.soulDice ? `+${soulsOf(m)} dice a turn` : `+${soulsOf(m)} to its blows`})${n ? ` · ${n} building${n === 1 ? '' : 's'} shut${sh.length ? ` (shutters ${sh.map((v) => `${v}/${h.latch}`).join(', ')})` : ''}` : ''}${rows.length ? ` · Westward Sweep coming along row ${rows.join(', ')}` : ''}`;
}
