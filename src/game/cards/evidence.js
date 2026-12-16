// Evidence: the codes printed on the monster cards, what they're called, and
// which board transformation each one leaves on the cell where it's found.
//
// Names from the Monster Ref Sheet (Monsters_and_Injuries spreadsheet).
//
// visual: the look painted onto the cell (src/discoveries.js). Lairs change
// their cell permanently and much more strongly.

// Damage types and their theme: Physical is red, Mental blue, Spiritual
// green, everywhere (cards, banners, rings, injuries, flashes, board marks).
// The icons match the action symbols on the monster cards.
export const ATTACK_TYPES = {
  P: { label: 'Physical', colour: '#d42a2a', soft: '#ff8a7a', dark: '#5a0e10', visual: 'struggle', icon: 'claws' },
  M: { label: 'Mental', colour: '#3a7ae0', soft: '#8ab8ff', dark: '#0e2450', visual: 'psychic', icon: 'brain' },
  S: { label: 'Spiritual', colour: '#2fb04a', soft: '#8ae89a', dark: '#0c3a16', visual: 'ectoplasm', icon: 'skull' },
};
export const KIND_TO_TYPE = { physical: 'P', mental: 'M', spiritual: 'S' };

export const OBSERVATIONS = {
  CM: { label: 'Claw Marks', visual: 'claws' },
  MW: { label: 'Mangled Window', visual: 'glass' },
  SH: { label: 'Strange Howl', visual: 'howl' },
  SS: { label: 'Sulfurous Smell', visual: 'sulfur' },
  IS: { label: 'Inhuman Shriek', visual: 'shriek' },
  SD: { label: 'Signs of Distress', visual: 'scattered' },
  CS: { label: 'Cold Spot', visual: 'frost' },
  LT: { label: 'Lingering Terror', visual: 'terror' },
  ES: { label: 'Esoteric Symbols', visual: 'symbols' },
  DT: { label: 'Distant Thunder', visual: 'lightning' },
  OT: { label: 'Odd Tracks', visual: 'tracks' },
  WT: { label: 'Wet Trail', visual: 'puddles' },
  FW: { label: 'Feeling of Being Watched', visual: 'eyes' },
  UI: { label: 'Unexplained Illness', visual: 'sickness' },
  SL: { label: 'Severe Lethargy', visual: 'lethargy' },
  PB: { label: 'Pooling Blood', visual: 'blood' },
  US: { label: 'Uncanny Shadows', visual: 'shadow' },
  EV: { label: 'Echoing Voices', visual: 'whispers' },
  WR: { label: 'Withered Remains', visual: 'remains' },
  VN: { label: 'Without a Trace', visual: 'newspaper' },   // clippings: the victim simply vanished (Shambler)
  SA: { label: 'Shimmering Air', visual: 'shimmer' },
  LH: { label: 'Looping Hallways', visual: 'loop' },           // the same corridor, again and again (Lesser Rakshasa)
  WN: { label: 'Waking Nightmare', visual: 'nightmare' },
  KH: { label: 'Knotted Hair', visual: 'knots' },              // mare-locks: hair tangled in the night (the Mare)
  GF: { label: 'Gates Flung Open', visual: 'gates' },          // locks burst, doors hanging off their hinges (the Dullahan)
  SO: { label: 'Spoiled Offerings', visual: 'offerings' },     // food left out, rotted overnight, bowls licked clean (the Preta)
  CW: { label: 'Creaking Wheels', visual: 'creak' },          // an ungreased axle in the street at night, and ruts (the Ankou)
  PL: { label: 'Phantom Lights', visual: 'phantomLights' },   // pale lights bobbing where no one walks, a smashed lantern (the Lantern Man)
  SW: { label: 'Sickly Sweet Scent', visual: 'sweetScent' },  // frangipani blossoms where none grow, browning to rot (the Pontianak)
  TT: { label: 'Torn Talismans', visual: 'talismans' },         // yellow paper charms torn from a doorframe (the Jiangshi)
  CC: { label: 'Crumbled Clay', visual: 'clay' },               // grey river clay in great footprints, dried and flaking (the Golem)
  DM: { label: 'Discarded Mask', visual: 'mask' },              // a white face mask in the gutter, torn at the cheeks (Kuchisake-onna)
  LW: { label: 'Leathery Wingbeats', visual: 'wings' },         // heavy wings overhead in the dark, torn roof thatch (the Manananggal)
  DW: { label: 'Distant Weeping', visual: 'weeping' },          // a woman sobbing, farther away the nearer you get; wet footprints at the river (La Llorona)
  SM: { label: 'Sabotaged Machinery', visual: 'sabotage' },     // cut wires, a car's bolts laid out in a neat row beside it (the Gremlin)
  IR: { label: 'Inverted Reflection', visual: 'reflection' },   // a mirror where a figure hangs upside down (the Aswang)
  RT: { label: 'Rendered Tallow', visual: 'tallow' },
  BW: { label: 'Birds at the West Window', visual: 'starlings' },
  RF: { label: 'Roots Through the Floor', visual: 'roots' },
  FB: { label: 'Fish Bones on the Rooftops', visual: 'fishbones' },
  HW: { label: "Hoofprints at the Water's Edge", visual: 'hoofprints' },
  SF: { label: 'Small Footprints Leading Away', visual: 'smallprints' },   // a child's bare footprints in the frost, walking off toward the trees, none coming back (the Erlking)
  BT: { label: 'A Bell Tolling at Night', visual: 'bell' },   // the church bell heard at 3 a.m., the tower locked, the rope still swinging (the Nachzehrer)
  TB: { label: 'Tangled Bedsheets', visual: 'bedsheets' },   // a bed stripped and knotted, two hollows pressed deep into the mattress (the Night Hag)   // hoofprints that lead into the water and never come out (the Kelpie)   // fish bones and scales scattered over the roofs, gutters torn   // roots splitting floorboards and pavement, a tree where none stood yesterday (the Corrupted Yaksha)   // dead starlings under a west window, wings smeared on the glass (the Sluagh)           // greasy jars of pale fat, the smell of melted lard (the Pishtaco)
};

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
