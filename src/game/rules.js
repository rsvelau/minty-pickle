// Game rules: the whole game as plain data, with no three.js, DOM or timing.
//
// - State is a JSON-serialisable object (newGame). It can be saved, sent over
//   the network or run on a server unchanged.
// - Players change it only through actions (applyAction), plain objects like
//   { type: 'roll', seat: 0 }. Actions carrying a `seat` that isn't the
//   current player are rejected, so a server can trust clients this way.
// - All randomness (dice, Obol draws, monster choices) comes from a seeded
//   generator stored in the state, so whoever applies an action (one host or
//   server) decides every roll, and a replay of the same actions from the
//   same seed gives the same game.
// - applyAction returns `events` describing what happened in order (steps,
//   pickups, rolls, midnight, monster moves...). The 3D view animates them;
//   the rules never wait for animation.
//
// The board is read through a small adapter (see board.js) over GridState,
// which is plain data too, so a server can rebuild it from the saved board.
import { CHARACTERS, CHARACTER_BY_ID, FAITH_DEFAULT } from './cards/characters.js';
import { MARKERS, streetMask, edgeKey, cellLabel, PATHS } from '../core/state.js';
import { gameDoorOverride, doorsAround } from './doors.js';
import { MONSTERS, spawnMonsters, monstersAct, farthestFromPlayers } from './monsters.js';
import { turnLimits, activeInjuries, applyDamage, sacrificeCarrier, killPlayer, dropCarried } from './combat.js';
import { answer as answerReaction } from './reactions.js';
import { lookAround, lookAtCells, teamLooks } from './sight.js';
import { speedMod, gradeIn, sightRange, obolDraw, evidenceSkill, luckLeft, luckPerGame } from './stats.js';
import { playerLit } from './light.js';
import { kageCheck } from './kage.js';
import { lightsTurnStart, lanternDraw, flareSteps } from './lights.js';
import { calc, termText } from './calc.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { objectiveLive, knownMonster } from './objectives/scripts.js';
import { routeTo } from './route.js';
import { vowError, giveVow } from './vows.js';
import { onSiteEnter, crossingBlocked, suffocate, relightHere, memorialPass, relightForObol, canRelightAtMemorial, destroyAnchor, escapeHere, holdRound, pickUpHere, itemLabel } from './objectives/verbs.js';
import { siteOf, siteLabel } from '../core/sites.js';
import { craft } from './obolcraft.js';
import { playerHas } from './cards/quirks.js';
import { giveOrder, setControl, endOrder } from './orders.js';
import { setupQuirks, endTurnQuirks, roundEndQuirks, markKeepsake, isKeepsake } from './quirkRules.js';
import { nightTurn, crateAt, takeFromCrate, dropCrate, crateDue } from './carePackage.js';
import { travelOptions, afterTravel, isTravelEnd, hide, comeOut, board_ as boardTruck, leftTruck, truckDue, driveOptions, driveStep, wreckTruck, TRUCK_DRIVE } from './travel.js';
import { refreshThreat, onPlayerEnters, setupVictims, boltNow } from './monsterTurn.js';
import { scriptedDie } from './script.js';
import { setupTutorialNight, throwBreaker, breakerLive, tutorialAfter } from './tutorialNight.js';
import { syncPonds } from './pond.js';
import { setupMystery, evidenceObol, revealEvidence, attackObol, nameMonster, revealMonster, keepMark } from './mystery.js';
import { summonMinion } from './minions.js';
import { syncRescues, passSurvivor, stashSurvivor, towSlow, cantInvestigate, startTurnRescues, endTurnRescues } from './rescue.js';
import { setupDecks, dealPlayDeck, dealEventDeck, drawEquipment, drawCard, eventCard, isMindset, noteFound } from './decks.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { kappaBeside, mirrors, bow } from './kappa.js';
import { scatterError, scatter } from './duppy.js';
import { setupToc, offerCount, dealQualities } from './toc.js';
import { setupTocSkills, ping, sanctify, pillar, takeSanctified, arcaneStart, crateSpots, arcaneSpec } from './tocSkills.js';
import { shedWeight, wardError, hangStone } from './hag.js';
import { drinkError, drink } from './hidebehind.js';
import { breakerError, resetBreaker } from './snuffer.js';
import { calmable, calmNeed, calm, daughterStep, homeCheck } from './erlking.js';
import { coinError, coinNeed, feedCoin } from './nachzehrer.js';
import { syncKelpie, pullable, kelpieHolding, release, lureOf, drowning, breathOut } from './kelpie.js';
import { useEquipment, banishMonster, armMonster, achieveObjective, discardForWeakness, strikeMonster, settlePendingObjective, finishOpen, FINISH_AFTER, winNight } from './equipmentPlay.js';
import { pinError, theCoach, theDriver } from './deathCoach.js';
import { cartBeside, pullPin, ankouOf } from './ankou.js';
import { golemBeside, eraseError, erase, emetOf, underClay } from './golem.js';
import { pickUpGear, fixError, fix } from './gremlin.js';
import { lookError, look, lead, lurking } from './aswang.js';
import { burnError, burn, pishtacoIn, renderOf } from './pishtaco.js';
import { shutError, shut } from './sluagh.js';
import { cuttable, cutError, cut, severWound, yakshaIn } from './yaksha.js';
import { answerError, setAnswer } from './kuchisake.js';
import { sealTarget, sealOf, sealWhere, sealIt, objectiveCells, facingSide } from './facing.js';
import { EVENT_CATEGORIES, EVENT_BY_ID } from './cards/events.js';
import { useSynergy, setupSynergies, turnStart, moveTerms, roundEnd, afterMonsters, ambushAtLair, crateAtMidnight } from './synergies.js';
import { hurtMonster, holyHit } from './equipmentPlay.js';
import {
  resolveEvent, answerEvent, runQueue, doorOverride, startOfTurn, keyTouched, playerStepCost, playerEnters, summon, thicket,
} from './eventPlay.js';

// 2: card decks (state.decks; Equipment and Event Obols draw cards).
// 3: equipment in play (monster health/toughness/weakness track, 'use').
// 4: Mindsets in the Event deck; objectives decide the win.
// 5: Events in play (choices, hazards, doors, the clock moving, survivors).
// 6: Character stats (players carry a character; config.stats).
// 7: The game carries its players' characters (state.characters), so it loads after one leaves the roster.
// 8: Clue places (cluePlaces.js): a fitting card is dealt first, and a found card's picture may show elsewhere
//    (mystery.found[].shown). Saves from before load as they were (no `shown`: the picture is where it was found).
// 9: The light-source Equipment lights the board (lights.js; state.lights) instead of changing dice.
// 10: Wandering Lights lies on deep water, over up to 3 spaces nobody can enter (pond.js; mystery.found[].pond).
// 11: Roots Grown Overnight covers its space like Overgrown Brambles (mystery.js; a Hazard with `roots`).
export const RULES_VERSION = 11;

// Bring a saved state from an older version up to date (saveFormat.readSave
// calls this). One step per version.
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
export function migrateState(state) {
  let v = Number.isInteger(state.version) ? state.version : 1;
  if (v < 2) {
    // Decks didn't exist: build them, leaving out equipment already held.
    state.config.deckCounts ??= {};
    const owned = state.players.flatMap((p) => p.inventory.equipment.map((e) => e.id).filter(Boolean));
    setupDecks(state, randInt, owned);
    v = 2;
  }
  if (v < 3) {
    for (const m of state.monsters ?? []) if (m.hp === undefined) armMonster(m);
    state.global ??= null;
    v = 3;
  }
  if (v < 4) {
    // Mindsets join what's left of the Event deck.
    const have = new Set([...state.decks.events, ...state.decks.eventDiscard]);
    state.decks.events.push(...['reckless', 'rushed', 'meticulous', 'protective', 'curious', 'mighty']
      .filter((id) => !have.has(id) && state.config.deckCounts?.[`mindsets:${id}`] !== 0));
    for (let i = state.decks.events.length - 1; i > 0; i--) { const j = randInt(state, i + 1); [state.decks.events[i], state.decks.events[j]] = [state.decks.events[j], state.decks.events[i]]; }
    state.objectiveDone ??= false;
    v = 4;
  }
  if (v < 5) {
    Object.assign(state, { hazards: [], doors: {}, lockdown: null, allDoorsOpen: false, clockShift: 0, survivors: { live: 0, die: 0 },
      exposed: {}, flags: {}, pendingEvent: null, eventQueue: [], ...pick(state, ['hazards', 'doors', 'survivors']) });
    state.midnightDone = isMidnight(state);
    v = 5;
  }
  if (v < 6) {
    // Characters: whoever's name is a character's plays as them, but a game saved before stats keeps
    // playing the way it was started (everyone B).
    for (const p of state.players) p.character ??= CHARACTERS.find((c) => c.name.toLowerCase() === String(p.name ?? '').toLowerCase())?.id ?? null;
    state.config.stats = false;
    v = 6;
  }
  if (v < 7) {
    state.characters ??= {};
    for (const p of state.players) if (p.character && CHARACTER_BY_ID[p.character]) state.characters[p.character] ??= JSON.parse(JSON.stringify(CHARACTER_BY_ID[p.character]));
    v = 7;
  }
  if (v < 8) v = 8;   // nothing to change: a find without `shown` shows where it was found
  if (v < 11) v = 11; // nor here: a find without `pond` shuts no space, and roots found before this are only to be seen
  // Saved before the traps left the Event deck (2026-12-03): they join the Equipment deck instead.
  if (state.decks) {
    const traps = ['coil-of-razor-wire', 'rusty-bear-trap', 'deadfall-trap', 'bonfire', 'summoning-circle'];
    const had = traps.filter((id) => (state.decks.events ?? []).includes(id) || (state.decks.eventDiscard ?? []).includes(id));
    if (had.length) {
      state.decks.events = state.decks.events.filter((id) => !traps.includes(id));
      if (state.decks.eventDiscard) state.decks.eventDiscard = state.decks.eventDiscard.filter((id) => !traps.includes(id));
      state.decks.equipment = [...had.filter((id) => !(state.decks.equipment ?? []).includes(id)), ...(state.decks.equipment ?? [])];
    }
  }
  // The Lost Child is out of the game (2026-12-24): out of a saved deck too.
  if (state.decks?.events) state.decks.events = state.decks.events.filter((id) => !EVENT_BY_ID[id]?.off);
  // Saved before markers hid until seen (sight.js): nothing was recorded as seen, so keep showing them all.
  if (state.seenMarkers === undefined && state.markerSight === undefined) state.markerSight = false;
  if (v < 9) v = 9;
  // Faith (2026-12-03): a character saved before it existed is D in it.
  for (const c of Object.values(state.characters ?? {})) if (c?.stats && !c.stats.faith) c.stats.faith = FAITH_DEFAULT;
  realignEvidence(state);
  state.version = v;
  return state;
}

// The evidence realignment (2026-12-17, cards/evidence.js): a hunt saved under the old evidence takes its monster's
// current cards in the same places, so what was found stays found, under its new name.
export function realignEvidence(state) {
  const m = state.mystery;
  const ev = MONSTER_BY_ID[m?.monster]?.evidence;
  if (!ev || !Array.isArray(m.deck)) return;
  const fits = m.deck.every((c) => (c.kind === 'lair' ? c.code === ev.lair : ev.observations.includes(c.code)));
  if (fits) return;
  const rename = { observation: {}, lair: {} };
  // A card still on the monster stays as it is; only the others change (the Ushi-Oni's one swap, 2026-12-29).
  const fresh = ev.observations.filter((o) => !m.deck.some((c) => c.kind === 'observation' && c.code === o));
  m.deck = m.deck.map((c) => {
    const code = c.kind === 'lair' ? ev.lair : ev.observations.includes(c.code) ? c.code : fresh.shift();
    rename[c.kind][c.code] = code;
    return { ...c, code };
  });
  for (const f of m.found ?? []) if (rename[f.kind]?.[f.code]) f.code = rename[f.kind][f.code];
}

// Seats: name and colour (also used by the 3D figures).
export const SEATS = [
  { name: 'P1', colour: '#18b7a6' },
  { name: 'P2', colour: '#e0407e' },
  { name: 'P3', colour: '#f0b52a' },
  { name: 'P4', colour: '#7a54e8' },
];

// Game configuration: the adjustable mechanics (Game settings in the UI).
// - players: 1 (solo) to 4.
// - Dice: everyone starts with `startBlack` black dice (renew each turn) and
//   `moveSlots` movement slots. Light (a cell lit at least `litThreshold`,
//   0..1, or a Pillar of Light; light.js) is read where the player stands at
//   the moment a rule uses it (designer, 2026-12-08): `litMoveBonus` steps,
//   once a turn, committing Movement dice while lit; `litDefenseBonus` on the
//   Defense pool of a hit that lands on a lit cell (a die slotted).
// - Clock: each turn (every player moving once) is `turnMinutes`; midnight
//   comes after `turnsToMidnight` turns (11:15 PM with the defaults). Objective
//   markers stay hidden until midnight.
// - Markers: `stopAtMarkers` stops the runner on every marker to choose a
//   way on; `askInvestigate` asks "Investigate?" on Investigation spaces.
// - movement: 'quick' runs the pawn on its own until a fork, a marker or the
//   end of its moves; 'tactical' asks for a direction at every step.
// - Obols: the bag investigators draw from, by type.
// - monster: 'mystery' (a secret monster from `monsterPool`, found out through
//   evidence; see mystery.js), 'stalker' (the test monster) or 'none'.
// - monsterPool: which premade set the mystery monster is drawn from.
export const MOVEMENTS = ['tap', 'quick', 'tactical'];
export const DEFAULT_CONFIG = Object.freeze({
  players: 4,
  startBlack: 2,
  moveSlots: 2,
  litThreshold: 0.5,
  litMoveBonus: 2,       // light: + steps once a turn (designer, 2026-12-08; docs/MOVEMENT_DEFENSE_SPEC.md §5)
  litDefenseBonus: 2,    // light: + Defense on a lit cell when the hit lands, with a die slotted (§6.2)
  turnMinutes: 5,
  // The evening: 9 rounds (designer, 2026-12-23; 12 before: by the end there was nothing left to do). Each search finds
  // more, so a team still reaches midnight about as strong (docs/PACE.md step 5).
  turnsToMidnight: 9,
  searchDie: 1,          // white dice each Investigation gives, besides its Obol
  equipmentFind: 2,      // Equipment cards an Equipment Obol found by investigating brings
  stopAtMarkers: true,
  askInvestigate: true,
  movement: 'tap',       // 'tap' (pick a space, walk there; the dice slot themselves), 'quick' or 'tactical' (rules: MOVEMENTS)
  stance: 'balanced',    // Tap to go: how the dice slot themselves (game/autoDice.js); the screen only, never the rules
  markerLayout: 'default', // New game → Markers: 'default' (the map's own) or 'random' (a layout seed; core/markerLayout.js)
  obols: Object.freeze({ attack: 7, event: 7, equipment: 7, evidence: 7 }),
  monster: 'mystery',
  monsterPool: 'all',
  defenseSlots: 1,       // Defense slots: 1, +1 per 2 black dice past 2 (combat.js defenseSlotCalc); more here adds
  monsterStars: 0,       // difficulty: the secret monster has these stars (1–5); 0: any
  monsterPick: 'random', // or a monster id: always fight that one (testing)
  deckCounts: Object.freeze({}), // cards in the game: changes from 1 copy each (decks.js)
  seatCharacters: null,  // New game → who plays each seat (character ids); null: the models' manifest order
  tocCharacters: null,   // New game → who sits in the TOC (game/toc.js): character ids
  luck: true,            // Luck: each investigator may nudge a die ±1 a few times a game (their rating: stats.js)
  stats: true,           // Character stats change badged numbers and mat rules (false: everyone plays as grade B)
  scouting: true,        // a Scouting phase before the first turn (newGame with setup.scout)
  bots: 3,               // how many of the seats bots play (the last ones: play/bots.js, game/bot.js)
  // Following the bots (play/botWatch.js; the screen only, never the rules):
  botAsks: true,         // companions ask you before the big moments (play/bots.js: asksYou)
  botReceipts: false,     // a card per bot turn: dice, route, what it gained (until the next round)
  botFly: false,          // gains fly from the pawn to its investigator's chip
  teamStrip: false,       // everyone's Obols, cards and injuries always on screen
  roundSummary: true,    // when your turn comes: what everyone else did since your last
  botTrails: true,       // a fading trail of where each bot just walked
  playDeck: 50,          // the Equipment cards a game deals from the pool (decks.js dealPlayDeck); 0 = the whole pool
  eventDeck: 40,         // the Event cards (Mindsets included) a game deals (decks.js dealEventDeck); 0 = every card
  monsterRoute: true,    // the monster's declared route and where it strikes, on the board (play/monsterRoute.js)
  botSpeed: 'fast',      // 'fast' | 'normal' | 'watch' (waits for every animation)
});
export const defaultConfig = () => ({ ...DEFAULT_CONFIG, obols: { ...DEFAULT_CONFIG.obols }, deckCounts: {} });

