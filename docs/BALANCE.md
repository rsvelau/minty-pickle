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

2026-12-27 · 4 games per cell (1440 games) · expert bots · 4 investigators

(Older than the cards: after this run the Shade family and four others were made harder and 17 re-rated, 2026-12-27; "Card" has
the new stars, the win rates are from before. docs/PLAYTEST.md has the newer ones. The White Lady has a new
ending since, the Vows, 2026-12-28: D 45%, C 83%, B and up 100%.)

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★★★ | 25% | 0% | 100% | 100% | 100% | 100% | ★★★ |
| Malformed Werewolf | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 100% | 50% | 100% | ★★★★ |
| Barghest | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pack of Barghests | ★★★★ | 50% | 75% | 25% | 50% | 100% | 100% | ★★ |
| Alpha Pack of Barghests | ★★★★★ | 0% | 50% | 75% | 75% | 75% | 100% | ★★★ |
| Hellhounds | ★★★ | 25% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Skinwalker | ★★ | 75% | 100% | 100% | 100% | 100% | 100% | ★ |
| Wendigo | ★★★★ | 75% | 50% | 100% | 100% | 100% | 100% | ★ |
| Banshee | ★★★ | 25% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Ushi-Oni | ★★ | 75% | 100% | 100% | 100% | 100% | 100% | ★ |
| Redcap | ★★★ | 0% | 75% | 75% | 100% | 100% | 100% | ★★ |
| Goblin | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Red Monarch | ★★★★★ | 0% | 0% | 0% | 50% | 100% | 100% | ★★★★★ |
| Poltergeist | ★★ | 50% | 75% | 75% | 100% | 100% | 100% | ★★ |
| White Lady | ★★ | 50% | 75% | 100% | 100% | 100% | 100% | ★★ |
| Strigoi | ★★★ | 0% | 75% | 100% | 100% | 100% | 100% | ★★ |
| Adze | ★★★★ | 0% | 25% | 100% | 100% | 100% | 100% | ★★★ |
| Shadow People | ★★★ | 50% | 50% | 25% | 100% | 100% | 100% | ★★★★ |
| Shambler | ★★★★ | 75% | 100% | 75% | 100% | 100% | 100% | ★ |
| Lesser Rakshasa | ★★★★ | 50% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Shade | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Mare | ★★ | 25% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Mother of Mares | ☠ | 0% | 0% | 0% | 100% | 100% | 100% | ★★★★ |
| Dullahan | ★★ | 0% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Death Coach | ★★★★ | 0% | 25% | 25% | 100% | 100% | 100% | ★★★★ |
| Preta | ★★ | 75% | 75% | 100% | 100% | 100% | 100% | ★ |
| Hungry Host | ★★★★ | 0% | 0% | 50% | 100% | 100% | 100% | ★★★★ |
| Ankou | ★★★ | 25% | 25% | 100% | 100% | 100% | 100% | ★★★ |
| Lantern Man | ★ | 75% | 100% | 100% | 100% | 100% | 100% | ★ |
| Kappa | ★ | 75% | 100% | 100% | 100% | 100% | 100% | ★ |
| Duppy | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Pontianak | ★ | 75% | 50% | 100% | 100% | 100% | 100% | ★ |
| Jiangshi | ★★★ | 25% | 50% | 100% | 75% | 75% | 100% | ★★★ |
| Ghūl | ★★ | 75% | 75% | 100% | 100% | 100% | 100% | ★ |
| Golem | ★★ | 25% | 75% | 100% | 100% | 100% | 100% | ★★ |
| Clockwork Golem | ★★★★ | 0% | 25% | 25% | 100% | 100% | 100% | ★★★★ |
| Weeping Kappa | ★★★ | 0% | 0% | 100% | 100% | 100% | 100% | ★★★ |
| Kuchisake-onna | ★★★ | 50% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Manananggal | ★★★ | 0% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| La Llorona | ★★ | 75% | 75% | 100% | 100% | 100% | 100% | ★ |
| Gremlin | ★ | 75% | 100% | 100% | 100% | 100% | 100% | ★ |
| Gremlin Swarm | ★★★ | 0% | 50% | 75% | 100% | 100% | 100% | ★★★ |
| Aswang | ★★★ | 0% | 50% | 75% | 100% | 100% | 100% | ★★★ |
| Pishtaco | ★★★ | 0% | 75% | 100% | 100% | 100% | 100% | ★★ |
| Sluagh | ★★★ | 0% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Corrupted Yaksha | ★★★ | 50% | 0% | 75% | 100% | 100% | 100% | ★★★ |
| Ahool | ★★★ | 25% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Kelpie | ★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Night Hag | ★★★ | 0% | 25% | 75% | 100% | 100% | 100% | ★★★ |
| Erlking | ★★★ | 50% | 25% | 50% | 100% | 100% | 100% | ★★★★ |
| Nachzehrer | ★★★ | 0% | 75% | 100% | 100% | 100% | 100% | ★★ |
| Gloam | ★★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Twin Shades | ★★★ | 75% | 75% | 100% | 100% | 100% | 100% | ★ |
| Snuffer | ★★★★ | 25% | 50% | 100% | 100% | 100% | 100% | ★★★ |
| Umbra | ★★★★★ | 0% | 0% | 25% | 100% | 100% | 100% | ★★★★ |
| Long Dark | ☠ | 0% | 0% | 0% | 75% | 75% | 100% | ★★★★ |
| Hidebehind | ★★ | 75% | 100% | 100% | 100% | 100% | 100% | ★ |
| Kage-onna | ★★★ | 100% | 100% | 100% | 100% | 100% | 100% | ★ |
| Borrowed Shadow | ★★★★ | 75% | 75% | 100% | 100% | 100% | 100% | ★ |

The cost of the wins, every monster together (clean: no one dead and at most 4 injury tiers carried home):

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 41% | 13% | 0.50 | 5.04 | 0.29 |
| All C | 60% | 18% | 0.50 | 4.33 | 0.34 |
| All B | 82% | 37% | 0.31 | 4.24 | 0.21 |
| All A | 97% | 66% | 0.17 | 3.51 | 0.13 |
| All S | 98% | 79% | 0.16 | 2.75 | 0.04 |
| All SS | 100% | 70% | 0.15 | 3.71 | 0.17 |

Anomalies (stuck or broken games): D 0, C 0, B 0, A 0, S 0, SS 0.
