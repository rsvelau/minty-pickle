# The Tactical Operations Center (TOC)

Designer's rules (2026-12-05). **Status (2026-12-06): the core is built** (`src/game/toc.js`): members and grades, the
New game picker, the always-on stats (Fighting, Speed, Marksmanship, Alchemy, Engineering) and the active skills
(Ping, Sanctify, Pillar of Light, Arcane: `src/game/tocSkills.js`, the 🛰 TOC button in play). Still to build: the
bots' use of them, then balance.

## What it is
- The TOC is a unit of **0 to 3 characters from your roster**. They don't go out on the hunt: they sit in the
  team's **starting van** (the Start space) for the whole game.
- Their stats give **broad benefits to the investigators who are out on the hunt**.
- A stat starts giving a benefit at **grade B**. From B to **SS** the benefit grows **stronger or wider in scope**.
  E, D and C do nothing.
- **Only the highest grade in each stat counts.** Two TOC members with the same stat don't stack and don't add
  anything. Across the 8 stats (Fighting, Marksmanship, Arcane, Alchemy, Engineering, Sleuthing, Speed, Faith),
  the TOC is a single row of grades, and each grade is the best any member has in that stat.
- One of three places synergies will feed into later (the field, the TOC, Home Base). See "Parked: synergies" in
  `docs/BACKLOG.md`.

## What follows from the rules (worth keeping in mind)
- **Specialists beat all-rounders.** Each member is worth only the stats where they top the others, so the best
  TOC is up to three people whose peaks are in *different* stats. A second high-Fighting member is wasted.
- **A full TOC covers about 3 to 6 stats.** A survivor rarely has more than one or two stats at B or better.
- **Sending someone to the TOC is a trade-off.** Your strongest character is either hunting or helping from the
  van, never both. The TOC is where a high-grade specialist who would be weak in the field (for example all
  Engineering and Sleuthing) earns their place.
- **Zero members is the starting point.** A new campaign has no TOC, so no current balance number changes.

## Decided (designer, 2026-12-05)
1. **Who can sit in the TOC:** hurt characters can; Demoralized (and fallen) characters can't. **A hurt character
   doesn't heal while in the TOC.**
2. **A TOC seat counts as playing**, not sitting out. (The sitting-out rule will change: Home Base gets an
   **Apothecary** where characters heal over time. Until it exists, the current rule stays.)
3. **The van is safe.** The monster can't reach it; TOC members can't be hurt or killed.
4. **Rewards:** they belong to the account (the purse, survivors joining), so the TOC shares them with the hunters.
5. **(Superseded 2026-12-09 by Home Base: seats come from the Mechanic Shop, up to 4, no rank gate.)** **Unlocking and capacity:** at **roster rank D** there is no TOC. Roster rank is the rank of the top 4
   characters on the whole roster, so a new campaign (the four starters, all D) has none. As the roster rank
   rises, the player **spends Obols at Home Base to upgrade the TOC's capacity** (more seats, up to 3).
   Since the starters are D, the monsters' stars (rated with the starters) are always rated without a TOC.
6. **Online:** the **host** fills the TOC from their own roster.
7. **When a benefit applies varies by benefit**: some are always on, others need conditions or have a cost.
   Each stat's entry below says which.

8. **Roster rank** = the top 4 characters by Power Level, their ratings averaged and rounded as `powerLevel()`
   rounds.
9. **Seats are bought at Home Base's Mechanic Shop**, staffed by engineers (designed with Home Base: which rank
   opens each seat and its price come then).
10. **No reversal:** seats already bought stay if the roster rank later drops.
11. **Demoralized** only ever falls on the characters who were out hunting, never on the TOC.
12. **Online:** the "played" bookkeeping (no healing while seated) applies only to the host, whose roster fills the
    TOC.

## Still open
- **Cooperative rule.** Whatever the TOC knows or does, everyone sees it (bots through `publicState`). Assumed.

## Stat benefits
To be filled in from the designer's ideas. For each stat: what it gives at B, A, S and SS, and whether it's
always on or used actively.

