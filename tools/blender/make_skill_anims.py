"""Midnight Shift: the shared skill-clip library (Blender 5.3). docs/SKILL_ANIMATIONS.md.

One armature (the investigator plan at 1.78 m) and no mesh, carrying the skill and board-action clips that every
investigator plays: the game binds them to each figure by bone name and fits the hips' moves to its height
(src/render/characters.js `fitClips`). Exports public/models/investigators/skill-clips.glb (then compress it with
meshopt_glb.mjs, which also drops the channels that never move).

A clip is a list of key poses at seconds, eased between, every frame keyed (deform bones only, 24 fps, FK). Poses
use make_test_anims.py's spec (bone rotations, "a" aims and "f" hand holds, in the chest's frame) plus `reach`:
a hand put at a point (metres from the chest bone's head, +X the figure's left, -Y forward, +Z up) holding what it
holds along a direction, the arm solved to get it there (two-bone IK, the elbow towards a hint). Two-handed grips
are two reaches on one handle.

Each clip's `events` (rig custom property, JSON): `hit` (the blow lands / the effect fires), and optionally
`release` (a thrown thing leaves the hand) and `light` (a light comes on), in seconds from the clip's start.

  blender --background --factory-startup --python make_skill_anims.py -- [--only Swing_2H,Stab_1H] [--glb out.glb]
"""

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import make_rig  # noqa: E402
import make_test_anims as T  # noqa: E402

FPS = make_rig.FPS
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
GLB = os.path.join(REPO, "public", "models", "investigators", "skill-clips.glb")
HEIGHT = 1.78


def _n(v):
    return Vector(v).normalized()


class Arms:
    """The arms' geometry, read off the rig, for `reach`."""

    def __init__(self, rig):
        b = rig.data.bones
        c = b["chest"].head_local
        self.shoulder = {s: b[f"upperarm_{s}"].head_local - c for s in "LR"}
        self.l1 = {s: b[f"upperarm_{s}"].length for s in "LR"}
        self.l2 = {s: b[f"forearm_{s}"].length for s in "LR"}
        # Where the palm closes (the socket's head), along the hand bone from the wrist.
        self.grip = {s: (b[f"socket_hand_{s}"].head_local - b[f"hand_{s}"].head_local).length for s in "LR"}


ARMS = None   # set once the rig exists


def reach(side, at, holds=(0, -1, 0), hand=(0, -0.3, -1), elbow=None, twist=0.0):
    """The `side` hand ("R"/"L") at `at`, its socket (what it holds) along `holds`, the hand bone roughly along `hand`
    (made square to `holds`); the elbow bends towards `elbow` (default: down and out). `twist`: degrees the pose turns
    the torso to the figure's left (hips + spine + chest about Z): `at` and the directions are then given as if it
    hadn't turned (the target stays where it is while the shoulders turn)."""
    if twist:
        rz = Matrix.Rotation(math.radians(-twist), 3, "Z")
        at, holds, hand = rz @ Vector(at), rz @ Vector(holds), rz @ Vector(hand)
        elbow = tuple(rz @ Vector(elbow)) if elbow else None
    sd = _n(holds)
    hd = T._perp(hand, sd)
    wrist = Vector(at) - hd * ARMS.grip[side]
    s = ARMS.shoulder[side]
    l1, l2 = ARMS.l1[side], ARMS.l2[side]
    v = wrist - s
    d = max(1e-4, min(v.length, l1 + l2 - 1e-3))
    vn = v.normalized()
    a = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    hint = Vector(elbow or ((1 if side == "L" else -1) * 0.6, 0.15, -1))
    p = (hint - hint.dot(vn) * vn)
    p = p.normalized() if p.length > 1e-6 else Vector((0, 0, -1))
    u = vn * math.cos(a) + p * math.sin(a)
    elbow_at = s + u * l1
    f = (s + vn * d - elbow_at).normalized()
    return {f"upperarm_{side}": ("a", tuple(u)), f"forearm_{side}": ("a", tuple(f)), f"hand_{side}": ("f", tuple(hd), tuple(sd))}


def both(at, holds, gap=0.09, hand_r=(0, -0.4, -1), hand_l=(0, -0.4, -1), elbow_r=None, elbow_l=None, twist=0.0):
    """Two hands on one handle: the right at `at` holding it along `holds`, the left `gap` metres further down it."""
    sd = _n(holds)
    p = reach("R", at, holds, hand_r, elbow_r, twist)
    p.update(reach("L", tuple(Vector(at) - sd * gap), holds, hand_l, elbow_l, twist))
    return p


def P(*parts, **bones):
    return T._p(*parts, **bones)


# Legs, reused.
KNEEL_LEGS = T._p(**dict(thigh_L=(-82, 0, 0), shin_L=(84, 0, 0), foot_L=(-2, 0, 0), thigh_R=(4, 0, 0), shin_R=(92, 0, 0),
                  foot_R=(26, 0, 0), toe_R=(40, 0, 0), hips=(-6, 0, 0), hips_loc=(0, 0.06, -0.46)))
HALF_KNEEL_LEGS = T._p(**dict(thigh_L=(-55, 0, 0), shin_L=(70, 0, 0), foot_L=(-15, 0, 0), thigh_R=(-20, 0, 0),
                       shin_R=(70, 0, 0), foot_R=(-10, 0, 0), hips=(-4, 0, 0), hips_loc=(0, 0.04, -0.24)))
SQUAT_LEGS = T._p(**dict(thigh_L=(-50, 0, 0), shin_L=(100, 0, 0), foot_L=(-50, 0, 0), thigh_R=(-50, 0, 0), shin_R=(100, 0, 0),
                  foot_R=(-50, 0, 0), hips_loc=(0, 0.02, -0.29)))


# The left arm hanging at the side (clips that put the flashlight away and use only the right hand).
LEFT_DOWN = {"upperarm_L": ("a", (0.3, 0.05, -1)), "forearm_L": ("a", (0.14, -0.28, -1)), "hand_L": ("r", (0, 0, 0))}


# ---- the clips: name -> (length s, {events}, lambda: [(seconds, pose or None)]) ---------------------------------
# (Lambdas: `reach` needs the rig's arms, read when the clips are keyed.)

def swing_2h():
    """Bat swing: cocked over the right shoulder, hips lead, a flat arc through the front, wrapped over the left."""
    return [
        (0.0, None),
        (0.3, P(both((-0.29, 0.02, 0.14), (-0.22, 0.3, 0.93), hand_r=(0, -1, 0), hand_l=(0, -1, 0)),   # (out past the shoulder: the butt clears the chest)
                hips=(0, 0, -10), spine=(0, 0, -12), chest=(-4, 0, -30), neck=(0, 0, 14), head=(0, 0, 22),
                thigh_L=(-18, 0, 0), shin_L=(22, 0, 0), foot_L=(10, 0, 0), hips_loc=(0, 0.04, 0))),
        (0.45, P(both((-0.03, -0.53, -0.04), (0.4, -0.92, 0.04), hand_r=(0, 0, -1), hand_l=(0, 0, -1)),
                 hips=(0, 0, 14), spine=(6, 0, 10), chest=(6, 0, 20), neck=(0, 0, -10), head=(-4, 0, -16),
                 thigh_L=(-26, 0, 0), shin_L=(16, 0, 0), thigh_R=(12, 0, 0), hips_loc=(0, -0.07, -0.035))),
        (0.62, P(both((0.2, -0.2, 0.13), (0.72, 0.25, 0.65), hand_r=(0, -1, 0), hand_l=(0, -1, 0)),
                 hips=(0, 0, 22), spine=(4, 0, 18), chest=(2, 0, 34), neck=(0, 0, -14), head=(-4, 0, -30),
                 thigh_L=(-22, 0, 0), shin_L=(14, 0, 0), thigh_R=(14, 0, 0), foot_R=(-14, 0, 0),
                 hips_loc=(0, -0.07, -0.04))),
        (0.9, None),
    ]


def stab_1h():
    """Drawn back at the hip, a step in, a straight thrust at chest height with the point leading, pulled back."""
    step = dict(thigh_R=(-30, 0, 0), shin_R=(20, 0, 0), foot_R=(10, 0, 0), thigh_L=(12, 0, 0), hips_loc=(0, -0.12, -0.06))
    out = reach("R", (-0.08, -0.62, 0.14), (0.05, -1, 0.02), (0.1, -0.3, -1), twist=26)
    return [
        (0.0, None),
        (0.16, P(reach("R", (-0.27, 0.04, -0.02), (0.05, -1, 0.1), (0.2, 0.2, -1), elbow=(-0.6, 1, -0.3), twist=-24),
                 _lean(_tw(-24), chest=(-3, 0, 0)), hips_loc=(0, 0.04, 0))),
        (0.26, P(out, _lean(_tw(26), spine=(10, 0, 0)), **step)),
        (0.38, P(out, _lean(_tw(26), spine=(10, 0, 0)), **step)),
        (0.6, None),
    ]


def _pistol(up=0.0, back=0.0, tilt=0.04):
    at = (-0.03, -0.52 + back, 0.1 + up)
    p = reach("R", at, (0, -1, tilt), (0.1, -0.5, -0.86))
    p.update(reach("L", (at[0] + 0.035, at[1] + 0.03, at[2] - 0.05), (0, -1, tilt + 0.05), (-0.35, -0.45, -0.82)))
    return p


def shoot_pistol():
    """Both hands up to aim, the shot kicks the muzzle up, back on aim, down."""
    return [
        (0.0, None),
        (0.15, P(_pistol(), chest=(0, 0, 6), spine=(2, 0, 2), head=(4, 0, -4), thigh_L=(-8, 0, 0), shin_L=(6, 0, 0))),
        (0.21, P(_pistol(up=0.05, back=0.05, tilt=0.5), chest=(-5, 0, 6), spine=(-2, 0, 2), head=(-2, 0, -4),
                 thigh_L=(-8, 0, 0), shin_L=(6, 0, 0), hips_loc=(0, 0.015, 0))),
        (0.33, P(_pistol(), chest=(0, 0, 6), spine=(2, 0, 2), head=(4, 0, -4), thigh_L=(-8, 0, 0), shin_L=(6, 0, 0))),
        (0.6, None),
    ]


