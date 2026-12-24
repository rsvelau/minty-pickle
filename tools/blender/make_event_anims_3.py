"""Midnight Shift: the third event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

The plain Events, built as the other two files are: public/models/investigators/event-clips-3.glb, <= 450 KB.

  React_<Event>, _Short    the whole of it (React_Hail: whatever drives up; React_Heli: whatever flies over)
  Find_, Hold_, Use_Passage   the Hidden Passage, which stops for a choice
  Hear_Scream, Sit_Talk, Carry_Walk, Carried   the other people in them

  blender --background --factory-startup --python make_event_anims_3.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_2 as B  # noqa: E402

A, S, P, H, body, legs, LD, RD, BACK, _shock, arms = B.A, B.S, B.P, B.H, B.body, B.legs, B.LD, B.RD, B.BACK, B._shock, B.arms
SUNK, FLY, WIDE, SITTING, SHUT = B.SUNK, B.FLY, B.WIDE, B.SITTING, B.SHUT
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-3.glb")


# ---- The plain Events (src/play/townSights.js): the town's night going on around them. -------------------------------------

BROW = ((-0.07, 0.17, 1.71), (0, -1, 0.2), (1, 0.15, 0.1), (-1, 0.1, -0.3))                      # a hand over the eyes
_WAVE = lambda x, s=1, y=0.12, z=1.98: ((x * s, y, z), (s, 0.1, 0), (0.25 * x, 0.05, 1), (-s, 0, 0.1))
CHEST = ((-0.0, 0.17, 1.3), (0.4, 0.1, 0.9), (0.9, -0.05, 0.4), (-0.8, 0.3, -0.8))


def _hail(x, lean=2, look=(-2, 6)):
    return P(H(P(body(lean, 8, look, loc=(0, -0.06, -0.02)), legs("L", 20, 14)), R=_WAVE(x)), LD)


def react_hail():
    """An engine: round to it, a hand up against the lights, then an arm over the head."""
    see = P(H(P(body(0, 16, (2, 14)), legs("L", 12, 9)), R=BROW), LD)
    return [(0.0, None), (0.3, P(body(0, 10, (0, 44)), LD, RD)), (0.55, P(body(0, 14, (0, 40)), LD, RD)), (0.85, see), (1.15, see), (1.42, _hail(-0.22)), (1.64, _hail(-0.52, 4)), (1.86, _hail(-0.2)), (2.08, _hail(-0.52, 4)),
            (2.3, _hail(-0.24)), (2.7, _hail(-0.4)), (3.2, P(body(2, 6, (2, 10)), legs("L", 14, 10), LD, RD)), (4.8, P(body(1, 6, (2, 4)), legs("L", 14, 10), LD, RD))]


def react_hail_short():
    return [(0.0, None), (0.25, _hail(-0.22)), (0.45, _hail(-0.52, 4)), (0.65, _hail(-0.22)), (1.0, _hail(-0.45)), (1.4, P(body(2, 6, (2, 10)), legs("L", 14, 10), LD, RD)), (2.8, P(body(1, 6, (2, 4)), legs("L", 14, 10), LD, RD))]


def react_heli():
    """A gale out of nowhere, a light from straight above; both arms going."""
    left = {k: v for k, v in arms((0, 0, -1), (0.8, -0.3, -0.5), (0, 0, -1), (0.8, -0.5, -0.3)).items() if k.endswith("_L")}
    wind = lambda t, r: _shock(P(H(P(body(17, t, (-8, t), r, (0, -0.02, -0.12)), legs("L", 28, 34, 6)), R=((-0.03, 0.3, 1.66), (0.2, -0.6, 0.7), (1, 0, 0.3), (-1, 0.2, -0.2))), left), 0.8)
    up = lambda x: H(P(body(-9, 0, (-30, 0), loc=(0, 0.04, -0.05)), legs("L", 22, 20, 7)), R=_WAVE(-x, 1, 0.1, 1.97), L=_WAVE(-x, -1, 0.1, 1.97))
    return [(0.0, None), (0.25, P(body(2, 0, (-6, 20)), LD, RD)), (0.5, wind(6, 3)), (0.85, wind(-5, -4)), (1.15, wind(4, 3)), (1.45, up(0.2)), (1.68, up(0.55)), (1.9, up(0.18)), (2.12, up(0.55)), (2.34, up(0.18)), (2.6, up(0.5)),
            (3.0, up(0.2)), (3.6, P(body(-6, 0, (-24, 0)), legs("L", 20, 16, 6), LD, RD)), (4.8, P(body(-3, 0, (-16, 0)), legs("L", 18, 14, 5), LD, RD))]


def react_heli_short():
    f = {t: p for t, p in react_heli()}
    return [(0.0, None), (0.25, f[0.5]), (0.5, f[1.45]), (0.7, f[1.68]), (0.9, f[1.9]), (1.15, f[2.12]), (1.7, f[3.6]), (2.8, f[4.8])]


# The landing is 0.36 high; they are moved up it, and down through it, by eventActs.js `fall-through`.
_STUCK = lambda lean, look, R=None, L=None, a=None: P(H(P(body(lean, 0, look, loc=(0, -0.02, -0.36)), SUNK), R=R, L=L), a or {})
_BRACE = lambda s: ((0.3 * s, 0.42, 0.05), (-s, 0.2, 0.1), (0, 1, -0.1), (s, -0.3, 0.6))


def react_fall():
    """Up a step, and up another, and it isn't there. Then, since they're down there: what's that?"""
    grope = lambda x, y, look: _STUCK(44, look, R=((x, y, -0.12), (0.3, 0.9, 0.2), (0, 0.3, -1), (-1, 0, 0.3)), L=_BRACE(1))
    hold = lambda look=(20, -4): _STUCK(8, look, R=((-0.05, 0.36, 0.92), (0.1, 0.2, 1), (0.3, 0.9, 0.3), (-1, 0, -0.6)), L=((0.3, 0.3, 0.42), (-0.4, 0.4, 0.8), (-0.2, 1, -0.2), (1, 0, -0.3)))
    return [(0.0, None), (0.3, P(body(8, 0, (12, 0), loc=(0, -0.04, -0.02)), legs("R", 46, 58), LD, RD)), (0.6, P(body(4, 0, (6, 0)), legs("R", 14, 10), LD, RD)), (0.85, P(body(7, 0, (6, 0), loc=(0, -0.1, -0.03)), legs("L", 26, 18), LD, RD)),
            (1.02, _shock(_STUCK(16, (24, 0), a=FLY), 1)), (1.2, _shock(_STUCK(38, (0, 0), R=_BRACE(-1), L=_BRACE(1)), 0.8)), (1.55, _STUCK(30, (-6, 10), R=_BRACE(-1), L=_BRACE(1))), (1.8, _STUCK(34, (30, 0), R=_BRACE(-1), L=_BRACE(1))),
            (2.1, grope(-0.02, 0.32, (22, 0))), (2.35, grope(0.06, 0.4, (10, 12))), (2.6, grope(-0.02, 0.36, (22, 0))), (2.95, hold()), (3.35, hold((24, 4))), (3.75, P(body(20, 0, (4, 0), loc=(0, 0, -0.14)), legs("R", 34, 44), WIDE)),
            (4.1, P(body(5, 0, (12, 0), loc=(0, 0.02, -0.03)), legs("R", 12, 10), LD, RD)), (4.4, P(BACK(0.06, 0, (14, 0)), LD, RD))]


