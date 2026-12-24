"""Midnight Shift: the props of the survivors' scenes (Blender 5.3). docs/EVENT_SCENES.md.

A sixth file of event props (public/models/props/survivor-props.glb, <= 150 KB), same rules and tools as make_event_props.py.
Wounded Deputy: `armband` (the bandage: round an upper arm, along it), `gauze` (the roll in the hand), `walkie` (his radio, on its
back on the ground), `pew` and `counter` (what he's sat against; their near face at y 0, away from it -Y).

The other survivors: what is behind or round them (near face at y 0), what they wear (`slats`, `cap`, `stole`, `mask`, `cuffs`,
`jailtag`: about the bone they hang on), and what is handled (`kitbox`, `kitlid`, `docbag`, `flask`). `beam` and `trunk` lie along X
about their middle; `creeper` and `sedan` are lengthways to whoever kneels at them; `leaf` hangs from its hinge at x 0.

  blender --background --factory-startup --python make_survivor_props.py -- [--stands] [--glb out.glb]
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
C = K.palette(gauze="#c9c4b4", gauze_dk="#a8a294", black="#1c1d20", dark="#0a090a", grey="#5a5e62", lamp="#6a1c18", oak="#5e3e28", oak_dk="#3e281a", oak_lt="#76523a", top="#8a6a48", brass="#b8923e",
              white="#d8d6cc", white_dk="#a8a69c", green="#2f6a4a", brick="#74483c", brick_dk="#543229", steel="#8a8f94", steel_dk="#54595e", tyre="#17181a",
              paint="#6a2f2c", paint_dk="#4a201e", window="#28343a", rust="#7a4a30", cloth="#8c8a80", purple="#4a2c5c", gold="#b09040", leather="#3a2820",
              leather_lt="#55392a", bark="#4a3a2c", bark_dk="#33281e", cut="#a88a5c", plaster="#a8a294", sofa="#5a5a44", sofa_dk="#444433", stripe="#a8842c",
              glass="#5a7a6a", navy="#2a3040", linen="#b8b4a8", picket="#b4b2a6", boiler="#44504c")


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


# ---- What they're sat against, or under, or beside. ------------------------------------------------------------------------------
def lowwall():
    M = H.PropMesh()
    for r in range(4):
        z, off = r * 0.17, 0.2 * (r % 2)
        for k in range(5):
            x0, x1 = max(-0.95, -0.95 + 0.4 * k - off), min(0.95, -0.95 + 0.4 * (k + 1) - off - 0.012)
            if x1 - x0 > 0.03:
                M.box((x0, -0.26, z), (x1, 0.0, z + 0.158), C["brick" if (r + k) % 3 else "brick_dk"])
    M.box((-0.98, -0.29, 0.68), (0.98, 0.03, 0.74), C["plaster"])
    return M


def bicycle():
    """On its side, where it threw them."""
    M = H.PropMesh()
    for cx in (-0.5, 0.5):
        n = 14
        for k in range(n):
            a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            E._bar(M, (cx + 0.31 * math.cos(a), 0.31 * math.sin(a), 0.05), (cx + 0.31 * math.cos(b), 0.31 * math.sin(b), 0.05), 0.014, C["tyre"])
        for k in range(3):
            a = math.pi * k / 3
            E._bar(M, (cx - 0.3 * math.cos(a), -0.3 * math.sin(a), 0.05), (cx + 0.3 * math.cos(a), 0.3 * math.sin(a), 0.05), 0.003, C["steel"])
    for a, b in (((-0.5, 0, 0.07), (-0.08, -0.02, 0.07)), ((-0.5, 0, 0.07), (-0.16, 0.38, 0.08)), ((-0.08, -0.02, 0.07), (-0.18, 0.44, 0.08)), ((-0.16, 0.36, 0.08), (0.32, 0.4, 0.08)), ((-0.08, -0.02, 0.07), (0.32, 0.36, 0.08)), ((0.5, 0, 0.07), (0.3, 0.48, 0.08))):
        E._bar(M, a, b, 0.016, C["green"])
    E._bar(M, (0.3, 0.48, 0.02), (0.3, 0.48, 0.3), 0.012, C["steel"])
    M.box((-0.3, 0.42, 0.05), (-0.08, 0.48, 0.13), C["leather"])
    return M


def gatepost():
    """The cemetery's: a post, and one leaf of the gate against it."""
    M = H.PropMesh()
    M.box((0.0, -0.44, 0.0), (0.44, 0.0, 1.5), C["brick"])
    for z in (0.3, 0.72, 1.14):
        M.box((-0.006, -0.446, z), (0.446, 0.006, z + 0.03), C["brick_dk"])
    M.box((-0.05, -0.49, 1.5), (0.49, 0.05, 1.6), C["plaster"])
    for k in range(6):
        x = -0.1 - 0.16 * k
        M.box((x - 0.012, -0.24, 0.06), (x + 0.012, -0.216, 1.42), C["black"], skip=("a",))
        M.tube([(1.42, 0.022), (1.52, 0.001)], 4, lambda q: C["black"], axis_xy=(x, -0.228))
    for z in (0.16, 1.24):
        M.box((-0.95, -0.245, z), (0.0, -0.21, z + 0.035), C["black"])
    return M


