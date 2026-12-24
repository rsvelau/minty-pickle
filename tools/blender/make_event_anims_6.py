"""Midnight Shift: the sixth event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

The rest of the Decision cards: seven more survivors, and two places (Roof Collapse, Bumped Shelf).
public/models/investigators/event-clips-6.glb, <= 450 KB. Names, frames and `short` as in make_event_anims_5.py.

  blender --background --factory-startup --python make_event_anims_6.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_5 as F  # noqa: E402

A, D, S, P, H, At, body, legs, LD, RD, BACK, _shock, arms = F.A, F.D, F.S, F.P, F.H, F.At, F.body, F.legs, F.LD, F.RD, F.BACK, F._shock, F.arms
stand, EASY, low, rise, pull, heave, take, ER, EL, PI, FLOOR, SITTING = F.stand, F.EASY, F.low, F.rise, F.pull, F.heave, F.take, F.ER, F.EL, F.PI, F.FLOOR, F.SITTING
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-6.glb")

# ---- Elderly Couple: on a bench, his hand on hers. An arm for each of them. He is at +X (their right hand's side is the other's). -----
HE, SHE = At((0.36, 0.9), PI), At((-0.36, 0.9), PI)
_LAP = lambda s, x=0.1, y=0.12, z=0.68: ((x * s, y, z), (-0.6 * s, 0.4, 0.6), (-0.3 * s, 1, -0.2), (s, -0.2, -0.4))
oldsit = lambda lean, look, R, L, roll=0: H(P(body(lean, 0, look, roll, (0, 0.34, -0.43)), SITTING), R=R, L=L)


def old_loop(side):
    """`side`: which hand holds the other's (he: his right, 1; she: her left, -1)."""
    s = -side
    mine = ((0.3 * s, -0.02, 0.62), (-0.2 * s, 0.6, 0.6), (0.3 * s, 0.9, -0.2), (s, -0.4, -0.2))
    k = lambda lean, look, z=0.0, roll=0: oldsit(lean, look, **({"R": mine, "L": _LAP(1)} if side == 1 else {"L": mine, "R": _LAP(-1)}), roll=roll)
    t = 34 * s
    if side == 1:
        return [(0.0, k(12, (8, 0))), (0.7, k(12, (10, t))), (1.4, k(13, (14, t))), (2.0, k(12, (-2, 0))), (2.6, k(11, (-4, -30 * s))), (3.4, k(12, (4, -20 * s))), (4.0, k(12, (8, 0)))]
    return [(0.0, k(15, (18, t * 0.6))), (0.9, k(16, (24, t * 0.5))), (1.6, k(14, (4, t))), (2.3, k(15, (12, t * 0.8))), (3.1, k(16, (24, 0))), (4.0, k(15, (18, t * 0.6)))]


def old_helped(side):
    q, x = (HE, 0.2) if side == 1 else (SHE, -0.2)
    s = 1 if side == 1 else -1               # the hand on the investigator's side: his left... seen from him
    hold = lambda k: q.hand((x, 0.42, 0.88 + 0.16 * k), (-0.3 * s, 0.1, 1), (-0.1 * s, -1, 0.1), (s, -0.2, -0.6))
    other = lambda k: ((-0.18 * s, 0.22 - 0.1 * k, 0.62 + 0.24 * k), (0.4 * s, 0.4, 0.6), (0.1 * s, 0.9, -0.4), (-s, -0.4, 0))
    h = lambda k: {"L": hold(k), "R": other(k)} if s == 1 else {"R": hold(k), "L": other(k)}
    look = 24 * s
    up = lambda k, lk: H(P(body(38 - 26 * k, 0, lk, loc=(0, 0.34 - 0.28 * k, -0.4 + 0.36 * k)), {n: ("r", tuple(a * (1 - k) + b * k for a, b in zip(SITTING[n][1], legs("L", 10, 14)[n][1]))) for n in SITTING}), **h(k))
    base = old_loop(side)[0][1]
    done = P(stand(9, (6, look * 0.7), 0.05), {}) if side == -1 else None
    end = [(3.0, up(1, (8, look))), (3.4, up(1, (0, look))), (4.8, P(body(9, 0, (4, look * 0.6), loc=(0, 0.04, -0.03)), legs("L", 10, 14), LD, RD))]
    if side == 1:       # he insists on paying them back
        give = lambda y: H(P(body(9, 0, (6, 14), loc=(0, 0.02, -0.03)), legs("L", 10, 14)), R=HE.hand((0.06, y, 1.06), (0, 0.1, 1), (-0.1, -1, 0.05), ER))
        end = [(3.0, up(1, (8, look))), (3.3, H(P(body(9, 0, (22, 0), loc=(0, 0.04, -0.03)), legs("L", 10, 14)), R=((-0.2, 0.12, 0.92), (0, 0.5, 0.7), (0.2, 0.5, -0.8), (-1, -0.4, 0)))), (3.7, give(0.52)), (4.0, give(0.46)), (4.3, give(0.6)), (4.8, P(body(9, 0, (2, 14), loc=(0, 0.04, -0.03)), legs("L", 10, 14), LD, RD))]
    del done
    return [(0.0, base), (0.5, P(base, head=(-8, 0, look * 0.6), neck=(-4, 0, look * 0.4))), (1.0, H(P(body(20, 0, (-6, look), loc=(0, 0.34, -0.43)), SITTING), **h(0))), (1.5, H(P(body(30, 0, (-6, look), loc=(0, 0.32, -0.42)), SITTING), **h(0))), (2.0, up(0.2, (4, look))), (2.5, up(0.7, (8, look))), *end]


