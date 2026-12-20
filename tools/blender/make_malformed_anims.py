"""Midnight Shift: clips for the Malformed Werewolf (make_malformed_werewolf.py), Blender 5.3.

docs/BLENDER_ASSETS.md P1-A. The same pose solver and keying loop as make_beast_anims.py (deform bones only,
every frame, loops closed, Walk/Run in place, blows landing on their `events` hit time), posed for a lopsided
body: the withered right arm stays tucked to the chest in every clip, the swollen left arm does the work, and
the right leg is a short, human one.

  Idle             hunched, breathing hard, the withered arm twitching, the head jerking (3 s)
  Walk             a limp: a long step on the good left leg, a short hop on the right (the hips drop onto it)
  Run              a lopsided, three-legged lope: it drops onto the big left arm once a cycle
  Hit              a flinch: the body jerks away, the good arm comes up (0.4 s; Dylan's shot)
  Death            folds onto its right side, the big arm sprawled; ends lying flat in its footprint
  Attack_Close     the sucker punch: a wind-up of the swollen left arm and a backhand swipe, hit at 0.35 s
  Leap             crouch, spring up and forward, arms out, land in a crouch (1.0 s, in place; the game moves
                   it along the arc): the jump out of the Bar's window
  Vicious_Pursuit  a lunge forward with both arms, the good one leading
  Terrifying_Howl  rears up as far as the crooked spine lets it, head back, a broken, wavering howl
  Lick_Wounds      hunches over the withered arm and licks it

`stride` / `stride_run`: how far the planted left paw travels in its stance, over the share of the cycle it's
planted for (the gaits are uneven, so the Werewolf's "range x 2" would be wrong).

  import make_malformed_anims; make_malformed_anims.animate(bpy.data.objects["rig"])
"""

import math

import bpy

import make_beast_anims as BA
import make_test_anims as T

FPS = 24
TAU = 2 * math.pi
_p = T._p

LENGTHS = {"Idle": 3.0, "Walk": 1.25, "Run": 0.75, "Hit": 0.4, "Death": 1.33, "Attack_Close": 0.8,
           "Leap": 1.0, "Vicious_Pursuit": 0.9, "Terrifying_Howl": 1.75, "Lick_Wounds": 1.5}
HITS = {"Attack_Close": 0.35, "Vicious_Pursuit": 0.36, "Terrifying_Howl": 0.6, "Lick_Wounds": 0.5}
WALK_STANCE_L = 0.62          # the share of the Walk cycle the good leg is planted for
RUN_STANCE = 0.36             # each leg's (and the arm's) share of the Run cycle
DEATH_Z = -0.72               # the hips drop to lie on the side (before the rig's hip scale)

TUCK = {"upperarm_R": ("a", (-0.3, -0.5, -0.8)), "forearm_R": ("a", (0.8, -0.45, 0.4)),
        "hand_R": ("r", (-35, 0, 15))}


def _a(name, d):
    return {name: ("a", d)}


def base():
    """Hunched, twisted towards the hump, the withered arm tucked, the big arm hanging heavy."""
    p = {
        "spine": ("r", (4, 0, 3)), "chest": ("r", (5, -4, 5)), "neck": ("r", (-6, 0, -4)),
        "head": ("r", (-6, 0, -6)), "jaw": ("r", (6, 0, 0)),
        "upperarm_L": ("a", (0.32, -0.28, -1)), "forearm_L": ("a", (0.12, -0.42, -1)),
        "hand_L": ("r", (-10, 0, 0)), "tail_1": ("r", (-6, 0, 0)),
        "thigh_R": ("r", (-4, 0, 0)), "shin_R": ("r", (8, 0, 0)), "foot_R": ("r", (-4, 0, 0)),
    }
    p.update(TUCK)
    return p


def _pulse(t, T_, t0, w):
    """A sharp bump at t0 (wrapped, so loops close)."""
    d = min(abs(t - t0), T_ - abs(t - t0))
    return math.exp(-(d / w) ** 2)


