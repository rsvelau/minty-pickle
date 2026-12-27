// Equipment cards, transcribed from midnight_shift_cards.pdf (pages 5-10), with
// the designer's clarifications (rules walkthrough, round 1) folded in.
//
// Each card has 1-3 abilities, printed as
//   <range> <damage icon> Name | <cost> [requirement] effect <limit>
//
//   range   'close' | 'mid' | 'long' | 'self' | 'all' (distances: cards/injuries.js RANGE); 'any': a monster anywhere
//           on the map, Close included (the Pin-Cushion Poppet; Fog doesn't hide it from the doll)
//   kind    damage kind from DAMAGE_KINDS (cards/monsters.js): silver ☾, salt ⛰, holy ✺,
//           magic 🔮 (id 'crystal'), iron ⚔ (the crossed tools), fire 🔥; null = the plain circle (untyped)
//   dice    how many rolled dice you slot into it (0 = free)
//   obols   Obols it costs, any colour (printed as 🪙 [n] on the card)
// Dice archetypes (designer's rule): PRECISION skills (aimed shots, thrown
// weapons, stabs) need precise LOW rolls and deal fixed damage; STRENGTH skills
// (swings, smashes) need HIGH rolls; SPELLS are powerful but need dice of
// specific values, sometimes two or three different ones ('4, 6', '1, 3, 5').
//   req     the bracket: the slotted dice ADDED TOGETHER must equal it ('12'), reach it
//           ('4+', '11-'), fall in it ('2-3', '1,2'), or ('2, 5+') one die each; see
//           cards/requirements.js. '2x Target’s': twice the target's action roll this turn.
//   limit   'reload' (bullet icon): firearms and crossbows. Firing turns the skill into
//           "Reload <skill>" (an empty-cartridge icon): one die [4+] reloads it, ready on
//           your next turn; a 6 is a quick reload, ready to fire again at once
//           (equipmentPlay.js abilityAt / reload).
//           'once' 1️⃣: one use until something refreshes it
//           'breaks' 🔗: the card is discarded after this skill is used (out of ammo, snapped)
//   fragile (n) a Common's weak point (designer, 2026-12-03): if a slotted die shows n, the card breaks after use
//   text    the effect (reworded only where the designer clarified it)
//   stat    the character stat that changes this skill's one badged number (§5 of
//           docs/STATS_AND_CARDS_SPEC.md): { id, n: badges, on: the fx field it scales }; none = the
//           same for everyone. Set below by ability name (STAT_OF).
//   fx      what the game plays (cards/../equipmentPlay.js); `manual` = shown and paid
//           for, but resolved at the table for now. `door`: 'breach' destroys an
//           adjacent door (an open doorway for good), 'block' nails or chains it
//           shut (a wall to everyone, monsters too, until breached): game/doors.js. A blocked door takes
//           the card's element (its skills' kinds): a monster weak to it takes a weakness hit each time it
//           attacks the door (equipmentPlay.js doorElementHit; designer, 2026-12-02)
//
// Damage: 'die' = the slotted die, 'sum' = the slotted dice added, or a number.
// It is reduced by the monster's toughness (unless ignoreToughness) and the rest
// comes off its health. An immune kind does nothing at all to that monster.
const A = (range, kind, name, dice, req, text, fx, limit = null, obols = 0) => ({ range, kind, name, dice, req, text, fx, limit, obols });
const HIT = (dmg, more = {}) => ({ target: 'monster', dmg, ...more });

