# Playtests (bot games)

> **Balance priority (designer's rule).** The game is designed for **4 investigators**, and 4-player balance
> matters most for the full release: tune every monster at 4 players first (target: under 90% for the expert
> bots), then check the smaller teams. When a monster is too soft for a full table, prefer a **"With 4
> investigators"** rule on its card (`fourPlayers` in cards/monsters.js: more action dice, more health, harder
> swarms...) over changing its printed stats, so solo to 3 players play as printed. Plain health rarely helps
> (a team of four burns through it); more threat does.

`node tools/playtest.mjs [games per setup] [monsters|all] [team sizes]` plays whole games headless on
Hawthorn Bend: Scouting, investigating, midnight, the monster's turns, objectives, to a win, a wipe, or
round 60 ("undecided"). It also watches for crashes, stuck games, players or monsters off the board and
impossible health. Add `TRACE=1` for every log line.

`BOT=expert` plays a team that knows every rule (not which monster was drawn: that it still works out
from the evidence): it attacks with whatever does the most through toughness, favouring the monster's
weaknesses and the highest die; sizes its Defense to the damage the monster has declared (rolling white
dice from reserve when short); spends spare Obols on Equipment before midnight; and risks naming between
the last two suspects just before midnight. `TUNE='{"werewolf":{"toughness":3}}'` tries card changes for
that run only.

**The bot** (default) plays like a cautious beginner: before midnight it walks to the nearest unused marker and
investigates; then it follows the monster's objective script (collect, deliver, upgrade, cleanse,
escape, hold, destroy, defend) or hunts the monster; it fetches a key when its goal is locked away;
it uses any "Use now" skill that hurts the monster (or heals it), crafts heals, moves only as far as it
needs, fills its Defense slots when the monster's declared actions threaten it (keeping a die to attack
with when it's beside the monster), names the monster as soon as the evidence fits only one, keeps a 6
back for the Poltergeist's anchors, relights candles, stands with an Adze victim a swarm is flying at
(only once the Nest has risen, the nearest bot, never counting on a human seat; one stays on the Nest), and
avoids lit spaces while the Shadow People hunt. It doesn't plan around the monster's declared moves or
play its team as one.
Follow streets is off for the bot (its routes don't know the road's lanes; every marker is reachable
either way). **Win rates measure this bot, not good players**: read them as relative difficulty.

## Kage-onna: A Doorway That Repeats for A Hollow Body (2026-12-30)
Expert bots, 4 players, 10 games a row, the same seeds. New evidence: D 30%, C 60%, B 100%, A 100%, S 100% (clean wins 0, 1, 8, 10, 10).
The old evidence on the same games: D 20%, C 50%, B 100%. Those who share clues with her don't change: Shadow People C 70% / 70%, Lesser
Rakshasa C 30% / 30%, Borrowed Shadow B 60% / 60% (new / old). Still ★★★.

## The White Lady's Vows (2026-12-28)

The designer chose The Vows (`src/game/vows.js`) over two other new endings, because no number told D from C in her nights (below).
Three vows in place of the 3-round vigil; back to 1 action die (her "With 4 investigators" rule is gone). A broken vow costs
the dice and brings Regret, no more. Target 11 with four left (9, 6, 4 for three, two, one). 4 investigators, expert bots, new games:

| Grade | Games | Wins | Clean wins | Dead / tiers / Death's Door a win |
|---|---|---|---|---|
| D | 40 | 45% | 6 of 18 | 0.1 / 5.6 / 0.0 |
| C | 40 | 83% | 16 of 33 | 0.1 / 4.7 / 0.2 |
| B | 20 | 100% | 12 of 20 | 0.1 / 3.8 / 0.2 |
| A, S, SS | 20 each | 100% | all | 0.0 / 1.6 / 0.0 |

- **It fits ★★**, and wins are much cleaner than with her second die (2 clean wins in 40 for D).
- **Sensitive to the target** (D / C, 20 games a cell): 10: 80% / 90%; 11: 55% / 85% and 35% / 80%; 12: 0% / 85%.
- **Smaller teams** (D / C, 10 games): 1: 30% / 30%; 2: 40% / 70%; 3: 30% / 80%.
- **Added in testing: the Church's doors stay open** once the ceremony begins. Shut out by Infatuation, teams waited ten rounds and
  more for a 6 to force the door, whatever their grade.
- **The bots** give to the vow before anything else when the team can reach the target, gather outside the Church until enough
  of them are near, and no longer spend dice on blows that can't hurt her (unless they blind her).

## Four easy monsters made harder, the Shambler back to ★★★★ (2026-12-27)

The designer: tougher numbers for the four monsters still under their stars, and the Shambler difficult again (it is a Cleanup
in one A and three S Operations). All are "With 4 investigators" rules; the Jiangshi stays at ★★★. On games not used
to choose the numbers, except the Poltergeist's and Shambler's, which pool those too:

| Monster | Stars | Change | Games a grade | Below | Own grade |
|---|---|---|---|---|---|
| Poltergeist | ★★ | its hits deal 1 more | 50 | D 60% | C 78% |
| White Lady | ★★ | 1 → 2 action dice | 40 | D 80% | C 68% (B 100%) |
| Adze | ★★★★ | Nest 60 → 90 health | 45 | B 67% | A 96% |
| Shambler | ★★ → ★★★★ | 5 spaces at midnight (was 4), bursts after 14 turns (was 12) | 45 | B 56% | A 82% (C 20%, S 76% of 25) |

- **The bots were stuck in the White Lady's nights**: with the Church's doors slammed, a relic's carrier went to the nearest
  blocked door of the town and stood there. They now go to the door on their way (bot.js shutStep). Her older results
  (D 95%, C 65%) were measured with that.
- **She doesn't tell D from C**: in nearly every trial D teams did as well as C or better. What decides the night is carrying three things
  through shut doors, not her blows. Tried with the bots mended, 24 to 30 games a grade (D / C): 1 more damage 83% / 67%;
  Wrath 4 dice and 1 more 88% / 79%; Wrath on 3-5, 4 dice, with Regret 2 dice 79% / 79%; a vigil of 5 rounds 92% / 71%, of 6
  88% / 71%. The second die is the closest, and costs the most: 0.7 dead a win for D, 2 clean wins in 40 games.
- Trials: Poltergeist 1 more die: C 40%, D 20%; hits +2: D 47%, C 63% (30). Adze 80 health: B 70% (10). Shambler (B / A): 5 spaces, burst 12:
  90% / 100%; growing 1 a turn: 30% / 50%; 6 spaces and 1 a turn, 14 turns: 20% / 60%.
- Mended: two of the Poltergeist's attacks waiting on one Salt item would have crashed the game (it can't happen with one die).

## The re-rating, and four monsters made harder (2026-12-27)

The designer's yes to: harder numbers for the Gloam (30 health, 2 dice), Kage-onna (28, 3) and the Borrowed Shadow (58, 5)
with 4 investigators; the same kind of rule for four monsters two stars too easy: Wendigo 32 health, 3 dice; Lesser
Rakshasa 26, 3; Prime Werewolf 5 dice; Mother of Mares 72, 6 dice; the Erlking ★★ to ★★★; and new stars for the
one-star misses that missed again on new games.

**A new rating changes the monster**: its stars set the Attack Obols (attackTiers.js), so an easier rating makes the night
easier still and a harder one harder. These runs are at the new stars, on games never tuned on (`FROM=400`, `500`).
"Below" is the grade that should win under 75%. Cost: dead / injury tiers / at Death's Door per win.

| Monster | New stars | Games a grade | Below | Clean | Cost | Own grade | Clean | Cost |
|---|---|---|---|---|---|---|---|---|
| Gloam | ★★ | 20 | D 60% | 35% | 0.3 / 4.0 / 0.5 | C 100% | 50% | 0.3 / 3.7 / 0.1 |
| Poltergeist | ★★ | 20 | D 75% | 25% | 0.3 / 4.9 / 0.3 | C 85% | 45% | 0.2 / 2.9 / 0.2 |
| Shambler | ★★ | 20 | D 85% | 80% | 0.0 / 2.8 / 0.0 | C 95% | 85% | 0.0 / 2.4 / 0.1 |
| Skinwalker | ★★ | 20 | D 65% | 35% | 0.3 / 4.5 / 0.3 | C 90% | 45% | 0.3 / 4.8 / 0.4 |
| Ushi-Oni | ★★ | 20 | D 55% | 10% | 1.2 / 3.0 / 0.0 | C 85% | 55% | 0.5 / 2.6 / 0.0 |
| White Lady | ★★ | 20 | D 95% | 25% | 0.3 / 5.1 / 0.3 | C 65% | 10% | 0.2 / 6.5 / 0.5 |
| Ahool | ★★★ | 20 | C 60% | 10% | 0.3 / 5.8 / 0.3 | B 90% | 35% | 0.3 / 4.6 / 0.3 |
| Ankou | ★★★ | 20 | C 70% | 10% | 1.5 / 4.3 / 0.5 | B 85% | 5% | 0.8 / 5.8 / 0.9 |
| Corrupted Yaksha | ★★★ | 20 | C 70% | 20% | 0.3 / 5.1 / 0.5 | B 90% | 40% | 0.2 / 4.3 / 0.3 |
| Erlking | ★★★ | 20 | C 70% | 25% | 0.6 / 3.9 / 0.4 | B 95% | 45% | 0.5 / 3.4 / 0.3 |
| Jiangshi | ★★★ | 50 | C 58% | 16% | 0.3 / 5.7 / 0.6 | B 68% | 22% | 0.2 / 4.7 / 0.2 |
| Kage-onna | ★★★ | 20 | C 60% | 30% | 0.3 / 4.3 / 0.2 | B 95% | 45% | 0.2 / 3.8 / 0.3 |
| Kuchisake-onna | ★★★ | 20 | C 55% | 25% | 0.5 / 4.8 / 0.7 | B 100% | 65% | 0.0 / 3.8 / 0.3 |
| Manananggal | ★★★ | 20 | C 70% | 25% | 0.7 / 4.0 / 0.3 | B 85% | 40% | 0.1 / 4.6 / 0.4 |
| Night Hag | ★★★ | 20 | C 40% | 10% | 0.5 / 4.6 / 0.6 | B 85% | 10% | 0.7 / 4.6 / 0.4 |
| Adze | ★★★★ | 50 | B 86% | 48% | 0.1 / 4.5 / 0.3 | A 100% | 90% | 0.0 / 2.6 / 0.1 |
| Borrowed Shadow | ★★★★ | 20 | B 55% | 20% | 0.8 / 3.5 / 0.4 | A 100% | 50% | 0.3 / 3.0 / 0.3 |
| Lesser Rakshasa | ★★★★ | 20 | B 60% | 25% | 0.3 / 4.2 / 0.3 | A 100% | 70% | 0.3 / 2.7 / 0.2 |
| Pack of Barghests | ★★★★ | 20 | A 75% | 10% | 2.3 / 2.1 / 0.1 | S 80% | 10% | 1.8 / 2.6 / 0.1 |
| Wendigo | ★★★★ | 20 | B 50% | 25% | 0.1 / 4.5 / 0.1 | A 100% | 90% | 0.1 / 2.5 / 0.1 |
| Alpha Pack of Barghests | ★★★★★ | 20 | A 65% | 0% | 2.2 / 2.3 / 0.1 | S 100% | 10% | 2.1 / 1.6 / 0.1 |
| Red Monarch | ★★★★★ | 20 | A 60% | 35% | 0.3 / 2.7 / 0.1 | S 95% | 65% | 0.2 / 2.7 / 0.2 |
| Mother of Mares | ☠ | 30 | S 60% | 37% | 0.7 / 2.8 / 0.2 | SS 80% | 30% | 0.6 / 3.5 / 0.3 |
| Prime Werewolf | ☠ | 20 | S 80% | 50% | 0.5 / 2.4 / 0.1 | SS 100% | 55% | 0.2 / 3.9 / 0.3 |

- The Pack of Barghests' two columns are A, its own grade, and S. The Prime Werewolf's S teams won 70% over 40 games.
- **Kept their stars** (the miss was chance): Mare, La Llorona (★★), Shadow People (★★★), Werewolf (★★★★; B 70%).
- **Still off, for the designer** (since made harder: the section above): the White Lady, the Shambler and the Poltergeist are won by D teams (★ by the rule);
  the Adze by B teams (★★★ by the rule). The Jiangshi is short of 75% at B.
- Skinwalker and Ushi-Oni are ★★ now, so a Devastating Attack no longer raises them (it takes ★3-4 raiders).
- Trials: Wendigo 40 health, 4 dice: A 70%. Lesser Rakshasa 36, 4: A 60%. Prime Werewolf 44, 5: SS 70%; 37, 5: S 77%, SS 83%
  (no different from 32). Mother of Mares 80, 6: SS 60%; 64, 6: S 73% over 40 games.

## The Shade family, second balance run, and the older monsters at 10 games a grade (2026-12-27)

The designer's numbers went on as "With 4 investigators" rules, and the Long Dark got its new rule (untouchable while any of
its family is left; a quarter each round). Two more changes came out of testing it: its first quarter goes dark as it rises
(an S team had killed it before any of its family came), and the dark gives each of its family back once (teams with few
lights killed the same Shades for ever: 60% at S and SS whatever the numbers).

**Every run of tools/playtest.mjs plays the same seeds**, so running it again proves nothing: `FROM=100` plays other games.

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Shade | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Gloam | ★★ | 70% | 100% | 100% | 100% | 100% | 100% | ★★ |
| Twin Shades | ★★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Snuffer | ★★★★ | 10% | 30% | 70% | 100% | 100% | 100% | ★★★★ |
| Umbra | ★★★★★ | 0% | 0% | 0% | 60% | 100% | 100% | ★★★★★ |
| Long Dark | ☠ | 0% | 10% | 0% | 80% | 90% | 70% | ★★★★ |
| Hidebehind | ★★ | 70% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Kage-onna | ★★★ | 40% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Borrowed Shadow | ★★★★ | 50% | 60% | 70% | 100% | 100% | 100% | ★★★★ |

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 40% | 16% | 0.48 | 3.73 | 0.14 |
| All C | 58% | 26% | 0.50 | 3.14 | 0.12 |
| All B | 71% | 44% | 0.27 | 3.20 | 0.13 |
| All A | 93% | 66% | 0.23 | 2.95 | 0.13 |
| All S | 99% | 86% | 0.10 | 2.55 | 0.06 |
| All SS | 97% | 76% | 0.06 | 3.14 | 0.16 |

Fresh games (`FROM=100`, 20 each) at the grades that decide the stars:

