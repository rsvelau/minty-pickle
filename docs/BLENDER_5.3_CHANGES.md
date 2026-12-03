# What changed for Blender 5.3

The asset rules were written for Blender 4.x. This is what was revised in `ASSET_BUDGET.md` and
`CHARACTER_RIGS.md`, and why. Checked on 2026-11-29 against Blender 5.3.0 (glTF exporter 5.3.43) with
`tools/blender/verify_export.py` (18/18 checks pass). The budget numbers themselves are unchanged: they're
measured on the phone, not in Blender.

## Fixes (the old rules would have gone wrong)

| Old rule | Problem | New rule |
|---|---|---|
| Sockets are "non-deforming bones", and the export keeps **Deform Bones Only** | The exporter drops every bone with Deform off, so the sockets would never reach the game. Confirmed: a Deform-off bone is missing from the export. | Sockets keep **Deform on, with no vertex group**: exported, but they move nothing. Bone collections `DEF` / `SOCKETS` / `CTRL` make the split visible. |
| "Author with any controls you like (IK, Rigify)" | Rigify's deform bones are `DEF-upper_arm.L` etc. (wrong names, dots) on a separate generated armature, with many extra deform bones. | Controls go on the same armature as Deform-off `CTRL` bones. Rigify isn't used unless a rename-and-retarget step is written. |
| Investigator shadow: "stand-in or the body only" (budget) vs "stand-in or none" (rigs); monster: "body only" allowed (budget) vs stand-in required (rigs) | The two docs disagreed. | One rule in both: investigators may skip the stand-in (the body casts); monsters need one over 2,500 triangles. |
| "Vertex Colors on" | 5.x replaced the checkbox with a choice; the default (Material) exports colours only if the material reads them through a node. | **Use Vertex Color: Active**, one Color Attribute named `Col`, Export All Vertex Colors off. |
| "Deform Bones Only" and "Export Deformation Bones Only" listed as two settings | There is one setting. | Listed once. |
| Investigator "23 bones" | The skeleton tree has 22 deforming bones and 3 sockets: 25 exported. | 25 (22 + 3 sockets); monster limit of ~30 counts sockets. |

## New in 5.3 that the rules now use

| Feature | Use |
|---|---|
| **Collection Exporters** | Each figure's collection remembers its export path and settings; one click (or File → Export All Collections) re-exports. Set up with `gltf_settings.add_collection_exporter()`. |
| **Meshopt compression in the exporter** | Smaller files with no extra tool. `EXT_meshopt_compression` (three.js 0.170 reads it; the newer `KHR_` variant it may not). The 4.x rules left compression for "later". The game's loader needs `setMeshoptDecoder`. |
| **Set All glTF Animation Starting at 0** | Every clip starts at 0 s, so loops line up whatever frame you animated it on. |
| **Layered, slotted Actions** | One Action per clip, one slot for `rig`. Fake User on each clip. Scripts must read keys through the slot's channel bag: `action.fcurves` no longer exists (confirmed). |
| **Bone collections** | `DEF`, `SOCKETS`, `CTRL` (replaces 4.x-era bone layers/groups thinking). |
| **Geometry Nodes** (authoring props) | Allowed if the tree ends in Realize Instances. |
| **Pose Library** (bundled) | Shared A-pose, grip and attack poses across the investigator and biped monsters. |

## Considered and not adopted

- **Draco** compression: still slows skinned-model loading on phones.
- **gltfpack** (exporter option): needs a separate binary and can simplify meshes behind your back; the
  budget wants simplification done visibly in Blender.
- **KHR_meshopt_compression**: switch to it once the game's three.js reads it (check after upgrading three).
- **EXT_mesh_gpu_instancing**: props are joined into one mesh and batched by the game's own chunking.
- **Shape keys**: still off; a jaw is a bone.

## Still to do

- The loader's remaining pieces (CHARACTER_RIGS.md, section 7, step 1: "Not yet").
- Real models: the placeholder investigator is only a stand-in. Its clips now hold rough procedural test
  motion (`tools/blender/make_test_anims.py`), enough to see the pipeline working end to end; real
  animation replaces it. `public/models/placeholder-investigator.glb` is ready, but not yet in `manifest.json`.
