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
                frame = world.get(ARM_FRAME, wp)
                if spec[0] == "a":
                    cur = wp @ self.dir[n]
                    w = cur.rotation_difference(frame @ _n(spec[1])) @ wp
                else:   # "f": hand along dir, socket along socket_dir
                    rest = _frame(self.dir[n], self.socket_dir.get(n, Vector((0, -1, 0))))
                    tgt = _frame(frame @ _n(spec[1]), frame @ _n(spec[2]))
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

def base_pose(plan):
    """Standing: the investigator holds the flashlight forward in the left hand."""
    p = {
        "upperarm_R": ("a", (-0.3, 0.05, -1)),
        "forearm_R": ("a", (-0.12, -0.3, -1)),
    }
    if plan == "investigator":
        p.update({
            "upperarm_L": ("a", (0.4, -0.55, -0.75)),
            "forearm_L": ("a", (0.0, -1, 0.18)),
            "hand_L": ("f", (-0.25, -0.35, -0.9), (0, -1, 0.1)),
        })
    else:   # monster: both arms held forward, a little hunched
        p.update({
            "upperarm_R": ("a", (-0.35, -0.2, -1)),
            "forearm_R": ("a", (-0.15, -0.8, -0.6)),
            "upperarm_L": ("a", (0.35, -0.2, -1)),
            "forearm_L": ("a", (0.15, -0.8, -0.6)),
            "spine": ("r", (6, 0, 0)), "chest": ("r", (6, 0, 0)), "neck": ("r", (-6, 0, 0)),
        })
    return p


def _arm_swing(fwd_deg, bend_deg, side=-1, out=0.25):
    """Upper arm swung `fwd_deg` forward from hanging, forearm bent a further `bend_deg` forward."""
    a = math.radians(fwd_deg)
    b = math.radians(fwd_deg + bend_deg)
    return (("a", (side * out, -math.sin(a), -math.cos(a))),
            ("a", (side * out * 0.5, -math.sin(b), -math.cos(b))))


def _tail(p, t, period, amp=15):
    for i, n in enumerate(("tail_1", "tail_2", "tail_3")):
        p[n] = ("r", (4 * math.sin(TAU * t / period), 0, amp * math.sin(TAU * t / period - i * 0.9)))


# Loops: f(t, T, plan) -> pose. Built from sines with whole cycles over T, so frame 0 == frame T.

def idle(t, T, plan):
    p = base_pose(plan)
    b = math.sin(TAU * 2 * t / T)          # two breaths over the clip
    s = math.sin(TAU * t / T)              # one weight shift
    h = math.sin(TAU * t / T + 0.8)
    p["hips_loc"] = (0.025 * s, 0, -0.006 * abs(s))
    p["hips"] = ("r", (0, 3 * s, 0))
    hunch = 0 if plan == "investigator" else 6
    p["spine"] = ("r", (2 * b + hunch, -3 * s, 0))
    p["chest"] = ("r", (2.5 * b + hunch, 0, 0))
    p["neck"] = ("r", (-2 * b, 0, 8 * h))
    p["head"] = ("r", (0, 0, 14 * h))
    p["thigh_L"] = ("r", (0, -3 * s, 0))
    p["thigh_R"] = ("r", (0, -3 * s, 0))
    if plan == "investigator":
        p["forearm_L"] = ("a", (0.0, -1, 0.18 + 0.04 * b))
    if plan == "biped":
        _tail(p, t, T / 2, 12)
        p["jaw"] = ("r", (6 + 4 * b, 0, 0))
    return p


