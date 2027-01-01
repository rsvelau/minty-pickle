# Sound

Every sound in the game has a **name**. A name plays the files `public/sounds/manifest.json` lists for it: a
random take, never the same one twice running. Since 2026-12-24 every name has files **made from code** by
`tools/sounds/` (no recordings, no licences). Until a file has loaded, or if it fails to, the name plays its simple
**placeholder** (oscillators and noise in `src/app/sound.js`). A real recording replaces a made sound with a file and
a line in the manifest, one name at a time, with no code changes.

## The made sounds
- `python3 tools/sounds/make.py [names...]` remakes them (all: about 20 s on 4 cores). Needs `pip install numpy scipy`
  and ffmpeg. Writes `public/sounds/made/` and the manifest's lines; a line pointing outside `made/` is left alone.
- `tools/sounds/recipes.py`: one recipe a sound, with its loudness in the game, number of takes and pitch spread.
  **Moments inside a sound match the scenes** (the crate lands at 0.8 s, the bolt at 0.07 s): keep them.
- `tools/sounds/dsp.py`: the parts. Struck things (`wood`, `metal`, `bell`), throats (`throat`: a voice through moving
  formants, with growl and breath), shaped noise (`whoosh`, `cloth`, `grains`) and rooms (`room`: reverb and echoes).
- The files are MP3: every browser decodes it, and claude.ai can review it for sharing.
- `python3 tools/sounds/listen.py <out dir>` builds the listening page (every take, with verdicts to copy back).
- Nobody can judge these from numbers: the designer listens. Weakest by nature: throats and voices (`scream`, `voices`,
  `monster-howl`); those gain most from recordings.

## Where it lives
- `src/app/sound.js`: the names, the placeholders, playing (`sfx(name, { at, gain, rate })`), the
  ambience, the settings, the first-tap unlock.
- `public/sounds/manifest.json`: the recordings, by name.
- `public/sounds/`: the files. For the published editions `tools/mksite.py` packs them into one file:
  when any changed, publish `<out>/sounds/manifest.json` and `<out>/sounds/pack.json` too.
- The game moments that play each name: `src/play/play.js` (board events), `src/play/panels.js` (UI), and
  `src/app/loop.js` (the ambience, every frame).
- More → **Sound**: sound on/off, volume, night ambience on/off (kept on the device).

## Adding a recording
1. Put the file in `public/sounds/` (e.g. `public/sounds/dice-roll-1.mp3`).
2. Add it to `public/sounds/manifest.json` under the sound's name:
   ```json
   {
     "dice-roll": ["sounds/dice-roll-1.mp3", "sounds/dice-roll-2.mp3", "sounds/dice-roll-3.mp3"],
     "shot": "sounds/shot.mp3",
     "amb-rain": { "files": ["sounds/rain-loop.mp3"], "gain": 0.8 }
   }
   ```
   A single file, a list of variants (one picked at random each time), or `{ files, gain, vary }`:
   `gain` scales it (default 1), `vary` spreads its pitch at random (default ±4% for effects, 0 for
   `amb-` layers).
3. Reload. If a file fails to load, the placeholder plays instead and the console says why.

