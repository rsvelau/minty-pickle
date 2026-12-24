# Blender tools (Blender 5.3)

Scripts that keep models inside the rules in `../../docs/`. Blender is at
`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (not on PATH).

| File | Status | What it does |
|---|---|---|
| `gltf_settings.py` | done | The glTF export settings for figures (`FIGURE`) and props (`PROP`); `export_figure()`, `export_prop()`, `add_collection_exporter()`. |
| `verify_export.py` | done | Builds a tiny contract figure, exports it with `gltf_settings.py`, reads the .glb back and checks 18 rules. Run after any Blender upgrade. Writes only to a temp folder. |
| `make_rig.py` | done | Builds a contract rig: skeleton, bone collections, sockets, leg IK, clip Actions, `stride`/`events`; optionally a placeholder body and a Collection Exporter. Plans: `investigator`, `biped`, `quadruped`, `floater`, `many_legged` (Ushi-Oni), `rigid` (Poltergeist). |
| `make_test_anims.py` | done | Keys rough procedural motion into every clip of a `make_rig.py` rig (`investigator`, `biped`), keeping clip lengths and `events` hit times; deform bones only, loops closed, Walk/Run in place. Placeholder motion so the game's pipeline can be seen working, not art. Mutes the leg IK (the clips are FK). Made `tests/fixtures/placeholder-investigator.glb`. Investigators come in three movement styles, `--style male|female|tactical` (default: the rig's `anim_style`, else male): see CHARACTER_RIGS.md, "Movement styles". Walk and Run come from `gait.py`. |
| `gait.py` | done | The investigators' Walk and Run, from the feet up: planted feet, the hips over them, the legs solved between (docs/CHARACTER_RIGS.md, "Walk and Run from the feet up"). Its `STYLES` table holds every number. |
| `regait.py` | done | Re-keys Walk and Run (or `--clips`) on the saved investigators and exports them, meshes and other clips untouched. Then `meshopt_glb.mjs`. `--part 0/4` ... `3/4` to run four at once. |
| `monster_gait.py` | done | Plants the monsters' feet in Walk and Run, two legs or four, keeping each one's poses (docs/CHARACTER_RIGS.md, "The monsters' Walk and Run"). The families in `make_monster_anims.py` call it; run on its own for figures whose clips aren't planted yet, then `meshopt_glb.mjs`. |
| `check_model.py` | done | Checks a figure or prop against both docs (about 60–80 rules) and prints PASS / WARN / FAIL; exits 1 on any FAIL. Also exports to a temp file to measure the real .glb size. |
| `make_grunge.py` | done | Builds Mikey (now via `make_investigators.py`), and holds the small mesh helpers every figure builder imports (`Builder`, `tube_ring`, `vring`). |
| `investigator_kit.py` | done | Shared parts for investigators: 24-column open or closed torsos, sleeves, legs, boots and sneakers, rings; all textured through `texture_kit.py`. Cleaned automatic skinning, the shadow stand-in, and the build-and-export pipeline (rig at the figure's height, mesh modelled at 1.78 m and scaled). |
| `make_investigators.py` | done | Mikey (1.78 m), Dylan (1.83 m), Monica (1.65 m), Susan (1.67 m), textured: `--who mikey,dylan,monica,susan`. Saves `models/investigator_<file>.blend`, exports `public/models/investigators/<file>.glb` (Mikey's file is `grunge`). Each figure has a movement style (Mikey, Dylan: male; Monica, Susan: female); `--style tactical --out <folder>` tries another without touching the shipped files. |
| `texture_kit.py` | done | Colour textures painted in code (numpy only): UV-unwraps lofted parts into a 512 px atlas, and paints faces, plaid, denim, knit, quilting, hair and fur; packs the image so it exports as WebP. |
| `face_kit.py` | done | Investigators' heads, hair and hands: a head sculpted and painted from about forty "genes", hair grown from a hairline, fingered hands, cloth folds (docs/CHARACTER_RIGS.md §4, "Faces"). |
| `faces.py` | done | The first 34 faces: each person's genes, marks (freckles, scars, make-up) and hairline. |
| `archetypes.py`, `archetype_faces.py` | done | The 45 later investigators (goths, site crew, runners, doctors, sleuths, the devout, brawlers, townspeople): their dress and faces. Built by `make_roster.py`. |
| `gear.py` | done | What they wear and carry: straps, cords, pendants, cameras, tools, goggles, headbands, masks, spikes, tattoos. |
| `make_werewolf.py` | done | The Werewolf on the `digitigrade` plan: hunched, bulky, dog-legged; glowing eyes (second material), blood, torn clothes; shadow stand-in; part-by-part cleaned weights; clips from `make_beast_anims.py`. Saves `models/werewolf.blend`, exports `public/models/monsters/werewolf.glb`. |
| `make_beast_anims.py` | done | Clips for a hunched beast on dog legs: Idle (panting), Walk (prowl), Run (lope), Hit, Death (falls on its face), Attack_Close (claw swipe), and the Werewolf's Vicious_Pursuit, Terrifying_Howl, Lick_Wounds; measures `stride` from the gait. |
| `make_barghest.py` | done | The Barghest on the `quadruped` plan plus three `wisp_*` bones: a big shaggy black hound, glowing eyes, panting with the tongue out, ribbons of darkness spinning round it; shadow stand-in. Saves `models/barghest.blend`, exports `public/models/monsters/barghest.glb`. |
| `make_hound_anims.py` | done | Clips for a four-legged hound: panting Idle, four-beat Walk, bounding Run, Hit, a lunging bite, and the Barghest's Death_Gaze, Stalk, Shadow_Trap; spins any `wisp_*` bones (whole turns per loop). |
| `monster_kit.py` | done | The monster pipeline (rig + extra bones, textured body, glow material, table-driven skinning, shadow stand-in, clips, export, budget check) and reusable parts (lofted torsos, limb tubes, heads with jaws, glowing eyes, skirts, cloth strips, held objects placed in the hand's posed frame). |
| `make_monster_anims.py` | done | Clip families: humanoid, beast, hound, floater, crab, vortex, pod; each monster supplies its poses and ability clips as data. |
| `make_monsters.py` | done | The rest of the roster: Hellhounds, Skinwalker, Wendigo, Banshee, Ushi-Oni, Redcap, Poltergeist, White Lady, Strigoi, Adze, Shadow People (`--who ...`). |
| `sculpt_monsters.py` | done | **The monsters' bodies as the game ships them** (2026-12-22), all fourteen: `-- --who werewolf,wendigo`; `--export-only` writes the .glb again from the saved .blend. The bodies are in this file (the Werewolf), `sculpt_beasts.py`, `sculpt_folk.py`, `sculpt_ghosts.py` and `sculpt_things.py`. See "Resculpting the monsters". |
| `sculpt_small.py`, `sculpt_spirits.py`, `sculpt_horses.py`, `sculpt_walkers.py`, `sculpt_night.py`, `sculpt_giants.py`, `sculpt_wings.py` | shared | The rest of the roster (2026-12-22): each file's `MONSTERS` holds its bodies and their clips; `sculpt_monsters.py -- --who <id>` builds any of them. `roster_shots.py` is their gesture library (claw, bite, pounce, slam, beckon, fade ...), `ground_clips.py` keeps every clip out of the road. `SCULPT_DRAFT=1` makes a quick, coarse build; `SCULPT_OUT=<dir>` writes it elsewhere |
| `sculpt_kit.py`, `sculpt_parts.py`, `sculpt_fast.py` | shared | What they are made with: blended shapes to a mesh, the cut to the budget, the materials (fur, skin, bone, cloth, leather, metal, wood) and the texture bake; anatomy (trunk, arms, hands, feet, human and canine heads, skirts, tufts, hair); an optional speed-up. |
| `wardrobe.py` | done | An investigator from a short description: build, face, hair, hat, glasses, garments and patterns, sleeves, legs, skirts, shoes, accessories, on the shared rig and atlas. |
| `hats.py` | done | Investigators' hats, fitted to the skull: patrol, trucker, backwards cap, beanie, campaign hat, helmet (used by `wardrobe.py`). |
| `make_roster.py` | done | Thirty more investigators described for `wardrobe.py` (`--who vance,...`); `tactical` movement for law enforcement and the military. |
| `make_coffin.py` | done | The Strigoi's coffin, a textured static prop: `public/models/props/coffin.glb`. |
| `make_diner.py` | done | The Shuttered diner, a premade building (2 × 3 spaces, 15,000 triangles): plain meshes from Python, no textures; ambient occlusion, false steel reflections, rust and lamplight baked into `Col`. Prints its triangles part by part. Then pack it: `node meshopt_glb.mjs --building ../../public/models/props/diner.glb`. |
| `make_gas_station.py` | done | The EVERGREEN gas station, a premade building (2 × 3 spaces, 15,000 triangles), made and packed like the diner (`props/gas-station.glb`). |
| `set_kit.py`, `set_furniture.py` | done | What the sets below are built with: boxes, lathes, tubes, siding, windows, doors, cars, plants, lettering; furniture; baked shade, grime and lamplight; `@building` (a file of its own) and `@piece` (one of a pack). `run()` builds, packs with `meshopt_glb.mjs` and writes `public/models/manifest.json`. |
| `make_set_town.py`, `make_set_country.py`, `make_set_coast.py` | done | The other premade buildings and landmarks. |
| `make_set_nature.py`, `make_set_street.py`, `make_set_litter.py`, `make_set_moving.py` | done | Outdoor spaces, walkable and blocked; street furniture; rubbish and wreckage; what swings or turns on a landmark. |
| `make_set_home.py`, `make_set_halls.py`, `make_set_shops.py` | done | The furniture of every building's rooms. |
| `make_set_fills.py` | done | The landmarks painted space by space (motel, trailers, junkyard, clear-cut, log deck, quarantine, sea stacks, dock), and the Old Clocktower. |
| `make_set_base.py` | done | The Home Base's bays: a shell, a ruin, and a piece for each level of each station. |

To change a piece: edit it, run `python make_set_<x>.py <pack>`, and look at it at `/tools/piece-sheet/?pack=<pack>` (dev
server), or a whole landmark at `/tools/landmark-sheet/?sub=<sub>&view=20,35,40` (`&level=3` for a Home Base bay). A
piece named after a code-built prop (`src/render/props.js`) takes its place, so it keeps its footprint.
| `building_kit.py` | shared | What the premade buildings are made with: the mesh builder, palette, lettering and neon, crows, bin bags, crates and tyres, the baked light and dirt, and the export. A new building is its own parts, a `shadow_mesh`, a list of lamps and a `kit.cli` call. |
| `make_malformed_werewolf.py` | done | The Malformed Werewolf (the tutorial's monster) on a reshaped `digitigrade` rig: lopsided, mangy, a swollen left arm, a withered right one, a human right leg. Saves `models/malformed-werewolf.blend`, exports `public/models/monsters/malformed-werewolf.glb`. |
| `make_malformed_anims.py` | done | Its ten clips: a limping Walk, a three-beat lope, a backhand Attack_Close, Leap (the window jump, in place), Death on its side, and its card abilities. Every frame grounded (`make_beast_anims.ground_body`: the hips raised wherever the body went under; it had gone 2-6 cm into the road, 21 cm lying dead). |
| `make_altar_hero.py` | done | The ??? room's altar, close-up (cutscene-only): rough stone block, cracked capstone, glowing glyphs (`glyph_glow`), standing stones, candles. `public/models/props/altar-hero.glb`. |
| `make_hand_props.py` | done | The revolver and the flashlight that hang on the hand sockets (`--only revolver|flashlight`): `public/models/props/<name>.glb`. Barrel / beam along +Z, origin at the grip. |
| `make_skill_anims.py` | Phases 0-5 done | The shared skill-clip library (docs/SKILL_ANIMATIONS.md): a bare investigator rig with the skill clips (57: see that doc's progress notes; `--only` a comma list), each a list of (seconds, pose) keys eased in between; `reach()` solves an arm to put the hand socket at a point. Writes `events`, `plan`, `library` on `rig`: `public/models/investigators/skill-clips.glb`. Compress with `meshopt_glb.mjs`. |
| `make_hand_kit.py` | Phases 0-5 done | The hand-prop kit: one node per family (46, from `revolver` and `bat` to `cutters` and `torch`), origin at the grip, in the socket's axes, untextured vertex colours that the game tints per card: `public/models/props/hand-kit.glb`. Keep `KIT_FAMILIES` in src/render/handProps.js in step (a test checks). |
| `make_event_anims.py`, `make_event_props.py` | The seven Mindsets | The event scenes (docs/EVENT_SCENES.md): reactions and Mindset stances (`investigators/event-clips.glb`, on `make_skill_anims.py`'s rig), and their props (`props/event-props.glb`) |
| `make_cursed_props.py` | The Cursed Objects | Their stands and the objects (`props/cursed-props.glb`); the clips are in `make_event_anims.py` |
| `make_event_anims_2.py`, `make_hazard_props.py` | The Hazards | The second event-clip file (`investigators/event-clips-2.glb`; the first is full), and what the Hazards leave on the board (`props/hazard-props.glb`; the hole itself is `src/render/pit.js`) |
| `make_opportunity_props.py` | The Opportunities | The Hiding Spots and their covers, and what the other three need (`props/opportunity-props.glb`); their clips are in `make_event_anims_2.py` |
| `make_truck.py` | The Opportunities | The Decrepit Truck, its doors, bonnet and wheels apart (`props/truck.glb`; hinges in `src/play/truck.js`) |
| `make_signature_props.py` | Phase 5 done | The legendaries' and one-off cards' own hand props (15: `sword`, `lance`, `chainsaw`, `bow`...), same axes as the kit: `public/models/props/signature-props.glb`. Keep `SIGNATURE_PARTS` in src/render/handProps.js in step (a test checks). Compress with `meshopt_glb.mjs`. |
| `make_glass_burst.py` | done | A window pane broken outward: 30 shard objects (each with its origin at its centre) and the frame's remnant. `public/models/props/glass-burst.glb`. |
| `meshopt_glb.mjs` | done | Meshopt-compresses exported .glb files in place, as Blender's own exporter does when its MeshOptimizer library is there (the Linux `bpy` wheel lacks it), and drops animation channels that never leave the rest pose (`--keep-static` keeps them). |
| `../prop_clip_check.mjs` | done | Clipping check, no browser: poses every (skill clip, hand prop) pair the cards use on one investigator (`node tools/prop_clip_check.mjs <who> [min cm] [filter]`) and lists where the prop goes into the body: depth, moment, body bone, where along the prop, and a per-moment profile. The holding hand and the grip itself are left out. Run it after changing a clip or a prop. |
| `../sink_check.mjs` | done | Figures through the ground: every clip an investigator plays (its own and the library's), at 30 moments, against where its soles rest (`node tools/sink_check.mjs <who|all|monsters|monster:<id>> [min cm]`): how deep, when, which bone. (A floating monster, a ghost, rests above the ground: its rows read high.) |
| `render_figure.py` | done | Review PNGs of a figure: front, side, three-quarter, the board camera's 45° view, and clip poses (`Walk:passing`, `Melee_Swing:hit`, `Death:last`). Cycles, mid-grey, three suns, flat colours. |

## Check a model

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background "<your models folder>\investigator\investigator.blend" --python "<repo>\tools\blender\check_model.py"
```

