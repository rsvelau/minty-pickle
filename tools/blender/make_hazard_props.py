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
              soil_dk="#33261a", board="#6e5236", board_lt="#7e6040", board_dk="#5c4229", raw="#c09a68", cone="#d8581c", steel="#7c8288", steel_dk="#4c5156", rust="#6a4a34", brass="#a88a44", china="#dcdcd4", china_dk="#b4b6b0", iron="#3a3d42", iron_dk="#26282c",
              water="#6d8c98", water_dk="#4a666f", water_lt="#93b0ba", dead="#5a4a34", dead_lt="#746044", cane="#6e4c3a", cane_lt="#8c644c", thorn="#8a7050", dry="#7a5a30", dry_lt="#946e3c",
              fence="#6a665c", fence_dk="#4e4a42", frame="#8c8674", night="#141a26", glass="#8ea6b0", rose="#d0ccc0", cord="#1c1d20", yellow="#c89a24", urn="#46586a", urn_lt="#5c7084",
              ash="#c4c0b8", ash_dk="#a09c94", stone="#7a7872", stone_dk="#5e5c58", char="#8a8680", post="#7a5a38", bowl="#b8923e", white="#e8e4da", rubber="#26272a")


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


def _gush(M, pts, r):
    """Water falling along `pts`, widening."""
    for k in range(len(pts) - 1):
        E._bar(M, pts[k], pts[k + 1], r * (1 + 0.35 * k), C["water_lt" if k % 2 else "water"])


def pipe():
    """A riser that has split at the joint: its top length hangs off, and it pours out in front (+Y)."""
    M = H.PropMesh()
    M.tube([(0, 0.05), (0.03, 0.05), (0.03, 0.032), (0.78, 0.032)], 8, lambda k: C["steel_dk"] if k < 2 else C["steel"])
    M.tube([(0.7, 0.05), (0.82, 0.05)], 8, lambda k: C["rust"], cap0=C["rust"], cap1=C["iron_dk"])
    E._bar(M, (0.05, -0.02, 0.9), (0.13, -0.03, 1.32), 0.028, C["steel"])                 # what's left of the length above
    M.box((-0.015, 0.03, 0.4), (0.015, 0.1, 0.43), C["brass"])
    M.tube([(0.36, 0.055), (0.375, 0.055)], 8, lambda k: C["rust"], (0.0, 0.11), C["rust"], C["rust"])
    _gush(M, [(0, 0.0, 0.8), (0.01, 0.1, 0.9), (0.02, 0.24, 0.84), (0.02, 0.34, 0.56), (0.02, 0.4, 0.04)], 0.022)
    _gush(M, [(0, 0.0, 0.8), (-0.07, 0.05, 0.88), (-0.17, 0.12, 0.72), (-0.22, 0.16, 0.04)], 0.014)
    return M


