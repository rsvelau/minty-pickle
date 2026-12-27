// Synergies in play (cards/synergies.js; docs/SYNERGIES.md). Every rule a synergy changes lives here; the files that
// own each rule call in at one line (named at each function). Off with Character stats off or config.synergies false.
//
// Who has what:
//   field  fieldSyn(state, pl, id): the hunter's own character (state.characters), alive
//   toc    tocSyn(state, id): the best potency among the TOC's members (one at Death's Door counts a potency lower,
//          as the TOC's stats count a grade lower); uses are the team's
//   home   homeSyn(state, id): what Home Base sent with the hunt (setup.home.synergies, home/synergies.js huntSynergies)
//
// Uses a night: state.syn.uses[`<seat>:<id>`] (field) or [`toc:<id>`]. The active ones are the 'synergy' action
// ({ type: 'synergy', id, target }), a free action on your own turn like Equipment (useSynergy). Passive ones are read
// where their rule lives.
//
//   state.syn = { uses: {}, attacks: n (monster attacks on hunters), sentries: [{ cell, until, seat }],
//                 shrines: [{ cell, radius }], cams: [cells], scramble: round, lairSeen: bool }
//   pl.overwatch = { legs, firedRound } (on while set) · pl.guarding = { seat, round } · pl.blessUntil = round · state.syn.silverRounds / freeReloads = n (team stores)
//   pl.synHits = n (Blood Sample) · pl.spotted = round · pl.synMove = steps for the next commit
import { SYNERGY_BY_ID, synergiesOf, POTENCIES } from './cards/synergies.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { GRADE_MOD } from './cards/characters.js';
import { RANGE, cellRange, INJURY_TRACKS, DEATHS_DOOR } from './cards/injuries.js';
import { statsOn, characterData, modIn } from './stats.js';
import { isWeakTo, weaknessesOf } from './rakshasa.js';
import { canSee, hidesUntilSeen, rememberCells, sightOn } from './sight.js';
import { doorsAround } from './doors.js';
import { beamPierce } from './lights.js';
import { ruleOutSuspects, ruleOutLeft } from './mystery.js';
import { abilityAt, gradeBlocks, reloadedThisTurn, reachOf, shotDamage, hurtMonster, reqFor } from './equipmentPlay.js';
import { checkRequirement } from './cards/requirements.js';

const RANK = { A: 0, S: 1, SS: 2 };
export const synergiesOn = (state) => statsOn(state) && state?.config?.synergies !== false;
// A ladder's value at a potency: [A, S, SS] (null with none).
export const at = (g, ladder) => (g && RANK[g] !== undefined ? ladder[RANK[g]] : null);
const lower = (g) => (g === 'SS' ? 'S' : g === 'S' ? 'A' : null);

export function fieldSyn(state, pl, id) {
  if (!synergiesOn(state) || !pl || pl.dead || !pl.character || SYNERGY_BY_ID[id]?.place !== 'field') return null;
  // Playtests (tools/playtest.mjs SYNERGY=<id>:<grade>): every hunter has it.
  const forced = state.config?.synergyForce?.[id];   // (synergySeat: only that hunter has it: SYNERGY_SEAT)
  if (forced && (state.config.synergySeat === undefined || state.config.synergySeat === pl.seat)) return forced;
  return synergiesOf(characterData(state, pl.character)).find((x) => x.id === id)?.grade ?? null;
}
export function tocSyn(state, id) {
  if (!synergiesOn(state) || SYNERGY_BY_ID[id]?.place !== 'toc') return null;
  const forced = state.config?.synergyForce?.[id];
  if (forced) return forced;
  let best = -1;
  for (const m of state.toc?.members ?? []) {
    const x = synergiesOf(state.characters?.[m]).find((s) => s.id === id);
    if (!x) continue;
    const door = Object.values(state.toc.injuries?.[m] ?? {}).some((t) => t >= DEATHS_DOOR);
    const g = door ? lower(x.grade) : x.grade;
    if (g) best = Math.max(best, RANK[g]);
  }
  return best >= 0 ? POTENCIES[best] : null;
}
export const homeSyn = (state, id) => (synergiesOn(state) ? state.home?.synergies?.[id] ?? state.config?.synergyForce?.[id] ?? null : null);

const syn = (state) => (state.syn ??= { uses: {}, attacks: 0 });
const usesKey = (who, id) => `${who}:${id}`;
export const usesOf = (state, who, id) => state.syn?.uses?.[usesKey(who, id)] ?? 0;
const spend = (state, who, id) => { const s = syn(state); s.uses[usesKey(who, id)] = (s.uses[usesKey(who, id)] ?? 0) + 1; };

