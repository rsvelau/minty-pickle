# The tutorial: "Closed Roads" (design plan)

Status: plan, not built. Designer's answers 2026-12-18 are folded in (see "Decisions" at the end).

A one-investigator night for a new profile: Mikey alone in a barricaded corner of Hawthorn Bend, every roll
scripted, learning each marker type, restoring the quadrant's power, identifying and killing a Malformed Werewolf.
The kill is not the end: a second Malformed Werewolf sucker-punches Mikey into Death's Door, Dylan, Monica and Susan
come to his rescue, and the story continues at Home Base, where a time skip heals him and normal play begins.

## 1. Entry

- **Profile flag** (`game/profile.js`): `tutorial: 'pending' | 'done' | 'skipped'`. `newProfile` sets `pending`;
  `readProfile` reads a profile without the field as `done` (existing profiles are never prompted).
- **Single player** on the title (`app/gameShell.js`; called New game until 2026-12-27): with `pending`, a modal first: *First night on the job?* **Play tutorial** /
  **Skip**. Skip sets `skipped` and opens the normal New game screen: straight to normal play, no exposition, Mikey
  unhurt (designer, 2026-12-18).
- **Extras → Tutorial**: replay any time (existing profiles included). A replay outside the first run is a
  practice night: it ends at the cutscene and does not replay the Home Base story or touch the campaign.
- **Exit tutorial** in More at any time; on the first run, exiting counts as Skip.
- The tutorial game is never settled as a hunt (no survivor joins, no Obols, no Demoralized, no Home Base day of
  its own). Its only campaign effect is the story ending in §6.

## 2. The map: Hawthorn Bend (Closed Roads)

`src/maps/hawthorn-bend-tutorial.json` (id `builtin-hawthorn-bend-tutorial`). First draft 2026-12-18, built by
`node tools/tutorialMap.mjs` from Hawthorn Bend; the designer adjusts it in the editor (My maps → Built-in maps →
Hawthorn Bend (Closed Roads), dev edition; never offered in New game). Once edited, the JSON is the source; `ROUTE` in
`src/game/tutorialNight.js` says which marker is which beat (and what each gives), and `tests/tutorial.test.js` checks the committed file against it.

- **The playable corner:** the south-west loop: Main Street (column D) from the bridge to row 8, row 10 from D to L,
  column L from 10 to 14, row 14 from D to L; with the Market (F8-J9), the Boutique (G12-H13), the Bar (K15-M16), the
  Hotel (A14-C16) and the cemetery path (B9-B13). 62 spaces reachable from the van.
- **What closes it:** an overturned school bus across Main Street (C7-E7, the road under D7); sawhorse barricades on
  L9, M10 and M14; a wrought-iron gate on the cemetery path (B8); the Market's one-way back door (I8-I7) walled up. A
  wrecked car in the ditch at J14 is dressing (walkable). The rest of town stays as scenery beyond them.
- **The dark:** the whole tutorial map starts dark, using the existing Power Outage switch (`board.setPowerOut`,
  `render/tileLook.js`); the breaker turns it off (designer, 2026-12-18: no per-area lighting). Lamps on the loop:
  D10, D14, L10, L14 (and L7, beyond the barricade).
- **Hidden markers on** (designer): from the van, Main Street's line of sight shows the White Dice (D16) and the Black
  Dice (D12); the rest are found by walking.
- **A new site, Substation** (`core/sites.js`, fixture: breaker box): a new landmark (`substation` in `core/state.js`,
  the model in `render/landmarks.js`) in the Laundromat's place and size (E8-E9, facing the street; designer,
  2026-12-18). A fenced transformer yard: gravel, chain-link and barbed wire, two pad transformers, a lattice gantry,
  a control cabinet, and the breaker box on a post by the gate. With the power out a red fault lamp blinks and sparks
  spit; with it on, a steady green lamp and a faint hum. The Objective marker is on D8, in front of its gate.
  (`/tools/landmark-sheet/?sub=substation` renders it, power on and off.)
  Since 2026-12-27 it stands on Hawthorn Bend itself too, in the same place (designer); the Laundromat is off the map.

