"""Midnight Shift: clips for a four-legged hound (make_rig.py `quadruped`: the Barghest), Blender 5.3.

Same machinery and rules as make_beast_anims.py (FK, deform bones only, every frame, loops closed, in
place, attacks on their `hit` time). Head low, tail low: menacing, not playful.

  Idle          panting, mouth open, tongue out; head sways, ribs heave, tail stirs
  Walk          (two strides) a four-beat walk (left hind, left fore, right hind, right fore), back swaying
  Run           (two strides) a bounding gallop: hind pair, then fore pair, the back flexing and stretching
  Hit           recoils with a yelp
  Attack_Close  gathers, lunges, bites and shakes
  Death_Gaze    lowers its head and fixes its stare, still and tense: the darkness quickens round it
  Stalk         sinks into a stalking crouch, head level and low, sweeping for the scent
  Shadow_Trap   sinks into the ground in a rush of darkness (the trap springs), then rises again

Extra bones named `wisp_*` (the swirls of darkness, see make_barghest.py) spin round the hound in every
clip: whole turns over a loop so it closes, faster in Death_Gaze, a rush upward in Shadow_Trap.

  import make_hound_anims; make_hound_anims.animate(bpy.data.objects["rig"])
"""

import math

import bpy
from mathutils import Euler, Vector

import make_beast_anims as MB

TAU = 2 * math.pi
_p = MB._p

# Walk and Run hold two strides each, so the swirls can make two whole turns (a quaternion only comes
# back to itself after an even number of turns) without spinning madly.
CYCLES = {"Walk": 2, "Run": 2}
LENGTHS = {"Idle": 3.0, "Walk": 2.0, "Run": 1.167, "Hit": 0.417, "Attack_Close": 0.75,
           "Death_Gaze": 1.25, "Stalk": 1.0, "Shadow_Trap": 1.25}
HITS = {"Attack_Close": 0.3, "Death_Gaze": 0.5, "Stalk": 0.4, "Shadow_Trap": 0.5}
LEGS_F = ("upperarm", "forearm", "hand")
LEGS_H = ("thigh", "shin", "foot")
# wisp: (turns per second (sign = direction), tilt degrees, bob metres)
WISPS = {"wisp_1": (0.34, 8, 0.05), "wisp_2": (-0.5, -10, 0.07), "wisp_3": (0.67, 5, 0.04)}


def base():
    """Head carried low, mouth open (panting), tail hanging."""
    return {
        "neck": ("r", (10, 0, 0)), "head": ("r", (4, 0, 0)), "jaw": ("r", (20, 0, 0)),
        "tail_1": ("r", (-38, 0, 0)), "tail_2": ("r", (-16, 0, 0)), "tail_3": ("r", (-8, 0, 0)),
    }


def _legs(p, side, ph, A, knee, flick, fore):
    """One leg at phase ph (radians): swings forward on -X, folds while swinging, paw kept flat."""
    up, mid, paw = (LEGS_F if fore else LEGS_H)
    th = -A * math.cos(ph)
    swing = max(0.0, math.sin(ph - math.pi))
    mk = knee * swing ** 1.2
    p[f"{up}_{side}"] = ("r", (th, 0, 0))
    p[f"{mid}_{side}"] = ("r", (mk, 0, 0))
    p[f"{paw}_{side}"] = ("r", (-(th + mk) * 0.9 + flick * swing, 0, 0))


def idle(t, L):
    p = base()
    pant = math.sin(TAU * 9 * t / L)              # quick, shallow panting
    b = math.sin(TAU * 3 * t / L)
    h = math.sin(TAU * t / L + 0.6)
    p["hips_loc"] = (0, 0, -0.008 * (1 + b) / 2)
    p["spine"] = ("r", (1.5 * b, 0, 2 * h))
    p["chest"] = ("r", (2.5 * pant, 0, -2 * h))
    p["neck"] = ("r", (10 + 2 * pant, 0, 8 * h))
    p["head"] = ("r", (4 - 1.5 * pant, 0, 12 * math.sin(TAU * t / L - 0.4)))
    p["jaw"] = ("r", (20 + 6 * pant, 0, 0))
    for i, n in enumerate(("tail_1", "tail_2", "tail_3")):
        p[n] = ("r", (base()[n][1][0], 0, 8 * math.sin(TAU * 2 * t / L - i * 0.9)))
    return p