// --- the active synergies (the 'synergy' action) -------------------------------------------------------------------
// Each: { place, max(g, state) uses a night (Infinity: no limit), targets(state, board, pl, g): [{ ... , name }],
//         run(state, board, pl, g, target, ctx, events): an error or null }
const once = (n) => (g) => at(g, n);
const ACTIVE = {
  // 1. Overwatch (the designer's rule, 2026-12-18: a toggle). After midnight, switch it on (or off) on your turn, free;
  // it stays on. While on, the first time each round the monster is in your sight where one of your loaded projectile
  // skills reaches (A: no farther than Mid) -- as it steps, or where it stands as its turn begins -- you fire the
  // strongest of them at it: its own damage (the stat applies) and element, synergy bonuses, toughness; no dice, it
  // hits. The only cost: that gun is empty after (Reload as usual; Handloader applies). The leg shot by variant
  // (config.overwatch, OVERWATCH_VARIANTS): V1 aim to kill or for the legs (chosen when switched on: half damage,
  // −2 / −3 steps, SS stops it); V2 every shot slows too, full damage; V3 no leg shot; V4 the pinning shot (A half
  // damage and −3 steps, S full and −5, SS full and it stops). Previous build (dice set aside, 2 / 3 / 4 a night): no
  // measurable change in any variant (docs/SYNERGIES.md).
  overwatch: {
    place: 'field', max: () => Infinity,
    targets: (state, board, pl) => {
      if (overwatchVariant(state) === 'V0') return [];   // (a control for playtests: the hunter keeps a gun, never fires)
      if (!state.midnightDone || !hasOverwatchGun(pl)) return pl.overwatch ? [{ off: true, name: 'Overwatch off' }] : [];
      const v1 = overwatchVariant(state) === 'V1';
      const on = pl.overwatch;
      const out = [];
      if (!on || (v1 && on.legs)) out.push({ legs: false, name: v1 ? 'Overwatch on: aim to kill' : 'Overwatch on' });
      if (v1 && (!on || !on.legs)) out.push({ legs: true, name: 'Overwatch on: aim for the legs (half damage, slows it)' });
      if (on) out.push({ off: true, name: 'Overwatch off' });
      return out;
    },
    run(state, board, pl, g, t, ctx) {
      if (t?.off) { delete pl.overwatch; ctx.log(state, `${pl.name} stands down from Overwatch.`); return null; }
      if (!state.midnightDone) return 'Overwatch: after midnight';
      if (!hasOverwatchGun(pl)) return 'Overwatch needs a projectile weapon that reloads';
      const legs = overwatchVariant(state) === 'V1' && !!t?.legs;
      pl.overwatch = { legs, firedRound: pl.overwatch?.firedRound ?? -1 };
      ctx.log(state, `${pl.name} is on Overwatch${legs ? ', aiming for the legs' : ''}: a loaded gun fires the first time each round the monster comes into sight in range.`);
      return null;
    },
  },
  // 3. Field Tonic: pay any 1 Obol (the colour you have most of), heal a Physical tier (SS: or Mental) on yourself or a
  // teammate on your space.
  // Retuned 2026-12-18: 2 Obols (was 1), 1 / 1 / 2 a night (was 1 / 2 / 3): it doubled clean wins.
  'field-tonic': {
    place: 'field', max: once([1, 1, 2]),
    targets: (state, board, pl, g) => (pl.inventory.obolcraft.length >= tonicCost(g) ? state.players.filter((p) => !p.dead && !p.dying && p.pos === pl.pos && tonicTrack(p, g))
      .map((p) => ({ seat: p.seat, name: p === pl ? 'yourself' : p.name })) : []),
    run(state, board, pl, g, t, ctx) {
      const p = state.players[t?.seat ?? pl.seat];
      if (!p || p.dead || p.pos !== pl.pos) return 'Field Tonic: you or a teammate on your space';
      const track = tonicTrack(p, g, t?.track);
      if (!track) return `${p.name} has no injury it can treat`;
      if (pl.inventory.obolcraft.length < tonicCost(g)) return `Field Tonic costs ${tonicCost(g)} Obols`;
      for (let k = 0; k < tonicCost(g); k++) payMost(pl);
      p.injuries[track]--;
      ctx.log(state, `${pl.name}'s Field Tonic: ${p.name}'s ${INJURY_TRACKS[track].label} injury eases (${tonicCost(g)} Obol${tonicCost(g) === 1 ? '' : 's'} spent).`);
      return null;
    },
  },
  // 17. Blink: appear on an open space within 2 (SS 3), walls no bar; not while held. Ends your movement.
  blink: {
    place: 'field', max: once([1, 2, 3]),
    targets: (state, board, pl, g) => (held(state, pl) ? [] : openCells(state, board, pl.pos, g === 'SS' ? 3 : 2).filter((i) => i !== pl.pos).map((cell) => ({ cell, name: `space ${cell}` }))),
    run(state, board, pl, g, t, ctx, events) {
      if (held(state, pl)) return 'Blink: not while held';
      const r = g === 'SS' ? 3 : 2;
      if (!openCells(state, board, pl.pos, r).includes(t?.cell) || t.cell === pl.pos) return `Blink: an open space within ${r}`;
      events.push({ type: 'blink', seat: pl.seat, from: pl.pos, to: t.cell });
      pl.prev = pl.pos; pl.pos = t.cell;
      state.noMove = true; state.steps = 0;
      ctx.log(state, `${pl.name} Blinks to ${ctx.label(board, t.cell)}.`);
      return null;
    },
  },
  // 23. Tripwire: on your space; the monster entering it loses 2 steps (SS: once a night it stops there).
  tripwire: {
    place: 'field', max: once([1, 2, 3]),
    targets: (state, board, pl) => ((state.hazards ?? []).some((h) => h.cell === pl.pos && !h.used && h.id === 'syn-tripwire') ? [] : [{ cell: pl.pos, name: 'your space' }]),
    run(state, board, pl, g, t, ctx, events) {
      (state.hazards ??= []).push({ id: 'syn-tripwire', cell: pl.pos, by: 'player', seat: pl.seat, used: false });
      events.push({ type: 'hazard', id: 'syn-tripwire', cell: pl.pos, by: 'player' });
      ctx.log(state, `${pl.name} strings a tripwire at ${ctx.label(board, pl.pos)}.`);
      return null;
    },
  },
  // 25. Wayside Shrine: your space stays lit for the night (S: and the spaces round it); a monster's attack on someone
  // standing there, or a monster stepping onto it, puts it out.
  'wayside-shrine': {
    place: 'field', max: once([1, 1, 2]),
    targets: (state, board, pl) => ((state.syn?.shrines ?? []).some((s) => s.cell === pl.pos) ? [] : [{ cell: pl.pos, name: 'your space' }]),
    run(state, board, pl, g, t, ctx, events) {
      (syn(state).shrines ??= []).push({ cell: pl.pos, radius: g === 'A' ? 0 : 1, seat: pl.seat });
      events.push({ type: 'shrine', cell: pl.pos });
      ctx.log(state, `${pl.name} builds a wayside shrine at ${ctx.label(board, pl.pos)}: a light${g === 'A' ? '' : ' round it'} for the rest of the night.`);
      return null;
    },
  },
  // 28. Guardian Angel: on your turn, go up to 3 / 4 / 5 steps to an injured teammate and guard them: the next hit on
  // them before your next turn takes your Defense pool instead (as Protective). Ends your movement.
  'guardian-angel': {
    place: 'field', max: once([1, 2, 3]),
    targets: (state, board, pl, g) => (held(state, pl) ? [] : state.players).filter((p) => p !== pl && !p.dead && !p.dying && hurt(p) && reachable(board, pl.pos, p.pos, at(g, [3, 4, 5])))
      .map((p) => ({ seat: p.seat, name: p.name })),
    run(state, board, pl, g, t, ctx, events) {
      const p = state.players[t?.seat];
      const n = at(g, [3, 4, 5]);
      if (!p || p === pl || p.dead || !hurt(p) || !reachable(board, pl.pos, p.pos, n)) return `Guardian Angel: an injured teammate within ${n} spaces`;
      if (held(state, pl)) return 'Guardian Angel: not while held';
      events.push({ type: 'blink', seat: pl.seat, from: pl.pos, to: p.pos });
      pl.prev = pl.pos; pl.pos = p.pos;
      pl.guarding = { seat: p.seat, round: state.round };
      state.noMove = true; state.steps = 0;
      ctx.log(state, `${pl.name} rushes to ${p.name}'s side: their next hit before ${pl.name}'s next turn lands on ${pl.name}'s Defense.`);
      return null;
    },
  },
  // --- the TOC's ---
  // 2. Ward Caster: +2 (SS +3) Defense against every type for a hunter, through the monster's next turn.
  'ward-caster': {
    place: 'toc', max: once([1, 2, 3]),
    targets: (state) => state.players.filter((p) => !p.dead && !p.dying).map((p) => ({ seat: p.seat, name: p.name })),
    run(state, board, pl, g, t, ctx) {
      const p = state.players[t?.seat ?? pl.seat];
      if (!p || p.dead) return 'Ward Caster: a living hunter';
      const v = g === 'SS' ? 3 : 2;
      (p.bonusDefense ??= []).push({ v, round: state.round, label: 'Ward (TOC)' });
      ctx.log(state, `The TOC wards ${p.name}: +${v} Defense through the monster's next turn.`);
      return null;
    },
  },
  // 4. Field Fortifier: Nail Shut a door beside you with no card, at the best Engineering in the van (SS +4 health).
  'field-fortifier': {
    place: 'toc', max: once([1, 2, 3]),
    targets: (state, board, pl) => doorsAround(state, board, pl.pos).filter((d) => d.status !== 'breached' && d.status !== 'blocked')
      .map((d) => ({ edge: d.edge, name: `${d.side} door` })),
    run(state, board, pl, g, t, ctx, events) {
      const d = doorsAround(state, board, pl.pos).find((x) => x.edge === t?.edge && x.status !== 'breached' && x.status !== 'blocked');
      if (!d) return 'Field Fortifier: a door beside you that is not shut fast';
      const hp = Math.max(1, 10 + 2 * (GRADE_MOD[vanBest(state, 'engineering')] ?? 0)) + (g === 'SS' ? 4 : 0);
      (state.doors ??= {})[d.edge] = 'blocked';
      (state.doorHp ??= {})[d.edge] = hp; (state.doorMax ??= {})[d.edge] = hp;
      if (state.doorElement) delete state.doorElement[d.edge];
      events.push({ type: 'doors', edge: d.edge, change: 'block' });
      ctx.log(state, `The TOC talks ${pl.name} through nailing the ${d.side} door shut (${hp} health).`);
      return null;
    },
  },
  // 6. Scramble Drill (SS): one more scramble, +2 steps to every hunter this round.
  'scramble-drill': {
    place: 'toc', max: (g) => (g === 'SS' ? 1 : 0),
    targets: (state) => (state.midnightDone ? [{ self: true, name: 'call a scramble' }] : []),
    run(state, board, pl, g, t, ctx) {
      if (!state.midnightDone) return 'Scramble Drill: after midnight';
      syn(state).scramble = state.round;
      ctx.log(state, 'The TOC calls a scramble: every hunter moves +2 this round.');
      return null;
    },
  },
  // 8. Ley Surveyor (S, SS): attune a known Black Dice marker from 1 space away (SS: Mid, 2).
  'ley-surveyor': {
    place: 'toc', max: once([0, 1, 2]),   // (retuned 2026-12-18: was without limit, from Mid at SS: +14 games)
    targets: (state, board, pl, g) => leyMarkers(state, board, pl, g).map((cell) => ({ cell, name: `Black Dice marker ${cell}` })),
    run(state, board, pl, g, t, ctx, events) {
      if (!leyMarkers(state, board, pl, g).includes(t?.cell)) return 'Ley Surveyor: a known Black Dice marker beside you';
      state.used.push(t.cell);
      state.blackCount++;
      events.push({ type: 'collect', seat: pl.seat, cell: t.cell, marker: 'blackDice', text: 'Black Dice', keyGroup: -1 });
      ctx.log(state, `${pl.name} attunes the Black Dice at ${ctx.label(board, t.cell)} from afar (Ley Surveyor): every player now rolls ${state.blackCount} black dice.`);
      return null;
    },
  },
  // 10. Sentry Gun: after midnight, on your space; at the end of each round it fires 2d6 (toughness applies) at a
  // monster in sight within Mid, for 3 (S, SS: 4) rounds; a monster stepping onto it or attacking there smashes it.
  'sentry-gun': {
    place: 'toc', max: once([1, 1, 2]),
    targets: (state, board, pl) => (state.midnightDone && !(state.syn?.sentries ?? []).some((s) => s.cell === pl.pos) ? [{ cell: pl.pos, name: 'your space' }] : []),
    run(state, board, pl, g, t, ctx, events) {
      if (!state.midnightDone) return 'the Sentry Gun comes after midnight';
      (syn(state).sentries ??= []).push({ cell: pl.pos, until: state.round + (g === 'A' ? 3 : 5) - 1, seat: pl.seat });
      events.push({ type: 'sentry', cell: pl.pos });
      ctx.log(state, `${pl.name} sets up the TOC's sentry gun at ${ctx.label(board, pl.pos)}.`);
      return null;
    },
  },
  // 11. Spotter (reworked: attacks need no line of sight here): your projectile shots this turn reach 2 farther.
  spotter: {
    place: 'toc', max: once([2, 4, 6]),
    targets: (state, board, pl) => (pl.spotted === state.round ? [] : [{ self: true, name: 'spot for this turn' }]),
    run(state, board, pl, g, t, ctx) {
      if (pl.spotted === state.round) return 'already spotted this turn';
      pl.spotted = state.round;   // (the round, not state.turn: that ticks over at the roll, after an idle-phase spot)
      ctx.log(state, `The TOC spots for ${pl.name}: their shots reach 2 farther and hit 1 harder this turn.`);
      return null;
    },
  },
  // 13. Benediction of Arms: a hunter's projectile hits count as Holy through their next 2 turns (SS: +1 damage).
  benediction: {
    place: 'toc', max: once([1, 2, 3]),
    targets: (state) => state.players.filter((p) => !p.dead && !p.dying && shotOf(p)).map((p) => ({ seat: p.seat, name: p.name })),
    run(state, board, pl, g, t, ctx) {
      const p = state.players[t?.seat ?? pl.seat];
      if (!p || p.dead || !shotOf(p)) return 'Benediction: a hunter with a projectile weapon';
      p.blessUntil = (p.turnsTaken ?? 0) + (p === pl ? 1 : 2);   // (this turn counts as one of yours)
      ctx.log(state, `The TOC blesses ${p.name}'s weapons: their shots count as Holy through ${p === pl ? 'this turn and the next' : 'their next 2 turns'}.`);
      return null;
    },
  },
  // 15. Spirit Box: rule out 1 suspect the evidence still fits (never the real one), once Evidence has been turned.
  'spirit-box': {
    place: 'toc', max: once([1, 2, 3]),
    targets: (state) => (state.mystery?.found?.length && ruleOutLeft(state) ? [{ self: true, name: 'listen' }] : []),
    run(state, board, pl, g, t, ctx, events) {
      const m = state.mystery;
      if (!m?.found?.length || m.revealed || m.identified) return 'the Spirit Box needs evidence turned, and a monster still unknown';
      const out = ruleOutSuspects(state, 1, { log: ctx.log, randInt: ctx.randInt }, events, 'The Spirit Box');
      if (!out.length) return 'no suspect left to rule out';
      return null;
    },
  },
  // 23. Surveillance Cams: a camera on any space: hidden markers within 3 are known (reworked as a placed Ping).
  'surveillance-cams': {
    place: 'toc', max: once([1, 2, 3]),
    targets: () => [{ anyCell: true, name: 'any space' }],
    run(state, board, pl, g, t, ctx, events) {
      const g2 = board.grid;
      if (!(t?.cell >= 0 && t.cell < g2.cells.length)) return 'choose a space for the camera';
      const found = revealAround(state, board, t.cell, 3);
      (syn(state).cams ??= []).push(t.cell);
      if (found.length) events.push({ type: 'sighted', seat: pl.seat, cells: found });
      ctx.log(state, `The TOC patches into a camera at ${ctx.label(board, t.cell)}: ${found.length ? `${found.length} marker${found.length === 1 ? '' : 's'} found` : 'nothing hidden there'}.`);
      return null;
    },
  },
};
export const ACTIVE_SYNERGIES = Object.keys(ACTIVE);

