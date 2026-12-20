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

## 3. Checking a scene

- Script time: wrap `surfaceAt` and the `driveCamera` callback in `performance.now()` timers (a scratch change; the
  totals per frame show what moving figures cost).
- Draw load: `window.gridPlanner.frameLog` (`recording = true`; frames carry tris, calls and whether shadows were
  redrawn). The shadow pass alone: render once with `renderer.shadowMap.needsUpdate = false` and once with `true`,
  and compare `renderer.info.render`.
- Sinking: compare each figure's lowest skinned vertex with the highest drawn surface under it, testing instances one
  by one (three's own raycast skips meshes kept out of picking).
- The headless browser renders on the CPU at about 3 frames a second whatever the scene: it measures work, not frame
  rate.
