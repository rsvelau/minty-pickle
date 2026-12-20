"""Midnight Shift: build a contract rig in Blender 5.3 (docs/CHARACTER_RIGS.md).

Makes the armature `rig` for one body plan, ready to model and animate onto:
  - the contract skeleton (lowercase names, _L/_R), in metres, origin at the feet, facing -Y, A-pose;
  - bone collections DEF (deform), SOCKETS (Deform on, never weighted), CTRL (IK feet/paws and poles,
    Deform off, so the export leaves them out);
  - leg IK set up so the rest pose doesn't move (pole angles found automatically);
  - one Action per clip, named exactly, Fake User on, rest pose keyed on the first and last frame,
    manual frame range set, loops marked cyclic;
  - `stride` / `stride_run` / `events` custom properties on `rig` (starting values: adjust them);
  - a collection named after the figure holding what ships.
Optionally (--placeholder) a blocky `body` and `shadow` skinned 100% per bone, so the game's loader can be
tested before any real art; and (--glb) a Collection Exporter set up with gltf_settings.py.

Plans: investigator, biped, digitigrade (a hunched biped on dog legs: the Werewolf), quadruped, floater,
many_legged (Ushi-Oni), rigid (Poltergeist), pod (root and sockets only, for a custom set of bones: the Adze).

Command line (starts from an empty scene, saves a .blend):

  blender --background --factory-startup --python make_rig.py -- --plan investigator
      --name investigator --blend models/investigator/investigator.blend
      [--height 1.75] [--clips Swoop,Perch] [--no-tail] [--placeholder] [--glb public/models/investigator.glb]
      [--export]   (with --glb: also export the .glb now)

Inside Blender (adds to the open file):

  import sys; sys.path.append(r"<this folder>"); import make_rig
  make_rig.build("biped", name="werewolf", height=2.2, clips=["Swoop"])
"""

import argparse
import json
import math
import os
import re
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gltf_settings  # noqa: E402

FPS = 24
BONE_LIMIT = 30

# name: (seconds, loops). Lengths sit inside the ranges in CHARACTER_RIGS.md.
CORE_CLIPS = {
    "Idle": (3.0, True), "Walk": (1.0, True), "Run": (0.667, True), "Hit": (0.4, False),
    "Death": (1.25, False), "Attack_Close": (0.75, False), "Attack_Ranged": (0.75, False),
}
INVESTIGATOR_CLIPS = {
    "Melee_Swing": (0.75, False), "Melee_Stab": (0.6, False), "Shoot_Pistol": (0.6, False),
    "Shoot_Long": (0.75, False), "Reload": (1.25, False), "Throw": (0.75, False),
    "Cast": (0.9, False), "Use": (1.0, False),
}
# The cutscenes' clips (docs/BLENDER_ASSETS.md P1-B): the rescue and the homecoming. Not attacks: no `hit`.
CUTSCENE_CLIPS = {
    "Drag_Pull": (1.167, True), "Dragged": (2.0, True), "Startle_Turn": (0.417, False),
    "Aim_Pistol": (2.0, True), "Flashlight_Raise": (1.0, False), "Kneel_Check": (1.25, False),
    "Kneel_Rise": (0.833, False), "Press_Button": (0.833, False), "Lie_Rest": (36.0, True),
    "Stumble_Walk": (1.333, True),
}
ABILITY_CLIP = (0.9, False)
ATTACK_CLIPS = {"Attack_Close", "Attack_Ranged", "Melee_Swing", "Melee_Stab", "Shoot_Pistol",
                "Shoot_Long", "Throw", "Cast"}


# ---- skeleton plans --------------------------------------------------------------------
# Each bone: (name, head, tail, parent, kind) with kind "DEF" or "SOCKET". Coordinates are metres for
# the plan's reference size (z up, the figure faces -Y, its left is +X), scaled by height / ref_height.

