# Movement, Defense and Light: change spec

Designer decisions of 2026-12-08, worked out in a design conversation (Sonnet) to be implemented in a coding session
(Opus). Everything here is decided unless it sits under **Assumptions to confirm** (section 12). Code references are
to the state of the repo on 2026-12-08 (`eb62ef7`).

Scope: Speed, the Physical injury track, light, the Defense model (slots, stat defense, the TOC's Fighting), fear
(Mental injuries), Luck as a health buffer, a die locked by investigating, and a **formula view** for every computed
number. **Not in scope:** rebalancing and re-rating stars (designer: wait), the Alpha Pack redesign (a later task),
Mental healing in light, Strain, Stand Your Ground (parked ideas).

Why: playtests showed movement too low at the bottom of the Speed ladder, Physical injuries (Sprained takes a die)
so punishing they aren't fun, and Defense without a light benefit for most rosters (the light bonus only came
through the TOC). The first Mental injury (Paranoid, "lose a Defense slot") removed all defense, since the base is
one slot.

---

## 1. One rule for light: "lit means where you stand right now"

`lit(cell)` = the cell's light ≥ `config.litThreshold` (0.5) **or** a TOC Pillar of Light lights it
(`tocSkills.js pillarLights`). It is evaluated **at the moment a rule uses it**, never "at the start of the turn":

| Rule | Evaluated when |
|---|---|
| Defense bonus (+2), fear (Paranoid, Terrified), Night Eyes | **a hit lands**, on the defender's cell |
| Movement bonus (+2) | **Movement dice are committed** (`move` / `choose`), on the mover's cell |

Implementation:
- Add one helper, `litAt(state, board, cell)`, in a new `src/game/light.js`, and use it everywhere. Today the test is
  duplicated: `combat.js:55`, `rescue.js:182`, `monsterTurn.js:515, 1519`, `bot.js:91`, `play.js:1081`.
- **Caution:** `takeDamage` is called with `board === null` from some paths (`rescue.js escortHurt` →
  `afterHit(state, null, …)`). The light check needs the board. Pass it through, or keep a cached `pl.lit` that is
  refreshed on every step, teleport, Pillar change and turn start. Check every `applyDamage` call site.
- `pl.turnLit` (set at `roll`) goes away, along with the turn-start `lit` that drove slot counts (`turnLimits`).

## 2. The formula view (a UI and game-engine requirement)

Every number the game computes by combining sources must be explainable, **by touch and hold on the number**: it
switches to the formula, and touch and hold again returns the number. This covers anything raised or lowered by
stats, skills, cards, injuries, light, the TOC or quirks.

**Single source of truth.** The rules code builds the explanation while it computes, so the display can never
disagree with the result. Pattern (already used by `movePreview().parts`, `scaledFx().working` and `workingText`):

```js
// src/game/calc.js
// { value, terms: [{ label, op: 'base'|'add'|'mul'|'set'|'floor'|'cap', amount, note? }], text }
// text, built from terms: "2 + 5 (dice) ×2 Drink = 14 − 1 Speed D = 13"
calc(label).base('Dice 2 + 5', 7).mul('Drink', 2).add('Speed D', -1).floor('one per die', 2).done()
```

Numbers that need it (each returns a `calc`, not a bare number):
- Move total (`movePreview`), steps left, Close Gap, Speed, light and Sprained terms.
- The Defense pool per hit: each die's face as counted (Night Eyes, Doomed, Paranoid, Rushed cap), then the bonuses,
  light, stat, TOC, minus used; the "blocked / short by N" line in the hit log.
- Slot counts (Movement, Defense) and dice per turn (injuries, Night Owl).
- Skill numbers: damage, `moveDown`, door health, Potency, ranges (reuse `workingText`).
- Mat numbers: sight range, Obol draw, Luck left, the TOC ladders, survivor run range (`runRange`).
- Monster numbers shown to the players (movement cuts, toughness changes) where a player effect alters them.

**UI:**
- Press-and-hold (about 500 ms) on any computed number toggles number ⇄ formula. Pointer events for touch and mouse;
  also `Enter` or `Space` on a focused number for keyboard users. A subtle underline or dotted border marks "holdable".
- The formula text uses the same labels as the log. Show each term on its own line if it won't fit.
- Holding must not trigger the control underneath (a die slot, a button). Use `touch-action` and suppress the click
  that follows a long press.
- Optional: the hit-log line carries the formula too, so past hits can be checked.

