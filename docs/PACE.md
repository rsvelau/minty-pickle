# Pace: shorter nights without losing the choices or the scares

Designer, 2026-12-22: playing four investigators by hand is slow and overwhelming. **A night should last 15 to 30 minutes,
most of them at the lower end.** The player plays **one investigator in detail** and gives orders to the other three.
Built a step at a time, each step measured before the next.

| Step | What | State |
|---|---|---|
| 1 | Tap to go: tap a lit space and walk there | built 2026-12-22 |
| 2 | Automatic dice with a stance: Run, Balanced, Guarded | built 2026-12-22 |
| 3 | Bots that never waste turns (before anyone is asked to trust them) | 2026-12-22: errands, no foolish deaths; fight deaths open |
| 4 | Orders for the companions: search here, stay with me, guard, bring that; they ask only about big moments; take over anyone | built 2026-12-22 |
| 5 | A shorter evening: 9 rounds to midnight, richer investigations | built 2026-12-23 |
| 6 | Cinematics: companions' turns filmed (below); yours full the first time or when the stakes are high, about 2 seconds after that | companions built 2026-12-23; the rest later |

## Steps 1 and 2: Tap to go
- Rules: one action, `walk` (`rules.js`, `walkOn`), on the route finder `src/game/route.js`. It takes the shortest way and,
  of equals, the one past fewer known Investigation markers. It stops for: Investigate?, an Event, a Care Package, an
  objective's space, being moved, a shut way, and a fork reached with a new marker in sight. After "No" it walks on.
- Dice: `src/game/autoDice.js` only plans. Dice stay in hand, so Skills can use them, until they are needed: the fewest
  pips that cover the walk; Defense when Investigate? comes up (not when running) and at the end of the turn.
- Screen: `src/play/tapMove.js`. The dice roll by themselves, except when coming out of hiding or when Skip to midnight is
  on offer (it only works before the roll). The 🎲 dice open the old tray; dice slotted by hand are left alone.
- Quick and Tactical movement are still there (More → Movement). The Shoulder camera keeps its turn pad.
- **The tutorial teaches Tap to go** (2026-12-25): the same scripted dice; the coach plans with the player's stance, and a
  pillar of light stands on the space to tap.

## Step 3: bots that never waste turns
- **Found:** once the monster was named and they had reached their objective's space, bots stood still until midnight,
  with markers still unsearched. Others that look idle are fighting an early monster and holding their ground.
- **Errands** (`bot.js`, `errand`): waiting with nothing to do, a bot searches known markers nearby, only as far as it can
  go and be back in time (5 steps a turn). Hurt (an injury at tier 2 or more), it leaves Investigations alone.
  `BOT_ERRANDS=0` turns it off. Regression test: `tests/botErrands.test.js`.

## Numbers
Inputs for the player's own investigator (83 nights, every monster, all-B team; Tap to go is simulated, not timed by a
person): 171 → **57** a night, 10.8 → **3.6** a turn, over about 16 turns.

Errands, the same 260 nights before and after (52 monsters, one seed each, 4 players, expert bots, Hawthorn Bend):

| Grade | Wins | Deaths a night | Injury tiers a win | Nights with an idle bot |
|---|---|---|---|---|
| D | 50% → 50% | 2.15 → 2.15 | 3.8 → 3.8 | 3 → 3 |
| C | 69% → 71% | 1.54 → 1.52 | 3.9 → 4.0 | 3 → 1 |
| B | 83% → 83% | 1.06 → 1.02 | 4.6 → 4.8 | 4 → 1 |
| A | 94% → 94% | 0.40 → 0.40 | 3.5 → 3.5 | 6 → 4 |
| S | 98% → 98% | 0.15 → 0.13 | 2.8 → 2.8 | 10 → 8 |
| All | 79% → 79% | 1.06 → 1.05 | 3.7 → 3.7 | **26 → 17** |

