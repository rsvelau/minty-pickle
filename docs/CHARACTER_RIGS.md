# Character rigs: animated investigators and monsters (draft)

Guiderails for building investigator and monster models in Blender that the game can animate: walking,
attacking, getting hit, dying. The town's props stay static and cheap (docs/ASSET_BUDGET.md); the figures get
more, because they are what the players watch.

The idea in one line: **one skinned mesh on one armature per figure, a fixed set of named animation clips,
exported as a .glb that the game plays with three.js's AnimationMixer**, falling back to today's code-built
figures for anything not made yet.

## 1. The contract between Blender and the game

The game only relies on what's in this section. Everything else (how you model, which add-ons you use, IK
controls) is free.

### File and naming
- One file per figure: `public/models/investigator.glb` (shared by all four), `public/models/monsters/<id>.glb`
  with the card id (`werewolf.glb`, `ushi-oni.glb`, `white-lady.glb`).
- Inside: one armature object named `rig`, one skinned mesh named `body`, optionally one low mesh named
  `shadow` (see Budget), and the actions (clips) below.
- **Bone names: lowercase, `_L` / `_R` suffixes** (`upperarm_L`, `thigh_R`). Blender mirrors poses and
  symmetrizes with these, and three.js keeps them as written (it strips dots, so `upperarm.L` would arrive
  as `upperarmL`).

### Scale, origin, facing
- **Metres, real size.** Investigator ~1.75 m. Monsters as their cards describe them (Wendigo ~3 m, Redcap
  knee-high, ~0.6 m). The game converts with `m()` (1 space = 7 m).
- **Origin at the feet, centred**, on the ground plane. The armature, the mesh and the origin all at
  (0, 0, 0), every transform applied (scale 1, rotation 0).
- **Facing Blender's −Y** (looking at you in Front view). Exported +Y up, that arrives facing +Z, which is how
  the game's figures face now. (This differs from the props rule in ASSET_BUDGET.md, which says +X.)
- Floating monsters (Banshee, White Lady): origin still at ground level under them. The hover is animated, so
  the game's ground rules (rooftops, the Perch lift) keep working.

### Rest pose
- Humanoids in an **A-pose** (arms ~45° down): shoulders deform better than in a T-pose.
- The rest pose isn't a clip; every clip must key every deforming bone it moves.

### Clips (actions)
Names are exact and case-sensitive. **Required** clips must exist; **optional** ones fall back as listed.

| Clip | Length | Loops | Notes | Falls back to |
|---|---|---|---|---|
| `Idle` | 2–4 s | yes | Breathing, a weight shift. Monsters: their menace (the Werewolf's hunch, the Banshee's drift). | — (required) |
| `Walk` | 1 cycle (2 steps) | yes | **In place**: no forward motion in the clip (see stride). | — (required) |
| `Run` | 1 cycle | yes | In place. Used for long moves and fast-forward. | `Walk`, faster |
| `Hit` | 0.3–0.5 s | no | A flinch. Plays over whatever is running. | the code flinch |
| `Death` | 0.8–1.5 s | no, holds the last frame | Ends lying on the ground, inside the figure's footprint. | fade out |
| `Attack_Close` | 0.5–0.9 s | no | Anticipation, strike, recover. Has a `hit` time (below). | the code lunge |
| `Attack_Ranged` | 0.5–0.9 s | no | Raise, fire (the `hit` time), recover. | `Attack_Close` |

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

**Monsters**: one clip per card ability that does something visible, named exactly as on the card
(`Swoop`, `Perch`, `Torment`, `Seize`, `Death_Gaze`; spaces become `_`). Missing ones fall back to
`Attack_Close` (attacks) or `Idle` (everything else). Area attacks should read at a distance: big, slow,
whole-body.

### Timing data (custom properties on `rig`)
glTF doesn't carry Blender's timeline markers, but it does carry custom properties (export with
**Include → Custom Properties** on). Put these on the armature object:

