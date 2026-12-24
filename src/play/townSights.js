// The plain Events (docs/EVENT_SCENES.md): the pure part. "The town's night, going on around them": each has a plain human
// or natural cause, and all but the Hidden Passage happen without a choice. `out` is what the rules say came of it
// (game/eventPlay.js witnessed): { late, live, die, saved: [{ name, model, cell }], came, escorts, teller }.
import { GLOBALS, GLOBAL_SIGHTS } from './globalSights.js';
export const TOWN_PROPS = 'town-props', CRUISER_PROPS = 'cruiser', HELICOPTER_PROPS = 'helicopter';
export const TOWN_PARTS = new Set(['landing', 'treadl', 'treadr', 'trapframe', 'traplid', 'rug', 'rugroll', 'lantern', 'doorsign', 'alarm', 'dish', 'dishlid', 'jar',
  'sideboard', 'machine', 'blanket', 'blanketfold', 'pad', 'shopsign', 'chandelier', 'stretcher']);

const both = (n) => ({ full: n, short: `${n}_Short` });
const names = (list) => (list.length > 1 ? `${list.length} survivors` : list[0].name);
// `door`: played at the nearest door ('in' or 'out' of the building; true: whichever side they're on), `doors` saying which
// doors will do. `visit`: what the camera cuts to at the clip's `cut` (townVisits.js). `hurt`: the clip's event the blows land on.
export const TOWN = {
  ...GLOBALS,
  'police-patrol': { act: 'hail', visit: 'car', clips: both('React_Hail'),
    says: (o) => (!o.late ? 'The patrol stops to ask questions: the clock moves on' : o.saved?.length ? `The patrol takes ${names(o.saved)} to safety` : o.came ? 'Sirens: the monster heads for this spot' : 'It doesn’t stop'),
    good: (o) => !!o.late && !!(o.saved?.length || o.came),
    review: [{ late: false, came: true }, { late: true, came: true }, { late: true, came: false }] },
  'police-cruiser': { act: 'hail', visit: 'car', clips: both('React_Hail'),
    says: (o) => (o.came ? 'A cruiser, as good as the van: survivors near it are safe' : 'There’s no road for it to come by'), good: (o) => !!o.came,
    review: [{ came: true }] },
  'rescue-helicopter': { act: 'heli', visit: 'helicopter', clips: both('React_Heli'),
    says: (o) => (!o.late ? 'Only a patrol: it flies on, and the clock moves on' : o.saved?.length ? `The helicopter lifts ${names(o.saved)} out` : 'It circles: there’s no one near to lift out'),
    good: (o) => !!o.saved?.length,
    review: [{ late: false }, { late: true, saved: [{ name: 'The Nurse', model: 'okoro' }] }] },
  'volunteer-firefighters': { act: 'hail', visit: 'stretcher', clips: both('React_Hail'),
    says: (o) => (o.saved?.length ? `They carry ${names(o.saved)} to the van` : 'No one has been left behind for them to carry'), good: (o) => !!o.saved?.length,
    review: [{ saved: [{ name: 'The Nurse', model: 'okoro' }] }, { saved: [] }] },
  'safe-house': { door: 'out', clips: both('React_Safehouse'), says: () => 'A Safe House: survivors brought inside are safe', good: () => true, review: [{}] },
  'fall-through': { clips: both('React_Fall'), says: () => 'A defense die gone, and two things found under it', good: () => false, review: [{}] },
  'nailed-shut': { door: true, clips: both('React_Nailed'), says: () => 'Every door of this building is nailed shut', good: () => false, review: [{}] },
  lockdown: { door: true, clips: both('React_Lockdown'), says: () => 'Every door in town is locked, until their next turn', good: () => false, review: [{}] },
  'distant-gunshots': { clips: both('React_Gunshots'), says: () => 'Somebody else’s fight: no Attack cards this turn', good: () => true, review: [{}] },
  'distant-screams': { visit: 'mates', hurt: 'back', clips: both('React_Screams'), says: () => 'Everyone hears it. No attacks this turn', good: () => false, review: [{}] },
  'grateful-townsfolk': { clips: both('React_Townsfolk'),
    says: (o) => (o.live ? `${o.live > 1 ? `${o.live} Obols` : 'An Obol'}, from those you saved` : 'The jar is empty: no one you saved is out there'), good: (o) => !!o.live,
    review: [{ live: 3 }, { live: 0 }] },
  'survivors-guilt': { hurt: 'sit', clips: both('React_Guilt'), says: (o) => (o.die ? `Is anybody coming? ${o.die > 1 ? `${o.die} died` : 'One died'} waiting` : 'Is anybody coming?'), good: () => false, review: [{ die: 1 }] },
  'survivors-testimony': { clips: both('React_Testimony'), none: { full: 'React_Nobody', short: 'React_Nobody' }, person: true,
    says: (o) => (o.live ? 'They tell what they saw: a piece of evidence' : 'No one is left to tell what they saw'), good: (o) => !!o.live,
    review: [{ live: 1, teller: 'okoro' }, { live: 0 }] },
  'guardian-angel': { clips: both('React_Angel'), says: () => 'Someone’s watching over them: a survivor will be spared', good: () => true, review: [{}] },
  adrenaline: { clips: both('React_Adrenaline'), says: (o) => (o.escorts ? 'Harder to hurt this round, with someone to protect' : 'Nobody in tow to protect: it passes'), good: (o) => !!o.escorts, review: [{ escorts: 1 }] },
};
// The one that stops for a choice: where it comes out (offers.js).
export const PASSAGE = {
  name: 'passage', clips: { find: both('Find_Passage'), hold: 'Hold_Passage', use: both('Use_Passage') }, endings: ['use'], ending: () => 'use',
  says: () => 'A way through, for 5 movement', good: () => true, rule: 'Go through for 5 movement; monsters can’t',
  review: [{ choice: 'place' }],
};
export const townClip = (id, out, short) => { const t = TOWN[id]; return ((t.none && !out?.live && t.none) || (out?.inside && t.inside) || t.clips)[short ? 'short' : 'full']; };

