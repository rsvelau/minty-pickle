"""Midnight Shift: ability clips for the roster's newer monsters (see sculpt_small.py and the modules after it).

A gesture is (seconds, hit time, [(time | "H", pose)]); `pack` turns {clip: gesture} into the (one_shots, hits,
lengths) that make_monster_anims' families take. Poses are make_beast_anims' (degrees add, `_arms` aims).
Rotations: +X leans or swings back-to-front (a trunk bows, a limb goes back), +Y tips towards the figure's right."""

import make_beast_anims as MB
import make_hound_anims as MH
import make_test_anims as T

_p, _sym, _arms = MB._p, MB._sym, T._arms

LOOPS = {"Idle": 3.0, "Walk": 1.1, "Run": 0.7}


def pack(clips, **loops):
    """({clip: gesture}, Idle=…, Walk=…, Run=…) -> one_shots, hits, lengths."""
    one, hits, ln = {}, {}, dict(LOOPS, **loops)
    for n, (L, hit, keys) in clips.items():
        one[n] = (L, keys)
        ln[n] = L
        if hit is not None:
            hits[n] = hit
    return one, hits, ln


def g(L, hit, *keys):
    """A gesture that starts and ends in the standing pose."""
    return (L, hit, [(0.0, None), *keys, (L, None)])


HIT = (0.417, None, T.HIT[1])
DEATH = (1.25, None, T.DEATH[1])


def crouch(d=1.0, spread=0.0):
    return dict(thigh_L=(-34 * d, -spread, 0), thigh_R=(-34 * d, spread, 0), shin_L=(58 * d, spread * 0.6, 0), shin_R=(58 * d, -spread * 0.6, 0),
                foot_L=(-24 * d, 0, 0), foot_R=(-24 * d, 0, 0))


def step(d=1.0, side="R"):
    o = "L" if side == "R" else "R"
    return {f"thigh_{side}": (-30 * d, 0, 0), f"shin_{side}": (22 * d, 0, 0), f"thigh_{o}": (14 * d, 0, 0), f"shin_{o}": (6 * d, 0, 0)}


# ---- on two legs, or floating: the arms and trunk ---------------------------------------------------------------

def claw(side="R", L=0.75, reach=1.0, lean=1.0, extra=None):
    """A raking swipe across the body."""
    x = -1 if side == "R" else 1
    U, Fo = f"upperarm_{side}", f"forearm_{side}"
    e = extra or {}
    return g(L, L * 0.4,
             (L * 0.24, _p({U: ("a", (x * 0.6, 0.35, 0.7)), Fo: ("a", (x * 0.2, 0.0, 1))}, chest=(-6, 0, x * 24), spine=(-4, 0, x * 8), head=(0, 0, -x * 18), hips_loc=(0, 0.05, 0), **e)),
             ("H", _p({U: ("a", (-x * 0.05, -1, -0.1)), Fo: ("a", (-x * 0.5, -0.8, -0.35))}, chest=(12 * lean, 0, -x * 24), spine=(12 * lean, 0, -x * 8), head=(-10, 0, x * 14), jaw=(16, 0, 0), hips_loc=(0, -0.12 * reach, -0.05), **step(reach, side), **e)),
             (L * 0.6, _p({U: ("a", (-x * 0.45, -0.6, -0.7)), Fo: ("a", (-x * 0.75, -0.3, -0.6))}, chest=(14 * lean, 0, -x * 32), spine=(12 * lean, 0, -x * 12), hips_loc=(0, -0.12 * reach, -0.06), **step(reach, side), **e)))


def claws(L=0.9, wide=0.55, reach=1.0):
    """Both hands thrown up and brought down together."""
    return g(L, L * 0.42,
             (L * 0.26, _p(_arms((-wide, 0.05, 0.95), (-0.25, -0.35, 1), (wide, 0.05, 0.95), (0.25, -0.35, 1)), spine=(-10, 0, 0), chest=(-8, 0, 0), head=(-10, 0, 0), jaw=(20, 0, 0), hips_loc=(0, 0.06, 0.03))),
             ("H", _p(_arms((-0.3, -1, -0.05), (-0.05, -1, -0.3), (0.3, -1, -0.05), (0.05, -1, -0.3)), spine=(18, 0, 0), chest=(12, 0, 0), head=(-14, 0, 0), jaw=(26, 0, 0), hips_loc=(0, -0.16 * reach, -0.06), **step(reach))),
             (L * 0.62, _p(_arms((-0.2, -0.8, -0.6), (0.15, -0.8, -0.6), (0.2, -0.8, -0.6), (-0.15, -0.8, -0.6)), spine=(20, 0, 0), chest=(12, 0, 0), hips_loc=(0, -0.16 * reach, -0.08), **step(reach))))


