// Using Equipment (any time during your turn), and the monster's side of it:
// health, toughness, its weakness track, immunities and the "this turn"
// effects equipment puts on it.
//
// The action:
//   { type: 'use', item, ability, dice: [pool indices], target?: { monster: id } | { seat } }
// - item: index into your Equipment; ability: index into its abilities.
// - dice: exactly the ability's dice count, from your rolled dice that aren't
//   spent or slotted; their total must meet its requirement (cards/requirements.js).
// - Obol costs are paid from your Alchemy, any colour (most plentiful first).
// - Range is measured from you to the target (Close 1, Mid 2, Long any).
//
// Each ability's `fx` (cards/equipment.js) says what happens. Abilities marked
// `manual` are paid for and logged, and resolved at the table for now.
//
// Monster state (set at spawn): hp (null = ∞), tough (base toughness),
// toughLost (from its weakness track), weakHits, trackDone, diceLost,
// disabled { abilityName: rounds | true }, and `mods` for this turn:
//   toughDown, toughZero, moveDown, immobile, halve, blind, capDie, bonusNext
// mods last until the monster has acted at the end of the round.
import { twinFalls } from './twinShades.js';
import { memberFalls, nightBreaks, veiled } from './longDark.js';
import { freeSoul } from './sluagh.js';
import { groveBlow, groveDies } from './yaksha.js';
import { ahoolReach, letGo, groundAhool } from './ahool.js';
import { SHADE_DARK, shadeLight, shadeNote, refreshShades } from './shade.js';
import { coverTough } from './hidebehind.js';
import { inWall, kageTough } from './kage.js';
import { winBack } from './borrowed.js';
import { addLight, lightTargets, picksSpace, beamPierce, flareLit, lanternUp } from './lights.js';
import { canSee } from './sight.js';
import { courtFlees } from './redMonarch.js';
import { settleRescues, signal, signalBlocked, call, strapIn, inTow } from './rescue.js';
import { EQUIPMENT_BY_ID, BACKFIRE } from './cards/equipment.js';
import { STATS, GRADES, GRADE_MOD, SPEED_MOD, ENG_RANGE, ENG_POTENCY } from './cards/characters.js';
import { marksmanship } from './toc.js';
import { statsOn, characterOf } from './stats.js';
import { playerHas } from './cards/quirks.js';
import { isKeepsake } from './quirkRules.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { cutsBrambles, bramblesAt, hurtBrambles, thicket, BRAMBLE_HP } from './eventPlay.js';
import { shamblerHit } from './shambler.js';
import { throwOff, wakes, wakingBlow } from './mare.js';
import { isCoach, isDriver, theCoach } from './deathCoach.js';
import { feed } from './preta.js';
import { spilled } from './kappa.js';
import { shyHorses, loosenPin, cartBroken } from './ankou.js';
import { loosen } from './erlking.js';
import { woundedThisRound, noteWound } from './ghul.js';
import { noteGrudge } from './golem.js';
import { sabotages, dropLoot, gremlinDies } from './gremlin.js';
import { legsTargets, strikeLegs } from './manananggal.js';
import { isWeakTo, noteDamage, trickBlocks, isIllusion, dispelIllusion, clearIllusions, realMonsters } from './rakshasa.js';
import { knownMonster } from './objectives/scripts.js';
import { isMinion, minionsLeft, huntedMonster } from './minions.js';
import { checkRequirement } from './cards/requirements.js';
import { RANGE, cellRange, INJURY_TRACKS, DEATHS_DOOR } from './cards/injuries.js';
import { injuries, atDeathsDoor, killPlayer } from './combat.js';
import { doorsAround, anyDoor } from './doors.js';
import { edgeKey } from '../core/state.js';
import { shroudTough } from './nachzehrer.js';
import { strikeNow, SWARM_HP, DOOR_HP, pullBlocked, pullMonster, cancelIntent } from './monsterTurn.js';
import { hitMods, afterHit, reachBonus, reloadMods, keepThrown, freeReload, doorBonus, noteDoorBy, saltBonus } from './synergies.js';

const REACH = { close: RANGE.close, mid: RANGE.mid, long: Infinity, self: 0, all: Infinity, any: Infinity };
// Long only reaches 3 spaces or more (not Close or Mid).
const MIN_REACH = { long: RANGE.mid + 1 };

// --- character stats on skills (docs/STATS_AND_CARDS_SPEC.md) ------------------------------------
// Each skill has at most one badged number (ability.stat: { id, n badges, on: fx field }). The player's
// grade in that stat moves it: max(1, printed + modifier × badges), B = printed (the game as it was).
// Character stats off (config.stats false), or a player with no character: everyone is B.
export { statsOn, characterOf };

// --- Equipment quality (the TOC's Engineering; docs/TOC.md, designer 2026-12-05) -----------------------------------
// A card dealt at Scouting or in a Care Package can be +1 or +2 (item.quality). Its holder plays every skill on it as
// if their grade in that skill's stat were 1 or 2 grades higher: every grade rule moves (the badged number, Legendary
// minimum grades, spells' backfire, Engineering's Range and Potency, the Rites' half cost below B, a Sniper Shot's
// bracket). Past SS only the badge's modifier keeps climbing (+4, +5); every other rule stops at SS.
// abilityAt hands out the skill with `quality` on it (a Reload or Build view: on its `of` too).
export const qualityOf = (a) => a?.quality ?? a?.of?.quality ?? 0;
export const withQuality = (a, item) => (a && item?.quality ? { ...a, quality: item.quality } : a);
// The holder's grade in `stat` for this skill: their own (B with no character or stats off), raised by its quality
// (at most SS). `step`: how far past SS the quality would take it (the badge keeps climbing by that).
export function skillGrade(state, pl, stat, a = null) {
  const ch = characterOf(state, pl);
  const own = GRADES.indexOf(statsOn(state) && ch ? ch.stats?.[stat] ?? 'B' : 'B');
  const v = own + qualityOf(a);
  return { grade: GRADES[Math.min(GRADES.length - 1, v)], over: Math.max(0, v - (GRADES.length - 1)) };
}
const skillMod = (state, pl, stat, a) => { const g = skillGrade(state, pl, stat, a); return (GRADE_MOD[g.grade] ?? 0) + g.over; };

// --- the TOC's Marksmanship (docs/TOC.md, 2026-12-05) --------------------------------------------------------------
// A projectile: a damage skill with the Marksmanship badge that's fired or thrown (every shot, the shotguns' Close
// shots, Javelin, Hurl, Sling, Splash, Brine Jet); not the Close stabs (Pierce: close and no reload).
export const isProjectile = (a) => !!a && a.stat?.id === 'marksmanship' && a.fx?.dmg !== undefined && (a.range !== 'close' || a.limit === 'reload');
// A projectile weapon: a card with a projectile on it (its other reloads ease too: the Flare Gun's Illuminate and
// Signal, the Dragon's Breath Shotgun's Breach); not the heavy melee weapons' or the Pocket Watch's.
export const projectileWeapon = (card) => !!card?.abilities?.some(isProjectile);
// One pip easier: '4+' → '3+', '6' → '5+'.
const easier = (req, n) => {
  if (!n) return req;
  const m = /^(\d)\+?$/.exec(String(req));
  return m ? `${Math.max(2, Number(m[1]) - n)}+` : req;
};
// A projectile's reach moved by the TOC (A, S +1; SS +2): Close shots and Mid reach further, Long fires from closer.
export const reachOf = (state, a) => {
  const plus = isProjectile(a) ? marksmanship(state).range : 0;
  const reach = REACH[a.range] ?? RANGE.close;
  return { reach: reach + plus, min: Math.max(0, (MIN_REACH[a.range] ?? 0) - plus) };
};
// How this player's grade moves this skill's number: { id, n, on, grade, label, mod, shift } (shift =
// modifier × badges), or null for a skill with no badge.
export function statShift(state, pl, ability) {
  const st = ability?.stat;
  if (!st) return null;
  const ch = characterOf(state, pl);
  const { grade } = skillGrade(state, pl, st.id, ability);
  const quality = qualityOf(ability);
  // Engineering: its own ladder (Potency), not the usual ±1 a grade. Speed: its own ladder too (SPEED_MOD; designer,
  // 2026-12-08: Close Gap follows it). No character, no card quality: printed (B).
  const mod = !ch && !quality ? 0 : st.id === 'engineering' ? ENG_POTENCY[grade] ?? 0
    : st.id === 'speed' ? (SPEED_MOD[grade] ?? 0) + skillGrade(state, pl, st.id, ability).over : skillMod(state, pl, st.id, ability);
  // `soft` (Faith on the Rites): below B it costs half, rounded down (E and D −1, C 0).
  const full = mod * st.n;
  const shift = st.soft && full < 0 ? -Math.floor(-full / 2) : full;
  return { ...st, grade, quality, label: STATS.find((x) => x.id === st.id)?.label ?? st.id, mod, shift };
}
// Legendary skills (designer, 2026-12-03): a minimum grade in a stat to use at all. Why not, or null. No character
// (or Character stats off) counts as B.
export function gradeBlocks(state, pl, ability) {
  const need = ability?.minGrade;
  if (!need) return null;
  // One stat, or a choice of stats (the Flamethrower: Alchemy or Engineering): the best of them counts.
  const stats = [need.stat].flat();
  const grades = stats.map((st) => skillGrade(state, pl, st, ability).grade);
  const has = grades.reduce((b, g) => (GRADES.indexOf(g) > GRADES.indexOf(b) ? g : b));
  if (GRADES.indexOf(has) >= GRADES.indexOf(need.grade)) return null;
  const label = stats.map((st) => STATS.find((x) => x.id === st)?.label ?? st).join(' or ');
  return `${ability.name} needs ${label} ${need.grade} or better (${pl.name} is ${has})`;
}
// The skill's fx with its badged number at this player's value. A number is replaced (`working` says
// how); 'die' / 'sum' / 'face' damage keeps its word and carries `dmgShift`, applied once the dice are known.
export function scaledFx(fx, ability, pl, state) {
  const s = statShift(state, pl, ability);
  if (!fx || !s || !s.shift) return fx;
  const v = fx[s.on];
  if (s.on === 'dmg' && (v === 'die' || v === 'sum' || v === 'face' || v === 'high')) return { ...fx, dmgShift: s.shift, working: s };
  if (typeof v !== 'number') return fx;
  return { ...fx, [s.on]: Math.max(1, v + s.shift), working: { ...s, printed: v } };
}
// "5 − 2 (Marksmanship D) = 3", "18 − 6 (Marksmanship D × 3) = 12" (at least 1).
export function workingText(w, printed, final) {
  return `${printed} ${w.shift < 0 ? '−' : '+'} ${Math.abs(w.shift)} (${w.label} ${w.grade}${w.quality ? ` with the card's +${w.quality}` : ''}${w.n > 1 ? ` × ${w.n}` : ''}${w.soft && w.mod < 0 ? ', halved' : ''}) = ${final}`;
}
// A damage skill's damage before anything else touches it: the dice or the number, then the stat.
// Quirks on a skill's damage, after the stat: Hot-Headed +1 on Fighting skills, Non-Confrontational −2 (at least 1).
// An Overwatch shot's damage, fixed when it is set (synergies.js): the badged number (or the dice's), then quirks.
export const shotDamage = (state, pl, a, values) => quirkDamage(pl, a, baseDamage(scaledFx(a.fx, a, pl, state), values).dmg);
function quirkDamage(pl, a, dmg) {
  if (!pl?.quirks?.length) return dmg;
  if (playerHas(pl, 'hot-headed') && a?.stat?.id === 'fighting') dmg += 1;
  if (playerHas(pl, 'non-confrontational')) dmg = Math.max(1, dmg - 2);
  return dmg;
}
function baseDamage(fx, values) {
  // 'face' (Rites): the matching dice's face, × faceX (the Bone Rosary: × 2).
  const raw = fx.dmg === 'die' ? values[0] ?? 0 : fx.dmg === 'sum' ? values.reduce((x, y) => x + y, 0)
    : fx.dmg === 'face' ? (values[0] ?? 0) * (fx.faceX ?? 1)
    : fx.dmg === 'high' ? Math.max(0, ...values) : fx.dmg;   // 'high': the higher die (the Nail Gun)
  const dmg = (fx.dmgShift ? Math.max(1, raw + fx.dmgShift) : raw) + (fx.dmgPlus ?? 0);   // (Swing: +1)
  const printed = fx.dmgShift ? raw : fx.working?.on === 'dmg' ? fx.working.printed : null;
  return { dmg, working: printed !== null && fx.working ? workingText(fx.working, printed, dmg) : null };
}

// Give a newly spawned card monster its fighting state.
export function armMonster(monster) {
  const card = MONSTER_BY_ID[monster.kind];
  if (!card) return;
  monster.hp = card.hp ?? null;
  monster.maxHp = card.hp ?? null;
  monster.tough = card.toughness ?? null;     // null = ∞ (nothing gets through)
  monster.toughLost = 0;
  monster.weakHits = 0;
  monster.trackDone = [];
  monster.diceLost = 0;
  monster.disabled = {};
  monster.mods = {};
}

