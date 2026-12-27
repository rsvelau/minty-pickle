// The team's lights (designer, 2026-12-27): the eight light-source Equipment cards really light the board, and each
// has one use no other light has. They replaced the skills that made a die better (Torchlight, the Illuminates).
//
//   beam     Powerful Flashlight, Spotlight        a straight line of 6 spaces   attacks on a monster in it ignore 1 toughness
//   glare    Powerful Flashlight, Blind            the monster's space           (its damage dice count 3 at most: capDie)
//   torch    Makeshift Torch, Hold It Back         radius 1, carried             a space in it costs a monster 2 more to enter
//   lantern  Kerosene Lantern, Set It Down         radius 2, set down, 2 rounds  the first search in it each round draws 1 more Obol
//   candle   Blessed Votive Candle, Keep the Flame radius 1, carried             +2 Defense against Mental and Spiritual hits;
//                                                                                nothing puts it out
//   skull    Bronze Skull Lantern, Ominous Ill.    your space, carried           the monster comes for you first, if it can reach you
//   salt     Glowing Salt Lamp, Salt Glow          radius 2, set down, 2 rounds  no monster teleports into or out of it
//   flare    Flare Gun, Illuminate                 radius 3, outdoors within 10  Mid attacks hit a monster in it from any distance in sight
//   signal   Flare Gun, Signal                     radius 3 round the van        (a survivor runs for it: rescue.js)
//   road     Road Flare, Mark the Way              radius 1, thrown up to 5      stepping into it: +2 steps, once a turn
//
// Lit means what it always has (light.js litAt). Walls and shut doors stop the light (sight.js canSee). The Night Hag's
// Snuff the Lights puts out every one but the candle, light and use both; a Power Outage puts out none (none is on the
// mains). Two lights of a kind over a space count once.
//
// state.lights: [{ kind, seat, until (the last round it burns), turn (true: only until its holder's next turn),
//   cells, at (a light that stays where it is: its spaces, and the one it burns on, -1 for a beam) | r (one that is carried: round its holder) }]. No DOM, no three.js.
import { cellRange } from './cards/injuries.js';
import { canSee } from './sight.js';

export const BEAM_PIERCE = 1;     // toughness ignored in the beam
export const TORCH_DRAG = 2;      // more movement for a monster to enter a space in the torch's light
export const LANTERN_DRAW = 1;    // more Obols drawn by the first search in the lantern's light each round
export const CANDLE_DEFENSE = 2;  // against Mental and Spiritual hits
export const FLARE_STEPS = 2;     // stepping into a road flare's light

const snuffed = (state, cell) => !!state.snuff && state.round <= state.snuff.until && state.snuff.cells.includes(cell);
const burning = (state, l) => state.round <= l.until && (l.cells || (state.players[l.seat] && !state.players[l.seat].dead && state.players[l.seat].pos >= 0));

// Does this light fall on this space right now?
export function lightCovers(state, board, l, cell) {
  if (cell === undefined || cell === null || cell < 0 || !burning(state, l)) return false;
  if (l.kind !== 'candle' && snuffed(state, cell)) return false;
  if (l.cells) return l.cells.includes(cell);
  const at = state.players[l.seat].pos;
  if (at === cell) return true;
  return !!board?.grid && cellRange(board.grid, at, cell) <= l.r && canSee(board.grid, at, cell);
}
// The light of a kind (any kind: null) on this space, or null.
export const lightOn = (state, board, cell, kind = null) => (state?.lights ?? []).find((l) => (!kind || l.kind === kind) && lightCovers(state, board, l, cell)) ?? null;
// Every space a light falls on (the board's drawing: play/play.js).
export function lightCells(state, board, l) {
  const out = [];
  board.grid.cells.forEach((c, i) => { if (c.walkable && lightCovers(state, board, l, i)) out.push(i); });
  return out;
}

// The Borrowed Shadow (borrowed.js) holds this one's shadow: light does nothing for them.
export const shadowless = (state, pl) => !!pl && !!state?.monsters?.some((m) => m.stole === pl.seat);