def basin():
    """A sink on its pedestal, both taps running, over the brim."""
    M = H.PropMesh()
    M.tube([(0, 0.13), (0.06, 0.1), (0.62, 0.08), (0.7, 0.14)], 8, lambda k: C["china_dk"], cap0=C["china_dk"])
    x, y0, y1 = 0.3, -0.2, 0.24
    M.hexa([(-0.2, -0.16, 0.68), (0.2, -0.16, 0.68), (0.2, 0.14, 0.68), (-0.2, 0.14, 0.68), (-x, y0, 0.86), (x, y0, 0.86), (x, y1, 0.86), (-x, y1, 0.86)], C["china"], skip=("b",))
    M.face([(-x, y0, 0.862), (x, y0, 0.862), (x, y1, 0.862), (-x, y1, 0.862)], C["water"])
    M.box((-x, y0 - 0.05, 0.82), (x, y0, 0.98), C["china"])
    for s in (-1, 1):
        M.box((s * 0.13 - 0.02, y0 - 0.02, 0.98), (s * 0.13 + 0.02, y0 + 0.02, 1.03), C["brass"])
        M.box((s * 0.13 - 0.012, y0, 1.0), (s * 0.13 + 0.012, y0 + 0.12, 1.02), C["steel"])
        _gush(M, [(s * 0.13, y0 + 0.11, 1.0), (s * 0.13, y0 + 0.12, 0.86)], 0.013)
    # Over the front and the sides, down to the floor.
    M.hexa([(-0.2, y1 + 0.01, 0.02), (0.22, y1 + 0.01, 0.02), (0.22, y1 + 0.06, 0.02), (-0.2, y1 + 0.06, 0.02), (-0.24, y1 - 0.02, 0.87), (0.26, y1 - 0.02, 0.87), (0.26, y1 + 0.02, 0.86), (-0.24, y1 + 0.02, 0.86)], C["water_lt"])
    M.hexa([(x + 0.01, -0.1, 0.02), (x + 0.05, -0.1, 0.02), (x + 0.05, 0.12, 0.02), (x + 0.01, 0.12, 0.02), (x - 0.02, -0.12, 0.87), (x + 0.02, -0.12, 0.86), (x + 0.02, 0.14, 0.86), (x - 0.02, 0.14, 0.87)], C["water"])
    return M


def drain():
    """A storm drain choked with leaves: the water wells up through it."""
    M = H.PropMesh()
    for a, b in (((-0.5, -0.32), (0.5, -0.24)), ((-0.5, 0.24), (0.5, 0.32)), ((-0.5, -0.24), (-0.42, 0.24)), ((0.42, -0.24), (0.5, 0.24))):
        M.box((*a, 0), (*b, 0.085), C["iron"])
    for k in range(7):
        x = -0.36 + 0.12 * k
        M.box((x - 0.016, -0.24, 0.05), (x + 0.016, 0.24, 0.08), C["iron_dk"])
    r = random.Random(5)
    for cx, cy, s in ((-0.1, 0.05, 1.0), (0.2, -0.08, 0.8)):
        M.tube([(0.05, 0.3 * s), (0.1, 0.22 * s), (0.125, 0.09 * s)], 8, lambda k: C["water_dk" if k == 0 else "water"], (cx, cy), cap1=C["water"])
    for k in range(15):
        a, d = r.uniform(0, 6.28), r.uniform(0.15, 0.62)
        E._flat(M, math.cos(a) * d, math.sin(a) * d * 0.7, 0.088 + 0.002 * (k % 5), 0.05, 0.028, r.uniform(0, 3), C["dry" if k % 2 else "dry_lt"])
    return M


def bulb():
    """A bare bulb on its cord (the glass is the game's own: hazardProps.js)."""
    M = H.PropMesh()
    M.tube([(2.72, 0.07), (2.76, 0.07)], 10, lambda k: C["rose"], cap0=C["rose"], cap1=C["rose"])
    for a, b in (((0, 0, 2.72), (0.012, 0, 2.3)), ((0.012, 0, 2.3), (0, 0, 1.78))):
        E._bar(M, a, b, 0.007, C["cord"])
    M.tube([(1.7, 0.02), (1.72, 0.026), (1.79, 0.022)], 8, lambda k: C["brass"] if k == 0 else C["cord"], cap1=C["cord"])
    return M


