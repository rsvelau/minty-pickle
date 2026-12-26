# Alchemy: the brews

Twelve recipes beyond the five on the Player Mat (designer, 2026-12-26: at least ten, from combat to support to recovery,
most of them behind the investigator's own Alchemy). Costs, grades and words: `src/game/cards/recipes.js` RECIPES (`brew: true`).
Effects: `src/game/brews.js`. Tests: `tests/brews.test.js`.

## Rules
- **Characters know recipes** (designer, 2026-12-26). Each rolls once, on joining the roster, how many brews they know and
  which (`src/game/cards/recipes.js`; table below), among those their own Alchemy is up to. Kept for good, shown on their
  character sheet. A grade of Alchemy gained in the Training Yard: one more.
- **The Apothecary's staff teach.** While the station works, every hunter can use the brews its posted staff know, if their
  own Alchemy is up to each. (Posted staff stay home.) The station's level still unlocks the Equipment recipe (1) and
  Resurrect (3, with a B average).
- **The four starters** always know the Equipment recipe, whatever the Apothecary; their brews are rolled like anyone's.
- The three heals are open to everyone. No brews in the tutorial.
- The Alchemy tab lists only what the investigator can use; the Card viewer shows every brew, its grade, and who knows it.

| Alchemy | Can know | How many (chance) | Average |
|---|---|---|---|
| E | none | 0 | 0 |
| D | 5 | 0: 25%, 1: 50%, 2: 25% | 1.0 |
| C | 7 | 0: 10%, 1: 40%, 2: 35%, 3: 15% | 1.6 |
| B | 9 | 1: 25%, 2: 40%, 3: 25%, 4: 10% | 2.2 |
| A | 11 | 3: 50%, 4: 35%, 5: 15% | 3.7 |
| S | 12 | 6: 40%, 7: 35%, 8: 25% | 6.9 |
| SS | 12 | 9: 40%, 10: 30%, 11: 20%, 12: 10% | 10.0 |

- **A brew takes effect at once** (no potions to carry), on your own turn, before the roll or at any stop.
- **Ally**: yourself or a teammate within a space. Flasks fly **3 spaces**.
- The TOC's Alchemy discounts them by its usual step a grade (docs/TOC.md). Numb pays one Obol more for the healing ones.
- **Once a night** is for the whole team.

| Brew | Kind | Alchemy | Cost | Effect |
|---|---|---|---|---|
| Smelling Salts | Support | D | Bl B | Ally: +3 Defense against the next Mental hit |
| Quickstep Tonic | Support | D | G B | Ally: +3 steps on the next move (a teammate: on their turn) |
| Acid Flask | Combat | D | R R | 2 damage through toughness |
| Barkskin Draught | Support | D | G G | Ally: +4 Defense until their next turn |
| Lamp Oil | Support | D | Y B | Your space and those beside it are lit, this round and the next |
| Weapon Oil | Combat | C | R B B | Ally: the next attack counts as Fire, Holy, Iron or Salt too |
| Second Wind | Support | C | Bl G B | Roll any of your unspent dice again, or an ally gains a white die |
| Corrosive Vial | Combat | B | R R B | Toughness −2 this round (once a monster a round) |
| Field Surgery | Recovery | B | R Bl G B | Ally: a tier healed on each of two injured tracks |
| Draught of Clairvoyance | Support | A | Y Y B | Turn over a piece of Evidence, at random; before midnight, once a night |
| Quicksilver Snare | Combat | A | R G Y B | It can't move on its next turn; once a night |
| Panacea | Recovery | S | R Bl G Y B | Everyone within a space heals a tier on every track; once a night |

(R red Attack, Bl blue Event, G green Equipment, Y yellow Evidence, B black: any colour.)

The companions (`bot.js` brewPlay) heal two tiers or more at once first, finish a monster with acid, and otherwise brew only
with Obols to spare. They don't brew Quickstep.

Playtests deal each game's team their recipes afresh by grade; `RECIPES_ALL=1` gives them all their grade is up to.
