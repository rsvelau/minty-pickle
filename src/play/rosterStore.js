// The roster on this device (game/roster.js; core/storage.js roster): loaded once, registered in the character
// lookup, saved after every change.
import { storage } from '../app/config.js';
import { readRoster, registerRoster, addToRoster } from '../game/roster.js';
import { generateSurvivor } from '../game/cards/survivors.js';

let roster = null;
export function getRoster() {
  if (!roster) {
    roster = readRoster(storage.roster.get());
    registerRoster(roster);
    storage.roster.set(roster);
  }
  return roster;
}
export function saveRoster() {
  if (!roster) return;
  registerRoster(roster);
  storage.roster.set(roster);
}
// (For testing until hunts give survivors: window.__addSurvivor(stars) deals one onto the roster.)
if (typeof window !== 'undefined') {
  window.__addSurvivor = (stars = 1) => {
    const c = generateSurvivor((Math.random() * 2 ** 32) >>> 0, stars);
    const r = addToRoster(getRoster(), c);
    if (r.ok) saveRoster();
    return r.ok ? c : r.error;
  };
}
