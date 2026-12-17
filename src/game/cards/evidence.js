// Evidence: the codes printed on the monster cards, what they're called, and
// which board transformation each one leaves on the cell where it's found.
//
// The Lairs and Attack types are from the Monster Ref Sheet (Monsters_and_Injuries spreadsheet); the Observations
// were realigned on 2026-12-17 (below).
//
// visual: what the cell shows (render/clues.js for the Observations, render/discoveries.js for the rest). Lairs
// change their cell permanently and much more strongly.

// Damage types and their theme: Physical is red, Mental blue, Spiritual
// green, everywhere (cards, banners, rings, injuries, flashes, board marks).
// The icons match the action symbols on the monster cards.
export const ATTACK_TYPES = {
  P: { label: 'Physical', colour: '#d42a2a', soft: '#ff8a7a', dark: '#5a0e10', visual: 'struggle', icon: 'claws' },
  M: { label: 'Mental', colour: '#3a7ae0', soft: '#8ab8ff', dark: '#0e2450', visual: 'psychic', icon: 'brain' },
  S: { label: 'Spiritual', colour: '#2fb04a', soft: '#8ae89a', dark: '#0c3a16', visual: 'ectoplasm', icon: 'skull' },
};
export const KIND_TO_TYPE = { physical: 'P', mental: 'M', spiritual: 'S' };

// The Observations (the evidence realignment, designer, 2026-12-17; docs/EVIDENCE_ART.md has the paint notes).
// The rules the set keeps:
//   - Every clue is a thing on the board: one picture (later one Blender asset) that any holder could have left.
//     Never a sound, a smell or a feeling, and never a per-monster variant (the picture would name the monster).
//   - Each is an ordinary thing with one detail that is wrong; that detail is the animation beat.
//   - Each fits every holder for that holder's own lore, and none contradicts the night: the team searches in the
//     evening before midnight, so a clue is what earlier nights left, or what is happening now.
//   - Each is used by at least 3 evidence sets (a family's siblings count once, a cousin counts on its own), so
//     most cards narrow the suspects without naming one; no two sets match, and outside a family or a cousin pair
//     no two share 4 of their 5 pieces (tests/evidence.test.js).
// Codes kept from the old cards where a clue is the old one's heir (CM, PB, CS, US, TB, PL, RF, SM, VN, IR, LH, WT);
// the 32 retired codes are mapped by rules.js migrateState for games saved before the change.
// label: the card's name. text: the one wrong detail, as the card reads. visual: the board asset (render/clues.js).
export const OBSERVATIONS = {
  PA: { label: 'Pawprints Too Large', visual: 'pawprints',
    text: 'A dog\'s prints as wide as a dinner plate, sunk deep, the stride far too long.' },
  CM: { label: 'Claw Marks in a Locked Room', visual: 'lockedClaws',
    text: 'Deep gouges on the inside of a door that was locked.' },
  GL: { label: 'Glass Broken Outward', visual: 'glassOut',
    text: 'A window smashed, and every shard lies outside: something broke out.' },
  EY: { label: 'Eyeshine That Isn\'t Animal', visual: 'eyeshine',
    text: 'Eyes in a dark doorway catch the flashlight. They don\'t blink.' },
  CK: { label: 'Every Clock Stopped', visual: 'stoppedClocks',
    text: 'Every clock in the house stopped at the same minute, the mirror draped, as for a death. No one here has died. Yet.' },
  WT: { label: 'Drag Marks to the Water', visual: 'dragMarks',
    text: 'Two heel furrows down to the water\'s edge. None come back.' },
  OF: { label: 'Offerings Licked Clean', visual: 'lickedBowl',
    text: 'A bowl left out for the dead or the spirits, licked down to the glaze, its rim gnawed.' },
  HL: { label: 'A Hollow Shape', visual: 'hollowShape',
    text: 'A human form under a sheet. It weighs almost nothing.' },
  IR: { label: 'Mirrors Turned to the Wall', visual: 'turnedMirrors',
    text: 'Every mirror in the house turned to face the wall, and the hooks are scratched.' },
  GS: { label: 'Grave Soil Indoors', visual: 'graveSoil',
    text: 'Churchyard earth across the floor, with a splinter of coffin wood in it.' },
  FL: { label: 'Flies at a Sealed Door', visual: 'sealedFlies',
    text: 'A swarm at a door no one has opened. Inside, a meal set out today is black with rot.' },
  TB: { label: 'Sheets Knotted in Sleep', visual: 'knottedSheets',
    text: 'Sheets braided into knots around a hollow pressed deep at the chest. The sleeper is too weak to rise.' },
  US: { label: 'A Shadow With No Owner', visual: 'ownerlessShadow',
    text: 'A shadow on the wall that doesn\'t move when the lamp does.' },
  CS: { label: 'Frost That Won\'t Melt', visual: 'frostHands',
    text: 'Frost on a window beside a lit stove, with handprints in it on the outside.' },
  BA: { label: 'Barricade, Empty Room', visual: 'emptyBarricade',
    text: 'Furniture stacked against the door from the inside, and no one was in the room to stack it.' },
  LH: { label: 'A Doorway That Repeats', visual: 'repeatingDoor',
    text: 'Through the doorway is the same room again, and your own back.' },
  PL: { label: 'Lights Where No One Walks', visual: 'marshLights',
    text: 'Pale lights bobbing low over wet ground; a dropped flashlight on the path, still on.' },
  RF: { label: 'Roots Overnight', visual: 'overnightRoots',
    text: 'Roots through the floorboards that weren\'t there yesterday, with blossoms that smell sweet and rotten.' },
  CH: { label: 'A Child\'s Shoe', visual: 'childShoe',
    text: 'One small shoe, laces still tied, pointing away from home.' },
  HR: { label: 'Long Wet Hair', visual: 'wetHair',
    text: 'A strand wound round a door handle, wet, longer than anyone in town wears it.' },
  PB: { label: 'Blood Without a Wound', visual: 'woundlessBlood',
    text: 'A pool with no trail and no victim; a drop falls from a dry ceiling.' },
  SY: { label: 'Torn Open From the Sky Side', visual: 'skyTorn',
    text: 'A roof or upper window forced from outside and above; black feathers and a leathery scrap on a nail.' },
  BN: { label: 'Bones Picked Clean', visual: 'pickedBones',
    text: 'Bones picked clean and stacked by size; the tooth marks are too fine and too many.' },
  BU: { label: 'A Burn That Didn\'t Spread', visual: 'coldBurn',
    text: 'A scorch in the floorboards that nothing around it caught from. It smells like a struck match.' },
  SM: { label: 'Machinery Gone Wrong', visual: 'machinery',
    text: 'An engine taken apart bolt by bolt and laid out in a row, still ticking over, slick with something that isn\'t oil.' },
  VN: { label: 'A Wall of Missing Posters', visual: 'missingPosters',
    text: 'Dozens of faces going back decades. The newest is still wet with paste.' },
  CP: { label: 'Pavement Cracked Underfoot', visual: 'crackedPavement',
    text: 'A line of cracks in the asphalt, one stride apart, from something far too heavy.' },
  HF: { label: 'Hoofprints From Nowhere', visual: 'hoofprints',
    text: 'Hoofprints that begin in the middle of the road, or at the water\'s edge, and end at a front door.' },
  WD: { label: 'Wards Torn Down', visual: 'tornWards',
    text: 'Charms torn from a doorframe, a salt line scattered, and fresh letters chalked beside them in a script no one here reads.' },
};