def react_fall_short():
    f = {t: p for t, p in react_fall()}
    return [(0.0, None), (0.22, f[0.3]), (0.42, f[0.85]), (0.55, f[1.02]), (0.72, f[1.2]), (0.98, f[2.1]), (1.18, f[2.35]), (1.45, f[2.95]), (1.75, f[3.75]), (2.1, f[4.4])]


# The lid's near edge is 0.62 ahead, its hinge 0.95 beyond (eventActs.js `hidden-passage`).
def _lid(deg, look=(8, 0)):
    a = math.radians(deg)
    y, z = 1.57 - 0.95 * math.cos(a), 0.1 + 0.95 * math.sin(a)
    return P(H(P(body(48 - deg * 0.55, 0, look, loc=(0, 0.05, -0.32 + deg * 0.005)), legs("L", 48 - deg * 0.5, 74 - deg)), R=((-0.09, y, z), (1, 0, 0), (0, 0.8, -0.3), (-1, 0, 0.1)), L=((0.09, y, z), (-1, 0, 0), (0, 0.8, -0.3), (1, 0, 0.1))))


_PEER_IN = lambda look, lean=22: P(H(P(body(lean, 0, look, loc=(0, 0.02, -0.1)), legs("L", 26, 34)), R=((-0.2, 0.36, 0.72), (0.2, 0.3, 1), (0.3, 0.9, -0.3), (-1, -0.2, 0)), L=((0.2, 0.32, 0.74), (-0.2, 0.3, 1), (-0.3, 0.9, -0.3), (1, -0.2, 0))))


def find_passage():
    """What covers it swept back; a ring; and up it comes."""
    low = lambda y, z=0.14: P(H(P(body(46, 0, (0, 0), loc=(0, 0.05, -0.34)), legs("L", 50, 78)), R=((-0.2, y, z), (0.9, 0.2, 0.2), (0, 1, -0.4), (-1, 0, 0.2)), L=((0.2, y, z), (-0.9, 0.2, 0.2), (0, 1, -0.4), (1, 0, 0.2))))
    return [(0.0, None), (0.3, P(body(4, 0, (26, 0)), LD, RD)), (0.7, low(0.56)), (1.05, low(0.86, 0.2)), (1.35, _lid(0)), (1.5, _lid(0)), (1.78, _lid(24)), (2.02, _lid(50)), (2.3, _PEER_IN((14, 0))), (2.5, _PEER_IN((18, 0)))]


def find_passage_short():
    return [(0.0, None), (0.32, _lid(0)), (0.56, _lid(28)), (0.74, _lid(50)), (1.1, _PEER_IN((18, 0)))]


def hold_passage():
    return [(0.0, _PEER_IN((18, 0))), (0.9, _PEER_IN((22, 8), 27)), (1.7, _PEER_IN((22, -8), 27)), (2.4, _PEER_IN((-2, 34), 14)), (3.1, _PEER_IN((-2, 40), 14)), (4.0, _PEER_IN((18, 0)))]


def use_passage():
    """Down close, an ear to it: it goes a long way."""
    k = lambda lean, look: A._near(lean, look, R=((-0.2, 0.52, 0.16), (0.6, 0.3, 0.3), (0, 1, -0.3), (-1, 0, 0.3)), L=((0.2, 0.52, 0.16), (-0.6, 0.3, 0.3), (0, 1, -0.3), (1, 0, 0.3)))
    return [(0.0, _PEER_IN((18, 0))), (0.45, k(46, (-4, 0))), (0.9, k(54, (0, 16))), (1.5, k(54, (0, 20))), (2.2, k(46, (-6, 0))), (3.8, k(40, (-8, 0)))]


