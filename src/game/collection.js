// The collection (designer, 2026-12-20): every card is hidden in the Card viewer until the team has met it. A
// monster counts once it is identified (named right, worked out from the evidence, or out at midnight; a Cleanup's
// from the start), or met on the board (a summoned minion, a raider at Home Base); an Equipment card once it is drawn,
// offered or held; an Event or Mindset once drawn; a piece of evidence once found; an Alchemy recipe once the
// Apothecary has it.
//
// profile.seen = { monsters, equipment, events, evidence, recipes }: arrays of ids (evidence: 'attack-<code>',
// 'obs-<code>', 'lair-<code>', the Card viewer's ids). Pure data.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';

export const SEEN_KINDS = ['monsters', 'equipment', 'events', 'evidence', 'recipes'];
export function readSeen(stored) {
  return Object.fromEntries(SEEN_KINDS.map((k) => [k, Array.isArray(stored?.[k]) ? [...new Set(stored[k].map(String))] : []]));
}
export function markSeen(profile, kind, ids) {
  profile.seen ??= readSeen(null);
  const list = profile.seen[kind] ?? (profile.seen[kind] = []);
  let added = 0;
  for (const id of ids) if (id && !list.includes(String(id))) { list.push(String(id)); added++; }
  return added;
}
export const isSeen = (profile, kind, id) => !!profile?.seen?.[kind]?.includes(String(id));

// What a game (its full rules state) has shown the team. Returns { monsters, equipment, events, evidence }.
export function seenInGame(state) {
  const out = { monsters: [], equipment: [], events: [], evidence: [] };
  if (!state) return out;
  const m = state.mystery;
  if (m?.monster && (m.revealed || m.identified || (m.guess && m.guess === m.monster) || state.startMode === 'midnight')) out.monsters.push(m.monster);
  for (const mo of state.monsters ?? []) for (const id of [mo.kind, mo.id, mo.card]) if (id && MONSTER_BY_ID[id]) out.monsters.push(id);
  for (const f of m?.found ?? []) out.evidence.push(`${f.kind === 'observation' ? 'obs' : f.kind}-${f.code}`);
  for (const pl of state.players ?? []) for (const it of pl.inventory?.equipment ?? []) if (EQUIPMENT_BY_ID[it.id]) out.equipment.push(it.id);
  for (const id of state.seenCards?.equipment ?? []) out.equipment.push(id);
  for (const id of state.seenCards?.events ?? []) out.events.push(id);
  for (const id of state.decks?.eventDiscard ?? []) out.events.push(id);
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])];
  return out;
}
// Take a game's sightings into the profile's collection. Returns how many cards were new.
export function observeGame(profile, state) {
  const s = seenInGame(state);
  return Object.entries(s).reduce((n, [k, ids]) => n + markSeen(profile, k, ids), 0);
}
