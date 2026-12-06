// Profiles (designer, 2026-12-01): each is one campaign, from the four starters up. A profile holds its own roster
// (game/roster.js), a tally, the game it has under way and anything a finished game still asks of the player.
//
//   { version, id, name, created, updated,
//     roster,                       game/roster.js
//     tally: { games, wins, losses, abandoned },
//     obols,                        the purse: Obols, the game's currency, kept between games (designer, 2026-12-02)
//     active: { id, characters: [ids], toc?: [ids], monster? } | null,   the game being played (its saves carry
//                                   state.gameId); toc: who sits in the van (game/toc.js)
//     tocSeats,                     TOC seats the profile has (game/toc.js tocSeats: kept if the roster rank drops)
//     pending: { game, outcome, monster, stars, survivor?, fallen: [ids], earned: { carried, bonus, stolen? } } | null,
//                                   rewards and revivals not yet decided (shown before anything else)
//     settled: [game ids] }         the last games settled (a save of one loaded again doesn't count twice)
//
// Pure data; the app keeps profiles on the device (core/storage.js profiles, play/profileStore.js).
import { stolenObols } from './redMonarch.js';
import { rescuedCharacters } from './rescue.js';
import { tocSeats } from './toc.js';
import { newRoster, readRoster, settleGame, rewardSurvivor, reviveWithQuirk, layToRest, revivalCost, findInRoster, addToRoster, retire, DEMORALIZED_GAMES, REVIVED_MAX_TIER } from './roster.js';

export const PROFILE_VERSION = 1;
const SETTLED_KEEP = 50;

// The purse (designer, 2026-12-02): win, and every Obol your roster's investigators still hold at the end comes
// home (any colour: after a game they are just Obols), plus a bonus for the monster's stars. Lose, and none do.
export const STAR_BONUS = { 1: 0, 2: 5, 3: 10, 4: 15, 5: 20 };
export const starBonus = (stars) => STAR_BONUS[Math.max(1, Math.min(5, stars | 0))] ?? 0;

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
    obols: 0,
    tocSeats: 0,
    active: null, pending: null, settled: [],
  };
}
// The TOC's seats, brought up to the roster's rank (never down: designer, 2026-12-05). Returns the count.
export function refreshSeats(profile) {
  profile.tocSeats = tocSeats(profile);
  return profile.tocSeats;
}
export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Player';

// A stored profile, checked.
export function readProfile(stored) {
  if (!stored || typeof stored !== 'object' || typeof stored.id !== 'string') return null;
  const p = newProfile(stored.name, { id: stored.id, roster: stored.roster });
  p.created = stored.created ?? p.created;
  p.updated = stored.updated ?? p.updated;
  p.tally = { ...p.tally, ...(stored.tally ?? {}) };
  p.obols = Math.max(0, Number(stored.obols) | 0);
  p.active = stored.active && typeof stored.active.id === 'string' ? stored.active : null;
  p.pending = stored.pending && typeof stored.pending.game === 'string' ? stored.pending : null;
  p.settled = Array.isArray(stored.settled) ? stored.settled.slice(-SETTLED_KEEP) : [];
  p.tocSeats = Math.max(0, Number(stored.tocSeats) | 0);
  refreshSeats(p);
  return p;
}

// A game starts: it's the profile's game under way (one that was still under way is abandoned first: returns
// what settling it did, or null).
export function beginGame(profile, { id, characters, toc = [], monster = null }) {
  let abandoned = null;
  if (profile.active && profile.active.id !== id) abandoned = abandonGame(profile);
  profile.active = { id, characters: [...characters].filter(Boolean), monster };
  const seated = [...toc].filter((t) => t && !profile.active.characters.includes(t));
  if (seated.length) profile.active.toc = seated;
  return abandoned;
}

// The game under way is given up: everyone hunting in it Demoralized (the TOC never is: it just counts as playing).
export function abandonGame(profile, players = null) {
  const a = profile.active;
  if (!a) return null;
  profile.active = null;
  if (profile.settled.includes(a.id)) return null;
  const out = settleGame(profile.roster, {
    id: a.id, outcome: 'abandoned', seated: a.toc ?? [],
    players: players ?? a.characters.map((character) => ({ character, injuries: findInRoster(profile.roster, character)?.injuries })),
  });
  profile.tally.abandoned++;
  markSettled(profile, a.id);
  return { ...out, characters: a.characters };
}
const markSettled = (profile, id) => { profile.settled = [...profile.settled.filter((x) => x !== id), id].slice(-SETTLED_KEEP); };

// A finished game (state: the rules state at the end). Settles the roster, fills the purse, deals the survivor of a win, and
// leaves the choices (pending) for the player. Returns the game's record (survivor, fallen, what the purse gained; it is
// also profile.pending while there is something to decide), or null (not this profile's game, or already settled).
// `stars`: the monster's stars; `seed`: for the survivor (default: random).
export function finishGame(profile, state, { stars = 1, monster = null, seed = (Math.random() * 2 ** 32) >>> 0 } = {}) {
  const id = state?.gameId;
  if (!id || profile.settled.includes(id)) return null;
  const outcome = state.won ? 'won' : 'lost';
  // Quirks gained in the game (a Resurrect) come home with the character (state.characters: their game copy).
  const players = state.players.map((pl) => ({ character: pl.character, injuries: pl.injuries, dead: !!pl.dead,
    ...(Array.isArray(state.characters?.[pl.character]?.quirks) ? { quirks: state.characters[pl.character].quirks } : {}) }));
  const { fallen } = settleGame(profile.roster, { id, outcome, monster, players, seated: state.toc?.members ?? [] });
  if (profile.active?.id === id) profile.active = null;
  profile.tally.games++;
  profile.tally[state.won ? 'wins' : 'losses']++;
  markSettled(profile, id);
  // Into the purse (a win only): the Obols this profile's investigators hold, and the stars' bonus.
  const carried = state.won ? state.players.filter((pl) => findInRoster(profile.roster, pl.character))
    .reduce((n, pl) => n + (pl.inventory?.obolcraft?.length ?? 0), 0) : 0;
  // The Red Monarch's Goblins that got away took 5 Obols each from the bonus (redMonarch.js).
  const stolen = state.won ? Math.min(starBonus(stars), stolenObols(state)) : 0;
  const bonus = state.won ? starBonus(stars) - stolen : 0;
  profile.obols += carried + bonus;
  const record = {
    game: id, outcome, monster, stars,
    survivor: state.won ? rewardSurvivor(profile.roster, stars, seed) : null,
    // The survivors the team brought to the van (rescue.js), a win only: they come after the hunt's survivor.
    rescued: rescuedCharacters(state, stars).filter((c) => !findInRoster(profile.roster, c.id)),
    fallen, earned: { carried, bonus, ...(stolen ? { stolen } : {}) },
  };
  profile.pending = record;
  tidyPending(profile);   // nothing to decide (a loss with no one fallen): nothing pending
  return record;
}

