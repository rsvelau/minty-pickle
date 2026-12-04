# Midnight Shift

A cooperative 3D board game: investigators search a town at night, gather Evidence to identify the monster, then
survive or defeat it. Vite + three.js, plain JS (ES modules), no framework. The README is the long reference;
this file is the working guide.

## Layout
- `src/game/` the rules, pure and deterministic (no DOM, no three.js): `rules.js` (applyAction), `monsterTurn.js`,
  `equipmentPlay.js`, `mystery.js` (setup, publicState), `bot.js` (expert bots), `stats.js` (character grades),
  `cards/` (monsters, equipment, events, characters, evidence), `objectives/` (scripts + verbs). One file per
  complex monster: `shambler.js`, `rakshasa.js`.
- `src/render/` three.js drawing (`monsterModels.js`: procedural figures for monsters with no Blender model);
  `src/play/` the in-game interface; `src/editor/` the map editor; `src/app/` shell; `src/net/` + `server/` online
  play (on the back burner).
- `tools/` playtest and balance harnesses; `tests/` node:test; `docs/` design notes and results.

## Commands
- Tests: `npm test` (node --test). Keep them all passing.
- Dev server: `npx vite --port 5179`. Player edition: `npm run dev:player`.
- Playtests (expert bots, headless): `BOT=expert node tools/playtest.mjs <games> <monster ids|all> <team sizes>`
  e.g. `BOT=expert node tools/playtest.mjs 10 lesser-rakshasa 4`. Env options:
  `TEAM_GRADE=C` (four investigators, every stat at that grade), `TEAM_STAT=sleuthing:S` (override single stats),
  `CARD='{"<monster id>":{"hp":12}}'` (patch a card), `SURVIVORS=n`, `LAYOUT=random`, `REPLAY=1` (verify replays),
  `TRACE=1` (full log), `EVENTS_OUT=file` (Event cards drawn per game).
- **Balance testing (designer's rule): always test teams of all D, all C, all B, all A and all S** (`TEAM_GRADE=<g>`,
  **10 games per monster** at 4 players; designer, 2026-12-04: 10% of the old 100, still every grade D-S). Starter-only
  results are not useful for balance; report a table by grade. With 10 games a row moves about ±15 points by chance:
  read the totals per grade, not single monsters.
- Balance protocol: `node tools/balance.mjs 4 [grades=D,C,B,A,S,SS] [monsters=all]` (4 games, 10% of the old 40). Only a full run
  (all monsters, D to SS) rewrites `docs/BALANCE.md`; a partial run just prints.
- Long runs: use 4 parallel processes (4 cores), split by monster, run in the background. Give each background
  process its own `env VAR=... node ...` (an `export` inside one backgrounded chain doesn't reach the others).

## Publishing (two claude.ai artifacts, after every user-visible change)
- Dev edition (editor + game): https://claude.ai/artifact/RZ5XQzrEEkDsjegDophX8E
- Player edition (game only): https://claude.ai/artifact/FWimDLP7mNhTdj91bhBGPp
- Project tracker doc (scope, mechanics, assets, to-dos): https://claude.ai/artifact/4YUgnpiuJr4BUqd1qrz484
- Build and package into the scratchpad:
  `npx vite build && python3 tools/mksite.py dev <scratch>/site`
  `npm run -s build:player && python3 tools/mksite.py player <scratch>/site-player`
- Publish each with the Artifact tool: `file_path` = `<out>/index.html`, `url` = the artifact above, and `files` =
  `{"assets/<new js>": "<out>/assets/<new js>", "assets/<old js>": null}`. The JS name changes every build; find
  the old one with Artifact `action: "list", scope: "files"` on that URL. The CSS rarely changes (add it the same
  way when it does).

## Git
Develop on `claude/3d-board-game-grid-ioelvd`; commit and push after each piece of work
(`git push -u origin claude/3d-board-game-grid-ioelvd`). No pull requests unless asked.

## The designer's rules
- **Cooperative: nothing is private.** Every player sees everything the team knows (bots see `publicState`).
- **Stars** (difficulty), from the four starters (Mikey, Dylan, Monica, Susan, about grade D) at 4 players, expert
  bots, 10 games (10% of the old 100; designer, 2026-12-04): ★ = 80%+ wins, ★★ = 60-79%, ★★★ = under 60%. ★★★★-★★★★★ are kept for monsters that need team
  strategy.
- **Current goal:** a base of simple-mechanic monsters that challenge D-B rank teams. Tougher variants, complex
  high-rank monsters and a second mode (fight a pre-identified monster from midnight) come later.
- The player edition always uses random marker layouts; the default layouts are kept for a future story mode.
- Online play is on the back burner.

## Adding a monster (the designer sends specs)
1. If the spec is ambiguous, ask numbered questions before building; record the answers in code comments.
2. Card in `src/game/cards/monsters.js` (+ `monsterText.js`), new evidence in `cards/evidence.js` (+ paint in
   `src/render/discoveries.js`), objective script in `objectives/scripts.js`, new sites in `core/sites.js` /
   `core/buildings.js`, rules in its own `src/game/<monster>.js`, bot goals in `bot.js`, figure in
   `render/monsterModels.js`, tests in `tests/<monster>.test.js`.
3. Playtest the starters at 4 players for the stars, run the balance protocol D-SS for it, record results in
   `docs/PLAYTEST.md` (and its row in `docs/BALANCE.md`), a line in the README.
4. Report to the designer: what was built, win rates in a table, and tuning options (test levers with `CARD=`)
   when it misses the target. Then publish both editions.
