# Home Base and field gear: what was built (2026-12-09)

Built from `docs/HOME_BASE_SPEC.md` and `docs/FIELD_GEAR_SPEC.md`. Code: `src/game/home/` (`costs.js` every number,
`base.js` stations and the day tick, `gear.js` field gear, `incursion.js` the raids), `src/game/profile.js` (the
settlement), `src/play/homeBase.js` (the screen), engine hooks in `rules.js` (`setup.home`: the loadout, the found-card
record, curses) and `obolcraft.js` (`config.recipes`). Tests: `tests/homeBase.test.js`, `tests/fieldGear.test.js`.
Without a home in a game's setup every rule is as before: playtests, balance runs and stars are unchanged.

## What a player has now
- **Profile version 2.** Older profiles, their saves and the pre-profile roster are deleted on start (no migration). A new
  campaign: the four starters, 0 Obols, 0 Scrap, a derelict factory with the Dormitory, Armory, Pawn Shop and the altar working.
- **The map:** 3 x 5 plots on the Home Base screen (title → Home Base), the Dormitory two wide, two spare plots; each plot's
  colour follows its level (rust when derelict, clean and lit at the top). Fortifications (perimeter and the Armory's door)
  get health from the station levels. The 3D factory board (4 x 4-cell plots, catwalks) is **not built** (see Not yet).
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
  down; pick 3 blind (Situation Room peeks, Dispatch S/SS extra picks, Library A+ one rescue); the rest flip and are gone.
  Cursed cards (8% of Uncommon+): +1 free, always Unidentified, a quirk while carried. Stacks, capacity 12 / 20 / 32 / 48,
  Salvage, Fuse, Trade-up, Repair, Sell, the Collection book's milestones. One piece per character; auto-equip; presets
  (in the rules; the screen has auto-equip). The loadout comes home Broken after a wipe, 50% for a hunter who died, or if it
  broke in play.
- **Incursion:** after each settled game from the 4th: 10% + 2% a star + 3% a mission since the last, minus the Guard Post
  and Situation Room (never station levels), 4% to 60%, certain after 8. Raiders: the plain-Kill monsters (`raider: true`:
  Werewolf, Malformed Werewolf, Skinwalker, Wendigo, Ushi-Oni, Redcap, Goblin), as many as the defenders' damage can handle
  in a few rounds. Played out round by round (see Not yet): the Watch and the Guard Post start armed, the rest run to the
  Armory; raiders break the perimeter, then the door, grab the best item and run. Won: Obols and Scrap. Partial: up to 3
  items lost. Lost: items, a quarter of the purse, a station damaged (10 Obols to repair); everyone out: 10% each to die.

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

## The Incursion harness (`node tools/incursion.mjs 200`)
Defenders every stat at the grade, half on the Watch with a Pipe Wrench, every station at level 1. Every party is
beatable; the base falls only when no one is home (or nearly).

| Grade | Defenders | Stars | Party (usual) | Won | Partial | Lost | Avg rounds |
|---|---|---|---|---|---|---|---|
| D | 2 | 1 | 1 raiders | 100% | 0% | 0% | 2.1 |
| D | 2 | 2 | 2 raiders | 100% | 0% | 0% | 2.8 |
| D | 2 | 3 | 2 raiders | 70% | 31% | 0% | 6.9 |
| D | 2 | 4 | 2 raiders | 77% | 23% | 0% | 6.4 |
| D | 2 | 5 | 2 raiders | 76% | 24% | 0% | 6.9 |
| D | 4 | 1 | 3 raiders | 100% | 0% | 0% | 2.7 |
| D | 4 | 2 | 4 raiders | 100% | 0% | 0% | 3.3 |
| D | 4 | 3 | 3 raiders | 55% | 46% | 0% | 6.8 |
| D | 4 | 4 | 3 raiders | 64% | 37% | 0% | 5.4 |
| D | 4 | 5 | 3 raiders | 71% | 29% | 0% | 5.4 |
| D | 6 | 1 | 4 raiders | 100% | 0% | 0% | 2.7 |
| D | 6 | 2 | 5 raiders | 100% | 0% | 0% | 3.3 |
| D | 6 | 3 | 3 raiders | 54% | 46% | 0% | 5.7 |
| D | 6 | 4 | 4 raiders | 61% | 40% | 0% | 5.2 |
| D | 6 | 5 | 4 raiders | 51% | 50% | 0% | 5.3 |
| C | 2 | 1 | 2 raiders | 100% | 0% | 0% | 2.5 |
| C | 2 | 2 | 2 raiders | 100% | 0% | 0% | 3.0 |
| C | 2 | 3 | 2 raiders | 82% | 18% | 0% | 6.6 |
| C | 2 | 4 | 2 raiders | 86% | 14% | 0% | 5.8 |
| C | 2 | 5 | 2 raiders | 80% | 20% | 0% | 6.1 |
| C | 4 | 1 | 3 raiders | 100% | 0% | 0% | 2.7 |
| C | 4 | 2 | 4 raiders | 100% | 0% | 0% | 3.1 |
| C | 4 | 3 | 3 raiders | 73% | 27% | 0% | 5.5 |
| C | 4 | 4 | 3 raiders | 71% | 30% | 0% | 5.0 |
| C | 4 | 5 | 3 raiders | 63% | 37% | 0% | 5.3 |
| C | 6 | 1 | 5 raiders | 100% | 0% | 0% | 2.8 |
| C | 6 | 2 | 6 raiders | 100% | 0% | 0% | 3.2 |
| C | 6 | 3 | 4 raiders | 59% | 41% | 0% | 5.4 |
| C | 6 | 4 | 5 raiders | 63% | 38% | 0% | 4.9 |
| C | 6 | 5 | 6 raiders | 46% | 55% | 0% | 5.0 |
| B | 2 | 1 | 2 raiders | 100% | 0% | 0% | 2.3 |
| B | 2 | 2 | 2 raiders | 100% | 0% | 0% | 3.0 |
| B | 2 | 3 | 2 raiders | 95% | 5% | 0% | 6.3 |
| B | 2 | 4 | 2 raiders | 93% | 7% | 0% | 5.3 |
| B | 2 | 5 | 2 raiders | 90% | 10% | 1% | 5.6 |
| B | 4 | 1 | 4 raiders | 100% | 0% | 0% | 2.6 |
| B | 4 | 2 | 5 raiders | 100% | 0% | 0% | 3.2 |
| B | 4 | 3 | 4 raiders | 84% | 16% | 0% | 5.1 |
| B | 4 | 4 | 4 raiders | 80% | 21% | 0% | 4.9 |
| B | 4 | 5 | 4 raiders | 68% | 33% | 0% | 5.1 |
| B | 6 | 1 | 6 raiders | 100% | 0% | 0% | 2.8 |
| B | 6 | 2 | 6 raiders | 100% | 0% | 0% | 3.0 |
| B | 6 | 3 | 4 raiders | 79% | 21% | 0% | 4.9 |
| B | 6 | 4 | 5 raiders | 66% | 34% | 0% | 4.7 |
| B | 6 | 5 | 6 raiders | 60% | 41% | 0% | 4.8 |
| A | 2 | 1 | 2 raiders | 100% | 0% | 0% | 2.4 |
| A | 2 | 2 | 3 raiders | 100% | 0% | 0% | 3.2 |
| A | 2 | 3 | 2 raiders | 97% | 4% | 0% | 5.0 |
| A | 2 | 4 | 2 raiders | 96% | 5% | 0% | 4.6 |
| A | 2 | 5 | 3 raiders | 97% | 4% | 0% | 5.1 |
| A | 4 | 1 | 4 raiders | 100% | 0% | 0% | 2.9 |
| A | 4 | 2 | 6 raiders | 100% | 0% | 0% | 3.3 |
| A | 4 | 3 | 4 raiders | 93% | 7% | 0% | 4.6 |
| A | 4 | 4 | 4 raiders | 84% | 16% | 0% | 4.5 |
| A | 4 | 5 | 5 raiders | 78% | 23% | 0% | 4.9 |
| A | 6 | 1 | 6 raiders | 100% | 0% | 0% | 2.8 |
| A | 6 | 2 | 6 raiders | 100% | 0% | 0% | 2.8 |
| A | 6 | 3 | 6 raiders | 90% | 11% | 0% | 4.4 |
| A | 6 | 4 | 6 raiders | 78% | 22% | 0% | 4.4 |
| A | 6 | 5 | 6 raiders | 78% | 23% | 0% | 4.5 |
| S | 2 | 1 | 2 raiders | 100% | 0% | 0% | 2.5 |
| S | 2 | 2 | 3 raiders | 100% | 0% | 0% | 3.0 |
| S | 2 | 3 | 2 raiders | 99% | 1% | 0% | 4.4 |
| S | 2 | 4 | 3 raiders | 99% | 1% | 0% | 4.3 |
| S | 2 | 5 | 3 raiders | 95% | 5% | 0% | 4.7 |
| S | 4 | 1 | 5 raiders | 100% | 0% | 0% | 2.9 |
| S | 4 | 2 | 6 raiders | 100% | 0% | 0% | 3.2 |
| S | 4 | 3 | 4 raiders | 99% | 2% | 0% | 4.1 |
| S | 4 | 4 | 4 raiders | 95% | 6% | 0% | 4.3 |
| S | 4 | 5 | 6 raiders | 83% | 18% | 0% | 4.6 |
| S | 6 | 1 | 6 raiders | 100% | 0% | 0% | 2.5 |
| S | 6 | 2 | 6 raiders | 100% | 0% | 0% | 2.6 |
| S | 6 | 3 | 6 raiders | 96% | 4% | 0% | 4.0 |
| S | 6 | 4 | 6 raiders | 93% | 8% | 0% | 4.1 |
| S | 6 | 5 | 6 raiders | 88% | 12% | 0% | 4.2 |

## Not yet (needs the designer or a later session)
- The **3D factory board** (the editor-built 14 x 19 layout with catwalks, props per level) and an Incursion **played on
  it by the bots with tokens to watch** ("Following the bots"). The Incursion is resolved by `incursion.js`'s round-by-round
  bots instead, deterministic from the game's seed.
- Library **Spells** (no spell cards exist yet), **Dossiers** (wait for the pre-identified-monster mode) and Black Dice top-ups.
- The Situation Room's **advance warning** (reassigning the Watch before a raid lands): it shows the odds for now.
- Loadout **presets** on the screen (the rules have `savePreset` / `loadPreset`); online Armories (online is on the back burner).
- Balance: stars are rated without Home Base (unchanged). A campaign with Home Base gets easier as gear and training pile up:
  that's the progression; no re-rating was run.
