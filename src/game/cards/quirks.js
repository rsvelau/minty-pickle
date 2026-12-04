// Quirks (designer, 2026-12-04): semi-permanent afflictions that bend the rules for one investigator. Mostly a
// drawback, now and then a niche advantage for a creative player. A quirk belongs to the character (it is kept on
// the roster, between games and into every game they play: rules.js state.characters carries it).
//
// Where quirks come from:
//   - a survivor may come with some when first found or earned (SURVIVOR_QUIRK_ODDS: exclusive bands, so half of
//     all survivors have none);
//   - death: every time a character dies and is brought back, by any means (the Obolcraft Resurrect recipe during
//     a game, a paid revival between games), they gain one.
// At most QUIRK_MAX at a time. A character at the cap gains no more, and a new quirk never pushes an old one off.
//
// A quirk card: { id, name, text, live, excludes? }
//   live      in play: only live quirks are dealt. A quirk is pitched (live: false) until the designer approves it
//             and its rule is built; the dealing is wired but deals nothing while no quirk is live.
//   excludes  ids it can't share a character with (two quirks that contradict each other).
// A character's quirks: c.quirks = [{ id, from: 'survivor' | 'death', at? }] (absent: none).
//
// Every function here is pure: the caller passes the random source (a 0..1 generator), so survivors stay
// reproducible from their seed and in-game resurrections from the game's seed.

export const QUIRK_MAX = 3;
// A new survivor's quirks: 35% exactly one, 10% exactly two, 5% exactly three (and 50% none).
export const SURVIVOR_QUIRK_ODDS = [{ n: 1, p: 0.35 }, { n: 2, p: 0.10 }, { n: 3, p: 0.05 }];

// The catalogue. Empty of live quirks until the designer's review of the pitch (docs/QUIRKS.md).
export const QUIRKS = [];
export const QUIRK_BY_ID = Object.fromEntries(QUIRKS.map((q) => [q.id, q]));
export const liveQuirks = () => QUIRKS.filter((q) => q.live);

export const quirksOf = (c) => (Array.isArray(c?.quirks) ? c.quirks : []);
export const hasQuirk = (c, id) => quirksOf(c).some((q) => q.id === id);
export const quirkFull = (c) => quirksOf(c).length >= QUIRK_MAX;

// The quirks `c` could still gain from `pool`: not already theirs, and not excluded by (or excluding) one they have.
export function quirkCandidates(c, pool = liveQuirks()) {
  const have = quirksOf(c).map((q) => q.id);
  const clash = (q) => have.includes(q.id)
    || (q.excludes ?? []).some((x) => have.includes(x))
    || have.some((h) => (pool.find((p) => p.id === h) ?? QUIRK_BY_ID[h])?.excludes?.includes(q.id));
  return pool.filter((q) => !clash(q));
}

// Give `c` one random quirk (r: a 0..1 generator), unless they are at the cap or none fits. Draws from `r` only
// when there is a quirk to deal (so with no live quirks, nothing in the game's randomness moves). Returns the
// quirk card gained, or null. `from`: why ('survivor' | 'death'); `at`: when or where, for the record.
export function gainQuirk(c, r, { from = 'death', at = null, pool = liveQuirks() } = {}) {
  if (!c || quirkFull(c)) return null;
  const options = quirkCandidates(c, pool);
  if (!options.length) return null;
  const q = options[Math.min(options.length - 1, Math.floor(r() * options.length))];
  c.quirks = [...quirksOf(c), { id: q.id, from, ...(at ? { at } : {}) }];
  return q;
}

// How many quirks a new survivor comes with (r: a 0..1 generator; one draw).
export function survivorQuirkCount(r) {
  let x = r();
  for (const { n, p } of SURVIVOR_QUIRK_ODDS) { if (x < p) return n; x -= p; }
  return 0;
}

// Deal a new survivor's quirks onto `c`. Returns the cards gained.
export function dealSurvivorQuirks(c, r, { pool = liveQuirks() } = {}) {
  const gained = [];
  if (!pool.length) return gained;
  for (let n = survivorQuirkCount(r); n > 0; n--) {
    const q = gainQuirk(c, r, { from: 'survivor', pool });
    if (q) gained.push(q);
  }
  return gained;
}
