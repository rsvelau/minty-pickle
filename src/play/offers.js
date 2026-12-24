// The scenes that stop for a choice: Cursed Objects, Opportunities, the Hidden Passage, the survivors and the two places. Which clip plays when. Pure.
import { CURSED } from './cursedSights.js';
import { OPPORTUNITIES } from './opportunitySights.js';
import { PASSAGE } from './townSights.js';
import { SURVIVORS } from './survivorSights.js';
import { PLACES } from './placeSights.js';

export const OFFERS = { ...CURSED, ...OPPORTUNITIES, 'hidden-passage': PASSAGE, ...SURVIVORS, ...PLACES };
// The clip for a part of a scene: 'find', 'leave' or one of its endings. (`sight.other`: found by its other way.)
export function offerClip(id, part, short, sight = null) {
  const o = OFFERS[id];
  if (part === 'leave') return (sight?.other && o.leaveOther) || (o.leave ?? 'Leave_Plain');
  return ((part === 'find' && sight?.other && o.clips.other) || o.clips[part])[short ? 'short' : 'full'];
}
export const offerPart = (id, answer) => (answer.choice === (OFFERS[id].let ?? 'skip') ? 'leave' : OFFERS[id].ending(answer));
// What plays for an answer, one clip after another.
export const offerClips = (id, answer, short, sight = null) => { const part = offerPart(id, answer); return [offerClip(id, part, short, sight), ...(part === 'leave' ? [] : OFFERS[id].after?.(answer) ?? [])]; };
