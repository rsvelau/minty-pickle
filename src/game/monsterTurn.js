// A card monster's turn, played from its card's abilities.
//
//   1. Declare: at the start of a round the monster rolls its action dice (the
//      number in the top right of its card) and each die picks an ability
//      ("Vicious Pursuit: Pursue (8) and Attack (4)"). The game shows them and
//      highlights players in danger.
//   2. Players take their turns; the danger is recomputed after every action
//      (refreshThreat), so stepping out of reach clears it.
//   3. Execute: at the end of the round the actions play in order, each
//      moving then rolling its damage, and the next round's dice are rolled.
//
// Ability text is read into operations: Pursue (n), Outflank (n), Retreat
// (n), Teleport (Lair / nearest light), Attack (n | die | k dice), Area
// Attack (dmg, Rad n / Rn), Global Attack (n), Heal (n). Anything else on the
// card (Seize, Lure, Pin, Drag, Trap, Exhaust, Block doors...) is shown and
// logged but not played yet; those come with each monster's own rules.
import { scriptedDie } from './script.js';
import { playerHas } from './cards/quirks.js';
import { jumpAway } from './quirkRules.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { cellLabel } from '../core/state.js';
import { applyDamage, alive, defenseValue, killPlayer, atDeathsDoor } from './combat.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { buildingOf } from '../core/mapCheck.js'; // the same grouping the map check uses
import { buildingCells } from '../core/buildings.js';
import { endMonsterTurn, hurtMonster, strikeMonster, doorElementHit, winNight } from './equipmentPlay.js';
import { monsterEnters, monsterDoorBanned, inFlood, wetTrail } from './eventPlay.js';
import { baitFor, monsterFeeds } from './rescue.js';
import { anyDoor, blockDoor, buildingDoors } from './doors.js';
import { envelop, checkAllEnveloped, chaseRules } from './shambler.js';
import { inVowChurch, vowsLive } from './vows.js';
import { declareTricks, dropDisguise, summonIllusions, isIllusion, isWeakTo } from './rakshasa.js';
import { edgeKey } from '../core/state.js';
import { watch, offer, offerGroup, reactionFor } from './reactions.js';
import { mapSites } from './objectives/scripts.js';
import { summonWolf, packBonus, hideHeal, cantSummon } from './primeWerewolf.js';
import { crownMark, crownTurnEnd, fleeTurn } from './redMonarch.js';
import { flushOut, flushVictims, flushApproach } from './barghestPack.js';
import { siteByNumber } from '../core/sites.js';
import { litAt } from './light.js';
import { torchDrag, taunters, anchored } from './lights.js';
import { shadeLight, refreshShades } from './shade.js';
import { riding, rideTarget, mount, rideIntent, rideTurn, ridHard, syncRides, rideOf, rideable, dragOf, dragOff } from './mare.js';
import { lashed, flingGate } from './dullahan.js';
import { coachOf, isCoach, theCoach, theDriver, freeBeside } from './deathCoach.js';
import { hungerOf, growHunger } from './preta.js';
import { drawnToLight, lightPrey } from './lanternMan.js';
import { rollDish, spilled } from './kappa.js';
import { countHere } from './duppy.js';
import { marks, ensureMark, markedOf, canFetch, cartPath, cartStuck } from './ankou.js';
import { faces, faceToward, inFront } from './facing.js';
import { breathPrey, breathes } from './jiangshi.js';
import { literalPrey, literal } from './golem.js';
import { asks, ask, questionPrey } from './kuchisake.js';
import { sweepOf, sweep, cryOf, cryCount, cryTargets, recede } from './llorona.js';
import { sabotages, sabotageOf, tinkererPrey, jam, snatch } from './gremlin.js';
import { hides, sickPrey, intoCrowd } from './aswang.js';
import { isYaksha, groveOf, grow, root, inGrove, treesSpot, groveTurn } from './yaksha.js';
import { isAhool, ahoolIntents, ahoolDanger, ahoolTurn } from './ahool.js';
import { isNach, chewCheck, chew, noChewLine, kinCell, kinOf, bellRow, bellTargets } from './nachzehrer.js';
const KELPIE_RUSH = (globalThis.process?.env?.KELPIE_RUSH ?? '1') !== '0';   // a trial switch: no drag on the turn it sticks
import { isHag, hagPrey, inWard, warded, sleeperOf, landBeside, addWeight, smother, snuff, hagEndTurn } from './hag.js';
import { isErlking, whisperAlways, erlPrey, erlGoal, erlLanding, whispered, placeDaughters, childTurn } from './erlking.js';
import { stuckTo, stickFast, kelpieIntent, kelpieDanger, kelpieTurn, syncKelpie } from './kelpie.js';
import { buildingOf as buildingId, isHost, hostOf, batters, batter, soulsOf, takeSoul, pullTarget, sweepTargets, sheltered, soulDice, soulDamage, sweepRow } from './sluagh.js';
import { renders, renderOf, drain, feedOnTallow } from './pishtaco.js';
import { flies, guardPrey, thatchTarget, strandedAbility } from './manananggal.js';
import { doorBroken } from './synergies.js';
import { isGloam, gloamOf, slink, inArms, inTheDark, fed, hungrier, hold, syncHeld } from './gloam.js';
import { hidesBehind, markPrey, chooseMark, atTheirBack, notThere } from './hidebehind.js';
import { otherTwin, partCell } from './twinShades.js';
import { isSnuffer, snufferOf, snuffOne, dimmed, inSoot } from './snuffer.js';
import { swallowMore } from './umbra.js';
import { atScreen, backToWall, nextWall, arrive, atWall } from './kage.js';
import { ownerOf, steal, ownHand } from './borrowed.js';
import { isLongDark, familyOf } from './longDark.js';
import { alone } from './hidebehind.js';

// --- Bodies: how a monster gets past walls and doors ------------------------------
// Corporeal: stopped by locked, nailed, chained, boarded and one-way doors, but
//   plans its route as if they'd give way; stuck at one that is the next step
//   toward its prey, it trades any attack with no one in reach for a Bash
//   (one die of Physical damage to the door). Doors have DOOR_HP (a chained one
//   CHAIN_HP); at 0 the door is breached: an open doorway for good.
// Incorporeal: phases through everything when it moves: walls, doors, blocked
//   spaces.
// Semi-Corporeal: as Corporeal, but it won't bother with a door when a later
//   action this round teleports it (teleports ignore walls anyway).
export const DOOR_HP = 10, CHAIN_HP = 12;
export function bodyOf(kind) {
  const t = MONSTER_BY_ID[kind]?.traits ?? [];
  return t.includes('Incorporeal') ? 'incorporeal' : t.includes('Semi-Corporeal') ? 'semi' : 'corporeal';
}
// Every cell, through anything: a ghost's walking field.
function phaseField(grid, from, blocked = new Set()) {
  const n = grid.cells.length;
  const dist = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1);
  dist[from] = 0;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const { x, y } = grid.coords(q[h]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!grid.inBounds(x + dx, y + dy)) continue;
      const j = grid.index(x + dx, y + dy);
      if (dist[j] >= 0 || blocked.has(j)) continue;
      dist[j] = dist[q[h]] + 1; prev[j] = q[h]; q.push(j);
    }
  }
  const path = (i) => { if (dist[i] < 0) return null; const p = []; for (let c = i; c >= 0; c = prev[c]) p.unshift(c); return p; };
  return { dist, path };
}
// Where a monster would walk from `from`: Incorporeal through anything; the
// others as if every door (locked, nailed, chained...) would give way.
// Intelligent monsters (Skinwalker, Wendigo, Adze; designer, 2026-12-04) see the investigators' traps (set in plain
// view: a trap Equipment card, a Spring Snare, a Tripwire Alarm, a Live Wire) and keep off them: a route that steps
// on none wins over a shorter one that does; only when no other way reaches a space does it walk over one. And its
// melee Attack goes for someone not standing on a trap, if anyone in reach isn't (closeTarget).
export const isIntelligent = (kind) => !!MONSTER_BY_ID[kind]?.traits?.includes('Intelligent');
// Only the traps that would catch this monster: the Summoning Circle binds Demons alone (no Intelligent monster is one).
const trapCatches = (h, kind) => h.id !== 'summoning-circle' || !!MONSTER_BY_ID[kind]?.traits?.includes('Demon');
export const trapCells = (state, kind = null) => (state.hazards ?? [])
  .filter((h) => h.by === 'player' && !h.used && h.id !== 'flood' && (h.until === undefined || state.round < h.until) && (!kind || trapCatches(h, kind)))
  .map((h) => h.cell);
function monsterField(state, board, monster, from) {
  const plain = walkField(state, board, monster, from, []);
  if (!isIntelligent(monster.kind)) return plain;
  const traps = trapCells(state, monster.kind).filter((i) => i !== from && !state.players.some((pl) => !pl.dead && pl.pos === i));
  if (!traps.length) return plain;
  const wary = walkField(state, board, monster, from, traps);
  // Each space: by the trap-free route if there is one; else (no choice) the plain one.
  const dist = Int32Array.from(plain.dist, (d, i) => (wary.dist[i] >= 0 ? wary.dist[i] : d));
  return { dist, path: (i) => (wary.dist[i] >= 0 ? wary.path(i) : plain.path(i)) };
}
function walkField(state, board, monster, from, avoid) {
  const g = board.grid;
  // Salt Circles can't be entered or crossed (a player standing in one can
  // still be walked up to: the walk stops next to them).
  let salt = saltedCells(state).filter((i) => !state.players.some((pl) => !pl.dead && pl.pos === i));
  // Outdoors only (the Barghest): building floors are as good as walls.
  if (MONSTER_BY_ID[monster.kind]?.outdoorsOnly) g.cells.forEach((c, i) => { if (c.area === 'indoor') salt.push(i); });
  salt = [...new Set([...salt, ...avoid])];
  if (bodyOf(monster.kind) === 'incorporeal' || flies(monster.kind)) return phaseField(g, from, new Set(salt));   // (the Manananggal flies)
  const { x, y } = g.coords(from);
  const real = g.edgeOverride;
  const was = salt.map((i) => g.cells[i].walkable);
  const leaps = MONSTER_BY_ID[monster.kind]?.leapsWindows;   // the werewolves: through windows, straight across
  g.edgeOverride = (k, t) => (anyDoor(t) || (leaps && t === 'window') ? 'door' : real ? real(k, t) : t);
  for (const i of salt) g.cells[i].walkable = false;
  try { return g.moveField(x, y, { keys: false }); } finally {
    g.edgeOverride = real;
    salt.forEach((i, n) => { g.cells[i].walkable = was[n]; });
  }
}
// Salt Circles in effect (they last through the monster's turn that round).
// A salt circle holds from the round it's laid through `until` (older saves: that round only).
export const saltedCells = (state) => (state.saltCircles ?? []).filter((c) => c.round <= state.round && (c.until ?? c.round) >= state.round).map((c) => c.cell);
// The edge between two neighbouring cells.
function edgeBetween(grid, a, b) {
  const p = grid.coords(a), q = grid.coords(b);
  const dx = q.x - p.x, dy = q.y - p.y;
  return dx ? edgeKey('v', dx > 0 ? p.x + 1 : p.x, p.y) : edgeKey('h', p.x, dy > 0 ? p.y + 1 : p.y);
}
// Can the monster really step from a to b (its neighbour)? Ghosts always can.
function canWalk(board, monster, a, b, state = null) {
  if (state && saltedCells(state).includes(b)) return false;   // salt stops every body
  if (state?.hagWard && isHag(monster) && inWard(state, board, b)) return false;   // the Hag Stone over the door (hag.js)
  if (MONSTER_BY_ID[monster.kind]?.outdoorsOnly && board.grid.cells[b]?.area === 'indoor') return false;
  if (bodyOf(monster.kind) === 'incorporeal' || flies(monster.kind)) return true;
  const p = board.grid.coords(a), q = board.grid.coords(b);
  // Keyholes (the Mare; designer, 2026-12-14): through any door, locked, chained, nailed or blocked; not walls.
  // Gates Flung Open (the Dullahan, 2026-12-14): the same doors, but each one it crosses is breached (dullahan.js).
  if ((MONSTER_BY_ID[monster.kind]?.keyholes || MONSTER_BY_ID[monster.kind]?.flingsGates) && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) === 1) {
    const real = board.grid.edgeOverride;
    return board.grid.canStep(p.x, p.y, q.x - p.x, q.y - p.y, undefined, (k, t) => (anyDoor(t) ? 'door' : real ? real(k, t) : t));
  }
  if (MONSTER_BY_ID[monster.kind]?.leapsWindows && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) === 1) {
    const real = board.grid.edgeOverride;
    return board.grid.canStep(p.x, p.y, q.x - p.x, q.y - p.y, undefined, (k, t) => (t === 'window' ? 'door' : real ? real(k, t) : t));
  }
  return board.grid.canStep(p.x, p.y, q.x - p.x, q.y - p.y);
}
// Half speed indoors (the werewolves): each step onto an indoor space costs 2 of a move's n. Trims `steps` from
// index `from` (the move's own walk) to what n buys; returns where it ends.
// The Makeshift Torch, held up (lights.js): each space in its light costs a monster 2 more to enter.
function slowed(state, board, monster, steps, from, n, start) {
  const half = MONSTER_BY_ID[monster.kind]?.halfIndoors;
  if (!n || (!half && !state.lights?.length)) return null;
  // (A walk already longer than n, by a flood or a drive, keeps its extra.)
  if (!half) n = Math.max(n, steps.length - from);
  let cost = 0, pos = start;
  for (let k = from; k < steps.length; k++) {
    const st = steps[k];
    if (typeof st === 'object') return null;   // a teleport: not a walk
    cost += (half && board.grid.cells[st]?.area === 'indoor' ? 2 : 1) + torchDrag(state, board, st);
    if (cost > n) { steps.length = k; break; }
    pos = st;
  }
  return pos;
}
// --- Harpoon Gun: pulled toward an investigator (designer, 2026-12-03) ----------------------------------------
// Only a monster that walks in through doorways can be pulled: not an Incorporeal one, not the outdoors-only
// Barghest. Never one whose own rules hold it in place: the Adze's Nest (fixed in its Lair), a Banshee perched on
// a roof (Discard Silver is what pulls her down), or a monster held fast (a trap, Choke): the harpoon still hurts.
// Why it can't be pulled, or null.
export function pullBlocked(state, monster) {
  const card = MONSTER_BY_ID[monster.kind];
  if (!card) return 'nothing to pull';
  if (bodyOf(monster.kind) === 'incorporeal') return `the ${card.name} has no body to hook`;
  if (card.outdoorsOnly) return `the ${card.name} can't be hauled indoors or about: the line slips`;
  if (card.actsBy === 'swarm') return `the ${card.name}'s Nest is fixed in its Lair`;
  if (monster.perched) return `the ${card.name} is up on the roof`;
  if ((monster.immobileRounds ?? 0) > 0 || monster.mods?.immobile) return `the ${card.name} is held fast`;
  return null;
}
// Pull it up to `n` spaces toward `to` (a cell), one space at a time, by the ways it could walk itself: no shut
// door it can't pass, no salt, never onto anyone, stopping beside the puller. Traps on the way catch it as
// usual, and whoever it carries (Seized, Enveloped) comes along. Returns how many spaces it moved.
export function pullMonster(state, board, monster, to, n, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  const g = board.grid;
  // Distance from the puller over the cells the monster could walk (walking the other way: the same edges).
  const dist = new Map([[to, 0]]);
  const q = [to];
  for (let h = 0; h < q.length; h++) {
    const { x, y } = g.coords(q[h]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (dist.has(j) || !g.cells[j].walkable || !canWalk(board, monster, j, q[h], state) || monsterDoorBanned(state, board, j, q[h])) continue;
      dist.set(j, dist.get(q[h]) + 1); q.push(j);
    }
  }
  const taken = (i) => state.players.some((p) => !p.dead && p.pos === i && p.enveloped !== monster.id && p.seized !== monster.id)
    || state.monsters.some((m) => m !== monster && m.pos === i);
  const carried = [
    ...(monster.carrying !== null && monster.carrying !== undefined ? [state.players[monster.carrying]] : []),
    ...(monster.inside ?? []).map((s) => state.players[s]),
  ].filter(Boolean);
  let moved = 0;
  for (let k = 0; k < n; k++) {
    const here = dist.get(monster.pos);
    if (here === undefined || here <= 1) break;   // no way through, or already beside them
    const { x, y } = g.coords(monster.pos);
    let next = -1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (dist.get(j) === here - 1 && !taken(j) && canWalk(board, monster, monster.pos, j, state)) { next = j; break; }
    }
    if (next < 0) break;
    flingGate(state, board, monster, monster.pos, next, ctx, events);   // the Dullahan: a locked door gives way
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: next });
    monster.prev = monster.pos; monster.pos = next;
    for (const pl of carried) { events.push({ type: 'step', seat: pl.seat, from: pl.pos, to: next, pulled: true }); pl.pos = next; }
    moved++;
    const trap = monsterEnters(state, board, monster, next, ctx, events,
      (dice, kind) => hurtMonster(state, board, monster, dice, kind, () => 1 + ctx.randInt(state, 6), ctx, events));
    if (!state.monsters.includes(monster) || trap.stop) break;
  }
  if (moved && monster.disguise !== null && monster.disguise !== undefined) dropDisguise(state, monster, ctx, 'it was dragged');
  void card;
  return moved;
}

// --- Traps and teleports (designer, 2026-12-03) ---------------------------------------------------------------
// A trap catches a monster that teleports like any other. But when it uses a teleporting skill (Shadow Trap,
// Curseblood Ritual, Swoop, Perch, Infatuation, Illusory Allies' swap) it leaves the trap, unless the trap is of
// an element it is weak to (monster.trap: { id, element }, set when the trap catches it; cards/events.js element).
// Choke's hold (this turn) isn't a trap: it stops teleports as it always has.
export const inTrap = (monster) => !!monster.trap && ((monster.immobileRounds ?? 0) > 0 || !!monster.mods?.trapHeld);
// The Ninth Nail (trap.fast) holds whatever it fixes.
export const trapHolds = (state, monster) => !!monster.trap?.fast || (!!monster.trap?.element && isWeakTo(state, monster, monster.trap.element));
function leaveTrap(state, monster, card, ctx, how) {
  ctx.log(state, `The ${card.name} ${how} out of the trap.`);
  delete monster.trap;
  monster.immobileRounds = 0;
  if (monster.mods?.trapHeld) { monster.mods.trapHeld = false; if (!monster.mods.choked) monster.mods.immobile = false; }
}
// Does a teleport need checking (a trap, or a Seal)?
const blinkChecked = (monster) => inTrap(monster) || !!monster.mods?.sealed;
// Before a teleporting skill: true if the trap holds it (it stays), else it is out of any trap (and may go).
function teleportHeld(state, monster, card, ctx) {
  // Seal on a Demon (designer, 2026-12-03): no teleport this turn.
  if (monster.mods?.sealed) { ctx.log(state, `The ${card.name} tries to vanish, but the Seal holds it.`); return true; }
  if (!inTrap(monster)) return !!monster.mods?.choked;
  if (trapHolds(state, monster)) {
    ctx.log(state, `The ${card.name} tries to vanish, but the ${DAMAGE_KINDS[monster.trap.element]?.label ?? ''} trap holds it fast.`);
    return true;
  }
  if (monster.mods?.choked) return true;
  leaveTrap(state, monster, card, ctx, 'vanishes');
  return false;
}

// The door the monster is stuck at: its next step toward its prey crosses a
// door it can't pass. null if none (or a ghost).
export function doorInPath(state, board, monster) {
  if (bodyOf(monster.kind) === 'incorporeal') return null;
  const t = nearestTarget(state, board, monster.pos, monster);
  const next = t?.path?.[1];
  if (next === undefined || canWalk(board, monster, monster.pos, next)) return null;
  const k = edgeBetween(board.grid, monster.pos, next);
  return anyDoor(board.grid.edgeAt(k)) ? k : null;
}

const KIND_TO_TYPE = { physical: 'P', mental: 'M', spiritual: 'S' };

