// The Shade (designer, 2026-12-09): a ★ spirit, fodder for low-level teams in hunts and Incursions, and a future
// roaming spawn. A plain Kill with no sites or objective, so it works anywhere. Two mechanics, both about light:
//   Shadow-bound: in a dark space its toughness is SHADE_DARK higher; in a lit space it has none (light.js litAt:
//     the map's light, or a TOC Pillar of Light). Read where it stands at the moment a blow lands.
//   Slip Through Shadows: it teleports to the dark space nearest the nearest investigator and strikes
//     (monsterTurn.js teleport 'dark'); Fade retreats into the dark (retreat { dark: true }).
// Answers (designer, 2026-12-09, the draft as proposed): a Semi-Corporeal Spirit with health, so it can raid; +2 in
// the dark, 0 in the light; weak to Fire and Holy, immune to nothing; an Incursion raider; Cold Spot, Uncanny Shadows,
// Echoing Voices, an Uncovered Grave (two observations shared with the Shadow People: told apart by the Spiritual
// attack and the lair); a procedural figure until there's a Blender model.
//
// No DOM, no three.js. The light it stands in is kept on the monster (monster.shadow: 'lit' | 'dark') so that
// toughnessOf (equipmentPlay.js), which has no board to hand, can read it; refreshShades keeps it current after
// every action, after the monster moves, and just before a blow lands.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the notes above keep the clues as first designed):
//   Spiritual; A Shadow With No Owner, Frost That Won't Melt, Grave Soil Indoors; Uncovered Grave.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { litAt } from './light.js';
import { hidesBehind, readCover, coverNote } from './hidebehind.js';
import { isUmbra, readUmbra } from './umbra.js';
import { isLongDark, familyOf } from './longDark.js';

export const SHADE_DARK = 2;   // extra toughness in the dark

export const shadowBound = (monster) => !!MONSTER_BY_ID[monster?.kind]?.shadowBound;

// Note the light the monster stands in (no-op for any other monster). Returns 'lit' | 'dark' | null.
export function shadeLight(state, board, monster) {
  // The Night Hag ("only an old woman in the light", designer 2026-12-16): her
  // toughness drops by hag.lit while she stands on a lit space (hag.js).
  const lit = MONSTER_BY_ID[monster?.kind]?.hag?.lit;
  if (lit && board) monster.hagLit = litAt(state, board, monster.pos) ? lit : 0;
  if (hidesBehind(monster)) return readCover(state, board, monster);   // the Hidebehind: hidden, or caught in the open
  if (!shadowBound(monster) || !board) return null;
  if (isUmbra(monster)) return readUmbra(state, board, monster);   // the Umbra: 'used' to that light, too (umbra.js)
  if (isLongDark(monster)) monster.shield = familyOf(state, monster).length;   // the Long Dark: its family shields it (longDark.js)
  monster.shadow = litAt(state, board, monster.pos) ? 'lit' : 'dark';
  if (monster.shadow === 'lit' && MONSTER_BY_ID[monster.kind].twins) monster.litRound = state.round;   // the Twin Shades: lit at some point this round (twinShades.js)
  return monster.shadow;
}

export function refreshShades(state, board) {
  for (const m of state.monsters ?? []) shadeLight(state, board, m);
}

// Its toughness, given what toughnessOf works out from its card (null: not a Shade, leave it as it is).
export function shadeToughness(monster, base) {
  if (!monster?.shadow) return null;
  return monster.shadow === 'lit' ? 0 : base + SHADE_DARK;
}

// A line for the log when a blow lands on it.
const lightNote = (monster) => {
  const line = monster?.shadow === 'lit' ? 'it stands in the light: no toughness' : monster?.shadow === 'used' ? 'it is used to this light: its plain toughness'
    : monster?.shadow === 'dark' ? `it is shrouded in darkness: toughness +${SHADE_DARK}` : null;
  return line && monster.shield ? `${line}${monster.shadow === 'lit' ? ' of its own' : ''}, +${monster.shield} for its family` : line;
};
export const shadeNote = (monster) => coverNote(monster) ??
  (monster?.hagLit ? `she stands in the light, only an old woman: toughness −${monster.hagLit}` : lightNote(monster));
