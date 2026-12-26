// What a browser says an investigator is, checked and copied before the room uses it. Only fields the rules know come
// through, each within its range: a tampered or broken one can't crash the game, slip markup onto another player's
// screen, or carry grades that don't exist. A starter always has their own card's grades.
//
// A survivor's grades are taken at their word, as long as they are real grades: rosters live in each browser until
// there are accounts (docs/ONLINE.md, "Still to build"), so the server has nothing to compare them with.
import { STATS, GRADES, FAITH_DEFAULT, CHARACTERS } from '../src/game/cards/characters.js';
import { QUIRK_BY_ID, QUIRK_MAX } from '../src/game/cards/quirks.js';
import { SYNERGY_BY_ID, SYNERGY_MAX, POTENCIES } from '../src/game/cards/synergies.js';
import { RECIPE_BY_ID } from '../src/game/cards/recipes.js';
import { DEATHS_DOOR } from '../src/game/cards/injuries.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { HUNT_SYNERGIES } from '../src/game/home/synergies.js';
import { available } from '../src/game/roster.js';

const STARTER = new Map(CHARACTERS.map((c) => [c.id, c]));
const ID = /^[\w-]{1,64}$/;
const known = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);
const list = (v) => (Array.isArray(v) ? v.slice(0, 64) : []);
const once = (items, key = (x) => x) => [...new Map(items.map((x) => [key(x), x])).values()];

// A name as shown to everyone: no markup, no control characters.
// eslint-disable-next-line no-control-regex
export const cleanName = (s, max = 60, fallback = 'Player') => String(s ?? '').replace(/[<>&"`\u0000-\u001f\u007f]/g, '').trim().slice(0, max) || fallback;

// The investigator, cleaned, or null when it isn't one who can play.
export function cleanInvestigator(c) {
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !ID.test(c.id) || typeof c.name !== 'string') return null;
  if (!c.stats || typeof c.stats !== 'object' || !available(c)) return null;
  const card = STARTER.get(c.id);
  const stats = {};
  for (const { id } of STATS) {
    const g = card ? card.stats[id] : c.stats[id] ?? (id === 'faith' ? FAITH_DEFAULT : null);
    if (!GRADES.includes(g)) return null;
    stats[id] = g;
  }
  const name = cleanName(c.name, 60, 'Investigator');
  const out = { id: c.id, name, stats };
  if (typeof c.short === 'string') out.short = cleanName(c.short, 60, name);
  for (const k of ['model', 'template']) if (typeof c[k] === 'string' && ID.test(c[k])) out[k] = c[k];
  if (card) out.starter = true;
  const injuries = Object.fromEntries(['P', 'M', 'S'].map((t) => [t, Math.max(0, Math.min(DEATHS_DOOR, c.injuries?.[t] | 0))]));
  if (Object.values(injuries).some(Boolean)) out.injuries = injuries;
  const quirks = once(list(c.quirks).filter((q) => known(QUIRK_BY_ID, q?.id)).map((q) => ({ id: q.id, from: q.from === 'death' ? 'death' : 'survivor' })), (q) => q.id).slice(0, QUIRK_MAX);
  if (quirks.length) out.quirks = quirks;
  const synergies = once(list(c.synergies).filter((s) => known(SYNERGY_BY_ID, s?.id) && POTENCIES.includes(s.grade)).map((s) => ({ id: s.id, grade: s.grade })), (s) => s.id).slice(0, SYNERGY_MAX);
  if (synergies.length) out.synergies = synergies;
  if (Array.isArray(c.recipes)) out.recipes = once(list(c.recipes).filter((id) => known(RECIPE_BY_ID, id)));
  return out;
}

// What a player's Home Base sends with their investigators (game/profile.js onlineHome), cleaned the same way: real
// cards, curses, synergies and recipes only. Taken at its word otherwise, as survivors' grades are.
export function cleanHome(h) {
  if (!h || typeof h !== 'object') return null;
  const gear = once(list(h.gear).filter((g) => g && typeof g.character === 'string' && ID.test(g.character) && known(EQUIPMENT_BY_ID, g.id))
    .map((g) => ({ character: g.character, id: g.id, quality: Math.max(0, Math.min(2, g.quality | 0)), ...(known(QUIRK_BY_ID, g.curse) ? { curse: g.curse } : {}) })), (g) => g.character);
  const synergies = {};
  for (const id of HUNT_SYNERGIES) if (POTENCIES.includes(h.synergies?.[id])) synergies[id] = h.synergies[id];
  return { gear, synergies, recipes: once(list(h.recipes).filter((id) => known(RECIPE_BY_ID, id))) };
}