def present():
    """The holy thing (or the light) held out at full stretch towards the target, a step forward, held."""
    out = reach("R", (-0.06, -0.58, 0.16), (0, -0.7, 0.7), (0, -0.6, -0.8))
    return [
        (0.0, None),
        (0.3, P(reach("R", (-0.12, -0.24, 0.04), (0, -0.2, 1), (0, -0.6, -0.8)), LEFT_DOWN, chest=(-4, 0, -8),
                head=(-4, 0, 0))),
        (0.45, P(out, LEFT_DOWN, chest=(6, 0, 4), spine=(6, 0, 0), head=(-6, 0, 0), thigh_R=(-22, 0, 0), shin_R=(12, 0, 0),
                 thigh_L=(8, 0, 0), hips_loc=(0, -0.08, -0.03))),
        (0.7, P(reach("R", (-0.06, -0.57, 0.18), (0.03, -0.7, 0.7), (0, -0.6, -0.8)), LEFT_DOWN, chest=(6, 0, 3), spine=(6, 0, 0),
                head=(-6, 0, 0), thigh_R=(-22, 0, 0), shin_R=(12, 0, 0), thigh_L=(8, 0, 0), hips_loc=(0, -0.08, -0.03))),
        (0.9, None),
    ]


def hold_up():
    """The light raised high, over the head and a little forward, its beam (or flame) tipped out ahead rather than at
    the sky; the head tips up after it."""
    hi = reach("R", (-0.12, -0.26, 0.56), (0, -0.85, 0.52), (0, -0.2, 1), elbow=(-1, 0.2, 0))
    return [
        (0.0, None),
        (0.3, P(reach("R", (-0.16, -0.32, 0.22), (0, -0.9, 0.42), (0, -0.4, 1)), LEFT_DOWN, chest=(-2, 0, 0))),
        (0.45, P(hi, LEFT_DOWN, chest=(-6, 0, 0), spine=(-3, 0, 0), neck=(-6, 0, 0), head=(-14, 0, 0))),
        (0.75, P(hi, LEFT_DOWN, chest=(-6, 0, 0), spine=(-3, 0, 0), neck=(-6, 0, 0), head=(-12, 0, 6))),
        (0.9, None),
    ]


def _wrap(k):
    """Bandaging: the left forearm held across in front, the right hand circling it (k: 0..1 round the loop)."""
    c = Vector((-0.02, -0.36, -0.2))
    a = 2 * math.pi * k
    p = reach("L", tuple(c + Vector((0.12, 0, 0))), (-1, 0, 0.1), (-1, -0.2, 0), elbow=(1, 0.3, -0.6))
    p.update(reach("R", tuple(c + Vector((-0.03, -0.07 * math.cos(a), 0.07 * math.sin(a)))), (0, -1, 0), (0, -0.3, -1)))
    return p


def bandage():
    """Down on one knee, the left forearm across the chest, two turns of the bandage round it, tugged tight."""
    lean = T._p(spine=(10, 0, 0), chest=(6, 0, 0), neck=(4, 0, 0), head=(22, 0, 0))
    return [
        (0.0, None),
        (0.35, P(HALF_KNEEL_LEGS, _wrap(0.0), lean)),
        (0.55, P(KNEEL_LEGS, _wrap(0.0), lean)),
        (0.65, P(KNEEL_LEGS, _wrap(0.25), lean)),
        (0.75, P(KNEEL_LEGS, _wrap(0.5), lean)),
        (0.85, P(KNEEL_LEGS, _wrap(0.75), lean)),
        (0.95, P(KNEEL_LEGS, _wrap(1.0), lean)),
        (1.1, P(KNEEL_LEGS, _wrap(0.0), reach("R", (-0.3, -0.3, -0.18), (0, -1, 0), (-0.3, -0.3, -1)), lean)),
        (1.25, P(HALF_KNEEL_LEGS, _wrap(0.0), spine=(6, 0, 0), head=(10, 0, 0))),
        (1.4, None),
    ]


def _rummage(k):
    """Both hands low in front, sweeping in turn (k: which way)."""
    s = 1 if k else -1
    return T._arms((-0.12, -0.72 + 0.12 * s, -0.68), (0.05, -0.55, -0.83), (0.12, -0.72 - 0.12 * s, -0.68),
                   (-0.05, -0.55, -0.83))


def search_low():
    """Down on a knee at the spot, both hands rummaging, a look up, back up."""
    low = P(KNEEL_LEGS, spine=(26, 0, 0), chest=(16, 0, 0), neck=(6, 0, 0), head=(22, 0, 0))
    return [
        (0.0, None),
        (0.4, P(HALF_KNEEL_LEGS, _rummage(0), spine=(14, 0, 0), chest=(8, 0, 0), head=(14, 0, 0))),
        (0.6, P(low, _rummage(0), {"head": ("r", (22, 0, -10))})),
        (0.75, P(low, _rummage(1), {"head": ("r", (22, 0, 10))})),
        (0.9, P(low, _rummage(0), {"head": ("r", (22, 0, -6))})),
        (1.05, P(KNEEL_LEGS, _rummage(1), spine=(12, 0, 0), chest=(6, 0, 0), head=(-6, 0, 0))),
        (1.25, P(HALF_KNEEL_LEGS, spine=(8, 0, 0), head=(4, 0, 0))),
        (1.4, None),
    ]


def pick_up():
    """Bend at the knees and the waist, the right hand to the ground in front, lifted to the chest."""
    down = P(SQUAT_LEGS, T._arms((-0.1, -0.55, -0.83), (0.0, -0.5, -0.86)), spine=(28, 0, 0), chest=(18, 0, 0),
             neck=(4, 0, 0), head=(10, 0, 0))
    return [
        (0.0, None),
        (0.3, down),
        (0.45, P(down, {"hand_R": ("r", (-20, 0, 0))})),
        (0.68, P(reach("R", (-0.06, -0.3, -0.02), (0, -1, 0.3), (0, -0.4, -1)), spine=(4, 0, 0), head=(8, 0, 0))),
        (0.9, None),
    ]


# ---- Phase 2: the common attacks ----------------------------------------------------------------------------

def _tw(deg, hips=0.25, spine=0.3):
    """Turn the torso `deg` to the figure's left (+) or right (-), shared between the hips, spine and chest (the
    angle `reach(..., twist=deg)` expects)."""
    h, sp = deg * hips, deg * spine
    return {"hips": ("r", (0, 0, h)), "spine": ("r", (0, 0, sp)), "chest": ("r", (0, 0, deg - h - sp))}


def _lean(pose, **extra):
    """Merge bone rotations into a pose's own (adding to a turn already there)."""
    out = dict(pose)
    for k, v in extra.items():
        if k in out and out[k][0] == "r":
            a = out[k][1]
            out[k] = ("r", (a[0] + v[0], a[1] + v[1], a[2] + v[2]))
        else:
            out[k] = ("r", v)
    return out


def swing_1h():
    """One hand: wound up behind the right shoulder, a flat swing across the body, the follow-through."""
    return [
        (0.0, None),
        (0.24, P(_lean(_tw(-28), chest=(-4, 0, 0)), reach("R", (-0.32, 0.12, 0.26), (-0.2, 0.45, 0.87), (0, 0.6, -0.8),
                                                       twist=-28), thigh_L=(-14, 0, 0), shin_L=(12, 0, 0))),
        (0.34, P(_lean(_tw(14), spine=(8, 0, 0)), reach("R", (-0.02, -0.5, 0.06), (0.75, -0.65, 0.0), (0, -0.3, -1),
                                                      twist=14), thigh_L=(-26, 0, 0), shin_L=(16, 0, 0), thigh_R=(10, 0, 0),
                 hips_loc=(0, -0.06, -0.02))),
        (0.48, P(_lean(_tw(32), spine=(8, 0, 0)), reach("R", (0.24, -0.28, -0.06), (0.8, 0.35, -0.3), (0, -0.3, -1),
                                                      twist=32), thigh_L=(-24, 0, 0), shin_L=(14, 0, 0), thigh_R=(10, 0, 0),
                 hips_loc=(0, -0.06, -0.02))),
        (0.75, None),
    ]


def chop_overhead():
    """Both hands lift it over the head, up on the toes, chop down, the knees bend."""
    up = both((-0.03, 0.04, 0.5), (0, 0.45, 0.9), gap=0.12, hand_r=(0, 0.9, -0.4), hand_l=(0, 0.9, -0.4),
              elbow_r=(-1, 0.3, 0), elbow_l=(1, 0.3, 0))
    down = both((0.0, -0.5, -0.2), (0, -0.72, -0.69), gap=0.12, hand_r=(0, 0.8, -0.6), hand_l=(0, 0.8, -0.6))
    # (stopped short of the feet: on a short figure a long head would bury itself in a boot)
    legs = dict(thigh_L=(-26, 0, 0), shin_L=(44, 0, 0), foot_L=(-16, 0, 0), thigh_R=(-14, 0, 0), shin_R=(40, 0, 0),
                foot_R=(-24, 0, 0))
    return [
        (0.0, None),
        (0.42, P(up, chest=(-10, 0, 0), spine=(-4, 0, 0), head=(-6, 0, 0), foot_L=(18, 0, 0), foot_R=(18, 0, 0),
                 hips_loc=(0, 0.02, 0.025))),
        (0.55, P(down, spine=(24, 0, 0), chest=(12, 0, 0), head=(8, 0, 0), hips_loc=(0, -0.04, -0.12), **legs)),
        (0.75, P(down, spine=(22, 0, 0), chest=(10, 0, 0), head=(6, 0, 0), hips_loc=(0, -0.04, -0.12), **legs)),
        (1.0, None),
    ]


