# Home Base and field gear: what was built (2026-12-09)

Built from `docs/HOME_BASE_SPEC.md` and `docs/FIELD_GEAR_SPEC.md`. Code: `src/game/home/` (`costs.js` every number,
`base.js` stations and the day tick, `gear.js` field gear, `incursion.js` the raids, `factory.js` the board, `raid.js`
the fight on it), `src/game/profile.js` (the settlement), `src/play/homeBoard.js` (the 3D board: figures, taps, the
raid's HUD), `src/play/homeBase.js` (the stations' sheets), `src/render/factoryProps.js` (each station's bay by level), engine hooks in `rules.js` (`setup.home`: the loadout, the found-card
record, curses) and `obolcraft.js` (`config.recipes`). Tests: `tests/homeBase.test.js`, `tests/fieldGear.test.js`, `tests/homeRaid.test.js`.
Without a home in a game's setup every rule is as before: playtests, balance runs and stars are unchanged.

## What a player has now
- **Profile version 2.** Older profiles, their saves and the pre-profile roster are deleted on start (no migration). A new
  campaign: the four starters, 0 Obols, 0 Scrap, a derelict factory with the Dormitory, Armory, Pawn Shop and the altar working.
- **The factory board (designer, 2026-12-09: "players literally return here after missions as well as fight here during
  incursions; tap on stations to access their services").** A 15 x 21 board (`factory.js`): a walled factory floor with
  the 3 x 5 station plots (each a 3 x 2 bay with a strip of floor in front; the Dormitory 7 wide; two spare plots as
  collapsed bays), aisles between them, the yard outside, four gates (north, west, east, and the loading gate south where
  the van parks). The outer walls stand 6 m; **inner walls** (designer, 2026-12-09) make each plot a room, walled
  3.5 m on its west and east sides, with a door onto the aisle at its floor strip (the bottom row also walled along
  the aisle, a door in the middle); people and raiders go through the doors (`innerWallBetween`, `stepOpen`). The
  doors are factory doors (designer: "wider, so they read as factory doors"): 4.2 m roll-up openings inside, 5 m gates
  in the outer wall, the shutter rolled up under the lintel, hazard-striped jambs.
- **Light** (designer, 2026-12-09: "spotty and uneven inside, light and dark bonuses; the first factory very dark, the
  top one consistently lit"; `factory.js lightSources / factoryLight`). Each working station lights the floor in front of
  it (wider a level: 1 a dim bulb, 4 a bright work light; walls stop it); the ceiling lamps come back on as the factory
  is done up (progress = station levels over top levels, squared: none at the start, most near the top), in a fixed
  scattered order. A station at its top level lights its whole floor strip. **The top keeps its dark** (designer,
  2026-12-10, replacing "consistently lit": "enough dark spread out in clumps around the facility, for monster effects
  that rely on dark areas; the stations all lit, most of the halls between them dark"): with every station at its top
  level all 40 station-floor squares are lit and 54 of the 89 hall squares dark, in clumps down the aisles between the
  station doors, in the corners and on the rubble plots. A new campaign: 9 station-floor squares lit, no hall; every
  station at level 1: 20 and 2; level 2: 23 and 6; level 3: 40 and 18. **In a raid** (`raid.js RAID_LIGHT`, the hunt's rule: lit is
  where you stand right now): a defender on a lit square gets +2 Defense against a raider's blow and +1 square that
  round; a raider in the dark is hard to hit (−1 from each blow). The bot defenders prefer lit squares to fight and
  guard from. Raids saved before this have no light (no bonuses). **The Shade's Shadow-bound** holds on the factory
  floor too (`raid.js raiderToughness`, 2026-12-10): on a lit square it has no toughness, on a dark one 2 more (4,
  and the dark's −1 on top). The bot defenders, with more than one raider in reach, hit the one easiest to hurt where
  it stands. Its Slip Through Shadows and Fade aren't played in raids (no raider plays its abilities there). Six Shades
  against four D defenders (200 raids a row): a level-1 base 97% won, 0.91 knocked out a raid (6 Goblins: 98.5%,
  0.50); a top-level base (dark halls, 2026-12-10): 99.5%, 1.00 knocked out (6 Goblins: 100%, 0.47; when the top
  was lit all over, nobody was knocked out by either).
- People at home are drawn 1.7x life size (a square is 7 m: at the full view a 1.8 m person was a speck). The bar says
  who's out on a hunt still under way (they aren't at the base), with a button to carry it on. The bays'
  back walls are 4 m, low enough not to hide whoever stands in front of the next bay. Each bay is drawn by its station's level (`factoryProps.js`): a rusted half-fallen ruin at 0 (caution
  tape), then the shell, a lamp a level, the name board lit from 2, more props a level (the shop's car on the lift, the
  Library's shelves, the Dormitory's bunks: 2 + 2 a level...), a glow at 4; a damaged station smokes. Name tags float
  over each bay with its level pips and staff. Everyone at home starts at their post (staff at their station, the Watch at
  the gates, the rest by the Dormitory) and then **lives there** (designer, 2026-12-09: "pace, wander, and stop to think,
  tinker, sleep"; second pass: "walking speed, pause at stations, cover more of the facility"; `idle.js`, played by
  `homeBoard.js`): the unassigned walk at 1.4 m/s (5 s a square) on tours of two or three stations, 4-8 s at each
  (looking the bay over, thinking, or lending a hand), or to the quietest far corner; they also pace, stop to think (a
  "?" over them), tinker at a working station's bench (the Use motion, sparks), or lie down on a bedroll by the
  Dormitory's bunks (z's drifting up, the name faded). They pass each other but don't stop on the same square. Staff
  tinker and think at their station; the Watch paces and looks round by their gate. Purely for show (not saved); drawn
  at the idle frame rate. The walk itself is the rig's clip (the designer will redo it in Blender). **Tap a station** for its sheet (upgrade, staff, its actions: the same panels as
  before); the bar on top has the Roster, the Armory, the Log, **Next hunt ›** (or tap the van) and the title.
  **After every hunt** the after-action ends with **Back to the base ›**, onto this board; title → Home Base too. The
  stations are also in the map editor's tile menu ("Home Base factory").
