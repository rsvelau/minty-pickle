// The survivors of the Decision cards (docs/EVENT_SCENES.md): the pure part. Two people acting together: the investigator's
// clips have the survivor's beside them (`theirs`), at the same moments. They stop for a choice, as a Cursed Object does
// (offers.js): met, then helped or left. Leaving is the same quiet walk away from any of them (designer, 2026-12-24).
//
// Each always looks like their card (designer): who that is, is the rules' to say (game/rescue.js SURVIVOR_SPEC `looks`).
import { SURVIVOR_SPEC } from '../game/rescue.js';

export const SURVIVOR_PROPS = 'survivor-props', SURVIVOR_STANDS = 'survivor-stands';
export const SURVIVOR_PARTS = new Set(['armband', 'gauze', 'walkie', 'beam', 'trunk', 'rubble', 'slats', 'cap', 'stole', 'mask', 'cuffs', 'jailtag', 'kitbox', 'kitlid', 'docbag',
  'flask', 'creeper', 'shopfront', 'shopleaf', 'doorway']);
export const STAND_PARTS = new Set(['pew', 'counter', 'lowwall', 'bicycle', 'gatepost', 'workbench', 'stallbench', 'spilled', 'bins', 'trolley', 'busstop', 'settle', 'sofa', 'picket',
  'dresser', 'roadblock', 'lockers', 'cot', 'lamppost', 'pulpit', 'soapbox', 'placard', 'altar', 'homealtar', 'wayside', 'sedan', 'generator']);
export const CRUISER_PARTS = new Set(['shell', 'tyre']);      // (cruiser.glb's: also townVisits.js)

