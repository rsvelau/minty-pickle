// Which Equipment skills a player can use right now, and why not the others.
// The Skills menu lists these (Ready first: Use now, Almost, Not now,
// Automatic) and the dock's Skills icon counts the ones ready to use.
//
// skillStatus(state, board, pl) -> one entry per skill on each card carried:
//   { item, ability, name, card, status, why, action, manual }
//   status  'now'     every condition is met: `action` is a ready-made 'use'
//                     action (the dice that work, lowest first, and a target)
//           'almost'  one thing is missing that this turn could still fix
//                     (roll first, a free die, an Obol, a target in range)
//           'not'     not this turn (used up, someone else's turn, mid-move,
//                     no monster on the board, no door beside you)
//           'auto'    always on, or comes up by itself (Lunge, Sacrifice)
//   why     a short reason for anything but 'now'
//   manual  the effect is resolved at the table for now (✋): the check only
//           knows it can be paid for
//
// The final word is the rules' own: a candidate action is tried on a copy of
// the state with applyAction, so this never says "now" for something the
// game would refuse.
import { vowError, vowTarget, vowSum, vowWorth } from './vows.js';
import { signalBlocked, inTow, leftNear } from './rescue.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { checkRequirement } from './cards/requirements.js';
import { picksSpace } from './lights.js';
import { gradeBlocks, abilityReady, targetsFor, actionRoll, usedThisTurn, abilityAt, reloadedThisTurn, QUICK_RELOAD, reqFor, finishOpen, FINISH_AFTER } from './equipmentPlay.js';
import { applyAction } from './rules.js';
import { RANGE, cellRange, INJURY_TRACKS } from './cards/injuries.js';
import { doorsAround } from './doors.js';
import { cartBeside } from './ankou.js';
import { sealTarget, sealOf, sealWhere } from './facing.js';
import { pullable, kelpieHolding, lureOf } from './kelpie.js';
import { calmable, calmNeed } from './erlking.js';
import { coinError, coinNeed } from './nachzehrer.js';
import { wardError } from './hag.js';
import { drinkError } from './hidebehind.js';
import { breakerError } from './snuffer.js';
import { canRelightAtMemorial, memorialBeside, memorialsLive } from './objectives/verbs.js';
import { kappaBeside, mirrorDice } from './kappa.js';
import { golemBeside, eraseNeed, emetOf } from './golem.js';
import { brokenCoachBeside, pinNeed } from './deathCoach.js';
import { fixable, fixNeed } from './gremlin.js';
import { strangers, lookable, leadable, lookNeed } from './aswang.js';
import { canBurnHere, burnNeedFor } from './pishtaco.js';
import { canShutHere } from './sluagh.js';
import { cuttable, cutNeed } from './yaksha.js';
import { questionLive, answerOf, hasCandy, ANSWERS, ANSWER_KEYS, faithNeed } from './kuchisake.js';
import { HANDFULS } from './duppy.js';
import { hidingSpotAt, canBoard } from './travel.js';

const USE_PHASES = ['idle', 'slotting', 'choosing', 'asking'];
// Try an action on a copy of the state (the players' view, in the game). A rule
// that trips over something hidden from the players counts as allowed: the real
// game, which can see it, has the last word.
function tryOnCopy(state, board, action) {
  try { return applyAction(structuredClone(state), board, action); } catch { return { ok: true, events: [] }; }
}
const RANGE_WORD = { close: 'Close', mid: 'Mid', long: 'Long', self: 'Self', all: 'All' };

// Every way to pick k of the list (k is 1-3, the list a handful of dice).
function combos(list, k) {
  if (k === 0) return [[]];
  const out = [];
  const walk = (start, pick) => {
    if (pick.length === k) { out.push(pick); return; }
    for (let i = start; i < list.length; i++) walk(i + 1, [...pick, list[i]]);
  };
  walk(0, []);
  return out;
}

