// The two Decision cards that are places, not people (docs/EVENT_SCENES.md): the pure part. As in offers.js: what happens, then a choice.
const both = (n) => ({ full: n, short: `${n}_Short` });
export const PLACES = {
  'roof-collapse': {
    name: 'roof', leave: 'Leave_Roof', let: 'stay',
    clips: { find: both('Find_Roof'), hold: 'Hold_Roof', pass: both('Use_Roof') },
    endings: ['pass'], ending: () => 'pass',
    says: () => 'Through, before the rest came down', good: () => true,
    review: [{ choice: 'pass' }], reviewLeave: { choice: 'stay' },
  },
  // Before midnight and after, the same scene: only the rules differ. `heads`: they get to the door.
  'bumped-shelf': {
    name: 'shelf', let: 'none',
    clips: { find: both('Find_Shelf'), hold: 'Hold_Shelf', hide: both('Use_Shelf'), heads: both('Creep_Away'), tails: both('Creep_Caught') },
    endings: ['hide', 'heads', 'tails'], ending: (a) => (a.choice === 'hide' ? 'hide' : a.heads ? 'heads' : 'tails'),
    says: (a) => (a.choice === 'hide' ? 'Not a sound' : a.heads ? 'Heads: they slip away' : 'Tails: it heard'), good: (a) => a.choice === 'hide' || !!a.heads,
    review: [{ choice: 'hide' }, { choice: 'leave', heads: true }, { choice: 'leave', heads: false }],
  },
};
export const PLACE_SIGHTS = {
  'roof-collapse': [
    { id: 'door', at: ['indoor'], what: 'The ceiling comes down in the doorway', stand: 'doorway', words: {} },
    { id: 'porch', at: ['street', 'ground', 'outdoor'], what: 'The porch comes down on the way in', stand: 'doorway', words: {} },
  ],
  'bumped-shelf': [
    { id: 'shelf', at: ['indoor'], what: 'A jar, off the end of a shelf', stand: 'shelving', thing: 'jar', words: {} },
    { id: 'yard', at: ['street', 'ground', 'outdoor'], what: "A jar, off somebody's yard-sale shelves", stand: 'shelving', thing: 'jar', words: {} },
  ],
};