// The Ninth Nail's Fix: held fast (monster.trap { fast: true }) with no toughness while it lasts.
export const nailed = (monster) => !!monster.trap?.fast && ((monster.immobileRounds ?? 0) > 0 || !!monster.mods?.trapHeld);

// Nothing can be aimed at it, and nothing harms it: Kage-onna in her wall (kage.js), the Long Dark behind its family (longDark.js).
export const untouchable = (monster) => inWall(monster) || veiled(monster);

// Effective toughness right now.
export function toughnessOf(monster) {
  if (untouchable(monster)) return Infinity;
  if (monster.mods?.toughZero || nailed(monster) || monster.pyre > 0) return 0;   // (Pyre: the Witch Hunter's Sword)
  if (monster.tough === null || monster.tough === undefined) return Infinity;
  if (monster.shadow === 'lit') return 0;   // the Shade in the light (shade.js)
  if (spilled(monster)) return 0;          // the Kappa, its dish spilled (kappa.js)
  const dark = monster.shadow === 'dark' ? SHADE_DARK : 0;   // ... and in the dark
  return Math.max(0, monster.tough + dark + coverTough(monster) + kageTough(monster) - (monster.toughLost ?? 0) - (monster.mods?.toughDown ?? 0) - (monster.hoisted ? 2 : 0) - (monster.hagLit ?? 0) + shroudTough(monster));   // (hoisted: the Spring Snare; shroudTough: the Nachzehrer fed, nachzehrer.js)
}

// The target monster's action roll this turn (all its dice added), for Choke.
export const actionRoll = (monster) => (monster.intents ?? []).reduce((a, i) => a + (i.roll ?? 0), 0);

// Is the item's ability available (not spent by 1️⃣)? (A fired gun isn't spent:
// it offers its Reload instead, see abilityAt.)
export const abilityReady = (item, k) => !(item.spent ?? []).includes(k) || EQUIPMENT_BY_ID[item.id]?.abilities[k]?.limit === 'reload';

// --- Reloading (firearms and crossbows: limit 'reload') ---------------------------
// Firing empties the skill (item.empty); until it's reloaded the skill is offered
// as "Reload <skill>": one die [4+]. Reloaded, it's ready on the player's next
// turn; with a 6 it's a quick reload, ready to fire again at once.
export const RELOAD_REQ = '4+';
export const QUICK_RELOAD = 6;
export const isEmpty = (item, k) => {
  const a = EQUIPMENT_BY_ID[item.id]?.abilities[k];
  return a?.limit === 'reload' && ((item.empty ?? []).includes(k) || (item.spent ?? []).includes(k));   // (spent: a save from before reloading)
};
// The skill as it stands: the printed one, or its Reload while it's empty.
// (`who`: { state, pl }: the holder, for Engineering's Range and the TOC's Marksmanship.) A card with a quality
// (+1 / +2) hands out its skills with `quality` on them (skillGrade).
export function abilityAt(item, k, who = null) {
  const card = EQUIPMENT_BY_ID[item.id];
  const a = withQuality(card?.abilities[k], item);
  if (!a) return a;
  // A Blueprint not yet built: its skill is "Build …", one die into an empty slot (`who`: { state, pl }, for Range).
  if (a.blueprint && !item.built?.[k]) return buildView(item, k, a, who ? engRange(who.state, who.pl, a) : 0);
  if (!isEmpty(item, k)) return a;
  const { req, quick } = reloadFor(who?.state, card, a, who?.pl ?? null);
  return {
    range: 'self', kind: null, name: a.reloadName ?? `Reload ${a.name}`, dice: 1, req, quick, obols: 0, limit: 'empty', of: a,
    text: `Ready again on your next turn. With a ${quick === 6 ? '6' : `${quick} or 6`}: quick reload, fire again now.`,
    fx: { target: 'self', reload: true },
  };
}
// A Reload's requirement and its quick-reload face: printed ([4+], a 6), eased by the TOC's Marksmanship on a
// projectile weapon (B: one pip; S: quick on a 5 or 6).
export function reloadFor(state, card, a, pl = null) {
  const base = a.reloadReq ?? RELOAD_REQ;
  if (!state || !projectileWeapon(card)) return { req: base, quick: QUICK_RELOAD };
  const m = marksmanship(state);
  const r = pl ? reloadMods(state, pl) : { ease: 0, quick: QUICK_RELOAD };   // Run and Gun (synergies.js)
  return { req: easier(base, m.ease + r.ease), quick: Math.min(QUICK_RELOAD, m.quick, r.quick) };
}
// --- Engineering (designer, 2026-12-03) --------------------------------------------------------------------------
// Counterweight: two dice adding up to 7 ('counterweight'; cards/requirements.js). Blueprint: a row of slots
// (`blueprint: ['1-2', '3-4', '5-6']`); one die at a time goes into an empty slot it fits and stays there, turn after
// turn (item.bp[k]); with every slot filled the invention is built (item.built[k]) and its skill can be used whenever
// you like, at no further cost. A new injury shakes every part loose (combat.js); a built invention stays built.
// Range (cards/characters.js ENG_RANGE): +n lets n parts go into a slot one face wider; −1 narrows the widest slot.
export const engRange = (state, pl, a = null) => {
  if (!characterOf(state, pl) && !qualityOf(a)) return 0;
  return ENG_RANGE[skillGrade(state, pl, 'engineering', a).grade] ?? 0;
};
// The requirement for this player: at Range +2 a Counterweight takes 6 to 8.
// The requirement for this player: Counterweight widens with Engineering's Range; a skill with `reqByGrade` (the Sniper
// Shots: Marksmanship) takes its bracket from the holder's grade in that stat (B with stats off).
export const reqFor = (state, pl, a) => {
  if (a?.reqByGrade) return a.reqByGrade[skillGrade(state, pl, a.reqByGrade.stat, a).grade] ?? a.req;
  return a?.req === 'counterweight' && engRange(state, pl, a) >= 2 ? 'counterweight 6-8' : a?.req;
};
// An offensive spell's backfire chance for this player (cards/equipment.js BACKFIRE): the highest die face that backfires, 0 for none.
export const backfireOn = (state, pl, a) => {
  if (!a?.spell) return 0;
  return BACKFIRE[skillGrade(state, pl, 'arcane', a).grade] ?? 0;
};
export function blueprintSlots(a, range = 0) {
  const slots = a.blueprint.map((t) => { const [lo, hi] = String(t).split('-').map(Number); return { lo, hi: hi ?? lo, label: t }; });
  if (range < 0) {
    const w = slots.reduce((b, s, i) => (s.hi - s.lo > slots[b].hi - slots[b].lo ? i : b), 0);
    if (slots[w].hi > slots[w].lo) slots[w] = { ...slots[w], hi: slots[w].hi - 1, label: slots[w].hi - 1 === slots[w].lo ? `${slots[w].lo}` : `${slots[w].lo}-${slots[w].hi - 1}` };
  }
  return slots;
}
// Where a die showing v would go: { i, wide } (the narrowest slot it fits; else, with Range left, one a face wider).
export function blueprintFit(item, k, a, range, v) {
  const parts = item.bp?.[k] ?? [];
  const empty = blueprintSlots(a, range).map((s, i) => ({ ...s, i })).filter((s) => parts[s.i] === undefined || parts[s.i] === null);
  const exact = empty.filter((s) => v >= s.lo && v <= s.hi).sort((x, y) => (x.hi - x.lo) - (y.hi - y.lo))[0];
  if (exact) return { i: exact.i, wide: false };
  if (Math.max(0, range) - (item.bpWide?.[k] ?? 0) > 0) {
    const w = empty.find((s) => v >= s.lo - 1 && v <= s.hi + 1);
    if (w) return { i: w.i, wide: true };
  }
  return null;
}
export const blueprintProgress = (item, k, a, range = 0) => blueprintSlots(a, range)
  .map((s, i) => `[${s.label}${item.bp?.[k]?.[i] ? ` ✓${item.bp[k][i]}` : ''}]`).join(' ');
function buildView(item, k, a, range) {
  const faces = [1, 2, 3, 4, 5, 6].filter((v) => blueprintFit(item, k, a, range, v));
  return {
    range: 'self', kind: null, name: `Build ${a.name}`, dice: 1, req: faces.length ? faces.join(',') : 'none', obols: 0, limit: null, of: a,
    text: `Lock a die into the blueprint: ${blueprintProgress(item, k, a, range)}. Once every slot is filled, ${a.name} can be used whenever you like.`,
    fx: { target: 'self', build: true },
  };
}
// Floodwater (the Pipe Wrench) on a space right now.
export const flooded = (state, cell) => (state.hazards ?? []).some((h) => h.id === 'flood' && h.cell === cell && !h.used && !(h.until !== undefined && state.round >= h.until));
// The Tripwire Alarm: how many dice each player sets, by the setter's Engineering.
const TRIP_DICE = { E: 1, D: 2, C: 3, B: 4, A: 5, S: 6, SS: 99 };

// Reloaded with a 3-5 this turn: it fires on the player's next turn.
export const reloadedThisTurn = (state, item, k) => item.reloadedTurn?.[k] === state.turn;
// Every skill can be used once a turn; each card in hand has its own (two of the
// same card: each once). item.usedTurn: { ability index: the turn it was used }.
export const usedThisTurn = (state, item, k) => item.usedTurn?.[k] === state.turn;

// What the UI needs to offer an ability: which targets are in range.
// Lunge (Fencing Shoes), always on while carried: Close-range attacks reach Mid.
export const lunges = (pl, ability) => ability.range === 'close' && ability.fx?.dmg !== undefined
  && pl.inventory.equipment.some((it) => it.id === 'fencing-shoes');

