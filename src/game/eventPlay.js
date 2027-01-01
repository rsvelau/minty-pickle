// Playing Event cards (src/game/cards/events.js).
//
// When an Event Obol is drawn, the card is resolved here:
// - cards that need a choice (Decisions, optional "Can" Opportunities and
//   Cursed Objects) set state.pendingEvent and the turn pauses in phase
//   'eventing' until the drawing character answers with
//   { type: 'event', choice, item? } (they choose alone);
// - the rest happen at once.
// A card can queue more (Tarot Cards: three events, then an Evidence card).
//
// The lasting parts live in the state:
//   hazards   [{ id, cell, by: 'found' | 'player', seat, waitFor, used }]
//             discovered Hazards affect players and monsters (but not the
//             discovering player until they move off); player traps only monsters
//   doors     { edgeKey: 'blocked' | 'open' } and lockdown { seat, until } / allDoorsOpen
//   clockShift  turns the clock was moved (ignored from midnight on: the clock stops)
//   survivors { live, die }: the team's Live / Die choices (Police Patrol reads it)
//   exposed   { cell: obolType }: what an Investigation spot holds, exposed early
//   flags     this round's effects: negateAttackCards, avoidAttacks
//
// 💥 [P]/[M]/[S] damage on a card is one die of that type, defended as usual.
// The travel cards (Hidden Passage, Peculiar Mirror, Decrepit Truck, Hiding
// Spot) are played in travel.js.
import { EVENT_BY_ID, EVENT_CARDS } from './cards/events.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { roughGround, rootedNow } from './yaksha.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { noteFound } from './decks.js';
import { applyDamage, alive, killPlayer } from './combat.js';
import { triggerWeakness, strikeMonster } from './equipmentPlay.js';
import { exhaust } from './monsterTurn.js';
import { cellRange } from './cards/injuries.js';
import { blockDoor } from './doors.js';
import { farEndCells, placeLink, placeHidingSpot, hide, placeTruck } from './travel.js';
import { rescue, abandon, meetSurvivor, shelter, makeSafeHouse, parkCruiser, airlift, saveLeft, leftBehind, leftNear, inTow } from './rescue.js';
import { gradeIn } from './stats.js';
import { gradeValue } from './cards/characters.js';
import { ruleOutSuspects } from './mystery.js';
import { monsterStep } from './synergies.js';

export const PORTRAIT_CURSE = 'portrait-curse'; // shuffled in by Haunted Portrait

// What each card asks: choices offered to the drawing character.
const CHOICES = {
  'roof-collapse': [['pass', 'Take 💥 [P] to get through it this turn'], ['stay', 'Stay on this side']],
  'bumped-shelf': [['hide', 'Hide (Advance ⏳)'], ['leave', 'Try to leave (flip 🪙: tails, attacked)']],
  'injured-survivor': [['live', 'Live: pay 3 ◉ Obols, expose 2 ❓; they follow you'], ['die', 'Die: leave them']],
  'huddled-survivors': [['live', 'Live: give a weapon and a white die, investigate twice; they follow you'], ['die', 'Die: leave them']],
  'insane-survivor': [['live', 'Live: take 💥 [P], reveal an Evidence card; they follow you'], ['die', 'Die: leave them']],
  'trapped-survivor': [['live', 'Live: end your turn, take an Equipment card; they follow you'], ['die', 'Die: leave them']],
  'shaken-nurse': [['live', 'Live: give her 2 ◉ Obols; everyone within 3 heals 1 tier; she follows you'], ['die', 'Die: leave her']],
  // Second round (designer, 2026-12-04).
  'lost-child': [['live', 'Live: end your movement, expose 2 ❓; they follow you (no investigating)'], ['die', 'Die: leave them']],
  'wounded-deputy': [['live', 'Live: give up a white die, take his gun; he follows you'], ['die', 'Die: leave him']],
  'drunk-groundskeeper': [['live', 'Live: pay 1 ◉ Obol, take his key; he stumbles after you (−1 movement)'], ['die', 'Die: leave him']],
  'priest-at-the-altar': [['live', 'Live: take 💥 [S], draw a Holy card; he follows you'], ['die', 'Die: leave him']],
  'ranting-prophet': [['live', 'Live: take 💥 [M], rule out 2 suspects; he follows you'], ['die', 'Die: leave him']],
  'elderly-couple': [['live', 'Live: pay 3 ◉ Obols, take 2 Equipment cards; they follow you (two survivors)'], ['die', 'Die: leave them (two Dies)']],
  'night-shift-mechanic': [['live', 'Live: end your turn; a Decrepit Truck appears; he follows you'], ['die', 'Die: leave him']],
  'barricaded-shopkeeper': [['live', 'Live: pay 2 ◉ Obols; his building becomes a Safe House, and he stays in it'], ['die', 'Die: leave him']],
  'doctor-on-call': [['live', 'Live: pay 2 ◉ Obols; she heals someone within 3 and follows you'], ['die', 'Die: leave her']],
  'possessed-neighbour': [['live', 'Live: discard a Holy card, reveal an Evidence card; he follows you'], ['hits', 'Live: take 💥 [S] twice, reveal an Evidence card; he follows you'], ['die', 'Die: leave him']],
  'frightened-twins': [['live', 'Live: give up a white die; a Hidden Passage opens; they follow you (two survivors)'], ['die', 'Die: leave them (two Dies)']],
  'sleepwalker': [['live', 'Live: let him walk to the van on his own'], ['die', 'Die: leave him']],
  'escaped-inmate': [['live', 'Live: give him a Weapon; he follows you and fights'], ['die', 'Die: leave him']],
};
// Stats that make a survivor cheaper (designer, 2026-12-04: docs/SURVIVOR_CARDS.md E2, E3).
const atLeast = (state, pl, stat, min) => gradeValue(gradeIn(state, pl, stat)) >= gradeValue(min);
export const medic = (state, pl) => atLeast(state, pl, 'alchemy', 'B');     // Injured: 2 Obols; Insane: the 💥 rolled −2
export const blessed = (state, pl) => atLeast(state, pl, 'faith', 'B');     // the Priest and the Possessed Neighbour: free
const isHoly = (id) => EQUIPMENT_BY_ID[id]?.abilities.some((a) => a.kind === 'holy');
// The Deputy's sidearm: guns only (designer, 2026-12-24), not whatever else reaches as far.
export const GUNS = new Set(['compact-revolver', 'flare-gun', 'hunting-rifle', 'rock-salt-shotgun', 'dragons-breath-shotgun']);
const isGun = (id) => GUNS.has(id);
const injuredCost = (state, pl) => (medic(state, pl) ? 2 : 3);
// The labels a stat changes.
function choiceLabel(id, value, label, state, pl) {
  if (id === 'injured-survivor' && value === 'live' && medic(state, pl)) return 'Live: pay 2 ◉ Obols (Alchemy), expose 2 ❓; they follow you';
  if (id === 'insane-survivor' && value === 'live' && medic(state, pl)) return 'Live: take 💥 [P] rolled −2 (Alchemy), reveal an Evidence card; they follow you';
  if (id === 'priest-at-the-altar' && value === 'live' && blessed(state, pl)) return 'Live: free (Faith), draw a Holy card; he follows you';
  if (id === 'possessed-neighbour' && value === 'live' && blessed(state, pl)) return 'Live: free (Faith), reveal an Evidence card; he follows you';
  return label;
}
export const SURVIVOR_CARDS = new Set(EVENT_CARDS.filter((c) => c.survivor).map((c) => c.id));
// Optional cards: use it or not.
const OPTIONAL = new Set(['enigmatic-hourglass', 'spirit-board', 'ominous-vhs', 'tarot-cards', 'haunted-portrait',
  'chalk-scrawled-narrative', 'message-cypher', 'wooden-boards']);
