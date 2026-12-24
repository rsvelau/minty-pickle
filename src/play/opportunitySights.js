// The Opportunities (docs/EVENT_SCENES.md): the pure part. An Opportunity is something a person left behind that helps:
// always ordinary, never supernatural (designer, 2026-12-24). Found, held while the player chooses, then used or let be:
// the same shape as a Cursed Object (cursedSights.js).
export const OPPORTUNITY_PROPS = 'opportunity-props';
export const OPPORTUNITY_PARTS = new Set(['wardrobe', 'leafl', 'leafr', 'den', 'flap', 'confessional', 'curtain', 'cart', 'sheets', 'hatch', 'lid',
  'stool', 'milkcrate', 'pencil', 'hymnboard', 'shelving', 'shutters', 'windowkit', 'board', 'hammer', 'keyhook', 'keys', 'salesign']);

const both = (n) => ({ full: n, short: `${n}_Short` });
export const OPPORTUNITIES = {
  'hiding-spot': {
    name: 'hiding', leave: 'Leave_Hide', let: 'later',
    clips: { find: both('Find_Hide'), other: both('Find_Hide_Low'), hold: 'Hold_Hide', use: both('Use_Hide'), out: 'Out_Hide' },
    endings: ['use'], ending: () => 'use',
    says: () => 'Out of sight, for up to 2 rounds',
    good: () => true,
    rule: 'Good for one use: hide here for up to 2 rounds',
    review: [{ choice: 'hide' }], reviewLeave: { choice: 'later' },
  },
  // `late`: the answer it has after midnight.
  'message-cypher': {
    name: 'cypher', leave: 'Leave_Cypher', leaveOther: 'Leave_Cypher_Up',
    clips: { find: both('Find_Cypher'), other: both('Find_Cypher_Up'), hold: 'Hold_Cypher', use: both('Use_Cypher'), late: both('Use_Cypher_Late') },
    endings: ['use', 'late'], ending: (a) => (a.late ? 'late' : 'use'),
    says: (a) => (a.late ? 'Its weakness, for everyone to hear' : 'Decoded: a piece of evidence'),
    good: () => true,
    review: [{ choice: 'use' }, { choice: 'use', late: true }], reviewLeave: { choice: 'skip' },
  },
  'wooden-boards': {
    name: 'boards', leave: 'Leave_Boards',
    clips: { find: both('Find_Boards'), hold: 'Hold_Boards', use: both('Use_Boards'), bar: both('Bar_Boards') },
    endings: ['use', 'bar'], ending: (a) => (a.late ? 'bar' : 'use'),
    says: (a) => (a.late ? 'Boarded up: it can’t use the doors here this round' : 'Every corner of the building searched'),
    good: () => true,
    review: [{ choice: 'use' }, { choice: 'use', late: true }], reviewLeave: { choice: 'skip' },
  },
  // Nothing to choose: they find the keys (or are told where they are), and the camera goes to it.
  'decrepit-truck': {
    name: 'truck', clips: { find: both('Find_Truck') }, endings: [], ending: () => 'find',
    says: () => 'A truck, on the nearest road', good: () => true,
    review: [{}],
  },
};
// Getting into the truck: a scene of its own, at its door (play.js 'truckBoard').
export const BOARDING = { id: 'boarding', act: 'boarding', shot: 'truck-board', words: {}, clips: both('Board_Truck') };
// `made`: which one it is (hideouts.js). `near`: metres from the finder's feet to its middle. `way`: how high they are on
// the way in, [how far in 0-1, metres]. `deep`: how much further back
// they sit; `gone`: out of sight before it's shut (its cover comes down over them). `other`: found by the clip's other way (here: lifted from the ground).
const spot = (id, at, what, near, way, more = {}) => ({ id, at, made: id, what, near, way, words: {}, ...more });
export const OPPORTUNITY_SIGHTS = {
  'hiding-spot': [
    spot('wardrobe', ['indoor'], 'A wardrobe', 1.06, [[0, 0], [0.45, 0.11], [1, 0.11]]),
    spot('den', ['street', 'ground', 'outdoor'], 'Crates under a tarp', 1.16, [[0, 0], [1, 0]]),
    spot('confessional', ['church'], 'The confessional', 1.12, [[0, 0], [0.45, 0.13], [1, 0.13]]),
    spot('cart', ['hotel'], "The hotel's laundry cart", 1.0, [[0, 0], [0.3, 0.36], [0.65, 0.36], [1, 0.16]], { deep: 0.16, gone: 0.55 }),
    spot('hatch', ['bar'], 'The cellar hatch', 1.12, [[0, 0], [0.4, 0.08], [0.6, 0], [1, -1.4]], { other: true }),
  ],
  // `page`: what's drawn on it (eventArt.js); `from`: where it is [x, y, z], `up`: standing, not lying; `size` metres; `seat`: what they sit on.
  'message-cypher': [
    { id: 'crossword', at: ['indoor'], what: 'A crossword somebody never finished, letters ringed', stand: 'table', page: 'crossword', from: [0, 0.752, 0.6], size: [0.21, 0.27], seat: 'stool', words: {} },
    { id: 'phonebox', at: ['street', 'ground', 'outdoor'], what: 'A note taped inside a phone box', stand: 'phone', page: 'note', from: [0, 1.29, 0.64], up: true, other: true, size: [0.19, 0.25], seat: 'milkcrate', words: { sign: 'PHONE' } },
    { id: 'book', at: ['library', 'curio', 'mansion'], what: 'A library book, words underlined', stand: 'table', page: 'book', from: [0, 0.752, 0.6], size: [0.3, 0.22], seat: 'stool', words: {} },
    { id: 'hymns', at: ['church', 'funeral'], what: "Hymn numbers that don't add up", stand: 'hymnboard', art: 'hymns', page: 'numbers', from: [0.0, 1.13, 0.68], up: true, other: true, size: [0.19, 0.23], seat: 'stool', words: {} },
  ],
  'wooden-boards': [
    { id: 'shelves', at: ['indoor'], what: 'Shelves somebody never finished', stand: 'shelving', words: {} },
    { id: 'shutters', at: ['street', 'ground', 'outdoor'], what: 'A storm-shutter kit, never put up', stand: 'shutters', words: { sign: 'BEFORE THE BIG ONE' } },
    { id: 'window', at: ['market', 'boutique', 'curio', 'pharmacy', 'cafe', 'bar'], what: "A shop's window kit, for the day it closed", stand: 'windowkit', words: { sign: 'CLOSING DOWN' } },
  ],
  'decrepit-truck': [
    { id: 'hook', at: ['indoor'], what: 'A set of keys on a hook', stand: 'keyhook', loose: 'keys', words: { sign: 'OLD TRUCK - TAKE IT' } },
    { id: 'sign', at: ['street', 'ground', 'outdoor'], what: 'A sign at the roadside, the keys tied to it', stand: 'salesign', loose: 'keys', words: { sign: 'RUNS GOOD\n$200' } },
  ],
};
