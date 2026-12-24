"""Midnight Shift: the event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

What an investigator does when an Event card turns up, and how they stand afterwards. Built exactly as
make_skill_anims.py builds the skill clips (one bare armature at 1.78 m, bound to every figure by bone name), in a
file of its own because skill-clips.glb is near its limit: public/models/investigators/event-clips.glb.

For each Mindset:
  React_<Name>        the whole reaction, about 5 s: notice, react, resolve (the first time a sight is seen)
  React_<Name>_Short  the same in about 2 s (after that)
  Idle_<Name>         how they stand while they have it (loops)
For each Cursed Object: Find_<Name>, Hold_<Name> (loops while the player chooses), Use_<Name>_<Ending>, and one
Leave_Object for them all; _Short after the first time.
Events, in seconds (src/play/eventActs.js moves the props by them; what each means is written there, per Mindset).

  blender --background --factory-startup --python make_event_anims.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Euler, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_skill_anims as S  # noqa: E402

GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips.glb")
P, reach = S.P, S.reach


def sides(y, z, half=0.2, palms=(0, -0.5, -0.6)):
    """Both hands on the sides of a box centred `y` ahead and `z` above the chest bone."""
    p = reach("R", (-half, y, z), (0, -1, 0.15), palms, elbow=(-1, 0.3, -0.5))
    p.update(reach("L", (half, y, z), (0, -1, 0.15), palms, elbow=(1, 0.3, -0.5)))
    return p


def fists(breath=0.0, look=0.0, sway=0.0):
    """Reckless, standing: feet apart, weight forward, shoulders up, both arms held off the body, fists shut, glaring
    from under the brow. `breath` 0-1: how full the chest is."""
    b = breath
    arms = {"upperarm_R": ("a", (-0.66, 0.34, -1 + 0.06 * b)), "forearm_R": ("a", (0.12, -0.95, -0.62 + 0.1 * b)), "hand_R": ("r", (0, 0, 0)),
            "upperarm_L": ("a", (0.66, 0.34, -1 + 0.06 * b)), "forearm_L": ("a", (-0.12, -0.95, -0.62 + 0.1 * b)), "hand_L": ("r", (0, 0, 0))}
    return P(arms, shoulder_L=(0, -10 - 6 * b, 0), shoulder_R=(0, 10 + 6 * b, 0),
             hips=(2, 0, 0), spine=(12 - 3 * b, 0, sway), chest=(13 - 8 * b, 0, sway), neck=(4, 0, look * 0.4),
             head=(-9 + 4 * b, 0, look),
             thigh_L=(-20, -9, 0), shin_L=(22, 0, 0), foot_L=(-4, 9, 0), thigh_R=(6, 9, 0), shin_R=(14, 0, 0),
             foot_R=(-20, -9, 0), hips_loc=(0, -0.02, -0.04))


STEP = P(thigh_L=(-20, 0, 0), shin_L=(18, 0, 0), foot_L=(2, 0, 0), thigh_R=(8, 0, 0), shin_R=(8, 0, 0), foot_R=(-14, 0, 0))
LEAN = P(hips=(8, 0, 0), spine=(10, 0, 0), chest=(12, 0, 0))


def _heave(t):
    """Both hands on the box, up over the head, and down on the ground, from `t` (the grab) on."""
    return [
        (t, P(sides(-0.5, -0.2), LEAN, STEP, neck=(4, 0, 0), head=(6, 0, 0), hips_loc=(0, -0.05, -0.06))),
        (t + 0.12, P(sides(-0.47, -0.16), LEAN, STEP, neck=(2, 0, 0), head=(2, 0, 0), hips_loc=(0, -0.05, -0.07))),
        (t + 0.42, P(sides(-0.12, 0.56, palms=(0, -0.2, 1)), STEP, hips=(-4, 0, 0), spine=(-9, 0, -4), chest=(-12, 0, -7),
                     neck=(6, 0, 4), head=(10, 0, 8), hips_loc=(0, 0.03, 0.0))),
        (t + 0.54, P(sides(-0.06, 0.55, palms=(0, -0.2, 1)), STEP, hips=(-6, 0, 0), spine=(-11, 0, -5), chest=(-14, 0, -9),
                     neck=(8, 0, 6), head=(12, 0, 10), hips_loc=(0, 0.045, 0.0))),
        (t + 0.72, P(sides(-0.52, -0.02, palms=(0, -1, -0.4)), hips=(12, 0, 12), spine=(16, 0, 14), chest=(20, 0, 20),
                     neck=(0, 0, -4), head=(-4, 0, -6), thigh_L=(-42, 0, 0), shin_L=(34, 0, 0), foot_L=(8, 0, 0),
                     thigh_R=(12, 0, 0), shin_R=(20, 0, 0), foot_R=(-10, 0, 0), hips_loc=(0, -0.12, -0.09))),
        (t + 0.88, P(reach("R", (-0.3, -0.36, -0.42), (0, -1, -0.3), (0, -0.4, -1)),
                     reach("L", (0.3, -0.36, -0.42), (0, -1, -0.3), (0, -0.4, -1)),
                     hips=(14, 0, 14), spine=(20, 0, 16), chest=(22, 0, 22), neck=(-6, 0, -4), head=(-10, 0, -6),
                     thigh_L=(-46, 0, 0), shin_L=(40, 0, 0), foot_L=(6, 0, 0), thigh_R=(8, 0, 0), shin_R=(26, 0, 0),
                     foot_R=(-10, 0, 0), hips_loc=(0, -0.12, -0.115))),
    ]


def react_reckless():
    """Picks one up, reads it, looks again, flings it away; then the whole box goes over their head and into the ground."""
    down = P(neck=(8, 0, 0), head=(16, 0, 0))
    read = reach("R", (-0.05, -0.33, 0.1), (0.05, 0.25, 1), (0.2, -0.6, 0.5), elbow=(-0.8, -0.1, -1))
    near = reach("R", (-0.03, -0.27, 0.15), (0.05, 0.2, 1), (0.2, -0.6, 0.5), elbow=(-0.9, -0.1, -0.8))
    hang = S.LEFT_DOWN
    return [
        (0.0, None),
        (0.3, P(hang, chest=(-3, 0, 0), neck=(-2, 0, 0), head=(4, 0, 0), hips_loc=(0, 0.02, 0))),               # it catches the eye
        (0.62, P(hang, down, spine=(5, 0, 0), chest=(6, 0, 0), hips_loc=(0, -0.02, -0.01))),
        (0.95, P(reach("R", (-0.08, -0.5, -0.12), (0, -1, 0.1), (0, -0.6, -0.8)), hang, down, LEAN, STEP, hips_loc=(0, -0.04, -0.03))),
        (1.3, P(read, hang, spine=(2, 0, 0), chest=(3, 0, 0), neck=(6, 0, 3), head=(12, 0, 6))),
        (1.62, P(read, hang, spine=(2, 0, 0), chest=(4, 0, 0), neck=(6, 0, -2), head=(13, 0, -5))),               # along the line
        (1.85, P(near, hang, spine=(4, 0, 0), chest=(7, 0, 0), neck=(9, 0, 0), head=(14, 0, 2),                   # it can't say that
                 shoulder_R=(0, 5, 0), shoulder_L=(0, -5, 0))),
        (2.1, P(near, hang, spine=(4, 0, 0), chest=(7, 0, 0), neck=(6, 0, 5), head=(9, 0, 13), shoulder_R=(0, 7, 0), shoulder_L=(0, -7, 0))),
        (2.3, P(near, hang, spine=(4, 0, 0), chest=(6, 0, 0), neck=(5, 0, -5), head=(8, 0, -13), shoulder_R=(0, 8, 0), shoulder_L=(0, -8, 0))),
        (2.46, P(reach("R", (0.12, -0.3, 0.12), (0.6, 0, 0.8), (0.6, -0.6, 0), elbow=(-0.6, -0.8, -0.2)), hang,
                 spine=(2, 0, 8), chest=(2, 0, 14), neck=(2, 0, -6), head=(4, 0, -10), shoulder_R=(0, 8, 0))),
        (2.64, P(reach("R", (-0.5, -0.26, 0.02), (-0.8, -0.3, 0.2), (-0.8, -0.4, -0.2), elbow=(-0.6, 0.6, -0.6)), hang,
                 spine=(4, 0, -8), chest=(6, 0, -14), neck=(2, 0, 8), head=(6, 0, 12), hips_loc=(0, -0.02, -0.01))),
        *_heave(2.95),
        (4.12, fists(0.0, 26, 4)),
        (4.5, fists(1.0, 22, 3)),
        (4.85, fists(0.1, -8)),
        (5.2, fists(0.5, 0)),
    ]


def react_reckless_short():
    return [
        (0.0, None),
        (0.24, P(S.LEFT_DOWN, neck=(8, 0, 0), head=(16, 0, 0), spine=(4, 0, 0), chest=(6, 0, 0))),
        *_heave(0.48),
        (1.68, fists(0.0, 24, 4)),
        (2.1, fists(0.8, 0)),
    ]


def idle_reckless():
    """Hard breaths, never still: glaring one way, then the other."""
    return [
        (0.0, fists(0.5, 0)),
        (0.5, fists(1.0, 4, 1)),
        (1.1, fists(0.0, 16, 2)),
        (1.7, fists(1.0, 18, 2)),
        (2.2, fists(0.1, -12, -2)),
        (2.8, fists(1.0, -16, -2)),
        (3.4, fists(0.0, -6, -1)),
        (4.0, fists(0.5, 0)),
    ]


# ---- the other six: hands put at points of the scene ----------------------------------------------------------------
# The props stand still while the body leans, so these poses aim the hands in the scene's own frame: (x to their left,
# metres ahead, metres up) from the spot they stand on. The points are eventActs.js's too: change both.

def _torso(pose):
    """The chest's place and turn in a pose (as make_test_anims.Rig.solve turns it)."""
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    b = rig.data.bones
    chain = [b["chest"]]
    while chain[-1].parent and chain[-1].parent.name != "root":
        chain.append(chain[-1].parent)
    q, at, last = Quaternion(), None, None
    for n in reversed(chain):
        at = n.head_local + Vector(pose.get("hips_loc", (0, 0, 0))) * (b["hips"].head_local.z / 0.95) if at is None else at + q @ (n.head_local - last)
        spec = pose.get(n.name)
        if spec:
            q = q @ Euler([math.radians(a) for a in spec[1]], "XYZ").to_quaternion()
        last = n.head_local
    return at, q


