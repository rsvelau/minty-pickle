// The bot: plays an investigator's seat. Used by the in-game bots (play/bots.js:
// you control some seats, bots the rest) and by the headless playtests
// (tools/playtest.mjs).
//
// Before midnight it investigates the nearest markers; once the monster is
// known it follows the monster's objective script (collect, deliver, upgrade,
// cleanse, escape, hold, destroy) or hunts it; it uses any skill the Skills
// menu calls "Use now" on a monster (and heals when hurt), crafts heals from
// Obols, slots its best die to Defense when it is in danger, and says yes to
// investigating, reactions and sacrifices. `expert`: a team that knows every
// rule and plays to it (but not which monster was drawn): names the monster
// from the evidence, picks the best attack, guards the Adze's victims a swarm is flying at (only once the Nest has risen; one bot stays on the Nest), arms
// itself, and so on.
//
//   const bot = makeBot(board, { expert: true });
//   const action = bot.act(state);   // the next action for whoever must act (or null: end the turn)
// It only reads the state it's given (the players' view is enough: it never
// needs the hidden monster).
import { canStash, safeGoals, cantInvestigate } from './rescue.js';
import { inSearch, broughtThing, BRING_ROUNDS } from './orders.js';
import { isWeakTo, realMonsters } from './rakshasa.js';
import { parseEdgeKey, edgeKey } from '../core/state.js';
import { inVowChurch, vowRules, vowTarget, vowSum, vowWorth } from './vows.js';
import { unlockedFn, roadSides, DIRS, isMidnight, clockTurn } from './rules.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { skillStatus } from './skills.js';
import { marks, markedOf } from './ankou.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { isWeapon } from './decks.js';
import { strangers, suspects } from './aswang.js';
import { burnNeedFor, lairOf } from './pishtaco.js';
import { sluaghIn, sheltered, buildingOf } from './sluagh.js';
import { yakshaIn, cutNeed, severs } from './yaksha.js';
import { ahoolIn, canFree } from './ahool.js';
import { doorsAround } from './doors.js';
import { RECIPES, RECIPE_BY_ID, blocked as craftBlocked, recipeFor } from './obolcraft.js';
import { brewTargets, hurtTracks, OIL_KINDS } from './brews.js';
import { choicesFor, doorOverride } from './eventPlay.js';
import { scriptOf, mapSites, knownMonster } from './objectives/scripts.js';
import { RANGE, cellRange, DEATHS_DOOR } from './cards/injuries.js';
import { sixToSpend, RITUAL_MIN, memorialCells, wayOutOpen, graveOpen } from './objectives/verbs.js';
import { matchesEvidence, foundOf } from './mystery.js';
import { toughnessOf, targetsFor, discardOptions, scaledFx, backfireOn, reqFor, finishOpen } from './equipmentPlay.js';
import { characterOf, luckLeft, gradeIn } from './stats.js';
import { bestStats, GRADE_MOD } from './cards/characters.js';
import { markerKnown, sightOn, canSee } from './sight.js';
import { pingSpec, pingWait, faithLeft, sanctifyTargets, pillarTargets, pillarAt, crateSpots } from './tocSkills.js';
import { defenseLeft, defenseValue, activeInjuries, turnLimits } from './combat.js';
import { litAt } from './light.js';
import { lightOn, lightTargets, picksSpace, wouldLight, beamPierce, flareLit } from './lights.js';
import { hagIn, weightOf, inWard } from './hag.js';
import { erlkingIn, childOf, isErlking } from './erlking.js';
import { nachIn, nachOf, chewCheck, gazeCells, kinOf } from './nachzehrer.js';
import { playerHas } from './cards/quirks.js';
import { hitsAt, inTrap, previewRoute, lineOfSight, parseAbility } from './monsterTurn.js';
import { buildingShell } from './barghestPack.js';
import { wakes, wakingBlow } from './mare.js';
import { LASH_SPLASH } from './dullahan.js';
import { HANDFULS, counts } from './duppy.js';
import { isGloam } from './gloam.js';
import { isSnuffer, breakerCells } from './snuffer.js';
import { isUmbra, knows, lightKey } from './umbra.js';
import { isLongDark, relightable, quarterError, veiled } from './longDark.js';
import { hidesBehind, flanked, opposite } from './hidebehind.js';
import { inWall, outCell, roomsOf, insideHouse } from './kage.js';
import { questionLive, answerOf, hasCandy, faithNeed, asks, interestOf } from './kuchisake.js';
import { legsStanding, legsOf } from './manananggal.js';
import { faces, faceToward, inFront, objectiveCell, objectiveCells, sealItem, sealTarget, sealOf } from './facing.js';
import { woundedThisRound } from './ghul.js';
import { breathes } from './jiangshi.js';
import { theCoach } from './deathCoach.js';
import { hasEmet, emetOf, underClay } from './golem.js';
// Whether the bots bow to the Kappa when they can (kappa.js): BOT_BOW=0 turns it off, to measure the bow.
const KAPPA_BOW = (globalThis.process?.env?.BOT_BOW ?? '1') !== '0';
// The Duppy (duppy.js): how far (steps) a bot goes out of its way for a handful once it has risen; BOT_SCATTER=0: never
// scatter, to measure it.
const DUPPY_FETCH = 10;
const DUPPY_SCATTER = (globalThis.process?.env?.BOT_SCATTER ?? '1') !== '0';
// The Golem (golem.js): rub out the letters on its brow; BOT_ERASE=0: never (to measure what it's worth).
const GOLEM_ERASE = (globalThis.process?.env?.BOT_ERASE ?? '1') !== '0';
// Kuchisake-onna (kuchisake.js): answer to hold her or let go; the nearest fetches the one bekko-ame; BOT_ANSWER=0:
// always Yes, no bekko-ame. BOT_NO_AT: her Interest bonus at which her Interest lets go (No, or the bekko-ame).
// The Aswang (aswang.js): look the Strangers in the eye, use the meals; BOT_LOOK=0: never (it reveals itself).
const ASWANG_LOOK = (globalThis.process?.env?.BOT_LOOK ?? '1') !== '0';
// The Gremlin (gremlin.js): fix jammed weapons, pick up dropped gear; BOT_FIX=0: neither.
const GREMLIN_FIX = (globalThis.process?.env?.BOT_FIX ?? '1') !== '0';
// The Pishtaco (pishtaco.js): burn the tallow at its Lair once 2 jars wait; BOT_BURN=0: never.
const PISHTACO_BURN = (globalThis.process?.env?.BOT_BURN ?? '1') !== '0';
const BURN_AT = +(globalThis.process?.env?.BOT_BURN_AT ?? 2);
const BURN_W = +(globalThis.process?.env?.BOT_BURN_W ?? 100);
// The Sluagh (sluagh.js): the wounded shelter behind a shut west side (BOT_SHELTER=0: they don't), the one inside
// shuts it (BOT_SHUT=0: never), and anyone in the Sweep's row steps out of it (BOT_DODGE=0: they don't).
// The Corrupted Yaksha (yaksha.js): cut the roots near it (BOT_CUT=0: never); the best cutter goes to it while it
// stands in its grove.
const YAKSHA_CUT = (globalThis.process?.env?.BOT_CUT ?? '1') !== '0';
// The Ahool (ahool.js): while it's aloft and about to dive, the rest wait 2-3 spaces from its Quarry, outdoors, to
// strike where it lands (BOT_AMBUSH=0: no ambush, they go about as usual).
const AHOOL_AMBUSH = (globalThis.process?.env?.BOT_AMBUSH ?? '1') !== '0';
// The Kelpie (kelpie.js): pull the stuck loose (BOT_PULL=0: never), fetch and slip on the bridle (BOT_BRIDLE=0: never).
// The Night Hag (hag.js): the Weighted go to the light (BOT_LIGHT=0: they don't), and the Hag Stone is fetched and
// hung (BOT_STONE=0: never).
const HAG_LIGHT = (globalThis.process?.env?.BOT_LIGHT ?? '1') !== '0';
const HAG_STONE = (globalThis.process?.env?.BOT_STONE ?? '1') !== '0';
// The Erlking (erlking.js): the carrier takes the Child home round his daughters, the nearest teammate walks beside them
// and calms the Child, the next clears the daughters on the road (BOT_ESCORT=0: no escort or clearing, the rest fight;
// BOT_CALM=0: never calm).
const ERL_ESCORT = (globalThis.process?.env?.BOT_ESCORT ?? '1') !== '0';
const ERL_CALM = (globalThis.process?.env?.BOT_CALM ?? '1') !== '0';
// The Nachzehrer (nachzehrer.js): step out of the Bell's row (BOT_BELL=0: they don't), the nearest teammate stands in
// the line between it and the Kin while it could chew (BOT_GUARD=0: no guard), and a coin goes in its mouth from beside
// it once its Shroud is 2+ (BOT_COIN=0: never).
const NACH_BELL = (globalThis.process?.env?.BOT_BELL ?? '1') !== '0';
const NACH_GUARD = (globalThis.process?.env?.BOT_GUARD ?? '1') !== '0';
const NACH_HIDE = (globalThis.process?.env?.BOT_HIDE ?? '1') !== '0';
const NACH_COIN = (globalThis.process?.env?.BOT_COIN ?? '1') !== '0';
const NACH_COIN_AT = +(globalThis.process?.env?.BOT_COIN_AT ?? 2);
const KELPIE_PULL = (globalThis.process?.env?.BOT_PULL ?? '1') !== '0';
const KELPIE_BRIDLE = (globalThis.process?.env?.BOT_BRIDLE ?? '1') !== '0';
// ... and with someone Clutched, the rest get beside them to strike it free (BOT_FREE=0: they fight as usual).
const AHOOL_FREE = (globalThis.process?.env?.BOT_FREE ?? '1') !== '0';
const SLUAGH_SHELTER = (globalThis.process?.env?.BOT_SHELTER ?? '1') !== '0';
const SLUAGH_SHUT = (globalThis.process?.env?.BOT_SHUT ?? '1') !== '0';
const SLUAGH_DODGE = (globalThis.process?.env?.BOT_DODGE ?? '1') !== '0';
const SHELTER_AT = +(globalThis.process?.env?.BOT_SHELTER_AT ?? 2);   // total injuries that send a bot indoors   // how much a lower Alchemy need outweighs distance
const KUCHISAKE_ANSWER = (globalThis.process?.env?.BOT_ANSWER ?? '1') !== '0';
const KUCHISAKE_NO_AT = Number(globalThis.process?.env?.BOT_NO_AT ?? 3);
// The Manananggal (manananggal.js): up to this many go to strike her legs with salt or fire; BOT_LEGS=0: never.
const MANANANGGAL_LEGS = Number(globalThis.process?.env?.BOT_LEGS ?? 2);
// The Jiangshi (jiangshi.js): one runner keeps moving round it and the rest hold still; BOT_RUNNER=0: everyone closes
// in on it instead, to measure the play.
const JIANGSHI_RUNNER = (globalThis.process?.env?.BOT_RUNNER ?? '1') !== '0';
// The Preta's Hunger at which an expert bot beside it feeds it a card (preta.js).
const PRETA_FEED = 2;
// The Ankou (ankou.js): within this many steps of the cart a bot closes in on it (with a 6, 6 more).
const ANKOU_CLOSE_IN = 3;   // (and, to make the horses shy, a teammate this close to hold it for)   // (2026-12-14, 40 games a cell: at 1 about the same, at 3 worse; never: C 40%, D 5%)
import { checkRequirement, riteOf } from './cards/requirements.js';
import { synergyActions, fieldSyn, hasOverwatchGun } from './synergies.js';

// --- the bot ------------------------------------------------------------------------
// Event cards that cost the expert bots most when drawn (2026-12-03: 3,000 games, starters and all-C, all monsters;
// win rate against games alike in monster, team and Events drawn: each 11-22 points down; docs/PLAYTEST.md). A
// Sleuthing SS investigator, who sees the card first, would sooner take an Attack Obol.
export const EVENT_AVOID = new Set(['portrait-curse', 'message-cypher', 'lightning-storm', 'chalk-scrawled-narrative', 'huddled-survivors', 'tarot-cards', 'consecrated-ash']);