| Stat | B | A | S | SS |
|---|---|---|---|---|
| ✊ Fighting | Defense slots: 1, 2 in light | 2 | 2, 3 in light | 3 |
| ◎ Marksmanship | Projectile reloads one pip easier | + range +1 | + quick reload on 5-6 | range +2 |
| ✶ Arcane | 1 Black Dice marker known at the start | + the team picks where Care Packages land | 2 known | all known; + a Care Package at midnight |
| ⚗ Alchemy | Recipes a step cheaper (the table below) | 2 steps; the Equipment recipe's card +1 | 3 steps, +1 | 4 steps, +2 |
| ⚙ Engineering | Half the Scouting and Care Package cards are +1 | All +1 | Half +1, half +2 | All +2 |
| 🔍 Sleuthing | Ping: radius 3, once every 5 turns | radius 3, every 3 | radius 6, every 3 | radius 6, every 2 |
| ➶ Speed | Scouting and Care Packages offer players + 1 cards; survivors run for the van from 4 spaces | players + 2; 5 | players + 3; 6 | players + 4; 7 |
| ✝ Faith | Sanctify 1 a game; Pillar of Light 1 a game | 2; 2 | 3; 3 | 4; 4 |

### ⚙ Engineering: better equipment (designer, 2026-12-05)
- **Equipment quality** (a new mechanic): any Equipment card can carry **+1** or **+2** after its name ("Hunting
  Rifle +2"). When its holder uses it, every skill on that card plays **as if the holder's grade in that skill's stat
  were 1 or 2 grades higher**.
- The TOC's Engineering grade sets the quality of the cards offered at **Scouting** (players + the Speed bonus) and in the
  **Care Packages** after midnight (players + the Speed bonus): B half +1, A all +1, S half +1 and half +2, SS all +2.
- Always on: no condition, no cost.
- Decided (designer, 2026-12-05):
  1. **"A grade higher" moves every grade rule on that skill**: the badged number, the bend above B, Legendary
     minimum grades (Pyre's Faith A), spells backfiring below Arcane B, the Engineering Range/Potency ladder,
     Rites costing half below B.
  2. **Past SS** the badged modifier keeps climbing (+4, +5); the other grade rules stop at SS.
  3. **Skills with no stat badge get a unique upgrade at +1 and +2** (e.g. Medical Kit +2: Dress Wound heals every
     injury, not just Physical). Each of the 66 unbadged skills needs its own +1 and +2 line: to be written.
  4. **"Half" rounds up** (toward the better quality). The number of Scouting cards offered will be the TOC's Speed
     benefit.
  5. **Only Scouting and Care Packages** deal quality. Equipment Obols and Events stay plain; the TOC's Alchemy
     benefit will bring quality to Alchemy.
  6. Choosing at Scouting (the first picks taking the +1 cards) is intended.
  7. Exact-value requirements: accepted as they come.

### ➶ Speed: more to choose from, a longer run home (designer, 2026-12-05)
- **Cards to choose from** at Scouting and in each Care Package (revised 2026-12-05): **the number of players, plus 1
  for every grade from B up** of the TOC's Speed: no TOC or E to C + 0, B + 1, A + 2, S + 3, SS + 4.
- **Survivors' run to the van**: they break away and run for it from 3 spaces at E to C (and with no TOC), B 4, A 5,
  S 6, SS 7.
- Always on.
- Decided (designer, 2026-12-05):
  1. **Scouting** offers **players + the Speed bonus** cards (0 to 4); each player still takes one, so with no TOC
     the last to choose takes what's left (today players + 1).
  2. **Care Packages** hold **players + the Speed bonus** cards too (today 5: a crate for 4 players with no TOC holds
     4).
  3. **The lower baseline is the new normal**: no TOC (or its Speed E to C) means Scouting of players + 0, crates of
     players + 0 and a run of 3 (today players + 1, 5 and 5). Balance tests wait until the TOC and Home Base are designed; the stars are re-rated then.
  4. **Everything else that moves the run stacks** on the Speed number: the Searchlight (Global, today 10 in place
     of 5: taken as +5) and an escort with Speed A or better (+2). Assumed: the Police Cruiser (a second van) uses
     the same run as the van.
  5. With Engineering: "half" of an odd number rounds up to the better quality.

### ⚗ Alchemy: cheaper recipes (designer, 2026-12-05)
- **Obolcraft is renamed Alchemy** everywhere in the game (done). Obols keep their name. **The Resonant die recipe is
  gone** (done).
- Recipes get **high baseline costs**; the TOC's Alchemy grade discounts them, one step a grade from B (B 1, A 2,
  S 3, SS 4 steps), **never below 1 Obol**.
- Built 2026-12-26 (docs/ALCHEMY.md: the brews): a character uses the brews they know, or the Apothecary's staff teach, up to their own Alchemy grade (costs always the baseline,
  only the TOC discounts).
