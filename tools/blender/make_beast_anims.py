"""Midnight Shift: clips for a hunched beast on dog legs (make_rig.py `digitigrade`: the Werewolf), Blender 5.3.

make_test_anims.py's biped motion was written for human legs; this keys motion that suits a crouched,
digitigrade figure, using the same pose solver (make_test_anims.Rig) and the same rules: deform bones
only, every frame, loops closed, Walk/Run in place, attacks landing on their `events` hit time.

  Idle             panting: heavy breaths, shoulders rolling, jaw working, head sniffing round, tail sway
  Walk / Run       a heavy prowl / a forward-leaning lope: thighs swing, knees and hocks fold, paws stay
                   flat in the stance, long arms swing low (in Run they reach), tail streams
  Hit              recoils and snarls
  Death            rears in pain, knees buckle, falls forward on its face, sprawled
  Attack_Close     a right-hand claw swipe across the body
  Vicious_Pursuit  crouches, then lunges with both claws and a wide bite
  Terrifying_Howl  rears up, arms flung wide, head thrown back, jaw wide; holds; settles
  Lick_Wounds      crouches and licks its raised forearm

Also sets `stride` / `stride_run` from the gait (how far a planted paw travels in a cycle) and `events`.
Removes `Attack_Ranged` (the Werewolf has none: the game falls back to Attack_Close).

  import make_beast_anims; make_beast_anims.animate(bpy.data.objects["rig"])
"""

import json
import math

import bpy
from mathutils import Vector

import make_test_anims as T

FPS = 24
TAU = 2 * math.pi
_p, _with_base, _keyed_times, _ease = T._p, T._with_base, T._keyed_times, T._ease

# Lengths (s) and hit times (s) the clips are timed to; the hit is always 40% in.
LENGTHS = {"Idle": 3.0, "Walk": 1.1, "Run": 0.667, "Hit": 0.417, "Death": 1.25, "Attack_Close": 0.75,
           "Vicious_Pursuit": 0.9, "Terrifying_Howl": 1.5, "Lick_Wounds": 1.25}
DEATH_Z = -0.72          # how far the hips drop to lie on the ground (before the rig's hip scale)
HITS = {"Attack_Close": 0.3, "Vicious_Pursuit": 0.36, "Terrifying_Howl": 0.6, "Lick_Wounds": 0.5}


def _sym(name, x, y, z):
    """The same pose for both sides: x mirrored for _R."""
    return {f"{name}_L": ("a", (x, y, z)), f"{name}_R": ("a", (-x, y, z))}


def base():
    """Threatening stance on top of the hunched rest pose: elbows bent, claws forward, jaw ajar."""
    return {
        "spine": ("r", (3, 0, 0)), "chest": ("r", (4, 0, 0)), "neck": ("r", (-5, 0, 0)),
        "head": ("r", (-6, 0, 0)), "jaw": ("r", (5, 0, 0)),
        "forearm_L": ("r", (-22, 0, 0)), "forearm_R": ("r", (-22, 0, 0)),
        "hand_L": ("r", (-12, 0, 0)), "hand_R": ("r", (-12, 0, 0)),
        "tail_1": ("r", (8, 0, 0)),
    }


def idle(t, Tl):
    p = base()
    b = math.sin(TAU * 3 * t / Tl)                 # three heavy breaths
    s = math.sin(TAU * t / Tl)
    h = math.sin(TAU * t / Tl + 1.1)
    p["hips_loc"] = (0, 0, -0.012 * (1 + b) / 2)
    p["spine"] = ("r", (3 + 1.5 * b, 0, 3 * s))
    p["chest"] = ("r", (4 + 3 * b, 0, -4 * s))
    p["shoulder_L"] = ("r", (0, -3 * b, 0))
    p["shoulder_R"] = ("r", (0, 3 * b, 0))
    p["neck"] = ("r", (-5 - 2 * b, 0, 10 * h))
    p["head"] = ("r", (-6 + 3 * math.sin(TAU * 6 * t / Tl), 0, 14 * h))   # sniffing
    p["jaw"] = ("r", (6 + 6 * max(0.0, b), 0, 0))  # panting
    p["upperarm_L"] = ("r", (3 * s, 0, 0))
    p["upperarm_R"] = ("r", (-3 * s, 0, 0))
    p["hand_L"] = ("r", (-12 - 8 * max(0.0, h), 0, 0))   # claws flexing
    p["hand_R"] = ("r", (-12 - 8 * max(0.0, -h), 0, 0))
    for i, n in enumerate(("tail_1", "tail_2", "tail_3")):
        p[n] = ("r", (8 if i == 0 else 0, 0, 10 * math.sin(TAU * 2 * t / Tl - i * 0.8)))
    p["thigh_L"] = ("r", (0, -2 * s, 0))
    p["thigh_R"] = ("r", (0, -2 * s, 0))
    return p


