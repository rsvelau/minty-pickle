# Operations (first version, 2026-12-20)

The designer's brief (2026-12-20): *An operation is a campaign of multiple investigations and "Cleanups" (simple
battles where the monster is already known and it's already midnight). During operations, characters keep their items
from mission to mission, but also keep their injuries. If there is an active TOC, the player is prompted to pick who
investigates/fights every night and who is on TOC duty. You leave for single investigations as well as operations from
the van at home base. Existing player profiles go back to home base and choose their missions from there, rather than
from the main menu, the exception being new profiles with the tutorial.*

Code: `src/game/operation.js` (pure rules), `src/app/gameShell.js` (the van, the setup, the nightly briefing, the end
screens), `rules.js` `setup.carry` (what the hunters hold, in their hands again), tests in `tests/operation.test.js`.

## Missions leave from the van
- The title screen has no **New game** any more, except for a new profile that is still offered the tutorial (its New
  game opens the tutorial offer; Skip goes to Home Base). Everyone else goes to **Home Base** and taps the van (or the
  bar's **Missions ›**): **Investigation** (one night, the old New game screen) or **Operation**.
- The end of a single night has no "Play another round" any more: **Back to the base ›**.
- While an Operation is under way the van is out with its squad: the van, the bar's button and the title's **Continue
  the Operation** all open its briefing. No single Investigation can start meanwhile.

## The ladder (designer, 2026-12-20, second brief)
*More transparency in the composition of operations. Only one operation available at the start, tuned for the starter
team, then a series of 4 operations of increasing length and difficulty. The first completion of an operation gives a
new survivor with a marginally higher power level than the operation was tuned for; the final operation of a series
gives a survivor a grade higher than the series was tuned for. Repeat up to S rank. A character can only go on solo
missions to fight star levels unlocked via the operations progression.*

- **Designed, not dealt** (`src/game/cards/operations.js`): every Operation lists its nights before it's picked:
  Investigation ★… (a secret monster of those stars) or Cleanup: the <monster> (out at midnight), and the map.
- **First Shift** (tuned for the four starters) is the only one open at first. Finishing it opens the **D series**;
  each series is **4 Operations, 2 to 5 nights**, opened one after another; a series' last one opens the next series
  (C, B, A, S). Tuned for teams with every stat at the series' grade (no TOC), toward a falling curve: about 85%
  of runs complete the first, 70% the second, 55% the third, 40% the last (the starter one about 90%). Each series
  opens the next star of solo Investigations, so its Investigations are of its own stars; A and S end on a star above.
- **Rewards, the first completion only:** a survivor of the series' grade with Power 2-3 above the grade's mark (8 a
  grade: D 10-11, C 18-19, B 26-27, A 34-35, S 42-43); from a series' **last** Operation instead, a survivor a grade
  up (C 16-18 … SS 48-50). The rest of an Operation's rewards (Obols, the pile) come every time. No survivor is dealt
  for a night won any more (only those brought to the van, rescue.js).
- **Solo Investigations** (the van's Investigation) are open only to the stars the ladder has opened, for the whole
  profile: none until First Shift is done; then ★; finishing the D series opens ★★, C ★★★, B ★★★★, A ★★★★★, S ☠.
  "Any" draws among the open stars. (Dev edition: the Operations screen has an "unlock everything" button.)
- `node tools/operation.mjs <runs> [ids | series | all] [grade]` plays whole Operations through the real code.

## The collection (same brief)
All cards are hidden in Extras → Card viewer until the team has met them (`src/game/collection.js`, `profile.seen`):
a monster once identified (named right, worked out from the evidence, out at midnight; a Cleanup's from the start) or
met on the board (summoned, a raider at Home Base); Equipment once drawn, offered or held (the Armory's pieces count);
Events and Mindsets once drawn; evidence once found; Alchemy recipes once the Apothecary has them. Hidden cards show as
face-down tiles; each tab counts met / all. Recorded at every autosave and at a game's end (the tutorial too). The dev
edition can show everything.

## An Operation
- A Cleanup is `startMode: 'midnight'` with the monster picked (revealed and out from the first turn); its night is
  dealt a random marker layout that has the monster's sites. An Investigation's monster is a secret of its stars.
- **The squad:** chosen at the start, up to 4 + the van's TOC seats. Each takes their Armory piece for the whole
  Operation. Characters on an Operation are away (Home Base `assignmentOf` → `'mission'`), between nights too.
- **Every night**, if the van has TOC seats, the briefing asks who goes **Out** (1-4), who sits in the **TOC** (up to
  the seats) and who stays in the **Van** (benched, no help, no healing). Without seats, the whole squad goes out.
  Last night's split is the default.
- **Carried from night to night:** injuries (no healing at all on an Operation), the Equipment cards and Obols in hand
  (`setup.carry`; once-a-night marks such as spent skills, an empty magazine or a half-built invention are reset: they
  reload in the van; a piece the Gremlin jammed is lost), quirks gained. The dead stay dead until the end: they come
  home with the squad and wait on revival in the after-action.
- **Between nights:** an end screen (*On to the next night ›*), then the briefing. The player can **Call it off**
  there and bring everyone home.

## The end
| Outcome | When | Obols | Equipment found | Survivors |
|---|---|---|---|---|
| Complete | every night won | in hand + the stars' bonus of every night + **half that bonus again** (Proposed) | the pile of every card found: keep 2 a night, +1 (5 / 7 / 9 / 11), one a night by name | the ladder's reward (first time) + those brought to the van |
| Called off | the player, between nights | in hand + the nights' bonus | the pile: keep 2 a night won | those brought to the van |
| Failed | a night lost (or everyone dead) | the nights' bonus only | lost | as above |
| Abandoned | given up mid-night | the nights' bonus only; that night's hunters Demoralized, its deaths don't stand | lost | as above |

- One settlement on the roster for the whole squad (injuries, the fallen, quirks), the Armory pieces home (as after a
  hunt: `settleLoadout`), and **a Home Base day for every night played** (stations, training, Dispatch, the Resting heal)
  with **one** Incursion roll at the end (the base fights it when the squad is back).
- The tally counts every night as a game.

## The ladder measured (2026-12-20)
`node tools/operation.mjs 20 <ids>`: expert bots, 4 players, every stat at the series' grade, no TOC, 20 runs an
Operation (a row moves about ±11 points by chance). Dead / tiers: average dead and injury tiers carried home on the
runs that completed.

| Series | Op 1 | Op 2 | Op 3 | Op 4 |
|---|---|---|---|---|
| Starter (4 starters) | First Shift 100% (0.6 / 6.3) | | | |
| D | Night Patrol 85% (0.4 / 7.3) | Lights Out 70% (0.6 / 8.8) | The Long Weekend 55% (1.1 / 10.3) | Hawthorn Week 40% (0.4 / 10.3) |
| C | Second Opinion 80% (1.0 / 8.6) | Fog Bank 80% (1.1 / 9.1) | Cold Case 50% (1.1 / 9.1) | The Drowned Week 35% (1.3 / 12.1) |
| B | Escalation 90% (0.3 / 5.9) | Three Bells 70% (1.3 / 10.1) | Saints and Sinners 50% (1.3 / 12.6) | The Hollow Week 30% (1.0 / 11.8) |
| A | Red Sky 90% (0.3 / 6.1) | Undertow 80% (1.1 / 10.0) | The Quiet Parish 65% (0.9 / 10.8) | The Black Week 45% (0.0 / 8.7) |
| S | Apex 85% (0.0 / 2.5) | Crown of Thorns 60% (0.0 / 2.8) | The Last Lantern 65% (0.2 / 4.8) | Midnight Shift 65% (0.7 / 8.0) |

How it was shaped: the wounds pile up, so length alone makes a series harder; the Cleanups are the monsters that hold
up from midnight at each grade (below). Walls found and taken out: the Erlking from midnight (wipes S teams), Elderwood
Manor's ★★ (most C-series losses in the first draft), the Poltergeist after a night of wounds (A: 15 of 20 lost on
it), the Shambler on night 4 of five for A (12 of 20). Every Operation is on Hawthorn Bend for now.

**Measured again, 2026-12-27** (20 runs each, same tool): the monsters made harder that day pulled the top of the ladder down.
"Before" has all but the last four (Poltergeist, White Lady, Adze, Shambler), "after" has those too.

| Operation | 2026-12-20 | Before | After | Lost most on (after) |
|---|---|---|---|---|
| The Black Week (a4) | 45% | 25% | 20% | night 2, the Shambler: 13 of 16 losses |
| Crown of Thorns (s2) | 60% | 25% | 10% | night 3, the Shambler: 11 of 18 |
| The Last Lantern (s3) | 65% | 20% | 20% | night 2, the Shambler: 11 of 16 |
| Midnight Shift (s4) | 65% | 40% | 30% | night 2, the Lesser Rakshasa: 5 of 14 |

The other Operations were not run again. Not retuned: for the designer.

## Cleanups measured (2026-12-20)
Expert bots, 4 players, 10 games a monster, `START=midnight` (Scouting still happens; no gear carried in):

| Team vs | From 11 PM | Cleanup (from midnight) |
|---|---|---|
| all-D vs the ten 1★ | 89% | **48%** (Lantern Man, Kappa, Gremlin 0/10) |
| all-C vs the eleven 2★ | 82% | **9%** (7 of 11 at 0/10) |

Nearly every loss is a wipe: without the hour of markers before midnight the team meets the monster with only its
Scouting cards. In an Operation the squad brings what it found on earlier nights, which softens this, but a Cleanup at
the Operation's stars is far harder than the stars say. Levers to test (not built): a Cleanup draws a monster one star
lower; each hunter draws 1-2 Equipment cards at a Cleanup's start; Cleanups only from the monsters that hold up from
midnight; a Cleanup-specific star rating.

## Open (for the designer)
1. Solo stars are opened for the whole profile, not per character (the brief said "a character"): per character
   would lock new survivors out of the stars their grade suits. Say if it should be per character.
2. Inside a series the Operations open one after another; the series' last opens the next series.
3. Settled (designer, 2026-12-21): no survivor for a won night or hunt, in or out of an Operation; only in-game rescues and the ladder.
4. The last Operation of a series gives only the grade-higher survivor, not both.
5. Existing profiles start at First Shift too: solo Investigations are shut until it is done.
6. ★★★★★ Investigations are always the Adze (the only 5★ monster), so the S series' cases are all the Adze.
7. Should a lost night end the Operation, or only a wipe? (Now: any lost night fails it.) The completion bonus
   (half the nights' bonus again) and the bench (staying in the van) are still first guesses.