| Monster | Patch | Team | Wins | Clean | Cost (dead / tiers / Death's Door per win) |
|---|---|---|---|---|---|
| borrowed-shadow | `fresh` | A | 20 | 15 | 0.3 / 2.2 / 0.0 |
| borrowed-shadow | `fresh` | B | 18 | 10 | 0.3 / 4.1 / 0.3 |
| gloam | `fresh` | C | 19 | 13 | 0.3 / 2.9 / 0.2 |
| gloam | `fresh` | D | 16 | 5 | 0.6 / 3.6 / 0.4 |
| hidebehind | `fresh` | C | 18 | 10 | 0.4 / 3.2 / 0.2 |
| hidebehind | `fresh` | D | 8 | 3 | 0.8 / 2.4 / 0.1 |
| kage-onna | `fresh` | B | 20 | 10 | 0.1 / 3.6 / 0.1 |
| kage-onna | `fresh` | C | 16 | 9 | 0.3 / 2.9 / 0.1 |
| long-dark | `fresh` | A | 11 | 5 | 0.9 / 3.2 / 0.2 |
| long-dark | `fresh` | S | 16 | 9 | 0.7 / 2.7 / 0.1 |
| long-dark | `fresh` | SS | 17 | 12 | 0.6 / 2.2 / 0.0 |
| snuffer | `fresh` | A | 19 | 13 | 0.3 / 2.5 / 0.0 |
| snuffer | `fresh` | B | 12 | 5 | 0.2 / 4.5 / 0.3 |
| twin-shades | `fresh` | B | 19 | 10 | 0.3 / 3.9 / 0.2 |
| twin-shades | `fresh` | C | 15 | 5 | 0.6 / 3.7 / 0.2 |
| umbra | `fresh` | A | 11 | 4 | 0.5 / 3.4 / 0.3 |
| umbra | `fresh` | S | 18 | 11 | 0.3 / 1.9 / 0.0 |

The Gloam, Kage-onna and the Borrowed Shadow come out a little easy on fresh games. Tried (`FROM=200`, 30 each), not on the
cards yet:

| Monster | Patch | Team | Wins | Clean | Cost (dead / tiers / Death's Door per win) |
|---|---|---|---|---|---|
| borrowed-shadow | `{"fourPlayers":{"dice":3,"hp":46}}` | A | 29 | 24 | 0.1 / 2.5 / 0.1 |
| borrowed-shadow | `{"fourPlayers":{"dice":3,"hp":46}}` | B | 23 | 5 | 0.8 / 3.7 / 0.3 |
| borrowed-shadow | `{"fourPlayers":{"dice":3,"hp":58}}` | A | 29 | 21 | 0.1 / 2.9 / 0.2 |
| borrowed-shadow | `{"fourPlayers":{"dice":3,"hp":58}}` | B | 21 | 5 | 0.8 / 4.3 / 0.4 |
| gloam | `{"fourPlayers":{"dice":1,"hp":30}}` | C | 24 | 13 | 0.2 / 3.8 / 0.3 |
| gloam | `{"fourPlayers":{"dice":1,"hp":30}}` | D | 17 | 5 | 0.7 / 4.1 / 0.4 |
| kage-onna | `{"fourPlayers":{"dice":2,"hp":28}}` | B | 28 | 10 | 0.3 / 4.0 / 0.3 |
| kage-onna | `{"fourPlayers":{"dice":2,"hp":28}}` | C | 13 | 3 | 1.2 / 3.1 / 0.2 |

The 32 older monsters whose stars the 4-game run had disagreed with, at 10 games a grade (no star changed):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Werewolf | ★★★★ | 10% | 30% | 90% | 100% | 100% | 100% | ★★★ |
| Prime Werewolf | ☠ | 0% | 0% | 0% | 90% | 60% | 100% | ★★★★ |
| Pack of Barghests | ★★★ | 50% | 60% | 10% | 80% | 90% | 100% | ★★★★ |
| Alpha Pack of Barghests | ☠ | 10% | 50% | 60% | 70% | 80% | 100% | ★★★★★ |
| Skinwalker | ★★★ | 60% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Wendigo | ★★★★ | 60% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Banshee | ★★★ | 40% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Ushi-Oni | ★★★ | 50% | 80% | 90% | 100% | 100% | 100% | ★★ |
| Redcap | ★★★ | 20% | 70% | 80% | 100% | 100% | 100% | ★★★ |
| Red Monarch | ☠ | 0% | 0% | 0% | 40% | 100% | 100% | ★★★★★ |
| Poltergeist | ★★★ | 60% | 90% | 90% | 100% | 100% | 100% | ★★ |
| White Lady | ★★★ | 40% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Strigoi | ★★★ | 0% | 50% | 80% | 100% | 100% | 100% | ★★★ |
| Adze | ★★★★★ | 0% | 30% | 60% | 100% | 100% | 100% | ★★★★ |
| Shadow People | ★★★ | 70% | 40% | 70% | 100% | 100% | 100% | ★★★★ |
| Shambler | ★★★ | 70% | 90% | 90% | 100% | 100% | 80% | ★★ |
| Lesser Rakshasa | ★★★★ | 60% | 90% | 100% | 100% | 100% | 100% | ★★ |
| Mare | ★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Mother of Mares | ☠ | 0% | 0% | 0% | 80% | 100% | 100% | ★★★★ |
| Preta | ★★ | 50% | 80% | 90% | 100% | 100% | 100% | ★★ |
| Ankou | ★★ | 40% | 40% | 90% | 100% | 100% | 100% | ★★★ |
| Jiangshi | ★★ | 40% | 50% | 100% | 80% | 80% | 100% | ★★★ |
| Ghūl | ★★ | 40% | 80% | 100% | 100% | 100% | 100% | ★★ |
| Kuchisake-onna | ★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Manananggal | ★★ | 20% | 70% | 90% | 100% | 100% | 100% | ★★★ |
| La Llorona | ★★ | 60% | 70% | 100% | 100% | 100% | 100% | ★★★ |
| Pishtaco | ★★★ | 20% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Corrupted Yaksha | ★★★★ | 40% | 50% | 90% | 100% | 100% | 100% | ★★★ |
| Ahool | ★★★★ | 40% | 50% | 90% | 100% | 100% | 100% | ★★★ |
| Night Hag | ★★★★ | 0% | 30% | 90% | 100% | 100% | 100% | ★★★ |
| Erlking | ★★ | 50% | 50% | 70% | 100% | 90% | 100% | ★★★★ |
| Nachzehrer | ★★★ | 0% | 50% | 100% | 100% | 100% | 100% | ★★★ |

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 33% | 8% | 0.72 | 4.48 | 0.29 |
| All C | 56% | 22% | 0.55 | 4.01 | 0.25 |
| All B | 79% | 38% | 0.28 | 4.22 | 0.27 |
| All A | 95% | 66% | 0.19 | 3.24 | 0.16 |
| All S | 97% | 79% | 0.18 | 2.52 | 0.07 |
| All SS | 99% | 73% | 0.19 | 3.07 | 0.13 |

## The Shade family, first balance run (2026-12-27)

10 games a grade, expert bots, 4 investigators, no TOC, Hawthorn Bend. Cards as first built; no card changed yet.

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Shade | ★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Gloam | ★★ | 90% | 100% | 100% | 100% | 100% | 100% | ★ |
| Twin Shades | ★★★ | 90% | 90% | 100% | 100% | 100% | 100% | ★ |
| Snuffer | ★★★★ | 30% | 60% | 100% | 100% | 100% | 100% | ★★★ |
| Umbra | ★★★★★ | 10% | 10% | 30% | 90% | 100% | 100% | ★★★★ |
| Long Dark | ☠ | 0% | 10% | 0% | 90% | 90% | 90% | ★★★★ |
| Hidebehind | ★★ | 80% | 100% | 100% | 100% | 100% | 100% | ★ |
| Kage-onna | ★★★ | 90% | 100% | 90% | 100% | 100% | 100% | ★ |
| Borrowed Shadow | ★★★★ | 80% | 90% | 100% | 100% | 100% | 100% | ★ |

| Team | Wins | Clean wins | Dead per win | Injury tiers home per win | At Death's Door per win |
|---|---|---|---|---|---|
| All D | 62% | 38% | 0.29 | 3.44 | 0.19 |
| All C | 73% | 50% | 0.20 | 3.16 | 0.07 |
| All B | 80% | 51% | 0.17 | 3.49 | 0.12 |
| All A | 98% | 79% | 0.04 | 2.94 | 0.06 |
| All S | 99% | 90% | 0.03 | 2.54 | 0.02 |
| All SS | 99% | 80% | 0.01 | 3.09 | 0.16 |

The full run of every monster (4 games a grade) is in docs/BALANCE.md. The 52 monsters that were there before the light
rework: 39/60/83/97/98/100% from D to SS, against 39/61/83/96/98/100% before it. No change overall.

**Levers tried** (`CARD=`, 10 games each, at the grade below the card's stars and at the stars' own grade; cost: dead /
tiers home / Death's Door per win). The Long Dark doesn't answer to numbers at S: it needs a change of rule.

| Monster | Patch | Team | Wins of 10 | Clean | Cost |
|---|---|---|---|---|---|
| borrowed-shadow | `{"badge":3}` | A | 10 | 8 | 0.2 / 2.6 / 0.0 |
| borrowed-shadow | `{"badge":3}` | B | 10 | 5 | 0.5 / 4.2 / 0.5 |
| borrowed-shadow | `{"hp":36}` | A | 10 | 9 | 0.0 / 3.4 / 0.2 |
| borrowed-shadow | `{"hp":36}` | B | 10 | 4 | 0.5 / 4.2 / 0.2 |
| gloam | `{"badge":2}` | C | 10 | 4 | 0.6 / 3.2 / 0.2 |
| gloam | `{"badge":2}` | D | 8 | 2 | 0.6 / 3.0 / 0.0 |
| gloam | `{"hp":24}` | C | 9 | 4 | 0.1 / 3.6 / 0.2 |
| gloam | `{"hp":24}` | D | 8 | 5 | 0.3 / 3.9 / 0.3 |
| hidebehind | `{"badge":2}` | C | 9 | 6 | 0.3 / 2.4 / 0.0 |
| hidebehind | `{"badge":2}` | D | 7 | 3 | 0.1 / 3.6 / 0.3 |
| hidebehind | `{"hp":28}` | C | 9 | 9 | 0.0 / 2.3 / 0.0 |
| hidebehind | `{"hp":28}` | D | 8 | 5 | 0.1 / 3.0 / 0.0 |
| kage-onna | `{"badge":2}` | B | 10 | 5 | 0.2 / 3.3 / 0.2 |
| kage-onna | `{"badge":2}` | C | 10 | 4 | 0.6 / 3.8 / 0.0 |
| kage-onna | `{"hp":28}` | B | 9 | 7 | 0.0 / 3.6 / 0.3 |
| kage-onna | `{"hp":28}` | C | 10 | 7 | 0.1 / 3.7 / 0.2 |
| long-dark | `{"badge":4}` | S | 10 | 7 | 0.1 / 3.9 / 0.1 |
| long-dark | `{"badge":4}` | SS | 9 | 7 | 0.0 / 3.3 / 0.1 |
| long-dark | `{"hp":60}` | S | 9 | 6 | 0.0 / 3.9 / 0.2 |
| long-dark | `{"hp":60}` | SS | 9 | 7 | 0.0 / 3.3 / 0.1 |
| snuffer | `{"badge":3}` | A | 10 | 7 | 0.0 / 3.4 / 0.1 |
| snuffer | `{"badge":3}` | B | 9 | 2 | 1.2 / 2.6 / 0.0 |
| snuffer | `{"hp":36}` | A | 10 | 9 | 0.0 / 3.1 / 0.0 |
| snuffer | `{"hp":36}` | B | 10 | 4 | 0.6 / 4.1 / 0.1 |
| twin-shades | `{"badge":2}` | B | 10 | 7 | 0.2 / 3.3 / 0.1 |
| twin-shades | `{"badge":2}` | C | 8 | 3 | 0.4 / 4.5 / 0.4 |
| twin-shades | `{"hp":16}` | B | 10 | 6 | 0.2 / 3.7 / 0.2 |
| twin-shades | `{"hp":16}` | C | 7 | 5 | 0.1 / 3.9 / 0.1 |
| umbra | `{"badge":4}` | A | 9 | 3 | 0.4 / 3.1 / 0.1 |
| umbra | `{"badge":4}` | S | 9 | 9 | 0.0 / 2.9 / 0.0 |
| umbra | `{"hp":42}` | A | 9 | 4 | 0.8 / 2.4 / 0.1 |
| umbra | `{"hp":42}` | S | 10 | 6 | 0.1 / 3.6 / 0.4 |
| borrowed-shadow | `{"badge":3,"hp":36}` | A | 10 | 8 | 0.2 / 2.6 / 0.0 |
| borrowed-shadow | `{"badge":3,"hp":36}` | B | 9 | 5 | 0.2 / 4.7 / 0.7 |
| borrowed-shadow | `{"badge":4,"hp":46}` | A | 10 | 6 | 0.4 / 2.9 / 0.2 |
| borrowed-shadow | `{"badge":4,"hp":46}` | B | 7 | 3 | 0.4 / 4.7 / 0.3 |
| gloam | `{"badge":2,"hp":24}` | C | 10 | 3 | 1.0 / 3.1 / 0.3 |
| gloam | `{"badge":2,"hp":24}` | D | 7 | 1 | 0.6 / 4.0 / 0.0 |
| hidebehind | `{"badge":2,"hp":26}` | C | 9 | 6 | 0.3 / 2.7 / 0.0 |
| hidebehind | `{"badge":2,"hp":26}` | D | 7 | 3 | 0.6 / 2.6 / 0.0 |
| kage-onna | `{"badge":2,"hp":28}` | B | 10 | 5 | 0.2 / 3.2 / 0.2 |
| kage-onna | `{"badge":2,"hp":28}` | C | 7 | 2 | 0.3 / 4.6 / 0.3 |
| kage-onna | `{"badge":3,"hp":36}` | B | 8 | 3 | 0.5 / 3.4 / 0.4 |
| kage-onna | `{"badge":3,"hp":36}` | C | 4 | 0 | 1.0 / 4.0 / 0.3 |
| long-dark | `{"badge":4,"hp":70}` | S | 10 | 5 | 0.3 / 4.0 / 0.1 |
| long-dark | `{"badge":4,"hp":70}` | SS | 9 | 6 | 0.4 / 2.9 / 0.2 |
| long-dark | `{"badge":5,"hp":80}` | S | 9 | 6 | 0.3 / 3.4 / 0.2 |
| long-dark | `{"badge":5,"hp":80}` | SS | 9 | 6 | 0.2 / 2.8 / 0.1 |
| snuffer | `{"badge":3,"hp":36}` | A | 10 | 7 | 0.0 / 3.8 / 0.2 |
| snuffer | `{"badge":3,"hp":36}` | B | 9 | 2 | 1.7 / 1.9 / 0.0 |
| snuffer | `{"badge":3,"hp":46}` | A | 10 | 7 | 0.0 / 4.0 / 0.4 |
| snuffer | `{"badge":3,"hp":46}` | B | 7 | 2 | 1.4 / 1.6 / 0.0 |
| twin-shades | `{"badge":2,"hp":14}` | B | 10 | 7 | 0.2 / 3.3 / 0.1 |
| twin-shades | `{"badge":2,"hp":14}` | C | 7 | 2 | 0.4 / 4.4 / 0.3 |
| twin-shades | `{"badge":2,"hp":18}` | B | 10 | 7 | 0.2 / 3.5 / 0.1 |
| twin-shades | `{"badge":2,"hp":18}` | C | 6 | 2 | 0.7 / 3.0 / 0.0 |
| umbra | `{"badge":4,"hp":45}` | A | 9 | 3 | 0.6 / 3.1 / 0.1 |
| umbra | `{"badge":4,"hp":45}` | S | 9 | 7 | 0.3 / 2.7 / 0.0 |
| umbra | `{"badge":5,"hp":55}` | A | 6 | 2 | 1.0 / 2.2 / 0.0 |
| umbra | `{"badge":5,"hp":55}` | S | 10 | 8 | 0.2 / 3.2 / 0.2 |

## Attack tiers and monster families: smoke test (2026-12-10, docs/ATTACK_TIERS_SPEC.md §10)

Not a balance run (the designer rebalances later; docs/BALANCE.md untouched). Expert bots, 4 players, `TEAM_GRADE=B`,
10 games a monster, `REPLAY=1`: **0 anomalies, every replay verified** (102 games, the 9 family monsters plus Adze,
Lesser Rakshasa and Wendigo). Old B column from docs/BALANCE.md (2026-12-06) for reference; 10 games move a row about
±15 points by chance.

| Monster | Stars | Bag (Sl/N/Sa/D) | B now | B before |
|---|---|---|---|---|
| Malformed Werewolf | ★ | 5/2/0/0 | 100% | 100% |
| Werewolf | ★★★★ | 0/6/1/0 | 90% | 70% |
| Prime Werewolf | ☠ | 0/3/3/1 | 0% | 0% |
| Barghest | ★ | 5/2/0/0 | 100% | 100% |
| Pack of Barghests | ★★★ | 0/7/0/0 | 50% | 80% |
| Alpha Pack of Barghests | ☠ | 0/3/3/1 | 40% | 90% |
| Goblin | ★ | 5/2/0/0 | 100% | 100% |
| Redcap | ★★★ | 0/7/0/0 | 80% | 80% |
| Red Monarch | ☠ | 0/3/3/1 | 0% | 0% |

Summons happen: a traced run (10 games each of Werewolf, Prime, Alpha Pack, Red Monarch at B) drew 53 Savage and 15
Devastating Attacks, raised 68 minions, and the team killed 61 of them. Two effects to watch in the balance run:
a family member can no longer be identified by its evidence before midnight while Normal Attacks fit all three (no
early objectives, no skip to midnight: the Pack of Barghests, all Normal, never is); and a Devastating Attack raises a
★★★-★★★★ raider before midnight (a Wendigo in the Alpha Pack's hunt).

## Results (2026-11-26, improved bot, 12 games per monster and team size, 624 games, no anomalies)

Wins by team size: 18% solo, 41% with 2, 44% with 3, 55% with 4.

| Monster | Team | Win | Loss | Undecided | Avg rounds | Avg dead | Objective done |
|---|---|---|---|---|---|---|---|
| Werewolf | 1 | 0 | 12 | 0 | 17.2 | 1.0 | 0 |
| Werewolf | 2 | 2 | 10 | 0 | 17.2 | 1.8 | 0 |
| Werewolf | 3 | 4 | 8 | 0 | 17.1 | 2.3 | 0 |
| Werewolf | 4 | 6 | 6 | 0 | 17.8 | 2.0 | 0 |
| Barghest | 1 | 9 | 2 | 1 | 19.4 | 0.2 | 9 |
| Barghest | 2 | 12 | 0 | 0 | 21.6 | 0.1 | 12 |
| Barghest | 3 | 12 | 0 | 0 | 17.3 | 0.3 | 12 |
| Barghest | 4 | 12 | 0 | 0 | 13.2 | 0.3 | 12 |
| Hellhounds | 1 | 2 | 10 | 0 | 15.7 | 0.8 | 4 |
| Hellhounds | 2 | 7 | 5 | 0 | 14.5 | 0.8 | 11 |
| Hellhounds | 3 | 7 | 5 | 0 | 15.3 | 2.1 | 12 |
| Hellhounds | 4 | 11 | 1 | 0 | 13.7 | 1.0 | 12 |
| Skinwalker | 1 | 2 | 10 | 0 | 17.3 | 0.8 | 0 |
| Skinwalker | 2 | 5 | 7 | 0 | 19.4 | 1.3 | 0 |
| Skinwalker | 3 | 8 | 4 | 0 | 18.3 | 1.3 | 0 |
| Skinwalker | 4 | 9 | 3 | 0 | 17.5 | 1.5 | 0 |
| Wendigo | 1 | 2 | 10 | 0 | 15.8 | 0.8 | 0 |
| Wendigo | 2 | 6 | 5 | 1 | 20.2 | 1.1 | 0 |
| Wendigo | 3 | 7 | 5 | 0 | 17.8 | 1.3 | 0 |
| Wendigo | 4 | 7 | 4 | 1 | 18.6 | 1.7 | 0 |
| Banshee | 1 | 6 | 5 | 1 | 36.9 | 0.6 | 5 |
| Banshee | 2 | 11 | 1 | 0 | 42.5 | 0.3 | 7 |
| Banshee | 3 | 5 | 3 | 4 | 41.6 | 0.9 | 2 |
| Banshee | 4 | 6 | 3 | 3 | 41.4 | 1.9 | 3 |
| Ushi-Oni | 1 | 0 | 11 | 1 | 21.2 | 0.9 | 0 |
| Ushi-Oni | 2 | 1 | 10 | 1 | 21.6 | 1.8 | 0 |
| Ushi-Oni | 3 | 4 | 8 | 0 | 18.4 | 2.2 | 0 |
| Ushi-Oni | 4 | 7 | 3 | 2 | 25.9 | 2.0 | 0 |
| Redcap | 1 | 0 | 12 | 0 | 18.3 | 1.0 | 0 |
| Redcap | 2 | 2 | 8 | 2 | 26.1 | 1.5 | 0 |
| Redcap | 3 | 4 | 7 | 1 | 25.6 | 2.2 | 0 |
| Redcap | 4 | 6 | 6 | 0 | 20.3 | 2.2 | 0 |
| Poltergeist | 1 | 0 | 12 | 0 | 21.3 | 1.0 | 0 |
| Poltergeist | 2 | 0 | 11 | 1 | 29.8 | 1.9 | 0 |
| Poltergeist | 3 | 5 | 6 | 1 | 25.1 | 1.7 | 5 |
| Poltergeist | 4 | 6 | 6 | 0 | 21.9 | 2.0 | 6 |
| White Lady | 1 | 4 | 5 | 3 | 46.3 | 0.4 | 4 |
| White Lady | 2 | 10 | 0 | 2 | 61.0 | 0.3 | 10 |
| White Lady | 3 | 9 | 2 | 1 | 44.3 | 1.8 | 9 |
| White Lady | 4 | 8 | 2 | 2 | 46.2 | 1.8 | 8 |
| Strigoi | 1 | 0 | 12 | 0 | 20.1 | 1.0 | 5 |
| Strigoi | 2 | 4 | 7 | 1 | 22.4 | 1.3 | 8 |
| Strigoi | 3 | 2 | 9 | 1 | 24.7 | 2.4 | 10 |
| Strigoi | 4 | 4 | 6 | 2 | 29.4 | 2.6 | 11 |
| Adze | 1 | 0 | 12 | 0 | 14.3 | 1.0 | 0 |
| Adze | 2 | 0 | 12 | 0 | 15.1 | 2.0 | 0 |
| Adze | 3 | 0 | 12 | 0 | 14.4 | 3.0 | 0 |
| Adze | 4 | 0 | 12 | 0 | 13.9 | 4.0 | 0 |
| Shadow People | 1 | 3 | 5 | 4 | 41.6 | 0.4 | 3 |
| Shadow People | 2 | 4 | 3 | 5 | 49.3 | 0.9 | 4 |
| Shadow People | 3 | 1 | 3 | 8 | 48.9 | 1.5 | 1 |
| Shadow People | 4 | 4 | 5 | 3 | 38.4 | 2.7 | 4 |

## Bug found and fixed
- **An objective finished before midnight didn't count.** Once the evidence names the monster, its
  objective markers appear and can be done before it rises; finishing one then (holy water to the
  Hellhounds' Lair, a Poltergeist anchor...) was silently ignored, so the monster still rose and
  respawned as if nothing had been done. It now counts (and a monster nothing can wear down is beaten
  by its objective alone, even before it rises).

## What stands out (balance)
- **Adze: 0%.** The victims appear only at midnight, scattered over the map, and the swarms strike that
  same round; two usually die before anyone can reach them, and each death hits everyone (die × dead).
  Every game is a wipe by round ~14, even with someone sent to each victim.
- **Werewolf, Redcap, Ushi-Oni: ~25%.** High toughness against one-die weapons; most hits do 0-2.
- **Strigoi: 21%.** Drain finds the Cosor holder every round and exhausts their best defense die for good.
- **Shadow People: 25%, 42% undecided.** Candles go out half the time in the dark and lit streets are
  dangerous; many games run out the clock.
- **Barghest 94%, White Lady 65%, Banshee 58%, Hellhounds 56%:** the objective fights are the winnable
  ones once the objective can be worked on.

## Expert teams (BOT=expert, 2026-11-26, 12 games per monster and team size)

Overall by monster: Barghest 97%, Hellhounds 72%, Banshee 72%, White Lady 70%, Wendigo 66%, Skinwalker
62%, Redcap 50%, Ushi-Oni 47%, Werewolf 45%, Strigoi 43%, Poltergeist 41%, Shadow People 31%, Adze 0%.
Solo and two-player teams are far behind three and four.

| Monster | Team | Win | Loss | Undecided | Avg rounds | Avg dead | Objective done |
|---|---|---|---|---|---|---|---|
| Werewolf | 1 | 1 | 11 | 0 | 17.0 | 0.9 | 0 |
| Werewolf | 2 | 4 | 8 | 0 | 17.6 | 1.3 | 0 |
| Werewolf | 3 | 10 | 2 | 0 | 15.6 | 0.7 | 0 |
| Werewolf | 4 | 7 | 5 | 0 | 16.7 | 1.8 | 0 |
| Barghest | 1 | 11 | 0 | 1 | 19.1 | 0.0 | 11 |
| Barghest | 2 | 12 | 0 | 0 | 21.6 | 0.1 | 12 |
| Barghest | 3 | 12 | 0 | 0 | 17.4 | 0.3 | 12 |
| Barghest | 4 | 12 | 0 | 0 | 13.1 | 0.3 | 12 |
| Hellhounds | 1 | 3 | 9 | 0 | 15.4 | 0.8 | 4 |
| Hellhounds | 2 | 9 | 3 | 0 | 14.3 | 0.6 | 11 |
| Hellhounds | 3 | 11 | 1 | 0 | 14.1 | 0.9 | 12 |
| Hellhounds | 4 | 12 | 0 | 0 | 13.3 | 0.4 | 12 |
| Skinwalker | 1 | 2 | 10 | 0 | 16.4 | 0.8 | 0 |
| Skinwalker | 2 | 7 | 5 | 0 | 17.2 | 0.8 | 0 |
| Skinwalker | 3 | 10 | 2 | 0 | 15.0 | 0.6 | 0 |
| Skinwalker | 4 | 11 | 1 | 0 | 14.6 | 0.4 | 0 |
| Wendigo | 1 | 2 | 10 | 0 | 15.9 | 0.8 | 0 |
| Wendigo | 2 | 10 | 1 | 1 | 18.5 | 0.3 | 0 |
| Wendigo | 3 | 11 | 1 | 0 | 13.9 | 0.3 | 0 |
| Wendigo | 4 | 9 | 2 | 1 | 18.4 | 1.1 | 0 |
| Banshee | 1 | 8 | 4 | 0 | 39.3 | 0.6 | 7 |
| Banshee | 2 | 11 | 1 | 0 | 42.2 | 0.3 | 7 |
| Banshee | 3 | 9 | 1 | 2 | 33.4 | 0.8 | 3 |
| Banshee | 4 | 7 | 1 | 4 | 36.3 | 1.3 | 2 |
| Ushi-Oni | 1 | 1 | 10 | 1 | 21.8 | 0.8 | 0 |
| Ushi-Oni | 2 | 3 | 8 | 1 | 21.1 | 1.5 | 0 |
| Ushi-Oni | 3 | 10 | 2 | 0 | 16.5 | 0.9 | 0 |
| Ushi-Oni | 4 | 9 | 2 | 1 | 21.4 | 1.3 | 0 |
| Redcap | 1 | 0 | 12 | 0 | 18.0 | 1.0 | 0 |
| Redcap | 2 | 6 | 5 | 1 | 21.6 | 1.1 | 0 |
| Redcap | 3 | 9 | 3 | 0 | 20.4 | 1.3 | 0 |
| Redcap | 4 | 9 | 3 | 0 | 18.3 | 1.3 | 0 |
| Poltergeist | 1 | 0 | 12 | 0 | 21.7 | 1.0 | 0 |
| Poltergeist | 2 | 2 | 10 | 0 | 25.9 | 1.7 | 2 |
| Poltergeist | 3 | 8 | 4 | 0 | 19.3 | 1.0 | 8 |
| Poltergeist | 4 | 10 | 2 | 0 | 13.9 | 0.7 | 10 |
| White Lady | 1 | 6 | 6 | 0 | 42.8 | 0.5 | 6 |
| White Lady | 2 | 10 | 1 | 1 | 59.3 | 0.3 | 10 |
| White Lady | 3 | 9 | 1 | 2 | 45.5 | 1.8 | 9 |
| White Lady | 4 | 9 | 2 | 1 | 45.3 | 1.7 | 9 |
| Strigoi | 1 | 1 | 11 | 0 | 20.2 | 0.9 | 5 |
| Strigoi | 2 | 4 | 7 | 1 | 27.3 | 1.3 | 9 |
| Strigoi | 3 | 8 | 4 | 0 | 20.7 | 1.2 | 10 |
| Strigoi | 4 | 8 | 3 | 1 | 24.8 | 1.6 | 11 |
| Adze | 1 | 0 | 12 | 0 | 16.8 | 1.0 | 0 |
| Adze | 2 | 0 | 12 | 0 | 17.6 | 2.0 | 0 |
| Adze | 3 | 0 | 12 | 0 | 17.5 | 3.0 | 0 |
| Adze | 4 | 0 | 12 | 0 | 17.3 | 4.0 | 0 |
| Shadow People | 1 | 3 | 5 | 4 | 41.6 | 0.4 | 3 |
| Shadow People | 2 | 5 | 4 | 3 | 45.3 | 1.0 | 5 |
| Shadow People | 3 | 2 | 3 | 7 | 48.9 | 1.6 | 2 |
| Shadow People | 4 | 5 | 5 | 2 | 38.4 | 2.7 | 5 |

## Shadow People analysis (expert bot, 40 games per team size)

After fixing a bot stall (a candle snuffed while standing on the Votive Candle Stand: relighting
needs stepping onto the stand, so the bot now steps off first), wins: solo 8, 2p 18, 3p 9, 4p 16 of 40.

- Nearly every death (≈98%) is Umbral Stab. A move along lit streets often triggers 3-4+ stabs in one move;
  four landed stabs kill a healthy investigator outright. Standing in the dark gives 0 defense slots, and
  Defense dice are exhausted once used, so most stabs land at defense 0.
- About a third of all snuffed candles go out at the first stop after they were taken, often on the
  stand itself (the Church is dark).
- Only 28-46% of candles taken reach the Lair.
- 3 players need 4 candles but 2 players only 2: why 3p does worse than 2p.
- The Lair's walking distance from the Church decides most games: under 15 spaces 55% wins, 15-24
  16%, 25-34 20%.

### After the rework (once-a-move Umbral Stab, a safe Church and relighting on the stand, one candle per
### investigator, +1 Defense for a lit candle)

Wins of 40: solo 30, 2p 27, 3p 31, 4p 28 (was 8 / 18 / 9 / 16). Undecided games: 7 of 160 (was 38).
Snuffed at the first stop after taking a candle: ~4% of snuffs (was ~35%). Umbral Stab still causes ~90%
of deaths, now one stab a move. Church to Lair: under 15 spaces 87%, 15-24 79%, 25-34 48% (was 55 / 16 / 20).
The bot also learned to walk to a Nailed Shut door and force it with a 6.

### Memorials as relight points

The two Missing-person memorials (K9, U13) now relight candles (free when starting a turn beside one, or
for an Obol when passing). Wins of 40: solo 31, 2p 28, 3p 31, 4p 33. Free memorial relights: 51-217 per
40 games; paid: 11-40. Church to Lair 25-34 spaces: 61% (was 48%).
Then memorials always cost an Obol (no free relight when starting beside one; Skills offers "Relight the
candle" on your turn beside one). Wins of 40: solo 31, 2p 28, 3p 33, 4p 29. Paid relights: 11-36 per 40 games.

## Stalls (games still going at round 60), expert bot, 40 games × 4 team sizes × 13 monsters

First pass: 47 of 2,080 undecided. Two were bot bugs, now fixed: stopping one space short of a Lair the
monster stands on (holy water and candles never delivered), and spending dice on a Medical Kit with nothing
to heal. Second pass: 25 of 2,080.

| Cause | Stalls | Monsters |
|---|---|---|
| Survivors have nothing that can hurt the monster, and it can't kill them through their Defense | 17 | Redcap 7, Wendigo 6, Adze (2p) 3, Skinwalker 1 |
| A one-of-a-kind objective item dies with its carrier | 7 | White Lady 7 (the Gown, Ring or Finger Bone) |
| Other | 1 | Shadow People |

## After the night limit and Care Packages (expert bot, 40 games × 4 team sizes × 13 monsters)

Undecided: 0 of 2,080 (was 25). Wins 1,365, losses 675, of which 67 (3%) are Lost in the night: Adze solo 12,
Strigoi 18 across sizes, White Lady 12, Redcap 8, Shadow People 6, others 1-4. Adze solo fell to 2 wins of 40
(was 14 before the limit: its solo games ran about 41 rounds).

### Adze solo: 2-health swarms one at a time, Nest toughness 0 (and the solo bot hunts the Nest)

Adze wins: solo 26, 2p 27, 3p 29, 4p 35 of 40. All monsters: 1,389 wins, 651 losses (55 Lost in the night), 0
undecided, 0 anomalies.

### Adze guarding fix (expert bot, 40 games per team size)
Found at the table: once the Adze was named the bots walked to the victims and stood there for the
rest of the game. The guard step started at identification (before the Nest had risen, with no swarms
yet), never finished, and counted a human seat as a guard. Now nobody guards before the Nest rises (they
keep investigating); after it rises the nearest free bot stands only with a victim a swarm is actually
flying at (a human beside the victim covers them), one bot always stays on the Nest, and the rest hunt it.
Test: tests/bot.test.js (a human seat that never moves; no bot may stand still before the Nest rises).

| Team | Before | After |
|---|---|---|
| 1 | 65% | 67% |
| 2 | 67% | 65% |
| 3 | 72% | 75% |
| 4 | 87% | 92% |

The headless numbers barely move, because there all seats are bots and the victims were usually covered
anyway. The big gain is at the table with a human seat: the bots no longer freeze.

### Swarm health 5 → 4 (expert bot, 40 games per team size)
| Team | 5 health | 4 health |
|---|---|---|
| 1 | 67% | 67% (solo swarms have 2 either way) |
| 2 | 65% | 65% |
| 3 | 75% | 78% |
| 4 | 92% | 92% |
Most Fire attacks either light a swarm or don't come close, so one point of health moves little.

## Reload for firearms and crossbows (expert bot, 40 games × 4 team sizes × 13 monsters, before → after)
Guns and crossbows reload instead of 1️⃣ / 🔗 (the Revolver, Rifle and Flare Gun no longer break; the crossbow's
Retrieval is now Flighted Bolt). 0 anomalies, 0 undecided in each run.

| Monster | Solo | 2 | 3 | 4 | Wins ± (of 160) |
|---|---|---|---|---|---|
| Werewolf | 2% → 2% | 18% → 22% | 48% → 58% | 55% → 70% | +12 |
| Barghest | 82% → 82% | 95% → 95% | 98% → 98% | 100% → 100% | +0 |
| Hellhounds | 20% → 22% | 55% → 55% | 90% → 92% | 92% → 92% | +2 |
| Skinwalker | 10% → 18% | 62% → 62% | 85% → 85% | 92% → 92% | +3 |
| Wendigo | 8% → 10% | 40% → 38% | 68% → 70% | 65% → 65% | +1 |
| Banshee | 75% → 75% | 92% → 92% | 92% → 95% | 100% → 100% | +1 |
| Ushi-Oni | 2% → 2% | 20% → 28% | 50% → 55% | 65% → 65% | +5 |
| Redcap | 2% → 0% | 10% → 12% | 45% → 52% | 58% → 65% | +6 |
| Poltergeist | 10% → 10% | 38% → 38% | 75% → 78% | 95% → 95% | +1 |
| White Lady | 62% → 60% | 90% → 90% | 92% → 92% | 95% → 95% | -1 |
| Strigoi | 12% → 12% | 35% → 40% | 68% → 68% | 82% → 85% | +3 |
| Adze | 68% → 75% | 65% → 72% | 78% → 82% | 92% → 92% | +8 |
| Shadow People | 80% → 80% | 68% → 68% | 62% → 62% | 62% → 62% | +0 |

All: 1,251 → 1,292 wins of 2,080 (60% → 62%). The fights decided by damage gain most (Werewolf, Redcap,
Ushi-Oni, the Adze's Nest); objective monsters barely move. Solo hardly changes: one investigator rarely
has the dice to fire and reload as well as move.

## Balancing the 4-player fights above 90%, one at a time

### Barghest (was 82 / 95 / 98 / 100%)
Half the 4-player wins came before it ever appeared: the team named it early, cleansed, and walked out of town
before midnight (Death Gaze fired 0.3 times a game). Now the way out opens 3 rounds after midnight, so the team
has to survive it first. Opening at midnight (or 1 round after) changed nothing: the bots investigate till
midnight and leave on the next turn, before it acts; 2 rounds after: 55 / 95 / 98 / 90%.

| Team | Before | After (3 rounds) |
|---|---|---|
| 1 | 82% | 48% |
| 2 | 95% | 75% |
| 3 | 98% | 75% |
| 4 | 100% | 70% (2.6 dead a game, was 0.1) |

### Banshee (was 75 / 92 / 95 / 100%)
33 of the 40 four-player wins came before she rose: the heirloom was laid on the Unmarked Grave around round 10,
and no one ever killed her. (That turned up a bug: a win in the middle of a move didn't end the game; she rose
at midnight and play went on. A win is final now.) The grave now takes the heirloom only 3 rounds after she
rises, the same timing as the Barghest's way out. A tougher Banshee didn't help on its own (20 health with the
grave open a round after she rises: 65 / 88 / 92 / 90%): teams just wait for the grave.

| Team | Before | After |
|---|---|---|
| 1 | 75% | 58% |
| 2 | 92% | 75% |
| 3 | 95% | 88% |
| 4 | 100% | 82% (10 heirloom wins, the rest by killing her) |

New: **Skip to midnight** (Casebook). Once all the evidence is in, at the start of a turn, the team can skip
ahead: the clock goes to 12 and the monster rises at once. (The playtest bots don't use it.)

### Kill counts and the night timer, the monsters still above 90% at 4 players (40 games each)

| Monster | Won | How | Won before midnight | Night turns used by winners (of 24): median / mean / max | Lost in the night |
|---|---|---|---|---|---|
| Poltergeist | 39 | objective 39 | 19 | 2 / 3.4 / 11 | 0 |
| White Lady | 39 | objective 39 | 20 | 1 / 2.3 / 9 | 0 |
| Hellhounds | 36 | killed 36 | 0 (ritual done before midnight) | 0 / 0.6 / 4 | 0 |
| Skinwalker | 38 | killed 38 | 0 | 2 / 2.3 / 10 | 0 |
| Adze | 39 | killed 39 | 0 | 2 / 3.9 / 20 | 0 |

Killing blows / damage by skill:
- Poltergeist, White Lady: no damage (objective only).
- Hellhounds: the ritual is done before midnight, so the first hit after it rises kills: Flighted Bolt 6, Smite
  (Witch Hunter's Sword) 3, Pierce (Cursebreaker Dagger) 3, 18 other skills 1-2 each.
- Skinwalker: damage Controlled Shots 118, Center Shots 80, Smite (Witch Hunter's Sword) 52, Javelin 48,
  Bludgeon (Railroad Hammer) 47, Flighted Bolt 37; killing blows Center Shots 8, Controlled Shots 4, Chop (Ice
  Axe) 4, Smite (Heavy Silver Crucifix) 3.
- Adze: damage Smite (Witch Hunter's Sword) 102, Controlled Shots 101, Center Shots 91, Flighted Bolt 77,
  Incendiary Shot 73, Hip Fire 72, swarms blocked 50; killing blows Smite (Heavy Silver Crucifix) 5, Center Shots 4.
The night limit never binds: fights end 2-4 turns after midnight.

### Objectives take hold 3 rounds after the monster rises; naming it right no longer reveals them
(expert bot, 40 games × 4 team sizes × 13 monsters; 4-player win rate before → after)

Hellhounds 92 → 80% · Poltergeist 95 → 88% · White Lady 95 → 88% · Strigoi 85 → 62% · Shadow People 62 → 55%
Barghest 70 → 82% · Banshee 82 → 95% · Adze 92 → 100% · Skinwalker 92% and the kill-only monsters unchanged.

The objective fights came down. Three went up: not knowing the monster early, the bots investigate until
midnight instead of chasing objectives, and come into the night better armed. The Banshee is now mostly shot
down (31 kills, 8 heirloom wins of 39): Flighted Bolt (Long range reaches her rooftop) is her top damage
dealer (115), then Controlled Shots 60, Direct Impact 56, Center Shots 54. The Adze's top damage: Controlled
Shots 112, Flighted Bolt 108, Hip Fire 75. Strigoi now loses 7-11 games a size to the night limit.

| Monster | Solo | 2 | 3 | 4 |
|---|---|---|---|---|
| Barghest | 65% | 85% | 85% | 82% |
| Hellhounds | 20% | 42% | 70% | 80% |
| Banshee | 68% | 78% | 88% | 95% |
| Poltergeist | 5% | 42% | 70% | 88% |
| White Lady | 35% | 70% | 82% | 88% |
| Strigoi | 5% | 18% | 45% | 62% |
| Adze | 75% | 82% | 82% | 100% |
| Shadow People | 65% | 60% | 52% | 55% |
| Skinwalker | 18% | 62% | 85% | 92% |

### Reload [4+], then precision skills on precise low rolls (expert bot, 40 games × 4 sizes × 13 monsters)
Reload [4+] alone moved nothing (within a game or two of 40 everywhere). Precision skills (Hunting Rifle,
Controlled Shots, Piercing Tip, Flighted Bolt 🎲🎲 [4-] 6, Javelin, Direct Impact, every Pierce [2-3] 5; each
requirement picked to keep roughly the old odds of having the dice) then, before → after:

| Monster | Solo | 2 | 3 | 4 |
|---|---|---|---|---|
| Werewolf | 2 → 2% | 22 → 20% | 58 → 55% | 70 → 70% |
| Barghest | 65 → 65% | 85 → 85% | 85 → 88% | 82 → 80% |
| Hellhounds | 20 → 15% | 42 → 42% | 70 → 65% | 80 → 82% |
| Skinwalker | 18 → 22% | 62 → 62% | 85 → 85% | 92 → 92% |
| Wendigo | 10 → 10% | 40 → 42% | 70 → 70% | 68 → 60% |
| Banshee | 68 → 68% | 78 → 82% | 88 → 80% | 95 → 98% |
| Ushi-Oni | 2 → 2% | 28 → 25% | 55 → 52% | 65 → 60% |
| Redcap | 0 → 0% | 12 → 10% | 52 → 42% | 65 → 48% |
| Poltergeist | 5 → 5% | 42 → 42% | 70 → 72% | 88 → 88% |
| White Lady | 35 → 38% | 70 → 70% | 82 → 82% | 88 → 88% |
| Strigoi | 5 → 5% | 18 → 15% | 45 → 45% | 62 → 60% |
| Adze | 75 → 70% | 82 → 80% | 82 → 85% | 100 → 100% |
| Shadow People | 65 → 65% | 60 → 60% | 52 → 52% | 55 → 55% |

All: 1,167 → 1,144 wins of 2,080. No single skill dominates the Banshee, Adze or Skinwalker any more: their
kills spread over a dozen weapons. Still above 90% at 4 players: Banshee 98%, Adze 100%, Skinwalker 92%.

### Spells on exact faces; the three monsters still above 90% at 4 players
Spells: Bind [4, 6] (movement −8, was [10] −5), Bless [1, 6] (doubles, and now ignores toughness; was [7]),
Seal and Ethereal Tap [1, 2] (were [2]). The bots rarely cast them, so the numbers don't move.

Tested on Banshee / Adze / Skinwalker (4 players; solo, 2 and 3 players in brackets where they moved):
| Change | Result at 4 players |
|---|---|
| Banshee 20 health / 25 health | 97% / 95% (the team takes 20 health off her in two rounds) |
| Adze Nest 36 / 42 health | 100% / 97% (2 and 3 players fall to 72-75%) |
| Skinwalker toughness 5 | 92% (solo 22 → 12%) |
| Health ×1.5 / ×2 at 4 players | Banshee 95 / 95%, Adze 97 / 90%, Skinwalker 92 / 87% |
| +2 action dice at 4 players (+1 at 3) | Banshee 65%, Skinwalker 77%, Adze 100% |
| **+1 action die at 4 players** | **Banshee 80%, Skinwalker 87%** |
| Adze swarms 🎲🎲 / 🎲🎲🎲 at 4 | 95% / 90% |
| **Adze Nest 60 health + swarms 🎲🎲 at 4** | **80%** |

Health doesn't hold a big team back; threat does (0.5 dead a game at 4 players). Implemented as a card rule
(`fourPlayers`): with 4 investigators the Banshee and Skinwalker roll one more action die, and the Adze's Nest has
60 health and its swarms strike for 🎲🎲. Solo to 3 players play as printed.

| Monster | Solo | 2 | 3 | 4 |
|---|---|---|---|---|
| Banshee | 65% | 85% | 80% | 80% |
| Adze | 70% | 80% | 85% | 80% |
| Skinwalker | 22% | 62% | 85% | 87% |

### Smarter expert bots against the tough monsters (40 games × 4 sizes × 13 monsters, old bot → new bot)
Diagnosed first (30 four-player games each): who dies to what, attacks skipped next to the monster, dice use.
1. Dodge a lethal blow: when the monster's declared hits could kill (each hit is one injury tier; one past
   Death's Door is death), head for a space within reach where they wouldn't land (monsterTurn.js `wouldHit`
   re-runs the danger forecast with the bot standing elsewhere); the die goes on moving, not a hopeless Defense.
2. Redcap: a piercing blow can't land the kill, so it's worth nothing once the Redcap is at 1.
3. Care Packages (expert): take the piece worth most against this monster (damage through its toughness, a
   weakness hit), and "armed" means carrying something that can actually hurt it.
4. Carrying an objective item (the Strigoi's Cosor, whose holder its Drain reaches anywhere): the run comes
   first, Defense gets what's left. The holder used to brace every turn and never reach the Church.
5. Shadow People: one die to Defense before walking (Umbral Stab strikes on entering a lit space).
6. Walking: of the dice that cover the distance, spend the one its weapons need least (precision skills want
   low dice, strength skills high).
Tried and dropped: retreating at Death's Door even when not targeted (no effect).

| Monster | Solo | 2 | 3 | 4 | dead/game at 4 |
|---|---|---|---|---|---|
| Werewolf | 2 → 5% | 20 → 15% | 52 → 42% | 70 → 70% | 1.5 → 1.4 |
| Barghest | 68 → 65% | 88 → 90% | 88 → 88% | 80 → 82% | 2.1 → 2.0 |
| Hellhounds | 15 → 18% | 42 → 42% | 68 → 62% | 82 → 88% | 1.1 → 0.9 |
| Skinwalker | 22 → 22% | 62 → 62% | 85 → 88% | 88 → 88% | 0.8 → 0.8 |
| Wendigo | 10 → 12% | 42 → 38% | 70 → 72% | 65 → 70% | 1.5 → 1.4 |
| Banshee | 65 → 62% | 85 → 78% | 80 → 90% | 80 → 82% | 1.3 → 1.1 |
| Ushi-Oni | 2 → 2% | 22 → 30% | 52 → 48% | 60 → 62% | 1.9 → 2.0 |
| Redcap | 0 → 2% | 10 → 20% | 42 → 35% | 48 → 45% | 2.3 → 2.3 |
| Poltergeist | 5 → 10% | 48 → 45% | 72 → 75% | 88 → 88% | 0.6 → 0.6 |
| White Lady | 35 → 50% | 70 → 80% | 80 → 85% | 88 → 85% | 0.6 → 0.6 |
| Strigoi | 5 → 8% | 15 → 38% | 48 → 58% | 65 → 72% | 1.6 → 1.4 |
| Adze | 70 → 70% | 80 → 72% | 85 → 85% | 80 → 80% | 1.0 → 1.1 |
| Shadow People | 65 → 72% | 62 → 68% | 52 → 50% | 55 → 58% | 1.6 → 1.2 |

All: 1,134 → 1,170 wins of 2,080. At 4 players: 379 → 388 of 520.
Gains: Strigoi (2-4 players +7 to +23 points), White Lady solo/2p, Shadow People. 40-game rows move ±8% by chance.

### Care Packages always hold a weakness card
Each package now holds at least one card with a skill in the monster's weakness elements (swapped in from the
deck). 4 players, 40 games: Werewolf 70%, Barghest 82%, Hellhounds 87%, Skinwalker 87%, Wendigo 70%, Banshee 82%,
Ushi-Oni 62%, Redcap 45%, Poltergeist 85%, White Lady 82%, Strigoi 72%, Adze 75%, Shadow People 60%: no real
change, because the first package falls 6 turns after midnight and most fights end 2-4 turns after it.

### Difficulty stars from the 4-player win rates (expert bots, 40 games)
1★ (80%+): Barghest 82, Banshee 82, White Lady 82, Poltergeist 85, Hellhounds 87, Skinwalker 87.
2★ (60-79%): Shadow People 60, Ushi-Oni 62, Werewolf 70, Wendigo 70, Strigoi 72, Adze 75.
3★: Redcap 45. 4★ and 5★ are reserved for monsters that need sophisticated team strategy.
(The gap between 75% and 82% is the natural split. 40 games move a rate ±8%, so a monster near a line may
change band in a re-run.)

### Bots coordinate while investigating (expert)
Each bot claims the marker it's going for; a marker is worth less when a teammate has claimed it or one beside
it (the same building), or when a teammate (a human too) is clearly nearer. Claims stick unless the marker is
used or something much nearer turns up. Before midnight, 4 players, 30-40 games:
- "Beaten to it" (a teammate uses the marker a bot was walking to): 24% of trips → 13%; trips 1,978 → 1,786.
- Markers used by midnight: 44.8 → 47.4 (3 players 40.8 → 42.8); all the evidence in: 37 → 38 of 40 (3p: 36 → 39).
4-player win rates (40 games), after: Werewolf 67, Barghest 87, Hellhounds 87, Skinwalker 87, Wendigo 77,
Banshee 85, Ushi-Oni 85, Redcap 50, Poltergeist 97, White Lady 92, Strigoi 87, Adze 90, Shadow People 75
(about 82% on average, was about 74%). Better-scouted teams come into the night better armed: the Poltergeist,
White Lady and Adze are at 90% or more again.

## Banshee: rises on a rooftop, Discard Silver pulls her down (Nov 29)
She rises onto the rooftop over her Lair. Discard Silver is now played on your turn (no longer a Swoop
reaction): she drops onto your space at once, grounded until she Perches. Expert bots use it (about 2 in 3
games) when they hold another weapon and a free die. 4 investigators, 200 games, expert bots: 90.5% before,
91.5% after (within noise).

## Poltergeist: Salt disrupts an attack (Nov 29)
When its attack hurts anyone, whoever it hit with a Salt item may discard it to undo the attack for
everyone it hit. 4 investigators, 200 games, expert bots (who always discard): 96.5% before and after;
8 disruptions in 40 games. It almost never kills (0.2 deaths a game), so undoing its hits doesn't move the
win rate: it's still the easiest fight and over the 90% target.

## Character stats in play (phases 1–3, Dec 1): expert bot, 40 games × 4 team sizes × 13 monsters, stats off → on

The default four characters (Mikey, Dylan, Monica, Susan: every grade C to E) against grade B for everyone
(`STATS=0`, the game as it was). Phase 3 bots judge every skill at their own grades, lean to their best stat
and hand weapons to whoever does more with them. 2,080 games each way, 0 anomalies.

| Monster | Solo | 2 | 3 | 4 |
|---|---|---|---|---|
| Werewolf | 2% → 0% | 28% → 0% | 60% → 2% | 72% → 5% |
| Barghest | 70% → 28% | 88% → 45% | 92% → 72% | 75% → 82% |
| Hellhounds | 8% → 0% | 35% → 8% | 80% → 15% | 88% → 25% |
| Skinwalker | 8% → 0% | 68% → 5% | 95% → 15% | 88% → 18% |
| Wendigo | 10% → 0% | 42% → 0% | 78% → 10% | 82% → 5% |
| Banshee | 48% → 15% | 85% → 15% | 92% → 28% | 80% → 20% |
| Ushi-Oni | 2% → 0% | 18% → 0% | 68% → 2% | 80% → 12% |
| Redcap | 2% → 0% | 15% → 2% | 35% → 0% | 52% → 15% |
| Poltergeist | 0% → 0% | 68% → 8% | 90% → 22% | 90% → 50% |
| White Lady | 50% → 15% | 85% → 18% | 98% → 30% | 92% → 42% |
| Strigoi | 2% → 0% | 28% → 0% | 70% → 10% | 80% → 12% |
| Adze | 58% → 42% | 65% → 15% | 92% → 45% | 88% → 22% |
| Shadow People | 32% → 25% | 48% → 22% | 62% → 15% | 62% → 18% |
| **All** | **22% → 10%** | **52% → 11%** | **78% → 21%** | **79% → 25%** |

Overall: 1,202 of 2,080 wins (58%) with stats off, 343 (16%) with them on. At 4 players: 79% → 25%.

Which stat costs what (4 players, 8 games per monster, phase 2 bots; `STAT_ONLY=`): Speed alone 79 → 49 wins of 104,
Sleuthing (sight range) alone → 58, the damage stats (Fighting, Marksmanship, Arcane, Alchemy) → 66, Engineering → 79
(no change). All together → 25. Phase 3's smarter bots did not recover it (4 players: 24% → 25%).

**Damage through toughness, by skill** (all 2,080 games):

| Stats off | | Stats on | |
|---|---|---|---|
| Dragon’s Breath Shotgun: Incendiary Shot | 1782 | Dragon’s Breath Shotgun: Incendiary Shot | 862 |
| Weathered Machete: Chop | 1331 | Fireman’s Axe: Chop | 691 |
| Flare Gun: Direct Impact | 1326 | Flare Gun: Direct Impact | 653 |
| Hunting Rifle: Center Shots | 1298 | Weathered Machete: Chop | 575 |
| Ice Axe: Chop | 1236 | Ice Axe: Chop | 540 |
| Compact Revolver: Controlled Shots | 1194 | Heavy Silver Crucifix: Smite | 400 |
| Fireman’s Axe: Chop | 1130 | Compact Revolver: Hip Fire | 396 |
| Witch Hunter’s Sword: Smite | 1080 | Witch Hunter’s Sword: Smite | 383 |
| Heavy Silver Crucifix: Smite | 901 | Marlin Spike: Bludgeon | 312 |
| Improvised Spear: Javelin | 881 | Salt Lick: Bludgeon | 295 |
| Iron Chain: Choke | 813 | Hunting Rifle: Center Shots | 284 |
| Kitchen Knife: Pierce | 780 | Marlin Spike: Pierce | 283 |

What stands out:
- With these four characters the game is far harder than the designer's targets (4 players: 25%, against "under
  90%" as a ceiling, not a floor). Speed (Dylan and Susan at E: 3 fewer steps a turn) and sight (3 to 8 spaces) do the
  most; damage least. The monsters with no health (Barghest, Poltergeist, White Lady) lose least, the ones that must
  be worn down (Werewolf, Wendigo, Ushi-Oni, Strigoi, Redcap) most: 4-player wins of 5–15%.
- Damage through toughness roughly halves with stats on. Skills that ignore or lower toughness (Incendiary Shot,
  Chop, Direct Impact) keep their lead; the big fixed shots fall out of the top (Controlled Shots, Javelin, Choke):
  at Marksmanship C–E they lose 2–6 damage, and much of what's left is eaten by toughness.
- Not retuned (report only, as the spec asks). The bend (phase 4) will lift grades A and up only, so it won't
  help these four.

## Luck (phase 4, Dec 1): expert bot, 4 players, 40 games × 13 monsters, Luck on → off

The four D-rated investigators have 1 Luck each a game (nudge a die ±1); the expert spends it when one nudge lands
an attack that gets 2+ damage through or hits a weakness. **Luck on: 133 of 520 wins (26%); off (`LUCK=0`): 131
(25%).** One nudge a game per investigator barely moves a whole night; it will matter more for C to SS characters
(2–6 a game). 0 anomalies either way.

## Survivor teams (Dec 1): expert bot, 4 players, 30 games per monster

Four freshly dealt survivors (`SURVIVORS=n`, a new team each game) against the starters (Mikey, Dylan, Monica,
Susan: D, 6–7 points). ★ survivors are D+ (8–10 points), ★★ survivors C+ (14–17).

| Team | ★ monsters (Barghest, Hellhounds, Skinwalker, Banshee, Poltergeist, White Lady) | ★★ monsters (Werewolf, Wendigo, Ushi-Oni, Strigoi, Adze, Shadow People) |
|---|---|---|
| Starters | 72 of 180 (40%) | 19 of 180 (11%) |
| ★ survivors | 89 of 180 (49%) | 45 of 180 (25%) |
| ★★ survivors | — | 104 of 180 (58%) |

A ★ win's survivor is a modest step up (+9 points at ★, +14 at ★★); a full team of them more than doubles the
starters' chances against ★★ monsters, and ★★ survivors make ★★ monsters a fair fight. 0 anomalies.

## Survivor teams against harder monsters (2026-12-01, campaign phase 5)
Four survivors dealt for a fight of that many stars (`SURVIVORS=n`), expert bots, 4 players, stats and Luck on:

| Team | ★★ monsters (120 games) | Redcap ★★★ (40 games) |
| --- | --- | --- |
| ★★★ survivors (B+) | 82% | 68% |
| ★★★★ survivors (A+, now and then S+) | 92% | 80% |
| ★★★★★ survivors (SS) | 96% | 83% |

A B team makes ★★ monsters a 1★ fight, and the Redcap a 2★ one; an A team brings the Redcap to the 1★ line. Rewards
climb with the hunts as intended: each tier of survivors makes the tier above them winnable without trivialising it.

## The Shambler (2026-12-02, new monster)
An Anomaly with no actions: it chases (5 spaces at midnight, +1 a turn), Envelops, splits on three different elements,
and bursts 20 turns after midnight (src/game/shambler.js). Expert bots: they run from it (routes go round it), and go
to strike it with an element it hasn't taken when a teammate is inside (the splitting element only then).

| Team (4 players) | Wins |
| --- | --- |
| Starters, as designed (start 5, +1 a turn, bursts at 20) | 0 of 40 (1-3 players: 0 of 120) |
| SS survivors, as designed | 3 of 30 (10%) |

It outran the team: investigators move about 1-5 a turn, it moved 5, 6, 7... and the best games lasted 14-16 turns
after midnight. (A first table of tunings here was wrong for "+1 every other turn": a rounding bug kept it at its
start speed; fixed.)

**The designer's numbers (2026-12-02): start 4, +1 every other turn, bursts 12 turns after midnight.** ★★★.

| Players | Wins (expert bots) |
| --- | --- |
| 4 | 54 of 120 (45%) |
| 3 | 16 of 40 (40%) |
| 2 | 5 of 40 (12%) |
| 1 | 2 of 40 (5%) |

For reference at 4 players: +1 every other turn from 5, bursting at 20, wins 43%; bursting at 15, 18%.

## The Lesser Rakshasa (2026-12-03, new monster)
A Corporeal Demon of illusions (src/game/rakshasa.js): two secret weaknesses (the Library tells them; each ritual in
the Pharmacy or Market disrupted with a 4+ adds another), regenerates up to 4 a turn of non-weakness damage, 2 dice,
12 health, toughness 1:
Impenetrable Fog (no Mid/Long attacks until it acts), Deceptive Strike (disguised as an investigator), Illusory Allies
(two clones that vanish when hit; both gone, it's stunned). Expert bots go to the Library first, then the rituals if
they carry nothing it fears.

**Tuned (designer, 2026-12-03): 2 dice, 12 health, toughness 1, regeneration 4; rituals take a 4+. ★★★.**

| Team (4 players) | Wins |
| --- | --- |
| Starters | 34 of 100 (34%) |
| All D | 26% (60 games) |
| All C | 50% |
| All B | 89% |
| All A | 98% |
| All S | 100% |
| All SS | 95% |

As first written (15 health, toughness 3, 3 dice, regeneration 8, rituals on a 6) the starters won 0 of 60; all D 0%,
all C 5%, all B 28%. The starters deal 2-4 a hit against toughness 3 and it attacked up to three times a turn.
What moved it for the starters (`CARD='{"lesser-rakshasa":{...}}'`, 40 games each):

| Change | Wins |
| --- | --- |
| Toughness 2, or regeneration 4, or 2 dice (any one alone) | 0% |
| Health 10 and toughness 2 | 5% |
| Toughness 2 and regeneration 4 | 3% |
| 2 dice and toughness 2 | 8% |
| 2 dice, health 10, toughness 2, regeneration 4 | 30% |
| 2 dice, health 12, toughness 1, regeneration 4 | 33% |

## Why S beat SS (2026-12-03)
All-SS teams won a little less than all-S teams against almost every monster. Expert bots, 4 players, 100 games a
monster (1,500 a team):

| Team | Wins | Losses |
| --- | --- | --- |
| All S | 97.6% | 36 |
| All SS | 95.5% | 67 |
| SS, Speed at S (`TEAM_STAT=speed:S`) | 95.5% | 68 |
| SS, Sleuthing at S (`TEAM_STAT=sleuthing:S`) | 98.1% | 28 |
| SS, Investigate keeps 1 of 3 (as S) | 98.5% | 23 |
| SS keeping up to 2, never a second Attack | 95.3% | 71 |
| SS keeping up to 2, a second only if Equipment or Evidence (now the bots' rule) | 97.9% | 31 |

Sleuthing SS "draw 3, keep 2" was the cause, and not through Attack Obols (sparing those changed nothing): the second
Obol kept was often an Event, and on average an extra Event card hurts the team more than it helps. Designer's fix:
SS keeps up to 2 (at least 1); the bots keep a second only if it is Equipment or Evidence.

**Then (designer, 2026-12-03): SS = S's "draw 3, keep 1", seeing the Event and Equipment cards first.** The bots
pass up the worst Events (bot.js EVENT_AVOID, below), ranking them under an Attack Obol. All SS: **99.0%** (1,485 of
1,500; S 97.6%).

### Which Event cards hurt (2026-12-03)
3,000 games (starters and all-C teams, 100 a monster each, expert bots; `EVENTS_OUT`). Each card: the win rate of the
games where it was drawn, against games alike in monster, team and number of Events drawn (points; about ±7 is noise).
This is the cards *as the bots play them*: a card that looks good on paper but scores low may be one the bots misuse.

| Worst | Points | | Best | Points |
| --- | --- | --- | --- | --- |
| Message Cypher | −22 | | Sinkhole | +17 |
| Lightning Storm | −20 | | Rushed (Mindset) | +15 |
| Chalk-Scrawled Narrative | −18 | | Overgrown Brambles | +13 |
| Huddled Survivors | −14 | | Bonfire | +12 |
| Tarot Cards | −12 | | Rusty Bear Trap | +10 |
| Consecrated Ash | −11 | | Reckless (Mindset) | +10 |
| Enigmatic Hourglass | −8 | | Hiding Spot | +9 |

(The Haunted Portrait's curse, "whoever draws this dies", came up 3 times.) Message Cypher and Chalk-Scrawled Narrative
both trade time for Evidence; Tarot Cards draws three more Events. Worth a look: whether the bots should use them less
or the cards cost too much.

## New weapons: Splitting Maul, Chainsaw, Harpoon Gun (2026-12-03)
Starters (Mikey, Dylan, Monica, Susan), expert bots, 4 players, 100 games per monster, default layout, before → after
the three cards joined the Equipment deck (and the traps-and-teleports rule).

| Monster | Before | After |
|---|---|---|
| Werewolf | 1% | 4% |
| Barghest | 86% | 80% |
| Hellhounds | 24% | 25% |
| Skinwalker | 14% | 28% |
| Wendigo | 11% | 15% |
| Banshee | 22% | 28% |
| Ushi-Oni | 12% | 7% |
| Redcap | 18% | 26% |
| Poltergeist | 49% | 48% |
| White Lady | 44% | 48% |
| Strigoi | 11% | 12% |
| Adze | 14% | 27% |
| Shadow People | 21% | 20% |
| Shambler | 43% | 51% |
| Lesser Rakshasa | 34% | 31% |
| **All** | **27%** | **30%** |

At 100 games a single row moves ±9 points by chance; the kill fights against toughness (Skinwalker, Adze, Redcap)
gained most, as intended. Heave and Rip made the top-12 damage lists for most kill fights (Rip up to 212 damage
through in 100 games, Heave up to 150). Reel In never did: 4 damage rarely gets through toughness, and the bots
don't yet aim the pull at traps. 0 anomalies in 1,500 games.

### Tuning pass (2026-12-03, later): Magic, traps as Equipment, Death's Door Knocker, Maul and Chainsaw toned down
Same setup (starters, expert bots, 4 players, 100 games a monster). Heave first went to [9+] and then [10+]: neither
moved its damage much (with 4-5 dice a pair that big turns up most turns), so it's back to [9+] with a Reload,
**Catch Your Breath** (one die 3+); the Chainsaw's Pull-start went from 4+ to 5+.

| Monster | Before new weapons | First pass | Now |
|---|---|---|---|
| Werewolf | 1% | 4% | 2% |
| Barghest | 86% | 80% | 82% |
| Hellhounds | 24% | 25% | 16% |
| Skinwalker | 14% | 28% | 16% |
| Wendigo | 11% | 15% | 13% |
| Banshee | 22% | 28% | 21% |
| Ushi-Oni | 12% | 7% | 6% |
| Redcap | 18% | 26% | 20% |
| Poltergeist | 49% | 48% | 42% |
| White Lady | 44% | 48% | 47% |
| Strigoi | 11% | 12% | 15% |
| Adze | 14% | 27% | 17% |
| Shadow People | 21% | 20% | 16% |
| Shambler | 43% | 51% | 50% |
| Lesser Rakshasa | 34% | 31% | 33% |
| **All** | **27%** | **30%** | **26%** |

Damage-through rank in each of the four runs' top 12: Heave 3rd, 5th, 3rd, absent (was 2nd-4th); Rip 7th, 4th, 10th
(was 3rd-11th). Top of the lists now: Incendiary Shot, Hip Fire, Makeshift Torch's Bludgeon. Knock Knock 11th in one run
(only Mikey has the Fighting C it needs). The traps leaving the Event deck cost a few points (Hellhounds, Skinwalker,
Adze): as Events they were set at once; as Equipment they wait in the deck and the bot sets them only near a monster.
One crash found and fixed: a monster killed by a trap mid-move rose at its Lair and the rest of its turn read its
cleared actions. 0 anomalies in 1,500 games after the fix.

## Faith, Rites and sacred weapons (2026-12-03)

Faith is the eighth stat (starters: Mikey E, Dylan D, Monica D, Susan C; all still D, 1 Luck). Rites (matching dice)
replace the spell faces on Bless ([pair 5+]), Seal and Ethereal Tap ([pair 2-]) at the same odds. New: Bone Rosary,
Aspergillum, Swinging Censer (Rare) and the Ninth Nail (Legendary). Also in this deck since the last 100-game pass:
the five Commons and the Pin-Cushion Poppet. The starters, 4 players, expert bots, 100 games each:

| Monster | Before Commons (wins) | Now (wins) |
|---|---|---|
| Werewolf | 2 | 1 |
| Barghest | 82 | 85 |
| Hellhounds | 16 | 19 |
| Skinwalker | 16 | 33 |
| Wendigo | | 15 |
| Banshee | | 16 |
| Ushi-Oni | | 11 |
| Redcap | | 40 |
| Poltergeist | | 47 |
| White Lady | | 36 |
| Strigoi | | 21 |
| Adze | | 24 |
| Shadow People | | 22 |
| Shambler | | 51 |
| Lesser Rakshasa | | 35 |
| **All** | **396/1500 (26%)** | **456/1500 (30%)** |

Damage through by skill (summed over the four groups' top 12): Heave 599, Incendiary Shot 575, Rip 534, Swinging
Censer Bludgeon 526 (a Holy Bludgeon: Ushi-Oni and Strigoi are weak to it), Nail-Studded 2×4 Swing 523, Direct Impact
452, Fireman's Axe Chop 425, Poppet 326, Machete Chop 277, Bone Rosary Decade 241, Skillet 215, Aspergillum 116.
0 anomalies in 1,500 games.

Notes: at the starters' Faith (E–C, −3 to −1) the face-value Rites are thin: Incense usually deals 1–3 before toughness
(its worth is the weakness hits and clones); Sprinkle 1–2 through. Decade on a high pair (10 after Faith D) is a real
hit. The bots never drew the Ninth Nail with a Faith C holder (Susan only) in the traced games. Maul and Chainsaw are
back near the top of the summed table; the Nail-Studded 2×4 is strong for a Common.

### Tuning (2026-12-03, later): Faith halved below B, Incense +1, 2×4 Fragile 1–2, Catch Your Breath 4+, Pull-start 6, traps at your feet

Same protocol (starters, 4 players, expert bots, 100 games each): **465/1500 (31%)**, from 30%. Werewolf 2,
Barghest 85, Hellhounds 20, Skinwalker 36, Wendigo 18, Banshee 16, Ushi-Oni 12, Redcap 40, Poltergeist 47, White Lady 36,
Strigoi 19, Adze 26, Shadow People 21, Shambler 51, Lesser Rakshasa 36. 0 anomalies.

Damage through (summed top 12s): Rip 585 (was 534: Pull-start on a 6 didn't bite, with 4–5 dice a 6 turns up most
turns, and a 6 fires it again at once), Incendiary Shot 580, Heave 561 (was 599), Sprinkle 507 (was 116), 2×4 Swing 466
(was 523), Direct Impact 453, Fireman's Axe 405, Decade 334 (was 241), Poppet 329, Censer Bludgeon 326, Incense 280.

Witch Hunter's Sword and Cursebreaker Dagger in play (40 traced games per monster, 600 games): Smite used 125 times
(101 through, 91 weakness hits), Pierce 25 (13 through, 9 weakness hits), Seal 8, Bind 0, Bless 0.

### Leaky Old Chainsaw (Fuel 3, Refuel + Pull-start), Heave − 3, Demon reactions, Break the Curse (2026-12-03, later)

Same protocol: **457/1500 (30%)**. Werewolf 1, Barghest 85, Hellhounds 20, Skinwalker 35, Wendigo 17, Banshee 16,
Ushi-Oni 13, Redcap 40, Poltergeist 47, White Lady 36, Strigoi 19, Adze 25, Shadow People 19, Shambler 52, Lesser
Rakshasa 32. 0 anomalies.

Damage through (summed top 12s): Rip 650 (up from 585: three Rips back to back beat rip-stall-rip), Incendiary Shot
602, Sprinkle 513, 2×4 Swing 463, Direct Impact 428, Fireman's Axe 404, Decade 368. Heave dropped out of the top 14.
Traced (120 games, four monsters): Heave 2.0 through per use (10 uses), Rip 8.5 (6 uses).

### Chainsaw back to rip-and-stall, Rip each 4+; Pyre, Open House, Stigmata (2026-12-03, later)

The fuel version was reverted (it made the Chainsaw stronger); Rip now needs each die 4+ (was 3+), Pull-start a 6.
Same protocol: **453/1500 (30%)**. Werewolf 1, Barghest 86, Hellhounds 20, Skinwalker 35, Wendigo 16, Banshee 16,
Ushi-Oni 12, Redcap 40, Poltergeist 47, White Lady 36, Strigoi 19, Adze 23, Shadow People 20, Shambler 51, Lesser
Rakshasa 31. 0 anomalies. Damage through: Incendiary Shot 624, Sprinkle 517, 2×4 Swing 465, Direct Impact 428,
Incense 403, Censer Bludgeon 381, Decade 380, Fireman's Axe 357, Poppet 328, Rip 277 (was 650: good, not the best).
The new Legendary skills need grade A: the starters can't use them, so they don't show here.

### Harpoon Gun at Long range (2026-12-03, later)

Reel In is Long now (3 or more spaces away, was Mid). 120 traced games (Werewolf, Banshee, Wendigo): 22 Reel Ins,
5 drags, each the full 2 spaces (at Mid it mostly pulled 1). 0 anomalies.

### Engineering: Counterweight, Blueprints, six inventions (2026-12-03, later)

Six cards join the deck (Nail Gun, Jumper Cables & Car Battery, Pipe Wrench, Bolt Cutters, Welding Torch, Tripwire
Alarm); Lock and Nail Shut move onto the Engineering Potency ladder. Same protocol: **430/1500 (29%)**, was 453.
Werewolf 3, Barghest 84, Hellhounds 21, Skinwalker 27, Wendigo 10, Banshee 14, Ushi-Oni 16, Redcap 34, Poltergeist 43,
White Lady 46, Strigoi 12, Adze 24, Shadow People 14, Shambler 49, Lesser Rakshasa 33. 0 anomalies. The deck is wider,
so each strong card turns up less often. Torch reached one group's top 12 (101 through). The bots build Blueprints
with spare dice but don't use the space-target skills (Crank the Hydrant, Live Wire); the starters' Engineering is
below C, so those two are out of their reach anyway.

### Rare Engineering: Rebar Spear-Gun, Homemade Spring Snare; Live Wire and Weld Shut fixed (2026-12-03, later)

Same protocol: **413/1500 (28%)**, was 430. Werewolf 3, Barghest 79, Hellhounds 26, Skinwalker 19, Wendigo 5, Banshee
22, Ushi-Oni 10, Redcap 29, Poltergeist 47, White Lady 47, Strigoi 15, Adze 21, Shadow People 18, Shambler 44, Lesser
Rakshasa 28. 0 anomalies. (The deck is wider again; the drop is within a few games of noise for most monsters.)
Traced (120 games, Werewolf and Banshee): Shoot 14 uses, 21 Pin It parts placed but no Pin It finished (four parts
incl. an exact 6 outlast a fight), 54 Snare parts, 6 Snares set, 1 monster hauled up.

### Engineering set by grade: all-D, all-C, all-B, all-A, all-S teams (2026-12-03, later)

Designer's rule from here on: balance is judged on teams of all D, C, B, A and S (TEAM_GRADE), not the starters.
4 players, expert bots, 100 games per monster per grade; 0 anomalies in 7,500 games.

| Monster | D | C | B | A | S |
|---|---|---|---|---|---|
| Werewolf | 1 | 20 | 66 | 92 | 96 |
| Barghest | 83 | 93 | 86 | 96 | 97 |
| Hellhounds | 24 | 58 | 89 | 94 | 97 |
| Skinwalker | 27 | 65 | 90 | 98 | 100 |
| Wendigo | 8 | 38 | 76 | 92 | 96 |
| Banshee | 19 | 38 | 85 | 96 | 99 |
| Ushi-Oni | 9 | 40 | 76 | 91 | 97 |
| Redcap | 24 | 56 | 75 | 83 | 92 |
| Poltergeist | 66 | 68 | 94 | 99 | 98 |
| White Lady | 55 | 64 | 97 | 97 | 99 |
| Strigoi | 10 | 39 | 86 | 94 | 95 |
| Adze | 18 | 54 | 87 | 96 | 100 |
| Shadow People | 25 | 30 | 70 | 83 | 91 |
| Shambler | 44 | 66 | 82 | 86 | 90 |
| Lesser Rakshasa | 39 | 62 | 83 | 98 | 98 |
| **Total** | **452 (30%)** | **791 (53%)** | **1242 (83%)** | **1395 (93%)** | **1445 (96%)** |

Engineering skills, damage through per use (D / C / B / A / S): Tack 0.7 / 1.1 / 2.2 / 2.2 / 2.0; Torch 1.4 / 2.1 /
2.5 / 2.1 / 2.3; Shoot 0.4 / 0.7 / 1.3 / 1.1 / 1.4; Snip 0.6 / 0.8 / 1.2 / 1.2 / 1.8; Jolt (uses) 0 / 10 / 36 / 47 /
38. Blueprints finished and fired: Pin It 25 / 18 / 46 / 56 / 75; Spring Snare set 27 / 29 / 47 / 77 / 87; Tripwire
set 25 / 49 / 87 / 137 / 156; Weld Shut 0 at every grade (the bots never weld a door). Crank the Hydrant, Live Wire and
Cut the Lock: never used (the bots don't play space-target or door skills). The skill list now prints in every
playtest (tools/playtest.mjs "Skill uses"); Pin It's damage isn't parsed from the log yet.

### Shoot 6, Pin It [1-2][3-4][5-6], bots use Live Wire, Hydrant, Weld Shut, Cut the Lock (2026-12-03, later)

All-D / C / B / A / S teams, 4 players, 100 games per monster: **453 / 773 / 1238 / 1390 / 1446** (was 452 / 791 /
1242 / 1395 / 1445: within noise everywhere; C −18). 0 anomalies in 7,500 games.

Per use (damage through, D / C / B / A / S): Shoot 1.5 / 1.8 / 2.8 / 2.2 / 2.7 (was 0.4–1.4); Pin It 1.1 / 1.4 / 2.3 /
2.2 / 2.5, fired 56 / 42 / 83 / 131 / 123 times (was 25–75). Now used: Crank the Hydrant 254 / 263 / 236 / 208 (C–S),
Live Wire 112–214, Weld Shut 34 / 52 / 68 / 127 / 126, Cut the Lock 14–42.
Traps set vs sprung (D–S): Live Wire 112–214 placed, 7–14 sprung; Spring Snare 27–86 set, 1–5 sprung; Tripwire 25–157
set, 3–6 sprung. A trap at your feet seldom catches anything: a monster coming for you stops next to you, not on you.

### Trap melee rule, bots stand on traps when in danger, Intelligent monsters avoid traps (2026-12-04)

All-D / C / B / A / S teams, 4 players, 100 games per monster: **451 / 756 / 1231 / 1370 / 1431** (was 453 / 773 /
1238 / 1390 / 1446). Slightly down at C–S: the Intelligent monsters' detours and target choice cost the team more
than the newly sprung traps give back. Biggest movers: Strigoi C 39 → 26, B 85 → 77, S 96 → 88; Redcap down 2–4
points at every grade; Banshee C 36 → 43, A 95 → 90. Skinwalker and Wendigo unchanged (±2).

| Monster | D | C | B | A | S |
|---|---|---|---|---|---|
| Werewolf | 0 | 20 | 71 | 92 | 93 |
| Barghest | 82 | 93 | 86 | 94 | 98 |
| Hellhounds | 24 | 54 | 87 | 94 | 98 |
| Skinwalker | 27 | 62 | 91 | 98 | 98 |
| Wendigo | 9 | 35 | 74 | 90 | 95 |
| Banshee | 18 | 43 | 83 | 90 | 99 |
| Ushi-Oni | 8 | 38 | 77 | 91 | 93 |
| Redcap | 23 | 53 | 75 | 78 | 92 |
| Poltergeist | 66 | 68 | 94 | 99 | 98 |
| White Lady | 55 | 62 | 97 | 97 | 99 |
| Strigoi | 11 | 26 | 77 | 89 | 88 |
| Adze | 19 | 50 | 86 | 95 | 100 |
| Shadow People | 25 | 30 | 70 | 83 | 91 |
| Shambler | 45 | 64 | 80 | 84 | 91 |
| Lesser Rakshasa | 39 | 58 | 83 | 96 | 98 |
| **Total** | **451 (30%)** | **756 (50%)** | **1231 (82%)** | **1370 (91%)** | **1431 (95%)** |

## The play deck and 28 elemental cards (2026-12-04)

A game deals 50 Equipment cards from the pool (99): 35% non-elemental, the rest over the six elements, the monster's
weaknesses 1.5×, rarity weighted by the team's grade (decks.js dealPlayDeck). 28 drafted elemental cards (silver,
salt and Magic +7, holy +4, fire +3). All-D / C / B / A / S teams, 4 players, 100 games per monster:
**414 / 744 / 1234 / 1367 / 1423** (was 451 / 756 / 1231 / 1370 / 1431). 0 anomalies in 7,500 games.
D is down 37: fewer of the strong non-elemental guns (55% of the pool, now 35% of the deck), and Rares and Legendaries
rarer for a D team (a D deck: about 43 Commons, 4.4 Uncommons, 1.8 Rares, 0.4 Legendaries; an S deck 38 / 5.9 / 4.1 /
1.6). Werewolf C 20 → 29, B 71 → 78 (about 7 silver cards in its deck, was about 1.5); Poltergeist D 66 → 49.

| Monster | D | C | B | A | S |
|---|---|---|---|---|---|
| Adze | 16 | 45 | 81 | 96 | 96 |
| Banshee | 14 | 39 | 81 | 91 | 98 |
| Barghest | 79 | 88 | 90 | 96 | 95 |
| Hellhounds | 20 | 60 | 89 | 94 | 96 |
| Lesser Rakshasa | 40 | 51 | 82 | 94 | 99 |
| Poltergeist | 49 | 67 | 91 | 96 | 100 |
| Redcap | 26 | 42 | 77 | 81 | 93 |
| Shadow People | 25 | 29 | 65 | 84 | 86 |
| Shambler | 46 | 64 | 76 | 80 | 91 |
| Skinwalker | 22 | 64 | 90 | 96 | 99 |
| Strigoi | 12 | 29 | 83 | 90 | 85 |
| Ushi-Oni | 8 | 42 | 83 | 91 | 97 |
| Wendigo | 6 | 29 | 75 | 89 | 95 |
| Werewolf | 1 | 29 | 78 | 95 | 96 |
| White Lady | 50 | 66 | 93 | 94 | 97 |
| **Total** | **414 (28%)** | **744 (50%)** | **1234 (82%)** | **1367 (91%)** | **1423 (95%)** |

New cards, damage through per use (all grades): Thermite Charge 6.1, Grimoire 5.9, Brine Jet 3.0, Silver Round 2.5,
Pillar of Salt 2.4, Mason Jar 2.4, Flame Burst 2.0, Athame 2.0, Quartz Shard 1.9, Sabre 1.8, Gravedigger's Shovel 1.5,
Holy Water 1.4, Rune Staff 1.3, Letter Opener 1.3, Salt Shovel 1.2, Silver Cane 1.0, Sling 0.9. The bots never play
Hex, Uncork, Toll, the Sack of Road Salt's Salt Circle, Vigil or The Star (skills with no damage and no Blind/halve).

### Bots play support skills; play deck: flatter rarity, weapons 2× in the non-elemental share (2026-12-04, later)

The bots now play no-damage support skills from the monster's declared route: a defense boost of the kind of blow
coming (Vigil, The Star, Pacifying Song, Invoke, Protective Faith, Fervent Prayer, Barrier), Hex / Blind / Bind / Toll /
Uncork on a monster about to strike, a Salt Circle when it walks up to strike them. The play deck: rarity factors
flatter (Common 0.9, Rare 1.1, Legendary 1.2 per grade), and in the non-elemental share a card that deals damage
weighs double. At D alone (1,500 games each): bots 419, + flatter rarity 417 (no effect), + weapon lean 426; the whole
99-card pool with no play deck: 382 (the deck helps; the new elemental Commons are plainer than the old guns).

All-D / C / B / A / S, 4 players, 100 games per monster: **426 / 768 / 1235 / 1383 / 1420** (was 414 / 744 / 1234 /
1367 / 1423). 0 anomalies in 7,500 games.

| Monster | D | C | B | A | S |
|---|---|---|---|---|---|
| Werewolf | 2 | 28 | 73 | 92 | 95 |
| Barghest | 80 | 89 | 88 | 98 | 94 |
| Hellhounds | 27 | 63 | 87 | 93 | 97 |
| Skinwalker | 24 | 63 | 92 | 97 | 98 |
| Wendigo | 12 | 37 | 82 | 92 | 96 |
| Banshee | 12 | 44 | 85 | 96 | 98 |
| Ushi-Oni | 7 | 40 | 85 | 94 | 97 |
| Redcap | 27 | 38 | 69 | 86 | 94 |
| Poltergeist | 47 | 67 | 90 | 97 | 100 |
| White Lady | 47 | 71 | 94 | 95 | 98 |
| Strigoi | 12 | 36 | 77 | 90 | 86 |
| Adze | 21 | 48 | 87 | 94 | 96 |
| Shadow People | 27 | 31 | 66 | 83 | 88 |
| Shambler | 43 | 59 | 76 | 80 | 88 |
| Lesser Rakshasa | 38 | 54 | 84 | 96 | 95 |
| **Total** | **426 (28%)** | **768 (51%)** | **1235 (82%)** | **1383 (92%)** | **1420 (95%)** |

Support skill uses (all grades): Relic 1317, Reflection 584, Barrier 643, Hex 382, Salt Circle 725, Protective Faith 420, Vigil 225, Blind (Flashlight) 181, Invoke 128, Uncork 120, The Tower 119, Pacifying Song 99, The Star 97, Fervent Prayer 76, Toll 58, Bind 23.

## The designer's 12 picks (2026-12-04)

Silver-Wire Garrotte, Silvered Pocket Watch, Saint Michael's Lance, Wand of Rowan, Hand of Glory, Necromancer's Grimoire,
Sledgehammer, Bug-Sprayer Flamethrower, The Pyre-Keeper's Torch, Hunting Bow, Riot Shield, Bear Spray (pool 111). The
bots also now play Stigmata, Pyre, Inferno and Word of Unmaking. All-D / C / B / A / S, 4 players, 100 games per
monster: **443 / 812 / 1221 / 1388 / 1431** (was 426 / 768 / 1235 / 1383 / 1420). 0 anomalies in 7,500 games.

| Monster | D | C | B | A | S |
|---|---|---|---|---|---|
| Werewolf | 2 | 35 | 70 | 90 | 98 |
| Barghest | 79 | 95 | 86 | 97 | 97 |
| Hellhounds | 21 | 57 | 85 | 93 | 99 |
| Skinwalker | 30 | 71 | 87 | 100 | 98 |
| Wendigo | 7 | 45 | 80 | 90 | 97 |
| Banshee | 23 | 46 | 87 | 97 | 100 |
| Ushi-Oni | 13 | 46 | 87 | 93 | 93 |
| Redcap | 24 | 41 | 62 | 86 | 93 |
| Poltergeist | 44 | 65 | 93 | 95 | 100 |
| White Lady | 40 | 67 | 93 | 96 | 97 |
| Strigoi | 14 | 47 | 77 | 88 | 91 |
| Adze | 22 | 49 | 87 | 95 | 98 |
| Shadow People | 31 | 31 | 70 | 85 | 84 |
| Shambler | 60 | 68 | 75 | 88 | 87 |
| Lesser Rakshasa | 33 | 49 | 82 | 95 | 99 |
| **Total** | **443 (30%)** | **812 (54%)** | **1221 (81%)** | **1388 (93%)** | **1431 (95%)** |

Damage through per use: Cast Down 6.6, Eldritch Bolt 6.4, Rowan Bolt 4.4, Smash 4.3, Gout 3.6, Strangle 3.2, Draw 2.3, Thrust 2.1, Mace 1.6, Torch Bludgeon 1.6. Uses: Draw 1143, Riot Shield Cover 201 / Hunker Down 217, Stop the Clock 90, Pyre 42, Smite the Serpent 22, Firewall 20, Light the Fingers 16, Inferno 15, Stigmata 14, Word of Unmaking 9.

### Weapon analysis (2026-12-04)

Hunting Bow Draw 7, Pyre-Keeper's Torch Bludgeon die + 1; all-D / C / B / A / S: **446 / 812 / 1225 / 1391 / 1431**.
The full per-skill table (damage through per use, by grade and rarity, with outliers) is in docs/WEAPON_ANALYSIS.md.

### Final weapon tuning (2026-12-04)

Sniper Shots by Marksmanship, spells backfire below Arcane B, Rip total − 2, Sling 5 [2-4], elemental Bludgeons die + 1,
Reel In 5, Shoot 7, Slash −2 toughness; the bots' Luck now nudges for a stat-dependent requirement. All-D / C / B / A /
S: **447 / 810 / 1239 / 1392 / 1429** (was 446 / 812 / 1225 / 1391 / 1431). Sniper Shots uses D / C / B / A / S:
10 / 5 / 44 / 76 / 73 (was 36 / 26 / 44 / 76 / 74). Per-skill table: docs/WEAPON_ANALYSIS.md.


## Quirks (2026-12-04)

**Calibrated Power**: a second, larger run with the quirks costing no Power (150 games a cell) set each quirk's Power; the table and method are in docs/QUIRKS.md (Calibrated Power). The table below is the first run, with the old flat costs (3 / 2) included.

`node tools/quirkImpact.mjs 6 D,C,B,A,S`: the win rate with every investigator carrying the quirk, minus the same team without it. All monsters, 6 games each (90 a cell, about ±5 points of noise; the C column looks noisy). The change includes the Luck the quirk's Power cost takes away. One investigator with a quirk in a real team costs roughly a quarter of this. Old Wound's row is the new rule (Speed −1 grade for 5 turns), rerun at D–B; the old one (start Sprained) was −20/−50/−18 at D/C/B.

| Quirk | Power | D | C | B | A | S | Mean change |
|---|---|---|---|---|---|---|---|
| (none) | | 22% | 59% | 80% | 92% | 92% | |
| Old Wound (new rule) | 3 | +3 | -9 | -2 | -1 | +4 | -1.0 |
| Gambler | 2 | -7 | -27 | -6 | -6 | +0 | -8.9 |
| Heavy-Footed | 3 | -7 | -19 | -9 | -8 | +4 | -7.6 |
| Non-Confrontational | 2 | -4 | -11 | -12 | -3 | +0 | -6.2 |
| Hoarder | 2 | +0 | -14 | -8 | -2 | -1 | -5.1 |
| Glass Jaw | 3 | +1 | -10 | -4 | +0 | -1 | -2.9 |
| Creature of Habit | 3 | -3 | -6 | -3 | -1 | -1 | -2.9 |
| Agoraphobic | 3 | -1 | -4 | -1 | -2 | -1 | -2.0 |
| Claustrophobic | 3 | +0 | -2 | -2 | -4 | +0 | -1.8 |
| Night Owl | 2 | +0 | -14 | -2 | +3 | +4 | -1.8 |
| Clumsy | 3 | +2 | -7 | -6 | +1 | +0 | -1.8 |
| Bleeder | 3 | -1 | -4 | -2 | -1 | +1 | -1.6 |
| Butterfingers | 2 | +3 | -13 | -1 | +4 | +0 | -1.3 |
| Death Wish | 2 | -1 | -3 | -6 | +0 | +4 | -1.1 |
| Grave Chill | 2 | +1 | -2 | +0 | -1 | -1 | -0.7 |
| Sleepwalker | 2 | +7 | -12 | -2 | +0 | +6 | -0.4 |
| Hot-Headed | 2 | +3 | -4 | -3 | +0 | +2 | -0.4 |
| Bad Influence | 3 | +1 | -3 | +0 | +0 | +0 | -0.4 |
| Thin-Skinned | 3 | -1 | -1 | +0 | +0 | +1 | -0.2 |
| Jinxed | 2 | +0 | +0 | +1 | -1 | -1 | -0.2 |
| Restless | 2 | +1 | +1 | -1 | -2 | +1 | -0.0 |
| Impatient | 2 | +3 | +1 | -3 | -2 | +1 | -0.0 |
| Lightning Rod | 2 | +0 | +0 | +0 | +0 | +0 | +0.0 |
| Compulsive | 2 | +0 | +0 | +0 | +0 | +0 | +0.0 |
| Dropout | 3 | +0 | +1 | -2 | +0 | +2 | +0.2 |
| Jumpy | 2 | +3 | +1 | -1 | +1 | +0 | +0.9 |
| Sentimental | 3 | +3 | +1 | +1 | +1 | +0 | +1.3 |
| Loner | 2 | +9 | -3 | +0 | -1 | +7 | +2.2 |
| Night Eyes | 2 | +2 | +3 | -2 | +2 | +7 | +2.4 |
| Numb | 2 | +11 | +2 | -2 | +2 | +3 | +3.3 |
| Light Traveller | 2 | +14 | -2 | +0 | +0 | +4 | +3.3 |

## Event cards, round 2 (2026-12-04)
What changed (designer): the Event play deck (40: 10% Globals, 10% Mindsets, 80% the rest), six survivor-tally cards
(Grateful Townsfolk, Survivor’s Guilt, Survivor’s Testimony, Town in Panic, Trapped Survivor, Shaken Nurse; Distant
Screams’ −2 only while no one has Died), Brambles and Flooded Out acting on monsters, the expert bots judging Event
cards (bot.js judgeEvent) instead of taking every one, and the fix to monster step loss (it now stops short).

All grades D-S, 4 players, expert bots, 100 games a monster (7,500 games each side), before = the code before the
Event deck (b381d50~1). Points: the win rate of games where the card was drawn against games alike in grade,
monster and number of Events drawn; with about 700 draws a card, ±4 is noise. 0 anomalies.

| Grade | Win (now) | Win (before) | Events drawn per game |
| --- | --- | --- | --- |
| D | 31.4% | 29.8% | 3.1 (was 3.0) |
| C | 59.7% | 54.0% | 3.8 (was 3.6) |
| B | 89.5% | 82.6% | 4.9 (was 4.9) |
| A | 95.0% | 92.8% | 5.2 (was 5.1) |
| S | 97.2% | 95.3% | 5.7 (was 5.6) |

| Card | Points now | Drawn | Points before | Drawn |
| --- | --- | --- | --- | --- |
| Lightning Storm | -18 | 640 | -18 | 1257 |
| Survivor’s Testimony | -4 | 1195 | - | 0 |
| Message Cypher | -4 | 750 | 0 | 656 |
| Flooded Out | -3 | 905 | -2 | 953 |
| Huddled Survivors | -3 | 772 | -2 | 848 |
| Nailed Shut | -2 | 707 | -6 | 1000 |
| Sinkhole | -2 | 1008 | 1 | 537 |
| Curious | -2 | 349 | 3 | 1007 |
| Police Patrol | -2 | 791 | 0 | 741 |
| Insane Survivor | -2 | 961 | -7 | 898 |
| Distant Gunshots | -2 | 521 | 0 | 896 |
| Lockdown | -1 | 953 | -5 | 977 |
| Spirit Board | -1 | 1105 | 3 | 888 |
| Hiding Spot | -1 | 816 | 5 | 685 |
| Shaken Nurse | -1 | 934 | - | 0 |
| Town in Panic | -1 | 675 | - | 0 |
| Distant Screams | 0 | 1017 | 0 | 564 |
| Haunted Portrait | 0 | 869 | 1 | 858 |
| Bumped Shelf | 0 | 855 | 2 | 906 |
| Tarot Cards | 0 | 766 | -6 | 769 |
| Ominous VHS | 0 | 759 | -4 | 915 |
| Hidden Passage | 0 | 482 | 3 | 879 |
| Overgrown Brambles | 0 | 938 | 2 | 842 |
| Rushed | 0 | 269 | 5 | 992 |
| Injured Survivor | 1 | 1067 | 2 | 793 |
| Meticulous | 1 | 599 | 2 | 788 |
| Peculiar Mirror | 1 | 866 | 3 | 934 |
| Flickering Lights | 1 | 596 | 1 | 992 |
| Reckless | 1 | 517 | 6 | 1329 |
| Power Outage | 1 | 741 | -1 | 931 |
| Roof Collapse | 1 | 612 | -3 | 739 |
| Trapped Survivor | 2 | 1200 | - | 0 |
| Decrepit Truck | 2 | 643 | 6 | 671 |
| Grateful Townsfolk | 2 | 1192 | - | 0 |
| Survivor’s Guilt | 2 | 791 | - | 0 |
| Bright Moon | 2 | 659 | 1 | 952 |
| Wooden Boards | 3 | 650 | 0 | 833 |
| Fall Through | 3 | 676 | 3 | 786 |
| Consecrated Ash | 3 | 582 | 5 | 620 |
| Mighty | 4 | 437 | -2 | 943 |
| Chalk-Scrawled Narrative | 4 | 697 | -8 | 735 |
| Protective | 4 | 803 | 5 | 569 |
| Enigmatic Hourglass | 5 | 772 | 4 | 715 |
| Strong Winds | 8 | 632 | 8 | 1303 |
| (Haunted Portrait’s curse) | - | 0 | -9 | 43 |

Reading it: once the bots judge the cards, the old worst cards (Message Cypher, Chalk, Tarot, Huddled Survivors,
Hourglass) are all within noise: they were bot misuse, not bad cards. **Lightning Storm** (−18) is the one card still
clearly costly: damage with no upside. **Strong Winds** (+8) is the most helpful. The new survivor cards all sit in
the noise band. Win rates rose 2-7 points at every grade: B teams now win 89.5% (the goal is to challenge D-B).

## Survivors in the night (2026-12-04)
The Survivor cards became escort missions (rescue.js). All grades D-S, 4 players, expert bots, **10 games a monster**
(the designer's 10% protocol: 150 games a grade, about ±4 points by chance on each total). Before = the 100-a-monster run
just above (survivor cards as plain Live/Die choices). 0 anomalies.

| Grade | Win now | Win before | Avg rounds | Survivors met | Safe | Died in tow | Left behind | Still in tow at the end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D | 24.0% | 31.4% | 25.2 | 102 | 64 (63%) | 13 | 24 | 1 |
| C | 54.7% | 59.7% | 22.3 | 125 | 52 (42%) | 29 | 35 | 9 |
| B | 90.7% | 89.5% | 17.5 | 142 | 62 (44%) | 34 | 42 | 4 |
| A | 96.7% | 95.0% | 16.2 | 153 | 109 (71%) | 23 | 18 | 3 |
| S | 97.3% | 97.2% | 16.6 | 156 | 101 (65%) | 19 | 26 | 10 |

Pace: 19.6 rounds a game on average against 19.7 before: no measurable slowdown (the bots escort only within 20 spaces of
the van). About one survivor turns up a game; the bots bring roughly half of them home. D and C teams lost 5-7 points,
at the edge of what 150 games can show; B-S unchanged.

## Survivors, round two (2026-12-04)
13 more Survivor cards, safe places (Police Cruiser, Safe House, Church Sanctuary, Emergency Shelter, boarded
buildings, Hiding Spot), Searchlight, Rescue Helicopter, Volunteer Firefighters, Guardian Angel, Adrenaline, the
Shepherd Mindset, Signal / Megaphone / Stretcher / Cover, and the stat effects (docs/SURVIVOR_CARDS.md). The Event pool
is now 60 cards (8 Globals) and 7 Mindsets; the play deck still deals 40 (4 Globals, 4 Mindsets, 32 others: about 11
of them Survivors). All grades D-S, 4 players, expert bots, **10 games a monster** (150 a grade, about ±4 points by
chance on each total). Before = "Survivors in the night" just above. 0 anomalies.

| Grade | Win now | Win before | Events drawn a game | Survivors saved a game | Died a game | Safe | Left behind | Died in tow | Still out at the end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D | 31.3% | 24.0% | 3.1 (3.5) | 0.36 | 0.53 | 54 | 41 | 23 | 4 |
| C | 64.0% | 54.7% | 3.3 (4.1) | 0.25 | 0.79 | 38 | 70 | 34 | 7 |
| B | 85.3% | 90.7% | 5.0 (5.2) | 0.75 | 0.72 | 113 | 58 | 36 | 17 |
| A | 98.0% | 96.7% | 4.9 (5.5) | 0.83 | 0.55 | 124 | 57 | 11 | 5 |
| S | 97.3% | 97.3% | 5.8 (5.8) | 0.77 | 0.85 | 116 | 71 | 41 | 14 |

("Saved/Died a game" is the tally, pairs counting twice; "Still out" is in tow, sleepwalking or sheltered when the
game ended.) Pace: 20.0 rounds a game against 19.6. D and C gained 7-9 points, B lost 5: all near the edge of what 150
games show, so read it as no clear change overall. The bots now leave more survivors behind (the Deputy and the Twins
exhaust a defense die for good, so the bots only take them with a white die; a Possessed Neighbour without a Holy card
or Faith is a gamble): about 0.55-0.85 Dies a game against 0.25-0.5. No single new card stands out past the noise
(every one drawn 3-165 times, mostly ±15 points).

Afterwards (designer, 2026-12-04): the Deputy and the Twins now cost a white die only (from defense, else the reserve),
so a black die is never lost to them; the bots always take them when they can pay.

## The TOC and the new baseline (2026-12-06)
The TOC is built (docs/TOC.md), with the designer's new no-TOC baseline: Scouting offers one card a player (was
players + 1), a Care Package holds one a player (was 5), 1 Defense slot lit or not (was 2 lit), survivors run from 3
(was 5). Expert bots, 4 players, **10 games a monster** (150 a row, about ±4 points by chance on a total). 0 anomalies.

**Starters (Mikey, Dylan, Monica, Susan), no TOC:** 27 / 150 (18%). Barghest 9/10; Shambler 5; Poltergeist 4; White
Lady 3; the rest 0-2. By the stars rule every monster but the Barghest is now ★★★. The stars in the cards are not
changed (the designer: re-rate after the TOC and Home Base).

Which part of the new baseline costs the most, measured by giving the starters a stand-in TOC that restores it
(`TOC_STAT`; Speed B is players + 1 cards and a run of 4, close to the old):

| Starters with | Wins / 150 |
|---|---|
| Nothing (the new baseline) | 27 (18%) |
| TOC Fighting B (the light slot back) | 34 (23%) |
| TOC Speed B (one more card to choose; run 4) | 40 (27%) |
| Both (about the old game) | 48 (32%) |

**Grades, no TOC** (now / the last run before, "Survivors, round two"):

| Grade | Win now | Before |
|---|---|---|
| D | 24% | 31% |
| C | 42% | 64% |
| B | 81% | 85% |
| A | 94% | 98% |
| S | 90% | 97% |

**Grades with a TOC of the same grade in every stat** (`TOC_GRADE=same`; at C it gives nothing, and the C row came out
identical to the no-TOC run, game for game):

| Grade | No TOC | TOC at the same grade |
|---|---|---|
| C | 42% | 42% |
| B | 81% | 82% |
| A | 94% | 97% |
| S | 90% | 99% |

By monster (no TOC → same-grade TOC), the ones still hard at B: Redcap 80% → 50%, Shadow People 80% → 33% (both ±15 by
chance at 10 games), Werewolf 50% → 90%. At A with a TOC only the Shadow People (90%) and the Shambler (80%) drop a game.

Reading: the new baseline hits the low grades hardest (C −22 points, D −7, the starters about −14); a B team barely
notices it. A TOC adds little at B (one grade in each stat is B: the smallest step of each ladder) and closes the
game out at A and S. A real TOC is up to three specialists, not every stat at one grade: these rows are its ceiling.

## The Malformed Werewolf (2026-12-06)

The first of the ★ monsters for new teams (designer: a straight downgrade of the Werewolf, starters ~75%). Option A
from the CARD= tests: one die, health 12, toughness 2, Attack 3, Howl 3 (radius 3), Heal 3. With one die the Werewolf's
"−1 die" at 4 silver hits would leave it nothing to roll (the CARD= runs kept it: 47/60, 78%), so its track is
−1 toughness at 2 hits, −1 toughness at 4, Howl disabled at 6.

Starters, 4 players, expert bots, no TOC: **44 of 60 (73%)**, 0.9 dead a game, 23.8 rounds.

By grade (10 games each): D 73%, C 82%, B 100%, A 100%, S 90%, SS 100%.

Levers if it should be easier: toughness 1 (88% in the CARD= tests); harder: health 14 with Attack 4 (67%).

Under the star rule of 2026-12-06 (the lowest team grade winning 75%; docs/BALANCE.md) its D run (73%) puts it at
★★, a whisker short of ★: the card keeps ★ for now, pending a bigger D run or a small nudge (toughness 1 gave 88%).

## The Prime Werewolf (2026-12-06)

The first ☠ (1 Skull) monster: 75% wins only for an all-SS team. The designer's answers: the summoned wolf by
experiment; at most 3 at a time; every monster on the map must die; a wolf answers at the Investigation marker nearest
the Prime with no summoned wolf on it; the Werewolf's evidence but for the lair (Hidden Cavern); the extras (Blood
Moon, a wolf already out at midnight, Alpha's Command) only if needed to reach the target. None was needed.

**Which wolf answers** (4 players, expert bots, 40 games each):

| Team | Summons a Werewolf | Summons a Malformed Werewolf |
|---|---|---|
| All SS | 53% | **78%** |
| All S | 30% | 43% |

Chosen: the Malformed Werewolf. **The full protocol** (10 games a grade): D 0%, C 0%, B 0%, A 30%, S 60%, SS 70%. All
the SS games together: 38 of 50 (76%); S: 23 of 50 (46%). Starters: 0 of 10.

**The bots.** With several monsters out they now finish off a monster they can kill (its dice and its Pack bonus go
with it), lean on the most worn-down one, and value silver on the Prime more (it also stops that round's Alpha’s
Hide). Over the same 40 seeds at SS and at S it changed choices but not a single result (78% and 43% either way): the
fight is decided by Savage Pursuit (25 of 52 deaths in 40 SS games; Blood Feast 8, the Howl 6), which reaches 12
spaces and can't be run from. Levers: Savage Pursuit's reach or damage (easier), a full Werewolf answering (53% at
SS: harder), Blood Moon or a wolf already out at midnight (harder).

## The Redcap's levels: the Goblin and the Red Monarch (2026-12-06)

**The Goblin** (★, target 75% for all-D teams): the Redcap with normal weapons biting a little, no extra dice from
its track, and Skulk (Retreat 6). All-D, by toughness and health:

| Card | Games | All D |
|---|---|---|
| toughness 4, 8 health | 40 | 53% |
| toughness 3, 8 health | 40 + 30 | 75%, 66% (71%) |
| toughness 2, 8 health | 40 | 98% |
| **toughness 3, 7 health** | 40 + 30 | 80%, 71% (**76%**) |

The protocol's 10 games (the 30's first 10 again): D 54%, C to SS 100%. Starters: 15 of 20 (75%).

**The Red Monarch** (☠, target 75% for all-SS teams). The designer's answers: SS around 75% makes it ☠; once it falls
the win is secured, and its Goblins flee for the edge of the map, Retreat there and vanish two turns later, each one
stealing 5 Obols of the bonus loot; the Blood-Soaked Crown as pitched; the Redcap's observations with its own lair;
the Goblins keep their Skulk. All-SS, 40 games each:

| Card | All SS |
|---|---|
| 18 health, toughness 10 (as pitched) | 60% |
| Iron-Shod Charge 10 / health 15 / court's howl 4 / health 16 with Charge 10 | 63% / 65% / 60% / 65% |
| one die from the track instead of two | 63% |
| toughness 9 (18, 16 or 14 health) | 70% / 70% / 70% |
| toughness 8, 18 health | 85% |
| toughness 8, 20 health | 83% |
| **toughness 8, 22 health** | **78%** |

At toughness 10 an SS weapon (about 9) can't hurt it: only iron, holy and Piercing do, and the first iron hits give it
dice. The protocol at 22 / 8: D 0%, C 0%, B 0%, A 30%, S 60% (40% over 40 more), SS 80%. Starters: 0 of 20.

The Crown in practice (20 SS games): it drank blood in 44 of its 51 turns and dried in 7. The bots fight it head-on;
they don't try to starve it (turtle behind defense and salt for a few turns), so the Crown is mostly a heal for it
here. A bot that plays for the Crown is a possible upgrade; a human team that does will find it easier than this.
The court's flight works: in 3 secured wins out of 20 with Goblins out, 2 of 5 fleeing Goblins got away.

## Hypothesis: a Pack of Barghests (2026-12-06)

Three Barghests at once: the usual one at the town entrance by the bridge, two more on the nearest road spaces
(`PACK=2`: monsters.js spawnPack, a test hook; `PACK_OFF='Death Gaze'` takes abilities off the extra ones). Expert
bots, 4 players, 20 games a grade, the same seeds:

| Barghests | D | C | B | A | S | SS | By the rule |
|---|---|---|---|---|---|---|---|
| one (the card) | 95% | 100% | 75% | 95% | 90% | 80% | ★ |
| three | 25% | 50% | 30% | 30% | 33% | 22% | beyond ☠ |
| three, Death Gaze 6 | 30% | 50% | 30% | 35% | 29% | 22% | beyond ☠ |
| three, Death Gaze 4 | 30% | 55% | 25% | 40% | 29% | 26% | beyond ☠ |
| three, only the first has Death Gaze | 80% | 90% | 45% | 60% | 75% | 35% | ★ (noisy) |

Reading: the pack doesn't get easier as the team gets better: nothing can wear a Barghest down, so grades buy little
against it. Death Gaze decides it (53 of 72 deaths in 20 SS games; one Barghest's Gaze: 32), and its damage hardly
matters: every unblocked hit is an injury tier, so three Gazes put three tiers a turn on anyone in a line of sight
(at Gaze 4 it still killed 49). The bots also make it worse for themselves: they reach the Start space before the way
out opens and wait there in the open, where the pack rises (35-48 "reaches the Start space, but the way out won't
open" a seat in 20 games). Levers for a Pack of Barghests card: one Gaze for the pack (the alpha's), Gazes that don't
stack on one player in a turn, a shorter sight line, or a bot that waits out of sight until the way opens.

### The bots learn to survive the pack (2026-12-06)

Only one cleansed investigator has to reach the way out (bot.js gazeEscape). The plan: one runner (the least hurt,
cleansed or the one who goes to be; it stays the runner while it lives) and everyone else hides: indoors, where no
Barghest can go, out of every gaze's line, the nearest such space within 6 steps, and stays put there; nobody else
walks to the Church. When the way out opens the runner goes for it. Only a quick team plays it (Speed B+ on average).

What was tried, 20 games a grade (pack = three Barghests; one = the card):

| Bots | Pack D | C | B | A | S | SS | One D | C | B | A | S | SS |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| before | 25% | 50% | 30% | 30% | 33% | 22% | 95% | 100% | 75% | 95% | 90% | 80% |
| everyone cleansed hides, runner near the way out, others nearer the pack (the bait) | 15% | 40% | 75% | 80% | 100% | 95% | 90% | 75% | 100% | 100% | 77% | 100% |
| + the uncleansed hide too (only the runner cleanses) | 5% | 50% | 80% | 85% | 100% | 95% | 71% | 100% | 100% | 100% | 77% | 100% |
| + the nearest cover by walking, stay once hidden | 5% | 30% | 75% | 90% | 90% | 90% | 52% | 80% | 100% | 100% | 95% | 100% |
| + a sticky runner | 5% | 25% | 80% | 90% | 85% | 95% | 52% | 61% | 100% | 100% | 95% | 100% |
| **+ only a Speed B+ team plays it** | 25% | 50% | **80%** | **90%** | **85%** | **95%** | 95% | 100% | **100%** | 95% | 95% | **100%** |

Reading: hiding wins the pack for a team that can get to cover between gazes (B and up: +50 to +70 points). A slow
team (D, C: 2-4 spaces a turn) can't: it is caught on open ground on the way to cover, and waiting for the way out
takes longer, so it did 20-40 points worse with the plan; it now keeps the old way (everyone cleansed, everyone
heads for the way out, whoever is first escapes). The bait (decoys standing nearer the pack than the runner) didn't
help on its own: the pack's gaze reaches the decoys wherever they wait in the open. The Pack of Barghests with these
bots: ★★★ by the rule (B 80%); the starters 25%.

## The Pack of Barghests (★★★) and the Alpha Pack (☠) (2026-12-06)

The cards: `barghest-pack` (three Barghests; Hidden Cavern) and `alpha-pack` (the Alpha and two Barghests; Uncovered
Grave). Melee skill damage now breaks blocked doors. 4 players, expert bots, `TEAM_GRADE`.

**Pack of Barghests**, 10 games a grade: D 40%, C 50%, **B 80%**, A 100%, S 90%, SS 100%: ★★★ by the rule, as planned.

**Alpha Pack**, what was tried:

| Version | Games | C | B | A | S | SS |
|---|---|---|---|---|---|---|
| Flush Out as specified (no move): fizzled 26 times in 27, the Alpha is rarely within 2 of a building with someone in it | 10 | 60% | 80% | 100% | 80% | 100% |
| + it closes in 5 first | 10 | 60% | 90% | 100% | 70% | 80% |
| + closes in 8 (the hiders are 10-25 spaces off; the designer approved it, 2026-12-08) | 20 | 50% | 75% | 80% | 65% | 70% |
| + bots: one to a building, none within the Alpha's reach | 20 | 50% | 60% | 75% | 70% | 75% |
| pack of 3 or 4 Barghests besides the Alpha (`CARD` pack.count) | 10 | – | 70%/60% | 60%/60% | 40%/60% | – |
| the way out opens 5 / 7 rounds after midnight (card `wayOutAfter`) | 20 | – | – | 50%/45% | 45%/40% | 50%/35% |

Reading: the Barghest's objective hardly cares about the team's grade. The gaze lands as an injury whatever its size,
the escape needs one runner, and the stats that grow with grade (damage, toughness) don't touch either. Every lever
moved all the grades together, so the card is either ★★★★ (A 75%) or too hard for anyone at 75%; it can't be made
☠ (S under 75%, SS at 75%) by its numbers alone. It needs something that grows with grade: see the report.

## Werewolf movement and the full re-rating (2026-12-06)

The designer's rules for all three werewolves: they leap through windows both ways (straight across, never diagonally)
and move at half speed indoors (a step onto an indoor space costs 2). Then the full balance protocol, D to SS, 10 games
a cell, every monster (docs/BALANCE.md, 1,260 games, 0 anomalies), and every card re-rated by the 75% rule:

| Rating | Monsters |
|---|---|
| ★ | Barghest, Malformed Werewolf, Goblin |
| ★★ | none |
| ★★★ | Redcap, Banshee, White Lady, Poltergeist, Hellhounds, Skinwalker, Shadow People, Ushi-Oni, Strigoi, Shambler, Pack of Barghests |
| ★★★★ | Werewolf, Wendigo, Lesser Rakshasa |
| ★★★★★ | Adze |
| ☠ | Prime Werewolf, Red Monarch, Alpha Pack of Barghests |

With the werewolf rules the Werewolf did better at B (50% → 70%) and the Malformed Werewolf at D (73% → 90%): slowed
indoors, a werewolf that leaps in after a team in a building takes longer to reach them. The Prime Werewolf's SS fell to
70% in this run's 10 games (76% over the earlier 50); it keeps ☠.

## The Movement and Defense rework (2026-12-08)
docs/MOVEMENT_DEFENSE_SPEC.md built (Speed ladder, light bonuses read where you stand, one Defense slot plus stat
Defense, TOC Fighting as flat Defense, fear only in the dark, Close Call, the investigation lock). No rebalance yet
(the designer asked to wait; docs/BALANCE.md is marked stale). Smoke run, starters, expert bots, 4 players,
`REPLAY=1 BOT=expert node tools/playtest.mjs 4 all 4`: **59 of 84 won (70%)**, 0 replay anomalies. The bots do spend
Close Call (10 Luck blocks in 6 Werewolf games).

## The Shade (2026-12-09)
A ★ spirit for low-level teams, Incursions and (later) roaming spawns: 8 health, toughness 2, 1 die, weak to Fire and
Holy, a plain Kill (game/shade.js). **Shadow-bound:** +2 toughness in a dark space, none in a lit one. **Slip Through
Shadows** (4-5): teleport to the dark space nearest the nearest player (within 3), Attack 3. Chill Touch (1-3: Pursue
6, Attack 4), Fade (6: Retreat 6 into the dark). The expert bots don't follow it into the dark: they stand in a pool of
light (a lit space with every neighbour lit), so its Chill Touch has to come out into the light and its Slip lands out
of reach. Before that bot rule they struck it in the light 7 times in 93; after, 24 in 45.

Full protocol, `node tools/balance.mjs 10 D,C,B,A,S,SS shade` (0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Shade | ★ | 82% | 100% | 100% | 100% | 100% | 100% | ★ |

Starters, 4 players: 20 of 20 (0.3 dead a game); random layouts with `REPLAY=1`: 10 of 10, 0 replay anomalies.
Grade D at 40 games: 97 to 100% across runs, with the draft numbers and with stronger ones (Attack 6/5, 12 health,
toughness 3, 2 dice: all 97-100%). Since the Movement and Defense rework the other ★ raiders are there too (Goblin and
Malformed Werewolf: 40 of 40 at D, no one dead), so the card keeps the designer's draft numbers until the rebalance.
In Incursions (home/raid.js) raiders use only health, toughness and dice; from 2026-12-10 the Shade's Shadow-bound
holds there too (docs/HOME_BASE.md, Light).

## The Mare and the ★3 blind-spot fix (2026-12-14)
The first monster designed against docs/MONSTER_DESIGN.md: a ★★ plain Kill with one mechanic (Ride) and one small
rule (Keyholes); game/mare.js has the rules and the designer's answers. It rides a lone investigator (no teammate
within 2): Encumbered, no moving, and no harming it. Each of its turns, **Ridden Hard** steers them up to 4 spaces away
from the team (a dark space counts 2 farther), then the **Nightmare** deals Mental 3, then 4, 5... Ridden Hard is the
answer to the designer's question 3 ("a way to disrupt the group while riding"): reaching the rider costs movement
every turn. The bots run to a ridden teammate and favour the blow that throws it off.

**Tuning (20 games a row, D unless noted).** As pitched (14 health, toughness 3, Attack 3/4, any hit through toughness
throws it off): 100% at every grade from D to SS. Ranged hits broke every ride before it had a turn. The changes:
only a blow from beside the rider (Close) throws it off, through its toughness or with Iron or Magic; it rides hard the
moment it climbs on; it steers into the dark. Then the numbers:

| Variant (die attacks, Nightmare 3) | D wins |
|---|---|
| toughness 5 | 70% |
| toughness 6 | 55% |
| 24 health | 85% |
| toughness 5, 20 health | 65% |
| toughness 6, 20 health (the card) | 45% |
| toughness 5, 3 dice | 65% |
| toughness 4, 20 health, 3 dice | 65% |
| toughness 7 | 50% |

Nightmare 2 / 3 / 4 alone barely moved D (95-100%): the ride has to last before its damage matters. Toughness was
the sharpest lever, as the design doc says. Traced, the card at D: 12 rides, 7 throw-offs, 28 Nightmares and 5 riders
killed in 10 games; at C: 9 rides, 5 throw-offs, 30 Nightmares, 5 riders killed (9 of 10 won).

Full protocol, `node tools/balance.mjs 10 D,C,B,A,S,SS mare` (0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Mare | ★★ | 40% | 90% | 100% | 100% | 100% | 100% | ★★ |

(Corrected 2026-12-14: first printed as D 27%, by the balance.mjs miscount noted under the Preta.) On the target curve: the grade below (D) under 50%, C at 75%+, two grades up 90%+. Starters, 4 players: 10 of 20 (1.8
dead a game, 4 lost at dawn), in line with the ★★★ Redcap (9 of 20) and Pack of Barghests (10 of 20) and well below the
★ Goblin (20 of 20). Starter teams mix grades, and a lone D-speed investigator is the Mare's prey. Random layouts with
`REPLAY=1`: 0 replay anomalies in 6 games.

**The ★3 blind spot** (attackTiers.js `tiersFit`): a star's bag now has to hold at least as many of each tier as the
team has drawn (the Event deck's attack doesn't count), so 4 Normals rule out ★1 and ☠ and name a ★3 sibling. Expert
bots draw 4.0 Attack Obols before midnight at D, 5.2 at B, 2.6 at S (20 games each, Pack of Barghests and Redcap). No
bag changes, so no balance change.

## The Dullahan (2026-12-14)
The second ★★ monster designed against docs/MONSTER_DESIGN.md, and the Mare's opposite: a team that bunches up gets
lashed together (game/dullahan.js has the rules and the designer's answers). **Bloody Lash:** Gallop (Pursue 8, Lash a
die) hits its target for the roll and everyone within 1 space of them for half, rounded up. **Gates Flung Open:** every
locked, blocked or one-way door it crosses is breached for good. Ride Down is the Ushi-Oni's Trample (a die, 6).

**Tuning (expert bots, 4 players).** As pitched (16 health, toughness 4): D 85%, C 90%, B 100% (20 games). Then, 40
games a cell, with the bots' spacing habit:

| Card | All D | All C |
|---|---|---|
| toughness 6, 20 health | 25% | 80% |
| toughness 6, 16 health | 33% | 83% |
| toughness 5, 20 health (the card) | 40% | 88% |

**The spacing habit, and a Trample bug.** The expert bots now close in on a space beside the Dullahan with no teammate
within 1 (flanking from opposite sides leaves them 2 apart), if it costs at most 2 more spaces than walking straight at
it. At first that *lost* games at D (33% against 50% without it, 40 games, toughness 6 and 20 health), and Ride Down hit
twice as often (75 charges landed in 10 games against 38). Bunched-up bots kept ending on the monster's own space, and
a Trample whose target shares its space had no path, so the charge went nowhere: crowding it was a shield. Now a charge
runs over anyone on its own space as it sets off (monsterTurn.js `trampled`; the Ushi-Oni has the same Run Down and
stays where it was: 45/80/100% at D/C/B before, 50/85/100% after, 20 games). With the fix, spacing is about even: D 25%
spaced against 33% bunched, C 80% against 78% (40 games each). The half-damage Lash is mostly blocked by Defense (1-3
damage), so standing apart wins little; standing together costs little. The Lash *was* landing: 37-75 splashes in 10
games at D.

Full protocol, `node tools/balance.mjs 10 D,C,B,A,S,SS dullahan` (0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Dullahan | ★★ | 36% | 73% | 100% | 100% | 100% | 100% | ★★★ |

(First printed as C 73% and called borderline: the balance.mjs miscount noted under the Preta. Recounted with the
half-damage Lash it was C 80%.) Starters, 4 players: 13 of 20 (1.3 dead a game; the Mare 10 of 20). Random layouts
with `REPLAY=1`: 0 replay anomalies in 6 games.

**Full-damage Lash (designer, same day).** Everyone beside the target now takes the full roll. 40 games a cell: D 43%,
C 85%, B 100%; the protocol: D 40%, C 80%, B-SS 100% (0 anomalies): ★★. Recounted (the balance.mjs fix): D 40%, C 80%, B-SS 100%, ★★. Now
spacing does what it should against the Lash: in 20 traced games at D, spaced bots took 122 splash hits against 217
bunched. But Ride Down's charge hit them more (223 against 185), and the wins came out even (8 against 10 of 20; 40
games: 43% against 45%). Trample punishes the spread-out line as the Lash punishes the clump, so neither formation wins.

## The Preta (2026-12-14)
The third ★★ monster designed against docs/MONSTER_DESIGN.md and the first Spiritual one: the hungry ghost (Sanskrit
*preta*; the designer asked for an older, more exotic name than "Hungry Ghost"). An Incorporeal Spirit weak to Fire
alone, a plain Kill (game/preta.js). **Hunger** grows by 1 each round as it rolls and is added to every attack (Grasp:
Pursue 6, Attack a die; Devour: Pursue 6, Consume a die, healing what gets through; Drift: Retreat 6). **An offering:**
an investigator beside it discards any Equipment card and its Hunger drops to 0 (its weakness track's ∞ entry, so the
Equipment panel offers it). The question it asks: what will you give up? Expert bots feed it at Hunger 2 or more, the
card they value least against it, keeping a weapon that can hurt it.

**Tuning (expert bots, 4 players, 40 games a cell).** Feeding is the counterplay, and it works:

| Bots feed it at Hunger | All D | All C |
|---|---|---|
| never | 5% | 40% |
| 1 | 23% | 78% |
| 2 (kept) | 18% | 78% |
| 3 | 10% | 75% |

At Hunger 2 they fed it 26 times in 10 games at C; its Hunger reached 3 or more in 10 rounds of 72. Then the card:
as pitched (18 health) D 18%, C 78%; toughness 3: D 43%, C 90%; **16 health (the card): D 25%, C 83%.**

Full protocol, `node tools/balance.mjs 10 D,C,B,A,S,SS preta` (0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Preta | ★★ | 30% | 80% | 100% | 100% | 100% | 100% | ★★ |

Starters, 4 players: 7 of 20 (2.6 dead a game: starter teams, low in Fighting, struggle to get through toughness 4 and
pay in cards). Random layouts with `REPLAY=1`: 0 replay anomalies in 6 games. The monster row on screen shows its
Hunger (and, while the Mare rides, whom it rides).

**A tool bug found on the way.** The Preta's C came out 73% in the protocol, exactly as the Dullahan's had twice.
`tools/balance.mjs` read playtest.mjs's columns (Win, Loss, Lost in the night, Undecided) and added all four up as the
games played; "Lost in the night" counts games already among the others, so 8 wins in 10 games with one lost in the
night read 8 of 11. The column came in on 2026-12-10, so only runs since then are off (the Mare, Dullahan and Preta
today; the Shade's run and the 2026-12-06 table predate it). Fixed, and all three re-run (above and in BALANCE.md):
Mare D 40%, C 90%; Dullahan D 40%, C 80%; Preta D 30%, C 80%; all ★★, B to SS 100%.

## The Ankou (2026-12-14)
The fourth ★★ monster, the first objective monster at ★★, and the first redesigned from its legend under
docs/MONSTER_DESIGN.md §1.13. The first pitch parked Death's cart at a lair and banished him by sitting on it; the
designer asked whether that matched the folklore (it didn't), and the redesign maps each item of the Breton legend to a
rule (the list heads `src/game/ankou.js`). **He can't be killed** (no health). The cart keeps to the streets; from
midnight he has **come for one investigator** (the most hurt), and a companion walks from the cart through any door to
strike them, so a building is no refuge (the designer's answer 3). **Win by pulling the linchpins:** beside the cart, an
unslotted rolled 6 pulls one, one a round, 4 in all; Death's touch hurts the puller (2 dice, Spiritual) and makes them
the Marked, then the horses bolt 8 spaces away. Magic, or a blow through his toughness, makes the horses **shy**: the
cart doesn't move on its next turn. Weak to Magic (answer 2). A new Lair, the **Ossuary** (answer 4: a charnel house,
meant for any death-bound monster). New Observation: Creaking Wheels.

**Tuning (expert bots, 4 players; 20 games a cell, then 40).** As pitched (2 pins, reach 4, Fetch a die + 1, The Head
Turns on the nearest) every team won: D, C and B 100%. The cart drove into the team's arms and both pins came out in a
round. The fixes, in order: the cart stops farthest from the other investigators, the horses bolt after each pin,
Death's touch, one pin a round, 4 pins, reach 8, Fetch 2 dice, and The Head Turns on everyone in sight. The steps in
between ran 20 games a cell and stayed between 60% and 100% at D to B until the last few came in together.

| Card | All D | All C | All B | All A |
|---|---|---|---|---|
| As pitched (20 games) | 100% | 100% | 100% | |
| All the fixes above (40 games, two runs) | 48% | 75-80% | 83% | 85% |
| **Plus steady horses: no shying two turns running (the card; 40 games)** | **50%** | **75%** | **78%** | **93%** |

The last fix came from the A teams' losses: 5 of their 6 were "lost in the night". Bots with a crossbow and a Pin-Cushion
Poppet made the horses shy from range every turn (27 times in one traced game), so the cart sat where no one could reach
it and the companion "can't reach" the Marked; nobody pulled a pin, and dawn came. Two smaller fixes on the way: the cart
rises on the street nearest its Lair (a Lair in a walled yard stranded it), and bots shy the horses only when a teammate
can walk to the cart's side within 3 steps.

Full protocol, `node tools/balance.mjs 10 D,C,B,A,S,SS ankou` (0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Ankou | ★★ | 40% | 70% | 80% | 80% | 100% | 100% | ★★★ |

By the rule's 10 games that's ★★★ (C 70%); over 40 games C won 75%, exactly the bar. The card keeps ★★ as a
borderline placeholder, as the Dullahan did. The curve is flatter than the others (D to B within 30 points): pulling a
pin needs a 6, which no grade improves, so luck evens the grades out.

Starters, 4 players: 8 of 20 (2.8 dead a game). The monster row shows whom he has come for, the linchpins pulled, and
whether the horses are shying or steady.

## Cape Lament, the third map (2026-12-14)
A new built-in map (README, Cape Lament): a fishing town on the Oregon coast split by a tidal bay, with three ways
across (the highway bridge, the sandbar at low tide and the trail round the bay head), the lighthouse on a dead-end
headland, the cannery pier and the beach. Same sweep on all three maps for comparison: expert bots, 4 players,
`TEAM_GRADE=<g> MAP=<map> LAYOUT=random REPLAY=1 node tools/playtest.mjs 10 all 4` (22 monsters × 10 games,
220 games a cell, 0 anomalies and 0 replay mismatches in all 3,300).

| Grade | Cape Lament | Hawthorn Bend | Elderwood Manor |
|---|---|---|---|
| D | 53% | 62% | 52% |
| C | 69% | 75% | 67% |
| B | 74% | 78% | 72% |
| A | 84% | 90% | 85% |
| S | 90% | 96% | 89% |

Cape Lament plays like Elderwood Manor (within 2 points at every grade) and 4 to 9 points harder than Hawthorn
Bend (likely the bay: the walk between the two halves of town is long; not measured).
By monster (Cape Lament D / C / B / A / S, 10 games each; Hawthorn Bend in brackets):

- **Shambler** 50 / 40 / 40 / 80 / 80 (80 / 90 / 50 / 100 / 100): every loss is the whole team Enveloped with
  no one dead. Likely its chase pins them on the headland, the sandbar and the bridge, the map's dead ends
  and bottlenecks (not traced). The biggest map effect in the sweep; if it should match the other maps, the lever is the bot
  (keep away from dead ends while it's chasing), not the map.
- **White Lady** 70 / 90 / 70 / 90 / 90 (100 at every grade); Elderwood Manor is 40-50.
- **Alpha Pack of Barghests** 0 / 10 / 30 / 40 / 50 (30 / 30 / 60 / 80 / 80).
- **Adze** at D: 50 (10); Elderwood also 10; worth a look, but 10 games.
- The rest are within the ±15 points ten games allow.

## Cape Lament: walkable lanes only (2026-12-14)
The designer: many spaces were walkable that shouldn't be; be intentional about the paths (bypasses and shortcuts
included) and block everything else, so the bots don't wander into nooks. The plan (`tools/build-cape-lament.mjs`)
now has one-space lanes only: the highway (barricaded where it leaves the map), Front Street, Harbor Road, Bay Street,
the headland trail and cemetery path, the bay-head trail, the beach and sandbar, the alley between the market and
the pharmacy (a new shortcut), three short spurs that lead somewhere (the Unmarked Grave, the chapel doorstep, the
cannery pier). 303 walkable spaces before, 192 after (the buildings unchanged). 25 markers moved onto the lanes.

Same sweep as above, old and new map side by side (expert bots, 4 players, `LAYOUT=random REPLAY=1`, 22 monsters ×
10 games a cell; the old map's numbers reproduce the table above exactly; 0 anomalies in 2,200 games):

| Grade | New | Old |
|---|---|---|
| D | 55% | 53% |
| C | 71% | 69% |
| B | 77% | 74% |
| A | 82% | 84% |
| S | 90% | 90% |

Overall the same map to play. By monster (D / C / B / A / S, new then old), only these moved more than ten games
allow:
- **Barghest** 40 / 50 / 80 / 90 / 90 (70 / 90 / 100 / 90 / 100), and **Alpha Pack of Barghests** 0 / 0 / 0 / 10 / 50
  (0 / 10 / 30 / 40 / 50): harder. Likely the hounds run the team down on one-space lanes with fewer ways round
  (not traced).
- **White Lady** 80 / 100 / 90 / 90 / 100 (70 / 90 / 70 / 90 / 90), **Adze** 50 / 90 / 90 / 80 / 90
  (50 / 60 / 50 / 80 / 90): easier.
- **Shambler** 60 / 70 / 70 / 50 / 70 (50 / 40 / 40 / 80 / 80): the dead-end effect noted above is smaller.

## Three ★ base monsters: the Lantern Man, the Kappa, the Duppy (2026-12-15)
★ had four monsters but only one standalone base monster (the Shade); the other three are family entry rungs. The
designer chose three pitches, each built from its legend (the lists head each rules file) with one signature mechanic,
and asked for the Lantern Man's second idea to be tried and kept only if it proved both useful and fun.

- **The Lantern Man** (`src/game/lanternMan.js`): the fens' marsh light, Mental, a raider. **Drawn to the Light:** it
  comes for whoever stands in a lit space first. Light still gives +2 Defense and Movement, so the question is who
  carries the light. Weak to Magic and silver. New Observation: Phantom Lights.
- **The Kappa** (`src/game/kappa.js`): the river imp, Physical, a raider. **The Dish:** each round it rolls 2 dice
  everyone can see; beside it, spend free dice that mirror them exactly (the designer's mirror) to **bow**. It bows back
  and spills the water: no toughness, and halved blows, through its next turn. Weak to iron.
- **The Duppy** (`src/game/duppy.js`): the restless dead, Spiritual. Not a raider: its counterplay needs sites. Take
  **dry beans at the Market and beads at the Boutique** (the designer: one handful of each at a time; go back for
  more), and **scatter** one on your space. If it starts an action on or beside a scattered space, or steps onto or
  beside one, it stops to count: the rest of its turn is lost. Weak to salt and fire. A Kill whose counterplay sends the
  team to the sites (the hybrid the new win-condition mix leaves room for).

**Tuning (expert bots, 4 players).** As first carded (10 health, toughness 2, 1 die, Attack a die), the Lantern Man
died in two rounds: 100% at every grade. Health alone moved nothing (14 health and toughness 3: still 100%), and nor did
the second die alone. Toughness 4, 2 dice and die + 2 attacks brought all-D to 70-86% depending on the sample. The Kappa
and the Duppy started from those numbers (toughness 5 for the Kappa, as its bow takes toughness away).

**What each mechanic is worth** (the same games with the counterplay switched off):

| | All D with it | All D without it | Games |
|---|---|---|---|
| Lantern Man: Drawn to the Light (`drawnToLight:false`) | 86% | 74% | 160 |
| Lantern Man: Lie Low (`lieLow:false`) | 86% (137) | 85% (136) | 160 |
| Kappa: bowing (`BOT_BOW=0`) | 88% | 60% | 40 |
| Duppy: scattering (`BOT_SCATTER=0`), at 14 health | 72% | 40% | 40 |

- **Lie Low was dropped.** As tried: on your turn, in the dark, lie face-down; your turn ends, and it passes you over
  until your next turn. Bots lay low about once a game, when its blow was coming and they were too hurt to take it. It
  changed nothing (deaths 0.8 against 0.9 a game) and games ran a round longer: a skip-your-turn button, not useful and
  not much fun.
- **Drawn to the Light helps the team** without any bot habit: it walks into the +2 Defense of whoever stands in the
  light. A bot habit for it (at a fork, the hurt take the dark way and the fit the lit one) changed nothing (136 of
  160), so it was left out.
- **The Kappa's spill first lasted until a face-6 Refill.** A bow then spilled the dish for the rest of the fight (about
  1.3 bows and 0.35 refills a game) and all-D won 98%. Now it refills as it rolls for the next round, so a bow pays off
  for the teammates still to play that round: bow early, then strike.
- **The Duppy's counting doesn't freeze it.** It loses about 45% of its turns (traced: 6.5 scatters and 5 counts a game
  in 20 D games), and still kills (1.1 dead a game). A rule against counting two turns running (the Ankou's lesson)
  changed nothing (68% against 72%), so it was left out. 14 health → 12 to reach the target.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS lantern-man,kappa,duppy` (40 games a cell, 0 anomalies; the
10-game run had the Lantern Man at D 60%, inside its ±15 points):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Lantern Man | ★ | 78% | 100% | 100% | 100% | 100% | 100% | ★ |
| Kappa | ★ | 88% | 98% | 100% | 100% | 100% | 100% | ★ |
| Duppy | ★ | 83% | 90% | 100% | 100% | 100% | 100% | ★ |

Starters, 4 players, 10 games each (`REPLAY=1`, replays verified): Lantern Man 9, Kappa 7, Duppy 8. Random layouts
(all-D, 20 games): 20, 16, 18. Elderwood Manor and Cape Lament (all-D, 10 games): 8 / 9, 5 / 10, 10 / 10. 0 anomalies.

## Three more monsters: the Pontianak, the Jiangshi, the Ghūl (2026-12-15)
The designer chose three more pitches, two of them pure objectives (★ and ★★ each had only one) and a ★★ Mental Kill.
Their answers: keep facing on both, the nail needs a free 4+, any step counts as moving, and the Ghūl's One Blow is
the first blow that deals damage, **with no healing on later blows** (a griefer could undo the team's work).

- **A shared Facing rule** (`src/game/facing.js`): a facing monster turns at the end of each turn toward the one it hunts,
  along the longer axis, and its blows land only in front of it (the half-board it faces, and its own space).
- **The Pontianak** (`src/game/pontianak.js`): the Malay vampire-ghost, Mental, ★, a pure objective. Take an iron
  **nail** at an outdoor site; from **behind her** (any of the three spaces at her back), spend a free 4+ to drive it
  into the hole at her nape. Weak to iron. New Observation: Sickly Sweet Scent.
- **The Jiangshi** (`src/game/jiangshi.js`): the hopping corpse, Physical, ★★, a pure objective. Take yellow **paper**
  at the Curio shop, have the talisman **written** at the church, and from **in front of it** spend a free 5+ to stick it
  on. **Breath:** it finds only those who moved this turn (any step); if no one moved, everyone. Weak to fire. New
  Observation: Torn Talismans.
- **The Ghūl** (`src/game/ghul.js`): the Arabian desert ghoul, Mental, ★★, a raider, 16 health, toughness 3, weak to
  silver. **One Blow:** only the first blow each round that deals damage counts; later blows that round do nothing
  (blows stopped by toughness, traps and Events don't use it up).
- A seal (nail or talisman) holds only once three rounds have passed since midnight, like every objective's finish.

**Experiments (expert bots, 4 players).**

| | With it | Without it | Games |
|---|---|---|---|
| Ghūl: One Blow, all D | 50% | 80% | 20 |
| Ghūl: One Blow, all C | 95% | 100% | 20 |
| Jiangshi: Breath, all D | 78% (1.2 dead) | 80% (1.7 dead) | 40 |
| Jiangshi: Breath, all C | 83% | 83% | 40 |

- **The Jiangshi's seal die:** 4+ played as ★ (D 78%, C 83%); 6+ broke it (B 68%); **5+** gives ★★.
- **Breath** hardly moves wins but saves about half a life a game: the team stands still and lets one runner draw it.
  It stays: it makes the talisman a stealth play, which is the legend. Drain Qi became an Area Attack so Breath
  matters (who moved gets hit).
- **The Pontianak and walls.** As first built ("directly behind her"), a Pontianak with her back to a wall faced a
  decoy all night; SS teams lost a third of their nights. Fixes: behind is any of the three spaces at her back; decoys
  stand where she, turning to them, leaves a back space open, and when none does they draw her out to open ground; a
  run stops on the seal space for whoever holds the seal (an SS carrier overshot it). SS went from 65% to 98%.
- **One Blow** makes the team choose a striker each round; games run 3-4 rounds longer.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS pontianak|jiangshi|ghul` (40 games a cell, 0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Pontianak | ★ | 88% | 95% | 90% | 95% | 98% | 98% | ★ |
| Jiangshi | ★★ | 68% | 75% | 88% | 93% | 100% | 95% | ★★ (C borderline) |
| Ghūl | ★★ | 60% | 93% | 100% | 100% | 100% | 100% | ★★ |

Starters, 4 players, 10 games each (`REPLAY=1`, replays verified): Pontianak 8, Jiangshi 4, Ghūl 8. Random layouts
(all-D, 20 games): 19, 12, 17. Elderwood Manor and Cape Lament (all-D, 10 games): 9 / 9, 7 / 8, 3 / 8. 0 anomalies.
The Jiangshi's starters (4 of 10) are its weak spot: it's ★★ and the talisman takes two sites and a 5+.

## Three more: the Golem, the Kuchisake-onna, the Manananggal (2026-12-15)

Pitched from their legends (docs/MONSTER_DESIGN.md §1.13); designer's answers in each rules file's header.

- **The Golem** (`src/game/golem.js`): Prague's clay servant, Physical, ★★, a raider. **Emet:** beside it, spend a free
  die of your Arcane need (B 4+, one less a grade above, one more below, never above 6) to rub out a letter: −2
  toughness each, one a turn each. The third letter **topples** it on everyone beside it (🎲🎲 Physical each;
  designer: everyone, not only the eraser), it lies
  still a turn and keeps 4 toughness. **Literal:** it hunts whoever last struck at it or touched its brow.
- **The Kuchisake-onna** (`src/game/kuchisake.js`): the Slit-Mouthed Woman, Mental, ★, "pretty aggressive for her
  star level" (designer). **Am I pretty?** Before each blow her target's chosen answer decides it: Yes (a normal blow,
  she hunts you next turn), No (+2), Average (a Faith test: passed, she's baffled and her turn ends; never two rounds
  running), Candy (a bag from the Market stops the blow).
- **The Manananggal** (`src/game/manananggal.js`): the Visayan self-segmenter, Physical, ★★, flies. Her **legs** stand
  at her spawn: salt and fire blows on them **build up** (designer: build-up, not a discard), three ruin them (−2
  toughness, Rejoin becomes a plain hunt). She guards whoever is beside the legs. **Through the Thatch** drops on an
  investigator alone indoors. Ruined legs don't win (the designer found a legs win too easy).

**Tuning (expert bots, 4 players, 20-40 games a cell).**

| Change | All D | All C |
|---|---|---|
| Golem as built (20 health, the fall strips all toughness) | 100% | 100% |
| Golem, 40 health | 65% | 85% |
| Golem, faster (Pursue 6 / 4 / 8) | 85% | 100% |
| Golem, the fall keeps 4 toughness, 20 health | 37% | 80% |
| **Golem, keeps 4, 18 health (card)** | **38%** | **83%** |
| Manananggal as built (18 health) | 80% | 90% |
| **Manananggal, 22 health (card)** | **43%** | **78%** |
| Manananggal, 22 health, toughness 5 | 20% | 75% |
| Kuchisake-onna as built (16 health, toughness 4) | 68% | 83% |
| Kuchisake-onna, toughness 5 | 15-20% | 60% |
| **Kuchisake-onna, 18 health, toughness 3 (card)** | **78%** | **90%** |

**The counterplay, on and off (cards as tuned, 40 games).**

| | With it | Without it |
|---|---|---|
| Golem: rub out the letters, all D | 38% | 3% (3.8 dead) |
| Golem, all C | 83% | 28% |
| Manananggal: ruin the legs, all D | 43% | 18% |
| Manananggal, all C | 78% | 75% |
| Kuchisake-onna: answer (Average, candy), all D | 78% | 73% |
| Kuchisake-onna, all C | 90% | 98% |

- **The fall decided the Golem.** With no toughness left once fallen, health stopped mattering; keeping half its
  toughness made health a lever again.
- **The Kuchisake-onna's Question is mostly flavour for the bots:** they answer Yes unless Average is likely or they
  carry candy, and the Market trip costs C teams about what the stopped blows save. Levers if she should lean on it
  more: a stiffer Yes (she hunts you two rounds), or No adding more (bots rarely say No, so `question.no` moves
  nothing today).
- **The legs matter most at D** (43% against 18%); C teams kill her either way.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS golem,kuchisake-onna,manananggal` (0 anomalies):

| Monster | Card | All D | All C | All B | All A | All S | All SS | By the rule |
|---|---|---|---|---|---|---|---|---|
| Golem | ★★ | 38% | 83% | 100% | 100% | 100% | 100% | ★★ |
| Kuchisake-onna | ★ | 78% | 90% | 100% | 100% | 100% | 100% | ★ |
| Manananggal | ★★ | 43% | 78% | 95% | 100% | 100% | 100% | ★★ |

Starters, 4 players, 10 games each (`REPLAY=1`, replays verified): Golem 3, Kuchisake-onna 7, Manananggal 7. Random
layouts (all-D, 20 games): 12, 14, 13. 0 anomalies.

**Topple on everyone (designer, 2026-12-15).** The falling clay now lands on everyone beside the Golem, not only on the
one who rubbed out the last letter; the bots hold the last letter while anyone beside it is at Death's Door. 40 games a
cell: D 28%, C 78%, B-SS 100%: still ★★ (it was D 38%, C 83%), card numbers unchanged.

**The Kuchisake-onna reworked (designer, 2026-12-15: "more impactful").** Yes cost nothing, so the bots always said
it. Now: the first she asks becomes her **Interest** (she hunts only them, Pursue 8, Right Behind You lands beside
them), each blow at them +1 harder than the last, blocked or not, to **+10** (so Defense dice can't stall her). **No**:
the blow lands, then she lets go, and **Wrath** +1 on every blow at anyone for the night (to +3). **Average**: Faith
test; passed, no blow, her turn ends, the bonus holds (her Interest stays); failed, a Yes. **Bekko-ame**: one bag in
the whole game, at the Market; thrown, no blow, she lets go, no Wrath. Bots: the nearest fetches the bag; her Interest
lets go (bekko-ame, else Average at even odds, else No) once the bonus + 1 reaches 3 (`BOT_NO_AT`; she strikes twice a
turn) or at Death's Door.

| Card (all D unless said) | Answers on | Answers off | Games |
|---|---|---|---|
| **16 health, toughness 3 (card)** | **78%** | 78% | 40 |
| 16 / 3, all C | 95% | 100% | 40 |
| 24 health, toughness 3 | 70% | 60% | 30 |
| 30 health, toughness 3 | 63% | 53% | 30 |
| 20 health, toughness 4 | 57% | 47% | 30 |
| 24 health, toughness 4 | 57% | 40% | 30 |
| 16 health, toughness 5 | 50% | 40% | 30 |

- When the bots let go hardly matters (`BOT_NO_AT` 2, 3, 5: 75-78%).
- **At ★ numbers the answers don't move wins:** she dies within about six rounds of midnight, so her bonus peaks at +3
  (traced: 10 games, 33 Interests, the highest +3; 17 No, 5 bekko-ame). She is deadlier per blow, not longer-lived.
  A tougher body lets the mechanic bite (24 / 4: worth 17 points) but is ★★.

Full protocol (40 games a cell, 0 anomalies): D 78%, C 95%, B-SS 100%: ★. Starters (10, `REPLAY=1`): 7. Random
layouts (all-D, 20): 19.

**The Kuchisake-onna to ★★ (designer, 2026-12-15: option 2).** 24 health, toughness 4, so the fight lasts long enough
for her Interest to climb. Full protocol (40 games a cell, 0 anomalies): D 45%, C 85%, B-SS 100%: ★★. Answers off
(always Yes, no bekko-ame): D 33%, C 88%: worth 12 points at D, nothing at C (C teams kill her before it climbs).
Starters (10, `REPLAY=1`): 3. Random layouts (all-D, 20): 8.

## La Llorona (2026-12-15)

The designer chose her from two pitches (Krampus dropped). `src/game/llorona.js`: the Weeping Woman, Spiritual, ★★, a
plain Kill and a raider, weak to holy and salt; new Observation Distant Weeping (S, Wet Trail, Cold Spot, Distant
Weeping, Hidden Cavern).
- **The Cry:** at the end of her turn, 🎲 Spiritual on whoever is farthest from her, anywhere (as the crow flies); on
  her 6 (¡Ay, mis hijos!) the two farthest.
- **Into the River** (designer: disruptive, not just damage; then "the ground between becomes Flooded Out"): a blow
  that gets through sweeps its victim up to 4 spaces away from her, each step farther, by ways they could walk; every
  space they were swept from (not where they land) is Flooded Out for the players' next 2 rounds: 2 movement a space,
  the Event card's hazard on that one space (`r: 0`, `until`). She has a Wet Trail: through floodwater she surges a
  space further.
- Log lines say "the ${name}": `rules.js log` now reads "the La Llorona" as "La Llorona".

**Tuning (expert bots, 4 players).**

| Card | All D | All C | Games |
|---|---|---|---|
| As built (20 health, toughness 4) | 10% | 70-80% | 10-20 |
| 16 health, toughness 4 | 20% | 85% | 20 |
| **20 health, toughness 3 (card)** | **48%** | **93%** | 40 |

**What each rule is worth (card, all D, 40 games):** as printed 48%; no sweep 50%; no floods 53%; no Cry 65%.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS la-llorona` (0 anomalies): D 48%, C 93%, B 98%, A-SS 100%: ★★.
Starters (10, `REPLAY=1`): 4. Random layouts (all-D, 20): 12.

## The Gremlin (2026-12-15)

The designer chose it from a fresh ★ pitch (the Nian dropped), with Spare Parts in place of On the Wing (Claude's
option A) and its homecoming rule. `src/game/gremlin.js`: the RAF airfield sprite, Physical, ★, a plain Kill and a
raider, weak to Magic and salt; new Observation Sabotaged Machinery (P, Feeling of Being Watched, Signs of Distress,
Sabotaged Machinery, Unsettling Room).
- **Sabotage:** a blow that gets through Defense jams one of the victim's items (the rarest weapon first, else the
  rarest item). A jammed item's skills are refused. **Fix:** on your turn, a free die of your Engineering need (B 4+,
  one less a grade above, one more below) on your own jammed item or a teammate's beside you (Skills: "Fix …").
  Killing it unjams everything.
- **Tinkerer:** it hunts whoever carries the most working Equipment.
- **Spare Parts** (`Pursue (6) and Snatch (6)`): it takes one item from the one it reached (a jammed one first) and
  bolts up to 6 spaces away from everyone. A blow through its toughness (or its death) drops what it carries on its
  space (🔧); stepping there, or starting a turn there, picks it up.
- **Into the Works** (renamed Out of Your Kit, 2026-12-16): it lands beside its prey and attacks.
- **Homecoming** (designer; Claude's defaults taken): whatever it jammed or took comes home Broken (a found card's
  record is marked; a loadout piece counts as not held); on a win, 3 distinct Broken cards a rarity above the hunt's
  usual (★-★★ Uncommon, ★★★-★★★★ Rare, ★★★★★+ Legendary) join the pile you pick from.
- Bots fix jammed weapons first when they have the die, and the nearest goes for dropped gear (`BOT_FIX=0`: neither).

**Tuning (expert bots, 4 players, all D).**

| Card | All D | Games |
|---|---|---|
| As built (14 health, toughness 3, Gnaw die + 1, Into the Works die) | 100% (C-SS 100%) | 40 a grade |
| 20 health, toughness 4 | 85% | 20 |
| 28 health, toughness 4 | 80% | 20 |
| 18 health, toughness 6 | 25% | 20 |
| Gnaw die + 2, Into the Works 2 dice, 18 health, toughness 4 | 65% | 20 |
| Gnaw die + 2, Into the Works 2 dice, 16 health, toughness 4 | 73% | 40 |
| **Gnaw die + 2, Into the Works 2 dice, 14 health, toughness 4 (card)** | **83%** | 40 |

As built its blows rarely got through (10 traced games: 41 blows, 32 blocked, 12 jams, 23 snatches): the jam never
bit and its body never lasted.

**What each rule is worth (card, all D, 40 games):** as printed 83%; the team never fixes or picks up (`BOT_FIX=0`)
65%; no jams and no tinkerer hunt (`CARD='{"gremlin":{"sabotage":null}}'`, it still snatches) 78%.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS gremlin` (0 anomalies): D 83%, C 98%, B-SS 100%: ★.
Starters (10, `REPLAY=1`): 7. Random layouts (all-D, 20): 14.

**Harsher Sabotage (designer, 2026-12-15: "make all of your changes to sabotage, Spare Parts, and bolting distance").**
A blocked blow still jams on a 🎲 6 (a separate die, `blockedJam`); Spare Parts takes two items (`take`); the bolt was
tried at 4, 6 and 8 spaces (`bolt`, now read from the card; it was the ability text's number before).

| Card (all D, 40 games) | Bolt 4 | Bolt 6 | Bolt 8 |
|---|---|---|---|
| 14 health, toughness 4 | 70% | 55% | 63% |
| 12 health, toughness 3 | | 85% | 80% |
| 14 health, toughness 3 | | | **78% (card)** |
| 10 health, toughness 4 | | | 73% |

**What each rule is worth (card, all D, 40 games):** as printed 78%; never fixing or fetching (`BOT_FIX=0`) 83%; the
old Sabotage on this body (one item, a 6-space bolt, no jam through a block) 88%.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS gremlin` (0 anomalies): D 78%, C-SS 100%: ★. Starters (10,
`REPLAY=1`): 8. Random layouts (all-D, 20): 18.

## The Aswang (2026-12-15)

The designer chose it from three ★★★ pitches (with the Pishtaco and the Sluagh), then refined it: "Why wouldn't
players simply take their time to identify all the survivors? Won't this create a huge influx of new survivors?" ->
feeding with clues, no reward, keep Back into the Crowd, the tik-tik call saved for later. `src/game/aswang.js`:
Physical, ★★★, a plain Kill, not a raider, weak to salt and holy; new Observation Inverted Reflection (P, Withered
Remains, Signs of Distress, Inverted Reflection, Bloodstained Room).
- **The Strangers:** at midnight no monster appears; 3 Strangers wait in different buildings (survivors in
  `state.rescues` with no character; status 'stranger'). Which one it is lives in `state.mystery.aswang`, stripped by
  publicState.
- **Look them in the eye** (Skills): beside one, a free die of your Sleuthing need (B 4+). Real: checked, follows you
  (a Live at the van, never a recruit). The Aswang: revealed, 🎲🎲 on you; everyone else is known to be real.
- **Take them along** (Skills, free): a waiting Stranger follows you unchecked. The Aswang turns on its escort at the
  end of the round, or the moment it would reach safety (🎲🎲 + 2); a blow on the escort doesn't kill it, it reveals it.
- **Feeding:** each round it stays hidden (after the monsters' turns) it eats the real Stranger nearest itself (as the
  crow flies): a Die, +4 health, +1 toughness, the meal written down (`state.strangerMeals`, public). With none left it
  reveals itself. Bots use `suspects()` (who it can still be, from the meals) to choose whom to check first, and take
  along only Strangers the meals clear.
- **Revealed:** it hunts the most injured. Claws (Pursue 6, die + 2), Long Tongue (Pursue 4, 2 dice).
- **Back into the Crowd** (6): it slips into the nearest building, a Stranger again among 2 new ones; it doesn't feed
  that round. Once a night (`crowd.slips`; at every 6 it reset the hunt endlessly); after that its 6 is Pursue 6,
  die + 2.
- Fixed on the way: the end-of-round monster turn didn't run while no monster stood on the board.

**What each rule is worth (card, all B, 40 games):** as printed 88%; never looking anyone in the eye (`BOT_LOOK=0`:
it reveals itself once it has eaten them all) 58%; no Back into the Crowd (`slips: 0`) 95%.
10 traced games at B: 15 Strangers checked, 15 eaten, 15 found by a look, 4 revealed as the last one left, 9 slips.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS aswang` (0 anomalies): D 5%, C 33%, B 88%, A-SS 100%: ★★★.
Starters (10, `REPLAY=1`): 1. Random layouts (all-B, 20): 17.

## The Pishtaco (2026-12-15)

The designer's answers (2026-12-15): the tallow burns at its Lair; at most 2 black dice drained per investigator,
never below 1, black dice only; healing, but each jar holds a limited amount and, emptied, is gone with its die;
nothing more. `src/game/pishtaco.js`:
- **Render:** a Pishtaco blow through Defense (any ability) drains a black die (`pl.drained`, read by turnLimits) and
  puts a jar `{ seat, left: 6 }` in `state.tallow`.
- **Tallow:** at the end of each of its turns each jar, oldest first, heals it up to 2 of what it's missing; an
  emptied jar is gone, and its die stays lost for the night.
- **Burn the tallow** (Skills, item 'burn'): on or beside its Lair (`mystery.spawnCell`), a free die of your Alchemy
  need (B 4+; any die with fire Equipment): every jar burns and every drained die comes back. A 🫙 token marks the
  Lair while jars wait.
- **Sleeping Powder** (its 6): the one it strikes has `drowsy` = next round: no Defense slots that turn.
- Bots: once 2 jars wait, the investigator with the lowest burn need (then the nearest) goes; `BOT_BURN=0` never burns;
  `BOT_BURN_AT`, `BOT_BURN_W` (Alchemy vs distance) for sweeps.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS pishtaco` (0 anomalies): D 10%, C 38%, B 88%, A-SS 100%: ★★★.
Starters (10): 1. Random layouts (all-B, 20, `REPLAY=1`): 17.

What each part is worth (40 games a cell):

| Version | All C | All B |
|---|---|---|
| As printed | 38% | 88% |
| Never burning (`BOT_BURN=0`) | 38% | 85% |
| No Render (`render.cap: 0`) | 83% | 100% |
| Render, no healing (`render.heal: 0`) | 73% | 100% |
| Heal 1, jar 8, burn at 1 jar / never | 48% / 45% | |
| Jar 10, heal 3, burn / never | | 85% / 83% |

Burning at 1 or 3 jars, or sending the nearest instead of the best alchemist: C 35-40%. 10 traced games at C: 59
renders, 16 burns, 13 jars used up, 160 health healed.

**Scald (designer, 2026-12-15):** each jar burnt deals 2 damage to it, through toughness (`render.scald`).
Full protocol again (0 anomalies): D 23%, C 48%, B 90%, A-SS 100%: ★★★. Never burning: D 10%, C 38%, B 85%.
Burning at 1 jar: C 55%; at 3: C 50% (the bots keep 2).

## The Sluagh (2026-12-15)

The designer's answers (2026-12-15): souls cap at +3; shutting is a new action. West windows are rare on the maps
(Hawthorn Bend has 5 west-facing window edges, Cape Lament 4), so a building's whole west side is shut from inside.
`src/game/sluagh.js`:
- It flies and hunts the most injured.
- **The host** (`monster.souls`, 0-3): a blow of its that drops someone to Death's Door, or kills them, takes a
  soul: +1 to all its damage. A weakness hit (holy, iron) frees one.
- **Shut the west side** (Skills, item 'shut', any free die): the building (`state.shut`, by its lowest indoor cell)
  is shut for the night. Soul Pull and the Sweep can't reach anyone inside; The Flock can.
- **The Flock** (1-3): Pursue (8), Attack (2 dice) + souls. **Soul Pull** (4-5): the most injured unsheltered
  investigator within 6 takes an injury, Defense no help (a Luck pip still saves: Close Call). **Westward Sweep** (6):
  2 dice + souls to everyone in the row it rolled in (shown as danger), not sheltered.
- Bots: a bot with 2+ injuries goes into the nearest shut building (or any building, to shut it); the one inside
  with a wounded teammate shuts it; anyone in the Sweep's row steps out. `BOT_SHELTER=0`, `BOT_SHUT=0`,
  `BOT_DODGE=0`, `BOT_SHELTER_AT=n` for sweeps.

**Tuning:** as pitched (20 health, toughness 3, The Flock die + 2, the Sweep die) it was ★ (D 78%, C 95%). Harder
blows moved nothing (any blow through is one injury); health and toughness did. Now 30 health, toughness 5, The Flock
and the Sweep 2 dice. Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS sluagh` (0 anomalies): D 10%, C 53%,
B 98%, A-SS 100%: ★★★. Starters (10): 2. Random layouts (all-B, 20, `REPLAY=1`): 17.

**What each mechanic is worth** (40 games a cell, win %):

| Version | All D | All C | All B |
|---|---|---|---|
| As printed | 10 | 53 | 98 |
| No sheltering (never shut, never go in) | 8 | 35 | 93 |
| No dodging the Sweep | 10 | 50 | 95 |
| No souls (`host.cap: 0`) | 10 | 55 | 98 |
| No Soul Pull (The Flock on 1-5) | 8 | 43 | 88 |
| No Sweep (The Flock on 6) | 10 | 43 | 85 |
| Shelter at 1 injury / at 3 | 13 / 8 | 45 / 43 | 95 / 93 |

**What happens in a game** (all-C, 40 traced games, per game): 12.3 Flock rolls, 9.5 blows (5.9 through, 3.6
blocked, 2.1 with no one in reach), 2.1 deaths by the Flock. 8.0 Soul Pulls: 5.2 land, 2.6 saved by a Luck pip, 2.4
find everyone in reach sheltered; 0.8 deaths. 3.6 Sweeps: 3.0 cross an empty row, 0.6 hit anyone; 0.03 deaths.
1.4 buildings shut. Souls: 3.4 taken, 2.5 freed. Without sheltering: 1.6 deaths by Soul Pull.

**Trial options** (on the card's `host`, off): `soulDice` (each soul one more ability die instead of +1 damage) and
`sweepAt: 'injured'` (the Sweep crosses the row of the most injured unsheltered investigator).

| Version (40 games, win %) | All D | All C | All B |
|---|---|---|---|
| Souls as dice | | 30 | 78 |
| Sweep at the most injured | | 63 | 95 |
| Both | 8 | 35 | 83 |
| Both, no souls | | 63 | 95 |
| Both, no sheltering | | 33 | |
| Both, no dodging | | 43 | |

With souls as dice the host is worth 28 points at C; aimed at the most injured, the Sweep hits 1.75 a game (0.57
before) and is dodged 2.9 times. But with both, sheltering stops paying (35% vs 33%).

**Trial: souls as dice, sheltered souls protected** (designer, 2026-12-15; options `soulDice`, `shelterSouls`, and
`refuge`: The Flock can't reach behind a shut west side either). 40 games a cell, win % (dead per game):

| Version | All D | All C | All B |
|---|---|---|---|
| Souls as dice + protected souls | 10 (3.8) | 33 (3.2) | 80 (1.4) |
| the same, no sheltering | 3 (3.9) | 30 (3.3) | 85 (1.3) |
| the same, no souls | 10 (3.8) | 55 (2.7) | 98 (1.1) |
| the same, Sweep at the most injured | 8 (3.8) | 35 (3.0) | 80 (1.6) |
| + refuge | 8 (3.4) | 40 (2.8) | 78 (0.9) |
| + refuge, no sheltering | 3 (3.9) | 30 (3.3) | 85 (1.3) |

At C, protected souls: 1.15 souls a game denied by a shut west side, souls taken 2.85 (4.28 without sheltering),
Soul Pull deaths 1.05 (1.70). But The Flock still kills the sheltered (2.5 a game), and the wins don't move. With
refuge, sheltering is worth 10 points at C, but the fight stalls: The Flock finds no one in reach 13.3 times a game
(2.1 before) and games run 27 rounds (24).

**Trial: the shelter gives way** (designer, 2026-12-15; `refuge: 'batter'`, `latch`): with souls as dice and
protected souls, a Flock blow at someone behind a shut west side lands on the shutters; at `latch` damage (that
building, all night) the west side gives way, open again until someone shuts it again (another die). 40 games a
cell, win % (dead per game):

| Version | All D | All C | All B |
|---|---|---|---|
| latch 8 | | 48 (2.5) | |
| **latch 12** | 20 (3.1) | 53 (2.4) | 95 (0.6) |
| latch 16 | | 65 (2.0) | 98 (0.5) |
| latch 24 | | 68 (1.9) | 98 (0.5) |
| latch 12, no sheltering | 3 (3.9) | 30 (3.3) | 85 (1.3) |

Sheltering is worth 17 points at D, 23 at C and 10 at B, and the fight doesn't stall (24 rounds at C). At C, latch 12,
per game: 3.7 buildings shut, 6.6 Flock blows on the shutters, 2.7 shutters broken; Flock deaths 1.4 (2.4 without
sheltering), Soul Pull deaths 1.5; souls taken 3.2 (4.3), freed 2.0. The Sweep still crosses an empty row 4.3 times
in 5.4.

**Adopted (designer, 2026-12-15): souls as dice, protected souls, the shelter gives way (latch 12), the Sweep at the
most injured.** The Sweep strafes the whole row, west edge to east (everyone in it, not sheltered); it only chooses
the row: where the most injured unsheltered investigator stands. The board's danger preview draws the row
(play/monsterRoute.js). Full protocol (0 anomalies): D 25%, C 50%, B 90%, A-SS 100%: ★★★.

| Version (40 games, win % / dead) | All D | All C | All B |
|---|---|---|---|
| As printed | 25 / 3.1 | 50 / 2.4 | 90 / 0.9 |
| No sheltering | 3 / 3.9 | 33 / 3.3 | 83 / 1.6 |
| No dodging the Sweep | 18 / 3.3 | 53 / 2.3 | 83 / 1.1 |
| No souls | 8 / 3.9 | 55 / 2.7 | 95 / 1.2 |
| No Soul Pull (The Flock on 1-5) | 20 / 3.2 | 73 / 1.8 | 93 / 1.1 |
| No Sweep (The Flock on 6) | 25 / 3.1 | 50 / 2.6 | 90 / 1.0 |

At C, per game: 3.0 buildings shut, 5.6 Flock blows on the shutters, 2.3 shutters broken; deaths 1.5 by The Flock,
1.1 by Soul Pull, 0.3 by the Sweep; souls taken 3.1, freed 2.1. The Sweep: 5.1 a game, 2.2 hit someone (0.6 before),
3.3 dodged or empty (2.3 when the bots don't dodge).

Starters (10): 3. Random layouts (all-B, 20, `REPLAY=1`): 16.

## The Corrupted Yaksha (2026-12-15)

The designer's answers (2026-12-15): the grove is capped at 20; cutting takes a die of your Fighting need; Rooted
doubles movement costs; when it dies the grove stays as ugly, rooty, dead rough ground. `src/game/yaksha.js`:
- **The Grove** (`state.grove`): its Lair and 2 spaces at midnight, then 2 a turn toward the nearest investigator,
  through walls (cap 20); 2 movement a space (eventPlay.js playerStepCost). In it: +2 toughness (`monster.groveTough`,
  read by toughnessOf) and it heals 3 at the end of its turn.
- **Cut the roots** (Skills, item 'cut'): on or beside a grove space, a die of your Fighting need. A fire blow at it
  burns the grove on and around its space; a salt blow withers it there for good (`state.salted`).
- **Strangling Roots** (1-3): Pursue (6), Attack (2 dice); struck on the grove, Rooted (`pl.rooted`: movement x2 on
  their next turn). **Root Surge** (4-5): the grove leaps 3 spaces; anyone claimed takes a die and is Rooted. **Through
  the Trees** (6): it steps out of the grove space nearest the most injured, then Attack (2 dice).
- Dead: `state.deadGrove`, 2 movement a space. Board tokens: 🌿 grove, 🪵 dead grove, 🧂 salted.
- Bots: while it stands in its grove the best cutter goes to it; anyone with a die cuts roots within 2 of it.
  `BOT_CUT=0` never cuts.

Full protocol, `node tools/balance.mjs 40 D,C,B,A,S,SS corrupted-yaksha` (0 anomalies): D 10%, C 28%, B 65%, A 98%,
S-SS 100%: ★★★★. Starters (10): 3. Random layouts (all-B, 20, `REPLAY=1`): 18.

| Version (40 games, win % / dead) | All C | All B | All A |
|---|---|---|---|
| As printed | 28 / 3.0 | 65 / 1.7 | 98 / 0.3 |
| Never cutting | 33 / 2.8 | 68 / 1.4 | 98 / 0.2 |
| No grove (cap 1) | 55 / 2.0 | 88 / 0.9 | 98 / 0.2 |
| No healing in the grove | 33 / 2.9 | 65 / 1.6 | 98 / 0.3 |
| No toughness in the grove | 28 / 3.0 | 65 / 1.6 | 98 / 0.3 |
| Neither | 33 / 2.9 | 65 / 1.6 | 98 / 0.3 |
| Home +4 toughness, heals 6: cutting / never | 25 | 63 / 65 | |

At B, per game: grove peak 8.4 (12.5 never cutting); grown 7.7 at the end of its turns, 6.9 by Root Surge; cut 9.2,
burnt 1.0, salted 0.8; healed 2.9 (6.9 never cutting). Blows on it: 6.7 outside its grove (17.4 damage through), 0.8
inside (0.7). 2.1 Rooted, 1.8 Root Surge hits. Deaths 1.0 by Strangling Roots, 0.3 by Root Surge, 0.3 by Through the
Trees. At C: grove peak 15.6, cut 12.3 a game, 4.2 Rooted, 3.0 Root Surge hits, 1.9 deaths by Strangling Roots.

### Rework: severing, no home bonus (2026-12-15, designer)
Severing (grove cut off from its shrine, the Lair, withers; the shrine can't be cut), the home bonus dropped, stumps
(cut and severed ground never regrows), each space severed deals it 1 damage through toughness, toughness 5, 34 health.

| Step (40 games a grade, 4 players) | C, cutting / never | B, cutting / never |
|---|---|---|
| Severing, no home bonus (28 health, toughness 4) | 45 / 55 | 78 / 88 |
| + a budget (the 20 spaces for the whole night) | 52 / 60 | 90 / 88 |
| + stumps | 62 / 55 | 85 / 88 |
| + stumps, toughness 5 | 52 / 48 | 72 / 78 |
| + stumps, wound 1, toughness 5 | 60 / 55 | 83 / 85 |
| **Final: + 34 health** | **53 / 50** | **70 / 75** |

Why cutting cost wins under severing alone (C): the grove regrew 27 spaces a game against 20 never cutting (under
its cap it keeps growing), and Root Surge hits went 2.1 to 3.1 (the cutter stands at its edge). With stumps and the
wound, at C: 3.4 cuts and 7.6 spaces severed a game, 7.4 damage from severing (about 2.2 a cut die, about a blow);
Root Surge hits 0.5 (2.2 never cutting).

Final card, full run: D 23%, C 53%, B 70%, A-SS 100% (★★★★). Starters 3/10; all-B random layouts 18/20.

## The Ahool (2026-12-16)
A giant Javan bat (★★★★, Physical, a raider; rules and the designer's answers in `src/game/ahool.js`). It circles
(aloft, out of reach), picks its Quarry (the investigator outdoors farthest from their nearest teammate) and cries at
anyone beside them; then it dives, lands beside the Quarry and is Down until its next turn. Talon Dive through Defense:
Clutched, carried up to 4 spaces and dropped where they're most alone (one injury, Defense no help), unless a blow gets
through its toughness first. A fire hit while it's Down grounds it (it thrashes next turn). Everyone indoors: the Roof
Slam (2 dice to everyone in the building with the most inside; up there only Long range reaches it).

Tuning (40 games a grade, 4 players):

| Card | C | B | A |
|---|---|---|---|
| As pitched: 30 health, toughness 3, any weakness grounds, Slam 1 die | 68% | 83% | 98% |
| + Slam 2 dice, the dive ignores the lowest Defense die | 65% | 78% | 98% |
| + 45 health | 50% | 75% | 98% |
| + 40 health, no grounding | 45% | 73% | 93% |
| + 40 health, fire grounds only | 58% | 75% | 98% |
| **Final: 40 health, toughness 4, fire grounds, Slam 2 dice, the dive plunges** | **45%** | **73%** | **98%** |

Final card, full run: D 13%, C 45%, B 73%, A 98%, S 90%, SS 93% (★★★★). Starters 5/10; all-B random layouts 15/20.

What each part is worth (win %, the part switched off; ±8 is noise):

| Switched off | C | B |
|---|---|---|
| Nothing (as printed) | 45 | 73 |
| The ambush (bots wait 2-3 spaces from the Quarry) | 40 | 63 |
| Grounding | 35 | 65 |
| The Clutch (and so the carry) | 48 | 75 |
| The Roof Slam's damage | 45 | 73 |
| The call | 45 | 68 |

Per game at C: 7.6 dives, 2.0 Clutches (1.1 let go, 0.8 carried off), 2.2 groundings, 1.0 Roof Slams, its Quarry
ducked indoors 1.0 times (it wheels onto someone else). At B: 5.8 dives, 1.4 Clutches (1.2 let go, 0.2 carried), 1.3
groundings, 1.7 Roof Slams. Deaths at C by it (40 games): Talon Dive 18, Low Pass 17, the drop 14, Roof Slam 11,
Thrash 5, the call 3.

### Freed only from beside (2026-12-16, designer: option 1)
A Clutch is let go only by a blow through its toughness (or a fire or iron hit) from a teammate beside the Clutched
investigator: not from range, not by the victim, not by a trap. Bots with someone Clutched walk beside them before
striking. (The danger preview no longer marks the spaces beside the Clutched as in the call's way: they'll be carried
off first.)

| 40 games a grade | D | C | B | A | S | SS |
|---|---|---|---|---|---|---|
| Final card | 15% | 40% | 70% | 98% | 90% | 93% |

| Switched off | C | B |
|---|---|---|
| Nothing | 40 | 70 |
| The Clutch | 48 | 75 |
| The ambush | 38 | 63 |
| Bots walking beside the Clutched first | 40 | 68 |

Per game at C: 1.8 Clutches, 1.0 carried off, 0.4 freed (before: 2.0, 0.8, 1.1). The bots free few: the Quarry is
the most isolated by definition, and when it wheels onto someone else (its Quarry ducked indoors) the new victim is
often far from everyone. Starters 5/10; all-B random layouts 14/20.

## The Kelpie (2026-12-16)

★ Spiritual, a Kill or Bridle it (`src/game/kelpie.js`). Designer's answers: pulling free is a general cost (any free
4+), the victim dragged into the shallows has 2 teammates' turns before drowning, the bridle comes from the Outdoor
Store and goes on with a free 6 from beside it, weak to iron and salt.

Expert bots, 4 players, 40 games a grade, 0 anomalies:

| All D | All C | All B | All A | All S | All SS |
|---|---|---|---|---|---|
| 90% | 100% | 100% | 100% | 100% | 100% |

Starters 9/10; all-B random layouts 20/20.

What each part is worth (all-D, 40 games; ±8 is noise):

| Switched off | Win | Deaths a game | Drowned (40 games) |
|---|---|---|---|
| Nothing (as built) | 90% | 0.8 | 8 |
| Pulling free (`BOT_PULL=0`) | 88% | 1.3 | 39 |
| The bridle (`BOT_BRIDLE=0`) | 63% | 1.7 | 15 |
| Galloping at once when it sticks (`KELPIE_RUSH=0`) | 88% | 0.8 | 0 |

Per game at D: 1.6 investigators stuck, 0.85 dragged under, 0.2 drowned; 0.9 freed by themselves, 0.5 by a teammate.
Wins: 33 by the bridle, 3 by killing it.

Tuning from the first build (14 health, toughness 3, drowning counted in rounds, the stick waiting a turn, the
bridle at once): D 95-98%, no one ever drowned. The rescue clock now counts teammates' turns, it gallops at once, the
bridle waits the usual 3 rounds after it rises, toughness 5. Tried and dropped: the stuck one Encumbered, it hunting the
bridle carrier, healing when it drowns someone, damage +1 (none moved D more than noise).

Then (designer, 2026-12-16): **only one bridle**, and it sinks with a carrier who drowns. All-D 88% (was 90%), C to SS
100%: still ★. The designer keeps the difficulty as it is for a ★.

## The Erlking (2026-12-16)

★★ Mental, an escort objective (`src/game/erlking.js`). Designer's answers: the pitch's defaults (escort only, no Kill;
a Child taken makes him stronger and another appears far off, the third ends the night; weak to silver and Magic; the
Child appears only when he rises, in the far half from the Start, and is home only from 3 rounds after he rises).

Expert bots, 4 players, 40 games a grade, 0 anomalies:

| All D | All C | All B | All A | All S | All SS |
|---|---|---|---|---|---|
| 58% | 80% | 90% | 98% | 100% | 100% |

Starters 23/40 (58%); all-B random layouts 19/20 (replays verified). With 2 starters 2/10, 3 starters 8/10.

Per game (40 games a grade):

| Team | Enchantment +1 | Calmed | Loosened (blows) | Lured | Children taken | Daughters dispersed |
|---|---|---|---|---|---|---|
| All D | 9.5 | 3.2 | 2.0 | 1.3 | 1.1 | 5.0 |
| All C | 8.7 | 3.2 | 2.7 | 0.8 | 0.6 | 3.9 |
| All B | 7.2 | 2.4 | 2.9 | 0.6 | 0.35 | 3.9 |

What each part is worth (40 games; ±8 is noise):

| Switched off | All D | All C | Children taken (D) |
|---|---|---|---|
| Nothing (as built) | 58% | 80% | 1.1 |
| Calming (`BOT_CALM=0`) | 50% | 72% | 1.65 |
| The escort beside the carrier and clearing the Daughters (`BOT_ESCORT=0`) | 50% | 85% | 1.3 |

Tuning from the first build (a Whisper had to get through the carrier's Defense; a Lured Child only walked at the start
of his next turn): D 75%, C 90%, B 88%, A 98%, and a Child was taken in fewer than 1 game in 5. A Lured Child lay beside
the team and was always calmed in time; losses came from damage alone. The cap at 2 (D 78%) or a calm of 5+ (D 73%)
moved nothing. Then each Whisper at the carrier reaches the Child, blocked or not (`reach: 'any'`, "only the child hears
him"): D 70%. And at the cap the Child runs 3 spaces to him at once (`run`), so beside him they are Taken on the spot:
with both, D 58%, C 80%, a Child taken about once a D night. Losses: the whole team dead about half the time (he whispers
only to the carrier, and each new carrier takes the blows), three Children taken the rest.

The designer (2026-12-16) keeps all three: the third Child taken ends the night, the Whisper reaching the Child
blocked or not, and the Lured Child running to him at once.

## The Night Hag (2026-12-16)

★★★★ Spiritual, a Kill (`src/game/hag.js`). Designer's answers: every default of the pitch (Weight −2 Movement and
−1 Defense each, Smothered at 3; one Hag Stone that cracks after 3 of her turns; Snuff the Lights as her 6; Spiritual,
weak to iron and crystal).

Expert bots, 4 players, 40 games a grade, 0 anomalies:

| All D | All C | All B | All A | All S | All SS |
|---|---|---|---|---|---|
| 3% | 25% | 65% | 98% | 100% | 100% |

Starters 0/10; all-B random layouts 17/20 (replays verified).

What each part is worth (all-B, 40 games; ±8 is noise):

| Switched off | Win | Deaths a game | Smothered dice (40 games) |
|---|---|---|---|
| Nothing (as built) | 65% | 1.8 | 36 |
| Bots going to the light (`BOT_LIGHT=0`) | 73% | 1.8 | 55 |
| The Hag Stone (`BOT_STONE=0`) | 70% | 1.7 | 31 |
| Both | 73% | 1.7 | 55 |

Per game at B: 5.9 Weight settled, 2.3 shed in the light, 0.9 Smothered dice; the stone hung in 39 games, clawed 13
times in all, cracked 3 times; Snuff the Lights 1.4 times, Ride the Sleeper 2.9 times. Deaths in 40 B games: Ride the
Sleeper 34, Crooked Claws 26, Smothered 11.

Tuning: as pitched (32 health, toughness 4) all-B teams won 93% (★★★). Stronger Weight (−2 Defense each, Smothered 2
dice) moved nothing; toughness 5 and 40 health made it ★★★★. Tried: her healing 3 with each Weight she settles (`hag.feed`,
a trial lever, off): B 60%, light still worth nothing.

The counters don't move the win rate (the lessons in docs/MONSTER_DESIGN.md): the Weight always finds someone in the
dark, so going to the light shifts it onto someone else; the stone protects the Weighted, but she always has someone
outside to hunt.

### Only an Old Woman in the Light (designer, 2026-12-16)

While she stands on a lit space her toughness is 2 lower (`hag.lit`; Snuff the Lights darkens her own space too). With
toughness 5 it made her ★★★ (D 13%, C 38%, B 80%, A 98%), so toughness went to 6 (6 in the dark, 4 in the light;
48 health at toughness 5 was tried too: B 68%, C 33%).

| All D | All C | All B | All A | All S | All SS |
|---|---|---|---|---|---|
| 5% | 23% | 65% | 95% | 100% | 100% |

Starters 0/10; all-B random layouts 15/20 (replays verified). At B: the rule off (`hag.lit` 0) 55%; bots not running the
Weighted to the light (`BOT_LIGHT=0`) 65%: the light pays through the blows, not through shedding Weight.

## The cost of a win: baseline (2026-12-16)

Designer, 2026-12-16: injuries go home, so a win that leaves the team badly hurt is only slightly better than a loss
(`docs/MONSTER_DESIGN.md` §1.3a). Expert bots, 4 players, 10 games a cell, default layouts. A clean win: no one dead
and at most 4 injury tiers carried home by the team.

| ★ | Monster | D win/clean | C win/clean | B win/clean | B on a win: dead / tiers / at Door |
|---|---|---|---|---|---|
| 1 | Barghest | 10/2 | 10/0 | 10/2 | 0.8 / 3.8 / 0.0 |
| 1 | Duppy | 8/6 | 8/6 | 10/10 | 0.0 / 2.4 / 0.1 |
| 1 | Goblin | 10/6 | 10/8 | 10/9 | 0.0 / 2.6 / 0.0 |
| 1 | Gremlin | 9/6 | 10/8 | 10/7 | 0.0 / 3.4 / 0.0 |
| 1 | Kappa | 9/3 | 9/5 | 10/9 | 0.0 / 2.9 / 0.1 |
| 1 | Kelpie | 10/4 | 10/8 | 10/7 | 0.0 / 4.0 / 0.2 |
| 1 | Lantern Man | 6/4 | 10/6 | 10/9 | 0.0 / 2.5 / 0.2 |
| 1 | Malformed Werewolf | 10/7 | 10/9 | 10/9 | 0.0 / 2.6 / 0.0 |
| 1 | Pontianak | 9/4 | 9/4 | 9/3 | 0.8 / 2.2 / 0.1 |
| 1 | Shade | 10/6 | 10/8 | 10/8 | 0.0 / 2.6 / 0.1 |
| 2 | Ankou | 4/0 | 7/0 | 8/0 | 1.3 / 4.0 / 0.6 |
| 2 | Dullahan | 4/2 | 8/3 | 10/7 | 0.2 / 3.1 / 0.1 |
| 2 | Erlking | 5/1 | 9/3 | 9/4 | 0.8 / 2.2 / 0.1 |
| 2 | Ghūl | 4/0 | 10/1 | 10/6 | 0.4 / 3.5 / 0.6 |
| 2 | Golem | 4/1 | 8/1 | 10/2 | 0.3 / 4.4 / 0.3 |
| 2 | Jiangshi | 7/1 | 7/2 | 8/3 | 0.5 / 5.0 / 0.4 |
| 2 | Kuchisake-onna | 6/0 | 8/2 | 10/8 | 0.1 / 3.2 / 0.4 |
| 2 | La Llorona | 5/1 | 9/3 | 10/6 | 0.0 / 3.7 / 0.1 |
| 2 | Manananggal | 6/2 | 9/1 | 10/5 | 0.5 / 3.9 / 0.3 |
| 2 | Mare | 4/3 | 9/4 | 10/6 | 0.1 / 3.1 / 0.0 |
| 2 | Preta | 3/2 | 8/3 | 10/6 | 0.1 / 3.3 / 0.3 |
| 3 | Aswang | 0/0 | 2/0 | 8/0 | 1.3 / 3.4 / 0.3 |
| 3 | Banshee | 6/1 | 5/2 | 10/6 | 0.0 / 4.3 / 0.4 |
| 3 | Hellhounds | 3/1 | 8/2 | 10/6 | 0.4 / 3.7 / 0.1 |
| 3 | Pack of Barghests | 5/0 | 4/0 | 5/0 | 2.6 / 1.4 / 0.0 |
| 3 | Pishtaco | 3/2 | 5/2 | 7/3 | 0.0 / 4.6 / 0.3 |
| 3 | Poltergeist | 9/5 | 9/6 | 10/8 | 0.1 / 3.3 / 0.1 |
| 3 | Redcap | 5/1 | 5/2 | 8/1 | 0.8 / 4.3 / 0.4 |
| 3 | Shadow People | 8/5 | 9/6 | 10/8 | 0.1 / 2.9 / 0.0 |
| 3 | Shambler | 8/5 | 10/6 | 10/7 | 0.0 / 4.1 / 0.2 |
| 3 | Skinwalker | 7/3 | 10/3 | 10/5 | 0.1 / 4.2 / 0.2 |
| 3 | Sluagh | 6/1 | 6/2 | 9/2 | 0.4 / 4.3 / 0.4 |
| 3 | Strigoi | 5/1 | 5/3 | 10/6 | 0.0 / 4.3 / 0.2 |
| 3 | Ushi-Oni | 7/0 | 8/2 | 10/4 | 0.0 / 4.8 / 0.1 |
| 3 | White Lady | 9/1 | 10/2 | 10/3 | 0.3 / 5.1 / 0.4 |
| 4 | Ahool | 2/1 | 4/1 | 6/2 | 0.0 / 4.8 / 0.3 |
| 4 | Corrupted Yaksha | 3/2 | 7/1 | 8/2 | 0.4 / 4.6 / 0.3 |
| 4 | Lesser Rakshasa | 4/2 | 9/4 | 8/6 | 0.0 / 3.3 / 0.3 |
| 4 | Night Hag | 2/0 | 2/0 | 7/1 | 0.6 / 4.4 / 0.4 |
| 4 | Wendigo | 4/3 | 6/2 | 9/7 | 0.1 / 3.7 / 0.2 |
| 4 | Werewolf | 2/1 | 6/0 | 9/2 | 0.2 / 5.0 / 0.3 |
| 5 | Adze | 0/0 | 1/0 | 4/2 | 0.5 / 4.0 / 0.3 |
| 6 | Alpha Pack of Barghests | 2/0 | 1/0 | 4/0 | 3.0 / 1.3 / 0.0 |
| 6 | Prime Werewolf | 0/0 | 0/0 | 0/0 | - / - / - |
| 6 | Red Monarch | 0/0 | 0/0 | 0/0 | - / - / - |

Tier totals (win% / clean%):
1 D 91/48  C 96/62  B 99/73
2 D 47/12  C 84/21  B 95/48
3 D 58/19  C 69/27  B 91/42
4 D 28/15  C 57/13  B 78/33
5 D 0/0  C 10/0  B 40/20

## The Nachzehrer (2026-12-16)

★★★, Spiritual, a plain Kill and a raider; built to the designer's defaults (`src/game/nachzehrer.js`). Expert bots,
4 players, 20 games a cell, default layouts. Bots: step out of the Bell's row, the Kin steps out of its sight when it
has declared Chewing the Shroud (cover within 3), else the nearest teammate stands on the line beside the Kin, and the
nearest with an Obol puts the coin in from Shroud 2.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door | Chews | Coins | Kin hidden | Guarded | Bell hits |
|---|---|---|---|---|---|---|---|---|
| D | 25% | 0 | 1.8 / 2.2 / 0.0 | 2.2 | 0.85 | 2.5 | 0.2 | 3.5 |
| C | 65% | 1 | 0.8 / 4.8 / 0.3 | 2.1 | 0.7 | 3.0 | 0.15 | 3.5 |
| B | 80% | 4 | 0.4 / 3.7 / 0.2 | 0.95 | 0.3 | 2.1 | 0.3 | 1.2 |
| A | 100% | 13 | 0.1 / 3.6 / 0.3 | 0.8 | 0.2 | 1.1 | 0.35 | 0.65 |
| S | 100% | 18 | 0.0 / 3.3 / 0.1 | 0.15 | 0 | 0.9 | 0.15 | 0.2 |
| SS | 100% | 13 | 0.1 / 3.4 / 0.3 | 0.15 | 0 | 0.8 | 0.1 | 0.65 |

Protocol (`balance.mjs 20 D,C,B,A,S,SS nachzehrer`): 25 / 65 / 80 / 100 / 100 / 100: ★★★.

Switched off (C / B win): as built 65 / 80; no coin 20 / 70; no guard and no hiding 55 / 80; no Bell dodge 60 / 80.
Starters 4/20. All-B: 2 players 3/20, 3 players 14/20; random layouts 19/20 with REPLAY=1, 0 anomalies.

Tuning on the way (C / B, 20 games): toughness 3 (first build) 90 / 100 (★★); toughness 4 85 / 85; toughness 4 and
health 36 60 / 80; rising fed (Shroud 2) with toughness 4 70 / 90 (★★★ too, but the coin became a first-turn play and
the guard, hiding and chewing never mattered: each off, no change); chew on 3-5 instead of 4-5, and its sight 12 instead
of 6, moved nothing (walls hide the Kin, not distance). Kept: toughness 5, Shroud from 0, chew on 3-5 (Grave Hunger 1-2: more of its rolls go to the Shroud than to blows).

The cost of a win misses §1.3a: at B a quarter of the wins are clean (target: half), 0.4 deaths a win (target < 0.3).
Most deaths are its plain two-dice blows on investigators already at Death's Door, as with most Kills.

**The coin as a Faith test (designer, 2026-12-16, option 2).** The coin now takes a die of the giver's Faith need (the
standard table: D 6+, C 5+, B 4+, A 3+, S 2+) instead of a flat 5+. Protocol (20 games a cell): 25 / 65 / 85 / 100 /
100 / 100, still ★★★. Cost per win at B: 0.4 dead / 4.0 tiers / 0.3 at Death's Door, 4 clean wins of 17. Coin off:
C 30%, B 75%. Starters 5/20; all-B random layouts 19/20, REPLAY=1, 0 anomalies.
C is unchanged by construction (Faith C needs a 5, the old number); B gains a little (a 4 now does) and D loses a
little (it needs a 6), within noise at 20 games. The curve did not steepen at C: C still wins 65%.

## The Gremlin Swarm (2026-12-16)

★★★, Physical, a plain Kill, the gremlin family's second rung (the designer: "build the swarm idea"): three Gremlins,
each with the card's numbers and its own turn, all with the Gremlin's rules (`src/game/gremlin.js`, spawned as the
Pack of Barghests: `monsters.js spawnPack`). Jams hold until the last of them falls. Expert bots, 4 players, 40 games
a cell, default layouts.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door |
|---|---|---|---|
| D | 3% | 0 | 0.0 / 9.0 / 1.0 |
| C | 43% | 1 | 0.3 / 6.3 / 0.4 |
| B | 78% | 6 | 0.4 / 4.7 / 0.3 |
| A | 98% | 22 | 0.2 / 3.9 / 0.1 |
| S | 100% | 31 | 0.1 / 3.0 / 0.1 |
| SS | 100% | 30 | 0.1 / 3.1 / 0.1 |

Protocol (`balance.mjs 10 D,C,B,A,S,SS gremlin-swarm`): 10 / 50 / 90 / 100 / 100 / 100: ★★★.

Switched off (C / B win, 40 games): as built 43 / 78; jams cleared on each death (not only the last) 45 / 78: the
rule moves nothing for the bots, who fix jams as they come. Starters 1/40. All-B random layouts 18/20, REPLAY=1,
0 anomalies.

Tuning on the way (C / B, 20 games): three full Gremlins (14 health, toughness 3, Gnaw die + 2) 15 / 50 (★★★★);
12 health 25 / 60; 10 health 30 / 60; toughness 2 35 / 65; 12 health and toughness 2 35 / 70; Spare Parts taking one
item and no jam through a block 30 / 70; 8 health and toughness 2 70 / 75 (★★ at C); Gnaw at a die 30 / 75; **Gnaw at a
die and 10 health (card) 45 / 80**.

The cost of a win misses §1.3a, like most Kills: at B 6 of 31 wins are clean (target: half), 0.4 deaths a win.

## The Hungry Host (2026-12-17)

★★★★, Spiritual, a plain Kill, the preta family's second rung: three Pretas (`spawnPack`) with one shared Hunger
(`src/game/preta.js`): it grows once a round, on the first living body's roll; every body attacks at it; one offering
to any body resets it for all; Fire's 6th hit on any body stops it. The designer's answers (2026-12-17): Gorging
waits; Devour heals only the body that devours; a death takes nothing off the Hunger. Expert bots, 4 players, 40
games a cell, default layouts.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door |
|---|---|---|---|
| D | 0% | 0 | - |
| C | 0% | 0 | - |
| B | 15% | 0 | 1.3 / 4.7 / 0.7 |
| A | 83% | 11 | 0.4 / 4.1 / 0.2 |
| S | 95% | 23 | 0.3 / 3.3 / 0.2 |
| SS | 95% | 27 | 0.2 / 3.1 / 0.2 |

Protocol (`balance.mjs 10 D,C,B,A,S,SS hungry-host`): 0 / 0 / 20 / 90 / 100 / 90: ★★★★.

Switched off (B / A win, 40 games): as built 15 / 83; three separate Hungers (`sharedHunger: false`) 18 / 78, noise:
the shared rule moves nothing for the bots; the bots never feeding (PRETA_FEED 99) 5 / 73. Starters 0/20. All-A random
layouts 13/20 (65%, below the default layouts' 83%; 20 games, ±15), REPLAY=1, 0 anomalies.

Tuning on the way (B / A, 20 games): three full Pretas (16 health, toughness 4) 10 / 65 (★★★★★); toughness 3 15 / 65;
**12 health 20 / 80 (card)**; 10 health 25 / 90; 12 health and toughness 3 35 / 90.

The cost of a win misses §1.3a: at A 11 of 33 wins are clean, 0.4 deaths a win.

## The Death Coach (2026-12-17)

★★★★, Physical, the dullahan family's second rung (`src/game/deathCoach.js`): the Coach (30 health, toughness 5;
Ride Down, Rein In, Wheel Away; Gates Flung Open) and its Driver (10 health, toughness 4; Gallop and Spine Whip with
Bloody Lash, Back to the Box). Driven (the Driver beside it as it acts): Trample 2 dice, +2 spaces, the Driver carried
along. The Driver killed: its health into the Coach, it climbs down again after the Coach's turn. At 0 the Coach is
Broken Down; the linchpin (a die of your Fighting need) wins. Bots: the nearest two go beside a Broken Down Coach and
pull the pin. Expert bots, 4 players, 40 games a cell, default layouts; as built, no tuning.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door |
|---|---|---|---|
| D | 3% | 0 | 1.0 / 8.0 / 1.0 |
| C | 3% | 0 | 1.0 / 7.0 / 1.0 |
| B | 25% | 0 | 1.2 / 4.6 / 0.4 |
| A | 83% | 16 | 0.2 / 4.6 / 0.3 |
| S | 93% | 27 | 0.1 / 3.0 / 0.1 |
| SS | 100% | 30 | 0.0 / 3.5 / 0.1 |

Protocol (`balance.mjs 10 D,C,B,A,S,SS death-coach`): 10 / 10 / 30 / 90 / 90 / 100: ★★★★.

Switched off (B / A win, 40 games): as built 25 / 83; Driven off (`coach: { drivenExtra: 0, drivenDmg: die }`) 38 / 88.
In 10 traced B games: 75 tramples, 30 of them Driven; 48 Back to the Box; 26 Rein In; 5 Drivers killed into the Coach;
3 linchpins pulled (the 3 wins). Starters 0/20. All-A random layouts 18/20, REPLAY=1, 0 anomalies.

The cost of a win misses §1.3a at B (no clean win of 10, 1.2 deaths a win) and nearly meets it at A (16 clean of 33,
0.2 deaths a win).

## The Clockwork Golem (2026-12-17)

★★★★, Physical, the first cousin (`cousinOf: 'golem'`): the Golem's rules (`src/game/golem.js`) with the Gremlin's
Sabotage (`src/game/gremlin.js`, jams only: no Spare Parts). Evidence: P, Crumbled Clay, Esoteric Symbols, Sabotaged
Machinery (the Gremlin's, the designer: "you can use the same clue"), Occult Ritual. Expert bots, 4 players, 40 games a
cell, default layouts.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door |
|---|---|---|---|
| D | 0% | 0 | - |
| C | 13% | 1 | 0.2 / 6.6 / 0.8 |
| B | 45% | 1 | 0.4 / 6.0 / 0.6 |
| A | 93% | 11 | 0.4 / 5.1 / 0.6 |
| S | 98% | 24 | 0.1 / 3.8 / 0.3 |
| SS | 100% | 21 | 0.1 / 4.0 / 0.2 |

Protocol (`balance.mjs 10 D,C,B,A,S,SS clockwork-golem`): 0 / 10 / 60 / 100 / 90 / 100: ★★★★.

Switched off (B / A win, 40 games): as built 45 / 93; no Sabotage 53 / 95. In 10 traced B games: 58 items jammed, 22
fixed, 24 letters rubbed out, 6 Topples. Starters 0/20. All-A random layouts 19/20, REPLAY=1, 0 anomalies.

Tuning on the way (B / A, 20 games): the Golem's numbers 70 / 95 (★★★); 26 health 60 / 95; 32 health 50 / 95; 4 letters
70 / 95; 24 health and 4 letters 70 / 95; fallen toughness 6 70 / 95; **badge 3 (card) 40 / 85**; badge 3 and 24 health
30 / 85.

The cost of a win misses §1.3a: at A 11 of 37 wins are clean, 0.4 deaths a win.

## The Weeping Kappa (2026-12-17)

★★★, Physical, a cousin of the Kappa (`cousinOf: 'kappa'`) fused with La Llorona: the Kappa's Dish, Bow and spill
(`src/game/kappa.js`), Wet Trail, weak to iron; La Llorona's Into the River on 4-5 in place of Pull Under
(`src/game/llorona.js` sweep: a blow that gets through sweeps its victim 4 spaces, Flooded Out behind for 2 rounds); and
**Overflowing**, new: while it stands in floodwater its Dish rolls 3 dice, not 2. No Cry. A raider (★3: the Devastating
pool). 20 health, toughness 6, **3 action dice**. Evidence: P, Wet Trail, Claw Marks, Distant Weeping (La Llorona's, in
place of Signs of Distress), Hidden Cavern. The designer took the defaults (2026-12-17). Expert bots, 4 players, 40 games
a cell, default layouts.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door |
|---|---|---|---|
| D | 20% | 0 | 0.9 / 4.6 / 0.0 |
| C | 45% | 3 | 0.7 / 5.6 / 0.6 |
| B | 90% | 8 | 0.3 / 5.0 / 0.2 |
| A | 100% | 23 | 0.2 / 3.9 / 0.1 |
| S | 100% | 31 | 0.1 / 3.1 / 0.1 |
| SS | 100% | 29 | 0.0 / 3.8 / 0.1 |

Protocol (`balance.mjs 10 D,C,B,A,S,SS weeping-kappa`): 40 / 50 / 100 / 100 / 100 / 100: ★★★.

Overflowing off (C / B win, 40 games): as built 45 / 90; off 50 / 100. In 10 traced B games: 47 Dishes rolled, 13 of
them overflowing (28%), 11 bows, 18 sweeps. All-B random layouts 18/20, REPLAY=1, 0 anomalies.

Tuning on the way (C / B, 20 games): the starting numbers (20 health, toughness 6, 2 dice) 80 / 100 (★★); 28 health
65 / 100; toughness 7 and 24 health 70 / 100; harder blows (Wrestle 2 dice, Into the River 2 dice + 1) 75 / 100;
**3 action dice 50 / 95**.

The cost of a win misses §1.3a: at B 8 of 36 wins are clean, 0.3 deaths a win.

## The Mother of Mares (2026-12-17)

☠, Mental, the mare family's apex (`family: 'mare'`; the Mare now carries it too). The Mare pushed to extremes: Ride
(reach 12), Ridden Hard (steer 6), Nightmare (4, +1 a turn), Keyholes; **Brood** (her 5: `Summon (Night Foal, 2)`, else
Creep); **Deep Sleep** (`ride.deep`, mare.js `wakingBlow`: only an Iron or Magic blow from beside her rider throws her
off). As the Mare, while she rides she rolls no dice. 48 health, toughness 7, 4 action dice; the 6th weakness hit: No
more foals. The Mare's evidence exactly; a Devastating Attack tells her from the Mare. The **Night Foal** (new): the
family's summon-only ★1 raider (8 health, toughness 2, 1 die, a plain Kill), her Brood and a Savage Attack's summon in a
mare hunt. The designer took the defaults (2026-12-17). Expert bots, 4 players, 40 games a cell, default layouts.

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door |
|---|---|---|---|
| D | 0% | 0 | - |
| C | 0% | 0 | - |
| B | 5% | 0 | 1.5 / 4.0 / 0.5 |
| A | 43% | 2 | 0.7 / 3.8 / 0.3 |
| S | 65% | 13 | 0.4 / 2.8 / 0.2 |
| SS | 88% | 17 | 0.2 / 3.6 / 0.2 |

Protocol (`balance.mjs 10 D,C,B,A,S,SS mother-of-mares`): 0 / 0 / 10 / 50 / 80 / 90 (★★★★★ by those 10). Over all 50
games S wins 34 (68%) and SS 44 (88%): ☠, the bigger run deciding as for the Prime Werewolf. All-SS random layouts 19/20,
REPLAY=1, 0 anomalies. The Mare after the family change: all-B 19/20.

**The ride hardly happens.** In 10 traced S games she climbed on 4 times and was thrown off once; she foaled 14 times.
Expert bots keep together, so no one is alone. Deep Sleep off: S 68% (vs 65%), SS 88% (vs 88%). "Alone" widened to 3 or
4 spaces: still 3 rides in 10 games, S 75-80%. Her ☠ comes from her body, her 4 dice and the foals.

Tuning on the way (S / SS, 20 games): 32 health, toughness 6 95 / 95 (★★★★★); 44 health 90 / 95; toughness 7 90 / 90;
5 dice 100 / 90; 40 health and toughness 7 80 / 90; 3 foals 95 / 95; Nightmare 6 95 / 95; **48 health and toughness 7
65 / 90**.

A fix on the way: a summon's fallback walk (Brood's Creep) no longer moves her on a turn the summon answers
(monsterTurn.js planMovement).

### Trials: ride a straggler, the foals drag (2026-12-17, the designer's ask; both off on the cards)

Two switches in `src/game/mare.js`: `ride.straggler` (she may ride whoever stands farthest from their nearest teammate,
alone or not) and the Night Foal's `drag: { n }` (a blow that gets through drags its victim `n` spaces from the team,
and the foal follows). On the ☠ body (48 health, toughness 7). Expert bots, 4 players, 20 games (S / SS), traces 10
games at S:

| Trial | S | SS | Rides | Thrown off | Drags | Foals |
|---|---|---|---|---|---|---|
| as built | 65% (of 40) | 88% (of 40) | 4 | 1 | - | 14 |
| straggler | 100% | 90% | 15 | 13 | - | 8 |
| drag 2 | 65% | 85% | 3 | 0 | 12 | 14 |
| both | 100% | 90% | 14 | 12 | 1 | 8 |

(The first drag trial measured "farther" in rings, so a sideways step never counted: 1 drag in 10 games. Measured as
the crow flies: 12.)

Neither made the ride matter. The straggler rides happen, but riding costs her all 4 dice for one rider's Nightmare,
and S teams carry iron and crystal (Railroad Hammer, Cut Spikes, the Athame, Quartz Shards): thrown off 13 times of 15,
so she gets easier. The drags happen but leave the victim too close for a ride. No body was retuned: the cards stay as
built, pending other ideas.

### Stampede (2026-12-17, the designer's ask; on the card)

Her 1-2 is now **Stampede**, `Trample (2 dice, 10)` (the Death Coach's and Ushi-Oni's charge), in place of Creep: a
charge at the nearest player, through them and straight on; everyone it runs over takes 2 dice (Mental). Ride punishes
splitting up; Stampede punishes bunching up. Same body (48 health, toughness 7, 4 dice). Expert bots, 4 players, 40
games a cell:

| Grade | Win | Clean wins | On a win: dead / tiers home / at Death's Door | (with Creep) |
|---|---|---|---|---|
| D | 0% | 0 | - | 0% |
| C | 0% | 0 | - | 0% |
| B | 5% | 0 | 1.5 / 4.0 / 1.0 | 5% |
| A | 33% | 1 | 0.6 / 4.8 / 0.6 | 43% |
| S | 70% | 16 | 0.5 / 3.7 / 0.4 | 65% |
| SS | 85% | 14 | 0.2 / 4.1 / 0.4 | 88% |

Protocol: 0 / 0 / 10 / 40 / 80 / 90; over 50 games S 72%, SS 86%: ☠. All-SS random layouts 18/20, REPLAY=1, 0
anomalies. In 10 traced S games: 31 Stampedes, 26 ran someone over, 11 of them two or three at once; 6 rides.

It lands, and wins cost more (tiers home a win: A 4.8 vs 3.8, S 3.7 vs 2.8), but the dilemma is for people: the bots
don't spread out against it, so the rides stay rare (6 in 10 games, vs 4).

## Cleanups from midnight (Operations, 2026-12-20)
`START=midnight BOT=expert TEAM_GRADE=<g> node tools/playtest.mjs 10 <ids> 4`: all-D vs the 1★ monsters 48% (89% from
11 PM); all-C vs the 2★ 9% (82%). Mostly wipes. Details and levers: docs/OPERATIONS.md.


## The Operations ladder (2026-12-20)
`node tools/operation.mjs 20 <ids>`, expert bots, 4 players, every stat at the series' grade (the starters for First
Shift), no TOC. Complete % (dead / injury tiers home on completed runs):

| Series | Op 1 | Op 2 | Op 3 | Op 4 |
|---|---|---|---|---|
| Starter | 100% (0.6 / 6.3) | | | |
| D | 85% (0.4 / 7.3) | 70% (0.6 / 8.8) | 55% (1.1 / 10.3) | 40% (0.4 / 10.3) |
| C | 80% (1.0 / 8.6) | 80% (1.1 / 9.1) | 50% (1.1 / 9.1) | 35% (1.3 / 12.1) |
| B | 90% (0.3 / 5.9) | 70% (1.3 / 10.1) | 50% (1.3 / 12.6) | 30% (1.0 / 11.8) |
| A | 90% (0.3 / 6.1) | 80% (1.1 / 10.0) | 65% (0.9 / 10.8) | 45% (0.0 / 8.7) |
| S | 85% (0.0 / 2.5) | 60% (0.0 / 2.8) | 65% (0.2 / 4.8) | 65% (0.7 / 8.0) |

Three drafts; the walls found are in docs/OPERATIONS.md ("The ladder measured").
