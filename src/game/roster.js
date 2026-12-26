// The roster: the investigators you have (designer, 2026-12-01). It starts with the four starters (Mikey, Dylan,
// Monica and Susan: cards/characters.js CHARACTERS); new ones come from survivors brought to the van in a game (rescue.js) and from
// the Operations ladder's rewards (cards/operations.js; no survivor for a won hunt since 2026-12-20). At most
// its cap (roster.cap: the Home Base Dormitory's, 10 to 40, set by game/profile.js; ROSTER_MAX without one): past
// that, someone has to be retired to make room (the starters too). An investigator who dies on
// a mission and isn't revived right after it goes to the Graveyard, for good.
//
// Pure data, kept on the device by the app (core/storage.js roster):
//   { version, characters: [character...], graveyard: [character + { fallen: { at, monster?, game? } }...] }
// A character is the shape of CHARACTERS: { id, name, model, stats, ... } (survivors add template, survivor), and
// between games (designer, 2026-12-01):
//   injuries     { P, M, S } tiers carried out of their last game (every game sat out heals 1 tier in each);
//   demoralized  games still to sit out after an abandoned game (3, counted down by every game the profile plays);
//   down         { game, monster, at } fell in the last game: revive (Obols, by rating) or bury, before anything else;
//   quirks       [{ id, from, at? }] (cards/quirks.js): dealt to some survivors, and one more for every death they
//                come back from (a revival here, or the Resurrect recipe in a game, carried home by settleGame).
//   recipes      the Alchemy recipes they know (cards/recipes.js), dealt once.
// registerRoster() puts everyone in CHARACTER_BY_ID, the one lookup the rest of the game reads (a saved game also
// carries its own players' characters: rules.js state.characters, so it loads after a retirement).
import { CHARACTERS, CHARACTER_BY_ID, powerLevel, FAITH_DEFAULT } from './cards/characters.js';
import { DEATHS_DOOR } from './cards/injuries.js';
import { generateSurvivor, TEMPLATES } from './cards/survivors.js';
import { gainQuirk } from './cards/quirks.js';
import { rollRecipes, RECIPE_SALT } from './cards/recipes.js';
import { openPairs, rollSynergies, synergyRng, hashText, SURVIVOR_SYNERGY_SALT } from './cards/synergies.js';

export const ROSTER_MAX = 40;   // the most any roster holds (the top Dormitory: docs/HOME_BASE_SPEC.md §4)
export const rosterCap = (roster) => Math.min(ROSTER_MAX, roster?.cap ?? ROSTER_MAX);
export const ROSTER_VERSION = 1;

const copy = (c) => JSON.parse(JSON.stringify(c));

// Recipes (2026-12-26): anyone without theirs is dealt them once: a survivor from their seed (the same a new survivor of
// that seed gets), a starter from the profile (`salt`: its id, so each profile's starters differ).
const withRecipes = (salt) => (c) => {
  if (Array.isArray(c.recipes)) return c;
  const x = { ...c };
  rollRecipes(x, synergyRng(c.survivor?.seed != null ? (c.survivor.seed ^ RECIPE_SALT) >>> 0 : hashText(`${salt}:${c.id}:recipes`)));
  return x;
};

// A new roster: the four starters.
export function newRoster(salt = '') {
  return { version: ROSTER_VERSION, characters: CHARACTERS.map((c) => ({ ...copy(c), starter: true })).map(withRecipes(salt)), graveyard: [] };
}

