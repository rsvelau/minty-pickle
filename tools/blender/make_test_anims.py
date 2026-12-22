"""Midnight Shift: key rough procedural test motion into a make_rig.py rig's clips (Blender 5.3).

The clips make_rig.py creates all hold the rest pose. This fills each one with simple, exaggerated motion
so the game's animated-figure pipeline can be seen working end to end: Idle breathes, Walk and Run step
in place, attacks wind up and land on their `hit` time, Death falls flat. It is placeholder motion, not art.

What it keeps from the rig: every clip's frame range (length), cyclic flag and Fake User, and the
`stride` / `stride_run` / `events` properties (the attack poses are timed to land on each `hit`).
What it keys: deform bones only (never `root`, sockets or the CTRL bones), every frame, 24 fps; `hips`
gets location + rotation, the rest rotation only. Loops are sampled so the last frame equals the first;
Walk and Run never move `hips` forward.
The clips are FK, so it mutes the leg IK constraints (they would pin the feet to their rest targets);
unmute them (Bone Constraints) to go back to IK posing.

Investigators move in one of three styles (male, female, tactical; see STYLES below and
docs/CHARACTER_RIGS.md).

Plans: `investigator` (the left hand holds the flashlight in Idle/Walk/Run) and `biped` (both arms free,
plus tail and jaw sway; ability clips get a generic lunge). Other plans: not yet.

Command line, on a saved rig:

  blender --background investigator.blend --python make_test_anims.py -- [--blend out.blend] [--glb out.glb]

or build the placeholder investigator from scratch, animate and export in one go:

  blender --background --factory-startup --python make_test_anims.py -- --plan investigator --name investigator
      --placeholder --blend out.blend --glb out.glb

Inside Blender:  import make_test_anims; make_test_anims.animate(bpy.data.objects["rig"])
"""

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gltf_settings  # noqa: E402
import make_rig  # noqa: E402

FPS = make_rig.FPS
TAU = 2 * math.pi

# Directions below are in the figure's own frame at rest: +X its left, -Y forward, +Z up.
# Pose spec per bone:
#   ("r", (x, y, z))        rotate by these degrees about the world axes (relative to the parent's pose);
#                           +X tips the torso forward / swings a leg back, +Z turns to the figure's left
#   ("a", dir)              aim the bone along `dir`, given in the chest's frame (so arms follow the torso)
#   ("f", dir, socket_dir)  aim a hand along `dir` with its socket (what it holds) along `socket_dir`
#   "hips_loc": (x, y, z)   move hips (metres, world axes)
ARM_FRAME = "chest"


def _n(v):
    return Vector(v).normalized()


def _perp(a, b):
    """a made perpendicular to b (b unit)."""
    a = Vector(a)
    return (a - a.dot(b) * b).normalized()


def _frame(a, b):
    """Orthonormal basis with x along a and y along b (made perpendicular)."""
    x = _n(a)
    b = Vector(b)
    y = (b - b.dot(x) * x).normalized()
    return Matrix((x, y, x.cross(y))).transposed()


class Rig:
    def __init__(self, rig):
        self.rig = rig
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
        self.dir = {b.name: (b.tail_local - b.head_local).normalized() for b in rig.data.bones}
        # The hand's socket child gives the held object's rest direction.
        self.socket_dir = {}
        for b in rig.data.bones:
            if b.name.startswith("socket_hand_") and b.parent:
                self.socket_dir[b.parent.name] = (b.tail_local - b.head_local).normalized()
        self.bones = sorted(
            (b for b in rig.data.bones if b.use_deform and b.name != "root"
             and not b.name.startswith("socket_")),
            key=lambda b: len(b.parent_recursive))
        self.names = {b.name for b in self.bones}
        # Hip moves are written for the 1.75 m investigator (hips at 0.95 m): scale them with the rig.
        hips = rig.data.bones.get("hips")
        self.k = hips.head_local.z / 0.95 if hips else 1.0

    def solve(self, pose):
        """Pose spec -> {bone: (local quaternion, local location or None)}."""
        world = {"root": Quaternion()}
        out = {}
        for b in self.bones:
            n = b.name
            wp = world.get(b.parent.name, Quaternion()) if b.parent else Quaternion()
            spec = pose.get(n)
            if spec is None:
                d = Quaternion()
            elif spec[0] == "r":
                d = Euler([math.radians(a) for a in spec[1]], "XYZ").to_quaternion()
            else:
                frame = Quaternion() if spec[0] == "w" else world.get(ARM_FRAME, wp)   # "w": an aim in the world (hair hangs)
                if spec[0] in ("a", "w"):
                    cur = wp @ self.dir[n]
                    w = cur.rotation_difference(frame @ _n(spec[1])) @ wp
                else:   # "f": hand along dir, socket along socket_dir
                    rest = _frame(self.dir[n], self.socket_dir.get(n, Vector((0, -1, 0))))
                    # The socket (the barrel, the beam) is kept exact; the hand bends to stay at right
                    # angles to it, as a wrist does round a grip.
                    sk = frame @ _n(spec[2])
                    tgt = _frame(_perp(frame @ _n(spec[1]), sk), sk)
                    w = (tgt @ rest.transposed()).to_quaternion()
                d = wp.inverted() @ w
            world[n] = wp @ d
            r = self.rest[n]
            loc = None
            if n == "hips":
                loc = r.inverted() @ (Vector(pose.get("hips_loc", (0, 0, 0))) * self.k)
            out[n] = (r.inverted() @ d @ r, loc)
        return out


# ---- poses ---------------------------------------------------------------------------------
#
# Investigators move in one of three styles (rig["anim_style"]); the clips keep their names and lengths
# so the game plays any of them the same way:
#
#   male      heavy upper body, forward momentum, a stiff powerful stride: the torso leans from the
#             ankles and moves as one block (little spine twist); elbows ~90°, a little flared, swinging
#             straight forward and back like pendulums, never across the chest; legs on parallel
#             tracks, long strides, a pronounced heel strike and a noticeable, plodding bounce.
#   female    upright, hips mobile, a lighter and quicker cadence: shoulders counter-rotate visibly
#             against the waist; elbows tucked, forearms angled in, hands crossing towards the
#             centreline; the hips sway in a small figure-eight; knees track in, so the feet land
#             nearly on one line; shorter, quicker strides, a midfoot landing, little vertical impact.
#   tactical  police / soldier, either sex ("combat shuffle"): centre of gravity lowered on
#             permanently soft knees; the head glides on a level plane (no bob); the chest square to
#             the front; no arm swing: elbows clamped to the ribs, forearms up in front at low ready
#             (the flashlight held there); hips tucked; short, rapid steps under the body, rolling
#             flat-footed from the outer edge in, never on the heel.

STYLES = ("male", "female", "tactical")
# Clip lengths that differ by style (seconds; others as make_rig.py made them). A higher cadence is a
# shorter cycle.
STYLE_LENGTHS = {
    "male": {"Walk": 1.083, "Run": 0.708},
    "female": {"Walk": 0.958, "Run": 0.583},
    "tactical": {"Walk": 0.917, "Run": 0.5},
}
# Tactical stance: knees bent, hips lowered, feet flat (added to whatever a pose does with the legs).
CROUCH = {"thigh": -17.0, "shin": 32.0, "foot": -15.0, "hips_z": -0.065}


def _add(p, bone, rot):
    """Add an "r" rotation (degrees) to whatever the pose already does with this bone."""
    old = p.get(bone)
    if old is None or old[0] != "r":
        p[bone] = ("r", tuple(rot))
    else:
        p[bone] = ("r", tuple(a + b for a, b in zip(old[1], rot)))