Options after `--`: `--collection <name>` (if the file has more than one top collection) · `--kind
investigator|monster|prop` (normally worked out: `investigator` by name, an armature means monster,
otherwise prop) · `--footprint <spaces>` (props) · `--no-export` (skip the size measurement).
Inside Blender: `import check_model; check_model.check("werewolf")`.

What it checks:
- **Figures:** `rig`/`body`/`shadow` and nothing else; 24 fps, metres, transforms applied; bone count,
  names, the full investigator skeleton, sockets present with Deform on and never weighted; `_L` on +X,
  facing −Y (bipeds and quadrupeds); body triangles, origin at the feet, centring, investigator height;
  material count, transparency, the `Col` colour attribute, shape keys, subdivision; the shadow stand-in
  (≤ 500, skinned, required on any figure over 2,500); one colour texture ≤ 512 px with one UV map; ≤ 4 influences, unweighted and unnormalised
  vertices; required clips, clip lengths, Fake User, one rig slot, `root` unanimated, loops closing, Walk
  and Run in place; `stride`, `stride_run`, `events` and hit times; the exported .glb size.
- **Props and buildings:** one mesh plus optional `shadow`, transforms, origin at the base centre,
  triangles per space, materials and colours, shadow ≤ half, .glb ≤ ~150 KB. Facing +X is left to you.

