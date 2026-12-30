// Monster cards, transcribed from the physical game (midnight_shift_cards.pdf).
//
// Evidence and attack types are checked against the Monster Ref Sheet
// (Monsters_and_Injuries_11-20-2026.xlsx).
//
// Each card:
//   fourPlayers (optional) the card's "With 4 investigators" rule: { dice, hp, swarmDice }.
//   The game is designed for 4 investigators and balanced there first; a monster
//   too soft for a full table gets this rather than new printed stats (docs/PLAYTEST.md).
//   id, name, hp, toughness (null = ∞), badge (the number in the top-right
//   corner), stars (difficulty, 1 to 5: sets the Scouting story. New rule, designer 2026-12-06: the lowest
//   team grade winning 75% (1★ D, 2★ C, 3★ B, 4★ A, 5★ S, 1 Skull SS); the values below are still the old
//   rule's (starters: 1★ 80%+, 2★ 60-79%, 3★ below) until re-rated, see docs/BALANCE.md), traits, note (the rules text under the name), objective,
//   weakness / immune (damage kinds, see DAMAGE_KINDS), weaknessTrack (the
//   arrows on the art: after `hits` attacks with a weapon of a weakness element,
//   that effect happens, once; hits null = the purple ∞, an effect that can
//   happen any number of times, usually by discarding that kind of item; `react`:
//   offered at the moment it happens: 'exhaust', 'attack', or an ability name), abilities
//   (the rows at the bottom: kind = physical | mental | spiritual | none,
//   roll = which die faces trigger it), and evidence:
//     attack: 'P' | 'M' | 'S'   the Attack card (Physical, Mental, Spiritual)
//     observations: [3 codes]   the Observation cards (see evidence.js)
//     lair: code                the Lair card
//   family (optional) 'werewolf' | 'barghest' | 'redcap' (docs/ATTACK_TIERS_SPEC.md §4; designer, 2026-12-10): every
//   member of a family has the family original's evidence exactly; only the Attack tiers (game/attackTiers.js, by
//   stars) tell them apart. A family member that is also a raider is the "family variant" a Savage or Devastating
//   Attack summons (game/minions.js).
//   summonOnly (optional): a raider that only comes summoned (an Attack's minion, an Incursion), never hunted: it is
//   in no monster pool.
//
// Phase A uses the evidence and the descriptive text (Casebook, Field Guide).
// The abilities and wounds are here as data so later phases can play them.

