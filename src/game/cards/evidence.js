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
//   - The words are true of every holder too (designer, 2026-12-29: "Eyeshine That Isn't Animal" was wrong for the
//     Barghest, a dog): no text says what left it, or names something its one picture doesn't show.
//   - Each is used by at least 3 evidence sets (a family's siblings count once, a cousin counts on its own), so
//     most cards narrow the suspects without naming one; no two sets match, and outside a family or a cousin pair
//     no two share 4 of their 5 pieces (tests/evidence.test.js).
// Codes kept from the old cards where a clue is the old one's heir (CM, PB, CS, US, TB, PL, RF, SM, VN, IR, LH, WT);
// the 32 retired codes are mapped by rules.js migrateState for games saved before the change.
// label: the card's name. text: the one wrong detail, as the card reads. visual: the board asset (render/clues.js).
// place: where on the board it makes sense (game/cluePlaces.js; designer, 2026-12-17). A card that turns up anywhere
// else shows its picture at the nearest space that is that place. Four that belong both indoors and out (RF, PB,
// BU, SY) have two stagings, indoor and outdoor, never one per monster.
export const OBSERVATIONS = {
  PA: { label: 'Giant Pawprints', visual: 'pawprints', place: 'outdoor',
    text: 'Shaped like a dog\'s, but wide as a dinner plate, the stride far too long.' },
  CM: { label: 'Claw Marks in a Locked Room', visual: 'lockedClaws', place: 'roomDoor',
    text: 'Deep gouges on the inside of a door that was locked.' },
  GL: { label: 'Glass Broken Outward', visual: 'glassOut', place: 'window',
    text: 'A window smashed, and every shard lies outside. It was broken from within.' },
  EY: { label: 'Eyes in the Dark', visual: 'eyeshine', place: 'window',
    text: 'Eyes behind black glass, too high for a man. They close, and open again in another pane.' },
  CK: { label: 'Every Clock Stopped', visual: 'stoppedClocks', place: 'room',
    text: 'Every clock in the building stopped at the same minute, as for a death. No one here has died. Yet.' },
  WT: { label: 'Drag Marks to the Water', visual: 'dragMarks', place: 'water',
    text: 'Two heel furrows down to the water\'s edge. Nothing comes back.' },
  OF: { label: 'Offerings Licked Clean', visual: 'lickedBowl', place: 'corner',
    text: 'Rows of bowls before a small shrine, licked clean years ago. The last were never touched. The candles are still lit.' },
  HL: { label: 'A Hollow Body', visual: 'hollowShape', place: 'room',
    text: 'Someone asleep, the covers up to their chin. It is only the outside of them.' },
  IR: { label: 'Mirrors Turned to the Wall', visual: 'turnedMirrors', place: 'wall',
    text: 'Every mirror in the building turned to face the wall, the plaster scratched around each hook.' },
  GS: { label: 'Coffin Under the Floorboards', visual: 'graveSoil', place: 'room',
    text: 'The floor is burst open from below. Under it is an old grave, and the coffin is empty.' },
  FL: { label: 'Flies at a Sealed Door', visual: 'sealedFlies', place: 'roomDoor',
    text: 'Someone taped this door shut from the inside, then sat against it. The flies are on what they left.' },
  TB: { label: 'Knotted Bedsheets', visual: 'knottedSheets', place: 'room',
    text: 'Bedsheets braided into hard knots, and the mattress crushed in, as if something heavy had sat on the sleeper\'s chest.' },
  US: { label: 'A Shadow With No Owner', visual: 'ownerlessShadow', place: 'wall',
    text: 'A shadow on the wall that doesn\'t move when the lamp does.' },
  CS: { label: 'Frost That Won\'t Melt', visual: 'frostHands', place: 'roomWindow',
    text: 'Frost on a window beside a lit stove, with handprints pressed into it from the other side of the glass.' },
  BA: { label: 'Barricaded From Inside', visual: 'emptyBarricade', place: 'roomDoor',
    text: 'Furniture stacked hard against the door from inside the room, and no one in there to have stacked it.' },
  LH: { label: 'A Doorway That Repeats', visual: 'repeatingDoor', place: 'roomDoor',
    text: 'Through the doorway is the same room again, with you standing in it, your back turned.' },
  PL: { label: 'Wandering Lights', visual: 'marshLights', place: 'softGround', pond: 3,
    text: 'Pale lights hang over what looks like solid ground. Under the weed it is deep water, and someone\'s flashlight is still shining at the bottom.' },
  RF: { label: 'Roots Grown Overnight', visual: 'overnightRoots', place: 'any', brambles: true,     // (rough going, as the Event card's: mystery.js)
    text: 'Thick, gnarled roots, burst up from below since yesterday. They are still growing.' },
  CH: { label: 'A Child\'s Shoe', visual: 'childShoe', place: 'nearFrontDoor',
    text: 'A child\'s shoe, laces still tied, pointing away from home. Beyond it stand others, much older, all pointing the same way.' },
  HR: { label: 'Long Wet Hair', visual: 'wetHair', place: 'door',
    text: 'Long black hair, dripping wet, wound round a door handle. It is coming out of the lock.' },
  PB: { label: 'Blood With No Body', visual: 'woundlessBlood', place: 'any',
    text: 'Too much blood, and the smear of a body hauled off by the feet. The trail gives out after a few yards. Fresh drops still fall where they lay, out of the empty air.' },
  SY: { label: 'Torn Open From Above', visual: 'skyTorn', place: 'room',
    text: 'Part of a roof wrenched away from above. The dark scrap caught on a nail could be feather or hide.' },
  BN: { label: 'Bones Picked Clean', visual: 'pickedBones', place: 'any',
    text: 'Bones across the floor, gnawed white, and a heap of them beyond: ribs, spines, skulls. All of them are human.' },
  BU: { label: 'Scorched Room', visual: 'scorchedRoom', place: 'corner',
    text: 'Black burns run along the walls, level with the floor, and go on round the corner. The paper has browned and curled away. Where a hole is burned through, old wires show.' },
  SM: { label: 'A Dismantled Engine', visual: 'heapedEngine', place: 'machine',
    text: 'Torn out of a car and heaped by kind: pistons with pistons, belts with belts, bolts with bolts. All of it is slick with something that isn\'t oil.' },
  VN: { label: 'A Wall of Missing Posters', visual: 'missingPosters', place: 'street',
    text: 'Dozens of faces going back decades. The newest is still wet with paste.' },
  CP: { label: 'Pavement Cracked by Footsteps', visual: 'crackedPavement', place: 'street',
    text: 'The road is cracked and crushed down, one stride after another, by something far too heavy. One of them came down on a bicycle.' },
  HF: { label: 'Hoofprints From Nowhere', visual: 'hoofprints', place: 'outsideWall',
    text: 'An even line of hoofprints, as if a horse had walked away from a blank wall. It did not start there. The prints come down the wall, from the top.' },
  WD: { label: 'Esoteric Symbols', visual: 'tornWards', place: 'door',
    text: 'Charms ripped off a door, and the salt before it swept aside by a hand. Where each one hung, someone has chalked a letter in a script no one here can read.' },
};

