"""Midnight Shift: plant the monsters' feet (Blender 5.3).

replant(rig) takes a monster's Walk and Run as its family keyed them (make_monster_anims.py, make_beast_anims.py,
make_hound_anims.py) and keeps what makes them its own: the hunch, the arms and what they hold, jaw, tail, robes. It
puts right what those sines had wrong, as gait.py did for the investigators (2026-12-23):

  feet       land, ride the ground back at exactly the figure's speed, peel off and swing (gait.Gait's foot path); two,
             or four with each pair's own beat
  body       on two legs the hips move over the standing foot; hips and shoulders turn with the leading leg and against
             it (they turned the wrong way); the head steady. Four legs: each girdle turns with its own leading leg
  legs       solved between the two, every knee ahead (a foreleg's too; a dog leg's hock is its foot)

STYLE holds what differs from the usual by monster. The families call replant() when they key; ground_clips.py runs
after it. For figures already built, from clips not yet planted (an Action remembers: act["planted"]):

  python tools/blender/monster_gait.py -- [--who golem,redcap] [--part 0/4] [--glb <dir>]
      (then node tools/blender/meshopt_glb.mjs <glb>)
"""

import argparse
import glob
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gait  # noqa: E402
import ground_clips  # noqa: E402

TAU = gait.TAU
Z = Vector((0, 0, 1))
Y = Vector((0, 1, 0))

# gait.STYLES' numbers for a leg 0.82 m long, scaled to the monster's. sway: metres; drop, turn, chest: degrees.
TWO = {
    "Walk": dict(stance=0.61, strike=12, flat=0.12, peel=0.62, push=45, lift=0.07, skew=1.7, out=5,
                 bob=0.017, bob_at=0.03, sway=0.02, drop=3.5, turn=6, chest=6),
    "Run": dict(stance=0.41, strike=5, flat=0.1, peel=0.6, push=45, lift=0.14, skew=1.15, out=4,
                bob=0.017, bob_at=0.23, sway=0.01, drop=3.5, turn=7, chest=9),
}
DOG = {   # on its toes: no heel to land on
    "Walk": dict(TWO["Walk"], strike=0, push=30, lift=0.09, skew=1.4, level=16, out=3, drop=4, turn=7, chest=8),
    "Run": dict(TWO["Run"], strike=0, push=32, lift=0.13, level=20, out=2, chest=10),
}
FOUR = {   # roll: how far the cannon or paw tips over its hoof, from landing to leaving
    "Walk": dict(stance=0.52, roll=(20, 30), lift=0.07, skew=1.3, level=38, out=0,
                 bob=0, bob_at=0, sway=0.008, drop=2, turn=4, chest=4),
    "Run": dict(stance=0.25, roll=(20, 34), lift=0.14, skew=1.2, level=50, out=0,
                bob=0, bob_at=0, sway=0, drop=0, turn=0, chest=0),
}
_HEAVY = dict(sway=0.034, drop=5, turn=7, chest=8, lift=0.05)
_STIFF = dict(sway=0.011, drop=1.5, turn=3, chest=2.5, bob=0.007)
_LADY = dict(sway=0.015, drop=4.5, turn=7, chest=5)
STYLE = {   # short: a shorter step; staff: the hand whose pole must clear the road
    "golem": _HEAVY, "clockwork-golem": _HEAVY, "shambler": dict(_HEAVY, drop=6, lift=0.03, push=30),
    "corrupted-yaksha": _HEAVY, "lesser-rakshasa": dict(sway=0.026, drop=4.5),
    "strigoi": _STIFF, "nachzehrer": _STIFF, "red-monarch": dict(_STIFF, bob=0.004, short=0.82, staff="R"), "death-coach-driver": _STIFF,
    "kuchisake-onna": _LADY,
}
SKIP = {"jiangshi": "it hops", "malformed-werewolf": "a limp of its own (make_malformed_anims.py)"}
LIMBS = (("thigh", "shin", "foot", "toe", "hips"), ("upperarm", "forearm", "hand", None, "chest"))
# When each foot lands, in cycles (make_hound_anims.py's beats): hind L, R, fore L, R. Its clips hold two cycles.
BEAT = {"Walk": (0.0, 0.5, 0.75, 0.25), "Run": (0.0, 0.92, 0.5, 0.42)}


