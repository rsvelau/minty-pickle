// Kuchisake-onna, the Slit-Mouthed Woman (designer, 2026-12-15): a ★★ Mental (★ until the Interest rework) onryō of Japanese folklore (an urban
// legend of the 1970s with older roots). A plain Kill whose counterplay is partly fetched from a site (the candy, at
// the Market), so not a raider (docs/MONSTER_DESIGN.md §1.19). The question it asks: how do you answer her?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A woman in a mask stops people alone at dusk and asks, "Am I  -> The Question (below), before every blow.
//      pretty?"
//   2. "No": she kills you with her scissors.                         -> No: she lets you go, insulted: Wrath, +1 on
//                                                                        every blow for the night.
//   3. "Yes": she takes off the mask, shows the mouth slit ear to     -> Her Interest: she follows the one she asked
//      ear, asks again, and follows you home.                            everywhere, each blow 1 harder than the last.
//   4. Answer "you're average" (or "so-so") and she is confused long  -> Average: a Faith test. Pass, and she is
//      enough for you to get away.                                       baffled: no blow, and her turn is over.
//   5. Throw her hard candy (bekko-ame) or fruit: she stops to pick   -> Bekko-ame: one bag, at the Market; thrown, it
//      it up.                                                             stops the blow and frees you of her.
//   6. She is impossibly fast: run, and she is in front of you again. -> Pursue 8; Right Behind You (face 6): she lands
//                                                                        beside her Interest.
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
// The rework (designer, 2026-12-15, "more impactful": Yes cost nothing, so the bots always said it):
//   - Once she takes an interest in you she sticks to you, doing more and more damage every turn; she still picks
//     the nearest when she has no one, and she is very fast (Pursue 8).
//   - No has a lasting impact too (Wrath), not more damage on that blow.
//   - Only the candy clears her Interest (Average doesn't); one bag in the whole game, named bekko-ame.
//   - The Interest bonus climbs to a cap of 10 (so a defender can't stall her with Defense dice forever: blocked
//     blows count too). Wrath caps at 3 (Claude's proposal, not refused).
//
// The rules:
//   Her Interest  with no Interest she hunts the nearest; the first one she asks becomes her Interest (her Smile).
//                 She hunts only them, wherever they are (if they can be hunted), and only they are asked. Each
//                 blow she aims at them is 1 harder than the last: +0, +1, +2... up to `cap` (10), blocked or not.
//                 It ends when they die, say No, or throw the bekko-ame; then the nearest again, from +0.
//   Wrath         +1 on every blow she strikes, at anyone, for the night, each time she is told No (up to
//                 `wrathCap`, 3).
//   Your answer   on your turn, choose what you will answer when she asks you (Skills): Yes, No, "You're
//                 average…", or (carrying it) throw the bekko-ame. It stays chosen (Yes to begin with).
//     Yes        the blow + her Interest bonus + Wrath; the bonus grows by 1.
//     No         the blow + her Interest bonus + Wrath; then she lets you go, and her Wrath grows by 1.
//     Average    a Faith test: a die of at least their need (FAITH_NEED: B 4+, a grade above one less, below one
//                more, never above 6). Pass: she is baffled: no blow, the rest of her turn is lost, and the bonus
//                doesn't grow (her Interest stays). Fail: as Yes. Never two rounds running (then it counts as Yes).
//     Bekko-ame  (one bag in the whole game, at the Market) she stoops to gather it: no blow, and she lets you go
//                with no Wrath. The bag is gone.
//
// The numbers sit on the card (`question`), so CARD='{"kuchisake-onna":{"question":{"cap":6}}}' tries others.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Mental; A Child's Shoe, Blood Without a Wound, Long Wet Hair; Bloodstained Room.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { gradeIn } from './stats.js';

export const QUESTION_DEFAULTS = { cap: 10, wrathCap: 3 };
export const questionOf = (kind) => ({ ...QUESTION_DEFAULTS, ...(MONSTER_BY_ID[kind]?.question ?? {}) });
export const asks = (monster) => !!MONSTER_BY_ID[monster?.kind]?.question;