// Not built yet: played at the table.
export const TABLE_ONLY = new Set();
// Hazards placed where the card was found (found = affect players and monsters).
const FOUND_HAZARDS = new Set(['flooded-out', 'flickering-lights', 'sinkhole', 'overgrown-brambles', 'consecrated-ash']);
// Traps laid by the player (only affect monsters): Equipment cards since 2026-12-03 (equipmentPlay.js fx.trap).
export const PLAYER_TRAPS = new Set(['coil-of-razor-wire', 'rusty-bear-trap', 'deadfall-trap', 'bonfire', 'summoning-circle']);
// A hazard's name and element: a trap Equipment card's (its Set skill's kind), or an Event card's.
const AREA_HAZARDS = { flood: 'Floodwater', 'live-wire': 'Live Wire', 'syn-tripwire': 'Tripwire' };   // (the Spring Snare's name comes from its card)
export function trapInfo(id) {
  if (AREA_HAZARDS[id]) return { name: AREA_HAZARDS[id], element: null };
  const eq = EQUIPMENT_BY_ID[id];
  if (eq) return { name: eq.name, element: eq.abilities.find((a) => a.fx?.trap)?.kind ?? null };
  return { name: EVENT_BY_ID[id]?.name ?? id, element: EVENT_BY_ID[id]?.element ?? null };
}

// From midnight on, cards built on the clock play their afterMidnight text.
export const pastMidnight = (state) => state.round + (state.clockShift ?? 0) > state.config.turnsToMidnight;
const AFTER_CHOICES = {
  'bumped-shelf': [['hide', 'Hide (the monster can’t target you this round; your turn ends)'], ['leave', 'Try to leave (flip 🪙: tails, attacked)']],
};
const freeDice = (state) => state.pool.map((d, n) => ({ d, n })).filter(({ d, n }) => !d.spent && !state.slots.includes(n) && !state.defSlots.includes(n));

export function choicesFor(id, state, pl) {
  // Hidden Passage, Peculiar Mirror: pick where the far end goes (an Investigation space).
  if ((id === 'hidden-passage' || id === 'peculiar-mirror') && state.pendingEvent?.cells) {
    return [{ value: 'place', label: id === 'hidden-passage' ? 'Choose where it comes out (an Investigation space within 10)' : 'Choose where its twin stands (any Investigation space)', ok: true, pick: state.pendingEvent.cells }];
  }
  if (id === 'hiding-spot') return [{ value: 'hide', label: 'Hide here now (up to 2 rounds)', ok: true }, { value: 'later', label: 'Leave it for later (anyone can use it, once)', ok: true }];
  const late = pastMidnight(state);
  if (late && AFTER_CHOICES[id]) return AFTER_CHOICES[id].map(([value, label]) => ({ value, label, ok: true }));
  if (late && id === 'message-cypher') return [{ value: 'use', label: 'Spend two rolled dice: trigger a weakness', ok: freeDice(state).length >= 2 && state.monsters.length > 0 }, { value: 'skip', label: 'Leave it', ok: true }];
  // Volunteer Firefighters: which survivor left behind they carry to the van.
  if (id === 'volunteer-firefighters' && state.pendingEvent?.cells) return [{ value: 'carry', label: 'Choose who they carry to the van (a survivor left behind)', ok: true, pick: state.pendingEvent.cells }];
  if (CHOICES[id]) {
    return CHOICES[id].filter(([value]) => !(value === 'hits' && blessed(state, pl)))
      .map(([value, label]) => ({ value, label: choiceLabel(id, value, label, state, pl), ok: choiceAllowed(id, value, state, pl) }));
  }
  if (OPTIONAL.has(id)) return [{ value: 'use', label: 'Use it', ok: true }, { value: 'skip', label: 'Leave it', ok: true }];
  return null;
}
function choiceAllowed(id, value, state, pl) {
  if (value === 'die') return true;
  const obols = pl.inventory.obolcraft.length;
  const deck = state.decks?.equipment?.length ?? 0;
  switch (id) {
    case 'injured-survivor': return obols >= injuredCost(state, pl);
    case 'wounded-deputy': case 'frightened-twins': return hasWhite(pl);
    case 'drunk-groundskeeper': return obols >= 1;
    case 'elderly-couple': return obols >= 3;
    case 'barricaded-shopkeeper': case 'doctor-on-call': return obols >= 2;
    case 'possessed-neighbour': return value === 'hits' || blessed(state, pl) || pl.inventory.equipment.some((e) => isHoly(e.id));
    case 'escaped-inmate': return pl.inventory.equipment.some((e) => isWeapon(e.id));
    default:
  }
  if (id === 'huddled-survivors' && value === 'live') return pl.white > 0 && pl.inventory.equipment.some((e) => isWeapon(e.id));
  if (id === 'shaken-nurse' && value === 'live') return pl.inventory.obolcraft.length >= 2;
  if (id === 'trapped-survivor' && value === 'live') return (state.decks?.equipment?.length ?? 0) > 0;
  return true;
}
const isWeapon = (id) => EQUIPMENT_BY_ID[id]?.abilities.some((a) => a.fx?.dmg !== undefined);

// --- clock -------------------------------------------------------------------------
// Move the clock by n turns (negative = back). Does nothing from midnight on.
export function shiftClock(state, n, ctx) {
  if (ctx.isMidnight(state)) { ctx.log(state, 'The clock has stopped: it does not move.'); return 0; }
  const min = 1 - state.round;                                // never before the start
  const max = state.config.turnsToMidnight + 1 - state.round;  // at most to midnight
  const was = state.clockShift ?? 0;
  state.clockShift = Math.max(min, Math.min(max, was + n));
  const moved = state.clockShift - was;
  if (moved) ctx.log(state, moved > 0 ? `The clock jumps forward ${moved === 1 ? 'a turn' : `${moved} turns`}.` : `The clock turns back ${-moved === 1 ? 'a turn' : `${-moved} turns`}.`);
  return moved;
}

