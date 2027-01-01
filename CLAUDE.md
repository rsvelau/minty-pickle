# Midnight Shift

A cooperative 3D board game: investigators search a town at night, gather Evidence to identify the monster, then
survive or defeat it. Vite + three.js, plain JS (ES modules), no framework. The README is the long reference;
this file is the working guide.

## Layout
- `src/game/` the rules, pure and deterministic (no DOM, no three.js): `rules.js` (applyAction), `monsterTurn.js`,
  `equipmentPlay.js`, `mystery.js` (setup, publicState), `bot.js` (expert bots), `stats.js` (character grades),
  `profile.js` + `operation.js` (the campaign between nights; Operations: docs/OPERATIONS.md; the ladder in
  `cards/operations.js`, tested with `tools/operation.mjs`), `collection.js` (cards met, the Card viewer),
  `cards/` (monsters, equipment, events, characters, evidence), `objectives/` (scripts + verbs). One file per
  complex monster: `shambler.js`, `rakshasa.js`, `primeWerewolf.js` (also the summoning), `redMonarch.js`.
- `src/render/` three.js drawing (`monsterModels.js`: procedural figures for monsters with no Blender model);
  `src/play/` the in-game interface; `src/editor/` the map editor; `src/app/` shell; `src/net/` + `server/` online play.
