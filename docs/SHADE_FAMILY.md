# The Shade family and its kindred

Designer, 2026-12-27: all of these are wanted, to be worked through one by one. All stars and numbers are drafts until
the balance protocol runs: once, in full, when the whole list is built (designer, 2026-12-27: "at the end of this").

**The shared rule (Shadow-bound):** tougher in the dark, exposed in the light (`shade.js`; the team's own lights are
in `lights.js`). Each one changes *how you set the trap*, not only the numbers.

## Order and status
| # | Monster | Stars | Kind | The trap | Status |
|---|---|---|---|---|---|
| - | Shade | ★ | sibling | Lure it into the light | Built |
| 1 | Gloam | ★★ | cousin | Bring the light to it | Built 2026-12-27 (`gloam.js`), not balanced |
| 2 | Hidebehind | ★★ | kindred, Physical | Corner it in the light from two sides | Built 2026-12-27 (`hidebehind.js`), not balanced |
| 3 | Twin Shades | ★★★ | sibling | Both lit in the same round, or one heals in the dark | Built 2026-12-27 (`twinShades.js`), not balanced |
| 4 | Snuffer | ★★★★ | sibling | It puts out a light near it each turn: have a spare (the Candle can't be put out) | Built 2026-12-27 (`snuffer.js`), not balanced |
| 5 | The Long Dark | ☠ | sibling, the apex | Below | Rules agreed in outline |
| 6 | Umbra | ★★★★★ | cousin | Each light source works on it once a night: ration them | Idea approved |
| 7 | Kage-onna | ★★★ | kindred, Mental | Light a room to force her out of its wall | Idea approved |
| 8 | The Borrowed Shadow | ★★★★ | kindred, Mental | It wears a stolen shadow; hit it in the light to win it back | Idea approved |

The Gloam and the Snuffer come before the Long Dark, which raises them.

## Siblings, cousins, kindred (docs/MONSTER_DESIGN.md §2)
Siblings share all five pieces of evidence, and only the Attack tiers tell them apart, so no two may share a tier row
(★1-2, ★3, ★4-5, ☠). That leaves four sibling places: Shade ★, Twin Shades ★★★, Snuffer ★★★★, the Long Dark ☠. The
**Gloam** (★★, the Shade's row) and the **Umbra** (★★★★★, the Snuffer's row) are therefore **cousins**, one Observation
different. The Hidebehind, Kage-onna and Borrowed Shadow have other Attack types and lairs, so they are standalone
monsters with evidence of their own; "kindred" is only what they have in common in play.
- Family: Spiritual; A Shadow With No Owner, Frost That Won't Melt, Grave Soil Indoors; Uncovered Grave.
- Gloam: *Lights Where No One Walks* for Grave Soil (a dropped flashlight on the path, still on).
- Umbra (draft): *A Burn That Didn't Spread* for Frost (it smells like a struck match).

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
**Evidence (unused as a set; shares 2 at most with anyone):** Physical; A Wall of Missing Posters, Barricade, Empty Room,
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

## The Long Dark (☠), agreed so far
- The town's lights go out a block at a time. Each dark block raises the next of the family: Shades, then a Gloam,
  then a Snuffer; at most three out at once.
- Each living member adds toughness to the Long Dark, even in the light.
- One killed in the dark re-forms the next round; one killed in the light is gone for good.
- **The Substation** (designer, 2026-12-27) switches a block back on, **chosen at random**, once per block. It stands on
  Hawthorn Bend since then (E8-E9), as on the tutorial map. Elderwood Manor and Cape Lament have none yet.
- Still to settle: what counts as a block, how fast they go, where the other maps get their power, and each raised
  member's one trick (this bends "minions have no gimmick", §2.8).