// An online game's end (server/room.js results), for this player (`you`: their public id in the room). Only their
// own investigators count. The designer's online rules (2026-12-02): everyone on a winning team takes a copy of the
// same survivor; a player who dropped had a bot play their investigator, who is Demoralized afterwards and never
// dies for it (their wounds close to tier 2 if the bot's investigator fell). Returns the pending record, or null.
export function finishOnlineGame(profile, results, you) {
  const id = results?.gameId;
  if (!id || profile.settled.includes(id)) return null;
  const mine = (results.players ?? []).filter((p) => p.owner === you && findInRoster(profile.roster, p.character));
  if (!mine.length) return null;   // not one of ours in the game (watching): nothing to take home
  const players = mine.map((p) => (p.dropped
    ? { character: p.character, injuries: p.dead ? Object.fromEntries(Object.entries(p.injuries ?? {}).map(([t, v]) => [t, Math.min(v, REVIVED_MAX_TIER)])) : p.injuries, dead: false }
    : { character: p.character, injuries: p.injuries, dead: !!p.dead }));
  const outcome = results.won ? 'won' : 'lost';
  const { fallen } = settleGame(profile.roster, { id, outcome, monster: results.monster, players });
  for (const p of mine) if (p.dropped) findInRoster(profile.roster, p.character).demoralized = DEMORALIZED_GAMES;
  profile.tally.games++;
  profile.tally[results.won ? 'wins' : 'losses']++;
  markSettled(profile, id);
  const carried = results.won ? mine.reduce((n, p) => n + (p.obols | 0), 0) : 0;
  const bonus = results.won ? starBonus(results.stars) : 0;
  profile.obols += carried + bonus;
  const survivor = results.won && results.survivor ? JSON.parse(JSON.stringify(results.survivor)) : null;
  const record = { game: id, outcome, monster: results.monster, stars: results.stars, survivor, fallen, earned: { carried, bonus }, online: true };
  profile.pending = record;
  tidyPending(profile);
  return record;
}

// Leaving an online game before its end (the menu's Leave): the investigators this player brought are Demoralized at
// once (a bot plays them on; the designer's rule for a dropped player). If the results reach this player later (they
// rejoin), finishOnlineGame settles the rest. `ids`: their roster ids.
export function leaveOnlineGame(profile, ids) {
  for (const id of ids) { const c = findInRoster(profile.roster, id); if (c) c.demoralized = DEMORALIZED_GAMES; }
}

// The survivor of the pending reward: take them on (retiring `retireId` first if the roster is full), or let
// them go. Returns { ok, error? }.
export function takeSurvivor(profile, { retireId = null, decline = false } = {}) {
  const p = profile.pending;
  if (!p?.survivor && p?.rescued?.length) p.survivor = p.rescued.shift();
  if (!p?.survivor) return { ok: false, error: 'no survivor waiting' };
  if (!decline) {
    if (retireId) retire(profile.roster, retireId);
    const r = addToRoster(profile.roster, p.survivor);
    if (!r.ok) return r;
  }
  // Next: a survivor the team rescued, if any are waiting.
  p.survivor = p.rescued?.shift() ?? null;
  tidyPending(profile);
  refreshSeats(profile);   // a stronger roster may open a TOC seat
  return { ok: true };
}

// A fallen investigator: revived (if the Obols left cover their cost; they gain a quirk: `quirk` in the result,
// the card or null) or laid to rest.
export function decideFallen(profile, id, reviveThem, r = Math.random) {
  const p = profile.pending;
  if (!p?.fallen.includes(id)) return { ok: false, error: 'not waiting on a revival' };
  const c = findInRoster(profile.roster, id);
  if (reviveThem) {
    const cost = revivalCost(c);
    if (cost > profile.obols) return { ok: false, error: `reviving ${c.name} takes ${cost} Obols (${profile.obols} in the purse)` };
    profile.obols -= cost;
    const { quirk } = reviveWithQuirk(profile.roster, id, r);
    p.fallen = p.fallen.filter((x) => x !== id);
    tidyPending(profile);
    return { ok: true, quirk };
  }
  layToRest(profile.roster, id);
  p.fallen = p.fallen.filter((x) => x !== id);
  tidyPending(profile);
  return { ok: true };
}
// Survivor joined and the fallen settled: all done. (The survivor comes first, then the fallen.)
function tidyPending(profile) {
  const p = profile.pending;
  if (p && !p.survivor && p.rescued?.length) p.survivor = p.rescued.shift();
  if (p && !p.survivor && !p.fallen.length) profile.pending = null;
}