export function targetsFor(state, board, pl, ability) {
  const fx = ability.fx ?? {};
  if (picksSpace(fx)) return lightTargets(board, pl, fx.light);   // a light aimed, thrown or fired (lights.js)
  // (A projectile's reach: the TOC's Marksmanship, reachOf.)
  const { reach: far0, min } = reachOf(state, ability);
  // Synergies (synergies.js): Spell Gunner, Grenadier, the TOC's Spotter.
  const far = far0 + reachBonus(state, pl, ability, ability.card ?? null, marksmanship(state).range);
  const reach = lunges(pl, ability) ? Math.max(RANGE.mid, far) : far;
  if (fx.target === 'monster') {
    // Adze: a Fire attack can be turned on a swarm in the air (5 Fire in all sets it alight).
    const swarms = ability.kind === 'fire' && fx.dmg !== undefined
      ? (state.swarms ?? []).filter((sw) => !sw.burning && cellRange(board.grid, pl.pos, sw.pos) <= reach && cellRange(board.grid, pl.pos, sw.pos) >= min)
        .map((sw) => ({ swarm: sw.id, name: `Swarm (after the ${state.npcs?.find((v) => v.id === sw.victim)?.name ?? 'victim'})` }))
      : [];
    // Overgrown Brambles (designer, 2026-12-04): Fire and bladed weapons cut them down (eventPlay.js BRAMBLE_HP).
    const brambles = cutsBrambles(ability)
      ? bramblesAt(state).filter((h) => cellRange(board.grid, pl.pos, h.cell) <= reach && cellRange(board.grid, pl.pos, h.cell) >= min)
        .map((h) => ({ bramble: h.cell, name: `${h.roots ? 'Roots Grown Overnight' : 'Overgrown Brambles'} (${h.hp ?? BRAMBLE_HP}/${BRAMBLE_HP})` }))
      : [];
    // A blocked door beside you (designer, 2026-12-06): melee damage breaks it down, as a monster's bashing does
    // (its health: state.doorHp, DOOR_HP by default; the Alpha Barghest's blocks have 25).
    const doorsHere = meleeDamage(state, ability) ? blockedDoorsBeside(state, board, pl.pos)
      .map((k) => ({ blockedDoor: k, name: `Blocked door (${state.doorHp?.[k] ?? DOOR_HP} health)` })) : [];
    // A flare over it (lights.js): a Mid attack reaches it from as far as it can be seen.
    const flared = (m) => ability.range === 'mid' && fx.dmg !== undefined && flareLit(state, board, m) && canSee(board.grid, pl.pos, m.pos);
    return [...state.monsters.filter((m) => {
      // Banshee on a rooftop: out of Close range.
      const d = Math.max(cellRange(board.grid, pl.pos, m.pos), m.perched ? RANGE.close + 1 : 0);
      // Lesser Rakshasa: in its Fog, out of Mid and Long range; disguised, out of every attack's (rakshasa.js).
      // The Mare's rider can't harm it: "you can't wake yourself" (mare.js).
      // The Ahool (ahool.js): aloft, nothing reaches it; on a roof, Long range only.
      // The Death Coach, Broken Down (deathCoach.js): no more harm to do it; its linchpin finishes it.
      return MONSTER_BY_ID[m.kind] && (d <= reach || flared(m)) && d >= min && !trickBlocks(m, ability) && pl.ridden !== m.id && ahoolReach(m, ability) && !m.brokenDown && !untouchable(m);
    })
      .map((m) => ({ monster: m.id, name: MONSTER_BY_ID[m.kind].name })), ...swarms, ...brambles, ...doorsHere,
      ...legsTargets(state, board, pl, ability, reach, min)];   // the Manananggal's legs: salt and fire build up (manananggal.js)
  }
  if (fx.target === 'ally') {
    return state.players.filter((p) => !p.dead && (p === pl || cellRange(board.grid, pl.pos, p.pos) <= Math.max(reach, 0)))
      .map((p) => ({ seat: p.seat, name: p.name }));
  }
  if (fx.target === 'either') {
    // Spiritual Backlash: a monster or a teammate (not yourself) in reach.
    const mons = state.monsters.filter((m) => MONSTER_BY_ID[m.kind] && !untouchable(m) && cellRange(board.grid, pl.pos, m.pos) <= reach)
      .map((m) => ({ monster: m.id, name: MONSTER_BY_ID[m.kind].name }));
    const mates = state.players.filter((p) => !p.dead && p !== pl && cellRange(board.grid, pl.pos, p.pos) <= reach)
      .map((p) => ({ seat: p.seat, name: p.name }));
    return [...mons, ...mates];
  }
  if (fx.lure) {
    // Distract: any walkable space within the skill's range (Mid: 3).
    const g = board.grid;
    const out = [];
    g.cells.forEach((c, i) => { if (c.walkable && cellRange(g, pl.pos, i) <= reach) out.push({ cell: i, name: `space ${i}` }); });
    return out;
  }
  if (fx.flood || fx.wire) {
    // Crank the Hydrant: a street space next to you (or yours); Live Wire: any space next to you (or yours).
    const g = board.grid;
    const out = [];
    g.cells.forEach((c, i) => {
      if (!c.walkable || cellRange(g, pl.pos, i) > RANGE.close) return;
      if (fx.flood && c.area !== 'outdoor') return;
      out.push({ cell: i, name: i === pl.pos ? 'your space' : `space ${i}` });
    });
    return out;
  }
  if (fx.trap) {
    // A trap (Equipment since 2026-12-03): set at your feet (designer, 2026-12-03, later: not next to you), on a space
    // with no monster and no trap. It springs when a monster walks over it, or melee-attacks whoever stands on it (eventPlay.js monsterEnters, called
    // from its steps and the Harpoon's drag; never on a teleport's landing).
    const g = board.grid;
    const i = pl.pos;
    if (i < 0 || !g.cells[i]?.walkable) return [];
    if (state.monsters.some((m) => m.pos === i) || (state.hazards ?? []).some((h) => h.cell === i && !h.used && h.until === undefined)) return [];
    // The Spring Snare: one at a time (none while yours is set or holding a monster).
    if (fx.trap === 'spring-snare' && ((state.hazards ?? []).some((h) => h.id === 'spring-snare' && h.seat === pl.seat && !h.used) || state.monsters.some((m) => m.hoisted?.seat === pl.seat))) return [];
    return [{ cell: i, name: 'your space' }];
  }
  if (fx.door) {
    // The doors on your own cell's sides. Breach: any not already breached;
    // block: any not breached (a doorway has nothing to close) or blocked.
    // Cut the Lock (Bolt Cutters): a chained or nailed door, or a locked one.
    if (fx.door === 'cut') {
      return doorsAround(state, board, pl.pos).filter((d) => d.status === 'blocked' || (d.type === 'lockedDoor' && !d.status))
        .map((d) => ({ edge: d.edge, side: d.side, name: `${d.side} door (${d.status === 'blocked' ? 'shut fast' : 'locked'})` }));
    }
    return doorsAround(state, board, pl.pos)
      .filter((d) => d.status !== 'breached' && !(fx.door === 'block' && d.status === 'blocked'))
      .map((d) => ({ edge: d.edge, side: d.side, name: `${d.side} door${d.status === 'blocked' ? ' (blocked)' : d.type === 'lockedDoor' ? ' (locked)' : d.type === 'boardedDoor' ? ' (boarded up)' : ''}` }));
  }
  return [];
}