def H(body, R=None, L=None):
    """`body` with the hands at scene points: each (at, holds, hand[, elbow]), all in the scene's frame."""
    c, q = _torso(body)
    inv = q.inverted()
    out = dict(body)

    def turn(v):
        return tuple(inv @ Vector((v[0], -v[1], v[2])))
    for side, h in (("R", R), ("L", L)):
        if h:
            at, holds, hand = h[:3]
            local = inv @ (Vector((at[0], -at[1], at[2])) - c)
            out.update(reach(side, tuple(local), turn(holds), turn(hand), turn(h[3]) if len(h) > 3 else None))
    return out


LD = S.LEFT_DOWN
RD = {"upperarm_R": ("a", (-0.3, 0.05, -1)), "forearm_R": ("a", (-0.14, -0.28, -1)), "hand_R": ("r", (0, 0, 0))}
TORCH = {"upperarm_L": ("a", (0.4, -0.55, -0.75)), "forearm_L": ("a", (0.0, -1, 0.18)), "hand_L": ("f", (-0.25, -0.35, -0.9), (0, -1, 0.1))}
UP, FWD, DOWN = (0, 0, 1), (0, 1, 0), (0, 0, -1)


def body(lean=0, turn=0, look=(0, 0), roll=0, loc=(0, 0, 0), **more):
    """A torso leaning `lean` degrees ahead and turned `turn` to the left, the head at `look` (down, left)."""
    return P(hips=(lean * 0.25, 0, turn * 0.3), spine=(lean * 0.35, roll * 0.5, turn * 0.3), chest=(lean * 0.4, roll * 0.5, turn * 0.4),
             neck=(look[0] * 0.35, 0, look[1] * 0.4), head=(look[0] * 0.65, 0, look[1] * 0.6), hips_loc=loc, **more)


def legs(fwd="L", step=16, knee=14, wide=3):
    """One foot `step` degrees ahead, the other behind, knees soft, both flat."""
    a, b = fwd, "R" if fwd == "L" else "L"
    s = {"L": -1, "R": 1}
    return {f"thigh_{a}": ("r", (-step, s[a] * wide, 0)), f"shin_{a}": ("r", (knee, 0, 0)), f"foot_{a}": ("r", (step - knee, -s[a] * wide, 0)),
            f"thigh_{b}": ("r", (step * 0.55, s[b] * wide, 0)), f"shin_{b}": ("r", (knee * 0.7, 0, 0)),
            f"foot_{b}": ("r", (-step * 0.55 - knee * 0.7, -s[b] * wide, 0))}


# -- Rushed: dread. Something says there is no time.

def _on_toes(up=0.0, look=0, wrist=0.0, turn=0):
    """Ready to go: weight over the front foot, heels light, the free hand never still."""
    t = P(body(9, turn, (2, look), loc=(0, -0.03, -0.035 + 0.02 * up)), legs("L", 20, 24 - 8 * up))
    arm = {"upperarm_R": ("a", (-0.4, 0.35, -1)), "forearm_R": ("a", (0.1, -1, -0.15 + 0.3 * up)), "hand_R": ("r", (0, 0, 0))}
    p = P(t, arm, TORCH, shoulder_L=(0, -6, 0), shoulder_R=(0, 6, 0))
    if wrist:
        p = P(H(t, L=((0.1, 0.36, 1.26 + 0.04 * wrist), (-1, 0.15, 0), (-0.9, 0.3, 0.1), (1, 0, -0.6))), arm, shoulder_L=(0, -6, 0), shoulder_R=(0, 6, 0),
              neck=(12, 0, 6), head=(20, 0, 10))
    return p


HOOK = (-0.2, 0.5, 0.86)


def _rushed(read):
    take = P(H(P(body(16, 0, (16, -8), loc=(0, -0.03, -0.03)), legs("L", 18, 16)), R=(HOOK if not read else (-0.14, 0.52, 0.84), UP, (0.3, 1, -0.3))), LD)
    if read:
        hold = lambda y, n, l=0: P(H(body(4, 0, (22 + n, l)), R=((-0.06, 0.36 + y, 1.34), (0.05, -0.25, 1), (0.2, 0.6, 0.5), (-0.8, 0.1, -1))), LD)
    else:
        hold = lambda y, n, l=0: P(H(body(3, 0, (6 + n, l), roll=2), R=((-0.135, 0.06 + y, 1.545), (0.0, -0.3, 1), (0.25, 0.4, 0.8), (-1, 0.1, -0.7))), LD)
    return take, hold


def _go(t, end):
    """Checks the wrist, backs off, turns to leave: from `t` to `end`."""
    n = (end - t) / 2.0
    wrist = P(H(P(body(6, 0, (30, 8), loc=(0, 0.03, -0.01)), legs("R", 10, 8)), L=((0.08, 0.32, 1.27), (-1, 0.1, 0), (-0.9, 0.3, 0.1), (1, 0, -0.6)),
                R=((-0.02, 0.33, 1.25), (0.2, 0.5, 1), (0.9, 0.4, 0.1), (-1, 0, -0.6))))
    back = P(body(-4, 0, (2, 0), loc=(0, 0.13, -0.03)), legs("L", 24, 12), LD, RD, shoulder_L=(0, -8, 0), shoulder_R=(0, 8, 0))
    away = P(body(8, 34, (0, 40), loc=(0, 0.08, -0.05)), legs("L", 24, 26), LD, RD)
    return [(t, wrist), (t + 0.42 * n, P(wrist, head=(22, 0, 8))), (t + 0.86 * n, back), (t + 1.35 * n, away), (t + 1.62 * n, P(away, head=(0, 0, -22), neck=(0, 0, -12))),
            (end, _on_toes(0.4, 0))]


def react_rushed(read=False):
    take, hold = _rushed(read)
    let = P(H(body(-3, 0, (10, 0), loc=(0, 0.03, 0)), R=((-0.22, 0.44, 1.2), (0, 0, 1), (0.1, 0.9, -0.6), (-1, 0, -0.5))), LD, shoulder_L=(0, -8, 0), shoulder_R=(0, 8, 0))
    return [
        (0.0, None),
        (0.3, P(body(0, 0, (4, -6), loc=(0, 0.01, 0)), LD, RD)),
        (0.62, P(body(6, 0, (18, -10)), legs("L", 12, 10), LD, RD)),
        (0.95, take),
        (1.4, hold(0.0, 0)),
        (1.75, hold(0.0, 4, 5)),
        (2.15, hold(0.01, -2, -4)),                       # it stops them
        (2.45, P(hold(0.0, -6, 0), shoulder_L=(0, -9, 0), shoulder_R=(0, 9, 0))),
        (2.95, P(hold(0.01, -8, 14 if not read else 0), shoulder_L=(0, -10, 0), shoulder_R=(0, 10, 0))),
        (3.2, let),
        *_go(3.55, 5.4),
    ]


def react_rushed_short(read=False):
    take, hold = _rushed(read)
    return [(0.0, None), (0.38, take), (0.72, hold(0.0, 0)), (1.0, P(hold(0.01, -6, 0), shoulder_L=(0, -9, 0), shoulder_R=(0, 9, 0))),
                    *_go(1.4, 2.4)]


def idle_rushed():
    return [(0.0, _on_toes(0.3, 0)), (0.3, _on_toes(1, 8)), (0.6, _on_toes(0, 24)), (0.95, _on_toes(1, 28)), (1.3, _on_toes(0, 6)), (1.6, _on_toes(0.7, -14)),
            (1.95, _on_toes(0, -28)), (2.3, _on_toes(1, -20)), (2.7, _on_toes(0, 0, 0.5)), (3.1, _on_toes(0.6, 0, 1)), (3.4, _on_toes(0, 0, 0.4)), (3.8, _on_toes(0.3, 0))]


# -- Meticulous: fixation. One thing is in the wrong place, and only they see it.

PIN_FIX, PIN_BAD, PIN_GOOD = (0.2, 0.56, 1.52), (-0.24, 0.56, 1.22), (-0.24, 0.56, 1.5)


def _chin(nod=0, look=0, sway=0):
    """Upright and still, a hand at the chin."""
    t = P(body(1, 0, (6 + nod, look), roll=sway), legs("R", 5, 4, 2))
    return P(H(t, R=((-0.02, 0.17, 1.47), (0.5, 0.3, 1), (0.3, 0.1, 1), (-0.5, 0.5, -1))))


def _point(at, lean=10, look=(4, 0), loc=(0, -0.05, -0.01)):
    x, y, z = at
    return P(H(P(body(lean, 0, look, loc=loc), legs("L", 14, 10)), R=((x - 0.01, y - 0.09, z), (0.2, 0.2, 1), (0.1, 1, 0.15), (-0.8, 0, -1))), LD)


