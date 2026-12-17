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

2026-12-17 · 10 games per cell (3120 games) · expert bots · 4 investigators

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★★★ | 10% | 60% | 90% | 100% | 100% | 100% | ★★★ |
| Malformed Werewolf | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 30% | 60% | 70% | beyond ☠ |
| Barghest | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pack of Barghests | ★★★ | 50% | 60% | 60% | 50% | 90% | 100% | ★★★★★ |
| Alpha Pack of Barghests | ☠ | 20% | 10% | 0% | 90% | 100% | 80% | ★★★★ |
| Hellhounds | ★★★ | 30% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Skinwalker | ★★★ | 50% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Wendigo | ★★★★ | 50% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Banshee | ★★★ | 70% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Ushi-Oni | ★★★ | 80% | 90% | 90% | 100% | 100% | 100% | ★ |
| Redcap | ★★★ | 50% | 70% | 70% | 100% | 100% | 100% | ★★★★ |
| Goblin | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Red Monarch | ☠ | 0% | 0% | 10% | 30% | 100% | 100% | ★★★★★ |
| Poltergeist | ★★★ | 90% | 80% | 100% | 100% | 100% | 100% | ★ |
| White Lady | ★★★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Strigoi | ★★★ | 10% | 10% | 100% | 100% | 100% | 90% | ★★★ |
| Adze | ★★★★★ | 0% | 0% | 10% | 100% | 100% | 100% | ★★★★ |
| Shadow People | ★★★ | 70% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Shambler | ★★★ | 100% | 80% | 90% | 80% | 90% | 100% | ★ |
| Lesser Rakshasa | ★★★★ | 50% | 90% | 90% | 100% | 100% | 100% | ★★ |
| Shade | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Mare | ★★ | 50% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Mother of Mares | ☠ | 0% | 0% | 10% | 30% | 80% | 70% | ★★★★★ |
| Dullahan | ★★ | 60% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Death Coach | ★★★★ | 0% | 10% | 40% | 100% | 100% | 90% | ★★★★ |
| Preta | ★★ | 50% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Hungry Host | ★★★★ | 0% | 0% | 30% | 80% | 100% | 70% | ★★★★ |
| Ankou | ★★ | 50% | 90% | 80% | 100% | 90% | 90% | ★★ |
| Lantern Man | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Kappa | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Duppy | ★ | 80% | 80% | 100% | 100% | 100% | 100% | ★ |
| Pontianak | ★ | 80% | 100% | 90% | 90% | 100% | 100% | ★ |
| Jiangshi | ★★ | 50% | 60% | 90% | 100% | 100% | 100% | ★★★ |
| Ghūl | ★★ | 40% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Golem | ★★ | 40% | 90% | 90% | 100% | 100% | 100% | ★★ |
| Clockwork Golem | ★★★★ | 0% | 20% | 50% | 100% | 100% | 100% | ★★★★ |
| Weeping Kappa | ★★★ | 20% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Kuchisake-onna | ★★ | 40% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Manananggal | ★★ | 40% | 90% | 100% | 100% | 100% | 100% | ★★ |
| La Llorona | ★★ | 60% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Gremlin | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Gremlin Swarm | ★★★ | 0% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Aswang | ★★★ | 0% | 20% | 80% | 100% | 100% | 100% | ★★★ |
| Pishtaco | ★★★ | 20% | 30% | 90% | 100% | 100% | 100% | ★★★ |
| Sluagh | ★★★ | 30% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Corrupted Yaksha | ★★★★ | 40% | 80% | 70% | 100% | 100% | 100% | ★★ |
| Ahool | ★★★★ | 20% | 50% | 70% | 100% | 100% | 100% | ★★★★ |
| Kelpie | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Night Hag | ★★★★ | 10% | 10% | 60% | 90% | 100% | 100% | ★★★★ |
| Erlking | ★★ | 50% | 70% | 80% | 100% | 100% | 100% | ★★★ |
| Nachzehrer | ★★★ | 10% | 50% | 90% | 100% | 100% | 100% | ★★★ |

The cost of the wins, every monster together (clean: no one dead and at most 4 injury tiers carried home):

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 46% | 16% | 0.53 | 4.17 | 0.31 |
| All C | 66% | 25% | 0.38 | 4.71 | 0.33 |
| All B | 81% | 39% | 0.31 | 3.90 | 0.24 |
| All A | 94% | 64% | 0.19 | 3.14 | 0.12 |
| All S | 98% | 75% | 0.15 | 2.61 | 0.07 |
| All SS | 97% | 74% | 0.11 | 2.90 | 0.12 |

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 0, SS 0.
