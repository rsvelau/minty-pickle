// Combat: defense, damage and injuries (Player Mat rules).
//
// - Each turn a player slots rolled dice into Movement and Defense slots.
//   Defense slots: one, growing with the team's black dice (defenseSlotCalc). Defense dice stay
//   committed until that player's next turn, so they protect against the
//   monster's action at the end of the round and anything mid-turn.
// - Damage (from a monster's attack, an Attack Obol, an Event...) is compared
//   with the slotted defense that is left: at least the damage → blocked, and
//   the damage is subtracted from the defense (a second attack faces what's
//   left); less → one tier of injury on that damage type's track, and the
//   defense is used up.
// - Tiers are additive; tracks are independent. Tier 3 on any track is
//   Death's Door: one die per turn, and unblocked damage kills.
import { INJURY_TRACKS, DEATHS_DOOR, RANGE, cellRange } from './cards/injuries.js';
import { cellLabel } from '../core/state.js';
import { tutorialDowned } from './tutorialNight.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { flickeringNear } from './eventPlay.js';
import { hurtMonster, holyHit } from './equipmentPlay.js';
import { playerHas } from './cards/quirks.js';
import { dropObol } from './quirkRules.js';
import { beforeHit, afterHit } from './rescue.js';
import { tocFightDefense, tocGrade } from './toc.js';
import { pillarStops } from './tocSkills.js';
import { playerLit } from './light.js';
import { candleDefense } from './lights.js';
import { calc, calcText } from './calc.js';
import { statsOn, statDefense } from './stats.js';
import { closeCallReady, closeCallStart, closeCallOffer } from './closeCall.js';
import { isWeakTo } from './rakshasa.js';
import { wasting } from './nachzehrer.js';

import { keepsDice, defenseTerms, monsterAttacks, guardianFor, guardUsed } from './synergies.js';
export const injuries = (pl) => (pl.injuries ??= { P: 0, M: 0, S: 0 });
// Seized by the Ushi-Oni: at Death's Door while it holds them.
export const atDeathsDoor = (pl) => !!pl.seized || Object.values(injuries(pl)).some((t) => t >= DEATHS_DOOR);
// Still in the fight: not dead, and not down waiting on a Sacrifice.
export const alive = (state) => state.players.filter((pl) => !pl.dead && !pl.dying && !pl.escaped);

// Injuries whose effects count right now. Toss (Worry Stone): none, until the
// player is injured again. Drink (Questionable Stimulant): no Physical ones
// this turn. The tiers stay marked; only their effects are held off (a hit
// that gets through at Death's Door still kills).
export function activeInjuries(pl) {
  const inj = injuries(pl);
  if (pl.tossed) return { P: 0, M: 0, S: 0 };
  if (pl.drinking) return { ...inj, P: 0 };
  return inj;
}

// Walking distance between two cells (no keys), or Infinity.
export function walkDistance(board, a, b, max = 30) {
  if (a === b) return 0;
  const { x, y } = board.grid.coords(a);
  const d = board.grid.moveField(x, y, { keys: false, maxSteps: max }).dist[b];
  return d < 0 ? Infinity : d;
}

// Defense slots (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §6.1): one for everyone, lit or dark, growing
// with the team's black dice (2–3 dice: 1, 4–5: 2, 6–7: 3; before injuries and Night Owl). The TOC no longer gives
// slots. config.defenseSlots (old saves, tests) adds to it from 1. Returns a calc (the formula view).
export function defenseSlotCalc(state) {
  const black = state.blackCount ?? state.config?.startBlack ?? 2;
  return calc('Defense slots').base('everyone', 1)
    .add(`${black} black dice`, Math.max(0, Math.floor((black - 2) / 2)))
    .add('Game settings', (state.config?.defenseSlots ?? 1) - 1).done();
}