// Apply a 'use' action. Returns an error string, or null.
export function useEquipment(state, board, pl, action, ctx, events) {
  const item = pl.inventory.equipment[action.item | 0];
  const card = item && EQUIPMENT_BY_ID[item.id];
  if (!card) return 'no such equipment';
  if (item.jammed) return `the ${item.label ?? card.name} is jammed: fix it first (a die of your Engineering need)`;   // the Gremlin (gremlin.js)
  const k = action.ability | 0;
  const a = abilityAt(item, k, { state, pl });
  if (!a) return 'no such skill';
  if (!abilityReady(item, k)) return `${a.name} is used up until it is refreshed`;
  const low = gradeBlocks(state, pl, a);
  if (low) return low;
  if (a.fx?.build && playerHas(pl, 'dropout')) return 'Dropout: you can’t build Blueprints';
  // Each skill once a turn (each copy of a card has its own); a Reload can follow the shot.
  if (reloadedThisTurn(state, item, k) && !a.fx?.reload) return `${a.name} was reloaded this turn: it fires on your next turn (a ${reloadFor(state, card, a).quick === 6 ? '6' : '5 or 6'} reloads at once)`;
  if (usedThisTurn(state, item, k) && !a.fx?.reload && !a.fx?.build) return `${a.name} has been used this turn (this card's once a turn)`;
  lastHit = null;
  const fx = scaledFx(a.fx ?? { manual: true }, a, pl, state);   // its badged number at this player's grade
  if (fx.passive) return `${a.name} is always on while you carry the ${card.name}`;
  if (fx.sacrifice) return `the ${card.name} is used the moment you or a teammate would die`;
  if (fx.lucky && state.lucky && state.luckyMax === undefined) return 'Lucky is already in play this turn';
  // Survivors (rescue.js): the Flare Gun's Signal, the Stretcher.
  if (fx.signal) { const why = signalBlocked(state, board, pl); if (why) return why; }
  if (fx.strap && !inTow(state, pl).some((r) => !r.stretcher)) return 'no survivor with you to strap in';
  if (a.name === 'Smash Lantern' && lanternUp(state, pl)) return 'the lantern is set down: it burns there until the end of the next round';

  // Dice.
  const dice = [...new Set(action.dice ?? [])];
  if (dice.length !== a.dice) return `${a.name} needs ${a.dice === 1 ? 'one die' : `${a.dice} dice`}`;
  for (const n of dice) {
    const d = state.pool[n];
    if (!d || d.spent || state.defSlots.includes(n) || state.slots.includes(n)) return 'use rolled dice that are not slotted or spent';
  }
  const values = dice.map((n) => state.pool[n].v);

  // Target.
  let monster = null, ally = null, door = null, spot = -1, onto = null, swarm = null, bramble = null, blockedDoor = null, legsOf = null;
  if (fx.target === 'monster') {
    const options = targetsFor(state, board, pl, a);
    const pick = options.find((o) => (o.monster !== undefined && o.monster === action.target?.monster) || (o.swarm !== undefined && o.swarm === action.target?.swarm) || (o.bramble !== undefined && o.bramble === action.target?.bramble) || (o.blockedDoor !== undefined && o.blockedDoor === action.target?.blockedDoor) || (o.legs !== undefined && o.legs === action.target?.legs))
      ?? (options.length === 1 || (fx.sweep && options.some((o) => o.monster !== undefined)) ? options.find((o) => o.monster !== undefined) ?? options[0] : null);
    if (!pick) return options.length ? 'choose a target' : 'no monster in range';
    if (pick.swarm !== undefined) swarm = state.swarms.find((sw) => sw.id === pick.swarm);
    else if (pick.bramble !== undefined) bramble = bramblesAt(state).find((h) => h.cell === pick.bramble);
    else if (pick.blockedDoor !== undefined) blockedDoor = pick.blockedDoor;
    else if (pick.legs !== undefined) legsOf = state.monsters.find((m) => m.id === pick.legs);
    else monster = state.monsters.find((m) => m.id === pick.monster);
  } else if (fx.target === 'ally') {
    const options = targetsFor(state, board, pl, a);
    const pick = options.find((o) => o.seat === action.target?.seat) ?? options.find((o) => o.seat === pl.seat);
    if (!pick) return 'no one in range';
    ally = state.players[pick.seat];
  } else if (fx.target === 'either') {
    const options = targetsFor(state, board, pl, a);
    onto = options.find((o) => (o.monster !== undefined && o.monster === action.target?.monster) || (o.seat !== undefined && o.seat === action.target?.seat))
      ?? (options.length === 1 ? options[0] : null);
    if (!onto) return options.length ? 'choose a target' : 'no monster or teammate in range';
  } else if (picksSpace(fx)) {
    spot = targetsFor(state, board, pl, a).find((o) => o.cell === action.target?.cell)?.cell ?? -1;
    if (spot < 0) return fx.light.place === 'beam' ? 'choose a space along the beam' : 'choose a space within reach';
  } else if (fx.lure) {
    if (!state.monsters.length) return 'there is no monster to distract';
    spot = targetsFor(state, board, pl, a).find((o) => o.cell === action.target?.cell)?.cell ?? -1;
    if (spot < 0) return 'choose a space within reach';
  } else if (fx.flood || fx.wire) {
    const options = targetsFor(state, board, pl, a);
    spot = options.find((o) => o.cell === action.target?.cell)?.cell ?? options[0]?.cell ?? -1;
    if (spot < 0) return fx.flood ? 'no street space next to you to flood' : 'no space next to you';
  } else if (fx.trap) {
    const options = targetsFor(state, board, pl, a);
    spot = options.find((o) => o.cell === action.target?.cell)?.cell ?? (options.find((o) => o.cell === pl.pos) ?? options[0])?.cell ?? -1;
    if (spot < 0) return 'no free space here to set it';
  } else if (fx.door) {
    const options = targetsFor(state, board, pl, a);
    door = options.find((o) => o.edge === action.target?.edge) ?? (options.length === 1 ? options[0] : null);
    if (!door) return options.length ? 'choose a door' : fx.door === 'breach' ? 'no door next to you to breach' : fx.door === 'cut' ? 'no locked or shut door next to you' : 'no door next to you to shut';
  }
  // Release (the Spring Snare): the monster hanging in your snare.
  const hung = fx.release ? state.monsters.find((m) => m.hoisted?.seat === pl.seat) : null;
  if (fx.release && !hung) return 'no monster hangs in your snare';
  const req = reqFor(state, pl, a);
  if (!checkRequirement(req, values, { targetDie: monster ? actionRoll(monster) : null })) {
    if (fx.build) return `that die fits no empty slot: ${blueprintProgress(item, k, a.of, engRange(state, pl, a))}`;
    return `the dice don't meet [${req}]${a.req?.startsWith('2x') && monster ? ` (twice ${actionRoll(monster)})` : ''}`;
  }

  // Obols (any colour; take from what you have most of).
  if (a.obols) {
    const bag = pl.inventory.obolcraft;
    if (bag.length < a.obols) return `${a.name} costs ${a.obols} Obol${a.obols === 1 ? '' : 's'}`;
    for (let j = 0; j < a.obols; j++) {
      const counts = {};
      for (const o of bag) counts[o.type] = (counts[o.type] ?? 0) + 1;
      const most = Object.entries(counts).sort((x, y) => y[1] - x[1])[0][0];
      bag.splice(bag.findIndex((o) => o.type === most), 1);
    }
  }
  // What a weakness hit sets off (Trigger Regret) happens after the skill itself.
  const later = [];
  // Pay the dice.
  for (const n of dice) { state.pool[n].spent = true; state.pool[n].usedFor = card.name; }

  const shoneAt = monster;
  const who = pl.name;
  const parts = [];
  const kind = a.kind ? DAMAGE_KINDS[a.kind] : null;
  // An offensive spell below Arcane B (designer, 2026-12-04): a die for backfire. On it, the spell fizzles and the
  // caster takes a Physical injury (no defense; at Death's Door it kills).
  const bf = backfireOn(state, pl, a);
  if (bf) {
    const roll = ctx.randInt(state, 6) + 1;
    if (roll <= bf) {
      monster = null; swarm = null; bramble = null; legsOf = null;
      parts.push(`the spell backfires (rolled ${roll}, backfires on ${bf === 1 ? '1' : `1-${bf}`})`);
      if (atDeathsDoor(pl)) killPlayer(state, pl, { log: ctx.log, text: `${who}'s ${a.name} backfires. ${who} was at Death's Door` });
      else {
        const inj = injuries(pl);
        inj.P = Math.min(DEATHS_DOOR, inj.P + 1);
        parts.push(`${who} takes a Physical injury (${INJURY_TRACKS.P.tiers[inj.P - 1].name})`);
      }
      events.push({ type: 'backfire', seat: pl.seat, roll });
    } else parts.push(`the spell holds (rolled ${roll}; backfires on ${bf === 1 ? '1' : `1-${bf}`})`);
  }
  // Incense (the Swinging Censer): every monster in reach, clones included, not just the one chosen.
  // Jolt (Jumper Cables): into floodwater, it runs through every monster standing in it.
  const struck = fx.sweep && monster
    ? targetsFor(state, board, pl, a).filter((o) => o.monster !== undefined).map((o) => state.monsters.find((m) => m.id === o.monster))
    : fx.jolt && monster ? [monster, ...state.monsters.filter((m) => m !== monster && flooded(state, m.pos))]
    : [monster];
  for (const target of struck) {
    if (!state.monsters.includes(target)) continue;
    monster = target;
    // A Lesser Rakshasa's clone: struck, it vanishes (rakshasa.js).
    if (monster && isIllusion(state, monster)) {
      dispelIllusion(state, monster, ctx, events);
      parts.push(`the ${MONSTER_BY_ID[monster.kind].name} vanishes: an illusion`);
      monster = null;
    }
    if (monster) {
      const mcard = MONSTER_BY_ID[monster.kind];
      if (a.kind && mcard.immune.includes(a.kind)) {
        parts.push(`the ${mcard.name} is immune to ${kind.label}: nothing happens`);
      } else {
        monster.mods ??= {};
        // Effects before damage.
        if (fx.toughDown) { monster.mods.toughDown = (monster.mods.toughDown ?? 0) + fx.toughDown; parts.push(`toughness −${fx.toughDown} this turn`); }
        if (fx.demonToughnessZero) {
          if (mcard.traits.includes('Demon')) { monster.mods.toughZero = true; parts.push('toughness 0 this turn'); } else parts.push(`no effect: the ${mcard.name} is not a Demon`);
        }
        if (fx.dmg !== undefined) {
          const shade = shadeLight(state, board, monster) && shadeNote(monster);   // the Shade: light or dark, where it stands now
          if (shade) parts.push(shade);
          // Synergies (synergies.js): bonuses before the damage, extra weakness elements, Hit and Run after.
          const sm = hitMods(state, pl, monster, a, card);
          // The Flashlight's beam on it (lights.js): 1 of its toughness ignored.
          const beam = !fx.ignoreToughness && toughnessOf(monster) > 0 ? beamPierce(state, board, monster) : 0;
          if (beam) { sm.toughLess += beam; sm.notes.push(`the beam finds a weak spot: ${beam} toughness ignored`); }
          parts.push(damageMonster(state, monster, mcard, fx, a, values, pl, sm));
          if (sm.notes.length) parts.push(sm.notes.join(', '));
          for (const k of sm.kinds) if (state.monsters.includes(monster) && isWeakTo(state, monster, k)) parts.push(...weaknessHit(state, board, monster, mcard, ctx, events, later, k));
          parts.push(...afterHit(state, pl, monster, a, sm, lastHit, ctx));
          // The Mare: a blow from beside the rider that gets through its toughness, or any Iron or Magic blow from
          // there, throws it off (mare.js). From farther off it only hurts it.
          if (wakingBlow(monster.kind, lastHit?.through > 0, isWeakTo(state, monster, a.kind)) && state.monsters.includes(monster) && wakes(board, pl, monster)) {   // Deep Sleep: weakness only
            const off = throwOff(state, board, monster, null, events); if (off) parts.push(off);
          }
          // The Borrowed Shadow (borrowed.js): hurt in the light, it lets go of the shadow it holds.
          if (lastHit?.through > 0) { const back = winBack(state, monster); if (back) parts.push(back); }
          // The Gremlin (gremlin.js): a blow through its toughness shakes loose what it snatched.
          if (lastHit?.through > 0 && monster.loot?.length) { const d = dropLoot(state, monster); if (d) parts.push(d.replace(/^the /, '')); }
          // The Ahool (ahool.js): a blow through its toughness makes it let go of whoever it Clutched.
          // (designer, 2026-12-16: only from a teammate beside the Clutched investigator)
          if ((lastHit?.through > 0 || isWeakTo(state, monster, a.kind)) && state.monsters.includes(monster)) { const off = letGo(state, monster, board, pl); if (off) parts.push(off); }
        }
        if (fx.moveDown) { monster.mods.moveDown = (monster.mods.moveDown ?? 0) + fx.moveDown; parts.push(`movement −${fx.moveDown} this turn`); }
        if (fx.immobile) { monster.mods.immobile = true; parts.push('immobilized this turn'); }
        if (fx.halve) { monster.mods.halve = true; parts.push('its attack damage is halved this turn'); }
        if (fx.blind) { monster.mods.blind = true; parts.push('Blind: its next attack rolls 1'); }
        if (fx.capDie) { monster.mods.capDie = fx.capDie; parts.push(`its damage dice above ${fx.capDie} count as ${fx.capDie} this turn`); }
        if (fx.bonusNext) { monster.mods.bonusNext = (monster.mods.bonusNext ?? 0) + fx.bonusNext; parts.push(`the next attack on it deals ${fx.bonusNext} more`); }
        if (fx.nail) {
          // The Ninth Nail's Fix: held fast for `nail` monster turns, toughness 0, and no teleport frees it.
          monster.immobileRounds = Math.max(monster.immobileRounds ?? 0, fx.nail);
          monster.trap = { id: 'ninth-nail', element: a.kind, fast: true };
          parts.push(`nailed in place for ${fx.nail} monster turns, its toughness 0`);
        }
        // Demons (designer, 2026-12-03): some sacred and occult skills bite them harder.
        const vd = fx.vsDemon && mcard.traits.includes('Demon') ? fx.vsDemon : null;
        if (vd?.toughDown) { monster.mods.toughDown = (monster.mods.toughDown ?? 0) + vd.toughDown; parts.push(`the Demon’s hide blisters: toughness −${vd.toughDown} this turn`); }
        if (vd?.moveDown) { monster.mods.moveDown = (monster.mods.moveDown ?? 0) + vd.moveDown; parts.push(`the Demon chokes on the smoke: movement −${vd.moveDown} this turn`); }
        if (vd?.noTeleport) { monster.mods.sealed = true; parts.push('the Demon is sealed: it can’t teleport this turn'); }
        if (vd?.nail && fx.nail) { monster.immobileRounds = Math.max(monster.immobileRounds ?? 0, vd.nail); parts.push(`a Demon: held for ${vd.nail} turns`); }
        if (fx.pin) {
          // Pin It (the Rebar Spear-Gun): it can't move or teleport on its next turn.
          monster.immobileRounds = Math.max(monster.immobileRounds ?? 0, fx.pin);
          monster.trap = { id: 'rebar-spear-gun', element: a.kind };
          parts.push('pinned: it can’t move on its next turn');
        }
        if (fx.diceDown) { monster.mods.diceDown = (monster.mods.diceDown ?? 0) + fx.diceDown; parts.push(`its next attack rolls ${fx.diceDown} die fewer`); }
        if (fx.freeHeld && monster.carrying !== undefined && monster.carrying !== null) { const freed = release(state, monster); if (freed) parts.push(`${freed.name} is cut free`); }
        // Stop the Clock (the Silvered Pocket Watch): its next declared action is gone (monsterTurn.js cancelIntent).
        if (fx.stopClock) {
          const gone = cancelIntent(state, board, monster);
          parts.push(gone ? `the clock stops: its ${gone} won’t happen` : 'it has nothing declared to stop');
        }
        // Smite the Serpent (Saint Michael's Lance): the rest of this round, attacks on it deal 2 more (a Demon: double).
        if (fx.serpent) { monster.serpent = state.round; parts.push(mcard.traits.includes('Demon') ? 'the serpent is cast down: attacks on the Demon deal double for the rest of the round' : 'attacks on it deal 2 more for the rest of the round'); }
        if (fx.pyre) { monster.pyre = fx.pyre; parts.push('the Pyre is lit: until the end of next round every attack on it ignores its toughness'); }
        if (fx.bleed) { monster.bleed = { ...fx.bleed }; parts.push(`it ${fx.bleed.kind === 'fire' ? 'burns' : 'bleeds'}: ${fx.bleed.dmg} damage at the start of each of its next ${fx.bleed.n} turns`); }
        if (fx.breakCurse) parts.push(breakCurse(state, monster, mcard, action.curse, fx.breakCurse));
        // A weakness element counts up its weakness track (the Aspergillum: twice).
        if (isWeakTo(state, monster, a.kind)) for (let w = 0; w < (fx.weakHits ?? 1); w++) parts.push(...weaknessHit(state, board, monster, mcard, ctx, events, later, a.kind));
        checkDefeat(state, board, monster, mcard, ctx, events);
        // Harpoon Gun: reel it in (monsterTurn.js pullMonster), if it's still there and can be pulled.
        if (fx.pull && state.monsters.includes(monster)) {
          const no = pullBlocked(state, monster);
          if (no) parts.push(`it can't be pulled: ${no}`);
          else {
            const got = pullMonster(state, board, monster, pl.pos, fx.pull, ctx, events);
            parts.push(got ? `it is dragged ${got} space${got === 1 ? '' : 's'} toward ${pl.name}` : 'the line goes taut, but it can’t be dragged any closer');
          }
        }
      }
    }
  }
  if (blockedDoor) {
    let { dmg } = baseDamage(fx, values);
    dmg = quirkDamage(pl, a, dmg);
    if (pl.mods?.doubleAttack) dmg *= 2;
    if (pl.mindset === 'reckless' || pl.mindset === 'mighty') dmg *= 2;
    parts.push(hurtDoor(state, blockedDoor, dmg, events));
  }
  if (legsOf) parts.push(strikeLegs(state, legsOf, a.kind, ctx, events));   // the Manananggal's legs: one more of the element (manananggal.js)
  if (bramble) {
    let { dmg } = baseDamage(fx, values);
    if (pl.mods?.doubleAttack) dmg *= 2;
    if (pl.mindset === 'reckless' || pl.mindset === 'mighty') dmg *= 2;
    parts.push(hurtBrambles(state, bramble, dmg, ctx, events));
  }
  if (swarm) {
    // Any Fire attack burns a swarm; enough of it (SWARM_HP) sets it alight.
    let { dmg } = baseDamage(fx, values);
    dmg = quirkDamage(pl, a, dmg);
    if (pl.mods?.doubleAttack) dmg *= 2;
    if (pl.mindset === 'reckless' || pl.mindset === 'mighty') dmg *= 2;
    // A swarm has SWARM_HP: Fire wears it down, and at 0 it's alight.
    swarm.hp = Math.max(0, (swarm.hp ?? SWARM_HP) - dmg);
    if (swarm.hp === 0) {
      swarm.burning = true;
      parts.push(`${dmg} Fire: the swarm bursts into flame and turns back for the hive`);
    } else parts.push(`${dmg} Fire: the swarm is only singed (${swarm.hp}/${swarm.maxHp ?? SWARM_HP} health left) and still coming; ${swarm.hp} more Fire sets it alight`);
    events.push({ type: 'swarms' });
  }
  if (ally) {
    if (fx.doubleAttack) { ally.mods = { ...(ally.mods ?? {}), doubleAttack: true, ...(fx.pierce ? { blessPierce: true } : {}) }; parts.push(`${ally.name}'s attacks deal double this turn${fx.pierce ? ' and ignore toughness' : ''}`); }
    if (fx.heal) parts.push(heal(ally, fx.heal, pl));
    // Cover (the Riot Shield): defense for a teammate.
    if (fx.bonusDefense) {
      (ally.bonusDefense ??= []).push({ ...gentler(pl, fx.bonusDefense), label: a.name });
      parts.push(`+${fx.bonusDefense.v} ${fx.bonusDefense.type ? `${INJURY_TRACKS[fx.bonusDefense.type].label} ` : ''}defense for ${ally.name} until ${who}’s next turn`);
    }
    // Cover also covers the survivors they escort: the next hit through their defense this round spares them (rescue.js).
    if (a.name === 'Cover') { ally.coverRound = state.round; if (inTow(state, ally).length) parts.push(`${ally.name}'s survivors are covered too`); }
  }
  if (fx.target === 'self' && fx.openHouse) { pl.mods = { ...(pl.mods ?? {}), openHouse: true }; parts.push('Open House: this turn Knock Knock counts the whole team’s injuries'); }
  if (fx.target === 'self') {
    if (fx.heal) parts.push(heal(pl, fx.heal, pl));
    if (fx.setInjury) {
      const inj = injuries(pl);
      for (const [t, v] of Object.entries(fx.setInjury)) inj[t] = v;
      parts.push(Object.entries(fx.setInjury).map(([t, v]) => `${INJURY_TRACKS[t].label} injury set to tier ${v}`).join(', '));
    }
    if (fx.healAround) {
      const near = state.players.filter((p) => !p.dead && (p === pl || cellRange(board.grid, pl.pos, p.pos) <= REACH[a.range]));
      for (const p of near) heal(p, fx.healAround, pl);
      parts.push(`${Object.keys(fx.healAround).map((t) => INJURY_TRACKS[t].label).join(', ')} injury −1 tier for ${near.map((p) => p.name).join(', ')}`);
    }
    if (fx.bonusDefense) {
      (pl.bonusDefense ??= []).push({ ...gentler(pl, fx.bonusDefense), label: a.name });
      parts.push(`+${fx.bonusDefense.v} ${fx.bonusDefense.type ? `${INJURY_TRACKS[fx.bonusDefense.type].label} ` : ''}defense until your next turn`);
    }
    if (fx.negateAll) { pl.mods = { ...(pl.mods ?? {}), negateAll: true }; parts.push('all damage negated until your next turn'); }
    // Close Gap (designer, 2026-12-08): used mid-move with no fresh Movement dice slotted, its steps join the move at
    // once; with dice slotted (or before moving), it joins their commit (rules.js movePreview), not Speed-adjusted again.
    if (fx.move) {
      const fresh = state.slots?.some((n) => state.pool[n] && !state.pool[n].spent);
      if (state.phase === 'choosing' && (state.steps ?? 0) > 0 && !fresh) {
        state.steps += fx.move; state.roll = (state.roll ?? 0) + fx.move;
        parts.push(`+${fx.move} movement now: ${state.steps} left`);
      } else { state.moveBonus = (state.moveBonus ?? 0) + fx.move; parts.push(`+${fx.move} movement on your next move this turn`); }
    }
    if (fx.signal) parts.push(signal(state, board, pl, ctx, events));
    if (fx.call) parts.push(call(state, board, pl, fx.call, ctx, events));
    if (fx.strap) { const r = strapIn(state, pl); parts.push(`${r.name} ${r.count ? 'are' : 'is'} strapped onto the stretcher (your movement is 2 less while you carry them)`); }
    if (fx.refresh) {
      const kAt = card.abilities.findIndex((b) => b.name === fx.refresh);
      item.spent = (item.spent ?? []).filter((x) => x !== kAt);
      parts.push(`${fx.refresh} is ready again`);
    }
  }
  // A light (lights.js). The Flashlight's Blind lights the space of whatever it was shone at, immune or not.
  if (fx.light) {
    const aimed = fx.target === 'monster' ? state.monsters.find((m) => m.id === shoneAt?.id)?.pos ?? shoneAt?.pos ?? -1 : spot;
    if (fx.target !== 'monster' || aimed >= 0) {
      const l = addLight(state, board, pl, fx.light, aimed);
      refreshShades(state, board);
      parts.push(l.cells ? `${l.cells.length} space${l.cells.length === 1 ? ' is' : 's are'} lit ${l.turn ? `until ${who}’s next turn` : 'until the end of the next round'}` : `${who} carries the light until their next turn`);
      events.push({ type: 'teamLight', seat: pl.seat, kind: l.kind, cell: aimed >= 0 ? aimed : pl.pos });
    }
  }
  if (door) {
    state.doors ??= {};
    if (fx.door === 'cut') {
      if (state.doors[door.edge] === 'blocked') {
        delete state.doors[door.edge];
        if (state.doorHp) delete state.doorHp[door.edge];
        if (state.doorElement) delete state.doorElement[door.edge];
        parts.push(`the ${door.side} door's chain or nails are cut: a plain door again`);
      } else {
        state.doors[door.edge] = 'open';
        parts.push(`the lock on the ${door.side} door is cut: open to the team`);
      }
      events.push({ type: 'doors', edge: door.edge, change: 'open' });
    } else if (fx.door === 'breach') {
      state.doors[door.edge] = 'breached';
      if (state.doorHp) delete state.doorHp[door.edge];
      if (state.doorElement) delete state.doorElement[door.edge];
      parts.push(`the ${door.side} door is smashed in: an open doorway for good, for everyone`);
    } else {
      state.doors[door.edge] = 'blocked';
      // Its health (Engineering: a door you nail or chain shut holds better, or worse, than printed).
      // (Nailed at grade B: a plain door's 10, so it keeps whatever it had, as it always did.)
      // Barricader (synergies.js): more health on a door they shut.
      const extra = doorBonus(state, pl);
      if (extra) { const hp = (fx.hp ?? DOOR_HP) + extra; (state.doorHp ??= {})[door.edge] = hp; (state.doorMax ??= {})[door.edge] = hp; parts.push(`Barricader: +${extra} health`); noteDoorBy(state, door.edge, pl); }
      else if (fx.hp && (fx.hp !== DOOR_HP || fx.working)) { (state.doorHp ??= {})[door.edge] = fx.hp; (state.doorMax ??= {})[door.edge] = fx.hp; }
      const hpNote = fx.working?.on === 'hp' ? ` (${workingText(fx.working, fx.working.printed, fx.hp)} health)` : fx.hp ? ` (${fx.hp} health)` : '';
      // The door takes the card's element (designer, 2026-12-02): a monster weak to it that attacks the door takes
      // a weakness hit (doorElementHit).
      const kinds = cardElements(card);
      if (kinds.length) (state.doorElement ??= {})[door.edge] = kinds; else if (state.doorElement) delete state.doorElement[door.edge];
      const elNote = kinds.length ? `, ${kinds.map((k) => DAMAGE_KINDS[k]?.label ?? k).join(' and ')}` : '';
      parts.push(`the ${door.side} door is ${fx.how ?? 'blocked'}${hpNote}${elNote}: no one gets through, the monster included, until it is breached`);
    }
    events.push({ type: 'doors', edge: door.edge, change: fx.door });
  }
  // Holding the monster back: each lasts through the monster's next turn
  // (it acts at the end of this round: `round` marks it).
  if (fx.salt) {
    // It lasts the monster's next `saltTurns` turns (Alchemy: 1 at B): through the end of round + turns − 1.
    const turns = (fx.saltTurns ?? 1) + saltBonus(state);   // Blessed Salt (the TOC: synergies.js)
    state.saltCircles = [...(state.saltCircles ?? []).filter((c) => (c.until ?? c.round) >= state.round), { cell: pl.pos, round: state.round, until: state.round + turns - 1 }];
    parts.push(`a ring of salt: no monster can enter or cross this space through its next ${turns === 1 ? 'turn' : `${turns} turns`}${fx.working ? ` (${fx.working.label} ${fx.working.grade})` : ''}`);
  }
  if (fx.flood && spot >= 0) {
    // Crank the Hydrant: the space and every space touching it, for `rounds` rounds.
    const g = board.grid;
    const until = state.round + Math.max(1, fx.rounds ?? 2);
    const cells = [];
    g.cells.forEach((c, i) => { if (c.walkable && cellRange(g, spot, i) <= 1) cells.push(i); });
    state.hazards = (state.hazards ?? []).filter((h) => !(h.id === 'flood' && cells.includes(h.cell)));
    for (const c of cells) state.hazards.push({ id: 'flood', cell: c, by: 'player', seat: pl.seat, until, used: false });
    let doused = 0;
    for (const h of state.hazards) if (h.id === 'bonfire' && !h.used && cells.includes(h.cell)) { h.used = true; doused++; }
    parts.push(`water floods ${cells.length} spaces until the end of ${until - state.round === 1 ? 'this round' : `${until - state.round} rounds`}${doused ? '; the Bonfire goes out' : ''}`);
    events.push({ type: 'hazard', id: 'flood', cell: spot, by: 'player' });
  } else if (fx.wire && spot >= 0) {
    // Live Wire: dropped in floodwater, every flooded space is live.
    const cells = flooded(state, spot) ? state.hazards.filter((h) => h.id === 'flood' && !h.used && state.round < h.until).map((h) => h.cell) : [spot];
    const until = state.round + Math.max(1, fx.rounds ?? 2);
    for (const c of cells) (state.hazards ??= []).push({ id: 'live-wire', cell: c, by: 'player', seat: pl.seat, until, zap: fx.zap ?? 3, used: false });
    parts.push(cells.length > 1 ? `the wire hits the water: ${cells.length} flooded spaces are live` : 'the space is live: a monster entering it is shocked and stops');
    events.push({ type: 'hazard', id: 'live-wire', cell: spot, by: 'player' });
  } else if (fx.trap && spot >= 0) {
    const h = { id: fx.trap, cell: spot, by: 'player', seat: pl.seat, waitFor: null, used: false };
    if (fx.trap === 'tripwire-alarm') h.dice = TRIP_DICE[characterOf(state, pl)?.stats?.engineering ?? 'B'] ?? 4;
    (state.hazards ??= []).push(h);
    parts.push(`set at ${spot === pl.pos ? 'their feet' : 'the next space'}: it only affects monsters`);
    events.push({ type: 'hazard', id: fx.trap, cell: spot, by: 'player' });
  } else if (spot >= 0 && fx.lure) {
    for (const m of state.monsters) m.lure = { cell: spot, round: state.round };
    parts.push('the monster has to head for that space with its movement on its next turn');
  }
  if (hung) {
    const dmg = Math.max(0, fx.release - toughnessOf(hung));
    delete hung.hoisted;
    parts.push(`the ${MONSTER_BY_ID[hung.kind]?.name ?? 'monster'} drops out of the snare`);
    if (dmg > 0) strikeMonster(state, board, hung, dmg, null, ctx, events);
  }
  // Light the Fingers (the Hand of Glory): unseen through the monster's next turn, like the Viper Hood, but free to move.
  if (fx.unseen) {
    pl.camoRound = state.round;
    parts.push('unseen: the monster won’t come for you or strike you up close through its next turn (Area and Global attacks still can)');
  }
  // Firewall (the Pyre-Keeper's Torch): every walkable space next to you burns (a Bonfire) until the end of next round.
  if (fx.firewall) {
    const g = board.grid;
    const cells = [];
    g.cells.forEach((c, i) => { if (i !== pl.pos && cellRange(g, pl.pos, i) <= RANGE.close && !state.monsters.some((m) => m.pos === i)) cells.push(i); });
    let n = 0;
    for (const c of cells) {
      if (!g.cells[c]?.walkable || (state.hazards ?? []).some((h) => h.cell === c && h.id === 'bonfire' && !h.used)) continue;
      (state.hazards ??= []).push({ id: 'bonfire', cell: c, by: 'player', seat: pl.seat, used: false, until: state.round + fx.firewall });
      n++;
    }
    events.push({ type: 'hazards' });
    parts.push(`${n} space${n === 1 ? '' : 's'} around ${who} burst into flame until the end of next round`);
  }
  if (fx.camouflage) {
    pl.camoRound = state.round;
    state.noMove = true;   // can't move the rest of this turn
    state.steps = 0;
    parts.push('camouflaged: the monster won’t come for you or strike you up close through its next turn (Area and Global attacks still can); you can’t move this turn');
  }
  // Spiritual damage tricks: the next Spiritual hits on you (through the
  // monster's next turn) are turned aside (combat.js applyDamage).
  if (fx.spirit) {
    pl.spiritWard = { kind: fx.spirit, round: state.round, onto: onto ? (onto.monster !== undefined ? { monster: onto.monster } : { seat: onto.seat }) : null };
    parts.push(fx.spirit === 'heal' ? 'Spiritual damage heals you instead (one tier a hit) through the monster’s next turn'
      : fx.spirit === 'reflect' ? 'Spiritual damage aimed at you is thrown back at the monster as Holy damage through its next turn'
        : `Spiritual damage aimed at you goes to ${onto.name} instead through the monster’s next turn`);
  }
  if (fx.brace) {
    pl.bracedRound = state.round;
    parts.push('braced: nothing can move you through the monster’s next turn');
  }
  // Rally: you, and every teammate within reach, +4 Mental defense through
  // the monster's next turn (it carries the round: see rules.js roll / endRound).
  if (fx.rally) {
    const near = state.players.filter((p) => !p.dead && !p.dying && (p === pl || cellRange(board.grid, pl.pos, p.pos) <= REACH[a.range]));
    for (const p of near) (p.bonusDefense ??= []).push(gentler(pl, { type: 'M', v: fx.rally, round: state.round, label: a.name }));
    parts.push(`+${fx.rally} Mental defense for ${near.map((p) => p.name).join(', ')} through the monster’s next turn`);
  }
  if (fx.toss) {
    pl.tossed = true;
    parts.push('every injury’s effect is held off until you are injured again (the tiers stay)');
  }
  if (fx.drink) {
    pl.drinking = true;
    parts.push('movement doubled and Physical injuries ignored for the rest of this turn');
  }
  if (fx.lucky) {
    state.lucky = true;
    delete state.luckyMax; delete state.luckySet;   // (all the dice, over a Tripwire's few)
    parts.push('choose the value of each of your dice this turn');
  }
  if (fx.manual) parts.push(`resolve at the table: ${a.text}`);

  if (fx.build) {
    // A part locked into the Blueprint.
    const range = engRange(state, pl, a);
    const fit = blueprintFit(item, k, a.of, range, values[0]);
    item.bp = { ...(item.bp ?? {}) };
    item.bp[k] = [...(item.bp[k] ?? [])];
    item.bp[k][fit.i] = values[0];
    if (fit.wide) item.bpWide = { ...(item.bpWide ?? {}), [k]: (item.bpWide?.[k] ?? 0) + 1 };
    const slots = blueprintSlots(a.of, range);
    const filled = slots.filter((_, i) => item.bp[k][i]).length;
    if (filled === slots.length) {
      item.built = { ...(item.built ?? {}), [k]: true };
      delete item.bp[k];
      if (item.bpWide) delete item.bpWide[k];
      parts.push(`the ${a.of.name} is built: use it whenever you like`);
    } else parts.push(`a part locked in${fit.wide ? ' (Engineering: a slot a face wider)' : ''}: ${filled} of ${slots.length}`);
  }
  if (a.blueprint && item.built?.[k]) { item.built = { ...item.built }; delete item.built[k]; }   // fired: build it again

  // Once a turn, for this card (a Blueprint part doesn't count).
  if (!fx.build) item.usedTurn = { ...(item.usedTurn ?? {}), [k]: state.turn };
  // Limits: 1️⃣ until refreshed; 🔗 the card breaks; a gun or crossbow is empty until reloaded.
  if (a.limit === 'once') item.spent = [...new Set([...(item.spent ?? []), k])];
  if (a.limit === 'reload') {
    // Handloader (Home Base: synergies.js): reloaded for them, ready on their next turn.
    if (freeReload(state)) { item.reloadedTurn = { ...(item.reloadedTurn ?? {}), [k]: state.turn }; parts.push(`Handloader: reloaded for ${who}'s next turn (${state.syn.freeReloads} left)`); }
    else item.empty = [...new Set([...(item.empty ?? []), k])];
  }
  if (fx.reload) {
    item.empty = (item.empty ?? []).filter((x) => x !== k);
    item.spent = (item.spent ?? []).filter((x) => x !== k);
    if (values[0] >= (a.quick ?? QUICK_RELOAD)) {
      // Quick reload: ready to fire again this turn.
      const used = { ...(item.usedTurn ?? {}) }; delete used[k]; item.usedTurn = used;
      parts.push(`quick reload: ${a.of.name} can fire again right away`);
    } else {
      item.reloadedTurn = { ...(item.reloadedTurn ?? {}), [k]: state.turn };
      parts.push(`${a.of.name} is loaded for ${who}'s next turn`);
    }
  }
  let broke = false;
  // 🔗 breaks; Mighty: any weapon breaks after a single use.
  // Fragile (n): a Common snaps when a slotted die shows n.
  // (n, or a list: the 2×4 snaps on a 1 or a 2, designer 2026-12-03.)
  const fragile = a.fragile === undefined ? [] : [a.fragile].flat();
  const snapDie = values.find((v) => fragile.includes(v));
  const snapped = snapDie !== undefined;
  if (snapped) parts.push(`a ${snapDie}: the ${card.name} snaps`);
  // Clumsy (quirk): the first skill used each game, a die: on a 1 the card is dropped and lost.
  let fumbled = false;
  if (playerHas(pl, 'clumsy') && !pl.clumsyDone) {
    pl.clumsyDone = true;
    const r = 1 + ctx.randInt(state, 6);
    fumbled = r === 1 && !isKeepsake(pl, item);
    parts.push(`Clumsy: a ${r}${fumbled ? `, and the ${card.name} slips away` : ', it holds'}`);
  }
  // Grenadier (SS, synergies.js): once a night a thrown item isn't spent.
  const kept = (a.limit === 'breaks' || a.limit === 'once') && !snapped && !fumbled && keepThrown(state, pl, a, card);
  if (kept) { if (a.limit === 'once') item.spent = (item.spent ?? []).filter((x) => x !== k); parts.push(`Grenadier: the ${card.name} is recovered`); }
  else if (a.limit === 'breaks' || snapped || fumbled || (pl.mindset === 'mighty' && fx.dmg !== undefined)) { pl.inventory.equipment.splice(action.item | 0, 1); broke = true; }

  const text = `${who} uses ${card.name}: ${a.name}${values.length ? ` (${values.join(' + ')})` : ''}${monster ? ` on the ${MONSTER_BY_ID[monster.kind].name}` : swarm ? ' on a swarm' : bramble ? ` on the ${thicket(bramble)}` : blockedDoor ? ' on the blocked door' : legsOf ? ` on the ${MONSTER_BY_ID[legsOf.kind].name}'s legs` : ''}${ally && ally !== pl ? ` on ${ally.name}` : ''}. ${parts.filter(Boolean).join('; ')}.${broke ? ` The ${card.name} is spent and discarded.` : ''}`;
  ctx.log(state, text);
  events.push({ type: 'equipUse', seat: pl.seat, item: card.id, ability: a.name, monster: monster?.id ?? null, text, hp: monster?.hp ?? null, broke,
    // For the board: what kind of blow, the numbers, a weakness hit, who a support skill touched.
    range: a.range, kind: a.kind, reload: !!fx.reload, hit: lastHit, weak: !!(monster && isWeakTo(state, monster, a.kind)),
    swarm: swarm?.id ?? null, blockedDoor: blockedDoor ?? null, ally: ally && ally !== pl ? ally.seat : null });
  for (const f of later) f();
  return null;
}