class Feet(gait.Gait):
    """The foot paths of one pair of legs: gait.Gait's, on any bones."""

    def __init__(self, bones, limb, g, k, stride, lines):
        self.g, self.k, self.stride = g, k, stride
        up, lo, foot, toe, self.parent = limb
        toe = toe if toe and f"{toe}_L" in bones else None
        self.sole, self.floor = {}, {}
        self.names = {s: tuple(f"{n}_{s}" if n else None for n in (up, lo, foot, toe)) for s in "LR"}
        self.at, self.legs = {}, {}
        for s in "LR":
            u, l, f, t = self.names[s]
            a, b, c = (bones[n].head_local.copy() for n in (u, l, f))
            self.at.update({f"thigh_{s}": a, f"shin_{s}": b, f"foot_{s}": c,
                            f"toe_{s}": (bones[t].head_local if t else bones[f].tail_local).copy()})
            self.legs[s] = ((b - a).length, (c - b).length)
        self.lines = lines                                      # the feet's lines: {side: x}

    def low(self, s, pitch, toe):
        """How far below the ankle the foot's skin reaches, so turned (paws, claws, hooves: no two alike)."""
        P, w = self.sole[s]
        ankle, ball = (np.array(self.at[f"{n}_{s}"]) for n in ("foot", "toe"))
        a, b = (np.array(gait._rx(x).to_matrix()) for x in (pitch, toe))
        Q = (P - ankle) @ a.T
        T = a @ (ball - ankle) + (P - ball) @ b.T
        return float((Q[:, 2] * (1 - w) + T[:, 2] * w).min())

    def _stance(self, s, a):
        if "roll" in self.g:                                    # a cannon or a paw tips over its hoof all the way through
            (back, on), ankle, ball = self.g["roll"], self.at[f"foot_{s}"], self.at[f"toe_{s}"]
            pitch = toe = -back + (back + on) * a
            pivot = Vector((ball.x, ball.y, 0))
            p = pivot + gait._rx(pitch) @ (ankle - pivot) - Vector((ankle.x, ankle.y, 0))
            p.x += (1 if s == "L" else -1) * self.g["width"] * self.k
            p.y += -self.g["ahead"] * self.k + a * self.g["stance"] * self.stride
        else:
            p, pitch, toe = super()._stance(s, a)
        if s in self.sole:
            p.z = self.floor[s] - self.low(s, pitch, toe)
        return p, pitch, toe

    def foot(self, s, u):
        p, pitch, toe = super().foot(s, u)
        if s in self.sole:
            p.z = max(p.z, self.floor[s] - self.low(s, pitch, toe))
        p.x += self.lines[s] - (1 if s == "L" else -1) * self.g["width"] * self.k
        return p, pitch, toe

    def solve(self, s, hip, u):
        """World turns (from rest) of the leg's bones, the hip joint at `hip`."""
        ankle, pitch, toe = self.foot(s, u)
        l1, l2 = self.legs[s]
        to = ankle - hip
        r = max(abs(l1 - l2) * 1.02, min(to.length, (l1 + l2) * 0.9995))
        ax, fwd = to.normalized(), Vector((0, -1, 0))              # (every knee points ahead, a foreleg's too)
        yaw = gait._rz((1 if s == "L" else -1) * self.g["out"])
        front = yaw @ fwd
        bend = (front - front.dot(ax) * ax).normalized()
        c = (l1 * l1 + r * r - l2 * l2) / (2 * r)
        knee = hip + ax * c + bend * math.sqrt(max(0.0, l1 * l1 - c * c))
        a, b, f = (self.at[f"{n}_{s}"] for n in ("thigh", "shin", "foot"))
        turn = lambda v, w: (gait._basis(v, bend) @ gait._basis(w, fwd).transposed()).to_quaternion()   # noqa: E731
        n = self.names[s]
        out = {n[0]: turn(knee - hip, b - a), n[1]: turn(ankle - knee, f - b), n[2]: yaw @ gait._rx(pitch)}
        if n[3]:
            out[n[3]] = yaw @ gait._rx(toe)
        return out


def _sole(body, names):
    """A foot's skin at rest, and how much of each point is the toe's."""
    if not len(body.P):
        return (), ()
    par = lambda n, i: i >= 0 and (body.names[i] == n or par(n, body.parent[i]))   # noqa: E731
    foot = np.array([par(names[0], i) for i in range(len(body.names))])
    toe = np.array([bool(names[1]) and par(names[1], i) for i in range(len(body.names))])
    f, t = (body.W * foot[body.I]).sum(1), (body.W * toe[body.I]).sum(1)
    on = f > 0.5
    return body.P[on, :3], t[on] / f[on]