- `stride` (number, metres): how far one `Walk` cycle would carry the figure. The game sets the clip's speed
  from how fast the pawn actually moves, so feet don't slide. Add `stride_run` for `Run`.
- `events` (a JSON string): when each clip lands its blow, in seconds from the clip's start. For example:
  `{"Attack_Close": {"hit": 0.35}, "Swoop": {"hit": 0.6}, "Shoot_Long": {"hit": 0.22}}`. The damage blob,
  the tracer and the target's flinch wait for `hit`. With no `hit`, the game uses 40% of the clip.

### Attachment points (sockets)
Extra, non-deforming bones that the game hangs things on. They're exported as bones but carry no weights.

| Bone | What hangs there |
|---|---|
| `socket_hand_R` | the weapon in use (small separate models, later) |
| `socket_hand_L` | the flashlight (its lens and beam stay code-built, as now) |
| `socket_head` | where the name tag and the carried-item badge sit (top of the head) |
| `socket_chest` (monsters) | where the health ring centres, and where hits land (blobs, tracers) |

Point each socket's Y axis out along what it holds (down the barrel, out of the flashlight).

### What the game will do with the bones
The game layers a little on top of the clips, after the mixer runs each frame:
- turns the `head` (and `neck`) a little toward the camera's focus or the target;
- aims the flashlight arm (`upperarm_L`, `forearm_L`), as the code figures do now.

So keep those bones' names, and don't put essential motion only in them during `Idle` and `Walk`.

## 2. Skeletons

Reuse is the point: all four investigators share **one skeleton and one set of clips**; their looks differ by
mesh and vertex colours (or a palette texture). Monsters fall into a few body plans, and each plan's skeleton
starts from the same template so clips can be copied between them and adjusted.

### Investigator (humanoid, 23 bones)
```
root
└ hips
  ├ spine ─ chest ─ neck ─ head ─ socket_head
  │         ├ shoulder_L ─ upperarm_L ─ forearm_L ─ hand_L ─ socket_hand_L
  │         └ shoulder_R ─ upperarm_R ─ forearm_R ─ hand_R ─ socket_hand_R
  ├ thigh_L ─ shin_L ─ foot_L ─ toe_L
  └ thigh_R ─ shin_R ─ foot_R ─ toe_R
```
No finger bones: hands are mitts that close around a grip shape (it reads at board distance and keeps the
count down). `root` stays at the origin and is never animated (the game moves the figure).

### Monster body plans (each ≤ ~30 bones)
| Plan | Monsters | Notes |
|---|---|---|
| Biped | Werewolf, Wendigo, Strigoi, Skinwalker, Redcap | The investigator template plus extras: a tail (Werewolf, 3 bones), antlers or a jaw bone, longer arms. |
| Quadruped | Barghest, Hellhounds | `hips` ─ spine chain ─ neck ─ head ─ jaw; four legs of 3–4 bones; tail. The Barghest's chain hangs off a 4-bone chain. Hellhounds: one hound model, the pack placed by the game. |
| Floater | Banshee, White Lady | Spine and arms only; the skirt or shroud is 4–6 chains of 2–3 bones, so it trails and ripples. No legs. A `jaw` bone for the wail. |
| Many-legged | Ushi-Oni | Body ─ ox head and jaw; six legs of 3 bones; two pincers of 2 bones. Close to the 30 limit. |
| Rigid parts | Poltergeist | One bone per flying object (chair, plates, lamp), parented to `root`; no skinning needed, each object weighted 100% to its bone. |
| No body | Shadow People, the Adze's cocoon | Stay code-built (silhouettes, swarms, a pulsing cocoon). |

Author with any controls you like (IK, Rigify): only **deforming bones and sockets** go into the export
(**Deform Bones Only**), with the animation **baked** onto them.

## 3. Mesh and skinning