def _gait(t, Tl, thigh, knee, fold, bob, lean, arm, reach, tail):
    ph = TAU * t / Tl
    c = math.cos(ph)
    p = base()
    p["hips_loc"] = (0, 0, -bob * math.cos(2 * ph))
    p["hips"] = ("r", (0, 0, 8 * c))
    p["spine"] = ("r", (3 + lean * 0.5, 0, -5 * c))
    p["chest"] = ("r", (4 + lean * 0.5, 0, -9 * c))          # shoulders roll against the hips
    p["neck"] = ("r", (-5 - lean * 0.4, 0, 6 * c))
    p["head"] = ("r", (-6 - lean * 0.4, 0, 6 * c))           # eyes stay on the prey
    p["jaw"] = ("r", (6 + 4 * max(0.0, math.sin(2 * ph)), 0, 0))
    for side, off in (("L", 0.0), ("R", math.pi)):
        q = ph + off
        th = -thigh * math.cos(q)                             # -X: forward
        swing = max(0.0, math.sin(q - math.pi))               # 0..1 while the leg swings through
        sh = knee * swing ** 1.2 + 6
        ft = -(th + sh) * 0.75 + fold * swing                 # +X folds the paw back under the hock
        p[f"thigh_{side}"] = ("r", (th, 0, 0))
        p[f"shin_{side}"] = ("r", (sh, 0, 0))
        p[f"foot_{side}"] = ("r", (ft, 0, 0))
        p[f"toe_{side}"] = ("r", (-(th + sh + ft) * (1 - swing) + 18 * swing, 0, 0))
    # Long arms swing low, against the legs (right arm forward with the left leg).
    p["upperarm_R"] = ("r", (-arm * c, 0, 0))
    p["upperarm_L"] = ("r", (arm * c, 0, 0))
    p["forearm_R"] = ("r", (-22 - reach * max(0.0, c), 0, 0))
    p["forearm_L"] = ("r", (-22 - reach * max(0.0, -c), 0, 0))
    for i, n in enumerate(("tail_1", "tail_2", "tail_3")):
        p[n] = ("r", (tail if i == 0 else tail * 0.3, 0, 12 * math.sin(ph - i * 0.9)))
    return p


def walk(t, Tl):
    return _gait(t, Tl, thigh=26, knee=48, fold=22, bob=0.035, lean=4, arm=20, reach=12, tail=10)


def run(t, Tl):
    return _gait(t, Tl, thigh=42, knee=80, fold=30, bob=0.06, lean=16, arm=42, reach=40, tail=28)


HIT = (0.417, [
    (0.0, None),
    (0.08, _p({"upperarm_L": ("a", (0.7, 0.15, -0.65)), "upperarm_R": ("a", (-0.7, 0.15, -0.65))},
              spine=(-8, 0, 6), chest=(-12, 0, 8), neck=(-10, 0, 0), head=(-20, 0, 14), jaw=(22, 0, 0),
              hips_loc=(0, 0.08, -0.02))),
    (0.2, _p(spine=(-2, 0, 3), chest=(-4, 0, 4), head=(-10, 0, 6), jaw=(14, 0, 0), hips_loc=(0, 0.04, -0.01))),
    (0.417, None),
])

