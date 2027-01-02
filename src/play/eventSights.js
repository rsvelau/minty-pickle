// What an investigator sees that puts them in a Mindset (docs/EVENT_SCENES.md): the pure part, no three.js.
//
// The rule (designer, 2026-12-23): evidence is an ordinary thing with one *wrong* detail, and stays on the board. A sight
// is something *people* did, nothing impossible about it, and it's gone when the scene ends. Never: blood, bones, claw or
// drag marks, prints, shoes, missing posters, stopped clocks, mirrors, offerings, wards, barricades.
//
// A Mindset has several sights, by place: `at` is 'indoor', 'outdoor', 'street', 'ground' (outdoors, off the street) or a
// building type (core/buildings.js). A sight of the very building comes before the general ones. The acting is the same for
// all of a Mindset's sights (`read`: Rushed reads a note where it would listen to a phone), so their props meet the hands
// at the same points: which part plays which role is in PARTS_OF, how each moves in eventActs.js.
import { typeAt } from '../core/buildings.js';
import { CURSED_SIGHTS } from './cursedSights.js';
import { OPPORTUNITY_SIGHTS } from './opportunitySights.js';
import { HAZARDS, HAZARD_SIGHTS } from './hazardSights.js';
import { TOWN_SIGHTS } from './townSights.js';
import { SURVIVOR_SIGHTS } from './survivorSights.js';
import { PLACE_SIGHTS } from './placeSights.js';

export const EVENT_PROPS = 'event-props';
export const EVENT_PARTS = new Set(['table', 'stall', 'plinth', 'box', 'shirts', 'crate', 'cashbox', 'sheet', 'slip', 'shirt', 'beer',
  'phone', 'receiver', 'gurney', 'mic', 'supper', 'easel', 'mapboard', 'bookstand', 'pin', 'plaque', 'helmet', 'wall', 'chair', 'leaf',
  'recorder', 'reel', 'tent', 'bench', 'case', 'caselid', 'key', 'newsbox', 'shelves', 'striker', 'cat', 'dog', 'crossing', 'paddle',
  'tourpost', 'flag', 'pegs', 'rope']);
export const STAND_TOP = 0.74, BOX = { w: 0.38, d: 0.3, h: 0.24 };   // metres (tools/blender/make_event_props.py)

