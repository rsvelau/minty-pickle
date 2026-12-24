"""Midnight Shift: the eighth event-clip library (Blender 5.3). docs/ATTACK_SCENES.md.

What an Attack Obol does to whoever drew it: public/models/investigators/event-clips-8.glb, <= 450 KB. Nothing is ever there:
the figure alone shows what has hold of them.

  Omen_<How>, Blow_<How>      it's coming; it lands (`hurt`) and gets through. Nine ways, three to a damage type
  Ward_P, Ward_M, Ward_S      the same moment, when their Defense holds
  Feeble_P, _M, _S            a Sluggish Attack, whole
  Rise_Savage, Rise_Devastating   what comes up beside them after one of those

Each Blow_ and Ward_ starts where every Omen_ of its type ends. Big moves over the ground are the act's (src/play/attackActs.js), at
the events named here. Names, frames and `short` as in make_event_anims_5.py.

  blender --background --factory-startup --python make_event_anims_8.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_5 as F  # noqa: E402

A, S, P, H, body, legs, LD, RD, BACK, _shock, arms = F.A, F.S, F.P, F.H, F.body, F.legs, F.LD, F.RD, F.BACK, F._shock, F.arms
stand, ER, EL, low, prone, FLOOR = F.stand, F.ER, F.EL, F.low, F.prone, F.FLOOR
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-8.glb")

# ---- Hands ------------------------------------------------------------------------------------------------------------------------
RIBS = ((0.1, 0.17, 1.12), (0.9, 0.1, 0.1), (0.4, -1, 0.1), (-1, 0.1, -0.4))            # the right hand held to their side
HEART = ((-0.01, 0.17, 1.28), (0.8, 0.05, 0.5), (0.4, -1, 0.1), (-1, 0.1, -0.5))
TEMPLE = ((-0.1, 0.12, 1.62), (0.4, 0.2, 0.9), (0.9, -0.4, 0.1), (-1, 0.3, -0.3))
EARS = lambda dy=0.0, dz=0.0: dict(R=((-0.115, 0.05 + dy, 1.58 + dz), (0, 0.1, 1), (1, 0, 0), (-1, 0.5, -0.1)), L=((0.115, 0.05 + dy, 1.58 + dz), (0, 0.1, 1), (-1, 0, 0), (1, 0.5, -0.1)))
GUARD = lambda y=0.3, z=1.4: dict(R=((-0.09, y, z), (0.35, 0, 1), (0, 1, 0.1), (-1, 0.2, -0.5)), L=((0.1, y + 0.03, z - 0.05), (-0.35, 0, 1), (0, 1, 0.1), (1, 0.2, -0.5)))
WIDE = lambda k=0.0: arms((-1, 0.1, 0.1 + k), (1, 0.1, 0.1 - k), (-1, 0.4, 0.3 + k), (1, 0.4, 0.3 - k))


def fours(lean=56, look=(-10, 0), R=True, L=True, sag=0.0, roll=0):
    """On hands and knees. A hand that isn't down (a tuple) goes where it says."""
    leg = {"thigh_L": ("r", (-28 + sag * 20, -5, 0)), "shin_L": ("r", (98, 0, 0)), "foot_L": ("r", (30, 0, 0)), "thigh_R": ("r", (-28 + sag * 20, 6, 0)), "shin_R": ("r", (98, 0, 0)), "foot_R": ("r", (30, 0, 0))}
    p = P(P(body(lean, 0, look, roll), leg), hips=(28, 0, 0), spine=(lean * 0.45, roll * 0.5, 0), chest=(lean * 0.4, roll * 0.5, 0), hips_loc=(0, 0.12, -0.46))
    at = lambda s: ((0.2 * s, 0.52, 0.09), (-0.3 * s, 0.9, 0), (0, 0.3, -1), (s, -0.2, 0.1))
    return H(p, R=at(-1) if R is True else R, L=at(1) if L is True else L)


def rising(k, look=(8, 0), R=None, L=None):
    """Off one knee: `k` of the way up."""
    p = P(body(30 - 26 * k, 0, look, loc=(0, 0.06 - 0.04 * k, -0.34 + 0.32 * k)), legs("L", 50 - 34 * k, 70 - 57 * k))
    knee = ((0.13, 0.3, 0.68 + 0.2 * k), (-0.3, 0.8, 0.2), (0, 0.4, -1), (1, -0.2, 0.2))
    return P(H(p, R=R, L=L or knee), RD if not R else {})


hurt_stand = lambda R=RIBS, look=(12, 6), lean=9: P(stand(lean, look, 0.0, z=-0.04, R=R), shoulder_L=(0, 4, 0))
still = lambda look=(6, 0), k=0.6, turn=0, lean=3: _shock(stand(lean, look, turn=turn, z=-0.03), k)


# ---- Physical: something has hold of them --------------------------------------------------------------------------------------------
def omen_thrown():
    """Behind them. They know before they look; they don't get to look."""
    return [(0.0, None), (0.25, stand(10, (22, 0))), (0.42, still((2, 0), 0.9)), (0.75, still((0, -8), 1.0)), (1.2, still((-2, -44), 0.9, -10))]