def base_pose(plan, style="male"):
    """Standing: the investigator holds the flashlight forward in the left hand."""
    p = {
        "upperarm_R": ("a", (-0.3, 0.05, -1)),
        "forearm_R": ("a", (-0.12, -0.3, -1)),
    }
    if plan != "investigator":   # monster: both arms held forward, a little hunched
        p.update({
            "upperarm_R": ("a", (-0.35, -0.2, -1)),
            "forearm_R": ("a", (-0.15, -0.8, -0.6)),
            "upperarm_L": ("a", (0.35, -0.2, -1)),
            "forearm_L": ("a", (0.15, -0.8, -0.6)),
            "spine": ("r", (6, 0, 0)), "chest": ("r", (6, 0, 0)), "neck": ("r", (-6, 0, 0)),
        })
        return p
    p.update({
        "upperarm_L": ("a", (0.4, -0.55, -0.75)),
        "forearm_L": ("a", (0.0, -1, 0.18)),
        "hand_L": ("f", (-0.25, -0.35, -0.9), (0, -1, 0.1)),
    })
    if style == "male":                  # broad: arm hangs away from the lats, chest up
        p["upperarm_R"] = ("a", (-0.36, 0.04, -1))
        p["forearm_R"] = ("a", (-0.2, -0.32, -1))
        p["chest"] = ("r", (-2, 0, 0))
    elif style == "female":              # arm closer to the body, the light held nearer
        p["upperarm_R"] = ("a", (-0.17, 0.05, -1))
        p["forearm_R"] = ("a", (0.04, -0.36, -1))
        p["upperarm_L"] = ("a", (0.28, -0.5, -0.82))
        p["forearm_L"] = ("a", (-0.12, -1, 0.16))
    elif style == "tactical":            # low ready: elbows clamped, forearms up in front, knees soft
        p["upperarm_R"] = ("a", (-0.14, 0.02, -1))
        p["forearm_R"] = ("a", (0.42, -1, 0.12))
        p["hand_R"] = ("r", (0, 0, -10))
        p["upperarm_L"] = ("a", (0.14, -0.06, -1))
        p["forearm_L"] = ("a", (-0.3, -1, 0.14))
        p["hand_L"] = ("f", (-0.15, -0.95, -0.25), (0, -1, 0.05))
        p["spine"] = ("r", (6, 0, 0))
        p["neck"] = ("r", (-4, 0, 0))
        p["head"] = ("r", (-3, 0, 0))
        for s in ("L", "R"):
            _add(p, f"thigh_{s}", (CROUCH["thigh"], 0, 0))
            _add(p, f"shin_{s}", (CROUCH["shin"], 0, 0))
            _add(p, f"foot_{s}", (CROUCH["foot"], 0, 0))
        p["hips_loc"] = (0, 0, CROUCH["hips_z"])
    return p


def _arm_swing(fwd_deg, bend_deg, side=-1, out=0.25, cross=0.0):
    """Upper arm swung `fwd_deg` forward from hanging, forearm bent a further `bend_deg` forward.
    `cross` angles the forearm in towards the centreline."""
    a = math.radians(fwd_deg)
    b = math.radians(fwd_deg + bend_deg)
    return (("a", (side * out, -math.sin(a), -math.cos(a))),
            ("a", (side * out * 0.5 - side * cross, -math.sin(b), -math.cos(b))))


def _tail(p, t, period, amp=15):
    for i, n in enumerate(("tail_1", "tail_2", "tail_3")):
        p[n] = ("r", (4 * math.sin(TAU * t / period), 0, amp * math.sin(TAU * t / period - i * 0.9)))


# Loops: f(t, T, plan, style) -> pose. Built from sines with whole cycles over T, so frame 0 == frame T.

def idle(t, T, plan, style="male"):
    p = base_pose(plan, style)
    b = math.sin(TAU * 2 * t / T)          # two breaths over the clip
    s = math.sin(TAU * t / T)              # one weight shift
    h = math.sin(TAU * t / T + 0.8)
    if plan != "investigator":
        p["hips_loc"] = (0.025 * s, 0, -0.006 * abs(s))
        p["hips"] = ("r", (0, 3 * s, 0))
        p["spine"] = ("r", (2 * b + 6, -3 * s, 0))
        p["chest"] = ("r", (2.5 * b + 6, 0, 0))
        p["neck"] = ("r", (-2 * b, 0, 8 * h))
        p["head"] = ("r", (0, 0, 14 * h))
        p["thigh_L"] = ("r", (0, -3 * s, 0))
        p["thigh_R"] = ("r", (0, -3 * s, 0))
        _tail(p, t, T / 2, 12)
        p["jaw"] = ("r", (6 + 4 * b, 0, 0))
        return p
    if style == "tactical":
        # Holding low and ready: steady breathing, a slow scan left and right, almost no weight shift.
        hz = p["hips_loc"][2]
        p["hips_loc"] = (0.008 * s, 0, hz - 0.004 * (1 + b) / 2)
        _add(p, "spine", (1.0 * b, 0, 0))
        _add(p, "chest", (1.2 * b, 0, 0))
        _add(p, "neck", (0, 0, 10 * math.sin(TAU * t / T)))
        _add(p, "head", (0, 0, 22 * math.sin(TAU * t / T)))
        p["forearm_L"] = ("a", (-0.3, -1, 0.14 + 0.02 * b))
        return p
    if style == "female":
        # Weight onto one hip and back (a soft contrapposto), shoulders answering the hips.
        p["hips_loc"] = (0.032 * s, 0, -0.008 * abs(s))
        p["hips"] = ("r", (0, 5 * s, 3 * s))
        p["spine"] = ("r", (1.5 * b, -5 * s, -2 * s))
        p["chest"] = ("r", (2 * b, -1.5 * s, 0))
        p["neck"] = ("r", (-1.5 * b, 2 * s, 8 * h))
        p["head"] = ("r", (0, 3 * s, 12 * h))
        p["thigh_L"] = ("r", (0, -5 * s, 0))
        p["thigh_R"] = ("r", (0, -5 * s, 0))
        p["forearm_L"] = ("a", (-0.12, -1, 0.16 + 0.04 * b))
        return p
    # male: a square stance, chest up, slow heavy breaths, looking about
    p["hips_loc"] = (0.02 * s, 0, -0.006 * abs(s))
    p["hips"] = ("r", (0, 2.5 * s, 0))
    p["spine"] = ("r", (2 * b, -2.5 * s, 0))
    _add(p, "chest", (3 * b, 0, 0))
    p["neck"] = ("r", (-2 * b, 0, 8 * h))
    p["head"] = ("r", (0, 0, 14 * h))
    p["thigh_L"] = ("r", (0, -3 * s, 0))
    p["thigh_R"] = ("r", (0, -3 * s, 0))
    p["forearm_L"] = ("a", (0.0, -1, 0.18 + 0.04 * b))
    return p


# Gait parameters per style and clip.
#   thigh       swing either way (degrees)            knee, stance  knee bend swinging / on the ground
#   bob         vertical bounce (m)                   lean          forward lean (degrees)
#   arm, bend   arm swing and elbow bend (degrees)    out, cross    arm flare / forearm towards centre
#   larm        how much the flashlight arm swings (0..1 of the free arm)
#   chest, spine, hips  turns (degrees) about the vertical: chest/spine against the hips
#   sway, tilt  hips side to side (m) and their drop to the swinging side (degrees)
#   heel        toes up at contact (heel strike, degrees; negative: landing midfoot/forefoot)
#   adduct      feet towards the centreline (degrees)  roll   rolling from the outer edge in (degrees)
GAITS = {
    ("male", "Walk"): dict(thigh=27, knee=56, stance=12, bob=0.026, lean=4, arm=24, bend=28, out=0.36,
                           cross=0.0, larm=0.45, chest=2.5, spine=1.5, hips=6, sway=0.0, tilt=0, heel=14,
                           adduct=0, roll=0),
    ("male", "Run"): dict(thigh=41, knee=98, stance=24, bob=0.058, lean=12, arm=38, bend=88, out=0.4,
                          cross=0.0, larm=0.4, chest=2.5, spine=1.5, hips=5, sway=0.0, tilt=0, heel=18,
                          adduct=0, roll=0),
    ("female", "Walk"): dict(thigh=22, knee=50, stance=8, bob=0.016, lean=1, arm=19, bend=32, out=0.12,
                             cross=0.28, larm=0.4, chest=8, spine=5, hips=9, sway=0.026, tilt=5, heel=3,
                             adduct=5, roll=0),
    ("female", "Run"): dict(thigh=32, knee=92, stance=16, bob=0.028, lean=4, arm=30, bend=86, out=0.1,
                            cross=0.34, larm=0.4, chest=10, spine=6, hips=10, sway=0.02, tilt=5, heel=-4,
                            adduct=5, roll=0),
    ("tactical", "Walk"): dict(thigh=14, knee=30, stance=4, bob=0.003, lean=6, arm=0, bend=0, out=0.0,
                               cross=0.0, larm=0.0, chest=0, spine=0, hips=2, sway=0.0, tilt=0, heel=-2,
                               adduct=0, roll=4),
    ("tactical", "Run"): dict(thigh=18, knee=42, stance=6, bob=0.005, lean=10, arm=0, bend=0, out=0.0,
                              cross=0.0, larm=0.0, chest=0, spine=0, hips=2, sway=0.0, tilt=0, heel=-3,
                              adduct=0, roll=5),
}


