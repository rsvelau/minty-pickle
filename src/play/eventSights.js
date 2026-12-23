// What an investigator sees that puts them in a Mindset (docs/EVENT_SCENES.md): the pure part, no three.js.
//
// The rule (designer, 2026-12-23): evidence is an ordinary thing with one *wrong* detail, and stays on the board. A sight
// is something *people* did, nothing impossible about it, and it's gone when the scene ends. Never: blood, bones, claw or
// drag marks, prints, shoes, missing posters, stopped clocks, mirrors, offerings, wards, barricades.
//
// A Mindset has several sights, by place: `at` is 'indoor', 'outdoor', 'street', 'ground' (outdoors, off the street) or a
// building type (core/buildings.js). A sight of the very building comes before the general ones. The acting is the same for
// all of a Mindset's sights: a `stand`, a `box` on it, and a `loose` thing taken out of the box (parts of
// props/event-props.glb), with the words on each.
import { typeAt } from '../core/buildings.js';

export const EVENT_PROPS = 'event-props';
export const EVENT_PARTS = new Set(['table', 'stall', 'plinth', 'box', 'shirts', 'crate', 'cashbox', 'sheet', 'slip', 'shirt', 'beer']);
export const STAND_TOP = 0.74, BOX = { w: 0.38, d: 0.3, h: 0.24 };   // metres (tools/blender/make_event_props.py)

// `words`: { box: on its long sides, loose: on both faces, sign: over the stall or on the stone }, '\n' between lines.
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
};

// The clips a Mindset plays (tools/blender/make_event_anims.py), for those built so far.
export const MINDSET_CLIPS = {
  reckless: { full: 'React_Reckless', short: 'React_Reckless_Short', idle: 'Idle_Reckless' },
};
export const mindsetIdle = (id) => MINDSET_CLIPS[id]?.idle ?? null;

// The places of a space, most particular first.
export function placesOf(grid, cell) {
  const c = grid.cells[cell];
  if (!c) return [];
  if (c.area === 'indoor') return [typeAt(grid, cell), 'indoor'].filter(Boolean);
  return [c.sub === 'street' ? 'street' : 'ground', 'outdoor'];
}
// The sight someone in `cell` gets for Mindset `id`, or null (none made yet). `seed`: which of several that fit.
export function sightFor(id, grid, cell, seed = 0) {
  const list = SIGHTS[id] ?? [];
  for (const place of placesOf(grid, cell)) {
    const fit = list.filter((s) => s.at.includes(place));
    if (fit.length) return fit[Math.abs(seed | 0) % fit.length];
  }
  return null;
}
export const sightById = (id, sight) => (SIGHTS[id] ?? []).find((s) => s.id === sight) ?? null;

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
