"""Midnight Shift: the fourth event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

The survivors of the Decision cards: two people acting together. public/models/investigators/event-clips-4.glb, <= 450 KB.

  Find_<Who>, Hold_<Who>, Use_<Who>, _Short     the investigator, as in the other scenes that stop for a choice
  <Who>_Met, _Hurt (loops), _Helped, _Short     the survivor, at the same moments
  Leave_Someone, Reach_Out                      walking away, and the one who is left: the same for them all

Every point is in the investigator's frame (x to their left, metres ahead, metres up): TO() puts it into the survivor's.
src/play/survivorSights.js says where each survivor is (`at`, `turn`): change both.

  blender --background --factory-startup --python make_event_anims_4.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_3 as C  # noqa: E402

A, S, P, H, body, legs, LD, RD, BACK, _shock, arms = C.A, C.S, C.P, C.H, C.body, C.legs, C.LD, C.RD, C.BACK, C._shock, C.arms
SUNK, SITTING, SHUT, WIDE = C.SUNK, C.SITTING, C.SHUT, C.WIDE
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-4.glb")


def TO(at, turn):
    """Scene to survivor: they stand (or would) at `at` (x, ahead), turned `turn` radians (pi: facing the investigator)."""
    s, c = math.sin(turn), math.cos(turn)

    def way(v):
        return (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])

    def point(p):
        return way((p[0] - at[0], p[1] - at[1], p[2]))
    return point, way


# ---- Wounded Deputy: down against his cruiser, a hand clamped on his arm. ------------------------------------------------
DEPUTY = ((0.45, 0.445), math.pi - 0.5)
_pt, _way = TO(*DEPUTY)
ARM = (0.09, 0.62, 0.5)              # his left upper arm, where it's bound
GIVE = (0.02, 0.5, 0.74)             # the pistol changes hands


def _down(lean=-7, look=(6, 0), R=None, L=None, roll=0, turn=0):
    """Sat on the ground, his back to something, one knee up. The hurt arm lies in his lap."""
    leg = {"thigh_L": ("r", (-88, -6, 0)), "shin_L": ("r", (5, 0, 0)), "foot_L": ("r", (2, 0, 0)), "thigh_R": ("r", (-124, 7, 0)), "shin_R": ("r", (84, 0, 0)), "foot_R": ("r", (-24, 0, 0))}
    lap = ((0.13, 0.02, 0.27), (-0.7, 0.3, 0.5), (-0.7, 0.7, -0.1), (1, -0.5, -0.4))
    return H(P(body(lean, turn, look, roll, (0, 0.3, -0.81)), leg), R=R or CLAMP, L=L or lap)


CLAMP = ((0.2, -0.24, 0.54), (0.3, 0.1, 1), (1, 0.2, 0.05), (-0.8, 0.5, -0.8))
GROUND = ((-0.36, -0.3, 0.05), (0, 1, 0.1), (-0.1, 0.9, -0.5), (-1, -0.5, 0.2))
WARD = ((-0.16, 0.24, 0.72), (0.1, -0.2, 1), (0, 0.4, 1), (-1, 0, -0.5))
HIP = ((-0.27, -0.2, 0.2), (0, 0.7, 0.6), (0.2, 0.7, -0.7), (-1, -0.6, 0.3))


def deputy_met():
    """Nearly gone. Somebody's there: a hand up to stop them. Oh. It's you."""
    out = lambda look, r=0: _down(-3, look, R=WARD, roll=r)
    return [(0.0, _down(4, (34, -10))), (0.3, _down(4, (36, -10))), (0.52, _shock(out((-4, 18)), 1)), (0.95, _shock(out((-2, 22), 2), 0.6)), (1.3, out((4, 20))), (1.7, _down(-8, (0, 20))), (2.1, _down(-9, (-6, 16))), (2.4, _down(-7, (2, 18)))]


def deputy_met_short():
    return [(0.0, _down(4, (34, -10))), (0.25, _shock(_down(-3, (-4, 18), R=WARD), 0.8)), (0.65, _down(-7, (2, 18))), (1.1, _down(-7, (2, 18)))]


def deputy_hurt():
    b = lambda k, look, r=0: P(_down(-7 - 3 * k, look, roll=r), shoulder_L=(0, -4 * k, 0), shoulder_R=(0, 4 * k, 0))
    return [(0.0, b(0, (2, 18))), (0.45, b(1, (0, 18))), (0.95, b(0, (8, 14))), (1.4, b(1, (12, 26), 1)), (1.9, b(0, (18, 30), 1)), (2.35, b(1, (0, 8))), (2.8, b(0, (-6, 0))), (3.2, b(1, (-2, 10))), (3.6, b(0, (2, 18)))]


_UPR = lambda k, R=None, look=(0, 0): P(H(P(body(26 - 22 * k, 0, look, loc=(0, 0.02 + 0.16 * (1 - k), -0.5 + 0.48 * k)), legs("R", 74 - 66 * k, 104 - 98 * k)), R=R, L=((0.05, 0.2, 0.68 + 0.36 * k), (-0.7, 0.1, 0.6), (-1, 0.2, 0.1), (1, 0.1, -0.7))), RD if not R else {})


def _hand_in(k):
    """His right hand, taking hold of the one that pulls him up."""
    x, y, z = (0.0, 0.36, 0.72 + 0.32 * k)
    return (_pt((x, y, z)), _way((-0.3, 0.2, 1)), _way((0.1, -1, 0.2)), (-1, -0.2, -0.6))


def deputy_helped():
    """Lets go of it; bears it; and then there is something he can do for them."""
    bear = lambda k, look=(14, 26): P(_down(-6 + 2 * k, look, R=GROUND, roll=-2 * k), shoulder_L=(0, -7 * k, 0))
    draw = _down(-2, (18, -24), R=HIP, turn=-6)
    hold = lambda look=(4, 20): _down(5, look, R=(_pt(GIVE), _way((0, 0.1, 1)), _way((-0.1, -1, 0.05)), (-1, -0.2, -0.5)))
    grip = lambda k, look=(-8, 14): H(P(_down(6 + 8 * k, look)), R=_hand_in(0))
    return [(0.0, _down(-7, (2, 18))), (0.4, bear(0)), (0.75, bear(1)), (1.05, bear(0.3)), (1.45, bear(1, (20, 20))), (1.8, bear(0.2, (8, 24))), (2.25, _shock(bear(1.6, (-16, -6)), 0.7)), (2.55, bear(0, (6, 20))),
            (2.85, draw), (3.2, hold()), (3.42, hold((0, 18))), (3.62, _down(-4, (-2, 18), R=WARD)), (3.95, grip(0)), (4.25, _UPR(0.05, _hand_in(0.1), (-14, 10))), (4.6, _UPR(0.7, _hand_in(0.75), (-4, 12))), (4.85, _UPR(1, _hand_in(1), (0, 12))), (5.3, _UPR(1, None, (4, 14)))]


def deputy_helped_short():
    f = {t: p for t, p in deputy_helped()}
    return [(0.0, f[0.0]), (0.2, f[0.4]), (0.5, f[1.45]), (0.8, f[2.25]), (1.05, f[2.85]), (1.3, f[3.2]), (1.5, f[3.62]), (1.7, f[3.95]), (1.95, f[4.25]), (2.2, f[4.6]), (2.5, f[5.3])]


def reach_out():
    """The one who is left: a hand out after them, for as long as there's anyone to see it."""
    out = lambda y, z, look: _down(9, look, R=((-0.02, y, z), (0.2, 0.1, 1), (0.1, 1, 0.1), (-1, -0.2, -0.5)))
    return [(0.0, _down(-7, (2, 18))), (0.45, out(0.3, 0.74, (-10, 18))), (1.0, out(0.36, 0.8, (-12, 14))), (1.7, out(0.34, 0.78, (-10, 4))), (2.3, out(0.24, 0.66, (0, -4))), (2.8, _down(-2, (16, 0), R=GROUND)), (3.4, _down(2, (30, -6), R=GROUND))]