def blow_thrown():
    """By the collar, back off their heels, and flung down on their hands."""
    yank = P(body(-34, 6, (24, 0), loc=(0, 0.2, -0.05)), {"thigh_L": ("r", (-34, -6, 0)), "shin_L": ("r", (18, 0, 0)), "foot_L": ("r", (24, 0, 0)), "thigh_R": ("r", (-20, 6, 0)), "shin_R": ("r", (30, 0, 0)), "foot_R": ("r", (22, 0, 0))}, arms((-0.5, 0.9, 0.3), (0.5, 0.9, 0.2), (-0.2, 1, 0.5), (0.2, 1, 0.4)))
    air = P(body(14, -26, (-14, 10), 8, loc=(0, 0.06, 0.03)), {"thigh_L": ("r", (10, -10, 0)), "shin_L": ("r", (52, 0, 0)), "foot_L": ("r", (30, 0, 0)), "thigh_R": ("r", (-24, 10, 0)), "shin_R": ("r", (60, 0, 0)), "foot_R": ("r", (30, 0, 0))}, WIDE(0.3))
    return [(0.0, still((-2, -44), 0.9, -10)), (0.12, _shock(yank, 1.2)), (0.26, _shock(P(yank, head=(-16, 0, 0)), 1.2)), (0.42, air), (0.6, fours(66, (22, 0))), (0.72, fours(74, (30, 0), sag=0.4)), (1.0, fours(58, (24, 6))), (1.3, fours(50, (-20, -26), R=RIBS_LOW)),
            (1.65, rising(0.3, (4, -18), R=RIBS_UP(0.3))), (2.0, rising(0.95, (6, 20), R=RIBS)), (2.4, hurt_stand())]


RIBS_LOW = ((0.08, 0.34, 0.62), (0.8, 0.3, 0.1), (0.4, -0.6, 0.7), (-1, 0, -0.2))
RIBS_UP = lambda k: ((0.08, 0.3 - 0.13 * k, 0.8 + 0.32 * k), (0.9, 0.1, 0.1), (0.4, -1, 0.1), (-1, 0.1, -0.4))


def omen_dragged():
    """It's low down, and it's coming to them. A step back."""
    return [(0.0, None), (0.3, stand(8, (20, 0))), (0.55, still((14, 12), 0.6)), (0.8, still((26, 0), 0.9, lean=7)), (1.15, _shock(P(BACK(0.08, 2, (30, 0)), arms((-0.7, 0.4, -0.7), (0.7, 0.4, -0.7), (-0.4, 0.9, 0), (0.4, 0.9, 0))), 1))]


def blow_dragged():
    """Both feet at once. They go down on their front and along the ground, holding on to nothing. (`drag` to `free`: attackActs.js moves them.)"""
    gone = P(body(38, 0, (-26, 0), loc=(0, 0.1, -0.12)), {"thigh_L": ("r", (22, -4, 0)), "shin_L": ("r", (24, 0, 0)), "foot_L": ("r", (40, 0, 0)), "thigh_R": ("r", (30, 6, 0)), "shin_R": ("r", (16, 0, 0)), "foot_R": ("r", (40, 0, 0))}, arms((-0.4, 1, 0.1), (0.4, 1, 0.1), (-0.1, 1, -0.2), (0.1, 1, -0.2)))
    claw = lambda k: H(prone(24, (-26, 14 * k)), R=((-0.19, 0.66 + 0.16 * (k < 0) + 0.02, 0.05), (0, 1, 0), (0, 0.2, -1), (-1, -0.2, 0.2)), L=((0.19, 0.66 + 0.16 * (k > 0) + 0.02, 0.05), (0, 1, 0), (0, 0.2, -1), (1, -0.2, 0.2)))
    kick = P(claw(1), thigh_R=(-6, 34, 0), shin_R=(80, 0, 0), foot_R=(20, 0, 0))
    return [(0.0, still((26, 0), 0.9, lean=7)), (0.1, _shock(gone, 1)), (0.26, prone(8, (4, 0), 0.12)), (0.38, claw(1)), (0.58, claw(-1)), (0.78, claw(1)), (0.98, claw(-1)), (1.14, kick), (1.24, P(kick, thigh_R=(4, 8, 0), shin_R=(8, 0, 0))),
            (1.5, fours(48, (-14, 34))), (1.75, fours(50, (-10, -30))), (2.05, rising(0.4, (6, 24))), (2.35, rising(1, (14, -20))), (2.7, hurt_stand(None, (24, 0), 8))]


def omen_shoved():
    """A scrape, to their left. Round to it, and it's already moving."""
    return [(0.0, None), (0.25, stand(9, (18, 0))), (0.45, still((4, 20), 0.7)), (0.75, still((6, 48), 0.9, 12)), (1.05, _shock(stand(-2, (8, 46), turn=16, z=-0.05, R=((-0.1, 0.36, 1.18), (0, 0, 1), (0.6, 0.8, 0), ER), L=((0.3, 0.32, 1.2), (0, 0, 1), (0.8, 0.6, 0), EL)), 1))]


