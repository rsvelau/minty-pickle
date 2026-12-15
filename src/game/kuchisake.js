// Kuchisake-onna, the Slit-Mouthed Woman (designer, 2026-12-15): a ★ Mental onryō of Japanese folklore (an urban
// legend of the 1970s with older roots). A plain Kill whose counterplay is partly fetched from a site (the candy, at
// the Market), so not a raider (docs/MONSTER_DESIGN.md §1.19). The question it asks: how do you answer her?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A woman in a mask stops people alone at dusk and asks, "Am I  -> The Question (below), before every blow.
//      pretty?"
//   2. "No": she kills you with her scissors.                         -> No: the blow lands 2 harder.
//   3. "Yes": she takes off the mask, shows the mouth slit ear to     -> Yes: the blow lands as rolled, and she follows
//      ear, asks again, and follows you home.                            you: she hunts you through her next turn.
//   4. Answer "you're average" (or "so-so") and she is confused long  -> Average: a Faith test. Pass, and she is
//      enough for you to get away.                                       baffled: no blow, and her turn is over.
//   5. Throw her hard candy (bekko-ame) or fruit: she stops to pick   -> Candy: fetched at the Market; thrown, it stops
//      it up.                                                             the blow.
//   6. She is impossibly fast: run, and she is in front of you again. -> Right Behind You (face 6): she lands beside the
//                                                                        nearest of you.
//   7. Her scissors; the mask; the terror she leaves.                 -> Discarded Mask; Lingering Terror; Echoing Voices
//                                                                        (her question, asked again and again).
//   8. Pomade, said three times, drives her off.                      -> (not used: no element fits). She is weak to
//                                                                        silver and Magic: a departure, to spread the
//                                                                        elements (§3.6).
//
// The designer's answers (2026-12-15):
//   1. Build it, ★, as pitched.
//   4. Implement the candy, and make her stats pretty aggressive for her star level. (The bots answer by their Faith
//      grade: Claude's proposal, not refused.)
//
// The rules:
//   Your answer  on your turn, choose what you will answer when she asks you (Skills): Yes, No, or "You're average…";
//                or, carrying candy, throw the candy. It stays chosen until you change it (Yes to begin with). Everyone
//                sees it.
//   The Question before each of her Attacks on one investigator, she asks; their answer decides the blow:
//     Yes        the blow as rolled, and she hunts them through her next turn (whoever else is nearer).
//     No         the blow + `no` (2), and she stops hunting them.
//     Average    a Faith test: a die of at least their need (FAITH_NEED: B 4+, a grade above one less, below one
//                more, never above 6). Pass: she is baffled: no blow, and the rest of her turn is lost. Fail: as No.
//                She won't be baffled two turns running: the turn after, Average counts as Yes.
//     Candy      (one bag at a time, from the Market) she stops to gather it up: no blow; the bag is gone. Nothing else
//                of her turn is lost.
//   (Her area and other attacks don't ask: she has none on her card.)
//
// The numbers sit on the card (`question`), so CARD='{"kuchisake-onna":{"question":{"no":3}}}' tries others.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { gradeIn } from './stats.js';

export const QUESTION_DEFAULTS = { no: 2 };
export const questionOf = (kind) => ({ ...QUESTION_DEFAULTS, ...(MONSTER_BY_ID[kind]?.question ?? {}) });
export const asks = (monster) => !!MONSTER_BY_ID[monster?.kind]?.question;

export const ANSWERS = {
  yes: { label: 'Yes', text: 'The blow lands as rolled, and she hunts you through her next turn.' },
  no: { label: 'No', text: 'The blow lands 2 harder, and she stops hunting you.' },
  average: { label: '“You’re average…”', text: 'A Faith test. Pass: she is baffled, no blow, and the rest of her turn is lost (not two turns running). Fail: as No.' },
  candy: { label: 'Throw the candy', text: 'She stops to gather it: no blow. Your bag of candy is gone.' },
};
export const ANSWER_KEYS = ['yes', 'no', 'average', 'candy'];

