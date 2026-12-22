"""Midnight Shift: keep every monster's clips out of the road (Blender 5.3 + numpy; designer, 2026-12-22).

ground(rig) runs over every keyed frame of every clip, on the skinned body itself (the ground is world z 0 at the
figure's origin; nothing of it may go below):

  0. the trunk and head land first: the hips lift by however far those are under;
  1. robes, tails, wisps and ribbons bend joint by joint, root to tip, so they lie along the ground;
  2. a limb that goes under while lying nearer flat than upright (a fall, a crab's leg) turns up at its shoulder or
     hip; one that is upright (a crouch, a lunge) is left for step 3, with a smooth share of both in between;
  3. whatever is still under lifts the hips by that much. A figure with no hips (the Poltergeist's cloud, the Adze's
     cocoon) lifts each loose piece on its own.

  4. fast limbs that dip between two good frames lift the hips on both.

The turns are smoothed over a few frames before step 3 (a limb pointing straight down has no steady way to fold), so
nothing pops, and loops stay closed. sculpt_kit.build runs it on
every new figure. For figures already built:

  python tools/blender/ground_clips.py -- --who wendigo,redcap     (then node tools/blender/meshopt_glb.mjs <glb>)
"""

import argparse
import math
import os
import re
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

LIMB = re.compile(r"^(leg\d_)?(thigh|upperarm|wingarm)_[LR]$|^(thigh|upperarm)_[FB][LR]$")
SOFT = re.compile(r"^(skirt|tail|wisp|ribbon|hair|train|rag|gut|whip|tongue|chain)_")


SINKS = {"Shadow_Trap"}                    # clips meant to go into the ground (the Barghest vanishes into a shadow)


class Body:
    """The figure's skin in numpy: rest positions and up to 4 bones a vertex."""

    def __init__(self, rig):
        self.rig = rig
        self.names = [b.name for b in rig.data.bones]
        ix = {n: i for i, n in enumerate(self.names)}
        self.rest_inv = np.array([np.array(b.matrix_local.inverted()) for b in rig.data.bones])
        P, I, W = [], [], []
        for o in rig.children:
            if o.type != "MESH" or "shadow" in o.name.lower() or not any(m.type == "ARMATURE" for m in o.modifiers):
                continue
            gn = {g.index: ix.get(g.name) for g in o.vertex_groups}
            M = rig.matrix_world.inverted() @ o.matrix_world
            for v in o.data.vertices:
                g = sorted(((e.weight, gn[e.group]) for e in v.groups if gn.get(e.group) is not None), reverse=True)[:4]
                if not g:
                    continue
                g += [(0.0, 0)] * (4 - len(g))
                P.append(tuple(M @ v.co) + (1.0,))
                W.append([x for x, _ in g])
                I.append([i for _, i in g])
        self.P, self.W, self.I = np.array(P), np.array(W), np.array(I)
        if len(P):
            self.W /= self.W.sum(1, keepdims=True)
            self.own = self.I[:, 0]
        self.parent = [ix[b.parent.name] if b.parent else -1 for b in rig.data.bones]

    def under(self, root):
        """Vertices owned by `root` or anything hanging from it."""
        r = self.names.index(root)
        hit = np.zeros(len(self.names), bool)
        for i in range(len(self.names)):
            j = i
            while j >= 0:
                if j == r:
                    hit[i] = True
                    break
                j = self.parent[j]
        return np.flatnonzero(hit[self.own])

    def pose(self, idx=None):
        """Posed positions (armature space)."""
        M = np.array([np.array(self.rig.pose.bones[n].matrix) for n in self.names]) @ self.rest_inv
        P, W, I = (self.P, self.W, self.I) if idx is None else (self.P[idx], self.W[idx], self.I[idx])
        return np.einsum("vk,vkij,vj->vi", W, M[I][:, :, :3, :], P)


def _turn(rig, pb, axis, ang):
    """Turn a posed bone about an armature-space axis through its own head."""
    h = pb.matrix.translation.copy()
    pb.matrix = Matrix.Translation(h) @ Quaternion(axis, ang).to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()