def worklight():
    """A site lamp on a tripod that has sunk on one side, its cable running off."""
    M = H.PropMesh()
    top = (0, -0.02, 1.42)
    for a in (0.5, 2.6, 4.7):
        E._bar(M, top, (math.cos(a) * 0.42 + 0.06, math.sin(a) * 0.42, 0.0), 0.014, C["yellow"])
        E._bar(M, (0.02, -0.01, 0.75), (math.cos(a) * 0.21 + 0.04, math.sin(a) * 0.21, 0.7), 0.008, C["steel_dk"])
    M.box((-0.19, -0.08, 1.46), (0.19, 0.06, 1.74), C["yellow"])
    M.box((-0.16, 0.055, 1.49), (0.16, 0.068, 1.71), C["cord"])
    M.box((-0.21, -0.02, 1.4), (-0.19, 0.0, 1.62), C["steel_dk"])
    M.box((0.19, -0.02, 1.4), (0.21, 0.0, 1.62), C["steel_dk"])
    M.box((-0.21, -0.02, 1.4), (0.21, 0.0, 1.42), C["steel_dk"])
    M.box((-0.06, -0.12, 1.74), (0.06, 0.02, 1.76), C["steel_dk"])
    pts = [(0, -0.08, 1.5), (0.03, -0.16, 0.9), (0.08, -0.24, 0.1), (0.3, -0.4, 0.012), (0.55, -0.32, 0.012), (0.8, -0.55, 0.012), (1.15, -0.6, 0.012)]
    for k in range(len(pts) - 1):
        E._bar(M, pts[k], pts[k + 1], 0.01, C["cord"])
    return M


def neon():
    """The back board of a neon sign, on two chains (the tubes are the game's own)."""
    M = H.PropMesh()
    M.box((-0.46, -0.03, 1.4), (0.46, 0.02, 1.82), C["cord"])
    M.box((-0.48, -0.035, 1.38), (0.48, 0.03, 1.4), C["steel_dk"])
    M.box((-0.48, -0.035, 1.82), (0.48, 0.03, 1.84), C["steel_dk"])
    for x in (-0.4, 0.4):
        E._bar(M, (x, 0, 1.84), (x, 0, 2.74), 0.009, C["steel"])
        M.box((x - 0.04, -0.04, 2.74), (x + 0.04, 0.04, 2.77), C["steel_dk"])
    E._bar(M, (0.42, -0.06, 1.5), (0.6, -0.08, 1.1), 0.008, C["cord"])
    E._bar(M, (0.6, -0.08, 1.1), (0.4, -0.04, 1.86), 0.008, C["cord"])
    return M


def _cane(M, pts, r, col):
    """A three-sided cane through `pts`, thinner to its tip."""
    n = len(pts) - 1
    rings = []
    for k, p in enumerate(pts):
        q = pts[min(k + 1, n)]
        o = pts[max(k - 1, 0)]
        d = [q[i] - o[i] for i in range(3)]
        L = math.sqrt(sum(c * c for c in d)) or 1
        d = [c / L for c in d]
        s = (d[1], -d[0], 0.0) if abs(d[2]) < 0.95 else (1, 0, 0)
        m = math.sqrt(sum(c * c for c in s))
        s = [c / m for c in s]
        u = (s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0])
        w = r * (1 - 0.7 * k / n)
        rings.append([tuple(p[i] + w * (math.cos(a) * s[i] + math.sin(a) * u[i]) for i in range(3)) for a in (0, 2.094, 4.189)])
    for k in range(n):
        for i in range(3):
            j = (i + 1) % 3
            M.face([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], col)


def thicket():
    """Dead blackberry: canes arching over each other, waist high. Drawn three times, turned (hazardProps.js)."""
    M = H.PropMesh()
    r = random.Random(21)
    for k in range(13):
        a, d = r.uniform(0, 6.28), r.uniform(0.0, 0.45)
        x, y = math.cos(a) * d, math.sin(a) * d
        out, hi = r.uniform(0.6, 1.15), r.uniform(0.65, 1.12)
        b = a + r.uniform(-0.9, 0.9)
        at = lambda u, z: (x + math.cos(b) * out * u, y + math.sin(b) * out * u, z)
        _cane(M, [at(0, 0), at(0.1, hi * 0.6), at(0.4, hi), at(0.74, hi * 0.8), at(1.0, r.uniform(0.0, 0.25))], 0.017, C[r.choice(("cane", "cane_lt", "cane"))])
        for u, z in ((0.3, 0.9), (0.62, 0.9), (0.85, 0.55)):                                # thorns
            p = at(u, hi * z)
            t = r.uniform(0, 6.28)
            M.face([(p[0], p[1], p[2] - 0.025), (p[0], p[1], p[2] + 0.025), (p[0] + 0.07 * math.cos(t), p[1] + 0.07 * math.sin(t), p[2] + 0.03)], C["thorn"])
        for _ in range(2):                                                                  # a dead leaf or two
            u = r.uniform(0.3, 0.9)
            p = at(u, hi * (1 - abs(u - 0.5)))
            t, s = r.uniform(0, 6.28), 0.085
            c, n = math.cos(t) * s, math.sin(t) * s
            M.face([(p[0], p[1], p[2]), (p[0] + c, p[1] + n, p[2] - 0.03), (p[0] + 1.6 * c, p[1] + 1.6 * n, p[2] - 0.09), (p[0] + c - n * 0.5, p[1] + n + c * 0.5, p[2] - 0.05)], C["dry" if _ else "dry_lt"])
    return M


