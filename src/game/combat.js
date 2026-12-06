// Combat: defense, damage and injuries (Player Mat rules).
//
// - Each turn a player slots rolled dice into Movement and Defense slots.
//   Defense slots: the TOC's Fighting (toc.js). Defense dice stay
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
import { MONSTER_BY_ID } from './cards/monsters.js';
import { flickeringNear } from './eventPlay.js';
import { hurtMonster, holyHit } from './equipmentPlay.js';
import { playerHas } from './cards/quirks.js';
import { dropObol } from './quirkRules.js';
import { beforeHit, afterHit } from './rescue.js';
import { defenseSlots } from './toc.js';
import { pillarStops, pillarLights } from './tocSkills.js';
import { isWeakTo } from './rakshasa.js';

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

// What the current player may use this turn, after injuries.
export function turnLimits(state, board, pl) {
  const inj = activeInjuries(pl);
  // (A Pillar of Light lights its space: tocSkills.js.)
  const lit = (board.light[pl.pos] ?? 0) >= state.config.litThreshold || pillarLights(state, pl.pos);
  const cfg = state.config;
  // Numb (quirk): the first tier of an injury does nothing (Sprained, Paranoid; Doomed in defenseValue).
  const numb = playerHas(pl, 'numb');
  let move = lit ? Math.max(cfg.litSlots, cfg.moveSlots) : cfg.moveSlots;
  if (inj.P >= 2) move--;                                   // Hobbled
  // Defense slots: the TOC's Fighting (toc.js; designer, 2026-12-05): no TOC 1, lit or not; B 1 (2 lit); A 2; S 2 (3
  // lit); SS 3. config.defenseSlots (old saves, tests) adds to it from 1. (Night Eyes moves the dice: defenseValue.)
  let defense = defenseSlots(state, lit) + ((cfg.defenseSlots ?? 1) - 1);
  if (inj.M >= 1 && !numb) defense--;                       // Paranoid
  // Terrified teammates nearby cost one defense slot (Bad Influence: at any range).
  const terrifiedNear = state.players.some((o) => o !== pl && !o.dead && activeInjuries(o).M >= 2
    && (playerHas(o, 'bad-influence') || cellRange(board.grid, o.pos, pl.pos) <= RANGE.mid));
  if (terrifiedNear) defense--;
  if (playerHas(pl, 'hot-headed')) defense = Math.min(defense, 1);   // Hot-Headed: one Defense die at most
  let dice = state.blackCount - (pl.lostBlack ?? 0);           // black dice exhausted for good
  // Night Owl (quirk): a die fewer before midnight, one more from it.
  if (playerHas(pl, 'night-owl')) dice += state.midnightDone ? 1 : -1;
  if (inj.P >= 1 && !numb) dice--;                          // Sprained: one die in reserve
  const deathsDoor = !!pl.seized || Object.values(inj).some((t) => t >= DEATHS_DOOR);   // Seized: at Death's Door too
  // Encumbered (Enveloped by a Shambler, and the like): one die a turn too, though not injured.
  const encumbered = !!pl.encumbered || (pl.enveloped !== undefined && pl.enveloped !== null);
  if (deathsDoor || encumbered) dice = deathsDoor && !encumbered && playerHas(pl, 'death-wish') ? 2 : 1;   // one die per turn (Death Wish: two)
  return {
    lit, move: Math.max(0, move), defense: Math.max(0, defense), dice: Math.max(1, dice), deathsDoor, encumbered, terrifiedNear,
  };
}

// The total a player's committed defense dice block (Doomed: 6s count as 1),
// plus equipment's bonus defense for that damage type (or any type).
export function defenseValue(pl, type = null) {
  if (type && pl.mods?.noDefense === type) return 0;       // Ominous Illumination
  const doomed = activeInjuries(pl).S >= 1 && !playerHas(pl, 'numb');   // (Numb: tier 1 does nothing)
  const rushed = pl.mindset === 'rushed';                  // Rushed: defense dice count at most 3
  // Night Eyes (quirk; reworked 2026-12-05): starting the turn in the dark, each Defense die counts 1 higher (6 at
  // most); starting it lit, 1 lower (pl.turnLit, set as the turn's dice are rolled).
  const eyes = playerHas(pl, 'night-eyes') && pl.turnLit !== undefined ? (pl.turnLit ? -1 : 1) : 0;
  const face = (v) => (eyes ? Math.max(1, Math.min(6, v + eyes)) : v);
  const dice = (pl.defense ?? []).reduce((a, d) => a + Math.min(rushed ? 3 : 99, doomed && d.v === 6 ? 1 : face(d.v)), 0);
  const bonus = (pl.bonusDefense ?? []).filter((b) => !b.type || !type || b.type === type).reduce((a, b) => a + b.v, 0);
  const candle = (pl.carry ?? []).some((c) => c.item === 'candle' && c.lit) ? 1 : 0;   // Shadow People: a lit candle holds the dark back
  return dice + bonus + candle;
}