// `reserve`: a die kept back for Defense (autoDice.js reservedDie; -1: none). Skills use the other dice; one that can only be
// done with that die is still 'now', marked `guard` (the screen warns).
export function skillStatus(state, board, pl, { reserve = -1 } = {}) {
  if (!(reserve >= 0) || !pl) return statusList(state, board, pl);
  const all = statusList(state, board, pl);
  return statusList(state, board, pl, reserve).map((e, k) => (e.status !== 'now' && all[k]?.status === 'now' ? { ...all[k], guard: true } : e));
}
function statusList(state, board, pl, skip = -1) {
  const out = [];
  if (!pl) return out;
  const mine = state.players[state.cur] === pl;
  const free = (state.pool ?? []).map((d, n) => ({ ...d, n }))
    .filter((d) => !d.spent && d.n !== skip && !(state.defSlots ?? []).includes(d.n) && !(state.slots ?? []).includes(d.n));
  pl.inventory.equipment.forEach((item, i) => {
    const card = EQUIPMENT_BY_ID[item.id];
    if (!card) return;
    card.abilities.forEach((_, k) => {
      const a = abilityAt(item, k, { state, pl });   // the printed skill, its Reload while the gun is empty, or a Blueprint's Build
      const fx = a.fx ?? { manual: true };
      const e = { item: i, ability: k, name: a.name, a, card, status: 'not', why: '', action: null, manual: !!fx.manual };
      out.push(e);
      const set = (status, why = '') => { e.status = status; e.why = why; };
      if (fx.passive) return set('auto', `Always on while you carry the ${card.name}`);
      if (fx.sacrifice) return set('auto', 'Comes up by itself when someone would die');
      if (!abilityReady(item, k)) return set('not', 'Used up until refreshed');
      const low = gradeBlocks(state, pl, a);
      if (low) return set('not', low[0].toUpperCase() + low.slice(1));
      if (reloadedThisTurn(state, item, k) && !fx.reload) return set('not', `Reloaded: fires on your next turn (a ${a.quick === 5 ? "5 or 6" : QUICK_RELOAD} reloads at once)`);
      if (usedThisTurn(state, item, k) && !fx.reload && !fx.build) return set('not', 'Used this turn: once a turn per card');
      if (pl.dead) return set('not', `${pl.name} is dead`);
      if (!mine) return set('not', `On ${pl.name}’s turn`);
      if (state.phase === 'over') return set('not', 'The game is over');
      if (state.reactions?.length) return set('not', 'Answer the discard first');
      if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
      if (fx.lucky && state.lucky && state.luckyMax === undefined) return set('not', 'Lucky is already in play this turn');

      // Targets that can't turn up this turn.
      const targeted = fx.target === 'monster' || fx.target === 'ally' || fx.target === 'either' || fx.lure || fx.door || fx.trap || fx.flood || fx.wire || picksSpace(fx);
      const options = targeted ? targetsFor(state, board, pl, a) : [];
      if (targeted && !options.length) {
        if ((fx.target === 'monster' || fx.lure) && !state.monsters.length) return set('not', 'No monster on the board');
        if (fx.door && state.phase !== 'idle') return set('not', 'No door next to you');
      }

      // Healing with nothing to heal: not offered (it would only spend the dice).
      if (fx.heal && typeof fx.heal === 'object') {
        const kinds = Object.keys(fx.heal);
        const hurt = (p) => p && kinds.some((k) => (p.injuries?.[k] ?? 0) > 0);
        const what = kinds.map((k) => INJURY_TRACKS[k]?.label ?? k).join(' or ');
        if (fx.target === 'ally') {
          const keep = options.filter((o) => o.seat === undefined || hurt(state.players[o.seat]));
          if (!keep.length) return set('not', `No ${what} injury to heal`);
          options.splice(0, options.length, ...keep);
        } else if (!hurt(pl)) return set('not', `No ${what} injury to heal`);
      }

      // Survivors (rescue.js): the Flare Gun's Signal, the Megaphone's Call, the Stretcher.
      if (fx.signal) { const why = signalBlocked(state, board, pl); if (why) return set('not', why[0].toUpperCase() + why.slice(1)); }
      if (fx.strap && !inTow(state, pl).some((r) => !r.stretcher)) return set('not', 'No survivor with you to strap in');
      if (fx.call && !leftNear(state, board, pl.pos, fx.call).length) return set('not', `No one left behind within ${fx.call} spaces`);

      // Nothing rolled yet: dice skills wait for the roll.
      if (a.dice && state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs ${a.dice === 1 ? 'a die' : `${a.dice} dice`}${a.req ? ` [${a.req}]` : ''}`);

      // A monster immune to the skill's element: nothing would happen.
      if (a.kind && fx.target === 'monster') {
        const hurtable = options.filter((o) => !MONSTER_BY_ID[state.monsters.find((m) => m.id === o.monster)?.kind]?.immune.includes(a.kind));
        if (options.length && !hurtable.length) {
          const name = MONSTER_BY_ID[state.monsters.find((m) => m.id === options[0].monster)?.kind]?.name ?? 'monster';
          return set('not', `The ${name} is immune to ${DAMAGE_KINDS[a.kind]?.label ?? a.kind}`);
        }
        options.splice(0, options.length, ...hurtable);
      }

      if (targeted && !options.length) {
        if (fx.door) return set('not', 'No door next to you');
        const reach = RANGE_WORD[a.range] ?? 'Close';
        return set('almost', fx.target === 'monster' ? `No monster in ${reach} range` : `No one in ${reach} range`);
      }

      // Dice: the free ones that meet the requirement, lowest total first
      // (keeps the high dice for moving).
      let dice = [];
      let target = null;
      const tpay = (t) => (t.monster !== undefined ? { monster: t.monster } : t.swarm !== undefined ? { swarm: t.swarm } : t.bramble !== undefined ? { bramble: t.bramble } : t.blockedDoor !== undefined ? { blockedDoor: t.blockedDoor } : t.edge !== undefined ? { edge: t.edge } : t.cell !== undefined ? { cell: t.cell } : { seat: t.seat });
      const tryTargets = fx.target === 'ally' ? [options.find((o) => o.seat === pl.seat) ?? options[0]] : options.length ? options.slice(0, 8) : [null];
      if (a.dice) {
        if (free.length < a.dice) {
          return set('almost', `Needs ${a.dice === 1 ? 'a free die' : `${a.dice} free dice`}: unslot one`);
        }
        const picks = combos(free, a.dice).sort((x, y) => x.reduce((s, d) => s + d.v, 0) - y.reduce((s, d) => s + d.v, 0));
        let found = null;
        for (const t of tryTargets) {
          const mon = t?.monster !== undefined ? state.monsters.find((m) => m.id === t.monster) : null;
          const fit = picks.find((p) => checkRequirement(reqFor(state, pl, a), p.map((d) => d.v), { targetDie: mon ? actionRoll(mon) : null }));
          if (fit) { found = { fit, t }; break; }
        }
        if (!found) return set('almost', `Your free dice don’t make [${a.req}]`);
        dice = found.fit.map((d) => d.n);
        target = found.t ? tpay(found.t) : null;
      } else if (tryTargets[0]) target = tpay(tryTargets[0]);

      if (a.obols && pl.inventory.obolcraft.length < a.obols) {
        const short = a.obols - pl.inventory.obolcraft.length;
        return set('almost', `${short} more Obol${short === 1 ? '' : 's'} needed`);
      }

      // The rules have the last word: try it on a copy.
      const action = { type: 'use', seat: state.cur, item: i, ability: k, dice, ...(target ? { target } : {}) };
      const r = tryOnCopy(state, board, action);
      if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
      e.action = action;
      set('now');
    });
  });
  // The Blessed Cosor (Strigoi objective): Strike, listed with the skills.
  if ((pl.carry ?? []).some((c) => c.item === 'cosor' && c.blessed)) out.push(cosorStrike(state, board, pl, mine, free));
  // Beside a blocked door (Nailed Shut and the like): force it with a 6.
  if (doorsAround(state, board, pl.pos).some((d) => d.status === 'blocked')) out.push(forceDoor(state, board, pl, mine, free));
  // The Ankou: beside his cart, pull a linchpin with a 6.
  if (cartBeside(state, board, pl)) out.push(unpinSkill(state, board, pl, mine, free));
  // The Kelpie (kelpie.js): pull someone Stuck Fast loose (yourself, or a teammate beside you) with a 4+.
  if (pullable(state, board, pl)) out.push(unstickSkill(state, board, pl, mine, free));
  // The Erlking (erlking.js): calm the Child beside you (not in your arms) with a 4+.
  if (calmable(state, board, pl)) out.push(calmSkill(state, board, pl, mine, free));
  // The Nachzehrer: beside it with an Obol, a coin in its mouth (a free 5+).
  if (!coinError(state, board, pl)) out.push(coinSkill(state, board, pl, mine, free));
  // The Pontianak's nail, the Jiangshi's talisman (facing.js): from behind her / in front of it, with a 4+.
  if (sealTarget(state, pl)) out.push(sealSkill(state, board, pl, mine, free));
  // The Duppy: a handful of beans or beads to scatter on your space.
  if ((pl.carry ?? []).some((c) => HANDFULS[c.item])) out.push(simpleSkill(state, board, pl, mine, 'scatter', SCATTER_CARD, { type: 'scatter' }));
  // The Hidebehind: the bottle of Whiskey.
  if (!drinkError(state, pl)) out.push(simpleSkill(state, board, pl, mine, 'drink', DRINK_CARD, { type: 'drink' }));
  // The White Lady: the ceremony on, inside the Church: a die for this round's vow.
  if (!vowError(state, board, pl)) out.push(...vowSkills(state, board, pl, mine, free));
  // The Snuffer: lamps out, beside the Substation: throw the breaker.
  if (!breakerError(state, board, pl)) out.push(simpleSkill(state, board, pl, mine, 'breaker', BREAKER_CARD, { type: 'breaker' }));
  // The Kappa: beside it with its dish full, bow with dice that mirror its Dish.
  if (kappaBeside(state, board, pl)) out.push(bowSkill(state, board, pl, mine, free));
  // The Golem: beside it, rub out a letter on its brow with a die of your Arcane need.
  if (golemBeside(state, board, pl)) out.push(eraseSkill(state, board, pl, mine, free));
  // The Death Coach, Broken Down: beside it, pull its linchpin with a die of your Fighting need.
  if (brokenCoachBeside(state, board, pl)) out.push(linchpinSkill(state, board, pl, mine, free));
  // The Corrupted Yaksha: a grove space on or beside you, cut it (a die of your Fighting need).
  { const cells = cuttable(state, board, pl); if (cells.length) out.push(cutSkill(state, pl, mine, free, cells[0])); }
  // The Sluagh: inside a building not yet shut, shut its west side (any free die).
  if (canShutHere(state, board, pl)) out.push(shutSkill(state, pl, mine, free));
  // The Night Hag: carrying the Hag Stone, inside a building, hang it (any free die).
  if (!wardError(state, board, pl)) out.push(wardSkill(state, pl, mine, free));
  // The Pishtaco: on or beside its Lair with tallow there, burn it (a die of your Alchemy need; any, with fire gear).
  if (canBurnHere(state, board, pl)) out.push(burnSkill(state, board, pl, mine, free));
  // The Aswang: a Stranger beside you: look them in the eye (a Sleuthing die), or take them along unchecked.
  out.push(...strangerSkills(state, board, pl, mine, free));
  // The Gremlin: a jammed item (yours, or a teammate's beside you), fixed with a die of your Engineering need.
  out.push(...fixSkills(state, board, pl, mine, free));
  // Kuchisake-onna: what you will answer when she asks (one row each; the chosen one is Automatic).
  if (questionLive(state)) out.push(...answerSkills(state, board, pl, mine));
  // Shadow People: beside a memorial with a candle that went out: relight it for an Obol.
  if (memorialsLive(state) && memorialBeside(board, pl.pos) >= 0 && (pl.carry ?? []).some((c) => c.item === 'candle' && c.lit === false)) out.push(relightSkill(state, board, pl, mine));
  // The travel Events (travel.js): a Hiding Spot underfoot, the truck within a space.
  if (!pl.hiding && hidingSpotAt(state, pl.pos)) out.push(simpleSkill(state, board, pl, mine, 'hide', HIDE_CARD, { type: 'hide' }));
  if (canBoard(state, board, pl)) out.push(simpleSkill(state, board, pl, mine, 'board', TRUCK_CARD, { type: 'board' }));
  return out;
}

export const HIDE_CARD = {
  name: 'Hiding Spot',
  abilities: [{ range: 'self', kind: null, name: 'Hide here', dice: 0, req: null, limit: null,
    text: 'Out of reach of every new attack for up to 2 rounds (your injuries stay). Your turn ends; on your next, roll to come out or stay hidden. Once in the game.', fx: {} }],
};
export const DRINK_CARD = {
  name: 'Whiskey',
  abilities: [{ range: 'self', kind: null, name: 'Drink the Whiskey', dice: 0, req: null, limit: null,
    text: 'Empty the bottle, any time on your turn: the Hidebehind can’t choose you as its mark this round or the next (if you are its mark, it lets go and marks another). Your next roll is 1 die fewer.', fx: {} }],
};
export const BREAKER_CARD = {
  name: 'The Substation',
  abilities: [{ range: 'self', kind: null, name: 'Throw the breaker', dice: 0, req: null, limit: null,
    text: 'Beside the Substation, any time on your turn: every street lamp the Snuffer has put out comes back on, and it burns out: once a night. Against the Long Dark: one dark quarter of the town comes back on, by lot. Once a round, and once for each quarter.', fx: {} }],
};
// The White Lady's vow (vows.js): one row for each different free die, for giving it is giving up what else it could do.
function vowSkills(state, board, pl, mine, free) {
  const dice = [...new Map([...free].sort((a, b) => b.v - a.v).map((d) => [d.v, d])).values()];
  const need = vowTarget(state), sum = vowSum(state, board);
  const text = `Give a free die to this round’s vow: its value + your Faith (${sum} of ${need} so far). It counts only if you’re still inside as the round ends. Short of ${need}, Regret strikes everyone inside. One die each a round.`;
  const row = (d) => ({ range: 'self', kind: null, name: d ? `Give a ${d.v} to the vow (counts ${vowWorth(state, pl, d.v)})` : 'Give a die to the vow', dice: 1, req: d ? `${d.v}` : 'Any', limit: null, text, fx: {} });
  const card = { name: 'The Vows', abilities: dice.length ? dice.map(row) : [row(null)] };
  return card.abilities.map((a, k) => {
    const e = { item: 'vow', ability: k, name: a.name, card, status: 'not', why: '', action: null, manual: false };
    const set = (status, why = '') => { e.status = status; e.why = why; return e; };
    if (!mine) return set('not', `On ${pl.name}’s turn`);
    if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
    if (!dice.length) return set('almost', (state.pool ?? []).length ? 'Needs a free die' : 'Roll first');
    const action = { type: 'vow', seat: state.cur, die: dice[k].n };
    const r = tryOnCopy(state, board, action);
    if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
    e.action = action;
    return set('now');
  });
}
export const SCATTER_CARD = {
  name: 'A handful',
  abilities: [{ range: 'self', kind: null, name: 'Scatter', dice: 0, req: null, limit: null,
    text: 'Scatter your dry beans (or beads) on your space. A Duppy that starts an action on or beside it, or steps onto or beside it, stops to count them: the rest of its turn is lost.', fx: {} }],
};
export const TRUCK_CARD = {
  name: 'Decrepit Truck',
  abilities: [{ range: 'close', kind: null, name: 'Get in the truck', dice: 0, req: null, limit: null,
    text: 'Climb aboard: you go wherever it is driven. Stepping off on foot leaves it.', fx: {} }],
};
// A skill with nothing to pay or pick: offered when the rules would take it.
function simpleSkill(state, board, pl, mine, item, card, act) {
  const e = { item, ability: 0, name: card.abilities[0].name, card, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  const action = { ...act, seat: state.cur };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

export const RELIGHT_CARD = {
  name: 'Missing-person memorial',
  abilities: [{ range: 'close', kind: null, name: 'Relight the candle', dice: 0, req: null, obols: 1, limit: null,
    text: 'Spend an Obol to relight your candle from the memorial’s candles.', fx: {} }],
};
function relightSkill(state, board, pl, mine) {
  const e = { item: 'relight', ability: 0, name: 'Relight the candle', card: RELIGHT_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (!canRelightAtMemorial(state, board, pl)) return set('almost', '1 more Obol needed');
  const action = { type: 'relight', seat: state.cur };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// Anyone can force a blocked door with a 6: listed with the skills (item 'force').
export const FORCE_CARD = {
  name: 'Blocked door',
  abilities: [{ range: 'close', kind: null, name: 'Force the door', dice: 1, req: '6', limit: null,
    text: 'Spend a 6 to break a blocked door beside you open for good.', fx: {} }],
};
function forceDoor(state, board, pl, mine, free) {
  const e = { item: 'force', ability: 0, name: 'Force the door', card: FORCE_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', 'Roll first: needs a 6');
  const six = free.find((d) => d.v === 6);
  if (!six) return set('almost', 'Needs a free 6');
  const door = doorsAround(state, board, pl.pos).find((d) => d.status === 'blocked');
  const action = { type: 'force', seat: state.cur, die: six.n, edge: door.edge };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Kappa (kappa.js): anyone beside it can bow with free dice that mirror its Dish (item 'bow').
export const BOW_CARD = {
  name: 'The Kappa’s dish',
  abilities: [{ range: 'close', kind: null, name: 'Bow', dice: 2, req: null, limit: null,
    text: 'Spend free dice that mirror its Dish exactly (the same faces). It bows back and spills the water: no toughness, and its blows are halved, through its next turn.', fx: {} }],
};
function bowSkill(state, board, pl, mine, free) {
  const e = { item: 'bow', ability: 0, name: 'Bow', card: BOW_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  const m = kappaBeside(state, board, pl);
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs ${m.dish.join(' and ')}`);
  const dice = mirrorDice(m.dish, free);
  if (!dice) return set('almost', `Needs free dice showing ${m.dish.join(' and ')}`);
  const action = { type: 'bow', seat: state.cur, dice };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Golem (golem.js): anyone beside it can rub out a letter on its brow (item 'erase').
export const ERASE_CARD = {
  name: 'The Golem’s brow',
  abilities: [{ range: 'close', kind: null, name: 'Rub out a letter', dice: 1, req: null, limit: null,
    text: 'Spend a free die of your Arcane need (B 4+): −2 toughness for the night, and it hunts you. The third letter makes emet met: it falls on you (🎲🎲 Physical), lies still a turn, and has no toughness left.', fx: {} }],
};
function eraseSkill(state, board, pl, mine, free) {
  const e = { item: 'erase', ability: 0, name: 'Rub out a letter', card: ERASE_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  const m = golemBeside(state, board, pl);
  const need = eraseNeed(state, pl);
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (pl.erasedTurn === state.turn) return set('not', 'One letter a turn');
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+ (Arcane)`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+ (Arcane) · ${m.letters ?? 0}/${emetOf(m.kind).letters} letters`);
  const action = { type: 'erase', seat: state.cur, die: die.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Death Coach (deathCoach.js): beside it once it is Broken Down, pull its linchpin (item 'linchpin').
export const COACH_PIN_CARD = {
  name: 'The Death Coach’s linchpin',
  abilities: [{ range: 'close', kind: null, name: 'Pull the linchpin', dice: 1, req: null, limit: null,
    text: 'Spend a free die of your Fighting need (B 4+): the wheel rolls free, and the Coach and its Driver are destroyed.', fx: {} }],
};
function linchpinSkill(state, board, pl, mine, free) {
  const e = { item: 'linchpin', ability: 0, name: 'Pull the linchpin', card: COACH_PIN_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  const need = pinNeed(state, pl);
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+ (Fighting)`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+ (Fighting)`);
  const action = { type: 'linchpin', seat: state.cur, die: die.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Corrupted Yaksha (yaksha.js): cut the roots (item 'cut'): the grove space in reach nearest it.
export const CUT_CARD = {
  name: 'The roots',
  abilities: [{ range: 'close', kind: null, name: 'Cut the roots', dice: 1, req: null, limit: null,
    text: 'On or beside a grove space, spend a free die of your Fighting need (B 4+): that space of grove is cleared.', fx: {} }],
};
function cutSkill(state, pl, mine, free, cell) {
  const e = { item: 'cut', ability: 0, a: CUT_CARD.abilities[0], name: 'Cut the roots', card: CUT_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  const need = cutNeed(state, pl);
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+ (Fighting)`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+ (Fighting)`);
  e.action = { type: 'cut', seat: state.cur, die: die.n, cell };
  return set('now');
}

// The Sluagh (sluagh.js): shut the west side of the building you're in (item 'shut').
export const SHUT_CARD = {
  name: 'The west side',
  abilities: [{ range: 'close', kind: null, name: 'Shut the west side', dice: 1, req: null, limit: null,
    text: 'Inside a building, spend any free die: its west side is shut. Behind it no soul can be taken and Soul Pull and the Westward Sweep can\'t reach; The Flock beats at the shutters (12 damage and they give way).', fx: {} }],
};
function shutSkill(state, pl, mine, free) {
  const e = { item: 'shut', ability: 0, a: SHUT_CARD.abilities[0], name: 'Shut the west side', card: SHUT_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', 'Roll first: any die');
  const die = [...free].sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', 'Needs a free die');
  e.action = { type: 'shut', seat: state.cur, die: die.n };
  return set('now');
}

// The Night Hag (hag.js): hang the Hag Stone over the door of the building you're in (item 'ward').
export const WARD_CARD = {
  name: 'The Hag Stone',
  abilities: [{ range: 'close', kind: null, name: 'Hang the Hag Stone', dice: 1, req: null, limit: null,
    text: 'Inside a building, spend any free die: the Night Hag can\'t enter it, strike anyone inside, or settle her Weight on them, until she claws the stone to pieces (3 of her turns beside the building).', fx: {} }],
};
function wardSkill(state, pl, mine, free) {
  const e = { item: 'ward', ability: 0, a: WARD_CARD.abilities[0], name: 'Hang the Hag Stone', card: WARD_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', 'Roll first: any die');
  const die = [...free].sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', 'Needs a free die');
  e.action = { type: 'ward', seat: state.cur, die: die.n };
  return set('now');
}

// The Pishtaco (pishtaco.js): burn the tallow at its Lair (item 'burn').
export const BURN_CARD = {
  name: 'The tallow',
  abilities: [{ range: 'close', kind: 'fire', name: 'Burn the tallow', dice: 1, req: null, limit: null,
    text: 'On or beside its Lair, spend a free die of your Alchemy need (B 4+; any die if you carry fire Equipment): every jar burns and scalds it (2 damage each, toughness no help), and each rendered investigator gets their die back.', fx: {} }],
};
function burnSkill(state, board, pl, mine, free) {
  const e = { item: 'burn', ability: 0, a: BURN_CARD.abilities[0], name: 'Burn the tallow', card: BURN_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  const need = burnNeedFor(state, pl);
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+ (Alchemy)`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+ (Alchemy)`);
  e.action = { type: 'burn', seat: state.cur, die: die.n };
  return set('now');
}

// The Aswang (aswang.js): per Stranger beside you, "Look … in the eye" (item 'look') and "Take … along" (item 'lead');
// ability = the Stranger's place in strangers().
export const LOOK_CARD = {
  name: 'A Stranger',
  abilities: [{ range: 'close', kind: null, name: 'Look them in the eye', dice: 1, req: null, limit: null,
    text: 'Spend a free die of your Sleuthing need (B 4+). A real Stranger follows you (to the van: a Live). If your reflection in their eyes hangs upside down, it is the Aswang: it strikes you (🎲🎲).', fx: {} }],
};
export const LEAD_CARD = {
  name: 'A Stranger',
  abilities: [{ range: 'close', kind: null, name: 'Take them along', dice: 0, req: null, limit: null,
    text: 'They follow you, unchecked. If it is the Aswang, at the end of the round (or at the van) it turns on you from behind (🎲🎲 + 2).', fx: {} }],
};
function strangerSkills(state, board, pl, mine, free) {
  if (pl.dead) return [];
  const all = strangers(state);
  const out = [];
  for (const r of lookable(state, board, pl)) {
    const k = all.indexOf(r);
    const e = { item: 'look', ability: k, a: LOOK_CARD.abilities[0], name: `Look ${r.name} in the eye`, card: LOOK_CARD, status: 'not', why: '', action: null, manual: false };
    const set = (status, why = '') => { e.status = status; e.why = why; return e; };
    const need = lookNeed(state, pl);
    if (!mine) { out.push(set('not', `On ${pl.name}’s turn`)); continue; }
    if (!USE_PHASES.includes(state.phase)) { out.push(set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now')); continue; }
    if (state.phase === 'idle' && !(state.pool ?? []).length) { out.push(set('almost', `Roll first: needs a ${need}+ (Sleuthing)`)); continue; }
    const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
    if (!die) { out.push(set('almost', `Needs a free ${need}+ (Sleuthing)`)); continue; }
    e.action = { type: 'look', seat: state.cur, stranger: r.id, die: die.n };
    out.push(set('now'));
  }
  for (const r of leadable(state, board, pl)) {
    const k = all.indexOf(r);
    const e = { item: 'lead', ability: k, a: LEAD_CARD.abilities[0], name: `Take ${r.name} along${r.checked ? '' : ' (unchecked)'}`, card: LEAD_CARD, status: 'not', why: '', action: null, manual: false };
    if (!mine) { e.why = `On ${pl.name}’s turn`; out.push(e); continue; }
    if (!USE_PHASES.includes(state.phase)) { e.why = 'Not right now'; out.push(e); continue; }
    e.action = { type: 'lead', seat: state.cur, stranger: r.id };
    e.status = 'now';
    out.push(e);
  }
  return out;
}

// The Gremlin (gremlin.js): one row per jammed item in reach (item 'fix', ability = its place in fixable()).
export const FIX_CARD = {
  name: 'Jammed gear',
  abilities: [{ range: 'close', kind: null, name: 'Fix it', dice: 1, req: null, limit: null,
    text: 'Spend a free die of your Engineering need (B 4+) on your own jammed item or a teammate’s beside you: it works again. (A patch job: it still comes home Broken.)', fx: {} }],
};
function fixSkills(state, board, pl, mine, free) {
  if (pl.dead) return [];
  return fixable(state, board, pl).map((f, k) => {
    const o = state.players[f.seat];
    const it = o.inventory.equipment[f.item];
    const name = `Fix ${o === pl ? 'your' : `${o.name}’s`} ${it.label ?? it.id}`;
    const e = { item: 'fix', ability: k, a: FIX_CARD.abilities[0], name, card: FIX_CARD, status: 'not', why: '', action: null, manual: false };
    const set = (status, why = '') => { e.status = status; e.why = why; return e; };
    const need = fixNeed(state, pl);
    if (!mine) return set('not', `On ${pl.name}’s turn`);
    if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
    if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+ (Engineering)`);
    const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
    if (!die) return set('almost', `Needs a free ${need}+ (Engineering)`);
    const action = { type: 'fix', seat: state.cur, owner: f.seat, item: f.item, die: die.n };
    const r = tryOnCopy(state, board, action);
    if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
    e.action = action;
    return set('now');
  });
}

// Kuchisake-onna (kuchisake.js): the answers, one row each (item 'answer', ability = the answer's index). The chosen
// one shows as Automatic.
export const ANSWER_CARD = {
  name: 'Your answer: “Am I pretty?”',
  abilities: ANSWER_KEYS.map((k) => ({ range: 'self', kind: null, name: ANSWERS[k].label, dice: 0, req: null, limit: null, text: ANSWERS[k].text, fx: {} })),
};
function answerSkills(state, board, pl, mine) {
  return ANSWER_KEYS.map((key, k) => {
    const e = { item: 'answer', ability: k, name: ANSWERS[key].label, card: ANSWER_CARD, status: 'not', why: '', action: null, manual: false };
    const set = (status, why = '') => { e.status = status; e.why = why; return e; };
    if (pl.dead) return set('not', `${pl.name} is dead`);
    if (answerOf(pl) === key) return set('auto', `Your answer${key === 'average' ? ` (Faith: needs ${faithNeed(state, pl)}+)` : ''}`);
    if (key === 'candy' && !hasCandy(pl)) return set('not', 'Take the bekko-ame at the Market (one bag)');
    if (!mine) return set('not', `On ${pl.name}’s turn`);
    const action = { type: 'answer', seat: state.cur, answer: key };
    const r = tryOnCopy(state, board, action);
    if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
    e.action = action;
    return set('now', key === 'average' ? `Faith: needs ${faithNeed(state, pl)}+` : '');
  });
}

// The seal (facing.js): the Pontianak's iron nail, the Jiangshi's talisman (item 'seal'), shaped like an Equipment skill.
function sealSkill(state, board, pl, mine, free) {
  const m = sealTarget(state, pl);
  const s = sealOf(m);
  const card = { name: s.label, abilities: [{ range: 'close', kind: null, name: s.label, dice: 1, req: `${s.min}+`, limit: null, text: s.text, fx: {} }] };
  const e = { item: 'seal', ability: 0, name: s.label, card, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  const where = sealWhere(board, pl, m);
  if (where) return set('almost', where[0].toUpperCase() + where.slice(1));
  if (!finishOpen(state)) return set('almost', `It won’t hold until ${FINISH_AFTER} rounds after it rises`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${s.min}+`);
  const die = [...free].filter((d) => d.v >= s.min).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${s.min}+`);
  const action = { type: 'seal', seat: state.cur, die: die.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Kelpie (kelpie.js): pull the one Stuck Fast loose with any free 4+ (item 'unstick').
function unstickSkill(state, board, pl, mine, free) {
  const v = pullable(state, board, pl);
  const need = lureOf(kelpieHolding(state, v)?.kind)?.free ?? 4;
  const label = v === pl ? 'Tear free' : `Pull ${v.name} free`;
  const card = { name: 'The Kelpie’s hide', abilities: [{ range: 'close', kind: null, name: label, dice: 1, req: `${need}+`, limit: null, text: `Spend a free ${need}+ to pull ${v === pl ? 'yourself' : v.name} loose from the Kelpie (out of the water, if under).`, fx: {} }] };
  const e = { item: 'unstick', ability: 0, name: label, card, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+`);
  const action = { type: 'unstick', seat: state.cur, die: die.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Erlking (erlking.js): calm the enchanted Child beside you with any free 4+ (item 'calm').
function calmSkill(state, board, pl, mine, free) {
  const need = calmNeed(state);
  const label = 'Calm the Child';
  const card = { name: 'The Child', abilities: [{ range: 'close', kind: null, name: label, dice: 1, req: `${need}+`, limit: null, text: `Spend a free ${need}+: the Child's Enchantment −1. A Lured Child calmed takes your hand.`, fx: {} }] };
  const e = { item: 'calm', ability: 0, name: label, card, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+`);
  const action = { type: 'calm', seat: state.cur, die: die.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Nachzehrer (nachzehrer.js): beside it, an Obol and any free 5+: its Shroud to 0, no more chewing (item 'coin').
function coinSkill(state, board, pl, mine, free) {
  const need = coinNeed(state, pl);
  const label = 'The coin in its mouth';
  const card = { name: 'The Nachzehrer', abilities: [{ range: 'close', kind: null, name: label, dice: 1, req: `${need}+`, limit: null, text: `Spend an Obol and a free ${need}+: its Shroud falls to 0 (and the toughness it fed on), and it chews no more tonight.`, fx: {} }] };
  const e = { item: 'coin', ability: 0, name: label, card, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', `Roll first: needs a ${need}+`);
  const die = [...free].filter((d) => d.v >= need).sort((a, b) => a.v - b.v)[0];
  if (!die) return set('almost', `Needs a free ${need}+`);
  const action = { type: 'coin', seat: state.cur, die: die.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Ankou's cart (ankou.js): anyone beside it can pull a linchpin with a 6 (item 'unpin').
export const LINCHPIN_CARD = {
  name: 'The Ankou’s cart',
  abilities: [{ range: 'close', kind: null, name: 'Pull a linchpin', dice: 1, req: '6', limit: null,
    text: 'Spend a 6 to pull one of the cart’s linchpins (one a round). Death’s touch: 🎲🎲 Spiritual to you, and you become the one he has come for.', fx: {} }],
};
function unpinSkill(state, board, pl, mine, free) {
  const e = { item: 'unpin', ability: 0, name: 'Pull a linchpin', card: LINCHPIN_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', 'Roll first: needs a 6');
  const six = free.find((d) => d.v === 6);
  if (!six) return set('almost', 'Needs a free 6');
  const action = { type: 'unpin', seat: state.cur, die: six.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// The Blessed Cosor's Strike, shaped like an Equipment skill (item 'cosor').
export const COSOR_CARD = {
  name: 'Blessed Cosor',
  abilities: [{ range: 'close', kind: 'holy', name: 'Strike', dice: 1, req: 'Any', limit: null,
    text: 'Deal the die’s value to the Strigoi, ignoring its toughness. Once a turn.', fx: { target: 'monster' } }],
};
function cosorStrike(state, board, pl, mine, free) {
  const e = { item: 'cosor', ability: 0, name: 'Strike', card: COSOR_CARD, status: 'not', why: '', action: null, manual: false };
  const set = (status, why = '') => { e.status = status; e.why = why; return e; };
  const strigoi = state.monsters.find((m) => m.kind === 'strigoi');
  if (pl.dead) return set('not', `${pl.name} is dead`);
  if (!mine) return set('not', `On ${pl.name}’s turn`);
  if (state.struck === state.turn) return set('not', 'Once a turn: struck already');
  if (!USE_PHASES.includes(state.phase)) return set('not', state.phase === 'moving' ? 'Finish moving first' : 'Not right now');
  if (!strigoi) return set('not', 'The Strigoi is not on the board');
  if (state.phase === 'idle' && !(state.pool ?? []).length) return set('almost', 'Roll first: strike with one of your dice');
  if (cellRange(board.grid, pl.pos, strigoi.pos) > RANGE.close) return set('almost', 'The Strigoi is not in Close range');
  if (!free.length) return set('almost', 'Needs a free die: unslot one');
  // The highest free die: the most damage.
  const best = free.reduce((a, d) => (d.v > a.v ? d : a));
  const action = { type: 'strike', seat: state.cur, die: best.n };
  const r = tryOnCopy(state, board, action);
  if (!r.ok) return set('not', r.error ? r.error[0].toUpperCase() + r.error.slice(1) : 'Not right now');
  e.action = action;
  return set('now');
}

// How many skills the player could use this moment (the dock's badge).
export const readyCount = (state, board, pl) => skillStatus(state, board, pl).filter((s) => s.status === 'now').length;
