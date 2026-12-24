"""Midnight Shift: the fifth event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

The other survivors of the Decision cards, the first eight: public/models/investigators/event-clips-5.glb, <= 450 KB. The rest are
in make_event_anims_6.py; the Wounded Deputy, and how it all works, in make_event_anims_4.py.

  Find_Someone, Hold_Someone, Leave_Stand       the investigator with someone on their feet: the same for them all
  Find_Low, Hold_Low                            ... with someone on the ground (then Leave_Someone)
  Use_<Who>, <Who>_Loop, <Who>_Helped           helping them; how they are; the survivor being helped
  Reach_Stand                                   the one who is left, on their feet

`short` in a clip's events: the game makes its <Name>_Short from it, that many seconds long (characters.js).

  blender --background --factory-startup --python make_event_anims_5.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_4 as D  # noqa: E402

A, S, P, H, body, legs, LD, RD, BACK, _shock, arms, TO = D.A, D.S, D.P, D.H, D.body, D.legs, D.LD, D.RD, D.BACK, D._shock, D.arms, D.TO
SITTING, FLOOR = D.SITTING, D.C.FLOOR
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-5.glb")
PI = math.pi


class At:
    """A survivor stood at `at`, turned `turn`: hand() puts a hand at a point of the scene (the elbow stays in their own frame)."""

    def __init__(self, at, turn):
        self.pt, self.way = TO(at, turn)

    def hand(self, p, holds, hand, elbow):
        return (self.pt(p), self.way(holds), self.way(hand), elbow)


# ---- The investigator, with anyone. ------------------------------------------------------------------------------------------
ER, EL = (-1, 0, -0.5), (1, 0, -0.5)
stand = lambda lean=2, look=(6, 0), y=0.02, turn=0, z=-0.02, R=None, L=None: P(H(P(body(lean, turn, look, loc=(0, y, z)), legs("L", 18, 13)), R=R, L=L), RD if not R else {}, LD if not L else {})
EASY = lambda k=0.0, look=(6, 0), lean=4: stand(lean, look, R=((-0.14, 0.4, 1.06 + k), (0, -0.2, 1), (0, 0.6, 1), ER), L=((0.2, 0.34, 0.98 - k), (0, -0.2, 1), (0, 0.7, 0.8), EL))   # "it's all right"
low = lambda lean=24, look=(4, 0), R=None, L=None: A._kneel(lean, look, R=R or ((-0.04, 0.6, 0.62), (0, 0.1, 1), (0.1, 1, 0.1), ER), L=L or D._KNEE_L)


def find_someone():
    see = _shock(P(BACK(0.06, -2, (4, -6)), LD, RD), 0.8)
    return [(0.0, None), (0.3, see), (0.75, stand(8, (8, 4), z=-0.05)), (1.2, EASY(0.05, (4, 0), 7)), (1.6, EASY(0.0, (8, -4), 6)), (2.2, EASY())]


def hold_someone():
    return [(0.0, EASY()), (0.8, EASY(0.03, (8, 6), 6)), (1.4, EASY(0.0, (4, -4))), (2.0, stand(1, (0, -48), turn=-10)), (2.5, stand(1, (0, -52), turn=-10)), (3.1, EASY(0.02, (6, 0), 5)), (4.0, EASY())]


def find_low():
    see = _shock(P(BACK(0.05, 0, (22, 4)), LD, RD), 0.8)
    stop = stand(10, (20, 4), z=-0.12, R=((-0.16, 0.42, 1.08), (0, -0.2, 1), (0, 0.6, 1), ER))
    return [(0.0, None), (0.3, see), (0.75, stop), (1.3, low(18, (6, 0), R=((-0.1, 0.5, 0.78), (0, -0.2, 1), (0, 0.7, 0.8), ER))), (1.7, low()), (2.2, low(26, (8, 4)))]


def hold_low():
    k = lambda z, look=(8, 4), lean=26: low(lean, look, R=((-0.04, 0.6, 0.62 + z), (0, 0.1, 1), (0.1, 1, 0.1), ER))
    return [(0.0, low(26, (8, 4))), (0.7, k(0.05)), (1.3, k(0, (4, -8))), (1.9, k(-0.04, (-2, -46), 22)), (2.4, k(-0.04, (-2, -52), 22)), (3.1, k(0.03, (4, 0))), (4.0, low(26, (8, 4)))]


def leave_stand():
    f = {t: p for t, p in D.leave_someone()}
    near = stand(7, (8, 0), R=((-0.04, 0.46, 1.08), (0.1, 0.3, 0.8), (0.1, 1, -0.1), ER))
    shut = stand(2, (28, 10), 0.08, R=((-0.14, 0.24, 1.02), (0.2, 0.3, 0.8), (0.3, 0.7, -0.4), (-1, -0.3, -0.4)))
    return [(0.0, EASY()), (0.5, near), (1.15, near), (1.45, shut), *[(t, p) for t, p in f.items() if t > 1.6]]


def reach_stand():
    """Left, on their feet: a hand out, a step they don't take, and it drops."""
    out = lambda y, z, look, lean=8: stand(lean, look, 0.0, R=((-0.06, y, z), (0.2, 0.1, 1), (0.1, 1, 0.1), ER))
    return [(0.0, stand(2, (4, 0))), (0.45, out(0.5, 1.2, (-2, 0))), (1.1, out(0.56, 1.24, (-4, 6), 11)), (1.8, out(0.52, 1.2, (0, 10), 10)), (2.5, out(0.36, 1.04, (12, 8), 5)), (3.0, stand(5, (24, 4))), (3.4, stand(6, (30, 2)))]


def rise(q, k, R=None, look=(0, -12)):
    """The survivor coming up off the ground, `k` of the way, on the hand that pulls them."""
    return P(H(P(body(28 - 24 * k, 0, look, loc=(0, 0.02 + 0.2 * (1 - k), -0.54 + 0.52 * k)), legs("R", 74 - 66 * k, 106 - 100 * k)), R=R and q.hand(*R), L=((0.07, 0.24, 0.6 + 0.44 * k), (-0.7, 0.1, 0.6), (-1, 0.2, 0.1), (1, 0.1, -0.7))), RD if not R else {})


