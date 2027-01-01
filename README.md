# Midnight Shift: game and Board Grid Planner

A 3D planning board for a night-time, 90s Pacific Northwest board game, and the start of the game itself.

## Title screen and game modes

The app opens on the **title screen** (`src/app/gameShell.js`):

**The moon and the opening camera move** (`src/app/intro.js`, `src/render/skyMoon.js`): behind the title the
camera hangs far out beyond the forest, tilted up into a starry night sky (no town in view): a big full moon in
the middle of the screen, a faint red glow breathing behind it, and two wisps of cloud drifting across it left to
right, coming round again a few seconds after they've left the screen. The menu is a small dark panel near the
bottom (buttons two to a row). Starting a game (new, Continue or Load) hides and locks the play display for one
continuous 5-second camera move that starts slow, picks up speed and eases in on the player who is up: it tips
down from the moon through the stars until the treeline comes into view, then the town far off (out of the
night's fog), and sweeps in over the town to the over-the-shoulder view (the Start space for a new game). Then
the menus and the map markers fade in. The moon and clouds are switched off once they've left the view; the
stars fade out on the way down.

- **Continue**: the most recent game, from its autosave.
- **Missions leave from the van at Home Base** (designer, 2026-12-20; docs/OPERATIONS.md): the title's **Single
  player** opens Home Base (a new profile is offered the tutorial first). Home Base → the van (or **Missions ›**): an **Investigation**
  (one night: the screen below) or an **Operation** (2-5 nights back to back, Investigations and **Cleanups**: the
  monster named from the start and out at midnight; items, Obols and injuries carry from night to night, no Home Base
  in between; with TOC seats, a briefing before every night picks who goes out, who sits in the TOC and who waits in
  the van; game/operation.js). `START=midnight` in tools/playtest.mjs plays Cleanups.
- **The Operations ladder** (designer, 2026-12-20; game/cards/operations.js): every Operation is designed and shows its
  nights before it's picked. Only **First Shift** (for the starters) is open at first; then a series of 4 Operations
  (2-5 nights, harder each) per grade, D to S, each opening the next. The first completion of each gives a survivor a
  little above the grade it's tuned for; a series' last gives one a grade up. Solo Investigations open star by star
  as series are finished (none before First Shift). `node tools/operation.mjs` plays whole Operations.
- **The collection** (game/collection.js): the Card viewer shows a card face down until the team has met it (a
  monster once identified or met, Equipment once drawn or held, Events, evidence, recipes).
- **New game** (now **Investigation**, from the van): pick a map (the built-in **Hawthorn Bend**, any of **My maps**, or whatever is in the map
  editor now), how many investigators go (1 to 4) and who they are, the monster
  (random from a pool, or a specific one) and an 11 PM or Midnight start. The map is checked as you pick it, the same check as **Ready to play?**: a map with
  errors can't be started, and the list says what to fix. **You play the first investigator and direct the others**
  (designer, 2026-12-23): they're bots under your orders, and any of them can be taken over during the night. The same in
  an Operation, where **Play as** picks who's yours, at the start and before each night.
- **The tutorial** (`docs/TUTORIAL.md`; on since 2026-12-20, `TUTORIAL_READY`): a new profile's
  first **Single player** offers it; later it's on the title and in Extras. Mikey alone on **Hawthorn Bend (Closed Roads)** (`src/maps/hawthorn-bend-tutorial.json`),
  the town dark until he throws the Substation's breaker, every die scripted by role (`src/game/script.js`,
  `src/game/tutorialNight.js`), a Malformed Werewolf to identify and kill, then a second one that puts him at Death's
  Door and ends the night (`tutorialEnd`). `src/game/tutorialCoach.js` gives the next step on the planned route,
  played with Tap to go; a **pillar of light** stands on the space to go to (`play.js` `showBeacon`). The coach shows
  one short line; its **+** explains the step.
- **Cutscenes** (`src/app/cutscene.js`, scenes as data in `src/play/cutscenes.js`, lines in
  `src/play/cutsceneText.js`): camera moves, figures walking and playing clips, captions, fades, flashes and lights on
  the board, letterboxed, with Skip. The tutorial's rescue plays when its night ends, then the homecoming at Home
  Base (the gate, the drag to the Dormitory, a three-day time lapse, Mikey on his feet), indoors under the factory's
  high roof, lit only by the van's headlights, Monica's flashlight, a lantern by the cot and the altar's glow. Set pieces near a cutscene
  camera swap to detailed copies (`src/render/heroProps.js`, `src/app/cutsceneSet.js`; preview: `/tools/hero-sheet/`).
  Dev edition: Extras → Cutscenes plays any of them (or all) on its own board, set up as in the game (the rescue: the
  tutorial night played through to its end). Dev console: `__cutscene('rescue')`. Rules every scene keeps (frame rate, shadows,
  standing on the drawn street, indoor scenes): `docs/CUTSCENES.md`.
