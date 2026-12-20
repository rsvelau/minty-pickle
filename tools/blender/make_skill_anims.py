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
                  foot_R=(26, 0, 0), toe_R=(-40, 0, 0), hips=(-6, 0, 0), hips_loc=(0, 0.06, -0.46)))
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
        (0.3, P(both((-0.14, 0.04, 0.1), (-0.25, 0.45, 0.86), hand_r=(0, -1, 0), hand_l=(0, -1, 0)),
                hips=(0, 0, -10), spine=(0, 0, -12), chest=(-4, 0, -30), neck=(0, 0, 14), head=(0, 0, 22),
                thigh_L=(-18, 0, 0), shin_L=(22, 0, 0), foot_L=(10, 0, 0), hips_loc=(0, 0.04, 0))),
        (0.45, P(both((-0.02, -0.45, -0.06), (0.4, -0.92, 0.04), hand_r=(0, 0, -1), hand_l=(0, 0, -1)),
                 hips=(0, 0, 14), spine=(6, 0, 10), chest=(6, 0, 20), neck=(0, 0, -10), head=(-4, 0, -16),
                 thigh_L=(-26, 0, 0), shin_L=(16, 0, 0), thigh_R=(12, 0, 0), hips_loc=(0, -0.07, -0.035))),
        (0.62, P(both((0.14, -0.12, 0.12), (0.55, 0.45, 0.7), hand_r=(0, -1, 0), hand_l=(0, -1, 0)),
                 hips=(0, 0, 22), spine=(4, 0, 18), chest=(2, 0, 34), neck=(0, 0, -14), head=(-4, 0, -30),
                 thigh_L=(-22, 0, 0), shin_L=(14, 0, 0), thigh_R=(14, 0, 0), foot_R=(-14, 0, 0),
                 hips_loc=(0, -0.07, -0.04))),
        (0.9, None),
    ]


def stab_1h():
    """A step in, a straight underhand thrust with the blade forward, pulled back."""
    return [
        (0.0, None),
        (0.14, P(reach("R", (-0.22, 0.1, -0.2), (0, -1, 0.15), twist=-24), chest=(-3, 0, -18), spine=(-3, 0, -6),
                 hips_loc=(0, 0.04, 0))),
        (0.24, P(reach("R", (-0.1, -0.62, 0.0), (0.0, -1, 0.05), twist=30), spine=(10, 0, 10), chest=(6, 0, 20),
                 thigh_R=(-30, 0, 0), shin_R=(20, 0, 0), foot_R=(10, 0, 0), thigh_L=(12, 0, 0),
                 hips_loc=(0, -0.12, -0.06))),
        (0.36, P(reach("R", (-0.1, -0.56, -0.03), (0.0, -1, 0.02), twist=30), spine=(10, 0, 10), chest=(6, 0, 20),
                 thigh_R=(-28, 0, 0), shin_R=(20, 0, 0), foot_R=(8, 0, 0), thigh_L=(12, 0, 0),
                 hips_loc=(0, -0.12, -0.06))),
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
    """The light raised high, over the head and a little forward; the head tips up after it."""
    hi = reach("R", (-0.12, -0.22, 0.58), (0, -0.45, 0.9), (0, -0.2, 1), elbow=(-1, 0.2, 0))
    return [
        (0.0, None),
        (0.3, P(reach("R", (-0.16, -0.3, 0.22), (0, -0.6, 0.8), (0, -0.4, 1)), LEFT_DOWN, chest=(-2, 0, 0))),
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