def blow_shoved():
    """Into their hip and over: three steps they don't choose, and a hand to the ground. (`shove`: attackActs.js slides them.)"""
    s = lambda roll, side, look, z=-0.05, lean=6: P(body(lean, -8, look, roll, (0, 0, z)), {"thigh_L": ("r", (-10, -side, 0)), "shin_L": ("r", (22, 0, 0)), "foot_L": ("r", (-10, side * 0.6, 0)), "thigh_R": ("r", (-12, side * 0.9, 0)), "shin_R": ("r", (26, 0, 0)), "foot_R": ("r", (-14, -side * 0.6, 0))}, WIDE(0.25))
    down = H(P(body(40, -16, (0, 24), 10, loc=(0, 0.04, -0.34)), legs("L", 52, 76, 12)), R=((-0.3, 0.42, 0.12), (0, 0.8, 0), (0, 0.2, -1), (-1, 0, 0.2)), L=((0.34, 0.1, 0.94), (0.6, 0.4, 0.3), (0, 0.2, -1), (1, 0, 0.2)))
    return [(0.0, still((6, 48), 0.9, 12)), (0.1, _shock(s(-22, 4, (0, 30)), 1.1)), (0.26, s(-26, 18, (6, 10), -0.08)), (0.42, s(-14, 2, (10, 0), -0.05, 16)), (0.58, s(-20, 20, (8, 0), -0.1, 20)), (0.8, down), (1.05, P(down, head=(10, 0, 4))), (1.35, P(down, head=(-14, 0, 34))),
            (1.7, rising(0.7, (0, 40), R=RIBS_UP(0.7))), (2.2, hurt_stand(RIBS, (6, 34)))]


def ward_p():
    """Arms up, and it breaks on them. Back a foot's length; and they shove it off."""
    g = lambda y, lean, look=(10, 0), loc=0.0: _shock(H(P(body(lean, 0, look, loc=(0, loc, -0.09)), legs("L", 28, 30, 5)), **GUARD(y)), 0.8)
    return [(0.0, still((0, -14), 0.9)), (0.13, g(0.34, 10)), (0.2, g(0.22, -5, (14, 0), 0.1)), (0.36, g(0.24, -2, (14, 0), 0.12)), (0.62, g(0.28, 12, (6, 0), 0.05)), (0.8, H(P(body(18, 0, (0, 0), loc=(0, -0.08, -0.08)), legs("L", 32, 28)), R=((-0.13, 0.62, 1.3), (0, 0, 1), (0, 1, 0), ER), L=((0.13, 0.62, 1.3), (0, 0, 1), (0, 1, 0), EL))),
            (1.1, stand(8, (2, 28), z=-0.06, **GUARD(0.34, 1.26))), (1.45, stand(6, (2, -30), z=-0.05, **GUARD(0.32, 1.2))), (1.8, stand(3, (4, 0), z=-0.03))]


def feeble_p():
    """A clumsy push between the shoulders. A step; and they turn round, more puzzled than hurt."""
    trip = P(body(24, 0, (-10, 0), loc=(0, -0.08, -0.06)), legs("L", 34, 26), arms((-0.7, 0.5, -0.4), (0.7, 0.5, -0.4), (-0.4, 1, 0.1), (0.4, 1, 0.1)))
    return [(0.0, None), (0.3, stand(9, (20, 0))), (0.6, still((2, 0), 0.5)), (0.72, _shock(trip, 0.8)), (0.95, P(body(12, 0, (4, 0), loc=(0, -0.04, -0.05)), legs("R", 26, 24), LD, RD)), (1.3, stand(4, (4, -52), turn=-14)), (1.7, stand(3, (12, -46), turn=-10, R=((-0.2, 0.06, 1.36), (0.4, -0.3, 0.8), (0.6, -0.9, 0.1), (-1, 0.4, 0)))), (2.2, stand(2, (4, 10)))]


# ---- Mental: something is in there with them ---------------------------------------------------------------------------------------------
def omen_whisper():
    """At one ear. At the other. There's no one on either side."""
    lean = lambda r, look, k=0.5: _shock(P(body(3, look[1] * 0.2, look, r, (0, 0, -0.03)), legs("L", 14, 12), LD, RD), k)
    return [(0.0, None), (0.25, stand(8, (20, 0))), (0.5, lean(5, (6, 14))), (0.78, lean(-2, (0, 52), 0.8)), (1.02, lean(-5, (6, -12), 0.8)), (1.28, lean(2, (0, -54), 1)), (1.5, still((8, 0), 1.1))]


