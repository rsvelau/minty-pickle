// Objective verbs: what happens when an investigator reaches a site of the
// known monster's objective script (scripts.js). One handler per verb,
// shared by every monster that uses it.
//
//   collect  take the step's item (one of each at a time; a candle comes lit)
//   deliver  hand the item in at the site; enough of them wins (Shadow People:
//            4 candles, 2 with one or two players)
//   cleanse  this investigator gains the step's status ('cleanse')
//   escape   with the required status, the investigator leaves the board: the
//            first escape is a team win, and play goes on until everyone has
//            escaped or died (Barghest). Starting a turn there, they are asked (escapeHere)
//   upgrade  the carried item gains a mark (`set`), maybe needing another
//            first (`requires`); `completes` achieves the objective (the
//            Strigoi's Cosor: sharpened, then blessed)
//   destroy  with a 6 to spend, asks "Destroy the anchor?" (the 'investigate'
//            answer in rules.js); `count` of them at any Objective marker,
//            then the one `after` them (Poltergeist)
//   hold     once the `after` items are all delivered, someone inside the
//            site's building at the end of each round counts down `rounds`
//            (holdRound, from rules.js endRound; the White Lady's ceremony)
// `unique` items exist once: taken, they're gone from the site. Dropped items
// (Drop) lie where they fell: stepping there picks them up again.
// Defend and kill are the monster's own rules (victims, its health).
//
// On a player: carry [{ item, lit?, sharp?, blessed? }], status { cleanse }, escaped.
// On the state: objective { delivered: { item: n }, taken: { item }, dropped:
// [{ item, cell, ... }], anchors: [cells], ceremony: { held } }.
import { revealWeaknesses, disruptRitual } from '../rakshasa.js';
import { scriptOf, mapSites, knownMonster, OBJECTIVES } from './scripts.js';
import { MONSTER_BY_ID } from '../cards/monsters.js';
import { siteLabel } from '../../core/sites.js';
import { achieveObjective, banishMonster, FINISH_AFTER } from '../equipmentPlay.js';
import { watch, offer } from '../reactions.js';
import { litAt } from '../light.js';
import { buildingOf } from '../../core/mapCheck.js';
import { buildingCells } from '../../core/buildings.js';
import { marks, ankouStatus } from '../ankou.js';
import { vowRules, vowTarget, settleVow, vowLines } from '../vows.js';
import { vowRegret, vowsBegin } from '../monsterTurn.js';

// icon: the badge over whoever carries it (play.js) and on their Team row.
export const ITEMS = {
  candle: { label: 'Candle', lit: true, icon: '🕯️' },
  'holy-water': { label: 'Holy water', icon: '💧' },
  gown: { label: 'Decayed Wedding Gown', icon: '👗' },
  ring: { label: 'Tarnished Wedding Ring', icon: '💍' },
  'finger-bone': { label: 'Desiccated Finger Bone', icon: '🦴' },
  cosor: { label: 'Cosor', icon: '🗡️' },
  heirloom: { label: 'Heirloom (a signed ring)', icon: '💍' },
  beans: { label: 'Dry beans', icon: '🫘' },   // the Duppy's (duppy.js)
  beads: { label: 'Beads', icon: '📿' },
  nail: { label: 'Iron nail', icon: '📌' },
  bridle: { label: 'Bridle', icon: '🪢' },          // the Kelpie's (kelpie.js, facing.js)
  whiskey: { label: 'Bottle of whiskey', icon: '🥃' }, // the Hidebehind's (hidebehind.js)
  hagstone: { label: 'Hag Stone', icon: '🪨' },     // the Night Hag's (hag.js)
  child: { label: 'The Child', icon: '🧒' },        // the Erlking's (erlking.js): carried home; Enchantment on it
  paper: { label: 'Yellow paper', icon: '📜' },      // the Jiangshi's: written at the Church, a talisman
  candy: { label: 'Bag of bekko-ame', icon: '🍬' }, // Kuchisake-onna's (kuchisake.js): amber hard candy; thrown, she stops to gather it
};
export const itemLabel = (id) => ITEMS[id]?.label ?? id;
export const itemIcon = (id) => ITEMS[id]?.icon ?? '★';
// An item with its marks: "Cosor (sharpened, blessed)", "Candle (out)".
export const describeItem = (c) => {
  if (c.item === 'paper' && c.written) return 'Talisman (written)';
  const marks = [c.lit === false && 'out', c.sharp && 'sharpened', c.blessed && 'blessed'].filter(Boolean);
  return `${c.blessed ? 'Blessed ' : ''}${itemLabel(c.item)}${marks.length && !c.blessed ? ` (${marks.join(', ')})` : c.lit === false ? ' (out)' : ''}`;
};

