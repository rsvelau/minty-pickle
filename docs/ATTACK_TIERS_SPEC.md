# Attack Tiers and Monster Families (spec)

Designer: rsvelau, 2026-12-10. For the implementer. Read `CLAUDE.md` and the README's "The mystery" section first.

## 1. Why

The Attack card (Physical / Mental / Spiritual) is the least useful piece of evidence: every investigator meets it within a few
Obols, and a type narrows little. This change makes Attack Obols carry **difficulty information**, and makes the monster
**variants** (the three-monster families) indistinguishable by every other piece of evidence, so the Attack Obols are how
the team tells a Malformed Werewolf from a Werewolf from a Prime Werewolf.

It must stay a **speed bump and a bit of bad luck**. Summoned minions must never hog the players' attention (see §6).

## 2. Attack tiers

An Attack Obol is still an **Attack Obol**: still red, still `'attack'` for Alchemy, Hand over, Town in Panic, the TOC and
the bots' colour logic. What is new is its **tier**, drawn from the secret monster's stars. Four tiers:

| Tier | Damage | Summons |
|---|---|---|
| **Sluggish Attack** | weaker: `max(0, 1d6 − 2)` | nothing |
| **Normal Attack** | `1d6`, exactly today's Attack Obol | nothing |
| **Savage Attack** | `1d6` | one low raider (★1 raider pool) |
| **Devastating Attack** | `1d6` | one higher raider (★3–4 raider pool) |

(The Normal Attack is today's behaviour untouched. Damage always resolves first, then the summon. Town in Panic's +1 applies
to all four tiers.)

### 2.1 The bag

The Obol bag still holds 7 Attack Obols by default (Equipment, Event and Evidence stay 7 each). The Attack Obols are split by
the **secret monster's stars** (`MONSTER_BY_ID[mystery.monster].stars`; "Any" difficulty and a picked monster both use the
real monster). Put the table in one place, e.g. `ATTACK_BAGS` in a new `src/game/attackTiers.js`:

| Hunt | Sluggish | Normal | Savage | Devastating |
|---|---|---|---|---|
| ★1 | 5 | 2 | 0 | 0 |
| ★2 | 3 | 4 | 0 | 0 |
| ★3 | 0 | 7 | 0 | 0 |
| ★4 | 0 | 6 | **1** | 0 |
| ★5 | 0 | 4 | **3** | 0 |
| ☠ (1 skull) | 0 | 3 | 3 | **1** |
| ☠☠ (future) | 0 | 0 | 2 | 5 |
| ☠☠☠ (future) | 0 | 0 | 0 | 7 |

Hard caps (designer): Savage ≤ 1 at ★4 and ≤ 3 at ★5; Devastating ≤ 1 at ☠. Sluggish appears only at ★1–2. The ☠ row (3
Normal, 3 Savage, 1 Devastating) is the implementer's proposal for the one live skull and may be tuned later; ☠☠ and ☠☠☠
are placeholders for monsters that do not exist yet (no card has `stars` 7 or 8; keep the rows so adding one is data-only).
The ★1–★5 and skull numbers are starting values: the designer will rebalance later.

**Game settings** let the player set the number of each Obol. Treat `config.obols.attack` as the **total** number of Attack
Obols and split it with the table's shares (largest remainder), never exceeding the hard caps (overflow becomes Normal).
At the default 7 the split is exactly the table.

**There is no cap on summoned raiders.** The bag is the cap: at most 3 Savage (★5) or 3 Savage + 1 Devastating (☠) exist.

**Build order matters.** `newGame` (`rules.js`, near line 301) builds `state.bag` *before* `setupMystery` picks the monster
(near line 331). The tiers must be assigned after the monster is chosen.

**Draw order.** Draws are from a seeded RNG kept in the state; keep it deterministic (replays, `REPLAY=1`). Seeds in existing
tests will draw differently, so expect to update expected outcomes.