// The die it takes to say "average" and be believed, by Faith grade.
export const FAITH_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const faithNeed = (state, pl) => FAITH_NEED[gradeIn(state, pl, 'faith')] ?? 4;

export const hasCandy = (pl) => (pl.carry ?? []).some((c) => c.item === 'candy');
// What `pl` will answer (Yes until they choose; candy only while they carry it).
export const answerOf = (pl) => (pl.answer === 'candy' && !hasCandy(pl) ? 'yes' : pl.answer ?? 'yes');

// Is anyone on the board one she asks?
export const questionLive = (state) => (state.monsters ?? []).some((m) => asks(m) && m.pos >= 0);

// Why `pl` can't choose `key` now, or null.
export function answerError(state, pl, key) {
  if (!ANSWERS[key]) return 'no such answer';
  if (!questionLive(state)) return 'no one is asking';
  if (key === 'candy' && !hasCandy(pl)) return 'carry a bag of candy (the Market)';
  if (answerOf(pl) === key) return 'that is your answer already';
  return null;
}
export function setAnswer(state, pl, key) {
  pl.answer = key;
  return `${pl.name} will answer: ${ANSWERS[key].label}.`;
}

// Who she hunts: the one who said Yes, through her next turn, if they can be hunted; else everyone (`all`).
export function questionPrey(state, monster, all) {
  const f = monster?.fixed;
  if (!asks(monster) || !f || state.round > f.until) return all;
  const t = all.find((pl) => pl.seat === f.seat);
  return t ? [t] : all;
}

// She asks `pl` before a blow. `roll` gives one die. Returns { skip, bonus, endTurn, line }.
export function ask(state, monster, pl, roll) {
  const q = questionOf(monster.kind);
  const name = MONSTER_BY_ID[monster.kind].name;
  let a = answerOf(pl);
  const pre = `"Am I pretty?" the ${name} asks ${pl.name}.`;
  if (a === 'candy') {
    const k = pl.carry.findIndex((c) => c.item === 'candy');
    pl.carry.splice(k, 1);
    if (pl.answer === 'candy') pl.answer = 'yes';
    return { skip: true, bonus: 0, endTurn: false, line: `${pre} ${pl.name} throws a bag of hard candy at her feet, and she stoops to gather every piece: no blow.` };
  }
  if (a === 'average' && monster.baffledRound === state.round - 1) {
    a = 'yes';
    return { ...yes(state, monster, pl), line: `${pre} "You're… average." She won't be fooled twice running: she takes it for a Yes, and tears off her mask. ${pl.name} is hers through her next turn.` };
  }
  if (a === 'average') {
    const need = faithNeed(state, pl);
    const v = roll();
    if (v >= need) {
      monster.baffledRound = state.round;
      return { skip: true, bonus: 0, endTurn: true, line: `${pre} "You're… average." Faith ${v} (needs ${need}+): she stops, baffled, and the rest of her turn is lost.` };
    }
    return { ...no(monster, pl, q), line: `${pre} "You're… average." Faith ${v} (needs ${need}+): she hears a No. The blow lands ${q.no} harder.` };
  }
  if (a === 'no') return { ...no(monster, pl, q), line: `${pre} ${pl.name} says No. The blow lands ${q.no} harder.` };
  return { ...yes(state, monster, pl), line: `${pre} ${pl.name} says Yes. She tears off her mask, and ${pl.name} is hers through her next turn.` };
}
function yes(state, monster, pl) {
  monster.fixed = { seat: pl.seat, until: state.round + 1 };
  return { skip: false, bonus: 0, endTurn: false };
}
function no(monster, pl, q) {
  if (monster.fixed?.seat === pl.seat) delete monster.fixed;
  return { skip: false, bonus: q.no, endTurn: false };
}

// What the monster row shows.
export function kuchisakeStatus(state, monster) {
  if (!asks(monster)) return '';
  const f = monster.fixed;
  const t = f && state.round <= f.until ? state.players[f.seat] : null;
  return `"Am I pretty?"${t && !t.dead ? ` · hunts ${t.name}` : ''}${monster.baffledRound === state.round - 1 || monster.baffledRound === state.round ? ' · no more "average"' : ''}`;
}