def _shoulder(back=0.0, up=0.0, tilt=0.0, tw=-30):
    """A long gun shouldered: the right hand on the wrist of the stock, the left under the fore-end, the barrel level
    forward at the cheek; the torso bladed `tw` to the right."""
    grip = Vector((-0.13, -0.31 + back, 0.2 + up))    # (the butt at the shoulder, not in it)
    sd = _n((0.04, -1, tilt))
    p = reach("R", tuple(grip), tuple(sd), (0.15, 0.25, -1), elbow=(-1, 0.3, -0.4), twist=tw)
    p.update(reach("L", tuple(grip + sd * 0.27 + Vector((0, 0, -0.05))), tuple(sd), (0.6, 0, -1), elbow=(0.3, 0, -1),
                   twist=tw))
    return p


def shoot_long():
    """Shoulder the gun, cheek to the stock, the shot, the shoulder rocks back, back on aim."""
    aim = _lean(_tw(-30), neck=(0, 0, 10), head=(8, 0, 16))
    legs = dict(thigh_L=(-12, 0, 0), shin_L=(10, 0, 0), thigh_R=(6, 0, 0))
    return [
        (0.0, None),
        (0.22, P(_shoulder(), aim, **legs)),
        (0.3, P(_shoulder(back=0.05, up=0.03, tilt=0.18), _lean(aim, chest=(-6, 0, 0)), hips_loc=(0, 0.02, 0), **legs)),
        (0.48, P(_shoulder(), aim, **legs)),
        (0.75, None),
    ]


def throw():
    """Overhand: the arm back over the shoulder, a step, the throw (`release`), the follow-through."""
    return [
        (0.0, None),
        (0.22, P(_lean(_tw(-30), chest=(-8, 0, 0)), reach("R", (-0.26, 0.24, 0.3), (-0.1, 0.4, 0.9), (0, 0.6, -0.8),
                                                       elbow=(-1, 0.3, -0.2), twist=-30), thigh_L=(-18, 0, 0),
                 shin_L=(14, 0, 0))),
        (0.3, P(_lean(_tw(10), spine=(6, 0, 0)), reach("R", (-0.12, -0.42, 0.32), (0, -1, 0.35), (0, -0.3, -1), twist=10),
                thigh_L=(-30, 0, 0), shin_L=(18, 0, 0), thigh_R=(10, 0, 0), hips_loc=(0, -0.08, -0.03))),
        (0.46, P(_lean(_tw(30), spine=(16, 0, 0), chest=(6, 0, 0)), reach("R", (0.12, -0.36, -0.22), (0.3, -0.6, -0.7),
                                                                      (0, -0.3, -1), twist=30),
                 thigh_L=(-30, 0, 0), shin_L=(18, 0, 0), thigh_R=(12, 0, 0), hips_loc=(0, -0.08, -0.04))),
        (0.75, None),
    ]


def _low_gun(tilt=-0.5, at=(-0.12, -0.28, -0.16)):
    sd = _n((0.25, -1, tilt))
    p = reach("R", at, tuple(sd), (0.2, 0.3, -1))
    return p, sd


def reload():
    """The gun down across the body, the left hand to the pocket, loads at the breech twice, snaps it shut."""
    g, sd = _low_gun()
    breech = tuple(Vector((-0.12, -0.28, -0.16)) + sd * 0.12 + Vector((0.02, 0, 0.03)))
    pocket = reach("L", (0.2, -0.02, -0.32), (0, -0.4, -1), (0, -0.2, -1))
    load = reach("L", breech, (0, -0.3, -1), (-0.3, -0.3, -1))
    g2, _ = _low_gun(tilt=0.0, at=(-0.1, -0.32, -0.08))
    look = dict(neck=(8, 0, 0), head=(16, 0, 6))
    return [
        (0.0, None),
        (0.25, P(g, load, **look)),
        (0.45, P(g, pocket, **look)),
        (0.65, P(g, load, **look)),
        (0.8, P(g, pocket, **look)),
        (0.95, P(g, load, **look)),
        (1.08, P(g2, reach("L", (-0.04, -0.5, -0.08), (0, -1, 0), (0.5, -0.2, -1)), head=(4, 0, 0))),
        (1.25, None),
    ]


def _nozzle(drop=0.0):
    at = Vector((-0.08, -0.34, -0.06 - drop))
    sd = _n((0.05, -1, -0.1))
    p = reach("R", tuple(at), tuple(sd), (0.15, 0.2, -1))
    p.update(reach("L", tuple(at + sd * 0.22 + Vector((0.085, 0.0, -0.03))), (-1, 0, 0), (0, -0.2, -1), elbow=(1, 0.2, -0.6)))
    return p                                    # (the left hand against the tank's side, out ahead of the grip)


def spray():
    """Braced, the nozzle at chest height, a sweep from the right to the left (the game draws the spray)."""
    legs = dict(thigh_L=(-18, 0, 0), shin_L=(16, 0, 0), thigh_R=(10, 0, 0), shin_R=(10, 0, 0), hips_loc=(0, -0.03, -0.03))
    return [
        (0.0, None),
        (0.24, P(_nozzle(), _lean(_tw(-22), spine=(6, 0, 0)), **legs)),
        (0.62, P(_nozzle(0.02), _lean(_tw(4), spine=(6, 0, 0)), **legs)),
        (0.84, P(_nozzle(), _lean(_tw(22), spine=(6, 0, 0)), **legs)),
        (1.0, None),
    ]


def _reversed_gun(fwd=0.0):
    """The long gun turned round: the barrel up past the right shoulder, the stock forward and low; the right hand on
    the wrist, the left up the barrel."""
    grip = Vector((-0.2, -0.14 - fwd, 0.06))          # (out to the right: the barrel clears the chest and arm)
    sd = _n((-0.22, 0.8, 0.52))
    p = reach("R", tuple(grip), tuple(sd), (0.3, -0.6, -0.5))
    p.update(reach("L", tuple(grip + sd * 0.26), tuple(sd), (0.5, -0.6, -0.3)))
    return p


def butt_strike():
    """The gun turned round, the stock driven forward in a short jab, back."""
    return [
        (0.0, None),
        (0.16, P(_reversed_gun(-0.04), _tw(-12), chest=(-4, 0, -12))),
        (0.27, P(_reversed_gun(0.24), _lean(_tw(12), spine=(12, 0, 0)), thigh_R=(-26, 0, 0), shin_R=(14, 0, 0),
                 thigh_L=(10, 0, 0), hips_loc=(0, -0.1, -0.03))),
        (0.38, P(_reversed_gun(0.2), _lean(_tw(10), spine=(10, 0, 0)), thigh_R=(-24, 0, 0), shin_R=(14, 0, 0),
                 thigh_L=(10, 0, 0), hips_loc=(0, -0.09, -0.03))),
        (0.6, None),
    ]


def _spear(at, tw=0.0, tilt=0.04):
    sd = _n((0.12, -1, tilt))
    p = reach("R", at, tuple(sd), (0.3, 0.3, -1), twist=tw)
    p.update(reach("L", tuple(Vector(at) + sd * 0.38), tuple(sd), (0.6, 0, -1), twist=tw))
    return p


def thrust_2h():
    """Spear grip, the rear hand at the hip; a lunge on the front foot, both arms drive it forward."""
    lunge = dict(thigh_L=(-42, 0, 0), shin_L=(38, 0, 0), foot_L=(4, 0, 0), thigh_R=(22, 0, 0), shin_R=(8, 0, 0),
                 hips_loc=(0, -0.16, -0.09))
    return [
        (0.0, None),
        (0.26, P(_spear((-0.17, 0.06, -0.2), tw=-18), _tw(-18), thigh_L=(-10, 0, 0), shin_L=(10, 0, 0))),
        (0.4, P(_spear((-0.08, -0.32, -0.06), tw=8), _lean(_tw(8), spine=(12, 0, 0)), **lunge)),
        (0.56, P(_spear((-0.08, -0.3, -0.07), tw=8), _lean(_tw(8), spine=(12, 0, 0)), **lunge)),
        (0.8, None),
    ]


def _chain(near=0.0):
    y = -0.46 + near
    p = reach("R", (-0.15, y, 0.1), (1, 0, 0), (0, -0.2, -1), elbow=(-1, 0.5 * near / 0.3, -0.5))
    p.update(reach("L", (0.15, y, 0.1), (-1, 0, 0), (0, -0.2, -1), elbow=(1, 0.5 * near / 0.3, -0.5)))
    return p


def choke():
    """A step in, the chain looped taut between the hands, both arms pull back hard."""
    step = dict(thigh_L=(-22, 0, 0), shin_L=(14, 0, 0), thigh_R=(8, 0, 0), hips_loc=(0, -0.1, -0.03))
    return [
        (0.0, None),
        (0.32, P(_chain(), spine=(6, 0, 0), **step)),
        (0.6, P(_chain(0.32), chest=(-10, 0, 0), spine=(-4, 0, 0), head=(-6, 0, 0), thigh_L=(-16, 0, 0),
                shin_L=(14, 0, 0), thigh_R=(14, 0, 0), shin_R=(10, 0, 0), hips_loc=(0, -0.02, -0.04))),
        (0.78, P(_chain(0.3), chest=(-8, 0, 0), spine=(-4, 0, 0), head=(-4, 0, 0), thigh_L=(-16, 0, 0),
                 shin_L=(14, 0, 0), thigh_R=(14, 0, 0), shin_R=(10, 0, 0), hips_loc=(0, -0.02, -0.04))),
        (1.0, None),
    ]


def _cutters(gap):
    sd = _n((0.0, -1, 0.05))
    p = reach("R", (-gap, -0.36, -0.06), tuple(sd), (0.2, 0.2, -1), elbow=(-1, 0.3, -0.6))
    p.update(reach("L", (gap, -0.36, -0.06), tuple(sd), (-0.2, 0.2, -1), elbow=(1, 0.3, -0.6)))
    return p