### File rules
| | Effects (`ui`, `sfx`) | Ambience loops (`amb-`) |
|---|---|---|
| Format | **.mp3** (not .ogg: older iPhones can't play it) | the same |
| Channels | mono | stereo |
| Length | as short as the moment: 0.05–1.5 s (stingers, the bell: up to 5 s) | 20–60 s, **seamless** (no click at the loop point) |
| Loudness | about −16 LUFS integrated, peaks ≤ −1 dBFS; the game balances the rest with `gain` | about −23 LUFS (it sits under everything) |
| Size | ≤ 50 KB each | ≤ 600 KB each |
| Silence | trim it: no lead-in (the sound must start on the frame it's played) | none at either end |
| Variants | 2–4 for anything that repeats (footsteps, dice, hits) | one |

Keep the total for all sounds under 4 MB (3.5 MB now; `tests/sound.test.js`): they all load on the first tap.

## The names
**Bus**: `ui` (the interface), `sfx` (the board: quieter the further from where the camera looks), `ambience`.

| Name | Bus | Plays when |
|---|---|---|
| `ui-tap` | ui | the volume slider is let go |
| `skill-launch` | ui | a skill's button is pressed |
| `dice-roll` | ui | dice are rolled |
| `dice-slot` | ui | a die is slotted |
| `card` | ui | an Event card is drawn |
| `coin` | ui | an Obol is gained |
| `found` | ui | Equipment is found, or taken from a Care Package |
| `evidence` | ui | evidence is found |
| `craft` | ui | Alchemy |
| `heal` | ui | a healing skill (Dress Wound, Sip, Rub, Fervent Prayer) |
| `win` / `lose` | ui | the game ends |
| `footstep` | sfx | each footfall while an investigator moves |
| `swing` `stab` `shot` `throw` `cast` `use` `reload` | sfx | a skill lands, by its animation (`src/play/skillAnims.js`: long guns and pistols `shot`, blades `stab`, other weapons `swing`...) |
| `hit` / `hit-weak` / `blocked` | sfx | the blow on the monster: through, through on its weakness, or stopped |
| `hurt` / `blocked` / `death` | sfx | an investigator is hit: hurt, blocked by their defense, or killed |
| `injury` | sfx | with `hurt`, when an injury tier is taken |
| `monster-step` | sfx | each space a monster with a body walks |
| `monster-attack` | sfx | a monster lunges |
| `monster-howl` | sfx | howls, wails, shrieks, the Keen, Torment |
| `monster-roar` | sfx | Death Gaze, Wrath, Regret |
| `monster-appears` | sfx | the monster rises |
| `monster-defeated` | sfx | the monster is beaten |
| `swarm` | sfx | an Adze swarm sets out |
| `atk-…` (37) | sfx | the Attack Obols' scenes: listed in `docs/ATTACK_SCENES.md` |
| `door-bash` | sfx | a door is bashed |
| `trap` | sfx | a trap springs |
| `crate-drop` | sfx | a Care Package falls |
| `truck` | sfx | someone gets into the Decrepit Truck |
| `midnight-bell` | sfx | midnight |
| `clock-strain`, `clock-strike` | sfx | Every Clock Stopped being found: the works straining at a second; one stroke of a stopped clock |
| `lamp-light`, `lamp-dip`, `lamp-drop` | sfx | A Shadow With No Owner being found: an old lantern lit; its flame goes out, and catches again; it is dropped |
| `sheets-shut`, `sheets-tear` | sfx | Knotted Bedsheets being found: every braid draws tight at once, on their wrist; and they tear loose |
| `flies-on`, `flies-rise` | sfx | Flies at a Sealed Door being found: thick on it, walking; all of them up at once, and away into the room |
| `blood-drip` | sfx | Blood With No Body being found: one drop coming down in the pool, and on the back of a hand |
| `bone-tick` | sfx | Bones Picked Clean being found: one bone settling against the next, as the skull at the top of the heap rocks |
| `ember-breath` | sfx | Spontaneous Combustion and Scorched Room being found: the embers brighten as at a breath, and sink |
| `engine-idle`, `engine-stop`, `engine-catch` | sfx | A Dismantled Engine being found: running with its top off, wet; it stops dead; it catches by itself |
| `rag-curl`, `roof-groan` | sfx | Torn Open From Above being found: the scrap closing on their fingers; a broken beam easing overhead, and the air over the hole |
| `roots-creep`, `light-on` | sfx | Roots Grown Overnight being found: the roots pushing on a few centimetres; their flashlight switched on |
| `soil-press`, `soil-gives` | sfx | Coffin Under the Floorboards being found: a hand at the edge; the board under it gives, and the earth runs in after it |
| `wardrobe-down` | sfx | Barricaded From Inside being found: the wardrobe comes down on what it stood on, and one of its doors comes off |
| `frost-spread` | sfx | Frost That Won't Melt being found: touched, it runs out over the whole window |
| `mirror-turn`, `mirror-knock` | sfx | Mirrors Turned to the Wall being found: a frame coming round on a dry cord; back against the plaster |
| `husk-dent`, `husk-fold` | sfx | A Hollow Body being found: a finger's dent in dry paper; the empty shell folding in on itself |
| `night-warning` | sfx | the night is running out |
| `amb-wind` | ambience | always (title and game; the title has only this): wind gusting through the trees; stronger after midnight. Placeholder: soft (pink) noise in gusts that swell and die away at random, with leaves rustling on the strong ones |
| `amb-rain` | ambience | rain: lighter before midnight, the downpour after. **No placeholder** (the code-made one didn't sound like rain): silent until a recording is listed |
| `amb-drone` | ambience | after midnight: the low dread (not on the title) |
| `thunder` | ambience | far off, every 20–50 s after midnight |

In an acted scene (`eventStage.js`): `kit.sound(name, { gain, rate, pan })` for a moment, `kit.sustain(name)` for one that lasts until its
`.stop()`, or until the scene ends or is tapped away. `sfx()` returns the same `{ stop(seconds) }`.

Adding a sound: give it a recipe in `tools/sounds/recipes.py` and a placeholder in `src/app/sound.js` (`def(name, bus, synth, { gain, cooldown })`) and
play it with `sfx(name)` where it happens; `tests/sound.test.js` checks every name the code plays exists.

## Later
- Per-monster voices (`werewolf-attack`, `barghest-attack`...): play the monster's own name first and fall
  back to the generic one. Easy to add in `sfx()` when the recordings exist.
- Music: a bus of its own, beside the ambience.
- Stereo position (left / right on screen), if the effects want it.
