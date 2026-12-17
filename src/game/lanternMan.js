// The Lantern Man (designer, 2026-12-15): a ★ Mental Spirit, the marsh light of East Anglian folklore (Norfolk and
// the fens), cousin to the will-o'-the-wisp and the jack-o'-lantern. A standalone base monster, a plain Kill, and the
// Shade's opposite: the Shade is fought in the light, the Lantern Man is drawn to it. The question it asks: who
// carries the light?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A light seen bobbing over the marsh at night.            -> Phantom Lights, a new Observation (the strong clue).
//   2. It goes for anyone carrying a light (or whistling): one     -> Drawn to the Light: it comes for the investigators
//      man held a lantern out on a pole and it smashed it.            standing in light first, the nearest of them.
//   3. It leads travellers astray, into the bog.                  -> Lead Astray: Lure (everyone near is pulled to it).
//   4. Lie face-down in the mud and it passes over you.           -> Lie Low: tried and dropped (below).
//   5. It gutters out and is gone.                                -> Gutter Out: Retreat into the dark.
// Weak to Magic and silver (the legend gives no weakness; steered toward the elements the roster under-uses: §3.6).
// Its lair: an Unsettling Room (the marsh has no Lair card; the will-o'-the-wisp is "the light in the empty house" too).
//
// The designer's answers (2026-12-15):
//   1. Build it.
//   3. Lie Low: "experiment with the mechanic and see if it's actually useful and fun; include it if it's both" (it
//      wasn't useful: dropped, below).
//
// The rules:
//   Drawn to the Light   whoever it comes for (Pursue, its Attack's target, Lure's pull) is chosen among the
//                        investigators standing in a lit space (light.js litAt), if any; otherwise among everyone.
//                        Light still gives its usual +2 Defense and Movement, so the question is who carries the light:
//                        the team picks who stands in it (the toughest), and the rest keep to the dark.
//
// The Lie Low experiment (2026-12-15; the designer: "include it if it's both useful and fun"). The rule tried: on your
// turn, standing in the dark, lie face-down; your turn ends, and the Lantern Man passes you over until your next turn.
// Expert bots lay low when its blow was coming and they were too hurt to take it (about once a game). 160 games a cell,
// 4 players: all-D 137 wins with it, 136 without (deaths 0.8 a game against 0.9); all-C 158 and 159. It changed
// nothing, and games ran a round longer with more lost to the dawn: a skip-your-turn button, neither useful nor much
// fun. Dropped. Drawn to the Light does matter: with it switched off (CARD '{"lantern-man":{"drawnToLight":false}}')
// all-D won 118 of 160 (74%) against 137 (86%) with it, since it walks into the +2 Defense of whoever holds the light.
// A bot habit for it (at a fork, the hurt take the dark way and the fit the lit one) changed nothing (136 of 160), so
// the expert bots play it as they play any monster: their liking for light already does the work.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Mental; Lights Where No One Walks, A Doorway That Repeats, Drag Marks to the Water; Unsettling Room.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { litAt } from './light.js';

export const drawnToLight = (monster) => !!MONSTER_BY_ID[monster?.kind]?.drawnToLight;
// The investigators it will come for, out of `players`: those in light, if any stand in it.
export function lightPrey(state, board, monster, players) {
  if (!board || !drawnToLight(monster)) return players;
  const lit = players.filter((pl) => litAt(state, board, pl.pos));
  return lit.length ? lit : players;
}
