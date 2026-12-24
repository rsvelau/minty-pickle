"""Midnight Shift: the props of the event scenes (Blender 5.3). docs/EVENT_SCENES.md.

One file, one node per part (public/models/props/event-props.glb, <= 150 KB), placed by src/play/eventStage.js. The words
on them (a stamp, a sign) are drawn by the game (src/play/eventSights.js), so one box serves several sights.

Every part's front faces Blender +Y (the game's -Z): towards the investigator, who stands at the scene's origin facing the
other way. Stands have their origin on the ground, boxes at their middle, loose things where the hand holds them.

The other six Mindsets' parts are described where they are built, below Reckless's.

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
              cash="#7a9a6a", ring="#54524e", black="#1c1d20", steel="#8a8f94", steel_dk="#5a5f64", phone="#2f5a8a", phone_lt="#4a7ab0",
              cloth="#8a3a34", plate="#e4e0d4", food="#8a5a30", glass="#9ab0b4", wax="#e8dcb4", sheet="#cfd8dc", orange="#d8641c",
              cork="#a8804e", brass="#b8923e", cover="#4a2420", red="#b82a20", lime="#c8dc3c", brick="#7a4438", brick_dk="#5a3028",
              coat="#5a5040", coat_lt="#746850", leaf_br="#8a5a24", leaf_or="#a8702a", fur="#c07a34", fur_lt="#e0c49a", dog="#5a4232",
              dog_lt="#b89a74", bark="#5a3c26", book1="#7a2a2a", book2="#2a4a6a", book3="#5a6a3a", pack1="#c8a030", pack2="#3a7a8a", pack3="#a84a6a")
LIMIT = 460
TOP = 0.74             # the stands' height (src/play/eventSights.js STAND_TOP)
W, D, HT = 0.38, 0.3, 0.24   # every box (eventSights.js BOX)


def _table(M):
    M.box((-0.5, -0.3, TOP - 0.035), (0.5, 0.3, TOP), C["top"])
    M.box((-0.47, -0.27, TOP - 0.07), (0.47, 0.27, TOP - 0.035), C["top_dk"])
    for x in (-0.44, 0.44):
        for y in (-0.24, 0.24):
            M.hexa([(x - 0.014, y * 1.12 - 0.014, 0), (x + 0.014, y * 1.12 - 0.014, 0), (x + 0.014, y * 1.12 + 0.014, 0), (x - 0.014, y * 1.12 + 0.014, 0),
                    (x - 0.014, y - 0.014, TOP - 0.06), (x + 0.014, y - 0.014, TOP - 0.06), (x + 0.014, y + 0.014, TOP - 0.06), (x - 0.014, y + 0.014, TOP - 0.06)], C["leg"], skip=("a", "b"))
        M.box((x - 0.01, -0.25, 0.2), (x + 0.01, 0.25, 0.22), C["leg"], skip=("s0", "s2"))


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


# ---- the other six. Their contact points (where a hand meets them) are make_event_anims.py's and eventActs.js's. ----

def _leg(M, x, y, z0, z1, col, r=0.014):
    M.box((x - r, y - r, z0), (x + r, y + r, z1), col, skip=("a",))


def _bar(M, a, b, r, col):
    """A square bar from a to b."""
    ax, ay, az = a
    bx, by, bz = b
    dx, dy, dz = bx - ax, by - ay, bz - az
    n = math.sqrt(dx * dx + dy * dy + dz * dz)
    d = (dx / n, dy / n, dz / n)
    u = (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0)
    s = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0])
    k = math.sqrt(sum(c * c for c in s))
    s = tuple(c / k * r for c in s)
    t = (d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0])
    q = lambda p: [tuple(p[i] + i1 * s[i] + i2 * t[i] for i in range(3)) for i1, i2 in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    M.hexa(q(a) + q(b), col, skip=("a", "b"))


# Rushed. The receiver / microphone hangs on its cord (drawn by the game); the note lies on the supper table.
def phone():
    M = H.PropMesh()
    M.box((-0.17, -0.14, 0), (0.17, 0.14, 0.04), C["steel_dk"])
    _leg(M, 0, -0.04, 0.04, 1.08, C["steel"], 0.035)
    M.box((-0.17, -0.12, 1.06), (0.17, 0.06, 1.56), C["steel"])
    M.box((-0.21, -0.15, 1.56), (0.21, 0.15, 1.74), C["phone"])
    for x in (-0.2, 0.2):
        M.box((x - 0.012, -0.14, 1.06), (x + 0.012, 0.12, 1.56), C["phone_lt"])
    M.box((-0.02, 0.06, 1.24), (0.13, 0.066, 1.42), C["black"])
    for k in range(9):
        x, z = 0.015 + (k % 3) * 0.04, 1.27 + (k // 3) * 0.05
        M.box((x - 0.013, 0.066, z - 0.015), (x + 0.013, 0.073, z + 0.015), C["plate"], skip=("a",))
    M.box((-0.13, 0.06, 1.4), (-0.06, 0.1, 1.44), C["black"])          # the empty hook
    return M


def receiver():
    """Upright along +Z, held at its middle, ear and mouth to +Y."""
    M = H.PropMesh()
    M.box((-0.016, -0.014, -0.075), (0.016, 0.014, 0.075), C["black"])
    for z in (-0.095, 0.095):
        M.box((-0.026, -0.016, z - 0.027), (0.026, 0.036, z + 0.027), C["black"])
    return M


def gurney():
    """An ambulance's empty stretcher, straps hanging, its radio set on the sheet."""
    M = H.PropMesh()
    for y in (-0.24, 0.24):
        M.box((-0.72, y - 0.014, 0.6), (0.72, y + 0.014, 0.63), C["steel"])
        for a, b in ((-0.55, 0.45), (0.55, -0.45)):
            _bar(M, (a, y, 0.1), (b, y, 0.6), 0.013, C["steel_dk"])
        for x in (-0.55, 0.55):
            M.box((x - 0.05, y - 0.015, 0), (x + 0.05, y + 0.015, 0.1), C["black"])
    M.box((-0.7, -0.24, 0.63), (0.7, 0.24, 0.72), C["orange"])
    M.box((-0.5, -0.25, 0.7), (0.7, 0.25, 0.735), C["sheet"])
    M.box((-0.68, -0.18, 0.72), (-0.46, 0.18, 0.79), C["plate"])
    for x in (0.2, 0.5):
        M.box((x - 0.025, 0.25, 0.36), (x + 0.025, 0.256, 0.73), C["black"])
    M.box((-0.26, -0.1, 0.735), (0.06, 0.12, 0.93), C["black"])           # the set
    M.box((-0.24, 0.12, 0.84), (-0.1, 0.125, 0.91), C["lime"])
    M.box((-0.04, 0.12, 0.76), (0.04, 0.125, 0.91), C["steel_dk"])
    _leg(M, 0.03, -0.07, 0.93, 1.25, C["steel_dk"], 0.005)
    return M