Tested 2026-11-29: the six `make_rig.py` rigs pass. A copy of the investigator broken 12 ways on purpose (socket Deform off, a dotted bone
name, 5 influences, a weighted socket, a second material, a stray colour layer, shape keys, scale 2, no
Walk, `root` keyed, a hit time past the clip's end) failed 13 rules and warned on 4, catching every one.
A sample bench prop passed its prop rules and correctly failed on a transform left unapplied.

## Make a rig

The investigator (with a blocky placeholder body, exported):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_rig.py" -- --plan investigator --name investigator --placeholder --blend "<your models folder>\investigator\investigator.blend" --glb "<your models folder>\investigator\investigator.glb" --export
```

A monster: change the plan, name and size, and list its card abilities (spaces become `_`):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_rig.py" -- --plan biped --name werewolf --height 2.2 --clips "Swoop,Death Gaze" --blend "<your models folder>\werewolf\werewolf.blend" --glb "<your models folder>\werewolf\werewolf.glb"
```

Options: `--plan` (investigator, biped, digitigrade, quadruped, floater, many_legged, rigid) · `--name` · `--height` metres · `--clips`
· `--no-tail` (biped) · `--placeholder` · `--blend` · `--glb` · `--export`.

What you get in the .blend:
- collection `<name>` with `rig` (and `body`, `shadow` with `--placeholder`);
- bone collections `DEF`, `SOCKETS` (yellow), `CTRL` (red: `ik_foot_*`/`ik_hand_*` targets, `pole_*` knees);
- one Action per clip, Fake User on, rest pose on the first and last frame, frame range set, loops cyclic;
- `stride`, `stride_run`, `events` on `rig`: **starting values**, adjust once the clips are animated;
- with `--glb`, a Collection Exporter: Collection Properties → Exporters → Export.

Tested 2026-11-29 on Blender 5.3.0:

| Plan | Example | Exported bones | Controls | Clips | .glb (placeholder) |
|---|---|---|---|---|---|
| investigator | investigator | 25 (3 sockets) | 4 | 15 | 154 KB |
| biped | werewolf, 2.2 m | 30 (4 sockets) | 4 | 9 | 129 KB |
| quadruped | barghest, 1.1 m | 24 (2 sockets) | 8 | 7 | 94 KB |
| floater | banshee | 29 (2 sockets) | 0 | 8 | 119 KB |
| many_legged | ushi-oni | 29 (2 sockets) | 12 | 8 | 131 KB |
| rigid | poltergeist | 11 (2 sockets) | 0 | 8 | 43 KB |

Every export kept the controls out and the sockets in, and the rest pose held under the IK (error ≤ 0.0001 m).
All six pass `check_model.py` (the floater and the poltergeist get one WARN: facing can't be checked without
legs). The rig carries a `plan` custom property so `check_model.py` knows which rules apply.

To add to a file that's already open in Blender instead:

```python
import sys; sys.path.append(r"<repo>\tools\blender")
import make_rig
rig = make_rig.build("biped", name="werewolf", height=2.2, clips=["Swoop"])
make_rig.report(rig)
```

## Test animations for the placeholder

Builds the placeholder investigator, keys test motion into all 15 clips and exports it (this is how
`tests/fixtures/placeholder-investigator.glb` and `public/models/placeholder-investigator.glb` were made):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_test_anims.py" -- --plan investigator --name investigator --placeholder --blend "<your models folder>\investigator\placeholder.blend" --glb "<repo>\tests\fixtures\placeholder-investigator.glb"
```

On a rig you already saved: `blender --background <file>.blend --python make_test_anims.py -- --blend <out>.blend --glb <out>.glb`.
Options: `--plan investigator|biped` (build a fresh rig first; also `--name`, `--height`, `--clips`, `--placeholder`)
· `--blend` · `--glb` (exported with `gltf_settings.export_figure()`). Inside Blender: `make_test_anims.animate(rig)`.

What the clips do: Idle breathes, shifts weight and looks around; Walk (±25° thighs, 2 cm bob) and Run (±40°,
10° lean, arm pump) step in place; the investigator holds the flashlight forward in the left hand in Idle, Walk and
Run; each attack's strike pose lands on its `hit` time; Hit snaps back; Death buckles and falls backwards flat
(hips down 0.75 m, −90° on X), arms splayed. Biped monsters also sway the tail and jaw, and a card ability gets a
generic lunge forward. Hip moves scale with the rig's height.

Tested 2026-11-29 on Blender 5.3.0: the investigator passes `check_model.py` (82 pass, 0 warn, 0 fail), .glb 250 KB;
a 2.2 m biped werewolf with a `Swoop` ability passes too (66 pass).

## Run the export verification

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\verify_export.py"
```

Last run: 2026-11-29, Blender 5.3.0: 18/18 passed, sample figure 12 KB.

## Use the export settings inside Blender

```python
import sys; sys.path.append(r"<repo>\tools\blender")
import gltf_settings
gltf_settings.export_figure(r"C:\path\to\public\models\investigator.glb")   # with rig, body, shadow selected
# or, once per .blend:
gltf_settings.add_collection_exporter(bpy.data.collections["investigator"], r"C:\path\to\investigator.glb")
```

## The grunge investigator

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_grunge.py"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background "<repo>\tools\blender\models\investigator_grunge.blend" --python "<repo>\tools\blender\check_model.py" -- --kind investigator
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background "<repo>\tools\blender\models\investigator_grunge.blend" --python "<repo>\tools\blender\render_figure.py" -- --out "<repo>\tools\blender\renders\grunge"
```

The .blend's Collection Exporter points at `//../../../public/models/investigators/grunge.glb` (relative to the
.blend), so Export works from any checkout. Tested 2026-11-29 on Blender 5.3.0 (the Linux `bpy` 5.3.0 module):
2,096 triangles, 304 KB, `check_model.py` 80 pass, 0 warn, 0 fail; loads with `src/render/characters.js`.

