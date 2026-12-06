"""Check that gltf_settings.py still produces what the game's contract expects.

Run after any Blender upgrade (nothing is saved; output goes to a temp folder):

    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python verify_export.py

It builds a tiny figure that follows docs/CHARACTER_RIGS.md (rig, body, shadow, sockets,
two clips, stride/events), exports it with export_figure(), reads the .glb back and
checks every rule the game relies on. It also tries the Collection Exporter route.
Prints PASS/FAIL lines and exits 1 on any failure.
"""

import json
import os
import struct
import sys
import tempfile

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gltf_settings  # noqa: E402

results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    length = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20:20 + length])


# ---- build a minimal contract-shaped figure ---------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24

arm = bpy.data.armatures.new("rig")
rig = bpy.data.objects.new("rig", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, head, tail, parent=None, deform=True):
    b = arm.edit_bones.new(name)
    b.head, b.tail = head, tail
    if parent:
        b.parent = arm.edit_bones[parent]
    b.use_deform = deform
    return b


bone("root", (0, 0, 0), (0, 0.2, 0))
bone("hips", (0, 0, 0.9), (0, 0, 1.1), "root")
bone("spine", (0, 0, 1.1), (0, 0, 1.4), "hips")
bone("socket_hand_R", (0.3, 0, 1.0), (0.3, 0, 1.1), "spine", deform=True)     # contract: Deform on, no weights
bone("ctrl_ik_hand_R", (0.3, -0.2, 1.0), (0.3, -0.2, 1.1), "root", deform=False)  # authoring-only control
bpy.ops.object.mode_set(mode="OBJECT")

# Bone collections (Blender 4.0+): how the rules tell deform/socket/control bones apart.
for cname in ("DEF", "SOCKETS", "CTRL"):
    arm.collections.new(cname)
arm.collections["DEF"].assign(arm.bones["root"])
arm.collections["DEF"].assign(arm.bones["hips"])
arm.collections["DEF"].assign(arm.bones["spine"])
arm.collections["SOCKETS"].assign(arm.bones["socket_hand_R"])
arm.collections["CTRL"].assign(arm.bones["ctrl_ik_hand_R"])

rig["stride"] = 1.4
rig["events"] = json.dumps({"Attack_Close": {"hit": 0.35}})


def make_mesh(name, size):
    bpy.ops.mesh.primitive_cube_add(size=size, location=(0, 0, 1.0))
    ob = bpy.context.active_object
    ob.name = name
    ob.data.name = name
    ob.location = (0, 0, 0)
    for v in ob.data.vertices:
        v.co.z += 1.0
    ob.parent = rig
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    vg_h = ob.vertex_groups.new(name="hips")
    vg_s = ob.vertex_groups.new(name="spine")
    for v in ob.data.vertices:
        (vg_s if v.co.z > 1.0 else vg_h).add([v.index], 1.0, "REPLACE")
    return ob


body = make_mesh("body", 0.5)
col = body.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
for d in col.data:
    d.color = (0.6, 0.2, 0.2, 1.0)
body.data.color_attributes.active_color = col
mat = bpy.data.materials.new("figure")
body.data.materials.append(mat)
shadow = make_mesh("shadow", 0.4)

# Two clips as Actions; 5.x Actions are layered and use slots.
for clip, angle in (("Idle", 0.1), ("Walk", 0.4)):
    act = bpy.data.actions.new(clip)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    pb = rig.pose.bones["spine"]
    pb.rotation_mode = "XYZ"
    for frame, a in ((1, 0.0), (13, angle), (25, 0.0)):
        pb.rotation_euler = (a, 0, 0)
        pb.keyframe_insert("rotation_euler", frame=frame)
rig.animation_data.action = None

first = bpy.data.actions["Idle"]
check("5.x layered Actions: Action has slots", hasattr(first, "slots") and len(first.slots) >= 1,
      f"slots={[s.identifier for s in first.slots]}")
