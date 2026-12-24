"""Midnight Shift: the props of the Opportunities (Blender 5.3). docs/EVENT_SCENES.md.

A fourth file of event props (public/models/props/opportunity-props.glb, <= 150 KB), same rules and tools as
make_event_props.py. The Hiding Spots stay on the board, each in two or three pieces: what somebody climbs into, and its
cover, built round its own hinge (src/play/hideouts.js hangs it: change both). Fronts face +Y.

Message Cypher: a seat of each kind (`stool`, `milkcrate`), `pencil`, the church's `hymnboard`. Wooden Boards: a bench with a
panel behind it, a gap in the panel (`shelving`, `shutters`, `windowkit`), `plank`, `hammer`. Decrepit Truck: `keyhook`,
`keys`, `salesign`; the truck itself is make_truck.py's.

  blender --background --factory-startup --python make_opportunity_props.py -- [--glb out.glb]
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

GLB = os.path.join(K.REPO, "public", "models", "props", "opportunity-props.glb")
C = K.palette(oak="#6a4830", oak_lt="#7e5a3c", oak_dk="#4c3222", dark="#0b0a0c", inside="#1c1512", brass="#b0904a", coat="#44505e", coat2="#6a3a34", coat3="#5a5a48",
              crate="#80633f", crate_lt="#957650", crate_dk="#5e462c", tarp="#56626a", tarp_lt="#65727a", tarp_dk="#434d54", walnut="#4e3020", walnut_lt="#643f2a", walnut_dk="#38221a",
              red="#7c2430", red_dk="#5e1a24", canvas="#a89c80", canvas_dk="#8a7f66", linen="#d6d2c6", linen_dk="#b4b0a4", steel="#80868a", rubber="#232426", plank="#735538", plank_lt="#86663f", iron="#3a3c40",
              gold="#d8a62c")


def _cloth(M, n, m, at, under, col, back):
    """A grid of cloth, `n` by `m`, closed at its edges (to_object turns loose sheets as it likes): at(i, j) is its face,
    under(i, j) its back; `col(i, j)` a square's colour, `back(i, j)` the same behind."""
    for i in range(n):
        for j in range(m):
            q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            M.face([at(*k) for k in q], C[col(i, j)])
            M.face([under(*k) for k in q][::-1], C[back(i, j)])
    edge = [(i, 0) for i in range(n)] + [(n, j) for j in range(m)] + [(i, m) for i in range(n, 0, -1)] + [(0, j) for j in range(m, 0, -1)]
    for a, b in zip(edge, edge[1:] + edge[:1]):
        M.face([at(*a), under(*a), under(*b), at(*b)], C[back(0, 0)])


def wardrobe():
    """1.1 wide, 0.62 deep, 2 m: its front open (the doors are apart), coats on the rail."""
    M = H.PropMesh()
    M.box((-0.55, -0.31, 0.0), (0.55, 0.31, 0.1), C["oak_dk"])
    M.box((-0.55, -0.31, 0.1), (-0.52, 0.29, 1.88), C["oak"])
    M.box((0.52, -0.31, 0.1), (0.55, 0.29, 1.88), C["oak"])
    M.box((-0.52, -0.31, 0.1), (0.52, -0.28, 1.88), C["inside"])
    M.box((-0.59, -0.33, 1.88), (0.59, 0.33, 1.94), C["oak_dk"])
    M.box((-0.5, -0.3, 1.94), (0.5, 0.27, 2.0), C["oak"], skip=("a",))
    E._bar(M, (-0.52, 0.0, 1.74), (0.52, 0.0, 1.74), 0.012, C["brass"])
    for x, col, low in ((-0.4, "coat", 0.75), (-0.29, "coat2", 0.95), (0.38, "coat3", 0.7)):
        M.hexa([(x - 0.045, -0.2, low), (x + 0.045, -0.2, low), (x + 0.045, 0.16, low), (x - 0.045, 0.16, low),
                (x - 0.02, -0.16, 1.68), (x + 0.02, -0.16, 1.68), (x + 0.02, 0.12, 1.68), (x - 0.02, 0.12, 1.68)], C[col])
    return M


