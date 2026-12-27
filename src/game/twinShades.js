// The Twin Shades (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★, the Shade family's second rung: two shadows cast by
// one owner no one can find. Two bodies (monsters.js spawnPack), each with the card's numbers, its own die and turn.
//
// The rules (toughness 2; 4 in the dark, none in the light: `shadowBound`, shade.js):
//   Lit together    as each round ends (after the monsters act), a hurt twin standing in the dark heals 3, unless every
//                   living twin stood in the light at some point that round (monster.litRound, noted by shade.js).
//   One soul        a twin that falls comes back beside the other at half health as the second round after ends, unless
//                   the other falls first (state.twinDown).
//   Rush            Pursue (6), even into the light, and the blow.
//   Trade Places    the twins swap spaces (a teleport: salt light and traps hold as ever), then each strikes everyone
//                   beside it. Alone, it only strikes.
//   Part Ways       both run up to 6 for dark spaces, as far from each other as they can get. Alone, it fades.
//
// The designer's answers (2026-12-27): 1. build it as written; 3. two rounds to finish the second twin. No balance runs
// until the whole family is built. Claude's: "two rounds" are two whole rounds after the one it fell in; it comes back
// with the weakness hits it had taken; someone beside both twins takes both blows.
//
// The numbers sit on the card (`twins`), so CARD='{"twin-shades":{"twins":{"heal":2}}}' tries others.
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { litAt } from './light.js';
import { armMonster } from './equipmentPlay.js';
import { freeBeside } from './deathCoach.js';
import { cellLabel } from '../core/state.js';

export const TWIN_DEFAULTS = { heal: 3, back: 2 };
export const twinsOf = (kind) => (MONSTER_BY_ID[kind]?.twins ? { ...TWIN_DEFAULTS, ...MONSTER_BY_ID[kind].twins } : null);
export const isTwin = (monster) => !!twinsOf(monster?.kind) && !monster.minion;
export const otherTwin = (state, monster) => (isTwin(monster) ? (state.monsters ?? []).find((m) => m.id !== monster.id && m.kind === monster.kind && !m.minion) ?? null : null);
const name = (monster) => MONSTER_BY_ID[monster.kind].name.replace(/s$/, '');   // one of the "Twin Shades"

// Where Part Ways takes the twin standing on `from`: the dark space in reach (n steps by `field`) farthest from `away`.
export function partCell(state, board, from, away, n, field, taken) {
  let best = -1, bs = -1, bw = Infinity;
  field.dist.forEach((d, c) => {
    if (d < 0 || d > n || (c !== from && taken.has(c)) || litAt(state, board, c)) return;
    const s = cellRange(board.grid, c, away);
    if (s > bs || (s === bs && d < bw)) { best = c; bs = s; bw = d; }
  });
  return best;
}

// One of them has fallen (equipmentPlay.js checkDefeat, once it is off the board): the other will bring it back.
export function twinFalls(state, monster, ctx) {
  if (!isTwin(monster)) return;
  const other = (state.monsters ?? []).find((m) => m.kind === monster.kind && !m.minion);
  if (!other) { delete state.twinDown; return; }
  const { maxHp, tough, toughLost, weakHits, trackDone, diceLost, disabled } = monster;
  state.twinDown = { kind: monster.kind, round: state.round, body: structuredClone({ maxHp, tough, toughLost, weakHits, trackDone, diceLost, disabled }) };
  ctx.log(state, `Its shadow still hangs from the other's heels: destroy the other within ${twinsOf(monster.kind).back} rounds, or it comes back at half health.`);
}
// The rounds left before the fallen one comes back (0: as this round ends), or null.
export const twinBackIn = (state) => (state.twinDown ? Math.max(0, state.twinDown.round + twinsOf(state.twinDown.kind).back - state.round) : null);

// The round is over (monsters.js monstersAct, after everyone has acted): they heal, or the fallen one comes back.
// Returns the monster that rose, if any (it still has to roll).
export function twinsRoundEnd(state, board, ctx, events) {
  const twins = (state.monsters ?? []).filter(isTwin);
  if (!twins.length) return null;
  const spec = twinsOf(twins[0].kind);
  for (const m of twins) if (litAt(state, board, m.pos)) m.litRound = state.round;
  if (!twins.every((m) => m.litRound === state.round)) {
    for (const m of twins) {
      if (m.hp >= m.maxHp || litAt(state, board, m.pos)) continue;
      const was = m.hp;
      m.hp = Math.min(m.maxHp, m.hp + spec.heal);
      ctx.log(state, `The dark mends a ${name(m)}: +${m.hp - was} health (${m.hp}/${m.maxHp}).${twins.length > 1 ? ' Light them both in one round to stop it.' : ''}`);
      events.push({ type: 'monsterHeal', id: m.id, amount: m.hp - was, hp: m.hp });
    }
  }
  if (!state.twinDown || twins.length > 1 || twinBackIn(state) > 0) return null;
  const cell = freeBeside(state, board, twins[0].pos);
  if (cell < 0) return null;
  const { kind, body } = state.twinDown;
  const m = { id: `m${1 + Math.max(0, ...state.monsters.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0))}`, kind, pos: cell, prev: -1, revealed: true, packOf: twins[0].id };
  armMonster(m);
  Object.assign(m, body, { hp: Math.ceil(body.maxHp / 2) });
  delete state.twinDown;
  state.monsters.push(m);
  const { x, y } = board.grid.coords(cell);
  ctx.log(state, `The ${name(m)} left standing casts its twin again: it rises at ${cellLabel(x, y)} with ${m.hp} health.`);
  events.push({ type: 'monsterSpawn', id: m.id, kind, cell });
  return m;
}

// What the monster row shows.
export function twinStatus(state, monster) {
  if (!isTwin(monster)) return '';
  const left = twinBackIn(state);
  if (left !== null) return left ? `Its twin returns in ${left} round${left === 1 ? '' : 's'}` : 'Its twin returns as this round ends';
  return monster.litRound === state.round ? 'Lit this round' : 'Not lit this round';
}