def _gait(t, T, plan, style, g):
    ph = TAU * t / T
    p = base_pose(plan, style)
    c, s = math.cos(ph), math.sin(ph)
    base_z = p.get("hips_loc", (0, 0, 0))[2]
    # Low on contact, high passing; a female gait also sways the hips side to side (towards the stance leg).
    p["hips_loc"] = (g["sway"] * c, 0, base_z - g["bob"] * math.cos(2 * ph))
    p["hips"] = ("r", (0, g["tilt"] * c, g["hips"] * c))               # left hip forward with the left leg
    _add(p, "spine", (g["lean"] * 0.5, 0, -g["spine"] * c))
    _add(p, "chest", (g["lean"] * 0.5, 0, -g["chest"] * c))           # the shoulders against the hips
    _add(p, "neck", (-g["lean"] * 0.5, 0, (g["chest"] + g["spine"] - g["hips"]) * 0.5 * c))
    _add(p, "head", (-g["lean"] * 0.35, -g["tilt"] * 0.5 * c, (g["chest"] + g["spine"] - g["hips"]) * 0.5 * c))
    for side, off in (("L", 0.0), ("R", math.pi)):
        sx = 1 if side == "L" else -1
        q = ph + off
        th = -g["thigh"] * math.cos(q)                        # -X swings the leg forward
        swing = max(0.0, math.sin(q - math.pi))               # 0..1 while the leg swings through
        stance = max(0.0, math.sin(2 * q)) if math.cos(q) > 0 else 0.0
        contact = max(0.0, math.cos(q)) ** 6                  # just as the foot lands
        sh = g["knee"] * swing ** 1.5 + g["stance"] * stance
        foot = -(th + sh) * (0.85 if style != "tactical" else 1.0) - 8 * swing - g["heel"] * contact
        if style == "tactical":
            foot += 6 * swing                                 # stays flatter: no toe-off flick
        roll = sx * g["roll"] * (1 - swing) * math.cos(q)     # outer edge first, rolling in
        _add(p, f"thigh_{side}", (th, sx * g["adduct"], 0))
        _add(p, f"shin_{side}", (sh, -sx * g["adduct"] * 0.5, 0))
        _add(p, f"foot_{side}", (foot, roll, 0))
        p[f"toe_{side}"] = ("r", ((12 if style != "tactical" else 5) * max(0.0, -math.sin(q)) * (1 - swing), 0, 0))
    if style == "tactical" and plan == "investigator":
        # No arm swing: the arms ride the chest, only the smallest bob absorbed at the shoulders.
        p["forearm_L"] = ("a", (-0.3, -1, 0.14 + 0.01 * math.cos(2 * ph)))
        return p
    # Right arm counter-swings (forward with the left leg); a free left arm does the opposite.
    p["upperarm_R"], p["forearm_R"] = _arm_swing(g["arm"] * c, g["bend"] + g["bend"] * 0.15 * c, -1,
                                                 g["out"], g["cross"])
    if plan == "investigator":
        # The flashlight arm pumps too, less, and the hand keeps the light pointing ahead.
        la = -g["arm"] * g["larm"] * c
        ua, fa = _arm_swing(la, max(g["bend"], 60) + 25, 1, g["out"] * 0.8, g["cross"])
        p["upperarm_L"] = ("a", (ua[1][0] + 0.15, ua[1][1] - 0.35, ua[1][2] + 0.2))
        p["forearm_L"] = fa
    else:
        p["upperarm_L"], p["forearm_L"] = _arm_swing(-g["arm"] * c, g["bend"] - g["bend"] * 0.5 * c, 1)
        _tail(p, t, T, 20)
    return p


def walk(t, T, plan, style="male"):
    if plan != "investigator":
        return _gait(t, T, plan, "male", dict(GAITS[("male", "Walk")], thigh=25, knee=55, stance=12, bob=0.02,
                                               lean=3, arm=20, bend=15, heel=0, chest=6, spine=4, hips=7))
    return _gait(t, T, plan, style, GAITS[(style, "Walk")])


def run(t, T, plan, style="male"):
    if plan != "investigator":
        return _gait(t, T, plan, "male", dict(GAITS[("male", "Run")], thigh=40, knee=100, stance=25,
                                               bob=0.035, lean=10, arm=40, bend=70, heel=0, chest=6, spine=4,
                                               hips=7))
    return _gait(t, T, plan, style, GAITS[(style, "Run")])


# One-shots: key poses at seconds for the nominal length; "H" marks the one that lands on the
# rig's `hit` time (the times around it are stretched to fit). None = the standing pose.

def _arms(ur, fr, ul=None, fl=None, hr=None):
    p = {"upperarm_R": ("a", ur), "forearm_R": ("a", fr)}
    if ul:
        p["upperarm_L"] = ("a", ul)
    if fl:
        p["forearm_L"] = ("a", fl)
    if hr:
        p["hand_R"] = ("r", hr)
    return p


def _p(*parts, **bones):
    out = {}
    for part in parts:
        out.update(part)
    for k, v in bones.items():
        out[k] = v if k == "hips_loc" else ("r", v)
    return out


SWING = (0.75, [
    (0.0, None),
    (0.2, _p(_arms((-0.25, 0.35, 1), (-0.1, 0.9, 0.4)), spine=(-6, 0, -8), chest=(-4, 0, -22),
             hips=(0, 0, -6), head=(0, 0, 18))),
    ("H", _p(_arms((-0.3, -0.95, -0.05), (-0.05, -0.8, -0.6)), spine=(12, 0, 6), chest=(10, 0, 12),
             hips=(0, 0, 4), head=(-8, 0, -12), thigh_R=(-15, 0, 0), shin_R=(10, 0, 0),
             hips_loc=(0, -0.05, -0.04))),
    (0.42, _p(_arms((0.25, -0.5, -0.85), (0.45, -0.35, -0.85)), spine=(14, 0, 14), chest=(10, 0, 32),
              hips=(0, 0, 10), head=(-8, 0, -24), thigh_R=(-12, 0, 0), shin_R=(8, 0, 0),
              hips_loc=(0, -0.05, -0.05))),
    (0.75, None),
])

STAB = (0.583, [
    (0.0, None),
    (0.14, _p(_arms((-0.35, 0.75, -0.6), (-0.05, -1, 0.05)), chest=(-3, 0, -18), spine=(-3, 0, -6),
              hips_loc=(0, 0.04, 0))),
    ("H", _p(_arms((-0.05, -1, 0.05), (0, -1, 0.05)), spine=(10, 0, 10), chest=(6, 0, 20),
             thigh_R=(-30, 0, 0), shin_R=(20, 0, 0), foot_R=(10, 0, 0), thigh_L=(12, 0, 0),
             hips_loc=(0, -0.12, -0.06))),
    (0.34, _p(_arms((-0.05, -1, 0.0), (0, -1, 0.0)), spine=(10, 0, 10), chest=(6, 0, 20),
              thigh_R=(-28, 0, 0), shin_R=(20, 0, 0), foot_R=(8, 0, 0), thigh_L=(12, 0, 0),
              hips_loc=(0, -0.12, -0.06))),
    (0.583, None),
])

# The right hand is aimed with its socket (what it holds) down the barrel: the socket sits at right angles to the
# hand bone, so the hand points down-forward round the grip and the revolver (props/revolver.glb) aims ahead.
_GRIP = {"hand_R": ("f", (0, -0.5, -0.87), (0, -1, 0.04))}
_KICK = {"hand_R": ("f", (0, -0.2, -1), (0, -0.88, 0.48))}
PISTOL = (0.583, [
    (0.0, None),
    (0.2, _p(_arms((-0.12, -1, 0.06), (0, -1, 0.05)), _GRIP, chest=(0, 0, 10), head=(4, 0, -8))),
    ("H", _p(_arms((-0.12, -0.95, 0.3), (0, -0.8, 0.6)), _KICK, chest=(-5, 0, 10), spine=(-3, 0, 0),
             head=(-4, 0, -8))),
    (0.33, _p(_arms((-0.12, -1, 0.08), (0, -1, 0.08)), _GRIP, chest=(0, 0, 10), head=(4, 0, -8))),
    (0.583, None),
])