SWIPE = (0.75, [
    (0.0, None),
    (0.2, _p({"upperarm_R": ("a", (-0.55, 0.35, 0.75)), "forearm_R": ("a", (-0.25, 0.35, 1))},
             spine=(-4, 0, -8), chest=(-8, 0, -24), head=(0, 0, 12), jaw=(12, 0, 0),
             hips_loc=(0, 0.06, 0))),
    ("H", _p({"upperarm_R": ("a", (0.15, -1, -0.3)), "forearm_R": ("a", (0.65, -0.7, -0.45))},
             spine=(10, 0, 10), chest=(14, 0, 26), head=(-8, 0, -12), jaw=(18, 0, 0),
             thigh_R=(-20, 0, 0), shin_R=(10, 0, 0), hips_loc=(0, -0.12, -0.06))),
    (0.45, _p({"upperarm_R": ("a", (0.45, -0.6, -0.8)), "forearm_R": ("a", (0.7, -0.3, -0.7))},
              spine=(12, 0, 12), chest=(16, 0, 32), jaw=(10, 0, 0), thigh_R=(-18, 0, 0), shin_R=(10, 0, 0),
              hips_loc=(0, -0.12, -0.07))),
    (0.75, None),
])

_CROUCH = dict(thigh_L=(-20, 0, 0), thigh_R=(-20, 0, 0), shin_L=(30, 0, 0), shin_R=(30, 0, 0),
               foot_L=(-12, 0, 0), foot_R=(-12, 0, 0))
PURSUIT = (0.9, [
    (0.0, None),
    (0.25, _p(_sym("upperarm", 0.45, 0.45, -0.75), spine=(10, 0, 0), chest=(8, 0, 0), head=(-12, 0, 0),
              jaw=(8, 0, 0), hips_loc=(0, 0.08, -0.12), **_CROUCH)),
    ("H", _p(_sym("upperarm", 0.35, -1, 0.05), _sym("forearm", 0.15, -1, 0.1),
             spine=(16, 0, 0), chest=(12, 0, 0), neck=(-14, 0, 0), head=(-10, 0, 0), jaw=(36, 0, 0),
             thigh_L=(-36, 0, 0), shin_L=(20, 0, 0), thigh_R=(24, 0, 0), shin_R=(8, 0, 0),
             tail_1=(20, 0, 0), hips_loc=(0, -0.3, 0.02))),
    (0.55, _p(_sym("upperarm", 0.35, -0.9, -0.4), _sym("forearm", 0.2, -0.8, -0.6),
              spine=(16, 0, 0), chest=(12, 0, 0), neck=(-8, 0, 0), jaw=(12, 0, 0),
              thigh_L=(-30, 0, 0), shin_L=(18, 0, 0), thigh_R=(18, 0, 0), hips_loc=(0, -0.26, -0.04))),
    (0.9, None),
])

_HOWL = dict(spine=(-22, 0, 0), chest=(-16, 0, 0), neck=(-26, 0, 0), head=(-32, 0, 0), jaw=(46, 0, 0),
             tail_1=(30, 0, 0), tail_2=(12, 0, 0), thigh_L=(-6, 0, 0), thigh_R=(-6, 0, 0),
             hips_loc=(0, 0.05, 0.08))
_FLING = {**_sym("upperarm", 1, 0.3, 0.1), **_sym("forearm", 1, 0.2, 0.45)}
HOWL = (1.5, [
    (0.0, None),
    (0.25, _p(_sym("upperarm", 0.3, -0.4, -0.9), chest=(10, 0, 0), neck=(8, 0, 0), head=(10, 0, 0),
              jaw=(4, 0, 0), hips_loc=(0, 0.04, -0.06))),
    ("H", _p(_FLING, **_HOWL)),
    (0.95, _p(_FLING, **{**_HOWL, "head": (-36, 0, 0), "jaw": (42, 0, 0)})),
    (1.2, _p(_sym("upperarm", 0.6, -0.2, -0.75), head=(-10, 0, 0), jaw=(16, 0, 0))),
    (1.5, None),
])

_LICK = {**_sym("upperarm", 0.15, -0.9, -0.4), "forearm_L": ("a", (-0.6, -0.6, 0.5)),
         "upperarm_L": ("a", (0.2, -0.9, -0.35))}
_LICK_BODY = dict(spine=(10, 0, 0), chest=(6, 0, 0), neck=(12, 0, 0), head=(18, 0, 12),
                  hips_loc=(0, 0.05, -0.14), **_CROUCH)
LICK = (1.25, [
    (0.0, None),
    (0.3, _p(_LICK, jaw=(10, 0, 0), **_LICK_BODY)),
    ("H", _p(_LICK, jaw=(24, 0, 0), **_LICK_BODY)),
    (0.7, _p(_LICK, jaw=(8, 0, 0), **_LICK_BODY)),
    (0.9, _p(_LICK, jaw=(22, 0, 0), **_LICK_BODY)),
    (1.25, None),
])