// A stored roster, checked (anything malformed is dropped; nothing stored: a new one).
export function readRoster(stored, salt = '') {
  if (!stored || typeof stored !== 'object' || !Array.isArray(stored.characters)) return newRoster(salt);
  const ok = (c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.stats && typeof c.stats === 'object';
  const seen = new Set();
  const uniq = (c) => (seen.has(c.id) ? false : (seen.add(c.id), true));
  // Faith: a starter always has their card's (rosters from before Faith had none, 2026-12-03, and Mikey's was E until
  // 2026-12-07; nothing in play changes a stat); anyone else missing it gets the default (D).
  const faith = (c) => {
    const card = c.starter && CHARACTER_BY_ID[c.id]?.stats.faith;
    if (card ? c.stats.faith === card : c.stats.faith) return c;
    return { ...c, stats: { ...c.stats, faith: card || FAITH_DEFAULT } };
  };
  // Synergies (2026-12-18): a character from before them rolls their open pairs once, from their survivor seed (the
  // same rolls a new survivor of that seed gets), else from their id.
  const syn = (c) => {
    if (c.synergyRolls || !openPairs(c).length) return c;
    const x = { ...c };
    if (rollSynergies(x, synergyRng(c.survivor?.seed != null ? (c.survivor.seed ^ SURVIVOR_SYNERGY_SALT) >>> 0 : hashText(c.id))).length) x.rating = powerLevel(x).rating;
    return x;
  };
  return {
    version: ROSTER_VERSION,
    ...(stored.cap ? { cap: Math.max(1, Math.min(ROSTER_MAX, stored.cap | 0)) } : {}),
    characters: stored.characters.filter(ok).filter(uniq).slice(0, ROSTER_MAX).map(faith).map(syn).map(withRecipes(salt)),
    graveyard: (Array.isArray(stored.graveyard) ? stored.graveyard : []).filter(ok).filter(uniq).map(faith),
  };
}

export const rosterFull = (roster) => roster.characters.length >= rosterCap(roster);
export const findInRoster = (roster, id) => roster.characters.find((c) => c.id === id) ?? null;

// Add a character: { ok } or { ok: false, error } (full, or already in it).
export function addToRoster(roster, c) {
  if (!c?.id) return { ok: false, error: 'not a character' };
  if (findInRoster(roster, c.id)) return { ok: false, error: `${c.name} is already on the roster` };
  if (rosterFull(roster)) return { ok: false, error: `the roster is full (${rosterCap(roster)}): retire someone first` };
  roster.characters.push(copy(c));
  return { ok: true };
}

// Retire someone (they leave for good; starters too). Returns who, or null.
export function retire(roster, id) {
  const k = roster.characters.findIndex((c) => c.id === id);
  return k < 0 ? null : roster.characters.splice(k, 1)[0];
}

// To the Graveyard: fallen on a mission and not revived. `fallen`: { at (ISO date), monster?, game? }.
export function bury(roster, id, fallen = {}) {
  const c = retire(roster, id);
  if (!c) return null;
  const dead = { ...c, fallen: { at: fallen.at ?? new Date().toISOString(), ...fallen } };
  roster.graveyard.push(dead);
  return dead;
}

// --- between games ------------------------------------------------------------------------
// Reviving a fallen investigator, in Obols, by their Power rating (designer, 2026-12-01).
export const REVIVE_COST = { E: 0, D: 0, C: 2, B: 4, A: 8, S: 16, SS: 32 };
export const revivalCost = (c) => REVIVE_COST[powerLevel(c).rating] ?? 0;
// How long an abandoned game keeps its investigators out.
export const DEMORALIZED_GAMES = 3;
// A revived investigator comes back hurt: no track past this tier.
export const REVIVED_MAX_TIER = DEATHS_DOOR - 1;

const TRACKS = ['P', 'M', 'S'];
const noInjuries = () => ({ P: 0, M: 0, S: 0 });
export const injuriesOf = (c) => ({ ...noInjuries(), ...(c?.injuries ?? {}) });
export const injured = (c) => TRACKS.some((t) => (c?.injuries?.[t] ?? 0) > 0);
// Can they be picked for a game? (Not Demoralized, not waiting on a revival.)
export const available = (c) => !!c && !(c.demoralized > 0) && !c.down;
// Why not, in a few words (null: they can play).
export function unavailableWhy(c) {
  if (!c) return 'not on the roster';
  if (c.down) return 'fallen: revive or bury first';
  if (c.demoralized > 0) return `Demoralized: ${c.demoralized} more game${c.demoralized === 1 ? '' : 's'}`;
  return null;
}

// Everyone who sat a game out: 1 injury tier healed in every track, 1 game less Demoralized. With a Home Base
// (`heal` false) the Dormitory heals instead (home/base.js advanceDay: only the Resting, at its rate).
function restOthers(roster, played, heal = true) {
  for (const c of roster.characters) {
    if (played.has(c.id) || c.down) continue;
    if (heal && c.injuries) {
      for (const t of TRACKS) c.injuries[t] = Math.max(0, (c.injuries[t] ?? 0) - 1);
      if (!injured(c)) delete c.injuries;
    }
    if (c.demoralized > 0 && !--c.demoralized) delete c.demoralized;
  }
}
const setInjuries = (c, inj, cap = DEATHS_DOOR) => {
  const v = Object.fromEntries(TRACKS.map((t) => [t, Math.max(0, Math.min(cap, inj?.[t] | 0))]));
  if (TRACKS.some((t) => v[t])) c.injuries = v; else delete c.injuries;
};

// A game's end, on the roster. `game`: { id, outcome: 'won' | 'lost' | 'abandoned', monster?, at?,
//   players: [{ character, injuries, dead, quirks? }] } (only roster characters count; `quirks`: the character's
//   quirks at the end of the game, those gained in it included, kept on a win or a loss).
//   won / lost   the living carry their injuries out; the dead are `down` until revived or buried;
//   abandoned    everyone in it is Demoralized for DEMORALIZED_GAMES games (the dead too: an abandoned game's
//                deaths don't stand), keeping the injuries they had;
// and everyone who sat it out rests (restOthers). `seated`: the TOC's members (game/toc.js): it counts as playing (no
// rest, so no healing), but they're never hurt, killed or Demoralized by it (designer, 2026-12-05).
// Returns { fallen: [ids] }.
export function settleGame(roster, game) {
  const played = new Set((game.seated ?? []).filter((id) => findInRoster(roster, id)));
  const fallen = [];
  for (const p of game.players ?? []) {
    const c = findInRoster(roster, p.character);
    if (!c || played.has(c.id)) continue;   // (a hunter can't also be seated: toc.js setupToc)
    played.add(c.id);
    if (game.outcome !== 'abandoned' && Array.isArray(p.quirks)) setQuirks(c, p.quirks);
    if (game.outcome === 'abandoned') {
      c.demoralized = DEMORALIZED_GAMES;
      setInjuries(c, p.injuries, p.dead ? REVIVED_MAX_TIER : DEATHS_DOOR);
    } else if (p.dead) {
      c.down = { game: game.id ?? null, monster: game.monster ?? null, at: game.at ?? new Date().toISOString() };
      setInjuries(c, p.injuries);
      fallen.push(c.id);
    } else setInjuries(c, p.injuries);
  }
  restOthers(roster, played, game.heal !== false);
  return { fallen };
}

const setQuirks = (c, quirks) => {
  if (quirks.length) c.quirks = JSON.parse(JSON.stringify(quirks)); else delete c.quirks;
};

// Bring a fallen investigator back (the Obols are paid by the caller): their wounds closed to REVIVED_MAX_TIER, and
// a quirk for the trouble (cards/quirks.js; none past the cap). `r`: the random source. Returns the character
// (reviveWithQuirk also says which quirk they gained).
export function revive(roster, id, r = Math.random) {
  return reviveWithQuirk(roster, id, r)?.character ?? null;
}
// The same, returning { character, quirk } (quirk: the card gained, or null).
export function reviveWithQuirk(roster, id, r = Math.random) {
  const c = findInRoster(roster, id);
  if (!c?.down) return null;
  const at = c.down.game ?? null;
  delete c.down;
  setInjuries(c, c.injuries, REVIVED_MAX_TIER);
  const quirk = gainQuirk(c, r, { from: 'death', at });
  return { character: c, quirk };
}
// Not revived: to the Graveyard.
export function layToRest(roster, id) {
  const c = findInRoster(roster, id);
  if (!c?.down) return null;
  const { down } = c;
  delete c.down; delete c.injuries; delete c.demoralized;
  return bury(roster, id, { at: down.at, monster: down.monster ?? undefined, game: down.game ?? undefined });
}

// The survivor a won hunt of `stars` saves: on a look the roster doesn't have yet where it can.
export function rewardSurvivor(roster, stars, seed) {
  const have = new Set([...roster.characters, ...roster.graveyard].map((c) => c.template ?? c.model));
  const fresh = TEMPLATES.filter((t) => !have.has(t.id));
  const pool = fresh.length ? fresh : TEMPLATES;
  const template = pool[(seed >>> 0) % pool.length].id;
  let c = generateSurvivor(seed, stars, { template, taken: have });
  for (let k = 1; [...roster.characters, ...roster.graveyard].some((x) => x.id === c.id); k++) c = generateSurvivor((seed + k) >>> 0, stars, { template, taken: have });
  return c;
}

// Make every roster character (and the Graveyard's) findable by id.
export function registerRoster(roster) {
  for (const c of [...roster.characters, ...roster.graveyard]) CHARACTER_BY_ID[c.id] = c;
}
// And take them out again (another profile's roster comes in): the starters go back to the printed four.
export function unregisterRoster(roster) {
  for (const c of [...roster.characters, ...roster.graveyard]) {
    const base = CHARACTERS.find((x) => x.id === c.id);
    if (base) CHARACTER_BY_ID[c.id] = base; else delete CHARACTER_BY_ID[c.id];
  }
}