const OBOL_COLOURS = ['attack', 'event', 'equipment', 'evidence'];
const hurt = (p) => Object.values(p.injuries ?? {}).some((t) => t > 0);
const tonicTrack = (p, g, want = null) => {
  const ok = g === 'SS' ? ['P', 'M'] : ['P'];
  if (want && ok.includes(want)) return (p.injuries?.[want] ?? 0) > 0 ? want : null;
  return ok.find((t) => (p.injuries?.[t] ?? 0) > 0) ?? null;
};
const tonicCost = (g) => (g === 'A' ? 2 : 1);
function payMost(pl) {
  const bag = pl.inventory.obolcraft;
  const counts = {};
  for (const o of bag) counts[o.type] = (counts[o.type] ?? 0) + 1;
  const most = Object.entries(counts).sort((x, y) => y[1] - x[1])[0][0];
  bag.splice(bag.findIndex((o) => o.type === most), 1);
}
const held = (state, pl) => !!pl.seized || (pl.enveloped !== undefined && pl.enveloped !== null) || (pl.ridden !== undefined && pl.ridden !== null)
  || !!pl.hiding || state.monsters.some((m) => m.carrying === pl.seat);
function openCells(state, board, from, r) {
  const g = board.grid;
  const out = [];
  g.cells.forEach((c, i) => { if (c.walkable && cellRange(g, from, i) <= r && !state.monsters.some((m) => m.pos === i)) out.push(i); });
  return out;
}
// Within n spaces.
// (Spaces, not a walked path: the board's move field depends on whose view it is: a bot's planning could disagree.)
const reachable = (board, a, b, n) => cellRange(board.grid, a, b) <= n;
// The best grade a TOC member has in a stat (raw: below B too).
function vanBest(state, stat) {
  const order = ['E', 'D', 'C', 'B', 'A', 'S', 'SS'];
  let best = 'B';
  let first = true;
  for (const m of state.toc?.members ?? []) {
    const g = state.characters?.[m]?.stats?.[stat];
    if (g && (first || order.indexOf(g) > order.indexOf(best))) { best = g; first = false; }
  }
  return best;
}
function leyMarkers(state, board, pl, g) {
  const r = RANGE.close;
  const known = new Set(state.seenMarkers ?? []);
  return board.grid.cells.map((c, i) => (c.marker === 'blackDice' && !state.used.includes(i) && (!sightOn(state) || known.has(i)) && cellRange(board.grid, pl.pos, i) <= r && i !== pl.pos ? i : -1)).filter((i) => i >= 0);
}
function revealAround(state, board, cell, r) {
  if (!sightOn(state)) return [];
  const g = board.grid;
  const seen = new Set(state.seenMarkers ?? []);
  const found = [];
  g.cells.forEach((c, i) => { if (hidesUntilSeen(c.marker) && !seen.has(i) && cellRange(g, cell, i) <= r) { seen.add(i); found.push(i); } });
  state.seenMarkers = [...seen];
  rememberCells(state, g, (i) => cellRange(g, cell, i) <= r);
  return found;
}