## Investigators 2–4

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_investigators.py" -- --who dylan,monica,susan
```

Tested 2026-11-29 on Blender 5.3.0 (`bpy` module): Dylan 1,996 triangles / 299 KB, Monica 2,096 / 302 KB,
Susan 1,872 / 294 KB; each `check_model.py` 80 pass, 0 warn, 0 fail, and each loads with `src/render/characters.js`.
Renders: `renders/dylan/`, `renders/monica/`, `renders/susan/`.

## The Werewolf

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_werewolf.py"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background "<repo>\tools\blender\models\werewolf.blend" --python "<repo>\tools\blender\render_figure.py" -- --out "<repo>\tools\blender\renders\werewolf" --pose Walk:passing --pose Run:passing --pose Attack_Close:hit --pose Vicious_Pursuit:hit --pose Terrifying_Howl:hit --pose Lick_Wounds:hit --pose Death:last
```

Tested 2026-11-29 on Blender 5.3.0 (`bpy` module): 1,756 triangles + a 276-triangle shadow, 334 KB,
`check_model.py` 67 pass, 0 warn, 0 fail; loads with `src/render/characters.js` (eyes get the glow material,
the shadow casts unseen). After the `digitigrade` plan was added, the investigator and biped rigs still build
the same and `verify_export.py` still passes 18/18. `render_figure.py` now falls back to `Attack_Close` for
monsters (no `Melee_Swing`) and skips clips a figure doesn't have.