def _mirror(bones):
    out = []
    for name, head, tail, parent, kind in bones:
        out.append((name, head, tail, parent, kind))
        if name.endswith("_L"):
            m = lambda v: (-v[0], v[1], v[2])  # noqa: E731
            p = parent[:-2] + "_R" if parent and parent.endswith("_L") else parent
            out.append((name[:-2] + "_R", m(head), m(tail), p, kind))
    return out


def _arm_a_pose(shoulder_z, upper=0.28, fore=0.26, hand=0.09, x0=0.03, sx=0.17):
    c = math.cos(math.radians(45))
    s = math.sin(math.radians(45))
    sh = (sx, 0, shoulder_z)
    el = (sx + upper * c, 0, shoulder_z - upper * s)
    wr = (el[0] + fore * c, 0, el[2] - fore * s)
    tip = (wr[0] + hand * c, 0, wr[2] - hand * s)
    mid = ((wr[0] + tip[0]) / 2, 0, (wr[2] + tip[2]) / 2)
    return [
        ("shoulder_L", (x0, 0, shoulder_z), sh, "chest", "DEF"),
        ("upperarm_L", sh, el, "shoulder_L", "DEF"),
        ("forearm_L", el, wr, "upperarm_L", "DEF"),
        ("hand_L", wr, tip, "forearm_L", "DEF"),
        # Socket Y axis points out along what it holds: forward (-Y), the way the figure faces.
        ("socket_hand_L", mid, (mid[0], mid[1] - 0.1, mid[2]), "hand_L", "SOCKET"),
    ]


def plan_humanoid():
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.2), None, "DEF"),
        ("hips", (0, 0, 0.95), (0, 0, 1.05), "root", "DEF"),
        ("spine", (0, 0, 1.05), (0, 0, 1.25), "hips", "DEF"),
        ("chest", (0, 0, 1.25), (0, 0, 1.45), "spine", "DEF"),
        ("neck", (0, 0, 1.45), (0, 0, 1.55), "chest", "DEF"),
        ("head", (0, 0, 1.55), (0, 0, 1.75), "neck", "DEF"),
        ("socket_head", (0, 0, 1.75), (0, 0, 1.82), "head", "SOCKET"),
        *_arm_a_pose(1.42),
        ("thigh_L", (0.1, 0, 0.92), (0.1, -0.02, 0.5), "hips", "DEF"),
        ("shin_L", (0.1, -0.02, 0.5), (0.1, 0, 0.1), "thigh_L", "DEF"),
        ("foot_L", (0.1, 0, 0.1), (0.1, -0.12, 0.03), "shin_L", "DEF"),
        ("toe_L", (0.1, -0.12, 0.03), (0.1, -0.2, 0.03), "foot_L", "DEF"),
    ]
    legs = [("shin", "foot", (0, -1, 0))]          # IK on shin (2 bones), effector foot, knee points forward
    return 1.75, _mirror(bones), legs


def plan_biped(tail=True):
    ref, bones, legs = plan_humanoid()
    bones = bones + [
        ("jaw", (0, -0.03, 1.6), (0, -0.12, 1.57), "head", "DEF"),
        ("socket_chest", (0, -0.12, 1.3), (0, -0.12, 1.4), "chest", "SOCKET"),
    ]
    if tail:
        bones += [
            ("tail_1", (0, 0.08, 0.98), (0, 0.25, 0.9), "hips", "DEF"),
            ("tail_2", (0, 0.25, 0.9), (0, 0.42, 0.8), "tail_1", "DEF"),
            ("tail_3", (0, 0.42, 0.8), (0, 0.58, 0.72), "tail_2", "DEF"),
        ]
    return ref, bones, legs


