"""Midnight Shift: the second event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

event-clips.glb is full, so the Hazards (and what comes after them) have their own file, built the same way with the same
tools: public/models/investigators/event-clips-2.glb, <= 450 KB.

  React_<Hazard>, _Short   what it does to whoever finds it

  blender --background --factory-startup --python make_event_anims_2.py -- [--glb out.glb]
"""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims as A  # noqa: E402

S, P, body, legs, LD, RD, BACK, _shock = A.S, A.P, A.body, A.legs, A.LD, A.RD, A.BACK, A._shock
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-2.glb")


def arms(r, l, rf=None, lf=None):
    """Both arms out along `r` and `l` (x to their left, metres ahead, up), the forearms along `rf` and `lf`."""
    d = lambda v: ("a", (v[0], -v[1], v[2]))
    return {"upperarm_R": d(r), "forearm_R": d(rf or r), "hand_R": ("r", (0, 0, 0)), "upperarm_L": d(l), "forearm_L": d(lf or l), "hand_L": ("r", (0, 0, 0))}


# -- Sinkhole: a step, and there's nothing under it.

STEP_ON = P(body(7, 0, (10, 0), loc=(0, -0.13, -0.05)), legs("L", 27, 16), LD, RD)
# The front foot goes through: that leg straight and reaching down, the back one folding.
SUNK = {"thigh_L": ("r", (-27, -3, 0)), "shin_L": ("r", (10, 0, 0)), "foot_L": ("r", (30, 0, 0)), "thigh_R": ("r", (-14, 6, 0)), "shin_R": ("r", (84, 0, 0)), "foot_R": ("r", (-40, 0, 0))}


def _over(lean, look, a, turn=0.0, roll=0.0, y=-0.1, z=-0.3):
    return _shock(P(body(lean, turn, look, roll, (0, y, z)), SUNK, a), 0.8)


FLY = arms((-1, 0.25, 0.15), (1, 0.25, 0.15), (-0.8, 0.5, 0.5), (0.8, 0.5, 0.5))
WIND_R = arms((-0.7, -0.1, 0.9), (0.9, 0.3, -0.35), (-0.4, 0.2, 1), (0.8, 0.6, -0.1))
WIND_L = arms((-0.9, 0.3, -0.35), (0.7, -0.1, 0.9), (-0.8, 0.6, -0.1), (0.4, 0.2, 1))
WIDE = arms((-0.85, 0.1, -0.5), (0.85, 0.1, -0.5), (-0.75, 0.65, -0.2), (0.75, 0.65, -0.2))
# Off the back foot, the front knee up out of it.
LEAP = P(body(-17, 0, (12, 0), loc=(0, 0.12, -0.04)), arms((-0.8, 0.6, 0.45), (0.8, 0.6, 0.45), (-0.5, 1, 0.5), (0.5, 1, 0.5)),
         thigh_L=(-62, -4, 0), shin_L=(58, 0, 0), foot_L=(4, 0, 0), thigh_R=(-6, 4, 0), shin_R=(12, 0, 0), foot_R=(-6, 0, 0))
LAND = _shock(P(body(17, 0, (6, 0), loc=(0, 0.2, -0.17)), legs("R", 28, 58, 7), WIDE), 1)


def _peer(look, k=1.0):
    """Leaning out to see down it, no nearer than they must."""
    return P(body(23 * k, 0, look, loc=(0, 0.1, -0.07)), legs("L", 20, 24, 5), arms((-0.6, -0.2, -0.85), (0.6, -0.2, -0.85), (-0.5, 0.35, -0.8), (0.5, 0.35, -0.8)))


def react_sinkhole():
    """The ground gives under one foot; arms going round; back off it; then a look over the edge."""
    return [
        (0.0, None),
        (0.5, STEP_ON),
        (0.68, P(body(9, 0, (26, 0), loc=(0, -0.14, -0.08)), legs("L", 27, 20), LD, RD)),                 # it moved
        (0.84, _over(19, (18, 0), FLY)),
        (1.06, _over(23, (12, 0), WIND_R, 8, -5)),
        (1.28, _over(17, (14, 0), WIND_L, -8, 5)),
        (1.5, _over(21, (12, 0), WIND_R, 7, -4)),
        (1.72, LEAP),
        (1.98, LAND),
        (2.3, _shock(P(body(12, 0, (12, 0), loc=(0, 0.2, -0.12)), legs("R", 24, 44, 6), WIDE), 0.8)),
        (2.8, _peer((22, 0), 0.7)),
        (3.2, _peer((30, 10))),
        (3.6, _peer((30, -10))),
        (4.0, P(BACK(0.12, 0, (12, 0)), LD, RD)),
    ]


def react_sinkhole_short():
    f = {t: p for t, p in react_sinkhole()}
    return [(0.0, None), (0.22, STEP_ON), (0.36, f[0.84]), (0.54, f[1.06]), (0.72, f[1.28]), (0.9, LEAP), (1.1, LAND), (1.5, _peer((28, 0))), (1.7, _peer((28, -6))), (2.0, f[4.0])]


# `sag`: it moves; `go`: it falls in; `land`: they're off it; `reveal`: what it means.
CLIPS = {
    "React_Sinkhole": (4.0, {"sag": 0.6, "go": 0.8, "land": 1.98, "reveal": 2.4}, react_sinkhole),
    "React_Sinkhole_Short": (2.0, {"sag": 0.24, "go": 0.34, "land": 1.1, "reveal": 1.15}, react_sinkhole_short),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_2.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