def mic():
    M = H.PropMesh()
    M.hexa([(-0.02, -0.014, -0.06), (0.02, -0.014, -0.06), (0.02, 0.014, -0.06), (-0.02, 0.014, -0.06),
            (-0.033, -0.018, 0.06), (0.033, -0.018, 0.06), (0.033, 0.018, 0.06), (-0.033, 0.018, 0.06)], C["black"])
    M.box((-0.02, 0.018, 0.0), (0.02, 0.021, 0.045), C["steel"])
    M.box((-0.042, -0.01, -0.01), (-0.03, 0.01, 0.04), C["red"])
    return M


def supper():
    """A table laid for a family, nobody at it."""
    M = H.PropMesh()
    _table(M)
    M.box((-0.52, -0.32, TOP), (0.52, 0.32, TOP + 0.004), C["cloth"])
    for y in (-0.322, 0.322):
        M.box((-0.52, y - 0.002, TOP - 0.16), (0.52, y + 0.002, TOP), C["cloth"])
    for x, y in ((0.3, 0.16), (0.3, -0.16), (-0.3, -0.16)):
        M.tube([(TOP + 0.004, 0.07), (TOP + 0.016, 0.1)], 8, lambda k: C["plate"], axis_xy=(x, y), cap1=C["plate"])
        M.tube([(TOP + 0.016, 0.05), (TOP + 0.04, 0.03)], 5, lambda k: C["food"], axis_xy=(x, y), cap1=C["food"])
        M.tube([(TOP + 0.004, 0.024), (TOP + 0.1, 0.03)], 5, lambda k: C["glass"], axis_xy=(x - 0.15, y - 0.05), cap1=C["glass"])
    M.tube([(TOP + 0.004, 0.035), (TOP + 0.02, 0.035)], 6, lambda k: C["brass"], axis_xy=(0, -0.1), cap1=C["brass"])
    M.tube([(TOP + 0.02, 0.014), (TOP + 0.15, 0.014)], 5, lambda k: C["wax"], axis_xy=(0, -0.1), cap1=C["wax"])
    return M


