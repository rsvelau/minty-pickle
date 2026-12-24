// What an Attack Obol looks like (docs/ATTACK_SCENES.md): the ways something unseen strikes, by damage type and place. The
// clips are tools/blender/make_event_anims_8.py, the props and lights attackActs.js; play.js runs it as an event scene.
// Pure. What's shown rests only on what the team is told anyway: the type, the tier, the place, what came of it.
import { TIER_INFO } from '../game/attackTiers.js';
import { placesOf } from './eventSights.js';

export const ATTACK = 'attack-obol';         // the scene's id
const OUT = ['street', 'ground'], ANY = ['indoor', ...OUT], SHELVED = ['library', 'curio', 'market', 'pharmacy', 'boutique'];
const s = (type, how, id, at, what, more = {}) => ({ id: `${type}-${how.toLowerCase()}-${id}`, type, how, at, what, words: {}, act: `attack-${type}`, shot: `attack-${how.toLowerCase()}`, ...more });

// `thing`: a prop that is caught up in it. Physical moves things; Mental touches nothing but them; Spiritual stirs only the air.
export const ATTACK_SIGHTS = [
  s('P', 'Thrown', 'chair', ['indoor'], 'Hauled back over a chair and flung down', { thing: 'chair' }),
  s('P', 'Thrown', 'bins', OUT, 'Hauled back into the dustbins and flung down', { thing: 'bins' }),
  s('P', 'Dragged', 'rug', ['indoor'], 'Feet from under them, and off along the rug', { thing: 'rug' }),
  s('P', 'Dragged', 'leaves', OUT, 'Feet from under them, and off through the leaves', { thing: 'leaf' }),
  s('P', 'Shoved', 'newsbox', ['street'], 'A newspaper box comes along the pavement at them', { thing: 'newsbox', words: { sign: 'DAILY NEWS' } }),
  s('P', 'Shoved', 'bench', ['ground'], 'A bench comes across the ground at them', { thing: 'bench', side: true }),
  s('P', 'Shoved', 'shelves', SHELVED, 'A bookcase comes off the wall at them', { thing: 'shelves' }),
  s('P', 'Shoved', 'pew', ['church', 'funeral'], 'A pew comes across the aisle at them', { thing: 'pew', side: true }),
  s('P', 'Shoved', 'gurney', ['hospital'], 'A stretcher comes down the ward at them', { thing: 'gurney' }),
  s('P', 'Shoved', 'table', ['hotel', 'mansion', 'bar', 'cafe', 'apartments'], 'A table comes across the floor at them', { thing: 'table' }),
  s('M', 'Whisper', 'ears', ANY, 'At one ear, at the other, and then inside'),
  s('M', 'Puppet', 'hand', ANY, 'Their own hand comes up and takes them by the face'),
  s('M', 'Vertigo', 'floor', ['indoor'], 'The floor tips up, and nobody else’s does'),
  s('M', 'Vertigo', 'sky', OUT, 'Nothing under them but the sky'),
  s('S', 'Through', 'back', ANY, 'In at the back and out at the chest'),
  s('S', 'Lifted', 'nave', ['church', 'mansion', 'funeral'], 'Off the floor, under the high ceiling, by the breastbone'),
  s('S', 'Lifted', 'leaves', OUT, 'Off the ground, and the leaves with them', { thing: 'leaf' }),
  s('S', 'Weighed', 'room', ['indoor'], 'The whole weight of the house on their back'),
  s('S', 'Weighed', 'earth', OUT, 'The ground wants them', { thing: 'leaf' }),
];
export const attackSight = (id) => ATTACK_SIGHTS.find((x) => x.id === id) ?? null;

// Everything that can happen to someone struck by `type` there.
export const attackSightsAt = (type, grid, cell) => { const here = placesOf(grid, cell); return ATTACK_SIGHTS.filter((x) => x.type === type && x.at.some((p) => here.includes(p))); };
// One of them, never the way it came last time if there's another (`last`: the `how` of the one before).
export function attackSightFor(type, grid, cell, seed = 0, last = null) {
  const all = attackSightsAt(type, grid, cell), fresh = all.filter((x) => x.how !== last), list = fresh.length ? fresh : all;
  return list[Math.abs(seed | 0) % Math.max(1, list.length)] ?? null;
}

const FALLS = new Set(['dying', 'dead', 'killed']);
export const falls = (outcome) => FALLS.has(outcome);
// Did it get through?
export const lands = (outcome) => outcome === 'injured' || falls(outcome);
// The scene's clips, in order. e: { type, tier, outcome, rises } (`rises`: a raider with a body comes up after it).
export function attackClips(sight, { type, tier, outcome, rises = false }, short) {
  const list = tier === 'sluggish' ? [`Feeble_${type}`] : [`Omen_${sight.how}`, lands(outcome) ? `Blow_${sight.how}` : `Ward_${type}`];
  if (rises && !falls(outcome) && (tier === 'savage' || tier === 'devastating')) list.push(tier === 'savage' ? 'Rise_Savage' : 'Rise_Devastating');
  return short ? list.map((c) => `${c}_Short`) : list;
}
// How hard, 0 to 1: how far they go, how much light and dust there is.
export const FORCE = { sluggish: 0.15, normal: 0.5, savage: 0.75, devastating: 1 };
// The line under it.
export const attackLine = (tier, line) => (TIER_INFO[tier] ? `${TIER_INFO[tier].label}. ${line}` : line);
