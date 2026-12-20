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

## An Operation
- **Nights:** 2, 3 or 4 (Proposed; default 3). The first night is always an **Investigation**; at least one later night
  is a **Cleanup**; the others are a coin flip. A Cleanup's monster is named from the start (of the Operation's
  difficulty, one its map can host, not the same as the Cleanup before). Each night is dealt a built-in map and a random
  marker layout (a Cleanup's layout has to have its monster's sites).
- **Difficulty:** the stars, as a single night's. An Investigation's monster is a secret of those stars; a Cleanup is
  `startMode: 'midnight'` with the monster picked (revealed and out from the first turn).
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
| Complete | every night won | in hand + the stars' bonus of every night + **half that bonus again** (Proposed) | the pile of every card found | one a night won (+ those brought to the van) |
| Called off | the player, between nights | in hand + the nights' bonus | the pile | as above |
| Failed | a night lost (or everyone dead) | the nights' bonus only | lost | as above |
| Abandoned | given up mid-night | the nights' bonus only; that night's hunters Demoralized, its deaths don't stand | lost | as above |

- One settlement on the roster for the whole squad (injuries, the fallen, quirks), the Armory pieces home (as after a
  hunt: `settleLoadout`), and **a Home Base day for every night played** (stations, training, Dispatch, the Resting heal)
  with **one** Incursion roll at the end (the base fights it when the squad is back).
- The tally counts every night as a game.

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
1. Lengths 2-4 and the completion bonus (half the nights' bonus) are first guesses.
2. Should a lost Investigation end the Operation, or only a wipe? (Now: any lost night fails it.)
3. Cleanups are not star-rated: a monster rated from 11 PM may play harder or easier from midnight (no evidence, no
   Equipment picked up before it rises; but no clock pressure). `START=midnight` in `tools/playtest.mjs` measures it.
4. The bench: kept (it lets a big squad send a smaller team), or every standing member must hunt or sit in the TOC?
5. Rewards beyond a night-by-night sum (a rarer survivor, a guaranteed rare card) would make Operations worth the risk.
