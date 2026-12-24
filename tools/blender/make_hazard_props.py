"""Midnight Shift: the props of the Hazards (Blender 5.3). docs/EVENT_SCENES.md.

A third file of event props (public/models/props/hazard-props.glb, <= 150 KB). Unlike the others these stay on the board all
night, so each is one mesh and small. Same rules and tools as make_event_props.py. The dark of the sinkhole itself is the
game's own (src/render/pit.js); its outline is there too, as edge(): change both.

  blender --background --factory-startup --python make_hazard_props.py -- [--glb out.glb]
"""

import argparse
import math
import os
import random
import sys

import bpy  # noqa: F401  (first: the kits need it loaded)

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import investigator_kit as K  # noqa: E402
import make_event_props as E  # noqa: E402
import make_hand_props as H  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "hazard-props.glb")
C = K.palette(tar="#26272c", tar_lt="#303238", tar_dk="#2c2d30", gravel="#5c564c", turf="#2f3022", turf_lt="#3a3a2a", soil="#4a3828",
              soil_dk="#33261a", board="#6e5236", board_lt="#7e6040", board_dk="#5c4229", raw="#c09a68", cone="#d8581c", white="#e8e4da", rubber="#26272a")


def edge(a):
    """How far the hole reaches at angle `a` (metres; pit.js edge)."""
    return 1.1 + 0.09 * math.sin(2 * a + 1) + 0.07 * math.sin(5 * a + 2.1)


def _slabs(M, n, seed, tops, side, out, thick, lift):
    """Broken pieces round the edge, no two alike: flush outside, their broken side to the hole."""
    r = random.Random(seed)
    cuts = [2 * math.pi * (k + r.uniform(-0.25, 0.25)) / n for k in range(n)]
    for k in range(n):
        a, b = cuts[k] + 0.015, cuts[(k + 1) % n] + (2 * math.pi if k == n - 1 else 0) - 0.015
        o1, o2, i1, i2 = (r.uniform(*out) for _ in range(4))
        up = r.uniform(*lift)
        at = lambda ang, rad, z: (math.cos(ang) * rad, math.sin(ang) * rad, z)
        ia, ib = edge(a) - 0.12 * i1 - 0.02, edge(b) - 0.12 * i2 - 0.02
        oa, ob = edge(a) + o1, edge(b) + o2
        hi = up + thick
        # The outer edge lies on the ground; the inner one shows how thick it was.
        M.face([at(a, ia, hi), at(a, oa, 0.006), at(b, ob, 0.006), at(b, ib, hi)], tops[k % len(tops)])
        M.face([at(a, ia, -0.03), at(a, ia, hi), at(b, ib, hi), at(b, ib, -0.03)], side)
        M.face([at(a, oa, 0.0), at(a, oa, 0.006), at(a, ia, hi), at(a, ia, -0.03)], side)
        M.face([at(b, ib, -0.03), at(b, ib, hi), at(b, ob, 0.006), at(b, ob, 0.0)], side)


def rimroad():
    """The road's edge: slabs of tarmac."""
    M = H.PropMesh()
    _slabs(M, 13, 4, (C["tar"], C["tar_lt"], C["tar"]), C["gravel"], (0.16, 0.42), 0.035, (0.0, 0.02))
    return M


def rimground():
    """Open ground: turf torn along the edge, soil under it."""
    M = H.PropMesh()
    _slabs(M, 17, 9, (C["turf"], C["turf_lt"], C["turf"]), C["soil"], (0.1, 0.34), 0.03, (0.0, 0.03))
    return M


def rimboards():
    """A floor's edge: boards side by side, each broken off where it will."""
    M = H.PropMesh()
    r = random.Random(12)
    w, y = 0.15, -1.26
    while y < 1.26:
        c = y + w / 2
        # Where the hole's outline crosses this board, on each side.
        inside = [x / 100 for x in range(-140, 141) if math.hypot(x / 100, c) < edge(math.atan2(c, x / 100))]
        lo, hi = (min(inside), max(inside)) if inside else (0.0, 0.0)
        for s, x in ((-1, lo), (1, hi)):
            out, tip = x + s * r.uniform(0.18, 0.5), x - s * (r.uniform(0.0, 0.2) if inside else 0.0)
            col = C[r.choice(("board", "board_lt", "board"))]
            z0, z1 = 0.004, 0.026
            a, b = y + 0.006, y + w - 0.006
            spike = r.uniform(0.2, 0.8) * (b - a) + a
            t = [(out, a), (tip + s * 0.09, a), (tip, spike), (tip + s * 0.06, b), (out, b)]
            if s > 0:
                t = t[::-1]
            M.face([(px, py, z1) for px, py in t][::-1], col)
            for k in range(5):
                p, q = t[k], t[(k + 1) % 5]
                rough = abs(p[0] - out) > 1e-6 or abs(q[0] - out) > 1e-6
                M.face([(p[0], p[1], z0 - 0.02), (p[0], p[1], z1), (q[0], q[1], z1), (q[0], q[1], z0 - 0.02)], C["raw"] if rough and abs(p[1] - q[1]) > 0.01 else C["board_dk"])
        y += w
    return M


def cone():
    M = H.PropMesh()
    M.box((-0.19, -0.19, 0), (0.19, 0.19, 0.035), C["rubber"])
    M.tube([(0.035, 0.14), (0.24, 0.103), (0.24, 0.104), (0.4, 0.074), (0.4, 0.073), (0.68, 0.024)], 10, lambda k: C["white"] if k == 2 else C["cone"], cap1=C["rubber"])
    return M


def plank():
    """A length of floorboard, broken at one end: along +Y from its middle."""
    M = H.PropMesh()
    M.hexa([(-0.07, -0.5, 0), (0.07, -0.5, 0), (0.07, 0.4, 0), (-0.07, 0.52, 0), (-0.07, -0.5, 0.024), (0.07, -0.5, 0.024), (0.07, 0.4, 0.024), (-0.07, 0.52, 0.024)], C["board_lt"])
    return M


BUILD = {f.__name__: f for f in (rimroad, rimground, rimboards, cone, plank)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_hazard_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