pull = lambda p, k: ((p[0], p[1], p[2] + 0.34 * k), (0.3, 0.2, 1), (0.1, -1, 0.2), (-1, -0.2, -0.6))        # their hand, at a point of the scene
heave = lambda p, k, look=(8, 10): P(H(P(body(26 - 24 * k, 0, look, loc=(0, 0.04 + 0.1 * k, -0.3 + 0.27 * k)), legs("L", 46 - 32 * k, 64 - 54 * k)), R=((p[0], p[1] - 0.03, p[2] + 0.34 * k), (0.3, 0.2, 1), (0.1, 1, 0.2), (-1, -0.1, -0.6))), LD)
take = lambda p, look=(8, 10), lean=22: low(lean, look, R=((p[0], p[1] - 0.03, p[2]), (0.3, 0.2, 1), (0.1, 1, 0.2), (-1, -0.1, -0.6)))

# ---- Injured: sat against something with a leg out, the shin broken. Two slats and a bandage. ----------------------------------
LOW = ((0.5, 0.95), PI + 0.9)          # on the ground, the legs across in front of whoever kneels there (survivorSights.js)
IN = At(*LOW)
SHIN = (0.13, 0.73, 0.15)
PULL = (0.24, 0.6, 0.72)
THIGH_R = ((-0.0, 0.0, 0.3), (0.5, 0.6, 0.4), (0.7, 0.6, -0.5), (-1, -0.4, 0.2))
THIGH_L = ((0.15, 0.04, 0.3), (-0.5, 0.6, 0.4), (-0.2, 0.9, -0.5), (1, -0.4, 0.2))
sat = lambda lean=-4, look=(4, -22), R=THIGH_R, L=THIGH_L, roll=0, turn=0: D._down(lean, look, R=R, L=L, roll=roll, turn=turn)


def injured_loop():
    b = lambda k, look, r=0: P(sat(-5 + 5 * k, look, roll=r), shoulder_L=(0, -4 * k, 0), shoulder_R=(0, 4 * k, 0))
    return [(0.0, b(0, (4, -22))), (0.5, b(1, (18, -8))), (1.0, b(0, (-8, -10), 2)), (1.5, b(1, (0, -24))), (2.1, b(0, (4, -26))), (2.7, b(1, (20, -6))), (3.2, b(0, (12, -10))), (3.8, b(0, (4, -22)))]


_splint = lambda a, look=(22, 6): low(54, look, R=((SHIN[0] - 0.02 + 0.1 * math.cos(a), SHIN[1] - 0.06, SHIN[2] + 0.05 + 0.08 * math.sin(a)), (0.4, 0.1, 0.8), (0.3, 0.9, -0.4), (-1, -0.2, 0.2)),
                                      L=((SHIN[0] + 0.12, SHIN[1] + 0.0, SHIN[2] + 0.06), (-0.4, 0.2, 0.8), (-0.4, 0.8, -0.5), (1, -0.2, 0.3)))


def use_injured():
    """Slats either side; round, and round; pulled tight. Then up."""
    turns = [(1.05 + 0.2 * k, _splint(PI * 0.5 * k * 1.4)) for k in range(7)]
    return [(0.0, low(26, (8, 4))), (0.35, low(16, (16, -16), R=((-0.28, 0.2, 0.5), (0, 0.6, 0.6), (0.2, 0.6, -0.8), (-1, -0.6, 0.2)))), (0.8, _splint(2.6)), *turns, (2.5, _splint(3.4, (26, 6))), (2.75, low(30, (0, 24))), (3.05, take(PULL)), (3.4, heave(PULL, 0.1)), (3.75, heave(PULL, 0.75)), (4.0, heave(PULL, 1)), (4.6, stand(2, (4, 14), 0.16))]


def injured_helped():
    grit = lambda k, look=(16, -14): P(sat(-4 - 4 * k, look), shoulder_L=(0, -8 * k, 0), shoulder_R=(0, 8 * k, 0))
    hop = P(rise(IN, 1, pull(PULL, 1)), thigh_L=(-14, -4, 0), shin_L=(20, 0, 0), foot_L=(-2, 0, 0))
    return [(0.0, sat()), (0.6, grit(0.2, (14, -16))), (0.9, _shock(grit(1.4, (-20, 6)), 0.6)), (1.3, grit(0.5)), (1.7, grit(1, (-10, -4))), (2.2, grit(0.4)), (2.5, _shock(grit(1.6, (-24, 4)), 0.6)), (2.8, grit(0, (0, -26))), (3.05, sat(8, (-6, -24), R=IN.hand(*pull(PULL, 0)))),
            (3.4, rise(IN, 0.05, pull(PULL, 0.1), (-12, -18))), (3.75, rise(IN, 0.7, pull(PULL, 0.75))), (4.0, hop), (4.6, P(stand(5, (8, -20)), thigh_L=(-14, -4, 0), shin_L=(20, 0, 0), foot_L=(-2, 0, 0)))]


# ---- Cowardly: under a bench, knees to the chest. A weapon to hold, and out they come. --------------------------------------
HU = At((0.05, 1.3), PI)
HU2 = At((0.05, 0.95), PI)             # out from under it
OFFER = (0.02, 0.64, 0.6)
_hug = lambda lean=30, look=(-4, 0), tight=1.0, sh=0.4: P(H(P(body(lean, 0, look, loc=(0, 0.12, -0.83)), FLOOR), R=((-0.02, 0.33, 0.36), (0.9, 0.1, 0.2), (0.9, 0.5, 0), (-1, 0.1, -0.1)), L=((0.04, 0.36, 0.42), (-0.9, 0.1, 0.2), (-0.9, 0.5, 0), (1, 0.1, -0.1))), shoulder_L=(0, -10 * sh, 0), shoulder_R=(0, 10 * sh, 0))


def huddled_loop():
    return [(0.0, _hug()), (0.4, _hug(33, (4, 0), sh=0.7)), (0.8, _hug(30, (-6, 18))), (1.2, _hug(32, (-6, 22), sh=0.7)), (1.6, _hug(30, (-4, -16))), (2.1, _hug(36, (26, 0), sh=1)), (2.6, _hug(36, (28, 0), sh=1)), (3.2, _hug())]