def _raise(rig, body, name, idx, steep, lean):
    """Turn bone `name` up until its lowest vertex is on the ground (a share of it for a limb steeper
    than `steep` degrees less 26; None: always all of it).
    lean: the way it folds when it points straight down."""
    pb = rig.pose.bones[name]
    moved = False
    for _ in range(4):
        Q = body.pose(idx)
        if steep is None:                                                # (the next joint has to clear it too)
            Q = np.concatenate([Q, [np.array(pb.tail) - (0, 0, 0.01)]])
        i = int(np.argmin(Q[:, 2]))
        if Q[i, 2] >= -1e-4:
            break
        h = np.array(pb.matrix.translation)
        d = Q[i] - h
        r = float(np.linalg.norm(d))
        if h[2] <= 0.004 or r < 1e-3:
            break
        a0 = math.asin(max(-1, min(1, -d[2] / r)))                       # how steeply it points down now
        a1 = math.asin(max(-1, min(1, h[2] / r)))                        # ...and with its tip on the ground
        share = 1.0
        if steep:
            t = max(0.0, min(1.0, (math.radians(steep) - a0) / math.radians(26)))
            share = t * t * (3 - 2 * t)
        if share < 0.01:
            break
        side = Vector((d[0] + lean[0] * r * 0.6, d[1] + lean[1] * r * 0.6, 0)).normalized()
        _turn(rig, pb, side.cross(Vector((0, 0, 1))), min(a0 - a1, 1.2) * share)
        moved = True
        if share < 0.99:
            break
    return moved