def plan_digitigrade(tail=True):
    """A hunched biped on dog legs (the Werewolf): the biped's 30 bones, same names, but built crouched.
    The spine curves forward so the shoulders hump and the head juts out in front of the chest; the
    arms are long and hang forward. Legs are digitigrade: `thigh` to a forward knee, `shin` back to a
    raised hock, `foot` is the long rear foot (metatarsal) down to the ball of the paw, `toe` the paw.
    Reference size 2.3 m: the height it would stand upright; hunched, the head tops out at ~2.05 m."""
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.2), None, "DEF"),
        ("hips", (0, 0.06, 1.06), (0, 0.03, 1.2), "root", "DEF"),
        ("spine", (0, 0.03, 1.2), (0, -0.05, 1.46), "hips", "DEF"),
        ("chest", (0, -0.05, 1.46), (0, -0.19, 1.74), "spine", "DEF"),
        ("neck", (0, -0.19, 1.74), (0, -0.33, 1.85), "chest", "DEF"),
        ("head", (0, -0.33, 1.85), (0, -0.47, 1.99), "neck", "DEF"),
        ("jaw", (0, -0.38, 1.82), (0, -0.62, 1.79), "head", "DEF"),
        ("socket_head", (0, -0.4, 2.03), (0, -0.4, 2.1), "head", "SOCKET"),
        ("socket_chest", (0, -0.27, 1.5), (0, -0.27, 1.6), "chest", "SOCKET"),
        ("shoulder_L", (0.06, -0.12, 1.69), (0.29, -0.15, 1.7), "chest", "DEF"),
        ("upperarm_L", (0.29, -0.15, 1.7), (0.47, -0.25, 1.29), "shoulder_L", "DEF"),
        ("forearm_L", (0.47, -0.25, 1.29), (0.56, -0.4, 0.91), "upperarm_L", "DEF"),
        ("hand_L", (0.56, -0.4, 0.91), (0.6, -0.47, 0.72), "forearm_L", "DEF"),
        ("socket_hand_L", (0.58, -0.43, 0.82), (0.58, -0.53, 0.82), "hand_L", "SOCKET"),
        ("thigh_L", (0.15, 0.06, 1.03), (0.19, -0.13, 0.64), "hips", "DEF"),
        ("shin_L", (0.19, -0.13, 0.64), (0.2, 0.17, 0.3), "thigh_L", "DEF"),
        ("foot_L", (0.2, 0.17, 0.3), (0.2, -0.03, 0.05), "shin_L", "DEF"),
        ("toe_L", (0.2, -0.03, 0.05), (0.2, -0.22, 0.03), "foot_L", "DEF"),
    ]
    if tail:
        bones += [
            ("tail_1", (0, 0.13, 1.08), (0, 0.33, 0.98), "hips", "DEF"),
            ("tail_2", (0, 0.33, 0.98), (0, 0.5, 0.82), "tail_1", "DEF"),
            ("tail_3", (0, 0.5, 0.82), (0, 0.63, 0.62), "tail_2", "DEF"),
        ]
    legs = [("shin", "foot", (0, -1, 0))]          # knee points forward; the hock bends back on its own
    return 2.3, _mirror(bones), legs