Idle: three turns running within 2 spaces before midnight, no monster out, and the team gaining nothing. All-D teams name
the monster too late to have any waiting turns, so nothing changes for them. **Deaths have not moved**: 11 in 260 nights
come before midnight, the rest in the fight (below).

## Fight deaths (2026-12-22)
**What the bots got wrong**, from 92 deaths in 98 nights, each traced to the victim's last turn:
- Two attacks declared on one investigator were counted as one hit (`monsterTurn.js predictVictims`), and Defense was sized
  for the worst blow alone, though it wears down blow by blow. Both now count every blow.
- At Death's Door any damage kills, but they still answered Investigate?, calmed the Insane Survivor (an attack), and ended
  turns outdoors in a Lightning Storm. Now they leave Investigations to teammates who aren't at the Door, refuse, and go in.
- Running at Death's Door, they stopped at the nearest safe space, and a teammate's move then made them the target. They
  now prefer a space out of reach whatever the others do.
- They never treated each other. A Medical Kit now goes to a teammate with a tier 2 injury: within 8
  steps in the fight, within 30 before the monster is out.

**What it did** (260 fresh nights, 52 monsters, D to S, 4 players, the same nights before and after):

| | Before | After |
|---|---|---|
| Wins | 82% | 81% (5 nights lost, 3 gained: chance) |
| Deaths a night | 0.88 | 0.89 |
| Deaths in a won night | 0.25 | 0.20 |
| Deaths before midnight | 26 | 22 |
| Nights with an idle bot | 29 | 32 (29 with the storm shelter off: the extra are bots at Death's Door staying indoors) |

So the foolish acts are gone and the balance is unchanged, but **the total has not fallen**. Three quarters of the deaths come
in lost nights, where the whole team goes down, and half the victims lose two or more tiers in a single round. That is
the monsters' strength more than the bots' judgement.

**Tried and dropped:** running as soon as two blows could kill, instead of only at Death's Door (260 other nights: wins 81% to
79%, deaths 0.90 to 0.92; the teammates were left to fight alone); the same but standing firm when Defense should hold, and
keeping out of every blow's reach at the Door (104 nights each, no better). Levers: `BOT_DEF_SUM=0`, `BOT_DOOR_SEARCH=1`,
`BOT_STORM=0`, `BOT_MEDIC=0`. Tests: `tests/botDanger.test.js`.

## Step 4: orders for the companions (2026-12-22)

The player gives a companion an order at any moment, on anyone's turn, for free (📣 Orders, or tap a companion's chip):

- **Search there**: the markers within 4 spaces of a chosen space, until there are none left. A space with nothing to search is refused at once.
- **Go there**: walk to a chosen space and wait there.
- **Stay with me**: within 2 spaces, looking into what is right there.
- **Guard me**: the same, and fights what comes within 3 of you, or stands between you and what is farther off.
- **Attack it** and **Get away** (once a monster is out): go for the nearest, or keep 8 spaces off and out of its blows.
- **Bring me...**: a card or an Obol of theirs, handed over; given up after 8 rounds.
- **Your own call** takes it back. **Play X myself** takes them over, and they can be handed back.

The designer's rule: **the danger stays as it was** (no cap on injuries, no rule softened). Staying alive comes before an
order: out of a blow's way at Death's Door, shelter. A survivor in tow comes after one (2026-12-28; the sheet says they are taking them to safety). The companions ask the player only for a rare
card, a sacrifice, or Luck that would save a life: 3 questions in 55 nights (setting: Companions ask you). Since 2026-12-28 they also ask, once a night, before naming the monster, and before reading the Chalk-Scrawled Narrative in the evening.
Code: `src/game/orders.js`, `bot.js` (orderGoals), `src/play/orders.js`, `src/play/bots.js` (asksYou). Tests:
`tests/orders.test.js`. Not offered online.

**The start menus** (2026-12-23): they ask how many go and who, never how many you play. The first one is yours and the rest are
your companions; an Operation has Play as, at the start and at each night's briefing.