// The codes retired on 2026-12-17, for old saves (rules.js migrateState): never on a card again.
export const RETIRED_OBSERVATIONS = ['MW', 'SH', 'SS', 'IS', 'SD', 'LT', 'ES', 'DT', 'OT', 'FW', 'UI', 'SL', 'EV', 'WR', 'SA',
  'WN', 'KH', 'GF', 'SO', 'CW', 'SW', 'TT', 'CC', 'DM', 'LW', 'DW', 'RT', 'BW', 'FB', 'HW', 'SF', 'BT'];

export const LAIRS = {
  TS: { label: 'Transformation Site', visual: 'scorched' },
  OR: { label: 'Occult Ritual', visual: 'ritual' },
  HC: { label: 'Hidden Cavern', visual: 'cave' },
  UG: { label: 'Uncovered Grave', visual: 'grave' },
  UD: { label: 'Unnaturally Dark Room', visual: 'pit' },
  UR: { label: 'Unsettling Room', visual: 'room' },
  BR: { label: 'Bloodstained Room', visual: 'ruin' },
  IL: { label: 'Impossible Labyrinth', visual: 'labyrinth' },   // a door you can't go through, into impossible geometry (Shambler)
  // The Ossuary (designer, 2026-12-14: a new Lair with broad use, for the Ankou first): a charnel house of stacked
  // skulls and long bones. It fits any death-bound monster (reapers, ghouls, revenants, the restless dead); some
  // Uncovered Grave monsters may move here later.
  OS: { label: 'Ossuary', visual: 'ossuary' },
};

export const evidenceLabel = (kind, code) =>
  (kind === 'lair' ? LAIRS[code]?.label : kind === 'attack' ? ATTACK_TYPES[code]?.label : OBSERVATIONS[code]?.label) ?? code;
export const evidenceVisual = (kind, code) =>
  (kind === 'lair' ? LAIRS[code]?.visual : kind === 'attack' ? ATTACK_TYPES[code]?.visual : OBSERVATIONS[code]?.visual) ?? 'sigil';