def clamp():
    """Both arms forward on the handles, wide, then squeezed together (the jaws close)."""
    return [
        (0.0, None),
        (0.24, P(_cutters(0.13), spine=(6, 0, 0))),
        (0.4, P(_cutters(0.035), spine=(10, 0, 0), chest=(4, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0))),
        (0.52, P(_cutters(0.04), spine=(10, 0, 0), chest=(4, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0))),
        (0.7, None),
    ]


def _sling(pull, tw=-24):
    p = reach("L", (0.03, -0.52, 0.3), (0, 0.15, 1), (0, -0.5, -0.4), elbow=(1, 0, -0.3), twist=tw)
    p.update(reach("R", pull, (0, -1, 0.1), (0, -0.3, -1), elbow=(-1, 0.3, 0), twist=tw))
    return p


def sling():
    """The slingshot out at arm's length in the left hand, the band drawn back to the cheek, let go."""
    aim = _lean(_tw(-24), neck=(0, 0, 10), head=(0, 0, 14))
    return [
        (0.0, None),
        (0.22, P(_sling((-0.04, -0.4, 0.3)), aim)),
        (0.46, P(_sling((-0.06, -0.08, 0.36)), aim)),
        (0.5, P(_sling((-0.14, 0.06, 0.34)), aim)),
        (0.62, P(_sling((-0.15, 0.04, 0.3)), aim)),
        (0.8, None),
    ]


def shoot_sky():
    """The arm straight up, the flare fired into the sky, the head follows it up."""
    up = reach("R", (-0.16, -0.06, 0.6), (0.02, -0.15, 1), (0.1, 0.9, 0.3), elbow=(-1, 0, 0))
    kick = reach("R", (-0.17, -0.02, 0.62), (0.02, 0.1, 1), (0.1, 0.9, 0.2), elbow=(-1, 0, 0))
    look = dict(neck=(-10, 0, 0), head=(-28, 0, 0), chest=(-4, 0, 0))
    return [
        (0.0, None),
        (0.34, P(up, **look)),
        (0.4, P(kick, **look)),
        (0.6, P(up, **look)),
        (0.8, None),
    ]


# ---- Phase 3: support and self --------------------------------------------------------------------------------

def _pair(r_at, l_at, holds_r, holds_l=None, hand_r=(0, -0.3, -1), hand_l=(0, -0.3, -1), elbow_r=None, elbow_l=None,
          twist=0.0):
    p = reach("R", r_at, holds_r, hand_r, elbow_r, twist)
    p.update(reach("L", l_at, holds_l or holds_r, hand_l, elbow_l, twist))
    return p


def pray():
    """Head bowed, the hands together at the chest (beads in them), a small bow."""
    hands = _pair((-0.025, -0.26, 0.0), (0.025, -0.26, 0.0), (0, -0.65, 0.76), (0, -0.65, 0.76), hand_r=(1, -0.3, 0.2),
                  hand_l=(-1, -0.3, 0.2), elbow_r=(-1, 0.2, -1), elbow_l=(1, 0.2, -1))
    # (what they hold tips out ahead of the hands: a crucifix or a bell stands clear of the other arm)
    return [
        (0.0, None),
        (0.35, P(hands, neck=(12, 0, 0), head=(16, 0, 0))),
        (0.7, P(hands, spine=(10, 0, 0), chest=(6, 0, 0), neck=(16, 0, 0), head=(22, 0, 0))),
        (0.95, P(hands, spine=(8, 0, 0), chest=(4, 0, 0), neck=(14, 0, 0), head=(20, 0, 0))),
        (1.2, None),
    ]


def cast_bolt():
    """The item drawn back by the shoulder, thrust out at arm's length; a jolt through the body as the spell leaves."""
    out = reach("R", (-0.08, -0.56, 0.12), (0, -1, 0.35), (0, -0.4, -1))
    return [
        (0.0, None),
        (0.3, P(reach("R", (-0.27, -0.2, 0.14), (0, -0.6, 0.8), (0, -0.4, -1), elbow=(-1, 0.6, -0.4)),
                _tw(-16), thigh_L=(-10, 0, 0), shin_L=(8, 0, 0))),
        (0.45, P(out, _lean(_tw(10), spine=(8, 0, 0)), thigh_L=(-24, 0, 0), shin_L=(14, 0, 0), thigh_R=(8, 0, 0),
                 hips_loc=(0, -0.07, -0.03))),
        (0.52, P(out, _lean(_tw(8), chest=(-6, 0, 0)), head=(-6, 0, 0), thigh_L=(-24, 0, 0), shin_L=(14, 0, 0),
                 thigh_R=(8, 0, 0), hips_loc=(0, -0.05, -0.03))),
        (0.62, P(out, _lean(_tw(8), spine=(6, 0, 0)), thigh_L=(-24, 0, 0), shin_L=(14, 0, 0), thigh_R=(8, 0, 0),
                 hips_loc=(0, -0.06, -0.03))),
        (0.8, None),
    ]


def read_aloud():
    """The book open in the left hand, the right hand raised, the head bent to read; a push of the right hand."""
    bk = reach("L", (0.05, -0.32, -0.04), (0, -0.55, 0.83), (-0.4, -0.2, -1), elbow=(1, 0.3, -1))
    raised = reach("R", (-0.26, -0.18, 0.34), (0, -0.2, 1), (0, 0.4, -1), elbow=(-1, 0.3, -0.5))
    push = reach("R", (-0.18, -0.48, 0.28), (0, -0.4, 1), (0, 0.6, -0.8))
    read = dict(neck=(12, 0, 0), head=(20, 0, 0))
    return [
        (0.0, None),
        (0.35, P(bk, raised, **read)),
        (0.7, P(bk, push, spine=(8, 0, 0), neck=(6, 0, 0), head=(8, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0))),
        (0.95, P(bk, push, spine=(6, 0, 0), neck=(8, 0, 0), head=(12, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0))),
        (1.2, None),
    ]


def sprinkle():
    """Three flicks of the wrist forward (holy water, a pinch of salt or dust)."""
    up = reach("R", (-0.12, -0.38, 0.08), (0, -0.4, 0.92), (0, -0.4, -1))
    flick = reach("R", (-0.1, -0.46, 0.04), (0, -1, -0.25), (0, -0.2, -1))
    return [(0.0, None), (0.25, P(up, spine=(4, 0, 0))), (0.33, P(flick, spine=(6, 0, 0))), (0.42, P(up, spine=(4, 0, 0))),
            (0.5, P(flick, spine=(6, 0, 0))), (0.59, P(up, spine=(4, 0, 0))), (0.67, P(flick, spine=(6, 0, 0))),
            (0.9, None)]


def ring_bell():
    """The bell raised by the face and shaken (or the bowl struck and circled)."""
    def at(dx):
        return reach("R", (-0.1 + dx, -0.3, 0.26), (0, -0.25, 0.97), (0, 0.3, -1), elbow=(-1, 0.2, -0.6))
    look = dict(head=(4, 0, -8))
    return [(0.0, None), (0.28, P(at(0.0), **look)), (0.36, P(at(-0.04), **look)), (0.44, P(at(0.03), **look)),
            (0.52, P(at(-0.04), **look)), (0.6, P(at(0.03), **look)), (0.72, P(at(0.0), **look)), (1.0, None)]


def shout():
    """The megaphone (or the boombox) raised to the mouth, a lean in, the shout."""
    up = reach("R", (-0.05, -0.2, 0.38), (0.04, -1, 0.04), (0.1, 0.3, -1), elbow=(-1, -0.2, -0.4))
    return [
        (0.0, None),
        (0.3, P(up, chest=(-2, 0, 0))),
        (0.4, P(up, spine=(10, 0, 0), chest=(6, 0, 0), head=(-6, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0),
                hips_loc=(0, -0.04, -0.01))),
        (0.7, P(up, spine=(10, 0, 0), chest=(6, 0, 0), head=(-6, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0),
                hips_loc=(0, -0.04, -0.01))),
        (0.9, None),
    ]


def drink():
    """The bottle up to the mouth, the head back, lowered; a wipe of the mouth with the back of the hand."""
    lift = reach("R", (-0.06, -0.26, 0.28), (0, -0.2, 1), (0, 0.3, -1), elbow=(-1, -0.2, -0.6))
    sip = reach("R", (-0.03, -0.2, 0.42), (0, 0.55, 0.83), (0, 0.8, -0.3), elbow=(-1, -0.4, -0.3))
    low = reach("R", (-0.16, -0.26, -0.04), (0, -0.2, 1), (0, 0.2, -1))
    back = dict(neck=(-10, 0, 0), head=(-26, 0, 0), chest=(-4, 0, 0))
    return [(0.0, None), (0.3, P(lift)), (0.6, P(sip, **back)), (0.75, P(sip, **back)), (0.9, P(low)), (1.0, None)]


def brace():
    """Feet planted wide, a crouch behind the shield (the axe, the cane) held upright in front."""
    hold = _pair((-0.1, -0.36, -0.06), (0.05, -0.38, 0.06), (0, -0.1, 1), (0, -0.1, 1), hand_r=(1, 0, -0.3),
                 hand_l=(-1, 0, -0.3))
    legs = dict(thigh_L=(-34, 0, 0), shin_L=(48, 0, 0), foot_L=(-14, 0, 0), thigh_R=(-6, 0, 0), shin_R=(44, 0, 0),
                foot_R=(-30, 0, 0), hips_loc=(0, -0.02, -0.16))
    out = _pair((-0.06, -0.48, 0.1), (0.06, -0.5, 0.2), (0, -0.1, 1), (0, -0.1, 1), hand_r=(1, 0, -0.3),
                hand_l=(-1, 0, -0.3))                     # swung out in front first: the shield's rim clears the hips
    return [(0.0, None), (0.14, P(out, spine=(4, 0, 0))),
            (0.3, P(hold, spine=(12, 0, 0), chest=(6, 0, 0), head=(-8, 0, 0), **legs)),
            (0.5, P(hold, spine=(16, 0, 0), chest=(8, 0, 0), head=(-12, 0, 0), **legs)),
            (0.58, P(hold, spine=(16, 0, 0), chest=(8, 0, 0), head=(-12, 0, 0), **legs)), (0.64, P(out, spine=(4, 0, 0))),
            (0.7, None)]