def use_passage_short():
    f = {t: p for t, p in use_passage()}
    return [(0.0, f[0.0]), (0.3, f[0.45]), (0.6, f[0.9]), (2.4, f[3.8])]


# At a door, 0.68 off (play.js toDoor): its handle to their right.
_KNOB = lambda y=0.6, z=1.0: ((-0.3, y, z), (0.9, 0, 0.3), (0.1, 1, 0), (-1, -0.2, -0.4))
_PULL = lambda k, two=True, look=(6, -8): P(H(P(body(10 - 20 * k, -4, look, loc=(0, -0.05 + 0.16 * k, -0.03 - 0.05 * k)), legs("L", 20, 16 + 12 * k)), R=_KNOB(0.6 - 0.03 * k), L=((-0.17, 0.58 - 0.03 * k, 1.04), (-0.9, 0, 0.3), (-0.1, 1, 0), (1, -0.2, -0.5)) if two else None), {} if two else LD)
_FLAT = lambda x, z, y=0.58, look=(0, 0), lean=4: P(H(P(body(lean, 0, look, loc=(0, -0.04, -0.01)), legs("L", 14, 11)), L=((x, y, z), (-0.3, 0.1, 1), (-0.1, 0.5, 1), (1, 0, -0.5))), RD)


def react_nailed():
    """It won't. It still won't. Then, a step back, and there's why."""
    prise = lambda k: P(H(P(body(8 - 16 * k, 0, (0, 0), loc=(0, -0.04 + 0.14 * k, -0.03 - 0.03 * k)), legs("L", 20, 18)), R=((-0.2, 0.54, 1.33), (1, 0, 0.1), (0.1, 0.6, 0.8), (-1, 0, -0.4)), L=((0.2, 0.54, 1.33), (-1, 0, 0.1), (-0.1, 0.6, 0.8), (1, 0, -0.4))))
    return [(0.0, None), (0.35, _PULL(0, False)), (0.55, _PULL(0.5, False)), (0.7, _PULL(0.1, False)), (0.9, _PULL(0)), (1.12, _PULL(1)), (1.26, _PULL(0.6)), (1.42, _PULL(1)), (1.75, P(BACK(0.16, 0, (-14, 0)), LD, RD)), (2.1, P(BACK(0.16, 0, (4, 6)), LD, RD)),
            (2.4, _FLAT(0.02, 1.36)), (2.6, _FLAT(0.16, 1.35)), (2.85, prise(0)), (3.05, prise(1)), (3.2, prise(0.6)), (3.35, prise(1)), (3.65, P(BACK(0.14, 0, (12, 0)), LD, RD)), (4.0, P(BACK(0.14, 0, (4, 34)), LD, RD))]


def react_nailed_short():
    f = {t: p for t, p in react_nailed()}
    return [(0.0, None), (0.25, _PULL(0)), (0.45, _PULL(1)), (0.58, _PULL(0.5)), (0.74, _PULL(1)), (1.05, f[1.75]), (1.4, f[2.4]), (2.0, f[4.0])]


_EARS = lambda lean, look, y=0.02: _shock(P(H(P(body(lean, look[1] * 0.3, look, loc=(0, y, -0.05)), legs("L", 18, 18, 5)), R=((-0.115, 0.02, 1.6), (0, 0.3, 1), (0.3, -0.5, 0.8), (-1, 0.5, -0.2)), L=((0.115, 0.02, 1.6), (0, 0.3, 1), (-0.3, -0.5, 0.8), (1, 0.5, -0.2)))), 0.9)


def react_lockdown():
    """The handle, and the bolt goes across under their hand. Then every other one."""
    return [(0.0, None), (0.35, _PULL(0, False)), (0.5, _PULL(0.1, False)), (0.68, _shock(P(BACK(0.14, -8, (10, -6)), SHUT), 1)), (0.95, P(BACK(0.12, 0, (-22, 8)), LD, RD)), (1.25, _PULL(0)), (1.42, _PULL(0.9)), (1.55, _PULL(0.2)), (1.7, _PULL(1)),
            (2.05, _EARS(10, (6, 0), 0.08)), (2.5, _EARS(12, (4, 46), 0.1)), (3.0, _EARS(12, (2, -42), 0.1)), (3.5, P(BACK(0.12, 0, (-20, 6)), LD, RD)), (4.0, P(BACK(0.12, 0, (0, 20)), LD, RD))]


def react_lockdown_short():
    f = {t: p for t, p in react_lockdown()}
    return [(0.0, None), (0.25, f[0.35]), (0.42, f[0.68]), (0.7, f[1.25]), (0.86, f[1.42]), (1.15, f[2.05]), (1.5, f[2.5]), (2.0, f[4.0])]


