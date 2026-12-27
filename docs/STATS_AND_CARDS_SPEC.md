# Spec: character stats in play, and the equipment card rewrite

**For:** Claude Code, working in `rsvelau/minty-pickle` (Midnight Shift).
**From:** the designer (Ryan). Read all of it before starting; build in the phases at the end, one commit per phase, tests green at each step.
**Visual reference:** the Design canvas "Midnight Shift card redesign" (printed cards, Monica's mat, the in-app breakdown screen). Where it and this spec differ, this spec wins.

---

## 1. Why

Character stats (`src/game/cards/characters.js`: 7 stats graded E…SS) are shown in Extras → Characters but nothing in the rules reads them. Expert bots clear most monsters too easily, and the game as it plays today represents **strong** investigators. So:

- **Grade B = the game exactly as it plays today.**
- Below B you **hit just as often** but your effects are **smaller**.
- Above B you **hit slightly more often** and your effects are **larger**.
- The four current investigators (all C to E) will therefore play weaker than today. That is intended.

## 2. The one rule players learn

> **A stat badge after a number means your stat changes that number. Add your modifier once for every badge. A number with no badge is the same for everyone. A badged number never drops below 1.**

Where a stat changes a *rule* rather than a card number (Speed, Sleuthing, Engineering below), the **character mat** prints that effect in the stat's box, at the character's grade. Nothing changes a number without either a badge on the card or a line on the mat.

### Grade → modifier

| Grade | E | D | C | B | A | S | SS |
|---|---|---|---|---|---|---|---|
| Modifier | −3 | −2 | −1 | 0 | +1 | +2 | +3 |

Add to `characters.js`:
```js
export const GRADE_MOD = { E: -3, D: -2, C: -1, B: 0, A: 1, S: 2, SS: 3 };
export const statMod = (character, statId) => character ? GRADE_MOD[character.stats[statId]] ?? 0 : 0;
```
A player with no character (old saves, `stats` switched off) counts as **B in everything**, which is today's game.

### Badged number

```
final = max(1, printed + modifier × badges)
```
- `printed` for a `'die'` damage skill is the die's value; for `'sum'` the dice total.
- Order with the other modifiers already in `equipmentPlay.js`: **stat first**, then `bonusNext` (Stock Strike), then doubling (Bless, Mindsets), then toughness. Example: Monica (Marksmanship D) blessed, Pierce: max(1, 5 − 2) = 3, doubled = 6, then toughness.

### How many badges a number gets

`badges = max(1, round(printed / 6))` for fixed numbers; always 1 for `'die'` and `'sum'`. That is already worked out per ability in the table in section 5, so the data is explicit; use the formula only for future cards.

## 3. Hit bonus above B (the "bend")

Above B the character can move dice by 1 pip (up or down) **only for checking a requirement**; the die keeps its real value for damage (`'die'` / `'sum'`) and everything else.

| Grade in the skill's stat | Bend |
|---|---|
| A | 1 pip on one die, once per turn |
| S | 1 pip on one die, once per skill use |
| SS | 1 pip on every die in the skill |

- The stat is the skill's badge stat (section 5). A skill with no badge gets no bend.
- No tokens and no special icons (designer's decision). The game applies bends automatically when it checks a requirement: extend `checkRequirement(req, values, { targetDie, bend })` where `bend = { dice: n }` lets up to `n` dice be treated as ±1 pip; try the combinations (at most 3 dice, so it's small). Spend the once-per-turn A bend only when it was needed.
- The dice tray shows a bent die with a small arrow and the value it counted as.
- Behind a config switch `statBend` (default **on**) so playtests can compare.
- **Open decision (leave a TODO, don't decide):** on exact-value requirements ([6], [12], [4, 6], [1, 2]) one bend roughly doubles the hit chance. If playtests show it, the designer may exclude exact-value requirements.

## 4. Each stat

| Stat | On cards (badges) | On the mat (rules) |
|---|---|---|
| ✊ Fighting | Strength and melee damage: Bludgeon, Chop, Smite, Shatter, Choke, Gaffe, Stock Strike | — |
| ◎ Marksmanship | Firearms, crossbows, thrown weapons and precision stabs: Pierce, all shots, Javelin, Direct Impact | — |
| ✶ Arcane | Numeric spell effects: Bind | — |
| ⚗ Alchemy | Molotov's Immolate damage; how many monster turns a Salt Circle lasts | — |
| ⚙ Engineering | A chained door's health (Lock) | Below B, doors you Nail Shut give way after 3 / 2 / 1 monster turns (C / D / E). B and above: until breached, as today |
| 🔍 Sleuthing | — | **Sight:** below B you only reveal markers up to 8 / 5 / 3 spaces away along the line of sight (C / D / E); B and above, as far as the board goes (today). **Investigate:** A draws 2 Obols and keeps 1; S draws 3 keeps 1; SS draws 3 keeps 2. **Evidence:** at E the Evidence card that flips is random instead of chosen; S peeks at 1 face-down card before choosing, SS at 2 |
| ➶ Speed | Close Gap's extra movement | **Movement:** add the modifier to the turn's total steps (after Drink's doubling and Close Gap), but never fewer steps than Movement dice slotted |

Notes for building:
- Sight is in `src/game/sight.js` (team knowledge: what one investigator sees, the team knows). The range cap applies to what **that** investigator reveals.
- Investigate / Obol draw is in `rules.js`; Evidence choice in `mystery.js`. Peeked cards are private to that player (`publicState()` must not leak them to other seats).
- Nail Shut is in `doors.js` / `equipmentPlay.js` (`door: 'block'`). Store the round it was placed and who placed it; the door reverts after the monster turns run out. Event-blocked doors are unaffected.
- Salt Circle: `state.saltCircles` entries get an `until` round instead of the fixed one-turn check.
- Lock: `fx.hp` (12 today) becomes the badged number.

## 5. Card rewrite

### 5a. Data

Each ability gains an optional `stat`:
```js
stat: { id: 'marksmanship', n: 3, on: 'dmg' }   // which stat, how many badges, which fx field it scales
```
`on` is one of `'dmg' | 'bonusNext' | 'moveDown' | 'move' | 'hp' | 'saltTurns'`. **One badged number per skill, at most.** Abilities without `stat` never change.

Add a helper `scaledFx(fx, ability, player)` in `equipmentPlay.js` that returns a copy of `fx` with the badged field replaced by its final value (section 2). Use it everywhere `fx` numbers are read: `damageMonster`, the swarm branch, `moveDown`, `move`, `hp`, salt circles. `'die'`/`'sum'` damage is scaled where the dice values are known (`damageMonster` line ~396).

### 5b. Card text

- Rewrite `text` as plain sentences starting with what happens, with `{N}` where the badged number goes (the renderer fills it in, see 6). Keep the old string as `oldText` until the UI is switched, then delete it.
- Requirements stay in `req` (the rules still read them), but **display** them in words with a formatter in `requirements.js`:

| `req` | Shown as (1 die) | Shown as (2+ dice, added) |
|---|---|---|
| `4+` | 4 or more | total 4 or more |
| `4-` / `11-` | 4 or less | total 11 or less |
| `2-3` | 2 or 3 | total 2 to 3 |
| `12` / `6` | exactly 6 | total of exactly 12 |
| `1,2` | 1 or 2 | total 1 or 2 |
| `4, 6` | — | a 4 and a 6 |
| `2, 5+` | — | a 2 and a 5 or more |
| `Any` | any | any |
| `2x Target’s` | twice its die | total twice its die |

- Range, dice count, requirement and limit (Reload / Breaks / Once) show as chips on one line under the skill name; the effect sentence goes below.

### 5c. Every ability

`—` in the Stat column = no badge. `N` = printed number (B value).

| Card | Ability | Stat · badges · field | N | New text |
|---|---|---|---|---|
| Witch Hunter’s Sword | Smite | ✊ Fighting ·1· dmg | die | Deal {N} damage. |
| | Bind | ✶ Arcane ·1· moveDown | 8 | The monster moves {N} fewer spaces this turn. |
| | Bless | — | | A teammate’s attacks deal double damage this turn and ignore toughness. |
| Rock Salt Shotgun | Salt Shot | ◎ Marksmanship ·1· dmg | 6 | Deal {N} damage. Its next attack rolls a 1. |
| | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| Heavy Silver Crucifix | Smite | ✊ ·1· dmg | die | Deal {N} damage. |
| | Seal | — | | Halve the monster’s attack damage this turn, rounding down. |
| Cursebreaker Dagger | Pierce | ◎ ·1· dmg | 5 | Deal {N} damage. |
| | Seal | — | | (as above) |
| | Bind | ✶ ·1· moveDown | 8 | (as above) |
| Dragon’s Breath Shotgun | Incendiary Shot | ◎ ·1· dmg | 6 | Deal {N} damage. Ignores toughness. |
| | Stock Strike | ✊ ·1· bonusNext | 3 | The next attack on the monster this turn deals {N} more damage. |
| | Breach | — | | Destroy a door next to you. It stays an open doorway for good. |
| Cut Spike | Pierce | ◎ ·1· dmg | 5 | Deal {N} damage. |
| | Nail Shut | — (mat rule) | | Nail a door next to you shut. Nobody, monsters included, can get through until it’s breached. |
| Compact Revolver | Controlled Shots | ◎ ·2· dmg | 9 | Deal {N} damage. |
| | Hip Fire | ◎ ·1· dmg | 8 | Deal {N} damage. |
| Hunting Rifle | Sniper Shots | ◎ ·3· dmg | 18 | Deal {N} damage. Ignores toughness. |
| | Center Shots | ◎ ·2· dmg | 10 | Deal {N} damage. |
| Eccentric Crossbow | Piercing Tip | ◎ ·1· dmg | 5 | Deal {N} damage. Ignores toughness. |
| | Flighted Bolt | ◎ ·1· dmg | 6 | Deal {N} damage. |
| Fireman’s Axe | Chop | ✊ ·1· dmg | die | The monster’s toughness drops by 1 this turn. Then deal {N} damage. |
| | Breach | — | | (as above) |
| Flare Gun | Direct Impact | ◎ ·1· dmg | 7 | The monster’s toughness drops by 2 this turn. Then deal {N} damage. |
| | Illuminate | — | | Fire it over a space outdoors within 10: it lights every space within 3 of there, this round and the next. Mid attacks can hit a monster in the light from Long range, if you can see it. |
| Weathered Machete | Chop | ✊ ·1· dmg | die | (as above) |
| Salt Lick | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| | Salt Circle | ⚗ Alchemy ·1· saltTurns | 1 | No monster can enter or cross your space for its next {N} turns. |
| Improvised Spear | Pierce | ◎ ·1· dmg | 5 | Deal {N} damage. |
| | Javelin | ◎ ·2· dmg | 10 | Deal {N} damage. |
| Molotov Cocktail | Immolate | ⚗ ·1· dmg | 3 | The monster’s toughness drops by 3 this turn. Then deal {N} damage. |
| Makeshift Torch | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| | Hold It Back | — | | You light your space and those beside it until your next turn, wherever you go. Each lit space costs a monster 2 more movement to enter. |
| Iron Chain / Heavy Silver Chain | Choke | ✊ ·1· dmg | 3 | The monster can’t move this turn. Deal {N} damage. Ignores toughness. |
| | Lock | ⚙ Engineering ·2· hp | 12 | Chain a door next to you shut. The chain has {N} health. The card stays on the door. |
| Railroad Hammer | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| Baseball Bat | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| | Shatter | ✊ ·2· dmg | 10 | Deal {N} damage. |
| Crowbar | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| | Breach | — | | (as above) |
| Kitchen Knife | Pierce | ◎ ·1· dmg | 5 | Deal {N} damage. |
| Powerful Flashlight | Spotlight | — | | Light a straight line of 6 spaces until your next turn. Attacks on a monster in the beam ignore 1 of its toughness. |
| | Blind | — | | This turn, the monster’s damage dice count as 3 at most. |
| Singing Bowl | Pacifying Song | — | | Turn this die into a 6 and add it to your Mental defense this turn. |
| | Ethereal Tap | — | | You and teammates within Mid range heal 1 Mental tier. |
| Ornamental Crucifix | Invoke | — | | Turn this die into a 6 and add it to your Spiritual defense this turn. |
| | Attach | — | | A Demon’s toughness drops to 0 this turn. |
| Medical Kit | Dress Wound | — | | Heal every Physical tier: yours, or a teammate’s in your space. |
| Compact Boombox | Distract | — | | This turn the monster must spend its movement approaching a space you pick within Mid range. |
| | Rally | — | | You and teammates within Mid range gain 4 Mental defense this turn. |
| Bronze Skull Lantern | Ominous Illumination | — | | You light your space until your next turn, wherever you go. The monster comes for you first, if it can reach you. |
| | Spiritual Backlash | — | | The Spiritual damage you’d take this turn goes to a monster (untyped) or a teammate instead. |
| Mourning Veil | Weeping Barrier | — | | Spiritual damage heals you this turn instead of hurting you. |
| Blessed Scapular | Wrathful Penance | — | | Spiritual damage you’d take this turn hits the monster instead, as Holy damage. |
| | Protective Faith | — | | Turn this die into a 6 and add it to your Spiritual defense this turn. |
| Mala Beads | Fervent Prayer | — | | Turn this die into a 6 and add it to your Spiritual defense this turn. |
| Glowing Salt Lamp | Salt Glow | — | | Light every space within 2 of here, this round and the next. No monster can teleport into or out of the light. |
| | Salt Circle | ⚗ ·1· saltTurns | 1 | No monster can enter or cross your space for its next {N} turns. |
| Purity Seal | Sacrificial Seal | — | | Ignore all damage you take this turn. |
| Calming Tonic | Sip | — | | Heal 1 Mental tier. |
| | Overdose | — | | Your Mental tier goes to 0 and your Physical tier to 1. |
| Marlin Spike | Bludgeon | ✊ ·1· dmg | die | Deal {N} damage. |
| | Pierce | ◎ ·1· dmg | 5 | Deal {N} damage. |
| Log Peavey | Gaffe | ✊ ·1· dmg | 5 | Deal {N} damage. The monster moves 5 fewer spaces this turn. |
| Ice Axe | Chop | ✊ ·1· dmg | die | (as above) |
| | Brace | — | | Nothing can move you this turn. |
| Sacrificial Fetish | Sacrifice | — | | When you or a teammate would die, remove all their injuries instead. |
| Viper Hood | Camouflage | — | | The monster can’t come at you this turn, and you can’t move. |
| Good Luck Charm | Lucky | — | | Choose the value of every die you roll this turn. |
| Worry Stone | Rub | — | | Heal 1 Mental tier. |
| | Toss | — | | Ignore the effects of all your injuries until you’re next damaged. |
| Crystal Talisman | Barrier | — | | Gain 6 defense this turn. |
| | Bind | ✶ ·1· moveDown | 8 | The monster moves {N} fewer spaces this turn. |
| Questionable Stimulant | Drink | — (Speed mat rule applies after doubling) | | Double your movement and ignore Physical injuries this turn. |
| Fencing Shoes | Lunge | — | | Your Close attacks can hit from Mid range. |
| | Close Gap | ➶ Speed ·1· move | 4 | Move {N} extra spaces this turn. |

Check this table against `cards/equipment.js` as you go: if an ability exists in the code that isn't listed, or its current `fx` contradicts the text here, stop and list it for the designer rather than guessing. Rewording must not change what any card does at grade B.

## 6. Interface

1. **Badges.** One icon per stat, in its colour (Fighting red `#b3372b`, Marksmanship blue `#2f6db5`, Arcane purple `#6b4fa8`, Alchemy green `#3d7f4a`, Engineering orange `#a85a1a`, Sleuthing teal `#1d6f75`, Speed gold `#8a6d12`), white stroke icon, drawn after the number, repeated once per badge. Replace the emoji glyphs in `STATS` with these icons in the UI (keep a text label for screen readers).
2. **Card in hand / Skills menu / Use dialog:** show the **final** number for the player holding it, red if lower than printed, green if higher, normal if equal. Tapping the number shows the working, e.g. *"5 printed − 2 (Marksmanship D) = 3"*, *"18 printed − 6 (Marksmanship D × 3) = 12"*, *"your die − 3 (Fighting E), at least 1"*.
3. **Card viewer (no player, e.g. Extras):** show the printed number with its badges.
4. **Character mat** (Team strip, inventory header and the character viewer): each stat as icon, name, grade letter and the modifier as a large number; under Speed, Sleuthing and Engineering, the mat-rule line at that grade (section 4), e.g. *"Sight: 5 spaces"*, *"Moves −2 each turn"*.
5. **Logs and bot receipts** include the working when a stat changed a number: *"Monica: Pierce, 5 − 2 = 3 damage − toughness 1: 2 gets through."*
6. Bend: the dice tray marks a bent die with a small arrow and the value it counted as. No tokens, no lock icon.

## 7. Characters in a game

- `newGame` takes `setup.characters: [id|null per seat]`; each player gets `character: id|null`. `play.js` already sends `names` from the model manifest; send the matching character ids too (manifest id = character id: mikey, dylan, monica, susan).
- New game screen: each seat shows its character with overall grade; the player can change who sits where (a picker over `CHARACTERS`).
- Config `stats: true` (Game settings → Character stats). Off = everyone plays as B (today's game). `tools/playtest.mjs` takes `STATS=0`.
- **Save format:** bump `RULES_VERSION` to 6. Migration 5 → 6: set `character` from the player's name when it matches a character, else `null`; set `config.stats = false` for migrated games so a saved game keeps playing the way it was started.
- `publicState()`: characters and grades are public; peeked Evidence (Sleuthing S/SS) is private.

## 8. Bots

- `bot.js` estimates damage from `fx.dmg` (around lines 105 and 519) and checks requirements (around 117 and 517). Both must use the scaled numbers (`scaledFx`) and the bend-aware `checkRequirement`, or the bots will pick the wrong skills.
- The expert bot should prefer skills whose stat is the character's best, all else equal.
- Sleuthing range: bots go for markers the team knows; nothing else changes.

## 9. Tests (add to `tests/`)

- `statMod` and grade table; a character-less player is B everywhere.
- Badged damage: Monica Pierce = 3; Sniper Shots at E = 9, at SS = 27; Immolate at E = 1 (minimum); Chop with a 2 at E = 1.
- Order: stat → bonusNext → doubling → toughness.
- Bend: A passes a [4+] with a 3 once per turn and not twice; S passes it on every skill; SS passes a [4, 6] with 3 and 5; damage uses the real die value.
- Salt Circle lasts 1 / 2 / 4 turns at C / A / SS. Nail Shut gives way after 1 monster turn at E. Lock health 12 at B, 6 at E (12 − 3 × 2).
- Sight cap at E reveals nothing beyond 3 spaces; Investigate at A draws 2 keeps 1; peeked Evidence never appears in another seat's `publicState`.
- Speed: E with two Movement dice showing 1 and 2 still moves 2.
- Migration 5 → 6 keeps old saves playing exactly as before (`stats: false`).
- `stats: false` reproduces today's results for a fixed seed (golden test on one playtest seed).

## 10. Playtest and report

After phase 3, run `BOT=expert node tools/playtest.mjs 40 all 1,2,3,4` with the default four characters, then again with `STATS=0`, and add a section to `docs/PLAYTEST.md`: win rate per monster and team size, before → after, plus which skills did the most damage. Don't retune monsters; report only. The designer's 4-player target stays "under 90% for the expert bots".

## 11. Phases

1. **Data and maths:** `GRADE_MOD`, `statMod`, `stat` on every ability (5c), `scaledFx`, characters on players, config switch, migration, tests. No UI yet beyond logs.
2. **Mat rules:** Speed movement, Sleuthing sight / investigate / evidence, Engineering nails, Salt Circle turns. Tests.
3. **Bots:** scaled numbers and requirements in `bot.js`; run the playtest (section 10).
4. **Bend:** `checkRequirement` with bends, `statBend` switch, dice tray arrow, tests; rerun the playtest with bend on and off.
5. **Card rewrite and UI:** new texts, requirement wording, chips, badges, final numbers with working, character mat, New game character picker. Update the README's feature list and `docs/BACKLOG.md`.

## 12. Out of scope (designed, not to build yet)

- **Pair bonuses** (two stats at A / S / SS unlock one of 21 effects). The designer has them; don't build until asked.
- Defense, Mental and Spiritual resistance have no stat yet; leave Rally, Barrier and the defense cards unbadged.

---

## Designer changes since this spec (built)

- **Engineering (§4):** doors you shut get more or less *health*, not a number of turns. Nail Shut gains an
  Engineering badge on its health (10 at B, 2 badges: 4 at E, 16 at SS); Lock as specced (12, 2 badges).
- **Sleuthing Evidence (§4):** no private peek (the game is cooperative). At S / SS, turning an Evidence
  card also rules out 1 / 2 more suspects on the team's Casebook: monsters the evidence still fits, never
  the real one (`mystery.js` ruleOut, `state.mystery.ruledOut`). E still turns the card at random.
- **Hand over (new):** on your turn, once a turn and free, give one Equipment card or one Obol to a
  teammate on your space (`rules.js` 'give'; Skills sheet → Hand over).
- **Luck replaces the bend (§3, phase 4).** Every investigator may nudge one of their rolled dice up or down by 1
  (within 1 to 6) a limited number of times a game, for anything: spells and other narrow requirements included,
  and the die really changes (damage too). How many comes from the character's **Power Level**: a score from
  their stats (each grade worth E 0 … SS 6 points), plus synergies and quirks (not designed yet: 0). The score ÷ 7,
  rounded, is their overall rating, E to SS, and the rating gives Luck a game: E 0, D 1, C 2, B 3, A 4, S 5,
  SS 6 (`cards/characters.js` powerLevel, `stats.js` luckPerGame). The current four are D (Susan 6 points, the
  others 7): 1 Luck each. No character or Character stats off: no Luck; Game settings → Luck switches it off
  (`config.luck`, the spec's `statBend`). The dice tray's Luck row: tap a die, then ▲ or ▼. The expert bot spends
  Luck when one nudge lands an attack that gets 2+ damage through (or hits a weakness).
