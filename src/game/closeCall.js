// Close Call (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §8): Luck as a health buffer. When a hit gets
// through a Defense pool that is short by exactly 1, its owner is asked: spend a Luck pip (+1 to the pool) to block
// it? One spend per hit; it works against a hit that would kill (Death's Door). Only your own Luck, on hits that land
// on you; the same pool as nudging dice (stats.js luckLeft). Not for Jinxed; off with config.luck false.
//
// Hits resolve synchronously (often several in one monster action), so, as the weakness discards do (reactions.js),
// the hit is played in full, then the game waits: state.reactions gets { luck: true, ... } and the 'react' action
// answers it. Yes restores the player as they were before the hit and records the block (the pool wears down by
// the damage, as any block); no leaves the injury. A killed player is held down ('dying') meanwhile; the Sacrificial
// Fetish comes after the answer.
import { luckLeft } from './stats.js';
import { playerHas } from './cards/quirks.js';
import { calcText } from './calc.js';

const FIELDS = ['injuries', 'dead', 'dying', 'tossed', 'jawHit', 'carry', 'inventory'];
const pick = (pl) => structuredClone(Object.fromEntries(FIELDS.map((f) => [f, pl[f]])));

export function closeCallReady(state, pl) {
  return state?.config?.luck !== false && !pl.dead && !pl.dying && !playerHas(pl, 'jinxed') && luckLeft(state, pl) > 0;
}

// At the moment the hit is about to injure (before anything changes): what to put back if the pip is spent.
// `user`: whose pool took the hit (the player, or a Protective guard); `pool`: its calc.
export function closeCallStart(state, pl, user, { type, amount, block, source, pool }) {
  return {
    seat: pl.seat, user: user.seat, usedBefore: user.defenseUsed ?? 0, type, amount, block, source,
    pool: pool ? { text: pool.text, terms: pool.terms, value: pool.value } : null,
    before: pick(pl),
    dropped: structuredClone(state.droppedObols ?? null),
    rescues: structuredClone(state.rescues ?? null),
  };
}

// After the hit (and what followed it: survivors, Butterfingers): ask, if it did hurt them.
export function closeCallOffer(state, snap, out, { log }) {
  if (!snap || !['injured', 'killed', 'dying'].includes(out)) return false;
  const pl = state.players[snap.seat];
  let fell = false;
  if (pl.dead) { pl.dead = false; pl.dying = true; fell = true; }
  (state.reactions ??= []).push({ ...snap, luck: true, fell, text: `Short by 1: spend a Luck pip to block it? (${luckLeft(state, pl)} left)` });
  log(state, `Close Call: ${pl.name} is 1 short of blocking that. A Luck pip would block it (${luckLeft(state, pl)} left).`);
  return true;
}

// The answer (reactions.js answer passes it on). Returns { discarded: null, luck: bool }.
export function closeCallAnswer(state, r, yes, { log, killPlayer }) {
  const pl = state.players[r.seat];
  if (!yes || luckLeft(state, pl) <= 0) {
    if (r.fell && pl.dying && !(state.sacrifice ?? []).some((s) => s.seat === pl.seat)) {
      delete pl.dying;
      killPlayer(state, pl, { log, text: `${pl.name} keeps their Luck` });
    }
    return { discarded: null, luck: false };
  }
  const before = structuredClone(r.before);
  for (const f of FIELDS) { if (before[f] === undefined) delete pl[f]; else pl[f] = before[f]; }
  if (r.dropped !== undefined) { if (r.dropped === null) delete state.droppedObols; else state.droppedObols = r.dropped; }
  if (r.rescues !== undefined) { if (r.rescues === null) delete state.rescues; else state.rescues = r.rescues; }
  if (state.sacrifice) state.sacrifice = state.sacrifice.filter((s) => s.seat !== pl.seat);
  const user = state.players[r.user];
  user.defenseUsed = r.usedBefore + r.amount;            // blocked: the pool wears down by the damage
  pl.luckUsed = (pl.luckUsed ?? 0) + 1;
  const pool = r.pool ? calcText([...r.pool.terms, { label: 'Luck', op: 'add', amount: 1, after: r.block + 1 }], r.block + 1) : `${r.block} + 1 (Luck)`;
  log(state, `Close Call: ${pl.name} spends a Luck pip. ${r.source} is blocked (${pool}). ${luckLeft(state, pl)} Luck left this game.`);
  return { discarded: null, luck: true };
}