def plan_quadruped():
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.2), None, "DEF"),
        ("hips", (0, 0.35, 0.75), (0, 0.2, 0.78), "root", "DEF"),
        ("spine", (0, 0.2, 0.78), (0, -0.05, 0.8), "hips", "DEF"),
        ("chest", (0, -0.05, 0.8), (0, -0.3, 0.82), "spine", "DEF"),
        ("neck", (0, -0.3, 0.82), (0, -0.45, 1.0), "chest", "DEF"),
        ("head", (0, -0.45, 1.0), (0, -0.7, 0.95), "neck", "DEF"),
        ("jaw", (0, -0.5, 0.92), (0, -0.72, 0.87), "head", "DEF"),
        ("socket_head", (0, -0.55, 1.08), (0, -0.55, 1.15), "head", "SOCKET"),
        ("socket_chest", (0, -0.2, 0.75), (0, -0.2, 0.85), "chest", "SOCKET"),
        ("upperarm_L", (0.15, -0.3, 0.75), (0.15, -0.26, 0.45), "chest", "DEF"),
        ("forearm_L", (0.15, -0.26, 0.45), (0.15, -0.3, 0.12), "upperarm_L", "DEF"),
        ("hand_L", (0.15, -0.3, 0.12), (0.15, -0.38, 0.03), "forearm_L", "DEF"),
        ("thigh_L", (0.15, 0.3, 0.72), (0.15, 0.2, 0.45), "hips", "DEF"),
        ("shin_L", (0.15, 0.2, 0.45), (0.15, 0.32, 0.12), "thigh_L", "DEF"),
        ("foot_L", (0.15, 0.32, 0.12), (0.15, 0.26, 0.03), "shin_L", "DEF"),
        ("tail_1", (0, 0.37, 0.76), (0, 0.5, 0.8), "hips", "DEF"),
        ("tail_2", (0, 0.5, 0.8), (0, 0.62, 0.78), "tail_1", "DEF"),
        ("tail_3", (0, 0.62, 0.78), (0, 0.74, 0.72), "tail_2", "DEF"),
    ]
    legs = [("forearm", "hand", (0, 1, 0)),        # front: elbow points back
            ("shin", "foot", (0, -1, 0))]          # hind: the hock bends the other way to the knee
    return 1.0, _mirror(bones), legs


def plan_floater():
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.2), None, "DEF"),
        ("hips", (0, 0, 1.0), (0, 0, 1.1), "root", "DEF"),
        ("spine", (0, 0, 1.1), (0, 0, 1.3), "hips", "DEF"),
        ("chest", (0, 0, 1.3), (0, 0, 1.5), "spine", "DEF"),
        ("neck", (0, 0, 1.5), (0, 0, 1.6), "chest", "DEF"),
        ("head", (0, 0, 1.6), (0, 0, 1.8), "neck", "DEF"),
        ("jaw", (0, -0.03, 1.65), (0, -0.11, 1.62), "head", "DEF"),
        ("socket_head", (0, 0, 1.8), (0, 0, 1.87), "head", "SOCKET"),
        ("socket_chest", (0, -0.12, 1.35), (0, -0.12, 1.45), "chest", "SOCKET"),
        *[b for b in _arm_a_pose(1.47) if b[4] == "DEF"],
    ]
    bones = _mirror(bones)
    # Shroud: 4 chains of 3 bones hanging from the hips, front-left, front-right, back-left, back-right.
    for i, ang in enumerate((225, 315, 45, 135), start=1):
        dx, dy = math.cos(math.radians(ang)) * 0.15, math.sin(math.radians(ang)) * 0.15
        prev, z = "hips", 1.0
        for j in (1, 2, 3):
            h = (dx * j / 1.0, dy * j / 1.0, z)
            t = (dx * (j + 1), dy * (j + 1), z - 0.3)
            name = f"skirt_{i}_{j}"
            bones.append((name, h, t, prev, "DEF"))
            prev, z = name, z - 0.3
    return 1.8, bones, []