def huddled_helped():
    get = lambda k: P(H(P(body(38, 0, (-14, 0), loc=(0, 0.08, -0.82)), FLOOR), R=HU.hand((OFFER[0], OFFER[1] + 0.08 + 0.14 * (1 - k), OFFER[2] - 0.05), (0, 0.1, 1), (0, -1, 0.1), (-1, 0, -0.5)), L=((0.04, 0.36, 0.42), (-0.9, 0.1, 0.2), (-0.9, 0.5, 0), (1, 0.1, -0.1))))
    clutch = ((0.05, 0.26, 0.6), (0.3, 0.1, 1), (1, 0.3, 0.1), (-0.9, 0.3, -0.5))
    crawl = lambda k: H(P(body(58, 0, (-30, 0), loc=(0, 0.1, -0.52)), legs("L" if k else "R", 58, 104)), R=((-0.12, 0.4, 0.62), (0.2, 0.3, 1), (0.6, 0.8, 0), (-1, 0, -0.3)), L=((0.2, 0.62, 0.05), (-0.8, 0.4, 0.2), (0, 1, -0.3), (1, 0, 0.3)))
    up = lambda k, look: H(P(body(12 - 6 * k, 0, look, loc=(0, 0.04, -0.12 + 0.08 * k)), legs("L", 20, 26 - 10 * k)), R=((-0.02, 0.24, 1.1), (0.1, 0.1, 1), (0.8, 0.5, 0), (-0.9, 0.1, -0.6)), L=((0.08, 0.26, 1.02), (-0.1, 0.1, 1), (-0.8, 0.5, 0), (0.9, 0.1, -0.6)))
    return [(0.0, _hug()), (0.5, _hug(28, (-10, 0), sh=0.6)), (1.0, _hug(28, (6, -4))), (1.35, get(0)), (1.65, get(1)), (1.95, H(_hug(26, (12, 0)), R=clutch)), (2.35, H(_hug(28, (-10, 0)), R=clutch)), (2.75, crawl(0)), (3.1, crawl(1)), (3.5, up(0, (-4, 22))), (3.9, up(1, (-2, -26))), (4.4, up(1, (2, 0)))]


def use_huddled():
    """Nothing in it for them to be afraid of. Here: this will help."""
    give = lambda y, look=(10, 0), z=0.0: low(30, look, R=((OFFER[0], y, OFFER[2] + z), (0, 0.1, 1), (0.05, 1, 0), ER))
    come = lambda k: stand(3, (12 - 8 * k, 0), 0.22, R=((-0.1, 0.4 - 0.1 * k, 0.98 + 0.06 * k), (0.3, 0, 0.9), (0.1, 0.6 - k, 0.8), ER))
    return [(0.0, low(26, (8, 4))), (0.4, low(18, (14, -14), R=((-0.28, 0.12, 0.6), (0, 0.6, 0.6), (0.2, 0.6, -0.8), (-1, -0.6, 0.2)))), (0.85, give(0.44, (14, 0), 0.08)), (1.25, give(0.6)), (1.7, give(0.62)), (2.0, low(20, (8, 0), R=((-0.08, 0.44, 0.7), (0.3, 0, 0.9), (0.1, 1, 0.3), ER))),
            (2.4, P(body(16, 0, (14, 0), loc=(0, 0.16, -0.24)), legs("L", 38, 52), LD, RD)), (2.8, come(0)), (3.1, come(1)), (3.4, come(0)), (3.8, stand(1, (2, 6), 0.22)), (4.4, stand(1, (4, 0), 0.22))]


# ---- Insane: both hands in their hair, talking to nobody. An elbow in the face; and held, until it passes. -----------------------
IS = At((0.04, 0.86), PI)
_HAIR = lambda dz=0.0, o=0.0: dict(R=((-0.12 - o, 0.08, 1.66 + dz), (0, 0.4, 0.8), (0.5, -0.4, 0.8), (-1, 0.5, -0.1)), L=((0.12 + o, 0.08, 1.66 + dz), (0, 0.4, 0.8), (-0.5, -0.4, 0.8), (1, 0.5, -0.1)))
wild = lambda lean=6, look=(14, 0), turn=0, roll=0, y=0.0: H(P(body(lean, turn, look, roll, (0, y, -0.05)), legs("L", 14, 16, 5)), **_HAIR())


def insane_loop():
    return [(0.0, wild()), (0.35, wild(12, (22, 0), 6, 3)), (0.7, wild(4, (8, 0), 2)), (1.0, wild(12, (22, 0), -6, -3)), (1.35, wild(4, (-6, 0))), (1.6, wild(6, (0, 34), 14)), (1.85, wild(6, (0, -34), -14)), (2.1, wild(6, (0, 26), 8)), (2.5, wild(14, (30, 0))), (3.0, wild())]


def insane_helped():
    swing = lambda t, look: H(P(body(4, t, look, 0, (0, 0, -0.06)), legs("L", 18, 18, 6)), R=((-0.34, 0.1, 1.42), (0, 0, 1), (1, 0.3, 0), (-1, 0.2, 0.2)), L=((0.3, 0.28, 1.44), (0, 0, 1), (-1, 0.2, 0), (0.9, 0.7, 0.2)))
    held = lambda k, t=0, look=(10, 0): H(P(body(6 + 6 * k, t, look, 0, (0, 0.0, -0.04 - 0.03 * k)), legs("L", 14, 16 + 4 * k)), R=((-0.08, 0.2, 1.24 - 0.1 * k), (0.3, 0.2, 1), (0.6, 0.3, 0.6), (-1, 0, -0.6)), L=((0.08, 0.2, 1.24 - 0.1 * k), (-0.3, 0.2, 1), (-0.6, 0.3, 0.6), (1, 0, -0.6)))
    return [(0.0, wild()), (0.35, wild(8, (0, -20), -10)), (0.55, swing(-24, (0, 10))), (0.75, swing(30, (0, -10))), (1.0, swing(-10, (4, 0))), (1.3, _shock(held(0, 14, (-8, 10)), 1)), (1.55, _shock(held(0, -14, (-6, -14)), 1)), (1.85, _shock(held(0.2, 9, (4, 8)), 0.8)), (2.2, held(0.5, -4, (14, 0))), (2.8, held(1, 0, (34, 0))), (3.4, held(0.9, 0, (30, 0))), (3.8, stand(3, (4, 0))), (4.4, stand(2, (0, 0)))]