// Which of a sight's fields name parts of the props, for each Mindset. Everything has a `stand`, in front of them.
export const PARTS_OF = {
  reckless: ['stand', 'box', 'loose'],        // a box on the stand, and what comes out of it
  rushed: ['stand', 'loose'],                 // the receiver on its cord (`hang`: where from, how long) or a note
  meticulous: ['stand'],                      // an upright board (`art`: what's drawn on it) and a string with a pin
  protective: ['stand', 'top'],               // low; `top` on it, leaves blown over it
  curious: ['stand', 'thing', 'card'],        // on the stand at `up` metres: pressed, it plays, opens or falls (`does`)
  mighty: ['stand', 'under'],                 // tipped over; `len` metres from its foot to the end they lift; who's `under` it
  'message-cypher': ['stand', 'seat'],        // a page (`page`, eventArt.js) and what they sit on
  'decrepit-truck': ['stand', 'loose'],
  'survivors-testimony': ['stand', 'thing', 'card'],
  shepherd: ['stand', 'loose'],               // a post, and what they take from it and hold up
};
// `words`: { box / loose / sign / card: on that part }, '\n' between lines.
export const SIGHTS = {
  reckless: [
    { id: 'reports', at: ['indoor'], what: 'Police reports, every one stamped "animal attack"',
      stand: 'table', box: 'box', loose: 'sheet', words: { box: 'POLICE REPORTS\nCLOSED', loose: 'ANIMAL\nATTACK\nCLOSED' } },
    { id: 'memorial', at: ['ground'], what: 'A memorial used as a beer table',
      stand: 'plinth', box: 'crate', loose: 'beer', words: { sign: 'IN LOVING MEMORY\nOF THE NINE' } },
    { id: 'shirts', at: ['street', 'market', 'boutique', 'curio', 'outdoor', 'cafe'], what: 'Souvenir shirts of the killings',
      stand: 'stall', box: 'shirts', loose: 'shirt', words: { sign: 'MONSTER TOWN TEES\n2 FOR $15', box: 'NEW! VICTIM NO. 9', loose: 'I GOT OUT\nALIVE' } },
    { id: 'pool', at: ['bar', 'hotel'], what: 'A betting pool on who disappears next',
      stand: 'stall', box: 'cashbox', loose: 'slip', words: { sign: "WHO'S NEXT?\n$5 A NAME", box: 'THE POT', loose: '$5\nTHE\nWIDOW' } },
    { id: 'charts', at: ['hospital', 'pharmacy', 'mansion'], what: 'The sick sent home because they could not pay',
      stand: 'table', box: 'box', loose: 'sheet', words: { box: 'PATIENT CHARTS\nCANNOT PAY', loose: 'SENT\nHOME\nCANNOT PAY' } },
    { id: 'bills', at: ['funeral', 'church'], what: 'Final demands to the families of the dead',
      stand: 'table', box: 'box', loose: 'sheet', words: { box: 'UNPAID FUNERALS', loose: 'FINAL\nNOTICE\nPAY NOW' } },
  ],
  rushed: [
    { id: 'payphone', at: ['street', 'outdoor'], what: 'A payphone off the hook, still swinging',
      stand: 'phone', loose: 'receiver', hang: { from: [-0.095, 1.4, 0.62], len: 0.42 }, words: { sign: 'PHONE' } },
    { id: 'supper', at: ['indoor'], what: 'A family supper, and a note: home by midnight', read: true,
      stand: 'supper', loose: 'sheet', words: { loose: 'HOME BY\nMIDNIGHT\n- DAD' } },
    { id: 'radio', at: ['hospital', 'pharmacy', 'mansion'], what: "An ambulance's empty stretcher, its radio calling",
      stand: 'gurney', loose: 'mic', hang: { from: [-0.17, 0.9, 0.62], len: 0.3 }, words: {} },
  ],
  meticulous: [
    { id: 'case', at: ['indoor'], what: "Somebody's case board, one string pinned wrong", stand: 'easel', art: 'case', words: {} },
    { id: 'map', at: ['ground', 'outdoor'], what: 'The town map, the walk marked to the wrong place', stand: 'mapboard', art: 'map', words: {} },
    { id: 'ledger', at: ['hotel', 'library', 'curio', 'church'], what: 'A ledger with a page cut out', stand: 'bookstand', art: 'ledger', words: {} },
  ],
  protective: [
    { id: 'helmet', at: ['ground', 'outdoor'], what: "A firefighter's helmet: he went back in", stand: 'plaque', top: 'helmet', words: { sign: 'HE WENT\nBACK IN' } },
    { id: 'chalk', at: ['street', 'apartments'], what: "A child's chalk family, hand in hand", stand: 'wall', art: 'chalk', words: {} },
    { id: 'coat', at: ['indoor'], what: 'A good coat, left for whoever is cold', stand: 'chair', words: { sign: "TAKE IT IF\nYOU'RE COLD" } },
  ],
  curious: [
    { id: 'recorder', at: ['indoor'], what: "A tape recorder labelled DON'T", stand: 'table', up: 0.74, thing: 'recorder', does: 'play', card: 'tent', words: { card: "DON'T" } },
    { id: 'briefcase', at: ['ground', 'street', 'outdoor'], what: 'A briefcase chained to a bench', stand: 'bench', up: 0.49, thing: 'case', does: 'open', words: {} },
    { id: 'key', at: ['hotel', 'bar', 'curio', 'mansion'], what: 'A key, and a card: not this one', stand: 'table', up: 0.74, thing: 'key', does: 'fall', card: 'tent', words: { card: 'NOT\nTHIS ONE' } },
  ],
  mighty: [
    { id: 'newsbox', at: ['street', 'outdoor'], what: 'A cat under a toppled newspaper box', stand: 'newsbox', len: 0.98, under: 'cat', words: { sign: 'DAILY NEWS' } },
    { id: 'striker', at: ['ground'], what: "A dog under the fairground's strength tester", stand: 'striker', len: 1.24, under: 'dog', words: { sign: 'TEST YOUR\nSTRENGTH' } },
    { id: 'shelves', at: ['indoor'], what: 'A cat under a fallen bookcase', stand: 'shelves', len: 1.2, under: 'cat', words: {} },
  ],
  shepherd: [
    { id: 'crossing', at: ['street', 'outdoor'], what: "A crossing guard's vest and STOP paddle", stand: 'crossing', loose: 'paddle', words: { loose: 'STOP' } },
    { id: 'tour', at: ['ground', 'hotel', 'mansion', 'church'], what: "A tour guide's flag, and the headcount", stand: 'tourpost', loose: 'flag', words: { sign: '24 OUT\n23 BACK', loose: 'FOLLOW ME' } },
    { id: 'rope', at: ['indoor'], what: "A nursery's walking rope, three rucksacks left behind", stand: 'pegs', loose: 'rope', words: { sign: 'HOLD ON TO THE ROPE' } },
  ],
};