## The Barghest

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_barghest.py"
```

Tested 2026-11-29 on Blender 5.3.0 (`bpy` module): 1,752 triangles + a 252-triangle shadow, 261 KB,
`check_model.py` 64 pass, 0 warn, 0 fail; loads with `src/render/characters.js`. `make_beast_anims.py` now has
`key_clips()`, the keying loop both beast scripts share; the Werewolf rebuilds byte-for-byte the same.

## Textured figures (2026-11-30)

All six figures were rebuilt for the raised budgets (investigators ≤ 5,000 triangles, ≤ 450 KB; monsters
≤ 6,000, ≤ 600 KB; one colour texture ≤ 512 px each):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_investigators.py"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_werewolf.py"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_barghest.py"
```

| Figure | Triangles | Shadow | .glb | `check_model.py` |
|---|---|---|---|---|
| Mikey | 4,550 | 252 | 434 KB | 84 pass, 0 warn, 0 fail |
| Dylan | 4,382 | 252 | 413 KB | 84 pass, 0 warn, 0 fail |
| Monica | 4,704 | 252 | 427 KB | 84 pass, 0 warn, 0 fail |
| Susan | 4,517 | 252 | 427 KB | 84 pass, 0 warn, 0 fail |
| Werewolf | 5,876 | 276 | 546 KB | 69 pass, 0 warn, 0 fail |
| Barghest | 5,976 | 252 | 467 KB | 66 pass, 0 warn, 0 fail |

