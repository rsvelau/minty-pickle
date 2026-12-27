// The Gloam (designer, 2026-12-27; docs/SHADE_FAMILY.md): a ★★ Spiritual spirit, a cousin of the Shade (`cousinOf`).
// It stands in the dark, reaches into your light and pulls you out of it. A plain Kill, no site needed.
//
// The rules (toughness 3; 5 in the dark, none in the light: `shadowBound`, shade.js):
//   Never stops in the light   Slink moves it through the dark, and it only ever ends on a dark space. It may cross lit
//                    spaces on the way (below). Caught in the light when its turn comes, it goes to the dark first.
//   Hungry           its reach starts at 2. Each turn it finds no one to strike, +1 (up to 5). A strike sets it back to 2.
//   Long Arms        Slink (6) until someone is within its reach and in sight; the blow; through Defense, they are
//                    dragged 2 spaces towards it.
//   Close the Dark   everyone on a dark space within its reach takes the blow and is Held (no moving) until they stand
//                    in light or a teammate is beside them.
//   Unfurl           Slink (6), reach +1, no blow.
//
// The designer's answers (2026-12-27):
//   1. Build it as written.
//   2. Someone dragged with a light in their hand (torch, candle, skull lantern) takes the light with them, and may
//      light the Gloam up. Given the choice between someone holding a light and someone who isn't, it takes the one
//      who isn't. (The skull lantern's taunt is still a taunt: it comes for its holder first, lights.js.)
//   3. No balance runs until the whole family is built.
// Found while building: on every map the dark lies in 27 to 37 pockets (31 to 44 spaces at most), so a Gloam that could
// not cross light at all would never leave the one it rose in. It crosses light, but never stops in it: a trap, a
// Bind or the torch that cuts its walk short leaves it standing in the light.
//
// The numbers sit on the card (`gloam`), so CARD='{"gloam":{"gloam":{"drag":3}}}' tries others.
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellRange } from './cards/injuries.js';
import { litAt } from './light.js';
import { lightCovers, torchDrag } from './lights.js';
import { canSee } from './sight.js';

export const GLOAM_DEFAULTS = { reach: 2, max: 5, drag: 2 };
export const gloamOf = (kind) => (MONSTER_BY_ID[kind]?.gloam ? { ...GLOAM_DEFAULTS, ...MONSTER_BY_ID[kind].gloam } : null);
export const isGloam = (monster) => !!gloamOf(monster?.kind);
export const reachOf = (monster) => monster.reach ?? gloamOf(monster.kind).reach;

// Is this investigator holding up a light (one that goes where they go)?
export const holdsLight = (state, pl) => (state.lights ?? []).some((l) => l.seat === pl.seat && !l.cells && lightCovers(state, null, l, pl.pos));

// Who Long Arms can take from `from`, the one it wants first: whoever draws it (`drawn`), then those without a light in
// hand, the nearest, the lower seat.
export function inArms(state, board, monster, from, pool, drawn = []) {
  const g = board.grid, reach = reachOf(monster);
  const rank = (pl) => (drawn.includes(pl) ? 0 : holdsLight(state, pl) ? 2 : 1);
  return [...new Set([...drawn, ...pool])]
    .filter((pl) => cellRange(g, from, pl.pos) <= reach && (from === pl.pos || canSee(g, from, pl.pos)))
    .sort((a, b) => rank(a) - rank(b) || cellRange(g, from, a.pos) - cellRange(g, from, b.pos) || a.seat - b.seat);
}
// Who Close the Dark closes on: everyone on a dark space within its reach (walls are no help: it is the dark itself).
export const inTheDark = (state, board, monster, from, pool) =>
  pool.filter((pl) => cellRange(board.grid, from, pl.pos) <= reachOf(monster) && !litAt(state, board, pl.pos));