def old_left(side):
    base, s = old_loop(side)[0][1], 1 if side == 1 else -1
    out = lambda k, lk: oldsit(16, lk, **({"R": old_loop(1)[0][1] and ((-0.3, -0.02, 0.62), (0.2, 0.6, 0.6), (-0.3, 0.9, -0.2), (-1, -0.4, -0.2)), "L": ((0.12, 0.3 + 0.12 * k, 0.8 + 0.2 * k), (-0.2, 0.1, 1), (-0.1, 1, 0.1), (1, -0.2, -0.5))} if side == 1 else {"L": ((0.3, -0.02, 0.62), (-0.2, 0.6, 0.6), (0.3, 0.9, -0.2), (1, -0.4, -0.2)), "R": _LAP(-1)}))
    return [(0.0, base), (0.5, out(1, (-8, 14 * s))), (1.3, out(1.1, (-10, 20 * s))), (2.0, out(0.8, (-4, 16 * s))), (2.6, out(0, (12, 0))), (3.4, base)]


def use_couple():
    """An arm each. Up, slowly. And he won't hear of it: something for their trouble."""
    both = lambda k, lean, look, y=0.44, loc=0.0: stand(lean, look, loc, z=-0.04 - 0.05 * (1 - k), R=((-0.2, y, 0.86 + 0.16 * k), (0.3, 0.1, 1), (0, 1, 0.1), ER), L=((0.2, y, 0.86 + 0.16 * k), (-0.3, 0.1, 1), (0, 1, 0.1), EL))
    got = lambda y, lk: stand(4, lk, 0.02, R=((0.02, y, 1.04), (0, 0.1, 1), (0.1, 1, 0), ER))
    no = lambda lk, x=0.0: stand(1, lk, 0.04, R=((-0.08 + x, 0.4, 1.16), (0, -0.2, 1), (0, 0.3, 1), ER))
    return [(0.0, EASY()), (0.5, both(0, 14, (4, 14))), (1.0, both(0, 16, (6, -14))), (1.5, both(0, 14, (6, 12), 0.42, 0.02)), (2.0, both(0.2, 8, (8, -8), 0.42, 0.06)), (2.5, both(0.7, 3, (8, 10), 0.42, 0.06)), (3.0, both(1, 1, (4, -10), 0.42, 0.04)), (3.35, no((4, 16))), (3.55, no((4, 16), 0.06)), (3.85, got(0.42, (12, 14))), (4.1, got(0.42, (12, 14))), (4.4, got(0.28, (14, 8))), (4.8, stand(2, (2, 12), 0.04))]


# ---- Night-Shift Mechanic: a pair of boots under a car. On his back, his feet to them; then out he rolls. -----------------------------
ME = At((0.5, 1.4), PI)                # where he's rolled out to
MPULL = (0.28, 0.72, 0.74)


def lying(up=0.0, look=(0, 0), R=None, L=None, foot=0.0, knee=0.0):
    """On his back, the head up `up` degrees; the hips on the ground at the origin (the creeper lifts him)."""
    leg = {"thigh_L": ("r", (-4, -5, 0)), "shin_L": ("r", (6, 0, 0)), "foot_L": ("r", (-6 + foot, 0, 6)), "thigh_R": ("r", (-6 - knee * 0.5, 6, 0)), "shin_R": ("r", (8 + knee, 0, 0)), "foot_R": ("r", (-6 - foot, 0, -6))}
    p = P(P(hips=(-86, 0, 0), spine=(up * 0.5, 0, 0), chest=(up * 0.5, 0, 0), neck=(look[0] * 0.4, 0, look[1] * 0.4), head=(look[0] * 0.6, 0, look[1] * 0.6), hips_loc=(0, 0, -0.82)), leg)
    side = lambda s: ((0.3 * s, -0.02, 0.1), (0, 1, 0.1), (0, 0.9, -0.1), (s, -0.4, 0.2))
    work = lambda s: ((0.08 * s, -0.42, 0.36), (0, 0.3, 1), (0, 0.2, 1), (s, 0, -0.2))
    return H(p, R=side(-1) if R is None else work(-1) if R else side(-1), L=side(1) if L is None else work(1) if L else side(1))


def mechanic_loop():
    w = lambda k, f=0: lying(4, (4, 0), True, True, f)
    return [(0.0, w(0)), (0.4, w(0, 10)), (0.7, w(0, -4)), (1.0, w(0, 10)), (1.4, w(0)), (2.4, w(0, 1)), (2.6, w(0, 12)), (3.0, w(0))]


def mechanic_helped():
    still = lying(4, (4, 0), True, True, -10)
    roll = lying(10, (24, 0), None, None, 0, 20)
    up = lambda lean, look, R=None, L=None: H(P(body(lean, 0, look, loc=(0, 0.02, -0.78)), FLOOR), R=R or ((-0.12, 0.34, 0.5), (0.4, 0.5, 0.5), (0.3, 0.9, -0.2), (-1, 0, -0.2)), L=L or ((0.12, 0.34, 0.5), (-0.4, 0.5, 0.5), (-0.3, 0.9, -0.2), (1, 0, -0.2)))
    brow = lambda x: ((x, 0.2, 0.98), (1, 0, 0.2), (0.9, -0.2, 0.3), (-1, 0.4, 0))
    thumb = lambda z, look: stand(2, look, 0.02, R=((-0.16, 0.36, 1.2 + z), (0, 0, 1), (0.4, 1, 0.1), ER))
    return [(0.0, mechanic_loop()[0][1]), (0.3, still), (1.0, still), (1.2, lying(6, (10, 0), None, None, 4)), (1.5, roll), (2.1, roll), (2.45, up(10, (0, -10))), (2.75, up(18, (6, 0), brow(-0.08))), (2.95, up(18, (6, 0), brow(0.05))), (3.2, up(14, (-6, -16), ME.hand(*pull(MPULL, 0)))),
            (3.5, rise(ME, 0.08, pull(MPULL, 0.1), (-8, -10))), (3.85, rise(ME, 0.7, pull(MPULL, 0.75))), (4.1, rise(ME, 1, pull(MPULL, 1))), (4.45, thumb(0, (0, 14))), (4.7, thumb(0.03, (-4, 14))), (5.2, stand(2, (2, 14), 0.02))]


