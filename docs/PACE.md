# Pace: shorter nights without losing the choices or the scares

Designer, 2026-12-22: playing four investigators by hand is slow and overwhelming. **A night should last 15 to 30 minutes,
most of them at the lower end.** The player plays **one investigator in detail** and gives orders to the other three.
Built a step at a time, each step measured before the next.

| Step | What | State |
|---|---|---|
| 1 | Tap to go: tap a lit space and walk there | built 2026-12-22 |
| 2 | Automatic dice with a stance: Run, Balanced, Guarded | built 2026-12-22 |
| 3 | Bots that never waste turns (before anyone is asked to trust them) | started 2026-12-22: errands |
| 4 | Orders for the companions: search here, stay with me, guard, bring that; they ask only about big moments; take over anyone | next |
| 5 | A shorter evening: 8 or 9 rounds to midnight, richer investigations | needs the full D-SS balance run |
| 6 | Cinematics: full the first time or when the stakes are high, about 2 seconds after that | later |

## Steps 1 and 2: Tap to go
- Rules: one action, `walk` (`rules.js`, `walkOn`), on the route finder `src/game/route.js`. It takes the shortest way and,
  of equals, the one past fewer known Investigation markers. It stops for: Investigate?, an Event, a Care Package, an
  objective's space, being moved, a shut way, and a fork reached with a new marker in sight. After "No" it walks on.
- Dice: `src/game/autoDice.js` only plans. Dice stay in hand, so Skills can use them, until they are needed: the fewest
  pips that cover the walk; Defense when Investigate? comes up (not when running) and at the end of the turn.
- Screen: `src/play/tapMove.js`. The dice roll by themselves, except when coming out of hiding or when Skip to midnight is
  on offer (it only works before the roll). The 🎲 dice open the old tray; dice slotted by hand are left alone.
- Quick and Tactical movement are still there (More → Movement). The Shoulder camera keeps its turn pad.
- **The tutorial still teaches the old controls** (its script tunes every die): to be redone for Tap to go.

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
come before midnight, the rest in the fight. That is the next thing to work on, with the 17 nights left.