export const ANSWERS = {
  yes: { label: 'Yes', text: 'The blow lands with her Interest bonus, and the bonus grows by 1. She stays on you.' },
  no: { label: 'No', text: 'The blow lands with her Interest bonus; then she lets you go, insulted: +1 Wrath (every blow, at anyone, for the night).' },
  average: { label: '“You’re average…”', text: 'A Faith test. Pass: she is baffled: no blow, her turn is lost, the bonus doesn’t grow (not two rounds running). Fail: as Yes.' },
  candy: { label: 'Throw the bekko-ame', text: 'She stoops to gather it: no blow, and she lets you go with no Wrath. The only bag is gone.' },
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

// Her Interest, while they live: { seat, bonus }, or null.
export function interestOf(state, monster) {
  const i = monster?.interest;
  if (!i) return null;
  const pl = state.players[i.seat];
  if (!pl || pl.dead || pl.escaped) { delete monster.interest; return null; }
  return i;
}
export const wrathOf = (monster) => monster?.wrath ?? 0;
// What her next blow at `pl` adds (her Interest bonus if they are it, and Wrath).
export function blowBonus(state, monster, pl) {
  const i = interestOf(state, monster);
  return wrathOf(monster) + (i && (!pl || i.seat === pl.seat) ? i.bonus : 0);
}

// Why `pl` can't choose `key` now, or null.
export function answerError(state, pl, key) {
  if (!ANSWERS[key]) return 'no such answer';
  if (!questionLive(state)) return 'no one is asking';
  if (key === 'candy' && !hasCandy(pl)) return 'carry the bekko-ame (the Market)';
  if (answerOf(pl) === key) return 'that is your answer already';
  return null;
}
export function setAnswer(state, pl, key) {
  pl.answer = key;
  return `${pl.name} will answer: ${ANSWERS[key].label}.`;
}

// Who she hunts: her Interest, if they can be hunted; else everyone (`all`: the nearest).
export function questionPrey(state, monster, all) {
  const i = asks(monster) ? interestOf(state, monster) : null;
  const t = i && all.find((pl) => pl.seat === i.seat);
  return t ? [t] : all;
}

// She strikes at `pl`. `roll` gives one die. Returns { skip, bonus, endTurn, line } (line '' when she doesn't ask).
export function ask(state, monster, pl, roll) {
  const q = questionOf(monster.kind);
  const name = MONSTER_BY_ID[monster.kind].name;
  const wrath = wrathOf(monster);
  let i = interestOf(state, monster);
  let pre = '';
  if (!i) {
    i = monster.interest = { seat: pl.seat, bonus: 0 };
    pre = `The ${name} takes an interest in ${pl.name}. `;
  } else if (i.seat !== pl.seat) {
    // Someone else in the way: no question, just the blow (and her Wrath).
    return { skip: false, bonus: wrath, endTurn: false, line: '' };
  }
  pre += `"Am I pretty?" she asks ${pl.name}.`;
  const a = answerOf(pl);
  if (a === 'candy') {
    pl.carry.splice(pl.carry.findIndex((c) => c.item === 'candy'), 1);
    if (pl.answer === 'candy') pl.answer = 'yes';
    delete monster.interest;
    return { skip: true, bonus: 0, endTurn: false, line: `${pre} ${pl.name} throws the bekko-ame at her feet, and she stoops to gather every amber piece: no blow, and she lets ${pl.name} go.` };
  }
  if (a === 'average' && monster.baffledRound === state.round - 1) {
    return yes(i, q, wrath, `${pre} "You're… average." She won't be fooled twice running: she takes it for a Yes.`);
  }
  if (a === 'average') {
    const need = faithNeed(state, pl);
    const v = roll();
    if (v >= need) {
      monster.baffledRound = state.round;
      return { skip: true, bonus: 0, endTurn: true, line: `${pre} "You're… average." Faith ${v} (needs ${need}+): she stops, baffled, and the rest of her turn is lost.` };
    }
    return yes(i, q, wrath, `${pre} "You're… average." Faith ${v} (needs ${need}+): she hears a Yes.`);
  }
  if (a === 'no') {
    const bonus = i.bonus + wrath;
    delete monster.interest;
    monster.wrath = Math.min(q.wrathCap, wrath + 1);
    return { skip: false, bonus, endTurn: false, line: `${pre} ${pl.name} says No.${bonus ? ` The blow lands ${bonus} harder;` : ''} she lets ${pl.name} go, insulted: Wrath ${monster.wrath}.` };
  }
  return yes(i, q, wrath, `${pre} ${pl.name} says Yes.${i.bonus ? '' : ' She tears off her mask: “Even like this?”'}`);
}
function yes(i, q, wrath, line) {
  const bonus = i.bonus + wrath;
  i.bonus = Math.min(q.cap, i.bonus + 1);
  return { skip: false, bonus, endTurn: false, line: `${line}${bonus ? ` The blow lands ${bonus} harder.` : ''} Her next: +${i.bonus}.` };
}

// What the monster row shows.
export function kuchisakeStatus(state, monster) {
  if (!asks(monster)) return '';
  const i = interestOf(state, monster);
  const t = i ? state.players[i.seat] : null;
  const w = wrathOf(monster);
  return `"Am I pretty?"${t ? ` · Interest: ${t.name} +${i.bonus}` : ''}${w ? ` · Wrath +${w}` : ''}${monster.baffledRound === state.round - 1 || monster.baffledRound === state.round ? ' · no more "average"' : ''}`;
}