def _leaf(s):
    """A louvred door from its hinge along `s`; one slat is gone."""
    M = H.PropMesh()
    X = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
    bx = lambda a, b, y0, y1, z0, z1, col: M.box((X(a, b)[0], y0, z0), (X(a, b)[1], y1, z1), C[col])
    bx(0.005, 0.07, -0.02, 0.02, 0.11, 1.87, "oak_lt")
    bx(0.475, 0.54, -0.02, 0.02, 0.11, 1.87, "oak_lt")
    for z0, z1 in ((0.11, 0.22), (0.88, 0.97), (1.77, 1.87)):
        bx(0.07, 0.475, -0.02, 0.02, z0, z1, "oak_lt")
    bx(0.07, 0.475, -0.012, 0.008, 0.22, 0.88, "oak")
    bx(0.07, 0.475, -0.012, -0.004, 0.97, 1.77, "dark")
    for k in range(9):
        z = 0.985 + k * 0.088
        if k != 3:
            (a, b) = X(0.07, 0.475)
            M.hexa([(a, -0.004, z + 0.05), (b, -0.004, z + 0.05), (b, 0.014, z), (a, 0.014, z), (a, -0.004, z + 0.064), (b, -0.004, z + 0.064), (b, 0.014, z + 0.014), (a, 0.014, z + 0.014)], C["oak"])
    bx(0.49, 0.525, 0.02, 0.05, 0.98, 1.02, "brass")
    return M


def leafl():
    return _leaf(-1)


def leafr():
    return _leaf(1)


def _crate(M, lo, hi):
    M.box(lo, hi, C["crate"])
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    for z in (z0 + 0.02, z1 - 0.09):
        M.box((x0 - 0.012, y1, z), (x1 + 0.012, y1 + 0.014, z + 0.07), C["crate_lt"])
    for a, b in ((x0, x0 + 0.06), (x1 - 0.06, x1)):
        M.box((a, y1, z0 + 0.09), (b, y1 + 0.012, z1 - 0.09), C["crate_dk"])


def den():
    """Crates either side and a tarp strung over them on poles, high enough to stoop into: room for one."""
    M = H.PropMesh()
    _crate(M, (-1.06, -0.46, 0.0), (-0.62, 0.36, 0.52))
    _crate(M, (-1.02, -0.42, 0.52), (-0.63, 0.32, 1.0))
    _crate(M, (0.62, -0.46, 0.0), (1.08, 0.34, 0.58))
    _crate(M, (0.63, -0.42, 0.58), (1.02, 0.28, 1.02))
    for x in (-0.6, 0.6):
        for y in (-0.44, 0.42):
            M.box((x - 0.022, y - 0.022, 0.0), (x + 0.022, y + 0.022, 1.74), C["plank"])
    # The tarp: down the back and the sides (its inside dark), over the top with a sag.
    M.box((-0.6, -0.5, 0.03), (0.6, -0.46, 1.74), C["inside"])
    for s in (-1, 1):
        x = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        (a, b) = x(0.585, 0.6)
        M.box((a, -0.46, 0.04), (b, 0.4, 1.74), C["inside"])
        (a, b) = x(0.6, 0.615)
        M.box((a, -0.46, 1.0), (b, 0.41, 1.74), C["tarp" if s < 0 else "tarp_lt"])
    xs = (-0.74, -0.64, -0.3, 0.0, 0.3, 0.64, 0.74)
    ys = (-0.56, -0.48, 0.46, 0.54)
    top = {-0.74: 1.56, -0.64: 1.78, -0.3: 1.755, 0.0: 1.745, 0.3: 1.755, 0.64: 1.78, 0.74: 1.53}
    z = lambda x, y: top[x] - (0.12 if abs(y) > 0.5 else 0) + 0.012 * math.sin(7 * x + 5 * y)
    _cloth(M, 6, 3, lambda i, j: (xs[i], ys[j], z(xs[i], ys[j])), lambda i, j: (xs[i], ys[j], z(xs[i], ys[j]) - 0.014),
           lambda i, j: ("tarp", "tarp_lt", "tarp")[(i + j) % 3], lambda i, j: "tarp_dk")
    return M


