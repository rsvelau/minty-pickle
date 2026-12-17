// The Manananggal (designer, 2026-12-15): a ★★ Physical aswang of Philippine folklore. A plain Kill whose counterplay
// sends the team to her Lair (the hybrid the win-condition mix leaves room for, docs/MONSTER_DESIGN.md §3.5), so not a
// raider (§1.19). The question it asks: split up, or stay together?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. By day a beautiful woman; at night she severs her upper body   -> the Legs (below): at her Lair from the moment
//      at the waist and flies off on bat wings. The legs stay              she rises; Leathery Wingbeats.
//      standing where she left them, somewhere hidden.                     Her Lair a Hidden Cavern.
//   2. She flies: over roofs and walls.                               -> Wings: she moves over walls, doors and
//                                                                        buildings (as a ghost walks); salt still stops
//                                                                        her.
//   3. She hunts the sleeping, alone, through the roof, with a long  -> Through the Thatch (faces 4-5): she goes for
//      tongue; the pregnant above all.                                    an investigator alone indoors.
//   4. Salt, ash or garlic on the abandoned legs: she can't rejoin    -> Salt the Legs (below): blows of salt or fire
//      them, and dies at sunrise.                                         build up on them. Ruined, she can't rejoin.
//   5. She must be back in her legs before dawn.                      -> Rejoin (face 6): she flies home and heals.
//   6. She guards her secret.                                         -> Guard: anyone beside her legs is hunted first.
//   7. Blood: her victims are drained.                                -> Pooling Blood, Signs of Distress; Physical.
//
// The designer's answers (2026-12-15):
//   1. Build it, ★★.
//   2. "This mechanic [salted legs: she dies 3 rounds later] seems to make the fight too easy. Also, shouldn't strikes
//      with the weakness weapons build up that element rather than discarding?" So: no discard, no win by salting.
//      Blows with her weakness elements (salt, fire) struck at the legs build up on them; ruined legs take away her
//      way to heal and some of her toughness, and she must still be killed. (Departure from the legend: she doesn't
//      die at sunrise; the night is won by the Kill, §1.6.)
//
// The rules:
//   The Legs   at her Lair from the moment she rises. Any Equipment blow of salt or fire with the legs in its reach
//              can be struck at them instead of at her (`build` such blows ruin them: 3). Damage doesn't matter: each
//              blow is one more of the element, built up on them.
//   Guard      while her legs aren't ruined and anyone stands beside them (Close range), she hunts only those.
//   Rejoin     face 6: she flies home to her legs (to the Lair) and heals `heal` (the card's Heal).
//   Ruined     she can't rejoin: −`ruinedTough` toughness for the rest of the night; her face 6 becomes Stranded
//              (a frenzy: Pursue and Attack); Guard is over.
//   Thatch     faces 4-5, "Through the Thatch (8)": the nearest investigator alone indoors (no teammate within
//              `lone`, 2 spaces) she can reach within 8: to them, and the Attack after it falls on them. No one alone
//              indoors in reach: she pursues the nearest, as usual.
//
// The numbers sit on the card (`legs`), so CARD='{"manananggal":{"legs":{"build":4}}}' tries others in a playtest.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Physical; A Hollow Shape, Torn Open From the Sky Side, Blood Without a Wound; Hidden Cavern.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';

export const LEGS_DEFAULTS = { build: 3, ruinedTough: 2, lone: 2, kinds: ['salt', 'fire'], stranded: 'Pursue (8) and Attack (die + 2)' };
export const legsOf = (kind) => ({ ...LEGS_DEFAULTS, ...(MONSTER_BY_ID[kind]?.legs ?? {}) });
export const hasLegs = (monster) => !!MONSTER_BY_ID[monster?.kind]?.legs;
export const flies = (kind) => !!MONSTER_BY_ID[kind]?.flies;
export const legsStanding = (monster) => hasLegs(monster) && !!monster.legs && !monster.legs.ruined;
const alive = (state) => state.players.filter((pl) => !pl.dead && !pl.dying && !pl.escaped);

