// The roster being played: the current profile's (play/profileStore.js; game/roster.js).
import { currentProfile, saveProfile } from './profileStore.js';
import { addToRoster } from '../game/roster.js';
import { generateSurvivor } from '../game/cards/survivors.js';
import { DEV } from '../app/edition.js';

export const getRoster = () => currentProfile().roster;
export const saveRoster = () => saveProfile();

// Dev edition only: window.__addSurvivor(stars) deals one onto the roster.
if (DEV && typeof window !== 'undefined') {
  window.__addSurvivor = (stars = 1) => {
    const c = generateSurvivor((Math.random() * 2 ** 32) >>> 0, stars);
    const r = addToRoster(getRoster(), c);
    if (r.ok) saveRoster();
    return r.ok ? c : r.error;
  };
}
