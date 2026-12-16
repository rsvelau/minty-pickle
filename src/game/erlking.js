// The Erlking (designer, 2026-12-16): a ★★ Mental Fae, the elf-king of the Danish and German ballads (the ellerkonge,
// the Erlkönig). An escort objective, the first below ★★★★★ that has the team protect someone.
// The question he asks: who carries the Child, who walks beside them, and who goes ahead to clear the road?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A father rides through the night with his sick child in his arms.       -> the Child: carried home to the Start.
//   2. Only the child sees and hears the elf-king; he whispers promises.       -> Whisper: his blows fall on whoever holds
//                                                                                 the Child, and through Defense the Child
//                                                                                 is a step nearer going to him (Enchantment).
//   3. "My daughters shall dance with you": his daughters in the mist.         -> His Daughters: mist figures on the road
//                                                                                 home; carry the Child through one and it
//                                                                                 enchants them; anyone else walking into
//                                                                                 one disperses it.
//   4. The father holds the child close and tells him it is only the mist.     -> Calm: a teammate beside the Child spends a
//                                                                                 free 4+ to soothe them (−1 Enchantment).
//   5. "If you're not willing, I'll use force": the child is taken.            -> Lured, then Taken.
//   6. He haunts the alder thickets where travellers lose their way.           -> Lair: the Impossible Labyrinth.
//   He has no body to wear down: a blow only loosens his hold for a moment.
//
// The designer's answers (2026-12-16: "use your defaults"):
//   1. Escort only: no Kill. He has no health; the Child brought home is the only win.
//   2. A Child lost doesn't end the night: it goes on harder. He grows stronger (+1 toughness) and another Child appears,
//      at the Objective marker farthest from the team. (Claude's addition, kept by the designer, 2026-12-16: the third
//      Child taken ends the night, so the team can't lose Children forever while the dawn clock runs.)
//   3. Weak to silver and Magic (the legend's fairy weakness is iron, on 14 monsters already: a named departure).
//   4. The loophole "why not carry the Child home at once?": the Child only appears when he rises, at a random Objective
//      marker in the far half of the map from the Start, and the Child is home only from 3 rounds after he rises
//      (FINISH_AFTER), so the carrier waits at the Start under his whispers.
//   5. (2026-12-16, after the first playtests) kept: each Whisper at the carrier reaches the Child, blocked or not
//      (`reach` 'any'), and at the cap the Lured Child runs to him at once (`run`).
//
// The rules:
//   The Child      when he rises, the Child (item 'child', one of them) waits at a random Objective marker in the far
//                  half from the Start (by walking). Step onto them to take them by the hand (one carrier). A carrier who
//                  dies drops them where they fall, Enchantment and all.
//   Enchantment    on the Child (0 to `cap`, 3). +1 for each Whisper at the carrier, blocked or not (`reach` 'any': only
//                  the Child hears him; Defense keeps the carrier from harm); +1 when the carrier walks into one of His
//                  Daughters; +1 at the start of his turn if the Child is alone beside him.
//   Lured          at `cap` the Child lets go and is Lured: they run up to `walk` (3) spaces toward him at once (`run`),
//                  and again at the start of each of his turns; beside him, they are Taken. A Lured Child can't be
//                  picked up until calmed.
//   Calm           anyone but the carrier, beside the Child (or on their space), spends a free die of `calm` (4)+: −1
//                  Enchantment. A Lured Child calmed below `cap` takes the calmer's hand (if they're on or beside them).
//   Loosen         a blow through his toughness loosens his hold: −1 Enchantment, once a round.
//   Taken          the Child goes with him. +1 toughness; a new Child (Enchantment 0) appears at the Objective marker
//                  farthest from every investigator. The `lost`th (3rd) Child taken ends the night.
//   Home           the carrier on the Start space, from 3 rounds after he rises (at the end of a step, a turn or the
//                  round): the Child is home, he fades into the mist, and the night is won.
//   His Daughters  4-5 on his roll: `n` (2) Daughters on the carrier's road home (2 and 4 steps ahead; with the Child on
//                  the ground, on the Child's road). Up to `daughters` (4) stand at once (the oldest fade).
//   Prey           with the Child carried, he comes only for the carrier (Pursue, Whisper). With the Child on the
//                  ground, he walks to the Child; his 6 (Come With Me) lands beside the Child.
//
// Tuning (2026-12-16, expert bots, 4 players, 40 games a cell; the record in docs/PLAYTEST.md). As pitched (a Whisper
// had to get through Defense; a Lured Child only walked at the start of his next turn): D 75%, C 90%, B 88%, A 98%,
// and a Child was Taken in fewer than 1 game in 5: a Lured Child lay beside the team, and was always calmed in time.
// The cap at 2 or a calm of 5+ moved nothing. Both of these together: D 58%, C 80%, and a Child Taken about once a
// D night: `reach` 'any' (each Whisper at the carrier reaches the Child; the legend's "only the child hears him") and
// `run` (at the cap the Child runs to him at once: calm early, before the third whisper).
//
// The numbers sit on the card (`erl`), so CARD='{"erlking":{"erl":{"cap":2}}}' tries others in a playtest.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellLabel } from '../core/state.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { mapSites } from './objectives/scripts.js';