def use_insane():
    hold = lambda k, look=(4, 0), t=0: stand(7, look, -0.06, t, -0.05, R=((-0.21, 0.6, 1.24 - 0.03 * k), (0, 0.1, 1), (0.2, 1, 0.2), ER), L=((0.27, 0.6, 1.24 - 0.03 * k), (0, 0.1, 1), (-0.2, 1, 0.2), EL))
    hurt = _shock(P(H(P(body(-14, -16, (-16, -26), 4, (0, 0.16, -0.05)), legs("L", 24, 20, 5)), R=((-0.04, 0.14, 1.58), (0.4, 0, 0.8), (0.6, -0.4, 0.8), (-1, 0.3, -0.5))), LD), 1)
    return [(0.0, EASY()), (0.4, stand(9, (4, 0), -0.04, R=((-0.12, 0.5, 1.2), (0, 0, 1), (0.1, 1, 0.3), ER), L=((0.2, 0.48, 1.18), (0, 0, 1), (-0.1, 1, 0.3), EL))), (0.7, stand(5, (2, 0), 0.0, R=((-0.1, 0.42, 1.24), (0, 0, 1), (0.1, 0.8, 0.6), ER), L=((0.2, 0.44, 1.2), (0, 0, 1), (-0.1, 1, 0.3), EL))), (0.84, hurt), (1.08, P(hurt, head=(6, 0, -14))),
            (1.35, hold(0)), (1.6, hold(0, (4, 0), 6)), (1.85, hold(0, (4, 0), -6)), (2.2, hold(0.5, (6, 0))), (2.8, hold(1, (12, 0))), (3.4, hold(1, (10, 4))), (3.8, stand(3, (4, 0), 0.06, R=((-0.16, 0.44, 1.1), (0, 0, 1), (0.1, 1, 0.2), ER))), (4.4, stand(1, (4, 0), 0.1))]


# ---- Trapped: face down under a beam. A pipe, and all their weight on it. -----------------------------------------------------
TR = At((0.05, 1.55), PI)
LEVER = lambda k: (0.6, 1.24 - 0.5 * k)          # how far ahead and how high the hands are, k of the way down


def prone(up=24, look=(-30, 0), reach=0.0, turn=0):
    """Flat on their front, up on the elbows. The hips are on the ground at the origin, the head ahead."""
    leg = {"thigh_L": ("r", (-2, -5, 0)), "shin_L": ("r", (6, 0, 0)), "foot_L": ("r", (55, 0, 0)), "thigh_R": ("r", (0, 6, 0)), "shin_R": ("r", (4, 0, 0)), "foot_R": ("r", (55, 0, 0))}
    p = P(P(hips=(82, 0, 0), spine=(-up * 0.5, 0, turn * 0.5), chest=(-up * 0.5, 0, turn * 0.5), neck=(look[0] * 0.45, 0, look[1] * 0.4), head=(look[0] * 0.55, 0, look[1] * 0.6), hips_loc=(0, 0, -0.83)), leg)
    return H(p, R=((-0.17, 0.62 + reach, 0.05 + 0.4 * reach), (0.8, 0.3, 0.3), (0.2, 1, 0), (-1, -0.4, 0.0)), L=((0.17, 0.6, 0.05), (-0.8, 0.3, 0.3), (-0.2, 1, 0), (1, -0.4, 0.0)))


def trapped_loop():
    return [(0.0, prone()), (0.5, prone(30, (-34, 0), 0.1)), (0.9, prone(16, (-14, 8))), (1.3, prone(8, (6, 14))), (1.9, prone(8, (8, 14))), (2.3, prone(26, (-32, 0))), (2.8, prone(20, (-24, -20))), (3.4, prone())]


def reach_prone():
    return [(0.0, prone()), (0.45, prone(30, (-38, 0), 0.24)), (1.1, prone(32, (-40, 4), 0.28)), (1.9, prone(28, (-34, 8), 0.24)), (2.6, prone(12, (-6, 6), 0.05)), (3.4, prone(4, (14, 10)))]


def trapped_helped():
    pullp = lambda k: prone(20 + 8 * k, (-30, 0), 0.16 * (1 - k))
    knees = lambda k: H(P(body(56 - 30 * k, 0, (-20, 0), loc=(0, 0.1, -0.46)), S.KNEEL_LEGS), R=((-0.15, 0.55, 0.16 + 0.5 * k), (0.6, 0.3, 0.3), (0.2, 1, -0.2), (-1, 0, 0.0)), L=((0.17, 0.5, 0.2 + 0.4 * k), (-0.6, 0.3, 0.3), (-0.2, 1, -0.2), (1, 0, 0.0)))
    ok = lambda look, z=0.0: H(P(body(8, 0, look, loc=(0, 0.02, -0.05)), legs("L", 16, 16)), R=((-0.16, 0.2, 0.86 + z), (0.3, 0.6, 0.4), (0.2, 0.7, -0.6), (-1, -0.2, 0)), L=((0.16, 0.2, 0.84), (-0.3, 0.6, 0.4), (-0.2, 0.7, -0.6), (1, -0.2, 0)))
    give = H(P(body(6, 0, (6, 0), loc=(0, 0, -0.03)), legs("L", 16, 13)), R=((-0.05, 0.46, 1.08), (0, 0.1, 1), (0, 1, 0.1), ER))
    return [(0.0, prone()), (0.6, prone(26, (-34, -10))), (1.1, prone(10, (10, 0))), (1.6, pullp(0)), (1.95, pullp(1)), (2.25, pullp(0)), (2.6, pullp(1)), (3.0, knees(0)), (3.4, knees(1)), (3.8, ok((20, 0))), (4.2, P(give, RD)), (4.55, give), (5.0, P(give, RD, hips=(0, 0, 0)))]


