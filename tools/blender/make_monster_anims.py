"""Midnight Shift: clip families for the monster roster (Blender 5.3).

Every family keys with make_beast_anims.key_clips (deform bones only, every frame, loops closed, in place,
attacks on their `hit` time); a monster's builder (make_monsters.py) supplies its base pose, gait numbers and
its card-ability clips as data, and the family supplies the loops:

  humanoid  biped plan (Skinwalker, Redcap, Strigoi, Shadow People): breathing idle, walk and run from
            make_test_anims' gait, a held weapon arm kept steady, any extra pose (hunch, lunge) layered on.
  beast     the hunched biped clips of make_beast_anims.py (Wendigo), with the monster's own abilities.
  hound     the quadruped clips of make_hound_anims.py (Hellhounds), with its own abilities and Death.
  floater   floater plan (Banshee, White Lady): hovering, the robe's chains swaying; gliding Walk/Run with
            the body leaning in and the hem trailing.
  crab      many_legged plan (Ushi-Oni): six legs in alternating tripods, pincers clacking, the ox head
            tossing.
  vortex    rigid plan (Poltergeist): every object orbits the centre (whole turns per loop), bobbing and
            tumbling; abilities widen, speed up or fling the cloud.
  pod       the Adze's cocoon: pod bones pulse (scale keys), the flies jitter and buzz.

Humanoids, beasts and hounds then go through monster_gait.py: their Walk and Run keep the family's character, on feet
that land, stay planted and push off (2026-12-23).

Shared: lengths and hit times per clip, `stride` / `stride_run` (measured from a foot, or given), `events`.
"""

import math

import bpy
from mathutils import Euler, Quaternion, Vector

import make_beast_anims as MB
import make_hound_anims as MH
import make_test_anims as T
import monster_gait

TAU = 2 * math.pi
FPS = 24
_p, _sym = MB._p, MB._sym


def merge(pose, extra):
    """Layer `extra` on a pose: "r" specs add, others replace; hips_loc adds."""
    out = dict(pose)
    for k, v in extra.items():
        if k == "hips_loc":
            a = out.get("hips_loc", (0, 0, 0))
            out[k] = tuple(x + y for x, y in zip(a, v))
        elif v[0] == "r" and k in out and out[k][0] == "r":
            out[k] = ("r", tuple(x + y for x, y in zip(out[k][1], v[1])))
        else:
            out[k] = v
    return out


def _finish(rig, R, walk_bone=None, stride=None, cycles=1):
    if walk_bone and "Walk" in bpy.data.actions:
        rig["stride"] = round(MB._stride(rig, bpy.data.actions["Walk"], R, bone=walk_bone) * cycles, 3)
        if "Run" in bpy.data.actions:
            rig["stride_run"] = round(MB._stride(rig, bpy.data.actions["Run"], R, bone=walk_bone) * cycles, 3)
    if stride:
        rig["stride"], rig["stride_run"] = stride
    rig.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)
    print(f"STRIDE {rig.get('stride')} / {rig.get('stride_run')}")


# ---- humanoid ----------------------------------------------------------------------------------

def humanoid(rig, base, one_shots, hits, lengths, walk=None, run=None, hold=None, drop=(), idle_amp=1.0, post=None):
    """base: a pose layered on everything (hunch, stance). hold: arm specs kept as they are while walking
    (a weapon or staff in that hand). walk/run: make_test_anims gait numbers (GAITS-style dicts)."""
    g_walk = dict(T.GAITS[("male", "Walk")], **(walk or {}))
    g_run = dict(T.GAITS[("male", "Run")], **(run or {}))

    def gait(g):
        def fn(t, L):
            p = T._gait(t, L, "biped", "male", g)
            p = merge(p, base)
            if hold:
                p.update(hold)
            return p
        return fn

    def idle(t, L):
        p = merge(T.idle(t, L, "biped"), base)
        b = math.sin(TAU * 2 * t / L)
        p = merge(p, {"chest": ("r", (2 * b * idle_amp, 0, 0))})
        if hold:
            p.update(hold)
        return p

    def base_fn():
        p = merge(T.base_pose("biped"), base)
        if hold:
            p.update(hold)
        return p

    loops = {"Idle": idle, "Walk": gait(g_walk), "Run": gait(g_run)}
    R, _ = MB.key_clips(rig, lengths, loops, one_shots, hits, base_fn, drop=drop, post=post)
    _finish(rig, R, walk_bone="toe_L")
    monster_gait.replant(rig, force=True)