// reach: 'through' (a Whisper must get through the carrier's Defense to reach the Child) or 'any' (only the Child hears
// him: any Whisper at the carrier reaches them, blocked or not).
// run: at the cap the Lured Child runs to him at once (up to `walk` spaces; beside him, Taken), not only at the start
// of his next turn.
export const ERL_DEFAULTS = { cap: 3, calm: 4, walk: 3, daughters: 4, lost: 3, reach: 'through', run: false };
export const erlOf = (kind) => (MONSTER_BY_ID[kind]?.erl ? { ...ERL_DEFAULTS, ...MONSTER_BY_ID[kind].erl } : null);
export const isErlking = (monster) => !!erlOf(monster?.kind);
export const whisperAlways = (monster) => erlOf(monster?.kind)?.reach === 'any';
export const erlkingIn = (state) => (state.monsters ?? []).find((m) => isErlking(m) && !m.minion) ?? null;
const name = (monster) => MONSTER_BY_ID[monster.kind].name;
const label = (board, c) => cellLabel(board.grid.coords(c).x, board.grid.coords(c).y);
const living = (p) => p && !p.dead && !p.escaped && p.pos >= 0;

// Where the Child is: { holder, thing, cell } (holder: the investigator carrying them, or null with the Child on the
// ground; thing: the item, with its `ench` and `lured`), or null with no Child on the board.
export function childOf(state) {
  for (const p of state.players) {
    const thing = (p.carry ?? []).find((c) => c.item === 'child');
    if (thing && !p.dead) return { holder: p, thing, cell: p.pos };
  }
  const thing = (state.objective?.dropped ?? []).find((d) => d.item === 'child');
  return thing ? { holder: null, thing, cell: thing.cell } : null;
}
export const enchantment = (state) => childOf(state)?.thing.ench ?? 0;

// Walking distances over walkable spaces from `from` (doors open; walls stop it). { dist, path(c) }.
function walkField(board, from) {
  const g = board.grid;
  const { x, y } = g.coords(from);
  return g.moveField(x, y, { keys: false });
}

// --- the Child appears ---------------------------------------------------------------

// The Objective markers a Child can wait at (not the Lair, not the Start).
function childSpots(state, board) {
  const lair = state.mystery?.spawnCell ?? -1;
  const start = board.startCell();
  return mapSites(board.grid).all.filter((c) => c !== lair && c !== start);
}

// When he rises: the Child waits at a random marker in the far half of the map from the Start. Later (`far`), the
// marker farthest from every investigator. Returns the cell, or -1.
export function placeChild(state, board, monster, ctx, events, { far = false } = {}) {
  const e = erlOf(monster.kind);
  if (!e) return -1;
  let spots = childSpots(state, board);
  const lair = state.mystery?.spawnCell ?? monster.pos;
  if (!spots.length) spots = [lair];
  let cell;
  if (far) {
    const team = state.players.filter(living);
    const fields = team.map((p) => walkField(board, p.pos).dist);
    const away = (c) => (fields.length ? Math.min(...fields.map((d) => (d[c] >= 0 ? d[c] : 999))) : 0);
    cell = [...spots].sort((a, b) => away(b) - away(a) || a - b)[0];
  } else {
    const start = board.startCell();
    const d = start >= 0 ? walkField(board, start).dist : null;
    const by = (c) => (d && d[c] >= 0 ? d[c] : 0);
    const sorted = [...spots].sort((a, b) => by(b) - by(a) || a - b);
    const half = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2)));
    cell = half[ctx.randInt(state, half.length)];
  }
  const ob = (state.objective ??= { delivered: {} });
  ob.dropped = [...(ob.dropped ?? []).filter((x) => x.item !== 'child'), { item: 'child', ench: 0, cell }];
  (ob.taken ??= {}).child = true;
  state.erlChildren = (state.erlChildren ?? 0) + 1;
  ctx.log(state, far
    ? `Far off, at ${label(board, cell)}, another child is crying in the dark. Bring them home.`
    : `A child is crying in the dark at ${label(board, cell)}, and something in the mist is calling to them. Find the Child and carry them home to the Start.`);
  events.push({ type: 'objStep', seat: -1, cell, text: 'The Child' });
  return cell;
}