def idle(t, Tl):
    p = base()
    b = math.sin(TAU * 4 * t / Tl)                       # four hard breaths
    s = math.sin(TAU * t / Tl)
    tw = _pulse(t, Tl, 0.7, 0.05) - 0.7 * _pulse(t, Tl, 0.82, 0.04) + _pulse(t, Tl, 2.1, 0.05)
    jerk = _pulse(t, Tl, 1.35, 0.06) - _pulse(t, Tl, 2.5, 0.07)
    p["hips_loc"] = (0.01 * s, 0, -0.015 * (1 + b) / 2)
    p["spine"] = ("r", (4 + 2 * b, 0, 3 + 2 * s))
    p["chest"] = ("r", (5 + 4 * b, -4, 5 - 3 * s))
    p["shoulder_L"] = ("r", (0, -3 * b, 0))
    p["shoulder_R"] = ("r", (0, 4 * b + 10 * tw, 0))
    p["neck"] = ("r", (-6 - 3 * b, 0, -4 + 18 * jerk))
    p["head"] = ("r", (-6 + 4 * math.sin(TAU * 5 * t / Tl) - 14 * abs(jerk), 0, -6 + 22 * jerk))
    p["jaw"] = ("r", (8 + 9 * max(0.0, b), 0, 0))       # panting
    p["upperarm_R"] = ("a", (-0.3 + 0.25 * tw, -0.5 - 0.2 * tw, -0.8 + 0.3 * tw))
    p["forearm_R"] = ("a", (0.8 - 0.5 * tw, -0.45 - 0.3 * tw, 0.4))
    p["hand_R"] = ("r", (-35 + 30 * tw, 0, 15))
    p["upperarm_L"] = ("a", (0.32, -0.28 + 0.06 * s, -1))
    p["hand_L"] = ("r", (-10 - 12 * max(0.0, math.sin(TAU * 2 * t / Tl + 0.5)), 0, 0))   # claws flexing
    p["tail_1"] = ("r", (-6, 0, 8 * math.sin(TAU * 2 * t / Tl)))
    p["thigh_L"] = ("r", (0, -2 * s, 0))
    return p


def _leg(u, s):
    """A leg's own phase u (0 = its stance begins) with stance share s -> (thigh -1..1 forward to back,
    swing 0..1)."""
    if u < s:
        return -math.cos(math.pi * u / s), 0.0
    v = (u - s) / (1 - s)
    return math.cos(math.pi * v), math.sin(math.pi * v)


def _paw_leg(p, side, th, sw, A, knee, fold):
    """The good, digitigrade leg (make_beast_anims's gait)."""
    th *= A
    sh = knee * sw ** 1.2 + 6
    ft = -(th + sh) * 0.75 + fold * sw
    p[f"thigh_{side}"] = ("r", (th, 0, 0))
    p[f"shin_{side}"] = ("r", (sh, 0, 0))
    p[f"foot_{side}"] = ("r", (ft, 0, 0))
    p[f"toe_{side}"] = ("r", (-(th + sh + ft) * (1 - sw) + 18 * sw, 0, 0))


def _human_leg(p, side, th, sw, A, knee):
    """The short human leg: a flat foot, the knee barely lifting (it drags)."""
    th = th * A - 4
    sh = knee * sw ** 1.5 + 8
    ft = -(th + sh) * 0.9 - 6 * sw
    p[f"thigh_{side}"] = ("r", (th, 0, 0))
    p[f"shin_{side}"] = ("r", (sh, 0, 0))
    p[f"foot_{side}"] = ("r", (ft, 0, 0))
    p[f"toe_{side}"] = ("r", (10 * sw, 0, 0))