# Lying on its belly: the hunch straightened out along the ground, arms splayed, legs trailing.
_SPRAWL = {**_sym("upperarm", 0.85, -0.35, 0.35), **_sym("forearm", 0.7, -0.5, 0.45)}
_DOWN = dict(spine=(-24, 0, 0), chest=(-26, 0, 0), neck=(-14, 0, 0), head=(-6, 0, 34), jaw=(26, 0, 0),
             thigh_L=(12, 0, 6), thigh_R=(8, 0, -8), shin_L=(-14, 0, 0), shin_R=(-10, 0, 0),
             foot_L=(12, 0, 0), foot_R=(12, 0, 0), tail_1=(-10, 0, 0))
DEATH = (1.25, [
    (0.0, None),
    (0.2, _p(_sym("upperarm", 0.7, 0, -0.55), spine=(-10, 0, 0), chest=(-12, 0, 0), head=(-26, 0, 0),
             jaw=(32, 0, 0), hips_loc=(0, 0.06, 0))),
    (0.5, _p(spine=(20, 0, 0), chest=(15, 0, 0), head=(10, 0, 0), jaw=(18, 0, 0),
             thigh_L=(-50, 0, 0), thigh_R=(-50, 0, 0), shin_L=(55, 0, 0), shin_R=(55, 0, 0),
             foot_L=(-20, 0, 0), foot_R=(-20, 0, 0), hips_loc=(0, -0.05, -0.4))),
    (0.85, _p(_sym("upperarm", 0.6, -0.6, -0.2), hips=(55, 0, 0), spine=(-8, 0, 0), chest=(-10, 0, 0),
              head=(-10, 0, 10), jaw=(20, 0, 0), thigh_L=(-20, 0, 0), thigh_R=(-20, 0, 0),
              shin_L=(10, 0, 0), shin_R=(10, 0, 0), hips_loc=(0, -0.15, -0.55))),
    (1.04, _p(_SPRAWL, hips=(93, 0, 4), hips_loc=(0, 0.05, DEATH_Z - 0.03), **_DOWN)),
    (1.14, _p(_SPRAWL, hips=(87, 0, 3), hips_loc=(0, 0.05, DEATH_Z + 0.03), **_DOWN)),
    (1.25, _p(_SPRAWL, hips=(90, 0, 4), hips_loc=(0, 0.05, DEATH_Z), **_DOWN)),
])

LOOPS = {"Idle": idle, "Walk": walk, "Run": run}
ONE_SHOTS = {"Attack_Close": SWIPE, "Vicious_Pursuit": PURSUIT, "Terrifying_Howl": HOWL,
             "Lick_Wounds": LICK, "Hit": HIT, "Death": DEATH}


def _stride(rig, act, R, bone="toe_L"):
    """How far a planted paw travels backwards in one cycle, times two (each foot is planted for about
    half the cycle): what the figure covers."""
    rig.animation_data.action = act
    ys = []
    for f in range(int(act.frame_start), int(act.frame_end) + 1):
        bpy.context.scene.frame_set(f)
        ys.append((rig.matrix_world @ rig.pose.bones[bone].head).y)
    return round(2 * (max(ys) - min(ys)), 3)


def ground_body(rig, f0, f1):
    """Every frame of the action on `rig`: nothing of the skinned body below the ground (world z 0 at the rig's
    origin). Where a frame goes under, the hips are raised by that much (the figure then rests on its lowest
    point: paws, knees, or its side when lying dead) and keyed. Returns the deepest it went, in metres. A body
    with no mesh yet (the bare rig) is left alone."""
    meshes = [(o, None) for o in rig.children if o.type == "MESH" and "shadow" not in o.name.lower()
              and any(m.type == "ARMATURE" for m in o.modifiers)]
    if not meshes:
        return 0.0
    hips = rig.pose.bones["hips"]
    rest_q = rig.data.bones["hips"].matrix_local.to_quaternion()
    deps = bpy.context.evaluated_depsgraph_get()
    worst = 0.0
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        low = float("inf")
        for o, _ in meshes:
            ev = o.evaluated_get(deps)
            me = ev.to_mesh()
            mw = ev.matrix_world
            low = min(low, min((mw @ v.co).z for v in me.vertices))
            ev.to_mesh_clear()
        below = (low - rig.matrix_world.translation.z) / max(1e-6, rig.matrix_world.to_scale().z)
        if below < -1e-4:
            worst = max(worst, -below)
            hips.location = hips.location + rest_q.inverted() @ Vector((0, 0, -below))
            hips.keyframe_insert("location", frame=f, group="hips")
            bpy.context.view_layer.update()
    return worst