// --- drawing and resolving ---------------------------------------------------------------
// Resolve a drawn Event card (Mindsets and Globals are handled by the caller).
export function resolveEvent(state, board, id, cell, ctx, events) {
  witnessed(state, id, events.findLast((e) => e.type === 'card' && e.id === id), () => drawn(state, board, id, cell, ctx, events));
}
// What came of a plain Event, for its scene (play/townSights.js): put on `event`, the card or the answer that set it off.
function witnessed(state, id, event, run) {
  if (!event || EVENT_BY_ID[id]?.category !== 'event') { run(); return; }
  const was = new Map((state.rescues ?? []).map((r) => [r.id, { status: r.status, cell: r.cell }])), cars = state.safePoints?.length ?? 0, die = state.survivors?.die ?? 0;
  run();
  const safe = (state.rescues ?? []).filter((r) => r.status === 'safe'), saved = safe.filter((r) => was.has(r.id) && was.get(r.id).status !== 'safe').map((r) => ({ name: r.name, model: r.model ?? null, cell: was.get(r.id).cell }));
  const late = pastMidnight(state);
  event.out = { late, saved, die: Math.min(3, die), live: Math.min(3, state.survivors?.live ?? 0), teller: safe.at(-1)?.model ?? null, escorts: (state.rescues ?? []).filter((r) => r.status === 'following').length,
    came: id === 'police-cruiser' ? (state.safePoints?.length ?? 0) > cars : id !== 'police-patrol' || !late || saved.length > 0 || die === 0, ask: state.pendingEvent?.id === id };
}
function drawn(state, board, id, cell, ctx, events) {
  const pl = ctx.curPlayer(state);
  if (id === PORTRAIT_CURSE) {
    const out = killPlayer(state, pl, { log: ctx.log, text: `${pl.name} draws the Haunted Portrait's curse` });
    events.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: 'S', amount: 0, defense: 0, source: 'The Haunted Portrait', outcome: out });
    return;
  }
  const card = EVENT_BY_ID[id];
  if (!card || card.category === 'global') return;
  if (TABLE_ONLY.has(id)) { ctx.log(state, `(${card.name}: play this one at the table for now.)`); return; }
  // The travel cards (travel.js).
  if (id === 'hidden-passage' || id === 'peculiar-mirror') {
    const cells = farEndCells(state, board, id, cell);
    if (!cells.length) { ctx.log(state, `${card.name}: there's no Investigation space for the other end${id === 'hidden-passage' ? ' within 10 spaces' : ''}, so nothing comes of it.`); return; }
    state.pendingEvent = { id, seat: state.cur, cell, cells };
    return;
  }
  if (id === 'decrepit-truck') { placeTruck(state, board, pl, ctx, events); return; }
  if (id === 'hiding-spot') placeHidingSpot(state, board, cell, ctx, events);
  // Volunteer Firefighters: the drawer picks one of the survivors left behind (none: nothing; one: no need to ask).
  if (id === 'volunteer-firefighters') {
    const left = leftBehind(state);
    if (!left.length) { ctx.log(state, `${card.name}: no one has been left behind for them to carry.`); return; }
    if (left.length === 1) { saveLeft(state, left[0], `The volunteer firefighters carry ${left[0].name} to the van`, ctx, events); return; }
    state.pendingEvent = { id, seat: state.cur, cell, cells: [...new Set(left.map((r) => r.cell))] };
    return;
  }
  // A survivor: met (and read by the finder's Sleuthing) before the choice (rescue.js).
  if (SURVIVOR_CARDS.has(id)) meetSurvivor(state, pl, id, cell, ctx, events, ctx.sleuthing?.(state, pl));
  if (choicesFor(id, state, pl)) {
    state.pendingEvent = { id, seat: state.cur, cell };
    return;
  }
  runEvent(state, board, id, null, cell, ctx, events);
}

// The answer to a pending event.
export function answerEvent(state, board, action, ctx, events) {
  const pe = state.pendingEvent;
  if (!pe) return 'no event to answer';
  const pl = ctx.curPlayer(state);
  const opts = choicesFor(pe.id, state, pl);
  const pick = opts?.find((o) => o.value === action.choice);
  if (!pick) return 'choose one of the options';
  if (!pick.ok) return 'that option is not available';
  if (pick.pick && !pick.pick.includes(action.cell)) return 'choose one of the marked spaces';
  state.pendingEvent = null;
  // What was chosen and what came of it, for the screen: the coin, the Obol lost, whether the clock moved, what the tape showed.
  const answer = { type: 'eventAnswer', id: pe.id, seat: pe.seat, cell: pe.cell, choice: action.choice, late: pastMidnight(state) };
  const first = events.push(answer), shift = state.clockShift ?? 0;
  if (action.cell !== undefined) answer.to = action.cell;
  const had = new Set(pl.inventory.equipment);
  witnessed(state, pe.id, answer, () => runEvent(state, board, pe.id, action.choice, pe.cell, ctx, events, action));
  if (SURVIVOR_CARDS.has(pe.id)) answer.gave = [...had].filter((e) => !pl.inventory.equipment.includes(e)).map((e) => ({ id: e.id, label: e.label }));   // (what it cost them)
  if (SURVIVOR_CARDS.has(pe.id) && action.choice === 'live') answer.got = pl.inventory.equipment.filter((e) => !had.has(e)).map((e) => ({ id: e.id, label: e.label }));   // (what they gave)
  const coin = events.slice(first).find((e) => e.type === 'coin');
  if (pe.id === 'ominous-vhs' && action.choice !== 'skip') {
    const cells = events.slice(first).find((e) => e.type === 'exposed')?.cells ?? [];
    Object.assign(answer, { exposed: cells.length, attacks: events.slice(first).find((e) => e.type === 'exposed')?.attacks ?? 0 });
  }
  if (coin) Object.assign(answer, { heads: coin.heads, lost: coin.lost ?? null, moved: (state.clockShift ?? 0) !== shift });
  return null;
}

function hit(state, board, pl, type, ctx, events, source, mod = 0) {
  const amount = Math.max(0, 1 + ctx.randInt(state, 6) + mod);
  return applyDamage(state, board, pl, type, amount, { log: ctx.log, source }, events);
}

