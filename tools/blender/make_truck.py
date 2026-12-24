"""Midnight Shift: the Decrepit Truck (Blender 5.3). docs/EVENT_SCENES.md.

An old pickup in parts, one file (public/models/props/truck.glb, <= 100 KB): `cab` and `bed` (standing on the ground), and
what moves, each round its own hinge: `doorl` (the driver's), `doorr`, `bonnet`, `wheel`. src/play/truck.js hangs them:
change both. True size, 1.84 across and 4.9 long. The front is at -Y (the game's +Z), the driver's side at +X.

  blender --background --factory-startup --python make_truck.py -- [--glb out.glb]
"""

import argparse
import os
import sys

import bpy  # noqa: F401  (first: the kits need it loaded)

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import investigator_kit as K  # noqa: E402
import make_event_props as E  # noqa: E402
import make_hand_props as H  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "truck.glb")
C = K.palette(paint="#6f5236", paint_lt="#84643f", paint_dk="#523b27", rust="#7e3f1e", rust_dk="#5c2d17", primer="#6c6e68", glass="#28343c", dark="#0c0c0e", inside="#1c1a18",
              chrome="#8e8e88", chrome_dk="#5c5d5a", rubber="#1d1e20", hub="#77786f", wood="#6d5236", seat="#4a3a2c", lamp="#3a3830", tail="#6a1c18", grime="#4a4036")
W = 0.92                # half its width
HINGE = (0.9, -0.72)    # the driver's door: x, y of its hinge (src/play/truck.js)


def cab():
    M = H.PropMesh()
    # The frame, and the engine's box: open on top (the bonnet is apart).
    M.box((-0.5, -2.3, 0.34), (0.5, 0.5, 0.46), C["dark"])
    for s in (-1, 1):
        x = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        bx = lambda a, b, y0, y1, z0, z1, col: M.box((x(a, b)[0], y0, z0), (x(a, b)[1], y1, z1), C[col])
        bx(0.66, 0.74, -2.2, -0.72, 0.5, 1.02, "paint_dk")                    # the engine's side
        # Fenders over the front wheels: arched.
        bx(0.68, W, -2.24, -2.02, 0.5, 0.8, "paint")
        bx(0.68, W, -2.1, -1.0, 0.8, 0.9, "paint_lt" if s > 0 else "primer")
        bx(0.68, W, -1.16, -0.72, 0.5, 0.8, "paint")
        bx(0.68, W, -0.72, 0.44, 0.38, 0.5, "rust" if s > 0 else "paint_dk")   # the sill
        # The pillars, the roof's edge, behind the door.
        bx(0.8, 0.88, 0.36, 0.5, 0.5, 1.72, "paint")
        M.hexa([(x(0.8, 0.88)[0], -0.78, 1.04), (x(0.8, 0.88)[1], -0.78, 1.04), (x(0.8, 0.88)[1], -0.7, 1.04), (x(0.8, 0.88)[0], -0.7, 1.04),
                (x(0.74, 0.82)[0], -0.46, 1.72), (x(0.74, 0.82)[1], -0.46, 1.72), (x(0.74, 0.82)[1], -0.38, 1.72), (x(0.74, 0.82)[0], -0.38, 1.72)], C["paint"])
        # Lamps: a round eye each side; one of them cracked (the game lights the other).
        M.box((x(0.5, 0.7)[0], -2.29, 0.66), (x(0.5, 0.7)[1], -2.2, 0.86), C["chrome_dk"])
        M.box((x(0.53, 0.67)[0], -2.3, 0.69), (x(0.53, 0.67)[1], -2.28, 0.83), C["lamp"])
    M.box((-0.56, -2.3, 0.3), (0.56, -2.2, 0.34), C["dark"])
    M.box((-0.74, -0.78, 0.5), (0.74, -0.7, 1.04), C["paint_dk"])                # the bulkhead
    M.box((-0.5, -2.24, 0.52), (0.5, -2.18, 1.0), C["dark"])                     # the grille
    for k in range(3):
        M.box((-0.5, -2.262, 0.58 + k * 0.15), (0.5, -2.235, 0.64 + k * 0.15), C["chrome"])
    M.box((-0.74, -2.24, 0.98), (0.74, -2.16, 1.03), C["paint"])
    M.box((-0.95, -2.44, 0.4), (0.95, -2.32, 0.54), C["chrome"])                 # the bumper, rust along it
    M.box((-0.96, -2.445, 0.4), (-0.5, -2.31, 0.46), C["rust"])
    M.box((-0.42, -2.0, 0.46), (0.42, -0.95, 0.84), C["chrome_dk"])              # the engine
    # Inside: floor, bench seat, dash, wheel.
    M.box((-0.8, -0.7, 0.44), (0.8, 0.44, 0.5), C["inside"])
    M.box((-0.78, -0.12, 0.5), (0.78, 0.4, 0.8), C["seat"])
    M.box((-0.78, 0.26, 0.8), (0.78, 0.42, 1.3), C["seat"])
    M.box((-0.78, -0.7, 0.86), (0.78, -0.5, 1.04), C["inside"])
    M.box((0.26, -0.44, 0.98), (0.58, -0.4, 1.2), C["dark"])
    # Windscreen, back window, roof.
    M.hexa([(-0.8, -0.76, 1.05), (0.8, -0.76, 1.05), (0.8, -0.735, 1.05), (-0.8, -0.735, 1.05), (-0.74, -0.44, 1.71), (0.74, -0.44, 1.71), (0.74, -0.415, 1.71), (-0.74, -0.415, 1.71)], C["glass"])
    M.box((-0.88, 0.44, 0.5), (0.88, 0.5, 1.14), C["paint"])
    M.box((-0.8, 0.45, 1.14), (0.8, 0.48, 1.66), C["glass"])
    M.box((-0.86, -0.5, 1.7), (0.86, 0.52, 1.77), C["paint_lt"])
    return M