- **Stations:** renovate (3 Obols, working after the next settled game), upgrade to 2 / 3 / 4 (Obols, and the best staffed
  grade C / B / A), staff 1 to 4 per level. The staffed average rounds half up (E0 ... SS6).
- **Assignments:** Resting (default), the Watch, a station, Training; the hunt and the TOC take characters off their post.
  Only the Resting heal on their own, at the Dormitory's rate (1 tier / 2 games, 1 / game, 2 / game, full).
- **Mechanic Shop:** TOC seats bought (min(engineers, B1 A2 S3 SS4)), kept for good; `TOC_MAX` is 4; the roster-rank
  gate is gone. Loadout +1/+2 ladder; Fuse; repairs (one per level a game).
- **Sanctuary / Apothecary:** injury tiers for Obols (next game at levels 1-2, at once at 3-4); quirk cures (6, 12, 24...
  Obols by quirks ever had; 4 / 3 / 2 / 1 games); curses lifted. The Apothecary unlocks the hunt's recipes (the Equipment
  card at level 1, Resurrect at level 3 with a B Alchemy average).
- **Library:** identification by clearance (Uncommon D, Rare C, Legendary B, +1 grade per quality step), one card a
  staffed slot each game. **Dispatch:** runners out for 2-3 games, back with Obols (+ their Speed), Scrap, sometimes a card,
  sometimes hurt. **Training Yard:** 4 stats, one rank each, ever (the spec's days and Obols). **Pawn Shop:** sell, trade up,
  Scrap to Obols. **The altar:** the after-action revival, as before.
- **Field gear:** a won hunt's pile (every Equipment card gained, broken or spent ones too; not the loadout) is dealt face
  down; pick 2 (an Operation: 2 a night won, +1 for finishing it), the first (one a night) a card the team still carried, by name, the rest blind (Situation Room peeks, Dispatch S/SS extra picks, Library A+ one rescue); the rest flip and are gone.
  Cursed cards (8% of Uncommon+): +1 free, always Unidentified, a quirk while carried. Stacks, capacity 12 / 20 / 32 / 48,
  Salvage, Fuse, Trade-up, Repair, Sell, the Collection book's milestones. One piece per character; auto-equip; presets
  (in the rules; the screen has auto-equip). The loadout comes home Broken after a wipe, 50% for a hunter who died, or if it
  broke in play.
- **Incursion:** after each settled game from the 4th: 10% + 2% a star + 3% a mission since the last, minus the Guard Post
  and Situation Room (never station levels), 4% to 60%, certain after 8. Raiders: the plain-Kill monsters (`raider: true`:
  Werewolf, Malformed Werewolf, Skinwalker, Wendigo, Ushi-Oni, Redcap, Goblin), as many as the defenders' damage can handle
  in a few rounds. **Fought on the factory board** (`raid.js`): after the hunt the raid waits at the base (saved with
  the profile; the report says so, and the bar shows "Raiders at the gates! Defend the base"). Raiders come from outside
  the north, west and east gates; each batters a gate (the gates share the perimeter's health), crosses the floor to
  the Armory, breaks its door, grabs the best piece and runs for the nearest way out. Your turn: tap a defender (blue
  base), then a green square to move (Speed: D 2, C/B 3, A/S 4, SS 5 squares) or a red-ringed raider to hit (any of the
  eight squares round; through a gate from beside it). The unarmed arm at the Armory's door (their own piece, else one
  from the Armory); the Watch and the Guard Post start armed. A hit: 2d6 + Fighting or Marksmanship + the weapon − the
  raider's toughness, off its health; a raider's blow (its dice, 4 + dice or more) wounds a tier; at Death's Door a
  defender falls unconscious. Buttons: Arm, Hold / Done, **Auto round** (the bots play your defenders this round),
  End turn, **Auto-fight** (the bots play it out, faster). 40 rounds at most (then the raiders still inside run).
  Won: Obols and Scrap. Partial: up to 3 items lost. Lost: items, a quarter of the purse, a station damaged (10 Obols to
  repair); everyone out: 10% each to die (the fallen are offered revival). A raid not fought before the next hunt
  leaves is played by the bots; online games and abandoned ones are too (`runIncursion`).

## Obol calibration (spec §10.4)
Measured (`HOME_BASE=1 BOT=expert TEAM_GRADE=<g> node tools/playtest.mjs 6 all 4`, 126 games a grade, replays verified):
a win brings home **5 to 8 carried Obols at every grade** (mean about 6.5), plus the stars' bonus (0 / 5 / 10 / 15 / 20).
The pile: **9 to 15 cards on a win** (D 11, B 13, S 15), so 3 picks is 3 to 5 times smaller, as the spec asks.

Income per game (wins x (carried + bonus)), by the stage of a campaign:

| Stage | Team | Hunts | Win rate | Per game |
|---|---|---|---|---|
| Early | D | 1-2★ | ~70% | ~6.5 |
| Middle | C-B | 2-3★ | ~80% | ~11 |
| Late | A | 3-4★ | ~90% | ~17 |

Games to afford (at the stage you'd buy it; the higher-end target is 10 to 15):

| Thing | Obols | Early | Middle | Late |
|---|---|---|---|---|
| Renovate a station | 3 | 0.5 | | |
| A station to level 2 | 15-40 | 2-6 | | |
| A station to level 3 | 40-110 | | 4-10 | |
| Mechanic Shop / Training Yard level 4 | 200 | | | **12** |
| Dormitory level 4 | 250 | | | **15** |
| TOC seats 1 / 2 / 3 / 4 | 20 / 50 / 100 / 200 | 3 | 5 | 6 / 12 |
| Training to B / A / S / SS | 10 / 25 / 60 / 200 | 1.5 | 2.3 | 3.5 / **12** |

Field gear: a Legendary +2 needs a duplicate Legendary (7 of 113 cards), 2 x 6 x 10 = 120+ Scrap of Fuse, an A-staffed
shop and an S-staffed Library: well past 10 games (spec target).

## The Incursion harness (`node tools/incursion.mjs 40`)
Fought on the factory board by the bots on both sides (`raid.js` autoRaid; 2026-12-09). Defenders every stat at the
grade, half on the Watch with a Pipe Wrench, the rest Resting (they walk to the Armory to arm: a few Commons there),
every station at level 1. 40 raids a row. Every party is beatable; D teams have long fights against 3-star-and-up raiders
(a Redcap's toughness 10 is hard to get through), and the base rarely falls with anyone home. Rounds are board rounds.

| Grade | Defenders | Stars | Party (usual) | Won | Partial | Lost | Avg rounds |
|---|---|---|---|---|---|---|---|
| D | 2 | 1 | 1 raiders | 100% | 0% | 0% | 5.7 |
| D | 2 | 2 | 1 raiders | 100% | 0% | 0% | 7.2 |
| D | 2 | 3 | 2 raiders | 60% | 25% | 15% | 18.3 |
| D | 2 | 4 | 2 raiders | 80% | 8% | 13% | 13.0 |
| D | 2 | 5 | 2 raiders | 53% | 25% | 23% | 17.3 |
| D | 4 | 1 | 3 raiders | 100% | 0% | 0% | 8.4 |
| D | 4 | 2 | 4 raiders | 100% | 0% | 0% | 9.5 |
| D | 4 | 3 | 3 raiders | 55% | 40% | 5% | 26.2 |
| D | 4 | 4 | 2 raiders | 68% | 28% | 5% | 23.3 |
| D | 4 | 5 | 2 raiders | 75% | 20% | 5% | 18.6 |
| D | 6 | 1 | 4 raiders | 100% | 0% | 0% | 5.6 |
| D | 6 | 2 | 5 raiders | 100% | 0% | 0% | 7.5 |
| D | 6 | 3 | 3 raiders | 65% | 33% | 3% | 23.8 |
| D | 6 | 4 | 4 raiders | 73% | 25% | 3% | 22.9 |
| D | 6 | 5 | 4 raiders | 55% | 40% | 5% | 25.6 |
| C | 2 | 1 | 2 raiders | 100% | 0% | 0% | 6.1 |
| C | 2 | 2 | 2 raiders | 100% | 0% | 0% | 7.0 |
| C | 2 | 3 | 2 raiders | 75% | 8% | 18% | 12.3 |
| C | 2 | 4 | 1 raiders | 85% | 3% | 13% | 12.9 |
| C | 2 | 5 | 3 raiders | 85% | 0% | 15% | 12.0 |
| C | 4 | 1 | 3 raiders | 100% | 0% | 0% | 6.7 |
| C | 4 | 2 | 4 raiders | 100% | 0% | 0% | 7.5 |
| C | 4 | 3 | 4 raiders | 88% | 10% | 3% | 14.7 |
| C | 4 | 4 | 3 raiders | 88% | 3% | 10% | 16.6 |
| C | 4 | 5 | 3 raiders | 83% | 8% | 10% | 16.1 |
| C | 6 | 1 | 5 raiders | 100% | 0% | 0% | 5.8 |
| C | 6 | 2 | 6 raiders | 100% | 0% | 0% | 6.9 |
| C | 6 | 3 | 4 raiders | 83% | 13% | 5% | 20.4 |
| C | 6 | 4 | 5 raiders | 90% | 5% | 5% | 19.8 |
| C | 6 | 5 | 6 raiders | 88% | 10% | 3% | 21.3 |
| B | 2 | 1 | 2 raiders | 100% | 0% | 0% | 5.7 |
| B | 2 | 2 | 2 raiders | 100% | 0% | 0% | 7.3 |
| B | 2 | 3 | 2 raiders | 85% | 0% | 15% | 11.5 |
| B | 2 | 4 | 2 raiders | 90% | 3% | 8% | 10.7 |
| B | 2 | 5 | 2 raiders | 90% | 0% | 10% | 11.4 |
| B | 4 | 1 | 4 raiders | 100% | 0% | 0% | 6.9 |
| B | 4 | 2 | 5 raiders | 100% | 0% | 0% | 8.1 |
| B | 4 | 3 | 2 raiders | 98% | 0% | 3% | 13.1 |
| B | 4 | 4 | 3 raiders | 95% | 3% | 3% | 14.1 |
| B | 4 | 5 | 4 raiders | 93% | 0% | 8% | 14.8 |
| B | 6 | 1 | 6 raiders | 100% | 0% | 0% | 5.5 |
| B | 6 | 2 | 6 raiders | 100% | 0% | 0% | 6.2 |
| B | 6 | 3 | 4 raiders | 100% | 0% | 0% | 12.7 |
| B | 6 | 4 | 6 raiders | 100% | 0% | 0% | 14.5 |
| B | 6 | 5 | 6 raiders | 93% | 5% | 3% | 17.8 |
| A | 2 | 1 | 2 raiders | 100% | 0% | 0% | 5.0 |
| A | 2 | 2 | 3 raiders | 100% | 0% | 0% | 6.0 |
| A | 2 | 3 | 2 raiders | 98% | 0% | 3% | 9.2 |
| A | 2 | 4 | 2 raiders | 98% | 0% | 3% | 7.9 |
| A | 2 | 5 | 3 raiders | 95% | 0% | 5% | 9.6 |
| A | 4 | 1 | 4 raiders | 100% | 0% | 0% | 6.3 |
| A | 4 | 2 | 6 raiders | 100% | 0% | 0% | 7.6 |
| A | 4 | 3 | 3 raiders | 100% | 0% | 0% | 9.5 |
| A | 4 | 4 | 4 raiders | 100% | 0% | 0% | 10.9 |
| A | 4 | 5 | 5 raiders | 98% | 0% | 3% | 11.6 |
| A | 6 | 1 | 6 raiders | 100% | 0% | 0% | 4.8 |
| A | 6 | 2 | 6 raiders | 100% | 0% | 0% | 5.5 |
| A | 6 | 3 | 5 raiders | 100% | 0% | 0% | 11.3 |
| A | 6 | 4 | 6 raiders | 98% | 0% | 3% | 11.6 |
| A | 6 | 5 | 6 raiders | 98% | 3% | 0% | 14.2 |
| S | 2 | 1 | 2 raiders | 100% | 0% | 0% | 5.4 |
| S | 2 | 2 | 3 raiders | 100% | 0% | 0% | 5.7 |
| S | 2 | 3 | 2 raiders | 98% | 0% | 3% | 7.5 |
| S | 2 | 4 | 3 raiders | 100% | 0% | 0% | 8.4 |
| S | 2 | 5 | 3 raiders | 100% | 0% | 0% | 8.4 |
| S | 4 | 1 | 5 raiders | 100% | 0% | 0% | 6.6 |
| S | 4 | 2 | 6 raiders | 100% | 0% | 0% | 7.3 |
| S | 4 | 3 | 4 raiders | 100% | 0% | 0% | 8.3 |
| S | 4 | 4 | 3 raiders | 100% | 0% | 0% | 10.0 |
| S | 4 | 5 | 6 raiders | 98% | 0% | 3% | 11.1 |
| S | 6 | 1 | 6 raiders | 100% | 0% | 0% | 4.6 |
| S | 6 | 2 | 6 raiders | 100% | 0% | 0% | 4.9 |
| S | 6 | 3 | 6 raiders | 100% | 0% | 0% | 9.3 |
| S | 6 | 4 | 6 raiders | 100% | 0% | 0% | 10.6 |
| S | 6 | 5 | 6 raiders | 100% | 0% | 0% | 11.7 |

## Not yet (needs the designer or a later session)
- The board's figures use the investigators' models when loaded, else plain pawns; raiders use their models or the
  code-built figures. No special raider rules (only health, toughness and dice), no ranged attacks, no gate repairs
  mid-raid: first-draft rules, every number in `raid.js` `RAID` and `costs.js`.
- Library **Spells** (no spell cards exist yet), **Dossiers** (wait for the pre-identified-monster mode) and Black Dice top-ups.
- The Situation Room's **advance warning** (reassigning the Watch before a raid lands): it shows the odds for now.
- Loadout **presets** on the screen (the rules have `savePreset` / `loadPreset`).
- Balance: stars are rated without Home Base (unchanged). A campaign with Home Base gets easier as gear and training pile up:
  that's the progression; no re-rating was run.