- **Bots** (`src/game/bot.js`, driven by `src/play/bots.js`): play a team of up to 4 with you playing the
  first investigator; the other seats are played by the expert bot (the same one the playtests use, marked 🤖). It plays
  everything a player does (scouting, investigating, naming the monster from the evidence, the objective's
  steps, skills and Alchemy, defense, discards and the Fetish when they're its to decide, the truck)
  quickly, a turn in about 4 to 6 seconds: it doesn't wait for the board to finish moving, so its pawn is
  still walking to its destination (outlined in its colour, pulsing) when the next turn starts. A banner under
  the clock shows its turn: the dice it rolled and what it did. While it plays the dock says so and the play
  controls wait. It only sees what the players see (never the hidden monster). Saved games keep who's a bot.
- **Following the bots** (Game settings → Following the bots, each on or off, live; `src/play/botWatch.js`;
  by default the round summary and trails are on, the receipts, flying gains and team strip off, speed Fast):
  **Bot speed** (Fast and Normal film a turn in a few shots: the plan, then one cut to each search, skill or the walk's end; Watch walks every step); **Turn receipts** (a card per bot turn
  down the right side until the next round: its dice, where it went, what it gained or lost; tap one and the
  camera looks); **Gains fly to the team** (an Obol, card, key or evidence pops off the pawn and flies to its
  chip); **Team strip** (top left: everyone's Obols by colour, Equipment, carried items and injuries, the chip
  that just changed glows); **Round summary** (when your turn comes: what the others gained and lost since
  your last; tap to keep it up); **Bot trails** (dots in the bot's colour along the way it just walked, fading).
- **Load game**: the autosave and 3 save slots.
- **Hidden markers** (`src/game/sight.js`): the team only sees the markers one of them has had in line of sight.
  Every time an investigator stands in a space (passing through counts), every marker visible from it, in any
  direction and as far as the board goes, becomes known to the whole team for the rest of the game. Walls and
  blocked spaces (buildings, forest) stop the view, and doors follow how they're drawn: a shut door stops it (a
  locked door until a found key opens it, one nailed shut or locked down, a boarded-up one), an open one doesn't
  (plain, one-way ajar, breached). Windows and water don't stop it; boarded-up windows do. **Objective markers** are never hidden: they appear at their usual times. A newly seen marker appears
  when the investigator who saw it visibly gets there, with a hop (a jump and a little second bounce) so the eye
  goes to it. Bots only go for markers the team knows and otherwise
  search where nobody has been. More → **Hidden markers** switches it off (a testing switch: the finished game
  won't have it); games saved before it show every marker. `tools/playtest.mjs` with `SIGHT=0` plays with it off.
  On Hawthorn Bend the team knows ~2% of the 53 hideable markers at the start, a third by round 4, ~85% by
  round 8; expert bots' 4-player win rates moved by 3 points or less.
- **Synergies** (docs/SYNERGIES.md, 2026-12-18): a character with two stats both at A or better has a 20% chance of a
  synergy for that pair (once per pair, at most 3), at potency A / S / SS (no higher than the pair's lower stat). 56 of
  them, two per pair: 19 work in the field, 18 from the TOC, 19 at a Home Base post (some reach the hunt: Handloader,
  Silver Caster, Supply Runner, Pilgrimage, Courier of Secrets). The ✦ Synergies button lists them and offers the
  active ones. Power Level counts them. `tools/playtest.mjs`: `SYNERGY=<id>:<grade>,...`, `SYNERGIES=0`.
- **Luck**: a few times a game each investigator may nudge a rolled die up or down by 1 (the dice tray's Luck row),
  for any skill, spells included. How many: the character's Power Level rating (stat points, synergies and
  quirks; E 0 … SS 6 Luck); the current four are D, 1 each. Game settings → Luck (`config.luck`).
- **Movement and Defense** (docs/MOVEMENT_DEFENSE_SPEC.md, 2026-12-08): light is read where you stand when a rule
  uses it (☀ LIT / ☾ DARK on your chip, a ring under your pawn). Move = dice × doublers, + Speed (E −2 … SS +3, never
  below one per die), + Close Gap, + 2 standing in light (once a turn), − 2 Sprained. Defense: one slot each (+1 per 2
  black dice past 2); the pool is the dice (Doomed, Night Eyes, fear in the dark, Rushed, Hot-Headed), bonuses, + 2 in
  light with a die, + your stat's Defense (Physical Fighting, Spiritual Faith, Mental Arcane), + the TOC's Fighting.
  **Close Call**: 1 short of blocking a hit, spend a Luck pip to block it. Investigating locks your slotted Defense dice
  (🔒). **Formula view**: hold any computed number (or focus it and press Enter) to see how it was worked out.
- **Hand over** (cooperation): on your turn, once a turn and free, give one Equipment card or one Obol to a
  teammate on your space (Skills sheet → Hand over; `rules.js` 'give').
- **The roster** (`src/game/roster.js`): your investigators, at most 30 (the four starters to begin with), and the
  **Graveyard** for those who fell and weren't revived. Extras → Characters has Roster and Graveyard tabs (with
  Rename and Retire, and each one's state: hurt, Demoralized, fallen); the New game picker draws from the roster. A
  game carries its players' characters (`state.characters`, save format 7), so it loads after one has left.
- **The campaign** (docs/CAMPAIGN.md; `src/game/profile.js`, `src/play/profileStore.js`): **profiles**, each its own
  campaign from the first four (create, rename, switch and delete from the title screen's profile button; the last
  one played loads by itself). New investigators come only from survivors brought to the van in a game and from the
  Operations ladder (designer, 2026-12-20; a won hunt no longer deals one; a full roster retires someone or lets
  them go); the fallen are revived from the profile's Obol purse (D free, C 2, B 4, A 8, S 16, SS 32) or go to the
  Graveyard. A win brings home the Obols your investigators hold plus a bonus by stars (★★ 5 … ★★★★★ 20). Injuries stay after a game; every game sat out heals a tier in each track. Abandoning a game (or
  starting another while one is under way) leaves everyone in it **Demoralized** for 3 games. New game →
  Difficulty picks the monster's stars.
- **Home Base** (docs/HOME_BASE.md, game/home/, play/homeBoard.js; title → Home Base, and after every hunt): the roster
  lives in an old factory between hunts, a 3D board of its own (each station's bay drawn by its level; tap a station to
  use it; the people at home wander, pace, think, tinker and sleep there). Twelve stations to renovate, upgrade and staff (Mechanic Shop, Sanctuary, Apothecary, Library, Armory,
  Pawn Shop, Guard Post, Situation Room, Dispatch, Training Yard, the altar, a two-wide Dormitory); every settled game is a
  day. Field gear: a won hunt's found Equipment is a face-down pile, pick 2 (an Operation: 2 a night won and 1 for finishing it); the Armory identifies, fuses, trades up,
  salvages; one piece per character goes on the hunt. Raids (Incursions) now and then while the team is out, fought on
  the factory board (move and hit with each defender, or let the bots play it out).
  `HOME_BASE=1` in tools/playtest.mjs measures the purse and the pile; `node tools/incursion.mjs` the raids.
- **The Tactical Operations Center** (docs/TOC.md, game/toc.js): 0 to 4 roster characters stay in the van and give the
  hunters broad benefits from the TOC's best grade in each stat (B to SS; nothing stacks). Picked on the New game
  screen once seats are fitted at Home Base's Mechanic Shop (up to 4). Built: Fighting (flat Defense: B 1, A 2, S 3, SS 4), Speed
  (cards offered at Scouting and in Care Packages, survivors' run), Marksmanship (projectile reloads and range),
  Alchemy (recipe costs), Engineering (+1/+2 cards). With no TOC: Scouting and Care Packages offer one card a player,
  no flat Defense, survivors run from 3. Active (the 🛰 TOC button, free on your turn): Ping (Sleuthing),
  Sanctify and Pillar of Light (Faith); Arcane knows Black Dice markers from the start and steers Care Packages.
- **Replays** (`src/game/replay.js`): every game carries its setup and every action, and plays back to the same
  state from them (checked for every monster; `REPLAY=1` in the playtest tool). The ground work for a game server.
- **Online play** (docs/ONLINE.md; `server/`, `src/net/remoteSession.js`): a game server that runs the same rules
  (`npm run online`: site and server together, as on Cloudflare; not published yet): rooms with five-letter codes, seats from each player's own roster, bots for
  empty and dropped seats, a vote to skip an idle player, rooms saved after every move, dropped players reconnected by themselves. Title → Play online: create or
  join by code, the lobby, and the game, whose status line says who is deciding.
- **The Shambler** (`src/game/shambler.js`): an Anomaly with no actions. It chases the nearest investigator (4 spaces
  at midnight, +1 every other turn), Envelops whoever it reaches (Encumbered: one die), splits in two when hit by three different
  elements (8 at most), and bursts 12 turns after midnight (with 4 investigators: 5 spaces, 14 turns). Drawn in code until its Blender model exists.
- **The Lesser Rakshasa** (`src/game/rakshasa.js`): two secret weaknesses found at the Library (new sites: Library,
  Pharmacy, Market; a ritual disrupted with a 4+ adds a weakness), regeneration of non-weakness damage, Impenetrable
  Fog, a disguise as one of the investigators, and illusory clones. Drawn in code until its Blender model exists.
- **Werewolf movement** (designer, 2026-12-06): all three werewolves leap through windows, in or out, straight across
  (never diagonally; boarded windows stop them), and move at half speed indoors: each step onto an indoor space costs 2
  of a move (card flags `leapsWindows`, `halfIndoors`; monsterTurn.js).
- **The Malformed Werewolf** (2026-12-06): the first of the ★ monsters for new teams, a straight downgrade of the
  Werewolf (one die, health 12, toughness 2, Attack 3, Howl 3, Heal 3; silver takes 1 toughness at 2 and 4 hits).
  Evidence: the Werewolf's exactly (the werewolf family, 2026-12-10; it had Odd Tracks): Sluggish Attacks give it away. Drawn in code.
- **The Prime Werewolf** (`src/game/primeWerewolf.js`, 2026-12-06): the first ☠ (1 Skull) monster, the Werewolf pushed
  to extremes. 32 health, toughness 5, 4 dice. Savage Pursuit (Pursue 12, Attack 6, takes a Defense die), Rallying
  Call (a Malformed Werewolf answers at the Investigation marker nearest it with no summoned wolf on it, at most 3;
  when none can, a howl of 5 within 4), Blood Feast (bites everyone close for 4 and heals what it dealt, +4), Alpha’s
  Hide (heals 3 a turn unless silver hit it that round) and the Pack (+1 damage for each other wolf within 3). Silver:
  −2 toughness at 2 hits, no more summons at 4, no Hide at 6, a die fewer at 8. Every monster on the map must die.
  Its evidence is the Werewolf's exactly (the werewolf family, 2026-12-10; its lair was a Hidden Cavern). "Any" difficulty never draws a ☠ monster; the
  Difficulty picker has a ☠ choice. Drawn in code.
- **The Goblin** (2026-12-06): the Redcap for beginners (★): 7 health, toughness 3, 1 die, weak to iron and holy
  (−3 health at 1 and 3 hits, no extra dice), Piercing can't land the killing blow (the Redcap's rule, now the card
  flag `pierceSpares`). Chase (Pursue 6, Attack 5), Route (Outflank 8, Attack 3), Skulk (Retreat 6). Evidence: the
  Redcap's exactly (the redcap family, 2026-12-10; it had Signs of Distress). Drawn in code.
- **The team's lights** (`src/game/lights.js`, 2026-12-27): the light-source Equipment lights the board, each with one use
  of its own, in place of the skills that made a die better. Flashlight **Spotlight** (a line of 6: attacks on a monster
  in it ignore 1 toughness) and **Blind** (now Mid); Makeshift Torch **Hold It Back** (2 more movement a space for
  monsters); Kerosene Lantern **Set It Down** (the round's first search draws 1 more Obol); Votive Candle **Keep the
  Flame** (+2 Defense against Mental and Spiritual; nothing puts it out); Skull Lantern **Ominous Illumination** (the
  monster comes for its holder); Salt Lamp **Salt Glow** (no teleports in or out); Flare Gun **Illuminate** (Mid attacks
  reach from any distance in sight) and **Signal**; Road Flare **Mark the Way** (+2 steps on stepping in). A light held up
  lasts until its holder's next turn; one set down, thrown or fired, until the end of the next round.
- **The Shade** (`src/game/shade.js`, 2026-12-09): ★ fodder for low-level teams and an Incursion raider. 8 health,
  toughness 2, 1 die, weak to Fire and Holy, a plain Kill. **Shadow-bound:** +2 toughness standing in the dark, none in
  the light. Chill Touch (Pursue 6, Attack 4), Slip Through Shadows (teleport to the dark space nearest the nearest
  player, within 3, then Attack 3), Fade (Retreat 6 into the dark). Fire or Holy: −2 health at 1 hit, no Slip at 3. The
  expert bots wait for it in pools of light. In Incursions Shadow-bound holds on the factory floor's lit and dark
  squares (`home/raid.js raiderToughness`). Evidence: Cold Spot, Uncanny Shadows, Echoing Voices, Uncovered Grave.
  Drawn in code.
- **The Mare** (`src/game/mare.js`, 2026-12-14): the first ★★ monster, built against `docs/MONSTER_DESIGN.md`. A
  Semi-Corporeal Spirit, 20 health, toughness 6, 2 dice, weak to Iron and Magic, a plain Kill and a raider. **Ride**
  (4-5): Pursue 8 to a lone investigator (no teammate within 2) and climb onto their chest: Encumbered, no moving, and
  they can't harm it. Each turn after, **Ridden Hard** (it steers them up to 4 spaces away from the team, into the dark)
  and the **Nightmare** (Mental 3, then 4, 5...). Only a teammate beside the rider throws it off: a blow through its
  toughness, or Iron or Magic; hits from farther off hurt it but don't wake them. **Keyholes:** it slips through any
  door, locked, chained or nailed (walls, salt and Wooden Boards still stop it). Creep (1-3: Pursue 8, Attack a die),
  Slip Away (6: Retreat 6). Iron or Magic: −1 toughness at 2 hits, −3 health at 4, no Ride at 6. Expert bots run to a
  ridden teammate and prefer the blow that wakes them. Evidence: Mental, Waking Nightmare, Feeling of Being Watched,
  Knotted Hair (new), Unsettling Room. Drawn in code.
- **The Dullahan** (`src/game/dullahan.js`, 2026-12-14): the second ★★ monster, and the Mare's opposite (it punishes
  a team that bunches up). A Corporeal Fae on a black horse, 20 health, toughness 5, 2 dice, weak to Silver alone, a
  plain Kill and a raider. **Bloody Lash:** Gallop (1-3: Pursue 8, Lash a die) hits its target for the roll and
  everyone within 1 space of them for the same (full damage: designer, 2026-12-14). Ride Down (4-5: Trample a die, 6), Wheel Away (6: Retreat 6).
  **Gates Flung Open:** every locked, nailed, chained, boarded or one-way door it crosses is smashed open for good
  (breached, for everyone); walls, windows, salt and Wooden Boards still stop it. Silver: −1 toughness at 2 hits, −3
  health at 4, the Lash hits only its target at 6. Expert bots fight it from a space with no teammate beside them.
  Evidence: Physical, Odd Tracks, Pooling Blood, Gates Flung Open (new), Bloodstained Room. Drawn in code. (With it,
  Trample also runs over anyone standing on the monster's own space as it sets off; before, the charge went nowhere.)
- **The Preta** (`src/game/preta.js`, 2026-12-14): the hungry ghost, the third ★★ monster and the first Spiritual one.
  An Incorporeal Spirit (through walls; salt stops it), 16 health, toughness 4, 2 dice, weak to Fire alone, a plain
  Kill and a raider. **Hunger:** +1 each round as it rolls, added to every attack: Grasp (1-3: Pursue 6, Attack a
  die), Devour (4-5: Pursue 6, Consume a die: everyone beside it, healing what gets through), Drift (6: Retreat 6).
  **An offering:** standing beside it, discard any Equipment card and its Hunger drops to 0 (the Equipment panel offers
  it). Fire: −1 toughness at 2 hits, −3 health at 4, Hunger stops growing at 6. Expert bots feed it at Hunger 2.
  Evidence: Spiritual, Unexplained Illness, Withered Remains, Spoiled Offerings (new), Occult Ritual. Drawn in code.
- **The Ankou** (`src/game/ankou.js`, 2026-12-14): Death's carter from Breton folklore, built as a ★★ monster (★★★ since 2026-12-27)
  (borderline ★★★) and the first objective at ★★, built from the legend item by item. He can't be killed. His cart keeps
  to the streets (rising on the one nearest his Lair) and from midnight he has come for one investigator, the most hurt:
  Drive On (1-3: Pursue 8 along the streets, to the stop farthest from everyone else, and a companion walks up to 8
  spaces through any door to strike the Marked for 2 dice), The Head Turns (4-5: Pursue 4, an LoS Attack on everyone he
  sees), The Scythe (6: everyone beside the cart). **Break the Cart:** beside it, spend an unslotted rolled 6 to pull a
  linchpin, one a round, 4 in all; the puller takes Death's touch (2 dice) and becomes the Marked, and the horses bolt 8
  spaces. Magic, or a blow through toughness 4, makes the horses shy (no move next turn; then steady for a turn). Magic:
  −1 toughness at 2 hits, a linchpin works loose at 4, The Head Turns disabled at 6. Evidence: Spiritual, Odd Tracks,
  Gates Flung Open, Creaking Wheels (new), and a new Lair, the Ossuary. Drawn in code.
- **Three ★ base monsters** (2026-12-15), each with one mechanic from its legend; all ★ (all-D 78-88% over 40 games):
  the **Lantern Man** (`src/game/lanternMan.js`), the fens' marsh light, Mental, 14 health, toughness 4, 2 dice, weak
  to Magic and silver: **Drawn to the Light**, it comes for whoever stands in a lit space first (Phantom Lights, new
  evidence). The **Kappa** (`src/game/kappa.js`), the river imp, Physical, toughness 5, weak to iron: each round it rolls
  a 2-dice **Dish**; beside it, spend free dice that mirror it exactly to **bow** (Skills): no toughness and halved
  blows through its next turn. The **Duppy** (`src/game/duppy.js`), the restless dead, Spiritual, 12 health, weak to
  salt and fire, not a raider: take **dry beans at the Market and beads at the Boutique**, **scatter** a handful on your
  space (Skills), and when it starts an action or steps on or beside one it stops to count, losing the rest of its
  turn. All three drawn in code. docs/PLAYTEST.md has the experiments (the Lantern Man's Lie Low, tried and dropped).
- **Facing, two objectives and a one-blow Kill** (2026-12-15): `src/game/facing.js` turns a monster toward the one it
  hunts each turn; its blows land only in front. The **Pontianak** (★, Mental, objective): take an iron nail outdoors
  and, from any of the three spaces behind her, spend a free 4+ to drive it in. The **Jiangshi** (★★★, Physical,
  objective): yellow paper from the Curio shop, written at the church, stuck on from in front with a free 5+; its
  **Breath** finds only those who moved this turn. The **Ghūl** (★★, Mental, raider, 16 health, toughness 3, weak to
  silver): **One Blow**, only the first damaging blow each round counts. All three drawn in code.
- **Three more** (2026-12-15): the **Golem** (★★, Physical, raider, 18 health, toughness 8, weak to crystal, immune
  to fire): beside it, spend a free die of your Arcane need to rub out a letter of **emet** (−2 toughness each); the
  third drops the clay on everyone beside it (🎲🎲 each), it lies still a turn and keeps 4 toughness; **Literal**, it hunts whoever last
  struck it. The **Kuchisake-onna** (★★★, Mental, 24 health, toughness 4, Pursue 8): the first she asks becomes her
  **Interest**; she hunts only them, each blow +1 harder than the last (to +10). **Yes** keeps her on you; **No** lets
  you go but adds **Wrath** (+1 on every blow, to +3); **Average** is a Faith test that baffles her; the one bag of
  **bekko-ame** (the Market) frees you with no Wrath. The **Manananggal** (★★★, Physical, flies, 22 health): her
  **legs** stand at her spawn; salt and fire blows on them build up, three ruin them (−2 toughness, no more Rejoin
  heal); **Through the Thatch** drops on a lone investigator indoors. All three drawn in code.
- **La Llorona** (2026-12-15; ★★, Spiritual, raider, 20 health, toughness 3, weak to holy and salt): **the Cry**, at
  the end of her turn, 🎲 Spiritual on whoever is farthest from her (on her 6, the two farthest); **Into the River**, a
  blow that gets through sweeps its victim 4 spaces away, and the ground they were swept over is **Flooded Out** (2
  movement a space) for 2 rounds. Drawn in code; new Observation: Distant Weeping.
- **The Gremlin** (2026-12-15; ★, Physical, raider, 14 health, toughness 3, weak to Magic and salt): **Sabotage**, a
  blow that gets through Defense (or a blocked one, on a 🎲 6) jams one of your items (your best weapon first) until someone fixes it with a die of
  their Engineering need (yours, or a teammate's beside you); it hunts whoever carries the most **working** gear;
  **Spare Parts** snatches two items and bolts 8 spaces (a blow through its toughness drops it, 🔧 on the board).
  What it jammed or took comes home **Broken**, and a win leaves 3 Broken cards a rarity up (Uncommon at ★) in the
  pile. Drawn in code; new Observation: Sabotaged Machinery. Its 6, **Out of Your Kit** (named Into the Works until
  2026-12-16), lands it beside whoever carries the most working gear, wherever they are: it was in their kit all along.
- **The Gloam** (2026-12-27; ★★, Spiritual, a **cousin** of the Shade; `src/game/gloam.js`): 16 health, toughness 3 (5 in
  the dark, none in the light). It never stops in the light, but its **Long Arms** reach into it (2 spaces, 1 more each
  turn it strikes no one, up to 5) and drag you 2 spaces towards it, someone without a light in hand if it can choose.
  **Close the Dark** hits everyone in the dark within its reach and holds them until light or a teammate reaches them.
- **The Hidebehind** (2026-12-27; ★★, Physical; `src/game/hidebehind.js`): 20 health, toughness 6, or 1 while it stands on
  a lit space with investigators on two opposite sides of it, within 2. It hunts only its mark, whoever is farthest from
  the others, comes up behind them and drags them off. One bottle of **Whiskey** at the Bar keeps it from marking you for
  2 rounds, for 1 die on your next roll. (Both: stars as designed, not yet rated: docs/SHADE_FAMILY.md.)
- **The Twin Shades** (2026-12-27; ★★★, Spiritual, the shade **family**; `src/game/twinShades.js`): two bodies of 10
  health, toughness 2 (4 in the dark, none in the light), 1 die each. As a round ends a hurt twin in the dark heals 3,
  unless both stood in the light at some point that round. Destroy one and the other brings it back at half health 2
  rounds later, unless it falls first. **Rush** goes into the light; **Trade Places** swaps them, then each strikes
  everyone beside it.
- **The Snuffer** (2026-12-27; ★★★★, Spiritual, the shade **family**; `src/game/snuffer.js`): 26 health, toughness 4 (6 in
  the dark, none in the light), 2 dice. As its turn starts it puts out one light within 4 spaces: one in someone's hand,
  then one the team has set down, then a street lamp, out for the night. Never the Votive Candle. From beside the
  **Substation** (Hawthorn Bend) anyone can throw the breaker, once: every lamp comes back on. (Both: not yet rated.)
- **The Umbra** (2026-12-27; ★★★★★, Spiritual, the Shade's cousin; `src/game/umbra.js`): 30 health, toughness 5 (7 in the
  dark), 3 dice. Each kind of light works on it **once a night**, for one round: no toughness. After that, that light only
  takes the dark's +2 away. All the town's lights count as one. **Lengthen** lands it beside whoever is most alone.
- **The Long Dark** (2026-12-27; ☠, Spiritual, the apex of the shade **family**; `src/game/longDark.js`): 40 health,
  toughness 4 (6 in the dark, none in the light), 3 dice. A quarter of the town goes dark as it rises and another each round
  after, and each time one of its family comes out: two Shades, a Lesser Gloam, a Lesser Snuffer, three at once at most.
  While any of them is left nothing can hurt it. Killed in the light, one is gone for good; in the dark, it re-forms once.
  The **Substation** brings a dark quarter back, by lot, once each.
- **Kage-onna** (2026-12-27; ★★★, Mental; `src/game/kage.js`): 18 health, 1 die. A shadow in a building's wall, where nothing
  can hurt her. One of the team's own lights in a room of it, or two investigators inside as a round ends, forces her out
  beside it, toughness 1, until her next turn.
- **The Borrowed Shadow** (2026-12-27; ★★★★, Mental; `src/game/borrowed.js`): 24 health, toughness 4 (6 in the dark, none in the
  light), 2 dice. It steals a shadow: light does nothing for its owner, and it strikes their nearest teammate with their own
  best attack (8 at most). A blow through while it stands in the light wins the shadow back. (Both: not yet rated.)
- **The Clockwork Golem** (2026-12-17; ★★★★, Physical, the first **cousin**, of the Golem; `cousinOf: 'golem'`): clay
  over brass gears. The Golem's rules (Emet, Literal, Topple; 18 health, toughness 8, immune to fire, weak to Magic) on
  3 action dice, with the Gremlin's **Sabotage**: a blow that gets through jams your best item (Engineering fixes it;
  what it jammed comes home Broken, 3 Broken Rare spoils on a win). It hunts whoever last struck at it, so every blow
  risks the striker's gear. Evidence: the Golem's with the Gremlin's Sabotaged Machinery in place of Odd Tracks.
- **The Mother of Mares** (2026-12-17; ☠, Mental, the mare family's apex): a mare the size of a house. The Mare's Ride
  on bigger numbers (48 health, toughness 7, 4 dice), **Stampede** (a charge that runs over everyone in its line),
  **Brood** (she foals Night Foals, at most 2; every one must die)
  and **Deep Sleep** (only an Iron or Magic blow from beside her rider throws her off). The **Night Foal**, new, is the
  family's summon-only ★1 raider. Evidence: the Mare's exactly.
- **The Weeping Kappa** (2026-12-17; ★★★, Physical, a **cousin** of the Kappa fused with La Llorona; `cousinOf:
  'kappa'`): a kappa whose dish never stops overflowing. The Kappa's Dish and Bow (mirror its Dish to spill it) on 3
  action dice, with La Llorona's **Into the River** (a blow that gets through sweeps its victim 4 spaces; the ground
  behind floods for 2 rounds) and **Overflowing**: in floodwater its Dish rolls 3 dice. A raider. Evidence: the Kappa's
  with La Llorona's Distant Weeping in place of Signs of Distress.
- **The Death Coach** (2026-12-17; ★★★★, Physical, the dullahan family's second rung; `src/game/deathCoach.js`): two
  bodies, the **Coach** (30 health, toughness 5: Ride Down, a Trample of a die and 8 spaces; Rein In, it rolls to its
  Driver; it flings the gates) and its **Driver** (10 health, toughness 4: the Dullahan's Bloody Lash; Back to the Box,
  it lands beside the Coach and lashes there). **Driven**: with the Driver beside it as it acts, the Coach tramples for
  2 dice, 2 spaces further, and carries the Driver along. Kill the Driver and its health goes into the Coach (it climbs
  down again after the Coach's next turn). At 0 the Coach is **Broken Down**: beside it, pull its **linchpin** with a die
  of your Fighting need (B 4+) to destroy both. The Dullahan's evidence exactly. Drawn in code.
- **The Hungry Host** (2026-12-17; ★★★★, Spiritual, the preta family's second rung; `family: 'preta'`): **three
  Pretas** (12 health, toughness 4 each, each its own turn) with **one Hunger**: it grows 1 a round (once, for all
  three), every body's attacks deal it more, and one offering (any Equipment card, from beside any of them) resets it
  for all three. A body's death takes nothing off it; every one must die. Not a raider. The Preta's evidence exactly.
- **The Gremlin Swarm** (2026-12-16; ★★★, Physical, the gremlin family's second rung; `family: 'gremlin'`): **three
  Gremlins**, each with its own turn and 10 health (toughness 3), all with the Gremlin's rules (Sabotage, Tinkerer,
  Spare Parts, Out of Your Kit; Gnaw at a die instead of die + 2). All three hunt the best-equipped investigator.
  Jammed items stay jammed until the **last** of them falls; each drops its own loot. Every one must die. Not a
  raider. The Gremlin's evidence exactly (the Attack tiers tell them apart); spoils 3 Broken Rare cards.
- **The Aswang** (2026-12-15; ★★★, Physical, 22 health, toughness 4, weak to salt and holy): at midnight it is one
  of **3 Strangers** waiting in different buildings. **Look them in the eye** (a die of your Sleuthing need): a real
  one follows you (a Live at the van, never a recruit); the Aswang strikes. Hidden, it **eats** the Stranger nearest
  itself each round (+4 health, +1 toughness), and the meal shows where it was; led along unchecked it turns on you.
  Revealed it hunts the most injured; once a night it slips **back into the crowd** among 2 new Strangers. Drawn in
  code; new Observation: Inverted Reflection.
- **The Pishtaco** (2026-12-15; ★★★, Physical, 22 health, toughness 4, weak to fire and iron): **Render**, a blow
  through your Defense takes a black die for the night (at most 2, never below 1) and leaves a **jar of tallow** at its
  Lair. Each jar heals it up to 2 a turn and holds 6; emptied, it's gone and the die with it. On or beside its Lair, a
  die of your Alchemy need (any die with fire Equipment) **burns the tallow**: each jar scalds it for 2 (toughness no help), and the dice come back. **Sleeping
  Powder** (its 6): no Defense dice on your next turn. Drawn in code; new Observation: Rendered Tallow.
- **The Sluagh** (2026-12-15; ★★★, Spiritual, 30 health, toughness 5, weak to holy and iron): a flock of the dead
  that flies and hunts the most injured. **The host:** each blow that drops someone to Death's Door takes a soul (one
  more die a turn, up to 3); a weakness hit frees one. **Shut the west side** of a building (any die): no soul can be
  taken there, Soul Pull (an injury on the most injured within 6, Defense no help) and the **Westward Sweep** (it
  strafes the whole row of the most injured: 2 dice to everyone in it) can't reach inside, and The Flock beats at the
  shutters until they give way (12 damage; shut them again). Drawn in code; new Observation: Birds at the West Window.
- **The Night Hag** (2026-12-16; ★★★, Spiritual, 40 health, toughness 6, weak to iron and crystal; `src/game/hag.js`):
  the Old Hag who crouches on a sleeper's chest. **The Weight**: at the end of her turn she settles on someone on an
  unlit space (the most Weight first): −2 Movement and −1 Defense each, up to 3; at 3 they're **Smothered** (a Spiritual
  die each of her turns, Defense no help). A turn begun in the light sheds 1. **Ride the Sleeper** flies her 8 to the
  most-Weighted in the dark (2 dice, +1 Weight through Defense); **Snuff the Lights** darkens everything within 3 of her
  for a round. **Only an Old Woman in the Light**: on a lit space her toughness is 2 lower. **The Hag Stone** (one, Curio Shop), hung inside a building with any free die, keeps her out of it and off
  everyone inside, until she claws it to pieces (3 of her turns beside it). Drawn in code; new Observation: Tangled
  Bedsheets.
- **The Kelpie** (2026-12-16; ★, Spiritual, 14 health, toughness 5, weak to iron and salt; `src/game/kelpie.js`): a
  Scottish water horse. **Kill it or Bridle it.** A Gentle Nuzzle (or Mist off the Water) through Defense leaves the
  one hit **Stuck Fast** to its hide: it gallops up to 5 spaces for the shore with them at once, and on reaching it
  drags them **under**. From then the teammates have **2 turns between them** to pull them free (any free 4+, from
  beside them; the victim can try on their own turn too), or they drown. Holding someone it rolls no dice. The
  one **bridle** (Outdoor Store; it sinks if its carrier drowns) slipped on with a free 6 from beside it wins the night (not while you're stuck to it, and
  from 3 rounds after it rises). Drawn in code; new Observation: Hoofprints at the Water's Edge.
- **The Nachzehrer** (2026-12-16; ★★★, Spiritual, 30 health, toughness 5, weak to silver and fire, a raider;
  `src/game/nachzehrer.js`): the corpse that chews its shroud while its family wastes away. When it rises one
  investigator is drawn by lot, its **Kin**. **Chewing the Shroud**: while it sees the Kin within 6 it stays and chews,
  Shroud +1 (up to 4), each point +1 toughness; from 2 the Kin has −1 die until dawn. Walls, doors and investigators in
  the line block its gaze (guard the Kin, or hide them); then it comes for the Kin. **The Bell** swings over the Kin's
  row as it rolls and tolls on its turn: step out. **The coin**: beside it, an Obol and a free die of your Faith need (B 4+): Shroud to 0, no
  more chewing tonight. No damage past Defense, nothing that lasts past dawn, no healing. Drawn in code; new
  Observation: A Bell Tolling at Night.
- **The Erlking** (2026-12-16; ★★★, Mental, no health, toughness 4, weak to silver and Magic; `src/game/erlking.js`):
  the elf-king of the ballads, an **escort**. When he rises **the Child** waits at an Objective marker far from the
  Start: carry them home to the Start and be there from 3 rounds after he rises. He comes only for the carrier: each
  **Whisper** at them is +1 **Enchantment**, blocked or not (only the Child hears him). At 3 the Child is **Lured**,
  runs 3 spaces to him at once and 3 more each of his turns; beside him they are **Taken** (+1 toughness, another Child
  far off; the third Taken ends the night). **Calm**: anyone but the carrier, beside the Child, spends a free 4+ (−1).
  A blow through his toughness loosens his hold (−1, once a round). **His Daughters** stand on the road home: carry the
  Child through one and it's +1; anyone else walking into one disperses it. Drawn in code; new Observation: Small
  Footprints Leading Away.
- **The Ahool** (2026-12-16; ★★★, Physical, a raider, 40 health, toughness 4, weak to fire and iron; `src/game/ahool.js`):
  a giant Javan bat that **circles, then dives**. Aloft nothing can reach it. Circling, it picks its **Quarry** (the
  investigator outdoors farthest from their nearest teammate) and cries "A-hool!" at anyone beside them; then it dives,
  lands beside the Quarry and is **Down** until its next turn. A **Talon Dive** through Defense **Clutches** them:
  carried up to 4 spaces and dropped where they are most alone, unless a teammate beside them lands a blow through its
  toughness (or a fire or iron hit) first; not from range. A fire
  hit while it's Down **grounds** it for a turn. With everyone indoors it **slams onto a roof** (2 dice to everyone
  inside; only Long-range weapons reach it up there). Drawn in code; new Observation: Fish Bones on the Rooftops.
- **The Corrupted Yaksha** (2026-12-15; ★★★, Spiritual, 34 health, toughness 5, weak to fire and salt): its **grove**
  starts at its Lair and spreads 2 spaces a turn toward the nearest investigator, through walls (up to 20); each grove
  space costs 2 movement. **Cut the roots** (a die of your Fighting need; not the shrine, its Lair); **severing**: grove
  cut off from the shrine withers at once, 1 damage to it a space (toughness no help), and never regrows; fire blows at it burn the grove around it, salt withers it for good. **Strangling Roots** roots anyone it
  strikes on the grove (movement costs double next turn); **Root Surge** leaps the grove 3 spaces, striking and rooting
  whoever it claims; **Through the Trees** steps out of the grove beside the most injured. Dead, its grove stays as
  rough ground. Drawn in code; new Observation: Roots Through the Floor.
- **Attack tiers are counted** (2026-12-14): a star's bag must hold at least as many of each tier as the team has drawn
  (an Event's attack doesn't count), so a ★3 sibling's all-Normal bag is named after 4 Normals (the ★3 blind spot).
- **The Red Monarch** (`src/game/redMonarch.js`, 2026-12-06): the king of the redcaps (★★★★★). 22 health, toughness 8,
  2 dice, Piercing can't kill it; iron and holy take 4 health (+1 die at 1 and 3 hits), silence its court at 6.
  Iron-Shod Charge (Pursue 8, Attack 12), Flanking Hunt (Outflank 14, Attack 8), Muster the Court (a Goblin at the
  nearest free Investigation marker, 2 at most; else Area Attack 6 within 3). **Blood-Soaked Crown:** a turn it hurts
  someone it heals 2; a turn it draws no blood it withers 3. When it falls the win is secured: its Goblins run for the
  edge of the map, Retreat there and vanish 2 turns later, each taking 5 Obols of the bonus loot; the night ends when
  none is left. Evidence: the Redcap's exactly (the redcap family, 2026-12-10; its lair was an Unsettling Room). Drawn in code.
- **The Pack of Barghests** (2026-12-06, ★★★★): three Barghests (the card's `pack`: two more on the nearest road
  spaces, monsters.js spawnPack), each with its own Death Gaze, Stalk and Shadow Trap; the Barghest's escape
  objective. Evidence: the Barghest's exactly (the barghest family, 2026-12-10; its lair was a Hidden Cavern).
- **The Alpha Pack of Barghests** (`src/game/barghestPack.js`, 2026-12-06, ★★★★★): the Alpha and
  two Barghests. **Flush Out** (3-5): the Alpha closes in up to 8 on the building it values most (a crowd, a cleansed
  investigator near the way out, the hurt), then, with a wall of it within Mid range, drives everyone inside out at the
  door furthest from it and blocks every door of the building (25 health each). Track: Death Gaze off ⌛, Flush Out
  off ⌛, Flush Out off for good. Evidence: the Barghest's exactly (2026-12-10; it had an Uncovered Grave). Drawn in code (a bigger,
  pale-maned Barghest).
- **Attack tiers and monster families** (`src/game/attackTiers.js`, `src/game/minions.js`, docs/ATTACK_TIERS_SPEC.md,
  2026-12-10): every Attack Obol is still red, but has a tier set secretly by the hunted monster's stars:
  **Sluggish Attack** (1d6 − 2 damage, ★–★★ only), **Normal Attack** (1d6, as before), **Savage Attack** (1d6, then a
  ★ raider rises beside you: ★★★★ and up) and **Devastating Attack** (1d6, then a ★★★–★★★★ raider rises: ☠). The bag
  at 7 Attack Obols: ★ 5 Sluggish 2 Normal; ★★ 3/4; ★★★ 7 Normal; ★★★★ 6 Normal 1 Savage; ★★★★★ 4/3; ☠ 3 Normal 3
  Savage 1 Devastating. The Casebook's **Attacks seen** narrows the suspects (a monster fits only if its stars' bag holds
  every tier seen). Three **families** share all their evidence: werewolf (Malformed ★, Werewolf ★★★★, Prime ☠),
  barghest (Barghest ★, Pack ★★★★, Alpha ★★★★★) and redcap (Goblin ★, Redcap ★★★, Red Monarch ★★★★★): the Attacks seen tell
  the members apart, and all the evidence names a monster only when one suspect is left. A summoned raider (the hunt's
  own family member if the pool has one, else one of its Attack type) hunts the team at once, even before midnight,
  and must die before the night is won. New raider: the **Barghest Whelp** (★, Mental, 8 health, toughness 2, weak to
  salt and holy; summoned only, never hunted). Drawn in code.
- **Combat close-up** (designer, 2026-12-07; `src/play/play.js` closeUp): before any blow (an Attack Obol, a monster's
  strike, grab or swarm, an investigator's attack once the skill is used) the menus fade out, the camera dives in on
  the investigator being hit or doing the hitting (about 0.35 s, to 45% of its distance), then the animation plays;
  after it the camera eases back out and the menus return. Blows in a row go from one close-up to the next.
- **Breaking blocked doors** (2026-12-06): melee skill damage (Close reach, no projectile) can target a blocked door
  beside you; every point counts, no toughness (equipmentPlay.js hurtDoor). At 0 it is breached for good.
- **Two editions** (`src/app/edition.js`): `npm run build` is the **dev** edition (every setting, map, monster and
  the map editor, every look as a character outside the campaign, save slots, Restart, dev tools on the Characters
  screen and `window.__addSurvivor(stars)`); `npm run build:player` (into `dist-player/`) is the **player**
  edition: the default rules for everyone (only the display settings), the built-in map, Difficulty instead of a
  monster pick, Continue instead of save slots, and the rewards earned in play.
- **Survivors** (roster plan phases 1–2, `src/game/cards/survivors.js`): forty roster models from Blender are
  **templates**, looks with a sex, a name style (law and military carry their rank: "Detective …", "SWAT Operator
  …"; civilians are plain, now and then "Dr.") and, for law and military, the stats their role leans to.
  `generateSurvivor(seed, stars)` deals a new person on one: a random name in that style and random grades whose
  Power Level is about the fight's rank: ★ about D, ★★ C, ★★★ B, ★★★★ A, ★★★★★ S, ☠ S with an SS (designer, 2026-12-07: slow progression; the best stat above the hunt's rank only now and then: cards/survivors.js PEAK_ODDS).
  A civilian whose best stat has an **archetype** (five looks each: goths for Arcane, a site crew for Engineering,
  runners for Speed, doctors for Alchemy, reporters and detectives for Sleuthing, clergy for Faith, brawlers for
  Fighting, hunters and sport shooters for Marksmanship) wears one of its looks half the time (`ARCHETYPE_ODDS`); it changes no stats. A ★
  survivor is 8–12 points against the starters' 6–8. `node tools/survivors.mjs [n] [stars]` prints samples. Investigator models other than the
  seated four now load only when wanted (a seat, the Characters screen): 84 would be ~26 MB at start.
  On the board a survivor met in the night is drawn as the model they were dealt (fetched when they appear), idling,
  walking or running after their escort at an investigator's pace, and playing Death when they die; the code-built
  civilian stands in until it loads.
- **Quirks** (docs/QUIRKS.md, `src/game/cards/quirks.js`): afflictions on one investigator. Survivors may come with
  some (35% one, 10% two, 5% three); every death a character is brought back from (Resurrect in a game, a revival
  after it) adds one; at most 3, never pushed off. Shown on the mat. 31 quirks, each with a Power value calibrated
  from play (−4 to +2: helpful ones add Power; `tools/quirkImpact.mjs`, `tools/quirkPower.mjs`).
- **Cards and the character mat** (phase 5, `src/play/cardText.js`): every Equipment skill reads as its name, a
  line of chips (range, damage kind, dice, the requirement in words: "4 or more", "a 4 and a 6", limit), then a
  plain sentence. Its badged number shows with its stat badge(s) (one icon per stat, in the stat's colour); in a
  player's hands it's their final number, red when lower than printed, green when higher, and tapping it shows
  the working ("18 printed − 6 (Marksmanship D × 3) = 12"). Each character's **mat** (Team sheet, Skills sheet,
  character viewer): Power rating and Luck, every stat's icon, grade and modifier, and the rule Speed, Sleuthing
  and Engineering set at that grade. New game → **Characters**: who sits in each seat (picking someone already
  seated swaps them); their model, name and stats follow.
- **Character stats in play** (docs/STATS_AND_CARDS_SPEC.md; all five phases): each seat plays a character
  (`player.character`: Mikey, Dylan, Monica, Susan from the models' manifest), and the skill's grade in its stat
  moves the skill's one badged number: `max(1, printed + modifier × badges)`, modifier E −3 … B 0 … SS +3, so
  grade B is the game as it always played (`cards/characters.js` GRADE_MOD, `cards/equipment.js` STAT_OF,
  `equipmentPlay.js` scaledFx). Damage, Bind, Stock Strike, Close Gap and a chain's health scale; the stat comes
  first, then Stock Strike's bonus, doubling, toughness. The log shows the working ("5 − 2 (Marksmanship D) = 3
  damage"). **Mat rules** (phase 2, `src/game/stats.js`): Speed adds its modifier to the turn's steps (never
  fewer than one per Movement die); Sleuthing below B caps how far that investigator reveals markers (C 8, D 5,
  E 3 spaces), above B Investigate draws more Obols to keep the best (A 2 keep 1, S 3 keep 1, SS 3 keep 1 seeing the Event and Equipment cards first: a
  choice card), and Evidence is turned at random at E, while at S / SS turning a card also rules out 1 / 2 more suspects
  on the team's Casebook (never the real one);
  Engineering gives a door you nail or chain shut more or less health (Nail Shut 10, Lock 12 at B, ±2 a grade);
  Alchemy sets how many monster turns a Salt Circle lasts. Game settings → **Character stats** off = everyone B. Saves from before (version 5) keep playing
  as they were. `tools/playtest.mjs` seats the four characters; `STATS=0` turns stats off, `STAT_ONLY=speed` keeps only the listed stats.
- **Figures** (`public/models/manifest.json`, made in Blender: `tools/blender/`, docs/CHARACTER_RIGS.md): the four
  investigators (each with a movement style: male for Mikey and Dylan, female for Monica and Susan) and all
  thirteen monsters are animated models; each card ability plays its own clip. A monster's model is fetched
  only when it appears. The Hellhounds are one model copied into a pack; the Shadow People rise round a player
  only to strike; the Strigoi climbs out of a coffin at its Lair; the Adze's model is the cocoon.
  2026-12-19 (docs/BLENDER_ASSETS.md P1): the Malformed Werewolf has its model (10 clips, Leap for the ambush), the
  starters ten cutscene clips (drag, dragged, aim, flashlight, kneel, lie, stumble...), and the props for the
  tutorial's scenes are in (close-up altar, revolver, flashlight, glass burst); all of them now play in the rescue and homecoming cutscenes (new steps `grip`, `shatter`, a move's `gait`,
  cast `model` / `holds` / `beam` / `replaces`).
  Next: **docs/SKILL_ANIMATIONS.md**, the plan for a clip (and a prop in hand) for every Equipment skill, board
  action and active synergy: 42 skill clips and 12 action clips in a shared library, a hand-prop kit, in 6 phases.
  Phases 0 and 1 are in (2026-12-20): the shared library `investigators/skill-clips.glb` (Swing_2H, Stab_1H,
  Shoot_Pistol, Present, Hold_Up, Bandage, Search_Low, Pick_Up) and the hand kit `props/hand-kit.glb` (revolver,
  flashlight, bat, knife, medkit); a skill now plays its clip with the card's prop in hand (the flashlight put away
  for two-handed clips), investigating plays Search_Low and picking things up Pick_Up. Review: Extras → Cutscenes →
  Skill clips, or `node tools/skill_sheet.mjs`.
  Phase 2 is in too: 12 attack clips (one-hand swing, overhead chop, shouldered long gun, overhand throw, reload,
  spray, stock jab, spear lunge, chain choke, bolt-cutter squeeze, slingshot, flare into the sky) and 18 more prop
  shapes (crowbar, machete, axe, sledge, long gun, crossbow, spear, flare gun, bottle, brick, jar, chain, spray can,
  extinguisher, nozzle wand, bolt cutters, slingshot, torch).
  Phase 3 too: 17 support and self clips (pray, cast, read aloud, sprinkle, ring, shout, drink, brace, veil, fidget,
  pour a circle, set a trap, hammer a nail, chain a door, pry, crank, tug) and 21 more props (crucifix, open book,
  beads, bell, singing bowl, lantern, candle, pouch, shaker, relic, cards, charm, mirror, pocket watch, wand, cane,
  aspergillum, megaphone, boombox, riot shield, Hand of Glory).
  Phase 4: board actions, synergies and the TOC animate too (hand over, duck into hiding, shoulder-barge a door,
  reach up, bow, tinker, stare, push, beckon, the TOC's radio, the Fetish's sacrifice, plus reused clips for the
  monster verbs): a successful action plays its clip on the actor (and the teammate, for a hand-over).
  Phase 5: the signature clips (chainsaw rip, harpoon reel, bow draw, poppet pin, sabre parry, hip fire, fencing
  lunge) and models of their own for the 7 legendaries and the one-off cards (`props/signature-props.glb`).
  Polish: reworked barge, stare, stab, hold-up, pry and hip fire; new lantern clips (`Lob`, `Raise_Lantern`); props
  grow into the hand and shrink away at a clip's ends; `tools/prop_clip_check.mjs` finds props going into the body.
- **Marker layouts** (`src/core/markerLayout.js`): New game → **Markers: Default / Random** (shown for maps with a
  seed list). Default is the map's own placement; Random deals every marker somewhere new from one of the map's
  layout seeds (`src/maps/hawthorn-bend.layouts.json`, 1000 seeds made by `node tools/markerSeeds.mjs`).
  Objective markers stay in their building (outdoors: their stretch of the same ground, so their site holds);
  keys stay in their building (a key opens that building's doors) and never land behind the door they open.
  A seed is kept only if every building and every locked room holds a marker and every marker can be reached;
  `tests/markerLayout.test.js` re-checks the whole list (rerun the tool after editing the map). The dealt map is
  the game's map, so saves keep the layout. `tools/playtest.mjs` with `LAYOUT=random` plays on random layouts
  (expert 4-player: 74% wins on the default layout, 79% on random ones, 312 games each).
- **Sound** (More → Sound: on/off, volume, night ambience): every sound has a name and plays a code-made
  placeholder until a recording is listed for it in `public/sounds/manifest.json`; the night (wind, rain,
  and after midnight a drone and far thunder) loops under the title and the game. Phones start it on the
  first tap. All of it, with every name and the rules for the real files: `docs/SOUND.md`.
- **The end of a game**: a window says how it went (**The investigators win**, **Everyone is dead**, or **Lost in
  the night**, with the rounds played and how many fell) and asks **Play another round?**: a fresh night on the
  same map with the same investigators, bots and monster setting, or **Look at the board**, or **Quit to title**.
  Looking at the board, a **Game over · Results & new game** pill at the top brings the window back.
- **Extras**: **Characters**, the **Card viewer** and the **Map editor**.
  - **Characters** (play/characterViewer.js; data in game/cards/characters.js): the collectable investigators.
    Each has a grade in eight stats (Fighting, Marksmanship, Arcane, Alchemy, Engineering, Sleuthing, Speed, Faith),
    from E (worst) through D, C, B, A, S to SS (best); the overall grade is their average. Built for a long list: a
    table (a row per character, a column per stat): tap a heading to sort, set a column's Min to keep only
    those at that grade or better (filters combine), search names; the picked row shows in full with their figure
    turning on a stand (render/characterPreview.js, the game's models). Adding a character is one entry in
    the data file (`model`: their id in public/models/manifest.json, if they have a figure). Mikey, Dylan,
    Monica and Susan have random grades with C at the top and D on average. **Faith** (2026-12-03) is the
    eighth: the badge on Rites and the Ninth Nail's minimum grade (Mikey D, Dylan D, Monica D, Susan C: each starter
    at 8 Power points, D on average; a starter on an older roster takes their card's, anyone else saved before it is D).
  - **Card viewer** (play/cardViewer.js): every card in the game by deck (Equipment, Monsters, Events,
    Mindsets, Alchemy, Evidence), as tiles; tap one to see it in full above them. Evidence cards say which
    monsters leave them. In the developer edition each Equipment, Monster, Event and Mindset tile has an **On/Off**
    switch (and All on / All off): the same setting as Settings → Cards in the game (`config.deckCounts`), so a card
    switched off stays out of new games.
  - **Map editor**: the planner described below, exactly as before (⌂ in its panel goes back to the title).
- **Equipment rarity** (cards/equipment.js `RARITIES`; a card's `rarity`, default `common`): shown only as the
  colour of the frame around the card, wherever equipment shows as a card (Skills → By item, Scouting, Care
  Packages, the Card viewer): Common white, Uncommon green, Rare blue, Epic purple, Legendary orange. Every
  card is Common for now.
- **Game settings**: the rules settings (Obols, slots, turn length...), the defaults for new games.

**Scouting** (the start of every new game; Game settings → Start → Scouting turns it off): someone got
here first, and what they gathered was left at the edge of town. How it went depends on the night's monster's
**difficulty**, 1 to 5 stars on its card (`stars` in `src/game/cards/monsters.js`), set from the expert bots'
4-player win rate. **The rule (designer, 2026-12-06):** a monster's rating is the lowest team grade that beats it
75% of the time (teams of four, every stat at that grade, no TOC): 1★ D, 2★ C, 3★ B, 4★ A, 5★ S, and 1 Skull (☠) SS.
Every card was re-rated by it on 2026-12-06 (the full D-SS run in docs/BALANCE.md, with the bigger runs for the
Prime Werewolf, the Goblin and the Alpha Pack). Difficulty isn't evidence: the stars only show when the monster's identity comes out (on its card,
with its name), and in the card list under Game settings. The Scouting screen shows only the story
(`SCOUTING_STORY` in rules.js): 1 ★ whoever called us left supplies; 2 ★ somebody left in a hurry; 3 ★ a
scouting team found this much before things got too hot; 4 ★ paid for in blood; 5 ★ a slaughter, the
equipment pulled out by remote arcane manipulation. Players + 1 Equipment cards are drawn from
the deck, dealt face down and turned over; the investigators take turns in seat order, each tapping a card
and **Take**-ing it into their Skills (marked "From Scouting"). Once everyone has chosen, the card left over
is shuffled back into the deck and P1's first turn begins. Rules: `newGame(board, { scout: true })` starts the
phase (`state.scouting`: the offer, the order, who took what) and the `scout` action takes a card.

In a game the editor's tools are hidden and everything you press is in the **dock** along the bottom
(`src/play/sheets.js`, `panels.js`): a status line, four menus and the big action button.

- **Team**: everyone's place, white dice, injury pips, Obols and conditions, plus the log. Tap a player for their
  injuries in full (and a shortcut to their Skills).
- **Skills** (`I`): the Equipment skills and Alchemy, in two tabs. Its badge counts the skills the current
  player can use **right now**. The Skills tab has two views: **Ready first** groups every skill into **Use now**
  (with the dice that work already picked: lowest first, so the high ones stay for moving), **Almost** (one thing
  missing: roll first, a monster out of range, an Obol short...), **Not now** (used up, someone else's turn, no
  monster on the board) and **Automatic** (Lunge, Sacrifice); **By item** is card by card, each skill with the
  same reason under it. Alchemy lists the recipes you can craft first. The check is `src/game/skills.js`
  (`skillStatus`): it picks dice and a target, then tries the action on a copy of the game with the rules
  themselves, so it never offers something the rules would refuse. ✋ skills (resolved at the table) can only
  be checked for dice and Obols.
- **Case** (`C`): the Casebook and the Field Guide. A dot means new evidence.
- **Camera: Board / Shoulder** (More, or the **O** key; remembered): Board is the usual view from above and behind.
  Shoulder looks down 25° at whoever is up from ~13.8 m up and ~27 m behind (twice the first version's distance,
  2026-12-14); it moves along the middle
  of their cell (not every sidestep) and swings round behind them as they move and at each turn (in between, one
  finger or left-drag turns the camera round them to look around, two fingers or right-drag move it across the map,
  pinch zooms; no green squares on the ground: choose with the pad). Everything over the board is compact there:
  small chest-height marker badges and rings, slim monster routes with half-size labels, smaller light/turn rings
  under the figures, thinner bot trails, and a smaller dock and dice tray. Inside a building it rises to look down, slightly tilted, on about 4 x 4 cells round them, and the
  building's name fades in and out. Fork choices there are one compact row (Left / Ahead / Back / Right) above the
  dock; the dice tray folds to its pill and the round summary closes while it's up.
- **Map** (the icon top right; stays open until tapped again, remembered; `src/play/minimap.js`): a see-through,
  north-up map of the whole board across the top: walkable ground (spaces no one has seen yet darker; stranded cells left dark), walls, windows,
  doors (locked: amber; blocked by the game: red), every marker the team has seen (hollow once used), Hazards and
  traps, townsfolk, the investigators (arrows), the monsters and the camera's view. The Global event in play shows
  by name (tap for its card). Tap an investigator or a monster to send the camera there.
- **More** (Esc opens the full game menu): Tap to go / Quick / Tactical movement, Follow camera, Follow streets, the view
  controls (layer, camera, labels, quality), **Game settings, Save game** (3 slots), **Load game, Restart this
  map, Quit to title**.
- **The action button** does what comes next: **End turn** (Tap to go); with Quick or Tactical movement, **Roll**, then
  **Move** (the dice slotted), then **End turn**.
- **Tap to go** (designer, 2026-12-22; the default movement; docs/PACE.md, `src/play/tapMove.js`): the dice roll by
  themselves, every space in reach is lit, and a tap walks there. A slim bar over the dock shows the dice, the **stance**
  (Run, Balanced, Guarded: which dice move and which guard; switch at any stop, and every die not yet walked with or locked
  in by investigating is dealt again, the lit area growing or shrinking to match. Guarded keeps back the lowest die that
  matches the worst attack coming (an Attack Obol's 6 for a walk that ends on an unsearched marker), `reservedDie` in `src/game/autoDice.js`: skills use the others, and spending it warns first) and Defense; the action button is **End turn** (dice in hand
  then guard). The view from above shows at most 13 spaces across (`TOP_WIDE` in `src/play/play.js`); drag to see
  farther. Tap the dice in the bar for the full tray, to slot by hand. The tutorial teaches it.
- **Orders** (designer, 2026-12-22; docs/PACE.md, `src/game/orders.js`, `src/play/orders.js`): you play one investigator and
  tell the companions what to do (📣 Orders): search here, stay with me, guard me, bring me a card or an Obol. Free, at any
  moment. They save their own lives first, ask you only at big moments, and any of them can be taken over and handed back.

**Monster tracker** (`src/play/monsterTracker.js`): from midnight, a compact strip at the very top shows the hunted
monster's health (a bar and the number), its toughness right now (the printed value struck through beside it when
lowered), and its weakness track as a thin line of dots: one dot per weakness hit, a circle where an effect triggers
(filled once it has), the purple ∞ circle for an any-time effect; the weakness elements are tiny symbols at the left.
Tap a circle for a small window with its effect. The objective is folded away underneath in very small type. The
Shambler's circles are its path of different elements; the Lesser Rakshasa's weaknesses show "?" until the Library. The
clock sits at the strip's left, and the monster's actions run along its bottom (who is in danger first; tap for the
card text), so the separate clock and actions banner step aside while it is up: one compact source for the night's fight.

**Messages** (`src/play/feed.js`): every line the game logs is kept, but only what stands out pops up
over the board, above the dock: a marker touched (key, dice, Research, Investigation, Obols, evidence), an
attack on a player, an attack on a monster, a death (or a fall the Sacrificial Fetish could undo), skills
used, Alchemy, objective steps and midnight. Rolls, moves and turn changes stay quiet. Every player reads
the same lines: they come from the game's shared log, not from whoever's device or turn it is. Colours:
white on dark red a death, red the monster's actions, purple damage to a monster, gold objectives, teal evidence and
Obols, green skills and Alchemy, violet the night. Each fades after a few seconds. The 💬 button in the dock's status line
opens the recent history (every line, quiet ones too); tapping it again closes the history and turns the
pop-ups off, and once more turns them back on. The full log is under Team.

**Monster health**: a ring at the monster's feet, the bright arc its health left (green, amber, then red)
and the dim red arc what it has lost, with "6/10" beside it; each hit floats its damage up from the monster.
Monsters with ∞ health have no ring.

Each menu opens as a sheet over the board just above the dock, one at a time: tap its button again, ✕, or drag
its top edge down to close it. A phone held sideways gets the dock as a strip down the right edge, with sheets
beside it.
The game **autosaves at the start of every turn**. A save holds the whole game state (including the dice's
random-number state, so it continues exactly) and a copy of the map, so it still loads after the map is
edited or deleted.

**Your editor board is never touched by a game.** A game's map is loaded onto the board only while you play;
the editor's own board is set aside (it is autosaved in this browser as always) and comes back when you
return to the map editor. The editor's **Play demo** still test-plays the editor's board directly.

**My maps** (File section of the editor): name the current board and save it; saved maps appear in New game.
**Open** puts a saved map on the editor's board (Undo puts your previous board back).
**Copy** saves a duplicate of one of your maps ("Name (copy)"). Under **Built-in maps**, **Open a copy** puts
Hawthorn Bend on the board without touching the built-in one; the name field then reads "Hawthorn Bend (copy)",
so saving never overwrites anything. To change the built-in map, tweak the copy and send its **Export JSON**.

The built-in maps are the designer's own boards, **Hawthorn Bend** and **Elderwood Manor** (a hilltop creepy
mansion above wooded trails, a hermit's cabin and a strip of town), and **Cape Lament**, Claude's design
(2026-12-14; see below). `maps-src/<map>.export.json` is the file
exported from the editor (File → Export JSON). To update one, export the board again, replace that file, and run
`node tools/import-map.mjs <hawthorn-bend|elderwood-manor>` (or pass the exported file's path after the name); it
writes `src/maps/<map>.json` with the built-in name and prints the Ready to play? report. Then run
`node tools/markerSeeds.mjs <map>` for its random marker layouts. A built-in map shows in New game only once it is
Ready to play and has layouts. Playtests take `MAP=elderwood-manor` to play it instead of Hawthorn Bend. A locked
room no key on the map can open (its building holds no key) is sealed: the random layouts leave it empty.

**Cape Lament** (24 × 22, Coastal bluff elevation): a fog-bound fishing town on the Oregon coast, 1994. It is
written out as a plan in `tools/build-cape-lament.mjs` (one character a space, plus its buildings' doors, windows,
locked rooms and markers); `node tools/build-cape-lament.mjs` writes `maps-src/cape-lament.export.json`, then
import it and deal its layouts as above (`cape-lament`). Or open a copy in the editor and change it by hand.
- **The Pacific along the whole west edge**, the swells rolling in and breaking on the long beach (driftwood,
  kelp, dune grass, three sea stacks offshore, the trawler *Marianne* driven up the sand), and past the board's
  edge the open sea instead of the forest ring.
- **The harbour cuts the town in two.** Three ways across: the Highway 101 truss bridge (three spaces of open
  deck, the fast way and a choke point), the sandbar at the bay mouth (a ford out on the beach, far from
  everything) and the trail round the bay head through the shore pines (the long way).
- **The van comes in from the east** on Front Street, the waterfront: the cannery on its pier, the bait shack,
  marine supply, the Rusty Anchor tavern, the curio shop, the market and the pharmacy; the clinic, the funeral
  home and the apartments a street back; the trailer park in the pines.
- **North of the bay**, on the cliff top: the Seamen's Chapel and its windswept cemetery, the hotel, the library,
  the gas station and the espresso stand on 101. **The lighthouse** stands at the end of a dead-end trail out on
  the headland: the farthest, most exposed place on the map, its beam sweeping through the rain.
- **Walkable only where it's meant to be** (2026-12-14): one-space lanes (the highway, Front Street, Harbor Road,
  Bay Street, the headland trail and cemetery path, the bay-head trail, the beach, an alley between the market and
  the pharmacy) and three short spurs that lead somewhere (the Unmarked Grave, the chapel doorstep, the cannery
  pier); every space between them is blocked, and the highway is barricaded where it leaves the map. A loop on the
  headland (Bay Street, the cemetery gate, the headland trail, the beach) and the chapel itself (side door in, front
  door out) are the shortcuts.
- Every site the monsters use (all 22 can be drawn), 23 Investigation spots, two sealed rooms (the chapel's bell
  stair, the tavern's storeroom) with Equipment, three keyed rooms (hotel, clinic, funeral home).

## Cards

All the cards from the card PDF are in the game as data (`src/game/cards/`): **44 Equipment** cards
(`equipment.js`: each ability's range, damage kind, dice cost, requirement and Reload / 1️⃣ / 🔗 limit, word for word),
**38 Event** cards in six categories (Event, Decision, Cursed Object, Hazard, Opportunity, Global) and
**6 Mindsets** (`events.js`). `requirements.js` reads the bracketed die requirements ([4+], [12], [11-],
[1,2], [2-3], [2, 5+], [Any], [2x Target's 🎲]).

**Decks** (`src/game/decks.js`): each new game shuffles an Equipment and an Event deck with the game's seeded
dice; they are part of the saved game. An **Equipment Obol** draws an Equipment card into the investigator's
inventory, and the Alchemy "Draw an Equipment card" recipe draws from the same deck. An **Event Obol** draws
an Event card, shown and logged; a **Global** event becomes the one in effect (shown beside the clock) until
another Global replaces it. **Mindsets** are shuffled into the Event deck: drawing one gives it to that
investigator (shown in the title of their Skills sheet), replacing any Mindset they had.

**The play deck** (2026-12-04): a game doesn't use the whole Equipment pool (99 cards). Once the monster is chosen it
deals a deck of 50 (Game settings → Play deck; "Every card" turns it off): 35% non-elemental, the rest spread over the
six elements, the monster's weaknesses weighted 1.5× (a slight lean: its weakness is a little likelier to turn up).
Within each share rarer cards weigh less, and less again for a weaker team (by the team's average overall grade), so
a D team still sees the odd Rare or Legendary and an S team sees them often. The deck's make-up is hidden from the
players. 28 elemental cards were added to give every element 10+ cards (silver, salt and Magic +7, holy +4, fire +3).

**The designer's picks** (2026-12-04): Silver-Wire Garrotte, Silvered Pocket Watch (Stop the Clock: cancel the monster's
next declared action; Wind the Watch on a 6), Saint Michael's Lance (Legendary: Smite the Serpent, attacks +2 for the
round, double on a Demon), Wand of Rowan (Arcane D), Hand of Glory (Arcane C: unseen, still free to move),
Necromancer's Grimoire (Legendary: Word of Unmaking), Sledgehammer, Bug-Sprayer Flamethrower (Alchemy or Engineering C),
The Pyre-Keeper's Torch (Legendary: Firewall, Inferno), Hunting Bow, Riot Shield (Cover: defense for a teammate) and Bear
Spray. A skill's stat requirement can name two stats (the better counts).

**The Event play deck** (2026-12-04): like Equipment, a game deals its Event deck rather than using the whole pool:
40 cards (Game settings → Event deck; "Every card" turns it off), **10% Globals, 10% Mindsets, 80% the rest**. Globals
and Mindsets are kept a small part of the deck, so a share short of cards isn't topped up from another: while the pool
has 5 Globals, 6 Mindsets and 33 other cards, a game deals 4 + 4 + 32 = 40 (`decks.js dealEventDeck`).

**Events in play** (`src/game/eventPlay.js`). The card pops up; if it needs a choice (Decisions, optional "Can"
Opportunities and Cursed Objects), the turn pauses until **the drawing character** chooses (alone):
- **Survivors in the night** (`rescue.js`; designer, 2026-12-04): the Survivor cards (Injured, Cowardly, Insane,
  Trapped Survivor, Shaken Nurse) put a person on the map, too scared, insane or injured to move. **Live** pays the
  card's up-front cost for its benefit, and they follow the player (shown at their heels; handed to a teammate on the
  same space from the Skills sheet). Within 5 walking spaces of the van and in sight of it, they break away and run
  there: a **Live**. A hit that gets through their escort's defense (or the escort's death) kills them: a **Die**.
  **Die** leaves them where they were found (a Die at once); from midnight a monster's pursuit can go for them, and it
  kills any it reaches. Brought to the van, they **join the roster after a win** (none after a loss), with the name
  they had on the night and grades from the hunt's stars, after the hunt's own survivor. The expert bots escort a
  survivor to the van when it's within 20 spaces, and don't search on the way. A survivor is dealt in full when met
  (stars rolled then, 1★ 50% / 2★ 35% / 3★ 15%, not the hunt's: those would hint at the hidden monster), and **the
  finder's Sleuthing reads them** for the whole team, fixed at that first meeting: **B** their overall rank, **A** +
  their two best stats, **S** + every stat, **SS** + quirks and synergies; below B, only their name.
  Shown on the choice card, in the log and on the Skills sheet; the rest stays hidden (publicState).
- **Survivors, round two** (designer, 2026-12-04; docs/SURVIVOR_CARDS.md): 13 more Survivor cards, each with a
  twist while in tow (`rescue.js SURVIVOR_SPEC`): the **Lost Child** (no investigating; out of the deck since 2026-12-24, as
  are the Twins: no playable children), **Wounded Deputy** (gives a gun; a hit
  kills him only on 1-3), **Drunk Groundskeeper** (a Key; −1 movement), **Priest at the Altar** (a Holy card;
  Spiritual hits −1), **Ranting Prophet** (2 suspects ruled out; at midnight the monster heads for him), **Elderly
  Couple** and **Frightened Twins** (two survivors each; the Twins open a Hidden Passage), **Night-Shift Mechanic**
  (a Decrepit Truck), **Barricaded Shopkeeper** (his shop becomes a Safe House; he stays inside, a Live at the end if
  it stands), **Doctor on Call** (heals now, and her escort once), **Possessed Neighbour** (Evidence; a coin at
  midnight), **Sleepwalker** (walks to the van on his own; any hit next to him kills him), **Escaped Inmate** (stops
  one monster attack; may run off in the dark). **Safe places** besides the van: a **Police Cruiser** (a second van),
  a **Safe House** (lost once a door of it is breached), the church (**Church Sanctuary**, Global), every lit building
  (**Emergency Shelter**, Global), a building boarded up after midnight (Wooden Boards), a **Hiding Spot** (hide one
  survivor in it). **Searchlight** (Global): the van's run is 10. **Help**: Rescue Helicopter (after midnight, lifts
  everyone within 3; before, a patrol), Volunteer Firefighters (a Die becomes a Live), Guardian Angel, Adrenaline,
  the **Shepherd** Mindset, Protective (spends its defense to spare them), Police Patrol after midnight (takes one left
  within 5 to safety). Stats: Speed A+ makes the run 7; Alchemy B+ halves the Injured Survivor's cost and rolls the
  Insane one's hit −2; Faith B+ makes the Priest and the Possessed Neighbour free. Equipment: the Flare Gun's
  **Signal**, the **Megaphone** (calls back those left behind within 6), the **Stretcher** (spared one hit; −2
  movement), the Riot Shield's **Cover** (covers their survivors too). The expert bots take survivors to the nearest
  safe place within 20 spaces and use all of it.
- **The survivors' tally feeds other cards** (designer, 2026-12-04): **Police Patrol** advances the clock ⏳, or ⏳⏳ once any
  survivor has died; **Grateful Townsfolk** gives an Obol per survivor who Lived (up to 3); **Survivor's Guilt** is
  a Mental hit plus one more per survivor who Died (up to 3 more); **Survivor's Testimony** reveals Evidence if any
  survivor Lived; **Town in Panic** (Global) makes Attack Obols hit 1 harder while more have Died than Lived;
  **Distant Screams'** −2 holds only while no one has Died.
- **The clock** moves forward or back (Police Patrol, Bumped Shelf's Hide, Enigmatic Hourglass, Message Cypher,
  Wooden Boards); never from midnight on. **Chalk-Scrawled Narrative** reveals all evidence and ends the turn on
  the last turn before midnight.
- A **Hiding Spot** is a real object where it was found (a wardrobe, crates under a tarp, a confessional, a laundry cart, a cellar hatch); whoever hides in it is out of sight, their name above it. It's left ajar, and once used up it stays there, open and empty.
- The **Decrepit Truck** is a model of its own: they climb in at its door, the engine coughs twice and catches on one headlight, and its wreck stays where it died. Doors boarded up after midnight show their planks for that round.
- **Hazards** appear on the space where they were found (a real hole, water, lamp, thicket or ring of ash; hold a finger on it for its rule) and affect players and monsters,
  but not the player who found them until they move off: **Sinkhole** (entering costs 5 moves), **Flooded Out**
  (moves cost double within 1; a monster loses a step per flooded space, unless it floats (Incorporeal, the
  Banshee); a water dweller, whose evidence is Drag Marks to the Water (the Kappas, the Ushi-Oni, the Lantern Man, La Llorona, the Kelpie), moves 1 space further through it), **Overgrown Brambles**
  (entering ends your movement; a monster is held up once and tears them apart; Incorporeal drift through; health
  6, cut down with Fire or a bladed skill: Chop, Slash, Rip, Snip; the clue Roots Grown Overnight covers its space
  in just the same way), **Flickering Lights**
  (Physical damage within 4 ignores your lowest defense die), **Consecrated Ash** (eases a player's Spiritual
  injury; stuns Incorporeal and Semi-Corporeal monsters).
- **Traps** laid by players only affect monsters crossing them: Coil of Razor Wire, Rusty Bear Trap (optional;
  Corporeal immobilized a turn, Fae two), Deadfall Trap, Bonfire (🔥), Summoning Circle (pulls a Demon in and
  binds it). Monster damage goes through toughness and counts weakness hits. **Traps and teleports**: a trapped
  monster that uses a teleporting skill (Swoop, Perch, Shadow Trap, Curseblood Ritual, Infatuation, Illusory Allies'
  swap) leaves the trap, unless it is weak to the trap's element (Rusty Bear Trap Iron, Consecrated Ash Holy;
  `monsterTurn.js` trapHolds). Choke's one-turn hold still stops a teleport.
- **Doors**: Nailed Shut blocks the building's doors; Roof Collapse blocks the nearest (take 💥 [P] to get
  through it this turn); **Lockdown** locks every door until the drawer's next turn, and touching any Key space
  meanwhile unlocks every door for good.
- **Globals** (one at a time, shown beside the clock): **Power Outage** turns every light off, the clocktower
  included (vehicle headlights stay on; the board goes dark, and lit slots follow); Bright Moon (Mental and
  Physical rolls −1; +2 Physical against a Beast); Strong Winds (starting outside: heads doubles your movement,
  tails costs a movement slot); Lightning Storm (ending your turn outside: tails, 💥 [P]).
- Others: Spirit Board, Insane Survivor and Message Cypher reveal Evidence; Ominous VHS and Injured Survivor
  expose what Investigation spots hold (investigating there takes it); Tarot Cards play three more events then an
  Evidence card; Haunted Portrait clears your injuries but shuffles in a curse that kills whoever draws it; Fall
  Through, Cowardly Survivor and Wooden Boards investigate again; Distant Gunshots negates Attack cards and
  Distant Screams avoids attacks for the rest of the turn.
- 💥 [P]/[M]/[S] on a card is one die of that type, defended as usual.
- **Steps a monster loses** to a trap or hazard (Razor Wire −5, Sinkhole −4, Flooded Out −1 a space) come off the
  end of its walk: it stops short (fixed 2026-12-04; before, it skipped spaces mid-path and still arrived).
- **The expert bots judge Event cards** (bot.js judgeEvent, 2026-12-04) instead of taking every one: Message Cypher
  only with 5+ rounds to midnight and Evidence still hidden, Chalk only in the last 2 rounds, Tarot and Spirit Board
  only while Evidence is needed, Haunted Portrait only when hurt, Cowardly Survivor's Live only with weapons to spare,
  and so on.
- **Mindsets**: Reckless and Mighty double your equipment damage (Mighty: a weapon breaks after one use);
  Reckless can't slot defense; Rushed doubles movement and counts defense dice at most 3; Meticulous can
  investigate a spot twice and counts movement dice at most 4; Protective lends your defense to a teammate in
  Close range. Curious: once an Event drawn while investigating is resolved, "Keep investigating?" asks
  (when you have a Defense die and the bag isn't empty); yes spends your lowest Defense die and draws another
  Obol at the same spot (another Event asks again).
- **After midnight** the clock has stopped, so the clock cards switch to their midnight versions (shown on the
  card and in Cards in the game): **Message Cypher** spends two rolled dice to trigger one of the monster's
  weakness effects; **Wooden Boards** ends your turn and boards up the doors (the monster can't use a door within
  3 spaces this round); **Bumped Shelf**'s Hide ends your turn and the monster can't target you this round;
  **Enigmatic Hourglass** heads cancels the monster's next declared action; **Police Patrol** lures the monster's
  next move to its spot (unless a survivor has died: then it doesn't come); **Chalk-Scrawled Narrative** triggers
  two weakness effects, but you skip your next turn. Trap durations (⏳) count rounds and work as before.
- Still played at the table: Hidden Passage, Peculiar Mirror, Decrepit Truck, Hiding Spot (travel).

**Using equipment** (`src/game/equipmentPlay.js`): any time during your turn, open **Skills** in the dock
and tap **Use** on a skill (Ready first lists the ones you can use now, with their dice already picked). Pick its dice from your free rolled dice (their total must meet the bracket), and a
target if it needs one (monsters within the skill's range: Close 1, Mid up to 2, Long 3 or more only;
teammates in your space for heals like the Medical Kit). Obol costs (◉) take any colour.
- Damage: the slotted die, the dice added, or a fixed number, minus the monster's **toughness** (unless the skill
  ignores it); the rest comes off its **health**. A monster immune to the skill's element is not affected at all.
- **Weakness track**: every hit with one of the monster's weakness elements counts; at each number on its card
  the effect happens once. The game plays −toughness, −die, −HP, Disable [ability], Interrupt, **Reset
  Curseblood Ritual** (Skinwalker: the ritual count back to 0) and **Trigger Regret** (White Lady: Regret
  strikes at once, after the skill that set it off); Banshee's Grounded until next Perch is announced (it
  waits for Perch).
- **Monster abilities added with them**: the Skinwalker's **Curseblood Ritual** counts (shown on its row as
  Ritual n/3); the 3rd sets off a Global Attack (10) and the count starts over. The White Lady's **Regret**
  is an Area Attack on every player inside her building (outside a building: everyone indoors); its Unblock
  waits for Infatuation's Block. The Banshee's **Swoop** lands beside the nearest player before it attacks (no discard undoes it now).
- Effects on the monster last until it has acted at the end of the round: toughness down, Bind / Gaffe
  (−5 movement), Choke (immobilized; needs twice its action roll), Seal (attack halved), Blind (next attack
  rolls 1), Powerful Flashlight (damage dice above 3 count as 3), Stock Strike (+3 to the next attack on it).
- On yourself: healing, bonus defense (typed, until your next turn), refreshed dice (back with a new value,
  ready to slot), raising other dice, +movement, Purity Seal.
- **Reload** (a bullet icon): every firearm and crossbow skill (both shotguns, Breach included, the Compact
  Revolver, the Hunting Rifle, the Eccentric Crossbow and the Flare Gun). Firing empties the skill: it becomes
  "Reload <skill>" with an empty-cartridge icon, one die [4+]. Reloaded, it fires on that player's next turn; with
  a 6 it's a quick reload and fires again right away. The crossbow's Retrieval is now **Flighted Bolt** (Long,
  two dice [4-], 6 damage through toughness; it reloads too). (equipmentPlay.js `abilityAt`; the bot quick-reloads
  with a spare 6 when it has a target, and otherwise reloads once it has moved.)
- **Dice archetypes:** *precision* skills (aimed shots, thrown weapons, stabs) need precise **low** rolls and deal
  fixed damage: Sniper Shots 🎲🎲🎲 [4-] 18 through toughness, Center Shots 🎲🎲🎲 [8-] 10, Controlled Shots
  🎲🎲🎲 [8-] 9, Piercing Tip 🎲🎲 [3-] 5 through toughness, Flighted Bolt 🎲🎲 [4-] 6, Javelin 🎲🎲 [4-] 10,
  Direct Impact 🎲🎲 [4-], every Pierce 🎲 [2-3] 5. *Strength* skills (swings, smashes) need high rolls. *Spells*
  are powerful but need dice of specific values, sometimes two or three different ones.
- **1️⃣** once until refreshed; **🔗 breaks**: the card is discarded.
- **Objective sites**: each Objective marker stands for a site: the type of the building it is in (Buildings
  tool), or one picked in Markers → Objective → Site. A site type always has the same fixtures (the Church: a Votive Candle Stand and a Holy Water
  Basin). Each monster's objective script (`src/game/objectives/scripts.js`) names the sites it needs: a map
  missing one has that monster disabled (the Markers panel and Ready to play? list which and why; it's never
  drawn there). When the monster is known (midnight, or named early), only its own sites appear on the board
  and stop the pawn (none for a plain Kill), and the Casebook lists its objective's steps and where each site
  is. The Adze's victims lie at the Hotel, the Bar and the Hospital. Finding all five pieces of evidence
  (three Observations, the Lair, the Attack card) identifies the monster before midnight: its objectives
  appear and work on them can start. The New game screen greys out monsters the chosen map can't host.
  Sites: Hotel {1}, Boutique {3}, Bar {5}, Curio shop {7}, Church {9}, Funeral parlor {11}, Hospital {13},
  Outdoor store.
- **Objectives the game plays** (`src/game/objectives/verbs.js`; the others still use the Casebook's
  Objective achieved): **Shadow People**: step on the Church to take a lit candle (one each at a time), carry
  it to the Lair; one candle per investigator wins (1 to 4). Ending your turn in the dark with a lit candle
  flips a coin; tails, it goes out (Discard Fire & keep candle lit is offered then); relight it at the Church.
  Candles never go out inside the Church, and starting or ending a turn on the stand relights one. A lit
  candle gives its carrier +1 Defense. Umbral Stab strikes at most once a move (the first lit space entered).
  The Missing-person memorial landmarks become optional objectives (a pale blue flag with a candle, not the red
  one) where a candle that went out can be relit for an Obol (the kind you hold most of): stepping onto a space
  sharing a side with one asks (once per memorial a move), and on your turn beside one (before rolling, or
  stopped) Skills offers "Relight the candle".
  **Barghest**: each investigator steps on the Church to be cleansed; the uncleansed can't step onto a
  bridge; a cleansed investigator reaching the Start space escapes (out of the turn order, out of the
  monster's reach). The first escape wins for the team; play goes on until everyone has escaped or fallen.
  **Hellhounds**: holy water from the Church to the Lair disrupts the ritual: until then a destroyed pack
  rises again at the Lair; after, destroying it wins. **Poltergeist**: stopping on an Objective marker with
  a rolled 6 asks "Destroy the anchor?" (the 6 is spent, from Defense if need be); after 4, the last anchor
  is at the Lair, and destroying it wins. **Strigoi**: the Cosor lies at the Lair (one only); sharpen it at the
  Outdoor Store {12}, bless it at the Church; then **Strike** (listed in Skills, or **Strike ✝** in the dice
  tray), with the Strigoi in Close range and once a turn: pick one of your rolled dice and its value comes
  off the Strigoi's health, toughness ignored (the highest free die is picked for you). Its attacks
  (reworked): **Drain** (1-3) targets the Cosor holder wherever they are, one die of damage, then exhausts
  their strongest slotted defense die; **Charm** (4-5) is an Area Attack of 4 within 8 spaces, and everyone
  it hurts is pulled 4 spaces toward it and loses every slotted defense die; **Unholy Burn** (6) hits the
  Cosor holder for 4 and the Cosor drops on their space (a gold-lit knife on the board): they can't move or
  pick it up on their next turn; anyone else can, and after that so can they (standing on it, at the start
  of their turn). With no one holding the Cosor, Drain and Unholy Burn strike whoever is in Close range.
  From afar, the strike shows as shadows rising around the holder. **White Lady**: the Gown (Boutique {3}), Ring (Curio Shop {7}) and Finger Bone (Funeral
  Parlor {11}) to the Church; then **three vows** (`src/game/vows.js`; designer, 2026-12-28), one a round: each investigator inside
  may give one free die (its value + their Faith, never under 1; it counts if they are still inside as the round ends).
  The target (4 / 6 / 9 / 11 for 1 to 4 investigators left) reached, a vow is made; short of it, the dice are lost and Regret
  strikes at once (vows made stand); no dice given, it waits. From the ceremony on, she can't shut the Church's doors.
  Carried items, Cleansed, Escaped and Pinned show in the player list; the Casebook shows the progress.
- **Monster abilities played with them**: **Pin (n)**: an attack of n; if it injures, that player can't move
  on their next turn (dice still go to Defense, equipment still works). **Target**: the action goes to the
  player it names, wherever they are (Heave: nearest the Lair; Wrath: the least injured inside her
  building). **Demonic Fire**: the hounds ignore your lowest defense die. **Torment** hits everyone in the
  occupied building nearest the Lair. **Infatuation**: the White Lady appears inside the occupied building
  nearest the Church and shuts every door of it; **Regret** opens them; with no one inside her building,
  Wrath and Regret become Infatuation. **Drop (Cosor)**: see the Strigoi.
- **Winning is the monster's objective.** "Kill": destroy it. Any other objective (Escape, Disrupt Ritual,
  Destroy Anchors…) is played at the table and marked in the Casebook (**Objective achieved**); until then,
  destroying the monster only sends it back to its Lair at full health. Once achieved, a monster with health
  must still be destroyed one more time; one with ∞ health is beaten by the objective alone.
- **Discard weaknesses** (the purple ∞ on some monster cards): **Poltergeist (Salt)**: when one of its
  attacks hurts anyone, each investigator it hit who carries Salt is asked in turn (seat order) once the
  attack is over; one discard **disrupts** it: undone for everyone it hit (injuries, deaths, a Pin), so a
  Torment on a whole building is cancelled by whoever pays (reactions.js `offerGroup`). Two more are offered
  **at the moment**: when a Strigoi's Exhaust takes a die (Holy) or a Shadow People attack hurts you (Fire), and you carry Equipment with a skill of that element, the game waits for you: **Discard it** and
  that hit is undone (injuries, a death, the exhausted die, the defense it wore), or **Keep it**. A hit that
  would kill leaves you down until you answer. Moving when it happens, you stop and pick a way on after. The
  rest are discarded from the Skills sheet (both views, at the top) any time on your turn: **Discard Silver**
  (Banshee) pulls her down off her roof onto your space at once, grounded (in Close range) until she Perches
  again; **Discard Magic & no light for ⌛** (Shadow
  People) keeps lit spaces safe from Umbral Stab until your next turn; **keep candle lit** is resolved at the
  table. One limit: Drain exhausts your defense die before it attacks, so undoing the Exhaust gives the die
  back but not to that attack.
- **Defense wears down**: each attack subtracts from your slotted defense, so a second attack faces what's left
  (slot a 6, block a 3, and a 4 then hits the 3 that's left), until your next turn. Defending a townsperson
  wears it down the same way. The dice tray and the Investigate? prompt show what's left ("3/6").
- Doubling (Bless) applies before toughness.
- **Doors** (Breach: Dragon's Breath Shotgun, Fireman's Axe, Crowbar; Nail Shut: Cut Spike; Lock: Iron Chain,
  Heavy Silver Chain): pick a door on a side of your space in the Use sheet. **Breach** smashes any door in
  (plain, locked, one-way, boarded, nailed or chained): an open doorway for good, for everyone; the leaf lies
  on the floor inside. **Nail Shut** and **Lock** work the same: the door is boarded over, a wall to everyone,
  the monster included, until someone Breaches it; the spike and the chain are left on the door (the card is
  lost). Doors the Nailed Shut and Roof Collapse events block also stop the monster now, and are drawn boarded.
  A breached doorway can't be shut again (Lockdown and Nailed Shut pass it by). `src/game/doors.js`.
  **Forcing a door**: anyone beside a blocked door can spend a rolled 6 (not slotted or spent) to break it
  open for good (breached), so no one stays trapped; it shows under Skills as "Force the door" while you
  stand beside one (the `force` action).
- **Holding the monster back** (each lasts through the monster's next turn, at the end of the round):
  **Salt Circle** (Salt Lick, Glowing Salt Lamp) pours a ring of salt on your space: no monster, ghosts
  included, can enter or cross it, though one can still come up beside it and strike whoever is inside.
  **Distract** (Compact Boombox): pick a space within Mid range (2) on the board (the reachable spaces light
  amber, the dice tray steps aside); every move the monster makes on its turn heads there. **Camouflage**
  (Viper Hood): the monster won't come for you or strike you up close (Area and Global attacks still can),
  and you can't move the rest of your turn. **Brace** (Ice Axe): you can't be moved; nothing moves players
  yet, so it waits for the monster abilities that will (Drag, Seize...). The salt and the boombox show on
  the board; Camouflaged and Braced players are tagged in the player list.
- **Spiritual damage tricks** (through the monster's next turn; each Spiritual hit is caught whole, before
  your defense is touched): **Weeping Barrier** (Mourning Veil) heals a Spiritual tier per hit instead;
  **Wrathful Penance** (Blessed Scapular) throws the hit back at the nearest monster as Holy damage (through
  toughness; a Holy weakness counts a hit); **Spiritual Backlash** (Bronze Skull Lantern) sends it to a
  monster you pick (untyped, through toughness) or a teammate (a Spiritual hit on them, their defense
  applies). Players with one up are tagged Veiled, Penance or Backlash.
- **Dice and injury tricks**: **Lucky** (Good Luck Charm) lets you set any of your dice this turn: a Lucky row
  in the dice tray, tap a die then its new value. **Rally** (Compact Boombox) costs one die: you and every
  teammate within Mid range get +4 Mental defense through the monster's next turn (tagged Rallied).
  **Toss** (Worry Stone) holds off the effects of all your injuries, Death's Door included, until you are
  injured again (a blocked hit doesn't end it; the tiers stay marked, and a hit that gets through at Death's
  Door still kills; tagged Steadied). **Drink** (Questionable Stimulant): movement doubled and Physical
  injuries ignored for the rest of your turn (tagged Stimulated). Used mid-turn, Toss and Drink give back
  the slots and dice the injuries took; a lost die is rolled at once. **Lunge** (Fencing Shoes) is always on
  while you carry them: your Close damage skills reach Mid. **Sacrifice** (Sacrificial Fetish) isn't used
  from the card: when you or a teammate would die and the carrier holds an Obol, the player falls (out of
  the fight, nothing more can hurt them) and the game waits for the carrier: spend the Fetish and an Obol
  and they get up with every injury healed, or let them die.
- **Magic** (🔮, violet) is the element the code calls `crystal` (designer, 2026-12-03: it was shown as Crystal ◆).
- **New weapons (2026-12-03)**: **Splitting Maul** (Heave: two dice totalling 9+, deals the total − 3, then you're winded: **Catch Your Breath** is its Reload, one die 4+; and Breach) and
  **Leaky Old Chainsaw** (Rip: three dice each 4+, deals the total, then stalls: **Pull-start** is its Reload, a 6,
  ready at once), Fighting's
  big hits and the first cards to deal the dice total. **Harpoon Gun** (Reel In, Iron, Long: two dice totalling 5
  or less, 4 damage, then drags the monster up to 2 spaces toward you by ways it could walk, stopping beside you;
  traps on the way catch it, and anyone it carries comes along). Not on ghosts, the outdoors-only Barghest, the
  Adze's Nest, a Banshee up on a roof (Discard Silver is her way down) or a monster held fast
  (`monsterTurn.js` pullBlocked / pullMonster).
  **Legendary** Equipment (orange frame) has a unique name, one or two mundane skills and one unique skill that
  needs a minimum grade in its stat (`minGrade`; the chip reads e.g. "✊ Fighting C+"; no character counts as B):
  **Death's Door Knocker** (Bludgeon; Knock Knock, Fighting C+: the die +2 for every injury tier you have, ignoring
  toughness at Death's Door). The Witch Hunter's Sword and Cursebreaker Dagger are Legendary too.
  **The Legendary template**: a broad, low-powered Common skill; a situational Rare skill with a low stat requirement;
  a unique, tide-turning Legendary skill with a very high one, which never ends the fight alone and never takes the
  monster's ability to fight away for good. Bind is off the Sword and the Dagger; Bless and Seal need Faith D there.
  Legendary skills: **Break the Curse** (Cursebreaker Dagger, Arcane A, three of a kind): one of the monster's
  abilities, your choice, is broken this monster turn and the next. **Pyre** (Witch Hunter's Sword, Faith A, three of a
  kind, Mid): until the end of next round every attack on it ignores its toughness. **Open House** (Death's Door
  Knocker, Fighting A, one die 5+): this turn Knock Knock counts the whole team's injury tiers. **Stigmata** (The Ninth
  Nail, Faith A, three of a kind): it bleeds 3, through toughness, at the start of each of its next 3 turns.
  **Demons** (Hellhounds, Ushi-Oni, Lesser Rakshasa): Sprinkle also takes 2 toughness this turn, Incense 4 movement,
  Seal (both cards) stops their teleports this turn, Fix holds them 3 turns.
  **Commons** (improvised, one skill, sometimes break): **Cast-Iron Skillet** (Clang, Iron, 5+: the die, ignoring 1
  toughness), **Brick** (Hurl, Mid, 3-4: 4 damage, breaks), **Fire Extinguisher** (Spray, any die: Blind, breaks),
  **Road Flare** (Sear, Fire, any die: 2 through toughness, breaks), **Nail-Studded 2×4** (Swing, any die: the die +1;
  **Fragile 1–2**: swung with a 1 or a 2, it snaps). **Pin-Cushion Poppet** (Magic, range **Anywhere**: an exact 1 sticks a pin,
  2 damage through toughness wherever the monster is, Fog or not).
  **Dice families**: Precision (low rolls, fixed damage), Strength (high rolls, the die), Spells (Magic: exact faces,
  [4, 6]), **Rites** (sacred or ritual skills of any element: matching dice, [pair], [pair 5+], [pair 2-], [triple];
  `requirements.js` riteOf; badged with Faith, which below B costs only half: E and D −1, C nothing), Recipes (Alchemy: runs, to come) and Engineering's Counterweight and
  Blueprint (below). Bless ([pair 5+]), Seal and Ethereal Tap ([pair 2-]) are Rites now, at their old odds.
  **Sacred weapons (2026-12-03)**: **Bone Rosary** (Rare; Decade, Holy, a pair: the face × 2), **Aspergillum** (Rare;
  Sprinkle, Holy, Mid, a pair: 3 through toughness, and a monster weak to Holy takes 2 weakness hits), **Swinging
  Censer** (Rare; Bludgeon, Holy; Incense, a pair: the face + 1 to every monster within Close, clones included) and
  **The Ninth Nail** (Legendary; Pierce, Iron; **Fix**, Faith C+, a pair of 5s or 6s: the monster can't move for its
  next 2 turns, its toughness is 0 until then, and no teleport frees it).
  **Engineering (2026-12-03)**: **Counterweight**: two dice adding up to 7. **Blueprint**: a row of slots
  (e.g. [1-3][4-6]) filled one die at a time over as many turns as it takes, by its holder only; once built it fires
  whenever you like, at no further cost (then build it again); a new injury shakes every locked part loose.
  **The Engineering ladder** (B = printed; `characters.js` ENG_RANGE, ENG_POTENCY): Range E −1 (the widest slot a face
  narrower), A/S +1, SS +2 (that many parts may go in a slot a face wider; at +2 a Counterweight takes 6 to 8);
  Potency E/D −2, C −1, B/A 0, S/SS +1 on the badged number (door health ±2 a step; Lock and Nail Shut moved onto it).
  Cards: **Nail Gun** (Common; Tack, Iron, Mid, Counterweight: the higher die; a 1 and a 6 jams it for good),
  **Jumper Cables & Car Battery** (Common; Jolt, Counterweight: 4, its next attack rolls a die fewer, breaks; into
  floodwater every monster in it), **Pipe Wrench** (Uncommon; Bludgeon; Crank the Hydrant, Engineering C,
  Counterweight: a street space and its neighbours flood for 2 rounds, −2 movement per flooded space entered, puts out a
  Bonfire), **Bolt Cutters** (Uncommon; Snip, Counterweight: 4, cuts a held teammate free; Cut the Lock, no roll: a
  locked, chained or nailed door next to you; Live Wire, Engineering C, Counterweight: a space next to you is live for 2
  rounds, 3 through toughness and the monster stops; in floodwater every flooded space), **Welding Torch** (Uncommon;
  Torch, Fire, Counterweight: 5 ignoring 2 toughness; Weld Shut, Blueprint [1-3][4-6]: a door at 15 health) and
  **Tripwire Alarm** (Uncommon; Blueprint [1-2][3-4][5-6], set at your feet: when a monster trips it everyone chooses
  some of their dice next turn, by the setter's Engineering: E 1, D 2, C 3, B 4, A 5, S 6, SS all).
  **Rare Engineering**: **Rebar Spear-Gun** (Shoot, Iron, Mid, Counterweight: 6 damage; Pin It, Blueprint
  [1-2][3-4][5-6]: 6 damage and it can't move or teleport on its next turn) and **Homemade Spring Snare** (Rig the
  Snare, Blueprint [1-2][2-3][4-5][6], set at your feet, the card stays in hand: a monster walking in is hauled up until
  the end of its next turn, no moving, attacking or teleporting, toughness −2; Release, no roll, anywhere: drop it for 4).
  Live Wire (3) and Weld Shut (15 health) are fixed numbers, not on the Potency ladder.
  **Traps are Equipment** now (out of the Event deck): Coil of Razor Wire, Rusty Bear Trap (Iron), Deadfall Trap,
  Bonfire (Fire) and Summoning Circle (Magic, a 1 and a 6) are set at your feet and spring only when a monster walks
  over them (never on a teleport's landing), **or make a melee Attack on whoever stands on them** (2026-12-03: a Deadfall
  or Spring Snare stops the blow, a Rusty Bear Trap holds it and the blow lands; ranged and area attacks don't); the
  card becomes the trap. The expert bot sets one where it stands when a monster it would catch is within 6 spaces, and
  when the monster has declared it will strike that bot, it steps onto a team trap within 3 to take the blow there.
  **Intelligent** monsters (Skinwalker, Wendigo, Adze; 2026-12-04; `monsterTurn.js` isIntelligent) keep off traps: a
  route that steps on none beats a shorter one that does (only with no other way do they walk over one), and their
  melee Attack goes for someone not standing on a trap when anyone in reach isn't.
  **Monster's route** (a game setting, on by default; `play/monsterRoute.js`): the monster's declared actions drawn on
  the board: the spaces each walks (numbered in order, the first brightest), a pulsing ring on each investigator it
  will strike (in the attack's colour, tagged with the action numbers: 🗡 melee, ◎ area, 🎯 ranged), and the list of
  its actions above it. The same prediction as the danger list (`monsterTurn.js` previewRoute).

**The clock stops at midnight**: from then on it shows 12:00 AM · Midnight, and ⏳ effects do nothing.

**The night has 24 turns** (`src/game/carePackage.js`): counted from midnight, the clock shows how many turns
are left to dawn (red for the last 5). At 19 a warning; when the 24th turn ends and the monster still stands, the
team is **Lost in the night** and everyone loses.

**Care Packages**: every 6 turns after midnight (6, 12 and 18) a purple portal opens over a random Investigation
marker (investigated or not) and a military crate falls onto it; every camera turns to watch, and the feed says
where. The crate replaces the marker and holds 5 Equipment cards from the deck, always at least one with a skill
in one of the monster's weakness elements (swapped in from further down the deck if none was drawn; a damaging
one if there is one). Stopping on it (the pawn always
stops there) opens it: take what you need, the rest stays for the others (📦 in the dock reopens it while you
stand there). An empty crate is gone.

**Dropped on death**: an investigator who dies drops what they carried (the White Lady's relics, the Cosor, the
heirloom, holy water, a candle...) where they fell, drawn on the ground; anyone stepping there picks it up.

**Travel events** (`src/game/travel.js`): **Hidden Passage** (the finder taps an Investigation space within 10
for the far end; anyone on either hole can go through for 5 movement, offered as a way at the stop; monsters
can't), **Peculiar Mirror** (the twin on any Investigation space; anyone steps through free, then flips a
coin: tails, an Obol is lost), **Hiding Spot** (once in the game, anyone on it hides from Skills: the turn ends,
immune to new attacks for up to 2 rounds; roll to come out, or 🫥 Stay hidden) and **Decrepit Truck** (on the
nearest road; get in from Skills within a space; after everyone's turn, before the monster's, its finder drives
it up to 25 spaces of road with the arrows, riders aboard, and Parks to stop; hitting the monster deals 🎲🎲🎲
through its toughness and Stuns it; the truck is wrecked when the drive ends). Lockdown's doors are drawn locked.

**Each skill once a turn, per card**: a skill can be used once each turn; two copies of the same card are two
uses (each copy once). The Skills menu says "Used this turn" until the next turn.

**Skills don't offer pointless healing**: a heal with no matching injury (yours, or a teammate's in range) is
"Not now: No Physical injury to heal".

**Cards in the game** (Game settings → Cards → Choose…): pick which Equipment, Events and Mindsets new games
use, 0-3 copies of each, and which Monsters the random mystery can be. Search, All in / All out. Saved with the
game settings (`deckCounts`: only the changes from one copy each).

**Glossary** (Cards in the game → Glossary): the card shorthand as the designer defined it (`cards/keywords.js`).

Saved games from older versions still load: `migrateState` in `src/game/rules.js` gives them decks (minus
equipment already held) and arms their monsters. Rules version 5.

## The board
The board is a whole town: a 20 × 26 grid by default (columns **A–T**, rows **1–26**), resizable from 4 to 35
cells per side (bigger maps cost too much on phones: see [`docs/ASSET_BUDGET.md`](docs/ASSET_BUDGET.md); maps
saved bigger, up to 60, still open, and Ready to play? flags them). Every cell has an area (category + subcategory), light and movement; walls and doors sit on
the edges between cells.

| Attribute | Values | How it shows |
|-----------|--------|--------------|
| Area | Outdoor / Indoor / Water, each with subcategories (below) | A surface colour per subcategory; water is sunken |
| Bridge | On water cells only | A wooden deck at street level with railings along open water |
| Light | Unlit / Lit | Lit cells glow and spill a soft light pool onto neighbours (mercury-vapour green outside, incandescent amber inside) |
| Movement | Walkable / Blocked | Every surface has a walkable and a blocked version (below) |

### Areas and subcategories

| Category | Subcategories |
|----------|---------------|
| Outdoor | Ground (default), Street, Start space, Old Clocktower\*, Path, Cemetery, Cemetery path, Forest cemetery\*, Forest\*, Brambles\*, Fern understory, Mossy clearing, Old-growth stumps, Mixed woods\*, Old-growth giant\*, Windfall\*, Mossy boulders\*, Beach, Dune grass, Shore pines\*, Basalt rocks\* |
| Indoor | Hardwood (default), Carpet, Condemned\* (then the Buildings tool says what a building is) |
| Water | Lake, River, Ocean (always start blocked), Fishing dock & boathouse\*, Sea stack\* |
| Outdoor landmarks | 26 ready-made blocked landmarks (see **Landmarks** below) |

The tile menu sorts every subcategory into collapsible sections (Ground & roads, Nature, Cemetery, Water,
Buildings & interiors, 90s town, Pacific Northwest, Unsettling, Rural, Oregon coast) with a **Find a tile** search box on
top. Each button shows its size (`2×3`, or `area` for ones you paint in any shape). Which sections are open
is remembered on that device. Categories are the `cat` on each subcategory in `src/core/state.js` (`TILE_CATEGORIES`).

\* Starts out **blocked** when painted. Painting an ordinary subcategory over a default-blocked cell unblocks
it; otherwise painting keeps the cell's walkability, and the Walkable/Blocked brushes always win.

### Streets

**Street** is a narrow small-town two-lane road with a small sidewalk each side, all in one cell (2.5 m lanes,
1 m sidewalks). Each street cell looks at its four neighbours (street or bridge cells connect) and lays
itself out to match:

| Connections | Layout |
|-------------|--------|
| Two opposite sides | Straight: dashed centre line (one 3 m dash per cell, so runs line up), sidewalks on the closed sides |
| Two adjacent sides | Corner: the centre line curves round; sidewalks on the outer edges and a square on the inner corner |
| Three sides | T: the through road keeps its centre line; a crosswalk runs across the side street |
| Four sides | Crossing: corner sidewalk squares and crosswalks on every approach |
| One side | Dead end: the line stops short and the sidewalk wraps around the end |

A street running straight to the board edge continues off it rather than dead-ending, and streets carry on
across bridges (the deck has the same centre line). Paint is faded and chipped, the asphalt cracked and
patched, and the sidewalks are jointed concrete with moss and raised curbs. Old **Road** and **Sidewalk**
cells become Street when loaded. The street surface lives in `src/render/street.js`.

**Intersections** (T-junctions and crossings) get street furniture:

- **Stop signs**: a faded red octagon on a post, on the corner to the right of each approach that has to stop,
  facing oncoming traffic. Crossings are all-way stops (four signs); at a T only the side street stops.
- **An antique street lamp**: the town is a late-1800s logging town kept historic, so lamps are cast-iron posts
  in old dark-green paint (flared base, fluted shaft, ladder bar) with an acorn glass globe, cap and finial,
  about 4.4 m tall. At a T it stands on the sidewalk opposite the side street; at a crossing, on a corner.
- **Lamp posts along the streets**: each run of street between two ends (junctions, the van, a bridge or a
  dead end) gets the same post spaced evenly about every 4 cells (~28 m), measured from its ends: on the
  south sidewalk of east-west streets, the east one of north-south streets, the outer corner of a bend. A
  post is never placed within one cell of another lamp (a junction's, or one on a parallel street), so they
  never bunch up. All start dark (`streetLampCells` in `src/core/state.js`).
  Posts mid-sidewalk (along a street, at a T, at a dead end) stand ~2 m along it from the middle, so
  they never block a door centred on the cell's side.

### Building finishes

Every building gets **one exterior finish** and **one interior finish**, chosen separately, so all of its
outside walls match each other and all of its inside walls match each other, but inside and outside don't
have to match. It also gets **one** storefront window design and frame colour.

- **Exterior:** faded barn-red, weathered olive, dusty mustard, old cream and slate-blue **clapboard**;
  red-brown and soot-dark **brick**; sage and grey-brown **board-and-batten**; **worn plaster**; **cedar shingle**.
- **Interior:** faded rose and sage **striped wallpaper**; yellowed and dusty blue **floral wallpaper**;
  **oak wainscot** with a chair rail under cream plaster; **mint beadboard**; **nicotine-stained** and
  **grey-green plaster**; **dark walnut panelling**.

Each wall has two faces: a face looking into a building shows that building's interior, a face looking
outdoors shows its exterior. Partition walls inside a building show its interior on both sides; a wall
shared by two buildings shows each one's interior on its own side. Textures are drawn to scale in the wall
shader. A building is indoor floor joined by open floor or doors (walls and windows between floors split
buildings), and its finishes come from its first cell, so they stay put while you paint. Hovering an indoor
cell names both finishes.

### Building types

Lay every building out the same way, with plain **Hardwood** or **Carpet** floor, walkable and blocked cells,
walls, windows and doors. Then the **Buildings** tool (`B`) says what it is: pick a type and tap the building.
A building is floor joined by open floor or doors; a wall or window between two floors splits buildings, so a
row of shops sharing walls is several. One type per building, stored on its cells (so repainting keeps it, and
new floor painted into a typed building takes its type). **Generic** clears it. The panel counts the map's
buildings and what they are; hovering an indoor cell names its type.

**Wings** (One room): the tool's **Whole building / One room** switch. In One room mode a tap (or a drag across
several) types just the room under it, as a wing of a bigger building: three rooms side by side as a Hospital
wing, one big room as a Library, inside a Creepy Mansion. A room is floor joined by open floor; walls, windows
and doors split rooms. A wing keeps its type when the whole building is painted again (Whole building skips it),
new floor painted into it takes its type, and **Same as building** puts it back. **Generic** in One room makes a
plain room inside a typed building. A wing gets its type's floor, furniture, inside walls and Objective site,
and a sign over its own door to outside if it has one; the building's outside walls keep the building's finish.

**Realistic clutter (every building type; designer, 2026-12-13)** (`src/core/clutter.js`): a Market is laid
out like a real grocery across all its cells, walkable and blocked, on a 6 x 6 sub-grid per cell (a sub is 7/6 m,
one gondola deep; two make an aisle). From its front door: checkout lanes on one side of the entrance (up to four,
lane lights numbered) and bakery racks beyond them, produce tables and fruit barrels on the other, a cart corral by
the door; refrigerated cases along the back wall (DAIRY, FROZEN... signs), wall shelving down the sides; gondola
runs with end caps between, a cross aisle through every cell's middle, numbered aisle signs (1 CEREAL ·
BREAKFAST...) hanging over them; the odd stray cart or spill. Blocked cells are packed solid with pallets, box
stacks, jammed carts and toppled shelving. A piece is only placed if every walkable cell it touches keeps its free
floor in one piece, a crossing to each walkable neighbour, a clear middle and clear door aprons. Pawns stand on
free floor (the sub nearest their quarter) and every step into, out of or across the Market follows an A* route
round the pieces (corners rounded; through a door it passes the doorway's middle); monsters too. The rules don't
change. Pieces: `src/render/marketProps.js`; signs: `src/render/clutterSigns.js` (hidden with Low walls).
Every other type is furnished the same way, room by room (`src/core/clutterTypes.js`, one layout per type; pieces
in `src/render/interiorProps.js`): the Church's pews either side of a carpeted aisle up to the altar and pulpit; the
Hotel's reception and lounge, guest rooms (double bed, nightstands, dresser with TV, luggage rack) and corridors; the
Apartments' mailboxes and stairs, flats (bed, kitchenette, fridge, table, sofa); the Boutique's window mannequins,
rails, round racks, cubbies and fitting rooms; the Bar's back bar, counter and stools, booths, high-tops, pool table
and jukebox; the Library's stacks with subject signs, reading tables, issue desk and card catalogue; the Curio
Shop's crammed cases and heaped tables; the Florist's flower coolers, buckets and work tables; the Cafe's pastry case,
espresso machine and little tables; the Outdoor Store's shelving, jacket racks, tents and canoe; the Funeral
Parlor's casket and rows of chairs; the Hospital's waiting room, nurses' station and curtained ward bays; the
Pharmacy's gondolas and counter; the Creepy Mansion's grand stair, four-posters, long dining table and sheeted
parlours. Big rooms get a little scene in each bare cell. Blocked cells are packed with each type's own wreckage.

Types: **Church, Hotel, Apartments, Boutique, Market, Bar, Library, Curio Shop, Florist, Cafe, Outdoor
Store, Funeral Parlor, Hospital, Pharmacy, Creepy Mansion** (`src/core/buildings.js`). Each one sets:

- **Furniture** (`src/render/props.js` BUILDING_VARIANTS): **blocked** cells hold the heavy pieces, **walkable**
  cells get ordinary things: chairs, armchairs, small tables, a dresser, a floor lamp, an old TV set,
  plants, boxes, book stacks, papers, bottles, candles (each type has its own mix; Hospital has wheelchairs
  and drip stands). About 1 in 10 of them is knocked over or broken instead (a tipped chair, a toppled
  lamp, a smashed TV, a broken doll, a stain) so the ones you see stand out (`BROKEN_CHANCE`, `UPRIGHT`
  in props.js). Condemned floor stays wrecked throughout (planks, tipped furniture). Clutter sits only in a cell's four corners and,
  where the cell has a real wall, along that wall: the four pawn spots (a quarter cell in from the centre),
  the lines between them and the centre (where monsters walk) stay clear, so nobody clips through it.
  Untyped indoor floor gets the same household clutter. Cemetery walkable cells: grave markers in two or
  three corners and often a bouquet, a grave lantern, an urn or a stone angel; now and then a tipped
  headstone, a fallen urn, a dropped shovel or a broken angel. Pieces back onto a wall or window
  of their own cell (never a door), so shelves, counters and beds face into the room. Church: walkable cells
  are four short pews facing the pulpit, a pair each side of an aisle, in the cell's corners (the pawn
  lanes stay clear), blocked cells the pulpit (as the old Church floor). Hospital: ward bays and the
  odd wheelchair or drip stand (as the old Hospital floor). Library: bookcases, reading tables; Bar: back bar,
  counter, stools; Market and Pharmacy: gondola shelving, produce, the pharmacy counter; Boutique: clothes
  rails and mannequins; Curio Shop: glass cabinets, a grandfather clock; Florist: tiered flower stands and
  buckets; Cafe: counter, round tables and chairs; Outdoor Store: gear racks, tents, a canoe; Funeral Parlor:
  caskets, wreaths, rows of chairs; Creepy Mansion (a haunted, abandoned Victorian house): four-poster beds
  under torn canopies, a grand piano, dust sheets over the chairs and sofa, iron candelabras, gilt portraits,
  grandfather clocks.
- **Hotel and Apartments** tell rooms apart: a small room (up to 6 cells) behind a single door from the
  building's own floor is a private unit (a bed, nightstand and dresser; in a flat, sometimes a kitchenette),
  everything else is common area (the hotel's front desk and lounge chairs; the apartments' mailboxes).
- **Outside**: its exterior and interior wall finishes (brick for the Hotel and Library, plaster for the
  Hospital...), and a **sign** over its front door (the door onto a street first), lit for the Hotel, Bar, Cafe,
  Hospital, Pharmacy and the Church's cross (they flicker at midnight). Shops (Boutique, Market, Florist,
  Cafe) get a striped **awning**. Signs hide with Low walls.
- **Floor**: the Church keeps its worn oak boards, the Hospital, Market and Pharmacy pale linoleum; the others
  show the floor you painted.
- **Objective site**: an Objective marker inside is that site with no tagging (Hotel {1}, Boutique {3}, Bar {5},
  Curio Shop {7}, Church {9}, Funeral Parlor {11}, Outdoor Store {12}, Hospital {13}). A type can stand in for
  another's site: the **Creepy Mansion**'s markers are the Hospital's for every monster objective (hover:
  "Creepy Mansion (counts as Hospital)"). Its finishes (peeling charcoal clapboard, faded oxblood damask) are
  never dealt to generic buildings (`TYPE_EXTERIORS` / `TYPE_INTERIORS` in `src/render/scene.js`).

Old maps: Church floor and Hospital floor cells load as Hardwood in a Church or Hospital.

### Old Clocktower

A **2×2** landmark: a late-1800s stone tower with a weathered clapboard clock stage, four backlit dials, an
open belfry and a steep spire. The brush paints a whole 2×2 block with the cell you click as its north-west
corner (Rectangle mode tiles towers 2×2 at a time). The ground under it is levelled like a building. Its
dials show **11:00 PM** while planning and the **game time** in the play demo; the minute hand sweeps
forward each turn. Model: `src/render/clocktower.js`.

### Landmarks

Blocked tiles that arrive fully dressed (models in `src/render/landmarks.js`; lights are decorative glows, not game
light sources, and they flicker at midnight).

**Placing a premade building** (any fixed-size landmark, the clocktower included) works the same on a phone
and a computer: with its brush selected, **tap the board** and the building appears as a **preview** with a
pulsing outline and an arrow at its front. Nothing is painted yet. A bar under it offers **⟳ Rotate** (a
quarter turn clockwise), **⇋ Flip** (mirror the layout left to right; signs stay readable), **✓ Place** and
**✕**. Drag the preview with one finger to move it, or tap somewhere else to jump it there. A long building
turned a quarter takes the swapped footprint (a 2×3 diner facing south covers 3×2 cells), and only when you
press **Place**. The outline turns red, and Place is disabled, where it would cover another landmark. The
first preview faces the most road around the spot you tapped. **Tap a placed building with its own brush**
to pick it up as a preview: turn it, flip it or move it, then Place (it leaves plain ground behind; Undo puts
it back). Keys: `R` rotate, `F` flip, `Enter` place, `Esc` cancel while a preview is open. **Rectangle** shape
still tiles buildings straight onto the board, facing their roads. The direction and flip are saved with
the board (`facing`, `faces`, `flip` on its cells); boards from before keep facing their road.

**Area** landmarks (motel strip, trailer park, junkyard...) dress whatever shape you paint, cell by cell,
with fences running round the outside and signs on the first cell.

| Section | Landmark (size) |
|---------|-----------------|
| 90s town | Video rental store 2×2 (neon VIDEO, posters, returns slot, a TV of static), Shuttered diner 2×3 (a Blender model: fluted steel railcar, neon DINER with a dead N, a coffee cup on its fin, CLOSED, one lit booth, a GOOD FOOD road sign), Gas station 2×3 (a Blender model: EVERGREEN in failing neon on a tilted canopy, three globe pumps, a family's station wagon left with its door open, a trail to a service bay hanging half open, HELP painted on the roof, a payphone with the handset hanging), Laundromat 1×2 (one dryer turning), Arcade 2×2 (blacked-out windows, GAME OVER), Motel strip *area* (numbered doors, VAC NCY sign), Payphone & news boxes 1×1 (LOCAL TEEN STILL MISSING), Old Clocktower 2×2 |
| Pacific Northwest | Lumber mill 3×4 (corrugated sheds, log stacks, conveyor, rusted saw blade, steam stack), Log deck *area*, Fire lookout tower 1×1, Grange hall 2×3 (board of MISSING flyers), Driftwood & cairns 1×1, Clear-cut *area* (stumps, slash, dead snags), Cedar grove & nurse log 2×2, Fishing dock & boathouse *area, on water* |
| Backcountry trails | Trailhead kiosk 1×1 (trail map, register box, fingerpost, MISSING HIKER flyer, a dropped flashlight still on), Abandoned campsite 1×1 (collapsed tent, cold fire ring, tipped cooler and chair, a sleeping bag dragged off, the food bag still hung, a lantern left burning), Trail shelter 1×2 (log lean-to, sleeping platform, fire ring with embers, benches, woodpile, axe in the block), Old mine entrance 1×2 (timbered adit in the hillside, boarded badly, rails and a rusted ore cart, tailings, DANGER sign, a light deep inside), Hermit's cabin 2×2 (one lit window, porch and rocking chair, antlers, woodpile, outhouse, laundry on the line; never levelled: on a slope the cabin stands level on posts and stone footings, braced where tall, with steps down from the porch, and its yard pieces stand on the ground where they are) |
| Unsettling | Abandoned rectory 2×2 (boarded windows, crooked steeple, swaying bell rope), Burned house 2×2 (swing still moving), Overturned school bus 1×3 (lies across a road: the middle cell is road under the bus, joined to the streets on both sides but still blocked; its ends crush scrub and dirt on the verges, and the rigid bus tilts to the ground with no levelling; blinking hazard light), Wrecked car in a ditch 1×1 (works like the bus: its cell is walkable road under the car, running across its facing, joined to the streets; pawns stand behind the car and walk round it; the car skidded across it and over the curb, nose down in ploughed scrub on the next cell, door open, headlights on), Empty playground 2×2 (merry-go-round turning on its own), Radio tower 1×1 (red light that skips a beat), Quarantine fence *area*, Missing-person memorial 1×1 (candles, photo, ribbon, teddy bear), Headless angel statue 1×1 (a robed angel on a cracked plinth, head snapped off and lying mossed over in the grass, one wing broken, moss and ivy over everything, rot streaking the stone, one guttering candle) |
| Rural | Farmhouse & barn 3×3 (rusted tractor, porch light), Trailer park *area* (dog chain, no dog), Water tower 2×2 (HAWTHORN BEND, and something red near the top), Junkyard *area* (stacked cars, crane) |
| Oregon coast | Lighthouse 2×2 (white tower on a basalt point, gallery and lantern room, two beams sweeping slowly round and fading into the rain, stuttering at midnight; the keeper's cottage dark, a picket fence), Fish cannery 2×3 (corrugated sheds on a pier over the water behind, retort tanks, conveyor, smokestack, stacked fish totes, a forklift, PACIFIC PRIDE PACKING CO. peeling off the front, one light on in the office), Beached trawler 1×2 (the *Marianne*, listing on the sand, trawl gantry and nets, rust running down her side, her wheelhouse light on), Tsunami siren 1×1 (horn cluster on a pole, a red beacon blinking, the blue TSUNAMI HAZARD ZONE sign), Bait & tackle shack 1×1 (LIVE BAIT buzzing in the window, the ICE chest, crab pots, a bare bulb), Sea stack *on the ocean, one a space* (a basalt pillar in the surf, the gulls' white on its ledges, a dead spruce on top) |

**Set pieces from Blender** (2026-12-22): every building, prop, piece of furniture and Home Base bay is a model made by
script (`tools/blender/make_set_*.py`, the diner's and the gas station's way), loaded from `public/models/props/` when a
board needs it; the code-built ones stay as what's shown until then. Still drawn in code: walls, doors and windows, the
blackberry, and the trees outside the map.

To add one: an entry in `LANDMARK_SUBS` (`src/core/state.js`) with its section, footprint and ground colour, and a
builder of the same name in `B` (fixed) or `F` (area) in `src/render/landmarks.js`.

### Start space

The **Start space** takes two cells. Paint it on the cell where the players' van parks: a used early-80s van
(two-tone cream and brown, orange stripe, rust, chrome bumpers, roof rack, spare tyre) that sits facing
along the road with its hazards blinking. **Players start on the road cell in front of the van**, marked by
a pulsing yellow painted box and amber glow, and lit by the headlights.

- The van faces the road automatically (toward a street or bridge, preferring one where the road carries
  on). Use the Start space brush on the van again to turn it to face the next way. Hover shows
  `van facing west` and the front cell shows `Player start`.
- The van's cell is blocked; the player start cell keeps its own surface (normally street).
- **The headlights are a real light source**: 35 % on the van's cell, 90 % on the player start cell and 50 %
  on the cell beyond (`HEADLIGHTS` in `src/core/state.js`). Walls block them, like any light.
- The headlights are warm sealed-beam / early-halogen white (about 3,200 K, as on 80s–90s cars), with soft
  beams in the air that fade out over about 13 m as well as the glow on the road. The van is parked very
  slightly askew, beams and all; over 15 m that swings the beams ~1.2 m to one side, so the van sits that far
  to the other side of its cell, keeping the beams between the sides of the cells they shine into (inside a
  bridge's railings rather than through its truss).
- The play demo starts the pawn on the player start cell, and the headlights are its starting light (the
  panel and play bar show the light on the pawn's cell, `Light 90% (van headlights)`). Exported start cells carry `facing`, `faces` and
  `playerStart` (the start cell's label).

### Light

Light comes from **light sources**. Place one with **Light source** (`4`) at the radius set by the slider
(0–6 cells, in half steps); **No light** (`3`) removes it. The centre brightness follows the size of the
light, so a small radius is a small light:

| Radius | Like | Centre brightness |
|--------|------|-------------------|
| 0–0.5 | Candle / dim bulb (lights only its own cell) | 45–55 % |
| 1–1.5 | Porch light / lamp | 65–75 % |
| 2–2.5 | Bright room / shop light | 85–95 % |
| 3+ | Floodlight and up | 100 % |

Brightness falls off with distance to `centre / (radius + 1)` at the edge of the radius. Overlapping lights
add up. **Light travels in straight lines: walls and closed (locked or one-way) doors block it, while
windows and open (unlocked) doors let it through**,
so a lit shop spills light onto the street through its storefront but not through its side walls.

**Lit lamp** (`L`) switches on a lamp, where a cell has one (it does nothing elsewhere). Each kind has its own
light (`LAMP_KINDS` in `src/core/state.js`; Lit means 50%+):
- **Street lamp**: at a junction, or one of the posts along a street. 100% on its cell, 60% beside it (Lit), 42%
  diagonally.
- **Path lantern**: at every path junction (a path or cemetery path cell joined to 3 or 4 others; never two side
  by side). Antique carriage lanterns in four styles, by the junction: at a T, a post lantern or a shepherd's
  hook beside the path on its closed side; at a crossing, a hook leaning in from a corner, a twin-armed post, or
  a pair of posts on opposite corners; on cemetery paths, stone lantern pillars. The lanterns always stand; Lit
  lamp sets them burning. 90% on its cell, 54% beside it (just Lit), 39% diagonally.
- **Gaslight**: any cell of a **Creepy Mansion**, walkable or blocked: a pair of brass wall sconces with tulip
  shades on the cell's wall (a standing gas lamp where it has none), shown only while lit. Just enough to make
  its own cell Lit (60%); its neighbours glow (22% beside, 11% diagonally) but stay dark for the rules, even
  between two gaslights (39%; it takes three around one cell). Walls keep the light in the room.

Light levels are data: hovering a cell shows its light (`Light 50 %`, `Light source r 3 (Floodlight)`), the
**Light** view shows the levels as a gradient, storefront glass glows when light reaches either side, and
exported JSON gives every cell a `light` level from 0 to 1 (plus `lit`/`radius` on sources and `"lamp": true`
on lit lamps). The rules live in `src/core/state.js` (`centreBrightness`, `lightAt`, `lightReaches`). Saves from
before light sources had a radius load their lit cells as radius-½ bulbs.

### Walkable and blocked versions

Blocked cells stay flat; props show what's in the way. Barricades, gates, logs and stepping stones turn to fit
the cells around them (across a road, along a path).

| Surface | Walkable | Blocked |
|---------|----------|---------|
| Ground (muddy grass) | A tuft or two of rough grass and a smear of mud in the corners | Nothing dumped there (it sits in town too): most often a deep puddle (or two run together) with a muddy bank, reeds and grass, the water catching the moon; else churned mud with two flooded ruts, a patch gone to shoulder-high weeds and scrub, or a clipped hedge across the space |
| Street | Open road | Two sawhorse barricades across both lanes, cones on the curbs |
| Path | Clear | Fallen log across the path, rocks |
| Cemetery | Sparse grave markers (2–3 per cell) | Dense rows of markers with one or two large monuments (obelisks, family monuments) |
| Cemetery path | Clear gravel | Wrought-iron gate across the path |
| Forest cemetery | One fir and a headstone | Dense firs and headstones |
| Forest | One of: a young fir; an old-growth stump and sword ferns; a red alder, ferns and mushrooms; a young cedar and salal | One of: dense young firs; firs round a red cedar with a dead snag; one old-growth Douglas fir in ferns; cedars and an alder over salal |
| Brambles | Himalayan blackberry in late autumn: a low, bare tangle in a corner, canes creeping along the edges | Himalayan blackberry thicket in late autumn (bare arching canes, purple-brown and dead grey, a few rust-coloured leaves, shrivelled berries), sometimes swallowing an old barbed-wire fence or a fallen log |
| Fern understory | Sword ferns and salal in the corners | Waist-high ferns and salal over a mossy log |
| Mossy clearing | A mossy rock, skunk cabbage, mushrooms, fallen branches | Big mossy rocks, a mossy log, skunk cabbage |
| Old-growth stumps | One springboard-notched stump, a fern, mushrooms | Three big stumps, ferns and salal |
| Mixed woods | A sapling maple or alder and a fern | Bigleaf maple, red alder, red cedar, snag and fir in one of three stands |
| Old-growth giant | A giant's trunk in a corner, ferns | One old-growth Douglas fir (or red cedar) ringed with ferns |
| Windfall | A mossy log along the edge, branches | A root wad torn up on end, crossed fallen trunks, a snag |
| Mossy boulders | A mossy rock and a fern | Moss-capped boulders and ferns |
| Hardwood | Clear floor | Wardrobe and stacked crates |
| Carpet | Clear floor | 90s sofa, armchair and coffee table |
| Lake / River | Stepping stones (a ford) | Open water |
| Ocean | Stepping stones (a sandbar) | Open sea: swells roll in toward the nearest shore and break white along it (`render/water.js`) |
| Beach | One or two driftwood logs (four shapes, weathered tans and browns) lying any way across the space's edge, kelp or beach grass in a corner | A driftwood log jam, higher than your head, and a loose log |
| Dune grass | Tufts of beach grass in the corners | A dune furred with grass |
| Shore pines | One small wind-bent pine and salal | Shore pines bent east by the wind off the sea, salal under them |
| Basalt rocks | A tide-pool shelf (anemones, a sea star) and a rock | Black columnar basalt and boulders |
| Bridge | Open deck | Barricade on the deck |

The variants live in `VARIANTS` in `src/render/props.js`: one entry per subcategory, each returning the props
for its walkable and blocked look. Props are built to scale (1 cell = 7 m).

Everything is defined once in `AREAS` in `src/core/state.js` (label, default walkability). The brush buttons are
generated from it, so a new subcategory added there shows up in the panel, saves and imports. Give it a
colour in `SUB_LOOK` in `src/app/config.js`.

### Gameplay markers

The **Markers** tool (`P`) places gameplay markers on **walkable** cells (blocked cells are skipped). A marker
sits on top of its cell and never changes the cell's area, light, walkability or walls. Each shows as a large
icon badge floating over the cell (it faces the camera and never shrinks below an easy-to-see size when you
zoom out) with a coloured ring on the floor.

| Marker | Icon | Meaning |
|--------|------|---------|
| Investigation | Magnifying glass (amber) | Can be investigated to look for clues |
| Objective | Flag (red) | Objectives appear here once the monster reveals itself |
| White Dice | White die | Single-use white dice to collect |
| Black Dice | Black die | Black dice to attune (renew every turn) |
| Key | Skeleton key (gold) | Touching it unlocks every locked and one-way door in its building |
| Research | Open book (violet) | Single use: uncovers a piece of evidence without investigating |

One marker per cell; **Remove marker** clears it, and undo works as usual. A key's **building** is the
connected indoor area it sits in (interior walls don't split it), or, for a key just outside, the buildings
its cell touches. Hovering a key outlines the doors it unlocks in gold and the info box says how many.
Exported cells carry `"marker"`, and key cells also list the doors they unlock (`"unlocks"`). **Show
markers** in View hides them. Marker art lives in `src/render/markers.js`; the list of markers is `MARKERS` in
`src/core/state.js`.

### Play demo

**Play demo** (`Y`) plays one character on the board you've built:

- **1–4 players** (choose in the Play panel; 4 by default) take turns. Each is a small stylised 90s figure at
  real scale (about 1.75 m): a colour-blocked windbreaker in their colour, stonewashed jeans and white
  sneakers, with different hair (P3 wears a backwards cap). Each stands in its own quarter of a cell, so all
  four fit on one tile, and turns to face the way it walks.
- Players **jog** from cell to cell at a human jogging pace (about 2.7 m/s, so roughly 2.6 s per 7 m
  cell), legs and arms swinging in step with the ground covered. While they are on their way the dock's
  button (End turn / Roll), and all through the companions' turns, is **⏩: hold it** to fast-forward (about 0.3 s per cell; holding the board does too); let go to return to a jog.
  The turn can't end, nor your next dice roll, until your investigator is there. Anyone still walking when the next turn's
  dice roll dashes the rest of the way in half a second (`catchUp` in `src/play/play.js`).
- **Dice and movement.** Everyone starts with **2 black dice**, which renew every turn. With **Tap to go** (the
  default) they roll and slot themselves: tap a lit space to walk there (tap the dice in the bar to slot by hand).
  With Quick or Tactical movement a turn starts by rolling **all your black dice**; then a dice tray opens with your rolled dice and **2 movement slots**.
  Tap dice to put them in slots (tap again to take one out) and press **Move N**: you move the total of the
  slotted dice. Slots can be left empty (**Stay put** with none). If your cell is **lit (light 50 % or
  more) at the start of your turn, a 3rd slot opens** (`LIT_THRESHOLD`, `LIT_SLOTS` in `src/play/play.js`).
- **Black dice are shared:** when anyone attunes a Black Dice marker, every player rolls one more black die
  from then on (each marker works once).
- **White dice are personal and kept in reserve, unrolled.** Each player keeps the White Dice they collect.
  During slotting, tap a die in the tray's **Reserve** row to roll it. A rolled white die can only be used
  that turn: it's discarded when you move (or stay put), whether you slotted it or not.
- **Game clock.** The night starts at **11:15 PM**; each turn (every player moving once) is
  **5 minutes**, so 9 turns run to **midnight** (12 until 2026-12-23). Each Investigation also gives a White Die, and an Equipment Obol found there two cards. A small counter at the top of the screen shows the time
  and turn (`11:20 PM · Turn 2/9`). Constants: `turnMinutes`, `turnsToMidnight`, `searchDie`, `equipmentFind` in
  `src/game/rules.js` (Game settings changes them).
- **Objectives are hidden until midnight:** in the play demo, Objective markers don't show and can't be
  touched until the clock strikes twelve (which ones appear will depend on the monster, coming later).
- **Midnight turns menacing.** When the clock strikes twelve (play demo only), over a few seconds: every
  light source (players' flashlights included) flickers on its own uneasy rhythm, with its whole pool of light dipping together (lit cells,
  street surface, lamp globes, van headlights, lit windows, the porch light). Dips are slow and partial,
  never a strobe (at most ~1.4 dips a second per light). The clocktower's dials sputter and go out, the rain turns blood red, doubles and drives in on the wind, the
  firs sway, the cold blue night shifts to a muted red, and the night closes in a little (dimmer sky light, nearer fog). Code: `src/render/dread.js`.
- **Midnight demo.** The second play button starts the game at midnight: objectives out, the town already
  menacing. **Play demo** (or `Y`) starts the standard 11 PM game.
- **Investigating.** When a runner reaches an unused Investigation space, a prompt asks **Investigate?** It also
  offers a last chance to brace: tap unused rolled dice (or roll a white die from reserve) to slot them into Defense
  before answering, since an Attack Obol strikes at once.
  (Yes / No; on a keyboard Enter or Y = yes, Escape or N = no). **No** runs on through the space and leaves
  it for later. **Yes** draws a random **Obol** from a shared bag for that player, shown in a short reveal and
  on the scoreboard.
- **Skills.** Each player has their own Skills sheet with two tabs, **Skills** (their Equipment) and
  **Alchemy** (every Obol they draw). Open it from the dock (or `I`) for the current player; the player chips
  at its top switch to anyone else.
- **Alchemy** (Alchemy tab of the Skills sheet; called Obolcraft until 2026-12-05): trade Obols for recipes. Obol colours
  share the damage-type theme (Attack red = Physical, Event blue = Mental, Equipment green = Spiritual, plus
  yellow Evidence); a black slot takes any colour. Recipes (costs 2026-12-05; the TOC's Alchemy discounts
  them: docs/TOC.md): three red + any → reduce Physical injury by a tier; three blue + any → Mental; three green + any
  → Spiritual; any four → draw an Equipment card; yellow + red + blue + green + yellow + any → **resurrect** a dead
  player at your location (unhurt). Tap **Craft**, check or swap which Obols pay (the game suggests a
  payment that keeps your rarer colours), and confirm. On your own turn, before or between moves. Twelve **brews** on top of
  these (docs/ALCHEMY.md), known by some characters (dealt by their Alchemy) or taught by the Apothecary's staff; recipes they can't use aren't listed.
- **Obols** come in four kinds: **Attack** (bloody red), **Event** (misty blue), **Equipment** (shiny green)
  and **Evidence** (glowing yellow). The bag holds 7 of each (28) by default; when it's empty, investigating
  finds nothing.
- **Game settings** (the ⚙ button under the play buttons) adjust the mechanics: number of characters
  (1 to 4; 1 plays solo, and the clock moves on after each of your turns), starting black dice,
  movement slots, Quick or Tactical movement, slots when starting in light, the light level that counts as lit, minutes per turn, turns
  until midnight, stopping on every marker, asking before investigating, and the number of each Obol. They're
  saved on this device (`DEFAULT_CONFIG` in `src/play/play.js`), and changing them restarts a game in progress.
- **Running and the camera.** Runners jog at ~3.2 m/s, flashlights held steady and sweeping slowly, (hold ⏩ to fast-forward), and the camera
  drifts ahead toward the next place the runner stops for a decision.
- **Turns don't wait for running.** A move is worked out the moment the player gives their input. As soon
  as they've made their last choice (or none is needed), the turn passes and the camera pans to the next
  player while the last figure is still jogging into place. Several players can be running at once; marker
  bursts and fading happen when a runner actually reaches the marker. Holding the board fast-forwards
  everyone who is still running.
- **Unlocked doors look unlocked.** When a runner reaches a Key, every locked and one-way door in its
  building changes to an unlocked door: ajar like any open door, with the green mark under it (and from then
  on they pass both ways). This only shows while playing;
  Restart locks them again.
- **Kit:** every figure carries a dim incandescent flashlight (a warm lens and a faint beam, swinging with
  the arm; it's for looks and doesn't change the lighting rules) and a backpack: P1 a navy 90s school pack,
  P2 a neon colour-block pack, P3 a canvas daypack with a rolled blanket, P4 an external-frame hiking pack
  with a bedroll.
- **Name tags** (P1–P4, in the player's colour) float over each figure and show through buildings so you
  can always find everyone; they stay readable when zoomed out (stacking when players share a cell) and
  fade to nearly transparent when you zoom in close. The current player's tag pulses and a ring in their
  colour marks them.
- After a move the turn passes to the next player. Dice counts are per player (scoreboard in the panel);
  markers are shared: a die or research collected by one player is gone for everyone, and a key unlocks its
  building's doors for everyone.
- The pawn starts on the **Start space** (paint one first).
- The black dice roll at the start of the turn (by themselves with Tap to go; else **Roll** or `Enter`), and the pawn
  moves one cell per pip.
- **Three movement modes** (chosen on the New game screen, or Game settings → Movement):
  - **Tap to go** (the default): every space in reach is lit; tap one and the pawn walks the best way there.
  - **Quick**: the pawn runs on by itself while there's only one way forward, and stops at a
    fork, a marker, the start of every move, and when its moves run out.
  - **Tactical**: it stops at **every step** and asks which way to go.
  - Switch any time during a game under **More → Movement** in the dock; the change applies from the next step and becomes the default for
    new games.
- **Every stop is a stop** (Quick and Tactical; with Tap to go, tap another lit space). Stopped anywhere (out of moves, at a fork or marker, at each step in Tactical, at
  the Investigate? prompt), the player can roll white dice, slot dice into Movement or Defense, use equipment
  and Alchemy. Movement dice slotted mid-move join the move when a direction is picked ("+2 joins your 3
  moves"). Stopped, **every reachable way is offered, back the way it came included**; only Quick movement's
  running between stops keeps going forward. Big round arrow buttons sit on the cells it can go to: tap or
  click one (a tap near one on the board works too), or use the **arrow keys** (relative to the camera).
  At a stop mid-move the dice tray folds down to one line so the board and every arrow stay in view; **Dice**
  opens it. **Stop here & end turn** gives up the moves left (it asks first).
- **Minimize the dice tray** with its **–** button for a clear view of the board: it tucks into a small
  **🎲 Dice** pill (tap to bring it back). A new roll opens it again, so you always see what you rolled.
- **Starting a game** turns on **Orbit mode** (one finger moves the camera, two fingers turn it; the editor keeps its own setting)
  and frames the board from behind the players, slanted, looking a few cells ahead of them: out of the van,
  or the way they last moved (`frameAhead` in `src/app/pointer.js`).
- **When the moves run out** the turn waits for **End turn** while there's anything left to use (dice, white
  dice, equipment or Obols); with nothing left, it ends by itself.
- **Follow streets** (on by default): on a street, the start space or a bridge, the pawn only goes where the
  road goes (two ways on a straight street, three at a T, and so on), plus through any door beside it and onto
  any walking path that meets the road (a path joining the side of a street is a junction: Quick movement stops
  there, and bots route along it).
- **Phones:** a floating bar at the bottom holds the die, the status and a big **Roll** button, so the panel
  can stay folded away; starting the demo on a phone folds the panel and zooms in on the pawn.
- Movement follows the board rules: walkable cells only; walls, windows, locked doors and one-way doors
  (against their arrow) stop it; walking over a **Key** unlocks its building's locked and one-way doors for
  the rest of the game.
- **Touching a marker** (passing over it or landing on it) collects it straight away: the badge pops with a
  coloured flash and a label floats up with the marker's name (`White Dice`, `Black Dice`, `Research`,
  `Key`, `Investigation`, `Objective`). The pawn **stops on every marker** and asks
  which way to go next, even if there's only one way on. Each marker works once; the panel counts White Dice
  collected and Black Dice attuned.
- Collected markers turn into a smaller greyscale badge with a green check mark, and hover says
  `(collected)` / `(attuned)` / `(picked up)` / `(visited)` / `(used)`. This only shows while playing; the board itself is unchanged.
- **Follow** keeps the camera on the pawn; **Restart** puts it back on the Start space and brings faded markers back.

The demo never changes the board. Its logic is in `src/play/play.js`.

### Movement check

The **Movement** tool (`M`) checks routes with the same rules your game will use:

- **Click a start cell**, then hover any cell: the shortest route is drawn and the info box gives the move
  count (`O11 → J11: 5 moves`) or says there is no route. Click a cell to pin it as the destination; click
  the start again (or press `Esc`) to clear.
- **Range** shades every cell reachable within N moves (brighter = closer) and counts them.
- **Allow diagonal moves** adds diagonal steps. A diagonal step needs both ways round the corner to be clear,
  so you can't squeeze between two walls or past a door's frame.

Rules: you can only enter **walkable** cells; **walls, windows and locked doors** can't be crossed;
**unlocked doors** can be crossed both ways; **one-way doors** only in their arrow's direction. Each move is
one cell.

**Keys** (on by default, **Keys unlock doors**): walking onto a Key marker picks it up (a key on the start
cell counts too), and from then on every locked and one-way door in that key's building passes both ways.
The search tracks which keys you carry, so a route detours to fetch a key when that's the only way in or
it's shorter; the info box says where (`Picks up a key at M10`) and the key gets a gold ring. Range shading
uses the same rule. Keys whose buildings unlock the same doors count as one; up to 8 distinct keys are
tracked at once (`MAX_KEY_GROUPS`). The rules live in `src/core/state.js` (`canCross`, `canStep`, `keyGroups`, `moveField`, `route`) so game code can
reuse them.

### Condemned buildings

**Condemned** (an Indoor subcategory, blocked by default) builds itself: paint any shape and walls go up
automatically round its outside edge. Edges that face a street, start space or bridge become the frontage:
**boarded-up windows**, with one **boarded-up door** in the middle of each straight run of frontage (so a
corner building gets one on each street). Sides that don't face a street are plain walls. The openings are
sheeted with weathered plywood and nailed across with planks, and the inside is full of rubble and junk.

- The walls follow the shape as you paint or erase, so you never draw them by hand. They aren't stored;
  they're rebuilt from the cells (`autoEdges` in `src/core/state.js`).
- Boarded doors and windows block movement and light, like walls.
- A wall, door or window you draw yourself on the same edge replaces the automatic piece (for example, a
  door to make one way in). The Erase tool can't remove automatic pieces; change the cells instead.
- Hover says `Boarded-up door (condemned)`; the info box counts boarded doors and windows; exported edges
  include the automatic ones with `"auto": true`.

### Walls and doors

Walls, doors and windows are a separate tool (**Walls & doors** in the panel, or `W` / `D` / `K` / `O` / `G` / `X`) because they live
on the **edges between cells**, not in cells:

- **Drag along grid lines** to draw walls; the pointer snaps to grid corners.
- **Click an edge** to place a single piece; clicking the same piece again removes it.
- **Rectangle** (or Shift-drag) outlines a room. With **Erase**, it clears every wall and door inside the
  rectangle.
- **Doors are centred on their edge, between the two cells.** Each is a 1.2 m opening in a dark wooden casing,
  with wall on either side and a panelled leaf (two rails, a brass knob) hinged on the west/north jamb: the same
  door the clues hang on (designer, 2026-12-17). Open doors stand ajar, about 23 degrees, into the building.
  Whether a door is open or locked reads from a small mark on the ground under it: green open, red locked.
- **Three kinds of door**, all centred on their edge:

  | Door | Key | Looks | Movement | Light |
  |------|-----|-------|----------|-------|
  | Unlocked | `D` | Ajar, green mark under it | Both ways | Passes |
  | Locked | `K` | Shut, red mark under it | Blocked | Blocked |
  | One-way | `O` | Ajar toward the side it opens to, small green arrow on the floor | Only the arrow's way | Blocked |

  For a one-way door, **click on the side people come from**; the arrow points through to the other cell.
  Clicking it again from the other side flips it; clicking from the same side removes it. Hover shows
  e.g. `One-way door L11 → M11`, and exported JSON gives `"type": "oneWayDoor"` with `passFrom` / `passTo`.
- **Windows** (`G`) are large storefront windows centred on their edge: masonry piers at the ends, a painted
  wooden bulkhead under a big glass pane, and mullions/transoms that vary from window to window (two panes
  with a transom, three panes, one big pane with transom lights, four narrow panes), in old painted-frame
  colours (dark green, oxblood, black, cream, navy). Glass glows warm when light reaches either side.
- **Light:** walls, locked doors and one-way doors block light; unlocked doors and windows let it through.
- Walls are **full height (2.6 m)** by default. Tick **Low walls (cutaway view)** in the View menu to cut them
  down so you can see into rooms.
- Props never poke through walls: outdoors, next to a building, a wall or the clocktower, trees and other props
  stay inside their own cell on that side (big ones shrink to fit), and every upright prop (trees, headstones,
  posts, furniture) rises with the ground as one rigid piece, so on hills it can't stretch or lean into a
  levelled building next door.

### Water and bridges

- Water cells sit below the land: the surface is about 2 m under street level and the bed about 3.6 m down,
  so banks show around every lake and river.
- **Rivers flow from the right side of the board to the left, following the painted path.** Each connected
  river starts at its right-most cells; flow follows the walking distance from there, so a river that bends
  down and back across turns with it. Lakes are still water.
- Painting water makes a cell unwalkable; painting land over water makes it walkable again and removes any
  bridge.
- **Bridges are steel through-truss road bridges** in the Pacific Northwest style (loosely after Snohomish's
  Avenue D bridge), old and rain-soaked rather than freshly painted: Warren trusses with inclined end posts
  and verticals and overhead struts with X bracing, in a dark, wet rust brown with a soft sheen; an asphalt
  deck with worn centre-line paint, a concrete edge girder and pipe railings; and round concrete piers with
  cap beams in the water at each end and every two cells. The concrete is darkened by the weather, damper
  toward the water, with faint rust staining under the deck. The colouring is drawn in the shader from
  world position (`weather()` in `src/render/bridge.js`), so it stays the same scale on every beam and pier.
  On slopes every bridge part takes the deck level from the bridge cell it sits on or overhangs (within
  half a cell), and the road cells at each end are held at that level, so road, deck and frame line up. Connected bridge cells form one bridge, so a
  line of three bridge cells is one two-lane, three-cell span (`src/render/bridge.js`).
- **Bridge** only applies to water cells and makes them walkable. Each bridge cell knows which way it spans
  (`bridgeAxis()` in `src/core/state.js`, and `bridgeAxis` in exported JSON): toward land or other bridge cells
  and across the water. That is what future bridge assets and pylons should use.

## Elevation

**Elevation** in the View section picks a board-wide preset. All are mild; nothing changes how cells, walls,
light or movement work.

| Preset | Shape |
|--------|-------|
| Flat | Level ground (the default, exactly as before) |
| Gentle hillside | Rises about 4 % from the bottom row to the top (≈7 m over the default board), with soft left-to-right undulations |
| Rolling hills | Soft hills and dips across the whole board, up to about 3 m either way |
| Hill and hollow | A rounded rise toward the top right (≈5 m), a damp hollow toward the bottom left, a low ridge between |
| Coastal bluff | Low beach along the left (west) edge, a bluff of about 5 m up to the town over three or four spaces, a headland rising toward the top left, a gentle hill on the right (Cape Lament) |

Everything follows the ground: tiles, streets, water, walls, props, bridges, lamps, markers and the
surrounding forest. Each preset is one height formula in `TERRAIN_PRESETS` (`src/render/terrain.js`), written so
the same text runs on the GPU (lifting every vertex) and in JavaScript (picking cells under the pointer).
The preset is saved with the board, and exported cells carry their ground `elevation` in metres when the
board isn't flat.

Some cells level the ground instead of following it (each connected group is handled together):

- **Lakes** sit level at the height of their lowest cell, so the banks rise around them.
- **Rivers** are flattened and lowered to their lowest point, wherever they run.
- **Buildings** (connected indoor cells) are levelled at their average ground height,
  then moved to meet the street at their doors, so no street buries a door. A stone foundation
  shows where the ground outside falls away, and a retaining wall where the building is dug into the slope. A door
  standing more than 0.6 m over open ground outside gets stone steps down (`src/render/doorSteps.js`).
- **Walls, doors and windows** always stand upright. On the edge of a building they stand on its level
  floor and reach straight down to the ground outside; a wall across open sloping ground steps down the
  slope in upright sections. (They're placed at their final height in `refreshPropsAndWalls`, not bent by
  the terrain shader.)
- **Roads** (streets, start spaces and paths) are smoothed. Each road cell gets its own level, pulled toward
  the road cells beside it, so bumps and kinks even out while the road still climbs a hill. A road cell
  touching a building or premade landmark is pulled firmly to that building's floor, so the street in front
  of a shop runs level with it. Between road cells the surface is blended along the road only, never
  across it, so a road is level from kerb to kerb instead of tilting with the hillside.
- **Bridges** keep the height of the road on their banks; their piers stretch down to the lowered riverbed.

These levels are per-cell overrides (`updateOverrides` in `src/render/terrain.js`) read by every shader through a
small texture, and they're what the exported `elevation` reports. On the Flat preset nothing changes.

## Scale

One cell is about **7 m (23 ft)**: the width of a narrow two-lane street with small sidewalks. The default
board is roughly 140 × 182 m. Everything is built in metres and converted through `METERS_PER_CELL` in
`src/core/scale.js`:

- Douglas firs 16–44 m tall (about 2–6 cells), younger ones at the forest edge
- A small reference house (9 × 8 m, about 1.3 × 1.1 cells, 3 m walls) in the clearing beside the board
- **Show small home at cursor** draws that house as a ghost where you hover
- Props, walls (2.6 m), doors (1.2 m), bridges and water depth all use real sizes

Trees between the camera and the board dissolve so they never hide cells.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (works from any sub-path, e.g. GitHub Pages)
npm test           # headless rules tests (plain Node: no browser, no three.js)
```

## Performance on phones

- **Render on demand.** The scene redraws at full rate only while something is happening (a finger or the
  camera moving, a runner jogging, dice tumbling, a marker burst, a monster stalking, midnight setting in).
  Otherwise it ticks over at an idle rate, so rain, water and flicker keep moving but the phone stays cool.
- **Quality** (View menu: Low / Medium / High, remembered per device). Sets render resolution, shadows, how
  many trees ring the town, how much rain falls, and the idle frame rate. After midnight the town never keeps
  still (monster, danger rings, flicker, swaying trees, downpour), so it rests at a smoother midnight rate:

  | | Resolution | Shadows | Trees | Rain | Idle fps | After midnight |
  |---|---|---|---|---|---|---|
  | Low | 1× | off | 35% | 35% | 12 | 30 |
  | Medium | up to 1.5× | 1024 | 65% | 60% | 20 | 30 |
  | High | up to 2× | 2048 | 100% | 100% | 30 | full rate |

  Phones start on Medium, computers on High. `QUALITY` in `src/render/scene.js`.
- **FPS** (View menu) shows the real frame rate, whether it's in active, idle or midnight mode, and the
  resolution when automatic resolution has lowered it: handy when trying the game on a phone.
- **Auto resolution** (View menu, on by default, remembered per device). When frames that should run at full
  rate drop below about 28 fps for a second, the game draws fewer pixels, a step at a time (85%, 70%, 60%,
  50% of the quality's resolution, never below 0.75×); after 4 s at 50 fps or better it steps back up.
  Changing quality starts again at full resolution. `autoResolution` in `src/app/loop.js`.
- **Shadows on demand.** The moon's shadow map is redrawn only when something that casts a shadow may have
  changed: the board was edited, tiles are easing, figures or dice are moving, or a shadow-casting part of
  a building moved near the view (the playground's swing and merry-go-round, the burned house's swing; at
  most 4 a second). Otherwise only a safety redraw every 2 s. Buildings report their own moving parts
  (`movedCasters` in `src/render/landmarks.js`), so new animated models are covered automatically. Orbiting or panning the camera never redraws it. Before this, every frame
  drew the whole board twice (once for the view, once for its shadows).
- **Shadow window.** The shadows cover only the ground in view plus a margin (30% each side), worked out in
  moonlight space so everything casting into the view is included; a view taking in most of the board gets
  the whole board. The window moves, and shadows are redrawn, only when the view leaves it or zooms well in.
  On a 60 × 60 forest a close-up's shadow redraw fell from 3.4M to 1.0M triangles, and shadows near the
  camera are sharper. `fitShadows` in `src/render/scene.js`.
- **Culling chunks.** Heavy props (anything with 20k+ triangles on the board, such as forest firs) are drawn
  in batches of 6 × 6 spaces, and the forest ring around the town in square sectors, so the renderer skips
  batches that are off screen; forest sectors wholly beyond the fog are skipped too. Light props stay one
  batch each, to keep draw calls down. On Hawthorn Bend a close-up now draws about 260k triangles instead
  of 630k, and on a 60 × 60 forest about 0.8 million instead of 3.8 million.
- **Asset budget**: what a tile, building or character may cost, measured on a Pixel 10a:
  [`docs/ASSET_BUDGET.md`](docs/ASSET_BUDGET.md).
- **Stress test** (editor: File → Stress test). Fills a board (26 × 20, or the largest, 35 × 35)
  with any tile, walkable or blocked, or any premade building, or takes the map as it is, adds **animated
  figures** if asked (the four investigators and the monster models from `public/models/manifest.json`, 6 or
  12, walking in rings round the middle, attacking now and then, shadows redrawn every frame), then measures
  the whole board and a close-up, 6 s each: frames per second (average and the slowest 10%), triangles
  and draw calls per frame, the extra triangles in a shadow redraw, and the **frame cost**: for the last 2 s
  every frame waits for the GPU to finish, so its time covers CPU and GPU end to end. Frame rate stops at the
  screen's refresh rate (often 60), frame cost doesn't, so **headroom** (how many times the slowest 10% of
  frames fit in 33 ms, i.e. 30 fps) shows how much is left: from the frame rate ("at least", when it sits at the
  refresh rate) or the frame cost (which errs high: the wait itself adds time on some phone GPUs), whichever shows more. Where the browser has GPU timers, GPU time is
  reported too. Counts include the shadow pass (three.js would reset them between the two). Midnight effects can be on or off; indoor
  floors are split into 4 × 4 rooms. The editor's board is set aside (autosave off) and comes back when the
  panel closes; automatic resolution is paused so the quality is measured as set. **Copy results** puts the
  numbers on the clipboard. `src/editor/stressTest.js`, boards from `src/core/stressBoard.js`.

## View menu

The cell info box (hovered cell and board counts) has a **–** button that folds it down to a small
**ⓘ Cell info** chip; tap the chip to bring it back. The choice is remembered on that device.

The round **eye button** in the top-right corner opens a compact column of view controls (`V` toggles it):
**Layer** (All / Area / Light / Move), **Camera** (Angled / Top / Orbit mode) and **Show** toggles (Labels,
Atmosphere, Low walls, Markers, FPS) and **Quality** (Low / Medium / High). The button shows the current layer even when the menu is closed. Buttons
are at least 40 px tall for fingers. The menu starts open on wide screens and closed on phones, and
remembers how you left it.

**Tap or click off an open window to minimise it**: with the side panel or the view menu open, a press
anywhere outside it closes it. If that press lands on the board it only closes the window; it doesn't paint,
draw a wall or move the camera. On phones the side panel stops short of the view button, so its minimise
button is always reachable. Elevation presets stay in the side panel (they're saved with the board).

## Controls

| Action | Input |
|--------|-------|
| Paint with the current brush | Left-drag |
| Paint a rectangle | Shift + left-drag, or the **Rectangle** toggle (`R`) |
| Choose a brush | `1` Ground · `2` Hardwood · `7` Lake · `8` River · `9` Bridge · `3` No light · `4` Light source · `L` Lit lamp · `5` Walkable · `6` Blocked · `0` Reset (other subcategories: click) |
| Play demo | `Y`, then click or tap a lit space to walk there (Quick / Tactical: `Enter` to roll, click or arrow keys to choose a way) |
| Markers | `P` (pick a marker, click/drag on walkable cells) |
| Movement check | `M` (click start, hover/click destination, `Esc` clears) |
| Walls & doors | `W` wall · `D` unlocked door · `K` locked door · `O` one-way door · `G` window · `X` erase |
| Orbit camera | Right-drag, or two-finger drag on touch (every mode) |
| Zoom | Mouse wheel or pinch; zooms toward the pointer, so you can zoom into any corner of the board |
| Pan | Middle-drag, Shift + right-drag (trackpads), hold `Space` and left-drag, arrow keys; in **Orbit mode** (the game, Home Base) left-drag or one finger |
| Focus a cell | `F` flies in close to the cell or edge under the pointer |
| Camera presets | `A` angled · `T` top-down |
| Undo / redo | `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` (or `Ctrl+Y`) |
| Touch | One finger paints (moves the camera in Orbit mode, the game and Home Base); two fingers turn the camera round the point between them, pinch zooms |

**Board size** sets columns and rows. Cells are kept from the top-left (A1) corner; shrinking removes cells past
the new edge, and undo restores them.

The **View** buttons isolate one layer at a time (Area, Light, Move) when the combined view gets busy.

## Saving

The board autosaves to your browser's local storage. **Export JSON** / **Import JSON** move layouts between
machines (the file carries the board size); **Save PNG** grabs the current view. Inside the published claude.ai page, downloads go through claude.ai's save
prompt (you confirm each file); everywhere else they download directly. **Copy JSON** always works too. The JSON is deliberately plain so
future tools can read it:

```json
{
  "format": "minty-pickle-grid",
  "version": 3,
  "cols": 20,
  "rows": 26,
  "cells": [
    { "x": 0, "y": 0, "id": "A1", "area": "outdoor", "sub": null, "lit": false, "walkable": true, "bridge": false },
    { "x": 9, "y": 4, "id": "J5", "area": "water", "sub": "river", "lit": true, "walkable": true, "bridge": true, "bridgeAxis": "y" }
  ],
  "edges": [
    { "edge": "v", "x": 3, "y": 2, "type": "wall", "between": ["C3", "D3"] },
    { "edge": "h", "x": 5, "y": 9, "type": "door", "between": ["F9", "F10"] }
  ]
}
```

An edge `"v"` at (x, y) is the west side of cell (x, y); `"h"` is its north side. `between` names the two
cells it separates (`null` past the board edge).

Older files still import: version 1 (`"indoor": true/false`) and version 2 (no subcategories for
outdoor/indoor, no edges) are converted on load, outdoor to Ground and indoor to Hardwood.

A map file may also carry details: `"meta": { "id", "name", "description", "created", "updated" }`
(`src/core/mapFormat.js`). Files from a newer version of the app are refused with a message rather than
half-loaded, and a saved game pasted into Import is recognised and turned away.

**Ready to play?** (under the file buttons) checks the board against what the game needs
(`src/core/mapCheck.js`): a Start space whose front cell is open (errors stop play), Investigation spots
(4 or more, one per evidence card), Objective markers in 3 separate buildings for monsters that hunt
townspeople, markers on blocked cells, and markers players can't reach from the start (doors, locks and
keys counted), maps over 35 × 35, and (in the editor, where the board is drawn) the board's triangle count
against the phone budget of 1.1M, warning when it's over. The future game will run the same check before
letting a custom map be played.

**Saved games** (`src/core/saveFormat.js`, used by the game build to come) hold the rules state, which is
plain JSON including the seeded random-number state, so a loaded game continues exactly as it would have,
plus a full copy of the map, so editing or deleting the map later never breaks a save. Saves from a newer
version are refused; older ones pass through `upgradeState()`, where each future rules change adds a step.

**Storage** (`src/core/storage.js`) is one interface for the planner's board, a library of maps, saved games
and preferences, over a swappable backend: browser storage today, a folder of files in a desktop build later,
memory in tests. Blocked or full storage never crashes the app. The planner's board keeps the key it has
always used, so existing boards carry over.

## Game architecture (rules, view, sessions)

The game is split so the same rules can run on one phone today and on a server for multiplayer later:

- **Rules** (`src/game/rules.js`, `src/game/monsters.js`): the whole game as **plain JSON state** and pure
  functions. `newGame(board, setup)` makes a game; `applyAction(state, board, action)` applies one action
  (`roll`, `slot`, `rollWhite`, `move`, `choose`, `investigate`) and returns `events` (step, collect, obol,
  rolled, turn, midnight, monsterSpawn, monsterStep, monsterAttack). No three.js, no DOM, no timers.
  **All randomness** (dice, Obol draws, monster choices) comes from a seeded generator kept *in the state*,
  so whoever applies the actions decides every roll, and replaying the same actions from the same seed gives
  the same game. Actions carry a `seat`; one for a seat that isn't the current player is rejected.
- **Board** (`src/game/board.js`): the rules read the map through `createBoard(grid)` (light levels, key
  groups, start cell, cached until the board changes). `boardFromJSON(saved)` rebuilds it from a saved board,
  e.g. on a server.
- **Sessions** (`src/game/session.js`): the only thing the view talks to. `createLocalSession` is today's
  hot-seat game on one device. `createHost` / `createClient` are the multiplayer shape (below).
- **View** (`src/play/play.js`): figures, animation, camera, name tags, the dice tumble, monster figures. It sends
  actions to the session and animates the events that come back; it never changes the game itself.
- **Tests** (`tests/rules.test.js`, `npm test`): whole games played headless by a bot, determinism, JSON
  round-trips, rejected moves, Obols, midnight, monsters stalking and attacking, the board travelling as
  JSON, and a host with two phones staying in sync with seats enforced.

### Monster rules played (Nov 26 answers)

Barghest: can't enter buildings; Death Gaze at the end of its turn hits everyone in line of sight (straight
lines; walls, doors and buildings block it, windows don't) for 10; Shadow Trap springs at once where it lands
(🎲🎲 to everyone beside it). Skinwalker: Bear Maul drags whoever it hurts up to 5 spaces into the nearest
building; once a game the first investigator at its Lair stuns it (skips its next turn, toughness 0 till
then). Wendigo: Feed lures everyone within 4 by the same die, then Consumes everyone in Close range and
heals all that got through; Regeneration heals 4 at the end of its turn, off until a Consume lands (or for
good). Ushi-Oni: Abduct's 🎲🎲 attack Seizes whoever it hurts (Death's Door, can't move; damage through its
toughness or a weakness hit frees them); at the end of its turn it heads 10 toward its Lair through walls
(salt stops it), carrying them, and kills them there at the end of the round. Banshee: she rises onto the
rooftop over her Lair (its building, or the nearest roof to it); Perch at the end of
her turn, to the rooftop (a building floor or a premade building, not fences, wrecks or towers) nearest the
player closest to the heirloom; on a roof she's out of Close range; Keen only reaches outdoor spaces; the
heirloom (a signed ring) is picked up at the Funeral Parlor and set down from Team (Set down); brought to
the Unmarked Grave (any Objective marker on a cemetery space, or one set to that site), it defeats her at once. Adze: its
the Nest has toughness 2 and isn't immune to Iron (Iron weapons hurt it); its
victims come out as soon as the team knows it's the Adze (all its evidence, or named right), or at midnight;
the turn it rises its swarms only gather; then each swarm flies from the Lair 6 spaces a turn toward its
victim (walls and windows stop it, doors don't, locked or not; with no way through it scatters; one swarm per victim at a time, so a second one goes after another
victim), shown as a cloud in its victim's colour (each victim has one: a ring at their feet), with its flight
line on the board (solid for next turn's 6 spaces, ending in a landing ring; dots the rest of the way) and a
badge over the victim ("Swarm: strikes in N turns", or a pulsing "Strikes next turn"; Defended or No one
guarding; the swarm's health, orange once Fire has singed it, and the cloud itself turns partly orange); a swarm
just sent out leaves a fading trail from the Lair, its line draws itself out and its badge says "New swarm" for
a few seconds (src/play/swarmGuide.js); it settles right beside its victim and strikes on the
Adze's next turn (on the nearest living victim if its own has died); each swarm has 4 health that any Fire
attack wears down (Skills lists swarms in range as targets): at 0 it's alight, flaming orange, and it flies
back to the hive and burns the Nest for 3 piercing damage; a defender's Defense die is exhausted only when a
strike gets past them (a block costs nothing for good), and each swarm a defender beats off costs the Nest 2
health, through its toughness; one victim per investigator (all three with three or more), and playing solo
all three wait together in the Hospital, only one swarm is on the map at a time (2 health instead of 4), a
failed block exhausts nothing and the Nest has no toughness (0); a victim survives the first hit
that gets through (wounded) and dies to the second; a victim's death costs everyone one die × the dead. Redcap: toughness-ignoring (Piercing) hits can't kill it.
Monster heals now really heal.

### Combat on the board (no pop-up cards)
Skills and damage show where they happen instead of in a card to dismiss (src/play/combatFx.js):
- **Launching a skill**: the button presses in and flashes gold with a ring (a `ui-sfx` event, `skill-launch`,
  for the sound effects to come), the Skills sheet closes, and the investigator lunges (Close) or fires a tracer
  (Mid / Long; orange for Fire) at the target. Support skills float their name in gold over whoever they touched.
- **Damage blobs** rise off whoever was hit, in symbols, numbers and colour only: a steel shield with what was
  blocked, then "−N" for what got through (the damage type's colour on an investigator, red on a monster; a
  gold ✦ for a weakness hit; a grey −0 when nothing did). An investigator flinches, and the injury tier's name
  rises just after (☠ for a death). The monster's health ring ticks down as before.
- **Death's Door**: a red halo under the pawn, and a red edge on the screen while it's that player's turn.
- **Equipment found**: a small card flies from the pawn into the Skills button, which pulses; a slim toast names
  it ("tap to look" opens that investigator's Skills). No card to dismiss.
- **Events**: an Event with a choice shows only its choice card at the bottom (the board stays in view); one
  without a choice is a banner at the top that fades after a few seconds (tap it to read it all, again to close).
- **Evidence** (and the Attack card the first time something unseen strikes, and the Lair at midnight) flies into
  the Case button with a toast ("tap for the Casebook"); the unseen strike itself is a damage blob on the pawn.
- **Small things on the board**: an Obol rises over the pawn as "+1 ● Evidence" in its colour; an Exhausted die
  as "⛓ −1 die" (purple); Alchemy as "✦ Alchemy" over whoever it was for, with a toast naming the recipe; an
  Adze victim takes a damage blob, then "🛡 Saved", "Wounded" or "☠".
- **Scouting and Care Packages**: the Equipment shows as collapsed tiles in even rows (five: three over two;
  four: two over two), each with its name and its elements (each once). Tap
  one and it shows in full in the panel above (with Take, for a Care Package), one at a time. The Care Package
  sheet is compact so the card and every tile fit without scrolling.
- After a Care Package falls, the camera goes back to whoever's turn it is (follow on or off).
- **Camera on anyone**: in the Team sheet, tap an investigator's name (the chip marked ⌖, or the name over
  their injuries): the sheet closes and the camera glides over their shoulder and follows them as they move,
  until the turn passes on (then it's back to whoever is up). app/pointer.js `focusPlayer`, play.js `focusOn`.
- **Who has the objective item**: anyone carrying one (the heirloom, the candle, the cosor, holy water, the
  gown, the ring, the finger bone) has a gold-ringed badge with its icon bobbing over their name tag (grey for a
  candle gone out), and the icon on their name in the Team sheet and the team strip. verbs.js `ITEMS[].icon`.
- A die past 6 shows its number instead of pips, and slots like any other.
Full-screen cards are left for the big moments: the monster rising, naming it, all the evidence in, the end.
The full sentence for each of these is in the message feed.

### Skip to midnight
Once all the evidence is in (before midnight), the Casebook offers **Skip to midnight**: at the start of a turn,
before rolling, the clock goes to 12 and midnight strikes at once, just as the clock would (the monster rises,
the objectives appear, the night's 24 turns start). rules.js `canSkipToMidnight` / action `midnight`.
Where a family shares its evidence (the Barghests), naming the right one settles it, before the last evidence or after.

### Monster cards as players read them

`src/game/cards/monsterText.js` holds each card's player-facing wording: short constant rules, what each
ability does, each weakness-track step, and the objective, in plain words with icons (👣 moves, 🎲 a die of
damage, ◎ everyone in reach, ✚ heals, ⛓ exhaust, ⌛ a round, numbered site badges). The rules still read the
card text in `monsters.js`, so rewording a card there never changes how it plays. The Field Guide and the
reveal card draw it the same way (`guideDetails` in panels.js): health, toughness and action dice up top;
traits, weak to, immune to; the rules; each ability with the die faces that call it and its damage type in
colour; the weakness track as numbered steps; the objective; and the evidence (Field Guide only).

### The mystery (evidence, Casebook, Field Guide)

Each game secretly draws one monster from the chosen **monster pool** (Game settings → Monster: Mystery,
pools: all, flesh and blood, spirits and shadows, old-world folklore). Its 13 cards live in
`src/game/cards/monsters.js` (transcribed from the physical cards), the evidence names and board looks in
`src/game/cards/evidence.js`, and the rules in `src/game/mystery.js`.

- **Research markers** work like an Evidence Obol: stepping on one lets you choose a face-down Evidence card to
  reveal (once per marker).
- **Equipment markers** (green toolbox): touching one gives an **Equipment Obol** (for the Alchemy) and draws an
  **Equipment card** as if the Obol had been drawn (once per marker). A **sealed room** is a locked room no key on
  the map opens (its building holds no Key). Random layouts deal Equipment markers into the sealed rooms first, one
  each. Keys don't open them; any door opener does: **Bolt Cutters** (Cut the Lock, no roll) or any item with
  **Breach** (Crowbar, Fireman's Axe, Dragon's Breath Shotgun, Splitting Maul, Sledgehammer, Thermite Charge).
  Expert bots carrying one go for a cache they've seen. Elderwood Manor's two hotel rooms (E7, F7) always hold one.
- **Evidence Obol:** the investigator chooses one of the remaining face-down Evidence cards (3 Observations +
  1 Lair). It flips for everyone, and the cell they're standing on changes to show it: a ground stain and a small
  placeholder prop with its one wrong detail moving (`src/render/clues.js`, until the Blender models come). A
  **Lair** transforms its cell for good: an opened grave, a cave mouth, a scorched transformation site, a ritual
  circle, a ruin, a wrecked room, a pit of darkness, each with its own glow (`src/render/discoveries.js`).
- **The 29 Observations** (the evidence realignment, designer, 2026-12-17; `cards/evidence.js`, paint notes in
  `docs/EVIDENCE_ART.md`): every clue is a thing on the board, an ordinary object with one wrong detail (Glass
  Broken Outward, Blood With No Body, Every Clock Stopped, A Child's Shoe, Mirrors Turned to the Wall...), true
  to the lore of every monster that holds it, and used by 3 to 7 evidence sets, so a card narrows the suspects to a
  handful without naming one. Outside a family or a cousin pair, no two monsters share 4 of their 5 pieces
  (`tests/evidence.test.js`). The per-monster notes above give each one's evidence as first built; the cards hold
  the current sets. A hunt saved before the change takes the new cards in the same places (`rules.js
  realignEvidence`). The Casebook and the card viewer show each clue's wrong detail as the card reads it. All 29
  placeholders, moving, are at `/tools/clue-sheet/` on the dev server (a still: `docs/evidence-art/clue-sheet.png`).
- **Clue places** (designer, 2026-12-17: clues appear only where they make sense; `game/cluePlaces.js`): every
  Observation and Lair names a place (`place` on its card: a room, a door, a plain wall, a window, within 3
  spaces of water, within 2 of a front door, a street, open ground...).
  - **Fit first:** when a card is turned at a spot, the rules deal a face-down card that fits the spot if one is
    left (the face-down order is secret, so nobody can tell).
  - **The trail:** if none fits, the card still turns, but its picture shows on the nearest space that fits; a
    line of pale marks runs there from where it was found, the camera follows it, and the Casebook says "found
    at X, the trail leads to Y". It tells the team that none of the cards left fits the spot, a small clue the
    designer accepted.
  - **Lairs:** the Lair rises where its picture is (the spawn point moves with it), and a Lair still hidden at
    midnight is dealt to an open spot that fits it.
  - **On the board:** a clue on a door, a wall or a window dresses the board's own: the gouges and the wet hair
    ride on the real leaf as it swings, the charms hang on its casing, the mirrors on the wall, the hole is in the
    window's glass, and all of it squashes with the walls in the cutaway view. Drag marks run toward the water;
    a child's shoe points away from the nearest front door. Roots, a burn and the torn roof have two stagings
    (in a room, out of doors). `node tools/cluePlaces.mjs` measures, on all three maps, how often a card shows
    where it was found and how long the trails run. Saves from before (`RULES_VERSION` 8) can't have their
    replays checked against the new deal.
- **Attack Obol:** the monster strikes for one die of damage of its type; the first time, its **Attack card**
  (Physical / Mental / Spiritual) is revealed. Damage is tallied per type until injuries arrive.
- **The book** (Case on the dock, or `C`; `src/play/casebook.js`; designer, 2026-12-29) fills the screen, and no page
  scrolls. At the foot of every page: **Name the monster** and **Skip to midnight**, always in sight, each saying why
  when it can't be used yet. Long texts are cut to the lines that fit (`fitPage`); a tap opens them in full.
- **Casebook**: the five evidence slots (tap one for its card, who found it and Show it on the board), the Attacks seen
  (tap for what they mean), and the suspects left; once the monster is known, its objective, steps and progress.
- **Field Guide**: the monsters that fit the evidence (Show all adds the ruled out), in pages of names; each opens
  a page laid out the same way for every monster, with health, toughness, weaknesses, immunities, objective and abilities. The team may **name the
  monster once before midnight**; a correct name earns **Initiative**: its spawn point is marked ☠ on the map.
  (Its objectives appear only with all the evidence or at midnight.) An objective can only finish the monster
  once it has been up 3 rounds (equipmentPlay.js `FINISH_AFTER`): done earlier it's **pending** and takes hold
  then, so early knowledge buys preparation, and the end always comes at night.
- **Midnight**: the monster is revealed (its full entry) and rises from its **Lair**: where the Lair card was
  found, or, if it's still hidden, a random undiscovered Investigation spot becomes the Lair (its card turns over
  and the cell transforms) and it rises there. With Initiative, that spot is the one marked ☠: searching it turns
  the Lair over, and if a search there finds something else the mark moves at once (`mystery.js` keepMark). One that
  can't enter buildings (the Barghests) rises out of doors, by its Lair. In single player a companion who thinks they
  know the monster asks you before naming it (`play/bots.js`). Monsters only
  walk on walkable cells unless their own rules say otherwise. Until each monster's
  own abilities are written it hunts like the test stalker.
- **Secrets stay secret**: the monster, the face-down cards, the spawn point and the dice generator are
  stripped by `publicState()` before anything reaches the screen or another phone.

### Defense, injuries and the monster's turn

From the Player Mat and Monster Ref Sheet (`Monsters_and_Injuries` spreadsheet):

- **Slotting through the turn.** (With Tap to go the best dice left in hand go into Defense by themselves when you
  investigate or end the turn; the tray is behind the dice in the bar.) The dice tray has a **Slot to Move / Slot to Defense** switch. Defense has 1
  slot, +1 when the turn starts in light. Slot dice whenever the tray is open: move, come back, slot more dice
  or change your defense, move again, then **End turn**. Dice used to move are spent; defense counts the moment
  it's slotted and stays up until your next turn (so it covers Attack Obols mid-turn and the monster's action).
  Ending a turn with rolled dice unused asks first. A turn ends by itself once every rolled die is used.
- **Ranges** count diagonals: **Close** = adjacent cells, **Mid** = up to 2 cells, **Long** = 3 or more. A
  monster's melee Attack reaches Close range.
- **Damage.** An attack's damage is compared with the total of the slotted defense dice: at least the damage is
  **blocked**; less gives **one tier** on that attack's track (Physical, Mental, Spiritual).
- **Injuries** (tiers add up; tracks are separate; scoreboard pips, and in full under Team):
  Physical: Sprained (one black die disabled, shown crossed out in the tray), Hobbled (−1 movement slot). Mental: Paranoid (−1 defense slot),
  Terrified (teammates within Mid range lose a defense slot). Spiritual: Doomed (defense 6s count as
  1), Hexed (shown; applies once items exist). Tier 3 on any track is **Death's Door**: one die per turn, and any
  unblocked damage **kills**. Dead players leave the board and are skipped; if everyone dies the night wins.
- **Exhaust** (e.g. "Exhaust (Defensive die)"): a slotted die of that type — the one the attack was aimed at, or
  the defender's — disappears for the rest of the game. A black die exhausted this way means that player rolls
  one fewer from then on.
- **The monster's turn.** At the start of each round the monster rolls its **action dice** (the number in the
  top right of its card: Hellhounds 4, Werewolf 3, Shadow People 0...); each die picks an ability, and they
  play **in order** at the end of the round. The banner lists them compactly (tap for the card text and to look
  at the monster) and players in danger get a pulsing red ring
  and an "In danger" tag. The danger updates live as players move. At the end of the round the monster moves
  and rolls its damage. Pursue, Outflank, Retreat, Teleport, Attack, Area Attack, Global Attack and Heal are
  played from the card text (`src/game/monsterTurn.js`); other effects (Seize, Lure, Pin, Drag, Trap, Exhaust,
  Block doors...) are named in the log and come with each monster's own rules.
- **Monsters and doors** (by the body on the card):
  - **Corporeal** monsters are stopped by locked, nailed, chained, boarded and one-way doors, but plan their
    route as if those would give way. Stuck at a door that is the next step toward their prey, they trade any
    queued attack with no one in reach for a **Bash**: one die of Physical damage to the door. Doors have
    **10** health (**12** when chained); at 0 the door is breached, an open doorway for good, for everyone.
    A bashed door shows it: pale splintered gashes across it and splinters on the floor, more the worse it
    gets (1-3 gashes, 2-6 splinters). A locked or one-way door whose Key the investigators have found
    stands open for monsters too (they carry no keys, but the door is unlocked).
  - **Incorporeal** monsters (Poltergeist, White Lady, Shadow People) phase through walls, doors and blocked
    spaces whenever they move.
  - **Semi-Corporeal** monsters (the Barghest) act as Corporeal, but leave a door alone when a later action
    that round teleports them (teleports ignore walls anyway).

### Damage-type colours

Everything tied to a damage type uses one colour and the icon from the monster cards: **Physical red** (claws),
**Mental blue** (brain), **Spiritual green** (skull). That covers the monster's announced actions, the danger
rings under threatened players (cycling colours if several types are coming), the scoreboard "In danger" tag,
injury pips and the Injuries tab, hit pop-ups, the screen-edge flash when something strikes, the Casebook's
Attack card, Field Guide chips and abilities, and the marks Attack cards leave on the board. Each action's type
is the colour of its icon on the card (grey icons have no damage type); a test pins this to the cards.

### Monster figures

Every card monster has its own low-poly figure (`src/render/monsterModels.js`), to scale with the players, with idle
motion: a hunched Werewolf; a smoky black Barghest dragging a chain; a loose pack of fiery Hellhounds, one per
action die; a pelt-draped Skinwalker in an animal skull; a 3 m Wendigo with antlers and ribs; a floating, wailing
Banshee; the Ushi-Oni, an ox head on a broad crab-like shell with splayed legs and two pincers; a knee-high
Redcap with its red cap, iron boots and pikestaff; the Poltergeist as furniture and crockery whirling in a cold
haze; the glowing, veiled White Lady; and a hunched, bald Strigoi in a burial shroud.

- **Adze**: a pulsing cocoon fixed in its Lair, mid-transformation. Its attacks are carried out by **fly swarms**
  that cross any terrain (walls, windows and locked doors stop them). At midnight its three targets ({1}, {5},
  {13}: Hotel, Bar and Infirmary Victim) become **townspeople** placed at Objective markers, each in a different
  building where the map has them. Each Victim action sends a swarm at its townsperson: a player in Close range
  can **defend** them with their slotted defense (at least the damage saves them); otherwise the victim **dies**,
  and every player suffers a Global Attack of one die per dead victim. A dead victim's attacks fall on the next
  living one; with none left, the swarms attack **every player**. The banner lists each victim as guarded or
  unguarded, and targeted victims get red rings.
- **Shadow People**: no body on the board. The darkness around each player standing in an unlit cell ripples
  unnaturally; when a player steps into a lit space, **Umbral Stab** strikes (one die, Physical) and a ring of
  human silhouettes rises around them, reaching for their shadow, then sinks away.
- **Hellhounds** (for later, with monster health): killing a hound sends the whole pack back to the Lair; only
  its weakness reduces the number of hounds.

### Adding a monster

Add an entry to `MONSTERS` in `src/game/monsters.js`:

- `label`, `note`: shown in Game settings (Monster at midnight).
- `speed`: cells per monster turn.
- `spawn(ctx)`: the cell where it appears at midnight.
- `act(ctx, monster)`: its turn, returning `{ path: [cells...], attack: seat | null, say?: text }`. The rules
  check every step against the board's walls and doors and stop at the first illegal one, and only allow an
  attack on a player in or next to its cell.
- `onAttack(ctx, monster, player)` (optional): what an attack does. Without it an attack is logged and
  animated.
- `look`: which 3D figure to use (`monsterLooks` in `src/play/play.js`; `shade` is the stooped figure with ember
  eyes).

Helpers for AI: `reach` (walking distances and paths over the real movement rules), `nearestPlayer`,
`playersInReach`, `lightAt`, `farthestFromPlayers`. Use `ctx.random()` for any randomness so a server makes
the same choices. Monsters act once at the end of every turn from midnight on. The **Test stalker** shows the
pattern: it appears as far from the players as it can, hunts the nearest one through the dark, won't step
into a well-lit cell, and lunges (with a soft red flash at the screen edges) when it reaches them. It is on by
default (Game settings → Monster at midnight → None turns it off). When it appears, a message says where and
the camera glides over to look at it (and again whenever it moves), then back to the players; its ember eyes
and a faint red glow on the ground make it easy to spot, and it is listed in the scoreboard. Changing Game settings outside a game makes the next game start fresh.

### Multiplayer (planned: a hosted realtime service)

Exactly one **host** owns the state and applies every action; phones are **clients** that send actions and
mirror the host. The host can be a small server or a cloud function next to the realtime service (or one
player's device). They talk through a **transport** with two methods (`send(message)`,
`onMessage(handler)`), so any realtime service fits behind it (Firebase, Supabase Realtime, PartyKit,
Cloudflare Durable Objects...). Messages are plain JSON:

- client → host: `join`, `claim` (a seat), `action`
- host → clients: `update` (`seq`, the whole state, the events, who holds which seat), `reject`

Every update carries the whole state (it's small), so a phone that drops off (iPhones pause pages when
locked) catches up from the next update or by sending `join`. To switch the app over: build a transport on
the chosen service, run `createHost` with `boardFromJSON(savedBoard)` where the rules should live, and give
`play.js` a `createClient` session instead of the local one; the view needs no other changes. `loopback()`
is an in-memory transport used by the tests and is a template for a real one.

## Backlog

`docs/BACKLOG.md` lists every effect that is in the game as data but not played yet (✋ equipment skills,
travel events, monster ability keywords, the weakness effects waiting on Perch and the candle,
objectives other than Kill), grouped by mechanic with the open rules questions.

## Code layout

The code is grouped by job, so a future game build can reuse the map model, rules and 3D board with its own
menus (`src/main.js` explains the same at the top):

- `src/core/` — the map model and file formats. No rendering, runs in Node.
  - `state.js` — the grid: cells, edges, light, movement, landmarks, strokes, undo/redo, JSON.
  - `mapFormat.js` — map files (with optional details), version checks. `saveFormat.js` — saved games.
  - `storage.js` — maps, saves and preferences over a swappable backend. `mapCheck.js` — Ready to play?
  - `scale.js` — metres per cell and the street cross-section.
- `src/game/` — the rules engine: state, actions, monsters, mystery, combat, sessions. No rendering.
- `src/render/` — the 3D board.
  - `scene.js` — renderer, camera, lights, sky, quality presets, shared materials.
  - `board.js` — builds and refreshes the board from the grid. `tileLook.js` — each cell's look.
  - `surroundings.js` — the forest ring, reference house, rain, atmosphere.
  - `openSea.js` — the open sea past a coastline edge: a side of the board whose edge is mostly Ocean opens onto
    the sea (no trees there, the forest floor steps aside, swells roll in toward the board); `water.js` draws the
    board's own sea, lakes and rivers.
  - `terrain.js` (elevation, road and bridge levels), `water.js`, `props.js`, `street.js`, `bridge.js`,
    `clocktower.js`, `landmarks.js`, `markers.js`, `dread.js` (midnight), `monsterModels.js`, `discoveries.js`.
- `src/editor/` — map-building tools: `painting.js`, `placing.js` (premade building preview), `walls.js`,
  `moveCheck.js`, `toolbar.js` (tools, brushes and the tile menu).
- `src/play/` — the play demo: `play.js` (figures, animation, camera), `playView.js` (HUD, dice, clock,
  choices), `panels.js` (evidence, Casebook, Field Guide, Team, Skills and Alchemy, the dock), `sheets.js` (the dock's sheets),
  `gameSettings.js`.
- `src/app/` — the shell: `config.js` (colours, brushes, `ui` state, the grid, storage), `pointer.js` (mouse
  and touch), `controls.js`, `panelControls.js`, `files.js` (export/import, PNG, dialogs, Ready to play?),
  `shell.js` (shortcuts, info box, counts, autosave), `loop.js` (the frame loop), `dom.js`,
  `gameShell.js` (title screen, New game, save/load, the game menu, My maps; `ui.mode` is
  `'title' | 'editor' | 'game'`, mirrored as `mode-*` classes on `<body>`; `.editor-only` elements hide in
  a game).
- `src/maps/` — built-in maps (map files), made by scripts in `tools/`.
- `src/main.js` — the entry: imports the modules and runs their start-up code in order.
- `src/style.css` — panel styling.

Each module's start-up code sits in an exported `init()` that `src/main.js` calls in a fixed order, and a
module that sets another module's variable does it through a setter (`__set_camTween(...)` and so on), since
ES modules can't assign each other's variables. `npm run lint` (ESLint) flags any name that doesn't resolve,
which is the usual way a refactor like this breaks.

Tiles are a single `InstancedMesh`; each cell's look comes from `cellLook()` in `src/render/tileLook.js`. That's the place
to swap flat colours for textures (road, hardwood, etc.) later. GLTF buildings and props (cars, streetlights)
can be added to the scene with three's `GLTFLoader` and positioned with `cellToWorld(x, y)`.
Bridge assets belong with the decks in `refreshWaterAndBridges()` (`src/render/board.js`): for each bridge cell, `grid.bridgeAxis(x, y)`
gives the span direction, the deck top is at `DECK_TOP`, and the water surface and bed are at `WATER_Y` and
`BED_H`, which is where pylons would stand.