// "1-3" -> [1,3]; "6" -> [6,6]; "Persistent" -> null.
function rollRange(roll) {
  const m = /^(\d)(?:-(\d))?$/.exec(String(roll).trim());
  return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null;
}
// Damage spec: "4", "die", "2 dice", "die, R4"...
function damageSpec(spec) {
  // "({1}, die)": a target location first ({n} = a numbered spot on the map,
  // not on the board yet), then the damage.
  const t = String(spec).trim().replace(/^\{[^}]*\}\s*,\s*/, '');
  const n = /^(\d+)\s*dice/.exec(t);
  if (n) return { dice: Number(n[1]) };
  const plus = /^die\s*\+\s*(\d+)/.exec(t);   // "die + 1" (the Ankou's Fetch)
  if (plus) return { dice: 1, fixed: Number(plus[1]) };
  if (/^die/.test(t)) return { dice: 1 };
  const f = /^(\d+)/.exec(t);
  return f ? { fixed: Number(f[1]) } : null;
}
export function parseAbility(text) {
  const ops = [];
  const unknown = [];
  // Curseblood Ritual: "+1 ritual. At 3 ritual: Global Attack (10)": the
  // count goes up each time; at the mark the Global Attack, and it starts over.
  // Swoop: "Immediately land adjacent to the nearest player": a teleport. The Gremlin's Out of Your Kit says "the player
  // carrying the most working Equipment": the same teleport, as besideNearest lands beside the Tinkerer's prey.
  if (/land adjacent to the (nearest player|player carrying the most working Equipment)/i.test(text)) ops.push({ op: 'teleport', to: 'player' });
  // The Death Coach's Driver (deathCoach.js): Back to the Box, "land adjacent to its Coach"; the Coach's Rein In (n).
  if (/land adjacent to its Coach/i.test(text)) ops.push({ op: 'teleport', to: 'coach' });
  const rein = /Rein In \((\d+)\)/.exec(text);
  if (rein) { ops.push({ op: 'reinIn', n: Number(rein[1]) }); text = text.replace(rein[0], ''); }
  // "Slip into the crowd": the Aswang's Back into the Crowd (aswang.js).
  if (/slip into the crowd/i.test(text)) ops.push({ op: 'crowd' });
  // The Sluagh (sluagh.js): "Soul Pull (6)", "Westward Sweep (die)".
  const pull = /Soul Pull \((\d+)\)/i.exec(text);
  if (pull) { ops.push({ op: 'soulPull', n: Number(pull[1]) }); text = text.replace(pull[0], ''); }
  // The Corrupted Yaksha (yaksha.js): "Root Surge (3)", "Through the Trees".
  const surge = /Root Surge \((\d+)\)/i.exec(text);
  if (surge) { ops.push({ op: 'rootSurge', n: Number(surge[1]) }); text = text.replace(surge[0], ''); }
  if (/Through the Trees/i.test(text)) { ops.push({ op: 'teleport', to: 'trees' }); text = text.replace(/Through the Trees/i, ''); }
  const wsw = /Westward Sweep \(([^)]*)\)/i.exec(text);
  if (wsw) { ops.push({ op: 'westSweep', dmg: damageSpec(wsw[1]) }); text = text.replace(wsw[0], ''); }
  const rit = /\+1 ritual\.?\s*At (\d+) ritual:\s*Global Attack \(([^)]*)\)/i.exec(text);
  if (rit) text = text.replace(rit[0], '');
  const re = /(Area Attack|Global Attack|LoS Attack|Attack|Exhaust|Pursue|Outflank|Retreat|Snatch|Heal|Teleport)(?!\s*&)\s*(?:\(([^)]*)\)|\[(\d+)\]|to (Lair))?/g;
  let m;
  const push = (o) => ops.push({ ...o, _at: m.index });   // in the card's order (see below)
  while ((m = re.exec(text))) {
    const [, word, paren, bracket, toLair] = m;
    const arg = paren ?? bracket ?? toLair ?? '';
    if (word === 'Exhaust') {
      // Exhaust (Defensive die | Movement die | All slotted dice).
      push({ op: 'exhaust', what: /all defens/i.test(arg) ? 'allDefense' : /all/i.test(arg) ? 'all' : /move/i.test(arg) ? 'movement' : 'defense' });
      continue;
    }
    if (word === 'Pursue' || word === 'Outflank') push({ op: 'pursue', n: parseInt(arg, 10) || 0, word });
    // "Retreat (6) into the dark": it ends in the dark space farthest from everyone it can reach (the Shade's Fade).
    else if (word === 'Retreat') push({ op: 'retreat', n: parseInt(arg, 10) || 0, ...(/^\s*into the dark/i.test(text.slice(re.lastIndex)) ? { dark: true } : {}) });
    else if (word === 'Heal') push({ op: 'heal', n: parseInt(arg, 10) || 0 });
    // "Snatch (6)": the Gremlin's Spare Parts (gremlin.js): it takes an item from the one it reached and bolts n spaces.
    else if (word === 'Snatch') push({ op: 'snatch', n: parseInt(arg, 10) || 0 });
    // "Teleport (dark space nearest the nearest player)": the Shade's Slip Through Shadows (shade.js).
    else if (word === 'Teleport') push({ op: 'teleport', to: /dark/i.test(arg) ? 'dark' : /light/i.test(arg) ? 'light' : 'lair', ...(/most alone/i.test(arg) ? { lone: true } : {}) });
    else if (word === 'Area Attack') {
      const [dmg, rad] = arg.split(',');
      const r = /(\d+)/.exec(rad ?? '');
      // "all players inside": everyone in the monster's building (White Lady's Regret).
      if (/inside/i.test(rad ?? '')) push({ op: 'area', dmg: damageSpec(dmg), inside: true });
      // "nearest occupied building to Lair": everyone in that building (Poltergeist's Torment).
      else if (/occupied building/i.test(rad ?? '')) push({ op: 'area', dmg: damageSpec(dmg), building: 'nearLair' });
      // "Only affects outdoor spaces" (Banshee's Keen).
      else push({ op: 'area', dmg: damageSpec(dmg), radius: r ? Number(r[1]) : 2, ...(/outdoor/i.test(text) ? { outdoor: true } : {}) });
    } else if (word === 'Global Attack') push({ op: 'global', dmg: damageSpec(arg) });
    // "LoS Attack (die, nearest)": only the nearest it can see (the Ankou's The Head Turns).
    else if (word === 'LoS Attack') push({ op: 'los', dmg: damageSpec(arg), ...(/nearest/i.test(arg) ? { nearest: true } : {}) });
    else if (word === 'Attack') {
      const d = damageSpec(arg);
      const target = /^\{(\d+)\}/.exec(String(arg).trim());
      if (d) push({ op: 'attack', dmg: d, ...(target ? { target: Number(target[1]) } : {}) });
    }
  }
  if (rit) ops.push({ op: 'ritual', at: Number(rit[1]), dmg: damageSpec(rit[2]), _at: text.length });
  // Trample (dmg, n): a charge of n spaces at the nearest player, through them
  // and on in a straight line; everyone on a space it charges through takes
  // the damage (Ushi-Oni's Run Down).
  const tr = /Trample \(([^,)]*),\s*(\d+)\)/.exec(text);
  if (tr) {
    ops.push({ op: 'pursue', n: Number(tr[2]), word: 'Trample', _at: tr.index });
    ops.push({ op: 'trample', dmg: damageSpec(tr[1]), _at: tr.index + 1 });
    text = text.replace(tr[0], '');
  }
  // Target, Pin, Drop, appear, Block / Unblock (group 7, for the objective monsters).
  const more = /(Target & appear inside \(occupied building nearest \{(\d+)\}\)|Target \(([^)]*)\)|Pin \((\d+)\)|Drop \(([^)]*)\)|Pull \((\d+)\)|Unblock \(all doors\)|Block \(all doors\))/g;
  let k;
  while ((k = more.exec(text))) {
    const [all, , near, who, pin, drop, pull] = k;
    if (near) ops.push({ op: 'appear', near: Number(near), _at: k.index });
    else if (pull) ops.push({ op: 'pull', n: Number(pull), _at: k.index });
    else if (who !== undefined) ops.push({ op: 'target', who: /least injured/i.test(who) ? 'leastInjuredInside' : /lair/i.test(who) ? 'nearestLair' : /cosor/i.test(who) ? 'cosor' : 'nearest', _at: k.index });
    else if (pin) ops.push({ op: 'pin', dmg: { fixed: Number(pin) }, _at: k.index });
    else if (drop !== undefined) ops.push({ op: 'drop', item: drop.trim().toLowerCase(), _at: k.index });
    else if (/^Unblock/.test(all)) ops.push({ op: 'unblock', _at: k.index });
    else ops.push({ op: 'block', _at: k.index });
  }
  ops.sort((a, b) => (a._at ?? -1) - (b._at ?? -1));
  for (const o of ops) delete o._at;
  // Trap (2 dice): sprung at once where it lands (Barghest's Shadow Trap).
  // Drag (die, 5M into nearest building): an attack; if it lands, they are
  //   dragged up to 5 spaces into the nearest building (Skinwalker's Bear Maul).
  // Lure (die, R4): everyone within 4 is pulled one die's worth of spaces toward it.
  // Consume (die): everyone in Close range after that; it heals what it deals (Wendigo's Feed).
  // Seize player: a 2-dice attack; if it lands, the player is Seized (Ushi-Oni's Abduct).
  const late = [
    [/Trap \(([^)]*)\)/, (m) => ({ op: 'trap', dmg: damageSpec(m[1]) })],
    [/Drag \(([^,)]*),\s*(\d+)/, (m) => ({ op: 'drag', dmg: damageSpec(m[1]), n: Number(m[2]) })],
    [/Lure \(([^,)]*),\s*R(\d+)\)/, (m) => ({ op: 'lure', dmg: damageSpec(m[1]), radius: Number(m[2]) })],
    [/Consume \(([^)]*)\)/, (m) => ({ op: 'consume', dmg: damageSpec(m[1]) })],
    [/Seize player/, () => ({ op: 'seize', dmg: { dice: 2 } })],
    // The Night Hag (hag.js): Hag-Ride (8) flies to the sleeper; Weigh Down (2 dice) strikes them (+1 Weight through
    // Defense); Snuff the Lights puts out every light near her.
    [/Hag-Ride \((\d+)\)/, (m) => ({ op: 'hagride', n: Number(m[1]) })],
    [/Weigh Down \(([^)]*)\)/, (m) => ({ op: 'attack', dmg: damageSpec(m[1]), weigh: true })],
    [/Snuff the Lights/, () => ({ op: 'snuff' })],
    // The Erlking (erlking.js): Whisper (die + 1), an Attack; through Defense, +1 Enchantment on the Child the one hit
    // holds. Daughters (2): his daughters rise on the road home.
    [/Whisper \(([^)]*)\)/, (m) => ({ op: 'attack', dmg: damageSpec(m[1]), whisper: true })],
    [/Daughters \((\d+)\)/, (m) => ({ op: 'daughters', n: Number(m[1]) })],
    // The Nachzehrer (nachzehrer.js): Chew the Shroud (6): if it sees its Kin within 6 it chews (Shroud +1) and the
    // rest of the action is not done; else the rest (Pursue the Kin, Attack). The Bell (die): its row, fixed as it rolls.
    [/Chew the Shroud \((\d+)\)/, (m) => ({ op: 'chew', n: Number(m[1]) })],
    [/The Bell \(([^)]*)\)/, (m) => ({ op: 'bell', dmg: damageSpec(m[1]) })],
    // Stuck Fast (die + 1): the Kelpie (kelpie.js): an attack; through Defense, the one hit sticks to its hide.
    [/Stuck Fast \(([^)]*)\)/, (m) => ({ op: 'seize', dmg: damageSpec(m[1]), stick: true })],
    // Flush Out (…): the Alpha Pack's (barghestPack.js).
    [/Flush Out \(([^)]*)\)/, (m) => ({ op: 'flush', n: Number(/closes in (\d+)/.exec(m[1])?.[1] ?? 0) })],
    // Ride (8): the Mare (mare.js): to the nearest lone investigator within 8, and on. The Attack after it is what it
    // does when no one is alone in reach.
    [/Ride \((\d+)\)/, (m) => ({ op: 'ride', n: Number(m[1]) })],
    // Through the Thatch (8): the Manananggal (manananggal.js): to the nearest investigator alone indoors within 8; the
    // Attack after it falls on them. No one alone indoors in reach: she pursues the nearest.
    [/Through the Thatch \((\d+)\)/, (m) => ({ op: 'thatch', n: Number(m[1]) })],
    // The Gloam (gloam.js): Slink (6), or Slip (6) only out of the light; then Long Arms (4), Close the Dark (3) or Unfurl.
    [/Slink \((\d+)\)/, (m) => ({ op: 'slink', n: Number(m[1]) })],
    [/Slip \((\d+)\)/, (m) => ({ op: 'slip', n: Number(m[1]) })],
    [/Long Arms \(([^)]*)\)/, (m) => ({ op: 'arms', dmg: damageSpec(m[1]) })],
    [/Close the Dark \(([^)]*)\)/, (m) => ({ op: 'engulf', dmg: damageSpec(m[1]) })],
    [/Unfurl/, () => ({ op: 'unfurl' })],
    // The Twin Shades (twinShades.js): Trade Places (3), then a blow to all beside each; Part Ways (6), both of them.
    [/Trade Places \(([^)]*)\)/, (m) => ({ op: 'trade', dmg: damageSpec(m[1]) })],
    [/Part Ways \((\d+)\)/, (m) => ({ op: 'part', n: Number(m[1]) })],
    // The Snuffer (snuffer.js): Breath of Soot (4) within 3; Snuff Another light; Creep (4) into the dark near its prey.
    [/Breath of Soot \(([^)]*)\) within (\d+)/, (m) => ({ op: 'soot', dmg: damageSpec(m[1]), n: Number(m[2]) })],
    // The Umbra (umbra.js): Swallow the Light (4) within 2. The Long Dark (longDark.js): No Stars (3); Call Them Home (4).
    [/Swallow the Light \(([^)]*)\) within (\d+)/, (m) => ({ op: 'swallow', dmg: damageSpec(m[1]), n: Number(m[2]) })],
    [/No Stars \(([^)]*)\)/, (m) => ({ op: 'noStars', dmg: damageSpec(m[1]) })],
    [/Call Them Home \((\d+)\)/, (m) => ({ op: 'callHome', n: Number(m[1]) })],
    // Kage-onna (kage.js): Paper Screen (4); Through the Wall (3); Beckon (3).
    [/Paper Screen \(([^)]*)\)/, (m) => ({ op: 'screen', dmg: damageSpec(m[1]) })],
    [/Through the Wall \(([^)]*)\)/, (m) => ({ op: 'wall', dmg: damageSpec(m[1]) })],
    [/Beckon \((\d+)\)/, (m) => ({ op: 'beckon', n: Number(m[1]) })],
    // The Borrowed Shadow (borrowed.js): Your Own Hand (8 at most), or Switch Places; the rest is for when it holds no shadow.
    [/Borrow \(([^)]*)\)/, (m) => ({ op: 'attack', dmg: damageSpec(m[1]), steal: true })],
    [/Your Own Hand \((\d+) at most\)/, (m) => ({ op: 'hand', cap: Number(m[1]) })],
    [/Switch Places/, () => ({ op: 'switch' })],
    [/Snuff Another/, () => ({ op: 'douse' })],
    [/Creep \((\d+)\)/, (m) => ({ op: 'creep', n: Number(m[1]) })],
    // The Hidebehind (hidebehind.js): At Their Back (8), beside its mark; Not There (6), out of sight.
    [/At Their Back \((\d+)\)/, (m) => ({ op: 'behind', n: Number(m[1]) })],
    [/Not There \((\d+)\)/, (m) => ({ op: 'vanish', n: Number(m[1]) })],
    // Lash (die): the Dullahan's Bloody Lash (dullahan.js): an Attack on its target, and the same on everyone beside them.
    [/Lash \(([^)]*)\)/, (m) => ({ op: 'attack', dmg: damageSpec(m[1]), lash: true })],
    // Fetch (die + 1): the Ankou's companion walks from the cart to the one he has come for (ankou.js).
    [/Fetch \(([^)]*)\)/, (m) => ({ op: 'fetch', dmg: damageSpec(m[1]) })],
    // Summon (Werewolf, 3): the Prime Werewolf's Rallying Call (primeWerewolf.js); what follows is only done when it can't.
    [/Summon \(([^,)]*),\s*(\d+)\)/, (m) => ({ op: 'summon', name: m[1].trim(), cap: Number(m[2]) })],
  ];
  for (const [re, make] of late) {
    const mm = re.exec(text);
    if (mm) { ops.push({ ...make(mm), _at: mm.index }); text = text.replace(mm[0], ''); }
  }
  ops.sort((a, b) => (a._at ?? -1) - (b._at ?? -1));
  for (const o of ops) delete o._at;
  // A summon comes first; everything else in the ability is what it does when it can't.
  const sm = ops.findIndex((o) => o.op === 'summon');
  if (sm >= 0) { const [s] = ops.splice(sm, 1); for (const o of ops) o.orElse = true; ops.unshift(s); }
  // The Borrowed Shadow: what follows is only done when it holds no one's shadow.
  const hd = ops.findIndex((o) => o.op === 'hand' || o.op === 'switch');
  if (hd >= 0) { const [h] = ops.splice(hd, 1); for (const o of ops) o.ifFree = true; ops.unshift(h); }
  // Ride comes first too (the Mare); an Attack in the same ability is what it does when no one is alone in reach.
  const rd = ops.findIndex((o) => o.op === 'ride');
  if (rd >= 0) { const [r] = ops.splice(rd, 1); for (const o of ops) if (o.op === 'attack') o.ifNoRide = true; ops.unshift(r); }
  // Chew the Shroud comes first (the Nachzehrer); a Pursue in the same ability goes for the Kin.
  const cw = ops.findIndex((o) => o.op === 'chew');
  if (cw >= 0) { const [c] = ops.splice(cw, 1); for (const o of ops) if (o.op === 'pursue') o.kin = true; ops.unshift(c); }
  // Through the Thatch comes first too (the Manananggal): the swoop, then the Attack on whoever it found.
  const th = ops.findIndex((o) => o.op === 'thatch');
  if (th > 0) { const [t] = ops.splice(th, 1); ops.unshift(t); }
  // The Hidebehind's At Their Back comes before its Attack too.
  const bh = ops.findIndex((o) => o.op === 'behind');
  if (bh > 0) { const [b] = ops.splice(bh, 1); ops.unshift(b); }
  for (const w of ['Seize', 'Lure', 'Consume', 'Drag', 'Trap', 'Trample']) {
    if (new RegExp(`\\b${w}\\b`).test(text)) unknown.push(w);
  }
  return { ops, unknown };
}

const rollDie = (ctx) => scriptedDie(ctx.state, 'monsterDie', () => 1 + ctx.randInt(ctx.state, 6));   // (the tutorial's: script.js)
const rollDamage = (ctx, dmg) => (dmg?.fixed ?? 0) + Array.from({ length: dmg?.dice ?? 0 }, () => rollDie(ctx)).reduce((a, b) => a + b, 0);
const describeDamage = (dmg) => (!dmg ? '?' : dmg.fixed !== undefined && dmg.dice ? `${dmg.dice === 1 ? '1 die' : `${dmg.dice} dice`} + ${dmg.fixed}` : dmg.fixed !== undefined ? `${dmg.fixed}` : dmg.dice === 1 ? '1 die' : `${dmg.dice} dice`);
const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };

// The living player nearest the monster by walking (ties: lowest seat).
// Bumped Shelf (after midnight): a hidden player can't be targeted this round.
// (Enveloped investigators are inside a Shambler: nothing else can reach them.)
const targetable = (state) => alive(state).filter((pl) => pl.hiddenRound !== state.round && !pl.hiding && !pl.enveloped);
// Who it will come for (and strike up close): not the camouflaged (Viper Hood).
const chaseable = (state) => targetable(state).filter((pl) => pl.camoRound !== state.round);
// The Strigoi always targets the Cosor holder (while someone holds it).
// The Lantern Man comes for those standing in light first (lanternMan.js; needs the board).
function prey(state, monster, board = null) {
  const all = chaseable(state);
  if (board && drawnToLight(monster)) return lightPrey(state, board, monster, all);
  if (breathes(monster)) return breathPrey(state, all);   // the Jiangshi: only those who moved this round (jiangshi.js)
  if (literal(monster)) return literalPrey(monster, all);   // the Golem: whoever last struck at it (golem.js)
  if (asks(monster)) return questionPrey(state, monster, all);    // Kuchisake-onna: her Interest (kuchisake.js)
  if (sabotages(monster)) return tinkererPrey(all);              // the Gremlin: the most working gear (gremlin.js)
  if (hides(monster)) return sickPrey(all);                       // the Aswang: the most injured (aswang.js)
  if (isHost(monster)) return sickPrey(board && hostOf(monster.kind).refuge === true ? all.filter((pl) => !sheltered(state, board, pl)) : all);   // the Sluagh: the dying (sluagh.js; refuge: not behind a shut west side)
  if (isHag(monster)) return hagPrey(state, board, all);   // the Night Hag: not those behind the Hag Stone, while there's anyone else (hag.js)
  if (hidesBehind(monster)) return markPrey(monster, all);   // the Hidebehind: only its mark (hidebehind.js)
  if (monster?.legs) return guardPrey(state, board, monster, all);   // the Manananggal: whoever stands by her legs (manananggal.js)
  if (isErlking(monster)) return erlPrey(state, all);   // the Erlking: whoever carries the Child (erlking.js)
  if (monster?.kind !== 'strigoi') return all;
  const holder = all.find((pl) => (pl.carry ?? []).some((c) => c.item === 'cosor'));
  return holder ? [holder] : all;
}
// `bait`: a pursuit also goes for the survivors left to die (rescue.js; designer, 2026-12-04), whoever is nearer.
// The Bronze Skull Lantern held up (lights.js): it comes for them first, over its own choice of prey, if it can reach
// them (`away`: working out where to run instead: no taunt).
function drawnTo(state, board, monster) {
  if (!monster || !state.lights?.length) return [];
  return taunters(state, board, chaseable(state)).filter((pl) => (pl.ridden === undefined || pl.ridden === null) && !(isHag(monster) && warded(state, board, pl)));
}
function nearestTarget(state, board, from, monster = null, { bait = false, away = false } = {}) {
  const { x, y } = board.grid.coords(from);
  const field = monster ? monsterField(state, board, monster, from) : board.grid.moveField(x, y, { keys: false });
  let best = null;
  if (!away) for (const pl of drawnTo(state, board, monster)) {
    const d = pl.pos === from ? 0 : field.dist[pl.pos];
    if (d >= 0 && (!best || d < best.d)) best = { pl, d, path: field.path(pl.pos) };
  }
  if (best) return best;
  for (const pl of [...prey(state, monster, board), ...(bait && monster?.kind !== 'strigoi' ? baitFor(state, board, monster) : [])]) {
    const d = pl.pos === from ? 0 : field.dist[pl.pos];
    if (d < 0) continue;
    // Ties: lowest seat, but a Lightning Rod (quirk) draws it.
    if (!best || d < best.d || (d === best.d && playerHas(pl, 'lightning-rod') && !playerHas(best.pl, 'lightning-rod'))) best = { pl, d, path: field.path(pl.pos) };
  }
  return best;
}