def flap():
    """The tarp's front, drawn from its pole on one side (x = 0): in folds, 1.2 across."""
    M = H.PropMesh()
    n = 10
    xs = [1.2 * k / n for k in range(n + 1)]
    zs = (0.05, 0.9, 1.68)
    y = lambda i, j: (0.03 if i % 2 else -0.03) * (1.3, 1.0, 0.6)[j]
    _cloth(M, n, 2, lambda i, j: (xs[i], y(i, j) + 0.006, zs[j]), lambda i, j: (xs[i], y(i, j) - 0.006, zs[j]),
           lambda i, j: "tarp_lt" if i % 2 else "tarp", lambda i, j: "tarp_dk")
    return M


def confessional():
    """One box of a confessional: 1.15 wide, 0.9 deep, its curtain apart."""
    M = H.PropMesh()
    M.box((-0.58, -0.45, 0.0), (0.58, 0.47, 0.12), C["walnut_dk"])
    M.box((-0.58, -0.45, 0.12), (-0.5, 0.45, 2.02), C["walnut"])
    M.box((0.5, -0.45, 0.12), (0.58, 0.45, 2.02), C["walnut"])
    M.box((-0.5, -0.45, 0.12), (0.5, -0.4, 2.02), C["inside"])
    M.box((-0.5, -0.4, 0.5), (0.5, -0.12, 0.55), C["walnut_dk"])
    M.box((-0.63, -0.48, 2.02), (0.63, 0.5, 2.1), C["walnut_lt"])
    M.hexa([(-0.58, 0.38, 2.1), (0.58, 0.38, 2.1), (0.58, 0.46, 2.1), (-0.58, 0.46, 2.1), (-0.05, 0.38, 2.36), (0.05, 0.38, 2.36), (0.05, 0.46, 2.36), (-0.05, 0.46, 2.36)][:4][::-1]
           + [(-0.05, 0.38, 2.36), (0.05, 0.38, 2.36), (0.05, 0.46, 2.36), (-0.05, 0.46, 2.36)][::-1], C["walnut"])
    M.box((-0.018, 0.4, 2.36), (0.018, 0.43, 2.62), C["brass"])
    M.box((-0.08, 0.4, 2.5), (0.08, 0.43, 2.535), C["brass"])
    M.box((-0.5, 0.36, 1.84), (0.5, 0.44, 2.02), C["walnut_lt"])
    for s in (-1, 1):
        for z in (0.3, 1.1):
            M.box((min(s * 0.58, s * 0.592), -0.3, z), (max(s * 0.58, s * 0.592), 0.3, z + 0.66), C["walnut_lt"])
    E._bar(M, (-0.5, 0.4, 1.83), (0.5, 0.4, 1.83), 0.012, C["brass"])
    return M


def curtain():
    """Drawn from its ring on one side (x = 0): in folds, 0.86 across."""
    M = H.PropMesh()
    n = 12
    pt = lambda k, z: (0.86 * k / n, (0.028 if k % 2 else -0.028) * (1.25 if z < 1 else 0.8), z)
    for k in range(n):
        p = [pt(k, 0.16), pt(k + 1, 0.16), pt(k + 1, 1.8), pt(k, 1.8)]
        M.face(p[::-1], C["red" if k % 2 else "red_dk"])
        M.face(p, C["red_dk"])
    return M


