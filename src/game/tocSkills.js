// The TOC's active skills (docs/TOC.md; designer, 2026-12-05 / 06). Each is a free action on the user's own turn,
// shared by the whole team (one Ping; the uses of Sanctify and the Pillar), like using Equipment.
//
//   🔍 Ping (Sleuthing)        reveal every hidden marker within its radius of any space (a square, as ranges count;
//                              walls don't matter); a disguise there breaks, clones there vanish (both: the Rakshasa
//                              is stunned). B radius 3 every 5 rounds; A every 3; S radius 6; SS every 2. It starts
//                              the game recharging. Online: the host only (online play isn't wired yet).
//   ✝ Sanctify (Faith)         on a known, uninvestigated Investigation space: the Attack Obol drawn there is still
//                              collected, but its attack doesn't happen. B 1 a game … SS 4.
//   ✝ Pillar of Light (Faith)  after midnight, on any space with no monster: no monster enters or crosses it (as a
//                              Salt Circle) for the monster's next 3 turns; it lights its space; a monster's Close
//                              Physical attack on someone standing in it fails: the monster is stunned and, if weak
//                              to Holy, takes a weakness hit. B 1 a game … SS 4.
//   ✶ Arcane                   Black Dice markers known from the start (B 1, the nearest the van; S 2; SS all);
//                              from A the team picks where each Care Package lands (the player whose turn it is);
//                              at SS one more falls at midnight.
//
//   state.tocUses = { pingAt: round of the last Ping, sanctify: uses, pillar: uses }
//   state.sanctified = [cells]; the Pillar: a state.saltCircles entry with { pillar: true }
//   state.cratePick = { round } while the team chooses where a Care Package lands
import { tocLadder, TOC_PING, TOC_FAITH_USES, TOC_ARCANE } from './toc.js';
import { cellRange } from './cards/injuries.js';
import { hidesUntilSeen, rememberCells, sightOn } from './sight.js';
import { isIllusion, dispelIllusion, dropDisguise } from './rakshasa.js';
import { pingFaster, pingSteps, sanctifyMore, discern, leyExtra, addSteps } from './synergies.js';

export const PILLAR_TURNS = 3;

export function setupTocSkills(state) {
  if (!state.toc) return;
  state.tocUses = { pingAt: state.round, sanctify: 0, pillar: 0 };
}

// --- Ping ---------------------------------------------------------------------------------------------------------
export const pingSpec = (state) => tocLadder(state, 'sleuthing', TOC_PING);
// Rounds until the Ping is ready (0: now), or null with no Ping.
export function pingWait(state) {
  const p = pingSpec(state);
  if (!p) return null;
  const every = Math.max(1, p.every - pingFaster(state));   // Radio Relay (synergies.js): recharges sooner
  return Math.max(0, (state.tocUses?.pingAt ?? state.round) + every - state.round);
}
export function ping(state, board, cell, ctx, events) {
  const p = pingSpec(state);
  if (!p) return 'the TOC has no Ping (its Sleuthing is below B)';
  const g = board.grid;
  if (!(cell >= 0 && cell < g.cells.length)) return 'choose a space to Ping';
  const wait = pingWait(state);
  if (wait > 0) return `the Ping is recharging: ready in ${wait} round${wait === 1 ? '' : 's'}`;
  state.tocUses.pingAt = state.round;
  const pl = state.players[state.cur];
  const inside = (i) => cellRange(g, cell, i) <= p.radius;
  // Hidden markers: known to the whole team.
  const found = [];
  if (sightOn(state)) {
    const seen = new Set(state.seenMarkers ?? []);
    g.cells.forEach((c, i) => { if (hidesUntilSeen(c.marker) && !seen.has(i) && inside(i)) { seen.add(i); found.push(i); } });
    state.seenMarkers = [...seen];
    rememberCells(state, g, inside);
  }
  ctx.log(state, `${pl.name} Pings the TOC around ${ctx.label(board, cell)}: ${found.length ? `${found.length} marker${found.length === 1 ? '' : 's'} found` : 'no hidden markers there'}.`);
  if (found.length) events.push({ type: 'sighted', seat: pl.seat, cells: found });
  events.push({ type: 'ping', seat: pl.seat, cell, radius: p.radius });
  const relay = pingSteps(state);   // Radio Relay S, SS: the one who pinged moves 2 further
  if (relay) { const when = addSteps(state, relay); ctx.log(state, `Radio Relay: ${pl.name} moves +${relay}${when === 'now' ? ' now' : ' on their next move'}.`); }
  // The Lesser Rakshasa: a disguise breaks (until an action puts it back); clones vanish.
  for (const m of [...state.monsters]) {
    if (!inside(m.pos)) continue;
    if (isIllusion(state, m)) dispelIllusion(state, m, ctx, events);
    else if (m.disguise !== null && m.disguise !== undefined) dropDisguise(state, m, ctx, 'the Ping shows it for what it is');
  }
  return null;
}

// --- Faith: Sanctify and the Pillar of Light -------------------------------------------------------------------------
export const faithUses = (state) => tocLadder(state, 'faith', TOC_FAITH_USES);
export const faithLeft = (state, what) => Math.max(0, faithUses(state) + (what === 'sanctify' && faithUses(state) ? sanctifyMore(state) : 0) - (state.tocUses?.[what] ?? 0));   // (Discernment: more Sanctify)