// The clips a Mindset plays (tools/blender/make_event_anims.py).
const clipsOf = (n) => ({ full: `React_${n}`, short: `React_${n}_Short`, idle: `Idle_${n}` });
export const MINDSET_CLIPS = {
  reckless: clipsOf('Reckless'),
  rushed: { ...clipsOf('Rushed'), read: { full: 'React_Rushed_Read', short: 'React_Rushed_Read_Short' } },
  meticulous: clipsOf('Meticulous'),
  protective: clipsOf('Protective'),
  curious: clipsOf('Curious'),
  mighty: clipsOf('Mighty'),
  shepherd: clipsOf('Shepherd'),
};
// The clip for a sight: its own variant where the Mindset has one.
export const clipFor = (id, sight, short) => { const c = MINDSET_CLIPS[id] ?? HAZARDS[id].clips; return ((sight?.read && c.read) || c)[short ? 'short' : 'full']; };
export const mindsetIdle = (id) => MINDSET_CLIPS[id]?.idle ?? null;

// Every sight of a card: a Mindset's, or where a Cursed Object can be found.
export const sightsOf = (id) => SIGHTS[id] ?? CURSED_SIGHTS[id] ?? HAZARD_SIGHTS[id] ?? OPPORTUNITY_SIGHTS[id] ?? TOWN_SIGHTS[id] ?? SURVIVOR_SIGHTS[id] ?? PLACE_SIGHTS[id] ?? [];

// The places of a space, most particular first.
export function placesOf(grid, cell) {
  const c = grid.cells[cell];
  if (!c) return [];
  if (c.area === 'indoor') return [typeAt(grid, cell), 'indoor'].filter(Boolean);
  return [c.sub === 'street' ? 'street' : 'ground', 'outdoor'];
}
// The sight someone in `cell` gets for Mindset `id`, or null (none made yet). `seed`: which of several that fit.
export function sightFor(id, grid, cell, seed = 0) {
  const list = sightsOf(id);
  for (const place of placesOf(grid, cell)) {
    const fit = list.filter((s) => s.at.includes(place));
    if (fit.length) return fit[Math.abs(seed | 0) % fit.length];
  }
  return null;
}
export const sightById = (id, sight) => sightsOf(id).find((s) => s.id === sight) ?? null;