// Where the monster's movement ops would take it, and the steps (cells).
// The Glowing Salt Lamp's light (lights.js): no monster teleports into it or out of it.
function saltHeld(state, board, monster, from, to, ctx) {
  if (!anchored(state, board, from) && !anchored(state, board, to)) return false;
  ctx?.log?.(state, `The ${MONSTER_BY_ID[monster.kind].name} tries to vanish, but the salt light holds it where it is.`);
  return true;
}
function planMovement(state, board, monster, ops, ctx) {
  let pos = monster.pos;
  const steps = [];
  let open = null;   // the last walk, for half speed indoors and the torch's light: { from, n, start }
  const settle = () => {
    if (!open) return;
    const end = slowed(state, board, monster, steps, open.from, open.n, open.start);
    if (end !== null) pos = end;
    open = null;
  };
  // A summon that answers: what it does when it can't (the Mother of Mares' Brood walks) stays put (2026-12-17).
  const summonsNow = ops[0]?.op === 'summon' && !cantSummon(state, board, monster, ops[0]);
  for (const o of ops) {
    settle();
    if (o.orElse && summonsNow) continue;
    if (o.ifFree && ownerOf(state, monster)) continue;   // the Borrowed Shadow, holding one (borrowed.js)
    if (o.op === 'wall') {
      // Through the Wall (kage.js): into the wall of another building.
      const to = nextWall(state, board, monster, chaseable(state), drawnTo(state, board, monster));
      if (to && to.cell >= 0 && to.cell !== pos && !saltHeld(state, board, monster, pos, to.cell, ctx)) { steps.push({ teleport: to.cell }); pos = to.cell; }
      continue;
    }
    if (/^(pursue|retreat|flush|thatch|ride|slink|slip|creep|part|behind|vanish)$/.test(o.op)) open = { from: steps.length, n: o.n ?? 0, start: pos };
    if (o.op === 'flush') {
      // The Alpha closes in on the building it values most first (barghestPack.js).
      for (const cell of flushApproach(state, board, { ...monster, pos }, o.n ?? 5, (from) => monsterField(state, board, monster, from), (a, b) => canWalk(board, monster, a, b, state))) { steps.push(cell); pos = cell; }
      continue;
    }
    if (o.op === 'part') {
      // Part Ways (twinShades.js): this one's half of it; the other goes as it acts.
      for (const cell of partPath(state, board, { ...monster, pos }, o.n)) { steps.push(cell); pos = cell; }
      continue;
    }
    if (o.op === 'slink' || o.op === 'slip' || o.op === 'creep') {
      // The Gloam (gloam.js): through the dark, never stopping in the light. (The Snuffer's Creep: to beside its prey.)
      const cells = slink(state, board, { ...monster, pos, ...(o.op === 'creep' ? { reach: 1 } : {}) }, pos, o.n, {
        pool: chaseable(state), drawn: drawnTo(state, board, monster), slip: o.op === 'slip',
        can: (a, b) => canWalk(board, monster, a, b, state), far: (c) => monsterField(state, board, monster, c).dist,
      });
      for (const cell of cells) { steps.push(cell); pos = cell; }
      continue;
    }
    if (o.op === 'behind' || o.op === 'vanish') {
      // The Hidebehind (hidebehind.js): to its mark's back; or out of sight. (The sirens draw it as they do any other.)
      const at = { ...monster, pos }, can = (a, b) => canWalk(board, monster, a, b, state), field = monsterField(state, board, monster, pos);
      const t = o.op === 'behind' ? nearestTarget(state, board, pos, monster) : null;
      let cells = [];
      if (o.op === 'vanish') cells = notThere(state, board, at, pos, o.n, field, can);
      else if (monster.lure) for (const c of (field.path(monster.lure.cell) ?? []).slice(1, 1 + o.n)) { if (!can(cells[cells.length - 1] ?? pos, c)) break; cells.push(c); }
      else if (t) cells = atTheirBack(state, board, at, pos, t.pl, o.n, field, can);
      for (const cell of cells) { steps.push(cell); pos = cell; }
      continue;
    }
    if (o.op === 'ride') {
      // Ride (the Mare): a lone investigator in reach: to them. Else it pursues the nearest (below).
      const t = rideTarget(state, board, monster.kind, chaseable(state), monsterField(state, board, monster, pos), o.n);
      if (t) {
        for (const cell of t.path.slice(1, 1 + o.n)) {
          if (cell === t.pl.pos || !canWalk(board, monster, pos, cell, state)) break;
          steps.push(cell); pos = cell;
        }
        continue;
      }
    }
    if (o.op === 'pursue' && monster.lure) {
      // Police Patrol (after midnight): this move heads for the sirens.
      const path = monsterField(state, board, monster, pos).path(monster.lure.cell) ?? [];
      for (const cell of path.slice(1, 1 + o.n)) {
        if (!canWalk(board, monster, pos, cell, state)) break;   // a door or salt in the way
        steps.push(cell); pos = cell;
      }
      continue;
    }
    if (o.op === 'pursue' && marks(monster.kind) && markedOf(state, monster)) {
      // The Ankou: the cart drives to where a companion has the shortest walk to the one he has come for (ankou.js).
      const path = cartPath(state, board, monster, pos, monsterField(state, board, monster, pos), o.n, saltedCells(state)) ?? [];
      for (const cell of path.slice(1, 1 + o.n)) {
        if (!canWalk(board, monster, pos, cell, state)) break;
        steps.push(cell); pos = cell;
      }
      continue;
    }
    // The Nachzehrer (nachzehrer.js): it sees its Kin: it stays and chews (no move). Else Pursue goes for the Kin.
    if (o.op === 'chew') { if (isNach(monster) && chewCheck(state, board, pos).ok) return { pos, steps }; continue; }
    if (o.op === 'pursue' && o.kin && isNach(monster) && kinCell(state) >= 0) {
      const goal = kinCell(state);
      const path = monsterField(state, board, monster, pos).path(goal) ?? [];
      for (const cell of path.slice(1, 1 + o.n)) {
        if (cellRange(board.grid, pos, goal) <= RANGE.close || cell === goal || !canWalk(board, monster, pos, cell, state)) break;
        steps.push(cell); pos = cell;
      }
      continue;
    }
    if (o.op === 'pursue' && erlGoal(state, monster) >= 0) {
      // The Erlking (erlking.js): with the Child on the ground, he walks to the Child (stopping beside them).
      const goal = erlGoal(state, monster);
      const path = monsterField(state, board, monster, pos).path(goal) ?? [];
      for (const cell of path.slice(1, 1 + o.n)) {
        if (cellRange(board.grid, pos, goal) <= RANGE.close || cell === goal || !canWalk(board, monster, pos, cell, state)) break;
        steps.push(cell); pos = cell;
      }
      continue;
    }
    if (o.op === 'thatch') {
      // Through the Thatch (the Manananggal): the nearest investigator alone indoors in reach: to them. Else (below)
      // she pursues the nearest.
      const t = thatchTarget(state, board, monster.kind, prey(state, monster, board), monsterField(state, board, monster, pos), o.n);
      if (t) {
        for (const cell of t.path.slice(1, 1 + o.n)) {
          if (cell === t.pl.pos || !canWalk(board, monster, pos, cell, state)) break;
          steps.push(cell); pos = cell;
        }
        continue;
      }
    }
    if (o.op === 'pursue' || o.op === 'ride' || o.op === 'thatch') {
      const t = nearestTarget(state, board, pos, monster, { bait: true });
      if (!t) continue;
      // Walk toward them, stopping next to them, or at a door it can't pass
      // (it may Bash it: see doorInPath).
      if (o.word === 'Trample') {
        // A charge: through the player it charges at and on, straight ahead,
        // for all n spaces (or until something stops it).
        let left = o.n + (monster.drivenNow ? coachOf(monster.kind).drivenExtra : 0);   // Driven (deathCoach.js)
        for (const cell of t.path.slice(1)) {
          if (!left || !canWalk(board, monster, pos, cell, state)) { left = left ? -1 : 0; break; }
          steps.push(cell); pos = cell; left--;
        }
        const n = steps.length;
        if (left > 0 && n) {
          const a = board.grid.coords(n > 1 ? steps[n - 2] : monster.pos), b = board.grid.coords(pos);
          const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
          for (; left > 0; left--) {
            const c = board.grid.coords(pos);
            if (!board.grid.inBounds(c.x + dx, c.y + dy)) break;
            const cell = board.grid.index(c.x + dx, c.y + dy);
            if (!canWalk(board, monster, pos, cell, state)) break;
            steps.push(cell); pos = cell;
          }
        }
        continue;
      }
      // Flooded Out: a water dweller (Drag Marks to the Water) moving in or into the floodwater goes 1 space further (designer, 2026-12-04).
      const wet = wetTrail(monster.kind) && [pos, ...t.path.slice(1, 1 + o.n)].some((c) => inFlood(state, board, c));
      if (wet) ctx?.log?.(state, `The ${MONSTER_BY_ID[monster.kind].name} surges through the floodwater.`);
      for (const cell of t.path.slice(1, 1 + o.n + (wet ? 1 : 0))) {
        if (cell === t.pl.pos) break;
        if (!canWalk(board, monster, pos, cell, state)) break;
        steps.push(cell);
        pos = cell;
      }
    } else if (o.op === 'retreat' && o.dark && darkRetreat(state, board, monster, pos, o.n, steps)) {
      pos = steps[steps.length - 1] ?? pos;
    } else if (o.op === 'retreat') {
      for (let k = 0; k < o.n; k++) {
        const { x, y } = board.grid.coords(pos);
        let best = null;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!board.grid.inBounds(x + dx, y + dy)) continue;
          const c = board.grid.index(x + dx, y + dy);
          if (!canWalk(board, monster, pos, c, state)) continue;
          const t = nearestTarget(state, board, c, monster, { away: true });
          const d = t ? t.d : 99;
          if (!best || d > best.d) best = { c, d };
        }
        if (!best) break;
        steps.push(best.c);
        pos = best.c;
      }
    } else if (o.op === 'hagride') {
      // Ride the Sleeper (hag.js): she flies to the sleeper in reach and lands beside them; no one: she pursues 6.
      const s = sleeperOf(state, board, pos, o.n);
      const land = s ? landBeside(state, board, s, pos) : -1;
      if (land >= 0) { steps.push({ teleport: land }); pos = land; }
      else {
        const t = nearestTarget(state, board, pos, monster);
        if (t) for (const cell of t.path.slice(1, 7)) { if (cell === t.pl.pos || !canWalk(board, monster, pos, cell, state)) break; steps.push(cell); pos = cell; }
      }
    } else if (o.op === 'reinIn') {
      // Rein In (deathCoach.js): the Coach rolls toward its Driver, stopping beside it.
      const d = theDriver(state);
      if (d && d.pos >= 0) {
        const path = monsterField(state, board, monster, pos).path(d.pos) ?? [];
        for (const cell of path.slice(1, 1 + o.n)) {
          if (cell === d.pos || !canWalk(board, monster, pos, cell, state)) break;
          steps.push(cell); pos = cell;
        }
      }
    } else if (o.op === 'teleport' && o.to === 'coach') {
      // Back to the Box (deathCoach.js): the Driver lands beside its Coach.
      const c = theCoach(state);
      const target = c && c.pos >= 0 ? freeBeside(state, board, c.pos, pos) : -1;
      if (target >= 0 && !saltHeld(state, board, monster, pos, target, ctx)) { steps.push({ teleport: target }); pos = target; }
    } else if (o.op === 'teleport') {
      const target = o.to === 'trees' ? treesSpot(state, board, { ...monster, pos }, alive(state)) ?? -1
        : o.to === 'lair' ? lairCell(state) : o.to === 'player' ? besideNearest(state, board, pos, monster)
        : o.to === 'dark' ? darkNearest(state, board, pos, monster, o.lone) : nearestLight(state, board, pos, !!MONSTER_BY_ID[monster.kind]?.outdoorsOnly);
      if (target >= 0 && !saltHeld(state, board, monster, pos, target, ctx)) { steps.push({ teleport: target }); pos = target; }
    }
  }
  settle();
  void ctx;
  return { pos, steps };
}
// A free walkable space next to the nearest player (as the crow flies).
// Kuchisake-onna (kuchisake.js): beside her Interest.
// The Gremlin bolts with what it snatched (gremlin.js): up to n steps, each away from everyone it hunts, as it walks
// (traps on the way go off). Returns false if it fell (its turn is over).
function bolt(state, board, monster, n, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  const from = monster.pos;
  for (let k = 0; k < n; k++) {
    const { x, y } = board.grid.coords(monster.pos);
    let best = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!board.grid.inBounds(x + dx, y + dy)) continue;
      const c = board.grid.index(x + dx, y + dy);
      if (!canWalk(board, monster, monster.pos, c, state)) continue;
      if (state.players.some((p) => !p.dead && p.pos === c)) continue;
      const t = nearestTarget(state, board, c);   // away from everyone, not only the ones it hunts
      const d = t ? t.d : 99;
      const here = nearestTarget(state, board, monster.pos)?.d ?? 99;
      if (d > here && (!best || d > best.d)) best = { c, d };
    }
    if (!best) break;
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: best.c });
    monster.prev = monster.pos;
    monster.pos = best.c;
    const trap = monsterEnters(state, board, monster, best.c, ctx, events,
      (dice, kind) => hurtMonster(state, board, monster, dice, kind, () => rollDie(ctx), ctx, events));
    if (!state.monsters.includes(monster) || !monster.intents) return false;
    if (trap.stop) break;
  }
  if (monster.pos !== from) ctx.log(state, `The ${card.name} bolts to ${label(board, monster.pos)}.`);
  return true;
}
function besideNearest(state, board, from, monster = null) {
  const g = board.grid;
  { const c = erlLanding(state, board, from, monster); if (c !== null) return c; }   // the Erlking's Come With Me: beside the Child (erlking.js)
  const pool = asks(monster) ? questionPrey(state, monster, chaseable(state)) : sabotages(monster) ? tinkererPrey(chaseable(state)) : chaseable(state);
  const drawn = drawnTo(state, board, monster);
  const pl = [...(drawn.length ? drawn : pool)].sort((a, b) => gridDist(board, from, a.pos) - gridDist(board, from, b.pos))[0];
  if (!pl) return -1;
  const { x, y } = g.coords(pl.pos);
  const taken = new Set(state.players.filter((p) => !p.dead).map((p) => p.pos));
  let best = -1, bd = Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (!g.cells[c].walkable || taken.has(c)) continue;
    const d = gridDist(board, from, c);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
// The Shade's Slip Through Shadows: the free dark space nearest the nearest player (as the crow flies), within 3 of
// them; ties: nearer to where it is. -1 (it stays) when there's no dark within 3 of anyone it can come for.
const SLIP_REACH = 3;
function darkNearest(state, board, from, monster = null, lone = false) {   // (lone: nearest whoever is most alone, the Umbra's Lengthen)
  const g = board.grid;
  const drawn = drawnTo(state, board, monster);
  const far = (pl) => (lone ? alone(state, board, pl) : 0);
  const pl = [...(drawn.length ? drawn : chaseable(state))].sort((a, b) => (far(a) === far(b) ? 0 : far(b) - far(a)) || gridDist(board, from, a.pos) - gridDist(board, from, b.pos) || a.seat - b.seat)[0];
  if (!pl) return -1;
  const taken = new Set(state.players.filter((p) => !p.dead).map((p) => p.pos));
  for (const m of state.monsters) if (m.pos !== from) taken.add(m.pos);
  const salt = new Set(saltedCells(state));
  let best = -1, bd = Infinity, bf = Infinity;
  const { x, y } = g.coords(pl.pos);
  for (let dy = -SLIP_REACH; dy <= SLIP_REACH; dy++) for (let dx = -SLIP_REACH; dx <= SLIP_REACH; dx++) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (!g.cells[c].walkable || taken.has(c) || salt.has(c) || litAt(state, board, c)) continue;
    const d = gridDist(board, c, pl.pos), f = gridDist(board, from, c);
    if (d < bd || (d === bd && f < bf)) { best = c; bd = d; bf = f; }
  }
  return best;
}
// Part Ways (twinShades.js): the walk of the twin `monster`, up to n, to the dark space farthest from the other. Alone (or
// with nothing dark in reach): away from everyone, as the Shade fades.
function partPath(state, board, monster, n) {
  const other = otherTwin(state, monster), steps = [];
  if (!other) { darkRetreat(state, board, monster, monster.pos, n, steps); return steps; }
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.filter((m) => m.id !== monster.id).map((m) => m.pos)]);
  const field = monsterField(state, board, monster, monster.pos);
  const to = partCell(state, board, monster.pos, other.pos, n, field, taken);
  if (to < 0 || to === monster.pos) return steps;
  let pos = monster.pos;
  for (const cell of (field.path(to) ?? []).slice(1)) { if (!canWalk(board, monster, pos, cell, state)) break; steps.push(cell); pos = cell; }
  return steps;
}
// ... and the other's half, at once, on the first one's turn (not while something holds it). Traps on the way go off.
function partOther(state, board, monster, n, ctx, events) {
  const other = otherTwin(state, monster);
  if (!other || heldStill(other)) return;
  const from = other.pos;
  if (!walkNow(state, board, other, partPath(state, board, other, n), ctx, events)) return;
  if (other.pos !== from) ctx.log(state, `The other twin runs too, to ${label(board, other.pos)}.`);
}
const heldStill = (m) => (m.immobileRounds ?? 0) > 0 || m.mods?.immobile || m.hoisted || m.stunned;
// Another monster walks these steps, on someone else's turn (traps on the way go off). False: it fell.
function walkNow(state, board, m, steps, ctx, events) {
  for (const st of steps) {
    events.push({ type: 'monsterStep', id: m.id, from: m.pos, to: st, ...(m.minion ? { minion: true } : {}) });
    m.prev = m.pos;
    m.pos = st;
    const trap = monsterEnters(state, board, m, st, ctx, events, (dice, kind) => hurtMonster(state, board, m, dice, kind, () => rollDie(ctx), ctx, events));
    if (!state.monsters.includes(m)) return false;
    if (trap.stop) break;
  }
  shadeLight(state, board, m);
  return true;
}
// Call Them Home (longDark.js): one of the Long Dark's family, up to n spaces toward the nearest investigator (the Gloam
// its own way, through the dark).
function comeHome(state, board, m, n, ctx, events) {
  if (heldStill(m)) return;
  const steps = planMovement(state, board, m, [isGloam(m) ? { op: 'slink', n } : { op: 'pursue', n }], ctx).steps.filter((st) => typeof st !== 'object');
  walkNow(state, board, m, steps, ctx, events);
}
// The Shade's Fade: walk (up to n) to the dark space it can reach that is farthest from every player (as the crow
// flies); ties: the shorter walk. Pushes the steps; false when no dark space is in reach (it retreats as usual).
function darkRetreat(state, board, monster, from, n, steps) {
  const field = monsterField(state, board, monster, from);
  const players = chaseable(state);
  let best = -1, bs = -1, bw = Infinity;
  field.dist.forEach((d, c) => {
    if (d < 1 || d > n || litAt(state, board, c) || players.some((pl) => pl.pos === c)) return;
    const away = players.length ? Math.min(...players.map((pl) => gridDist(board, c, pl.pos))) : 0;
    if (away > bs || (away === bs && d < bw)) { best = c; bs = away; bw = d; }
  });
  if (best < 0) return false;
  const was = steps.length;
  let pos = from;
  for (const cell of (field.path(best) ?? []).slice(1)) {
    if (!canWalk(board, monster, pos, cell, state)) break;
    steps.push(cell); pos = cell;
  }
  return steps.length > was;
}
function lairCell(state) {
  return state.mystery?.spawnCell ?? -1;
}
// (`outdoors`: for a monster that can't enter buildings.)
function nearestLight(state, board, from, outdoors = false) {
  let best = -1, bd = Infinity;
  const a = board.grid.coords(from);
  board.light.forEach((_, i) => {   // (the town's lights, and the team's: light.js)
    if (!board.grid.cells[i].walkable || (outdoors && board.grid.cells[i].area === 'indoor') || !litAt(state, board, i)) return;
    const b = board.grid.coords(i);
    const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}
const gridDist = (board, a, b) => cellRange(board.grid, a, b);
// Players a melee Attack can reach: Close range (adjacent, diagonals too).
const inClose = (state, board, pos) => alive(state).filter((pl) => cellRange(board.grid, pos, pl.pos) <= RANGE.close);

// A fly swarm's route from `from` to the nearest living player: over any
// terrain and through any door, but walls and windows stop it. Returns cells or null.
export function swarmRoute(state, board, from) {
  return swarmRouteTo(board, from, new Set(chaseable(state).map((pl) => pl.pos)));
}
// Flies get through any door (locked, nailed, boarded: through the gaps);
// walls and windows stop them.
const flyOverride = (k, t) => (t && t !== 'wall' && t !== 'window' ? 'door' : t);
export function swarmRouteTo(board, from, targets) {
  const grid = board.grid;
  const n = grid.cells.length;
  const prev = new Int32Array(n).fill(-2);
  prev[from] = -1;
  const queue = [from];
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    if (targets.has(i)) {
      const path = [];
      for (let c = i; c >= 0; c = prev[c]) path.unshift(c);
      return path;
    }
    const { x, y } = grid.coords(i);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!grid.inBounds(x + dx, y + dy) || !grid.canCross(x, y, dx, dy, () => true, flyOverride)) continue;
      const j = grid.index(x + dx, y + dy);
      if (prev[j] === -2) { prev[j] = i; queue.push(j); }
    }
  }
  return null;
}
const swarmVictim = (state, path) => (path ? alive(state).find((pl) => pl.pos === path[path.length - 1]) : null);

// The player a melee Attack goes for: in Close range, nearest first.
function closeTarget(state, board, pos, monster = null) {
  const allowed = new Set([...prey(state, monster, board), ...drawnTo(state, board, monster)]);
  let near = inClose(state, board, pos).filter((pl) => pl.hiddenRound !== state.round && allowed.has(pl) && !(isHag(monster) && warded(state, board, pl)));
  if (!near.length) return null;
  // Intelligent: not someone standing on a trap, if there's anyone else to hit.
  if (monster && isIntelligent(monster.kind)) {
    const traps = new Set(trapCells(state, monster.kind));
    const clear = near.filter((pl) => !traps.has(pl.pos));
    if (clear.length) near = clear;
  }
  const t = nearestTarget(state, board, pos, monster);
  // Facing (facing.js: the Pontianak, the Jiangshi): turned to the one it hunts, it strikes only what is in front.
  if (faces(monster)) {
    const look = { ...monster, pos };
    if (t) faceToward(board, look, t.pl.pos);
    near = near.filter((pl) => inFront(board, look, pl.pos));
    if (!near.length) return null;
  }
  return near.find((pl) => pl === t?.pl) ?? near[0];
}

// Who an Area Attack from `pos` can strike, of those in its reach: the Jiangshi only those who moved (jiangshi.js);
// a facing monster only what is in front of it, turned to the one it hunts (facing.js).
function areaPrey(state, board, monster, pos, players) {
  let out = players;
  if (breathes(monster)) { const heard = new Set(breathPrey(state, alive(state))); out = out.filter((pl) => heard.has(pl)); }
  if (faces(monster)) {
    const look = { ...monster, pos };
    const t = nearestTarget(state, board, pos, monster);
    if (t) faceToward(board, look, t.pl.pos);
    out = out.filter((pl) => inFront(board, look, pl.pos));
  }
  return out;
}

// One action from one die: the card ability whose roll range includes it.
function actionFor(card, roll, monster = null, state = null) {
  const idx = card.abilities.findIndex((a) => { const r = rollRange(a.roll); return r && roll >= r[0] && roll <= r[1]; });
  if (idx < 0) return { roll, ability: -1, name: 'Waits', text: 'Nothing on its card for this roll', ops: [], unknown: [] };
  const a = strandedAbility(monster, card.abilities[idx]) ?? card.abilities[idx];   // the Manananggal, legs ruined (manananggal.js)
  // Disabled by its weakness track.
  if (monster?.disabled?.[a.name]) return { roll, ability: -1, name: `${a.name} (disabled)`, text: 'Disabled by its weakness', ops: [], unknown: [] };
  const { ops: printed, unknown } = parseAbility(a.text);
  const ops = harder(state, card, printed);
  return { roll, ability: idx, name: a.name, kind: a.kind, text: a.text, ops, unknown };
}

// Would the monster's declared actions hit this investigator if they stood at
// `pos` instead (the bot looking for a safe space: bot.js)? Nothing is changed.
export function wouldHit(state, board, monster, seat, pos) {
  if (!monster?.intents?.length) return false;
  // (Standing somewhere else means moving there: the Jiangshi finds whoever moved: jiangshi.js.)
  const view = { ...state, players: state.players.map((p) => (p.seat === seat ? { ...p, pos, ...(pos !== p.pos ? { movedRound: state.round } : {}) } : p)) };
  return predictVictims(view, board, { ...monster }, monster.intents).includes(seat);
}

// The same, as the hits themselves: their damage types (P/M/S), one for each action that would land.
// `alone`: as if no teammate were about, so what lands there whatever the others do after.
export function hitsAt(state, board, monster, seat, pos, { alone = false } = {}) {
  if (!monster?.intents?.length) return [];
  const view = { ...state, players: state.players.map((p) => (p.seat === seat ? { ...p, pos, ...(pos !== p.pos ? { movedRound: state.round } : {}) } : alone ? { ...p, dead: true } : p)) };
  const m = { ...monster };
  return predictVictims(view, board, m, monster.intents).includes(seat) ? m.dangerTypes?.[seat] ?? ['P'] : [];
}

// The declared actions as a route, for the board's preview (play/monsterRoute.js): for each action in order, where
// it starts, the spaces it walks (or a teleport), where it ends, and where it strikes: { cell, seat, melee, area }.
// Nothing is changed. (The Adze's swarms and the Shambler's chase have their own guides.)
// Stop the Clock (the Silvered Pocket Watch): its next declared action is cancelled. Returns the action's name, or null.
export function cancelIntent(state, board, monster) {
  if (!monster?.intents?.length) return null;
  const gone = monster.intents.shift();
  monster.danger = predictVictims(state, board, monster, monster.intents);
  return gone.name;
}