// Investigation spaces Sanctify can go on: known to the team, not investigated, not already sanctified.
export function sanctifyTargets(state, board) {
  const g = board.grid;
  const out = [];
  g.cells.forEach((c, i) => {
    if (c.marker !== 'investigation' || !c.walkable || state.used?.includes(i) || state.sanctified?.includes(i)) return;
    if (sightOn(state) && !(state.seenMarkers ?? []).includes(i)) return;
    out.push(i);
  });
  return out;
}
export function sanctify(state, board, cell, ctx, events) {
  if (!faithUses(state)) return 'the TOC has no Sanctify (its Faith is below B)';
  if (!faithLeft(state, 'sanctify')) return 'Sanctify is used up for this game';
  if (!sanctifyTargets(state, board).includes(cell)) return 'Sanctify goes on a known Investigation space no one has investigated';
  state.tocUses.sanctify++;
  (state.sanctified ??= []).push(cell);
  const pl = state.players[state.cur];
  ctx.log(state, `${pl.name} has the TOC Sanctify ${ctx.label(board, cell)}: an Attack Obol drawn there won't strike (${faithLeft(state, 'sanctify')} left).`);
  events.push({ type: 'sanctify', seat: pl.seat, cell });
  const seen = discern(state, board, cell);   // Discernment (synergies.js): hidden markers around it come to light
  if (seen.length) { ctx.log(state, `Discernment: ${seen.length} hidden marker${seen.length === 1 ? '' : 's'} found around it.`); events.push({ type: 'sighted', seat: pl.seat, cells: seen }); }
  return null;
}
// Investigating here: is it sanctified? (Used up by the investigation.)
export function takeSanctified(state, cell) {
  if (!state.sanctified?.includes(cell)) return false;
  state.sanctified = state.sanctified.filter((c) => c !== cell);
  return true;
}

export const pillarAt = (state, cell) => (state.saltCircles ?? []).some((c) => c.pillar && c.cell === cell && c.round <= state.round && c.until >= state.round);
export function pillarTargets(state, board) {
  if (!state.midnightDone) return [];
  const out = [];
  board.grid.cells.forEach((c, i) => {
    if (!c.walkable || state.monsters.some((m) => m.pos === i) || pillarAt(state, i)) return;
    out.push(i);
  });
  return out;
}
export function pillar(state, board, cell, ctx, events) {
  if (!faithUses(state)) return 'the TOC has no Pillar of Light (its Faith is below B)';
  if (!state.midnightDone) return 'the Pillar of Light comes after midnight';
  if (!faithLeft(state, 'pillar')) return 'the Pillar of Light is used up for this game';
  if (!pillarTargets(state, board).includes(cell)) return 'the Pillar goes on an open space with no monster on it';
  state.tocUses.pillar++;
  // Through the monster's next 3 turns (it acts at the end of each round).
  state.saltCircles = [...(state.saltCircles ?? []).filter((c) => (c.until ?? c.round) >= state.round),
    { cell, round: state.round, until: state.round + PILLAR_TURNS - 1, pillar: true }];
  const pl = state.players[state.cur];
  ctx.log(state, `${pl.name} calls down a Pillar of Light at ${ctx.label(board, cell)}: no monster can enter or cross it for its next ${PILLAR_TURNS} turns (${faithLeft(state, 'pillar')} left).`);
  events.push({ type: 'pillar', seat: pl.seat, cell });
  return null;
}
// A monster's attack on `pl`: does the Pillar stop it? (Close Physical, on someone standing in a Pillar.)
export function pillarStops(state, board, monster, pl, type, opts) {
  if (!monster || type !== 'P' || opts?.area || !pillarAt(state, pl.pos)) return false;
  return cellRange(board.grid, monster.pos, pl.pos) <= 1;
}
// Lit by a Pillar (light.js litAt: the light bonuses, fear, Night Eyes).
export const pillarLights = (state, cell) => pillarAt(state, cell);

// --- Arcane ---------------------------------------------------------------------------------------------------------
export const arcaneSpec = (state) => tocLadder(state, 'arcane', TOC_ARCANE);
// At the start: the Black Dice markers the TOC knows (the nearest to the van first). Returns the cells.
export function arcaneStart(state, board, start) {
  const n = (arcaneSpec(state).known ?? 0) + leyExtra(state);   // Ley Surveyor (synergies.js): more of them
  if (!n || !sightOn(state) || start < 0) return [];
  const g = board.grid;
  const seen = new Set(state.seenMarkers ?? []);
  const marks = g.cells.map((c, i) => (c.marker === 'blackDice' && !seen.has(i) ? i : -1)).filter((i) => i >= 0)
    .sort((a, b) => cellRange(g, start, a) - cellRange(g, start, b) || a - b).slice(0, n);
  if (!marks.length) return [];
  for (const i of marks) seen.add(i);
  state.seenMarkers = [...seen];
  return marks;
}
// Where a Care Package may land (an Investigation marker without a crate).
export const crateSpots = (state, board) => board.grid.cells.map((c, i) => (c.marker === 'investigation' && !(state.crates ?? []).some((k) => k.cell === i) ? i : -1)).filter((i) => i >= 0);
