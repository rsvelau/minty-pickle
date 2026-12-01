# Sound

Every sound in the game has a **name**. A name plays its **recordings** when `public/sounds/manifest.json`
lists any, and otherwise its **code-made placeholder** (Web Audio oscillators and filtered noise, written in
`src/app/sound.js`; no files). So real sounds go in one at a time, with no code changes: add the file, add a
line to the manifest, and that name stops using its placeholder.

## Where it lives
- `src/app/sound.js`: the names, the placeholders, playing (`sfx(name, { at, gain, rate })`), the
  ambience, the settings, the first-tap unlock.
- `public/sounds/manifest.json`: the recordings, by name.
- `public/sounds/`: the files.
- The game moments that play each name: `src/play/play.js` (board events), `src/play/panels.js` (UI), and
  `src/app/loop.js` (the ambience, every frame).
- More → **Sound**: sound on/off, volume, night ambience on/off (kept on the device).

## Adding a recording
1. Put the file in `public/sounds/` (e.g. `public/sounds/dice-roll-1.ogg`).
2. Add it to `public/sounds/manifest.json` under the sound's name:
   ```json
   {
     "dice-roll": ["sounds/dice-roll-1.ogg", "sounds/dice-roll-2.ogg", "sounds/dice-roll-3.ogg"],
     "shot": "sounds/shot.ogg",
     "amb-rain": { "files": ["sounds/rain-loop.ogg"], "gain": 0.8 }
   }
   ```
   A single file, a list of variants (one picked at random each time), or `{ files, gain, vary }`:
   `gain` scales it (default 1), `vary` spreads its pitch at random (default ±4% for effects, 0 for
   `amb-` layers).
3. Reload. If a file fails to load, the placeholder plays instead and the console says why.

### File rules
| | Effects (`ui`, `sfx`) | Ambience loops (`amb-`) |
|---|---|---|
| Format | **.ogg** (Opus or Vorbis); .mp3 also works. Both publish to the artifact page. | the same |
| Channels | mono | stereo |
| Length | as short as the moment: 0.05–1.5 s (stingers, the bell: up to 5 s) | 20–60 s, **seamless** (no click at the loop point) |
| Loudness | about −16 LUFS integrated, peaks ≤ −1 dBFS; the game balances the rest with `gain` | about −23 LUFS (it sits under everything) |
| Size | ≤ 50 KB each | ≤ 600 KB each |
| Silence | trim it: no lead-in (the sound must start on the frame it's played) | none at either end |
| Variants | 2–4 for anything that repeats (footsteps, dice, hits) | one |

Keep the total for all sounds under ~3 MB: they all load on the first tap.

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
| `craft` | ui | Obolcraft |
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
| `door-bash` | sfx | a door is bashed |
| `trap` | sfx | a trap springs |
| `crate-drop` | sfx | a Care Package falls |
| `truck` | sfx | someone gets into the Decrepit Truck |
| `midnight-bell` | sfx | midnight |
| `night-warning` | sfx | the night is running out |
| `amb-wind` | ambience | always (title and game): wind gusting through the trees; stronger after midnight. Placeholder: soft (pink) noise in gusts that swell and die away at random, with leaves rustling on the strong ones |
| `amb-rain` | ambience | rain pattering on the asphalt: on the title, lighter before midnight, the downpour after. Placeholder: a 7 s loop of hundreds of small drop taps over a quiet wash (`src/app/ambienceSynth.js`) |
| `amb-crickets` | ambience | in the game before midnight, fading as it comes (not on the title) |
| `amb-drone` | ambience | after midnight: the low dread (not on the title) |
| (thunder) | ambience | far off, every 20–50 s after midnight (placeholder only, for now) |

Adding a sound: give it a placeholder in `src/app/sound.js` (`def(name, bus, synth, { gain, cooldown })`) and
play it with `sfx(name)` where it happens; `tests/sound.test.js` checks every name the code plays exists.

## Later
- Per-monster voices (`werewolf-attack`, `barghest-attack`...): play the monster's own name first and fall
  back to the generic one. Easy to add in `sfx()` when the recordings exist.
- Music: a bus of its own, beside the ambience.
- Stereo position (left / right on screen), if the effects want it.