def use_mechanic():
    """A knock on a boot. Talk. Nobody's going to hurt him."""
    knock = lambda k: low(30, (18, 14), R=((0.3, 0.6, 0.38 - 0.05 * k), (0.5, 0.1, 0.6), (0.3, 0.9, -0.3), ER))
    talk = lambda x, look, z=0.0: low(34, look, R=((x, 0.56, 0.58 + z), (0.6, 0, 0.7), (0.1, 1, 0.1), ER))
    step = lambda f, look: P(body(24, 0, look, loc=(0, 0.06, -0.24)), legs(f, 38, 52), LD, RD)
    return [(0.0, low(26, (8, 4))), (0.3, knock(0)), (0.42, knock(1)), (0.55, knock(0)), (0.67, knock(1)), (0.95, talk(0, (14, 14))), (1.25, talk(0.08, (12, 18), 0.05)), (1.5, step("L", (14, 18))), (1.75, step("R", (14, 20))), (2.0, step("L", (12, 22))), (2.25, step("L", (10, 24))), (2.8, low(16, (4, 22))), (3.2, take(MPULL, (4, 20))), (3.5, heave(MPULL, 0.1)), (3.85, heave(MPULL, 0.75)), (4.1, heave(MPULL, 1)), (4.6, stand(1, (2, 18), 0.12)), (5.2, stand(1, (4, 18), 0.12))]


# ---- Barricaded Shopkeeper: coins under the door; the sign flips. ------------------------------------------------------------------
SH = At((0.12, 1.75), PI)


def use_shop():
    slot = lambda y, look=(16, 0): low(50, look, R=((0.04, y, 0.06), (1, 0.1, 0.1), (0.1, 1, -0.1), (-1, -0.2, 0.3)))
    knock = lambda k: stand(5, (2, 0), -0.02, R=((-0.05, 0.52 + 0.06 * k, 1.42), (1, 0, 0.2), (0.1, 0.4, 1), ER))
    up = lambda k, look: P(body(24 - 20 * k, 0, look, loc=(0, 0.06 + 0.14 * k, -0.28 + 0.26 * k)), legs("L", 44 - 28 * k, 60 - 48 * k), LD, RD)
    return [(0.0, EASY()), (0.25, knock(0)), (0.36, knock(1)), (0.48, knock(0)), (0.6, knock(1)), (1.05, low(20, (18, 0), R=((-0.24, 0.2, 0.62), (0, 0.6, 0.6), (0.2, 0.6, -0.8), (-1, -0.6, 0.2)))), (1.4, slot(0.56)), (1.75, slot(0.7)), (2.0, slot(0.6, (0, 0))), (2.35, up(0.1, (-16, 0))), (2.75, up(1, (-2, 0))), (3.3, stand(1, (0, 4), 0.22)), (4.0, stand(1, (2, 4), 0.22)), (4.3, stand(1, (10, 4), 0.22)), (4.8, stand(1, (0, 4), 0.22))]


def shop_loop():
    k = lambda look, lean=6: stand(lean, look, R=((-0.1, 0.26, 1.2), (0, 0, 1), (0.6, 0.5, 0.6), ER), L=((0.1, 0.26, 1.14), (0, 0, 1), (-0.6, 0.5, 0.6), EL))
    return [(0.0, k((4, 0))), (0.8, k((4, 24))), (1.7, k((6, -20), 9)), (2.6, k((4, 0)))]


def shop_helped():
    f = shop_loop()[0][1]
    peer = lambda x, look: stand(8, look, R=((-0.22, 0.38, 1.2), (0, 0, 1), (0.2, 0.9, 0.2), ER), turn=x)
    wave = lambda k: stand(4, (0, 0), R=((-0.22, 0.38, 1.24 + 0.1 * k), (0.2, 0.1, 1), (0.1, 1 - 1.2 * k, 0.4 + 0.5 * k), ER))
    return [(0.0, f), (2.6, f), (3.0, peer(6, (0, 26))), (3.3, peer(-6, (0, -26))), (3.6, wave(0)), (3.8, wave(1)), (4.0, wave(0)), (4.2, wave(1)), (4.5, stand(6, (14, 0))), (4.8, stand(4, (0, 0)))]


def leave_shop():
    f = {t: p for t, p in D.leave_someone()}
    palm = stand(5, (4, 0), -0.02, R=((-0.05, 0.54, 1.3), (0, 0, 1), (0, 0.4, 1), ER))
    return [(0.0, EASY()), (0.45, palm), (1.15, P(palm, head=(18, 0, 0))), (1.45, stand(2, (28, 10), 0.08)), *[(t, p) for t, p in f.items() if t > 1.6]]


# ---- Doctor on Call: her bag on the ground between them. --------------------------------------------------------------------------
DO = At((0.04, 0.92), PI)
BAG = (-0.2, 0.46)
_own = lambda lean, look, k=0.0: H(P(body(lean, 0, look, loc=(0, 0, -0.02)), legs("L", 8, 10, 1)), R=((0.1, 0.2, 1.16 + k), (0, 0.3, 1), (0.9, 0.2, 0.3), (-1, 0.1, -0.6)), L=((-0.08, 0.24, 1.08 + k), (0, 0.3, 1), (-0.9, 0.2, 0.3), (1, 0.1, -0.6)))


def doctor_loop():
    return [(0.0, _own(6, (12, 0))), (0.6, _shock(_own(8, (14, -6), 0.01), 0.6)), (1.2, _own(6, (0, 40))), (1.8, _own(6, (0, 44))), (2.4, _shock(_own(8, (22, 16)), 0.6)), (3.0, _own(6, (0, -34))), (3.4, _own(6, (0, -36))), (4.0, _own(6, (12, 0)))]


