# Character rigs: animated investigators and monsters (draft, Blender 5.3)

Guiderails for building investigator and monster models in **Blender 5.3** that the game can animate:
walking, attacking, getting hit, dying. The town's props stay static and cheap (docs/ASSET_BUDGET.md); the
figures get more, because they are what the players watch. What changed from the Blender 4.x draft, and
why: `docs/BLENDER_5.3_CHANGES.md`.

The idea in one line: **one skinned mesh on one armature per figure, a fixed set of named animation clips
(one Action each), exported as a .glb with `tools/blender/gltf_settings.py` that the game plays with three.js's
AnimationMixer**, falling back to today's code-built figures for anything not made yet.

## 1. The contract between Blender and the game

The game only relies on what's in this section. Everything else (how you model, which add-ons you use, IK
controls) is free, as long as the export comes out the same. `tools/blender/verify_export.py` builds a tiny
figure to this contract and checks the exported file; it passes on Blender 5.3.0.

### File and naming
- One file per figure: each investigator character in `public/models/investigators/` (`grunge.glb` is
  Mikey), each monster in `public/models/monsters/<id>.glb` with the card id (`werewolf.glb`,
  `ushi-oni.glb`, `white-lady.glb`). Every investigator shares one skeleton and one set of clips.
- `public/models/manifest.json` says which exist and who each player is:
  ```json
  {
    "investigators": { "mikey": { "name": "Mikey", "file": "investigators/grunge.glb" } },
    "seats": ["mikey", null, null, null],
    "monsters": { "werewolf": "monsters/werewolf.glb" }
  }
  ```
  `seats` lists P1, P2...: a character id, or `null` for the code-built figure (as is any seat past the end of
  the list, or whose model is missing or doesn't move yet). Only characters given a seat are loaded. (The older
  `"investigator": "file.glb"` form still works: every seat gets that one model.)
- One `.blend` per figure, with the same name, in a collection named after the figure (`investigator`,
  `werewolf`) that holds exactly what ships: the armature object `rig`, the skinned mesh `body`, and
  optionally a low mesh `shadow` (see Budget). Controls, reference images and lights live outside it.
- **Bone names: lowercase, `_L` / `_R` suffixes** (`upperarm_L`, `thigh_R`). Blender mirrors poses and
  symmetrizes with these, and they arrive in three.js as written (three.js strips dots, so `upperarm.L` would
  arrive as `upperarmL`).

### Bone collections
Blender's bone collections sort the armature so it's clear what ships:

| Collection | Holds | Deform | Exported |
|---|---|---|---|
| `DEF` | the skeleton below | on | yes |
| `SOCKETS` | the `socket_*` bones | **on, with no vertex group** | yes |
| `CTRL` | IK targets, poles, anything you animate with | off | no |

The export keeps **deforming bones only**. A bone with Deform off never reaches the game, which is why
sockets keep Deform on: with no vertex group of their name they move nothing, but they're exported.
(The 4.x draft made sockets non-deforming; the exporter would have dropped them.)

### Scale, origin, facing
- **Metres, real size** (Scene → Units: Metric, Unit Scale 1.0). Investigator ~1.75 m. Monsters as their
  cards describe them (Wendigo ~3 m, Redcap knee-high, ~0.6 m). The game converts with `m()` (1 space = 7 m).
- **Origin at the feet, centred**, on the ground plane. The armature, the mesh and the origin all at
  (0, 0, 0), every transform applied (Ctrl+A → All Transforms: scale 1, rotation 0).
- **Facing Blender's −Y** (looking at you in Front view, numpad 1). Exported +Y up, that arrives facing +Z,
  which is how the game's figures face now. (Props and buildings face +X: ASSET_BUDGET.md, rule 7.)
- Floating monsters (Banshee, White Lady): origin still at ground level under them. The hover is animated, so
  the game's ground rules (rooftops, the Perch lift) keep working.

### Rest pose
- Humanoids in an **A-pose** (arms ~45° down): shoulders deform better than in a T-pose.
- The rest pose isn't a clip. The export resets every bone to rest between clips, so a bone a clip doesn't
  key sits at rest in that clip; key every deforming bone a clip should move.

### Clips (Actions)
**One Action per clip, named exactly as the clip** (case-sensitive); each becomes one glTF animation with
that name. Blender 5.3 Actions are layered and slotted: give each clip Action **one slot, for `rig`**
(assigning it to the rig in the Action Editor does this), and don't animate `body` or `shadow` in it. Tick
**Fake User** (the shield in the Action Editor) on every clip, or Blender drops unassigned ones on save.
The export writes every Action bound to the rig and starts each one at 0 s.

**Required** clips must exist; **optional** ones fall back as listed.

| Clip | Length | Loops | Notes | Falls back to |
|---|---|---|---|---|
| `Idle` | 2–4 s | yes | Breathing, a weight shift. Monsters: their menace (the Werewolf's hunch, the Banshee's drift). | — (required) |
| `Walk` | 1 cycle (2 steps) | yes | **In place**: no forward motion in the clip (see stride). | — (required) |
| `Run` | 1 cycle | yes | In place. Used for long moves and fast-forward. | `Walk`, faster |
| `Hit` | 0.3–0.5 s | no | A flinch. Plays over whatever is running. | the code flinch |
| `Death` | 0.8–1.5 s | no, holds the last frame | Ends lying on the ground, inside the figure's footprint. | fade out |
| `Attack_Close` | 0.5–0.9 s | no | Anticipation, strike, recover. Has a `hit` time (below). | the code lunge |
| `Attack_Ranged` | 0.5–0.9 s | no | Raise, fire (the `hit` time), recover. | `Attack_Close` |

