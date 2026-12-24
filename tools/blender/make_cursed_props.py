"""Midnight Shift: the props of the Cursed Objects' scenes (Blender 5.3). docs/EVENT_SCENES.md.

A second file beside event-props.glb, which is full (public/models/props/cursed-props.glb, <= 150 KB). Same rules and
tools as make_event_props.py. The stands serve every Cursed Object: their top is at 0.74 m, clear in the middle, where the
object stands (eventActs.js); what else is on them sits to the sides. Glass and sand are the game's own.

  blender --background --factory-startup --python make_cursed_props.py -- [--glb out.glb]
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

GLB = os.path.join(K.REPO, "public", "models", "props", "cursed-props.glb")
C, TOP, _leg, _flat = E.C, E.TOP, E._leg, E._flat


def sidetable():
    """A hall table with a drawer, a lamp and two books on it."""
    M = H.PropMesh()
    M.box((-0.42, -0.22, TOP - 0.03), (0.42, 0.22, TOP), C["wood_dk"])
    M.box((-0.38, -0.19, TOP - 0.15), (0.38, 0.19, TOP - 0.03), C["wood"], skip=("b",))
    for s in (-1, 1):
        M.box((-0.14, min(s * 0.19, s * 0.2), TOP - 0.13), (0.14, max(s * 0.19, s * 0.2), TOP - 0.05), C["wood_dk"])
    for x in (-0.35, 0.35):
        for y in (-0.16, 0.16):
            _leg(M, x, y, 0, TOP - 0.15, C["wood_dk"], 0.02)
    M.tube([(TOP, 0.055), (TOP + 0.02, 0.05), (TOP + 0.05, 0.018), (TOP + 0.2, 0.018)], 8, lambda k: C["brass"], axis_xy=(-0.31, -0.08))
    M.tube([(TOP + 0.18, 0.1), (TOP + 0.33, 0.055)], 8, lambda k: C["wax"], axis_xy=(-0.31, -0.08), cap1=C["wax"])
    for k, col in enumerate(("book1", "book2")):
        _flat(M, 0.28, 0.02, TOP + 0.035 * k, 0.075, 0.1, 0.15 - 0.4 * k, C[col], 0.033)
    return M


def yardtable():
    """A folding table on a lawn: a cloth, a board hung on its front, and what nobody has bought."""
    M = H.PropMesh()
    E._table(M)
    for s in (-1, 1):
        y = s * 0.31
        M.box((-0.3, min(y, y + s * 0.012), TOP - 0.29), (0.3, max(y, y + s * 0.012), TOP - 0.01), C["card"])
    M.box((-0.46, -0.16, TOP), (-0.24, 0.04, TOP + 0.15), C["steel"])                                   # a toaster
    for x in (-0.4, -0.32):
        M.box((x, -0.12, TOP + 0.15), (x + 0.03, 0.0, TOP + 0.153), C["black"])
    M.tube([(TOP, 0.045), (TOP + 0.1, 0.04)], 8, lambda k: C["pack2"], axis_xy=(0.2, -0.14), cap1=C["black"])   # a mug
    M.box((0.28, -0.04, TOP), (0.44, 0.16, TOP + 0.03), C["book3"])
    M.box((0.29, -0.03, TOP + 0.03), (0.43, 0.15, TOP + 0.06), C["book1"])
    return M


def cabinet():
    """The curio shop's glass-fronted counter."""
    M = H.PropMesh()
    M.box((-0.55, -0.24, 0), (0.55, 0.24, 0.3), C["wood_dk"], skip=("a",))
    M.box((-0.53, -0.22, 0.3), (0.53, 0.22, TOP - 0.03), C["glass"], skip=("a", "b"))
    for x in (-0.54, 0.54):
        for y in (-0.23, 0.23):
            _leg(M, x, y, 0.3, TOP - 0.03, C["brass"], 0.013)
    M.box((-0.56, -0.25, TOP - 0.03), (0.56, 0.25, TOP), C["wood_dk"])
    M.tube([(TOP, 0.05), (TOP + 0.02, 0.05), (TOP + 0.05, 0.03), (TOP + 0.065, 0.012)], 8, lambda k: C["brass"], axis_xy=(-0.42, 0.08), cap1=C["brass"])   # the bell
    return M