const both = (n) => ({ full: n, short: `${n}_Short` });
// The clips of a scene that has nothing of its own but the helping: `up` with someone on their feet, or on the ground. `their`:
// what the survivor's are called; `left`: what they do when they're left (nothing: they stay as they were).
const scene = (mine, their, up, left) => ({
  clips: { find: both(up ? 'Find_Someone' : 'Find_Low'), hold: up ? 'Hold_Someone' : 'Hold_Low', live: both(`Use_${mine}`) },
  theirs: { find: `${their}_Loop`, hold: `${their}_Loop`, live: both(`${their}_Helped`), leave: left ?? `${their}_Loop` },
  rest: `${their}_Loop`, leave: up ? 'Leave_Stand' : 'Leave_Someone', let: 'die', endings: ['live'], ending: () => 'live', good: () => true,
  review: [{ choice: 'live' }], reviewLeave: { choice: 'die' },
});
const item = (id, label) => [{ id, label }];
const a = (x) => `${/^[aeiou]/i.test(x) ? 'an' : 'a'} ${x}`;
const names = (list) => list.map((x) => x.label).join(' and ');
const LOW = { at: [0.5, 0.95], turn: Math.PI + 0.9 };       // sat on the ground, their legs across in front of whoever kneels there
// `at` [x to the investigator's left, metres ahead] and `turn` (radians): where they are, as in make_event_anims_4.py to _6.py. `rest`:
// how they stay while nobody has helped them. `wears`: what they have on afterwards: a part, on which bone, how far along it
// (or `on` [x, y, z]); `dress`: the same, from the start. `mate`: the other of two.
export const SURVIVORS = {
  'wounded-deputy': {
    name: 'deputy', at: [0.45, 0.445], turn: Math.PI - 0.5, rest: 'Deputy_Hurt',
    clips: { find: both('Find_Deputy'), hold: 'Hold_Deputy', live: both('Use_Deputy') },
    theirs: { find: both('Deputy_Met'), hold: 'Deputy_Hurt', live: both('Deputy_Helped'), leave: 'Reach_Out' },
    leave: 'Leave_Someone', let: 'die', endings: ['live'], ending: () => 'live',
    wears: { part: 'armband', bone: 'upperarm_L', along: 0.15 },
    says: (a) => (a.got?.length ? `He’s with you, and gives you his ${a.got[0].label}` : 'He’s with you. He has nothing left to give'), good: () => true,
    review: [{ choice: 'live', got: item('compact-revolver', 'Compact Revolver') }], reviewLeave: { choice: 'die' },
  },
  'injured-survivor': {
    ...scene('Injured', 'Injured', false), name: 'injured', ...LOW,
    wears: { part: 'slats', bone: 'shin_L', along: 0.2 },
    says: () => 'On their feet, and with you',
  },
  'huddled-survivors': {
    ...scene('Huddled', 'Huddled', false), name: 'huddled', at: [0.05, 1.3], turn: Math.PI,
    says: (a) => (a.gave?.length ? `Out they come, holding on to the ${a.gave[0].label}` : 'Out they come'),
    review: [{ choice: 'live', gave: item('baseball-bat', 'Baseball Bat') }],
  },
  'insane-survivor': {
    ...scene('Insane', 'Insane', true, 'Reach_Stand'), name: 'insane', at: [0.04, 0.86], turn: Math.PI,
    says: () => 'It passes. They tell you what they saw',
  },
  'trapped-survivor': {
    ...scene('Trapped', 'Trapped', false, 'Reach_Prone'), name: 'trapped', at: [0.05, 1.55], turn: Math.PI,
    says: ({ got }) => (got?.length ? `Out, and with you. They had ${a(got[0].label)} on them` : 'Out, and with you'),
    review: [{ choice: 'live', got: item('crowbar', 'Crowbar') }],
  },
  'shaken-nurse': {
    ...scene('Nurse', 'Nurse', true, 'Reach_Stand'), name: 'nurse', at: [0.02, 0.9], turn: Math.PI,
    dress: [{ part: 'cap', bone: 'head', on: [0, 0.2, 0.045] }],
    says: () => 'Her hands are steady. She patches up whoever is near',
  },
  'drunk-groundskeeper': {
    ...scene('Drunk', 'Drunk', false), name: 'drunk', ...LOW,
    says: () => 'He’s with you, more or less, and so are his keys',
  },
  'priest-at-the-altar': {
    ...scene('Priest', 'Priest', false), name: 'priest', at: [0.64, 0.12], turn: 0,
    dress: [{ part: 'stole', bone: 'chest', on: [0, 0, 0] }],
    says: ({ got }) => (got?.length ? `He blesses you, and gives you ${a(got[0].label)}` : 'He blesses you'),
    review: [{ choice: 'live', got: item('ornamental-crucifix', 'Ornamental Crucifix') }],
  },
  'ranting-prophet': {
    ...scene('Prophet', 'Prophet', true, 'Prophet_Loop'), name: 'prophet', at: [0, 1.3], turn: Math.PI,
    says: () => 'Some of it makes sense: two suspects ruled out',
  },
  'elderly-couple': {
    ...scene('Couple', 'He', true, 'He_Left'), name: 'couple', at: [0.36, 0.9], turn: Math.PI,
    mate: { at: [-0.36, 0.9], turn: Math.PI, theirs: { find: 'She_Loop', hold: 'She_Loop', live: both('She_Helped'), leave: 'She_Left' }, rest: 'She_Loop' },
    says: (a) => (a.got?.length ? `They insist: ${names(a.got)}` : 'They’re with you, both of them'),
    review: [{ choice: 'live', got: [...item('kerosene-lantern', 'Kerosene Lantern'), ...item('holy-water-flask', 'Holy Water Flask')] }],
  },
  'night-shift-mechanic': {
    ...scene('Mechanic', 'Mechanic', false), name: 'mechanic', at: [0.5, 2.3], turn: Math.PI,
    says: () => 'He’ll have an old truck waiting on the nearest road',
  },
  'barricaded-shopkeeper': {
    ...scene('Shop', 'Shop', true), name: 'shopkeeper', at: [0.12, 1.75], turn: Math.PI, leave: 'Leave_Shop',
    says: () => 'Open, for anyone with nowhere to go: a Safe House',
  },
  'doctor-on-call': {
    ...scene('Doctor', 'Doctor', true, 'Reach_Stand'), name: 'doctor', at: [0.04, 0.92], turn: Math.PI,
    says: () => 'She sees to the worst of it, and comes with you',
  },
  'possessed-neighbour': {
    ...scene('Possessed', 'Possessed', true), name: 'possessed', at: [0, 1], turn: Math.PI,
    says: (a) => (a.gave?.length ? `It gave something away. It kept the ${a.gave[0].label}` : 'It talked too much: a piece of evidence'),
    review: [{ choice: 'live', gave: item('ornamental-crucifix', 'Ornamental Crucifix') }],
  },
  'sleepwalker': {
    ...scene('Sleeper', 'Sleep', true), name: 'sleeper', at: [0, 1.15], turn: Math.PI,
    theirs: { find: 'Sleep_Walk', hold: 'Sleep_Loop', live: 'Sleep_Walk', leave: 'Sleep_Loop' }, rest: 'Sleep_Loop',
    dress: [{ part: 'mask', bone: 'head', on: [0, 0.155, 0.1] }],
    says: () => 'He’ll walk to the van by himself, if nothing wakes him',
  },
  'escaped-inmate': {
    ...scene('Inmate', 'Inmate', true, 'Inmate_Left'), name: 'inmate', at: [0.02, 0.98], turn: Math.PI,
    dress: [{ part: 'cuffs', bone: 'forearm_L', on: [0, 0.235, 0] }, { part: 'cuffs', bone: 'forearm_R', on: [0, 0.235, 0] }, { part: 'jailtag', bone: 'chest', on: [0, -0.01, 0.145] }],
    says: (a) => (a.gave?.length ? `He has your ${a.gave[0].label}, and your back` : 'He has your back'),
    review: [{ choice: 'live', gave: item('crowbar', 'Crowbar') }],
  },
};
// (`hits`: the Possessed Neighbour's other way: the same scene, nothing held out.)
export const lookOf = (id) => SURVIVOR_SPEC[id]?.looks?.[0] ?? null;
// Who is with them, going by which of the looks they have.
export const mateOf = (id, model) => { const s = SURVIVOR_SPEC[id]; return s?.mates?.[Math.max(0, s.looks.indexOf(model))] ?? null; };
// The survivor's clip for a part of the scene (of the two, `who`'s).
export const theirClip = (id, part, short, who = SURVIVORS[id]) => { const c = who.theirs[part]; return typeof c === 'string' ? c : c[short ? 'short' : 'full']; };

