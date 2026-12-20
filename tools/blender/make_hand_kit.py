"""Midnight Shift: the hand-prop kit (Blender 5.3). docs/SKILL_ANIMATIONS.md D4.

Low-poly shapes by family, one object each, named as src/render/handProps.js names them, all in one file:
public/models/props/hand-kit.glb. The game clones a family by name onto a hand socket while a skill plays, tinted
per card. The hand-prop axes (as make_hand_props.py): the origin where the palm closes, the working end (the barrel,
the blade, the bat's barrel, the beam) along Blender +Z, which is the socket's own Y in the game; a flat thing's
back (a gun's top, a blade's spine) towards the back of the right hand, Blender (-0.707, -0.707, 0).

Families: Phase 1 revolver, flashlight (from make_hand_props.py), bat, knife, medkit (a bandage roll); Phase 2
club (a crowbar), blade (a machete), axe, sledge, long_gun, crossbow, spear, pistol (a flare gun), bottle, brick,
jar, chain, can (a spray can), extinguisher, sprayer (a nozzle wand), cutters (bolt cutters), slingshot, torch.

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
              edge="#e8ecf0", handle="#3a2418", rivet="#b0a080", white="#ece8de", white_dk="#c8c2b4", red="#b02a2a",
              iron="#4a4d52", iron_dk="#2e3034", gun="#26282c", stock="#6a4426", glass="#5f8f5a", glass_dk="#3f6a3c",
              cork="#a07a50", brick="#9a4a32", brick_dk="#7a3624", jar="#b8cdd0", lid="#b0a070", orange="#e0661c",
              orange_dk="#a8460e", rubber="#1c1c1e", cloth="#6a5a40", flame="#ffb040", haft="#b08850")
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


def _blade(M, z0, z1, w, t=0.0015, spine_x=0.01, tip=0.06, col=None):
    """A flat blade from z0 to z1 in the x-z plane, its spine at +x, the edge at -x, a point at z1."""
    edge = spine_x - w
    pts = [(spine_x, z0), (edge, z0), (edge * 0.8, z1 - tip), (spine_x * 0.3, z1), (spine_x, z1 - tip * 0.5)]
    for y in (t, -t):
        q = [(x, y, z) for x, z in pts]
        M.face(q if y > 0 else q[::-1], col or (C["steel"] if y > 0 else C["edge"]))
    for i in range(len(pts)):
        (x0, z0_), (x1, z1_) = pts[i], pts[(i + 1) % len(pts)]
        M.face([(x0, -t, z0_), (x1, -t, z1_), (x1, t, z1_), (x0, t, z0_)], C["steel_dk"])


def _haft(M, z0, z1, r, col, sides=6):
    M.tube([(z0, 0.0), (z0, r), (z1, r), (z1, 0.0)], sides, lambda k: col)


def club():
    """A crowbar (the crowbar, pipe wrench, nail board, door knocker: tinted per card): a hex bar, a hooked claw."""
    M = H.PropMesh()
    _haft(M, -0.1, 0.42, 0.012, C["iron"])
    M.hexa([(-0.012, -0.012, 0.42), (0.012, -0.012, 0.42), (0.012, 0.012, 0.42), (-0.012, 0.012, 0.42),
            (0.03, -0.012, 0.5), (0.054, -0.012, 0.49), (0.054, 0.012, 0.49), (0.03, 0.012, 0.5)], C["iron"])
    M.box((0.04, -0.012, 0.44), (0.07, 0.012, 0.49), C["iron_dk"])
    M.box((-0.018, -0.016, -0.1), (0.018, 0.016, 0.06), C["tape"])          # the grip wrap
    return M, TURN


def blade():
    """A machete (the machete, the Witch Hunter's sword, the sabre: tinted): a wooden grip, a long broad blade."""
    M = H.PropMesh()
    M.tube([(-0.07, 0.0), (-0.07, 0.014), (0.06, 0.013), (0.065, 0.0)], 8, lambda k: C["handle"])
    M.box((-0.03, -0.007, 0.058), (0.026, 0.007, 0.07), C["steel_dk"])
    _blade(M, 0.07, 0.52, 0.045, spine_x=0.014, tip=0.09)
    return M, TURN


def axe():
    """A fireman's axe (and the ice axe): a wooden haft 0.75 m, the head at the far end, the edge at -x."""
    M = H.PropMesh()
    _haft(M, -0.18, 0.6, 0.016, C["haft"])
    M.box((-0.02, -0.018, 0.5), (0.03, 0.018, 0.6), C["red"])               # the eye
    M.hexa([(-0.02, -0.012, 0.5), (-0.02, 0.012, 0.5), (-0.02, 0.012, 0.6), (-0.02, -0.012, 0.6),
            (-0.13, -0.002, 0.46), (-0.13, 0.002, 0.46), (-0.13, 0.002, 0.64), (-0.13, -0.002, 0.64)], C["steel"])
    M.hexa([(0.03, -0.012, 0.52), (0.03, 0.012, 0.52), (0.03, 0.012, 0.58), (0.03, -0.012, 0.58),
            (0.1, -0.004, 0.545), (0.1, 0.004, 0.545), (0.1, 0.004, 0.555), (0.1, -0.004, 0.555)], C["red"])  # the pick
    return M, TURN


def sledge():
    """A sledgehammer (the maul, the railroad hammer): a long haft, a heavy block head across it."""
    M = H.PropMesh()
    _haft(M, -0.2, 0.62, 0.017, C["haft"])
    M.box((-0.09, -0.04, 0.56), (0.09, 0.04, 0.65), C["iron"])
    M.box((-0.1, -0.045, 0.555), (-0.088, 0.045, 0.655), C["iron_dk"])
    M.box((0.088, -0.045, 0.555), (0.1, 0.045, 0.655), C["iron_dk"])
    return M, TURN


def long_gun():
    """A shotgun or rifle (tinted): the hand on the wrist of the stock, the barrel forward to 0.68 m, the stock back to
    the shoulder (-0.32), dropping; the top (+x) up the gun."""
    M = H.PropMesh()
    bx = 0.045                                  # the bore above the wrist
    M.tube([(0.02, 0.011), (0.68, 0.011)], 8, lambda k: C["gun"], axis_xy=(bx, 0), phase=math.pi / 8, cap1=C["rubber"])
    M.box((bx - 0.03, -0.016, 0.02), (bx + 0.012, 0.016, 0.16), C["gun"])                 # the receiver
    M.box((bx - 0.045, -0.018, 0.2), (bx - 0.012, 0.018, 0.44), C["stock"])               # the fore-end
    M.hexa([(-0.02, -0.014, 0.04), (bx, -0.014, 0.04), (bx, 0.014, 0.04), (-0.02, 0.014, 0.04),
            (-0.025, -0.017, -0.32), (bx - 0.035, -0.017, -0.32), (bx - 0.035, 0.017, -0.32), (-0.025, 0.017, -0.32)],
           C["stock"])                                                                    # the stock
    M.box((-0.03, -0.018, -0.34), (bx - 0.03, 0.018, -0.32), C["rubber"])                 # the butt pad
    M.box((-0.035, -0.004, 0.02), (-0.012, 0.004, 0.08), C["gun"])                        # the trigger guard
    return M, TURN


def crossbow():
    """A crossbow: a stock like a short gun's, a bow across the front (limbs along y), the string back."""
    M = H.PropMesh()
    M.box((0.0, -0.014, -0.25), (0.04, 0.014, 0.42), C["stock"])
    M.box((0.035, -0.006, 0.0), (0.05, 0.006, 0.42), C["iron"])                           # the rail
    for s in (-1, 1):
        M.hexa([(0.03, 0.0, 0.4), (0.05, 0.0, 0.4), (0.05, 0.0, 0.43), (0.03, 0.0, 0.43),
                (0.03, s * 0.28, 0.33), (0.045, s * 0.28, 0.33), (0.045, s * 0.28, 0.35), (0.03, s * 0.28, 0.35)],
               C["iron_dk"])
        M.box((0.042, min(0, s * 0.28), 0.15), (0.044, max(0, s * 0.28), 0.152), C["white_dk"])   # the string
    M.box((-0.03, -0.004, 0.0), (0.0, 0.004, 0.05), C["iron"])
    return M, TURN


def spear():
    """A spear (the improvised spear, St Michael's lance: tinted): the rear hand at the origin, the shaft to 1.3 m."""
    M = H.PropMesh()
    _haft(M, -0.3, 1.3, 0.014, C["haft"])
    M.box((-0.016, -0.016, 1.18), (0.016, 0.016, 1.3), C["cloth"])                        # the lashing
    _blade(M, 1.28, 1.48, 0.04, t=0.003, spine_x=0.02, tip=0.1)
    return M, TURN


def pistol():
    """A flare gun (the nail gun, the spear gun: tinted): a fat orange barrel over a stubby grip."""
    M = H.PropMesh()
    bx = 0.07
    M.tube([(-0.02, 0.0), (-0.02, 0.019), (0.16, 0.019), (0.16, 0.0)], 10, lambda k: C["orange"], axis_xy=(bx, 0))
    M.tube([(0.159, 0.0), (0.159, 0.013), (0.161, 0.013)], 10, lambda k: C["rubber"], axis_xy=(bx, 0))
    M.hexa([(bx - 0.02, -0.015, 0.03), (bx - 0.02, 0.015, 0.03), (bx - 0.02, 0.015, -0.02), (bx - 0.02, -0.015, -0.02),
            (-0.05, -0.016, -0.03), (-0.05, 0.016, -0.03), (-0.045, 0.016, -0.07), (-0.045, -0.016, -0.07)], C["orange_dk"])
    M.box((bx - 0.04, -0.004, 0.0), (bx - 0.02, 0.004, 0.04), C["rubber"])
    return M, TURN


def bottle():
    """A bottle (the Molotov, the holy-water flask: tinted), held round the body: the neck along +z."""
    M = H.PropMesh()
    M.tube([(-0.09, 0.0), (-0.09, 0.034), (0.07, 0.034), (0.1, 0.014), (0.16, 0.013), (0.16, 0.0)], 10,
           lambda k: C["glass_dk"] if k in (0, 4) else C["glass"])
    M.box((-0.006, -0.006, 0.16), (0.006, 0.006, 0.21), C["cloth"])                       # the rag / cork
    return M, None


def brick():
    """A brick (the salt lick: tinted), gripped across its width."""
    M = H.PropMesh()
    M.box((-0.035, -0.05, -0.1), (0.035, 0.05, 0.1), C["brick"])
    M.box((-0.036, -0.051, -0.02), (0.036, 0.051, 0.02), C["brick_dk"])
    return M, None


def jar():
    """A mason jar (salt, the specimen jar: tinted): glass, a metal lid at +z."""
    M = H.PropMesh()
    M.tube([(-0.06, 0.0), (-0.06, 0.04), (0.05, 0.04), (0.06, 0.032), (0.06, 0.0)], 10, lambda k: C["jar"])
    M.tube([(0.06, 0.0), (0.06, 0.034), (0.08, 0.034), (0.08, 0.0)], 10, lambda k: C["lid"])
    return M, None


def chain():
    """A chain (the iron chain, the silver chain, the garrotte wire: tinted): links along +z, 0.45 m, toward the other
    hand."""
    M = H.PropMesh()
    for i in range(9):
        z = -0.02 + i * 0.052
        if i % 2:
            M.box((-0.004, -0.014, z), (0.004, 0.014, z + 0.06), C["iron"])
        else:
            M.box((-0.014, -0.004, z), (0.014, 0.004, z + 0.06), C["iron_dk"])
    return M, None


def can():
    """A spray can (bear spray, hairspray, the thermite charge: tinted): the nozzle cap at +z."""
    M = H.PropMesh()
    M.tube([(-0.09, 0.0), (-0.09, 0.028), (0.08, 0.028), (0.095, 0.018), (0.095, 0.0)], 10,
           lambda k: C["red"] if k == 1 else C["steel_dk"])
    M.box((-0.008, -0.008, 0.095), (0.008, 0.008, 0.115), C["white"])
    return M, None


def extinguisher():
    """A fire extinguisher, held out by the handle and the hose: the red body along -z, the black horn at +z."""
    M = H.PropMesh()
    M.tube([(-0.36, 0.0), (-0.36, 0.06), (-0.04, 0.06), (0.0, 0.03), (0.0, 0.0)], 10, lambda k: C["red"])
    M.box((-0.012, -0.03, -0.01), (0.012, 0.03, 0.05), C["rubber"])                       # the valve and lever
    M.tube([(0.05, 0.012), (0.12, 0.012), (0.2, 0.03), (0.2, 0.0)], 8, lambda k: C["rubber"])  # the horn
    return M, None


def sprayer():
    """A nozzle wand (the welding torch, the brine soaker, the bug sprayer): a pistol grip, a long thin wand to +z."""
    M = H.PropMesh()
    M.box((-0.05, -0.014, -0.02), (0.02, 0.014, 0.03), C["rubber"])
    M.tube([(0.0, 0.009), (0.48, 0.009), (0.5, 0.014), (0.5, 0.0)], 6, lambda k: C["steel_dk"], axis_xy=(0.02, 0))
    M.box((0.0, -0.022, 0.08), (0.045, 0.022, 0.13), C["red"])                            # the valve
    return M, TURN


def cutters():
    """Bolt cutters (the jumper cables' clamps): two long red handles from the grip to the jaws at +z."""
    M = H.PropMesh()
    for s in (-1, 1):
        M.hexa([(-0.014, s * 0.05 - 0.012, -0.08), (0.014, s * 0.05 - 0.012, -0.08), (0.014, s * 0.05 + 0.012, -0.08),
                (-0.014, s * 0.05 + 0.012, -0.08), (-0.01, s * 0.012 - 0.008, 0.42), (0.01, s * 0.012 - 0.008, 0.42),
                (0.01, s * 0.012 + 0.008, 0.42), (-0.01, s * 0.012 + 0.008, 0.42)], C["red"])
    M.box((-0.018, -0.025, 0.42), (0.018, 0.025, 0.5), C["iron"])
    M.hexa([(-0.014, -0.02, 0.5), (0.014, -0.02, 0.5), (0.014, 0.02, 0.5), (-0.014, 0.02, 0.5),
            (-0.006, -0.004, 0.58), (0.006, -0.004, 0.58), (0.006, 0.004, 0.58), (-0.006, 0.004, 0.58)], C["iron_dk"])
    return M, TURN


def slingshot():
    """A slingshot, in the left hand: the handle, a Y fork at +z (prongs along x), the rubber band."""
    M = H.PropMesh()
    _haft(M, -0.07, 0.04, 0.013, C["haft"])
    for s in (-1, 1):
        M.hexa([(-0.01, -0.01, 0.03), (0.01, -0.01, 0.03), (0.01, 0.01, 0.03), (-0.01, 0.01, 0.03),
                (s * 0.05 - 0.008, -0.008, 0.13), (s * 0.05 + 0.008, -0.008, 0.13), (s * 0.05 + 0.008, 0.008, 0.13),
                (s * 0.05 - 0.008, 0.008, 0.13)], C["haft"])
    M.box((-0.05, -0.003, 0.12), (0.05, 0.003, 0.125), C["rubber"])
    return M, None


def torch():
    """A makeshift torch (the pyre-keeper's torch): a stick, a rag head wrapped round its top, the flame glowing."""
    M = H.PropMesh()
    _haft(M, -0.15, 0.36, 0.014, C["haft"])
    M.tube([(0.3, 0.0), (0.3, 0.03), (0.42, 0.032), (0.42, 0.0)], 8, lambda k: C["cloth"])
    M.tube([(0.42, 0.028), (0.48, 0.03), (0.56, 0.0)], 6, lambda k: C["flame"])
    M.glow.extend(range(len(M.faces) - 12, len(M.faces)))
    return M, None


BUILD = {
    "revolver": (lambda: H.revolver(), None),
    "flashlight": (lambda: H.flashlight(), H.LENS),
    "bat": (bat, None),
    "knife": (knife, None),
    "medkit": (medkit, None),
    "club": (club, None),
    "blade": (blade, None),
    "axe": (axe, None),
    "sledge": (sledge, None),
    "long_gun": (long_gun, None),
    "crossbow": (crossbow, None),
    "spear": (spear, None),
    "pistol": (pistol, None),
    "bottle": (bottle, None),
    "brick": (brick, None),
    "jar": (jar, None),
    "chain": (chain, None),
    "can": (can, None),
    "extinguisher": (extinguisher, None),
    "sprayer": (sprayer, None),
    "cutters": (cutters, None),
    "slingshot": (slingshot, None),
    "torch": (torch, (1.0, 0.65, 0.25)),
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