# ---- beast (hunched biped: the Wendigo) -------------------------------------------------------

def beast(rig, one_shots, hits, lengths, base_extra=None, drop=("Attack_Ranged",), gait_scale=1.0):
    def base_fn():
        return merge(MB.base(), base_extra or {})

    def wrap(fn):
        return lambda t, L: merge(fn(t, L), base_extra or {})

    loops = {"Idle": wrap(MB.idle), "Walk": wrap(MB.walk), "Run": wrap(MB.run)}
    R, _ = MB.key_clips(rig, lengths, loops, one_shots, hits, base_fn, drop=drop)
    _finish(rig, R, walk_bone="toe_L")
    monster_gait.replant(rig, force=True)


# ---- hound (quadruped: the Hellhounds) --------------------------------------------------------

def hound(rig, one_shots, hits, lengths, drop=("Attack_Ranged",), base_extra=None, post=None, stride=None):
    """post(name, t, length, pose, R): moves bones of its own (wheels, a lantern) in every clip."""
    def wrap(fn):
        return lambda t, L: merge(fn(t, L), base_extra or {})

    loops = {"Idle": wrap(MH.idle), "Walk": wrap(MH.walk), "Run": wrap(MH.run)}
    shots = dict(one_shots)
    R, _ = MB.key_clips(rig, lengths, loops, shots, hits, lambda: merge(MH.base(), base_extra or {}), drop=drop,
                        post=post or MH._wisps)
    _finish(rig, R, walk_bone="hand_L", cycles=MH.CYCLES["Walk"], stride=stride)
    monster_gait.replant(rig, force=True)


# ---- floater (Banshee, White Lady) ------------------------------------------------------------

SKIRTS = [f"skirt_{i}_{j}" for i in (1, 2, 3, 4) for j in (1, 2, 3)]
# skirt chain i hangs at these angles round the hips (make_rig.plan_floater): 1 front-left .. 4 back-right
_SKIRT_FRONT = {1: True, 2: True, 3: False, 4: False}


def floater(rig, base, one_shots, hits, lengths, hover=0.12, drop=("Attack_Ranged",), stride=(1.6, 2.8), hold=None, post=None):
    """base: arms and head pose. hold: arm specs kept while gliding (a lantern, a cane). The figure hovers `hover` m above its rest height and bobs."""
    def skirt(p, t, L, trail=0.0, amp=6.0, speed=1):
        for i in (1, 2, 3, 4):
            for j in (1, 2, 3):
                ph = TAU * speed * t / L - j * 0.8 + i * 1.3
                p[f"skirt_{i}_{j}"] = ("r", (trail * (0.6 + 0.3 * j) + amp * math.sin(ph), 0,
                                             amp * 0.6 * math.cos(ph)))

    def idle(t, L):
        p = dict(base)
        b = math.sin(TAU * 2 * t / L)
        p["hips_loc"] = (0, 0, hover + 0.04 * math.sin(TAU * t / L))
        p = merge(p, {"spine": ("r", (1.5 * b, 0, 2 * math.sin(TAU * t / L))), "chest": ("r", (2 * b, 0, 0)),
                      "head": ("r", (0, 4 * math.sin(TAU * t / L), 8 * math.sin(TAU * t / L + 1)))})
        skirt(p, t, L)
        return p

    def glide(lean, trail, bob, speed):
        def fn(t, L):
            p = dict(base)
            c = math.sin(TAU * speed * t / L)
            p["hips_loc"] = (0, 0, hover + bob * c)
            p = merge(p, {"hips": ("r", (lean * 0.4, 0, 0)), "spine": ("r", (lean * 0.4, 0, 0)),
                          "chest": ("r", (lean * 0.2, 0, 0)), "neck": ("r", (-lean * 0.5, 0, 0)),
                          "head": ("r", (-lean * 0.3, 0, 0))})
            for s, sx in (("L", 1), ("R", -1)):
                p[f"upperarm_{s}"] = ("a", (sx * 0.7, 0.45 + 0.1 * c, -0.55))
                p[f"forearm_{s}"] = ("a", (sx * 0.6, 0.6, -0.5))
            if hold:
                p.update(hold)
            skirt(p, t, L, trail=trail, amp=7, speed=speed * 2)
            return p
        return fn

    loops = {"Idle": idle, "Walk": glide(14, 18, 0.03, 1), "Run": glide(26, 34, 0.04, 2)}

    def base_fn():
        p = dict(base)
        p["hips_loc"] = (0, 0, hover)
        return p

    R, _ = MB.key_clips(rig, lengths, loops, one_shots, hits, base_fn, drop=drop, post=post)
    _finish(rig, R, stride=stride)


