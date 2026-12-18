// Character stats in play: who a player is and what their grades do (docs/STATS_AND_CARDS_SPEC.md).
//
// Grade B is the game as it always played. Two kinds of effect:
//   - Badges on skills: the skill's one badged number moves by modifier × badges (equipmentPlay.js
//     scaledFx; the stat on each skill is cards/equipment.js STAT_OF).
//   - Mat rules: whole rules a stat changes, printed on the character's mat (below):
//       Speed       the turn's steps + modifier (never fewer than the Movement dice slotted);
//       Sleuthing   how far that investigator reveals markers (C 8, D 5, E 3 spaces; B and up: all);
//                   Investigate draws more Obols to keep the best (A 2 keep 1, S 3 keep 1, SS 3 keep 1 seeing the
//                   Event and Equipment cards they would bring);
//                   Evidence: at E the card is turned at random; at S and SS turning a card also strikes
//                   1 or 2 monsters that can't be it off the team's Casebook (never the real one).
//     Engineering: its own ladder (cards/characters.js ENG_RANGE, ENG_POTENCY): Range eases Blueprints, Potency
//     moves the badged number on its inventions (door health ±2 a step).
// Character stats off (config.stats false), or a player with no character: B in everything.
import { CHARACTER_BY_ID, GRADES, GRADE_MOD, SPEED_MOD, DEFENSE_MOD, DEFENSE_STAT, ENG_RANGE, ENG_POTENCY, powerLevel } from './cards/characters.js';
export { SPEED_MOD, DEFENSE_MOD, DEFENSE_STAT };
import { playerHas } from './cards/quirks.js';
import { luckBonus } from './synergies.js';

export const statsOn = (state) => state?.config?.stats !== false;
// A player's character: the game's own copy (state.characters: a save carries its players' characters), else
// the lookup (cards/characters.js CHARACTER_BY_ID: the starters and the roster).
export const characterData = (state, id) => (id ? state?.characters?.[id] ?? CHARACTER_BY_ID[id] ?? null : null);
const rawCharacterOf = (state, pl) => (statsOn(state) && pl?.character ? characterData(state, pl.character) : null);
// Quirks that move a grade in play (cards/quirks.js): Heavy-Footed (Speed a grade lower), Old Wound (the same, for
// their first 5 turns), Light Traveller (Speed a
// grade lower carrying 3+ Equipment cards, higher carrying 1 or none), Dropout (Engineering E). The character's
// card keeps its printed grades; the game reads these.
function quirkGrades(ch, pl) {
  if (!ch || !pl?.quirks?.length) return ch;
  const step = (g, n) => GRADES[Math.max(0, Math.min(GRADES.length - 1, GRADES.indexOf(g ?? 'B') + n))];
  let speed = 0;
  if (playerHas(pl, 'heavy-footed')) speed--;
  if (playerHas(pl, 'old-wound') && (pl.turnsTaken ?? 0) <= 5) speed--;   // Old Wound: their first 5 turns
  if (playerHas(pl, 'light-traveller')) { const n = pl.inventory?.equipment?.length ?? 0; speed += n >= 3 ? -1 : n <= 1 ? 1 : 0; }
  const dropout = playerHas(pl, 'dropout');
  if (!speed && !dropout) return ch;
  return { ...ch, stats: { ...ch.stats, ...(speed ? { speed: step(ch.stats?.speed, speed) } : {}), ...(dropout ? { engineering: 'E' } : {}) } };
}
export const characterOf = (state, pl) => quirkGrades(rawCharacterOf(state, pl), pl);
// The player's grade in a stat ('B' without a character), and its modifier.
export const gradeIn = (state, pl, stat) => characterOf(state, pl)?.stats?.[stat] ?? 'B';
export const modIn = (state, pl, stat) => GRADE_MOD[gradeIn(state, pl, stat)] ?? 0;

// Luck: times a game this player may nudge one of their dice up or down by 1 (any die, for any skill,
// spells included). Set by the character's Power Level rating: E 0 … SS 6. No character, Character stats
// off, or Luck switched off (config.luck false): none.
export const luckPerGame = (state, pl) => {
  const ch = rawCharacterOf(state, pl);   // (the printed grades: a quirk's grade in play doesn't move Luck)
  return ch && state?.config?.luck !== false ? powerLevel(ch).luck + luckBonus(state, pl) : 0;   // (Pilgrimage: synergies.js)
};
export const luckLeft = (state, pl) => Math.max(0, luckPerGame(state, pl) - (pl?.luckUsed ?? 0));