def walk(t, L):
    p = base()
    ph = TAU * CYCLES["Walk"] * t / L
    for side, fore, off in (("L", False, 0.0), ("L", True, 0.25), ("R", False, 0.5), ("R", True, 0.75)):
        _legs(p, side, ph + TAU * off, 22, 45, 30, fore)
    p["hips_loc"] = (0, 0, -0.02 * math.cos(2 * ph))
    p["hips"] = ("r", (0, 0, 5 * math.cos(ph)))
    p["spine"] = ("r", (0, 0, -4 * math.cos(ph)))
    p["chest"] = ("r", (0, 0, -5 * math.cos(ph + 1.5)))
    p["neck"] = ("r", (12, 0, 4 * math.cos(ph + 1.5)))
    p["head"] = ("r", (2 + 3 * math.cos(2 * ph), 0, -4 * math.cos(ph + 1.5)))
    p["jaw"] = ("r", (18 + 4 * math.sin(4 * ph), 0, 0))
    for i, n in enumerate(("tail_1", "tail_2", "tail_3")):
        p[n] = ("r", (base()[n][1][0], 0, 10 * math.sin(ph - i * 0.9)))
    return p


def run(t, L):
    p = base()
    ph = TAU * CYCLES["Run"] * t / L
    for side, fore, off in (("L", False, 0.0), ("R", False, 0.08), ("L", True, 0.5), ("R", True, 0.58)):
        _legs(p, side, ph + TAU * off, 40, 70, 45, fore)
    flex = math.sin(ph)                            # gathered (+) then stretched (-)
    p["hips_loc"] = (0, 0, 0.045 * math.sin(2 * ph))
    p["hips"] = ("r", (-12 * flex, 0, 0))
    p["spine"] = ("r", (10 * flex, 0, 0))
    p["chest"] = ("r", (8 * flex, 0, 0))
    p["neck"] = ("r", (4 - 10 * flex, 0, 0))
    p["head"] = ("r", (6 - 6 * flex, 0, 0))
    p["jaw"] = ("r", (24, 0, 0))
    p["tail_1"] = ("r", (-20 + 8 * flex, 0, 0))
    p["tail_2"] = ("r", (-6, 0, 0))
    p["tail_3"] = ("r", (-4, 0, 0))
    return p


_CROUCH = dict(thigh_L=(-16, 0, 0), thigh_R=(-16, 0, 0), shin_L=(30, 0, 0), shin_R=(30, 0, 0),
               foot_L=(-14, 0, 0), foot_R=(-14, 0, 0), upperarm_L=(14, 0, 0), upperarm_R=(14, 0, 0),
               forearm_L=(-26, 0, 0), forearm_R=(-26, 0, 0), hand_L=(12, 0, 0), hand_R=(12, 0, 0))

HIT = (0.417, [
    (0.0, None),
    (0.08, _p(neck=(-18, 0, 10), head=(-16, 0, 12), jaw=(34, 0, 0), spine=(0, 0, 6), tail_1=(-50, 0, 0),
              hips_loc=(0, 0.1, -0.03))),
    (0.2, _p(neck=(0, 0, 4), head=(-4, 0, 4), jaw=(24, 0, 0), hips_loc=(0, 0.05, -0.01))),
    (0.417, None),
])

BITE = (0.75, [
    (0.0, None),
    (0.2, _p(neck=(22, 0, 0), head=(6, 0, 0), jaw=(6, 0, 0), hips_loc=(0, 0.1, -0.08), **_CROUCH)),
    ("H", _p(neck=(-10, 0, 0), head=(-6, 0, 0), jaw=(42, 0, 0), upperarm_L=(-38, 0, 0),
             upperarm_R=(-32, 0, 0), hand_L=(30, 0, 0), hand_R=(26, 0, 0), thigh_L=(14, 0, 0),
             thigh_R=(14, 0, 0), hips_loc=(0, -0.24, 0.04))),
    (0.4, _p(neck=(4, 0, 14), head=(4, 0, 16), jaw=(4, 0, 0), hips_loc=(0, -0.2, 0.0))),
    (0.5, _p(neck=(4, 0, -14), head=(4, 0, -16), jaw=(4, 0, 0), hips_loc=(0, -0.18, 0.0))),
    (0.75, None),
])

