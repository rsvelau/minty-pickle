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
- **Zero members is allowed.** That is the game as it plays today, so no current balance number changes until
  someone is in the TOC.

## Open questions (to settle before building)
1. **Who can sit in the TOC.** Can hurt, Demoralized or (obviously not) fallen characters? A Demoralized one
   in the van would give a way to use them while they recover.
2. **Campaign bookkeeping.** Does a TOC seat count as "played" or "sat out"? Sat out heals 1 tier per track and
   counts a game off Demoralized. If an abandoned game leaves its hunters Demoralized, does it leave the TOC
   Demoralized too?
3. **Risk.** Can the van be attacked, and can the TOC be hurt or killed? Or is it always safe?
4. **Rewards.** Do TOC members share a win's rewards, the Obols brought home, or a chance to improve?
5. **Team size and stars.** Is it one TOC per team, whatever the number of hunters? With 1 hunter, a 3-member TOC
   counts for far more than with 4. Should a monster's stars be rated without a TOC (as today) and the TOC
   simply make the game easier?
6. **Online play.** With every player bringing their own roster, whose characters go in the TOC? One shared TOC
   chosen together, or one seat each?
7. **When it applies.** Always on for the whole game? Or do some benefits need the hunters to be near the van, in
   radio range, or to spend something (a turn, an Obol, a once-per-game call)?
8. **Power Level and Luck.** Does a TOC member's Luck do anything, for example nudges the TOC hands out to the team?
9. **Cooperative rule.** Whatever the TOC knows or does, everyone sees it (bots through `publicState`).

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