function routeNow(state, board, monster) {
  const card = MONSTER_BY_ID[monster?.kind];
  if (!card || !monster.intents?.length || card.actsBy === 'swarm' || card.actsBy === 'chase' || monster.pos < 0) return [];
  const out = [];
  let pos = monster.pos;
  for (const intent of monster.intents) {
    const type = KIND_TO_TYPE[intent.kind] ?? card.evidence?.attack ?? 'P';
    const from = pos;
    if (intent.ops.some((o) => o.op === 'douse')) state = dimmed(state, board, { ...monster, pos });   // Draw the Dark (snuffer.js)
    const plan = planMovement(state, board, { id: monster.id, pos, kind: monster.kind, lure: monster.lure, marked: monster.marked, grudge: monster.grudge, interest: monster.interest, legs: monster.legs, reach: monster.reach, markSeat: monster.markSeat, house: monster.house, home: monster.home, stole: monster.stole }, intent.ops, null);
    pos = plan.pos;
    const strikes = [];
    const add = (pl, more = {}) => { if (pl && !strikes.some((x) => x.seat === pl.seat)) strikes.push({ cell: pl.pos, seat: pl.seat, ...more }); };
    let aim = null;
    let row = null;   // the Sluagh's Westward Sweep: the whole row it strafes (sluagh.js)
    const chews = intent.ops[0]?.op === 'chew' && isNach(monster) && chewCheck(state, board, pos).ok;   // the Nachzehrer chews: nothing else (nachzehrer.js)
    for (const o of chews ? [] : intent.ops) {
      if (o.ifFree && ownerOf(state, monster)) continue;
      const kin = kindred(state, board, monster, o, pos);
      if (kin) { for (const pl of kin) add(pl, { area: true }); continue; }
      if (o.op === 'target') aim = pickTarget(state, board, { ...monster, pos }, o.who);
      else if (o.op === 'hagride') aim = sleeperOf(state, board, pos, 1);   // the Night Hag lands beside the sleeper (hag.js)
      else if (o.op === 'attack') {
        const t = aim ?? closeTarget(state, board, pos, monster);
        add(t, { melee: !!t && cellRange(board.grid, pos, t.pos) <= RANGE.close });
        if (o.lash) for (const pl of lashed(board, monster, t, alive(state))) add(pl, { area: true });
      } else if (o.op === 'arms') {
        const t = inArms(state, board, monster, pos, chaseable(state), drawnTo(state, board, monster))[0];
        add(t, { melee: !!t && cellRange(board.grid, pos, t.pos) <= RANGE.close });
      } else if (o.op === 'trade') { for (const pl of besideTwins(state, board, monster, pos)) add(pl, { area: true });
      } else if (o.op === 'swallow' || o.op === 'noStars') { for (const pl of caughtBy(state, board, o, pos, alive(state))) add(pl, { area: true });
      } else if (o.op === 'soot') { for (const pl of inSoot(state, board, pos, o.n, alive(state))) add(pl, { area: true });
      } else if (o.op === 'engulf') { for (const pl of inTheDark(state, board, monster, pos, alive(state))) add(pl, { area: true });
      } else if (o.op === 'drag' || o.op === 'seize') add(closeTarget(state, board, pos, monster), { melee: true });
      else if (o.op === 'trample') for (const pl of trampled(state, board, monster, from, plan.steps)) add(pl, { melee: true });
      else if (o.op === 'trap' || o.op === 'consume') for (const pl of inClose(state, board, pos)) add(pl, { melee: true });
      else if (o.op === 'los') for (const pl of losTargets(state, board, pos, o)) add(pl);
      else if (o.op === 'fetch') { const t = markedOf(state, monster); if (t && canFetch(board, monster, pos, t, saltedCells(state))) add(t, { melee: true }); }
      else if (o.op === 'flush') for (const pl of flushVictims(state, board, { ...monster, pos })) add(pl, { area: true });
      else if (o.op === 'area') for (const pl of areaPrey(state, board, monster, pos, areaTargets(state, board, pos, o, alive(state)))) add(pl, { area: true });
      else if (o.op === 'global' || (o.op === 'ritual' && (monster.rituals ?? 0) + 1 >= o.at)) for (const pl of alive(state)) add(pl, { area: true });
      else if (o.op === 'soulPull') add(pullTarget(state, board, monster, pos, alive(state).filter((pl) => !sheltered(state, board, pl))));
      else if (o.op === 'westSweep') {
        row = intent.row ?? board.grid.coords(pos).y;
        for (const pl of sweepTargets(state, board, row, alive(state))) add(pl, { area: true });
      } else if (o.op === 'bell') {
        row = intent.row ?? board.grid.coords(pos).y;   // the Nachzehrer's Bell (nachzehrer.js)
        for (const pl of bellTargets(board, row, alive(state))) add(pl, { area: true });
      }
    }
    out.push({ name: intent.name, roll: intent.roll, type, from, steps: plan.steps, to: pos, strikes, ...(row !== null ? { row } : {}) });
  }
  return out;
}

// Who the declared actions would hit if the round ended now: the actions
// play in order, each starting where the last one left the monster.
// The Mare's rider's walking field (as a player walks), for Ridden Hard (mare.js).
const riderField = (board) => (from) => { const { x, y } = board.grid.coords(from); return board.grid.moveField(x, y, { keys: false }); };
// Would Ride climb onto `pl` (beside it and alone)? (mare.js)
const isLoneFor = (state, board, monster, pl) => !(pl.ridden !== undefined && pl.ridden !== null) && rideable(state, board, monster.kind, pl);
// Through the Thatch (the Manananggal): the investigator alone indoors beside `pos` she flew to, or null.
function thatchNear(state, board, monster, pos) {
  const near = { dist: board.grid.cells.map((_, i) => (cellRange(board.grid, pos, i) <= RANGE.close ? 0 : -1)), path: (c) => [c] };
  return thatchTarget(state, board, monster.kind, prey(state, monster, board), near, 0)?.pl ?? null;
}
// Everyone beside either twin: they trade places first, so it comes to the same (twinShades.js).
const besideTwins = (state, board, monster, pos) => {
  const other = otherTwin(state, monster);
  return [...new Set([...inClose(state, board, pos), ...(other ? inClose(state, board, other.pos) : [])])];
};
// Swallow the Light (umbra.js): everyone within n. No Stars (longDark.js): everyone on a dark space, anywhere.
const caughtBy = (state, board, o, pos, pool) => pool.filter((pl) => (o.op === 'swallow' ? cellRange(board.grid, pos, pl.pos) <= o.n : !litAt(state, board, pl.pos)));
// Kage-onna (kage.js) and the Borrowed Shadow (borrowed.js): who this part of the action falls on, or null (not theirs).
function kindred(state, board, monster, o, pos) {
  if (o.op === 'screen') return atScreen(board, monster, alive(state));
  if (o.op === 'wall') return [atWall(board, buildingId(board, pos), pos, targetable(state))].filter(Boolean);
  if (o.op === 'hand') return [ownHand(state, board, monster, targetable(state))?.mate].filter(Boolean);
  return null;
}
// The Snuffer (snuffer.js) puts a light out before it acts: what's coming is worked out in the dark it will make.
function predictVictims(state, board, monster, intents) {
  if (!isSnuffer(monster)) return victimsNow(state, board, monster, intents);
  const out = victimsNow(dimmed(state, board, monster), board, monster, intents);
  board.syncLamps?.(state);
  return out;
}
export function previewRoute(state, board, monster) {
  if (!isSnuffer(monster)) return routeNow(state, board, monster);
  const out = routeNow(dimmed(state, board, monster), board, monster);
  board.syncLamps?.(state);
  return out;
}
function victimsNow(state, board, monster, intents) {
  const seats = new Set();
  const types = {};
  // The Mare, riding: only its rider is in danger (mare.js).
  if (riding(monster)) { monster.dangerTypes = { [monster.riding]: ['M'] }; return [monster.riding]; }
  if (isAhool(monster)) return ahoolDanger(state, board, monster);   // the Ahool: its beats (ahool.js)
  if (stuckTo(state, monster)) return kelpieDanger(state, monster);   // the Kelpie, holding someone (kelpie.js)
  let rode = false;
  let pos = monster.pos;
  const card = MONSTER_BY_ID[monster.kind];
  for (const intent of intents) {
    const type = KIND_TO_TYPE[intent.kind] ?? card?.evidence.attack;
    const before = [...seats];
    seats.clear();   // (whoever this action hits; the rest are put back below)
    const from = pos;
    if (intent.ops.some((o) => o.op === 'douse')) state = dimmed(state, board, { ...monster, pos });   // Draw the Dark (snuffer.js)
    const plan = planMovement(state, board, { id: monster.id, pos, kind: monster.kind, lure: monster.lure, marked: monster.marked, grudge: monster.grudge, interest: monster.interest, legs: monster.legs, reach: monster.reach, markSeat: monster.markSeat, house: monster.house, home: monster.home, stole: monster.stole }, intent.ops, null);
    pos = plan.pos;
    const swarm = MONSTER_BY_ID[monster.kind]?.actsBy === 'swarm';
    let thAim = null;
    const chews = intent.ops[0]?.op === 'chew' && isNach(monster) && chewCheck(state, board, pos).ok;   // the Nachzehrer chews: no blow (nachzehrer.js)
    for (const o of chews ? [] : intent.ops) {
      if (o.ifFree && ownerOf(state, monster)) continue;
      const kin = kindred(state, board, monster, o, pos);
      if (kin) { for (const pl of kin) seats.add(pl.seat); continue; }
      if (o.op === 'thatch') thAim = thatchNear(state, board, { ...monster, pos }, pos);
      else if (o.op === 'attack' && swarm && o.target !== undefined) {
        if (!livingVictims(state).length) for (const pl of alive(state)) seats.add(pl.seat);
      } else if (o.op === 'attack' && swarm) {
        const v = swarmVictim(state, swarmRoute(state, board, pos));
        if (v) seats.add(v.seat);
      } else if (o.op === 'ride') {
        const t = closeTarget(state, board, pos, monster);
        if (t && (rode = isLoneFor(state, board, monster, t))) seats.add(t.seat);
      } else if (o.op === 'attack') {
        if (o.ifNoRide && rode) continue;
        const t = thAim ?? closeTarget(state, board, pos, monster);
        if (t) seats.add(t.seat);
        if (o.lash) for (const pl of lashed(board, monster, t, alive(state))) seats.add(pl.seat);
      } else if (o.op === 'arms') {
        const t = inArms(state, board, monster, pos, chaseable(state), drawnTo(state, board, monster))[0];
        if (t) seats.add(t.seat);
      } else if (o.op === 'trade') {
        for (const pl of besideTwins(state, board, monster, pos)) seats.add(pl.seat);
      } else if (o.op === 'swallow' || o.op === 'noStars') {
        for (const pl of caughtBy(state, board, o, pos, alive(state))) seats.add(pl.seat);
      } else if (o.op === 'soot') {
        for (const pl of inSoot(state, board, pos, o.n, alive(state))) seats.add(pl.seat);
      } else if (o.op === 'engulf') {
        for (const pl of inTheDark(state, board, monster, pos, alive(state))) seats.add(pl.seat);
      } else if (o.op === 'trample') {
        for (const pl of trampled(state, board, monster, from, plan.steps)) seats.add(pl.seat);
      } else if (o.op === 'drag' || o.op === 'seize') {
        const t = closeTarget(state, board, pos, monster);
        if (t) seats.add(t.seat);
      } else if (o.op === 'trap' || o.op === 'consume') {
        for (const pl of inClose(state, board, pos)) seats.add(pl.seat);
      } else if (o.op === 'los') {
        for (const pl of losTargets(state, board, pos, o)) seats.add(pl.seat);
      } else if (o.op === 'fetch') {
        const t = markedOf(state, monster);
        if (t && canFetch(board, monster, pos, t, saltedCells(state))) seats.add(t.seat);
      } else if (o.op === 'flush') {
        for (const pl of flushVictims(state, board, { ...monster, pos })) seats.add(pl.seat);
      } else if (o.op === 'target') {
        const t = pickTarget(state, board, { ...monster, pos }, o.who);
        if (t) seats.add(t.seat);
      } else if (o.op === 'soulPull') {
        const t = pullTarget(state, board, monster, pos, alive(state).filter((pl) => !sheltered(state, board, pl)));
        if (t) seats.add(t.seat);
      } else if (o.op === 'westSweep') {
        for (const pl of sweepTargets(state, board, intent.row ?? board.grid.coords(pos).y, alive(state))) seats.add(pl.seat);
      } else if (o.op === 'bell') {
        for (const pl of bellTargets(board, intent.row ?? board.grid.coords(pos).y, alive(state))) seats.add(pl.seat);
      } else if (o.op === 'area') {
        for (const pl of areaPrey(state, board, monster, pos, areaTargets(state, board, pos, o, alive(state)))) seats.add(pl.seat);
      } else if (o.op === 'global' || (o.op === 'ritual' && (monster.rituals ?? 0) + 1 >= o.at)) {
        for (const pl of alive(state)) seats.add(pl.seat);
      }
    }
    // One entry per action that would hit them: two attacks on one investigator are two hits (2026-12-22: only the first
    // was counted, so the bots stood still for a second blow that killed them).
    for (const seat of seats) (types[seat] ??= []).push(type);
    for (const seat of before) seats.add(seat);
  }
  monster.dangerTypes = types; // seat -> damage types threatening them (P/M/S)
  return [...seats];
}

// Trample: who a charge along `steps` (cells) runs over: anyone standing on a
// space it passes through or ends on, and anyone on its own space as it sets off
// (2026-12-14: before, a target sharing its space gave the charge nowhere to go, and no one was hit).
function trampled(state, board, monster, from, steps) {
  const cells = new Set(steps.filter((st) => typeof st !== 'object'));
  cells.add(from);
  return targetable(state).filter((pl) => cells.has(pl.pos));
}

// Who an Area Attack from `pos` reaches: within its radius, or (inside) every
// player in the monster's building; outside any building, everyone indoors.
function areaTargets(state, board, pos, o, players) {
  if (o.building === 'nearLair') {
    // Everyone in the occupied building nearest the Lair.
    const lair = lairCell(state);
    const g = board.grid;
    const inside = players.filter((pl) => g.cells[pl.pos]?.area === 'indoor');
    if (!inside.length || lair < 0) return [];
    const near = inside.reduce((a, pl) => (gridDist(board, lair, pl.pos) < gridDist(board, lair, a.pos) ? pl : a));
    const b = buildingOf(g, near.pos);
    return inside.filter((pl) => buildingOf(g, pl.pos) === b);
  }
  if (!o.inside) return players.filter((pl) => gridDist(board, pos, pl.pos) <= o.radius && !(o.outdoor && board.grid.cells[pl.pos]?.area === 'indoor'));
  const g = board.grid;
  const indoor = (i) => g.cells[i]?.area === 'indoor';
  if (!indoor(pos)) return players.filter((pl) => indoor(pl.pos));
  const b = buildingOf(g, pos);
  return players.filter((pl) => indoor(pl.pos) && buildingOf(g, pl.pos) === b);
}

// Target (…): the player an action is aimed at, wherever they are.
//   nearestLair         the player nearest the Lair (Poltergeist's Heave)
//   leastInjuredInside  the least injured player inside the monster's building (White Lady's Wrath)
function pickTarget(state, board, monster, who) {
  // The Strigoi's Drain and Unholy Burn: whoever holds the Cosor, wherever they are.
  if (who === 'cosor') return chaseable(state).find((pl) => (pl.carry ?? []).some((c) => c.item === 'cosor')) ?? null;
  const players = prey(state, monster, board);
  if (who === 'leastInjuredInside') {
    const inside = areaTargets(state, board, monster.pos, { inside: true }, players);
    const tiers = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + b, 0);
    return inside.sort((a, b) => tiers(a) - tiers(b) || a.seat - b.seat)[0] ?? null;
  }
  const from = who === 'nearestLair' ? lairCell(state) : monster.pos;
  if (from < 0) return null;
  return [...players].sort((a, b) => gridDist(board, from, a.pos) - gridDist(board, from, b.pos) || a.seat - b.seat)[0] ?? null;
}

// Infatuation: a free space inside the occupied building nearest the site
// numbered `near` (the Church {9}); -1 if no building has anyone inside.
function appearCell(state, board, near) {
  const g = board.grid;
  const site = mapSites(g)[siteByNumber(near)]?.[0];
  const inside = alive(state).filter((pl) => g.cells[pl.pos]?.area === 'indoor');
  if (!inside.length) return -1;
  const from = site ?? inside[0].pos;
  const pl = inside.reduce((a, p) => (gridDist(board, from, p.pos) < gridDist(board, from, a.pos) ? p : a));
  const b = buildingOf(g, pl.pos);
  const taken = new Set(state.players.map((p) => p.pos));
  let best = -1, bd = Infinity;
  g.cells.forEach((c, i) => {
    if (c.area !== 'indoor' || !c.walkable || taken.has(i) || buildingOf(g, i) !== b) return;
    const d = gridDist(board, pl.pos, i);
    if (d < bd) { bd = d; best = i; }
  });
  return best >= 0 ? best : pl.pos;
}

// The White Lady: if no one is inside her building, Wrath and Regret give way
// to Infatuation (whatever the die).
function fallbackIntent(state, board, monster, card, intent, ctx) {
  if (card.id !== 'white-lady' || intent.name === 'Infatuation' || intent.ability < 0) return intent;
  if (areaTargets(state, board, monster.pos, { inside: true }, targetable(state)).length && board.grid.cells[monster.pos]?.area === 'indoor') return intent;
  const a = card.abilities.find((x) => x.name === 'Infatuation');
  ctx.log(state, `No one is inside with the ${card.name}: ${intent.name} becomes Infatuation.`);
  return { ...intent, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
}

// A move at once, outside its turn: away from everyone, `n` spaces by its own walking rules (the Ankou's cart bolting
// when a linchpin is pulled: ankou.js). Its declared actions then play from where it ends up (who's in danger, again).
export function boltNow(state, board, monster, n, ctx, events) {
  if (!n || monster.pos < 0) return;
  const card = MONSTER_BY_ID[monster.kind];
  // To the space within n of its drive farthest from every investigator (as the crow flies; ties: the shorter drive).
  const field = monsterField(state, board, monster, monster.pos);
  const living = alive(state);
  const far = (i) => (living.length ? Math.min(...living.map((pl) => cellRange(board.grid, pl.pos, i))) : 0);
  let best = monster.pos;
  for (let i = 0; i < field.dist.length; i++) {
    const d = field.dist[i];
    if (d <= 0 || d > n) continue;
    if (far(i) > far(best) || (far(i) === far(best) && d < (field.dist[best] || 0))) best = i;
  }
  const steps = best === monster.pos ? [] : field.path(best).slice(1);
  for (const st of steps) {
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: st });
    monster.prev = monster.pos;
    monster.pos = st;
  }
  if (steps.length) ctx.log(state, `The ${card.name}'s cart bolts down the street to ${label(board, monster.pos)}.`);
  if (monster.intents) monster.danger = predictVictims(state, board, monster, monster.intents);
}

// An ability carried out at once, outside the monster's turn (a weakness
// track's "Trigger Regret"): its attacks only, from where the monster stands.
export function strikeNow(state, board, monster, name, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  const a = card?.abilities.find((x) => x.name === name);
  if (!a) return;
  const type = KIND_TO_TYPE[a.kind] ?? card.evidence.attack;
  const source = `The ${card.name}'s ${a.name}`;
  for (const o of harder(state, card, parseAbility(a.text).ops)) {
    if (o.op !== 'area' && o.op !== 'global') continue;
    const targets = o.op === 'global' ? targetable(state) : areaTargets(state, board, monster.pos, o, targetable(state));
    if (!targets.length) { ctx.log(state, `${source} strikes at no one.`); continue; }
    events.push({ type: 'monsterAttack', id: monster.id, seat: targets[0].seat, cell: monster.pos, area: true, attack: type });
    for (const pl of targets) applyDamage(state, board, pl, type, rollDamage({ ...ctx, state }, o.dmg), { log: ctx.log, source, area: true }, events);
  }
}

// The doors she has shut swing open.
function openHerDoors(state, monster, source, ctx, events) {
  const doors = (monster.blockedDoors ?? []).filter((k) => state.doors?.[k] === 'blocked');
  for (const k of doors) { delete state.doors[k]; events.push({ type: 'doors', edge: k, change: 'unblock' }); }
  monster.blockedDoors = [];
  if (doors.length) ctx.log(state, `${source}: the doors she shut swing open.`);
}
// The ceremony begins (vows.js): every door she had shut opens, and she can't shut the Church's again.
export function vowsBegin(state, ctx, events) {
  for (const m of state.monsters) if (MONSTER_BY_ID[m.kind]?.vows) openHerDoors(state, m, 'The ceremony', ctx, events);
}
// A vow broken (vows.js): the White Lady comes to the Church (unless salt or a Seal holds her) and Regret strikes inside.
export function vowRegret(state, board, ctx, events) {
  const monster = state.monsters.find((m) => MONSTER_BY_ID[m.kind]?.vows);
  if (!monster) return;
  const card = MONSTER_BY_ID[monster.kind];
  if (!inVowChurch(board, monster.pos)) {
    const near = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && inVowChurch(board, p.pos));
    const cell = near.length ? appearCell(state, board, 9) : -1;
    if (cell < 0 || teleportHeld(state, monster, card, ctx) || saltHeld(state, board, monster, monster.pos, cell, ctx)) return;
    events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to: cell });
    monster.pos = cell;
    ctx.log(state, `The ${card.name} appears in the Church at ${label(board, cell)}.`);
  }
  openHerDoors(state, monster, `The ${card.name}'s Regret`, ctx, events);
  strikeNow(state, board, monster, 'Regret', ctx, events);
}