def veil_up():
    """Both hands pull the veil (the hood) up over the head and down by the face; the figure shrinks a little."""
    over = _pair((-0.1, 0.0, 0.5), (0.1, 0.0, 0.5), (0, 0.3, 1), (0, 0.3, 1), hand_r=(0.3, 0.5, -0.8),
                 hand_l=(-0.3, 0.5, -0.8), elbow_r=(-1, 0, 0.2), elbow_l=(1, 0, 0.2))
    down = _pair((-0.12, -0.12, 0.36), (0.12, -0.12, 0.36), (0, 0, 1), (0, 0, 1), hand_r=(0.5, 0.2, -1),
                 hand_l=(-0.5, 0.2, -1), elbow_r=(-0.6, 0, -1), elbow_l=(0.6, 0, -1))
    shrink = dict(spine=(10, 0, 0), chest=(8, 0, 0), neck=(10, 0, 0), head=(12, 0, 0), hips_loc=(0, 0, -0.03))
    return [(0.0, None), (0.35, P(over, head=(-4, 0, 0))), (0.6, P(down, **shrink)), (0.68, P(down, **shrink)),
            (0.8, None)]


def fidget():
    """A small gesture: the charm brought up and looked at, then to the lips (a kiss, a rub, a flip)."""
    look = reach("R", (-0.07, -0.3, 0.06), (0, -0.4, 0.92), (0, 0.2, -1), elbow=(-1, 0, -1))
    lips = reach("R", (-0.03, -0.17, 0.38), (0, 0.1, 1), (0, 0.6, -0.8), elbow=(-1, -0.2, -0.6))
    return [(0.0, None), (0.3, P(look, neck=(10, 0, 0), head=(18, 0, 0))), (0.5, P(lips, head=(4, 0, 0))),
            (0.62, P(lips, head=(4, 0, 0))), (0.8, None)]


def pour_circle():
    """Bent over, the right hand low out to the side, pouring a line round the feet as the body turns on the spot."""
    def at(turn):
        return P(reach("R", (-0.3, -0.24, -0.3), (0, 0.2, -1), (0, -0.4, -1), elbow=(-1, 0.3, -0.2)),
                 {"hips": ("r", (0, 0, turn))}, spine=(20, 0, 0), chest=(8, 0, 0), neck=(8, 0, 0), head=(16, 0, -12),
                 thigh_L=(-10, 0, 0), shin_L=(14, 0, 0), thigh_R=(-6, 0, 0), shin_R=(12, 0, 0), hips_loc=(0, 0, -0.04))
    side = P(reach("R", (-0.38, -0.2, -0.08), (-0.3, -0.3, -0.9), (0, -0.4, -1), elbow=(-1, 0.3, -0.2)), spine=(6, 0, 0))
    # (out to the side on the way down and back up: the flame / the spout clears the leg)
    return [(0.0, None), (0.12, side), (0.3, at(60)), (0.58, at(0)), (0.86, at(-70)), (1.1, at(-130)), (1.28, side),
            (1.4, None)]


def set_low():
    """Down on a knee, the thing set on the ground in front, both hands working at it, back up."""
    low = P(KNEEL_LEGS, spine=(26, 0, 0), chest=(16, 0, 0), neck=(6, 0, 0), head=(22, 0, 0))
    place = T._arms((-0.06, -0.7, -0.76), (0.05, -0.7, -0.76), (0.06, -0.62, -0.78), (-0.05, -0.62, -0.78))
    return [
        (0.0, None),
        (0.4, P(HALF_KNEEL_LEGS, place, spine=(14, 0, 0), chest=(8, 0, 0), head=(14, 0, 0))),
        (0.6, P(low, place)),
        (0.75, P(low, _rummage(0))),
        (0.9, P(low, _rummage(1))),
        (1.05, P(low, place, {"head": ("r", (16, 0, 0))})),
        (1.2, P(HALF_KNEEL_LEGS, spine=(8, 0, 0), head=(4, 0, 0))),
        (1.3, None),
    ]


def hammer_nail():
    """The left hand holds the spike to the door, the right fist hammers it home twice."""
    spike = reach("L", (0.04, -0.5, 0.1), (0, -1, 0.05), (-0.3, -0.2, -1), elbow=(1, 0.3, -0.6))
    up = reach("R", (-0.1, -0.3, 0.32), (0, -0.2, 1), (0, 0.4, -1), elbow=(-1, 0.4, -0.2))
    hit = reach("R", (0.0, -0.4, 0.14), (0, -0.8, 0.6), (0, -0.2, -1))
    lean = dict(spine=(8, 0, 0), head=(6, 0, 0), thigh_L=(-14, 0, 0), shin_L=(10, 0, 0))
    return [(0.0, None), (0.25, P(spike, up, **lean)), (0.42, P(spike, hit, **lean)), (0.55, P(spike, up, **lean)),
            (0.7, P(spike, hit, **lean)), (0.82, P(spike, hit, **lean)), (1.0, None)]


def wrap_lock():
    """The chain looped twice round the handles in front, then pulled tight."""
    def loop(k):
        a = 2 * math.pi * k
        dy, dz = 0.06 * math.cos(a), 0.06 * math.sin(a)     # (the hands circle in step, a set span apart: the chain is rigid)
        return _pair((-0.15, -0.46 + dy, 0.04 + dz), (0.15, -0.46 + dy, 0.04 + dz), (1, 0, 0), (-1, 0, 0))
    tight = _pair((-0.22, -0.32, 0.04), (0.22, -0.32, 0.04), (1, 0, 0), (-1, 0, 0), elbow_r=(-1, 0.4, -0.5),
                  elbow_l=(1, 0.4, -0.5))
    return [(0.0, None), (0.25, P(loop(0.0), spine=(6, 0, 0))), (0.38, P(loop(0.33), spine=(6, 0, 0))),
            (0.5, P(loop(0.66), spine=(6, 0, 0))), (0.62, P(loop(1.0), spine=(6, 0, 0))),
            (0.8, P(tight, chest=(-6, 0, 0), hips_loc=(0, 0.02, 0))), (0.92, P(tight, chest=(-6, 0, 0))), (1.1, None)]


def pry():
    """The bar into the gap at chest height, then the body weight thrown back on it: the bar levered out and down
    (not swung upright)."""
    push = _pair((-0.06, -0.46, 0.08), (0.04, -0.4, 0.02), (0.1, -1, 0.15), (0.1, -1, 0.15))
    lever = _pair((-0.08, -0.34, -0.02), (0.04, -0.26, -0.06), (0.1, -0.95, 0.32), (0.1, -0.95, 0.32),
                  elbow_r=(-1, 0.4, -0.4), elbow_l=(1, 0.4, -0.4))
    back = dict(spine=(-8, 0, 0), chest=(-8, 0, 0), thigh_L=(-26, 0, 0), shin_L=(20, 0, 0), thigh_R=(14, 0, 0),
                hips_loc=(0, 0.08, -0.05))
    return [(0.0, None), (0.35, P(push, spine=(8, 0, 0), thigh_L=(-18, 0, 0), shin_L=(12, 0, 0))),
            (0.7, P(lever, **back)), (0.82, P(lever, **back)), (1.0, None)]


def crank():
    """The wrench on a valve, two hard turns of the whole body."""
    def grip(drop):
        return _pair((-0.05, -0.42, -0.06 - drop), (0.05, -0.42, -0.02 - drop), (1, -0.3, 0), (1, -0.3, 0))
    legs = dict(thigh_L=(-16, 0, 0), shin_L=(16, 0, 0), thigh_R=(6, 0, 0), shin_R=(10, 0, 0), hips_loc=(0, -0.02, -0.04))
    return [(0.0, None), (0.25, P(grip(0.0), _lean(_tw(-18), spine=(10, 0, 0)), **legs)),
            (0.5, P(grip(0.1), _lean(_tw(18), spine=(14, 0, 0)), **legs)),
            (0.62, P(grip(0.0), _lean(_tw(-18), spine=(10, 0, 0)), **legs)),
            (0.8, P(grip(0.1), _lean(_tw(18), spine=(14, 0, 0)), **legs)),
            (0.9, P(grip(0.08), _lean(_tw(14), spine=(12, 0, 0)), **legs)), (1.1, None)]


def tug():
    """Grab low in front, then a hard pull back with both arms (a cord, a pin, a teammate)."""
    grab = _pair((-0.06, -0.5, -0.36), (0.06, -0.5, -0.36), (0, -0.4, -1), (0, -0.4, -1))
    pull = _pair((-0.1, -0.16, -0.18), (0.1, -0.16, -0.18), (0, -0.6, -0.8), (0, -0.6, -0.8), elbow_r=(-1, 0.8, -0.4),
                 elbow_l=(1, 0.8, -0.4))
    return [(0.0, None), (0.25, P(grab, spine=(24, 0, 0), chest=(8, 0, 0), thigh_L=(-20, 0, 0), shin_L=(26, 0, 0),
                                  thigh_R=(-6, 0, 0), shin_R=(20, 0, 0), hips_loc=(0, -0.02, -0.08))),
            (0.55, P(pull, spine=(-6, 0, 0), chest=(-8, 0, 0), thigh_L=(-26, 0, 0), shin_L=(18, 0, 0), thigh_R=(16, 0, 0),
                     hips_loc=(0, 0.1, -0.06))),
            (0.62, P(pull, spine=(-6, 0, 0), chest=(-8, 0, 0), thigh_L=(-26, 0, 0), shin_L=(18, 0, 0), thigh_R=(16, 0, 0),
                     hips_loc=(0, 0.1, -0.06))), (0.7, None)]


# ---- Phase 4: board actions, the TOC ---------------------------------------------------------------------------

