// The Golem (designer, 2026-12-15): a ★★ Physical Construct of Jewish folklore (the Golem of Prague above all), a ★★
// raider. A plain Kill. The questions it asks: who does it hate, and who stands under it when it falls?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A giant shaped from river clay and woken by a ritual: the     -> Crumbled Clay; Esoteric Symbols (the shem);
//      name of God written on a slip in its mouth, or the word         its Lair an Occult Ritual.
//      emet ("truth") on its brow.
//   2. Rub out the first letter, the aleph, and emet becomes met      -> Emet (below): rub out letters with Arcane.
//      ("dead"): the clay is only clay again.
//   3. It follows its orders to the letter, and runs wild when left   -> Literal (below): it goes for whoever last
//      to itself; it is mindless and can't be reasoned with.            struck at it or touched its brow.
//   4. Erasing the letter, the rabbi was crushed under the falling   -> Topple (below): the last letter drops it on
//      clay (the Elijah of Chełm telling).                              the one who rubbed it out.
//   5. Clay: fire only bakes it harder; it is a thing of the word.   -> immune to fire, weak to Magic.
//   6. Slow, heavy, tireless.                                         -> short Pursues.
// Construct: a new trait (no mind: nothing to frighten, nothing that sees traps). No card uses it yet.
//
// The designer's answers (2026-12-15):
//   1. Build it, ★★, as pitched.
//   3. Rubbing out the letters is an Arcane test.
//   (Topple's reach wasn't answered. Claude's call: the falling clay lands on whoever rubbed out the last letter.)
//
// The rules:
//   Emet     on your turn, beside it (Close range), spend a free rolled die of at least your Arcane need (ERASE_NEED:
//            B 4+, each grade above one less, each grade below one more, never above 6): a letter is rubbed out.
//            Each letter takes `step` toughness off it for the rest of the night. Each investigator once a turn.
//   Literal  it hunts whoever last struck at it (any attack on it, blocked or not) or rubbed out a letter, while they
//            can be hunted; else the nearest, as usual.
//   Topple   the last letter (`letters`, 3): emet is met. The clay falls on the one who rubbed it out (`crush`
//            Physical damage, Defense as usual), it does nothing on its next turn, and it has no toughness left.
//
// The numbers sit on the card (`emet`), so CARD='{"golem":{"emet":{"step":3}}}' tries others in a playtest.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Physical; Wards Torn Down, Glass Broken Outward, Pavement Cracked Underfoot; Occult Ritual; the Clockwork Golem:
//   Physical; Wards Torn Down, Pavement Cracked Underfoot, Machinery Gone Wrong; Occult Ritual.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { gradeIn } from './stats.js';

// fallen: the toughness the clay keeps once it has fallen (balance lever, 2026-12-15).
export const EMET_DEFAULTS = { letters: 3, step: 2, crush: { dice: 2 }, fallen: 0 };
export const emetOf = (kind) => ({ ...EMET_DEFAULTS, ...(MONSTER_BY_ID[kind]?.emet ?? {}) });
export const hasEmet = (monster) => !!MONSTER_BY_ID[monster?.kind]?.emet;
export const literal = (monster) => !!MONSTER_BY_ID[monster?.kind]?.literal;

// The die it takes to rub out a letter, by Arcane grade.
export const ERASE_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const eraseNeed = (state, pl) => ERASE_NEED[gradeIn(state, pl, 'arcane')] ?? 4;

const alive = (state) => state.players.filter((pl) => !pl.dead && !pl.dying && !pl.escaped);

// A Golem beside `pl` with letters left, or null.
export function golemBeside(state, board, pl) {
  return (state.monsters ?? []).find((m) => hasEmet(m) && m.pos >= 0 && (m.letters ?? 0) < emetOf(m.kind).letters
    && cellRange(board.grid, pl.pos, m.pos) <= RANGE.close) ?? null;
}

// Topple (designer, 2026-12-15: "everyone"): the clay falls on everyone beside it, the eraser included.
export function underClay(state, board, monster) {
  return alive(state).filter((p) => p.pos >= 0 && cellRange(board.grid, p.pos, monster.pos) <= RANGE.close);
}

// Why `pl` can't rub out a letter now (with a free die `v`), or null.
export function eraseError(state, board, pl, v) {
  const m = golemBeside(state, board, pl);
  if (!m) return 'stand beside the Golem';
  if (pl.erasedTurn === state.turn) return 'one letter a turn';
  const need = eraseNeed(state, pl);
  if (v < need) return `rubbing out a letter takes a ${need}+ (Arcane)`;
  return null;
}

// Who it hunts: the one it holds a grudge against, if they can be hunted; else everyone (`all`).
export function literalPrey(monster, all) {
  if (!literal(monster) || monster.grudge === undefined || monster.grudge === null) return all;
  const t = all.find((pl) => pl.seat === monster.grudge);
  return t ? [t] : all;
}
// Someone struck at it: it hunts them now.
export function noteGrudge(monster, pl) { if (literal(monster) && pl) monster.grudge = pl.seat; }

// `pl` rubs out a letter. Returns { line, topple }: topple when that was the last letter (the caller drops the clay).
export function erase(state, monster, pl) {
  const e = emetOf(monster.kind);
  const name = MONSTER_BY_ID[monster.kind].name;
  monster.letters = (monster.letters ?? 0) + 1;
  pl.erasedTurn = state.turn;
  noteGrudge(monster, pl);
  const word = ['emet', 'met', 'et', 't'][Math.min(3, monster.letters)] ?? 'met';
  if (monster.letters >= e.letters) {
    const keep = Math.min(e.fallen ?? 0, Math.max(0, (monster.tough ?? 0) - (monster.toughLost ?? 0)));
    monster.toughLost = Math.max(0, (monster.tough ?? 0) - keep);
    monster.stunned = true;
    monster.toppled = true;
    return { topple: true, line: `${pl.name} rubs out the last letter on the ${name}'s brow: emet is met. The clay sags and falls on everyone beside it. ${keep ? `It keeps ${keep} toughness` : 'It has no toughness left'}, and it lies still through its next turn.` };
  }
  monster.toughLost = (monster.toughLost ?? 0) + e.step;
  return { topple: false, line: `${pl.name} rubs out a letter on the ${name}'s brow (${monster.letters} of ${e.letters}): ${e.step} toughness gone, and it turns on ${pl.name}.` };
}

// What the monster row shows.
export function golemStatus(state, monster) {
  if (!hasEmet(monster)) return '';
  const e = emetOf(monster.kind);
  const n = monster.letters ?? 0;
  const g = literal(monster) && monster.grudge !== undefined && monster.grudge !== null ? state.players[monster.grudge] : null;
  return `${n >= e.letters ? 'Met: the clay has fallen' : `Letters ${n}/${e.letters}`}${g && alive(state).includes(g) ? ` · hunts ${g.name}` : ''}`;
}