def grab(L=1.0, low=0.0, pull=1.0, twist=0.0, reach=1.0):
    """Arms flung wide, clapped shut round the prey, then dragged in and down."""
    z = -0.15 - low
    return g(L, L * 0.4,
             (L * 0.24, _p(_arms((-1, -0.25, 0.05), (-0.75, -0.75, 0.15), (1, -0.25, 0.05), (0.75, -0.75, 0.15)), spine=(4, 0, 0), chest=(-4, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.06, -0.06), **crouch(0.6))),
             ("H", _p(_arms((-0.45, -1, z), (0.35, -1, z), (0.45, -1, z), (-0.35, -1, z)), spine=(16, 0, 0), chest=(12, 0, 0), head=(-14, 0, 0), jaw=(22, 0, 0), hips_loc=(0, -0.2 * reach, -0.08 - low * 0.2), **step(reach))),
             (L * 0.68, _p(_arms((-0.6, -0.4, -0.75), (0.5, -0.95, 0.0), (0.6, -0.4, -0.75), (-0.5, -0.95, 0.0)), spine=(12, 0, 22 * twist), chest=(8, 0, 26 * twist), head=(10, 0, 8 * twist), jaw=(6, 0, 0), hips_loc=(0, 0.02 * pull, -0.16 - low * 0.3), **crouch(0.9))))


def back_off(L=0.9, d=1.0, turn=1.0):
    """Cringing back out of the light, an arm before the face, a last look over the shoulder."""
    return g(L, L * 0.5,
             (L * 0.25, _p(_arms((-0.35, -0.75, -0.1), (0.5, -0.5, 0.7), (0.5, -0.4, -0.8), (0.1, -0.9, -0.3)), spine=(14, 0, 0), chest=(8, 0, -14 * turn), head=(8, 0, 10), hips_loc=(0, 0.1 * d, -0.1 * d), **crouch(0.7 * d))),
             ("H", _p(_arms((-0.3, -0.7, -0.2), (0.55, -0.45, 0.7), (0.55, 0.3, -0.8), (0.4, -0.4, -0.8)), spine=(22, 0, 14 * turn), chest=(12, 0, 24 * turn), head=(4, 0, -34 * turn), hips_loc=(0, 0.22 * d, -0.16 * d), **crouch(d))),
             (L * 0.75, _p(_arms((-0.35, -0.6, -0.4), (0.4, -0.6, 0.5), (0.5, 0.2, -0.85), (0.35, -0.4, -0.85)), spine=(18, 0, 10 * turn), chest=(10, 0, 16 * turn), head=(0, 0, -20 * turn), hips_loc=(0, 0.18 * d, -0.12 * d), **crouch(0.8 * d))))


def beckon(L=1.25, side="R", sweet=1.0):
    """An arm held out, the hand curling: come here."""
    x = -1 if side == "R" else 1
    U, Fo, Ha = f"upperarm_{side}", f"forearm_{side}", f"hand_{side}"
    out = {U: ("a", (x * 0.25, -1, -0.12)), Fo: ("a", (0, -1, 0.12))}
    inn = {U: ("a", (x * 0.35, -0.8, -0.35)), Fo: ("a", (-x * 0.15, -0.7, 0.75))}
    b = dict(spine=(6, 0, 0), chest=(4, 0, -x * 10))
    return g(L, L * 0.4,
             (L * 0.2, _p(out, head=(0, x * 8 * sweet, 0), **{Ha: (-25, 0, 0)}, **b)),
             ("H", _p(inn, head=(4, x * 14 * sweet, 0), jaw=(8, 0, 0), **{Ha: (40, 0, 0)}, **b)),
             (L * 0.58, _p(out, head=(0, x * 12 * sweet, 0), **{Ha: (-20, 0, 0)}, **b)),
             (L * 0.78, _p(inn, head=(4, x * 16 * sweet, 0), jaw=(10, 0, 0), **{Ha: (40, 0, 0)}, **b)))