# Meticulous. An upright board, its face at y 0.175, x +-0.42, z 1.08-1.72 (the picture on it is drawn by the game).
FACE = 0.175


def easel():
    M = H.PropMesh()
    M.box((-0.46, FACE - 0.03, 1.04), (0.46, FACE - 0.001, 1.76), C["wood_dk"])
    M.box((-0.42, FACE - 0.001, 1.08), (0.42, FACE, 1.72), C["cork"], skip=("a",))
    for x in (-0.36, 0.36):
        _bar(M, (x * 1.2, FACE + 0.02, 0), (x, FACE - 0.045, 1.7), 0.016, C["wood"])
    _bar(M, (0, -0.42, 0), (0, FACE - 0.045, 1.7), 0.016, C["wood"])
    M.box((-0.44, FACE - 0.05, 0.98), (0.44, FACE + 0.03, 1.02), C["wood"])
    return M


def mapboard():
    """The town's map, on two posts under a little roof."""
    M = H.PropMesh()
    for x in (-0.5, 0.5):
        _leg(M, x, FACE - 0.03, 0, 1.9, C["wood_dk"], 0.035)
    M.box((-0.47, FACE - 0.04, 1.02), (0.47, FACE - 0.001, 1.78), C["wood"])
    for s in (-1, 1):
        a = [(-0.6, FACE - 0.03, 2.0), (0.6, FACE - 0.03, 2.0), (0.6, FACE - 0.03 + s * 0.17, 1.86), (-0.6, FACE - 0.03 + s * 0.17, 1.86)]
        M.hexa(a + [(x, y, z + 0.025) for x, y, z in a], C["leaf"])
    return M


def bookstand():
    """A guest ledger open on a tall stand; one page cut out, a strip of it left at the spine."""
    M = H.PropMesh()
    M.box((-0.2, -0.05, 0), (0.2, 0.25, 0.04), C["wood_dk"])
    _leg(M, 0, FACE - 0.07, 0.04, 1.15, C["wood_dk"], 0.03)
    M.box((-0.46, FACE - 0.05, 1.05), (0.46, FACE - 0.03, 1.75), C["cover"])
    M.box((-0.44, FACE - 0.03, 1.07), (0.44, FACE - 0.001, 1.73), C["paper_dk"])
    M.box((-0.46, FACE - 0.05, 1.01), (0.46, FACE + 0.03, 1.05), C["wood"])
    M.box((0.008, FACE - 0.001, 1.08), (0.03, FACE + 0.02, 1.72), C["paper"])
    return M


def pin():
    M = H.PropMesh()
    M.tube([(-0.014, 0.008), (0.0, 0.016), (0.014, 0.008)], 6, lambda k: C["red"], cap0=C["red"], cap1=C["red"])
    return M