// Her legs stand at the Lair (`cell`) from the moment she rises.
export function standLegs(monster, cell) {
  if (hasLegs(monster) && cell >= 0) monster.legs = { cell, built: 0, ruined: false };
}

// The legs as an Equipment target (equipmentPlay.js targetsFor): for a salt or fire blow, in reach.
export function legsTargets(state, board, pl, ability, reach, min) {
  if (ability.fx?.dmg === undefined) return [];
  const out = [];
  for (const m of state.monsters ?? []) {
    if (!legsStanding(m) || !legsOf(m.kind).kinds.includes(ability.kind)) continue;
    const d = cellRange(board.grid, pl.pos, m.legs.cell);
    if (d > reach || d < min) continue;
    out.push({ legs: m.id, name: `Her legs (${m.legs.built}/${legsOf(m.kind).build} ${legsOf(m.kind).kinds.map((k) => k[0].toUpperCase() + k.slice(1)).join(' or ')})` });
  }
  return out;
}

// A salt or fire blow struck at the legs: one more built up. A line for the log; `ruined` when that was the last.
export function strikeLegs(state, monster, kind, ctx, events) {
  const l = legsOf(monster.kind);
  const name = MONSTER_BY_ID[monster.kind].name;
  monster.legs.built += 1;
  const what = kind === 'fire' ? 'ash' : kind;
  if (monster.legs.built < l.build) {
    events?.push({ type: 'objStep', cell: monster.legs.cell, text: `Legs ${monster.legs.built}/${l.build}` });
    return `${what} builds up on the ${name}'s legs (${monster.legs.built} of ${l.build})`;
  }
  monster.legs.ruined = true;
  monster.toughLost = (monster.toughLost ?? 0) + l.ruinedTough;
  events?.push({ type: 'objStep', cell: monster.legs.cell, text: 'Her legs are ruined' });
  ctx?.log?.(state, `The ${name}'s legs are crusted with ${what}: she can never rejoin them. She shrieks somewhere overhead: −${l.ruinedTough} toughness, and no more healing.`);
  return `${what} ruins the ${name}'s legs (${l.build} of ${l.build})`;
}

// Guard: those beside her standing legs, if any; else everyone (`all`).
export function guardPrey(state, board, monster, all) {
  if (!legsStanding(monster) || !board) return all;
  const near = all.filter((pl) => cellRange(board.grid, pl.pos, monster.legs.cell) <= RANGE.close);
  return near.length ? near : all;
}

// Through the Thatch: the nearest investigator alone indoors among `prey` whose space she can reach within n steps,
// by `field`. { pl, d, path } or null.
export function thatchTarget(state, board, kind, prey, field, n) {
  const { lone } = legsOf(kind);
  let best = null;
  for (const pl of prey) {
    if (board.grid.cells[pl.pos]?.area !== 'indoor') continue;
    if (alive(state).some((o) => o !== pl && cellRange(board.grid, o.pos, pl.pos) <= lone)) continue;
    const d = field.dist[pl.pos];
    if (d < 0 || d > n + 1) continue;
    if (!best || d < best.d) best = { pl, d, path: field.path(pl.pos) };
  }
  return best;
}

// Her face 6 once the legs are ruined: Stranded instead of Rejoin. The ability to play ({ name, text }), or null.
export function strandedAbility(monster, a) {
  if (!hasLegs(monster) || !monster.legs?.ruined || a?.name !== 'Rejoin') return null;
  return { name: 'Stranded', text: legsOf(monster.kind).stranded };
}

// What the monster row shows.
export function legsStatus(monster) {
  if (!hasLegs(monster) || !monster.legs) return '';
  const l = legsOf(monster.kind);
  return monster.legs.ruined ? 'Legs ruined: she can’t rejoin' : `Legs ${monster.legs.built}/${l.build}`;
}
