// Character stats in play: who a player is and what their grades do (docs/STATS_AND_CARDS_SPEC.md).
//
// Grade B is the game as it always played. Two kinds of effect:
//   - Badges on skills: the skill's one badged number moves by modifier × badges (equipmentPlay.js
//     scaledFx; the stat on each skill is cards/equipment.js STAT_OF).
//   - Mat rules: whole rules a stat changes, printed on the character's mat (below):
//       Speed       the turn's steps + modifier (never fewer than the Movement dice slotted);
//       Sleuthing   how far that investigator reveals markers (C 8, D 5, E 3 spaces; B and up: all);
//                   Investigate draws more Obols to keep the best (A 2 keep 1, S 3 keep 1, SS 3 keep 2);
//                   Evidence: at E the card is turned at random, S peeks at 1 face-down card first, SS at 2.
//     (Engineering is a badge: a door you nail or chain shut has more or less health.)
// Character stats off (config.stats false), or a player with no character: B in everything.
import { CHARACTER_BY_ID, GRADE_MOD } from './cards/characters.js';

export const statsOn = (state) => state?.config?.stats !== false;
export const characterOf = (state, pl) => (statsOn(state) && pl?.character ? CHARACTER_BY_ID[pl.character] ?? null : null);
// The player's grade in a stat ('B' without a character), and its modifier.
export const gradeIn = (state, pl, stat) => characterOf(state, pl)?.stats?.[stat] ?? 'B';
export const modIn = (state, pl, stat) => GRADE_MOD[gradeIn(state, pl, stat)] ?? 0;

// Speed: the turn's total steps, moved by the modifier, but never fewer than one per Movement die.
export function speedSteps(state, pl, total, diceCount) {
  const mod = modIn(state, pl, 'speed');
  return mod ? Math.max(diceCount, total + mod) : total;
}

// Sleuthing: how many spaces away (along the line of sight) this investigator reveals markers.
export const SIGHT_RANGE = { C: 8, D: 5, E: 3 };
export const sightRange = (state, pl) => SIGHT_RANGE[gradeIn(state, pl, 'sleuthing')] ?? Infinity;

// Sleuthing: Obols drawn when investigating, and how many of them are kept.
export const OBOL_DRAW = { A: { draw: 2, keep: 1 }, S: { draw: 3, keep: 1 }, SS: { draw: 3, keep: 2 } };
export const obolDraw = (state, pl) => OBOL_DRAW[gradeIn(state, pl, 'sleuthing')] ?? { draw: 1, keep: 1 };

// Sleuthing: turning over Evidence. random: the card is picked at random (E); peek: how many face-down
// cards the investigator sees first, privately (S 1, SS 2).
export function evidenceSkill(state, pl) {
  const g = gradeIn(state, pl, 'sleuthing');
  return { random: g === 'E', peek: g === 'SS' ? 2 : g === 'S' ? 1 : 0 };
}

// The mat's lines at a character's grades (the interface prints these: Team strip, character viewer).
export function matRules(character) {
  const g = (id) => character?.stats?.[id] ?? 'B';
  const mod = (id) => GRADE_MOD[g(id)] ?? 0;
  const sign = (n) => (n > 0 ? `+${n}` : `−${-n}`);
  const sp = mod('speed'), sl = g('sleuthing'), draw = OBOL_DRAW[sl];
  return {
    speed: sp ? `Moves ${sign(sp)} each turn` : 'Moves as rolled',
    sleuthing: [
      SIGHT_RANGE[sl] ? `Sight: ${SIGHT_RANGE[sl]} spaces` : 'Sight: as far as the board goes',
      draw ? `Investigate: draw ${draw.draw}, keep ${draw.keep}` : null,
      sl === 'E' ? 'Evidence: turned at random' : sl === 'S' ? 'Evidence: peek at 1 first' : sl === 'SS' ? 'Evidence: peek at 2 first' : null,
    ].filter(Boolean).join(' · '),
    engineering: mod('engineering') ? `Doors you shut: ${sign(mod('engineering') * 2)} health` : 'Doors you shut: as printed',
  };
}