// Its walk from `from`, up to n spaces: the cells, in order. `can(a, b)`: may it step there; `far(cells)`: walking
// distances from those cells, doors as if they gave way. `slip`: only out of the light, to the nearest dark.
export function slink(state, board, monster, from, n, { pool = [], drawn = [], can, far, slip = false }) {
  const g = board.grid;
  const dark = (c) => !litAt(state, board, c);
  if (slip && dark(from)) return [];
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.filter((m) => m.pos !== monster.pos).map((m) => m.pos)]);
  // Everywhere it could go: through the dark alone, and (for what that doesn't reach) across the light.
  const walk = (allowed) => {
    const prev = new Map([[from, -1]]), order = [from], dist = new Map([[from, 0]]);
    // (Each step costs 1, and more into the torch's light, lights.js: the cheapest first.)
    for (let k = 0; k < order.length; k++) {
      let m = k;
      for (let i = k + 1; i < order.length; i++) if (dist.get(order[i]) < dist.get(order[m])) m = i;
      const [c] = order.splice(m, 1);
      order.splice(k, 0, c);
      const { x, y } = g.coords(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!g.inBounds(x + dx, y + dy)) continue;
        const j = g.index(x + dx, y + dy);
        const d = dist.get(c) + 1 + torchDrag(state, board, j);
        if ((dist.has(j) && dist.get(j) <= d) || !allowed(j) || !can(c, j)) continue;
        if (!dist.has(j)) order.push(j);
        prev.set(j, c); dist.set(j, d);
      }
    }
    return { dist, path: (c) => { const p = []; for (let k = c; k !== from; k = prev.get(k)) p.unshift(k); return p; } };
  };
  const through = walk(dark), across = walk(() => true);
  const ends = [];
  for (const [c, d] of across.dist) {
    if (!dark(c) || (c !== from && taken.has(c))) continue;
    const own = through.dist.get(c);
    if (own !== undefined && own <= n) ends.push({ c, d: own, path: through.path });
    else if (d <= n) ends.push({ c, d, path: across.path });
  }
  if (!ends.length) {
    // Nothing dark in reach: as far as it gets toward the nearest dark there is.
    let near = -1;
    for (const [c, d] of across.dist) if (dark(c) && !taken.has(c) && (near < 0 || d < across.dist.get(near))) near = c;
    return near < 0 ? [] : across.path(near).slice(0, n);
  }
  const first = (list, better) => list.reduce((a, b) => (better(b, a) ? b : a));
  if (slip) { const e = first(ends, (a, b) => a.d < b.d); return e.path(e.c); }
  if (!monster.lure) {
    // The shortest walk to somewhere it can strike the one it would rather have: drawn, then empty-handed, then anyone.
    const rank = (pl) => (drawn.includes(pl) ? 0 : holdsLight(state, pl) ? 2 : 1);
    const strikes = ends.map((e) => ({ ...e, t: inArms(state, board, monster, e.c, pool, drawn)[0] })).filter((e) => e.t);
    if (strikes.length) {
      const e = first(strikes, (a, b) => rank(a.t) < rank(b.t) || (rank(a.t) === rank(b.t) && a.d < b.d));
      return e.path(e.c);
    }
  }
  // No one in reach: the dark space nearest whoever is nearest (or the sirens).
  const goals = monster.lure ? [monster.lure.cell] : (drawn.length ? drawn : pool).map((pl) => pl.pos);
  if (!goals.length) return [];
  const fields = goals.map(far);
  const left = (c) => Math.min(...fields.map((f, k) => (f[c] >= 0 ? f[c] : 500 + cellRange(g, c, goals[k]))));
  const e = first(ends.map((x) => ({ ...x, left: left(x.c) })), (a, b) => a.left < b.left || (a.left === b.left && a.d < b.d));
  return e.path(e.c);
}

// Its reach after its turn: struck someone, back to the start; found no one (or Unfurled), one longer.
export function fed(monster) { monster.reach = gloamOf(monster.kind).reach; }
export function hungrier(monster) {
  const was = reachOf(monster);
  monster.reach = Math.min(gloamOf(monster.kind).max, was + 1);
  const name = MONSTER_BY_ID[monster.kind].name;
  return monster.reach > was ? `The ${name}'s arms grow longer: its reach is ${monster.reach}.` : `The ${name}'s arms are as long as they get: its reach is ${was}.`;
}

// --- Held in the dark (pl.darkHeld: the Gloam's id) --------------------------------------------------------------
// What frees them now: 'light', 'mate', 'gone', or null (still held).
export function darkLoosens(state, board, pl) {
  if (!state.monsters.some((m) => m.id === pl.darkHeld)) return 'gone';
  if (litAt(state, board, pl.pos)) return 'light';
  return state.players.some((o) => o !== pl && !o.dead && !o.dying && !o.escaped && o.pos >= 0 && cellRange(board.grid, o.pos, pl.pos) <= 1) ? 'mate' : null;
}
export function hold(state, board, monster, pl) {
  if (pl.dead || pl.dying) return null;
  pl.darkHeld = monster.id;
  if (darkLoosens(state, board, pl)) { delete pl.darkHeld; return null; }
  return `The dark closes round ${pl.name}: Held, no moving until they stand in light or a teammate is beside them.`;
}
// After every action: whoever stands in light now, or has a teammate beside them, is free (mid-turn too).
export function syncHeld(state, board, log = null) {
  for (const pl of state.players) {
    if (pl.darkHeld === undefined) continue;
    const why = pl.dead || pl.dying ? 'gone' : darkLoosens(state, board, pl);
    if (!why) continue;
    delete pl.darkHeld;
    if (state.noMoveBy === 'dark' && state.cur === pl.seat) { state.noMove = false; delete state.noMoveBy; }
    if (!pl.dead) log?.(state, `The dark lets go of ${pl.name}${why === 'light' ? ': they stand in the light' : why === 'mate' ? ': a teammate is beside them' : ''}.`);
  }
}

// What the monster row shows.
export function gloamStatus(state, monster) {
  if (!isGloam(monster)) return '';
  const held = state.players.filter((p) => p.darkHeld === monster.id).map((p) => p.name);
  return `Reach ${reachOf(monster)}${held.length ? ` · holds ${held.join(', ')}` : ''}`;
}