# Protective. Low: they kneel to it. Its face at y 0.17-0.2, z 0.38-0.74.
def plaque():
    M = H.PropMesh()
    M.box((-0.42, -0.26, 0), (0.42, 0.2, 0.1), C["stone_dk"])
    M.hexa([(-0.36, -0.2, 0.1), (0.36, -0.2, 0.1), (0.36, 0.2, 0.1), (-0.36, 0.2, 0.1),
            (-0.34, -0.2, 0.82), (0.34, -0.2, 0.82), (0.34, 0.14, 0.82), (-0.34, 0.14, 0.82)], C["stone"])
    M.hexa([(-0.29, 0.165, 0.42), (0.29, 0.165, 0.42), (0.29, 0.183, 0.42), (-0.29, 0.183, 0.42),
            (-0.29, 0.13, 0.77), (0.29, 0.13, 0.77), (0.29, 0.153, 0.77), (-0.29, 0.153, 0.77)], C["brass"])
    return M


def helmet():
    """A firefighter's, its long brim to the back, the badge to +Y. Origin under it."""
    M = H.PropMesh()
    M.tube([(0.0, 0.17), (0.016, 0.165)], 12, lambda k: C["red"], cap0=C["red"], cap1=C["red"])
    M.hexa([(-0.13, -0.27, -0.012), (0.13, -0.27, -0.012), (0.15, -0.08, 0.002), (-0.15, -0.08, 0.002),
            (-0.13, -0.27, 0.0), (0.13, -0.27, 0.0), (0.15, -0.08, 0.016), (-0.15, -0.08, 0.016)], C["red"])
    M.tube([(0.016, 0.125), (0.08, 0.12), (0.13, 0.085), (0.155, 0.03)], 10, lambda k: C["red"], cap1=C["red"])
    M.box((-0.015, -0.12, 0.08), (0.015, 0.1, 0.175), C["cover"])
    M.hexa([(-0.05, 0.12, 0.02), (0.05, 0.12, 0.02), (0.05, 0.135, 0.02), (-0.05, 0.135, 0.02),
            (-0.035, 0.1, 0.17), (0.035, 0.1, 0.17), (0.035, 0.115, 0.17), (-0.035, 0.115, 0.17)], C["brass"])
    return M


def wall():
    """A garden wall, chalks left on it (the drawing is the game's)."""
    M = H.PropMesh()
    M.box((-0.6, -0.1, 0), (0.6, 0.17, 0.76), C["brick"])
    M.box((-0.63, -0.13, 0.76), (0.63, 0.2, 0.82), C["stone_lt"])
    for k, col in enumerate(("pack1", "pack2", "pack3", "plate")):
        _flat(M, 0.2 + 0.07 * k, 0.05 + 0.03 * (k % 2), 0.82, 0.03, 0.007, 0.5 * k, C[col], 0.014)
    return M


def chair():
    """A chair with its back to them, a good coat over it."""
    M = H.PropMesh()
    for x in (-0.2, 0.2):
        _leg(M, x, 0.14, 0, 0.92, C["wood_dk"], 0.02)
        _leg(M, x, -0.24, 0, 0.45, C["wood_dk"], 0.02)
    M.box((-0.23, -0.27, 0.43), (0.23, 0.17, 0.47), C["wood"])
    M.hexa([(-0.27, 0.165, 0.2), (0.27, 0.165, 0.2), (0.27, 0.2, 0.2), (-0.27, 0.2, 0.2),
            (-0.23, 0.11, 0.95), (0.23, 0.11, 0.95), (0.23, 0.185, 0.95), (-0.23, 0.185, 0.95)], C["coat"])
    M.box((-0.17, 0.09, 0.9), (0.17, 0.205, 0.99), C["coat_lt"])
    for s in (-1, 1):
        a, b = sorted((s * 0.23, s * 0.32))
        M.box((a, 0.1, 0.36), (b, 0.17, 0.92), C["coat_lt"])
        M.box((s * 0.12 - 0.05, 0.198, 0.27), (s * 0.12 + 0.05, 0.206, 0.36), C["coat_lt"])
    return M