const anywhere = ['indoor', 'outdoor'];
const plain = (what) => [{ id: 'here', at: anywhere, what, words: {} }];
export const TOWN_SIGHTS = {
  ...GLOBAL_SIGHTS,
  'police-patrol': plain('Headlights'),
  'police-cruiser': plain('Headlights'),
  'rescue-helicopter': [
    { id: 'above', at: ['outdoor'], what: 'A searchlight from straight above', words: {} },
    { id: 'window', at: ['indoor'], what: 'A searchlight through the windows', words: {} },
  ],
  'volunteer-firefighters': plain('Voices, and helmets'),
  'safe-house': [{ id: 'door', at: anywhere, what: 'A lamp and a sign on the door', thing: 'lantern', card: 'doorsign', words: { card: 'COME IN' } }],
  'fall-through': plain('A rotten landing').map((s) => ({ ...s, stand: 'landing' })),
  'hidden-passage': [
    { id: 'rug', at: ['indoor'], what: 'A trapdoor under the rug', stand: 'trapframe', thing: 'traplid', card: 'rug', words: {} },
    { id: 'leaves', at: ['outdoor'], what: 'A trapdoor under the leaves', stand: 'trapframe', thing: 'traplid', card: 'leaf', words: {} },
  ],
  'nailed-shut': plain('Planks across the door'),
  lockdown: [{ id: 'door', at: anywhere, what: 'An alarm, and every bolt in town', thing: 'alarm', words: {} }],
  'distant-gunshots': [
    { id: 'window', at: ['indoor'], what: 'Three flashes through a window', words: {} },
    { id: 'roofs', at: ['outdoor'], what: 'Three flashes over the roofs', words: {} },
  ],
  'distant-screams': plain('Somebody, somewhere'),
  'grateful-townsfolk': [{ id: 'table', at: anywhere, what: 'A covered dish, and a jar', stand: 'table', thing: 'jar', card: 'dish', words: { card: 'FOR THE ONES\nWHO STAYED' } }],
  'survivors-guilt': [
    { id: 'hall', at: ['indoor'], what: 'An answering machine', stand: 'sideboard', thing: 'machine', words: {} },
    { id: 'kerb', at: ['outdoor'], what: 'A house cleared onto the pavement, its machine still blinking', stand: 'sideboard', thing: 'machine', words: {} },
  ],
  'survivors-testimony': plain('Someone in a blanket').map((s) => ({ ...s, stand: 'stool', thing: 'pad', card: 'blanket' })),
  'guardian-angel': [
    { id: 'chandelier', at: ['indoor'], what: 'A chandelier comes down', thing: 'chandelier', words: {} },
    { id: 'sign', at: ['street', 'outdoor'], what: 'A sign comes down', thing: 'shopsign', words: { loose: 'HAWTHORN BEND\nWELCOMES YOU' } },
  ],
  adrenaline: plain('Their own two hands'),
};