// How many deliveries a step needs: `times`, halved (Shadow People: 2) with one or two players.
export function deliveriesNeeded(state, step) {
  const n = step.times ?? 1;
  if (step.perPlayer) return Math.max(1, Math.min(n, state.players.length));   // one each (Shadow People: 1-4)
  return step.fewer && state.players.length <= 2 ? step.fewer : n;
}

// The cells of a step's site on this board.
function siteCells(state, board, at) {
  if (at === 'lair') return state.mystery?.spawnCell >= 0 ? [state.mystery.spawnCell] : [];
  if (at === 'start') { const s = board.startCell(); return s >= 0 ? [s] : []; }
  const sites = mapSites(board.grid);
  return at === 'any' ? sites.all : sites[at] ?? [];
}

// Something dropped on `cell` is picked up again, as it was; except by the
// player it was burnt out of the hands of (Unholy Burn), until their next
// turn is over (`banned` seat, `until` round).
// `burntOnly`: only what was burnt out of someone's hands (picked up at the
// start of a turn spent standing on it), not what someone set down.
export function pickUpHere(state, pl, cell, say, { burntOnly = false } = {}) {
  const ob = state.objective;
  const mayTake = (d) => d.cell === cell && !d.lured && !(d.banned === pl.seat && state.round <= d.until) && (!burntOnly || d.banned !== undefined);
  const here = (ob?.dropped ?? []).filter(mayTake);
  if (!here.length) return;
  ob.dropped = ob.dropped.filter((d) => !mayTake(d));
  for (const d of here) {
    const { cell: _c, banned: _b, until: _u, ...thing } = d;
    // One candle each: a second one stays on the ground.
    if (thing.item === 'candle' && (pl.carry ?? []).some((c) => c.item === 'candle')) { ob.dropped.push(d); continue; }
    // One Child, one carrier (the Erlking: erlking.js); a Lured Child can't be picked up (mayTake).
    (pl.carry ??= []).push(thing);
    say(`${pl.name} picks up the ${itemLabel(thing.item)}.`);
  }
}