def call(L=1.25, arms=0.8, back=1.0, jaw=34):
    """The head thrown back, the arms spreading, a long cry; it ends bent forward, screaming."""
    a = _arms((-arms, 0.05, -0.35), (-0.7, -0.2, 0.3), (arms, 0.05, -0.35), (0.7, -0.2, 0.3))
    return g(L, L * 0.42,
             (L * 0.2, _p(_arms((-0.3, -0.5, -0.8), (0.4, -0.7, 0.3), (0.3, -0.5, -0.8), (-0.4, -0.7, 0.3)), spine=(12 * back, 0, 0), chest=(8 * back, 0, 0), head=(12, 0, 0), jaw=(4, 0, 0), hips_loc=(0, 0.03, -0.04))),
             ("H", _p(a, spine=(-12 * back, 0, 0), chest=(-12 * back, 0, 0), neck=(-14 * back, 0, 0), head=(-20 * back, 0, 0), jaw=(jaw, 0, 0), hips_loc=(0, 0.02, 0.04))),
             (L * 0.72, _p(a, spine=(-10 * back, 0, 4), chest=(-10 * back, 0, -4), neck=(-10 * back, 0, 0), head=(-14 * back, 0, 8), jaw=(jaw * 0.85, 0, 0), hips_loc=(0, 0.02, 0.03))))


def breathe(L=1.1, jaw=36):
    """It fills its chest, then leans out over its prey and breathes."""
    return g(L, L * 0.45,
             (L * 0.28, _p(_arms((-0.6, 0.35, -0.8), (-0.4, -0.2, -0.9), (0.6, 0.35, -0.8), (0.4, -0.2, -0.9)), spine=(-10, 0, 0), chest=(-14, 0, 0), neck=(-8, 0, 0), head=(-12, 0, 0), jaw=(4, 0, 0), hips_loc=(0, 0.06, 0.02))),
             ("H", _p(_arms((-0.6, 0.2, -0.75), (-0.35, -0.5, -0.8), (0.6, 0.2, -0.75), (0.35, -0.5, -0.8)), spine=(22, 0, 0), chest=(16, 0, 0), neck=(4, 0, 0), head=(-18, 0, 0), jaw=(jaw, 0, 0), hips_loc=(0, -0.14, -0.04))),
             (L * 0.72, _p(_arms((-0.6, 0.2, -0.75), (-0.35, -0.5, -0.8), (0.6, 0.2, -0.75), (0.35, -0.5, -0.8)), spine=(20, 0, 10), chest=(14, 0, 12), neck=(4, 0, 0), head=(-16, 0, 14), jaw=(jaw * 0.85, 0, 0), hips_loc=(0, -0.13, -0.05))))


def bite(L=0.8, lunge=1.0, jaw=40):
    """Hands seize, the jaws come down and worry."""
    a = _arms((-0.45, -0.9, -0.2), (0.15, -1, 0.05), (0.45, -0.9, -0.2), (-0.15, -1, 0.05))
    return g(L, L * 0.4,
             (L * 0.24, _p(_arms((-0.7, -0.2, -0.4), (-0.4, -0.7, 0.3), (0.7, -0.2, -0.4), (0.4, -0.7, 0.3)), spine=(-6, 0, 0), chest=(-6, 0, 0), head=(-18, 0, 0), jaw=(jaw, 0, 0), hips_loc=(0, 0.07, -0.05), **crouch(0.4))),
             ("H", _p(a, spine=(24, 0, 0), chest=(14, 0, 0), neck=(8, 0, 0), head=(6, 0, 0), jaw=(2, 0, 0), hips_loc=(0, -0.22 * lunge, -0.06), **step(lunge))),
             (L * 0.55, _p(a, spine=(22, 0, 6), chest=(14, 0, 8), neck=(6, 0, 8), head=(4, 0, 18), jaw=(10, 0, 0), hips_loc=(0, -0.2 * lunge, -0.07), **step(lunge))),
             (L * 0.7, _p(a, spine=(22, 0, -6), chest=(14, 0, -8), neck=(6, 0, -8), head=(4, 0, -18), jaw=(2, 0, 0), hips_loc=(0, -0.18 * lunge, -0.07), **step(lunge))))