def react_meticulous():
    along = tuple(f + (b - f) * 0.5 for f, b in zip(PIN_FIX, PIN_BAD))
    return [
        (0.0, None),
        (0.35, P(body(3, 0, (-2, 0)), LD, RD)),
        (0.8, P(body(11, 0, (2, 8), roll=3, loc=(0, -0.05, -0.01)), legs("L", 14, 10), LD, RD)),        # leans in
        (1.25, _point(PIN_FIX, look=(-2, 12))),
        (1.7, _point(along, look=(0, 0))),
        (2.1, _point(PIN_BAD, look=(8, -12))),                                                            # there
        (2.55, _point(PIN_BAD, 13, look=(8, -14), loc=(0, -0.08, -0.015))),
        (3.1, _point(PIN_GOOD, 11, look=(-3, -12))),
        (3.35, _point(PIN_GOOD, 13, look=(-3, -12), loc=(0, -0.07, -0.01))),                              # pressed home
        (3.95, P(body(-2, 0, (0, 0), loc=(0, 0.06, 0)), legs("R", 8, 6), LD, RD)),
        (4.45, _chin(-2, 0)),
        (4.75, _chin(10, 0)),
        (5.0, _chin(0, 0)),
        (5.4, _chin(2, 0)),
    ]


def react_meticulous_short():
    return [(0.0, None), (0.45, _point(PIN_BAD, look=(8, -12))), (0.62, _point(PIN_BAD, 12, look=(8, -12))), (1.05, _point(PIN_GOOD, look=(-3, -12))),
            (1.2, _point(PIN_GOOD, 12, look=(-3, -12))), (1.75, _chin(-2, 0)), (2.0, _chin(9, 0)), (2.3, _chin(2, 0))]


def idle_meticulous():
    return [(0.0, _chin(2, 0)), (0.9, _chin(4, 10, 2)), (1.6, _chin(14, 10, 2)), (2.4, _chin(12, -4, 0)), (3.1, _chin(0, -14, -2)), (3.9, _chin(-3, -12, -2)), (4.6, _chin(2, 0))]


# -- Protective: tenderness, then resolve. Someone else stood in the way once.

def _guard(b=0.0, look=0):
    """Feet planted wide, one arm out low, keeping whoever is behind them behind them."""
    t = P(body(3 - 2 * b, 0, (0, look), loc=(0, 0, -0.045)), legs("L", 12, 18, 9))
    return P(t, TORCH, {"upperarm_R": ("a", (-0.85, -0.12, -0.75 + 0.03 * b)), "forearm_R": ("a", (-0.7, -0.55, -0.6)), "hand_R": ("r", (0, 0, 0))},
             shoulder_R=(0, 3 + 3 * b, 0), shoulder_L=(0, -3 - 3 * b, 0))


_KNEEL_BACK = 0.13


def _kneel(lean=0, look=(20, 0), R=None, L=None):
    k = P(S.KNEEL_LEGS, spine=(lean * 0.5, 0, 0), chest=(lean * 0.5, 0, 0), neck=(look[0] * 0.35, 0, look[1] * 0.4), head=(look[0] * 0.65, 0, look[1] * 0.6))
    k["hips"] = ("r", (4, 0, 0))
    k["hips_loc"] = (0, _KNEEL_BACK, -0.46)
    for s, n in (("L", 10), ("R", 10)):                 # (the hips' own tilt, taken back out of the thighs)
        r = k[f"thigh_{s}"][1]
        k[f"thigh_{s}"] = ("r", (r[0] - n, r[1], r[2]))
    return P(H(k, R=R, L=L), LD if not L else {}, RD if not R else {})


def _wipe(x, z, look=0):
    return _kneel(32, (4, look), R=((x, 0.53, z), (0.4, 0.1, 1), (0.1, 1, 0.1), (-0.8, 0, -0.8)))


HEART = ((0.035, 0.17, 0.83), (0.75, 0.05, 0.65), (0.8, -0.05, 0.6), (-0.8, 0.5, -0.8))


def react_protective():
    return [
        (0.0, None),
        (0.35, P(body(2, 0, (10, 0)), LD, RD)),
        (0.7, P(body(6, 0, (22, 0)), legs("L", 10, 10), LD, RD)),
        (1.35, _kneel(4, (24, 0))),
        (1.7, _wipe(-0.16, 0.52, -4)),
        (2.05, _wipe(0.14, 0.5, 6)),
        (2.35, _wipe(-0.12, 0.42, -4)),
        (2.65, _wipe(0.12, 0.4, 4)),
        (3.2, _kneel(6, (20, 0), R=HEART)),
        (3.75, _kneel(9, (32, 0), R=HEART)),                                     # the head goes down
        (4.05, _kneel(4, (10, 0), R=HEART)),
        (4.65, P(body(4, 0, (0, 0), loc=(0, 0, -0.03)), legs("L", 14, 16, 5), LD, RD)),
        (5.05, _guard(0.6, 38)),
        (5.5, _guard(1, -36)),
        (5.9, _guard(0.4, 0)),
    ]


def react_protective_short():
    return [(0.0, None), (0.55, _wipe(-0.14, 0.5, -4)), (0.85, _wipe(0.14, 0.46, 4)), (1.25, _kneel(7, (28, 0), R=HEART)), (1.85, _guard(0.4, 30)),
            (2.15, _guard(1, -28)), (2.45, _guard(0.4, 0))]


def idle_protective():
    return [(0.0, _guard(0.4, 0)), (0.7, _guard(1, 14)), (1.4, _guard(0, 34)), (2.1, _guard(1, 34)), (2.8, _guard(0, 4)), (3.5, _guard(1, -32)), (4.2, _guard(0, -34)),
            (5.0, _guard(0.4, 0))]


# -- Curious: intrigue. They know they shouldn't.

BUTTON = (-0.03, 0.56, 0.87)


def _peer(lean=16, look=(8, 0), roll=0, x=0.0, b=0.0):
    """Bent forward from the waist, head on one side, the right hand half out."""
    t = P(body(lean, 0, look, roll=roll, loc=(x, -0.02, -0.03)), legs("L", 14, 16))
    t["head"] = ("r", (look[0] * 0.65, roll * 1.2, look[1] * 0.6))
    return P(t, TORCH, {"upperarm_R": ("a", (-0.42, 0.1, -1)), "forearm_R": ("a", (0.15, -1, 0.05 + 0.15 * b)), "hand_R": ("r", (0, 0, 0))})


def _look_round(x=-12):
    return P(body(4, -26, (0, -58), loc=(0, 0, -0.01)), legs("L", 10, 10), LD, RD, shoulder_L=(0, -5, 0), shoulder_R=(0, 5, 0))


def react_curious():
    side = lambda x, roll, look: P(body(17, 0, look, roll=roll, loc=(x, -0.03, -0.05)), LD, RD,
                                   thigh_L=(-14, -x * 60, 0), shin_L=(16, 0, 0), foot_L=(-2, x * 60, 0), thigh_R=(4, -x * 60, 0), shin_R=(14, 0, 0), foot_R=(-18, x * 60, 0))
    press = lambda d: P(H(P(body(29, 0, (6, 0), loc=(0, -0.09, -0.06)), legs("L", 20, 20)), R=((BUTTON[0], BUTTON[1] - 0.02, BUTTON[2] + 0.09 - d), (0.2, 0.5, 0.6), (0.1, 0.55, -1), (-0.9, 0, -0.5))), LD)
    return [
        (0.0, None),
        (0.35, P(body(1, 0, (10, 0)), LD, RD)),
        (0.95, side(0.13, -8, (14, -16))),                                       # round one side of it
        (1.65, side(-0.13, 8, (14, 16))),                                        # and the other
        (2.1, _look_round()),                                                    # nobody?
        (2.5, P(_look_round(), head=(0, 0, -42))),
        (2.95, press(0.0)),
        (3.2, press(0.09)),
        (3.4, press(0.0)),
        (3.95, P(body(27, 0, (0, 12), roll=6, loc=(0.02, -0.03, -0.07)), legs("L", 18, 22), LD, RD)),   # an ear to it
        (4.6, P(body(30, 0, (-4, 16), roll=8, loc=(0.02, -0.03, -0.08)), legs("L", 18, 24), LD, RD)),
        (5.4, _peer(14, (4, 0), 4)),
    ]


def react_curious_short():
    f = {t: p for t, p in react_curious()}
    return [(0.0, None), (0.35, P(_look_round(), head=(0, 0, -30))), (0.75, f[2.95]), (0.92, f[3.2]), (1.1, f[3.4]), (1.6, f[4.6]), (2.3, _peer(14, (4, 0), 4))]


def idle_curious():
    return [(0.0, _peer(14, (4, 0), 4)), (0.8, _peer(17, (8, 14), 8, 0.02, 1)), (1.6, _peer(18, (10, 16), 8, 0.03)), (2.3, _peer(12, (0, -8), -2, 0, 1)),
            (3.0, _peer(16, (8, -22), -8, -0.03)), (3.8, _peer(17, (10, -20), -8, -0.03, 1)), (4.6, _peer(14, (4, 0), 4))]


# -- Mighty: adrenaline. It can't be lifted. They lift it.

def _squat(drop, step=8, wide=6):
    """Hips `drop` metres down, both feet flat, one `step` degrees ahead of the other."""
    a = math.degrees(math.acos(max(0.0, 1 - drop / 0.86)))
    return {"thigh_L": ("r", (-a - step, -wide, 0)), "shin_L": ("r", (2 * a, 0, 0)), "foot_L": ("r", (step - a, wide, 0)),
            "thigh_R": ("r", (step - a, wide, 0)), "shin_R": ("r", (2 * a, 0, 0)), "foot_R": ("r", (-a - step, -wide, 0))}