def walk(t, Tl):
    ph = t / Tl
    sL = WALK_STANCE_L
    p = base()
    thL, swL = _leg(ph, sL)
    uR = (ph - sL) % 1.0
    thR, swR = _leg(uR, 1 - sL)
    _paw_leg(p, "L", thL, swL, 28, 50, 22)
    _human_leg(p, "R", thR, swR, 28 * (1 - sL) / sL, 30)
    onR = math.sin(math.pi * uR / (1 - sL)) if uR < 1 - sL else 0.0      # weight on the bad leg
    onL = math.sin(math.pi * ph / sL) if ph < sL else 0.0
    p["hips_loc"] = (-0.035 * onR, 0, -0.055 * onR + 0.012 * onL)
    p["hips"] = ("r", (0, -7 * onR + 2 * onL, 6 * thL))
    p["spine"] = ("r", (5 + 3 * onR, 4 * onR, 3 - 4 * thL))
    p["chest"] = ("r", (5 + 4 * onR, -4 + 5 * onR, 5 - 6 * thL))
    p["neck"] = ("r", (-6 - 6 * onR, 0, -4))
    p["head"] = ("r", (-6 + 8 * onR, -6 * onR, -6))
    p["jaw"] = ("r", (8 + 8 * onR, 0, 0))
    # The big arm swings heavy, forward with the right leg.
    c = math.cos(TAU * (ph - sL))
    p["upperarm_L"] = ("a", (0.32, -0.28 - 0.32 * c, -1))
    p["forearm_L"] = ("a", (0.12, -0.42 - 0.45 * max(0.0, c), -1))
    p["upperarm_R"] = ("a", (-0.3, -0.5, -0.8 + 0.15 * onR))
    for i, n in enumerate(("tail_1", "tail_2")):
        p[n] = ("r", (-6 if i == 0 else 0, 0, 10 * math.sin(TAU * ph - i * 0.9)))
    return p


def run(t, Tl):
    """Three beats a cycle: the big left arm plants, then the good left leg, then the short right leg."""
    ph = t / Tl
    s = RUN_STANCE
    p = base()
    uA = ph
    uL = (ph - 0.3) % 1.0
    uR = (ph - 0.62) % 1.0
    thA, swA = _leg(uA, s)
    thL, swL = _leg(uL, s)
    thR, swR = _leg(uR, s)
    _paw_leg(p, "L", thL, swL, 42, 82, 30)
    _human_leg(p, "R", thR, swR, 28, 60)
    onA = math.sin(math.pi * uA / s) if uA < s else 0.0
    onR = math.sin(math.pi * uR / s) if uR < s else 0.0
    up = math.sin(math.pi * swL) * 0.5 + math.sin(math.pi * swR) * 0.3
    p["hips_loc"] = (-0.03 * onR, 0, 0.04 * up - 0.05 * onA - 0.04 * onR)
    p["hips"] = ("r", (6 + 6 * onA, -6 * onR, 8 * thL))
    p["spine"] = ("r", (14 + 6 * onA, 3, 3 - 5 * thL))
    p["chest"] = ("r", (12 + 8 * onA, -6 - 6 * onA, 8 - 6 * thL))
    p["neck"] = ("r", (-16 - 6 * onA, 0, -4))
    p["head"] = ("r", (-14 - 6 * onA, 0, -6))
    p["jaw"] = ("r", (12 + 10 * onA, 0, 0))
    # The arm as a third leg: forward and down to plant, swept back under the body, then forward again.
    a = math.radians(-45 * thA)                          # +45° forward at the plant, -45° back at lift-off
    if swA:
        a = math.radians(-45 * thA + 25 * swA)
    p["upperarm_L"] = ("a", (0.35, -math.sin(a), -math.cos(a)))
    p["forearm_L"] = ("a", (0.15, -math.sin(a) - 0.15 - 0.5 * swA, -math.cos(a) + 0.4 * swA))
    p["hand_L"] = ("r", (-10 + 40 * (1 - swA) * onA, 0, 0))
    p["upperarm_R"] = ("a", (-0.25, -0.65, -0.7))
    for i, n in enumerate(("tail_1", "tail_2")):
        p[n] = ("r", (10 if i == 0 else 4, 0, 14 * math.sin(TAU * ph - i * 0.9)))
    return p


HIT = (0.4, [
    (0.0, None),
    (0.07, _p(_a("upperarm_L", (0.55, -0.6, 0.1)), _a("forearm_L", (-0.2, -0.6, 0.75)),
              spine=(-10, 8, -8), chest=(-14, 10, -10), neck=(-10, 0, 10), head=(-20, 12, 18), jaw=(26, 0, 0),
              hips_loc=(0.05, 0.1, -0.03))),
    (0.18, _p(_a("upperarm_L", (0.5, -0.5, -0.3)), _a("forearm_L", (0.0, -0.6, 0.5)),
              spine=(-4, 4, -2), chest=(-6, 4, 0), head=(-10, 6, 6), jaw=(16, 0, 0), hips_loc=(0.03, 0.05, -0.01))),
    (0.4, None),
])

