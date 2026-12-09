// The profile being played on this device (game/profile.js; core/storage.js profiles), loaded at start: the last
// one played, else the first, else a new "Player 1" (taking over the roster and saves from before profiles).
// Its roster is registered in the character lookup; every change is saved at once.
import { storage } from '../app/config.js';
import { newProfile, readProfile, cleanName, PROFILE_VERSION } from '../game/profile.js';
import { registerRoster, unregisterRoster } from '../game/roster.js';

const LAST = 'lastProfile';
let profile = null;

function load(id) {
  const p = readProfile(storage.profiles.get(id));
  if (!p) return null;
  if (profile) unregisterRoster(profile.roster);
  profile = p;
  registerRoster(profile.roster);
  storage.prefs.set(LAST, profile.id);
  return profile;
}

// Home Base (designer, 2026-12-08: docs/HOME_BASE_SPEC.md §1): existing saves are deleted, no migration. Profiles
// from before (version 1), their saves, and the roster and saves from before profiles are cleared once.
function purgeOld() {
  for (const e of storage.profiles.list()) {
    const stored = storage.profiles.get(e.id);
    if (stored?.version === PROFILE_VERSION) continue;
    for (const s of storage.saves.list()) if (s.id.startsWith(`${e.id}.`)) storage.saves.remove(s.id);
    storage.profiles.remove(e.id);
  }
  for (const old of ['autosave', 'slot1', 'slot2', 'slot3']) if (storage.saves.get(old)) storage.saves.remove(old);
}
// A new campaign: the four starters, no Obols, a level-1 base.
function firstProfile() {
  const p = newProfile('Player 1');
  storage.profiles.put(p, p.id);
  return p.id;
}

export function currentProfile() {
  if (profile) return profile;
  purgeOld();
  const last = storage.prefs.get(LAST);
  if (last && load(last)) return profile;
  const any = storage.profiles.list()[0];
  if (any && load(any.id)) return profile;
  return load(firstProfile());
}
export function saveProfile() {
  if (!profile) return false;
  profile.updated = new Date().toISOString();
  registerRoster(profile.roster);
  return !!storage.profiles.put(profile, profile.id);
}
export const listProfiles = () => storage.profiles.list();
export function switchProfile(id) {
  if (profile?.id === id) return profile;
  if (profile) saveProfile();
  return load(id);
}
export function createProfile(name) {
  const p = newProfile(name);
  storage.profiles.put(p, p.id);
  return switchProfile(p.id);
}
export function renameProfile(id, name) {
  const p = id === profile?.id ? profile : readProfile(storage.profiles.get(id));
  if (!p) return;
  p.name = cleanName(name);
  if (p === profile) saveProfile(); else storage.profiles.put(p, p.id);
}
// Delete a profile and its saves (the one being played: another is loaded, or a fresh one made).
export function deleteProfile(id) {
  for (const s of storage.saves.list()) if (s.id.startsWith(`${id}.`)) storage.saves.remove(s.id);
  storage.profiles.remove(id);
  if (profile?.id === id) {
    unregisterRoster(profile.roster);
    profile = null;
    storage.prefs.set(LAST, null);
    const any = storage.profiles.list()[0];
    if (!any || !load(any.id)) { const p = newProfile('Player 1'); storage.profiles.put(p, p.id); load(p.id); }
  }
}
// Save slots belong to a profile: "<profile id>.autosave", "<profile id>.slot1"...
export const saveId = (slot) => `${currentProfile().id}.${slot}`;
