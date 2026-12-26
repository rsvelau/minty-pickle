# Home Base: spec for the build session

**Status: built 2026-12-09 (see `docs/HOME_BASE.md` for what was built, the calibration and what is not yet).** Written with the designer for a build session. "Decided" means the
designer said it; "Proposed" is Claude's draft awaiting a yes; "Open" needs an answer before that part is built.
All numbers are **first drafts**: put them in one data file (`src/game/home/costs.js`) and tune them with the harnesses.

## 1. What it is

Home Base is where the roster lives between missions. It is a small map of **12 station plots**, each holding a station
that characters staff to get benefits. Time passes **one mission at a time**: a "day" is one settled game (win, loss,
abandoned or called off). Nothing runs on a real-world clock. While the team is out, the base can suffer an
**Incursion** (§7), played out by bots.

### Hard rules
- **Home Base is optional input to the pure rules.** With no home (`config.home` absent) every rule behaves exactly as
  today, so all playtests, balance runs and star ratings (rated with the starters, no TOC) are unchanged. Home Base
  effects reach the game only through setup (`newGame` setup, like `toc` and `injuries`).
- **Cooperative: nothing is private.** Everything Home Base knows is public state (bots see it through `publicState`).
- **Online is on the back burner.** Home Base belongs to each player's own profile; each online player uses their own Armory (field gear, `docs/FIELD_GEAR_SPEC.md`); the host's roster still fills the TOC.
- **Existing saves are deleted** (designer). New profile version, no migration. A new campaign starts with the four
  starters, 0 Obols and a level-1 base.

### Assignments: every roster member has exactly one
Mission team · TOC seat · Station slot · Watch (Incursion defender, §7) · Dispatch run · Training · Resting.
Resting characters heal at the Dormitory rate. The Watch and Resting are the default.
- **Decided:** hurt characters can staff stations; **Demoralized characters can staff too** (and keep counting down).
- **Decided (2026-12-09):** **only characters with no assignment (Resting) heal naturally.** Anyone staffing a station,
  in the TOC, training, on Dispatch or on the Watch doesn't heal over time. The Apothecary and Sanctuary still heal
  them for Obols.
- The fallen can't be assigned. Unconscious characters (§7) are Resting until they wake.

## 2. Map and condition (decided 2026-12-09)
The base is **huge**: a **rusted-out old factory**, its stations joined by **elevated catwalks**.
- **Layout:** 3 x 4 = **12 station plots**. Each plot is **4 x 4 board cells**: **two cells are walkable** (still
  cluttered with props you walk around, so they act as cover and slow movement) and **two cells are blocked**, holding the
  station's main props (the shop's lathe, the sanctuary's shrine, the apothecary's still, and so on). Between all the
  plots run **walkways one cell wide**: the catwalks. Staff slots (1-4) stand on a station's walkable cells.
- **Size:** 3 plots wide by 4 deep = 14 x 19 cells with the one-cell walkways between plots, plus an outer ring
  for entrances (build session sets the exact outline). Fixed, pre-authored layout for v1, built with the existing map
  editor in the board format (`src/maps/`); no free placement.
- **Combat consequences (the Incursion plays here):** one-wide catwalks are chokepoints (one body wide, so no
  flanking and no passing a teammate), plots are small clusters of cover, and a factory has lots of doors and
  shutters. The build session should use the existing door and light rules.
- **Catwalks (decided 2026-12-09):** ordinary one-cell corridors drawn raised, with open rails (ranged attacks and sight
  pass over the sides); **no gameplay height for v1**. "We'll see how it plays" before falling or shooting down.
- **Plot reading (confirmed 2026-12-09):** each plot is 4 x 4 cells, two 2 x 2 quarters walkable and cluttered, two blocked.
- **Dormitory (decided 2026-12-09): twice the size of the other stations, 4 x 2 quarters (8 x 4 cells, two plots side by
  side)**, since 40 people end up living there; same rule (half walkable, half blocked bunks). It makes **13 plot-slots
  for the 12 stations**: **Open** (§10).
