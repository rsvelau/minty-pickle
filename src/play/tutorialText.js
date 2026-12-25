// The coach's words (docs/TUTORIAL.md §4, §8), for the designer to rewrite. `ACTION_HINT` is all that shows at first: a few
// words on what to do. `LESSONS` is the explanation behind its + (one per step; a line break starts a new paragraph).
// Cutscene and Home Base lines are not here (the designer is writing those).

export const LESSONS = {
  scouting: { title: 'Scouting', text: 'Something is hunting Hawthorn Bend. Find Evidence before midnight to learn what it is, then survive it or kill it.\nBefore you set out you find supplies: take one card and it is yours for the night. Your cards are under Skills.' },
  move: { title: 'Tap to go', text: 'Your dice roll by themselves each turn, and every space you can reach lights up. Tap any of them to walk there. Hold ⏩ to get there faster. The pillar of light shows where to go next.\nThis one leads to a White Dice marker: a spare die that stays in reserve until you choose to roll it.' },
  blackDice: { title: 'Black Dice', text: 'Black dice are the ones you roll every turn. A Black Dice marker adds one more, for the rest of the night.\nMore dice means farther to walk, better Defense and more Skills.' },
  investigate: { title: 'Investigating', text: 'An Investigation marker draws an Obol from the bag. It may be Evidence, Equipment, an Event or an Attack: you don’t know until it is out.\nMarkers stay hidden until someone has a clear view of them, so walking also searches the town.' },
  evidence: { title: 'Evidence', text: 'Turn over one card to find a clue. Every clue rules out monsters that don’t leave it.\nWhat you have found is under Case. The Field Guide there shows which monsters still fit.' },
  power: { title: 'Restore the power', text: 'The power is out, so every lamp and window is dark. The breaker box is at the Substation, by the overturned bus.\nThrow it and the lamps come back on. Light matters: it helps you move and defend.' },
  defense: { title: 'Light and Defense', text: 'An Attack Obol strikes at once. If your Defense is at least the damage, you block it; if not, you are injured. Your best die still in hand guards you when you investigate.\nRun, Balanced and Guarded choose how many dice move you and how many guard. Guarded also keeps skills from using the die that would block the worst attack coming.\nStanding in light gives +2 movement once a turn, and +2 Defense.' },
  key: { title: 'Keys', text: 'Some doors are locked. A Key marker unlocks every locked door of its building, for the whole team and the rest of the night.' },
  research: { title: 'Research', text: 'A Research marker gives Evidence straight away: no Obol, so no risk of an Attack.\nThis one is inside the Market you just unlocked.' },
  equipment: { title: 'Equipment', text: 'An Equipment marker gives you a card to keep. Each card has Skills, used by spending dice.\nMonsters have weaknesses, such as silver. The Field Guide lists them, so look for a match.' },
  event: { title: 'Events', text: 'An Event Obol draws an Event card: something happens in the town. It can help or hurt. Most are over at once; a few ask you to choose.' },
  window: { title: 'More Evidence', text: 'Each kind of clue is found where it makes sense: tracks outside, claw marks by a door, broken glass at a window.\nThere is one more clue at the Bar’s window.' },
  lair: { title: 'The Lair', text: 'The Lair is the last piece of Evidence: the place the monster sleeps, and where it rises at midnight.' },
  name: { title: 'Name the monster', text: 'Under Case, the Field Guide has one suspect left. Name it before midnight and you earn Initiative: the place it will rise is marked on the board.\nYou get one try, so on other nights be sure.' },
  midnight: { title: 'Skip to midnight', text: 'The monster rises at midnight. With nothing left to learn, you can skip the wait at the start of a turn.\nChoose where you stand first: here, a streetlamp for its light.' },
  endTurn: { title: 'Ending your turn', text: 'You roll new dice every turn, so nothing carries over. Your best dice still in hand guard you until your next turn.\nEvery turn moves the clock 5 minutes toward midnight.' },
  white: { title: 'White dice', text: 'A white die waits in reserve until you roll it. Once rolled it works like any other die, but only for this turn: then it is gone.\nSave them for when you need them, such as a fight.' },
  skills: { title: 'Skills', text: 'Each Skill spends a die showing the right number. Its damage is lowered by the monster’s toughness.\nHits it is weak to, like silver on a werewolf, also wear its toughness down.\nKeep a die in hand: it guards you when the turn ends.' },
  alchemy: { title: 'Alchemy', text: 'Every Obol you draw is kept, and Alchemy spends them. Four of any colour make a new piece of Equipment; matching colours heal injuries.\nSome Skills break the card they are on, so check before you use your last weapon.' },
  closeCall: { title: 'Close Call', text: 'The blow beats your Defense by just 1. Spend a point of Luck to block it, or take the injury and save your Luck.' },
  luck: { title: 'Luck', text: 'When a die is just short of what a Skill needs, Luck nudges it up or down by 1. You can only do this a few times a game.' },
  fight: { title: 'The fight', text: 'Each round the monster shows its next action. The banner says what it will do, and the ring shows who is in danger.\nGet close enough to use your Skills. The dice left in your hand guard you.' },
  lick: { title: 'It retreats', text: 'Lick Wounds: it backs away and heals. Go after it before it recovers.\nWerewolves are slow indoors, but they leap through windows.' },
};

// What to do, in a few words (game/tutorialCoach.js tutorialNext). The glow and the pillar of light show where.
export const ACTION_HINT = {
  scout: () => 'Take the Baseball Bat.',
  roll: () => 'Tap Roll.',
  walk: (a) => (a.steer === 'go' ? 'Tap Move.' : a.steer === 'arrow' ? 'Tap the glowing arrow.' : 'Tap the light.'),   // `steer`: the Shoulder camera's arrows
  slot: (a) => (a.to === 'defense' ? 'Slot your best die to Defense.' : 'Tap a die to slot it.'),
  move: () => 'Tap Move.',
  choose: () => 'Tap the glowing arrow.',
  end: () => 'End your turn.',
  investigate: () => 'Tap Yes.',
  reveal: () => 'Turn over a card.',
  objective: () => 'Throw the breaker.',
  name: () => 'Name the monster.',
  midnight: () => 'Skip to midnight.',
  use: (a) => `Use ${a.label ?? 'a Skill'}.`,
  craft: () => 'Craft a new weapon.',
  react: () => 'Make your choice.',
  rollWhite: () => 'Roll your white die.',
  luck: (a) => `Use 🍀 to nudge the ${a.v ?? 'die'} ${a.dir < 0 ? 'down' : 'up'}.`,
  event: () => 'Make your choice.',
};
