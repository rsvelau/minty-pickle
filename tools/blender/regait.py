"""Re-key clips on the saved investigators and export them again, leaving everything else (mesh, texture, other clips)
as it is in the .blend: after a change to gait.py or make_test_anims.py.

  python tools/blender/regait.py -- [--who mikey-file,vance] [--clips Walk,Run] [--glb <dir>] [--part 0/4]

--who: the files' names (grunge, vance ...; default all). --part i/n: every n-th figure from i (run n processes).
Saves each .blend in place; .glb files go to --glb (default public/models/investigators). Then pack them:
node tools/blender/meshopt_glb.mjs <files>.
"""
import argparse
import glob
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import make_test_anims  # noqa: E402

ap = argparse.ArgumentParser(prog="regait.py")
ap.add_argument("--who", default="")
ap.add_argument("--clips", default="Walk,Run")
ap.add_argument("--glb", default=os.path.join(HERE, "..", "..", "public", "models", "investigators"))
ap.add_argument("--part", default="0/1")
a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
who = [w for w in a.who.split(",") if w] or sorted(
    os.path.basename(p)[len("investigator_"):-len(".blend")] for p in glob.glob(os.path.join(HERE, "models", "investigator_*.blend")))
i, n = (int(x) for x in a.part.split("/"))
for w in who[i::n]:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "models", f"investigator_{w}.blend"))
    rig = bpy.data.objects["rig"]
    make_test_anims.animate(rig, verbose=False, only=a.clips.split(","))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_mainfile(compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in rig.users_collection[0].all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(a.glb, exist_ok=True)
    gltf_settings.export_figure(os.path.join(os.path.abspath(a.glb), f"{w}.glb"))
    print(f"REGAIT {w} stride {rig['stride']} stride_run {rig['stride_run']}")