// Who holds a synergy for this action, and its potency.
function holder(state, pl, id) {
  const s = SYNERGY_BY_ID[id];
  if (!s) return { g: null, who: null };
  if (s.place === 'field') return { g: fieldSyn(state, pl, id), who: pl.seat };
  if (s.place === 'toc') return { g: tocSyn(state, id), who: 'toc' };
  return { g: null, who: null };
}
// The active synergies this player can use now: [{ id, name, left, targets }].
export function synergyActions(state, board, pl) {
  if (!synergiesOn(state) || !pl || pl.dead) return [];
  const out = [];
  for (const id of ACTIVE_SYNERGIES) {
    const { g, who } = holder(state, pl, id);
    if (!g) continue;
    const max = ACTIVE[id].max(g, state);
    const left = max === Infinity ? Infinity : Math.max(0, max - usesOf(state, who, id));
    if (!left) continue;
    const targets = ACTIVE[id].targets(state, board, pl, g);
    if (!targets.length) continue;
    out.push({ id, name: SYNERGY_BY_ID[id].name, place: SYNERGY_BY_ID[id].place, grade: g, left, targets });
  }
  return out;
}
// The 'synergy' action. Returns an error, or null.
export function useSynergy(state, board, pl, action, ctx, events) {
  const id = action?.id;
  const def = ACTIVE[id];
  if (!def) return 'no such synergy to use';
  if (!synergiesOn(state)) return 'synergies are off';
  const { g, who } = holder(state, pl, id);
  if (!g) return `${SYNERGY_BY_ID[id].place === 'toc' ? 'no one in the TOC has' : `${pl.name} hasn't`} ${SYNERGY_BY_ID[id].name}`;
  const max = def.max(g, state);
  if (max !== Infinity && usesOf(state, who, id) >= max) return `${SYNERGY_BY_ID[id].name} is used up for the night`;
  const err = def.run(state, board, pl, g, action.target ?? {}, ctx, events);
  if (err) return err;
  spend(state, who, id);
  events.push({ type: 'synergy', seat: pl.seat, id });
  return null;
}

// --- setup (rules.js newGame) ----------------------------------------------------------------------------------------
// After the mystery is dealt: Profiler and the Courier's Dossier rule suspects out; Home Base's gifts reach the hunters.
export function setupSynergies(state, board, ctx, events) {
  if (!synergiesOn(state)) return;
  syn(state);
  const prof = at(tocSyn(state, 'profiler'), [1, 1, 2]) ?? 0;   // (retuned 2026-12-18: was 1 / 2 / 3)
  if (state.mystery && prof) ruleOutSuspects(state, prof, ctx, events, 'The TOC\'s Profiler');
  // Courier of Secrets (reworked 2026-12-18: it duplicated Profiler): the runner's Dossier marks safe houses: 1 / 2 / 3
  // Investigation spaces start known and Sanctified (an Attack Obol drawn there won't strike; tocSkills.js).
  const dossier = at(homeSyn(state, 'courier-of-secrets'), [1, 2, 3]) ?? 0;
  if (dossier) {
    const g = board.grid;
    const open = g.cells.map((c, i) => (c.marker === 'investigation' && c.walkable && !state.sanctified?.includes(i) ? i : -1)).filter((i) => i >= 0);
    const safe = [];
    while (safe.length < dossier && open.length) safe.push(open.splice(ctx.randInt(state, open.length), 1)[0]);
    if (safe.length) {
      (state.sanctified ??= []).push(...safe);
      if (sightOn(state)) state.seenMarkers = [...new Set([...(state.seenMarkers ?? []), ...safe])];
      ctx.log(state, `The Dispatch runner's Dossier marks ${safe.length} safe house${safe.length === 1 ? '' : 's'}: ${safe.map((i) => ctx.label(board, i)).join(', ')} (sanctified).`);
      events.push({ type: 'sighted', seat: null, cells: safe });
    }
  }
  const hunters = state.players.filter((p) => !p.dead);
  // Handloader and Silver Caster: a team's store, for whoever shoots (no one holds a gun yet at the start: the
  // weapons come at Scouting and later). Handloader: 1 / 2 / 6 Reloads made; Silver Caster: 2 / 3 / 6 silver rounds.
  const hl = homeSyn(state, 'handloader');
  if (hl) syn(state).freeReloads = at(hl, [1, 2, 6]);
  const sc = homeSyn(state, 'silver-caster');
  if (sc) syn(state).silverRounds = at(sc, [2, 3, 6]);
  // Supply Runner: an Obol from the bag for 1 / 2 / every hunter.
  const sr = homeSyn(state, 'supply-runner');
  if (sr) for (const p of hunters.slice(0, sr === 'SS' ? 4 : sr === 'S' ? 2 : 1)) {
    if (!state.bag?.length) break;
    const type = state.bag.splice(ctx.randInt(state, state.bag.length), 1)[0];
    p.inventory.obolcraft.push({ type, at: 'Dispatch', time: '', turn: 0 });
  }
  // Pilgrimage: +1 Luck for 1 / 2 / every hunter (stats.js luckPerGame).
  const pg = homeSyn(state, 'pilgrimage');
  // (2026-12-18: was 1 / 2 / every hunter +1): 2 hunters / every hunter / every hunter, and the first +2.
  if (pg) hunters.slice(0, pg === 'A' ? 2 : 4).forEach((p, k) => { p.luckBonus = pg === 'SS' && k === 0 ? 2 : 1; });
  const gifts = [hl && 'Handloader', sc && 'Silver Caster', sr && 'Supply Runner', pg && 'Pilgrimage'].filter(Boolean);
  if (gifts.length) ctx.log(state, `From Home Base: ${gifts.join(', ')}.`);
}
// Ley Surveyor: Black Dice markers the TOC knows beyond its Arcane (tocSkills.js arcaneStart).
export const leyExtra = (state) => at(tocSyn(state, 'ley-surveyor'), [1, 1, 2]) ?? 0;

// --- a turn ----------------------------------------------------------------------------------------------------------
// rules.js 'roll' (the turn's start, after its resets): Overwatch and a guard end; steps saved for this turn join.
export function turnStart(state, pl) {
  delete pl.guarding;
  if (pl.synMove) { state.moveBonus = (state.moveBonus ?? 0) + pl.synMove; delete pl.synMove; }
}
// Movement (rules.js movePreview): [{ label, v }] on the turn's first commit.
export function moveTerms(state, pl, first) {
  if (!synergiesOn(state) || !first) return [];
  const out = [];
  const sa = fieldSyn(state, pl, 'scout-ahead');
  if (sa && (pl.turnsTaken ?? 0) <= 1 && !pl.scouted) out.push({ label: 'Scout Ahead', v: at(sa, [4, 6, 8]), mark: 'scouted' });
  const sd = tocSyn(state, 'scramble-drill');
  if (sd && state.midnightRound !== undefined && state.midnightRound !== null && state.round === state.midnightRound + 1) out.push({ label: 'Scramble Drill (TOC)', v: at(sd, [2, 3, 4]) });
  if (state.syn?.scramble === state.round) out.push({ label: 'a scramble (TOC)', v: 2 });
  return out;
}
// Steps added now if moving, else to the next commit (as Close Gap: equipmentPlay.js fx.move).
export function addSteps(state, n) {
  const fresh = state.slots?.some((k) => state.pool[k] && !state.pool[k].spent);
  if (state.phase === 'choosing' && (state.steps ?? 0) > 0 && !fresh) { state.steps += n; state.roll = (state.roll ?? 0) + n; return 'now'; }
  state.moveBonus = (state.moveBonus ?? 0) + n;
  return 'next';
}