def cart():
    """A hotel's laundry cart: a canvas tub in a steel frame, on castors: low enough to step into."""
    M = H.PropMesh()
    lo = [(-0.46, -0.3), (0.46, -0.3), (0.46, 0.3), (-0.46, 0.3)]
    hi = [(-0.55, -0.37), (0.55, -0.37), (0.55, 0.37), (-0.55, 0.37)]
    for i in range(4):
        a, b, c, d = lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]
        q = [(*a, 0.16), (*b, 0.16), (*c, 0.62), (*d, 0.62)]
        M.face(q, C["canvas" if i % 2 else "canvas_dk"] if i != 2 else C["canvas"])
        M.face([(x * 0.97, y * 0.96, z) for x, y, z in q][::-1], C["inside"])
    M.face([(x, y, 0.16) for x, y in lo][::-1], C["canvas_dk"])
    M.face([(x * 1.08, y * 1.08, 0.4) for x, y in lo], C["dark"])        # (dark, from half way down)
    for i in range(4):
        a, b = hi[i], hi[(i + 1) % 4]
        E._bar(M, (*a, 0.63), (*b, 0.63), 0.018, C["steel"])
        E._bar(M, (*lo[i], 0.12), (*a, 0.63), 0.014, C["steel"])
        E._bar(M, (*lo[i], 0.13), (*lo[(i + 1) % 4], 0.13), 0.016, C["steel"])
        x, y = lo[i]
        M.box((x - 0.02, y - 0.045, 0.0), (x + 0.02, y + 0.045, 0.1), C["rubber"])
    return M


def sheets():
    """The wash heaped on top, on one hinge (x = 0, at the rim): a fold open at the front."""
    M = H.PropMesh()
    top = lambda x, y: 0.06 + 0.2 * math.sin(math.pi * min(1, max(0, x / 1.1))) * (1 - (y / 0.5) ** 2) + 0.03 * math.sin(11 * x + 6 * y)
    xs = [1.1 * k / 6 for k in range(7)]
    ys = (-0.36, -0.12, 0.12, 0.34)
    for i in range(6):
        for j in range(3):
            q = [(xs[i], ys[j]), (xs[i + 1], ys[j]), (xs[i + 1], ys[j + 1]), (xs[i], ys[j + 1])]
            M.face([(x, y, top(x, y)) for x, y in q], C["linen" if (i + 2 * j) % 3 else "linen_dk"])
        a, b = xs[i], xs[i + 1]
        slot = i in (2, 3)
        h = lambda x: top(x, 0.34)
        M.face([(a, 0.34, h(a)), (b, 0.34, h(b)), (b, 0.33 if slot else 0.4, -0.02), (a, 0.33 if slot else 0.4, -0.02)][::-1], C["dark"] if slot else C["linen"])
        M.face([(a, -0.36, top(a, -0.36)), (b, -0.36, top(b, -0.36)), (b, -0.4, -0.02), (a, -0.4, -0.02)], C["linen_dk"])
    M.box((0.0, -0.4, -0.02), (1.1, 0.33, 0.0), C["linen_dk"])
    for x0, x1 in ((0.0, 0.37), (0.73, 1.1)):               # (its front edge, seen from below when it's thrown back)
        M.box((x0, 0.33, -0.02), (x1, 0.4, 0.05), C["linen_dk"])
    # A sleeve over the rim.
    M.hexa([(0.78, 0.39, -0.3), (0.9, 0.39, -0.3), (0.9, 0.42, -0.3), (0.78, 0.42, -0.3), (0.76, 0.36, 0.06), (0.92, 0.36, 0.06), (0.92, 0.42, 0.06), (0.76, 0.42, 0.06)], C["linen"])
    return M