// A brew thrown at a monster (brews.js Acid Flask): `dmg` through its toughness, by the same rules as any attack.
// Returns the words for the log.
export function brewStrike(state, board, pl, monster, dmg, ctx, events) {
  const mcard = MONSTER_BY_ID[monster.kind], before = monster.hp;
  monster.mods ??= {};
  const parts = [damageMonster(state, monster, mcard, { dmg, ignoreToughness: true }, { kind: null, range: 'mid', fx: { dmg } }, [], pl)];
  if (lastHit?.through > 0) {
    if (wakingBlow(monster.kind, true, false) && wakes(board, pl, monster)) { const off = throwOff(state, board, monster, null, events); if (off) parts.push(off); }
    if (monster.loot?.length) { const d = dropLoot(state, monster); if (d) parts.push(d.replace(/^the /, '')); }
    const off = letGo(state, monster, board, pl); if (off) parts.push(off);
  }
  events.push({ type: 'monsterHurt', id: monster.id, amount: before - monster.hp, hp: monster.hp });
  checkDefeat(state, board, monster, mcard, ctx, events);
  return parts.join('; ');
}

// The numbers of the last hit damageMonster dealt (for the board's damage blob).
let lastHit = null;
function damageMonster(state, monster, mcard, fx, a, values, pl, syn = null) {
  noteGrudge(monster, pl);   // the Golem: it hunts whoever last struck at it (golem.js)
  // Order: the stat first, then Stock Strike's bonus, then doubling (Bless, Mindsets), then toughness.
  let { dmg, working } = baseDamage(fx, values);
  // Knock Knock: +perInjury for every injury tier the attacker has.
  // (Open House: the whole team's tiers this turn.)
  const team = pl.mods?.openHouse;
  const tiers = !fx.perInjury ? 0 : (team ? state.players.filter((p) => !p.dead) : [pl]).reduce((t, p) => t + Object.values(injuries(p)).reduce((x, v) => x + v, 0), 0);
  if (tiers) { dmg += fx.perInjury * tiers; working = `${working ?? baseDamage(fx, values).dmg} + ${fx.perInjury * tiers} (${tiers} ${team ? 'team ' : ''}injury tier${tiers === 1 ? '' : 's'})`; }
  const quirked = quirkDamage(pl, a, dmg);
  if (quirked !== dmg) { working = `${working ?? dmg} ${quirked > dmg ? '+' : '−'} ${Math.abs(quirked - dmg)} (quirk) = ${quirked}`; dmg = quirked; }
  if (syn?.bonus) { dmg += syn.bonus; working = `${working ?? dmg - syn.bonus} + ${syn.bonus} (synergy) = ${dmg}`; }
  const base = dmg;
  if (monster.mods.bonusNext) { dmg += monster.mods.bonusNext; monster.mods.bonusNext = 0; }
  if (pl.mods?.doubleAttack) dmg *= 2;                                  // Bless
  if (monster.serpent === state.round) dmg = MONSTER_BY_ID[monster.kind]?.traits?.includes('Demon') ? dmg * 2 : dmg + 2;   // Smite the Serpent
  if (pl.mindset === 'reckless' || pl.mindset === 'mighty') dmg *= 2;    // Mindsets: double attacking damage
  if (untouchable(monster)) { lastHit = { dmg, blocked: dmg, through: 0, pierce: false }; return `${working ? `${working}, then ${dmg}` : dmg} damage, but nothing touches the ${mcard.name} now`; }
  const pierce = fx.ignoreToughness || !!pl.mods?.blessPierce || (fx.deathsDoorPierce && atDeathsDoor(pl));          // Bless: the doubled blow ignores toughness too
  const tough = pierce ? 0 : Math.max(0, toughnessOf(monster) - (fx.toughLess ?? 0) - (syn?.toughLess ?? 0));   // Clang: ignores 1 (Called Shot: 1)
  const through = tough === Infinity ? 0 : Math.max(0, dmg - tough);
  // Seized (Ushi-Oni): any damage through its defense frees the one it holds.
  const freed = through > 0 && monster.carrying === pl.seat ? release(state, monster) : null;
  const tail = freed ? `; ${pl.name} breaks free` : '';
  const shy = monster.hp === null ? shyHorses(monster, through, a.kind) + loosen(state, monster, through) : '';   // the Ankou (ankou.js), the Erlking (erlking.js)
  if (monster.hp === null) { lastHit = { dmg, blocked: dmg, through: 0, pierce, immune: true }; return `${working ? `${working}, then ${dmg}` : dmg} damage, but the ${mcard.name} cannot be worn down by damage${tail}${shy}`; }
  // The damage as logged, with the stat's working when a stat moved it.
  const shown = working ? (dmg === base ? working : `${working}, then ${dmg}`) : `${dmg}`;
  // One Blow (the Ghūl: ghul.js): wounded once this round already, nothing more gets through.
  if (through > 0 && woundedThisRound(state, monster)) {
    lastHit = { dmg, blocked: dmg, through: 0, pierce };
    return `${shown} damage, but the ${mcard.name} has been struck once this round already: a second blow does nothing${tail}`;
  }
  if (through > 0) noteWound(state, monster);
  const hpBefore = monster.hp;
  monster.hp = Math.max(0, monster.hp - through);
  noteDamage(state, monster, hpBefore - monster.hp, a.kind);   // Lesser Rakshasa: what it can regenerate
  // Redcap: Piercing attacks (the ones that ignore toughness) can't land the killing blow.
  const spared = mcard.pierceSpares && pierce && monster.hp === 0 && through > 0;
  if (spared) monster.hp = 1;
  lastHit = { dmg, blocked: Math.min(dmg, tough === Infinity ? dmg : tough), through: hpBefore - monster.hp, pierce };
  return `${shown} damage${pierce ? ' (ignoring toughness)' : tough ? ` − toughness ${tough}` : ''}: ${through} gets through (${monster.hp}/${monster.maxHp} health left)` +
    `${spared ? `. A Piercing blow can’t kill the ${mcard.name}: it clings on at 1` : ''}${tail}`;
}