RIGHT_DOWN = {"upperarm_R": ("a", (-0.3, 0.05, -1)), "forearm_R": ("a", (-0.14, -0.28, -1)), "hand_R": ("r", (0, 0, 0))}


def hand_over():
    """The right arm out at chest height, the hand open to the teammate; a little lean, back."""
    out = reach("R", (-0.08, -0.5, 0.08), (0, -1, 0.1), (0, -0.3, -1), elbow=(-1, 0.2, -1))
    return [(0.0, None), (0.3, P(out, spine=(6, 0, 0), thigh_R=(-12, 0, 0), shin_R=(8, 0, 0))),
            (0.45, P(out, spine=(8, 0, 0), thigh_R=(-12, 0, 0), shin_R=(8, 0, 0))),
            (0.65, P(out, spine=(6, 0, 0), thigh_R=(-12, 0, 0), shin_R=(8, 0, 0))), (0.9, None)]


def duck():
    """Drop low, a look round both ways, tuck in."""
    tuck = _pair((-0.08, -0.22, 0.0), (0.08, -0.22, 0.0), (0, -0.2, 1), (0, -0.2, 1), elbow_r=(-1, 0, -1),
                 elbow_l=(1, 0, -1))
    return [(0.0, None), (0.3, P(SQUAT_LEGS, tuck, spine=(26, 0, 0), chest=(10, 0, 0), head=(-10, 0, 24))),
            (0.5, P(SQUAT_LEGS, tuck, spine=(26, 0, 0), chest=(10, 0, 0), head=(-10, 0, -24))),
            (0.7, P(SQUAT_LEGS, tuck, spine=(26, 0, 0), chest=(10, 0, 0), neck=(10, 0, 0), head=(6, 0, 0))), (0.9, None)]


def shoulder_barge():
    """A crouched run-up, the right shoulder turned in and leading, the whole body driven into the door; the jolt of
    the impact; back."""
    arm = reach("R", (-0.06, -0.14, 0.0), (0.3, -0.4, 0.86), (0.4, 0.2, -1), elbow=(-0.4, -1, -0.3))
    tuck = reach("L", (0.06, -0.22, 0.02), (0, -0.3, 1), (0, -0.4, -1), elbow=(1, 0, -1))
    return [
        (0.0, None),
        (0.22, P(arm, tuck, _lean(_tw(30), spine=(16, 0, 0)), thigh_L=(-34, 0, 0), shin_L=(40, 0, 0), thigh_R=(-8, 0, 0),
                 shin_R=(30, 0, 0), hips_loc=(0, 0.04, -0.1))),
        (0.42, P(arm, tuck, _lean(_tw(40), spine=(20, 0, 0)), thigh_R=(-40, 0, 0), shin_R=(30, 0, 0), thigh_L=(18, 0, 0),
                 shin_L=(10, 0, 0), hips_loc=(0, -0.2, -0.08))),
        (0.56, P(arm, tuck, _lean(_tw(48), spine=(22, 0, 0), chest=(0, 12, 0)), thigh_L=(-40, 0, 0), shin_L=(30, 0, 0),
                 thigh_R=(24, 0, 0), hips_loc=(0, -0.38, -0.08))),
        (0.64, P(arm, tuck, _lean(_tw(40), spine=(10, 0, 0), chest=(-8, 0, 0), head=(-10, 0, 0)), thigh_L=(-34, 0, 0),
                 shin_L=(28, 0, 0), thigh_R=(20, 0, 0), hips_loc=(0, -0.32, -0.06))),
        (1.0, None),
    ]


def reach_up():
    """Both arms up in front and high: hang it (rub it off), up on the toes; a step back."""
    up = _pair((-0.1, -0.36, 0.46), (0.1, -0.36, 0.46), (0, -0.6, 0.8), (0, -0.6, 0.8), elbow_r=(-0.4, -0.2, -1),
               elbow_l=(0.4, -0.2, -1))
    work = _pair((-0.05, -0.38, 0.48), (0.13, -0.34, 0.44), (0, -0.6, 0.8), (0, -0.6, 0.8), elbow_r=(-0.4, -0.2, -1),
                 elbow_l=(0.4, -0.2, -1))
    toes = dict(foot_L=(18, 0, 0), foot_R=(18, 0, 0), head=(-18, 0, 0), chest=(-4, 0, 0), hips_loc=(0, 0, 0.03))
    return [(0.0, None), (0.35, P(up, **toes)), (0.55, P(work, **toes)), (0.7, P(up, **toes)),
            (0.85, P(head=(-6, 0, 0), thigh_R=(14, 0, 0), hips_loc=(0, 0.06, 0))), (1.0, None)]


def bow():
    """A deep, formal bow, the arms at the sides, held a beat."""
    deep = P(LEFT_DOWN, RIGHT_DOWN, spine=(30, 0, 0), chest=(16, 0, 0), neck=(10, 0, 0), head=(6, 0, 0),
             hips_loc=(0, 0.04, 0))
    return [(0.0, None), (0.25, P(LEFT_DOWN, RIGHT_DOWN)), (0.6, deep), (0.9, deep), (1.2, None)]


def tinker():
    """Hands busy at the chest (fixing it, mixing it), a check, a nod."""
    def busy(k):
        d = 0.03 if k else -0.03
        return _pair((-0.07 + d, -0.3, -0.02), (0.07 + d, -0.3, 0.0 - d), (0.6, -0.6, 0.5), (-0.6, -0.6, 0.5),
                     elbow_r=(-1, 0, -1), elbow_l=(1, 0, -1))
    look = dict(neck=(10, 0, 0), head=(20, 0, 0), spine=(6, 0, 0))
    return [(0.0, None), (0.25, P(busy(0), **look)), (0.4, P(busy(1), **look)), (0.55, P(busy(0), **look)),
            (0.7, P(busy(1), **look)), (0.82, P(busy(0), spine=(6, 0, 0), neck=(4, 0, 0), head=(2, 0, 0))),
            (0.92, P(busy(0), spine=(6, 0, 0), neck=(8, 0, 0), head=(22, 0, 0))), (1.1, None)]


def stare():
    """A hand up to shade the eyes, a lean in close, held still: looking hard."""
    shade = reach("R", (-0.04, -0.12, 0.5), (0.9, 0.1, 0.1), (0.2, 0.5, 0.1), elbow=(-1, -0.4, -0.1))
    lean = dict(spine=(12, 0, 0), chest=(8, 0, 0), neck=(6, 0, 0), head=(-16, 0, 0), hips_loc=(0, -0.06, -0.02),
                thigh_L=(-14, 0, 0), shin_L=(10, 0, 0))
    return [(0.0, None), (0.35, P(shade, **lean)), (0.6, P(shade, **dict(lean, head=(-16, 0, 8)))),
            (0.9, P(shade, **dict(lean, head=(-16, 0, -8)))), (1.2, None)]


def push():
    """Both palms drive the door shut: the hands come up at the chest, then shove forward with a step."""
    ready = _pair((-0.12, -0.2, 0.1), (0.12, -0.2, 0.1), (0, -0.3, 1), (0, -0.3, 1), hand_r=(0, 0.6, -0.8),
                  hand_l=(0, 0.6, -0.8), elbow_r=(-0.6, 0.4, -1), elbow_l=(0.6, 0.4, -1))
    shove = _pair((-0.12, -0.54, 0.1), (0.12, -0.54, 0.1), (0, -0.2, 1), (0, -0.2, 1), hand_r=(0, 0.8, -0.6),
                  hand_l=(0, 0.8, -0.6))
    step = dict(spine=(12, 0, 0), thigh_L=(-26, 0, 0), shin_L=(18, 0, 0), thigh_R=(14, 0, 0), hips_loc=(0, -0.1, -0.03))
    return [(0.0, None), (0.3, P(ready, chest=(-4, 0, 0))), (0.5, P(shove, **step)), (0.66, P(shove, **step)),
            (0.9, None)]


def beckon():
    """The right hand out, a wave toward oneself, twice (come on; or an open-handed answer)."""
    out = reach("R", (-0.1, -0.46, 0.14), (0, -1, 0.2), (0, -0.2, -1))
    back = reach("R", (-0.1, -0.32, 0.24), (0, -0.2, 1), (0, 0.6, -0.8))
    return [(0.0, None), (0.25, P(out, head=(0, 0, -6))), (0.38, P(back, head=(0, 0, -6))), (0.5, P(out)),
            (0.63, P(back)), (0.78, P(out)), (1.0, None)]


def radio():
    """A hand to the ear (the TOC on the radio), listening, a nod."""
    ear = reach("R", (-0.13, -0.06, 0.42), (0, 0.2, 1), (0.3, 0.6, -0.8), elbow=(-1, -0.3, -0.2))
    return [(0.0, None), (0.3, P(ear, head=(4, -10, 0))), (0.5, P(ear, head=(4, -10, 0))),
            (0.62, P(ear, neck=(6, 0, 0), head=(18, -10, 0))), (0.74, P(ear, head=(2, -10, 0))), (1.0, None)]


def sacrifice():
    """The fetish raised high in both hands; it crumbles, and the figure sags."""
    high = _pair((-0.06, -0.34, 0.46), (0.06, -0.34, 0.46), (0, -0.4, 0.9), (0, -0.4, 0.9), elbow_r=(-0.4, -0.2, -1),
                 elbow_l=(0.4, -0.2, -1))
    sag = _pair((-0.16, -0.26, -0.24), (0.16, -0.26, -0.24), (0, -0.4, -0.9), (0, -0.4, -0.9))
    return [(0.0, None), (0.45, P(high, head=(-20, 0, 0), chest=(-6, 0, 0))), (0.6, P(high, head=(-24, 0, 0))),
            (0.9, P(sag, spine=(18, 0, 0), chest=(8, 0, 0), neck=(10, 0, 0), head=(20, 0, 0), thigh_L=(-14, 0, 0),
                    shin_L=(24, 0, 0), thigh_R=(-14, 0, 0), shin_R=(24, 0, 0), hips_loc=(0, 0, -0.08))),
            (1.05, P(sag, spine=(18, 0, 0), chest=(8, 0, 0), neck=(10, 0, 0), head=(20, 0, 0), thigh_L=(-14, 0, 0),
                     shin_L=(24, 0, 0), thigh_R=(-14, 0, 0), shin_R=(24, 0, 0), hips_loc=(0, 0, -0.08))),
            (1.3, None)]