def hatch():
    """A cellar hatch's frame, standing a little proud of the floor, the ladder going down into the dark."""
    M = H.PropMesh()
    M.box((-0.56, -0.52, 0.0), (0.56, -0.44, 0.13), C["plank"])
    M.box((-0.56, 0.44, 0.0), (0.56, 0.52, 0.13), C["plank_lt"])
    M.box((-0.56, -0.44, 0.0), (-0.48, 0.44, 0.13), C["plank"])
    M.box((0.48, -0.44, 0.0), (0.56, 0.44, 0.13), C["plank"])
    M.box((-0.48, -0.44, 0.01), (0.48, 0.44, 0.03), C["dark"])
    for x in (-0.2, 0.2):
        E._bar(M, (x, -0.42, 0.03), (x, -0.34, 0.3), 0.02, C["plank_lt"])
    return M


def lid():
    """The hatch's lid, from its hinge (x = 0) over: planks, two battens, a ring."""
    M = H.PropMesh()
    for k in range(5):
        y = -0.5 + k * 0.2
        M.box((0.0, y + 0.004, 0.0), (1.08, y + 0.196, 0.035), C["plank_lt" if k % 2 else "plank"])
    for x in (0.16, 0.86):
        M.box((x, -0.44, -0.03), (x + 0.08, 0.44, 0.0), C["crate_dk"])
        M.box((x, -0.46, 0.035), (x + 0.05, 0.46, 0.042), C["iron"])
    for a, b in (((0.62, 0.3), (0.62, 0.42)), ((0.62, 0.42), (0.74, 0.42)), ((0.74, 0.42), (0.74, 0.3)), ((0.74, 0.3), (0.62, 0.3))):
        E._bar(M, (*a, 0.05), (*b, 0.05), 0.01, C["iron"])
    return M


def stool():
    M = H.PropMesh()
    M.box((-0.18, -0.16, 0.42), (0.18, 0.16, 0.455), C["oak_lt"])
    for x in (-1, 1):
        for y in (-1, 1):
            E._bar(M, (x * 0.17, y * 0.15, 0.0), (x * 0.13, y * 0.11, 0.42), 0.018, C["oak"])
        E._bar(M, (x * 0.15, -0.13, 0.18), (x * 0.15, 0.13, 0.18), 0.012, C["oak_dk"])
    return M


def milkcrate():
    M = H.PropMesh()
    M.box((-0.18, -0.16, 0.0), (0.18, 0.16, 0.45), C["dark"])
    for z in (0.0, 0.14, 0.28, 0.41):
        M.box((-0.19, -0.17, z), (0.19, 0.17, z + 0.045), C["red"])
    for x in (-0.19, -0.02, 0.15):
        M.box((x, -0.172, 0.0), (x + 0.04, 0.172, 0.45), C["red_dk"])
    return M


def pencil():
    """Along +Z, its point at the origin."""
    M = H.PropMesh()
    M.tube([(0.0, 0.0008), (0.014, 0.0045)], 6, lambda k: C["linen"], cap0=C["dark"], cap1=C["linen"])
    M.tube([(0.014, 0.0045), (0.15, 0.0045)], 6, lambda k: C["gold"], cap0=C["gold"], cap1=C["gold"])
    M.tube([(0.15, 0.005), (0.165, 0.005)], 6, lambda k: C["red"], cap0=C["red"], cap1=C["red"])
    return M


def hymnboard():
    """A church's hymn board on a stand: its numbers are drawn on it by the game."""
    M = H.PropMesh()
    M.box((-0.25, -0.16, 0.0), (0.25, 0.1, 0.05), C["walnut_dk"])
    M.box((-0.03, -0.07, 0.05), (0.03, -0.01, 0.98), C["walnut"])
    M.box((-0.3, -0.05, 0.95), (0.3, -0.015, 1.66), C["walnut_dk"])
    for x in (-0.3, 0.26):
        M.box((x, -0.055, 0.95), (x + 0.04, 0.01, 1.66), C["walnut_lt"])
    for z in (0.95, 1.63):
        M.box((-0.3, -0.055, z), (0.3, 0.012, z + 0.04), C["walnut_lt"])
    M.hexa([(-0.3, -0.05, 1.67), (0.3, -0.05, 1.67), (0.3, 0.0, 1.67), (-0.3, 0.0, 1.67), (-0.03, -0.05, 1.8), (0.03, -0.05, 1.8), (0.03, 0.0, 1.8), (-0.03, 0.0, 1.8)], C["walnut"])
    return M


