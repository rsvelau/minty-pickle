# Quirks

Semi-permanent afflictions on one investigator that change how that character has to play (designer, 2026-12-04).
Mostly drawbacks, some with a niche use a creative player can find.

## The system (built: `src/game/cards/quirks.js`)

- **Survivors** come with quirks when first found or earned: 35% exactly one, 10% exactly two, 5% exactly three,
  50% none. They are dealt from the survivor's own seed, on a second generator, so a survivor's name and grades are
  the same as before quirks existed.
- **Death**: every time a character dies and is brought back, by any means, they gain one quirk:
  - the Obolcraft **Resurrect** recipe during a game (`obolcraft.js`): the quirk goes on the game's copy of the
    character (`state.characters`), is logged, and comes home with them at the end of the game (`profile.js`
    finishGame, `roster.js` settleGame). An abandoned game's quirks don't stand, like its deaths;
  - a paid **revival** between games (`roster.js` reviveWithQuirk, `profile.js` decideFallen): the toast names it.
- **At most 3.** A character at 3 gains no more; a new quirk never pushes an old one off. No duplicates, and a quirk
  can name others it can't share a character with (`excludes`).
- Shown on the character mat (Characters screen, Team and Skills sheets) under the stats.
- A character's quirks: `c.quirks = [{ id, from: 'survivor' | 'death', at? }]`.
- **Dormant until review.** Only quirks marked `live` are dealt. None are live yet, so nothing is dealt and the
  game's randomness is untouched (replays and balance results are unchanged). Approve some below and they go live
  as their rules are built.

## The pitch: 40 quirks

Each line: the drawback, then *the niche use*. Grouped by what they touch.

### Movement and position
1. **Restless.** You can't Stay put: if you end your movement with nothing slotted, you move 1 space anyway (your
   choice of direction). *Never stranded on a bad space by a weak roll.*
2. **Heavy-Footed.** Your Speed counts one grade lower. *Paired with Marked or Loud: slow bait that stays near the team's guns.*
3. **Claustrophobic.** Ending your turn indoors costs you a Defense slot. Excludes Agoraphobic. *Indoor-heavy monsters push you to patrol streets, where Objectives often sit.*
4. **Agoraphobic.** Ending your turn outdoors costs you a Defense slot. Excludes Claustrophobic. *You're the natural door-holder and searcher of buildings.*
5. **Sleepwalker.** After the monster's turn, you drift 1 space toward the darkest cell next to you. *A free step every round, if the dark goes your way.*
6. **Creature of Habit.** You must end your turn on a space you haven't ended on this game, if one is in reach.
   *Forces sweeping, which is what hidden markers reward.*

### Dice and Luck
7. **Jinxed.** Your Luck only nudges dice down. *Low requirements, matching pairs, and lowering a die to dodge an over-roll.*
8. **Shaky Hands.** Marksmanship skills read your 6s as 5s. *None: a pure tax on shooters (a candidate for survivor-only).*
9. **Hot-Headed.** At most one die in your Defense slots, but your Fighting skills deal +1. *A brawler who would rather hit first.*
10. **Impatient.** You must roll every white die in your reserve at once. *Big burst turns, and no white dice wasted in the reserve when you fall.*
11. **Doubter.** Resonant dice don't work for you (the yellow + any recipe does nothing). *Your Evidence Obols go to the team's crafts instead.*
12. **Night Owl.** Before midnight you roll one fewer black die; after midnight, one more. *Built for the fight, not the search.*
13. **Gambler.** Once a turn, you must reroll your lowest black die and keep the new roll. *Usually a gain, but it can take the 1 you wanted.*