def use_trapped():
    """Over their shoulder with it and down: it lifts an inch, a hand, enough."""
    def lever(k, lean=6, look=(14, -8), y=0.0, z=0.0):
        a, h = LEVER(k)
        return H(P(body(lean, -10, look, loc=(0, y, -0.03 + z)), legs("L", 24, 18 + 14 * k, 5)), R=((-0.36, a - 0.1, h), (0, -1, 0.1), (0, 0.3, -1), (-1, 0, 0.3)), L=((-0.26, a + 0.08, h - 0.03), (0, -1, 0.1), (0, 0.3, -1), (1, 0.2, 0.2)))
    got = lambda y: stand(4, (12, 0), 0.24, R=((-0.05, y, 1.06), (0, 0.1, 1), (0.05, 1, 0), ER))
    return [(0.0, low(26, (8, 4))), (0.35, stand(12, (18, -20), z=-0.1)), (0.7, lever(0, 2)), (0.95, lever(0.05, 4)), (1.3, _shock(lever(0.45, 14, (6, -4), -0.04, -0.04), 0.7)), (1.6, _shock(lever(0.8, 22, (0, 0), -0.05, -0.08), 0.8)), (2.1, _shock(lever(0.85, 24, (-6, 6), -0.05, -0.09), 1)), (2.6, _shock(lever(1, 26, (-4, 6), -0.05, -0.1), 1)),
            (2.85, lever(0.2, 6, (16, 0), 0.06)), (3.1, P(BACK(0.2, -4, (20, 0)), LD, RD)), (3.8, stand(4, (12, 0), 0.24)), (4.3, got(0.3)), (4.6, got(0.4)), (5.0, stand(2, (10, -4), 0.24, R=((-0.16, 0.26, 1.08), (0, 0.1, 1), (0.3, 0.9, 0), ER)))]


# ---- Shaken Nurse: her hands won't stop. Held; then the kit, and she knows exactly what to do. -------------------------------
NU = At((0.02, 0.9), PI)
_HANDS = (0.02, 0.45, 1.12)
shake = lambda k=0.0, look=(16, 0), z=0.0, lean=5: H(P(body(lean, 0, look, loc=(0, 0.0, -0.03)), legs("L", 8, 10, 1)), R=((-0.05, 0.3 + k, 1.2 + z), (0.2, 0.1, 1), (0.6, 0.6, 0.5), (-1, 0, -0.7)), L=((0.05, 0.3 - k, 1.2 - z), (-0.2, 0.1, 1), (-0.6, 0.6, 0.5), (1, 0, -0.7)))


def nurse_loop():
    out = [(0.0, _shock(shake(), 0.7))]
    for k in range(1, 20):
        s = 1 if k % 2 else -1
        out.append((k * 0.15, _shock(shake(0.012 * s, (16 + 3 * math.sin(k * 0.7), 14 * math.sin(k * 0.33)), 0.014 * s), 0.7)))
    return out + [(3.0, out[0][1])]


def nurse_helped():
    given = lambda look, k=0.0: H(P(body(4, 0, look, loc=(0, 0, -0.02)), legs("L", 8, 10, 1)), R=NU.hand((_HANDS[0] - 0.03, 0.5, 1.13 + k), (0.2, 0, 1), (0, -1, 0.2), (-1, 0, -0.7)), L=NU.hand((_HANDS[0] + 0.05, 0.5, 1.12 + k), (-0.2, 0, 1), (0, -1, 0.2), (1, 0, -0.7)))
    kit = lambda look, R, lean=34: A._kneel(lean, look, R=R, L=((0.2, 0.42, 0.34), (-0.6, 0.2, 0.6), (0, 0.9, -0.4), (1, 0, 0.1)))
    wrap = lambda x: H(P(body(6, 0, (16, 0), loc=(0, 0, -0.03)), legs("L", 14, 12)), R=NU.hand((-0.06 + x, 0.52, 1.14), (0.2, 0, 1), (0, -1, 0.2), (-1, 0, -0.6)), L=((0.06, 0.32, 1.06), (-0.4, 0, 1), (-0.3, 1, 0.1), (1, 0, -0.6)))
    return [(0.0, _shock(shake(), 0.7)), (0.5, given((14, 0))), (0.8, given((16, 0), 0.01)), (1.2, given((4, 0))), (1.6, given((-2, 0))), (2.0, given((4, 0))), (2.5, kit((24, 8), ((-0.02, 0.44, 0.4), (0.6, 0.2, 0.6), (0, 0.9, -0.4), (-1, 0, 0.1)))), (2.9, kit((24, 8), ((0.06, 0.48, 0.24), (0.2, 0.2, 0.8), (0, 0.8, -0.8), (-1, 0, 0.1)), 44)),
            (3.35, wrap(0.0)), (3.65, wrap(0.09)), (3.9, wrap(-0.02)), (4.15, wrap(0.09)), (4.6, stand(2, (0, 0)))]


def use_nurse():
    hold = lambda look, k=0.0: stand(5, look, -0.02, R=((_HANDS[0] - 0.09, 0.42, 1.1 + k), (0.2, 0.1, 1), (0.4, 1, 0.2), ER), L=((_HANDS[0] + 0.1, 0.42, 1.1 + k), (-0.2, 0.1, 1), (-0.4, 1, 0.2), EL))
    out = lambda look: stand(3, look, 0.0, R=((-0.06, 0.44, 1.1), (1, 0.1, 0), (0.1, 1, 0), ER))
    return [(0.0, EASY()), (0.45, hold((10, 0))), (1.2, hold((6, 0), 0.01)), (1.6, hold((8, 0))), (1.95, stand(4, (12, 0), 0.02, R=((-0.05, 0.4, 1.06), (1, 0.1, 0), (0.1, 1, 0), ER))), (2.5, stand(5, (22, -4), 0.04)), (3.0, out((20, -4))), (3.35, out((14, 0))), (4.1, out((10, 0))), (4.35, stand(2, (14, -2), 0.02, R=((-0.1, 0.3, 1.12), (1, 0.1, 0.1), (0.4, 0.8, 0.4), ER))), (4.6, stand(2, (4, 0)))]