# ---- flyer (the Manananggal, the Ahool) -------------------------------------------------------

def wings(names, up, mid=0.0, out=0.0, back=0.0, sweep=0.0):
    """Both wings' bones (root, middle, tip): degrees raised at each joint, swept back at the root and beyond it."""
    p = {}
    for s, x in (("L", 1), ("R", -1)):
        for n, u, b in zip(names, (up, mid, out), (back, sweep, sweep)):
            p[f"{n}_{s}"] = ("r", (0, -x * u, x * b))
    return p


def flyer(rig, base, one_shots, hits, lengths, names, amp=(26, 16, 20), rest=(8, 0, 0), hover=0.2, bob=0.07, lean=(26, 46), beats=(2, 2, 2), drop=("Attack_Ranged",), stride=(1.8, 3.2), post=None):
    """On the wing: `beats` strokes a clip (Idle, Walk, Run), the tips lagging behind the roots and folding on the way
    up, the body rising on each downstroke."""
    def beat(ph, a, back=0.0):
        up = math.sin(ph)
        rise = max(0.0, math.cos(ph))                       # the upstroke: the hand folds back
        return wings(names, rest[0] + a * amp[0] * up, rest[1] + a * amp[1] * math.sin(ph - 0.7) - 8 * rise * a, rest[2] + a * amp[2] * math.sin(ph - 1.4) - 14 * rise * a, back + 6 * rise * a, 8 * rise * a)

    def loop(n, a, tilt, back, sway):
        def fn(t, L):
            ph = TAU * n * t / L
            p = merge(dict(base), beat(ph, a, back))
            p["hips_loc"] = (0, 0, hover - bob * a * math.sin(ph - 0.5))
            q = math.sin(TAU * t / L)
            return merge(p, {"hips": ("r", (tilt, sway * q, 0)), "spine": ("r", (tilt * 0.15 + 2 * math.sin(ph), 0, 2 * q)), "chest": ("r", (2 * math.sin(ph - 0.5), 0, 0)),
                             "neck": ("r", (-tilt * 0.45, 0, 0)), "head": ("r", (-tilt * 0.5 + 2 * q, 0, 7 * math.sin(TAU * t / L + 1) * (tilt < 10)))})
        return fn

    def base_fn():
        return dict(merge(dict(base), wings(names, *rest)), hips_loc=(0, 0, hover))

    loops = {"Idle": loop(beats[0], 0.8, 0.0, 0.0, 2.0), "Walk": loop(beats[1], 1.0, lean[0], 6.0, 3.0), "Run": loop(beats[2], 1.25, lean[1], 14.0, 4.0)}
    R, _ = MB.key_clips(rig, lengths, loops, one_shots, hits, base_fn, drop=drop, post=post)
    _finish(rig, R, stride=stride)


# ---- crab (Ushi-Oni) --------------------------------------------------------------------------

LEGS = [(n, s) for n in (1, 2, 3) for s in ("L", "R")]
TRIPOD_A = {(1, "L"), (2, "R"), (3, "L")}


def crab_legs(p, ph, swing, lift, knee, crouch=0.0):
    """Six legs in alternating tripods: forward is -Z on the left legs, +Z on the right; lift raises."""
    for n, s in LEGS:
        sx = 1 if s == "L" else -1
        q = ph + (0 if (n, s) in TRIPOD_A else math.pi)
        fwd = swing * math.cos(q)
        up = lift * max(0.0, math.sin(q))
        p[f"leg{n}_thigh_{s}"] = ("r", (0, -sx * (up + crouch), -sx * fwd))
        p[f"leg{n}_shin_{s}"] = ("r", (0, sx * (knee * up / max(lift, 1e-3) + crouch * 1.3), 0))
        p[f"leg{n}_foot_{s}"] = ("r", (0, sx * crouch * 0.3, 0))