def blow_whisper():
    """And then it isn't outside. Hands over their ears, which does nothing; down on a knee under it."""
    in_ = lambda lean, look, r=0, z=-0.06: _shock(H(P(body(lean, 0, look, r, (0, 0.02, z)), legs("L", 20, 22, 5)), **HOLD_HEAD(lean, r)), 0.8)
    knee = lambda look, dz=0.0: H(A._kneel(34, look), **{k: ((v[0][0], v[0][1] + 0.31, v[0][2] - 0.6 + dz), *v[1:]) for k, v in EARS().items()})
    return [(0.0, still((8, 0), 1.1)), (0.14, in_(-10, (-22, 0))), (0.4, in_(18, (24, 0), 6, -0.12)), (0.6, in_(22, (26, 0), -7, -0.14)), (0.95, knee((30, 14))), (1.15, knee((34, -16), -0.02)), (1.35, knee((32, 14), -0.02)), (1.65, knee((20, 0))), (1.95, rising(0.25, (4, 0), R=((-0.08, 0.36, 1.2), (0.4, 0, 0.9), (0.6, -0.8, 0), (-1, 0.2, -0.3)))), (2.25, rising(0.95, (8, 20), R=TEMPLE)), (2.7, hurt_stand(TEMPLE, (18, 0), 6))]


TEMPLE_AT = lambda lean: ((TEMPLE[0][0], TEMPLE[0][1] + 0.62 * math.sin(math.radians(lean)), TEMPLE[0][2] - 0.62 * (1 - math.cos(math.radians(lean)))), *TEMPLE[1:])


def HOLD_HEAD(lean, roll=0):
    """Both hands on the sides of a head carried this far forward."""
    a = math.radians(lean)
    f = 0.62 * math.sin(a)
    e = EARS(f, -0.62 * (1 - math.cos(a)) - 0.07)
    x = -0.55 * math.sin(math.radians(roll))
    return {k: ((v[0][0] - x * 0.5, *v[0][1:]), *v[1:]) for k, v in e.items()}


def omen_puppet():
    """Their own right hand is coming up. They didn't ask it to."""
    up = lambda y, z, look, k=0.5: _shock(stand(2, look, R=((-0.1, y, z + 0.04), (0.1, 0.5, 0.8), (0.4, -0.5, 0.6), ER)), k)
    return [(0.0, None), (0.3, stand(5, (14, 0))), (0.6, up(0.34, 0.98, (18, -14))), (0.85, up(0.42, 1.14, (16, -14), 0.7)), (1.1, up(0.42, 1.3, (8, -12), 0.9)), (1.35, up(0.36, 1.42, (0, -8), 1))]


def blow_puppet():
    """It takes them by the face and pushes. The other hand gets it by the wrist, twice, and tears it away."""
    face = lambda k: ((-0.02, 0.16 - 0.1 * k, 1.56 + 0.0 * k), (0.2, 0.1, 1), (0.05, -1, 0.1), (-1, 0.4, -0.4))
    wrist = lambda k: ((0.05, 0.2 - 0.1 * k, 1.46), (-0.8, 0.1, 0.4), (-0.6, -0.4, 0.4), (1, 0.3, -0.5))
    g = lambda lean, look, t, k, two, loc=0.05: _shock(P(H(P(body(lean, t, look, loc=(0, loc, -0.05)), legs("R", 18, 18, 5)), R=face(k), L=wrist(k) if two else None), {} if two else LD), 0.7)
    off = lambda x, look: _shock(stand(6, look, 0.03, z=-0.06, R=((-0.2 + x, 0.46, 1.12), (0.1, 1, 0.2), (0.3, 0, -1), ER), L=((-0.13 + x, 0.32, 1.12), (-0.8, 0.2, 0.2), (0, 0.6, -0.8), EL)), 0.6)
    return [(0.0, still((0, -8), 1)), (0.12, g(-10, (-20, 0), 0, 0.6, False)), (0.3, g(-16, (-28, 8), 6, 1, False, 0.1)), (0.5, g(-14, (-26, 10), 10, 0.9, True, 0.1)), (0.72, g(4, (-10, -8), -10, 0.2, True)), (0.92, g(-12, (-24, 10), 10, 0.8, True, 0.08)), (1.15, g(8, (-4, -10), -12, 0, True)),
            (1.32, off(0.0, (18, -10))), (1.6, off(0.02, (24, -10))), (1.9, stand(5, (24, -10), R=((-0.14, 0.38, 1.16), (0.1, 0.5, 0.8), (0.2, -0.6, 0.7), ER))), (2.15, _shock(stand(6, (26, -10), R=((-0.13, 0.37, 1.15), (0.1, 0.5, 0.8), (0.3, -0.6, 0.7), ER)), 0.4)), (2.7, stand(7, (20, -6), R=((-0.05, 0.24, 1.08), (0.6, 0.3, 0.4), (0.3, -0.9, 0.1), ER), L=((0.0, 0.26, 1.1), (-0.8, 0.1, 0.2), (-0.2, -0.9, 0.1), EL)))]