// --- attacks on the monster (equipmentPlay.js useEquipment) ---------------------------------------------------------
// The holder's projectile weapon (its first projectile skill), for Overwatch and Benediction.
export function shotOf(pl) {
  for (const it of pl?.inventory?.equipment ?? []) {
    const card = EQUIPMENT_BY_ID[it.id];
    const a = card?.abilities?.find((x) => x.stat?.id === 'marksmanship' && x.fx?.dmg !== undefined && (x.range !== 'close' || x.limit === 'reload'));
    if (a) return { item: it, card, a };
  }
  return null;
}
// Overwatch's variant (the 2026-12-18 test): V1 aim to kill or for the legs; V2 a leg shot on every hit; V3 no leg shot.
// V4 (the designer, 2026-12-18): a pinning shot: SS full damage and the monster stops; lower, less of both (A half
// damage and −3 steps, S full damage and −5 steps).
export const OVERWATCH_VARIANTS = ['V1', 'V2', 'V3', 'V4'];
const OW_PIN = { A: { half: true, lose: 3 }, S: { half: false, lose: 5 }, SS: { half: false, lose: Infinity } };
export const overwatchVariant = (state) => state?.config?.overwatch ?? 'V2';   // V2: the designer's pick (2026-12-18)
const OW_LEGS = { A: 2, S: 3, SS: Infinity };   // steps lost to a leg shot (SS: it stops where it stands)
// Where a held shot can fire: { min, max } spaces (A: no farther than Mid).
function owWindow(state, a, g) {
  const r = reachOf(state, a);
  return { min: r.min, max: g === 'A' ? Math.min(r.reach, RANGE.mid) : r.reach };
}
// Overwatch needs a projectile weapon that reloads.
export const hasOverwatchGun = (pl) => (pl?.inventory?.equipment ?? []).some((item) => (EQUIPMENT_BY_ID[item.id]?.abilities ?? []).some((a) => isShot(a) && a.limit === 'reload'));
// Overwatch's damage for a skill (the designer, 2026-12-18): a printed number as printed (the stat applies); damage from
// the dice ('die', 'sum', 'high', 'face') a random result of them: its dice rolled until they meet its requirement
// (a hit), at most 20 tries, else the lowest it could do. `roll` gives a die (1-6).
export function owDamage(state, pl, a, roll) {
  if (typeof a.fx?.dmg === 'number') return shotDamage(state, pl, a, []);
  const req = reqFor(state, pl, a);
  for (let t = 0; t < 20; t++) {
    const v = Array.from({ length: a.dice ?? 1 }, roll);
    if (checkRequirement(req, v, {})) return shotDamage(state, pl, a, v);
  }
  return shotDamage(state, pl, a, Array(a.dice ?? 1).fill(1));
}
// The shot Overwatch fires at distance d: the loaded projectile skill (reloads) with the most damage that reaches it.
function owShot(state, pl, g, d) {
  let best = null;
  (pl.inventory?.equipment ?? []).forEach((item, k0) => {
    (EQUIPMENT_BY_ID[item.id]?.abilities ?? []).forEach((_, k) => {
      const a = abilityAt(item, k, { state, pl });
      if (!a || a.fx?.reload || !isShot(a) || a.limit !== 'reload' || gradeBlocks(state, pl, a)) return;
      if (reloadedThisTurn(state, item, k)) return;   // (reloaded this turn: ready on their next)
      const w = owWindow(state, a, g);
      if (d < w.min || d > w.max) return;
      const dmg = typeof a.fx.dmg === 'number' ? shotDamage(state, pl, a, []) : shotDamage(state, pl, a, Array(a.dice ?? 1).fill(3.5));   // (dice damage: ranked by its average)
      if (!best || dmg > best.dmg) best = { item, k, a, dmg };
    });
  });
  return best;
}
const isShot = (a) => !!a && a.stat?.id === 'marksmanship' && a.fx?.dmg !== undefined && (a.range !== 'close' || a.limit === 'reload');
export const isThrown = (a) => (isShot(a) && a.limit !== 'reload') || (a?.name === 'Immolate' && a.fx?.dmg !== undefined);   // (Immolate: the Molotov)
const isMelee = (a) => a?.fx?.dmg !== undefined && !isShot(a) && (a.range === 'close' || a.range === 'self' || !a.range) && !a.spell;
const identified = (state) => !!(state.mystery?.revealed || state.mystery?.identified || !state.mystery);