# ---- Drunk Groundskeeper: out cold by the gate. ------------------------------------------------------------------------------
DR = At(*LOW)
_FLOP = dict(R=((-0.34, -0.12, 0.07), (0, 0.4, 1), (-0.2, 0.9, -0.4), (-1, -0.5, 0.1)), L=((0.13, 0.02, 0.27), (-0.7, 0.3, 0.5), (-0.7, 0.7, -0.1), (1, -0.5, -0.4)))
_out = lambda lean=8, look=(34, 16), roll=6: D._down(lean, look, roll=roll, **_FLOP)


def drunk_loop():
    return [(0.0, _out()), (1.0, _out(4, (30, 18), 7)), (1.7, _out(9, (36, 14), 5)), (2.0, _out(9, (32, 8), 3)), (2.3, _out(8, (36, 18), 6)), (3.2, _out(4, (31, 18), 7)), (4.0, _out())]


def use_drunk():
    """By the shoulder; again; up he comes, and most of him leans on them."""
    sh = lambda k: low(30, (10, 16), R=((0.28 + 0.03 * k, 0.72, 0.6), (0.2, 0.1, 1), (0.4, 0.9, 0), (-1, 0, -0.2)))
    prop = lambda look, t=0: stand(0, look, 0.12, t, -0.03, R=((0.14, 0.52, 1.12), (0.2, 0.1, 1), (0.4, 0.9, 0.1), ER), L=((0.34, 0.46, 1.04), (-0.2, 0.1, 1), (0.2, 1, 0.1), EL))
    key = lambda y, look=(10, 6): stand(2, look, 0.12, R=((0.06, y, 1.1), (1, 0.1, 0.1), (0.2, 1, 0.1), ER))
    return [(0.0, low(26, (8, 4))), (0.35, sh(0)), (0.5, sh(1)), (0.65, sh(-1)), (0.8, sh(1)), (1.15, low(20, (4, 18))), (1.5, take(PULL)), (1.85, heave(PULL, 0.1)), (2.25, heave(PULL, 0.75)), (2.5, prop((2, 14))), (2.85, prop((2, 18), 7)), (3.2, prop((2, 10), -4)), (3.6, stand(1, (6, 14), 0.12)), (4.05, key(0.42)), (4.35, key(0.46)), (4.7, key(0.28, (18, 0))), (5.0, stand(1, (2, 14), 0.12))]


def drunk_helped():
    wake = _shock(D._down(0, (-14, -26), R=IN.hand((0.0, 0.62, 0.72), (0, 0.2, 1), (0, -1, 0.4), (-1, -0.2, -0.4))), 0.8)
    sway = lambda lean, roll, look, R=None, L=None: P(H(P(body(lean, 0, look, roll, (0.02 * roll, 0, -0.04)), legs("L", 10, 14, 7)), R=R, L=L), RD if not R else {}, LD if not L else {})
    pat = lambda x: ((x, 0.14, 0.92), (0, 0.5, 0.7), (0.3, 0.6, -0.8), (-1, -0.4, 0))
    ring = lambda z, y=0.0: DR.hand((0.08, 0.5 + y, 1.12 + z), (0.1, 0, 1), (0, -1, 0.2), (-1, 0, -0.5))
    return [(0.0, _out()), (0.42, _out(8, (30, 10), 2)), (0.7, _out(6, (34, 20), 7)), (0.95, wake), (1.25, D._down(2, (8, -22), roll=4, **_FLOP)), (1.5, D._down(8, (0, -20), R=IN.hand(*pull(PULL, 0)))), (1.85, rise(DR, 0.05, pull(PULL, 0.1), (6, -14))), (2.25, rise(DR, 0.7, pull(PULL, 0.75), (14, -10))),
            (2.55, sway(14, 7, (12, -16))), (2.85, sway(4, -8, (-6, 6))), (3.2, sway(10, 5, (20, 14), pat(-0.2))), (3.45, sway(10, 2, (24, 14), pat(-0.12))), (3.65, sway(8, 0, (24, 14), pat(-0.2))), (3.95, sway(6, -4, (0, -18), ring(0.12, 0.1))), (4.2, sway(7, -2, (4, -20), ring(0.02))), (4.45, sway(4, 4, (2, -20), ring(0.0, 0.1))), (5.0, sway(7, -5, (8, -14)))]


# ---- Priest at the Altar: praying, and he won't stop. Somebody kneels beside him. -------------------------------------------------
PR = At((0.64, 0.12), 0.0)
_PRAY = lambda z=0.0: dict(R=((-0.018, 0.3, 0.84 + z), (0, -0.6, 0.6), (0.05, 0.35, 1), (-1, 0, -0.7)), L=((0.018, 0.3, 0.84 + z), (0, -0.6, 0.6), (-0.05, 0.35, 1), (1, 0, -0.7)))
pray = lambda lean=14, look=(26, 0), z=0.0: A._kneel(lean, look, **_PRAY(z))


def priest_loop():
    return [(0.0, pray()), (0.6, pray(20, (28, 0), -0.03)), (1.2, pray(13, (24, 0))), (1.8, pray(20, (30, 4), -0.03)), (2.4, pray(14, (26, 0))), (2.65, _shock(pray(17, (30, 0), -0.02), 1)), (2.8, _shock(pray(16, (28, -3), -0.01), 0.8)), (3.6, pray())]


