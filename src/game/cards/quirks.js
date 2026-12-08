// Quirks (designer, 2026-12-04): semi-permanent afflictions that bend the rules for one investigator. Mostly a
// drawback, now and then a niche advantage for a creative player. A quirk belongs to the character (it is kept on
// the roster, between games and into every game they play: rules.js state.characters carries it).
//
// Where quirks come from:
//   - a survivor may come with some when first found or earned (SURVIVOR_QUIRK_ODDS: exclusive bands, so half of
//     all survivors have none);
//   - death: every time a character dies and is brought back, by any means (the Alchemy Resurrect recipe during
//     a game, a paid revival between games), they gain one.
// At most QUIRK_MAX at a time. A character at the cap gains no more, and a new quirk never pushes an old one off.
//
// A quirk card: { id, name, text, upside?, power, origin?, live, excludes? }
//   upside    the niche use, when there is one (shown under the text).
//   power     how much it takes off the character's Power score (cards/characters.js powerLevel); negative for a
//             quirk that helps more than it hurts (it adds to the score). Calibrated from play (POWER below).
//   origin    'death': dealt only by coming back from the dead (most quirks come both ways).
//   live      in play: only live quirks are dealt (a quirk can be held back, its rules kept).
//   excludes  ids it can't share a character with (two quirks that contradict each other).
// The rules: game/quirkRules.js and the hooks it names. In a game, each player carries their character's quirk
// ids (player.quirks, set by rules.js newGame), so the rules can ask without the character to hand.
// A character's quirks: c.quirks = [{ id, from: 'survivor' | 'death', at? }] (absent: none).
//
// Every function here is pure: the caller passes the random source (a 0..1 generator), so survivors stay
// reproducible from their seed and in-game resurrections from the game's seed.

export const QUIRK_MAX = 3;
// A new survivor's quirks: 35% exactly one, 10% exactly two, 5% exactly three (and 50% none).
export const SURVIVOR_QUIRK_ODDS = [{ n: 1, p: 0.35 }, { n: 2, p: 0.10 }, { n: 3, p: 0.05 }];
// A survivor rescued in the night (rescue.js) is a tiny bit worse than the hunt's own survivor (designer, 2026-12-05):
// more quirks, 40% one, 15% two, 5% three (40% none).
export const RESCUED_QUIRK_ODDS = [{ n: 1, p: 0.40 }, { n: 2, p: 0.15 }, { n: 3, p: 0.05 }];

// Each quirk's Power, calibrated from play (designer, 2026-12-04: "the positive quirks should have proportionate
// weighting inverse to the negative"). Its effect on a team's win rate (every investigator carrying it, expert bots,
// grades D to B, every monster), over what one Power point (a grade in one stat) is worth there: tools/quirkPower.mjs,
// results in docs/QUIRKS.md. Positive: Power taken off. Negative: the quirk helps, Power added. A quirk whose effect
// was within the noise costs 1 for a pure drawback, 0 with an upside.
export const POWER = {
  'gambler': 4,
  'non-confrontational': 3,
  'heavy-footed': 3,
  'night-owl': 2,
  'hoarder': 2,
  'glass-jaw': 1,
  'butterfingers': 1,
  'creature-of-habit': 1,
  'agoraphobic': 1,
  'death-wish': 0,
  'sleepwalker': 0,
  'bleeder': 1,
  'clumsy': 1,
  'claustrophobic': 1,
  'dropout': 1,
  'grave-chill': 0,
  'bad-influence': 1,
  'thin-skinned': 1,
  'lightning-rod': 0,
  'compulsive': 0,
  'old-wound': 1,
  'jinxed': 0,
  'hot-headed': 0,
  'night-eyes': 0,
  'restless': 0,
  'sentimental': 1,
  'impatient': 0,
  'jumpy': -1,
  'loner': -2,
  'light-traveller': -2,
  'numb': -2,
};
const Q = (id, name, text, upside, extra = {}) => ({ id, name, text, upside, power: POWER[id] ?? 0, live: true, ...extra });