**The bag is secret now.** `publicState` (`mystery.js`) does not strip `state.bag`, but its contents would reveal the
difficulty. Make the public bag expose only counts per colour (the UI's "N left in the bag"), never tiers. Also keep the tier
out of anything a phone or the net layer sees until the Obol is resolved. In the Sleuthing A+ "draw several, keep one" picker,
show only the colour, as today; the tier is learned when an Attack Obol resolves.

**Saves.** A save made before this change has plain `'attack'` entries: treat them as Normal and keep playing.

## 3. Evidence: the Attack card and the Casebook

- The Attack card keeps its damage type (P / M / S), flipped by the first Attack Obol as today. A card is a type plus a tier
  when it resolves: "Savage Attack (Physical)".
- The Casebook's Attack slot still counts as one of the five pieces of evidence for "all the evidence is in". Beside it, add an
  **Attacks seen** line showing which tiers have resolved (Sluggish, Normal, Savage, Devastating), so a later Savage or
  Devastating still adds information after the card has flipped. Store the set on `state.mystery` (e.g. `m.tiersSeen`).
- **Narrowing.** Extend `matchesEvidence(card, found)` (`mystery.js`): a monster still fits only if its star row in §2.1 contains
  **every tier seen**. So Sluggish means ★1–2, Devastating means a skull, Normal fits every star row (★1–5 and ☠), Savage means ★4 and up,
  and so on. The type match stays as today. The Field Guide and Casebook ("how many monsters still fit") use it automatically.
- **Identification.** `identify` (`mystery.js`) currently names the monster as soon as the evidence points to one. It must now name it
  only when exactly one monster fits. When a family still has several fits, the team deduces from the Attacks seen, or uses the
  once-per-game naming (`nameMonster`), or learns at midnight. Do not break initiative: a correct name still earns it.
- **Sleuthing S / SS** "rule out suspects" and the Ranting Prophet keep working on the narrowed list (never the real monster).

## 4. Monster families

Add `family: 'werewolf' | 'barghest' | 'redcap'` to the cards in `src/game/cards/monsters.js`. **Every member of a family has the
same evidence as the family's original**; only the Attack tier differs.

| Family | Evidence (the original's) | Members | Rewritten to match |
|---|---|---|---|
| werewolf | `P`, CM MW SH, lair **TS** | Werewolf ★4, Malformed Werewolf ★1, Prime Werewolf ☠ | Malformed: observations OT to MW. Prime: lair HC to TS. |
| barghest | `M`, CS DT SH, lair **UD** | Barghest ★1, Pack of Barghests ★3, Alpha Pack ☠ | Pack: lair HC to UD. Alpha: lair UG to UD. |
| redcap | `P`, FW PB MW, lair **BR** | Redcap ★3, Goblin ★1, Red Monarch ☠ | Goblin: observations SD to MW. Monarch: lair UR to BR. |

Fallout to handle:

- The Prime Werewolf's text ("the Werewolf's evidence but for the lair") and the README lines about Prime, Alpha and Monarch
  lairs, plus the card comments, are now wrong: update them.
- A lair decides where the monster rises and which building/site the map needs. `monsterAvailability`, `core/sites.js` and
  `core/buildings.js` map lairs to sites, so check the three monsters still spawn and the map-availability check still passes.
  Existing tests (`barghestPack`, `primeWerewolf`, `redcapFamily`, `malformedWerewolf`) will need updating.
- Add a test that every member of a family has identical `evidence` (`attack`, `observations`, `lair`).
- `Field Guide` entries for a family now share all evidence; the guide narrows to the family, then the Attacks seen narrow the
  variant. Make sure the UI doesn't look broken when several entries have the same evidence.
- Monsters outside the three families (Hellhounds, Skinwalker, Wendigo, etc.) keep their unique evidence and are told apart as before.

## 5. Summoning (Savage and Devastating)

When a Savage or Devastating Attack Obol resolves (the damage first), a raider appears **on the same cell** as the investigator.

- **Pools.** Savage draws from the ★1 raiders (`raider: true` in `monsters.js`: Malformed Werewolf, Goblin, Shade, plus new
  ones below). Devastating draws from the ★3–4 raiders (Skinwalker, Ushi-Oni, Redcap, Werewolf, Wendigo, plus new ones).
- **Matching.** Choose within the pool, in order:
  1. **The monster's own family variant**, if the pool has one (a Werewolf-family hunt: Malformed Werewolf for Savage, Werewolf for
     Devastating; Redcap family: Goblin / Redcap).
  2. else a raider whose **Attack type matches** the secret monster's Attack type;
  3. else a random raider from the pool (seeded RNG).
- **Coverage gap: new raiders.** Raider attack types today: ★1 has P (Malformed Werewolf, Goblin) and S (Shade) but **no Mental**;
  ★3–4 has P, M (Wendigo) and S (Skinwalker). Add at least **one ★1 Mental raider** (a Barghest-family minion fits and also gives
  the barghest family a variant match). A ★3 Barghest-family raider is optional. Each new raider needs a card
  (`raider: true`, plain kill, no objective or gimmick), its text in `monsterText.js`, a procedural figure in
  `render/monsterModels.js`, and a test. They also join the Incursion raider pool (`home/incursion.js` filters on `raider`), so check
  `tools/incursion.mjs` still runs. Name them yourself and report the names.
- **Behaviour.** They are revealed (not secret), hunt the team **immediately**, even before midnight, and act in the monster phase
  like any monster. They are minions: **they must die**, like the Prime's summoned wolves (`primeWerewolf.js`, win condition in
  `equipmentPlay.js`). The team cannot win while one lives. They don't count toward the objective, and they don't rise or move
  the hidden monster. If the real monster is already dead, nothing summons.