// Break the Curse (the Cursebreaker Dagger): one of the monster's abilities (`name`, or the one it has declared,
// else its first) is broken for `turns` monster turns (this one and the next: monster.disabled counts down at the end
// of each). If it declared it this turn, that action fizzles.
export const curseOptions = (monster, mcard) => mcard.abilities.map((ab) => ab.name).filter((n) => !monster.disabled?.[n]);
function breakCurse(state, monster, mcard, name, turns) {
  const opts = curseOptions(monster, mcard);
  const declared = (monster.intents ?? []).map((i) => i.name).find((n) => opts.includes(n));
  const pick = opts.includes(name) ? name : declared ?? opts[0];
  if (!pick) return 'nothing left to break';
  monster.disabled = { ...(monster.disabled ?? {}), [pick]: turns };
  if (monster.intents) monster.intents = monster.intents.map((i) => (i.name === pick ? { ...i, name: `${pick} (broken)`, ability: -1, text: 'Broken', ops: [], unknown: [] } : i));
  return `its ${pick} is broken for this turn and the next`;
}

// Seized (Ushi-Oni): let go of whoever the monster holds. Returns them, or null.
export function release(state, monster) {
  const pl = monster.carrying !== undefined && monster.carrying !== null ? state.players[monster.carrying] : null;
  monster.carrying = null;
  if (pl) delete pl.seized;
  return pl;
}

