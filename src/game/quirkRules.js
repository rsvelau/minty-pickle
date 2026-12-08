// Quirks in play (cards/quirks.js; designer, 2026-12-04). Each player carries their character's quirk ids
// (player.quirks); the rules ask with playerHas(pl, id). The small ones live where they bite:
//   stats.js characterOf     Heavy-Footed, Old Wound, Light Traveller, Dropout (grades in play)
//   combat.js turnLimits     Night Eyes, Hot-Headed, Night Owl, Death Wish, Numb, Bad Influence
//   combat.js defenseValue   Numb (Doomed)
//   combat.js applyDamage    Glass Jaw, Thin-Skinned, Grave Chill, Butterfingers (dropObol, here)
//   monsterTurn.js           Lightning Rod (targets), Jumpy (jumpAway, here), Thin-Skinned (area: true)
//   obolcraft.js             Numb (heals cost more), Hoarder (last of a colour), Grave Chill (no Spiritual heal)
//   equipmentPlay.js         Hot-Headed, Non-Confrontational (damage, heals, defense), Clumsy, Dropout (Blueprints),
//                            Grave Chill (heals), Sentimental (weakness discards)
//   rules.js                 Restless, Impatient, Gambler, Jinxed, Compulsive, Hoarder / Sentimental (Hand over),
//                            Loner (moves), and the hooks below at the turn's and the round's end.
// With Character stats off, no one has quirks (as no one has grades).
import { playerHas, quirksOf, QUIRK_BY_ID } from './cards/quirks.js';
import { DEATHS_DOOR, RANGE, cellRange } from './cards/injuries.js';
import { cellLabel } from '../core/state.js';

const OBOL_LABEL = { attack: 'Attack', event: 'Event', equipment: 'Equipment', evidence: 'Evidence' };