# ---- Phase 5: signatures --------------------------------------------------------------------------------------

def _saw(at=(-0.1, -0.3, -0.12), shake=(0.0, 0.0, 0.0), tilt=0.05):
    """The chainsaw at the hip, bar forward: the right hand on the rear handle, the left on the bar over the top.
    (`tilt` lifts the bar: the chest frame leans forward with the spine.)"""
    a = Vector(at) + Vector(shake)
    p = reach("R", tuple(a), (0.02, -1, tilt), (0.2, 0.3, -1), elbow=(-1, 0.4, -0.5))
    p.update(reach("L", tuple(a + Vector((0.11, -0.12, 0.1))), (-1, 0, 0), (0, -0.3, -1), elbow=(1, 0.2, -0.6)))
    return p


def saw_rip():
    """Braced, the saw pushed in at the hip; it bucks and judders as it bites; pulled back out."""
    brace = dict(thigh_L=(-20, 0, 0), shin_L=(18, 0, 0), thigh_R=(10, 0, 0), spine=(10, 0, 0), hips_loc=(0, -0.06, -0.05))
    keys = [(0.0, None), (0.35, P(_saw((-0.1, -0.22, -0.1)), _lean(_tw(-10), chest=(-4, 0, 0)), thigh_L=(-10, 0, 0),
                                 shin_L=(10, 0, 0)))]
    for k, t in enumerate((0.55, 0.65, 0.72, 0.8, 0.88, 0.96, 1.04)):
        d = 0.018 if k % 2 else -0.018
        keys.append((t, P(_saw((-0.1, -0.38, -0.1), (0.0, d * 0.5, d), tilt=0.4), _lean(_tw(4), chest=(d * 60, 0, 0)), **brace)))
    keys += [(1.2, P(_saw((-0.1, -0.26, -0.12)), spine=(4, 0, 0))), (1.4, None)]
    return keys


def _harpoon(back=0.0, up=0.0):
    return _shoulder(back=back, up=up, tilt=0.02 + up * 3)


def harpoon_reel():
    """Shouldered, the harpoon fired (it kicks); then the gun lowered to the hip and the line reeled in, hand over
    hand on the crank."""
    aim = _lean(_tw(-30), neck=(0, 0, 10), head=(8, 0, 16))
    legs = dict(thigh_L=(-14, 0, 0), shin_L=(12, 0, 0), thigh_R=(8, 0, 0))
    hip = (-0.12, -0.28, -0.08)

    def crank(a):
        p = reach("R", hip, (0.04, -1, 0.15), (0.2, 0.3, -1), elbow=(-1, 0.3, -0.4), twist=-20)
        c = Vector(hip) + Vector((0.13, -0.12, -0.03)) + Vector((0.0, 0.05 * math.cos(a), 0.05 * math.sin(a)))   # (the crank out on the gun's left side)
        p.update(reach("L", tuple(c), (-1, 0, 0), (0, -0.3, -1), elbow=(1, 0.2, -0.6), twist=-20))
        return p
    lean = dict(spine=(6, 0, 0), chest=(-4, 0, 0), **legs)
    return [
        (0.0, None),
        (0.28, P(_harpoon(), aim, **legs)),
        (0.35, P(_harpoon(back=0.06, up=0.04), _lean(aim, chest=(-8, 0, 0)), hips_loc=(0, 0.03, 0), **legs)),
        (0.5, P(_harpoon(), aim, **legs)),
        (0.66, P(crank(0.0), _tw(-20), **lean)),
        (0.76, P(crank(math.pi / 2), _tw(-20), **lean)),
        (0.86, P(crank(math.pi), _tw(-20), **lean)),
        (0.96, P(crank(3 * math.pi / 2), _tw(-20), **lean)),
        (1.06, P(crank(0.0), _tw(-20), **lean)),
        (1.3, None),
    ]


def _bow(pull, tw=-50):
    """The bow arm straight out in front at shoulder height (left), the right hand drawing the string to `pull`."""
    p = reach("L", (0.02, -0.56, 0.24), (0, 0.0, 1), (0, -1, -0.1), elbow=(1, 0, -0.4), twist=tw)
    p.update(reach("R", pull, (0, 0.2, 1), (0, -1, 0), elbow=(-1, 0.6, 0.1), twist=tw))
    return p


def draw_bow():
    """Side-on, the bow raised and the string drawn to the cheek, held, loosed: the right hand flies back."""
    aim = _lean(_tw(-50), neck=(0, 0, 18), head=(0, 0, 26))
    legs = dict(thigh_L=(-6, 0, 10), thigh_R=(4, 0, -6))
    return [
        (0.0, None),
        (0.25, P(_bow((0.0, -0.46, 0.22)), aim, **legs)),
        (0.55, P(_bow((-0.04, -0.08, 0.32)), aim, **legs)),
        (0.68, P(_bow((-0.04, -0.06, 0.32)), aim, **legs)),
        (0.74, P(_bow((-0.1, 0.06, 0.34)), aim, **legs)),
        (0.84, P(_bow((-0.12, 0.08, 0.3)), aim, **legs)),
        (1.1, None),
    ]


def poppet_pin():
    """The poppet held up in the left hand before the face; a pin raised in the right and driven into it; a twist."""
    doll = reach("L", (0.07, -0.34, 0.12), (0, -0.35, 1), (0.2, -0.3, -1), elbow=(1, 0, -1))   # (tipped away from the forearm)
    look = dict(neck=(12, 0, 0), head=(14, 0, 8), spine=(4, 0, 0))
    up = reach("R", (-0.08, -0.26, 0.32), (0.4, -0.3, -0.85), (0, -0.5, -0.8), elbow=(-1, 0.2, -0.3))
    stab = reach("R", (0.0, -0.3, 0.2), (0.5, -0.1, -0.85), (0, -0.5, -0.8), elbow=(-1, 0.2, -0.3))
    twist = reach("R", (0.01, -0.31, 0.19), (0.5, 0.15, -0.85), (0.3, -0.5, -0.8), elbow=(-1, 0.2, -0.3))
    return [(0.0, None), (0.3, P(doll, up, **look)), (0.5, P(doll, up, **look)), (0.6, P(doll, stab, **look)),
            (0.74, P(doll, twist, **look)), (1.0, None)]


def parry():
    """En garde; the blade swept across to turn the blow aside; the riposte: a lunge and a straight thrust."""
    guard = reach("R", (-0.14, -0.36, 0.12), (0.25, -0.6, 0.75), (0, -0.3, -1), twist=-20)
    beat = reach("R", (0.06, -0.38, 0.16), (0.7, -0.4, 0.6), (0, -0.3, -1), twist=-6)
    thrust = reach("R", (-0.08, -0.62, 0.12), (0.05, -1, 0.05), (0, -0.3, -1), twist=-30)
    back = {"upperarm_L": ("a", (0.7, 0.5, -0.5)), "forearm_L": ("a", (0.3, 0.2, 0.9)), "hand_L": ("r", (0, 0, 0))}
    lunge = dict(thigh_R=(-46, 0, 0), shin_R=(40, 0, 0), foot_R=(6, 0, 0), thigh_L=(22, 0, 0), shin_L=(10, 0, 0),
                 hips_loc=(0, -0.18, -0.1))
    stand = dict(thigh_R=(-14, 0, 0), shin_R=(14, 0, 0), thigh_L=(6, 0, 0))
    return [(0.0, None), (0.2, P(guard, back, _tw(-20), **stand)), (0.34, P(beat, back, _tw(-6), **stand)),
            (0.55, P(thrust, back, _lean(_tw(-30), spine=(8, 0, 0)), **lunge)),
            (0.68, P(thrust, back, _lean(_tw(-30), spine=(8, 0, 0)), **lunge)), (0.9, None)]


def shoot_hip():
    """Fired from the hip, crouched and leaning in: the gun drawn up low and quick, the left hand fanning across the
    hammer, two shots that kick, held a beat."""
    at = (-0.12, -0.34, -0.06)
    gun = reach("R", at, (0.05, -1, 0.06), (0.1, -0.4, -0.9), elbow=(-1, 0.4, -0.4))
    kick = reach("R", (at[0], at[1] + 0.05, at[2] + 0.05), (0.05, -1, 0.45), (0.1, -0.4, -0.9), elbow=(-1, 0.4, -0.4))

    def fan(k):
        return reach("L", (at[0] + (0.02 if k else 0.13), at[1] + 0.04, at[2] + 0.08), (-1, 0, 0), (0, -0.3, -1),
                     elbow=(1, 0.2, -0.6))
    crouch = dict(thigh_L=(-22, 0, 0), shin_L=(30, 0, 0), thigh_R=(-8, 0, 0), shin_R=(24, 0, 0), hips_loc=(0, -0.03, -0.07),
                  spine=(12, 0, 0), head=(-8, 0, 0))
    return [(0.0, None), (0.2, P(gun, fan(0), **crouch)), (0.27, P(kick, fan(1), **crouch)),
            (0.36, P(gun, fan(0), **crouch)), (0.43, P(kick, fan(1), **crouch)), (0.52, P(gun, fan(0), **crouch)),
            (0.64, P(gun, fan(0), **crouch)), (0.8, None)]