function runEvent(state, board, id, choice, cell, ctx, events, action = {}) {
  const pl = ctx.curPlayer(state);
  const card = EVENT_BY_ID[id];
  const src = card.name;
  // Survivors (rescue.js): Die leaves them behind (a Die now); Live pays the cost, gives the benefit, and they follow.
  const follow = () => rescue(state, board, pl, id, cell, ctx, events, ctx.unlocked?.(state, board));
  if (SURVIVOR_CARDS.has(id) && choice === 'die') { abandon(state, id, cell, ctx, events); return; }
  if (choice === 'skip') { ctx.log(state, `${pl.name} leaves the ${src} alone.`); return; }
  if (choice === 'place') { placeLink(state, board, id, cell, action.cell, ctx, events); return; }
  if (id === 'hiding-spot') {
    if (choice === 'hide' && !hide(state, board, pl, ctx, events)) { state.steps = 0; state.endTurnNow = true; }
    else ctx.log(state, `${pl.name} leaves the hiding spot for later.`);
    return;
  }
  if (pastMidnight(state) && card.afterMidnight && afterMidnight(state, board, id, choice, cell, pl, ctx, events)) return;
  if (choice === 'carry') {
    const r = leftBehind(state).find((x) => x.cell === action.cell);
    if (r) saveLeft(state, r, `The volunteer firefighters carry ${r.name} to the van`, ctx, events);
    return;
  }
  // Survivors, second round: pay, get the benefit, then they follow (rescue.js SURVIVOR_SPEC: their twists in tow).
  if (SURVIVOR_CARDS.has(id) && (choice === 'live' || choice === 'hits') && survivorLive(state, board, id, choice, cell, pl, ctx, events, follow, action)) return;
  switch (id) {
    case 'roof-collapse': {
      const k = nearestDoor(board, cell, state);
      if (k) { blockDoor(state, k); ctx.log(state, `${src}: the nearest door is blocked.`); events.push({ type: 'doors' }); }
      if (choice === 'pass' && k) {
        hit(state, board, pl, 'P', ctx, events, src);
        state.doorPass = { edge: k, seat: pl.seat, turn: state.turn };
        ctx.log(state, `${pl.name} can force through it this turn.`);
      }
      break;
    }
    case 'police-patrol': {
      const died = (state.survivors?.die ?? 0) > 0;
      ctx.log(state, `${src}: ${died ? 'survivors have died, and the questions take time' : 'the patrol slows everyone down'}.`);
      shiftClock(state, died ? 2 : 1, ctx);
      break;
    }
    case 'enigmatic-hourglass': {
      const heads = ctx.randInt(state, 2) === 0;
      events.push({ type: 'coin', heads });
      if (heads) { ctx.log(state, `${src}: heads.`); shiftClock(state, -1, ctx); } else {
        const bag = pl.inventory.obolcraft;
        if (bag.length) { const [o] = bag.splice(ctx.randInt(state, bag.length), 1); events.at(-1).lost = o.type; ctx.log(state, `${src}: tails. ${pl.name} loses an ${o.type} Obol.`); } else ctx.log(state, `${src}: tails, but ${pl.name} has no Obols to lose.`);
      }
      break;
    }
    case 'spirit-board':
      ctx.revealEvidence(state, board, cell);
      hit(state, board, pl, 'S', ctx, events, src);
      break;
    case 'fall-through':
      exhaust(state, pl, 'defense', ctx, events);
      ctx.log(state, `${src}: ${pl.name} falls through and investigates twice.`);
      ctx.investigateAgain(state, board, cell, events);
      ctx.investigateAgain(state, board, cell, events);
      break;
    case 'bumped-shelf':
      if (choice === 'hide') { ctx.log(state, `${pl.name} hides.`); shiftClock(state, 1, ctx); } else {
        const heads = ctx.randInt(state, 2) === 0;
        events.push({ type: 'coin', heads });
        ctx.log(state, `${pl.name} tries to leave: ${heads ? 'heads, they slip away' : 'tails'}.`);
        if (!heads) ctx.attack(state, board, cell, events);
      }
      break;
    case 'ominous-vhs': {
      const spots = exposeSpots(state, board, pl, 3, ctx);
      const attacks = spots.filter((s) => s.type === 'attack').length;
      ctx.log(state, `${src}: ${spots.length ? spots.map((s) => `${s.label} holds ${s.type ? `an ${s.type} Obol` : 'nothing'}`).join(', ') : 'no spots left to expose'}.`);
      events.push({ type: 'exposed', cells: spots.map((s) => s.cell), attacks });
      for (let k = 0; k < attacks; k++) hit(state, board, pl, 'M', ctx, events, src);
      break;
    }
    case 'tarot-cards': {
      ctx.log(state, `${src}: ${pl.name} lives through three events, then reveals an Evidence card.`);
      state.eventQueue = [...(state.eventQueue ?? []), 'tarot-1', 'tarot-2', 'tarot-3', 'tarot-reveal'];
      break;
    }
    case 'injured-survivor':
      if (choice === 'live') {
        const paid = pl.inventory.obolcraft.splice(0, injuredCost(state, pl));
        ctx.log(state, `${pl.name} pays ${paid.length} Obols (${paid.map((o) => o.type).join(', ')})${paid.length < 3 ? ': Alchemy patches them up for less' : ''}.`);
        const spots = exposeSpots(state, board, pl, 2, ctx);
        ctx.log(state, spots.length ? `Exposed: ${spots.map((s) => `${s.label} holds ${s.type ? `an ${s.type} Obol` : 'nothing'}`).join(', ')}.` : 'No spots left to expose.');
        events.push({ type: 'exposed', cells: spots.map((s) => s.cell) });
        follow();
      }
      break;
    case 'huddled-survivors':
      if (choice === 'live') {
        const k = Number.isInteger(action.item) && isWeapon(pl.inventory.equipment[action.item]?.id) ? action.item : pl.inventory.equipment.findIndex((e) => isWeapon(e.id));
        const [gone] = pl.inventory.equipment.splice(k, 1);
        pl.white--;
        ctx.log(state, `${pl.name} gives up the ${EQUIPMENT_BY_ID[gone.id].name} and a white die, and investigates twice.`);
        ctx.investigateAgain(state, board, cell, events);
        ctx.investigateAgain(state, board, cell, events);
        if (!pl.dead) follow();   // the benefit first, then they follow (designer, 2026-12-04)
      }
      break;
    case 'insane-survivor':
      // Calming them costs a Physical hit first; then they follow.
      if (choice === 'live') { hit(state, board, pl, 'P', ctx, events, src, medic(state, pl) ? -2 : 0); ctx.revealEvidence(state, board, cell); if (!pl.dead) follow(); }
      break;
    case 'haunted-portrait': {
      pl.injuries = { P: 0, M: 0, S: 0 };
      state.decks.events.push(PORTRAIT_CURSE);
      const d = state.decks.events;
      for (let i = d.length - 1; i > 0; i--) { const j = ctx.randInt(state, i + 1); [d[i], d[j]] = [d[j], d[i]]; }
      ctx.log(state, `${src}: ${pl.name}'s injuries are gone. Something is shuffled into the Event deck; whoever draws it dies.`);
      break;
    }
    case 'nailed-shut': {
      // A breached doorway has no door left to nail.
      const doors = buildingDoors(board, nearestIndoor(board, cell)).filter((k) => blockDoor(state, k));
      ctx.log(state, `${src}: ${doors.length} door${doors.length === 1 ? '' : 's'} in the building ${doors.length === 1 ? 'is' : 'are'} blocked.`);
      events.push({ type: 'doors' });
      break;
    }
    case 'message-cypher':
      shiftClock(state, 2, ctx);
      ctx.revealEvidence(state, board, cell);
      break;
    case 'wooden-boards': {
      shiftClock(state, 1, ctx);
      const b = nearestIndoor(board, cell);
      const spots = [cell, ...buildingCells(board, b).filter((i) => i !== cell && board.grid.cells[i].marker === 'investigation' && board.grid.cells[i].walkable)];
      ctx.log(state, `${src}: ${pl.name} searches ${spots.length === 1 ? 'this space again' : `${spots.length} spaces in the building`}, ignoring attacks.`);
      state.flags = { ...(state.flags ?? {}), ignoreAttack: true };
      for (const i of spots) ctx.investigateAgain(state, board, i, events);
      state.flags.ignoreAttack = false;
      break;
    }
    case 'distant-gunshots':
      state.flags = { ...(state.flags ?? {}), negateAttackCards: state.round };
      ctx.log(state, `${src}: for the rest of this turn the team negates Attack cards.`);
      break;
    case 'distant-screams':
      // The −2 holds only while no survivor has Died (designer, 2026-12-04).
      for (const p of alive(state)) hit(state, board, p, 'M', ctx, events, src, (state.survivors?.die ?? 0) > 0 ? 0 : -2);
      state.flags = { ...(state.flags ?? {}), avoidAttacks: state.round };
      ctx.log(state, `${src}: attacks are avoided for the rest of this turn.`);
      break;
    case 'lockdown':
      state.lockdown = { seat: pl.seat, turn: state.turn };
      ctx.log(state, `${src}: every door on the map is locked until ${pl.name}'s next turn. Touch any Key space to open every door for good.`);
      events.push({ type: 'doors' });
      break;
    case 'trapped-survivor':
      if (choice === 'live') {
        const got = ctx.drawEquipment(state, pl, src);
        ctx.log(state, `${pl.name} digs the survivor out${got ? `; they hand over a ${got.name}` : ''}. That's the turn.`);
        state.steps = 0; state.endTurnNow = true;
        follow();
      }
      break;
    case 'shaken-nurse':
      if (choice === 'live') {
        pl.inventory.obolcraft.splice(0, 2);
        const healed = [];
        for (const p of alive(state)) {
          if (cellRange(board.grid, pl.pos, p.pos) > 3) continue;
          const worst = ['P', 'M', 'S'].filter((t) => (p.injuries?.[t] ?? 0) > 0).sort((a, b) => p.injuries[b] - p.injuries[a])[0];
          if (worst) { p.injuries[worst]--; healed.push(p.name); }
        }
        ctx.log(state, `${pl.name} gives the nurse 2 Obols. ${healed.length ? `She patches up ${healed.join(', ')}.` : 'No one near needs patching up.'}`);
        follow();
      }
      break;
    case 'grateful-townsfolk': {
      const n = Math.min(3, state.survivors?.live ?? 0);
      const kinds = ['attack', 'event', 'equipment', 'evidence'];
      for (let k = 0; k < n; k++) pl.inventory.obolcraft.push({ type: kinds[ctx.randInt(state, kinds.length)], at: src, turn: state.round });
      ctx.log(state, n ? `${src}: the ${n === 1 ? 'survivor' : `${n} survivors`} you saved bring ${pl.name} ${n} Obol${n === 1 ? '' : 's'}.` : `${src}: no one you saved is out there to help.`);
      break;
    }
    case 'survivors-guilt': {
      const more = Math.min(3, state.survivors?.die ?? 0);
      ctx.log(state, `${src}: ${pl.name} takes ${1 + more} Mental hit${more ? 's' : ''}${more ? ` (${more} for the dead)` : ''}.`);
      for (let k = 0; k <= more && !pl.dead; k++) hit(state, board, pl, 'M', ctx, events, src);
      break;
    }
    case 'survivors-testimony':
      if ((state.survivors?.live ?? 0) > 0) { ctx.log(state, `${src}: a survivor tells what they saw.`); ctx.revealEvidence(state, board, cell); }
      else ctx.log(state, `${src}: no survivor is left to tell what they saw.`);
      break;
    case 'safe-house': makeSafeHouse(state, board, cell, ctx, events); break;
    case 'police-cruiser': parkCruiser(state, board, pl, ctx, events); break;
    case 'rescue-helicopter': {
      // Before midnight it's only a patrol.
      const died = (state.survivors?.die ?? 0) > 0;
      ctx.log(state, `${src}: too early, it's only a patrol${died ? ', and survivors have died: the questions take time' : ''}.`);
      shiftClock(state, died ? 2 : 1, ctx);
      break;
    }
    case 'guardian-angel':
      state.guardianAngel = (state.guardianAngel ?? 0) + 1;
      ctx.log(state, `${src}: the next hit that would kill a survivor in tow doesn't.`);
      break;
    case 'adrenaline': {
      const esc = alive(state).filter((p) => inTow(state, p).length);
      for (const p of esc) {
        const v = 1 + ctx.randInt(state, 6);
        (p.bonusDefense ??= []).push({ type: null, v, round: state.round, label: 'Adrenaline' });
        ctx.log(state, `${src}: ${p.name} rolls a ${v} and adds it to their defense this round.`);
      }
      if (!esc.length) ctx.log(state, `${src}: no one is escorting a survivor.`);
      break;
    }
    case 'chalk-scrawled-narrative': {
      const m = state.mystery;
      if (m) for (let n = 0; n < m.deck.length; n++) if (!m.flipped.includes(n)) ctx.flipEvidence(state, board, n, cell, events);
      ctx.log(state, `${src}: every piece of evidence is revealed, and the night lurches to its last turn before midnight.`);
      state.clockShift = Math.max(state.clockShift ?? 0, state.config.turnsToMidnight - state.round);
      state.endTurnNow = true;
      break;
    }
    default:
      if (FOUND_HAZARDS.has(id) || PLAYER_TRAPS.has(id)) {
        const by = PLAYER_TRAPS.has(id) ? 'player' : 'found';
        (state.hazards ??= []).push({ id, cell, by, seat: pl.seat, waitFor: by === 'found' ? pl.seat : null, used: false });
        ctx.log(state, `${src} ${by === 'player' ? 'is set' : 'appears'} at ${ctx.label(board, cell)}${by === 'player' ? ' (it only affects monsters)' : ''}.`);
        events.push({ type: 'hazard', id, cell, by });
      }
  }
}

