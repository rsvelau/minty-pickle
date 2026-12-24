"""Midnight Shift: the Police Cruiser and the Rescue Helicopter (Blender 5.3). docs/EVENT_SCENES.md.

Two files (public/models/props/cruiser.glb, helicopter.glb, <= 100 KB each), each in the parts that move, true size; the
front at -Y (the game's +Z). src/play/patrol.js hangs them: change both.
  cruiser: `shell` (standing on the ground), `tyre` (its axle along X at the origin). Its lamps are the game's.
  helicopter: `hull` (its skids' feet at z 0), `rotor` and `tailrotor` (round their own hubs).

  blender --background --factory-startup --python make_cruiser.py -- [--glb-dir dir]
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

DIR = os.path.join(K.REPO, "public", "models", "props")
C = K.palette(navy="#1c2c4a", navy_lt="#28406a", white="#cfd2d0", white_dk="#a8aca8", glass="#18222a", glass_lt="#2a3a44", dark="#0c0c0e", chrome="#8e9294", rubber="#1a1b1d", hub="#8a8d8e",
              lamp="#4a4838", tail="#6a1c18", bar="#24262a", red="#8a1c18", blue="#1c2c8a", gold="#c8a030", orange="#c85a1c", orange_dk="#98420f", steel="#7c8286", steel_dk="#4c5054")
S2 = (-1, 1)


def _sx(M, s, a, b, y0, y1, z0, z1, col):
    M.box((min(s * a, s * b), y0, z0), (max(s * a, s * b), y1, z1), C[col])


def _slab(M, y0, y1, z0a, z0b, w0, z1a, z1b, w1, col, skip=()):
    """Across the car, from y0 to y1: its underside at z0a..z0b and w0 half wide, its top at z1a..z1b and w1."""
    M.hexa([(-w0, y0, z0a), (w0, y0, z0a), (w0, y1, z0b), (-w0, y1, z0b), (-w1, y0, z1a), (w1, y0, z1a), (w1, y1, z1b), (-w1, y1, z1b)], C[col], skip=skip)


def shell():
    """A big old saloon, 5.2 long, 1.96 across, 1.45 to the roof: dark blue, white doors and roof."""
    M = H.PropMesh()
    W = 0.98
    _slab(M, -2.45, 2.45, 0.24, 0.24, 0.9, 0.36, 0.36, 0.9, "dark")
    # The sides: a piece between the wheels and one over each, so the arches are open.
    for s in S2:
        for a, b, z0, col in ((-2.5, -1.94, 0.34, "navy"), (-1.94, -1.12, 0.76, "navy"), (-1.12, -0.74, 0.34, "navy"), (-0.74, 1.02, 0.34, "white"), (1.02, 1.2, 0.34, "navy"), (1.2, 2.02, 0.76, "navy"), (2.02, 2.6, 0.38, "navy")):
            _sx(M, s, 0.78, W, a, b, z0, 0.88, col)
        _sx(M, s, W, W + 0.012, -0.72, 1.0, 0.6, 0.64, "gold")
        _sx(M, s, W, W + 0.004, 0.13, 0.145, 0.36, 0.88, "white_dk")
        for y in (0.02, 0.86):
            _sx(M, s, W, W + 0.02, y - 0.09, y + 0.05, 0.76, 0.79, "chrome")
        _sx(M, s, W - 0.02, W + 0.14, -0.72, -0.6, 0.94, 1.06, "navy")          # mirrors
    # Bonnet, boot, nose and tail.
    _slab(M, -2.5, -0.78, 0.74, 0.86, 0.78, 0.86, 0.97, 0.95, "navy_lt")
    _slab(M, 1.48, 2.6, 0.8, 0.74, 0.78, 0.97, 0.9, 0.95, "navy_lt")
    M.box((-0.78, -2.5, 0.36), (0.78, -2.36, 0.86), C["navy"])
    M.box((-0.78, 2.46, 0.38), (0.78, 2.6, 0.88), C["navy"])
    M.box((-0.46, -2.52, 0.56), (0.46, -2.5, 0.8), C["dark"])
    for k in range(4):
        M.box((-0.46, -2.53, 0.585 + k * 0.055), (0.46, -2.515, 0.6 + k * 0.055), C["chrome"])
    M.box((-1.0, -2.68, 0.34), (1.0, -2.5, 0.5), C["chrome"])
    M.box((-1.0, 2.6, 0.36), (1.0, 2.74, 0.52), C["chrome"])
    for s in S2:
        _sx(M, s, 0.52, 0.86, -2.52, -2.49, 0.58, 0.78, "chrome")
        _sx(M, s, 0.55, 0.83, -2.53, -2.51, 0.61, 0.75, "lamp")
        _sx(M, s, 0.5, 0.92, 2.59, 2.612, 0.62, 0.78, "tail")
    M.box((-0.26, 2.6, 0.6), (0.26, 2.61, 0.74), C["white"])
    # The push bar.
    for x in (-0.34, 0.34):
        M.box((x - 0.04, -2.8, 0.3), (x + 0.04, -2.68, 0.88), C["bar"])
    for z in (0.5, 0.78):
        M.box((-0.5, -2.8, z), (0.5, -2.74, z + 0.06), C["bar"])
    # The glasshouse: dark glass all round, the pillars over it, a white roof.
    _slab(M, -0.8, 1.5, 0.88, 0.88, 0.9, 1.0, 1.0, 0.88, "glass", skip=("a",))
    M.hexa([(-0.88, -0.8, 0.96), (0.88, -0.8, 0.96), (0.88, 1.5, 0.96), (-0.88, 1.5, 0.96), (-0.7, -0.22, 1.39), (0.7, -0.22, 1.39), (0.7, 1.02, 1.39), (-0.7, 1.02, 1.39)], C["glass"])
    for s in S2:
        for y0, y1 in ((-0.8, -0.22), (0.34, 0.36), (1.5, 1.02)):
            E._bar(M, (s * 0.885, y0, 0.96), (s * 0.705, y1, 1.39), 0.03, C["white"])
    _slab(M, -0.27, 1.07, 1.38, 1.38, 0.74, 1.44, 1.44, 0.68, "white")
    # The bar on the roof: red and blue, dead (the game lights them).
    M.box((-0.62, 0.2, 1.44), (0.62, 0.42, 1.48), C["bar"])
    M.box((-0.6, 0.22, 1.48), (-0.12, 0.4, 1.58), C["red"])
    M.box((0.12, 0.22, 1.48), (0.6, 0.4, 1.58), C["blue"])
    M.box((-0.12, 0.22, 1.48), (0.12, 0.4, 1.54), C["chrome"])
    E._bar(M, (0.5, 2.2, 0.9), (0.5, 2.35, 1.9), 0.006, C["bar"])
    # The spotlight by the driver's pillar.
    M.tube([(0.9, 0.03), (1.0, 0.03)], 6, lambda k: C["chrome"], axis_xy=(0.98, -0.62), cap1=C["chrome"])
    M.box((0.92, -0.72, 1.0), (1.04, -0.56, 1.12), C["chrome"])
    return M


def tyre():
    M = H.PropMesh()
    n = 14
    ring = lambda r, x: [(x, r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for (r0, x0, r1, x1, col) in ((0.2, -0.1, 0.33, -0.1, "rubber"), (0.33, -0.1, 0.35, -0.07, "rubber"), (0.35, -0.07, 0.35, 0.07, "rubber"), (0.35, 0.07, 0.33, 0.1, "rubber"), (0.33, 0.1, 0.2, 0.1, "rubber"), (0.2, 0.1, 0.12, 0.08, "hub"), (0.12, -0.08, 0.2, -0.1, "dark")):
        a, b = ring(r0, x0), ring(r1, x1)
        for k in range(n):
            q = (k + 1) % n
            M.face([a[k], b[k], b[q], a[q]], C[col])
    M.face(ring(0.12, 0.08), C["chrome"])
    M.face(ring(0.12, -0.08)[::-1], C["dark"])
    return M


def hull():
    """A rescue helicopter, 7.4 long without its rotor: orange and white."""
    M = H.PropMesh()
    # Sections along Y: (y, half width, z bottom, z top).
    sec = [(-2.6, 0.3, 0.95, 1.3), (-2.2, 0.72, 0.72, 1.62), (-1.2, 0.95, 0.6, 2.25), (0.9, 0.98, 0.6, 2.35), (1.9, 0.6, 0.95, 2.25), (4.6, 0.16, 1.62, 1.95)]
    def ring(y, w, a, b):
        c = 0.35
        h = b - a
        return [(-w * 0.7, y, a), (w * 0.7, y, a), (w, y, a + h * c), (w, y, b - h * c), (w * 0.62, y, b), (-w * 0.62, y, b), (-w, y, b - h * c), (-w, y, a + h * c)]
    cols = [["white", "glass", "glass", "glass", "glass", "glass", "glass", "white"], ["orange", "orange", "glass", "glass", "glass_lt", "glass", "glass", "orange"],
            ["orange", "orange", "white", "white", "white_dk", "white", "white", "orange"], ["orange_dk", "orange", "orange", "white", "white_dk", "white", "orange", "orange"], ["orange_dk", "orange", "orange", "orange", "white", "orange", "orange", "orange"]]
    for i in range(5):
        a, b = ring(*sec[i]), ring(*sec[i + 1])
        for k in range(8):
            q = (k + 1) % 8
            M.face([a[k], a[q], b[q], b[k]], C[cols[i][k]])
    M.face(ring(*sec[0])[::-1], C["white"])
    M.face(ring(*sec[-1]), C["orange"])
    for s in S2:                                              # the door, open on the dark
        _sx(M, s, 0.975, 0.99, -0.5, 0.55, 0.85, 2.05, "dark")
        _sx(M, s, 0.985, 1.03, 0.6, 1.0, 0.85, 2.02, "orange")
        E._bar(M, (s * 0.95, -1.9, 0.06), (s * 0.95, 1.5, 0.06), 0.045, C["steel_dk"])
        E._bar(M, (s * 0.95, -1.9, 0.06), (s * 0.95, -2.2, 0.22), 0.04, C["steel_dk"])
        for y in (-1.1, 0.8):
            E._bar(M, (s * 0.95, y, 0.06), (s * 0.55, y, 0.68), 0.035, C["steel_dk"])
    M.box((-0.42, -0.7, 2.3), (0.42, 1.1, 2.62), C["orange"])
    M.box((-0.09, -0.09, 2.62), (0.09, 0.09, 2.95), C["steel_dk"])
    M.hexa([(-0.05, 4.2, 1.85), (0.05, 4.2, 1.85), (0.05, 4.75, 1.85), (-0.05, 4.75, 1.85), (-0.04, 4.7, 2.95), (0.04, 4.7, 2.95), (0.04, 5.05, 2.95), (-0.04, 5.05, 2.95)], C["orange"])
    M.box((-0.7, 3.7, 1.74), (0.7, 4.05, 1.79), C["white"])
    M.box((-0.12, -2.0, 0.55), (0.12, -1.75, 0.7), C["chrome"])  # the searchlight's housing
    return M


def rotor():
    M = H.PropMesh()
    M.tube([(-0.05, 0.16), (0.08, 0.13)], 8, lambda k: C["steel"], cap0=C["steel_dk"], cap1=C["steel"])
    for k in range(4):
        a = math.pi / 2 * k
        c, s = math.cos(a), math.sin(a)
        r = lambda x, y, z: (c * x - s * y, s * x + c * y, z)
        M.hexa([r(0.12, -0.12, 0.0), r(4.1, -0.12, 0.05), r(4.1, 0.1, 0.05), r(0.12, 0.1, 0.0), r(0.12, -0.12, 0.03), r(4.1, -0.12, 0.075), r(4.1, 0.1, 0.075), r(0.12, 0.1, 0.03)], C["steel_dk"])
    return M


def tailrotor():
    """Round X."""
    M = H.PropMesh()
    M.box((-0.05, -0.05, -0.05), (0.05, 0.05, 0.05), C["steel"])
    M.box((-0.012, -0.06, -0.72), (0.012, 0.06, 0.72), C["steel_dk"])
    M.box((-0.012, -0.72, -0.06), (0.012, 0.72, 0.06), C["steel_dk"])
    return M


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_cruiser.py")
    ap.add_argument("--glb-dir", default=DIR)
    d = ap.parse_args(argv).glb_dir
    E.LIMIT = 800     # (one of each at most, and the file has its own cap)
    for name, parts in (("cruiser", (shell, tyre)), ("helicopter", (hull, rotor, tailrotor))):
        E.BUILD = {f.__name__: f for f in parts}
        E.build(os.path.join(d, f"{name}.glb"))
