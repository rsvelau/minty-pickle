// The Borrowed Shadow (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★★, Mental, one of the Shade's kindred, after
// Andersen's tale of the shadow that takes its owner's place. A plain Kill, no site needed.
//
// The rules (24 health, 2 dice; toughness 4: 6 in the dark, none in the light: `shadowBound`, shade.js):
//   A stolen shadow       it holds one at a time (monster.stole: the seat). Light does nothing for whoever lost theirs
//                         (lights.js shadowless): no Defense, no movement, no candle, no road flare.
//   Winning it back       a blow of the team's that gets through while it stands in the light. So does killing it.
//   Step Into Your Place  Pursue (6), Attack (4): through Defense, it takes their shadow (and lets go of the one it had).
//   Your Own Hand         holding a shadow, it doesn't move: the shadow strikes its owner's nearest teammate with the
//                         owner's best attack, from where the owner stands, at that attack's own range. The damage is what
//                         the card deals (the monster rolls a die for one that deals dice), 8 at most. A gun that needs
//                         reloading can't be copied. Holding none: Pursue (6), Attack (5).
//   Trade Places          it swaps spaces with the owner (the salt light and what holds it stop that). Holding none:
//                         Retreat (6) into the dark.
//
// The designer's answers (2026-12-27): build it as written; Your Own Hand deals 8 at most, so an upgraded weapon can't
// kill a teammate in one hit. No balance runs until the whole family is built.
// The numbers sit on the card. No DOM, no three.js.
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { cellRange } from './cards/injuries.js';
import { abilityAt, reachOf } from './equipmentPlay.js';

export const borrows = (monster) => !!MONSTER_BY_ID[monster?.kind]?.borrows;
// Whose shadow it holds (null: no one's, or they are gone).
export function ownerOf(state, monster) {
  if (!borrows(monster) || monster.stole === undefined || monster.stole === null) return null;
  const pl = state.players[monster.stole];
  return pl && !pl.dead && !pl.dying && !pl.escaped && pl.pos >= 0 ? pl : null;
}
export function steal(state, monster, pl) {
  if (!borrows(monster) || monster.stole === pl.seat) return null;
  const was = ownerOf(state, monster);
  monster.stole = pl.seat;
  return `The ${MONSTER_BY_ID[monster.kind].name} stands up wearing ${pl.name}’s shadow: light does nothing for them until it is won back.${was ? ` ${was.name} has theirs again.` : ''}`;
}
// A blow got through: in the light, the shadow goes home. The line for the log, or null.
export function winBack(state, monster) {
  if (!borrows(monster) || monster.shadow !== 'lit') return null;
  const pl = ownerOf(state, monster);
  delete monster.stole;
  return pl ? `${pl.name}’s shadow tears free and comes back to them` : null;
}

// What an attack deals in the shadow's hand: { dice, fixed }, and its average.
function worth(a) {
  const fx = a.fx, n = typeof fx.dmg === 'number' ? 0 : fx.dmg === 'sum' ? Math.max(1, Number(a.dice) || 1) : fx.dmg === 'face' ? fx.faceX ?? 1 : 1;
  const fixed = (typeof fx.dmg === 'number' ? fx.dmg : 0) + (fx.dmgShift ?? 0) + (fx.dmgPlus ?? 0);
  return { dmg: { dice: n, fixed }, mean: n * 3.5 + fixed };
}
// Your Own Hand: { owner, mate, name, kind, dmg } (mate null: their best attack can't reach anyone), or null (no shadow held).
export function ownHand(state, board, monster, pool) {
  const owner = ownerOf(state, monster);
  if (!owner) return null;
  const mate = pool.filter((p) => p !== owner && p.seat !== owner.seat)
    .sort((a, b) => cellRange(board.grid, owner.pos, a.pos) - cellRange(board.grid, owner.pos, b.pos) || a.seat - b.seat)[0];
  if (!mate) return { owner, mate: null };
  const d = cellRange(board.grid, owner.pos, mate.pos);
  let best = null;
  for (const item of owner.inventory.equipment) (EQUIPMENT_BY_ID[item.id]?.abilities ?? []).forEach((_, k) => {
    const a = abilityAt(item, k, { state, pl: owner });
    if (a?.fx?.dmg === undefined || a.fx.target !== 'monster') return;
    const { reach, min } = reachOf(state, a);
    if (d > reach || d < min) return;
    const w = worth(a);
    if (!best || w.mean > best.mean) best = { ...w, name: a.name, card: EQUIPMENT_BY_ID[item.id].name, kind: DAMAGE_KINDS[a.kind] ? a.kind : null };
  });
  return best ? { owner, mate, ...best } : { owner, mate: null };
}

// What the monster row shows.
export function borrowedStatus(state, monster) {
  if (!borrows(monster)) return '';
  const pl = ownerOf(state, monster);
  return pl ? `Wears ${pl.name}’s shadow` : 'Holds no shadow';
}
