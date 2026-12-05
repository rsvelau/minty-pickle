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

## Still open
1. **Roster rank, exactly.** Is it the average Power Level of the top 4, rounded the way `powerLevel()` rounds?
   "Top 4" by Power Level?
2. **Capacity prices and gates.** Which roster rank allows each seat (e.g. C 1 seat, B 2, A 3?) and what each
   upgrade costs in Obols.
3. **Losing rank.** If deaths or retirements drop the roster rank, does the TOC keep the seats already bought?
4. **Abandoning a game.** A TOC seat counts as playing, so does abandoning a game leave the TOC Demoralized too?
5. **Online bookkeeping.** Only the host's characters sit in the TOC, so only the host's roster takes the "played"
   effects (no healing, Demoralized on abandon). Is that right?
6. **Cooperative rule.** Whatever the TOC knows or does, everyone sees it (bots through `publicState`). Assumed.

## Stat benefits
To be filled in from the designer's ideas. For each stat: what it gives at B, A, S and SS, and whether it's
always on or used actively.

| Stat | B | A | S | SS |
|---|---|---|---|---|
| ✊ Fighting | | | | |
| ◎ Marksmanship | | | | |
| ✶ Arcane | | | | |
| ⚗ Alchemy | | | | |
| ⚙ Engineering | | | | |
| 🔍 Sleuthing | | | | |
| ➶ Speed | | | | |
| ✝ Faith | | | | |

## When it's built (a sketch, not decided)
- Data: `state.toc` = the members' character ids (the game's own copies go in `state.characters`, like the team's),
  plus a derived `tocGrades` (the best grade per stat), kept in `publicState`.
- Rules in `src/game/toc.js`; the picker on the New game screen (from the same roster, never someone who is also
  hunting); the van shows who is inside.
- Balance: a `TOC_GRADE` / `TOC` option for `tools/playtest.mjs` and `tools/balance.mjs`, and bots that use what
  the TOC gives.