# The sucker punch: the big arm wound across the body to the right, then a backhand out to its left.
BACKHAND = (0.8, [
    (0.0, None),
    (0.22, _p(_a("upperarm_L", (-0.55, -0.55, -0.45)), _a("forearm_L", (-0.85, -0.2, -0.3)),
              spine=(-2, 0, -12), chest=(-4, 6, -30), neck=(0, 0, 10), head=(-4, 0, 16), jaw=(10, 0, 0),
              thigh_L=(-8, 0, 0), hips_loc=(0.04, 0.05, -0.03))),
    ("H", _p(_a("upperarm_L", (0.75, -0.65, 0.05)), _a("forearm_L", (0.85, -0.45, 0.05)),
             spine=(8, 0, 14), chest=(10, -8, 34), neck=(-8, 0, -10), head=(-10, 0, -14), jaw=(26, 0, 0),
             thigh_L=(-22, 0, 0), shin_L=(12, 0, 0), hips_loc=(-0.02, -0.12, -0.06))),
    (0.48, _p(_a("upperarm_L", (0.85, 0.1, -0.35)), _a("forearm_L", (0.7, 0.4, -0.45)),
              spine=(10, 0, 18), chest=(12, -10, 42), neck=(-6, 0, -12), jaw=(14, 0, 0),
              thigh_L=(-20, 0, 0), shin_L=(10, 0, 0), hips_loc=(-0.03, -0.12, -0.07))),
    (0.8, None),
])

_CROUCH = dict(thigh_L=(-26, 0, 0), shin_L=(40, 0, 0), foot_L=(-16, 0, 0),
               thigh_R=(-34, 0, 0), shin_R=(56, 0, 0), foot_R=(-24, 0, 0))
_SPRING = dict(thigh_L=(14, 0, 0), shin_L=(-8, 0, 0), foot_L=(30, 0, 0), toe_L=(20, 0, 0),
               thigh_R=(10, 0, 0), shin_R=(4, 0, 0), foot_R=(26, 0, 0), toe_R=(10, 0, 0))
_TUCKED = dict(thigh_L=(-48, 0, 0), shin_L=(62, 0, 0), foot_L=(-10, 0, 0),
               thigh_R=(-44, 0, 0), shin_R=(70, 0, 0), foot_R=(-20, 0, 0))
_OUT = {"upperarm_L": ("a", (0.55, -0.85, 0.15)), "forearm_L": ("a", (0.35, -0.9, -0.1))}
LEAP = (1.0, [
    (0.0, None),
    (0.26, _p(_a("upperarm_L", (0.3, 0.25, -1)), _a("forearm_L", (0.1, 0.2, -1)),
              spine=(16, 0, 3), chest=(12, -4, 5), neck=(-14, 0, -4), head=(-12, 0, -6), jaw=(10, 0, 0),
              hips_loc=(0, 0.06, -0.2), **_CROUCH)),
    (0.42, _p(_OUT, spine=(-6, 0, 3), chest=(-4, -4, 5), neck=(-10, 0, -4), head=(-14, 0, -6), jaw=(30, 0, 0),
              tail_1=(-20, 0, 0), hips_loc=(0, -0.12, 0.28), **_SPRING)),
    (0.62, _p(_OUT, spine=(6, 0, 3), chest=(4, -4, 5), neck=(-12, 0, -4), head=(-10, 0, -6), jaw=(34, 0, 0),
              tail_1=(-10, 0, 0), hips_loc=(0, -0.1, 0.34), **_TUCKED)),
    (0.8, _p(_a("upperarm_L", (0.45, -0.75, -0.6)), _a("forearm_L", (0.2, -0.7, -0.75)),
             spine=(18, 0, 3), chest=(14, -4, 5), neck=(-16, 0, -4), head=(-12, 0, -6), jaw=(16, 0, 0),
             hips_loc=(0, -0.04, -0.24), **_CROUCH)),
    (1.0, _p(_a("upperarm_L", (0.38, -0.5, -0.9)), _a("forearm_L", (0.15, -0.55, -0.9)),
             spine=(10, 0, 3), chest=(8, -4, 5), neck=(-10, 0, -4), head=(-8, 0, -6), jaw=(10, 0, 0),
             hips_loc=(0, 0.0, -0.1), **{k: (v[0] * 0.45, 0, 0) for k, v in _CROUCH.items()})),
])