export function makeBot(board, { expert = true, trace = false, controls = () => true } = {}) {
  // controls(seat): is that seat a bot's? (In-game, humans play some seats: the bots don't count on them to guard.)
  let state = null;   // the game as the bot sees it: set on every act(state)
  const memo = { crates: new Map(), waits: new Map(), visited: new Set() };   // its own notes (never written into the game)
  const g = board.grid;
  const off = (k) => env[k] === '0';   // playtests: a rule of thumb switched off, to weigh it
  const fields = new Map();
  // Walking distance to `goal` from every cell (keys and doors as the board has them).
  // Walking cost to `goal` from every cell: a step costs 1, and while the
  // Shadow People hunt, a lit space costs 4 (Umbral Stab strikes there).
  // Doors the team has unlocked count as open. Cached per goal, key set and mode.
  const avoidLit = () => state.monsters.some((m) => MONSTER_BY_ID[m.kind]?.onEnterLit) && !state.flags?.noLight;
  // Shamblers' spaces (walking into one Envelops you): routes go round them.
  const shamblerCells = () => new Set(state.monsters.filter((m) => MONSTER_BY_ID[m.kind]?.actsBy === 'chase').map((m) => m.pos));
  const distTo = (goal) => {
    const lit = avoidLit();
    const ov = doorOverride(state);
    const avoid = shamblerCells();
    // The Erlking's daughters (erlking.js): the one carrying the Child walks round them.
    const me = state.players[state.cur];
    const dau = new Set(me && (me.carry ?? []).some((c) => c.item === 'child') ? state.erlDaughters ?? [] : []);
    const k = `${goal}:${[...dau].join('.')}:${state.keys ?? 0}:${lit}:${state.followStreets ? 'r' : ''}:${ov ? JSON.stringify([state.doors, state.lockdown, state.allDoorsOpen, state.doorPass]) : ''}:${[...avoid].join(',')}`;
    if (!fields.has(k)) {
      const open = unlockedFn(state, board);
      const n = g.cells.length;
      const dist = new Int32Array(n).fill(-1);
      const best = new Float64Array(n).fill(Infinity);
      best[goal] = 0;
      // Small Dijkstra with a bucket queue (costs are small integers).
      const buckets = [[goal]];
      for (let c = 0; c < buckets.length; c++) {
        for (const i of buckets[c] ?? []) {
          if (best[i] !== c || dist[i] >= 0) continue;
          dist[i] = c;
          const { x, y } = g.coords(i);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!g.inBounds(x + dx, y + dy)) continue;
            // From the neighbour back to here: walking toward the goal.
            if (!g.canStep(x + dx, y + dy, -dx, -dy, open, ov)) continue;
            // Follow streets (on in the game): on a road the pawn keeps to it,
            // leaving only through a door, so the routes do too.
            if (state.followStreets) {
              const sides = roadSides(state, board, x + dx, y + dy);
              if (sides !== null && !(sides & DIRS.find(([ddx, ddy]) => ddx === -dx && ddy === -dy)[3])) continue;
            }
            const j = g.index(x + dx, y + dy);
            if (avoid.has(i) && i !== goal) continue;   // not through a Shambler
            const cost = c + 1 + (lit && (board.light[i] ?? 0) >= state.config.litThreshold ? 3 : 0) + (dau.has(i) && i !== goal ? 5 : 0);
            if (cost < best[j]) { best[j] = cost; (buckets[cost] ??= []).push(j); }
          }
        }
      }
      fields.set(k, dist);
    }
    return fields.get(k);
  };
  const sites = mapSites(g);
  const siteCells = (at) => (at === 'lair' ? [state.mystery?.spawnCell ?? -1] : at === 'start' ? [board.startCell()] : at === 'any' ? sites.all : sites[at] ?? []).filter((c) => c >= 0);
  const carrying = (pl, item) => (pl.carry ?? []).find((c) => c.item === item);
  const teamHas = (item) => state.players.some((p) => !p.dead && carrying(p, item));

  // Where this investigator wants to go now: a list of cells (the nearest wins).
  // Set by goals(): the goal is the monster itself (stop beside it to fight), not a
  // place it happens to stand on (a Lair to deliver to).
  let fighting = false;
  let spacing = false;   // fighting the Dullahan from a space apart (goals: spacedBeside)
  let luring = false;    // drawing a Pontianak out of a nook (goals): the move comes before Defense
  // Can this investigator hurt the monster at all (a damaging skill it isn't immune to)?
  // What a piece of Equipment is worth against this monster (expert): the
  // damage it can expect to get through the toughness, more for a weakness hit
  // (it advances the track), nothing for an element the monster is immune to.
  // (In `pl`'s hands: their grade in the skill's stat moves its damage, equipmentPlay.js scaledFx.)
  const itemValue = (id, m, pl = state.players[state.cur]) => {
    const mc = MONSTER_BY_ID[m?.kind];
    if (!mc) return 0;
    const tough = m.tough ?? mc.toughness ?? 0;
    let best = 0;
    for (const a of EQUIPMENT_BY_ID[id]?.abilities ?? []) {
      const fx = scaledFx(a.fx ?? {}, a, pl, state);
      if (fx.dmg === undefined || mc.immune.includes(a.kind)) continue;
      const raw = rawDamage(fx, a);
      const through = fx.ignoreToughness ? raw : Math.max(0, raw - (tough === null ? Infinity : tough) + (fx.toughDown ?? 0));
      best = Math.max(best, (Number.isFinite(through) ? through : 0) + (isWeakTo(state, m, a.kind) ? 4 : 0));
    }
    return best;
  };
  // A skill's expected damage before toughness, at this player's grade: a die counts 3.5.
  const rawDamage = (fx, a, vals = null) => {
    const shift = fx.dmgShift ?? 0;
    if (fx.dmg === 'die') return Math.max(1, (vals ? vals[0] ?? 0 : 3.5) + shift) + (fx.dmgPlus ?? 0);
    if (fx.dmg === 'sum') return Math.max(1, (vals ? vals.reduce((x, y) => x + y, 0) : 3.5 * a.dice) + shift) + (fx.dmgPlus ?? 0);
    if (fx.dmg === 'high') return Math.max(1, (vals ? Math.max(...vals) : 5) + shift);
    if (fx.dmg === 'face') return Math.max(1, (vals ? vals[0] ?? 0 : 3.5) * (fx.faceX ?? 1) + shift) + (fx.dmgPlus ?? 0);
    return typeof fx.dmg === 'number' ? fx.dmg : 0;
  };
  // An Equipment card's worth as a weapon in `pl`'s hands: against the monster if it's out, else its best
  // expected damage.
  const weaponValue = (id, pl) => {
    const m = state.monsters.find((x) => x.hp !== null);
    if (m) return itemValue(id, m, pl);
    let best = 0;
    for (const a of EQUIPMENT_BY_ID[id]?.abilities ?? []) {
      const fx = scaledFx(a.fx ?? {}, a, pl, state);
      if (fx.dmg !== undefined) best = Math.max(best, rawDamage(fx, a));
    }
    return best;
  };
  // Held to a die or so a turn (Death's Door, Encumbered), has `p` the dice for one of this card's attacks? (Anyone
  // else will: the team's black dice grow through the night.)
  const canFire = (it, p) => {
    const lim = turnLimits(state, board, p);
    if (!lim.deathsDoor && !lim.encumbered) return true;
    const dice = lim.dice + (p.white ?? 0);
    return (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.dmg !== undefined && (a.dice ?? 0) <= dice);
  };
  // Hand over (expert): a weapon to a teammate on my space who does clearly more with it (2+ damage), or
  // who has none while I have spares. Never my only weapon. Once a turn.
  function handOver(pl) {
    if (!expert || pl.order?.kind === 'bring' || state.handedOver === `${state.round}:${state.cur}`) return null;
    const mates = state.players.filter((p) => p !== pl && !p.dead && !p.escaped && p.pos === pl.pos);
    if (!mates.length) return null;
    const weapons = (p) => p.inventory.equipment.filter((it) => weaponValue(it.id, p) > 0).length;
    const mine = weapons(pl);
    let best = null;
    pl.inventory.equipment.forEach((it, i) => {
      if (it.keepsake && pl.quirks?.includes('sentimental')) return;   // (Sentimental: not that one)
      // Overwatch (synergies.js): keep the last gun it can fire.
      if (fieldSyn(state, pl, 'overwatch') && hasOverwatchGun({ inventory: { equipment: [it] } }) && pl.inventory.equipment.filter((x) => hasOverwatchGun({ inventory: { equipment: [x] } })).length <= 1) return;
      const myV = weaponValue(it.id, pl);
      if (myV <= 0) return;
      for (const m of mates) {
        if (it.gaveBy === m.seat || !canFire(it, m)) continue;   // (never a gift straight back, nor one they lack the dice for)
        const theirV = weaponValue(it.id, m), theirs = weapons(m);
        const better = theirV >= myV + 2 && mine > 1;
        const share = theirs === 0 && mine > 1 && theirV > 0;
        if ((better || share) && (!best || theirV - myV > best.gain)) best = { gain: theirV - myV, action: { type: 'give', item: i, to: m.seat, seat: state.cur } };
      }
    });
    return best?.action ?? null;
  }
  // How much this player's attack skills want a die showing v (to keep it for them).
  const dieUse = (pl, v) => {
    let n = 0;
    for (const it of pl.inventory.equipment) for (const a of EQUIPMENT_BY_ID[it.id]?.abilities ?? []) {
      if (a.fx?.dmg === undefined || !a.dice || !a.req) continue;
      const r = String(a.req);
      if (a.dice === 1) { if (checkRequirement(r, [v], {})) n++; continue; }
      // Several dice against a total: does this die leave room (low for 'N-', high for 'N+')?
      const m = /^(\d+)([+\-])$/.exec(r);
      if (m) n += m[2] === '-' ? (v <= Math.floor(+m[1] / a.dice) ? 1 : 0) : (v >= Math.ceil(+m[1] / a.dice) ? 1 : 0);
      else if (r.includes(',') && checkRequirement(r.split(',')[0].trim(), [v], {})) n++;   // a spell's face
      else if (riteOf(r) && (!riteOf(r).cond || checkRequirement(riteOf(r).cond, [v], {}))) n++;   // a Rite's pair
    }
    return n;
  };
  const armed = (pl) => {
    const m = state.monsters[0];
    if (expert && m && m.hp !== null) return pl.inventory.equipment.some((it) => itemValue(it.id, m) >= 2);
    const immune = MONSTER_BY_ID[m?.kind]?.immune ?? [];
    return pl.inventory.equipment.some((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.dmg !== undefined && !immune.includes(a.kind)));
  };
  // Survival (expert): at Death's Door any hit kills. With one coming, the spaces within reach (this turn's dice) where none
  // lands. Empty when there's nowhere safe, or no need. (Running sooner, whenever two blows could kill, was tried on
  // 2026-12-22 and saved nobody: the others were left to fight alone. docs/PACE.md.)
  const safeMemo = new Map();
  const hurtMost = (pl) => Object.values(pl.injuries ?? {}).some((v) => v >= DEATHS_DOOR);   // at Death's Door: any hit kills
  // The healing card in hand that can treat a teammate, and the worst hurt of those it would help (two tiers or more).
  const treats = (e) => { const fx = (e.a ?? e.card.abilities[e.ability]).fx ?? {}; return fx.target === 'ally' && fx.heal ? fx.heal : null; };
  const badly = (p, heal) => (!p.dead && !p.escaped ? Math.max(0, ...Object.keys(heal).map((t) => p.injuries?.[t] ?? 0)) : 0);
  function patient(pl, ready) {
    for (const e of ready) {
      const heal = treats(e);
      if (!heal) continue;
      const p = targetsFor(state, board, pl, e.a ?? e.card.abilities[e.ability]).filter((t) => t.seat !== pl.seat).map((t) => state.players[t.seat])
        .sort((a, b) => badly(b, heal) - badly(a, heal))[0];
      if (p && badly(p, heal) >= 2) return { ...e.action, target: { seat: p.seat } };
    }
    return null;
  }
  // Carrying a Medical Kit, a teammate badly hurt a few steps off and no blow coming at me: go to them. With no monster out
  // there's time to cross the town for it (one left at Death's Door can do little but shelter till midnight).
  const MEDIC_REACH = 8, MEDIC_REACH_EARLY = 30;
  function houseCall(pl) {
    if (!expert || env.BOT_MEDIC === '0' || state.cur !== pl.seat || (state.monsters ?? []).some((m) => (m.danger ?? []).includes(pl.seat))) return null;
    const kit = pl.inventory.equipment.some((it) => !it.spent && (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.target === 'ally' && a.fx.heal?.P));
    if (!kit) return null;
    const to = state.players.filter((p) => p !== pl && p.pos >= 0 && badly(p, { P: 1 }) >= 2).map((p) => ({ c: p.pos, d: distTo(p.pos)[pl.pos] }))
      .filter((x) => x.d > 0 && x.d <= (state.monsters.length ? MEDIC_REACH : MEDIC_REACH_EARLY)).sort((a, b) => a.d - b.d)[0];
    return to ? [to.c] : null;
  }
  function safeSpots(pl) {
    if (!expert || state.cur !== pl.seat) return [];
    if (!hurtMost(pl) && !state.deathsDoor) return [];
    if (!state.monsters.some((x) => (x.danger ?? []).includes(pl.seat))) return [];
    const hit = (i, o) => state.monsters.some((m) => m.pos >= 0 && hitsAt(state, board, m, pl.seat, i, o).length > 0);
    const reach = state.pool.filter((d, n) => !d.spent && !state.defSlots.includes(n)).reduce((t, d) => t + d.v, 0)
      + state.slots.filter((n) => !state.pool[n].spent).reduce((t, n) => t + state.pool[n].v, 0) + (state.steps ?? 0);
    if (!reach) return [];
    const k = `${state.turn}:${pl.seat}:${pl.pos}:${reach}`;
    if (safeMemo.has(k)) return safeMemo.get(k);
    const from = distTo(pl.pos);
    const clear = g.cells.map((c, i) => (c.walkable && from[i] > 0 && from[i] <= reach && !hit(i) ? i : -1)).filter((i) => i >= 0);
    // Best: out of its reach whatever the others do. (Many who ran and died had been safe until a teammate moved.)
    const sure = clear.filter((i) => !hit(i, { alone: true }));
    const out = sure.length ? sure : clear;
    safeMemo.set(k, out);
    return out;
  }
  // Teamwork while investigating (expert): each bot claims the marker it's
  // going for (memo.claims: seat -> cell, shared by every seat this bot plays).
  // A marker is worth less when a teammate has claimed it or one near it (the
  // same building, a few spaces off), or when a teammate (a human too) is
  // clearly nearer to it. A claim sticks from turn to turn unless its marker is
  // used, taken over, or something much nearer turns up.
  const NEAR_CLAIM = 3, CLOSER_BY = 2;
  function claimMarker(pl, marks) {
    memo.claims ??= new Map();
    const usedSet = new Set(state.used ?? []);
    const others = state.players.filter((p) => p !== pl && !p.dead && !p.escaped);
    for (const [seat, c] of memo.claims) if (usedSet.has(c) || state.players[seat]?.dead || seat === pl.seat && !marks.includes(c)) memo.claims.delete(seat);
    const theirs = others.map((p) => memo.claims.get(p.seat)).filter((c) => c !== undefined);
    const mine = distTo;   // distTo(goal)[cell]: walking cost
    let best = null;
    for (const m of marks) {
      const d = mine(m)[pl.pos];
      if (d < 0) continue;
      let cost = d;
      if (theirs.includes(m)) cost += 40;                                             // a teammate's already
      else if (theirs.some((c) => cellRange(g, c, m) <= NEAR_CLAIM)) cost += 10;      // the same building, as good as
      // A teammate (bot or human) much nearer to it: likely theirs.
      for (const p of others) {
        if (memo.claims.has(p.seat) && memo.claims.get(p.seat) !== m) continue;    // a bot going elsewhere
        const dp = mine(m)[p.pos];
        if (dp >= 0 && dp + CLOSER_BY < d) { cost += 6; break; }
      }
      if (!best || cost < best.cost) best = { m, cost };
    }
    if (!best) return null;
    // Keep the claim unless the new choice is clearly better.
    const cur = memo.claims.get(pl.seat);
    if (cur !== undefined && cur !== best.m && marks.includes(cur) && !theirs.includes(cur)) {
      const dc = mine(cur)[pl.pos];
      if (dc >= 0 && dc <= best.cost + 4) return cur;
    }
    memo.claims.set(pl.seat, best.m);
    return best.m;
  }
  // The Shambler (shambler.js): a teammate inside and an element it hasn't taken yet in hand: go and strike it
  // (stopping beside it). Otherwise keep as far from every Shambler as the town allows.
  const SPLIT_AT = 3;
  const myElements = (pl) => new Set(pl.inventory.equipment.flatMap((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).filter((a) => a.kind && (a.fx?.target === 'monster' || a.fx?.dmg !== undefined)).map((a) => a.kind)));
  function shamblerGoals(pl) {
    const list = state.monsters.filter((m) => MONSTER_BY_ID[m.kind]?.actsBy === 'chase');
    if (!list.length) return null;
    if (pl.enveloped) return [pl.pos];
    const mine = myElements(pl);
    const rescue = list
      .filter((m) => (m.inside ?? []).length && [...mine].some((k) => !(m.elementsHit ?? []).includes(k)))
      .map((m) => ({ m, d: distTo(m.pos)[pl.pos] }))
      .filter((x) => x.d >= 0)
      .sort((a, b) => a.d - b.d)[0];
    if (rescue) { fighting = true; return [rescue.m.pos]; }
    // Run: the spaces whose nearest Shambler is farthest away (by walking).
    const fields = list.map((m) => distTo(m.pos));
    let bestD = -1;
    const far = new Int32Array(g.cells.length).fill(-1);
    g.cells.forEach((c, i) => {
      if (!c.walkable) return;
      let d = Infinity;
      for (const f of fields) d = Math.min(d, f[i] < 0 ? 999 : f[i]);
      far[i] = d;
      if (d > bestD && distTo(i)[pl.pos] >= 0) bestD = d;
    });
    const out = [];
    far.forEach((d, i) => { if (d >= bestD - 1 && d > 0 && g.cells[i].walkable) out.push(i); });
    return out.length ? out : null;
  }
  // Escorting (designer, 2026-12-04): a survivor in tow and the van within ESCORT_MAX walking spaces. The expert
  // goes straight there and doesn't search on the way (an Attack Obol's hit would kill them); farther off, it carries
  // on as usual and takes them along if the night allows.
  const ESCORT_MAX = 20;
  // (Any safe place counts: the van, a Police Cruiser, a Safe House, the church... rescue.js safeGoals.) Returns the
  // goal cells, or null.
  function escorting(pl) {
    if (!(state.rescues ?? []).some((r) => r.status === 'following' && r.seat === pl.seat)) return null;
    // (The Lost Child lets nobody investigate: until the monster is out there's nothing better to do than see them home,
    // however far. Before 2026-12-22 the bot circled an Investigation it could never open.)
    const max = cantInvestigate(state, pl) && !state.monsters.length ? Infinity : ESCORT_MAX;
    const near = safeGoals(state, board).map((c) => ({ c, d: distTo(c)[pl.pos] })).filter((x) => x.d >= 0 && x.d <= max);
    if (!near.length) return null;
    const best = Math.min(...near.map((x) => x.d));
    return near.filter((x) => x.d === best).map((x) => x.c);
  }
  // Escaping gazers (the Barghest, and the Pack of Barghests hypothesis, 2026-12-06): only one escape is needed. One
  // runner, the least hurt (cleansed, or the one who goes to be), and everyone else hides: indoors, where no Barghest
  // can go, out of every gaze's line, the nearest such space by walking, and once there stays put. When the way out
  // opens the runner goes for it.
  // (Tuning levers from the environment in node; the browser has no `process`.)
  const env = (typeof process !== 'undefined' && process.env) || {};
  const HIDE_REACH = Number(env.HIDE_REACH ?? 6);   // cover further than this isn't worth the walk in the open
  const gazers = () => state.monsters.filter((m) => m.pos >= 0 && MONSTER_BY_ID[m.kind]?.abilities.some((a) => a.name === 'Death Gaze') && !m.disabled?.['Death Gaze']);
  const seen = (cell, ms) => ms.some((m) => m.pos === cell || lineOfSight(board, m.pos, cell));
  function gazeEscape(pl) {
    const id = knownMonster(state);
    const sc = scriptOf(id);
    if (!sc?.steps.some((st) => st.do === 'escape') || !state.monsters.length || env.GAZE_PLAN === '0') return null;
    const ms = gazers();
    if (!ms.length) return null;
    const team = state.players.filter((p) => !p.dead && !p.escaped && p.pos >= 0);
    // Only a quick team plays it (Speed B+ on average): a slow one can't get to cover between gazes, and does better
    // committing to the run (playtests 2026-12-06: the plan cost all-D and all-C teams 20-40 points).
    const quick = team.reduce((t, p) => t + GRADE_MOD[gradeIn(state, p, 'speed')], 0) / Math.max(1, team.length);
    if (quick < GRADE_MOD.B - 0.01) return null;
    const cleansed = team.filter((p) => p.status?.cleanse);
    const hurt = (p) => Object.values(p.injuries ?? {}).reduce((t, v) => t + v, 0);
    const start = board.startCell();
    const fromStart = distTo(start);
    // The runner: the least hurt of the cleansed; with none cleansed yet, the least hurt goes to be (the script's
    // cleanse step) while the others keep hidden: only the runner needs to cross the river.
    const pick = (list) => [...list].sort((a, b) => hurt(a) - hurt(b) || (fromStart[a.pos] ?? 99) - (fromStart[b.pos] ?? 99) || a.seat - b.seat)[0];
    // (Sticky: once chosen, the runner stays the runner while it lives, so the role doesn't hop as gazes land; a
    // runner not cleansed yet gives way to one who is.)
    let runner = team.find((p) => p.seat === memo.runner);
    if (!runner || (!runner.status?.cleanse && cleansed.length)) runner = pick(cleansed.length ? cleansed : team);
    memo.runner = runner?.seat;
    if (pl === runner && !pl.status?.cleanse) return null;
    const hidden = g.cells.map((c, i) => (c.walkable && c.area === 'indoor' && !seen(i, ms) ? i : -1)).filter((i) => i >= 0);
    if (pl === runner && wayOutOpen(state)) return [start];
    // Hidden already: stay (every step on open ground is a gaze). Else the nearest hiding place by walking.
    // Against Flush Out (the Alpha Pack, 2026-12-06): one to a building, and none where the Alpha can reach (a wall
    // within its close-in plus Mid range): a flush then catches one at most, or no one.
    const flushers = state.monsters.filter((m) => m.pos >= 0 && !m.disabled?.['Flush Out'] && MONSTER_BY_ID[m.kind]?.abilities.some((a) => a.name === 'Flush Out'));
    const shellOf = new Map();
    const shell = (c) => {
      if (!shellOf.has(c)) { const b = buildingShell(board, c); for (const k of b?.cells ?? [c]) shellOf.set(k, b); }
      return shellOf.get(c);
    };
    const reachOfFlush = (m) => RANGE.mid + (parseAbility(MONSTER_BY_ID[m.kind].abilities.find((a) => a.name === 'Flush Out').text).ops[0]?.n ?? 0);
    const exposed = (c) => flushers.some((m) => (shell(c)?.edges ?? []).some((e) => cellRange(g, m.pos, e.out) <= reachOfFlush(m)));
    const crowded = (c) => team.some((p) => p !== pl && p !== runner && p.pos >= 0 && shell(c)?.cells.includes(p.pos));
    const risk = (c) => (flushers.length ? (crowded(c) ? 2 : 0) + (exposed(c) ? 1 : 0) : 0);
    if (hidden.includes(pl.pos) && !risk(pl.pos)) return [pl.pos];
    const { x, y } = g.coords(pl.pos);
    const walk = g.moveField(x, y, { keys: false }).dist;
    const reach = flushers.length ? HIDE_REACH + 4 : HIDE_REACH;
    const ok = hidden.filter((i) => walk[i] >= 0 && walk[i] <= reach).sort((a2, b2) => risk(a2) - risk(b2) || walk[a2] - walk[b2]);
    if (hidden.includes(pl.pos) && (!ok.length || risk(ok[0]) >= risk(pl.pos))) return [pl.pos];
    return ok.length ? ok.slice(0, 2) : null;   // no cover close by: the long walk is worse than the old way (head for the way out)
  }
  // --- Orders (orders.js; designer, 2026-12-22): what the player asked of this companion ---------------------------------
  // After saving their own life, before everything they would think of themselves.
  const WITH_R = 2, WITH_SEARCH = 4, GUARD_R = 10, GUARD_FIGHT = 3;   // (GUARD_FIGHT: how near you it must be before they go for it)
  const FINDS = ['investigation', 'research', 'whiteDice', 'blackDice', 'key', 'equipment'];
  // The markers still to search that `ok(cell)` allows and they can walk to (badly hurt: no Investigations).
  function finds(pl, ok) {
    const used = new Set(state.used ?? []), hurt = tooHurtToSearch(pl) || cantInvestigate(state, pl);
    return g.cells.map((c, i) => i).filter((i) => {
      const k = g.cells[i].marker;
      return FINDS.includes(k) && !(hurt && k === 'investigation') && !used.has(i) && i !== pl.pos && ok(i) && markerKnown(state, i, k) && distTo(i)[pl.pos] > 0;
    });
  }
  // Where to go for a search order: a marker there, else a corner of it nobody has looked into; [] when it's all done.
  function searchLeft(pl, o) {
    const marks = finds(pl, (i) => inSearch(g, o, i));
    if (marks.length) { const c = claimMarker(pl, marks); return c === null ? marks : [c]; }
    if (cellRange(g, pl.pos, o.cell) > 3 && !memo.reached?.has(`${pl.seat}:${o.cell}:${o.round}`)) return distTo(o.cell)[pl.pos] > 0 ? [o.cell] : [];
    (memo.reached ??= new Set()).add(`${pl.seat}:${o.cell}:${o.round}`);
    return explore(pl).filter((i) => inSearch(g, o, i) && distTo(i)[pl.pos] > 0);
  }
  // Why the order is over, or '' while it stands (the bot then ends it: act).
  function orderOver(pl) {
    const o = pl.order, to = state.players[o.seat];
    if (o.kind === 'search') return searchLeft(pl, o).length ? '' : 'nothing left to search there';
    if (o.kind === 'go') return pl.pos === o.cell || distTo(o.cell)[pl.pos] > 0 ? '' : 'can’t get there';
    if (o.kind === 'attack' || o.kind === 'away') return state.monsters.some((m) => m.pos >= 0) ? '' : 'nothing out there now';
    if (!to || to.dead || to.escaped) return 'on their own again';
    if (o.kind === 'bring' && !broughtThing(pl, o)) return 'hasn’t got it any more';
    if (o.kind === 'bring' && state.round - o.round >= BRING_ROUNDS) return 'couldn’t get it to you';
    return '';
  }
  function orderGoals(pl) {
    const o = pl.order, to = o && state.players[o.seat];
    if (!o || !expert || state.cur !== pl.seat) return null;
    if (o.kind === 'search') { const l = searchLeft(pl, o); return l.length ? l : null; }
    if (o.kind === 'go') return [o.cell];
    if (o.kind === 'attack') {
      const m = state.monsters.filter((x) => x.pos >= 0).sort((a, b) => cellRange(g, a.pos, pl.pos) - cellRange(g, b.pos, pl.pos))[0];
      if (!m) return null;
      fighting = true; return [m.pos];
    }
    if (o.kind === 'away') { const l = farOff(pl); return l.length ? l : null; }
    if (!to || to.dead || to.escaped || to.pos < 0) return null;
    if (o.kind === 'bring') return [to.pos];
    const from = distTo(to.pos), taken = new Set(state.monsters.map((m) => m.pos));
    const by = g.cells.map((c, i) => i).filter((i) => g.cells[i].walkable && !taken.has(i) && from[i] > 0 && from[i] <= WITH_R && (i === pl.pos || distTo(i)[pl.pos] > 0));
    if (o.kind === 'guard') {
      const m = state.monsters.filter((x) => x.pos >= 0 && cellRange(g, x.pos, to.pos) <= GUARD_R).sort((a, b) => cellRange(g, a.pos, to.pos) - cellRange(g, b.pos, to.pos))[0];
      // (Near you, not off to meet it: "Attack it" is an order of its own. Designer's playtest, 2026-12-28.)
      if (m && m.hp !== null && armed(pl) && cellRange(g, m.pos, to.pos) <= GUARD_FIGHT) { fighting = true; return [m.pos]; }
      if (m && by.length) { const d = Math.min(...by.map((i) => cellRange(g, i, m.pos))); return by.filter((i) => cellRange(g, i, m.pos) === d); }
    }
    // Beside them already: look into what is right there, or wait.
    if (pl.pos === to.pos || by.includes(pl.pos)) {
      const near = o.kind === 'with' && !state.monsters.length ? finds(pl, (i) => from[i] >= 0 && from[i] <= WITH_SEARCH) : [];
      const c = near.length ? claimMarker(pl, near) : null;
      return c === null ? [pl.pos] : [c];
    }
    return by.length ? by : [to.pos];
  }
  // Out of every monster's way: the nearest spaces this far off (or as far as the town allows) where nothing they have
  // declared lands. Where they stand, if that will do.
  const AWAY = 8;
  function farOff(pl, from = state.monsters.filter((m) => m.pos >= 0).map((m) => m.pos), r = AWAY) {
    if (!from.length) return [];
    const walk = distTo(pl.pos), off = (i) => Math.min(r, ...from.map((c) => cellRange(g, c, i)));
    let best = -1, out = [];
    g.cells.forEach((c, i) => {
      if (!c.walkable || !(i === pl.pos || (walk[i] > 0 && walk[i] <= 24))) return;
      const d = off(i);
      if (d > best) { best = d; out = []; }
      if (d === best) out.push(i);
    });
    if (out.includes(pl.pos) && !strikes(pl, pl.pos)) return [pl.pos];
    out = out.sort((a, b) => walk[a] - walk[b]).slice(0, 12);
    const clear = out.filter((i) => i !== pl.pos && !strikes(pl, i));
    return clear.length ? clear : out;
  }
  // Would anything the monsters have declared land on `pl` at this space?
  const strikes = (pl, cell) => state.monsters.some((m) => m.pos >= 0 && hitsAt(state, board, m, pl.seat, cell).length > 0);
  // The last turn before midnight, the place it will rise marked (Initiative): anyone badly hurt, or with a survivor in tow,
  // isn't standing there when it does.
  function offTheMark(pl) {
    const at = state.mystery?.spawnCell ?? -1;
    if (!expert || off('BOT_MARK') || at < 0 || state.monsters.length || !knownMonster(state) || state.config.turnsToMidnight - clockTurn(state) > 1) return null;
    const led = (state.rescues ?? []).some((r) => r.status === 'following' && r.seat === pl.seat);
    if (!led && Math.max(0, ...Object.values(pl.injuries ?? {})) < 2) return null;
    return cellRange(g, pl.pos, at) < AWAY ? farOff(pl, [at]) : null;
  }
  // Where a walk of `n` steps towards `to` (stopping `short` of it) ends.
  function walkEnd(pl, to, n, short = 0) {
    const dist = distTo(to), open = unlockedFn(state, board), ov = doorOverride(state);
    let at = pl.pos;
    for (; n > 0 && dist[at] > short; n--) {
      const { x, y } = g.coords(at);
      let next = -1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!g.inBounds(x + dx, y + dy) || !g.canStep(x, y, dx, dy, open, ov)) continue;
        const i = g.index(x + dx, y + dy);
        if (dist[i] >= 0 && dist[i] < dist[at] && (next < 0 || dist[i] < dist[next])) next = i;
      }
      if (next < 0) break;
      at = next;
    }
    return at;
  }
  function goals(pl) {
    fighting = false;
    luring = false;
    spacing = false;
    // (An order stands while no Shambler is close: orders.js.)
    const sg = shamblerGoals(pl);
    if (sg && !(pl.order && !pl.enveloped && [...shamblerCells()].every((c) => cellRange(g, c, pl.pos) > 6))) return sg;
    // At Death's Door with the monster's blow coming: get out of its way first.
    const safe = safeSpots(pl);
    if (safe.length) return safe;
    const told = orderGoals(pl);
    if (told) return told;
    // A survivor in tow (rescue.js): take them to the van, if it isn't too far. (After an order: the player said so.)
    const esc = escorting(pl);
    if (esc) return esc;
    const clear = offTheMark(pl);
    if (clear) return clear;
    const call = houseCall(pl);
    if (call) return call;
    // A trap of the team's on the monster's way (expert): stand where it will spring.
    const tp = trapGround(pl);
    if (tp) return tp;
    // Nothing that can hurt the monster, and a Care Package is out: go and get something.
    if (state.crates?.length && state.monsters.length && !armed(pl)) return state.crates.map((c) => c.cell);
    const gz = gazeEscape(pl);
    if (gz) return gz;
    // The Mare (2026-12-14): a teammate being ridden comes first; only a blow from beside them throws it off.
    const ridden = state.players.find((p) => p !== pl && !p.dead && p.ridden && state.monsters.some((m) => m.id === p.ridden));
    if (ridden && !pl.ridden) { fighting = true; return [ridden.pos]; }
    // The Gloam (gloam.js): a teammate Held in the dark and no light to hand: the nearest of us goes and stands beside them.
    const held = state.players.find((p) => p !== pl && !p.dead && !p.dying && p.darkHeld !== undefined);
    if (expert && held && pl.darkHeld === undefined) {
      const way = distTo(held.pos);
      const free = state.players.filter((p) => p !== held && !p.dead && !p.dying && !p.escaped && p.pos >= 0 && p.darkHeld === undefined && way[p.pos] >= 0)
        .sort((a, b) => way[a.pos] - way[b.pos] || a.seat - b.seat);
      const by = free[0] === pl && way[pl.pos] <= 8 ? besideFree(pl, held.pos) : [];
      if (by.length) { fighting = true; spacing = true; return by; }
    }
    // The Night Hag (hag.js): Weighted, shake it off in the light (stand there: a turn begun lit sheds 1); heavily
    // Weighted, behind the Hag Stone if it's hung.
    if (HAG_LIGHT && weightOf(pl) && hagIn(state)) {
      if (state.hagWard && weightOf(pl) >= 2) {
        const inside = g.cells.map((c, i) => (c.walkable && inWard(state, board, i) && (i === pl.pos || (distTo(i)[pl.pos] ?? -1) >= 0) ? i : -1)).filter((i) => i >= 0);
        if (inside.length) return inside;
      }
      if (litAt(state, board, pl.pos)) return [pl.pos];
      const lit = g.cells.map((c, i) => (c.walkable && litAt(state, board, i) && cellRange(g, i, pl.pos) <= 10 && !state.players.some((p) => p !== pl && !p.dead && p.pos === i) ? i : -1)).filter((i) => i >= 0);
      if (lit.length) return lit;
    }
    // The Death Coach, Broken Down (deathCoach.js): the nearest two of us go beside it to pull the linchpin.
    const bc = theCoach(state);
    if (bc?.brokenDown && bc.pos >= 0) {
      const by = besideFree(pl, bc.pos);
      const d = distTo(by.length ? by : [bc.pos]);
      const mine = d[pl.pos] ?? -1;
      const closer = state.players.filter((p) => p !== pl && !p.dead && !p.dying && (d[p.pos] ?? -1) >= 0 && (mine < 0 || d[p.pos] < mine)).length;
      if (mine >= 0 && closer < 2) { fighting = true; return by.length ? by : [bc.pos]; }
    }
    // The Kelpie (kelpie.js): someone Stuck Fast, or under the water: the nearest two of us go beside them to pull
    // them loose (any free 4+). Under the water, everyone who can get there.
    const stuck = KELPIE_PULL && state.players.find((p) => p !== pl && !p.dead && p.stuck !== undefined && p.stuck !== null);
    if (stuck && (pl.stuck === undefined || pl.stuck === null)) {
      const by = besideFree(pl, stuck.pos);
      const d = distTo(by.length ? by : [stuck.pos]);
      const mine = d[pl.pos] ?? -1;
      const closer = state.players.filter((p) => p !== pl && p !== stuck && !p.dead && !p.dying && (d[p.pos] ?? -1) >= 0 && (mine < 0 || d[p.pos] < mine)).length;
      if (mine >= 0 && (stuck.drowning !== undefined || closer < 2)) { fighting = true; return by.length ? by : [stuck.pos]; }
    }
    // The Long Dark, behind its family (longDark.js): burn them in the light. One standing in it first; with a light to
    // hand, the nearest; no light, a pool of it, for them to come out into; none left, the nearest.
    if (expert && state.monsters.some(veiled)) {
      const kin = state.monsters.filter((m) => m.darkOf && m.pos >= 0).sort((a, b) => cellRange(g, pl.pos, a.pos) - cellRange(g, pl.pos, b.pos));
      const lit = kin.find((m) => litAt(state, board, m.pos));
      const bright = pl.inventory.equipment.some((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.light && a.fx.target !== 'monster'));
      const pools = lit || bright || (kin[0] && cellRange(g, pl.pos, kin[0].pos) <= RANGE.close) ? [] : lightPools().filter((c) => c === pl.pos || (distTo(c)[pl.pos] ?? -1) >= 0);
      if (pools.length) return pools;
      const to = lit ?? kin[0];
      if (to) { fighting = true; return [to.pos]; }
    }
    // A summoned minion (minions.js) close by: it has to die before the night is won, so fight it. (It isn't the
    // hunted monster: the bots know only what the Casebook shows.)
    const minion = state.monsters.filter((m) => m.minion && m.pos >= 0 && m.hp !== null)
      .sort((a, b) => cellRange(g, pl.pos, a.pos) - cellRange(g, pl.pos, b.pos))[0];
    if (minion && (cellRange(g, pl.pos, minion.pos) <= 5 || state.bossDown)) { fighting = true; return [minion.pos]; }
    // Gear the Gremlin dropped (gremlin.js): the nearest of us goes to pick it up.
    if (GREMLIN_FIX && state.gear?.length) {
      const near = state.gear.filter((gr) => {
        const mine = cellRange(g, pl.pos, gr.cell);
        return !state.players.some((p) => p !== pl && !p.dead && cellRange(g, p.pos, gr.cell) < mine);
      }).map((gr) => gr.cell);
      if (near.length) return near;
    }
    // The Corrupted Yaksha (yaksha.js): the best cutter of us goes to the neck that severs most (3+ spaces).
    const yk = yakshaIn(state);
    if (YAKSHA_CUT && yk && yk.pos >= 0 && state.grove?.length) {
      const score = (p) => cutNeed(state, p) * 100 + cellRange(g, p.pos, yk.pos);
      const cutter = state.players.filter((p) => !p.dead && !p.dying && !p.escaped).sort((a, b) => score(a) - score(b))[0];
      if (cutter === pl) {
        const necks = state.grove.map((c) => [c, severs(state, board, c)]).filter(([, n]) => n >= 3)
          .sort((a, b) => b[1] - a[1] || cellRange(g, pl.pos, a[0]) - cellRange(g, pl.pos, b[0]));
        if (necks.length) return [necks[0][0]];
      }
    }
    // The Sluagh (sluagh.js): out of the Sweep's row; the wounded go behind a shut west side (or into the nearest
    // building, to shut it).
    const sl = sluaghIn(state);
    if (sl && sl.pos >= 0 && !sheltered(state, board, pl)) {
      const myRow = g.coords(pl.pos).y;
      if (SLUAGH_DODGE && (sl.intents ?? []).some((i) => i.row === myRow)) {
        const out = [];
        for (let d = 1; d <= 3 && !out.length; d++) for (const dy of [-d, d]) {
          const y = myRow + dy;
          if (y < 0 || y >= g.rows) continue;
          for (let dx = -2; dx <= 2; dx++) { const x = g.coords(pl.pos).x + dx; if (g.inBounds(x, y) && g.cells[g.index(x, y)].walkable !== false) out.push(g.index(x, y)); }
        }
        if (out.length) return out;
      }
      const hurtN = Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);
      if (SLUAGH_SHELTER && hurtN >= SHELTER_AT) {
        const indoor = [];
        for (let c = 0; c < g.cells.length; c++) if (g.cells[c].area === 'indoor' && cellRange(g, pl.pos, c) <= 10) indoor.push(c);
        const shutIn = indoor.filter((c) => (state.shut ?? []).includes(buildingOf(board, c)));
        const goal = shutIn.length ? shutIn : indoor;
        if (goal.length) return goal;
      }
    }
    // The Nachzehrer (nachzehrer.js): out of the Bell's row; the nearest of us guards the line to its Kin; a coin.
    const nz = nachIn(state);
    if (nz) {
      const myRow = g.coords(pl.pos).y;
      if (NACH_BELL && (nz.intents ?? []).some((i) => i.row === myRow && i.ops?.some((o) => o.op === 'bell'))) {
        const out = [];
        for (let d = 1; d <= 2 && !out.length; d++) for (const dy of [-d, d]) {
          const y = myRow + dy;
          if (y < 0 || y >= g.rows) continue;
          for (let dx = -2; dx <= 2; dx++) { const x = g.coords(pl.pos).x + dx; if (g.inBounds(x, y) && g.cells[g.index(x, y)].walkable !== false) out.push(g.index(x, y)); }
        }
        if (out.length) return out;
      }
      const kin = kinOf(state);
      // It has declared Chewing the Shroud and sees its Kin: the Kin steps out of its sight if cover is 3 steps away or
      // less (BOT_HIDE=0: never); else the nearest of us stands on the line right beside the Kin (a body there blocks
      // the gaze wherever it ends up), the guard.
      const chewing = (nz.intents ?? []).some((i) => i.ops?.[0]?.op === 'chew') && !state.nach.coined;
      if (kin && chewing && chewCheck(state, board, nz.pos).ok) {
        if (NACH_HIDE && kin === pl) {
          const d = distTo(pl.pos);
          const cover = [];
          for (let c = 0; c < g.cells.length; c++) {
            if (g.cells[c].walkable === false || cellRange(g, pl.pos, c) > 3 || (d[c] ?? -1) < 0 || d[c] > 3) continue;
            if (cellRange(g, nz.pos, c) > nachOf(nz.kind).sight || !gazeCells(board, nz.pos, c)) cover.push(c);
          }
          if (cover.length) return cover;
        }
        if (NACH_GUARD && kin !== pl) {
          const line = (gazeCells(board, nz.pos, kin.pos) ?? []).filter((c) => g.cells[c].walkable !== false && !state.monsters.some((m) => m.pos === c));
          const spot = line.filter((c) => cellRange(g, c, kin.pos) <= 1);
          const want = spot.length ? spot : line;
          if (want.length) {
            const reach = (p) => Math.min(...want.map((c) => (c === p.pos ? 0 : (distTo(c)[p.pos] ?? 99))));
            const guard = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0 && p !== kin).sort((a, b) => reach(a) - reach(b) || a.seat - b.seat)[0];
            if (guard === pl && reach(pl) < 99) return want;
          }
        }
      }
      // The coin: whoever has an Obol, nearest it, goes beside it once the Shroud is up.
      if (NACH_COIN && !state.nach.coined && (nz.shroud ?? 0) >= NACH_COIN_AT && (pl.inventory?.obolcraft ?? []).length) {
        const holders = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0 && (p.inventory?.obolcraft ?? []).length);
        const near = holders.sort((a, b) => cellRange(g, a.pos, nz.pos) - cellRange(g, b.pos, nz.pos) || a.seat - b.seat)[0];
        if (near === pl) { const by = besideFree(pl, nz.pos); if (by.length) { fighting = true; return by; } }
      }
    }
    // The Ahool (ahool.js): about to dive on its Quarry, the rest of us wait 2-3 spaces from them, outdoors.
    const ah = ahoolIn(state);
    // Someone Clutched: get beside them (and beside it, for a close blow, if we can) to strike it free.
    if (AHOOL_FREE && ah && ah.pos >= 0 && !ah.aloft && ah.clutch !== null && ah.clutch !== undefined && ah.clutch !== pl.seat) {
      const v = state.players[ah.clutch];
      if (v && !v.dead) {
        const by = [];
        for (let c = 0; c < g.cells.length; c++) if (c !== v.pos && c !== ah.pos && cellRange(g, v.pos, c) <= 1 && g.cells[c].walkable !== false) by.push(c);
        const both = by.filter((c) => cellRange(g, ah.pos, c) <= 1);
        if (both.length || by.length) { fighting = true; return both.length ? both : by; }
      }
    }
    if (AHOOL_AMBUSH && ah && ah.pos >= 0 && ah.aloft && ah.beat === 'dive') {
      const q = state.players[ah.quarry];
      if (q && q !== pl && !q.dead && !q.dying) {
        const out = [];
        for (let c = 0; c < g.cells.length; c++) { const d = cellRange(g, q.pos, c); if (d >= 2 && d <= 3 && g.cells[c].walkable !== false && g.cells[c].area !== 'indoor') out.push(c); }
        if (out.length) return out;
      }
    }
    // The Pishtaco's tallow (pishtaco.js): once enough jars wait, the one of us best placed to burn them goes (the
    // lowest need, then the nearest).
    if (PISHTACO_BURN && (state.tallow?.length ?? 0) >= BURN_AT && lairOf(state) >= 0) {
      const lair = lairOf(state);
      const score = (p) => burnNeedFor(state, p) * BURN_W + cellRange(g, p.pos, lair);
      const burner = state.players.filter((p) => !p.dead && !p.dying && !p.escaped).sort((a, b) => score(a) - score(b))[0];
      if (burner === pl) return [lair];
    }
    // The Aswang's Strangers (aswang.js): go and look the unchecked ones in the eye, the nearest of us to each.
    if (ASWANG_LOOK) {
      const open = strangers(state).filter((r) => !r.checked && r.status === 'stranger');
      const mine = open.filter((r) => {
        const d = cellRange(g, pl.pos, r.cell);
        return !state.players.some((p) => p !== pl && !p.dead && !p.dying && cellRange(g, p.pos, r.cell) < d);
      });
      if (mine.length) return mine.map((r) => r.cell);
    }
    const ob = state.objective ?? {};
    const id = knownMonster(state);
    const sc = scriptOf(id);
    const monster = state.monsters[0];
    const dropped = (ob.dropped ?? []).filter((d) => !(d.banned === pl.seat && state.round <= d.until));
    if (id && sc) {
      for (const st of sc.steps) {
        const at = siteCells(st.at);
        if (st.do === 'find' && st.item === 'child') {
          // The Erlking (erlking.js): carry the Child home; escort and clear the road (erlGoals).
          const eg = erlGoals(pl);
          if (eg) return eg;
          continue;
        }
        if (st.do === 'collect' && st.item === 'candy') {
          // The one bag of bekko-ame (kuchisake.js): the nearest of us fetches it, while it lies at the Market.
          if (!KUCHISAKE_ANSWER || ob.taken?.candy || !at.length) continue;
          const lying = dropped.filter((d) => d.item === 'candy').map((d) => d.cell);
          const goal = lying.length ? lying : at;
          const d = distTo(goal[0]);
          const mine = d[pl.pos] ?? Infinity;
          const others = state.players.filter((p) => p !== pl && !p.dead && !p.dying && !p.escaped);
          if (others.every((p) => (d[p.pos] ?? Infinity) >= mine) && mine < Infinity) return goal;
          continue;
        }
        if (st.do === 'collect' && st.item === 'hagstone') {
          // The Night Hag's one Hag Stone (hag.js): the nearest of us fetches it; then hangs it in the nearest building.
          if (!HAG_STONE || state.hagWard) continue;
          if (carrying(pl, 'hagstone')) {
            const indoor = g.cells.map((c, i) => (c.walkable && buildingOf(board, i) >= 0 && cellRange(g, i, pl.pos) <= 12 ? i : -1)).filter((i) => i >= 0 && (i === pl.pos || (distTo(i)[pl.pos] ?? -1) >= 0));
            if (indoor.length) return indoor;
            continue;
          }
          if (teamHas('hagstone') || ob.taken?.hagstone && !dropped.some((d) => d.item === 'hagstone')) continue;
          const lying = dropped.filter((d) => d.item === 'hagstone').map((d) => d.cell);
          const goal = lying.length ? lying : at;
          if (!goal.length) continue;
          const d = distTo(goal[0]);
          const mine = d[pl.pos] ?? Infinity;
          const others = state.players.filter((p) => p !== pl && !p.dead && !p.dying && !p.escaped);
          if (others.every((p) => (d[p.pos] ?? Infinity) >= mine) && mine < Infinity) return goal;
          continue;
        }
        if (st.do === 'collect' && st.item === 'whiskey') {
          // The Hidebehind's one bottle of Whiskey (hidebehind.js): the nearest of us fetches it, if the Bar isn't far.
          const lying = dropped.filter((d) => d.item === 'whiskey').map((d) => d.cell);
          if (!lying.length && (ob.taken?.whiskey || !at.length)) continue;
          const goal = lying.length ? lying : at;
          const d = distTo(goal[0]);
          const mine = d[pl.pos] ?? -1;
          if (mine < 0 || (monster && mine > 10)) continue;
          if (state.players.every((p) => p === pl || p.dead || p.dying || p.escaped || (d[p.pos] ?? Infinity) >= mine)) return goal;
          continue;
        }
        if (st.do === 'collect' && st.item === 'bridle') {
          // The Kelpie's bridle (kelpie.js): the nearest of us fetches it, while no one has it.
          if (!KELPIE_BRIDLE || teamHas('bridle')) continue;
          if (!dropped.some((d) => d.item === 'bridle') && (!at.length || (st.unique && ob.taken?.bridle))) continue;
          const lying = dropped.filter((d) => d.item === 'bridle').map((d) => d.cell);
          const goal = lying.length ? lying : at;
          const d = distTo(goal[0]);
          const mine = d[pl.pos] ?? Infinity;
          const others = state.players.filter((p) => p !== pl && !p.dead && !p.dying && !p.escaped && (p.stuck === undefined || p.stuck === null));
          if (others.every((p) => (d[p.pos] ?? Infinity) >= mine) && mine < Infinity) return goal;
          continue;
        }
        if (st.do === 'collect' && HANDFULS[st.item]) {
          // The Duppy's handfuls (duppy.js): everyone carries one of each. Go for one not too far off (any distance
          // before it rises), then fight.
          if (!carrying(pl, st.item) && at.length && (!monster || at.some((c) => (distTo(c)[pl.pos] ?? -1) >= 0 && distTo(c)[pl.pos] <= DUPPY_FETCH))) return at;
          continue;
        }
        if (st.do === 'collect') {
          const done = (ob.delivered?.[st.item] ?? 0) > 0 || teamHas(st.item);
          const lying = dropped.filter((d) => d.item === st.item).map((d) => d.cell);
          if (lying.length) return lying;
          if (!done && !(st.unique && ob.taken?.[st.item]) && at.length) return at;
          if (st.item === 'candle' && !carrying(pl, 'candle') && at.length) return at; // candles: everyone carries
        } else if (st.do === 'deliver' && carrying(pl, st.item) && at.length && (!st.banish || graveOpen(state))) {   // (the grave opens 3 rounds after she rises)
          // A candle that went out: relight it where it came from first.
          const it = carrying(pl, st.item);
          if (it.lit === false) {
            const from = siteCells(sc.steps.find((x) => x.do === 'collect' && x.item === st.item).at);
            // Shadow People: the memorials relight too (the spaces beside them), whichever is nearer.
            if (st.item === 'candle' && pl.inventory.obolcraft.length) {
              const shrines = memorialCells(board).flatMap((m) => { const { x, y } = g.coords(m); return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g.inBounds(x + dx, y + dy) && g.cells[g.index(x + dx, y + dy)].walkable).map(([dx, dy]) => g.index(x + dx, y + dy)); });
              from.push(...shrines);
            }
            // Relighting happens on stepping onto the stand: standing on it already, step off first.
            if (from.includes(pl.pos)) { const { x, y } = g.coords(pl.pos); return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g.inBounds(x + dx, y + dy) && g.cells[g.index(x + dx, y + dy)].walkable).map(([dx, dy]) => g.index(x + dx, y + dy)); }
            return from;
          }
          return at;
        } else if (st.do === 'defend') {
          // Adze. Before the Nest rises there are no swarms: nothing to guard
          // yet, so carry on investigating (the step below). Once it has risen,
          // guard only a victim a swarm is actually flying at: the nearest free
          // bot goes and stands with them (a victim with a human beside them is
          // covered already); everyone else hunts the Nest.
          if (!monster) continue;
          // Solo: one guard can't cover three victims; the Nest has no toughness, so go and kill it.
          if (state.players.length === 1) { fighting = true; return [monster.pos]; }
          const victims = (state.npcs ?? []).filter((v) => v.alive);
          const coming = (state.swarms ?? []).filter((sw) => !sw.burning);
          const near = (p, v) => cellRange(g, p.pos, v.cell) <= RANGE.close;
          const threatened = victims
            .filter((v) => coming.some((sw) => sw.victim === v.id))
            .filter((v) => !state.players.some((p) => !p.dead && !controls(p.seat) && near(p, v)))
            .map((v) => ({ v, eta: Math.min(...coming.filter((sw) => sw.victim === v.id).map((sw) => cellRange(g, sw.pos, v.cell))) }))
            .sort((a, b) => a.eta - b.eta || a.v.id.localeCompare(b.v.id));
          const free = state.players.filter((p) => !p.dead && controls(p.seat));
          // Keep one bot on the Nest when there are enough of them.
          const spare = Math.max(0, free.length - 1);
          for (const { v } of threatened.slice(0, spare || free.length)) {
            let best = null;
            for (const p of free) {
              const d = distTo(v.cell)[p.pos];
              const dd = d < 0 ? 1e6 : d;
              if (!best || dd < best.d || (dd === best.d && p.seat < best.p.seat)) best = { p, d: dd };
            }
            if (!best) break;
            if (best.p === pl) return [v.cell];
            free.splice(free.indexOf(best.p), 1);
          }
          fighting = true; return [monster.pos];
        }
        else if (st.do === 'upgrade') {
          const it = carrying(pl, st.item);
          if (it && !it[st.set] && (!st.requires || it[st.requires]) && at.length) return at;
        } else if (st.do === 'research' && !state.secretWeak?.revealed && at.length) return at;   // Lesser Rakshasa: the Library first
        else if (st.do === 'disrupt' && state.secretWeak?.revealed && at.length && !(ob.rituals ?? []).some((c) => at.includes(c))
          && !pl.inventory.equipment.some((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.dmg !== undefined && isWeakTo(state, monster, a.kind)))) return at;   // nothing it fears in hand: another weakness
        else if (st.do === 'seal' && monster && monster.pos >= 0 && sealOf(monster)?.from === 'beside') {
          // The Kelpie's bridle (kelpie.js): whoever holds it goes beside it, a 6 kept back; the rest fight as usual.
          if (KELPIE_BRIDLE && sealItem(pl, monster)) { fighting = true; const at = objectiveCells(board, monster).filter((c) => c !== monster.pos); if (at.length) return at; }
        }
        else if (st.do === 'seal' && monster && monster.pos >= 0 && faces(monster)) {
          // The Pontianak's nail, the Jiangshi's talisman (facing.js): whoever holds it goes for the space behind her
          // (in front of it); till it will hold, beside it, out of its front. The rest close in: decoys, so it turns
          // to them (and the Jiangshi, finding only those who move, finds them first, not the one with the talisman).
          // (2026-12-15: held still, they left the carrier the only one moving, and it hunted them down.)
          if (sealItem(pl, monster)) {
            const at = objectiveCells(board, monster);
            if (at.length && finishOpen(state)) return at;
            // (Not beside her till it can be used: designer's playtest, 2026-12-28. The Jiangshi finds those who move: as before.)
            if (expert && !off('BOT_NAIL') && !breathes(monster)) {
              const wait = g.cells.map((c, i) => (c.walkable && cellRange(g, i, monster.pos) >= 5 && cellRange(g, i, monster.pos) <= 8 && (i === pl.pos || (distTo(i)[pl.pos] ?? -1) > 0) && !strikes(pl, i) ? i : -1)).filter((i) => i >= 0);
              if (wait.length) return wait.includes(pl.pos) ? [pl.pos] : wait;
            }
            const side = besideFree(pl, monster.pos).filter((c) => !inFront(board, monster, c));
            if (side.length) return side;
          }
          // A decoy stands where, faced, it leaves the seal's space open (not with her back to a wall); 2026-12-15:
          // backed into a corner, she faced the decoy all night and the nail never went in.
          // The Jiangshi (jiangshi.js) finds only those who move: one runner (the least hurt) keeps stepping round it,
          // and the rest hold still, unseen, where they are (the one with the talisman too, till it will hold).
          if (expert && breathes(monster) && JIANGSHI_RUNNER) {
            const hurt = (p) => Object.values(p.injuries ?? {}).reduce((a, b) => a + b, 0);
            const runner = state.players.filter((p) => !p.dead && !p.escaped && !p.dying && !sealItem(p, monster)).sort((a, b) => hurt(a) - hurt(b) || a.seat - b.seat)[0];
            if (pl === runner) {
              fighting = true; spacing = true;
              const by = besideFree(pl, monster.pos).filter((c) => c !== pl.pos);
              return by.length ? by : [monster.pos];
            }
            if (!sealItem(pl, monster)) return [pl.pos];
          }
          if (expert && state.players.some((o) => !o.dead && sealItem(o, monster))) {
            fighting = true;
            const open = besideFree(pl, monster.pos).filter((c) => { const look = { ...monster }; faceToward(board, look, c); return objectiveCell(board, look) >= 0; });
            if (open.length) { spacing = true; return open; }
            // Backed into a nook where no side leaves it open: draw it out, to open ground 3-5 spaces off, where it
            // will follow (2026-12-15: SS teams lost a third of their nights to a Pontianak with her back to a wall).
            // Open enough there: some space beside it where she, standing and facing it, leaves a space at her back.
            const roomy = (c) => { const { x, y } = g.coords(c); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
              if (!g.inBounds(x + dx, y + dy) || !g.canStep(x, y, dx, dy)) return false;
              const n = g.index(x + dx, y + dy); if (!g.cells[n].walkable) return false;
              const look = { ...monster, pos: n }; faceToward(board, look, c); return objectiveCell(board, look) >= 0; }); };
            const away = g.cells.map((c, i) => (c.walkable && cellRange(g, i, monster.pos) >= 3 && cellRange(g, i, monster.pos) <= 5 && (distTo(i)[pl.pos] ?? -1) >= 0 && roomy(i) ? i : -1)).filter((i) => i >= 0);
            if (away.length) { fighting = false; luring = true; return away; }
            return [monster.pos];
          }
        }
        else if (st.do === 'cleanse' && !pl.status?.cleanse && at.length) return at;
        else if (st.do === 'escape' && pl.status?.cleanse && (st.opens !== 'midnight' || wayOutOpen(state))) return at;   // (before midnight the way out is shut: go on investigating)
        else if (st.do === 'hold' && ob.ceremony && at.length) return vowGoals(pl);   // the White Lady's vows: inside together, or outside until we are enough
        else if (st.do === 'destroy') {
          // An anchor is broken by stepping onto its marker with a 6: not the one underfoot.
          const left = at.filter((c) => !(ob.anchors ?? []).includes(c) && c !== pl.pos);
          if (st.count && (ob.anchors ?? []).filter((c) => c !== state.mystery?.spawnCell).length >= st.count) continue;
          if (left.length) return left;
        }
      }
    }
    // Before the monster is known: the nearest unused marker (expert: one no teammate is going for).
    if (!id || !state.monsters.length) {
      const used = new Set(state.used ?? []);
      // (Only markers the team knows about: sight.js.)
      // (An Equipment marker in a sealed room counts once a way in is open.)
      const marks = g.cells.map((c, i) => (['investigation', 'research', 'whiteDice', 'blackDice', 'key', 'equipment'].includes(c.marker) && !used.has(i) && markerKnown(state, i, c.marker)
        && (c.marker !== 'equipment' || distTo(i)[pl.pos] >= 0) ? i : -1)).filter((i) => i >= 0);
      // Expert, carrying Bolt Cutters or a Breach item: the doorstep of a sealed room with an Equipment marker in it.
      if (expert && opensLocks(pl)) marks.push(...sealedDoorsteps(pl).map((s) => s.step));
      if (tooHurtToSearch(pl) || (expert && cantInvestigate(state, pl))) for (let n = marks.length - 1; n >= 0; n--) if (g.cells[marks[n]].marker === 'investigation') marks.splice(n, 1);
      if (marks.length) {
        if (!expert) return marks;
        const t = claimMarker(pl, marks);
        return t === null ? marks : [t];
      }
      // Nothing known left to go for: search somewhere nobody has been yet.
      const away = explore(pl);
      if (away.length) return away;
    }
    // The Snuffer (snuffer.js): three lamps out or more, and the breaker not thrown: the nearest of us goes to the Substation.
    // (The Long Dark, longDark.js: a dark quarter the breaker can still bring back.)
    if (expert && monster && (isLongDark(monster) ? !quarterError(state) : isSnuffer(monster) && !state.breakerThrown && (state.lampsOut?.length ?? 0) >= 3)) {
      const spots = breakerCells(g), away = (p) => Math.min(...spots.map((c) => { const d = distTo(c)[p.pos] ?? -1; return d < 0 ? Infinity : d; }));
      const mine = spots.length ? away(pl) : Infinity;
      if (mine <= 10 && state.players.every((p) => p === pl || p.dead || p.dying || p.escaped || away(p) > mine || (away(p) === mine && p.seat > pl.seat))) return spots;
    }
    // The Shade (shade.js), lurking in the dark at toughness +2: don't go in after it. Stand in a pool of light (a lit
    // space whose every neighbour is lit too): its Chill Touch has to come out into the light to reach you, and its
    // Slip Through Shadows can't land beside you. Next to it already, strike anyway (the dice are there).
    // (Not the Gloam: its arms reach into the pool. Go to it, with whatever light there is.)
    if (expert && monster && monster.hp !== null && !isGloam(monster) && monster.shadow === 'dark' && cellRange(g, pl.pos, monster.pos) > RANGE.close) {
      const pools = lightPools();
      if (pools.length) return pools;
    }
    // The Dullahan (dullahan.js, 2026-12-14): its Lash hits everyone beside the target too. Close in on a space beside
    // it with no teammate within 1 (flanking from opposite sides: 2 apart); none free, go for it all the same.
    // (Fighting all the same: dice kept for blows and Defense. A space more than 2 farther than the monster isn't worth it.)
    if (expert && monster && monster.hp !== null && (id === 'dullahan' || (monster.revealed && monster.kind === 'dullahan'))) {
      const direct = Math.max(0, distTo(monster.pos)[pl.pos] - 1);
      const spaced = spacedBeside(pl, monster).filter((c) => distTo(c)[pl.pos] <= direct + 2);
      if (spaced.length) { fighting = true; spacing = true; return spaced; }
    }
    // The Ankou (ankou.js, 2026-12-14): his cart comes to the one he has come for. With a free 6: to a space beside the
    // cart, to pull a linchpin. Without: wait by the one he has come for (where the cart will stop); and they, if
    // indoors, step out into the street, so the cart stops beside the team.
    if (monster && marks(monster.kind) && monster.pos >= 0 && !monster.wheelOff) {
      const six = state.cur === pl.seat && (state.pool ?? []).some((d, n) => d.v === 6 && !d.spent && !state.slots.includes(n) && !state.defSlots.includes(n));
      const away = distTo(monster.pos)[pl.pos];
      const by = (six && away >= 0 && away <= ANKOU_CLOSE_IN + 6) || (away >= 0 && away <= ANKOU_CLOSE_IN) ? besideFree(pl, monster.pos) : [];
      if (by.length) { fighting = true; spacing = true; return by; }
      const marked = markedOf(state, monster);
      if (expert && marked && marked !== pl) { const near = besideFree(pl, marked.pos); if (near.length) return near; }
      if (expert && marked === pl && g.cells[pl.pos].area === 'indoor') {
        const out = g.cells.map((c, i) => (c.area !== 'indoor' && c.walkable && distTo(i)[pl.pos] >= 0 ? i : -1)).filter((i) => i >= 0);
        const n = nearest(pl.pos, out);
        if (n) return [n.c];
      }
      if (expert) return [pl.pos];
    }
    // The Manananggal (manananggal.js): her legs stand at her Lair. Up to MANANANGGAL_LEGS of those carrying salt or fire
    // (the nearest to the legs) go and strike them; the rest fight her.
    if (expert && MANANANGGAL_LEGS > 0 && monster && legsStanding(monster)) {
      const kinds = legsOf(monster.kind).kinds;
      const burns = (p) => p.inventory.equipment.some((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.dmg !== undefined && kinds.includes(a.kind)));
      const to = distTo(monster.legs.cell);
      const runners = state.players.filter((p) => !p.dead && !p.escaped && !p.dying && burns(p) && (to[p.pos] ?? -1) >= 0)
        .sort((a, b) => to[a.pos] - to[b.pos] || a.seat - b.seat).slice(0, MANANANGGAL_LEGS);
      if (runners.includes(pl)) return [monster.legs.cell];
    }
    // Kage-onna, in her wall (kage.js): whoever carries a light goes in to light a room; no light, the nearest two go in, to
    // be there as the round ends. The rest wait where she will be forced out.
    if (expert && monster && inWall(monster)) {
      const rooms = roomsOf(board, monster.house), up = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0);
      const away = (p) => Math.min(...rooms.map((c) => { const d = c === p.pos ? 0 : distTo(c)[p.pos] ?? -1; return d < 0 ? 999 : d; }));
      const near = (list) => list.map((p) => ({ p, d: away(p) })).filter((x) => x.d < 999).sort((a, b) => a.d - b.d || a.p.seat - b.p.seat).map((x) => x.p);
      const lit = near(up.filter(roomLight));
      const go = lit.length ? lit.slice(0, 1) : near(up).slice(0, 2);
      if (go.includes(pl)) return insideHouse(board, monster.house, pl.pos) ? [pl.pos] : rooms;
      const at = outCell(state, board, monster);
      if (at >= 0) return [...besideFree(pl, at), at];
    }
    // The Hidebehind (hidebehind.js): its mark waits in a pool of light for it to come; the rest get round to the side of
    // it opposite a teammate (its mark first), close enough to strike.
    if (expert && monster && monster.hp !== null && hidesBehind(monster)) {
      const near = cellRange(g, pl.pos, monster.pos);
      if (monster.markSeat === pl.seat && near > RANGE.mid) {
        const pools = lightPools().filter((c) => c === pl.pos || (distTo(c)[pl.pos] ?? -1) >= 0);
        if (pools.length) return pools;
      }
      const mates = state.players.filter((p) => p !== pl && !p.dead && !p.dying && !p.escaped && p.pos >= 0 && cellRange(g, p.pos, monster.pos) <= RANGE.mid);
      if (mates.length && monster.markSeat !== pl.seat) {
        const across = besideFree(pl, monster.pos).filter((c) => !state.players.some((p) => p !== pl && !p.dead && p.pos === c)
          && mates.some((p) => opposite(g, monster.pos, p.pos, c)));
        if (across.length) { fighting = true; spacing = true; return across; }
      }
    }
    // A monster to fight.
    if (monster && monster.hp !== null) { fighting = true; return [monster.pos]; }
    // The Erlking (erlking.js): no health, but a blow through his toughness loosens his hold on the Child.
    if (monster && isErlking(monster) && monster.pos >= 0) { fighting = true; return [monster.pos]; }
    // The White Lady, with nothing of hers to carry: outside the Church, ready for the vows (inside, we'd bring her there,
    // and she'd shut its doors on whoever is still carrying).
    if (expert && monster && vowRules(state) && !state.objective?.ceremony) { const by = churchYard(); if (by.length) return by; }
    return [board.startCell()];
  }
  // The Erlking (erlking.js): where `pl` goes for the Child, or null (fight him).
  function erlGoals(pl) {
    const m = erlkingIn(state);
    const c = childOf(state);
    if (!m || !c || m.pos < 0) return null;
    const start = board.startCell();
    if (c.holder === pl) return [start];   // the carrier: home (round the daughters: distTo)
    const team = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && p.pos >= 0 && p !== c.holder);
    if (!c.holder) {
      // On the ground: the nearest two go to the Child (to take them by the hand; Lured, to calm them from beside).
      const d = distTo(c.cell);
      const rank = team.filter((p) => p.pos === c.cell || (d[p.pos] ?? -1) >= 0).sort((a, b) => (d[a.pos] ?? 0) - (d[b.pos] ?? 0) || a.seat - b.seat);
      const k = rank.indexOf(pl);
      if (k < 0 || k >= (c.thing.lured ? 3 : 2)) return null;
      if (!c.thing.lured) return [c.cell];
      const by = besideFree(pl, c.cell);
      return [...by, c.cell];
    }
    if (!ERL_ESCORT) return null;
    // Carried: the nearest teammate walks beside the carrier (to calm the Child); the next clears the daughters on the
    // road home.
    const h = c.holder;
    const d = distTo(h.pos);
    const rank = team.filter((p) => p.pos === h.pos || (d[p.pos] ?? -1) >= 0).sort((a, b) => (d[a.pos] ?? 0) - (d[b.pos] ?? 0) || a.seat - b.seat);
    if (rank[0] === pl) return [...besideFree(pl, h.pos), h.pos];
    if (rank[1] === pl && state.erlDaughters?.length) {
      const { x, y } = g.coords(h.pos);
      const road = new Set(g.moveField(x, y, { keys: false }).path(start) ?? []);
      const ahead = state.erlDaughters.filter((c2) => road.has(c2));
      if (ahead.length) return ahead;
    }
    return null;
  }
  // Does this one carry a light that can be lit in a room (lights.js; the Flare Gun's go into the sky)?
  function roomLight(p) {
    return p.inventory.equipment.some((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.light && a.fx.target !== 'monster' && !['sky', 'van'].includes(a.fx.light.place)));
  }
  // Free spaces beside `cell` (diagonals too) that `pl` can walk to, or stands on.
  function besideFree(pl, cell) {
    const { x, y } = g.coords(cell);
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || !g.inBounds(x + dx, y + dy)) continue;
      const c = g.index(x + dx, y + dy);
      if (!g.cells[c].walkable || (c !== pl.pos && distTo(c)[pl.pos] < 0) || state.monsters.some((o) => o.pos === c)) continue;
      out.push(c);
    }
    return out;
  }
  // Spaces beside `m` with no other investigator within LASH_SPLASH of them (the Dullahan's Lash), free to stand on.
  function spacedBeside(pl, m) {
    const mates = state.players.filter((p) => p !== pl && !p.dead && !p.escaped);
    const { x, y } = g.coords(m.pos);
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || !g.inBounds(x + dx, y + dy)) continue;
      const c = g.index(x + dx, y + dy);
      if (!g.cells[c].walkable || (c !== pl.pos && distTo(c)[pl.pos] < 0)) continue;
      if (mates.some((p) => cellRange(g, p.pos, c) <= LASH_SPLASH)) continue;
      if (state.monsters.some((o) => o.pos === c)) continue;
      out.push(c);
    }
    return out;
  }
  // Pools of light: lit walkable spaces with every walkable neighbour (diagonals too) lit. Kept until the light changes.
  function lightPools() {
    if (memo.pools?.light === board.light) return memo.pools.cells;
    const cells = g.cells.map((c, i) => {
      if (!c.walkable || !litAt(state, board, i)) return -1;
      const { x, y } = g.coords(i);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || !g.inBounds(x + dx, y + dy)) continue;
        const n = g.index(x + dx, y + dy);
        if (g.cells[n].walkable && !litAt(state, board, n)) return -1;
      }
      return i;
    }).filter((i) => i >= 0);
    memo.pools = { light: board.light, cells };
    return cells;
  }
  // Searching (hidden markers, sight.js): the open spaces at least 4 steps from anywhere the team has
  // stood (the bot remembers where it has seen everyone), indoor ones first. Fair: it knows nothing of
  // where the unseen markers are.
  function explore(pl) {
    if (!sightOn(state)) return [];
    for (const p of state.players) if (p.pos >= 0) memo.visited.add(p.pos);
    const from = [...memo.visited];
    const far = (i) => from.every((v) => Math.abs(g.coords(v).x - g.coords(i).x) + Math.abs(g.coords(v).y - g.coords(i).y) >= 4);
    const open = g.cells.map((c, i) => (c.walkable && far(i) ? i : -1)).filter((i) => i >= 0);
    const indoor = open.filter((i) => g.cells[i].area === 'indoor');
    return indoor.length ? indoor : open;
  }
  // Traps (designer, 2026-12-03): a trap springs when a monster walks into its space, or melee-attacks whoever stands
  // on it. With the monster coming for me (I'm in its danger list; within 8, one the trap would catch) and a team trap
  // within 3 of me:
  // 'stand' (default): stand on the trap, so its blow sets it off; 'behind': stand just past it, away from the monster,
  // so it walks in (TRAP_PLAY env, for playtests).
  const TRAP_PLAY = (typeof process !== 'undefined' && process.env?.TRAP_PLAY) || 'stand';
  const catches = (h, m) => {
    const t = MONSTER_BY_ID[m.kind]?.traits ?? [];
    if (h.id === 'bonfire') return true;
    if (h.id === 'summoning-circle') return t.includes('Demon');
    if (h.id === 'consecrated-ash') return t.includes('Incorporeal') || t.includes('Semi-Corporeal');
    if (h.id === 'live-wire' || h.id === 'tripwire-alarm' || h.id === 'spring-snare') return !t.includes('Incorporeal');
    return t.includes('Corporeal');
  };
  function trapGround(pl) {
    if (!expert || pl.pos < 0 || TRAP_PLAY === 'off') return null;
    const live = (h) => h.by === 'player' && !h.used && h.id !== 'flood' && (h.until === undefined || state.round < h.until);
    for (const m of state.monsters) {
      // Only the one it has declared it will strike: the blow is coming anyway, so take it on the trap (going out of
      // the way for one cost more than it caught: playtests 2026-12-03).
      if (m.pos < 0 || m.hp === null || inTrap(m) || m.hoisted || cellRange(g, pl.pos, m.pos) > 8 || !(m.danger ?? []).includes(pl.seat)) continue;
      const traps = (state.hazards ?? []).filter((h) => live(h) && catches(h, m) && h.cell !== m.pos && cellRange(g, pl.pos, h.cell) <= 3
        && cellRange(g, h.cell, m.pos) >= 1 && !state.players.some((p) => p !== pl && !p.dead && p.pos === h.cell));
      if (!traps.length) continue;
      traps.sort((x, y) => cellRange(g, pl.pos, x.cell) - cellRange(g, pl.pos, y.cell));
      const h = traps[0];
      if (TRAP_PLAY !== 'behind') return [h.cell];
      const d = cellRange(g, h.cell, m.pos);
      const behind = [];
      g.cells.forEach((c, i) => { if (c.walkable && cellRange(g, i, h.cell) === 1 && cellRange(g, i, m.pos) > d) behind.push(i); });
      if (behind.length) return behind;
      return [h.cell];
    }
    return null;
  }
  // Engineering skills that target a space or a door (expert). The monster coming for me: within 6, not a ghost.
  // Live Wire: the space next to me nearest it (it comes through). Crank the Hydrant: the street space next to me
  // nearest it (it wades in). Weld Shut: a door next to me with the monster on its far side.
  const SIDE_STEP = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
  function engineeringPlay(ready) {
    const pl = state.players[state.cur];
    const g = board.grid;
    const hunter = state.monsters.find((m) => m.pos >= 0 && !(MONSTER_BY_ID[m.kind]?.traits ?? []).includes('Incorporeal') && cellRange(g, pl.pos, m.pos) <= 6);
    if (!hunter) return null;
    const skill = (e) => e.a ?? e.card?.abilities[e.ability];
    for (const e of ready) {
      const a = skill(e), fx = a?.fx;
      if (!fx) continue;
      if (fx.wire || fx.flood) {
        // (Not on a space already live or flooded.)
        const opts = targetsFor(state, board, pl, a).filter((o) => o.cell !== hunter.pos
          && !(state.hazards ?? []).some((h) => h.cell === o.cell && h.id === (fx.wire ? 'live-wire' : 'flood') && !h.used && state.round < (h.until ?? Infinity)));
        const man = (i) => { const p = g.coords(i), q = g.coords(hunter.pos); return Math.abs(p.x - q.x) + Math.abs(p.y - q.y); };
        const best = opts.sort((x, y) => cellRange(g, x.cell, hunter.pos) - cellRange(g, y.cell, hunter.pos) || man(x.cell) - man(y.cell))[0];
        if (best && cellRange(g, best.cell, hunter.pos) < cellRange(g, pl.pos, hunter.pos) + (fx.flood ? 1 : 0)) return { ...e.action, target: { cell: best.cell } };
      }
      if (fx.door === 'block' && a.name === 'Weld Shut') {
        const { x, y } = g.coords(pl.pos);
        const d = targetsFor(state, board, pl, a).find((o) => {
          const [dx, dy] = SIDE_STEP[o.side] ?? [0, 0];
          const across = g.inBounds(x + dx, y + dy) ? g.index(x + dx, y + dy) : -1;
          return across >= 0 && cellRange(g, across, hunter.pos) < cellRange(g, pl.pos, hunter.pos);
        });
        if (d) return { ...e.action, target: { edge: d.edge } };
      }
    }
    return null;
  }
  const nearest = (from, cells) => {
    let best = null;
    for (const c of cells) { const d = distTo(c)[from]; if (d >= 0 && (best === null || d < best.d)) best = { c, d }; }
    return best;
  };
  // Sealed rooms (a locked room no key opens, Elderwood Manor's hotel): an Equipment marker the team knows of behind
  // a locked door, and the space outside that door ({ step, edge }). Bolt Cutters (Cut the Lock) or any Breach item
  // (Crowbar, Fireman's Axe, Dragon's Breath Shotgun, Splitting Maul, Sledgehammer, Thermite Charge) gets in.
  const opensLocks = (pl) => pl.inventory.equipment.some((it) => (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).some((a) => a.fx?.door === 'cut' || a.fx?.door === 'breach'));
  const sealedDoorsteps = (pl) => {
    const used = new Set(state.used ?? []), out = [];
    g.cells.forEach((c, i) => {
      if (c.marker !== 'equipment' || used.has(i) || !markerKnown(state, i, c.marker) || distTo(i)[pl.pos] >= 0) return;
      for (const d of doorsAround(state, board, i)) {
        if (d.type !== 'lockedDoor' || d.status) continue;
        const { o, x, y } = parseEdgeKey(d.edge);
        const [a, b] = o === 'v' ? [g.index(x - 1, y), g.index(x, y)] : [g.index(x, y - 1), g.index(x, y)];
        const step = a === i ? b : a;
        if (g.cells[step]?.walkable && distTo(step)[pl.pos] >= 0) out.push({ step, edge: d.edge });
      }
    });
    return out;
  };

  // Does this fight want 6s kept for something (the Poltergeist's anchors, the Ankou's linchpins)?
  const sc6 = () => scriptOf(knownMonster(state))?.steps.some((st) => st.do === 'destroy' || st.do === 'unpin');
  // The seal (facing.js): holding the nail or the talisman, once it will hold, keep one free die of 4+ back.
  const sealKeep = (pl, free) => {
    const m = sealTarget(state, pl);
    if (!m || !finishOpen(state)) return -1;
    return [...free].filter((d) => d.v >= sealOf(m).min).sort((a, b) => a.v - b.v)[0]?.n ?? -1;
  };
  // The White Lady's vows (vows.js). Every space inside the Church; and the die to give: none unless ours and what those
  // still to play this round could give reach the target; the smallest that does it for the last of us, else the best
  // (the second best if a blow is coming, and that is enough).
  const vowCells = () => g.cells.map((c, i) => (c.walkable && inVowChurch(board, i) ? i : -1)).filter((i) => i >= 0);
  const churchYard = () => {
    const inside = vowCells();
    return g.cells.map((c, i) => (c.walkable && c.area !== 'indoor' && inside.some((k) => cellRange(g, i, k) <= 3 && (distTo(k)[i] ?? -1) >= 0 && distTo(k)[i] <= 4) ? i : -1)).filter((i) => i >= 0);
  };
  // A blow at the White Lady does nothing (no health) unless it blinds her: the die is worth more as Defense, or in a vow.
  const wasted = (e) => {
    const fx = (e.a ?? e.card?.abilities[e.ability])?.fx;
    if (!expert || fx?.dmg === undefined || fx.blind || e.action.target?.monster === undefined) return false;
    return !!MONSTER_BY_ID[state.monsters.find((m) => m.id === e.action.target.monster)?.kind]?.vows;
  };
  // Inside once those near enough to come this round could reach the target; until then outside, out of her reach.
  function vowGoals(pl) {
    const cells = vowCells();
    const near = state.players.filter((p) => !p.dead && !p.dying && !p.escaped && (p === pl || inVowChurch(board, p.pos) || (nearest(p.pos, cells)?.d ?? 99) <= 7));
    const could = near.reduce((a, p) => a + vowWorth(state, p, hurtMost(p) ? 3.5 : 4.5), 0);
    const all = near.length >= state.players.filter((p) => !p.dead && !p.dying && !p.escaped).length;   // all here: chance it
    const yard = all || could >= vowTarget(state) ? [] : churchYard();
    return yard.length ? yard : cells;
  }
  function vowPlay(pl, ready) {
    const rows = ready.filter((e) => e.item === 'vow');
    if (!rows.length) return null;
    const worth = (e) => vowWorth(state, pl, state.pool[e.action.die].v);
    const sum = vowSum(state, board), need = vowTarget(state) - sum;
    const later = state.players.filter((p) => p.seat > pl.seat && !p.dead && !p.dying && !p.escaped);
    const come = later.filter((p) => inVowChurch(board, p.pos) || (nearest(p.pos, vowCells())?.d ?? 99) <= 3);
    const rest = come.reduce((a, p) => a + vowWorth(state, p, p.pos >= 0 && hurtMost(p) ? 3.5 : 4.5), 0);
    const by = [...rows].sort((a, b) => worth(a) - worth(b));
    const best = by.at(-1);
    if (worth(best) + rest < need) return pl.white > 0 && !state.deathsDoor && worth(best) < vowWorth(state, pl, 6) && vowWorth(state, pl, 6) + rest >= need ? { type: 'rollWhite', seat: state.cur } : null;
    if (!later.length || need <= 0) return (by.find((e) => worth(e) >= need) ?? best).action;
    const spare = by.length > 1 && threatOn(pl) > 0 ? by.at(-2) : best;
    return (worth(spare) + rest >= need + 2 ? spare : best).action;
  }
  // Goals it can't reach yet (behind a locked door): fetch a key first.
  // At Death's Door an Attack Obol kills, unless Defense holds (a hit is a die, up to 6): leave Investigations to the others
  // while there are others.
  const tooHurtToSearch = (pl) => expert && env.BOT_DOOR_SEARCH !== '1' && hurtMost(pl) && defenseLeft(pl, null, { state, board }) < 6
    && state.players.some((p) => p !== pl && !p.dead && !p.escaped && !p.dying && !hurtMost(p));
  // A Lightning Storm at Death's Door: a turn ended outside is a coin flip for their life. Indoors by the end of this turn
  // if they can be, and stay in, unless the goal itself is indoors and in reach.
  function shelter(pl, gl) {
    if (!expert || env.BOT_STORM === '0' || state.global?.id !== 'lightning-storm' || !hurtMost(pl) || state.cur !== pl.seat) return null;
    const indoor = (i) => g.cells[i].area === 'indoor';
    const n = nearest(pl.pos, gl);
    if (n && indoor(n.c) && n.d <= 6) return null;
    if (indoor(pl.pos)) return [pl.pos];
    const from = distTo(pl.pos);
    const ins = g.cells.map((c, i) => (c.walkable && indoor(i) && from[i] > 0 ? i : -1)).filter((i) => i >= 0);
    return ins.length ? ins : null;
  }
  // Errands (designer, 2026-12-22: bots must not stand about). The monster is named, midnight hasn't struck, and there is
  // nothing to do yet where they are to wait for it: search on nearby meanwhile, as long as there's time to be back.
  // Badly hurt, only what can't strike back (no Investigation).
  const ERRAND_STEPS = 5;   // steps a turn it counts on for the way there and back
  function errand(pl, gl) {
    if (!expert || env.BOT_ERRANDS === '0' || state.monsters.length || !knownMonster(state) || isMidnight(state) || escorting(pl) || pl.order) return null;
    memo.errands ??= new Map();
    const spot = `${state.gameId ?? ''}:${[...gl].sort((a, b) => a - b).join(',')}`;
    if (gl.includes(pl.pos)) memo.errands.set(pl.seat, spot);              // there, and waiting
    else if (memo.errands.get(pl.seat) !== spot) return null;              // on the way to something new: that first
    const time = ERRAND_STEPS * (state.config.turnsToMidnight - clockTurn(state));
    const hurt = Object.values(pl.injuries ?? {}).some((v) => v >= 2);
    const used = new Set(state.used ?? []);
    const marks = g.cells.map((c, i) => i).filter((i) => {
      const k = g.cells[i].marker;
      if (!['investigation', 'research', 'whiteDice', 'blackDice', 'key', 'equipment'].includes(k) || (hurt && k === 'investigation')) return false;
      if (used.has(i) || i === pl.pos || !markerKnown(state, i, k)) return false;
      const there = distTo(i)[pl.pos], back = nearest(i, gl)?.d ?? -1;
      return there > 0 && back >= 0 && there + back <= time;
    });
    const to = marks.length ? claimMarker(pl, marks) : null;
    return to === null ? null : [to];
  }
  // The last space it can walk to on the way to the nearest goal, as if no door were blocked (-1: no way there at all).
  // (2026-12-27: they went to the nearest blocked door of the town, and stood there, the Wedding Ring in hand.)
  function shutStep(pl, gl) {
    const was = state.doors ?? {};
    if (!Object.values(was).includes('blocked')) return -1;
    state.doors = Object.fromEntries(Object.entries(was).map(([k, v]) => [k, v === 'blocked' ? 'breached' : v]));
    try {
      const to = nearest(pl.pos, gl);
      if (!to) return -1;
      const dist = distTo(to.c), open = unlockedFn(state, board), ov = doorOverride(state);
      let at = pl.pos;
      for (let n = 0; n < 200 && at !== to.c; n++) {
        const { x, y } = g.coords(at);
        let best = null;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!g.inBounds(x + dx, y + dy) || !g.canStep(x, y, dx, dy, open, ov)) continue;
          const sides = state.followStreets ? roadSides(state, board, x, y) : null;
          if (sides !== null && !(sides & DIRS.find(([ddx, ddy]) => ddx === dx && ddy === dy)[3])) continue;
          const j = g.index(x + dx, y + dy);
          const key = dx ? edgeKey('v', Math.max(x, x + dx), y) : edgeKey('h', x, Math.max(y, y + dy));
          if (dist[j] >= 0 && dist[j] < dist[at] && (!best || dist[j] < dist[best.j])) best = { j, key };
        }
        if (!best) return -1;
        if (was[best.key] === 'blocked') return at;
        at = best.j;
      }
      return -1;
    } finally { state.doors = was; }
  }
  const reachable = (pl) => {
    const gl = goals(pl);
    const dry = shelter(pl, gl);
    if (dry) return dry;
    const meanwhile = errand(pl, gl);
    if (meanwhile) return meanwhile;
    if (nearest(pl.pos, gl)) return gl;
    // The way there is shut by a blocked door (the White Lady slams the Church's): up to that door, to break it (no key would open it).
    const shut = expert ? shutStep(pl, gl) : -1;
    if (shut >= 0) return [shut];
    const used = new Set(state.used ?? []);
    const keys = g.cells.map((c, i) => (c.marker === 'key' && !used.has(i) && markerKnown(state, i, c.marker) ? i : -1)).filter((i) => i >= 0);
    if (keys.length && nearest(pl.pos, keys)) return keys;
    // Shut in by a blocked door (Nailed Shut): go and stand beside it to force it with a 6.
    const beside = Object.entries(state.doors ?? {}).filter(([, v]) => v === 'blocked').flatMap(([k]) => {
      const { o, x, y } = parseEdgeKey(k);
      return (o === 'v' ? [[x - 1, y], [x, y]] : [[x, y - 1], [x, y]]).filter(([a, b]) => g.inBounds(a, b)).map(([a, b]) => g.index(a, b));
    });
    return beside.length && nearest(pl.pos, beside) ? beside : gl;
  };

  // One bot action for whoever must act. Returns the action (or null: end turn).
  // --- the TOC (tocSkills.js): its active skills, from what the team can see (publicState) ----------------------
  // A Care Package the TOC steers (Arcane A+): the spot the living team can reach soonest, away from the monster.
  function crateChoice() {
    const team = state.players.filter((p) => !p.dead && !p.escaped && p.pos >= 0);
    const score = (i) => Math.min(...team.map((p) => cellRange(g, p.pos, i)), 99)
      + (state.monsters.some((m) => cellRange(g, m.pos, i) <= 2) ? 6 : 0);
    return crateSpots(state, board).sort((a, b) => score(a) - score(b) || a - b)[0];
  }
  // Ping: on a Rakshasa's figures (its clones vanish and a disguise breaks), else where the most ground lies
  // unexplored (far from where anyone has been: memo.visited, and from everyone now).
  function pingChoice(pl) {
    const p = pingSpec(state);
    if (!p || pingWait(state) !== 0) return null;
    const figures = state.monsters.filter((m) => MONSTER_BY_ID[m.kind]?.hiddenWeakness);
    if (figures.length >= 2 || figures.some((m) => m.disguise !== null && m.disguise !== undefined)) {
      const best = g.cells.map((_, i) => ({ i, n: figures.filter((m) => cellRange(g, i, m.pos) <= p.radius).length }))
        .sort((a, b) => b.n - a.n)[0];
      if (best?.n) return best.i;
    }
    return unexplored(p.radius);
  }
  // The space whose surroundings (within r) hold the most ground no one has explored (a Ping, a camera).
  function unexplored(radius) {
    if (!sightOn(state)) return null;
    const p = { radius };
    // Explored: within 5 spaces of anyone now or anywhere a bot has stood (memo.visited).
    const seen = new Uint8Array(g.cells.length);
    for (const e of [...state.players.filter((q) => !q.dead && q.pos >= 0).map((q) => q.pos), ...memo.visited]) {
      const { x, y } = g.coords(e);
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (g.inBounds(x + dx, y + dy)) seen[g.index(x + dx, y + dy)] = 1;
    }
    let best = null;
    for (let i = 0; i < g.cells.length; i += 2) {
      let n = 0;
      const { x, y } = g.coords(i);
      for (let dy = -p.radius; dy <= p.radius; dy++) for (let dx = -p.radius; dx <= p.radius; dx++) {
        if (!g.inBounds(x + dx, y + dy)) continue;
        const j = g.index(x + dx, y + dy);
        if (g.cells[j]?.walkable && !seen[j]) n++;
      }
      if (!best || n > best.n) best = { i, n };
    }
    return best && best.n >= 6 ? best.i : null;
  }
  // The Pillar of Light on my own space: after midnight, a monster close enough to reach me, and it hits Physical or
  // is weak to Holy (its blow then stuns it and burns a weakness).
  function pillarChoice(pl) {
    if (!state.midnightDone || faithLeft(state, 'pillar') <= 0 || pillarAt(state, pl.pos)) return null;
    if (!pillarTargets(state, board).includes(pl.pos)) return null;
    const near = state.monsters.filter((m) => MONSTER_BY_ID[m.kind] && cellRange(g, m.pos, pl.pos) <= 4);
    const worth = near.some((m) => isWeakTo(state, m, 'holy') || MONSTER_BY_ID[m.kind].evidence?.attack === 'P');
    const hurt = Object.values(pl.injuries ?? {}).some((v) => v > 0);
    return worth && (hurt || defenseLeft(pl, null, { state, board }) < 6 || near.some((m) => isWeakTo(state, m, 'holy'))) ? pl.pos : null;
  }
  // Synergies (synergies.js): the active ones, with simple rules of thumb (2026-12-18: every active one).
  function synergyPlay(pl, after) {
    if (!expert) return null;
    const list = synergyActions(state, board, pl);
    if (!list.length) return null;
    const mon = state.monsters.filter((m) => MONSTER_BY_ID[m.kind]);
    const near = (cell, r) => mon.some((m) => cellRange(g, m.pos, cell) <= r);
    const use = (s, target) => ({ type: 'synergy', id: s.id, target, seat: state.cur });
    for (const s of list) {
      const t0 = s.targets[0];
      switch (s.id) {
        case 'spirit-box': case 'ley-surveyor': return use(s, t0);
        case 'surveillance-cams': { const c = unexplored(3); if (c !== null) return use(s, { cell: c }); break; }
        case 'scramble-drill': if (state.midnightDone && !after && mon.some((m) => state.players.some((p) => !p.dead && cellRange(g, m.pos, p.pos) <= 4))) return use(s, t0); break;
        case 'field-tonic': return use(s, s.targets.find((t) => t.seat === pl.seat) ?? t0);
        case 'guardian-angel': if (!Object.values(pl.injuries ?? {}).some((v) => v >= 2)) return use(s, t0); break;
        case 'ward-caster': {
          if (!state.midnightDone) break;
          const w = s.targets.map((t) => state.players[t.seat]).filter((p) => near(p.pos, 3)).sort((a, b) => defenseLeft(a, null, { state, board }) - defenseLeft(b, null, { state, board }))[0];
          if (w) return use(s, { seat: w.seat });
          break;
        }
        case 'benediction': if (state.midnightDone && mon.some((m) => isWeakTo(state, m, 'holy'))) return use(s, s.targets.find((t) => t.seat === pl.seat) ?? t0); break;
        case 'sentry-gun': if (near(pl.pos, 4)) return use(s, t0); break;
        // (2026-12-18) Overwatch at the end of a turn with the monster about; the TOC's Spotter for a shooter it's a
        // little far for; a Blink away when badly hurt beside it; a door nailed with the monster close.
        // Overwatch (a toggle, 2026-12-18): on once there's a gun to fire; V1 aims for the legs while a hurt teammate
        // is near the monster, else to kill.
        case 'overwatch': {
          const hurtNear = state.players.some((p) => p !== pl && !p.dead && Object.values(p.injuries ?? {}).some((v) => v > 0) && mon.some((m) => cellRange(g, m.pos, p.pos) <= 5));
          const want = s.targets.find((t) => !t.off && !!t.legs === hurtNear) ?? (pl.overwatch ? null : s.targets.find((t) => !t.off));
          if (want) return use(s, { legs: !!want.legs });
          break;
        }
        case 'spotter': if (!after && near(pl.pos, 6) && !near(pl.pos, 2)) return use(s, t0); break;
        case 'blink': {
          if (!Object.values(pl.injuries ?? {}).some((v) => v >= 2) || !near(pl.pos, 1)) break;
          const far = s.targets.map((t) => ({ t, d: Math.min(...mon.map((m) => cellRange(g, m.pos, t.cell))) })).sort((a, b) => b.d - a.d)[0];
          if (far && far.d > 1) return use(s, far.t);
          break;
        }
        case 'field-fortifier': if (state.midnightDone && near(pl.pos, 4)) return use(s, t0); break;
        case 'wayside-shrine': if (state.midnightDone && near(pl.pos, 5) && !litAt(state, board, pl.pos)) return use(s, t0); break;
        case 'tripwire': if (state.midnightDone && near(pl.pos, 6)) return use(s, t0); break;
        default:
      }
    }
    return null;
  }
  function tocPlay(pl, after) {
    const sy = synergyPlay(pl, after);
    if (sy) return sy;
    if (!expert || !state.toc) return null;
    const c = pingChoice(pl);
    if (c !== null) return { type: 'ping', cell: c, seat: state.cur };
    if (after) { const p = pillarChoice(pl); if (p !== null) return { type: 'pillar', cell: p, seat: state.cur }; }
    return null;
  }

  function act() {
    const pl = state.players[state.cur];
    if (state.reactions?.length) return { type: 'react', yes: true, seat: state.reactions[0].seat };
    if (state.sacrifice?.length) return { type: 'sacrifice', yes: true };
    if (state.cratePick) { const c = crateChoice(); if (c !== undefined) return { type: 'crateSpot', cell: c, seat: state.cur }; }
    if (pl?.pos >= 0) memo.visited.add(pl.pos);
    // An order (orders.js): done, or no longer possible, say so; the thing to bring, once beside them.
    if (expert && pl?.order && ['idle', 'slotting', 'choosing'].includes(state.phase)) {
      const note = orderOver(pl);
      if (note) return { type: 'order', to: pl.seat, order: null, note, seat: state.cur };
      const o = pl.order;
      if (o.kind === 'bring' && state.players[o.seat].pos === pl.pos && state.handedOver !== `${state.round}:${state.cur}`) return { type: 'give', ...broughtThing(pl, o), to: o.seat, seat: state.cur };
    }
    switch (state.phase) {
      case 'scouting': return { type: 'scout', card: 0, seat: state.cur };
      case 'idle': {
        const c = brewPlay(pl, false) ?? craftHeal(pl);
        if (c) return c;
        const h = handOver(pl);
        if (h) return h;
        const t = tocPlay(pl, false);
        if (t) return t;
        const ans = answerPlay(pl);
        if (ans) return ans;
        // Name the monster once the evidence fits only one (Initiative).
        const my = state.mystery;
        if (my && !my.guess && !my.revealed) {
          const fits = (my.pool ?? []).filter((id) => matchesEvidence(MONSTER_BY_ID[id], foundOf(my)));
          if (fits.length === 1 && !named.has(fits[0])) { named.add(fits[0]); return { type: 'name', monster: fits[0], seat: state.cur }; }
          const late = state.round >= state.config.turnsToMidnight - 1;
          if (expert && late && fits.length === 2 && !named.size) { named.add(fits[0]); return { type: 'name', monster: fits[0], seat: state.cur }; }
        }
        return { type: 'roll', seat: state.cur };
      }
      case 'asking':
        // The TOC's Sanctify first, when an Attack Obol could hurt (a thin defense, or already hurt).
        if (expert && faithLeft(state, 'sanctify') > 0 && !state.ask?.relight && !state.ask?.ritual && !state.ask?.anchor && !state.ask?.curious
          && sanctifyTargets(state, board).includes(state.ask?.i) && !(expert && escorting(pl))
          && (defenseLeft(pl, null, { state, board }) < 4 || Object.values(pl.injuries ?? {}).some((v) => v > 0))) return { type: 'sanctify', cell: state.ask.i, seat: state.cur };
        {
          if (state.ask?.escape) return { type: 'investigate', yes: true, seat: state.cur };
          const yes = state.ask?.anchor ? !!sixToSpend(state, state.ask.ritual ? RITUAL_MIN : 6) : !(expert && ((escorting(pl) && pl.order?.kind !== 'search') || tooHurtToSearch(pl)));
          const ready = yes && !state.ask?.anchor && !state.ask?.relight && !state.ask?.curious ? searchGuard(pl) : null;
          return ready ?? { type: 'investigate', yes, seat: state.cur };
        }
      case 'revealing': {
        const m = state.mystery;
        // (Face-down cards are blank in the players' view: any one not turned over yet.)
        const k = (m?.deck ?? []).findIndex((c, i) => !m.flipped.includes(i));
        return { type: 'reveal', card: Math.max(0, k), seat: state.cur };
      }
      case 'obolPicking': {
        // Sleuthing A and up: keep the most useful Obols (Equipment, then Evidence, then Event; an Attack last).
        const p = state.obolPick;
        // Sleuthing SS sees the Event card first: one of the worst (EVENT_AVOID) ranks below an Attack.
        const rank = { equipment: 0, evidence: 1, event: p.peek && EVENT_AVOID.has(p.peek.event) ? 4 : 2, attack: 3 };
        const order = p.drawn.map((t, n) => n).sort((a, b) => (rank[p.drawn[a]] ?? 2) - (rank[p.drawn[b]] ?? 2));
        // Up to p.keep (SS: 2 of 3): a second one only if it's Equipment or Evidence. An extra Event is a gamble that
        // loses more than it wins (playtests: SS teams keeping it lost twice as often as S), an Attack just hurts.
        const keep = order.slice(0, p.keep).filter((n, k) => k === 0 || p.drawn[n] === 'equipment' || p.drawn[n] === 'evidence');
        return { type: 'keepObols', keep, seat: state.cur };
      }
      case 'eventing': {
        const pe = state.pendingEvent;
        const opts = pe ? choicesFor(pe.id, state, pl) : null;
        // (A Hiding Spot is kept for later; a passage or mirror's far end: the first space offered.)
        const want = expert && pe ? judgeEvent(pe.id, pl) : null;
        const pick = (want && opts?.find((o) => o.ok && o.value === want)) ?? opts?.find((o) => o.ok && o.value !== 'hide') ?? opts?.find((o) => o.ok);
        return { type: 'event', choice: pick?.value, ...(pick?.pick ? { cell: pick.pick[0] } : {}), seat: state.cur };
      }
      // The truck's turn (travel.js): the bot parks it straight away.
      case 'driving': return { type: 'park', seat: state.cur };
      case 'slotting':
      case 'choosing': {
        // Skills first: anything ready that hurts a monster, or heals me.
        const injured = Object.values(pl.injuries ?? {}).some((v) => v > 0);
        // A survivor in tow on a Hiding Spot: hide them there (safe).
        if (canStash(state, pl)) return { type: 'stashSurvivor', seat: state.cur };
        const ready = skillStatus(state, board, pl).filter((e) => e.status === 'now' && e.action && !e.manual && !wasted(e));
        // A white die rolled to guard with goes to the guard, before any skill has it.
        if (memo.bracing === `${state.turn}:${state.cur}` && state.phase === 'slotting') {
          const b = expertDefense(pl, inHand(), false);
          if (b) return b;
          memo.bracing = null;
        }
        // The White Lady's vow (vows.js): a die for it before anything else, if together we can reach it.
        const vowing = vowPlay(pl, ready);
        if (vowing) return vowing;
        // Survivor skills, when they can be used at all (skills.js offers them only then): Signal, Call, Strap In.
        const helps = ready.find((e) => { const fx = (e.a ?? e.card.abilities[e.ability]).fx ?? {}; return fx.signal || fx.call || fx.strap; });
        if (helps) return helps.action;
        // Beside the Golem with a die of my Arcane need: rub out a letter before the blows land (golem.js). Not the
        // last one while anyone beside it is at Death's Door: the falling clay lands on all of them.
        // The Aswang's Strangers (aswang.js): look one in the eye (the prime suspect first); take one along unchecked
        // only when the meals clear them.
        if (ASWANG_LOOK) {
          const sus = suspects(state, board).map((r) => r.id);
          const looks = ready.filter((e) => e.item === 'look').sort((a, b) => sus.indexOf(b.action.stranger) - sus.indexOf(a.action.stranger));
          if (looks.length) return looks[0].action;
          const safe = ready.find((e) => e.item === 'lead' && !sus.includes(e.action.stranger));
          if (safe) return safe.action;
        }
        // The Corrupted Yaksha (yaksha.js): a cut that severs 2+ spaces, or roots within 2 of it.
        const ct = YAKSHA_CUT && ready.find((e) => e.item === 'cut');
        if (ct) { const yk2 = yakshaIn(state); if (yk2 && (severs(state, board, ct.action.cell) >= 2 || cellRange(board.grid, ct.action.cell, yk2.pos) <= 2)) return ct.action; }
        // The Sluagh (sluagh.js): inside a building with someone wounded in it (me first), shut its west side.
        const sh = SLUAGH_SHUT && ready.find((e) => e.item === 'shut');
        if (sh) {
          const b = buildingOf(board, pl.pos);
          const wounded = state.players.some((p) => !p.dead && buildingOf(board, p.pos) === b
            && Object.values(p.injuries ?? {}).reduce((a, v) => a + (v | 0), 0) >= SHELTER_AT);
          if (wounded) return sh.action;
        }
        // The Pishtaco's tallow (pishtaco.js): beside its Lair with the die, burn it.
        const bn = PISHTACO_BURN && ready.find((e) => e.item === 'burn');
        if (bn) return bn.action;
        // A jammed weapon (the Gremlin, gremlin.js): fix it with a die of my Engineering need (mine first).
        const fx = GREMLIN_FIX && ready.filter((e) => e.item === 'fix')
          .find((e) => isWeapon(EQUIPMENT_BY_ID[state.players[e.action.owner]?.inventory.equipment[e.action.item]?.id] ?? { abilities: [] }));
        if (fx) return fx.action;
        // The Death Coach, Broken Down (deathCoach.js): pull its linchpin at once.
        const lp = ready.find((e) => e.item === 'linchpin');
        if (lp) return lp.action;
        const er = GOLEM_ERASE && ready.find((e) => e.item === 'erase');
        if (er) {
          const gm = state.monsters.find((m) => hasEmet(m) && (m.letters ?? 0) === emetOf(m.kind).letters - 1
            && cellRange(board.grid, pl.pos, m.pos) <= RANGE.close);
          const frail = (p) => Object.values(p.injuries ?? {}).some((v) => v >= DEATHS_DOOR);
          if (!(gm && underClay(state, board, gm).some(frail))) return er.action;
        }
        // On a Care Package: take what can hurt the monster first, then a couple more (leave the rest).
        const crate = (state.crates ?? []).find((c) => c.cell === pl.pos);
        const ck = `${pl.seat}:${crate?.cell}`;
        if (crate && (memo.crates.get(ck) ?? 0) < 3) {
          const immune = MONSTER_BY_ID[state.monsters[0]?.kind]?.immune ?? [];
          const hurts = (id) => (EQUIPMENT_BY_ID[id]?.abilities ?? []).some((a) => a.fx?.dmg !== undefined && !immune.includes(a.kind));
          const m0 = state.monsters[0];
          // Expert: the piece worth most against this monster (through its toughness, its weaknesses).
          const k = expert && m0 && m0.hp !== null
            ? crate.items.map((id, i) => ({ i, v: itemValue(id, m0) + (crate.quality?.[i] ?? 0) })).sort((x, y) => y.v - x.v)[0]?.i ?? 0
            : Math.max(0, crate.items.findIndex(hurts));
          memo.crates.set(ck, (memo.crates.get(ck) ?? 0) + 1);
          return { type: 'crate', item: k, seat: state.cur };
        }
        // A teammate here who'd do more with one of my weapons: hand it over.
        const h = handOver(pl);
        if (h) return h;
        // The TOC: Ping when it's ready; the Pillar of Light under me when a monster is close.
        const t = tocPlay(pl, true);
        if (t) return t;
        const br = brewPlay(pl, true, ready);
        if (br) return br;
        // Beside a memorial with the candle out: relight it for an Obol.
        const relight = ready.find((e) => e.item === 'relight');
        if (relight) return relight.action;
        // Inside a building with the Hag Stone: hang it (hag.js).
        const ward = HAG_STONE && ready.find((e) => e.item === 'ward');
        if (ward) return ward.action;
        // Its mark, hurt already, with the Whiskey in hand: drink it, and the Hidebehind goes for someone else (hidebehind.js).
        // Beside the Substation, two lamps out or more: the power back on (snuffer.js).
        const breaker = ((state.lampsOut?.length ?? 0) >= 2 || relightable(state).length > 0) && ready.find((e) => e.item === 'breaker');
        if (breaker) return breaker.action;
        const whiskey = ready.find((e) => e.item === 'drink');
        if (whiskey && state.monsters.some((m) => m.markSeat === pl.seat && (m.danger ?? []).includes(pl.seat)) && Math.max(0, ...Object.values(pl.injuries ?? {})) >= 2) return whiskey.action;
        // Beside the Nachzehrer with an Obol and a free die of my Faith need, its Shroud up: the coin in its mouth (nachzehrer.js).
        const coin = NACH_COIN && (nachIn(state)?.shroud ?? 0) >= NACH_COIN_AT && ready.find((e) => e.item === 'coin');
        if (coin) return coin.action;
        // The Erlking's Child beside me, enchanted, and a free 4+: calm them (erlking.js).
        const calming = ERL_CALM && ready.find((e) => e.item === 'calm');
        if (calming) return calming.action;
        // Someone stuck fast to the Kelpie, myself or beside me, and a free 4+: pull them loose (kelpie.js).
        const unstick = KELPIE_PULL && ready.find((e) => e.item === 'unstick');
        if (unstick) return unstick.action;
        // Behind the Pontianak, in front of the Jiangshi, with a 4+: the nail, the talisman (facing.js).
        const sealing = ready.find((e) => e.item === 'seal');
        if (sealing) return sealing.action;
        // Beside the Ankou's cart with a 6: pull a linchpin (ankou.js).
        const unpin = ready.find((e) => e.item === 'unpin');
        if (unpin) return unpin.action;
        // The Duppy's blow is coming my way, and I carry a handful: scatter it here, so it stops to count (duppy.js).
        const scat = DUPPY_SCATTER && ready.find((e) => e.item === 'scatter');
        if (scat && state.monsters.some((m) => counts(m) && (m.danger ?? []).includes(pl.seat))) return scat.action;
        // Beside the Kappa with dice that mirror its Dish: bow, so its dish spills before the blows land (kappa.js).
        const bowing = KAPPA_BOW && ready.find((e) => e.item === 'bow');
        if (bowing) return bowing.action;
        // At a sealed room's door with an Equipment marker behind it: Cut the Lock or Breach it. Expert only.
        if (expert) {
          const at = sealedDoorsteps(pl).find((s) => s.step === pl.pos);
          const opener = at && ready.find((e) => ['cut', 'breach'].includes((e.a ?? e.card?.abilities[e.ability])?.fx?.door));
          if (opener) return { ...opener.action, target: { edge: at.edge } };
        }
        // Shut in, or a goal behind a locked door: Cut the Lock (Bolt Cutters), no roll. Expert only.
        const cutter = expert && ready.find((e) => (e.a ?? e.card?.abilities[e.ability])?.fx?.door === 'cut');
        if (cutter && !nearest(pl.pos, goals(pl))) {
          const d = targetsFor(state, board, pl, cutter.a ?? cutter.card.abilities[cutter.ability])[0];
          if (d) return { ...cutter.action, target: { edge: d.edge } };
        }
        // Shut in (a blocked door between me and where I'm going): force it with a 6.
        const force = ready.find((e) => e.item === 'force');
        if (force && !nearest(pl.pos, goals(pl))) return force.action;
        // The Spring Snare's Release: only when the drop would finish it (otherwise it's better left hanging).
        const rel = ready.find((e) => (e.a ?? e.card?.abilities[e.ability])?.fx?.release);
        const hung = rel && state.monsters.find((m) => m.hoisted?.seat === pl.seat);
        if (hung && hung.hp !== null && hung.hp <= 4 - toughnessOf(hung)) return rel.action;
        // A trap card (Equipment since 2026-12-03): with a monster it would catch within 6, set it at my feet (where
        // traps go): it comes after me, so it walks over it. Expert only.
        if (expert) {
          const trap = ready.find((e) => (e.a ?? e.card?.abilities[e.ability])?.fx?.trap);
          const fxT = trap && (trap.a ?? trap.card.abilities[trap.ability]).fx;
          const prey = fxT && state.monsters.find((m) => {
            const t = MONSTER_BY_ID[m.kind]?.traits ?? [];
            const fits = fxT.trap === 'bonfire' || (fxT.trap === 'summoning-circle' ? t.includes('Demon') : t.includes('Corporeal'));
            return fits && cellRange(g, pl.pos, m.pos) <= 6;
          });
          if (prey) {
            const spot = targetsFor(state, board, pl, trap.a ?? trap.card.abilities[trap.ability])[0]?.cell;
            if (spot !== undefined) return { ...trap.action, target: { cell: spot } };
          }
        }
        // Engineering (expert): a Live Wire or Floodwater on the monster's way to me; Weld Shut a door it's behind.
        if (expert) {
          const eng = engineeringPlay(ready);
          if (eng) return eng;
        }
        // A fired gun or crossbow: with a free 6 and something to shoot at, a quick reload (it fires next).
        const reloads = ready.filter((e) => (e.a ?? e.card.abilities[e.ability]).fx?.reload);
        const six = state.pool.findIndex((d, n) => !d.spent && d.v >= 6 && !state.slots.includes(n) && !state.defSlots.includes(n));
        if (expert && six >= 0 && !(sc6(pl))) {
          const quick = reloads.find((e) => { const of = e.a.of; return of.fx?.dmg !== undefined && targetsFor(state, board, pl, of).length > 0; });
          if (quick) return { ...quick.action, dice: [six] };
        }
        // Banshee up on a roof (out of Close range): with a free die and another
        // weapon to hit her with, give up the least useful Silver to pull her down here.
        const perched = state.monsters.find((m) => m.perched);
        if (expert && perched && !Object.values(pl.injuries ?? {}).some((v) => v >= DEATHS_DOOR) && memo.pulled !== state.turn) {
          const pulls = discardOptions(state, pl, board).filter((o) => MONSTER_BY_ID[perched.kind]?.weaknessTrack[o.track]?.pull);
          const freeDie = state.pool.some((d, n) => !d.spent && !state.slots.includes(n) && !state.defSlots.includes(n));
          const weapons = pl.inventory.equipment.map((it, i) => ({ i, v: itemValue(it.id, perched) })).filter((w) => w.v > 0);
          const give = pulls.map((o) => ({ o, v: itemValue(pl.inventory.equipment[o.item].id, perched) })).sort((a, b) => a.v - b.v)[0];
          if (give && freeDie && weapons.some((w) => w.i !== give.o.item)) {
            memo.pulled = state.turn;
            return { type: 'discard', item: give.o.item, track: give.o.track, monster: give.o.monster, seat: state.cur };
          }
        }
        // The Preta (preta.js): beside it with its Hunger at PRETA_FEED or more, offer it the least useful card, so long as
        // a weapon that can hurt it stays in hand (or someone else's).
        const hungry = state.monsters.find((m) => MONSTER_BY_ID[m.kind]?.hungers && (m.hunger ?? 0) >= PRETA_FEED);
        if (expert && hungry && memo.fed !== `${state.round}:${hungry.id}`) {
          const offers = discardOptions(state, pl, board).filter((o) => o.monster === hungry.id && MONSTER_BY_ID[hungry.kind].weaknessTrack[o.track]?.feed);
          const give = offers.map((o) => ({ o, v: itemValue(pl.inventory.equipment[o.item].id, hungry) })).sort((a, b) => a.v - b.v)[0];
          const keeps = pl.inventory.equipment.some((it, i) => i !== give?.o.item && itemValue(it.id, hungry) > 0);
          if (give && (keeps || give.v === 0)) {
            memo.fed = `${state.round}:${hungry.id}`;
            return { type: 'discard', item: give.o.item, track: give.o.track, monster: give.o.monster, seat: state.cur };
          }
        }
        // The team's lights (lights.js): the lantern before a search; the beam, a flare or any light on what the light
        // weakens, before the blows.
        const shine = expert && lightPlay(pl, ready);
        if (shine) return shine;
        if (expert) {
          // At Death's Door with somewhere safe to run: only an attack that finishes the monster beats running.
          // The Ahool (ahool.js): someone Clutched and we're not beside them yet: walk there first, then strike.
          const ahc = AHOOL_FREE && ahoolIn(state);
          const holdFire = ahc && ahc.clutch !== null && ahc.clutch !== undefined && ahc.clutch !== pl.seat && !ahc.aloft
            && !canFree(state, board, ahc, pl) && pl.movedRound !== state.round && !state.noMove;
          const run = safeSpots(pl).length > 0;
          let best = holdFire ? null : bestAttack(pl, ready, run);
          // Badly hurt, a blow coming, and this the last die: only for a blow that ends it. The die guards.
          if (best && !run && guardFirst(pl, best)) best = bestAttack(pl, ready, true);
          if (best) return best;
          // Nothing lands as rolled: a die nudged by Luck might make one (then it's found next time round).
          const lucky = luckNudge(pl);
          if (lucky) return lucky;
          // Saved white dice are for this: one more blow, when most rolls would land one.
          if (!holdFire && !run && whiteBlow(pl)) return { type: 'rollWhite', seat: state.cur };
          const heal = injured && ready.find((e) => { const fx = (e.a ?? e.card.abilities[e.ability]).fx ?? {}; return (fx.heal && Object.keys(fx.heal).some((k) => (pl.injuries?.[k] ?? 0) > 0)) || fx.healAround; });
          if (heal) return heal.action;
          // A teammate in reach, worse off than whoever could wait: treat them (Dress Wound).
          const mend = env.BOT_MEDIC !== '0' && patient(pl, ready);
          if (mend) return mend;
          // Support skills (designer, 2026-12-04): guard against the blow coming, slow or blunt the monster.
          // (With somewhere safe to run to, the die is for running.)
          const sup = run && !off('BOT_RUN') ? null : supportPlay(pl, ready);
          if (sup) return sup;
        } else {
          for (const e of ready) {
            const fx = (e.a ?? e.card.abilities[e.ability]).fx ?? {};
            const useful = e.item === 'cosor' || fx.dmg !== undefined || (injured && ((fx.heal && Object.keys(fx.heal).some((k) => (pl.injuries?.[k] ?? 0) > 0)) || fx.healAround))
              || (fx.target === 'monster' && (fx.toughDown || fx.immobile || fx.halve));
            if (useful) return e.action;
          }
        }
        if (state.phase === 'choosing') {
          // At a fork: the way nearest the goal.
          const gl = reachable(pl);
          let best = null;
          // A Hidden Passage or Peculiar Mirror (o.travel): at most twice a turn, so it never shuttles back and forth.
          const tk = `${state.round}:${state.cur}`;
          if (memo.travelTurn !== tk) { memo.travelTurn = tk; memo.travels = 0; }
          const opts = state.options.filter((o) => !o.travel || memo.travels < 2);
          // Afraid (Paranoid, or a Terrified teammate's fear) with the monster's blow coming: fear only bites in the dark
          // (designer, 2026-12-08), so between equal ways, the lit one.
          const afraid = (activeInjuries(pl).M >= 1 && !playerHas(pl, 'numb'))
            || state.players.some((o) => o !== pl && !o.dead && activeInjuries(o).M >= 2);
          const threatened = afraid && state.monsters.some((m) => (m.danger ?? []).includes(pl.seat));
          for (const o of (opts.length ? opts : state.options)) {
            const n = nearest(o.i, gl);
            const d = (n ? n.d : 999) - (threatened && litAt(state, board, o.i) ? 0.5 : 0);
            if (!best || d < best.d) best = { o, d };
          }
          if (best?.o.travel) memo.travels++;
          return best ? { type: 'choose', cell: best.o.i, seat: state.cur } : null;
        }
        // Slot dice. Only the movement needed: next to a monster it hunts,
        // or on to its goal; the rest stays for attacks, then Defense.
        const free = state.pool.map((d, n) => ({ ...d, n })).filter((d) => !d.spent && !state.slots.includes(d.n) && !state.defSlots.includes(d.n))
          .sort((a, b) => b.v - a.v);
        const pending = state.slots.filter((n) => !state.pool[n].spent).reduce((t, n) => t + state.pool[n].v, 0);
        const monster = state.monsters[0];
        const night = monster || knownMonster(state);   // a monster about (the Poltergeist has no body)
        const gl = reachable(pl);
        const hunting = monster && fighting && ((gl.length === 1 && gl[0] === monster.pos) || spacing);
        const near = nearest(pl.pos, gl);
        const need = !near ? 0 : hunting && !spacing ? Math.max(0, near.d - 1) : near.d;
        // Trace: why a bot that isn't going anywhere waits (once a turn).
        if (trace && need === 0 && state.fullLog && memo.waits.get(pl.seat) !== state.turn) {
          memo.waits.set(pl.seat, state.turn);
          const lab = (i) => { const { x, y } = g.coords(i); return `${String.fromCharCode(65 + x)}${y + 1}`; };
          state.fullLog.push(`[bot] ${pl.name} at ${lab(pl.pos)} waits: goals ${gl.slice(0, 4).map(lab).join(',')}${gl.length > 4 ? '…' : ''} ${near ? `reached (d ${near.d})` : 'UNREACHABLE'}${hunting ? ' (hunting)' : ''}${state.noMove ? ' noMove' : ''}`);
        }
        const canDef = roomToGuard(pl);
        const threat = monster && (monster.danger ?? []).includes(pl.seat);
        // (Running for a safe space at Death's Door: the die goes on moving, not a Defense that can't hold.)
        const fleeing = expert && (safeSpots(pl).length > 0 || (luring && near && near.d > 0));
        // Carrying an objective item to where it's needed (the Strigoi's Cosor: its Drain
        // reaches the holder anywhere, so they are always in danger): the run comes first,
        // Defense gets what's left once this turn's movement is slotted.
        const carrying = expert && (pl.carry ?? []).some((c) => !HANDFULS[c.item] && c.item !== 'candy' && c.item !== 'whiskey') && near && near.d > 0 && pending < need && !state.noMove;
        if (expert && !fleeing && !carrying) {
          const plan = expertDefense(pl, free, hunting && near && near.d <= 1 && !guardFirst(pl));
          if (plan) return plan;
        }
        // Shadow People: Umbral Stab strikes whoever steps into a lit space (not a declared
        // action, so not in the danger list): set one die to Defense before walking.
        if (expert && avoidLit() && need > 0 && !state.defSlots.length && canDef && free.length >= 2 && !fleeing) {
          return { type: 'slot', die: free[1].n, to: 'defense', seat: state.cur };
        }
        const guard = free.filter((d) => !(sc6(pl) && d.v === 6) && d.n !== sealKeep(pl, free));
        const adjacent = hunting && near && near.d <= 1;
        if (guard.length && threat && canDef && !fleeing && !carrying && !(adjacent && guard.length === 1 && !guardFirst(pl))) return { type: 'slot', die: guard[0].n, to: 'defense', seat: state.cur };
        if (free.length && !state.noMove && pending < need && state.slots.length < state.maxSlots) {
          const short = need - pending;
          // Poltergeist: keep a 6 back to destroy an anchor with.
          const keepSix = sc6(pl) ? free.find((d) => d.v === 6) : free.find((d) => d.n === sealKeep(pl, free)) ?? null;
          const movers = free.filter((d) => d !== keepSix);
          if (!movers.length) { if (pending > 0 && !state.noMove) return { type: 'move', seat: state.cur }; return null; }
          // The die that covers the walk; expert: of those, the one its weapons need least
          // (precision skills want low dice, strength skills high ones).
          const covering = movers.filter((d) => d.v >= short);
          const fit = expert && covering.length > 1
            ? [...covering].sort((x, y) => dieUse(pl, x.v) - dieUse(pl, y.v) || x.v - y.v)[0]
            : [...movers].reverse().find((d) => d.v >= short) ?? movers[0];
          // Where that walk would end: in the way of a blow, the last die isn't for walking there with no guard (a white die
          // can still guard); at Death's Door, don't walk into one at all (playtest, 2026-12-28).
          if (expert && !off('BOT_STOP') && night && !fleeing && !carrying && !spacing && pl.order?.kind !== 'attack' && near
            && (hurtMost(pl) || (free.length === 1 && !(pl.white > 0) && defenseValue(pl, null, { state, board }) <= 0))
            && !strikes(pl, pl.pos) && strikes(pl, walkEnd(pl, near.c, pending + fit.v, hunting ? 1 : 0))) {
            if (pending > 0 && !strikes(pl, walkEnd(pl, near.c, pending, hunting ? 1 : 0))) return { type: 'move', seat: state.cur };
            if (canDef && guard.length) return { type: 'slot', die: guard[0].n, to: 'defense', seat: state.cur };
            return null;
          }
          // Keep one die back from a long walk when a monster is about (Defense).
          if (!(monster && free.length === 1 && state.slots.length && canDef && !hunting)) return { type: 'slot', die: fit.n, to: 'move', seat: state.cur };
        }
        // More white dice saved than a fight needs: one to walk with.
        if (expert && !off('BOT_WHITEWALK') && !free.length && need > pending && !state.noMove && state.slots.length < state.maxSlots && pl.white > WHITE_WALK && canRollWhite(pl) && !fleeing) return { type: 'rollWhite', seat: state.cur };
        if (pending > 0 && !state.noMove) return { type: 'move', seat: state.cur };
        // Done moving: reload a fired gun with the lowest die that will do (unless the monster is about to strike: Defense first).
        if (!threat) {
          const reload = skillStatus(state, board, pl).find((e) => e.status === 'now' && e.action && e.a?.fx?.reload);
          if (reload) return reload.action;
          // A Blueprint (Engineering): lock a spare die into it.
          const build = expert && skillStatus(state, board, pl).find((e) => e.status === 'now' && e.action && e.a?.fx?.build);
          if (build) return build.action;
        }
        const forDef = free.filter((d) => !(sc6(pl) && d.v === 6) && d.n !== sealKeep(pl, free));
        if (forDef.length && canDef && night) return { type: 'slot', die: forDef[0].n, to: 'defense', seat: state.cur };
        if (free.length && !state.noMove && state.slots.length < state.maxSlots && !night && need > 0) return { type: 'slot', die: free[0].n, to: 'move', seat: state.cur };
        return null;
      }
      default: return null;
    }
  }
  // --- Event cards (expert; 2026-12-04) ------------------------------------------------------
  // Judge an optional card or a choice the way a careful player would, instead of always taking it: what the card
  // gives (Evidence still needed? clock time to spare? injuries to heal?) against what it costs. Returns the
  // choice's value, or null for the default.
  function judgeEvent(id, pl) {
    const m = state.mystery;
    const hidden = m ? m.deck.length - m.flipped.length : 0;
    const need = !!m && !m.identified && !m.revealed && hidden > 0;            // Evidence still worth finding
    const late = state.round + (state.clockShift ?? 0) > state.config.turnsToMidnight;
    const left = state.config.turnsToMidnight - (state.round + (state.clockShift ?? 0));   // rounds before midnight
    const inj = pl.injuries ?? {};
    const safe = (t) => !hurtMost(pl) && (inj[t] ?? 0) < DEATHS_DOOR - 1;      // one more hit won't put me at Death's Door (or kill me, there already)
    const near = (r) => state.monsters.some((mo) => cellRange(g, pl.pos, mo.pos) <= r);
    const use = (yes) => (yes ? 'use' : 'skip');
    // Faith B+ makes the Priest and the Possessed Neighbour free (eventPlay.js blessed); else the hit must be safe to take.
    const medicOrSafe = (stat, t) => ['B', 'A', 'S', 'SS'].includes(gradeIn(state, pl, stat)) || (t && safe(t));
    switch (id) {
      case 'message-cypher': return late ? null : use(need && left >= 5);
      case 'chalk-scrawled-narrative': return late ? 'use' : use(need && hidden >= 2 && left <= 2);
      case 'tarot-cards': return use(need && !late);
      case 'spirit-board': return use(need && safe('S'));
      case 'ominous-vhs': return use(!late && safe('M'));
      case 'haunted-portrait': return use((inj.P ?? 0) + (inj.M ?? 0) + (inj.S ?? 0) >= 2);
      case 'wooden-boards': return late ? use(near(5)) : use(left >= 3);
      case 'roof-collapse': return 'stay';
      case 'bumped-shelf': return late ? (near(6) ? 'hide' : 'leave') : (['P', 'M', 'S'].every(safe) ? 'leave' : 'hide');
      case 'injured-survivor': return 'live';
      case 'huddled-survivors': return pl.white >= 2 && pl.inventory.equipment.filter((e) => EQUIPMENT_BY_ID[e.id]?.abilities.some((a) => a.fx?.dmg !== undefined)).length >= 2 ? 'live' : 'die';
      case 'insane-survivor': return safe('P') ? 'live' : 'die';
      case 'trapped-survivor': return near(8) ? 'die' : 'live';
      case 'shaken-nurse': return state.players.some((p) => !p.dead && cellRange(g, pl.pos, p.pos) <= 3 && ['P', 'M', 'S'].some((t) => (p.injuries?.[t] ?? 0) > 0)) ? 'live' : 'die';
      // Second round (2026-12-04). The Deputy and the Twins cost a white die (eventPlay.js payWhite).
      case 'lost-child': return 'live';
      case 'wounded-deputy': case 'frightened-twins': return 'live';
      case 'drunk-groundskeeper': case 'elderly-couple': case 'barricaded-shopkeeper': case 'doctor-on-call': case 'sleepwalker': return 'live';
      case 'priest-at-the-altar': return medicOrSafe('faith', 'S') ? 'live' : 'die';
      case 'ranting-prophet': return need && safe('M') ? 'live' : 'die';
      case 'night-shift-mechanic': return near(8) ? 'die' : 'live';
      case 'possessed-neighbour': return medicOrSafe('faith', null) || pl.inventory.equipment.some((e) => EQUIPMENT_BY_ID[e.id]?.abilities.some((a) => a.kind === 'holy')) ? 'live' : (inj.S ?? 0) === 0 ? 'hits' : 'die';
      case 'escaped-inmate': return pl.inventory.equipment.filter((e) => EQUIPMENT_BY_ID[e.id]?.abilities.some((a) => a.fx?.dmg !== undefined)).length >= 2 ? 'live' : 'die';
      default: return null;
    }
  }
  // --- expert play ------------------------------------------------------------------
  // The attack that does the most: damage through toughness, a weakness hit
  // worth extra (it advances the weakness track), one-die weapons with the highest die.
  // Kuchisake-onna (kuchisake.js): what to answer. Only her Interest is asked. Hold her (Yes) while her bonus is low;
  // once it reaches BOT_NO_AT, or at Death's Door, let go: the bekko-ame if I carry it (no Wrath), else "average" if
  // my Faith makes it an even chance, else No. Below that, "average" too when it's an even chance (it stalls her).
  function answerPlay(pl) {
    if (!KUCHISAKE_ANSWER || !questionLive(state)) return null;
    const m = state.monsters.find((x) => asks(x));
    const i = interestOf(state, m);
    const p = (7 - faithNeed(state, pl)) / 6;
    const averageOk = m.baffledRound !== state.round - 1;
    const frail = Object.values(pl.injuries ?? {}).some((v) => v >= DEATHS_DOOR);
    const mine = !i || i.seat === pl.seat;
    let want = 'yes';
    // She strikes twice a turn (2 dice): the second blow comes at bonus + 1 before I can answer again.
    if (mine && (frail || (i?.bonus ?? 0) + 1 >= KUCHISAKE_NO_AT)) {
      want = hasCandy(pl) ? 'candy' : averageOk && p >= 0.5 ? 'average' : 'no';
    } else if (mine && averageOk && p >= 0.5) want = 'average';
    return answerOf(pl) === want ? null : { type: 'answer', answer: want, seat: state.cur };
  }
  function bestAttack(pl, ready, onlyKills = false, least = 0) {
    let best = null;
    // The Manananggal's legs (manananggal.js): a salt or fire blow in reach of them goes on them while they stand.
    if (MANANANGGAL_LEGS > 0) {
      for (const e of ready) {
        const a = (e.a ?? e.card.abilities[e.ability]);
        if (e.item === 'cosor' || a.fx?.dmg === undefined || !e.action?.dice) continue;
        const lg = targetsFor(state, board, pl, a).find((t) => t.legs !== undefined);
        if (lg) return { ...e.action, target: { legs: lg.legs } };
      }
    }
    // Adze: burn the swarms with Fire (4 health; alight, they turn back and burn the Nest).
    for (const e of ready) {
      const a = (e.a ?? e.card.abilities[e.ability]);
      if (e.item === 'cosor' || a.kind !== 'fire' || a.fx?.dmg === undefined) continue;
      const sw = targetsFor(state, board, pl, a).find((t) => t.swarm !== undefined);
      if (!sw) continue;
      const free = state.pool.map((d, i) => ({ ...d, i })).filter((d) => !d.spent && !state.slots.includes(d.i) && !state.defSlots.includes(d.i)).sort((x, y) => y.v - x.v);
      const dice = free.slice(0, a.dice).map((d) => d.i);
      if (dice.length < a.dice || !checkRequirement(a.req, dice.map((n) => state.pool[n].v), {})) continue;
      const vals = dice.map((n) => state.pool[n].v);
      const raw = rawDamage(scaledFx(a.fx, a, pl, state), a, vals);
      if (raw > 0) return { ...e.action, dice, target: { swarm: sw.swarm } };   // every bit of Fire counts (4 health)
    }
    // (All else equal, the expert leans to skills in its character's best stat.)
    const ch = characterOf(state, pl);
    const best0 = new Set(ch ? bestStats(ch).map((st) => st.id) : []);
    for (const e of ready) {
      const a = (e.a ?? e.card.abilities[e.ability]);
      const fx = e.item === 'cosor' ? (a.fx ?? {}) : scaledFx(a.fx ?? {}, a, pl, state);   // its numbers at this player's grade
      if (e.item === 'cosor') {
        const n = state.pool.map((d, i) => ({ ...d, i })).filter((d) => !d.spent && !state.slots.includes(d.i) && !state.defSlots.includes(d.i)).sort((x, y) => y.v - x.v)[0];
        if (n) return { ...e.action, die: n.i };
        continue;
      }
      if (fx.dmg === undefined && !(fx.target === 'monster' && (fx.toughDown || fx.immobile || fx.halve || fx.blind || fx.nail || fx.breakCurse || fx.bleed || fx.pyre || fx.stopClock || fx.serpent))) continue;
      const m = state.monsters.find((x) => x.id === e.action.target?.monster) ?? state.monsters[0];
      if (!m) continue;
      const mc = MONSTER_BY_ID[m.kind];
      let action = e.action;
      // One die of damage: the highest free die that meets the requirement.
      if (fx.dmg === 'die' && a.dice === 1) {
        const free = state.pool.map((d, i) => ({ ...d, i })).filter((d) => !d.spent && !state.slots.includes(d.i) && !state.defSlots.includes(d.i)).sort((x, y) => y.v - x.v);
        const fit = free.find((d) => checkRequirement(a.req, [d.v], { targetDie: null }));
        if (fit) action = { ...action, dice: [fit.i] };
      }
      // The dice total (Heave, Rip), or a Rite's pair: the highest free dice that meet the requirement.
      if ((fx.dmg === 'sum' || fx.dmg === 'face' || fx.dmg === 'high') && a.dice > 1) {
        const free = state.pool.map((d, i) => ({ ...d, i })).filter((d) => !d.spent && !state.slots.includes(d.i) && !state.defSlots.includes(d.i));
        const pick = (k, from = 0) => (k === 0 ? [[]] : free.slice(from).flatMap((d, j) => pick(k - 1, from + j + 1).map((c) => [d, ...c])));
        const fit = pick(a.dice).filter((c) => checkRequirement(a.req, c.map((d) => d.v), { targetDie: null }))
          .sort((x, y) => (fx.dmg === 'high' ? Math.max(...y.map((d) => d.v)) - Math.max(...x.map((d) => d.v)) : y.reduce((t, d) => t + d.v, 0) - x.reduce((t, d) => t + d.v, 0)))[0];
        if (fit) action = { ...action, dice: fit.map((d) => d.i) };
      }
      const vals = action.dice.map((n) => state.pool[n].v);
      const tiers = fx.perInjury ? Object.values(pl.injuries ?? {}).reduce((t, v) => t + v, 0) : 0;
      const raw = rawDamage(fx, a, vals) + (fx.perInjury ?? 0) * tiers;
      const tough = fx.ignoreToughness || (fx.deathsDoorPierce && Object.values(pl.injuries ?? {}).some((v) => v >= DEATHS_DOOR)) ? 0 : Math.max(0, toughnessOf(m) - (fx.toughLess ?? 0) - beamPierce(state, board, m));
      let through = tough === Infinity ? 0 : Math.max(0, raw - tough);
      // Redcap: a piercing blow can't land the killing blow; it stops at 1 (worth nothing once it's there).
      if (fx.ignoreToughness && mc.pierceSpares && m.hp !== null) through = Math.min(through, Math.max(0, m.hp - 1));
      // One Blow (the Ghūl: ghul.js): struck once this round already, nothing more wounds it.
      if (woundedThisRound(state, m)) through = 0;
      // The Pontianak, the Jiangshi (facing.js): no health to wear down; only their weakness counts (an Interrupt).
      if (m.hp === null && faces(m)) through = 0;
      // The Shambler: only a fresh element counts, and the one that splits it only with someone inside to free.
      if (mc.actsBy === 'chase') {
        const had = m.elementsHit ?? [];
        if (!a.kind || had.includes(a.kind)) continue;
        if (had.length >= SPLIT_AT - 1 && !(m.inside ?? []).length) continue;
      }
      // An offensive spell below Arcane B can backfire (equipmentPlay.js backfireOn): worth less, and never at Death's Door.
      const bfP = backfireOn(state, pl, a) / 6;
      if (bfP && Object.values(pl.injuries ?? {}).some((v) => v >= DEATHS_DOOR)) continue;
      if (bfP) through *= 1 - bfP;
      const weak = isWeakTo(state, m, a.kind) && !spentTrack(m, fx.weakHits ?? 1) ? 4 * (fx.weakHits ?? 1) * (1 - bfP) : 0;
      // (2026-12-04: Stigmata, Inferno, Pyre and Word of Unmaking had gone unplayed: damage over time and a lowered
      // guard are worth about what they add; Stop the Clock when its next action would strike someone.)
      const firstHits = (previewRoute(state, board, m)[0]?.strikes.length ?? 0) > 0;
      const support = fx.breakCurse ? ((m.intents ?? []).some((i) => i.ops?.length) ? 5 : 0) : fx.nail ? (m.hp !== null && !inTrap(m) ? 5 : 0)
        : fx.bleed ? (m.hp !== null && !m.bleed ? fx.bleed.n * fx.bleed.dmg * 0.8 : 0)
        : fx.pyre ? (m.hp !== null && !(m.pyre > 0) && toughnessOf(m) >= 2 ? 2 + toughnessOf(m) : 0)
        : fx.stopClock ? (firstHits ? 5 : 0)
        : fx.serpent ? (m.hp !== null && m.serpent !== state.round ? (mc.traits.includes('Demon') ? 6 : 3) : 0)
        : fx.toughDown || fx.immobile || fx.halve || fx.blind ? 2 : 0;
      // Several monsters at once (the Prime Werewolf's pack; 2026-12-06): finish one off (its dice and its Pack bonus
      // are gone with it), lean on the most worn-down one, and silver on the Prime also stops that round's Alpha’s Hide.
      // (One of the Long Dark's, killed in the dark, is back as the round ends: hardly worth the dice.)
      const wasted = m.darkOf && !m.returns && m.hp !== null && through >= m.hp && !litAt(state, board, m.pos);
      if (wasted) through *= 0.3;
      const crowd = !wasted && realMonsters(state).length > 1 && m.hp !== null && m.hp > 0
        ? (through >= m.hp ? 6 + MONSTER_BY_ID[m.kind].badge : 3 * Math.min(1, through / m.hp)) : 0;
      const hide = weak && m.silverRound !== state.round && mc.abilities.some((x) => x.name === 'Alpha’s Hide' && !m.disabled?.[x.name]) ? 3 : 0;
      // The Mare (2026-12-14): a blow from beside its rider that gets through (or Iron or Magic) throws it off.
      const wake = wakingBlow(m.kind, through > 0, weak) && wakes(board, pl, m) ? 8 : 0;   // Deep Sleep: weakness only
      // The Ankou (ankou.js): nothing wears him down, but a blow through (or Magic) makes the horses shy for a turn.
      // Only worth it to hold the cart where the team can reach it (a teammate within ANKOU_CLOSE_IN of it): shied from
      // afar, it never comes, and the linchpins are never pulled (2026-12-14: 0 wins of 30, the cart frozen far off).
      if (marks(m.kind)) {
        // (Walking distance to a space beside the cart: a cart that rose off the road, where no one can get beside it,
        // was held there all night; 2026-12-14.)
        const held = state.players.some((o) => !o.dead && !o.escaped && o.pos >= 0 && besideFree(o, m.pos).some((c) => distTo(c)[o.pos] >= 0 && distTo(c)[o.pos] <= ANKOU_CLOSE_IN));
        through = (through > 0 || a.kind === 'crystal') && !m.shy && !m.steady && !m.wheelOff && held ? 5 : 0;
      }
      const worth = through + weak + support + crowd + hide + wake;
      // (Nothing to show for it: not worth a die, however good they are at it. Playtest, 2026-12-28.)
      if (worth <= 0 && !off('BOT_IDLE')) continue;
      const score = worth - bfP * 4 - (a.limit === 'breaks' && through < 6 ? 3 : 0) + (a.stat && best0.has(a.stat.id) ? 0.25 : 0)
        - (fx.pull && !(m.hp !== null && through >= m.hp) && !off('BOT_PULL') ? spoils(pl, m) : 0);
      if (onlyKills && !(m.hp !== null && through >= m.hp)) continue;
      if (score > least && (!best || score > best.score)) best = { score, action };
    }
    return best?.action ?? null;
  }
  // A weakness hit that would change nothing: an interruption when it is interrupted already, or, with no health to wear
  // down (the Pontianak, the Jiangshi), a track with nothing left on it.
  function spentTrack(m, n) {
    if (off('BOT_IDLE')) return false;
    const next = (MONSTER_BY_ID[m.kind].weaknessTrack ?? []).find((w, i) => w.hits !== null && !(m.trackDone ?? []).includes(i));
    if (!next) return m.hp === null && faces(m);
    return !!m.mods?.interrupted && next.text === 'Interrupt this turn' && (m.weakHits ?? 0) + n >= next.hits;
  }
  // Dragging it to me would take it from teammates beside it, or off a trap of ours.
  function spoils(pl, m) {
    const mates = state.players.some((p) => p !== pl && !p.dead && !p.escaped && !p.dying && p.pos >= 0 && cellRange(g, p.pos, m.pos) <= RANGE.close);
    const trap = (state.hazards ?? []).some((h) => h.by === 'player' && !h.used && h.id !== 'flood' && catches(h, m) && cellRange(g, h.cell, m.pos) <= 3);
    return cellRange(g, pl.pos, m.pos) > RANGE.close && (mates || trap) ? 6 : 0;
  }
  // --- white dice and guarding (designer's playtest, 2026-12-28: they hoarded them, searched and fought with no guard, and
  // threw eight away in one turn) ---
  const WHITE_WALK = 4, SEARCH_BLOCK = 4;
  // A Defense slot free, and one they may use (Reckless and the Pishtaco's Sleeping Powder allow no Defense dice).
  const roomToGuard = (pl) => state.defSlots.length < state.maxDefense && pl.mindset !== 'reckless' && pl.drowsy !== state.round;
  const inHand = () => state.pool.map((d, n) => ({ ...d, n })).filter((d) => !d.spent && !state.slots.includes(d.n) && !state.defSlots.includes(d.n)).sort((a, b) => b.v - a.v);
  const canRollWhite = (pl) => pl.white > 0 && !state.deathsDoor && !state.encumbered && state.phase !== 'idle';
  // What Defense would hold with this die in it too.
  const blocks = (pl, d) => defenseValue({ ...pl, defense: [...(pl.defense ?? []), { ...state.pool[d.n] }] }, null, { state, board });
  // Badly hurt with a blow coming that Defense doesn't hold: the last die (nothing left after `act`, no white dice) guards.
  function guardFirst(pl, act = null) {
    if (off('BOT_LAST') || !roomToGuard(pl) || canRollWhite(pl)) return false;
    if (Math.max(0, ...Object.values(pl.injuries ?? {})) < 2) return false;
    const free = inHand(), left = act ? free.filter((d) => !(act.dice ?? [act.die]).includes(d.n)) : [];
    if (left.length || !free.length) return false;
    const need = threatOn(pl);
    return need > 0 && defenseValue(pl, null, { state, board }) < need && blocks(pl, free[0]) * 2 >= need;
  }
  // One more white die now: would most rolls land a blow worth having? (One is kept for the guard.)
  function whiteBlow(pl) {
    if (off('BOT_WHITEBLOW') || state.phase !== 'slotting' || !canRollWhite(pl) || playerHas(pl, 'impatient')) return false;
    if (pl.white <= (threatOn(pl) > defenseValue(pl, null, { state, board }) ? 2 : 1) || !state.monsters.some((m) => m.pos >= 0)) return false;
    const was = state.pool;
    let good = 0;
    try {
      for (let v = 1; v <= 6; v++) {
        state.pool = [...was, { kind: 'white', v }];
        if (bestAttack(pl, skillStatus(state, board, pl).filter((e) => e.status === 'now' && e.action && !e.manual && !wasted(e)), false, 1.5)) good++;
      }
    } finally { state.pool = was; }
    return good >= 3;
  }
  // About to search: an Attack Obol does up to 6. A white die to guard with (two rolls at most) when there are some to
  // spare or they are hurt; hurt, or leading a survivor, any die in hand.
  function searchGuard(pl) {
    if (!expert || off('BOT_SEARCHGUARD') || !roomToGuard(pl) || defenseValue(pl, null, { state, board }) >= SEARCH_BLOCK) return null;
    const hurt = Object.values(pl.injuries ?? {}).some((v) => v > 0) || (state.rescues ?? []).some((r) => r.status === 'following' && r.seat === pl.seat);
    const free = inHand().filter((d) => hurt || d.kind === 'white').sort((a, b) => a.v - b.v);
    const good = free.find((d) => blocks(pl, d) >= SEARCH_BLOCK), key = `${state.turn}:${state.cur}`;
    if (memo.searchRolls?.key !== key) memo.searchRolls = { key, n: 0 };
    if (!good && canRollWhite(pl) && (hurt || pl.white > 2) && memo.searchRolls.n < 2) { memo.searchRolls.n++; return { type: 'rollWhite', seat: state.cur }; }
    const d = good ?? free.at(-1);
    return d ? { type: 'slot', die: d.n, to: 'defense', seat: state.cur } : null;
  }
  // The team's lights, before anything else is spent (lights.js; designer, 2026-12-27). A light costs a die: only with
  // another left over for what it helps.
  function lightPlay(pl, ready) {
    const fxOf = (e) => (e.a ?? e.card?.abilities[e.ability])?.fx ?? {};
    const lights = ready.filter((e) => fxOf(e).light && fxOf(e).target !== 'monster');
    if (!lights.length) return null;
    const free = state.pool.filter((d, n) => !d.spent && !state.slots.includes(n) && !state.defSlots.includes(n)).length;
    const spare = (e) => free > (e.a?.dice ?? 1);
    // The same skill, aimed so that it lights `cell`, or null.
    const onto = (e, cell) => {
      const spec = fxOf(e).light;
      if (!picksSpace(fxOf(e))) return wouldLight(board, pl, spec, -1, cell) ? e.action : null;
      const t = lightTargets(board, pl, spec).find((o) => o.cell === cell) ?? lightTargets(board, pl, spec).find((o) => spec.place !== 'beam' && wouldLight(board, pl, spec, o.cell, cell));
      return t ? { ...e.action, target: { cell: t.cell } } : null;
    };
    const mates = state.players.filter((o) => o !== pl && !o.dead && !o.escaped && o.pos >= 0);
    // Kage-onna (kage.js): any room of her house, once there is someone to strike her when she is out.
    for (const m of state.monsters) {
      if (!inWall(m)) continue;
      const at = outCell(state, board, m);
      if (at < 0 || !(mates.some((o) => cellRange(g, o.pos, at) <= 6) || lights.some(spare))) continue;
      for (const e of lights) for (const c of roomsOf(board, m.house)) { const act = onto(e, c); if (act) return act; }
    }
    for (const m of realMonsters(state)) {
      const tough = toughnessOf(m);
      if (m.hp === null || m.hp <= 0 || tough === Infinity || tough <= 0 || m.pos < 0) continue;
      const mine = ready.some((e) => fxOf(e).dmg !== undefined && targetsFor(state, board, pl, e.a).some((t) => t.monster === m.id));
      const team = mine || mates.some((o) => cellRange(g, o.pos, m.pos) <= RANGE.mid);
      const card = MONSTER_BY_ID[m.kind];
      const weakened = (card.shadowBound || card.hag?.lit || (hidesBehind(m) && flanked(state, board, m.pos))) && (isUmbra(m) ? m.shadow !== 'lit' : !litAt(state, board, m.pos));   // the Shade, the Gloam, the Night Hag; the Hidebehind with someone on both sides
      for (const e of lights) {
        if (!spare(e) && !m.darkOf) continue;   // (one of the Long Dark's: only a kill in the light counts)
        const kind = fxOf(e).light.kind;
        const far = kind === 'flare' && !flareLit(state, board, m) && [pl, ...mates].some((o) => cellRange(g, o.pos, m.pos) > RANGE.mid && canSee(g, o.pos, m.pos)
          && o.inventory.equipment.some((it) => EQUIPMENT_BY_ID[it.id]?.abilities.some((a) => a.range === 'mid' && a.fx?.dmg !== undefined)));
        const beam = kind === 'beam' && team && !beamPierce(state, board, m);
        // (The Umbra, umbra.js: only a light new to it, and only with someone beside us to strike too.)
        const spent = isUmbra(m) && (knows(m, lightKey(kind)) || (!mine && team) || m.shadow === 'lit');
        if (!far && !beam && (!(weakened && team) || spent)) continue;
        const act = onto(e, m.pos);
        if (act) return act;
      }
    }
    // The Kerosene Lantern: set down with somewhere to search in its light.
    const lantern = !state.monsters.length && lights.find((e) => fxOf(e).light.kind === 'lantern');
    if (lantern && spare(lantern) && !lightOn(state, board, pl.pos, 'lantern')
      && g.cells.some((c, i) => c.marker === 'investigation' && !state.used.includes(i) && markerKnown(state, i, 'investigation') && wouldLight(board, pl, fxOf(lantern).light, -1, i))) return lantern.action;
    return null;
  }
  // ... and when a blow is coming (supportPlay): the torch between us and what must walk to strike, the candle against
  // Mental and Spiritual hits, the salt light on what teleports, the skull to draw it off someone worse hurt, and any
  // light at all for someone struck in the dark with a Defense die down.
  function shelterLight(pl, ready, routes, coming, fxOf) {
    const by = (kind) => ready.find((e) => fxOf(e).light?.kind === kind && !lightOn(state, board, pl.pos, kind));
    const beside = (seat) => { const o = state.players[seat]; return !!o && cellRange(g, o.pos, pl.pos) <= 1; };
    const struck = (test) => routes.some(({ m, route }) => route.some((a) => a.strikes.some((h) => h.seat !== undefined && test(a, h, m))));
    const torch = by('torch'), candle = by('candle'), salt = by('salt'), skull = by('skull');
    if (torch && struck((a, h) => a.steps.length && h.melee && beside(h.seat))) return torch.action;
    if (candle && struck((a, h) => (a.type === 'M' || a.type === 'S') && beside(h.seat))) return candle.action;
    if (salt && struck((a, h, m) => beside(h.seat) && (m.intents ?? []).some((i) => i.ops?.some((o) => o.op === 'teleport')))) return salt.action;
    const tiers = (o) => Object.values(o.injuries ?? {}).reduce((t, v) => t + v, 0);
    if (skull && !coming.length && Math.max(0, ...Object.values(pl.injuries ?? {})) < 2 && defenseValue(pl, null, { state, board }) > 0
      && struck((a, h) => h.melee && h.seat !== pl.seat && tiers(state.players[h.seat]) > tiers(pl))) return skull.action;
    if (coming.length && (pl.defense ?? []).length && !litAt(state, board, pl.pos)) {
      const any = by('lantern') ?? torch ?? candle ?? salt;
      if (any) return any.action;
    }
    return null;
  }
  // Support skills with no damage (designer, 2026-12-04: the bots never played them). From the monster's declared
  // route (monsterTurn.js previewRoute): a defense boost (Vigil, The Star, Pacifying Song, Barrier...) of the kind of
  // blow coming my way; Hex / Blind (its blow) or Bind / Toll / Uncork (when it must walk to strike) on a monster
  // about to strike someone; a Salt Circle at my feet when it's walking up to strike me in melee.
  function supportPlay(pl, ready) {
    const fxOf = (e) => (e.a ?? e.card.abilities[e.ability]).fx ?? {};
    const routes = state.monsters.map((m) => ({ m, route: previewRoute(state, board, m) }));
    const coming = routes.flatMap(({ route }) => route.filter((a) => a.strikes.some((h) => h.seat === pl.seat)).map((a) => a.type));
    if (coming.length && !(pl.bonusDefense ?? []).length) {
      const guard = ready.find((e) => { const b = fxOf(e).bonusDefense; return b && fxOf(e).target === 'self' && (!b.type || coming.includes(b.type)); });
      if (guard) return guard.action;
    }
    const lamp = shelterLight(pl, ready, routes, coming, fxOf);
    if (lamp) return lamp;
    // Cover (the Riot Shield): a teammate within reach with a blow coming and no guard yet.
    const cover = ready.find((e) => fxOf(e).target === 'ally' && fxOf(e).bonusDefense);
    if (cover) {
      const mate = targetsFor(state, board, pl, cover.a ?? cover.card.abilities[cover.ability])
        .map((o) => state.players[o.seat]).find((p) => p && p !== pl && !(p.bonusDefense ?? []).length
          && routes.some(({ route }) => route.some((a) => a.strikes.some((h) => h.seat === p.seat))));
      if (mate) return { ...cover.action, target: { seat: mate.seat } };
    }
    const meleeOnMe = routes.some(({ route }) => route.some((a) => a.strikes.some((h) => h.seat === pl.seat && h.melee)));
    // Light the Fingers (the Hand of Glory): unseen when it's coming to strike me up close.
    if (meleeOnMe) {
      const hide = ready.find((e) => fxOf(e).unseen);
      if (hide && pl.camoRound !== state.round) return hide.action;
    }
    // Firewall (the Pyre-Keeper's Torch): it has to walk up to me through the flames.
    if (routes.some(({ route }) => route.some((a) => a.steps.length && a.strikes.some((h) => h.seat === pl.seat && h.melee)))) {
      const wall = ready.find((e) => fxOf(e).firewall);
      if (wall) return wall.action;
    }
    for (const { m, route } of routes) {
      const strikes = route.filter((a) => a.strikes.length);
      if (!strikes.length) continue;
      const walks = strikes.some((a) => a.steps.length > 0);
      const e = ready.find((x) => {
        const fx = fxOf(x);
        return fx.target === 'monster' && fx.dmg === undefined && x.action.target?.monster === m.id
          && ((fx.diceDown && !m.mods?.diceDown) || (fx.capDie && !m.mods?.capDie) || (fx.moveDown && walks && !m.mods?.moveDown));
      });
      if (e) return e.action;
    }
    if (routes.some(({ route }) => route.some((a) => a.steps.length && a.strikes.some((h) => h.seat === pl.seat && h.melee)))) {
      const salt = ready.find((e) => fxOf(e).salt && !fxOf(e).target);
      if (salt) return salt.action;
    }
    return null;
  }
  // Luck (stats.js): the best attack a single ±1 on one free die would make possible, if it gets real damage
  // through (2+) or hits a weakness. Returns the 'luck' action, or null.
  function luckNudge(pl) {
    if (!expert || luckLeft(state, pl) <= 0) return null;
    const free = state.pool.map((d, n) => ({ v: d.v, n })).filter((d) => !state.pool[d.n].spent && !state.slots.includes(d.n) && !state.defSlots.includes(d.n));
    if (!free.length) return null;
    const combos = (k, from = 0) => (k === 0 ? [[]] : free.slice(from).flatMap((d, j) => combos(k - 1, from + j + 1).map((c) => [d, ...c])));
    let best = null;
    pl.inventory.equipment.forEach((it) => {
      (EQUIPMENT_BY_ID[it.id]?.abilities ?? []).forEach((a, k) => {
        if ((it.spent ?? []).includes(k) || !a.dice || !a.req || String(a.req).startsWith('2x')) return;
        const req = reqFor(state, pl, a);   // (the Sniper Shots: by Marksmanship)
        const fx = scaledFx(a.fx ?? {}, a, pl, state);
        if (fx.dmg === undefined) return;
        const target = targetsFor(state, board, pl, a).find((t) => t.monster !== undefined);
        const m = target && state.monsters.find((x) => x.id === target.monster);
        const mc = m && MONSTER_BY_ID[m.kind];
        if (!mc || (a.kind && mc.immune.includes(a.kind))) return;
        for (const c of combos(a.dice)) {
          if (checkRequirement(req, c.map((d) => d.v), {})) continue;   // already fine: nothing to nudge for
          for (const d of c) for (const dir of pl.quirks?.includes('jinxed') ? [-1] : [1, -1]) {   // (Jinxed: down only)
            const v = d.v + dir;
            if (v < 1 || v > 6) continue;
            const vals = c.map((x) => (x === d ? v : x.v));
            if (!checkRequirement(req, vals, {})) continue;
            const tough = fx.ignoreToughness ? 0 : Math.max(0, toughnessOf(m) - beamPierce(state, board, m));
            const through = tough === Infinity ? 0 : Math.max(0, rawDamage(fx, a, vals) - tough);
            const score = through + (isWeakTo(state, m, a.kind) ? 4 : 0);
            if (score >= 2 && (!best || score > best.score)) best = { score, action: { type: 'luck', die: d.n, dir, seat: state.cur } };
          }
        }
      });
    });
    return best?.action ?? null;
  }
  // How much damage the monster's declared actions could throw at this player.
  function threatOn(pl) {
    let sum = 0;
    for (const m of state.monsters) {
      const blows = [];
      if (!(m.danger ?? []).includes(pl.seat)) continue;
      for (const it of m.intents ?? []) for (const o of it.ops ?? []) {
        if (!o.dmg) continue;
        const d = (o.dmg.fixed ?? 0) + (o.dmg.dice ?? 0) * 4;
        blows.push(d);
      }
      // Defense wears down blow by blow, so it has to hold for every one coming at me (the worst of them, if not all are).
      const n = env.BOT_DEF_SUM === '0' ? 1 : Math.max(1, m.dangerTypes?.[pl.seat]?.length ?? 1);
      const mine = blows.sort((a, b) => b - a).slice(0, n).reduce((t, d) => t + d, 0);
      sum = env.BOT_DEF_SUM === '0' ? Math.max(sum, mine) : sum + mine;
    }
    return sum;
  }
  // Defense sized to the threat (white dice from reserve if short); keep a die
  // to attack with when beside the monster.
  function expertDefense(pl, free, adjacent) {
    const need = threatOn(pl);
    if (!need) return null;
    // The pool as it counts now (designer, 2026-12-08: light, fear, stat and the TOC's Fighting; combat.js defenseCalc).
    const have = defenseValue(pl, null, { state, board });
    if (have >= need) return null;
    const pick = free.filter((d) => !(sc6(pl) && d.v === 6) && d.n !== sealKeep(pl, free));
    if (off('BOT_WHITE')) {   // (as it was, for comparing)
      if (roomToGuard(pl) && pick.length > (adjacent ? 1 : 0)) return { type: 'slot', die: pick[0].n, to: 'defense', seat: state.cur };
      return pl.white > 0 && !state.deathsDoor && state.phase !== 'idle' ? { type: 'rollWhite', seat: state.cur } : null;
    }
    const more = canRollWhite(pl), roll = () => { memo.bracing = `${state.turn}:${state.cur}`; return { type: 'rollWhite', seat: state.cur }; };
    const mine = pick.length > (adjacent ? 1 : 0);
    if (pl.mindset === 'reckless' || pl.drowsy === state.round) return null;
    // A Defense slot free: the lowest die that holds, else the highest; first a white die, if a better roll is likely.
    if (roomToGuard(pl)) {
      if (!mine) return more ? roll() : null;
      const by = pick.map((d) => ({ d, b: blocks(pl, d) })).sort((a, b) => a.d.v - b.d.v);
      const holds = by.find((x) => x.b >= need), top = by.reduce((a, x) => (x.b >= a.b ? x : a));
      if (!holds && more && top.d.v <= 3) return roll();
      return { type: 'slot', die: (holds ?? top).d.n, to: 'defense', seat: state.cur };
    }
    // Full, and it doesn't hold: only a clearly better die is worth changing it for (one locked in stays).
    const low = state.defSlots.filter((n) => !(state.defLocked ?? []).includes(n) && !state.pool[n].spent).sort((a, b) => state.pool[a].v - state.pool[b].v)[0];
    if (low === undefined) return null;
    // (By what it would hold, not its pips: Doomed, a 6 counts 1.)
    const rest = state.defSlots.filter((n) => n !== low).map((n) => ({ ...state.pool[n] }));
    const swapped = mine ? Math.max(...pick.map((d) => defenseValue({ ...pl, defense: [...rest, { ...state.pool[d.n] }] }, null, { state, board }))) : 0;
    if (mine && swapped >= have + 2) return { type: 'slot', die: low, to: 'defense', seat: state.cur };
    return more && state.pool[low].v <= 2 ? roll() : null;
  }
  // The brews (brews.js): healing two tiers or more at once, a flask that finishes the monster, and with Obols to spare
  // whatever helps this very round. `keep`: how many Obols must be left after it (for heals). None while an Obol of
  // theirs is on its way to someone (an order).
  function brewPlay(pl, after, ready = []) {
    if (!expert || !pl.inventory.obolcraft.length || (pl.order?.kind === 'bring' && pl.order.obol !== undefined)) return null;
    const can = (id, keep = 0) => {
      const r = RECIPE_BY_ID[id];
      return !craftBlocked(state, pl, r, board) && pl.inventory.obolcraft.length - recipeFor(pl, r, state).cost.length >= keep;
    };
    const make = (id, more = {}) => ({ type: 'craft', recipe: id, ...more, seat: pl.seat });
    const tiers = (p) => Object.values(p.injuries ?? {}).reduce((a, v) => a + (v | 0), 0);
    if (can('panacea') && state.players.filter((p) => !p.dead && !p.dying && !p.escaped && cellRange(board.grid, p.pos, pl.pos) <= RANGE.close).reduce((a, p) => a + hurtTracks(p).length, 0) >= 3) return make('panacea');
    if (can('field-surgery')) {
      const t = brewTargets(state, board, pl, 'field-surgery').sort((a, b) => tiers(state.players[b.seat]) - tiers(state.players[a.seat]))[0];
      return make('field-surgery', { target: t.seat });
    }
    if (can('clairvoyance')) return make('clairvoyance');
    if (!after || !state.monsters.length) return null;
    const mon = (id) => state.monsters.find((m) => m.id === id);
    if (can('acid-flask')) {
      const ts = brewTargets(state, board, pl, 'acid-flask').map((t) => mon(t.monster)).sort((a, b) => a.hp - b.hp);
      if (ts[0].hp <= 2 || can('acid-flask', 3)) return make('acid-flask', { monster: ts[0].id });
    }
    const routes = state.monsters.map((m) => ({ m, acts: previewRoute(state, board, m).filter((a) => a.strikes.length) }));
    const coming = (p, type = null) => routes.some(({ acts }) => acts.some((a) => (!type || a.type === type) && a.strikes.some((h) => h.seat === p.seat)));
    if (can('quicksilver-snare', 1)) {
      const t = brewTargets(state, board, pl, 'quicksilver-snare').find((x) => routes.some(({ m, acts }) => m.id === x.monster && acts.length && acts.every((a) => a.steps.length && a.strikes.every((h) => h.melee))));
      if (t) return make('quicksilver-snare', { monster: t.monster });
    }
    for (const [id, type] of [['smelling-salts', 'M'], ['barkskin', null]]) {
      if (!can(id, 1)) continue;
      const t = brewTargets(state, board, pl, id).map((x) => state.players[x.seat]).filter((p) => coming(p, type) && !(p.bonusDefense ?? []).length).sort((a, b) => tiers(b) - tiers(a))[0];
      if (t) return make(id, { target: t.seat });
    }
    // Before a blow of my own that is ready now: an element it fears, or its toughness eaten away.
    const blow = ready.map((e) => ({ a: e.a ?? e.card.abilities?.[e.ability], m: mon(e.action.target?.monster) })).find((x) => x.m && x.m.hp !== null && x.a?.fx?.dmg !== undefined);
    if (blow) {
      const k = OIL_KINDS.find((x) => isWeakTo(state, blow.m, x) && !MONSTER_BY_ID[blow.m.kind].immune.includes(x));
      if (k && !pl.oil && !isWeakTo(state, blow.m, blow.a.kind) && can('weapon-oil', 1)) return make('weapon-oil', { target: pl.seat, element: k });
      if (!blow.a.fx.ignoreToughness && toughnessOf(blow.m) >= 2 && can('corrosive-vial', 1) && brewTargets(state, board, pl, 'corrosive-vial').some((t) => t.monster === blow.m.id)) return make('corrosive-vial', { monster: blow.m.id });
    }
    if (coming(pl) && !litAt(state, board, pl.pos) && can('lamp-oil', 3)) return make('lamp-oil');
    if (!pl.white && !state.deathsDoor && !state.encumbered && can('second-wind', 4)) return make('second-wind', { target: pl.seat, mode: 'white' });
    return null;
  }
  function craftHeal(pl) {
    const inj = pl.injuries ?? {};
    for (const r of RECIPES) {
      const heals = /reduce (\w+) injury/i.exec(r.text);
      if (heals && !(inj[{ Physical: 'P', Mental: 'M', Spiritual: 'S' }[heals[1]]] > 0)) continue;
      if (!heals && !/Equipment card/.test(r.text)) continue;
      // Expert: arm up with spare Obols (keep two for heals once the monster is out).
      if (expert && !heals && state.monsters.length && (pl.inventory.obolcraft.length < 5)) continue;
      if (!craftBlocked(state, pl, r)) return { type: 'craft', recipe: r.id, seat: pl.seat };
    }
    return null;
  }
  const named = new Set();
  // Where whoever is up means to go, for the screen (play/film.js: the plan before their turn): { cell, path, order,
  // monster }: the goal, the way there from where they stand (path[0]), or null when they can't get anywhere.
  function plan() {
    const pl = state.players[state.cur];
    if (!pl || pl.dead || pl.pos < 0) return null;
    const to = nearest(pl.pos, reachable(pl));
    if (!to) return null;
    const dist = distTo(to.c), path = [pl.pos], open = unlockedFn(state, board), ov = doorOverride(state);
    while (path.at(-1) !== to.c && path.length < 60) {
      const at = path.at(-1), { x, y } = g.coords(at);
      let best = -1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!g.inBounds(x + dx, y + dy) || !g.canStep(x, y, dx, dy, open, ov)) continue;
        const i = g.index(x + dx, y + dy);
        if (dist[i] >= 0 && dist[i] < dist[at] && (best < 0 || dist[i] < dist[best])) best = i;
      }
      if (best < 0) break;
      path.push(best);
    }
    return { cell: to.c, path, order: pl.order?.kind ?? null, monster: fighting ? state.monsters.find((m) => m.pos === to.c)?.kind ?? null : null };
  }
  // Is there anything to search round `cell` for this one, as far as the team knows (play/orders.js asks before giving the order)?
  const canSearch = (seat, cell) => {
    const pl = state.players[seat], near = (i) => inSearch(g, { cell }, i);
    return finds(pl, near).length > 0 || explore(pl).some((i) => near(i) && distTo(i)[pl.pos] > 0);
  };
  return { canSearch: (s, seat, cell) => { state = s; return canSearch(seat, cell); }, act: (s) => { state = s; return act(); }, plan: (s) => { state = s; return plan(); } };
}