def _mean(qs):
    ref, m = qs[0], Vector((0, 0, 0, 0))
    for q in qs:
        m += Vector(q if q.dot(ref) >= 0 else -q)
    return Quaternion(m).normalized()


def _twist(q):
    """How far a turn goes round the vertical (radians)."""
    q = -q if q.w < 0 else q
    return q.to_exponential_map().z


def _replant(rig, clip, act, four):
    import make_test_anims as T
    bones, pbs = rig.data.bones, rig.pose.bones
    name = rig.users_collection[0].name
    dog = rig.get("legs") == "digitigrade"
    g = dict((FOUR if four else DOG if dog else TWO)[clip])
    own = STYLE.get(name, {})
    g.update({k: v for k, v in own.items() if k in g and (clip == "Walk" or k not in ("bob", "lift", "push"))})
    rig.animation_data.action = act
    if rig.animation_data.action_slot is None and act.slots:
        rig.animation_data.action_slot = act.slots[0]
    f0, f1 = int(act.frame_start), int(act.frame_end)
    N, cycles = f1 - f0, 2 if four else 1
    limbs = LIMBS if four else LIMBS[:1]
    chain = [n for n in ("hips", "spine", "chest", "neck", "head") if n in bones]
    feet = [f"{l[2]}_{s}" for l in limbs for s in "LR"]
    rest = {n: bones[n].matrix_local.to_quaternion() for n in bones.keys()}

    # The clip as it is: turns from rest in the world, and where the hips and ankles are.
    old, loc, foot, old_head = [], [], {n: [] for n in feet}, 0.0
    for f in range(f0, f1):
        bpy.context.scene.frame_set(f)
        old.append({n: pbs[n].matrix.to_quaternion() @ rest[n].inverted() for n in chain})
        old_head += pbs["head"].matrix.translation.z if "head" in bones else 0.0
        loc.append(pbs["hips"].matrix.translation.copy())
        for n in feet:
            foot[n].append(pbs[n].matrix.translation.copy())
    mean = {n: _mean([o[n] for o in old]) for n in chain}
    mid = sum(loc, Vector()) / N

    leg = sum(sum((bones[b].head_local - bones[a].head_local).length for a, b in ((f"thigh_{s}", f"shin_{s}"), (f"shin_{s}", f"foot_{s}"))) for s in "LR") / 2
    k = leg / 0.82
    was = rig["stride" if clip == "Walk" else "stride_run"]
    if four:                                                    # (a coach's wheels turn once a clip: its stride stays)
        stride = was / cycles * (1.0 if any(n.startswith("axle") for n in bones.keys()) else 0.88)
    elif clip == "Walk":                                        # as long as its own swing was, no longer than legs allow
        stride = min(was * 0.92, 1.62 * leg)
    else:
        stride = min(was * 1.18, 2.35 * leg)
    if not four:
        stride *= own.get("short", 1.0)
    stride = round(stride * cycles, 3) / cycles
    rig["stride" if clip == "Walk" else "stride_run"] = stride * cycles

    pairs, body_ = [], ground_clips.Body(rig)
    for limb in limbs:
        lines = {s: sum(p.x for p in foot[f"{limb[2]}_{s}"]) / N * (0.85 if not four else 1.0) for s in "LR"}
        g2 = dict(g, width=abs(lines["L"]), ahead=0.0)
        a = Feet(bones, limb, g2, k, stride, lines)
        # Under the joint it hangs from: the stance reaches a little less far ahead than behind (evenly for four).
        for s in "LR":
            P, w = _sole(body_, a.names[s][2:])
            if len(P):
                a.sole[s], a.floor[s] = (P, w), max(0.0, float(P[:, 2].min()))   # (the Shambler's drips stand it on tiptoe)
        pairs.append(a)

    def body(i, u):
        """The chain's turns and the hips' place at frame i, phase u."""
        c, m = math.cos(TAU * u), TAU * (u - (g["stance"] - 0.5) / 2)
        q = {}
        amp = math.radians
        hy = -amp(g["turn"]) * c
        lean = -amp(g["drop"]) * math.sin(m + 0.35)
        if four:
            cy = -amp(g["chest"]) * math.cos(TAU * (u + 0.25))
        else:
            cy = amp(g["chest"]) * math.cos(TAU * (u - 0.03))
        goal = {"hips": (hy, lean), "spine": ((hy + cy) / 2, lean * 0.4), "chest": (cy, -lean * 0.2), "neck": (cy * 0.4, 0), "head": (0, 0)}
        for n in chain:
            o = old[i][n]
            z = _twist(o @ mean[n].inverted())
            if four and clip == "Run":
                q[n] = o                                        # a gallop's back flexes, it doesn't twist
                continue
            z1, y1 = goal[n]
            if n in ("neck", "head") and four:
                z1 = 0
            q[n] = Quaternion(Z, z1) @ Quaternion(Y, y1) @ Quaternion(Z, -z) @ o
        p = loc[i].copy()
        if not four:
            p.x = mid.x + g["sway"] * k * math.sin(m)
            p.z = mid.z - g["bob"] * k * math.cos(2 * TAU * (u - g["bob_at"]))
        else:
            p.x += g["sway"] * k * math.sin(m)
        return q, p

    def joint(q, p, parent, at):
        """Where a rest point carried by `parent` is, the hips at p."""
        path, n = [], parent
        while n != "hips":
            path.append(n)
            n = bones[n].parent.name
        pos, up = p, "hips"
        for n in reversed(path):
            pos = pos + (q[up] if up in q else q["hips"]) @ (bones[n].head_local - bones[up].head_local)
            up = n
        return pos + q[parent] @ (at - bones[parent].head_local)

    if not four and "head" in bones:                            # a head carried far ahead swings wide: turn the chest less
        size = max(1.0, old_head / N)
        for _ in range(12):
            xs = [joint(*body(i, i / N), bones["head"].parent.name, bones["head"].head_local).x for i in range(N)]
            if max(xs) - min(xs) < 0.035 * size:
                break
            g["chest"] *= 0.85
            g["turn"] = max(2.5, g["turn"] * 0.93)
    frames = []
    for i in range(N):
        u = (i * cycles / N) % 1.0
        q, p = body(i, u)
        beats = [(a, s, (u - BEAT[clip][2 * j + (s == "R")]) if four else u + (0.5 if s == "R" else 0.0))
                 for j, a in enumerate(pairs) for s in "LR"]
        frames.append((q, p, [(a, s, b % 1.0, joint(q, p, a.parent, a.at[f"thigh_{s}"])) for a, s, b in beats]))
    for a in pairs:                                             # each pair steps evenly about its own joint
        ys = [h.y for _, _, L in frames for b, _, _, h in L if b is a]
        a.g["ahead"] = (g["stance"] * stride * (0.42 if not four else 0.5) - sum(ys) / len(ys)) / k
    # As upright as the clip was, unless a leg would have to stretch to reach the ground.
    def need(a, i):
        out = -1.0
        for b, s, u, h in frames[i][2]:
            if b is a:
                t = a.foot(s, u)[0]
                full = sum(a.legs[s]) * (0.997 if u < g["stance"] else 0.9995)
                out = max(out, h.z - t.z - math.sqrt(max(0.0, full * full - (h.x - t.x) ** 2 - (h.y - t.y) ** 2)))
        return out

    if four:                                                    # each pair stands where its legs reach best
        for a in pairs:
            at = a.g["ahead"]
            tries = []
            for d in range(-6, 7):
                a.g["ahead"] = at + 0.03 * d
                tries.append((max(need(a, i) for i in range(0, N // cycles, 2)), abs(d), a.g["ahead"]))
            a.g["ahead"] = min(tries)[2]
    dip = np.maximum(0.0, [max(need(a, i) for a in pairs) for i in range(N)])
    if four and clip == "Run":                                  # a gallop sinks onto each pair; everything else goes level
        w = 3
        wide = np.max([np.roll(dip, x) for x in range(-w, w + 1)], 0)
        kern = np.hanning(2 * w + 3)[1:-1]
        dip = sum(np.roll(wide, x) * q for x, q in zip(range(-w, w + 1), kern / kern.sum()))
    else:
        dip = np.full(N, dip.max())
    keyed = set(chain) | {n for a in pairs for s in "LR" for n in a.names[s] if n}
    prev = {}
    for i in range(N + 1):
        q, p, L = frames[i % N]
        world, drop = dict(q), float(dip[i % N])
        for a, s, b, h in L:
            world.update(a.solve(s, h - Vector((0, 0, drop)), b))
        for n in sorted(keyed, key=lambda n: len(bones[n].parent_recursive)):
            up = bones[n].parent.name if bones[n].parent else None
            wp = world.get(up)
            if wp is None:                                      # a bone between that isn't ours (a collarbone): as keyed
                wp = Quaternion()
                if up and up != "root":
                    bpy.context.scene.frame_set(f0 + i % N)
                    hold = pbs[up].matrix_basis.to_quaternion()
                    top = bones[up].parent.name
                    wp = world.get(top, Quaternion()) @ rest[up] @ hold @ rest[up].inverted()
            d = rest[n].inverted() @ (wp.inverted() @ world[n]) @ rest[n]
            if n in prev and prev[n].dot(d) < 0:
                d = -d
            prev[n] = d
            frames_key.append((f0 + i, n, d, rest["hips"].inverted() @ (p - Vector((0, 0, drop)) - bones["hips"].head_local) if n == "hips" else None))
    for f, n, d, l in frames_key:
        pbs[n].rotation_quaternion = d
        pbs[n].keyframe_insert("rotation_quaternion", frame=f, group=n)
        if l is not None:
            pbs[n].location = l
            pbs[n].keyframe_insert("location", frame=f, group=n)
    frames_key.clear()
    if "staff" in own:
        _lift_staff(rig, body_, own["staff"], f0, f1)
    for fc in T._fcurves(act, rig):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    act["planted"] = True
    print(f"PLANTED {name} {clip}: stride {was} -> {rig['stride' if clip == 'Walk' else 'stride_run']}, hips {-dip.max() * 100:.1f} cm, leg {leg:.2f} m")


def _lift_staff(rig, body, s, f0, f1):
    """Bend the elbow, the pole kept at its slant, until its butt clears the road all through the clip (else
    ground_clips lifts the whole figure off its feet)."""
    arm, hand = rig.pose.bones[f"forearm_{s}"], rig.pose.bones[f"hand_{s}"]
    idx = body.under(hand.name)
    scene = bpy.context.scene
    for _ in range(24):
        low = 1.0
        for f in range(f0, f1 + 1):
            scene.frame_set(f)
            low = min(low, float(body.pose(idx)[:, 2].min()))
        if low > 0.002:
            break
        for f in range(f0, f1 + 1):
            scene.frame_set(f)
            keep = hand.matrix.to_quaternion()
            ground_clips._turn(rig, arm, Vector((1, 0, 0)), math.radians(-2.5))
            m = keep.to_matrix().to_4x4()
            m.translation = hand.matrix.translation
            hand.matrix = m
            for pb in (arm, hand):
                pb.keyframe_insert("rotation_quaternion", frame=f, group=pb.name)


frames_key = []


def replant(rig, force=False):
    """Walk and Run on planted feet. force: the clips have just been keyed afresh."""
    four = rig.get("plan") == "quadruped"
    if rig.users_collection[0].name in SKIP:
        return
    if not all(f"{n}_{s}" in rig.data.bones for n in ("thigh", "shin", "foot") for s in "LR"):
        return
    if rig.get("plan") == "floater":                            # (the Ahool's legs hang)
        return
    for clip in ("Walk", "Run"):
        act = bpy.data.actions.get(clip)
        if act and (force or not act.get("planted")):
            _replant(rig, clip, act, four)
    rig.animation_data.action = bpy.data.actions.get("Idle")
    bpy.context.scene.frame_set(1)


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="monster_gait.py")
    ap.add_argument("--who", default="")
    ap.add_argument("--part", default="0/1")
    ap.add_argument("--models", default=os.path.join(HERE, "models"), help="read the .blend files here (and save them here)")
    ap.add_argument("--glb")
    a = ap.parse_args(argv)
    import sculpt_kit as S
    out = a.glb or os.path.join(S.REPO, "public", "models", "monsters")
    have = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(S.REPO, "public", "models", "monsters", "*.glb"))}
    i, n = (int(x) for x in a.part.split("/"))
    for w in ([w for w in a.who.split(",") if w] or sorted(have))[i::n]:
        path = os.path.join(a.models, f"{w}.blend")
        bpy.ops.wm.open_mainfile(filepath=path)
        rig = bpy.data.objects["rig"]
        fresh = [c for c in ("Walk", "Run") if c in bpy.data.actions and not bpy.data.actions[c].get("planted")]
        replant(rig)
        fresh = [c for c in fresh if bpy.data.actions[c].get("planted")]
        if not fresh:
            continue
        ground_clips.ground(rig, skip=[x.name for x in bpy.data.actions if x.name not in fresh])
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_mainfile(compress=True)
        S.export(rig.users_collection[0], rig, os.path.join(os.path.abspath(out), f"{w}.glb"))
        print(f"DONE {w}")


if __name__ == "__main__" and bpy.app.background:
    _cli()