def _panel(M, col, lt, z1):
    """The bench, and behind it a panel with a gap at x -0.2 to 0.2, 0.92 to 1.22 up: dark behind it."""
    M.box((-0.66, -0.14, 0.7), (0.66, 0.17, 0.74), C["plank_lt"])
    for x in (-0.52, 0.52):
        for y, t in ((0.12, 0.17), (-0.1, -0.14)):
            E._bar(M, (x, t, 0.0), (x, y, 0.7), 0.022, C["plank"])
        M.box((x - 0.02, -0.13, 0.3), (x + 0.02, 0.14, 0.34), C["crate_dk"])
    M.box((-0.21, -0.32, 0.9), (0.21, -0.18, 1.24), C["dark"], skip=())
    M.box((-0.7, -0.18, 0.0), (-0.2, -0.155, z1), C[col])
    M.box((0.2, -0.18, 0.0), (0.7, -0.155, z1), C[col])
    M.box((-0.2, -0.18, 0.0), (0.2, -0.155, 0.92), C[lt])
    M.box((-0.2, -0.18, 1.22), (0.2, -0.155, z1), C[lt])


def _tin(M):
    M.tube([(0.74, 0.05), (0.83, 0.05)], 8, lambda k: C["steel"], axis_xy=(0.5, 0.05), cap0=C["steel"], cap1=C["iron"])
    for k in range(4):
        E._bar(M, (0.48 + 0.014 * k, 0.05, 0.8), (0.47 + 0.02 * k, 0.04 + 0.01 * k, 0.87), 0.003, C["steel"])


def shelving():
    """Shelves nobody finished: two up, the rest still planks."""
    M = H.PropMesh()
    _panel(M, "oak", "oak_lt", 1.72)
    for x in (-0.7, 0.66):
        M.box((x, -0.16, 0.0), (x + 0.04, 0.0, 1.76), C["oak_dk"])
    M.box((-0.66, -0.155, 1.4), (0.66, 0.0, 1.43), C["oak_lt"])
    M.box((-0.66, -0.155, 1.7), (0.3, 0.0, 1.73), C["oak_lt"])
    for x, w, h, col in ((-0.56, 0.05, 0.18, "red"), (-0.5, 0.04, 0.2, "coat"), (0.4, 0.1, 0.12, "canvas")):
        M.box((x, -0.13, 1.43), (x + w, -0.02, 1.43 + h), C[col])
    _tin(M)
    return M


def shutters():
    """A storm-shutter kit propped up, its label across the top (the game's words)."""
    M = H.PropMesh()
    _panel(M, "tarp_dk", "tarp", 1.6)
    for s in (-1, 1):
        for k in range(5):
            z = 0.2 + k * 0.26
            M.box((min(s * 0.24, s * 0.66), -0.155, z), (max(s * 0.24, s * 0.66), -0.14, z + 0.18), C["tarp"])
    M.box((-0.6, -0.165, 1.36), (0.6, -0.13, 1.56), C["linen"])
    _tin(M)
    return M


def windowkit():
    """A shop's window boarded from inside, half done, and its sign."""
    M = H.PropMesh()
    _panel(M, "crate", "crate_lt", 1.7)
    for k in range(6):
        M.box((-0.7, -0.156, 0.26 + k * 0.24), (-0.2, -0.15, 0.27 + k * 0.24), C["crate_dk"])
        M.box((0.2, -0.156, 0.26 + k * 0.24), (0.7, -0.15, 0.27 + k * 0.24), C["crate_dk"])
    M.box((-0.52, -0.165, 1.34), (0.52, -0.135, 1.62), C["gold"])
    _tin(M)
    return M


