// The survivors of the Decision cards (docs/EVENT_SCENES.md): the pure part. Two people acting together: the investigator's
// clips have the survivor's beside them (`theirs`), at the same moments. They stop for a choice, as a Cursed Object does
// (offers.js): met, then helped or left. Leaving is the same quiet walk away from any of them (designer, 2026-12-24).
//
// Each always looks like their card (designer): who that is, is the rules' to say (game/rescue.js SURVIVOR_SPEC `looks`).
import { SURVIVOR_SPEC } from '../game/rescue.js';

export const SURVIVOR_PROPS = 'survivor-props';
export const SURVIVOR_PARTS = new Set(['armband', 'gauze', 'walkie', 'pew', 'counter']);
export const CRUISER_PARTS = new Set(['shell', 'tyre']);      // (cruiser.glb's: also townVisits.js)

const both = (n) => ({ full: n, short: `${n}_Short` });
// `at` [x to the investigator's left, metres ahead] and `turn` (radians): where they are, as in make_event_anims_4.py. `rest`:
// how they stay while nobody has helped them. `wears`: what they have on afterwards: a part, on which bone, how far along it.
export const SURVIVORS = {
  'wounded-deputy': {
    name: 'deputy', at: [0.45, 0.445], turn: Math.PI - 0.5, rest: 'Deputy_Hurt',
    clips: { find: both('Find_Deputy'), hold: 'Hold_Deputy', live: both('Use_Deputy') },
    theirs: { find: both('Deputy_Met'), hold: 'Deputy_Hurt', live: both('Deputy_Helped'), leave: both('Reach_Out').full },
    leave: 'Leave_Someone', let: 'die', endings: ['live'], ending: () => 'live',
    wears: { part: 'armband', bone: 'upperarm_L', along: 0.15 },
    says: (a) => (a.got?.length ? `He’s with you, and gives you his ${a.got[0].label}` : 'He’s with you. He has nothing left to give'), good: () => true,
    review: [{ choice: 'live', got: [{ id: 'compact-revolver', label: 'Compact Revolver' }] }], reviewLeave: { choice: 'die' },
  },
};
export const lookOf = (id) => SURVIVOR_SPEC[id]?.looks?.[0] ?? null;
// The survivor's clip for a part of the scene.
export const theirClip = (id, part, short) => { const c = SURVIVORS[id].theirs[part]; return typeof c === 'string' ? c : c[short ? 'short' : 'full']; };

// `car`: his cruiser is what he's down against; `deep`: metres from its origin to the face he leans on, for the others.
export const SURVIVOR_SIGHTS = {
  'wounded-deputy': [
    { id: 'cruiser', at: ['street', 'ground', 'outdoor'], what: 'Down against his cruiser', car: true, words: {} },
    { id: 'hall', at: ['indoor'], what: 'He got as far as the sideboard', stand: 'sideboard', deep: 0.23, words: {} },
    { id: 'pew', at: ['church', 'funeral'], what: 'He got as far as the last pew', stand: 'pew', deep: 0.01, words: {} },
    { id: 'counter', at: ['bar', 'cafe', 'hotel', 'market', 'boutique', 'curio', 'pharmacy'], what: 'He got as far as the counter', stand: 'counter', deep: 0.02, words: {} },
  ],
};
