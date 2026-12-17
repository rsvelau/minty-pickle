# Monster balance by team grade

> **Stale (2026-12-08):** this run predates the Movement and Defense rework (docs/MOVEMENT_DEFENSE_SPEC.md: Speed
> ladder, light bonuses, one Defense slot plus stat Defense, Close Call). The designer asked to hold the rebalance;
> re-run the full D-SS protocol before reading stars from this table.

The protocol (`node tools/balance.mjs [games] [grades] [monsters]`): every monster against full 4-investigator teams
whose stats are all one grade, played by the expert bots. A ★ hunt saves survivors about D, ★★ C, ★★★ B, ★★★★ A,
★★★★★ S, ☠ S with an SS (cards/survivors.js; slow, 2026-12-07), so a campaign's team climbs this table as it wins.

Grade B is the cards as printed.

**Star ratings (designer, 2026-12-06):** a monster's rating is the lowest team grade that wins **75%** of its games
(4 investigators, every stat at that grade, expert bots, no TOC): ★ all D, ★★ all C, ★★★ all B, ★★★★ all A,
★★★★★ all S, ☠ (1 Skull) all SS. "By the rule" below applies it to this run; "Card" is the rating the card carries
(the old rule's for most, until the designer re-rates them). With few games a cell a monster near 75% can land a
grade either side by chance.

2026-12-06 · 10 games per cell (1260 games) · expert bots · 4 investigators

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★ | 0% | 10% | 70% | 80% | 90% | 90% | ★★★★ |
| Malformed Werewolf | ★ | 90% | 82% | 100% | 100% | 90% | 100% | ★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 30% | 70% | 70% | beyond ☠ |
| Barghest | ★ | 100% | 100% | 100% | 90% | 100% | 100% | ★ |
| Pack of Barghests | ★★★ | 40% | 50% | 80% | 100% | 90% | 100% | ★★★ |
| Alpha Pack of Barghests | ☠ | 40% | 60% | 90% | 70% | 70% | 80% | ★★★ |
| Hellhounds | ★ | 20% | 45% | 80% | 100% | 90% | 100% | ★★★ |
| Skinwalker | ★ | 10% | 70% | 80% | 90% | 100% | 100% | ★★★ |
| Wendigo | ★★ | 0% | 30% | 70% | 100% | 90% | 100% | ★★★★ |
| Banshee | ★ | 10% | 30% | 100% | 100% | 90% | 100% | ★★★ |
| Ushi-Oni | ★★ | 0% | 20% | 90% | 90% | 90% | 90% | ★★★ |
| Redcap | ★★★ | 10% | 20% | 80% | 90% | 90% | 90% | ★★★ |
| Goblin | ★ | 54% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Red Monarch | ☠ | 0% | 0% | 0% | 40% | 60% | 80% | ☠ |
| Poltergeist | ★ | 33% | 64% | 100% | 100% | 90% | 100% | ★★★ |
| White Lady | ★ | 25% | 67% | 100% | 100% | 90% | 100% | ★★★ |
| Strigoi | ★★ | 8% | 33% | 100% | 100% | 80% | 90% | ★★★ |
| Adze | ★★ | 20% | 20% | 70% | 73% | 100% | 100% | ★★★★★ |
| Shadow People | ★★ | 55% | 21% | 80% | 100% | 90% | 100% | ★★★ |
| Shambler | ★★★ | 60% | 70% | 80% | 90% | 70% | 70% | ★★★ |
| Lesser Rakshasa | ★★★ | 20% | 40% | 70% | 90% | 100% | 100% | ★★★★ |
| Shade (2026-12-09, its own run, after the Movement and Defense rework) | ★ | 82% | 100% | 100% | 100% | 100% | 100% | ★ |
| Mare (2026-12-14, its own run, current rules) | ★★ | 40% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Dullahan (2026-12-14, its own run, current rules, full-damage Lash) | ★★ | 40% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Preta (2026-12-14, its own run, current rules) | ★★ | 30% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Ankou (2026-12-14, its own run, current rules; borderline: C 75% over 40 games, card kept ★★) | ★★ | 40% | 70% | 80% | 80% | 100% | 100% | ★★★ |
| Lantern Man (2026-12-15, its own run, current rules, 40 games a cell) | ★ | 78% | 100% | 100% | 100% | 100% | 100% | ★ |
| Kappa (2026-12-15, its own run, current rules, 40 games a cell) | ★ | 88% | 98% | 100% | 100% | 100% | 100% | ★ |
| Duppy (2026-12-15, its own run, current rules, 40 games a cell) | ★ | 83% | 90% | 100% | 100% | 100% | 100% | ★ |
| Pontianak (2026-12-15, its own run, current rules, 40 games a cell) | ★ | 88% | 95% | 90% | 95% | 98% | 98% | ★ |
| Jiangshi (2026-12-15, its own run, current rules, 40 games a cell; borderline: C 75%) | ★★ | 68% | 75% | 88% | 93% | 100% | 95% | ★★ |
| Ghūl (2026-12-15, its own run, current rules, 40 games a cell) | ★★ | 60% | 93% | 100% | 100% | 100% | 100% | ★★ |
| Golem (2026-12-15, its own run, current rules: Topple on everyone beside it, 40 games a cell) | ★★ | 28% | 78% | 100% | 100% | 100% | 100% | ★★ |
| Kuchisake-onna (2026-12-15, its own run, the Interest rework at 24 health, toughness 4, 40 games a cell) | ★★ | 45% | 85% | 100% | 100% | 100% | 100% | ★★ |
| Manananggal (2026-12-15, its own run, current rules, 40 games a cell) | ★★ | 43% | 78% | 95% | 100% | 100% | 100% | ★★ |
| La Llorona (2026-12-15, its own run, current rules, 40 games a cell) | ★★ | 48% | 93% | 98% | 100% | 100% | 100% | ★★ |
| Gremlin (2026-12-15, its own run, current rules, 40 games a cell) | ★ | 78% | 100% | 100% | 100% | 100% | 100% | ★ |
| Clockwork Golem (2026-12-17, its own run, the Golem's numbers with badge 3 and Sabotage, 10 games a cell; playtest at 40: 0 / 13 / 45 / 93 / 98 / 100) | ★★★★ | 0% | 10% | 60% | 100% | 90% | 100% | ★★★★ |
| Weeping Kappa (2026-12-17, its own run, 20 health, toughness 6, badge 3, Overflowing, 10 games a cell; playtest at 40: 20 / 45 / 90 / 100 / 100 / 100) | ★★★ | 40% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Mother of Mares (2026-12-17, its own run, 48 health, toughness 7, badge 4, Stampede, Brood, Deep Sleep, 10 games a cell; playtest at 40: 0 / 0 / 5 / 33 / 70 / 85; S over 50: 72%) | ☠ | 0% | 0% | 10% | 40% | 80% | 90% | ☠ (over 50) |
| Death Coach (2026-12-17, its own run, as built: Coach 30/5, Driver 10/4, 10 games a cell; playtest at 40: 3 / 3 / 25 / 83 / 93 / 100) | ★★★★ | 10% | 10% | 30% | 90% | 90% | 100% | ★★★★ |
| Hungry Host (2026-12-17, its own run, 12 health each, one shared Hunger, 10 games a cell; playtest at 40: 0 / 0 / 15 / 83 / 95 / 95) | ★★★★ | 0% | 0% | 20% | 90% | 100% | 90% | ★★★★ |
| Gremlin Swarm (2026-12-16, its own run, 10 health and Gnaw at a die each, 10 games a cell; playtest at 40: 3 / 43 / 78 / 98 / 100 / 100) | ★★★ | 10% | 50% | 90% | 100% | 100% | 100% | ★★★ |
| Aswang (2026-12-15, its own run, current rules, 40 games a cell) | ★★★ | 5% | 33% | 88% | 100% | 100% | 100% | ★★★ |
| Night Hag (2026-12-16, its own run, 40 games a cell; toughness 6, −2 in the light) | ★★★★ | 5% | 23% | 65% | 95% | 100% | 100% | ★★★★ |
| Kelpie (2026-12-16, its own run, one bridle, 40 games a cell) | ★ | 88% | 100% | 100% | 100% | 100% | 100% | ★ |
| Nachzehrer (2026-12-16, its own run, toughness 5, the coin a Faith test, 20 games a cell) | ★★★ | 25% | 65% | 85% | 100% | 100% | 100% | ★★★ |
| Erlking (2026-12-16, its own run, Whisper reaches the Child blocked or not, the Lured Child runs at once, 40 games a cell) | ★★ | 58% | 80% | 90% | 98% | 100% | 100% | ★★ |
| Ahool (2026-12-16, its own run, freed only from beside, 40 games a cell) | ★★★★ | 15% | 40% | 70% | 98% | 90% | 93% | ★★★★ |
| Corrupted Yaksha (2026-12-15, its own run, severing rules, 40 games a cell) | ★★★★ | 23% | 53% | 70% | 100% | 100% | 100% | ★★★★ |
| Sluagh (2026-12-15, its own run, current rules, 40 games a cell) | ★★★ | 25% | 50% | 90% | 100% | 100% | 100% | ★★★ |
| Pishtaco (2026-12-15, its own run, current rules, 40 games a cell) | ★★★ | 23% | 48% | 90% | 100% | 100% | 100% | ★★★ |

(2026-12-14: `tools/balance.mjs` counted games lost in the night twice from 2026-12-10, when playtest.mjs gained that
column, so rates with such a game came out low; fixed, and the Mare, Dullahan and Preta rows above are from the fixed
tool. The 2026-12-06 table and the Shade's row predate it.)

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 0, SS 0.

**The cards' ratings (2026-12-06):** every card now carries its rating by the rule from this run, except where a
bigger run decides: the Prime Werewolf ☠ (SS 76% over 50 games), the Goblin ★ (D 76% over 70) and the Alpha Pack of
Barghests ☠ (30 games a grade with its earlier runs: B 70%, A 73%, S 70%, SS 77%; flat from B to SS, so a few games
either way move it a long way: docs/PLAYTEST.md). This run is the first with the werewolves' window leap and half speed
indoors (the Werewolf B 50% → 70%, the Malformed Werewolf D 73% → 90%).