PURSUIT = (0.9, [
    (0.0, None),
    (0.25, _p(_a("upperarm_L", (0.35, 0.3, -0.9)), spine=(12, 0, 0), chest=(10, -4, 0), head=(-14, 0, 0),
              jaw=(10, 0, 0), hips_loc=(0, 0.08, -0.14), **_CROUCH)),
    ("H", _p(_a("upperarm_L", (0.2, -1, 0.1)), _a("forearm_L", (0.05, -1, 0.05)),
             _a("upperarm_R", (-0.3, -0.85, -0.3)), _a("forearm_R", (-0.1, -1, 0.0)),
             spine=(18, 0, 6), chest=(14, -4, 10), neck=(-14, 0, 0), head=(-10, 0, 0), jaw=(38, 0, 0),
             thigh_L=(-36, 0, 0), shin_L=(20, 0, 0), thigh_R=(22, 0, 0), shin_R=(10, 0, 0),
             hips_loc=(0, -0.3, 0.0))),
    (0.55, _p(_a("upperarm_L", (0.3, -0.9, -0.4)), _a("forearm_L", (0.15, -0.8, -0.6)),
              spine=(18, 0, 6), chest=(14, -4, 10), neck=(-8, 0, 0), jaw=(14, 0, 0),
              thigh_L=(-30, 0, 0), shin_L=(18, 0, 0), thigh_R=(16, 0, 0), hips_loc=(0, -0.26, -0.04))),
    (0.9, None),
])

# As far up as the crooked spine lets it: less than the Werewolf, the head shaking on the broken howl.
_HOWL = dict(spine=(-12, -6, 0), chest=(-10, -8, 0), neck=(-22, 0, -6), jaw=(44, 0, 0),
             thigh_L=(-6, 0, 0), thigh_R=(-6, 0, 0), hips_loc=(0, 0.04, 0.05))
_FLING = {"upperarm_L": ("a", (1, 0.15, 0.2)), "forearm_L": ("a", (0.9, 0.0, 0.5)),
          "upperarm_R": ("a", (-0.45, -0.55, -0.5)), "forearm_R": ("a", (0.5, -0.6, 0.6))}
HOWL = (1.75, [
    (0.0, None),
    (0.25, _p(_a("upperarm_L", (0.3, -0.4, -0.9)), chest=(10, -4, 5), neck=(8, 0, 0), head=(10, 0, 0),
              jaw=(4, 0, 0), hips_loc=(0, 0.04, -0.06))),
    ("H", _p(_FLING, head=(-30, 0, -8), **_HOWL)),
    (0.85, _p(_FLING, head=(-26, 8, 6), **{**_HOWL, "jaw": (36, 0, 0)})),
    (1.05, _p(_FLING, head=(-32, -8, -12), **_HOWL)),
    (1.25, _p(_FLING, head=(-25, 6, 4), **{**_HOWL, "jaw": (30, 0, 0)})),
    (1.45, _p(_a("upperarm_L", (0.5, -0.3, -0.85)), head=(-10, 0, -6), jaw=(16, 0, 0))),
    (1.75, None),
])

# Hunched over the withered arm, held up to the mouth, licking it.
_LICK_ARM = {"upperarm_R": ("a", (0.05, -0.85, -0.45)), "forearm_R": ("a", (0.75, -0.45, 0.6)),
             "hand_R": ("r", (-20, 0, 0))}
_LICK_BODY = dict(spine=(12, 0, -4), chest=(8, 0, -8), neck=(14, 0, -10), head=(22, 0, -22),
                  hips_loc=(0, 0.05, -0.14), **{k: (v[0] * 0.7, 0, 0) for k, v in _CROUCH.items()})
LICK = (1.5, [
    (0.0, None),
    (0.35, _p(_LICK_ARM, jaw=(10, 0, 0), **_LICK_BODY)),
    ("H", _p(_LICK_ARM, jaw=(26, 0, 0), **_LICK_BODY)),
    (0.8, _p(_LICK_ARM, jaw=(8, 0, 0), **{**_LICK_BODY, "head": (26, 0, -24)})),
    (1.05, _p(_LICK_ARM, jaw=(24, 0, 0), **_LICK_BODY)),
    (1.5, None),
])

