# Monster balance by team grade

The protocol (`node tools/balance.mjs [games] [grades] [monsters]`): every monster against full 4-investigator teams
whose stats are all one grade, played by the expert bots. A ★ hunt saves survivors about D, ★★ C, ★★★ B, ★★★★ A,
★★★★★ S, ☠ S with an SS (cards/survivors.js; slow, 2026-12-07), so a campaign's team climbs this table as it wins.

Grade B is the cards as printed.

**Star ratings (designer, 2026-12-06):** a monster's rating is the lowest team grade that wins **75%** of its games
(4 investigators, every stat at that grade, expert bots, no TOC): ★ all D, ★★ all C, ★★★ all B, ★★★★ all A,
★★★★★ all S, ☠ (1 Skull) all SS. "By the rule" below applies it to this run; "Card" is the rating the card carries
(the old rule's for most, until the designer re-rates them). With few games a cell a monster near 75% can land a
grade either side by chance.

2026-12-23 · 10 games per cell (3120 games) · expert bots · 4 investigators

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★★★ | 10% | 60% | 80% | 100% | 100% | 100% | ★★★ |
| Malformed Werewolf | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 30% | 60% | 90% | ☠ |
| Barghest | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pack of Barghests | ★★★ | 40% | 40% | 30% | 60% | 70% | 100% | ☠ |
| Alpha Pack of Barghests | ☠ | 20% | 0% | 40% | 70% | 100% | 100% | ★★★★★ |
| Hellhounds | ★★★ | 50% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Skinwalker | ★★★ | 40% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Wendigo | ★★★★ | 10% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Banshee | ★★★ | 80% | 50% | 100% | 100% | 100% | 100% | ★ |
| Ushi-Oni | ★★★ | 20% | 60% | 80% | 100% | 100% | 100% | ★★★ |
| Redcap | ★★★ | 30% | 60% | 90% | 90% | 100% | 100% | ★★★ |
| Goblin | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Red Monarch | ☠ | 0% | 0% | 0% | 40% | 80% | 100% | ★★★★★ |
| Poltergeist | ★★★ | 90% | 80% | 100% | 100% | 90% | 100% | ★ |
| White Lady | ★★★ | 60% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Strigoi | ★★★ | 20% | 20% | 100% | 100% | 100% | 100% | ★★★ |
| Adze | ★★★★★ | 0% | 20% | 20% | 100% | 100% | 100% | ★★★★ |
| Shadow People | ★★★ | 60% | 40% | 100% | 100% | 100% | 100% | ★★★ |
| Shambler | ★★★ | 90% | 80% | 90% | 100% | 90% | 90% | ★ |
| Lesser Rakshasa | ★★★★ | 70% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Shade | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Mare | ★★ | 60% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Mother of Mares | ☠ | 0% | 0% | 0% | 50% | 100% | 100% | ★★★★★ |
| Dullahan | ★★ | 20% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Death Coach | ★★★★ | 0% | 0% | 80% | 100% | 100% | 100% | ★★★ |
| Preta | ★★ | 30% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Hungry Host | ★★★★ | 0% | 10% | 70% | 90% | 100% | 100% | ★★★★ |
| Ankou | ★★ | 50% | 40% | 90% | 100% | 100% | 100% | ★★★ |
| Lantern Man | ★ | 60% | 100% | 90% | 100% | 100% | 100% | ★★ |
| Kappa | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Duppy | ★ | 80% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pontianak | ★ | 90% | 70% | 90% | 100% | 100% | 80% | ★ |
| Jiangshi | ★★ | 50% | 30% | 80% | 90% | 100% | 100% | ★★★ |
| Ghūl | ★★ | 40% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Golem | ★★ | 10% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Clockwork Golem | ★★★★ | 0% | 10% | 70% | 90% | 100% | 100% | ★★★★ |
| Weeping Kappa | ★★★ | 10% | 60% | 70% | 100% | 100% | 100% | ★★★★ |
| Kuchisake-onna | ★★ | 0% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Manananggal | ★★ | 20% | 90% | 100% | 100% | 100% | 100% | ★★ |
| La Llorona | ★★ | 10% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Gremlin | ★ | 80% | 90% | 100% | 100% | 100% | 100% | ★ |
| Gremlin Swarm | ★★★ | 0% | 50% | 80% | 100% | 100% | 100% | ★★★ |
| Aswang | ★★★ | 20% | 30% | 70% | 100% | 100% | 100% | ★★★★ |
| Pishtaco | ★★★ | 10% | 50% | 90% | 100% | 100% | 100% | ★★★ |
| Sluagh | ★★★ | 20% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Corrupted Yaksha | ★★★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Ahool | ★★★★ | 20% | 40% | 90% | 80% | 100% | 100% | ★★★ |
| Kelpie | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Night Hag | ★★★★ | 10% | 20% | 80% | 100% | 100% | 100% | ★★★ |
| Erlking | ★★ | 50% | 80% | 60% | 90% | 100% | 90% | ★★ |
| Nachzehrer | ★★★ | 10% | 60% | 100% | 100% | 100% | 100% | ★★★ |

The cost of the wins, every monster together (clean: no one dead and at most 4 injury tiers carried home):

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 39% | 13% | 0.56 | 4.40 | 0.34 |
| All C | 59% | 20% | 0.44 | 4.27 | 0.29 |
| All B | 83% | 44% | 0.30 | 3.93 | 0.19 |
| All A | 94% | 73% | 0.16 | 2.81 | 0.10 |
| All S | 98% | 83% | 0.12 | 2.06 | 0.07 |
| All SS | 99% | 78% | 0.11 | 2.61 | 0.09 |

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 0, SS 0.
