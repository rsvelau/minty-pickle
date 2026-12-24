"""Midnight Shift: the seventh event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

How whoever draws a Global takes it: the camera has been over the town (`cut` to `back`), and comes back to them.
public/models/investigators/event-clips-7.glb, <= 450 KB. Names, frames and `short` as in make_event_anims_5.py.

  blender --background --factory-startup --python make_event_anims_7.py -- [--glb out.glb]
"""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_5 as F  # noqa: E402

A, S, P, H, body, legs, LD, RD, BACK, _shock = F.A, F.S, F.P, F.H, F.body, F.legs, F.LD, F.RD, F.BACK, F._shock
stand, ER, EL = F.stand, F.ER, F.EL
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-7.glb")

B = 2.2                     # when the camera is back on them
OPEN = lambda s, y=0.3, z=1.02: ((0.24 * s, y, z), (0.1 * s, 1, 0.1), (0, -0.1, 1), (s, -0.2, -0.5))      # a palm turned up
CHEST = ((-0.02, 0.17, 1.3), (1, 0, 0.25), (0, -1, 0.05), (-1, -0.1, -0.5))
BROW = ((-0.03, 0.27, 1.64), (0.9, 0.1, 0.2), (0, 0.3, -1), (-1, 0.2, -0.2))
at = lambda keys: [(0.0, None), (B - 0.15, None)] + [(B + t, p) for t, p in keys]


def moon():
    """The light comes up over them. They look for where it's from; then at their own hand in it."""
    return at([(0.5, stand(-3, (-20, 8), 0.02)), (1.0, stand(-6, (-30, 4), 0.0)), (1.5, stand(-2, (-10, 0), R=OPEN(-1))), (1.95, stand(3, (20, -10), R=OPEN(-1, 0.34, 1.08))), (2.5, stand(1, (-14, 6), R=OPEN(-1, 0.3, 1.0)))])


def wind():
    """It takes them side on: an arm across their face, a foot out."""
    lean = lambda t, r, up=0.0: P(H(P(body(15, t, (6, t), r, (0, -0.02, -0.1)), legs("L", 28, 32, 6)), R=((-0.02, 0.3, 1.56 + up), (0.9, 0.1, 0.3), (0, 0.9, 0.2), (-1, 0.2, -0.3))), LD)
    return at([(0.35, _shock(lean(-12, 7), 0.7)), (0.7, lean(-6, -4, 0.03)), (1.05, lean(-10, 5)), (1.45, lean(-4, -2, 0.02)), (1.85, lean(-9, 4)), (2.5, lean(-5, 1))])


def rattle():
    """Under a roof: the whole house shakes. Up at it, round at the windows."""
    return at([(0.3, _shock(stand(-3, (-18, 10), z=-0.05), 0.7)), (0.9, stand(-5, (-28, -14), z=-0.05)), (1.4, stand(0, (-8, 34), z=-0.04)), (1.9, stand(2, (-2, -30), z=-0.04)), (2.5, stand(-2, (-18, 0), z=-0.04))])


def storm():
    """Down, both arms over their head; and then the sky, over an elbow."""
    duck = lambda k, look: P(H(P(body(16 + 20 * k, 0, look, loc=(0, 0.02, -0.06 - 0.16 * k)), legs("L", 24 + 24 * k, 30 + 36 * k)), R=((-0.12, 0.16 + 0.16 * k, 1.62 - 0.3 * k), (0.8, -0.2, 0.3), (0.2, 0.2, -1), (-1, 0.4, 0.1)), L=((0.12, 0.16 + 0.16 * k, 1.62 - 0.3 * k), (-0.8, -0.2, 0.3), (-0.2, 0.2, -1), (1, 0.4, 0.1))))
    return at([(0.3, _shock(duck(1, (22, 0)), 1)), (0.8, duck(1, (24, 6))), (1.3, duck(0.5, (0, 14))), (1.8, stand(8, (-20, 18), z=-0.06)), (2.5, stand(5, (-16, -10), z=-0.05))])


def outage():
    """Nothing. One way, the other; a hand out in front of them."""
    feel = lambda x, look: stand(8, look, 0.02, z=-0.04, R=((-0.1 + x, 0.48, 1.12), (0, 0.8, 0.6), (0, 0.6, -0.8), ER))
    return at([(0.3, stand(-2, (0, 34), z=-0.03)), (0.8, stand(2, (2, -36), z=-0.04)), (1.25, feel(0, (4, -10))), (1.65, feel(0.16, (2, 14))), (2.0, feel(-0.1, (2, -12))), (2.5, feel(0.04, (0, 4)))])


def panic():
    """Shouting on every side: hands up, back a step, round and round."""
    up = lambda lean, look, k=0.0: P(H(P(BACK(0.05, lean, look)), R=((-0.24, 0.3, 1.24 + k), (0.1, 0.2, 1), (0, 1, 0.1), ER), L=((0.24, 0.3, 1.2 + k), (-0.1, 0.2, 1), (0, 1, 0.1), EL)))
    return at([(0.3, _shock(up(-3, (0, 36), 0.05), 0.8)), (0.75, up(0, (2, -38))), (1.2, up(2, (-6, 26), 0.03)), (1.65, up(2, (4, -22))), (2.5, stand(8, (6, 10), z=-0.05))])


def church():
    """A hand to their chest, and a breath they've held for hours."""
    return at([(0.5, stand(-1, (-4, 0), R=CHEST)), (1.0, stand(-4, (-12, 0), 0.0, R=CHEST)), (1.55, stand(6, (24, 0), R=CHEST)), (1.95, stand(5, (22, 0), R=CHEST)), (2.5, stand(0, (-2, 0), R=CHEST))])


def shelter():
    """There! An arm out to it, and the other brings the rest along."""
    there = lambda k: stand(3, (0, -20), 0.04, R=((-0.36, 0.52 + 0.02 * k, 1.38), (-0.4, 1, 0.1), (0, -0.1, -1), (-1, 0, -0.5)))
    come = lambda z, y: stand(2, (0, 26), 0.02, L=((0.26, y, z), (-0.1, -0.2, 1), (0, -1, 0.2), EL))
    return at([(0.35, there(0)), (0.75, there(1)), (1.1, come(1.42, 0.42)), (1.35, come(1.3, 0.2)), (1.6, come(1.42, 0.42)), (1.85, come(1.3, 0.2)), (2.5, stand(4, (0, -14)))])


def search():
    """The beam goes over them: a hand to their brow, then the other arm up to it."""
    wave = lambda x: H(stand(-3, (-12, 0), 0.03, L=((0.2 + x, 0.12, 1.96), (0.2 * x, 0, 1), (0, 1, 0), (1, 0, 0))), R=None)
    return at([(0.3, _shock(stand(-3, (4, -10), R=BROW), 0.7)), (0.8, stand(0, (-4, 6), R=BROW)), (1.15, wave(-0.1)), (1.4, wave(0.24)), (1.65, wave(-0.1)), (1.9, wave(0.24)), (2.5, stand(1, (-6, 0), R=BROW))])


CLIPS = {f"React_{n}": (B + 2.5, {"cut": 0.04, "back": B, "reveal": B + 0.25, "short": 2.3, **ev}, fn) for n, fn, ev in (
    ("Moon", moon, {}), ("Winds", wind, {}), ("Rattle", rattle, {}), ("Storm", storm, {"flash": B + 0.12}), ("Outage", outage, {}),
    ("Panic", panic, {}), ("Church", church, {}), ("Shelter", shelter, {}), ("Searchlight", search, {"beam": B + 0.05}))}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_7.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