# Folds onto its right side (the withered arm under it), the big arm sprawled forward over the ground,
# the legs drawn up.
# (Directions here are in the chest's frame, which has rolled over with it: chest -X is the ground now.)
_LIE_ARM = {"upperarm_L": ("a", (-0.35, -0.85, 0.3)), "forearm_L": ("a", (-0.2, -0.9, -0.2)),
            "hand_L": ("r", (10, 0, 0)),
            "upperarm_R": ("a", (0.15, -0.8, -0.5)), "forearm_R": ("a", (0.55, -0.65, 0.3))}
_LIE = dict(spine=(6, 0, 0), chest=(6, 0, 0), neck=(-4, 0, 0), head=(0, -14, -8), jaw=(22, 0, 0),
            thigh_L=(-42, 18, 0), shin_L=(48, 0, 0), foot_L=(-6, 0, 0), thigh_R=(-30, 0, 0), shin_R=(60, 0, 0),
            foot_R=(-10, 0, 0), tail_1=(-10, 0, 0))
DEATH = (1.33, [
    (0.0, None),
    (0.18, _p(_a("upperarm_L", (0.6, -0.3, -0.6)), spine=(-10, 6, 0), chest=(-12, 6, 0), head=(-24, 8, 0),
              jaw=(34, 0, 0), hips_loc=(0.02, 0.06, 0))),
    (0.5, _p(spine=(18, 0, 0), chest=(14, 0, 0), head=(10, 0, 0), jaw=(18, 0, 0), hips=(0, -18, 0),
             thigh_L=(-40, 0, 0), thigh_R=(-55, 0, 0), shin_L=(50, 0, 0), shin_R=(70, 0, 0),
             foot_L=(-16, 0, 0), foot_R=(-20, 0, 0), hips_loc=(-0.05, -0.02, -0.38))),
    (0.85, _p(_LIE_ARM, hips=(0, -62, 0), hips_loc=(-0.1, -0.02, -0.6), **_LIE)),
    (1.08, _p(_LIE_ARM, hips=(0, -92, 0), hips_loc=(-0.12, -0.02, DEATH_Z - 0.02), **_LIE)),
    (1.2, _p(_LIE_ARM, hips=(0, -86, 0), hips_loc=(-0.12, -0.02, DEATH_Z + 0.02), **_LIE)),
    (1.33, _p(_LIE_ARM, hips=(0, -88, 0), hips_loc=(-0.12, -0.02, DEATH_Z), **_LIE)),
])

LOOPS = {"Idle": idle, "Walk": walk, "Run": run}
ONE_SHOTS = {"Attack_Close": BACKHAND, "Leap": LEAP, "Vicious_Pursuit": PURSUIT, "Terrifying_Howl": HOWL,
             "Lick_Wounds": LICK, "Hit": HIT, "Death": DEATH}


def _stride(rig, act, stance_share, bone="toe_L"):
    """How far the planted left paw slides back while planted, over the share of the cycle it is planted
    for: the distance one cycle covers at the body's speed."""
    rig.animation_data.action = act
    ys = []
    for f in range(int(act.frame_start), int(act.frame_end) + 1):
        bpy.context.scene.frame_set(f)
        ys.append((rig.matrix_world @ rig.pose.bones[bone].head).y)
    return round((max(ys) - min(ys)) / stance_share, 3)


def animate(rig, verbose=True):
    R, done = BA.key_clips(rig, LENGTHS, LOOPS, ONE_SHOTS, HITS, base, drop=("Attack_Ranged",), verbose=verbose,
                           ground=True)   # (feet, knees and its side kept on the road: designer, 2026-12-20)
    rig["stride"] = _stride(rig, bpy.data.actions["Walk"], WALK_STANCE_L)
    rig["stride_run"] = _stride(rig, bpy.data.actions["Run"], RUN_STANCE)
    rig.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)
    if verbose:
        print(f"STRIDE walk {rig['stride']} m, run {rig['stride_run']} m")
    return done