def crab(rig, base, one_shots, hits, lengths, drop=("Attack_Ranged",)):
    def idle(t, L):
        p = dict(base)
        b = math.sin(TAU * 2 * t / L)
        crab_legs(p, TAU * t / L, 2.5, 3.0, 2.0)
        p["hips_loc"] = (0, 0, -0.015 * (1 + b))
        p = merge(p, {"head": ("r", (3 * b, 0, 10 * math.sin(TAU * t / L))), "jaw": ("r", (8 + 6 * max(0, b), 0, 0)),
                      "chest": ("r", (1.5 * b, 0, 0))})
        for s, sx in (("L", 1), ("R", -1)):
            clack = 12 * max(0.0, math.sin(TAU * 3 * t / L + (0 if s == "L" else 1.7))) ** 4
            p[f"pincer_lower_{s}"] = ("r", (-clack, 0, 0))
            p[f"pincer_upper_{s}"] = ("r", (0, 0, sx * 4 * math.sin(TAU * t / L)))
        return p

    def gait(swing, lift, knee, bob, speed):
        def fn(t, L):
            p = dict(base)
            ph = TAU * speed * t / L
            crab_legs(p, ph, swing, lift, knee)
            p["hips_loc"] = (0, 0, -bob * math.cos(2 * ph))
            p = merge(p, {"chest": ("r", (0, 3 * math.sin(ph), 0)), "head": ("r", (-4, 0, 6 * math.sin(ph))),
                          "jaw": ("r", (14, 0, 0))})
            for s, sx in (("L", 1), ("R", -1)):
                p[f"pincer_upper_{s}"] = ("r", (-10, 0, sx * 5 * math.sin(ph)))
            return p
        return fn

    loops = {"Idle": idle, "Walk": gait(16, 18, 14, 0.03, 1), "Run": gait(22, 24, 18, 0.035, 2)}
    R, _ = MB.key_clips(rig, lengths, loops, one_shots, hits, lambda: dict(base), drop=drop)
    _finish(rig, R, walk_bone="leg2_foot_L")


# ---- vortex (Poltergeist) ---------------------------------------------------------------------

def vortex(rig, parts, one_shots, hits, lengths, drop=("Attack_Ranged", "Death")):
    """parts: bone names that orbit. one_shots: name -> (nominal, [(t | "H", dict(spread=, speed=, lift=,
    fling=))]): keyed parameters of the cloud, eased between, applied per frame."""
    bones = rig.data.bones
    rest = {n: bones[n].head_local.copy() for n in parts}

    def cloud(pose, R, t, L, spread=1.0, speed=1.0, lift=0.0, fling=0.0, lean=0.0, turns=None):
        for k, n in enumerate(parts):
            p0 = rest[n]
            r = math.hypot(p0.x, p0.y)
            a0 = math.atan2(p0.y, p0.x)
            direction = 1 if k % 3 else -1
            if turns is not None:
                ang = direction * TAU * turns * t / L
            else:
                ang = direction * TAU * 0.5 * speed * t
            bob = 0.06 * math.sin(TAU * t / max(L, 0.5) * (1 + k % 3) + k)
            tgt = Vector((math.cos(a0 + ang) * r * spread, math.sin(a0 + ang) * r * spread,
                          p0.z + bob + lift + lean * (p0.z - 1.0)))
            tgt.y -= fling * (1.0 + 0.3 * (k % 4))
            tum = Euler((0.6 * math.sin(TAU * t / max(L, 0.5) + k), 0.5 * math.cos(TAU * t / max(L, 0.5) + 2 * k),
                         0.4 * math.sin(TAU * t / max(L, 0.5) + 3 * k)), "XYZ").to_quaternion()
            rq = R.rest[n]
            pose[n] = (rq.inverted() @ tum @ rq, rq.inverted() @ (tgt - p0))

    loop_params = {"Idle": dict(turns=1), "Walk": dict(turns=2, lean=-0.15), "Run": dict(turns=3, lean=-0.3)}

    def post(name, t, L, pose, R):
        if name in loop_params:
            cloud(pose, R, t, L, **loop_params[name])
            return
        nominal, keys = one_shots[name]
        times = MB._keyed_times(keys, nominal, L, hits.get(name))
        vals = [{**dict(spread=1.0, speed=1.0, lift=0.0, fling=0.0, lean=0.0), **(k[1] or {})} for k in keys]
        i = max(0, min(len(times) - 2, next((j for j in range(len(times) - 1) if t < times[j + 1]), len(times) - 2)))
        u = MB._ease(max(0.0, min(1.0, (t - times[i]) / max(1e-6, times[i + 1] - times[i]))))
        v = {k: vals[i][k] + (vals[i + 1][k] - vals[i][k]) * u for k in vals[i]}
        cloud(pose, R, t, L, **v)

    loops = {n: (lambda t, L: {}) for n in loop_params}
    shots = {n: (nom, [(k[0], None) for k in keys]) for n, (nom, keys) in one_shots.items()}
    R, _ = MB.key_clips(rig, lengths, loops, shots, hits, lambda: {}, drop=drop, post=post)
    _finish(rig, R, stride=(1.8, 3.0))