def window():
    """On a wall behind it (its back at y 0): a window broken in, the glass on the floor inside, canes over the sill."""
    M = H.PropMesh()
    M.face([(-0.55, 0.02, 1.0), (-0.55, 0.02, 2.05), (0.55, 0.02, 2.05), (0.55, 0.02, 1.0)], C["night"])
    for lo, hi in (((-0.62, 0, 0.93), (0.62, 0.09, 1.0)), ((-0.62, 0, 2.05), (0.62, 0.07, 2.12)), ((-0.62, 0, 1.0), (-0.55, 0.07, 2.05)), ((0.55, 0, 1.0), (0.62, 0.07, 2.05)), ((-0.02, 0, 1.0), (0.02, 0.06, 2.05))):
        M.box(lo, hi, C["frame"])
    for p in (((-0.55, 2.05), (-0.55, 1.6), (-0.4, 1.85)), ((-0.55, 1.0), (-0.3, 1.0), (-0.5, 1.22)), ((0.55, 2.05), (0.2, 2.05), (0.42, 1.82)), ((0.55, 1.0), (0.55, 1.4), (0.44, 1.1)), ((0.02, 2.05), (0.02, 1.8), (0.14, 2.05))):
        M.face([(x, 0.035, z) for x, z in p], C["glass"])
        M.face([(x, 0.034, z) for x, z in p][::-1], C["glass"])
    r = random.Random(3)
    for _ in range(9):
        x, y, a = r.uniform(-0.6, 0.6), r.uniform(0.15, 0.7), r.uniform(0, 6.28)
        M.face([(x + 0.07 * math.cos(a + t) * s, y + 0.07 * math.sin(a + t) * s, 0.008) for t, s in ((0, 1.2), (2.2, 0.7), (4.0, 0.9))], C["glass"])
    for k in range(9):
        x, w = r.uniform(-0.45, 0.45), r.uniform(-0.4, 0.4)
        z = r.uniform(1.15, 1.5)
        _cane(M, [(x, 0.03, 1.02), (x + w * 0.2, 0.3, z), (x + w * 0.6, 0.75, z * 0.8), (x + w, 1.15, 0.35), (x + w * 1.1, 1.4, 0.02)], 0.02, C["cane" if k % 3 else "cane_lt"])
    return M


def fence():
    """A length of board fence, leaning where they've come over it."""
    M = H.PropMesh()
    r = random.Random(8)
    for x in (-1.0, 1.0):
        M.box((x - 0.05, -0.1, 0), (x + 0.05, 0.0, 1.25), C["fence_dk"])
    for z in (0.32, 0.88):
        M.box((-1.05, 0.0, z), (1.05, 0.035, z + 0.09), C["fence_dk"])
    for k in range(11):
        if k == 6:
            continue
        x, h, l = -1.0 + 0.2 * k, r.uniform(1.08, 1.24), r.uniform(-0.03, 0.03) + (0.12 if k == 7 else 0)
        M.hexa([(x - 0.08, 0.035, 0.03), (x + 0.08, 0.035, 0.03), (x + 0.08, 0.06, 0.03), (x - 0.08, 0.06, 0.03), (x - 0.08 + l, 0.035, h), (x + 0.08 + l, 0.035, h - 0.03), (x + 0.08 + l, 0.06, h - 0.03), (x - 0.08 + l, 0.06, h)], C["fence"], skip=("a",))
    for k in range(7):
        x, w, z = r.uniform(-0.8, 0.8), r.uniform(-0.3, 0.3), r.uniform(1.35, 1.6)
        _cane(M, [(x, -0.3, 0.7), (x, -0.05, z - 0.1), (x + w * 0.4, 0.25, z), (x + w, 0.6, 0.8), (x + w * 1.2, 0.85, 0.3)], 0.02, C["cane" if k % 3 else "cane_lt"])
    return M