def leaf():
    M = H.PropMesh()
    M.hexa([(-0.035, -0.02, 0), (0.0, -0.045, 0.004), (0.035, 0.01, 0), (0.0, 0.045, 0.006),
            (-0.035, -0.02, 0.003), (0.0, -0.045, 0.007), (0.035, 0.01, 0.003), (0.0, 0.045, 0.009)], C["leaf_or"])
    return M


# Curious. Small things at a table's height, pressed at (x -0.05, 0.12 nearer than the stand's middle).
def recorder():
    M = H.PropMesh()
    M.box((-0.19, -0.13, 0), (0.19, 0.13, 0.08), C["wood_dk"])
    M.box((-0.18, -0.12, 0.08), (0.18, 0.12, 0.09), C["steel"])
    for k in range(5):
        x = -0.13 + k * 0.045
        M.box((x - 0.017, 0.085, 0.09), (x + 0.017, 0.118, 0.105), C["red"] if k == 2 else C["plate"])
    M.box((0.1, 0.08, 0.09), (0.16, 0.115, 0.094), C["lime"])
    M.box((-0.02, 0.05, 0.09), (0.02, 0.075, 0.11), C["black"])
    return M


def reel():
    M = H.PropMesh()
    M.tube([(0.0, 0.066), (0.012, 0.066)], 12, lambda k: C["bark"], cap1=C["bark"])
    for k in range(3):
        a = 2 * math.pi * k / 3
        _flat(M, 0.035 * math.cos(a), 0.035 * math.sin(a), 0.0125, 0.024, 0.011, a, C["plate"], 0.002)
    return M


def tent():
    """A folded card, words on both slopes."""
    M = H.PropMesh()
    for s in (-1, 1):
        M.hexa([(-0.12, s * 0.045 - 0.0015, 0), (0.12, s * 0.045 - 0.0015, 0), (0.12, s * 0.045 + 0.0015, 0), (-0.12, s * 0.045 + 0.0015, 0),
                (-0.12, -0.0015, 0.14), (0.12, -0.0015, 0.14), (0.12, 0.0015, 0.14), (-0.12, 0.0015, 0.14)], C["paper"])
    return M


def bench():
    M = H.PropMesh()
    for x in (-0.55, 0.55):
        M.box((x - 0.03, -0.18, 0), (x + 0.03, 0.18, 0.42), C["black"])
        M.box((x - 0.03, -0.2, 0.42), (x + 0.03, 0.2, 0.46), C["black"])
        M.box((x - 0.025, -0.18, 0.46), (x + 0.025, -0.14, 0.66), C["black"])
        M.box((x - 0.025, -0.18, 0.62), (x + 0.025, 0.16, 0.66), C["black"])
    for y in (-0.13, 0.0, 0.13):
        M.box((-0.62, y - 0.055, 0.46), (0.62, y + 0.055, 0.49), C["wood"])
    return M


def case():
    """A briefcase standing on its hinges: the deeper half. The other half, its lid, opens towards +Y about its foot."""
    M = H.PropMesh()
    M.box((-0.22, -0.07, 0), (0.22, 0.0, 0.34), C["black"])
    M.box((-0.21, 0.0, 0.01), (0.21, 0.002, 0.33), C["cover"], skip=("a",))
    M.box((-0.06, -0.045, 0.34), (-0.045, -0.025, 0.375), C["brass"])
    M.box((0.045, -0.045, 0.34), (0.06, -0.025, 0.375), C["brass"])
    M.box((-0.06, -0.048, 0.37), (0.06, -0.022, 0.39), C["black"])
    return M