def pounce(L=0.9, h=0.25, far=0.3):
    """A crouch, a leap with the arms out ahead, a landing bent low."""
    return g(L, L * 0.45,
             (L * 0.25, _p(_arms((-0.45, 0.6, -0.7), (-0.2, 0.0, -1), (0.45, 0.6, -0.7), (0.2, 0.0, -1)), spine=(24, 0, 0), chest=(10, 0, 0), head=(-24, 0, 0), jaw=(8, 0, 0), hips_loc=(0, 0.08, -0.22), **crouch(1.3))),
             ("H", _p(_arms((-0.3, -1, 0.2), (0, -1, 0.0), (0.3, -1, 0.2), (0, -1, 0.0)), spine=(18, 0, 0), chest=(10, 0, 0), head=(-20, 0, 0), jaw=(34, 0, 0), thigh_L=(-52, 0, 0), thigh_R=(-30, 0, 0), shin_L=(60, 0, 0), shin_R=(74, 0, 0), hips_loc=(0, -far, h))),
             (L * 0.68, _p(_arms((-0.3, -0.8, -0.6), (0, -0.6, -0.8), (0.3, -0.8, -0.6), (0, -0.6, -0.8)), spine=(28, 0, 0), chest=(12, 0, 0), head=(-20, 0, 0), jaw=(10, 0, 0), hips_loc=(0, -far * 0.8, -0.2), **crouch(1.25))))


def slam(L=1.1, low=0.12):
    """Both fists up over the head and down on the ground in front."""
    return g(L, L * 0.46,
             (L * 0.3, _p(_arms((-0.35, 0.25, 1), (0.15, 0.2, 1), (0.35, 0.25, 1), (-0.15, 0.2, 1)), spine=(-14, 0, 0), chest=(-12, 0, 0), head=(-8, 0, 0), hips_loc=(0, 0.06, 0.04))),
             ("H", _p(_arms((-0.25, -0.85, -0.6), (0.1, -0.6, -0.9), (0.25, -0.85, -0.6), (-0.1, -0.6, -0.9)), spine=(34, 0, 0), chest=(22, 0, 0), head=(-20, 0, 0), jaw=(20, 0, 0), hips_loc=(0, -0.1, -low), **crouch(0.8))),
             (L * 0.66, _p(_arms((-0.25, -0.8, -0.7), (0.1, -0.5, -0.95), (0.25, -0.8, -0.7), (-0.1, -0.5, -0.95)), spine=(32, 0, 0), chest=(22, 0, 0), head=(-14, 0, 0), hips_loc=(0, -0.1, -low - 0.02), **crouch(0.85))))


# ---- on four legs ---------------------------------------------------------------------------------------------------

HOUND_HIT = (0.417, None, MH.HIT[1])
_C = MH._CROUCH


def hound_death(z=-0.52, roll=88):
    return (1.25, None, [(0.0, None), (0.25, _p(neck=(-20, 0, 0), head=(-14, 0, 0), jaw=(30, 0, 0), hips_loc=(0, 0.05, 0))),
                         (0.6, _p(neck=(20, 0, 20), head=(10, 0, 20), hips=(0, roll * 0.34, 0), hips_loc=(0, 0, z * 0.48), **_C)),
                         (1.0, _p(neck=(10, 0, 26), head=(0, 0, 20), hips=(0, roll * 0.93, 0), jaw=(18, 0, 0), upperarm_L=(0, 0, -20), upperarm_R=(0, 0, 20), hips_loc=(0, 0, z * 0.96))),
                         (1.25, _p(neck=(10, 0, 26), head=(0, 0, 20), hips=(0, roll, 0), jaw=(16, 0, 0), upperarm_L=(0, 0, -20), upperarm_R=(0, 0, 20), hips_loc=(0, 0, z)))])


# ---- floating: robes that lag behind ----------------------------------------------------------------------------------

def flow(clips, lag=70, flare=6):
    """The hem trails each move: skirts swing back as the body goes forward, and out as it drops."""
    out = {}
    for n, (L, hit, keys) in clips.items():
        ks = []
        for i, (t, p) in enumerate(keys):
            if p is not None:
                _, y, z = p.get("hips_loc", (0, 0, 0))
                p = dict(p)
                for c in (1, 2, 3, 4):
                    fr, sd = (-1 if c < 3 else 1), (1 if c in (2, 3) else -1)
                    for j in (1, 2, 3):
                        sp = max(0.0, -z) * 26 * (1.2 if j == 1 else 0.6)
                        p.setdefault(f"skirt_{c}_{j}", ("r", (max(-26, min(34, -y * lag * (0.5 + 0.3 * j))) + fr * (sp + flare * (i % 2)), -sd * (sp + flare * (i % 2)), 0)))
            ks.append((t, p))
        out[n] = (L, hit, ks)
    return out