// Reach (equipmentPlay.js targetsFor): extra spaces for this skill.
export function reachBonus(state, pl, a, card, tocRange) {
  if (!synergiesOn(state)) return 0;
  let n = 0;
  const sg = a.spell ? fieldSyn(state, pl, 'spell-gunner') : null;   // (and S, SS: +1 damage: hitMods)
  if (sg) n += tocRange + (a.range === 'close' ? 1 : 0) + (a.range === 'mid' && sg !== 'A' ? 1 : 0) + (sg === 'SS' ? 1 : 0);
  const gr = isThrown(a, card) ? fieldSyn(state, pl, 'grenadier') : null;
  if (gr) n += 1;
  if (isShot(a) && pl.spotted === state.round) n += 2;
  return n;
}
// Before the damage: { bonus, toughLess, kinds: [extra weakness elements], notes: [text] }.
export function hitMods(state, pl, monster, a, card) {
  const out = { bonus: 0, toughLess: 0, kinds: [], notes: [], spend: [] };
  if (!monster) return out;
  const mcard = MONSTER_BY_ID[monster.kind];
  // Weapon Oil (brews.js): this attack counts as its element too, whatever it does to it.
  if (pl.oil) {
    const k = pl.oil;
    delete pl.oil;
    if (k !== a.kind && isWeakTo(state, monster, k) && !mcard?.immune?.includes(k)) out.kinds.push(k);
    out.notes.push(`Weapon Oil: ${DAMAGE_KINDS[k]?.label ?? k} too`);
  }
  if (!synergiesOn(state)) return out;
  const weak = (k) => k && k !== a.kind && isWeakTo(state, monster, k) && !mcard?.immune?.includes(k) && !out.kinds.includes(k);
  const melee = isMelee(a), shot = isShot(a);
  // Runed Blade: a melee hit counts as Magic too (spent only when the monster is weak to Magic).
  const rb = melee ? fieldSyn(state, pl, 'runed-blade') : null;
  if (rb) { out.bonus += 1; out.notes.push('Runed Blade +1'); }   // (2026-12-18: every melee hit; the Magic rarely mattered)
  if (rb && weak('crystal') && usesOf(state, pl.seat, 'runed-blade') < at(rb, [1, 2, 3])) {
    out.kinds.push('crystal'); out.spend.push('runed-blade'); out.notes.push('Runed Blade: Magic too');
    if (rb === 'SS') { const m = modIn(state, pl, 'arcane'); if (m) { out.bonus += m; out.notes.push(`Arcane ${m > 0 ? '+' : ''}${m}`); } }
  }
  // Spell Gunner (S, SS): spells +1 damage (2026-12-18).
  if (a.spell && ['S', 'SS'].includes(fieldSyn(state, pl, 'spell-gunner'))) { out.bonus += 1; out.notes.push('Spell Gunner +1'); }
  // Spotter (TOC, 2026-12-18): spotted shots +1 damage as well as the reach.
  if (shot && pl.spotted === state.round) { out.bonus += 1; out.notes.push('spotted +1'); }
  // Last Stand (S): melee +2 at Death's Door.
  const ls = melee ? fieldSyn(state, pl, 'last-stand') : null;
  if (ls && ls !== 'A' && Object.values(pl.injuries ?? {}).some((t) => t >= DEATHS_DOOR)) { out.bonus += 2; out.notes.push('Last Stand +2'); }
  // Called Shot: once the monster is known, a projectile hit counts as one of its weaknesses (S: ignores 1 toughness).
  const cs = shot ? fieldSyn(state, pl, 'called-shot') : null;
  if (cs && identified(state) && usesOf(state, pl.seat, 'called-shot') < at(cs, [1, 1, 2])) {
    const k = weaknessesOf(state, monster).find((w) => weak(w));
    if (k) { out.kinds.push(k); out.spend.push('called-shot'); out.notes.push(`Called Shot: ${DAMAGE_KINDS[k]?.label ?? k}`); if (cs !== 'A') out.toughLess += 1; }
  }
  // Benediction of Arms (TOC): blessed shots count as Holy (SS +1).
  if (shot && (pl.blessUntil ?? -1) >= (pl.turnsTaken ?? 0)) {
    const bn = tocSyn(state, 'benediction');
    if (weak('holy')) { out.kinds.push('holy'); out.notes.push('blessed: Holy'); }
    if (bn === 'SS') out.bonus += 1;
  }
  // Silver Caster (Home Base): a silver round, spent on a monster weak to Silver.
  const sr = state.syn?.silverRounds ?? 0;
  if (shot && sr > 0 && weak('silver')) { state.syn.silverRounds = sr - 1; out.kinds.push('silver'); out.notes.push(`a silver round (${sr - 1} left)`); }
  // Grenadier (S): thrown +1.
  const gr = isThrown(a, card) ? fieldSyn(state, pl, 'grenadier') : null;
  if (gr && gr !== 'A') { out.bonus += 1; out.notes.push('Grenadier +1'); }
  // Blood Sample (reworked): after 2 hits (SS 1) your hits on it +1; S after 4 (SS 3) +2.
  const bs = fieldSyn(state, pl, 'blood-sample');
  if (bs && a.fx?.dmg !== undefined) {
    const hits = pl.synHits?.[monster.id] ?? 0;
    const [one, two] = bs === 'SS' ? [1, 3] : [2, 4];
    const b = hits >= two && bs !== 'A' ? 2 : hits >= one ? 1 : 0;
    if (b) { out.bonus += b; out.notes.push(`Blood Sample +${b}`); }
  }
  return out;
}
// After the damage: Hit and Run's steps, Blood Sample's count; the uses hitMods spent.
export function afterHit(state, pl, monster, a, mods, hit, ctx) {
  if (!synergiesOn(state)) return [];
  const parts = [];
  for (const id of mods?.spend ?? []) spend(state, pl.seat, id);
  if (monster && a.fx?.dmg !== undefined && fieldSyn(state, pl, 'blood-sample')) (pl.synHits ??= {})[monster.id] = (pl.synHits[monster.id] ?? 0) + 1;
  const hr = isMelee(a) ? fieldSyn(state, pl, 'hit-and-run') : null;
  if (hr && (hr === 'SS' || (hit?.through ?? 0) > 0)) {
    const n = at(hr, [1, 2, 3]);
    parts.push(`Hit and Run: +${n} step${n === 1 ? '' : 's'}${addSteps(state, n) === 'now' ? ' now' : ''}`);
  }
  return parts;
}
// Grenadier (SS): once a night a thrown item isn't spent. True: keep it.
export function keepThrown(state, pl, a, card) {
  if (fieldSyn(state, pl, 'grenadier') !== 'SS' || !isThrown(a, card) || usesOf(state, pl.seat, 'grenadier-keep') >= 1) return false;
  spend(state, pl.seat, 'grenadier-keep');
  return true;
}
// Reloads (equipmentPlay.js reloadFor): pips easier and the quick-reload face, for this holder.
export function reloadMods(state, pl) {
  const rg = pl && state.players?.[state.cur] === pl ? fieldSyn(state, pl, 'run-and-gun') : null;
  if (!rg || !state.speedDone) return { ease: 0, quick: 6 };
  return { ease: rg !== 'A' && (state.synSteps ?? 0) >= 3 ? 2 : 1, quick: rg === 'SS' ? 5 : 6 };
}
// Handloader (Home Base): a shot that empties the weapon is reloaded for them (ready on their next turn). True: done.
export function freeReload(state) {
  if (!(state.syn?.freeReloads > 0)) return false;
  state.syn.freeReloads--;
  return true;
}
// Adrenal Brew: a heal crafted on yourself gives your move steps (obolcraft.js craft).
export function brewed(state, pl, ctx) {
  const ab = fieldSyn(state, pl, 'adrenal-brew');
  if (!ab || usesOf(state, pl.seat, 'adrenal-brew') >= at(ab, [1, 2, 3])) return;
  spend(state, pl.seat, 'adrenal-brew');
  const n = ab === 'SS' ? 3 : 2;
  const when = addSteps(state, n);
  ctx.log(state, `Adrenal Brew: ${pl.name} moves +${n}${when === 'now' ? ' now' : ' on their next move'}.`);
}

// --- doors (equipmentPlay.js useEquipment, monsterTurn.js) ----------------------------------------------------------
// Barricader: health added to a door this player nails or chains shut.
export const doorBonus = (state, pl) => at(fieldSyn(state, pl, 'barricader'), [4, 8, 8]) ?? 0;
export function noteDoorBy(state, edge, pl) { if (fieldSyn(state, pl, 'barricader') === 'SS') (syn(state).doorBy ??= {})[edge] = pl.seat; }
// A door broken by a monster: the Barricader's (SS) costs it its next turn, once a night.
export function doorBroken(state, monster, edge, ctx) {
  const seat = state.syn?.doorBy?.[edge];
  if (seat === undefined) return;
  delete state.syn.doorBy[edge];
  if (usesOf(state, seat, 'barricader-stun') >= 1) return;
  spend(state, seat, 'barricader-stun');
  monster.stunned = true;
  ctx.log(state, `${state.players[seat]?.name ?? 'The barricader'}'s door held it up: the ${MONSTER_BY_ID[monster.kind]?.name ?? 'monster'} loses its next turn.`);
}

// --- hits on hunters (combat.js) ------------------------------------------------------------------------------------
// Defense terms (defenseCalc): Combat Analyst, Litany.
export function defenseTerms(state, pl, type, ctx) {
  if (!synergiesOn(state) || !state) return [];
  const out = [];
  const ca = tocSyn(state, 'combat-analyst');
  if (ca && type === 'P' && ctx?.close && (state.syn?.attacks ?? 0) >= (ca === 'A' ? 3 : 2)) out.push({ label: 'Combat Analyst (TOC)', v: ca === 'SS' ? 2 : 1 });
  const li = tocSyn(state, 'litany');
  if (li && (type === 'M' || type === 'S')) {
    const v = ctx?.lit ? (li === 'SS' ? 2 : 1) : (li === 'A' ? 0 : 1);
    if (v) out.push({ label: 'Litany (TOC)', v });
  }
  return out;
}
// A monster attack on a hunter (combat.js applyDamage): count it (Combat Analyst) and smash what stands there.
export function monsterAttacks(state, pl, opts, ctx) {
  if (!opts?.attacker || !state.syn) return;
  state.syn.attacks = (state.syn.attacks ?? 0) + 1;
  smashAt(state, pl.pos, ctx);
}
// Guardian Angel: the guard for this hunter, if any (their pool takes the hit).
export function guardianFor(state, pl) {
  return state.players.find((o) => o !== pl && !o.dead && !o.dying && o.guarding?.seat === pl.seat) ?? null;
}
export function guardUsed(guard) { delete guard.guarding; }
// Last Stand: at Death's Door this hunter keeps all their Defense dice (combat.js turnLimits).
// Last Stand: dice kept at Death's Door (0: the usual one; A, S: 2; SS: all). Retuned 2026-12-18: the SS death-save is
// gone (+8 games in the one-at-a-time run).
export const keepsDice = (state, pl) => at(fieldSyn(state, pl, 'last-stand'), [2, 2, Infinity]) ?? 0;