LONG_AIM = _p(_arms((-0.55, 0.25, -0.8), (0.35, -1, 0.12), (0.1, -0.9, -0.45), (-0.45, -0.9, 0.05)),
              chest=(0, 0, -25), spine=(0, 0, -8), neck=(4, 0, 12), head=(8, 0, 14))
LONG_KICK = _p(_arms((-0.55, 0.2, -0.7), (0.35, -0.95, 0.35), (0.1, -0.85, -0.25), (-0.45, -0.85, 0.3)),
               chest=(-9, 0, -30), spine=(-5, 0, -8), neck=(0, 0, 12), head=(0, 0, 14),
               hips_loc=(0, 0.04, 0))
LONG = (0.75, [(0.0, None), (0.2, LONG_AIM), ("H", LONG_KICK), (0.42, LONG_AIM), (0.75, None)])

RELOAD = (1.25, [
    (0.0, None),
    (0.25, _p(_arms((-0.2, -0.35, -1), (0.65, -0.8, 0.0), (0.2, -0.35, -1), (-0.65, -0.8, 0.05)),
              spine=(8, 0, 0), head=(22, 0, 0))),
    (0.45, _p(_arms((-0.2, -0.35, -1), (0.65, -0.8, -0.2), (0.25, 0.25, -1), (-0.5, -0.5, -0.3)),
              spine=(8, 0, -6), head=(22, 0, 0))),
    (0.6, _p(_arms((-0.2, -0.35, -1), (0.65, -0.8, -0.2), (0.2, -0.4, -1), (-0.6, -0.8, 0.1)),
             spine=(8, 0, 4), head=(22, 0, 0))),
    (0.75, _p(_arms((-0.2, -0.4, -1), (0.6, -0.8, 0.25), (0.2, -0.4, -1), (-0.6, -0.8, 0.1)),
              spine=(6, 0, 0), head=(14, 0, 0))),
    (1.0, _p(_arms((-0.25, -0.2, -1), (0.2, -0.9, -0.3)), head=(4, 0, 0))),
    (1.25, None),
])

THROW = (0.75, [
    (0.0, None),
    (0.18, _p(_arms((-0.7, 0.55, 0.45), (-0.1, 0.35, 1)), chest=(-6, 0, -30), spine=(-6, 0, -10),
              hips=(0, 0, -10), thigh_L=(-22, 0, 0), shin_L=(10, 0, 0), head=(0, 0, 22),
              hips_loc=(0, 0.06, 0))),
    ("H", _p(_arms((-0.15, -0.8, 0.6), (0, -1, 0.15)), chest=(8, 0, 24), spine=(10, 0, 10),
             hips=(0, 0, 8), thigh_L=(-24, 0, 0), shin_L=(14, 0, 0), thigh_R=(10, 0, 0),
             head=(-4, 0, -16), hips_loc=(0, -0.08, -0.04))),
    (0.45, _p(_arms((0.2, -0.6, -0.75), (0.45, -0.45, -0.75)), chest=(12, 0, 32), spine=(14, 0, 12),
              hips=(0, 0, 10), thigh_L=(-22, 0, 0), shin_L=(14, 0, 0), thigh_R=(10, 0, 0),
              head=(-6, 0, -20), hips_loc=(0, -0.1, -0.05))),
    (0.75, None),
])

CAST = (0.917, [
    (0.0, None),
    (0.2, _p(_arms((-0.65, 0.1, -0.7), (0.75, -0.6, 0.25), (0.65, 0.1, -0.7), (-0.75, -0.6, 0.25)),
             spine=(-8, 0, 0), chest=(-6, 0, 0), head=(-10, 0, 0), hips_loc=(0, 0.04, -0.03))),
    ("H", _p(_arms((-0.18, -1, 0.35), (-0.05, -1, 0.45), (0.18, -1, 0.35), (0.05, -1, 0.45)),
             spine=(12, 0, 0), chest=(6, 0, 0), head=(-6, 0, 0), thigh_R=(-18, 0, 0), shin_R=(10, 0, 0),
             hips_loc=(0, -0.08, -0.04))),
    (0.55, _p(_arms((-0.2, -1, 0.25), (-0.08, -1, 0.3), (0.2, -1, 0.25), (0.08, -1, 0.3)),
              spine=(10, 0, 0), chest=(5, 0, 0), head=(-4, 0, 0), thigh_R=(-18, 0, 0), shin_R=(10, 0, 0),
              hips_loc=(0, -0.08, -0.04))),
    (0.917, None),
])

USE = (1.0, [
    (0.0, None),
    (0.35, _p(_arms((-0.2, -0.65, -0.75), (0.45, -0.35, 0.85)), head=(-14, 0, 0), neck=(-6, 0, 0),
              chest=(-3, 0, 0))),
    (0.65, _p(_arms((-0.2, -0.65, -0.72), (0.45, -0.38, 0.88)), head=(-16, 0, 0), neck=(-6, 0, 0),
              chest=(-3, 0, 0))),
    (1.0, None),
])

HIT = (0.417, [
    (0.0, None),
    (0.08, _p(_arms((-0.6, 0.2, -0.7), (-0.6, -0.3, -0.6)), spine=(-7, 0, 4), chest=(-10, 0, 6),
              neck=(-8, 0, 0), head=(-18, 0, 12), hips_loc=(0, 0.05, -0.02))),
    (0.18, _p(spine=(-4, 0, 2), chest=(-6, 0, 3), head=(-8, 0, 6), hips_loc=(0, 0.03, -0.01))),
    (0.417, None),
])

_SPLAY = _arms((-0.85, -0.05, 0.5), (-0.95, -0.05, 0.3), (0.85, -0.05, 0.5), (0.95, -0.05, 0.3))
DEATH = (1.25, [
    (0.0, None),
    (0.15, _p(_arms((-0.5, 0.2, -0.8), (-0.5, -0.2, -0.8)), chest=(-14, 0, 6), spine=(-4, 0, 0),
              head=(-20, 0, 10))),
    (0.45, _p(_arms((-0.6, -0.3, -0.75), (-0.6, -0.5, -0.6), (0.6, -0.3, -0.75), (0.6, -0.5, -0.6)),
              hips=(-8, 0, 0), spine=(14, 0, 0), chest=(8, 0, 0), head=(14, 0, 8),
              thigh_L=(-55, 0, 0), shin_L=(95, 0, 0), foot_L=(-40, 0, 0),
              thigh_R=(-50, 0, 0), shin_R=(90, 0, 0), foot_R=(-40, 0, 0),
              hips_loc=(0, 0.08, -0.35))),
    (0.8, _p(_arms((-0.8, 0.0, -0.1), (-0.9, -0.1, 0.1), (0.8, 0.0, -0.1), (0.9, -0.1, 0.1)),
             hips=(-55, 0, 0), spine=(-4, 0, 0), head=(-6, 0, 10),
             thigh_L=(-55, 0, 0), shin_L=(70, 0, 0), foot_L=(-20, 0, 0),
             thigh_R=(-45, 0, 0), shin_R=(60, 0, 0), foot_R=(-20, 0, 0),
             hips_loc=(0, 0.25, -0.6))),
    (1.04, _p(_SPLAY, hips=(-93, 0, 0), spine=(0, 0, 0), head=(-4, 0, 22), neck=(0, 0, 6),
              thigh_L=(-14, 0, 6), shin_L=(22, 0, 0), foot_L=(30, 0, 0),
              thigh_R=(-6, 0, -8), shin_R=(10, 0, 0), foot_R=(30, 0, 0),
              hips_loc=(0, 0.3, -0.78))),
    (1.14, _p(_SPLAY, hips=(-88, 0, 0), head=(-2, 0, 22), neck=(0, 0, 6),
              thigh_L=(-16, 0, 6), shin_L=(26, 0, 0), foot_L=(30, 0, 0),
              thigh_R=(-8, 0, -8), shin_R=(12, 0, 0), foot_R=(30, 0, 0),
              hips_loc=(0, 0.3, -0.74))),
    (1.25, _p(_SPLAY, hips=(-90, 0, 0), head=(-2, 0, 24), neck=(0, 0, 6),
              thigh_L=(-15, 0, 6), shin_L=(24, 0, 0), foot_L=(30, 0, 0),
              thigh_R=(-7, 0, -8), shin_R=(11, 0, 0), foot_R=(30, 0, 0),
              hips_loc=(0, 0.3, -0.76))),
])