// Start of a round: roll the monster's action dice (the number in the top
// right of its card) and declare every action, in order.
export function declareIntent(state, board, monster, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  if (!card) return;
  if (monster.fleeing) { monster.intents = []; monster.danger = []; return; }   // the Red Monarch's court, running (redMonarch.js)
  if (card.actsBy === 'chase') { declareChase(state, board, monster, card, ctx, events); return; }
  // A Lesser Rakshasa's clone: it takes the real one's declared actions, and wears what it wears (rakshasa.js).
  if (isIllusion(state, monster)) {
    const real = state.monsters.find((m) => m.id === monster.of);
    monster.intents = (real?.intents ?? []).map((i) => ({ ...i }));
    monster.fog = !!real?.fog;
    monster.disguise = real?.disguise ?? null;
    monster.danger = predictVictims(state, board, monster, monster.intents);
    return;
  }
  // The Death Coach, Broken Down (deathCoach.js): its wheel hangs loose; it does nothing until its linchpin is pulled.
  if (isCoach(monster) && monster.brokenDown) {
    monster.intents = [{ roll: 0, ability: -1, name: 'Broken Down', text: 'Its wheel hangs loose: it can’t move', ops: [], unknown: [] }];
    monster.danger = [];
    events.push({ type: 'monsterIntent', id: monster.id, rolls: [], danger: [] });
    return;
  }
  // The Mare, riding: no dice; its turn is the ride (mare.js).
  if (riding(monster)) {
    monster.intents = [rideIntent(state, monster)];
    monster.danger = predictVictims(state, board, monster, monster.intents);
    ctx.log(state, `The ${card.name} rides ${state.players[monster.riding].name}: ${monster.intents[0].text}.`);
    events.push({ type: 'monsterIntent', id: monster.id, rolls: [], danger: [...monster.danger] });
    return;
  }
  // The Kelpie, holding someone: no dice; its turn is the drag, or holding them under (kelpie.js).
  if (stuckTo(state, monster)) {
    monster.intents = [kelpieIntent(state, monster)];
    monster.danger = predictVictims(state, board, monster, monster.intents);
    ctx.log(state, `The ${card.name}: ${monster.intents[0].name} (${monster.intents[0].text}).`);
    events.push({ type: 'monsterIntent', id: monster.id, rolls: [], danger: [...monster.danger] });
    return;
  }
  // The Ahool: no dice but on a dive; its turn is the beat it's on (ahool.js).
  if (isAhool(monster)) {
    monster.intents = ahoolIntents(state, board, monster, () => rollDie(ctx));
    monster.danger = predictVictims(state, board, monster, monster.intents);
    const i0 = monster.intents[0];
    ctx.log(state, `The ${card.name}${i0.roll ? ` rolls ${i0.roll}` : ''}: ${i0.name} (${i0.text}).` + (monster.danger.length ? ` In danger: ${monster.danger.map((s) => state.players[s].name).join(', ')}.` : ''));
    events.push({ type: 'monsterIntent', id: monster.id, rolls: i0.roll ? [i0.roll] : [], danger: [...monster.danger] });
    return;
  }
  { const line = chooseMark(state, board, monster); if (line) ctx.log(state, line); }   // the Hidebehind: its mark, as the round ends (hidebehind.js)
  growHunger(state, monster, ctx);   // the Preta: one hungrier each round (preta.js)
  rollDish(state, monster, () => rollDie(ctx), ctx, board);   // the Kappa: its Dish, to be mirrored (kappa.js)
  if (marks(monster.kind)) ensureMark(state, board, monster, ctx, events);   // the Ankou: who he has come for (ankou.js)
  if (faces(monster)) { const t = nearestTarget(state, board, monster.pos, monster); if (t) faceToward(board, monster, t.pl.pos); }   // facing.js
  const n = Math.max(0, (card.badge | 0) + fourPlayers(state, card).dice - (monster.diceLost ?? 0) + soulDice(monster));   // soulDice: the Sluagh, souls as dice (sluagh.js; a trial option)
  monster.intents = Array.from({ length: n }, () => actionFor(card, scriptedDie(state, 'monsterAction', () => rollDie(ctx)), monster, state));
  // Enigmatic Hourglass (after midnight): the next declared action is cancelled.
  if (monster.cancelNext && monster.intents.length) { monster.cancelNext = false; const gone = monster.intents.shift(); ctx.log(state, `The Enigmatic Hourglass cancels the ${card.name}'s ${gone.name}.`); }
  // The Sluagh's Westward Sweep (sluagh.js): the row it stands in as it rolls.
  for (const i of monster.intents) if (i.ops?.some((o) => o.op === 'westSweep')) i.row = sweepRow(state, board, monster);
  // The Nachzehrer (nachzehrer.js): a dead Kin's place drawn again; the Bell swings over the Kin's row as it rolls.
  if (isNach(monster)) {
    kinOf(state, (n) => ctx.randInt(state, n), ctx.log);
    for (const i of monster.intents) if (i.ops?.some((o) => o.op === 'bell')) i.row = bellRow(state, board, monster);
  }
  // Lesser Rakshasa: Fog and disguise from the roll until it acts.
  if (card.hiddenWeakness) declareTricks(state, monster, monster.intents, ctx, events);
  monster.danger = predictVictims(state, board, monster, monster.intents);
  const list = monster.intents.map((i) => `${i.roll}: ${i.name}${i.ability >= 0 ? ` (${i.text})` : ''}`).join('; then ');
  ctx.log(state, n
    ? `The ${card.name} rolls ${n === 1 ? 'its die' : `${n} dice`}: ${list}.` +
      (monster.danger.length ? ` In danger: ${monster.danger.map((s) => state.players[s].name).join(', ')}.` : '')
    : `The ${card.name} rolls no dice; only its constant effects apply.`);
  events.push({ type: 'monsterIntent', id: monster.id, rolls: monster.intents.map((i) => i.roll), danger: [...monster.danger] });
}

// After any action: who's in danger now.
export function refreshThreat(state, board, log = null) {
  // Lesser Rakshasa: disguised, it stays so only while an investigator can see it within 3 spaces.
  for (const monster of state.monsters) {
    if (monster.disguise === null || monster.disguise === undefined || isIllusion(state, monster)) continue;
    const seen = alive(state).some((pl) => cellRange(board.grid, pl.pos, monster.pos) <= 3 && lineOfSight(board, pl.pos, monster.pos));
    if (!seen) {
      dropDisguise(state, monster, { log: log ?? (() => {}) }, 'no one can see it');
      for (const c of state.monsters) if (isIllusion(state, c) && c.of === monster.id) c.disguise = null;
    }
  }
  syncRides(state);   // the Mare: a rider gone, or moved by something else (mare.js)
  syncKelpie(state, board);   // the Kelpie: a victim gone, or it gone (kelpie.js)
  syncHeld(state, board, log);   // the Gloam: whoever stands in light, or has a teammate beside them, is free (gloam.js)
  for (const monster of state.monsters) {
    // The Hidebehind: its mark is down: it marks another at once (hidebehind.js).
    const marked = hidesBehind(monster) ? state.players[monster.markSeat] : null;
    if (marked && (marked.dead || marked.dying || marked.escaped)) { const line = chooseMark(state, board, monster); if (line) log?.(state, line); }
    if (monster.intents) monster.danger = predictVictims(state, board, monster, monster.intents);
  }
  refreshShades(state, board);   // a lamp lit, a Pillar of Light raised, a monster pulled: the Shade's light now
}

// --- Exhaust ---------------------------------------------------------------------
// A slotted die of the named type disappears for the rest of the game (a
// black die too: that player rolls one fewer from now on).
export function exhaust(state, pl, what, ctx, events) {
  const takeFrom = what === 'movement' ? ['lastMove'] : what === 'all' ? ['defense', 'lastMove'] : ['defense'];
  const every = what === 'all' || what === 'allDefense';
  const gone = [];
  for (const key of takeFrom) {
    const list = pl[key] ?? [];
    if (!list.length) continue;
    if (every) { gone.push(...list.splice(0)); continue; }
    // One die: the strongest.
    let best = 0;
    list.forEach((d, k) => { if (d.v > list[best].v) best = k; });
    gone.push(...list.splice(best, 1));
  }
  if (!gone.length) return;
  const black = gone.filter((d) => d.kind === 'black').length;
  pl.lostBlack = (pl.lostBlack ?? 0) + black;
  ctx.log(state, `${pl.name}'s ${gone.map((d) => `${d.kind} ${d.v}`).join(' + ')} ${gone.length === 1 ? 'is' : 'are'} exhausted for the rest of the game` +
    `${black ? ` (${pl.name} now rolls ${black} fewer black ${black === 1 ? 'die' : 'dice'})` : ''}.`);
  events.push({ type: 'exhausted', seat: pl.seat, dice: gone.map((d) => ({ ...d })), what });
}

// --- Victims (Adze): townspeople its swarms prey on ------------------------------------
// At midnight each {n} target on the card becomes a victim at that site's
// Objective marker ({1} the Hotel, {5} the Bar, {13} the Hospital: see
// src/core/sites.js); a map without them has the monster disabled.
// They come out as soon as the monster is known (all its evidence found, or
// named right for Initiative), or at midnight at the latest: the team gets to
// see whom to protect before the swarms come.
export function setupVictims(state, board, monster, ctx, events) {
  if (state.npcs?.length) return;                     // already out
  const card = MONSTER_BY_ID[monster.kind];
  const targets = [];
  for (const a of card?.abilities ?? []) {
    const t = /\{(\d+)\}/.exec(a.text);
    if (t && !targets.some((v) => v.target === Number(t[1]))) targets.push({ target: Number(t[1]), name: a.name });
  }
  if (!targets.length) return;
  // Fewer victims for a smaller team: one per investigator, up to all of them
  // (chosen at random). Swarms meant for a missing victim go after another.
  // Solo: all three, together in the Hospital.
  // Solo: all three, but together, inside the Hospital (the spaces nearest its marker).
  const sites = mapSites(board.grid);
  state.npcs = [];
  const hospital = sites.hospital?.[0];
  if (state.players.length === 1 && hospital !== undefined) {
    const g = board.grid;
    const room = buildingCells(g, hospital).filter((i) => g.cells[i].walkable)
      .sort((a, b) => gridDist(board, hospital, a) - gridDist(board, hospital, b) || a - b);
    targets.forEach((t, k) => state.npcs.push({ id: `v${t.target}`, target: t.target, name: t.name, cell: room[k] ?? hospital, alive: true }));
  } else {
    const keep = Math.min(targets.length, Math.max(1, state.players.length));
    while (targets.length > keep) targets.splice(ctx.randInt(state, targets.length), 1);
    for (const t of targets) {
      const cells = sites[siteByNumber(t.target)] ?? [];
      if (!cells.length) continue;
      state.npcs.push({ id: `v${t.target}`, target: t.target, name: t.name, cell: cells[ctx.randInt(state, cells.length)], alive: true });
    }
  }
  for (const v of state.npcs) ctx.log(state, `${v.name}: a townsperson at ${label(board, v.cell)} is in the ${card.name}'s sights.`);
  events.push({ type: 'npcs', npcs: state.npcs.map((v) => ({ ...v })) });
}
const livingVictims = (state) => (state.npcs ?? []).filter((v) => v.alive);

// The swarm strikes a victim. Players in Close range can defend them: the
// best defense left among them (attacks this turn wear it down, as for any
// attack) is compared with the damage; at least the damage saves them,
// otherwise the victim dies. Either way the defender's defense wears down by
// what it took. Returns the defender (if any).
// --- Swarms in flight (Adze) ---------------------------------------------------------
// A swarm leaves the Lair toward its victim and flies SWARM_SPEED spaces each
// monster turn (walls, windows and locked doors stop it; nothing else does).
// It settles right beside its victim and strikes on the Adze's next turn (if
// that victim is dead by then, it heads for the nearest living one). One swarm
// per victim at a time. Each swarm has SWARM_HP: Fire attacks wear it down
// (equipmentPlay.js) and at 0 it's alight: it flies back to the hive and, on
// arrival, burns the Nest for 3 piercing damage. The defender's Defense die is
// exhausted only when the strike gets through (a block costs nothing for good).
// Playing solo: one swarm strikes per Adze turn, and nothing is exhausted.
//   state.swarms = [{ id, victim, pos, dmg, type, exhaust, name, ready?, burning? }]
// A monster's card can be tougher with 4 investigators (cards/monsters.js `fourPlayers`):
// more action dice, more health, harder swarms. The game counts the team it was set up for.
export function fourPlayers(state, card) {
  const n = state.config?.players ?? state.players.length;
  const f = n >= 4 ? card?.fourPlayers ?? {} : {};
  return { dice: f.dice ?? 0, hp: f.hp ?? null, swarmDice: f.swarmDice ?? 0, blow: f.blow ?? 0 };
}
// `blow`: with 4 investigators each of its hits deals this much more (the Poltergeist).
function harder(state, card, ops) {
  const more = state ? fourPlayers(state, card).blow : 0;
  return more ? ops.map((o) => (o.dmg ? { ...o, dmg: { ...o.dmg, fixed: (o.dmg.fixed ?? 0) + more } } : o)) : ops;
}
export const SWARM_SPEED = 6;
export const SWARM_BURN = 3;
export const SWARM_HP = 4;
export const SWARM_HP_SOLO = 2;   // playing solo: easy to bat away
export const SWARM_BLOCKED = 2;   // the Nest's loss each time a defender beats a swarm off        // Fire it takes to set it alight (any Fire attack counts)
function launchSwarm(state, board, monster, card, intent, o, ctx, events) {
  const victims = livingVictims(state);
  const hunted = new Set((state.swarms ?? []).filter((sw) => !sw.burning).map((sw) => sw.victim));
  // Its own victim if no swarm is after them already; else another one no swarm is after.
  const v = [victims.find((x) => x.target === o.target), ...victims].find((x) => x && !hunted.has(x.id));
  if (!v) return;                     // every victim already has a swarm coming: this one stays home
  // Playing solo: one swarm on the map at a time.
  const solo = (state.config?.players ?? state.players.length) === 1;
  if (solo && (state.swarms ?? []).length) return;
  const sw = {
    id: `s${(state.swarmCount = (state.swarmCount ?? 0) + 1)}`, victim: v.id, pos: monster.pos,
    dmg: fourPlayers(state, card).swarmDice && o.dmg?.dice ? { ...o.dmg, dice: o.dmg.dice + fourPlayers(state, card).swarmDice } : o.dmg,
    type: KIND_TO_TYPE[intent.kind] ?? card.evidence.attack, exhaust: intent.ops.some((x) => x.op === 'exhaust'), name: intent.name,
    hp: solo ? SWARM_HP_SOLO : SWARM_HP, maxHp: solo ? SWARM_HP_SOLO : SWARM_HP,
  };
  (state.swarms ??= []).push(sw);
  ctx.log(state, `The ${card.name} sends a swarm after the ${v.name}.`);
  flySwarm(state, board, monster, card, sw, ctx, events);
}
// Move one swarm on (or, beside its victim since last turn, strike).
function flySwarm(state, board, monster, card, sw, ctx, events) {
  const drop = () => { state.swarms = state.swarms.filter((x) => x !== sw); events.push({ type: 'swarms' }); };
  if (sw.burning) {
    // Back to the hive, alight; there it burns the Nest.
    const route = swarmRouteTo(board, sw.pos, new Set([monster.pos])) ?? [sw.pos, monster.pos];
    const leg = route.slice(0, SWARM_SPEED + 1);
    sw.pos = leg[leg.length - 1];
    if (sw.pos !== monster.pos) { events.push({ type: 'swarms' }); return; }
    drop();
    ctx.log(state, `A burning swarm flies back into the hive.`);
    strikeMonster(state, board, monster, SWARM_BURN, null, ctx, events);
    return;
  }
  let v = (state.npcs ?? []).find((x) => x.id === sw.victim && x.alive);
  if (!v) {
    // Its victim is gone: the nearest living one no other swarm is after.
    const hunted = new Set(state.swarms.filter((x) => x !== sw && !x.burning).map((x) => x.victim));
    const open = livingVictims(state).filter((x) => !hunted.has(x.id));
    const route = swarmRouteTo(board, sw.pos, new Set(open.map((x) => x.cell)));
    v = route && open.find((x) => x.cell === route[route.length - 1]);
    if (!v) { drop(); ctx.log(state, `A swarm of the ${card.name}'s finds no one left to prey on and scatters.`); return; }
    sw.victim = v.id; sw.ready = false;
  }
  if (sw.ready && cellRange(board.grid, sw.pos, v.cell) <= 1) {
    // Settled beside its victim last turn: it strikes now. Playing solo, one
    // swarm strikes per Adze turn (the first to settle); the rest hold back.
    const solo = (state.config?.players ?? state.players.length) === 1;   // playing solo (as the game was set up)
    if (solo && monster.swarmStruck) {
      ctx.log(state, `A swarm hovers beside the ${v.name}, waiting its turn to strike.`);
      return;
    }
    if (solo) monster.swarmStruck = true;
    state.swarms = state.swarms.filter((x) => x !== sw);
    events.push({ type: 'monsterSwarm', id: monster.id, path: [sw.pos, v.cell], npc: v.id, attack: sw.type });
    const was = { alive: v.alive, wounded: !!v.wounded };
    const defender = attackVictim(state, board, monster, card, { kind: Object.keys(KIND_TO_TYPE).find((k) => KIND_TO_TYPE[k] === sw.type) }, { dmg: sw.dmg, victim: v }, ctx, events);
    const through = (was.alive && !v.alive) || (!was.wounded && v.wounded);
    // Playing solo, a failed block exhausts nothing.
    if (defender && sw.exhaust && through && !solo) exhaust(state, defender, 'defense', ctx, events);
    return;
  }
  // Fly on, stopping right beside the victim. Walled in all round: it can't reach them.
  const route = swarmRouteTo(board, sw.pos, new Set([v.cell]));
  if (!route) { drop(); ctx.log(state, `A swarm can't find a way to the ${v.name} and scatters.`); return; }
  const leg = route.slice(0, Math.min(SWARM_SPEED, route.length - 2) + 1);
  sw.pos = leg[leg.length - 1];
  if (cellRange(board.grid, sw.pos, v.cell) <= 1) {
    sw.ready = true;
    ctx.log(state, `A swarm settles beside the ${v.name}: it strikes on the ${card.name}'s next turn.`);
  }
  events.push({ type: 'swarms' });
}
// The Adze's turn begins: swarms already out fly on, or strike.
function flyOn(state, board, monster, card, ctx, events) {
  monster.swarmStruck = false;
  for (const sw of [...(state.swarms ?? [])]) flySwarm(state, board, monster, card, sw, ctx, events);
}