# The investigator.
_SHOULDER = ((0.12, 0.66, 0.66), (0.4, 0.2, 0.8), (0.4, 0.9, -0.2), (-1, 0, -0.5))
_KNEE_L = ((0.13, 0.3, 0.6), (-0.3, 0.8, 0.3), (0, 0.9, -0.5), (1, -0.3, 0.2))
_by = lambda lean=22, look=(4, -4), R=_SHOULDER, L=_KNEE_L: A._kneel(lean, look, R=R, L=L)


def find_deputy():
    """Somebody down. They look; they go to him; a hand on his shoulder."""
    see = _shock(P(BACK(0.05, 0, (22, -14)), LD, RD), 0.8)
    stop = P(H(P(body(10, 0, (20, -12), loc=(0, 0.02, -0.12)), legs("L", 28, 30)), R=((-0.16, 0.42, 1.12), (0, -0.2, 1), (0, 0.5, 1), (-1, 0, -0.5)), L=((0.18, 0.42, 1.1), (0, -0.2, 1), (0, 0.5, 1), (1, 0, -0.5))))
    return [(0.0, None), (0.3, see), (0.7, stop), (1.0, P(stop, head=(10, 0, -8))), (1.45, _by(18, (6, -8), R=((-0.05, 0.46, 0.8), (0.1, 0.1, 1), (0.2, 0.9, 0.4), (-1, 0, -0.5)))), (1.85, _by()), (2.4, _by(24, (10, 4)))]