def use_doctor():
    down = lambda k: P(H(P(body(34, -6, (16, -8), loc=(0, 0.08, -0.34)), legs("L", 48, 74)), R=((BAG[0], BAG[1], 0.34 + k), (0, 1, 0.1), (0, 0.2, -1), (-1, -0.2, 0.2))), LD)
    hold = lambda y, z=0.92: stand(5, (8, 0), 0.02, R=((-0.05, y, z), (0, 1, 0.1), (0.1, 0.5, -0.8), ER))
    chin = lambda look, lean=-1: stand(lean, look, 0.03)
    return [(0.0, EASY()), (0.5, down(0.0)), (0.75, down(0.02)), (1.2, hold(0.36)), (1.5, hold(0.46)), (1.85, stand(2, (4, 0), 0.03)), (2.3, chin((-8, 0))), (2.7, chin((-6, 16))), (3.05, chin((-6, -16))), (3.4, chin((-4, 0))), (3.9, stand(2, (12, 4), 0.03, L=((0.12, 0.4, 1.08), (-0.4, 0.2, 0.8), (-0.1, 1, 0), EL))), (4.4, stand(2, (4, 0), 0.03, L=((0.12, 0.34, 1.0), (-0.4, 0.2, 0.8), (-0.1, 1, 0), EL))), (4.8, stand(2, (2, 0), 0.03))]


def doctor_helped():
    bag = ((0.24, 0.08, 0.82), (0, 1, 0.1), (0.1, 0.1, -1), (1, -0.3, 0))
    get = lambda y: DO.hand((0.02, y, 0.9), (0, 1, 0.1), (0, -0.5, -0.8), EL)
    st = lambda lean, look, R=None, L=bag: P(H(P(body(lean, 0, look, loc=(0, 0, -0.03)), legs("L", 14, 12)), R=R, L=L), RD if not R else {})
    light = lambda x, z=1.6: DO.hand((x, 0.36, z), (0, 0, 1), (-0.1, -1, 0.05), (-1, 0, -0.5))
    wrist = lambda k: DO.hand((0.14, 0.42 - 0.02 * k, 1.06), (-0.4, 0, 0.9), (0.1, -1, -0.1), (-1, 0, -0.6))
    return [(0.0, _own(6, (12, 0))), (0.8, _own(4, (18, 12))), (1.2, _own(4, (6, 0))), (1.5, st(7, (14, 0), None, get(0.5))), (1.85, st(2, (0, 0))), (2.3, st(5, (-2, 0), light(-0.05))), (2.7, st(6, (-2, 8), light(0.07))), (3.05, st(6, (-2, -8), light(-0.09))), (3.4, st(3, (0, 0), light(0.0, 1.5))), (3.9, st(5, (22, 0), wrist(0))), (4.4, st(4, (6, 0), wrist(1))), (4.8, st(3, (0, 0)))]


# ---- Possessed Neighbour: he goes still, and something else talks. Then it's gone, and so are his knees. ----------------------------
PO = At((0.0, 1.0), PI)
_slack = lambda lean, look, roll=0, turn=0, a=None, z=-0.03: P(body(lean, turn, look, roll, (0, 0, z)), legs("L", 8, 12, 2), a or {**LD, **RD})


def possessed_loop():
    j = lambda lean, look, roll, turn=0: _shock(_slack(lean, look, roll, turn), 0.7)
    return [(0.0, _slack(13, (24, 0), 2)), (0.9, _slack(15, (28, 4), 3)), (1.0, j(6, (4, 26), -5, 8)), (1.12, j(9, (18, 8), 3)), (1.3, _slack(13, (26, 0), 2)), (2.2, _slack(14, (26, -4), 1)), (2.3, j(4, (-14, -18), 5, -8)), (2.42, j(9, (14, 10), -3)), (2.6, _slack(13, (22, 0), 2)), (3.4, _slack(13, (24, 0), 2))]


def possessed_helped():
    # Held up by nothing: the arms out from his sides, the toes hanging, the head over on one shoulder.
    hang = {"thigh_L": ("r", (-3, -3, 0)), "shin_L": ("r", (10, 0, 0)), "foot_L": ("r", (38, 0, 0)), "thigh_R": ("r", (2, 3, 0)), "shin_R": ("r", (14, 0, 0)), "foot_R": ("r", (40, 0, 0))}
    up = lambda lean, look, roll=0, k=0.0: P(body(lean, 0, look, loc=(0, 0, 0)), hang, arms((-0.62, 0.0, -0.78 + k), (0.62, 0.0, -0.78 + k), (-0.4, 0.35, -0.8 + k), (0.4, 0.35, -0.8 + k)), neck=(look[0] * 0.3, roll * 0.5, 0), head=(look[0] * 0.7, roll * 0.5, look[1]))
    fold = H(P(body(44, 0, (30, 0), loc=(0, 0, -0.3)), legs("L", 34, 66)), R=((-0.2, 0.42, 0.72), (0, 0.2, 0.9), (0, 0.7, -0.6), (-1, 0, 0)), L=((0.2, 0.42, 0.74), (0, 0.2, 0.9), (0, 0.7, -0.6), (1, 0, 0)))
    lean = lambda k, look: H(P(body(36 - 28 * k, 0, look, loc=(0, 0, -0.26 + 0.22 * k)), legs("L", 32 - 18 * k, 58 - 44 * k)), R=PO.hand((0.2, 0.3, 1.02 + 0.2 * k), (0, 0.2, 1), (0, -1, 0.2), (-1, 0, -0.4)), L=PO.hand((-0.2, 0.3, 1.02 + 0.2 * k), (0, 0.2, 1), (0, -1, 0.2), (1, 0, -0.4)))
    return [(0.0, possessed_loop()[0][1]), (0.4, _slack(16, (32, 0), 0)), (0.6, _shock(up(-8, (-24, 0), 0), 1)), (1.1, up(-4, (-6, 0), 24)), (1.6, up(-4, (0, 4), 28, 0.06)), (2.1, up(-5, (-2, -4), 24)), (2.6, up(-4, (0, 0), 28, 0.08)), (2.85, _shock(up(-10, (-26, 0), 0, 0.1), 1)), (3.0, _slack(12, (24, 0), z=-0.1)), (3.3, fold), (3.8, P(fold, head=(24, 0, 6))), (4.3, lean(0.2, (10, 0))), (4.8, lean(0.9, (-4, 0))), (5.4, stand(5, (10, 8)))]