// --- Enchantment ---------------------------------------------------------------------

// +1 Enchantment (`why`: for the log). At the cap the Child lets go and is Lured. Returns the line, or ''.
export function enchant(state, board, monster, ctx, events, why) {
  const c = childOf(state);
  const e = erlOf(monster?.kind ?? 'erlking');
  if (!c || !e || c.thing.lured) return '';
  c.thing.ench = Math.min(e.cap, (c.thing.ench ?? 0) + 1);
  state.erlEnchanted = (state.erlEnchanted ?? 0) + 1;
  let line = `${why}: the Child's Enchantment ${c.thing.ench}/${e.cap}.`;
  if (c.thing.ench >= e.cap) {
    c.thing.lured = true;
    state.erlLured = (state.erlLured ?? 0) + 1;
    if (c.holder) {
      c.holder.carry = c.holder.carry.filter((x) => x !== c.thing);
      const ob = (state.objective ??= { delivered: {} });
      ob.dropped = [...(ob.dropped ?? []), { ...c.thing, cell: c.holder.pos }];
      line += ` The Child slips out of ${c.holder.name}'s arms, Lured: they will walk to him. Calm them (a free ${e.calm}+, from beside them) before his turn.`;
    } else line += ` The Child is Lured: they will walk to him. Calm them (a free ${e.calm}+, from beside them).`;
    events.push({ type: 'objStep', seat: c.holder?.seat ?? -1, cell: c.cell, text: 'Lured' });
    ctx.log(state, line);
    if (e.run && monster?.pos >= 0 && state.monsters.includes(monster)) walkToHim(state, board, monster, ctx, events);
    return line;
  }
  events.push({ type: 'objStep', seat: c.holder?.seat ?? -1, cell: c.cell, text: `Enchantment ${c.thing.ench}` });
  ctx.log(state, line);
  return line;
}

// The Whisper got through `pl`'s Defense: +1 if they hold the Child.
export function whispered(state, board, monster, pl, ctx, events) {
  const c = childOf(state);
  if (!c || c.holder !== pl) return '';
  return enchant(state, board, monster, ctx, events, `The ${name(monster)}'s whisper reaches the Child in ${pl.name}'s arms`);
}

// Who can calm the Child from where they stand: anyone living but the carrier, on or beside the Child. Returns the
// Child ({ holder, thing, cell }) or null.
export function calmable(state, board, pl) {
  const c = childOf(state);
  if (!c || !living(pl) || pl.dying || c.holder === pl || !(c.thing.ench > 0) || !erlkingIn(state)) return null;
  return cellRange(board.grid, pl.pos, c.cell) <= RANGE.close ? c : null;
}
export const calmNeed = (state) => erlOf(erlkingIn(state)?.kind ?? 'erlking')?.calm ?? 4;

// Calm the Child (the die is spent by the caller): −1 Enchantment; a Lured Child calmed below the cap takes the
// calmer's hand. Returns the line.
export function calm(state, board, pl, ctx, events) {
  const c = calmable(state, board, pl);
  if (!c) return '';
  const e = erlOf(erlkingIn(state).kind);
  c.thing.ench = Math.max(0, c.thing.ench - 1);
  state.erlCalmed = (state.erlCalmed ?? 0) + 1;
  let line = `${pl.name} kneels by the Child: "It's only the mist." Enchantment ${c.thing.ench}/${e.cap}.`;
  if (c.thing.lured && c.thing.ench < e.cap) {
    delete c.thing.lured;
    const ob = state.objective;
    ob.dropped = ob.dropped.filter((x) => x !== c.thing);
    const { cell: _c, ...thing } = c.thing;
    (pl.carry ??= []).push(thing);
    line += ` The Child stops, and takes ${pl.name}'s hand.`;
  }
  events.push({ type: 'objStep', seat: pl.seat, cell: c.cell, text: 'Calmed' });
  ctx.log(state, line);
  return line;
}

