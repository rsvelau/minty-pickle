# Event scenes

When an Event card turns up, the investigator who drew it sees something and reacts (designer, 2026-12-23). Mindsets
come first. State: **Reckless is the trial, waiting for the designer's approval**; the other six Mindsets follow, then
Cursed Objects (7), Hazards (5), Opportunities (4), the plain Events (16), Decisions (20) and Globals (8: sky and light).

## The rule: a sight is not a clue
- **Evidence** is an ordinary thing with one *wrong* detail, and it stays on the board.
- **A sight** is something *people* did: jarring, infuriating or intriguing, never impossible. It is gone when the scene ends.
- Never in a sight: blood, bones, claw or drag marks, prints, shoes, missing posters, stopped clocks, mirrors, offerings,
  wards, barricades, dropped flashlights.

## The Mindsets
Three beats each: notice, react, resolve. The last pose says the Mindset without the card, and stays: while they have it
they stand that way (`Idle_<Name>`). First picks approved by the designer; several per Mindset, by place.

| Mindset | First pick | Others | Acting |
|---|---|---|---|
| Reckless | Police reports, all stamped "Animal attack, closed" (indoors) | a memorial used as a beer table (off the street); souvenir shirts (streets, shops); a pool on who's next (bar, hotel); the sick sent home (hospital, pharmacy, mansion); final demands for funerals (funeral parlor, church) | takes one, reads it, flings it; hurls the box down; fists |
| Rushed | A payphone off the hook, still swinging | a dinner table with "home by midnight"; an empty ambulance, its radio calling | listens, drops it, backs away |
| Meticulous | A case board, one string pinned wrong | a ledger with a page cut out; a map with a street missing | traces it, moves the pin, nods |
| Protective | A firefighter's helmet, "He went back in" | a chalk family holding hands; a coat, "take it if you're cold" | kneels, wipes the plaque, hand to chest |
| Curious | A tape recorder labelled "DON'T" | a chained briefcase; a key under "not this one" | circles, looks round, presses play |
| Mighty | A cat under a toppled newspaper box | a strongman bell; a car against a door, someone knocking | fails, heaves it up, stares at their hands |
| Shepherd | A crossing guard's vest and STOP paddle | a tour guide's flag; a preschool walking rope | squares up, holds it high, beckons |

## How it works
- `src/play/eventSights.js` (pure): each Mindset's sights: places (`at`), parts, words. `sightFor` takes a sight of the
  very building first, then a general one. `firstTime`: a sight plays in full once per device, then the ~2 s version.
- `src/play/eventStage.js`: the props, moved by the clip's events (`take`, `toss`, `grab`, `hit`). The words are drawn
  here, on both faces, so one box serves many sights. Planes must not be frustum culled (the terrain lifts them in the shader).
- `src/play/play.js` (`mindsetScene`): waits for the pawn to arrive and any clip to end, turns them to the nearest open
  side, takes the camera (`filmScene`: it stays in their building, glass or not) and clears the menus. A tap ends it, and
  so does moving. The bots wait for it.
- `render/characters.js`: a second clip library (`manifest.eventClips`); `stand(clip)` sets the idle.
- Models: `tools/blender/make_event_anims.py`, `make_event_props.py`, then `node tools/blender/meshopt_glb.mjs` on both.

## Budgets
`event-clips.glb` 450 KB (42 with Reckless), `event-props.glb` 150 KB (53), 460 triangles a part, no new bones. A stand is
0.74 m high and a box 0.38 x 0.30 x 0.24 m, so the acting fits every sight. Full version 6 s at most, short 2.5.

## Checking one
Dev edition: Extras → Cutscenes → Mindset · Reckless plays every sight (a man, a woman, an officer), then the short one. From a
test page: `__reviewMindset('reckless', 'pool')`; `__sceneStep = 0.1` moves a scene on by that much (0: it holds still).