def react_safehouse():
    """The lock's good. A lamp by the door, a sign on it, and that'll do."""
    hook = lambda z, y=0.52: P(H(P(body(-1, -6, (-6, -16), loc=(0, -0.03, 0)), legs("L", 14, 9)), R=((-0.46, y, z), (-0.2, 0.2, 1), (0, 1, 0.3), (-1, 0, -0.5))), LD)
    sign = lambda y, z, roll=0, look=(2, 0): H(P(body(3, 0, look, 0, (0, -0.02, -0.01)), legs("L", 12, 9)), R=((-0.2, y, z + 0.01 * roll), (0.3, 0, 1), (0.3, 0.9, 0.3), (-1, 0, -0.5)), L=((0.2, y, z - 0.01 * roll), (-0.3, 0, 1), (-0.3, 0.9, 0.3), (1, 0, -0.5)))
    return [(0.0, None), (0.32, _PULL(0, False)), (0.5, _PULL(0.6, False)), (0.62, _PULL(0.1, False)), (0.76, _PULL(0.5, False)), (0.95, _FLAT(0.1, 1.3, look=(4, 4))), (1.2, P(H(P(body(20, -8, (20, -14), loc=(0, 0, -0.08)), legs("L", 24, 26)), R=((-0.36, 0.3, 0.62), (0, 0.2, 1), (0, 1, -0.4), (-1, -0.2, 0))), LD)),
            (1.6, hook(1.72, 0.44)), (1.78, hook(1.72)), (2.0, hook(1.6)), (2.3, sign(0.34, 1.2, look=(12, 0))), (2.6, sign(0.56, 1.44)), (2.75, sign(0.56, 1.44, 3)), (2.88, sign(0.56, 1.44, -1)), (3.0, sign(0.56, 1.44)),
            (3.35, P(BACK(0.14, 0, (0, 0)), LD, RD)), (3.55, P(BACK(0.14, 0, (12, 0)), LD, RD)), (3.72, P(BACK(0.14, 0, (0, 0)), LD, RD)), (4.0, P(BACK(0.14, 0, (2, 14)), LD, RD))]


def react_safehouse_short():
    f = {t: p for t, p in react_safehouse()}
    return [(0.0, None), (0.3, f[1.6]), (0.42, f[1.78]), (0.7, f[2.3]), (0.95, f[2.6]), (1.08, f[2.75]), (1.2, f[2.88]), (1.5, f[3.35]), (1.7, f[3.55]), (2.0, f[4.0])]


def react_gunshots():
    """Down; stay down; one, two, three. Then: that's not us. Go."""
    duck = lambda k, look=(24, 0): _shock(P(H(P(body(30 * k, 0, look, loc=(0, 0.06, -0.3 * k)), legs("L", 46 * k, 76 * k, 6)), R=((-0.09, 0.2 + 0.1 * k, 1.66 - 0.42 * k), (0, 0.3, 1), (0.4, -0.3, 0.7), (-1, 0.6, 0)), L=((0.1, 0.2 + 0.1 * k, 1.66 - 0.42 * k), (0, 0.3, 1), (-0.4, -0.3, 0.7), (1, 0.6, 0)))), k)
    n = lambda z: P(H(P(body(20, 0, (-4, 28), loc=(0, 0.05, -0.2)), legs("L", 36, 54, 6)), R=((-0.13, 0.34, 1.04 + z), (0.6, -0.4, 0.4), (0.1, 0.3, 1), (-1, 0, -0.6))), LD)
    on = lambda y, z, x=-0.28: P(H(P(body(10, 30, (0, 24), loc=(0, -0.02, -0.08)), legs("L", 26, 28, 5)), R=((x, y, z), (0.5, 0.2, 0.8), (0.3, 1, 0.3), (-1, 0, -0.3))), LD)
    return [(0.0, None), (0.38, None), (0.52, duck(0.7)), (0.74, duck(0.85)), (0.86, duck(1)), (1.1, duck(1.0, (30, 0))), (1.4, duck(0.95, (0, 10))), (1.75, n(0)), (1.88, n(0.07)), (2.0, n(0)), (2.13, n(0.07)), (2.25, n(0)), (2.38, n(0.07)),
            (2.7, on(0.06, 1.5, -0.4)), (2.95, on(0.6, 1.25)), (3.15, on(0.1, 1.5, -0.4)), (3.4, on(0.6, 1.25)), (4.0, P(body(6, 26, (0, 20), loc=(0, 0, -0.03)), legs("L", 18, 16), LD, RD))]


def react_gunshots_short():
    f = {t: p for t, p in react_gunshots()}
    return [(0.0, None), (0.14, None), (0.26, f[0.52]), (0.48, f[0.86]), (0.95, f[1.4]), (1.2, f[2.7]), (1.42, f[2.95]), (2.0, f[4.0])]


def react_screams():
    """It stops them where they stand; then hands over their ears, and it goes on."""
    stop = _shock(P(body(-4, 0, (-4, -34), loc=(0, 0.05, -0.02)), legs("L", 16, 12), LD, RD), 1)
    return [(0.0, None), (0.3, None), (0.42, stop), (0.75, stop), (1.0, _EARS(14, (12, 0))), (1.6, _EARS(22, (22, -8), 0.06)), (2.4, _EARS(24, (24, 8), 0.06)), (3.4, _EARS(18, (14, 0), 0.05)), (3.75, P(BACK(0.08, 0, (2, -20)), SHUT)), (4.2, P(BACK(0.08, 0, (0, -26)), LD, RD))]


def react_screams_short():
    f = {t: p for t, p in react_screams()}
    return [(0.0, None), (0.14, f[0.42]), (0.42, f[1.0]), (1.0, f[1.6]), (1.5, f[3.4]), (2.0, f[4.2])]


def hear_scream():
    """A teammate, wherever they are."""
    back = lambda l: _shock(P(H(P(body(-6, 0, (-6, l), loc=(0, 0.1, -0.03)), legs("L", 22, 16)), R=CHEST), LD), 0.9)
    return [(0.0, None), (0.12, _shock(P(body(-2, 0, (-8, 30)), LD, RD), 1)), (0.4, back(38)), (0.9, back(30)), (1.3, back(-24)), (1.8, back(-20))]