- **One mesh, one material**, colours in the vertices or a small shared palette texture (the town's rule:
  it keeps draw calls down). A second material only for something that glows (eyes, the White Lady's veil).
- **At most 4 bone influences per vertex**, weights normalised. The game's GPU skinning takes 4.
- Extra edge loops at the joints (elbows, knees, shoulders, hips, the neck) so they bend without
  collapsing; flat elsewhere. No subdivision.
- No shape keys (morph targets) for now; a jaw is a bone.
- Delete hidden faces (inside sleeves, under hair).

## 4. Budget

These are the numbers in ASSET_BUDGET.md, with what animation adds:

| | Triangles | Bones | Shadow | File (.glb, with clips) |
|---|---|---|---|---|
| Investigator | ≤ 2,500 | 23 | `shadow` mesh ≤ 500, or none | ≤ 350 KB |
| Monster | ≤ 6,000 | ≤ 30 | `shadow` mesh ≤ 500 | ≤ 500 KB |

- A `shadow` mesh is a blocky stand-in, skinned to the same rig, that only casts the shadow; the game hides
  it from the camera. Figures move, so their shadows are redrawn every frame they do: this keeps that cheap.
- Up to 4 investigators and one monster (a pack of hounds counts as their total) are on the board at once.
- Clips at 24 fps. Export with **Sampling Rate 1** and **Optimize Animation Size** on; the game can resample
  further when it loads them.

## 5. Export settings (Blender 4.x, glTF 2.0)

- Format **glTF Binary (.glb)**; Include **Selected Objects** (rig, body, shadow) and **Custom Properties**.
- Transform **+Y Up**.
- Data → Mesh: **Apply Modifiers**, UVs only if there's a palette texture, Vertex Colors on.
- Data → Armature: **Deform Bones Only**, **Export Deformation Bones Only**, no leaf bones.
- Animation: mode **Actions**, **Always Sample Animations**, Sampling Rate 1, **Optimize Animation Size**,
  **Reset pose bones between actions** on.
- Compression: none at first. The game can add meshopt later; Draco slows skinned-model loading on phones.

## 6. Checking a model

1. **In Blender**: the check script (below) reports triangles, bones, influences per vertex, materials,
   the clips against the required list, `stride` and `events`, the size, and the facing and origin.
2. **In the game** (once the loader is in): a model viewer under Extras plays every clip on a grid, with the
   footprint of one space drawn under it, and a toggle for stride (the figure walks across the space; the
   feet shouldn't slide).
3. **On the reference phone**: the stress test with four investigators and the monster all walking (the
   shadow-redraw worst case). Log the result in ASSET_BUDGET.md.

## 7. How we'd build it (proposal)

1. **Game side first, with a stand-in.** A loader (`src/render/characters.js`: GLTFLoader + AnimationMixer
   per figure), the clip picker (moving → `Walk`/`Run` at the stride speed; a skill used → its clip, with the
   blob waiting for `hit`; damage → `Hit`; death → `Death`; otherwise `Idle`; 0.15 s cross-fades), and the
   fallback to today's figures. I'd test it with a blocky placeholder investigator that follows this contract
   exactly, so the pipeline is proven before any real art.
2. **Blender scripts** in `tools/blender/`:
   - `make_rig.py`: builds the investigator skeleton (and each monster plan's template) with the right names,
     sockets, the A-pose and empty clips of the right names, ready to model and animate onto.
   - `check_model.py`: the check above, run inside Blender.
   - `export_model.py`: exports with exactly the settings above.
3. **The investigator**: modelled and skinned, then the clips: Idle, Walk, Run, Hit, Death first; the weapon
   clips after.
4. **One monster per body plan** to prove each template (Werewolf, Barghest, Banshee), then the rest.

## Open questions
- Do the four investigators look different (different meshes on the shared rig), or one figure in four
  colours, as now?
- Weapons in hand: model the held item per Equipment card (44 cards; many could share a model), or a few
  generic shapes (blade, club, pistol, long gun, bottle)?
- Should death leave a body on the board (it does nothing in the rules now), or fade?
