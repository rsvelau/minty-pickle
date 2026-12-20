"""Midnight Shift: the hand-prop kit (Blender 5.3). docs/SKILL_ANIMATIONS.md D4.

Low-poly shapes by family, one object each, named as src/render/handProps.js names them, all in one file:
public/models/props/hand-kit.glb. The game clones a family by name onto a hand socket while a skill plays, tinted
per card. The hand-prop axes (as make_hand_props.py): the origin where the palm closes, the working end (the barrel,
the blade, the bat's barrel, the beam) along Blender +Z, which is the socket's own Y in the game; a flat thing's
back (a gun's top, a blade's spine) towards the back of the right hand, Blender (-0.707, -0.707, 0).

Families so far (Phase 1): revolver, flashlight (from make_hand_props.py), bat, knife, medkit (a bandage roll).

  blender --background --factory-startup --python make_hand_kit.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_hand_props as H  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "hand-kit.glb")
C = K.palette(wood="#c99a62", wood_dk="#9a7040", tape="#26262a", knob="#7a5530", steel="#c8ccd2", steel_dk="#8a8f96",
              edge="#e8ecf0", handle="#3a2418", rivet="#b0a080", white="#ece8de", white_dk="#c8c2b4", red="#b02a2a")
LIMIT = 600            # triangles per family
TURN = Matrix.Rotation(math.radians(-135), 4, "Z")   # top/spine (+X) to the back of the right hand


def bat():
    """A wooden baseball bat, 0.84 m: knob, taped handle, the barrel swelling to 66 mm."""
    M = H.PropMesh()
    rings = [(-0.12, 0.0), (-0.12, 0.024), (-0.105, 0.024), (-0.1, 0.014), (0.12, 0.015), (0.3, 0.022),
             (0.48, 0.031), (0.66, 0.033), (0.71, 0.03), (0.72, 0.0)]

    def col(k):
        z = rings[k][0]
        if k <= 2:
            return C["knob"]
        return C["tape"] if z < 0.1 else C["wood"] if k < len(rings) - 3 else C["wood_dk"]
    M.tube(rings, 10, col)
    return M, None


def knife():
    """A short blade (the letter opener, a kitchen knife, a dagger): a dark handle, a guard, a pointed steel blade."""
    M = H.PropMesh()
    # Handle: an eight-sided grip from the pommel (-0.06) to the guard (0.045).
    M.tube([(-0.065, 0.0), (-0.065, 0.011), (-0.055, 0.013), (0.04, 0.012), (0.045, 0.0)], 8,
           lambda k: C["rivet"] if k == 0 else C["handle"])
    # Guard: a flat bar across the blade's width (x), thin in y.
    M.box((-0.024, -0.006, 0.04), (0.024, 0.006, 0.052), C["steel_dk"])
    # Blade: flat (3 mm), 24 mm wide at the guard, its spine at +x, tapering to the point at z 0.21.
    t = 0.0015
    spine, edge = 0.008, -0.016
    pts = [(spine, 0.052), (edge, 0.052), (edge * 0.6, 0.17), (spine * 0.2, 0.215), (spine, 0.17)]
    for y, col in ((t, C["steel"]), (-t, C["edge"])):
        q = [(x, y, z) for x, z in pts]
        M.face(q if y > 0 else q[::-1], col)
    for i in range(len(pts)):           # the rim between the two faces
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % len(pts)]
        M.face([(x0, -t, z0), (x1, -t, z1), (x1, t, z1), (x0, t, z0)], C["steel_dk"])
    return M, TURN


def medkit():
    """A bandage roll in the hand (the Medical Kit, the Stretcher's straps): white, a loose tail, a red-cross band."""
    M = H.PropMesh()
    M.tube([(-0.045, 0.0), (-0.045, 0.034), (0.045, 0.034), (0.045, 0.0)], 10,
           lambda k: C["white_dk"] if k != 1 else C["white"])
    M.tube([(-0.01, 0.0352), (0.01, 0.0352)], 10, lambda k: C["red"])
    # The loose end: a strip hanging off the roll.
    M.box((0.03, -0.018, -0.035), (0.034, 0.018, -0.12), C["white"])
    return M, None


BUILD = {
    "revolver": (lambda: H.revolver(), None),
    "flashlight": (lambda: H.flashlight(), H.LENS),
    "bat": (bat, None),
    "knife": (knife, None),
    "medkit": (medkit, None),
}


def build(glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("hand-kit")
    scene.collection.children.link(coll)
    obs = []
    for name, (fn, glow) in BUILD.items():
        M, xform = fn()
        ob = H.to_object(M, name, coll, glow_rgb=glow, xform=xform)
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        print(f"PART {name}: {tris} triangles, {ob.dimensions.x:.3f} x {ob.dimensions.y:.3f} x {ob.dimensions.z:.3f} m")
        if tris > max(LIMIT, H.LIMITS.get(name, 0)):
            raise SystemExit(f"{name} over budget")
        obs.append(ob)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1024:.1f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_hand_kit.py")
    ap.add_argument("--glb", default=GLB)
    build(ap.parse_args(argv).glb)


if __name__ == "__main__":
    _cli()