def find_deputy_short():
    f = {t: p for t, p in find_deputy()}
    return [(0.0, None), (0.22, f[0.3]), (0.6, f[1.45]), (0.85, f[1.85]), (1.1, f[2.4])]


def hold_deputy():
    return [(0.0, _by(24, (10, 4))), (0.7, _by(26, (16, 8))), (1.3, _by(24, (2, -10))), (1.9, _by(21, (-2, -46))), (2.4, _by(21, (-2, -52))), (3.0, _by(23, (0, -10))), (3.5, _by(24, (6, -8))), (4.0, _by(24, (10, 4)))]


def _wind(a, look=(14, 6), lean=30):
    """The roll going round his arm, `a` turns of it; the other hand keeps the end down."""
    t = 2 * math.pi * a
    at = (ARM[0] - 0.13 * math.cos(t), ARM[1] - 0.03 - 0.1 * math.sin(t), ARM[2] + 0.03)
    return _by(lean, look, R=(at, (0.1, 0.1, 1), (0.6 * math.cos(t) + 0.2, 0.8, 0.0), (-1, -0.1, -0.2)), L=((ARM[0] + 0.1, ARM[1] - 0.1, ARM[2] - 0.07), (-0.2, 0.3, 1), (-0.6, 0.8, 0), (1, -0.2, -0.2)))


def _bind(t0, t1, turns, n):
    return [(t0 + (t1 - t0) * k / n, _wind(turns * k / n)) for k in range(n + 1)]


_TAKE = lambda y, z, look=(12, 0): _by(16, look, R=((GIVE[0] - 0.02, y, z), (0, 0.1, 1), (0.1, 1, 0), (-1, 0, -0.5)), L=_KNEE_L)
_RISE = lambda k: P(H(P(body(26 - 24 * k, 0, (14 - 8 * k, -8), loc=(0, 0.04 + 0.1 * k, -0.3 + 0.27 * k)), legs("L", 46 - 32 * k, 64 - 54 * k)), R=((-0.02, 0.36, 0.72 + 0.32 * k), (0.3, 0.2, 1), (0.1, 1, 0.2), (-1, -0.1, -0.6))), LD)


def use_deputy():
    """Round and round, and tied. What he has, he gives them. Then up, together."""
    pocket = _by(14, (18, -14), R=((-0.26, 0.1, 0.62), (0, 0.6, 0.6), (0.2, 0.6, -0.8), (-1, -0.6, 0.2)))
    knot = lambda w: _by(30, (12, 6), R=((ARM[0] - 0.08 - w, ARM[1] - 0.12, ARM[2] + 0.02), (0.3, 0.1, 1), (0.6, 0.8, 0), (-1, 0, -0.1)), L=((ARM[0] + 0.07 + w, ARM[1] - 0.12, ARM[2] + 0.02), (-0.3, 0.1, 1), (-0.6, 0.8, 0), (1, 0, -0.1)))
    stow = _by(10, (14, -12), R=((-0.24, 0.02, 0.66), (0, 0.6, 0.6), (0.2, 0.5, -0.8), (-1, -0.6, 0.2)))
    return [(0.0, _by(24, (10, 4))), (0.35, pocket), *_bind(0.68, 1.9, 2.0, 9), (2.08, knot(0.0)), (2.25, knot(0.07)), (2.55, _by(18, (0, -8))), (2.9, _by(15, (16, -10))), (3.22, _TAKE(0.44, 0.7)), (3.42, _TAKE(0.38, 0.76)), (3.7, stow),
            (3.95, _by(16, (2, -4), R=((-0.02, 0.36, 0.72), (0.3, 0.2, 1), (0.1, 1, 0.2), (-1, -0.1, -0.6)))), (4.25, _RISE(0.1)), (4.6, _RISE(0.75)), (4.85, _RISE(1)), (5.3, P(BACK(0.2, 0, (2, -10)), LD, RD))]