function attackVictim(state, board, monster, card, intent, o, ctx, events) {
  const victims = livingVictims(state);
  let v = o.victim ?? victims.find((x) => x.target === o.target) ?? victims[0];
  const type = KIND_TO_TYPE[intent.kind] ?? card.evidence.attack;
  const dmg = rollDamage(ctx, o.dmg);
  const guards = alive(state).filter((pl) => !pl.hiding && cellRange(board.grid, pl.pos, v.cell) <= RANGE.close);   // a hidden player can't assist
  const left = (pl) => Math.max(0, defenseValue(pl, type, { state, board }) - (pl.defenseUsed ?? 0));
  const best = guards.reduce((a, pl) => (!a || left(pl) > left(a) ? pl : a), null);
  const block = best ? left(best) : 0;
  if (best) best.defenseUsed = (best.defenseUsed ?? 0) + Math.min(block, dmg);
  if (best && block >= dmg) {
    ctx.log(state, `The ${card.name}'s swarm falls on the ${v.name} for ${dmg}: ${best.name} shields them (defense ${block}).`);
    events.push({ type: 'npcAttacked', npc: v.id, cell: v.cell, amount: dmg, defense: block, defender: best.seat, outcome: 'saved' });
    // A swarm beaten off is lost to the hive: the Nest takes SWARM_BLOCKED, through its toughness.
    if (card.actsBy === 'swarm' && state.monsters.includes(monster)) strikeMonster(state, board, monster, SWARM_BLOCKED, null, ctx, events);
    return best;
  }
  // Victims are hardy: the first hit that gets through wounds them; the second kills.
  if (!v.wounded) {
    v.wounded = true;
    ctx.log(state, `The ${card.name}'s swarm falls on the ${v.name} for ${dmg}${best ? ` (defense ${block} wasn't enough)` : ' and no one defends them'}. They're wounded: one more hit will kill them.`);
    events.push({ type: 'npcAttacked', npc: v.id, cell: v.cell, amount: dmg, defense: block, defender: best?.seat ?? null, outcome: 'wounded' });
    return best;
  }
  v.alive = false;
  const dead = (state.npcs ?? []).filter((x) => !x.alive).length;
  ctx.log(state, `The ${card.name}'s swarm falls on the wounded ${v.name} for ${dmg}${best ? ` (defense ${block} wasn't enough)` : ' and no one defends them'}. They die.`);
  events.push({ type: 'npcAttacked', npc: v.id, cell: v.cell, amount: dmg, defense: block, defender: best?.seat ?? null, outcome: 'killed' });
  // On a victim's death: a Global Attack of one die multiplied by the victims
  // dead so far (die × ☠), the same roll for everyone.
  const source = `The ${card.name} (a victim dies)`;
  const die = rollDie(ctx);
  ctx.log(state, `${source}: ${die} × ${dead} dead = ${die * dead} to everyone.`);
  for (const pl of alive(state)) applyDamage(state, board, pl, type, die * dead, { log: ctx.log, source }, events);
  return best;
}

// End of the round: carry out each declared action in order.
export function executeIntent(state, board, monster, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  if (!card || !monster.intents) return;
  // The Red Monarch's court, running for the edge once it has fallen (redMonarch.js).
  if (monster.fleeing) {
    if (fleeTurn(state, board, monster, card, ctx, events, (a, b) => canWalk(board, monster, a, b, state)) && !state.monsters.some((m) => !m.minion)) winNight(state, ctx, events);
    endMonsterTurn(monster);
    return;
  }
  crownMark(state, monster);   // the Red Monarch's crown: did this turn draw blood?
  const mods = (monster.mods ??= {});
  // Equipment effects on the monster this turn (equipmentPlay.js).
  const illusion = isIllusion(state, monster);
  const roll = (dmg) => {
    if (illusion) return 0;                        // a Lesser Rakshasa's clone: its blows are nothing
    let total = 0;
    // Jolt (Jumper Cables): its next attack rolls a die fewer.
    const fewer = dmg?.dice && mods.diceDown ? Math.min(dmg.dice, mods.diceDown) : 0;
    if (fewer) { mods.diceDown = 0; ctx.log(state, `The ${card.name} is still twitching from the Jolt: its attack rolls ${fewer} die fewer.`); }
    for (let k = 0; k < (dmg?.dice ?? 0) - fewer; k++) {
      let v = rollDie(ctx);
      if (mods.blind) v = 1;                       // Blind: its next attack rolls 1
      if (mods.capDie) v = Math.min(v, mods.capDie); // Powerful Flashlight
      total += v;
    }
    if (dmg?.dice && mods.blind) { mods.blind = false; ctx.log(state, `The ${card.name} is blinded: its attack rolls 1.`); }
    total += dmg?.fixed ?? 0;
    const pack = packBonus(state, board, monster);   // the Prime Werewolf's Pack (primeWerewolf.js)
    if (pack && (dmg?.dice || dmg?.fixed)) total += pack;
    if (monster.pinch && dmg?.fixed) total += monster.pinch;   // the Snuffer, with a light just put out (snuffer.js)
    const hunger = hungerOf(monster);                // the Preta's Hunger (preta.js)
    if (hunger && (dmg?.dice || dmg?.fixed)) total += hunger;
    return mods.halve || spilled(monster) ? Math.floor(total / 2) : total;   // (spilled: the Kappa, kappa.js)
  };
  // Stigmata (the Ninth Nail): it bleeds at the start of its turn.
  if (monster.bleed?.n > 0 && !illusion) {
    const b = monster.bleed;
    b.n--;
    ctx.log(state, `The ${card.name}'s ${b.name ?? 'Stigmata'} ${b.kind === 'fire' ? 'burns' : 'bleed'} (${b.n} more turn${b.n === 1 ? '' : 's'}).`);
    strikeMonster(state, board, monster, b.dmg, null, ctx, events);
    if (!b.n) delete monster.bleed;
    if (!state.monsters.includes(monster) || !monster.intents) { delete monster.bleed; return; }
  }
  // The Night Hag (hag.js): the Smothered can't breathe, at the start of her turn.
  if (isHag(monster) && !illusion) { smother(state, board, monster, ctx, events, () => rollDie(ctx)); if (!alive(state).length) { monster.intents = null; endMonsterTurn(monster); return; } }
  // The Erlking (erlking.js): a Lured Child walks to him (and may be Taken); a Child alone beside him hears him.
  if (isErlking(monster) && !illusion) { childTurn(state, board, monster, ctx, events); if (state.phase === 'over') { monster.intents = null; endMonsterTurn(monster); return; } }
  // The Adze's first turn after it rises: its swarms gather; none set off yet.
  if (card.actsBy === 'swarm' && monster.gathering) {
    delete monster.gathering;
    ctx.log(state, `The ${card.name}'s swarms gather in the Lair. Next turn they set out for their victims.`);
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  if (card.actsBy === 'swarm') flyOn(state, board, monster, card, ctx, events);
  if (monster.stunned) {
    // Skinwalker, stunned at its Lair: it skips this turn (toughness 0 until it's over).
    delete monster.stunned;
    ctx.log(state, `The ${card.name} is stunned and does nothing this turn.`);
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  if (monster.hoisted) {
    // The Spring Snare: it hangs there through this turn, then drops free.
    delete monster.hoisted;
    ctx.log(state, `The ${card.name} hangs in the snare and does nothing this turn, then tears free.`);
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  if (mods.interrupted) {
    ctx.log(state, `The ${card.name} is interrupted and does nothing this turn.`);
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  // The Snuffer (snuffer.js): one light out, before anything else (a trap doesn't stop its fingers).
  delete monster.snuffedNow;
  if (isSnuffer(monster) && !illusion) { snuffOne(state, board, monster, ctx, events); shadeLight(state, board, monster); }
  // Traps (Rusty Bear Trap, Summoning Circle...): immobilized for whole turns.
  mods.choked = !!mods.immobile;   // Choke: held this turn, teleports too
  if ((monster.immobileRounds ?? 0) > 0) { mods.immobile = true; mods.trapHeld = !!monster.trap; monster.immobileRounds--; }
  else delete monster.trap;        // (a trap it has already shaken off)
  if (mods.immobile) ctx.log(state, `The ${card.name} is held in place this turn.`);
  if (!illusion) backToWall(state, board, monster, ctx, events);   // Kage-onna: back into the wall, if nothing holds her (kage.js)
  // The Ankou: horses that shied, or a wheel off, hold the cart where it is (ankou.js).
  if (cartStuck(monster) && !mods.immobile) {
    mods.immobile = true;
    ctx.log(state, monster.wheelOff ? `The ${card.name}'s cart sits on its broken axle.` : `The ${card.name}'s horses are still shying: the cart stays where it is.`);
  }
  if (monster.shy) monster.steady = true; else delete monster.steady;   // the Ankou: no shying two turns running
  delete monster.shy;
  if (marks(monster.kind)) ensureMark(state, board, monster, ctx, events);
  // The Mare, riding: Ridden Hard, then the Nightmare (mare.js). A trap or Choke holding it holds the ride still.
  syncRides(state);
  if (riding(monster)) {
    const salted = saltedCells(state);
    rideTurn(state, board, monster, ctx, events, {
      field: mods.immobile ? () => ({ dist: [], path: (c) => [c] }) : riderField(board),
      salted,
    });
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  // The Kelpie, holding someone: To the Water, or Held Under (kelpie.js). Let go meanwhile: it rolled for nothing.
  syncKelpie(state, board);
  if (monster.intents?.[0]?.kelpie) {
    if (stuckTo(state, monster)) kelpieTurn(state, board, monster, ctx, events, { mods, salted: saltedCells(state) });
    else ctx.log(state, `The ${card.name} tosses its wet mane: the one it held is gone.`);
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  // The Ahool: circling, diving, carrying off (ahool.js).
  if (isAhool(monster)) {
    ahoolTurn(state, board, monster, ctx, events, { mods, rollDie: () => rollDie(ctx) });
    monster.intents = null; monster.danger = []; endMonsterTurn(monster);
    return;
  }
  // The Shambler takes no actions: it chases (shambler.js).
  if (card.actsBy === 'chase') {
    chaseTurn(state, board, monster, card, mods, ctx, events);
    monster.intents = []; endMonsterTurn(monster);
    return;
  }
  // Hellhounds' Demonic Fire: their attacks ignore the lowest defense die.
  const demonic = card.abilities.some((a) => a.name === 'Demonic Fire');
  const disrupt = (state0) => { if (hitGroup?.length) offerGroup(state0, monster, hitGroup, ctx); hitGroup = []; };
  hitGroup = [];
  try {
    for (const [at, declared] of monster.intents.entries()) {
      disrupt(state);   // (the action before this one)
      if (!alive(state).length) break;
      if (riding(monster)) break;   // the Mare has climbed on: the rest of its roll is spent on the ride
      if (stuckTo(state, monster)) break;   // the Kelpie has someone stuck fast: the rest of its roll is spent on the drag
    // White Lady: with no one inside her building, Wrath and Regret become Infatuation.
    const intent = fallbackIntent(state, board, monster, card, declared, ctx);
    // The Duppy (duppy.js): a handful scattered on or beside it: it stops to count, and its turn is over.
    if (countHere(state, board, monster, monster.pos, ctx, events)) break;
    // The Nachzehrer (nachzehrer.js): Chew the Shroud: it sees its Kin: it stays and chews, and that is the action.
    if (intent.ops[0]?.op === 'chew' && isNach(monster) && !illusion) {
      kinOf(state, (n) => ctx.randInt(state, n), ctx.log);
      const check = chewCheck(state, board, monster.pos);
      if (check.ok) {
        events.push({ type: 'monsterAct', id: monster.id, ability: intent.name, attacks: false });
        ctx.log(state, chew(state, monster, check.kin));
        continue;
      }
      const line = noChewLine(state, monster, check);
      if (line) ctx.log(state, line);
    }
    if (monster.baffledRound === state.round) break;   // Kuchisake-onna, baffled (kuchisake.js): the rest of her turn is lost
    // Lesser Rakshasa: Illusory Allies (rakshasa.js). Its clones copy the roll but summon nothing.
    if (card.abilities[intent.ability]?.illusions) {
      if (!illusion) {
        events.push({ type: 'monsterAct', id: monster.id, ability: intent.name, attacks: false });
        // Its swap with a clone is a teleport: a trap of its weakness keeps it where it is (traps and teleports).
        const stay = anchored(state, board, monster.pos) || (blinkChecked(monster) && teleportHeld(state, monster, card, ctx));
        summonIllusions(state, board, monster, ctx, events, { swap: !stay });
      }
      continue;
    }
    // Which ability acts (the board plays its clip on an animated model).
    events.push({ type: 'monsterAct', id: monster.id, ability: intent.name, attacks: intent.ops.some((o) => /^(attack|area|global|los|pin|seize|drag|consume|trample|exhaust|arms|engulf|trade|soot|swallow|noStars|screen|wall|hand)$/.test(o.op)) });
    const type = KIND_TO_TYPE[intent.kind] ?? card.evidence.attack;
    const source = `The ${card.name}'s ${intent.name}`;
    const opts = { log: ctx.log, source, ignoreLowest: demonic, monster: true, attacker: monster };   // (attacker: the Pillar of Light)
    // Draw the Dark (snuffer.js): another light out, then it moves.
    if (intent.ops.some((o) => o.op === 'douse') && !illusion && !snuffOne(state, board, monster, ctx, events)) ctx.log(state, `${source}: no other light within its reach.`);
    // Pinch Out: harder for the light it has just put out.
    // (Nightfall, longDark.js: harder for each quarter gone dark.)
    monster.pinch = !intent.ops.some((o) => o.op === 'attack') ? 0 : monster.snuffedNow ? snufferOf(monster.kind).bonus : isLongDark(monster) ? monster.night?.dark.length ?? 0 : 0;
    if (!monster.pinch) delete monster.pinch;
    // Move first (less if Bound, not at all if immobilized).
    const startPos = monster.pos;
    const move = planMovement(state, board, monster, intent.ops, ctx);
    if (mods.moveDown) {
      // Bind / Gaffe: this turn's movement is reduced by the total.
      const walk = move.steps.filter((st) => typeof st !== 'object').length;
      const allowed = Math.max(0, walk - (mods.moveDownLeft ?? mods.moveDown));
      mods.moveDownLeft = Math.max(0, (mods.moveDownLeft ?? mods.moveDown) - walk);
      let w = 0;
      move.steps = move.steps.filter((st) => (typeof st === 'object' ? true : ++w <= allowed));
    }
    if (mods.immobile) {
      // A teleporting skill takes it out of a trap (unless the trap is of its weakness): from the teleport on.
      const at = move.steps.findIndex((st) => typeof st === 'object');
      move.steps = at >= 0 && !teleportHeld(state, monster, card, ctx) ? move.steps.slice(at) : [];
    } else if (mods.sealed) {
      // Sealed (a Demon): it walks, but its teleport goes nowhere; the steps stop there.
      const at = move.steps.findIndex((st) => typeof st === 'object');
      if (at >= 0) { teleportHeld(state, monster, card, ctx); move.steps = move.steps.slice(0, at); }
    }
    // Steps lost to traps and hazards (Razor Wire, Sinkhole, Flooded Out) come off the end of the walk: the
    // monster stops short. (Until 2026-12-04 the lost steps were skipped mid-path, so it hopped over spaces and
    // still arrived where it was going.)
    let cut = monster.owCut ?? 0;   // (an Overwatch leg shot as its turn began: synergies.js)
    monster.owCut = 0;
    let walkLeft = move.steps.filter((st) => typeof st !== 'object').length;
    for (const st of move.steps) {
      monster.perched = false;               // any move brings her down off the roof
      if (typeof st === 'object') {
        events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to: st.teleport });
        monster.pos = st.teleport;
        continue;
      }
      if (walkLeft-- <= cut) continue;
      if (bodyOf(monster.kind) !== 'incorporeal' && monsterDoorBanned(state, board, monster.pos, st)) { ctx.log(state, `The ${card.name} finds the door boarded up.`); break; }
      flingGate(state, board, monster, monster.pos, st, ctx, events);   // the Dullahan: gates fly open (dullahan.js)
      events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: st });
      monster.prev = monster.pos;
      monster.pos = st;
      // Traps and Hazards on the way.
      const trap = monsterEnters(state, board, monster, st, ctx, events,
        (dice, kind) => hurtMonster(state, board, monster, dice, kind, () => rollDie(ctx), ctx, events));
      if (!state.monsters.includes(monster)) return; // destroyed (or the night is won)
      if (!monster.intents) return;                  // fell to a trap and rose again at its Lair: its turn is over
      if (trap.stop) break;
      cut += trap.cut;
      if (countHere(state, board, monster, st, ctx, events)) break;   // the Duppy steps up to a scattered handful
    }
    if (move.steps.length) ctx.log(state, `The ${card.name} moves to ${label(board, monster.pos)}.`);
    if (move.steps.length) jumpAway(state, board, monster, ctx, events);   // Jumpy (quirk)
    // A survivor left to die within reach: it kills them (rescue.js).
    monsterFeeds(state, board, monster, card.name, ctx, events, cellRange);
    // Lesser Rakshasa: its disguise falls away once it has moved.
    if (move.steps.length && monster.disguise !== null && monster.disguise !== undefined) dropDisguise(state, monster, ctx, illusion ? null : 'it has moved');
    // Police Patrol's sirens pull one move; Distract holds for the whole turn.
    if (monster.lure && monster.lure.round === undefined && move.steps.length) { delete monster.lure; }
    if (monster.mods?.interrupted) { ctx.log(state, `The ${card.name} is interrupted.`); break; }
    if (monster.counting) break;   // the Duppy, counting (duppy.js): the rest of its turn is lost
    // Then the rest in card order; `hit` = who the action is aimed at (for
    // Exhaust); `aim` = the player a Target picked (attacks go to them).
    let hit = [];
    let aim = null;
    let summoned = false;
    let rodeNow = false;    // the Mare climbed on this action: no fallback Attack
    let attacked = false;   // after an attack, Exhaust / Pull fall on `hit` alone (even no one)
    let bashed = false;
    for (const o of intent.ops) {
      if (o.op === 'attack' && o.target !== undefined && card.actsBy === 'swarm' && livingVictims(state).length) {
        // A swarm sets off; its Exhaust lands with it, on whoever defends.
        launchSwarm(state, board, monster, card, intent, o, ctx, events);
        hit = []; attacked = true;
        continue;
      }
      if (o.op === 'attack' && o.target !== undefined && card.actsBy === 'swarm') {
        // No victims left: its attacks are Global.
        ctx.log(state, `${source}: with no victims left, the swarms fall on everyone.`);
        events.push({ type: 'monsterAttack', id: monster.id, seat: alive(state)[0].seat, cell: monster.pos, area: true, attack: type });
        hit = alive(state);
        for (const pl of hit) applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events);
        continue;
      }
      if (o.op === 'attack' && card.actsBy === 'swarm') {
        const path = swarmRoute(state, board, monster.pos);
        const v = swarmVictim(state, path);
        if (!v) { ctx.log(state, `${source}: the swarm finds no one.`); continue; }
        events.push({ type: 'monsterSwarm', id: monster.id, seat: v.seat, path, attack: type });
        hit = [v];
        applyDamage(state, board, v, type, roll(o.dmg), { log: ctx.log, source: `${source} (fly swarm)` }, events);
        continue;
      }
      if (o.op === 'exhaust') {
        const targets = hit.length || attacked ? hit : [closeTarget(state, board, monster.pos, monster)].filter(Boolean);
        for (const pl of targets) struck(state, monster, 'exhaust', pl, ctx, () => exhaust(state, pl, o.what, ctx, events));
        hit = targets;
        continue;
      }
      if (o.op === 'hagride') {
        // Ride the Sleeper (hag.js): she has landed beside the sleeper; the blow falls on them.
        aim = illusion ? null : sleeperOf(state, board, monster.pos, 1);
        if (aim) ctx.log(state, `${source}: she drops out of the dark onto ${aim.name}.`);
        continue;
      }
      if (o.op === 'snuff') { if (!illusion) snuff(state, board, monster, ctx); continue; }   // Snuff the Lights (hag.js)
      if (o.op === 'daughters') { if (!illusion) placeDaughters(state, board, monster, o.n, ctx, events); continue; }   // His Daughters (erlking.js)
      if (o.op === 'target') {
        // Target: who the rest of the action is aimed at, wherever they are.
        aim = pickTarget(state, board, monster, o.who);
        if (aim) { hit = [aim]; ctx.log(state, `${source} singles out ${aim.name}${o.who === 'cosor' ? ', who holds the Cosor' : ''}.`); }
        else if (o.who !== 'cosor') ctx.log(state, `${source} finds no one to single out.`);   // no Cosor holder: it strikes up close
        continue;
      }
      if (o.op === 'trap') {
        // Shadow Trap: sprung at once where it lands, on everyone in Close range;
        // gone before the players act again.
        const caught = inClose(state, board, monster.pos).filter((pl) => targetable(state).includes(pl));
        if (!caught.length) { ctx.log(state, `${source}: the trap closes on no one.`); continue; }
        attacked = true;
        hit = caught;
        events.push({ type: 'monsterAttack', id: monster.id, seat: caught[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of caught) struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), opts, events));
        continue;
      }
      if (o.op === 'drag' || o.op === 'seize') {
        // Bear Maul / Abduct: an attack; if it lands, they're dragged into the
        // nearest building, or Seized.
        const t = aim ?? closeTarget(state, board, monster.pos, monster);
        if (!t) continue;                       // no one in reach (a door in the way: it bashes, below)
        attacked = true;
        hit = [t];
        events.push({ type: 'monsterAttack', id: monster.id, seat: t.seat, cell: t.pos, attack: type });
        let out = null;
        struck(state, monster, intent.name, t, ctx, () => { out = applyDamage(state, board, t, type, roll(o.dmg), opts, events); });
        if (out !== 'injured' || t.dead || t.dying) continue;
        if (o.op === 'drag') drag(state, board, t, o.n, ctx, events);
        // ... and gallops for the water with them at once (kelpie.js; the rest of its roll is spent on the drag).
        else if (o.stick) { if (stickFast(state, board, monster, t, ctx, events) && KELPIE_RUSH) kelpieTurn(state, board, monster, ctx, events, { mods, salted: saltedCells(state) }); }
        else if (monster.carrying === null || monster.carrying === undefined) {
          monster.carrying = t.seat;
          t.seized = monster.id;
          ctx.log(state, `${source}: ${t.name} is Seized, at Death's Door while it holds them. Damage through its defense breaks them free.`);
          events.push({ type: 'seized', seat: t.seat, id: monster.id });
        }
        continue;
      }
      if (o.op === 'ride') {
        // Ride (the Mare): onto a lone investigator beside it; else the Attack that follows (mare.js).
        // (Beside it, whoever it can ride first: the straggler it came for, 2026-12-17.)
        const t = aim ?? inClose(state, board, monster.pos).find((pl) => isLoneFor(state, board, monster, pl)) ?? closeTarget(state, board, monster.pos, monster);
        if (t && mount(state, board, monster, t, ctx, events)) {
          hit = [t]; attacked = true; rodeNow = true;
          // ... and rides them hard at once, away from the team.
          if (!mods.immobile) ridHard(state, board, monster, t, ctx, events, { field: riderField(board), salted: saltedCells(state) });
        }
        continue;
      }
      if (o.op === 'attack' && o.ifNoRide && rodeNow) continue;
      if (o.op === 'thatch') {
        // Through the Thatch (the Manananggal: manananggal.js): the one alone indoors she flew to; the Attack is theirs.
        const lone = thatchNear(state, board, monster, monster.pos);
        if (lone) { aim = lone; ctx.log(state, `${source}: she drops through the roof onto ${lone.name}, alone indoors.`); }
        continue;
      }
      if (o.op === 'lure') {
        // Feed: everyone within the radius is pulled the same die of spaces toward it.
        // (The Lantern Man's Lead Astray: those in light, if any stand within it: lanternMan.js.)
        const near = targetable(state).filter((pl) => gridDist(board, monster.pos, pl.pos) <= o.radius);
        const caught = drawnToLight(monster) ? lightPrey(state, board, monster, near) : near;
        if (!caught.length) continue;
        const n = roll(o.dmg);
        ctx.log(state, `${source}: a lure of ${n}.`);
        for (const pl of caught) pull(state, board, pl, monster, n, ctx, events);
        continue;
      }
      if (o.op === 'summon') {
        if (summonWolf(state, board, monster, card, o, ctx, events, declareIntent)) summoned = true;
        continue;
      }
      if (o.orElse && summoned) continue;   // Rallying Call answered: no howl
      if (o.op === 'consume') {
        // Feed: everyone now in Close range; it heals all the damage that got through.
        const caught = inClose(state, board, monster.pos).filter((pl) => targetable(state).includes(pl));
        if (!caught.length) { ctx.log(state, `${source}: no one close enough to consume.`); continue; }
        attacked = true;
        hit = caught;
        let fed = 0;
        events.push({ type: 'monsterAttack', id: monster.id, seat: caught[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of caught) {
          const amount = roll(o.dmg);
          let out = null;
          struck(state, monster, intent.name, pl, ctx, () => { out = applyDamage(state, board, pl, type, amount, opts, events); });
          if (out && out !== 'blocked' && out !== 'dead') fed += amount;
        }
        if (fed) {
          healMonster(state, monster, card, fed, ctx, events);
          if (monster.disabled?.Regeneration === true) { delete monster.disabled.Regeneration; ctx.log(state, `The ${card.name} has fed: its Regeneration returns.`); }
        }
        continue;
      }
      if (o.op === 'fetch') {
        // The Ankou's companion: from the cart, through any door, to the one he has come for (ankou.js).
        attacked = true;   // (no door to bash: the cart keeps to the streets)
        const t = markedOf(state, monster);
        if (!t || !canFetch(board, monster, monster.pos, t, saltedCells(state))) { ctx.log(state, `${source}: his companion can't reach ${t ? t.name : 'anyone'} from the cart.`); continue; }
        hit = [t];
        events.push({ type: 'monsterAttack', id: monster.id, seat: t.seat, cell: t.pos, attack: type });
        ctx.log(state, `${source}: a companion steps down from the cart and walks to ${t.name}.`);
        struck(state, monster, intent.name, t, ctx, () => applyDamage(state, board, t, type, roll(o.dmg), opts, events));
        continue;
      }
      if (o.op === 'los') {
        const seen = losTargets(state, board, monster.pos, o);
        if (!seen.length) continue;
        attacked = true;
        hit = seen;
        events.push({ type: 'monsterAttack', id: monster.id, seat: seen[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of seen) struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), opts, events));
        continue;
      }
      if (o.op === 'trample') {
        // Run Down: everyone it charged through, and the one it charged at.
        let victims = trampled(state, board, monster, startPos, move.steps);
        if (!victims.length) continue;        // no one: stuck at a door, it bashes (below)
        // The Death Coach (deathCoach.js): its 6th silver hit stops the charge at the first it runs down.
        if (monster.trampleShort) { const order = [startPos, ...move.steps.filter((c) => typeof c !== 'object')]; victims = [...victims].sort((a, b) => order.indexOf(a.pos) - order.indexOf(b.pos)).slice(0, 1); }
        const tdmg = monster.drivenNow ? coachOf(monster.kind).drivenDmg : o.dmg;   // Driven: 2 dice
        attacked = true;
        hit = victims;
        for (const pl of victims) {
          events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell: pl.pos, attack: type });
          struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(tdmg), opts, events));
        }
        ctx.log(state, `${source}${monster.drivenNow ? ', Driven,' : ''} tramples ${victims.map((p) => p.name).join(', ')}.`);
        continue;
      }
      if (o.op === 'arms') {
        // Long Arms (gloam.js): whoever is in its reach and sight, someone without a light in hand if it can choose;
        // through Defense, dragged towards it (a light they hold comes with them).
        const t = illusion ? null : inArms(state, board, monster, monster.pos, chaseable(state), drawnTo(state, board, monster))[0];
        if (!t) {
          if (bash(state, board, monster, card, monster.intents.slice(at + 1), roll, ctx, events)) bashed = true;
          else ctx.log(state, `${source} finds no one in reach.`);
          if (!illusion) ctx.log(state, hungrier(monster));
          continue;
        }
        attacked = true;
        hit = [t];
        events.push({ type: 'monsterAttack', id: monster.id, seat: t.seat, cell: t.pos, attack: type, ranged: cellRange(board.grid, monster.pos, t.pos) > RANGE.close });
        let landed = null;
        struck(state, monster, intent.name, t, ctx, () => { landed = applyDamage(state, board, t, type, roll(o.dmg), opts, events); });
        fed(monster);
        if (landed && landed !== 'blocked' && landed !== 'dead' && !t.dead && !t.dying) pull(state, board, t, monster, gloamOf(monster.kind).drag, ctx, events);
        continue;
      }
      if (o.op === 'douse') continue;   // (done before it moved)
      if (o.op === 'part') { if (!illusion) partOther(state, board, monster, o.n, ctx, events); continue; }
      if (o.ifFree && ownerOf(state, monster)) continue;   // the Borrowed Shadow, holding one (borrowed.js)
      if (o.op === 'screen' || o.op === 'wall') {
        // Paper Screen (kage.js): everyone in her building or beside it. Through the Wall: one person in the new one.
        if (o.op === 'wall' && move.steps.length && monster.pos !== startPos) arrive(board, monster);
        const caught = illusion ? [] : o.op === 'screen' ? atScreen(board, monster, targetable(state)) : [atWall(board, monster.wall ? monster.house : -1, monster.pos, targetable(state))].filter(Boolean);
        attacked = true;
        if (!caught.length) { ctx.log(state, `${source}: ${o.op === 'screen' ? 'no one is in her building, or beside it' : 'no one is inside'}.`); continue; }
        hit = caught;
        events.push({ type: 'monsterAttack', id: monster.id, seat: caught[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of caught) struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events));
        continue;
      }
      if (o.op === 'beckon') {
        // Beckon (kage.js): the nearest investigator walks toward her building.
        const t = illusion ? null : nearestTarget(state, board, monster.pos)?.pl;
        if (!t) { ctx.log(state, `${source}: no one can come to her.`); continue; }
        ctx.log(state, `${source}: her hand moves on the wall, and ${t.name} goes to it.`);
        pull(state, board, t, monster, o.n, ctx, events);
        continue;
      }
      if (o.op === 'hand') {
        // Your Own Hand (borrowed.js): the owner's best attack, on their nearest teammate.
        const h = illusion ? null : ownHand(state, board, monster, targetable(state));
        if (!h) continue;                       // no shadow: it comes itself (the rest of the ability)
        attacked = true;
        if (!h.mate) { ctx.log(state, `${source}: ${h.owner.name}’s shadow raises its arm, but no teammate is in reach of anything ${h.owner.name} carries.`); continue; }
        hit = [h.mate];
        ctx.log(state, `${source}: ${h.owner.name}’s shadow turns ${h.name} (${h.card}) on ${h.mate.name}.`);
        events.push({ type: 'monsterAttack', id: monster.id, seat: h.mate.seat, cell: h.mate.pos, attack: type, ranged: true });
        struck(state, monster, intent.name, h.mate, ctx, () => applyDamage(state, board, h.mate, type, Math.max(0, Math.min(o.cap, roll(h.dmg))), opts, events));
        continue;
      }
      if (o.op === 'switch') {
        // Trade Places (borrowed.js): it stands where the shadow's owner stood, and they where it did.
        const pl = illusion ? null : ownerOf(state, monster);
        if (!pl || pl.pos === monster.pos) continue;
        if (saltHeld(state, board, monster, monster.pos, pl.pos, ctx) || ((blinkChecked(monster) || monster.mods?.choked) && teleportHeld(state, monster, card, ctx))) continue;
        const [a, b] = [monster.pos, pl.pos];
        monster.pos = b; pl.pos = a;
        events.push({ type: 'monsterTeleport', id: monster.id, from: a, to: b }, { type: 'step', seat: pl.seat, from: b, to: a, pulled: true });
        shadeLight(state, board, monster);
        ctx.log(state, `${source}: ${pl.name} is standing at ${label(board, a)}, and it stands at ${label(board, b)}, where they were.`);
        continue;
      }
      if (o.op === 'callHome') {
        // Call Them Home (longDark.js): every one of its family comes up to n spaces toward the team.
        const kin = familyOf(state, monster);
        ctx.log(state, kin.length ? `${source}: what it raised comes to its call.` : `${source}: nothing it raised is left to answer.`);
        for (const m of kin) if (state.monsters.includes(m)) comeHome(state, board, m, o.n, ctx, events);
        continue;
      }
      if (o.op === 'swallow' || o.op === 'noStars') {
        // Swallow the Light (umbra.js): worse for a light it knows. No Stars (longDark.js): the whole dark at once.
        const caught = illusion ? [] : caughtBy(state, board, o, monster.pos, targetable(state));
        if (!caught.length) { ctx.log(state, `${source}: ${o.op === 'swallow' ? 'no one is close enough' : 'no one is in the dark'}.`); continue; }
        attacked = true;
        hit = caught;
        events.push({ type: 'monsterAttack', id: monster.id, seat: caught[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of caught) {
          const more = o.op === 'swallow' ? swallowMore(state, monster, pl) : 0;
          if (more) ctx.log(state, `It knows the light ${pl.name} is holding: +${more}.`);
          struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll({ ...o.dmg, fixed: (o.dmg.fixed ?? 0) + more }), { ...opts, area: true }, events));
        }
        continue;
      }
      if (o.op === 'soot') {
        // Breath of Soot (snuffer.js): everyone it can see on a dark space within reach.
        const caught = illusion ? [] : inSoot(state, board, monster.pos, o.n, targetable(state));
        if (!caught.length) { ctx.log(state, `${source}: it finds no one in the dark.`); continue; }
        attacked = true;
        hit = caught;
        events.push({ type: 'monsterAttack', id: monster.id, seat: caught[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of caught) struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events));
        continue;
      }
      if (o.op === 'trade') {
        // Trade Places (twinShades.js): the twins swap spaces (salt light and traps hold them), then each strikes
        // everyone beside it.
        const other = otherTwin(state, monster);
        if (other && !anchored(state, board, monster.pos) && !anchored(state, board, other.pos)) {
          const held = [monster, other].some((m) => (blinkChecked(m) || m.mods?.choked) && teleportHeld(state, m, card, ctx));
          if (!held) {
            const [a, b] = [monster.pos, other.pos];
            monster.pos = b; other.pos = a;
            events.push({ type: 'monsterTeleport', id: monster.id, from: a, to: b }, { type: 'monsterTeleport', id: other.id, from: b, to: a });
            shadeLight(state, board, monster); shadeLight(state, board, other);
            ctx.log(state, `The twins trade places: ${label(board, a)} and ${label(board, b)}.`);
          }
        } else if (other) ctx.log(state, 'The twins reach for each other, but the salt light holds them where they are.');
        hit = [];
        attacked = true;
        for (const m of [monster, other].filter(Boolean)) {
          const caught = inClose(state, board, m.pos).filter((pl) => targetable(state).includes(pl));
          if (!caught.length) continue;
          events.push({ type: 'monsterAttack', id: m.id, seat: caught[0].seat, cell: m.pos, area: true, attack: type });
          for (const pl of caught) if (!pl.dead) struck(state, m, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, attacker: m, area: true }, events));
          hit.push(...caught);
        }
        if (!hit.length) ctx.log(state, `${source}: no one is beside either of them.`);
        continue;
      }
      if (o.op === 'engulf') {
        // Close the Dark (gloam.js): everyone on a dark space within its reach, and they are Held.
        const caught = illusion ? [] : inTheDark(state, board, monster, monster.pos, targetable(state));
        if (!caught.length) { ctx.log(state, `${source}: the dark closes on no one.`); if (!illusion) ctx.log(state, hungrier(monster)); continue; }
        attacked = true;
        hit = caught;
        events.push({ type: 'monsterAttack', id: monster.id, seat: caught[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of caught) struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events));
        for (const pl of caught) { const line = hold(state, board, monster, pl); if (line) { ctx.log(state, line); events.push({ type: 'pinned', seat: pl.seat }); } }
        fed(monster);
        continue;
      }
      if (o.op === 'unfurl') { if (!illusion) ctx.log(state, hungrier(monster)); continue; }
      if (o.op === 'flush') {
        hit = flushOut(state, board, monster, card, ctx, events);
        continue;
      }
      if (o.op === 'pull') {
        // Pull (n): everyone just hurt is dragged up to n spaces toward the monster.
        for (const pl of hit) if (!pl.dead && !pl.dying) pull(state, board, pl, monster, o.n, ctx, events);
        continue;
      }
      if (o.op === 'pin') {
        // Pin (n): an attack of n; if it gets through, the player can't move on their next turn.
        const t = aim ?? closeTarget(state, board, monster.pos, monster);
        if (!t) { ctx.log(state, `${source} finds no one to pin.`); continue; }
        hit = [t];
        events.push({ type: 'monsterAttack', id: monster.id, seat: t.seat, cell: t.pos, attack: type });
        let out = null;
        struck(state, monster, intent.name, t, ctx, () => { out = applyDamage(state, board, t, type, roll(o.dmg), opts, events); });
        if (out === 'injured' && !t.dead) { t.pinned = true; ctx.log(state, `${t.name} is pinned: no moving on their next turn.`); events.push({ type: 'pinned', seat: t.seat }); }
        continue;
      }
      if (o.op === 'drop') {
        // Drop (Cosor): the holder loses it on their space; anyone can pick it up there.
        // Unholy Burn: they can't move or pick it back up on their next turn.
        const holder = state.players.find((p) => (p.carry ?? []).some((c) => c.item === o.item));
        if (!holder) continue;
        const k = holder.carry.findIndex((c) => c.item === o.item);
        const [thing] = holder.carry.splice(k, 1);
        const burnt = !holder.dead && !holder.dying;
        (state.objective ??= { delivered: {} }).dropped = [...(state.objective.dropped ?? []),
          { ...thing, cell: holder.pos, ...(burnt ? { banned: holder.seat, until: state.round + 1 } : {}) }];
        if (burnt) holder.pinned = true;
        const name = o.item[0].toUpperCase() + o.item.slice(1);
        ctx.log(state, `${source}: ${holder.name} drops the ${name} at ${label(board, holder.pos)}${burnt ? `, and can't move or pick it up on their next turn` : ''}.`);
        events.push({ type: 'objStep', seat: holder.seat, cell: holder.pos, text: `${name} dropped` });
        continue;
      }
      if (o.op === 'appear') {
        // Infatuation: she appears inside the occupied building nearest the site {near}.
        if (blinkChecked(monster) && teleportHeld(state, monster, card, ctx)) continue;
        const cell = appearCell(state, board, o.near);
        if (cell < 0) { ctx.log(state, `${source}: no building has anyone inside.`); continue; }
        if (saltHeld(state, board, monster, monster.pos, cell, ctx)) continue;
        events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to: cell });
        monster.pos = cell;
        ctx.log(state, `${source}: she appears inside at ${label(board, cell)}.`);
        continue;
      }
      if (o.op === 'block' || o.op === 'unblock') {
        // Block / Unblock (all doors) of the building she is in.
        if (o.op === 'block' && vowsLive(state) && inVowChurch(board, monster.pos)) ctx.log(state, `${source}: the ceremony holds the Church's doors open.`);
        else if (o.op === 'block') {
          const doors = buildingDoors(board, monster.pos).filter((k) => blockDoor(state, k));
          monster.blockedDoors = [...new Set([...(monster.blockedDoors ?? []), ...doors])];
          if (doors.length) { ctx.log(state, `${source}: every door of the building slams shut.`); for (const k of doors) events.push({ type: 'doors', edge: k, change: 'block' }); }
        } else {
          openHerDoors(state, monster, source, ctx, events);
        }
        continue;
      }
      if (o.op === 'attack') {
        const t = aim ?? closeTarget(state, board, monster.pos, monster);
        if (!t && bash(state, board, monster, card, monster.intents.slice(at + 1), roll, ctx, events)) { bashed = true; continue; }
        if (!t) { ctx.log(state, `${source} finds no one in reach.`); continue; }
        // A melee Attack reaches into the target's space: a trap set there goes off (designer, 2026-12-03). Crushed
        // (Deadfall) or hauled up (Spring Snare), the blow never lands.
        if (cellRange(board.grid, monster.pos, t.pos) <= RANGE.close && t.pos !== monster.pos) {
          monsterEnters(state, board, monster, t.pos, ctx, events,
            (dice, kind) => hurtMonster(state, board, monster, dice, kind, () => rollDie(ctx), ctx, events), { reach: true });
          if (!state.monsters.includes(monster) || !monster.intents) return;
          if (monster.mods?.interrupted || monster.hoisted) { ctx.log(state, `${source}: the blow never lands.`); attacked = true; continue; }
        }
        hit = [t];
        attacked = true;
        // Kuchisake-onna (kuchisake.js): she asks first, and the answer decides the blow.
        let bonus = 0;
        if (asks(monster) && !illusion) {
          const q = ask(state, monster, t, () => rollDie(ctx));
          if (q.line) ctx.log(state, q.line);
          events.push({ type: 'question', id: monster.id, seat: t.seat, answer: t.answer ?? 'yes', skip: q.skip });
          if (q.skip) { hit = []; continue; }
          bonus = q.bonus;
        }
        bonus += soulDamage(monster);   // the Sluagh's host (sluagh.js)
        const wasDoor = atDeathsDoor(t);
        events.push({ type: 'monsterAttack', id: monster.id, seat: t.seat, cell: t.pos, attack: type, ranged: aim === t && cellRange(board.grid, monster.pos, t.pos) > RANGE.close });
        const n = roll(o.dmg) + bonus;
        // The Sluagh beating at a shut west side (sluagh.js, `refuge: 'batter'`): the blow lands on the shutters.
        if (isHost(monster) && !illusion && batters(state, board, monster, t)) { ctx.log(state, batter(state, board, monster, t, n)); hit = []; continue; }
        // The Dullahan's Bloody Lash: everyone beside the target takes the same roll (dullahan.js; who stood there as it struck).
        const beside = o.lash ? lashed(board, monster, t, targetable(state)) : [];
        let landed = null;
        struck(state, monster, intent.name, t, ctx, () => { landed = applyDamage(state, board, t, type, n, opts, events); });
        // Step Into Your Place (borrowed.js): through Defense, it takes their shadow.
        if (o.steal && !illusion && landed && landed !== 'blocked' && landed !== 'dead' && !t.dead && !t.dying) { const line = steal(state, monster, t); if (line) { ctx.log(state, line); events.push({ type: 'objStep', seat: t.seat, cell: t.pos, text: 'Shadow stolen!' }); } }
        // The Night Hag's Weigh Down (hag.js): through Defense, +1 Weight.
        if (o.whisper && !illusion && landed && (landed !== 'blocked' || whisperAlways(monster)) && landed !== 'dead' && !t.dead) whispered(state, board, monster, t, ctx, events);   // the Erlking (erlking.js)
        if (o.weigh && !illusion && landed && landed !== 'blocked' && landed !== 'dead' && !t.dead) { const line = addWeight(state, monster, t); if (line) { ctx.log(state, line); events.push({ type: 'objStep', seat: t.seat, cell: t.pos, text: `Weight ${t.weight}` }); } }
        if (isYaksha(monster) && !illusion && intent.name === 'Strangling Roots' && !t.dead && inGrove(state, t.pos)) ctx.log(state, root(state, t));   // (yaksha.js)
        if (isHost(monster) && !illusion) { const line = takeSoul(state, monster, t, wasDoor, landed, board); if (line) { ctx.log(state, line); events.push({ type: 'objStep', seat: t.seat, cell: t.pos, text: 'Soul taken' }); } }
        // La Llorona's Into the River (llorona.js): a blow that gets through sweeps them downstream, and floods behind.
        if (landed && landed !== 'blocked' && landed !== 'dead' && sweepOf(monster.kind)?.ability === intent.name) sweep(state, board, monster, t, ctx, events);
        // The Night Foal's Dragged Off (mare.js): a blow that gets through drags them away from the team.
        if (landed && landed !== 'blocked' && landed !== 'dead' && !illusion && dragOf(monster.kind) && [undefined, intent.name].includes(dragOf(monster.kind).ability)) dragOff(state, board, monster, t, ctx, events);
        // The Pishtaco (pishtaco.js): a blow that gets through renders them (a black die, a jar of tallow at its Lair);
        // Sleeping Powder: no Defense on their next turn, landed or not.
        if (renders(monster) && !illusion) {
          if (landed && landed !== 'blocked' && landed !== 'dead') { const line = drain(state, monster, t); if (line) { ctx.log(state, line); events.push({ type: 'objStep', seat: t.seat, cell: t.pos, text: 'Rendered' }); } }
          if (intent.name === renderOf(monster.kind).powder && !t.dead) { t.drowsy = state.round + 1; ctx.log(state, `${t.name} breathes the powder: no Defense dice on their next turn.`); }
        }
        // The Gremlin's Sabotage (gremlin.js): a blow that gets through jams one of their items.
        // A blocked blow still gets its fingers in on a die of `blockedJam` (6).
        const sab = sabotages(monster) && !illusion ? sabotageOf(monster.kind) : null;
        const slipped = sab && landed === 'blocked' && sab.blockedJam && rollDie(ctx) >= sab.blockedJam;
        if (slipped) ctx.log(state, `${source}: blocked, but its fingers get into the works anyway (a 6).`);
        if (sab && landed && landed !== 'dead' && (landed !== 'blocked' || slipped)) {
          const line = jam(state, monster, t);
          if (line) { ctx.log(state, line); events.push({ type: 'objStep', seat: t.seat, cell: t.pos, text: 'Jammed' }); }
        }
        if (beside.length) {
          ctx.log(state, `${source}: the lash cracks across ${beside.map((p) => p.name).join(', ')} too (${n}).`);
          for (const pl of beside) {
            if (pl.dead) continue;
            events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell: pl.pos, attack: type, area: true });
            struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, n, { ...opts, area: true }, events));
          }
          hit = [t, ...beside];
        }
      } else if (o.op === 'area' || o.op === 'global') {
        const targets = o.op === 'global' ? targetable(state) : areaPrey(state, board, monster, monster.pos, areaTargets(state, board, monster.pos, o, targetable(state)));
        if (!targets.length && bash(state, board, monster, card, monster.intents.slice(at + 1), roll, ctx, events)) { bashed = true; continue; }
        if (!targets.length) { ctx.log(state, `${source} strikes at nothing.`); continue; }
        attacked = true;
        events.push({ type: 'monsterAttack', id: monster.id, seat: targets[0].seat, cell: monster.pos, area: true, attack: type });
        // What follows (Pull, Exhaust) falls on those it hurt: not the ones whose defense held.
        hit = [];
        for (const pl of targets) {
          let out = null;
          struck(state, monster, intent.name, pl, ctx, () => { out = applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events); });
          if (out && out !== 'blocked' && out !== 'dead') hit.push(pl);
        }
      } else if (o.op === 'crowd') {
        // Back into the Crowd (aswang.js): it slips into the nearest building, a Stranger again among new ones.
        if (intoCrowd(state, board, monster, ctx, events)) return;
        continue;   // (slipped once already: the rest of the text, a blow)
      } else if (o.op === 'soulPull') {
        // Soul Pull (sluagh.js): the most injured within range, not sheltered: an injury, Defense no help.
        const t = pullTarget(state, board, monster, monster.pos, targetable(state).filter((pl) => !sheltered(state, board, pl)));
        if (!t) { ctx.log(state, `${source}: no one it can reach is left unsheltered.`); state.pullsMissed = (state.pullsMissed ?? 0) + 1; continue; }
        attacked = true;
        hit = [t];
        events.push({ type: 'monsterAttack', id: monster.id, seat: t.seat, cell: t.pos, attack: 'S', ranged: true });
        const wasDoor = atDeathsDoor(t);
        let landed = null;
        struck(state, monster, intent.name, t, ctx, () => { landed = applyDamage(state, board, t, 'S', 1, { ...opts, pierce: true }, events); });
        state.pullsLanded = (state.pullsLanded ?? 0) + (landed && landed !== 'blocked' ? 1 : 0);
        const line = takeSoul(state, monster, t, wasDoor, landed, board);
        if (line) ctx.log(state, line);
      } else if (o.op === 'rootSurge') {
        // Root Surge (yaksha.js): the grove leaps toward the nearest investigator; anyone on a newly claimed space is
        // struck (die) and Rooted.
        const fresh = grow(state, board, monster, o.n);
        ctx.log(state, `${source}: the roots burst up through ${fresh.length} more space${fresh.length === 1 ? '' : 's'} (${state.grove.length} of ${groveOf(monster.kind).cap}).`);
        events.push({ type: 'grove', cells: fresh, monster: monster.id });
        const caught = targetable(state).filter((pl) => fresh.includes(pl.pos));
        state.surgeHits = (state.surgeHits ?? 0) + caught.length;
        if (caught.length) { attacked = true; hit = caught; }
        for (const pl of caught) {
          events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell: pl.pos, area: true, attack: type });
          struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, rollDie(ctx), { ...opts, area: true }, events));
          if (!pl.dead) ctx.log(state, root(state, pl));
        }
      } else if (o.op === 'westSweep') {
        // Westward Sweep (sluagh.js): the flock crosses the row it rolled in; everyone there, not sheltered.
        const row = intent.row ?? board.grid.coords(monster.pos).y;
        const targets = sweepTargets(state, board, row, targetable(state));
        state.sweeps = (state.sweeps ?? 0) + 1;
        state.sweepHits = (state.sweepHits ?? 0) + targets.length;
        if (!targets.length) { ctx.log(state, `${source}: the flock crosses an empty row.`); continue; }
        attacked = true;
        hit = targets;
        events.push({ type: 'monsterAttack', id: monster.id, seat: targets[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of targets) {
          const wasDoor = atDeathsDoor(pl);
          let landed = null;
          struck(state, monster, intent.name, pl, ctx, () => { landed = applyDamage(state, board, pl, type, roll(o.dmg) + soulDamage(monster), { ...opts, area: true }, events); });
          const line = takeSoul(state, monster, pl, wasDoor, landed, board);
          if (line) ctx.log(state, line);
        }
      } else if (o.op === 'bell') {
        // The Bell (nachzehrer.js): it tolls over the row it swung over when it rolled; everyone still in it.
        const row = intent.row ?? board.grid.coords(monster.pos).y;
        const targets = bellTargets(board, row, targetable(state));
        state.nachBells = (state.nachBells ?? 0) + 1;
        state.nachBellHits = (state.nachBellHits ?? 0) + targets.length;
        if (!targets.length) { ctx.log(state, `${source}: the bell tolls over an empty row.`); continue; }
        ctx.log(state, `${source}: the bell tolls over ${targets.map((p) => p.name).join(', ')}.`);
        attacked = true;
        hit = targets;
        events.push({ type: 'monsterAttack', id: monster.id, seat: targets[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of targets) struck(state, monster, intent.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events));
      } else if (o.op === 'snatch') {
        // Spare Parts (gremlin.js): it takes an item from the one it reached, then bolts away from everyone with it.
        const t = closeTarget(state, board, monster.pos, monster);
        if (!t) { ctx.log(state, `${source} finds no one to rob.`); continue; }
        attacked = true;
        hit = [t];
        const line = snatch(state, monster, t);
        if (!line) { ctx.log(state, `${source}: ${t.name} has nothing it wants.`); continue; }
        ctx.log(state, line);
        events.push({ type: 'objStep', seat: t.seat, cell: t.pos, text: 'Snatched!' });
        if (!bolt(state, board, monster, sabotageOf(monster.kind)?.bolt ?? o.n, ctx, events)) return;
      } else if (o.op === 'heal') {
        healMonster(state, monster, card, o.n, ctx, events);
      } else if (o.op === 'ritual') {
        // Curseblood Ritual: one more; at the mark, a Global Attack, and the count starts over.
        monster.rituals = (monster.rituals ?? 0) + 1;
        if (monster.rituals < o.at) { ctx.log(state, `${source}: ritual ${monster.rituals} of ${o.at}.`); continue; }
        monster.rituals = 0;
        const targets = targetable(state);
        ctx.log(state, `${source}: the ${o.at}${o.at === 3 ? 'rd' : 'th'} ritual is complete. The curse falls on everyone.`);
        if (!targets.length) continue;
        hit = targets;
        events.push({ type: 'monsterAttack', id: monster.id, seat: targets[0].seat, cell: monster.pos, area: true, attack: type });
        for (const pl of targets) applyDamage(state, board, pl, type, roll(o.dmg), { ...opts, area: true }, events);
      }
    }
    // An action that came for someone (it moved toward them, or does something
    // to them the game doesn't play yet: Seize, Trample, Drag...) but reached
    // no one and is stuck at a door: it bashes the door instead.
    if (!attacked && !bashed && !hit.length && (intent.ops.some((o) => o.op === 'pursue') || intent.unknown.length)) {
      bash(state, board, monster, card, monster.intents.slice(at + 1), roll, ctx, events);
    }
    if (intent.unknown.length) ctx.log(state, `(${intent.name}: ${intent.unknown.join(', ')} not played yet.)`);
  }
  } finally {
    disrupt(state);   // the last action's hits (Poltergeist's Salt)
    hitGroup = null;
  }
  if (state.monsters.includes(monster)) endOfTurn(state, board, monster, card, ctx, events, roll);
  if (isHag(monster) && !illusion && state.monsters.includes(monster) && alive(state).length) hagEndTurn(state, board, monster, ctx, events);   // the Weight, the Hag Stone (hag.js)
  shadeLight(state, board, monster);   // the Shade: the light where it ends up
  // Lesser Rakshasa: its Fog and disguise last until it has acted.
  monster.fog = false;
  monster.disguise = null;
  monster.intents = null;
  monster.danger = [];
  if (monster.lure?.round !== undefined) delete monster.lure;   // Distract is over
  endMonsterTurn(monster);
}