- **A step**, for recipes with coloured Obols: the last Obol in the cost, if coloured, becomes a black (any colour);
  if it's already black, it goes. The heals follow the designer's own ladder (below).
- Decided (designer, 2026-12-05). **Baselines are in the game** (obolcraft.js RECIPES); the TOC's ladder is data
  (`TOC_COSTS`, `tocCost`), wired in when the TOC is built:

| Recipe | No TOC, E to C | B | A | S | SS |
|---|---|---|---|---|---|
| Heal Physical | R R R B | R R B | R R | R B | R |
| Resurrect | Y R Bl G Y B | Y R Bl G Y | Y R Bl G B | Y R Bl G | Y R Bl B |
| Draw an Equipment card | B B B B | B B B | B B B, card +1 | B B, card +1 | B B, card +2 |

(R red Attack, Bl blue Event, G green Equipment, Y yellow Evidence, B black: any colour. Mental and Spiritual heals:
the same in blue and green. The Equipment recipe's quality is Engineering's +1/+2.)
- Yellow is in the Resurrect recipe only, for now: a new yellow recipe will replace the Resonant die.
- **Numb** (quirk) pays one Obol more for a heal, on top of the discount (assumed).

### 🔍 Sleuthing, part one: Ping (designer, 2026-12-05; part two to come)
- A new **Ping** skill any player can use, **anywhere on the map, at any time**: it reveals **every point of interest
  within 3 spaces** of where it's dropped.
- The TOC's Sleuthing: below B no Ping; **B** radius 3, once every 5 turns; **A** once every 3 turns; **S** the radius
  doubles (6); **SS** once every 2 turns. The **team shares** the one Ping.