// What the current player may use this turn, after injuries. `why`: the formula of each number (the formula view).
// (Designer, 2026-12-08: no lit Movement slot, Sprained no longer takes a die, fear no longer takes Defense slots.)
export function turnLimits(state, board, pl) {
  const inj = activeInjuries(pl);
  const lit = playerLit(state, board, pl);              // (for the turn bar: rules read light at the moment they use it)
  const cfg = state.config;
  const moveC = calc('Movement slots').base('Movement slots', cfg.moveSlots);
  if (inj.P >= 2) moveC.add('Hobbled', -1);
  const defC = calc('Defense slots').base('Defense slots', defenseSlotCalc(state).value);
  let dice = state.blackCount - (pl.lostBlack ?? 0);           // black dice exhausted for good
  const diceC = calc('Black dice').base('the team\'s black dice', state.blackCount).add('exhausted for good', -(pl.lostBlack ?? 0));
  if (pl.drained) { dice -= pl.drained; diceC.add('rendered (the Pishtaco)', -pl.drained); }   // pishtaco.js
  { const w = wasting(state, pl); if (w) { dice -= w; diceC.add('Wasting (the Nachzehrer\'s Kin)', -w); } }   // nachzehrer.js
  if (pl.tipsy) { dice -= 1; diceC.add('Whiskey', -1); }   // hidebehind.js: the next roll only
  // Night Owl (quirk): a die fewer before midnight, one more from it.
  if (playerHas(pl, 'night-owl')) { const n = state.midnightDone ? 1 : -1; dice += n; diceC.add('Night Owl', n); }
  const deathsDoor = !!pl.seized || Object.values(inj).some((t) => t >= DEATHS_DOOR);   // Seized: at Death's Door too
  // Encumbered (Enveloped by a Shambler, and the like): one die a turn too, though not injured.
  // Ridden by the Mare (mare.js): Encumbered as well.
  const encumbered = !!pl.encumbered || (pl.enveloped !== undefined && pl.enveloped !== null) || (pl.ridden !== undefined && pl.ridden !== null);
  // Last Stand (synergy, retuned 2026-12-18): at Death's Door two dice (A, S) or all of them (SS); not when Encumbered.
  const keep = deathsDoor && !encumbered ? keepsDice(state, pl) : 0;
  if (encumbered || (deathsDoor && keep !== Infinity)) {
    dice = Math.max(deathsDoor && !encumbered && playerHas(pl, 'death-wish') ? 2 : 1, Math.min(keep, dice));   // one die per turn (Death Wish, Last Stand: two)
    diceC.set(encumbered ? 'Encumbered' : keep >= 2 ? "Death's Door (Last Stand)" : dice === 2 ? "Death's Door (Death Wish)" : "Death's Door", dice);
  }
  diceC.floor('at least one', 1);
  const move = Math.max(0, moveC.value), defense = Math.max(0, defC.value);
  return {
    lit, move, defense, dice: Math.max(1, dice), deathsDoor, encumbered,
    why: { move: moveC.done(), defense: defC.done(), dice: diceC.done() },
  };
}

// Fear (Mental injuries; designer, 2026-12-08: §7): only in the dark, the defender's cell when the hit lands.
// Paranoid (their own tier 1, not Numb) and Terrified (a teammate's tier 2 within Mid range; Bad Influence: any
// range) each make the Defense dice count 1 less (at least 1); they stack. A Terrified investigator isn't scared by
// their own Terrified.
export function fearOf(state, board, pl, lit) {
  if (lit) return { paranoid: false, terrified: null };
  const paranoid = activeInjuries(pl).M >= 1 && !playerHas(pl, 'numb');
  const scary = (state?.players ?? []).find((o) => o !== pl && !o.dead && activeInjuries(o).M >= 2
    && (playerHas(o, 'bad-influence') || (board?.grid && cellRange(board.grid, o.pos, pl.pos) <= RANGE.mid)));
  return { paranoid, terrified: scary ?? null };
}

const TYPE_LABEL = { P: 'Physical', M: 'Mental', S: 'Spiritual' };
const STAT_LABEL = { fighting: 'Fighting', faith: 'Faith', arcane: 'Arcane' };