// Made, but on no monster's card yet, so never dealt: the designer keeps it for monsters to come (2027-01-01). A monster that leaves it
// moves it up into OBSERVATIONS (which wants 3 sets for each).
export const SPARE_OBSERVATIONS = {
  SC: { label: 'Spontaneous Combustion', visual: 'coldBurn', place: 'notStreet',
    text: 'Somebody burned away to ash where they sat. Their feet are still in their shoes, and nothing around them is so much as singed.' },
};

// The codes retired on 2026-12-17, for old saves (rules.js migrateState): never on a card again.
export const RETIRED_OBSERVATIONS = ['MW', 'SH', 'SS', 'IS', 'SD', 'LT', 'ES', 'DT', 'OT', 'FW', 'UI', 'SL', 'EV', 'WR', 'SA',
  'WN', 'KH', 'GF', 'SO', 'CW', 'SW', 'TT', 'CC', 'DM', 'LW', 'DW', 'RT', 'BW', 'FB', 'HW', 'SF', 'BT'];

// place: as for the Observations; the Lair rises where its picture is, so its place moves the spawn point too.
export const LAIRS = {
  TS: { label: 'Transformation Site', visual: 'changedHands', place: 'notStreet',
    text: 'Shoes side by side, clothes neatly folded. Handprints crawl away from them, the fingers longer in each one, until they are gouges in the floor. The last still steam.' },
  OR: { label: 'Ritual Site', visual: 'ritual', place: 'any' },
  HC: { label: 'Hidden Cavern', visual: 'cave', place: 'waterOrWild' },
  UG: { label: 'Uncovered Grave', visual: 'grave', place: 'ground' },
  UD: { label: 'Lightless Room', visual: 'pit', place: 'room' },
  UR: { label: 'Disturbed Room', visual: 'room', place: 'room' },
  BR: { label: 'Bloodstained Room', visual: 'ruin', place: 'room' },
  IL: { label: 'Impossible Labyrinth', visual: 'labyrinth', place: 'room' },   // a door you can't go through, into impossible geometry (Shambler)
  // The Ossuary (designer, 2026-12-14: a new Lair with broad use, for the Ankou first): a charnel house of stacked
  // skulls and long bones. It fits any death-bound monster (reapers, ghouls, revenants, the restless dead); some
  // Uncovered Grave monsters may move here later.
  OS: { label: 'Ossuary', visual: 'ossuary', place: 'roomOrCemetery' },
};

export const evidenceLabel = (kind, code) =>
  (kind === 'lair' ? LAIRS[code]?.label : kind === 'attack' ? ATTACK_TYPES[code]?.label : OBSERVATIONS[code]?.label) ?? code;
export const evidenceVisual = (kind, code) =>
  (kind === 'lair' ? LAIRS[code]?.visual : kind === 'attack' ? ATTACK_TYPES[code]?.visual : OBSERVATIONS[code]?.visual) ?? 'sigil';