// A player has stepped onto `cell`: play any objective step there.
export function onSiteEnter(state, board, pl, cell, ctx, events) {
  const id = knownMonster(state);
  const sc = scriptOf(id);
  if (!sc || pl.dead || pl.dying || pl.escaped || state.phase === 'over') return;
  const say = (text) => { ctx.log(state, text); events.push({ type: 'objStep', seat: pl.seat, cell, text }); };
  const ob = (state.objective ??= { delivered: {} });
  pickUpHere(state, pl, cell, say);
  for (const step of sc.steps) {
    if (!siteCells(state, board, step.at).includes(cell)) continue;
    const where = siteLabel(step.at);
    if (step.do === 'collect') {
      pl.carry ??= [];
      if (step.unique && ob.taken?.[step.item]) continue;                  // only one of it, already taken
      const have = pl.carry.find((c) => c.item === step.item);
      if (have && (!ITEMS[step.item]?.lit || have.lit)) continue;           // one at a time
      if (have) have.lit = true;                                          // a candle that went out is lit again
      else pl.carry.push({ item: step.item, ...(ITEMS[step.item]?.lit ? { lit: true } : {}) });
      if (step.unique) (ob.taken ??= {})[step.item] = true;
      say(`${pl.name} takes ${ITEMS[step.item]?.lit ? 'a lit ' : ''}${itemLabel(step.item).toLowerCase()} at ${where}.`);
    } else if (step.do === 'deliver') {
      const k = (pl.carry ?? []).findIndex((c) => c.item === step.item && (!ITEMS[step.item]?.lit || c.lit));
      if (k < 0) continue;
      if (step.banish && !graveOpen(state)) {
        const told = (state.objective ??= { delivered: {} }).toldGrave ??= {};
        if (told[pl.seat] !== state.round) { told[pl.seat] = state.round; say(`${pl.name} reaches ${where} with the ${itemLabel(step.item).toLowerCase()}, but the grave won't take it until ${GRAVE_AFTER} rounds after she rises.`); }
        continue;
      }
      pl.carry.splice(k, 1);
      state.objective ??= { delivered: {} };
      const n = state.objective.delivered[step.item] = (state.objective.delivered[step.item] ?? 0) + 1;
      const need = deliveriesNeeded(state, step);
      say(`${pl.name} brings the ${itemLabel(step.item).toLowerCase()} to ${where}${need > 1 ? `: ${Math.min(n, need)} of ${need}` : ''}.`);
      // A side objective that ends the monster outright (the Banshee's heirloom at the Unmarked Grave).
      if (step.banish && n >= need) { banishMonster(state, ctx, events); continue; }
      if (n >= need && step.completes !== false && !state.objectiveDone) achieveObjective(state, ctx, events);
      // Everything a hold waits for is in: the ceremony starts.
      const hold = sc.steps.find((x) => x.do === 'hold');
      if (hold && !ob.ceremony && hold.after.every((it) => ob.delivered[it])) {
        ob.ceremony = { held: 0 };
        say(`Everything is at ${siteLabel(hold.at)}: the ceremony begins. ${vowRules(state).count} vows to make, one a round: give dice from inside, ${vowTarget(state)} or more together. The Church's doors stand open.`);
        vowsBegin(state, ctx, events);
      }
    } else if (step.do === 'upgrade') {
      const thing = (pl.carry ?? []).find((c) => c.item === step.item);
      if (!thing || thing[step.set] || (step.requires && !thing[step.requires])) {
        if (thing && step.requires && !thing[step.requires]) say(`The ${itemLabel(step.item).toLowerCase()} must be ${step.requires === 'sharp' ? 'sharpened' : step.requires} first.`);
        continue;
      }
      thing[step.set] = true;
      say(step.set === 'written' ? `At ${where}, the talisman is written on ${pl.name}'s yellow paper.` : `${pl.name}'s ${itemLabel(step.item).toLowerCase()} is ${step.set === 'sharp' ? 'sharpened' : step.set} at ${where}.`);
      if (step.completes && !state.objectiveDone) achieveObjective(state, ctx, events);
    } else if (step.do === 'destroy') {
      ob.anchors ??= [];
      if (ob.anchors.includes(cell) || state.ask) continue;
      if (step.count && ob.anchors.filter((c) => c !== lairOf(state)).length >= step.count) continue;
      if (step.after && ob.anchors.length < step.after) { say(`The anchor at ${where} holds until ${step.after} others are destroyed.`); continue; }
      if (!sixToSpend(state)) { say(`${pl.name} needs a 6 to destroy the anchor at ${where}.`); continue; }
      state.ask = { i: cell, anchor: true };
    } else if (step.do === 'research') {
      // Lesser Rakshasa: the Library's books tell its two secret weaknesses (game/rakshasa.js).
      revealWeaknesses(state, pl, ctx, events, cell);
    } else if (step.do === 'disrupt') {
      // Lesser Rakshasa: a ritual, disrupted with a 4+ (asked, as an anchor is): another weakness.
      if ((ob.rituals ?? []).includes(cell) || state.ask) continue;
      if (!sixToSpend(state, RITUAL_MIN)) { say(`${pl.name} needs a ${RITUAL_MIN}+ to disrupt the ritual at ${where}.`); continue; }
      state.ask = { i: cell, anchor: true, ritual: true };
    } else if (step.do === 'cleanse') {
      if (pl.status?.cleanse) continue;
      (pl.status ??= {}).cleanse = true;
      say(`${pl.name} is cleansed at ${where}.`);
    } else if (step.do === 'escape') {
      // The way out opens WAY_OUT_AFTER rounds after midnight (Barghest).
      if (step.opens === 'midnight' && !wayOutOpen(state)) {
        const told = (ob.toldShut ??= {});
        if (told[pl.seat] !== state.round) { told[pl.seat] = state.round; say(`${pl.name} reaches ${where}, but the way out won't open until ${wayOutAfter(state)} rounds after midnight.`); }
        continue;
      }
      if (step.requires && !pl.status?.[step.requires]) {
        say(`${pl.name} reaches ${where}, but can't leave without being cleansed.`);
        continue;
      }
      escape(state, pl, ctx, events, where);
    }
  }
}

