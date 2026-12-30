"""Midnight Shift: the ninth event-clip library (Blender 5.3). docs/EVIDENCE_ART.md, "Finding it".

How an investigator finds each clue: public/models/investigators/event-clips-9.glb, <= 450 KB. One or more a clue.

  Find_Eyes     Eyes in the Dark. Follows their Walk along the wall: they feel it, look round, turn to the window
                and hold a light on it until there is nothing there

The window is on their left as they come; the act (src/play/findActs.js) turns them to it between `turn` and `face`.
Names, frames and `short` as in make_event_anims_5.py.

  blender --background --factory-startup --python make_event_anims_9.py -- [--glb out.glb]
"""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_8 as G  # noqa: E402

A, S, P, H, body, legs, LD, RD, _shock, stand, EL, ER = G.A, G.S, G.P, G.H, G.body, G.legs, G.LD, G.RD, G._shock, G.stand, G.EL, G.ER
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-9.glb")

# The light, in the left hand: at the hip, and held up by the shoulder.
LOW = ((0.23, 0.3, 1.02), (0, 1, -0.25), (-1, 0, 0.1), EL)
LIT = lambda dx=0.0, dz=0.0, y=0.4: ((0.17 + dx, y, 1.44 + dz), (0, 1, 0.0), (-1, 0, 0.1), (1, 0, -0.6))
WARD = lambda y=0.32, z=1.3: ((-0.12, y, z), (0.35, 0.1, 1), (0, 1, 0.1), (-1, 0.1, -0.5))


def find_eyes():
    """They stop. Something is looking at them. They don't want to look, and look; and go at it with the light."""
    lit = lambda lean, look, step="L", y=0.0, dx=0.0, k=0.5, R=None, z=-0.06, turn=0: _shock(H(P(body(lean, turn, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=LIT(dx), R=R), k)
    pivot = P(H(P(body(4, 16, (4, 26), loc=(0, 0, -0.03)), {"thigh_L": ("r", (-26, -10, 0)), "shin_L": ("r", (40, 0, 0)), "foot_L": ("r", (-8, 0, 0)), "thigh_R": ("r", (4, 5, 0)), "shin_R": ("r", (8, 0, 0)), "foot_R": ("r", (-8, 0, 0))}), L=LOW), RD)
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.22, stand(5, (12, 0), z=-0.03, L=LOW)), (0.45, _shock(stand(1, (2, 0), z=-0.03, L=LOW), 0.9)), (0.85, _shock(stand(1, (2, 6), z=-0.03, L=LOW), 1)),
            (1.1, _shock(stand(0, (0, 52), turn=8, z=-0.03, L=LOW), 1)), (1.3, _shock(stand(0, (0, 56), turn=10, z=-0.03, L=LOW), 1)), (1.5, _shock(pivot, 0.8)),
            (1.72, lit(-7, (4, 0), y=0.1, R=WARD(0.26, 1.34), k=1.1)), (2.0, lit(-3, (-2, 0), y=0.06, R=WARD(), k=0.9)), (2.5, lit(1, (-3, 2), y=0.03, R=WARD(0.34, 1.26), k=0.7)), (3.0, lit(8, (-6, 0), y=-0.02, R=WARD(0.36, 1.2), k=0.6)),
            (3.45, lit(13, (-10, 0), y=-0.05, k=0.4, z=-0.08)), (3.85, lit(13, (-8, 18), y=-0.05, dx=0.05, k=0.3, z=-0.08, turn=4)), (4.3, lit(10, (-6, -16), y=-0.04, dx=-0.06, k=0.2, turn=-4)), (4.75, lit(4, (0, 0), y=0, k=0.1, z=-0.04)), (5.3, stand(2, (8, 0), L=LOW))]


# see: they feel it; look: their head comes round; turn..face: the body; light: it's on the glass; gone: there's nothing in it.
CLIPS = {
    "Find_Eyes": (5.3, {"see": 0.4, "look": 0.95, "turn": 1.32, "face": 1.72, "light": 1.8, "back": 2.75, "gone": 3.5, "short": 3.0}, find_eyes),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_9.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