def use_possessed():
    ward = lambda y, lean, look, k=1.0: _shock(P(H(P(body(lean, 0, look, loc=(0, y, -0.04)), legs("L", 24, 18, 4)), R=((0.0, 0.46, 1.42), (0, 0.1, 1), (0.1, 0.8, 0.5), ER)), LD), k)
    caught = lambda k, look: H(P(body(14 - 8 * k, 0, look, loc=(0, 0.0 + 0.04 * k, -0.2 + 0.16 * k)), legs("L", 34 - 16 * k, 44 - 32 * k, 5)), R=((-0.2, 0.46, 0.92 + 0.2 * k), (0.2, 0.3, 0.9), (0.5, 0.8, 0.3), (-1, 0, -0.4)), L=((0.2, 0.46, 0.92 + 0.2 * k), (-0.2, 0.3, 0.9), (-0.5, 0.8, 0.3), (1, 0, -0.4)))
    return [(0.0, EASY()), (0.4, EASY(0.02, (4, 0))), (0.68, ward(0.12, -6, (-6, 0))), (1.1, ward(0.2, -9, (-10, 0), 0.8)), (1.6, ward(0.22, -8, (-8, 6), 0.7)), (2.1, ward(0.2, -9, (-10, -4), 0.8)), (2.65, ward(0.22, -8, (-10, 0), 0.7)), (2.95, stand(6, (6, 0), 0.0, z=-0.08, R=((-0.2, 0.5, 1.1), (0, 0.3, 0.9), (0.2, 1, 0), ER), L=((0.2, 0.5, 1.1), (0, 0.3, 0.9), (-0.2, 1, 0), EL))), (3.25, caught(0, (12, 0))), (3.8, caught(0, (18, 0))), (4.3, caught(0.2, (14, 0))), (4.8, caught(1, (6, 0))), (5.4, stand(2, (6, 0), 0.08))]


# ---- Sleepwalker: past them, as if they weren't there. ------------------------------------------------------------------------------
def _asleep(q, sway=0.0, z=-0.01, bob=0.0):
    hang = arms((-0.16, 0.12, -1), (0.16, 0.12, -1), (-0.1, 0.35, -1), (0.1, 0.35, -1))
    return P(body(-1, 0, (16 + bob, 0), sway, (0.012 * sway, 0, z)), q, hang)


def sleep_loop():
    q = legs("L", 6, 8, 2)
    return [(0.0, _asleep(q)), (1.0, _asleep(q, 2, bob=4)), (2.0, _asleep(q)), (3.0, _asleep(q, -2, bob=5)), (4.0, _asleep(q))]


def sleep_walk():
    """A shuffle: half a stride, the feet hardly lifted. 0.62 m a cycle (survivorActs.js)."""
    def q(f, k):
        o = "R" if f == "L" else "L"
        if k == 0:
            return {f"thigh_{f}": ("r", (-14, 0, 0)), f"shin_{f}": ("r", (6, 0, 0)), f"foot_{f}": ("r", (6, 0, 0)), f"thigh_{o}": ("r", (9, 0, 0)), f"shin_{o}": ("r", (8, 0, 0)), f"foot_{o}": ("r", (-14, 0, 0))}
        return {f"thigh_{f}": ("r", (-3, 0, 0)), f"shin_{f}": ("r", (5, 0, 0)), f"foot_{f}": ("r", (-3, 0, 0)), f"thigh_{o}": ("r", (-9, 0, 0)), f"shin_{o}": ("r", (28, 0, 0)), f"foot_{o}": ("r", (-6, 0, 0))}
    return [(0.0, _asleep(q("L", 0), 0, -0.015)), (0.35, _asleep(q("L", 1), 2, -0.004, 2)), (0.7, _asleep(q("R", 0), 0, -0.015)), (1.05, _asleep(q("R", 1), -2, -0.004, 2)), (1.4, _asleep(q("L", 0), 0, -0.015))]


def use_sleeper():
    """A hand before his eyes: nothing. So: out of his way."""
    wave = lambda x, look=(0, 0): stand(4, look, 0.0, R=((x, 0.56, 1.52), (1, 0, 0.1), (0, 0.4, 1), ER))
    side = lambda t: P(body(2, t, (4, t * 0.6), loc=(0, 0, -0.03)), legs("R", 14, 14, 9), LD, RD)
    watch = lambda t, look: P(body(1, t, look, loc=(0, 0.02, -0.02)), legs("L", 12, 11, 4), LD, RD)
    return [(0.0, EASY()), (0.35, wave(-0.1)), (0.55, wave(0.12)), (0.75, wave(-0.12)), (0.95, wave(0.12)), (1.3, stand(3, (0, 0), 0.02, R=((-0.12, 0.34, 1.16), (0, 0, 1), (0.4, 0.8, 0.4), ER))), (1.65, side(6)), (2.1, side(14)), (2.6, watch(20, (0, 26))), (3.3, watch(30, (0, 60))), (4.0, watch(36, (2, 78))), (4.6, watch(36, (6, 80)))]