Each takes a few seconds to build. All six load through `src/render/characters.js` in Chromium, the texture on
the game's textured Lambert material (Node can't decode the WebP: there's no `Image` there, so the textured
models can't be loaded in the `node --test` suite). Flat-shaded, a triangle with UVs costs ~80 bytes in the
.glb, so the investigators' 450 KB binds before their 5,000 triangles.

## Movement styles (2026-12-01)

The investigators' clips come in three styles (`make_test_anims.py`): `male` (Mikey, Dylan), `female` (Monica,
Susan) and `tactical` (police or soldier characters, either sex). To give a character another style, change its
entry in `FIGURES` in `make_investigators.py`; to try one without touching the shipped files:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_investigators.py" -- --who dylan --style tactical --out "<some folder>"
```

Tested 2026-12-01 on Blender 5.3.0 (`bpy` module): all four shipped investigators rebuilt with their styles,
`check_model.py` 84 pass, 0 warn, 0 fail each (loops close, Walk/Run in place), 415–437 KB. Comparison
strips (Run and Walk from the side and front on a fixed camera, so bounce and sway show, plus Idle, attacks
and Death): `renders/anim_styles/`.

## The rest of the monster roster (2026-12-01)

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_monsters.py"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_coffin.py"
```

`--who hellhounds,skinwalker,...` builds some. Each takes a few seconds. Tested 2026-12-01 on Blender 5.3.0 (`bpy`
module): all eleven pass `check_model.py` with no FAIL (the floater, rigid and pod figures keep the one WARN that
facing can't be checked without legs), 1,084–4,032 triangles, 200–424 KB; the coffin passes as a prop (149
triangles, 23 KB). All load through `src/render/characters.js` in Chromium (texture on the lit material, glow
on the glow material, no clip treated as still). `make_rig.py` gained a `pod` plan (root and sockets only).
Renders: `renders/<monster>/`, the line-up as the game draws them in `renders/roster/`.