# ---- cutscene clips (docs/BLENDER_ASSETS.md P1-B: the rescue and the homecoming) ---------------------
#
# The same for every style: the cutscenes stage them. All in place; loops close. Death's end pose (lying on
# the back: hips -90° on X, 0.3 m back, 0.76 m down) is where Dragged and Lie_Rest start, so they blend in.

_DEATH_HIPS = (-90, 0, 0)
_DEATH_LOC = (0, 0.3, -0.76)


def _drag_arms(pull):
    """Both hands low in front, close to the midline (~0.4 m apart), as if holding someone under the arms;
    `pull` (0..1) draws them in towards the body. (The chest is pitched ~50° forward: these directions are
    in its frame, so "straight down" is about (0, -0.77, -0.64).)"""
    return {"upperarm_R": ("a", (-0.04, -0.95 + 0.1 * pull, -0.3)), "forearm_R": ("a", (0.02, -0.95, -0.25)),
            "upperarm_L": ("a", (0.04, -0.95 + 0.1 * pull, -0.3)), "forearm_L": ("a", (-0.02, -0.95, -0.25)),
            "hand_R": ("r", (-20, 0, 0)), "hand_L": ("r", (-20, 0, 0))}


def drag_pull(t, T, plan, style="male"):
    """Walking backward, bent at the waist, hauling: two short, effortful steps a cycle."""
    ph = TAU * t / T
    c = math.cos(ph)
    heave = max(0.0, math.cos(2 * ph))          # a heave on each step
    p = _drag_arms(heave)
    p["hips_loc"] = (0, 0.03 * heave, -0.19 - 0.02 * heave)
    p["hips"] = ("r", (14, 0, 4 * c))
    p["spine"] = ("r", (22 - 4 * heave, 0, -3 * c))
    p["chest"] = ("r", (14 - 3 * heave, 0, -4 * c))
    p["neck"] = ("r", (-22, 0, 0))
    p["head"] = ("r", (-12 + 4 * heave, 0, 0))
    for side, off in (("L", 0.0), ("R", math.pi)):
        q = ph + off
        th = 14 * math.cos(q)                   # backward: the reverse of the walk (+X: the leg behind)
        swing = max(0.0, math.sin(q))           # lifting while it reaches back
        sh = 30 + 26 * swing ** 1.5             # knees stay bent under the load
        p[f"thigh_{side}"] = ("r", (-28 + th - 8 * swing, 0, 0))
        p[f"shin_{side}"] = ("r", (sh, 0, 0))
        p[f"foot_{side}"] = ("r", (-(-28 + th - 8 * swing + sh) * 0.9 + 6 * swing, 0, 0))
        p[f"toe_{side}"] = ("r", (8 * swing, 0, 0))
    return p


def dragged(t, T, plan, style="male"):
    """On the back, the shoulders lifted (held under the arms, ~0.5 m behind the head), arms limp and raised,
    heels on the ground, the head lolling."""
    ph = TAU * t / T
    s, s2 = math.sin(ph), math.sin(2 * ph)
    p = {"hips": ("r", (-60 + 1.5 * s2, 2 * s, 0)), "hips_loc": (0, 0.3, -0.67 + 0.01 * s2),
         "spine": ("r", (8, 0, 2 * s)), "chest": ("r", (14 + 1.5 * s2, 0, 0)),
         "neck": ("r", (-28 + 6 * math.sin(ph + 1), 0, 10 * s)), "head": ("r", (-20 + 8 * math.sin(ph + 1.4), 6 * s, 18 * s)),
         # The arms up and back over the rescuers' arms, hanging from the armpits.
         "upperarm_R": ("a", (-0.55, 0.15, 0.82)), "forearm_R": ("a", (-0.35, -0.55, 0.75)),
         "upperarm_L": ("a", (0.55, 0.15, 0.82)), "forearm_L": ("a", (0.35, -0.55, 0.75)),
         "hand_R": ("r", (30, 0, 0)), "hand_L": ("r", (30, 0, 0))}
    for side, off in (("L", 0.0), ("R", 1.9)):
        b = max(0.0, math.sin(2 * ph + off)) ** 3          # the heels bump over the road
        p[f"thigh_{side}"] = ("r", (-17 - 4 * b, 4 if side == "L" else -4, 0))
        p[f"shin_{side}"] = ("r", (4 + 6 * b, 0, 0))
        p[f"foot_{side}"] = ("r", (-8, 0, 0))
    return p


def aim_pistol(t, T, plan, style="male"):
    """Two-handed pistol aim, held: Shoot_Pistol's aim at full extension, breathing."""
    b = math.sin(TAU * 2 * t / T)
    sw = math.sin(TAU * t / T)
    p = base_pose(plan, style)
    # Isosceles: both arms converge on the centreline, the hands together ~0.55 m out at shoulder height.
    p.update(_arms((0.25, -0.95, 0.05 + 0.01 * b), (0.15, -1, 0.05 + 0.01 * b),
                   (-0.25, -0.95, 0.0 + 0.01 * b), (-0.35, -0.95, 0.05 + 0.01 * b)))
    p["hand_R"] = ("f", (0.1, -0.5, -0.86), (0.05, -1, 0.06 + 0.01 * b))   # the socket down the barrel
    p["hand_L"] = ("f", (-0.35, -0.45, -0.82), (0, -1, 0.06))             # cupping the right
    p["chest"] = ("r", (1.5 * b, 0, sw))
    p["spine"] = ("r", (2, 0, 4))
    p["neck"] = ("r", (2, 0, -6))
    p["head"] = ("r", (4, 0, -8))
    p["thigh_L"] = ("r", (-8, 0, 0))
    p["shin_L"] = ("r", (6, 0, 0))
    p["thigh_R"] = ("r", (6, 0, 0))
    p["hips_loc"] = (0, 0, -0.015 - 0.004 * b)
    return p


# Lie_Rest (designer, 2026-12-20: "less repetitive and weird in fast forward"): the homecoming plays it four times
# over (36 s in 9 s) through three days of time lapse, so it is no longer a quick loop of breaths and head turns but
# three long, still rests with a slow turn between each: on the back, an arm across the chest; turned onto the right
# shoulder, a knee drawn up; on the back again, an arm over the eyes; then back to the start. Barely any breathing
# (sped up, breaths read as panting).
_LIE_BASE = {"hips_loc": _DEATH_LOC, "neck": ("r", (14, 0, 0)), "foot_L": ("r", (32, 0, 0)), "foot_R": ("r", (30, 0, 0))}
_LIE_POSES = [
    # On the back, the right arm across the chest, head straight.
    {"hips": ("r", (_DEATH_HIPS[0], 0, 0)), "spine": ("r", (0, 0, 0)), "chest": ("r", (0, 0, 0)), "head": ("r", (6, 0, 4)),
     "upperarm_R": ("a", (-0.28, -0.32, -0.9)), "forearm_R": ("a", (1, -0.35, 0.25)), "hand_R": ("r", (0, 0, 10)),
     "upperarm_L": ("a", (0.3, 0.05, -1)), "forearm_L": ("a", (0.2, -0.25, -1)), "hand_L": ("r", (-10, 0, 0)),
     "thigh_L": ("r", (-3, 0, 2)), "shin_L": ("r", (6, 0, 0)), "thigh_R": ("r", (-2, 0, -3)), "shin_R": ("r", (4, 0, 0))},
    # Half turned toward his right side, the head on that cheek, the left knee drawn up, the left arm over his ribs.
    {"hips": ("r", (_DEATH_HIPS[0], 18, 0)), "spine": ("r", (0, 8, 0)), "chest": ("r", (0, 8, 0)), "head": ("r", (8, 0, -34)),
     "upperarm_R": ("a", (-0.15, -0.2, -1)), "forearm_R": ("a", (0.3, -0.3, -0.9)), "hand_R": ("r", (0, 0, 0)),
     "upperarm_L": ("a", (0.28, -0.32, -0.9)), "forearm_L": ("a", (-1, -0.35, 0.25)), "hand_L": ("r", (0, 0, -10)),
     "thigh_L": ("r", (-38, 0, -6)), "shin_L": ("r", (62, 0, 0)), "thigh_R": ("r", (-6, 0, -2)), "shin_R": ("r", (10, 0, 0))},
    # On the back again, the left forearm across the eyes, the right hand at his side, legs crossed at the ankle.
    {"hips": ("r", (_DEATH_HIPS[0], -4, 0)), "spine": ("r", (0, -2, 0)), "chest": ("r", (0, -2, 0)), "head": ("r", (2, 0, 16)),
     "upperarm_R": ("a", (0.25, 0.05, -1)), "forearm_R": ("a", (0.15, -0.2, -1)), "hand_R": ("r", (-10, 0, 0)),
     "upperarm_L": ("a", (0.6, -0.35, 0.7)), "forearm_L": ("a", (-0.95, -0.3, -0.05)), "hand_L": ("r", (0, 0, -20)),
     "thigh_L": ("r", (-2, 0, -4)), "shin_L": ("r", (3, 0, 0)), "thigh_R": ("r", (-4, 0, 6)), "shin_R": ("r", (5, 0, 0))},
]