// --- the monster's moves (eventPlay.js monsterEnters) -----------------------------------------------------------------
// { stop, cut }: tripwires, a sentry or shrine underfoot smashed, Overwatch shots.
export function monsterStep(state, board, monster, cell, hurtFn, ctx, events) {
  let stop = false, cut = 0;
  if (!synergiesOn(state)) return { stop, cut };
  const name = MONSTER_BY_ID[monster.kind]?.name ?? 'monster';
  for (const h of state.hazards ?? []) {
    if (h.id !== 'syn-tripwire' || h.used || h.cell !== cell) continue;
    h.used = true;
    const owner = state.players[h.seat];
    const g = fieldSyn(state, owner, 'tripwire') ?? 'A';
    if (g === 'SS' && usesOf(state, h.seat, 'tripwire-stop') < 1) { spend(state, h.seat, 'tripwire-stop'); stop = true; ctx.log(state, `Tripwire: the ${name} goes down and stops there.`); }
    else { cut += 2; ctx.log(state, `Tripwire: the ${name} stumbles (−2 movement).`); }
    events.push({ type: 'trap', id: 'syn-tripwire', cell, monster: monster.id });
  }
  smashAt(state, cell, ctx);
  // Overwatch: each hunter holding a shot fires once, the first time it steps into sight where the shot reaches.
  for (const p of state.players) {
    const r = overwatchFire(state, board, p, monster, cell, ctx, events);
    if (!r) continue;
    if (r.gone) return { stop: true, cut };
    if (r.lose === Infinity) stop = true; else cut += r.lose;
  }
  return { stop, cut };
}
// Overwatch fires (monsterStep: as it steps to `cell`; roundEnd: where it stands as its turn begins). Null if this
// hunter holds no shot it can fire at it there; else { gone (the monster is no more), lose (steps; Infinity: stop) }.
function overwatchFire(state, board, p, monster, cell, ctx, events, key = state.round) {
  // `key`: the round whose monster turn this is (roundEnd runs before state.round moves on: it passes the next).
  const ow = p.overwatch;
  if (!ow || ow.firedRound === key || p.dead || p.dying) return null;
  const g = fieldSyn(state, p, 'overwatch');
  if (!g) return null;
  if (!canSee(board.grid, p.pos, cell)) return null;
  const shot = owShot(state, p, g, cellRange(board.grid, p.pos, cell));
  if (!shot) return null;
  const { item, k, a } = shot;
  const name = MONSTER_BY_ID[monster.kind]?.name ?? 'monster';
  ow.firedRound = key;
  const variant = overwatchVariant(state);
  const legs = variant === 'V2' || variant === 'V4' || (variant === 'V1' && ow.legs);
  const sm = hitMods(state, p, monster, a, EQUIPMENT_BY_ID[item.id]);
  for (const id of sm.spend) spend(state, p.seat, id);
  let dmg = owDamage(state, p, a, () => 1 + (ctx.randInt ? ctx.randInt(state, 6) : 3)) + sm.bonus;
  if ((variant === 'V1' && ow.legs) || (variant === 'V4' && OW_PIN[g].half)) dmg = Math.floor(dmg / 2);
  const kind = (a.kind && isWeakTo(state, monster, a.kind)) ? a.kind : sm.kinds.find((x) => isWeakTo(state, monster, x)) ?? a.kind ?? null;
  ctx.log(state, `Overwatch: ${p.name} fires the ${EQUIPMENT_BY_ID[item.id].name}'s ${a.name} at the ${name}${legs ? ', at its legs' : ''}${sm.notes.length ? ` (${sm.notes.join(', ')})` : ''}.`);
  events.push({ type: 'overwatch', seat: p.seat, monster: monster.id });
  // The only cost: the gun is empty after (Handloader: reloaded for its next turn).
  if (freeReload(state)) item.reloadedTurn = { ...(item.reloadedTurn ?? {}), [k]: state.turn };
  else item.empty = [...new Set([...(item.empty ?? []), k])];
  hurtMonster(state, board, monster, 1, kind, () => dmg, ctx, events, { pierce: !!a.fx?.ignoreToughness, toughLess: sm.toughLess + beamPierce(state, board, monster) });   // (the Flashlight's beam: lights.js)
  if (!state.monsters.includes(monster)) return { gone: true, lose: 0 };
  // A leg shot slows it even when toughness stops the damage; not if it's immune to the shot.
  if (!legs || (kind && MONSTER_BY_ID[monster.kind]?.immune?.includes(kind))) return { gone: false, lose: 0 };
  const lose = variant === 'V4' ? OW_PIN[g].lose : OW_LEGS[g];
  ctx.log(state, lose === Infinity ? `The leg shot stops the ${name} where it stands.` : `The leg shot slows the ${name} (−${lose} movement).`);
  return { gone: false, lose };
}
function smashAt(state, cell, ctx) {
  const s = state.syn;
  if (!s) return;
  const sentry = (s.sentries ?? []).find((x) => x.cell === cell);
  if (sentry) { s.sentries = s.sentries.filter((x) => x !== sentry); ctx?.log?.(state, 'The monster smashes the sentry gun.'); }
  const shrine = (s.shrines ?? []).find((x) => x.cell === cell);
  if (shrine) { s.shrines = s.shrines.filter((x) => x !== shrine); ctx?.log?.(state, 'The wayside shrine is put out.'); }
}
// Wayside Shrine: lit (light.js litAt).
export function shrineLit(state, board, cell) {
  const list = state?.syn?.shrines;
  if (!list?.length || !board?.grid) return false;
  return list.some((s) => cellRange(board.grid, s.cell, cell) <= s.radius);
}