def plan_many_legged():
    """Ushi-Oni: an ox head on a spider's body. Six legs of 3 bones (knees up), two pincers of 2.
    29 bones: no neck or spine chain, to stay under 30."""
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.2), None, "DEF"),
        ("hips", (0, 0.6, 0.9), (0, 0.1, 0.95), "root", "DEF"),       # the abdomen, at the back
        ("chest", (0, 0.1, 0.95), (0, -0.4, 1.0), "hips", "DEF"),     # the front body, legs attach here
        ("head", (0, -0.4, 1.05), (0, -0.85, 1.0), "chest", "DEF"),   # the ox head
        ("jaw", (0, -0.5, 0.9), (0, -0.85, 0.85), "head", "DEF"),
        ("socket_head", (0, -0.6, 1.3), (0, -0.6, 1.37), "head", "SOCKET"),
        ("socket_chest", (0, -0.1, 0.8), (0, -0.1, 0.9), "chest", "SOCKET"),
        ("pincer_upper_L", (0.2, -0.45, 0.9), (0.45, -0.8, 0.8), "chest", "DEF"),
        ("pincer_lower_L", (0.45, -0.8, 0.8), (0.35, -1.1, 0.7), "pincer_upper_L", "DEF"),
    ]
    legs = []
    for n, y, parent in ((1, -0.3, "chest"), (2, 0.0, "chest"), (3, 0.3, "hips")):
        bones += [
            (f"leg{n}_thigh_L", (0.25, y, 0.95), (0.75, y, 1.3), parent, "DEF"),
            (f"leg{n}_shin_L", (0.75, y, 1.3), (1.1, y, 0.4), f"leg{n}_thigh_L", "DEF"),
            (f"leg{n}_foot_L", (1.1, y, 0.4), (1.2, y, 0.0), f"leg{n}_shin_L", "DEF"),
        ]
        legs.append((f"leg{n}_shin", f"leg{n}_foot", (0, 0, 1)))   # knees point up
    return 1.6, _mirror(bones), legs


POLTERGEIST_PARTS = ("chair", "lamp", "plate_1", "plate_2", "plate_3", "book_1", "book_2", "frame")


def plan_rigid(parts=POLTERGEIST_PARTS):
    """Poltergeist: one bone per flying object, all on `root`; no legs. Each object is a separate part
    weighted 100% to its bone (made as one mesh). Sockets hang in the middle of the cloud."""
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.2), None, "DEF"),
        ("socket_chest", (0, 0, 1.2), (0, 0, 1.3), "root", "SOCKET"),
        ("socket_head", (0, 0, 2.0), (0, 0, 2.07), "root", "SOCKET"),
    ]
    for i, name in enumerate(parts):
        ang = math.radians(i * 360 / len(parts))
        r, z = 0.6 + 0.15 * (i % 2), 0.7 + 0.15 * (i % 5)
        x, y = round(math.cos(ang) * r, 3), round(math.sin(ang) * r, 3)
        bones.append((name, (x, y, z), (x, y, z + 0.2), "root", "DEF"))
    return 2.0, bones, []


PLANS = {
    "investigator": lambda tail: plan_humanoid(),
    "biped": plan_biped,
    "digitigrade": plan_digitigrade,
    "quadruped": lambda tail: plan_quadruped(),
    "floater": lambda tail: plan_floater(),
    "many_legged": lambda tail: plan_many_legged(),
    "rigid": lambda tail: plan_rigid(),
    "pod": lambda tail: plan_rigid(()),     # root and sockets only: the builder adds its own bones (the Adze)
}
FLOATING_PLANS = {"floater", "rigid"}   # nothing stands on the ground: no feet-at-z=0 rule


# ---- building ----------------------------------------------------------------------------

def _scaled(v, k):
    return Vector(v) * k


def _new_collection(name, scene):
    coll = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if coll.name not in scene.collection.children:
        scene.collection.children.link(coll)
    return coll


