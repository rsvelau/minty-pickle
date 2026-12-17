// La Llorona, the Weeping Woman (designer, 2026-12-15): a ★★ Spiritual ghost of Mexican and Latin American folklore. A
// plain Kill, and a raider: nothing she does needs a site. The question she asks: how do you fight something that
// punishes you for keeping your distance?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A woman in white who drowned her children walks the rivers at   -> Clutching Hands, Into the River (her blows).
//      night, forever looking for them.
//   2. She wails "¡Ay, mis hijos!"; if her cry sounds close she is     -> The Cry: at the end of her turn, a Spiritual
//      far away, if it sounds far she is right beside you.               blow on whoever is farthest from her.
//   3. She drags those who wander near the water under.                -> Into the River: whoever it hurts is swept
//                                                                        downstream (pushed away), and the ground they
//                                                                        were swept over is Flooded Out.
//   4. Prayer and holy things keep her off.                            -> Weak to holy (and salt).
//   5. Wet footprints, a cold that clings, weeping in the dark.        -> Wet Trail, Cold Spot, Distant Weeping (new).
//
// The designer's answers (2026-12-15):
//   1. Build La Llorona (★★, Spiritual); the Cry every turn as pitched (no Church refuge: not asked for).
//   2. "Into the River" should be disruptive, not just damage: Swept Downstream (Claude's option A).
//   3. When it lands, the ground between her and the one swept becomes Flooded Out, so running back is harder.
//
// The rules:
//   The Cry          at the end of each of her turns: a Spiritual blow (1 die) on the investigator farthest from her
//                    (as the crow flies; anywhere on the board). The turn she rolls "¡Ay, mis hijos!": the two farthest.
//   Into the River   a blow that gets through (not blocked) sweeps them up to `n` (4) spaces away from her, each step
//                    farther, by ways they could walk. Every space they were swept from (where they stood, and each
//                    space after, not where they land) is Flooded Out for `rounds` (2) rounds: entering it costs 2
//                    movement (the Flooded Out hazard of the Event card, on that one space only). She has a Wet Trail:
//                    through floodwater she surges a space further (eventPlay.js wetTrail).
//
// The numbers sit on the card (`cry`, `sweep`), so CARD='{"la-llorona":{"sweep":{"n":3,"rounds":1}}}' tries others.
//
// No DOM, no three.js.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Spiritual; Drag Marks to the Water, A Child's Shoe, Long Wet Hair; Hidden Cavern.
import { MONSTER_BY_ID } from './cards/monsters.js';

export const SWEEP_DEFAULTS = { ability: 'Into the River', n: 4, rounds: 2 };
export const CRY_DEFAULTS = { dice: 1, twice: '¡Ay, mis hijos!' };
export const sweepOf = (kind) => (MONSTER_BY_ID[kind]?.sweep ? { ...SWEEP_DEFAULTS, ...MONSTER_BY_ID[kind].sweep } : null);
export const cryOf = (kind) => (MONSTER_BY_ID[kind]?.cry ? { ...CRY_DEFAULTS, ...MONSTER_BY_ID[kind].cry } : null);
export const cries = (monster) => !!cryOf(monster?.kind);

const dist2 = (g, a, b) => { const p = g.coords(a), q = g.coords(b); return Math.hypot(p.x - q.x, p.y - q.y); };

// Who the Cry finds: the `count` farthest of `pool` from her (as the crow flies); ties: lower seat first.
export function cryTargets(board, monster, pool, count) {
  const g = board.grid;
  return [...pool].filter((pl) => pl.pos >= 0)
    .sort((a, b) => dist2(g, monster.pos, b.pos) - dist2(g, monster.pos, a.pos) || a.seat - b.seat)
    .slice(0, count);
}
// How many the Cry finds this turn (her intents: the face that doubles it).
export function cryCount(monster) {
  const c = cryOf(monster.kind);
  if (!c) return 0;
  return (monster.intents ?? []).some((i) => i.name === c.twice) ? 2 : 1;
}

// Swept downstream: push `pl` up to n spaces away from her, each step farther (walking distance from her), by ways
// they could walk; never onto a monster. Floods where they were swept from. Returns the cells they moved through.
export function sweep(state, board, monster, pl, ctx, events) {
  const s = sweepOf(monster.kind);
  if (!s || pl.dead || pl.dying || pl.pos < 0) return [];
  const g = board.grid;
  const { x: mx, y: my } = g.coords(monster.pos);
  const away = g.moveField(mx, my, { keys: false }).dist;
  const far = (i) => (away[i] < 0 ? Infinity : away[i]);
  const blocked = (i) => state.monsters.some((m) => m.pos === i);
  const path = [pl.pos];
  let dir = null;
  for (let k = 0; k < s.n; k++) {
    const cur = path[path.length - 1];
    const { x, y } = g.coords(cur);
    let best = -1, bd = far(cur), bdir = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.canStep(x, y, dx, dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (blocked(j) || path.includes(j)) continue;
      const d = far(j) + (dir && dir[0] === dx && dir[1] === dy ? 0.5 : 0) + dist2(g, monster.pos, j) * 0.01;   // straight on, then the open way
      if (d > bd) { bd = d; best = j; bdir = [dx, dy]; }
    }
    if (best < 0) break;
    path.push(best); dir = bdir;
  }
  if (path.length < 2) return [];
  const name = MONSTER_BY_ID[monster.kind].name;
  for (const to of path.slice(1)) { events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true }); pl.pos = to; }
  pl.prev = -1;
  // The ground they were swept over floods (not where they land).
  // She acts at the end of a round; the players' next `rounds` rounds have it (active while state.round < until).
  const until = state.round + 1 + s.rounds;
  state.hazards ??= [];
  for (const cell of path.slice(0, -1)) {
    const h = state.hazards.find((x) => x.id === 'flooded-out' && x.llorona && x.cell === cell);
    if (h) h.until = Math.max(h.until, until);
    else state.hazards.push({ id: 'flooded-out', cell, by: 'found', r: 0, llorona: true, until });
  }
  ctx.log(state, `The river takes ${pl.name}: swept ${path.length - 1} space${path.length === 2 ? '' : 's'} downstream, away from the ${name}. The ground behind them is Flooded Out (2 movement a space) for ${s.rounds} round${s.rounds === 1 ? '' : 's'}.`);
  events.push({ type: 'flooded', cells: path.slice(0, -1), monster: monster.id });
  return path;
}

// Her floodwater recedes when its rounds are up (at the end of her turn: the players' next round wouldn't have it).
export function recede(state) {
  if (!state.hazards?.some((h) => h.llorona)) return;
  state.hazards = state.hazards.filter((h) => !(h.llorona && state.round + 1 >= h.until));
}

// What the monster row shows.
export function lloronaStatus(state, monster) {
  if (!cries(monster)) return '';
  const wet = (state.hazards ?? []).filter((h) => h.llorona).length;
  return `The Cry finds the farthest${wet ? ` · ${wet} flooded space${wet === 1 ? '' : 's'}` : ''}`;
}