// Speed (its own ladder, SPEED_MOD; designer, 2026-12-08): the turn's total steps, moved by the modifier, but never
// fewer than one per Movement die.
export const speedMod = (state, pl) => SPEED_MOD[gradeIn(state, pl, 'speed')] ?? 0;
export function speedSteps(state, pl, total, diceCount) {
  const mod = speedMod(state, pl);
  return mod ? Math.max(diceCount, total + mod) : total;
}

// Stat defense (DEFENSE_MOD; designer, 2026-12-08): what the grade of the stat behind this damage type adds to the
// Defense pool of each hit. { stat, grade, mod }, or null for an untyped hit.
export function statDefense(state, pl, type) {
  const stat = DEFENSE_STAT[type];
  if (!stat) return null;
  const grade = gradeIn(state, pl, stat);
  return { stat, grade, mod: DEFENSE_MOD[grade] ?? 0 };
}

// Sleuthing: how many spaces away (along the line of sight) this investigator reveals markers.
export const SIGHT_RANGE = { C: 8, D: 5, E: 3 };
export const sightRange = (state, pl) => SIGHT_RANGE[gradeIn(state, pl, 'sleuthing')] ?? Infinity;

// Sleuthing: Obols drawn when investigating, and how many of them are kept.
// SS (designer, 2026-12-03): as S, and before choosing they see the Event and Equipment card an Obol of that kind
// would bring (the top of each deck).
export const OBOL_DRAW = { A: { draw: 2, keep: 1 }, S: { draw: 3, keep: 1 }, SS: { draw: 3, keep: 1, peek: true } };
export const obolDraw = (state, pl) => OBOL_DRAW[gradeIn(state, pl, 'sleuthing')] ?? { draw: 1, keep: 1 };

// Sleuthing: turning over Evidence. random: the card is picked at random (E); ruleOut: how many other
// suspects the investigator also crosses off the Casebook for everyone (S 1, SS 2).
export function evidenceSkill(state, pl) {
  const g = gradeIn(state, pl, 'sleuthing');
  return { random: g === 'E', ruleOut: g === 'SS' ? 2 : g === 'S' ? 1 : 0 };
}

// Sleuthing: what a first meeting reads of a survivor (rescue.js SURVIVOR_READ).
export const SURVIVOR_READ_TEXT = {
  B: 'Survivors: reads their overall rank', A: 'Survivors: reads their rank and two best stats',
  S: 'Survivors: reads their rank and every stat', SS: 'Survivors: reads everything, quirks and synergies too',
};

// The mat's lines at a character's grades (the interface prints these: Team strip, character viewer).
export function matRules(character) {
  const g = (id) => character?.stats?.[id] ?? 'B';
  const sign = (n) => (n > 0 ? `+${n}` : `−${-n}`);
  const sp = SPEED_MOD[g('speed')] ?? 0, sl = g('sleuthing'), draw = OBOL_DRAW[sl];
  const dm = (t) => DEFENSE_MOD[g(DEFENSE_STAT[t])] ?? 0;
  return {
    speed: sp ? `Moves ${sign(sp)} each turn` : 'Moves as rolled',
    // Stat defense (designer, 2026-12-08): one entry per damage type.
    defense: `Defense: Physical ${dm('P') ? sign(dm('P')) : '0'} · Spiritual ${dm('S') ? sign(dm('S')) : '0'} · Mental ${dm('M') ? sign(dm('M')) : '0'}`,
    fighting: `Physical Defense ${dm('P') ? sign(dm('P')) : '±0'}`,
    faith: `Spiritual Defense ${dm('S') ? sign(dm('S')) : '±0'}`,
    arcane: `Mental Defense ${dm('M') ? sign(dm('M')) : '±0'}`,
    sleuthing: [
      SIGHT_RANGE[sl] ? `Sight: ${SIGHT_RANGE[sl]} spaces` : 'Sight: as far as the board goes',
      draw ? `Investigate: draw ${draw.draw}, keep ${draw.keep}${draw.peek ? ', seeing the Event and Equipment cards first' : ''}` : null,
      sl === 'E' ? 'Evidence: turned at random' : sl === 'S' ? 'Evidence: rules out 1 more suspect' : sl === 'SS' ? 'Evidence: rules out 2 more suspects' : null,
      SURVIVOR_READ_TEXT[sl] ?? null,
    ].filter(Boolean).join(' · '),
    engineering: (() => {
      const r = ENG_RANGE[g('engineering')] ?? 0, p = ENG_POTENCY[g('engineering')] ?? 0;
      return `Inventions: Range ${r ? sign(r) : '0'}, Potency ${p ? sign(p) : '0'}${r >= 2 ? ' · Counterweight takes 6 to 8' : ''}`;
    })(),
  };
}
