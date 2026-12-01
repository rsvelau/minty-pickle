// The roster: the investigators you have (designer, 2026-12-01). It starts with the four starters (Mikey, Dylan,
// Monica and Susan: cards/characters.js CHARACTERS); every won hunt adds a survivor (cards/survivors.js). At most
// ROSTER_MAX: past that, someone has to be retired to make room (the starters too). An investigator who dies on
// a mission and isn't revived right after it goes to the Graveyard, for good.
//
// Pure data, kept on the device by the app (core/storage.js roster):
//   { version, characters: [character...], graveyard: [character + { fallen: { at, monster?, game? } }...] }
// A character is the shape of CHARACTERS: { id, name, model, stats, ... } (survivors add template, survivor).
// registerRoster() puts everyone in CHARACTER_BY_ID, the one lookup the rest of the game reads (a saved game also
// carries its own players' characters: rules.js state.characters, so it loads after a retirement).
import { CHARACTERS, CHARACTER_BY_ID } from './cards/characters.js';

export const ROSTER_MAX = 30;
export const ROSTER_VERSION = 1;

const copy = (c) => JSON.parse(JSON.stringify(c));

// A new roster: the four starters.
export function newRoster() {
  return { version: ROSTER_VERSION, characters: CHARACTERS.map((c) => ({ ...copy(c), starter: true })), graveyard: [] };
}

// A stored roster, checked (anything malformed is dropped; nothing stored: a new one).
export function readRoster(stored) {
  if (!stored || typeof stored !== 'object' || !Array.isArray(stored.characters)) return newRoster();
  const ok = (c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.stats && typeof c.stats === 'object';
  const seen = new Set();
  const uniq = (c) => (seen.has(c.id) ? false : (seen.add(c.id), true));
  return {
    version: ROSTER_VERSION,
    characters: stored.characters.filter(ok).filter(uniq).slice(0, ROSTER_MAX),
    graveyard: (Array.isArray(stored.graveyard) ? stored.graveyard : []).filter(ok).filter(uniq),
  };
}

export const rosterFull = (roster) => roster.characters.length >= ROSTER_MAX;
export const findInRoster = (roster, id) => roster.characters.find((c) => c.id === id) ?? null;

// Add a character: { ok } or { ok: false, error } (full, or already in it).
export function addToRoster(roster, c) {
  if (!c?.id) return { ok: false, error: 'not a character' };
  if (findInRoster(roster, c.id)) return { ok: false, error: `${c.name} is already on the roster` };
  if (rosterFull(roster)) return { ok: false, error: `the roster is full (${ROSTER_MAX}): retire someone first` };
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

// Make every roster character (and the Graveyard's) findable by id.
export function registerRoster(roster) {
  for (const c of [...roster.characters, ...roster.graveyard]) CHARACTER_BY_ID[c.id] = c;
}