def _lerp_pose(a, b, u):
    out = {}
    for k in a:
        (ka, va), (kb, vb) = a[k], b[k]
        out[k] = (ka, tuple(x + (y - x) * u for x, y in zip(va, vb)))
    return out


def lie_rest(t, T, plan, style="male"):
    """Laid up on the cot through the time lapse: three long rests and a slow turn between each (see above)."""
    n = len(_LIE_POSES)
    u = (t / T) * n                              # which rest, and how far through it
    k = int(u) % n
    f = u - int(u)
    turn = 0.78                                  # each rest holds still for 78% of its share, then turns
    w = 0.0 if f < turn else (f - turn) / (1 - turn)
    w = w * w * (3 - 2 * w)
    p = _lerp_pose(_LIE_POSES[k], _LIE_POSES[(k + 1) % n], w)
    b = math.sin(TAU * 9 * t / T)                # nine slow breaths, faint
    _add(p, "chest", (0.6 * b, 0, 0))
    _add(p, "spine", (0.3 * b, 0, 0))
    p.update(_LIE_BASE)
    return p


def stumble_walk(t, T, plan, style="male"):
    """Weak and unsteady: a hand pressed to the ribs, short uneven steps, a lurch every second step (as the
    weight lands on the right foot), the head down."""
    g = dict(GAITS[("male", "Walk")], thigh=15, knee=34, stance=10, bob=0.012, lean=10, arm=6, bend=20,
             heel=4, chest=2, spine=1, hips=4)
    p = _gait(t, T, plan, "male", g)
    ph = TAU * t / T
    lurch = max(0.0, -math.cos(ph)) ** 2        # the right foot's stance
    p["hips_loc"] = (-0.035 * lurch + 0.012 * math.cos(ph), 0, p["hips_loc"][2] - 0.035 * lurch)
    _add(p, "hips", (0, -6 * lurch, 0))
    _add(p, "spine", (8 + 4 * lurch, 5 * lurch, 0))
    _add(p, "chest", (4, 3 * lurch, 0))
    _add(p, "neck", (14 + 6 * lurch, 0, 0))
    _add(p, "head", (12 + 6 * lurch, -4 * lurch, 0))
    # The right hand pressed to the ribs, the elbow out; the left arm hanging loose (no light now).
    p["upperarm_R"] = ("a", (-0.5, 0.15, -0.85))
    p["forearm_R"] = ("a", (0.75, -0.55, 0.25))
    p["hand_R"] = ("r", (0, 0, 25))
    c = math.cos(ph)
    p["upperarm_L"] = ("a", (0.22, 0.04 + 0.12 * c, -1))
    p["forearm_L"] = ("a", (0.12, -0.25 + 0.12 * c, -1))
    p["hand_L"] = ("r", (-6, 0, 0))
    return p


_GUARD = _p(_arms((-0.45, -0.55, -0.35), (0.35, -0.45, 0.85), (0.45, -0.55, -0.35), (-0.35, -0.45, 0.85)),
            hips=(0, 0, -28), spine=(-4, 0, -24), chest=(-6, 0, -30), neck=(0, 0, -20), head=(-6, 0, -24),
            thigh_L=(-14, 0, 0), shin_L=(14, 0, 0), thigh_R=(8, 0, 0), hips_loc=(0.02, 0.04, -0.03))
STARTLE = (0.417, [
    (0.0, None),
    (0.1, _p(_arms((-0.3, -0.2, -0.9), (0.1, -0.6, -0.6)), hips=(0, 0, -6), spine=(-6, 0, -6),
             chest=(-8, 0, -10), head=(-8, 0, -22), hips_loc=(0, 0.02, 0.0))),
    (0.28, _GUARD),
    (0.417, _GUARD),
])

# The light raised to shoulder height, swept once across the ground ahead (left to right), held.
_LIGHT_UP = {"upperarm_L": ("a", (0.32, -0.88, -0.12)), "forearm_L": ("a", (0.0, -1, 0.02))}
FLASHLIGHT = (1.0, [
    (0.0, None),
    (0.3, _p(_LIGHT_UP, {"hand_L": ("f", (0.0, -1, 0.0), (0.45, -1, -0.45))}, chest=(0, 0, 10), head=(4, 0, 12))),
    (0.62, _p(_LIGHT_UP, {"hand_L": ("f", (-0.1, -1, 0.0), (-0.45, -1, -0.45))}, chest=(0, 0, -14),
              head=(6, 0, -18))),
    (0.85, _p(_LIGHT_UP, {"hand_L": ("f", (0.0, -1, 0.0), (0.0, -1, -0.42))}, chest=(0, 0, 0), head=(6, 0, 0))),
    (1.0, _p(_LIGHT_UP, {"hand_L": ("f", (0.0, -1, 0.0), (0.0, -1, -0.42))}, chest=(0, 0, 0), head=(6, 0, 0))),
])

# Down on the right knee beside someone lying in front, two fingers of the right hand to the neck.
_KNEEL = _p(_arms((-0.12, -0.72, -0.68), (0.05, -0.55, -0.83)), {"hand_R": ("r", (-25, 0, 0))},
            hips=(-6, 0, 0), spine=(24, 0, 0), chest=(16, 0, 0), neck=(6, 0, 0), head=(22, 0, 0),
            thigh_L=(-82, 0, 0), shin_L=(84, 0, 0), foot_L=(-2, 0, 0),
            thigh_R=(4, 0, 0), shin_R=(92, 0, 0), foot_R=(26, 0, 0), toe_R=(40, 0, 0),
            hips_loc=(0, 0.06, -0.46))
_HALF_KNEEL = _p(_arms((-0.2, -0.45, -0.88), (0.0, -0.5, -0.86)),
                 hips=(-4, 0, 0), spine=(14, 0, 0), chest=(8, 0, 0), head=(14, 0, 0),
                 thigh_L=(-55, 0, 0), shin_L=(70, 0, 0), foot_L=(-15, 0, 0),
                 thigh_R=(-20, 0, 0), shin_R=(70, 0, 0), foot_R=(-10, 0, 0), hips_loc=(0, 0.04, -0.24))
KNEEL_CHECK = (1.25, [(0.0, None), (0.45, _HALF_KNEEL), (0.85, _KNEEL), (1.0, _KNEEL),
                      (1.25, {**_KNEEL, "hand_R": ("r", (-30, 0, 4))})])
KNEEL_RISE = (0.833, [(0.0, {**_KNEEL, "hand_R": ("r", (-30, 0, 4))}), (0.4, _HALF_KNEEL), (0.833, None)])

PRESS = (0.833, [
    (0.0, None),
    (0.3, _p(_arms((-0.12, -0.85, -0.3), (0.05, -1, 0.12)), {"hand_R": ("r", (-15, 0, 0))}, chest=(2, 0, 6),
             head=(4, 0, 4))),
    (0.42, _p(_arms((-0.1, -0.92, -0.25), (0.04, -1, 0.08)), {"hand_R": ("r", (-25, 0, 0))}, chest=(4, 0, 8),
              head=(4, 0, 4), hips_loc=(0, -0.02, 0))),
    (0.55, _p(_arms((-0.12, -0.85, -0.3), (0.05, -1, 0.12)), {"hand_R": ("r", (-15, 0, 0))}, chest=(2, 0, 6),
              head=(4, 0, 4))),
    (0.833, None),
])