export const EQUIPMENT_CARDS = [
  // Legendary template (designer, 2026-12-03): a low-powered, broad Common skill; a situational Rare skill with a low
  // stat requirement; a unique, tide-turning Legendary skill with a very high one. A Legendary skill never ends the
  // fight on its own and never takes away the monster's ability to fight for good. Bind came off the Sword and the
  // Dagger (it stays on the Crystal Talisman). The Sword's Legendary skill: Pyre (designer's pick, 2026-12-03).
  { id: 'witch-hunters-sword', name: 'Witch Hunter’s Sword', rarity: 'legendary', abilities: [
    A('close', 'holy', 'Smite', 1, '4+', 'Deal 🎲 damage', HIT('die')),
    { ...A('mid', 'holy', 'Bless', 2, 'pair 5+', 'Double target’s attack this turn; it ignores toughness', { target: 'ally', doubleAttack: true, pierce: true }),
      minGrade: { stat: 'faith', grade: 'D' } },
    { ...A('mid', 'holy', 'Pyre', 3, 'triple', 'Until the end of next round, every attack on the monster ignores its toughness', { target: 'monster', pyre: 2 }),
      minGrade: { stat: 'faith', grade: 'A' } },
  ] },
  { id: 'rock-salt-shotgun', name: 'Rock Salt Shotgun', abilities: [
    A('close', 'salt', 'Salt Shot', 2, '12', 'Deal 6 damage and Blind (its next attack rolls 1)', HIT(6, { blind: true }), 'reload'),
    A('close', null, 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
  ] },
  { id: 'heavy-silver-crucifix', name: 'Heavy Silver Crucifix', abilities: [
    A('close', 'holy', 'Smite', 1, '4+', 'Deal 🎲 damage', HIT('die')),
    A('close', 'silver', 'Seal', 2, 'pair 2-', 'Halve target’s attack damage this turn (round down)', { target: 'monster', halve: true, vsDemon: { noTeleport: true } }),
  ] },
  { id: 'cursebreaker-dagger', name: 'Cursebreaker Dagger', rarity: 'legendary', abilities: [
    A('close', 'silver', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
    { ...A('close', 'silver', 'Seal', 2, 'pair 2-', 'Halve target’s attack damage this turn (round down)', { target: 'monster', halve: true, vsDemon: { noTeleport: true } }),
      minGrade: { stat: 'faith', grade: 'D' } },
    // Break the Curse (designer, 2026-12-03: "awesome, but much too powerful", dialed down from "for the rest of the
    // game"): one of the monster's abilities, your choice, is broken for this monster turn and the next.
    { ...A('close', 'silver', 'Break the Curse', 3, 'triple', 'Break one of the monster’s abilities (your choice) for this turn and its next', { target: 'monster', breakCurse: 2 }),
      minGrade: { stat: 'arcane', grade: 'A' } },
  ] },
  { id: 'dragons-breath-shotgun', name: 'Dragon’s Breath Shotgun', abilities: [
    A('close', 'fire', 'Incendiary Shot', 2, '8+', 'Deal 6 damage, ignore toughness.', HIT(6, { ignoreToughness: true }), 'reload'),
    A('close', null, 'Stock Strike', 1, '2', 'The next attack against the target this turn deals 3 more damage', { target: 'monster', bonusNext: 3 }),
    A('close', null, 'Breach', 2, '2+', 'Destroy an adjacent door.', { door: 'breach' }, 'reload'),
  ] },
  { id: 'cut-spike', name: 'Cut Spike', abilities: [
    A('close', 'iron', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
    A('close', null, 'Nail Shut', 2, '2+', 'Block an adjacent door.', { door: 'block', how: 'nailed shut', hp: 10 }, 'breaks'),
  ] },
  { id: 'compact-revolver', name: 'Compact Revolver', abilities: [
    A('mid', null, 'Controlled Shots', 3, '8-', 'Deal 9 damage.', HIT(9), 'reload'),
    A('mid', null, 'Hip Fire', 3, '11-', 'Deal 8 damage.', HIT(8), 'reload'),
  ] },
  { id: 'hunting-rifle', name: 'Hunting Rifle', abilities: [
    // (designer, 2026-12-04: the requirement by the shooter's Marksmanship, equipmentPlay.js reqFor: nearly unusable for
    // a D marksman, as before for an S)
    { ...A('long', null, 'Sniper Shots', 3, '4-', 'Deal 18 damage, ignore toughness.', HIT(18, { ignoreToughness: true }), 'reload'),
      reqByGrade: { stat: 'marksmanship', E: '3-', D: '3-', C: '3-', B: '4-', A: '4-', S: '4-', SS: '5-' } },
    A('mid', null, 'Center Shots', 3, '8-', 'Deal 10 damage.', HIT(10), 'reload'),
  ] },
  { id: 'eccentric-crossbow', name: 'Eccentric Crossbow', abilities: [
    A('mid', null, 'Piercing Tip', 2, '3-', 'Deal 5 damage, ignore toughness.', HIT(5, { ignoreToughness: true }), 'reload'),
    A('long', null, 'Flighted Bolt', 2, '4-', 'Deal 6 damage', HIT(6), 'reload'),
  ] },
  { id: 'firemans-axe', name: 'Fireman’s Axe', abilities: [
    A('close', null, 'Chop', 1, '4+', 'Reduce target’s toughness by 1 this turn, then deal 🎲 damage', HIT('die', { toughDown: 1 })),
    A('close', null, 'Breach', 2, '2+', 'Destroy an adjacent door', { door: 'breach' }),
  ] },
  { id: 'flare-gun', name: 'Flare Gun', abilities: [
    A('mid', 'fire', 'Direct Impact', 2, '4-', 'Reduce target’s toughness by 2 this turn, then deal 7 damage.', HIT(7, { toughDown: 2 }), 'reload'),
    // The light sources (designer, 2026-12-27): each lights the board and has a use of its own (../lights.js).
    A('self', null, 'Illuminate', 1, 'Any', 'A flare over a space outdoors.', { light: { kind: 'flare', place: 'sky', n: 10, r: 3, rounds: 2 } }, 'reload'),
    // Survivors (designer, 2026-12-04): a flare over the van.
    A('self', null, 'Signal', 1, 'Any', 'A survivor in tow within 10 spaces of the van sees the flare and runs for it.', { target: 'self', signal: 10, light: { kind: 'signal', place: 'van', r: 3, rounds: 2 } }, 'reload'),
  ] },
  { id: 'weathered-machete', name: 'Weathered Machete', abilities: [
    A('close', null, 'Chop', 1, '4+', 'Reduce target’s toughness by 1 this turn, then deal 🎲 damage', HIT('die', { toughDown: 1 })),
  ] },
  { id: 'salt-lick', name: 'Salt Lick', abilities: [
    A('close', 'salt', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die', { dmgPlus: 1 })),
    A('self', 'salt', 'Salt Circle', 1, 'Any', 'Prevent Monster from crossing this space for 1 turn.', { salt: true, saltTurns: 1 }, 'breaks'),
  ] },
  { id: 'improvised-spear', name: 'Improvised Spear', abilities: [
    A('close', 'iron', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
    A('mid', 'iron', 'Javelin', 2, '4-', 'Deal 10 damage.', HIT(10), 'breaks'),
  ] },
  { id: 'molotov-cocktail', name: 'Molotov Cocktail', abilities: [
    A('mid', 'fire', 'Immolate', 2, '6', 'Reduce target’s toughness by 3 this turn, then deal 3 damage.', HIT(3, { toughDown: 3 }), 'breaks'),
  ] },
  { id: 'makeshift-torch', name: 'Makeshift Torch', abilities: [
    A('close', 'fire', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    A('self', null, 'Hold It Back', 1, 'Any', 'Light that a monster is slow to enter.', { target: 'self', light: { kind: 'torch', carried: true, r: 1 } }),
  ] },
  { id: 'iron-chain', name: 'Iron Chain', abilities: [
    A('close', 'iron', 'Choke', 2, '2x Target’s', 'Immobilize target. Deal 3 damage ignoring toughness', HIT(3, { ignoreToughness: true, immobile: true })),
    A('close', null, 'Lock', 2, 'Any', 'Lock an adjacent door. The chain stays on it: the card is lost.', { door: 'block', how: 'chained shut', hp: 12 }, 'breaks'),
  ] },
  { id: 'heavy-silver-chain', name: 'Heavy Silver Chain', abilities: [
    A('close', 'silver', 'Choke', 2, '2x Target’s', 'Immobilize target. Deal 3 damage ignoring toughness', HIT(3, { ignoreToughness: true, immobile: true })),
    A('close', null, 'Lock', 2, 'Any', 'Lock an adjacent door. The chain stays on it: the card is lost.', { door: 'block', how: 'chained shut', hp: 12 }, 'breaks'),
  ] },
  { id: 'railroad-hammer', name: 'Railroad Hammer', abilities: [
    A('close', 'iron', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
  ] },
  { id: 'baseball-bat', name: 'Baseball Bat', abilities: [
    A('close', null, 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    A('close', null, 'Shatter', 1, '6', 'Deal 10 damage', HIT(10), 'breaks'),
  ] },
  { id: 'crowbar', name: 'Crowbar', abilities: [
    A('close', 'iron', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    A('close', null, 'Breach', 2, '2+', 'Destroy an adjacent door', { door: 'breach' }),
  ] },
  { id: 'kitchen-knife', name: 'Kitchen Knife', abilities: [
    A('close', null, 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
  ] },
  { id: 'powerful-flashlight', name: 'Powerful Flashlight', abilities: [
    A('self', null, 'Spotlight', 1, 'Any', 'A beam that finds the weak spot.', { light: { kind: 'beam', place: 'beam', n: 6 } }),
    A('mid', null, 'Blind', 1, '6', 'Target’s damage 🎲 in excess of 3 are reduced to 3 this turn', { target: 'monster', capDie: 3, light: { kind: 'glare', r: 0 } }),
  ] },
  { id: 'singing-bowl', name: 'Singing Bowl', abilities: [
    A('self', null, 'Pacifying Song', 1, '1,2', 'Change this 🎲 to 6 and set as bonus Mental defense this turn', { target: 'self', bonusDefense: { type: 'M', v: 6 } }),
    A('mid', null, 'Ethereal Tap', 2, 'pair 2-', 'Reduce Mental injury tier by 1 for self and allies', { target: 'self', healAround: { M: 1 } }),
  ] },
  { id: 'ornamental-crucifix', name: 'Ornamental Crucifix', abilities: [
    A('self', null, 'Invoke', 1, '1,2', 'Change this 🎲 to 6 and set as bonus Spiritual defense this turn', { target: 'self', bonusDefense: { type: 'S', v: 6 } }),
    A('close', null, 'Attach', 1, '6', 'Reduce a Demon’s toughness to 0 this turn.', { target: 'monster', demonToughnessZero: true }, 'breaks'),
  ] },
  { id: 'medical-kit', name: 'Medical Kit', abilities: [
    A('self', null, 'Dress Wound', 1, 'Any', 'Heal all Physical injury tiers (yours, or a teammate’s in your space)', { target: 'ally', heal: { P: 'all' } }),
  ] },
  { id: 'compact-boombox', name: 'Compact Boombox', abilities: [
    A('mid', null, 'Distract', 1, 'Any', 'The Monster must use movement to approach a selected space this turn', { lure: true }, 'breaks'),
    A('mid', null, 'Rally', 1, 'Any', 'You and all allies in range gain 4 bonus Mental defense this turn', { rally: 4 }),
  ] },
  { id: 'bronze-skull-lantern', name: 'Bronze Skull Lantern', abilities: [
    A('self', null, 'Ominous Illumination', 1, 'Any', 'The monster comes for you first.', { target: 'self', light: { kind: 'skull', carried: true, r: 0 } }),
    A('mid', null, 'Spiritual Backlash', 1, '6', 'The target (a monster or a teammate) takes the Spiritual damage you would have taken this turn instead (untyped to monsters)', { spirit: 'backlash', target: 'either' }),
  ] },
  { id: 'mourning-veil', name: 'Mourning Veil', abilities: [
    A('self', null, 'Weeping Barrier', 0, null, 'Spiritual damage heals you this turn', { spirit: 'heal' }, null, 1),
  ] },
  { id: 'blessed-scapular', name: 'Blessed Scapular', abilities: [
    A('mid', 'holy', 'Wrathful Penance', 0, null, 'Spiritual damage you would take this turn is reflected back at the monster as ✺ Holy damage', { spirit: 'reflect' }, null, 2),
    A('self', null, 'Protective Faith', 1, '2-', 'Change this 🎲 to 6 and set as bonus Spiritual defense this turn', { target: 'self', bonusDefense: { type: 'S', v: 6 } }),
  ] },
  { id: 'mala-beads', name: 'Mala Beads', abilities: [
    A('self', null, 'Fervent Prayer', 2, 'Any', 'Change this 🎲 to 6 and set as bonus Spiritual defense this turn', { target: 'self', bonusDefense: { type: 'S', v: 6 } }),
  ] },
  { id: 'glowing-salt-lamp', name: 'Glowing Salt Lamp', abilities: [
    A('self', null, 'Salt Glow', 2, 'Any', 'Light no monster teleports into or out of.', { target: 'self', light: { kind: 'salt', r: 2, rounds: 2 } }),
    A('close', 'salt', 'Salt Circle', 1, 'Any', 'Prevent Monster from crossing this space for 1 turn', { salt: true, saltTurns: 1 }, 'breaks'),
  ] },
  { id: 'purity-seal', name: 'Purity Seal', abilities: [
    A('self', null, 'Sacrificial Seal', 0, null, 'Completely negate all damage taken this turn', { target: 'self', negateAll: true }, 'breaks'),
  ] },
  { id: 'calming-tonic', name: 'Calming Tonic', abilities: [
    A('self', null, 'Sip', 0, null, 'Reduce Mental injury tier by 1', { target: 'self', heal: { M: 1 } }, 'breaks'),
    A('self', null, 'Overdose', 0, null, 'Set Mental injury tier to 0 and Physical injury tier to 1', { target: 'self', setInjury: { M: 0, P: 1 } }, 'breaks'),
  ] },
  { id: 'marlin-spike', name: 'Marlin Spike', abilities: [
    A('close', null, 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    A('close', null, 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
  ] },
  { id: 'log-peavey', name: 'Log Peavey', abilities: [
    A('close', null, 'Gaffe', 2, '2, 5+', 'Deal 5 damage and reduce monster movement by 5', HIT(5, { moveDown: 5 })),
  ] },
  { id: 'ice-axe', name: 'Ice Axe', abilities: [
    A('close', null, 'Chop', 1, '4+', 'Reduce target’s toughness by 1 this turn, then deal 🎲 damage', HIT('die', { toughDown: 1 })),
    A('self', null, 'Brace', 1, '4+', 'Immune to being moved this turn', { brace: true }),
  ] },
  { id: 'sacrificial-fetish', name: 'Sacrificial Fetish', abilities: [
    A('all', null, 'Sacrifice', 0, null, 'When you or a teammate is killed, instead remove all injuries from that player', { sacrifice: true }, 'breaks', 1),
  ] },
  { id: 'viper-hood', name: 'Viper Hood', abilities: [
    A('self', null, 'Camouflage', 1, '2-', 'Cannot be approached this turn. Cannot move', { camouflage: true }),
  ] },
  { id: 'good-luck-charm', name: 'Good Luck Charm', abilities: [
    A('self', null, 'Lucky', 0, null, 'Select values for all of your 🎲 this turn', { lucky: true }, 'breaks'),
  ] },
  { id: 'worry-stone', name: 'Worry Stone', abilities: [
    A('self', null, 'Rub', 1, '1', 'Reduce Mental injury tier by 1', { target: 'self', heal: { M: 1 } }),
    A('self', null, 'Toss', 0, null, 'Suppress the effects of all injuries until damaged', { toss: true }, 'breaks', 1),
  ] },
  { id: 'crystal-talisman', name: 'Crystal Talisman', abilities: [
    A('self', null, 'Barrier', 1, '1', 'Gain 6 additional defense this turn', { target: 'self', bonusDefense: { type: null, v: 6 } }),
    A('mid', 'crystal', 'Bind', 2, '4, 6', 'Reduce monster movement by 8 this turn', { target: 'monster', moveDown: 8 }),
  ] },
  { id: 'questionable-stimulant', name: 'Questionable Stimulant', abilities: [
    A('self', null, 'Drink', 0, null, 'Double movement and ignore physical injuries this turn.', { drink: true }, 'breaks'),
  ] },
  // New weapons (designer, 2026-12-03). The Maul and the Chainsaw: Fighting's big hits, the first cards to deal
  // the dice total ('sum'). The Chainsaw's Rip reloads like a gun: "Pull-start" (one die [6]: restarts it at once).
  { id: 'splitting-maul', name: 'Splitting Maul', abilities: [
    // (designer, 2026-12-03: toned down. A harder total alone didn't do it, with 4-5 dice a pair of 10 turns up most
    // turns; so after a Heave you're winded: "Catch Your Breath" readies it, one die [4+], a 6 at once. Designer,
    // 2026-12-03, later: 3+ → 4+, Heave still topped the damage table.)
    // (designer, 2026-12-03, later still: the damage itself comes down, the total − 3)
    { ...A('close', null, 'Heave', 2, '9+', 'Deal the dice total − 3.', HIT('sum', { dmgPlus: -3 }), 'reload'), reloadName: 'Catch Your Breath', reloadReq: '4+' },
    A('close', null, 'Breach', 2, '2+', 'Destroy an adjacent door', { door: 'breach' }),
  ] },
  // The Leaky Old Chainsaw (designer, 2026-12-03: renamed). Every Rip stalls it: Pull-start (one die [6]) restarts it
  // at once. Its dice: each 4+ (was 3+). (A fuel tank of 3 Rips, then Refuel and Pull-start, was tried and reverted:
  // three Rips in a row made it stronger.)
  { id: 'chainsaw', name: 'Leaky Old Chainsaw', abilities: [
    // (designer, 2026-12-04: the total − 2; it out-damaged everything but the Sniper Shots)
    { ...A('close', null, 'Rip', 3, '4+, 4+, 4+', 'Deal the dice total − 2.', HIT('sum', { dmgPlus: -2 }), 'reload'), reloadName: 'Pull-start', reloadReq: '6' },
  ] },
  // Harpoon Gun (fishing dock): pulls the monster toward you (equipmentPlay.js pullMonster). Only a monster that
  // walks through doorways can be pulled (not Incorporeal, not the outdoors-only Barghest), and never one whose
  // own rules pin it in place: the Adze's Nest, a perched Banshee (Silver brings her down), a monster held fast.
  { id: 'harpoon-gun', name: 'Harpoon Gun', abilities: [
    // (designer, 2026-12-03, later: Long range, was Mid)
    // (designer, 2026-12-04: 5, was 4)
    A('long', 'iron', 'Reel In', 2, '5-', 'Deal 5 damage and pull the monster up to 2 spaces toward you.', HIT(5, { pull: 2 }), 'reload'),
  ] },
  // Legendary (designer, 2026-12-03): a unique name, one or two mundane skills, and one unique skill that needs a
  // minimum grade in its stat to use at all (`minGrade`: { stat, grade }; no character / stats off counts as B).
  // Death's Door Knocker: Knock Knock hits harder the more hurt you are (+2 a tier, every track), and at Death's
  // Door it ignores toughness.
  { id: 'deaths-door-knocker', name: 'Death’s Door Knocker', rarity: 'legendary', abilities: [
    A('close', 'iron', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    { ...A('close', 'iron', 'Knock Knock', 1, '3+', 'Deal 🎲 +2 per injury tier you have; at Death’s Door, ignore toughness.',
      HIT('die', { perInjury: 2, deathsDoorPierce: true })), minGrade: { stat: 'fighting', grade: 'C' } },   // (Fighting C: confirmed by the designer)
    // Legendary skill (designer's pick, 2026-12-03): Open House. This turn your Knock Knock counts every living
    // teammate's injury tiers, not just yours.
    { ...A('self', null, 'Open House', 1, '5+', 'This turn, Knock Knock counts the whole team’s injury tiers', { target: 'self', openHouse: true }),
      minGrade: { stat: 'fighting', grade: 'A' } },
  ] },
  // Commons (designer, 2026-12-03): improvised weapons that do one thing, and sometimes break.
  { id: 'cast-iron-skillet', name: 'Cast-Iron Skillet', abilities: [
    A('close', 'iron', 'Clang', 1, '5+', 'Deal 🎲 damage, ignoring 1 toughness.', HIT('die', { toughLess: 1 })),
  ] },
  { id: 'brick', name: 'Brick', abilities: [
    A('mid', null, 'Hurl', 1, '3-4', 'Deal 4 damage.', HIT(4), 'breaks'),
  ] },
  { id: 'fire-extinguisher', name: 'Fire Extinguisher', abilities: [
    A('close', null, 'Spray', 1, 'Any', 'Blind: its next attack rolls 1.', { target: 'monster', blind: true }, 'breaks'),
  ] },
  { id: 'road-flare', name: 'Road Flare', abilities: [
    A('close', 'fire', 'Sear', 1, 'Any', 'Deal 2 damage, ignoring toughness.', HIT(2, { ignoreToughness: true }), 'breaks'),
    A('self', null, 'Mark the Way', 1, 'Any', 'A thrown flare that speeds the team along.', { light: { kind: 'road', place: 'throw', n: 5, r: 1, rounds: 2 } }, 'breaks'),
  ] },
  { id: 'nail-board', name: 'Nail-Studded 2×4', abilities: [
    // (designer, 2026-12-03, later: Fragile on a 1 or a 2, was a 1: it out-damaged most Rares)
    { ...A('close', null, 'Swing', 1, 'Any', 'Deal 🎲 +1 damage. Snaps on a 1 or 2.', HIT('die', { dmgPlus: 1 })), fragile: [1, 2] },
  ] },
  // Engineering (designer, 2026-12-03). Counterweight skills (two dice adding up to 7) are the everyday ones; Blueprints
  // (slots filled a die at a time over turns, equipmentPlay.js) the big ones. Engineering's ladder (Range, Potency:
  // cards/characters.js) moves their numbers and makes the Blueprints easier to build.
  // Nail Gun (Common): the higher of the two dice; jams and breaks on a 1 (with a 6).
  { id: 'nail-gun', name: 'Nail Gun', abilities: [
    { ...A('mid', 'iron', 'Tack', 2, 'counterweight', 'Deal the higher die. Jams and breaks on a 1 and a 6.', HIT('high')), fragile: 1 },
  ] },
  // Jumper Cables & Car Battery (Common): into floodwater, it shocks every monster standing in it.
  { id: 'jumper-cables', name: 'Jumper Cables & Car Battery', abilities: [
    A('close', null, 'Jolt', 2, 'counterweight', 'Deal 4 damage; its next attack rolls one die fewer.', HIT(4, { diceDown: 1, jolt: true }), 'breaks'),
  ] },
  // Pipe Wrench (Uncommon): a club for anyone; an Engineer opens the water main.
  { id: 'pipe-wrench', name: 'Pipe Wrench', rarity: 'uncommon', abilities: [
    A('close', null, 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    { ...A('close', null, 'Crank the Hydrant', 2, 'counterweight', 'Flood a street space next to you and every space touching it for 2 rounds.', { flood: true, rounds: 2 }),
      minGrade: { stat: 'engineering', grade: 'C' } },
  ] },
  // Bolt Cutters (Uncommon): Snip; Cut the Lock (no roll); Live Wire (Engineering C).
  { id: 'bolt-cutters', name: 'Bolt Cutters', rarity: 'uncommon', abilities: [
    A('close', null, 'Snip', 2, 'counterweight', 'Deal 4 damage; a teammate it holds is cut free.', HIT(4, { freeHeld: true })),
    A('close', null, 'Cut the Lock', 0, null, 'Cut open a locked, chained or nailed door next to you.', { door: 'cut' }),
    { ...A('close', null, 'Live Wire', 2, 'counterweight', 'A space next to you is live for 2 rounds: a monster entering takes 3, through toughness, and stops.', { wire: true, zap: 3, rounds: 2 }),
      minGrade: { stat: 'engineering', grade: 'C' } },
  ] },
  // Welding Torch (Uncommon): Torch (Fire); Weld Shut, a Blueprint.
  { id: 'welding-torch', name: 'Welding Torch', rarity: 'uncommon', abilities: [
    A('close', 'fire', 'Torch', 2, 'counterweight', 'Deal 5 damage, ignoring 2 toughness.', HIT(5, { toughLess: 2 })),
    { ...A('close', null, 'Weld Shut', 0, null, 'Weld a door next to you shut, with 15 health.', { door: 'block', how: 'welded shut', hp: 15 }), blueprint: ['1-3', '4-6'] },
  ] },
  // Tripwire Alarm (Uncommon): a Blueprint trap. When a monster trips it, every investigator chooses the value of some
  // of their dice on their next turn: as many as the setter's Engineering allows (E 1, D 2, C 3, B 4, A 5, S 6, SS all).
  { id: 'tripwire-alarm', name: 'Tripwire Alarm', rarity: 'uncommon', abilities: [
    { ...A('close', null, 'Rig the Tripwire', 0, null, 'Set it at your feet. When a monster trips it, everyone chooses some of their dice next turn.', { trap: 'tripwire-alarm' }, 'breaks'),
      blueprint: ['1-2', '3-4', '5-6'] },
  ] },
  // Rare Engineering (designer, 2026-12-03). The Rebar Spear-Gun: Shoot; Pin It, a Blueprint.
  { id: 'rebar-spear-gun', name: 'Rebar Spear-Gun', rarity: 'rare', abilities: [
    A('mid', 'iron', 'Shoot', 2, 'counterweight', 'Deal 7 damage.', HIT(7)),   // (designer, 2026-12-04: 7, was 6)
    { ...A('mid', 'iron', 'Pin It', 0, null, 'Deal 6 damage; it can’t move on its next turn.', HIT(6, { pin: 1 })), blueprint: ['1-2', '3-4', '5-6'] },
  ] },
  // The Homemade Spring Snare: a Blueprint trap that stays in your hand; Release drops the monster for 4.
  { id: 'spring-snare', name: 'Homemade Spring Snare', rarity: 'rare', abilities: [
    { ...A('close', null, 'Rig the Snare', 0, null, 'Set it at your feet. A monster tripping it is hauled up until the end of its next turn.', { trap: 'spring-snare' }),
      blueprint: ['1-2', '2-3', '4-5', '6'] },
    A('any', null, 'Release', 0, null, 'Drop the monster hanging in your snare: 4 damage.', { target: 'self', release: 4 }),
  ] },
  // Magic curios (designer, 2026-12-03). The Pin-Cushion Poppet: 2 damage through toughness, anywhere on the map.
  { id: 'pin-cushion-poppet', name: 'Pin-Cushion Poppet', abilities: [
    A('any', 'crystal', 'Stick a Pin', 1, '1', 'Deal 2 damage, ignoring toughness, wherever the monster is.', HIT(2, { ignoreToughness: true })),
  ] },
  // Sacred weapons (designer, 2026-12-03). Their big skills are Rites: matching dice ('pair', 'pair 5+', 'triple';
  // cards/requirements.js), badged with Faith. Rites are any faith or ritual skill, of any element (Bless, Seal
  // and Ethereal Tap became Rites at the same odds: a double 5 or 6, a double 1 or 2).
  { id: 'bone-rosary', name: 'Bone Rosary', rarity: 'rare', abilities: [
    A('close', 'holy', 'Decade', 2, 'pair', 'Deal the pair’s face × 2 damage', HIT('face', { faceX: 2 })),
  ] },
  { id: 'aspergillum', name: 'Aspergillum', rarity: 'rare', abilities: [
    A('mid', 'holy', 'Sprinkle', 2, 'pair', 'Deal 3 damage, ignoring toughness; a weakness to Holy counts it twice', HIT(3, { ignoreToughness: true, weakHits: 2, vsDemon: { toughDown: 2 } })),
  ] },
  { id: 'swinging-censer', name: 'Swinging Censer', rarity: 'rare', abilities: [
    A('close', 'holy', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die')),
    // (designer, 2026-12-03, later: the face + 1, it barely scratched anything at starter Faith)
    A('close', 'holy', 'Incense', 2, 'pair', 'Deal the pair’s face + 1 in damage to every monster within Close', HIT('face', { sweep: true, dmgPlus: 1, vsDemon: { moveDown: 4 } })),
  ] },
  // Legendary: the mundane Pierce, and the Fix (Faith C or better).
  { id: 'ninth-nail', name: 'The Ninth Nail', rarity: 'legendary', abilities: [
    A('close', 'iron', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
    { ...A('close', 'iron', 'Fix', 2, 'pair 5+', 'Nail the monster where it stands for 2 monster turns: its toughness is 0, and no teleport frees it', { target: 'monster', nail: 2, vsDemon: { nail: 3 } }),
      minGrade: { stat: 'faith', grade: 'C' } },
    // Legendary skill (designer's pick, 2026-12-03): Stigmata. It bleeds 3, through toughness, at the start of each of
    // its next 3 turns (9 in all: never the whole fight on its own).
    { ...A('close', 'iron', 'Stigmata', 3, 'triple', 'The monster bleeds 3 damage, through toughness, at the start of each of its next 3 turns', { target: 'monster', bleed: { n: 3, dmg: 3 } }),
      minGrade: { stat: 'faith', grade: 'A' } },
  ] },
  // Elemental bulk-out (drafted 2026-12-04 for the designer's review): every element at 10+ cards, so the play deck
  // (decks.js buildPlayDeck) can deal each element its share. Existing effects only.
  // Silver.
  { id: 'silver-letter-opener', name: 'Silver Letter Opener', abilities: [
    A('close', 'silver', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
  ] },
  { id: 'silver-tipped-cane', name: 'Silver-Tipped Cane', abilities: [
    A('close', 'silver', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die', { dmgPlus: 1 })),
    A('self', null, 'Brace', 1, '4+', 'Immune to being moved this turn', { brace: true }),
  ] },
  { id: 'silver-bullets', name: 'Box of Silver Bullets', rarity: 'uncommon', abilities: [
    A('mid', 'silver', 'Silver Round', 2, '6-', 'Deal 7 damage.', HIT(7), 'reload'),
  ] },
  { id: 'cavalry-sabre', name: 'Antique Cavalry Sabre', rarity: 'rare', abilities: [
    A('close', 'silver', 'Slash', 1, '4+', 'Reduce target’s toughness by 2 this turn, then deal 🎲 damage', HIT('die', { toughDown: 2 })),   // (designer, 2026-12-04: −2, was −1)
    A('close', 'silver', 'Riposte', 2, '2, 5+', 'Halve target’s attack damage this turn (round down)', { target: 'monster', halve: true }),
  ] },
  { id: 'silver-hand-mirror', name: 'Silver Hand Mirror', abilities: [
    A('mid', 'silver', 'Reflection', 1, '6', 'Blind: its next attack rolls 1.', { target: 'monster', blind: true }),
  ] },
  { id: 'silver-sleigh-bell', name: 'Silver Sleigh Bell', rarity: 'uncommon', abilities: [
    A('mid', 'silver', 'Toll', 1, '5+', 'Reduce monster movement by 4 this turn', { target: 'monster', moveDown: 4 }),
    A('self', null, 'Protective Faith', 1, '2-', 'Change this 🎲 to 6 and set as bonus Spiritual defense this turn', { target: 'self', bonusDefense: { type: 'S', v: 6 } }),
  ] },
  { id: 'silver-dust', name: 'Pouch of Silver Dust', abilities: [
    A('close', 'silver', 'Scatter', 1, 'Any', 'Reduce target’s toughness by 2 this turn.', { target: 'monster', toughDown: 2 }, 'breaks'),
  ] },
  // Salt.
  { id: 'salt-shaker', name: 'Diner Salt Shaker', abilities: [
    A('close', 'salt', 'Pinch of Salt', 1, 'Any', 'Blind: its next attack rolls 1.', { target: 'monster', blind: true }, 'breaks'),
  ] },
  { id: 'road-salt-sack', name: 'Sack of Road Salt', abilities: [
    A('self', 'salt', 'Salt Circle', 2, 'Any', 'Prevent Monster from crossing this space for 1 turn.', { salt: true, saltTurns: 1 }),
  ] },
  { id: 'salt-slingshot', name: 'Slingshot & Rock Salt', abilities: [
    A('mid', 'salt', 'Sling', 1, '2-4', 'Deal 5 damage.', HIT(5)),   // (designer, 2026-12-04: 5 and [2-4], was 4 and [3-4])
  ] },
  { id: 'salt-crusted-shovel', name: 'Salt-Crusted Shovel', abilities: [
    A('close', 'salt', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die', { dmgPlus: 1 })),
  ] },
  { id: 'brine-soaker', name: 'Brine-Filled Super Soaker', rarity: 'uncommon', abilities: [
    A('mid', 'salt', 'Brine Jet', 2, '6-', 'Deal 4 damage, ignore toughness.', HIT(4, { ignoreToughness: true }), 'reload'),
  ] },
  { id: 'mason-jar-salt', name: 'Mason Jar of Salt', abilities: [
    A('mid', 'salt', 'Hurl', 1, '3-4', 'Deal 6 damage.', HIT(6), 'breaks'),
  ] },
  { id: 'pillar-of-salt', name: 'Pillar of Salt Idol', rarity: 'rare', abilities: [
    A('mid', 'salt', 'Petrify', 3, '1, 3, 5', 'Immobilize target. Deal 3 damage ignoring toughness', HIT(3, { ignoreToughness: true, immobile: true })),
  ] },
  // Magic.
  { id: 'hex-bag', name: 'Hex Bag', abilities: [
    A('mid', 'crystal', 'Hex', 1, '1', 'Its next attack rolls one die fewer.', { target: 'monster', diceDown: 1 }),
  ] },
  { id: 'tarot-deck', name: 'Tarot Deck', rarity: 'uncommon', abilities: [
    A('mid', 'crystal', 'The Tower', 2, '4, 6', 'Blind: its next attack rolls 1.', { target: 'monster', blind: true }),
    A('self', null, 'The Star', 1, '1,2', 'Change this 🎲 to 6 and set as bonus Mental defense this turn', { target: 'self', bonusDefense: { type: 'M', v: 6 } }),
  ] },
  { id: 'witchs-athame', name: 'Witch’s Athame', rarity: 'uncommon', abilities: [
    A('close', 'crystal', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)),
    A('mid', 'crystal', 'Bind', 2, '4, 6', 'Reduce monster movement by 8 this turn', { target: 'monster', moveDown: 8 }),
  ] },
  { id: 'quartz-shard', name: 'Jagged Quartz Shard', abilities: [
    { ...A('close', 'crystal', 'Pierce', 1, '2-3', 'Deal 5 damage', HIT(5)), fragile: 2 },
  ] },
  { id: 'grimoire', name: 'Water-Stained Grimoire', rarity: 'rare', abilities: [
    A('mid', 'crystal', 'Eldritch Bolt', 2, '1, 6', 'Deal 7 damage, ignore toughness.', HIT(7, { ignoreToughness: true })),
    A('self', null, 'Barrier', 1, '1', 'Gain 6 additional defense this turn', { target: 'self', bonusDefense: { type: null, v: 6 } }),
  ] },
  { id: 'rune-staff', name: 'Rune-Carved Walking Staff', abilities: [
    A('close', 'crystal', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die', { dmgPlus: 1 })),
  ] },
  { id: 'spell-jar', name: 'Corked Spell Jar', abilities: [
    A('mid', 'crystal', 'Uncork', 1, 'Any', 'Reduce monster movement by 4 this turn', { target: 'monster', moveDown: 4 }, 'breaks'),
  ] },
  // Holy.
  { id: 'holy-water-flask', name: 'Flask of Holy Water', abilities: [
    A('mid', 'holy', 'Splash', 1, '3-4', 'Deal 4 damage.', HIT(4), 'breaks'),
  ] },
  { id: 'blessed-candle', name: 'Blessed Votive Candle', abilities: [
    A('self', 'holy', 'Vigil', 1, '1,2', 'Change this 🎲 to 6 and set as bonus Spiritual defense this turn', { target: 'self', bonusDefense: { type: 'S', v: 6 } }),
    A('self', null, 'Keep the Flame', 1, 'Any', 'Light that guards the mind and the soul.', { target: 'self', light: { kind: 'candle', carried: true, r: 1 } }),
  ] },
  { id: 'saints-relic', name: 'Saint’s Finger Bone', rarity: 'uncommon', abilities: [
    A('mid', 'holy', 'Relic', 2, 'pair', 'Halve target’s attack damage this turn (round down)', { target: 'monster', halve: true }),
  ] },
  { id: 'gravediggers-shovel', name: 'Gravedigger’s Shovel', abilities: [
    A('close', 'holy', 'Bludgeon', 1, '3+', 'Deal 🎲 damage', HIT('die', { dmgPlus: 1 })),
  ] },
  // Fire.
  { id: 'hairspray-lighter', name: 'Hairspray & Lighter', abilities: [
    { ...A('close', 'fire', 'Flame Burst', 1, 'Any', 'Deal 3 damage, ignore toughness.', HIT(3, { ignoreToughness: true })), fragile: 1 },
  ] },
  { id: 'kerosene-lantern', name: 'Kerosene Lantern', abilities: [
    A('mid', 'fire', 'Smash Lantern', 1, 'Any', 'Reduce target’s toughness by 2 this turn, then deal 2 damage.', HIT(2, { toughDown: 2 }), 'breaks'),
    A('self', null, 'Set It Down', 1, 'Any', 'Light to search by.', { target: 'self', light: { kind: 'lantern', r: 2, rounds: 2 } }),
  ] },
  { id: 'thermite-charge', name: 'Thermite Charge', rarity: 'uncommon', abilities: [
    A('close', 'fire', 'Burn Through', 2, '9+', 'Deal 8 damage, ignore toughness.', HIT(8, { ignoreToughness: true }), 'breaks'),
    A('close', null, 'Breach', 1, 'Any', 'Destroy an adjacent door.', { door: 'breach' }, 'breaks'),
  ] },
  // The designer's picks from the gap list (2026-12-04). Requirements the designer asked for: the Wand of Rowan
  // (Arcane), the Hand of Glory (Arcane), the Flamethrower (Alchemy or Engineering); the grades are drafts (D for an
  // Uncommon's or Rare's skill, A for a Legendary's top skill, as the Legendary template). The teammate-defense card
  // (the designer liked the idea, not the walkie-talkies): the Riot Shield.
  { id: 'silver-wire-garrotte', name: 'Silver-Wire Garrotte', rarity: 'rare', abilities: [
    A('close', 'silver', 'Strangle', 2, '2x Target’s', 'Immobilize target. Deal 4 damage ignoring toughness', HIT(4, { ignoreToughness: true, immobile: true })),
  ] },
  { id: 'silvered-pocket-watch', name: 'Silvered Pocket Watch', rarity: 'uncommon', abilities: [
    // Wound like a gun: after a Stop, Wind the Watch (one die [6]) readies it (designer's pick; the winding is a draft).
    { ...A('mid', 'silver', 'Stop the Clock', 2, '1, 6', 'Cancel the monster’s next declared action.', { target: 'monster', stopClock: true }, 'reload'), reloadName: 'Wind the Watch', reloadReq: '6' },
  ] },
  { id: 'saint-michaels-lance', name: 'Saint Michael’s Lance', rarity: 'legendary', abilities: [
    A('close', 'holy', 'Thrust', 1, '2-3', 'Deal 5 damage', HIT(5)),
    { ...A('close', 'holy', 'Cast Down', 2, 'pair 5+', 'Deal the pair’s face × 2; a Demon can’t teleport this turn', HIT('face', { faceX: 2, vsDemon: { noTeleport: true } })),
      minGrade: { stat: 'faith', grade: 'C' } },
    { ...A('close', 'holy', 'Smite the Serpent', 3, 'triple', 'For the rest of the round, attacks on the monster deal 2 more (double against a Demon)', { target: 'monster', serpent: true }),
      minGrade: { stat: 'faith', grade: 'A' } },
  ] },
  { id: 'wand-of-rowan', name: 'Wand of Rowan', rarity: 'uncommon', abilities: [
    { ...A('mid', 'crystal', 'Rowan Bolt', 2, '3, 5', 'Deal 5 damage, ignore toughness.', HIT(5, { ignoreToughness: true })), minGrade: { stat: 'arcane', grade: 'D' } },
  ] },
  { id: 'hand-of-glory', name: 'Hand of Glory', rarity: 'rare', abilities: [
    { ...A('self', 'crystal', 'Light the Fingers', 3, '1, 3, 5', 'Through the monster’s next turn it can’t come for you or strike you up close; you can still move.', { target: 'self', unseen: true }),
      minGrade: { stat: 'arcane', grade: 'C' } },
  ] },
  { id: 'necromancers-grimoire', name: 'Necromancer’s Grimoire', rarity: 'legendary', abilities: [
    A('mid', 'crystal', 'Eldritch Bolt', 2, '1, 6', 'Deal 7 damage, ignore toughness.', HIT(7, { ignoreToughness: true })),
    { ...A('mid', 'crystal', 'Bind', 2, '4, 6', 'Reduce monster movement by 8 this turn', { target: 'monster', moveDown: 8 }), minGrade: { stat: 'arcane', grade: 'D' } },
    { ...A('mid', 'crystal', 'Word of Unmaking', 3, 'triple', 'Until the end of next round, every attack on the monster ignores its toughness', { target: 'monster', pyre: 2 }),
      minGrade: { stat: 'arcane', grade: 'A' } },
  ] },
  { id: 'sledgehammer', name: 'Sledgehammer', rarity: 'uncommon', abilities: [
    { ...A('close', 'iron', 'Smash', 2, '10+', 'Deal the dice total − 2.', HIT('sum', { dmgPlus: -2 }), 'reload'), reloadName: 'Catch Your Breath', reloadReq: '4+' },
    A('close', null, 'Breach', 2, '2+', 'Destroy an adjacent door', { door: 'breach' }),
  ] },
  { id: 'bug-sprayer-flamethrower', name: 'Bug-Sprayer Flamethrower', rarity: 'rare', abilities: [
    { ...A('close', 'fire', 'Gout', 2, '8+', 'Deal 4 damage, ignoring toughness, to every monster within Close.', HIT(4, { ignoreToughness: true, sweep: true })),
      minGrade: { stat: ['alchemy', 'engineering'], grade: 'C' } },
  ] },
  { id: 'pyre-keepers-torch', name: 'The Pyre-Keeper’s Torch', rarity: 'legendary', abilities: [
    // (designer, 2026-12-04: the die + 1, was the die)
    A('close', 'fire', 'Bludgeon', 1, '3+', 'Deal 🎲 + 1 damage', HIT('die', { dmgPlus: 1 })),
    { ...A('self', 'fire', 'Firewall', 2, '2, 5+', 'The spaces next to you burn until the end of next round: a monster crossing one takes 🎲 Fire damage.', { target: 'self', firewall: 2 }),
      minGrade: { stat: 'alchemy', grade: 'D' } },
    { ...A('close', 'fire', 'Inferno', 3, 'triple', 'The monster burns: 3 damage, through toughness, at the start of each of its next 3 turns', { target: 'monster', bleed: { n: 3, dmg: 3, name: 'Inferno', kind: 'fire' } }),
      minGrade: { stat: 'alchemy', grade: 'A' } },
  ] },
  { id: 'hunting-bow', name: 'Hunting Bow', rarity: 'uncommon', abilities: [
    // (designer, 2026-12-04: 7, was 6)
    A('long', null, 'Draw', 2, '5-', 'Deal 7 damage.', HIT(7), 'reload'),
  ] },
  { id: 'riot-shield', name: 'Riot Shield', rarity: 'uncommon', abilities: [
    A('close', null, 'Cover', 1, '1,2', 'Change this 🎲 to 6 and set as bonus defense for a teammate next to you this turn; it covers the survivors they escort too', { target: 'ally', bonusDefense: { type: null, v: 6 } }),
    A('self', null, 'Hunker Down', 1, '1,2', 'Change this 🎲 to 6 and set as bonus Physical defense this turn', { target: 'self', bonusDefense: { type: 'P', v: 6 } }),
  ] },
  { id: 'bear-spray', name: 'Bear Spray', abilities: [
    A('close', null, 'Mace', 1, 'Any', 'Deal 2 damage, ignoring toughness. Blind: its next attack rolls 1.', HIT(2, { ignoreToughness: true, blind: true }), 'breaks'),
  ] },
  // Traps (designer, 2026-12-03: moved from the Event deck): set at will on your space or one next to you; the card
  // becomes the trap (breaks). They only affect monsters (eventPlay.js monsterEnters). The ability's kind is the trap's
  // element: a trapped monster that teleports leaves it unless weak to it (monsterTurn.js trapHolds).
  { id: 'coil-of-razor-wire', name: 'Coil of Razor Wire', abilities: [
    A('close', null, 'String Wire', 1, 'Any', 'A Corporeal monster crossing the space loses 5 movement and takes 🎲 damage.', { trap: 'coil-of-razor-wire' }, 'breaks'),
  ] },
  { id: 'rusty-bear-trap', name: 'Rusty Bear Trap', abilities: [
    A('close', 'iron', 'Set Trap', 1, 'Any', 'A Corporeal monster walking into the space is caught: immobilized a turn (Fae two).', { trap: 'rusty-bear-trap' }, 'breaks'),
  ] },
  { id: 'deadfall-trap', name: 'Deadfall Trap', abilities: [
    A('close', null, 'Rig Deadfall', 1, '4+', 'A Corporeal monster walking into the space takes 🎲 damage and is interrupted.', { trap: 'deadfall-trap' }, 'breaks'),
  ] },
  { id: 'bonfire', name: 'Bonfire', abilities: [
    A('close', 'fire', 'Light Bonfire', 1, 'Any', 'Any monster crossing the space takes 🎲 Fire damage, every time.', { trap: 'bonfire' }, 'breaks'),
  ] },
  { id: 'summoning-circle', name: 'Summoning Circle', abilities: [
    A('close', 'crystal', 'Draw the Circle', 2, '1, 6', 'At the start of the next round a revealed Demon is dragged into the circle and bound for two turns.', { trap: 'summoning-circle' }, 'breaks'),
  ] },
  // Survivors (designer, 2026-12-04: docs/SURVIVOR_CARDS.md E5, E7).
  { id: 'megaphone', name: 'Megaphone', rarity: 'uncommon', abilities: [
    A('self', null, 'Call', 1, 'Any', 'Every survivor left behind within 6 spaces comes to you and follows you (their Die is undone).', { target: 'self', call: 6 }),
  ] },
  { id: 'stretcher', name: 'Stretcher', abilities: [
    A('self', null, 'Strap In', 1, 'Any', 'Strap a survivor in tow onto the stretcher: the next hit through your defense doesn’t kill them. You move 2 less while you carry them.', { target: 'self', strap: true }),
  ] },
  { id: 'fencing-shoes', name: 'Fencing Shoes', abilities: [
    A('self', null, 'Lunge', 0, null, 'Close range melee attacks can hit from Mid range.', { passive: 'lunge' }),
    A('self', null, 'Close Gap', 1, 'Any', 'Gain 4 additional movement this turn.', { target: 'self', move: 4 }),
  ] },
];

// Which stat changes which skill (the spec's §5c table): the same skill name scales the same way on
// every card. `on`: the fx field it scales ('dmg' 'die'/'sum' too: then the die values). Skills not
// listed have no badge.
const ST = (id, n, on) => ({ id, n, on });
export const STAT_OF = {
  Smite: ST('fighting', 1, 'dmg'),
  Bludgeon: ST('fighting', 1, 'dmg'),
  Chop: ST('fighting', 1, 'dmg'),
  Shatter: ST('fighting', 2, 'dmg'),
  Choke: ST('fighting', 1, 'dmg'),
  Gaffe: ST('fighting', 1, 'dmg'),
  'Stock Strike': ST('fighting', 1, 'bonusNext'),
  Pierce: ST('marksmanship', 1, 'dmg'),
  'Salt Shot': ST('marksmanship', 1, 'dmg'),
  'Incendiary Shot': ST('marksmanship', 1, 'dmg'),
  'Controlled Shots': ST('marksmanship', 2, 'dmg'),
  'Hip Fire': ST('marksmanship', 1, 'dmg'),
  'Sniper Shots': ST('marksmanship', 3, 'dmg'),
  'Center Shots': ST('marksmanship', 2, 'dmg'),
  'Piercing Tip': ST('marksmanship', 1, 'dmg'),
  'Flighted Bolt': ST('marksmanship', 1, 'dmg'),
  'Direct Impact': ST('marksmanship', 1, 'dmg'),
  Javelin: ST('marksmanship', 2, 'dmg'),
  Bind: ST('arcane', 1, 'moveDown'),
  Immolate: ST('alchemy', 1, 'dmg'),
  'Salt Circle': ST('alchemy', 1, 'saltTurns'),
  Lock: ST('engineering', 2, 'hp'),
  'Nail Shut': ST('engineering', 2, 'hp'),   // the nailed door's health (10 at B, the plain door's): designer's change to §4
  'Close Gap': ST('speed', 1, 'move'),
  Heave: ST('fighting', 1, 'dmg'),
  'Knock Knock': ST('fighting', 1, 'dmg'),
  Clang: ST('fighting', 1, 'dmg'),
  Swing: ST('fighting', 1, 'dmg'),
  Sear: ST('fighting', 1, 'dmg'),
  Hurl: ST('marksmanship', 1, 'dmg'),
  'Stick a Pin': ST('arcane', 1, 'dmg'),
  // Faith on the Rites' numbers (designer, 2026-12-03, later): a grade below B costs half (rounded down: E and D −1,
  // C 0); above B it adds in full.
  Tack: ST('engineering', 1, 'dmg'),
  Shoot: ST('engineering', 1, 'dmg'),
  'Pin It': ST('engineering', 1, 'dmg'),
  Jolt: ST('engineering', 1, 'dmg'),
  Snip: ST('engineering', 1, 'dmg'),
  Torch: ST('engineering', 1, 'dmg'),
  'Crank the Hydrant': ST('engineering', 1, 'rounds'),
  Decade: { ...ST('faith', 1, 'dmg'), soft: true },
  Sprinkle: { ...ST('faith', 1, 'dmg'), soft: true },
  Incense: { ...ST('faith', 1, 'dmg'), soft: true },
  Rip: ST('fighting', 1, 'dmg'),
  'Reel In': ST('marksmanship', 1, 'dmg'),
  // The elemental bulk-out (2026-12-04).
  Slash: ST('fighting', 1, 'dmg'),
  'Silver Round': ST('marksmanship', 1, 'dmg'),
  Sling: ST('marksmanship', 1, 'dmg'),
  'Brine Jet': ST('marksmanship', 1, 'dmg'),
  Petrify: ST('arcane', 1, 'dmg'),
  'Eldritch Bolt': ST('arcane', 1, 'dmg'),
  Toll: ST('arcane', 1, 'moveDown'),
  Uncork: ST('arcane', 1, 'moveDown'),
  Splash: ST('marksmanship', 1, 'dmg'),
  'Flame Burst': ST('alchemy', 1, 'dmg'),
  'Smash Lantern': ST('alchemy', 1, 'dmg'),
  'Burn Through': ST('alchemy', 1, 'dmg'),
  // The designer's picks (2026-12-04).
  Strangle: ST('fighting', 1, 'dmg'),
  Thrust: ST('fighting', 1, 'dmg'),
  'Cast Down': { ...ST('faith', 1, 'dmg'), soft: true },
  'Rowan Bolt': ST('arcane', 1, 'dmg'),
  Smash: ST('fighting', 1, 'dmg'),
  Gout: ST('alchemy', 1, 'dmg'),
  Draw: ST('marksmanship', 1, 'dmg'),
};
for (const c of EQUIPMENT_CARDS) for (const a of c.abilities) if (STAT_OF[a.name]) a.stat = STAT_OF[a.name];
// Offensive spells (designer, 2026-12-04): the Arcane skills that deal damage (Eldritch Bolt, Rowan Bolt, Stick a Pin,
// Petrify). Below Arcane B they can backfire (equipmentPlay.js backfire): a die is rolled; on BACKFIRE[grade] or less the
// spell fizzles and the caster takes a Physical injury.
export const BACKFIRE = { E: 3, D: 2, C: 1 };
for (const c of EQUIPMENT_CARDS) for (const a of c.abilities) if (a.stat?.id === 'arcane' && a.fx?.dmg !== undefined) a.spell = true;

// The cards' words (docs/STATS_AND_CARDS_SPEC.md §5c): plain sentences starting with what happens. {N} is the
// skill's badged number, filled in by the interface (printed with its stat badges, or the holder's final
// number); {N turn} pluralises the word after it. Keyed by skill name; CARD_TEXT for a card's own. Replaces the transcribed text above.
export const SKILL_TEXT = {
  Smite: 'Deal {N} damage.',
  Bind: 'The monster moves {N} fewer spaces this turn.',
  Bless: 'A Rite: a teammate’s attacks deal double damage this turn and ignore toughness.',
  'Salt Shot': 'Deal {N} damage. Its next attack rolls a 1.',
  Bludgeon: 'Deal {N} damage.',
  Seal: 'A Rite: halve the monster’s attack damage this turn, rounding down. A Demon can’t teleport this turn either.',
  Tack: 'Counterweight: deal {N} damage (the higher die). On a 1 and a 6 it jams and breaks.',
  Jolt: 'Counterweight: deal {N} damage; its next attack rolls one die fewer. Into floodwater, it shocks every monster standing in it.',
  'Crank the Hydrant': 'Counterweight: flood a street space next to you and every space touching it for {N round}. A monster loses 2 movement for each flooded space it enters; a Bonfire there goes out. Needs Engineering C.',
  Snip: 'Counterweight: deal {N} damage. A teammate the monster holds is cut free.',
  'Cut the Lock': 'Cut open a locked door next to you (open to the team), or the chain or nails on a shut one.',
  'Live Wire': 'Counterweight: a space next to you is live for 2 rounds: a monster entering it takes 3, through toughness, and stops. Dropped in floodwater, every flooded space is live. Needs Engineering C.',
  Torch: 'Counterweight: deal {N} damage, ignoring 2 toughness.',
  'Weld Shut': 'Blueprint [1-3] [4-6]: weld a door next to you shut, with 15 health.',
  Shoot: 'Counterweight: deal {N} damage.',
  'Pin It': 'Blueprint [1-2] [3-4] [5-6]: deal {N} damage and pin it: it can’t move (or teleport) on its next turn.',
  'Rig the Snare': 'Blueprint [1-2] [2-3] [4-5] [6]: set it at your feet. A monster walking into it is hauled up until the end of its next turn: it can’t move, attack or teleport, and its toughness is 2 lower. The card stays with you.',
  Release: 'No roll, from anywhere: drop the monster hanging in your snare: it takes 4 damage (its toughness counts, 2 lower) and the hold ends.',
  'Rig the Tripwire': 'Blueprint [1-2] [3-4] [5-6]: set it at your feet. When a monster trips it, on their next turn every investigator chooses the value of some of their dice (your Engineering: E 1, D 2, C 3, B 4, A 5, S 6, SS all).',
  Pyre: 'Until the end of the next round, every attack on the monster, by anyone, ignores its toughness. Needs Faith A.',
  'Open House': 'This turn, your Knock Knock adds 2 for every injury tier on the whole team, not just yours. Needs Fighting A.',
  Stigmata: 'The monster bleeds: at the start of each of its next 3 turns it takes 3 damage, through toughness. Needs Faith A.',
  'Break the Curse': 'Choose one of the monster’s abilities: it is broken this monster turn and the next (if it rolls it, nothing happens).',
  Pierce: 'Deal {N} damage.',
  'Incendiary Shot': 'Deal {N} damage. Ignores toughness.',
  'Stock Strike': 'The next attack on the monster this turn deals {N} more damage.',
  Breach: 'Destroy a door next to you. It stays an open doorway for good.',
  'Nail Shut': 'Nail a door next to you shut, with {N} health. Nobody, monsters included, can get through until it’s breached. The door takes this card’s element.',
  'Controlled Shots': 'Deal {N} damage.',
  'Hip Fire': 'Deal {N} damage.',
  'Sniper Shots': 'Deal {N} damage. Ignores toughness. The dice it needs depend on your Marksmanship: a total of 3 or less below B, 4 or less at B to S, 5 or less at SS.',
  'Center Shots': 'Deal {N} damage.',
  'Piercing Tip': 'Deal {N} damage. Ignores toughness.',
  'Flighted Bolt': 'Deal {N} damage.',
  Chop: 'The monster’s toughness drops by 1 this turn. Then deal {N} damage.',
  'Direct Impact': 'The monster’s toughness drops by 2 this turn. Then deal {N} damage.',
  'Salt Circle': 'No monster can enter or cross your space for its next {N turn}.',
  Javelin: 'Deal {N} damage.',
  Immolate: 'The monster’s toughness drops by 3 this turn. Then deal {N} damage.',
  // The light sources (designer, 2026-12-27; ../lights.js).
  Spotlight: 'Light a straight line of 6 spaces until your next turn. Attacks on a monster in the beam ignore 1 of its toughness.',
  'Hold It Back': 'You light your space and those beside it until your next turn, wherever you go. Each lit space costs a monster 2 more movement to enter.',
  'Set It Down': 'Light every space within 2 of here, this round and the next. The first search in the light each round draws 1 more Obol to choose from. You can’t smash the lantern while it’s down.',
  'Keep the Flame': 'You light your space and those beside it until your next turn, wherever you go. Everyone in the light has +2 Defense against Mental and Spiritual hits. Nothing puts it out.',
  'Salt Glow': 'Light every space within 2 of here, this round and the next. No monster can teleport into or out of the light.',
  'Mark the Way': 'Throw it up to 5 spaces: it lights that space and those beside it, this round and the next. Anyone who steps into the light gets 2 more steps, once a turn.',
  Choke: 'The monster can’t move this turn. Deal {N} damage. Ignores toughness.',
  Lock: 'Chain a door next to you shut. The chain has {N} health. The card stays on the door, and the door takes its element.',
  Shatter: 'Deal {N} damage.',
  Blind: 'This turn, the monster’s damage dice count as 3 at most.',
  'Pacifying Song': 'Turn this die into a 6 and add it to your Mental defense this turn.',
  'Ethereal Tap': 'A Rite: you and teammates within Mid range heal 1 Mental tier.',
  Invoke: 'Turn this die into a 6 and add it to your Spiritual defense this turn.',
  Attach: 'A Demon’s toughness drops to 0 this turn.',
  'Dress Wound': 'Heal every Physical tier: yours, or a teammate’s in your space.',
  Distract: 'This turn the monster must spend its movement approaching a space you pick within Mid range.',
  Rally: 'You and teammates within Mid range gain 4 Mental defense this turn.',
  'Ominous Illumination': 'You light your space until your next turn, wherever you go. The monster comes for you first, if it can reach you.',
  'Spiritual Backlash': 'The Spiritual damage you’d take this turn goes to a monster (untyped) or a teammate instead.',
  'Weeping Barrier': 'Spiritual damage heals you this turn instead of hurting you.',
  'Wrathful Penance': 'Spiritual damage you’d take this turn hits the monster instead, as Holy damage.',
  'Protective Faith': 'Turn this die into a 6 and add it to your Spiritual defense this turn.',
  'Fervent Prayer': 'Turn this die into a 6 and add it to your Spiritual defense this turn.',
  'Sacrificial Seal': 'Ignore all damage you take this turn.',
  Sip: 'Heal 1 Mental tier.',
  Overdose: 'Your Mental tier goes to 0 and your Physical tier to 1.',
  Gaffe: 'Deal {N} damage. The monster moves 5 fewer spaces this turn.',
  Brace: 'Nothing can move you this turn.',
  Sacrifice: 'When you or a teammate would die, remove all their injuries instead.',
  Camouflage: 'The monster can’t come at you this turn, and you can’t move.',
  Lucky: 'Choose the value of every die you roll this turn.',
  Rub: 'Heal 1 Mental tier.',
  Toss: 'Ignore the effects of all your injuries until you’re next damaged.',
  Barrier: 'Gain 6 defense this turn.',
  Drink: 'Double your movement and ignore Physical injuries this turn.',
  Lunge: 'Your Close attacks can hit from Mid range.',
  'Close Gap': 'Move {N} extra spaces this turn.',
  Heave: 'Deal {N} damage, minus 3. Then you’re winded: Catch Your Breath with one die, 4 or more.',
  Clang: 'Deal {N} damage, ignoring 1 of its toughness.',
  Hurl: 'Deal {N} damage.',
  Spray: 'Blind it: its next attack rolls a 1.',
  Sear: 'Deal {N} damage, ignoring toughness.',
  Swing: 'Deal {N} damage, plus 1. If you swing a 1 or a 2, it snaps.',
  'Stick a Pin': 'Deal {N} damage, ignoring toughness, wherever the monster is on the map. A spell: it can backfire below Arcane B.',
  Decade: 'A Rite: deal {N} damage (the pair’s face, doubled).',
  Sprinkle: 'A Rite: deal {N} damage, ignoring toughness. A monster weak to Holy takes two weakness hits. A Demon also loses 2 toughness this turn.',
  Incense: 'A Rite: deal {N} damage, plus 1 (the pair’s face + 1), to every monster within Close, clones included. A Demon in the smoke loses 4 movement this turn.',
  Fix: 'A Rite: the monster can’t move for its next 2 turns and its toughness is 0 until then. A teleport can’t pull it free. A Demon is held for 3 turns. Needs Faith C.',
  'Knock Knock': 'Deal {N} damage, plus 2 for every injury tier you have (all tracks). At Death’s Door it ignores toughness.',
  Rip: 'Deal {N} damage (the dice total), minus 2. Then it stalls: Pull-start it with one die showing 6 (it’s ready at once).',
  Slash: 'The monster’s toughness drops by 2 this turn. Then deal {N} damage.',
  Riposte: 'Halve the monster’s attack damage this turn, rounding down.',
  'Silver Round': 'Deal {N} damage.',
  Reflection: 'Blind it: its next attack rolls a 1.',
  Toll: 'The monster moves {N} fewer spaces this turn.',
  Scatter: 'The monster’s toughness drops by 2 this turn.',
  'Pinch of Salt': 'Blind it: its next attack rolls a 1.',
  Sling: 'Deal {N} damage.',
  'Brine Jet': 'Deal {N} damage. Ignores toughness.',
  Petrify: 'The monster can’t move this turn. Deal {N} damage. Ignores toughness. A spell: it can backfire below Arcane B.',
  Hex: 'Its next attack rolls one die fewer.',
  'The Tower': 'Blind it: its next attack rolls a 1.',
  'The Star': 'Turn this die into a 6 and add it to your Mental defense this turn.',
  'Eldritch Bolt': 'Deal {N} damage. Ignores toughness. A spell: it can backfire below Arcane B.',
  Uncork: 'The monster moves {N} fewer spaces this turn.',
  Splash: 'Deal {N} damage.',
  Vigil: 'Turn this die into a 6 and add it to your Spiritual defense this turn.',
  Relic: 'A Rite: halve the monster’s attack damage this turn, rounding down.',
  'Flame Burst': 'Deal {N} damage. Ignores toughness. On a 1 it’s empty and breaks.',
  'Smash Lantern': 'The monster’s toughness drops by 2 this turn. Then deal {N} damage.',
  'Burn Through': 'Deal {N} damage. Ignores toughness.',
  Strangle: 'The monster can’t move this turn. Deal {N} damage. Ignores toughness.',
  'Stop the Clock': 'Cancel the monster’s next declared action (it doesn’t happen this round). Then Wind the Watch with one die showing 6.',
  Thrust: 'Deal {N} damage.',
  'Cast Down': 'A Rite: deal {N} damage (the pair’s face, doubled). A Demon can’t teleport this turn. Needs Faith C.',
  'Smite the Serpent': 'For the rest of the round, every attack on the monster deals 2 more; against a Demon, double. Needs Faith A.',
  'Rowan Bolt': 'Deal {N} damage. Ignores toughness. Needs Arcane D. A spell: it can backfire below Arcane B.',
  'Light the Fingers': 'Through the monster’s next turn it can’t come for you or strike you up close (Area and Global attacks still can). You can still move. Needs Arcane C.',
  'Word of Unmaking': 'Until the end of the next round, every attack on the monster, by anyone, ignores its toughness. Needs Arcane A.',
  Smash: 'Deal {N} damage (the dice total), minus 2. Then you’re winded: Catch Your Breath with one die, 4 or more.',
  Gout: 'Deal {N} damage, ignoring toughness, to every monster within Close. Needs Alchemy or Engineering C.',
  Firewall: 'The spaces next to you burn until the end of the next round. A monster crossing one takes a die of Fire damage. Needs Alchemy D.',
  Inferno: 'The monster burns: at the start of each of its next 3 turns it takes 3 damage, through toughness. Needs Alchemy A.',
  Draw: 'Deal {N} damage.',
  Cover: 'Turn this die into a 6 and add it to the defense of a teammate next to you (or yours) this turn. It covers the survivors they escort too: the next hit through their defense this round doesn’t kill them.',
  Signal: 'Fire a flare over the van: a survivor in tow within 10 walking spaces of it runs for it (safe). It lights every space within 3 of the van, this round and the next.',
  Call: 'Every survivor left behind within 6 spaces comes to you and follows you. Their Die is undone (they count again once they are safe, or lost).',
  'Strap In': 'Strap a survivor in tow onto the stretcher: the next hit through your defense doesn’t kill them (then the straps come loose). You move 2 less while you carry one.',
  'Hunker Down': 'Turn this die into a 6 and add it to your Physical defense this turn.',
  Mace: 'Deal 2 damage, ignoring toughness. Blind it: its next attack rolls a 1.',
  'Reel In': 'Deal {N} damage. Pull the monster up to 2 spaces toward you (not a ghost, and not through a shut door).',
};
export const CARD_TEXT = {
  'coil-of-razor-wire:String Wire': 'String it across your space or one next to you. The first Corporeal monster to cross it loses 5 movement and takes a die of damage.',
  'rusty-bear-trap:Set Trap': 'Set it on your space or one next to you. The first Corporeal monster to walk in is caught: it can’t move for a turn (a Fae for two).',
  'deadfall-trap:Rig Deadfall': 'Rig it over your space or one next to you. The first Corporeal monster to walk in takes a die of damage and loses its turn.',
  'bonfire:Light Bonfire': 'Light it on your space or one next to you. Every monster that crosses it takes a die of Fire damage, every time.',
  'summoning-circle:Draw the Circle': 'Draw it on your space or one next to you. At the start of the next round a revealed Demon is dragged into it and bound for two turns.',
  'necromancers-grimoire:Bind': 'The monster moves {N} fewer spaces this turn. Needs Arcane D.',
  'pyre-keepers-torch:Bludgeon': 'Deal {N} damage, plus 1.',
  // (designer, 2026-12-04: the plain elemental Bludgeons, the die + 1)
  'silver-tipped-cane:Bludgeon': 'Deal {N} damage, plus 1.',
  'salt-crusted-shovel:Bludgeon': 'Deal {N} damage, plus 1.',
  'salt-lick:Bludgeon': 'Deal {N} damage, plus 1.',
  'rune-staff:Bludgeon': 'Deal {N} damage, plus 1.',
  'gravediggers-shovel:Bludgeon': 'Deal {N} damage, plus 1.',
  'quartz-shard:Pierce': 'Deal {N} damage. On a 2 it snaps.',
  'flare-gun:Illuminate': 'Fire it over a space outdoors within 10: it lights every space within 3 of there, this round and the next. Mid attacks can hit a monster in the light from Long range, if you can see it.',
};
for (const c of EQUIPMENT_CARDS) for (const a of c.abilities) {
  const t = CARD_TEXT[`${c.id}:${a.name}`] ?? SKILL_TEXT[a.name];
  if (t) a.text = t;
}

// Rarity: shown as the colour of the frame around the card (no word on it).
// No rarity given: Common. The play deck (decks.js) weighs rarer cards by the team's grade.
export const RARITIES = {
  common: { label: 'Common', colour: '#f4f2ec' },
  uncommon: { label: 'Uncommon', colour: '#3fc25a' },
  rare: { label: 'Rare', colour: '#3a86ff' },
  epic: { label: 'Epic', colour: '#a259ff' },
  legendary: { label: 'Legendary', colour: '#ff8c1a' },
};
for (const c of EQUIPMENT_CARDS) c.rarity ??= 'common';
export const rarityOf = (card) => RARITIES[card?.rarity] ?? RARITIES.common;

export const EQUIPMENT_BY_ID = Object.fromEntries(EQUIPMENT_CARDS.map((c) => [c.id, c]));
// Kept for anything that still wants just the names.
export const EQUIPMENT_NAMES = EQUIPMENT_CARDS.map((c) => c.name);

// The cost as shown: dice, or Obols (◉, any colour; 🪙 stays for coin flips).
export const OBOL_COST = '◉';
export function costText(a) {
  return a.obols ? `${a.obols} Obol${a.obols === 1 ? '' : 's'}` : '🎲'.repeat(a.dice);
}
