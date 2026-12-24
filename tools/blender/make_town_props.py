"""Midnight Shift: the props of the plain Events (Blender 5.3). docs/EVENT_SCENES.md.

A fifth file of event props (public/models/props/town-props.glb, <= 150 KB), same rules and tools as make_event_props.py.
Fronts face +Y, towards the investigator.

Fall Through: `landing` (two steps' worth of old boards) and the board that goes, in two (`treadl`, `treadr`). Hidden Passage:
`trapframe`, `traplid` (round its hinge), `rug`, `rugroll`. At a door: `lantern`, `doorsign`, `alarm`. Grateful Townsfolk: `dish`,
`dishlid`, `jar`. Survivor's Guilt: `sideboard`, `machine`. Survivor's Testimony: `blanket` (worn: round the neck's root),
`blanketfold`, `pad`. Guardian Angel: `shopsign`, `chandelier`. Volunteer Firefighters: `stretcher`.

  blender --background --factory-startup --python make_town_props.py -- [--glb out.glb]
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

GLB = os.path.join(K.REPO, "public", "models", "props", "town-props.glb")
C = K.palette(wood="#6d5236", wood_lt="#82633f", wood_dk="#4e3a26", raw="#b08c5c", dark="#0a090a", pit="#050406", iron="#3c3e42", steel="#80868a", brass="#b8923e",
              rug="#6e2a2a", rug_lt="#8c4434", rug_edge="#c0a068", oak="#5e3e28", oak_dk="#3e281a", oak_lt="#76523a", black="#1c1d20", grey="#5a5e62", plate="#d8d4c8",
              glass="#9ab0b4", label="#e6dfcc", enamel="#c8c4b4", blue="#2f5a8a", red="#a82a20", wool="#7a6a52", wool_lt="#94836a", wool_red="#7c3a34",
              board="#2f4a3c", board_dk="#22362c", gold="#c8a030", candle="#e8dcb4", canvas="#b8602a", linen="#cfd4d4")


def _boards(M, x0, x1, y0, y1, z0, z1, n, gap=0.008):
    """Boards along X, `n` of them from y0 to y1."""
    w = (y1 - y0) / n
    for k in range(n):
        M.box((x0, y0 + k * w + gap, z0), (x1, y0 + (k + 1) * w - gap, z1), C[("wood", "wood_lt", "wood")[k % 3]])


def landing():
    """The investigator comes from +Y. A step at y -0.2..-0.45, the landing from there to -1.95, 0.36 high; a gap from -1.0 to -1.32."""
    M = H.PropMesh()
    M.box((-0.68, -0.47, 0.0), (0.68, -0.22, 0.15), C["wood_dk"])
    M.box((-0.7, -0.47, 0.15), (0.7, -0.19, 0.18), C["wood_lt"])
    M.box((-0.7, -0.5, 0.0), (0.7, -0.47, 0.33), C["wood_dk"])
    M.box((-0.7, -1.95, 0.0), (-0.67, -0.5, 0.33), C["wood_dk"])
    M.box((0.67, -1.95, 0.0), (0.7, -0.5, 0.33), C["wood_dk"])
    M.box((-0.7, -1.95, 0.0), (0.7, -1.92, 0.33), C["wood_dk"])
    M.face([(-0.67, -1.92, 0.012), (0.67, -1.92, 0.012), (0.67, -0.5, 0.012), (-0.67, -0.5, 0.012)], C["pit"])
    _boards(M, -0.73, 0.73, -1.0, -0.47, 0.33, 0.36, 3)
    _boards(M, -0.73, 0.73, -1.98, -1.32, 0.33, 0.36, 4)
    for y in (-1.02, -1.3):                                    # the joists either side of the gap
        M.box((-0.67, y - 0.03, 0.2), (0.67, y + 0.03, 0.33), C["dark"])
    for x in (-0.66, 0.66):                                    # posts, and a rail one side; the other's rail is down
        M.box((x - 0.035, -0.6, 0.36), (x + 0.035, -0.53, 1.2), C["wood_dk"])
        M.box((x - 0.035, -1.92, 0.36), (x + 0.035, -1.85, 1.2), C["wood_dk"])
    M.box((-0.7, -1.94, 1.2), (-0.62, -0.5, 1.25), C["wood"])
    for k in range(4):
        M.box((-0.675, -0.86 - k * 0.25, 0.36), (-0.645, -0.83 - k * 0.25, 1.2), C["wood"])
    E._bar(M, (0.68, -1.88, 1.05), (0.95, -0.7, 0.03), 0.03, C["wood"])
    return M


def _tread(a, b, ragged):
    """The board that goes: its middle at the origin, broken at `ragged`."""
    M = H.PropMesh()
    y0, y1, z0, z1 = -0.15, 0.15, -0.03, 0.0
    e = [(y0, 0.05), (y0 + 0.08, -0.03), (y0 + 0.17, 0.06), (y0 + 0.24, -0.02), (y1, 0.03)]
    s = 1 if ragged > a else -1
    pts = [(ragged + d, y) for y, d in e]
    far = a if s > 0 else b
    ring = [(far, y0)] + pts + [(far, y1)]
    if s < 0:
        ring = ring[::-1]
    M.face([(x, y, z1) for x, y in ring], C["wood_lt"])
    M.face([(x, y, z0) for x, y in ring][::-1], C["wood_dk"])
    n = len(ring)
    for k in range(n):
        p, q = ring[k], ring[(k + 1) % n]
        rough = abs(p[0] - far) > 1e-6 and abs(q[0] - far) > 1e-6
        M.face([(p[0], p[1], z0), (q[0], q[1], z0), (q[0], q[1], z1), (p[0], p[1], z1)], C["raw" if rough else "wood_dk"])
    return M


def treadl():
    return _tread(0.09, 0.73, 0.09)


def treadr():
    return _tread(-0.73, 0.09, 0.09)


def trapframe():
    """1.12 across, 1.06 deep: a carpenter's frame round a black drop, a ladder going down it."""
    M = H.PropMesh()
    for s in (-1, 1):
        M.box((min(s * 0.48, s * 0.56), -0.53, 0.0), (max(s * 0.48, s * 0.56), 0.53, 0.07), C["wood"])
        y = (0.45, 0.53) if s > 0 else (-0.53, -0.45)
        M.box((-0.48, y[0], 0.0), (0.48, y[1], 0.07), C["wood_lt"])
    M.face([(-0.48, -0.45, 0.012), (0.48, -0.45, 0.012), (0.48, 0.45, 0.012), (-0.48, 0.45, 0.012)], C["pit"])
    # The ladder leans away under them: what can be seen of it, darker as it goes.
    for x in (-0.2, 0.2):
        M.hexa([(x - 0.025, -0.45, 0.013), (x + 0.025, -0.45, 0.013), (x + 0.02, 0.0, 0.013), (x - 0.02, 0.0, 0.013),
                (x - 0.025, -0.45, 0.09), (x + 0.025, -0.45, 0.09), (x + 0.02, 0.0, 0.015), (x - 0.02, 0.0, 0.015)], C["wood_dk"])
    for y, z, col in ((-0.4, 0.075, "wood"), (-0.24, 0.045, "wood_dk"), (-0.1, 0.022, "oak_dk")):
        M.box((-0.2, y - 0.02, z - 0.008), (0.2, y + 0.02, z + 0.008), C[col])
    return M