def omen_vertigo():
    """The street goes a little to one side."""
    sway = lambda r, look, k=0.3, R=None: _shock(P(H(P(body(3, 0, look, r, (0, 0, -0.03)), legs("L", 12, 13, 6)), R=R), LD, RD if not R else {}), k)
    return [(0.0, None), (0.35, sway(5, (12, 0), 0.2)), (0.7, sway(-7, (16, 8), 0.4, TEMPLE)), (1.0, sway(8, (10, -10), 0.6, TEMPLE)), (1.3, still((10, 0), 1, lean=5))]


def blow_vertigo():
    """There's nothing under them. There is; but nobody has told their hands. Flat to it, holding on."""
    t = lambda roll, lean, k, look: P(body(lean, roll, look, roll, (0, 0, -0.09)), legs("L" if roll > 0 else "R", 26, 30, 10), WIDE(k))
    cling = lambda look, x=0.0, r=0: H(fours(78, look, sag=0.5, roll=r), R=((-0.3 + x, 0.62, 0.06), (0, 1, 0), (0, 0.1, -1), (-1, -0.2, 0.2)), L=((0.3 + x, 0.6, 0.06), (0, 1, 0), (0, 0.1, -1), (1, -0.2, 0.2)))
    return [(0.0, still((10, 0), 1, lean=5)), (0.13, _shock(t(16, -10, 0.6, (24, 0)), 1)), (0.32, t(-20, 6, -0.6, (28, 0))), (0.52, t(20, 14, 0.6, (26, 0))), (0.8, cling((10, 0))), (1.05, cling((14, 10), 0.0, 6)), (1.3, cling((14, -10), 0.0, -6)), (1.65, fours(56, (-16, 0))), (1.9, fours(50, (-18, 20))), (2.2, rising(0.4, (6, 0))), (2.5, P(rising(1, (12, 0)), WIDE(-0.3))), (2.8, hurt_stand(None, (18, 0), 6))]


def ward_m():
    """No. A hand to the temple, eyes shut on it, teeth set; and it goes."""
    n = lambda lean, look, r=0, k=0.7: _shock(P(H(P(body(lean, 0, look, r, (0, 0, -0.05)), legs("L", 20, 18, 4)), R=TEMPLE_AT(lean)), LD), k)
    return [(0.0, still((8, 0), 1.1)), (0.14, n(-7, (-12, 0), 4)), (0.35, n(7, (24, 6), -4)), (0.6, n(8, (26, -8), 3)), (0.85, n(9, (28, 0))), (1.15, n(3, (6, 0), 0, 0.2)), (1.45, stand(-1, (-4, 0), 0.0)), (1.8, stand(2, (2, 0)))]


def feeble_m():
    """Somebody said their name, badly. They shake it out of their head like water."""
    return [(0.0, None), (0.35, stand(7, (18, 0))), (0.65, still((2, 22), 0.5)), (0.8, _shock(stand(-3, (-6, 26), z=-0.03, L=((0.13, 0.08, 1.6), (0, 0.1, 1), (-1, 0, 0), (1, 0.4, 0))), 0.7)), (1.05, stand(7, (20, -46), L=((0.12, 0.1, 1.58), (0, 0.1, 1), (-1, 0, 0), (1, 0.4, 0)))), (1.2, stand(7, (22, 44))), (1.36, stand(6, (18, -34))), (1.7, stand(1, (-2, 0))), (2.2, stand(3, (4, -10)))]


# ---- Spiritual: something goes through them ------------------------------------------------------------------------------------------------
HUG = lambda dz=0.0: dict(R=((0.17, 0.13, 1.22 + dz), (0.6, -0.1, 0.6), (0.3, -1, 0), (-0.8, 0.6, -0.8)), L=((-0.17, 0.17, 1.2 - dz), (-0.6, -0.1, 0.6), (-0.3, -1, 0), (0.8, 0.6, -0.8)))


def omen_through():
    """Cold. Arms round themselves; their breath in the air; and at their back, colder."""
    c = lambda dz, look, k=0.6: _shock(stand(5, look, z=-0.04, **HUG(dz)), k)
    return [(0.0, None), (0.35, stand(6, (12, 0))), (0.65, c(0, (14, 0))), (0.82, c(0.04, (12, 0), 0.9)), (0.98, c(-0.03, (10, 0), 0.9)), (1.14, c(0.03, (4, -6), 1)), (1.4, still((-4, -20), 1.2))]