def board():
    """1.2 across, 0.15 high, its face to +Y, a nail near each end."""
    M = H.PropMesh()
    M.box((-0.6, -0.012, -0.075), (0.6, 0.012, 0.075), C["plank_lt"])
    for z in (-0.03, 0.028):
        M.box((-0.59, 0.0119, z), (0.59, 0.0128, z + 0.004), C["plank"])
    for x in (-0.53, 0.53):
        M.box((x - 0.008, 0.012, -0.008), (x + 0.008, 0.017, 0.008), C["steel"])
    return M


def hammer():
    """Held at the origin, its head up +Z: the face to +Y, the claw to -Y."""
    M = H.PropMesh()
    M.box((-0.012, -0.016, -0.09), (0.012, 0.016, 0.2), C["oak_lt"])
    M.box((-0.017, -0.025, 0.2), (0.017, 0.045, 0.235), C["iron"])
    M.box((-0.021, 0.045, 0.196), (0.021, 0.075, 0.239), C["steel"])
    for s in (-1, 1):
        x = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        (a, b) = x(0.004, 0.017)
        M.hexa([(a, -0.105, 0.19), (b, -0.105, 0.19), (b, -0.025, 0.2), (a, -0.025, 0.2), (a, -0.105, 0.197), (b, -0.105, 0.197), (b, -0.025, 0.232), (a, -0.025, 0.232)], C["steel"])
    return M


def keyhook():
    """A board of hooks on a post: one set of keys left (its label is the game's)."""
    M = H.PropMesh()
    M.box((-0.2, -0.16, 0.0), (0.2, 0.1, 0.04), C["oak_dk"])
    M.box((-0.03, -0.07, 0.04), (0.03, -0.02, 1.0), C["oak"])
    M.box((-0.32, -0.05, 1.0), (0.32, -0.015, 1.62), C["oak"])
    for z in (1.0, 1.59):
        M.box((-0.33, -0.055, z), (0.33, 0.0, z + 0.035), C["oak_dk"])
    M.box((-0.26, -0.015, 1.43), (0.26, -0.01, 1.57), C["linen"])
    for k in range(4):
        x = -0.24 + 0.16 * k
        E._bar(M, (x, -0.015, 1.32), (x, 0.04, 1.31), 0.005, C["brass"])
    return M


def keys():
    """Hung from the origin: a ring, two keys, a tag."""
    M = H.PropMesh()
    M.tube([(-0.05, 0.02), (-0.046, 0.024), (-0.042, 0.02)], 8, lambda k: C["steel"], cap0=C["steel"], cap1=C["steel"])
    E._bar(M, (0, 0, 0), (0, 0, -0.045), 0.003, C["steel"])
    for x, col in ((-0.014, "brass"), (0.012, "steel")):
        M.box((x - 0.011, -0.003, -0.085), (x + 0.011, 0.003, -0.05), C[col])
        M.box((x - 0.004, -0.002, -0.13), (x + 0.004, 0.002, -0.085), C[col])
    M.box((0.02, -0.003, -0.12), (0.055, 0.003, -0.05), C["red"])
    return M


def salesign():
    """A board on two stakes at the roadside (its words are the game's)."""
    M = H.PropMesh()
    for x in (-0.3, 0.3):
        M.box((x - 0.025, -0.06, 0.0), (x + 0.025, -0.02, 1.52), C["plank"])
    M.box((-0.44, -0.02, 0.84), (0.44, 0.005, 1.46), C["linen"])
    for z in (0.84, 1.44):
        M.box((-0.45, -0.025, z), (0.45, 0.012, z + 0.025), C["plank_lt"])
    return M


BUILD = {f.__name__: f for f in (wardrobe, leafl, leafr, den, flap, confessional, curtain, cart, sheets, hatch, lid, stool, milkcrate, pencil, hymnboard,
                                    shelving, shutters, windowkit, board, hammer, keyhook, keys, salesign)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_opportunity_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