def traplid():
    """From its hinge (y 0) towards them, shut: boards across two battens, a ring near the edge."""
    M = H.PropMesh()
    for k in range(6):
        x = -0.5 + k / 6
        M.box((x + 0.004, 0.0, 0.0), (x + 1 / 6 - 0.004, 0.95, 0.035), C[("wood_lt", "wood")[k % 2]])
    for y in (0.14, 0.72):
        M.box((-0.46, y, -0.03), (0.46, y + 0.1, 0.0), C["wood_dk"])
        M.box((-0.42, y + 0.03, 0.035), (0.42, y + 0.07, 0.042), C["iron"])
    M.box((-0.07, 0.86, 0.035), (0.07, 0.91, 0.045), C["iron"])
    for x in (-0.05, 0.05):
        M.box((x - 0.008, 0.87, 0.045), (x + 0.008, 0.93, 0.06), C["iron"])
    M.box((-0.058, 0.925, 0.045), (0.058, 0.94, 0.06), C["iron"])
    return M


def rug():
    """Flat, from its far edge (y 0) towards them, 1.3 by 1.15."""
    M = H.PropMesh()
    M.box((-0.65, 0.0, 0.0), (0.65, 1.15, 0.008), C["rug"])
    for a, b, col, z in (((-0.6, 0.05), (0.6, 1.1), "rug_edge", 0.009), ((-0.56, 0.09), (0.56, 1.06), "rug_lt", 0.010), ((-0.46, 0.2), (0.46, 0.95), "rug", 0.011), ((-0.2, 0.38), (0.2, 0.77), "rug_edge", 0.012), ((-0.15, 0.43), (0.15, 0.72), "rug_lt", 0.013)):
        M.box((a[0], a[1], z), (b[0], b[1], z + 0.001), C[col], skip=("a",))
    return M