## Resculpting the monsters (2026-12-22)

```
python sculpt_monsters.py -- --who redcap                      (the bpy module; or blender --background --python ...)
node tools/blender/meshopt_glb.mjs public/models/monsters/redcap.glb
```

- One body is a function `redcap(w)`: `w.part(...)` holds blended shapes (`ell`, `cap`, `chain`; `op="sub"` carves), each
  tied to its bones; `w.g` takes plain geometry (claws, teeth, cloth, props); `w.mats` names the materials; `w.paint` adds
  marks in 3D (blood, scars, runes). A material or `paint` that returns a third value glows: that much is left unshaded.
- `share` splits the triangles between the parts, `focus` keeps them for faces and hands, and `w.dens` gives a spot more texture.
- Rigs and clips are still `make_monsters.py`, `make_werewolf.py`, `make_barghest.py` and `make_malformed_werewolf.py`'s.
  **Running those rebuilds the old bodies over the new files**: use `sculpt_monsters.py`.
- `SCULPT_DRAFT=1` bakes roughly (quick looks); `SCULPT_OUT=<folder>` leaves the shipped files alone. A figure takes about a
  minute on one core. `pip install numba` is optional and makes it several times faster; without it plain numpy is used.
- `meshopt_glb.mjs` now packs vertex colours too (losslessly): about 135 KB less a monster, spent on the texture (WebP
  quality 93, was 75). `check_model.py` weighs an unpacked export where Blender lacks its compressor: weigh the packed file.

