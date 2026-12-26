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
| Werewolf | ★★★★ | 20% | 20% | 80% | 100% | 100% | 100% | ★★★ |
| Malformed Werewolf | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 70% | 60% | 100% | ☠ |
| Barghest | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pack of Barghests | ★★★ | 70% | 60% | 30% | 60% | 80% | 100% | ★★★★★ |
| Alpha Pack of Barghests | ☠ | 20% | 30% | 60% | 90% | 90% | 100% | ★★★★ |
| Hellhounds | ★★★ | 40% | 70% | 90% | 100% | 100% | 100% | ★★★ |
| Skinwalker | ★★★ | 60% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Wendigo | ★★★★ | 50% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Banshee | ★★★ | 60% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Ushi-Oni | ★★★ | 40% | 80% | 90% | 100% | 100% | 100% | ★★ |
| Redcap | ★★★ | 10% | 80% | 80% | 100% | 100% | 100% | ★★ |
| Goblin | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Red Monarch | ☠ | 0% | 0% | 0% | 50% | 80% | 100% | ★★★★★ |
| Poltergeist | ★★★ | 60% | 100% | 90% | 100% | 100% | 100% | ★★ |
| White Lady | ★★★ | 30% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Strigoi | ★★★ | 20% | 40% | 80% | 100% | 100% | 100% | ★★★ |
| Adze | ★★★★★ | 0% | 30% | 50% | 100% | 100% | 100% | ★★★★ |
| Shadow People | ★★★ | 70% | 30% | 80% | 90% | 100% | 100% | ★★★ |
| Shambler | ★★★ | 70% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Lesser Rakshasa | ★★★★ | 70% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Shade | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Mare | ★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Mother of Mares | ☠ | 0% | 0% | 0% | 70% | 90% | 100% | ★★★★★ |
| Dullahan | ★★ | 20% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Death Coach | ★★★★ | 0% | 10% | 40% | 100% | 100% | 100% | ★★★★ |
| Preta | ★★ | 50% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Hungry Host | ★★★★ | 0% | 20% | 40% | 100% | 100% | 100% | ★★★★ |
| Ankou | ★★ | 30% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Lantern Man | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Kappa | ★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Duppy | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pontianak | ★ | 80% | 90% | 80% | 100% | 80% | 100% | ★ |
| Jiangshi | ★★ | 40% | 50% | 100% | 100% | 100% | 90% | ★★★ |
| Ghūl | ★★ | 50% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Golem | ★★ | 30% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Clockwork Golem | ★★★★ | 10% | 10% | 60% | 100% | 100% | 100% | ★★★★ |
| Weeping Kappa | ★★★ | 20% | 40% | 90% | 100% | 100% | 100% | ★★★ |
| Kuchisake-onna | ★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Manananggal | ★★ | 30% | 60% | 90% | 100% | 100% | 100% | ★★★ |
| La Llorona | ★★ | 60% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Gremlin | ★ | 80% | 90% | 100% | 100% | 100% | 100% | ★ |
| Gremlin Swarm | ★★★ | 0% | 50% | 70% | 100% | 100% | 100% | ★★★★ |
| Aswang | ★★★ | 10% | 40% | 100% | 100% | 100% | 100% | ★★★ |
| Pishtaco | ★★★ | 20% | 60% | 90% | 100% | 100% | 100% | ★★★ |
| Sluagh | ★★★ | 10% | 40% | 100% | 100% | 100% | 100% | ★★★ |
| Corrupted Yaksha | ★★★★ | 40% | 60% | 80% | 100% | 100% | 100% | ★★★ |
| Ahool | ★★★★ | 30% | 60% | 90% | 100% | 100% | 100% | ★★★ |
| Kelpie | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Night Hag | ★★★★ | 0% | 20% | 80% | 100% | 100% | 100% | ★★★ |
| Erlking | ★★ | 80% | 60% | 80% | 100% | 90% | 100% | ★ |
| Nachzehrer | ★★★ | 10% | 50% | 100% | 100% | 100% | 100% | ★★★ |

The cost of the wins, every monster together (clean: no one dead and at most 4 injury tiers carried home):

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 42% | 14% | 0.68 | 4.08 | 0.31 |
| All C | 62% | 27% | 0.47 | 3.82 | 0.25 |
| All B | 83% | 43% | 0.30 | 3.86 | 0.22 |
| All A | 97% | 72% | 0.15 | 3.12 | 0.11 |
| All S | 98% | 79% | 0.12 | 2.47 | 0.07 |
| All SS | 100% | 76% | 0.11 | 2.97 | 0.09 |

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 0, SS 0.