// Obols: coins drawn at random when investigating.
// Colours match the damage types: Attack = Physical red, Event = Mental
// blue, Equipment = Spiritual green; Evidence is yellow.
export const OBOLS = {
  attack: { label: 'Attack', note: 'bloody red; split into Sluggish, Normal, Savage and Devastating by the monster’s strength (attackTiers.js)', colour: '#d42a2a', theme: 'P' },
  event: { label: 'Event', note: 'misty blue', colour: '#3a7ae0', theme: 'M' },
  equipment: { label: 'Equipment', note: 'shiny green', colour: '#2fb04a', theme: 'S' },
  evidence: { label: 'Evidence', note: 'glowing yellow', colour: '#e0b020' },
};
export const OBOL_TYPES = Object.keys(OBOLS);
export const obolCounts = (pl) => Object.fromEntries(
  OBOL_TYPES.map((t) => [t, pl?.inventory?.obolcraft.filter((o) => o.type === t).length ?? 0]));
export const INVENTORY_TABS = {
  equipment: { label: 'Equipment', empty: 'No equipment yet. Anything you find to use will be kept here.' },
  obolcraft: { label: 'Alchemy', empty: 'No Obols yet. Investigate to find them.' },
  injuries: { label: 'Injuries', empty: '' },
};

export const MIDNIGHT = 24 * 60;
// "11:05 PM", "12:00 AM".
export function formatClock(min) {
  const h24 = Math.floor(min / 60) % 24, mm = min % 60;
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}
export const startMinutes = (state) => MIDNIGHT - state.config.turnMinutes * state.config.turnsToMidnight;
// The turn the clock shows: the round, moved by cards (Police Patrol, the
// Enigmatic Hourglass...). The clock stops at midnight: after it, the fight
// happens outside time.
export const clockTurn = (state) => state.round + (state.clockShift ?? 0);
export const clockMinutes = (state) => Math.min(MIDNIGHT, startMinutes(state) + (clockTurn(state) - 1) * state.config.turnMinutes);
export const isMidnight = (state) => clockTurn(state) > state.config.turnsToMidnight;