// The second round of Survivor cards (designer, 2026-12-04): the cost, the benefit, then they follow (or, the
// Shopkeeper, stay). Returns true if handled.
function survivorLive(state, board, id, choice, cell, pl, ctx, events, follow, action) {
  const src = EVENT_BY_ID[id].name;
  const pay = (n) => { const paid = pl.inventory.obolcraft.splice(0, n); ctx.log(state, `${pl.name} pays ${n} Obol${n === 1 ? '' : 's'} (${paid.map((o) => o.type).join(', ')}).`); };
  const alive_ = () => !pl.dead && !pl.dying;
  switch (id) {
    case 'lost-child': {
      state.steps = 0;
      const spots = exposeSpots(state, board, pl, 2, ctx);
      ctx.log(state, `${pl.name} stops for the child. ${spots.length ? `They point out: ${spots.map((s) => `${s.label} holds ${s.type ? `an ${s.type} Obol` : 'nothing'}`).join(', ')}.` : 'Nothing left to point out.'}`);
      events.push({ type: 'exposed', cells: spots.map((s) => s.cell) });
      follow();
      return true;
    }
    case 'wounded-deputy': {
      payWhite(state, pl, ctx, events, 'bandage the deputy');
      const got = drawUntil(state, pl, isGun, ctx, src);
      ctx.log(state, got ? `The deputy hands ${pl.name} his ${got.name}.` : 'The deputy has nothing left to hand over.');
      follow();
      return true;
    }
    case 'drunk-groundskeeper': {
      pay(1);
      const n = ctx.giveKey?.(state, board, pl);
      ctx.log(state, n === null || n === undefined ? 'His key ring fits nothing still locked.' : `His key ring opens a building nearby (${n} door${n === 1 ? '' : 's'} unlocked for everyone).`);
      follow();
      return true;
    }
    case 'priest-at-the-altar': {
      if (!blessed(state, pl)) hit(state, board, pl, 'S', ctx, events, src);
      else ctx.log(state, `${pl.name}'s faith keeps the thing that clings to the priest at bay.`);
      if (!alive_()) return true;
      const got = drawUntil(state, pl, isHoly, ctx, src);
      ctx.log(state, got ? `The priest blesses ${pl.name}: a ${got.name}.` : 'The priest has no blessing left to give.');
      follow();
      return true;
    }
    case 'ranting-prophet': {
      hit(state, board, pl, 'M', ctx, events, src);
      if (!alive_()) return true;
      if (!ruleOutSuspects(state, 2, ctx, events, `${src}: his visions`).length) ctx.log(state, 'His visions tell the team nothing new.');
      follow();
      return true;
    }
    case 'elderly-couple': {
      pay(3);
      const got = [ctx.drawEquipment(state, pl, src), ctx.drawEquipment(state, pl, src)].filter(Boolean);
      ctx.log(state, got.length ? `They pay ${pl.name} back: ${got.map((c) => c.name).join(' and ')}.` : 'They have nothing left to give.');
      follow();
      return true;
    }
    case 'night-shift-mechanic':
      placeTruck(state, board, pl, ctx, events);
      state.steps = 0; state.endTurnNow = true;
      follow();
      return true;
    case 'barricaded-shopkeeper':
      pay(2);
      shelter(state, board, cell, ctx, events);
      return true;
    case 'doctor-on-call': {
      pay(2);
      const tiers = (p) => ['P', 'M', 'S'].reduce((a, t) => a + (p.injuries?.[t] ?? 0), 0);
      const who = alive(state).filter((p) => cellRange(board.grid, pl.pos, p.pos) <= 3 && tiers(p) > 0).sort((a, b) => tiers(b) - tiers(a))[0];
      if (who) { for (const t of ['P', 'M', 'S']) if ((who.injuries?.[t] ?? 0) > 0) who.injuries[t]--; ctx.log(state, `The doctor treats ${who.name}: 1 tier healed on every track.`); }
      else ctx.log(state, 'No one near needs the doctor yet.');
      follow();
      return true;
    }
    case 'possessed-neighbour': {
      if (blessed(state, pl)) ctx.log(state, `${pl.name}'s faith holds the thing inside him still.`);
      else if (choice === 'hits') { hit(state, board, pl, 'S', ctx, events, src); if (alive_()) hit(state, board, pl, 'S', ctx, events, src); }
      else {
        const k = Number.isInteger(action.item) && isHoly(pl.inventory.equipment[action.item]?.id) ? action.item : pl.inventory.equipment.findIndex((e) => isHoly(e.id));
        const [gone] = pl.inventory.equipment.splice(k, 1);
        ctx.log(state, `${pl.name} gives up the ${EQUIPMENT_BY_ID[gone.id].name} to quiet it.`);
      }
      if (!alive_()) return true;
      ctx.revealEvidence(state, board, cell);
      follow();
      return true;
    }
    case 'frightened-twins': {
      payWhite(state, pl, ctx, events, 'coax the twins out');
      // The shortcut: the farthest Investigation space within 10 not yet searched.
      const far = farEndCells(state, board, 'hidden-passage', cell).filter((i) => !state.used.includes(i))
        .sort((a, b) => cellRange(board.grid, cell, b) - cellRange(board.grid, cell, a))[0];
      if (far !== undefined) placeLink(state, board, 'hidden-passage', cell, far, ctx, events);
      else ctx.log(state, 'The shortcut they know leads nowhere useful.');
      follow();
      return true;
    }
    case 'sleepwalker':
      follow();
      return true;
    case 'escaped-inmate': {
      const k = Number.isInteger(action.item) && isWeapon(pl.inventory.equipment[action.item]?.id) ? action.item : pl.inventory.equipment.findIndex((e) => isWeapon(e.id));
      const [gone] = pl.inventory.equipment.splice(k, 1);
      ctx.log(state, `${pl.name} hands the inmate the ${EQUIPMENT_BY_ID[gone.id].name}.`);
      follow();
      return true;
    }
    default:
      return false;
  }
}
// The Wounded Deputy and the Frightened Twins cost a white die, never a black one (designer, 2026-12-04): the
// strongest white die committed to defense, or else one from the white reserve.
export const hasWhite = (pl) => (pl.defense ?? []).some((d) => d.kind === 'white') || (pl.white ?? 0) > 0;
function payWhite(state, pl, ctx, events, why) {
  const whites = (pl.defense ?? []).map((d, k) => ({ d, k })).filter(({ d }) => d.kind === 'white');
  if (whites.length) {
    const { d, k } = whites.sort((a, b) => b.d.v - a.d.v)[0];
    pl.defense.splice(k, 1);
    ctx.log(state, `${pl.name} gives up a white defense die (${d.v}) to ${why}.`);
    events.push({ type: 'exhausted', seat: pl.seat, dice: [{ ...d }], what: 'defense' });
    return;
  }
  pl.white--;
  ctx.log(state, `${pl.name} gives up a white die from the reserve to ${why} (${pl.white} left).`);
}