# ---- Escaped Inmate: his wrists held out. They look at what they have, and at him. -------------------------------------------------
IM = At((0.02, 0.98), PI)
cuffed = lambda lean, look, y=0.24, z=0.92, turn=0, roll=0: H(P(body(lean, turn, look, roll, (0, 0, -0.03)), legs("L", 12, 12, 4)), R=((-0.055, y, z), (0.3, 0.3, 0.9), (0.15, 1, -0.1), (-1, -0.1, -0.5)), L=((0.055, y, z), (-0.3, 0.3, 0.9), (-0.15, 1, -0.1), (1, -0.1, -0.5)))


def inmate_loop():
    return [(0.0, cuffed(5, (2, 0))), (0.6, cuffed(6, (0, 38), turn=6)), (1.0, cuffed(6, (0, 42), turn=6)), (1.5, cuffed(5, (6, 0))), (2.0, cuffed(7, (0, 4), 0.34, 1.02)), (2.5, cuffed(7, (0, 2), 0.36, 1.04)), (3.0, cuffed(6, (0, -36), turn=-6)), (3.5, cuffed(5, (2, 0)))]


def inmate_left():
    return [(0.0, cuffed(5, (2, 0))), (0.45, cuffed(10, (-4, 0), 0.44, 1.14)), (1.1, cuffed(12, (-4, 6), 0.48, 1.18)), (1.8, cuffed(9, (0, 10), 0.42, 1.1)), (2.4, cuffed(4, (16, 4), 0.24, 0.9)), (3.4, cuffed(6, (26, 0), 0.22, 0.88))]


INGIVE = (0.02, 0.52, 1.06)


def use_inmate():
    look = lambda lk, z=1.1, y=0.36: stand(3, lk, 0.02, R=((-0.12, y, z), (0.3, 0.1, 1), (0.1, 1, 0.1), ER))
    give = lambda y: stand(5, (8, 0), 0.0, R=((INGIVE[0] - 0.04, y, INGIVE[2]), (0.5, 0.05, 0.8), (0.1, 1, 0), ER))
    return [(0.0, EASY()), (0.4, stand(3, (16, -12), 0.03, R=((-0.26, 0.04, 0.95), (0, 0.6, 0.6), (0.2, 0.5, -0.8), (-1, -0.6, 0.2)))), (0.8, look((16, 0))), (1.3, look((18, 0), 1.12)), (1.6, look((0, 0))), (2.0, look((-2, 0))), (2.35, give(0.44)), (2.65, give(0.46)), (2.95, stand(3, (4, 0), 0.02, R=((-0.1, 0.36, 1.02), (0, 0, 1), (0.1, 1, 0.1), ER))), (3.4, stand(1, (0, 0), 0.05)), (3.65, stand(1, (14, 0), 0.05)), (3.95, stand(1, (0, 0), 0.05)), (4.5, stand(1, (2, 0), 0.05))]


def inmate_helped():
    got = IM.pt((INGIVE[0], INGIVE[1], INGIVE[2]))
    two = lambda y, z, look, lean=6: cuffed(lean, look, y, z)
    return [(0.0, cuffed(5, (2, 0))), (0.8, cuffed(5, (14, 0))), (1.6, cuffed(5, (0, 0))), (2.0, cuffed(6, (0, 0), 0.32, 1.0)), (2.4, two(got[1] - 0.05, INGIVE[2], (10, 0), 8)), (2.65, two(got[1] - 0.06, INGIVE[2], (10, 0), 8)), (2.95, two(0.26, 1.06, (22, 0))), (3.35, two(0.26, 1.1, (0, 0), 3)), (3.6, two(0.26, 1.08, (18, 0), 5)), (3.9, two(0.26, 1.1, (-2, 0), 3)), (4.5, two(0.25, 1.04, (0, 0), 4))]


# ---- Roof Collapse: a crack overhead, and it all comes down in the doorway. -----------------------------------------------------------
_COVER = lambda k, y, look=(18, 0), z=-0.12: _shock(P(H(P(body(12 * k, 0, look, loc=(0, y, z)), legs("L", 28, 34, 5)), R=((-0.08, 0.2, 1.74 + z), (1, 0, 0), (0.7, 0.2, 0.6), (-1, 0.5, 0.2)), L=((0.08, 0.24, 1.66 + z), (1, 0, 0), (-0.7, 0.2, 0.6), (1, 0.5, 0.2)))), 1)
_COUGH = lambda k, look=(16, 0): P(H(P(body(6 + 10 * k, 0, (look[0] + 8 * k, look[1]), loc=(0, 0.2, -0.05)), legs("L", 18, 18)), R=((0.0, 0.14, 1.52 - 0.06 * k), (1, 0, 0.2), (0.7, -0.4, 0.4), (-1, 0.3, -0.5))), LD)


def find_roof():
    step = P(body(4, 0, (2, 0), loc=(0, -0.08, -0.03)), legs("L", 22, 13), LD, RD)
    up = P(body(-6, 0, (-32, 0), loc=(0, 0.02, -0.02)), legs("L", 16, 12), LD, RD)
    return [(0.0, None), (0.4, step), (0.75, _shock(up, 0.5)), (1.05, _shock(up, 0.8)), (1.25, _COVER(-1, 0.14, (-10, 0), -0.08)), (1.5, _COVER(1.6, 0.24)), (2.0, _COVER(1.4, 0.24)), (2.4, _COUGH(0.6)), (2.6, _COUGH(0))]


def hold_roof():
    return [(0.0, _COUGH(0)), (0.4, _COUGH(1)), (0.65, _COUGH(0.4)), (0.9, _COUGH(1)), (1.4, _COUGH(0, (2, 0))), (2.1, _COUGH(0, (-10, 14))), (2.7, _COUGH(0, (6, -14))), (3.4, _COUGH(0))]


