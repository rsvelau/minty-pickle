"""Midnight Shift: the props of the Opportunities (Blender 5.3). docs/EVENT_SCENES.md.

A fourth file of event props (public/models/props/opportunity-props.glb, <= 150 KB), same rules and tools as
make_event_props.py. The Hiding Spots stay on the board, each in two or three pieces: what somebody climbs into, and its
cover, built round its own hinge (src/play/hideouts.js hangs it: change both). Fronts face +Y.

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
              red="#7c2430", red_dk="#5e1a24", canvas="#a89c80", canvas_dk="#8a7f66", linen="#d6d2c6", linen_dk="#b4b0a4", steel="#80868a", rubber="#232426", plank="#735538", plank_lt="#86663f", iron="#3a3c40")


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
    """A louvred door from its hinge along `s`; the slat at eye height is gone (their eyes, hideouts.js)."""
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
    """Crates either side and behind, a tarp over the lot: room for one underneath."""
    M = H.PropMesh()
    _crate(M, (-0.92, -0.5, 0.0), (-0.46, 0.4, 0.5))
    _crate(M, (-0.9, -0.46, 0.5), (-0.47, 0.34, 0.96))
    _crate(M, (0.46, -0.5, 0.0), (0.94, 0.38, 0.56))
    _crate(M, (0.47, -0.46, 0.56), (0.88, 0.3, 0.94))
    M.box((-0.46, -0.52, 0.0), (0.46, -0.44, 0.94), C["inside"])
    # The tarp: ridge and sag, hanging down the sides.
    xs = (-1.0, -0.94, -0.48, 0.0, 0.48, 0.93, 1.02)
    ys = (-0.6, -0.5, 0.0, 0.44)
    top = {-1.0: 0.42, -0.94: 1.0, -0.48: 1.03, 0.0: 0.99, 0.48: 1.02, 0.93: 0.98, 1.02: 0.5}
    z = lambda x, y: (top[x] if y > -0.55 else min(top[x], 0.3)) + (0.03 * math.sin(7 * x + 5 * y) if y > -0.55 else 0)
    _cloth(M, 6, 3, lambda i, j: (xs[i], ys[j], z(xs[i], ys[j])), lambda i, j: (xs[i], ys[j], z(xs[i], ys[j]) - 0.014),
           lambda i, j: ("tarp", "tarp_lt", "tarp")[(i + j) % 3], lambda i, j: "tarp_dk")
    for x, r in ((-0.7, 0.1), (0.62, 0.11)):                  # half bricks holding it down
        M.box((x - r, 0.1, 1.0), (x + r, 0.24, 1.07), C["red"])
    return M


def flap():
    """The tarp's front, hanging from its top edge (the hinge): a tear in it at eye height."""
    M = H.PropMesh()
    xs = (-0.56, -0.3, -0.13, 0.13, 0.32, 0.56)
    zs = (0.03, -0.2, -0.33, -0.7, -1.0)
    y = lambda x, z: 0.02 + 0.03 * math.sin(9 * x) * min(1, -z * 1.6 + 0.1) - 0.05 * z
    tear = lambda i, j: i == 2 and j == 1
    _cloth(M, 5, 4, lambda i, j: (xs[i], y(xs[i], zs[j]), zs[j]), lambda i, j: (xs[i], y(xs[i], zs[j]) - 0.012, zs[j]),
           lambda i, j: "dark" if tear(i, j) else "tarp_lt" if i % 2 else "tarp", lambda i, j: "dark" if tear(i, j) else "tarp_dk")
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
    """A hotel's laundry cart: a canvas tub in a steel frame, on castors."""
    M = H.PropMesh()
    lo = [(-0.46, -0.3), (0.46, -0.3), (0.46, 0.3), (-0.46, 0.3)]
    hi = [(-0.55, -0.37), (0.55, -0.37), (0.55, 0.37), (-0.55, 0.37)]
    for i in range(4):
        a, b, c, d = lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]
        q = [(*a, 0.16), (*b, 0.16), (*c, 0.84), (*d, 0.84)]
        M.face(q, C["canvas" if i % 2 else "canvas_dk"] if i != 2 else C["canvas"])
        M.face([(x * 0.97, y * 0.96, z) for x, y, z in q][::-1], C["inside"])
    M.face([(x, y, 0.16) for x, y in lo][::-1], C["canvas_dk"])
    M.face([(x * 1.08, y * 1.08, 0.5) for x, y in lo], C["dark"])        # (dark, from half way down)
    for i in range(4):
        a, b = hi[i], hi[(i + 1) % 4]
        E._bar(M, (*a, 0.85), (*b, 0.85), 0.018, C["steel"])
        E._bar(M, (*lo[i], 0.12), (*a, 0.85), 0.014, C["steel"])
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


BUILD = {f.__name__: f for f in (wardrobe, leafl, leafr, den, flap, confessional, curtain, cart, sheets, hatch, lid)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_opportunity_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