CUTSCENE_LOOPS = {"Drag_Pull": drag_pull, "Dragged": dragged, "Aim_Pistol": aim_pistol, "Lie_Rest": lie_rest,
                  "Stumble_Walk": stumble_walk}
CUTSCENE_ONE_SHOTS = {"Startle_Turn": STARTLE, "Flashlight_Raise": FLASHLIGHT, "Kneel_Check": KNEEL_CHECK,
                      "Kneel_Rise": KNEEL_RISE, "Press_Button": PRESS}

# Clips keyed every `step` frames, not every frame (linear between): Lie_Rest is 36 s of mostly still poses.
KEY_STEP = {"Lie_Rest": 6}
LOOPS = {"Idle": idle, "Walk": walk, "Run": run, **CUTSCENE_LOOPS}
ONE_SHOTS = {
    "Attack_Close": SWING, "Melee_Swing": SWING, "Melee_Stab": STAB, "Shoot_Pistol": PISTOL,
    "Shoot_Long": LONG, "Attack_Ranged": LONG, "Reload": RELOAD, "Throw": THROW, "Cast": CAST,
    "Use": USE, "Hit": HIT, "Death": DEATH, **CUTSCENE_ONE_SHOTS,
}
ABILITY = CAST          # a monster's card ability with no motion of its own: a lunge forward


def _ease(t):
    return t * t * (3 - 2 * t)


def _keyed_times(keys, nominal, length, hit):
    """Seconds for each key, stretched to the clip's length with the "H" key on `hit`."""
    h_nom = next((nominal * 0.4 for k, _ in keys if k == "H"), None)
    out = []
    for k, _ in keys:
        k = h_nom if k == "H" else k
        if h_nom is None or hit is None:
            out.append(k * length / nominal)
        elif k <= h_nom:
            out.append(k * hit / h_nom)
        else:
            out.append(hit + (k - h_nom) * (length - hit) / (nominal - h_nom))
    return out


def _with_base(pose, base):
    full = dict(base)
    full.update(pose or {})
    return full


# ---- keying ---------------------------------------------------------------------------------

def _clear(action, rig):
    from bpy_extras import anim_utils
    slot = rig.animation_data.action_slot
    cb = anim_utils.action_get_channelbag_for_slot(action, slot)
    if cb:
        for fc in list(cb.fcurves):
            cb.fcurves.remove(fc)


def _key(rig, solved, frame, prev):
    for name, (q, loc) in solved.items():
        pb = rig.pose.bones[name]
        if name in prev and prev[name].dot(q) < 0:       # stay on the same side: no flips
            q = -q
        prev[name] = q
        pb.rotation_quaternion = q
        pb.keyframe_insert("rotation_quaternion", frame=frame, group=name)
        if loc is not None:
            pb.location = loc
            pb.keyframe_insert("location", frame=frame, group=name)


def animate(rig, verbose=True, style=None):
    """Key every clip. style (investigators): "male", "female" or "tactical"; default rig["anim_style"],
    else "male". Stored on the rig as `anim_style`; Walk and Run take the style's length, and `stride` /
    `stride_run` are measured from the feet."""
    plan = rig.get("plan", "investigator")
    if plan not in ("investigator", "biped"):
        raise ValueError(f"make_test_anims.py knows the investigator and biped plans, not {plan!r}")
    style = style or rig.get("anim_style") or "male"
    if style not in STYLES:
        raise ValueError(f"style must be one of {STYLES}")
    if plan == "investigator":
        rig["anim_style"] = style
    R = Rig(rig)
    for pb in rig.pose.bones:
        for con in pb.constraints:          # FK clips: IK would pin the feet to their rest targets
            if con.type in ("IK", "COPY_ROTATION"):
                con.mute = True
    try:
        events = json.loads(rig.get("events", "{}"))
    except ValueError:
        events = {}
    rig.animation_data_create()
    base = base_pose(plan, style)
    done = []
    for act in [a for a in bpy.data.actions if a.use_fake_user]:
        if plan == "investigator" and act.name in STYLE_LENGTHS[style]:
            act.frame_start, act.frame_end = 1, 1 + round(STYLE_LENGTHS[style][act.name] * FPS)
        f0, f1 = int(act.frame_start), int(act.frame_end)
        length = (f1 - f0) / FPS
        rig.animation_data.action = act
        _clear(act, rig)
        prev = {}
        if act.name in LOOPS:
            fn = LOOPS[act.name]
            first = R.solve(fn(0.0, length, plan, style))
            step = KEY_STEP.get(act.name, 1)
            for f in range(f0, f1, step):
                _key(rig, R.solve(fn((f - f0) / FPS, length, plan, style)), f, prev)
            # Close the loop exactly: the last frame is the first pose.
            _key(rig, first, f1, prev)
            if act.name in PLANTED:
                _plant(rig, f0, f1)
        else:
            nominal, keys = ONE_SHOTS.get(act.name, ABILITY)
            hit = events.get(act.name, {}).get("hit")
            times = _keyed_times(keys, nominal, length, hit)
            solved = [R.solve(_with_base(p, base)) for _, p in keys]
            for f in range(f0, f1 + 1):
                t = (f - f0) / FPS
                i = max(0, min(len(times) - 2, next((j for j in range(len(times) - 1)
                                                     if t < times[j + 1]), len(times) - 2)))
                u = _ease(max(0.0, min(1.0, (t - times[i]) / max(1e-6, times[i + 1] - times[i]))))
                a, b = solved[i], solved[i + 1]
                pose = {}
                for n in a:
                    qa, la = a[n]
                    qb, lb = b[n]
                    if qa.dot(qb) < 0:
                        qb = -qb
                    pose[n] = (qa.slerp(qb, u), la.lerp(lb, u) if la is not None else None)
                _key(rig, pose, f, prev)
        if plan == "investigator":
            ground(rig, f0, f1, KEY_STEP.get(act.name, 1))
        for fc in _fcurves(act, rig):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
        done.append((act.name, length))
    if plan == "investigator":
        # How far one cycle carries the figure, from the feet, so they don't slide in the game.
        rig["stride"] = _stride(rig, bpy.data.actions["Walk"])
        if "Run" in bpy.data.actions:
            rig["stride_run"] = _stride(rig, bpy.data.actions["Run"])
        for clip, prop in (("Drag_Pull", "stride_drag"), ("Stumble_Walk", "stride_stumble")):
            if clip in bpy.data.actions:
                rig[prop] = _stride(rig, bpy.data.actions[clip])
    rig.animation_data.action = bpy.data.actions.get("Idle")
    bpy.context.scene.frame_set(1)
    if verbose:
        for name, length in done:
            print(f"ANIMATED {name} {length:.3f} s")
        print(f"STYLE {style} stride {rig.get('stride')} stride_run {rig.get('stride_run')}")
    return done


# Gaits whose hips drop further than their bent knees take up (the drag's crouch, the stumble's lurch): keyed as
# posed, the feet went below the ground (designer, 2026-12-20: "the road surface swallows their feet"; Drag_Pull's
# by 19 cm). `_plant` lifts the hips each frame so the lower foot stands exactly on the ground.
PLANTED = {"Drag_Pull", "Stumble_Walk"}


def _plant(rig, f0, f1):
    """Each frame: how far the lower foot is below where it stands at rest (the ankle and the toe tip, whichever is
    lower), and the hips raised (or lowered) by that, so that foot is on the ground."""
    bones = rig.data.bones
    hips = rig.pose.bones["hips"]
    rest_q = bones["hips"].matrix_local.to_quaternion()
    marks = [(bones[f"foot_{s}"].head_local.z, f"foot_{s}", "head") for s in "LR"]
    marks += [(bones[f"toe_{s}"].tail_local.z, f"toe_{s}", "tail") for s in "LR"]
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        below = min(getattr(rig.pose.bones[n], end).z - z0 for z0, n, end in marks)
        if abs(below) < 1e-4:
            continue
        hips.location = hips.location + rest_q.inverted() @ Vector((0, 0, -below))
        hips.keyframe_insert("location", frame=f, group="hips")