Looping clips: the last key equals the first (copy the first frame's pose to the end). The export samples
every frame, so a Cycles F-curve modifier is fine too.

**Investigators only** (by the skill being used; the game picks from the skill's range and kind):

| Clip | Used for |
|---|---|
| `Melee_Swing` | close skills: bats, axes, chains, shovels |
| `Melee_Stab` | close skills: knives, daggers, stakes, the Cosor |
| `Shoot_Pistol` | revolvers, the flare gun (one hand) |
| `Shoot_Long` | rifles, shotguns, the crossbow (two hands, shouldered) |
| `Reload` | a firearm's Reload skill |
| `Throw` | thrown skills (holy water, salt) |
| `Cast` | spells and support skills (Rally, Illuminate, wards) |
| `Use` | self skills (drinking, bandaging, the Lantern) |

Missing ones fall back to `Attack_Close` / `Attack_Ranged`.

**Cutscene clips** (investigators, 2026-12-19; docs/BLENDER_ASSETS.md P1-B; built for every figure by
`make_rig.py` `CUTSCENE_CLIPS` and `make_test_anims.py`): `Drag_Pull` (loops; `stride_drag`), `Dragged` (loops),
`Startle_Turn`, `Aim_Pistol` (loops; holds the revolver), `Flashlight_Raise`, `Kneel_Check`, `Kneel_Rise`,
`Press_Button`, `Lie_Rest` (loops), `Stumble_Walk` (loops; `stride_stumble`). One-shots hold their last frame.
**Ground contact** (2026-12-20; `make_test_anims.py` `ground`, run on every clip of every figure and of the skill-clip
library): each frame the ankle tips the ball of the foot up to the ground, the toes bend up off it (only up: the kneel
had them curled under), and whatever is still below (a heel; on a figure with its mesh, the head, hair or hat of one
lying down) lifts the body. Before it, 49 of Mikey's 78 clips went 1 cm or more into the road (a kneel's toes 18 cm,
Death 14 cm, lunges 4-7 cm, the tactical walk 2 cm). `node tools/sink_check.mjs all` checks every clip on every
figure: what remains is the kneeling toes' mesh pressed 1.5-2.4 cm as it bends. The Malformed Werewolf's clips are
grounded the same way, by its whole mesh (`make_beast_anims.py` `ground_body`; `sink_check.mjs monster:malformed-werewolf`).
**Every other monster** (2026-12-22; `tools/blender/ground_clips.py`, run by `sculpt_kit.build` on each clip): hems, hair,
tails and chains that would go under bend up; then the body is lifted by what's left. The one exception is the
Barghest's `Shadow_Trap`, which sinks on purpose. `node tools/sink_check.mjs monsters` checks them all.
In cutscenes a figure stands on the surface drawn under it (`app/cutscene.js` `surfaceAt`): the asphalt and sidewalk
slabs (`render/street.js`) and landmark floors (`render/landmarks.js`) are kept out of picking, so they carry
`userData.ground`; before that the figures stood on the tiles a hand below the asphalt (7 cm into the road). `Drag_Pull` and `Stumble_Walk` are foot-planted (`make_test_anims.py` `PLANTED`, 2026-12-20): each frame the hips are
raised so the lower foot stands on the ground (the drag's crouch had sunk the feet 19 cm into the road). All 34
investigators have them: the 30 of `make_roster.py` were rebuilt on 2026-12-20 (15 clips to 25; same meshes and
textures, 354-394 KB).

**The shared skill-clip library** (2026-12-20; docs/SKILL_ANIMATIONS.md): the newer skill clips live in one file,
`public/models/investigators/skill-clips.glb` (manifest `"skillClips"`): a bare investigator rig (no mesh) built by
`tools/blender/make_skill_anims.py`, with `plan: "investigator"` and `library: "skill-clips"` on `rig`. Every
investigator figure loads it and binds its clips by bone name; a library clip replaces the figure's own of the same
name, and its `events` win. So a new skill clip is made once, not 36 times, and adds nothing to a figure's file. Each
new clip names a fallback among the clips above (`CLIP_FALLBACK` in src/render/characters.js) for a figure without
the library. So far: `Swing_2H`, `Stab_1H`, `Shoot_Pistol` (rebuilt), `Present`, `Hold_Up`, `Bandage`, the board
actions `Search_Low`, `Pick_Up` (Phase 1); `Swing_1H`, `Chop_Overhead`, `Shoot_Long`, `Throw` and `Reload` (rebuilt),
`Spray`, `Butt_Strike`, `Thrust_2H`, `Choke`, `Clamp`, `Sling`, `Shoot_Sky` (Phase 2); `Pray`, `Cast_Bolt`,
`Read_Aloud`, `Sprinkle`, `Ring_Bell`, `Shout`, `Drink`, `Brace`, `Veil_Up`, `Fidget`, `Pour_Circle`, `Set_Low`,
`Hammer_Nail`, `Wrap_Lock`, `Pry`, `Crank`, `Tug` (Phase 3); `Hand_Over`, `Duck`, `Shoulder_Barge`, `Reach_Up`, `Bow`,
`Tinker`, `Stare`, `Push`, `Beckon`, `Radio`, `Sacrifice` (Phase 4: board actions, synergies, the TOC); `Saw_Rip`,
`Harpoon_Reel`, `Draw_Bow`, `Poppet_Pin`, `Parry`, `Shoot_Hip`, `Lunge_Step` (Phase 5: signatures); `Lob`, `Raise_Lantern` (the polish pass: the lantern thrown underhand, held up hanging plumb). Props for them come from `public/models/props/hand-kit.glb` (one node per family,
origin at the grip, in the socket's axes) and, for the legendaries and one-offs, `public/models/props/signature-props.glb`, attached at `socket_hand_R` / `_L` while the clip plays.

**Monsters**: one clip per card ability that does something visible, named exactly as on the card
(`Swoop`, `Perch`, `Torment`, `Seize`, `Death_Gaze`; spaces become `_`). Missing ones fall back to
`Attack_Close` (attacks) or `Idle` (everything else). Area attacks should read at a distance: big, slow,
whole-body.

### Timing data (custom properties on `rig`)
glTF doesn't carry Blender's timeline markers, but the export writes custom properties as glTF `extras`.
Put these on the **armature object** `rig` (Object Properties → Custom Properties), not on the armature data:

- `stride` (number, metres): how far one `Walk` cycle would carry the figure. The game sets the clip's speed
  from how fast the pawn actually moves, so feet don't slide. Add `stride_run` for `Run`.
- `events` (a string holding JSON): when each clip lands its blow, in seconds from the clip's start. For
  example: `{"Attack_Close": {"hit": 0.35}, "Swoop": {"hit": 0.6}, "Shoot_Long": {"hit": 0.22}}`. The damage
  blob, the tracer and the target's flinch wait for `hit`. With no `hit`, the game uses 40% of the clip.
  Tip: put a timeline marker named `hit` while animating (markers can live in the Action: Action Editor →
  Marker → Show Pose Markers), read its frame, divide by 24.
  Two more events for skill clips: `release` (seconds: the hand lets go of its prop, which the game removes, as for
  a throw) and `light` (the light comes on, e.g. `Hold_Up`'s flashlight).

### Attachment points (sockets)
Extra bones in the `SOCKETS` collection that the game hangs things on: **Deform on, no vertex group**.

| Bone | What hangs there |
|---|---|
| `socket_hand_R` | the weapon in use: `props/revolver.glb` (2026-12-19) |
| `socket_hand_L` | the flashlight: `props/flashlight.glb` (its beam stays code-built) |
| `socket_head` | where the name tag and the carried-item badge sit (top of the head) |
| `socket_chest` (monsters) | where the health ring centres, and where hits land (blobs, tracers) |

Point each socket's Y axis (the bone's head-to-tail direction) out along what it holds: down the barrel,
out of the flashlight.

A hand prop is modelled with what it points along Blender **+Z** (glTF +Y) and its origin at the grip, and is
parented to the socket with no extra rotation. The back of the hand lies along (-0.707, 0, 0.707) in
`socket_hand_R`'s frame and (0.707, 0, 0.707) in `socket_hand_L`'s, i.e. Blender (-0.707, -0.707, 0) /
(0.707, -0.707, 0) in the prop: a gun's top goes there (`tools/blender/make_hand_props.py`). The hold clips aim the
socket itself ("f" poses in `make_test_anims.py` keep the socket exact and bend the wrist round it).

### What the game will do with the bones
The game layers a little on top of the clips, after the mixer runs each frame:
- turns the `head` (and `neck`) a little toward the camera's focus or the target;
- aims the flashlight arm (`upperarm_L`, `forearm_L`), as the code figures do now.

So keep those bones' names, and don't put essential motion only in them during `Idle` and `Walk`.

## 2. Skeletons

Reuse is the point: all four investigators share **one skeleton and one set of clips**; their looks differ by
mesh and vertex colours (or a palette texture). Monsters fall into a few body plans, and each plan's skeleton
starts from the same template so clips can be copied between them and adjusted.

### Investigator (humanoid, 25 exported bones: 22 deforming + 3 sockets)
(The 4.x draft said 23; the tree below has always been 25 counting the sockets, which are exported.)
```
root
└ hips
  ├ spine ─ chest ─ neck ─ head ─ socket_head
  │         ├ shoulder_L ─ upperarm_L ─ forearm_L ─ hand_L ─ socket_hand_L
  │         └ shoulder_R ─ upperarm_R ─ forearm_R ─ hand_R ─ socket_hand_R
  ├ thigh_L ─ shin_L ─ foot_L ─ toe_L
  └ thigh_R ─ shin_R ─ foot_R ─ toe_R
```
No finger bones in the files (the game gives investigators theirs as they load: `src/render/hands.js`): hands are mitts that close around a grip shape (it reads at board distance and keeps the
count down). `root` stays at the origin and is never animated (the game moves the figure).

### Monster body plans (each ≤ ~30 bones, sockets included)
| Plan | Monsters | Notes |
|---|---|---|
| Biped | Werewolf, Wendigo, Strigoi, Skinwalker, Redcap | The investigator template plus extras: a tail (Werewolf, 3 bones), antlers or a jaw bone, longer arms. |
| Biped on dog legs (`digitigrade`) | Werewolf | The biped's 30 bones and names, built hunched (spine curved forward, head thrust out, long arms hanging forward) on digitigrade legs: `thigh` to a forward knee, `shin` back to a raised hock, `foot` = the long rear foot, `toe` = the paw. `rig["plan"]` stays `biped`; `rig["legs"] = "digitigrade"`. Clips: `tools/blender/make_beast_anims.py`. |
| Quadruped | Barghest, Hellhounds | `hips` ─ spine chain ─ neck ─ head ─ jaw; four legs of 3–4 bones; tail. The Barghest's chain hangs off a 4-bone chain. Hellhounds: one hound model, the pack placed by the game.  The Barghest adds three `wisp_*` bones (on `root`) for its swirls of darkness; clips: `tools/blender/make_hound_anims.py`. |
| Floater | Banshee, White Lady | Spine and arms only; the skirt or shroud is 4–6 chains of 2–3 bones, so it trails and ripples. No legs. A `jaw` bone for the wail. |
| Many-legged | Ushi-Oni | `hips` (abdomen) ─ `chest` ─ `head` (ox) ─ `jaw`; six legs `leg1`–`leg3` × `_thigh`/`_shin`/`_foot` per side, knees up; `pincer_upper`/`pincer_lower` per side. No neck or spine chain: 29 bones with both sockets. |
| Rigid parts | Poltergeist | One bone per flying object (`chair`, `lamp`, `plate_1`…, `book_1`…, `frame`), parented to `root`; each object weighted 100% to its bone. Sockets float in the middle of the cloud. Origin on the ground under it, like a floater. |
| Pod (`pod`) | Adze | `root` and the two sockets only; the builder adds its own bones (three stacked `pod_*` bones that pulse by scale, eight `fly_*` bones). |
| No body | Shadow People, the Adze's cocoon | Stay code-built (silhouettes, swarms, a pulsing cocoon). |

### Controls: build them on the same armature, not with Rigify
Animate with whatever controls help (IK chains, foot roll, poles), added as **Deform-off bones in `CTRL`**
on the same armature, with the constraints on the `DEF` bones. The export bakes the result onto the
deforming bones and leaves the controls out.

**Rigify is bundled with 5.3 but doesn't fit this contract**: its generated deform bones are named
`DEF-upper_arm.L` and friends (a prefix, different names, dots), live on a separate generated armature, and
come with dozens of extra deform bones (twist bones, extra spine segments) that blow the 23-bone skeleton.
Using it would need a rename-and-retarget step for every clip. `tools/blender/make_rig.py` builds the
contract skeleton with simple controls instead: **leg IK** (an `ik_<foot>` target with the foot's shape,
and a `pole_<shin>` knee target, per leg; four legs on a quadruped), pole angles fitted so the rest pose
doesn't move. Arms stay FK (posed directly), since the game aims the flashlight arm itself.

**Pose Library** (bundled) is worth using: save the A-pose, the mitt grip and key attack poses as pose
assets, shared between the investigator and the biped monsters.

## 3. Mesh and skinning

- **One mesh, one material**, colours in a single **Color Attribute** `Col` (Face Corner, Byte Color, active),
  **or one colour texture of at most 512 × 512** on that material's Base Color (Image Texture node, one UV map;
  it ships as WebP). Vertex colours, if present too, multiply the texture. Use the texture for what geometry at
  this size can't hold: plaid and prints, faces and stubble, fur, worn and faded cloth. Paint at board scale:
  the figure is a few dozen pixels tall in play, larger only in close-ups. A second material only for something
  that glows (eyes, the White Lady's veil).
- **At most 4 bone influences per vertex**, weights normalised. The game's GPU skinning takes 4. In Weight
  Paint mode: Weights → **Limit Total** (Limit 4), then **Normalize All**. (The export would cap at 4 anyway,
  silently; doing it in Blender means what you see is what ships.)
- Extra edge loops at the joints (elbows, knees, shoulders, hips, the neck) so they bend without
  collapsing; flat elsewhere. No subdivision.
- No shape keys (morph targets) for now; a jaw is a bone. (The export has shape keys switched off.)
- Delete hidden faces (inside sleeves, under hair).
- The `shadow` mesh: a blocky stand-in, parented to `rig` with an Armature modifier and the same vertex-group
  names, so it moves with the body. Set it to Display As → Wire in the viewport to keep it out of the way.

## 4. Budget

The numbers in ASSET_BUDGET.md, with what animation adds:

| | Triangles | Bones | Shadow | File (.glb, with clips) |
|---|---|---|---|---|
| Investigator | ≤ 5,000 (raised 2026-11-30: ASSET_BUDGET.md) | 25 (22 + 3 sockets) | `shadow` mesh ≤ 500 (required over 2,500 triangles; below that the body may cast) | ≤ 450 KB |
| Monster | ≤ 6,000 | ≤ 30, sockets included | `shadow` mesh ≤ 500 (required over 2,500 triangles) | ≤ 600 KB |

Spend extra triangles on the **silhouette** (hair, coats and hoods, claws, manes, the hunch), which reads from
the board camera, and on the joints, so they bend cleanly. Monsters: leave faces and hands simple and paint them in
the texture. Investigators (since 2026-12-22): the face is modelled as well as painted, one of its own per person
("Faces" in §4), about 1,400 triangles of the 5,000 for the head and hair.

- **Clip size is predictable**: the export samples every bone every frame, whatever you keyed, so a clip
  costs about **13 KB per second at 25 bones** (measured, Blender 5.3; more bones, proportionally more).
  The investigator's 15 clips at template lengths total ~12 s, ~155 KB; the 450 KB budget allows the clips,
  a 5,000-triangle mesh and a 512 px WebP texture. Long `Idle`s are where it goes.

- Figures move, so their shadows are redrawn every frame they do: the stand-in keeps that cheap. The game
  hides `shadow` from the camera and makes only it cast.
- Up to 4 investigators and one monster (a pack of hounds counts as their total) are on the board at once.
- Clips at **24 fps** (Output → Frame Rate). The export samples every frame and drops duplicate keys; the
  game can resample further when it loads them.
- Triangle count: Viewport Overlays → Statistics, with `body` selected.

## 5. Export (Blender 5.3, glTF 2.0)

**Don't set these by hand.** `tools/blender/gltf_settings.py` holds them, verified against Blender 5.3's exporter:

- **One-off:** select `rig`, `body`, `shadow`, then in the Python console
  `import gltf_settings; gltf_settings.export_figure(r"...\public\models\investigator.glb")`.
- **Better: a Collection Exporter.** Blender 5.3 lets a collection remember its export: run
  `gltf_settings.add_collection_exporter(bpy.data.collections["investigator"], r"...\investigator.glb")`
  once, and from then on Collection Properties → Exporters → **Export** (or File → **Export All
  Collections**) re-exports with the right settings in one click. The `.blend` saves it.

What the settings do, for reference (names as in the 5.3 export dialog):

| Panel | Setting | Value |
|---|---|---|
| Format | glTF Binary (.glb) | — |
| Include | Selected Objects (or the collection) · **Custom Properties** on · Cameras, Lights off | |
| Transform | **+Y Up** | on |
| Data → Mesh | **Apply Modifiers** on · UVs off, **on for a textured figure** (`export_figure` sets it) · Normals on · Tangents off | |
| Data → Mesh → Vertex Color | **Use Vertex Color: Active** · Export All Vertex Colors off | |
| Data → Material | Export · Images: WebP | |
| Data → Shape Keys | off | |
| Data → Armature | **Export Deformation Bones Only** on · Add Leaf Bones off · Use Rest Position Armature on · Remove Armature Object off | |
| Data → Skinning | on · **Bone Influences 4** · Include All Bone Influences off | |
| Data → Compression | **Meshopt Compression** on, extension `EXT_meshopt_compression` · Draco off | |
| Animation | Mode **Actions** · Export all Armature Actions on · **Set All glTF Animation Starting at 0** on · Reset Pose Bones Between Actions on | |
| Animation → Sampling | **Always Sample Animations** on · Sampling Rate 1 · Interpolation fallback Linear | |
| Animation → Optimize | **Optimize Animation Size** on · Force Keeping Channels for Bones on | |

Compression: Meshopt (not Draco, which slows skinned-model loading on phones). The game's loader must call
`loader.setMeshoptDecoder(MeshoptDecoder)`; three.js 0.170 reads `EXT_meshopt_compression`, not the newer
`KHR_` variant, hence the extension choice.

## 6. Checking a model

1. **In Blender**: after export, `tools/blender/verify_export.py` proves the *settings* still work (run it after
   any Blender upgrade). For a real model, `tools/blender/check_model.py` reports triangles, bones, influences
   per vertex, materials, Deform flags on sockets, the clips against the required list (reading Actions
   through their slots: 5.x scripts can't use `action.fcurves`), `stride` and `events`, the size, and the
   facing and origin.
2. **In the game** (once the loader is in): a model viewer under Extras plays every clip on a grid, with the
   footprint of one space drawn under it, and a toggle for stride (the figure walks across the space; the
   feet shouldn't slide).
3. **On the reference phone**: the stress test with four investigators and the monster all walking (the
   shadow-redraw worst case). Log the result in ASSET_BUDGET.md.

## 7. How we'd build it (proposal)

1. **Game side first, with a stand-in.** — **done** (`src/render/characters.js`, hooked into
   `src/play/play.js`; tests in `tests/characters.test.js` with the placeholder investigator):
   - `public/models/manifest.json` lists what exists (`"investigator": "investigator.glb"`,
     `"monsters": { "werewolf": "monsters/werewolf.glb" }`). It ships empty, so nothing is requested and
     every figure stays code-built until a model is listed.
   - GLTFLoader with the MeshoptDecoder; one AnimationMixer per figure; models scaled metres → cells.
   - Clips: `Idle`, then `Walk` or `Run` (over 2.5 m/s, when there is one) at the speed the stride says;
     one-shots cross-fade in and back (0.15 s), with an `onHit` at the clip's `hit` time; `Death` holds.
     The fallbacks in the clip tables are built in.
   - Materials: the town's vertex-colour Lambert (terrain-lifted), a glow material for emissive parts;
     `shadow` casts but is never drawn; shadows are terrain-lifted too.
   - Investigators swap in when the model has loaded; the flashlight's lens and beam ride on
     `socket_hand_L`. A monster with a model uses it from its first appearance; its lunge still carries it
     toward the victim while `Attack_Close` plays. Damage plays `Hit` on the investigator.
   - **Done since:**
     - **Still clips count as missing** (`clipMoves`): a model whose Idle and Walk don't move isn't used,
       so a rig exported with placeholder clips keeps the code-built figure (which jogs) instead of
       freezing in its A-pose. `make(key, { keepStatic: true })` uses it anyway (tests).
     - **Skill clips**: each Equipment skill picks its clip from the card (`src/play/skillAnims.js`:
       long guns `Shoot_Long`, the revolver and flare gun `Shoot_Pistol`, blades and spikes `Melee_Stab`,
       other blows `Melee_Swing`, thrown `Throw`, self `Use`, support `Cast`, Reload `Reload`; a test checks
       all 44 cards). The investigator turns to the target, and the tracer, blob and flinch wait for the
       clip's `hit` time (no code lunge on top).
     - **Death**: a dying or dead investigator plays `Death` and stays lying where they fell, torch out, no
       name tag; revived (a Sacrifice, an undone blow), they stand again (`revive()`).
     - **Monster ability clips**: the rules announce each action (`monsterAct` event); its attack plays
       the card ability's clip (`Swoop`, `Death_Gaze`) when the model has it, else `Attack_Close`; a
       non-attack ability with a clip (`Perch`) plays when it acts.
     - **Flashlight arm and head aim**: the code figures' wandering torch aim is layered on `upperarm_L`
       and `head` after the mixer (only on bones the clip keys; restored each frame, so it never drifts).
     - **Smooth one-shots**: a figure playing an attack, Hit or Death keeps the game drawing at full rate.
     - **A character per player**: the manifest lists investigator characters by id (`mikey`) with a name
       and file, and `seats` says who each player is; a seat without one keeps the code-built figure.
   - **Not yet:** the name tag and health ring on their sockets; choosing characters in New game (the seats
     come from the manifest for now); showing the character's name instead of P1.

2. **Blender scripts** in `tools/blender/` (see `tools/blender/README.md`):
   - `gltf_settings.py` — **done**: the export settings, one-off export and Collection Exporter setup.
   - `verify_export.py` — **done**: builds a contract figure, exports it, checks the file (18/18 on 5.3.0).
   - `make_rig.py` — **done** for all six plans (investigator, biped, quadruped, floater, many_legged,
     rigid): the skeleton with the right names, bone collections, sockets (Deform on), leg IK in
     `CTRL`, the A-pose, clip Actions of the right names and lengths (Fake User, rest pose keyed, loops
     cyclic), starting `stride`/`events`, optionally a blocky placeholder `body` + `shadow` (the stand-in
     for step 1) and the Collection Exporter. Tested 2026-11-29: all four build and export to the contract.
   - `check_model.py` — **done**: the check in section 6, from the command line or inside Blender. Tested
     on the four template rigs (pass) and on a copy deliberately broken 12 ways (every one caught).
   - Later: package the three as a small Blender extension (a sidebar panel with Check and Export buttons).
3. **The investigator**: modelled and skinned, then the clips: Idle, Walk, Run, Hit, Death first; the weapon
   clips after.
4. **One monster per body plan** to prove each template (Werewolf, Barghest, Banshee), then the rest.

## Investigators

Models built on the shared investigator skeleton and clips (`make_rig.py` investigator plan). Each rig is built
at its figure's height (same bones, same clips, hip moves scaled); the meshes are modelled at 1.78 m and scaled. Each is a separate
.glb in `public/models/investigators/`; `public/models/manifest.json` names them and seats them: P1 Mikey,
P2 Dylan, P3 Monica, P4 Susan (tested in the game 2026-11-29).

| Date | Name | File | Triangles | .glb | Notes |
|---|---|---|---|---|---|
| 2026-11-30 | **Mikey** (`mikey`, P1): 90s grunge, late 20s, red flannel, long hair | `investigators/grunge.glb` | 4,550 + shadow 252 | 437 KB | 1.78 m. Textured (512 px): painted face with stubble, woven plaid, band-tee print, denim twill and fade. Sculpted head, 24-column torso, long hair (shell, back curtain, locks). Built by `tools/blender/make_investigators.py` (`make_grunge.py` still works); source `tools/blender/models/investigator_grunge.blend`; renders (incl. face close-ups) in `tools/blender/renders/grunge/`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-11-30 | **Dylan** (`dylan`, P2): preppy-urban (maroon university crewneck, white shirt collar, open quilted charcoal puffer, baggy jeans, curly taper) | `investigators/dylan.glb` | 4,382 + shadow 252 | 415 KB | 1.83 m. Painted face, varsity lettering, quilting, curls and fade, ears. Renders in `tools/blender/renders/dylan/`. 84 pass, 0 warn, 0 fail. |
| 2026-11-30 | **Monica** (`monica`, P3): 90s R&B fly girl (long-sleeve colour-block crop top, gold hoops and choker, sleek high ponytail, cargo pants, combat boots) | `investigators/monica.glb` | 4,704 + shadow 252 | 430 KB | 1.65 m. Painted face with lashes and brown lip liner, ears, cargo pocket, laced boots. Renders in `tools/blender/renders/monica/`. 84 pass, 0 warn, 0 fail. |
| 2026-11-30 | **Susan** (`susan`, P4): girl next door (big brown curls with a velvet headband, green cable-knit over a blouse collar, mom jeans, canvas sneakers) | `investigators/susan.glb` | 4,517 + shadow 252 | 433 KB | 1.67 m. Painted face with freckles and blush, ringlets, cable knit, rolled cuffs. Renders in `tools/blender/renders/susan/`. 84 pass, 0 warn, 0 fail. |

**Movement styles (2026-12-01).** Every investigator shares one skeleton and one set of clip *names*, but
the clips come in three styles, chosen per character (`FIGURES` in `tools/blender/make_investigators.py`,
stored on the rig as `anim_style`); the game plays them all the same way:

| Style | Who | Run and Walk | Idle and the rest |
|---|---|---|---|
| `male` | Mikey, Dylan and the other men | A small lean; weight shifting over the standing foot; the shoulders turning against the hips; arms swinging loose from the shoulder, a little away from the ribs. Walk 1.0 s, Run 0.625 s. | Square stance, chest up, slow breaths. |
| `female` | Monica, Susan and the other women | The same walk, not a caricature: upright, a slightly shorter and quicker step, feet nearer one line, a little more drop and turn in the hips; the head and shoulders steady. Walk 0.917 s, Run 0.583 s. | Weight onto one hip and back, shoulders answering. |
| `tactical` | police and soldiers, either sex | The combat walk: soft knees all the way through, the head level, the chest square, elbows clamped at low ready with the flashlight. Walk 0.917 s, Run 0.542 s. | Crouched at low ready, scanning left and right; attacks start from the crouch. |

**Walk and Run from the feet up (2026-12-23; `tools/blender/gait.py`).** The designer found the men's walk robotic and
the women's bobbing side to side. The skeleton wasn't the limit (it has every joint a walk needs); the clips were plain
sines on the joints. The pelvis turned the wrong way for the leading leg, the women's sway peaked as the foot landed and
threw the head 15 cm from side to side, the men's hips never shifted, and planted feet slid. Now each foot follows a
path (heel, flat, ball, toes left bent behind, swing) that rides the ground at exactly the figure's speed, the pelvis
moves over the feet, the legs are solved between them, and spine, collarbones, arms, hands and head answer. Timings
were fitted so the knee follows a normal walk's or jog's curve. Every number is in `gait.py` `STYLES`; after a change
run `tools/blender/regait.py` and `meshopt_glb.mjs`. `tests/gait.test.js` checks the planted feet, the turn of hips and
shoulders and the head's sway on every investigator. Still 25 bones, the same meshes and clip names.

**The monsters' Walk and Run (2026-12-23; `tools/blender/monster_gait.py`).** The same treatment for the 35 monsters that
walk on two legs or four. Each keeps its family's hunch, arms, jaw, tail and robes; the feet now land, ride the road at
the figure's speed and push off, the contact read from the skin of the foot itself; hips and shoulders turn the right
way; hooves and paws tip over through each step. `STYLE` holds what sets one apart (heavy golems, stiff dead things, the
Red Monarch's pike held clear of the road). Strides changed a little to what the legs reach; coaches keep theirs, cut
to their wheels. Left alone: floaters, flyers, the Ushi-Oni, the hopping Jiangshi, the limping Malformed Werewolf.
Rebuilding a monster applies it; `tests/gait.test.js` checks it.

The flashlight stays in the left hand in every style (it pumps a little in male and female runs, the hand
keeping the light ahead). `stride` and `stride_run` are what the planted feet are
carried by (scaled with the figure's height), so feet don't slide at any cadence. Comparison strips:
`tools/blender/renders/anim_styles/` (`gait_2026-12-23.png`: Walk and Run now; the rest show the first version).

**How they're textured (2026-11-30).** `tools/blender/texture_kit.py`: every lofted part unwraps into its own
rectangle of one 512 px atlas (rings down, columns across, the seam at the back or underneath; left and right
limbs share a rectangle), and the texture is painted in code with numpy (faces with eyes, brows, lips and
shading; plaid, denim, knit, quilting, hair strands, fur), so a rebuild paints the same texture and needs no
add-ons. Untextured bits (caps, claws, accessories) keep flat colours in the vertex colours, which multiply
the texture as the game does. **What binds is the file, not the triangles:** a flat-shaded triangle with UVs
costs ~80 bytes in the .glb, so the monsters reach 6,000 triangles at 470–550 KB. Investigators are smooth
shaded since 2026-12-22 (below), which shares vertices: 4,200–5,000 triangles in 290–330 KB.

**Faces (2026-12-22; `tools/blender/face_kit.py`, `faces.py`).** The designer asked for believable faces, distinct from
each other. Until then all 34 shared one flat-faceted head and differed only in paint. Now:
- **`face_kit.py`** sculpts a head from about forty "genes" (skull width, jaw, chin, brow, eye size, set and tilt, nose
  length, width, bridge and tip, lips, cheeks, age, expression): the mesh follows the features, the mouth, lids and
  jawline are in the shape, and the paint (skin, lids, irises, brows, lips, stubble or beard, age lines, freckles,
  scars, make-up) is placed in metres from the same numbers, so paint and shape always agree. Nearly half the atlas
  goes to the head, most of that to the eyes and front.
- **`faces.py`** gives each person their genes, marks and hairline. Change a face there and rebuild that person.
- Hair grows from a hairline (short, widow's peak, receding, sleek, pixie, bob ...) and covers the scalp, whose hidden
  faces are dropped. Hands have a palm, four fingers and a thumb. Clothes have soft folds, modelled and painted.
- **Smooth shading, investigators only**: edges sharper than 62° stay hard (`make_textured_mesh(smooth=True)`).
  Monsters and props keep the flat look.
| 2026-12-01 | Detective Marcus Vance | `investigators/vance.glb` | 4,258 | 252 | 419 KB | 1.81 m, `tactical` movement. Built by `tools/blender/make_roster.py --who vance` (wardrobe.py); source `tools/blender/models/investigator_vance.blend`; review sheet `tools/blender/renders/vance/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Officer Elena Rostova | `investigators/rostova.glb` | 4,232 | 252 | 414 KB | 1.70 m, `tactical` movement. Built by `tools/blender/make_roster.py --who rostova` (wardrobe.py); source `tools/blender/models/investigator_rostova.blend`; review sheet `tools/blender/renders/rostova/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Sergeant Major Arthur Miller | `investigators/miller.glb` | 4,046 | 252 | 427 KB | 1.80 m, `tactical` movement. Built by `tools/blender/make_roster.py --who miller` (wardrobe.py); source `tools/blender/models/investigator_miller.blend`; review sheet `tools/blender/renders/miller/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Special Agent David Chen | `investigators/chen.glb` | 4,064 | 252 | 405 KB | 1.75 m, `tactical` movement. Built by `tools/blender/make_roster.py --who chen` (wardrobe.py); source `tools/blender/models/investigator_chen.blend`; review sheet `tools/blender/renders/chen/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Corporal Tanya Jenkins | `investigators/tjenkins.glb` | 4,366 | 252 | 443 KB | 1.66 m, `tactical` movement. Built by `tools/blender/make_roster.py --who tjenkins` (wardrobe.py); source `tools/blender/models/investigator_tjenkins.blend`; review sheet `tools/blender/renders/tjenkins/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Deputy Carl Hawkins | `investigators/hawkins.glb` | 4,324 | 252 | 425 KB | 1.78 m, `tactical` movement. Built by `tools/blender/make_roster.py --who hawkins` (wardrobe.py); source `tools/blender/models/investigator_hawkins.blend`; review sheet `tools/blender/renders/hawkins/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | SWAT Operator Liam O'Connor | `investigators/oconnor.glb` | 4,046 | 252 | 415 KB | 1.86 m, `tactical` movement. Built by `tools/blender/make_roster.py --who oconnor` (wardrobe.py); source `tools/blender/models/investigator_oconnor.blend`; review sheet `tools/blender/renders/oconnor/sheet.png`. `check_model.py`: 83 pass, 1 warn, 0 fail (the warn: 1.94 m+ tall with the hat). |
| 2026-12-01 | Lieutenant Sarah Jenkins-Park | `investigators/jpark.glb` | 4,408 | 252 | 420 KB | 1.68 m, `tactical` movement. Built by `tools/blender/make_roster.py --who jpark` (wardrobe.py); source `tools/blender/models/investigator_jpark.blend`; review sheet `tools/blender/renders/jpark/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | State Trooper Ray Castellano | `investigators/castellano.glb` | 4,346 | 252 | 416 KB | 1.83 m, `tactical` movement. Built by `tools/blender/make_roster.py --who castellano` (wardrobe.py); source `tools/blender/models/investigator_castellano.blend`; review sheet `tools/blender/renders/castellano/sheet.png`. `check_model.py`: 83 pass, 1 warn, 0 fail (the warn: 1.94 m+ tall with the hat). |
| 2026-12-01 | Military Police Specialist Andre Washington | `investigators/washington.glb` | 3,838 | 252 | 413 KB | 1.84 m, `tactical` movement. Built by `tools/blender/make_roster.py --who washington` (wardrobe.py); source `tools/blender/models/investigator_washington.blend`; review sheet `tools/blender/renders/washington/sheet.png`. `check_model.py`: 83 pass, 1 warn, 0 fail (the warn: 1.94 m+ tall with the hat). |
| 2026-12-01 | Linda Henderson | `investigators/linda.glb` | 3,960 | 252 | 416 KB | 1.63 m, `female` movement. Built by `tools/blender/make_roster.py --who linda` (wardrobe.py); source `tools/blender/models/investigator_linda.blend`; review sheet `tools/blender/renders/linda/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Bob Kowalski | `investigators/kowalski.glb` | 3,996 | 252 | 414 KB | 1.78 m, `male` movement. Built by `tools/blender/make_roster.py --who kowalski` (wardrobe.py); source `tools/blender/models/investigator_kowalski.blend`; review sheet `tools/blender/renders/kowalski/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Dr. Aris Thorne | `investigators/thorne.glb` | 4,276 | 252 | 424 KB | 1.82 m, `male` movement. Built by `tools/blender/make_roster.py --who thorne` (wardrobe.py); source `tools/blender/models/investigator_thorne.blend`; review sheet `tools/blender/renders/thorne/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Brenda Morales | `investigators/bmorales.glb` | 4,084 | 252 | 412 KB | 1.62 m, `female` movement. Built by `tools/blender/make_roster.py --who bmorales` (wardrobe.py); source `tools/blender/models/investigator_bmorales.blend`; review sheet `tools/blender/renders/bmorales/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Ken Takahashi | `investigators/takahashi.glb` | 4,200 | 252 | 407 KB | 1.72 m, `male` movement. Built by `tools/blender/make_roster.py --who takahashi` (wardrobe.py); source `tools/blender/models/investigator_takahashi.blend`; review sheet `tools/blender/renders/takahashi/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Diane Sterling | `investigators/sterling.glb` | 3,912 | 252 | 403 KB | 1.70 m, `female` movement. Built by `tools/blender/make_roster.py --who sterling` (wardrobe.py); source `tools/blender/models/investigator_sterling.blend`; review sheet `tools/blender/renders/sterling/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Darnell Brooks | `investigators/brooks.glb` | 4,082 | 252 | 412 KB | 1.80 m, `male` movement. Built by `tools/blender/make_roster.py --who brooks` (wardrobe.py); source `tools/blender/models/investigator_brooks.blend`; review sheet `tools/blender/renders/brooks/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Patricia O'Malley | `investigators/omalley.glb` | 4,068 | 252 | 419 KB | 1.65 m, `female` movement. Built by `tools/blender/make_roster.py --who omalley` (wardrobe.py); source `tools/blender/models/investigator_omalley.blend`; review sheet `tools/blender/renders/omalley/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | George Pappas | `investigators/pappas.glb` | 4,120 | 252 | 435 KB | 1.76 m, `male` movement. Built by `tools/blender/make_roster.py --who pappas` (wardrobe.py); source `tools/blender/models/investigator_pappas.blend`; review sheet `tools/blender/renders/pappas/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Cynthia Wright | `investigators/wright.glb` | 4,144 | 252 | 410 KB | 1.70 m, `female` movement. Built by `tools/blender/make_roster.py --who wright` (wardrobe.py); source `tools/blender/models/investigator_wright.blend`; review sheet `tools/blender/renders/wright/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Tyler Zimmerman | `investigators/zimmerman.glb` | 4,130 | 252 | 419 KB | 1.80 m, `male` movement. Built by `tools/blender/make_roster.py --who zimmerman` (wardrobe.py); source `tools/blender/models/investigator_zimmerman.blend`; review sheet `tools/blender/renders/zimmerman/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Maya Lin | `investigators/maya.glb` | 4,342 | 252 | 417 KB | 1.62 m, `female` movement. Built by `tools/blender/make_roster.py --who maya` (wardrobe.py); source `tools/blender/models/investigator_maya.blend`; review sheet `tools/blender/renders/maya/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | DeShawn Carter | `investigators/carter.glb` | 4,096 | 252 | 409 KB | 1.83 m, `male` movement. Built by `tools/blender/make_roster.py --who carter` (wardrobe.py); source `tools/blender/models/investigator_carter.blend`; review sheet `tools/blender/renders/carter/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Chloe Beaumont | `investigators/beaumont.glb` | 4,290 | 252 | 437 KB | 1.65 m, `female` movement. Built by `tools/blender/make_roster.py --who beaumont` (wardrobe.py); source `tools/blender/models/investigator_beaumont.blend`; review sheet `tools/blender/renders/beaumont/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Javier Morales | `investigators/jmorales.glb` | 4,052 | 252 | 402 KB | 1.75 m, `male` movement. Built by `tools/blender/make_roster.py --who jmorales` (wardrobe.py); source `tools/blender/models/investigator_jmorales.blend`; review sheet `tools/blender/renders/jmorales/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Natasha Ivanova | `investigators/ivanova.glb` | 4,264 | 252 | 421 KB | 1.72 m, `female` movement. Built by `tools/blender/make_roster.py --who ivanova` (wardrobe.py); source `tools/blender/models/investigator_ivanova.blend`; review sheet `tools/blender/renders/ivanova/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Brandon Miller | `investigators/bmiller.glb` | 4,092 | 252 | 426 KB | 1.85 m, `male` movement. Built by `tools/blender/make_roster.py --who bmiller` (wardrobe.py); source `tools/blender/models/investigator_bmiller.blend`; review sheet `tools/blender/renders/bmiller/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Aaliyah Jenkins-Ross | `investigators/jross.glb` | 4,500 | 252 | 422 KB | 1.68 m, `female` movement. Built by `tools/blender/make_roster.py --who jross` (wardrobe.py); source `tools/blender/models/investigator_jross.blend`; review sheet `tools/blender/renders/jross/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Samira Patel | `investigators/patel.glb` | 4,394 | 252 | 442 KB | 1.63 m, `female` movement. Built by `tools/blender/make_roster.py --who patel` (wardrobe.py); source `tools/blender/models/investigator_patel.blend`; review sheet `tools/blender/renders/patel/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |
| 2026-12-01 | Trevor Novak | `investigators/novak.glb` | 3,938 | 252 | 416 KB | 1.80 m, `male` movement. Built by `tools/blender/make_roster.py --who novak` (wardrobe.py); source `tools/blender/models/investigator_novak.blend`; review sheet `tools/blender/renders/novak/sheet.png`. `check_model.py`: 84 pass, 0 warn, 0 fail. |

The roster (2026-12-01): thirty more investigators, each a short description in `tools/blender/make_roster.py`
built by `tools/blender/wardrobe.py` (body build, face shape and paint, hairstyle, hat, glasses, garments and
their patterns, sleeves, legs, skirts and coat tails, shoes, accessories) on the shared rig. Law enforcement
and the military move in the `tactical` style; everyone else in `male` or `female`. All are in the manifest's
`investigators` (none is given a seat, so the game doesn't load them yet), but none is in
`src/game/cards/characters.js` (they need stats). Line-ups: `tools/blender/renders/roster/investigators_*.png`.

2026-12-19: the four starters re-exported with the ten cutscene clips (above; 25 clips): Mikey 391 KB, Dylan
371 KB, Monica 385 KB, Susan 384 KB, `check_model.py` 110 pass, 0 warn, 0 fail each. Built on Linux with the `bpy`
module and compressed by `tools/blender/meshopt_glb.mjs`, which also drops animation channels that never leave the
rest pose (tools/blender/README.md). The roster follows on its next rebuild.

2026-12-22: **all 34 investigators rebuilt with new heads, hair, hands and cloth** (above). They replace the rows'
triangle counts and sizes: 4,210–5,000 triangles, shadow 252, 290–324 KB; same rig, clips, heights and clothes. `check_model.py`:
everything passes on all 34 but the size, which it measures before `meshopt_glb.mjs` (three warn that they stand over
1.9 m, in their hats). `sink_check.mjs` as before; `prop_clip_check.mjs` 9 of 106 pairs for Mikey and Monica (it now
confirms each hit against the nearest triangle). 60 fps on the phone (docs/ASSET_BUDGET.md). Line-ups, under the Characters screen's
lights: `tools/blender/renders/roster/investigators_faces.png`, `investigators_bodies.png`.

2026-12-22, later: **hats and curly hair redone.** `hats.py` fits every hat to the wearer's skull (patrol cap, trucker cap,
backwards cap, beanie, campaign hat, helmet) and paints it at 4x. Long curls are `locks` in `face_kit.hair_cap` (wave,
sway, depth, coil, tendrils): crests and furrows that swing and bulge together, painted to match. Eleven rebuilt (Linda,
Brenda, Susan, Tanya, Arthur, Liam, Ray, Andre, Darnell, Trevor, Maya): 4,362–4,990 triangles, up to 331 KB.

2026-12-22: **forty-five more investigators**: five looks for each stat (the archetypes; Marksmanship's five came last, fifty in all) and ten more
townspeople. Described in `tools/blender/archetypes.py`, faces in `archetype_faces.py`, built by `make_roster.py --who <id>`
on the same rig; new pieces in `gear.py` (straps and cords that follow the torso, cameras, headbands, goggles, ear defenders,
welding mask, respirator, spikes, tattoos) and `hats.py` (hard hat, fedora, top hat, flat cap, kufi, scrub cap, bandana).
4,482–4,998 triangles, shadow 252, under 330 KB. `check_model.py`: nothing fails but the size, measured before
`meshopt_glb.mjs`; five warn that they stand over 1.9 m. Held props cut in at 5 (Kim Nguyen) to 16 (coats and robes: Malone,
Agnes) of 106 pairs. The game rule (who gets one) is in `src/game/cards/survivors.js`: ARCHETYPES, ARCHETYPE_ODDS.
Line-ups: `tools/blender/renders/roster/archetypes_*.png`.

| Best stat | Looks |
| --- | --- |
| Arcane | Lilith Vesper (`vesper`), Morgana Crowe (`crowe`), Nyx Aldana (`aldana`), Damien Graves (`graves`), Tobias Sable (`sable`) |
| Engineering | Walt Kruger (`kruger`), Josie Delacroix (`delacroix`), Reggie Odell (`odell`), Manny Santos (`santos`), Kim Nguyen (`nguyen`) |
| Speed | Shane Rourke (`rourke`), Ada Okoro (`okoro`), Barb Pell (`pell`), Luka Vukic (`vukic`), Mia Tran (`tran`) |
| Alchemy | Dr. Eleanor Whitlock (`whitlock`), Dr. Anil Banerjee (`banerjee`), Dr. Joseph Adeyemi (`adeyemi`), Dr. Freya Lund (`lund`), Dr. Otto Koenig (`koenig`) |
| Sleuthing | Jack Malone (`malone`), Vivian Hart (`hart`), Gus Fitch (`fitch`), Simone Baptiste (`baptiste`), Danny Yoon (`yoon`) |
| Faith | Father Michael Doyle (`doyle`), Sister Agnes Keane (`agnes`), Rabbi Eli Rosen (`rosen`), Imam Yusuf Rahman (`rahman`), Venerable Tenzin Dolma (`tenzin`) |
| Fighting | Mick Brannigan (`brannigan`), Dutch Hollander (`hollander`), Ricky Voss (`voss`), Roxy Tate (`tate`), Big Sam Kahale (`kahale`) |
| Marksmanship | Earl Hutchins (`hutchins`), Wade Calloway (`calloway`), Peggy Marsh (`marsh`), Ingrid Solberg (`solberg`), Dominic Reyes (`reyes`): added later the same day, with a cowboy hat (`hats.py`) and a slung rifle, binoculars, gun belt and bandolier (`gear.py`). The police and the military lean to this stat too, in their own looks |
| (none: generic) | Jodie Keller (`keller`), Chad Whitmore (`whitmore`), Gabby Ruiz (`ruiz`), Terrell Bishop (`bishop`), Dale Larson (`larson`), Nancy Foster (`foster`), Rei Yamada (`yamada`), Howie Shapiro (`shapiro`), Lorna Dupree (`dupree`), Skeeter McKay (`mckay`) |

**Both sides of a face are drawn, for investigators only** (`texMat` in `src/render/characters.js`). A shell left open where
it's covered (a shoe's upper has no underside, hair under a hat no top) comes out of Blender's normal recalculation
inside out, and a coat's tails have no lining: drawn one-sided, every shoe showed its inside. Blender's own preview draws
both sides and hides this: judge a model in the game's renderer.

## Monsters

| Date | Monster | File | Triangles | Shadow | .glb | Notes |
|---|---|---|---|---|---|---|
| 2026-11-30 | Werewolf | `monsters/werewolf.glb` | 5,968 | 264 | 515 KB | `make_rig.py` `digitigrade` plan (30 bones, 4 sockets); ~2.1 m hunched (a head over the investigators), 2.3 m upright. Textured (512 px): painted fur, darker muzzle, blood caked on the jaws and hands, shredded sleeves, frayed denim cut-offs. Shaggy silhouette: hackles, a double ruff, cheek, elbow, forearm and calf tufts; glowing red eyes (second material `eyes_glow`, emissive), blood on the jaws and hands, torn denim cut-offs, belt, shirt shreds. Clips from `make_beast_anims.py`: Idle, Walk, Run, Hit, Death, Attack_Close, Vicious_Pursuit, Terrifying_Howl, Lick_Wounds (no Attack_Ranged: falls back to Attack_Close). `stride` 1.37 m, `stride_run` 2.0 m, measured from the gait. Built by `tools/blender/make_werewolf.py`; source `tools/blender/models/werewolf.blend`; renders in `tools/blender/renders/werewolf/`. `check_model.py`: 69 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who werewolf`; the build script named above is the first body, its rig and clips still used): heavier muscle under painted fur, a snarl with separate teeth and gums, five clawed fingers a hand, ruff and hackles, a belt over torn jeans. Now `check_model.py` 69 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-19 | Malformed Werewolf | `monsters/malformed-werewolf.glb` | 5,969 | 276 | 527 KB | `make_rig.py` `digitigrade` plan at 2.13 m (30 bones, 4 sockets), the rig reshaped for the asymmetry: a long swollen left arm, a short withered right one, the right leg shorter and plantigrade (its IK moved to match). ~1.9 m hunched. Textured (512 px): mangy fur in ragged patches over sore pale skin, a torn ear, torn jeans on the right leg, a shirt strip on the withered arm; amber glowing eyes (`eyes_glow`); a canted head, short crooked muzzle, uneven teeth. Clips from `make_malformed_anims.py`: Idle, Walk (a limp), Run (a three-beat lope, the big arm planting), Hit, Death (rolls onto its right side), Attack_Close (a backhand), Leap (in place, for the window jump), Vicious_Pursuit, Terrifying_Howl, Lick_Wounds. `stride` 1.22 m, `stride_run` 2.67 m. Built by `tools/blender/make_malformed_werewolf.py`; source `tools/blender/models/malformed-werewolf.blend`; renders in `tools/blender/renders/malformed-werewolf/`. `check_model.py`: 70 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who malformed-werewolf`; the build script named above is the first body, its rig and clips still used): the swollen left arm knotted with muscle, veins and matted tufts, a withered human right one, mange over sores, shirt rags, torn jeans. Now `check_model.py` 71 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-11-30 | Barghest | `monsters/barghest.glb` | 5,969 | 252 | 468 KB | `make_rig.py` `quadruped` plan at 1.25 (~1 m at the shoulder) plus three `wisp_*` bones (27 bones, 2 sockets): the swirls of darkness are six smoky textured ribbons (two per bone), spun round him in every clip. Textured (512 px): painted fur. Shaggy silhouette: spine, belly and flank tufts, a double mane, feathered legs, shaggy cheeks, glowing red eyes (`eyes_glow`), panting open mouth with tongue and fangs. Clips from `make_hound_anims.py`: Idle (panting), Walk and Run (two strides each, so the swirls close their loops), Hit, Attack_Close (bite), Death_Gaze, Stalk, Shadow_Trap. No Death (it has no health; the game's fallback would fade it) and no Attack_Ranged. Built by `tools/blender/make_barghest.py`; source `tools/blender/models/barghest.blend`; renders in `tools/blender/renders/barghest/`. `check_model.py`: 66 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who barghest`; the build script named above is the first body, its rig and clips still used): a shaggy black hound, purple-black in the light, with a proper canine skull and jaws; the same six ribbons. Now `check_model.py` 66 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Hellhounds | `monsters/hellhounds.glb` | 5,969 | 216 | 581 KB | `make_rig.py` quadruped 1.05 (24 bones). One hound for the pack (the game copies, scales and tints it: vertex colours multiply the texture, so a tint is a material colour). Charred volcanic rock with glowing ember cracks over the ribs, spine and jaws, basalt plates, obsidian claws, molten eyes (glow). Clips: Idle, Walk, Run (hound family), Hit, Death (rolls onto its side), Attack_Close, Harrow (bite), Pin (pounce), Demonic_Fire (rears and snarls). Kept lean: four on the board at once. Built by `tools/blender/make_monsters.py` (`--who hellhounds`); source `tools/blender/models/hellhounds.blend`; renders in `tools/blender/renders/hellhounds/`. `check_model.py`: 69 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who hellhounds`; the build script named above is the first body, its rig and clips still used): plates of cooled lava with embers burning in the cracks (painted unshaded), obsidian spines and teeth, a burning throat. Now `check_model.py` 69 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Skinwalker | `monsters/skinwalker.glb` | 5,969 | 264 | 482 KB | `make_rig.py` biped 2.3, no tail (27). Gaunt, too-tall frame under patched coyote and deer pelts, a coyote skull hood with emerald eyes (glow), bone-and-skull straps, scars and green runes (glowing on the forearms and staff), a gnarled staff in the right hand. Clips: humanoid family; Wolf_Prowl, Bear_Maul, Curseblood_Ritual. Built by `tools/blender/make_monsters.py` (`--who skinwalker`); source `tools/blender/models/skinwalker.blend`; renders in `tools/blender/renders/skinwalker/`. `check_model.py`: 69 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who skinwalker`; the build script named above is the first body, its rig and clips still used): a real coyote skull worn over his own gaunt face, runes cut in the skin, a stitched pelt cape, a bone necklace, a gnarled staff with lit runes. Now `check_model.py` 69 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Wendigo | `monsters/wendigo.glb` | 5,969 | 264 | 491 KB | `make_rig.py` biped 3.0, no tail (27). ~3 m, emaciated, hunched: frostbitten grey-blue skin over the ribs, lipless jaws with bloodied teeth, sunken pale-glowing eyes, frost-crusted strands, rags at the waist, long black needle claws. Clips: the hunched-beast set (make_beast_anims.py) plus Inhuman_Speed, Feed (beckons, then bites), Regeneration. Built by `tools/blender/make_monsters.py` (`--who wendigo`); source `tools/blender/models/wendigo.blend`; renders in `tools/blender/renders/wendigo/`. `check_model.py`: 69 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who wendigo`; the build script named above is the first body, its rig and clips still used): sunken frost-bitten skin over ribs, spine and joints, a noseless face with needle teeth, blackened bloody claws, rags on a rope. Now `check_model.py` 69 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Banshee | `monsters/banshee.glb` | 5,968 | 312 | 498 KB | `make_rig.py` floater 1.9 (29). Chalk-white, weeping dark eyes, a screaming jaw, long wild crimson hair past the waist, layered white-and-grey mourning robes ending in sculpted tendrils, bony hands. Clips: floater family (hovering, gliding); Perch (rises), Keen (the wail), Swoop (dives), Death (sinks and folds). Built by `tools/blender/make_monsters.py` (`--who banshee`); source `tools/blender/models/banshee.blend`; renders in `tools/blender/renders/banshee/`. `check_model.py`: 68 pass, 1 warn, 0 fail (the warn: facing can’t be checked without legs). **Resculpted 2026-12-22** (`sculpt_monsters.py --who banshee`; the build script named above is the first body, its rig and clips still used): a hollow weeping face with the jaw dropped, 50-odd separate locks of crimson hair, two torn layers of robe, long nails. Now `check_model.py` 68 pass, 1 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Ushi-Oni | `monsters/ushi-oni.glb` | 5,967 | 312 | 459 KB | `make_rig.py` many_legged 2.2 (29). A giant crab: spiked crimson-and-black shell with barnacles, six jointed legs, two heavy pincers, fused to a black ox's neck and head with curved horns, flared nostrils, glowing eyes and foam. Clips: crab family (alternating tripods); Abduct (seizes and lifts), Run_Down (charge), Miasma (rears and roars), Death (legs curl). Built by `tools/blender/make_monsters.py` (`--who ushi-oni`); source `tools/blender/models/ushi-oni.blend`; renders in `tools/blender/renders/ushi-oni/`. `check_model.py`: 69 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who ushi-oni`; the build script named above is the first body, its rig and clips still used): overlapping shell plates with barnacles and thorns, six jointed legs, toothed pincers, a shaggy bull with sculpted nostrils, tusks and tongue. Now `check_model.py` 69 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Redcap | `monsters/redcap.glb` | 5,967 | 264 | 449 KB | `make_rig.py` biped 1.2, no tail (27). Short, stocky, hunched goblin: grey-green skin, stringy grey hair, hooked nose, crooked yellow grin, leather tunic, wool breeches, iron-shod boots, a blood-soaked cap; a rusted pike (right) and an iron sickle (left), held in every clip. Clips: Chase (pike thrust), Route (sickle sweep). Built by `tools/blender/make_monsters.py` (`--who redcap`); source `tools/blender/models/redcap.blend`; renders in `tools/blender/renders/redcap/`. `check_model.py`: 67 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who redcap`; the build script named above is the first body, its rig and clips still used): a hooked nose, crooked teeth and pointed ears under a soaked felt cap, a laced leather tunic, rope and pouch, wrapped legs, iron boots, a rusted pike and sickle. Now `check_model.py` 67 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Poltergeist | `monsters/poltergeist.glb` | 5,868 | 276 | 528 KB | `make_rig.py` rigid 2.0 + 15 objects (26). A vortex: chair, lamp, plates, books, frames, bent silverware, torn pages, stone shards and smoke-stone ribbons, each on its own bone, with extra shards, splinters and pages packed round a body-shaped hollow. Clips: vortex family (whole-turn orbits); Torment (whirls wider and faster), Heave (hurls). No Death (no health). Built by `tools/blender/make_monsters.py` (`--who poltergeist`); source `tools/blender/models/poltergeist.blend`; renders in `tools/blender/renders/poltergeist/`. `check_model.py`: 63 pass, 1 warn, 0 fail (the warn: facing can’t be checked without legs). **Resculpted 2026-12-22** (`sculpt_monsters.py --who poltergeist`; the build script named above is the first body, its rig and clips still used): turned and caned chair, lit oil lamp, blue-and-white plates (one broken), books with loose leaves, a gouged portrait and a slashed landscape in gilt frames, bent silver, all round a hollow in the shape of a man. Now `check_model.py` 63 pass, 1 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | White Lady | `monsters/white-lady.glb` | 5,966 | 312 | 491 KB | `make_rig.py` floater 1.75 (29). Tattered, dirt-stained lace wedding dress with a torn tulle layer, corpse-pale skin with dark veins, messy dark hair, rage, blood on her hands, forearms, mouth and bodice; the torn veil drapes down her back and glows faintly (the second material). Clips: Infatuation (rises, arms opening), Wrath (lunge), Regret (hands to her face, then the wail). No Death (no health). Built by `tools/blender/make_monsters.py` (`--who white-lady`); source `tools/blender/models/white-lady.blend`; renders in `tools/blender/renders/white-lady/`. `check_model.py`: 65 pass, 1 warn, 0 fail (the warn: facing can’t be checked without legs). **Resculpted 2026-12-22** (`sculpt_monsters.py --who white-lady`; the build script named above is the first body, its rig and clips still used): a lace bodice and satin gown under two torn falls of tulle, blood from the mouth, breast and hands, dead flowers, a faintly shining veil (now in the texture, unshaded). Now `check_model.py` 65 pass, 1 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Strigoi | `monsters/strigoi.glb` | 5,967 | 264 | 476 KB | `make_rig.py` biped 1.9, no tail (27). Gaunt aristocrat: waxy grey skin, pointed ears, fangs, red eyes (glow), decayed velvet coat with tails, ruffled shirt, tarnished medallion, long nails. Clips: Drain, Charm, Unholy_Burn, plus Coffin_Rest (lying centred on its origin, arms folded) and Coffin_Rise (rises stiffly upright). Its coffin is a prop: `props/coffin.glb`. Built by `tools/blender/make_monsters.py` (`--who strigoi`); source `tools/blender/models/strigoi.blend`; renders in `tools/blender/renders/strigoi/`. `check_model.py`: 73 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who strigoi`; the build script named above is the first body, its rig and clips still used): a cadaverous face with a widow's peak, moth-holed velvet frock coat with a tall collar, brocade, lace cuffs, silver medallion. Now `check_model.py` 73 pass, 0 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Adze | `monsters/adze.glb` | 5,969 | 132 | 442 KB | `make_rig.py` pod 2.3: 3 pod bones + 8 flies (14). A giant cocoon: veined pale-yellow and bruised-purple membrane, matted hair, burst holes with giant flies half out of them, glowing ichor, threads to the ground. Clips: pod family (the pod pulses by scale keys, flies buzz); Hotel_Victim, Bar_Victim, Infirmary_Victim (swells, convulses, a swarm bursts), Death (collapses). No Run. Built by `tools/blender/make_monsters.py` (`--who adze`); source `tools/blender/models/adze.blend`; renders in `tools/blender/renders/adze/`. `check_model.py`: 63 pass, 1 warn, 0 fail (the warn: facing can’t be checked without legs). **Resculpted 2026-12-22** (`sculpt_monsters.py --who adze`; the build script named above is the first body, its rig and clips still used): a veined, bruised membrane with ribs of gristle and torn, rimmed holes; eight flies with segmented bodies, veined wings and jointed legs. Now `check_model.py` 63 pass, 1 warn, 0 fail, the packed file weighed. |
| 2026-12-01 | Shadow People | `monsters/shadow-people.glb` | 5,969 | 264 | 350 KB | `make_rig.py` biped 1.85, no tail (27). A flat, featureless, razor-edged silhouette, matte black, in a lunging stance, long claws, ink tendrils off the shoulders and ankles. Clips: Umbral_Stab, Suffocating_Darkness. No Death (no health). Built by `tools/blender/make_monsters.py` (`--who shadow-people`); source `tools/blender/models/shadow-people.blend`; renders in `tools/blender/renders/shadow-people/`. `check_model.py`: 64 pass, 0 warn, 0 fail. **Resculpted 2026-12-22** (`sculpt_monsters.py --who shadow-people`; the build script named above is the first body, its rig and clips still used): a starved outline boiling with wisps from the crown, shoulders, spine and heels, needle claws, no feet or features. Now `check_model.py` 64 pass, 0 warn, 0 fail, the packed file weighed. |

**Resculpted (2026-12-22).** All fourteen monsters above were given new bodies at the full budget (about 5,970 of 6,000
triangles each, from 1,084-5,976; 350-581 KB of 600). Each is sculpted as smooth shapes blended together, cut down
to the budget with the triangles kept for faces and hands, then its fine detail (fur, pores, stitches, wear, blood,
the shade in the hollows) is baked into the 512 px texture. The rigs, bone names, clips, `events` and `stride` are the
old ones, so the game's code did not change. How: `tools/blender/README.md`, "Resculpting the monsters".

The rest of the roster (2026-12-01) is built on `tools/blender/monster_kit.py` (the pipeline and reusable parts:
lofted torsos, limb tubes, heads with jaws, glowing eyes, skirts and robes, cloth strips, held objects modelled
in the hand's posed frame) and `tools/blender/make_monster_anims.py` (clip families: humanoid, beast, hound,
floater, crab, vortex, pod). Every one has a 512 px painted texture, a shadow stand-in and its card abilities
as clips; all load through `src/render/characters.js`. **In the game** (2026-12-01): all are in
`public/models/manifest.json`, and the game fetches only the monster on the board, when it appears (the
code-built figure stands in for the moment it takes). The Hellhounds are one model made into a pack (one hound
per action die, each its own size and shade: `makePack`). The Strigoi climbs out of its coffin
(`props/coffin.glb`, the manifest's `props`) where it first appears, and the coffin stays there. The Shadow
People have no figure on the board: three of their silhouettes rise round the player they strike (and round the
Strigoi's victim when it reaches from afar).

## Open questions
- Weapons in hand: model the held item per Equipment card (44 cards; many could share a model), or a few
  generic shapes (blade, club, pistol, long gun, bottle)?
- Should death leave a body on the board (it does nothing in the rules now), or fade?