# ---- pod (the Adze) ---------------------------------------------------------------------------

def pod(rig, pods, flies, one_shots, hits, lengths, drop=("Attack_Ranged", "Run")):
    """pods: the cocoon's stacked bones (they pulse); flies: bones of the flies bursting out (they buzz).
    one_shots: name -> (nominal, [(t | "H", dict(beat=, sway=, buzz=, sag=))])."""
    def state(name, t, L):
        if name == "Idle":
            return dict(beat=0.04 * math.sin(TAU * 3 * t / L), sway=2 * math.sin(TAU * t / L), buzz=0.3, sag=0.0)
        if name == "Walk":
            return dict(beat=0.05 * math.sin(TAU * 2 * t / L), sway=5 * math.sin(TAU * t / L), buzz=0.5, sag=0.0)
        nominal, keys = one_shots[name]
        times = MB._keyed_times(keys, nominal, L, hits.get(name))
        vals = [{**dict(beat=0.0, sway=0.0, buzz=0.3, sag=0.0), **(k[1] or {})} for k in keys]
        i = max(0, min(len(times) - 2, next((j for j in range(len(times) - 1) if t < times[j + 1]), len(times) - 2)))
        u = MB._ease(max(0.0, min(1.0, (t - times[i]) / max(1e-6, times[i + 1] - times[i]))))
        return {k: vals[i][k] + (vals[i + 1][k] - vals[i][k]) * u for k in vals[i]}

    def post(name, t, L, pose, R):
        st = state(name, t, L)
        for k, n in enumerate(pods):
            d = Euler((math.radians(st["sag"] * (k + 1) * 0.5), math.radians(st["sway"] * (1 + 0.5 * k)), 0),
                      "XYZ").to_quaternion()
            rq = R.rest[n]
            pose[n] = (rq.inverted() @ d @ rq, None)
        for k, n in enumerate(flies):
            jit = st["buzz"]
            w_ = TAU * t / max(L, 0.25)                 # whole cycles per clip, so loops close
            d = Euler((jit * 0.5 * math.sin((17 + k) * w_ + k * 3), jit * 0.5 * math.sin((13 + k) * w_ + k),
                       jit * 0.6 * math.sin((19 + k) * w_ + k * 2)), "XYZ").to_quaternion()
            rq = R.rest[n]
            pose[n] = (rq.inverted() @ d @ rq, None)

    loops = {"Idle": lambda t, L: {}, "Walk": lambda t, L: {}}
    shots = {n: (nom, [(k[0], None) for k in keys]) for n, (nom, keys) in one_shots.items()}
    R, _ = MB.key_clips(rig, lengths, loops, shots, hits, lambda: {}, drop=drop, post=post)
    # The pulse: scale keys on the pod bones, every frame (the shared keying does rotation and location).
    for act in [a for a in bpy.data.actions if a.use_fake_user]:
        rig.animation_data.action = act
        f0, f1 = int(act.frame_start), int(act.frame_end)
        L = (f1 - f0) / FPS
        for f in range(f0, f1 + 1):
            t = (f - f0) / FPS if not (act.use_cyclic and f == f1) else 0.0
            st = state(act.name, t, L)
            for k, n in enumerate(pods):
                s = 1.0 + st["beat"] * (1.0 - 0.25 * k) - (st["sag"] / 100.0) * 0.4
                pb = rig.pose.bones[n]
                pb.scale = (s, 1.0 + st["beat"] * 0.6, s)
                pb.keyframe_insert("scale", frame=f, group=n)
        for fc in MB.T._fcurves(act, rig):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    _finish(rig, R, stride=(1.0, 1.6))
