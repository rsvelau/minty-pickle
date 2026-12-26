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

2026-12-26 · 10 games per cell (3120 games) · expert bots · 4 investigators

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★★★ | 10% | 20% | 90% | 100% | 100% | 100% | ★★★ |
| Malformed Werewolf | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Prime Werewolf | ☠ | 0% | 0% | 10% | 70% | 60% | 100% | ☠ |
| Barghest | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pack of Barghests | ★★★ | 60% | 60% | 20% | 70% | 80% | 100% | ★★★★★ |
| Alpha Pack of Barghests | ☠ | 20% | 30% | 50% | 70% | 90% | 100% | ★★★★★ |
| Hellhounds | ★★★ | 40% | 70% | 90% | 100% | 100% | 100% | ★★★ |
| Skinwalker | ★★★ | 60% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Wendigo | ★★★★ | 50% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Banshee | ★★★ | 60% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Ushi-Oni | ★★★ | 40% | 80% | 90% | 100% | 100% | 100% | ★★ |
| Redcap | ★★★ | 10% | 70% | 80% | 100% | 100% | 100% | ★★★ |
| Goblin | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Red Monarch | ☠ | 0% | 0% | 0% | 30% | 80% | 100% | ★★★★★ |
| Poltergeist | ★★★ | 60% | 90% | 90% | 100% | 100% | 100% | ★★ |
| White Lady | ★★★ | 30% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Strigoi | ★★★ | 20% | 40% | 80% | 100% | 100% | 100% | ★★★ |
| Adze | ★★★★★ | 0% | 20% | 60% | 100% | 100% | 100% | ★★★★ |
| Shadow People | ★★★ | 70% | 30% | 80% | 90% | 100% | 100% | ★★★ |
| Shambler | ★★★ | 70% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Lesser Rakshasa | ★★★★ | 60% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Shade | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Mare | ★★ | 10% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Mother of Mares | ☠ | 0% | 0% | 0% | 90% | 100% | 100% | ★★★★ |
| Dullahan | ★★ | 20% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Death Coach | ★★★★ | 0% | 10% | 30% | 100% | 100% | 100% | ★★★★ |
| Preta | ★★ | 40% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Hungry Host | ★★★★ | 0% | 0% | 20% | 100% | 100% | 100% | ★★★★ |
| Ankou | ★★ | 20% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Lantern Man | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Kappa | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Duppy | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pontianak | ★ | 80% | 80% | 90% | 100% | 100% | 100% | ★ |
| Jiangshi | ★★ | 40% | 50% | 100% | 90% | 100% | 90% | ★★★ |
| Ghūl | ★★ | 40% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Golem | ★★ | 30% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Clockwork Golem | ★★★★ | 10% | 10% | 60% | 100% | 100% | 100% | ★★★★ |
| Weeping Kappa | ★★★ | 10% | 30% | 90% | 100% | 100% | 100% | ★★★ |
| Kuchisake-onna | ★★ | 20% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Manananggal | ★★ | 30% | 70% | 90% | 100% | 100% | 100% | ★★★ |
| La Llorona | ★★ | 60% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Gremlin | ★ | 70% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Gremlin Swarm | ★★★ | 0% | 50% | 70% | 100% | 100% | 100% | ★★★★ |
| Aswang | ★★★ | 10% | 40% | 90% | 100% | 100% | 100% | ★★★ |
| Pishtaco | ★★★ | 20% | 60% | 90% | 100% | 100% | 100% | ★★★ |
| Sluagh | ★★★ | 10% | 40% | 100% | 100% | 100% | 100% | ★★★ |
| Corrupted Yaksha | ★★★★ | 40% | 60% | 80% | 100% | 100% | 100% | ★★★ |
| Ahool | ★★★★ | 30% | 70% | 90% | 100% | 100% | 100% | ★★★ |
| Kelpie | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Night Hag | ★★★★ | 0% | 20% | 80% | 100% | 100% | 100% | ★★★ |
| Erlking | ★★ | 50% | 70% | 90% | 100% | 90% | 100% | ★★★ |
| Nachzehrer | ★★★ | 10% | 50% | 100% | 100% | 100% | 100% | ★★★ |

The cost of the wins, every monster together (clean: no one dead and at most 4 injury tiers carried home):

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 39% | 13% | 0.64 | 4.16 | 0.30 |
| All C | 61% | 25% | 0.50 | 3.84 | 0.26 |
| All B | 83% | 42% | 0.30 | 3.91 | 0.20 |
| All A | 96% | 72% | 0.16 | 3.16 | 0.12 |
| All S | 98% | 81% | 0.13 | 2.37 | 0.06 |
| All SS | 100% | 75% | 0.13 | 2.97 | 0.09 |

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 0, SS 0.
