# Campaign playtest: the procedure

Agreed with the designer, 2026-12-28. Ask for it with: *"Run a campaign playtest (docs/CAMPAIGN_PLAYTEST.md)."*
It plays the campaign from a new profile as far as it goes, and lists what is broken, ugly, confusing or no fun.
**Nothing is fixed during the run**, unless a bug stops all progress; fixes are chosen with the designer at the end.
(Win rates and stars are another job: the balance protocol in `CLAUDE.md`.)

## Before starting
1. Take the latest `main`, `npm ci`, and note the commit. Run `npm test`: a failure there is the first finding.
2. Read `docs/BACKLOG.md`, `docs/OPERATIONS.md` and the last findings file, so known issues are marked as known.
3. Start `docs/playtests/<date>.md` from the template below. Commit it as the run goes, so another session can resume it.

## Pass A: by hand, in the real game
- Player edition (`npm run dev:player`), a **new profile**, the tutorial first, then First Shift and up the ladder.
- Play like a person: click only what the screen offers; one investigator in detail, orders to the other three;
  Home Base choices between Operations. Never look up the monster, a hidden card or the game's state to choose a move.
  Reading the state afterwards, to explain something seen, is fine.
- Look at the screen at every new screen, card, scene and monster, and at least once a round.

**When stuck**
- A lost night: write down why, then retry the Operation, **up to twice**.
- Lost three times, or a bug blocks the way: log it as a **wall**. That is where *honest play ended*. Then go on from a
  **separate test save** with the next Operation open, and say in the findings that it was skipped to.

## Pass B: bots, every Operation
`node tools/operation.mjs <runs> <ids>` over the whole ladder, in parallel processes, for crashes, stuck turns and
rejected moves. Low completion alone is not a finding: the designer keeps the late A and S Operations hard
(2026-12-27), since people bring better loadouts and plans than the bots.

## Pass C: what a smooth run misses
Reload in the middle of a night; quit and Continue; call an Operation off; abandon a night; lose a night; a death; a
full wipe; a phone-sized screen (upright and sideways) for the title, Home Base, briefing, board, a fight and the end.

## After each night, the same questions
1. How long was it: rounds, turns, clicks?
2. Which turns had no real choice?
3. Did the clues make sense, and did naming the monster feel earned?
4. If something went badly, was it fair, and was the cause clear?
5. The best moment and the worst?

## Findings
Number them in order and never renumber. One row each:

| # | Severity | Type | Where | What happens, and what should | How to see it again | Picture |
|---|---|---|---|---|---|---|

- **Severity:** Blocker (can't go on), Major (wrong result, or spoils a night), Minor (noticed, harmless), Polish.
- **Type:** bug, visual, confusing, not fun, balance.
- Say whether it was **seen** or is an **opinion**, and how often it happened. Look again before writing down a bug.
- Mark an issue already in the docs as *known*. Keep a short list of what worked well, so fixes don't spoil it.

## What this can't judge
In the cloud container the board runs at about 2 frames a second (no graphics card) and there is no sound to hear. So
smoothness, timing, sound and fear need a person: the designer plays one or two nights with the same questions. Don't
report slowness or a jerky animation from the container as a finding.

## At the end
The findings sorted by severity, where honest play ended, what was not covered, and a proposed order for the fixes.
Then ask the designer which to fix.