Checked with every monster, four investigators, all three companions under orders all night long (a harsher use than any
player's): no bot errors, no unfinished nights. 55 nights each:

| Orders | Grade | Wins | Deaths |
|---|---|---|---|
| None | B | 49 | 37 |
| A random one every few rounds | B | 40 | 63 |
| Always searching | B | 37 | 75 |
| Always with me (before the last two bot fixes) | B | 36 | 79 |
| Always guarding (before the last two bot fixes) | B | 34 | 84 |
| A random one every few rounds | D | 19 | 147 |

So orders are for a purpose: held all night they cost wins, because the bots' own plan for a monster beats a standing order.
Nights without orders come out as before.

### Step 4b: companions after the campaign playtest (2026-12-28)

What they do now (`bot.js`; each has a switch for playtests, `BOT_<NAME>=0`): a guard before an Investigation, from white dice to
spare (`SEARCHGUARD`); white dice rolled for a guard only while the best die is poor (`WHITE`), for one more blow when most rolls
land one (`WHITEBLOW`), and to walk with when more than 4 are saved (`WHITEWALK`); no blow that does nothing (`IDLE`); no
dragging the monster off a teammate or a trap (`PULL`); badly hurt, the last die guards (`LAST`); the last die isn't spent on
walking into a blow, and nobody at Death's Door walks into one (`STOP`); with somewhere safe to run, the die is for running
(`RUN`); the badly hurt and those leading a survivor leave the marked rising place before midnight (`MARK`); the Pontianak's nail
waits out of reach until it can be used (`NAIL`).

Every monster, 10 games each, 4 players (600 games a grade), before → after:

| Team | Wins | Clean wins | Deaths a game | Per win: dead / tiers home |
|---|---|---|---|---|
| D | 34 → 39% | 10 → 17% | 2.66 → 2.43 | 0.61 / 4.3 → 0.51 / 3.9 |
| C | 59 → 66% | 22 → 38% | 1.89 → 1.46 | 0.58 / 3.8 → 0.34 / 3.2 |
| B | 80 → 83% | 36 → 61% | 0.98 → 0.79 | 0.30 / 4.1 → 0.18 / 2.7 |
| A | 94 → 95% | 69 → 86% | 0.38 → 0.29 | 0.19 / 3.0 → 0.13 / 1.0 |
| S | 97 → 98% | 81 → 91% | 0.23 → 0.18 | 0.14 / 2.4 → 0.11 / 0.9 |

Stars were not re-rated: about a dozen monsters now reach 75% a grade lower with these bots, on 10 games each.
Operations with bots, 10 runs each (1st to 4th of a series, completed): First Shift 90%; D 100, 100, 100, 90; C 100, 100, 100, 80;
B 100, 90, 80, 90; A 100, 90, 90, 40; S 70, 40, 50, 20.

**A loop found on the way:** the Lost Child lets nobody investigate, and more than 20 steps from the van a bot leading the
child circled an Investigation it could never open, with or without orders. It now sees the child to safety first.

## Step 5: the shorter evening
Designer, 2026-12-23: the characters run out of things to do by the 12th turn. Measured at 12 rounds (52 monsters, D, B and S teams):
searches peak at 2.7 a round in round 5 and fall to 1.05 in round 10, 0.6 in 11, 0.4 in 12; the monster is named by round 9
in 96% of the nights.
- **9 rounds** (`turnsToMidnight`), from 11:15 PM. The last round still has 1.2 searches; named by then in 97%.
- **Each search gives a white die** (`searchDie`), once a search however many Obols are kept.
- **An Equipment Obol found by searching brings two cards** (`equipmentFind`); an Equipment marker still gives one.
- Games already saved keep their old evening and finds; the tutorial keeps 12 rounds (its script was written for them).

Wins, 52 monsters, 4 investigators, 3 games a cell (about 4 points of chance either way):

| Evening | D | C | B |
|---|---|---|---|
| 12 rounds, as before | 45% | 58% | 85% |
| 8 rounds, nothing else | 31% | 37% | 69% |
| 8, two cards | 30% | 49% | 72% |
| 8, two cards and a die | 31% | 49% | 80% |
| 9 rounds, nothing else | 30% | 48% | 74% |
| 9, a die | 35% | 53% | 74% |
| 9, a die, and one in reserve at the start | 31% | 54% | 75% |
| **9, two cards and a die** | 41% | 56% | 78% |

The one chosen, 10 games a cell (520 a grade), against the old evening on the same code:

| Team | Wins before | Wins now | Clean wins before | Clean wins now | Dead per win before / now |
|---|---|---|---|---|---|
| D | 48% | 39% | 18% | 13% | 0.54 / 0.56 |
| C | 66% | 59% | 22% | 20% | 0.37 / 0.44 |
| B | 85% | 83% | 38% | 44% | 0.29 / 0.30 |

A, S and SS win 94, 98 and 99% now (`docs/BALANCE.md`). So **D and C teams have it 7 to 9 points harder**: they search least, so they
lose most with the time. Operations (12 runs each) still complete about as often as in `docs/OPERATIONS.md`.
Levers if that is too hard: a 10th round, or more per search. The cards' stars are unchanged.
- **Old interface found on the way:** the feed showed through an Event's choice, and a find's notice lay over No / Yes and the dice bar.

## Step 6, first part: companions' turns, filmed
Designer, 2026-12-23: the bots' rolls and decisions very fast, but what they do easy to follow; their walking lagged behind
the notices. Measured on 4,111 bot turns (52 monsters, one night each): before midnight a turn walks 6.6 spaces on average (90th
percentile 11), 14 seconds at 2.2 s a space, while its actions took 4 to 6 seconds; about 1 turn in 4 searches.
- **Nothing is told before it's seen.** The feed, the banner's line, the receipts and the names wait for its arrival.
- **Few cuts, none short** (designer, 2026-12-23, after playing the first version: a cut a second, five a turn, was too many).
  `sceneOf` and `needsCut` in `film.js`:
  1. **The plan:** one wide shot of them, the way they mean to go and where to (`bot.js` `plan`, which changes nothing it
     does: 55 nights played the same with and without), in words on the banner, as they set off.
  2. **One cut** to what comes next that matters: a search, a skill, or where the walk ends. Everything picked up on the way is
     listed there at once (`botWatch.js` `takeHaul`, `showHaul`).
  3. Another cut only for another scene. After one, a walk with nothing in it just leaves the shot.
  No shot is under 2.3 s. A quiet turn is two shots, about 5 to 7 s.
- **A search has its own shot:** low and close, then the find for 1.7 s. The camera picks a neighbouring space with a clear view
  of them (rays past the furniture), higher if need be. No markers or feed in the shot.
- Attacks and the monster's moves keep their full length, and the next bot waits for them. A tap skips the shot.
- Bot speed: Fast and Normal are filmed, Watch walks every step. The tutorial and online play are as they were.
- **Old interface found on the way:** Investigate?, the Evidence cards and the Event choice popped up on companions' turns
  (now only on yours, or when they ask you), the round summary lay over them, and Show on the board in the Casebook switched
  the follow camera off for good.
- Still to do from the same talk: quiet turns played together, fewer duplicate notices.

## Your turn from above
Designer, 2026-12-23. Once the dice are down and before the first step, the camera rises over your investigator, looks straight
down and takes in every space in reach (`play.js` `overhead`, `tickTop`; the cells from `tapMove.js`), in what the dock and the
clock leave free. It comes back to your own angle as you set off, and rises
again (after 0.8 s, and never over an open card) wherever you stop with steps left. Tap a space to go, a companion to give orders (with **Move here**,
whenever their space is in reach, from the board or their chip); Search here shows the whole board. With the Shoulder camera too. Not with Camera follow off.