def _lift(h, y, lean=30, drop=0.0, look=(0, 0), loc_y=0.0, step=8, turn=0, elbow=(0.9, -0.5, -0.2)):
    """Both hands under an edge at height `h`, `y` ahead."""
    t = P(body(lean, turn, look, loc=(0, loc_y, -drop)), _squat(drop, step))
    ex, ey, ez = elbow
    return H(t, R=((-0.21, y, h), (1, 0.05, 0.1), (0, 1, -0.35), (-ex, ey, ez)), L=((0.21, y, h), (-1, 0.05, 0.1), (0, 1, -0.35), (ex, ey, ez)))


def _palms(b=0.0, look=0):
    t = P(body(2 - 3 * b, 0, (26, look), loc=(0, 0.02, -0.02)), legs("L", 10, 10, 6))
    return H(t, R=((-0.13, 0.36, 1.2 + 0.02 * b), (-0.8, 0.5, 0.1), (0.15, 1, 0.35), (-1, -0.1, -0.7)), L=((0.13, 0.36, 1.2 + 0.02 * b), (0.8, 0.5, 0.1), (-0.15, 1, 0.35), (1, -0.1, -0.7)))


def _strong(b=0.0, look=0, sway=0):
    """Chest full, shoulders wide, arms off the body as if they had grown."""
    t = P(body(-3 - 3 * b, sway, (-3, look), loc=(0, 0, -0.02)), legs("L", 8, 10, 9))
    return P(t, {"upperarm_R": ("a", (-0.72, 0.16, -1 + 0.06 * b)), "forearm_R": ("a", (-0.25, -0.75, -0.85 + 0.12 * b)), "hand_R": ("r", (0, 0, 0)),
                 "upperarm_L": ("a", (0.72, 0.16, -1 + 0.06 * b)), "forearm_L": ("a", (0.25, -0.75, -0.85 + 0.12 * b)), "hand_L": ("r", (0, 0, 0))},
             shoulder_L=(0, -4 - 7 * b, 0), shoulder_R=(0, 4 + 7 * b, 0))


def _up(t, k=1.0):
    """The lift that works: from the edge near the ground to the shove, from `t`."""
    return [(t, _lift(0.32, 0.5, 46, 0.3, (-12, 0))), (t + 0.34 * k, _lift(0.42, 0.5, 40, 0.24, (-16, 0), -0.02)), (t + 0.62 * k, _lift(0.78, 0.6, 22, 0.1, (-10, 0), -0.08)),
            (t + 0.86 * k, _lift(1.1, 0.78, 16, 0.05, (-8, 0), -0.15, 16)), (t + 1.02 * k, _lift(1.24, 0.92, 24, 0.06, (-6, 0), -0.2, 20))]


def react_mighty():
    return [
        (0.0, None),
        (0.3, P(body(4, 0, (20, 0)), LD, RD)),
        (0.7, P(body(16, 0, (24, 8), loc=(0, 0, -0.08)), legs("L", 24, 30, 5), LD, RD)),        # something's under there
        (1.1, _lift(0.32, 0.5, 46, 0.3, (6, 0))),
        (1.4, _lift(0.35, 0.5, 40, 0.26, (-14, 0))),                                             # no
        (1.6, _lift(0.34, 0.5, 42, 0.27, (-10, 7), turn=3)),
        (1.8, _lift(0.355, 0.5, 39, 0.255, (-16, -7), turn=-3)),
        (2.1, _lift(0.32, 0.5, 46, 0.3, (14, 0))),
        *_up(2.45),
        (3.75, P(body(4, 0, (8, 0), loc=(0, -0.1, -0.03)), legs("L", 20, 16, 5), LD, RD)),
        (4.25, _palms(0.6, 0)),
        (4.6, _palms(0, 10)),
        (4.95, _palms(1, -10)),
        (5.5, _strong(0.5, 0)),
    ]


def react_mighty_short():
    return [(0.0, None), *_up(0.38, 0.85), (1.65, _palms(0.5, 6)), (1.95, _palms(1, -8)), (2.4, _strong(0.5, 0))]


def idle_mighty():
    return [(0.0, _strong(0.5, 0)), (0.7, _strong(1, 6, 3)), (1.5, _strong(0, 16, 6)), (2.3, _strong(1, 10, 3)), (3.1, _strong(0, -10, -4)), (3.9, _strong(1, -14, -5)), (4.6, _strong(0.5, 0))]


# -- Shepherd: duty. Somebody has to get them across.

HILT = (-0.16, 0.5, 0.98)


def _aloft(h=0.0, look=0, turn=0, left=None):
    t = P(body(-2, turn, (-2, look), loc=(0, 0, -0.01)), legs("L", 6, 5, 5))
    p = H(t, R=((-0.27, 0.1, 1.93 + 0.03 * h), (-0.04, 0.05, 1), (0.05, 0.25, 1), (-1, 0.2, 0.1)))
    return P(p, left or LD, shoulder_R=(0, 12, 0))


def _beckon(k):
    """The free arm out to the side, palm in (`k` 0), then scooped across the body (`k` 1)."""
    return {"upperarm_L": ("a", (0.9 - 0.25 * k, -0.45, -0.35 - 0.2 * k)), "forearm_L": ("a", (0.75 - 1.35 * k, -0.7, 0.35 + 0.35 * k)), "hand_L": ("r", (0, 0, 0))}


def _lead(b=0.0, look=0, turn=0, call=0.0):
    """Upright, turned half back to whoever follows, the free arm ready to gather them in."""
    t = P(body(0, turn, (0, look), loc=(0, 0, -0.012)), legs("L", 9, 7, 5))
    k = call
    arm = {"upperarm_R": ("a", (-0.75 + 0.15 * k, -0.3, -0.7)), "forearm_R": ("a", (-0.75 + 1.25 * k, -0.75, 0.05 + 0.3 * k)), "hand_R": ("r", (0, 0, 0))}
    return P(t, TORCH, arm, shoulder_L=(0, -3 - 3 * b, 0), shoulder_R=(0, 3 + 3 * b, 0))


def react_shepherd():
    take = P(H(P(body(9, 0, (18, -8), loc=(0, -0.03, -0.01)), legs("L", 12, 10)), R=(HILT, UP, (0.2, 1, -0.2), (-0.8, 0, -0.8))), LD)
    front = lambda z, look: P(H(body(0, 0, look), R=((-0.1, 0.34, z), UP, (0.4, 0.8, -0.1), (-0.8, 0, -1)), L=((0.03, 0.34, z + 0.09), UP, (-0.4, 0.8, 0.1), (0.8, 0, -1))))
    return [
        (0.0, None),
        (0.35, P(body(2, 0, (8, -6)), LD, RD)),
        (0.7, P(body(5, 0, (16, -8)), legs("L", 10, 8), LD, RD)),
        (1.05, take),
        (1.55, front(1.08, (4, 0))),
        (2.05, front(1.09, (12, 0))),                                            # what it means
        (2.4, P(front(1.12, (-3, 0)), shoulder_L=(0, 5, 0), shoulder_R=(0, -5, 0))),   # squares up
        (2.85, _aloft(0, 0)),
        (3.2, _aloft(1, 28, 10, _beckon(0))),
        (3.5, _aloft(0.6, 30, 12, _beckon(1))),
        (3.8, _aloft(1, 26, 10, _beckon(0))),
        (4.1, _aloft(0.6, 30, 12, _beckon(1))),
        (4.45, _aloft(1, -30, -4)),
        (4.9, _aloft(1, 0)),
        (5.3, _aloft(0.8, 0)),
    ]


def react_shepherd_short():
    f = {t: p for t, p in react_shepherd()}
    return [(0.0, None), (0.42, f[1.05]), (0.95, f[2.85]), (1.3, f[3.2]), (1.6, f[3.5]), (1.95, f[4.9]), (2.35, f[5.3])]


def idle_shepherd():
    return [(0.0, _lead(0.4, 0)), (0.7, _lead(1, -16, -6)), (1.4, _lead(0, -46, -14)), (1.8, _lead(0.5, -48, -14, 1)), (2.2, _lead(0.8, -46, -14, 0)), (2.6, _lead(0.5, -48, -14, 1)),
            (3.2, _lead(0, -20, -6)), (3.9, _lead(1, 20, 4)), (4.6, _lead(0, 18, 4)), (5.2, _lead(0.4, 0))]


# ---- Cursed Objects: a find, a hold while the player chooses, then a use (one for each way it can end) or a leave --------
# The hourglass is D from its middle to either end: the hands hold its ends, and eventActs.js puts it between them.

D = 0.14
GLASS_AT = (-0.06, 0.56, 0.74 + D)                 # where it stands


def _glass(b, c, phi=0.0, left=True):
    """The hourglass's middle at `c`, turned `phi` degrees about the line of sight (180: over): the right hand starts on
    top and goes round by its own side, the left opposite."""
    s, k = math.sin(math.radians(phi)), math.cos(math.radians(phi))
    x, y, z = c
    hold = (k, 0, s)
    R = ((x - D * s, y, z + D * k), hold, (0.25, 1, -0.05), (-1, 0, -0.5))
    L = ((x + D * s, y, z - D * k), hold, (-0.25, 1, -0.05), (1, 0, -0.5)) if left else None
    return H(b, R=R, L=L)


CH = (0, 0.4, 1.2)


def _holding(b=0.0, look=0, tip=0.0):
    return _glass(P(body(3 + b, 0, (17, look)), shoulder_L=(0, -2 * b, 0), shoulder_R=(0, 2 * b, 0)), (0, 0.4, 1.2 + 0.008 * b), tip)