// Defense a skill gives (Non-Confrontational, quirk: 1 more).
const gentler = (pl, bonus) => (playerHas(pl, 'non-confrontational') ? { ...bonus, v: bonus.v + 1 } : { ...bonus });
// Heal `p` (`by`: the player using the skill). Quirks: Non-Confrontational heals a tier more; Grave Chill can't be
// healed of Spiritual injuries.
function heal(p, spec, by = null) {
  const inj = injuries(p);
  const out = [];
  for (const [t, n] of Object.entries(spec)) {
    if (t === 'S' && playerHas(p, 'grave-chill')) { out.push('Spiritual: Grave Chill, it won’t heal'); continue; }
    const before = inj[t];
    const more = by && playerHas(by, 'non-confrontational') && n !== 'all' ? n + 1 : n;
    inj[t] = more === 'all' ? 0 : Math.max(0, inj[t] - more);
    if (before !== inj[t]) out.push(`${INJURY_TRACKS[t].label} ${before} → ${inj[t]}`);
  }
  return out.length ? `${p.name}: ${out.join(', ')}` : `${p.name} had no such injury`;
}

// An Equipment card's elements: the kinds of its skills (an Iron Chain is Iron, a Heavy Silver Chain is Silver).
export const cardElements = (card) => [...new Set((card?.abilities ?? []).map((a) => a.kind).filter(Boolean))];

// A monster attacks a door that was blocked with elemental Equipment (designer, 2026-12-02): each of the door's
// elements the monster is weak to counts as a weakness hit (its weakness track ticks; no damage). An element it is
// immune to, or neutral to, does nothing. Returns the weakness hits it took.
export function doorElementHit(state, board, monster, edge, ctx, events) {
  const kinds = state.doorElement?.[edge] ?? [];
  const mcard = MONSTER_BY_ID[monster.kind];
  if (!mcard || !kinds.length) return 0;
  let n = 0;
  for (const k of kinds) {
    if (!isWeakTo(state, monster, k) || mcard.immune.includes(k)) continue;
    const out = weaknessHit(state, board, monster, mcard, ctx, events, null, k);
    ctx.log(state, `The ${DAMAGE_KINDS[k]?.label ?? k} on the door bites the ${mcard.name}: ${out.join('; ')}.`);
    events.push({ type: 'doorElement', id: monster.id, edge, kind: k });
    n++;
  }
  return n;
}

// The Pillar of Light's Holy weakness hit on a monster that struck into it (tocSkills.js, combat.js applyDamage).
export function holyHit(state, board, monster, ctx, events) {
  const mcard = MONSTER_BY_ID[monster.kind];
  if (!mcard) return;
  const out = weaknessHit(state, board, monster, mcard, ctx, events, null, 'holy');
  ctx.log(state, `The light sears the ${mcard.name}: ${out.join('; ')}.`);
}
// A hit with a weakness element: count it, and trigger any track marks reached.
function weaknessHit(state, board, monster, mcard, ctx, events, later = null, kind = null) {
  monster.weakHits = (monster.weakHits ?? 0) + 1;
  { const line = freeSoul(state, monster); if (line) ctx.log(state, line); }   // the Sluagh (sluagh.js)
  { const line = groveBlow(state, board, monster, kind); if (line) ctx.log(state, line); }   // the Corrupted Yaksha (yaksha.js)
  { const line = groundAhool(state, monster, kind); if (line) ctx.log(state, `${line[0].toUpperCase()}${line.slice(1)}.`); }   // the Ahool (ahool.js)
  monster.silverRound = state.round;   // (the Prime Werewolf's Alpha’s Hide doesn't heal this round)
  // The Shambler: no track of counts but a path of different elements, its own per Shambler (shambler.js).
  if (mcard.actsBy === 'chase') return shamblerHit(state, board, monster, kind, ctx, events);
  const out = [`weakness hit ${monster.weakHits}`];
  mcard.weaknessTrack.forEach((w, idx) => {
    if (w.hits === null || monster.trackDone.includes(idx) || monster.weakHits < w.hits) return;
    monster.trackDone.push(idx);
    out.push(`weakness: ${w.text}`);
    const strike = applyTrackEffect(monster, mcard, w.text, state);
    events.push({ type: 'weakness', id: monster.id, text: w.text, hits: w.hits });
    if (cartBroken(monster) && !state.objectiveDone) { ctx.log(state, `The last linchpin works loose: the ${mcard.name}'s wheel comes off.`); achieveObjective(state, ctx, events); }
    if (strike) {
      const f = () => { ctx.log(state, `The ${mcard.name}'s weakness triggers ${strike}.`); strikeNow(state, board, monster, strike, ctx, events); };
      if (later) later.push(f); else f();
    }
  });
  return out;
}