// --- randomness ----------------------------------------------------------------
// mulberry32: small, fast, good enough for dice; the state is one uint32.
export function random(state) {
  let t = (state.rng = (state.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (state, n) => Math.floor(random(state) * n);
// Death's touch (the Ankou's linchpins): '2 dice', 'die + 1', or a number.
const rollTouch = (state, spec) => {
  const m = /^(\d+)?\s*(dice|die)?\s*(?:\+\s*(\d+))?$/.exec(String(spec).trim());
  if (!m) return 0;
  const dice = m[2] ? Number(m[1] ?? 1) : 0;
  let t = m[2] ? Number(m[3] ?? 0) : Number(m[1] ?? 0);
  for (let k = 0; k < dice; k++) t += 1 + randInt(state, 6);
  return t;
};
const d6 = (state) => 1 + randInt(state, 6);

// --- directions --------------------------------------------------------------------
export const DIRS = [[0, -1, 'north', 1], [1, 0, 'east', 2], [0, 1, 'south', 4], [-1, 0, 'west', 8]];

// --- Home Base (docs/HOME_BASE_SPEC.md, docs/FIELD_GEAR_SPEC.md) ---------------------------------------------------
// setup.home (absent: every rule as without a home): { gear: [{ character, id, quality, key, curse? }] }, the loadout:
// one Armory piece per hunter (a TOC member's stays home). state.home = { found: [{ id, quality }], loadout: [keys] }.
// A Cursed piece gives its holder a quirk while they carry it (its id: `curse`), for this game only.
function setupHome(state, home) {
  if (!home || typeof home !== 'object') return;
  state.home = { found: [], loadout: [] };
  // Home Base synergies sent with the hunt (home/base.js huntSynergies; synergies.js homeSyn).
  if (home.synergies && typeof home.synergies === 'object') state.home.synergies = { ...home.synergies };
  for (const g of loadoutOf(state, home)) {
    const ch = state.characters[g.character];
    if (g.curse && ch && !(ch.quirks ?? []).some((q) => q.id === g.curse)) ch.quirks = [...(ch.quirks ?? []), { id: g.curse, from: 'curse' }];
  }
}
// An Operation's next night (game/operation.js; docs/OPERATIONS.md): setup.carry = { [character id]: { equipment,
// obolcraft } }, what each hunter still held when the last night ended, in their hands again from the start. An Armory
// piece among them keeps its loadout key (it comes home at the Operation's end) and its curse (the quirk, as setupHome).
function carryCurses(state, carry) {
  if (!carry || typeof carry !== 'object') return;
  for (const pl of state.players) {
    const ch = pl.character && state.characters[pl.character];
    for (const it of (pl.character && carry[pl.character]?.equipment) || []) {
      if (it?.curse && ch && !(ch.quirks ?? []).some((q) => q.id === it.curse)) ch.quirks = [...(ch.quirks ?? []), { id: it.curse, from: 'curse' }];
    }
  }
}
function carryInventory(state, carry) {
  if (!carry || typeof carry !== 'object') return;
  for (const pl of state.players) {
    const c = pl.character && carry[pl.character];
    if (!c) continue;
    for (const it of Array.isArray(c.equipment) ? c.equipment : []) {
      if (!it || !EQUIPMENT_BY_ID[it.id]) continue;
      pl.inventory.equipment.push(JSON.parse(JSON.stringify(it)));
      if (it.loadout && state.home) state.home.loadout.push(String(it.loadout));
    }
    for (const o of Array.isArray(c.obolcraft) ? c.obolcraft : []) if (o && typeof o.type === 'string') pl.inventory.obolcraft.push({ ...o });
  }
}
const loadoutOf = (state, home) => (Array.isArray(home?.gear) ? home.gear : [])
  .filter((g) => g && EQUIPMENT_BY_ID[g.id] && state.players.some((p) => p.character && p.character === g.character))
  .filter((g, k, all) => all.findIndex((x) => x.character === g.character) === k);   // one piece each
function giveLoadout(state, home) {
  if (!state.home) return;
  for (const g of loadoutOf(state, home)) {
    const pl = state.players.find((p) => p.character === g.character);
    const q = Math.max(0, Math.min(2, g.quality | 0));
    const card = EQUIPMENT_BY_ID[g.id];
    pl.inventory.equipment.push({ id: g.id, label: `${card.name}${q ? ` +${q}` : ''}`, from: 'Armory', loadout: String(g.key ?? g.id), ...(q ? { quality: q } : {}) });
    state.home.loadout.push(String(g.key ?? g.id));
  }
}

// --- new game ---------------------------------------------------------------------
// setup: { config, startMode: 'standard' | 'midnight', seed, followStreets }
// Injuries a player starts with (carried from their last game): tiers 0 to Death's Door.
const startInjuries = (inj) => Object.fromEntries(['P', 'M', 'S'].map((t) => [t, Math.max(0, Math.min(3, inj?.[t] | 0))]));
export function newGame(board, setup = {}) {
  const seed = (setup.seed ?? Date.now()) >>> 0;
  // A character by id: the setup's own copy (a replay brings the game's characters), else the lookup.
  const charOf = (id) => (id ? setup.characterData?.[id] ?? CHARACTER_BY_ID[id] ?? null : null);
  const config = structuredClone({ ...defaultConfig(), ...(setup.config ?? {}) });
  config.players = Math.max(1, Math.min(4, config.players | 0 || 4));
  syncPonds(board, null);   // (the last night's deep water is gone)
  const start = board.startCell();
  const state = {
    version: RULES_VERSION,
    gameId: typeof setup.gameId === 'string' ? setup.gameId : null,   // the profile's game (game/profile.js)
    config,
    startMode: setup.startMode === 'midnight' ? 'midnight' : 'standard',
    followStreets: setup.followStreets ?? true,
    rng: seed,
    players: SEATS.slice(0, config.players).map((s, seat) => ({
      seat, name: String(setup.names?.[seat] || s.name).slice(0, 60), colour: s.colour,   // the character's name (Mikey...), else P1
      character: charOf(setup.characters?.[seat]) ? setup.characters[seat] : null,   // who they play (cards/characters.js), or none: grade B in everything
      bot: seat >= config.players - Math.max(0, Math.min(config.players - 1, config.bots | 0)),   // played by a bot (at least one seat is yours)
      pos: start, prev: -1,
      white: 0,                                 // white dice in reserve (unrolled)
      injuries: startInjuries(setup.injuries?.[seat]),   // tiers per track (combat.js); a campaign carries them in (game/roster.js)
      defense: [],                              // defense dice committed this turn
      dead: false,
      inventory: { equipment: [], obolcraft: [] },
    })),
    cur: 0,
    phase: start >= 0 ? 'idle' : 'nostart',   // idle | slotting | moving | choosing | asking | nostart
    steps: 0,
    roll: 0,
    options: [],
    turn: 0,
    round: 1,
    keys: 0,                // key groups picked up by anyone (bitmask)
    blackCount: config.startBlack,
    pool: [], slots: [], maxSlots: config.moveSlots, lit: false,
    defSlots: [], maxDefense: 1,
    ask: null,
    bag: OBOL_TYPES.flatMap((t) => Array(Math.max(0, config.obols[t] | 0)).fill(t)),
    used: [],               // marker cells used up (cell indices)
    stopAt: -1,
    stopReason: '',
    monsters: [],
    mystery: null,          // the secret monster and its evidence (mystery.js)
    npcs: [],               // townspeople a monster preys on (the Adze's victims)
    global: null,           // the Global event in effect: { id, since }
    // Events in play (eventPlay.js)
    hazards: [], doors: {}, lockdown: null, allDoorsOpen: false, clockShift: 0,
    survivors: { live: 0, die: 0 }, exposed: {}, flags: {}, pendingEvent: null, eventQueue: [], midnightDone: false,
    log: [],
  };
  // The players' characters, carried with the game (a save loads even after one has left the roster).
  state.characters = {};
  for (const p of state.players) if (p.character) state.characters[p.character] = JSON.parse(JSON.stringify(charOf(p.character)));
  // The TOC (toc.js): who sits in the van, and the best grade in each stat.
  setupToc(state, setup, charOf);
  // The replay record (game/replay.js): the setup as given (its seed and characters pinned) and, appended by
  // applyAction, every action asked for. Never sent to players (publicState): the seed would give the game away.
  state.replay = { rulesVersion: RULES_VERSION, setup: { ...JSON.parse(JSON.stringify(setup)), seed, characterData: JSON.parse(JSON.stringify(state.characters)) }, actions: [] };
  setupHome(state, setup.home);   // Home Base (docs/HOME_BASE_SPEC.md): the found-card record, curses carried
  carryCurses(state, setup.carry);   // an Operation's night: the curses of the pieces carried in
  setupQuirks(state, log);   // quirks (quirkRules.js): who has which, and the injuries some start with
  if (state.startMode === 'midnight') { state.round = config.turnsToMidnight + 1; state.midnightDone = true; state.midnightRound = state.round; }
  setupTocSkills(state);   // the TOC's Ping (recharging from the start), Sanctify and Pillar uses
  setupDecks(state, randInt);
  giveLoadout(state, setup.home);   // the Armory's gear, in the hunters' hands from the start
  carryInventory(state, setup.carry);   // an Operation's night: what they held at the end of the last one
  const events = [{ type: 'start' }];
  if (start >= 0) {
    if (config.monster === 'mystery') {
      setupMystery(state, board, {
        random, randInt,
        farthestCell: () => farthestFromPlayers({ state, board, random: () => random(state) }),
      });
    }
    dealPlayDeck(state, randInt);   // the monster is chosen: deal the play deck (decks.js)
    dealEventDeck(state, randInt);  // and the Event play deck: 10% Globals, 10% Mindsets, 80% the rest
    setupTutorialNight(state, setup, { log });   // the tutorial (tutorialNight.js): the dark, the stacked decks
    setupSynergies(state, board, { state, log, label, randInt }, events);   // Profiler, the Dossier, Home Base's gifts
    if (state.toc) {
      const gives = Object.entries(state.toc.grades).filter(([, g]) => g).map(([st, g]) => `${st[0].toUpperCase()}${st.slice(1)} ${g}`);
      const names = state.toc.members.map((id) => state.characters[id]?.name ?? id);
      log(state, `The TOC${names.length ? ` (${names.join(', ')})` : ''} is in the van: ${gives.length ? gives.join(', ') : 'nothing at B or better'}.`);
    }
    log(state, (state.startMode === 'midnight' ? 'Midnight. The town is waiting, and the objectives are out. ' : '') +
      `${config.players === 1 ? 'Playing solo: P1 is' : `${config.players} players`} ready on the Start space ` +
      `(${label(board, start)}), in the van's headlights: starting light ${Math.round(board.light[start] * 100)}%. ` +
      `${who(state)} rolls first.`);
    enter(state, board, start, events);
    state.ask = null;
    state.stopAt = -1;
    if (isMidnight(state)) {
      revealMonster(state, board, mysteryCtx(state), events);
      spawnMonsters(state, board, events, random, log);
    }
    if (setup.scout && config.scouting !== false) startScouting(state, events);
  }
  // Markers in sight (sight.js): the team starts knowing only what they can see from the start.
  state.seenMarkers = [];
  state.seenCells = [];   // ...and the spaces they have seen (the map)
  // The TOC's Arcane (tocSkills.js): Black Dice markers known from the start.
  const known = arcaneStart(state, board, start);
  if (known.length) {
    log(state, `The TOC knows where ${known.length === 1 ? 'a Black Dice marker is' : `${known.length} Black Dice markers are`}: ${known.map((i) => label(board, i)).join(', ')}.`);
    events.push({ type: 'sighted', seat: null, cells: known });
  }
  const seen = teamLooks(state, board);
  if (seen.length) events.push({ type: 'sighted', seat: null, cells: seen });
  return { state, events };
}

// --- Scouting ------------------------------------------------------------------------
// Before the first turn: someone left what they could gather at the edge of
// town (who, and how it went, is the SCOUTING_STORY for the monster's stars). Players + the TOC's Speed bonus Equipment
// cards are drawn and shown face up; the players take turns, in seat order,
// each taking one (the 'scout' action, { card: index into the offer }). Once
// everyone has chosen, what's left is shuffled back into the deck and the
// first turn begins.
//   state.scouting = { offer: [card ids], order: [seats], at: index into order, took: { seat: id } }
// What the investigators find depends on how deadly the night's monster is
// (its card's stars, 1-5): the Scouting screen tells this story.
export const SCOUTING_STORY = {
  1: 'Whoever called us must have left these supplies here. Help is always appreciated.',
  2: 'Somebody must have been leaving in a hurry. These supplies must have been slowing them down.',
  3: 'A scouting team was deployed here earlier tonight. Unfortunately, this is all they could find before things got too hot.',
  4: 'This equipment was paid for in blood. Some of the scouts didn’t make it back.',
  5: 'It was a slaughter. The scouts were torn apart before they even knew they were in danger. The equipment had to be exfiltrated by remote arcane manipulation.',
};
// The night's monster's stars: the mystery monster's card (or the one picked); 1 without one.
function nightStars(state) {
  const id = state.mystery?.monster ?? (MONSTER_BY_ID[state.config.monster] ? state.config.monster : null);
  return Math.max(1, Math.min(5, MONSTER_BY_ID[id]?.stars ?? 1));
}
function startScouting(state, events) {
  const offer = [];
  // The players' number, plus the TOC's Speed bonus (toc.js; designer, 2026-12-05: no TOC, players + 0).
  for (let k = 0, n = state.tutorial ? 2 : offerCount(state); k < n; k++) {   // (the tutorial: its two cards)
    const id = drawCard(state, 'equipment');
    if (id) offer.push(id);
  }
  if (!offer.length) return;
  const stars = nightStars(state);
  state.scouting = { offer, order: state.players.map((p) => p.seat), at: 0, took: {}, stars, story: SCOUTING_STORY[stars] };
  // The TOC's Engineering (toc.js): the cards' quality (+1 / +2), best first (parallel to offer).
  const quality = dealQualities(state, offer.length);
  if (quality.some(Boolean)) state.scouting.quality = quality;
  state.phase = 'scouting';
  state.cur = state.scouting.order[0];
  log(state, `Scouting: ${offer.length} item${offer.length === 1 ? '' : 's'} at the edge of town. ${SCOUTING_STORY[stars]} ` +
    `${state.players.length === 1 ? `${who(state)} takes one` : `Each investigator takes one, ${who(state)} first`}.`);
  events.push({ type: 'scouting', offer: [...offer] });
}
function scout(state, action, events) {
  const sc = state.scouting;
  const pl = state.players[sc.order[sc.at]];
  const k = action.card | 0;
  const id = sc.offer[k];
  if (!id) return 'choose one of the cards';
  const card = EQUIPMENT_BY_ID[id];
  sc.offer.splice(k, 1);
  const q = sc.quality?.splice(k, 1)[0] ?? 0;
  const name = `${card?.name ?? id}${q ? ` +${q}` : ''}`;
  pl.inventory.equipment.push(noteFound(state, { id, label: name, from: 'Scouting', ...(q ? { quality: q } : {}) }));
  sc.took[pl.seat] = id;
  if (q) (sc.tookQuality ??= {})[pl.seat] = q;
  log(state, `${pl.name} takes the ${name}.`);
  events.push({ type: 'scouted', seat: pl.seat, id });
  sc.at++;
  if (sc.at < sc.order.length && sc.offer.length) { state.cur = sc.order[sc.at]; return null; }
  // Everyone has chosen: the rest are shuffled back into the deck; the first turn begins.
  // (The tutorial's go to the bottom: the Silver Letter Opener stays next.)
  for (const left of sc.offer) state.decks.equipment.splice(state.tutorial ? 0 : randInt(state, state.decks.equipment.length + 1), 0, left);
  state.scouting = null;
  state.phase = 'idle';
  state.cur = 0;
  log(state, `The scouting is done. ${who(state)} rolls first.`);
  events.push({ type: 'scoutDone' });
  return null;
}

// --- actions ------------------------------------------------------------------------
// Stopped mid-turn: out of moves ('slotting'), at a fork or marker, or at every
// step in Tactical movement ('choosing'), or asked "Investigate?" ('asking').
// At every stop the player can roll white dice, slot dice (Movement dice
// slotted mid-move add to the move when a direction is picked), and use
// equipment and Alchemy.
const STOPPED = ['slotting', 'choosing', 'asking'];
// Every action: { type, seat? }. Returns { ok, error?, events }.
export const ACTIONS = ['roll', 'slot', 'rollWhite', 'move', 'walk', 'end', 'choose', 'investigate', 'reveal', 'keepObols', 'give', 'passSurvivor', 'stashSurvivor', 'luck', 'name', 'craft', 'use', 'discard', 'objective', 'event', 'setting', 'sacrifice', 'setDie', 'react', 'strike', 'scout', 'drop', 'force', 'unpin', 'seal', 'unstick', 'calm', 'coin', 'ward', 'drink', 'breaker', 'bow', 'erase', 'linchpin', 'fix', 'look', 'lead', 'burn', 'shut', 'cut', 'answer', 'scatter', 'vow', 'relight', 'crate', 'hide', 'stay', 'board', 'drive', 'park', 'midnight', 'ping', 'sanctify', 'pillar', 'crateSpot', 'synergy', 'order', 'control'];

export function applyAction(state, board, action) {
  // Doors the game changed (nailed, breached) count for every move made while
  // the rules run, monsters' included; then the board is left as drawn.
  board.grid.edgeOverride = gameDoorOverride(state, board);
  try {
    const r = applyActionNow(state, board, action);
    // The replay log: every action of a known type, with whether it was taken (a refused one is logged too, so a
    // replay applies exactly what the game did).
    if (state.replay && ACTIONS.includes(action?.type)) state.replay.actions.push({ a: JSON.parse(JSON.stringify(action)), ok: !!r.ok });
    // The tutorial (tutorialNight.js): the second wolf once the first is down, or the end at Death's Door.
    if (r.ok && state.tutorial) tutorialAfter(state, board, r.events, { log, armMonster });
    // A win is final (the heirloom delivered mid-move used to let the move put play back on).
    if (state.ended) state.phase = 'over';
    // Markers in sight (sight.js): whoever ended up where (moved by a monster, a passage, the truck...).
    if (r.ok) { const cells = teamLooks(state, board, unlockedFn(state, board)); if (cells.length) r.events.push({ type: 'sighted', seat: null, cells }); }
    // Where everyone stands, lit or dark (light.js: pl.lit, for the screen and any rule run without a board).
    if (r.ok) for (const p of state.players) if (!p.dead) playerLit(state, board, p);
    return r;
  } finally { board.grid.edgeOverride = null; }
}
function applyActionNow(state, board, action) {
  board.setPowerOut?.(state.global?.id === 'power-outage');
  board.syncLamps?.(state);   // the lamps the Snuffer has put out (snuffer.js)
  syncPonds(board, state);    // the spaces under deep water (pond.js)
  const events = [];
  const fail = (error) => ({ ok: false, error, events: [] });
  if (!action || !ACTIONS.includes(action.type)) return fail('unknown action');
  // Orders for the companions, and who plays whom (orders.js): at any moment, and the game goes on as it was.
  if (action.type === 'order' || action.type === 'control') {
    if (state.phase === 'over') return fail('the night is over');
    const err = action.type === 'order' ? giveOrder(state, board, action, { log }) : setControl(state, action, { log });
    return err ? fail(err) : { ok: true, events };
  }
  // A weakness discard to answer (reactions.js), first: the game waits for
  // the player who was hit (whoever's turn it is).
  const react = state.reactions?.[0];
  if (react) {
    if (action.type === 'react') {
      if (action.seat !== undefined && action.seat !== react.seat) return fail(`${state.players[react.seat].name} decides`);
    } else if (action.type !== 'setting') return fail(`waiting for ${state.players[react.seat].name} to decide on a discard`);
  } else if (action.type === 'react') return fail('nothing to decide');
  // Someone has fallen and the Sacrificial Fetish could save them: the game
  // waits for its carrier (whoever's turn it is).
  const sac = react ? null : pendingSacrifice(state);
  if (action.type === 'react') { /* answered below */ } else if (action.type === 'sacrifice') {
    if (!sac) return fail('nothing to decide');
    if (action.seat !== undefined && action.seat !== sac.carrier.seat) return fail(`${sac.carrier.name} decides`);
  } else {
    if (action.seat !== undefined && action.seat !== state.cur) return fail('not your turn');
    if (sac && action.type !== 'setting') return fail(`waiting for ${sac.carrier.name} to decide on the Sacrificial Fetish`);
    if (state.cratePick && !['crateSpot', 'setting'].includes(action.type)) return fail('choose where the Care Package lands first');
  }
  switch (action.type) {
    case 'roll': {
      if (state.phase !== 'idle') return fail('cannot roll now');
      const pl = curPlayer(state);
      if (pl.hiding) comeOut(state, pl, { log }, events);   // rolling brings a hidden player out
      lightsTurnStart(state, pl);                    // a light held up until their next turn goes down (lights.js)
      const lim = turnLimits(state, board, pl);
      delete pl.tipsy;                               // Whiskey (hidebehind.js): this roll was the short one
      delete pl.turnLit;                             // (old saves: light is read at the moment a rule uses it now)
      pl.defense = [];                               // last turn's defense is spent
      delete pl.defensePenalty;                      // Claustrophobic & co.: −2 until this turn
      state.defLocked = [];                          // investigating locks the Defense dice slotted (§10)
      // ...and equipment's "this turn" effects (a teammate's Rally this round
      // stays, through the monster's turn: its entries carry the round).
      pl.bonusDefense = (pl.bonusDefense ?? []).filter((b) => b.round === state.round || b.once || b.fresh).map(({ fresh: _, ...b }) => b);   // (brews.js: until used; brewed just before the roll)
      pl.defenseUsed = 0;                            // ...and what attacks wore off it
      pl.mods = {};
      state.moveBonus = 0;
      state.speedDone = false;                       // Speed (stats.js): once, on the turn's first move (Sprained too)
      state.litMoveDone = false;                     // light's +2 steps: once a turn, the first commit made while lit
      state.restlessDone = false;                    // Restless (quirk): once a turn
      pl.turnsTaken = (pl.turnsTaken ?? 0) + 1;      // their own turns this game (Old Wound, quirk)
      state.windDouble = false;
      state.noMove = false;                          // Camouflage: can't move the rest of that turn
      delete state.noMoveBy;                         // (what holds them that can let go mid-turn: gloam.js)
      state.synSteps = 0;                            // steps walked this turn (synergies.js: Run and Gun)
      turnStart(state, pl);                          // synergies: Overwatch and a guard end; saved steps join
      // Pinned (Hellhounds' and the Poltergeist's Pin): no moving this turn.
      if (pl.pinned) { delete pl.pinned; state.noMove = true; log(state, `${who(state)} is pinned: no moving this turn.`); }
      // Held in the dark (the Gloam, gloam.js): until they stand in light or a teammate is beside them.
      if (pl.darkHeld !== undefined) { if (!state.noMove) state.noMoveBy = 'dark'; state.noMove = true; log(state, `${who(state)} is Held in the dark: no moving until they stand in light or a teammate is beside them.`); }
      // Seized (Ushi-Oni): held fast; damage through its defense frees them.
      if (pl.seized) { state.noMove = true; delete state.noMoveBy; log(state, `${who(state)} is held by the monster: no moving until they break free.`); }
      // Enveloped (the Shambler): trapped inside it, Encumbered (one die); a third element splits it open.
      // Ridden (the Mare): Encumbered, one die, no moving on their own; a teammate has to throw it off (mare.js).
      if (pl.ridden !== undefined && pl.ridden !== null) { state.noMove = true; delete state.noMoveBy; log(state, `${who(state)} is ridden by the Mare: Encumbered, one die, no moving, and no harming it. A teammate beside them has to throw it off (a blow through its toughness, or Iron or Magic).`); }
      // The Night Hag (hag.js): starting the turn on a lit space shakes off 1 Weight.
      { const line = shedWeight(state, board, pl); if (line) log(state, line); }
      // Stuck Fast (the Kelpie): stuck to its hide, or held under the water; any free 4+ pulls them loose (kelpie.js).
      if (pl.stuck !== undefined && pl.stuck !== null) { state.noMove = true; delete state.noMoveBy; log(state, drowning(pl) ? `${who(state)} is held under the water by the Kelpie: no moving. Any free die of 4+ pulls them loose, theirs or a teammate's from beside them.` : `${who(state)} is Stuck Fast to the Kelpie: no moving on their own. Any free die of 4+ pulls them loose, theirs or a teammate's from beside them.`); }
      if (pl.enveloped) { state.noMove = true; delete state.noMoveBy; log(state, `${who(state)} is Enveloped inside the Shambler: Encumbered, one die, no moving. Three different elements will split it open.`); }
      // Discard Magic & no light for ⌛ (Shadow People): over when its player's turn comes round again.
      if (state.flags?.noLight && state.flags.noLight.seat === state.cur && state.flags.noLight.round !== state.round) delete state.flags.noLight;
      startOfTurn(state, eventCtx(state));
      startTurnRescues(state, pl, { log });   // the Doctor on Call heals her escort, once (rescue.js)
      // Standing on something dropped (the Cosor after Unholy Burn): pick it up, once allowed.
      pickUpHere(state, pl, pl.pos, (text) => { log(state, text); events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text }); }, { burntOnly: true });
      relightHere(state, board, pl, { state, log, randInt }, events);   // Shadow People: starting on the candle stand
      for (const line of pickUpGear(state, pl, pl.pos)) log(state, line);   // starting on gear the Gremlin dropped
      const blackRole = isMidnight(state) ? 'blackFight' : 'black';   // the tutorial's dice (script.js)
      state.pool = Array.from({ length: lim.dice }, () => ({ kind: 'black', v: scriptedDie(state, blackRole, () => d6(state)) }));
      // Gambler (quirk): the highest black die is rolled again, and stays as it falls.
      if (playerHas(pl, 'gambler') && state.pool.length) {
        const k = state.pool.reduce((a, d, j) => (d.v > state.pool[a].v ? j : a), 0);
        const was = state.pool[k].v;
        state.pool[k].v = d6(state);
        log(state, `Gambler: ${who(state)} rolls the ${was} again: ${state.pool[k].v}.`);
      }
      markKeepsake(pl);   // Sentimental (quirk): their first card of the game
      // Loner (quirk): starting with no one within Mid range, they move 1 further.
      state.lonerStep = playerHas(pl, 'loner') && !state.players.some((o) => o !== pl && !o.dead && !o.escaped && cellRange(board.grid, o.pos, pl.pos) <= RANGE.mid) ? 1 : 0;
      state.slots = [];
      state.defSlots = [];
      state.lit = lim.lit;
      state.limitsWhy = lim.why;                     // the formula view: how the slots and dice were counted
      state.maxSlots = lim.move;
      // Strong Winds (Global): starting outside, flip a coin.
      if (state.global?.id === 'strong-winds' && board.grid.cells[pl.pos]?.area !== 'indoor') {
        const heads = randInt(state, 2) === 0;
        events.push({ type: 'coin', heads });
        if (heads) { state.windDouble = true; log(state, `Strong Winds: heads, a Favorable Wind (${who(state)}'s slotted movement is doubled).`); }
        else { state.maxSlots = Math.max(0, state.maxSlots - 1); log(state, `Strong Winds: tails, an Unfavorable Wind (${who(state)} loses a movement slot).`); }
      }
      state.maxDefense = pl.mindset === 'reckless' || pl.drowsy === state.round ? 0 : lim.defense; // Reckless, or the Pishtaco's Sleeping Powder: no defense slots (equipment bonuses still count)
      if (pl.drowsy === state.round) log(state, `${pl.name} is drowsy from the Sleeping Powder: no Defense dice this turn.`);
      state.deathsDoor = lim.deathsDoor;
      state.encumbered = lim.encumbered;   // Enveloped (the Shambler), and the like: one die, as at Death's Door
      state.roll = 0;
      state.phase = 'slotting';
      state.turn++;
      log(state, `${who(state)} rolled black ${state.pool.map((d) => d.v).join(', ')}. ` +
        `${state.maxSlots} movement and ${state.maxDefense} defense slot${state.maxDefense === 1 ? '' : 's'}${state.lit ? ' (standing in light)' : ' (in the dark)'}` +
        `${lim.deathsDoor ? '. At Death\'s Door: one die only' : ''}.`);
      events.push({ type: 'rolled', seat: state.cur, pool: state.pool.map((d) => ({ ...d })) });
      // Already standing on the way out, and it's open: leave? (Barghest; designer, 2026-12-29)
      { const i = escapeHere(state, board, pl); if (i >= 0) { state.ask = { i, escape: true }; state.phase = 'asking'; } }
      break;
    }
    case 'slot': {
      // Put a rolled die (index into pool) into a Movement or Defense slot,
      // or take it out again (tap it where it is).
      const n = action.die | 0;
      const to = action.to === 'defense' ? 'defSlots' : 'slots';
      const turnPhases = [...STOPPED, 'revealing'];
      if (!state.pool[n] || !turnPhases.includes(state.phase)) return fail('no such die');
      if (to === 'slots' && !STOPPED.includes(state.phase)) return fail('finish moving first');
      if (state.pool[n].spent) return fail('that die has been used to move');
      if (to === 'defSlots' && curPlayer(state).mindset === 'reckless' && state.defSlots.indexOf(n) < 0) return fail('Reckless: no defense slots (equipment defense bonuses still count)');
      if (to === 'defSlots' && curPlayer(state).drowsy === state.round && state.defSlots.indexOf(n) < 0) return fail('Sleeping Powder: no Defense dice this turn');   // the Pishtaco (pishtaco.js)
      const other = to === 'slots' ? 'defSlots' : 'slots';
      // Investigating locks the Defense dice slotted at that moment until the next turn (designer, 2026-12-08: §10).
      if ((state.defLocked ?? []).includes(n) && state.defSlots.includes(n)) return fail('that Defense die is locked in: you investigated with it slotted');
      const at = state[to].indexOf(n);
      if (at >= 0) { state[to].splice(at, 1); syncDefense(state); break; }
      const max = to === 'slots' ? state.maxSlots : state.maxDefense;
      if (state[to].length >= max) return fail('slots full');
      const o = state[other].indexOf(n);
      if (o >= 0) state[other].splice(o, 1);
      state[to].push(n);
      syncDefense(state);
      break;
    }
    case 'rollWhite': {
      // Take a white die out of reserve and roll it: usable this turn only.
      const pl = curPlayer(state);
      // At any stop, the "Investigate?" prompt included (last chance to brace).
      if (!STOPPED.includes(state.phase) || pl.white <= 0) return fail('no white dice');
      if (state.deathsDoor) return fail("at Death's Door: one die only");
      if (state.encumbered) return fail('Encumbered: one die only');
      // Impatient (quirk): every white die in the reserve comes out at once.
      for (let n = playerHas(pl, 'impatient') ? pl.white : 1; n > 0; n--) {
        pl.white--;
        const v = scriptedDie(state, 'white', () => d6(state));
        // Resonance (Alchemy): this die returns to the reserve after the turn.
        const resonant = (pl.resonance ?? 0) > 0;
        if (resonant) pl.resonance--;
        state.pool.push({ kind: 'white', v, ...(resonant ? { resonant: true } : {}) });
        log(state, `${who(state)} rolled a white die from reserve: ${v} (${pl.white} left in reserve)${playerHas(pl, 'impatient') ? ' (Impatient)' : ''}.`);
        events.push({ type: 'rolledWhite', seat: state.cur, v });
      }
      break;
    }
    case 'move': {
      // Move by the dice newly slotted into Movement (they're spent). The
      // turn carries on afterwards: slot more dice, adjust defense, move
      // again, or end it. With nothing new slotted, this ends the turn.
      if (state.phase !== 'slotting') return fail('not slotting');
      if (state.noMove && state.slots.some((n) => !state.pool[n].spent)) return fail('you can’t move this turn (camouflaged or pinned)');
      const fresh = commitFresh(state, board);
      if (!fresh) { if (!restless(state, board, events)) endTurn(state, board, events); break; }
      startMove(state, fresh);
      state.phase = 'moving';
      advance(state, board, events);
      break;
    }
    case 'midnight': {
      const why = canSkipToMidnight(state);
      if (why) return fail(why);
      state.clockShift = (state.clockShift ?? 0) + (state.config.turnsToMidnight + 1 - clockTurn(state));
      strikeMidnight(state, board, events, true);
      break;
    }
    case 'end': {
      // Stopped with moves left, ending the turn gives them up.
      if (!['slotting', 'choosing'].includes(state.phase)) return fail('finish moving first');
      if (state.phase === 'choosing' && state.steps > 0) log(state, `${who(state)} stops with ${state.steps} move${state.steps === 1 ? '' : 's'} unused.`);
      state.steps = 0;
      state.options = [];
      if (restless(state, board, events)) break;
      endTurn(state, board, events);
      break;
    }
    case 'choose': {
      if (state.phase !== 'choosing') return fail('not choosing');
      const o = state.options.find((p) => p.i === action.cell);
      if (!o) return fail('not an option');
      delete state.walk;
      // Movement dice slotted while stopped join the move now.
      const fresh = commitFresh(state, board);
      if (fresh) {
        state.steps += fresh.total;
        state.roll += fresh.total;
        log(state, `${who(state)} adds ${fresh.total} to the move (${fresh.dice}): ${state.steps} left.`);
      }
      step(state, board, o, events);
      break;
    }
    case 'walk': {
      // Tap to go (designer, 2026-12-22): walk the best way to `cell`, with the dice slotted into Movement joining in.
      // It stops there with any steps left over, or sooner where something needs a decision (walkOn).
      if (!['slotting', 'choosing'].includes(state.phase)) return fail('not now');
      const to = action.cell;
      const pl = curPlayer(state);
      if (state.noMove) return fail('you can’t move this turn (camouflaged or pinned)');
      if (!Number.isInteger(to) || to === pl.pos) return fail('not somewhere else');
      const budget = (state.phase === 'choosing' ? state.steps : 0) + (movePreview(state, board)?.total ?? 0) + (state.phase === 'slotting' ? firstMoveExtra(state) : 0);
      if (!routeTo(state, board, to, budget)) return fail('too far this turn');
      const joining = state.phase === 'choosing';
      const fresh = commitFresh(state, board);
      if (!joining) startMove(state, fresh);
      else if (fresh) {
        state.steps += fresh.total;
        state.roll += fresh.total;
        log(state, `${who(state)} adds ${fresh.total} to the move (${fresh.dice}): ${state.steps} left.`);
      }
      state.walk = { to, at: pl.pos };
      state.phase = 'moving';
      advance(state, board, events);
      break;
    }
    case 'investigate': {
      // The answer to "Investigate?": yes draws an Obol; no runs on through.
      if (state.phase !== 'asking' || !state.ask) return fail('nothing to investigate');
      const { i, curious, anchor, relight, ritual, escape } = state.ask;
      state.ask = null;
      if (escape) {
        // "Escape now?" (asked as the turn began): yes, and they're away; no, and the turn goes on.
        const pl = curPlayer(state);
        if (!action.yes || escapeHere(state, board, pl) < 0) { state.phase = 'slotting'; break; }
        onSiteEnter(state, board, pl, pl.pos, { state, log, randInt }, events);
        state.phase = 'moving';
        advance(state, board, events);
        break;
      }
      if (relight) {
        // Shadow People: relight a candle at a Missing-person memorial for an Obol.
        if (action.yes) relightForObol(state, curPlayer(state), { log, state }, events);
        else log(state, `${who(state)} passes the memorial with the candle still out.`);
      } else if (anchor) {
        // Poltergeist: spend a 6 to destroy the anchor here.
        if (action.yes) destroyAnchor(state, i, { log, randInt, state }, events, { ritual });   // (or a Rakshasa's ritual)
        if (state.phase === 'over') break;
      } else if (curious) {
        // Curious: another Obol at the same spot, for a Defense die.
        if (action.yes) {
          const n = state.defSlots.reduce((a, k) => (a < 0 || state.pool[k].v < state.pool[a].v ? k : a), -1);
          if (n >= 0) {
            state.defSlots.splice(state.defSlots.indexOf(n), 1);
            state.pool[n].spent = true;
            state.pool[n].usedFor = 'Curious';
            syncDefense(state);
            log(state, `${who(state)} is Curious: a Defense die (${state.pool[n].v}) for another look at ${label(board, i)}.`);
            investigate(state, board, i, events, { again: true });
          }
        }
      } else if (action.yes || playerHas(curPlayer(state), 'compulsive')) {
        if (!action.yes) log(state, `Compulsive: ${who(state)} can't pass it by.`);
        lockDefense(state);
        delete state.walk;   // (what turns up may change where they want to go)
        investigate(state, board, i, events);
      } else {
        log(state, `${who(state)} passes the investigation spot at ${label(board, i)}.`);
        state.stopAt = -1;
        state.stopReason = '';
      }
      state.phase = 'moving';
      advance(state, board, events);
      break;
    }
    case 'stashSurvivor': {
      // Hide a survivor in tow in the Hiding Spot you stand on (rescue.js): they're safe; the spot is used up.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = stashSurvivor(state, board, curPlayer(state), action.survivor, { log }, events);
      if (err) return fail(err);
      events.push({ type: 'travel', kind: 'hiding' });
      restop(state, board, events);
      break;
    }
    case 'passSurvivor': {
      // Hand a survivor in tow to a teammate on your space (rescue.js). Free, any time on your turn between moves.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = passSurvivor(state, pl, action.survivor, action.to | 0);
      if (err) return fail(err);
      const r = state.rescues.find((x) => x.id === action.survivor);
      log(state, `${who(state)} hands ${r.name} over to ${state.players[action.to | 0].name}.`);
      events.push({ type: 'rescues' });
      restop(state, board, events);
      break;
    }
    case 'give': {
      // Hand over: on your turn, give one Equipment card or one Obol to a teammate on your space. Free,
      // once a turn. (A card keeps its state: used up, reloading...)
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const to = state.players[action.to | 0];
      if (!to || to === pl) return fail('choose a teammate');
      if (to.dead || to.escaped) return fail(`${to.name} can't take it`);
      if (to.pos !== pl.pos) return fail(`${to.name} isn't on your space`);
      const turnKey = `${state.round}:${state.cur}`;
      if (state.handedOver === turnKey) return fail('you have already handed something over this turn');
      let what;
      if (action.item !== undefined) {
        const k = action.item | 0;
        const item = pl.inventory.equipment[k];
        if (!item) return fail('no such equipment');
        if (isKeepsake(pl, item)) return fail('Sentimental: they won’t part with that card');
        pl.inventory.equipment.splice(k, 1);
        to.inventory.equipment.push(item);
        item.gaveBy = pl.seat;   // (a companion never hands a gift straight back: bot.js handOver)
        what = EQUIPMENT_BY_ID[item.id]?.name ?? item.label ?? 'equipment';
      } else if (action.obol !== undefined) {
        const k = action.obol | 0;
        const o = pl.inventory.obolcraft[k];
        if (!o) return fail('no such Obol');
        if (playerHas(pl, 'hoarder')) return fail('Hoarder: they won’t hand Obols over');
        pl.inventory.obolcraft.splice(k, 1);
        to.inventory.obolcraft.push(o);
        what = `an ${OBOLS[o.type]?.label ?? o.type} Obol`;
      } else return fail('choose something to hand over');
      state.handedOver = turnKey;
      if (pl.order?.kind === 'bring' && pl.order.seat === to.seat && (action.item !== undefined) === (pl.order.item !== undefined)) endOrder(pl, `brought ${what}`);
      log(state, `${who(state)} hands ${what} to ${to.name}.`);
      events.push({ type: 'handOver', seat: pl.seat, to: to.seat, item: action.item ?? null, obol: action.obol ?? null });
      restop(state, board, events);
      break;
    }
    case 'keepObols': {
      // Sleuthing A and up: which of the drawn Obols to keep (the rest go back in the bag).
      const p = state.obolPick;
      if (state.phase !== 'obolPicking' || !p) return fail('no Obols to choose from');
      const keep = [...new Set((action.keep ?? []).map((n) => n | 0))].filter((n) => n >= 0 && n < p.drawn.length);
      // Keep up to p.keep (at least one): SS keeps 2 of 3, or just the best one (designer, 2026-12-03).
      if (keep.length < 1 || keep.length > p.keep) return fail(`keep 1${p.keep > 1 ? `-${p.keep}` : ''} of the ${p.drawn.length} Obols`);
      state.obolPick = null;
      const back = p.drawn.filter((_, n) => !keep.includes(n));
      state.bag.push(...back);
      const pl = curPlayer(state);
      log(state, `${who(state)} keeps ${keep.map((n) => OBOLS[p.drawn[n]].label).join(' and ')}${back.length ? ` and puts ${back.map((t) => OBOLS[t].label).join(' and ')} back` : ''}.`);
      for (const n of keep) {
        const type = p.drawn[n];
        pl.inventory.obolcraft.push({ type, at: label(board, p.cell), time: formatClock(clockMinutes(state)), turn: state.round });
        obolGained(state, board, p.cell, type, events);
      }
      state.phase = 'moving';
      advance(state, board, events);
      break;
    }
    case 'reveal': {
      // Choose which face-down Evidence card to turn over.
      const m = state.mystery;
      if (state.phase !== 'revealing' || !m?.pendingReveal) return fail('nothing to reveal');
      const n = action.card | 0;
      if (!m.deck[n] || m.flipped.includes(n)) return fail('choose a face-down card');
      revealEvidence(state, board, n, mysteryCtx(state), events);
      state.phase = 'moving';
      advance(state, board, events);
      break;
    }
    case 'craft': {
      // Alchemy: on your own turn, before rolling or at any stop.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = craft(state, curPlayer(state), action, { log, randInt, random, board, flip: (n) => eventCtx(state).flipEvidence(state, board, n, curPlayer(state).pos, events) }, events);
      if (err) return fail(err);
      restop(state, board, events);
      break;
    }
    // The TOC's active skills (tocSkills.js): free actions on your own turn, like Equipment.
    case 'ping': case 'sanctify': case 'pillar': {
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const ctx = { log, label };
      const fn = { ping, sanctify, pillar }[action.type];
      const err = fn(state, board, action.cell | 0, ctx, events);
      if (err) return fail(err);
      break;
    }
    // Synergies (synergies.js): the active ones, free actions on your own turn like Equipment.
    case 'synergy': {
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = useSynergy(state, board, curPlayer(state), action, { log, label, randInt }, events);
      if (err) return fail(err);
      restop(state, board, events);
      break;
    }
    case 'crateSpot': {
      // Where the Care Package lands (the TOC's Arcane, A and up): the player whose turn it is chooses.
      if (!state.cratePick) return fail('no Care Package to place');
      if (!crateSpots(state, board).includes(action.cell)) return fail('a Care Package lands on an Investigation marker without one');
      state.cratePick = null;
      dropCrate(state, board, { state, log, randInt, spot: action.cell }, events);
      break;
    }
    case 'use': {
      // Equipment: any time during your own turn.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const before = state.phase === 'idle' ? null : turnLimits(state, board, pl);
      const err = useEquipment(state, board, pl, action, { log, randInt, state }, events);
      if (err) return fail(err);
      // Toss or Drink mid-turn: injuries held off now give back what they took.
      if (before) relimit(state, board, pl, before, events);
      restop(state, board, events);
      break;
    }
    case 'drop': {
      // Set down something carried (the Banshee's heirloom...), on your own
      // space: anyone stepping there picks it up.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const k = (pl.carry ?? []).findIndex((c) => c.item === action.item);
      if (k < 0) return fail('you are not carrying that');
      const [thing] = pl.carry.splice(k, 1);
      (state.objective ??= { delivered: {} }).dropped = [...(state.objective.dropped ?? []), { ...thing, cell: pl.pos }];
      log(state, `${who(state)} sets down the ${itemLabel(thing.item)} at ${label(board, pl.pos)}.`);
      events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `${itemLabel(thing.item)} set down` });
      break;
    }
    case 'scout': {
      if (state.phase !== 'scouting' || !state.scouting) return fail('not scouting');
      const err = scout(state, action, events);
      if (err) return fail(err);
      break;
    }
    case 'strike': {
      // The Blessed Cosor (Strigoi): once a turn, from Close range, one die
      // of Holy damage that ignores its toughness.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const cosor = (pl.carry ?? []).find((c) => c.item === 'cosor');
      if (!cosor?.blessed) return fail('only with the Blessed Cosor');
      if (state.struck === state.turn) return fail('once a turn');
      const m = state.monsters.find((x) => x.kind === 'strigoi' && cellRange(board.grid, pl.pos, x.pos) <= RANGE.close);
      if (!m) return fail('the Strigoi is not in Close range');
      // One of your rolled dice, not slotted or spent: its value is the damage.
      const n = action.die | 0;
      const die = state.pool[n];
      if (!state.pool.length) return fail('roll first, then strike with one of your dice');
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('strike with a rolled die that is not slotted or spent');
      state.struck = state.turn;
      die.spent = true;
      die.usedFor = 'Blessed Cosor';
      const dmg = die.v;
      log(state, `${who(state)} strikes the Strigoi with the Blessed Cosor, a ${dmg}.`);
      strikeMonster(state, board, m, dmg, 'holy', { log, state, randInt }, events);
      events.push({ type: 'cosorStrike', seat: state.cur, id: m.id, amount: dmg });
      restop(state, board, events);
      break;
    }
    case 'hide': {
      // Hide on a Hiding Spot (travel.js): the turn ends there.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = hide(state, board, curPlayer(state), { log }, events);
      if (err) return fail(err);
      syncDefense(state);
      state.steps = 0;
      state.options = [];
      endTurn(state, board, events);
      break;
    }
    case 'stay': {
      // Stay hidden: the turn passes.
      if (state.phase !== 'idle' || !curPlayer(state).hiding) return fail('only while hiding, before rolling');
      log(state, `${who(state)} stays hidden.`);
      endTurn(state, board, events);
      break;
    }
    case 'board': {
      // Get into the Decrepit Truck (within a space of it).
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = boardTruck(state, board, curPlayer(state), { log }, events);
      if (err) return fail(err);
      if (state.phase !== 'idle') restop(state, board, events);
      break;
    }
    case 'drive': {
      if (state.phase !== 'driving') return fail('the truck isn’t being driven');
      const r = driveStep(state, board, action.cell, { log, randInt, state }, events);
      if (typeof r === 'string') return fail(r);
      if (r || state.phase === 'over') { if (state.phase !== 'over') endDrive(state, board, events); break; }
      state.options = driveOptions(state, board);
      if (!state.options.length) endDrive(state, board, events);
      break;
    }
    case 'park': {
      if (state.phase !== 'driving') return fail('the truck isn’t being driven');
      endDrive(state, board, events);
      break;
    }
    case 'crate': {
      // Take a piece of Equipment from the Care Package you stand on.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = takeFromCrate(state, curPlayer(state), action.item | 0, { log, state }, events);
      if (err) return fail(err);
      break;
    }
    case 'relight': {
      // Shadow People: beside a Missing-person memorial (start of the turn or
      // stopped there), relight a candle that went out for an Obol.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!canRelightAtMemorial(state, board, pl)) return fail('stand beside a memorial with a candle that went out and an Obol');
      relightForObol(state, pl, { log, state }, events);
      break;
    }
    case 'force': {
      // Force a door that is nailed shut or otherwise blocked: spend a rolled
      // 6 (not slotted or spent) to break it open for good (breached), so no
      // one is trapped for the rest of the game.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: forcing a door takes a 6');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('force it with a rolled die that is not slotted or spent');
      if (die.v !== 6) return fail('forcing a door takes a 6');
      const door = doorsAround(state, board, pl.pos).find((d) => d.status === 'blocked' && (action.edge === undefined || d.edge === action.edge));
      if (!door) return fail('no blocked door next to you');
      die.spent = true;
      die.usedFor = 'Force the door';
      state.doors[door.edge] = 'breached';
      if (state.doorHp) delete state.doorHp[door.edge];
      if (state.doorElement) delete state.doorElement[door.edge];
      log(state, `${who(state)} forces the blocked ${door.side} door with a 6: it's broken open for good.`);
      events.push({ type: 'doors', edge: door.edge, change: 'breach' });
      restop(state, board, events);
      break;
    }
    case 'unpin': {
      // The Ankou (ankou.js): beside his cart, spend a rolled 6 (not slotted or spent) to pull a linchpin. Whoever
      // pulls it is the one he comes for now; with both pulled the wheel comes off (the objective).
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: pulling a linchpin takes a 6');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('pull it with a rolled die that is not slotted or spent');
      if (die.v !== 6) return fail('pulling a linchpin takes a 6');
      const m = cartBeside(state, board, pl);
      if (!m) return fail('stand beside the cart');
      if (ankouOf(m.kind).perRound && m.pinRound === state.round) return fail('the other linchpins hold fast until the next round');
      m.pinRound = state.round;
      die.spent = true;
      die.usedFor = 'Linchpin';
      // Death's touch: the man who mended the linchpin died soon after. Whoever pulls one takes a Spiritual blow.
      const touch = ankouOf(m.kind).touch;
      if (touch) {
        events.push({ type: 'monsterAttack', id: m.id, seat: pl.seat, cell: pl.pos, attack: 'S' });
        applyDamage(state, board, pl, 'S', rollTouch(state, touch), { log, source: `Death's touch (the ${MONSTER_BY_ID[m.kind].name}'s linchpin)`, monster: true, attacker: m }, events);
        if (pl.dead && !state.players.some((p) => !p.dead && !p.escaped)) break;
      }
      if (pullPin(state, board, m, pl, { log, state }, events)) { if (!state.objectiveDone) achieveObjective(state, { log, state, randInt }, events); }
      else boltNow(state, board, m, ankouOf(m.kind).bolt, { log, state }, events);   // the horses bolt (ankou.js)
      if (state.phase === 'over') break;
      restop(state, board, events);
      break;
    }
    case 'seal': {
      // The Pontianak's nail, the Jiangshi's talisman (facing.js): from behind her (any of the three spaces at her back) (in front of
      // it), spend a free rolled die of 4+: the objective.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const m = sealTarget(state, pl);
      if (!m) return fail('nothing to seal it with');
      const s = sealOf(m);
      if (!state.pool.length) return fail(`roll first: it takes a ${s.min}+`);
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      if (die.v < s.min) return fail(`it takes a ${s.min} or more`);
      const where = sealWhere(board, pl, m);
      if (where) return fail(where);
      if (!finishOpen(state)) return fail(`it won't hold until ${FINISH_AFTER} rounds after the ${MONSTER_BY_ID[m.kind].name} rises`);
      die.spent = true;
      die.usedFor = s.label ?? 'Seal';
      log(state, sealIt(state, m, pl));
      events.push({ type: 'objStep', seat: pl.seat, cell: m.pos, text: s.label ?? 'Sealed' });
      // The Kelpie's bridle (kelpie.js): it must obey, and the night is won at once (killing it wins too).
      if (s.banish) { state.kelpieBridled = (state.kelpieBridled ?? 0) + 1; banishMonster(state, { log, state, randInt }, events); syncKelpie(state, board); }
      else if (!state.objectiveDone) achieveObjective(state, { log, state, randInt }, events);
      if (state.phase === 'over') break;
      restop(state, board, events);
      break;
    }
    case 'ward': {
      // The Night Hag (hag.js): inside a building, the Hag Stone's carrier spends any free die to hang it over the door.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = wardError(state, board, pl);
      if (err) return fail(err);
      if (!state.pool.length) return fail('roll first: hanging the stone takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      die.spent = true;
      die.usedFor = 'Hag Stone';
      log(state, hangStone(state, board, pl));
      events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'Hag Stone hung' });
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'unstick': {
      // The Kelpie (kelpie.js): pull the one Stuck Fast loose (yourself, or a teammate beside you, on land or in the
      // water) with any free rolled die of 4+ (designer, 2026-12-16: a general cost, not a Fighting die).
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const v = pullable(state, board, pl);
      if (!v) return fail('no one stuck to it beside you');
      const m = kelpieHolding(state, v);
      const need = lureOf(m.kind).free;
      if (!state.pool.length) return fail(`roll first: it takes a ${need}+`);
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      if (die.v < need) return fail(`it takes a ${need} or more`);
      die.spent = true;
      die.usedFor = 'Pull free';
      const wet = drowning(v);
      state.kelpieFreed = (state.kelpieFreed ?? 0) + 1;
      release(state, board, m, { log }, events, v === pl
        ? `${pl.name} tears free of the ${MONSTER_BY_ID[m.kind].name}${wet ? ' and struggles up out of the water' : ''}.`
        : `${pl.name} hauls ${v.name} loose from the ${MONSTER_BY_ID[m.kind].name}${wet ? ', up out of the water' : ''}.`);
      restop(state, board, events);
      break;
    }
    case 'calm': {
      // The Erlking (erlking.js): beside the Child (not carrying them), spend a free rolled die of 4+: −1 Enchantment.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!calmable(state, board, pl)) return fail('no enchanted Child beside you to calm');
      const need = calmNeed(state);
      if (!state.pool.length) return fail(`roll first: it takes a ${need}+`);
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      if (die.v < need) return fail(`it takes a ${need} or more`);
      die.spent = true;
      die.usedFor = 'Calm the Child';
      calm(state, board, pl, { log }, events);
      erlHome(state, board, events);
      if (state.phase === 'over') break;
      restop(state, board, events);
      break;
    }
    case 'coin': {
      // The Nachzehrer (nachzehrer.js): beside it, an Obol and a free rolled die of 5+: the Shroud to 0, no more chewing.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = coinError(state, board, pl);
      if (err) return fail(err);
      const need = coinNeed(state, pl);
      if (!state.pool.length) return fail(`roll first: it takes a ${need}+`);
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      if (die.v < need) return fail(`it takes a ${need} or more`);
      die.spent = true;
      die.usedFor = 'The coin in its mouth';
      log(state, feedCoin(state, pl));
      events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'The coin!' });
      restop(state, board, events);
      break;
    }
    case 'bow': {
      // The Kappa (kappa.js): beside it, spend free rolled dice that mirror its Dish exactly; it bows back and spills it.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: a bow takes dice that mirror its Dish');
      const m = kappaBeside(state, board, pl);
      if (!m) return fail('stand beside the Kappa while its dish is full');
      const picks = [...new Set((action.dice ?? []).map((n) => n | 0))];
      if (picks.some((n) => !state.pool[n] || state.pool[n].spent || state.slots.includes(n) || state.defSlots.includes(n))) return fail('bow with rolled dice that are not slotted or spent');
      if (!mirrors(m.dish, picks.map((n) => state.pool[n].v))) return fail(`a bow must mirror its Dish exactly: ${m.dish.join(' and ')}`);
      for (const n of picks) { state.pool[n].spent = true; state.pool[n].usedFor = 'Bow'; }
      log(state, bow(state, m, pl));
      events.push({ type: 'bow', seat: pl.seat, id: m.id });
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'erase': {
      // The Golem (golem.js): beside it, spend a free rolled die of your Arcane need to rub out a letter on its brow.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: rubbing out a letter takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const err = eraseError(state, board, pl, die.v);
      if (err) return fail(err);
      const m = golemBeside(state, board, pl);
      die.spent = true;
      die.usedFor = 'Emet';
      const r = erase(state, m, pl);
      log(state, r.line);
      events.push({ type: 'objStep', seat: pl.seat, cell: m.pos, text: r.topple ? 'Met: it falls' : `Letter ${m.letters} rubbed out` });
      if (r.topple) {
        // Topple: the clay falls on everyone beside it (designer, 2026-12-15), each rolling their own crush.
        const crush = emetOf(m.kind).crush;
        for (const v of underClay(state, board, m)) {
          const amount = (crush.fixed ?? 0) + Array.from({ length: crush.dice ?? 0 }, () => 1 + randInt(state, 6)).reduce((a, b) => a + b, 0);
          applyDamage(state, board, v, 'P', amount, { log, source: `The falling ${MONSTER_BY_ID[m.kind].name}`, monster: true }, events);
          if (state.phase === 'over') break;
        }
        if (state.phase === 'over') break;
      }
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'linchpin': {
      // The Death Coach (deathCoach.js): beside it, Broken Down, spend a free rolled die of your Fighting need: the
      // linchpin is out; the Coach and its Driver are destroyed.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: pulling the linchpin takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const err = pinError(state, board, pl, die.v);
      if (err) return fail(err);
      const coach = theCoach(state);
      const driver = theDriver(state);
      die.spent = true;
      die.usedFor = 'Linchpin';
      const name = MONSTER_BY_ID[coach.kind].name;
      log(state, `${pl.name} wrenches the linchpin out: the wheel rolls free and the ${name} collapses into splinters and bone${driver ? ', its Driver with it' : ''}.`);
      events.push({ type: 'objStep', seat: pl.seat, cell: coach.pos, text: 'The linchpin is out' });
      state.monsters = state.monsters.filter((m) => m !== coach && m !== driver);
      for (const m of [coach, driver]) if (m) events.push({ type: 'monsterDefeated', id: m.id, kind: m.kind });
      if (!state.monsters.some((m) => !m.minion && MONSTER_BY_ID[m.kind])) winNight(state, { state, log, randInt }, events);
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'fix': {
      // The Gremlin (gremlin.js): spend a free rolled die of your Engineering need to fix a jammed item, your own or a
      // teammate's beside you. { owner: the seat whose item, item, die }.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: a fix takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const seat = action.owner ?? pl.seat;
      const err = fixError(state, board, pl, seat, action.item | 0, die.v);
      if (err) return fail(err);
      die.spent = true;
      die.usedFor = 'Fix';
      log(state, fix(state, pl, seat, action.item | 0));
      events.push({ type: 'objStep', seat, cell: state.players[seat].pos, text: 'Fixed' });
      restop(state, board, events);
      break;
    }
    case 'look': {
      // The Aswang (aswang.js): beside a Stranger, spend a free die of your Sleuthing need to look them in the eye.
      // { stranger: id, die }.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: looking them in the eye takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const err = lookError(state, board, pl, action.stranger, die.v);
      if (err) return fail(err);
      die.spent = true;
      die.usedFor = 'Look';
      const ctx = { state, log, randInt };
      look(state, board, pl, action.stranger, ctx, events);
      if (state.phase === 'over') break;
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'cut': {
      // The Corrupted Yaksha (yaksha.js): on or beside a grove space, a die of your Fighting need clears it. { die, cell }.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: cutting the roots takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const cell = action.cell ?? cuttable(state, board, pl)[0] ?? -1;
      const err = cutError(state, board, pl, cell, die.v);
      if (err) return fail(err);
      die.spent = true;
      die.usedFor = 'Cut';
      log(state, cut(state, board, pl, cell));
      // Each space severed wounds it, toughness no help (designer, 2026-12-15).
      { const yk = yakshaIn(state), w = severWound(state, state.lastSevered ?? 0);
        if (yk && w > 0) { state.groveWounds = (state.groveWounds ?? 0) + w; strikeMonster(state, board, yk, w, null, { log, state, randInt }, events); } }
      events.push({ type: 'objStep', seat: pl.seat, cell, text: 'Roots cut' });
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'shut': {
      // The Sluagh (sluagh.js): inside a building, a free die (any) shuts its west side for the night. { die }.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: shutting the west side takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const err = shutError(state, board, pl);
      if (err) return fail(err);
      die.spent = true;
      die.usedFor = 'Shut';
      log(state, shut(state, board, pl));
      events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'West side shut' });
      refreshThreat(state, board);
      restop(state, board, events);
      break;
    }
    case 'burn': {
      // The Pishtaco (pishtaco.js): on or beside its Lair, a free die of your Alchemy need (any, with fire Equipment)
      // burns every jar of tallow; each gives its investigator their die back. { die }.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      if (!state.pool.length) return fail('roll first: burning the tallow takes a die');
      const n = action.die | 0;
      const die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('use a rolled die that is not slotted or spent');
      const err = burnError(state, board, pl, die.v);
      if (err) return fail(err);
      die.spent = true;
      die.usedFor = 'Burn';
      const jars = state.tallow.length;
      log(state, burn(state, pl));
      // Each jar burnt scalds it: 2 damage, toughness no help (designer, 2026-12-15).
      const pm = pishtacoIn(state);
      if (pm && pm.pos >= 0) strikeMonster(state, board, pm, jars * renderOf(pm.kind).scald, null, { log, state, randInt }, events);
      events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'Tallow burnt' });
      restop(state, board, events);
      break;
    }
    case 'lead': {
      // The Aswang (aswang.js): take a waiting Stranger along, unchecked (free). { stranger: id }.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = lead(state, board, pl, action.stranger, { state, log, randInt }, events);
      if (err) return fail(err);
      break;
    }
    case 'answer': {
      // Kuchisake-onna (kuchisake.js): what you will answer when she asks. Any time on your turn.
      const pl = curPlayer(state);
      if (!pl || pl.dead) return fail('not now');
      const err = answerError(state, pl, action.answer);
      if (err) return fail(err);
      log(state, setAnswer(state, pl, action.answer));
      events.push({ type: 'answer', seat: pl.seat, answer: action.answer });
      break;
    }
    case 'scatter': {
      // The Duppy (duppy.js): scatter a handful of beans or beads on your space, any time on your turn.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = scatterError(state, pl);
      if (err) return fail(err);
      log(state, scatter(state, board, pl, action.item ?? null));
      events.push({ type: 'scatter', seat: pl.seat, cell: pl.pos });
      if (state.phase !== 'idle') restop(state, board, events);
      break;
    }
    case 'vow': {
      // The White Lady (vows.js): inside the Church, once everything is there, give a free rolled die to this round's vow.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = vowError(state, board, pl);
      if (err) return fail(err);
      const n = action.die | 0, die = state.pool[n];
      if (!die || die.spent || state.slots.includes(n) || state.defSlots.includes(n)) return fail('give a rolled die that is not slotted or spent');
      die.spent = true;
      die.usedFor = 'Vow';
      giveVow(state, board, pl, die.v, { log }, events);
      if (state.phase !== 'idle') restop(state, board, events);
      break;
    }
    case 'breaker': {
      // The Snuffer (snuffer.js): beside the Substation, throw the breaker: every lamp it put out comes back on, once.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = breakerError(state, board, pl);
      if (err) return fail(err);
      resetBreaker(state, board, pl, log, events, (n) => randInt(state, n));
      if (state.phase !== 'idle') restop(state, board, events);
      break;
    }
    case 'drink': {
      // The Hidebehind (hidebehind.js): drink the Whiskey, any time on your turn.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const pl = curPlayer(state);
      const err = drinkError(state, pl);
      if (err) return fail(err);
      drink(state, board, pl, log);
      events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: 'Whiskey' });
      if (state.phase !== 'idle') restop(state, board, events);
      break;
    }
    case 'luck': {
      // Luck: on your turn, nudge one of your rolled dice up or down by 1 (1 to 6). Spends one of the
      // game's Luck (stats.js luckPerGame); the die really changes, for anything it's used for.
      if (!STOPPED.includes(state.phase)) return fail('roll first');
      const pl = curPlayer(state);
      if (luckLeft(state, pl) <= 0) return fail(luckPerGame(state, pl) ? 'no Luck left this game' : `${pl.name} has no Luck`);
      const d = state.pool[action.die | 0];
      if (!d || d.spent) return fail('choose a die you haven’t used');
      const dir = action.dir < 0 ? -1 : 1;
      if (dir > 0 && playerHas(pl, 'jinxed')) return fail('Jinxed: your Luck only nudges dice down');
      const v = d.v + dir;
      if (v < 1 || v > 6) return fail(dir > 0 ? 'it can’t go above 6' : 'it can’t go below 1');
      const was = d.v;
      d.v = v;
      d.luck = true;                                 // drawn with a clover (playView dieHTML)
      pl.luckUsed = (pl.luckUsed ?? 0) + 1;
      syncDefense(state);
      log(state, `${who(state)} uses Luck: ${was} → ${v} (${luckLeft(state, pl)} left this game).`);
      events.push({ type: 'luck', seat: pl.seat, die: action.die | 0, from: was, to: v });
      break;
    }
    case 'setDie': {
      // Lucky (Good Luck Charm): choose the value of any of your dice this turn.
      if (!state.lucky) return fail('only with Lucky');
      if (!STOPPED.includes(state.phase)) return fail('finish moving first');
      const d = state.pool[action.die | 0];
      const v = action.v | 0;
      if (!d || d.spent) return fail('choose a die you haven’t used');
      if (v < 1 || v > 6) return fail('a die shows 1 to 6');
      if (state.luckyMax !== undefined) {
        const set = (state.luckySet ??= []);
        if (!set.includes(action.die | 0) && set.length >= state.luckyMax) return fail(`the Tripwire lets you set ${state.luckyMax} dice`);
        if (!set.includes(action.die | 0)) set.push(action.die | 0);
      }
      d.v = v;
      d.luck = true;
      syncDefense(state);
      break;
    }
    case 'react': {
      // Discard the item of that element (undoing the hit), or keep it.
      const r = answerReaction(state, !!action.yes, action.item, { log, killPlayer });
      events.push({ type: 'reacted', seat: react.seat, item: r.discarded, text: react.text });
      afterSacrifice(state, board, events);
      break;
    }
    case 'sacrifice': {
      // The carrier's answer: spend the Fetish and an Obol to save the
      // fallen player (every injury healed), or let them die.
      const { pl, carrier } = sac;
      state.sacrifice.shift();
      delete pl.dying;
      if (action.yes) {
        payObols(carrier, 1);
        carrier.inventory.equipment.splice(carrier.inventory.equipment.findIndex((it) => it.id === 'sacrificial-fetish'), 1);
        pl.injuries = { P: 0, M: 0, S: 0 };
        delete pl.tossed;
        log(state, `${carrier.name} spends the Sacrificial Fetish${carrier === pl ? '' : ` on ${pl.name}`}: ${pl.name} rises again, every injury gone. The Fetish crumbles.`);
        events.push({ type: 'sacrifice', seat: pl.seat, carrier: carrier.seat, saved: true });
      } else {
        pl.dead = true;
        log(state, `${pl.name} dies.`);
        dropCarried(state, pl, log);
        events.push({ type: 'sacrifice', seat: pl.seat, carrier: carrier.seat, saved: false });
      }
      afterSacrifice(state, board, events);
      break;
    }
    case 'event': {
      // The drawing character answers an Event card (they choose alone).
      if (state.phase !== 'eventing') return fail('no event to answer');
      const err = answerEvent(state, board, action, eventCtx(state), events);
      if (err) return fail(err);
      state.phase = 'moving';
      advance(state, board, events);
      break;
    }
    case 'discard': {
      // Discard an item for a monster's ∞ weakness effect: any time on your turn.
      if (!['idle', ...STOPPED].includes(state.phase)) return fail('finish moving first');
      const err = discardForWeakness(state, curPlayer(state), action, { log }, events, board);
      if (err) return fail(err);
      restop(state, board, events);
      break;
    }
    case 'objective': {
      // The tutorial's Substation (tutorialNight.js): throw the breaker, the power comes back.
      if (breakerLive(state, board.grid, curPlayer(state).pos)) { const e = throwBreaker(state, board, curPlayer(state), { log }, events); if (e) return fail(e); break; }
      const err = achieveObjective(state, { log }, events);
      if (err) return fail(err);
      break;
    }
    case 'setting': {
      // Switched mid-game: Quick or Tactical movement, Follow streets. The
      // rules read both at every step, so the change applies from the next one.
      if (action.key === 'movement') {
        state.config.movement = MOVEMENTS.includes(action.value) ? action.value : 'quick';
        log(state, state.config.movement === 'tap' ? 'Tap to go: pick a space and walk there.' : state.config.movement === 'tactical' ? 'Tactical movement: a direction at every step.' : 'Quick movement: running on to the next fork or marker.');
        // Stopped at a single way on that Quick would have run through: keep the stop (a direction is still needed).
      } else if (action.key === 'followStreets') {
        state.followStreets = !!action.value;
        if (state.phase === 'choosing') state.options = nextOptions(state, board, { back: true });
      } else if (action.key === 'markerSight') {
        // Hidden markers (sight.js): on, only markers someone has seen show; off, all of them.
        state.markerSight = !!action.value;
      } else return fail('unknown setting');
      break;
    }
    case 'name': {
      // Name the monster (Field Guide): any time on your turn before midnight.
      const err = nameMonster(state, action.monster, mysteryCtx(state), events);
      if (err) return fail(err);
      break;
    }
    default:
      return fail('unknown action');
  }
  // The Adze's victims come out as soon as the team knows it's the Adze.
  const known = knownMonster(state);
  if (known && MONSTER_BY_ID[known]?.actsBy === 'swarm' && !state.npcs?.length) {
    setupVictims(state, board, { kind: known }, { state, log, randInt }, events);
  }
  kageCheck(state, board, log, events);   // Kage-onna: a light in her house brings her out (kage.js)
  refreshThreat(state, board, log);
  return { ok: true, events };
}