def use_deputy_short():
    f = {t: p for t, p in use_deputy()}
    return [(0.0, f[0.0]), *_bind(0.2, 0.68, 1.0, 5), (0.8, f[2.25]), (1.05, f[2.55]), (1.32, f[3.22]), (1.5, f[3.7]), (1.7, f[3.95]), (1.95, f[4.25]), (2.2, f[4.6]), (2.5, f[5.3])]


def leave_someone():
    """Up. A hand half out to them; no. Then away, and not looking back. (eventActs.js turns them and moves them off.)"""
    up = P(body(4, 0, (22, -8), loc=(0, 0.06, -0.02)), legs("L", 14, 12), LD, RD)
    near = P(H(P(body(12, 0, (18, -6), loc=(0, 0.02, -0.05)), legs("L", 20, 16)), R=((-0.02, 0.42, 1.0), (0.1, 0.3, 0.8), (0.1, 1, -0.2), (-1, 0, -0.5))), LD)
    shut = P(H(P(body(4, 0, (30, 10), loc=(0, 0.08, -0.02)), legs("L", 16, 12)), R=((-0.14, 0.24, 1.0), (0.2, 0.3, 0.8), (0.3, 0.7, -0.4), (-1, -0.3, -0.4))), LD)

    def step(f, k, look=(24, 0)):
        o, s = ("R", 1) if f == "L" else ("L", -1)
        if k == 0:
            q = {f"thigh_{f}": ("r", (-24, 0, 0)), f"shin_{f}": ("r", (6, 0, 0)), f"foot_{f}": ("r", (6, 0, 0)), f"thigh_{o}": ("r", (16, 0, 0)), f"shin_{o}": ("r", (20, 0, 0)), f"foot_{o}": ("r", (-12, 0, 0))}
            return P(body(9, 3 * s, look, 0, (0, 0, -0.03)), q, LD, RD)
        q = {f"thigh_{f}": ("r", (-5, 0, 0)), f"shin_{f}": ("r", (7, 0, 0)), f"foot_{f}": ("r", (-2, 0, 0)), f"thigh_{o}": ("r", (-20, 0, 0)), f"shin_{o}": ("r", (52, 0, 0)), f"foot_{o}": ("r", (-6, 0, 0))}
        return P(body(9, 0, look, 0, (0.012 * s, 0, -0.005)), q, LD, RD)
    return [(0.0, _by(24, (10, 4))), (0.6, up), (0.95, near), (1.25, near), (1.5, shut), (1.72, step("R", 1, (28, 10))), (1.98, step("L", 0)), (2.22, step("L", 1)), (2.48, step("R", 0)), (2.74, step("R", 1)), (3.0, step("L", 0)), (3.26, step("L", 1)), (3.4, step("L", 1))]


CLIPS = {
    # `wrap`: the bandage starts round; `tie`; `draw`, `give`, `stow`: his pistol; `up`: on their feet, both.
    "Find_Deputy": (2.4, {"see": 0.25, "down": 1.4, "reveal": 1.85}, find_deputy),
    "Find_Deputy_Short": (1.1, {"see": 0.15, "down": 0.55, "reveal": 0.85}, find_deputy_short),
    "Hold_Deputy": (4.0, {}, hold_deputy),
    "Use_Deputy": (5.3, {"take": 0.35, "wrap": 0.68, "tie": 1.95, "draw": 2.85, "give": 3.3, "reveal": 3.4, "stow": 3.72, "up": 4.25}, use_deputy),
    "Use_Deputy_Short": (2.5, {"take": 0.05, "wrap": 0.2, "tie": 0.7, "draw": 1.05, "give": 1.36, "reveal": 1.4, "stow": 1.52, "up": 1.95}, use_deputy_short),
    "Leave_Someone": (3.4, {"turn": 1.5, "reveal": 1.6}, leave_someone),
    "Deputy_Met": (2.4, {}, deputy_met),
    "Deputy_Met_Short": (1.1, {}, deputy_met_short),
    "Deputy_Hurt": (3.6, {}, deputy_hurt),
    "Deputy_Helped": (5.3, {}, deputy_helped),
    "Deputy_Helped_Short": (2.5, {}, deputy_helped_short),
    "Reach_Out": (3.4, {}, reach_out),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_4.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
