"""Midnight Shift: the event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

What an investigator does when an Event card turns up, and how they stand afterwards. Built exactly as
make_skill_anims.py builds the skill clips (one bare armature at 1.78 m, bound to every figure by bone name), in a
file of its own because skill-clips.glb is near its limit: public/models/investigators/event-clips.glb.

For each Mindset:
  React_<Name>        the whole reaction, about 5 s: notice, react, resolve (the first time a sight is seen)
  React_<Name>_Short  the same in about 2 s (after that)
  Idle_<Name>         how they stand while they have it (loops)
Events, in seconds (src/play/eventStage.js moves the props by them): `take` the loose thing leaves the pile for the
right hand, `toss` it's flung away, `grab` both hands have the box, `hit` the box leaves the hands.

  blender --background --factory-startup --python make_event_anims.py -- [--glb out.glb]
"""

import argparse
import os
import sys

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


CLIPS = {
    "React_Reckless": (5.2, {"take": 0.95, "toss": 2.6, "grab": 3.0, "hit": 3.65}, react_reckless),
    "React_Reckless_Short": (2.1, {"grab": 0.53, "hit": 1.18}, react_reckless_short),
    "Idle_Reckless": (4.0, {}, idle_reckless),
}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
