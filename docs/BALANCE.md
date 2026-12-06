# Monster balance by team grade

The protocol (`node tools/balance.mjs [games] [grades] [monsters]`): every monster against full 4-investigator teams
whose stats are all one grade, played by the expert bots. A ★ hunt saves D+ survivors, ★★ C+, ★★★ B+, ★★★★ A+ (now
and then S+), ★★★★★ SS (cards/survivors.js), so a campaign's team climbs this table as it wins.

Grade B is the cards as printed.

## Star ratings (designer, 2026-12-06)

A monster's rating is the **lowest team grade that wins 75%** of its games (4 investigators, every stat at that
grade, expert bots, no TOC, 10 games a grade):

| Rating | 75% wins at |
|---|---|
| ★ | all D |
| ★★ | all C |
| ★★★ | all B |
| ★★★★ | all A |
| ★★★★★ | all S |
| ☠ (1 Skull) | all SS |

This replaces the old rule (the four starters: ★ 80%+, ★★ 60-79%, ★★★ below). The starters are about grade D, so
the D column is the old rule's ground at a new cut. The cards' `stars` still hold the old ratings: re-rating them
changes the Scouting story and which survivors a hunt saves, so it waits for the designer. Skulls aren't in the code
yet (the card field is 1-5 stars).

**Provisional re-rating** from the current baseline (the TOC run of 2026-12-06, no TOC, 10 games a grade; D-S only, so
SS is untested; the Malformed Werewolf from its own D-SS run). With 10 games a cell moves about ±15 points by chance,
so a monster near 75% at its grade needs a bigger run before its card changes:

| Monster | Card now | D | C | B | A | S | SS | New rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★ | 0% | 0% | 50% | 80% | 90% | – | ★★★★ |
| Barghest | ★ | 100% | 100% | 60% | 100% | 90% | – | ★ |
| Hellhounds | ★ | 20% | 45% | 80% | 100% | 90% | – | ★★★ |
| Skinwalker | ★ | 10% | 70% | 80% | 90% | 100% | – | ★★★ |
| Wendigo | ★★ | 0% | 30% | 70% | 100% | 90% | – | ★★★★ |
| Banshee | ★ | 10% | 30% | 100% | 100% | 90% | – | ★★★ |
| Ushi-Oni | ★★ | 0% | 20% | 90% | 90% | 90% | – | ★★★ |
| Redcap | ★★★ | 10% | 20% | 80% | 90% | 90% | – | ★★★ |
| Poltergeist | ★ | 33% | 64% | 100% | 100% | 90% | – | ★★★ |
| White Lady | ★ | 18% | 67% | 100% | 100% | 90% | – | ★★★ |
| Strigoi | ★★ | 8% | 33% | 100% | 100% | 80% | – | ★★★ |
| Adze | ★★ | 20% | 20% | 70% | 73% | 100% | – | ★★★★★ |
| Shadow People | ★★ | 55% | 21% | 80% | 100% | 90% | – | ★★★ |
| Shambler | ★★★ | 60% | 70% | 80% | 90% | 70% | – | ★★★ |
| Lesser Rakshasa | ★★★ | 20% | 40% | 70% | 90% | 100% | – | ★★★★ |
| Malformed Werewolf | ★ | 73% | 82% | 100% | 100% | 90% | 100% | ★★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 30% | 60% | 70% | ☠ (SS 76% over 50 games) |
| Goblin | ★ | 54% | 100% | 100% | 100% | 100% | 100% | ★ (D 76% over 70 games) |
| Red Monarch | ☠ | 0% | 0% | 0% | 30% | 60% | 80% | ☠ (SS 78% over 40, S 40-60%) |
| Pack of Barghests | ★★★ | 40% | 50% | 80% | 100% | 90% | 100% | ★★★ |
| Alpha Pack of Barghests | ☠ | – | 50% | 60% | 75% | 70% | 75% | ★★★★ (20 games a grade; flat B-SS: see PLAYTEST) |

## The 2026-12-02 grade table (the old baseline)