### Defense and injuries
14. **Glass Jaw.** Your first unblocked Physical hit each game gives two tiers instead of one. *None, but it teaches defense early.*
15. **Old Wound.** You start every game Sprained (Physical tier 1). *Healing it is a sure use for your first red Obol.*
16. **Death Wish.** At Death's Door you roll two dice a turn instead of one, but you start every game Doomed (Spiritual tier 1). *A dangerous last stand.*
17. **Jumpy.** When the monster ends a move within Mid range of you, you move 1 space directly away from it, at once. *A free escape, unless it's into a corner.*
18. **Numb.** Tier 1 injuries have no effect on you, but Obolcraft heals cost you one more Obol. *Shrug off a scratch, struggle with real wounds.*
19. **Bleeder.** At midnight and every 4 rounds after, an unhealed Physical injury of yours worsens by a tier. *None: forces red Obols toward you.*
20. **Lightning Rod.** When the monster picks between investigators at the same distance, it picks you. *A tank: draws attacks off a fragile teammate.*
21. **Thin-Skinned.** Area and Global attacks deal +1 damage to you. *None (a fair price on a strong survivor).*

### Investigating, Obols and Evidence
22. **Butterfingers.** When you take unblocked damage, you drop a random Obol on your space; whoever ends a turn there picks it up. *A way to pass Obols without meeting.*
23. **Squeamish.** Drawing an Attack Obol when you investigate ends your turn. *None.*
24. **Hoarder.** You can't spend the last Obol of a colour you hold, or hand Obols over. *You're the team's bank for the big Resurrect.*
25. **Compulsive.** You must investigate every unused Investigation space you stop on (no "No"). *Never forget a space.*
26. **Skeptic.** You can only turn Evidence with a teammate within Close range. *Keeps the team together through the search.*
27. **Second-Guesser.** When you investigate, draw two Obols: one at random goes back to the bag. *Sees what's still in the bag: the team learns the mix.*
28. **Conspiracy Theorist.** Evidence you turn rules nothing out on the Casebook until another investigator stands where you found it. *None, but it pushes you to search with a partner.*

### Equipment
29. **Clumsy.** The first time each game you use an Equipment skill, roll a die: on a 1 the card is discarded after use. *None.*
30. **Light Traveller.** You carry at most 2 Equipment cards; with 1 or fewer, Speed counts a grade higher. *A runner who hands gear on.*
31. **Sentimental.** Your first Equipment card each game can't be discarded or handed over. *None, unless it's the right card.*
32. **Pacifist.** Your damaging skills deal 2 less; your healing and defensive skills (Bind, Salt Circle, doors) are 1 stronger. *The team's support.*
33. **Technophobe.** You can't build inventions (Blueprints), and Engineering counts as E for you on doors. *Your Engineering Obols and cards go to teammates.*

### The team
34. **Loner.** With a teammate on your space at the end of your turn, you lose a Defense slot; with no one within Mid range, you move 1 further. *The scout.*
35. **Afraid to Be Alone.** Ending your turn with no teammate within Mid range costs you a Defense slot. Excludes Loner. *Keeps someone near the weak.*
36. **Bad Influence.** Your Terrified (Mental tier 2) reaches teammates at Long range, not Mid. *None: heal your mind first.*

### The monster, light and sound
37. **Marked.** For the monster's targeting, you count as one space closer than you are. *A lure to pull it off the Objective.*
38. **Loud.** Monsters that hunt by sound hear you from 2 spaces further. *A decoy.*
39. **Night Eyes.** Starting your turn lit doesn't give you the extra slots; starting it dark does. *A night creature in a night game, until the lamps matter.*
40. **Grave Chill** (death only). Spiritual healing doesn't work on you, but Spiritual attacks deal you 1 less. *Half on the other side already.*

## Questions for the designer
1. **Odds.** Read as exclusive bands (35% one, 10% two, 5% three, so 50% none). Right?
2. **Power Level.** `powerLevel()` has a slot for quirks. Should each quirk lower the score (say −1 to −3 by
   severity)? That would lower Luck and revival cost, and let a quirky survivor be dealt stronger grades.
3. **"Semi-permanent."** Is there a cure (an Obol price between games, a rare Event, a Rite)? Built as permanent
   for now.
4. **Two sources, one pool?** Should death quirks come from their own darker pool (Grave Chill, Death Wish,
   Old Wound...) and survivor quirks from the everyday ones?
5. **Double count.** Brought back in a game by Resurrect, then killed again and revived after it: two quirks.
   Right?
6. **Online play** (on the back burner): the server's results don't carry quirks home yet.
7. **Bots**: approved quirks will need bot rules (`bot.js`) so playtests count them.