// The first time a sight is seen on this device it plays in full; after that, the short version.
const SEEN_KEY = 'minty-pickle.sightsSeen';
export function firstTime(sight, store = globalThis.localStorage) {
  try {
    const seen = new Set(JSON.parse(store.getItem(SEEN_KEY) ?? '[]'));
    if (seen.has(sight)) return false;
    seen.add(sight);
    store.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch { /* no storage: always the first time */ }
  return true;
}

// Where a scene is filmed from: turned this far round from what they face (radians; + to their left), the first that is
// clear. An upright board is seen past their shoulder, a lift from the side, the rest from in front.
const FRONT = [0.85, -0.85, 1.2, -1.2, 0.5, -0.5, 1.7, -1.7], RIGHT = FRONT.map((t) => -t);   // (RIGHT: the side of the hand that does it)
// `up`: metres off the ground the middle of the picture is; `size`: how much it takes in (1: a person and a table); `ahead`: metres; `over`: looked down on this
// steeply (radians) if there's room, for what lies on a table.
const SIDE = [1.6, -1.6, 1.8, -1.8, 1.4, -1.4, 1.2, -1.2, 2.1, -2.1], DOWN = [-1.5, -1.8, -1.2, -2.1, -0.9, -2.4, 2.6, 2.3, -0.6, 3];
export const SHOTS = {
  reckless: { turns: FRONT, up: 0.92, size: 1 },
  rushed: { turns: RIGHT, up: 1, size: 0.96 },
  meticulous: { turns: [2.05, -2.05, 2.25, -2.25, 1.7, -1.7, 2.5, -2.5], up: 1.08, size: 0.9 },
  protective: { turns: [-0.95, 0.95, -1.2, 1.2, -0.7, 0.7, -1.6, 1.6], up: 0.92, size: 0.94 },
  curious: { turns: FRONT, up: 1.02, size: 0.8 },
  mighty: { turns: [1.25, -1.25, 1.5, -1.5, 1, -1, 1.75, -1.75], up: 0.92, size: 1.08, ahead: 0.75 },
  shepherd: { turns: RIGHT, up: 1.22, size: 1.12 },
  sinkhole: { turns: [1.35, -1.35, 1.05, -1.05, 1.7, -1.7, 0.75, -0.75], up: 0.62, size: 1.45, ahead: 1.15, over: 0.42 },
  'flooded-out': { turns: [1.2, -1.2, 0.9, -0.9, 1.5, -1.5, 0.6, -0.6], up: 0.75, size: 1.45, ahead: 0.75, over: 0.4 },
  'flickering-lights': { turns: [1.2, -1.2, 0.95, -0.95, 1.45, -1.45, 0.7, -0.7], up: 1.1, size: 1.1, ahead: 0.35 },
  'overgrown-brambles': { turns: [1.25, -1.25, 1.0, -1.0, 1.5, -1.5, 0.75, -0.75], up: 0.85, size: 1.3, ahead: 0.75, over: 0.3 },
  'consecrated-ash': { turns: [0.95, -0.95, 1.2, -1.2, 0.7, -0.7, 1.45, -1.45], up: 0.66, size: 1.15, ahead: 0.55 },
  // From behind them, to one side: what they climb into, and then the eyes looking out of it.
  'hiding-spot': { turns: [2.5, -2.5, 2.25, -2.25, 2.75, -2.75, 1.9, -1.9], up: 0.95, size: 1.2, ahead: 0.7 },
  'message-cypher': { turns: [2.0, -2.0, 2.2, -2.2, 1.8, -1.8, 2.4, -2.4], up: 1.1, size: 0.96, ahead: 0.26, over: 0.58 },
  'wooden-boards': { turns: [1.75, -1.75, 1.5, -1.5, 2, -2, 2.25, -2.25], up: 1.05, size: 0.98, ahead: 0.42, over: 0.3 },
  'board-up': { turns: [1.6, -1.6, 1.85, -1.85, 2.1, -2.1, 1.3, -1.3], up: 1.05, size: 1.05, ahead: 0.25 },
  'decrepit-truck': { turns: [1.6, -1.6, 1.85, -1.85, 1.35, -1.35, 2.1, -2.1], up: 1.15, size: 0.88, ahead: 0.35 },
  'truck-board': { turns: [-2.25, -2, -2.5, -1.75, -2.8, 2.6, 2.3], up: 1.0, size: 1.5, ahead: 0.7 },
  'fall-through': { turns: [1.35, -1.35, 1.1, -1.1, 1.65, -1.65, 0.8, -0.8], up: 0.95, size: 1.4, ahead: 0.75, over: 0.3 },
  'hidden-passage': { turns: [1.9, -1.9, 1.6, -1.6, 2.2, -2.2, 1.3, -1.3], up: 0.75, size: 1.3, ahead: 0.75, over: 0.42 },
  // An Attack Obol (attackSights.js): room for where it takes them; the last is of them and what has come up beside them.
  'attack-thrown': { turns: SIDE, up: 0.75, size: 1.45, ahead: -0.3 },
  'attack-dragged': { turns: FRONT, up: 0.6, size: 1.45, ahead: 0.55 },
  'attack-shoved': { turns: [0.45, 0.8, 0.2, -0.3, 1.1, -0.7, 1.5, -1.1, 2.2, -1.6], up: 0.85, size: 1.5, ahead: 0.1, left: 0.55 },
  'attack-whisper': { turns: [0.4, -0.4, 0.75, -0.75, 0.15, 1.1, -1.1], up: 1.2, size: 0.95, ahead: 0.1 },
  'attack-puppet': { turns: [-0.55, -0.85, 0.5, -0.3, 0.85, -1.2, 1.2], up: 1.25, size: 0.88, ahead: 0.1 },
  'attack-vertigo': { turns: [0.6, -0.6, 0.95, -0.95, 0.3, -0.3, 1.3, -1.3], up: 0.85, size: 1.3, ahead: 0.2 },
  'attack-through': { turns: [1.1, -1.1, 0.85, -0.85, 1.4, -1.4, 0.6, -0.6], up: 1, size: 1.2, ahead: 0.1 },
  'attack-lifted': { turns: [0.7, -0.7, 0.4, -0.4, 1.05, -1.05, 1.4, -1.4], up: 1.15, size: 1.5, ahead: 0 },
  'attack-weighed': { turns: [0.8, -0.8, 0.5, -0.5, 1.15, -1.15, 1.5, -1.5], up: 0.8, size: 1.25, ahead: 0.15 },
  'attack-rise': { turns: [2.3, -2.3, 2, -2, 1.7, -1.7, 2.6, -2.6, 1.3, -1.3], up: 1.05, size: 1.7, ahead: 0.7 },
  // A clue found (findSights.js): at a window, from behind their shoulder, on the side they came from.
  'find-trail': { turns: [-2.35, 2.35, -2.05, 2.05, -2.65, 2.65, -1.7, 1.7, -1.2, 1.2], up: 0.45, size: 1.25, ahead: 1.15, left: -0.1, over: 0.5, wide: 2.15 },
  'find-door': { turns: [2.2, 1.95, 2.45, 1.7, -2.2, -1.95, -2.45, -1.7], up: 1.3, size: 0.95, ahead: 0.35, left: 0 },
  'find-glass-out': { turns: [2.35, -2.35, 2.05, -2.05, 2.7, -2.7, 1.75, -1.75], up: 0.95, size: 1.5, ahead: 0.1, left: 0.2 },
  'find-glass-in': { turns: [2.55, -2.55, 2.3, -2.3, 2.8, -2.8, 2, -2], up: 1.3, size: 1.2, ahead: 0.7, left: 0.3 },
  'find-shrine': { turns: [2.3, 2.55, 2.0, 2.8, 1.7, 1.35, -2.4, -2, -1.6, 1], up: 1.0, size: 1.12, ahead: 0.75, left: 0, over: 0.3, wide: 1.3, exposure: 1.5 },
  'find-bed': { turns: [-1.95, -1.75, -2.2, -1.55, 2.0, 1.7, -2.5, 2.4], up: 0.85, size: 1.15, ahead: 0.55, left: 0.2, over: 0.5, wide: 1.35, exposure: 1.7 },
  'find-wards': { turns: [2.35, 2.1, 2.6, 1.85, -2.35, -2.1, -2.6, -1.85], up: 1.1, size: 1.2, ahead: 0.35, left: 0, exposure: 1.5 },
  'find-hair': { turns: [1.9, 1.75, 2.05, 2.25, -1.9, -2.1, -1.75, -2.3], up: 1.0, size: 1.12, ahead: 0.35, left: 0, wide: 0.75 },
  'find-flies': { turns: [2.35, 2.1, 2.6, 1.85, -2.35, -2.1, -2.6, -1.85], up: 0.95, size: 1.15, ahead: 0.35, left: 0 },
  'find-frost': { turns: [-2.3, -2.5, -2.05, -2.7, -1.85, -2.9, 2.3, 2.5, 2.05, 2.7], up: 1.4, size: 1.45, ahead: 0.6, left: -0.1, exposure: 1.4 },
  'find-shadow': { turns: [2.35, 2.55, 2.1, 2.75, -2.35, -2.55, -2.1, -2.75], up: 1.2, size: 1.5, ahead: 0.45, left: 0.35, exposure: 1.4 },
  'find-wardrobe': { turns: [2.75, 2.9, 2.6, 3.05, -3.0, 2.45, -2.8], up: 1.45, size: 1.6, ahead: 0.45, left: -0.95, exposure: 1.35 },
  'find-repeat': { turns: [2.75, 2.9, 2.6, 3.05, -3.0, 2.45, -2.8], up: 1.4, size: 1.5, ahead: 0.45, left: 0.2, exposure: 1.45 },
  'find-mattress': { turns: [-1.7, -2.0, -1.4, -2.35, 2.0, 1.7, 2.35, 1.4], up: 0.55, size: 1.05, ahead: 0.5, left: 0, over: 0.55, wide: 1.5, exposure: 1.6 },
  'find-soil': { turns: [-2.1, 2.1, -1.8, 1.8, -2.4, 2.4, -1.4, 1.4], up: 0.6, size: 1.25, ahead: 0.55, left: 0, over: 0.7, wide: 1.6, exposure: 1.5 },
  'find-roots': { turns: [-2.2, -1.95, -2.5, -1.6, 2.2, 1.95, 2.5, 1.6], up: 0.72, size: 1.35, ahead: 0.8, left: 0, over: 0.35, wide: 1.7, exposure: 1.5 },
  'find-nobody': { turns: [2.3, 2.05, 2.55, 1.8, 2.75, -2.3, -2.05, -2.6], up: 0.95, size: 1.65, ahead: 0.85, left: 0.9, over: 0.4, wide: 1.7, exposure: 1.45 },
  'find-sky': { turns: [-1.95, -2.2, -1.7, -2.45, 2.3, 2.05, 2.55, 1.8], up: 0.95, size: 1.45, ahead: 0.6, left: -0.2, over: 0.4, wide: 1.6, exposure: 1.4 },
  'find-changed': { turns: [2.25, 2.0, 2.5, 1.75, -2.25, -2.0, -2.5, -1.75], up: 0.95, size: 1.4, ahead: 0.75, left: 0.15, over: 0.4, wide: 1.6, exposure: 1.45 },
  'find-bones': { turns: [2.25, 2.0, 2.5, 1.75, -2.25, -2.0, -2.5, -1.75], up: 0.95, size: 1.4, ahead: 0.75, left: 0.15, over: 0.4, wide: 1.6, exposure: 1.45 },
  'find-engine': { turns: [2.25, 2.0, 2.5, 1.75, -2.25, -2.0, -2.5, -1.75], up: 1.3, size: 1.9, ahead: 0.6, left: 0, over: 0.5, wide: 1.8, exposure: 1.5 },
  'find-tread': { turns: [0.9, 1.15, 0.65, 1.4, -0.9, -1.15, -0.65, -1.4], up: 1.3, size: 1.9, ahead: 0.6, left: 0, over: 0.5, wide: 1.8, exposure: 2.0 },
  'find-hooves': { turns: [2.6, 2.4, 2.8, 2.2, -2.6, -2.4, -2.8, -2.2], up: 1.2, size: 1.6, ahead: 0.4, left: 0.3, wide: 1.2, exposure: 1.9 },
  'find-posters': { turns: [-2.3, -2.5, -2.05, -2.7, 2.3, 2.5, 2.05, 2.7], up: 1.45, size: 1.12, ahead: 0.5, left: 0, exposure: 1.9 },
  'find-scorch': { turns: [-2.3, -2.5, -2.05, -2.7, 2.3, 2.5, 2.05, 2.7], up: 1.4, size: 1.6, ahead: 0.5, left: 0, exposure: 2.1 },
  'find-burn': { turns: [2.25, 2.0, 2.5, 1.75, -2.25, -2.0, -2.5, -1.75], up: 0.95, size: 1.4, ahead: 0.75, left: 0.15, over: 0.4, wide: 1.6, exposure: 1.45 },
  'find-shoe': { turns: [-2.3, 2.3, -2.05, 2.05, -2.6, 2.6, -1.8, 1.8], up: 0.7, size: 1.3, ahead: 0.7, left: 0, over: 0.35, wide: 1.7, exposure: 1.5 },
  'find-marsh': { turns: [-2.3, 2.3, -2.05, 2.05, -2.6, 2.6, -1.7, 1.7], up: 0.8, size: 1.35, ahead: 0.8, left: 0, over: 0.45, wide: 1.9, exposure: 1.35 },
  'find-mirrors': { turns: [-2.3, -2.5, -2.05, -2.7, 2.3, 2.5, 2.05, 2.7], up: 1.45, size: 1.12, ahead: 0.6, left: -0.1, exposure: 1.4 },
  'find-clocks': { turns: [-2.25, -2.45, -2.05, -2.65, 2.45, 2.25, 2.65, 2.05], up: 1.32, size: 1.12, ahead: 0.55, left: -0.25 },
  'find-window': { turns: [2.45, 2.25, 2.7, 2, -2.45, -2.25, -2.7, -2, 3.1], up: 1.36, size: 1.2, ahead: 0.6, left: 0.3 },
  global: { turns: FRONT, up: 1.15, size: 0.98, ahead: 0.1 },
  'police-patrol': { turns: FRONT, up: 1.15, size: 1, ahead: 0.1 },
  'rescue-helicopter': { turns: FRONT, up: 1.25, size: 1.25, ahead: 0 },
  'safe-house': { turns: [2.2, -2.2, 1.9, -1.9, 2.5, -2.5, 1.6, -1.6], up: 1.25, size: 1, ahead: 0.35 },
  'nailed-shut': { turns: [1.6, -1.6, 1.9, -1.9, 2.2, -2.2, 1.35, -1.35], up: 1.15, size: 1.02, ahead: 0.25 },
  lockdown: { turns: [2.35, -2.35, 2.55, -2.55, 2.1, -2.1, 1.8, -1.8], up: 1.3, size: 1.1, ahead: 0.25 },
  'distant-gunshots': { turns: [0.45, -0.45, 0.85, -0.85, 0.2, -0.2, 1.2, -1.2], up: 1.05, size: 1.1, ahead: 0.1 },
  'distant-screams': { turns: FRONT, up: 1.2, size: 0.95, ahead: 0.05 },
  mate: { turns: FRONT, up: 1.25, size: 0.8, ahead: 0.05 },
  'grateful-townsfolk': { turns: [1.2, -1.2, 0.9, -0.9, 1.5, -1.5, 0.6, -0.6], up: 1.1, size: 0.8, ahead: 0.4, over: 0.4 },
  'survivors-guilt': { turns: [1.95, -1.95, 2.25, -2.25, 1.65, -1.65, 2.55, -2.55], up: 0.95, size: 1, ahead: 0.25 },
  'survivors-testimony': { turns: [1.35, -1.35, 1.6, -1.6, 1.1, -1.1, 1.9, -1.9], up: 1.0, size: 1.08, ahead: 0.6 },
  'guardian-angel': { turns: [1.2, -1.2, 0.95, -0.95, 1.5, -1.5, 1.8, -1.8], up: 1.2, size: 1.4, ahead: 0.5 },
  adrenaline: { turns: FRONT, up: 1.2, size: 0.78, ahead: 0.15 },
  'wounded-deputy': { turns: [2.15, 2.35, 1.95, 1.75, 2.6, -2.6, 1.5, 2.85, -2.85, -3.1], up: 0.72, size: 1.05, ahead: 0.45, pair: [0.45, 0.445] },
  'injured-survivor': { turns: DOWN, up: 0.7, size: 1.1, ahead: 0.6, pair: [0.6, 1] },
  'drunk-groundskeeper': { turns: DOWN, up: 0.85, size: 1.2, ahead: 0.55, pair: [0.6, 1] },
  'huddled-survivors': { turns: SIDE, up: 0.85, size: 1.45, ahead: 0.75, pair: [0.05, 1.2] },
  'insane-survivor': { turns: SIDE, up: 1.12, size: 1, ahead: 0.45, pair: [0.04, 0.86] },
  'trapped-survivor': { turns: [1.2, 1.45, 0.95, 1.7, -1.2, -1.45, -0.95, 2, -1.7], up: 0.75, size: 1.3, ahead: 0.95, pair: [0.05, 1.1] },
  'shaken-nurse': { turns: SIDE, up: 1.05, size: 1, ahead: 0.45, pair: [0.02, 0.9] },
  'priest-at-the-altar': { turns: [0.75, 0.95, -0.95, 0.5, 1.2, -0.75, -1.2, 2.5, 2.8, -2.5], up: 0.92, size: 1.4, ahead: 0.35, over: 0.42, pair: [0.64, 0.12] },
  'ranting-prophet': { turns: SIDE, up: 1.2, size: 1.2, ahead: 0.65, pair: [0, 1.1] },
  'elderly-couple': { turns: [2.5, -2.5, 2.2, -2.2, 1.9, -1.9, 1.5, -1.5, 2.8, -2.8], up: 0.92, size: 1.15, ahead: 0.65, pair: [0.36, 1] },
  'night-shift-mechanic': { turns: [-1.6, -1.9, -1.3, -2.2, 2.2, 2.5, -2.5, 1.9], up: 0.72, size: 1.35, ahead: 0.95, pair: [0.5, 1.4] },
  'barricaded-shopkeeper': { turns: [2.65, -2.65, 2.5, -2.5, 2.8, -2.8, 2.3, -2.3], up: 1.1, size: 1.3, ahead: 0.55 },
  'doctor-on-call': { turns: SIDE, up: 1.05, size: 1.02, ahead: 0.45, pair: [0.04, 0.92] },
  'possessed-neighbour': { turns: SIDE, up: 1.05, size: 1.1, ahead: 0.5, pair: [0, 1] },
  sleepwalker: { turns: [1.9, -1.9, 1.7, -1.7, 2.1, -2.1, 1.5, -1.5, 2.3, -2.3], up: 1.0, size: 1.25, ahead: 0.6, pair: [0, 1.15] },
  'escaped-inmate': { turns: SIDE, up: 1.1, size: 1, ahead: 0.5, pair: [0.02, 0.98] },
  'roof-collapse': { turns: [1.75, -1.75, 1.95, -1.95, 1.55, -1.55, 2.2, -2.2, 2.5, -2.5], up: 1.05, size: 1.5, ahead: 0.95 },
  'bumped-shelf': { turns: [2.3, 2.05, 2.55, -2.3, -2.05, 1.8, -2.55, -1.8, 2.8, -2.8], up: 0.95, size: 1.3, ahead: 0.25 },
  cursed: { turns: FRONT, up: 1.12, size: 0.84, ahead: 0.4 },
  // What stands by itself, or has a front, is seen past their shoulder: their face from the side, and what they see.
  'spirit-board': { turns: [1.25, -1.25, 0.95, -0.95, 1.6, -1.6], up: 0.8, size: 0.76, ahead: 0.35, over: 0.55 },
  'ominous-vhs': { turns: [1.9, -1.9, 1.7, -1.7, 2.15, -2.15, 1.4, -1.4], up: 1.05, size: 0.84, ahead: 0.4 },
  'tarot-cards': { turns: [1.7, -1.7, 1.95, -1.95, 1.4, -1.4, 2.2, -2.2], up: 1.02, size: 0.8, ahead: 0.36, over: 0.55 },
  'haunted-portrait': { turns: [1.9, -1.9, 2.2, -2.2, 1.75, -1.75, 2.45, -2.45], up: 1.2, size: 0.88, ahead: 0.4 },
  'portrait-curse': { turns: [2, -2, 2.2, -2.2, 1.75, -1.75, 2.45, -2.45], up: 1.05, size: 1, ahead: 0.35 },
  'chalk-scrawled-narrative': { turns: [2.2, -2.2, 2.4, -2.4, 2, -2, 2.6, -2.6], up: 1.2, size: 0.92, ahead: 0.45 },
  'peculiar-mirror': { turns: [2, -2, 1.8, -1.8, 2.25, -2.25, 2.5, -2.5], up: 1.05, size: 0.98, ahead: 0.35 },
};