def _build_armature(coll, bones, k, legs):
    arm = bpy.data.armatures.new("rig")
    rig = bpy.data.objects.new("rig", arm)
    coll.objects.link(rig)
    arm.display_type = "OCTAHEDRAL"
    rig.show_in_front = True
    bpy.context.view_layer.objects.active = rig
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    rig.select_set(True)

    cols = {n: arm.collections.new(n) for n in ("DEF", "SOCKETS", "CTRL")}
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.edit_bones
    for name, head, tail, parent, kind in bones:
        b = eb.new(name)
        b.head, b.tail = _scaled(head, k), _scaled(tail, k)
        b.roll = 0.0
        b.use_deform = True                    # sockets too: Deform on, never weighted
        if parent:
            b.parent = eb[parent]
            b.use_connect = (eb[parent].tail - b.head).length < 1e-6
        cols["SOCKETS" if kind == "SOCKET" else "DEF"].assign(b)
        if kind == "SOCKET":
            b.color.palette = "THEME09"

    ik = []
    for chain, eff, pole_dir in legs:
        for side in ("_L", "_R"):
            c, e = eb[chain + side], eb[eff + side]
            t = eb.new("ik_" + eff + side)     # same shape as the effector, so the rest pose matches
            t.head, t.tail, t.roll = e.head.copy(), e.tail.copy(), e.roll
            t.parent = eb["root"]
            t.use_deform = False
            knee = c.head
            p = eb.new("pole_" + chain + side)
            p.head = knee + Vector(pole_dir) * 0.5 * k
            p.tail = p.head + Vector((0, 0, 0.1 * k))
            p.parent = eb["root"]
            p.use_deform = False
            for bone in (t, p):
                cols["CTRL"].assign(bone)
                bone.color.palette = "THEME01"
            ik.append((chain + side, eff + side, t.name, p.name))
    bpy.ops.object.mode_set(mode="OBJECT")

    for chain, eff, target, pole in ik:
        con = rig.pose.bones[chain].constraints.new("IK")
        con.target, con.subtarget = rig, target
        con.pole_target, con.pole_subtarget = rig, pole
        con.chain_count = 2
        rot = rig.pose.bones[eff].constraints.new("COPY_ROTATION")
        rot.target, rot.subtarget = rig, target
        _fit_pole_angle(rig, chain, con)
    return rig


def _rest_error(rig, names):
    bpy.context.view_layer.update()
    err = 0.0
    for n in names:
        pm, rm = rig.pose.bones[n].matrix, rig.data.bones[n].matrix_local
        err = max(err, (pm.translation - rm.translation).length,
                  max(abs(a - b) for ra, rb in zip(pm.to_3x3(), rm.to_3x3()) for a, b in zip(ra, rb)))
    return err


def _fit_pole_angle(rig, chain, con):
    parent = rig.pose.bones[chain].parent.name
    best = None
    for deg in range(-180, 180, 1):
        con.pole_angle = math.radians(deg)
        e = _rest_error(rig, [parent, chain])
        if best is None or e < best[0]:
            best = (e, deg)
    centre = best[1]
    for step in range(-100, 101):           # then to 0.01° around the best whole degree
        deg = centre + step / 100
        con.pole_angle = math.radians(deg)
        e = _rest_error(rig, [parent, chain])
        if e < best[0]:
            best = (e, deg)
    con.pole_angle = math.radians(best[1])


def _make_clips(rig, clips, stride):
    rig.animation_data_create()
    deform = [pb for pb in rig.pose.bones if rig.data.bones[pb.name].use_deform
              and not pb.name.startswith("socket_") and pb.name != "root"]
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    events = {}
    for name, (secs, loops) in clips.items():
        act = bpy.data.actions.get(name) or bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data.action = act
        end = 1 + round(secs * FPS)
        for frame in (1, end):
            for pb in deform:
                pb.location = (0, 0, 0)
                pb.rotation_quaternion = (1, 0, 0, 0)
                # Only hips move; everything else rotates (keeps the Graph Editor clean). The export
                # samples every bone every frame either way: ~13 KB per clip-second at 25 bones.
                if pb.name == "hips":
                    pb.keyframe_insert("location", frame=frame, group=pb.name)
                pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)
        act.use_frame_range = True
        act.frame_start, act.frame_end = 1, end
        act.use_cyclic = loops
        if name in ATTACK_CLIPS or name not in CORE_CLIPS and name not in INVESTIGATOR_CLIPS \
                and name not in CUTSCENE_CLIPS:
            events[name] = {"hit": round(secs * 0.4, 3)}   # the game's own default: 40% in
    rig.animation_data.action = bpy.data.actions["Idle"]
    rig["stride"] = round(stride, 3)
    rig["stride_run"] = round(stride * 1.8, 3)
    rig["events"] = json.dumps(events)


