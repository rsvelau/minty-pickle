// How each monster card reads in the game (Field Guide, the card when it is
// revealed): plain wording with icons. The rules read the card text in
// monsters.js (ability `text`, weakness track `text`, `objective`); this file
// is only what players see, so rewording here never changes how a monster
// plays.
//
// Tokens, drawn as icons (src/play/panels.js monsterCardHTML):
//   🎲         one die of damage (🎲🎲 two dice...)
//   {move}     movement (spaces)          {heal}  heals
//   {exhaust}  exhausted: the die is gone for the rest of the game
//   {area}     everyone within a radius   {round} one round (⌛)
//   {P} {M} {S} Physical, Mental, Spiritual damage
//   {9}        a numbered site on the map (the Church): shown with its name
//
//   rules       constant rules, one short line each; or { h, items } for a
//               labelled block of them
//   solo        extra rules when playing solo (a block of their own)
//   abilityNote one line under the abilities, for them all
//   abilityRows the abilities as one short row each (roll · name · says)
//   goal        the objective, as players read it
//   says        ability name -> what it does
//   track       one line per weakness-track step, in order

export const MONSTER_TEXT = {
  werewolf: {
    rules: ['Moves at half speed indoors: each step onto an indoor space costs 2.', 'Leaps through windows, in or out (straight across, never diagonally).'],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      'Vicious Pursuit': '{move} 8 toward the nearest player, then attacks for 4.',
      'Terrifying Howl': '{area} Everyone within 3 spaces takes 4.',
      'Lick Wounds': '{move} 5 away from everyone, then {heal} heals 6.',
    },
    track: ['−2 toughness', 'One fewer action die', 'Terrifying Howl is disabled'],
  },
  'malformed-werewolf': {
    rules: ['Moves at half speed indoors: each step onto an indoor space costs 2.', 'Leaps through windows, in or out (straight across, never diagonally).'],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      'Vicious Pursuit': '{move} 8 toward the nearest player, then attacks for 3.',
      'Terrifying Howl': '{area} Everyone within 3 spaces takes 3.',
      'Lick Wounds': '{move} 5 away from everyone, then {heal} heals 3.',
    },
    track: ['−1 toughness', '−1 toughness', 'Terrifying Howl is disabled'],
  },
  'prime-werewolf': {
    rules: [
      'Every monster on the map must die: the Prime and every wolf it has summoned.',
      'The Pack: each other wolf within 3 spaces adds +1 to the damage of its attacks.',
      'Moves at half speed indoors: each step onto an indoor space costs 2.',
      'Leaps through windows, in or out (straight across, never diagonally).',
      'With 4 investigators it rolls 5 action dice.',
    ],
    goal: 'Kill it, and every wolf it has called: wear their health down to 0.',
    says: {
      'Savage Pursuit': '{move} 12 toward the nearest player, attacks for 6, and whoever it hurts loses a defense die.',
      'Rallying Call': 'A Malformed Werewolf answers at the Investigation marker nearest it (at most 3 at a time). If none can: {area} everyone within 4 spaces takes 5.',
      'Blood Feast': '{move} 6 toward the nearest player, bites everyone close for 4, then {heal} heals what it dealt and 4 more.',
      'Alpha’s Hide': '{heal} At the end of its turn it heals 3, unless silver hit it this round.',
    },
    track: ['−2 toughness', 'Rallying Call only howls: no more wolves', 'Alpha’s Hide stops healing', 'One fewer action die'],
  },
  'barghest-pack': {
    rules: [
      'Three Barghests: one at its lair, two on the roads beside it. None can enter buildings or be worn down.',
      'Each one’s Death Gaze lands on its own: three lines of sight, three hits.',
      'Cleanse at the Church {9} before crossing the river; the way out opens 3 rounds after midnight.',
    ],
    goal: 'Escape: one cleansed investigator reaching the Start space once the way out is open wins for the team.',
    says: {
      'Death Gaze': '{los} At the end of its turn, everyone it can see takes 10.',
      Stalk: '{move} 5 toward the nearest player.',
      'Shadow Trap': 'Vanishes into the shadow of the nearest light, and a trap of 2 dice springs there.',
    },
    track: ['Its Death Gaze is off for a round', 'Its Death Gaze is off for a round', 'Shadow Trap is disabled'],
  },
  'alpha-pack': {
    rules: [
      'The Alpha and two Barghests. None can enter buildings or be worn down.',
      'Flush Out: the Alpha closes in up to 8 spaces on the building it wants, then picks one with someone inside and a wall within 2 spaces of it, where it does the most harm: a crowd, or someone close to the way out. Everyone inside is driven out through the door furthest from the Alpha, and every door of the building is blocked (25 health; melee attacks break them).',
      'Cleanse at the Church {9} before crossing the river; the way out opens 3 rounds after midnight.',
    ],
    goal: 'Escape: one cleansed investigator reaching the Start space once the way out is open wins for the team.',
    says: {
      'Death Gaze': '{los} At the end of its turn, everyone it can see takes 10.',
      Stalk: '{move} 5 toward the nearest player.',
      'Flush Out': '{move} up to 8 toward the building it wants, then drives everyone out of the building it chooses near it, and bars its doors.',
      'Shadow Trap': 'Vanishes into the shadow of the nearest light, and a trap of 2 dice springs there.',
    },
    track: ['Its Death Gaze is off for a round', 'Flush Out is off for a round', 'Flush Out is disabled for good'],
  },
  barghest: {
    rules: [
      'Rises out of doors by its Lair, and can’t enter buildings.',
      'Death Gaze sees in straight lines; walls, doors and buildings block it (windows don’t).',
      'Cleanse at the Church {9} before crossing the river.',
      'The way out opens 3 rounds after midnight: until then, survive the Barghest.',
    ],
    goal: 'Escape: get cleansed at the Church {9}, then reach the Start space once the way out opens (3 rounds after midnight). One investigator escaping wins for the team.',
    says: {
      'Death Gaze': 'End of its turn: attacks for 10 everyone it can see.',
      Stalk: '{move} 5 toward the nearest player.',
      'Shadow Trap': 'Vanishes to the nearest light source and springs a trap there: everyone beside it takes 🎲🎲. Gone before the players act again.',
    },
    track: ['Death Gaze stops for {round}', 'Death Gaze stops for {round}', 'Shadow Trap is disabled'],
  },
  hellhounds: {
    rules: [
      'A pack: destroyed hounds rise again at the Lair until the ritual is disrupted.',
      'A Pinned player can’t move on their next turn.',
    ],
    goal: 'Disrupt the ritual: carry holy water from the Church {9} to the Lair, then destroy the pack.',
    says: {
      'Demonic Fire': 'Their attacks ignore your lowest Defense die.',
      Harrow: '{move} 5 toward the nearest player, then attacks for 3.',
      Pin: '{move} 5, then attacks for 5. If it gets through, that player is Pinned.',
    },
    track: ['One fewer action die', 'One fewer action die', 'One fewer action die'],
  },
  skinwalker: {
    rules: [
      'With 4 investigators it rolls 3 action dice.',
      'Steps around traps.',
      'Once a game, the first investigator to reach its Lair stuns it: it skips its next turn, toughness 0 until then.',
    ],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      'Wolf Prowl': '{move} 15 around to the nearest player, then attacks for 🎲.',
      'Bear Maul': '{move} 5, then attacks for 🎲. If it gets through, they’re dragged up to 5 spaces into the nearest building.',
      'Curseblood Ritual': 'Returns to its Lair and marks a ritual. At the 3rd mark everyone takes 10, and the count starts over.',
    },
    track: ['The ritual count goes back to 0', '−2 toughness', 'Curseblood Ritual is disabled'],
  },
  wendigo: {
    rules: [
      'With 4 investigators it has 32 health and rolls 3 action dice.',
      'Steps around traps.',
      'Consume heals it for all the damage that gets through.',
    ],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      Regeneration: 'End of its turn: {heal} heals 4.',
      'Inhuman Speed': '{move} 20 around to the nearest player, then attacks for 🎲.',
      Feed: 'Lures everyone within 4 spaces toward it, all by the same 🎲 spaces. Then everyone in Close range is Consumed for 🎲.',
    },
    track: ['Regeneration stops until a Consume lands', 'Regeneration stops until a Consume lands', 'Regeneration stops for good'],
  },
  banshee: {
    rules: [
      'On a rooftop (any real building) she is out of Close range.',
      'With 4 investigators she rolls 2 action dice.',
      'The heirloom, a signed ring, lies at the Funeral Parlor {11}: carry it or set it down to draw her where you want.',
    ],
    goal: 'Kill her: wear her health down to 0. Or, from 3 rounds after she rises, bring the heirloom to the Unmarked Grave in the cemetery: she is defeated at once.',
    says: {
      Perch: 'End of her turn: flies to the rooftop nearest the player closest to the heirloom.',
      Keen: '{area} Everyone outdoors within 5 spaces takes 🎲🎲.',
      Swoop: 'Lands beside the nearest player and attacks for 5.',
    },
    track: ['Grounded until it Perches again', 'Grounded until it Perches again', 'Discard Silver: she drops to the ground on your space, at once (grounded until she Perches again)'],
  },
  'ushi-oni': {
    rules: [
      'End of its turn: {move} 10 toward its Lair, straight through walls. Salt stops it.',
      'A Seized player is at Death’s Door and can’t move. Get damage through its defense to break free.',
      'Carried into its Lair, they die at the end of the round.',
    ],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      Abduct: '{move} 10 toward the nearest player, then attacks for 🎲🎲. If it gets through, they’re Seized.',
      'Run Down': 'Charges {move} 5 at the nearest player, straight through them and on. Everyone in its path takes 🎲.',
      Miasma: '{area} Everyone within 3 spaces takes 4.',
    },
    track: ['−1 toughness; drops whoever it carries', '−1 toughness; drops whoever it carries', '−1 toughness; drops whoever it carries'],
  },
  redcap: {
    rules: ['Piercing attacks (the ones that ignore toughness) can hurt it, but can’t land the killing blow: it clings on at 1.'],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      Chase: '{move} 6 toward the nearest player, then attacks for 10.',
      Route: '{move} 10 around to the nearest player, then attacks for 6.',
    },
    track: ['−3 health, but one more action die', '−3 health, but one more action die', '−3 health'],
  },
  shade: {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 2 higher. Standing in a lit space, it has no toughness at all. Fight it in the light.',
    ],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      'Chill Touch': '{move} 6 toward the nearest player, then attacks for 4.',
      'Slip Through Shadows': 'Steps out of the dark space nearest the nearest player (within 3 of them), then attacks for 3.',
      Fade: '{move} 6 away from everyone, into the dark.',
    },
    track: ['−2 health', 'Slip Through Shadows is disabled'],
  },
  mare: {
    rules: [
      'Ride: it climbs onto an investigator with no teammate within 2 spaces and rides them away at once. The rider is Encumbered (one die a turn), can’t move on their own, and can’t harm it.',
      'While it rides it rolls no dice. Each turn it steers its rider up to 4 spaces away from the team, into the dark if it can, then the Nightmare strikes them: 3 Mental damage, 1 more each turn.',
      'To wake the rider you have to reach them: a teammate’s blow from beside them that gets through its toughness, or any Iron or Magic blow from there, throws it off. Hits from farther away only hurt it.',
      'Keyholes: it slips through any door, locked, chained or nailed. Walls, salt and Wooden Boards still stop it.',
    ],
    goal: 'Kill it: wear its health down to 0. Don’t get caught alone.',
    says: {
      Creep: '{move} 8 toward the nearest player, then attacks for 🎲.',
      Ride: '{move} up to 8 to a player with no teammate within 2 spaces, and climbs on. No one alone in reach: {move} toward the nearest player and attacks for 🎲.',
      'Slip Away': '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health', 'Ride is disabled for good'],
  },
  'mother-of-mares': {
    rules: [
      'Ride: she climbs onto an investigator with no teammate within 2 spaces, from up to 12 away. The rider is Encumbered (one die a turn), can’t move on their own, and can’t harm her.',
      'While she rides she rolls no dice. Each turn she steers her rider up to 6 spaces away from the team, into the dark if she can, then the Nightmare strikes them: 4 Mental damage, 1 more each turn.',
      'Deep Sleep: only an Iron or Magic blow from beside her rider throws her off. Other blows hurt her but don’t wake them.',
      'Stampede: she charges 10 spaces at the nearest player, through them and straight on, and everyone she runs over takes 🎲🎲. Split up and she rides you; bunch up and she runs you down.',
      'Brood: she foals Night Foals at the Investigation marker nearest her, at most 2 at a time. Every one must die too.',
      'Keyholes: she slips through any door, locked, chained or nailed. Walls, salt and Wooden Boards still stop her.',
      'With 4 investigators she has 72 health and rolls 6 action dice.',
    ],
    goal: 'Kill her and every foal. Don’t get caught alone, and keep iron and crystal for the rescue.',
    says: {
      Stampede: 'Charges 10 spaces at the nearest player, through them and straight on: everyone it runs over takes 🎲🎲.',
      Ride: '{move} up to 12 to a player with no teammate within 2 spaces, and climbs on. No one alone in reach: {move} toward the nearest player and attacks for 🎲🎲.',
      Brood: 'A Night Foal is born at the Investigation marker nearest her (at most 2). If she can’t: {move} 10 toward the nearest player and attacks for 🎲🎲.',
      'Slip Away': '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health', 'No more foals'],
  },
  'night-foal': {
    rules: ['A plain Kill: no Ride, no tricks. Summoned by the Mother of Mares, or by a Savage Attack in a mare hunt.'],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      Nip: '{move} 6 toward the nearest player, then attacks for 🎲.',
      Kick: '{move} 4 toward the nearest player, then attacks for 🎲 + 1.',
      'Shy Away': '{move} 5 away from everyone.',
    },
    track: ['−2 health'],
  },
  'death-coach': {
    rules: [
      'Two bodies: the Coach (its main health) and its Driver, each with its own turn.',
      'Driven: if its Driver stands beside it as it acts, its Ride Down tramples for 🎲🎲, charges 2 spaces further, and carries the Driver along. Split them up.',
      'Back to the Carriage: kill the Driver and its whole health goes into the Coach, toughness no help. It climbs down again after the Coach’s next turn.',
      'Broken Down: at 0 health the Coach stops dead and takes no more harm. Beside it, spend a free die of your Fighting need (B 4+) to pull its linchpin: the Coach and its Driver are destroyed.',
      'Gates fly open before it: every locked, nailed, chained, boarded or one-way door it passes is smashed wide open for good.',
    ],
    goal: 'Wear the Coach down to 0 (killing its Driver helps), then pull its linchpin. Don’t stand in its line.',
    says: {
      'Ride Down': 'Charges {move} 8 at the nearest player, straight through them and on. Everyone in its path takes 🎲 (Driven: 🎲🎲, 2 further).',
      'Rein In': 'Rolls {move} 8 toward its Driver.',
      'Wheel Away': '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health', 'Its Trample stops at the first it hits'],
  },
  'death-coach-driver': {
    rules: [
      'Bloody Lash: when its Lash strikes, everyone within 1 space of the target takes the same damage.',
      'Killed: its whole health goes into its Coach, and it climbs down again after the Coach’s next turn.',
    ],
    goal: 'Kill it to wound the Coach.',
    says: {
      Gallop: '{move} 6 toward the nearest player, then lashes them for 🎲, and everyone beside them for the same.',
      'Spine Whip': '{move} 6 toward the nearest player, then lashes them for 🎲🎲, and everyone beside them for the same.',
      'Back to the Box': 'Vanishes and lands beside its Coach, then lashes whoever is beside it there for 🎲🎲.',
    },
    track: ['−1 toughness', '−3 health', 'The Lash hits only its target'],
  },
  dullahan: {
    rules: [
      'Bloody Lash: when its Lash strikes, everyone within 1 space of the target (as the crow flies) takes the same damage. Stand apart.',
      'Gates fly open before it: it rides through any door, and every locked, nailed, chained, boarded or one-way door it passes is smashed wide open for good, for everyone. Walls, windows, salt and Wooden Boards still stop it.',
    ],
    goal: 'Kill it: wear its health down to 0. Don’t bunch up.',
    says: {
      Gallop: '{move} 8 toward the nearest player, then lashes them for 🎲, and everyone beside them for the same.',
      'Ride Down': 'Charges {move} 6 at the nearest player, straight through them and on. Everyone in its path takes 🎲.',
      'Wheel Away': '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health', 'The Lash hits only its target'],
  },
  preta: {
    rules: [
      'Hunger: it starts at 0. Each round, as it rolls its dice, its Hunger grows by 1, and every attack it makes deals its Hunger more damage.',
      'An offering: on your turn, standing beside it, discard any Equipment card. Its Hunger drops to 0. It still attacks.',
      'Incorporeal: it drifts through walls and doors. Salt still stops it.',
    ],
    goal: 'Kill it: wear its health down to 0. Keep it fed, but not with what you need.',
    says: {
      Grasp: '{move} 6 toward the nearest player, then attacks for 🎲 + its Hunger.',
      Devour: '{move} 6 toward the nearest player, then everyone beside it takes 🎲 + its Hunger, and it heals what gets through.',
      Drift: '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health', 'Its Hunger stops growing', 'Discard any Equipment from beside it: Hunger to 0'],
  },
  'hungry-host': {
    rules: [
      'Three bodies: one at its lair, two on the streets beside it, each with its own turn and health, and one Hunger between them. Every one must die.',
      'Hunger: it starts at 0. Each round its Hunger grows by 1 (once, for all three), and every attack any of them makes deals its Hunger more damage.',
      'An offering: on your turn, standing beside it, discard any Equipment card. The Hunger drops to 0 for all three. They still attack.',
      'Incorporeal: it drifts through walls and doors. Salt still stops it.',
    ],
    goal: 'Kill all three: wear each one’s health down to 0. Keep it fed, but not with what you need.',
    says: {
      Grasp: '{move} 6 toward the nearest player, then attacks for 🎲 + its Hunger.',
      Devour: '{move} 6 toward the nearest player, then everyone beside it takes 🎲 + its Hunger, and it heals what gets through.',
      Drift: '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health', 'The Hunger stops growing (for all three)', 'Discard any Equipment from beside it: Hunger to 0'],
  },
  ankou: {
    rules: [
      'He can’t be killed. At midnight he comes for the most hurt investigator; if they die or escape, the next most hurt.',
      'His cart keeps to the streets: it never enters a building. It stops where a companion can walk to the one he has come for (up to 8 spaces, through any door), as far from everyone else as it can: being indoors is no refuge.',
      'Linchpins: on your turn, beside the cart, spend a rolled 6 (not slotted) to pull one; one a round. Death’s touch: you take 🎲🎲 Spiritual, and become the one he has come for. Then the horses bolt 8 spaces away from everyone.',
      'A blow that gets through his toughness, or any Magic blow, makes the horses shy: the cart doesn’t move on its next turn.',
    ],
    goal: 'Break the Cart: pull all 4 linchpins and the wheel comes off. Choose where he stops, and who pulls next.',
    says: {
      'Drive On': '{move} 8 along the streets toward the one he has come for; a companion walks up to 8 spaces from the cart and strikes them for 🎲🎲.',
      'The Head Turns': '{move} 4 along the streets, then attacks for 🎲 everyone he can see, in any direction.',
      'The Scythe': '{area} Everyone beside the cart takes 🎲.',
    },
    track: ['−1 toughness', 'A linchpin works loose', 'The Head Turns is disabled'],
  },
  'lantern-man': {
    rules: [
      'Drawn to the Light: it comes for the investigators standing in a lit space first, the nearest of them, and strikes only them. With no one in light, it comes for the nearest.',
      'Light still gives its +2 Defense and Movement: choose who stands in it, and keep the hurt in the dark.',
    ],
    goal: 'Kill it: wear its health down to 0. Choose who carries the light.',
    says: {
      "Will-o'-the-Wisp": '{move} 6 toward the nearest player in light, then attacks for 🎲 + 2.',
      'Lead Astray': '{move} 4 toward the nearest player in light; those in light within 4 (or everyone, if no one is) are pulled 🎲 spaces toward it; then it attacks for 🎲 + 2.',
      'Gutter Out': '{move} 6 away from everyone, into the dark.',
    },
    track: ['−2 health', 'Lead Astray is disabled'],
  },
  kappa: {
    rules: [
      'The Dish: each round, as it rolls its action dice, it rolls 2 more for the water in the dish on its head. Everyone sees them.',
      'Bow: on your turn, beside it, spend free rolled dice (not slotted) that mirror its Dish exactly: the same faces (a Dish of 3 and 5 takes a 3 and a 5). It bows back, and the water spills.',
      'Spilled: it has no toughness and its attacks deal half, through its next turn. Then it refills the dish and rolls a new Dish: bow early in the round, then strike.',
    ],
    goal: 'Kill it: wear its health down to 0. Mind your manners: a bow can be worth more than a blow.',
    says: {
      Wrestle: '{move} 6 toward the nearest player, then attacks for 🎲 + 2.',
      'Pull Under': '{move} 4 toward the nearest player, then attacks for 🎲🎲.',
      'Back to the River': '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  duppy: {
    rules: [
      'Handfuls: once it is known, take dry beans at the Market and beads at the Boutique (one handful of each at a time; go back for more).',
      'Scatter: on your turn, scatter a handful on your own space. It lies there until the Duppy counts it.',
      'It must count: if it starts an action on or beside a scattered space, or steps onto or beside one, it stops and counts every grain. The handful is used up, and the rest of its turn is lost.',
    ],
    goal: 'Kill it: wear its health down to 0. Scatter where it will come, and strike while it counts.',
    says: {
      'Calling Your Name': '{move} 6 toward the nearest player, then attacks for 🎲 + 2.',
      'Duppy Breath': '{move} 4 toward the nearest player, then everyone beside it takes 🎲.',
      'Fade Among the Graves': '{move} 6 away from everyone, into the dark.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  pontianak: {
    rules: [
      'Facing: she faces the investigator she hunts (shown on the board), and strikes only what is in front of her: never beside or behind her.',
      'The nail: once she is known, take an iron nail at the Outdoor Store (one at a time; there are more).',
      'From behind her (any of the three spaces at her back), spend a free die of 4 or more to drive it into the nape of her neck. It holds from 3 rounds after she rises.',
    ],
    goal: 'Nail her: let her chase one of you while another circles round behind her with the nail.',
    says: {
      'Frangipani on the Wind': '{move} 6 toward the one she hunts, then attacks for 🎲 + 2.',
      'Long Nails': '{move} 4 toward the one she hunts, then attacks for 🎲🎲.',
      'The Cry Falls Silent': '{move} 8 toward the one she hunts, then attacks for 🎲.',
    },
    track: ['Her turn is interrupted', 'Her turn is interrupted'],
  },
  jiangshi: {
    rules: [
      'Breath: blind, it finds the living by their breath. Each round it hunts only the investigators who moved on their turn (any step of their own). Stand still and it can’t find you, or strike you, so long as someone else moved: if no one did, it finds everyone.',
      'Facing: it faces the one it hunts, and strikes only what is in front of it.',
      'The talisman: once it is known, take yellow paper at the Curio Shop and have it written at the Church. From the space directly in front of it, spend a free die of 5 or more to stick it on its forehead. It holds from 3 rounds after it rises.',
    ],
    goal: 'Stop it with the talisman: let a runner draw it, while the one with the talisman waits, still, in its path.',
    says: {
      Hop: '{move} 6 toward the nearest who moved, then attacks for 🎲 + 2.',
      'Drain Qi': '{move} 4 toward the nearest who moved, then everyone within 2 in front of it who moved takes 🎲🎲.',
      'Stiff-Armed Lunge': '{move} 8 toward the nearest who moved, then attacks for 🎲🎲.',
    },
    track: ['Its turn is interrupted', 'Its turn is interrupted'],
  },
  ghul: {
    rules: [
      'One Blow: strike it only once. Each round, only the first blow that gets through its toughness wounds it; every blow after that, until the next round, does nothing.',
    ],
    goal: 'Kill it: wear its health down to 0, one big blow a round. Choose who strikes.',
    says: {
      'Calling by Name': '{move} 4 toward the nearest player, pulls everyone within 4 🎲 spaces toward it, then attacks for 🎲 + 2.',
      Rend: '{move} 6 toward the nearest player, then attacks for 🎲🎲.',
      'Among the Ruins': '{move} 6 away from everyone, into the dark.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  golem: {
    rules: [
      'Emet: on your turn, beside it, spend a free die of your Arcane need (B 4+; one less a grade above, one more a grade below, never above 6) to rub out a letter on its brow. Each letter: −2 toughness for the night. One letter a turn each.',
      'Topple: the third letter makes emet met. The clay falls on everyone beside it (🎲🎲 {P} each), it lies still through its next turn, and it keeps only 4 toughness.',
      'Literal: it hunts whoever last struck at it or touched its brow, wherever they are.',
    ],
    goal: 'Kill it: wear its health down to 0. Rub out the letters, and choose who it hates.',
    says: {
      'Clay Fists': '{move} 4 toward the one it hunts, then attacks for 🎲 + 2.',
      'Crushing Grip': '{move} 3 toward the one it hunts, then attacks for 🎲🎲.',
      Unbidden: '{move} 6 toward the one it hunts, then attacks for 🎲🎲.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'clockwork-golem': {
    rules: [
      'Emet: on your turn, beside it, spend a free die of your Arcane need (B 4+; one less a grade above, one more a grade below, never above 6) to rub out a letter on its brow. Each letter: −2 toughness for the night. One letter a turn each.',
      'Topple: the third letter makes emet met. The clay falls on everyone beside it (🎲🎲 {P} each), it lies still through its next turn, and it keeps only 4 toughness.',
      'Literal: it hunts whoever last struck at it or touched its brow, wherever they are.',
      'Sabotage: a blow that gets through Defense jams one of your items, your best weapon first. Blocked, it still does on a 🎲 6. Fix it: on your turn, a free die of your Engineering need (B 4+), your own item or a teammate’s beside you. Killing it unjams everything.',
      'At home: what it jammed comes back Broken, and it leaves 3 Broken pieces a rarity above the usual.',
    ],
    goal: 'Kill it: wear its health down to 0. Rub out the letters, choose who it hates, and keep your gear working.',
    says: {
      'Clay Fists': '{move} 4 toward the one it hunts, then attacks for 🎲 + 2: through, and an item jams.',
      'Crushing Grip': '{move} 3 toward the one it hunts, then attacks for 🎲🎲: through, and an item jams.',
      Unbidden: '{move} 6 toward the one it hunts, then attacks for 🎲🎲: through, and an item jams.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'weeping-kappa': {
    rules: [
      'The Dish: each round, as it rolls its action dice, it rolls 2 more for the water in the dish on its head. Everyone sees them.',
      'Bow: on your turn, beside it, spend free rolled dice (not slotted) that mirror its Dish exactly. It bows back, and the water spills: no toughness and half damage, through its next turn.',
      'Into the River: a blow that gets through sweeps its victim up to 4 spaces away, and the ground they were swept over is Flooded Out (2 movement a space) for 2 rounds. Through floodwater it surges a space further.',
      'Overflowing: while it stands in floodwater, its Dish rolls 3 dice, not 2. Bow early, or drag the fight onto dry ground.',
    ],
    goal: 'Kill it: wear its health down to 0. Bow before the street floods.',
    says: {
      Wrestle: '{move} 6 toward the nearest player, then attacks for 🎲 + 2.',
      'Into the River': '{move} 4 toward the nearest player, then attacks for 🎲🎲; a blow that gets through sweeps them downstream.',
      'Back to the River': '{move} 6 away from everyone.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'kuchisake-onna': {
    rules: [
      'Her Interest: with no one, she hunts the nearest; the first she asks becomes her Interest. She hunts only them, wherever they are, and each blow at them is +1 harder than the last (+0, +1, +2… up to +10), blocked or not.',
      'Your answer: on your turn, choose what you will say when she asks (Skills). Yes: she stays on you, and the bonus grows. No: the blow lands, then she lets you go, insulted: +1 Wrath on every blow, at anyone, for the night (up to +3).',
      '“You’re average…”: a Faith test (B 4+; one less a grade above, one more below). Pass: she is baffled: no blow, her turn is over, the bonus doesn’t grow; not two turns running. Fail: as Yes.',
      'Bekko-ame: one bag in the whole game, at the Market. Thrown, she stoops to gather it: no blow, and she lets you go with no Wrath.',
    ],
    goal: 'Kill her: wear her health down to 0. Choose who holds her, and when to let go.',
    says: {
      'Am I Pretty?': '{move} 8 toward her Interest (or the nearest), asks, then attacks for 🎲 + 2.',
      Scissors: '{move} 8 toward her Interest (or the nearest), asks, then attacks for 🎲🎲.',
      'Right Behind You': 'She lands beside her Interest (or the nearest), asks, then attacks for 🎲🎲.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  manananggal: {
    rules: [
      'Her legs stand at her Lair. Any Equipment blow of salt or fire with them in reach can be struck at them: 3 such blows ruin them (damage doesn’t matter; the element builds up).',
      'Until they are ruined: anyone beside her legs is hunted first, and on a 6 she flies home and {heal} heals 6.',
      'Ruined: she can’t rejoin them: −2 toughness for the night, no more healing, and her 6 becomes a frenzy.',
      'Wings: she flies over walls, doors and buildings. Salt still stops her.',
    ],
    goal: 'Kill her: wear her health down to 0. Send someone to her legs, but don’t leave anyone alone indoors.',
    says: {
      'Swooping Claws': '{move} 6 toward the nearest player, then attacks for 🎲 + 2.',
      'Through the Thatch': '{move} 8 toward the nearest player alone indoors (no one within 2), then attacks them for 🎲🎲. No one alone indoors: toward the nearest.',
      Rejoin: 'She flies home to her legs (her Lair), then {heal} heals 6. Legs ruined: Stranded, {move} 8 toward the nearest player and attacks for 🎲 + 2.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  gloam: {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 2 higher (5). Standing in a lit space, it has no toughness at all.',
      'It never stops in the light. It can cross lit spaces, but always ends its move in the dark. Light it up where it stands and it is exposed until its next turn.',
      'Hungry: its reach starts at 2. Each turn it finds no one to strike, its reach grows by 1 (up to 5). Striking someone sets it back to 2.',
      'If it can choose, it grabs someone who isn’t holding a light. Someone dragged takes the light they hold with them.',
      'With 4 investigators it has 30 health and rolls 2 action dice.',
    ],
    goal: 'Kill it: wear its health down to 0. Bring the light to it, then strike.',
    says: {
      'Long Arms': '{move} 6 through the dark until someone in sight is within its reach, then attacks for 4: through, and they are dragged 2 spaces towards it.',
      'Close the Dark': 'Attacks everyone on a dark space within its reach for 3, and they are Held: no moving until they stand in light or a teammate is beside them.',
      Unfurl: '{move} 6 through the dark, and its reach grows by 1. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'twin-shades': {
    rules: [
      'Two bodies, each with its own health, die and turn. Both must fall.',
      'Shadow-bound: standing in a dark space, a twin’s toughness is 2 higher (4). Standing in a lit space, it has no toughness at all.',
      'As each round ends, a hurt twin in the dark heals 3, unless both of them stood in the light at some point that round.',
      'Destroy one, and the other brings it back beside itself at half health 2 rounds later. Destroy the other first and they are both gone.',
      'With 4 investigators each has 18 health and rolls 2 action dice.',
    ],
    goal: 'Kill them both: wear their health down to 0, the second within 2 rounds of the first.',
    says: {
      Rush: '{move} 6 toward the nearest player, into the light too, then attacks for 5.',
      'Trade Places': 'The twins swap spaces, then each attacks everyone beside it for 3. Alone, it only attacks.',
      'Part Ways': 'Both of them {move} 6 into the dark, as far from each other as they can get. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  snuffer: {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 2 higher (6). Standing in a lit space, it has no toughness at all.',
      'As its turn starts it puts out one light within 4 spaces: one in someone’s hand first, then one the team has set down, then a street lamp. So a light lasts for one round of blows: keep a spare.',
      'The Blessed Votive Candle can’t be put out.',
      'A street lamp it puts out stays out for the night. Beside the Substation (where the town has one), throw the breaker, once: every lamp comes back on.',
      'With 4 investigators it has 46 health and rolls 3 action dice.',
    ],
    goal: 'Kill it: wear its health down to 0. Light it, strike, and have the next light ready.',
    says: {
      'Pinch Out': '{move} 6 toward the nearest player, then attacks for 6, or 8 if it has put out a light this turn.',
      'Breath of Soot': 'Attacks everyone in sight on a dark space within 3 for 4.',
      'Draw the Dark': 'Puts out another light, then {move} 4 to the dark space nearest you. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  umbra: {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 7.',
      'Used to the Light: the first time each kind of light falls on it, that light works for one round: it has no toughness at all. After that it is used to that light for the night: in it, its toughness is 5.',
      'All the town’s own lights (lamps, rooms, the van’s headlights) count as one light. Each light card is one light, however many of you carry it, and so are the Flashlight’s two skills and the Flare Gun’s.',
      'Caught as it moves (it walks under a street lamp), it is exposed through the whole of the next round.',
      'With 4 investigators it has 55 health and rolls 5 action dice.',
    ],
    goal: 'Kill it: wear its health down to 0. Use one light at a time, with the whole team ready to strike.',
    says: {
      Eclipse: '{move} 6 toward the nearest player, then attacks for 7.',
      'Swallow the Light': 'Attacks everyone within 2 for 4, or 6 if they are holding up a light it has been caught in.',
      Lengthen: 'Teleports to the dark space nearest whoever is farthest from the others, then attacks for 5.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'long-dark': {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 6. Standing in a lit space, it has none.',
      'Lights Out: the town is four quarters. One goes dark as it rises, rooms and all, and another each round after. Which is next always shows.',
      'Each time, one of its family comes out of the dark: a Shade, another Shade, a Lesser Gloam, then a Lesser Snuffer. At most three at once: the next waits for room.',
      'While any of its family is left, nothing can hurt it. One waiting to re-form counts.',
      'Kill one in the light and it is gone for good. Kill it in the dark and it re-forms as the round ends. That happens only once each.',
      'Beside the Substation (where the town has one), throw the breaker, once a round: a dark quarter comes back on, by lot. Each quarter comes back only once.',
    ],
    goal: 'Kill it: wear its health down to 0. Burn its family away in the light, and strike before the next one comes.',
    says: {
      Nightfall: '{move} 6 toward the nearest player, then attacks for 6, +1 for each dark quarter.',
      'No Stars': 'Attacks everyone on a dark space, anywhere in town, for 3.',
      'Call Them Home': 'Each of its family moves up to 4 toward its nearest investigator. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'lesser-gloam': {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 2 higher (4). Standing in a lit space, it has no toughness at all.',
      'Hungry: its reach starts at 2. Each turn it finds no one to strike it grows by 1, up to 5. A strike sets it back to 2.',
      'It never stops on a lit space if it can help it. Raised by the Long Dark: kill it in the light, or it re-forms once.',
    ],
    goal: 'Kill it in the light.',
    says: {
      'Long Arms': '{move} 6 through the dark until someone is in its reach and in sight, then attacks them for 3.',
      Unfurl: '{move} 6 through the dark, and its reach grows by 1. No attack.',
    },
    track: ['−2 health'],
  },
  'lesser-snuffer': {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 2 higher (4). Standing in a lit space, it has no toughness at all.',
      'As its turn starts it puts out one light within 4 spaces: one in someone’s hand first, then one the team has set down, then a street lamp. Never the Blessed Votive Candle.',
      'Raised by the Long Dark: kill it in the light, or it re-forms once.',
    ],
    goal: 'Kill it in the light.',
    says: {
      'Pinch Out': '{move} 6 toward the nearest player, then attacks for 4.',
      Fade: '{move} 6 away from everyone, into the dark.',
    },
    track: ['−2 health'],
  },
  'kage-onna': {
    rules: [
      'In the Wall: she is a shadow on the wall of a building. Nothing can be aimed at her there.',
      'Forced out: one of your own lights on any space inside her building brings her out beside it. So do two investigators inside it as a round ends. The house’s own lamps don’t. Out, her toughness is 1, until her next turn.',
      'As her turn starts she goes back into the wall, then acts. If your light is still burning in there after that, she is out again. Trapped, pinned or held by the Salt Lamp, she can’t go back: her toughness is 4 until she is free.',
      'With 4 investigators she has 28 health and rolls 3 action dice.',
    ],
    goal: 'Kill her: wear her health down to 0. Light a room in her house, with the rest of the team waiting outside.',
    says: {
      'Paper Screen': 'Attacks everyone inside her building, or beside it, for 4.',
      'Through the Wall': 'Moves to the building nearest an investigator (one without your light in it, if there is one), then attacks one person inside for 3.',
      Beckon: 'The nearest investigator walks up to 3 spaces toward her building. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'borrowed-shadow': {
    rules: [
      'Shadow-bound: standing in a dark space, its toughness is 6. Standing in a lit space, it has none.',
      'A Stolen Shadow: it holds one investigator’s at a time. Light does nothing for them: no Defense, no movement, no light card’s help.',
      'Win it back: a blow that gets through while it stands in the light. If it steals another, the first comes back too.',
      'With 4 investigators it has 58 health and rolls 5 action dice.',
    ],
    goal: 'Kill it: wear its health down to 0. Keep away from whoever lost their shadow, and light it up to win the shadow back.',
    says: {
      'Step Into Your Place': '{move} 6 toward the nearest player, then attacks for 4: through, and it steals their shadow.',
      'Your Own Hand': 'The stolen shadow strikes its owner’s nearest teammate with the owner’s best attack that reaches them (8 at most). Holding no shadow: {move} 6, then attacks for 5.',
      'Trade Places': 'Swaps spaces with the shadow’s owner. Holding no shadow: retreats 6 into the dark. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  hidebehind: {
    rules: [
      'Always Behind Something: hidden, its toughness is 6. It is exposed (toughness 1) only while it stands on a lit space with investigators on two opposite sides of it, both within 2 spaces.',
      'Its Mark: it hunts only the investigator farthest from the others. As each round ends it changes its mark only if they are down, or someone else is more alone.',
      'Whiskey: one bottle, at the Bar. Drink it, and it can’t mark you this round or the next. Your next roll is 1 die fewer.',
      'With 4 investigators it has 26 health and rolls 2 action dice.',
    ],
    goal: 'Kill it: wear its health down to 0. Let its mark stand in the light, and close in from the other side.',
    says: {
      'At Your Back': '{move} 8 to the space beside its mark farthest from their teammates, then attacks for 5.',
      'Drag Off': '{move} 6 toward its mark, then attacks for 3: through, and it carries them 3 spaces away from the team.',
      'Not There': '{move} 6 to a dark or indoor space, out of everyone’s sight if it can. No attack.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'la-llorona': {
    rules: [
      'The Cry: at the end of her turn she wails, and it finds whoever is farthest from her, anywhere: 🎲 {S}. If it sounds far away, she is right beside you. On her 6, the two farthest.',
      'Into the River: a blow that gets through sweeps them up to 4 spaces downstream, away from her. The ground they were swept over is Flooded Out for 2 rounds: 2 movement a space.',
      'A water dweller (Drag Marks to the Water): she surges a space further through floodwater.',
    ],
    goal: 'Kill her: wear her health down to 0. Stay close: the Cry finds whoever falls behind.',
    says: {
      'Clutching Hands': '{move} 6 toward the nearest player, then attacks for 🎲 + 2. Then the Cry.',
      'Into the River': '{move} 4 toward the nearest player, then attacks for 🎲🎲: through, and they are swept downstream. Then the Cry.',
      '¡Ay, mis hijos!': '{move} 6 toward the nearest player, then attacks for 🎲 + 1. Then the Cry finds the two farthest.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  nachzehrer: {
    rules: [
      'Kin: when it rises, one investigator is drawn by lot. If the Kin dies, another is drawn; the Shroud stays.',
      'Chewing the Shroud: if it can see its Kin within 6 spaces, it stays where it is and chews: Shroud +1 (up to 4). Each point of Shroud is +1 toughness. From Shroud 2 the Kin has −1 die until dawn.',
      'Its gaze is stopped by walls, doors and investigators: stand in the line between it and the Kin to guard them.',
      'When it can\'t chew (no sight of the Kin, someone in the way, the coin, the Shroud full), it comes for the Kin instead.',
      'The Bell: it swings over the row its Kin stands in when it rolls, and tolls on its turn. Step out of that row.',
      'The coin in its mouth: beside it, spend an Obol and a free die of your Faith need (B 4+, a grade lower one more): the Shroud to 0, and it chews no more tonight.',
    ],
    goal: 'Kill it: wear its health down to 0. Keep its eyes off its Kin, and get a coin in its mouth.',
    says: {
      'Grave Hunger': '{move} 6 toward the nearest player, then attacks for 🎲🎲.',
      'Chewing the Shroud': 'Sees its Kin within 6: stays and chews (Shroud +1). Otherwise {move} 6 toward the Kin and attacks for 🎲🎲.',
      'The Bell': 'The bell swings over its Kin\'s row; on its turn it tolls: 🎲 to everyone still in that row.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  erlking: {
    rules: [
      'The Child: when he rises, a child waits at an Objective marker far from the Start. Step onto them to take them by the hand.',
      'He comes only for whoever carries the Child. Each Whisper at them: the Child\'s Enchantment +1, blocked or not (only the Child hears him; Defense keeps the carrier from harm). A Child alone beside him at the start of his turn: +1.',
      'Lured: at 3 Enchantment the Child lets go and runs up to 3 spaces toward him at once, and 3 more at the start of each of his turns. Beside him, they are Taken.',
      'Calm: anyone but the carrier, beside the Child, spends a free 4+: −1 Enchantment. A Lured Child calmed takes the calmer\'s hand.',
      'A blow through his toughness loosens his hold: −1 Enchantment, once a round.',
      'His Daughters stand on the road home: carry the Child through one and it enchants them (+1); anyone else who walks into one disperses it.',
      'Taken: +1 toughness, and another Child appears far from the team. The third Child taken ends the night.',
    ],
    goal: 'Bring the Child home to the Start, and be there from 3 rounds after he rises. Choose who carries, who walks beside them, and who clears the road.',
    says: {
      'Soft Whispers': '{move} 6 toward the Child, then whispers to whoever holds them for 🎲 + 1: +1 Enchantment, blocked or not.',
      'His Daughters': '{move} 4 toward the Child; two of his daughters rise on the road home, 2 and 4 steps ahead of the Child.',
      'Come With Me': 'He appears beside the Child and whispers to whoever holds them for 🎲🎲: +1 Enchantment, blocked or not.',
    },
    track: ['−1 toughness', 'His Daughters is disabled'],
  },
  'night-hag': {
    rules: [
      'The Weight: at the end of her turn she settles on an investigator standing on an unlit space (the most Weight first, then the nearest): +1 Weight, up to 3. Each Weight is −2 Movement and −1 Defense.',
      'Smothered: at 3 Weight, a Spiritual die at the start of each of her turns that Defense doesn\'t stop.',
      'Start your turn on a lit space: shake off 1 Weight.',
      'Only an Old Woman in the Light: while she stands on a lit space, her toughness is 2 lower.',
      'The Hag Stone: there is one, at the Curio Shop {7}. Inside a building, spend any free die to hang it over the door: she can\'t enter, strike anyone inside, or settle her Weight on them. Each of her turns she ends beside the building she claws at it; after 3 it cracks.',
    ],
    goal: 'Kill her: wear her health down to 0. Choose who stands in the dark, and where you hold out.',
    says: {
      'Crooked Claws': '{move} 6 toward the nearest player, then attacks for 🎲 + 2.',
      'Ride the Sleeper': 'She flies up to 8 to the most-Weighted investigator in the dark and attacks for 🎲🎲: through Defense, +1 Weight. No one in the dark in reach: she moves 6 toward the nearest instead.',
      'Snuff the Lights': 'Every light within 3 of her goes out until the end of the next round; then {move} 4.',
    },
    track: ['−1 toughness', 'Snuff the Lights is disabled'],
  },
  kelpie: {
    rules: [
      'Stuck Fast: a Gentle Nuzzle or Mist off the Water through Defense sticks the one hit to its hide. They can\'t move on their own, and it rolls no dice while it holds them: it drags them to the water.',
      'To the Water: up to 5 spaces a turn toward the nearest shore, and on reaching it, into the shallows.',
      'Held Under: from the turn they go in, the team has 2 turns. Then they drown, whatever their health.',
      'Pull free: any free die of 4+, theirs or a teammate\'s from beside them, on land or in the water.',
      'The Bridle: there is only one, at the Outdoor Store {12}; from beside the Kelpie spend a free 6, and it must obey. If its carrier drowns, it sinks with them.',
    ],
    goal: 'Kill it or Bridle it. Choose who goes in after the one it takes, and who fetches the bridle.',
    says: {
      'Gentle Nuzzle': '{move} 6 toward the nearest player, then attacks for 🎲 + 1: through Defense, they are Stuck Fast.',
      'Rearing Hooves': '{move} 6 toward the nearest player, then rears: 🎲 to everyone beside it.',
      'Mist off the Water': 'It appears beside the nearest player and attacks for 🎲: through Defense, they are Stuck Fast.',
      'To the Water': 'It gallops up to 5 spaces for the shore with the one stuck to it, and drags them into the shallows.',
      'Held Under': 'It holds them under. 2 turns to pull them free (any free 4+, from beside them), then they drown.',
    },
    track: ['−2 health', 'Mist off the Water is disabled'],
  },
  ahool: {
    rules: [
      'Beats: it circles, then dives, over and over. Aloft, nothing can reach it.',
      'The Quarry: circling, it picks the investigator outdoors farthest from their nearest teammate. Indoors you are never the Quarry.',
      'Down: after a dive it is on the ground beside the Quarry until its next turn. Strike now.',
      'Clutched: a Talon Dive through Defense seizes the Quarry. At the start of its next turn it carries them up to 4 spaces and drops them where they are most alone: one injury, Defense no help. A teammate beside them makes it let go: a blow through its toughness, or a fire or iron hit. Not from range.',
      'Grounded: a fire hit while it is Down: it can\'t climb next turn, and thrashes instead.',
      'Roof Slam: with no one outdoors it slams down on the middle of the roof of the building with the most inside: 🎲🎲 to each of them. On the roof only Long-range weapons reach it.',
    ],
    goal: 'Kill it: wear its health down to 0. Choose who stands out in the open, and be ready when it lands.',
    says: {
      'A-hool!': 'It climbs (carrying anyone Clutched), picks its Quarry and cries: 🎲 Mental to everyone beside them.',
      'Talon Dive': 'It dives on the Quarry and strikes for 🎲🎲, from above (the lowest Defense die doesn\'t count): through Defense, they are Clutched. Then it is Down.',
      'Low Pass': 'It skims to the Quarry: 🎲 to everyone on or beside its line. Then it is Down.',
      'Roof Slam': 'No one outdoors: it slams onto the roof with the most inside, 🎲🎲 to each of them.',
      'Thrash': 'Grounded: it crawls 2 and strikes someone beside it for 🎲🎲.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'corrupted-yaksha': {
    rules: [
      'The Grove: at midnight its Lair and the spaces around it. At the end of each of its turns the roots claim 2 more spaces, toward the nearest investigator, through walls and doors (up to 20). Each grove space costs 2 movement.',
      'Cut the roots: on or beside a grove space, spend a free die of your Fighting need (B 4+): that space is cleared. Its Lair, the shrine, cannot be cut.',
      'Fire and salt: a fire blow at it burns the grove on its space and around it; a salt blow withers it there for good.',
      'Severing: any grove no longer joined, space by space, to the shrine withers at once, and each space severed deals it 1 damage, toughness no help. Cut a narrow neck and the whole branch beyond it dies.',
      'Stumps: cut and severed ground never grows back.',
      'Rooted: your movement costs double on your next turn.',
      'When it dies the grove dies with it, and stays: ugly, rooty, dead rough ground (2 movement a space).',
    ],
    goal: 'Kill it: wear its health down to 0. Sever the roots that reach for you.',
    says: {
      'Strangling Roots': '{move} 6 toward the nearest player, then attacks for 🎲🎲: anyone it strikes on the grove is Rooted.',
      'Root Surge': 'The grove leaps 3 spaces toward the nearest player: anyone on a newly claimed space takes 🎲 and is Rooted.',
      'Through the Trees': 'It steps out of the grove space nearest the most injured, then attacks for 🎲🎲.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  sluagh: {
    rules: [
      'It flies, over walls and rooftops, and hunts the most injured.',
      'The host: each of its blows that drops someone to Death\'s Door, or kills them, takes a soul: one more die each turn, up to 3. A holy or iron weakness hit frees a soul.',
      'Shut the west side: inside a building, spend any free die. Behind it no soul can be taken, and Soul Pull and the Westward Sweep can\'t reach anyone inside.',
      'The Flock beats at the shutters: a blow at someone behind a shut west side lands on the shutters. At 12 damage they give way, open again until someone shuts them again (another die).',
      'Soul Pull: the most injured investigator within 6 takes an injury, Defense no help, unless they are inside a shut building.',
      'Westward Sweep: it strafes the whole row where the most injured (not sheltered) stands, west edge to east: everyone in that row takes 🎲🎲, unless they are inside a shut building. The row is shown as it rolls.',
    ],
    goal: 'Kill it: wear its health down to 0. Shelter the wounded behind a shut west side.',
    says: {
      'The Flock': '{move} 8 toward the most injured (flying), then attacks for 🎲🎲 (behind a shut west side: the shutters).',
      'Soul Pull': 'The most injured within 6 takes an injury, Defense no help (not inside a shut building).',
      'Westward Sweep': 'The flock strafes the row of the most injured, west edge to east: 🎲🎲 to everyone in it (not inside a shut building).',
    },
    track: ['−1 toughness', '−3 health'],
  },
  pishtaco: {
    rules: [
      'Render: every blow that gets through your Defense takes a black die from you for the night (at most 2; you always keep 1) and leaves a jar of tallow at its Lair.',
      'Tallow: at the end of each of its turns, each jar heals it (up to 2 each, oldest first). A jar holds 6; emptied, it is gone, and the die it took with it.',
      'Burn the tallow: on or beside its Lair, spend a free die of your Alchemy need (B 4+; any die if you carry fire Equipment). Every jar burns and scalds it: 2 damage each, toughness no help. Everyone gets their dice back.',
      'Sleeping Powder: the one it strikes can\'t slot Defense dice on their next turn.',
    ],
    goal: 'Kill it: wear its health down to 0. Burn the tallow at its Lair before it heals it back.',
    says: {
      'Cleaver': '{move} 6 toward the nearest player, then attacks for 🎲 + 2.',
      'Render': '{move} 4 toward the nearest player, then attacks for 🎲🎲.',
      'Sleeping Powder': '{move} 6 toward the nearest player, then attacks for 🎲 + 1: no Defense dice on their next turn.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  aswang: {
    rules: [
      'The Strangers: at midnight no monster appears. 3 Strangers wait in different buildings, begging for help. One of them is the Aswang.',
      'Look them in the eye: beside a Stranger, spend a free die of your Sleuthing need (B 4+). A real one follows you (bring them to the van: a Live; they never join the roster). If your reflection hangs upside down, it is the Aswang: it strikes you (🎲🎲).',
      'Feeding: each round it stays hidden, it eats the Stranger nearest itself: +4 health, +1 toughness. Who it takes tells you where it was.',
      'Take them along: a waiting Stranger follows you unchecked (free). If it is the Aswang, it turns on you at the end of the round, or at the van (🎲🎲 + 2).',
      'Revealed, it hunts the most injured.',
    ],
    goal: 'Find it, then kill it: wear its health down to 0. Every round it stays hidden, it eats and grows.',
    says: {
      'Claws': '{move} 6 toward the most injured, then attacks for 🎲 + 2.',
      'Long Tongue': '{move} 4 toward the most injured, then attacks for 🎲🎲.',
      'Back into the Crowd': 'Slips into the nearest building: a Stranger again, among 2 new Strangers (once a night; after that: {move} 6 toward the most injured, then attacks for 🎲 + 2).',
    },
    track: ['−1 toughness', '−3 health'],
  },
  gremlin: {
    rules: [
      'Sabotage: a blow that gets through Defense jams one of your items, your best weapon first. Blocked, it still does on a 🎲 6. A jammed item can’t be used.',
      'Fix it: on your turn, spend a free die of your Engineering need (B 4+, one less a grade above, one more below) on your own jammed item or a teammate’s beside you. Killing it unjams everything.',
      'Tinkerer: it hunts whoever carries the most working Equipment.',
      'Spare Parts: it snatches two items (jammed ones first) and bolts 8 spaces away with them. A blow that gets through its toughness makes it drop what it carries, and anyone can pick it up there.',
      'At home: what it jammed comes back Broken, and it leaves 3 Broken pieces a rarity above the usual.',
    ],
    goal: 'Kill it: wear its health down to 0. Keep your gear working, and get back what it took.',
    says: {
      'Gnaw': '{move} 6 toward whoever carries the most working gear, then attacks for 🎲 + 2: through, and an item jams.',
      'Spare Parts': '{move} 6 toward whoever carries the most working gear, snatches two items and bolts 8 spaces away with them.',
      'Out of Your Kit': 'Was in your gear all along: it wriggles out beside whoever carries the most working gear, wherever they are, then attacks for 🎲🎲: through, and an item jams.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'gremlin-swarm': {
    rules: [
      'Three Gremlins: one at its lair, two on the streets beside it, each with its own turn and health. All three hunt whoever carries the most working Equipment. Every one must die.',
      'Sabotage: a blow that gets through Defense jams one of your items, your best weapon first. Blocked, it still does on a 🎲 6. A jammed item can’t be used.',
      'Fix it: on your turn, spend a free die of your Engineering need (B 4+, one less a grade above, one more below) on your own jammed item or a teammate’s beside you. Killing the last of them unjams everything.',
      'Tinkerer: it hunts whoever carries the most working Equipment.',
      'Spare Parts: it snatches two items (jammed ones first) and bolts 8 spaces away with them. A blow that gets through its toughness makes it drop what it carries, and anyone can pick it up there.',
      'At home: what they jammed comes back Broken, and they leave 3 Broken pieces a rarity above the usual.',
    ],
    goal: 'Kill all three: wear each one’s health down to 0. Keep your gear working, and get back what it took.',
    says: {
      'Gnaw': '{move} 6 toward whoever carries the most working gear, then attacks for 🎲: through, and an item jams.',
      'Spare Parts': '{move} 6 toward whoever carries the most working gear, snatches two items and bolts 8 spaces away with them.',
      'Out of Your Kit': 'Was in your gear all along: it wriggles out beside whoever carries the most working gear, wherever they are, then attacks for 🎲🎲: through, and an item jams.',
    },
    track: ['−1 toughness', '−3 health'],
  },
  'barghest-whelp': {
    rules: ['Comes only when summoned: a Savage Attack in a hunt, or a raid on Home Base. It must die before the night can be won.'],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      'Baleful Stare': '{move} 5 toward the nearest player, then attacks for 4.',
      'Mournful Bay': '{area} Everyone within 2 spaces takes 3.',
      Slink: '{move} 5 away from everyone.',
    },
    track: ['−2 health', 'Mournful Bay is disabled'],
  },
  goblin: {
    rules: ['Piercing attacks (the ones that ignore toughness) can hurt it, but can’t land the killing blow: it clings on at 1.'],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      Chase: '{move} 6 toward the nearest player, then attacks for 5.',
      Route: '{move} 8 around to the nearest player, then attacks for 3.',
      Skulk: '{move} 6 away from everyone.',
    },
    track: ['−3 health', '−3 health'],
  },
  'red-monarch': {
    rules: [
      'Piercing attacks (the ones that ignore toughness) can hurt it, but can’t land the killing blow.',
      'Blood-Soaked Crown: at the end of its turn, if it hurt someone it heals 2; if it drew no blood, it loses 3.',
      'When it falls the win is secured; its Goblins flee for the edge of town and vanish 2 turns after they get there. Each that escapes steals 5 Obols of the bonus.',
    ],
    goal: 'Kill it: wear its health down to 0. Then stop its Goblins getting away with the loot.',
    says: {
      'Iron-Shod Charge': '{move} 8 toward the nearest player, then attacks for 12.',
      'Flanking Hunt': '{move} 14 around to the nearest player, then attacks for 8.',
      'Muster the Court': 'A Goblin answers at the Investigation marker nearest it (at most 2 at a time). If none can: {area} everyone within 3 spaces takes 6.',
      'Blood-Soaked Crown': '{heal} Heals 2 at the end of a turn it drew blood; withers 3 at the end of one it didn’t.',
    },
    track: ['−4 health, but one more action die', '−4 health, but one more action die', 'Muster the Court only howls: no more Goblins', '−4 health'],
  },
  poltergeist: {
    rules: [
      'No body: only its anchors can be destroyed.',
      'When it hurts you, discard a Salt item to disrupt the attack: undone for everyone it hit.',
      'With 4 investigators its attacks deal 1 more.',
    ],
    goal: 'Destroy the anchors: stop on 4 Objective markers with a 6 to break their anchors, then break the last one at the Lair.',
    says: {
      Torment: '{area} Everyone in the occupied building nearest its Lair takes 🎲.',
      Heave: 'Attacks the player nearest its Lair for 5. If it gets through, that player is Pinned.',
    },
    track: ['Its turn ends at once', 'Its turn ends at once', 'Its turn ends at once', 'Discard Salt: disrupt an attack, undone for everyone it hit'],
  },
  'white-lady': {
    rules: [
      'If no one is inside her building, she uses Infatuation, whatever the die says.',
      'The vows: inside the Church, each of you may give one free die a round (its value + your Faith). Reach the target as the round ends (4, 6, 9 or 11 for 1, 2, 3 or 4 of you left) and a vow is made; fall short and she comes, and Regret strikes everyone inside.',
      'Once the ceremony begins, she can’t shut the Church’s doors.',
    ],
    goal: 'Set her soul free: bring the Wedding Gown (Boutique {3}), the Ring (Curio Shop {7}) and the Finger Bone (Funeral Parlor {11}) to the Church {9}, then make three vows there, one a round.',
    says: {
      Infatuation: 'Appears inside the occupied building nearest the Church {9} and slams every door shut.',
      Wrath: 'Attacks the least injured player inside for 🎲🎲🎲.',
      Regret: 'Opens the doors she shut; everyone inside takes 🎲.',
    },
    track: ['Regret strikes at once', 'Regret strikes at once', 'Regret strikes at once; Wrath is disabled'],
  },
  strigoi: {
    rules: [
      'Only the Blessed Cosor hurts it: Strike from Close range, once a turn, for one of your dice. Toughness doesn’t count.',
      'Drain and Unholy Burn find the Cosor holder anywhere. With no holder, they hit whoever is beside it.',
    ],
    goal: 'Kill it with the Blessed Cosor: take the Cosor from its Lair, sharpen it at the Outdoor Store {12}, bless it at the Church {9}, then strike.',
    says: {
      Drain: 'Attacks the Cosor holder for 🎲, then {exhaust} their best Defense die.',
      Charm: '{area} Everyone within 8 spaces takes 4. Anyone hurt is pulled 4 spaces toward it and {exhaust} every Defense die.',
      'Unholy Burn': 'Attacks the Cosor holder for 4. They drop the Cosor, and can’t move or pick it up next turn.',
    },
    track: ['Discard Holy: cancel an Exhaust'],
  },
  adze: {
    rules: [
      'Never leaves its Nest at the Lair. Its fly swarms attack only the victims.',
      'With 4 investigators: the Nest has 90 health, and swarms strike for 🎲🎲.',
      { h: 'Victims', items: [
        'Appear once you know it’s the Adze (or at midnight). One per investigator, up to 3.',
        'Stand beside one to Defend them.',
        '1st hit through: wounded. 2nd: dead.',
        'One dies: everyone takes 🎲 × dead victims. All dead: every attack hits everyone.',
      ] },
      { h: 'Swarms', items: [
        '{move} 6 a turn. Only walls stop them. One per victim.',
        'The turn the Adze rises, they only gather.',
        'Settles beside its victim → strikes for 🎲 on the next turn.',
        'Gets past the defender → {exhaust} their Defense die.',
      ] },
      { h: 'Hurting the Nest', items: [
        '🔥 Fire a swarm to 0 (4 health): it flies home alight. Nest takes 3. Less only singes it.',
        '🛡 Block a swarm: Nest takes 2.',
        'Both ignore its toughness.',
      ] },
    ],
    solo: ['All 3 victims in the Hospital {13}.', 'One swarm at a time, 2 health.', 'A failed block exhausts nothing.', 'The Nest has no toughness.'],
    goal: 'Kill the Nest. Keep the victims at the Hotel {1}, Bar {5} and Hospital {13} alive.',
    says: { 'Hotel Victim': 'Hotel {1}', 'Bar Victim': 'Bar {5}', 'Infirmary Victim': 'Hospital {13}' },
    // The three abilities differ only in whom the swarm goes for: one short row each.
    abilityRows: true,
    abilityNote: 'A swarm sets out for that victim (dead or already hunted: another).',
    track: ['−1 toughness', '−1 toughness', 'One fewer action die'],
  },
  'shadow-people': {
    rules: [
      'No single body: it fills all the darkness on the map.',
      'Every Defense die is exhausted once it is used.',
      'A lit candle gives its carrier +1 Defense.',
      'Candles never go out inside the Church; starting or ending your turn on the candle stand relights yours.',
      'The Missing-person memorials (blue flags) relight a candle too, for an Obol: passing one, or on your turn beside one.',
    ],
    goal: 'Light the Dark Room: carry lit candles from the Church {9} to the Lair, one per investigator.',
    says: {
      'Umbral Stab': 'Attacks for 🎲 the first time a player steps into a lit space on each move.',
      'Suffocating Darkness': 'A player with a lit candle who ends their turn in the dark flips a coin. Tails: it goes out.',
    },
    track: ['Discard Fire: avoid one attack', 'Discard Fire: keep a candle lit', 'Discard Magic: lit spaces are safe until your next turn'],
  },
  shambler: {
    rules: [
      'Rises at its Lair at midnight. It takes no actions: it chases the nearest investigator (by walking distance).',
      '{move} 4 spaces at midnight, 1 more every other turn. Doors, walls and salt stop it; it batters blocked doors.',
      'Reaching an investigator, or being walked into, Envelops them: no damage, but they are trapped inside it and Encumbered (one die a turn) until freed.',
      'It grows every 5 turns. If everyone is Enveloped, the night wins.',
      'With 4 investigators it starts at 5 spaces (also after a split) and bursts 14 turns after midnight.',
    ],
    goal: 'Survive: 12 turns after midnight it bursts into shimmering, shadowy gas.',
    abilityNote: 'Every element hurts it, but nothing wears it down.',
    says: {},
    track: ['Hit by 3 different elements: it releases everyone inside, then splits in two (8 at most). Both are stunned for a turn, then move again from 4.'],
  },
  'lesser-rakshasa': {
    rules: [
      'Two weaknesses, random each game: hidden until someone reaches the Objective in the Library. Until then they are ordinary hits.',
      'Rituals in the Pharmacy and the Market: disrupt one with a 4+ and it gains another weakness, known at once.',
      '{heal} At the end of its turn it regenerates up to 4 of the damage it took from anything it isn’t weak to.',
      'With 4 investigators it has 26 health and rolls 3 action dice.',
    ],
    goal: 'Kill it: wear its health down to 0.',
    says: {
      'Impenetrable Fog': '{move} 6 toward the nearest player, then attacks for 🎲. From its roll until it acts, Mid and Long range attacks can’t reach it.',
      'Deceptive Strike': '{move} 6, then attacks for 🎲. From its roll it looks like one of you and can’t be targeted, until it moves or no one can see it within 3 spaces.',
      'Illusory Allies': 'Two clones appear at random places and it swaps with one. They act as it does but deal no damage, and vanish when hit. Break both: it is stunned for a turn.',
    },
    track: [],
  },
};