def use_priest():
    bow = lambda k, look=(26, 0): pray(12 + 10 * k, look, -0.02 * k)
    cold = lambda look: _shock(pray(20, look, -0.02), 1.1)
    got = lambda y, look=(14, 24): A._kneel(8, look, R=((0.18, y, 0.92), (0, 0.1, 1), (0.9, 0.5, 0.1), ER), L=((0.1, 0.24, 0.8), (-0.3, 0.3, 0.8), (-0.4, 0.8, 0.2), EL))
    up = lambda k, look: P(body(22 - 20 * k, 0, look, loc=(0, 0.04 + 0.04 * k, -0.3 + 0.28 * k)), legs("L", 46 - 32 * k, 64 - 54 * k), LD, RD)
    return [(0.0, low(26, (8, 4))), (0.4, bow(0, (14, 14))), (0.8, bow(0.5)), (1.1, cold((20, 0))), (1.3, cold((-6, 10))), (1.5, cold((-4, -8))), (1.85, bow(0.6, (20, 0))), (2.3, bow(1, (34, 6))), (2.9, bow(1, (34, 6))), (3.3, got(0.34, (4, 30))), (3.65, got(0.4)), (4.0, got(0.3, (18, 10))), (4.4, up(0.2, (8, 0))), (4.8, up(1, (4, 0))), (5.2, stand(1, (2, 24)))]


def priest_helped():
    k = lambda lean, look, turn, R=None, L=None: P(A._kneel(lean, look, R=R, L=L), spine=(lean * 0.5, 0, turn * 0.5), chest=(lean * 0.5, 0, turn * 0.5))

    def bless(z, look=(8, -40), dy=0.0):
        p = P(S.KNEEL_LEGS, hips_loc=(0, A._KNEEL_BACK, -0.46), spine=(4, 0, -20), chest=(4, 0, -22), neck=(look[0] * 0.35, 0, look[1] * 0.3), head=(look[0] * 0.65, 0, look[1] * 0.4))
        return P(H(p, R=PR.hand((0.12, 0.26 + dy, 1.26 + z), (0, 1, 0.1), (-1, 0.1, -0.2), (-0.6, 0.6, -0.4)), L=((0.03, 0.26, 0.9), (0, -0.5, 0.6), (-0.2, 0.4, 1), (1, 0, -0.7))))
    give = lambda y: P(H(P(S.KNEEL_LEGS, hips_loc=(0, A._KNEEL_BACK, -0.46), spine=(5, 0, -20), chest=(5, 0, -22), neck=(4, 0, -12), head=(8, 0, -16)), R=PR.hand((0.26, 0.42 + y, 0.94), (0, 0.1, 1), (-1, 0.1, 0.1), (-1, 0.4, -0.4))), LD)
    up = lambda q, look: P(body(22 - 20 * q, 0, look, loc=(0, 0.04 + 0.04 * q, -0.3 + 0.28 * q)), legs("L", 46 - 32 * q, 64 - 54 * q), LD, RD)
    return [(0.0, pray()), (0.8, pray(18, (28, 0), -0.02)), (1.1, _shock(pray(24, (34, 0), -0.03), 1.2)), (1.35, _shock(pray(18, (30, 4)), 1)), (1.6, pray(14, (6, 0))), (1.9, pray(6, (0, -40))), (2.3, bless(0.04)), (2.9, bless(0.03)), (3.3, give(-0.1)), (3.65, give(0)), (4.0, pray(8, (12, -10))), (4.4, up(0.2, (6, -6))), (4.8, up(1, (4, -8))), (5.2, stand(1, (2, -30)))]


# ---- Ranting Prophet: up on a crate, preaching to an empty street. ----------------------------------------------------------------
PH = At((0.0, 0.78), PI)               # down off it, right in front of them
_UPARM = lambda x, z, s, y=0.18: ((x * s, y, z), (0, 0.2, 1), (0.1 * s, 0.2, 1), (s, 0.1, -0.4))
rant = lambda lean, look, R, L, t=0: H(P(body(lean, t, look, loc=(0, 0, -0.02)), legs("L", 10, 10, 5)), R=R, L=L)


def prophet_loop():
    up, wide = lambda z: _UPARM(0.3, z, -1), lambda z: _UPARM(0.3, z, 1)
    point = lambda x: ((x, 0.56, 1.4), (0, 0, 1), (0.05, 1, 0), (-1, 0, -0.4))
    hip = ((0.2, 0.26, 1.1), (0, 0.2, 1), (0, 1, 0.3), (1, 0, -0.6))
    return [(0.0, rant(-3, (-16, 0), up(1.86), wide(1.86))), (0.45, rant(-6, (-22, 0), up(1.96), wide(1.94))), (0.9, rant(9, (4, 0), point(-0.12), hip)), (1.15, rant(11, (6, 0), point(-0.1), hip)), (1.45, rant(8, (4, 20), point(0.0), hip, 14)), (1.8, rant(9, (6, -24), point(-0.34), hip, -16)), (2.15, rant(4, (10, 0), ((-0.12, 0.26, 1.24), (0, 0, 1), (0.8, 0.5, 0.2), (-1, 0, -0.5)), ((0.12, 0.28, 1.16), (0, 0, 1), (-0.2, 0.8, 0.6), (1, 0, -0.5)))),
            (2.4, rant(12, (12, 0), ((-0.02, 0.32, 1.12), (0, 0, 1), (0.8, 0.5, 0.2), (-1, 0, -0.5)), ((0.08, 0.3, 1.08), (0, 0, 1), (-0.2, 0.8, 0.6), (1, 0, -0.5)))), (2.9, rant(-2, (-12, 0), up(1.8), wide(1.8))), (3.4, rant(-3, (-16, 0), up(1.86), wide(1.86)))]


def prophet_helped():
    f = prophet_loop()[0][1]
    step = lambda s: P(body(10, 0, (12, 0), loc=(0, 0, -0.06)), legs(s, 26, 26), D.WIDE)
    grab = lambda k, look=(2, 0), L=None: H(P(body(9 + 4 * k, 0, look, loc=(0, -0.04, -0.03)), legs("L", 20, 15)), R=PH.hand((0.07, 0.2, 1.36), (0, 0.1, 1), (-0.4, -1, 0.1), (-1, 0, -0.3)), L=L or PH.hand((-0.07, 0.2, 1.36), (0, 0.1, 1), (0.4, -1, 0.1), (1, 0, -0.3)))
    far = lambda x, z: ((x, 0.24, z), (0, 0.3, 1), (1, 0.4, 0.05), (0.6, -0.3, -0.7))
    return [(0.0, f), (0.35, rant(8, (18, 0), _UPARM(0.34, 1.5, -1, 0.3), _UPARM(0.34, 1.5, 1, 0.3))), (0.65, step("L")), (0.95, step("R")), (1.2, grab(0)), (1.45, _shock(grab(1, (-4, 0)), 0.7)), (1.7, _shock(grab(0.4, (0, 0)), 0.5)), (1.95, _shock(grab(1, (-4, 0)), 0.7)), (2.35, grab(0.5, (0, 50), far(0.55, 1.5))), (2.7, grab(0.6, (-2, 58), far(0.6, 1.54))), (3.0, grab(0.8, (0, 2), far(0.58, 1.5))), (3.3, grab(0.5, (-2, 56), far(0.6, 1.56))),
            (3.7, stand(6, (8, 0), R=((-0.12, 0.32, 1.12), (0, 0, 1), (0.1, 0.9, 0.4), ER))), (4.3, stand(3, (12, 0)))]