// Constant effects that fire when a player steps onto a cell, e.g. the
// Shadow People's Umbral Stab (attack any player entering a lit space).
// --- the Shambler's chase (shambler.js) ----------------------------------------------------------
// Its speed this turn: the card's start at midnight, then `grow` more every turn (½: 1 more every other turn; back to
// the start after a split).
const chaseSpeed = (state, monster) => Math.floor(monster.speed ?? chaseRules(state, monster).start);
// Who it would reach this turn (the danger list): the free investigators within its speed, by its walking route.
function declareChase(state, board, monster, card, ctx, events) {
  monster.intents = [];
  if (monster.stunned) { monster.danger = []; return; }
  const field = monsterField(state, board, monster, monster.pos);
  const n = chaseSpeed(state, monster);
  monster.danger = targetable(state).filter((pl) => field.dist[pl.pos] >= 0 && field.dist[pl.pos] <= n).map((pl) => pl.seat);
  const t = nearestTarget(state, board, monster.pos, monster);
  if (t) ctx.log(state, `The ${card.name} turns toward ${t.pl.name} (${n} spaces this turn).`);
  events.push({ type: 'monsterIntent', id: monster.id, rolls: [], danger: [...monster.danger] });
}
// The chase: along its walking route to the nearest free investigator, up to its speed. A door, wall or salt in
// the way stops it (a door it batters: a blocked one, nailed or chained, may bite back with its element). Reaching
// an investigator Envelops them (everyone on that space) and ends its turn.
function chaseTurn(state, board, monster, card, mods, ctx, events) {
  const speed = chaseSpeed(state, monster);
  monster.speed = (monster.speed ?? chaseRules(state, monster).start) + chaseRules(state, monster).grow;   // next turn: more (½ a turn: 1 every other turn)
  if (mods.immobile) return;
  const t = nearestTarget(state, board, monster.pos, monster);
  if (!t) { ctx.log(state, `The ${card.name} drifts, finding no one to chase.`); return; }
  const path = t.path ?? [];
  let walked = 0;
  const riders = (monster.inside ?? []).map((s) => state.players[s]).filter(Boolean);
  const roll = (dmg) => { let total = 0; for (let k = 0; k < (dmg?.dice ?? 0); k++) total += rollDie(ctx); return total + (dmg?.fixed ?? 0); };
  let drag = 0;
  for (const next of path.slice(1, 1 + speed)) {
    drag += torchDrag(state, board, next);   // the Makeshift Torch (lights.js)
    if (walked + 1 + drag > speed) { ctx.log(state, `The ${card.name} recoils from the torchlight.`); break; }
    if (monsterDoorBanned(state, board, monster.pos, next)) { ctx.log(state, `The ${card.name} finds the door boarded up.`); break; }
    if (!canWalk(board, monster, monster.pos, next, state)) {
      // A door in the way: it batters at it. (Salt, or a wall: it just stops.)
      if (!bash(state, board, monster, card, [], roll, ctx, events)) ctx.log(state, `The ${card.name} is held back.`);
      break;
    }
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: next });
    monster.prev = monster.pos;
    monster.pos = next;
    walked++;
    for (const r of riders) { events.push({ type: 'step', seat: r.seat, from: r.pos, to: next, pulled: true }); r.pos = next; }
    const caught = targetable(state).filter((pl) => pl.pos === next);
    if (caught.length) {
      for (const pl of caught) envelop(state, monster, pl, ctx, events);
      checkAllEnveloped(state, ctx, events);
      return;
    }
  }
  if (walked) ctx.log(state, `The ${card.name} oozes ${walked} space${walked === 1 ? '' : 's'} toward ${t.pl.name}, to ${label(board, monster.pos)}.`);
}

