// Home Base synergies (docs/SYNERGIES.md; cards/synergies.js). A Home Base synergy works while its holder is at its
// post (the card's `post`): staffing that station, with two exceptions:
//   guard   the Guard Post's staff or the Watch (Drill Sergeant);
//   altar   the Altar has no staff (an unstaffed station): anyone at Home Base, not away on a Dispatch run.
// Several holders at a post: the best grade counts (they don't stack). Pure: no DOM, no randomness of its own.
import { synergiesOf, SYNERGY_BY_ID } from '../cards/synergies.js';
import { assignmentOf } from './base.js';

const RANK = { A: 0, S: 1, SS: 2 };
export const potency = (g, ladder) => (g ? ladder[RANK[g]] : undefined);

// Is this character at the post for a Home Base synergy?
export function atPost(profile, c, post) {
  const a = assignmentOf(profile, c.id);
  if (!a || ['mission', 'toc', 'down'].includes(a)) return false;
  if (post === 'altar') return a !== 'station:dispatch';
  if (post === 'guard') return a === 'station:guard' || a === 'watch';
  return a === `station:${post}`;
}
// The best grade of a Home Base synergy among those at its post (null: none).
export function homeGrade(profile, id) {
  const card = SYNERGY_BY_ID[id];
  if (!card || card.place !== 'home' || !profile?.home || !profile?.roster) return null;
  let best = null;
  for (const c of profile.roster.characters ?? []) {
    const x = synergiesOf(c).find((s) => s.id === id);
    if (!x || !atPost(profile, c, card.post)) continue;
    if (best === null || RANK[x.grade] > RANK[best]) best = x.grade;
  }
  return best;
}
// The character's own grade of it (a Dispatch runner's Poacher).
export const ownGrade = (c, id) => synergiesOf(c).find((s) => s.id === id)?.grade ?? null;

// The Home Base synergies a hunt carries (gameShell.js: setup.home.synergies; synergies.js homeSyn reads them):
// those that act in the field, from holders at their posts as the hunt leaves.
export const HUNT_SYNERGIES = ['handloader', 'silver-caster', 'supply-runner', 'pilgrimage', 'courier-of-secrets'];
export function huntSynergies(profile) {
  const out = {};
  for (const id of HUNT_SYNERGIES) { const g = homeGrade(profile, id); if (g) out[id] = g; }
  return out;
}