def donations():
    """The church's donations: a table, a slotted box, tins and folded clothes."""
    M = H.PropMesh()
    E._table(M)
    M.box((-0.47, -0.12, TOP), (-0.2, 0.12, TOP + 0.24), C["wood"])
    M.box((-0.39, -0.012, TOP + 0.24), (-0.28, 0.012, TOP + 0.243), C["black"])
    for k, col in enumerate(("pack2", "coat_lt", "cloth")):
        _flat(M, 0.34, 0.04, TOP + 0.03 * k, 0.11, 0.1, 0.08 * k, C[col], 0.029)
    for x, y, col in ((0.2, 0.17, "red"), (0.29, 0.2, "tin")):
        M.tube([(TOP, 0.034), (TOP + 0.1, 0.034)], 8, lambda k, c=col: C[c], axis_xy=(x, y), cap1=C["steel"])
    return M


def lostdesk():
    """Lost property: a counter, a crate with an umbrella and a scarf hanging out of it."""
    M = H.PropMesh()
    M.box((-0.55, -0.24, 0), (0.55, 0.24, TOP - 0.04), C["wood"], skip=("a", "b"))
    M.box((-0.58, -0.27, TOP - 0.04), (0.58, 0.27, TOP), C["wood_dk"])
    for lo, hi in (((-0.54, -0.19, TOP), (-0.2, -0.17, TOP + 0.17)), ((-0.54, 0.05, TOP), (-0.2, 0.07, TOP + 0.17)),
                   ((-0.54, -0.17, TOP), (-0.52, 0.05, TOP + 0.17)), ((-0.22, -0.17, TOP), (-0.2, 0.05, TOP + 0.17))):
        M.box(lo, hi, C["card"], skip=("a",))
    M.box((-0.52, -0.17, TOP + 0.1), (-0.22, 0.05, TOP + 0.11), C["coat"], skip=("a",))
    E._bar(M, (-0.32, -0.08, TOP + 0.05), (-0.46, -0.1, TOP + 0.42), 0.02, C["black"])
    E._bar(M, (-0.46, -0.1, TOP + 0.42), (-0.49, -0.1, TOP + 0.38), 0.012, C["wood_dk"])
    M.box((-0.2, -0.14, TOP + 0.02), (-0.185, -0.05, TOP + 0.18), C["cloth"])
    return M


def hourglass():
    """The frame, its middle at the origin: two plates, three turned posts, the brass at the neck."""
    M = H.PropMesh()
    for s in (-1, 1):
        a, b = sorted((s * 0.14, s * 0.122))
        M.tube([(a, 0.075), (b, 0.075)], 10, lambda k: C["wood_dk"], cap0=C["wood_dk"], cap1=C["wood_dk"])
        a, b = sorted((s * 0.122, s * 0.114))
        M.tube([(a, 0.056), (b, 0.056)], 10, lambda k: C["brass"], cap0=C["brass"], cap1=C["brass"])
    for k in range(3):
        t = k * 2 * math.pi / 3 + 0.5
        M.tube([(-0.122, 0.007), (-0.05, 0.01), (0, 0.006), (0.05, 0.01), (0.122, 0.007)], 5, lambda j: C["wood"], axis_xy=(0.063 * math.cos(t), 0.063 * math.sin(t)))
    M.tube([(-0.007, 0.013), (0.007, 0.013)], 8, lambda k: C["brass"], cap0=C["brass"], cap1=C["brass"])
    return M


def obol():
    M = H.PropMesh()
    M.tube([(-0.004, 0.026), (0.004, 0.026)], 12, lambda k: C["brass"], cap0=C["brass"], cap1=C["brass"])
    M.tube([(-0.0055, 0.015), (0.0055, 0.015)], 8, lambda k: C["wood_dk"], cap0=C["wood_dk"], cap1=C["wood_dk"])
    return M


BUILD = {f.__name__: f for f in (sidetable, yardtable, cabinet, donations, lostdesk, hourglass, obol)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_cursed_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