- **Condition and fortification (decided 2026-12-09; replaces "expansion adds plots"):** at the start the base is a **big,
  vacant, dilapidated factory** and the unupgraded stations are **rusted and derelict too**. Every upgrade makes its
  station **cleaner and better organised** and **fortifies the base, especially the outside perimeter** (boarded
  breaches, then barricades, then walls and gates, then defences). Each station has a look for every level (level 0
  derelict through max), built in the editor from one prop set per level.
  **Decided (2026-12-09):** the Incursion is **chance**, with a few slight ways to lower it (Guard Post, Situation Room
  and the pity timer in §7); its odds are **not tied to station or facility levels**. The **outer fortifications and the
  factory's doors have health** (barricades, gates, doors the raiders must break); upgrades build and strengthen them.
  **Clutter is cosmetic** (no cover or movement rules). A **level 0 station works after a paltry Obol cost to renovate,
  taking effect over the course of a hunt** (it's ready after the next settled game). The Incursion map is assembled
  from the current fortification state.

## 3. Stations
All the plots exist from the start, derelict. A station is **level 0 (derelict, doesn't work) up to max**; the Dormitory and the Armory start at level 1 (a roster of 10 has to live somewhere). Level sets its **slots** (1 to 4, "two steps
in between") and its tier of benefit. Upgrades cost Obols and some need a **minimum grade**: the best grade among the
staffed characters in the station's stat must be at least the stated one before it can be upgraded.

| Station | Stat | Staffed does | Slots |
|---|---|---|---|
| Mechanic Shop | Engineering | §3.1 | 1-4 |
| Sanctuary | Faith | Heals quirks (slowly, for Obols) and Spiritual injuries | 1-4 |
| Apothecary | Alchemy | Heals Physical and Mental injuries; unlocks recipes | 1-4 |
| Library | Arcane | §3.4 | 1-4 |
| Dormitory | none | Roster cap, healing rate (§4) | n/a |
| Armory | none | Stores gear (§5) | capacity levels |
| Guard Post | Fighting / Marksmanship | Incursion defense (§7) | 1-4 |
| Situation Room | Sleuthing | Incursion warning, mission intel | 1-4 |
| Dispatch | Speed | Scavenging runs (§3.5) | 1-4 |
| Training Yard | none | §6 | 1-4 |
| ?? (the altar) | none | Revival (§3.6) | n/a |
| Pawn Shop | none | Sell spare gear for Obols | n/a |

Grades map to numbers for averaging: E0, D1, C2, B3, A4, S5, SS6; **round half up**. (**Proposed.**)

### 3.1 Mechanic Shop (decided by the designer, confirmed)
- Slots 1, 2, 3, 4 (basic shop = 1, professional = 4). A min Engineering grade gates each expansion.
- **Armory quality.** Equipment pulled from the Armory (loadout) rolls +1/+2 by the staffed average (existing
  quality mechanic, `docs/EQUIPMENT_QUALITY.md`). Proposed ladder, mirroring the TOC: B half +1 · A all +1 ·
  S half +1 half +2 · SS all +2. The TOC's Engineering ladder stays for **field** cards (Scouting, Care Packages): the
  shop is "home" cards only. They don't stack on one card.
- **Van seats (TOC).** `seats = min(engineers staffed, seatsForAverage(average))`; B:1, A:2, S:3, SS:4.
  A lone SS engineer gives 1 seat; adding weak engineers lowers the average. Buying a seat costs Obols and is
  **permanent** (`TOC.md` decision 10: seats stay if the staffing later changes). Raise `TOC_MAX` from 3 to 4 and update
  `tocGradesOf`, the New game picker, the bots and the balance baseline (SS teams change).
- The old roster-rank gate for seats (`TOC.md` decisions 5 and 9) is **removed**.
- **Repair.** Broken field gear (cards that "break") is repaired here between missions. Proposed: free at 1 slot, queue
  speed by slots.

### 3.2 Sanctuary
Faith characters. Cures a chosen **quirk** over time (a quirk is removed after N days staffed, Obols per quirk) and
heals **Spiritual** injury tiers for Obols. Level ladder as for the shop (1-4 slots, grade gate). Notes for the build:
curing changes a character's Power (`powerLevel`, quirks carry Power); **Proposed:** cure cost escalates with the quirk
count the character has ever had, so revive-then-cure isn't a cheap loop; the player picks which quirk (helpful quirks
exist).

### 3.3 Apothecary
Alchemy characters. Heals **Physical and Mental** injury tiers for Obols (instant or per day, by level). **Unlocks
in-game recipes**: the Player Mat recipes beyond the basics (`obolcraft.js` RECIPES) are gated by Apothecary level and
staffed average. In-game alchemy stays as is; this only decides which recipes exist in the next hunt.
Since 2026-12-26 its staff also teach the brews they know to the hunters (docs/ALCHEMY.md).

### 3.4 Library
Arcane characters. Researches over days:
- **Spells** unlocked (spell cards become available to the Armory pool).
- **Identify**: field-found items come home **Unidentified** (or Cursed); the Library identifies them (§5).
- **Dossiers**: research a monster before the hunt for a free starting hint (a piece of Evidence). Feeds the planned
  pre-identified-monster mode.
- **Black Dice**: the Arcane TOC benefit "markers known at the start" can be topped up here (Proposed, optional).

### 3.5 Dispatch (Speed)
Send a staffed character on a solo run for N days: a small Obol income or a field item, with a small injury risk by
level. Passive income for the Speed stat that has no other home.

### 3.6 ?? (the altar)
A slumbering Eldritch entity performs **revival**. **Decided:** revival is paid in the after-action report, immediately,
as today (the fallen are decided before anything else; E/D free, C 2, B 4, A 8, S 16, SS 32). The ?? is the
fiction and screen for it. It needs no staff and no levels. **Proposed hook (later):** it can be the one place the
Graveyard is ever revisited, at a punishing cost. Not for v1.

### 3.7 Pawn Shop
Sell spare gear for Obols (price by card rarity and quality). Open: Obols per rarity.

## 4. Dormitory
- Roster cap: **10 → 20 → 30 → 40** (`ROSTER_MAX` becomes `homeRosterMax(home)`; the starters count). At the cap a
  survivor joining still needs someone retired.
- **Natural healing** (**decided**): starts at **1 tier per 2 games** (all three tracks) for characters Resting; each
  level is faster; the top level is **a full heal after one game**, with a very steep price. Proposed ladder:

| Level | Roster | Natural healing |
|---|---|---|
| 1 | 10 | 1 tier / 2 games |
| 2 | 20 | 1 tier / game |
| 3 | 30 | 2 tiers / game |
| 4 | 40 | full heal after 1 game |

- Today's rule (every game sat out heals 1 tier) is replaced. Demoralized still counts down by 1 per game played.

## 5. Armory and field gear
- **The full field gear design is `docs/FIELD_GEAR_SPEC.md`** (pile and pick, identification, Fuse, Trade-up, Scrap, equipping, Incursion grabs). The notes below are the original hook.
- **New system:** equipment found in the field can be **brought home**. **Decided (2026-12-09): gear comes home only after a
  successful hunt (a win).** A loss, a called-off hunt or an abandoned game loses what the team held. Wins bring it
  into the Armory, like held Obols. **The field gear system is the next design session** (what is found, where, how
  Unidentified and Cursed work, the loadout flow); this section is only the hook it plugs into.
- Stored gear keeps its quality (+1/+2) and state (Unidentified/Cursed/Broken). Capacity by Armory level (Proposed 8 /
  16 / 24 / 40; extra cards can be sold).
- **Loadout:** before a mission the player assigns Armory gear to the hunters (and to the Watch). Gear taken is absent
  from the Armory until it comes home. This is the cost of arming the Watch.
- The engine presently draws gear from decks (`decks.js`): the build session must decide how loadout gear enters a
  new game (setup input) and how the hunt's end reports it back (`settleGame`, `pending`).

## 6. Training Yard (decided)
- A character may raise **up to 4 stats**, each by **one rank**, ever. (E→D, D→C, C→B, B→A, A→S, S→SS.)
- It costs **time** (days in the Training Yard, away from missions) and **Obols**, rising steeply with the target rank.
  **SS is excruciating** on both. Proposed first draft:

| Raise to | D | C | B | A | S | SS |
|---|---|---|---|---|---|---|
| Days | 1 | 2 | 3 | 5 | 8 | 15 |
| Obols | 2 | 4 | 10 | 25 | 60 | 200 |

- Slots by level (1-4) = how many can train at once. Training characters are unavailable for missions and don't heal.
- Consequences to carry: training changes the character's Power; starters rated stars unaffected; survivor generation
  and the "slow progression" rule are unchanged. The character mat and the stats shown in play use the trained grade;
  record the trained raises on the character (`trained: { stat: true }`, max 4).
- **Open:** do trainers (a higher grade in that stat in another character) reduce time? Not for v1.

## 7. Incursion
- **When:** after a mission settles, a chance (Proposed): a mostly random chance, nudged up by the last monster's stars and missions since the last Incursion, and nudged down a little by the Guard Post and the Situation Room (never by station levels), with a pity timer. No Incursion in the first N missions (Proposed 3). The Situation Room gives warning (the player may see odds, and at
  high levels, prepare: reassign the Watch before it lands).
