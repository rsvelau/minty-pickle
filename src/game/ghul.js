// The Ghūl (designer, 2026-12-15): a ★★ Mental shapeshifter of Arabian folklore, a ★★ raider. A plain Kill; one
// mechanic. The question it asks: who strikes this round?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A shapeshifter of the desert and of ruins that calls travellers  -> Calling by Name (Lure).
//      by name and leads them astray.
//   2. It eats the dead; it haunts graveyards.                          -> Withered Remains; Among the Ruins (it slips
//                                                                          away into the dark).
//   3. Its donkey's hooves give it away, whatever shape it wears.        -> Odd Tracks (hooves).
//   4. Strike it only once: a second blow brings it back to life.        -> One Blow (below).
//   5. Fear of it.                                                       -> Lingering Terror; its attacks are Mental.
//
// The designer's answers (2026-12-15):
//   1. Build it.
//   5. One Blow counts the first blow that deals damage (one stopped by its toughness doesn't use it up). No healing on
//      later blows: in multiplayer games a griefer could undo the team's work on purpose.
//
// The rules:
//   One Blow   each round, only the first blow that gets through its toughness wounds it. Every blow after that, until
//              the next round, does nothing to its health (its weakness track still counts: a weakness hit isn't a
//              wound). The rounds are the board's (state.round): the team's turns and then the monster's.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Mental; Bones Picked Clean, Coffin Under the Floorboards, A Burn That Didn't Spread; Lightless Room.
import { MONSTER_BY_ID } from './cards/monsters.js';

export const oneBlow = (monster) => !!MONSTER_BY_ID[monster?.kind]?.oneBlow;
// Has it already been wounded this round?
export const woundedThisRound = (state, monster) => oneBlow(monster) && monster.woundRound === state.round;
// A wound got through: no more this round.
export function noteWound(state, monster) { if (oneBlow(monster)) monster.woundRound = state.round; }
// What the monster row shows.
export const ghulStatus = (state, monster) => (!oneBlow(monster) ? '' : woundedThisRound(state, monster) ? 'Struck this round: no more wounds till the next' : 'One Blow: the first wound this round counts');