def find_hourglass():
    take = P(H(P(body(15, 0, (16, -6), loc=(0, -0.03, -0.02)), legs("L", 14, 12)), R=((-0.06, 0.55, 0.74 + 2 * D), (1, 0, 0), (0.1, 1, -0.5), (-0.9, 0, -0.6))), LD)
    light = lambda look, x: P(_glass(body(-2, 0, look), (x, 0.4, 1.47), 0, False), LD)
    return [
        (0.0, None),
        (0.3, P(body(2, 0, (10, -6)), LD, RD)),
        (0.65, take),
        (1.05, light((-3, -5), -0.1)),
        (1.4, light((-6, 6), -0.06)),
        (1.95, _holding(0.4)),
        (2.2, _holding(0.5)),
    ]


def find_hourglass_short():
    f = {t: p for t, p in find_hourglass()}
    return [(0.0, None), (0.35, f[0.65]), (0.95, _holding(0.4)), (1.1, _holding(0.5))]


def hold_hourglass():
    """Weighing it up: tips it one way and the other, a glance at the others."""
    return [(0.0, _holding(0.5)), (0.8, _holding(1, 4, 14)), (1.5, _holding(0, 2, -10)), (2.1, _holding(0.6, 0)), (2.7, _holding(1, -30)), (3.3, _holding(0.2, -26)), (4.0, _holding(0.5))]


def _over(t):
    """Turned over, from `t`."""
    return [(t, _holding(0.5)), (t + 0.2, _glass(body(3, 0, (16, 0)), CH, 50)), (t + 0.4, _glass(body(3, 0, (16, 0)), CH, 125)), (t + 0.6, _glass(body(4, 0, (18, 0)), CH, 180))]


def _under(z, look, lean=3, y=0.4):
    return _glass(body(lean, 0, look), (0, y, z), 180)


def use_hourglass_heads():
    """Watches it run; leans in when it stops; then up it goes, and their face with it."""
    return [
        (0.0, _holding(0.5)), *_over(0.25),
        (1.4, _under(1.2, (19, 0), 5)),
        (1.75, _under(1.24, (15, 3), 9, 0.36)),                                  # it can't be doing that
        (2.2, _under(1.3, (6, 0), 0)),
        (2.75, P(_under(1.42, (-6, 0), -4), shoulder_L=(0, -7, 0), shoulder_R=(0, 7, 0))),
        (3.4, P(_under(1.44, (-20, 8), -7), shoulder_L=(0, -5, 0), shoulder_R=(0, 5, 0))),
        (4.0, P(_under(1.43, (-24, -8), -7), shoulder_L=(0, -4, 0), shoulder_R=(0, 4, 0))),
        (4.4, _under(1.42, (-20, 0), -6)),
    ]


def use_hourglass_heads_short():
    f = {t: p for t, p in use_hourglass_heads()}
    return [(0.0, _holding(0.5)), *_over(0.02), (1.0, f[1.75]), (1.4, f[2.75]), (1.85, f[3.4]), (2.2, f[4.4])]


def _one(b, L, z=1.2):
    """The hourglass on the right palm, turned over; the left hand free."""
    x = -0.1
    return P(H(b, R=((x, 0.38, z - D), (-1, 0, 0), (0.25, 1, -0.05), (-1, 0, -0.5)), L=L))


POCKET = ((0.2, 0.06, 0.93), (0, 1, 0), (0, 0.2, -1), (0.8, -0.6, 0))
PALM = lambda z=1.13, x=0.13: ((x, 0.36, z), (1, 0, 0), (-0.2, 1, 0.05), (1, 0, -0.6))


def use_hourglass_tails():
    """The same; but it stops, and falls all at once. Something in their pocket: an Obol, and it's going to sand."""
    return [
        (0.0, _holding(0.5)), *_over(0.25),
        (1.4, _under(1.2, (19, 0), 5)),
        (1.75, _under(1.24, (15, 3), 9, 0.36)),
        (2.05, _under(1.25, (12, 0), 5)),
        (2.25, P(_under(1.2, (18, 0), -4), shoulder_L=(0, -8, 0), shoulder_R=(0, 8, 0))),   # down it comes
        (2.65, _one(body(5, 8, (18, 22)), POCKET)),
        (3.05, _one(body(4, 4, (22, 12)), PALM())),
        (3.5, _one(body(7, 5, (26, 14)), PALM(1.16))),
        (3.95, _one(body(5, 5, (26, 14)), PALM(1.13))),
        (4.4, P(_one(body(8, 4, (24, 10)), PALM(1.08)), shoulder_L=(0, 6, 0), shoulder_R=(0, -6, 0))),
    ]


def use_hourglass_tails_short():
    f = {t: p for t, p in use_hourglass_tails()}
    return [(0.0, _holding(0.5)), *_over(0.02), (0.9, f[2.25]), (1.2, f[2.65]), (1.5, f[3.05]), (1.9, f[3.95]), (2.2, f[4.4])]


def leave_object():
    """Back where it was; hands wiped; a step away, still watching it."""
    down = P(H(P(body(15, 0, (16, -6), loc=(0, -0.03, -0.02)), legs("L", 14, 12)), R=((-0.06, 0.55, 0.74 + 2 * D), (1, 0, 0), (0.1, 1, -0.5), (-0.9, 0, -0.6))), LD)
    away = lambda y: P(body(-3, 0, (12, -4), loc=(0, 0.06, -0.01)), legs("R", 12, 9))
    wipe = lambda k: P(H(away(0), R=((-0.04, 0.3, 1.1 + k), (0.2, 0.3, 1), (0.6, 0.8, 0), (-1, 0, -0.7)), L=((0.05, 0.3, 1.1 - k), (-0.2, 0.3, 1), (-0.6, 0.8, 0), (1, 0, -0.7))))
    return [(0.0, _holding(0.5)), (0.42, down), (0.55, down), (0.85, wipe(0.04)), (1.02, wipe(-0.04)), (1.18, wipe(0.04)),
            (1.6, P(away(0), LD, RD))]


# The rest of the Cursed Objects. The points are eventActs.js's too: change both.

ACROSS = (1, 0, 0)


def _touch(x, y, z, side="R", hand=(0, 1, 0.1)):
    """Fingertips at a point of something upright in front of them."""
    s = -1 if side == "R" else 1
    return ((x, y - 0.1, z - 0.01), (0.25, 0.15, 1), hand, (s * 0.8, 0, -1))


def _shock(p, k=1.0):
    return P(p, shoulder_L=(0, -9 * k, 0), shoulder_R=(0, 9 * k, 0))


CLUTCH = ((-0.03, 0.17, 1.27), (0.75, 0.05, 0.65), (0.8, -0.05, 0.6), (-0.8, 0.5, -0.8))
SHIELD = lambda x=0.12, y=0.34, z=1.42: ((x, y, z), (-0.6, 0, 0.8), (-0.2, 0.3, 1), (1, 0, -0.5))
BACK = lambda y=0.1, lean=-5, look=(2, 0): P(body(lean, 0, look, loc=(0, y, -0.03)), legs("L", 20, 13))


def leave_plain():
    """Lets it be: hands off, wiped, a step away, still watching it."""
    a, b = BACK(0.03, 2, (14, 0)), BACK(0.07, -3, (10, -4))
    wipe = lambda k: P(H(b, R=((-0.04, 0.24, 1.1 + k), (0.2, 0.3, 1), (0.6, 0.8, 0), (-1, 0, -0.7)), L=((0.05, 0.24, 1.1 - k), (-0.2, 0.3, 1), (-0.6, 0.8, 0), (1, 0, -0.7))))
    return [(0.0, P(a, LD, RD)), (0.3, wipe(0.04)), (0.5, wipe(-0.04)), (0.7, wipe(0.04)), (1.1, P(b, LD, RD)), (1.4, P(b, LD, RD, head=(6, 0, 10)))]


# -- Spirit Board: kneeling at it, both hands on the pointer, and it does the pulling.

def _near(lean, look, R=None, L=None):
    """Kneeling close up to the table: a foot under it."""
    global _KNEEL_BACK
    was, _KNEEL_BACK = _KNEEL_BACK, 0.03
    try:
        return _kneel(lean, look, R=R, L=L)
    finally:
        _KNEEL_BACK = was


def _at_board(x=0.0, y=0.6, lean=16, look=(24, 0), spread=0.035):
    return _near(lean, look, R=((x - spread, y - 0.12, 0.79), ACROSS, (0.2, 1, -0.3), (-1, 0, -0.2)), L=((x + spread, y - 0.12, 0.79), ACROSS, (-0.2, 1, -0.3), (1, 0, -0.2)))


def _dust(x, y=0.62):
    return _near(18, (24, 0), R=((x, y - 0.1, 0.78), ACROSS, (0.15, 1, -0.3), (-1, 0, -0.2)))


def find_board():
    return [(0.0, None), (0.3, P(body(3, 0, (18, 0)), LD, RD)), (0.85, _near(6, (26, 0))), (1.1, _dust(-0.18)), (1.35, _dust(0.12)), (1.6, _dust(-0.14, 0.68)), (1.8, _dust(0.1, 0.66)),
            (2.2, _at_board())]


def find_board_short():
    return [(0.0, None), (0.45, _near(8, (26, 0))), (0.6, _dust(-0.16)), (0.8, _dust(0.12)), (1.1, _at_board())]


def hold_board():
    return [(0.0, _at_board()), (0.9, _at_board(look=(20, 14))), (1.7, _at_board(look=(4, 26))), (2.4, _at_board(lean=18, look=(26, -4))), (3.0, _at_board())]


