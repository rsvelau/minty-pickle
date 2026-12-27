// The Umbra (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★★★, Spiritual, a cousin of the Shade (`cousinOf`). It learns
// your lights: each works on it once a night, so the team has to ration them. A plain Kill, no site needed.
//
// The rules (toughness 5; 7 in the dark, none in a light that is new to it):
//   Used to the Light   the first time a kind of light falls on it, that light exposes it for one round; then never again
//                    that night. In a light it is used to it has its plain toughness (5): not the dark's +2, no more.
//                    One light per card: a second torch is the same torch, the flashlight's beam and glare are one, so are
//                    the Flare Gun's two flares. All the town's own lights (lamps, rooms, headlights) are one together.
//   Eclipse          Pursue (6), Attack (7).
//   Swallow the Light everyone within 2: 4, or 6 for someone holding up a light it has been caught in.
//   Lengthen         teleports to the dark space nearest whoever is most alone, and Attack (5).
//
// "One round": caught on the team's turns, until that round is over; caught as it moves (it walks under a street lamp),
// through the whole of the next round, so that the team always gets turns at it.
//
// The designer's answers (2026-12-27): build it as written; no balance runs until the whole family is built.
// The numbers sit on the card (`umbra`). No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { litAt } from './light.js';
import { lightCovers } from './lights.js';
import { pillarLights } from './tocSkills.js';
import { shrineLit } from './synergies.js';
import { lampLights } from './brews.js';

export const UMBRA_DEFAULTS = { used: 2 };   // more damage to someone holding a light it knows (Swallow the Light)
export const umbraOf = (kind) => (MONSTER_BY_ID[kind]?.umbra ? { ...UMBRA_DEFAULTS, ...MONSTER_BY_ID[kind].umbra } : null);
export const isUmbra = (monster) => !!umbraOf(monster?.kind);

// Which light a light is, to it: the card it comes from.
const SAME = { glare: 'beam', signal: 'flare' };
export const lightKey = (kind) => SAME[kind] ?? kind;
const NAMES = { beam: 'the flashlight', torch: 'the torch', lantern: 'the lantern', candle: 'the candle', skull: 'the skull lantern', salt: 'the salt lamp', flare: 'the flare', road: 'the road flare',
  town: 'the town’s lights', pillar: 'the Pillar of Light', shrine: 'the shrine', oil: 'the lamp oil' };
const HELD = new Set(['torch', 'candle', 'skull', 'beam', 'glare']);   // a light in someone's hand

// Every light on this space right now, by key.
export function lightsOn(state, board, cell) {
  const out = new Set();
  for (const l of state.lights ?? []) if (lightCovers(state, board, l, cell)) out.add(lightKey(l.kind));
  if (pillarLights(state, cell)) out.add('pillar');
  if (shrineLit(state, board, cell)) out.add('shrine');
  if (lampLights(state, board, cell)) out.add('oil');
  if (litAt({ config: state.config, round: state.round, snuff: state.snuff }, board, cell)) out.add('town');   // (the town's alone: none of the team's in this state)
  return [...out];
}
// Has it been caught in this light already? Would it still work?
export const knows = (monster, key) => monster.seen?.[key] !== undefined;
export const worksOn = (state, monster, key) => !knows(monster, key) || state.round <= monster.seen[key];

// The light it stands in: 'lit' (exposed), 'used' (lit, but it is used to it) or 'dark'. Notes any light new to it.
export function readUmbra(state, board, monster) {
  const on = monster.pos >= 0 ? lightsOn(state, board, monster.pos) : [];
  for (const key of on) if (!knows(monster, key)) monster.seen = { ...monster.seen, [key]: state.round + (monster.moving ? 1 : 0) };
  monster.shadow = on.some((key) => worksOn(state, monster, key)) ? 'lit' : on.length ? 'used' : 'dark';
  return monster.shadow;
}

// Swallow the Light: how much more it does to this one (they are holding up a light it knows).
export const swallowMore = (state, monster, pl) => ((state.lights ?? []).some((l) => l.seat === pl.seat && HELD.has(l.kind) && l.until >= state.round && knows(monster, lightKey(l.kind)))
  ? umbraOf(monster.kind).used : 0);

// What the monster row shows.
export function umbraStatus(state, monster) {
  if (!isUmbra(monster)) return '';
  const keys = Object.keys(monster.seen ?? {});
  const now = keys.filter((k) => state.round <= monster.seen[k]), used = keys.filter((k) => state.round > monster.seen[k]);
  const list = (ks) => ks.map((k) => NAMES[k] ?? k).join(', ');
  return [now.length ? `Works this round: ${list(now)}` : '', used.length ? `Used to: ${list(used)}` : ''].filter(Boolean).join(' · ') || 'Every light still works on it';
}