def react_townsfolk():
    """Still warm. And the jar."""
    lid = lambda z, look=(18, -4), lean=12: P(H(P(body(lean, 0, look, loc=(0, -0.03, -0.02)), legs("L", 15, 12)), R=((-0.16, 0.6, z), (0.9, 0.2, 0.3), (0.2, 0.8, -0.7), (-1, 0, -0.3))), LD)
    smell = P(H(P(body(26, -4, (6, -4), loc=(0, -0.05, -0.05)), legs("L", 20, 18)), R=((-0.4, 0.5, 1.02), (0.9, 0.2, 0.3), (0.1, 0.8, -0.6), (-1, 0, -0.2))), LD)
    jar = lambda x, y, z, tip=0, look=(20, 6): P(H(P(body(8, 0, look, loc=(0, -0.02, -0.01)), legs("L", 13, 10)), R=((x, y, z), (0.9 * tip, 0.1, 1 - 0.95 * tip), (0.5, 0.9, 0), (-1, 0, -0.4)), L=((0.13, 0.37, 1.0), (-0.5, 0.7, 0.1), (-0.5, 0.8, 0.1), (1, 0, -0.5))))
    keep = P(H(P(body(2, 0, (14, 4)), legs("L", 10, 8)), L=((0.02, 0.17, 1.27), (-0.4, 0.1, 0.9), (-0.9, 0, 0.4), (0.9, 0.3, -0.8))), RD)
    return [(0.0, None), (0.35, P(body(6, 0, (22, 0)), LD, RD)), (0.75, lid(0.94)), (0.85, lid(0.94)), (1.1, lid(1.12, (22, 0), 8)), (1.4, smell), (1.75, P(smell, head=(-2, 0, 0))), (2.05, lid(0.94)), (2.12, lid(0.94)),
            (2.35, P(H(P(body(14, 6, (18, 10), loc=(0, -0.03, -0.02)), legs("L", 15, 12)), R=((0.2, 0.6, 0.86), (0.1, 0.1, 1), (0.6, 0.9, 0), (-1, 0, -0.4))), LD)), (2.42, P(H(P(body(14, 6, (18, 10), loc=(0, -0.03, -0.02)), legs("L", 15, 12)), R=((0.2, 0.6, 0.86), (0.1, 0.1, 1), (0.6, 0.9, 0), (-1, 0, -0.4))), LD)),
            (2.7, jar(-0.03, 0.4, 1.2)), (2.95, jar(-0.02, 0.38, 1.17, 1)), (3.2, jar(-0.02, 0.38, 1.2, 1)), (3.45, jar(-0.26, 0.4, 1.0, 0.1)), (3.8, keep), (4.3, P(keep, head=(2, 0, 8)))]


def react_townsfolk_short():
    f = {t: p for t, p in react_townsfolk()}
    return [(0.0, None), (0.26, f[2.35]), (0.34, f[2.42]), (0.62, f[2.7]), (0.8, f[2.95]), (1.1, f[3.2]), (1.35, f[3.45]), (1.65, f[3.8]), (2.1, f[4.3])]


FLOOR = {"thigh_L": ("r", (-128, -7, 0)), "shin_L": ("r", (122, 0, 0)), "foot_L": ("r", (4, 0, 0)), "thigh_R": ("r", (-122, 9, 0)), "shin_R": ("r", (108, 0, 0)), "foot_R": ("r", (10, 0, 0))}


def react_guilt():
    """A red light on the machine. They press it. They wish they hadn't. (Turned round at `turn`, by eventActs.js.)"""
    press = lambda z: P(H(P(body(12, 0, (18, 0), loc=(0, -0.03, -0.02)), legs("L", 14, 11)), R=((-0.05, 0.56, z), (0.7, 0, 0.6), (0.1, 0.8, -0.7), (-1, 0, -0.3))), LD)
    hear = lambda lean, look: P(H(P(body(lean, 0, look), legs("L", 10, 8)), R=((-0.03, 0.14, 1.5), (0.4, 0, 1), (0.6, -0.3, 0.7), (-0.8, 0.5, -0.8))), LD)
    slide = lambda z, lean=0: P(body(lean, 0, (24, 0), loc=(0, 0.24, z)), {f"{k}_{s}": ("r", v) for s in "LR" for k, v in (("thigh", (z * 105 - 14, -5 if s == "L" else 5, 0)), ("shin", (-z * 125, 0, 0)), ("foot", (z * 10 + 10, 0, 0)))}, arms((-0.4, 0.1, -1), (0.4, 0.1, -1), (-0.2, 0.5, -1), (0.2, 0.5, -1)))
    down = lambda n, sh: P(H(P(body(26, 0, (n, 0), loc=(0, 0.2, -0.8)), FLOOR), R=((-0.07, 0.16, 0.76), (0.4, 0.2, 0.8), (0.3, -0.3, 0.9), (-0.8, 0.8, -0.6)), L=((0.07, 0.16, 0.76), (-0.4, 0.2, 0.8), (-0.3, -0.3, 0.9), (0.8, 0.8, -0.6))), shoulder_L=(0, -4 - sh, 0), shoulder_R=(0, 4 + sh, 0))
    return [(0.0, None), (0.35, P(body(5, 0, (20, 0)), LD, RD)), (0.62, press(0.98)), (0.72, press(0.93)), (0.82, press(0.99)), (1.15, P(body(3, 0, (12, 8)), LD, RD)), (1.6, P(body(-3, 0, (6, 0), loc=(0, 0.03, 0)), LD, RD)), (1.95, hear(2, (16, 0))), (2.4, hear(5, (24, 0))),
            (2.8, slide(-0.04)), (3.2, slide(-0.45, 6)), (3.5, down(20, 0)), (3.9, down(30, 5)), (4.2, down(28, 0)), (4.5, down(31, 5)), (4.8, down(30, 1))]