def workbench():
    """Room for somebody under it. Its near edge at y 0."""
    M = H.PropMesh()
    M.box((-0.85, -0.8, 0.98), (0.85, 0.0, 1.05), C["top"])
    for x in (-0.82, 0.74):
        for y in (-0.76, -0.12):
            M.box((x, y, 0.0), (x + 0.08, y + 0.08, 0.98), C["oak"])
    M.box((-0.76, -0.78, 0.2), (0.76, -0.74, 0.98), C["oak_dk"])
    M.box((-0.6, -0.5, 1.05), (-0.25, -0.2, 1.22), C["green"])
    M.box((0.2, -0.6, 1.05), (0.28, -0.3, 1.1), C["steel_dk"])
    M.tube([(1.05, 0.05), (1.2, 0.05)], 8, lambda k: C["rust"], axis_xy=(0.55, -0.3), cap1=C["rust"])
    return M


def stallbench():
    """A market table, its cloth down at the back and the sides."""
    M = H.PropMesh()
    M.box((-0.9, -0.82, 0.98), (0.9, 0.02, 1.02), C["linen"])
    for k in range(9):
        x = -0.9 + 0.2 * k
        M.box((x, -0.83, 0.18), (x + 0.2, -0.82, 1.0), C["green" if k % 2 else "linen"])
    for s in (-0.9, 0.89):
        for k in range(3):
            y = -0.82 + 0.2 * k
            M.box((s, y, 0.3), (s + 0.01, y + 0.2, 1.0), C["green" if k % 2 else "linen"])
    for x in (-0.86, 0.8):
        for y in (-0.78, -0.08):
            M.box((x, y, 0.0), (x + 0.05, y + 0.05, 0.98), C["steel_dk"])
    M.box((-0.5, -0.6, 1.02), (-0.05, -0.25, 1.14), C["cut"])
    M.box((0.25, -0.5, 1.02), (0.6, -0.2, 1.1), C["rust"])
    return M


def spilled():
    """A chair on its back, papers everywhere."""
    M = H.PropMesh()
    M.box((-0.72, -0.5, 0.02), (-0.3, -0.05, 0.06), C["oak"])
    M.box((-0.72, -0.09, 0.02), (-0.3, -0.05, 0.46), C["oak_lt"])
    for x in (-0.72, -0.34):
        for z in (0.03, 0.4):
            M.box((x, -0.06, z), (x + 0.04, 0.36, z + 0.04), C["oak_dk"])
    for k, (x, y, r) in enumerate(((0.3, 0.1, 0.4), (0.52, -0.3, -0.5), (0.05, -0.45, 1.1), (0.7, 0.2, 0.2), (-0.1, 0.05, -0.9), (0.4, -0.6, 0.1))):
        E._flat(M, x, y, 0.004 + 0.002 * k, 0.1, 0.14, r, C["white" if k % 2 else "linen"])
    return M