// Defense still standing this turn: the total less what attacks wore off it.
export const defenseLeft = (pl, type = null) => Math.max(0, defenseValue(pl, type) - (pl.defenseUsed ?? 0));

const where = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };

// Deal `amount` damage of `type` (P/M/S) to a player. Returns the outcome.
// Survivors in tow (rescue.js): a hit that gets through the escort's defense kills them.
// (And their twists: the Escaped Inmate cancels a monster attack, the Priest takes 1 off a Spiritual hit; a
// Sleepwalker within a space of any hit dies. rescue.js beforeHit / afterHit.)
export function applyDamage(state, board, pl, type, amount, opts, events) {
  // The TOC's Pillar of Light (tocSkills.js): a monster's Close Physical attack on someone standing in it fails; the
  // monster is stunned and, if weak to Holy, takes a weakness hit.
  if (!pl.dead && pillarStops(state, board, opts?.attacker, pl, type, opts)) {
    const m = opts.attacker;
    const name = MONSTER_BY_ID[m.kind]?.name ?? 'monster';
    m.stunned = true;
    opts.log?.(state, `The Pillar of Light turns the ${name}'s blow aside from ${pl.name}: the ${name} is stunned.`);
    events?.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source: opts.source, outcome: 'blocked' });
    if (isWeakTo(state, m, 'holy')) holyHit(state, board, m, { log: opts.log, randInt }, events ?? []);
    return 'blocked';
  }
  if (!state.rescues?.length) return takeDamage(state, board, pl, type, amount, opts, events);
  const a = pl.dead || pl.dying ? amount : beforeHit(state, pl, type, amount, opts);
  if (a === null) {
    events?.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: amount, source: opts.source, outcome: 'blocked' });
    return 'blocked';
  }
  const out = takeDamage(state, board, pl, type, a, opts, events);
  afterHit(state, board, pl, out, { log: opts.log, randInt }, events ?? []);
  return out;
}
// `area`: an Area or Global attack (Thin-Skinned).
function takeDamage(state, board, pl, type, amount, { log, source = 'An attack', ignoreLowest = false, area = false }, events) {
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
  let own = Math.max(0, defenseValue(pl, type) - (pl.defenseUsed ?? 0));
  // Flickering Lights (Hazard): Physical damage within 4 ignores the lowest defense die.
  // Demonic Fire (Hellhounds): their attacks ignore it too.
  if (((type === 'P' && board && flickeringNear(state, board, pl)) || ignoreLowest) && pl.defense?.length) own = Math.max(0, own - Math.min(...pl.defense.map((d) => d.v)));
  // Protective: a teammate in Close range can lend their defense.
  const guard = board && state.players.find((o) => o !== pl && !o.dead && o.mindset === 'protective'
    && cellRange(board.grid, o.pos, pl.pos) <= RANGE.close && Math.max(0, defenseValue(o, type) - (o.defenseUsed ?? 0)) > own);
  const block = guard ? Math.max(0, defenseValue(guard, type) - (guard.defenseUsed ?? 0)) : own;
  const user = guard ?? pl;
  const track = INJURY_TRACKS[type];
  const base = { type: 'damage', seat: pl.seat, cell: pl.pos, attack: type, amount, defense: block, source };
  user.defenseUsed = (user.defenseUsed ?? 0) + Math.min(block, amount); // attacks wear the defense down
  if (block >= amount) {
    log(state, `${source} hits ${pl.name} for ${amount} ${track.label}: blocked by ${guard ? `${guard.name}'s defense (Protective)` : 'defense'} ${block} (${block - amount} left).`);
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
  log(state, `${source} hits ${pl.name} for ${amount} ${track.label} (defense ${block}): ${tier.name}. ${tier.text}.`);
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