def rugroll():
    """What's rolled up of it: along X, radius 1."""
    M = H.PropMesh()
    n = 10
    ring = lambda x: [(x, math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]
    a, b = ring(-0.65), ring(0.65)
    for k in range(n):
        q = (k + 1) % n
        M.face([a[k], b[k], b[q], a[q]][::-1], C["rug_edge" if k % 5 == 0 else "wool_red"])
    M.face(a, C["rug_edge"])
    M.face(b[::-1], C["rug_edge"])
    return M


def lantern():
    """Hung from the origin (the game lights it)."""
    M = H.PropMesh()
    M.tube([(-0.40, 0.075), (-0.36, 0.08), (-0.345, 0.06)], 8, lambda k: C["iron"], cap0=C["iron"], cap1=C["iron"])
    M.tube([(-0.345, 0.045), (-0.29, 0.062), (-0.2, 0.05)], 8, lambda k: C["glass"], cap0=C["glass"], cap1=C["glass"])
    M.tube([(-0.2, 0.06), (-0.17, 0.06), (-0.13, 0.03)], 8, lambda k: C["iron"], cap0=C["iron"], cap1=C["iron"])
    for x in (-0.075, 0.075):
        E._bar(M, (x, 0, -0.36), (x, 0, -0.17), 0.006, C["iron"])
        E._bar(M, (x, 0, -0.17), (0, 0, 0.0), 0.004, C["iron"])
    return M


def doorsign():
    """Hung from the origin on a string: 0.52 by 0.28 (its words are the game's)."""
    M = H.PropMesh()
    M.box((-0.27, -0.012, -0.42), (0.27, 0.012, -0.12), C["wood_dk"])
    M.box((-0.25, 0.012, -0.4), (0.25, 0.016, -0.14), C["label"], skip=("a",))
    for x in (-0.22, 0.22):
        E._bar(M, (x, 0, -0.12), (0, 0, 0.0), 0.004, C["label"])
    return M


def alarm():
    """On the wall over a door: a box, a bell, a red lamp (the game lights it)."""
    M = H.PropMesh()
    M.box((-0.12, -0.05, -0.1), (0.12, 0.03, 0.1), C["enamel"])
    M.box((-0.09, 0.03, -0.075), (0.09, 0.036, 0.03), C["grey"])
    for k in range(3):
        M.box((-0.07, 0.036, -0.06 + k * 0.03), (0.07, 0.04, -0.048 + k * 0.03), C["black"])
    M.tube([(0.1, 0.06), (0.17, 0.052), (0.2, 0.025)], 8, lambda k: C["red"], cap1=C["red"], axis_xy=(0, -0.01))
    return M


def dish():
    """A covered dish, without its cover; a cloth under it."""
    M = H.PropMesh()
    M.box((-0.24, -0.17, 0.0), (0.24, 0.17, 0.006), C["wool_red"])
    M.tube([(0.006, 0.1), (0.03, 0.135), (0.1, 0.15), (0.1, 0.135)], 12, lambda k: C["blue"], cap1=C["raw"])
    for k in range(6):
        a = 1.1 * k
        M.box((0.075 * math.cos(a) - 0.022, 0.075 * math.sin(a) - 0.022, 0.095), (0.075 * math.cos(a) + 0.022, 0.075 * math.sin(a) + 0.022, 0.112), C["wood_lt" if k % 2 else "gold"])
    for s in (-1, 1):
        M.box((min(s * 0.14, s * 0.19), -0.035, 0.075), (max(s * 0.14, s * 0.19), 0.035, 0.092), C["blue"])
    return M


def dishlid():
    """Held by its knob (the origin)."""
    M = H.PropMesh()
    M.tube([(-0.075, 0.155), (-0.06, 0.15), (-0.03, 0.09), (-0.02, 0.02)], 12, lambda k: C["blue"], cap0=C["black"], cap1=C["blue"])
    M.tube([(-0.02, 0.012), (0.0, 0.022), (0.012, 0.014)], 6, lambda k: C["black"], cap1=C["black"])
    return M


def jar():
    """Held round its middle (the origin). Its coins are the game's."""
    M = H.PropMesh()
    M.tube([(-0.09, 0.046), (-0.082, 0.052), (0.05, 0.052), (0.066, 0.042), (0.09, 0.042)], 10, lambda k: C["glass"], cap0=C["glass"], cap1=C["black"])
    M.box((-0.038, 0.048, -0.05), (0.038, 0.055, 0.022), C["label"])
    return M


def sideboard():
    """0.84 high, solid: something to sit down against."""
    M = H.PropMesh()
    M.box((-0.55, -0.24, 0.06), (0.55, 0.22, 0.8), C["oak"])
    M.box((-0.52, -0.22, 0.0), (0.52, 0.19, 0.06), C["oak_dk"])
    M.box((-0.59, -0.26, 0.8), (0.59, 0.25, 0.84), C["oak_lt"])
    for x in (-0.275, 0.275):
        M.box((x - 0.24, 0.22, 0.1), (x + 0.24, 0.232, 0.76), C["oak_lt"])
        M.box((x - 0.19, 0.232, 0.15), (x + 0.19, 0.236, 0.71), C["oak"])
        s = 1 if x < 0 else -1
        M.box((x + s * 0.21 - 0.012, 0.232, 0.42), (x + s * 0.21 + 0.012, 0.25, 0.46), C["brass"])
    M.box((-0.5, -0.12, 0.84), (-0.3, 0.12, 0.88), C["label"])              # a stack of letters nobody opened
    M.box((-0.48, -0.1, 0.88), (-0.31, 0.1, 0.9), C["enamel"])
    return M


def machine():
    """An answering machine, the telephone on top (its lamp is the game's)."""
    M = H.PropMesh()
    M.hexa([(-0.13, -0.1, 0), (0.13, -0.1, 0), (0.13, 0.11, 0), (-0.13, 0.11, 0), (-0.13, -0.1, 0.075), (0.13, -0.1, 0.075), (0.13, 0.11, 0.045), (-0.13, 0.11, 0.045)], C["black"])
    M.box((-0.1, 0.0, 0.055), (0.0, 0.06, 0.066), C["grey"])
    M.box((0.03, 0.05, 0.05), (0.08, 0.085, 0.064), C["plate"])
    M.box((-0.11, -0.095, 0.075), (0.11, -0.03, 0.1), C["grey"])
    M.box((-0.12, -0.09, 0.1), (0.12, -0.04, 0.13), C["black"])
    for x in (-0.1, 0.1):
        M.box((x - 0.03, -0.1, 0.085), (x + 0.03, -0.03, 0.13), C["black"])
    return M


def _wrap(M, rings, n, col, open_=0.0, fold=0.0):
    """A cloth round somebody: rings of (z, half width, half depth, y), open in front by `open_` radians each side, in folds that
    deepen toward the hem."""
    a0, a1 = math.pi / 2 + open_, math.pi / 2 + 2 * math.pi - open_
    f = lambda r, k: 1 + fold * (1 - r / (len(rings) - 1)) * (1 if k % 2 else -1)
    at = lambda r, k, d=0.0: (rings[r][1] * f(r, k) * (1 - d) * math.cos(a0 + (a1 - a0) * k / n), rings[r][3] + rings[r][2] * f(r, k) * (1 - d) * math.sin(a0 + (a1 - a0) * k / n), rings[r][0])
    for r in range(len(rings) - 1):
        for k in range(n):
            q = [at(r, k), at(r, k + 1), at(r + 1, k + 1), at(r + 1, k)]
            M.face(q, C[col(r, k)])
            M.face([at(r, k, 0.07), at(r + 1, k, 0.07), at(r + 1, k + 1, 0.07), at(r, k + 1, 0.07)], C["wool"])
        for k, flip in ((0, 1), (n, 0)):
            q = [at(r, k), at(r + 1, k), at(r + 1, k, 0.07), at(r, k, 0.07)]
            M.face(q if flip else q[::-1], C["wool_lt"])
    for r, up in ((0, 0), (len(rings) - 1, 1)):
        for k in range(n):
            q = [at(r, k), at(r, k + 1), at(r, k + 1, 0.07), at(r, k, 0.07)]
            M.face(q if up else q[::-1], C["wool_lt"])


def blanket():
    """Round the shoulders of somebody sitting: from the root of the neck down."""
    M = H.PropMesh()
    _wrap(M, [(-0.56, 0.31, 0.24, -0.03), (-0.5, 0.31, 0.235, -0.03), (-0.17, 0.285, 0.19, -0.01), (-0.05, 0.225, 0.16, 0.0), (0.03, 0.115, 0.12, -0.01)], 14, lambda r, k: "wool_lt" if r == 0 else "wool_red", 0.6, 0.09)
    return M


def blanketfold():
    M = H.PropMesh()
    for k in range(4):
        M.box((-0.21 + 0.006 * k, -0.16 + 0.004 * (k % 2), 0.028 * k), (0.21 - 0.004 * k, 0.16, 0.028 * k + 0.025), C["wool_red" if k % 2 else "wool_lt"])
    E._flat(M, -0.18, 0.2, 0.0, 0.1, 0.12, 0.5, C["wool"], 0.05)
    return M


def pad():
    """A notebook held open by its lower edge."""
    M = H.PropMesh()
    M.box((-0.05, -0.008, -0.02), (0.05, 0.0, 0.13), C["black"])
    M.box((-0.046, 0.0, -0.016), (0.046, 0.006, 0.126), C["label"])
    M.box((-0.05, -0.012, 0.125), (0.05, 0.012, 0.138), C["steel"])
    return M


def shopsign():
    """A shop's hanging sign, its chains torn (the words are the game's). The middle's the origin."""
    M = H.PropMesh()
    M.box((-0.6, -0.035, -0.3), (0.6, 0.035, 0.3), C["board"])
    for z in (-0.33, 0.29):
        M.box((-0.64, -0.05, z), (0.64, 0.05, z + 0.045), C["gold"])
    for x in (-0.64, 0.595):
        M.box((x, -0.05, -0.33), (x + 0.045, 0.05, 0.335), C["gold"])
    for x, n in ((-0.42, 3), (0.42, 5)):
        for k in range(n):
            a, b = (0.018, 0.006) if k % 2 else (0.006, 0.018)
            M.box((x - a, -b, 0.335 + k * 0.05), (x + a, b, 0.335 + k * 0.05 + 0.056), C["iron"])
    return M


def chandelier():
    """An old iron one, candles and all; 1.1 across."""
    M = H.PropMesh()
    M.tube([(-0.12, 0.03), (-0.06, 0.07), (0.05, 0.05), (0.3, 0.025)], 8, lambda k: C["iron"], cap0=C["iron"], cap1=C["iron"])
    n = 6
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p = (0.52 * math.cos(a), 0.52 * math.sin(a), 0.0)
        E._bar(M, p, (0.52 * math.cos(b), 0.52 * math.sin(b), 0.0), 0.018, C["iron"])
        if k % 2 == 0:
            E._bar(M, (0.04 * math.cos(a), 0.04 * math.sin(a), -0.03), p, 0.013, C["iron"])
            E._bar(M, (0.02 * math.cos(a), 0.02 * math.sin(a), 0.28), p, 0.006, C["iron"])
        M.tube([(0.01, 0.045), (0.03, 0.05)], 6, lambda k: C["brass"], axis_xy=p[:2], cap0=C["brass"], cap1=C["brass"])
        M.tube([(0.03, 0.02), (0.14 - 0.02 * (k % 3), 0.018)], 5, lambda k: C["candle"], axis_xy=p[:2], cap1=C["candle"])
    for k in range(3):
        a, b = (0.018, 0.006) if k % 2 else (0.006, 0.018)
        M.box((-a, -b, 0.3 + k * 0.05), (a, b, 0.356 + k * 0.05), C["iron"])
    return M


def stretcher():
    """Two poles and canvas, carried at the origin's height, 2.3 long; a blanket over its foot (+Y)."""
    M = H.PropMesh()
    for x in (-0.27, 0.27):
        E._bar(M, (x, -1.15, 0), (x, 1.15, 0), 0.018, C["wood_lt"])
        for y in (-1.08, 1.08):
            E._bar(M, (x, y - 0.08, 0), (x, y + 0.08, 0), 0.023, C["black"])
    M.box((-0.27, -0.9, -0.03), (0.27, 0.9, -0.005), C["canvas"])
    for y in (-0.8, 0.8):
        M.box((-0.27, y - 0.015, -0.055), (0.27, y + 0.015, -0.03), C["iron"])
    M.box((-0.2, -0.86, -0.005), (0.2, -0.56, 0.07), C["linen"])
    return M


BUILD = {f.__name__: f for f in (landing, treadl, treadr, trapframe, traplid, rug, rugroll, lantern, doorsign, alarm, dish, dishlid, jar, sideboard, machine, blanket, blanketfold, pad, shopsign, chandelier, stretcher)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_town_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
