// Event cards and Mindsets, transcribed from midnight_shift_cards.pdf (pages 1-5).
//
// The category is the word printed sideways on the card's left edge. Text is
// as printed, reworded where the designer clarified it (rules walkthrough,
// round 1). Icons (see KEYWORDS in cards/keywords.js):
//   ⏳ one turn on the clock   🪙 a coin flip   ◉ an Obol (any colour)   ❓ an Investigation space
//   🎲 a die   💥 [P]/[M]/[S] damage of that type (defended as usual)   R[n] radius in spaces
//
// Categories behave differently:
// - Global: affects the whole map and every player until another Global
//   replaces it (only one at a time), or for as long as its text says.
// - Cursed Object: the drawing player reads it, then chooses to use it or not.
// - Hazard: lasting change to a space. Hazards laid by players (traps) only
//   affect monsters; discovered Hazards affect players and monsters.
// ⏳ effects (moving the clock forward or back) do nothing from midnight on:
// the clock stops at midnight.
//
// - Opportunities and Cursed Objects that say "Can": optional; the player
//   chooses after reading.
// - Hazards appear on the space where they were discovered, and only affect
//   that player once they move off it.
// - Survivors (Decision cards, `survivor: true`): townsfolk on the map (rescue.js; designer, 2026-12-04). Live
//   pays the up-front cost for the benefit, and they follow you until they reach the van (a Live); a hit through
//   your defense kills them (a Die). Die leaves them where they are (a Die), for a monster to find after midnight.
// - Mindsets are in the Event deck too: discovered like events, one per
//   investigator, a new one replaces the old.
// - The clock stops at midnight, so cards built on moving it have an
//   `afterMidnight` text that replaces theirs from midnight on (designer's
//   wording, walkthrough round 4). Durations in ⏳ (traps) count rounds and
//   still work after midnight.
// `lasting` marks cards whose effect stays after they resolve. Playing the
// effects comes later; for now a drawn card is shown and logged, and a drawn
// Global becomes the one in effect.
export const EVENT_CATEGORIES = {
  event: { label: 'Event', note: 'Happens at once' },
  decision: { label: 'Decision', note: 'Choose one' },
  cursedObject: { label: 'Cursed Object', note: 'A choice with a price' },
  hazard: { label: 'Hazard', note: 'Changes the map' },
  opportunity: { label: 'Opportunity', note: 'Can be used' },
  global: { label: 'Global', note: 'Affects everyone' },
  mindset: { label: 'Mindset', note: 'Yours until another Mindset replaces it' },
};

const E = (id, name, category, text, extra = {}) => ({ id, name, category, text, ...extra });