def use_roof():
    """No waiting. Low, and through the gap before the rest of it comes."""
    set_ = P(body(16, 0, (-6, 0), loc=(0, 0.24, -0.12)), legs("L", 30, 40), arms((-0.3, -0.4, -0.8), (0.3, 0.3, -0.8), (-0.2, 0.3, -0.7), (0.2, 0.9, 0)))
    run = lambda f: P(body(26, 0, (-14, 0), loc=(0, 0, -0.1)), {f"thigh_{f}": ("r", (-52, 0, 0)), f"shin_{f}": ("r", (54, 0, 0)), f"foot_{f}": ("r", (0, 0, 0)), f"thigh_{'R' if f == 'L' else 'L'}": ("r", (28, 0, 0)), f"shin_{'R' if f == 'L' else 'L'}": ("r", (30, 0, 0)), f"foot_{'R' if f == 'L' else 'L'}": ("r", (20, 0, 0))}, _run_arms(f))
    duck = lambda k: _shock(P(H(P(body(58, 0, (-14, 0), loc=(0, 0, -0.34)), legs("L" if k else "R", 52, 72)), R=((-0.08, 0.44, 1.12), (1, 0, 0), (0.6, 0.4, 0.4), (-1, 0.3, 0.2)), L=((0.1, 0.5, 1.06), (1, 0, 0), (-0.6, 0.4, 0.4), (1, 0.3, 0.2)))), 1)
    turn = lambda look, k=0.0: P(body(6 + 8 * k, 20, look, loc=(0, 0.04, -0.08)), legs("L", 26, 26, 5), LD, RD)
    return [(0.0, _COUGH(0)), (0.35, set_), (0.6, run("L")), (0.85, duck(0)), (1.1, duck(1)), (1.4, run("R")), (1.65, run("L")), (2.0, turn((6, 0), 1)), (2.4, turn((0, 50))), (3.0, turn((0, 58))), (3.6, turn((10, 20), 0.5))]


def _run_arms(f):
    a, b = ((-0.2, -0.7, -0.6), (0.25, 0.55, -0.7)) if f == "R" else ((-0.25, 0.55, -0.7), (0.2, -0.7, -0.6))
    return arms(a, b, (a[0] * -0.5, a[1] + 0.9, 0.2), (b[0] * -0.5, b[1] + 0.9, 0.2))


def leave_roof():
    return [(0.0, _COUGH(0)), (0.4, _COUGH(0.8)), (0.7, _COUGH(0.2, (0, 0))), (1.2, P(BACK(0.3, 0, (4, 12)), LD, RD)), (1.8, P(BACK(0.3, 0, (-4, -8)), LD, RD)), (2.4, P(BACK(0.3, 2, (22, 0)), LD, RD))]


# ---- Bumped Shelf: something rolls. And smashes. And they are not alone in here. ----------------------------------------------------------
def find_shelf():
    bump = P(body(3, 14, (4, 24), 3, (0, 0, -0.03)), legs("L", 16, 13), LD, RD)
    snatch = lambda z: P(H(P(body(14, 0, (12, 0), loc=(0, -0.06, -0.08)), legs("L", 26, 26)), R=((-0.05, 0.6, z), (0, 0.2, 1), (0.1, 1, 0.2), ER), L=((0.2, 0.56, z - 0.06), (0, 0.2, 1), (-0.1, 1, 0.2), EL)))
    wince = _shock(P(H(P(body(12, 0, (18, 0), loc=(0, 0.06, -0.08)), legs("L", 20, 24)), R=((-0.12, 0.24, 1.3), (0, 0, 1), (0.4, 0.4, 0.8), ER), L=((0.14, 0.24, 1.28), (0, 0, 1), (-0.4, 0.4, 0.8), EL))), 1.2)
    still = _still((0, 46))
    return [(0.0, None), (0.35, P(body(4, -6, (2, -10), loc=(0, -0.04, -0.02)), legs("L", 20, 13), LD, RD)), (0.6, bump), (0.85, snatch(1.38)), (1.1, snatch(1.0)), (1.32, wince), (1.75, P(wince, head=(14, 0, 0))), (2.15, still), (2.4, _still((0, 0)))]


_still = lambda look, b=0.0: _shock(P(H(P(body(9 + b, look[1] * 0.15, look, loc=(0, 0.06, -0.09)), legs("L", 20, 24)), R=((-0.02, 0.13, 1.52), (1, 0, 0.2), (0.7, -0.3, 0.4), (-1, 0.3, -0.5))), LD), 0.6)


def hold_shelf():
    return [(0.0, _still((0, 0))), (0.6, _still((-2, 52), 1))
            , (1.4, _still((-2, 58))), (1.9, _still((4, 0), 2)), (2.4, _still((-2, -50), 1)), (3.2, _still((-2, -56))), (3.8, _still((0, 0)))]


def use_shelf():
    """Down, and smaller, and not a breath."""
    lowp = lambda k, look: _shock(P(H(P(body(30 + 6 * k, 0, look, loc=(0, 0.1, -0.44)), D.C.B.SQUAT), R=((-0.02, 0.34, 0.98), (1, 0, 0.2), (0.7, -0.3, 0.4), (-1, 0.3, -0.5)), L=((0.1, 0.42, 0.6), (-0.7, 0.4, 0.4), (-0.7, 0.8, 0), (1, 0, 0)))), 1)
    return [(0.0, _still((0, 0))), (0.35, _still((0, 40), 6)), (0.75, lowp(0, (-10, 0))), (1.2, lowp(1, (-10, 34))), (1.7, lowp(1, (-14, 40))), (2.3, lowp(1.3, (-10, -30))), (2.9, lowp(1.3, (-14, -36))), (3.6, lowp(1.6, (14, 0)))]