# ---- placeholder body ---------------------------------------------------------------------

PALETTE = {"head": (0.85, 0.7, 0.55), "hand": (0.85, 0.7, 0.55), "jaw": (0.85, 0.7, 0.55),
           "thigh": (0.2, 0.22, 0.3), "shin": (0.2, 0.22, 0.3), "foot": (0.1, 0.1, 0.1),
           "toe": (0.1, 0.1, 0.1)}
SHADOW_BONES = ("hips", "spine", "chest", "head", "thigh", "shin", "upperarm", "skirt_",
                "leg1_", "leg2_", "leg3_", "chair", "lamp")


def _bone_width(name, k):
    for key, w in (("hips", 0.13), ("spine", 0.12), ("chest", 0.14), ("head", 0.1), ("neck", 0.05),
                   ("jaw", 0.04), ("tail", 0.04), ("skirt", 0.09), ("foot", 0.05), ("toe", 0.045),
                   ("chair", 0.22), ("lamp", 0.1), ("plate", 0.12), ("book", 0.1), ("frame", 0.15)):
        if name.startswith(key) or f"_{key}" in name:
            return w * k
    return 0.045 * k


def _box_mesh(rig, name, k, only=None):
    verts, faces, groups, colours = [], [], [], []
    quads = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    for bone in rig.data.bones:
        if not bone.use_deform or bone.name.startswith("socket_") or bone.name == "root":
            continue
        if only and not bone.name.startswith(only):
            continue
        w, ln = _bone_width(bone.name, k), bone.length
        m = bone.matrix_local
        base = len(verts)
        for y in (0.0, ln):
            for x, z in ((-w, -w), (w, -w), (w, w), (-w, w)):
                verts.append(m @ Vector((x, y, z)))
        for q in quads:
            faces.append(tuple(base + i for i in q))
            colours.append(next((c for key, c in PALETTE.items() if bone.name.startswith(key)),
                                (0.35, 0.3, 0.25)))
        groups.append((bone.name, range(base, base + 8)))
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    for gname, idx in groups:
        ob.vertex_groups.new(name=gname).add(list(idx), 1.0, "REPLACE")
    return ob, colours


def _placeholder(rig, coll, k):
    body, colours = _box_mesh(rig, "body", k)
    col = body.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly, c in zip(body.data.polygons, colours):
        for li in poly.loop_indices:
            col.data[li].color = (*c, 1.0)
    body.data.color_attributes.active_color = col
    mat = bpy.data.materials.get("figure") or bpy.data.materials.new("figure")
    body.data.materials.append(mat)
    shadow, _ = _box_mesh(rig, "shadow", k, only=SHADOW_BONES)
    shadow.display_type = "WIRE"
    for ob in (body, shadow):
        coll.objects.link(ob)
        ob.parent = rig
        ob.modifiers.new("Armature", "ARMATURE").object = rig
    return body, shadow


# ---- entry points -------------------------------------------------------------------------