| Beat | Space | Marker | Scripted to give |
|---|---|---|---|
| 3 | D16 | White Dice | |
| 4 | D12 | Black Dice | |
| 5 | B11 | Investigation | Evidence Obol: Pawprints Too Large (outdoor) |
| 6 | D8 | Objective (Substation) | Throw the Breaker: the power comes back |
| 8 | E10 | Investigation | Attack Obol (in the D10 lamp's light) |
| 9 | I10 | Key | opens the Market's front door (G9-G10, now locked) |
| 10 | G9 | Research | Claw Marks in a Locked Room (room door) |
| 11 | J8 | Equipment | the Silver Letter Opener |
| 12 | K10 | Investigation | Event Obol |
| 12 | K15 | Investigation | Evidence Obol: Glass Broken Outward (the Bar's window; the second wolf hides here) |
| 14 | G13 | Investigation | Evidence Obol: the Transformation Site (the Lair, in the Boutique) |

The fight: Mikey waits for midnight under the D14 lamp (`FIGHT_SPOT`: a fork, so Quick movement stops there); the
first wolf rises in the Boutique (G13), and the second leaps out of the Bar's window (K15 to K14) and runs to him.

## 3. Determinism (the scripted night)

All randomness goes through `random(state)` (rules.js). A raw queue on it would break whenever the call order
changes, so the tutorial scripts each draw **by role**, at named sites in the rules, and anything unscripted falls
back to the seeded generator:

| Draw | Fixed by |
|---|---|
| Monster | forced: `malformed-werewolf`; the Field Guide pool is the ★ monsters, so the evidence leaves one |
| Scouting offer | two cards: the Baseball Bat and the Medical Kit (the one left goes to the bottom of the deck) |
| Equipment deck, Event deck | stacked: then the Silver Letter Opener (beat 11); Distant Gunshots (beat 12) |
| Obol bag | by space: each Investigation marker draws its own Obol (`ROUTE[].obol`) |
| Face-down Evidence | by space: each marker turns its own card (`ROUTE[].card`), whichever card is chosen |
| Attack tier | the one Attack Obol is Normal, its die a 5 (designer, 2026-12-25: a real blow, for the full attack scene): blocked in every stance; undefended, one injury |
| Alchemy's first Equipment recipe | always the Silver-Tipped Cane (`CRAFTED`): Common, never breaks, hits on 3+, silver. A Mikey who shatters the Bat is never stuck; the coach suggests it in the fight when he holds nothing but the Letter Opener, and sends him for more Obols if he has no weapon and fewer than 4 |
| Mikey's black and white dice | roles `black` (before midnight), `blackFight`, `white` |
| Monster action dice, damage dice | roles `monsterAction`, `monsterDie`; an Attack Obol's damage: `attackObol` |

**Built 2026-12-18** (`src/game/script.js`, `src/game/tutorialNight.js`): `state.script` holds a queue per role; once a
queue runs dry its `loop` repeats (kind dice for a player who wanders), and with neither the generator rolls. The
values are in `DICE` and tuned by playing the night with the coach (`src/game/tutorialCoach.js`, below). The Field
Guide's pool is the ★ monsters. Care Packages are off in the tutorial.

The script lives in the setup, so the replay record still plays back exactly (`REPLAY=1`, tests). Rolls are
written so the planned route works, and so a player who wanders still gets usable dice (markers stop the pawn
anyway, so exact counts matter little).

**Ending rules** (`setup.tutorial`):
- Mikey reaching **Death's Door at any time** ends the night at once: the game emits `tutorialEnd { reason }` and
  the view plays the rescue cutscene (§5). He never dies (designer, answer 3).
- The first wolf reaching 0 health does not win the night: it triggers the second wolf (§4, beat 16).

## 4. The night, beat by beat

**Tap to go and the pillar of light (designer, 2026-12-25).** The night is taught with the default movement: the dice roll
and slot themselves, and the player taps lit spaces. The coach never names a compass direction: a warm pillar of light
(`play.js` `showBeacon`) stands on the space to tap, which is the next marker when it is in reach, else the space in reach
that leaves the shortest way to it. In the Shoulder camera the arrow that starts the way glows too. Where the beats below
say "slot", the dice do it: the best in hand guards on Investigate and at the end of the turn. Quick and Tactical still
work if chosen under More: the pillar then stands on the goal itself, and the arrow to press glows.

**Less text (designer, 2026-12-25):** the coach is one short line ("Tap the light."). Its + opens the explanation of that
step's mechanic (`LESSONS`); the next step folds it again. It never opens by itself.

The coach (`src/play/tutorial.js`, view only) shows a short line per step, highlights what to press (a dock
button, a marker, an arrow, a dice slot) and moves on when the session emits the matching event (`collect`,
`obol`, `rolled`, `midnight`, `monsterAttack`, plus UI events such as "Casebook opened"). Solo settings: one
investigator (Mikey), the clock moves after every turn, Tap to go, no bots, no TOC, no field gear. Target
length about 15 minutes.

1. **The van.** The goal (find evidence before midnight, name the monster, then defeat it) and the clock (11 PM,
   5 minutes a turn). The town is dark: **the power is out** (lamps dead, windows black).
2. **Scouting.** Two cards; take one. Shows the Skills sheet.
3. **Tap to go.** 2 black dice roll by themselves; tap the pillar of light to reach a **White Dice** marker. White dice wait in reserve,
   rolled when you choose, gone at the end of that turn.
4. **Black Dice marker.** Attune: 3 dice every turn from now on.
5. **Investigation #1.** An Evidence Obol: *Pawprints Too Large*. Casebook and Field Guide; the suspects narrow.
   Hidden markers: walking reveals what you can see.
6. **Restore the power: Objective marker + the light lesson** (designer, answer 4). The red flag at the
   Substation is the night's one unique objective, shown from the start (tutorial only; a normal night's
   objectives appear at midnight, and the coach says so). Reach it and **Throw the Breaker** (verb `perform`,
   scripted to succeed). The streetlamps and windows flicker back on, block by block (the Power Outage switch goes off). Then the light
   lesson in a lamp's pool: ☀ LIT gives a second Defense slot and +2 movement; the chip shows LIT or DARK.
   This also lights the street where the fight will be.
7. **Defense before investigating.** The best die still in hand guards; the stances (Run, Balanced, Guarded).
8. **Investigation #2.** An Attack Obol: a Normal Physical strike, blocked by the slotted Defense; the Attack
   card turns over.
9. **Key marker.** Unlocks the building's doors.
10. **Research marker** inside: *Claw Marks in a Locked Room*.
11. **Equipment marker** in the same building: the **Silver Letter Opener**. The coach points at the silver
    weakness in the Field Guide.
12. **Investigation #3.** An Event Obol (a simple Event card), then *Glass Broken Outward* at a window.
    Foreshadowing: the Casebook notes **two sets of pawprints** by the window.
13. **Name the monster.** Of the ★ monsters in the Field Guide, only the Malformed Werewolf is left. Naming it earns Initiative: the spawn point is marked ☠.
14. **Investigation #4.** The **Transformation Site** (the Lair). All the evidence is in: **Skip to midnight**.
    (An optional Alchemy beat before it: the Obols in hand pay for a recipe, or the tab is just shown.)
15. **Midnight: the fight**, in the lit street. Scripted rounds:
    - Round 1, **Terrifying Howl**: read the action banner and the danger ring, slot Defense, block it.
    - Round 2, **Vicious Pursuit**: blocked. (Injuries are explained here, on the danger ring; the coached path
      takes no injury before the ambush. A player who skips Defense takes them for real.)
    - Mikey's silver hits work down the weakness track (toughness drops at 2 and 4 hits).
    - One roll a pip short: **Luck** nudges it.
    - **Lick Wounds**: it retreats and heals; werewolves move at half speed indoors and leap through windows.
    - The kill: about 4 hits (12 health, toughness 2, Pierce 5 on 2-3).
16. **The sucker punch** (designer: a second wolf comes out when the first dies). As the first wolf falls, the
    camera swings: a second Malformed Werewolf **leaps out through a window behind Mikey** (the werewolves'
    `leapsWindows`, the window from beat 12) and strikes before he can turn. An unblockable scripted blow puts his
    Physical track straight to tier 3; he plays the **Death** animation and goes down, the red Death's Door
    halo under him. `tutorialEnd { reason: 'ambush' }`.
    - If Mikey reaches Death's Door earlier (any time in the night), the same ending plays with
      `reason: 'early'`; the cutscene handles whichever wolf (or wolves) are up.

## 5. The rescue (cutscene)

On the board, no player input: headlights, and the van smashes through the barricade at M14. Dylan, Monica and Susan jump out.
Dylan (Marksmanship C) fires, Monica (Arcane C) lights the street, Susan (Faith C) drags Mikey to the van; the wolf
**runs** (designer, 2026-12-18). Dialogue cards over it (the designer writes the lines), then fade to black.

It is not a game state: the tutorial game ends before it starts.

**The cutscene player (built, 2026-12-18).** `src/app/cutscene.js` plays a scene written as data
(`src/play/cutscenes.js`; the format and its checks in `src/app/cutsceneSteps.js`) on the board as it stands:
- The game's figures are hidden and the scene's cast is built fresh (`play.stage`): investigators as their Blender
  models (Dylan, Monica and Susan are fetched first, behind a black screen), monsters as the board draws them.
  A cast member can start `down` (Death played out: Mikey after the sucker punch).
- Steps: camera moves (circle a spot by yaw, pitch and distance, or stand at one spot looking at another; a cut
  or a glide; a camera on '@someone' follows them), walk and run along cells, turn, place, show and hide, a clip
  (Attack, Hit, Shoot_Pistol... a code-built figure lunges or shudders), Death, captions, fades, a flash (a
  gunshot), point lights faded up and down (the van's headlights, Monica's light), sounds, waits, and steps run
  together.
- Captions wait for a tap (or Space / Enter). Lines come from `src/play/cutsceneText.js`, which is empty: a line
  not written yet shows its key, dimmed, so scenes can be blocked out first.
- Letterbox bars; the menus and the coach fade away; **Skip** (or Esc) ends it at once, even while it loads. After
  it the camera, figures and menus come back. A scene that ends on black can hand the black over to the next screen
  (`holdBlack`: Home Base loads behind it).
- `RESCUE` (wired, 2026-12-18) plays when the tutorial night ends, by the second wolf or by an earlier Death's Door
  (2.2 s after the board shows the fall). It is staged where Mikey fell if that's on Row 14 between D and I
  (`$fall`, `rescueVars`), else at the fight spot D14. After the ambush it opens on the ambush itself (designer, 2026-12-19): one held shot by the Bar (J14), the camera on Mikey's face as he looks down at the first wolf's body and the Bar's lit window (K15) over his shoulder; the glass bursts out, the second wolf lands and runs up from the window's side and strikes in clear view, under 2 s after the glass (designer, 2026-12-26). A cut, and the rescue plays at H14, where the van has room; the rescue starts 0.3 s after the board's last move (an early fall: 2.2 s, and the scene opens on him already down: steps can say `if: 'ambush'`). The van comes from the east and smashes through the road
  closure at M14 (barricades and cones tumble: the `knock` step), stops at K14 and slides its door open; Dylan
  fires, and in the same held shot over his shoulder the wolf flinches and scurries off the street sideways, out of the van's light and out of frame (designer, 2026-12-18/19: a quick exit, no cut, not a chase across town), Monica and Susan reach Mikey under Monica's light, and Susan starts dragging him
  to the van as the screen goes black. The black is held into the end card ("To be continued"), which stands in for
  Home Base until §6 is built. Camera angles run along the street so they stay out of the buildings; the designer
  sets the final shots. The four lines are the designer's (2026-12-19; `src/play/cutsceneText.js`: rescue.4 holds a ??? for a name to come); each has its own shot (Mikey and the wolf; Dylan; Susan and Monica across Mikey). Cast figures stand and lie on the street as drawn, not on the square's top (a hand higher: Mikey's body floated).
- **Extras → Cutscenes** (dev edition): every scene in `CUTSCENE_LIST` (`src/play/cutscenes.js`), one at a time or
  all in story order, each on its own board as the game would have it (for the rescue, the tutorial map with the
  night played through by the coach to its end, after midnight's lighting), then back to the list. Never saved.
- **Blender assets still to make** for the tutorial and the rescue (the Malformed Werewolf, the drag clips...): docs/BLENDER_ASSETS.md.
- **Hero set pieces** (`src/render/heroProps.js`): models and canvas textures far over the board's budget, made only
  for cutscenes. The van (about 51k triangles against the board's 444: two-tone paint, chrome, glass and seats,
  plates, roof rack, ladder, spare, spinning wheels, a sliding door, real headlight beams), the wrecked car (22k),
  the barricade (4.8k, ROAD CLOSED plate, blinking lamp), the cone (1k), the lamp post (9.5k) and the stop sign
  (1.6k). `src/app/cutsceneSet.js` swaps them in automatically: any barricade, cone, lamp post, stop sign or the
  wrecked car within about 3.4 cells in front of one of the scene's cameras (or right by what it looks at) is hidden
  on the board and replaced by its detailed copy for the scene, then put back. Compare a piece with the board's
  own at `/tools/hero-sheet/?kind=van` on the dev server (`&open=1` opens the van's door).

## 6. Home Base and the time skip

Built (designer, 2026-12-19) as a second cutscene, the homecoming (`play/cutscenes.js HOMECOMING`), played on the
Home Base board (`play/homeBoard.js stage`: people at the home's 1.7x scale) straight after the rescue's fade:
- **The gate:** the van pulls up at H21 as after every hunt; Monica hits the button box by the south gate and the
  roller shutter (a cutscene set piece, `heroProps.js shutter`) goes up.
- **The drag:** Dylan and Susan drag Mikey in, along the corridor and in at the Dormitory's south door (F17/F18),
  Monica leading.
- **The time lapse:** cut to Mikey laid up on a cot in the Dormitory (`heroProps.js cot`, on a clear spot of the
  bunk pad: `'#cot'`). The home's own people go about their days round him (their idle life at 14x; Mikey's own
  home figure left out), and the light rises to day and falls back to night three times (`days` step:
  `loop.js setDaylight / setSunPhase`). Nothing else happens (answer 2): no `advanceDay`, no raids, no gear days.
- **Up again:** Mikey stumbles out of the Dormitory's door under its lamp. Cut: he limps in at the ??? room's east
  door (the Altar, I14/J14) and stops in front of the altar in its purple glow (designer, 2026-12-19). The camera
  hands back to the Home Base view, and the home is the players' as normal (it has no direct control of a character: "regain control" is
  Home Base play resuming).
- A first run marks the tutorial `done` as the homecoming starts. A practice run (Extras) watches it and goes back
  to the title.
- The tutorial's injuries are never written to the profile, so the healing is told, not applied.
- **Still open:** the exposition. No lines are drafted (the designer writes them); a `say` step anywhere in the scene
  takes one. The story hook (the wolf that ran) waits for the designer's message.

## 7. Build order

1. Profile flag, the New game prompt, Extras → Tutorial, Exit tutorial. **Built 2026-12-18** (game/tutorial.js, behind
   `TUTORIAL_READY`; Exit tutorial comes with the night). **Switched on 2026-12-20** (designer: a new profile's first New
   game offers it).
2. The map: barricades, loop route, Substation site, markers. **First draft 2026-12-18** (tools/tutorialMap.mjs);
   the designer adjusts it in the editor.
3. Rules: the role-based script, the tutorial setup (forced monster, stacked decks), Throw the Breaker objective
   and the dark map (Power Outage switch), the second wolf, `tutorialEnd`. `tests/tutorial.test.js`: the scripted path ends in
   `ambush`; a player who ignores the coach ends in `early`, never in a death; the replay check. **Built 2026-12-18.**
   - The coached night (`tutorialCoach.js tutorialNext`, the action the coach would point at): 16 turns (9 to the
     Lair, one to the lamp, 6 of fight), the white die, one Luck nudge and one Lick Wounds included.
   - Throw the Breaker is the Objective action on the Substation's marker while the town is dark (live from the
     start in the tutorial only); it turns the Power Outage off and emits `powerOn`.
   - The first wolf's death doesn't win: the second wolf spawns in the Bar (`monsterSpawn { ambush }`), steps out
     the window and along the street (`monsterStep`), and hits (`monsterAttack { ambush }`, Physical to tier 3).
   - Death's Door any earlier, or a blow that would kill, ends the night (`tutorialEnd { reason: 'early' }`).
   - One rules change for every map: Follow streets now lets a street turn onto a cemetery path (as onto a path):
     before, the cemetery path at B11 could only be reached with Follow streets off.
4. The coach (`play/tutorial.js`, words in `play/tutorialText.js`). **First version 2026-12-18** (designer: "fairly
   compact, collapsible, and not jarring"):
   - A small card in the top-left corner: the beat's lesson (a title and a sentence or two) and a **Now** line, the
     next step on the planned route (`game/tutorialCoach.js tutorialNext`, read from the public state).
   - The control that does it gets a slow, soft gold glow (none with reduced motion: a steady ring). The glow follows
     into open sheets: Case → Field Guide → the name; Skills → the right Use; the tray's Slot to Defense, the 🍀, the
     End turn confirmation. It never acts for the player, except the Substation's breaker: **⚡ Throw the breaker**
     is a button on the card (the Objective marker has no other button for it).
   - The – folds it to a pill showing the Now line alone; tapping the pill opens it. A new lesson opens it once.
     On a phone, while the dice tray is up, it shows as the pill (the card would cover the tray) until tapped.
   - It fades in, and hides with the rest of the interface during the intro and the combat close-ups.
   - **Leave the tutorial** (tap twice): a first-run profile counts it as skipped; then the title.
   - Started from Extras → Tutorial: the dev edition shows the entry now (marked in progress); the player edition
     waits for `TUTORIAL_READY`. A tutorial is never autosaved and is not a campaign game.
   - The end, until the rescue (§5) is built: a short "The night goes black … to be continued" card, then the title
     (a first-run profile's tutorial counts as done).
   - Lesson words are first drafts for the designer to rewrite.
5. The cutscene player (built) and the rescue (blocked out, not wired in); the Home Base exposition and time skip.
6. Playtest by hand (phone and desktop), then publish both editions.

## 8. What a new player needs to know (★ monsters)

**Taught hands-on in the tutorial:**
1. The goal and the clock: 11 PM, 5 minutes a turn, what midnight changes, winning by the monster's objective.
2. The turn: roll black dice, slot to Move or Defense, Quick movement and the arrows, End turn; every stop is a
   chance to act.
3. Markers: Investigation (an Obol), Research (Evidence without an Obol), White Dice (reserve, rolled when you
   choose, gone at the end of the turn), Black Dice (one more die every turn), Key (a building's locked doors),
   Equipment (a card), Objective (the night's goals; normally at midnight).
4. Hidden markers: you only know what someone has seen.
5. Obols: the four colours and what each does when drawn; you keep them.
6. Evidence: Casebook, Field Guide narrowing, the Attack card's type, the Lair, naming for Initiative, Skip to
   midnight.
7. Light: a second Defense slot and +2 movement in a lit space.
8. Defense: slot before investigating and before the round ends; damage against your total; blocked or one tier.
9. Injuries: three tracks; tier 3 is Death's Door (and, at home, injuries take time to heal).
10. The monster's turn: action dice shown at the start of the round, the banner and danger rings, it acts at the
    round's end.
11. Ranges: Close, Mid, Long.
12. Fighting back: Equipment skills and their die faces, toughness, weaknesses and the weakness track, reading the
    monster card.
13. Luck: nudge a die by 1.
14. Scouting: pick a starting card.

**Mentioned in one line:** Alchemy recipes (heal injuries, draw Equipment), Hand over (with a team), Event cards
and choices, Close Call, Exhaust, corporeal monsters bashing doors, the Formula view, bots filling empty seats.

**Left out:** the TOC, Synergies, Quirks, Home Base stations and field gear, Incursions, survivors and the roster,
Care Packages, sealed rooms and Breach, Overwatch, objective items, multi-monster and complex monster rules.

## Decisions (designer, 2026-12-18)

1. Existing profiles: no prompt; Extras → Tutorial only.
2. Finishing starts the story: Mikey knocked into Death's Door (Death animation), the other three rescue him, back
   to Home Base, exposition, a time skip in which only Mikey heals, then normal play.
3. Death's Door at any point ends the tutorial early and goes to the rescue cutscene.
4. One unique objective: turn the power back on in the quadrant, part of the light lesson.
5. Hidden markers on.
6. About 15 minutes.
7. The fight ends with a second Malformed Werewolf sucker-punching Mikey into Death's Door when the first dies.
8. A new profile that skips goes straight to normal play.
9. Power out: the whole tutorial map, with the existing Power Outage switch.
10. In the rescue the second wolf runs.
11. The story hook and the dialogue wait for the designer's wording; no lines are drafted.
