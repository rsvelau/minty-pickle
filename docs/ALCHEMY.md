# Alchemy: the brews

Twelve recipes beyond the five on the Player Mat (designer, 2026-12-26: at least ten, from combat to support to recovery,
most of them behind the investigator's own Alchemy). Costs, grades and words: `src/game/obolcraft.js` RECIPES (`brew: true`).
Effects: `src/game/brews.js`. Tests: `tests/brews.test.js`.

## Rules
- **The lock is the investigator's own Alchemy grade.** The Alchemy tab lists only what they can brew; the Card viewer shows
  every brew with the grade it needs. The Apothecary has no say in the brews: it still unlocks the Equipment recipe and
  Resurrect. The three heals are open to everyone. No brews in the tutorial.
- **A brew takes effect at once** (no potions to carry), on your own turn, before the roll or at any stop.
- **Ally**: yourself or a teammate within a space. Flasks fly **3 spaces**.
- The TOC's Alchemy discounts them by its usual step a grade (docs/TOC.md). Numb pays one Obol more for the healing ones.
- **Once a night** is for the whole team.

| Brew | Kind | Alchemy | Cost | Effect |
|---|---|---|---|---|
| Smelling Salts | Support | any | Bl B | Ally: +3 Defense against the next Mental hit |
| Quickstep Tonic | Support | any | G B | Ally: +3 steps on the next move (a teammate: on their turn) |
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