// A blow through his toughness: −1 Enchantment, once a round. Returns the tail for the blow's log line, or ''.
export function loosen(state, monster, through) {
  if (!isErlking(monster) || through <= 0) return '';
  const c = childOf(state);
  if (!c || !(c.thing.ench > 0)) return '';
  if (monster.loosened === state.round) return '; his hold on the Child has loosened once this round already';
  monster.loosened = state.round;
  c.thing.ench -= 1;
  state.erlLoosened = (state.erlLoosened ?? 0) + 1;
  let tail = `; his hold on the Child loosens (Enchantment ${c.thing.ench})`;
  if (c.thing.lured && c.thing.ench < erlOf(monster.kind).cap) { delete c.thing.lured; tail += ': the Child stops walking'; }
  return tail;
}

// --- his turn ------------------------------------------------------------------------

// The start of his turn: a Lured Child walks to him (beside him: Taken); a Child alone beside him hears him (+1).
export function childTurn(state, board, monster, ctx, events) {
  const c = childOf(state);
  const e = erlOf(monster.kind);
  if (!c || !e || monster.pos < 0) return;
  const g = board.grid;
  if (c.holder) return;
  if (c.thing.lured) { walkToHim(state, board, monster, ctx, events); return; }
  if (cellRange(g, c.cell, monster.pos) <= RANGE.close) enchant(state, board, monster, ctx, events, `Alone, the Child hears the ${name(monster)} calling`);
}

// The Lured Child (on the ground) walks up to `walk` spaces toward him; beside him, Taken. Returns true if Taken.
function walkToHim(state, board, monster, ctx, events) {
  const c = childOf(state);
  const e = erlOf(monster.kind);
  if (!c || c.holder || !c.thing.lured) return false;
  const g = board.grid;
  const path = (walkField(board, monster.pos).path(c.cell) ?? []).slice().reverse();   // from the Child to him
  let walked = 0;
  for (const to of path.slice(1)) {
    if (cellRange(g, c.thing.cell, monster.pos) <= RANGE.close || walked >= e.walk || to === monster.pos) break;
    events.push({ type: 'objStep', seat: -1, cell: to, text: 'The Child walks' });
    c.thing.cell = to; walked++;
  }
  if (cellRange(g, c.thing.cell, monster.pos) <= RANGE.close) { taken(state, board, monster, ctx, events); return true; }
  ctx.log(state, `The Lured Child walks toward the ${name(monster)}, ${walked} space${walked === 1 ? '' : 's'}, to ${label(board, c.thing.cell)}.`);
  return false;
}

// The Child is Taken.
function taken(state, board, monster, ctx, events) {
  const e = erlOf(monster.kind);
  const ob = state.objective;
  const c = childOf(state);
  ob.dropped = (ob.dropped ?? []).filter((d) => d.item !== 'child');
  state.erlTaken = (state.erlTaken ?? 0) + 1;
  monster.toughLost = (monster.toughLost ?? 0) - 1;
  events.push({ type: 'objStep', seat: -1, cell: c?.cell ?? monster.pos, text: 'Taken' });
  if (state.erlTaken >= e.lost) {
    ctx.log(state, `The ${name(monster)} lifts the Child into his arms and is gone into the mist. That is ${state.erlTaken} children taken: the night is lost.`);
    state.phase = 'over';
    state.ended = true;
    state.erlLost = true;
    events.push({ type: 'gameOver', erlking: true });
    return;
  }
  ctx.log(state, `The ${name(monster)} takes the Child by the hand, and they are gone into the mist. His crown burns brighter (toughness +1). ${e.lost - state.erlTaken} more and the night is lost.`);
  placeChild(state, board, monster, ctx, events, { far: true });
}

// His Daughters: `n` mist Daughters on the road home, ahead of the Child.
export function placeDaughters(state, board, monster, n, ctx, events) {
  const c = childOf(state);
  const e = erlOf(monster.kind);
  const start = board.startCell();
  if (!c || !e || start < 0) { ctx.log(state, `The ${name(monster)}'s daughters dance in the mist, far from anyone.`); return []; }
  const path = walkField(board, c.cell).path(start) ?? [];
  const busy = (i) => state.players.some((p) => living(p) && p.pos === i) || state.monsters.some((m) => m.pos === i) || (state.erlDaughters ?? []).includes(i);
  const placed = [];
  for (let k = 0, at = 2; k < n && at < path.length; at += 2) {
    const cell = path[at];
    if (cell === start || busy(cell)) continue;
    placed.push(cell); k++;
  }
  if (!placed.length) { ctx.log(state, `The ${name(monster)}'s daughters dance in the mist, but find no road to stand on.`); return []; }
  state.erlDaughters = [...(state.erlDaughters ?? []), ...placed].slice(-e.daughters);
  ctx.log(state, `The ${name(monster)}'s daughters rise out of the mist on the road home: ${placed.map((x) => label(board, x)).join(', ')}. Carry the Child through one and it enchants them; anyone else walking into one disperses it.`);
  for (const cell of placed) events.push({ type: 'objStep', seat: -1, cell, text: 'A Daughter' });
  return placed;
}