// --- helpers -------------------------------------------------------------------------
// The first player waiting on a Sacrifice, and who can pay for it. Anyone no
// longer savable (the Fetish or the Obols gone meanwhile) dies now.
function pendingSacrifice(state) {
  while (state.sacrifice?.length) {
    const pl = state.players[state.sacrifice[0].seat];
    const carrier = pl.dying && sacrificeCarrier(state, pl);
    if (carrier) return { pl, carrier };
    state.sacrifice.shift();
    if (pl.dying) { delete pl.dying; pl.dead = true; log(state, `${pl.name} dies.`); dropCarried(state, pl, log); }
  }
  return null;
}
// Who answers the next Sacrifice (for a host checking seats); else whose turn it is.
export function sacrificeSeat(state) {
  if (state.reactions?.length) return state.reactions[0].seat;   // a weakness discard first
  const first = state.sacrifice?.[0];
  const pl = first && state.players[first.seat];
  return (pl?.dying && sacrificeCarrier(state, pl)?.seat) ?? state.cur;
}
// Once no one is left waiting: the game ends if everyone is dead, and a turn
// whose player died moves on.
function afterSacrifice(state, board, events) {
  if (state.reactions?.length || pendingSacrifice(state)) return;
  if (state.players.every((p) => p.dead || p.escaped)) {
    state.phase = 'over';
    if (state.secured) state.won = true;   // the Red Monarch fell: the win was secured (redMonarch.js)
    log(state, state.won ? 'Everyone still standing has escaped. The investigators win.' : 'Everyone is dead. The night wins.');
    events.push({ type: state.won ? 'won' : 'gameOver' });
    return;
  }
  if (curPlayer(state).dead && state.phase !== 'over') {
    state.ask = null;
    state.steps = 0;
    if (state.phase === 'idle') nextPlayer(state, board, events);
    else { state.phase = 'moving'; advance(state, board, events); }
  }
}
// Obols paid for equipment or a Sacrifice: any colour, most plentiful first.
function payObols(pl, n) {
  const bag = pl.inventory.obolcraft;
  for (let j = 0; j < n && bag.length; j++) {
    const counts = {};
    for (const o of bag) counts[o.type] = (counts[o.type] ?? 0) + 1;
    const most = Object.entries(counts).sort((x, y) => y[1] - x[1])[0][0];
    bag.splice(bag.findIndex((o) => o.type === most), 1);
  }
}
// The turn's limits changed mid-turn (Toss, Drink): slots and dice that the
// injuries took come back now (a lost die is rolled at once).
function relimit(state, board, pl, before, events) {
  const now = turnLimits(state, board, pl);
  state.maxSlots = Math.max(0, state.maxSlots + now.move - before.move);
  if (pl.mindset !== 'reckless' && pl.drowsy !== state.round) state.maxDefense = Math.max(0, state.maxDefense + now.defense - before.defense);
  state.deathsDoor = now.deathsDoor;
  state.encumbered = now.encumbered;
  const more = now.dice - before.dice;
  if (more > 0) {
    const rolled = Array.from({ length: more }, () => ({ kind: 'black', v: d6(state) }));
    state.pool.push(...rolled);
    log(state, `${who(state)} rolls ${more === 1 ? 'the black die' : `${more} black dice`} the injuries held back: ${rolled.map((d) => d.v).join(', ')}.`);
    events.push({ type: 'rolled', seat: state.cur, pool: state.pool.map((d) => ({ ...d })) });
  }
}
export const curPlayer = (state) => state.players[state.cur];
const mysteryCtx = (state) => ({ log, randInt, random, cellLabel, time: () => formatClock(clockMinutes(state)) });
// What the Event cards need from the rules (eventPlay.js).
const eventCtx = () => ({
  log, randInt, curPlayer, isMidnight, label,
  revealEvidence: (state, board, cell) => evidenceObol(state, board, cell, mysteryCtx(state)),
  flipEvidence: (state, board, n, cell, events) => { state.mystery.pendingReveal = { cell }; revealEvidence(state, board, n, mysteryCtx(state), events); },
  attack: (state, board, cell, events) => attackObol(state, board, cell, mysteryCtx(state), events, { tier: 'normal' }),   // not an Obol: a plain Normal Attack
  investigateAgain: (state, board, cell, events) => investigate(state, board, cell, events, { again: true }),
  drawEvent: (state, board, cell, events) => drawEventCard(state, board, curPlayer(state), cell, events),
  drawEquipment: (state, pl, from) => drawEquipment(state, pl, from),
  unlocked: (state, board) => unlockedFn(state, board),
  sleuthing: (state, pl) => gradeIn(state, pl, 'sleuthing'),
  giveKey: (state, board, pl) => giveKey(state, board, pl),
});
// The Drunk Groundskeeper's key ring: the key of the nearest building still locked, found for everyone. Returns the
// doors it unlocks, or null if every key is found already.
function giveKey(state, board, pl) {
  const kg = board.keyGroups();
  let best = -1, bd = Infinity;
  for (const [cell, gi] of kg.cellGroup) {
    if (state.keys & (1 << gi)) continue;
    const d = cellRange(board.grid, pl.pos, cell);
    if (d < bd) { bd = d; best = gi; }
  }
  if (best < 0) return null;
  state.keys |= 1 << best;
  return kg.groups[best].doors.size;
}
const who = (state) => curPlayer(state)?.name ?? '';
const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };
// A name that carries its own article (La Llorona): "the La Llorona" reads "La Llorona" (the log lines say "the ${name}").
const ownArticle = (msg) => (typeof msg === 'string' ? msg.replace(/\b[Tt]he (La|El) (?=[A-Z])/g, '$1 ').replace(/\bThe Twin Shades(?='s| [a-z])/g, 'A Twin Shade') : msg);
export function log(state, msg) {
  state.log.unshift(ownArticle(msg));
  state.log.length = Math.min(state.log.length, 40);
  state.logN = (state.logN ?? 0) + 1;      // lines ever logged: the message feed shows the new ones
}
const isUsed = (state, i) => state.used.includes(i);

// Doors unlocked by the keys found so far (edge key -> true), for canStep.
export function unlockedFn(state, board) {
  if (!state.keys) return undefined;
  const kg = board.keyGroups();
  return (k) => ((kg.edgeMask.get(k) ?? 0) & state.keys) !== 0;
}

// On a street, start space or bridge (with Follow streets on), the pawn keeps
// to the road: only the sides the road continues on, plus any side with a
// door in it (stepping off the road into a building), plus any side where a
// walking path joins the road (the path meets the road like a side street: an
// intersection, so Quick movement stops there and the pawn can turn onto it).
export function roadSides(state, board, x, y) {
  const grid = board.grid;
  const c = grid.cells[grid.index(x, y)];
  if (!state.followStreets || !(c.sub === 'street' || c.sub === 'start' || c.bridge)) return null;
  let mask = streetMask(grid, x, y);
  for (const [dx, dy, , bit] of DIRS) {
    const k = dx ? edgeKey('v', dx > 0 ? x + 1 : x, y) : edgeKey('h', x, dy > 0 ? y + 1 : y);
    const t = grid.edges.get(k);
    if (t === 'door' || t === 'lockedDoor' || t?.startsWith('oneWayDoor')) mask |= bit;
    if (grid.inBounds(x + dx, y + dy) && PATHS.has(grid.cells[grid.index(x + dx, y + dy)].sub)) mask |= bit;   // a path or a cemetery path turns off the street
  }
  return mask || null;
}

// Every step the current player could take from cell `from`, with what entering each one costs (walls, doors, roads
// and crossings as they stand). nextOptions asks from where they are, the route finder (route.js) from anywhere.
export function waysFrom(state, board, from) {
  const grid = board.grid;
  const { x, y } = grid.coords(from);
  const sides = roadSides(state, board, x, y);
  const unlocked = unlockedFn(state, board);
  const override = doorOverride(state);
  const out = [];
  for (const [dx, dy, name, bit] of DIRS) {
    if (sides !== null && !(sides & bit)) continue;
    if (!grid.canStep(x, y, dx, dy, unlocked, override)) continue;
    const i = grid.index(x + dx, y + dy);
    if (crossingBlocked(state, board, curPlayer(state), i)) continue;   // Barghest: not across the river uncleansed
    out.push({ i, dx, dy, name, cost: playerStepCost(state, board, i, state.cur) });
  }
  return out;
}

// Cells the pawn can step to next. Running on, not back where it came from
// (unless that's the only way); stopped (`back`), every reachable side,
// doubling back included.
export function nextOptions(state, board, { back = false } = {}) {
  const pl = curPlayer(state);
  const all = waysFrom(state, board, pl.pos)
    .filter((o) => o.cost === Infinity || o.cost <= state.steps)   // a Sinkhole needs 5 moves left
    .map(({ i, dx, dy, name }) => ({ i, dx, dy, name }));
  // Hidden Passages and Peculiar Mirrors: the way through to the other end (travel.js).
  const through = travelOptions(state, pl);
  if (back) return [...all, ...through];
  const forward = all.filter((o) => o.i !== pl.prev);
  return [...(forward.length ? forward : all), ...through.filter((o) => o.i !== pl.prev || !forward.length)];
}

// What the Movement dice slotted now would move, and why (the dice tray shows it before Move: the same sum
// the move will use). { total, dice, parts: [labels of what changed it], calc (the formula view), flags }, or null
// with nothing slotted. The order (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §5):
//   1. the fresh dice (Meticulous: each at most 4);  2. ×2 Rushed, Favorable Wind, Drink;
//   3. Speed (SPEED_MOD), the turn's first commit only, never below one per die;  4. + Close Gap;
//   5. + light (config.litMoveBonus), once a turn, the first commit made while standing lit;
//   6. − Sprained (2), the turn's first commit only;  7. at least one step per Movement die of this commit.
// (Then, in 'move': Loner +1, survivors in tow slowing them; those may go below the floor.)
// `board`: to read the light where they stand (without it, the light last seen there: pl.lit).
export function movePreview(state, board = null) {
  const fresh = state.slots.filter((n) => state.pool[n] && !state.pool[n].spent).map((n) => state.pool[n]);
  if (!fresh.length) return null;
  const pl = curPlayer(state);
  const mind = pl.mindset;
  const c = calc('Move');
  c.base(`Dice ${fresh.map((d) => d.v).join(' + ')}`, fresh.reduce((a, d) => a + d.v, 0));
  if (mind === 'meticulous') c.add('Meticulous: dice count at most 4', fresh.reduce((a, d) => a + Math.min(4, d.v) - d.v, 0));
  if (mind === 'rushed') c.mul('Rushed', 2);
  if (state.windDouble) c.mul('Favorable Wind', 2);
  if (pl.drinking) c.mul('Drink', 2);   // Drink (Questionable Stimulant)
  const first = !state.speedDone;
  if (first) {
    const g = gradeIn(state, pl, 'speed');
    c.add(`Speed ${g}`, speedMod(state, pl));
    c.floor('one step per Movement die', fresh.length);
  }
  if (state.moveBonus) c.add('Close Gap', state.moveBonus);
  for (const t of moveTerms(state, pl, first)) c.add(t.label, t.v);   // synergies: Scout Ahead, Scramble Drill
  const lit = !state.litMoveDone && playerLit(state, board, pl);
  if (lit) c.add('standing in light (once a turn)', state.config.litMoveBonus ?? 2);
  // Sprained (Physical tier 1; Numb: nothing; Drink, Toss: held off): 2 less, the turn's first commit.
  const sprained = first && activeInjuries(pl).P >= 1 && !playerHas(pl, 'numb');
  if (sprained) c.add('Sprained', -2);
  // The Night Hag's Weight (hag.js): −2 Movement each, the turn's first commit.
  if (first && pl.weight) c.add(`Weight ${pl.weight} (the Night Hag)`, -(MONSTER_BY_ID['night-hag']?.hag?.move ?? 2) * pl.weight);
  c.floor('one step per Movement die', fresh.length);
  const done = c.done();
  const parts = done.terms.slice(1).map(termText);
  return { total: done.value, dice: fresh.map((d) => `${d.kind} ${d.v}`).join(' + '), parts, calc: done, lit };
}
// What the turn's first move gains or loses besides its dice (Loner; survivors in tow), as startMove applies it.
export const firstMoveExtra = (state) => (state.lonerStep ?? 0) - (state.slowedTurn === state.turn ? 0 : towSlow(state, curPlayer(state)));
// A move begins with the dice just committed (Move, and Tap to go).
function startMove(state, fresh) {
  state.roll = fresh.total;
  state.steps = state.roll;
  if (state.lonerStep) { state.steps += state.lonerStep; state.roll += state.lonerStep; log(state, `Loner: ${who(state)} moves 1 further, alone.`); state.lonerStep = 0; }
  // Survivors in tow who slow you (the Drunk Groundskeeper, a stretcher): the turn's first move is shorter.
  const slow = state.slowedTurn === state.turn ? 0 : towSlow(state, curPlayer(state));
  if (slow) { state.slowedTurn = state.turn; state.steps = Math.max(0, state.steps - slow); log(state, `${who(state)}'s survivors slow them down: ${slow} less.`); }
  curPlayer(state).prev = -1;
  state.moveN = (state.moveN ?? 0) + 1;   // each move counts on its own (Umbral Stab: once a move)
  log(state, `${who(state)} moves ${state.roll} (${fresh.dice}).`);
}
// Movement dice slotted but not yet moved: spend them and say what they add (movePreview).
function commitFresh(state, board = null) {
  const p = movePreview(state, board);
  if (!p) return null;
  for (const n of state.slots) if (state.pool[n]) state.pool[n].spent = true;
  if (moveTerms(state, curPlayer(state), !state.speedDone).some((t) => t.mark)) curPlayer(state).scouted = true;   // Scout Ahead: once
  state.moveBonus = 0;
  state.speedDone = true;
  if (p.lit) state.litMoveDone = true;
  return { total: p.total, dice: p.calc.text };
}
// Investigating locks the Defense dice slotted at that moment (designer, 2026-12-08: §10): committed and unremovable
// until the next turn, Attack Obol or not. More dice may still go into free slots; Luck may still nudge one.
function lockDefense(state) {
  state.defLocked = [...new Set([...(state.defLocked ?? []), ...state.defSlots])];
}

// After equipment, Alchemy or a discard at a fork: the pawn may have moved,
// died or been told to stop, so look at the ways on again.
function restop(state, board, events) {
  if (state.phase !== 'choosing') return;
  if (curPlayer(state).dead || curPlayer(state).dying || state.endTurnNow || state.pendingEvent || state.obolPick || state.mystery?.pendingReveal || state.ask) {
    state.phase = 'moving';
    advance(state, board, events);
    return;
  }
  state.options = nextOptions(state, board, { back: true });
  if (!state.options.length) { state.phase = 'moving'; advance(state, board, events); }
}

// Anything left to do once the moves run out? Then the turn waits for End
// turn; otherwise it ends by itself.
function canStillAct(state) {
  const pl = curPlayer(state);
  return unusedDice(state).length > 0 || pl.white > 0 || pl.inventory.equipment.length > 0 || pl.inventory.obolcraft.length > 0;
}

// Entering a cell: touching a marker collects / uses it (event 'collect'),
// and the pawn stops there to choose a way on.
function enter(state, board, i, events) {
  // A Care Package (on what was an Investigation marker): stop to look inside.
  if (crateAt(state, i)) {
    state.stopAt = i;
    state.stopReason = 'Care Package';
    events.push({ type: 'crateHere', seat: state.cur, cell: i });
    return;
  }
  // The end of a Hidden Passage or a Peculiar Mirror: stop, to go through or not.
  if (isTravelEnd(state, i)) { state.stopAt = i; state.stopReason = state.travel.passages.some((l) => l.a === i || l.b === i) ? 'Hidden Passage' : 'Peculiar Mirror'; }
  const m = board.grid.cells[i].marker;
  if (!m || !MARKERS[m]) return;
  if (m === 'objective' && !objectiveLive(state, board.grid, i)) return; // the monster isn't known yet, or not its site
  if (m === 'key') keyTouched(state, eventCtx(state)); // Lockdown: any Key space opens every door
  if (state.config.stopAtMarkers) state.stopAt = i;
  // An objective site is never used up (candles, again and again): what
  // happens there is the objective's (objectives/verbs.js, from takeStep).
  if (m === 'objective') { state.stopReason = siteLabel(siteOf(board.grid.cells[i])); return; }
  if (isUsed(state, i)) {
    state.stopReason = `${MARKERS[m].label} (already collected)`;
    return;
  }
  // The Lost Child won't let go of your hand (rescue.js): no investigating while they're with you.
  if (m === 'investigation' && cantInvestigate(state, curPlayer(state))) { state.stopReason = 'Investigation (the child won’t let go)'; return; }
  if (m === 'investigation' && state.config.askInvestigate) {
    state.ask = { i };
    state.stopReason = 'Investigation';
    return;
  }
  if (m === 'investigation') { lockDefense(state); investigate(state, board, i, events); return; }
  state.used.push(i);
  const pl = curPlayer(state);
  let text = MARKERS[m].label, msg = '', keyGroup = -1;
  if (m === 'whiteDice') {
    pl.white++;
    text = 'White Dice';
    msg = `${who(state)} collected a single-use White Die at ${label(board, i)} (now has ${pl.white}).`;
  } else if (m === 'blackDice') {
    state.blackCount++;
    text = 'Black Dice';
    msg = `${who(state)} attuned a Black Die at ${label(board, i)}: every player now rolls ${state.blackCount} black dice.`;
  } else if (m === 'research') {
    // Research: choose a face-down Evidence card to turn over (no Obol needed).
    const open = state.mystery && evidenceObol(state, board, i, mysteryCtx(state));
    msg = open ? `${who(state)} used Research at ${label(board, i)}: choose a piece of evidence to reveal.`
      : `${who(state)} used Research at ${label(board, i)}, but there is no evidence left to find.`;
  } else if (m === 'equipment') {
    // Equipment marker (designer, 2026-12-11): an Equipment Obol for the Alchemy, and an Equipment card as drawn.
    pl.inventory.obolcraft.push({ type: 'equipment', at: label(board, i), time: formatClock(clockMinutes(state)), turn: state.round });
    const card = drawEquipment(state, pl, 'Equipment marker');
    text = 'Equipment';
    msg = `${who(state)} found an Equipment cache at ${label(board, i)}: an Equipment Obol${card ? ` and ${card.name}` : ' (the Equipment deck is empty)'}.`;
    events.push({ type: 'obol', seat: state.cur, cell: i, obol: 'equipment', left: state.bag.length });
    if (card) events.push({ type: 'card', deck: 'equipment', id: card.id, seat: state.cur, cell: i });
  } else if (m === 'objective') {
    msg = `Objective marker at ${label(board, i)} (active once the monster reveals itself).`;
  } else if (m === 'key') {
    const kg = board.keyGroups();
    const gi = kg.cellGroup.get(i);
    let n = 0;
    if (gi !== undefined && !(state.keys & (1 << gi))) {
      state.keys |= 1 << gi;
      keyGroup = gi;
      n = kg.groups[gi].doors.size;
    }
    msg = `${who(state)} picked up a key at ${label(board, i)}: ${n} door${n === 1 ? '' : 's'} in its building unlocked for everyone.`;
  }
  state.stopReason = MARKERS[m].label;
  log(state, msg);
  events.push({ type: 'collect', seat: state.cur, cell: i, marker: m, text, keyGroup });
}

// Investigate a spot: draw a random Obol from the bag for the current player.
function investigate(state, board, i, events, { again = false } = {}) {
  const pl = curPlayer(state);
  // Meticulous: a spot can be investigated twice.
  if (!again) {
    if (pl.mindset === 'meticulous' && !(state.meticulous ??= []).includes(i)) state.meticulous.push(i);
    else state.used.push(i);
  }
  // A white die for each search (the shorter evening, designer, 2026-12-23), however many Obols are kept.
  const dice = state.config.searchDie | 0;
  if (dice > 0) {
    pl.white += dice;
    log(state, `${who(state)} found ${dice === 1 ? 'a single-use White Die' : `${dice} single-use White Dice`} in the search (now has ${pl.white}).`);
  }
  let type = null;
  const exposed = !again && state.exposed?.[i] !== undefined;
  if (exposed) {
    type = state.exposed[i];
    delete state.exposed[i];
    if (type) pl.inventory.obolcraft.push({ type, at: label(board, i), time: formatClock(clockMinutes(state)), turn: state.round });
    log(state, type ? `${who(state)} investigated ${label(board, i)} and took the exposed ${OBOLS[type].label} Obol.` : `${who(state)} investigated ${label(board, i)}: nothing, as exposed.`);
  } else if (state.bag.length) {
    // Sleuthing A and up: draw more, keep the best (the player chooses: 'keepObols').
    const { draw: own, keep, peek } = obolDraw(state, pl);
    const lamp = state.bag.length > 1 && !state.script?.obols?.[i] ? lanternDraw(state, board, i) : 0;   // the Kerosene Lantern set down (lights.js)
    const draw = own + lamp;
    if (draw > 1 && state.bag.length > 1) {
      const drawn = [];
      for (let k = 0; k < draw && state.bag.length; k++) drawn.push(state.bag.splice(randInt(state, state.bag.length), 1)[0]);
      state.obolPick = { seat: state.cur, cell: i, drawn, keep: Math.min(keep, drawn.length) };
      // Sleuthing SS: the cards an Event or Equipment Obol would bring (each deck's top card), seen before choosing.
      if (peek) {
        const top = (deck) => state.decks?.[deck]?.at(-1) ?? null;
        state.obolPick.peek = {
          ...(drawn.includes('event') ? { event: top('events') } : {}),
          ...(drawn.includes('equipment') ? { equipment: top('equipment') } : {}),
        };
      }
      state.stopReason = 'Investigation';
      log(state, `${who(state)} investigated ${label(board, i)} and drew ${drawn.length} Obols (${drawn.map((t) => OBOLS[t].label).join(', ')}): keep ${state.obolPick.keep > 1 ? `up to ${state.obolPick.keep}` : 1} (${[own > 1 ? `Sleuthing ${gradeIn(state, pl, 'sleuthing')}` : null, lamp ? 'by the light of the lantern' : null].filter(Boolean).join(', ')})${peekText(state.obolPick.peek)}.`);
      events.push({ type: 'obolPick', seat: state.cur, cell: i, drawn, keep: state.obolPick.keep });
      return;
    }
    // The tutorial's Obols (script.js): each space's own, while the bag holds one.
    const want = state.script?.obols?.[i];
    const at = want ? state.bag.indexOf(want) : -1;
    type = state.bag.splice(at >= 0 ? at : randInt(state, state.bag.length), 1)[0];
    pl.inventory.obolcraft.push({ type, at: label(board, i), time: formatClock(clockMinutes(state)), turn: state.round });
    log(state, `${who(state)} investigated ${label(board, i)} and drew an ${OBOLS[type].label} Obol (${state.bag.length} left in the bag).`);
  } else {
    log(state, `${who(state)} investigated ${label(board, i)}, but the Obol bag is empty.`);
  }
  state.stopReason = 'Investigation';
  obolGained(state, board, i, type, events);
}
// "; the Event would be Police Patrol, the Equipment a Shotgun" (Sleuthing SS).
function peekText(peek) {
  if (!peek) return '';
  const bits = [];
  if ('event' in peek) bits.push(peek.event ? `the Event would be ${eventCard(peek.event)?.name ?? peek.event}` : 'the Event deck is empty');
  if ('equipment' in peek) bits.push(peek.equipment ? `the Equipment would be ${EQUIPMENT_BY_ID[peek.equipment]?.name ?? peek.equipment}` : 'the Equipment deck is empty');
  return bits.length ? `; ${bits.join(', ')}` : '';
}
// What an Obol drawn by investigating sets off (each kept one, in turn, when several were drawn).
function obolGained(state, board, i, type, events) {
  const pl = curPlayer(state);
  events.push({ type: 'obol', seat: state.cur, cell: i, obol: type, left: state.bag.length });
  // The mystery: evidence to choose, or the monster strikes.
  if (type === 'evidence') evidenceObol(state, board, i, mysteryCtx(state));
  if (type === 'attack') {
    if (state.flags?.ignoreAttack) log(state, 'The attack is ignored (Wooden Boards).');
    else if (state.flags?.negateAttackCards === state.round) log(state, 'The attack is negated (Distant Gunshots).');
    // Sanctified by the TOC (tocSkills.js): the Obol is kept, the attack doesn't happen.
    else if (takeSanctified(state, i)) { log(state, 'The space is sanctified: the attack never comes.'); events.push({ type: 'sanctified', cell: i }); }
    else {
      // The tier (attackTiers.js): a Savage or Devastating one raises a raider here, after the damage (minions.js).
      const tier = attackObol(state, board, i, mysteryCtx(state), events);
      if (tier) summonMinion(state, board, tier, i, { state, board, log, randInt, random: () => random(state) }, events);
    }
  }
  if (type === 'equipment') {
    // (Two cards: the shorter evening, designer, 2026-12-23. A game saved before it, and the tutorial: one.)
    const cards = Array.from({ length: Math.max(1, state.config.equipmentFind | 0) }, () => drawEquipment(state, pl, 'Investigation')).filter(Boolean);
    log(state, cards.length ? `${who(state)} found equipment: ${cards.map((c) => c.name).join(' and ')}.` : 'The Equipment deck is empty.');
    for (const card of cards) events.push({ type: 'card', deck: 'equipment', id: card.id, seat: state.cur, cell: i });
  }
  if (type === 'event') {
    drawEventCard(state, board, pl, i, events);
    if (pl.mindset === 'curious') state.curiousAt = i;   // offered once the event is resolved (advance)
  }
  events.push({ type: 'collect', seat: state.cur, cell: i, marker: 'investigation', text: `${type ? `${OBOLS[type].label} Obol` : 'Investigation'}${state.config.searchDie ? ' · +1 White Die' : ''}`, keyGroup: -1 });
}

// Draw the top Event card and resolve it (Mindsets and Globals included).
function drawEventCard(state, board, pl, i, events) {
  {
    const id = drawCard(state, 'events');
    const card = id && (eventCard(id) ?? (id === 'portrait-curse' ? { name: 'The Haunted Portrait’s curse', category: 'cursedObject', text: 'Whoever draws this dies.' } : null));
    log(state, card ? `${who(state)} drew an event: ${card.name} (${EVENT_CATEGORIES[card.category].label}). ${card.text}` : 'The Event deck is empty.');
    if (card) events.push({ type: 'card', deck: 'events', id, seat: state.cur, cell: i });
    // A Mindset is yours until another one replaces it (one at a time).
    if (card && isMindset(id)) {
      const old = pl.mindset && eventCard(pl.mindset);
      pl.mindset = id;
      log(state, old ? `${who(state)}'s ${card.name} Mindset replaces ${old.name}.` : `${who(state)} takes on the ${card.name} Mindset.`);
    }
    // A Global covers the whole map until the next Global replaces it.
    if (card?.category === 'global') {
      const old = state.global && eventCard(state.global.id);
      state.global = { id, since: state.round };
      board.setPowerOut?.(id === 'power-outage');
      log(state, old ? `${card.name} replaces ${old.name} as the Global event.` : `${card.name} is now in effect across the map.`);
      events.push({ type: 'global', id });
    }
    if (card && !isMindset(id)) resolveEvent(state, board, id, i, eventCtx(state), events);
  }
}

// Tap to go: one more step along the way to state.walk.to (true), or stop here (false; the walk is over). It stops
// where it was going, at a Care Package, on the space an objective is done from, when it has been moved or its way is
// shut, and at a fork reached with something new in sight since it set off. Questions (Investigate?, an Event, a
// discard) are asked before this, by advance(): after a No it walks on; investigating ends the walk.
function walkOn(state, board, events) {
  const w = state.walk, pos = curPlayer(state).pos;
  const done = (why = '') => { delete state.walk; state.stopAt = -1; if (why !== null) state.stopReason = why; return false; };
  if (pos === w.to) return done(state.stopAt === pos ? null : '');
  if (pos !== w.at) return done();                                        // thrown, swept or carried off it
  if (state.stopAt === pos && (crateAt(state, pos) || /^right /.test(state.stopReason))) return done(null);
  if (w.saw && nextOptions(state, board).length > 1) return done('Something new in sight');
  const route = routeTo(state, board, w.to, state.steps);
  if (!route) return done('The way is shut');
  state.stopAt = -1;
  state.stopReason = '';
  const known = state.seenMarkers?.length ?? 0;
  w.at = route[0].i;
  takeStep(state, board, route[0], events);
  if ((state.seenMarkers?.length ?? 0) > known) w.saw = true;
  return true;
}

// Decide the next step: move on, ask, or finish.
function advance(state, board, events) {
  // Survivors in tow keep up with their escort, and run for the van once it's near (rescue.js).
  if (state.rescues?.length) syncRescues(state, board, { log, randInt }, events, unlockedFn(state, board));
  for (;;) {
    if (curPlayer(state).dead) {
      state.ask = null;
      if (state.mystery) state.mystery.pendingReveal = null;
      if (state.obolPick) { state.bag.push(...state.obolPick.drawn); state.obolPick = null; }
      state.steps = 0;
      nextPlayer(state, board, events);
      return;
    }
    // A discard to decide (reactions.js): stop here; any moves left wait at a stop.
    if (state.reactions?.length) {
      state.ask = null;
      delete state.walk;
      state.options = state.steps > 0 ? nextOptions(state, board, { back: true }) : [];
      state.phase = state.options.length ? 'choosing' : 'slotting';
      return;
    }
    // Fallen mid-turn, waiting on a Sacrifice: everything stops here.
    if (curPlayer(state).dying) { delete state.walk; state.ask = null; state.steps = 0; state.phase = 'slotting'; state.options = []; return; }
    if (state.ask) { state.phase = 'asking'; state.options = []; return; }
    if (state.pendingEvent) { state.phase = 'eventing'; state.options = []; return; }
    if (state.obolPick) { state.phase = 'obolPicking'; state.options = []; return; }
    if (state.mystery?.pendingReveal?.random) {
      // Sleuthing E: the card is turned at random, not chosen.
      const m = state.mystery, down = m.deck.map((_, n) => n).filter((n) => !m.flipped.includes(n));
      revealEvidence(state, board, down[randInt(state, down.length)], mysteryCtx(state), events);
      continue;
    }
    if (state.mystery?.pendingReveal) { state.phase = 'revealing'; state.options = []; return; }
    if (state.eventQueue?.length) { runQueue(state, board, eventCtx(state), events); if (state.pendingEvent || state.mystery?.pendingReveal || state.eventQueue.length) continue; }
    if (state.endTurnNow) { state.curiousAt = -1; state.endTurnNow = false; state.steps = 0; endTurn(state, board, events); return; }
    // Curious (Mindset): the investigation's Event is resolved; keep
    // investigating the same spot for a Defense die?
    if (state.curiousAt >= 0) {
      const i = state.curiousAt;
      state.curiousAt = -1;
      const pl = curPlayer(state);
      if (pl.mindset === 'curious' && !pl.dying && state.defSlots.length && state.bag.length) { state.ask = { i, curious: true }; continue; }
    }
    if (state.steps <= 0) {
      delete state.walk;
      state.stopAt = -1;
      state.stopReason = '';
      log(state, `${who(state)} stops on ${label(board, curPlayer(state).pos)}.`);
      // Dice, equipment or Obols left to use? The turn waits for End turn.
      if (canStillAct(state)) { state.phase = 'slotting'; state.options = []; return; }
      endTurn(state, board, events);
      return;
    }
    if (state.walk) {
      if (walkOn(state, board, events)) continue;
      state.options = nextOptions(state, board, { back: true });
      if (!state.options.length) { state.steps = 0; continue; }
      state.phase = 'choosing';
      return;
    }
    const opts = nextOptions(state, board);
    const tactical = state.config.movement === 'tactical';
    if (!opts.length) {
      log(state, `Stuck at ${label(board, curPlayer(state).pos)} with ${state.steps} move${state.steps === 1 ? '' : 's'} left.`);
      state.steps = 0;
      continue;
    }
    // Stop on every marker the pawn steps onto: always ask, even with one way on.
    const markerStop = state.stopAt === curPlayer(state).pos;
    state.stopAt = -1;
    // Quick movement runs on where there's only one way; Tactical asks at every step. A Shambler on the way: the run
    // stops in front of it (walking into it Envelops you: only on purpose).
    const intoShambler = opts.length === 1 && state.monsters.some((m) => MONSTER_BY_ID[m.kind]?.actsBy === 'chase' && m.pos === opts[0].i);
    if (intoShambler) state.stopReason = 'the Shambler is in the way';
    if (opts.length === 1 && !markerStop && !tactical && !intoShambler) { takeStep(state, board, opts[0], events); continue; }
    if (intoShambler) { state.phase = 'choosing'; state.options = nextOptions(state, board, { back: true }); return; }
    if (!markerStop) state.stopReason = '';
    // Stopped: every way is open, back the way it came included.
    state.phase = 'choosing';
    state.options = nextOptions(state, board, { back: true });
    return;
  }
}

// The Erlking (erlking.js): the Child at the Start, carried, once the objective can take hold: the night is won.
function erlHome(state, board, events) {
  if (state.phase === 'over' || !state.monsters.length) return;
  homeCheck(state, board, { log, state, randInt }, events, { open: finishOpen, achieve: achieveObjective });
}

// One step (no follow-on decisions).
function takeStep(state, board, o, events) {
  state.options = [];
  const pl = curPlayer(state);
  const from = pl.pos;
  pl.prev = from;
  pl.pos = o.i;
  pl.movedRound = state.round;   // the Jiangshi finds whoever moved (jiangshi.js)
  const cost = o.travel ? o.cost : playerStepCost(state, board, o.i, state.cur);
  state.steps = cost === Infinity ? 0 : state.steps - cost;
  state.synSteps = (state.synSteps ?? 0) + 1;
  if (cost === Infinity) log(state, `${who(state)} is caught in the ${thicket(state.hazards.find((h) => h.cell === o.i && !h.used && h.id === 'overgrown-brambles'))}: that's all the movement for this turn.`);
  const quick = cost === Infinity ? 0 : flareSteps(state, board, pl, from);   // into a road flare's light (lights.js)
  if (quick) { state.steps += quick; state.roll = (state.roll ?? 0) + quick; log(state, `The flare marks the way: ${who(state)} gets ${quick} more steps.`); }
  events.push({ type: 'step', seat: state.cur, from, to: o.i, ...(o.travel ? { teleport: true } : {}) });
  const wasLit = !!pl.lit;
  // What they can see from here (sight.js), as they pass through: shown when they get there.
  const eyes = [{ cell: o.i, range: sightRange(state, pl) }];
  const seen = lookAround(state, board, eyes, unlockedFn(state, board));
  const looked = lookAtCells(state, board, eyes, unlockedFn(state, board));
  if (looked.length) events.push({ type: 'looked', seat: state.cur, at: o.i, cells: looked });
  if (seen.length) events.push({ type: 'sighted', seat: state.cur, at: o.i, cells: seen });
  if (o.travel) afterTravel(state, board, pl, o, { log, randInt, state }, events);
  leftTruck(state, pl);   // walking off the truck's space: no longer aboard
  playerEnters(state, pl, o.i, eventCtx(state));
  enter(state, board, o.i, events);
  onSiteEnter(state, board, pl, o.i, { state, log, randInt }, events);
  daughterStep(state, board, pl, o.i, { log }, events);   // the Erlking's daughters (erlking.js)
  erlHome(state, board, events);                          // ... and the Child brought home
  // Gear the Gremlin dropped (gremlin.js): stepping there picks it up.
  for (const line of pickUpGear(state, pl, o.i)) { log(state, line); events.push({ type: 'objStep', seat: pl.seat, cell: o.i, text: 'Picked up' }); }
  // Holding the nail or the talisman (facing.js), the run stops on the space it's done from, as on a marker.
  const sealing = sealTarget(state, pl);
  if (sealing && objectiveCells(board, sealing).includes(o.i) && state.steps > 0) { state.stopAt = o.i; state.stopReason = sealing && facingSide(sealing) === 'behind' ? 'right behind her' : 'right in front of it'; }
  if (state.monsters.length) onPlayerEnters(state, board, pl, o.i, { state, log, randInt }, events);
  lightChange(state, board, pl, wasLit, events);
  if (pl.enveloped) { state.steps = 0; state.options = []; return; }   // walked into a Shambler: that's the move over
  if (!pl.dead) memorialPass(state, board, pl, o.i);   // Shadow People: relight at a memorial for an Obol?
}
// Into or out of the light (the turn bar's ☀ / ☾, the pawn's ring and a banner: play/). After the step's own events,
// so the screen plays it once the pawn gets there.
function lightChange(state, board, pl, wasLit, events) {
  if (pl.dead) return;
  const nowLit = playerLit(state, board, pl);
  if (wasLit !== nowLit) events.push({ type: 'light', seat: pl.seat, lit: nowLit, cell: pl.pos });
}
function step(state, board, o, events) {
  takeStep(state, board, o, events);
  advance(state, board, events);
}

// Hand the turn to the next player. When everyone has moved, the clock moves
// on a turn; at midnight the objectives appear and the monster (if any)
// arrives; from then on monsters act at the end of every turn.
function nextPlayer(state, board, events) {
  delete state.walk;
  delete curPlayer(state).drinking;              // Drink and Lucky last this turn only
  state.lucky = false;
  delete state.luckyMax; delete state.luckySet;
  // Out of play: dead, or escaped (Barghest).
  const gone = (pl) => pl.dead || pl.escaped;
  for (let k = 0; k < state.players.length; k++) {
    state.cur = (state.cur + 1) % state.players.length;
    // Everyone has had their turn: the truck's turn (travel.js), before the monster's.
    if (state.cur === 0 && truckDue(state)) { startDrive(state, board, events); return; }
    if (state.cur === 0) endRound(state, board, events);
    if (state.phase === 'over') return;          // Lost in the night
    if (state.players.every(gone)) break;
    // Chalk-Scrawled Narrative (after midnight): this player sits a turn out.
    if (!gone(curPlayer(state)) && curPlayer(state).skipTurns > 0) {
      curPlayer(state).skipTurns--;
      log(state, `${who(state)} skips this turn.`);
      continue;
    }
    if (!gone(curPlayer(state))) break;
  }
  state.stopAt = -1;
  state.stopReason = '';
  state.options = [];
  if (state.players.every(gone)) {
    state.phase = 'over';
    if (state.secured) {   // the Red Monarch fell: the win was secured (redMonarch.js)
      state.won = true;
      log(state, 'The Red Monarch fell before the end: the investigators win.');
      events.push({ type: 'won' });
    } else if (state.players.some((pl) => pl.escaped)) {
      log(state, `Everyone still standing has escaped (${state.players.filter((pl) => pl.escaped).map((pl) => pl.name).join(', ')}). The investigators win.`);
      events.push({ type: 'won' });
    } else {
      log(state, 'Everyone is dead. The night wins.');
      events.push({ type: 'gameOver' });
    }
    return;
  }
  state.phase = 'idle';
  if (state.players.length > 1) log(state, `${who(state)}'s turn.`);
  // Hiding (travel.js): out after up to two rounds; until then, roll to come out or stay hidden.
  const up = curPlayer(state);
  // The Tripwire Alarm went off: this player chooses some of their dice this turn.
  if (up.tripwire) {
    state.lucky = true;
    if (up.tripwire < 99) { state.luckyMax = up.tripwire; state.luckySet = []; }
    log(state, `${who(state)} saw it coming (Tripwire Alarm): choose the value of ${up.tripwire >= 99 ? 'all your dice' : `${up.tripwire} of your dice`} this turn.`);
    delete up.tripwire;
  }
  if (up.hiding && state.round > up.hiding.until) comeOut(state, up, { log }, events, ': the time is up');
  else if (up.hiding) log(state, `${who(state)} is hiding: roll to come out, or stay hidden.`);
  events.push({ type: 'turn', cur: state.cur });
}
// The Decrepit Truck's turn: its finder drives it (phase 'driving').
function startDrive(state, board, events) {
  const tr = state.travel.truck;
  tr.droveRound = state.round;
  state.cur = tr.owner;
  state.drive = { steps: TRUCK_DRIVE };
  state.phase = 'driving';
  state.options = driveOptions(state, board);
  state.stopAt = -1;
  log(state, `The truck's turn: ${who(state)} drives (up to ${TRUCK_DRIVE} spaces of road; park to stop).`);
  events.push({ type: 'turn', cur: state.cur, truck: true });
}
// The drive is over: the truck is wrecked, then the round goes on (the monster's turn).
function endDrive(state, board, events) {
  wreckTruck(state, board, { log }, events);
  state.options = [];
  state.cur = state.players.length - 1;
  nextPlayer(state, board, events);
}

// Defense is live: whatever sits in the Defense slots protects right now.
function syncDefense(state) {
  curPlayer(state).defense = state.defSlots.map((n) => ({ ...state.pool[n] }));
}
// Rolled dice not used for movement or defense this turn.
export function unusedDice(state) {
  return state.pool.map((d, n) => ({ ...d, n })).filter((d) => !d.spent && !state.defSlots.includes(d.n));
}
// Restless (quirk): a turn ending without a move made moves 1 space first (the player picks the way, as any move).
// True when it set the move going (the turn goes on).
function restless(state, board, events) {
  const pl = curPlayer(state);
  if (!playerHas(pl, 'restless') || state.restlessDone || state.noMove || pl.dead || state.pool.some((d) => d.spent)) return false;
  state.restlessDone = true;
  state.roll = 1;
  state.steps = 1;
  pl.prev = -1;
  log(state, `Restless: ${who(state)} can't stay put, and moves 1.`);
  state.phase = 'moving';
  advance(state, board, events);
  return true;
}
// End the current player's turn (their defense stays up until their next one).
function endTurn(state, board, events) {
  delete state.walk;
  keepMark(state, board, mysteryCtx(state));
  const pl = curPlayer(state);
  syncDefense(state);
  // Lightning Storm (Global): ending the turn outside, flip a coin; tails, 💥 [P].
  if (state.global?.id === 'lightning-storm' && !pl.dead && board.grid.cells[pl.pos]?.area !== 'indoor') {
    const heads = randInt(state, 2) === 0;
    events.push({ type: 'coin', heads });
    log(state, `Lightning Storm: ${who(state)} ends the turn outside and flips a coin: ${heads ? 'heads, the lightning misses' : 'tails'}.`);
    if (!heads) applyDamage(state, board, pl, 'P', 1 + randInt(state, 6), { log, source: 'The lightning' }, events);
  }
  if (state.rescues?.length && !pl.dead) endTurnRescues(state, board, pl, { log, randInt }, events);   // the Escaped Inmate, in the dark
  relightHere(state, board, pl, { state, log, randInt }, events); // Shadow People: ending the turn on the stand
  suffocate(state, board, pl, { state, log, randInt }, events);   // Shadow People: a lit candle in the dark
  breathOut(state, board, pl, { log }, events);
  erlHome(state, board, events);   // the Erlking: the carrier waiting at the Start (erlking.js)                    // the Kelpie: a teammate's turn gone by, the one under a breath nearer drowning
  const left = unusedDice(state);
  pl.lastMove = state.pool.filter((d) => d.spent).map((d) => ({ ...d })); // for Exhaust (Movement die)
  const back = state.pool.filter((d) => d.resonant).length;
  if (back) { pl.white += back; log(state, `${who(state)}'s resonant white ${back === 1 ? 'die returns' : 'dice return'} to the reserve.`); }
  const whites = left.filter((d) => d.kind === 'white' && !d.resonant).length;
  if (whites) log(state, `${who(state)} discards ${whites} unused white ${whites === 1 ? 'die' : 'dice'}.`);
  if (pl.defense.length) log(state, `${who(state)} braces: defense ${pl.defense.reduce((a, d) => a + d.v, 0)}.`);
  if (!state.pool.some((d) => d.spent)) log(state, `${who(state)} stays put.`);
  endTurnQuirks(state, board, pl, { log }, events);   // quirks (quirkRules.js): Defense dice lost, Obols picked up
  state.pool = [];
  state.slots = [];
  state.defSlots = [];
  state.defLocked = [];
  nextPlayer(state, board, events);
}

// Everyone has moved: the clock moves on; monsters act.
function endRound(state, board, events) {
  const was = isMidnight(state);
  // Monsters already out carry out the action they declared, and declare the next.
  // Before midnight only summoned minions can be out (minions.js): they hunt from the moment they rise.
  // Synergies (synergies.js): the sentry guns fire before the monsters act; Blessed Salt burns after.
  const synCtx = { state, log, label, randInt };
  roundEnd(state, board, synCtx, events, (m, dice, kind) => hurtMonster(state, board, m, dice, kind, () => 1 + randInt(state, 6), synCtx, events));
  if ((was || state.monsters.some((m) => m.minion)) && (state.monsters.length || lurking(state))) monstersAct(state, board, events, random, log);
  afterMonsters(state, board, synCtx, events, (m) => holyHit(state, board, m, synCtx, events));
  roundEndQuirks(state, board, { log, midnight: was }, events);   // Sleepwalker, Bleeder
  holdRound(state, board, { state, log, randInt }, events);   // White Lady: the round's vow, made or broken
  state.round++;
  // Floodwater and Live Wires run out.
  for (const h of state.hazards ?? []) if (h.until !== undefined && state.round >= h.until) h.used = true;
  // Rally's defense lasts through the monster's turn: gone now.
  for (const p of state.players) if (p.bonusDefense) p.bonusDefense = p.bonusDefense.filter((b) => b.round === undefined);
  summon(state, eventCtx(state), events);
  if (isMidnight(state) && !state.midnightDone) strikeMidnight(state, board, events);
  settlePendingObjective(state, { state, log, randInt }, events);   // an objective done early takes hold now
  erlHome(state, board, events);   // the Erlking: the Child at the Start once the objective can take hold (erlking.js)
  nightTurn(state, board, { state, log, randInt }, events);   // Care Packages, and the night's end
}
// The clocktower strikes twelve: the monster rises (by the clock, or skipped to).
function strikeMidnight(state, board, events, skipped = false) {
  state.midnightDone = true;
  state.midnightRound = state.round;   // the night's 24 turns count from here (carePackage.js)
  log(state, skipped ? 'The team knows what hunts them and won’t wait: the hands sweep round to twelve. Midnight, and the objectives appear.'
    : 'Midnight. The clocktower strikes twelve, and the objectives appear.');
  events.push({ type: 'midnight', skipped });
  revealMonster(state, board, mysteryCtx(state), events);
  spawnMonsters(state, board, events, random, log);
  ambushAtLair(state, { log });   // Luminol (synergies.js)
  // Skipped to: the round doesn't end, so the TOC's midnight Care Package (Arcane SS, Express Delivery SS) comes now.
  if (skipped && (arcaneSpec(state).midnight || crateAtMidnight(state))) crateDue(state, board, { state, log, randInt }, events);
}
// Skip to midnight: once all the evidence is in, at the start of a turn (before rolling).
export function canSkipToMidnight(state) {
  if (state.midnightDone || isMidnight(state)) return 'it is already midnight';
  if (!state.mystery?.identified) return 'find all the evidence first';
  if (state.phase !== 'idle' || state.pool?.length) return 'only at the start of a turn, before rolling';
  return null;
}

export { MONSTERS };
