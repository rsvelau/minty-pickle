// The Operations ladder (designer, 2026-12-20; docs/OPERATIONS.md): designed Operations, every night shown before
// the squad rolls out. One Operation at the start, tuned for the starters; finishing it opens the D series. A series
// is four Operations of rising length and difficulty, unlocked one after another; its last one opens the next
// series (C, B, A, S). Finishing an Operation also opens Investigations (solo missions) of more stars: the starter
// Operation opens ★, the D series ★★, C ★★★, B ★★★★, A ★★★★★, S ☠.
//
// A night: { kind: 'investigation', stars, map } (a secret monster of those stars, found out first) or
// { kind: 'cleanup', monster, map } (that monster, out at midnight). Maps by their file's meta.id.
// Rewards, at the first completion: a survivor of the series' grade with a little more Power than the grade's mark
// (REWARD_MARGIN), and from a series' last Operation, a survivor a grade above the series instead.
//
// Tuned with tools/operation.mjs (expert bots, 4 investigators, every stat at the series' grade, no TOC; the starter
// Operation with the four starters): see docs/OPERATIONS.md for the measured completion rates.
import { MONSTER_BY_ID } from './monsters.js';
import { GRADES } from './characters.js';

const HB = 'builtin-hawthorn-bend', EM = 'builtin-elderwood-manor', CL = 'builtin-cape-lament';
const inv = (stars, map) => ({ kind: 'investigation', stars, map });
const clean = (monster, map) => ({ kind: 'cleanup', monster, map });

export const SERIES = [
  { id: 'starter', rank: 'D', name: 'First Shift', unlocksStars: 1 },
  { id: 'D', rank: 'D', name: 'The D series', unlocksStars: 2 },
  { id: 'C', rank: 'C', name: 'The C series', unlocksStars: 3 },
  { id: 'B', rank: 'B', name: 'The B series', unlocksStars: 4 },
  { id: 'A', rank: 'A', name: 'The A series', unlocksStars: 5 },
  { id: 'S', rank: 'S', name: 'The S series', unlocksStars: 6 },
];
export const SERIES_BY_ID = Object.fromEntries(SERIES.map((s) => [s.id, s]));