def bins():
    M = H.PropMesh()
    M.tube([(0.0, 0.21), (0.04, 0.22), (0.62, 0.25), (0.64, 0.26)], 12, lambda k: C["steel_dk" if k == 2 else "steel"], axis_xy=(0.55, -0.3), cap0=C["steel_dk"])
    M.tube([(0.64, 0.27), (0.7, 0.2), (0.72, 0.03)], 12, lambda k: C["steel"], axis_xy=(0.55, -0.3), cap1=C["steel_dk"])
    n = 12
    ring = lambda x, r: [(x, -0.25 + r * math.cos(2 * math.pi * k / n), 0.25 + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    a, b = ring(-0.95, 0.21), ring(-0.32, 0.25)
    for k in range(n):
        M.face([a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]], C["steel"])
    M.face(a, C["steel_dk"])
    M.face(ring(-0.9, 0.2)[::-1], C["black"])
    for k, (x, y, w) in enumerate(((-0.1, -0.2, 0.09), (0.08, 0.1, 0.06), (-0.2, 0.12, 0.07), (0.15, -0.4, 0.05))):
        M.box((x, y, 0), (x + w, y + w * 1.3, w), C["cut" if k % 2 else "linen"])
    return M


def trolley():
    M = H.PropMesh()
    for z in (0.3, 0.84):
        M.box((-0.36, -0.5, z), (0.36, -0.06, z + 0.02), C["steel"])
    for x in (-0.36, 0.34):
        for y in (-0.5, -0.08):
            M.box((x, y, 0.06), (x + 0.02, y + 0.02, 0.92), C["steel_dk"])
            M.box((x - 0.01, y - 0.02, 0.0), (x + 0.03, y + 0.04, 0.06), C["black"])
    M.box((-0.3, -0.42, 0.86), (-0.02, -0.16, 0.92), C["white"])
    for x in (0.08, 0.16, 0.24):
        M.tube([(0.86, 0.026), (0.95, 0.026), (0.97, 0.014)], 7, lambda k: C["glass"], axis_xy=(x, -0.3), cap1=C["white"])
    M.box((-0.28, -0.44, 0.32), (0.2, -0.12, 0.44), C["linen"])
    return M


def busstop():
    """A bench, and the sign over it."""
    M = settle()
    M.box((0.9, -0.44, 0.0), (0.95, -0.39, 2.3), C["steel_dk"])
    M.box((0.72, -0.43, 1.86), (1.13, -0.4, 2.26), C["navy"])
    M.box((0.75, -0.402, 1.9), (1.1, -0.394, 2.22), C["white"])
    M.box((0.82, -0.396, 1.98), (1.03, -0.39, 2.14), C["navy"])
    return M


def settle():
    """Slats and iron: sat on facing them. The seat's front edge at y 0, 0.46 up."""
    M = H.PropMesh()
    for k in range(4):
        M.box((-0.9, -0.46 + 0.115 * k, 0.42), (0.9, -0.46 + 0.115 * k + 0.1, 0.455), C["oak" if k % 2 else "oak_lt"])
    for k in range(3):
        M.box((-0.9, -0.54 - 0.02 * k, 0.56 + 0.13 * k), (0.9, -0.51 - 0.02 * k, 0.67 + 0.13 * k), C["oak" if k % 2 else "oak_lt"])
    for x in (-0.8, 0.74):
        M.box((x, -0.46, 0.0), (x + 0.06, -0.4, 0.42), C["black"])
        M.box((x, -0.08, 0.0), (x + 0.06, -0.02, 0.42), C["black"])
        M.hexa([(x, -0.54, 0.4), (x + 0.06, -0.54, 0.4), (x + 0.06, -0.5, 0.4), (x, -0.5, 0.4), (x, -0.6, 0.95), (x + 0.06, -0.6, 0.95), (x + 0.06, -0.56, 0.95), (x, -0.56, 0.95)], C["black"])
    return M


def sofa():
    M = H.PropMesh()
    M.box((-0.9, -0.72, 0.08), (0.9, 0.0, 0.3), C["sofa_dk"])
    for x in (-0.74, 0.01):
        M.box((x, -0.52, 0.3), (x + 0.73, 0.02, 0.455), C["sofa"])
    M.box((-0.9, -0.8, 0.08), (0.9, -0.52, 0.92), C["sofa"])
    for x in (-0.95, 0.75):
        M.box((x, -0.76, 0.08), (x + 0.2, 0.0, 0.64), C["sofa_dk"])
    for x in (-0.86, 0.8):
        M.box((x, -0.1, 0.0), (x + 0.06, -0.04, 0.08), C["oak_dk"])
    return M


def picket():
    """A front fence and its letterbox."""
    M = H.PropMesh()
    for k in range(8):
        x = -0.95 + 0.2 * k
        M.box((x, -0.03, 0.0), (x + 0.11, 0.0, 0.82), C["picket"])
        M.hexa([(x, -0.03, 0.82), (x + 0.11, -0.03, 0.82), (x + 0.11, 0, 0.82), (x, 0, 0.82), (x + 0.05, -0.03, 0.9), (x + 0.06, -0.03, 0.9), (x + 0.06, 0, 0.9), (x + 0.05, 0, 0.9)], C["picket"])
    for z in (0.2, 0.62):
        M.box((-0.98, -0.07, z), (0.62, -0.03, z + 0.07), C["white_dk"])
    M.box((0.8, -0.1, 0.0), (0.88, -0.02, 1.02), C["oak_dk"])
    M.box((0.73, -0.24, 1.02), (0.95, 0.16, 1.24), C["steel_dk"])
    M.box((0.95, -0.1, 1.14), (0.965, 0.06, 1.18), C["lamp"])
    return M


def dresser():
    """A hall stand with a mirrorless back, coats on it: somebody's home."""
    M = H.PropMesh()
    M.box((-0.5, -0.36, 0.0), (0.5, 0.0, 0.5), C["oak"])
    M.box((-0.5, -0.36, 0.5), (0.5, -0.31, 1.9), C["oak_dk"])
    M.box((-0.56, -0.38, 1.9), (0.56, -0.2, 1.96), C["oak_lt"])
    for x in (-0.24, 0.02, 0.26):
        M.box((x, -0.31, 1.62), (x + 0.03, -0.22, 1.65), C["brass"])
    M.hexa([(-0.36, -0.3, 0.86), (-0.08, -0.3, 0.86), (-0.08, -0.17, 0.86), (-0.36, -0.17, 0.86), (-0.28, -0.3, 1.64), (-0.17, -0.3, 1.64), (-0.17, -0.22, 1.64), (-0.28, -0.22, 1.64)], C["navy"])
    M.hexa([(0.12, -0.3, 0.95), (0.42, -0.3, 0.95), (0.42, -0.18, 0.95), (0.12, -0.18, 0.95), (0.22, -0.3, 1.64), (0.33, -0.3, 1.64), (0.33, -0.23, 1.64), (0.22, -0.23, 1.64)], C["rust"])
    M.box((-0.4, -0.02, 0.1), (0.4, 0.006, 0.42), C["oak_dk"])
    return M


def roadblock():
    M = H.PropMesh()
    for z in (0.5, 0.82):
        for k in range(6):
            x = -0.9 + 0.3 * k
            M.box((x, -0.05, z), (x + 0.3, 0.0, z + 0.2), C["stripe" if k % 2 else "white"])
    for x in (-0.75, 0.68):
        for s in (-1, 1):
            M.hexa([(x, -0.025 + s * 0.3 - 0.03, 0.0), (x + 0.07, -0.025 + s * 0.3 - 0.03, 0.0), (x + 0.07, -0.025 + s * 0.3 + 0.03, 0.0), (x, -0.025 + s * 0.3 + 0.03, 0.0),
                    (x, -0.07, 1.06), (x + 0.07, -0.07, 1.06), (x + 0.07, -0.05, 1.06), (x, -0.05, 1.06)], C["oak"])
    M.tube([(1.06, 0.07), (1.2, 0.07), (1.24, 0.03)], 8, lambda k: C["lamp"], axis_xy=(-0.7, -0.05), cap1=C["lamp"])
    return M


def lockers():
    M = H.PropMesh()
    M.box((-0.8, -0.46, 0.0), (0.8, 0.0, 1.85), C["steel_dk"])
    for k in range(4):
        x = -0.79 + 0.397 * k
        M.box((x, 0.0, 0.06), (x + 0.385, 0.014, 1.81), C["boiler"])
        for q in range(3):
            M.box((x + 0.1, 0.014, 1.55 + q * 0.06), (x + 0.28, 0.017, 1.575 + q * 0.06), C["black"])
        M.box((x + 0.32, 0.014, 0.95), (x + 0.35, 0.04, 1.08), C["steel"])
    return M


def cot():
    """A bed somebody has just got out of. Its foot at y 0."""
    M = H.PropMesh()
    for y in (-0.05, -1.95):
        for x in (-0.46, 0.42):
            M.box((x, y, 0.0), (x + 0.04, y + 0.04, 0.6 if y > -1 else 0.95), C["steel_dk"])
        M.box((-0.46, y, 0.5 if y > -1 else 0.85), (0.46, y + 0.03, 0.54 if y > -1 else 0.89), C["steel_dk"])
    M.box((-0.45, -1.92, 0.28), (0.45, -0.06, 0.48), C["linen"])
    M.box((-0.3, -1.88, 0.48), (0.3, -1.5, 0.57), C["white"])
    M.hexa([(-0.47, -1.3, 0.36), (0.1, -1.0, 0.5), (0.47, -0.1, 0.5), (-0.47, -0.1, 0.36), (-0.46, -1.25, 0.52), (0.05, -0.98, 0.6), (0.46, -0.12, 0.55), (-0.46, -0.12, 0.52)], C["navy"])
    return M


def lamppost():
    M = H.PropMesh()
    M.tube([(0.0, 0.13), (0.1, 0.12), (0.3, 0.06), (2.7, 0.045)], 8, lambda k: C["black"], axis_xy=(0.0, -0.13))
    M.hexa([(-0.1, -0.23, 2.7), (0.1, -0.23, 2.7), (0.1, -0.03, 2.7), (-0.1, -0.03, 2.7), (-0.16, -0.29, 3.05), (0.16, -0.29, 3.05), (0.16, 0.03, 3.05), (-0.16, 0.03, 3.05)], C["stripe"])
    M.tube([(3.05, 0.25), (3.2, 0.05)], 4, lambda k: C["black"], axis_xy=(0.0, -0.13), cap0=C["black"], cap1=C["black"], phase=math.pi / 4)
    return M


# ---- Trapped: what came down on them. --------------------------------------------------------------------------------------------
def beam():
    M = H.PropMesh()
    M.box((-1.15, -0.09, -0.1), (0.95, 0.09, 0.1), C["oak"])
    M.hexa([(0.95, -0.09, -0.1), (0.95, 0.09, -0.1), (0.95, 0.09, 0.1), (0.95, -0.09, 0.1), (1.2, -0.02, -0.06), (1.12, 0.07, -0.05), (1.28, 0.05, 0.03), (1.1, -0.06, 0.08)], C["cut"])
    for x in (-0.9, -0.2, 0.5):
        M.box((x, -0.095, -0.105), (x + 0.03, 0.095, 0.105), C["oak_dk"])
    return M


def trunk():
    M = H.PropMesh()
    n, rows = 9, ((-1.3, 0.13), (-0.6, 0.15), (0.1, 0.14), (0.9, 0.11), (1.25, 0.08))
    ring = [[(x, r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)] for x, r in rows]
    for q in range(len(rows) - 1):
        for k in range(n):
            M.face([ring[q][k], ring[q + 1][k], ring[q + 1][(k + 1) % n], ring[q][(k + 1) % n]], C["bark" if (k + q) % 3 else "bark_dk"])
    M.face(ring[0], C["cut"])
    M.face(ring[-1][::-1], C["cut"])
    for a, b, r in (((0.5, 0, 0.1), (0.85, 0.3, 0.6), 0.03), ((0.85, 0.3, 0.6), (0.8, 0.45, 0.95), 0.016), ((0.85, 0.3, 0.6), (1.15, 0.35, 0.85), 0.014), ((-0.7, 0, 0.1), (-0.95, -0.25, 0.5), 0.026), ((-0.95, -0.25, 0.5), (-1.25, -0.2, 0.75), 0.014)):
        E._bar(M, a, b, r, C["bark_dk"])
    return M


def rubble():
    """Broken plaster and brick in two heaps, a way through between them."""
    M = H.PropMesh()
    seed = 5
    def rnd(a, b):
        nonlocal seed
        seed = (seed * 16807) % 2147483647
        return a + (b - a) * (seed % 10007) / 10007
    for k in range(20):
        s = -1 if k % 2 else 1
        x, y, r = s * rnd(0.55, 1.15), rnd(-0.35, 0.35), rnd(0.07, 0.17)
        z = 0 if k < 12 else 0.12
        q = [(x + r * math.cos(a) * rnd(0.8, 1.2), y + r * math.sin(a) * rnd(0.8, 1.2)) for a in (0.3, 1.9, 3.4, 5.0)]
        M.hexa([(a, b, z) for a, b in q] + [(x + (a - x) * 0.6, y + (b - y) * 0.7, z + r * 1.1) for a, b in q], C[("plaster", "brick", "white_dk", "brick_dk")[k % 4]])
    return M


# ---- What they wear. --------------------------------------------------------------------------------------------------------------
def slats():
    """A splint: two slats either side of a shin, bound twice. About a lower leg's middle, the leg along Z."""
    M = H.PropMesh()
    for s in (-1, 1):
        M.box((s * 0.066 - 0.008, -0.022, -0.17), (s * 0.066 + 0.008, 0.022, 0.17), C["cut"])
    for z in (-0.09, 0.08):
        M.tube([(z - 0.03, 0.074), (z - 0.026, 0.079), (z + 0.026, 0.079), (z + 0.03, 0.074)], 10, lambda k: C["gauze_dk" if k != 1 else "gauze"])
    return M


def cap():
    """A nurse's: a folded band across the top of the head, its front to +Y... turned by the game."""
    M = H.PropMesh()
    M.hexa([(-0.085, -0.03, 0.0), (0.085, -0.03, 0.0), (0.07, 0.05, 0.0), (-0.07, 0.05, 0.0), (-0.105, -0.055, 0.07), (0.105, -0.055, 0.07), (0.06, 0.05, 0.05), (-0.06, 0.05, 0.05)], C["white"])
    M.box((-0.016, -0.055, 0.03), (0.016, -0.046, 0.04), C["lamp"])
    M.box((-0.005, -0.055, 0.02), (0.005, -0.046, 0.052), C["lamp"])
    return M


def stole():
    """Round the neck and down the front, to -Y of the chest."""
    M = H.PropMesh()
    for s in (-1, 1):
        pts = [(s * 0.1, 0.06, 0.29), (s * 0.115, -0.05, 0.275), (s * 0.1, -0.125, 0.18), (s * 0.085, -0.155, 0.02), (s * 0.08, -0.15, -0.16), (s * 0.08, -0.145, -0.24)]
        for (a, b, c), (d, e, f) in zip(pts, pts[1:]):
            M.hexa([(a - 0.034, b, c), (a + 0.034, b, c), (a + 0.034, b + 0.012, c), (a - 0.034, b + 0.012, c), (d - 0.034, e, f), (d + 0.034, e, f), (d + 0.034, e + 0.012, f), (d - 0.034, e + 0.012, f)], C["purple"])
        M.box((s * 0.08 - 0.006, -0.156, -0.2), (s * 0.08 + 0.006, -0.146, -0.13), C["gold"])
        M.box((s * 0.08 - 0.02, -0.156, -0.165), (s * 0.08 + 0.02, -0.146, -0.153), C["gold"])
    return M


def mask():
    """A sleep mask, pushed up on the forehead."""
    M = H.PropMesh()
    for s in (-1, 1):
        M.hexa([(s * 0.002, -0.004, -0.02), (s * 0.075, 0.03, -0.022), (s * 0.075, 0.036, -0.022), (s * 0.002, 0.004, -0.02), (s * 0.002, -0.004, 0.022), (s * 0.075, 0.03, 0.026), (s * 0.075, 0.036, 0.026), (s * 0.002, 0.004, 0.022)], C["navy"])
    return M


def cuffs():
    """One bracelet, about a wrist, the arm along Z. (The chain is the game's.)"""
    M = H.PropMesh()
    M.tube([(-0.011, 0.036), (-0.011, 0.043), (0.011, 0.043), (0.011, 0.036), (-0.011, 0.036)], 12, lambda k: C["steel"])
    M.box((-0.012, 0.036, -0.016), (0.012, 0.058, 0.016), C["steel_dk"])
    return M


def jailtag():
    """His number, stitched across the chest."""
    M = H.PropMesh()
    xs = (-0.13, -0.07, 0.0, 0.07, 0.13)
    ys = (0.028, 0.006, 0.0, 0.006, 0.028)
    for k in range(4):
        M.hexa([(xs[k], ys[k], -0.055), (xs[k + 1], ys[k + 1], -0.055), (xs[k + 1], ys[k + 1] + 0.01, -0.055), (xs[k], ys[k] + 0.01, -0.055), (xs[k], ys[k], 0.055), (xs[k + 1], ys[k + 1], 0.055), (xs[k + 1], ys[k + 1] + 0.01, 0.055), (xs[k], ys[k] + 0.01, 0.055)], C["stripe"])
    return M


# ---- What changes hands, or stands about. ---------------------------------------------------------------------------------------------
def kitbox():
    M = H.PropMesh()
    M.box((-0.17, -0.1, 0.0), (0.17, 0.1, 0.14), C["white"])
    M.box((-0.155, -0.085, 0.13), (0.155, 0.085, 0.142), C["navy"])
    M.box((-0.05, 0.1, 0.055), (0.05, 0.103, 0.085), C["green"])
    M.box((-0.015, 0.1, 0.02), (0.015, 0.103, 0.12), C["green"])
    for x in (-0.09, 0.0, 0.08):
        M.box((x, -0.05, 0.142), (x + 0.05, 0.03, 0.156), C["gauze"])
    return M


def kitlid():
    """Hinged along its back edge (x), closed: it lies toward +Y."""
    M = H.PropMesh()
    M.box((-0.172, 0.0, 0.0), (0.172, 0.204, 0.04), C["white"])
    M.box((-0.05, 0.075, 0.04), (0.05, 0.125, 0.043), C["green"])
    M.box((-0.018, 0.045, 0.04), (0.018, 0.155, 0.043), C["green"])
    return M


def docbag():
    """Held by its handle (the origin), or stood 0.3 up."""
    M = H.PropMesh()
    M.hexa([(-0.2, -0.09, -0.3), (0.2, -0.09, -0.3), (0.2, 0.09, -0.3), (-0.2, 0.09, -0.3), (-0.18, -0.03, -0.07), (0.18, -0.03, -0.07), (0.18, 0.03, -0.07), (-0.18, 0.03, -0.07)], C["leather"])
    M.box((-0.185, -0.034, -0.085), (0.185, 0.034, -0.06), C["brass"])
    M.box((-0.205, -0.094, -0.3), (0.205, 0.094, -0.27), C["leather_lt"])
    for a, b in (((-0.07, 0, -0.06), (-0.05, 0, 0.0)), ((-0.05, 0, 0.0), (0.05, 0, 0.0)), ((0.05, 0, 0.0), (0.07, 0, -0.06))):
        E._bar(M, a, b, 0.009, C["leather_lt"])
    return M


def flask():
    M = H.PropMesh()
    M.tube([(0.0, 0.034), (0.15, 0.036), (0.2, 0.014), (0.26, 0.013)], 9, lambda k: C["glass"], cap0=C["glass"], cap1=C["black"])
    M.tube([(0.04, 0.0365), (0.13, 0.0372)], 9, lambda k: C["linen"])
    return M


def placard():
    M = H.PropMesh()
    M.box((-0.022, -0.05, 0.0), (0.022, -0.02, 1.5), C["oak_lt"])
    M.box((-0.34, -0.02, 0.95), (0.34, 0.0, 1.5), C["white"])
    return M


def pulpit():
    """What he preaches from: a step 0.3 up, its rail behind him."""
    M = H.PropMesh()
    M.box((-0.45, -0.75, 0.0), (0.45, 0.0, 0.3), C["oak"])
    M.box((-0.47, -0.77, 0.27), (0.47, 0.02, 0.302), C["oak_lt"])
    for x in (-0.45, 0.4):
        M.box((x, -0.75, 0.3), (x + 0.05, -0.7, 1.25), C["oak_dk"])
    M.box((-0.5, -0.78, 1.25), (0.5, -0.66, 1.31), C["oak_lt"])
    M.box((-0.4, -0.74, 0.3), (0.4, -0.72, 1.25), C["oak"])
    return M


def soapbox():
    M = H.PropMesh()
    for k in range(4):
        M.box((-0.32, -0.62 + 0.157 * k, 0.27), (0.32, -0.62 + 0.157 * k + 0.145, 0.3), C["cut"])
    for y in (-0.62, -0.02):
        for z in (0.02, 0.15):
            M.box((-0.32, y, z), (0.32, y + 0.02, z + 0.11), C["cut" if z < 0.1 else "oak_lt"])
    for x in (-0.32, 0.3):
        M.box((x, -0.62, 0.0), (x + 0.02, 0.0, 0.26), C["oak_lt"])
    return M


def altar():
    M = H.PropMesh()
    M.box((-0.8, -0.6, 0.0), (0.8, 0.0, 0.94), C["plaster"])
    M.box((-0.86, -0.66, 0.94), (0.86, 0.05, 1.0), C["white"])
    M.box((-0.42, 0.0, 0.36), (0.42, 0.055, 0.99), C["white"])
    M.box((-0.42, 0.0, 0.33), (0.42, 0.056, 0.37), C["gold"])
    M.box((-0.12, -0.42, 1.0), (0.12, -0.24, 1.05), C["brass"])
    M.box((-0.022, -0.35, 1.05), (0.022, -0.31, 1.62), C["brass"])
    M.box((-0.16, -0.35, 1.38), (0.16, -0.31, 1.425), C["brass"])
    M.box((0.35, -0.45, 1.0), (0.62, -0.2, 1.05), C["leather"])
    return M


def homealtar():
    """A side table with a cloth, a cross on the wall behind it."""
    M = H.PropMesh()
    M.box((-0.55, -0.42, 0.74), (0.55, 0.0, 0.78), C["oak_lt"])
    M.box((-0.57, -0.44, 0.78), (0.57, 0.02, 0.79), C["linen"])
    M.box((-0.57, 0.01, 0.55), (0.57, 0.02, 0.79), C["linen"])
    for x in (-0.52, 0.47):
        for y in (-0.4, -0.06):
            M.box((x, y, 0.0), (x + 0.05, y + 0.05, 0.74), C["oak"])
    M.box((-0.025, -0.28, 0.79), (0.025, -0.24, 1.36), C["oak_dk"])
    M.box((-0.17, -0.28, 1.13), (0.17, -0.24, 1.18), C["oak_dk"])
    M.box((-0.09, -0.32, 0.79), (0.09, -0.2, 0.82), C["oak_dk"])
    M.box((0.2, -0.32, 0.79), (0.42, -0.12, 0.83), C["leather"])
    return M


def wayside():
    """A stone cross at the roadside."""
    M = H.PropMesh()
    M.box((-0.42, -0.62, 0.0), (0.42, 0.0, 0.18), C["plaster"])
    M.box((-0.28, -0.5, 0.18), (0.28, -0.12, 0.42), C["white_dk"])
    M.hexa([(-0.11, -0.4, 0.42), (0.11, -0.4, 0.42), (0.11, -0.22, 0.42), (-0.11, -0.22, 0.42), (-0.085, -0.38, 1.75), (0.085, -0.38, 1.75), (0.085, -0.24, 1.75), (-0.085, -0.24, 1.75)], C["plaster"])
    M.box((-0.36, -0.385, 1.2), (0.36, -0.235, 1.38), C["plaster"])
    return M


def sedan():
    """Seen from its side, up on two stands: 4.2 long (X), its near side at y 0, 0.5 clear underneath."""
    M = H.PropMesh()
    lo, hi, W_ = 0.5, 0.98, 1.66
    M.box((-2.05, -W_, lo), (2.05, 0.0, hi), C["paint"])
    M.box((-2.12, -W_ + 0.03, lo + 0.04), (2.12, -0.03, lo + 0.18), C["steel"])
    M.hexa([(-1.35, -W_ + 0.04, hi), (0.95, -W_ + 0.04, hi), (0.95, -0.04, hi), (-1.35, -0.04, hi), (-0.9, -W_ + 0.16, 1.5), (0.35, -W_ + 0.16, 1.5), (0.35, -0.16, 1.5), (-0.9, -0.16, 1.5)], C["paint_dk"])
    for x0, x1 in ((-1.0, -0.33), (-0.25, 0.48)):
        M.hexa([(x0 - 0.1 * (x0 < -0.5), -0.034, hi + 0.04), (x1 + 0.13 * (x1 > 0), -0.034, hi + 0.04), (x1 + 0.13 * (x1 > 0), -0.05, hi + 0.04), (x0 - 0.1 * (x0 < -0.5), -0.05, hi + 0.04), (x0 + 0.14 * (x0 < -0.5), -0.125, 1.45), (x1 - 0.14 * (x1 > 0), -0.125, 1.45), (x1 - 0.14 * (x1 > 0), -0.14, 1.45), (x0 + 0.14 * (x0 < -0.5), -0.14, 1.45)], C["window"])
    M.box((-1.0, 0.0, 0.88), (0.6, 0.008, 0.9), C["paint_dk"])
    M.box((-0.31, 0.0, lo + 0.03), (-0.295, 0.006, hi), C["paint_dk"])
    M.box((-0.5, 0.0, 0.84), (-0.37, 0.022, 0.87), C["steel"])
    for x in (-1.3, 1.3):
        for y in (-0.22, -W_ + 0.02):
            n, r = 14, 0.32
            a = [(x + r * math.cos(2 * math.pi * k / n), y + 0.2, 0.46 + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
            b = [(p[0], y, p[2]) for p in a]
            for k in range(n):
                M.face([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]], C["tyre"])
            M.face(a[::-1], C["tyre"])
            h = [(x + 0.17 * math.cos(2 * math.pi * k / 8), y + 0.206, 0.46 + 0.17 * math.sin(2 * math.pi * k / 8)) for k in range(8)]
            M.face(h[::-1], C["steel"])
    for x in (-0.82, 0.8):
        M.hexa([(x - 0.12, -0.5, 0.0), (x + 0.12, -0.5, 0.0), (x + 0.12, -0.26, 0.0), (x - 0.12, -0.26, 0.0), (x - 0.04, -0.42, 0.5), (x + 0.04, -0.42, 0.5), (x + 0.04, -0.34, 0.5), (x - 0.04, -0.34, 0.5)], C["lamp"])
    return M


def generator():
    """The building's old generator, on a frame: 0.5 clear underneath."""
    M = H.PropMesh()
    M.box((-1.1, -1.3, 0.5), (1.1, 0.0, 0.6), C["steel_dk"])
    M.box((-0.95, -1.2, 0.6), (0.2, -0.12, 1.4), C["boiler"])
    for k in range(5):
        M.box((-0.85 + 0.2 * k, -0.12, 0.74), (-0.77 + 0.2 * k, -0.105, 1.28), C["black"])
    M.box((0.28, -1.0, 0.6), (0.95, -0.2, 1.15), C["rust"])
    M.tube([(1.15, 0.07), (2.0, 0.07)], 8, lambda k: C["steel_dk"], axis_xy=(0.6, -0.6), cap1=C["black"])
    M.box((0.4, -0.2, 0.75), (0.8, -0.18, 1.0), C["white_dk"])
    for x in (-1.06, 0.98):
        for y in (-1.26, -0.12):
            M.box((x, y, 0.0), (x + 0.08, y + 0.08, 0.5), C["steel_dk"])
    return M


def creeper():
    """Under his back: 0.09 up, lengthways along Y."""
    M = H.PropMesh()
    M.box((-0.24, -0.72, 0.055), (0.24, 0.3, 0.09), C["oak_lt"])
    M.box((-0.17, -0.72, 0.09), (0.17, -0.46, 0.125), C["leather"])
    for x in (-0.2, 0.16):
        for y in (-0.68, 0.2):
            M.box((x, y, 0.0), (x + 0.04, y + 0.06, 0.055), C["black"])
    return M


def shopfront():
    """A doorway (x -0.45 to 0.45, 2.06 high), and boarded glass each side."""
    M = H.PropMesh()
    for s in (-1, 1):
        a, b = sorted((s * 0.45, s * 1.25))
        M.box((a, -0.12, 0.0), (b, 0.0, 0.7), C["oak"])
        M.box((a, -0.09, 0.7), (b, -0.05, 1.95), C["window"])
        M.box((a, -0.12, 1.95), (b, 0.0, 2.06), C["oak"])
        for z, t in ((0.85, 0.05), (1.2, -0.06), (1.58, 0.03)):
            M.hexa([(a, -0.05, z), (b, -0.05, z + t), (b, -0.02, z + t), (a, -0.02, z), (a, -0.05, z + 0.19), (b, -0.05, z + 0.19 + t), (b, -0.02, z + 0.19 + t), (a, -0.02, z + 0.19)], C["cut"])
        M.box((s * 0.45 - 0.04 * (s > 0) - 0.0, -0.14, 0.0), (s * 0.45 + 0.04 * (s < 0) + 0.0, 0.02, 2.06), C["oak_dk"])
    M.box((-1.3, -0.16, 2.06), (1.3, 0.05, 2.4), C["green"])
    return M


def shopleaf():
    """Its door, hung at x 0, 0.81 wide: glass, with a blind down behind it."""
    M = H.PropMesh()
    M.box((0.0, -0.09, 0.02), (0.81, -0.05, 0.75), C["green"])
    M.box((0.0, -0.09, 0.75), (0.1, -0.05, 2.04), C["green"])
    M.box((0.71, -0.09, 0.75), (0.81, -0.05, 2.04), C["green"])
    M.box((0.1, -0.09, 1.9), (0.71, -0.05, 2.04), C["green"])
    M.box((0.1, -0.08, 0.75), (0.71, -0.066, 1.9), C["linen"])
    for z in (1.0, 1.2, 1.4, 1.6):
        M.box((0.1, -0.066, z), (0.71, -0.064, z + 0.012), C["white_dk"])
    M.box((0.73, -0.05, 0.95), (0.78, 0.0, 1.0), C["brass"])
    return M


def doorway():
    """A frame in a bit of wall, the lintel gone."""
    M = H.PropMesh()
    for s in (-1, 1):
        a, b = sorted((s * 0.55, s * 1.2))
        M.box((a, -0.16, 0.0), (b, 0.0, 2.1), C["plaster"])
        c, d = sorted((s * 0.49, s * 0.57))
        M.box((c, -0.18, 0.0), (d, 0.02, 2.1), C["oak"])
        M.box((a, 0.0, 0.0), (b, 0.015, 0.14), C["oak_dk"])
        x = s * 0.9
        M.hexa([(a, -0.16, 2.1), (b, -0.16, 2.1), (b, 0, 2.1), (a, 0, 2.1), (x - 0.12, -0.16, 2.26), (x + 0.1, -0.16, 2.34), (x + 0.1, 0, 2.34), (x - 0.12, 0, 2.26)], C["brick"])
    return M


ALSO = (lowwall, bicycle, gatepost, workbench, stallbench, spilled, bins, trolley, busstop, settle, sofa, picket, dresser, roadblock, lockers, cot, lamppost,
        beam, trunk, rubble, slats, cap, stole, mask, cuffs, jailtag, kitbox, kitlid, docbag, flask, placard, pulpit, soapbox, altar, homealtar, wayside,
        sedan, generator, creeper, shopfront, shopleaf, doorway)
# What stands in the scene has a file of its own (survivor-stands.glb, <= 150 KB).
STANDS = {f.__name__: f for f in (pew, counter, lowwall, bicycle, gatepost, workbench, stallbench, spilled, bins, trolley, busstop, settle, sofa, picket, dresser, roadblock, lockers, cot, lamppost,
                                  pulpit, soapbox, placard, altar, homealtar, wayside, sedan, generator)}
BUILD = {f.__name__: f for f in (armband, gauze, walkie, *ALSO) if f.__name__ not in STANDS}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_survivor_props.py")
    ap.add_argument("--glb", default=GLB)
    ap.add_argument("--stands", action="store_true")
    a = ap.parse_args(argv)
    E.BUILD = STANDS if a.stands else BUILD
    E.build(GLB.replace("props.glb", "stands.glb") if a.stands else a.glb)