const lairOf = (state) => state.mystery?.spawnCell ?? -1;
// A rolled 6 (or `min`+: a Rakshasa's ritual takes a 4+) the current player can spend (not moved with): free first,
// else in Defense; the lowest that will do.
export const RITUAL_MIN = 4;
export function sixToSpend(state, min = 6) {
  const ok = (n) => state.pool[n]?.v >= min && !state.pool[n].spent;
  const low = (ns) => ns.filter(ok).sort((a, b) => state.pool[a].v - state.pool[b].v)[0];
  const free = low(state.pool.map((_, n) => n).filter((n) => !state.slots.includes(n) && !state.defSlots.includes(n)));
  if (free !== undefined) return { n: free };
  const def = low([...state.defSlots]);
  return def !== undefined ? { n: def, fromDefense: true } : null;
}
// The answer to "Destroy the anchor?": the 6 is spent. Returns true if done.
export function destroyAnchor(state, cell, ctx, events, { ritual = false } = {}) {
  const six = sixToSpend(state, ritual ? RITUAL_MIN : 6);
  if (!six) return false;
  if (six.fromDefense) state.defSlots.splice(state.defSlots.indexOf(six.n), 1);
  state.pool[six.n].spent = true;
  // A Lesser Rakshasa's ritual (game/rakshasa.js), not a Poltergeist's anchor.
  if (ritual) { state.pool[six.n].usedFor = 'Ritual'; return disruptRitual(state, state.players[state.cur], cell, ctx, events); }
  state.pool[six.n].usedFor = 'Anchor';
  const ob = (state.objective ??= { delivered: {} });
  (ob.anchors ??= []).push(cell);
  const lair = cell === lairOf(state);
  const pl = state.players[state.cur];
  ctx.log(state, lair ? `${pl.name} destroys the last anchor, at the Lair.` : `${pl.name} destroys a spiritual anchor (${ob.anchors.length} of 4).`);
  events.push({ type: 'objStep', seat: pl.seat, cell, text: lair ? 'The last anchor breaks' : `Anchor destroyed (${ob.anchors.length} of 4)` });
  if (lair && !state.objectiveDone) achieveObjective(state, ctx, events);
  return true;
}

// End of a round: the dice given to the White Lady's vow are counted (vows.js); short of the target, Regret strikes.
export function holdRound(state, board, ctx, events) {
  const ob = state.objective;
  const sc = scriptOf(knownMonster(state));
  const hold = sc?.steps.find((x) => x.do === 'hold');
  if (!hold || !ob?.ceremony || state.objectiveDone) return;
  const vow = settleVow(state, board, ctx, events);
  if (vow === 'broken') vowRegret(state, board, ctx, events);
  else if (ob.ceremony.held >= vowRules(state).count) achieveObjective(state, ctx, events);
}

// Starting the turn on the way out, already open to them (they got there before it opened, or said no last turn): the
// cell, for "Escape now?" (rules.js roll), or -1. Held fast (state.noMove), they can't leave.
export function escapeHere(state, board, pl) {
  if (pl.dead || pl.dying || pl.escaped || state.noMove) return -1;
  const step = scriptOf(knownMonster(state))?.steps.find((x) => x.do === 'escape');
  if (!step || (step.opens === 'midnight' && !wayOutOpen(state)) || (step.requires && !pl.status?.[step.requires])) return -1;
  return siteCells(state, board, step.at).includes(pl.pos) ? pl.pos : -1;
}
// An investigator gets away. The first one wins it for the team; the game
// goes on until everyone has escaped or died (rules.js nextPlayer).
function escape(state, pl, ctx, events, where) {
  pl.escaped = true;
  pl.carry = [];
  const first = !state.won;
  state.won = true;
  state.objectiveDone = true;
  ctx.log(state, `${pl.name} escapes at ${where}.${first ? ' The team has won! Play on until everyone is out or fallen.' : ''}`);
  events.push({ type: 'escaped', seat: pl.seat, first });
  if (pl.seat === state.cur) state.endTurnNow = true;
}

