# The Tactical Operations Center (TOC)

Designer's rules (2026-12-05). **Status: in design. Nothing here is built yet.** The designer is sharing ideas
for what each stat does. We work through them here first and build only once they're settled.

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
5. **Unlocking and capacity:** at **roster rank D** there is no TOC. Roster rank is the rank of the top 4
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
| ✊ Fighting | | | | |
| ◎ Marksmanship | | | | |
| ✶ Arcane | | | | |
| ⚗ Alchemy | | | | |
| ⚙ Engineering | Half the Scouting and Care Package cards are +1 | All +1 | Half +1, half +2 | All +2 |
| 🔍 Sleuthing | | | | |
| ➶ Speed | | | | |
| ✝ Faith | | | | |

### ⚙ Engineering: better equipment (designer, 2026-12-05)
- **Equipment quality** (a new mechanic): any Equipment card can carry **+1** or **+2** after its name ("Hunting
  Rifle +2"). When its holder uses it, every skill on that card plays **as if the holder's grade in that skill's stat
  were 1 or 2 grades higher**.
- The TOC's Engineering grade sets the quality of the cards offered at **Scouting** (players + 1 cards) and in the
  **Care Packages** after midnight (5 cards each): B half +1, A all +1, S half +1 and half +2, SS all +2.
- Always on: no condition, no cost.
- Open:
  1. **What "a grade higher" moves.** Only the badged number's modifier? Or every grade rule on that skill: the bend
     above B, the Legendary minimum grades (Pyre needs Faith A), spells backfiring below Arcane B, the Engineering
     Range/Potency ladder, Rites costing half below B? Suggested: all of them, since that's what "as if" says.
  2. **Past SS.** An SS character with a +2 card: nothing more, or the modifier keeps climbing (+4, +5) with the
     grade rules capped at SS? Suggested: the modifier keeps climbing, or quality is wasted on the best characters.
  3. **Skills with no stat badge** (Bless, Seal, Illuminate, Medical Kit, …) gain nothing from quality. Fine, or
     should they get something?
  4. **"Half" of an odd number.** 3 or 5 cards: round up, round down, or each card a coin flip?
  5. **Other sources.** Cards drawn with Equipment Obols, Obolcraft and Events stay plain (assumed).
  6. **Choice makes it stronger.** At Scouting each player picks a card, so "half +1" lets the first picks all
     take a +1 card.
  7. **Exact-value requirements.** Lifting someone from B to A gives a bend, which roughly doubles the hit chance on
     exact requirements ([6], [12], [4, 6]); STATS_AND_CARDS_SPEC.md §3 left this open.

## When it's built (a sketch, not decided)
- Data: `state.toc` = the members' character ids (the game's own copies go in `state.characters`, like the team's),
  plus a derived `tocGrades` (the best grade per stat), kept in `publicState`.
- Rules in `src/game/toc.js`; the picker on the New game screen (from the same roster, never someone who is also
  hunting); the van shows who is inside.
- Balance: a `TOC_GRADE` / `TOC` option for `tools/playtest.mjs` and `tools/balance.mjs`, and bots that use what
  the TOC gives.
