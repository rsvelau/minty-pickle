// Profiles (designer, 2026-12-01): each is one campaign, from the four starters up. A profile holds its own roster
// (game/roster.js), a tally, the game it has under way and anything a finished game still asks of the player.
//
//   { version, id, name, created, updated,
//     roster,                       game/roster.js
//     tally: { games, wins, losses, abandoned },
//     active: { id, characters: [ids], monster? } | null,   the game being played (its saves carry state.gameId)
//     pending: { game, outcome, monster, stars, survivor?, fallen: [ids], obols } | null,
//                                   rewards and revivals not yet decided (shown before anything else)
//     settled: [game ids] }         the last games settled (a save of one loaded again doesn't count twice)
//
// Pure data; the app keeps profiles on the device (core/storage.js profiles, play/profileStore.js).
import { newRoster, readRoster, settleGame, rewardSurvivor, revive, layToRest, revivalCost, findInRoster, addToRoster, retire } from './roster.js';

export const PROFILE_VERSION = 1;
const SETTLED_KEEP = 50;

export const newGameId = () => `g-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export function newProfile(name = 'Player 1', { id, roster } = {}) {
  const now = new Date().toISOString();
  return {
    version: PROFILE_VERSION,
    id: id ?? `prof-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`,
    name: cleanName(name),
    created: now, updated: now,
    roster: roster ? readRoster(roster) : newRoster(),
    tally: { games: 0, wins: 0, losses: 0, abandoned: 0 },
    active: null, pending: null, settled: [],
  };
}
export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Player';

// A stored profile, checked.
export function readProfile(stored) {
  if (!stored || typeof stored !== 'object' || typeof stored.id !== 'string') return null;
  const p = newProfile(stored.name, { id: stored.id, roster: stored.roster });
  p.created = stored.created ?? p.created;
  p.updated = stored.updated ?? p.updated;
  p.tally = { ...p.tally, ...(stored.tally ?? {}) };
  p.active = stored.active && typeof stored.active.id === 'string' ? stored.active : null;
  p.pending = stored.pending && typeof stored.pending.game === 'string' ? stored.pending : null;
  p.settled = Array.isArray(stored.settled) ? stored.settled.slice(-SETTLED_KEEP) : [];
  return p;
}

// A game starts: it's the profile's game under way (one that was still under way is abandoned first: returns
// what settling it did, or null).
export function beginGame(profile, { id, characters, monster = null }) {
  let abandoned = null;
  if (profile.active && profile.active.id !== id) abandoned = abandonGame(profile);
  profile.active = { id, characters: [...characters].filter(Boolean), monster };
  return abandoned;
}

// The game under way is given up: everyone in it Demoralized.
export function abandonGame(profile, players = null) {
  const a = profile.active;
  if (!a) return null;
  profile.active = null;
  if (profile.settled.includes(a.id)) return null;
  const out = settleGame(profile.roster, {
    id: a.id, outcome: 'abandoned',
    players: players ?? a.characters.map((character) => ({ character, injuries: findInRoster(profile.roster, character)?.injuries })),
  });
  profile.tally.abandoned++;
  markSettled(profile, a.id);
  return { ...out, characters: a.characters };
}
const markSettled = (profile, id) => { profile.settled = [...profile.settled.filter((x) => x !== id), id].slice(-SETTLED_KEEP); };

// A finished game (state: the rules state at the end). Settles the roster, deals the survivor of a win, and
// leaves the choices (pending) for the player. Returns the pending record, or null (not this profile's game, or
// already settled).
// `stars`: the monster's stars; `seed`: for the survivor (default: random).
export function finishGame(profile, state, { stars = 1, monster = null, seed = (Math.random() * 2 ** 32) >>> 0 } = {}) {
  const id = state?.gameId;
  if (!id || profile.settled.includes(id)) return null;
  const outcome = state.won ? 'won' : 'lost';
  const players = state.players.map((pl) => ({ character: pl.character, injuries: pl.injuries, dead: !!pl.dead }));
  const { fallen } = settleGame(profile.roster, { id, outcome, monster, players });
  if (profile.active?.id === id) profile.active = null;
  profile.tally.games++;
  profile.tally[state.won ? 'wins' : 'losses']++;
  markSettled(profile, id);
  // The team's Obols at the end: what reviving can be paid with.
  const obols = state.players.reduce((n, pl) => n + (pl.inventory?.obolcraft?.length ?? 0), 0);
  profile.pending = {
    game: id, outcome, monster, stars,
    survivor: state.won ? rewardSurvivor(profile.roster, stars, seed) : null,
    fallen, obols,
  };
  return profile.pending;
}

// The survivor of the pending reward: take them on (retiring `retireId` first if the roster is full), or let
// them go. Returns { ok, error? }.
export function takeSurvivor(profile, { retireId = null, decline = false } = {}) {
  const p = profile.pending;
  if (!p?.survivor) return { ok: false, error: 'no survivor waiting' };
  if (!decline) {
    if (retireId) retire(profile.roster, retireId);
    const r = addToRoster(profile.roster, p.survivor);
    if (!r.ok) return r;
  }
  p.survivor = null;
  tidyPending(profile);
  return { ok: true };
}

// A fallen investigator: revived (if the Obols left cover their cost) or laid to rest.
export function decideFallen(profile, id, reviveThem) {
  const p = profile.pending;
  if (!p?.fallen.includes(id)) return { ok: false, error: 'not waiting on a revival' };
  const c = findInRoster(profile.roster, id);
  if (reviveThem) {
    const cost = revivalCost(c);
    if (cost > p.obols) return { ok: false, error: `reviving ${c.name} takes ${cost} Obols (${p.obols} left)` };
    p.obols -= cost;
    revive(profile.roster, id);
  } else layToRest(profile.roster, id);
  p.fallen = p.fallen.filter((x) => x !== id);
  tidyPending(profile);
  return { ok: true };
}
// Survivor joined and the fallen settled: all done. (The survivor comes first, then the fallen.)
function tidyPending(profile) {
  const p = profile.pending;
  if (p && !p.survivor && !p.fallen.length) profile.pending = null;
}