## The investigator roster (2026-12-01)

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python "<repo>\tools\blender\make_roster.py" -- --who vance,rostova
```

Without `--who` it builds all thirty (a few seconds each). Tested 2026-12-01 on Blender 5.3.0 (`bpy` module): all
pass `check_model.py` with no FAIL (three WARN for height with a tall hat), 3,838–4,500 triangles, 402–443 KB.
Review sheets: `renders/<id>/sheet.png`; line-ups: `renders/roster/investigators_*.png`.

## The tutorial's assets, built on Linux (2026-12-19)

docs/BLENDER_ASSETS.md P1: the Malformed Werewolf, the ten cutscene clips for the investigators (Mikey, Dylan,
Monica and Susan re-exported), the close-up altar, the revolver and flashlight, the glass burst. Built with the
`bpy` module from PyPI (`pip install bpy==5.3.1`, Python 3.13), which runs these scripts as they are:

```bash
python make_malformed_werewolf.py
```

```bash
python make_investigators.py -- --who mikey,dylan,monica,susan
```

```bash
python make_altar_hero.py && python make_hand_props.py && python make_glass_burst.py
python make_skill_anims.py && python make_hand_kit.py
```

That wheel ships without Blender's MeshOptimizer library, so its exports come out uncompressed (about twice the
size). Compress them afterwards, from the repository root:

```bash
node tools/blender/meshopt_glb.mjs public/models/monsters/malformed-werewolf.glb
```

It uses the same filters and bit depths as Blender's exporter (a Werewolf rebuilt this way came within 0.1% of the
shipped file) and leaves out channels that sit at rest in every clip (on an investigator with 25 clips, 1,375 of
them: 587 KB down to 391 KB). Played back in three.js against the raw export, every bone of every clip lands
within 10 mm (the 8-bit rotations, as in Blender's own). A file Blender on Windows already compressed is left
alone. Results: the Malformed Werewolf 4,487 triangles, 353 KB, 70 pass; each starter 110 pass, 371-391 KB; the
props as their scripts print (check_model.py flags only what their spec allows: the altar's size, the hand props'
grip origin, the glass's separate shards).
