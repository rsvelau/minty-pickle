// The Opportunities (docs/EVENT_SCENES.md): the pure part. An Opportunity is something a person left behind that helps:
// always ordinary, never supernatural (designer, 2026-12-24). Found, held while the player chooses, then used or let be:
// the same shape as a Cursed Object (cursedSights.js).
export const OPPORTUNITY_PROPS = 'opportunity-props';
export const OPPORTUNITY_PARTS = new Set(['wardrobe', 'leafl', 'leafr', 'den', 'flap', 'confessional', 'curtain', 'cart', 'sheets', 'hatch', 'lid']);

const both = (n) => ({ full: n, short: `${n}_Short` });
export const OPPORTUNITIES = {
  'hiding-spot': {
    name: 'hiding', leave: 'Leave_Hide', let: 'later',
    clips: { find: both('Find_Hide'), low: both('Find_Hide_Low'), hold: 'Hold_Hide', use: both('Use_Hide'), out: 'Out_Hide' },
    endings: ['use'], ending: () => 'use',
    says: () => 'Out of sight, for up to 2 rounds',
    good: () => true,
    rule: 'Good for one use: hide here for up to 2 rounds',
    review: [{ choice: 'hide' }, { choice: 'hide' }, { choice: 'hide' }, { choice: 'later' }, { choice: 'hide' }],
  },
};
// `made`: which one it is (hideouts.js). `near`: metres from the finder's feet to its middle. `way`: how high they are on
// the way in, [how far in 0-1, metres]. `deep`: how much further back
// they sit. `low`: its cover is lifted from the ground.
const spot = (id, at, what, near, way, more = {}) => ({ id, at, made: id, what, near, way, words: {}, ...more });
export const OPPORTUNITY_SIGHTS = {
  'hiding-spot': [
    spot('wardrobe', ['indoor'], 'A wardrobe', 1.06, [[0, 0], [0.45, 0.11], [1, 0.11]]),
    spot('den', ['street', 'ground', 'outdoor'], 'Crates under a tarp', 1.2, [[0, 0], [0.3, -0.26], [0.7, -0.32], [1, -0.12]], { low: true }),
    spot('confessional', ['church'], 'The confessional', 1.12, [[0, 0], [0.45, 0.13], [1, 0.13]]),
    spot('cart', ['hotel'], "The hotel's laundry cart", 1.0, [[0, 0], [0.35, 0.62], [0.7, 0.62], [1, 0.18]], { deep: 0.16 }),
    spot('hatch', ['bar'], 'The cellar hatch', 1.12, [[0, 0], [0.4, 0.08], [0.6, 0], [1, -1.4]], { low: true }),
  ],
};