def react_guilt_short():
    f = {t: p for t, p in react_guilt()}
    return [(0.0, None), (0.22, f[0.62]), (0.3, f[0.72]), (0.65, f[1.95]), (0.95, f[2.8]), (1.25, f[3.2]), (1.5, f[3.5]), (1.85, f[3.9]), (2.3, f[4.8])]


# The pad in the left hand, the pencil in the right (eventActs.js `survivors-testimony`).
def _note(x=0.0, look=(20, 0), z=1.13, lean=5):
    return H(P(body(lean, 0, look), legs("L", 12, 9)), R=((-0.05 + x, 0.31, z + 0.05), (-0.3, -0.4, 1), (0.6, 0.8, -0.4), (-1, -0.1, -0.5)), L=((0.08, 0.32, z), (-0.6, 0.6, 0.3), (-0.6, 0.8, 0.2), (1, 0, -0.5)))


def react_testimony():
    """Listening; writing it down; and then the thing they've been waiting for."""
    ask = lambda look: P(_note(0.0, look, 1.1, 8))
    return [(0.0, None), (0.4, ask((14, 0))), (0.7, _note(-0.04)), (0.85, _note(0.03)), (1.0, _note(-0.04)), (1.15, _note(0.04)), (1.45, ask((12, 0))), (1.6, ask((17, 0))), (1.75, ask((12, 0))), (2.0, _note(-0.04)), (2.15, _note(0.03)), (2.3, _note(-0.02)),
            (2.5, _shock(ask((8, 0)), 0.9)), (2.95, _shock(ask((10, 0)), 0.6)), (3.15, _note(-0.06, (24, 0))), (3.35, _note(0.06, (24, 0))), (3.5, _note(-0.06, (24, 0))), (3.7, _note(0.06, (24, 0))), (4.2, ask((6, 0)))]


def react_testimony_short():
    f = {t: p for t, p in react_testimony()}
    return [(0.0, None), (0.25, f[0.7]), (0.4, f[0.85]), (0.55, f[1.0]), (0.75, f[2.5]), (1.1, f[3.15]), (1.28, f[3.35]), (1.45, f[3.5]), (1.6, f[3.7]), (2.0, f[4.2])]


def react_nobody():
    """The blanket's still there. Whoever had it isn't."""
    t = lambda look: P(H(P(body(26, 0, look, loc=(0, -0.08, -0.08)), legs("L", 30, 28)), R=((-0.05, 0.66, 0.66), (0.8, 0.3, 0.2), (0, 0.9, -0.5), (-1, 0, 0))), LD)
    return [(0.0, None), (0.45, t((8, 0))), (0.95, t((14, 0))), (1.35, P(body(4, 0, (24, 0)), LD, RD)), (1.8, P(body(4, 0, (6, 38)), LD, RD)), (2.4, P(body(6, 0, (26, 0)), LD, RD))]


def sit_talk():
    """Under the blanket, telling it: a hand out, a shake of the head."""
    in_ = lambda lean, look, x=0.0: H(P(body(lean, 0, look, loc=(0, 0.34, -0.45)), SITTING), R=((-0.05 + x, 0.14, 0.94), (0.6, 0.2, 0.8), (0.9, 0.2, 0.3), (-0.8, 0.2, -0.8)), L=((0.06, 0.13, 0.98), (-0.6, 0.2, 0.8), (-0.9, 0.2, 0.3), (0.8, 0.2, -0.8)))
    out = lambda z, look: H(P(body(13, 0, look, loc=(0, 0.34, -0.45)), SITTING), R=((-0.15, 0.32, z), (0.7, 0.3, 0.6), (0.2, 1, 0.2), (-1, 0, -0.7)), L=((0.06, 0.13, 0.98), (-0.6, 0.2, 0.8), (-0.9, 0.2, 0.3), (0.8, 0.2, -0.8)))
    return [(0.0, in_(16, (10, 0))), (0.6, out(1.0, (-4, 0))), (0.9, out(1.07, (-6, 4))), (1.3, out(0.98, (-2, 0))), (1.8, in_(18, (14, 0))), (2.1, in_(18, (10, 14))), (2.4, in_(18, (10, -14))), (2.7, in_(18, (12, 8))), (3.2, in_(16, (10, 0)))]


def react_angel():
    """Something makes them stop. It comes down where they would have been."""
    step = P(body(6, 0, (2, 0), loc=(0, -0.1, -0.03)), legs("L", 24, 14), LD, RD)
    jump = _shock(P(body(-14, -10, (18, 10), loc=(0, 0.2, -0.13)), legs("L", 32, 36, 6), arms((-0.5, 0.7, 0.5), (0.5, 0.7, 0.4), (0.2, 0.6, 0.9), (-0.2, 0.6, 0.9))), 1)
    up = lambda look, h=True: P(H(P(body(-3, 0, look, loc=(0, 0.14, -0.02)), legs("L", 16, 11)), R=CHEST), LD)
    return [(0.0, None), (0.35, step), (0.6, P(body(1, 0, (0, 34), loc=(0, -0.05, -0.02)), legs("L", 20, 12), LD, RD)), (0.95, P(body(-1, 10, (-2, 52), loc=(0, 0.02, -0.01)), legs("L", 14, 10), LD, RD)), (1.36, P(body(-1, 10, (-2, 54), loc=(0, 0.03, -0.01)), legs("L", 14, 10), LD, RD)),
            (1.5, jump), (1.75, _shock(P(jump, spine=(2, 0, 0), head=(12, 0, 0)), 0.8)), (2.2, P(BACK(0.16, 2, (26, 0)), LD, RD)), (2.7, up((14, 0))), (3.2, up((-34, 0))), (3.7, up((-36, 6))), (4.2, up((-20, 0)))]