def key_clips(rig, lengths, loops, one_shots, hits, base_fn, drop=(), post=None, verbose=True, ground=False):
    """Key every clip: loops(t, length) -> pose, sampled every frame and closed; one-shots
    (nominal length, [(time | "H", pose | None)]) eased between keys, with "H" on the clip's hit time and
    None meaning base_fn(). post(name, t, length, solved) may adjust the solved pose (extra bones).
    Removes the Actions named in `drop`. Mutes the leg IK (the clips are FK). `ground`: then ground_body()
    on every clip (needs the skinned mesh on the rig)."""
    R = T.Rig(rig)
    for pb in rig.pose.bones:
        for con in pb.constraints:
            if con.type in ("IK", "COPY_ROTATION"):
                con.mute = True
    rig.animation_data_create()
    for name in drop:
        if name in bpy.data.actions:
            bpy.data.actions.remove(bpy.data.actions[name])
    done = []
    for name, length in lengths.items():
        act = bpy.data.actions.get(name) or bpy.data.actions.new(name)
        act.use_fake_user = True
        act.use_frame_range = True
        act.frame_start, act.frame_end = 1, 1 + round(length * FPS)
        act.use_cyclic = name in loops
        rig.animation_data.action = act
        if rig.animation_data.action_slot is None and act.slots:
            rig.animation_data.action_slot = act.slots[0]
        T._clear(act, rig)
        f0, f1 = int(act.frame_start), int(act.frame_end)
        prev = {}

        def solve(pose, t):
            out = R.solve(pose)
            if post:
                post(name, t, length, out, R)
            return out

        if name in loops:
            fn = loops[name]
            for f in range(f0, f1):
                t = (f - f0) / FPS
                T._key(rig, solve(fn(t, length), t), f, prev)
            T._key(rig, solve(fn(0.0, length), length), f1, prev)
        else:
            nominal, keys = one_shots[name]
            times = _keyed_times(keys, nominal, length, hits.get(name))
            poses = [_with_base(p, base_fn()) for _, p in keys]
            for f in range(f0, f1 + 1):
                t = (f - f0) / FPS
                i = max(0, min(len(times) - 2, next((j for j in range(len(times) - 1)
                                                     if t < times[j + 1]), len(times) - 2)))
                u = _ease(max(0.0, min(1.0, (t - times[i]) / max(1e-6, times[i + 1] - times[i]))))
                a, b = R.solve(poses[i]), R.solve(poses[i + 1])
                pose = {}
                for n in a:
                    qa, la = a[n]
                    qb, lb = b[n]
                    if qa.dot(qb) < 0:
                        qb = -qb
                    pose[n] = (qa.slerp(qb, u), la.lerp(lb, u) if la is not None else None)
                if post:
                    post(name, t, length, pose, R)
                T._key(rig, pose, f, prev)
        for fc in T._fcurves(act, rig):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
        if ground:
            deep = ground_body(rig, f0, f1)
            if verbose and deep > 0.001:
                print(f"GROUNDED {name}: raised up to {deep * 100:.1f} cm")
        done.append((name, length))
    rig["events"] = json.dumps({n: {"hit": h} for n, h in hits.items()})
    if verbose:
        for name, length in done:
            print(f"ANIMATED {name} {length:.3f} s")
    return R, done


def animate(rig, verbose=True):
    R, done = key_clips(rig, LENGTHS, LOOPS, ONE_SHOTS, HITS, base, drop=("Attack_Ranged",), verbose=verbose)
    rig["stride"] = _stride(rig, bpy.data.actions["Walk"], R)
    rig["stride_run"] = _stride(rig, bpy.data.actions["Run"], R)
    rig.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)
    if verbose:
        print(f"STRIDE walk {rig['stride']} m, run {rig['stride_run']} m")
    return done