def _thrown(k=1.0, clutch=True, look=(-8, 0)):
    p = _near(-16 * k, look, R=((-0.03, 0.1, 0.84), (0.75, 0.05, 0.65), (0.8, -0.05, 0.6), (-0.8, 0.5, -0.8)) if clutch else ((-0.36, 0.28, 1.0), (0, 0, 1), (-0.3, 1, 0.5), (-1, 0, -0.3)),
               L=((0.36, 0.22, 0.95), (0, 0, 1), (0.3, 1, 0.5), (1, 0, -0.3)))
    return _shock(p, 1.1 * k)


def use_board():
    """Their hands go where it goes, faster than they'd like; they pull, and it won't let go; then it does."""
    return [(0.0, _at_board()), (0.45, _at_board(0.0, 0.62, 18)), (0.85, _at_board(-0.13, 0.66, 20, (24, -8))), (1.2, _at_board(-0.12, 0.65, 20, (24, -8))),
            (1.45, _at_board(0.14, 0.68, 21, (22, 10))), (1.7, _at_board(0.13, 0.67, 18, (16, 10))), (1.88, _at_board(-0.05, 0.56, 20, (24, -4))), (2.05, _at_board(0.09, 0.7, 22, (22, 6))),
            (2.2, _at_board(-0.14, 0.6, 20, (22, -8))), (2.36, _shock(_at_board(0.12, 0.62, 8, (12, 8)))), (2.52, _shock(_at_board(0.0, 0.7, 14, (18, 0)))),
            (2.7, _thrown(1.0, False, (-14, 0))), (2.95, _thrown(0.9)), (3.5, _thrown(0.2, True, (22, 0))), (4.2, _thrown(0.1, True, (12, 0)))]


def use_board_short():
    f = {t: p for t, p in use_board()}
    return [(0.0, _at_board()), (0.25, f[0.85]), (0.5, f[1.45]), (0.68, f[2.2]), (0.86, f[2.36]), (1.0, f[2.52]), (1.16, f[2.7]), (1.4, f[2.95]), (2.1, f[3.5])]


def leave_board():
    w = P(S.HALF_KNEEL_LEGS, LD, RD)
    return [(0.0, _at_board()), (0.25, _near(0, (22, 0))), (0.6, P(w, head=(16, 0, 0))), (1.05, P(BACK(0.05, 0, (14, 0)), LD, RD)), (1.5, P(BACK(0.07, -3, (10, -6)), LD, RD))]


# -- Ominous VHS: the tape in the right hand, into the slot, and the light on their face.

SLOT = (-0.02, 0.6, 0.83)


def _tape(b=0.0, look=(20, -4), turn=0.0, body_=None):
    c = math.cos(math.radians(turn))
    s = math.sin(math.radians(turn))
    return P(H(body_ or body(4 + b, 0, look), R=((-0.09, 0.36, 1.2 + 0.01 * b), (0.1, -0.25 * c, c), (0.5, 0.85 * c - 0.3 * s, -0.4 * s), (-1, 0, -0.5)),
               L=((0.09, 0.36, 1.19 + 0.01 * b), (-0.1, -0.25, 1), (-0.5, 0.85, 0), (1, 0, -0.5))))


def find_tape():
    take = P(H(P(body(13, 0, (12, 0), loc=(0, -0.04, -0.01)), legs("L", 14, 10)), R=((-0.05, 0.6, 1.16), ACROSS, (0.1, 1, -0.4), (-1, 0, -0.4))), LD)
    return [(0.0, None), (0.3, P(body(2, 0, (8, 0)), LD, RD)), (0.65, take), (1.05, _tape(0)), (1.35, _tape(1, (22, 4), 60)), (1.65, _tape(0, (22, -6), 0)), (2.2, _tape(0.5))]


def find_tape_short():
    f = {t: p for t, p in find_tape()}
    return [(0.0, None), (0.35, f[0.65]), (0.7, f[1.05]), (1.1, _tape(0.5))]


def hold_tape():
    return [(0.0, _tape(0.5)), (0.8, _tape(1, (22, 6), 40)), (1.6, _tape(0, (20, -4), 0)), (2.3, _tape(1, (2, 2))), (3.0, _tape(0.5))]


def _screen(lean=22, look=(-8, 0), y=-0.07):
    """Bent to the screen, hands on their knees."""
    b = P(body(lean * 1.4, 0, (look[0] - 14, look[1]), loc=(0, y, -0.06)), legs("L", 20, 26, 5))
    return P(H(b, R=((-0.15, 0.2, 0.62), (1, 0.2, 0), (0.3, 0.8, -0.6), (-1, 0, 0.2)), L=((0.14, 0.26, 0.63), (1, -0.2, 0), (-0.3, 0.8, -0.6), (1, 0, 0.2))))


def use_tape():
    x, y, z = SLOT
    feed = lambda d: P(H(P(body(22, 0, (4, 0), loc=(0, -0.05, -0.06)), legs("L", 18, 22)), R=((x, y - 0.14 + d, z), ACROSS, (0.05, 1, -0.05), (-1, 0, -0.5))), LD)
    return [(0.0, _tape(0.5)), (0.5, feed(-0.06)), (0.8, feed(0.05)), (1.2, _screen(12, (0, 0), -0.02)), (1.75, _screen(24)), (2.4, _screen(28, (-9, 4), -0.09))]


def use_tape_short():
    f = {t: p for t, p in use_tape()}
    return [(0.0, _tape(0.5)), (0.28, f[0.5]), (0.45, f[0.8]), (0.95, _screen(26)), (1.2, _screen(28, (-9, 4), -0.09))]


def jolt_tape():
    """It comes at them out of the static."""
    b = P(BACK(0.09, -9, (-6, 22)), )
    return [(0.0, _screen(28, (-9, 4), -0.09)), (0.12, _screen(28, (-9, 0), -0.09)), (0.27, _shock(H(b, L=SHIELD(0.06, 0.3, 1.5), R=((-0.2, 0.32, 1.3), (0.5, 0, 0.8), (0.2, 0.4, 1), (-1, 0, -0.5))), 1.2)),
            (0.5, _shock(H(BACK(0.09, -5, (2, 14)), L=SHIELD(0.1, 0.32, 1.42), R=CLUTCH), 1)), (0.9, _screen(16, (-4, 0), 0.0))]


def quiet_tape():
    """Nothing. Which is worse: backs off without turning round."""
    return [(0.0, _screen(28, (-9, 4), -0.09)), (0.5, _screen(14, (-4, 0), -0.02)), (0.95, P(BACK(0.05, -2, (6, 0)), LD, RD)), (1.6, P(BACK(0.11, -5, (4, 6)), LD, RD))]


# -- Tarot Cards: the fan in the left hand, three on the table.

DEALT = (0.14, 0.0, -0.14)


def _fan(R=None, look=(20, 6), b=0.0, lean=4, turn=0):
    t = P(body(lean + b, turn, look), legs("L", 10, 8))
    return P(H(t, L=((0.17, 0.34, 1.16 + 0.008 * b), (-0.15, -0.3, 1), (-0.5, 0.85, 0.1), (1, 0, -0.6)), R=R or ((-0.08, 0.32, 1.14), (0.1, -0.2, 1), (0.6, 0.8, 0), (-1, 0, -0.6))))


def _card(x, lift=0.0, look=None, lean=19, y=0.6):
    return _fan(R=((x - 0.03, y - 0.05, 0.765 + lift), ACROSS, (0.15, 1, -0.4), (-1, 0, -0.3)), look=look or (22, x * 60), lean=lean)


def find_cards():
    take = P(H(P(body(15, 0, (16, 0), loc=(0, -0.03, -0.02)), legs("L", 14, 12)), R=((0.0, 0.5, 0.8), ACROSS, (0.1, 1, -0.5), (-1, 0, -0.5))), LD)
    near = ((0.1, 0.33, 1.15), (0, -0.3, 1), (0.6, 0.8, 0), (-1, 0, -0.6))
    return [(0.0, None), (0.3, P(body(2, 0, (12, 0)), LD, RD)), (0.65, take), (1.1, _fan(near)), (1.5, _fan()), (1.8, _fan(look=(22, 12), b=1)), (2.2, _fan(b=0.5))]


def find_cards_short():
    f = {t: p for t, p in find_cards()}
    return [(0.0, None), (0.35, f[0.65]), (0.65, f[1.1]), (0.9, f[1.5]), (1.1, _fan(b=0.5))]


def hold_cards():
    return [(0.0, _fan(b=0.5)), (0.8, _fan(b=1, look=(22, 14))), (1.6, _fan(b=0, look=(20, -2))), (2.2, _fan(b=0.7, look=(0, -20))), (3.0, _fan(b=0.5))]


def use_cards():
    """Lays three. Turns one; the next more slowly; the third turns before they reach it. Then the last comes up to them."""
    a, b, c = DEALT
    up = ((-0.04, 0.33, 1.34), (0.1, -0.2, 1), (0.2, 0.6, 0.5), (-0.9, -0.1, -0.8))
    return [(0.0, _fan(b=0.5)), (0.3, _card(a)), (0.45, _card(b)), (0.6, _card(c)), (0.85, _card(a, 0.05)), (1.0, _card(a + 0.05, 0.03)), (1.35, _fan(look=(22, 8), b=1, lean=8)),
            (1.75, _card(b, 0.05)), (1.95, _card(b + 0.05, 0.03)), (2.35, _shock(_fan(look=(18, 0), b=1, lean=1), 0.6)), (2.7, _card(c + 0.02, 0.17, lean=8)),
            (2.95, _shock(_fan(look=(16, -8), b=0, lean=-4, R=((-0.2, 0.28, 1.12), (0.5, 0, 0.8), (0.2, 0.6, 0.8), (-1, 0, -0.5))), 1)), (3.35, _card(0.02, 0.0, (22, 0))), (3.75, _fan(up, (6, 0), 0, 2)),
            (4.4, _shock(_fan(up, (5, 0), 1, 3), 0.5))]