// --- Where one can be put -----------------------------------------------------------------------------------------
const WAYS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
// The beam's line from `from`, each of the 8 ways: up to n spaces, as far as the light gets.
export function beamLines(grid, from, n) {
  const { x, y } = grid.coords(from);
  return WAYS.map(([dx, dy]) => {
    const cells = [];
    for (let k = 1; k <= n && grid.inBounds(x + dx * k, y + dy * k); k++) {
      const c = grid.index(x + dx * k, y + dy * k);
      if (!canSee(grid, from, c)) break;
      if (grid.cells[c].walkable) cells.push(c);
    }
    return cells;
  }).filter((cells) => cells.length);
}
const pool = (grid, at, r) => grid.cells.flatMap((c, i) => (c.walkable && cellRange(grid, at, i) <= r && canSee(grid, at, i) ? [i] : []));
// The skills that ask for a space: the beam (any space along the line you want), a throw, a flare into the sky.
export const picksSpace = (fx) => ['beam', 'throw', 'sky'].includes(fx?.light?.place);
export function lightTargets(board, pl, spec) {
  const g = board.grid;
  if (pl.pos < 0) return [];
  if (spec.place === 'beam') return beamLines(g, pl.pos, spec.n).flat().map((cell) => ({ cell, name: `space ${cell}` }));
  return g.cells.flatMap((c, i) => (c.walkable && cellRange(g, pl.pos, i) <= spec.n
    && (spec.place === 'sky' ? c.area === 'outdoor' : canSee(g, pl.pos, i)) ? [{ cell: i, name: `space ${i}` }] : []));
}
// The spaces a light would fall on, lit now: { cells } or { r } (carried). `spot`: the space picked, or the monster's.
function shape(board, pl, spec, spot) {
  const g = board.grid;
  if (spec.carried) return { r: spec.r };
  if (spec.place === 'beam') return { cells: beamLines(g, pl.pos, spec.n).find((line) => line.includes(spot)) ?? [] };
  if (spec.place === 'van') { const van = board.startCell(); return { cells: van >= 0 ? pool(g, van, spec.r) : [] }; }
  return { cells: pool(g, spot >= 0 ? spot : pl.pos, spec.r) };
}
const sourceOf = (board, pl, spec, spot) => (spec.place === 'van' ? board.startCell() : spec.place === 'beam' ? -1 : spot >= 0 ? spot : pl.pos);
// Would it light this space? (the bots: bot.js)
export const wouldLight = (board, pl, spec, spot, cell) => {
  const s = shape(board, pl, spec, spot);
  return s.cells ? s.cells.includes(cell) : cellRange(board.grid, pl.pos, cell) <= s.r && canSee(board.grid, pl.pos, cell);
};
// Light it. One of a kind each: lit again, it moves (a thrown flare burns where it fell).
export function addLight(state, board, pl, spec, spot = -1) {
  const l = { kind: spec.kind, seat: pl.seat, until: state.round + 1, ...(spec.rounds ? {} : { turn: true }), ...(spec.carried ? {} : { at: sourceOf(board, pl, spec, spot) }), ...shape(board, pl, spec, spot) };
  state.lights = [...(state.lights ?? []).filter((x) => x.until >= state.round && !(x.kind === l.kind && x.seat === l.seat && l.kind !== 'road')), l];
  return l;
}
// A player's turn begins: what they held up until then is over.
export function lightsTurnStart(state, pl) {
  if (state.lights?.length) state.lights = state.lights.filter((l) => l.until >= state.round && !(l.turn && l.seat === pl.seat));
}

// --- What each is for ----------------------------------------------------------------------------------------------
export const beamPierce = (state, board, monster) => (lightOn(state, board, monster?.pos, 'beam') ? BEAM_PIERCE : 0);
export const torchDrag = (state, board, cell) => (lightOn(state, board, cell, 'torch') ? TORCH_DRAG : 0);
export const candleDefense = (state, board, pl) => (!shadowless(state, pl) && lightOn(state, board, pl.pos, 'candle') ? CANDLE_DEFENSE : 0);
export const anchored = (state, board, cell) => !!lightOn(state, board, cell, 'salt');
export const flareLit = (state, board, monster) => !!lightOn(state, board, monster?.pos, 'flare');
export const lanternUp = (state, pl) => (state.lights ?? []).some((l) => l.kind === 'lantern' && l.seat === pl.seat && burning(state, l));
// Holding up the Bronze Skull Lantern: whoever of these draws the monster.
export const taunters = (state, board, players) => (state.lights?.some((l) => l.kind === 'skull')
  ? players.filter((pl) => (state.lights ?? []).some((l) => l.kind === 'skull' && l.seat === pl.seat && lightCovers(state, board, l, pl.pos))) : []);
// The first search in the lantern's light this round: how many more Obols it draws (and that search is spent).
export function lanternDraw(state, board, cell) {
  const l = (state.lights ?? []).find((x) => x.kind === 'lantern' && x.searched !== state.round && lightCovers(state, board, x, cell));
  if (!l) return 0;
  l.searched = state.round;
  return LANTERN_DRAW;
}
// Stepping into a road flare's light from outside it: +2 steps, once a turn each.
export function flareSteps(state, board, pl, from) {
  if (pl.flareTurn === state.turn || shadowless(state, pl) || !lightOn(state, board, pl.pos, 'road') || lightOn(state, board, from, 'road')) return 0;
  pl.flareTurn = state.turn;
  return FLARE_STEPS;
}