// A trap's `element` (designer, 2026-12-03): a trapped monster that uses a teleporting skill leaves the trap,
// unless it is weak to the trap's element (monsterTurn.js trapHolds). Consecrated Ash: Holy. The players' traps
// (Razor Wire, Bear Trap, Deadfall, Bonfire, Summoning Circle) are Equipment now (cards/equipment.js), their element
// the Set skill's kind.
export const EVENT_CARDS = [
  // Page 1
  E('roof-collapse', 'Roof Collapse', 'decision', 'The nearest door becomes blocked. Take 💥 [P] to move to the opposite side this turn.'),
  E('police-patrol', 'Police Patrol', 'event', 'Advance ⏳. If any survivors have Died, advance ⏳⏳.', { afterMidnight: 'The patrol draws the monster: its next move heads for this spot instead of the players. If any survivors have Died, the patrol doesn’t come.' }),
  E('enigmatic-hourglass', 'Enigmatic Hourglass', 'cursedObject', 'Flip 🪙. If heads, turn the clock back ⏳. If tails, lose an Obol at random.', { afterMidnight: 'Flip 🪙. If heads, the monster’s next declared action is cancelled. If tails, lose an Obol at random.' }),
  E('spirit-board', 'Spirit Board', 'cursedObject', 'Reveal an Evidence card and take 💥 [S].'),
  E('fall-through', 'Fall Through', 'event', 'Exhaust a defense 🎲 and investigate twice.'),
  E('bumped-shelf', 'Bumped Shelf', 'decision', 'Choose: Hide (Advance ⏳) / Try to leave (Flip a 🪙, if tails, you are attacked).', { afterMidnight: 'Choose: Hide (the monster can’t target you this round, and your turn ends) / Try to leave (Flip a 🪙, if tails, you are attacked).' }),
  E('ominous-vhs', 'Ominous VHS', 'cursedObject', 'Can expose what 3 ❓ on the map hold (players still go there to draw them), and take 💥 [M] for each Attack exposed.'),
  E('tarot-cards', 'Tarot Cards', 'cursedObject', 'Can experience 3 Event cards (collecting their Obols), then choose an Evidence card to reveal.'),
  E('injured-survivor', 'Injured Survivor', 'decision', 'Too badly hurt to move. Live: pay 3 ◉ Obols to patch them up; expose 2 ❓, and they follow you. Die: leave them.', { survivor: true }),
  // Page 2
  E('haunted-portrait', 'Haunted Portrait', 'cursedObject', 'Can reset all of your injury tiers to 0. If you do, it is shuffled back into the Event deck; whoever draws it again dies instantly.'),
  E('nailed-shut', 'Nailed Shut', 'event', 'All doors in the building are now blocked.', { lasting: true }),
  E('flooded-out', 'Flooded Out', 'hazard', 'Movement cost doubled within R[1], for monsters too. Monsters that float are unaffected; a monster that leaves a Wet Trail moves 1 space further.', { lasting: true }),
  E('flickering-lights', 'Flickering Lights', 'hazard', '💥 [P] ignores lowest defense 🎲 within R[4].', { lasting: true }),
  E('message-cypher', 'Message Cypher', 'opportunity', 'Can advance ⏳⏳ to reveal one evidence card.', { afterMidnight: 'Can spend two of your rolled 🎲 to trigger one of the monster’s weakness effects.' }),
  E('wooden-boards', 'Wooden Boards', 'opportunity', 'Can spend ⏳ to investigate this space again and every other space in this building this turn, ignoring Attacks (their Obols are still collected).', { afterMidnight: 'Can end your turn now to board up the doors: the monster can’t use any door within 3 spaces of here this round.' }),
  E('hidden-passage', 'Hidden Passage', 'event', 'A hole opens in the floor here, and another on an Investigation space within 10 spaces that you choose. For the rest of the game, anyone can travel through for 5 movement (not possible with less). Monsters can’t.', { lasting: true }),
  E('bright-moon', 'Bright Moon', 'global', 'Mental and Physical damage rolls −1 (easier to defend). If the monster is identified as a Beast, Physical damage rolls +2 instead.', { lasting: true }),
  E('strong-winds', 'Strong Winds', 'global', 'Each turn, a player starting outside a building flips 🪙: HEADS, Favorable Wind (double your slotted movement); TAILS, Unfavorable Wind (lose use of one movement slot).', { lasting: true }),
  // Page 3
  E('distant-gunshots', 'Distant Gunshots', 'event', 'For the rest of this turn, the team negates Attack cards.'),
  E('power-outage', 'Power Outage', 'global', 'All lights on the map go out at once, the clocktower light included. Vehicle lights stay on (they have their own power).', { lasting: true }),
  E('distant-screams', 'Distant Screams', 'event', 'All players take 💥 [M], rolled with −2 unless a survivor has Died, and attacks are avoided for the rest of the turn.'),
  E('sinkhole', 'Sinkhole', 'hazard', 'This space costs 5 movement to cross for the rest of the game.', { lasting: true }),
  E('huddled-survivors', 'Huddled Survivors', 'decision', 'Too scared to move. Live: give them 1 Weapon and 1 white 🎲 to defend themselves; investigate twice, and they follow you. Die: leave them.', { survivor: true }),
  E('insane-survivor', 'Insane Survivor', 'decision', 'Raving, and won’t budge. Live: take 💥 [P] calming them; they babble what they saw (reveal an Evidence card) and follow you. Die: leave them.', { survivor: true }),
  E('overgrown-brambles', 'Overgrown Brambles', 'hazard', 'Entering this space ends your movement for the turn. A monster is held up once, tearing them apart as it goes. Health 6: Fire and bladed weapons can cut them down.', { lasting: true }),
  // Page 4
  E('lockdown', 'Lockdown', 'event', 'Every door becomes a locked door until the discovering player’s next turn. If any player touches a Key space (even one already picked up), every door on the map becomes an unlocked door for good, locked and one-way doors included.'),
  E('chalk-scrawled-narrative', 'Chalk-Scrawled Narrative', 'cursedObject', 'Can reveal all evidence cards, but the game skips straight to the end of this player’s turn on the last turn before midnight.', { afterMidnight: 'Can trigger two of the monster’s weakness effects, but this player skips their next turn.' }),
  E('lightning-storm', 'Lightning Storm', 'global', 'If you end your turn outside, flip a coin. On tails, take 💥 [P].', { lasting: true }),
  E('decrepit-truck', 'Decrepit Truck', 'opportunity', 'An old truck appears on the road space nearest this player. Anyone within 1 space can get in on their turn. After everyone’s turn, before the monster’s, you drive it (if you’re aboard) up to 25 road and bridge spaces, one at a time; stop whenever you like. A monster driven into takes 🎲🎲🎲 (added, through its toughness) and is Stunned (it loses its queued actions), and the drive stops. When the drive ends, the truck is wrecked. 1️⃣', { lasting: true }),
  E('consecrated-ash', 'Consecrated Ash', 'hazard', 'Incorporeal and semi-corporeal monsters are stunned for ⏳ when crossing this space. Players reduce spiritual injuries by 1 tier when crossing this space. 1️⃣', { lasting: true, element: 'holy' }),
  E('hiding-spot', 'Hiding Spot', 'opportunity', 'A hiding spot here. Once in the game, anyone on it (you now, or anyone later) can hide: immobile and immune to new attacks for up to ⏳⏳ (injuries stay). Cannot assist teammates. Roll to come out.'),
  // Page 5
  E('peculiar-mirror', 'Peculiar Mirror', 'cursedObject', 'A blue-glowing mirror appears here, its twin on any Investigation space you choose. Anyone can travel between them for no movement (other effects may still apply). Each trip, flip 🪙: if tails, lose an Obol.', { lasting: true }),
  // The survivors' tally (designer, 2026-12-04): cards that read the team's Live and Die choices.
  E('grateful-townsfolk', 'Grateful Townsfolk', 'event', 'Townsfolk you saved bring what they can: take 1 ◉ Obol for each survivor who Lived (up to 3).'),
  E('survivors-guilt', 'Survivor’s Guilt', 'event', 'Take 💥 [M], and 💥 [M] more for each survivor who Died (up to 3 more).'),
  E('survivors-testimony', 'Survivor’s Testimony', 'event', 'If any survivor Lived, they tell what they saw: reveal an Evidence card. If none did, no one is left to tell.'),
  E('town-in-panic', 'Town in Panic', 'global', 'While more survivors have Died than Lived, every Attack Obol hits 1 harder.', { lasting: true }),
  E('trapped-survivor', 'Trapped Survivor', 'decision', 'Pinned under rubble. Live: end your turn now to dig them out; they give you an Equipment card and follow you. Die: leave them.', { survivor: true }),
  E('shaken-nurse', 'Shaken Nurse', 'decision', 'Frozen with fear. Live: give her 2 ◉ Obols to steady her; she patches up everyone within 3 spaces (1 tier of their worst injury) and follows you. Die: leave her.', { survivor: true }),
];

// Mindsets (page 5): a lasting trait for an investigator.
export const MINDSET_CARDS = [
  { id: 'reckless', name: 'Reckless', text: 'Double your attacking damage. Cannot pre-slot defensive 🎲.' },
  { id: 'rushed', name: 'Rushed', text: 'Double your movement. Defensive 🎲 are rounded down to 3.' },
  { id: 'meticulous', name: 'Meticulous', text: 'Able to investigate ❓ spaces twice. Movement 🎲 are rounded down to 4.' },
  { id: 'protective', name: 'Protective', text: 'Your defensive 🎲 can be used on close range allies.' },
  { id: 'curious', name: 'Curious', text: 'Can continue investigating after resolving any event at the cost of a defensive 🎲.' },
  { id: 'mighty', name: 'Mighty', text: 'Double your attacking damage. Weapons 🔗 after a single use.' },
];

export const EVENT_BY_ID = Object.fromEntries(EVENT_CARDS.map((c) => [c.id, c]));
export const MINDSET_BY_ID = Object.fromEntries(MINDSET_CARDS.map((c) => [c.id, c]));
