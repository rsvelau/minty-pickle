// Characters: the investigators you can collect (Extras → Characters).
//
// Each character has a grade in every stat, from E (the worst) to SS (the best). The list is meant to
// grow large: add an entry here (an id, a name, a grade per stat) and the browser picks it up. `model` is
// the id of their figure in public/models/manifest.json (investigators), when they have one.
//
// The first four (the ones with models) were dealt random grades with C at the top and D on average; their Faith
// (added 2026-12-03) brings each one to 8 Power points, D on average over the eight stats (designer, 2026-12-07:
// Mikey's was E, a point short; now D). Mikey D (the brawler: some, not much), Dylan D, Monica D (her Arcane is the
// occult side), Susan C (the healer and the steadiest of them).

import { quirkPower } from './quirks.js';
import { synergyPower } from './synergies.js';

export const GRADES = ['E', 'D', 'C', 'B', 'A', 'S', 'SS'];   // worst to best
export const GRADE_COLOURS = {
  E: '#7d7d7d', D: '#9a8a6a', C: '#5fa86a', B: '#4f8fd6', A: '#a368d8', S: '#e0952e', SS: '#e24a5a',
};

export const STATS = [
  { id: 'fighting', label: 'Fighting', icon: '✊' },
  { id: 'marksmanship', label: 'Marksmanship', icon: '◎' },
  { id: 'arcane', label: 'Arcane', icon: '✶' },
  { id: 'alchemy', label: 'Alchemy', icon: '⚗' },
  { id: 'engineering', label: 'Engineering', icon: '⚙' },
  { id: 'sleuthing', label: 'Sleuthing', icon: '🔍' },
  { id: 'speed', label: 'Speed', icon: '➶' },
  // Faith (designer, 2026-12-03): the badge on Rites, the sacred skills (matching dice), and the minimum grade
  // on the Ninth Nail's Fix. A character saved before Faith existed is D in it (rules.js migrateState).
  { id: 'faith', label: 'Faith', icon: '✝' },
];
export const FAITH_DEFAULT = 'D';

export const CHARACTERS = [
  { id: 'mikey', name: 'Mikey', model: 'mikey',
    stats: { fighting: 'C', marksmanship: 'D', arcane: 'E', alchemy: 'D', engineering: 'E', sleuthing: 'D', speed: 'C', faith: 'D' } },
  { id: 'dylan', name: 'Dylan', model: 'dylan',
    stats: { fighting: 'D', marksmanship: 'C', arcane: 'E', alchemy: 'D', engineering: 'C', sleuthing: 'D', speed: 'E', faith: 'D' } },
  { id: 'monica', name: 'Monica', model: 'monica',
    stats: { fighting: 'E', marksmanship: 'D', arcane: 'C', alchemy: 'D', engineering: 'E', sleuthing: 'C', speed: 'D', faith: 'D' } },
  { id: 'susan', name: 'Susan', model: 'susan',
    stats: { fighting: 'D', marksmanship: 'E', arcane: 'D', alchemy: 'C', engineering: 'D', sleuthing: 'D', speed: 'E', faith: 'C' } },
];

// What a grade does in play (docs/STATS_AND_CARDS_SPEC.md §2): B is the game as it always played; each
// grade below takes 1 off a badged number, each above adds 1. A player with no character (old saves,
// Character stats switched off) is B in everything.
export const GRADE_MOD = { E: -3, D: -2, C: -1, B: 0, A: 1, S: 2, SS: 3 };
// Engineering's ladder (designer, 2026-12-03): cards are printed at B; Range makes inventions easier to build (a
// Blueprint slot widened by a face per step; at +2 a Counterweight also takes 6 or 8; at −1 the widest slot narrows),
// Potency makes them stronger (+1 a step on the invention's number; door health ±2 a step).
// Speed's own ladder (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §3): the bottom softened (E −2, D and C −1),
// the top as GRADE_MOD. Steps a turn and Close Gap's badge read it; every other stat keeps GRADE_MOD.
export const SPEED_MOD = { E: -2, D: -1, C: -1, B: 0, A: 1, S: 2, SS: 3 };
// Stat defense (designer, 2026-12-08: §6.3): Physical ← Fighting, Spiritual ← Faith, Mental ← Arcane, added once to
// the Defense pool of each hit of that type.
export const DEFENSE_MOD = { E: -1, D: -1, C: 0, B: 0, A: 1, S: 2, SS: 3 };
export const DEFENSE_STAT = { P: 'fighting', S: 'faith', M: 'arcane' };
export const ENG_RANGE = { E: -1, D: 0, C: 0, B: 0, A: 1, S: 1, SS: 2 };
export const ENG_POTENCY = { E: -2, D: -2, C: -1, B: 0, A: 0, S: 1, SS: 1 };
export const CHARACTER_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const statMod = (character, statId) => (character ? GRADE_MOD[character.stats?.[statId]] ?? 0 : 0);
// A badged number: max(1, printed + modifier × badges).
export const badged = (printed, mod, badges = 1) => Math.max(1, printed + mod * badges);

// Power Level: a character's score from their stats (each grade worth its points, E 0 … SS 6), their
// synergies (cards/synergies.js SYNERGY_POWER: a field one 2 / 3 / 4 by potency, a TOC or Home Base one 1 / 2 / 3) and their quirks (cards/quirks.js: each takes its power off, 3 for a pure
// drawback, 2 for one with an upside). The score sets their overall rating, E to SS: the
// score ÷ 7 (one stat's worth), rounded; 7 points is D (Mikey, Dylan, Monica and Susan). The rating sets their
// Luck: how many times a game they may nudge a die by 1 (stats.js).
export const LUCK_BY_RATING = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6 };
export function powerLevel(c) {
  const stats = STATS.reduce((s, st) => s + Math.max(0, GRADES.indexOf(c?.stats?.[st.id] ?? 'E')), 0);
  const synergies = synergyPower(c);
  const quirks = 0 - quirkPower(c) || 0;
  const score = Math.max(0, stats + synergies + quirks);
  const rating = GRADES[Math.max(0, Math.min(GRADES.length - 1, Math.round(score / STATS.length)))];
  return { score, parts: { stats, synergies, quirks }, rating, luck: LUCK_BY_RATING[rating] };
}

// A grade as a number (E 0 ... SS 6), and back.
export const gradeValue = (g) => GRADES.indexOf(g);
export const gradeOf = (v) => GRADES[Math.max(0, Math.min(GRADES.length - 1, Math.round(v)))];
// A character's overall grade: the average of their stats, rounded to the nearest grade.
export const overallValue = (c) => STATS.reduce((s, st) => s + gradeValue(c.stats[st.id]), 0) / STATS.length;
export const overallGrade = (c) => gradeOf(overallValue(c));
// Their best stat(s).
export const bestStats = (c) => {
  const top = Math.max(...STATS.map((st) => gradeValue(c.stats[st.id])));
  return STATS.filter((st) => gradeValue(c.stats[st.id]) === top);
};
