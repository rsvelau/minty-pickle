# The Shade family and its kindred

Designer, 2026-12-27: all of these are wanted, to be worked through one by one. All stars and numbers are drafts until
the balance protocol runs: once, in full, when the whole list is built (designer, 2026-12-27: "at the end of this").

**The shared rule (Shadow-bound):** tougher in the dark, exposed in the light (`shade.js`; the team's own lights are
in `lights.js`). Each one changes *how you set the trap*, not only the numbers.

**With 4 investigators** (balance, 2026-12-27; health and dice; the specs below give the printed ones): Gloam 30, 2 dice;
Hidebehind 26, 2; Twin Shades 18 each, 2 each; Kage-onna 28, 3; Snuffer 46, 3; Borrowed Shadow 58, 5; Umbra 55, 5. Results:
docs/PLAYTEST.md.

## Order and status
| # | Monster | Stars | Kind | The trap | Status |
|---|---|---|---|---|---|
| - | Shade | ★ | sibling | Lure it into the light | Built |
| 1 | Gloam | ★★ | cousin | Bring the light to it | Built 2026-12-27 (`gloam.js`), first balance pass done |
| 2 | Hidebehind | ★★ | kindred, Physical | Corner it in the light from two sides | Built 2026-12-27 (`hidebehind.js`), first balance pass done |
| 3 | Twin Shades | ★★★ | sibling | Both lit in the same round, or one heals in the dark | Built 2026-12-27 (`twinShades.js`), first balance pass done |
| 4 | Snuffer | ★★★★ | sibling | It puts out a light near it each turn: have a spare (the Candle can't be put out) | Built 2026-12-27 (`snuffer.js`), first balance pass done |
| 5 | The Long Dark | ☠ | sibling, the apex | Below | Built 2026-12-27, first balance pass done |
| 6 | Umbra | ★★★★★ | cousin | Each light source works on it once a night: ration them | Built 2026-12-27, first balance pass done |
| 7 | Kage-onna | ★★★ | kindred, Mental | Light a room to force her out of its wall | Built 2026-12-27 (`kage.js`), first balance pass done |
| 8 | The Borrowed Shadow | ★★★★ | kindred, Mental | It wears a stolen shadow; hit it in the light to win it back | Built 2026-12-27 (`borrowed.js`), first balance pass done |

The Long Dark raises two Shades and lesser kinds of the Gloam and the Snuffer.

## Siblings, cousins, kindred (docs/MONSTER_DESIGN.md §2)
Siblings share all five pieces of evidence, and only the Attack tiers tell them apart, so no two may share a tier row
(★1-2, ★3, ★4-5, ☠). That leaves four sibling places: Shade ★, Twin Shades ★★★, Snuffer ★★★★, the Long Dark ☠. The
**Gloam** (★★, the Shade's row) and the **Umbra** (★★★★★, the Snuffer's row) are therefore **cousins**, one Observation
different. The Hidebehind, Kage-onna and Borrowed Shadow have other Attack types and lairs, so they are standalone
monsters with evidence of their own; "kindred" is only what they have in common in play.
- Family: Spiritual; A Shadow With No Owner, Frost That Won't Melt, Coffin Under the Floorboards; Uncovered Grave.
- Gloam: *Wandering Lights* for the Coffin Under the Floorboards (a dropped flashlight on the path, still on).
- Umbra: *Scorched Room* for Frost (burns along the walls; until 2027-01-01 *A Burn That Didn't Spread*).

## The Gloam (★★, Spiritual, a Kill)
**In a line:** it stands in the dark, reaches into your light and pulls you out of it.

16 health, toughness 3 (5 in the dark, 0 in the light), 1 die, weak to Fire and Holy. Semi-Corporeal, Spirit.
- **Never stops in the light:** it always ends its move on a dark space. Lit where it stands, it is exposed until its
  own turn, then slips to the nearest dark space. (The spec said it never steps on a lit space. On every map the dark
  lies in 27 to 37 pockets, 31 to 44 spaces at most, so it would never have left the one it rose in: it crosses light
  but doesn't stop there. A trap, Bind or the torch that cuts its walk short leaves it in the light.)
- **Grabs the empty-handed** (designer, 2026-12-27): with the choice, Long Arms takes someone who isn't holding a light
  (torch, candle, skull lantern). A light in hand goes with whoever is dragged, and may light the Gloam up.
- **Hungry:** its reach starts at 2. Each turn it can reach no one, its reach grows by 1 (up to 5). Striking someone
  sets it back to 2.

| Roll | Ability | |
|---|---|---|
| 1-3 | **Long Arms** | Slink (6) until someone is within its reach and in sight, Attack (4), and drag them 2 spaces towards it if any damage gets through |
| 4-5 | **Close the Dark** | Everyone on a dark space within its reach: Attack (3), and they are Held until they stand in light or a teammate is beside them |
| 6 | **Unfurl** | Slink (6), and its reach grows by 1. No attack |

**Loopholes closed:** camping under a streetlight (Hungry). A team with no light card can still beat it in the dark at
toughness 5, or with Fire or Holy, the hard way.
**What to watch:** whether the drag matters once people walk back; whether bots learn to light it, then strike.

## The Hidebehind (★★, Physical, a Kill)
**The legend:** the lumberjacks' beast that is always behind you. However fast you turn, it is behind something. Men
who go out alone don't come back; it can't bear the smell of drink.
**In a line:** you can't get it into the open alone.

20 health, toughness 4 (6 hidden, 1 exposed), 1 die, weak to Fire. Corporeal, Beast.
- **Always Behind Something:** it is exposed only on a **lit** space with investigators on **two opposite sides** of it,
  both within Mid range. Any light will do, a streetlight too. Otherwise it is hidden.
- **Its Mark:** when it rises it marks the investigator farthest from the others, and hunts only them. It changes its
  mark only when they are down, or when someone else ends the round more alone.

| Roll | Ability | |
|---|---|---|
| 1-3 | **At Your Back** | Pursue (8) to the space beside its mark that is farthest from their teammates, Attack (5) |
| 4-5 | **Drag Off** | Pursue (6), Attack (3), and carry them 3 spaces away from the team if any damage gets through |
| 6 | **Not There** | Retreat (6) to a dark space or indoors, out of everyone's sight if it can |

**Whiskey (a bar item, one in the game):** drink it and it can't choose you as its mark for 2 rounds, but you lose 1
die on your next roll. (Built: this round and the next; no die to drink; it lets go of you if you are its mark.)
**Evidence (unused as a set; shares 2 at most with anyone):** Physical; A Wall of Missing Posters, Barricaded From Inside,
Bones Picked Clean; Hidden Cavern.
**Loopholes closed:** the whole team in one huddle still has a mark, and a huddle has no opposite sides, so to expose
it someone must step out.

## The Twin Shades (★★★, Spiritual, a Kill)
**In a line:** two shadows of one owner: light both, and finish both.

Two bodies, 10 health each, toughness 2 (4 in the dark, 0 in the light), 1 die each, weak to Fire and Holy.
- **Lit together:** as each round ends, a hurt twin in the dark heals 3, unless both were lit at some point that round.
- **One soul:** a twin that falls comes back beside the other at half health 2 rounds later, unless the other falls
  first (designer, 2026-12-27: two rounds). Two whole rounds after the one it fell in, with the weakness hits it had.

| Roll | Ability | |
|---|---|---|
| 1-3 | **Rush** | Pursue (6), even into the light, Attack (5) |
| 4-5 | **Trade Places** | The twins swap spaces, then each attacks everyone beside it (3). Salt light on either stops the swap |
| 6 | **Part Ways** | Both run up to 6 for dark spaces, as far from each other as they can get. No attack |

**What to watch:** whether splitting the team beats chasing one; someone beside both twins takes both blows.

## The Snuffer (★★★★, Spiritual, a Kill)
**In a line:** a light lasts for one round of blows, then its fingers find it.

26 health, toughness 4 (6 in the dark, 0 in the light), 2 dice, weak to Fire and Holy.
- **Snuff:** as its turn starts it puts out one light within 4 spaces, through walls too: one in a hand first, then one
  the team has set down, thrown or fired, then a street lamp, path lantern or gaslight (the nearest). Never the Candle.
  Not a room's own light, nor the van's headlights. In a trap it still can; stunned, hoisted or interrupted it can't.
- **The lamps stay out all night** (designer, 2026-12-27). Beside the Substation, on your turn, no die: throw the breaker
  and they all come back, once a night. Elderwood Manor and Cape Lament have no Substation: there they stay out.

| Roll | Ability | |
|---|---|---|
| 1-2 | **Pinch Out** | Pursue (6), Attack (6), or 8 if it put out a light this turn |
| 3-4 | **Breath of Soot** | Everyone in sight on a dark space within 3: Attack (4) |
| 5-6 | **Draw the Dark** | Puts out another light, then moves up to 4 to the dark space nearest you. No attack |

**What to watch:** a map with no lamps left (21 on Hawthorn Bend, 14 on Elderwood Manor, 10 on Cape Lament).

## The Umbra (★★★★★, Spiritual, a Kill)
**In a line:** it learns your lights, so you have to ration them.

30 health, toughness 5 (7 in the dark, 0 in a light new to it), 3 dice, weak to Fire and Holy.
- **Used to the Light:** the first time each kind of light falls on it, that light exposes it for one round. After that it
  only takes the dark's +2 away (toughness 5), all night. One light per card: a second torch is the same torch; the
  Flashlight's two skills are one, and the Flare Gun's. All the town's own lights together are one.
- **One round:** caught on the team's turns, until that round ends. Caught as it moves (it stops under a street lamp),
  through the whole of the next round, so the team always gets turns at it.

| Roll | Ability | |
|---|---|---|
| 1-2 | **Eclipse** | Pursue (6), Attack (7) |
| 3-4 | **Swallow the Light** | Everyone within 2: Attack (4), or 6 for someone holding up a light it has been caught in |
| 5-6 | **Lengthen** | Teleports to the dark space nearest whoever is most alone, Attack (5) |

**What to watch:** how many light cards a team really has by midnight; whether the town's one round is wasted early.

## The Long Dark (☠, Spiritual, a Kill)
**In a line:** the town's lights go out quarter by quarter, and the family comes out of the dark.

40 health, toughness 4 (6 in the dark, 0 in the light), 3 dice, weak to Fire and Holy.
- **Behind its family** (designer, 2026-12-27, after the first balance run): while any of them is out, or due to re-form,
  nothing can hurt it, traps, fire and brews included. (It was +1 toughness each: S teams won 90% whatever its numbers.)
- **Lights Out:** the map is four quarters. One goes dark as it rises, another each round after, rooms
  and all (not the van's headlights). By lot, and the next one always shows.
- **Its family:** each time, the next in line rises in the dark quarter, 4 spaces off or more if it can: a Shade, a Shade,
  a **Lesser Gloam** (8 health; only the reach, no dragging or holding), a **Lesser Snuffer** (12 health; only the
  snuffing, no soot). One die each (designer, 2026-12-27: one trick each). At most three out at once: the next waits.
- **Light makes kills stick:** killed in the light, one is gone for good. In the dark, it re-forms as the round ends,
  once each (without that, a team with no lights killed the same Shades for ever).
- **The Substation** (designer, 2026-12-27): the breaker, once a round, no die, brings back a dark quarter **by lot**, each
  once. It can go dark again, and then stays dark; no more of the family come for that.
- When it falls, its family goes with it and the lights come back.

| Roll | Ability | |
|---|---|---|
| 1-2 | **Nightfall** | Pursue (6), Attack (6), +1 for each dark quarter |
| 3-4 | **No Stars** | Everyone on a dark space, anywhere: Attack (3) |
| 5-6 | **Call Them Home** | Each of its family moves up to 4 toward its nearest investigator. No attack |

**What to watch:** three No Stars in one roll; the night's length.
**Substations** (designer, 2026-12-27): Hawthorn Bend E8-E9, Elderwood Manor I15-J15, Cape Lament O14-P14. The breaker is
thrown from outside, never through the wall of the shop next door.

## Kage-onna (★★★, Mental, a Kill)
**The legend:** Japan's shadow woman, seen on a paper screen by moonlight, in a house where no one is standing.
**In a line:** you can't touch her until someone lights the room she is in.

18 health, 1 die, weak to Fire and Holy. A Doorway That Repeats (designer, 2026-12-30: not A Hollow Body, she leaves none),
Mirrors Turned to the Wall, Barricaded From Inside; Lightless Room. (A Shadow With No Owner would suit her best, but 7 sets hold it, and she'd share 4 of 5 with the Shadow People.)
- **In the Wall:** a shadow on a building's wall. Nothing can be aimed at her.
- **Forced out:** one of the team's own lights on any space inside her building brings her out beside it. So do two
  investigators inside it as a round ends (designer, 2026-12-27: for a team with no light card). The house's own lamps
  don't. Toughness 1 until her next turn.
- **Her turn:** back into the wall, then she acts. A light still burning in there has her out again at once. Held (a trap,
  a pin, the Salt Lamp) she can't go back: toughness 4, and she acts from outside.

| Roll | Ability | |
|---|---|---|
| 1-3 | **Paper Screen** | Everyone inside her building, or beside it: Attack (4) |
| 4-5 | **Through the Wall** | To the building nearest an investigator (one without the team's light in it, if there is one), and one person inside: Attack (3) |
| 6 | **Beckon** | The nearest investigator walks up to 3 spaces toward her building |

**What to watch:** a light that burns 2 rounds, or a torch relit every turn, has her out every round; whether the two
inside pay enough for it.

## The Borrowed Shadow (★★★★, Mental, a Kill)
**The legend:** Andersen's tale of a shadow that comes home a gentleman, and takes its owner's place.
**In a line:** it fights you with your own best weapon until you win your shadow back.

24 health, toughness 4 (6 in the dark, 0 in the light), 2 dice, weak to Silver and Holy. A Doorway That Repeats, Mirrors
Turned to the Wall, Wandering Lights; Impossible Labyrinth.
- **A Stolen Shadow:** one at a time. Light does nothing for its owner: no Defense, no movement, no candle, no road flare.
- **Winning it back:** a blow that gets through while it stands in the light.

| Roll | Ability | |
|---|---|---|
| 1-2 | **Step Into Your Place** | Pursue (6), Attack (4): through Defense, it steals their shadow |
| 3-4 | **Your Own Hand** | The shadow strikes its owner's nearest teammate with the owner's best attack that reaches them, 8 at most (designer, 2026-12-27). Holding none: Pursue (6), Attack (5) |
| 5-6 | **Trade Places** | It swaps spaces with the owner. Holding none: Retreat (6) into the dark |

Your Own Hand is measured from where the owner stands, at that attack's own range, so keeping away from them is the answer
to a melee weapon. An attack that deals dice is rolled by the monster; a gun that needs reloading can't be copied.
**What to watch:** how often it finds no one in reach.