export const OPERATIONS = [
  // Tuned for the four starters (all D, 7-8 Power).
  { id: 'first-shift', series: 'starter', name: 'First Shift', blurb: 'Two nights in Hawthorn Bend: find out what\'s been taking the strays, then put down the thing everyone already saw.',
    nights: [inv(1, HB), clean('shade', HB)] },
  // The D series: all-D teams. (From midnight a D team holds up only against the Shade, the Goblin and the Malformed
  // Werewolf: docs/OPERATIONS.md.)
  { id: 'd1', series: 'D', name: 'Night Patrol', blurb: 'One night to find it, one to clear out a known pest.',
    nights: [inv(1, HB), clean('goblin', HB)] },
  { id: 'd2', series: 'D', name: 'Lights Out', blurb: 'Three nights, and the town\'s power keeps failing.',
    nights: [inv(1, HB), clean('shade', HB), inv(1, HB)] },
  { id: 'd3', series: 'D', name: 'The Long Weekend', blurb: 'Four nights without a bed.',
    nights: [inv(1, HB), clean('goblin', HB), clean('shade', HB), inv(1, HB)] },
  { id: 'd4', series: 'D', name: 'Hawthorn Week', blurb: 'Five nights: three cases and two pests, and no bed between them.',
    nights: [inv(1, HB), clean('shade', HB), inv(1, HB), clean('goblin', HB), inv(1, HB)] },
  // The C series: all-C teams.
  { id: 'c1', series: 'C', name: 'Second Opinion', blurb: 'A harder case, and a werewolf everyone has seen.',
    nights: [inv(2, HB), clean('malformed-werewolf', HB)] },
  { id: 'c2', series: 'C', name: 'Fog Bank', blurb: 'Three nights; the last two you know what\'s coming.',
    nights: [inv(2, HB), clean('shade', HB), clean('malformed-werewolf', HB)] },
  { id: 'c3', series: 'C', name: 'Cold Case', blurb: 'Two cases to crack, two pests between them.',
    nights: [inv(2, HB), clean('goblin', HB), clean('shade', HB), inv(1, HB)] },
  { id: 'c4', series: 'C', name: 'The Drowned Week', blurb: 'Five nights, three cases, and the town running out of patience.',
    nights: [inv(2, HB), clean('shade', HB), inv(1, HB), clean('goblin', HB), inv(2, HB)] },
  // The B series: all-B teams.
  { id: 'b1', series: 'B', name: 'Escalation', blurb: 'A hard case, then a quick job to finish.',
    nights: [inv(3, HB), clean('shade', HB)] },
  { id: 'b2', series: 'B', name: 'Three Bells', blurb: 'One case, then two monsters out at midnight two nights running.',
    nights: [inv(3, HB), clean('goblin', HB), clean('ghul', HB)] },
  { id: 'b3', series: 'B', name: 'Saints and Sinners', blurb: 'Two hard cases, and the Ghul between the graves.',
    nights: [inv(3, HB), clean('shade', HB), inv(3, HB), clean('ghul', HB)] },
  { id: 'b4', series: 'B', name: 'The Hollow Week', blurb: 'Five nights, three hard cases.',
    nights: [inv(3, HB), clean('goblin', HB), inv(3, HB), clean('shade', HB), inv(3, HB)] },
  // The A series: all-A teams.
  { id: 'a1', series: 'A', name: 'Red Sky', blurb: 'A grim case, then the Mare, out at midnight.',
    nights: [inv(4, HB), clean('mare', HB)] },
  { id: 'a2', series: 'A', name: 'Undertow', blurb: 'Three nights: one to find it, two against things already known.',
    nights: [inv(4, HB), clean('mare', HB), clean('ghul', HB)] },
  { id: 'a3', series: 'A', name: 'The Quiet Parish', blurb: 'Two grim cases, a nightmare and a grave-eater between them.',
    nights: [inv(4, HB), clean('mare', HB), inv(4, HB), clean('ghul', HB)] },
  { id: 'a4', series: 'A', name: 'The Black Week', blurb: 'Five nights, and the last case is a grade worse.',
    nights: [inv(4, HB), clean('shambler', HB), inv(4, HB), clean('kuchisake-onna', HB), inv(5, HB)] },
  // The S series: all-S teams.
  { id: 's1', series: 'S', name: 'Apex', blurb: 'The worst thing in town, then the shadows.',
    nights: [inv(5, HB), clean('shadow-people', HB)] },
  { id: 's2', series: 'S', name: 'Crown of Thorns', blurb: 'One case, then the Rakshasa and the Shambler, back to back.',
    nights: [inv(5, HB), clean('lesser-rakshasa', HB), clean('shambler', HB)] },
  { id: 's3', series: 'S', name: 'The Last Lantern', blurb: 'Two of the worst cases, and the dead walking between them.',
    nights: [inv(5, HB), clean('shambler', HB), inv(5, HB), clean('shadow-people', HB)] },
  { id: 's4', series: 'S', name: 'Midnight Shift', blurb: 'Five nights, and the last one is the worst there is.',
    nights: [inv(5, HB), clean('lesser-rakshasa', HB), inv(5, HB), clean('shambler', HB), inv(6, HB)] },
];
export const OPERATION_BY_ID = Object.fromEntries(OPERATIONS.map((o) => [o.id, o]));
export const seriesOps = (series) => OPERATIONS.filter((o) => o.series === series);
export const isSeriesFinal = (op) => op.series !== 'starter' && seriesOps(op.series).at(-1) === op;

// A night's stars (a Cleanup's: its monster's).
export const nightStars = (n) => (n.kind === 'cleanup' ? MONSTER_BY_ID[n.monster]?.stars ?? 1 : n.stars);

// The first-completion reward: { stars (the survivor's best stat is dealt for these), power: [lo, hi] (their Power
// score), rating (what that comes to) }. REWARD_MARGIN: the Power above the series' grade mark (8 a grade step).
export const REWARD_MARGIN = [2, 3];
export function rewardFor(op) {
  const v = GRADES.indexOf(SERIES_BY_ID[op.series].rank);   // D 1 … S 5
  if (isSeriesFinal(op)) return { stars: v + 1, power: [8 * (v + 1), 8 * (v + 1) + 2], rating: GRADES[v + 1], higher: true };
  return { stars: v, power: [8 * v + REWARD_MARGIN[0], 8 * v + REWARD_MARGIN[1]], rating: GRADES[v], higher: false };
}

// --- the progression (profile.ops: { done: { [operation id]: completions } }) ---------------------------------
export const completions = (profile, id) => profile?.ops?.done?.[id] ?? 0;
// The Operations a profile can start: the starter, every one completed, and the next of each line.
export function unlockedOps(profile, { all = false } = {}) {
  if (all || profile?.ops?.all) return OPERATIONS.map((o) => o.id);
  const out = ['first-shift'];
  for (let k = 1; k < OPERATIONS.length; k++) if (completions(profile, OPERATIONS[k - 1].id)) out.push(OPERATIONS[k].id);
  return out;
}
export const opUnlocked = (profile, id) => unlockedOps(profile).includes(id);
// The highest stars a solo Investigation may be (0: none yet). A series counts as finished with its last Operation.
export function soloStarsUnlocked(profile) {
  if (profile?.ops?.all) return 6;
  let best = 0;
  for (const s of SERIES) if (completions(profile, seriesOps(s.id).at(-1).id)) best = Math.max(best, s.unlocksStars);
  return best;
}