// What the game can play of a weakness-track effect; the rest is announced.
// Returns the name of an ability it sets off at once (Trigger Regret), if any.
export function applyTrackEffect(monster, mcard, text, state) {
  const t = /−(\d+) toughness/.exec(text);
  if (t) monster.toughLost += Number(t[1]);
  const d = /([−+])(\d+) die/.exec(text);
  if (d) monster.diceLost += (d[1] === '−' ? 1 : -1) * Number(d[2]);
  const hp = /−(\d+) HP/.exec(text);
  if (hp && monster.hp !== null) { monster.maxHp = Math.max(0, monster.maxHp - Number(hp[1])); monster.hp = Math.min(monster.hp, monster.maxHp); }
  if (/only howls|No more foals/.test(text)) monster.callSilenced = true;   // Prime Werewolf, Mother of Mares: no more summons
  const dis = /Disable ([A-Z][\w ’']+?)(?: for ⌛| until| permanently|$|,)/.exec(text);
  if (dis) {
    const name = dis[1].trim();
    // For a round (1), until something restarts it (true: Wendigo's Regeneration
    // comes back when a Consume lands), or for good ('perm').
    if (mcard.abilities.some((ab) => ab.name === name)) monster.disabled[name] = /for ⌛/.test(text) ? 1 : /permanently/.test(text) ? 'perm' : true;
  }
  if (/drop player/.test(text)) release(state, monster);                // Ushi-Oni lets go
  if (/Interrupt this turn/.test(text)) monster.mods.interrupted = true;
  if (/Lash hits only its target/.test(text)) monster.lashBroken = true;   // the Dullahan (dullahan.js)
  if (/Hunger stops growing/.test(text)) monster.hungerStopped = true;   // the Preta (preta.js)
  if (/Trample stops at the first/.test(text)) monster.trampleShort = true;   // the Death Coach (deathCoach.js)
  if (/A linchpin works loose/.test(text)) loosenPin(monster);          // the Ankou (ankou.js)
  if (/Grounded/.test(text)) monster.perched = false;                   // Banshee: down off the roof until her next Perch
  if (/Reset Curseblood Ritual/.test(text)) monster.rituals = 0;      // the count starts over
  const trig = /Trigger ([A-Z][\w ]+?)(?:,|$)/.exec(text);
  return trig && mcard.abilities.some((ab) => ab.name === trig[1].trim()) ? trig[1].trim() : null;
}

// The Blessed Cosor (Strigoi): `dmg` straight off its health, ignoring
// toughness; a Holy hit counts on its weakness track. Returns the health lost.
export function strikeMonster(state, board, monster, dmg, kind, ctx, events) {
  if (isIllusion(state, monster)) { dispelIllusion(state, monster, ctx, events); return 0; }
  const mcard = MONSTER_BY_ID[monster.kind];
  if (!mcard || monster.hp === null || monster.hp === undefined) return 0;
  if (untouchable(monster)) { ctx.log(state, `Nothing touches the ${mcard.name} now.`); return 0; }
  const before = monster.hp;
  noteDamage(state, monster, Math.min(dmg, monster.hp), kind);
  monster.hp = Math.max(0, monster.hp - dmg);
  ctx.log(state, `The ${mcard.name} takes ${dmg}, its toughness no help (${monster.hp}/${monster.maxHp}).`);
  if (dmg > 0 && monster.loot?.length) { const d = dropLoot(state, monster); if (d) ctx.log(state, `${d[0].toUpperCase()}${d.slice(1)}.`); }   // the Gremlin (gremlin.js)
  events.push({ type: 'monsterHurt', id: monster.id, amount: before - monster.hp, hp: monster.hp });
  if (isWeakTo(state, monster, kind)) weaknessHit(state, board, monster, mcard, ctx, events, null, kind);
  checkDefeat(state, board, monster, mcard, ctx, events);
  return before - monster.hp;
}

// Achieving the monster's objective wins. A plain "Kill" objective is achieved
// by destroying it. Any other objective (Escape, Disrupt Ritual, Destroy
// Anchors...) is marked achieved by the players (the 'objective' action); until
// then, destroying the monster only sends it back to its Lair at full health.
// Once achieved, a monster with health must still be destroyed one more time;
// one with ∞ health is beaten by the objective alone.
export const killObjective = (mcard) => /^kill\b/i.test(mcard.objective ?? '') && !/^kill with/i.test(mcard.objective ?? '');

function checkDefeat(state, board, monster, mcard, ctx, events) {
  if (monster.hp === null || monster.hp > 0) return;
  if (!killObjective(mcard) && !state.objectiveDone && state.mystery?.spawnCell >= 0) {
    monster.pos = state.mystery.spawnCell;
    monster.hp = monster.maxHp;
    monster.intents = null;
    ctx.log(state, state.objectivePending
      ? `The ${mcard.name} falls, and rises again at its Lair. Its objective is done but hasn't taken hold yet (${roundsUntilFinish(state)} more round${roundsUntilFinish(state) === 1 ? '' : 's'}): until then it can't be finished.`
      : `The ${mcard.name} falls, and rises again at its Lair. Its objective must be achieved before it can be finished: ${mcard.objective}`);
    events.push({ type: 'monsterTeleport', id: monster.id, to: monster.pos });
    return;
  }
  // The Death Coach (deathCoach.js): at 0 the Coach is Broken Down, not destroyed (its linchpin finishes it).
  if (isCoach(monster) && !monster.minion) {
    if (!monster.brokenDown) {
      monster.brokenDown = true;
      monster.intents = [{ roll: 0, ability: -1, name: 'Broken Down', text: 'Its wheel hangs loose: it can’t move', ops: [], unknown: [] }];
      monster.danger = [];
      ctx.log(state, `The ${mcard.name} lurches to a halt, its wheel hanging loose: Broken Down. Pull its linchpin (beside it, a die of your Fighting need) to finish it.`);
      events.push({ type: 'objStep', cell: monster.pos, text: 'Broken Down' });
    }
    return;
  }
  state.monsters = state.monsters.filter((m) => m !== monster);
  ctx.log(state, `The ${mcard.name} is destroyed!`);
  // The Death Coach's Driver (deathCoach.js): Back to the Carriage, its whole health into the Coach; it re-forms.
  if (isDriver(monster) && !monster.minion) {
    events.push({ type: 'monsterDefeated', id: monster.id, kind: monster.kind });
    const coach = theCoach(state);
    if (coach) {
      coach.driverAway = true;
      ctx.log(state, `It goes back to the carriage: the ${MONSTER_BY_ID[coach.kind].name} takes its ${monster.maxHp} health.`);
      if (!coach.brokenDown) strikeMonster(state, board, coach, monster.maxHp ?? 0, null, ctx, events);
    }
    return;
  }
  if (sabotages(monster)) for (const line of gremlinDies(state, monster)) ctx.log(state, line);   // the Gremlin (gremlin.js)
  for (const line of groveDies(state, monster)) ctx.log(state, line);   // the Corrupted Yaksha (yaksha.js)
  events.push({ type: 'monsterDefeated', id: monster.id, kind: monster.kind, ...(isMinion(monster) ? { minion: true } : {}) });
  // A summoned minion (minions.js): the night is won once the hunted monster is down and the last minion with it.
  if (monster.darkOf) memberFalls(state, board, monster, ctx);   // one of the Long Dark's: for good only in the light (longDark.js)
  nightBreaks(state, board, monster, ctx, events);   // the Long Dark itself: its family goes with it
  if (isMinion(monster)) { if (state.bossDown && !minionsLeft(state).length) win(state, ctx, events); return; }
  if (!isMinion(monster)) twinFalls(state, monster, ctx);   // the Twin Shades: the other brings it back (twinShades.js)
  for (const id of clearIllusions(state, monster)) events.push({ type: 'monsterDefeated', id, kind: monster.kind, illusion: true });   // its clones fade with it
  courtFlees(state, monster, ctx);   // the Red Monarch: the win is secured, its Goblins run (redMonarch.js)
  if (!realMonsters(state).filter((m) => !isMinion(m)).length) win(state, ctx, events);
}

export const winNight = (state, ctx, events) => win(state, ctx, events);

// Melee damage (designer, 2026-12-06): a damage skill of Close reach that isn't thrown or fired.
export const meleeDamage = (state, a) => a.fx?.dmg !== undefined && reachOf(state, a).reach <= RANGE.close && !isProjectile(a);
// The blocked doors on the sides of a space.
export function blockedDoorsBeside(state, board, cell) {
  if (cell < 0) return [];
  const g = board.grid;
  const { x, y } = g.coords(cell);
  return [edgeKey('v', x + 1, y), edgeKey('v', x, y), edgeKey('h', x, y + 1), edgeKey('h', x, y)]
    .filter((k) => state.doors?.[k] === 'blocked' && anyDoor(g.edgeAt(k)));
}
// Damage to a blocked door: at 0 it's broken down, an open doorway for good (as a monster's bash: monsterTurn.js).
export function hurtDoor(state, k, dmg, events) {
  const left = Math.max(0, (state.doorHp?.[k] ?? DOOR_HP) - dmg);
  if (left > 0) { (state.doorHp ??= {})[k] = left; events.push({ type: 'doorBash', edge: k, amount: dmg, hp: left }); return `${dmg} to the blocked door: it holds (${left} left)`; }
  if (state.doorHp) delete state.doorHp[k];
  if (state.doorElement) delete state.doorElement[k];
  (state.doors ??= {})[k] = 'breached';
  events.push({ type: 'doors', edge: k, change: 'breach' });
  return `${dmg} to the blocked door: it gives way, an open doorway now`;
}
function win(state, ctx, events) {
  // The tutorial (tutorialNight.js): no win; the second wolf is due (rules.js applyAction runs it).
  if (state.tutorial) { if (!state.tutorial.end) state.tutorial.ambushDue = true; return; }
  // Summoned minions still about (minions.js): the hunted monster is beaten, but the night isn't won till they die.
  if (minionsLeft(state).length) {
    if (!state.bossDown) {
      state.bossDown = true;
      const n = minionsLeft(state).length;
      ctx.log(state, `The hunted monster is beaten, but ${n === 1 ? 'a summoned creature still hunts' : `${n} summoned creatures still hunt`}: destroy ${n === 1 ? 'it' : 'them'} to end the night.`);
      events.push({ type: 'bossDown' });
    }
    return;
  }
  settleRescues(state, ctx, events);   // the Shopkeeper in a Safe House that still stands: a Live (rescue.js)
  state.won = true;
  state.ended = true;   // final: whatever the action that got here does next, the game stays over (rules.js)
  state.phase = 'over';
  ctx.log(state, 'The objective is achieved and the night is survived. The investigators win.');
  events.push({ type: 'won' });
}

// An objective can only finish the monster once it has been up this many rounds
// (done earlier, it waits: pending, and takes hold then). Early knowledge is for
// preparing; the end always comes at night. (The Barghest's way out and the
// Banshee's grave use the same timing: objectives/verbs.js.)
export const FINISH_AFTER = 3;
export const finishOpen = (state) => state.midnightRound !== undefined && state.midnightRound !== null && state.monsters.length > 0 && state.round - state.midnightRound >= FINISH_AFTER;
export const roundsUntilFinish = (state) => (state.midnightRound === undefined || state.midnightRound === null ? null : Math.max(0, FINISH_AFTER - (state.round - state.midnightRound)));
// A pending objective whose time has come (rules.js endRound).
export function settlePendingObjective(state, ctx, events) {
  if (state.objectivePending && !state.objectiveDone && finishOpen(state)) achieveObjective(state, ctx, events);
}

// The players mark the monster's objective achieved (objectives other than Kill
// are played at the table for now).
export function achieveObjective(state, ctx, events) {
  const m = huntedMonster(state);   // (not a summoned minion: minions.js)
  // Before midnight the monster isn't on the board yet, but once the evidence
  // has named it its objective can already be done (it counts when it rises).
  const mcard = m ? MONSTER_BY_ID[m.kind] : MONSTER_BY_ID[knownMonster(state)] ?? null;
  if (!mcard) return 'the monster has not appeared';
  if (killObjective(mcard)) return 'this monster’s objective is to destroy it';
  if (state.objectiveDone) return 'already achieved';
  if (!finishOpen(state)) {
    if (state.objectivePending) return null;
    state.objectivePending = true;
    ctx.log(state, `The ${mcard.name}'s objective is done, but it can't take hold yet: ${FINISH_AFTER} rounds after the ${mcard.name} rises, it will. Hold out till then.`);
    events.push({ type: 'objectivePending', kind: mcard.id });
    return null;
  }
  state.objectivePending = false;
  state.objectiveDone = true;
  const hp = m ? m.hp : mcard.hp ?? null;
  ctx.log(state, `Objective achieved: ${mcard.objective.replace(/\.$/, '')}.${hp === null ? '' : ` The ${mcard.name} can now be destroyed for good.`}`);
  events.push({ type: 'objective', kind: mcard.id });
  // A monster nothing can wear down is beaten by its objective alone (even before it rises).
  if (hp === null) { if (m) state.monsters = state.monsters.filter((x) => x !== m); win(state, ctx, events); }
  return null;
}

// Defeated at once, whatever its health (the Banshee laid to rest by her heirloom).
export function banishMonster(state, ctx, events) {
  const m = huntedMonster(state);
  if (!m) {
    // Before it rises (named by its evidence): it never will.
    const known = MONSTER_BY_ID[knownMonster(state)];
    if (!known) return;
    state.objectiveDone = true;
    ctx.log(state, `The ${known.name} is laid to rest before she can rise.`);
    win(state, ctx, events);
    return;
  }
  const mcard = MONSTER_BY_ID[m.kind];
  state.objectiveDone = true;
  state.monsters = state.monsters.filter((x) => x !== m);
  ctx.log(state, `The ${mcard.name} is laid to rest: defeated at once.`);
  events.push({ type: 'monsterDefeated', id: m.id, kind: m.kind });
  if (!state.monsters.some((x) => !isMinion(x))) win(state, ctx, events);
}

// ∞ weakness effects that discard an item: "Discard Silver to …". Any time on
// your turn, discard an Equipment card with a skill of that element. Those
// marked `react` are offered at the moment instead (reactions.js).
//   Discard Magic & no light for ⌛: lit spaces are safe from the Shadow
//   People until your next turn. The rest are announced, played at the table.
const ELEMENT_WORDS = { silver: 'silver', holy: 'holy', fire: 'fire', magic: 'crystal', salt: 'salt', iron: 'iron' };
export function discardOptions(state, pl, board = null) {
  const out = [];
  for (const m of state.monsters) {
    const mcard = MONSTER_BY_ID[m.kind];
    mcard?.weaknessTrack.forEach((w, t) => {
      if (w.hits !== null || w.react) return;
      // The Preta's offering (preta.js): any Equipment card, from beside it.
      if (w.feed) {
        if (!board || m.pos < 0 || cellRange(board.grid, pl.pos, m.pos) > RANGE.close) return;
        pl.inventory.equipment.forEach((item, i) => { if (!isKeepsake(pl, item)) out.push({ item: i, monster: m.id, track: t, text: w.text, kind: null }); });
        return;
      }
      const word = /Discard (\w+)/i.exec(w.text)?.[1]?.toLowerCase();
      const kind = ELEMENT_WORDS[word];
      if (!kind) return;
      pl.inventory.equipment.forEach((item, i) => {
        if (isKeepsake(pl, item)) return;   // Sentimental (quirk): not that one
        if (EQUIPMENT_BY_ID[item.id]?.abilities.some((a) => a.kind === kind)) out.push({ item: i, monster: m.id, track: t, text: w.text, kind });
      });
    });
  }
  return out;
}
export function discardForWeakness(state, pl, action, ctx, events, board = null) {
  const opt = discardOptions(state, pl, board).find((o) => o.item === (action.item | 0) && o.track === (action.track | 0) && o.monster === action.monster);
  if (!opt) return 'that card can’t be discarded for this';
  const [item] = pl.inventory.equipment.splice(opt.item, 1);
  const monster = state.monsters.find((m) => m.id === opt.monster);
  const mcard = MONSTER_BY_ID[monster.kind];
  const entry = mcard.weaknessTrack[opt.track];
  if (entry?.feed) {
    ctx.log(state, feed(state, monster, pl, EQUIPMENT_BY_ID[item.id].name));
    events.push({ type: 'weaknessDiscard', seat: pl.seat, item: item.id, text: opt.text });
    return null;
  }
  const noLight = /no light for ⌛/i.test(opt.text);
  if (noLight) (state.flags ??= {}).noLight = { seat: pl.seat, round: state.round };
  // Discard Silver (Banshee): she is pulled down to the ground on your space, at once.
  if (entry?.pull) {
    if (monster.pos !== pl.pos) events.push({ type: 'monsterTeleport', id: monster.id, from: monster.pos, to: pl.pos });
    monster.pos = pl.pos;
    monster.perched = false;
  }
  ctx.log(state, `${pl.name} discards the ${EQUIPMENT_BY_ID[item.id].name} against the ${mcard.name}: ${opt.text}.` +
    (noLight ? ' Lit spaces are safe from it until their next turn.'
      : entry?.pull ? ` The ${mcard.name} is dragged down to the ground on ${pl.name}’s space, within reach, until she Perches again.`
        : ' (Resolve its effect at the table.)'));
  events.push({ type: 'weaknessDiscard', seat: pl.seat, item: item.id, text: opt.text });
  return null;
}

// After the monster acts: this turn's effects end; timed disables count down.
export function endMonsterTurn(monster) {
  monster.mods = {};
  delete monster.owCut;      // an Overwatch leg shot's lost steps: this turn only (synergies.js)
  delete monster.counting;   // the Duppy has done counting (duppy.js)
  if (monster.pyre > 0) monster.pyre--;
  for (const [name, v] of Object.entries(monster.disabled ?? {})) {
    if (typeof v !== 'number') continue;            // until restarted (true), or for good ('perm')
    if (v <= 1) delete monster.disabled[name]; else monster.disabled[name] = v - 1;
  }
}

// Damage to a monster from something other than equipment (traps, the
// Bonfire, the Decrepit Truck): `dice` dice of an element (or none), through
// toughness, counting a weakness hit. Returns the health lost.
export function hurtMonster(state, board, monster, dice, kind, rollDie, ctx, events, { pierce = false, toughLess = 0 } = {}) {
  if (isIllusion(state, monster)) { dispelIllusion(state, monster, ctx, events); return 0; }
  const mcard = MONSTER_BY_ID[monster.kind];
  if (!mcard || monster.hp === undefined) return 0;
  if (kind && mcard.immune.includes(kind)) { ctx.log(state, `The ${mcard.name} is immune to ${DAMAGE_KINDS[kind].label}.`); return 0; }
  if (untouchable(monster)) { ctx.log(state, `Nothing touches the ${mcard.name} now.`); return 0; }
  let dmg = 0;
  for (let k = 0; k < dice; k++) dmg += rollDie();
  shadeLight(state, board, monster);   // the Shade: light or dark, where it stands now
  const tough = pierce ? 0 : Math.max(0, toughnessOf(monster) - toughLess);   // (pierce, toughLess: an Overwatch shot, synergies.js)
  const through = tough === Infinity ? 0 : Math.max(0, dmg - tough);
  if (monster.hp !== null) { noteDamage(state, monster, Math.min(through, monster.hp), kind); monster.hp = Math.max(0, monster.hp - through); }
  ctx.log(state, `The ${mcard.name} takes ${dmg}${tough && tough !== Infinity ? ` − toughness ${tough}` : ''}: ${through} gets through${monster.hp === null ? '' : ` (${monster.hp}/${monster.maxHp})`}.`);
  if (through > 0 && wakingBlow(monster.kind, true, isWeakTo(state, monster, kind))) throwOff(state, board, monster, ctx, events);   // the Mare (mare.js; Deep Sleep: weakness only)
  if (through > 0) { const off = letGo(state, monster); if (off) ctx.log(state, `${off[0].toUpperCase()}${off.slice(1)}.`); }   // the Ahool (ahool.js)
  if (through > 0 && monster.loot?.length) { const d = dropLoot(state, monster); if (d) ctx.log(state, `${d[0].toUpperCase()}${d.slice(1)}.`); }   // the Gremlin (gremlin.js)
  if (isWeakTo(state, monster, kind)) weaknessHit(state, board, monster, mcard, ctx, events, null, kind);
  checkDefeat(state, board, monster, mcard, ctx, events);
  return through;
}

// Trigger the monster's next weakness-track effects without hits (Message
// Cypher and Chalk-Scrawled Narrative after midnight): the next `n` numbered
// marks it hasn't reached, in order.
export function triggerWeakness(state, board, monster, n, ctx, events) {
  const mcard = MONSTER_BY_ID[monster.kind];
  if (!mcard) return [];
  const out = [];
  const strikes = [];
  mcard.weaknessTrack.forEach((w, idx) => {
    if (out.length >= n || w.hits === null || monster.trackDone.includes(idx)) return;
    monster.trackDone.push(idx);
    monster.mods ??= {};
    const strike = applyTrackEffect(monster, mcard, w.text, state);
    out.push(w.text);
    events.push({ type: 'weakness', id: monster.id, text: w.text, hits: w.hits });
    if (strike) strikes.push(strike);
  });
  ctx.log(state, out.length ? `The ${mcard.name}'s weakness: ${out.join('; ')}.` : `The ${mcard.name} has no weakness effects left to trigger.`);
  for (const s of strikes) strikeNow(state, board, monster, s, ctx, events);
  return out;
}