// `car`: his cruiser is what he's down against. `stand`: what is behind them (`deep`: metres from its origin to the face the deputy leans on), or, by scene,
// in front; `also`: another part beside it.
const OUT = ['street', 'ground', 'outdoor'], SHOPS = ['bar', 'cafe', 'hotel', 'market', 'boutique', 'curio', 'pharmacy'], CHAPEL = ['church', 'funeral'];
const s = (id, at, what, stand, more = {}) => ({ id, at, what, stand, words: {}, ...more });
export const SURVIVOR_SIGHTS = {
  'wounded-deputy': [
    { id: 'cruiser', at: OUT, what: 'Down against his cruiser', car: true, words: {} },
    s('hall', ['indoor'], 'He got as far as the sideboard', 'sideboard', { deep: 0.23 }),
    s('pew', CHAPEL, 'He got as far as the last pew', 'pew', { deep: 0.01 }),
    s('counter', SHOPS, 'He got as far as the counter', 'counter', { deep: 0.02 }),
  ],
  'injured-survivor': [
    s('bicycle', OUT, 'Off their bicycle, against a wall', 'lowwall', { also: 'bicycle' }),
    s('hall', ['indoor'], 'Down against a sideboard', 'sideboard', { deep: 0.23 }),
    s('pew', CHAPEL, 'Down against the last pew', 'pew'),
    s('counter', SHOPS, 'Down against the counter', 'counter'),
  ],
  'huddled-survivors': [
    s('bench', ['indoor'], 'Under a workbench', 'workbench'),
    s('stall', [...OUT, 'market'], 'Under a market table', 'stallbench'),
  ],
  'insane-survivor': [
    s('chair', ['indoor'], 'A chair over, papers everywhere', 'spilled'),
    s('bins', OUT, 'Among the dustbins', 'bins'),
  ],
  'trapped-survivor': [
    s('beam', ['indoor'], 'Under a roof beam', 'rubble', { thing: 'beam' }),
    s('tree', OUT, 'Under a tree', null, { thing: 'trunk' }),
  ],
  'shaken-nurse': [
    s('trolley', ['indoor'], 'By her trolley', 'trolley'),
    s('stop', OUT, 'At a bus stop, no bus', 'busstop'),
  ],
  'drunk-groundskeeper': [
    s('gate', OUT, 'By the cemetery gate', 'gatepost'),
    s('hall', ['indoor'], 'Against a sideboard', 'sideboard', { deep: 0.23 }),
    s('pew', CHAPEL, 'Against the last pew', 'pew'),
    s('counter', SHOPS, 'Against the counter', 'counter'),
  ],
  'priest-at-the-altar': [
    s('altar', CHAPEL, 'At the altar', 'altar'),
    s('home', ['indoor'], 'At a table with a cloth on it', 'homealtar'),
    s('wayside', OUT, 'At a wayside cross', 'wayside'),
  ],
  'ranting-prophet': [
    s('crate', [...OUT, 'indoor'], 'Up on a crate', 'soapbox', { also: 'placard', words: { also: 'IT IS LATER\nTHAN YOU\nTHINK' } }),
    s('pulpit', CHAPEL, 'In the pulpit, nobody in the pews', 'pulpit'),
  ],
  'elderly-couple': [
    s('bench', [...OUT, ...CHAPEL], 'On a bench, waiting for a taxi', 'settle'),
    s('sofa', ['indoor'], 'On a sofa, coats on', 'sofa'),
  ],
  'night-shift-mechanic': [
    s('car', OUT, 'A pair of boots under a car', 'sedan'),
    s('generator', ['indoor'], 'A pair of boots under the generator', 'generator'),
  ],
  'barricaded-shopkeeper': [
    s('shop', [...OUT, 'indoor'], 'A shop door, boarded either side', 'shopfront', { words: { shut: 'CLOSED', open: 'OPEN' } }),
  ],
  'doctor-on-call': [
    s('lamp', OUT, 'Under a street lamp, her bag at her feet', 'lamppost'),
    s('hall', ['indoor'], 'In a hallway, her bag at her feet', 'dresser'),
  ],
  'possessed-neighbour': [
    s('fence', OUT, 'At his own front fence', 'picket'),
    s('home', ['indoor'], 'In his own front hall', 'dresser'),
  ],
  'sleepwalker': [
    s('street', OUT, 'Down the middle of the road, asleep', 'lamppost'),
    s('bed', ['indoor'], 'Out of bed, asleep', 'cot'),
  ],
  'escaped-inmate': [
    s('road', OUT, 'By a roadblock, still in cuffs', 'roadblock'),
    s('lockers', ['indoor'], 'By the lockers, still in cuffs', 'lockers'),
  ],
};
