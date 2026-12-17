// The Pontianak (designer, 2026-12-15): a ★ Mental ghost of Malay folklore. A pure objective: no health. The question
// it asks: who lets her chase them, while someone else circles round behind her?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. The ghost of a woman who died in childbirth, haunting banana    -> Echoing Voices; her Lair an Unnaturally
//      groves; she hides in the dark of the trees.                        Dark Room.
//   2. Her cry is like a baby's: loud, she is far; soft, she is near.  -> (flavour: her abilities' names)
//   3. A sweet scent of frangipani, then the stench of rot.            -> a new Observation, Sickly Sweet Scent.
//   4. She tears at her victims with long nails.                       -> her attacks (Mental: the terror of her).
//   5. Drive an iron nail into the hole at the nape of her neck and    -> the objective: an iron nail from the Outdoor
//      she becomes a harmless woman again, until it's pulled out.         Store, driven in from behind her
//                                                                         (facing.js), with a free die of 4+.
//   6. She fixes on one victim.                                        -> Facing: she faces the one she hunts and
//                                                                         strikes only what is in front of her.
//
// The designer's answers (2026-12-15):
//   1. Build it.
//   2. Keep facing (shared with the Jiangshi, front and behind).
//   3. Driving the nail takes a free die of 4 or more.
//
// The rules live in facing.js (Facing, the seal) and on the card (`facing: 'behind'`, `seal`). Weak to iron only.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the notes above keep the clues as first designed):
//   Mental; Roots Overnight, Long Wet Hair, Blood Without a Wound; Unnaturally Dark Room.
export const PONTIANAK = 'pontianak';