_STARE = dict(neck=(24, 0, 0), head=(-16, 0, 0), jaw=(5, 0, 0), spine=(-3, 0, 0), tail_1=(-50, 0, 0),
              upperarm_L=(0, 0, -6), upperarm_R=(0, 0, 6), hips_loc=(0, 0.04, -0.06))
GAZE = (1.25, [
    (0.0, None),
    (0.3, _p(**_STARE)),
    ("H", _p(**{**_STARE, "neck": (20, 0, 0), "head": (-22, 0, 0), "hips_loc": (0, 0.0, -0.07)})),
    (0.9, _p(**{**_STARE, "neck": (21, 0, 0), "head": (-20, 0, 0)})),
    (1.25, None),
])

_LOW = dict(neck=(30, 0, 0), head=(-24, 0, 0), jaw=(10, 0, 0), tail_1=(-55, 0, 0), hips_loc=(0, 0.02, -0.12),
            **_CROUCH)
STALK = (1.0, [
    (0.0, None),
    (0.25, _p(**_LOW)),
    ("H", _p(**{**_LOW, "neck": (30, 0, 14), "head": (-24, 0, 12)})),
    (0.65, _p(**{**_LOW, "neck": (30, 0, -14), "head": (-24, 0, -12)})),
    (1.0, None),
])

_SINK = dict(neck=(36, 0, 0), head=(10, 0, 0), jaw=(8, 0, 0), tail_1=(-60, 0, 0), hips_loc=(0, 0.0, -0.42),
             **{k: (v[0] * 1.8, 0, 0) for k, v in _CROUCH.items()})
TRAP = (1.25, [
    (0.0, None),
    (0.3, _p(**_SINK)),
    ("H", _p(**{**_SINK, "hips_loc": (0, 0.0, -0.55)})),
    (0.8, _p(**{**_SINK, "hips_loc": (0, 0.0, -0.4)})),
    (1.25, None),
])

LOOPS = {"Idle": idle, "Walk": walk, "Run": run}
ONE_SHOTS = {"Hit": HIT, "Attack_Close": BITE, "Death_Gaze": GAZE, "Stalk": STALK, "Shadow_Trap": TRAP}


def _wisps(name, t, length, pose, R):
    """Spin the darkness: whole turns over a loop (so it closes), faster while gazing, a rush up and
    round in the trap."""
    for n, (rate, tilt, bob) in WISPS.items():
        if n not in R.rest:
            continue
        if name in LOOPS:
            turns = math.copysign(max(2, 2 * round(abs(rate * length) / 2)), rate)   # even: closes
            ang = TAU * turns * t / length
            lift = bob * math.sin(TAU * t / length * (2 if rate > 0 else 3))
        else:
            speed = {"Death_Gaze": 2.5, "Shadow_Trap": 3.0}.get(name, 1.0)
            ang = TAU * rate * speed * t
            lift = 0.0
            if name == "Shadow_Trap":
                lift = 0.35 * math.sin(math.pi * min(1.0, t / length))   # the darkness rises and falls
            elif name == "Death_Gaze":
                lift = 0.06 * math.sin(math.pi * min(1.0, t / length))
        d = Euler((math.radians(tilt * math.sin(TAU * t / max(length, 0.5))), 0, ang), "XYZ").to_quaternion()
        r = R.rest[n]
        pose[n] = (r.inverted() @ d @ r, Vector((0, lift, 0)))


def animate(rig, verbose=True):
    R, done = MB.key_clips(rig, LENGTHS, LOOPS, ONE_SHOTS, HITS, base,
                           drop=("Attack_Ranged", "Death"), post=_wisps, verbose=verbose)
    # `stride` is what one Walk clip covers: here two strides.
    rig["stride"] = round(MB._stride(rig, bpy.data.actions["Walk"], R, bone="hand_L") * CYCLES["Walk"], 3)
    rig["stride_run"] = round(MB._stride(rig, bpy.data.actions["Run"], R, bone="hand_L") * CYCLES["Run"], 3)
    rig.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)
    if verbose:
        print(f"STRIDE walk {rig['stride']} m, run {rig['stride_run']} m")
    return done