def blow_through():
    """In at the back and out at the chest: up on their toes with it, arms trailing. It's gone, and so are their knees."""
    bow = lambda k, z=0.0: P(body(-26 * k, 0, (-26 * k, 0), loc=(0, -0.12 * k, 0.02 + z)), {f"{b}_{s}": ("r", v) for s in "LR" for b, v in (("thigh", (14 * k, -3 if s == "L" else 3, 0)), ("shin", (6, 0, 0)), ("foot", (26 * k, 0, 0)), ("toe", (-24 * k, 0, 0)))}, arms((-0.6, -0.7, -0.6), (0.6, -0.7, -0.6), (-0.5, -0.8, -0.3), (0.5, -0.8, -0.3)))
    fold = lambda look, lean=34: A._kneel(lean, look, R=((-0.0, 0.34, 0.74), (0.8, 0.1, 0.4), (0.4, -0.9, 0.3), (-1, 0.1, -0.3)), L=((0.15, 0.44, 0.44), (-0.4, 0.8, 0.1), (0, 0.4, -1), (1, -0.1, 0.1)))
    return [(0.0, still((-4, -20), 1.2)), (0.14, bow(0.8)), (0.34, bow(1, 0.01)), (0.62, bow(0.92)), (0.78, P(body(20, 0, (20, 0), loc=(0, 0.02, -0.16)), legs("L", 34, 40), LD, RD)), (1.0, fold((28, 0), 44)), (1.3, fold((24, 0), 36)), (1.6, fold((30, 0), 42)), (1.9, fold((0, 16), 24)), (2.2, rising(0.5, (6, 10), R=((0.0, 0.26, 1.04), *HEART[1:]))), (2.7, hurt_stand(HEART, (14, 0)))]


def omen_lifted():
    """The weight goes out of their feet."""
    toes = lambda k, look: _shock(P(body(0, 0, look, loc=(0, 0, 0.05 * k)), {f"{b}_{s}": ("r", v) for s in "LR" for b, v in (("foot", (24 * k, 0, 0)), ("toe", (-24 * k, 0, 0)))}, arms((-0.6, 0.2, -0.9), (0.6, 0.2, -0.9), (-0.6, 0.6, -0.4), (0.6, 0.6, -0.4))), 0.5 + 0.5 * k)
    return [(0.0, None), (0.3, stand(7, (18, 0))), (0.6, still((30, 0), 0.4, lean=1)), (0.9, toes(0.6, (32, 0))), (1.05, toes(0.4, (30, 0))), (1.3, toes(1, (28, 0)))]


def blow_lifted():
    """Up, by the breastbone, feet hanging; held there; and let go of. (`lift`, `drop`: attackActs.js has the height.)"""
    hang = lambda k, sway, look: P(body(-10 - 6 * k, sway, look, sway * 0.5, loc=(0, 0, 0)), {"thigh_L": ("r", (2 - sway * 0.6, -4, 0)), "shin_L": ("r", (22, 0, 0)), "foot_L": ("r", (44, 0, 0)), "thigh_R": ("r", (-6 + sway * 0.6, 4, 0)), "shin_R": ("r", (34, 0, 0)), "foot_R": ("r", (44, 0, 0))}, arms((-1, -0.1, -0.35 + 0.3 * k), (1, -0.1, -0.35 + 0.3 * k), (-1, 0.2, -0.6 + 0.3 * k), (1, 0.2, -0.6 + 0.3 * k)))
    land = H(P(body(36, 0, (10, 0), loc=(0, 0.04, -0.42)), legs("L", 60, 92, 8)), R=((-0.2, 0.5, 0.09), (0, 0.9, 0), (0, 0.2, -1), (-1, 0, 0.2)), L=((0.32, 0.3, 0.6), (0.4, 0.8, 0), (0, 0.4, -1), (1, 0, 0.2)))
    return [(0.0, still((28, 0), 1, lean=0)), (0.18, _shock(hang(0.4, 0, (-10, 0)), 1)), (0.45, hang(1, 5, (-28, 0))), (0.75, hang(1, -5, (-32, 6))), (1.05, hang(0.8, 5, (-28, -6))), (1.22, P(hang(0, 0, (20, 0)), WIDE(0.4))), (1.36, land), (1.6, P(land, head=(16, 0, 0))), (1.95, P(land, head=(-14, 0, 12))), (2.3, rising(0.6, (0, -14), R=((0.0, 0.25, 1.06), *HEART[1:]))), (2.8, hurt_stand(HEART, (-8, 10), 4))]


def omen_weighed():
    """They go to move off. The foot stays where it is."""
    pull = lambda k, look=(30, 8): H(P(body(16 + 4 * k, 0, look, loc=(0, 0.02 + 0.04 * k, -0.07)), legs("L", 22, 22 + 6 * k)), R=((0.03, 0.3, 0.86 + 0.03 * k), (0.4, 0.6, 0.3), (0.3, 0.2, -1), (-1, -0.1, 0)), L=((0.19, 0.28, 0.84 + 0.03 * k), (-0.4, 0.6, 0.3), (-0.3, 0.2, -1), (1, -0.1, 0)))
    return [(0.0, None), (0.3, stand(4, (4, 16))), (0.5, stand(9, (24, 10), -0.04)), (0.75, pull(0)), (0.92, _shock(pull(1), 0.8)), (1.08, pull(0)), (1.3, _shock(stand(6, (24, 0), z=-0.07), 1))]