- `tools/` playtest and balance harnesses; `tests/` node:test (`replayMonsters1-4` share the slow every-monster replay); `docs/` design notes and results.
- Investigators' hands (size, finger joints, how they grip): `src/render/hands.js`, `wrists.js` (docs/SKILL_ANIMATIONS.md, last section).
- The team's lights (the light-source Equipment, lit spaces and what each is for): `src/game/lights.js`.
- The Shade family (built monster by monster: `shade.js`, `gloam.js`, `hidebehind.js`, `twinShades.js`, `snuffer.js`, `umbra.js`, `longDark.js`, and their kindred `kage.js`, `borrowed.js`; status, order and specs): `docs/SHADE_FAMILY.md`.
- Alchemy: recipes and who knows them in `src/game/cards/recipes.js`, crafting in `src/game/obolcraft.js`, the brews' effects in `src/game/brews.js` (docs/ALCHEMY.md).
- Doors (each building's own make, wood, paint and knob): `src/render/doorSkin.js`; see them all at `/tools/clue-sheet/doors.html`.
- Event scenes (`src/play/eventSights.js`, `eventStage.js`): what an Event card shows and how its investigator reacts; read
  `docs/EVENT_SCENES.md` first (a sight must never look like evidence).
- Evidence being found (`src/play/findSights.js`, `findActs.js`): `docs/EVIDENCE_ART.md` "Finding it" (every clue gets one; true of every holder).
- Attack Obol scenes (`src/play/attackSights.js`, `attackActs.js`): `docs/ATTACK_SCENES.md` (never show the attacker, never hint at the monster).
- Cutscenes (`src/app/cutscene.js`, scenes in `src/play/cutscenes.js`): read `docs/CUTSCENES.md` before adding or
  changing one (the ground probe, the shadow reach and redraws, `userData.ground` on walkable surfaces, grounded clips).

## Commands
- Tests: `npm test` (node --test). Keep them all passing.
- Dev server: `npx vite --port 5179`. Player edition: `npm run dev:player`.
- Online: `npm run online` (site + game server in Cloudflare's runtime, port 8787); `npm run online:check` after any change to
  `server/` or `src/net/` (docs/ONLINE.md).
- Playtests (expert bots, headless): `BOT=expert node tools/playtest.mjs <games> <monster ids|all> <team sizes>`
  e.g. `BOT=expert node tools/playtest.mjs 10 lesser-rakshasa 4`. Env options:
  `TEAM_GRADE=C` (four investigators, every stat at that grade), `TEAM_STAT=sleuthing:S` (override single stats),
  `CARD='{"<monster id>":{"hp":12}}'` (patch a card), `SURVIVORS=n`, `LAYOUT=random`, `REPLAY=1` (verify replays),
  `TRACE=1` (full log), `EVENTS_OUT=file` (Event cards drawn per game),
  `FROM=100` (other games: every run plays the same seeds, so check a tuned number on fresh ones).
- **Balance testing (designer's rule): always test teams of all D, all C, all B, all A and all S** (`TEAM_GRADE=<g>`,
  **10 games per monster** at 4 players; designer, 2026-12-04: 10% of the old 100, still every grade D-S). Starter-only
  results are not useful for balance; report a table by grade. With 10 games a row moves about ±15 points by chance:
  read the totals per grade, not single monsters.
- **The cost of a win counts** (designer, 2026-12-16; `docs/MONSTER_DESIGN.md` §1.3a): injuries go home (slow healing,
  back-to-back Operations), so a bloody win is barely better than a loss. Report the playtest's clean wins and the
  deaths / tiers / Death's Door per win beside every win table (`CLEAN_TIERS=n` sets the clean limit, default 4).
- Campaign playtest (play the campaign as a person would, and list what needs fixing): follow `docs/CAMPAIGN_PLAYTEST.md`;
  findings go in `docs/playtests/`.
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
- `mksite.py` writes `index.html` as a whole document (doctype, viewport, base styles): publish it as it is.
- Publish each with the claude-artifacts tools, the slug taken from `get_artifact` on the artifact's link above:
  1. `list_files`: the live version, and the old `assets/index-*.js` (the JS name changes every build). Compare its
     sha256s with `<out>`: only what differs needs sending. The CSS rarely changes (swap it the same way when it does).
  2. `publish_files`: `slug`, `base_version` = that version, `files` = `[{"as": "index.html", "path":
     "<out>/index.html"}, {"as": "assets/<new js>", "path": "<out>/assets/<new js>"}]` (absolute paths), `remove` =
     `["assets/<old js>"]`. Leave `mode` out: the default keeps every other file.
- Models: when `public/models/` changed, also send the changed `<out>/models/**/<name>.glb.json` and always
  `<out>/models/manifest.json`, both written by `mksite.py`. **Never publish `public/models/manifest.json` itself**: it
  names `.glb` files, which artifacts don't hold, so every model fails to load and the old code-drawn ones show instead.
- Sounds: when `public/sounds/` changed, also send `<out>/sounds/manifest.json` and `<out>/sounds/pack.json`
  (made from code by `tools/sounds/make.py`: docs/SOUND.md).

## Git
`main` is the central branch (designer, 2026-12-09) and GitHub's default. Each session works on its own branch (the one
it's given, or a new `claude/<topic>` from the latest `main`), commits and pushes there after each piece of work, then
merges straight into `main` (no pull requests unless asked): `git fetch origin main && git merge origin/main`, then
`git push origin HEAD:main`. Keep `main` working: tests passing before every push to it. The old working branch
`claude/3d-board-game-grid-ioelvd` is retired (its history is all in `main`).

## The designer's rules
- **Cooperative: nothing is private.** Every player sees everything the team knows (bots see `publicState`).
- **Stars** (difficulty; designer, 2026-12-06): the lowest team grade that wins **75%** at 4 players, expert bots,
  `TEAM_GRADE=<g>`, no TOC, 10 games a grade: ★ = 75%+ wins with an all-D team, ★★ all-C, ★★★ all-B, ★★★★ all-A, ★★★★★ all-S, ☠ (1 Skull) all-SS.
  Rating it needs the full D-SS run (`node tools/balance.mjs 10 D,C,B,A,S,SS <id>`). docs/BALANCE.md has the rule and the
  latest run; cards were re-rated by it on 2026-12-06 and 2026-12-27. Stars set the
  Attack Obols (`attackTiers.js`), so test a new rating again at its new stars.
- **Current goal:** a base of simple-mechanic monsters that challenge D-B rank teams. Tougher variants, complex
  high-rank monsters and a second mode (fight a pre-identified monster from midnight) come later.
- The player edition always uses random marker layouts; the default layouts are kept for a future story mode.
- Online play is live for a friends' test (docs/ONLINE.md). **Every push to `main` updates the live site by itself**; one that raises
  `RULES_VERSION` ends the nights under way, so not while people are playing.
- **Pace** (2026-12-22; `docs/PACE.md`: the plan, step by step, with the numbers): a night lasts 15 to 30 minutes, most at
  the lower end. The player plays **one investigator in detail** and gives orders to the other three. Never at the cost of
  real choices or the horror. A bot must not die foolishly or loop. After each step, take pictures and look for old
  interface pieces that no longer fit.
- Missions leave from the van at Home Base (2026-12-20): the title's **Single player** (named so 2026-12-27, beside Play online) opens
  it; for a new profile it offers the tutorial first. Investigations (one night) and Operations (several nights, items and injuries carried).
- **The Operations ladder** (2026-12-20): First Shift for the starters, then 4 Operations a series, D to S, harder each.
  First completion: a survivor a little above the grade; a series' last: a grade up. Solo stars open by series.
  Cards are hidden in the Card viewer until met. No survivor for a won hunt: new investigators come only from in-game
  survivor events (rescue.js) and Operation rewards.

## Adding a monster (the designer sends specs)
Design against `docs/MONSTER_DESIGN.md` (the monster design principles, in priority order) before building; read its
§0 "Lessons in brief" before pitching.
1. If the spec is ambiguous, ask numbered questions before building; record the answers in code comments.
2. Card in `src/game/cards/monsters.js` (+ `monsterText.js`), evidence from the 29 Observations in `cards/evidence.js`
   (a new clue only as a last resort: its board asset in `src/render/clues.js`, its paint notes in `docs/EVIDENCE_ART.md`), objective script in `objectives/scripts.js`, new sites in `core/sites.js` /
   `core/buildings.js`, rules in its own `src/game/<monster>.js`, bot goals in `bot.js`, figure in
   `render/monsterModels.js`, tests in `tests/<monster>.test.js`.
3. Run the balance protocol D-SS for it (its stars: the lowest grade winning 75%), playtest the starters at 4 players, record results in
   `docs/PLAYTEST.md` (and its row in `docs/BALANCE.md`), a line in the README.
4. Report to the designer: what was built, win rates in a table, and tuning options (test levers with `CARD=`)
   when it misses the target. Then publish both editions.
