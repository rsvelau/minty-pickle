"""Midnight Shift: the props of the event scenes (Blender 5.3). docs/EVENT_SCENES.md.

One file, one node per part (public/models/props/event-props.glb, <= 150 KB), placed by src/play/eventStage.js. The words
on them (a stamp, a sign) are drawn by the game (src/play/eventSights.js), so one box serves several sights.

Every part's front faces Blender +Y (the game's -Z): towards the investigator, who stands at the scene's origin facing the
other way. Stands have their origin on the ground, boxes at their middle, loose things where the hand holds them.

Reckless: three stands (`table` a folding table, `stall` the same with a sign on two poles, `plinth` a memorial stone with
its wreath and photo pushed aside), four boxes the same size (`box` a cardboard box of papers, `shirts` a box of folded
T-shirts, `crate` a crate of beer, `cashbox` a tin of betting slips) and what comes out of them
(`sheet`, `shirt`, `beer`, `slip`).

  blender --background --factory-startup --python make_event_props.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_hand_props as H  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "event-props.glb")
C = K.palette(card="#b08a5c", card_dk="#8a6840", card_in="#6a4e30", paper="#e6dfcc", paper_dk="#c9bfa4", manila="#d8b878",
              top="#8a8478", top_dk="#5e5a52", leg="#3a3c40", pole="#6a4a30", board="#2a2620", stone="#8c8c88",
              stone_dk="#6a6a68", stone_lt="#a2a29c", moss="#5a6648", leaf="#2f4a2c", leaf_lt="#456a3a", ribbon="#8a2a2a", frame="#4a3420",
              photo="#cfc6b0", shirt="#20242a", shirt2="#b8452a", shirt3="#d8d4c8", wood="#a87a48", wood_dk="#7a5630",
              bottle="#5a3214", bottle_dk="#3e2210", label="#d8c890", cap="#c8a048", tin="#4a6a5a", tin_dk="#33493e",
              cash="#7a9a6a", ring="#54524e")
LIMIT = 460
TOP = 0.74             # the stands' height (src/play/eventSights.js STAND_TOP)
W, D, HT = 0.38, 0.3, 0.24   # every box (eventSights.js BOX)


def _table(M):
    M.box((-0.5, -0.3, TOP - 0.035), (0.5, 0.3, TOP), C["top"])
    M.box((-0.47, -0.27, TOP - 0.07), (0.47, 0.27, TOP - 0.035), C["top_dk"])
    for x in (-0.44, 0.44):
        for y in (-0.24, 0.24):
            M.hexa([(x - 0.014, y * 1.12 - 0.014, 0), (x + 0.014, y * 1.12 - 0.014, 0), (x + 0.014, y * 1.12 + 0.014, 0), (x - 0.014, y * 1.12 + 0.014, 0),
                    (x - 0.014, y - 0.014, TOP - 0.06), (x + 0.014, y - 0.014, TOP - 0.06), (x + 0.014, y + 0.014, TOP - 0.06), (x - 0.014, y + 0.014, TOP - 0.06)], C["leg"])
        M.box((x - 0.01, -0.25, 0.2), (x + 0.01, 0.25, 0.22), C["leg"])


def table():
    M = H.PropMesh()
    _table(M)
    for k, (x, y, r) in enumerate(((-0.34, 0.05, 0.2), (-0.33, 0.06, -0.1), (0.36, -0.06, 0.3))):   # papers already out
        _flat(M, x, y, TOP + 0.002 + k * 0.003, 0.105, 0.14, r, C["paper"] if k % 2 else C["paper_dk"])
    return M


def _flat(M, x, y, z, hw, hd, turn, col, t=0.003):
    c, s = math.cos(turn), math.sin(turn)
    q = [(x + c * a - s * b, y + s * a + c * b) for a, b in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))]
    M.hexa([(a, b, z) for a, b in q] + [(a, b, z + t) for a, b in q], col)


def stall():
    """The table with a sign over it on two poles, and two shirts hung from its edge."""
    M = H.PropMesh()
    _table(M)
    for x in (-0.47, 0.47):
        M.box((x - 0.018, -0.29, 0), (x + 0.018, -0.254, 1.86), C["pole"])
    M.box((-0.56, -0.285, 1.42), (0.56, -0.255, 1.84), C["board"])
    for x, col in ((-0.33, C["shirt2"]), (0.33, C["shirt3"])):
        M.box((x - 0.12, 0.3, TOP - 0.38), (x + 0.12, 0.312, TOP - 0.01), col)
        for sx in (-1, 1):
            M.box((x + sx * 0.15 - 0.03, 0.3, TOP - 0.15), (x + sx * 0.15 + 0.03, 0.312, TOP - 0.02), col)
    return M


def _bottle(M, x, y, z, lie=None):
    rings = [(z, 0.03), (z + 0.13, 0.03), (z + 0.175, 0.012), (z + 0.225, 0.012)]
    M.tube(rings, 8, lambda k: C["label"] if False else C["bottle"], axis_xy=(x, y), cap0=C["bottle_dk"], cap1=C["cap"])


def plinth():
    """A memorial: a stone block on a step, bottles standing on it, its wreath and photo knocked to the ground."""
    M = H.PropMesh()
    M.box((-0.5, -0.32, 0), (0.5, 0.32, 0.12), C["stone_dk"])
    M.hexa([(-0.4, -0.24, 0.12), (0.4, -0.24, 0.12), (0.4, 0.24, 0.12), (-0.4, 0.24, 0.12),
            (-0.36, -0.21, TOP - 0.06), (0.36, -0.21, TOP - 0.06), (0.36, 0.21, TOP - 0.06), (-0.36, 0.21, TOP - 0.06)], C["stone"])
    M.box((-0.42, -0.26, TOP - 0.06), (0.42, 0.26, TOP), C["stone_lt"])
    M.box((-0.41, 0.24, 0.12), (-0.2, 0.262, 0.2), C["moss"])
    for x, y in ((-0.32, 0.1), (-0.3, -0.08), (0.33, 0.04)):
        _bottle(M, x, y, TOP)
    for x, y in ((0.3, 0.17), (-0.24, 0.17)):                 # rings where others stood
        M.tube([(TOP + 0.001, 0.034), (TOP + 0.002, 0.026)], 10, lambda k: C["ring"], axis_xy=(x, y))
    # The wreath, on the ground, leaning on the step: a ring of leaf blocks and a ribbon.
    for k in range(12):
        a = 2 * math.pi * k / 12
        x, z = 0.36 + 0.15 * math.cos(a), 0.19 + 0.15 * math.sin(a)
        M.box((x - 0.045, -0.42, z - 0.045), (x + 0.045, -0.36, z + 0.045), C["leaf"] if k % 2 else C["leaf_lt"])
    M.box((0.325, -0.432, 0.0), (0.395, -0.41, 0.09), C["ribbon"])
    # The photo, face up on the ground in its frame.
    _flat(M, -0.2, -0.52, 0.0, 0.11, 0.14, 0.4, C["frame"], 0.02)
    _flat(M, -0.2, -0.52, 0.02, 0.085, 0.115, 0.4, C["photo"], 0.002)
    return M


def _open_box(M, col, dk, inner, wall=0.012):
    x, y, z = W / 2, D / 2, HT / 2
    M.box((-x, -y, -z), (x, y, -z + 0.012), dk)
    M.box((-x, -y, -z), (x, -y + wall, z), col)
    M.box((-x, y - wall, -z), (x, y, z), col)
    M.box((-x, -y + wall, -z), (-x + wall, y - wall, z), dk)
    M.box((x - wall, -y + wall, -z), (x, y - wall, z), dk)
    M.face([(-x + wall, -y + wall, z - 0.07), (x - wall, -y + wall, z - 0.07), (x - wall, y - wall, z - 0.07), (-x + wall, y - wall, z - 0.07)], inner)


def box():
    M = H.PropMesh()
    _open_box(M, C["card"], C["card_dk"], C["card_in"])
    for k in range(9):                                        # folders on edge, uneven
        y = -0.12 + k * 0.029
        M.box((-0.165, y, -0.05), (0.165, y + 0.012, 0.085 + 0.03 * ((k * 7) % 4) / 3), C["manila"] if k % 3 else C["paper"])
    return M


def shirts():
    M = H.PropMesh()
    _open_box(M, C["card"], C["card_dk"], C["card_in"])
    for k, x in enumerate((-0.09, 0.09)):
        for j in range(3):
            M.box((x - 0.08, -0.12, 0.03 + j * 0.035), (x + 0.08, 0.12, 0.06 + j * 0.035), (C["shirt"], C["shirt2"], C["shirt3"])[(j + k) % 3])
    return M


def crate():
    M = H.PropMesh()
    x, y, z = W / 2, D / 2, HT / 2
    M.box((-x, -y, -z), (x, y, -z + 0.015), C["wood_dk"])
    for lo, hi in ((-z, -0.03), (0.0, 0.07)):                # slats, a gap for the hands
        M.box((-x, -y, lo), (x, -y + 0.014, hi), C["wood"])
        M.box((-x, y - 0.014, lo), (x, y, hi), C["wood"])
        M.box((-x, -y, lo), (-x + 0.014, y, hi), C["wood_dk"])
        M.box((x - 0.014, -y, lo), (x, y, hi), C["wood_dk"])
    for i in range(3):
        for j in range(2):
            if (i, j) != (1, 1):                              # one's gone
                _bottle(M, -0.115 + i * 0.115, -0.065 + j * 0.13, -z + 0.015)
    return M


def cashbox():
    M = H.PropMesh()
    _open_box(M, C["tin"], C["tin_dk"], C["tin_dk"])
    for k in range(8):
        _flat(M, -0.12 + 0.034 * k, 0.05 * ((k * 5) % 3 - 1), 0.055 + 0.008 * (k % 4), 0.035, 0.07, 0.4 * ((k * 3) % 5 - 2), C["cash"] if k % 3 == 0 else C["paper"])
    return M


def _held_sheet(hw, h, col, fold=0.0):
    """Held at its lower edge: upright along +Z."""
    M = H.PropMesh()
    M.box((-hw, -0.0015, -0.03), (hw, 0.0015, h - 0.03), col)
    return M


def sheet():
    return _held_sheet(0.105, 0.29, C["paper"])


def slip():
    return _held_sheet(0.06, 0.17, C["paper"])


def shirt():
    """Held up by the hem, sleeves out."""
    M = H.PropMesh()
    M.box((-0.15, -0.006, -0.03), (0.15, 0.006, 0.42), C["shirt"])
    for s in (-1, 1):
        a, b = sorted((s * 0.15, s * 0.23))
        M.box((a, -0.006, 0.26), (b, 0.006, 0.4), C["shirt"])
    return M


def beer():
    M = H.PropMesh()
    _bottle(M, 0, 0, -0.08)
    return M


BUILD = {f.__name__: f for f in (table, stall, plinth, box, shirts, crate, cashbox, sheet, slip, shirt, beer)}


def build(glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("event-props")
    scene.collection.children.link(coll)
    obs = []
    for name, fn in BUILD.items():
        ob = H.to_object(fn(), name, coll)
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        print(f"PART {name}: {tris} triangles")
        if tris > LIMIT:
            raise SystemExit(f"{name} over budget")
        obs.append(ob)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1024:.1f} KB")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_props.py")
    ap.add_argument("--glb", default=GLB)
    build(ap.parse_args(argv).glb)