def blow_weighed():
    """All of it, on their back, and more; onto both knees and nearly flat. Then none of it."""
    knees = lambda lean, look, R, L, k=0.6, z=-0.46: _shock(H(P(P(body(lean, 0, look), {f"{b}_{s}": ("r", v) for s in "LR" for b, v in (("thigh", (2 - lean * 0.3, -7 if s == "L" else 7, 0)), ("shin", (92 + lean * 0.05, 0, 0)), ("foot", (34, 0, 0)))}), hips=(lean * 0.3, 0, 0), spine=(lean * 0.4, 0, 0), chest=(lean * 0.3, 0, 0), hips_loc=(0, 0.05, z)), R=R, L=L), k)
    hold = lambda y, z, s: ((0.24 * s, y, z), (-0.2 * s, 0.6, 0.6), (0, 0.6, -0.8), (s, -0.1, -0.2))
    floor = lambda s: ((0.25 * s, 0.52, 0.1), (-0.2 * s, 0.9, 0), (0, 0.2, -1), (s, -0.1, 0.2))
    sag = P(body(24, 0, (28, 0), loc=(0, 0.02, -0.2)), legs("L", 40, 48, 5), arms((-0.4, 0.4, -1), (0.4, 0.4, -1), (-0.1, 0.4, -1), (0.1, 0.4, -1)))
    return [(0.0, still((24, 0), 1, lean=6)), (0.16, _shock(sag, 0.2)), (0.4, knees(20, (30, 0), hold(0.3, 0.62, -1), hold(0.3, 0.62, 1))), (0.65, knees(50, (30, 0), floor(-1), floor(1), 1)), (0.95, knees(44, (10, 0), floor(-1), floor(1), 1.1)), (1.25, knees(62, (30, 0), floor(-1), floor(1), 1.1)), (1.42, knees(4, (-26, 0), hold(0.3, 0.66, -1), hold(0.3, 0.66, 1), 0)), (1.7, knees(14, (6, 0), ((0.0, 0.24, 0.8), *HEART[1:]), hold(0.32, 0.6, 1))), (2.05, rising(0.35, (10, 0), R=((0.0, 0.32, 0.96), *HEART[1:]))), (2.4, rising(1, (24, 0))), (2.8, hurt_stand(HEART, (26, 6)))]


def ward_s():
    """A hand flat over their heart, the other out in front: it goes round them, like wind."""
    n = lambda y, lean, look, k=0.6, loc=0.0: _shock(H(P(body(lean, 0, look, loc=(0, loc, -0.07)), legs("L", 26, 25, 4)), R=HEART, L=((0.14, y, 1.36), (0, 0, 1), (0, 1, 0.05), (1, 0, -0.4))), k)
    return [(0.0, still((-4, -20), 1.2)), (0.14, n(0.46, 2, (10, 0), 1, 0.06)), (0.35, n(0.5, 9, (16, 0), 0.9, 0.05)), (0.65, n(0.56, 13, (14, 0), 0.8, -0.02)), (0.95, n(0.6, 11, (4, 0), 0.5, -0.04)), (1.25, P(stand(2, (-6, 0), R=HEART), LD)), (1.8, stand(3, (8, 0), R=HEART))]


def feeble_s():
    """A shiver, crown to heel. Somebody walked over their grave, and didn't stop."""
    c = lambda t, look, k: _shock(stand(4, look, turn=t, z=-0.04, **HUG(0.01 * t)), k)
    return [(0.0, None), (0.35, stand(7, (18, 0))), (0.6, still((6, 0), 0.6)), (0.74, c(4, (-8, 0), 1.2)), (0.84, c(-4, (6, 6), 1.2)), (0.94, c(4, (10, -6), 1.1)), (1.04, c(-3, (12, 4), 1)), (1.35, c(0, (10, 0), 0.4)), (1.65, stand(2, (2, -24), **HUG())), (2.2, stand(3, (6, 0)))]


# ---- What comes up beside them (they've been turned to it) -----------------------------------------------------------------------------------
def rise_savage():
    """Not over. Hands up, a step back, and another."""
    g = lambda y, look, lean=0, foot="L", loc=0.0: _shock(H(P(body(lean, 0, look, loc=(0, loc, -0.09)), legs(foot, 26, 28, 5)), **GUARD(0.34, 1.26 + y)), 0.7)
    return [(0.0, hurt_stand(None, (20, 0), 7)), (0.25, _shock(stand(-4, (18, 0), z=-0.05), 1)), (0.55, g(0.0, (14, 0), -7, "L", 0.12)), (0.85, g(0.06, (2, 0), -10, "R", 0.26)), (1.2, g(0.04, (-4, 0), -4, "L", 0.32)), (1.8, g(0.0, (-2, 0), 4, "L", 0.26))]