def use_cards_short():
    f = {t: p for t, p in use_cards()}
    return [(0.0, _fan(b=0.5)), (0.2, f[0.45]), (0.45, f[0.85]), (0.55, f[1.0]), (0.8, f[1.75]), (0.92, f[1.95]), (1.2, f[2.95]), (1.45, f[3.35]), (1.75, f[3.75]), (2.2, f[4.4])]


# -- Haunted Portrait: a dust sheet off, a hand on the canvas.

def _before(look=(-4, 0), b=0.0, lean=0, y=0.0):
    return P(body(lean - b, 0, look, loc=(0, y, -0.01)), legs("L", 8, 6), LD, RD)


def find_portrait():
    grip = lambda x, y, z, lean=8: P(H(P(body(lean, 0, (-8, 0), loc=(0, -0.05, 0)), legs("L", 14, 9)), R=((x, y, z), (1, 0, 0.2), (0.1, 1, 0.3), (-1, 0, -0.5))), LD)
    return [(0.0, None), (0.3, _before((0, 0))), (0.75, grip(-0.14, 0.56, 1.66)), (0.95, grip(-0.16, 0.5, 1.6, 5)), (1.25, P(H(P(body(-2, -16, (-2, 14)), legs("L", 12, 8)), R=((-0.42, 0.18, 1.0), (1, 0, 0.2), (-0.2, 0.9, -0.3), (-1, -0.3, -0.4))), LD)),
            (1.6, _shock(_before((-3, 0), 3, y=0.03), 0.6)), (2.2, _before((-4, 0), 0.5))]


def find_portrait_short():
    f = {t: p for t, p in find_portrait()}
    return [(0.0, None), (0.38, f[0.75]), (0.72, f[1.25]), (1.1, _before((-4, 0), 0.5))]


def hold_portrait():
    return [(0.0, _before((-4, 0), 0.5)), (0.9, P(_before((-4, 6), 1, 4), chest=(4, 6, 0))), (1.7, P(_before((-3, -8), 0, 4), chest=(4, -6, 0))), (2.4, _before((-5, 0), 1)), (3.0, _before((-4, 0), 0.5))]


def use_portrait():
    """Hurting; a hand on it; and it goes, breath by breath. They stand straight. Then they see its face."""
    at = lambda lean, look, z=1.33, **k: P(H(P(body(lean, 0, look, loc=(0, -0.05, -0.01)), legs("L", 14, 10)), R=_touch(-0.1, 0.64, z)), LD)
    hurt = P(H(P(body(14, 6, (6, -6), roll=4, loc=(0, 0, -0.03)), legs("L", 10, 14)), R=_touch(-0.12, 0.56, 1.22), L=((-0.02, 0.17, 1.02), (1, 0, 0), (-1, 0.2, 0), (0.8, 0.4, -0.4))))
    return [(0.0, _before((-4, 0), 0.5)), (0.45, hurt), (0.85, P(H(P(body(14, 4, (4, -4), roll=3, loc=(0, -0.05, -0.03)), legs("L", 14, 14)), R=_touch(-0.1, 0.64, 1.3), L=((-0.02, 0.17, 1.02), (1, 0, 0), (-1, 0.2, 0), (0.8, 0.4, -0.4))))),
            (1.4, at(7, (6, 0))), (1.9, at(1, (-10, 0), 1.35)), (2.4, _shock(at(-3, (-16, 0), 1.35), 0.5)), (2.8, at(1, (-2, 0), 1.33)),
            (3.15, P(_before((-4, 0), 0, 2, 0.02))), (3.5, P(_before((-3, 5), 0, 6, 0.0))), (3.8, _shock(P(BACK(0.08, -6, (-1, 0)), LD, RD), 1)), (4.5, _shock(P(BACK(0.1, -5, (0, -5)), LD, RD), 0.8))]


def use_portrait_short():
    f = {t: p for t, p in use_portrait()}
    return [(0.0, _before((-4, 0), 0.5)), (0.3, f[0.85]), (0.8, f[1.9]), (1.05, f[2.4]), (1.4, f[3.5]), (1.65, f[3.8]), (2.2, f[4.5])]


def portrait_curse():
    """Looks up and it's there. It has their face. A hand to their own, and their knees go."""
    face = P(H(P(body(2, 0, (-2, 0), loc=(0, 0.02, -0.01)), legs("L", 12, 9)), R=((-0.09, 0.15, 1.5), (0.1, 0.2, 1), (0.5, -0.2, 0.9), (-0.9, 0.4, -0.7))), LD)
    chest = lambda k: _shock(H(P(body(8 + 10 * k, 0, (6 + 8 * k, 0), loc=(0, 0.02, -0.03 - 0.1 * k)), legs("L", 14, 20 + 22 * k)), R=CLUTCH, L=((0.05, 0.2, 1.18 - 0.05 * k), (-0.7, 0, 0.7), (-0.9, 0, 0.3), (0.8, 0.4, -0.6))), 1.1)
    return [(0.0, None), (0.4, _before((14, 14))), (0.8, _shock(P(BACK(0.05, -7, (-6, 0)), LD, RD), 1)), (1.25, _before((-4, 0), 0, 5)), (1.7, face), (2.15, P(face, head=(-3, 6, 4))), (2.5, chest(0.1)), (3.0, chest(1.0))]


# -- Chalk-Scrawled Narrative: a finger under the lines, and the lines run on.

LINE = lambda k: 1.64 - 0.095 * k


def _read(u, k, lean=7, crouch=0.0, look=None):
    """The finger under line `k`, `u` of the way along it (0: their left)."""
    x = 0.3 - 0.52 * u
    return P(H(P(body(lean, -6 * u + 3, look or (max(-10, 6 * k - 12), 12 - 30 * u), loc=(0, -0.05, -0.02 - crouch)), legs("L", 14, 12 + 60 * crouch)), R=_touch(x, 0.63, LINE(k) - 0.03)), LD)


def find_chalk():
    return [(0.0, None), (0.35, _before((-6, 8))), (0.8, _read(0.1, 0)), (1.3, _read(0.95, 0)), (1.5, _read(0.15, 1)), (1.95, _read(0.8, 1)), (2.2, _read(0.85, 1))]


def find_chalk_short():
    return [(0.0, None), (0.4, _read(0.1, 1)), (0.85, _read(0.8, 1)), (1.1, _read(0.85, 1))]


def hold_chalk():
    return [(0.0, _read(0.85, 1)), (0.8, _read(0.87, 1, 9)), (1.5, _read(0.86, 1, 5, look=(-6, 20))), (2.2, _read(0.86, 1, 5, look=(0, 26))), (3.0, _read(0.85, 1))]


def use_chalk():
    """They take the chalk to it, and it's off down the board without them: faster, until the last line, which is their name."""
    stop = lambda k: _shock(P(BACK(0.08, -5, (8, 0)), LD, {"upperarm_R": ("a", (-0.35, 0.3, -1)), "forearm_R": ("a", (0.05, -0.85, -0.3)), "hand_R": ("r", (0, 0, 0))}), k)
    return [(0.0, _read(0.85, 1)), (0.35, _read(0.05, 2)), (0.95, _read(0.95, 2)), (1.1, _read(0.05, 3)), (1.5, _read(0.95, 3)), (1.63, _read(0.05, 4, crouch=0.02)), (1.93, _read(0.95, 4, crouch=0.03)),
            (2.05, _read(0.05, 5, crouch=0.05)), (2.3, _read(0.95, 5, crouch=0.06)), (2.45, _read(0.25, 6.2, 10, 0.09)), (2.9, _read(0.7, 6.2, 11, 0.1, (14, -4))), (3.25, stop(1.0)), (3.8, stop(0.5)), (4.4, stop(0.8))]


def use_chalk_short():
    f = {t: p for t, p in use_chalk()}
    return [(0.0, _read(0.85, 1)), (0.18, f[0.35]), (0.42, f[0.95]), (0.52, f[1.63]), (0.74, f[1.93]), (0.86, f[2.45]), (1.2, f[2.9]), (1.5, f[3.25]), (2.2, f[4.4])]


# -- Peculiar Mirror: the hand goes in.

GLASS = 0.62


def _reach(y, look=(0, -6), lean=8, z=1.28, loc=-0.05):
    return P(H(P(body(lean, 6, look, loc=(0, loc, -0.02)), legs("L", 16, 12)), R=((-0.05, y - 0.1, z), (0.25, 0.1, 1), (0, 1, 0.15), (-0.8, 0, -1))), LD)


def find_mirror():
    return [(0.0, None), (0.4, _before((-2, 4))), (0.9, P(_before((-3, 8), 0, 5), chest=(5, 7, 0))), (1.4, P(_before((-3, -8), 0, 5), chest=(5, -7, 0))), (1.9, _before((0, 0), 0.5))]


def find_mirror_short():
    return [(0.0, None), (0.4, P(_before((-3, 8), 0, 5), chest=(5, 7, 0))), (1.0, _before((0, 0), 0.5))]


def hold_mirror():
    return [(0.0, _before((0, 0), 0.5)), (0.9, P(_before((-2, 8), 1, 3), chest=(3, 5, 0))), (1.8, _before((0, -4), 0, 4)), (3.0, _before((0, 0), 0.5))]