def caselid():
    M = H.PropMesh()
    M.box((-0.22, 0.0, 0), (0.22, 0.045, 0.34), C["black"])
    for x in (-0.14, 0.14):
        M.box((x - 0.025, 0.0, 0.32), (x + 0.025, 0.05, 0.348), C["brass"])
    return M


def key():
    """An old key lying in a dish."""
    M = H.PropMesh()
    M.tube([(0.0, 0.07), (0.018, 0.1)], 10, lambda k: C["brass"], cap1=C["bark"])
    M.box((-0.06, -0.006, 0.02), (0.05, 0.006, 0.032), C["steel"])
    M.box((-0.06, -0.03, 0.02), (-0.045, 0.006, 0.032), C["steel"])
    M.box((-0.035, -0.024, 0.02), (-0.022, 0.006, 0.032), C["steel"])
    M.tube([(0.02, 0.026), (0.032, 0.026)], 7, lambda k: C["steel"], axis_xy=(0.065, 0), cap1=C["steel"])
    return M


# Mighty. Each stands on its far bottom edge (the origin, the hinge it is lifted about), its face to +Y: tipped over it
# lies face down towards them.
def newsbox():
    M = H.PropMesh()
    M.box((-0.24, 0.0, 0.12), (0.24, 0.42, 0.98), C["red"])
    for x in (-0.2, 0.2):
        for y in (0.04, 0.38):
            _leg(M, x, y, 0, 0.12, C["black"], 0.02)
    M.box((-0.2, 0.42, 0.42), (0.2, 0.426, 0.76), C["glass"])
    M.box((-0.17, 0.426, 0.46), (0.17, 0.43, 0.72), C["paper"])
    M.box((-0.1, 0.42, 0.34), (0.1, 0.45, 0.37), C["steel"])
    M.box((0.08, 0.02, 0.98), (0.2, 0.2, 1.08), C["steel_dk"])
    return M


def shelves():
    """A bookcase with half its books still in it."""
    M = H.PropMesh()
    x, d, h = 0.42, 0.3, 1.2
    M.box((-x, 0, 0), (x, 0.02, h), C["wood_dk"])
    for s in (-1, 1):
        a, b = sorted((s * x, s * (x - 0.03)))
        M.box((a, 0, 0), (b, d, h), C["wood"])
    for k in range(5):
        z = k * (h - 0.03) / 4
        M.box((-x, 0, z), (x, d, z + 0.03), C["wood"])
    n = 0
    for k in range(4):
        z, u = k * (h - 0.03) / 4 + 0.03, -x + 0.05
        while u < x - 0.12 - 0.09 * ((k * 5) % 4):
            w = 0.09 + 0.03 * ((n * 7) % 3)
            M.box((u, 0.05, z), (u + w - 0.006, 0.24, z + 0.17 + 0.02 * ((n * 5) % 4)), C[("book1", "book2", "book3")[n % 3]], skip=("a",))
            u += w + (0.05 if n % 5 == 4 else 0)
            n += 1
    return M


def striker():
    """The fairground's strength tester, a child's size: a painted post, a bell on top."""
    M = H.PropMesh()
    M.box((-0.26, 0, 0), (0.26, 0.44, 0.1), C["wood_dk"])
    M.box((-0.17, 0.1, 0.1), (0.17, 0.2, 1.2), C["pack1"])
    M.box((-0.03, 0.2, 0.12), (0.03, 0.215, 1.12), C["black"])
    for k in range(5):
        M.box((0.05, 0.2, 0.2 + k * 0.17), (0.13, 0.206, 0.23 + k * 0.17), C["red"])
    M.box((-0.05, 0.215, 0.14), (0.05, 0.24, 0.2), C["steel"])
    M.tube([(1.2, 0.1), (1.24, 0.09), (1.3, 0.05), (1.32, 0.012)], 10, lambda k: C["brass"], axis_xy=(0, 0.15), cap0=C["brass"], cap1=C["brass"])
    return M