def urn():
    """An urn on its side, its lid off."""
    M = H.PropMesh()
    prof = [(-0.2, 0.06), (-0.17, 0.075), (-0.06, 0.13), (0.06, 0.12), (0.12, 0.06), (0.17, 0.075)]
    T = H.PropMesh()
    T.tube(prof, 10, lambda k: C["urn_lt" if k == 2 else "urn"], cap0=C["urn"], cap1=C["ash_dk"])
    T.tube([(0.0, 0.085), (0.025, 0.08), (0.06, 0.02), (0.085, 0.025)], 10, lambda k: C["urn_lt" if k == 1 else "urn"], (0.3, 0.05), C["iron_dk"], C["urn"])
    for f, col in zip(T.faces, T.cols):
        pts = [T.verts[i] for i in f]
        if max(p[0] for p in pts) > 0.2:
            M.face([(p[0] + 0.05, p[1] + 0.1, p[2]) for p in pts], col)                         # (the lid, flat on the floor)
        else:
            M.face([(p[0] - 0.12, p[2] - 0.14, p[1] + 0.13) for p in pts][::-1], col)           # (its mouth to +Y)
    return M


def bonfire():
    """A fire long out: a ring of stones, grey logs, and a stake with a board."""
    M = H.PropMesh()
    r = random.Random(6)
    for k in range(10):
        a = k * 0.628
        x, y, s = math.cos(a) * 0.42, math.sin(a) * 0.42, r.uniform(0.06, 0.09)
        q = [(x + s * 1.2 * math.cos(a + t), y + s * 1.2 * math.sin(a + t)) for t in (0.6, 2.4, 3.9, 5.6)]
        M.hexa([(px, py, 0) for px, py in q] + [(x + (px - x) * 0.6, y + (py - y) * 0.6, s * 1.4) for px, py in q], C["stone" if k % 2 else "stone_dk"], skip=("a",))
    for a, z in ((0.3, 0.05), (1.5, 0.09), (2.6, 0.13)):
        c, s = math.cos(a) * 0.27, math.sin(a) * 0.27
        E._bar(M, (-c, -s, z), (c, s, z + 0.03), 0.035, C["char"])
    M.box((-0.03, -0.62, 0), (0.03, -0.56, 1.1), C["post"])
    M.box((-0.34, -0.56, 0.78), (0.34, -0.535, 1.12), C["board_lt"])
    return M


def bowl():
    """The stand with the Ash Wednesday bowl."""
    M = H.PropMesh()
    M.tube([(0, 0.17), (0.04, 0.16), (0.08, 0.04), (0.62, 0.035), (0.68, 0.08)], 8, lambda k: C["post"], cap0=C["post"])
    M.tube([(0.68, 0.06), (0.74, 0.15), (0.8, 0.18)], 10, lambda k: C["bowl"], cap1=C["ash"])
    M.tube([(0.8, 0.13), (0.84, 0.05)], 8, lambda k: C["ash"], cap1=C["ash_dk"])
    return M


BUILD = {f.__name__: f for f in (rimroad, rimground, rimboards, cone, plank, pipe, basin, drain, bulb, worklight, neon, thicket, window, fence, urn, bonfire, bowl)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_hazard_props.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
