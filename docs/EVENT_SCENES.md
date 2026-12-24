# Event scenes

When an Event card turns up, the investigator who drew it sees something and reacts (designer, 2026-12-23). Mindsets
come first. State: **all seven Mindsets are in** (Reckless approved, the other six built the same way, 2026-12-24); next, if asked,
Cursed Objects (7), Hazards (5), Opportunities (4), the plain Events (16), Decisions (20) and Globals (8: sky and light).

## The rule: a sight is not a clue
- **Evidence** is an ordinary thing with one *wrong* detail, and it stays on the board.
- **A sight** is something *people* did: jarring, infuriating or intriguing, never impossible. It is gone when the scene ends.
- Never in a sight: blood, bones, claw or drag marks, prints, shoes, missing posters, stopped clocks, mirrors, offerings,
  wards, barricades, dropped flashlights.

## The Mindsets
Three beats each: notice, react, resolve. The last pose says the Mindset without the card, and stays: while they have it
they stand that way (`Idle_<Name>`). First picks approved by the designer; several per Mindset, by place.

| Mindset | Indoors | Outdoors | Certain buildings | Acting |
|---|---|---|---|---|
| Reckless | police reports, all "Animal attack, closed" | a memorial used as a beer table (ground); souvenir shirts (street, shops) | a pool on who's next (bar, hotel); the sick sent home (hospital, pharmacy, mansion); final demands (funeral parlor, church) | takes one, reads it, flings it; hurls the box down; fists |
| Rushed | a family supper, "Home by midnight - Dad" | a payphone off the hook, still swinging | an ambulance's empty stretcher, its radio calling (hospital, pharmacy, mansion) | listens (or reads), drops it, checks the time, turns to go |
| Meticulous | a case board, one string pinned wrong | the town map, the walk marked to the wrong place | a ledger with a month missing (hotel, library, curio, church) | traces the string, moves the pin, steps back, nods |
| Protective | a coat, "Take it if you're cold" | a firefighter's helmet, "He went back in" (ground); a chalk family (street, apartments) | | kneels, brushes the leaves off, hand to chest, looks round for the team |
| Curious | a tape recorder, "DON'T" | a briefcase chained to a bench | a key, "Not this one" (hotel, bar, curio, mansion) | circles, looks round, presses it, leans in |
| Mighty | a cat under a fallen bookcase | a cat under a newspaper box (street); a dog under a strength tester (ground) | | fails, heaves it up, stares at their hands |
| Shepherd | a nursery's walking rope, three rucksacks left | a crossing guard's vest and STOP paddle (street) | a tour guide's flag, "24 out, 23 back" (ground, hotel, mansion, church) | takes it, holds it high, beckons |

## How it works
- `src/play/eventSights.js` (pure): each Mindset's sights: places (`at`), parts, words. `sightFor` takes a sight of the
  very building first, then a general one. `firstTime`: a sight plays in full once per device, then the ~2 s version.
- `src/play/eventActs.js`: what the props do, one act per Mindset, at the clip's events (`take`, `drop`, `lift`...).
  `src/play/eventArt.js`: what's drawn on the boards. A Mindset's sights share one acting, so a new sight needs only props
  that meet the hands at the same points (`PARTS_OF` says which part plays which role).
- `src/play/eventStage.js`: sets the props up and gives the acts their tools (hold, let go, fling, a cord). The words are
  drawn here, so one box serves many sights. Planes must not be frustum culled (the terrain lifts them in the shader).
- `src/play/play.js` (`mindsetScene`): waits for the pawn to arrive and any clip to end, turns them to the nearest open
  side with the clearest floor (`clutter`), takes the camera (`filmScene`, `SHOTS`: it stays in their building, glass or not) and clears the menus. A tap ends it, and
  so does moving. The bots wait for it. It waits up to 4 s for the props to load.
- `render/characters.js`: a second clip library (`manifest.eventClips`); `stand(clip)` sets the idle.
- Models: `tools/blender/make_event_anims.py`, `make_event_props.py`, then `node tools/blender/meshopt_glb.mjs` on both.

## Budgets
`event-clips.glb` 450 KB (268 with all seven), `event-props.glb` 150 KB (150: full; the next events' props
need a file of their own), 460 triangles a part, no new bones. A stand is
0.74 m high and a box 0.38 x 0.30 x 0.24 m, so the acting fits every sight. Full version 6 s at most, short 2.5.

## Checking one
Dev edition: Extras → Cutscenes → Mindset · <name> plays every sight (a man, a woman, an officer), then the short one. From a
test page: `__reviewMindset('reckless', 'pool')`; `__sceneStep = 0.1` moves a scene on by that much (0: it holds still).
