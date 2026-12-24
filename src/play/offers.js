// The scenes that stop for a choice: Cursed Objects and Opportunities. Which clip plays when. Pure.
import { CURSED } from './cursedSights.js';
import { OPPORTUNITIES } from './opportunitySights.js';

export const OFFERS = { ...CURSED, ...OPPORTUNITIES };
// The clip for a part of a scene: 'find', 'leave' or one of its endings. (`sight.low`: found on the ground.)
export function offerClip(id, part, short, sight = null) {
  const o = OFFERS[id];
  if (part === 'leave') return o.leave ?? 'Leave_Plain';
  return ((part === 'find' && sight?.low && o.clips.low) || o.clips[part])[short ? 'short' : 'full'];
}
export const offerPart = (id, answer) => (answer.choice === (OFFERS[id].let ?? 'skip') ? 'leave' : OFFERS[id].ending(answer));
// What plays for an answer, one clip after another.
export const offerClips = (id, answer, short) => { const part = offerPart(id, answer); return [offerClip(id, part, short), ...(part === 'leave' ? [] : OFFERS[id].after?.(answer) ?? [])]; };