export function onPlayerEnters(state, board, pl, cell, ctx, events) {
  // Walking into a Shambler: Enveloped.
  for (const monster of state.monsters) {
    if (MONSTER_BY_ID[monster.kind]?.actsBy !== 'chase' || monster.pos !== cell || pl.enveloped || pl.dead || pl.hiding) continue;
    envelop(state, monster, pl, ctx, events);
    checkAllEnveloped(state, ctx, events);
    return;
  }
  for (const monster of state.monsters) {
    const card = MONSTER_BY_ID[monster.kind];
    // Skinwalker: the first investigator to reach its Lair stuns it, once a game:
    // it skips its next turn, and its toughness is 0 until then.
    if (card?.id === 'skinwalker' && !monster.stunUsed && cell === lairCell(state) && !pl.dead) {
      monster.stunUsed = true;
      monster.stunned = true;
      (monster.mods ??= {}).toughZero = true;
      ctx.log(state, `${pl.name} reaches the ${card.name}'s Lair: it is stunned. It skips its next turn, and its toughness is 0 until then.`);
      events.push({ type: 'objStep', seat: pl.seat, cell, text: `The ${card.name} is stunned` });
    }
    const rule = card?.onEnterLit;
    if (!rule || pl.dead || pl.dying) continue;
    if (!litAt(state, board, cell)) continue;   // (the team's own lights too: lights.js)
    // Discard Magic & no light for ⌛: lit spaces are safe for a round.
    if (state.flags?.noLight) { ctx.log(state, `${pl.name} steps into the light, but the ${card.name} can't reach them there for now.`); continue; }
    // Once a move: the first lit space entered on each move.
    const moveKey = `${state.turn}:${state.moveN ?? 0}`;
    if (pl.stabbed === moveKey) continue;
    pl.stabbed = moveKey;
    const ability = card.abilities.find((a) => a.roll === 'Persistent' && KIND_TO_TYPE[a.kind]);
    const type = KIND_TO_TYPE[rule.kind] ?? card.evidence.attack;
    events.push({ type: 'monsterAttack', id: monster.id, seat: pl.seat, cell, grab: true, attack: type });
    struck(state, monster, ability?.name, pl, ctx, () => applyDamage(state, board, pl, type, rollDamage(ctx, damageSpec(rule.dmg)), { log: ctx.log, source: `The ${card.name}'s ${ability?.name ?? 'attack'}`, monster: true, attacker: monster }, events));
  }
}

// A hit on a player that a weakness discard can undo at the moment
// (reactions.js): by the ability's name (Swoop), or any attack ('attack');
// Exhaust passes 'exhaust'.
// A monster whose discard disrupts a whole action (Poltergeist, react
// 'disrupt'): its hits are gathered in `hitGroup` and offered together when the
// action is over (executeIntent).
let hitGroup = null;
function struck(state, monster, what, pl, ctx, hit) {
  const snap = watch(state, pl);
  hit();
  if (hitGroup && reactionFor(monster, 'disrupt')) { hitGroup.push(snap); return; }
  if (!offer(state, monster, what, snap, ctx) && what !== 'exhaust') offer(state, monster, 'attack', snap, ctx);
}

export { describeDamage };

// Heal a monster with health (Lick Wounds, Regeneration, Consume).
function healMonster(state, monster, card, n, ctx, events) {
  if (monster.hp === null || monster.hp === undefined || n <= 0) return;
  const before = monster.hp;
  monster.hp = Math.min(monster.maxHp ?? monster.hp + n, monster.hp + n);
  if (monster.hp === before) return;
  ctx.log(state, `The ${card.name} heals ${monster.hp - before} (${monster.hp}/${monster.maxHp}).`);
  events.push({ type: 'monsterHeal', id: monster.id, amount: monster.hp - before, hp: monster.hp });
}

// Line of sight (Barghest's Death Gaze): a straight line between the two
// spaces that no wall, door or blocked space (a building, the forest) cuts.
// Windows and water don't block it.
function seeThrough(g, a, b, target) {
  const t = g.edgeAt(edgeBetween(g, a, b));
  if (t && t !== 'window') return false;
  const c = g.cells[b];
  return b === target || c.walkable || c.pond || c.area === 'water';
}
export function lineOfSight(board, a, b) {
  const g = board.grid;
  const A = g.coords(a), B = g.coords(b);
  const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y)) * 4;
  let cur = a;
  for (let k = 1; k <= n; k++) {
    const x = Math.floor(A.x + 0.5 + ((B.x - A.x) * k) / n), y = Math.floor(A.y + 0.5 + ((B.y - A.y) * k) / n);
    const c = g.index(x, y);
    if (c === cur) continue;
    const p = g.coords(cur);
    const dx = x - p.x, dy = y - p.y;
    if (dx && dy) {
      // A diagonal step: clear if either way round the corner is clear.
      const m1 = g.index(p.x + dx, p.y), m2 = g.index(p.x, p.y + dy);
      const ok = (seeThrough(g, cur, m1, b) && seeThrough(g, m1, c, b)) || (seeThrough(g, cur, m2, b) && seeThrough(g, m2, c, b));
      if (!ok) return false;
    } else if (!seeThrough(g, cur, c, b)) return false;
    cur = c;
  }
  return true;
}
const inSight = (state, board, from) => targetable(state).filter((pl) => pl.pos === from || lineOfSight(board, from, pl.pos));
// An LoS Attack's targets: everyone it sees, or (`nearest`) the nearest of them (ties: the lowest seat).
const losTargets = (state, board, from, o) => {
  const seen = inSight(state, board, from);
  return o?.nearest ? seen.sort((a, b) => cellRange(board.grid, from, a.pos) - cellRange(board.grid, from, b.pos) || a.seat - b.seat).slice(0, 1) : seen;
};

// Drag (Bear Maul): up to n spaces along their walk to the nearest building's floor.
function drag(state, board, pl, n, ctx, events) {
  const g = board.grid;
  if (g.cells[pl.pos]?.area === 'indoor') return;            // already inside
  const { x, y } = g.coords(pl.pos);
  const field = g.moveField(x, y, { keys: false });
  let best = -1;
  g.cells.forEach((c, i) => { if (c.area === 'indoor' && c.walkable && field.dist[i] > 0 && (best < 0 || field.dist[i] < field.dist[best])) best = i; });
  if (best < 0) return;
  const steps = field.path(best).slice(1, 1 + n);
  for (const to of steps) { events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true }); pl.pos = to; }
  if (steps.length) ctx.log(state, `${pl.name} is dragged ${steps.length} space${steps.length === 1 ? '' : 's'}, to ${label(board, pl.pos)}${g.cells[pl.pos].area === 'indoor' ? ', inside' : ''}.`);
}

// Rooftops (Banshee's Perch): any real building: a building's floor, or a
// premade building (the diner, the motel, the farmhouse...), not fences,
// wrecks, groves, towers or yards.
const ROOFED = new Set(['videoStore', 'diner', 'gasStation', 'laundromat', 'arcade', 'motel', 'lumberMill', 'lookout', 'grange',
  'rectory', 'burnedHouse', 'farm', 'trailerPark', 'clocktower']);
export const isRooftop = (cell) => !!cell && (cell.area === 'indoor' || ROOFED.has(cell.sub));
// Where the heirloom is: carried (its carrier's space), set down, or still at
// the Funeral Parlor. -1 if this map has none.
function heirloomCell(state, board) {
  const holder = alive(state).find((pl) => (pl.carry ?? []).some((c) => c.item === 'heirloom'));
  if (holder) return holder.pos;
  const down = (state.objective?.dropped ?? []).find((d) => d.item === 'heirloom');
  if (down) return down.cell;
  if (state.objective?.taken?.heirloom) return -1;
  return mapSites(board.grid).funeral?.[0] ?? -1;
}
// Perch: to the rooftop nearest the player closest to the heirloom (or, with
// no heirloom on the map, the player nearest her).
function perch(state, board, monster, card, ctx, events) {
  const g = board.grid;
  const players = targetable(state);
  if (!players.length) return;
  const h = heirloomCell(state, board);
  const from = h >= 0 ? h : monster.pos;
  const who = [...players].sort((a, b) => gridDist(board, from, a.pos) - gridDist(board, from, b.pos) || a.seat - b.seat)[0];
  let best = -1, bd = Infinity;
  g.cells.forEach((c, i) => {
    if (!isRooftop(c)) return;
    const d = gridDist(board, who.pos, i) * 1000 + gridDist(board, monster.pos, i);
    if (d < bd) { bd = d; best = i; }
  });
  if (best < 0) return;
  if (best !== monster.pos) events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to: best });
  monster.pos = best;
  monster.perched = true;
  ctx.log(state, `The ${card.name} perches on a rooftop at ${label(board, best)}, near ${who.name}${h >= 0 ? ', closest to the heirloom' : ''}.`);
}

// Rising (Banshee): a monster that Perches rises onto the rooftop over its Lair
// (the Lair's own building, or the nearest roof to it), out of Close range.
export function riseOnRoof(state, board, monster) {
  const card = MONSTER_BY_ID[monster.kind];
  if (!card?.abilities.some((a) => a.name === 'Perch')) return false;
  const g = board.grid;
  let best = isRooftop(g.cells[monster.pos]) ? monster.pos : -1;
  if (best < 0) {
    let bd = Infinity;
    g.cells.forEach((c, i) => { if (isRooftop(c)) { const d = gridDist(board, monster.pos, i); if (d < bd) { bd = d; best = i; } } });
  }
  if (best < 0) return false;
  monster.pos = best;
  monster.perched = true;
  return true;
}

// End of the monster's turn: its constant rules that act then.
//   Death Gaze (Barghest): an attack of 10 on everyone it can see.
//   Perch (Banshee): back up to a rooftop (out of Close range there).
//   Regeneration (Wendigo): it heals 4.
//   Ushi-Oni: moves 10 toward its Lair, through walls (salt stops it),
//     carrying whoever it has Seized; brought into the Lair, they die.
function endOfTurn(state, board, monster, card, ctx, events, roll) {
  const off = (name) => !!monster.disabled?.[name];
  const gaze = card.abilities.find((a) => a.name === 'Death Gaze');
  if (gaze && !off(gaze.name) && alive(state).length) {
    const o = parseAbility(gaze.text).ops.find((x) => x.op === 'los');
    const seen = inSight(state, board, monster.pos);
    const type = KIND_TO_TYPE[gaze.kind] ?? card.evidence.attack;
    if (o && seen.length) {
      events.push({ type: 'monsterAct', id: monster.id, ability: gaze.name, attacks: true });   // (the board plays its clip)
      events.push({ type: 'monsterAttack', id: monster.id, seat: seen[0].seat, cell: monster.pos, area: true, attack: type });
      for (const pl of seen) struck(state, monster, gaze.name, pl, ctx, () => applyDamage(state, board, pl, type, roll(o.dmg), { log: ctx.log, source: `The ${card.name}'s ${gaze.name}` }, events));
    }
  }
  const perchAb = card.abilities.find((a) => a.name === 'Perch');
  if (perchAb && !off(perchAb.name)) {
    // Perch is a teleport: it takes her out of a trap, unless the trap is of her weakness (traps and teleports).
    const held = blinkChecked(monster);
    if (saltHeld(state, board, monster, monster.pos, monster.pos, ctx)) { /* the Glowing Salt Lamp keeps her down */ } else if (held ? !teleportHeld(state, monster, card, ctx) : !monster.mods?.immobile) perch(state, board, monster, card, ctx, events);
  }
  // La Llorona's Cry (llorona.js): the farthest from her (the two farthest, the turn she rolls ¡Ay, mis hijos!).
  const cry = cryOf(monster.kind);
  if (cry) {
    const pool = targetable(state);
    const who = cryTargets(board, monster, pool, cryCount(monster));
    if (who.length) {
      const type = card.evidence.attack;
      ctx.log(state, `"¡Ay, mis hijos!" The ${card.name}'s cry sounds far away: she is right beside ${who.map((p) => p.name).join(' and ')}.`);
      events.push({ type: 'monsterAct', id: monster.id, ability: 'The Cry', attacks: true });
      events.push({ type: 'monsterAttack', id: monster.id, seat: who[0].seat, cell: monster.pos, area: true, attack: type });
      for (const pl of who) struck(state, monster, 'The Cry', pl, ctx, () => applyDamage(state, board, pl, type, roll({ dice: cry.dice }), { log: ctx.log, source: `The ${card.name}'s Cry` }, events));
    }
    recede(state);
  }
  // The Corrupted Yaksha's grove (yaksha.js): the roots spread.
  if (isYaksha(monster) && monster.pos >= 0) {
    const before = state.grove?.length ?? 0;
    const { lines } = groveTurn(state, board, monster);
    if ((state.grove?.length ?? 0) > before) events.push({ type: 'grove', cells: state.grove.slice(before), monster: monster.id });
    for (const l of lines) ctx.log(state, l);
  }
  // The Pishtaco's tallow (pishtaco.js): the jars at its Lair heal it.
  if (renders(monster)) {
    const before = monster.hp;
    const { healed, lines } = feedOnTallow(state, monster);
    if (healed) { ctx.log(state, `The ${card.name} feeds on the tallow at its Lair: it heals ${healed} (${monster.hp}/${monster.maxHp}).`); events.push({ type: 'monsterHeal', id: monster.id, amount: monster.hp - before, hp: monster.hp }); }
    for (const l of lines) ctx.log(state, l);
  }
  const regen = card.abilities.find((a) => a.name === 'Regeneration');
  if (regen && !off(regen.name)) {
    const o = parseAbility(regen.text).ops.find((x) => x.op === 'heal');
    if (o) healMonster(state, monster, card, o.n, ctx, events);
  }
  crownTurnEnd(state, board, monster, card, ctx, events, {
    heal: (n) => healMonster(state, monster, card, n, ctx, events),
    strike: (n) => strikeMonster(state, board, monster, n, null, ctx, events),
  });
  if (!state.monsters.includes(monster)) return;   // withered away
  const hide = hideHeal(state, monster, card);   // the Prime Werewolf's Alpha’s Hide
  if (hide) healMonster(state, monster, card, hide, ctx, events);
  if (card.id === 'ushi-oni' && !monster.mods?.immobile) {
    const lair = lairCell(state);
    if (lair >= 0 && monster.pos !== lair) {
      const route = phaseField(board.grid, monster.pos, new Set(saltedCells(state))).path(lair) ?? [];
      const carried = monster.carrying !== null && monster.carrying !== undefined ? state.players[monster.carrying] : null;
      for (const to of route.slice(1, 11)) {
        events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to });
        monster.prev = monster.pos; monster.pos = to;
        if (carried) { events.push({ type: 'step', seat: carried.seat, from: carried.pos, to, pulled: true }); carried.pos = to; }
      }
      if (route.length > 1) ctx.log(state, `The ${card.name} heads for its Lair${carried ? `, carrying ${carried.name}` : ''}: ${label(board, monster.pos)}.`);
    }
    // End of the round, at the Lair: the one it carries dies.
    const held = monster.carrying !== null && monster.carrying !== undefined ? state.players[monster.carrying] : null;
    if (held && monster.pos === lair && !held.dead) {
      monster.carrying = null;
      delete held.seized;
      killPlayer(state, held, { log: ctx.log, text: `The ${card.name} carries ${held.name} into its Lair` });
      events.push({ type: 'objStep', seat: held.seat, cell: held.pos, text: `${held.name} is taken` });
    }
  }
}

// Pull (n): `pl` is dragged up to n spaces along their walking route toward
// the monster, stopping beside it (Charm). The view walks them there.
function pull(state, board, pl, monster, n, ctx, events) {
  const { x, y } = board.grid.coords(pl.pos);
  const field = board.grid.moveField(x, y, { keys: false });
  // To the monster's space, or (if no one can stand there) the nearest space beside it.
  let route = field.path(monster.pos);
  if (route) route = route.slice(0, -1);
  else {
    const { x: mx, y: my } = board.grid.coords(monster.pos);
    route = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => board.grid.inBounds(mx + dx, my + dy))
      .map(([dx, dy]) => field.path(board.grid.index(mx + dx, my + dy))).filter(Boolean).sort((a, b) => a.length - b.length)[0] ?? null;
  }
  if (!route || route.length < 2) return;             // unreachable, or already beside it
  const steps = route.slice(1).slice(0, n);
  for (const to of steps) { events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true }); pl.pos = to; }
  ctx.log(state, `${pl.name} is pulled ${steps.length} space${steps.length === 1 ? '' : 's'} toward the ${MONSTER_BY_ID[monster.kind].name}, to ${label(board, pl.pos)}.`);
}

// A queued attack with no one in reach becomes a Bash on the door in the
// monster's way (Corporeal and Semi-Corporeal). Returns true if it bashed.
function bash(state, board, monster, card, later, roll, ctx, events) {
  const body = bodyOf(monster.kind);
  if (body === 'incorporeal') return false;
  const k = doorInPath(state, board, monster);
  if (!k) return false;
  if (body === 'semi' && later.some((i) => i.ops.some((o) => o.op === 'teleport'))) {
    ctx.log(state, `The ${card.name} leaves the door alone: it is about to vanish elsewhere.`);
    return true;
  }
  state.doorHp ??= {};
  const before = state.doorHp[k] ?? DOOR_HP;
  const dmg = roll({ dice: 1 });
  const left = Math.max(0, before - dmg);
  events.push({ type: 'doorBash', id: monster.id, edge: k, amount: dmg, hp: left });
  // A door blocked with elemental Equipment bites back at a monster weak to its element.
  doorElementHit(state, board, monster, k, ctx, events);
  if (left > 0) {
    state.doorHp[k] = left;
    ctx.log(state, `The ${card.name} bashes at the door for ${dmg}: it holds (${left} left).`);
    return true;
  }
  delete state.doorHp[k];
  if (state.doorElement) delete state.doorElement[k];
  (state.doors ??= {})[k] = 'breached';
  ctx.log(state, `The ${card.name} bashes the door in (${dmg}): an open doorway now.`);
  events.push({ type: 'doors', edge: k, change: 'breach' });
  doorBroken(state, monster, k, ctx);   // Barricader SS (synergies.js)
  return true;
}