// Difficulty, as stars on the card. "★☆☆☆☆".
export const starsText = (n) => (n >= 6 ? '☠'.repeat(n - 5) : '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n)));   // 6+: Skulls (designer, 2026-12-06)

export const DAMAGE_KINDS = {
  silver: { label: 'Silver', icon: '☾' },
  salt: { label: 'Salt', icon: '⛰' },
  holy: { label: 'Holy', icon: '✺' },
  // 'crystal' is the id the code has always used; the designer's element is Magic (2026-12-03).
  crystal: { label: 'Magic', icon: '🔮' },
  iron: { label: 'Iron', icon: '⚔' },
  fire: { label: 'Fire', icon: '🔥' },
};

const A = (kind, name, roll, text, tags = {}) => ({ kind, name, roll, text, ...tags });

export const MONSTER_CARDS = [
  {
    id: 'werewolf', name: 'Werewolf', hp: 20, toughness: 4, badge: 3, stars: 4, family: 'werewolf',
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    traits: ['Corporeal', 'Beast'],
    note: 'Half speed indoors. Leaps through windows.',
    halfIndoors: true, leapsWindows: true,   // (designer, 2026-12-06: all three werewolves; monsterTurn.js)
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−2 toughness' }, { hits: 4, text: '−1 die' }, { hits: 6, text: 'Disable Terrifying Howl' }],
    abilities: [
      A('physical', 'Vicious Pursuit', '1-3', 'Pursue (8) and Attack (4)'),
      A('mental', 'Terrifying Howl', '4-5', 'Area Attack (4, Rad 3)'),
      A('none', 'Lick Wounds', '6', 'Retreat (5) and Heal (6)'),
    ],
    evidence: { attack: 'P', observations: ['PA', 'CM', 'GL'], lair: 'TS' },
  },
  // Malformed Werewolf (designer, 2026-12-06): a straight downgrade of the Werewolf, meant for ★, tuned so the
  // starters win about 75% (Option A: 1 die, health 12, toughness 2, every number down). With one die, "−1 die"
  // would leave it nothing to roll, so its 4-hit step takes toughness instead. Evidence: the Werewolf's exactly
  // (the werewolf family, 2026-12-10: it had Odd Tracks for the Mangled Window); Sluggish Attacks tell it apart.
  {
    id: 'malformed-werewolf', name: 'Malformed Werewolf', hp: 12, toughness: 2, badge: 1, stars: 1, family: 'werewolf',
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    traits: ['Corporeal', 'Beast'],
    note: 'Half speed indoors. Leaps through windows.',
    halfIndoors: true, leapsWindows: true,   // (designer, 2026-12-06: all three werewolves; monsterTurn.js)
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−1 toughness' }, { hits: 6, text: 'Disable Terrifying Howl' }],
    abilities: [
      A('physical', 'Vicious Pursuit', '1-3', 'Pursue (8) and Attack (3)'),
      A('mental', 'Terrifying Howl', '4-5', 'Area Attack (3, Rad 3)'),
      A('none', 'Lick Wounds', '6', 'Retreat (5) and Heal (3)'),
    ],
    evidence: { attack: 'P', observations: ['PA', 'CM', 'GL'], lair: 'TS' },
  },
  // Prime Werewolf (designer, 2026-12-06): ☠ (1 Skull: 75% wins only for an all-SS team), the Werewolf pushed to
  // extremes. Answers: Rallying Call's wolf was an experiment: a Malformed Werewolf (all-SS teams 78%; a full Werewolf: 53%); at most 3
  // summoned at a time; the night is won only when every monster on the map is dead; a wolf answers at the
  // Investigation marker nearest the Prime with no summoned wolf on it; the evidence is the Werewolf's exactly (the
  // werewolf family, 2026-12-10: its lair was a Hidden Cavern): Savage and Devastating Attacks tell it apart. Rules: primeWerewolf.js.
  {
    id: 'prime-werewolf', name: 'Prime Werewolf', hp: 32, toughness: 5, badge: 4, stars: 6, family: 'werewolf',   // 6: ☠ (1 Skull)
    fourPlayers: { dice: 1 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    traits: ['Corporeal', 'Beast'],
    note: 'Summons up to 3 wolves. Every monster on the map must die. Each other wolf within 3 adds +1 to its damage. Half speed indoors. Leaps through windows.',
    halfIndoors: true, leapsWindows: true,
    objective: 'Kill: wear its health down to 0, and every wolf it has summoned.',
    weakness: ['silver'], immune: [],
    packHunter: true,
    weaknessTrack: [{ hits: 2, text: '−2 toughness' }, { hits: 4, text: 'Rallying Call only howls' }, { hits: 6, text: 'Disable Alpha’s Hide' }, { hits: 8, text: '−1 die' }],
    abilities: [
      A('physical', 'Savage Pursuit', '1-3', 'Pursue (12) and Attack (6), then Exhaust (defensive die)'),
      A('mental', 'Rallying Call', '4-5', 'Summon (Malformed Werewolf, 3). If it can’t: Area Attack (5, Rad 4)'),
      A('physical', 'Blood Feast', '6', 'Pursue (6), Consume (4) and Heal (4)'),
      A('none', 'Alpha’s Hide', 'Persistent', 'At end of turn Heal (3), unless silver hit it this round'),
    ],
    evidence: { attack: 'P', observations: ['PA', 'CM', 'GL'], lair: 'TS' },
  },
  {
    id: 'barghest', name: 'Barghest', hp: null, toughness: null, badge: 2, stars: 1, family: 'barghest',
    outdoorsOnly: true,   // can't enter buildings
    traits: ['Semi-Corporeal', 'Dissipating'],
    note: 'Start: outdoors, by its Lair. Can’t enter buildings. Cleanse at {9} to cross the river. The way out opens 3 rounds after midnight.',
    objective: 'Escape: every investigator must be cleansed at the Holy Water Basin in the Church {9} before they can cross the river. The way out opens 3 rounds after midnight: from then, one cleansed investigator reaching the Start space wins for the team.',
    weakness: ['salt', 'holy'], immune: ['crystal', 'iron', 'fire', 'silver'],
    weaknessTrack: [{ hits: 1, text: 'Disable Death Gaze for ⌛' }, { hits: 2, text: 'Disable Death Gaze for ⌛' }, { hits: 4, text: 'Disable Shadow Trap' }],
    abilities: [
      A('mental', 'Death Gaze', 'Persistent', 'At end of turn, LoS Attack (10)'),
      A('none', 'Stalk', '1-4', 'Pursue (5)'),
      A('spiritual', 'Shadow Trap', '5-6', 'Teleport (nearest light source) and Trap (2 dice)'),
    ],
    evidence: { attack: 'M', observations: ['PA', 'EY', 'CK'], lair: 'UD' },
  },
  // Pack of Barghests (designer, 2026-12-06): ★★★. Three Barghests: the card's at its lair, two more on the nearest road
  // spaces (monsters.js spawnPack). The Barghest's objective (one cleansed escape wins) and abilities, each its own.
  // Evidence: the Barghest's exactly (the barghest family, 2026-12-10: its lair was a Hidden Cavern).
  {
    id: 'barghest-pack', name: 'Pack of Barghests', hp: null, toughness: null, badge: 2, stars: 4, family: 'barghest',
    pack: { kind: 'barghest', count: 2 },
    outdoorsOnly: true,
    traits: ['Semi-Corporeal', 'Dissipating'],
    note: 'Three of them: each one’s gaze lands on its own. Can’t enter buildings. Cleanse at {9} to cross the river. The way out opens 3 rounds after midnight.',
    objective: 'Escape: every investigator must be cleansed at the Holy Water Basin in the Church {9} before they can cross the river. The way out opens 3 rounds after midnight: from then, one cleansed investigator reaching the Start space wins for the team.',
    weakness: ['salt', 'holy'], immune: ['crystal', 'iron', 'fire', 'silver'],
    weaknessTrack: [{ hits: 1, text: 'Disable Death Gaze for ⌛' }, { hits: 2, text: 'Disable Death Gaze for ⌛' }, { hits: 4, text: 'Disable Shadow Trap' }],
    abilities: [
      A('mental', 'Death Gaze', 'Persistent', 'At end of turn, LoS Attack (10)'),
      A('none', 'Stalk', '1-4', 'Pursue (5)'),
      A('spiritual', 'Shadow Trap', '5-6', 'Teleport (nearest light source) and Trap (2 dice)'),
    ],
    evidence: { attack: 'M', observations: ['PA', 'EY', 'CK'], lair: 'UD' },
  },
  // Alpha Pack of Barghests (designer, 2026-12-06): ☠. The Alpha and two Barghests. Flush Out (redMonarch.js-style
  // own file: barghestPack.js): the Alpha weighs every building with a wall within Mid range of it and someone inside,
  // drives them out through the door furthest from it, and blocks all the building's doors (25 health each; melee
  // breaks them). Evidence: the Barghest's exactly (the barghest family, 2026-12-10: its lair was an Uncovered Grave).
  {
    id: 'alpha-pack', name: 'Alpha Pack of Barghests', hp: null, toughness: null, badge: 2, stars: 5, family: 'barghest',
    pack: { kind: 'barghest', count: 2 },
    outdoorsOnly: true,
    traits: ['Semi-Corporeal', 'Dissipating'],
    note: 'The Alpha and two Barghests. Can’t enter buildings, but Flushes Out the one it chooses near it and bars its doors. Cleanse at {9} to cross the river. The way out opens 3 rounds after midnight.',
    objective: 'Escape: every investigator must be cleansed at the Holy Water Basin in the Church {9} before they can cross the river. The way out opens 3 rounds after midnight: from then, one cleansed investigator reaching the Start space wins for the team.',
    weakness: ['salt', 'holy'], immune: ['crystal', 'iron', 'fire', 'silver'],
    weaknessTrack: [{ hits: 1, text: 'Disable Death Gaze for ⌛' }, { hits: 2, text: 'Disable Flush Out for ⌛' }, { hits: 4, text: 'Disable Flush Out permanently' }],
    abilities: [
      A('mental', 'Death Gaze', 'Persistent', 'At end of turn, LoS Attack (10)'),
      A('none', 'Stalk', '1-2', 'Pursue (5)'),
      A('none', 'Flush Out', '3-5', 'Flush Out (a building with a wall within Mid range; it closes in 8 first)'),
      A('spiritual', 'Shadow Trap', '6', 'Teleport (nearest light source) and Trap (2 dice)'),
    ],
    evidence: { attack: 'M', observations: ['PA', 'EY', 'CK'], lair: 'UD' },
  },
  {
    id: 'hellhounds', name: 'Hellhounds', hp: 3, toughness: 2, badge: 4, stars: 3,
    // Later (monster health): killing a hound sends the whole pack back to the
    // Lair; the pack only shrinks through its weakness.
    pack: true,
    traits: ['Corporeal', 'Demon'],
    note: 'Respawns at Lair when killed. Pinned players cannot move.',
    objective: 'Disrupt the Ritual: carry holy water from the Holy Water Basin in the Church {9} to the Lair.',
    weakness: ['holy', 'crystal'], immune: ['fire'],
    weaknessTrack: [{ hits: 1, text: '−1 die' }, { hits: 3, text: '−1 die' }, { hits: 5, text: '−1 die' }],
    abilities: [
      A('none', 'Demonic Fire', 'Persistent', 'Ignores lowest defensive die'),
      A('physical', 'Harrow', '1-4', 'Pursue (5) and Attack (3)'),
      A('physical', 'Pin', '5-6', 'Pursue (5) and Pin (5)'),
    ],
    evidence: { attack: 'P', observations: ['PA', 'BU', 'WD'], lair: 'OR' },
  },
  {
    id: 'skinwalker', name: 'Skinwalker', hp: 20, toughness: 4, badge: 2, stars: 2,
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    fourPlayers: { dice: 1 },   // with 4 investigators: one more action die
    traits: ['Corporeal', 'Intelligent', 'Cursed'],
    note: 'Avoids traps. When the first player reaches the Lair, stun Skinwalker and reduce its toughness to 0 for ⌛.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['crystal', 'holy'], immune: ['silver'],
    weaknessTrack: [{ hits: 1, text: 'Reset Curseblood Ritual' }, { hits: 3, text: '−2 toughness' }, { hits: 6, text: 'Disable Curseblood Ritual' }],
    abilities: [
      A('physical', 'Wolf Prowl', '1-3', 'Outflank (15) and Attack (die)'),
      A('physical', 'Bear Maul', '4-5', 'Pursue (5) and Drag (die, 5M into nearest building)'),
      A('spiritual', 'Curseblood Ritual', '6', 'Teleport to Lair, +1 ritual. At 3 ritual: Global Attack (10)'),
    ],
    evidence: { attack: 'S', observations: ['PA', 'HL', 'EY'], lair: 'TS' },
  },
  {
    id: 'wendigo', name: 'Wendigo', hp: 20, toughness: 1, badge: 2, stars: 4,
    fourPlayers: { dice: 1, hp: 32 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    traits: ['Corporeal', 'Intelligent', 'Regenerative'],
    note: 'Avoids traps. Consume heals equal to damage. Lure causes players to move towards Wendigo.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire'], immune: ['iron', 'silver'],
    weaknessTrack: [{ hits: 1, text: 'Disable Regeneration until Wendigo feeds' }, { hits: 3, text: 'Disable Regeneration until Wendigo feeds' }, { hits: 5, text: 'Disable Regeneration permanently' }],
    abilities: [
      A('none', 'Regeneration', 'Persistent', 'At end of turn Heal (4)'),
      A('physical', 'Inhuman Speed', '1-3', 'Outflank (20) Attack (die)'),
      A('physical', 'Feed', '4-6', 'Lure (die, R4), Consume (die)'),
    ],
    evidence: { attack: 'M', observations: ['CS', 'BN', 'EY'], lair: 'TS' },
  },
  {
    id: 'banshee', name: 'Banshee', hp: 15, toughness: 2, badge: 1, stars: 3,
    fourPlayers: { dice: 1 },   // with 4 investigators: one more action die
    traits: ['Corporeal', 'Fae'],
    floats: true,   // she flies (Perch, Swoop): floodwater doesn't slow her (eventPlay.js floats; designer, 2026-12-04)
    note: 'While on rooftops, Banshee is outside Close range.',
    objective: 'Kill: wear its health down to 0. Side objective: from 3 rounds after she rises, bring the heirloom to the Unmarked Grave in the cemetery, and she is defeated at once.',
    weakness: ['iron', 'silver'], immune: [],
    weaknessTrack: [{ hits: 1, text: 'Grounded until next Perch' }, { hits: 3, text: 'Grounded until next Perch' }, { hits: null, text: 'Discard Silver to pull her down to your space', pull: true }],
    abilities: [
      A('none', 'Perch', 'Persistent', 'Move to the rooftop nearest the player closest to the heirloom'),
      A('mental', 'Keen', '1-4', 'Area Attack (2 dice, R5). Only affects outdoor spaces'),
      A('physical', 'Swoop', '5-6', 'Immediately land adjacent to the nearest player and Attack (5)'),
    ],
    evidence: { attack: 'M', observations: ['CK', 'HR', 'GL'], lair: 'UG' },
  },
  {
    id: 'ushi-oni', name: 'Ushi-Oni', hp: 30, toughness: 5, badge: 1, stars: 2,
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    traits: ['Corporeal', 'Demon'],
    note: 'End of turn: Move (10) toward Lair. Ignores walls; can’t cross salt. Seized players are at Death’s Door. Carried to Lair = killed.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['salt', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−1 toughness and drop player' }, { hits: 2, text: '−1 toughness and drop player' }, { hits: 3, text: '−1 toughness and drop player' }],
    abilities: [
      A('physical', 'Abduct', '1-3', 'Pursue (10) and Seize player'),
      A('physical', 'Run Down', '4-5', 'Trample (die, 5)'),
      A('spiritual', 'Miasma', '6', 'Area Attack (4, Rad 3)'),
    ],
    evidence: { attack: 'P', observations: ['WT', 'BN', 'CP'], lair: 'HC' },   // Bones for Hoofprints (designer, 2026-12-29): an ox's head on a crab's body, no hooves
  },
  {
    id: 'redcap', name: 'Redcap', hp: 9, toughness: 10, badge: 1, stars: 3, family: 'redcap',
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    pierceSpares: true,   // a Piercing blow can't kill it: it clings on at 1 (equipmentPlay.js)
    traits: ['Corporeal', 'Fae'],
    note: 'Piercing attacks can damage Redcap, but can’t land the killing blow.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['iron', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−3 HP, +1 die' }, { hits: 4, text: '−3 HP, +1 die' }, { hits: 8, text: '−3 HP' }],
    abilities: [
      A('physical', 'Chase', '1-3', 'Pursue (6) Attack (10)'),
      A('physical', 'Route', '4-6', 'Outflank (10) Attack (6)'),
    ],
    evidence: { attack: 'P', observations: ['PB', 'CM', 'BN'], lair: 'BR' },
  },
  // Goblin (designer, 2026-12-06): the Redcap for beginners, target ★ (75% for an all-D team). Normal weapons bite a
  // little (toughness 3), iron and holy hits take health without making it angrier, and it Skulks away ("it knows
  // it's fighting humans that can kill it"). Evidence: the Redcap's exactly (the redcap family,
  // 2026-12-10: it had Signs of Distress for the Mangled Window).
  // Also the Red Monarch's court (redMonarch.js): summoned Goblins flee when their Monarch falls.
  {
    id: 'goblin', name: 'Goblin', hp: 7, toughness: 3, badge: 1, stars: 1, family: 'redcap',   // all-D teams: 76% over 70 games (8 health: 71%; toughness 4: 53%, 2: 98%)
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    pierceSpares: true,
    traits: ['Corporeal', 'Fae'],
    note: 'Piercing attacks can damage it, but can’t land the killing blow.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['iron', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−3 HP' }, { hits: 3, text: '−3 HP' }],
    abilities: [
      A('physical', 'Chase', '1-3', 'Pursue (6) Attack (5)'),
      A('physical', 'Route', '4-5', 'Outflank (8) Attack (3)'),
      A('none', 'Skulk', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'P', observations: ['PB', 'CM', 'BN'], lair: 'BR' },
  },
  // Red Monarch (designer, 2026-12-06): the king of the redcaps, the Redcap's expert level. ☠ if all-SS teams win
  // about 75%. Answers: Muster the Court summons Goblins (most 2); once the Monarch falls the win is secured, and its
  // Goblins flee for the edge of the map, Retreat there and are gone two turns later, each escaping with 5 Obols of
  // the bonus loot; the Blood-Soaked Crown as pitched; the Redcap's evidence exactly (the redcap family, 2026-12-10:
  // its lair was a Disturbed Room); Goblins keep their Skulk. Rules: redMonarch.js.
  {
    id: 'red-monarch', name: 'Red Monarch', hp: 22, toughness: 8, badge: 2, stars: 5, family: 'redcap',   // Tuned 2026-12-06: all-SS 78% (toughness 10, 18 health: 60%)
    pierceSpares: true,
    bloodCrown: true,
    traits: ['Corporeal', 'Fae'],
    note: 'Piercing attacks can’t land the killing blow. Its crown must drink: a turn it draws no blood, it withers. When it falls, its Goblins flee with the loot.',
    objective: 'Kill: wear its health down to 0. Its Goblins flee when it falls; each that escapes steals 5 Obols of the bonus.',
    weakness: ['iron', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−4 HP, +1 die' }, { hits: 3, text: '−4 HP, +1 die' }, { hits: 6, text: 'Muster the Court only howls' }, { hits: 9, text: '−4 HP' }],
    abilities: [
      A('physical', 'Iron-Shod Charge', '1-2', 'Pursue (8) Attack (12)'),
      A('physical', 'Flanking Hunt', '3-4', 'Outflank (14) Attack (8)'),
      A('mental', 'Muster the Court', '5-6', 'Summon (Goblin, 2). If it can’t: Area Attack (6, Rad 3)'),
      A('none', 'Blood-Soaked Crown', 'Persistent', 'End of turn: drew blood, it heals 2; drew none, it loses 3'),
    ],
    evidence: { attack: 'P', observations: ['PB', 'CM', 'BN'], lair: 'BR' },
  },
  {
    id: 'poltergeist', name: 'Poltergeist', hp: null, toughness: null, badge: 1, stars: 2,
    fourPlayers: { blow: 1 },   // with 4 investigators its hits deal 1 more (balance, 2026-12-27: docs/PLAYTEST.md)
    traits: ['Incorporeal', 'Spirit'],
    note: 'Has no physical body. When it hurts you, discard a Salt item to disrupt that attack for everyone it hit.',
    objective: 'Destroy the Anchors: at 4 Objective markers, then at the Lair, slot a 6 to destroy the spiritual anchor there.',
    weakness: ['salt', 'iron'], immune: [],
    weaknessTrack: [{ hits: 1, text: 'Interrupt this turn' }, { hits: 2, text: 'Interrupt this turn' }, { hits: 3, text: 'Interrupt this turn' },
      { hits: null, text: 'Discard Salt to disrupt an attack', react: 'disrupt' }],
    abilities: [
      A('mental', 'Torment', '1-3', 'Area Attack (die, nearest occupied building to Lair)'),
      A('physical', 'Heave', '4-6', 'Target (nearest player to Lair) and Pin (5)'),
    ],
    evidence: { attack: 'M', observations: ['GL', 'CS', 'BA'], lair: 'UR' },
  },
  {
    id: 'white-lady', name: 'White Lady', hp: null, toughness: null, badge: 1, stars: 2,
    vows: { count: 3, target: [4, 6, 9, 11] },   // the ceremony (vows.js): the target by how many investigators are left
    traits: ['Incorporeal', 'Spirit'],
    note: 'If no occupied building is targeted, uses Infatuation (ignore die).',
    objective: 'Set her soul free: bring the Decayed Wedding Gown (Boutique {3}), the Tarnished Wedding Ring (Curio Shop {7}) and the Desiccated Finger Bone (Funeral Parlor {11}) to the Church {9}, then make three vows there: dice given together, plus Faith.',
    weakness: ['salt', 'fire'], immune: ['iron'],
    weaknessTrack: [{ hits: 1, text: 'Trigger Regret' }, { hits: 3, text: 'Trigger Regret' }, { hits: 6, text: 'Trigger Regret, disable Wrath' }],
    abilities: [
      A('none', 'Infatuation', '1-3', 'Target & appear inside (occupied building nearest {9}), Block (all doors)'),
      A('physical', 'Wrath', '4-5', 'Target (least injured player inside), Attack (3 dice)'),
      A('mental', 'Regret', '6', 'Unblock (all doors), Area Attack (die, all players inside)'),
    ],
    evidence: { attack: 'M', observations: ['HR', 'CS', 'CK'], lair: 'UR' },
  },
  {
    id: 'strigoi', name: 'Strigoi', hp: 10, toughness: null, badge: 1, stars: 3,
    traits: ['Corporeal', 'Revenant'],
    note: 'Only damaged by the Blessed Cosor (one of your dice, ignoring toughness). Drain and Unholy Burn always target the Cosor holder, wherever they are; with no one holding it, they strike whoever is in Close range.',
    objective: 'Kill with the Blessed Cosor: take the Cosor (a Romanian knife) from the Lair, sharpen it at the Outdoor Store {12}, bless it at the Church {9}, then strike the Strigoi with it.',
    weakness: ['holy'], immune: [],
    weaknessTrack: [{ hits: null, text: 'Discard Holy to prevent Exhaust', react: 'exhaust' }],
    abilities: [
      // Reworked by the designer (Nov 2026): every attack hunts the Cosor holder or reels players in.
      A('spiritual', 'Drain', '1-3', 'Target (Cosor holder) and Attack (die), then Exhaust (defensive die)'),
      A('spiritual', 'Charm', '4-5', 'Area Attack (4, Rad 8); everyone it hurts: Pull (4) toward it and Exhaust (all defensive dice)'),
      A('physical', 'Unholy Burn', '6', 'Target (Cosor holder) and Attack (4), then Drop (Cosor): it lies there, and they can’t move or pick it up on their next turn'),
    ],
    evidence: { attack: 'S', observations: ['TB', 'IR', 'GS'], lair: 'UG' },
  },
  {
    id: 'adze', name: 'Adze', hp: 30, toughness: 2, badge: 3, stars: 4,
    fourPlayers: { hp: 90, swarmDice: 1 },   // with 4 investigators: the Nest has 90 health, swarms strike with one more die
    // It stays in its cocoon in the Lair; its actions are carried out by fly
    // swarms that cross any terrain but not walls.
    body: 'cocoon', actsBy: 'swarm',
    traits: ['Corporeal', 'Intelligent'],
    note: 'Attacks target only NPCs. NPCs are Frail and can be Defended. On NPC death: Global Attack (die × ☠). No NPCs left: attacks are Global.',
    objective: 'Kill the Nest at the Lair, while defending the victims at the Hotel {1}, the Bar {5} and the Hospital {13} from its fly swarms.',
    weakness: ['fire', 'holy'], immune: ['crystal', 'salt', 'silver'],
    weaknessTrack: [{ hits: 1, text: '−1 toughness' }, { hits: 3, text: '−1 toughness' }, { hits: 5, text: '−1 die' }],
    abilities: [
      A('spiritual', 'Hotel Victim', '1-2', 'Attack ({1}, die) and Exhaust (defensive die)'),
      A('spiritual', 'Bar Victim', '3-4', 'Attack ({5}, die) and Exhaust (defensive die)'),
      A('spiritual', 'Infirmary Victim', '5-6', 'Attack ({13}, die) and Exhaust (defensive die)'),
    ],
    evidence: { attack: 'S', observations: ['PL', 'CH', 'FL'], lair: 'TS' },
  },
  {
    id: 'shadow-people', name: 'Shadow People', hp: null, toughness: null, badge: 0, stars: 3,
    // No body: the darkness around players ripples; it only takes shape to
    // strike (Umbral Stab, when a player enters a lit space).
    body: 'none', onEnterLit: { kind: 'physical', dmg: 'die' },
    traits: ['Incorporeal', 'Darkness'],
    note: 'Has no singular body. Attacks erupt from lit spaces. Dark spaces smother lit objects. All defensive dice are exhausted upon use.',
    objective: 'Light the Dark Room: carry lit candles from the Votive Candle Stand in the Church {9} to the Lair, one per investigator; the dark can snuff them out on the way.',
    weakness: ['fire', 'crystal'], immune: ['salt', 'holy', 'iron', 'silver'],
    weaknessTrack: [{ hits: null, text: 'Discard Fire & avoid 1 attack', react: 'attack' }, { hits: null, text: 'Discard Fire & keep candle lit', react: 'candle' }, { hits: null, text: 'Discard Magic & no light for ⌛' }],
    abilities: [
      A('physical', 'Umbral Stab', 'Persistent', 'Attack (die) any player the first time they enter a lit space on each move', { darkness: true }),
      A('none', 'Suffocating Darkness', 'Persistent', 'A player with a lit candle who ends their turn in the dark flips a coin. Tails: extinguish'),
    ],
    evidence: { attack: 'M', observations: ['US', 'EY', 'BA'], lair: 'UD' },
  },
  {
    // Designer, 2026-12-02. No dice (badge 0): it takes no actions, it chases (monsterTurn.js shamblerTurn).
    id: 'shambler', name: 'Shambler', hp: null, toughness: null, badge: 0, stars: 4,   // docs/PLAYTEST.md
    fourPlayers: { chase: { start: 5, burstAfter: 14 } },   // with 4 investigators: faster, and a longer wait (balance, 2026-12-27)
    actsBy: 'chase',
    chase: { start: 4, grow: 0.5, splitAt: 3, cap: 8, burstAfter: 12, growEvery: 5 },   // designer, 2026-12-02: 4, +1 every other turn, bursts at 12
    traits: ['Anomaly'],
    note: 'Rises at the Lair at midnight. Takes no actions: each turn it chases the nearest investigator, 4 spaces at midnight and 1 more every other turn. Reaching an investigator Envelops them: no damage, but they are trapped inside it (Encumbered: one die a turn) until freed.',
    objective: 'Survive: 12 turns after midnight it bursts into shimmering, shadowy gas. If every investigator is Enveloped, the night wins.',
    weakness: ['silver', 'salt', 'holy', 'crystal', 'iron', 'fire'], immune: [],
    weaknessTrack: [{ hits: null, text: 'Hit by 3 different elements: it releases everyone it has Enveloped, then splits in two. Both are stunned for a turn, then move again from 4.' }],
    abilities: [],
    evidence: { attack: 'M', observations: ['LH', 'BA', 'VN'], lair: 'IL' },
  },
  {
    // Designer, 2026-12-03. Its weaknesses are secret (game/rakshasa.js): two random, found at the Library; a ritual
    // disrupted (Pharmacy, Market) adds another.
    id: 'lesser-rakshasa', name: 'Lesser Rakshasa', hp: 12, toughness: 1, badge: 2, stars: 4,   // starters 34% at 4 players: docs/PLAYTEST.md
    fourPlayers: { dice: 1, hp: 26 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    hiddenWeakness: 2, regenUnweak: 4,   // designer, 2026-12-03: was hp 15, toughness 3, 3 dice, regen 8
    traits: ['Corporeal', 'Demon'],
    note: 'Two weaknesses, random each game and hidden until someone reaches the Library. Regenerates up to 4 a turn of the damage it takes from anything it isn’t weak to.',
    objective: 'Kill: wear its health down to 0.',
    weakness: [], immune: [],
    weaknessTrack: [],
    abilities: [
      A('physical', 'Impenetrable Fog', '1-3', 'Pursue (6) and Attack (die)', { fog: true }),
      A('physical', 'Deceptive Strike', '4-5', 'Pursue (6) and Attack (die)', { disguise: true }),
      A('none', 'Illusory Allies', '6', 'Two illusory clones at random places; it swaps places with one', { illusions: true }),
    ],
    evidence: { attack: 'M', observations: ['IR', 'LH', 'WD'], lair: 'OR' },
  },
  // Shade (designer, 2026-12-09): ★ fodder for low-level teams, in hunts and Incursions, and a future roaming spawn.
  // A plain Kill; two mechanics, both about light (rules: game/shade.js, with the designer's answers).
  {
    id: 'shade', name: 'Shade', hp: 8, toughness: 2, badge: 1, stars: 1, family: 'shade',
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    shadowBound: true,   // +2 toughness in a dark space, none in a lit one (shade.js)
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Shadow-bound: in the dark its toughness is 2 higher; in the light it has none.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }, { hits: 3, text: 'Disable Slip Through Shadows' }],
    abilities: [
      A('spiritual', 'Chill Touch', '1-3', 'Pursue (6) and Attack (4)'),
      A('spiritual', 'Slip Through Shadows', '4-5', 'Teleport (dark space nearest the nearest player) and Attack (3)'),
      A('none', 'Fade', '6', 'Retreat (6) into the dark'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' },
  },
  // Barghest Whelp (docs/ATTACK_TIERS_SPEC.md §5; 2026-12-10): the ★ Mental raider the Savage Attack's pool lacked,
  // and the barghest family's minion. Summoned only (an Attack's minion, an Incursion raider), never hunted: it would
  // share the Barghest's stars and evidence. A plain Kill, no gimmick; unlike its elders it is solid enough to wound.
  {
    id: 'barghest-whelp', name: 'Barghest Whelp', hp: 8, toughness: 2, badge: 1, stars: 1, family: 'barghest',
    raider: true, summonOnly: true,
    traits: ['Semi-Corporeal', 'Beast'],
    note: 'A young black hound with ember eyes. Its stare chills the mind.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['salt', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }, { hits: 3, text: 'Disable Mournful Bay' }],
    abilities: [
      A('mental', 'Baleful Stare', '1-3', 'Pursue (5) and Attack (4)'),
      A('mental', 'Mournful Bay', '4-5', 'Area Attack (3, Rad 2)'),
      A('none', 'Slink', '6', 'Retreat (5)'),
    ],
    evidence: { attack: 'M', observations: ['PA', 'EY', 'CK'], lair: 'UD' },
  },
  // The Mare (designer, 2026-12-14): ★★ (a placeholder on the current rules until the full rebalance), the first ★★
  // monster and the night-rider that gave the nightmare its name. A standalone monster, a plain Kill. One signature
  // mechanic, Ride, and one small rule, Keyholes (rules and the designer's answers: game/mare.js).
  {
    // Tuned 2026-12-14 (expert bots, 4 players, 20 games a cell): as pitched (14 health, toughness 3, Attacks 3 and 4,
    // Nightmare 2) every grade won 100%: Mental hits of 2-4 were blocked, and it died in a few turns. Toughness was
    // the lever (6: D 55%; 7: 50%; 6 with 20 health: D 45%, C and B 90-95%), with die attacks and Nightmare 3.
    id: 'mare', name: 'Mare', hp: 20, toughness: 6, badge: 2, stars: 2, family: 'mare',   // the mare family (2026-12-17)
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    keyholes: true,   // through any door, locked, chained or nailed (monsterTurn.js canWalk)
    ride: { reach: 8, lone: 2, steer: 4, nightmare: 3, dark: 2 },   // mare.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Rides a lone investigator: Encumbered, steered away from the team, and the Nightmare grows each turn. Slips through keyholes: no door stops it.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['iron', 'crystal'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'Disable Ride permanently' }],
    abilities: [
      A('mental', 'Creep', '1-3', 'Pursue (8) and Attack (die)'),
      A('mental', 'Ride', '4-5', 'Ride (8) onto a lone investigator. None alone in reach: Attack (die)'),
      A('none', 'Slip Away', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'M', observations: ['TB', 'LH', 'BA'], lair: 'UR' },
  },
  {
    // The Mother of Mares (designer, 2026-12-17: "go with the defaults"): the mare family's apex, ☠. The Mare pushed to
    // extremes (§2.5): Ride, Ridden Hard, Nightmare and Keyholes on bigger numbers, one new layer (Brood: she summons
    // Night Foals, at most 2) and an answerable passive (Deep Sleep: only an Iron or Magic blow from beside her rider
    // throws her off; mare.js `deep`). As the Mare, while she rides she rolls no dice: the ride is her turn. The Mare's
    // evidence exactly; a Devastating Attack tells her from the Mare.
    id: 'mother-of-mares', name: 'Mother of Mares', hp: 48, toughness: 7, badge: 4, stars: 6, family: 'mare',   // 6: ☠ (1 Skull)
    fourPlayers: { dice: 2, hp: 72 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    keyholes: true,   // through any door, locked, chained or nailed (monsterTurn.js canWalk)
    ride: { reach: 12, lone: 2, steer: 6, nightmare: 4, dark: 2, deep: true },   // mare.js; deep: Deep Sleep
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Rides a lone investigator: Encumbered, steered away from the team, and the Nightmare grows each turn. Stampede: a charge that runs over everyone in its line. Deep Sleep: only an Iron or Magic blow from beside her rider throws her off. Brood: she foals Night Foals (at most 2); every one must die too. Slips through keyholes.',
    objective: 'Kill: wear her health down to 0, and every foal with her.',
    weakness: ['iron', 'crystal'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'No more foals' }],
    abilities: [
      A('mental', 'Stampede', '1-2', 'Trample (2 dice, 10)'),   // 2026-12-17: punishes the team that keeps together
      A('mental', 'Ride', '3-4', 'Ride (12) onto a lone investigator. None alone in reach: Attack (2 dice)'),
      A('mental', 'Brood', '5', 'Summon (Night Foal, 2). If it can’t: Pursue (10) and Attack (2 dice)'),
      A('none', 'Slip Away', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'M', observations: ['TB', 'LH', 'BA'], lair: 'UR' },
  },
  {
    // The Night Foal (2026-12-17): the mare family's ★1, summon-only (§2.7, §2.8): the Mother's Brood, and what a Savage
    // Attack raises in a mare hunt. A plain Kill, no Ride: a speed bump. Never hunted (summonOnly).
    id: 'night-foal', name: 'Night Foal', hp: 8, toughness: 2, badge: 1, stars: 1, family: 'mare',
    raider: true, summonOnly: true,
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'A spindly foal of the night-mare, all legs and tangled mane. It kicks at your dreams.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['iron', 'crystal'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }],
    abilities: [
      A('mental', 'Nip', '1-3', 'Pursue (6) and Attack (die)'),
      A('mental', 'Kick', '4-5', 'Pursue (4) and Attack (die + 1)'),
      A('none', 'Shy Away', '6', 'Retreat (5)'),
    ],
    evidence: { attack: 'M', observations: ['TB', 'LH', 'BA'], lair: 'UR' },
  },
  // The Dullahan (designer, 2026-12-14): ★★, the Irish headless rider, the Mare's opposite (it punishes a team that
  // bunches up). A standalone monster, a plain Kill. One signature mechanic, Bloody Lash, and one small rule, Gates
  // Flung Open (rules and the designer's answers: game/dullahan.js).
  {
    // Tuned 2026-12-14 (expert bots, 4 players, 40 games a cell): as pitched (16 health, toughness 4) D won 85%.
    // Toughness 5 and 20 health: D 40%, C 88% (toughness 6: D 25-33%, C 78-83%).
    id: 'dullahan', name: 'Dullahan', hp: 20, toughness: 5, badge: 2, stars: 2, family: 'dullahan',
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    flingsGates: true,   // through any door, and every locked, blocked or one-way door it crosses is breached (dullahan.js)
    traits: ['Corporeal', 'Fae'],
    note: 'Bloody Lash: its Lash hits everyone beside its target too. Gates fly open before it: every locked, blocked or one-way door it passes is smashed wide open for good.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'Lash hits only its target' }],
    abilities: [
      A('physical', 'Gallop', '1-3', 'Pursue (8) and Lash (die)'),
      A('physical', 'Ride Down', '4-5', 'Trample (die, 6)'),
      A('none', 'Wheel Away', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'P', observations: ['CK', 'HF', 'PB'], lair: 'BR' },
  },
  // The Death Coach (designer, 2026-12-16 pitch; answers 2026-12-17): ★★★★, the dullahan family's second rung. The
  // Dullahan's horse grew a carriage out of its own ribs, and something drives it. Two bodies: the Coach (this card,
  // the main health) and its Driver (death-coach-driver). Back to the Box, Rein In and Driven draw them together;
  // killing the Driver sends its health into the Coach; at 0 the Coach is Broken Down, and its linchpin finishes it
  // (rules and the answers: game/deathCoach.js). Not a raider. Evidence: the Dullahan's exactly (the ★4 row).
  {
    id: 'death-coach', name: 'Death Coach', hp: 30, toughness: 5, badge: 2, stars: 4, family: 'dullahan',
    pack: { kind: 'death-coach-driver', count: 1 },   // its Driver, on the nearest street space
    coach: { drivenExtra: 2, drivenDmg: { dice: 2 } },   // deathCoach.js
    flingsGates: true,   // the Dullahan's Gates Flung Open (dullahan.js)
    traits: ['Corporeal', 'Fae'],
    note: 'Two bodies: the Coach and its Driver. Driven: with its Driver beside it as it acts, its Ride Down tramples for 🎲🎲 and 2 spaces further, and carries the Driver along. Kill the Driver: its whole health goes into the Coach, and it climbs down again after the Coach’s next turn. At 0 health the Coach is Broken Down: beside it, pull its linchpin with a die of your Fighting need (B 4+) to destroy it and its Driver. Gates fly open before it.',
    objective: 'Kill: wear the Coach’s health down to 0, then pull its linchpin.',
    weakness: ['silver'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'Trample stops at the first it hits' }],
    abilities: [
      A('physical', 'Ride Down', '1-4', 'Trample (die, 8)'),
      A('none', 'Rein In', '5', 'Rein In (8)'),
      A('none', 'Wheel Away', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'P', observations: ['CK', 'HF', 'PB'], lair: 'BR' },
  },
  // The Death Coach's Driver (deathCoach.js): a headless coachman with a whip of spine, the Dullahan on foot. Comes only
  // with its Coach (summonOnly): killed, its health goes into the Coach, and it climbs down again.
  {
    id: 'death-coach-driver', name: 'Coach Driver', hp: 10, toughness: 4, badge: 2, stars: 4, family: 'dullahan', summonOnly: true,
    driverOf: 'death-coach',
    flingsGates: true,
    traits: ['Corporeal', 'Fae'],
    note: 'Bloody Lash: its Lash hits everyone beside its target too. Back to the Box: on a 6 it vanishes to its Coach’s side and lashes there. Killed: its whole health goes into the Coach, and it climbs down again.',
    objective: 'Kill it to wound the Coach: it comes back while the Coach stands.',
    weakness: ['silver'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'Lash hits only its target' }],
    abilities: [
      A('physical', 'Gallop', '1-4', 'Pursue (6) and Lash (die)'),
      A('physical', 'Spine Whip', '5', 'Pursue (6) and Lash (2 dice)'),
      A('physical', 'Back to the Box', '6', 'Immediately land adjacent to its Coach and Lash (2 dice)'),
    ],
    evidence: { attack: 'P', observations: ['CK', 'HF', 'PB'], lair: 'BR' },
  },
  // The Preta (designer, 2026-12-14): ★★, the hungry ghost (Sanskrit preta), the first Spiritual ★★. A standalone
  // monster, a plain Kill. One signature mechanic, Hunger, and the offering that answers it (rules and the
  // designer's answers: game/preta.js).
  {
    // Tuned 2026-12-14 (expert bots, 4 players, 40 games a cell): as pitched (18 health) D 18%, C 78%; 16 health: D 25%,
    // C 83% (toughness 3: D 43%, C 90%). Feeding is the counterplay: with the bots never feeding it, C won 40%.
    id: 'preta', name: 'Preta', hp: 16, toughness: 4, badge: 2, stars: 2, family: 'preta',
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    hungers: true,   // Hunger: +1 a round, added to every attack; an offering resets it (preta.js)
    traits: ['Incorporeal', 'Spirit'],
    note: 'Hunger: it grows 1 hungrier each round, and every attack deals its Hunger more. From beside it, discard any Equipment card as an offering: its Hunger drops to 0.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'Hunger stops growing' },
      { hits: null, text: 'Discard any Equipment from beside it: its Hunger drops to 0', feed: true }],
    abilities: [
      A('spiritual', 'Grasp', '1-3', 'Pursue (6) and Attack (die)'),
      A('spiritual', 'Devour', '4-5', 'Pursue (6) and Consume (die)'),
      A('none', 'Drift', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'S', observations: ['OF', 'FL', 'US'], lair: 'OR' },
  },
  // The Hungry Host (designer, 2026-12-16; answers 2026-12-17): ★★★★, the preta family's second rung, three bloated
  // ghosts joined by one throat. The Preta's rules, three bodies (spawnPack, as the Gremlin Swarm) and one shared
  // Hunger: one offering resets it for all, and all three attack at it (rules and the answers: game/preta.js). Not a
  // raider (a pack can't rise as one minion). Evidence: the Preta's exactly (the preta family; the ★4 row).
  {
    // Tuned 2026-12-17 (expert bots, 4 players, 20 games a cell): three full Pretas (16 health) played as ★★★★★ (A 65%,
    // S 75%); toughness 3 moved nothing (A 65%); 12 health each: A 80%, B 20%.
    id: 'hungry-host', name: 'Hungry Host', hp: 12, toughness: 4, badge: 2, stars: 4, family: 'preta',
    pack: { kind: 'hungry-host', count: 2 },   // the card's own and two more: three bodies, each with the card's numbers
    hungers: true, sharedHunger: true,   // preta.js: one Hunger for the three
    traits: ['Incorporeal', 'Spirit'],
    note: 'Three bodies, each its own turn and health, and one Hunger: it grows 1 a round, and every attack of every body deals its Hunger more. From beside any of them, discard any Equipment card as an offering: the Hunger drops to 0 for all three. Every one must die.',
    objective: 'Kill: wear the health of all three down to 0.',
    weakness: ['fire'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }, { hits: 6, text: 'Hunger stops growing' },
      { hits: null, text: 'Discard any Equipment from beside it: its Hunger drops to 0', feed: true }],
    abilities: [
      A('spiritual', 'Grasp', '1-3', 'Pursue (6) and Attack (die)'),
      A('spiritual', 'Devour', '4-5', 'Pursue (6) and Consume (die)'),
      A('none', 'Drift', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'S', observations: ['OF', 'FL', 'US'], lair: 'OR' },
  },
  // The Ankou (designer, 2026-12-14): ★★, Death's servant of Breton folklore, the first objective monster at ★★. Built
  // from the legend: his creaking cart keeps to the streets and comes for one investigator; break it by pulling its
  // linchpins, and whoever pulls one is the one he comes for (rules, the lore and the designer's answers: game/ankou.js).
  {
    // Tuned 2026-12-14 (ankou.js has the steps): D 48%, C 80%, B 83% at 40 games a grade.
    id: 'ankou', name: 'Ankou', hp: null, toughness: 4, badge: 2, stars: 3,
    outdoorsOnly: true,   // the cart keeps to the streets; a companion walks in (ankou.js Fetch)
    marks: true,          // the Mark, the linchpins, shying horses (ankou.js)
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'He has come for one investigator (the most hurt): his cart drives to where a companion can walk to them, indoors too, and strike. Beside the cart, spend a 6 to pull a linchpin (one a round): Death\'s touch hurts you, you become the one he has come for, and the horses bolt. A blow through his toughness, or any Magic, makes the horses shy: no move next turn.',
    objective: 'Break the Cart: from beside it, spend a rolled 6 to pull a linchpin, one a round (whoever pulls one takes Death\'s touch and is the one he comes for next). With all 4 pulled, the wheel comes off and the Ankou is banished.',
    weakness: ['crystal'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: 'A linchpin works loose' }, { hits: 6, text: 'Disable The Head Turns permanently' }],
    abilities: [
      A('spiritual', 'Drive On', '1-3', 'Pursue (8) and Fetch (2 dice)'),
      A('spiritual', 'The Head Turns', '4-5', 'Pursue (4) and LoS Attack (die)'),
      A('spiritual', 'The Scythe', '6', 'Area Attack (die, 1)'),
    ],
    evidence: { attack: 'S', observations: ['CK', 'HF', 'GS'], lair: 'OS' },
  },
  // The Lantern Man (designer, 2026-12-15): ★, the marsh light of the fens, the first standalone Mental ★ and a ★
  // Mental raider. A plain Kill; one mechanic, Drawn to the Light (the Shade's opposite) (rules,
  // the lore and the designer's answers: game/lanternMan.js).
  {
    // Tuned 2026-12-15 (expert bots, 4 players): as pitched (10 health, toughness 2, 1 die, Attack die) every grade won
    // 100%: it died in 2 rounds. 14 health, toughness 4, 2 dice, attacks die + 2: all-D 86% over 160 games, all-C 99%.
    id: 'lantern-man', name: 'Lantern Man', hp: 14, toughness: 4, badge: 2, stars: 1,
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    drawnToLight: true,   // it comes for those standing in light first (lanternMan.js)
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Drawn to the Light: it comes for the investigators standing in light first, the nearest of them.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['crystal', 'silver'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }, { hits: 3, text: 'Disable Lead Astray' }],
    abilities: [
      A('mental', "Will-o'-the-Wisp", '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('mental', 'Lead Astray', '4-5', 'Pursue (4), Lure (die, R4) and Attack (die + 2)'),
      A('none', 'Gutter Out', '6', 'Retreat (6) into the dark'),
    ],
    evidence: { attack: 'M', observations: ['PL', 'LH', 'WT'], lair: 'UR' },
  },
  // The Kappa (designer, 2026-12-15): ★, the river imp of Japanese folklore, a Physical ★ raider. A plain Kill; one
  // mechanic, the Dish and the bow that mirrors it (rules, the lore and the designer's answers: game/kappa.js).
  {
    // Tuned 2026-12-15 (expert bots, 4 players, 40 games): all-D 88% bowing, 60% when the bots never bow (BOT_BOW=0).
    id: 'kappa', name: 'Kappa', hp: 14, toughness: 5, badge: 2, stars: 1,
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    dish: true,       // the Dish: rolled each round; mirror it from beside it to bow, and it spills (kappa.js)
    traits: ['Corporeal', 'Fae'],
    note: 'The Dish: each round it rolls 2 dice for the water in its dish. From beside it, spend free dice that mirror them exactly to bow: it bows back and spills it. Spilled, it has no toughness and its blows are halved through its next turn; then it refills the dish.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['iron'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Wrestle', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Pull Under', '4-5', 'Pursue (4) and Attack (2 dice)'),
      A('none', 'Back to the River', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'P', observations: ['WT', 'OF', 'CH'], lair: 'HC' },
  },
  // The Duppy (designer, 2026-12-15): ★, the restless dead of Caribbean folklore, a Spiritual ★ raider. A plain Kill
  // whose counterplay is fetched from the sites: dry beans at the Market, beads at the Boutique, scattered for it to
  // count (rules, the lore and the designer's answers: game/duppy.js).
  {
    // Tuned 2026-12-15 (expert bots, 4 players, 40 games): 14 health: all-D 72% (40% when the bots never scatter),
    // all-C 90%; 12 health: all-D 82%. A rule against counting two turns running changed nothing (D 68%): left out.
    id: 'duppy', name: 'Duppy', hp: 12, toughness: 4, badge: 2, stars: 1,
    // Not a raider (docs/MONSTER_DESIGN.md §1.19): its counterplay needs the Market and the Boutique, which neither a
    // raid on Home Base nor another monster's hunt hands out.
    counts: true,     // it stops to count scattered handfuls (duppy.js)
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'It must count: fetch dry beans from the Market or beads from the Boutique and scatter a handful on your space. If it starts an action on or beside a scattered space, or steps onto or beside one, it stops to count it, and the rest of its turn is lost.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['salt', 'fire'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Calling Your Name', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('spiritual', 'Duppy Breath', '4-5', 'Pursue (4) and Area Attack (die, 1)'),
      A('none', 'Fade Among the Graves', '6', 'Retreat (6) into the dark'),
    ],
    evidence: { attack: 'S', observations: ['RF', 'OF', 'WD'], lair: 'OS' },
  },
  // The Pontianak (designer, 2026-12-15): ★, the woman's ghost of Malay folklore, a Mental ★ pure objective. Facing:
  // she faces the one she hunts and strikes only what is in front of her; drive an iron nail into her nape from directly
  // behind her (rules, the lore and the designer's answers: game/pontianak.js, game/facing.js).
  {
    id: 'pontianak', name: 'Pontianak', hp: null, toughness: null, badge: 2, stars: 1,
    facing: 'behind', // facing.js: her weak spot is behind her
    seal: { item: 'nail', label: 'Drive the nail', verb: 'drives the iron nail into the nape of the Pontianak’s neck: she is a harmless woman again.',
      text: 'From behind her (any of the three spaces at her back), spend a free die of 4 or more: the nail goes in, and she is beaten.' },
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'She faces the investigator she hunts and strikes only what is in front of her. Fetch an iron nail from the Outdoor Store and, from behind her (any of the three spaces at her back), drive it in with a free die of 4 or more.',
    objective: 'Nail Her: take an iron nail at the Outdoor Store {12}; from behind her (any of the three spaces at her back), spend a free die of 4 or more to drive it into the nape of her neck (from 3 rounds after she rises).',
    weakness: ['iron'], immune: [],
    weaknessTrack: [{ hits: 1, text: 'Interrupt this turn' }, { hits: 3, text: 'Interrupt this turn' }],
    abilities: [
      A('mental', 'Frangipani on the Wind', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('mental', 'Long Nails', '4-5', 'Pursue (4) and Attack (2 dice)'),
      A('mental', 'The Cry Falls Silent', '6', 'Pursue (8) and Attack (die)'),
    ],
    evidence: { attack: 'M', observations: ['RF', 'HR', 'PB'], lair: 'UD' },
  },
  // The Jiangshi (designer, 2026-12-15): ★★, the hopping corpse of Chinese folklore, a Physical ★★ pure objective.
  // Breath: it hunts only those who moved this round; stick a written talisman on it from directly in front (rules, the
  // lore and the designer's answers: game/jiangshi.js, game/facing.js).
  {
    id: 'jiangshi', name: 'Jiangshi', hp: null, toughness: null, badge: 2, stars: 3,
    facing: 'front',  // facing.js: the talisman goes on its forehead
    breath: true,     // jiangshi.js: it finds only those who moved
    seal: { item: 'paper', mark: 'written', min: 5, label: 'Stick the talisman', verb: 'slaps the written talisman onto the Jiangshi’s forehead: it stops dead.',
      text: 'From the space directly in front of it, spend a free die of 5 or more: the talisman sticks, and it is beaten.' },
    traits: ['Corporeal', 'Revenant'],
    note: 'Blind, it finds the living by their breath: each round it hunts only the investigators who moved on their turn (any step). Stand still while someone else moves and it can’t find you; if no one moved, it finds everyone. It faces the one it hunts and strikes only what is in front of it.',
    objective: 'The Talisman: take yellow paper at the Curio Shop {7}, have it written at the Church {9}, then from the space directly in front of the Jiangshi spend a free die of 5 or more to stick it on its forehead (from 3 rounds after it rises).',
    weakness: ['fire'], immune: [],
    weaknessTrack: [{ hits: 1, text: 'Interrupt this turn' }, { hits: 3, text: 'Interrupt this turn' }],
    abilities: [
      A('physical', 'Hop', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Drain Qi', '4-5', 'Pursue (4) and Area Attack (2 dice, 2)'),
      A('physical', 'Stiff-Armed Lunge', '6', 'Pursue (8) and Attack (2 dice)'),
    ],
    evidence: { attack: 'P', observations: ['WD', 'IR', 'GS'], lair: 'IL' },
  },
  // The Ghūl (designer, 2026-12-15): ★★, the desert shapeshifter of Arabian folklore, a Mental ★★ raider. A plain Kill;
  // one mechanic, One Blow: only the first blow that wounds it each round counts (rules, the lore and the designer's
  // answers: game/ghul.js).
  {
    id: 'ghul', name: 'Ghūl', hp: 16, toughness: 3, badge: 2, stars: 2,
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill, no objective or gimmick needed)
    oneBlow: true,    // ghul.js: one wound a round
    traits: ['Corporeal', 'Demon'],
    note: 'Strike it only once: each round, only the first blow that deals it damage wounds it. Every blow after that, until the next round, does nothing.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('mental', 'Calling by Name', '1-3', 'Pursue (4), Lure (die, R4) and Attack (die + 2)'),
      A('mental', 'Rend', '4-5', 'Pursue (6) and Attack (2 dice)'),
      A('none', 'Among the Ruins', '6', 'Retreat (6) into the dark'),
    ],
    evidence: { attack: 'M', observations: ['BN', 'GS', 'BU'], lair: 'UD' },
  },
  // The Golem (designer, 2026-12-15): ★★, the clay giant of Jewish folklore, a Physical ★★ raider. A plain Kill; Emet
  // (rub out the letters on its brow, an Arcane test), Literal (it hunts whoever last struck at it) and Topple (rules,
  // the lore and the designer's answers: game/golem.js).
  {
    id: 'golem', name: 'Golem', hp: 18, toughness: 8, badge: 2, stars: 2,
    raider: true,   // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    emet: { letters: 3, step: 2, crush: { dice: 2 }, fallen: 4 },   // golem.js; fallen: the clay keeps half its toughness (2026-12-15: at 0 the fall decided every fight, D won 100%)
    literal: true,    // golem.js: it hunts whoever last struck at it
    traits: ['Corporeal', 'Construct'],
    note: 'Emet: beside it, spend a free die of your Arcane need (B 4+) to rub out a letter on its brow: −2 toughness. The third letter drops it on everyone beside it: it lies still a turn and keeps 4 toughness. Literal: it hunts whoever last struck at it or touched its brow.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['crystal'], immune: ['fire'],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Clay Fists', '1-3', 'Pursue (4) and Attack (die + 2)'),
      A('physical', 'Crushing Grip', '4-5', 'Pursue (3) and Attack (2 dice)'),
      A('physical', 'Unbidden', '6', 'Pursue (6) and Attack (2 dice)'),
    ],
    evidence: { attack: 'P', observations: ['WD', 'GL', 'CP'], lair: 'OR' },
  },
  // The Clockwork Golem (designer, 2026-12-16 pitch; 2026-12-17: "you can use the same clue"): ★★★★, the first cousin
  // (docs/MONSTER_DESIGN.md §2: one Observation swapped). Clay over brass gears, the word on its brow stamped on a
  // turning dial. The Golem's rules (Emet, Literal, Topple: golem.js) with the Gremlin's Sabotage (gremlin.js): a blow
  // that gets through jams the victim's best item, and since it hunts whoever last struck at it, every blow struck
  // puts the striker's gear at risk. Evidence: the Golem's with Odd Tracks swapped for the Gremlin's Sabotaged Machinery
  // (since the realignment, 2026-12-17: Glass Broken Outward swapped for the Gremlin's A Dismantled Engine).
  // Claude's defaults: not a raider (kept out of the Devastating pool for now); the Gremlin's homecoming (what it
  // jammed comes home Broken, 3 Broken spoils a rarity up, Rare at ★4) comes with Sabotage.
  {
    // Tuned 2026-12-17 (expert bots, 4 players, 20 games a cell): the Golem's numbers with Sabotage played ★★★ (B 70%,
    // A 95%). Health hardly mattered (32: B 50%, A 95%; Emet strips the toughness whatever its health), nor 4 letters
    // or a fallen toughness of 6; a third action die did: B 40%, A 85%.
    id: 'clockwork-golem', name: 'Clockwork Golem', hp: 18, toughness: 8, badge: 3, stars: 4, cousinOf: 'golem',
    emet: { letters: 3, step: 2, crush: { dice: 2 }, fallen: 4 },   // golem.js, as the Golem's
    literal: true,    // golem.js: it hunts whoever last struck at it
    sabotage: { snatch: null, take: 0, bolt: 0, blockedJam: 6, spoils: 3 },   // gremlin.js: jams only (no Spare Parts)
    traits: ['Corporeal', 'Construct'],
    note: 'Emet: beside it, spend a free die of your Arcane need (B 4+) to rub out a letter on its brow: −2 toughness. The third letter drops it on everyone beside it: it lies still a turn and keeps 4 toughness. Literal: it hunts whoever last struck at it or touched its brow. Sabotage: a blow that gets through Defense jams one of your items (your best weapon first; a blocked blow still does on a 🎲 6); fix it with a free die of your Engineering need (B 4+).',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['crystal'], immune: ['fire'],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Clay Fists', '1-3', 'Pursue (4) and Attack (die + 2)'),
      A('physical', 'Crushing Grip', '4-5', 'Pursue (3) and Attack (2 dice)'),
      A('physical', 'Unbidden', '6', 'Pursue (6) and Attack (2 dice)'),
    ],
    evidence: { attack: 'P', observations: ['WD', 'CP', 'SM'], lair: 'OR' },
  },
  {
    // The Weeping Kappa (designer, 2026-12-17): a ★★★ cousin of the Kappa, fused with La Llorona. The Kappa whole (the
    // Dish, the Bow, the spill, the water dweller's step through floods, weak to iron), with her Into the River in place of Pull Under, and one new
    // rule that ties them: Overflowing, its Dish rolls 3 dice while it stands in floodwater (kappa.js). A cousin: the
    // Kappa's evidence with Signs of Distress swapped for La Llorona's Distant Weeping (since the realignment,
    // 2026-12-17: A Child's Shoe swapped for La Llorona's Long Wet Hair). The designer's defaults
    // (2026-12-17): Overflowing at 3 dice; Into the River on 4-5; a raider; no Cry.
    id: 'weeping-kappa', name: 'Weeping Kappa', hp: 20, toughness: 6, badge: 3, stars: 3, cousinOf: 'kappa',
    raider: true,   // an Incursion raider: nothing it does needs a site
    dish: true,       // kappa.js: the Dish, the Bow, the spill
    kappa: { dish: 2, flooded: 3 },   // kappa.js: Overflowing, a 3-die Dish while it stands in floodwater
    sweep: { ability: 'Into the River', n: 4, rounds: 2 },   // llorona.js: swept downstream, Flooded Out behind
    traits: ['Corporeal', 'Fae'],
    note: 'The Dish: each round it rolls 2 dice for the water in its dish; from beside it, spend free dice that mirror them exactly to bow, and it spills (no toughness, blows halved, through its next turn). Into the River: a blow that gets through sweeps its victim 4 spaces away, and the ground they were swept over is Flooded Out (2 movement a space) for 2 rounds. Overflowing: while it stands in floodwater its Dish rolls 3 dice.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['iron'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Wrestle', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Into the River', '4-5', 'Pursue (4) and Attack (2 dice)'),
      A('none', 'Back to the River', '6', 'Retreat (6)'),
    ],
    evidence: { attack: 'P', observations: ['WT', 'OF', 'HR'], lair: 'HC' },
  },
  // Kuchisake-onna (designer, 2026-12-15): ★★, the Slit-Mouthed Woman of Japanese folklore, a Mental ★★ Kill. Her
  // Interest: once she asks you she sticks to you, each blow harder than the last; No buys you out with Wrath; the one
  // bag of bekko-ame at the Market frees you (rules, the lore and the designer's answers: game/kuchisake.js). Not a
  // raider: the bekko-ame needs the Market.
  {
    // "Pretty aggressive for her star level" (designer): 2 dice, blows of die + 2 and 2 dice, very fast (Pursue 8), a
    // face-6 that lands beside her Interest.
    id: 'kuchisake-onna', name: 'Kuchisake-onna', hp: 24, toughness: 4, badge: 2, stars: 3,   // ★★ (designer, 2026-12-15: option 2, so her answers matter; at 16/3 they moved nothing)
    question: { cap: 10, wrathCap: 3 },   // kuchisake.js: her Interest bonus climbs to cap; Wrath to wrathCap
    traits: ['Corporeal', 'Cursed'],
    note: 'Her Interest: the first she asks, she hunts everywhere, each blow +1 harder than the last (to +10). Yes: she stays on you. No: she lets you go, +1 Wrath on every blow for the night (to +3). "You’re average…": a Faith test; if it holds, no blow and her turn ends. The one bag of bekko-ame (the Market): no blow, and she lets you go.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver', 'crystal'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('mental', 'Am I Pretty?', '1-3', 'Pursue (8) and Attack (die + 2)'),
      A('mental', 'Scissors', '4-5', 'Pursue (8) and Attack (2 dice)'),
      A('mental', 'Right Behind You', '6', 'Immediately land adjacent to the nearest player and Attack (2 dice)'),   // her Interest, if she has one
    ],
    evidence: { attack: 'M', observations: ['CH', 'PB', 'HR'], lair: 'BR' },
  },
  // The Manananggal (designer, 2026-12-15): ★★, the self-segmenting aswang of Philippine folklore, a Physical ★★ Kill.
  // Her legs stand at her Lair: salt or fire blows struck at them build up and ruin them, so she can't rejoin (heal);
  // she flies, and goes for whoever is alone indoors (rules, the lore and the designer's answers: game/manananggal.js).
  // Not a raider: the legs need her Lair.
  {
    id: 'manananggal', name: 'Manananggal', hp: 22, toughness: 4, badge: 2, stars: 3,
    legs: { build: 3, ruinedTough: 2, lone: 2 },   // manananggal.js
    flies: true,      // over walls, doors and buildings (monsterTurn.js walkField); salt still stops her
    traits: ['Corporeal', 'Cursed'],
    note: 'Her legs stand at her Lair. Strike them with salt or fire (any such Equipment blow in reach): 3 blows ruin them. Until then anyone beside them is hunted first, and on a 6 she flies home and heals 6. Ruined: −2 toughness and no more healing. She flies over walls, and comes for whoever is alone indoors.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['salt', 'fire'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Swooping Claws', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Through the Thatch', '4-5', 'Through the Thatch (8) and Attack (2 dice)'),
      A('none', 'Rejoin', '6', 'Teleport to Lair and Heal (6)'),
    ],
    evidence: { attack: 'P', observations: ['HL', 'SY', 'PB'], lair: 'HC' },
  },
  // La Llorona (designer, 2026-12-15): ★★, the Weeping Woman of Mexican and Latin American folklore, a Spiritual ★★
  // Kill and a raider. The Cry finds whoever is farthest from her; Into the River sweeps its victim downstream and
  // floods the ground behind them (rules, the lore and the designer's answers: game/llorona.js).
  {
    id: 'la-llorona', name: 'La Llorona', hp: 20, toughness: 3, badge: 2, stars: 2,   // tuned 2026-12-15: toughness 4 put C on the line (70-80%)
    raider: true,     // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    cry: { dice: 1, twice: '¡Ay, mis hijos!' },                 // llorona.js: the end-of-turn Cry
    sweep: { ability: 'Into the River', n: 4, rounds: 2 },      // llorona.js: swept downstream, Flooded Out behind
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'The Cry: at the end of her turn, 🎲 Spiritual on whoever is farthest from her (on a 6: the two farthest). Into the River: a blow that gets through sweeps them 4 spaces away from her, and the ground they were swept over is Flooded Out (2 movement a space) for 2 rounds.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['holy', 'salt'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Clutching Hands', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('spiritual', 'Into the River', '4-5', 'Pursue (4) and Attack (2 dice)'),
      A('spiritual', '¡Ay, mis hijos!', '6', 'Pursue (6) and Attack (die + 1)'),
    ],
    evidence: { attack: 'S', observations: ['WT', 'CH', 'HR'], lair: 'HC' },
  },
  // The Gremlin (designer, 2026-12-15): ★, the airfield sprite of RAF folklore (the Second World War), a Physical ★ Kill
  // and a raider. Sabotage: a blow that gets through jams one of your items (Engineering fixes it); it hunts whoever
  // carries the most working gear; Spare Parts: it snatches an item and bolts with it (rules, the lore and the
  // designer's answers: game/gremlin.js). What it broke comes home Broken; it leaves Broken spoils a rarity up.
  {
    id: 'gremlin', name: 'Gremlin', hp: 14, toughness: 3, badge: 2, stars: 1, family: 'gremlin',   // tuned 2026-12-15: die + 1 / die blows won 100% at D; with the harsher Sabotage (two items, a 6 through a block, an 8-space bolt) toughness 4 fell to 55%
    raider: true,     // an Incursion raider (docs/HOME_BASE_SPEC.md §7: a plain Kill)
    sabotage: { snatch: 'Spare Parts', take: 2, bolt: 8, blockedJam: 6, spoils: 3 },   // gremlin.js: jams, the tinkerer prey, Spare Parts, the spoils
    traits: ['Corporeal', 'Fae'],
    note: 'Sabotage: a blow that gets through Defense jams one of your items (your best weapon first; a blocked blow still does on a 🎲 6): it can’t be used until fixed. On your turn, spend a free die of your Engineering need (B 4+) to fix your own jammed item or a teammate’s beside you. It hunts whoever carries the most working Equipment. Spare Parts: it snatches two items and bolts 8 spaces; a blow through its toughness makes it drop what it carries. Killed: everything comes unjammed, and it drops what it took.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['crystal', 'salt'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Gnaw', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Spare Parts', '4-5', 'Pursue (6) and Snatch (8)'),
      A('physical', 'Out of Your Kit', '6', 'Immediately land adjacent to the player carrying the most working Equipment and Attack (2 dice)'),   // the Tinkerer's prey (monsterTurn.js besideNearest); renamed from Into the Works (designer, 2026-12-16: there are no machines to vanish into)
    ],
    evidence: { attack: 'P', observations: ['SM', 'BU', 'EY'], lair: 'UR' },
  },
  // The Gremlin Swarm (designer, 2026-12-16: "build the swarm idea"): ★★★, the gremlin family's second rung, a heap of
  // gremlins that moves like one animal, all elbows and stolen spanners. The Gremlin's rules unchanged (game/gremlin.js),
  // with one added: three bodies (monsters.js spawnPack, as the Pack of Barghests), each with the card's numbers and
  // its own turn. They all hunt the Tinkerer's prey, so the best-equipped investigator gets mobbed unless the team
  // spreads its kit out. Claude's defaults (the designer gave none):
  //   1. One swarm: a jammed item stays jammed until the last of them falls (Fix still works); each one drops its own
  //      loot when it falls.
  //   2. Not a raider: a pack can't rise as one summoned minion.
  //   3. Evidence: the Gremlin's exactly (the gremlin family); alone on the ★3 Normal row, the Attack tiers tell it
  //      from the ★1 Gremlin.
  //   4. The spoils come from its stars: 3 Broken Rare cards (gremlin.js spoilsFor).
  {
    // Tuned 2026-12-16 (expert bots, 4 players, 20 games a cell): three full Gremlins (14 health, Gnaw die + 2) played as
    // ★★★★ (B 50%, A 95%). Health and toughness alone hardly moved it (12 health, toughness 2: B 70%, C 35%); the
    // three bites did: Gnaw at a die and 10 health each, B 80%, C 45%.
    id: 'gremlin-swarm', name: 'Gremlin Swarm', hp: 10, toughness: 3, badge: 2, stars: 3, family: 'gremlin',
    pack: { kind: 'gremlin-swarm', count: 2 },   // the card's own and two more: three Gremlins, each with the card's numbers
    sabotage: { snatch: 'Spare Parts', take: 2, bolt: 8, blockedJam: 6, spoils: 3 },   // gremlin.js, as the Gremlin's
    traits: ['Corporeal', 'Fae'],
    note: 'Three Gremlins, each its own turn and health; all three hunt whoever carries the most working Equipment. Sabotage: a blow that gets through Defense jams one of your items (your best weapon first; a blocked blow still does on a 🎲 6). On your turn, spend a free die of your Engineering need (B 4+) to fix your own jammed item or a teammate’s beside you. Spare Parts: one snatches two items and bolts 8 spaces; a blow through its toughness makes it drop what it carries. The last one killed: everything comes unjammed. Every one must die.',
    objective: 'Kill: wear the health of all three down to 0.',
    weakness: ['crystal', 'salt'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Gnaw', '1-3', 'Pursue (6) and Attack (die)'),   // the Gremlin's die + 2: three bites at once (tuned 2026-12-16)
      A('physical', 'Spare Parts', '4-5', 'Pursue (6) and Snatch (8)'),
      A('physical', 'Out of Your Kit', '6', 'Immediately land adjacent to the player carrying the most working Equipment and Attack (2 dice)'),
    ],
    evidence: { attack: 'P', observations: ['SM', 'BU', 'EY'], lair: 'UR' },
  },
  // The Aswang (designer, 2026-12-15): ★★★, the shapeshifter of Philippine folklore, a Physical ★★★ Kill. At midnight
  // it is one of three Strangers begging for help; look them in the eye (Sleuthing) to find it; hidden, it eats the
  // Stranger nearest itself and grows; revealed, it hunts the most injured; on a 6 it slips back into the crowd
  // (rules, the lore and the designer's answers: game/aswang.js). Not a raider: the Strangers need the town.
  {
    id: 'aswang', name: 'Aswang', hp: 22, toughness: 4, badge: 2, stars: 3,
    crowd: { strangers: 3, fresh: 2, feed: { hp: 4, tough: 1 } },   // aswang.js
    traits: ['Corporeal', 'Cursed'],
    note: 'The Strangers: at midnight it is one of 3 Strangers waiting in different buildings. Beside one, spend a free die of your Sleuthing need (B 4+) to look them in the eye: a real one follows you (a Live at the van; never a recruit); the Aswang strikes (🎲🎲). Each round it stays hidden it eats the Stranger nearest itself: +4 health, +1 toughness. Led along unchecked, it turns on you (🎲🎲 + 2). Revealed, it hunts the most injured; on a 6, once a night, it slips back into the crowd among 2 new Strangers.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['salt', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Claws', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Long Tongue', '4-5', 'Pursue (4) and Attack (2 dice)'),
      A('physical', 'Back into the Crowd', '6', 'Slip into the crowd (once a night); after that, Pursue (6) and Attack (die + 2)'),
    ],
    evidence: { attack: 'P', observations: ['HL', 'IR', 'SY'], lair: 'BR' },
  },
  // The Pishtaco (designer, 2026-12-15): rules and the designer's answers in src/game/pishtaco.js.
  {
    id: 'pishtaco', name: 'Pishtaco', hp: 22, toughness: 4, badge: 2, stars: 3,
    render: { cap: 2, jar: 6, heal: 2, scald: 2 },   // pishtaco.js
    traits: ['Corporeal', 'Cursed'],
    note: 'Render: a blow that gets through your Defense takes a black die for the night (at most 2; never below 1) and leaves a jar of tallow at its Lair. At the end of its turns each jar heals it (up to 2), holding 6; an emptied jar is gone, and the die with it. On or beside its Lair, spend a free die of your Alchemy need (B 4+; any die with fire Equipment): every jar burns, scalding it for 2 each (toughness no help), and the dice come back. Sleeping Powder: no Defense dice on your next turn.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'iron'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'Cleaver', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('physical', 'Render', '4-5', 'Pursue (4) and Attack (2 dice)'),
      A('physical', 'Sleeping Powder', '6', 'Pursue (6) and Attack (die + 1)'),
    ],
    evidence: { attack: 'P', observations: ['HL', 'SM', 'VN'], lair: 'UR' },
  },
  // The Sluagh (designer, 2026-12-15): rules and the designer's answers in src/game/sluagh.js.
  {
    id: 'sluagh', name: 'Sluagh', hp: 30, toughness: 5, badge: 2, stars: 3,
    host: { cap: 3, pull: 6, soulDice: true, shelterSouls: true, refuge: 'batter', latch: 12, sweepAt: 'injured' },   // sluagh.js (designer, 2026-12-15)
    flies: true,      // the flock: over walls, doors and buildings (monsterTurn.js walkField)
    floats: true,     // (floodwater doesn't slow it)
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'It hunts the most injured. The host: each blow that drops someone to Death\'s Door (or kills) takes a soul: one more die a turn (up to 3); a holy or iron weakness hit frees one. Shut the west side: inside a building, spend any free die. Behind it no soul can be taken, Soul Pull and the Westward Sweep can\'t reach, and The Flock beats at the shutters instead: after 12 damage they give way (shut them again with another die). Soul Pull: the most injured within 6 takes an injury, Defense no help. Westward Sweep: it strafes the whole row of the most injured: 2 dice to everyone in it.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['holy', 'iron'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'The Flock', '1-3', 'Pursue (8) and Attack (2 dice)'),
      A('spiritual', 'Soul Pull', '4-5', 'Soul Pull (6)'),
      A('spiritual', 'Westward Sweep', '6', 'Westward Sweep (2 dice)'),
    ],
    evidence: { attack: 'S', observations: ['SY', 'CK', 'US'], lair: 'UG' },
  },
  // The Corrupted Yaksha (designer, 2026-12-15): rules and the designer's answers in src/game/yaksha.js.
  {
    id: 'corrupted-yaksha', name: 'Corrupted Yaksha', hp: 34, toughness: 5, badge: 2, stars: 3,
    grove: { start: 3, spread: 2, cap: 20, stumps: true, wound: 1 },   // yaksha.js
    traits: ['Corporeal', 'Fae'],
    note: 'The Grove: at midnight its Lair and the spaces around it; at the end of each of its turns 2 more spaces, toward the nearest investigator, through walls (up to 20). Each grove space costs 2 movement. Cut the roots: on or beside a grove space (not its Lair, the shrine), a die of your Fighting need (B 4+) clears it. Severing: grove no longer joined to the shrine withers at once, and each space severed deals it 1 damage (toughness no help). Cut and severed ground never regrows. A fire blow at it burns the grove around it; a salt blow withers it there for good. Rooted: your movement costs double on your next turn. When it dies the grove stays, dead rough ground.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'salt'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Strangling Roots', '1-3', 'Pursue (6) and Attack (2 dice)'),
      A('spiritual', 'Root Surge', '4-5', 'Root Surge (3)'),
      A('spiritual', 'Through the Trees', '6', 'Through the Trees and Attack (2 dice)'),
    ],
    evidence: { attack: 'S', observations: ['RF', 'OF', 'EY'], lair: 'OR' },
  },
  // The Ahool (designer, 2026-12-16): rules and the designer's answers in src/game/ahool.js.
  {
    id: 'ahool', name: 'Ahool', hp: 40, toughness: 4, badge: 1, stars: 3,
    raider: true,     // an Incursion raider: open sky is on every map
    flies: true, floats: true,
    dive: { cry: 1, carry: 4, slam: 2, plunge: true, ground: 'fire', free: 'beside' },   // ahool.js
    traits: ['Corporeal', 'Beast'],
    note: 'It circles, then dives. Aloft nothing can reach it. Circling, it picks its Quarry (the investigator outdoors farthest from their nearest teammate; indoors you never are) and cries "A-hool!": 🎲 Mental to everyone beside them. Then it dives on the Quarry, lands beside them and is Down until its next turn. Talon Dive (your lowest Defense die does not count against it): through Defense, the Quarry is Clutched, and at the start of its next turn carried up to 4 spaces and dropped where they are most alone (one injury, Defense no help), unless a teammate beside them lands a blow through its toughness (or a fire or iron hit) first. A fire hit while it is Down grounds it for a turn. No one outdoors: it slams down on the middle of a roof (🎲🎲 to everyone inside); up there only Long-range weapons reach it.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'iron'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('mental', 'A-hool!', 'Circling', 'It climbs, picks its Quarry and cries (die) at everyone beside them'),
      A('physical', 'Talon Dive', '1-4', 'It dives on the Quarry and strikes (2 dice, the lowest Defense die ignored); through Defense: Clutched'),
      A('physical', 'Low Pass', '5-6', 'It skims to the Quarry: a die to everyone on or beside its line'),
      A('physical', 'Roof Slam', 'Everyone indoors', 'It slams onto the roof with the most inside: 2 dice to each of them'),
      A('physical', 'Thrash', 'Grounded', 'It crawls (2) and strikes someone beside it (2 dice)'),
    ],
    evidence: { attack: 'P', observations: ['SY', 'CM', 'GL'], lair: 'HC' },
  },
  // The Kelpie (designer, 2026-12-16): ★, the water horse of Scottish folklore, a Spiritual Kill, or Bridle it. Whoever
  // it strikes through Defense sticks fast to its hide; it drags them to the water and holds them under (rules, the
  // lore and the designer's answers: game/kelpie.js).
  {
    id: 'kelpie', name: 'Kelpie', hp: 14, toughness: 5, badge: 2, stars: 1,
    lure: { drag: 5, drown: 2, free: 4 },   // kelpie.js
    seal: { item: 'bridle', min: 6, from: 'beside', banish: true, label: 'Slip the bridle on',
      verb: 'slips the bridle over the Kelpie’s head: the water horse bows its neck and must obey.',
      text: 'From beside it (or on its space), spend a free 6: it must obey, and the night is won.' },
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Stuck Fast: its Gentle Nuzzle or Mist off the Water, through Defense, sticks the one hit to its hide. It drags them to the water (5 spaces a turn) and under; from then the team has 2 turns before they drown. Any free die of 4+ pulls them loose: theirs, or a teammate’s from beside them. Or fetch the bridle (there is only one; it sinks if its carrier drowns) at the Outdoor Store and slip it on with a free 6 from beside it.',
    objective: 'Kill or Bridle: wear its health down to 0, or take the bridle at the Outdoor Store {12} and, from beside the Kelpie, spend a free 6 to slip it on.',
    weakness: ['iron', 'salt'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }, { hits: 3, text: 'Disable Mist off the Water' }],
    abilities: [
      A('spiritual', 'Gentle Nuzzle', '1-3', 'Pursue (6) and Stuck Fast (die + 1)'),
      A('spiritual', 'Rearing Hooves', '4-5', 'Pursue (6) and Area Attack (die, 1)'),
      A('spiritual', 'Mist off the Water', '6', 'Land adjacent to the nearest player and Stuck Fast (die)'),
      A('spiritual', 'To the Water', 'Someone stuck', 'It gallops up to 5 spaces for the shore with them, and into the shallows'),
      A('spiritual', 'Held Under', 'Someone under', 'It holds them under: 2 turns to pull them free, then they drown'),
    ],
    evidence: { attack: 'S', observations: ['WT', 'HF', 'VN'], lair: 'HC' },
  },
  // The Night Hag (designer, 2026-12-16): ★★★★, the Old Hag of British and Newfoundland folklore, a Spiritual Kill. She
  // settles her Weight on whoever stands in the dark; light shakes it off; a Hag Stone over a door keeps her out until
  // she claws it to pieces (rules, the lore and the designer's answers: game/hag.js).
  {
    id: 'night-hag', name: 'Night Hag', hp: 40, toughness: 6, badge: 2, stars: 3,
    hag: { cap: 3, move: 2, def: 1, claws: 3, snuff: 3, smother: 1, lit: 2 },   // hag.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'The Weight: at the end of her turn she settles on an investigator on an unlit space (the most Weight first, then the nearest): +1 Weight, up to 3. Each is −2 Movement and −1 Defense; at 3 they are Smothered (a Spiritual die at the start of each of her turns, Defense no help). Start your turn on a lit space to shake 1 off. The Hag Stone (Curio Shop): hung inside a building with any free die, she can\'t enter it or touch anyone inside; she claws at it, and after 3 of her turns beside the building it cracks.',
    objective: 'Kill: wear her health down to 0.',
    weakness: ['iron', 'crystal'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: 'Disable Snuff the Lights' }],
    abilities: [
      A('spiritual', 'Crooked Claws', '1-3', 'Pursue (6) and Attack (die + 2)'),
      A('spiritual', 'Ride the Sleeper', '4-5', 'Hag-Ride (8) and Weigh Down (2 dice)'),
      A('spiritual', 'Snuff the Lights', '6', 'Snuff the Lights and Pursue (4)'),
    ],
    evidence: { attack: 'S', observations: ['TB', 'WD', 'US'], lair: 'UD' },
  },
  // The Erlking (designer, 2026-12-16): ★★, the elf-king of the Danish and German ballads, a Mental Fae and an escort
  // objective. The Child waits somewhere in the town when he rises; carry them home to the Start while he whispers
  // to them (rules, the lore and the designer's answers: game/erlking.js).
  {
    id: 'erlking', name: 'Erlking', hp: null, toughness: 4, badge: 2, stars: 3,
    erl: { cap: 3, calm: 4, walk: 3, daughters: 4, lost: 3, reach: 'any', run: true },   // erlking.js (tuning there)
    traits: ['Semi-Corporeal', 'Fae'],
    note: 'The Child waits at an Objective marker when he rises. He comes only for whoever carries them: each Whisper at them is +1 Enchantment (blocked or not: only the Child hears him); at 3 the Child is Lured and runs to him (3 spaces), and beside him is Taken. A teammate beside the Child calms them (a free 4+: −1). A blow through his toughness loosens his hold (−1, once a round). His Daughters stand on the road home: carrying the Child through one enchants them; anyone else disperses it. Each Child taken: +1 toughness and another Child; the third ends the night.',
    objective: 'Bring the Child Home: carry the Child to the Start space, and be there with them from 3 rounds after he rises. He can\'t be worn down by damage.',
    weakness: ['silver', 'crystal'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: 'Disable His Daughters permanently' }],
    abilities: [
      A('mental', 'Soft Whispers', '1-3', 'Pursue (6) and Whisper (die + 1)'),
      A('mental', 'His Daughters', '4-5', 'Pursue (4) and Daughters (2)'),
      A('mental', 'Come With Me', '6', 'Land adjacent to the nearest player and Whisper (2 dice)'),
    ],
    evidence: { attack: 'M', observations: ['CH', 'RF', 'PL'], lair: 'IL' },
  },
  // The Nachzehrer (designer, 2026-12-16): a corpse that chews its shroud while its Kin wastes away; guard the line,
  // dodge the bell, put a coin in its mouth (rules, the lore and the designer's answers: game/nachzehrer.js).
  {
    id: 'nachzehrer', name: 'Nachzehrer', hp: 30, toughness: 5, badge: 2, stars: 3,
    raider: true,     // an Incursion raider: as a raider it has no Kin and no Shroud (nachzehrer.js)
    nach: { cap: 4, per: 1, waste: 2, sight: 6, need: 'faith', start: 0 },   // nachzehrer.js (tuning there)
    traits: ['Corporeal', 'Revenant'],
    note: 'When it rises one investigator is drawn by lot: its Kin. Chewing the Shroud: if it can see the Kin within 6 spaces it stays and chews: Shroud +1 (up to 4), each point +1 toughness; from Shroud 2 the Kin has −1 die until dawn. Walls, doors and investigators in the line block its view: stand in the way to guard the Kin. When it can\'t chew it comes for the Kin instead. The Bell: it swings over the Kin\'s row when rolled, and tolls on its turn: everyone still in that row takes the die. The coin: beside it, spend an Obol and a free die of your Faith need (B 4+): the Shroud to 0, and it chews no more tonight. If the Kin dies, a new Kin is drawn.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver', 'fire'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Grave Hunger', '1-2', 'Pursue (6) and Attack (2 dice)'),
      A('spiritual', 'Chewing the Shroud', '3-5', 'Chew the Shroud (6), or Pursue (6) the Kin and Attack (2 dice)'),
      A('spiritual', 'The Bell', '6', 'The Bell (die)'),
    ],
    evidence: { attack: 'S', observations: ['TB', 'FL', 'GS'], lair: 'OS' },
  },
  // The Gloam (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★, the Shade's cousin. It stands in the dark, reaches into
  // your light and pulls you out of it (rules and the designer's answers: game/gloam.js). A plain Kill. Not a raider:
  // its reach needs the board's light and lines of sight.
  {
    id: 'gloam', name: 'Gloam', hp: 16, toughness: 3, badge: 1, stars: 2, cousinOf: 'shade', figure: 'code',
    fourPlayers: { dice: 1, hp: 30 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    shadowBound: true,   // +2 toughness in the dark, none in the light (shade.js)
    gloam: { reach: 2, max: 5, drag: 2 },   // gloam.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Shadow-bound: in the dark its toughness is 2 higher; in the light it has none. It never stops in the light. Its reach starts at 2; each turn it finds no one to strike, 1 longer (up to 5); a strike sets it back to 2.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Long Arms', '1-3', 'Slink (6) and Long Arms (4)'),
      A('spiritual', 'Close the Dark', '4-5', 'Slip (6) and Close the Dark (3)'),
      A('none', 'Unfurl', '6', 'Slink (6) and Unfurl'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'PL'], lair: 'UG' },
  },
  // The Twin Shades (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★, the Shade family's second rung. Two bodies that
  // mend in the dark and bring each other back (rules and the designer's answers: game/twinShades.js). A plain Kill. Not
  // a raider: a pair can't rise as one summoned minion. Evidence: the Shade's exactly.
  {
    id: 'twin-shades', name: 'Twin Shades', hp: 10, toughness: 2, badge: 1, stars: 3, family: 'shade', figure: 'code',
    fourPlayers: { dice: 1, hp: 18 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    pack: { kind: 'twin-shades', count: 1 },   // the card's own and one more, each with the card's numbers
    shadowBound: true,   // +2 toughness in the dark, none in the light (shade.js)
    twins: { heal: 3, back: 2 },   // twinShades.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Two of them, each its own turn and health. Shadow-bound: in the dark their toughness is 2 higher; in the light they have none. As each round ends, a hurt twin in the dark heals 3, unless both stood in the light at some point that round. Destroy one, and the other brings it back at half health 2 rounds later, unless you destroy it first.',
    objective: 'Kill: wear the health of both down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Rush', '1-3', 'Pursue (6) and Attack (5)'),
      A('spiritual', 'Trade Places', '4-5', 'Trade Places (3)'),
      A('none', 'Part Ways', '6', 'Part Ways (6)'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' },
  },
  // The Snuffer (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★★, the Shade family's third rung. It puts out a light
  // as each of its turns starts (rules and the designer's answers: game/snuffer.js). A plain Kill. Not a raider: what it
  // puts out stays out. Evidence: the Shade's exactly.
  {
    id: 'snuffer', name: 'Snuffer', hp: 26, toughness: 4, badge: 2, stars: 4, family: 'shade', figure: 'code',
    fourPlayers: { dice: 1, hp: 46 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    shadowBound: true,   // +2 toughness in the dark, none in the light (shade.js)
    snuffer: { reach: 4, bonus: 2 },   // snuffer.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Shadow-bound: in the dark its toughness is 2 higher; in the light it has none. As its turn starts it puts out one light within 4 spaces: one in someone’s hand first, then one the team has set down, then a street lamp (out for the night). The Votive Candle can’t be put out. Beside the Substation, throw the breaker once a night: every street lamp comes back on.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Pinch Out', '1-2', 'Pursue (6) and Attack (6)'),
      A('spiritual', 'Breath of Soot', '3-4', 'Breath of Soot (4) within 3'),
      A('none', 'Draw the Dark', '5-6', 'Snuff Another and Creep (4)'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' },
  },
  // The Umbra (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★★★, the Shade's cousin: each light works on it once a night
  // (rules and the designer's answers: game/umbra.js). A plain Kill. Not a raider. Evidence: the family's with one swap,
  // A Burn That Didn't Spread for Frost That Won't Melt.
  {
    id: 'umbra', name: 'Umbra', hp: 30, toughness: 5, badge: 3, stars: 5, cousinOf: 'shade', figure: 'code',
    fourPlayers: { dice: 2, hp: 55 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    shadowBound: true,   // +2 toughness in the dark, none in a light new to it (shade.js, umbra.js)
    umbra: { used: 2 },
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Used to the Light: the first time each kind of light falls on it, it has no toughness for one round. After that, that light only takes away what the dark gives it (toughness 5, not 7), for the rest of the night. All the town’s own lights count as one. So does each light card, however many of you have it: ration them.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Eclipse', '1-2', 'Pursue (6) and Attack (7)'),
      A('spiritual', 'Swallow the Light', '3-4', 'Swallow the Light (4) within 2'),
      A('spiritual', 'Lengthen', '5-6', 'Teleport (dark space nearest whoever is most alone) and Attack (5)'),
    ],
    evidence: { attack: 'S', observations: ['US', 'BU', 'GS'], lair: 'UG' },
  },
  // The Long Dark (designer, 2026-12-27; docs/SHADE_FAMILY.md): ☠, the apex of the Shade family. The town goes dark a
  // quarter at a time, and out of each dark quarter comes one of the family (rules and the designer's answers:
  // game/longDark.js). A plain Kill. Evidence: the Shade's exactly; a Devastating Attack tells it from them.
  {
    id: 'long-dark', name: 'Long Dark', hp: 40, toughness: 4, badge: 3, stars: 6, family: 'shade', figure: 'code',   // 6: ☠ (1 Skull)
    shadowBound: true,   // +2 toughness in the dark, none in the light (shade.js)
    longDark: { atRise: true, backs: 1, every: 1, most: 3, line: ['shade', 'shade', 'lesser-gloam', 'lesser-snuffer'] },   // longDark.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Lights Out: a quarter of the town goes dark as it rises, and another each round after. Each raises one of its family, at most three at once: two Shades, a Lesser Gloam, a Lesser Snuffer. While any of them is left, nothing can hurt it. Killed in the light, one is gone for good; killed in the dark, it re-forms once. Beside the Substation, throw the breaker once a round: a dark quarter comes back on, by lot, once each.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('spiritual', 'Nightfall', '1-2', 'Pursue (6) and Attack (6)'),
      A('spiritual', 'No Stars', '3-4', 'No Stars (3)'),
      A('none', 'Call Them Home', '5-6', 'Call Them Home (4)'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' },
  },
  // Two of the Long Dark's family, summon-only (longDark.js; designer, 2026-12-27: one trick each, one die each). The
  // Gloam's is its reach (no dragging, no holding); the Snuffer's its snuffing (no soot).
  {
    id: 'lesser-gloam', name: 'Lesser Gloam', hp: 8, toughness: 2, badge: 1, stars: 2, family: 'shade', summonOnly: true, figure: 'code',
    shadowBound: true,
    gloam: { reach: 2, max: 5, drag: 0 },   // gloam.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Shadow-bound: in the dark its toughness is 2 higher; in the light it has none. Its reach is 2, and grows by 1 (up to 5) each turn it finds no one to strike.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }],
    abilities: [
      A('spiritual', 'Long Arms', '1-5', 'Slink (6) and Long Arms (3)'),
      A('none', 'Unfurl', '6', 'Slink (6) and Unfurl'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' },
  },
  {
    id: 'lesser-snuffer', name: 'Lesser Snuffer', hp: 12, toughness: 2, badge: 1, stars: 3, family: 'shade', summonOnly: true, figure: 'code',
    shadowBound: true,
    snuffer: { reach: 4, bonus: 0 },   // snuffer.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Shadow-bound: in the dark its toughness is 2 higher; in the light it has none. As its turn starts it puts out one light within 4 spaces: one in someone’s hand first, then one the team has set down, then a street lamp. Never the Votive Candle.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 1, text: '−2 HP' }],
    abilities: [
      A('spiritual', 'Pinch Out', '1-4', 'Pursue (6) and Attack (4)'),
      A('none', 'Fade', '5-6', 'Retreat (6) into the dark'),
    ],
    evidence: { attack: 'S', observations: ['US', 'CS', 'GS'], lair: 'UG' },
  },
  // The Hidebehind (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★, the lumberjacks' beast that is always behind you.
  // Exposed only in the light with someone on both sides of it; it hunts whoever is most alone (rules and the
  // designer's answers: game/hidebehind.js). A plain Kill. Not a raider: the Whiskey needs the Bar.
  {
    id: 'hidebehind', name: 'Hidebehind', hp: 20, toughness: 4, badge: 1, stars: 2, figure: 'code',
    fourPlayers: { dice: 1, hp: 26 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    cover: { hidden: 2, open: -3 },            // hidebehind.js: toughness 6 hidden, 1 exposed
    drag: { ability: 'Drag Off', n: 3 },       // mare.js dragOff: away from the team, and it goes with them
    traits: ['Corporeal', 'Beast'],
    note: 'Always Behind Something: toughness 6, or 1 while it stands on a lit space with investigators on two opposite sides of it, both within 2. Its Mark: it hunts only the investigator farthest from the others. Whiskey (the Bar): drink it and it can’t mark you this round or the next; your next roll is 1 die fewer.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['fire'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('physical', 'At Your Back', '1-3', 'At Their Back (8) and Attack (5)'),
      A('physical', 'Drag Off', '4-5', 'Pursue (6) and Attack (3)'),
      A('none', 'Not There', '6', 'Not There (6)'),
    ],
    evidence: { attack: 'P', observations: ['VN', 'BA', 'BN'], lair: 'HC' },
  },
  // Kage-onna (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★, Japan's shadow woman, seen on a paper screen. In a
  // building's wall nothing can touch her: light a room, and she is forced out (rules and the designer's answers:
  // game/kage.js). A plain Kill. Not a raider: she needs the town's buildings.
  {
    id: 'kage-onna', name: 'Kage-onna', hp: 18, toughness: 4, badge: 1, stars: 3, figure: 'code',
    fourPlayers: { dice: 2, hp: 28 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    kage: { out: -3, inside: 2 },              // kage.js: toughness 1 forced out; two inside bring her out as a round ends
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'In the Wall: she is a shadow on a building’s wall, and nothing can hurt her there. One of your own lights on any space inside, or two of you inside as a round ends, forces her out beside the building, toughness 1, until her next turn. The house’s own lamps don’t. Then she goes back in, and acts.',
    objective: 'Kill: wear her health down to 0.',
    weakness: ['fire', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('mental', 'Paper Screen', '1-3', 'Paper Screen (4)'),
      A('mental', 'Through the Wall', '4-5', 'Through the Wall (3)'),
      A('none', 'Beckon', '6', 'Beckon (3)'),
    ],
    // (A Doorway That Repeats since 2026-12-30, for A Hollow Body: she leaves no body. Not A Shadow With No Owner: 4 of 5 with the Shadow People.)
    evidence: { attack: 'M', observations: ['LH', 'IR', 'BA'], lair: 'UD' },
  },
  // The Borrowed Shadow (designer, 2026-12-27; docs/SHADE_FAMILY.md): ★★★★, after Andersen's shadow that takes its
  // owner's place. It steals a shadow and turns its owner's best attack on their teammates (rules and the designer's
  // answers: game/borrowed.js). A plain Kill. Not a raider.
  {
    id: 'borrowed-shadow', name: 'Borrowed Shadow', hp: 24, toughness: 4, badge: 2, stars: 4, figure: 'code',
    fourPlayers: { dice: 3, hp: 58 },   // with 4 investigators (balance, 2026-12-27: docs/PLAYTEST.md)
    shadowBound: true,   // +2 toughness in the dark, none in the light (shade.js)
    borrows: true,       // borrowed.js
    traits: ['Semi-Corporeal', 'Spirit'],
    note: 'Shadow-bound: in the dark its toughness is 2 higher; in the light it has none. A Stolen Shadow: it holds one at a time. Light does nothing for whoever lost theirs, and it strikes their nearest teammate with their own best attack (8 damage at most). Hurt it while it stands in the light, and the shadow comes back.',
    objective: 'Kill: wear its health down to 0.',
    weakness: ['silver', 'holy'], immune: [],
    weaknessTrack: [{ hits: 2, text: '−1 toughness' }, { hits: 4, text: '−3 HP' }],
    abilities: [
      A('mental', 'Step Into Your Place', '1-2', 'Pursue (6) and Borrow (4)'),
      A('mental', 'Your Own Hand', '3-4', 'Your Own Hand (8 at most), or Pursue (6) and Attack (5)'),
      A('none', 'Trade Places', '5-6', 'Switch Places, or Retreat (6) into the dark'),
    ],
    evidence: { attack: 'M', observations: ['LH', 'IR', 'PL'], lair: 'IL' },
  },
];

// A rating as shown: 1-5 stars, then Skulls (6 = ☠, 1 Skull; designer, 2026-12-06).
export const SKULL = 6;
export const starLabel = (n) => (n >= SKULL ? '☠'.repeat(n - SKULL + 1) : '★'.repeat(Math.max(1, n | 0)));

export const MONSTER_BY_ID = Object.fromEntries(MONSTER_CARDS.map((c) => [c.id, c]));

// Premade monster pools (Game settings). Difficulty levels come later.
// (Summon-only raiders, `summonOnly`, are in none: they are never the hunted monster.)
const HUNTED = MONSTER_CARDS.filter((c) => !c.summonOnly);
export const MONSTER_POOLS = {
  all: { label: 'All monsters', ids: HUNTED.map((c) => c.id) },
  corporeal: { label: 'Flesh and blood', ids: HUNTED.filter((c) => c.traits.includes('Corporeal')).map((c) => c.id) },
  spirits: { label: 'Spirits and shadows', ids: HUNTED.filter((c) => !c.traits.includes('Corporeal')).map((c) => c.id) },
  folklore: { label: 'Old-world folklore', ids: ['banshee', 'redcap', 'ushi-oni', 'strigoi', 'adze', 'white-lady', 'barghest', 'lantern-man', 'kappa', 'duppy', 'pontianak', 'jiangshi', 'ghul', 'golem', 'kuchisake-onna', 'manananggal', 'la-llorona', 'hidebehind'] },
};