This table shows how each monster holds up as the roster improves.

2026-12-02 · 50 games per cell (4200 games) · expert bots · 4 investigators

| Monster | ★ | All D | All C | All B | All A | All S | All SS |
|---|---|---|---|---|---|---|---|
| Werewolf | ★★ | 2% | 16% | 80% | 94% | 98% | 96% |
| Barghest | ★ | 69% | 84% | 77% | 96% | 92% | 92% |
| Hellhounds | ★ | 24% | 52% | 92% | 94% | 100% | 96% |
| Skinwalker | ★ | 12% | 60% | 90% | 100% | 96% | 100% |
| Wendigo | ★★ | 2% | 39% | 84% | 96% | 98% | 92% |
| Banshee | ★ | 20% | 36% | 88% | 96% | 98% | 94% |
| Ushi-Oni | ★★ | 12% | 40% | 84% | 96% | 100% | 100% |
| Redcap | ★★★ | 20% | 30% | 54% | 80% | 92% | 86% |
| Poltergeist | ★ | 37% | 59% | 92% | 98% | 98% | 98% |
| White Lady | ★ | 30% | 51% | 90% | 98% | 98% | 100% |
| Strigoi | ★★ | 6% | 27% | 81% | 85% | 98% | 94% |
| Adze | ★★ | 18% | 50% | 88% | 94% | 98% | 98% |
| Shadow People | ★★ | 12% | 18% | 51% | 81% | 80% | 75% |
| Shambler | ★★★ | 44% | 68% | 78% | 90% | 92% | 84% |
| Lesser Rakshasa* | ★★★ | 26% | 50% | 89% | 98% | 100% | 95% |
| Malformed Werewolf | ★ | 73% | 82% | 100% | 100% | 90% | 100% |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 30% | 60% | 70% |
| Goblin | ★ | 54% | 100% | 100% | 100% | 100% | 100% |
| Red Monarch | ☠ | 0% | 0% | 0% | 30% | 60% | 80% |
| Pack of Barghests | ★★★ | 40% | 50% | 80% | 100% | 90% | 100% |
| Alpha Pack of Barghests | ☠ | – | 50% | 60% | 75% | 70% | 75% |

\* Added 2026-12-03 after this run: 60 games a cell (`node tools/balance.mjs 60 D,C,B,A,S,SS lesser-rakshasa`), 0 anomalies.

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 2, SS 0. The 2 were a bot stepping back and forth through a
Peculiar Mirror forever (an S team has moves to spare); fixed (bot.js: a passage or mirror at most twice a turn).

What it shows (2026-12-03):
- **D to B is the big step.** Most monsters go from 2-37% against an all-D team to 80-92% against all-B (the cards
  as printed). Past A almost everything is 90%+.
- **Hardest as the team improves:** Shadow People (51% at B, 75-81% at A-SS) and the Redcap (54% at B). They stay a
  challenge for a strong roster.
- **Least affected by stats:** the Barghest (69% even at D: its objective is a run, not a fight) and the Shambler
  (44% at D, 78% at B, 84-92% above: surviving it is about teamwork and elements, not grades).
- **S was a little ahead of SS** across the board (2026-12-03, 100 games a monster: S 97.6%, SS 95.5%; 36 losses
  against 67). The cause was Sleuthing SS: "draw 3, keep 2" made the bots keep a second Obol, often an Event, and an
  extra Event costs more than it gives. SS with Sleuthing at S: 98.1%; SS keeping 1 of 3: 98.5%. Fixed: SS now keeps
  up to 2 (at least 1): 97.9%, level with S. Then (designer) SS became S's "draw 3, keep 1" plus seeing the Event
  and Equipment cards first, the bots passing up the worst Events: **SS 99.0%** (15 losses), now ahead of S. The
  table above predates both.


Malformed Werewolf, Prime Werewolf, Goblin, Red Monarch and the two Barghest packs' rows: added 2026-12-06 from their own runs (10 games per grade, the new no-TOC baseline), not part of the run above.