- If the cell is somehow unusable, use the nearest free walkable cell. Sharing a cell with the investigator is fine (Close range).
- **Leak (accepted by default).** A variant-matched raider hints at the family (a Goblin means the redcap family). Don't use it to
  narrow the Casebook; it is just a clue the players may notice. Say so in the final report.

## 6. Keep it a speed bump (important)

- Minions use the plain-kill raider cards only; never give a summoned raider an objective, a gimmick or a summon of its own.
- Their turns must be **cheap on attention**: group the summoned raiders' moves into one short beat per round, keep log lines
  to one per raider, no long camera pans or reveal cards for them. Bots should simply fight them.
- Spawn at most as many as the bag allows (no extra cap; the table already limits it).
- If a playtest shows the bag still produces long minion fights, tune the §2.1 table first (it is the lever), then raider HP.

## 7. Art and names

- Sluggish, Normal, Savage and Devastating each get their **own Obol art and name** (all still in the red Attack family, escalating
  from dull to blazing), shown in the Obol reveal, the team strip, the Casebook's Attacks seen, the Alchemy tab, and the
  Field Guide if it lists tiers. Add a one-line description of each tier to the README and the in-game help.
- The Obol reveal says the tier by name ("Savage Attack! A Goblin rises beside you.").
- The Normal Attack's art can stay close to today's red Attack Obol.

## 8. Other rules touched (defaults)

- **Alchemy / Hand over:** an Attack Obol of any tier is just a red Obol. The tier is not kept after it resolves.
- **Bots** (`bot.js`, `botWatch.js`): they have no knowledge of the secret tiers, only what the Casebook shows. Attack Obols stay a "bad draw".
  The bots must be able to attack a summoned raider and must not treat it as the secret monster.
- **Sleuthing A and up** keep-best logic is unchanged (the colours it sees are the same).
- **Events** that mention Attack Obols (`eventPlay.js`, `events.js`) keep working: Town in Panic's +1 applies to all four tiers.
- Check `tools/playtest.mjs` logs show the tier (`TRACE=1`).

## 9. Tests

New `tests/attackTiers.test.js` (node:test), and fix the existing ones:

- The bag split per star row is exactly §2.1 at 7 Attack Obols and honours the hard caps at other totals.
- Sluggish damage is `max(0, 1d6 − 2)`; Normal is unchanged from today; Savage and Devastating summon exactly one raider on the cell.
- Pool, matching order (family variant, then type, then random) and the new ★1 Mental raider.
- A summoned raider blocks the win until dead; nothing summons once the real monster is dead.
- `matchesEvidence` with tiers seen; `identify` only names a monster when one fits; naming still grants initiative.
- Family evidence is identical across members; publicState hides the bag's tiers; an old save loads with plain Attacks as Normal.
- Replays (`REPLAY=1`) still verify.

## 10. Balance (later, not in this task)

The designer will rebalance later. In this task only run `npm test`, and one quick `BOT=expert node tools/playtest.mjs 10 <ids> 4` per family at
`TEAM_GRADE=B` as a smoke test that games finish without errors and summons happen. Do **not** rewrite `docs/BALANCE.md`. In the report list the levers: the
§2.1 table, raider pools, raider HP. A balance run on the three families and the skull monsters is the follow-up.

## 11. Report back

What was built; the ★ table as implemented (especially the ☠ row, which was a proposal); the new raiders' names; the lair and
observation changes per family; any deviation from this spec; and which tests changed because seeds or lairs moved.