// --- the numbers, one place for each -----------------------------------------------------------------------------------
// Pit Crew: renovations at once (base.js upgradeStation); upgrades 10% / 20% cheaper (rounded down, at least 1 off).
export function upgradeCut(profile, cost) {
  const g = homeGrade(profile, 'pit-crew');
  const pct = potency(g, [0, 0.1, 0.2]) ?? 0;
  return pct && cost > 0 ? Math.max(1, Math.floor(cost * pct)) : 0;
}
// Distillery: an Apothecary heal (Physical, Mental) costs 1 / 2 less (at least 1); SS: the first heal of each day free.
export function treatCost(profile, track, cost) {
  if (track === 'S') return cost;
  const g = homeGrade(profile, 'distillery');
  if (!g) return cost;
  if (g === 'SS' && profile.home.freeHealDay !== profile.home.day) return 0;
  return Math.max(1, cost - (potency(g, [1, 2, 2])));
}
export const usedFreeHeal = (profile, cost) => { if (cost === 0 && homeGrade(profile, 'distillery') === 'SS') profile.home.freeHealDay = profile.home.day; };
// Exorcist: a cure takes 1 game less (SS: 2 less; at least 1); S and up cost a third less.
export function cureTerms(profile, days, cost) {
  const g = homeGrade(profile, 'exorcist');
  if (!g) return { days, cost };
  return { days: Math.max(1, days - (g === 'SS' ? 2 : 1)), cost: g === 'A' ? cost : Math.ceil(cost * 2 / 3) };
}
// Curse-Breaker: lifting a curse costs half (A) or nothing (S); SS: and the card rises one quality (to +2).
export function curseTerms(profile, cost) {
  const g = homeGrade(profile, 'curse-breaker');
  if (!g) return { cost, rise: 0 };
  return { cost: g === 'A' ? Math.ceil(cost / 2) : 0, rise: g === 'SS' ? 1 : 0 };
}
// Enchanter's Bench: more identifications a day (1 / 2 / 3); S and up: the clearance a grade lower (SS: two).
export const benchMore = (profile) => potency(homeGrade(profile, 'enchanters-bench'), [1, 2, 3]) ?? 0;
export const benchClearance = (profile) => potency(homeGrade(profile, 'enchanters-bench'), [0, 1, 2]) ?? 0;
// Gunsmith: one more repair a day; S: Marksmanship weapons repair for no Scrap; SS: and fusing them costs half.
export const gunsmithRepairs = (profile) => (homeGrade(profile, 'gunsmith') ? 1 : 0);
export const gunsmithFree = (profile) => ['S', 'SS'].includes(homeGrade(profile, 'gunsmith'));
export const gunsmithFuse = (profile) => homeGrade(profile, 'gunsmith') === 'SS';
// Altar Keeper: revivals a quarter cheaper (SS: half); S and up: the revived come back no worse than tier 1.
export function reviveTerms(profile, cost) {
  const g = homeGrade(profile, 'altar-keeper');
  if (!g) return { cost, maxTier: null };
  return { cost: g === 'SS' ? Math.floor(cost / 2) : Math.ceil(cost * 3 / 4), maxTier: g === 'A' ? null : 1 };
}
// Omen Reader (−3 / −5 / −8 %; 2026-12-18: was −2 / −4 / −6) and Drill Sergeant SS (−2 %): the Incursion chance.
export function incursionCut(profile) {
  return (potency(homeGrade(profile, 'omen-reader'), [0.03, 0.05, 0.08]) ?? 0) + (homeGrade(profile, 'drill-sergeant') === 'SS' ? 0.02 : 0);
}
// Omen Reader S and up: the raiding party is one raider smaller (never none).
export const omenSmaller = (profile) => ['S', 'SS'].includes(homeGrade(profile, 'omen-reader'));
// The raid's synergies (raid.js newRaid `syn`): Drill Sergeant and Watch Commander.
export function raidSynergies(profile) {
  const drill = homeGrade(profile, 'drill-sergeant'), cmd = homeGrade(profile, 'watch-commander');
  return {
    ...(drill ? { watchHit: potency(drill, [1, 1, 2]), allArmed: drill !== 'A' } : {}),
    ...(cmd ? { firstRound: true, litFirst: cmd !== 'A', toughLess: cmd === 'SS' ? 1 : 0 } : {}),
  };
}
// Liniment: trainees who heal as the Resting do (1 / 2 / all; SS: the Watch too).
export const linimentTrainees = (profile) => potency(homeGrade(profile, 'liniment'), [1, 2, Infinity]) ?? 0;
export const linimentWatch = (profile) => homeGrade(profile, 'liniment') === 'SS';
// Hospice: the Resting heal 1 more tier every 2 games (A) / every game; SS: one Resting character a day heals fully.
export const hospiceEvery = (profile) => potency(homeGrade(profile, 'hospice'), [2, 1, 1]) ?? 0;
export const hospiceFull = (profile) => homeGrade(profile, 'hospice') === 'SS';
// Chaplain: Demoralized characters who count down one more game a day (1 / 2 / all).
export const chaplainCount = (profile) => potency(homeGrade(profile, 'chaplain'), [1, 2, Infinity]) ?? 0;
// Poacher (the runner's own): a card a run brings home is +1 (SS +2); S and up: a run always brings one.
export const poacherQuality = (c) => potency(ownGrade(c, 'poacher'), [1, 1, 2]) ?? 0;
export const poacherAlways = (c) => ['S', 'SS'].includes(ownGrade(c, 'poacher'));