# Ground contact for every clip (designer, 2026-12-20: "did you find any other animations that make the model sink?"):
# posed as written, a lunge or a kneel drove the toes 4-18 cm into the road, a fall the feet 14 cm. `ground` runs over
# each keyed frame: the ankle tips the ball of the foot up to the ground, the toes bend up off it (as toes do when you
# kneel), and whatever is still under (a heel, a fall) lifts the whole body by that much.
FOOT_BACK = 0.08     # the heel behind the ankle (m, on the 1.75 m rig; scaled with the hips): the soles as modelled
FOOT_HALF = 0.055    # half the sole's width at the ball (the heel and toes a little narrower)


def _contacts(rig):
    """Rest points of each sole on the ground (z 0), each carried by a bone: the heel and the ball (middle and both
    edges) by the foot, the toe tip (middle and edges) by the toe."""
    bones = rig.data.bones
    k = bones["hips"].head_local.z / 0.95
    out = {}
    for s in "LR":
        foot, toe = bones[f"foot_{s}"], bones[f"toe_{s}"]
        fx, fy, tx, ty = foot.head_local.x, foot.head_local.y, toe.head_local.x, toe.head_local.y
        tip = toe.tail_local
        out[s] = {
            "heel": [(f"foot_{s}", Vector((fx + dx * k, fy + FOOT_BACK * k, 0))) for dx in (-0.035, 0, 0.035)],
            "ball": [(f"foot_{s}", Vector((tx + dx * k, ty, 0))) for dx in (-FOOT_HALF, 0, FOOT_HALF)],
            "tip": [(f"toe_{s}", Vector((tip.x + dx * k, tip.y, 0))) for dx in (-0.04, 0, 0.04)],
        }
    return out


def _at(rig, bone, p):
    """Where a rest point carried by `bone` is now (armature space)."""
    return rig.pose.bones[bone].matrix @ rig.data.bones[bone].matrix_local.inverted() @ p


def _turn_up(rig, bone, points, limit=70.0, sign=None):
    """Turn `bone` about its own X axis, the way that raises the lowest of `points` (or `sign`: +1 for +X), until it
    is on the ground (or `limit` degrees). Returns True if it turned."""
    pb = rig.pose.bones[bone]
    q0 = pb.rotation_quaternion.copy()
    low = lambda: min(_at(rig, bone, p).z for p in points)   # noqa: E731
    z0 = low()
    if z0 >= -1e-4:
        return False
    if sign is None:
        _set_turn(rig, pb, q0, 5.0)
        sign = 1.0 if low() > z0 else -1.0
    z = lambda deg: _set_turn(rig, pb, q0, sign * deg) or low()   # noqa: E731
    lo, hi = 0.0, limit
    if z(hi) < 0:
        lo = hi
    else:
        for _ in range(16):
            mid = (lo + hi) / 2
            if z(mid) < 0:
                lo = mid
            else:
                hi = mid
        lo = hi
    _set_turn(rig, pb, q0, sign * lo)
    return True


def _set_turn(rig, pb, q0, deg):
    pb.rotation_quaternion = q0 @ Quaternion(Vector((1, 0, 0)), math.radians(deg))
    bpy.context.view_layer.update()


def _body_meshes(rig):
    """The figure's skinned meshes (none on the bare skill-clip rig), each with the vertices that aren't the feet's:
    a figure lying down rests on its head, hair or hat, which no bone point knows the size of."""
    out = []
    for o in rig.children:
        if o.type != "MESH" or "shadow" in o.name.lower() or not any(m.type == "ARMATURE" for m in o.modifiers):
            continue
        names = {g.index: g.name for g in o.vertex_groups}
        keep = []
        for v in o.data.vertices:
            if not v.groups:
                continue
            g = max(v.groups, key=lambda e: e.weight)
            if not names.get(g.group, "").startswith(("foot_", "toe_")):
                keep.append(v.index)
        out.append((o, keep))
    return out


def _body_low(meshes):
    """The lowest point of the body (not the feet) as posed now, in world z."""
    low = float("inf")
    deps = bpy.context.evaluated_depsgraph_get()
    for o, keep in meshes:
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        mw = ev.matrix_world
        for i in keep:
            z = (mw @ me.vertices[i].co).z
            if z < low:
                low = z
        ev.to_mesh_clear()
    return low


def ground(rig, f0, f1, step=1):
    """Every frame of the action on `rig`: nothing of the feet below the ground (see above), nor of the body where the
    rig carries its mesh. Keys what it changes."""
    if not all(f"{b}_{s}" in rig.pose.bones for b in ("foot", "toe") for s in "LR"):
        return 0
    pts = _contacts(rig)
    meshes = _body_meshes(rig)
    hips = rig.pose.bones["hips"]
    rest_q = rig.data.bones["hips"].matrix_local.to_quaternion()
    worst = 0.0
    for f in list(range(f0, f1 + 1, step)) + ([f1] if (f1 - f0) % step else []):
        bpy.context.scene.frame_set(f)
        for s in "LR":
            if _turn_up(rig, f"foot_{s}", [p for _, p in pts[s]["ball"]], limit=35.0):
                rig.pose.bones[f"foot_{s}"].keyframe_insert("rotation_quaternion", frame=f, group=f"foot_{s}")
            # (toes only bend up, +X, as at a walk's toe-off: curled under, as the kneel had them, they dug in)
            if _turn_up(rig, f"toe_{s}", [p for _, p in pts[s]["tip"]], limit=80.0, sign=1.0):
                rig.pose.bones[f"toe_{s}"].keyframe_insert("rotation_quaternion", frame=f, group=f"toe_{s}")
        below = min(_at(rig, b, p).z for s in "LR" for group in pts[s].values() for b, p in group)
        if meshes:
            below = min(below, (_body_low(meshes) - rig.matrix_world.translation.z) / max(1e-6, rig.matrix_world.to_scale().z))
        if below < -1e-4:
            worst = max(worst, -below)
            hips.location = hips.location + rest_q.inverted() @ Vector((0, 0, -below))
            hips.keyframe_insert("location", frame=f, group="hips")
            bpy.context.view_layer.update()
    return worst


def _stride(rig, act, bone="toe_L"):
    """How far a planted foot travels backwards in one cycle, times two (each foot is planted for about
    half of it): what the figure covers per cycle."""
    rig.animation_data.action = act
    ys = []
    for f in range(int(act.frame_start), int(act.frame_end) + 1):
        bpy.context.scene.frame_set(f)
        ys.append((rig.matrix_world @ rig.pose.bones[bone].head).y)
    return round(2 * (max(ys) - min(ys)), 3)


def _fcurves(act, rig):
    from bpy_extras import anim_utils
    cb = anim_utils.action_get_channelbag_for_slot(act, rig.animation_data.action_slot)
    return list(cb.fcurves) if cb else []


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_test_anims.py")
    ap.add_argument("--plan", choices=["investigator", "biped"],
                    help="build a fresh rig with make_rig.py first (else use the open file's `rig`)")
    ap.add_argument("--name")
    ap.add_argument("--height", type=float)
    ap.add_argument("--clips", default="")
    ap.add_argument("--placeholder", action="store_true", help="with --plan: add the blocky body")
    ap.add_argument("--blend", help="save the .blend here")
    ap.add_argument("--glb", help="export the figure here (gltf_settings.export_figure)")
    ap.add_argument("--style", choices=["male", "female", "tactical"],
                    help="investigators: the movement style (default: the rig's anim_style, else male)")
    a = ap.parse_args(argv)
    if a.plan:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        rig = make_rig.build(a.plan, a.name, a.height, [c for c in a.clips.split(",") if c],
                             placeholder=a.placeholder)
    else:
        rig = bpy.data.objects.get("rig")
        if rig is None:
            raise SystemExit("No object named `rig` in this file")
    animate(rig, style=a.style)
    if a.blend:
        os.makedirs(os.path.dirname(os.path.abspath(a.blend)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
        print(f"SAVED {os.path.abspath(a.blend)}")
    if a.glb:
        coll = rig.users_collection[0]
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        for o in coll.all_objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = rig
        os.makedirs(os.path.dirname(os.path.abspath(a.glb)), exist_ok=True)
        gltf_settings.export_figure(os.path.abspath(a.glb))
        print(f"EXPORTED {os.path.abspath(a.glb)} ({os.path.getsize(a.glb)} bytes)")


if __name__ == "__main__" and bpy.app.background:
    _cli()
