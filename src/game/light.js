// Light (docs/MOVEMENT_DEFENSE_SPEC.md §1; designer, 2026-12-08): "lit means where you stand right now".
// A cell is lit when the map's light on it reaches config.litThreshold, or a TOC Pillar of Light stands on it, or a
// light of the team's falls on it (lights.js: the torch, the lanterns, the flares...).
// Rules read it at the moment they are used: the Defense bonus, fear and Night Eyes when a hit lands (the
// defender's cell), the Movement bonus when Movement dice are committed (the mover's cell). Never "at the start of
// the turn".
import { pillarLights } from './tocSkills.js';
import { shrineLit } from './synergies.js';
import { lampLights } from './brews.js';
import { lightOn, shadowless } from './lights.js';

export function litAt(state, board, cell) {
  if (cell === undefined || cell === null || cell < 0) return false;
  if (lightOn(state, board, cell)) return true;   // the team's own lights (lights.js; the snuffed ones left out there)
  // Snuff the Lights (the Night Hag, hag.js): dark by her hand until the end of the next round.
  if (state?.snuff && state.round <= state.snuff.until && state.snuff.cells.includes(cell)) return false;
  if (pillarLights(state, cell)) return true;
  if (shrineLit(state, board, cell)) return true;   // a Wayside Shrine (synergies.js)
  if (lampLights(state, board, cell)) return true;   // Lamp Oil (brews.js)
  if (!board?.light) return false;
  return (board.light[cell] ?? 0) >= (state?.config?.litThreshold ?? 0.5);
}

// A player's light right now. With no board to hand (a hit resolved off the board, e.g. a survivor's escort hurt
// in rescue.js), the last light seen for them (pl.lit, refreshed whenever this is called with a board).
export function playerLit(state, board, pl) {
  if (!pl) return false;
  if (shadowless(state, pl)) return (pl.lit = false);   // the Borrowed Shadow has theirs (borrowed.js)
  if (!board?.light) return !!pl.lit || pillarLights(state, pl.pos);
  const lit = litAt(state, board, pl.pos);
  pl.lit = lit;
  return lit;
}