// The Defense pool against a hit of `type` (P/M/S, or null: any), as a calc (designer, 2026-12-08: §6.2). In order:
//   1. each Defense die as counted: Doomed (a raw 6 counts 1), Night Eyes (dark +1, 6 at most), fear (−1 each, at
//      least 1), Rushed (at most 3), Hot-Headed (at most 4);
//   2. + bonus defense (cards: Barrier, Hunker Down, Invoke, Rally...) and a lit candle (+1);
//   3. + light (config.litDefenseBonus, 2) if the defender's cell is lit and a Defense die is slotted;
//   4. + stat defense (Fighting / Faith / Arcane: DEFENSE_MOD) if the pool has anything in it;
//   5. + the TOC's Fighting, always;
//   −  the end-of-turn quirks' −2 (Claustrophobic, Agoraphobic, Creature of Habit, Loner);
//   6. Flickering Lights / Demonic Fire (ctx.ignoreLowest): the lowest die as counted goes; flat terms stay;
//   7. never below 0. (defenseLeftCalc takes off what attacks wore off it.)
// ctx: { state, board, ignoreLowest }. Without a state (old callers): dice, bonuses and the candle only.
export function defenseCalc(pl, type = null, ctx = {}) {
  const { state = null, board = null, ignoreLowest = false, close = false } = ctx;
  const c = calc(`Defense${type ? ` (${TYPE_LABEL[type]})` : ''}`);
  const cfg = state?.config ?? {};
  const lit = state ? playerLit(state, board, pl) : false;
  const dice = pl.defense ?? [];
  // 1. the dice, each as counted.
  const doomed = activeInjuries(pl).S >= 1 && !playerHas(pl, 'numb');   // (Numb: tier 1 does nothing)
  const eyes = playerHas(pl, 'night-eyes') && state && !lit;            // Night Eyes: dark +1; lit, no change
  const fear = state ? fearOf(state, board, pl, lit) : { paranoid: false, terrified: null };
  const fearN = (fear.paranoid ? 1 : 0) + (fear.terrified ? 1 : 0);
  const rushed = pl.mindset === 'rushed';
  const hot = playerHas(pl, 'hot-headed');
  const delta = { doomed: 0, eyes: 0, fear: 0, rushed: 0, hot: 0 };
  const counted = dice.map((d) => {
    let v = d.v;
    if (doomed && v === 6) { delta.doomed += 1 - v; v = 1; }
    if (eyes) { const w = Math.min(6, v + 1); delta.eyes += w - v; v = w; }
    if (fearN) { const w = Math.max(1, v - fearN); delta.fear += w - v; v = w; }
    if (rushed && v > 3) { delta.rushed += 3 - v; v = 3; }
    if (hot && v > 4) { delta.hot += 4 - v; v = 4; }
    return v;
  });
  c.base(dice.length ? `Defense dice ${dice.map((d) => d.v).join(' + ')}` : 'no Defense dice', dice.reduce((a, d) => a + d.v, 0));
  c.add('Doomed: a 6 counts 1', delta.doomed);
  c.add('Night Eyes, in the dark', delta.eyes);
  const fearWho = [fear.paranoid ? 'Paranoid' : null, fear.terrified ? `${fear.terrified.name} Terrified` : null].filter(Boolean).join(', ');
  c.add(`afraid in the dark: ${fearWho}`, delta.fear);
  c.add('Rushed: at most 3 a die', delta.rushed);
  c.add('Hot-Headed: at most 4 a die', delta.hot);
  // 2. bonus defense and the candle.
  const bonus = (pl.bonusDefense ?? []).filter((b) => !b.type || !type || b.type === type);
  for (const b of bonus) c.add(`${b.label ?? 'card'}${b.type ? ` (${TYPE_LABEL[b.type]})` : ''}`, b.v);
  const candle = (pl.carry ?? []).some((it) => it.item === 'candle' && it.lit) ? 1 : 0;   // Shadow People: a lit candle holds the dark back
  c.add('lit candle', candle);
  // The Blessed Votive Candle's light (lights.js): theirs, or a teammate's beside them.
  const flame = state && board && (type === 'M' || type === 'S') ? candleDefense(state, board, pl) : 0;
  c.add('Keep the Flame', flame);
  const toc = state ? tocFightDefense(state) : 0;
  const source = dice.length > 0 || bonus.some((b) => b.v > 0) || candle > 0 || flame > 0 || toc > 0;
  // 3. light.
  if (lit && dice.length) c.add('standing in light', cfg.litDefenseBonus ?? 2);
  // 4. stat defense.
  if (state && type && source && statsOn(state)) {
    const sd = statDefense(state, pl, type);
    if (sd) c.add(`${STAT_LABEL[sd.stat]} ${sd.grade}`, sd.mod);
  }
  // 5. the TOC's Fighting.
  if (toc) c.add(`TOC Fighting ${tocGrade(state, 'fighting')}`, toc);
  // Synergies (synergies.js): Combat Analyst, Litany.
  if (state && type) for (const t of defenseTerms(state, pl, type, { close, lit })) c.add(t.label, t.v);
  for (const p of pl.defensePenalty ?? []) c.add(p.why, -p.v);
  // The Night Hag's Weight (hag.js): −1 Defense each.
  if (pl.weight) c.add(`Weight ${pl.weight} (the Night Hag)`, -(MONSTER_BY_ID['night-hag']?.hag?.def ?? 1) * pl.weight);
  // 6. the lowest die, as counted.
  if (ignoreLowest && counted.length) c.add(ignoreLowest === true ? 'lowest die ignored' : ignoreLowest, -Math.min(...counted));
  c.floor('never below 0', 0);
  return c.done();
}
export const defenseValue = (pl, type = null, ctx = {}) => defenseCalc(pl, type, ctx).value;
// Defense still standing: the pool less what attacks wore off it this turn.
export function defenseLeftCalc(pl, type = null, ctx = {}) {
  const full = defenseCalc(pl, type, ctx);
  const used = pl.defenseUsed ?? 0;
  const value = Math.max(0, full.value - used);
  const terms = used ? [...full.terms, { label: 'worn off by attacks', op: 'add', amount: -Math.min(used, full.value), after: value }] : full.terms;
  return { label: full.label, value, terms, text: calcText(terms, value) };
}
export const defenseLeft = (pl, type = null, ctx = {}) => defenseLeftCalc(pl, type, ctx).value;

