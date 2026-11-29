# Blender tools (Blender 5.3)

Scripts that keep models inside the rules in `../../docs/`. Blender is at
`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (not on PATH).

| File | Status | What it does |
|---|---|---|
| `gltf_settings.py` | done | The glTF export settings for figures (`FIGURE`) and props (`PROP`); `export_figure()`, `export_prop()`, `add_collection_exporter()`. |
| `verify_export.py` | done | Builds a tiny contract figure, exports it with `gltf_settings.py`, reads the .glb back and checks 18 rules. Run after any Blender upgrade. Writes only to a temp folder. |
| `make_rig.py` | done | Builds a contract rig: skeleton, bone collections, sockets, leg IK, clip Actions, `stride`/`events`; optionally a placeholder body and a Collection Exporter. Plans: `investigator`, `biped`, `quadruped`, `floater`, `many_legged` (Ushi-Oni), `rigid` (Poltergeist). |
| `check_model.py` | done | Checks a figure or prop against both docs (about 60–80 rules) and prints PASS / WARN / FAIL; exits 1 on any FAIL. Also exports to a temp file to measure the real .glb size. |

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
  (≤ 500, skinned, required on monsters over 2,500); ≤ 4 influences, unweighted and unnormalised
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

Options: `--plan` (investigator, biped, quadruped, floater, many_legged, rigid) · `--name` · `--height` metres · `--clips`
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
