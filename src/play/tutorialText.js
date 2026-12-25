// The coach's words (docs/TUTORIAL.md §4, §8). First drafts, for the designer to rewrite: one lesson per beat (`title`,
// `text`), and how each suggested action is put (`ACTION_HINT`). Keep them short: the panel is a corner card, not
// a page. Cutscene and Home Base lines are not here (the designer is writing those).

export const LESSONS = {
  van: { title: 'Midnight Shift', text: 'Something is hunting Hawthorn Bend. Find Evidence before midnight to learn what it is, then survive it or kill it. Each turn moves the clock 5 minutes.' },
  scouting: { title: 'Scouting', text: 'Someone left supplies at the edge of town. Take one card: it is yours for the night. Your cards are under Skills.' },
  move: { title: 'Tap to go', text: 'Your dice roll by themselves each turn, and every space you can reach lights up. Tap one to walk there; the pillar of light shows where to go next. The White Dice marker ahead gives a spare die to roll any time later.' },
  blackDice: { title: 'Black Dice', text: 'A Black Dice marker attunes one more die: from now on you roll it every turn. If you have steps left at a stop, you can walk on; if not, end your turn.' },
  investigate: { title: 'Investigating', text: 'Investigation markers draw an Obol from the bag. Evidence Obols turn over a clue about the monster. Markers out of sight stay hidden until someone sees them.' },
  power: { title: 'The power is out', text: 'Every lamp and window is dark. The Substation’s breaker box is the red flag by the bus: follow the light to it and throw the breaker.' },
  defense: { title: 'Light and Defense', text: 'Standing in a lamp’s light gives +2 movement once a turn and +2 to Defense. An Attack Obol strikes at once, so your best die still in hand guards you when you investigate. The bar’s Run, Balanced and Guarded choose how many dice move you and how many guard.' },
  key: { title: 'Keys', text: 'A Key marker unlocks its building’s locked doors, for everyone.' },
  research: { title: 'Research', text: 'Research markers turn over Evidence without an Obol. This one is inside the Market you just unlocked.' },
  equipment: { title: 'Equipment', text: 'An Equipment marker gives a card. Check the Field Guide: what you are hunting may be weak to what you find.' },
  event: { title: 'Event Obols', text: 'An Event Obol draws an Event card: something happens in the town. Most are quick; a few ask you to choose.' },
  window: { title: 'The Bar', text: 'One more clue in the Bar, by its window.' },
  lair: { title: 'The Lair', text: 'The last clue is where it sleeps. Once all the evidence is in, you know what it is.' },
  name: { title: 'Name it', text: 'Open Case, then the Field Guide: one suspect is left. Name it before midnight and you earn Initiative: its spawn point is marked.' },
  midnight: { title: 'Skip to midnight', text: 'Nothing more to learn: waiting only wastes the night. Follow the pillar to the streetlamp, end your turn there, then skip ahead. It rises at its Lair.' },
  fight: { title: 'The fight', text: 'At the start of each round the monster shows its action: the banner says what, the ring shows who is in danger. Hit it with your Skills, but keep a die in hand: it guards you when you end your turn. Toughness takes that much off every hit; its weakness wears it down.' },
  luck: { title: 'Luck', text: 'A pip short? Luck nudges a die up or down by 1, a few times a game.' },
  lick: { title: 'It retreats', text: 'Lick Wounds: it backs off and heals. Werewolves are slow indoors, but they leap through windows.' },
  end: { title: 'The night goes black', text: '' },
};

// The "Now:" line for the coach's suggested action (game/tutorialCoach.js tutorialNext).
export const ACTION_HINT = {
  scout: () => 'Pick the Baseball Bat.',
  roll: () => 'Tap Roll.',
  // Tap to go. `there`: the light stands on the marker itself, not on the way to it. `steer`: the Shoulder camera's arrows.
  walk: (a) => (a.steer === 'go' ? 'Tap Move, then steer to the pillar of light.'
    : a.steer === 'arrow' ? 'Tap the glowing arrow, toward the pillar of light.'
      : a.there ? 'Tap the pillar of light to walk there.' : 'Tap the pillar of light: it’s on the way.'),
  slot: (a) => (a.to === 'defense' ? 'Choose Slot to Defense, then tap your highest die.' : 'Tap a die to slot it to Move.'),
  move: () => 'Tap Move.',
  choose: () => 'Tap the glowing arrow, toward the pillar of light.',
  end: () => 'End your turn.',
  investigate: () => 'Investigate: Yes.',
  reveal: () => 'Choose a face-down card to turn over.',
  objective: () => 'Throw the breaker.',
  name: () => 'Open Case → Field Guide and name it.',
  midnight: () => 'Tap Skip to midnight.',
  use: (a) => `Open Skills: ${a.label ?? 'attack'}.`,
  rollWhite: (a) => (a.tap ? 'Tap +1 to roll your white die.' : 'Roll your white die from the Reserve.'),
  luck: (a) => `Tap ${a.tap ? 'your dice, then ' : ''}🍀 and nudge the ${a.v ?? ''} ${a.dir < 0 ? 'down' : 'up'}.`,
  event: () => 'Answer the Event card.',
};