const where = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };

// Deal `amount` damage of `type` (P/M/S) to a player. Returns the outcome.
// Survivors in tow (rescue.js): a hit that gets through the escort's defense kills them.
// (And their twists: the Escaped Inmate cancels a monster attack, the Priest takes 1 off a Spiritual hit; a
// Sleepwalker within a space of any hit dies. rescue.js beforeHit / afterHit.)
export function applyDamage(state, board, pl, type, amount, opts, events) {
  // The TOC's Pillar of Light (tocSkills.js): a monster's Close Physical attack on someone standing in it fails; the
  // monster is stunned and, if weak to Holy, takes a weakness hit.
  if (!pl.dead && opts?.attacker) monsterAttacks(state, pl, opts, { log: opts.log });   // synergies: Combat Analyst's count; a sentry or shrine there smashed
  if (!pl.dead && pillarStops(state, board, opts?.attacker, pl, type, opts)) {
    const m = opts.attacker;
    const name = MONSTER_BY_ID[m.kind]?.name ?? 'monster';
    m.stunned = true;
    opts.log?.(state, `The Pillar of Light turns the ${name}'s blow aside from ${pl.name}: the ${name} is stunned.`);
    events?.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source: opts.source, outcome: 'blocked' });
    if (isWeakTo(state, m, 'holy')) holyHit(state, board, m, { log: opts.log, randInt }, events ?? []);
    return 'blocked';
  }
  const hold = {};   // Close Call (closeCall.js): what to put back if a Luck pip blocks it
  if (!state.rescues?.length) {
    const out = takeDamage(state, board, pl, type, amount, opts, events, hold);
    closeCallOffer(state, hold.cc, out, { log: opts.log });
    return out;
  }
  const a = pl.dead || pl.dying ? amount : beforeHit(state, pl, type, amount, opts);
  if (a === null) {
    events?.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source: opts.source, outcome: 'blocked' });
    return 'blocked';
  }
  const out = takeDamage(state, board, pl, type, a, opts, events, hold);
  afterHit(state, board, pl, out, { log: opts.log, randInt }, events ?? []);
  closeCallOffer(state, hold.cc, out, { log: opts.log });
  return out;
}
// `area`: an Area or Global attack (Thin-Skinned).
function takeDamage(state, board, pl, type, amount, { log, source = 'An attack', ignoreLowest = false, area = false, pierce = false, attacker = null }, events, hold = null) {
  if (pl.dead || pl.dying) return 'dead';
  // Quirks: Thin-Skinned takes 1 more from Area and Global attacks; Grave Chill 1 less Spiritual.
  if (area && playerHas(pl, 'thin-skinned')) amount += 1;
  if (type === 'S' && playerHas(pl, 'grave-chill')) amount = Math.max(0, amount - 1);
  if (pl.hiding) {                                         // Hiding Spot (travel.js): out of reach
    log(state, `${source} can't reach ${pl.name}: they're hidden.`);
    events.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source, outcome: 'blocked' });
    return 'blocked';
  }
  if (pl.mods?.negateAll) {                                // Purity Seal
    log(state, `${source} hits ${pl.name} for ${amount}, but the Purity Seal negates it.`);
    events.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source, outcome: 'blocked' });
    return 'blocked';
  }
  // Distant Screams: attacks are avoided for the rest of the turn.
  if (state.flags?.avoidAttacks === state.round && !/Distant Screams/.test(source)) {
    log(state, `${source} would hit ${pl.name}, but the attack is avoided (Distant Screams).`);
    events.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source, outcome: 'blocked' });
    return 'blocked';
  }
  // Spiritual damage tricks (Mourning Veil, Blessed Scapular, Bronze Skull
  // Lantern), through the monster's next turn: the whole hit, before defense.
  const ward = type === 'S' && pl.spiritWard?.round === state.round ? pl.spiritWard : null;
  if (ward) return turnAside(state, board, pl, ward, amount, { log, source }, events);
  // Bright Moon (Global): Mental and Physical rolls −1; against a Beast, Physical +2.
  if (state.global?.id === 'bright-moon' && (type === 'P' || type === 'M')) {
    const beast = state.monsters?.some((m) => MONSTER_BY_ID[m.kind]?.traits.includes('Beast'));
    amount = Math.max(0, amount + (type === 'P' && beast ? 2 : -1));
  }
  // The pool, as it stands when the hit lands (§6.2): light, fear and Night Eyes read the defender's cell now.
  // Flickering Lights (Hazard): Physical damage within 4 ignores the lowest defense die. Demonic Fire (Hellhounds):
  // their attacks ignore it too. (Flat bonuses are never ignored.)
  const lowest = type === 'P' && board && flickeringNear(state, board, pl) ? 'Flickering Lights: lowest die ignored'
    : ignoreLowest ? 'lowest die ignored' : false;
  const close = !!attacker && !area && !!board?.grid && cellRange(board.grid, attacker.pos, pl.pos) <= RANGE.close;   // (Combat Analyst)
  const ownC = defenseLeftCalc(pl, type, { state, board, ignoreLowest: lowest, close });
  const own = ownC.value;
  // Protective: a teammate in Close range can lend their defense (their own pool, light and grades).
  let guardC = null;
  // Guardian Angel (synergies.js): the guard's pool takes this hit, whatever it holds.
  const angel = guardianFor(state, pl);
  if (angel) { guardC = defenseLeftCalc(angel, type, { state, board, close }); guardUsed(angel); }
  const guard = angel ?? (board && state.players.find((o) => {
    if (o === pl || o.dead || o.mindset !== 'protective' || cellRange(board.grid, o.pos, pl.pos) > RANGE.close) return false;
    const gc = defenseLeftCalc(o, type, { state, board });
    if (gc.value <= own) return false;
    guardC = gc;
    return true;
  }));
  const poolC = guard ? guardC : ownC;
  const block = pierce ? 0 : poolC.value;   // pierce: Defense no help (the Sluagh's Soul Pull)
  const user = guard ?? pl;
  const track = INJURY_TRACKS[type];
  const base = { type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: block, source, formula: poolC.text };
  if (block < amount && amount - block === 1 && hold && closeCallReady(state, pl)) {
    hold.cc = closeCallStart(state, pl, user, { type, amount, block, source, pool: poolC });
  }
  user.defenseUsed = (user.defenseUsed ?? 0) + Math.min(block, amount); // attacks wear the defense down
  // Smelling Salts (brews.js): good for one hit of its kind; what it soaked up doesn't wear off the rest of the pool.
  const used = pierce ? [] : (user.bonusDefense ?? []).filter((b) => b.once && (!b.type || b.type === type));
  if (used.length) {
    user.bonusDefense = user.bonusDefense.filter((b) => !used.includes(b));
    user.defenseUsed = Math.max(0, user.defenseUsed - used.reduce((t, b) => t + b.v, 0));
  }
  if (block >= amount) {
    log(state, `${source} hits ${pl.name} for ${amount} ${track.label}: blocked by ${guard ? `${guard.name}'s defense (${angel ? 'Guardian Angel' : 'Protective'})` : 'defense'} ${block} (${block - amount} left). [${poolC.text}]`);
    events.push({ ...base, outcome: 'blocked' });
    return 'blocked';
  }
  delete pl.tossed;                                         // Toss lasts until the next injury
  if (atDeathsDoor(pl)) {
    const out = killPlayer(state, pl, { log, text: `${source} hits ${pl.name} for ${amount} ${track.label} (defense ${block}). ${pl.name} was at Death's Door, at ${where(board, pl.pos)}` });
    events.push({ ...base, outcome: out });
    return out;
  }
  const inj = injuries(pl);
  // Glass Jaw (quirk): the first Physical hit through each game gives two tiers.
  const jaw = type === 'P' && playerHas(pl, 'glass-jaw') && !pl.jawHit;
  if (jaw) pl.jawHit = true;
  inj[type] = Math.min(DEATHS_DOOR, inj[type] + (jaw ? 2 : 1));
  if (jaw) log(state, `Glass Jaw: ${pl.name} takes it badly.`);
  shakeLoose(state, pl, log);
  dropObol(state, pl, log, events);   // Butterfingers (quirk)
  const tier = track.tiers[inj[type] - 1];
  log(state, `${source} hits ${pl.name} for ${amount} ${track.label} (defense ${block}: ${poolC.text}): ${tier.name}. ${tier.text}.`);
  events.push({ ...base, outcome: 'injured', tier: inj[type] });
  return 'injured';
}