def react_angel_short():
    f = {t: p for t, p in react_angel()}
    return [(0.0, None), (0.3, f[0.95]), (0.48, f[1.36]), (0.6, f[1.5]), (0.8, f[1.75]), (1.1, f[2.2]), (1.55, f[3.2]), (2.1, f[4.2])]


def react_adrenaline():
    """Both hands shaking. They look at them until they stop."""
    def sh(k, look=(24, 0)):
        d = 0.014 * k
        return H(P(body(5, 0, look), legs("L", 10, 9)), R=((-0.13 + d, 0.36, 1.1 + d), (-0.7, 0.4, 0.2), (0.25, 1, 0.2), (-1, 0, -0.6)), L=((0.13 + d, 0.36, 1.1 - d), (0.7, 0.4, 0.2), (-0.25, 1, 0.2), (1, 0, -0.6)))
    fist = lambda z, look, s=0.0: P(H(P(body(7, 0, look, loc=(0, -0.01, -0.07)), legs("L", 24, 26, 8)), R=((-0.2, 0.3, z), (0.4, 0.2, 1), (0.3, 0.8, 0.6), (-1, 0, -0.5)), L=((0.18, 0.36, z + 0.03), (-0.4, 0.2, 1), (-0.3, 0.8, 0.6), (1, 0, -0.5))), shoulder_L=(0, -s, 0), shoulder_R=(0, s, 0))
    keys = [(0.0, None), (0.4, sh(0))]
    for i in range(9):
        keys.append((round(0.5 + i * 0.1, 2), sh((1 if i % 2 else -1) * (1.3 if i < 6 else 0.8))))
    return keys + [(1.6, sh(0.3)), (1.95, _shock(sh(0, (30, 0)), 1.1)), (2.4, P(sh(0, (28, 0)), shoulder_L=(0, 4, 0), shoulder_R=(0, -4, 0))), (2.7, fist(1.16, (0, 0), 3)), (3.1, fist(1.14, (0, 22))), (3.5, fist(1.15, (0, -20), 3)), (3.9, fist(1.15, (0, 0)))]


def react_adrenaline_short():
    f = {t: p for t, p in react_adrenaline()}
    keys = [(0.0, None), (0.22, f[0.4])] + [(round(0.3 + i * 0.09, 2), f[0.6] if i % 2 else f[0.5]) for i in range(6)]
    return keys + [(0.98, f[1.95]), (1.25, f[2.7]), (1.65, f[3.1]), (2.0, f[3.9])]


def carry_walk():
    """One end of a stretcher, a stride of it: the arms straight down and still."""
    a = arms((-0.24, 0.02, -1), (0.24, 0.02, -1), (-0.05, 0.12, -1), (0.05, 0.12, -1))
    def step(f, k):
        o = "R" if f == "L" else "L"
        s = 1 if f == "L" else -1
        if k == 0:
            q = {f"thigh_{f}": ("r", (-27, 0, 0)), f"shin_{f}": ("r", (6, 0, 0)), f"foot_{f}": ("r", (8, 0, 0)), f"thigh_{o}": ("r", (17, 0, 0)), f"shin_{o}": ("r", (22, 0, 0)), f"foot_{o}": ("r", (-14, 0, 0))}
            return P(body(5, 3 * s, (2, -3 * s), 0, (0, 0, -0.035)), q, a)
        q = {f"thigh_{f}": ("r", (-6, 0, 0)), f"shin_{f}": ("r", (8, 0, 0)), f"foot_{f}": ("r", (-2, 0, 0)), f"thigh_{o}": ("r", (-22, 0, 0)), f"shin_{o}": ("r", (56, 0, 0)), f"foot_{o}": ("r", (-6, 0, 0))}
        return P(body(5, 0, (2, 0), 0, (0.012 * s, 0, -0.005)), q, a)
    return [(0.0, step("L", 0)), (0.27, step("L", 1)), (0.54, step("R", 0)), (0.81, step("R", 1)), (1.08, step("L", 0))]


def carried():
    """Sitting up on it, holding on, looking back and at who has come. (The stretcher's top is where they'd stand.)"""
    s = lambda look, lean=-8: H(P(body(lean, 0, look, loc=(0, 0.3, -0.82)), {"thigh_L": ("r", (-92, -3, 0)), "shin_L": ("r", (6, 0, 0)), "foot_L": ("r", (4, 0, 0)), "thigh_R": ("r", (-100, 4, 0)), "shin_R": ("r", (28, 0, 0)), "foot_R": ("r", (0, 0, 0))}),
                             R=((-0.27, -0.24, 0.1), (0, 1, 0.1), (0, 0.6, -0.9), (-1, -0.4, 0.2)), L=((0.1, 0.02, 0.62), (-0.4, 0.2, 0.9), (-0.9, 0.2, 0.3), (0.9, 0.1, -0.6)))
    return [(0.0, s((6, 0))), (0.8, s((4, 36))), (1.5, s((4, 40))), (2.2, s((-4, -10), -5)), (3.0, s((6, 0)))]


