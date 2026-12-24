"""Midnight Shift: the props of the survivors' scenes (Blender 5.3). docs/EVENT_SCENES.md.

A sixth file of event props (public/models/props/survivor-props.glb, <= 150 KB), same rules and tools as make_event_props.py.
Wounded Deputy: `armband` (the bandage: round an upper arm, along it), `gauze` (the roll in the hand), `walkie` (his radio, on its
back on the ground), `pew` and `counter` (what he's sat against; their near face at y 0, away from it -Y).

  blender --background --factory-startup --python make_survivor_props.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

import bpy  # noqa: F401  (first: the kits need it loaded)

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import investigator_kit as K  # noqa: E402
import make_event_props as E  # noqa: E402
import make_hand_props as H  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "survivor-props.glb")
C = K.palette(gauze="#c9c4b4", gauze_dk="#a8a294", black="#1c1d20", dark="#0a090a", grey="#5a5e62", lamp="#6a1c18", oak="#5e3e28", oak_dk="#3e281a", oak_lt="#76523a", top="#8a6a48", brass="#b8923e")


def armband():
    """Three overlapping turns and a knot, 0.13 long about the origin, the arm along Z."""
    M = H.PropMesh()
    rows = [(-0.066, 0.064), (-0.06, 0.07), (-0.026, 0.071), (-0.024, 0.075), (0.014, 0.075), (0.016, 0.07), (0.058, 0.068), (0.064, 0.062)]
    M.tube(rows, 12, lambda k: C["gauze_dk" if k in (2, 4) else "gauze"])
    E._bar(M, (0.066, -0.012, 0.0), (0.092, -0.03, 0.02), 0.01, C["gauze"])
    E._bar(M, (0.066, 0.012, 0.0), (0.09, 0.034, -0.03), 0.009, C["gauze_dk"])
    return M


def gauze():
    M = H.PropMesh()
    M.tube([(-0.035, 0.03), (0.035, 0.03)], 12, lambda k: C["gauze"], cap0=C["gauze_dk"], cap1=C["gauze_dk"])
    return M


def walkie():
    M = H.PropMesh()
    M.box((-0.032, -0.08, 0.0), (0.032, 0.07, 0.036), C["black"])
    for k in range(4):
        M.box((-0.022, -0.06 + k * 0.016, 0.036), (0.022, -0.052 + k * 0.016, 0.038), C["grey"])
    M.box((-0.016, 0.03, 0.036), (0.008, 0.052, 0.04), C["grey"])
    E._bar(M, (0.022, 0.07, 0.02), (0.022, 0.2, 0.02), 0.006, C["dark"])
    return M


def pew():
    """The end of a pew, seen from its back."""
    M = H.PropMesh()
    M.box((-0.95, -0.05, 0.12), (0.95, 0.0, 0.92), C["oak"])
    M.box((-0.98, -0.08, 0.92), (0.98, 0.03, 0.97), C["oak_lt"])
    for x in (-0.6, 0.0, 0.6):
        M.box((x - 0.24, 0.0, 0.24), (x + 0.24, 0.006, 0.8), C["oak_dk"])
    M.box((-0.95, -0.46, 0.42), (0.95, -0.05, 0.46), C["oak_lt"])
    for x in (-0.98, 0.93):
        M.box((x, -0.5, 0.0), (x + 0.05, 0.02, 0.98), C["oak_dk"])
    return M


def counter():
    M = H.PropMesh()
    M.box((-0.9, -0.5, 0.0), (0.9, 0.0, 1.0), C["oak"])
    M.box((-0.96, -0.54, 1.0), (0.96, 0.05, 1.05), C["top"])
    M.box((-0.9, 0.0, 0.0), (0.9, 0.012, 0.12), C["oak_dk"])
    for x in (-0.6, 0.0, 0.6):
        M.box((x - 0.25, 0.0, 0.2), (x + 0.25, 0.008, 0.9), C["oak_dk"])
        M.box((x - 0.22, 0.008, 0.23), (x + 0.22, 0.011, 0.87), C["oak_lt"])
    return M


BUILD = {f.__name__: f for f in (armband, gauze, walkie, pew, counter)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_survivor_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
