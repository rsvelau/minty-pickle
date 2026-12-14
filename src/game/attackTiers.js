// Attack tiers (docs/ATTACK_TIERS_SPEC.md; designer, 2026-12-10).
//
// An Attack Obol is still a red 'attack' Obol everywhere colours matter (Alchemy, Hand over, Town in Panic, the TOC,
// the bots). What is new is its tier, set by the secret monster's stars:
//   Sluggish     max(0, 1d6 − 2) damage
//   Normal       1d6 (the old Attack Obol)
//   Savage       1d6, then a ★1 raider rises on the investigator's cell (minions.js)
//   Devastating  1d6, then a ★3–4 raider rises there
//
// How the bag holds them (implementation choice): state.bag stays a list of colours, so everything that counts or
// draws Obols by colour is untouched and shows nothing secret. The tiers of the Attack Obols in the bag sit in a
// secret queue, state.mystery.attackBag, shuffled once when the monster is chosen; each Attack Obol that resolves
// takes the next tier from it. An Obol put back unresolved (Sleuthing's keep-best) takes nothing, so the queue
// always matches the Attack Obols still to resolve. The shuffle uses a generator seeded from the game's dice state
// without advancing it, so games that never meet a tier play exactly as before.
// publicState (mystery.js) strips the queue: a phone never sees a tier until its Obol resolves.
import { SKULL } from './cards/monsters.js';

export const TIERS = ['sluggish', 'normal', 'savage', 'devastating'];

// Names, one-line rules and art colours (all in the red Attack family, dull to blazing).
export const TIER_INFO = {
  sluggish: { label: 'Sluggish Attack', short: 'Sluggish', colour: '#8a4a44', glow: '#5c2a26',
    text: 'A clumsy strike: 1d6 − 2 damage (at least 0).' },
  normal: { label: 'Normal Attack', short: 'Normal', colour: '#c0392b', glow: '#7a1d14',
    text: 'The monster strikes: 1d6 damage.' },
  savage: { label: 'Savage Attack', short: 'Savage', colour: '#e8541c', glow: '#a3260a',
    text: '1d6 damage, then a lesser monster (★) rises beside you and hunts the team.' },
  devastating: { label: 'Devastating Attack', short: 'Devastating', colour: '#ffb02e', glow: '#e0300a',
    text: '1d6 damage, then a fearsome monster (★★★–★★★★) rises beside you and hunts the team.' },
};

// The Attack Obols in the bag, by the secret monster's stars (6 = ☠, 7 = ☠☠, 8 = ☠☠☠), at the default 7.
// Starting values: the designer will rebalance. The ☠ row was the implementer's proposal; ☠☠ and ☠☠☠ are
// placeholders for monsters that don't exist yet.
export const ATTACK_BAGS = {
  1: { sluggish: 5, normal: 2, savage: 0, devastating: 0 },
  2: { sluggish: 3, normal: 4, savage: 0, devastating: 0 },
  3: { sluggish: 0, normal: 7, savage: 0, devastating: 0 },
  4: { sluggish: 0, normal: 6, savage: 1, devastating: 0 },
  5: { sluggish: 0, normal: 4, savage: 3, devastating: 0 },
  6: { sluggish: 0, normal: 3, savage: 3, devastating: 1 },
  7: { sluggish: 0, normal: 0, savage: 2, devastating: 5 },
  8: { sluggish: 0, normal: 0, savage: 0, devastating: 7 },
};
// Hard caps (designer): Savage ≤ 1 at ★4, ≤ 3 at ★5; Devastating ≤ 1 at ☠. Overflow becomes Normal.
export const ATTACK_CAPS = { 4: { savage: 1 }, 5: { savage: 3 }, [SKULL]: { devastating: 1 } };

const rowFor = (stars) => Math.max(1, Math.min(8, stars | 0 || 3));

// The bag's split for `total` Attack Obols (Game settings): the row's shares, largest remainder (ties: the gentler
// tier first), within the caps. { sluggish, normal, savage, devastating }.
export function splitAttacks(stars, total = 7) {
  const row = ATTACK_BAGS[rowFor(stars)];
  const n = Math.max(0, total | 0);
  const sum = TIERS.reduce((a, t) => a + row[t], 0);
  const out = Object.fromEntries(TIERS.map((t) => [t, Math.floor((row[t] * n) / sum)]));
  let left = n - TIERS.reduce((a, t) => a + out[t], 0);
  const order = TIERS.map((t, k) => ({ t, k, r: (row[t] * n) / sum - out[t] })).filter((e) => row[e.t] > 0)
    .sort((a, b) => b.r - a.r || a.k - b.k);
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--) out[order[k].t]++;
  for (const [t, cap] of Object.entries(ATTACK_CAPS[rowFor(stars)] ?? {})) {
    if (out[t] > cap) { out.normal += out[t] - cap; out[t] = cap; }
  }
  return out;
}

// Does a monster of these stars fit the tiers seen? Its §2.1 row must hold each one, and (the ★3 blind spot; designer,
// 2026-12-14, docs/MONSTER_DESIGN.md §4) its bag must hold at least as many of each tier as have come out of the bag:
// 3 Normal Attacks rule out a ★1 monster (2 in its bag), 4 rule out ☠ (3), 5 rule out ★2 and ★5 (4). `counts` are the
// bag's draws only (an Event's plain attack isn't from the bag); `total` the game's Attack Obols (Game settings).
export function tiersFit(stars, seen = [], counts = null, total = 7) {
  const row = ATTACK_BAGS[rowFor(stars)];
  if (!seen.every((t) => (row[t] ?? 0) > 0)) return false;
  if (!counts) return true;
  const bag = splitAttacks(stars, total);
  return TIERS.every((t) => (counts[t] ?? 0) <= bag[t]);
}

// A small mulberry32 of its own, seeded from the game's dice state (never advancing it).
function shuffleRng(seed) {
  let s = seed >>> 0;
  return (n) => {
    let t = (s = (s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

// The secret tier queue for the bag (setupMystery): `total` tiers, shuffled.
export function buildAttackBag(state, stars, total) {
  const split = splitAttacks(stars, total);
  const bag = TIERS.flatMap((t) => Array(split[t]).fill(t));
  const r = shuffleRng((state.rng ?? 0) ^ 0x9e3779b9);
  for (let i = bag.length - 1; i > 0; i--) { const j = r(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  return bag;
}

// The tier of the Attack Obol resolving now (an old save, or an Obol with no tier left: Normal).
export function nextTier(state) {
  const q = state.mystery?.attackBag;
  return (Array.isArray(q) && q.length ? q.pop() : null) ?? 'normal';
}

// Damage for a tier, from one rolled die.
export const tierDamage = (tier, die) => (tier === 'sluggish' ? Math.max(0, die - 2) : die);