- **Who defends:** everyone not on the mission or in the TOC (a TOC seat is in the van, away), **played by bots**,
  injuries included. **Watch** characters start **armed** from the Armory loadout; everyone else starts unarmed and
  sprints to the Armory. The player may spectate ("Following the bots").
- **Raiders (decided 2026-12-09):** a subset of the monsters invented for the investigations: those with **health and
  toughness that can be killed outright, without objectives or gimmicks** (the cards whose objective is plain
  "Kill: wear its health down to 0"; `cards/monsters.js`). They arrive in groups ("multiple enemies"). They go for the
  Armory, grab an item and run for the exit; killing the carrier recovers it (the survivor-escort logic and
  `redMonarch.js` stolen Obols are precedents). Build: tag the eligible monsters (`raider: true`, a short list to
  start), pick the group by the last monster's stars and the defenders' Power, and let the harness prove each group is beatable. Their special
  rules that need markers, evidence or objectives are not used.
- **Unconsciousness (decided):** a defender at Death's Door **falls unconscious** instead of dying. They wake after the
  Incursion (Proposed: carrying their injuries as in any fight). **If the whole base is unconscious** (everyone
  assigned to defend), each of them has a **10% chance to die**. The after-action report offers **revival for
  Obols immediately**, as for normal missions.