def use_prophet():
    lean_ = lambda k, look, t=0: _shock(P(H(P(body(-5 - 6 * k, t, look, loc=(0, 0.05 + 0.03 * k, -0.02)), legs("L", 20, 13)), R=((-0.12, 0.28, 1.26), (0, 0, 1), (0.5, 0.6, 0.6), ER), L=((0.14, 0.28, 1.24), (0, 0, 1), (-0.5, 0.6, 0.6), EL))), 0.6 + 0.4 * k)
    look_ = lambda a: P(H(P(body(-4, -a * 0.25, (-2, -a), loc=(0, 0.06, -0.02)), legs("L", 20, 13)), R=((-0.1, 0.27, 1.24), (0, 0, 1), (0.5, 0.6, 0.6), ER)), LD)
    return [(0.0, EASY()), (0.5, stand(-2, (0, 0), 0.06)), (0.95, EASY(0.1, (0, 0), -2)), (1.25, lean_(0.6, (-4, 0))), (1.5, lean_(1, (-6, 0))), (1.75, lean_(0.4, (0, 0))), (2.0, lean_(1, (-4, 0))), (2.5, look_(48)), (2.85, look_(54)), (3.05, look_(4)), (3.4, look_(52)), (3.8, stand(1, (4, 0), 0.05, R=((-0.1, 0.26, 1.2), (0, 0, 1), (0.6, 0.5, 0.6), ER))), (4.3, stand(1, (6, 0), 0.04))]


CLIPS = {
    "Find_Someone": (2.2, {"see": 0.25, "short": 1.1}, find_someone),
    "Hold_Someone": (4.0, {}, hold_someone),
    "Find_Low": (2.2, {"see": 0.25, "down": 1.25, "short": 1.1}, find_low),
    "Hold_Low": (4.0, {}, hold_low),
    "Leave_Stand": (3.4, {"turn": 1.5, "reveal": 1.6}, leave_stand),
    "Reach_Stand": (3.4, {}, reach_stand),
    # Slats on at `slats`; `wrap` to `tie` the bandage; `up`: on their feet, both.
    "Use_Injured": (4.6, {"take": 0.35, "slats": 0.8, "wrap": 1.05, "tie": 2.45, "reveal": 2.6, "up": 3.4, "short": 2.4}, use_injured),
    "Injured_Loop": (3.8, {}, injured_loop),
    "Injured_Helped": (4.6, {"short": 2.4}, injured_helped),
    # `out` to `clear`: from under it.
    "Use_Huddled": (4.4, {"take": 0.4, "give": 1.65, "reveal": 1.9, "out": 2.4, "clear": 3.4, "short": 2.3}, use_huddled),
    "Huddled_Loop": (3.2, {}, huddled_loop),
    "Huddled_Helped": (4.4, {"short": 2.3}, huddled_helped),
    "Use_Insane": (4.4, {"hurt": 0.76, "grab": 1.35, "reveal": 2.8, "short": 2.3}, use_insane),
    "Insane_Loop": (3.0, {}, insane_loop),
    "Insane_Helped": (4.4, {"short": 2.3}, insane_helped),
    # `lift` to `high`, `drop`: the beam; `out`: they start to pull themselves along; `give`: what they had on them.
    "Use_Trapped": (5.0, {"take": 0.6, "lift": 1.0, "out": 1.55, "high": 1.65, "clear": 2.7, "drop": 2.8, "give": 4.55, "reveal": 4.6, "short": 2.6}, use_trapped),
    "Trapped_Loop": (3.4, {}, trapped_loop),
    "Trapped_Helped": (5.0, {"short": 2.6}, trapped_helped),
    "Reach_Prone": (3.4, {}, reach_prone),
    "Use_Nurse": (4.6, {"calm": 0.5, "pay": 1.9, "open": 2.5, "gauze": 2.9, "wrap": 3.35, "tie": 4.2, "reveal": 3.4, "short": 2.4}, use_nurse),
    "Nurse_Loop": (3.0, {}, nurse_loop),
    "Nurse_Helped": (4.6, {"short": 2.4}, nurse_helped),
    "Use_Drunk": (5.0, {"wake": 0.9, "up": 1.85, "find": 3.2, "keys": 3.7, "give": 4.3, "reveal": 4.3, "stow": 4.75, "short": 2.6}, use_drunk),
    "Drunk_Loop": (4.0, {}, drunk_loop),
    "Drunk_Helped": (5.0, {"short": 2.6}, drunk_helped),
    "Use_Priest": (5.2, {"cold": 1.05, "bless": 2.3, "draw": 3.1, "give": 3.65, "reveal": 3.65, "stow": 4.1, "up": 4.4, "short": 2.6}, use_priest),
    "Priest_Loop": (3.6, {}, priest_loop),
    "Priest_Helped": (5.2, {"short": 2.6}, priest_helped),
    "Use_Prophet": (4.3, {"down": 0.4, "land": 0.85, "grab": 1.2, "point": 2.3, "reveal": 2.4, "free": 3.5, "short": 2.3}, use_prophet),
    "Prophet_Loop": (3.4, {}, prophet_loop),
    "Prophet_Helped": (4.3, {"short": 2.3}, prophet_helped),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_5.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
