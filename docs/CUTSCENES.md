# Cutscenes: rules every scene keeps

The player is `src/app/cutscene.js`; scenes are data in `src/play/cutscenes.js` (format and checks:
`src/app/cutsceneSteps.js`). The rules below are built into the player, so a new scene gets them by being played
through it. Keep them when changing the player, and check a new scene against them (designer, 2026-12-20).

## 1. Frame rate

A cutscene draws about as much as normal play: about 540-710 draw calls and 1.2-1.4 M triangles a frame in the rescue,
against about 760 and 1.6 M on the tutorial board. What made it stutter (2026-12-20) was work around the drawing:

- **The ground probe.** Each walking figure's height comes from `surfaceAt`. It tests only the shown, unskinned board
  pieces filed under the ray's own board cell (each instance of an instanced mesh on its own, highest first), never
  the whole scene: raycasting the scene posed every skinned figure on the CPU, vertex by vertex, five rays per walker
  per frame (25 ms of script a frame; now 0.15 ms). Results are cached on a 1/40-cell grid; the lists are rebuilt on
  `show` / `hide` / `place` (`clearGround`).
- **The shadow window.** The moon's shadow map normally covers the ground the camera sees (`render/scene.js`
  `fitShadows`). A cutscene camera stands low and looks along the street, so the top of its view never meets the
  ground and the window took in most of the board (48-74 cells a side). While a scene plays, `setShadowReach(12)`
  stops the view 12 cells from the camera (about 17 x 17 cells): casters outside the window are not drawn into the
  shadow map. That cut the shadow pass from 0.83-1.01 M triangles to 0.45-0.77 M. What is left is mostly instanced
  scenery (the forest, street furniture): an instanced mesh is drawn whole when any of it reaches the window.
  Splitting those batches by area is the next step if more is needed.
- **When shadows are redrawn.** Every frame while someone in the cast moves, leaps or plays a one-shot clip;
  otherwise every 100 ms (breathing, falling glass). Before, a walker's shadow kept up only when a swing somewhere in
  the huge window happened to ask for a redraw.

- **The warm-up (no first-time hitches).** The first frame that shows something builds its shaders and sends its
  models and textures to the graphics card, a stall of its own. So, while the screen is still black, `warmUp` draws
  the scene once from every camera the scene will use (found by `dryRun`), from two points between each pair of them,
  and from the board's own camera the scene ends on, with everything hidden in the scene made visible for the moment
  (the cast still to come, held props, the glass) and frustum culling off on them. It draws to the page's canvas
  under the black (a render target builds different shaders: other tone mapping and colour space) and starts with
  one shadow pass over the whole board, for every caster's shadow shader.
- **Never change how many lights the scene has.** The light count is part of every shader (shadow shaders too): one
  more light rebuilds every material on screen in that frame, and the shaders built for the old count are thrown
  away. Lights under the cast (the van's headlights, a flashlight beam) are moved at the start onto the scene's own
  group, always counted, and follow their spot each frame (`rideLights`), dark while it is hidden; a `light` step
  on one sets its power. The scene's other lights are made at the start, dark. A new light in a scene: make it at
  the start (dark), never mid-scene. Before this the van's arrival rebuilt 35 shaders and then 7 shadow shaders
  (a stall many times the usual frame), even after the warm-up.

A scene that needs shadows from further away (a long shot down a lit street) can raise the reach for that scene;
measure it (below) before and after.

## 2. Standing on what is drawn

- Figures stand on the surface drawn under them, not on the tile under it. The asphalt and sidewalk slabs
  (`render/street.js`) and landmark floors (`render/landmarks.js`) are kept out of mouse picking, so they carry
  `userData.ground = true` and the probe tests them anyway. Any new walkable surface that turns picking off must set
  it too, or figures sink into it (they stood 7 cm into the road before).
- A figure steps up to 30 cm (a curb, a dais), never onto a bench or a car (`hi` in `surfaceAt`).
- Every clip a cast figure plays is grounded in Blender: investigators by `make_test_anims.py ground`, the Malformed
  Werewolf by `make_beast_anims.py ground_body`. A monster joining a cutscene needs the same (`key_clips(...,
  ground=True)`); check with `node tools/sink_check.mjs monster:<id>`.

## 3. Indoor scenes

Every indoor scene has a roof and its own light (designer, 2026-12-20). The scene says `indoor: k`
(`cutsceneSteps.js`): while it plays the sky's ambient light is turned down to k of itself (`loop.js setIndoor`; by
day it rises with the light through the windows), and the stage's own lamps, glows and lit signs go dark
(`stage.powerDown`: Home Base hides everything its stations mark `glow`, except the ??? room's altar). The roof is a
set piece in the cast: Home Base's `factoryShell` (`render/heroProps.js`): a band of corrugated sheet from the
outer walls (6 m) up to a flat roof at 11.5 m, grimy steel-sashed windows all round (their glass brightens with the
`days` light: `userData.daylight`), trusses, purlins, columns and dead pendant lamps. It is placed with `level: 0`
(not on whatever is under its centre). The roof and the band cast the moon's shadow, so the moon stays outside.
Cameras must stay under the roof (below 11.5 m, so `dy` under about 1.6 cells) and inside the walls.

The light inside is the scene's own:
- A prop's lights cast shadows when its cast entry says `shadows: true` (the van's headlights: they come in through
  the open shutter and stop at the walls). Spot lights without shadows shine through walls.
- A flashlight beam with `beam: 'ahead'` is aimed along the carrier's facing (3.5 m ahead at the figure scale),
  not along the lens, so walking doesn't swing it about.
- A lantern (`prop: 'lantern'`) carries its own point light; shown and hidden with it.
- Lights are made at the start (rule above); a point light has no shadows, so keep its reach inside its room.

The homecoming at Home Base is the first: the gate lit by the van's headlights, the aisle by them and Monica's
flashlight, the Dormitory by one lantern by the cot, the ??? room by the altar's glow.

## 4. Checking a scene

- Script time: wrap `surfaceAt` and the `driveCamera` callback in `performance.now()` timers (a scratch change; the
  totals per frame show what moving figures cost).
- Draw load: `window.gridPlanner.frameLog` (`recording = true`; frames carry tris, calls and whether shadows were
  redrawn). The shadow pass alone: render once with `renderer.shadowMap.needsUpdate = false` and once with `true`,
  and compare `renderer.info.render`.
- Sinking: compare each figure's lowest skinned vertex with the highest drawn surface under it, testing instances one
  by one (three's own raycast skips meshes kept out of picking).
- First-time work: watch `renderer.info.programs.length` and `info.memory` each frame (a scratch hook exposing the
  renderer); a frame where they grow mid-scene is a hitch. Each new program can be traced to its mesh through
  `renderer.properties.get(material).currentProgram`. After the warm-up, the rescue and the homecoming build no
  shaders mid-scene except one small landmark one.
- The headless browser renders on the CPU at about 3 frames a second whatever the scene: it measures work, not frame
  rate.
