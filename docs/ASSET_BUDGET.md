# Asset budget

What a 3D asset (a tile's props, a premade building, a character) may cost, so every map stays playable on
phones. The limits come from measurements, not guesses: re-measure and update this file when the renderer,
the map size limit or the reference phone changes.

**Authoring tool: Blender 5.3** (glTF exporter 5.3.43). Export settings live in `tools/blender/gltf_settings.py`;
`tools/blender/verify_export.py` re-checks them after a Blender upgrade. What changed from the Blender 4.x
version of these rules: `docs/BLENDER_5.3_CHANGES.md`.

**Reference device:** Google Pixel 10a, in the Claude app (Android WebView, Chrome 157), screen 411 × 741 at
1.5×, quality **Medium**, midnight effects on.
**Target:** 30 fps or better in the slowest 10% of frames, with **1.5× headroom** (frames take at most
~22 ms), measured with automatic resolution off. The headroom covers weaker phones, heat over a long game, and
what a real game adds (figures, dice, markers, panels). Automatic resolution is the safety net, not part of
the budget.
**Largest map: 35 × 35** (1,225 spaces). The editor stops there; maps saved bigger (up to 60) still open, and
Ready to play? flags them. Capping the size is what lets the whole board be in view without far versions.

## How the renderer spends its time (why the budget looks like this)

- **The whole board can be in view.** Zoomed out, everything is drawn. With maps capped at 35 × 35 that worst
  case fits the frame budget, so the budget is set **per map** (what the whole board draws) and per asset
  (what one tile may cost where it's used).
- **Culling chunks.** Heavy props are drawn in batches of 6 × 6 spaces; batches off screen aren't drawn, so a
  close-up costs a fraction of the whole board.
- **Shadows on demand.** The shadow map is redrawn only while something moves (figures, dice, tiles easing),
  up to 4 a second while a building's shadow-casting part moves near the view (a swing, a merry-go-round),
  and otherwise only every 2 s as a safety net; never for camera moves. During a move it's redrawn every
  frame, so its cost counts then.
- **Shadow window.** Shadows cover only the ground in view plus a margin, so a shadow redraw costs about what
  the view does; zoomed out, that's the whole board.
- **Automatic resolution** lowers the pixel count when frames are slow. It helps with pixel-heavy work
  (transparency, overdraw), not with triangles or draw calls: those are what this budget limits.

## Measurements (Pixel 10a, Medium, midnight)

| Board | View | fps (slowest 10%) | Triangles in view | Draw calls | Shadow redraw | Headroom |
|---|---|---|---|---|---|---|
| Hawthorn Bend 26 × 20 | whole board | 60 (58) | 418k | 642 | +347k | ≥ 1.9× |
| Hawthorn Bend 26 × 20 | close-up | 60 (58) | 234k | 162 | +372k | ≥ 1.9× |
| Hawthorn Bend 26 × 20, 2026-12-22, 6 figures walking | whole board | 60 (57) | ~883k† | ~973† | +~797k† (every frame) | ≥ 1.9× |
| Hawthorn Bend 26 × 20, 2026-12-22, 6 figures walking | close-up | 60 (59) | ~400k† | ~251† | +~599k† (every frame) | ≥ 2.0× |
| Hawthorn Bend 26 × 20, every set piece from Blender, 6 figures walking (2026-12-22) | whole board | 57 (55) | 2,305k with shadows‡ | 1,304 with shadows‡ | every frame | 1.8× |
| Hawthorn Bend 26 × 20, every set piece from Blender, 6 figures walking (2026-12-22) | close-up | 60 (59) | 1,490k with shadows‡ | 493 with shadows‡ | every frame | ≥ 2.0× |
| Forest (blocked) 60 × 60 | whole board | 24 (19) | 3,379k | 450 | +3,181k | 0.6× |
| Forest (blocked) 60 × 60 | close-up | 60 (58) | 853k | 41 | +3,438k* | ≥ 1.9× |
| Forest (blocked) 35 × 35 | whole board | 55 (43) | 1,281k | 233 | +1,180k | 1.4× |
| Forest (blocked) 35 × 35 | close-up | 60 (59) | 682k | 41 | +904k | ≥ 2.0× |
| Forest (blocked) 35 × 35, fewer shadow redraws | whole board | 54 (42) | 1,281k | 233 | +1,180k (0.5/s) | 1.4× |
| Forest (blocked) 35 × 35, fewer shadow redraws | close-up | 60 (58) | 682k | 41 | +904k (0.5/s) | ≥ 1.9× |

\* Before the shadow window: the same view's shadow redraw is now about 1.0M triangles (counted in the
browser; the 35 × 35 close-up's +904k on the phone confirms it). The 60 × 60 rows predate the size cap;
they're kept because they found the ceiling.

† With figures walking, every frame redraws the shadows, so the phone reports the view and the shadow redraw as one
sum: 1,663k triangles and 1,363 draw calls whole, 1,032k and 585 close up. The split was counted in the browser on the
repository's map at Medium, without the figures (~33k triangles more). The close-up sums agree; the phone's whole-board
sum is ~3% lower, reason not found.

‡ View and shadow redraw as one sum, as the phone reports it with figures walking.

**Every set piece from Blender, timed on the phone** (2026-12-22, the designer; Hawthorn Bend taken from the size, the run
says "this map"). Whole board against the run before it that day: 1,401k → 2,305k triangles, 1,366 → 1,304 draw calls, 60 → 57 fps
(slowest 10% 57 → 55), frame cost 46.0 → 49.4 ms. Close up: 907k → 1,490k, 588 → 493, still 60 fps (59), 36.3 → 38.3 ms.
Two thirds more triangles cost 3 fps zoomed out and none close up. It passes (1.8× against 1.5×), but the whole board
no longer holds 60: the spare room there is mostly spent.

**Hawthorn Bend has doubled since November**: 418k → 868k triangles in view and 642 → 977 draw calls before the
Blender diner, which adds 15k triangles and saves 4 draw calls. Blackberry was the largest item: at least 176k of the
board's 686k. **Later that day** it was remade (1,938 → 456 triangles a bush) and the gas station redesigned (14,865):
the view is now 759k triangles and 977 draw calls whole, the shadow redraw 658k and 378 (counted in the browser).
**Timed on the phone** (2026-12-22, the designer; six figures walking, the redesigned investigators): 60 fps in both views,
slowest 10% 57 whole and 59 close up; view and shadows together 1,401k triangles and 1,366 draw calls whole (1,663k before),
907k and 588 close up; frame cost 46.0 and 36.3 ms (which errs high, as above).

**The 35 × 35 forest whole board** averages 54–55 fps but its slowest 10% is 42–43 fps (1.4×). It isn't the
shadows: cutting the shadow redraws from 4 to 0.5 a second changed nothing. The board costs ~18 ms a frame,
just over the 16.7 ms a 60 Hz screen allows, so some frames miss their slot and wait for the next one (shown
at 30 fps); the slowest 10% catch those. Hence the per-map budget of **1.1M**: a board that size draws in
under ~16 ms and keeps its 60 Hz slot, which is 1.5× or better.

What follows from it:

- **About 12–14 ns per triangle** (3.4M triangles at ~42 ms; 1.28M at ~18 ms): 70–80M triangles a second.
- **Keep a frame under ~16 ms**: past it, a 60 Hz screen shows some frames at 30 fps, which is what the
  slowest 10% measures. That's **~1.2M triangles in view**.
- **Draw calls are cheap on this phone**: 642 held 60 fps, and on 2026-12-22 so did ~973 in view (1,363 with the
  shadow redraw). The limit below was raised from 650 to 1,000 on that result (designer, 2026-12-22).
- **Frame rate stops at 60** (the screen), so at 60 fps the stress test reports headroom as "at least".
  Its synced "frame cost" (waiting for the GPU each frame) errs high on this phone: it said 36 ms for a board
  running at 58 fps. Use it only as a worst case.
- **Fixed costs**: the forest ring round the town, ~250k triangles at Medium, less where the fog hides it.

## The budget

### Per frame (on the reference phone)

| | Limit |
|---|---|
| Triangles in view | ≤ 1.2M |
| Triangles in a shadow redraw | ≤ 1.1M |
| Draw calls | ≤ 1,000 |

### Per map: what the board draws, seen whole

**≤ 1.1M triangles**: everything on the board (tiles, ground, walls, streets, props, buildings), not the
forest ring (seen whole, the fog hides most of it: ~60k more). A 1.22M board measured 1.4×; 1.1M keeps 1.5×.
**Ready to play?** in the editor shows the board's count against it and warns when a map goes over.

| Map | Board triangles |
|---|---|
| Hawthorn Bend (26 × 20) | 1.04M (2026-12-22, Medium, every set piece from Blender; 0.56M the day before, 0.24M in November) |
| Cape Lament | 1.00M (2026-12-22, the same) |
| Elderwood Manor | 0.82M (2026-12-22, the same) |
| Blocked forest, all 35 × 35 | 1.22M (over: up to ~90% of a full-size map) |
| Hospital ward bays, all 35 × 35 | 1.84M (over: fine in a building, not a whole map) |

So a full-size map averages up to **~900 triangles a space**, and a map can mix a few heavy showpieces with
lighter ground. Zoomed out while something moves, the shadow redraw covers the whole board too: that frame
can dip to around 30 fps for the moment it lasts. Far versions would fix that if it ever matters.

### Per asset

| Asset | Triangles | Shadow-casting part | Materials | File (.glb) |
|---|---|---|---|---|
| Tile you can paint anywhere | ≤ 2,000 per space | ≤ half its triangles | 1 (+1 glow) | ≤ ~150 KB |
| Premade building | ≤ 2,500 per space of footprint | ≤ half | 1 (+1 glow) | ≤ ~150 KB |
| Investigator | **≤ 5,000** (raised 2026-11-30), 25 bones (3 are sockets) | a `shadow` stand-in ≤ 500; **required over 2,500 triangles** (or none below that: the body casts) | 1 (+1 glow); one colour texture ≤ 512 px allowed | ≤ 450 KB with clips |
| Monster | ≤ 6,000, ≤ ~30 bones | a `shadow` stand-in ≤ 500; **required over 2,500 triangles** | 1 (+1 glow); one colour texture ≤ 512 px allowed | ≤ 600 KB with clips |

**Why the figures' limits went up (2026-11-30).** The phone stress test (asset log below) ran 12 animated
figures, twice what a game puts on the board, at 60 fps with at least 1.9× headroom in the close-up; the
figures themselves cost ~4 ms a frame, the rest being the shadow map redrawn while anything moves (a cost the
models don't change). Twelve figures at ~2,000 triangles draw what six at ~4,000 would, with more draw calls, so
twice the detail is already measured as safe on that phone; the investigator limit rises to 5,000 (with a
stand-in for the shadow above 2,500, so the shadow redraw stays as cheap). The monsters were already allowed
6,000 and used under a third of it.

**Measured with the textured figures at the new limits (2026-11-30).** The real game load, the four
~4,500-triangle investigators and both ~5,900-triangle monsters, and four times that (24 figures, ~120k
triangles of figures), both held 60 fps (slowest 10%: 58–59) on the reference phone at Medium, at least 1.9×
the 30 fps budget. The six figures cost ~7 ms of frame time over a plain shadow-redraw frame; each further
figure ~0.25 ms. **The limits stand.** What binds first now is file size (~80 bytes per flat-shaded triangle:
the investigators sit at 413–434 KB of 450), not the phone. Low quality wasn't measured: it turns shadows off,
the largest part of the figures' cost, so it can only be cheaper. (2026-12-22: the investigators are smooth shaded now
and sit at 290–330 KB, 4,200–5,000 triangles; 60 fps in the Hawthorn Bend test of that day, above.) (The frame-cost column, which waits for the
GPU every frame and errs high, put 24 figures' slowest 10% at 42 ms; the frame rate never dropped below 57.)

Why these numbers: 2,000 a space is what one tile filling a close-up can cost (a close-up takes in a few
hundred to ~1,000 spaces), and maps mix heavy and light tiles, so the per-map limit is what really binds.
Buildings come few to a map, so they may be denser. Figures move, so their shadows are redrawn every frame
while they do: keep the shadow-casting part small. (The two docs used to disagree on the monster's
shadow: the rule above is the reconciled one. Details of rigged figures: `docs/CHARACTER_RIGS.md`.)

For comparison (measured in the browser, per space): a blocked hospital ward bay 1,384; a blocked forest
space 872 (nine firs at 88 plus a shrub); a blocked cemetery 452; a cluttered living room (blocked carpet)
168; a church pew 120; a walkable hospital floor 69 on average (most are empty).

## Rules for every asset

1. **One mesh, one material, colours in the vertices.** In Blender 5.3 that's one **Color Attribute** named
   `Col` (Face Corner, Byte Color), set as the active one; the exporter writes the active colour attribute
   whether or not the material uses it, and nothing else. One shared palette texture (WebP) instead is fine.
   **Figures** (investigators, monsters) may instead carry **one colour texture of at most 512 × 512** (WebP,
   embedded in the .glb, one UV map): plaid, faces, stubble, fur, worn denim, the detail that geometry at this
   size can't hold. Vertex colours, if the mesh has them too, multiply it (so one texture can be tinted per
   figure). The game keeps the texture on its own lit material, one per texture whatever the number of copies.
   This is what lets an asset join the batched, chunked drawing. An asset in many pieces is drawn piece by
   piece, once per copy, and undoes the chunking: **Join** (Ctrl+J) before export.
2. **At most one extra material**, and only for things that glow.
3. **No transparency** except glows and light beams. Glass is a dark solid colour.
4. **Delete hidden faces**: undersides, backs against walls, the insides of overlapping parts. (Edit Mode →
   Select → Select All by Trait → Interior Faces finds some; check backs and bottoms by eye.)
5. **No coplanar faces**: keep surfaces at least 1 cm apart (the diner trim and bridge girders flickered).
   Viewport Overlays → Mesh Analysis → Intersect shows faces that cut through each other.
6. **Small details don't cast shadows**: handles, cables, IV lines, hymnals. **Moving parts that cast
   shadows** (a swing, a fan) cost a shadow redraw up to 4 times a second while they're near the view: use
   them sparingly, or let them not cast. The shadow-casting part goes in a separate low mesh named `shadow`
   (the same rule as figures), so the game can cast from it and hide it from the camera.
7. **Real-world metres** (1 space = 7 m; Scene Properties → Units: Metric, Unit Scale 1.0), origin at the
   base centre, all transforms applied (Ctrl+A → All Transforms) and modifiers applied by the export.
   **Facing:** props and buildings face **Blender +X** (the game's code-built props do); investigators and
   monsters face **Blender −Y** (see CHARACTER_RIGS.md). The difference is deliberate.
8. **Compressed .glb, ≤ ~150 KB** for props and buildings (figures: the table above), so the page stays quick
   to load. Blender 5.3 compresses meshes itself (**Meshopt**, `EXT_meshopt_compression`); the game's loader
   must register three.js's `MeshoptDecoder` to read them. Don't use Draco.
   A premade building near its triangle limit exports at ~1 MB: pack it with `node tools/blender/meshopt_glb.mjs
   --building <file>` (no normals, small integers), and list it under `buildings` in `public/models/manifest.json`, by
   its tile's name. `src/render/buildingModels.js` reads it. (`check_model.py` measures the export before packing.)
9. **Flat, low-poly look**: no subdivision; bevels only where they show.
10. **Geometry Nodes are fine for authoring** (scattering firs, repeating railings) as long as the tree ends
    in **Realize Instances**: the export applies modifiers, and unrealised instances aren't one mesh.
11. **Export with `tools/blender/gltf_settings.py`** (`export_prop()`), or a **Collection Exporter** set up with
    `add_collection_exporter()`, never by hand from the dialog: the settings matter and are easy to miss.

Simple props (crates, boxes) can stay as code-built geometry in `src/render/props.js`: cheaper to adjust.

## Checking an asset

1. **In Blender**: Viewport Overlays → **Statistics** shows triangles for the selection. Check the triangle
   count, the materials (≤ 1, +1 glow), the `shadow` mesh's share and the exported file size. Over budget:
   **Decimate** (Planar first, then Collapse) or Limited Dissolve before exporting, then fix shading by eye.
   `tools/blender/check_model.py` reports all of it, including the exported size (`tools/blender/README.md`).
2. **In the game**: editor → File → **Stress test** → the asset, **35 × 35**, Medium, midnight on. Run it on the
   reference phone and **Copy results**.
3. **Pass**: the close-up keeps **≥ 1.5× headroom** in the slowest 10% of frames. The whole board should too if
   the asset is one a map could be covered in (ground, forest, floors); a building only has to fit its map.
4. **Log it** below, with the date.

### Checking the figures (investigators and monsters)
Title → **Extras → Map editor** → File → **Stress test**:
1. **Fill the board with**: *Nothing: measure this map as it is* (on the Hawthorn Bend map), then again with a
   heavy tile at **35 × 35**.
2. **Animated figures walking in the middle**: *The team and the monsters (6)*: the four investigators plus the
   Werewolf and the Barghest, walking in rings round the middle of the board, each playing an attack every few
   seconds, with shadows redrawn every frame (as in play while anything moves). *Twice as many (12)* and
   *Four times as many (24)* stand in for figures twice and four times as detailed (the same triangles, with
   more draw calls, so they err on the costly side).
3. Quality **Medium**, midnight on, on the reference phone; then the same at **Low** (the weaker phones'
   setting). **Copy results** and log them below.
4. **Pass**: the close-up keeps **≥ 1.5× headroom** with the 6 figures. Compare with the same run on *None*:
   the difference is what the figures cost.

## Asset log

| Date | Asset | Triangles | Close-up headroom | Whole board headroom | Notes |
|---|---|---|---|---|---|
| 2026-11-30 | **Figures** (the untextured ~2,000-triangle versions): 12 animated (Mikey, Dylan, Monica, Susan, Werewolf, Barghest, twice each) walking on Hawthorn Bend, Medium, midnight, Android phone | ~2,000 each | ≥ 2.0× (60 fps, slowest 10% 59) | ≥ 1.9× (60 fps, slowest 10% 57) | **Pass.** Against no figures: close-up frame cost 17.1 → 30.4 ms (slowest 10% 20.8 → 33.9), draw calls 208 → 444. Most of that is the shadow map redrawn every frame while figures move (a plain shadow-redraw frame was already 26.2 ms), so the figures themselves add ~4 ms. The 6-figure run wasn't measured (12 passes). |
| 2026-11-24 | Forest (blocked), code-built | 872 per space | ≥ 1.9× (35 × 35) | 1.4× (35 × 35) | board 1.22M, over the 1.1M map budget when it fills a whole map |
| 2026-11-24 | Hawthorn Bend (map) | 0.24M on the board | ≥ 1.9× | ≥ 1.9× | reference map |
| 2026-11-30 | Mikey (`investigators/grunge.glb`), textured | 4,550 (budget 5,000) + shadow 252 | ≥ 1.9× as part of the 6 (row below) | ≥ 1.9× | 395 KB (budget 450), male clip set; 512 px colour texture; replaced the 2026-11-29 untextured 2,096 |
| 2026-11-30 | Dylan (`investigators/dylan.glb`), textured | 4,382 (budget 5,000) + shadow 252 | ≥ 1.9× as part of the 6 (row below) | ≥ 1.9× | 376 KB (budget 450), male clip set; 512 px colour texture |
| 2026-11-30 | Monica (`investigators/monica.glb`), textured | 4,704 (budget 5,000) + shadow 252 | ≥ 1.9× as part of the 6 (row below) | ≥ 1.9× | 389 KB (budget 450), female clip set; 512 px colour texture |
| 2026-11-30 | Susan (`investigators/susan.glb`), textured | 4,517 (budget 5,000) + shadow 252 | ≥ 1.9× as part of the 6 (row below) | ≥ 1.9× | 388 KB (budget 450), female clip set; 512 px colour texture |
| 2026-11-30 | Werewolf (`monsters/werewolf.glb`), textured | 5,876 (budget 6,000) + shadow 276 | ≥ 1.9× as part of the 6 (row below) | ≥ 1.9× | 546 KB with 9 clips, 30 bones (budget 600); 512 px colour texture + glowing eyes |
| 2026-11-30 | Barghest (`monsters/barghest.glb`), textured | 5,976 (budget 6,000) + shadow 252 | ≥ 1.9× as part of the 6 (row below) | ≥ 1.9× | 467 KB with 8 clips, 27 bones (budget 600); 512 px colour texture + glowing eyes; the darkness doesn't cast |
| 2026-11-30 | **Figures, textured at the new limits**: the 6 (Mikey, Dylan, Monica, Susan, Werewolf, Barghest) and 24 (four of each) walking on Hawthorn Bend, Medium, midnight, Android phone | 4,382–5,976 each (~33k for the 6) | 6: ≥ 2.0× (60 fps, slowest 10% 59); 24: ≥ 1.9× (60, 58) | 6: ≥ 1.9× (60, 58); 24: ≥ 1.9× (60, 57) | **Pass.** Close-up against no figures: frame cost 17.0 → 30.8 ms with 6 (slowest 10% 20.9 → 35.6) → 35.2 ms with 24 (41.9); draw calls 198 → 432 → 492. A plain shadow-redraw frame was 23.6 ms, so the 6 add ~7 ms, each further figure ~0.25 ms. Low quality not measured (no shadows there, so cheaper). |
| 2026-12-01 | Hellhounds (`monsters/hellhounds.glb`), textured | 3,112 (budget 6,000) + shadow 216 | not measured yet | not measured yet | 333 KB (budget 600) |
| 2026-12-01 | Skinwalker (`monsters/skinwalker.glb`), textured | 2,994 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 359 KB (budget 600) |
| 2026-12-01 | Wendigo (`monsters/wendigo.glb`), textured | 2,774 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 367 KB (budget 600) |
| 2026-12-01 | Banshee (`monsters/banshee.glb`), textured | 3,314 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 384 KB (budget 600) |
| 2026-12-01 | Ushi-Oni (`monsters/ushi-oni.glb`), textured | 4,032 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 424 KB (budget 600) |
| 2026-12-01 | Redcap (`monsters/redcap.glb`), textured | 2,667 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 342 KB (budget 600) |
| 2026-12-01 | Poltergeist (`monsters/poltergeist.glb`), textured | 1,084 (budget 6,000) + shadow 276 | not measured yet | not measured yet | 271 KB (budget 600) |
| 2026-12-01 | White Lady (`monsters/white-lady.glb`), textured | 2,490 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 334 KB (budget 600) |
| 2026-12-01 | Strigoi (`monsters/strigoi.glb`), textured | 2,763 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 385 KB (budget 600) |
| 2026-12-01 | Adze (`monsters/adze.glb`), textured | 1,954 (budget 6,000) + shadow 132 | not measured yet | not measured yet | 200 KB (budget 600) |
| 2026-12-01 | Shadow People (`monsters/shadow-people.glb`), textured | 1,970 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 270 KB (budget 600) |
| 2026-12-01 | Coffin (`props/coffin.glb`), textured prop | 149 + shadow 12 | not measured yet | not measured yet | 23 KB (budget ~150); the Strigoi's lair |
| 2026-12-19 | Malformed Werewolf (`monsters/malformed-werewolf.glb`), textured | 4,487 (budget 6,000) + shadow 276 | not measured yet | not measured yet | 353 KB (budget 600) |
| 2026-12-19 | Altar, close-up (`props/altar-hero.glb`), cutscene-only | 3,386 (allowed ~20k) + shadow 60 | not measured yet | not measured yet | 280 KB (cutscene-only, 1024 px texture allowed) |
| 2026-12-19 | Revolver (`props/revolver.glb`), hand prop | 254 (budget 800), no shadow | not measured yet | not measured yet | 11 KB |
| 2026-12-19 | Flashlight (`props/flashlight.glb`), hand prop | 586 (budget 600), no shadow | not measured yet | not measured yet | 24 KB |
| 2026-12-19 | Window glass burst (`props/glass-burst.glb`), 31 pieces | 588 (budget 1,500), no shadow | not measured yet | not measured yet | 63 KB |
| 2026-12-20 | Skill-clip library (`investigators/skill-clips.glb`), 57 clips (Phases 1-5, polish, ground contact), no mesh | 0 | n/a | n/a | 409 KB (budget 450 KB: docs/SKILL_ANIMATIONS.md D1); loaded once, shared by every investigator |
| 2026-12-20 | Hand kit (`props/hand-kit.glb`): 46 families (Phases 1-3, 5) | 4,280 in all (12-586 a family: the flashlight 586, the revolver 254, the rest under 200), no shadow | not measured yet | not measured yet | 209 KB (budget 250 KB); one part in a hand at a time |
| 2026-12-23 | Event props (`props/event-props.glb`): 11 parts (Reckless) | 1,774 in all (12-448 a part), no shadow meshes, 53 KB of 150 |
| 2026-12-24 | Event props: all seven Mindsets | 43 parts, 460 at most each, no shadow meshes, 150 KB of 150 (full: the next events need a second file); `event-clips.glb` 268 KB of 450 |
| 2026-12-24 | Cursed Object props (`props/cursed-props.glb`): five stands, the hourglass, an Obol | 7 parts, 292 at most each, no shadow meshes, 31 KB of 150; `event-clips.glb` 344 KB of 450 |
| 2026-12-24 | The other six Cursed Objects and the portrait's curse | 16 parts in `cursed-props.glb`, none over 460, 57 KB of 150; `event-clips.glb` 436 KB of 450 (66 clips, thinned: `meshopt_glb.mjs --thin=0.25`; the next events need a second file) |
| 2026-12-24 | The Sinkhole (`props/hazard-props.glb`, `investigators/event-clips-2.glb`): three rims, a cone, a plank; the pit is a shader (`render/pit.js`) | 5 parts, 442 at most each, no shadow meshes, 30 KB of 150; clips 19 KB of 450. On the board all night: six at once made no difference to the frame time |
| 2026-12-24 | The other four Hazards (same two files): 12 more parts (pipe, sink, drain, three lamps, thicket, window, fence, urn, bonfire, bowl); the water is a shader (`render/flood.js`) | 17 parts, 442 at most each (the thicket, 403, is drawn three times), 105 KB of 150; clips 94 KB of 450 with the reactions |
| 2026-12-24 | The Hiding Spot (`props/opportunity-props.glb`; clips in `event-clips-2.glb`): five hiding places, their covers apart | 11 parts, 384 at most each, no shadow meshes, 48 KB of 150; clips 149 KB of 450 |
| 2026-12-24 | The other Opportunities (`props/opportunity-props.glb`, `props/truck.glb`; clips in `event-clips-2.glb`) | parts of 456 at most, no shadow meshes; props 95 KB of 150, truck 31 KB of 100 (6 parts, about 2,000 triangles with its wheels); clips 298 KB of 450 |
| 2026-12-20 | Signature props (`props/signature-props.glb`): 15 parts, the legendaries and one-offs (Phase 5) | 2,032 in all (60-196 a part; budget 900 a part), no shadow | not measured yet | not measured yet | 102 KB; one part in a hand at a time |
| 2026-12-01 | Detective Marcus Vance (`investigators/vance.glb`), textured | 4,258 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 370 KB (budget 450) |
| 2026-12-01 | Officer Elena Rostova (`investigators/rostova.glb`), textured | 4,232 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 367 KB (budget 450) |
| 2026-12-01 | Sergeant Major Arthur Miller (`investigators/miller.glb`), textured | 4,046 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 380 KB (budget 450) |
| 2026-12-01 | Special Agent David Chen (`investigators/chen.glb`), textured | 4,064 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 363 KB (budget 450) |
| 2026-12-01 | Corporal Tanya Jenkins (`investigators/tjenkins.glb`), textured | 4,366 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 394 KB (budget 450) |
| 2026-12-01 | Deputy Carl Hawkins (`investigators/hawkins.glb`), textured | 4,324 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 378 KB (budget 450) |
| 2026-12-01 | SWAT Operator Liam O'Connor (`investigators/oconnor.glb`), textured | 4,046 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 366 KB (budget 450) |
| 2026-12-01 | Lieutenant Sarah Jenkins-Park (`investigators/jpark.glb`), textured | 4,408 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 372 KB (budget 450) |
| 2026-12-01 | State Trooper Ray Castellano (`investigators/castellano.glb`), textured | 4,346 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 370 KB (budget 450) |
| 2026-12-01 | Military Police Specialist Andre Washington (`investigators/washington.glb`), textured | 3,838 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 368 KB (budget 450) |
| 2026-12-01 | Linda Henderson (`investigators/linda.glb`), textured | 3,960 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 373 KB (budget 450) |
| 2026-12-01 | Bob Kowalski (`investigators/kowalski.glb`), textured | 3,996 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 372 KB (budget 450) |
| 2026-12-01 | Dr. Aris Thorne (`investigators/thorne.glb`), textured | 4,276 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 382 KB (budget 450) |
| 2026-12-01 | Brenda Morales (`investigators/bmorales.glb`), textured | 4,084 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 368 KB (budget 450) |
| 2026-12-01 | Ken Takahashi (`investigators/takahashi.glb`), textured | 4,200 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 364 KB (budget 450) |
| 2026-12-01 | Diane Sterling (`investigators/sterling.glb`), textured | 3,912 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 360 KB (budget 450) |
| 2026-12-01 | Darnell Brooks (`investigators/brooks.glb`), textured | 4,082 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 367 KB (budget 450) |
| 2026-12-01 | Patricia O'Malley (`investigators/omalley.glb`), textured | 4,068 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 377 KB (budget 450) |
| 2026-12-01 | George Pappas (`investigators/pappas.glb`), textured | 4,120 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 392 KB (budget 450) |
| 2026-12-01 | Cynthia Wright (`investigators/wright.glb`), textured | 4,144 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 366 KB (budget 450) |
| 2026-12-01 | Tyler Zimmerman (`investigators/zimmerman.glb`), textured | 4,130 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 374 KB (budget 450) |
| 2026-12-01 | Maya Lin (`investigators/maya.glb`), textured | 4,342 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 373 KB (budget 450) |
| 2026-12-01 | DeShawn Carter (`investigators/carter.glb`), textured | 4,096 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 370 KB (budget 450) |
| 2026-12-01 | Chloe Beaumont (`investigators/beaumont.glb`), textured | 4,290 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 396 KB (budget 450) |
| 2026-12-01 | Javier Morales (`investigators/jmorales.glb`), textured | 4,052 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 358 KB (budget 450) |
| 2026-12-01 | Natasha Ivanova (`investigators/ivanova.glb`), textured | 4,264 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 378 KB (budget 450) |
| 2026-12-01 | Brandon Miller (`investigators/bmiller.glb`), textured | 4,092 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 383 KB (budget 450) |
| 2026-12-01 | Aaliyah Jenkins-Ross (`investigators/jross.glb`), textured | 4,500 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 379 KB (budget 450) |
| 2026-12-01 | Samira Patel (`investigators/patel.glb`), textured | 4,394 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 398 KB (budget 450) |
| 2026-12-01 | Trevor Novak (`investigators/novak.glb`), textured | 3,938 (budget 5,000) + shadow 252 | not measured yet | not measured yet | 371 KB (budget 450) |
| 2026-12-22 | **Shuttered diner** (`props/diner.glb`), the first premade building from Blender | 14,989 (budget 15,000 over 2 × 3 spaces: 2,498 a space) + shadow 584 | not measured (out of view in the map's close-up) | ≥ 1.9× as part of Hawthorn Bend (60 fps, slowest 10% 57) | 149 KB (budget ~150), packed by `meshopt_glb.mjs --building`; 1 material + 1 glow, no texture; replaced the ~160-triangle code-built one, which stays as the fallback while it loads |
| 2026-12-22 | **EVERGREEN gas station** (`props/gas-station.glb`), a premade building from Blender | 14,865 (budget 15,000 over 2 × 3 spaces: 2,478 a space) + shadow 491 | not measured yet | not measured yet | 143 KB (budget ~150), packed; 1 material + 1 glow, no texture; the code-built one stays as the fallback while it loads |
| 2026-12-22 | **Every other set piece** (`tools/blender/make_set_*.py`): 27 premade buildings with a file each, and 380 pieces in ten packs (`props/pack-*.glb`: nature, street, moving, home, halls, shops, litter, fills, tower, base) | buildings within 2,500 a space, shadow at most half; pieces 50–3,300, a Home Base shell or station level up to 10,000 | ≥ 2.0× as part of Hawthorn Bend (60 fps, slowest 10% 59) | 1.8× as part of Hawthorn Bend (57 fps, slowest 10% 55): **pass**. Cape Lament and Elderwood Manor not measured. Counted in software, the whole board in view: Hawthorn Bend 1.35M triangles, 607 draw calls, +1.21M for a shadow redraw; Cape Lament 1.27M, 481, +1.14M; Elderwood Manor 1.13M, 477, +1.03M (about 0.38M of each is the forest ring) | buildings 11–151 KB; packs 78 KB–1.0 MB, each fetched only when a board uses it. The boards are inside the 1.1M a map, but Hawthorn Bend and Cape Lament are **over the frame limits seen whole** (1.2M in view, 1.1M a shadow redraw). Hawthorn Bend passes on the phone all the same; test again before adding more to either |
| 2026-12-22 | **Blackberry, remade** (late autumn: `thicket` in `src/render/props.js`) | bush 456 (was 1,938), low bush 306, about 1,940 a blocked space (budget 2,000) | not measured yet | not measured yet | Hawthorn Bend's brambles went from ~182k to ~43k triangles |
| 2026-12-22 | **Fifty investigators** (eight archetypes and ten townspeople; docs/CHARACTER_RIGS.md), textured | 4,482–4,998 (budget 5,000) + shadow 252 | not measured yet | not measured yet | under 330 KB each (budget 450), fetched only when one appears; investigators' faces are now drawn on both sides |
| 2026-12-22 | **Werewolf, resculpted** (`monsters/werewolf.glb`) | 5,968 (was 5,876; budget 6,000) + shadow 264 | not measured yet | not measured yet | 515 KB (budget 600), 30 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Malformed Werewolf, resculpted** (`monsters/malformed-werewolf.glb`) | 5,969 (was 4,487; budget 6,000) + shadow 276 | not measured yet | not measured yet | 527 KB (budget 600), 30 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Barghest, resculpted** (`monsters/barghest.glb`) | 5,969 (was 5,976; budget 6,000) + shadow 252 | not measured yet | not measured yet | 468 KB (budget 600), 27 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Hellhounds, resculpted** (`monsters/hellhounds.glb`) | 5,969 (was 3,112; budget 6,000) + shadow 216 | not measured yet | not measured yet | 581 KB (budget 600), 24 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Skinwalker, resculpted** (`monsters/skinwalker.glb`) | 5,969 (was 2,994; budget 6,000) + shadow 264 | not measured yet | not measured yet | 482 KB (budget 600), 27 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Wendigo, resculpted** (`monsters/wendigo.glb`) | 5,969 (was 2,774; budget 6,000) + shadow 264 | not measured yet | not measured yet | 491 KB (budget 600), 27 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Banshee, resculpted** (`monsters/banshee.glb`) | 5,968 (was 3,314; budget 6,000) + shadow 312 | not measured yet | not measured yet | 498 KB (budget 600), 29 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Ushi-Oni, resculpted** (`monsters/ushi-oni.glb`) | 5,967 (was 4,032; budget 6,000) + shadow 312 | not measured yet | not measured yet | 459 KB (budget 600), 29 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Redcap, resculpted** (`monsters/redcap.glb`) | 5,967 (was 2,667; budget 6,000) + shadow 264 | not measured yet | not measured yet | 449 KB (budget 600), 27 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Poltergeist, resculpted** (`monsters/poltergeist.glb`) | 5,868 (was 1,084; budget 6,000) + shadow 276 | not measured yet | not measured yet | 528 KB (budget 600), 26 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **White Lady, resculpted** (`monsters/white-lady.glb`) | 5,966 (was 2,490; budget 6,000) + shadow 312 | not measured yet | not measured yet | 491 KB (budget 600), 29 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Strigoi, resculpted** (`monsters/strigoi.glb`) | 5,967 (was 2,763; budget 6,000) + shadow 264 | not measured yet | not measured yet | 476 KB (budget 600), 27 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Adze, resculpted** (`monsters/adze.glb`) | 5,969 (was 1,954; budget 6,000) + shadow 132 | not measured yet | not measured yet | 442 KB (budget 600), 14 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Shadow People, resculpted** (`monsters/shadow-people.glb`) | 5,969 (was 1,970; budget 6,000) + shadow 264 | not measured yet | not measured yet | 350 KB (budget 600), 27 bones; same rig and clips, a baked 512 px texture |
| 2026-12-22 | **Goblin**, new (`monsters/goblin.glb`) | 5,966 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 491 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Gremlin**, new (`monsters/gremlin.glb`) | 5,966 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 496 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Kappa**, new (`monsters/kappa.glb`) | 5,969 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 498 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Weeping Kappa**, new (`monsters/weeping-kappa.glb`) | 5,968 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 504 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Shade**, new (`monsters/shade.glb`) | 5,969 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 469 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Lantern Man**, new (`monsters/lantern-man.glb`) | 5,966 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 517 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Duppy**, new (`monsters/duppy.glb`) | 5,970 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 536 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Pontianak**, new (`monsters/pontianak.glb`) | 5,966 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 525 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **La Llorona**, new (`monsters/la-llorona.glb`) | 5,966 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 525 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Preta**, new (`monsters/preta.glb`) | 5,967 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 532 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Kelpie**, new (`monsters/kelpie.glb`) | 5,968 (budget 6,000) + shadow 240 | not measured yet | not measured yet | 522 KB (budget 600), 24 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Dullahan**, new (`monsters/dullahan.glb`) | 5,965 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 506 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Death Coach**, new (`monsters/death-coach.glb`) | 5,969 (budget 6,000) + shadow 252 | not measured yet | not measured yet | 482 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Ankou**, new (`monsters/ankou.glb`) | 5,966 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 491 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Coach Driver**, new (`monsters/death-coach-driver.glb`) | 5,970 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 477 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Jiangshi**, new (`monsters/jiangshi.glb`) | 5,968 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 453 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Kuchisake-onna**, new (`monsters/kuchisake-onna.glb`) | 5,966 (budget 6,000) + shadow 288 | not measured yet | not measured yet | 485 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Pishtaco**, new (`monsters/pishtaco.glb`) | 5,966 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 461 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Nachzehrer**, new (`monsters/nachzehrer.glb`) | 5,968 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 484 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Aswang**, new (`monsters/aswang.glb`) | 5,967 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 484 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Ghūl**, new (`monsters/ghul.glb`) | 5,969 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 528 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Mare**, new (`monsters/mare.glb`) | 5,967 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 475 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Mother of Mares**, new (`monsters/mother-of-mares.glb`) | 5,967 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 507 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Night Foal**, new (`monsters/night-foal.glb`) | 5,967 (budget 6,000) + shadow 300 | not measured yet | not measured yet | 487 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Night Hag**, new (`monsters/night-hag.glb`) | 5,967 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 496 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Erlking**, new (`monsters/erlking.glb`) | 5,969 (budget 6,000) + shadow 312 | not measured yet | not measured yet | 545 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Golem**, new (`monsters/golem.glb`) | 5,969 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 488 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Clockwork Golem**, new (`monsters/clockwork-golem.glb`) | 5,968 (budget 6,000) + shadow 288 | not measured yet | not measured yet | 469 KB (budget 600), 29 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Prime Werewolf**, new (`monsters/prime-werewolf.glb`) | 5,970 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 555 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Alpha Pack of Barghests**, new (`monsters/alpha-pack.glb`) | 5,970 (budget 6,000) + shadow 252 | not measured yet | not measured yet | 525 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Barghest Whelp**, new (`monsters/barghest-whelp.glb`) | 5,969 (budget 6,000) + shadow 228 | not measured yet | not measured yet | 470 KB (budget 600), 25 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Lesser Rakshasa**, new (`monsters/lesser-rakshasa.glb`) | 5,962 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 461 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Corrupted Yaksha**, new (`monsters/corrupted-yaksha.glb`) | 5,967 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 495 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Shambler**, new (`monsters/shambler.glb`) | 5,966 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 488 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Red Monarch**, new (`monsters/red-monarch.glb`) | 5,965 (budget 6,000) + shadow 264 | not measured yet | not measured yet | 469 KB (budget 600), 27 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Manananggal**, new (`monsters/manananggal.glb`) | 5,966 (budget 6,000) + shadow 324 | not measured yet | not measured yet | 508 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Ahool**, new (`monsters/ahool.glb`) | 5,968 (budget 6,000) + shadow 240 | not measured yet | not measured yet | 488 KB (budget 600), 23 bones; its own clips, one per ability; a baked 512 px texture |
| 2026-12-22 | **Sluagh**, new (`monsters/sluagh.glb`) | 5,967 (budget 6,000) + shadow 288 | not measured yet | not measured yet | 582 KB (budget 600), 30 bones; its own clips, one per ability; a baked 512 px texture |

## Later, if needed

- **Far versions (LOD)**: simpler stand-ins for far chunks. No longer needed to fit the budget at 35 × 35;
  worth it if models get richer, or to keep the zoomed-out view smooth while things move. Make them in
  Blender with a Decimate modifier on a linked duplicate, so the far version follows edits to the near one.