def _tip(f, look, lean=12):
    o = "R" if f == "L" else "L"
    q = {f"thigh_{f}": ("r", (-34, 0, 0)), f"shin_{f}": ("r", (44, 0, 0)), f"foot_{f}": ("r", (14, 0, 0)), f"thigh_{o}": ("r", (-6, 0, 0)), f"shin_{o}": ("r", (22, 0, 0)), f"foot_{o}": ("r", (-4, 0, 0))}
    return _shock(P(body(lean, 0, look, loc=(0, 0, -0.07)), q, arms((-0.5, 0.3, -0.7), (0.5, 0.3, -0.7), (-0.4, 0.9, 0.1), (0.4, 0.9, 0.1))), 0.6)


def creep(caught):
    """On their toes for the door (eventActs turns them and moves them off): `caught`, they don't get there."""
    keys = [(0.0, _still((0, 0))), (0.4, _tip("R", (6, 0))), (0.85, _tip("L", (4, 24))), (1.3, _tip("R", (8, 0))), (1.75, _tip("L", (4, -24)))]
    if not caught:
        return keys + [(2.2, _tip("R", (0, 0))), (2.65, _tip("L", (0, 40))), (3.1, _tip("R", (4, 0)))]
    back = _shock(P(body(-14, 34, (-8, 54), loc=(0, 0.06, -0.12)), legs("L", 30, 30, 7), arms((-0.5, 0.7, 0.5), (0.6, 0.6, 0.5), (0.2, 0.6, 0.9), (-0.2, 0.6, 0.9))), 1.2)
    return keys + [(1.95, _tip("L", (0, 0))), (2.12, back), (2.6, P(back, head=(-6, 0, 48))), (3.1, back)]


CLIPS = {
    # `hold`: they take the hands held out; `up`; `draw`, `give`, `stow`: what he pays them back with.
    "Use_Couple": (4.8, {"hold": 1.0, "up": 2.0, "draw": 3.3, "give": 3.85, "reveal": 3.9, "stow": 4.45, "short": 2.5}, use_couple),
    "He_Loop": (4.0, {}, lambda: old_loop(1)),
    "She_Loop": (4.0, {}, lambda: old_loop(-1)),
    "He_Helped": (4.8, {"short": 2.5}, lambda: old_helped(1)),
    "She_Helped": (4.8, {"short": 2.5}, lambda: old_helped(-1)),
    "He_Left": (3.4, {}, lambda: old_left(1)),
    "She_Left": (3.4, {}, lambda: old_left(-1)),
    # `roll` to `out`: from under the car; `sit`; `up`.
    "Use_Mechanic": (5.2, {"knock": 0.4, "knock2": 0.65, "roll": 1.5, "out": 2.1, "sit": 2.4, "up": 3.5, "reveal": 4.4, "short": 2.7}, use_mechanic),
    "Mechanic_Loop": (3.0, {}, mechanic_loop),
    "Mechanic_Helped": (5.2, {"short": 2.7}, mechanic_helped),
    "Use_Shop": (4.8, {"knock": 0.36, "knock2": 0.6, "coin": 1.1, "slide": 1.5, "gone": 1.8, "flip": 2.15, "open": 2.65, "reveal": 3.0, "shut": 4.35, "short": 2.6}, use_shop),
    "Shop_Loop": (2.6, {}, shop_loop),
    "Shop_Helped": (4.8, {"short": 2.6}, shop_helped),
    "Leave_Shop": (3.4, {"turn": 1.5, "reveal": 1.6}, leave_shop),
    "Use_Doctor": (4.8, {"lift": 0.75, "pass": 1.5, "light": 2.15, "dark": 3.5, "reveal": 3.6, "short": 2.5}, use_doctor),
    "Doctor_Loop": (4.0, {}, doctor_loop),
    "Doctor_Helped": (4.8, {"short": 2.5}, doctor_helped),
    # `still` to `gone`: it has him.
    "Use_Possessed": (5.4, {"still": 0.5, "speak": 1.1, "reveal": 1.5, "gone": 2.85, "caught": 3.25, "up": 4.3, "short": 2.8}, use_possessed),
    "Possessed_Loop": (3.4, {}, possessed_loop),
    "Possessed_Helped": (5.4, {"short": 2.8}, possessed_helped),
    "Use_Sleeper": (4.6, {"wave": 0.35, "aside": 1.4, "walk": 1.8, "reveal": 2.4, "short": 2.6}, use_sleeper),
    "Sleep_Loop": (4.0, {}, sleep_loop),
    "Sleep_Walk": (1.4, {}, sleep_walk),
    "Use_Inmate": (4.5, {"draw": 0.45, "give": 2.55, "reveal": 2.7, "short": 2.4}, use_inmate),
    "Inmate_Loop": (3.5, {}, inmate_loop),
    "Inmate_Helped": (4.5, {"short": 2.4}, inmate_helped),
    "Inmate_Left": (3.4, {}, inmate_left),
    "Find_Roof": (2.6, {"crack": 0.55, "fall": 1.12, "land": 1.45, "reveal": 1.6, "short": 1.4}, find_roof),
    "Hold_Roof": (3.4, {}, hold_roof),
    "Use_Roof": (3.6, {"go": 0.4, "more": 1.3, "through": 1.75, "reveal": 1.9, "short": 2.1}, use_roof),
    "Leave_Roof": (2.4, {"reveal": 0.8}, leave_roof),
    "Find_Shelf": (2.4, {"bump": 0.55, "roll": 0.62, "smash": 1.24, "reveal": 1.5, "short": 1.3}, find_shelf),
    "Hold_Shelf": (3.8, {}, hold_shelf),
    "Use_Shelf": (3.6, {"down": 0.7, "reveal": 1.2, "short": 1.9}, use_shelf),
    "Creep_Away": (3.1, {"turn": 0.05, "reveal": 2.2, "short": 1.7}, lambda: creep(False)),
    "Creep_Caught": (3.1, {"turn": 0.05, "scare": 2.0, "reveal": 2.1, "short": 1.7}, lambda: creep(True)),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_6.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