// Draw from the Equipment deck until a card that fits (the rest go back, shuffled). The card goes to `pl`.
function drawUntil(state, pl, fits, ctx, from) {
  const deck = state.decks?.equipment ?? [];
  const k = deck.findLastIndex((cid) => fits(cid));   // (the top is last)
  if (k < 0) return null;
  const [cid] = deck.splice(k, 1);
  for (let i = deck.length - 1; i > 0; i--) { const j = ctx.randInt(state, i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const card = EQUIPMENT_BY_ID[cid];
  pl.inventory.equipment.push(noteFound(state, { id: cid, label: card.name, from }));
  return card;
}

// Queued follow-ups (Tarot Cards). Returns true if something was started.
export function runQueue(state, board, ctx, events) {
  while (state.eventQueue?.length && !state.pendingEvent && !state.mystery?.pendingReveal) {
    const next = state.eventQueue.shift();
    if (next === 'tarot-reveal') { ctx.revealEvidence(state, board, ctx.curPlayer(state).pos); continue; }
    // A Tarot event: collect an Event Obol if the bag has one, then draw.
    const pl = ctx.curPlayer(state);
    const k = state.bag.indexOf('event');
    if (k >= 0) { state.bag.splice(k, 1); pl.inventory.obolcraft.push({ type: 'event', at: 'Tarot Cards', turn: state.round }); }
    const first = events.length;
    ctx.drawEvent(state, board, pl.pos, events);
    for (const e of events.slice(first)) if (e.type === 'card') e.tarot = true;    // (for the screen: its scene is the short one)
  }
}

// --- the map -------------------------------------------------------------------------
// The door override for movement: blocked doors are walls; during Lockdown
// every door is locked; after a Key in Lockdown every door is open.
export function doorOverride(state) {
  const doors = state.doors ?? {};
  const lock = state.lockdown;
  const pass = state.doorPass?.turn === state.turn && state.doorPass.seat === state.cur ? state.doorPass.edge : null;
  if (!Object.keys(doors).length && !lock && !state.allDoorsOpen && !pass) return undefined;
  return (k, t) => {
    if (!t || t === 'wall' || t === 'window' || t === 'boardedWindow') return t;
    if (k === pass) return 'door';
    if (doors[k] === 'breached') return 'door';   // an open doorway for good, Lockdown or not
    if (doors[k] === 'blocked') return 'wall';
    if (state.allDoorsOpen || doors[k] === 'open') return 'door';
    if (lock) return 'lockedDoor';
    return t;
  };
}
// Lockdown ends when the discovering player's turn comes round again.
export function startOfTurn(state, ctx) {
  if (state.lockdown && state.lockdown.seat === state.cur && state.turn > state.lockdown.turn) {
    state.lockdown = null;
    ctx.log(state, 'The Lockdown lifts.');
  }
  for (const h of state.hazards ?? []) if (h.waitFor !== null && state.players[h.waitFor]?.pos !== h.cell) h.waitFor = null;
}
// A player touches a Key during Lockdown: every door opens for good.
export function keyTouched(state, ctx) {
  if (!state.lockdown) return;
  state.lockdown = null;
  state.allDoorsOpen = true;
  ctx.log(state, 'The Key breaks the Lockdown: every door on the map is unlocked for good.');
}

// Movement cost of entering a cell for a player: Sinkhole 5, Flooded Out ×2
// (within 1), Overgrown Brambles: entering ends your movement.
export function playerStepCost(state, board, i, seat) {
  let cost = 1;
  for (const h of state.hazards ?? []) {
    if (h.by !== 'found' || h.used || h.waitFor === seat) continue;
    if (h.id === 'sinkhole' && h.cell === i) cost = Math.max(cost, 5);
    if (h.id === 'flooded-out' && !(h.until !== undefined && state.round >= h.until) && cellRange(board.grid, h.cell, i) <= (h.r ?? 1)) cost = Math.max(cost, 2);   // (La Llorona's: r 0, until)
    if (h.id === 'overgrown-brambles' && h.cell === i) cost = Infinity;
  }
  // The Corrupted Yaksha (yaksha.js): its grove, living or dead, is 2 movement a space; Rooted doubles it all.
  if (roughGround(state, i)) cost = Math.max(cost, 2);
  if (rootedNow(state, state.players[seat])) cost *= 2;
  return cost;
}
// A player enters a cell: Consecrated Ash heals Spiritual injuries.
export function playerEnters(state, pl, i, ctx) {
  for (const h of state.hazards ?? []) {
    if (h.cell !== i || h.used || h.waitFor === pl.seat) continue;
    if (h.id === 'consecrated-ash' && (pl.injuries?.S ?? 0) > 0) {
      pl.injuries.S--;
      ctx.log(state, `The Consecrated Ash eases ${pl.name}'s Spiritual injury.`);
    }
  }
}
// Flickering Lights: Physical damage near it ignores the lowest defense die.
export function flickeringNear(state, board, pl) {
  return (state.hazards ?? []).some((h) => h.id === 'flickering-lights' && h.waitFor !== pl.seat && cellRange(board.grid, h.cell, pl.pos) <= 4);
}

// A monster steps onto a cell. Returns { stop, cut } (stop moving; lose
// `cut` more steps), after applying the trap's effect.
// `reach`: not a step but a melee Attack into space i (designer, 2026-12-03): the player's traps there go off
// (Floodwater excepted; the hazards found on the map only catch what walks in).
export function monsterEnters(state, board, monster, i, ctx, events, hurt, { reach = false } = {}) {
  const card = MONSTER_BY_ID[monster.kind];
  const traits = card?.traits ?? [];
  const corporeal = traits.includes('Corporeal');
  let stop = false, cut = 0;
  // Flooded Out (designer, 2026-12-04): every space within 1 costs a monster double, as it does a player (one step
  // lost per flooded space entered), unless it floats; a water dweller (Drag Marks to the Water) is at home there (monsterTurn.js
  // planMovement: 1 space further).
  if (!reach && inFlood(state, board, i) && !floats(monster.kind) && !wetTrail(monster.kind)) {
    cut += 1;
    if (!(monster.waded ??= []).includes(state.round)) { monster.waded.push(state.round); ctx.log(state, `The ${card.name} wades through the floodwater.`); }
  }
  for (const h of state.hazards ?? []) {
    if (h.cell !== i || h.used) continue;
    if (reach && (h.by !== 'player' || h.id === 'flood')) continue;
    if (h.until !== undefined && state.round >= h.until) continue;   // (Floodwater, a Live Wire: run out)
    const name = trapInfo(h.id).name;
    const say = (t) => { ctx.log(state, `${name}: ${t}`); events.push({ type: 'trap', id: h.id, cell: i, monster: monster.id }); };
    switch (h.id) {
      case 'coil-of-razor-wire':
        if (!corporeal) break;
        h.used = true; cut += 5; say(`the ${card.name} is tangled (−5 movement).`); hurt(1, null); break;
      case 'rusty-bear-trap':
        if (!corporeal) break;
        h.used = true; stop = true;
        monster.immobileRounds = traits.includes('Fae') ? 2 : 1;
        monster.trap = { id: h.id, element: trapInfo(h.id).element };
        say(`the ${card.name} is caught, immobilized for ${monster.immobileRounds === 2 ? 'two turns' : 'a turn'}.`); break;
      case 'deadfall-trap':
        if (!corporeal) break;
        h.used = true; stop = true; monster.mods = { ...(monster.mods ?? {}), interrupted: true };
        say(`the ${card.name} is crushed and interrupted.`); hurt(1, null); break;
      case 'bonfire':
        say(`the ${card.name} walks through the fire.`); hurt(1, 'fire'); break;
      case 'consecrated-ash':
        if (traits.includes('Incorporeal') || traits.includes('Semi-Corporeal')) {
          h.used = true; stop = true; monster.immobileRounds = Math.max(monster.immobileRounds ?? 0, 1);
          monster.trap = { id: h.id, element: trapInfo(h.id).element };
          monster.mods = { ...(monster.mods ?? {}), interrupted: true };
          say(`the ${card.name} is stunned.`);
        }
        break;
      // Engineering (designer, 2026-12-03).
      case 'flood':
        if (traits.includes('Incorporeal')) break;
        cut += 2; break;
      case 'live-wire':
        if (traits.includes('Incorporeal')) break;
        stop = true; say(`the ${card.name} is shocked (${h.zap ?? 3}, through toughness) and stops.`);
        strikeMonster(state, board, monster, h.zap ?? 3, null, ctx, events); break;
      case 'tripwire-alarm':
        if (traits.includes('Incorporeal')) break;
        h.used = true;
        for (const p of state.players) if (!p.dead) p.tripwire = Math.max(p.tripwire ?? 0, h.dice ?? 4);
        say(`the ${card.name} trips it: on their next turn every investigator chooses the value of ${h.dice >= 99 ? 'all their dice' : `${h.dice ?? 4} of their dice`}.`); break;
      case 'spring-snare':
        // Hauled up until the end of its next turn: no moving, attacking or teleporting; toughness 2 lower.
        if (traits.includes('Incorporeal')) break;
        h.used = true; stop = true;
        monster.hoisted = { seat: h.seat };
        monster.mods = { ...(monster.mods ?? {}), interrupted: true };
        say(`the ${card.name} is hauled up off the ground until the end of its next turn (toughness −2).`); break;
      case 'sinkhole': cut += 4; say(`the ${card.name} wades through the sinkhole.`); break;
      case 'overgrown-brambles':
        // Holds a monster up once (its movement ends), and it tears them apart going through (designer, 2026-12-04).
        // An Incorporeal monster drifts through them.
        if (reach || traits.includes('Incorporeal')) break;
        h.used = true; stop = true;
        say(`the ${card.name} is held up in the ${thicket(h)} and tears them apart.`); break;
      default:
    }
  }
  // Synergies (synergies.js): a Tripwire, Overwatch, a sentry gun or shrine in its path.
  if (!reach) {
    const s = monsterStep(state, board, monster, i, hurt, ctx, events);
    stop ||= s.stop; cut += s.cut;
  }
  return { stop, cut };
}

// Summoning Circle: at the start of a round, a revealed Demonic monster is
// pulled to it and bound for two turns.
export function summon(state, ctx, events) {
  for (const h of state.hazards ?? []) {
    if (h.id !== 'summoning-circle' || h.used) continue;
    const m = state.monsters.find((x) => MONSTER_BY_ID[x.kind]?.traits.includes('Demon'));
    if (!m) continue;
    h.used = true;
    events.push({ type: 'monsterTeleport', id: m.id, from: m.pos, to: h.cell });
    m.pos = h.cell;
    m.immobileRounds = 2;
    m.trap = { id: h.id, element: trapInfo(h.id).element };
    ctx.log(state, `The Summoning Circle drags the ${MONSTER_BY_ID[m.kind].name} in and binds it for two turns.`);
  }
}

// --- Flooded Out and Overgrown Brambles (designer, 2026-12-04) --------------------------------------------------
// Monsters that float or fly over the water: the Incorporeal, and those marked `floats` on their card (the Banshee).
export const floats = (kind) => !!MONSTER_BY_ID[kind]?.floats || !!MONSTER_BY_ID[kind]?.traits?.includes('Incorporeal');
// Water dwellers: the monsters whose evidence is Drag Marks to the Water (code WT, the old Wet Trail's; 2026-12-17).
// They move 1 space further through a flood.
export const wetTrail = (kind) => !!MONSTER_BY_ID[kind]?.evidence?.observations?.includes('WT');
export function inFlood(state, board, i) {
  return (state.hazards ?? []).some((h) => h.id === 'flooded-out' && h.by === 'found' && !h.used && !(h.until !== undefined && state.round >= h.until) && cellRange(board.grid, h.cell, i) <= (h.r ?? 1));
}
// Brambles have health: Fire and bladed weapons cut them down (equipmentPlay.js: a target like a swarm).
export const BRAMBLE_HP = 6;
// Roots Grown Overnight is the same Hazard (mystery.js), by its own name.
export const thicket = (h) => (h?.roots ? 'roots' : 'brambles');
export const BLADED = new Set(['Chop', 'Slash', 'Rip', 'Snip']);   // the cutting skills (axes, machete, sabre, chainsaw, bolt cutters)
export const cutsBrambles = (a) => a.fx?.dmg !== undefined && (a.kind === 'fire' || BLADED.has(a.name));
export const bramblesAt = (state) => (state.hazards ?? []).filter((h) => h.id === 'overgrown-brambles' && !h.used);
export function hurtBrambles(state, h, dmg, ctx, events) {
  h.hp = Math.max(0, (h.hp ?? BRAMBLE_HP) - dmg);
  if (h.hp === 0) { h.used = true; events.push({ type: 'hazard', id: h.id, cell: h.cell, gone: true }); return `${dmg}: the ${thicket(h)} are cut down`; }
  return `${dmg}: the ${thicket(h)} are cut back (${h.hp}/${BRAMBLE_HP} left)`;
}

// --- helpers --------------------------------------------------------------------------
function exposeSpots(state, board, pl, n, ctx) {
  const used = new Set(state.used);
  const spots = [];
  board.grid.cells.forEach((c, i) => {
    if (c.marker === 'investigation' && c.walkable && !used.has(i) && state.exposed?.[i] === undefined) spots.push(i);
  });
  spots.sort((a, b) => cellRange(board.grid, pl.pos, a) - cellRange(board.grid, pl.pos, b));
  return spots.slice(0, n).map((cell) => {
    const type = state.bag.length ? state.bag.splice(ctx.randInt(state, state.bag.length), 1)[0] : null;
    (state.exposed ??= {})[cell] = type;
    return { cell, type, label: ctx.label(board, cell) };
  });
}
function nearestDoor(board, from, state) {
  const g = board.grid;
  const a = g.coords(from);
  let best = null, bd = Infinity;
  for (const [k, t] of g.edges) {
    if (!(t === 'door' || t === 'lockedDoor' || t.startsWith('oneWayDoor'))) continue;
    if (state?.doors?.[k] === 'breached') continue; // nothing left to block
    const [o, x, y] = [k[0], ...k.slice(1).split(',').map(Number)];
    const cx = o === 'v' ? x - 0.5 : x, cy = o === 'h' ? y - 0.5 : y;
    const d = Math.hypot(cx - a.x, cy - a.y);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}
export function nearestIndoor(board, from) {
  const g = board.grid;
  if (g.cells[from].area === 'indoor') return from;
  let best = -1, bd = Infinity;
  g.cells.forEach((c, i) => { if (c.area === 'indoor') { const d = cellRange(g, from, i); if (d < bd) { bd = d; best = i; } } });
  return best;
}
export function buildingCells(board, start) {
  const g = board.grid;
  if (start < 0) return [];
  const seen = new Set([start]);
  const q = [start];
  for (let n = 0; n < q.length; n++) {
    const { x, y } = g.coords(q[n]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      const j = g.index(x + dx, y + dy);
      if (!seen.has(j) && g.cells[j].area === 'indoor') { seen.add(j); q.push(j); }
    }
  }
  return [...seen];
}
export function buildingDoors(board, start) {
  const g = board.grid;
  const cells = new Set(buildingCells(board, start));
  const out = [];
  for (const [k, t] of g.edges) {
    if (!(t === 'door' || t === 'lockedDoor' || t.startsWith('oneWayDoor'))) continue;
    const [o, x, y] = [k[0], ...k.slice(1).split(',').map(Number)];
    const a = g.inBounds(x, y) ? g.index(x, y) : -1;
    const b = o === 'v' ? (g.inBounds(x - 1, y) ? g.index(x - 1, y) : -1) : (g.inBounds(x, y - 1) ? g.index(x, y - 1) : -1);
    if (cells.has(a) || cells.has(b)) out.push(k);
  }
  return out;
}

// The afterMidnight versions (cards/events.js). Returns true if handled.
function afterMidnight(state, board, id, choice, cell, pl, ctx, events) {
  const card = EVENT_BY_ID[id];
  const monster = state.monsters[0] ?? null;
  ctx.log(state, `${card.name}, after midnight: ${card.afterMidnight}`);
  switch (id) {
    case 'police-patrol': {
      // A survivor left behind within 5: the patrol takes them to safety instead (designer, 2026-12-04).
      const r = leftNear(state, board, pl.pos, 5)[0];
      if (r) { saveLeft(state, r, `The patrol finds ${r.name} and takes them to safety`, ctx, events); return true; }
    }
      if ((state.survivors?.die ?? 0) > 0) { ctx.log(state, 'Survivors have died: the patrol doesn’t come.'); return true; }
      for (const m of state.monsters) m.lure = { cell };
      ctx.log(state, `Sirens at ${ctx.label(board, cell)}: the monster's next move heads there.`);
      return true;
    case 'rescue-helicopter':
      airlift(state, board, pl, ctx, events);
      return true;
    case 'enigmatic-hourglass': {
      const heads = ctx.randInt(state, 2) === 0;
      events.push({ type: 'coin', heads });
      if (heads) {
        if (monster?.intents?.length) {
          const gone = monster.intents.shift();
          ctx.log(state, `Heads: the monster's ${gone.name} is cancelled.`);
        } else if (monster) { monster.cancelNext = true; ctx.log(state, "Heads: the monster's next action will be cancelled."); }
      } else {
        const bag = pl.inventory.obolcraft;
        if (bag.length) { const [o] = bag.splice(ctx.randInt(state, bag.length), 1); events.at(-1).lost = o.type; ctx.log(state, `Tails: ${pl.name} loses an ${o.type} Obol.`); } else ctx.log(state, `Tails, but ${pl.name} has no Obols to lose.`);
      }
      return true;
    }
    case 'bumped-shelf':
      if (choice !== 'hide') return false; // trying to leave is the same as before midnight
      pl.hiddenRound = state.round;
      state.endTurnNow = true;
      ctx.log(state, `${pl.name} hides: the monster can't target them this round.`);
      return true;
    case 'message-cypher': {
      const dice = freeDice(state).slice(0, 2);
      for (const { d } of dice) d.spent = true;
      ctx.log(state, `${pl.name} spends ${dice.map(({ d }) => d.v).join(' and ')}.`);
      if (monster) triggerWeakness(state, board, monster, 1, ctx, events);
      return true;
    }
    case 'wooden-boards':
      state.doorBan = { cell, round: state.round };
      state.endTurnNow = true;
      ctx.log(state, `${pl.name} boards up the doors: the monster can't use a door within 3 spaces of ${ctx.label(board, cell)} this round.`);
      events.push({ type: 'doors' });
      return true;
    case 'chalk-scrawled-narrative':
      if (monster) triggerWeakness(state, board, monster, 2, ctx, events);
      pl.skipTurns = (pl.skipTurns ?? 0) + 1;
      ctx.log(state, `${pl.name} will skip their next turn.`);
      return true;
    default:
      return false;
  }
}

// Wooden Boards (after midnight): may the monster cross the door on this edge?
export function monsterDoorBanned(state, board, from, to) {
  const ban = state.doorBan;
  if (!ban || ban.round !== state.round) return false;
  const g = board.grid;
  const a = g.coords(from), b = g.coords(to);
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return false;
  const k = a.x !== b.x ? `v${Math.max(a.x, b.x)},${a.y}` : `h${a.x},${Math.max(a.y, b.y)}`;
  const t = g.edges.get(k);
  if (!(t === 'door' || t === 'lockedDoor' || t?.startsWith('oneWayDoor'))) return false;
  return cellRange(g, ban.cell, from) <= 3 || cellRange(g, ban.cell, to) <= 3;
}