- A **disguised monster** inside the radius is revealed; **illusory clones** inside it disappear (the Lesser Rakshasa).
- Decided (designer, 2026-12-05):
  1. **Points of interest** = the markers that hide until seen (sight.js); a Ping makes them known to the whole team,
     walls or not.
  2. **The radius** counts like the game's ranges (diagonals count): a 7 × 7 square at 3, 13 × 13 at 6.
  3. **Anywhere, no line of sight needed. A free action on the user's own turn**, like any other skill; never on
     someone else's turn. **Online, only the host** can Ping (the host's roster fills the TOC).
  4. **"Turns" are rounds**, counted from the last Ping. **It starts the game recharging**, as if just used (first
     Ping on round 6 at B, 4 at A and S, 3 at SS).
  5. **A disguise** (the Lesser Rakshasa's Deceptive Strike) **breaks until the monster puts it back with an action**;
     **clones** vanish **until an action brings them back** (its Illusory Allies on a 6), as when hit.
  6. **Nothing else** hidden is revealed (not a monster in Fog, a hidden incorporeal monster, or survivors left behind).
  7. A Ping that makes **both** clones vanish **stuns the Rakshasa for a turn**, as when both are hit.
- Sleuthing's second part: none for now (the designer: Ping is strong enough).

### ✊ Fighting: Defense slots (designer, 2026-12-05)
Defense slots are redone around the TOC's Fighting (today: 1, +1 when the turn starts in light):

| TOC's Fighting | Defense slots | In light |
|---|---|---|
| No TOC, E to C | 1 | 1 |
| B | 1 | 2 |
| A | 2 | 2 |
| S | 2 | 3 |
| SS | 3 | 3 |

- Decided (designer, 2026-12-05):
  1. **Every hunter** gets the TOC's slots (it serves the whole team), whatever their own Fighting.
  2. **No TOC means no light slot**: the new normal (re-rated with the rest after Home Base).
  3. **Only Defense changes**; light still gives its Movement slot as today.
  4. **What takes slots away still does**, after this: Paranoid (−1), a Terrified teammate nearby (−1), Hot-Headed (1
     at most), Reckless (none), Death's Door (one die a turn).
  > **Superseded (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md):** Fighting now gives flat Defense (B 1, A 2,
  > S 3, SS 4) to every hunter, no slots; light gives +2 Defense with a die slotted; Night Eyes is dark +1, lit no change.
  5. **Night Eyes** (quirk) is reworked (designer's pick, 2026-12-05): "Starting your turn in the dark, your Defense
     dice count 1 higher (6 at most); starting it lit, 1 lower." Its Power is recalibrated after the re-rating.

### ◎ Marksmanship: easier reloads, longer range (designer, 2026-12-05: the proposal below, accepted)
Today: a Reload is one die [4+] (some cards print their own: Rip and Stop the Clock [6], Heave and Smash [4+]); a 6
is a quick reload (fire again at once). Ranges: Close 1 space, Mid up to 2, Long 3 or more (a Long skill can't fire
at 2 or closer). Alternating the two halves a grade at a time, as Fighting and Ping do:

| TOC's Marksmanship | Reloads | Projectile range |
|---|---|---|
| No TOC, E to C | as today | as today |
| B | one pip easier ([4+] → [3+], [6] → [5+]) | as today |
| A | one pip easier | +1: Mid reaches 3; Long fires from 2; Close shots reach 2 |
| S | one pip easier; quick reload on a 5 or 6 | +1 |
| SS | one pip easier; quick reload on a 5 or 6 | +2: Mid reaches 4; Long fires from 1; Close shots reach 3 |

- **Projectile**: a damage skill with the Marksmanship badge fired or thrown: every shot (guns, crossbows, bows, the
  Harpoon Gun, the Flare Gun's Direct Impact, **the shotguns' Close shots**), Javelin, Hurl, Sling, Splash. Not the
  Close stabs (Pierce).
- **Reloads** (decided): a projectile's Reload, and the Reload of a non-damage skill **on a projectile weapon** (the
  Flare Gun's Illuminate and Signal). Not the heavy melee weapons' (Heave, Rip, Smash).
- **Range** (decided): only the projectile's own reach changes; nothing else that reads Close or Mid (Lunge, team
  effects within Mid) moves.
- To check when building: the Brine-Filled Super Soaker's Brine Jet counts as a projectile (a jet, Marksmanship);
  the Silvered Pocket Watch's Stop the Clock doesn't (not a projectile weapon).

### ✶ Arcane: Black Dice markers known, Care Packages steered (designer, 2026-12-06: the proposal below, accepted)
The designer's frame: two effects, one on the Care Packages after midnight, one on how many Black Dice markers are
known from the start. Today: Black Dice markers (3 on Hawthorn Bend) hide until seen; attuning one gives every
player a black die more. A Care Package opens over a random Investigation marker at turns 6, 12 and 18 after
midnight. Alternating, as the other ladders do:

| TOC's Arcane | Black Dice markers known at the start | Care Packages |
|---|---|---|
| No TOC, E to C | none | as today |
| B | 1 (the nearest to the van) | as today |
| A | 1 | **the team picks the Investigation marker** each one opens over |
| S | 2 | picks |
| SS | all | picks; **one more at midnight** (turns 0, 6, 12, 18) |

### ✝ Faith: Sanctify and Pillar of Light (designer, 2026-12-06)
- **Sanctify** (new skill): makes an Investigation space safe from what drawing an Attack Obol there does. Uses a
  game: B 1, A 2, S 3, SS 4.
- **Pillar of Light** (after midnight only): placed on any space with no monster on it; **monsters can't cross it for
  3 turns**. Uses a game: B 1, A 2, S 3, SS 4.
- Decided (designer, 2026-12-06):
  1. **Sanctify is placed beforehand**, on a space no one has investigated yet; it stays safe until investigated.
     It is offered **in the "Investigate?" prompt** too (sanctify, then investigate).
  2. **Sanctify goes on any revealed Investigation space** on the map (known to the team), no sight needed.
  3. **Both work like Ping** (a free action on the user's own turn, the uses shared by the team), but **online any
     player can use them** on their own turn (Ping: the host only).
  4. **The Pillar works like a Salt Circle**: no monster can enter or cross its space.
  5. **The Pillar lights its space** (light for the Defense slots at B and S, and for Night Eyes).
  6. **It lasts the monster's next 3 turns.** Investigators can stand on it, and while they do **a monster's Close
     Physical attack can't hurt them**: a monster that tries is **stunned** and takes a **Holy ("blessed") weakness
     hit**.
  7. **Sanctify**: the Attack Obol drawn there is still collected; only its attack doesn't happen (as Distant Gunshots).
  8. **The Pillar's stun hits any monster**; the **weakness hit** only one weak to Holy.
  9. **Only Close Physical attacks** are stopped in the Pillar (Mental, Spiritual, Area, Global, Mid and Long still
     land).

## Gaps, settled (designer, 2026-12-06)
1. **Online, Arcane's Care Package pick** is made by the player whose turn it is when the crate is due.
2. **The TOC members' Luck** doesn't touch the hunters' game.
3. **Quirks for the TOC**: new ones will be designed that apply to the TOC specifically (today's don't act from the
   van).
4. **A member at Death's Door counts a grade lower in every stat.**
5. **Synergies**: some will apply to the TOC specifically (designed later).
6. The van as a place to come back to: not for now.
7. Balance comes after the tests.
8. **Bots** use everything the TOC gives, as well as they can, without cheating (only `publicState`).
9. **The Engineering upgrades** for skills with no stat badge: drafted in docs/EQUIPMENT_QUALITY.md for review.

Build order (designer, 2026-12-06): the TOC itself and its always-on stats; the active skills (Ping, Sanctify, the
Pillar, Arcane); the bots; then balance; then Home Base (account and character progression and healing, not the
night itself).

## As built (2026-12-06)
- `state.toc = { members, injuries, grades }` (`src/game/toc.js setupToc`), the members' characters in
  `state.characters`; public. A game's setup takes `toc: [id | { character, injuries }]`; tests and the playtest tools
  use `tocGrades` (a stand-in TOC with no members: `TOC_GRADE=B`, `TOC_STAT=speed:A` in `tools/playtest.mjs`).
- **Seats (built 2026-12-09, docs/HOME_BASE.md):** bought at Home Base's Mechanic Shop, min(engineers staffed, B 1 / A 2 / S 3 / SS 4 by their average), kept for good; `TOC_MAX` is 4. Decisions 5 and 9's roster-rank gate is removed.
- **The account:** a seat counts as playing (no rest, no healing) and is never Demoralized, hurt or killed
  (`roster.js settleGame seated`). Online: not wired yet (online is on the back burner).
- **Night Eyes** reworked as decided; the van, the strip and the log show the TOC.
- Equipment quality: `item.quality`; `equipmentPlay.js skillGrade` raises every grade rule on the card (the badge,
  minimum grades, backfire, Engineering's ladder, the Rites, the Sniper Shots' bracket); past SS the badge climbs.
  Skills with no badge: their upgrades wait on docs/EQUIPMENT_QUALITY.md.
- Active skills (`tocSkills.js`): actions `ping`, `sanctify`, `pillar` (free, on your own turn) and `crateSpot` (the
  Care Package's landing, asked of the player whose turn it is; nothing else can happen until it's chosen). A
  sanctified space stays sanctified until an Attack Obol is drawn there. The Pillar is a Salt Circle entry with
  `pillar: true`; its block counts a monster's Physical, non-area attack from within 1 space as Close. A skipped
  midnight still brings Arcane SS's crate.
- Marksmanship: `isProjectile` (Marksmanship damage, fired or thrown: not Close without a reload), `reloadFor`, the
  reach in `targetsFor`.

## When it's built (the sketch, kept)
- Data: `state.toc` = the members' character ids (the game's own copies go in `state.characters`, like the team's),
  plus a derived `tocGrades` (the best grade per stat), kept in `publicState`.
- Rules in `src/game/toc.js`; the picker on the New game screen (from the same roster, never someone who is also
  hunting); the van shows who is inside.
- Balance: a `TOC_GRADE` / `TOC` option for `tools/playtest.mjs` and `tools/balance.mjs`, and bots that use what
  the TOC gives.