def bed():
    M = H.PropMesh()
    M.box((-0.5, 0.5, 0.34), (0.5, 2.34, 0.48), C["dark"])
    M.box((-0.86, 0.56, 0.62), (0.86, 2.36, 0.68), C["wood"])
    for k in range(4):
        M.box((-0.6 + k * 0.4, 0.58, 0.68), (-0.58 + k * 0.4, 2.34, 0.684), C["dark"])
    M.box((-0.9, 0.56, 0.6), (0.9, 0.62, 1.08), C["paint"])
    for s in (-1, 1):
        x = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        bx = lambda a, b, y0, y1, z0, z1, col: M.box((x(a, b)[0], y0, z0), (x(a, b)[1], y1, z1), C[col])
        bx(0.84, W, 0.56, 2.4, 0.84, 1.08, "paint" if s > 0 else "paint_lt")
        bx(0.84, W, 0.56, 1.0, 0.48, 0.84, "paint")
        bx(0.84, W, 1.98, 2.4, 0.48, 0.84, "rust")
        bx(0.93, 0.98, 0.98, 2.0, 0.8, 0.88, "paint_dk")
        bx(0.8, 0.84, 1.0, 1.98, 0.5, 0.9, "grime")
        bx(W, W + 0.004, 0.66, 0.94, 0.5, 0.7, "rust")
        bx(0.72, 0.86, 2.4, 2.42, 0.7, 0.8, "tail")
    M.box((-0.84, 2.34, 0.62), (0.84, 2.4, 1.06), C["paint_lt"])                 # the tailgate
    M.box((-0.5, 2.4, 0.72), (0.2, 2.404, 0.9), C["rust_dk"])
    M.box((-0.8, 2.42, 0.42), (0.8, 2.5, 0.52), C["chrome_dk"])
    M.box((-0.5, 0.8, 0.68), (-0.05, 1.2, 0.84), C["grime"])                    # sacking, and a spare tyre
    M.tube([(0.68, 0.3), (0.84, 0.3)], 10, lambda k: C["rubber"], cap0=C["rubber"], cap1=C["dark"], axis_xy=(0.36, 1.7))
    return M