def _beast(M, col, lt, k, ears, tail):
    """Four legs, a body along +Y (the way it runs), `k` its size."""
    q = lambda *v: tuple(c * k for c in v)
    M.hexa([q(-0.05, -0.17, 0.13), q(0.05, -0.17, 0.13), q(0.055, 0.12, 0.13), q(-0.055, 0.12, 0.13),
            q(-0.045, -0.17, 0.24), q(0.045, -0.17, 0.24), q(0.045, 0.12, 0.26), q(-0.045, 0.12, 0.26)], col)
    M.hexa([q(-0.045, 0.1, 0.23), q(0.045, 0.1, 0.23), q(0.035, 0.24, 0.24), q(-0.035, 0.24, 0.24),
            q(-0.045, 0.1, 0.34), q(0.045, 0.1, 0.34), q(0.03, 0.22, 0.31), q(-0.03, 0.22, 0.31)], col)
    M.box(q(-0.022, 0.22, 0.24), q(0.022, 0.25 + 0.03 * ears, 0.275), lt)
    for x, y, lean in ((-0.035, 0.09, 0.08), (0.035, 0.09, 0.05), (-0.035, -0.14, -0.08), (0.035, -0.14, -0.05)):
        _bar(M, q(x, y, 0.15), q(x, y + lean, 0.0), 0.014 * k, lt if y > 0 else col)
    for s in (-1, 1):
        if ears:
            M.box(q(*sorted((s * 0.045, s * 0.055)), 0)[:1] + q(0.11, 0.22), q(*sorted((s * 0.045, s * 0.055)), 0)[1:2] + q(0.16, 0.33), lt)
        else:
            M.hexa([q(s * 0.03 - 0.014, 0.12, 0.33), q(s * 0.03 + 0.014, 0.12, 0.33), q(s * 0.03 + 0.014, 0.135, 0.33), q(s * 0.03 - 0.014, 0.135, 0.33),
                    q(s * 0.032 - 0.002, 0.12, 0.385), q(s * 0.032 + 0.002, 0.12, 0.385), q(s * 0.032 + 0.002, 0.125, 0.385), q(s * 0.032 - 0.002, 0.125, 0.385)], col)
    _bar(M, q(0, -0.16, 0.22), q(0, -0.3, tail), 0.012 * k, col)


def cat():
    M = H.PropMesh()
    _beast(M, C["fur"], C["fur_lt"], 1.0, 0, 0.36)
    return M


def dog():
    M = H.PropMesh()
    _beast(M, C["dog"], C["dog_lt"], 1.45, 1, 0.3)
    return M


# Shepherd. A post, and beside it (x -0.16) what the leader holds up, its grip at 1.0 m.
def crossing():
    """The crossing guard's post, their vest left on it."""
    M = H.PropMesh()
    M.tube([(0.0, 0.17), (0.05, 0.15), (0.07, 0.04)], 10, lambda k: C["black"], cap1=C["black"])
    _leg(M, 0, 0, 0.07, 1.3, C["steel"], 0.02)
    M.box((-0.17, -0.02, 1.2), (0.17, 0.02, 1.23), C["wood"])
    for y in (-0.035, 0.035):
        M.box((-0.19, y - 0.008, 0.68), (0.19, y + 0.008, 1.22), C["orange"])
        for a, b in ((0.8, 0.85), (0.94, 0.99)):
            M.box((-0.192, y - 0.01, a), (0.192, y + 0.01, b), C["lime"])
        for x in (-0.1, 0.1):
            M.box((x - 0.022, y - 0.01, 0.68), (x + 0.022, y + 0.01, 1.22), C["lime"])
    return M