// Midnight has struck (the clock reached it, or the game started there).
export const atMidnight = (state) => state.midnightRound !== undefined && state.midnightRound !== null;
// The Barghest's way out opens this many rounds after midnight (it gets that
// many turns to hunt the team before anyone can leave).
export const WAY_OUT_AFTER = FINISH_AFTER;
// A card can hold the way out shut longer (wayOutAfter).
export const wayOutAfter = (state) => MONSTER_BY_ID[knownMonster(state) ?? state.mystery?.monster]?.wayOutAfter ?? WAY_OUT_AFTER;
export const wayOutOpen = (state) => atMidnight(state) && state.round - state.midnightRound >= wayOutAfter(state);

// The Banshee's grave takes the heirloom only this many rounds after she rises
// (laid early, she was beaten before she ever appeared).
export const GRAVE_AFTER = FINISH_AFTER;
export const graveOpen = (state) => state.monsters.length > 0 && atMidnight(state) && state.round - state.midnightRound >= GRAVE_AFTER;

// Barghest: an investigator who isn't cleansed can't cross the river (onto a bridge).
export function crossingBlocked(state, board, pl, to) {
  if (!(OBJECTIVES[knownMonster(state)]?.steps ?? []).some((st) => st.do === 'cleanse') || pl.status?.cleanse) return false;   // (the Barghest and its packs)
  const g = board.grid;
  return !!g.cells[to]?.bridge && !g.cells[pl.pos]?.bridge;
}

// Shadow People, Suffocating Darkness: a player with a lit candle who ends
// the turn in the dark flips a coin; tails, it goes out (Discard Fire & keep
// candle lit is offered then: reactions.js).
// Inside the Church (the building holding the Votive Candle Stand): candles stay lit there.
function inChurch(state, board, cell) {
  const g = board.grid;
  const stands = (mapSites(g).church ?? []);
  if (!stands.length || g.cells[cell]?.area !== 'indoor') return false;
  return stands.some((s) => s === cell || buildingCells(g, s).includes(cell));
}

// Standing on the Votive Candle Stand with a candle that went out: it is lit again
// (at the start of the turn, or stopping there), no stepping off and back on.
// (A Missing-person memorial always costs an Obol: memorialPass, relightForObol.)
export function relightHere(state, board, pl, ctx, events) {
  if (knownMonster(state) !== 'shadow-people' || pl.dead) return;
  const candle = (pl.carry ?? []).find((c) => c.item === 'candle' && c.lit === false);
  if (!candle) return;
  const stand = inChurch(state, board, pl.pos) && (mapSites(board.grid).church ?? []).includes(pl.pos);
  if (!stand) return;
  candle.lit = true;
  ctx.log(state, `${pl.name} relights the candle at the Votive Candle Stand.`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `${pl.name}'s candle is lit again.` });
}