def ground_action(rig, body, act):
    """One clip. Returns (the deepest it went, the most the body had to be lifted), in metres."""
    rig.animation_data.action = act
    if rig.animation_data.action_slot is None and act.slots:
        rig.animation_data.action_slot = act.slots[0]
    f0, f1 = int(act.frame_start), int(act.frame_end)
    pbs = rig.pose.bones
    for pb in pbs:                                                       # (nothing left over from the clip before)
        pb.matrix_basis = Matrix.Identity(4)
    depth = {n: (0 if not rig.data.bones[n].parent else 1 + len(rig.data.bones[n].parent_recursive)) for n in body.names}
    soft = sorted((n for n in body.names if SOFT.match(n)), key=lambda n: depth[n])
    limbs = [n for n in body.names if LIMB.match(n)]
    if "Death" in act.name:                                              # (and its hands lie flat, claws and all)
        limbs += [n for n in body.names if n.startswith("hand_")]
    owned = {n: np.flatnonzero(body.own == body.names.index(n)) for n in soft}
    below = {n: body.under(n) for n in limbs}
    if "Death" in act.name:                                              # (the arm settles on its wrist, then the hand)
        for n in limbs:
            if "upperarm" in n:
                hand = {body.names.index(h) for h in body.names if h.startswith("hand_") and h[5:] == n[9:]}
                below[n] = np.array([i for i in below[n] if body.own[i] not in hand], int)
    hips = "hips" if "hips" in pbs else None
    loose = [n for n in body.names if rig.data.bones[n].parent and rig.data.bones[n].parent.name == "root"
             and n != "hips" and not n.startswith("socket_")]
    loose_v = {n: body.under(n) for n in loose}
    mine = body.under("hips") if hips else None                           # (what the hips carry)
    moving = set(soft + limbs + loose + ([hips] if hips else []))
    steep = None if "Death" in act.name else 68.0                       # (a falling body's legs fold; a standing one's don't)

    fringe = np.zeros(len(body.P), bool)
    for n in soft + limbs:
        fringe[body.under(n)] = True
    core = np.array([i for i in (mine if hips else ()) if not fringe[i]], int)

    def lift(n, idx):
        nonlocal lifted
        Q = body.pose(idx)
        z = float(Q[:, 2].min()) if len(Q) else 0.0
        if z < -1e-4:
            lifted = max(lifted, -z)
            pb = pbs[n]
            pb.location = pb.location + rig.data.bones[n].matrix_local.to_quaternion().inverted() @ Vector((0, 0, -z))
            touched.setdefault(n, set()).add("location")
            bpy.context.view_layer.update()
    touched, worst, lifted = {}, 0.0, 0.0
    frames = list(range(f0, f1 + 1))
    was, core_loc, turn = [], [], {n: np.zeros((len(frames), 3)) for n in soft + limbs}
    for k, f in enumerate(frames):
        bpy.context.scene.frame_set(f)
        was.append({n: (pbs[n].location.copy(), pbs[n].rotation_quaternion.copy()) for n in moving})
        low = float(body.pose()[:, 2].min())
        worst = max(worst, -low)
        if low < -1e-4:
            if hips:
                lift(hips, core)
            mid = np.array(pbs[hips].matrix.translation) if hips else np.zeros(3)
            for group, own, lim, cloth in ((soft, owned, None, True), (limbs, below, steep, False)):
                for n in group:
                    o = np.array(pbs[n].matrix.translation) - mid
                    r = math.hypot(o[0], o[1])
                    lean = (o[0] / r, o[1] / r) if cloth and r > 0.02 else (0.0, -1.0) if "thigh" in n and "leg" not in n \
                        else (o[0] / max(r, 1e-6), o[1] / max(r, 1e-6))
                    if len(own[n]) and _raise(rig, body, n, own[n], lim, lean):
                        touched.setdefault(n, set()).add("rotation_quaternion")
                        d = was[-1][n][1].inverted() @ pbs[n].rotation_quaternion
                        d = -d if d.w < 0 else d
                        turn[n][k] = np.array(d.to_exponential_map())
        core_loc.append(pbs[hips].location.copy() if hips else None)
    kern = np.exp(-0.5 * (np.arange(-4, 5) / 1.6) ** 2)
    kern /= kern.sum()
    n_f = len(frames)
    for n in turn:                                                       # (a loop's first and last frames are one pose)
        if act.use_cyclic:
            ix = [[(k + j) % (n_f - 1) for j in range(-4, 5)] for k in range(n_f)]
        else:
            ix = [[min(n_f - 1, max(0, k + j)) for j in range(-4, 5)] for k in range(n_f)]
        turn[n] = np.einsum("j,kjx->kx", kern, turn[n][np.array(ix)])
    out = {}
    for k, f in enumerate(frames):
        bpy.context.scene.frame_set(f)
        for n in moving:
            loc, q = was[k][n]
            if n in turn and "rotation_quaternion" in touched.get(n, ()):
                q = q @ Quaternion(Vector(turn[n][k]))
            pbs[n].location, pbs[n].rotation_quaternion = (core_loc[k] if n == hips else loc), q
        bpy.context.view_layer.update()
        for n in ([hips] if hips else []) + loose:
            lift(n, mine if n == hips else loose_v[n])
        out[f] = {n: (pbs[n].location.copy(), pbs[n].rotation_quaternion.copy()) for n in moving}
    for n, paths in touched.items():
        prev = None
        for f in range(f0, f1 + 1):
            loc, q = out[f][n]
            if "location" in paths:
                pbs[n].location = loc
                pbs[n].keyframe_insert("location", frame=f, group=n)
            if "rotation_quaternion" in paths:
                if prev is not None and prev.dot(q) < 0:
                    q = -q
                prev = q
                pbs[n].rotation_quaternion = q
                pbs[n].keyframe_insert("rotation_quaternion", frame=f, group=n)
    if hips:                                                             # fast limbs can dip between two good frames: lift both
        need = np.zeros(n_f)
        for k in range(n_f - 1):
            bpy.context.scene.frame_set(frames[k], subframe=0.5)
            z = -float(body.pose(mine)[:, 2].min())
            if z > 0.01:
                need[k], need[k + 1] = max(need[k], z), max(need[k + 1], z)
        if act.use_cyclic:
            need[0] = need[-1] = max(need[0], need[-1])
        if need.any():
            touched.setdefault(hips, set()).add("location")
            up = rig.data.bones[hips].matrix_local.to_quaternion().inverted()
            for k, f in enumerate(frames):
                pbs[hips].location = out[f][hips][0] + up @ Vector((0, 0, need[k]))
                pbs[hips].keyframe_insert("location", frame=f, group=hips)
    if touched:
        import make_test_anims as T
        for fc in T._fcurves(act, rig):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    return worst, lifted


def ground(rig, skip=(), verbose=True):
    body = Body(rig)
    if not len(body.P):
        return
    for act in [a for a in bpy.data.actions if a.use_fake_user and a.name not in skip and a.name not in SINKS]:
        worst, lifted = ground_action(rig, body, act)
        if verbose and worst > 0.002:
            print(f"GROUNDED {act.name}: was {worst * 100:.1f} cm under; body lifted at most {lifted * 100:.1f} cm")
    if "Idle" in bpy.data.actions:
        rig.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(prog="ground_clips.py")
    ap.add_argument("--who", required=True)
    a = ap.parse_args(argv)
    import sculpt_kit as S
    for name in a.who.split(","):
        blend = os.path.join(HERE, "models", f"{name}.blend")
        bpy.ops.wm.open_mainfile(filepath=blend)
        rig = bpy.data.objects["rig"]
        ground(rig)
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        S.export(rig.users_collection[0], rig, os.path.join(S.REPO, "public", "models", "monsters", f"{name}.glb"))
        print(f"DONE {name}")


if __name__ == "__main__" and bpy.app.background:
    _cli()