// A step onto `cell` (rules.js takeStep): a Daughter there enchants the Child in `pl`'s arms, or disperses.
export function daughterStep(state, board, pl, cell, ctx, events) {
  if (!(state.erlDaughters ?? []).includes(cell)) return;
  const m = erlkingIn(state);
  const c = childOf(state);
  if (m && c && c.holder === pl) {
    enchant(state, board, m, ctx, events, `${pl.name} carries the Child through one of the ${name(m)}'s dancing daughters`);
    return;
  }
  state.erlDaughters = state.erlDaughters.filter((x) => x !== cell);
  state.erlDispersed = (state.erlDispersed ?? 0) + 1;
  ctx.log(state, `${pl.name} walks into the dancing daughter at ${label(board, cell)}: she is only mist, and gone.`);
  events.push({ type: 'objStep', seat: pl.seat, cell, text: 'Dispersed' });
}

// The carrier on the Start space: home, once the objective can take hold. `finishOpen`, `win`: from equipmentPlay.js
// (passed in, to keep this module free of its imports). Returns true when the night is won.
export function homeCheck(state, board, ctx, events, { open, achieve }) {
  const m = erlkingIn(state);
  const c = childOf(state);
  if (!m || !c?.holder || state.phase === 'over' || c.holder.pos !== board.startCell()) return false;
  if (!open(state)) {
    const told = (state.erlWaitTold ??= {});
    if (told[c.holder.seat] !== state.round) { told[c.holder.seat] = state.round; ctx.log(state, `${c.holder.name} reaches the Start with the Child, but the mist is too thick yet: hold on till 3 rounds after the ${name(m)} rose.`); }
    return false;
  }
  c.holder.carry = c.holder.carry.filter((x) => x.item !== 'child');
  state.erlHome = true;
  ctx.log(state, `${c.holder.name} carries the Child home. The mist thins, and the ${name(m)}'s voice fades to the rustle of the alders.`);
  events.push({ type: 'objStep', seat: c.holder.seat, cell: c.holder.pos, text: 'Home' });
  achieve(state, ctx, events);
  return true;
}

// --- who he comes for, and where -----------------------------------------------------

// With the Child carried, only the carrier (if they can be reached at all); else everyone.
export function erlPrey(state, all) {
  const c = childOf(state);
  return c?.holder && all.includes(c.holder) ? [c.holder] : all;
}
// With the Child on the ground: their space, where his Pursue goes. Else -1.
export function erlGoal(state, monster) {
  if (!isErlking(monster)) return -1;
  const c = childOf(state);
  return c && !c.holder ? c.cell : -1;
}
// Come With Me: a free space beside the Child (null: beside the nearest player, as usual).
export function erlLanding(state, board, from, monster) {
  if (!isErlking(monster)) return null;
  const c = childOf(state);
  if (!c) return null;
  const g = board.grid;
  const { x, y } = g.coords(c.cell);
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.filter((m) => m !== monster).map((m) => m.pos)]);
  let best = -1, bd = Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const n = g.index(x + dx, y + dy);
    if (!g.cells[n].walkable || taken.has(n) || g.cells[n].area === 'water') continue;
    const d = cellRange(g, from, n);
    if (d < bd) { bd = d; best = n; }
  }
  return best >= 0 ? best : null;
}

// For the monster row: the Child and their Enchantment.
export function erlkingStatus(state, monster) {
  if (!isErlking(monster)) return '';
  const c = childOf(state);
  const e = erlOf(monster.kind);
  const lost = state.erlTaken ? ` · ${state.erlTaken}/${e.lost} taken` : '';
  if (!c) return `👑${lost}`;
  const who = c.holder ? `with ${c.holder.name}` : c.thing.lured ? 'Lured, walking to him' : 'alone';
  return `🧒 ${who}: Enchantment ${c.thing.ench ?? 0}/${e.cap}${lost}`;
}