def build(plan="investigator", name=None, height=None, clips=(), tail=True, placeholder=False, glb=None):
    if plan not in PLANS:
        raise ValueError(f"plan must be one of {sorted(PLANS)}")
    name = name or plan
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    ref, bones, legs = PLANS[plan](tail)
    k = (height or ref) / ref
    coll = _new_collection(name, scene)
    rig = _build_armature(coll, bones, k, legs)
    # check_model.py and make_test_anims.py read it (exported as an extra; the game ignores it). A
    # digitigrade figure is a biped with dog legs: same rules, `legs` says which.
    rig["plan"] = "biped" if plan == "digitigrade" else plan
    if plan == "digitigrade":
        rig["legs"] = "digitigrade"

    all_clips = dict(CORE_CLIPS)
    if plan == "investigator":
        all_clips.update(INVESTIGATOR_CLIPS)
        all_clips.update(CUTSCENE_CLIPS)
    for c in clips:
        all_clips[c.strip().replace(" ", "_")] = ABILITY_CLIP
    # Two steps of a 1.75 m person cover about 1.4 m; scale with size. Adjust once Walk is animated.
    _make_clips(rig, all_clips, 1.4 * (height or ref) / 1.75 if plan != "quadruped" else 1.6 * k)

    if placeholder:
        _placeholder(rig, coll, k)
    if glb:
        gltf_settings.add_collection_exporter(coll, glb, kind="figure")
    return rig


def report(rig):
    """Print what the export will see, and return a list of problems."""
    bones = rig.data.bones
    deform = [b.name for b in bones if b.use_deform]
    sockets = [b.name for b in bones if b.name.startswith("socket_")]
    ctrl = [b.name for b in bones if not b.use_deform]
    problems = []
    if len(deform) > BONE_LIMIT:
        problems.append(f"{len(deform)} exported bones, over {BONE_LIMIT}")
    if any(not bones[s].use_deform for s in sockets):
        problems.append("a socket has Deform off: it won't be exported")
    name_re = re.compile(r"^[a-z0-9]+(_[a-z0-9]+)*(_[LR])?$")
    for b in bones:
        if not name_re.match(b.name):
            problems.append(f"bone name breaks the naming rule: {b.name}")
    err = _rest_error(rig, deform)
    if err > 1e-4:
        problems.append(f"rest pose moves under the controls (max error {err:.5f})")
    clips = sorted(a.name for a in bpy.data.actions if a.use_fake_user)
    for need in ("Idle", "Walk"):
        if need not in clips:
            problems.append(f"required clip missing: {need}")
    print(f"RIG {rig.users_collection[0].name}: {len(deform)} exported bones "
          f"({len(sockets)} sockets), {len(ctrl)} controls, rest error {err:.6f}")
    print(f"CLIPS {', '.join(clips)}")
    print(f"PROPS stride={rig.get('stride')} stride_run={rig.get('stride_run')} events={rig.get('events')}")
    for p in problems:
        print("PROBLEM " + p)
    return problems


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_rig.py")
    ap.add_argument("--plan", default="investigator", choices=sorted(PLANS))
    ap.add_argument("--name")
    ap.add_argument("--height", type=float, help="metres (default: the plan's reference size)")
    ap.add_argument("--clips", default="", help="comma-separated card abilities, e.g. Swoop,Perch")
    ap.add_argument("--no-tail", action="store_true", help="biped: leave out the 3 tail bones")
    ap.add_argument("--placeholder", action="store_true", help="add a blocky body and shadow")
    ap.add_argument("--blend", help="save the .blend here")
    ap.add_argument("--glb", help="set up a Collection Exporter to this .glb path")
    ap.add_argument("--export", action="store_true", help="with --glb: export now")
    a = ap.parse_args(argv)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = build(a.plan, a.name, a.height, [c for c in a.clips.split(",") if c], not a.no_tail,
                a.placeholder, a.glb)
    problems = report(rig)
    if a.blend:
        os.makedirs(os.path.dirname(os.path.abspath(a.blend)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
        print(f"SAVED {os.path.abspath(a.blend)}")
    if a.glb and a.export:
        os.makedirs(os.path.dirname(os.path.abspath(a.glb)), exist_ok=True)
        coll = rig.users_collection[0]
        with bpy.context.temp_override(collection=coll):
            bpy.ops.collection.export_all()
        print(f"EXPORTED {os.path.abspath(a.glb)} ({os.path.getsize(a.glb)} bytes)")
    sys.exit(1 if problems else 0)


if __name__ == "__main__" and bpy.app.background:
    _cli()