CLIPS = {
    # The plain Events. `lights`: what's coming; `cut`: the camera goes to it.
    "React_Hail": (4.8, {"lights": 0.45, "cut": 2.05, "reveal": 2.6}, react_hail),
    "React_Hail_Short": (2.8, {"lights": 0.05, "cut": 0.6, "reveal": 0.9}, react_hail_short),
    "React_Heli": (4.8, {"lights": 0.2, "cut": 2.1, "reveal": 2.6}, react_heli),
    "React_Heli_Short": (2.8, {"lights": 0.05, "cut": 0.85, "reveal": 1.1}, react_heli_short),
    # `up`: onto the landing; `crack`: through it; `find`: something under there; `out`: up and off.
    "React_Fall": (4.4, {"up": 0.22, "crack": 0.93, "find": 2.65, "reveal": 2.7, "out": 3.4}, react_fall),
    "React_Fall_Short": (2.1, {"up": 0.1, "crack": 0.47, "find": 1.2, "reveal": 1.25, "out": 1.5}, react_fall_short),
    # `sweep`: what covers it; `lift`, `go`: the lid, in their hands and out of them.
    "Find_Passage": (2.5, {"sweep": 0.72, "lift": 1.5, "go": 2.04}, find_passage),
    "Find_Passage_Short": (1.1, {"sweep": 0.08, "lift": 0.34, "go": 0.75}, find_passage_short),
    "Hold_Passage": (4.0, {}, hold_passage),
    "Use_Passage": (3.8, {"cut": 1.3, "reveal": 1.9}, use_passage),
    "Use_Passage_Short": (2.4, {"cut": 0.6, "reveal": 0.95}, use_passage_short),
    "React_Nailed": (4.0, {"tug": 0.5, "tug2": 1.05, "tug3": 1.38, "reveal": 2.2, "creak": 3.02}, react_nailed),
    "React_Nailed_Short": (2.0, {"tug": 0.4, "tug2": 0.7, "reveal": 1.05}, react_nailed_short),
    # `bolt`...: they go across, one after another; `alarm`.
    "React_Lockdown": (4.0, {"bolt": 0.54, "alarm": 0.8, "reveal": 1.3, "tug": 1.4, "bolt2": 1.75, "bolt3": 2.05, "bolt4": 2.4, "bolt5": 2.9}, react_lockdown),
    "React_Lockdown_Short": (2.0, {"bolt": 0.32, "alarm": 0.42, "tug": 0.84, "bolt2": 1.0, "reveal": 1.05, "bolt3": 1.3}, react_lockdown_short),
    # `lamp`: taken up, `hook`: hung and lit; `board`: the sign, `hung`: on the door.
    "React_Safehouse": (4.0, {"tug": 0.48, "lamp": 1.2, "hook": 1.78, "board": 2.2, "hung": 2.6, "reveal": 3.0}, react_safehouse),
    "React_Safehouse_Short": (2.0, {"lamp": 0.05, "hook": 0.42, "board": 0.6, "hung": 0.95, "reveal": 1.25}, react_safehouse_short),
    "React_Gunshots": (4.0, {"bang": 0.38, "bang2": 0.76, "bang3": 1.0, "reveal": 2.4}, react_gunshots),
    "React_Gunshots_Short": (2.0, {"bang": 0.12, "bang2": 0.36, "bang3": 0.56, "reveal": 1.05}, react_gunshots_short),
    # `cut`...: each of the others, in turn; `back`.
    "React_Screams": (4.2, {"scream": 0.3, "cut": 1.5, "reveal": 1.7, "cut2": 2.15, "cut3": 2.75, "back": 3.35}, react_screams),
    "React_Screams_Short": (2.0, {"scream": 0.05, "cut": 0.75, "reveal": 0.85, "back": 1.4}, react_screams_short),
    "Hear_Scream": (1.8, {}, hear_scream),
    # `lid`, `down`: the dish; `jar`, `pour`, `put`.
    "React_Townsfolk": (4.3, {"lid": 0.85, "down": 2.08, "jar": 2.42, "pour": 2.9, "reveal": 3.1, "put": 3.42}, react_townsfolk),
    "React_Townsfolk_Short": (2.1, {"jar": 0.34, "pour": 0.78, "reveal": 0.95, "put": 1.34}, react_townsfolk_short),
    "React_Guilt": (4.8, {"play": 0.72, "reveal": 1.6, "turn": 2.42, "sit": 3.45}, react_guilt),
    "React_Guilt_Short": (2.3, {"play": 0.3, "reveal": 0.6, "turn": 0.68, "sit": 1.5}, react_guilt_short),
    "React_Testimony": (4.2, {"write": 0.65, "write2": 1.95, "reveal": 2.5, "line": 3.15}, react_testimony),
    "React_Testimony_Short": (2.0, {"write": 0.2, "reveal": 0.75, "line": 1.1}, react_testimony_short),
    "React_Nobody": (2.4, {"touch": 0.45, "reveal": 1.1}, react_nobody),
    "Sit_Talk": (3.2, {}, sit_talk),
    "React_Angel": (4.2, {"fall": 0.7, "hit": 1.42, "reveal": 2.9}, react_angel),
    "React_Angel_Short": (2.1, {"fall": 0.02, "hit": 0.54, "reveal": 1.3}, react_angel_short),
    "React_Adrenaline": (3.9, {"beat": 0.4, "reveal": 2.7}, react_adrenaline),
    "React_Adrenaline_Short": (2.0, {"beat": 0.2, "reveal": 1.25}, react_adrenaline_short),
    "Carry_Walk": (1.08, {}, carry_walk),
    "Carried": (3.0, {}, carried),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_3.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