// --- the round's end (rules.js endRound, before the monsters act) ---------------------------------------------------
export function roundEnd(state, board, ctx, events, hurtFn) {
  const s = state.syn;
  if (!s || !synergiesOn(state)) return;
  // Overwatch: a held shot fires at a monster already in sight and reach as its turn begins; a leg shot cuts the
  // steps of its coming move (monsterTurn.js: monster.owCut) or holds it there this turn.
  for (const p of state.players) {
    for (const m of [...state.monsters]) {
      if (!state.monsters.includes(m) || !MONSTER_BY_ID[m.kind] || m.pos === null || m.pos === undefined) continue;
      const r = overwatchFire(state, board, p, m, m.pos, ctx, events, state.round + 1);
      if (!r) continue;
      if (!r.gone && r.lose === Infinity) m.immobileRounds = Math.max(m.immobileRounds ?? 0, 1);
      else if (!r.gone && r.lose) m.owCut = (m.owCut ?? 0) + r.lose;
      break;
    }
  }
  // Sentry guns fire.
  s.sentries = (s.sentries ?? []).filter((x) => x.until >= state.round);
  for (const x of [...s.sentries]) {
    const m = state.monsters.find((mm) => cellRange(board.grid, x.cell, mm.pos) <= SENTRY_REACH && canSee(board.grid, x.cell, mm.pos));
    if (!m) continue;
    ctx.log(state, `The sentry gun at ${ctx.label(board, x.cell)} opens fire on the ${MONSTER_BY_ID[m.kind]?.name ?? 'monster'}.`);
    events.push({ type: 'sentryFire', cell: x.cell, monster: m.id });
    hurtFn(m, SENTRY_DICE, null);
  }
}
// Sentry Gun (retuned 2026-12-18: was 2d6 within Mid, for 3 / 4 rounds; no change measured): 3d6 within 3.
const SENTRY_REACH = 3, SENTRY_DICE = 3;
// After the monsters act: Blessed Salt (S): a monster beside an active Salt Circle takes a Holy hit, once a night.
export function afterMonsters(state, board, ctx, events, holy) {
  const bs = tocSyn(state, 'blessed-salt');
  if (!bs || bs === 'A' || usesOf(state, 'toc', 'blessed-salt-holy') >= 1) return;
  const circles = (state.saltCircles ?? []).filter((c) => !c.pillar && c.round <= state.round && (c.until ?? c.round) >= state.round);
  for (const m of state.monsters) {
    if (!isWeakTo(state, m, 'holy') || !circles.some((c) => cellRange(board.grid, c.cell, m.pos) <= 1)) continue;
    spend(state, 'toc', 'blessed-salt-holy');
    ctx.log(state, `The blessed salt burns the ${MONSTER_BY_ID[m.kind]?.name ?? 'monster'}.`);
    holy(m);
    return;
  }
}
// Blessed Salt: extra monster turns on a Salt Circle (equipmentPlay.js fx.salt).
export const saltBonus = (state) => at(tocSyn(state, 'blessed-salt'), [1, 1, 2]) ?? 0;

// --- Care Packages (carePackage.js) ------------------------------------------------------------------------------------
// Express Delivery: rounds earlier. The turns after midnight a crate falls on (6, 12, 18 less that).
// Express Delivery (retuned 2026-12-18: was 1 / 2 / 2 turns, a card at SS): 2 / 3 / 3 turns sooner, a card more from
// S, and at SS a crate at midnight too.
export const crateEarly = (state) => at(tocSyn(state, 'express-delivery'), [2, 3, 3]) ?? 0;
export const crateExtraCard = (state) => (['S', 'SS'].includes(tocSyn(state, 'express-delivery')) ? 1 : 0);
export const crateAtMidnight = (state) => tocSyn(state, 'express-delivery') === 'SS';
// Supply Drop: Obols in the crate (from the bag), for whoever opens it first.
export function crateObols(state, nth) {
  const g = tocSyn(state, 'supply-drop');
  if (!g) return 0;
  return g === 'A' ? (nth === 0 ? 3 : 0) : g === 'S' ? 2 : 3;   // (2026-12-18: was 2 first / 1 / 2)
}

// --- the TOC's own skills (tocSkills.js) -----------------------------------------------------------------------------
export const pingFaster = (state) => at(tocSyn(state, 'radio-relay'), [1, 1, 2]) ?? 0;
export const pingSteps = (state) => (['S', 'SS'].includes(tocSyn(state, 'radio-relay')) ? 2 : 0);
export const sanctifyMore = (state) => at(tocSyn(state, 'discernment'), [0, 1, 2]) ?? 0;
export function discern(state, board, cell) {
  const r = at(tocSyn(state, 'discernment'), [2, 3, 3]);
  return r ? revealAround(state, board, cell, r) : [];
}

// --- markers in sight (sight.js teamLooks) ----------------------------------------------------------------------------
// Second Sight (reworked: the monster is never hidden on the board): hidden markers within 2 / 3 / 4 of the holder
// are known, walls no bar.
export function secondSight(state, board) {
  if (!synergiesOn(state) || !sightOn(state)) return [];
  const out = [];
  for (const p of state.players) {
    const r = at(fieldSyn(state, p, 'second-sight'), [2, 3, 4]);
    if (r) out.push(...revealAround(state, board, p.pos, r));
  }
  return out;
}

// --- evidence (mystery.js revealEvidence) ------------------------------------------------------------------------------
// Luminol (reworked: the monster is always in plain sight): once enough evidence is turned (A 3, S 2, SS 1 cards),
// the Lair's space is known before midnight (publicState shows the spawn point).
export function evidenceTurned(state, ctx, board) {
  // Profiler (S, SS; 2026-12-18): one more suspect out once the first Evidence card is turned.
  const pf = tocSyn(state, 'profiler');
  if (pf && pf !== 'A' && state.mystery?.found?.length >= 1 && !syn(state).profiled) {
    syn(state).profiled = true;
    ruleOutSuspects(state, 1, { log: ctx.log, randInt: ctx.randInt }, [], 'The TOC\'s Profiler');
  }
  const g = tocSyn(state, 'luminol');
  const m = state.mystery;
  if (!g || !m || m.lairSeen || m.revealed) return;
  if ((m.found?.length ?? 0) < at(g, [3, 2, 1]) || !(m.spawnCell >= 0)) return;
  m.lairSeen = true;
  ctx.log(state, `Luminol: the trail glows all the way to the Lair, at ${ctx.label ? ctx.label(board, m.spawnCell) : `space ${m.spawnCell}`}. It will rise there.`);
}

// Luminol's ambush (2026-12-18: knowing the Lair changed nothing measurable): a monster rising where the team saw the
// trail end is caught: it loses its first turn (immobile and interrupted). rules.js strikeMidnight.
export function ambushAtLair(state, ctx) {
  const m = state.mystery;
  if (!tocSyn(state, 'luminol') || !m?.lairSeen) return;
  for (const mon of state.monsters) {
    if (mon.pos !== m.spawnCell) continue;
    mon.immobileRounds = Math.max(mon.immobileRounds ?? 0, 1);
    mon.mods = { ...(mon.mods ?? {}), interrupted: true };
    ctx.log(state, `Luminol: the team was waiting at the Lair. The ${MONSTER_BY_ID[mon.kind]?.name ?? 'monster'} rises into an ambush and loses its first turn.`);
  }
}

// Transmuter (reworked 2026-12-18 into a passive: an Obol's colour change was never worth a bot's action): when you
// craft, 1 / 2 / every coloured slot of the recipe takes an Obol of any colour (obolcraft.js recipeFor).
export function transmuted(state, pl, r) {
  const k = state && pl ? at(fieldSyn(state, pl, 'transmuter'), [1, 2, Infinity]) : undefined;
  if (!k || !r?.cost) return r;
  let left = k;
  const cost = r.cost.map((c) => (c !== 'any' && left-- > 0 ? 'any' : c));
  return { ...r, cost };
}

// --- Luck (stats.js luckPerGame) ----------------------------------------------------------------------------------------
export const luckBonus = (state, pl) => (synergiesOn(state) ? pl?.luckBonus ?? 0 : 0);

// --- the sheet (play/synergyPanel.js) -----------------------------------------------------------------------------------
// Every synergy in this hunt: [{ who, place, id, grade }] (the hunters', the TOC's members', what Home Base sent).
export function teamSynergies(state) {
  if (!synergiesOn(state)) return [];
  const out = [];
  for (const p of state.players ?? []) for (const x of synergiesOf(characterData(state, p.character))) if (SYNERGY_BY_ID[x.id].place === 'field') out.push({ who: p.name, place: 'field', ...x });
  for (const m of state.toc?.members ?? []) for (const x of synergiesOf(state.characters?.[m])) if (SYNERGY_BY_ID[x.id].place === 'toc') out.push({ who: state.characters[m].name ?? m, place: 'toc', ...x });
  for (const [id, grade] of Object.entries(state.home?.synergies ?? {})) if (SYNERGY_BY_ID[id]) out.push({ who: 'Home Base', place: 'home', id, grade });
  for (const [id, grade] of Object.entries(state.config?.synergyForce ?? {})) if (SYNERGY_BY_ID[id]) out.push({ who: 'forced (test)', place: SYNERGY_BY_ID[id].place, id, grade });
  return out;
}