## 3. Speed

**`SPEED_MOD`** in `stats.js` (its own table; `GRADE_MOD` stays for every other stat's badges):

| E | D | C | B | A | S | SS |
|---|---|---|---|---|---|---|
| −2 | −1 | −1 | 0 | +1 | +2 | +3 |

- `speedSteps` and `matRules` use `SPEED_MOD`. Floor of **one step per Movement die** stays. Speed applies
  **once per turn**, on the first commit (`speedDone`, as now).
- Close Gap (`'Close Gap': ST('speed', 1, 'move')`, `equipment.js:568`): its badge follows `SPEED_MOD`. In
  `equipmentPlay.js` `skillMod` / `statShift` add a `speed` branch like Engineering's (`ENG_POTENCY`). Close Gap's
  bonus is **no longer Speed-adjusted a second time** (see the order in section 5).
- Heavy-Footed, Old Wound and Light Traveller shift the grade (`quirkGrades`), so they pick up the new ladder
  automatically. Their texts are unchanged.
- Survivors' `SPEEDY_RUN` (Speed A or better) is unaffected. The TOC's Speed ladder is unaffected (cards offered,
  survivor run).
- Do **not** change `characters.js powerLevel`; check that it doesn't read `GRADE_MOD` for Speed.

## 4. Physical injuries

| Tier | Old | New |
|---|---|---|
| 1 Sprained | −1 die (halves Movement and Defense) | **Moves 2 less each turn.** No die is lost. |
| 2 Hobbled | −1 Movement slot | Unchanged. |
| 3 Death's Door | One die, a hit that gets through kills | Unchanged. |

- Sprained: −2 steps, applied once per turn on the first commit, after Speed, with the floor of one step per
  Movement die slotted. Remove `if (inj.P >= 1 && !numb) dice--` from `turnLimits`.
- Suppressed exactly where the old effect was: **Numb** (the first tier does nothing), **Drink** and **Toss** (via
  `activeInjuries`). Glass Jaw (two tiers at once) now means −2 steps and −1 Movement slot together. Bleeder is
  unchanged.
- UI: delete the "disabled die ✕" (`playView.js:373`, `state.disabledDice`). Update the injury card text and every
  place the old text is printed (`injuries.js`, `cardText.js`, README, `docs/`).

## 5. Movement: the new order

On the first commit of a turn (dice slotted → `move`), then on later commits where noted:

1. Sum of the faces of the freshly slotted dice (Meticulous: each die counts at most 4).
2. × 2 Rushed, × 2 Favorable Wind, × 2 Drink (as now, multiplicative).
3. **Speed** (`SPEED_MOD`), first commit of the turn only. Floor: the number of Movement dice.
4. **+ Close Gap** (`state.moveBonus`; its number already follows `SPEED_MOD`).
5. **+ light bonus**: `config.litMoveBonus` (default **+2**), once per turn, the first time the player commits
   dice **while standing on a lit cell** (separate flag from Speed, so a player who walks into light can still get
   it on a later commit).
6. **− Sprained** (2), first commit of the turn only.
7. Floor: at least one step per Movement die slotted in this commit.
8. After the commit, as now: Loner +1, survivors' tow slowdown (these may go below the floor).

The move preview (`movePreview`) shows every term and each is holdable (section 2).

- **Close Gap in the middle of a move.** If used while a move is in progress with no fresh dice slotted, it adds its
  steps **immediately** to `state.steps`. If dice are already slotted, it applies at their commit (step 4).
  Replace `fx.move` handling in `equipmentPlay.js:622`.
- The lit Movement slot goes away: `config.litSlots` is removed from `turnLimits`, `DEFAULT_CONFIG`, `gameSettings.js`
  (lines 32, 175–176) and `playView.js:413`. Movement slots are `config.moveSlots` always.

## 6. Defense

### 6.1 Slots
- Base: **1 Defense slot for everyone**, lit or dark. The TOC no longer changes slots. Remove `TOC_DEFENSE` and
  `defenseSlots()` from `toc.js`.
- **Slots grow with the team's black dice** (level content will hit far above one die): `slots = 1 +
  floor((blackCount − 2) / 2)`. 2–3 dice: 1; 4–5: 2; 6–7: 3. `blackCount` is `state.blackCount`, before injuries and
  Night Owl. The existing `config.defenseSlots − 1` add-on stays (old saves, tests).
- Paranoid and Terrified no longer remove slots. Reckless still has 0 slots. Hot-Headed: see section 9. Death's Door
  and Encumbered (one die) are unchanged.

### 6.2 The pool, when a hit lands
`defenseValue(pl, type, ctx)` builds it in this order (every term in the `calc`):

1. **Each Defense die as counted:**
   1. Doomed (Spiritual tier 1, not Numb): a raw 6 counts as 1.
   2. Night Eyes: dark +1 (6 at most); lit no penalty (section 9). Dark and lit are tested **at the hit**.
   3. **Fear** (section 7): −1 per die if it applies (at least 1 per die).
   4. Rushed: at most 3 per die.
2. **+ typed or untyped bonus defense** (`pl.bonusDefense`: Barrier, Hunker Down, Invoke, Rally and so on; they
   stay as they are) and the lit candle (+1).
3. **+ light bonus**: `config.litDefenseBonus` (default **+2**) if the defender's cell is lit at the hit **and at
   least one Defense die is slotted**.
4. **+ stat defense** for this damage type (section 6.3), if the pool has a die **or any other source** (a bonus
   card, the candle, the TOC bonus).
5. **+ TOC Fighting** (section 6.4), always, including with no die.
6. Flickering Lights / Demonic Fire (`ignoreLowest`): remove the value of the **lowest die as counted** only. Flat
   terms (2–5) are never removed.
7. Minus `defenseUsed`. The result is never below 0.

A hit is blocked when the result ≥ the damage (then `defenseUsed` grows by the damage); otherwise it injures (one
tier) and the whole pool is used up, as now. Protective: the guard's own pool, light and stats count (their cell,
their grades).

### 6.3 Stat defense (Physical ← Fighting, Spiritual ← Faith, Mental ← Arcane)
`DEFENSE_MOD` in `stats.js`:

| E | D | C | B | A | S | SS |
|---|---|---|---|---|---|---|
| −1 | −1 | 0 | 0 | +1 | +2 | +3 |

Uses `gradeIn(state, pl, stat)` (the quirk-adjusted grade). Applied once per hit. It also applies at Death's Door.
Show it on the character mat (`matRules`: a "Defense" line, one entry per damage type, for example
`Physical +1 · Spiritual 0 · Mental −1`) and in the character viewer.

### 6.4 The TOC's Fighting
Flat Defense for every hunter, any damage type: `TOC_FIGHT_DEFENSE = { none: 0, B: 1, A: 2, S: 3, SS: 4 }`. It
works for Reckless investigators. Update `tocPanel.js` (line 32), `docs/TOC.md` and the New game picker text.

## 7. Fear (Mental injuries)

| Tier | Old | New |
|---|---|---|
| 1 Paranoid | −1 Defense slot | **In the dark, your Defense dice count 1 less each (at least 1).** |
| 2 Terrified | Teammates within Mid range lose a Defense slot | **In the dark, teammates within Mid range of the Terrified investigator: their Defense dice count 1 less each (at least 1).** |
| 3 | Death's Door | Unchanged |

- "In the dark" = the **defender's** cell is not lit at the moment the hit lands (section 1). Light and fear are
  fully dynamic. No healing change for now.
- Paranoid and Terrified stack (−2 per die). A Terrified investigator is affected only by their own Paranoid, not by
  their own Terrified. Bad Influence still extends Terrified to any range. Numb still ignores the first tier.
- Replace the turn-start `terrifiedNear` in `turnLimits` with a hit-time check, and update what the UI shows from it.
- The bots should now seek light when afraid: `bot.js` goals (an afraid bot prefers a lit cell before a hit is
  likely).

## 8. Luck as a health buffer ("Close Call")

- When a hit would get through and the shortfall is **exactly 1** (the pool is 1 short of the damage), the owner is
  **prompted**: "Short by 1: spend a Luck pip to block it? (n left)". A pip adds +1 to the pool. **One spend per
  hit.** Works against hits that would kill (Death's Door).
- Only your own Luck, only on hits that land on you. One shared pool with dice nudges (`luckUsed`,
  `stats.js luckLeft`). Not for Jinxed. Off when `config.luck` is false.
- Always show the formula for the pool in the prompt (section 2).
- **How to build it.** Hits resolve synchronously inside `applyDamage → takeDamage`, often several in one monster
  action. The existing reactions system (`reactions.js`: `watch` → hit → `offer` → `state.reactions` → the `react`
  action, undoing from a snapshot) is the pattern to follow: snapshot before the hit, and if it injured or killed
  with a shortfall of 1 and a pip is left, queue a `luck` prompt instead of finalising. The `react` answer either
  restores the snapshot and records the block (`defenseUsed += amount`, `luckUsed++`) or leaves the injury. It
  must work for every damage source: monster attacks, Attack Obols, events, hazards and the Lightning Storm.
  `reactions.js offer` currently needs a monster's `react` entry, so generalise it. A killed player is held
  `dying` meanwhile (as `fell` does), and the Sacrificial Fetish comes after the Luck answer.
- **Bots:** spend a pip when it stops an injury or a death, never otherwise.
- Replays and online play: the answer is an action in the log; `REPLAY=1` must still verify.

## 9. Quirks, mindsets and items: every text that changes

| Item | Old | New |
|---|---|---|
| Sprained | Place one Attunement die in reserve | Moves 2 less each turn |
| Paranoid | Lose use of one Defense slot | In the dark, your Defense dice count 1 less each (at least 1) |
| Terrified | Teammates within Mid range lose use of one Defense slot | In the dark, teammates within Mid range: their Defense dice count 1 less each (at least 1) |
| Hot-Headed | At most one die in your Defense slots; Fighting skills +1 | Your Defense dice count at most 4 each; Fighting skills +1 |
| Claustrophobic, Agoraphobic, Creature of Habit, Loner | Your lowest Defense die is lost | Your Defense counts 2 less until your next turn (at least 0) |
| Night Eyes | Starting dark: dice +1 (6 max); starting lit: −1 | In the dark, Defense dice count 1 higher (6 at most); lit: no change. Tested when the hit lands. |
| Close Gap | Gain 4 additional movement this turn (scaled by Speed) | Same card, its number follows the new Speed ladder; added at once if used mid-move |
| Heavy-Footed, Old Wound, Light Traveller | Speed one grade lower or higher | Unchanged text; the grade shift uses the new ladder |
| Numb | First tier does nothing | Unchanged text; covers the new Sprained, Paranoid effects too |
| Rushed, Doomed, Meticulous | | Unchanged |
| Matrules text (`stats.js matRules`) | `Moves ±N each turn` | Same, from `SPEED_MOD`; add the Defense line (6.3) |
| Keywords (`keywords.js`) | | Add **Lit / Dark**, **Close Call**, **Fear** |

Also review for stale wording: Reckless (still 0 slots), Protective (blocks with the guard's own light and stats),
Shepherd, Bright Moon, Flickering Lights (lowest die only), Rally and the typed 6-cards (pool arithmetic only).

## 10. Investigating locks Defense dice

When a player **initiates an investigation** (answers yes to "Investigate?", or is forced to by Compulsive), every
die in their Defense slots at that moment becomes **committed and unremovable** until their next turn, **whether or
not an Attack Obol turns up**. More dice may still be added to free Defense slots afterwards. Luck may still nudge
a locked die's value.

- Implement as `state.defLocked` (die indices) set when the investigation starts; the `slot` action refuses to
  remove or move a locked die (`rules.js:520`), and the dice tray shows a lock.
- Applies to real investigations only (Investigation spaces drawing an Obol), not anchors, candles or memorials.
- No die is **required** to investigate.

## 11. UI: light and dark must always be unmistakable

- A permanent badge for the active player: ☀ LIT or ☾ DARK, large, in the turn bar.
- A ring or glow on each pawn's cell (and the pawn) for its light state; the Team strip shows every player's state.
- A live "what light is doing for you right now" line: `Lit: +2 Defense · +2 Move (once a turn)` or
  `Dark: Paranoid: Defense dice −1 each`.
- A short banner (and sound) when a character enters or leaves the light.
- The dice tray's Defense area shows the live pool with its holdable formula; the Movement area shows the preview
  with the light bonus when it would apply.
- The "light" Defense slot hint in `playView.js:402–406` is removed (there are no lit slots).

## 12. Assumptions to confirm (the designer didn't rule on these)

1. **Order of terms** in sections 5 and 6.2 (Speed before Close Gap, Sprained last, Doomed before Night Eyes before
   fear before the Rushed cap).
2. **Curious** (spends your lowest Defense die for a second look) and **Fall Through / Wounded Deputy / Frightened
   Twins** (give up a Defense die) are exempt from the section 10 lock: they remove dice as a cost or an event
   effect. Without that exemption, Curious could never be used.
3. A Defense die that is **locked** can be spent by those cards. Confirm.
4. With **TOC Fighting** above 0 and no dice slotted, the stat defense still applies (section 6.2, step 4), but the
   +2 light bonus does not (step 3).
5. `litMoveBonus` and `litDefenseBonus` are config knobs, defaulting to 2, so they can be tuned in playtests
   without code changes. Same for the fear penalty (1) and the slot growth.
6. The Close Call prompt appears only when the shortfall is exactly 1 (a pip adds +1).

## 13. Code touch points

| File | Change |
|---|---|
| `src/game/light.js` (new) | `litAt` |
| `src/game/calc.js` (new) | the explanation builder (section 2) |
| `src/game/stats.js` | `SPEED_MOD`, `DEFENSE_MOD`, `speedSteps`, `matRules`, a Defense-by-type helper |
| `src/game/combat.js` | `turnLimits` (slots, dice, no lit slot, no Sprained die, no Paranoid slot), `defenseValue` (the new pool), `takeDamage` (Luck offer) |
| `src/game/rules.js` | `roll` (no `turnLit`), `move` / `choose` / `movePreview` / `commitFresh` (new order, light and Sprained terms), `slot` (lock), `investigate`, `DEFAULT_CONFIG` (remove `litSlots`, add the new knobs), the Luck answer |
| `src/game/equipmentPlay.js` | `skillMod` / `statShift` Speed branch, Close Gap mid-move |
| `src/game/toc.js` | remove `TOC_DEFENSE` / `defenseSlots`; add `TOC_FIGHT_DEFENSE` |
| `src/game/reactions.js` | generalise to a Luck prompt |
| `src/game/cards/injuries.js`, `quirks.js`, `keywords.js` | the texts in section 9 |
| `src/game/bot.js` | defense planning (the pool formula, the light bonus), seeking light when afraid, the Luck decision, no slots from the TOC |
| `src/play/*` | `playView.js`, `panels.js`, `tocPanel.js`, `gameSettings.js`, `cardText.js`, `play.js`: the badge, the formula view, the lock icon, the Luck prompt |
| `docs/*`, README | `STATS_AND_CARDS_SPEC.md`, `TOC.md`, `BACKLOG.md` (remove the "Defense has no stat" note), `PLAYTEST.md`, README |

## 14. Tests (`tests/`)

- `SPEED_MOD` ladder: E with dice 1 and 2 still moves 2; D softened; once-per-turn Speed; Close Gap follows the
  ladder and is not adjusted twice; Close Gap mid-move adds steps at once.
- Sprained: −2 once, after Speed, floor of one per die, no die lost; suppressed by Numb, Drink and Toss.
- Light: the movement bonus once a turn, first commit while lit; the Defense bonus needs a die; both use the
  cell at the moment of use; a Pillar of Light counts.
- Defense pool order and the formula text, per damage type and grade (`DEFENSE_MOD`); the TOC bonus with no die;
  the lowest-die rule leaves flat terms; Protective uses the guard's pool.
- Fear: lit and dark, Paranoid and Terrified stacking, the minimum of 1 per die, Numb, Bad Influence, the Terrified
  player not affected by their own Terrified.
- Slots: growth with `blackCount`; none from the TOC; Reckless 0; Hot-Headed cap of 4 per die.
- Luck: prompt only at a shortfall of 1; one spend per hit; works at Death's Door; Jinxed and `config.luck` off
  disable it; replay verifies.
- Investigation lock: locked dice can't be removed; more can be added; exemptions per section 12.
- The formula view: every `calc` text equals its value; the UI toggle round-trips.
- `npm test` must stay green. Existing tests that assumed lit slots, Sprained's die or `TOC_DEFENSE` need updating.

## 15. Follow-ups (not in this change)

- **Rebalance and star re-rating** (designer: wait). The stars were rated with the old numbers; the changes make
  D teams stronger. Mark `docs/BALANCE.md` as stale until the full run (`node tools/balance.mjs 10 D,C,B,A,S,SS`).
- **Alpha Pack's Death Gaze**: redesign with Faith now driving Spiritual defense (`docs/BACKLOG.md`).
- **Expanded Defense slots for high-level content**: the black-dice growth in 6.1 is the first source. Equipment
  (armor) and Home Base upgrades could add more.
- **Parked ideas:** Mental healing by resting in light, Strain pips, Stand Your Ground.