// --- Missing-person memorials (Shadow People): optional relight points ---
// The memorial landmark's cells (blocked: you stand beside it, never on it).
export function memorialCells(board) {
  const g = board.grid;
  return g.cells.map((c, i) => (c.sub === 'memorial' ? i : -1)).filter((i) => i >= 0);
}
// The memorial sharing a side with `cell`, or -1.
export function memorialBeside(board, cell) {
  const g = board.grid;
  const { x, y } = g.coords(cell);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const j = g.index(x + dx, y + dy);
    if (g.cells[j].sub === 'memorial') return j;
  }
  return -1;
}
// Can `pl` relight at a memorial right now (beside one, candle out, an Obol)?
export function canRelightAtMemorial(state, board, pl) {
  return memorialsLive(state) && !pl.dead && memorialBeside(board, pl.pos) >= 0
    && (pl.carry ?? []).some((c) => c.item === 'candle' && c.lit === false) && pl.inventory.obolcraft.length > 0;
}
// Shown (and usable) once the team knows it's the Shadow People.
export const memorialsLive = (state) => knownMonster(state) === 'shadow-people';
// Passing a memorial with a candle that went out: offer to relight it for an Obol.
// Once per memorial per move.
export function memorialPass(state, board, pl, cell) {
  if (!memorialsLive(state) || pl.dead || state.ask) return;
  if (!(pl.carry ?? []).some((c) => c.item === 'candle' && c.lit === false)) return;
  if (!pl.inventory.obolcraft.length) return;
  const m = memorialBeside(board, cell);
  if (m < 0) return;
  const key = `${state.turn}:${state.moveN ?? 0}:${m}`;
  if (state.memorialAsked === key) return;
  state.memorialAsked = key;
  state.ask = { i: m, relight: true };
}
// The answer: pay an Obol (one of the kind you hold most of) and relight.
export function relightForObol(state, pl, ctx, events) {
  const candle = (pl.carry ?? []).find((c) => c.item === 'candle' && c.lit === false);
  const obols = pl.inventory.obolcraft;
  if (!candle || !obols.length) return false;
  const count = {};
  for (const o of obols) count[o.type] = (count[o.type] ?? 0) + 1;
  const type = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  obols.splice(obols.findIndex((o) => o.type === type), 1);
  candle.lit = true;
  ctx.log(state, `${pl.name} relights the candle at the memorial for an Obol (${type}).`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `${pl.name}'s candle is lit again.` });
  return true;
}

export function suffocate(state, board, pl, ctx, events) {
  if (knownMonster(state) !== 'shadow-people') return;
  const candle = (pl.carry ?? []).find((c) => c.item === 'candle' && c.lit);
  if (!candle || pl.dead || litAt(state, board, pl.pos)) return;
  if (inChurch(state, board, pl.pos)) return;     // the Church's candles keep the dark off
  const heads = ctx.randInt(state, 2) === 0;
  events.push({ type: 'coin', heads });
  if (heads) { ctx.log(state, `${pl.name}'s candle gutters in the dark, but stays lit (heads).`); return; }
  const snap = watch(state, pl);
  candle.lit = false;
  ctx.log(state, `The darkness smothers ${pl.name}'s candle (tails). Relight it at the Church.`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `${pl.name}'s candle goes out.` });
  const monster = state.monsters.find((m) => m.kind === 'shadow-people');
  if (monster) offer(state, monster, 'candle', snap, ctx);
}

// The Casebook's progress lines for the known monster.
export function progressLines(state) {
  const sc = scriptOf(knownMonster(state));
  if (!sc) return [];
  const out = [];
  for (const step of sc.steps) {
    if (step.do === 'deliver' && deliveriesNeeded(state, step) > 1) out.push(`${itemLabel(step.item)}s brought: ${state.objective?.delivered?.[step.item] ?? 0} of ${deliveriesNeeded(state, step)}`);
    if (step.do === 'deliver' && deliveriesNeeded(state, step) === 1) out.push(`${itemLabel(step.item)}: ${state.objective?.delivered?.[step.item] ? 'brought' : 'not yet'}`);
    if (step.do === 'destroy' && step.count) out.push(`Anchors destroyed: ${(state.objective?.anchors ?? []).length} of ${step.count + 1}`);
    if (step.do === 'hold' && state.objective?.ceremony) out.push(...vowLines(state));
    if (step.do === 'cleanse') out.push(`Cleansed: ${state.players.filter((p) => p.status?.cleanse).map((p) => p.name).join(', ') || 'no one yet'}`);
    if (step.do === 'unpin') { const m = (state.monsters ?? []).find((x) => marks(x.kind)); if (m) out.push(ankouStatus(state, m)); }
    if (step.do === 'escape') out.push(`Escaped: ${state.players.filter((p) => p.escaped).map((p) => p.name).join(', ') || 'no one yet'}`);
  }
  const carrying = state.players.filter((p) => p.carry?.length).map((p) => `${p.name}: ${p.carry.map(describeItem).join(', ')}`);
  if (carrying.length) out.push(`Carrying: ${carrying.join('; ')}`);
  for (const d of state.objective?.dropped ?? []) out.push(`The ${describeItem(d)} lies where it was dropped`);
  return out;
}