// The catalogue: the designer's picks from the pitch of forty (docs/QUIRKS.md, 2026-12-04).
export const QUIRKS = [
  // Movement and position
  Q('restless', 'Restless', 'You can\'t Stay put: end a turn without having moved, and you move 1 space anyway.', 'Never stranded by a weak roll.'),
  Q('heavy-footed', 'Heavy-Footed', 'Your Speed counts one grade lower.', null),
  Q('claustrophobic', 'Claustrophobic', 'End your turn indoors and your Defense counts 2 less until your next turn (at least 0).', null, { excludes: ['agoraphobic'] }),
  Q('agoraphobic', 'Agoraphobic', 'End your turn outdoors and your Defense counts 2 less until your next turn (at least 0).', null, { excludes: ['claustrophobic'] }),
  Q('sleepwalker', 'Sleepwalker', 'At the end of every round you drift 1 space to the darkest space next to you, if it is darker.', 'A free step, if the dark goes your way.'),
  Q('creature-of-habit', 'Creature of Habit', 'End your turn on a space you have ended on before this game and your Defense counts 2 less until your next turn (at least 0).', null),
  // Dice and Luck
  Q('jinxed', 'Jinxed', 'Your Luck only nudges dice down.', 'Low requirements and pairs.'),
  Q('hot-headed', 'Hot-Headed', 'Your Defense dice count at most 4 each; your Fighting skills deal +1 damage.', 'A brawler who hits first.'),
  Q('impatient', 'Impatient', 'Rolling a white die rolls every white die in your reserve.', 'Big burst turns.'),
  Q('night-owl', 'Night Owl', 'Before midnight you roll one black die fewer; from midnight, one more.', 'Built for the fight, not the search.'),
  Q('gambler', 'Gambler', 'Each turn your highest black die is rerolled, and you keep the new roll.', 'Sometimes it comes up better.'),
  // Defense and injuries
  Q('glass-jaw', 'Glass Jaw', 'The first Physical hit that gets through each game gives you two tiers.', null),
  Q('old-wound', 'Old Wound', 'For your first 5 turns each game, your Speed counts one grade lower.', null, { origin: 'death' }),   // (designer, 2026-12-04: was "start Sprained", far too harsh)
  Q('death-wish', 'Death Wish', 'You start every game Doomed (Spiritual tier 1); at Death\'s Door you roll two dice, not one.', 'A dangerous last stand.', { origin: 'death' }),
  Q('jumpy', 'Jumpy', 'When the monster ends a move within Mid range of you, you step 1 space away from it at once.', 'Sometimes out of reach of the blow.'),
  Q('numb', 'Numb', 'The first tier of an injury (Sprained, Paranoid, Doomed) does nothing to you; Alchemy heals cost you one Obol more.', 'Shrug off a scratch.'),
  Q('bleeder', 'Bleeder', 'At midnight and every 4 rounds after, a Physical injury of yours worsens by a tier.', null),
  Q('lightning-rod', 'Lightning Rod', 'When the monster could go for you or another investigator just as near, it goes for you.', 'Draws attacks off a fragile teammate.'),
  Q('thin-skinned', 'Thin-Skinned', 'Area and Global attacks deal you 1 more damage.', null),
  // Investigating and Obols
  Q('butterfingers', 'Butterfingers', 'When a hit gets through, you drop an Obol at random on your space; whoever ends a turn there picks it up.', 'Pass Obols without meeting.'),
  Q('hoarder', 'Hoarder', 'You can\'t spend the last Obol of a colour you hold, or hand Obols over.', 'The team\'s bank for a big craft.'),
  Q('compulsive', 'Compulsive', 'You investigate every unused Investigation space you stop on: no passing it by.', 'Never misses a space.'),
  // Equipment
  Q('clumsy', 'Clumsy', 'The first time each game you use an Equipment skill, roll a die: on a 1 the card is discarded after use.', null),
  Q('light-traveller', 'Light Traveller', 'Carrying 3 or more Equipment cards, your Speed counts one grade lower; carrying 1 or none, one grade higher.', 'A runner who hands gear on.'),
  Q('sentimental', 'Sentimental', 'The first Equipment card you get each game can\'t be handed over or discarded.', null),
  Q('non-confrontational', 'Non-Confrontational', 'Your skills deal 2 less damage (at least 1); your healing and defense skills are 1 stronger.', 'The team\'s support.'),
  Q('dropout', 'Dropout', 'Your Engineering counts as E, and you can\'t build Blueprints.', null),
  // The team
  Q('loner', 'Loner', 'End your turn with a teammate on your space and your Defense counts 2 less until your next turn (at least 0); start it with no one within Mid range and you move 1 further.', 'The scout.'),
  Q('bad-influence', 'Bad Influence', 'Your Terrified (Mental tier 2) reaches teammates at any range, not just Mid.', null),
  // Light
  Q('night-eyes', 'Night Eyes', 'In the dark, your Defense dice count 1 higher (6 at most), checked when the hit lands; lit, no change.', 'At home in the dark.'),
  Q('grave-chill', 'Grave Chill', 'Spiritual injuries can\'t be healed on you; Spiritual attacks deal you 1 less damage.', 'Half on the other side already.', { origin: 'death' }),
];
export const QUIRK_BY_ID = Object.fromEntries(QUIRKS.map((q) => [q.id, q]));
// The quirks that can be dealt: live ones, for a survivor not the death-only ones.
export const liveQuirks = (from = 'death') => QUIRKS.filter((q) => q.live && (from === 'death' || q.origin !== 'death'));
// Power the quirks take off: the sum of their costs (a helpful quirk's negative cost adds Power).
export const quirkPower = (c) => quirksOf(c).reduce((n, q) => n + (QUIRK_BY_ID[q.id]?.power ?? 0), 0);

// In a game: does this player carry the quirk (player.quirks: ids, rules.js newGame)?
export const playerHas = (pl, id) => !!pl?.quirks?.includes(id);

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
// when there is a quirk to deal (at the cap, nothing in the game's randomness moves). Returns the
// quirk card gained, or null. `from`: why ('survivor' | 'death'); `at`: when or where, for the record.
export function gainQuirk(c, r, { from = 'death', at = null, pool = liveQuirks(from) } = {}) {
  if (!c || quirkFull(c)) return null;
  const options = quirkCandidates(c, pool);
  if (!options.length) return null;
  const q = options[Math.min(options.length - 1, Math.floor(r() * options.length))];
  c.quirks = [...quirksOf(c), { id: q.id, from, ...(at ? { at } : {}) }];
  return q;
}

// How many quirks a new survivor comes with (r: a 0..1 generator; one draw).
export function survivorQuirkCount(r, odds = SURVIVOR_QUIRK_ODDS) {
  let x = r();
  for (const { n, p } of odds) { if (x < p) return n; x -= p; }
  return 0;
}

// Deal a new survivor's quirks onto `c`. Returns the cards gained.
export function dealSurvivorQuirks(c, r, { pool = liveQuirks('survivor'), odds = SURVIVOR_QUIRK_ODDS } = {}) {
  const gained = [];
  if (!pool.length) return gained;
  for (let n = survivorQuirkCount(r, odds); n > 0; n--) {
    const q = gainQuirk(c, r, { from: 'survivor', pool });
    if (q) gained.push(q);
  }
  return gained;
}