def use_mirror():
    """Fingertips; they sink; the whole hand's gone. Out with it, and every finger counted."""
    look = lambda k, head=0: P(H(P(BACK(0.07, 2, (20 + head, -4))), R=((-0.05, 0.3, 1.24 + 0.01 * k), (1, 0, 0.1 * k), (0.1 * k, 0.35, 1), (-1, 0, -0.7)), L=((0.05 - 0.028 * k, 0.33, 1.33), (0.2, 0.3, 1), (-1, 0.2, 0.1), (1, 0, -0.6))))
    return [(0.0, _before((0, 0), 0.5)), (0.5, _reach(GLASS - 0.06)), (0.8, _reach(GLASS + 0.02)), (1.2, _reach(GLASS + 0.1, (4, -8), 10)), (1.6, _reach(GLASS + 0.2, (2, -8), 15, loc=-0.08)), (1.9, _reach(GLASS + 0.21, (0, 6), 14, loc=-0.08)),
            (2.1, _shock(H(BACK(0.08, -7, (4, -6)), R=((-0.16, 0.22, 1.22), (0.3, 0, 1), (0.3, 0.8, 0.4), (-1, -0.3, -0.5)), L=SHIELD(0.16, 0.3, 1.25)), 1)),
            (2.5, look(-1)), (2.75, look(0, 3)), (3.0, look(1)), (3.25, look(2, 3)), (3.5, look(3)), (4.0, P(BACK(0.07, 0, (0, 0)), LD, RD))]


def use_mirror_short():
    f = {t: p for t, p in use_mirror()}
    return [(0.0, _before((0, 0), 0.5)), (0.3, f[0.8]), (0.65, f[1.6]), (0.9, f[1.9]), (1.06, f[2.1]), (1.35, f[2.5]), (1.6, f[3.0]), (1.85, f[3.5]), (2.2, f[4.0])]


def _level(fn):
    """The legs of the poses above are written as if the hips stood level: the lean taken back out of the thighs, so
    both feet stay flat on the ground. (Kneeling has it done already.)"""
    def keys():
        out = []
        for t, p in fn():
            if p and "hips" in p and p.get("hips_loc", (0, 0, 0))[2] > -0.4:
                p, tilt = dict(p), p["hips"][1][0]
                for s in "LR":
                    r = p.get(f"thigh_{s}", ("r", (0, 0, 0)))[1]
                    p[f"thigh_{s}"] = ("r", (r[0] - tilt, r[1], r[2]))
            out.append((t, p))
        return out
    return keys


CLIPS = {
    "React_Reckless": (5.2, {"take": 0.95, "toss": 2.6, "grab": 3.0, "hit": 3.65}, react_reckless),
    "React_Reckless_Short": (2.1, {"grab": 0.53, "hit": 1.18}, react_reckless_short),
    "Idle_Reckless": (4.0, {}, idle_reckless),
    "React_Rushed": (5.4, {"take": 0.95, "drop": 3.12}, react_rushed),
    "React_Rushed_Short": (2.4, {"take": 0.38, "drop": 1.12}, react_rushed_short),
    "React_Rushed_Read": (5.4, {"take": 0.95, "drop": 3.12}, lambda: react_rushed(True)),
    "React_Rushed_Read_Short": (2.4, {"take": 0.38, "drop": 1.12}, lambda: react_rushed_short(True)),
    "Idle_Rushed": (3.8, {}, idle_rushed),
    "React_Meticulous": (5.4, {"take": 2.5, "set": 3.3}, react_meticulous),
    "React_Meticulous_Short": (2.3, {"take": 0.6, "set": 1.18}, react_meticulous_short),
    "Idle_Meticulous": (4.6, {}, idle_meticulous),
    "React_Protective": (5.9, {"wipe": 1.75, "wipe2": 2.4}, react_protective),
    "React_Protective_Short": (2.45, {"wipe": 0.6}, react_protective_short),
    "Idle_Protective": (5.0, {}, idle_protective),
    "React_Curious": (5.4, {"press": 3.2}, react_curious),
    "React_Curious_Short": (2.3, {"press": 0.92}, react_curious_short),
    "Idle_Curious": (4.6, {}, idle_curious),
    "React_Mighty": (5.5, {"grab": 1.1, "slip": 2.05, "lift": 2.48, "shove": 3.45}, react_mighty),
    "React_Mighty_Short": (2.4, {"lift": 0.41, "shove": 1.24}, react_mighty_short),
    "Idle_Mighty": (4.6, {}, idle_mighty),
    "React_Shepherd": (5.3, {"take": 1.05}, react_shepherd),
    "React_Shepherd_Short": (2.35, {"take": 0.42}, react_shepherd_short),
    "Idle_Shepherd": (5.2, {}, idle_shepherd),
    "Find_Hourglass": (2.2, {"take": 0.66, "both": 1.5}, find_hourglass),
    "Find_Hourglass_Short": (1.1, {"take": 0.36, "both": 0.5}, find_hourglass_short),
    "Hold_Hourglass": (4.0, {}, hold_hourglass),
    "Use_Hourglass_Heads": (4.4, {"turn": 0.25, "run": 0.85, "back": 1.55, "reveal": 2.35}, use_hourglass_heads),
    "Use_Hourglass_Heads_Short": (2.2, {"turn": 0.02, "run": 0.55, "back": 0.8, "reveal": 1.2}, use_hourglass_heads_short),
    "Use_Hourglass_Tails": (4.4, {"turn": 0.25, "run": 0.85, "back": 1.55, "drop": 2.1, "one": 2.3, "coin": 2.7, "reveal": 3.35}, use_hourglass_tails),
    "Use_Hourglass_Tails_Short": (2.2, {"turn": 0.02, "run": 0.55, "back": 0.65, "drop": 0.82, "one": 0.92, "coin": 1.22, "reveal": 1.55}, use_hourglass_tails_short),
    "Leave_Object": (1.6, {"one": 0.05, "down": 0.45}, leave_object),
    "Leave_Plain": (1.4, {"away": 0.1}, leave_plain),
    "Leave_Board": (1.5, {"away": 0.1}, leave_board),
    "Find_Board": (2.2, {"wipe": 1.15, "wipe2": 1.62}, find_board),
    "Find_Board_Short": (1.1, {"wipe": 0.62}, find_board_short),
    "Hold_Board": (3.0, {}, hold_board),
    "Use_Board": (4.2, {"pull": 0.5, "fast": 1.75, "reveal": 2.2, "hurt": 2.56}, use_board),
    "Use_Board_Short": (2.1, {"pull": 0.05, "fast": 0.5, "reveal": 0.75, "hurt": 1.04}, use_board_short),
    "Find_Tape": (2.2, {"take": 0.66}, find_tape),
    "Find_Tape_Short": (1.1, {"take": 0.36}, find_tape_short),
    "Hold_Tape": (3.0, {}, hold_tape),
    "Use_Tape": (2.4, {"feed": 0.5, "in": 0.8, "reveal": 1.3}, use_tape),
    "Use_Tape_Short": (1.2, {"feed": 0.28, "in": 0.45, "reveal": 0.7}, use_tape_short),
    "Jolt_Tape": (0.9, {"hurt": 0.12}, jolt_tape),
    "Quiet_Tape": (1.6, {"off": 0.6}, quiet_tape),
    "Find_Cards": (2.2, {"take": 0.66, "fan": 1.12}, find_cards),
    "Find_Cards_Short": (1.1, {"take": 0.36, "fan": 0.66}, find_cards_short),
    "Hold_Cards": (3.0, {}, hold_cards),
    "Use_Cards": (4.4, {"lay": 0.3, "card": 0.9, "card2": 1.8, "card3": 2.72, "last": 3.38, "reveal": 3.8}, use_cards),
    "Use_Cards_Short": (2.2, {"lay": 0.1, "card": 0.47, "card2": 0.82, "card3": 1.08, "last": 1.47, "reveal": 1.76}, use_cards_short),
    "Find_Portrait": (2.2, {"take": 0.78, "pull": 0.96}, find_portrait),
    "Find_Portrait_Short": (1.1, {"take": 0.38, "pull": 0.45}, find_portrait_short),
    "Hold_Portrait": (3.0, {}, hold_portrait),
    "Use_Portrait": (4.5, {"touch": 0.85, "reveal": 1.9, "smile": 3.2}, use_portrait),
    "Use_Portrait_Short": (2.2, {"touch": 0.3, "reveal": 0.8, "smile": 1.3}, use_portrait_short),
    "Portrait_Curse": (3.0, {"see": 0.6, "hurt": 2.95}, portrait_curse),
    "Find_Chalk": (2.2, {"touch": 0.8}, find_chalk),
    "Find_Chalk_Short": (1.1, {"touch": 0.4}, find_chalk_short),
    "Hold_Chalk": (3.0, {}, hold_chalk),
    "Use_Chalk": (4.4, {"write": 0.3, "reveal": 2.4, "drop": 3.1}, use_chalk),
    "Use_Chalk_Short": (2.2, {"write": 0.12, "reveal": 0.84, "drop": 1.35}, use_chalk_short),
    "Find_Mirror": (1.9, {"see": 0.4}, find_mirror),
    "Find_Mirror_Short": (1.0, {"see": 0.2}, find_mirror_short),
    "Hold_Mirror": (3.0, {}, hold_mirror),
    "Use_Mirror": (4.0, {"touch": 0.78, "out": 1.95, "reveal": 2.1}, use_mirror),
    "Use_Mirror_Short": (2.2, {"touch": 0.28, "out": 0.92, "reveal": 1.06}, use_mirror_short),
}
CLIPS = {n: (secs, ev, fn if "Reckless" in n else _level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
