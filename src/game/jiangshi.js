// The Jiangshi (designer, 2026-12-15): a ★★ Physical revenant of Chinese folklore, the hopping corpse. A pure
// objective: no health. The question it asks: who moves? A runner draws it; the one with the talisman waits, still, in
// its path.
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A stiff corpse that hops with its arms held out.               -> Odd Tracks (two feet together); its figure.
//   2. It can't see: it finds the living by their breath, and people  -> Breath (below).
//      held their breath to hide from it.
//   3. A Taoist priest's talisman of yellow paper, stuck to its        -> the objective: yellow paper from the Curio
//      forehead, stops it dead.                                           Shop, written at the Church, stuck on from in
//                                                                         front (facing.js).
//   4. It fears mirrors, peach wood, a rooster's crow.                 -> (not used)
//   5. It drains the living of their qi.                               -> its attacks (Physical).
//   6. It hops in straight lines.                                      -> (not used: it moves as any monster; a third
//                                                                         mechanic, and a costly one)
//
// The designer's answers (2026-12-15):
//   1. Build it.
//   2. Keep facing on both (the Pontianak's weak spot behind her, its talisman in front).
//   4. Breath: any step counts as moving.
//   (3. was the Pontianak's nail: a free die of 4+. The talisman takes a 5+: built with a 4+ it played as a ★ (all-D
//   78%, all-C 83%, 40 games); with a 5+, D 65%, C 75%, B 88%; with a 6+, B 68%.)
//
// The rules:
//   Breath     each round it hunts only the investigators who moved on their turn (took a step of their own, any
//              step: pulled or carried doesn't count). Anyone who stood still is invisible to it: it neither goes for
//              them nor strikes them, so long as someone else moved. If no one moved, it hears everyone: you can't
//              all hold your breath (a call made in building it, 2026-12-15: else a team that has fetched the
//              talisman before midnight stands still until it can be stuck on, and the Jiangshi never acts). So each
//              round someone must move, to draw it.
//   Facing     it faces the one it hunts (facing.js); the talisman goes on from the space directly in front of it.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Physical; Esoteric Symbols, Mirrors Turned to the Wall, Coffin Under the Floorboards; Impossible Labyrinth.
import { MONSTER_BY_ID } from './cards/monsters.js';

export const breathes = (monster) => !!MONSTER_BY_ID[monster?.kind]?.breath;
// Who it can find: those who moved this round (pl.movedRound, set by every step of their own: rules.js takeStep).
// No one moved: everyone (you can't all hold your breath).
export function breathPrey(state, players) {
  const heard = players.filter((pl) => pl.movedRound === state.round);
  return heard.length ? heard : players;
}
// Did `pl` move this round?
export const moved = (state, pl) => pl.movedRound === state.round;