- **Outcomes:** Win: loot and Obols. Partial: items stolen, up to a cap. Loss: items stolen, Obols stolen, a station
  **damaged** (offline until repaired for Obols). Open: caps and amounts.
- **Engine:** a new scenario type (no Evidence, no identification), a defender/raider bot goal set in `bot.js`, replays
  must still verify (`verifyReplay`), and a harness `tools/incursion.mjs`.

## 8. Data model (sketch; the build session finalises it)
```
profile.home = {
  version, mapSize: { w, h },
  stations: { shop: { level, staff: [ids] }, sanctuary: ..., apothecary: ..., library: ..., dorm: { level },
              armory: { level }, guard: ..., situation: ..., dispatch: ..., yard: ..., pawn: ... },
  armory: [ { cardId, quality, state, from } ],
  training: [ { id, stat, daysLeft } ], dispatch: [ { id, daysLeft } ],
  heat, sinceIncursion, damaged: [stationIds],
  unlocked: { recipes: [], spells: [] }, tocSeats }
character.assignment = 'mission'|'toc'|'station:<id>'|'watch'|'dispatch'|'training'|'rest'
character.trained = { stat: true }   // at most 4
```
`ROSTER_MAX` and `TOC_MAX` become values derived from `home`. Everything above is deterministic: a day tick is a pure
function `advanceDay(home, roster, rng)` called once per settled game.

## 9. Build order (separate commits, tests first for each)
1. Profile `home` skeleton, new version (saves deleted), roster cap from the Dormitory, assignments and the day tick.
2. Dormitory healing; remove the sit-out heal.
3. Mechanic Shop: staffing, average, TOC seats up to 4 (`TOC_MAX`), tests for `seatsForAverage`.
4. Armory, field gear coming home, loadout, quality ladder, repair.
5. Sanctuary, Apothecary, Library, Dispatch, Pawn Shop, Training Yard (one at a time).
6. Home Base screen (the map and the staffing UI) in the player edition.
7. Incursion: scenario, raiders, bots, outcomes, harness, balance.
8. Docs: README, `docs/CAMPAIGN.md`, `docs/TOC.md` updates (remove the roster-rank gate), balance table.

## 10. Still open (need the designer)
1. ~~Plot count~~ decided: a **3 x 5 grid, two spare derelict plots** (future annexes).
2. ~~Fortification rules~~ decided (§2): chance-based Incursion, fortifications and doors have health, renovation is cheap, clutter is cosmetic.
3. Loss penalties' caps and amounts for the Incursion (§7), and the raider list (the monsters that qualify).
4. **Obol pricing (decided 2026-12-09): the build session calibrates it.** Target: a player should need **10 to 15
   games** to afford the **higher-end** things (the top Dormitory, Mechanic Shop and Training Yard levels, the SS
   raises). Method: first measure the purse per win by team grade with `tools/playtest.mjs` and the star bonuses
   (`STAR_BONUS`), then fit every price in `costs.js` and report a table (games to afford each).
5. Sell prices, Armory capacities and Dispatch rewards, tuned in the same pass.
6. **Next design session: field gear** (found equipment that comes home, win only).