def paddle():
    M = H.PropMesh()
    M.box((-0.014, -0.012, -0.1), (0.014, 0.012, 0.16), C["wood"])
    t = 0.0075
    q = [(0.17 / math.cos(math.pi / 8) * math.cos(math.pi / 8 + k * math.pi / 4), 0.3 + 0.17 / math.cos(math.pi / 8) * math.sin(math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    M.face([(x, t, z) for x, z in q], C["red"])
    M.face([(x, -t, z) for x, z in q[::-1]], C["red"])
    for k in range(8):
        (a, b), (c, d) = q[k], q[(k + 1) % 8]
        M.face([(a, -t, b), (c, -t, d), (c, t, d), (a, t, b)], C["plate"])
    return M


def tourpost():
    """MEET HERE: a post with a clipboard hung on it."""
    M = H.PropMesh()
    M.box((-0.17, -0.17, 0), (0.17, 0.17, 0.05), C["black"])
    _leg(M, 0, 0, 0.05, 1.25, C["brass"], 0.018)
    M.box((-0.13, 0.02, 0.8), (0.13, 0.032, 1.16), C["bark"])
    M.box((-0.13, -0.032, 0.8), (0.13, -0.02, 1.16), C["bark"])
    M.box((-0.04, -0.04, 1.14), (0.04, 0.04, 1.18), C["steel"])
    M.tube([(1.25, 0.03), (1.29, 0.03)], 6, lambda k: C["brass"], cap1=C["brass"])
    return M


def flag():
    M = H.PropMesh()
    M.box((-0.009, -0.009, -0.12), (0.009, 0.009, 0.62), C["wood"])
    M.box((0.009, -0.004, 0.34), (0.35, 0.004, 0.6), C["pack1"])
    return M


def pegs():
    """A row of children's pegs on a stand, three little rucksacks still on them."""
    M = H.PropMesh()
    for x in (-0.4, 0.4):
        _leg(M, x, 0, 0, 1.15, C["wood"], 0.02)
        M.box((x - 0.02, -0.2, 0), (x + 0.02, 0.2, 0.03), C["wood_dk"])
    M.box((-0.44, -0.02, 1.02), (0.44, 0.02, 1.3), C["wood"])
    for x, col in ((-0.02, "pack1"), (0.17, "pack2"), (0.36, "pack3")):
        M.box((x - 0.075, 0.03, 0.68), (x + 0.075, 0.13, 0.94), C[col])
        M.box((x - 0.055, 0.13, 0.7), (x + 0.055, 0.155, 0.82), C[col])
        M.box((x - 0.012, 0.03, 0.94), (x + 0.012, 0.05, 1.03), C[col])
    return M


def rope():
    """A walking rope: a leader's stick with a paper sun on it, and the rope with its coloured loops hanging down."""
    M = H.PropMesh()
    M.box((-0.012, -0.012, -0.1), (0.012, 0.012, 0.3), C["wood"])
    M.tube([(-0.006, 0.11), (0.006, 0.11)], 10, lambda k: C["pack1"], cap0=C["pack1"], cap1=C["pack1"])
    for i in range(len(M.verts) - 20, len(M.verts)):          # (the disc stood on edge, up the stick)
        v = M.verts[i]
        M.verts[i] = v.__class__((v.x, v.z, v.y + 0.36))
    p = [(0.012, 0.0, 0.22), (0.09, 0.0, 0.1), (0.13, 0.0, -0.1), (0.15, 0.0, -0.3), (0.15, 0.0, -0.5)]
    for k in range(4):
        _bar(M, p[k], p[k + 1], 0.007, C["plate"])
        x, y, z = p[k + 1]
        M.box((x - 0.03, -0.008, z - 0.05), (x + 0.03, 0.008, z), C[("red", "pack2", "lime", "pack3")[k]])
    return M


BUILD = {f.__name__: f for f in (
    table, stall, plinth, box, shirts, crate, cashbox, sheet, slip, shirt, beer,
    phone, receiver, gurney, mic, supper, easel, mapboard, bookstand, pin, plaque, helmet, wall, chair, leaf,
    recorder, reel, tent, bench, case, caselid, key, newsbox, shelves, striker, cat, dog, crossing, paddle, tourpost, flag, pegs, rope)}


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