// The game's seeded dice (the same mulberry32 as rules.js random, on state.rng), for the Wounded Deputy's roll.
function randInt(state, n) {
  let t = (state.rng = (state.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
}

// Blueprints (Engineering, designer 2026-12-03): a new injury shakes every locked part loose. A built one stays built.
export function shakeLoose(state, pl, log) {
  for (const item of pl.inventory?.equipment ?? []) {
    const lost = Object.entries(item.bp ?? {}).filter(([, parts]) => parts.some((v) => v));
    if (!lost.length) continue;
    item.bp = {};
    item.bpWide = {};
    log(state, `The jolt shakes ${pl.name}'s half-built ${item.label ?? item.id} apart: every part is loose again.`);
  }
}

// A player would die. Sacrifice (Sacrificial Fetish): if they, or a teammate,
// carry the Fetish and an Obol to pay for it, the game waits for the carrier
// to decide (the 'sacrifice' action); until then the player is down ('dying':
// nothing more can hurt them). Otherwise they die. Returns 'dying' or 'killed'.
export function killPlayer(state, pl, { log, text }) {
  if (state.tutorial) return tutorialDowned(state, pl, { log, text });   // never dies in the tutorial (tutorialNight.js)
  if (sacrificeCarrier(state, pl)) {
    pl.dying = true;
    (state.sacrifice ??= []).push({ seat: pl.seat });
    log(state, `${text}, and falls. The Sacrificial Fetish could save them…`);
    return 'dying';
  }
  pl.dead = true;
  log(state, `${text}, and dies.`);
  dropCarried(state, pl, log);
  return 'killed';
}
// A dead investigator's objective items fall where they died, for the others
// to pick up (stepping onto the space).
export function dropCarried(state, pl, log) {
  if (!pl.carry?.length) return;
  const ob = (state.objective ??= { delivered: {} });
  ob.dropped = [...(ob.dropped ?? []), ...pl.carry.map((thing) => ({ ...thing, cell: pl.pos }))];
  log(state, `${pl.name}'s ${pl.carry.map((c) => c.item.replace(/-/g, ' ')).join(', ')} ${pl.carry.length === 1 ? 'falls' : 'fall'} to the ground where they died.`);
  pl.carry = [];
}
// Who can pay for the Sacrifice to save `pl`: pl themselves first, then the
// teammates in seat order (alive, carrying the Fetish, holding an Obol).
export function sacrificeCarrier(state, pl) {
  const can = (o) => !o.dead && (o === pl || !o.dying) && o.inventory.equipment.some((it) => it.id === 'sacrificial-fetish')
    && o.inventory.obolcraft.length >= 1;
  return [pl, ...state.players.filter((o) => o !== pl)].find(can) ?? null;
}

// A Spiritual hit on a warded player, turned aside (see applyDamage):
//   heal     Weeping Barrier: one Spiritual tier healed instead of taken.
//   reflect  Wrathful Penance: the amount back at the monster as Holy damage
//            (through toughness; a Holy weakness counts a hit).
//   backlash Spiritual Backlash: the amount goes to the chosen monster
//            (untyped, through toughness) or teammate (a Spiritual hit on them,
//            their defense applies).
function turnAside(state, board, pl, ward, amount, { log, source }, events) {
  const base = { type: 'damage', seat: pl.seat, cell: pl.pos, attack: 'S', amount, defense: 0, source };
  if (ward.kind === 'heal') {
    const inj = injuries(pl);
    const had = inj.S;
    if (!playerHas(pl, 'grave-chill')) inj.S = Math.max(0, inj.S - 1);   // (Grave Chill: no Spiritual healing)
    log(state, `${source} hits ${pl.name} for ${amount} Spiritual, but the Weeping Barrier turns it to healing: ${had && inj.S < had ? `Spiritual injury down to tier ${inj.S}` : 'nothing it can heal'}.`);
    events.push({ ...base, outcome: 'healed' });
    return 'healed';
  }
  const ctx = { log };
  const toMonster = (m, kind, what) => {
    if (!m) { log(state, `${source} hits ${pl.name} for ${amount} Spiritual, turned aside by the ${what}, but there is no monster to take it.`); return; }
    log(state, `${source} hits ${pl.name} for ${amount} Spiritual: the ${what} turns it on the ${MONSTER_BY_ID[m.kind]?.name ?? 'monster'}${kind ? ' as Holy damage' : ''}.`);
    hurtMonster(state, board, m, 1, kind, () => amount, ctx, events);
  };
  if (ward.kind === 'reflect') {
    // At the monster: the nearest one to you.
    const m = [...(state.monsters ?? [])].sort((a, b) => cellRange(board.grid, pl.pos, a.pos) - cellRange(board.grid, pl.pos, b.pos))[0];
    toMonster(m, 'holy', 'Wrathful Penance');
    events.push({ ...base, outcome: 'reflected' });
    return 'reflected';
  }
  // Backlash.
  const mate = ward.onto?.seat !== undefined ? state.players[ward.onto.seat] : null;
  if (mate && !mate.dead) {
    log(state, `${source} hits ${pl.name} for ${amount} Spiritual: the Spiritual Backlash sends it to ${mate.name}.`);
    events.push({ ...base, outcome: 'redirected' });
    applyDamage(state, board, mate, 'S', amount, { log, source: `${source} (Spiritual Backlash)` }, events);
    return 'redirected';
  }
  toMonster((state.monsters ?? []).find((m) => m.id === ward.onto?.monster), null, 'Spiritual Backlash');
  events.push({ ...base, outcome: 'redirected' });
  return 'redirected';
}