def _gait(t, T, plan, thigh, knee_swing, knee_stance, bob, lean, arm, arm_bend):
    ph = TAU * t / T
    p = base_pose(plan)
    c = math.cos(ph)
    p["hips_loc"] = (0, 0, -bob * math.cos(2 * ph))          # low on contact, high passing
    p["hips"] = ("r", (0, 0, 7 * c))                          # left hip forward with the left leg
    p["spine"] = ("r", (lean * 0.5 + (6 if plan != "investigator" else 0), 0, -4 * c))
    p["chest"] = ("r", (lean * 0.5, 0, -6 * c))
    p["neck"] = ("r", (-lean * 0.5, 0, 2 * c))
    p["head"] = ("r", (-lean * 0.3, 0, 2 * c))
    for side, off in (("L", 0.0), ("R", math.pi)):
        q = ph + off
        th = -thigh * math.cos(q)                             # -X swings the leg forward
        swing = max(0.0, math.sin(q - math.pi))               # 0..1 while the leg swings through
        stance = max(0.0, math.sin(2 * q)) if math.cos(q) > 0 else 0.0
        sh = knee_swing * swing ** 1.5 + knee_stance * stance
        p[f"thigh_{side}"] = ("r", (th, 0, 0))
        p[f"shin_{side}"] = ("r", (sh, 0, 0))
        p[f"foot_{side}"] = ("r", (-(th + sh) * 0.85 - 8 * swing, 0, 0))
        p[f"toe_{side}"] = ("r", (12 * max(0.0, -math.sin(q)) * (1 - swing), 0, 0))
    # Right arm counter-swings (forward with the left leg); a free left arm does the opposite.
    p["upperarm_R"], p["forearm_R"] = _arm_swing(arm * c, arm_bend + arm_bend * 0.5 * c, -1)
    if plan == "investigator":
        # The flashlight stays forward: only a small bob, the game adds its own aim.
        p["forearm_L"] = ("a", (0.0, -1, 0.18 + 0.05 * math.cos(2 * ph)))
    else:
        p["upperarm_L"], p["forearm_L"] = _arm_swing(-arm * c, arm_bend - arm_bend * 0.5 * c, 1)
        _tail(p, t, T, 20)
    return p


def walk(t, T, plan):
    return _gait(t, T, plan, thigh=25, knee_swing=55, knee_stance=12, bob=0.02, lean=3,
                 arm=20, arm_bend=15)


def run(t, T, plan):
    return _gait(t, T, plan, thigh=40, knee_swing=100, knee_stance=25, bob=0.035, lean=10,
                 arm=40, arm_bend=70)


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

PISTOL = (0.583, [
    (0.0, None),
    (0.2, _p(_arms((-0.12, -1, 0.06), (0, -1, 0.05)), chest=(0, 0, 10), head=(4, 0, -8))),
    ("H", _p(_arms((-0.12, -0.95, 0.3), (0, -0.8, 0.6)), chest=(-5, 0, 10), spine=(-3, 0, 0),
             head=(-4, 0, -8))),
    (0.33, _p(_arms((-0.12, -1, 0.08), (0, -1, 0.08)), chest=(0, 0, 10), head=(4, 0, -8))),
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

LOOPS = {"Idle": idle, "Walk": walk, "Run": run}
ONE_SHOTS = {
    "Attack_Close": SWING, "Melee_Swing": SWING, "Melee_Stab": STAB, "Shoot_Pistol": PISTOL,
    "Shoot_Long": LONG, "Attack_Ranged": LONG, "Reload": RELOAD, "Throw": THROW, "Cast": CAST,
    "Use": USE, "Hit": HIT, "Death": DEATH,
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


def animate(rig, verbose=True):
    plan = rig.get("plan", "investigator")
    if plan not in ("investigator", "biped"):
        raise ValueError(f"make_test_anims.py knows the investigator and biped plans, not {plan!r}")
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
    base = base_pose(plan)
    done = []
    for act in [a for a in bpy.data.actions if a.use_fake_user]:
        f0, f1 = int(act.frame_start), int(act.frame_end)
        length = (f1 - f0) / FPS
        rig.animation_data.action = act
        _clear(act, rig)
        prev = {}
        if act.name in LOOPS:
            fn = LOOPS[act.name]
            first = R.solve(fn(0.0, length, plan))
            for f in range(f0, f1):
                _key(rig, R.solve(fn((f - f0) / FPS, length, plan)), f, prev)
            # Close the loop exactly: the last frame is the first pose.
            _key(rig, first, f1, prev)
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
        for fc in _fcurves(act, rig):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
        done.append((act.name, length))
    rig.animation_data.action = bpy.data.actions.get("Idle")
    if verbose:
        for name, length in done:
            print(f"ANIMATED {name} {length:.3f} s")
    return done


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
    a = ap.parse_args(argv)
    if a.plan:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        rig = make_rig.build(a.plan, a.name, a.height, [c for c in a.clips.split(",") if c],
                             placeholder=a.placeholder)
    else:
        rig = bpy.data.objects.get("rig")
        if rig is None:
            raise SystemExit("No object named `rig` in this file")
    animate(rig)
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
