# Attack scenes

What an Attack Obol looks like when it's drawn: something unseen strikes, and the investigator acts it out. It runs as an event scene
(`docs/EVENT_SCENES.md`): the first of each way in full, then the short version; a companion's is always short; a tap ends it.

## The rules
- **Nothing is ever there.** The figure alone shows what has hold of them. What a raider looks like is seen only once it has risen.
- **It gives nothing away.** The choice rests on what the team is told: the damage type, the tier, the place, what came of it. Never on the monster.
- **Not like evidence:** no blood, claw or drag marks, prints, frost, mirrors, clocks, burns; whatever moved is gone when the scene ends.
- Each type looks like itself: **Physical** moves things, **Mental** moves nothing but them (blue rings), **Spiritual** stirs only the air (pale green).

## The ways (`src/play/attackSights.js`)
Never the same way twice running.

| Type | Way | Indoors | Outdoors | Certain buildings |
|---|---|---|---|---|
| Physical | **Thrown**: hauled back by the collar, flung on their hands | over a chair | into the dustbins | |
| | **Dragged**: feet from under them, off along the ground | the rug comes too | through the leaves | |
| | **Shoved**: something slides at them and carries them off | | newspaper box (street), bench (ground) | bookcase (library, shops), pew (church, funeral parlor), stretcher (hospital), table (hotel, mansion, bar, café, apartments) |
| Mental | **Whisper**: one ear, the other, then inside | yes | yes | |
| | **Puppet**: their own hand takes them by the face | yes | yes | |
| | **Vertigo**: nothing under them; flat to the ground, holding on | yes | yes | |
| Spiritual | **Through**: in at the back, out at the chest | yes | yes | |
| | **Lifted**: off their feet by the breastbone, and let go | | the leaves go up too | church, funeral parlor, mansion |
| | **Weighed**: the whole weight of it on their back | yes | leaves pressed flat | |

## What came of it
- **Through:** `Omen_<Way>` then `Blow_<Way>`. The damage shows at the clip's `hurt`.
- **Held off** (blocked, healed, reflected, sent on): the same omen, then `Ward_<type>`: guard up; a hand to the temple; a hand over the heart.
- **Sluggish:** `Feeble_<type>` alone: a clumsy push, a name said badly, a shiver.
- **Down:** at `hurt` they fall (the Death clip), and nothing follows.
- **Savage / Devastating:** harder and further (`FORCE`), then `Rise_Savage` / `Rise_Devastating`: they turn to where the raider comes up out of the ground.
  It isn't drawn until then. Beside a Devastating one they go over backwards.

## What it sounds like
Only what it does is heard, never what it is: no throat, claw, wing or hoof; no glass, clock or fly (evidence); the only breath is that of whoever is struck.
Made by `tools/sounds/recipes.py` (all `atk-`); louder and deeper with the tier (`loud()` in `attackActs.js`), with `boom` under a Savage or Devastating one.

| | Before | The blow | After |
|---|---|---|---|
| **Thrown** | `tug` (the collar) | `yank`, `chair` / `bins`, `fling` | `land-floor` / `land-ground`, `gasp` |
| **Dragged** | `tug` | `yank`, `land-…`, `drag-floor` / `drag-leaves` until let go | `gasp` |
| **Shoved** | `budge-wood` / `-metal`, `slide-…` | `ram-wood` / `ram-metal` | `land-…`, `gasp` |
| **Whisper** | `ear` on one side, then the other | `inside` until let go | `release`, `gasp` |
| **Puppet** | `knuckles` | `clamp` until let go | `release`, `gasp` |
| **Vertigo** | `sway` | `spin` until let go, `land-…` | `release`, `gasp` |
| **Through** | `draught`, `shiver` | `through` | `gasp`, `land-…` |
| **Lifted** | `draught` | `lift`, cut dead when dropped; `leaves` | `gasp`, `land-…` |
| **Weighed** | `draught` | `weigh` until let go; indoors the house creaks, outdoors `leaves` | `gasp` |
| Held off | the same | `guard` (P), `press` then `release` (M), `part` (S) | |
| Sluggish | `tug` / `ear` / `draught` | `tug` / `mumble` / `shiver` | |

The wound (`woundSound` in `play.js`): Physical `hurt` and `injury`; Mental and Spiritual `mark`; `death` for any. What rises: `ground` / `ground-big` under `monster-appears`.

## How it works
- A scene waits for the investigator to walk there (its 4 seconds count from then), and the next dice wait for the scene. Same for Events.
- Clips: `tools/blender/make_event_anims_8.py` → `event-clips-8.glb` (26, each with a `_Short`). Look at them on `/tools/clip-sheet/?clips=Omen_Thrown,Blow_Thrown` (dev server);
  `LIB=investigators/event-clips-8.glb node tools/sink_check.mjs all 4` measures what goes through the ground (long robes do, when they kneel).
- Props, lights and distance: `src/play/attackActs.js`. The scene starts them off to one side, so that they end where they really stand.
- `play.js`: `attackScene` (waits for its moment; another scene on already: the old close-up), `risesIn` / `riserDepth` / `filmRise` (the raider). `ROOM`: the
  clear floor each way needs. With none they are moved to a clearer part of the space for the scene, or thrown less far.
- To review: Extras → Cutscenes → Attack Obols, or `__reviewAttacks('P', ['P-thrown-chair', 'savage', 'injured', 0, false])` in the console.
- Tests: `tests/attackScenes.test.js`.