def _door(s, col):
    """From its hinge (the front edge) back along +Y, `s` its outer side."""
    M = H.PropMesh()
    x = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
    bx = lambda a, b, y0, y1, z0, z1, c: M.box((x(a, b)[0], y0, z0), (x(a, b)[1], y1, z1), C[c])
    bx(-0.05, 0.02, 0.0, 1.08, -0.5, 0.06, col)
    bx(-0.04, 0.0, 0.36, 1.08, 0.66, 0.72, col)
    bx(-0.04, 0.0, 1.02, 1.08, 0.06, 0.66, col)
    M.hexa([(x(-0.04, 0.0)[0], 0.0, 0.06), (x(-0.04, 0.0)[1], 0.0, 0.06), (x(-0.04, 0.0)[1], 0.06, 0.06), (x(-0.04, 0.0)[0], 0.06, 0.06),
            (x(-0.04, 0.0)[0], 0.32, 0.72), (x(-0.04, 0.0)[1], 0.32, 0.72), (x(-0.04, 0.0)[1], 0.38, 0.72), (x(-0.04, 0.0)[0], 0.38, 0.72)], C[col])
    # The glass: a sloping front edge.
    (a, b) = x(-0.026, -0.016)
    M.hexa([(a, 0.05, 0.06), (b, 0.05, 0.06), (b, 1.02, 0.06), (a, 1.02, 0.06), (a, 0.35, 0.66), (b, 0.35, 0.66), (b, 1.02, 0.66), (a, 1.02, 0.66)], C["glass"])
    bx(0.02, 0.05, 0.86, 1.0, -0.08, -0.05, "chrome")
    bx(0.02, 0.024, 0.1, 0.5, -0.5, -0.36, "rust")
    bx(0.02, 0.1, 0.06, 0.1, 0.06, 0.1, "chrome_dk")                             # the mirror's arm
    bx(0.08, 0.2, 0.05, 0.08, 0.04, 0.2, "chrome_dk")
    return M


def doorl():
    return _door(1, "primer")          # (the driver's: from another truck)


def doorr():
    return _door(-1, "paint")


def bonnet():
    """From its hinge at the windscreen, forward along -Y."""
    M = H.PropMesh()
    M.box((-0.74, -1.46, 0.0), (0.74, 0.0, 0.05), C["paint"])
    M.box((-0.5, -1.44, 0.05), (0.5, 0.0, 0.1), C["paint_lt"])
    M.box((-0.06, -1.44, 0.1), (0.06, -0.04, 0.115), C["chrome_dk"])
    M.box((0.52, -1.1, 0.05), (0.72, -0.5, 0.054), C["rust"])
    M.box((-0.4, -1.3, 0.1), (-0.12, -1.0, 0.104), C["rust_dk"])
    return M


def wheel():
    """Its axle along X, at the origin."""
    M = H.PropMesh()
    import math
    n = 14
    ring = lambda r, x: [(x, r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for (r0, x0, r1, x1, col) in ((0.2, -0.1, 0.34, -0.1, "rubber"), (0.34, -0.1, 0.36, -0.07, "rubber"), (0.36, -0.07, 0.36, 0.07, "rubber"), (0.36, 0.07, 0.34, 0.1, "rubber"), (0.34, 0.1, 0.2, 0.1, "rubber"),
                                  (0.2, 0.1, 0.17, 0.06, "hub"), (0.17, -0.06, 0.2, -0.1, "hub")):
        a, b = ring(r0, x0), ring(r1, x1)
        for k in range(n):
            q = (k + 1) % n
            M.face([a[k], b[k], b[q], a[q]], C[col])
    M.face(ring(0.17, 0.06), C["hub"])
    M.face(ring(0.17, -0.06)[::-1], C["dark"])
    return M


BUILD = {f.__name__: f for f in (cab, bed, doorl, doorr, bonnet, wheel)}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_truck.py")
    ap.add_argument("--glb", default=GLB)
    E.BUILD = BUILD
    E.build(ap.parse_args(argv).glb)