FALL = (1.25, None, [                        # it folds up into its own hem
    (0.0, None),
    (0.25, _p(_arms((-0.8, -0.2, 0.3), (-0.6, -0.4, 0.8), (0.8, -0.2, 0.3), (0.6, -0.4, 0.8)), spine=(-12, 0, 0), chest=(-12, 0, 0), head=(-20, 0, 0), jaw=(34, 0, 0), hips_loc=(0, 0.04, 0.04))),
    (0.65, _p(_arms((-0.5, -0.5, -0.7), (-0.3, -0.8, -0.5), (0.5, -0.5, -0.7), (0.3, -0.8, -0.5)), spine=(16, 0, 6), chest=(12, 0, 0), head=(14, 0, 10), jaw=(16, 0, 0), hips_loc=(0, 0, -0.32))),
    (1.0, _p(_arms((-0.6, -0.8, -0.35), (-0.4, -0.9, -0.4), (0.6, -0.8, -0.35), (0.4, -0.9, -0.4)), hips=(20, 0, 0), spine=(34, 0, 8), chest=(24, 0, 0), neck=(14, 0, 0), head=(24, 0, 16), jaw=(10, 0, 0), hips_loc=(0, -0.02, -0.52))),
    (1.25, _p(_arms((-0.6, -0.85, -0.3), (-0.4, -0.95, -0.3), (0.6, -0.85, -0.3), (0.4, -0.95, -0.3)), hips=(24, 0, 0), spine=(38, 0, 8), chest=(26, 0, 0), neck=(16, 0, 0), head=(26, 0, 18), jaw=(8, 0, 0), hips_loc=(0, -0.02, -0.54)))])


def fade(L=1.1, turn=1.0):
    """The arms fold over the breast, the body turns aside and shrinks back into the dark."""
    a = _arms((-0.25, -0.6, -0.75), (0.75, -0.55, 0.35), (0.25, -0.6, -0.75), (-0.75, -0.55, 0.35))
    return g(L, L * 0.5,
             (L * 0.26, _p(a, spine=(12, 0, 10 * turn), chest=(10, 0, 14 * turn), head=(14, 0, -10 * turn), hips_loc=(0, 0.12, -0.04))),
             ("H", _p(a, hips=(0, 0, 24 * turn), spine=(24, 0, 16 * turn), chest=(18, 0, 18 * turn), neck=(10, 0, 0), head=(16, 0, -34 * turn), hips_loc=(0, 0.3, -0.24))),
             (L * 0.76, _p(a, hips=(0, 0, 12 * turn), spine=(18, 0, 10 * turn), chest=(14, 0, 10 * turn), head=(12, 0, -16 * turn), hips_loc=(0, 0.24, -0.14))))


def rush(L=0.9, far=0.4, jaw=40):
    """Dead still, then across the gap in a blink, hands first."""
    return g(L, L * 0.44,
             (L * 0.3, _p(_arms((-0.2, 0.2, -1), (-0.1, 0.0, -1), (0.2, 0.2, -1), (0.1, 0.0, -1)), spine=(-4, 0, 0), chest=(-4, 0, 0), head=(8, 14, 0), hips_loc=(0, 0.1, 0.0))),
             ("H", _p(_arms((-0.25, -1, 0.1), (0.0, -1, 0.05), (0.25, -1, 0.1), (0.0, -1, 0.05)), hips=(14, 0, 0), spine=(18, 0, 0), chest=(12, 0, 0), neck=(-10, 0, 0), head=(-20, 0, 0), jaw=(jaw, 0, 0), hips_loc=(0, -far, 0.02))),
             (L * 0.64, _p(_arms((-0.35, -0.9, -0.2), (0.2, -0.95, 0.1), (0.35, -0.9, -0.2), (-0.2, -0.95, 0.1)), hips=(10, 0, 0), spine=(18, 0, 6), chest=(12, 0, 8), head=(-14, 0, 12), jaw=(jaw * 0.6, 0, 0), hips_loc=(0, -far * 0.85, -0.02))))