def rise_devastating():
    """It keeps on coming up. They go over backwards, and it's still coming up."""
    sat = lambda lean, look, R, L=None, y=0.42: H(P(body(lean, 0, look, loc=(0, y, -0.8)), FLOOR), R=R, L=L or ((0.3, -0.62, 0.07), (0.3, -0.8, 0), (0, -0.2, -1), (1, -0.3, 0.3)))
    back = ((-0.3, -0.62, 0.07), (-0.3, -0.8, 0), (0, -0.2, -1), (-1, -0.3, 0.3))
    shield = ((-0.02, 0.0, 1.0), (0.5, 0, 0.9), (0, 1, 0.3), (-1, 0.3, -0.2))
    fall = P(body(-16, 0, (10, 0), loc=(0, 0.26, -0.3)), {"thigh_L": ("r", (-64, -6, 0)), "shin_L": ("r", (62, 0, 0)), "foot_L": ("r", (8, 0, 0)), "thigh_R": ("r", (-52, 6, 0)), "shin_R": ("r", (66, 0, 0)), "foot_R": ("r", (4, 0, 0))}, arms((-0.8, -0.4, 0.1), (0.8, -0.4, 0.1), (-0.7, -0.4, -0.5), (0.7, -0.4, -0.5)))
    return [(0.0, hurt_stand(None, (20, 0), 7)), (0.25, _shock(stand(-6, (16, 0), z=-0.05), 1.1)), (0.5, _shock(P(BACK(0.14, -10, (4, 0)), WIDE(-0.1)), 1)), (0.75, _shock(fall, 1)), (0.95, sat(-14, (0, 0), back)), (1.3, _shock(sat(-22, (-24, 0), back), 1)), (1.65, _shock(sat(-20, (-20, 0), shield), 1)), (2.05, _shock(sat(-24, (-14, 6), shield, y=0.46), 1)), (2.5, rising(0.2, (-14, 0))), (2.9, _shock(stand(4, (-10, 0), 0.14, z=-0.08, **GUARD(0.34, 1.24)), 0.7))]


# `hurt`: it lands. Lengths leave the last pose standing: the scene ends on it.
CLIPS = {
    "Omen_Thrown": (1.2, {"creak": 0.38, "short": 0.6}, omen_thrown),
    "Blow_Thrown": (2.4, {"hurt": 0.1, "fly": 0.3, "land": 0.6, "up": 1.5, "short": 1.7}, blow_thrown),
    "Omen_Dragged": (1.15, {"creak": 0.4, "short": 0.6}, omen_dragged),
    "Blow_Dragged": (2.7, {"hurt": 0.08, "land": 0.26, "drag": 0.34, "free": 1.24, "up": 1.8, "short": 1.9}, blow_dragged),
    "Omen_Shoved": (1.05, {"creak": 0.36, "short": 0.55}, omen_shoved),
    "Blow_Shoved": (2.2, {"hurt": 0.08, "shove": 0.1, "land": 0.8, "up": 1.5, "short": 1.6}, blow_shoved),
    "Omen_Whisper": (1.5, {"creak": 0.4, "again": 0.95, "short": 0.75}, omen_whisper),
    "Blow_Whisper": (2.7, {"hurt": 0.12, "free": 1.5, "short": 1.8}, blow_whisper),
    "Omen_Puppet": (1.35, {"creak": 0.4, "short": 0.7}, omen_puppet),
    "Blow_Puppet": (2.7, {"hurt": 0.12, "free": 1.28, "short": 1.8}, blow_puppet),
    "Omen_Vertigo": (1.3, {"creak": 0.3, "short": 0.65}, omen_vertigo),
    "Blow_Vertigo": (2.8, {"hurt": 0.12, "land": 0.8, "free": 1.5, "short": 1.9}, blow_vertigo),
    "Omen_Through": (1.4, {"creak": 0.4, "breath": 0.7, "short": 0.7}, omen_through),
    "Blow_Through": (2.7, {"hurt": 0.12, "free": 0.66, "land": 1.0, "short": 1.8}, blow_through),
    "Omen_Lifted": (1.3, {"creak": 0.5, "short": 0.65}, omen_lifted),
    "Blow_Lifted": (2.8, {"lift": 0.04, "hurt": 0.42, "free": 1.14, "drop": 1.14, "land": 1.34, "short": 1.9}, blow_lifted),
    "Omen_Weighed": (1.3, {"creak": 0.45, "short": 0.65}, omen_weighed),
    "Blow_Weighed": (2.8, {"hurt": 0.14, "land": 0.4, "free": 1.34, "short": 1.9}, blow_weighed),
    "Ward_P": (1.8, {"hurt": 0.16, "free": 0.76, "short": 1.3}, ward_p),
    "Ward_M": (1.8, {"hurt": 0.14, "free": 1.05, "short": 1.3}, ward_m),
    "Ward_S": (1.8, {"hurt": 0.14, "free": 1.0, "short": 1.3}, ward_s),
    "Feeble_P": (2.2, {"creak": 0.4, "hurt": 0.7, "free": 1.0, "short": 1.5}, feeble_p),
    "Feeble_M": (2.2, {"creak": 0.45, "hurt": 0.76, "free": 1.3, "short": 1.5}, feeble_m),
    "Feeble_S": (2.2, {"creak": 0.4, "hurt": 0.7, "free": 1.2, "short": 1.5}, feeble_s),
    "Rise_Savage": (1.8, {"rise": 0.12, "short": 1.4}, rise_savage),
    "Rise_Devastating": (2.9, {"rise": 0.12, "land": 0.95, "short": 2.2}, rise_devastating),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_8.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