check("5.x layered Actions: legacy Action.fcurves is gone", not hasattr(first, "fcurves"),
      "scripts must read fcurves via layers/strips/channelbag")

# ---- export with the figure settings ---------------------------------------------------
out = tempfile.mkdtemp(prefix="midnight_verify_")
path = os.path.join(out, "figure.glb")
bpy.ops.object.select_all(action="DESELECT")
for ob in (rig, body, shadow):
    ob.select_set(True)
bpy.context.view_layer.objects.active = rig
res = gltf_settings.export_figure(path)
check("export_figure() runs", res == {"FINISHED"}, str(res))

g = read_glb(path)
nodes = [n.get("name") for n in g.get("nodes", [])]
joints = [g["nodes"][j]["name"] for j in g["skins"][0]["joints"]] if g.get("skins") else []
anims = sorted(a["name"] for a in g.get("animations", []))
rig_node = next((n for n in g["nodes"] if n.get("name") == "rig"), {})
mesh_names = [m.get("name") for m in g.get("meshes", [])]
prim = g["meshes"][0]["primitives"][0] if g.get("meshes") else {}

check("rig node kept", "rig" in nodes)
check("body and shadow meshes exported", {"body", "shadow"} <= set(nodes), f"nodes={nodes}")
check("deform bones exported", {"root", "hips", "spine"} <= set(joints), f"joints={joints}")
check("socket (Deform on, no weights) survives Deform Bones Only", "socket_hand_R" in joints)
check("control bone (Deform off) is dropped", "ctrl_ik_hand_R" not in joints)
check("bone names keep _L/_R as written", "socket_hand_R" in joints)
check("clips exported by Action name", anims == ["Idle", "Walk"], f"animations={anims}")
check("stride/events arrive as extras on rig",
      rig_node.get("extras", {}).get("stride") == 1.4 and "events" in rig_node.get("extras", {}),
      str(rig_node.get("extras")))
check("vertex colour exported as COLOR_0", "COLOR_0" in prim.get("attributes", {}),
      str(list(prim.get("attributes", {}))))
check("at most 4 influences (single JOINTS_0/WEIGHTS_0)",
      "JOINTS_0" in prim.get("attributes", {}) and "JOINTS_1" not in prim.get("attributes", {}))
check("no UVs without a palette texture", "TEXCOORD_0" not in prim.get("attributes", {}))
check("no morph targets", "targets" not in prim)
check("meshopt compression applied", "EXT_meshopt_compression" in g.get("extensionsUsed", []),
      str(g.get("extensionsUsed")))
anim_starts = []
for a in g.get("animations", []):
    acc = g["accessors"][a["samplers"][0]["input"]]
    anim_starts.append(acc["min"][0])
check("clips start at 0 s", all(abs(t) < 1e-6 for t in anim_starts), str(anim_starts))

# ---- the Collection Exporter route ------------------------------------------------------
coll = bpy.data.collections.new("investigator")
scene.collection.children.link(coll)
for ob in (rig, body, shadow):
    coll.objects.link(ob)
cpath = os.path.join(out, "collection.glb")
try:
    exp = gltf_settings.add_collection_exporter(coll, cpath, kind="figure")
    with bpy.context.temp_override(collection=coll):
        bpy.ops.collection.export_all()
    ok = os.path.exists(cpath)
    if ok:
        cg = read_glb(cpath)
        ok = sorted(a["name"] for a in cg.get("animations", [])) == ["Idle", "Walk"]
    check("Collection Exporter exports the figure with the same settings", ok, cpath)
except Exception as e:  # noqa: BLE001
    check("Collection Exporter exports the figure with the same settings", False, repr(e))

print(f"SIZE figure.glb {os.path.getsize(path)} bytes")
print(f"SUMMARY {sum(results)}/{len(results)} passed  (Blender {bpy.app.version_string})")
sys.exit(0 if all(results) else 1)