// The game's dice (the same generator as rules.js random, on state.rng).
function rnd(state) {
  let t = (state.rng = (state.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };
const names = (pl) => (pl.quirks ?? []).map((id) => QUIRK_BY_ID[id]?.name ?? id);

// A new game: each player's quirks from their character (none with stats off), and what they start with (Death Wish).
export function setupQuirks(state, log) {
  for (const pl of state.players) {
    const ch = state.config?.stats !== false && pl.character ? state.characters?.[pl.character] : null;
    const ids = quirksOf(ch).map((q) => q.id).filter((id) => QUIRK_BY_ID[id]);
    if (ids.length) pl.quirks = ids; else delete pl.quirks;
    if (!ids.length) continue;
    if (playerHas(pl, 'death-wish')) pl.injuries.S = Math.max(1, pl.injuries.S);
    log?.(state, `${pl.name}'s quirks: ${names(pl).join(', ')}.`);
  }
}

// Spaces one step from `cell` (walls, doors and blocked spaces respected; no keys).
function neighbours(board, cell) {
  const { x, y } = board.grid.coords(cell);
  const f = board.grid.moveField(x, y, { keys: false, maxSteps: 1 });
  const out = [];
  for (let i = 0; i < f.dist.length; i++) if (f.dist[i] === 1) out.push(i);
  return out;
}
const free = (pl) => !pl.dead && !pl.dying && !pl.escaped && !pl.hiding && !pl.seized && (pl.enveloped === undefined || pl.enveloped === null) && !pl.pinned;

// The end of a player's turn (their defense set): Claustrophobic, Agoraphobic, Creature of Habit and Loner take 2
// off their Defense until their next turn; anyone ending a turn on a dropped Obol (Butterfingers) picks it up.
export function endTurnQuirks(state, board, pl, { log }, events) {
  if (pl.dead) return;
  const indoor = board.grid.cells[pl.pos]?.area === 'indoor';
  const lose = [];
  if (playerHas(pl, 'claustrophobic') && indoor) lose.push('Claustrophobic');
  if (playerHas(pl, 'agoraphobic') && !indoor) lose.push('Agoraphobic');
  if (playerHas(pl, 'creature-of-habit')) {
    const been = (pl.endedAt ??= []);
    if (been.includes(pl.pos)) lose.push('Creature of Habit');
    else been.push(pl.pos);
  }
  if (playerHas(pl, 'loner') && state.players.some((o) => o !== pl && !o.dead && !o.escaped && o.pos === pl.pos)) lose.push('Loner');
  // (Designer, 2026-12-08: with one Defense slot, losing the lowest die cost the whole defense.) Each now takes 2 off
  // the Defense pool until their next turn (combat.js defenseCalc; at least 0).
  for (const why of lose) {
    (pl.defensePenalty ??= []).push({ why, v: 2 });
    log(state, `${why}: ${pl.name}'s Defense counts 2 less until their next turn.`);
    events.push({ type: 'quirk', seat: pl.seat, quirk: why, text: `${why}: Defense −2` });
  }
  pickUpObols(state, board, pl, { log }, events);
}

// Butterfingers: a hit got through: an Obol at random falls to the space.
export function dropObol(state, pl, log, events) {
  if (!playerHas(pl, 'butterfingers') || !pl.inventory?.obolcraft?.length) return;
  const k = Math.floor(rnd(state) * pl.inventory.obolcraft.length);
  const [o] = pl.inventory.obolcraft.splice(k, 1);
  (state.droppedObols ??= []).push({ cell: pl.pos, type: o.type });
  log(state, `Butterfingers: ${pl.name} drops an ${OBOL_LABEL[o.type] ?? o.type} Obol.`);
  events?.push({ type: 'quirk', seat: pl.seat, quirk: 'butterfingers', cell: pl.pos, text: 'Butterfingers: an Obol dropped' });
}
function pickUpObols(state, board, pl, { log }, events) {
  const here = (state.droppedObols ?? []).filter((o) => o.cell === pl.pos);
  if (!here.length) return;
  state.droppedObols = state.droppedObols.filter((o) => o.cell !== pl.pos);
  for (const o of here) pl.inventory.obolcraft.push({ type: o.type, at: label(board, pl.pos), turn: state.round });
  log(state, `${pl.name} picks up ${here.length === 1 ? 'a dropped Obol' : `${here.length} dropped Obols`} (${here.map((o) => OBOL_LABEL[o.type] ?? o.type).join(', ')}).`);
  events.push({ type: 'quirk', seat: pl.seat, quirk: 'pickup', cell: pl.pos, text: 'Dropped Obols picked up' });
}

// The end of a round (after the monster's turn): Sleepwalker drifts, Bleeder bleeds.
export function roundEndQuirks(state, board, { log, midnight }, events) {
  for (const pl of state.players) {
    if (!pl.quirks?.length || pl.dead || pl.escaped) continue;
    if (playerHas(pl, 'sleepwalker') && free(pl)) {
      const here = board.light[pl.pos] ?? 0;
      const to = neighbours(board, pl.pos).filter((i) => (board.light[i] ?? 0) < here)
        .sort((a, b) => (board.light[a] ?? 0) - (board.light[b] ?? 0) || a - b)[0];
      if (to !== undefined) {
        events.push({ type: 'quirkMove', seat: pl.seat, from: pl.pos, to, quirk: 'sleepwalker' });
        pl.prev = pl.pos; pl.pos = to;
        log(state, `Sleepwalker: ${pl.name} drifts into the dark, to ${label(board, to)}.`);
      }
    }
    // Midnight's round, and every 4th after it.
    if (playerHas(pl, 'bleeder') && midnight && (pl.injuries?.P ?? 0) > 0 && pl.injuries.P < DEATHS_DOOR
      && (state.round - (state.midnightRound ?? state.round)) % 4 === 0) {
      pl.injuries.P++;
      log(state, `Bleeder: ${pl.name}'s Physical injury worsens to tier ${pl.injuries.P}.`);
      events.push({ type: 'quirk', seat: pl.seat, quirk: 'bleeder', text: `Bleeder: Physical tier ${pl.injuries.P}` });
    }
  }
}

// Jumpy: a monster ended a move within Mid range: they step 1 space away from it (the space farthest from it).
export function jumpAway(state, board, monster, { log }, events) {
  for (const pl of state.players) {
    if (!playerHas(pl, 'jumpy') || !free(pl)) continue;
    const d = cellRange(board.grid, pl.pos, monster.pos);
    if (d > RANGE.mid) continue;
    const to = neighbours(board, pl.pos).map((i) => ({ i, d: cellRange(board.grid, i, monster.pos) }))
      .filter((o) => o.d > d).sort((a, b) => b.d - a.d || a.i - b.i)[0];
    if (!to) continue;
    events.push({ type: 'quirkMove', seat: pl.seat, from: pl.pos, to: to.i, quirk: 'jumpy' });
    pl.prev = pl.pos; pl.pos = to.i;
    log(state, `Jumpy: ${pl.name} jumps back from the monster, to ${label(board, to.i)}.`);
  }
}

// Hoarder: may `pay` (indices into the Obols) be spent? Not if it takes the last of a colour they hold.
export function hoarderAllows(pl, pay) {
  if (!playerHas(pl, 'hoarder')) return true;
  const obols = pl.inventory.obolcraft;
  const kinds = new Set(obols.map((o) => o.type));
  const left = obols.filter((_, i) => !pay.includes(i));
  return [...kinds].every((t) => left.some((o) => o.type === t));
}

// Sentimental: their first Equipment card of the game (marked when it comes: rules.js keepsake()).
export const isKeepsake = (pl, item) => playerHas(pl, 'sentimental') && !!item?.keepsake;
export function markKeepsake(pl) {
  if (!playerHas(pl, 'sentimental') || pl.keepsakeSet) return;
  const first = pl.inventory?.equipment?.[0];
  if (!first) return;
  first.keepsake = true;
  pl.keepsakeSet = true;
}