def lunge_step():
    """A fencer's advance-lunge: the front foot reaches out, the back leg drives straight, the arms balance."""
    arm = reach("R", (-0.1, -0.5, 0.12), (0, -1, 0.1), (0, -0.3, -1), twist=-30)
    back = {"upperarm_L": ("a", (0.7, 0.5, -0.5)), "forearm_L": ("a", (0.3, 0.2, 0.9)), "hand_L": ("r", (0, 0, 0))}
    lunge = dict(thigh_R=(-54, 0, 0), shin_R=(46, 0, 0), foot_R=(8, 0, 0), thigh_L=(26, 0, 0), shin_L=(6, 0, 0),
                 hips_loc=(0, -0.26, -0.13))
    return [(0.0, None), (0.25, P(arm, back, _tw(-30), thigh_R=(-24, 0, 0), shin_R=(30, 0, 0), foot_R=(14, 0, 0))),
            (0.45, P(arm, back, _lean(_tw(-30), spine=(6, 0, 0)), **lunge)),
            (0.58, P(arm, back, _lean(_tw(-30), spine=(6, 0, 0)), **lunge)), (0.8, None)]


# ---- Polish: lanterns (they hang from the bail, so they need their own) ------------------------------------------

def lob():
    """Underhand: the lantern swung back low past the hip, then forward and up, let go at chest height (`release`)."""
    return [
        (0.0, None),
        (0.24, P(reach("R", (-0.39, 0.12, -0.2), (-0.2, 0.2, 1), (0, 0.4, -1), elbow=(-1, -0.3, 0.2)), _tw(-14),
                 spine=(8, 0, 0), thigh_L=(-14, 0, 0), shin_L=(14, 0, 0))),
        (0.4, P(reach("R", (-0.14, -0.46, 0.1), (0, -0.2, 1), (0, -0.6, -0.6)), _lean(_tw(10), spine=(6, 0, 0)),
                thigh_L=(-24, 0, 0), shin_L=(14, 0, 0), thigh_R=(10, 0, 0), hips_loc=(0, -0.06, -0.02))),
        (0.55, P(reach("R", (-0.12, -0.5, 0.2), (0, -0.2, 1), (0, -0.6, -0.4)), _lean(_tw(10), spine=(4, 0, 0)),
                 thigh_L=(-24, 0, 0), shin_L=(14, 0, 0), thigh_R=(10, 0, 0), hips_loc=(0, -0.06, -0.02))),
        (0.8, None),
    ]


def raise_lantern():
    """The lantern raised high on a straight arm, hanging plumb from the hand; the head tips up after it."""
    hi = reach("R", (-0.14, -0.24, 0.56), (0, -0.05, 1), (0, -0.2, 1), elbow=(-1, 0.2, 0))
    return [
        (0.0, None),
        (0.3, P(reach("R", (-0.2, -0.32, 0.2), (0, -0.1, 1), (0, -0.4, 1)), LEFT_DOWN, chest=(-2, 0, 0))),
        (0.45, P(hi, LEFT_DOWN, chest=(-6, 0, 0), spine=(-3, 0, 0), neck=(-6, 0, 0), head=(-14, 0, 0))),
        (0.75, P(hi, LEFT_DOWN, chest=(-6, 0, 0), spine=(-3, 0, 0), neck=(-6, 0, 0), head=(-12, 0, 6))),
        (0.9, None),
    ]


# name: (length, events, poses): events as fractions are not used: seconds.
CLIPS = {
    "Swing_2H": (0.9, {"hit": 0.45}, swing_2h),
    "Stab_1H": (0.6, {"hit": 0.24}, stab_1h),
    "Shoot_Pistol": (0.6, {"hit": 0.21}, shoot_pistol),
    "Present": (0.9, {"hit": 0.45}, present),
    "Hold_Up": (0.9, {"hit": 0.45, "light": 0.45}, hold_up),
    "Bandage": (1.4, {"hit": 0.95}, bandage),
    "Search_Low": (1.4, {"hit": 0.9}, search_low),
    "Pick_Up": (0.9, {"hit": 0.45}, pick_up),
    # Phase 2
    "Swing_1H": (0.75, {"hit": 0.34}, swing_1h),
    "Chop_Overhead": (1.0, {"hit": 0.55}, chop_overhead),
    "Shoot_Long": (0.75, {"hit": 0.3}, shoot_long),
    "Throw": (0.75, {"hit": 0.4, "release": 0.3}, throw),
    "Reload": (1.25, {"hit": 1.08}, reload),
    "Spray": (1.0, {"hit": 0.3}, spray),
    "Butt_Strike": (0.6, {"hit": 0.27}, butt_strike),
    "Thrust_2H": (0.8, {"hit": 0.4}, thrust_2h),
    "Choke": (1.0, {"hit": 0.6}, choke),
    "Clamp": (0.7, {"hit": 0.4}, clamp),
    "Sling": (0.8, {"hit": 0.48}, sling),
    "Shoot_Sky": (0.8, {"hit": 0.4}, shoot_sky),
    # Phase 3
    "Pray": (1.2, {"hit": 0.7}, pray),
    "Cast_Bolt": (0.8, {"hit": 0.45}, cast_bolt),
    "Read_Aloud": (1.2, {"hit": 0.7}, read_aloud),
    "Sprinkle": (0.9, {"hit": 0.5}, sprinkle),
    "Ring_Bell": (1.0, {"hit": 0.4}, ring_bell),
    "Shout": (0.9, {"hit": 0.4}, shout),
    "Drink": (1.0, {"hit": 0.6}, drink),
    "Brace": (0.7, {"hit": 0.5}, brace),
    "Veil_Up": (0.8, {"hit": 0.6}, veil_up),
    "Fidget": (0.8, {"hit": 0.5}, fidget),
    "Pour_Circle": (1.4, {"hit": 0.8}, pour_circle),
    "Set_Low": (1.3, {"hit": 0.7}, set_low),
    "Hammer_Nail": (1.0, {"hit": 0.7}, hammer_nail),
    "Wrap_Lock": (1.1, {"hit": 0.8}, wrap_lock),
    "Pry": (1.0, {"hit": 0.7}, pry),
    "Crank": (1.1, {"hit": 0.8}, crank),
    "Tug": (0.7, {"hit": 0.55}, tug),
    # Phase 4
    "Hand_Over": (0.9, {"hit": 0.45}, hand_over),
    "Duck": (0.9, {"hit": 0.5}, duck),
    "Shoulder_Barge": (1.0, {"hit": 0.6}, shoulder_barge),
    "Reach_Up": (1.0, {"hit": 0.55}, reach_up),
    "Bow": (1.2, {"hit": 0.6}, bow),
    "Tinker": (1.1, {"hit": 0.75}, tinker),
    "Stare": (1.2, {"hit": 0.6}, stare),
    "Push": (0.9, {"hit": 0.5}, push),
    "Beckon": (1.0, {"hit": 0.5}, beckon),
    "Radio": (1.0, {"hit": 0.5}, radio),
    "Sacrifice": (1.3, {"hit": 0.6}, sacrifice),
    # Phase 5
    "Saw_Rip": (1.4, {"hit": 0.65}, saw_rip),
    "Harpoon_Reel": (1.3, {"hit": 0.35}, harpoon_reel),
    "Draw_Bow": (1.1, {"hit": 0.74}, draw_bow),
    "Poppet_Pin": (1.0, {"hit": 0.6}, poppet_pin),
    "Parry": (0.9, {"hit": 0.55}, parry),
    "Shoot_Hip": (0.8, {"hit": 0.27}, shoot_hip),
    "Lunge_Step": (0.8, {"hit": 0.45}, lunge_step),
    # Polish
    "Lob": (0.8, {"hit": 0.45, "release": 0.45}, lob),
    "Raise_Lantern": (0.9, {"hit": 0.45, "light": 0.45}, raise_lantern),
}


def key_clip(rig, R, act, keys, base):
    f0, f1 = int(act.frame_start), int(act.frame_end)
    times = [t for t, _ in keys]
    solved = [R.solve(T._with_base(p, base)) for _, p in keys]
    prev = {}
    for f in range(f0, f1 + 1):
        t = (f - f0) / FPS
        i = max(0, min(len(times) - 2, next((j for j in range(len(times) - 1) if t < times[j + 1]), len(times) - 2)))
        u = T._ease(max(0.0, min(1.0, (t - times[i]) / max(1e-6, times[i + 1] - times[i]))))
        a, b = solved[i], solved[i + 1]
        pose = {}
        for n in a:
            qa, la = a[n]
            qb, lb = b[n]
            if qa.dot(qb) < 0:
                qb = -qb
            pose[n] = (qa.slerp(qb, u), la.lerp(lb, u) if la is not None else None)
        T._key(rig, pose, f, prev)
    T.ground(rig, f0, f1)                    # (nothing of the feet below the ground: make_test_anims.ground)
    for fc in T._fcurves(act, rig):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"


def build(only=None, glb=GLB):
    global ARMS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("investigator", name="skill-clips", height=HEIGHT)
    for o in list(bpy.data.objects):
        if o is not rig and o.type == "MESH":
            bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        for con in list(pb.constraints):     # FK clips: no IK (nothing in the file needs it)
            pb.constraints.remove(con)
    ARMS = Arms(rig)
    R = T.Rig(rig)
    base = T.base_pose("investigator", "male")
    rig.animation_data_create()
    events = {}
    for name, (secs, ev, fn) in CLIPS.items():
        if only and name not in only:
            continue
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data.action = act
        act.use_frame_range = True
        act.frame_start, act.frame_end = 1, 1 + round(secs * FPS)
        keys = fn()
        assert abs(keys[-1][0] - secs) < 1e-6, name
        key_clip(rig, R, act, keys, base)
        events[name] = ev
        print(f"CLIP {name} {secs:.2f} s {ev}")
    rig["events"] = json.dumps(events)
    rig["plan"] = "investigator"
    rig["library"] = "skill-clips"
    rig.animation_data.action = None
    for o in bpy.context.view_layer.objects:
        o.select_set(o is rig)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    gltf_settings.export_figure(os.path.abspath(glb))
    print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1024:.1f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_skill_anims.py")
    ap.add_argument("--only", help="comma-separated clip names")
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(set(a.only.split(",")) if a.only else None, a.glb)


if __name__ == "__main__":
    _cli()
