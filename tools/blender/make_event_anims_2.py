"""Midnight Shift: the second event-clip library (Blender 5.3). docs/EVENT_SCENES.md.

event-clips.glb is full, so the Hazards (and what comes after them) have their own file, built the same way with the same
tools: public/models/investigators/event-clips-2.glb, <= 450 KB.

  React_<Hazard>, _Short   what it does to whoever finds it
  Enter_<Hazard>           under a second: walking into one that is known (play.js, on arriving there)
  Find_Hide, _Low, _Short  the Hiding Spot: its cover lifted (_Low: from the ground); then Hold_Hide, Use_Hide, Leave_Hide
  Out_Hide                 coming out of it again
  Find_, Hold_, Use_, Leave_Cypher   the Message Cypher (_Up: it's at eye height; _Late: after midnight)
  Find_, Hold_, Use_, Leave_Boards   the Wooden Boards; Bar_Boards: nailing up a door, after midnight
  Find_Truck, Board_Truck  the Decrepit Truck: the keys or the sign; getting in

  blender --background --factory-startup --python make_event_anims_2.py -- [--glb out.glb]
"""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims as A  # noqa: E402

S, P, H, body, legs, LD, RD, BACK, _shock = A.S, A.P, A.H, A.body, A.legs, A.LD, A.RD, A.BACK, A._shock
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-2.glb")


def arms(r, l, rf=None, lf=None):
    """Both arms out along `r` and `l` (x to their left, metres ahead, up), the forearms along `rf` and `lf`."""
    d = lambda v: ("a", (v[0], -v[1], v[2]))
    return {"upperarm_R": d(r), "forearm_R": d(rf or r), "hand_R": ("r", (0, 0, 0)), "upperarm_L": d(l), "forearm_L": d(lf or l), "hand_L": ("r", (0, 0, 0))}


# -- Sinkhole: a step, and there's nothing under it.

STEP_ON = P(body(7, 0, (10, 0), loc=(0, -0.13, -0.05)), legs("L", 27, 16), LD, RD)
# The front foot goes through: that leg straight and reaching down, the back one folding.
SUNK = {"thigh_L": ("r", (-27, -3, 0)), "shin_L": ("r", (10, 0, 0)), "foot_L": ("r", (30, 0, 0)), "thigh_R": ("r", (-14, 6, 0)), "shin_R": ("r", (84, 0, 0)), "foot_R": ("r", (-40, 0, 0))}


def _over(lean, look, a, turn=0.0, roll=0.0, y=-0.1, z=-0.3):
    return _shock(P(body(lean, turn, look, roll, (0, y, z)), SUNK, a), 0.8)


FLY = arms((-1, 0.25, 0.15), (1, 0.25, 0.15), (-0.8, 0.5, 0.5), (0.8, 0.5, 0.5))
WIND_R = arms((-0.7, -0.1, 0.9), (0.9, 0.3, -0.35), (-0.4, 0.2, 1), (0.8, 0.6, -0.1))
WIND_L = arms((-0.9, 0.3, -0.35), (0.7, -0.1, 0.9), (-0.8, 0.6, -0.1), (0.4, 0.2, 1))
WIDE = arms((-0.85, 0.1, -0.5), (0.85, 0.1, -0.5), (-0.75, 0.65, -0.2), (0.75, 0.65, -0.2))
# Off the back foot, the front knee up out of it.
LEAP = P(body(-17, 0, (12, 0), loc=(0, 0.12, -0.04)), arms((-0.8, 0.6, 0.45), (0.8, 0.6, 0.45), (-0.5, 1, 0.5), (0.5, 1, 0.5)),
         thigh_L=(-62, -4, 0), shin_L=(58, 0, 0), foot_L=(4, 0, 0), thigh_R=(-6, 4, 0), shin_R=(12, 0, 0), foot_R=(-6, 0, 0))
LAND = _shock(P(body(17, 0, (6, 0), loc=(0, 0.2, -0.17)), legs("R", 28, 58, 7), WIDE), 1)


def _peer(look, k=1.0):
    """Leaning out to see down it, no nearer than they must."""
    return P(body(23 * k, 0, look, loc=(0, 0.1, -0.07)), legs("L", 20, 24, 5), arms((-0.6, -0.2, -0.85), (0.6, -0.2, -0.85), (-0.5, 0.35, -0.8), (0.5, 0.35, -0.8)))


def react_sinkhole():
    """The ground gives under one foot; arms going round; back off it; then a look over the edge."""
    return [
        (0.0, None),
        (0.5, STEP_ON),
        (0.68, P(body(9, 0, (26, 0), loc=(0, -0.14, -0.08)), legs("L", 27, 20), LD, RD)),                 # it moved
        (0.84, _over(19, (18, 0), FLY)),
        (1.06, _over(23, (12, 0), WIND_R, 8, -5)),
        (1.28, _over(17, (14, 0), WIND_L, -8, 5)),
        (1.5, _over(21, (12, 0), WIND_R, 7, -4)),
        (1.72, LEAP),
        (1.98, LAND),
        (2.3, _shock(P(body(12, 0, (12, 0), loc=(0, 0.2, -0.12)), legs("R", 24, 44, 6), WIDE), 0.8)),
        (2.8, _peer((22, 0), 0.7)),
        (3.2, _peer((30, 10))),
        (3.6, _peer((30, -10))),
        (4.0, P(BACK(0.12, 0, (12, 0)), LD, RD)),
    ]


def react_sinkhole_short():
    f = {t: p for t, p in react_sinkhole()}
    return [(0.0, None), (0.22, STEP_ON), (0.36, f[0.84]), (0.54, f[1.06]), (0.72, f[1.28]), (0.9, LEAP), (1.1, LAND), (1.5, _peer((28, 0))), (1.7, _peer((28, -6))), (2.0, f[4.0])]


# -- Flooded Out: over the shoes before they've seen where from.

def _lift(side, up=1.0, look=(28, 8), a=None):
    """One foot held up out of it, the weight on the other."""
    o = "R" if side == "L" else "L"
    s = 1 if side == "L" else -1
    return P(body(6, 0, (look[0], look[1] * s), roll=4 * s, loc=(-0.05 * s, 0, -0.02)), a or WIDE,
             {f"thigh_{side}": ("r", (-62 * up, -4 * s, 0)), f"shin_{side}": ("r", (74 * up, 0, 0)), f"foot_{side}": ("r", (8, 0, 0)),
              f"thigh_{o}": ("r", (-6, 3 * s, 0)), f"shin_{o}": ("r", (8, 0, 0)), f"foot_{o}": ("r", (-2, 0, 0))})


def _wade(fwd, turn, y):
    s = 1 if fwd == "L" else -1
    a = arms((-0.85, 0.25 + 0.3 * s, 0.05), (0.85, 0.25 - 0.3 * s, 0.05), (-0.6, 0.8, 0.1), (0.6, 0.8, 0.1))
    return P(body(9, turn * s, (14, -turn * s * 0.6), loc=(0, y, -0.06)), legs(fwd, 24, 22, 6), a)


def react_flood():
    return [(0.0, None), (0.35, P(body(3, 0, (6, 0)), legs("L", 14, 9), LD, RD)), (0.7, P(body(4, 0, (34, 0), loc=(0, 0, -0.01)), legs("L", 14, 10), LD, RD)),
            (0.95, _shock(P(body(-2, 0, (32, 0), loc=(0, 0.03, -0.03)), legs("L", 12, 14, 5), FLY), 1)), (1.25, _lift("L")), (1.5, _lift("L", 0.85, (30, 4))),
            (1.75, P(body(5, 0, (30, 0), loc=(0, 0, -0.03)), legs("L", 12, 14, 6), WIDE)), (2.05, _lift("R")), (2.3, _lift("R", 0.85, (26, 4))),
            (2.55, P(body(5, 0, (22, 0), loc=(0, 0, -0.03)), legs("R", 12, 14, 6), WIDE)), (3.0, _wade("L", 9, -0.04)), (3.5, _wade("R", 9, -0.07)), (4.0, P(_wade("L", 4, -0.05), head=(2, 0, 0)))]


def react_flood_short():
    f = {t: p for t, p in react_flood()}
    return [(0.0, None), (0.22, f[0.7]), (0.4, f[0.95]), (0.62, f[1.25]), (0.85, f[1.75]), (1.05, f[2.05]), (1.3, f[2.55]), (1.65, f[3.0]), (2.0, f[4.0])]


# -- Flickering Lights: a finger to it, as anyone would; and it goes.

def _tap(z=1.62, y=0.6, lean=2, look=(-10, -4)):
    return P(H(P(body(lean, 5, look, loc=(0, -0.03, -0.01)), legs("L", 13, 9)), R=A._touch(-0.03, y, z)), LD)


FLINCH = lambda k=1.0: _shock(P(H(P(body(6 * k, -14 * k, (14 * k, 16 * k), loc=(0, 0.1 * k, -0.06 * k)), legs("R", 16, 22, 5)), R=A.SHIELD(0.02, 0.3, 1.56)),
                                arms((-0.4, 0, -1), (0.5, -0.1, -0.85), (0, 0, -1), (0.6, 0.5, -0.5))), 0.9 * k)


def react_lights():
    up = P(body(-2, 0, (-14, 0), loc=(0, 0.02, 0)), legs("L", 10, 7), LD, RD)
    return [(0.0, None), (0.4, P(body(1, 0, (0, 8)), legs("L", 10, 7), LD, RD)), (0.75, up), (1.05, _tap(1.6, 0.52)), (1.2, _tap(1.62, 0.63, 4)), (1.34, _tap(1.61, 0.54)), (1.48, _tap(1.62, 0.63, 4)),
            (1.72, _tap(1.56, 0.45, 0)), (1.95, P(up, head=(4, 0, -6))), (2.12, FLINCH()), (2.6, P(FLINCH(0.9), head=(2, 0, -6))),
            (3.0, P(BACK(0.1, -2, (-8, 0)), LD, RD)), (3.5, P(BACK(0.1, -1, (2, 24)), LD, RD)), (4.0, P(BACK(0.1, -1, (-6, -4)), LD, RD))]


def react_lights_short():
    f = {t: p for t, p in react_lights()}
    return [(0.0, None), (0.25, f[0.75]), (0.5, f[1.2]), (0.62, f[1.34]), (0.74, f[1.48]), (0.95, f[1.95]), (1.08, FLINCH()), (1.4, f[2.6]), (1.7, f[3.0]), (2.0, f[4.0])]


# -- Overgrown Brambles: a sleeve, then the other, then a good hard pull.

HOOK_R = lambda x=-0.24, y=0.56, z=1.02: ((x, y, z), (0.2, 0.6, 1), (-0.1, 1, 0.1), (-1, 0, -0.4))
HOOK_L = lambda x=0.26, y=0.52, z=0.92: ((x, y, z), (-0.2, 0.6, 1), (0.1, 1, 0.1), (1, 0, -0.4))


def react_brambles():
    hands = lambda look=0, k=0.0: P(H(P(BACK(0.12, 3, (26, look))), R=((-0.09, 0.32, 1.16 + k), (0.9, 0.1, 0.3), (0.1, 0.4, 0.9), (-1, 0, -0.7)), L=((0.1, 0.32, 1.16 - k), (-0.9, 0.1, 0.3), (-0.1, 0.4, 0.9), (1, 0, -0.7))))
    return [(0.0, None), (0.35, P(body(5, 0, (8, 0), loc=(0, -0.08, -0.02)), legs("L", 20, 12), LD, RD)),
            (0.6, P(H(P(body(8, 6, (14, 0), loc=(0, -0.1, -0.03)), legs("L", 20, 14)), R=HOOK_R()), LD)),
            (0.9, _shock(P(H(P(body(-4, -16, (16, -18), loc=(0, 0.0, -0.03)), legs("L", 20, 14)), R=HOOK_R(-0.26, 0.5, 1.06)), LD), 0.5)),
            (1.2, P(H(P(body(7, -10, (18, -10), loc=(0, -0.06, -0.03)), legs("L", 20, 14)), R=HOOK_R(-0.24, 0.52, 1.0), L=((-0.12, 0.46, 1.04), (-0.8, 0.5, 0), (-0.4, 0.8, 0.2), (1, 0, -0.5))))),
            (1.5, P(H(P(body(4, 8, (18, 16), loc=(0, -0.03, -0.03)), legs("L", 20, 14)), R=HOOK_R(-0.22, 0.52, 1.02), L=HOOK_L()))),
            (1.85, _shock(P(H(P(body(-13, 0, (22, 0), loc=(0, 0.13, -0.12)), legs("L", 28, 30, 5)), R=HOOK_R(-0.22, 0.42, 1.0), L=HOOK_L(0.24, 0.4, 0.94))), 0.8)),
            (2.05, _shock(P(body(-10, 8, (8, 0), loc=(0, 0.2, -0.07)), legs("L", 24, 22, 6), arms((-0.7, -0.3, 0.3), (0.7, -0.3, 0.2), (-0.6, 0.4, 0.8), (0.6, 0.4, 0.7))), 1)),
            (2.35, P(BACK(0.17, 6, (16, 0)), WIDE)), (2.75, hands(4)), (3.2, hands(-8, 0.03)), (3.6, hands(6, -0.02)), (4.0, P(BACK(0.12, 1, (6, 0)), LD, RD))]


def react_brambles_short():
    f = {t: p for t, p in react_brambles()}
    return [(0.0, None), (0.25, f[0.6]), (0.45, f[0.9]), (0.65, f[1.5]), (0.88, f[1.85]), (1.05, f[2.05]), (1.3, f[2.35]), (1.6, f[2.75]), (2.0, f[4.0])]


# -- Consecrated Ash: on one knee, and for a moment nothing is wrong.

def react_ash():
    near = lambda lean, look, R=None, L=None: A._near(lean, look, R=R, L=L)
    cup = lambda x, y, z: ((x, y, z), (0.9, 0.1, 0.2), (0.1, 0.5, 0.85), (-1, 0, -0.7))
    rest = ((0.12, 0.3, 0.62), (0.3, 0.2, 0.9), (-0.1, 0.8, -0.6), (1, 0, -0.4))
    return [(0.0, None), (0.4, P(body(4, 0, (28, 0)), legs("L", 10, 8), LD, RD)), (1.0, near(6, (26, 0))), (1.35, near(34, (16, 0), ((-0.06, 0.5, 0.1), (0.3, 0.8, 0.4), (0.1, 0.7, -0.6), (-0.8, 0, 0.4)), rest)),
            (1.6, near(33, (18, 0), ((-0.02, 0.54, 0.1), (0.8, 0.4, 0.3), (0.1, 0.6, 0.7), (-0.8, 0, 0.2)), rest)), (2.0, near(6, (24, 0), cup(-0.03, 0.42, 0.92), rest)),
            (2.6, near(5, (26, 0), cup(-0.03, 0.42, 0.93), rest)), (3.0, near(8, (38, 0), cup(-0.03, 0.4, 0.88), rest)),
            (3.4, P(near(12, (46, 0), cup(-0.03, 0.36, 0.78), rest), shoulder_L=(0, 5, 0), shoulder_R=(0, -5, 0))), (4.0, P(near(12, (44, 0), cup(-0.03, 0.36, 0.76), rest), shoulder_L=(0, 6, 0), shoulder_R=(0, -6, 0)))]


def react_ash_short():
    f = {t: p for t, p in react_ash()}
    return [(0.0, None), (0.4, f[1.0]), (0.62, f[1.6]), (0.9, f[2.0]), (1.2, f[2.6]), (1.6, f[3.4]), (2.0, f[4.0])]


# -- Walking into one that's known: a beat, and on.

def enter_sinkhole():
    """Up over the far edge of it: hands down on the rim, a knee, and up."""
    down = P(H(P(body(38, 0, (-6, 0), loc=(0, -0.05, -0.34)), thigh_L=(-88, -6, 0), shin_L=(92, 0, 0), foot_L=(-18, 0, 0), thigh_R=(0, 5, 0), shin_R=(62, 0, 0), foot_R=(-30, 0, 0)),
              R=((-0.24, 0.52, 0.32), (0.2, 1, 0), (0, 0.6, -0.9), (-1, 0, 0.3)), L=((0.24, 0.52, 0.32), (-0.2, 1, 0), (0, 0.6, -0.9), (1, 0, 0.3))))
    return [(0.0, P(body(20, 0, (6, 0), loc=(0, 0, -0.2)), legs("L", 34, 46), WIDE)), (0.22, down), (0.52, P(body(22, 0, (0, 0), loc=(0, -0.05, -0.12)), legs("L", 36, 38), WIDE)), (0.9, P(body(4, 0, (2, 0)), legs("L", 12, 9), LD, RD))]


def enter_flood():
    return [(0.0, P(body(5, 0, (20, 0), loc=(0, 0, -0.02)), legs("L", 18, 14), WIDE)), (0.25, _wade("R", 9, -0.03)), (0.55, _wade("L", 9, -0.05)), (0.85, P(body(5, 0, (8, 0)), legs("R", 12, 9), LD, RD))]


def enter_brambles():
    f = {t: p for t, p in react_brambles()}
    return [(0.0, f[0.6]), (0.25, f[0.9]), (0.5, f[1.85]), (0.66, f[2.05]), (0.95, P(BACK(0.12, 1, (14, 0)), LD, RD))]


# -- Hiding Spot: the cover lifted, a look in, a look round; in and shut, or put back. The covers are hideouts.js's; the
# way in (forward, up, round) is moved by eventActs.js, so these stay on the spot.

EDGE = ((-0.42, 0.5, 1.12), (0.2, 0.2, 1), (0.2, 0.9, 0.2), (-1, 0, -0.5))          # the right hand on the lifted cover


def _cover(lean=6, look=(8, 0), turn=0, roll=0, y=0.03, at=EDGE):
    return P(H(P(body(lean, turn, look, roll, (0, y, -0.03)), legs("L", 14, 12)), R=at), LD)


def _find_hide(low):
    if low:
        grab = P(H(P(body(44, 0, (6, 0), loc=(0, 0.02, -0.24)), legs("L", 40, 62)), R=((-0.04, 0.62, 0.24), (1, 0, 0), (0, 0.8, -0.6), (-1, 0, 0.3))), LD)
        mid = P(H(P(body(24, 0, (14, 0), loc=(0, 0.05, -0.12)), legs("L", 28, 40)), R=((-0.24, 0.58, 0.75), (0.8, 0, 0.6), (0, 0.9, 0.2), (-1, 0, -0.2))), LD)
    else:
        grab = P(H(P(body(14, 0, (10, 0), loc=(0, -0.05, -0.03)), legs("L", 18, 14)), R=((-0.08, 0.66, 1.04), (0, 0, 1), (0.3, 1, 0), (-1, 0, -0.5))), LD)
        mid = _cover(4, (8, 0), -8, at=((-0.26, 0.5, 1.1), (0, 0, 1), (0.3, 1, 0), (-1, 0, -0.5)), y=0.08)
    return grab, mid


def find_hide(low=False):
    grab, mid = _find_hide(low)
    return [(0.0, None), (0.3, P(body(3, 0, (16, 0)), LD, RD)), (0.7, grab), (0.8, grab), (1.0, mid), (1.18, _cover(8, (10, 0))), (1.45, _cover(20, (4, 12), y=0.0)), (1.68, _cover(20, (8, -14), y=0.0)),
            (1.95, _cover(3, (0, 62), 16)), (2.12, _cover(3, (0, 66), 16)), (2.35, _cover())]


def find_hide_low():
    return find_hide(True)


def find_hide_short(low=False):
    grab, mid = _find_hide(low)
    return [(0.0, None), (0.28, grab), (0.48, mid), (0.72, _cover(18, (6, 0), y=0.0)), (1.0, _cover())]


def find_hide_low_short():
    return find_hide_short(True)


def hold_hide():
    """In there? A look in, a look behind them, and in again."""
    return [(0.0, _cover()), (0.7, _cover(12, (8, 8), y=0.0)), (1.4, _cover(12, (8, -8), y=0.0)), (2.0, _cover(3, (0, 58), 14)), (2.7, _cover(3, (-2, 64), 15)), (3.3, _cover(4, (4, -20), -4)), (4.0, _cover())]


SIDES = arms((-0.7, 0.55, -0.2), (0.7, 0.55, -0.2), (-0.35, 1, 0.25), (0.35, 1, 0.25))
SQUAT = {"thigh_L": ("r", (-104, -8, 0)), "shin_L": ("r", (122, 0, 0)), "foot_L": ("r", (-20, 0, 0)), "thigh_R": ("r", (-98, 8, 0)), "shin_R": ("r", (124, 0, 0)), "foot_R": ("r", (-26, 0, 0))}


def _climb(side, lean, z):
    """A knee high over the edge, stooping under the top."""
    o = "R" if side == "L" else "L"
    return P(body(lean, 0, (-lean * 0.5, 0), loc=(0, -0.04, z)), {f"thigh_{side}": ("r", (-86, 0, 0)), f"shin_{side}": ("r", (78, 0, 0)), f"foot_{side}": ("r", (8, 0, 0)),
             f"thigh_{o}": ("r", (4, 0, 0)), f"shin_{o}": ("r", (22, 0, 0)), f"foot_{o}": ("r", (-20, 0, 0))}, SIDES)


def _low(lean, look, a):
    return P(body(lean, 0, look, loc=(0, 0.1, -0.44)), SQUAT, a)


TUCK = arms((-0.35, 0.2, -0.9), (0.35, 0.2, -0.9), (0.2, 0.9, 0.3), (-0.2, 0.9, 0.3))
PULL = arms((-0.25, 1, 0.1), (0.25, 1, 0.1), (0.15, 1, 0.2), (-0.15, 1, 0.2))
SHUT = arms((-0.3, 0.3, -0.9), (0.3, 0.3, -0.9), (0.4, 0.5, 0.9), (-0.4, 0.5, 0.9))


def use_hide():
    """One last look behind them, over the edge, down, round, and it's pulled shut."""
    return [(0.0, _cover()), (0.28, _cover(3, (0, 64), 16)), (0.55, _cover(3, (0, -50), -14)), (0.8, _cover(10, (6, 0), y=-0.02)), (1.1, _climb("L", 24, -0.06)), (1.4, _climb("R", 34, -0.14)),
            (1.7, _low(32, (-8, 0), TUCK)), (2.1, _low(26, (0, 0), TUCK)), (2.35, _low(22, (-8, 0), PULL)), (2.65, _low(24, (-4, 0), SHUT)), (3.9, _low(24, (-4, 0), SHUT))]


def use_hide_short():
    return [(0.0, _cover()), (0.28, _climb("L", 24, -0.06)), (0.5, _climb("R", 34, -0.14)), (0.7, _low(32, (-8, 0), TUCK)), (0.95, _low(24, (0, 0), PULL)), (1.15, _low(24, (-4, 0), SHUT)), (2.0, _low(24, (-4, 0), SHUT))]


def leave_hide():
    """Put back as it was, a pat on it, and they'll remember it."""
    on = lambda z: P(H(P(body(12, 0, (18, 0), loc=(0, -0.03, -0.03)), legs("L", 16, 13)), R=((-0.1, 0.6, 1.0 + z), (0.5, 0.2, 1), (0.1, 1, 0), (-1, 0, -0.4))), LD)
    return [(0.0, _cover()), (0.42, on(0.0)), (0.58, on(0.08)), (0.7, on(0.0)), (0.86, on(0.08)), (0.98, on(0.0)), (1.3, P(BACK(0.05, 0, (10, 0)), LD, RD)), (1.45, P(BACK(0.06, 0, (22, 0)), LD, RD)),
            (1.7, P(BACK(0.06, 6, (0, 30)), LD, RD))]


def out_hide():
    return [(0.0, _low(24, (-4, 0), SHUT)), (0.2, _low(28, (-10, 0), PULL)), (0.45, _climb("L", 26, -0.12)), (0.68, _climb("R", 14, -0.04)), (0.95, P(body(4, 0, (2, 0)), legs("L", 12, 9), LD, RD))]


# -- Message Cypher. The page follows the hands (eventActs.js `cypher`), which keeps its face to theirs.

FR = lambda x, y, z: ((x, y, z), (0, 0.25, 1), (0.35, 1, 0.1), (-1, 0, -0.6))            # a sheet's edge, right hand and left
FL = lambda x, y, z: ((x, y, z), (0, 0.25, 1), (-0.35, 1, 0.1), (1, 0, -0.6))


def _read(z=1.17, y=0.36, look=(15, 0), lean=4, turn=0, roll=0, loc=(0, 0.02, -0.01)):
    return H(P(body(lean, turn, look, roll, loc), legs("L", 9, 8)), R=FR(-0.1, y, z), L=FL(0.1, y, z))


def _take_page(up):
    z, y, lean = (1.2, 0.58, 6) if up else (0.8, 0.54, 20)
    return P(H(P(body(lean, 0, (10 if up else 14, 0), loc=(0, -0.03, -0.02)), legs("L", 15, 12)), R=((-0.05, y, z), (0, 1, 0.1), (0.3, 1, -0.2), (-1, 0, -0.5))), LD)


def find_cypher(up=False):
    """Something odd about it: up it comes, to the light, and closer."""
    g = _take_page(up)
    return [(0.0, None), (0.3, P(body(3, 0, (18 if not up else 2, 0)), LD, RD)), (0.65, g), (0.78, g), (1.1, _read()), (1.4, _read(1.46, 0.37, (-9, 0), -4, 0, 3)), (1.72, _read(1.47, 0.36, (-9, 7), -4, 0, -4)),
            (2.05, _read(1.24, 0.31, (13, 0), 6)), (2.35, _read())]


def find_cypher_up():
    return find_cypher(True)


def find_cypher_short(up=False):
    g = _take_page(up)
    return [(0.0, None), (0.26, g), (0.34, g), (0.6, _read(1.38, 0.36, (0, 0), 0)), (1.0, _read())]


def find_cypher_up_short():
    return find_cypher_short(True)


def hold_cypher():
    return [(0.0, _read()), (0.7, _read(1.2, 0.34, (14, 6), 5, 0, 2)), (1.4, _read(1.2, 0.34, (15, -6), 5, 0, -3)), (2.0, _read(1.16, 0.37, (6, 40), 2, 8)), (2.7, _read(1.16, 0.37, (4, 46), 2, 8)), (3.3, _read(1.22, 0.32, (14, 0), 7)), (4.0, _read())]


SITTING = {"thigh_L": ("r", (-84, -5, 0)), "shin_L": ("r", (86, 0, 0)), "foot_L": ("r", (-2, 0, 0)), "thigh_R": ("r", (-80, 7, 0)), "shin_R": ("r", (72, 0, 0)), "foot_R": ("r", (8, 0, 0))}
LAP_L = ((0.13, 0.17, 0.72), (0, 0.6, 0.8), (-0.6, 0.8, 0.1), (1, -0.1, -0.5))
_WR = lambda x, y=0.17, z=0.76: ((x, y, z), (-0.3, -0.5, 1), (0.5, 0.9, -0.5), (-1, -0.2, -0.3))      # the pencil's hand


def _sit(lean=16, look=(24, 0), R=None, L=LAP_L, turn=0, roll=0):
    p = P(body(lean, turn, look, roll, (0, 0.34, -0.43)), SITTING)
    return H(p, R=R, L=L) if R else P(H(p, L=L), RD)


CHIN = ((-0.03, 0.1, 1.16), (0.2, 0.2, 1), (0.4, 0.4, 1), (-0.7, 0.5, -0.8))
DOWN_TO = lambda: P(H(P(body(26, 0, (10, 0), loc=(0, 0.2, -0.24)), legs("L", 44, 62)), L=((0.14, 0.36, 0.92), (0, 0.5, 0.8), (-0.4, 1, 0), (1, 0, -0.5))), RD)


def use_cypher():
    """Down on the seat, pencil out; letters struck off, one after another. Stops. One word, ringed. Then up at whoever is there."""
    w = lambda x, y=0.17, z=0.76, look=0: _sit(R=_WR(x, y, z), look=(26, look))
    return [(0.0, _read()), (0.28, DOWN_TO()), (0.52, _sit(12, (12, 0))), (0.82, _sit(14, (16, -6), R=((-0.2, 0.08, 0.92), (0, 0.3, 1), (0.1, 1, 0.3), (-0.8, -0.6, 0)))), (1.05, w(-0.06)),
            (1.2, w(-0.01, 0.2, 0.75, 2)), (1.35, w(-0.05)), (1.5, w(0.02, 0.2, 0.75, 3)), (1.65, w(-0.04)), (1.8, w(0.04, 0.2, 0.75, 4)), (1.95, w(0.0)),
            (2.25, _sit(10, (20, 6), R=CHIN)), (2.6, _sit(10, (22, -5), R=CHIN)), (2.8, _shock(_sit(17, (25, 0), R=CHIN), 0.6)), (3.0, w(-0.05, 0.12, 0.74)), (3.12, w(0.04, 0.1, 0.735)), (3.24, w(0.05, 0.14, 0.75)), (3.36, w(-0.04, 0.15, 0.75)),
            (3.7, _shock(_sit(6, (-4, 0), R=_WR(-0.08, 0.16, 0.79)), 0.7)), (4.2, _sit(5, (-6, 12), R=_WR(-0.09, 0.16, 0.79))), (4.5, _sit(5, (-5, 8), R=_WR(-0.09, 0.16, 0.79)))]


def use_cypher_short():
    w = lambda x, y=0.17, z=0.76: _sit(R=_WR(x, y, z), look=(26, 0))
    return [(0.0, _read()), (0.16, DOWN_TO()), (0.34, _sit(14, (18, 0), R=_WR(-0.08))), (0.46, w(-0.02, 0.2, 0.75)), (0.58, w(-0.05)), (0.7, w(0.03, 0.2, 0.75)), (0.86, w(-0.05, 0.12, 0.74)), (0.96, w(0.05, 0.11, 0.735)),
            (1.1, w(-0.03, 0.15, 0.75)), (1.4, _shock(_sit(6, (-4, 0), R=_WR(-0.08, 0.16, 0.79)), 0.7)), (2.0, _sit(5, (-6, 8), R=_WR(-0.09, 0.16, 0.79)))]


def _call(k, up=0.0):
    """Turned to the others: a hand cupped to the mouth, the page waved over the head."""
    return H(P(body(-3 + 6 * k, 26, (-6, 14), 0, (0, 0.02, -0.01)), legs("L", 17, 12)), R=((0.06, 0.2, 1.52), (0.1, 0.2, 1), (0.3, 0.3, 1), (-0.8, 0.5, -0.7)),
             L=((0.42 + up, 0.12, 1.86), (0, 0, 1), (0.1, 0.1, 1), (1, 0, -0.3)))


def use_cypher_late():
    """The last line, with a finger; that's it; and everybody hears it."""
    f = lambda x, look: H(P(body(7, 0, (18, look), loc=(0, 0.01, -0.01)), legs("L", 9, 8)), R=((x, 0.33, 1.1), (0, 0.6, 0.8), (0.5, 1, 0.1), (-1, 0, -0.5)), L=FL(0.12, 0.35, 1.17))
    return [(0.0, _read()), (0.3, f(-0.09, -4)), (0.8, f(0.05, 4)), (1.0, f(0.06, 4)), (1.22, _shock(_read(1.12, 0.33, (-4, 0), -2), 1)), (1.4, _shock(_read(1.12, 0.33, (-2, 20), -2, 8), 0.8)),
            (1.75, _call(0)), (1.95, _call(1, 0.1)), (2.2, _call(0.3, -0.08)), (2.45, _call(1, 0.1)), (2.7, _call(0.3, -0.08)), (2.95, _call(1, 0.08)), (3.5, _call(0.5))]


def use_cypher_late_short():
    return [(0.0, _read()), (0.2, _shock(_read(1.2, 0.31, (16, 0), 7), 0.8)), (0.55, _call(0)), (0.75, _call(1, 0.1)), (1.0, _call(0.3, -0.08)), (1.25, _call(1, 0.1)), (1.5, _call(0.3, -0.06)), (2.0, _call(0.6))]


def leave_cypher(up=False):
    """Folded, put back, and left."""
    shut = H(P(body(8, 0, (22, 0), loc=(0, 0.02, -0.01)), legs("L", 9, 8)), R=FR(-0.035, 0.36, 1.12), L=FL(0.035, 0.36, 1.12))
    g = _take_page(up)
    return [(0.0, _read()), (0.35, shut), (0.48, shut), (0.85, g), (0.98, g), (1.35, P(BACK(0.05, 0, (8, 0)), LD, RD)), (1.7, P(BACK(0.06, 5, (2, 26)), LD, RD))]


def leave_cypher_up():
    return leave_cypher(True)


# -- Wooden Boards. The points are eventActs.js `boards`'s: a plank on the bench, one nailed over a gap 0.86 m ahead, 1.07 up.

BENCH = lambda z, x=0.0, look=(20, 0), lean=14, turn=0, roll=0: H(P(body(lean, turn, look, roll, (0, -0.02, -0.03)), legs("L", 17, 14)),
    R=((-0.24 + x, 0.55, z - roll * 0.006), (1, 0, 0), (0.1, 1, 0.3), (-1, 0, -0.4)), L=((0.24 + x, 0.55, z + roll * 0.006), (-1, 0, 0), (-0.1, 1, 0.3), (1, 0, -0.4)))
GRIP = lambda x, y, z, up=(0, 0.1, 1), fwd=(0.2, 1, 0): ((x, y, z), up, fwd, (-1, -0.2, -0.4))        # the hammer: its head along `up`
TAP = lambda k: H(P(body(3, 0, (16, 0), loc=(0, 0.02, -0.01)), legs("L", 10, 8)), R=GRIP(-0.17 + 0.05 * k, 0.36, 1.06 + 0.05 * k, (0.9, 0.1, 0.25 + 0.4 * k), (0.2, 1, -0.2)),
                  L=((0.09, 0.36, 1.05), (-1, 0, 0), (-0.6, 0.8, 0.1), (1, 0, -0.5)))


def find_boards():
    """A plank off the pile, weighed: good and solid. And a hammer."""
    get = P(H(P(body(18, -6, (14, -8), loc=(0, -0.03, -0.03)), legs("L", 17, 14)), R=GRIP(-0.4, 0.56, 0.8, (1, 0, 0.1), (0.2, 1, -0.4))), LD)
    return [(0.0, None), (0.3, P(body(4, 0, (20, 0)), LD, RD)), (0.62, BENCH(0.79)), (0.72, BENCH(0.79)), (1.0, BENCH(1.06, look=(12, 0), lean=4)), (1.2, BENCH(1.01, look=(14, 0), lean=5, roll=3)), (1.4, BENCH(1.08, look=(12, 0), lean=3, roll=-3)),
            (1.56, BENCH(1.03, look=(12, 0), lean=4)), (1.88, BENCH(0.79)), (1.96, BENCH(0.79)), (2.2, get), (2.28, get), (2.6, TAP(0.6)), (2.75, TAP(0.0))]


def find_boards_short():
    get = P(H(P(body(18, -6, (14, -8), loc=(0, -0.03, -0.03)), legs("L", 17, 14)), R=GRIP(-0.4, 0.56, 0.8, (1, 0, 0.1), (0.2, 1, -0.4))), LD)
    return [(0.0, None), (0.32, get), (0.42, get), (0.78, TAP(0.7)), (0.92, TAP(0.0)), (1.1, TAP(0.1))]


def hold_boards():
    return [(0.0, TAP(0.0)), (0.35, TAP(0.8)), (0.55, TAP(0)), (1.2, TAP(0)), (1.55, TAP(0.8)), (1.75, TAP(0)), (2.2, P(TAP(0.1), neck=(4, 0, 16), head=(4, 0, 26))), (2.9, P(TAP(0.1), neck=(4, 0, 18), head=(2, 0, 30))), (3.4, TAP(0.8)), (3.6, TAP(0)), (4.0, TAP(0))]


# The claw behind the plank's end, 0.2 along the hammer from the hand.
PRY = lambda k, lean=18: H(P(body(lean - 26 * k, 4 - 12 * k, (6, -6), loc=(0, -0.06 + 0.13 * k, -0.03 - 0.02 * k)), legs("L", 22, 16)), R=GRIP(-0.3, 0.63 - 0.17 * k, 1.05 + 0.02 * k, (0.1, 1, 0.25 + 0.5 * k), (0.3, 0.2, -1)),
                       L=((-0.12, 0.6 - 0.16 * k, 1.03), (0.4, 1, 0.2), (0.2, 0.8, 0.5), (0.8, 0, -0.8)))
_SEEK = lambda y, z, look, turn=-14: P(H(P(body(24, turn, look, loc=(0, -0.1, -0.07)), legs("L", 26, 24)), L=((0.02, y, z), (0, 1, 0), (0, 1, -0.2), (1, 0, -0.5))), RD)


def use_boards():
    """The claw in; it won't; it will. Then an arm in behind it, feeling about."""
    return [(0.0, TAP(0)), (0.35, PRY(0)), (0.45, PRY(0)), (0.68, PRY(0.35)), (0.82, PRY(0.12)), (1.0, PRY(0.42)), (1.14, PRY(0.15)), (1.38, PRY(1)), (1.62, P(BACK(0.1, 0, (12, 0)), LD, RD)),
            (2.0, _SEEK(0.62, 1.06, (12, 0))), (2.3, _SEEK(0.82, 1.05, (2, 34))), (2.55, _SEEK(0.8, 1.12, (0, 38))), (2.8, _SEEK(0.84, 1.0, (2, 30))), (3.1, _shock(_SEEK(0.83, 1.02, (4, 20)), 0.6)),
            (3.45, P(H(P(body(6, 0, (18, 6)), legs("L", 12, 10)), L=((0.06, 0.34, 1.16), (-0.6, 0, 0.8), (-0.4, 0.4, 0.8), (1, 0, -0.6))), RD)), (4.2, P(H(P(body(4, 0, (12, 0)), legs("L", 12, 10)), L=((0.05, 0.33, 1.2), (-0.6, 0, 0.8), (-0.4, 0.4, 0.8), (1, 0, -0.6))), RD))]


def use_boards_short():
    f = {t: p for t, p in use_boards()}
    return [(0.0, TAP(0)), (0.22, PRY(0)), (0.42, PRY(0.3)), (0.62, PRY(1)), (0.95, _SEEK(0.64, 1.06, (10, 0))), (1.15, _SEEK(0.82, 1.08, (0, 34))), (1.4, _SEEK(0.84, 1.0, (4, 20))), (1.7, f[3.45]), (2.1, f[4.2])]


def leave_boards():
    down = P(H(P(body(18, -6, (14, -8), loc=(0, -0.03, -0.03)), legs("L", 17, 14)), R=GRIP(-0.4, 0.56, 0.8, (1, 0, 0.1), (0.2, 1, -0.4))), LD)
    pat = lambda z: P(H(P(body(14, 0, (18, 0), loc=(0, -0.02, -0.03)), legs("L", 17, 14)), L=((0.1, 0.55, z), (0, 1, 0), (0, 1, -0.1), (1, 0, -0.5))), RD)
    return [(0.0, TAP(0)), (0.42, down), (0.52, down), (0.82, pat(0.79)), (0.94, pat(0.86)), (1.06, pat(0.79)), (1.35, P(BACK(0.05, 0, (10, 0)), LD, RD)), (1.7, P(BACK(0.06, 6, (0, 28)), LD, RD))]


def _nail(z, k, look=(0, 0)):
    """A plank held across at `z` with the left hand; the hammer `k` drawn back (0: home)."""
    return H(P(body(8 - 3 * k, -4 - 8 * k, (look[0] + (1.3 - z) * 30, -12), loc=(0, -0.02, -0.02)), legs("L", 19, 14)), R=GRIP(-0.36 - 0.06 * k, 0.33 - 0.2 * k, z - 0.13 + 0.26 * k, (0.05, 0.55 - 1.0 * k, 0.9), (0.3, 0.8, -0.3)),
             L=((0.2, 0.5, z - 0.02), (0, 0.2, 1), (-0.3, 1, 0.2), (1, 0, -0.4)))


AGAINST = lambda look, y=0.1, b=0.0: P(body(-7 + b, 0, look, loc=(0, y, -0.12)), {"thigh_L": ("r", (-38, -4, 0)), "shin_L": ("r", (22, 0, 0)), "foot_L": ("r", (16, 4, 0)), "thigh_R": ("r", (-24, 5, 0)), "shin_R": ("r", (36, 0, 0)), "foot_R": ("r", (-12, -5, 0))}, arms((-0.8, -0.35, -0.5), (0.8, -0.35, -0.5), (-0.7, -0.45, -0.35), (0.7, -0.45, -0.35)))


def bar_boards():
    """Two planks, four blows, round, back against it, listening."""
    hit = lambda t, z: [(t - 0.16, _nail(z, 1)), (t, _nail(z, 0)), (t + 0.05, _nail(z, 0.05))]
    turn = P(body(8, 0, (6, 30), loc=(0, 0.0, -0.06)), legs("R", 20, 22), LD, RD)
    return [(0.0, _nail(1.36, 0.2)), *hit(0.36, 1.36), *hit(0.68, 1.36), (0.9, P(H(P(body(26, 4, (14, 6), loc=(0, 0.0, -0.09)), legs("L", 26, 30)), L=((0.3, 0.42, 0.72), (0, 0.3, 1), (0, 1, 0), (1, 0, -0.3))), RD)),
            (1.14, _nail(0.98, 0.3)), *hit(1.46, 0.98), *hit(1.78, 0.98), (2.1, turn), (2.4, AGAINST((-4, 0))), (2.52, AGAINST((-10, 0), 0.12)), (2.9, AGAINST((-6, 34))), (3.3, AGAINST((-6, 38), 0.1, 2)), (3.7, AGAINST((-8, -14), 0.1)), (4.0, AGAINST((-8, -10), 0.1))]


def bar_boards_short():
    return [(0.0, _nail(1.36, 1)), (0.16, _nail(1.36, 0)), (0.38, _nail(1.2, 0.8)), (0.56, _nail(0.98, 0)), (0.72, _nail(0.98, 0.9)), (0.88, _nail(0.98, 0)), (1.12, P(body(8, 0, (6, 30), loc=(0, 0, -0.06)), legs("R", 20, 22), LD, RD)),
            (1.38, AGAINST((-8, 0), 0.12)), (1.7, AGAINST((-6, 32))), (2.1, AGAINST((-6, 34), 0.1))]


# -- Decrepit Truck: the keys on their hook (or the sign that says where they are), held up; then, at the truck, the driver's
# window wiped, the door that sticks, and in. The way in is moved by eventActs.js `boarding`.

def _keys(z=1.42, look=(-6, 0), roll=0, turn=0):
    return P(H(P(body(-2, turn, look, roll), legs("L", 9, 8)), R=((-0.1, 0.4, z), (0, 0.1, 1), (0.3, 0.5, 0.9), (-1, 0, -0.6))), LD)


def find_truck():
    get = P(H(P(body(8, 0, (2, 0), loc=(0, -0.04, -0.01)), legs("L", 16, 12)), R=((-0.08, 0.6, 1.3), (0, 0.2, 1), (0.2, 1, 0.2), (-1, 0, -0.5))), LD)
    return [(0.0, None), (0.3, P(body(4, 0, (6, 0)), LD, RD)), (0.55, P(body(12, 0, (0, 5), 0, (0, -0.04, -0.01)), legs("L", 16, 12), LD, RD)), (0.95, get), (1.05, get), (1.35, _keys()), (1.5, _keys(1.46, roll=2)), (1.62, _keys(1.42, roll=-2)), (1.74, _keys(1.46, roll=2)),
            (2.0, _keys(1.38, (0, 44), 0, 14)), (2.4, _keys(1.36, (0, 52), 0, 18)), (4.2, _keys(1.36, (0, 50), 0, 18))]


def find_truck_short():
    get = P(H(P(body(8, 0, (2, 0), loc=(0, -0.04, -0.01)), legs("L", 16, 12)), R=((-0.08, 0.6, 1.3), (0, 0.2, 1), (0.2, 1, 0.2), (-1, 0, -0.5))), LD)
    return [(0.0, None), (0.3, get), (0.4, get), (0.65, _keys()), (0.85, _keys(1.4, (0, 44), 0, 14)), (2.3, _keys(1.38, (0, 48), 0, 16))]


_WIPE = lambda x, z: P(H(P(body(10, 0, (2, 0), loc=(0, -0.05, -0.02)), legs("L", 16, 12)), R=((x, 0.58, z), (0.3, 0, 1), (0, 0.5, 1), (-1, 0, -0.4))), LD)
_SHADE = lambda: P(H(P(body(16, 0, (0, 4), loc=(0, -0.08, -0.04)), legs("L", 20, 16)), R=((-0.09, 0.42, 1.5), (0.6, 0, 0.7), (0.5, 0.6, 0.6), (-1, 0, -0.4)), L=((0.13, 0.42, 1.5), (-0.6, 0, 0.7), (-0.5, 0.6, 0.6), (1, 0, -0.4))))
_TUG = lambda k: P(H(P(body(8 - 16 * k, -6 * k, (10, -4), loc=(0, 0.12 * k, -0.02 - 0.04 * k)), legs("L", 18, 14)), R=((-0.19, 0.53 - 0.1 * k, 0.96), (1, 0, 0), (0.1, 1, 0), (-1, 0, -0.3))), LD)


# A foot on the sill, bent double: ducked before any of them goes under the roof.
_DUCK = lambda: P(body(38, 0, (-14, 0), loc=(0, 0.02, -0.16)), legs("L", 62, 74), arms((-0.35, 0.3, -1), (0.35, 0.3, -1), (-0.1, 0.8, -0.7), (0.1, 0.8, -0.7)))


def board_truck():
    """The grime off the glass, a look in; the door sticks; it gives; up and in."""
    return [(0.0, P(LD, RD)), (0.3, _WIPE(-0.02, 1.42)), (0.45, _WIPE(0.12, 1.5)), (0.6, _WIPE(0.1, 1.34)), (0.75, _WIPE(-0.04, 1.4)), (0.9, _WIPE(0.1, 1.46)), (1.15, _SHADE()), (1.45, _SHADE()), (1.7, _TUG(0)), (1.88, _TUG(0.5)), (1.98, _TUG(0.2)), (2.2, _TUG(1)),
            (2.45, P(BACK(0.04, 0, (4, 6)), LD, RD)), (2.85, _DUCK()), (3.1, _low(34, (0, 0), TUCK)), (3.4, _low(24, (0, 0), TUCK)), (3.9, _low(20, (0, 0), TUCK))]


def board_truck_short():
    return [(0.0, P(LD, RD)), (0.2, _TUG(0)), (0.4, _TUG(1)), (0.55, P(BACK(0.04, 0, (4, 6)), LD, RD)), (0.8, _DUCK()), (0.98, _low(34, (0, 0), TUCK)), (1.2, _low(24, (0, 0), TUCK)), (1.6, _low(20, (0, 0), TUCK))]


# `sag`: it moves; `go`: it falls in; `land`: they're off it; `reveal`: what it means.
CLIPS = {
    "React_Sinkhole": (4.0, {"sag": 0.6, "go": 0.8, "land": 1.98, "reveal": 2.4}, react_sinkhole),
    "React_Sinkhole_Short": (2.0, {"sag": 0.24, "go": 0.34, "land": 1.1, "reveal": 1.15}, react_sinkhole_short),
    # `rush`: the water comes; `up`, `down`: a foot out of it, and back in; `reveal`.
    "React_Flood": (4.0, {"rush": 0.4, "up": 1.1, "down": 1.72, "up2": 1.95, "down2": 2.52, "reveal": 2.6}, react_flood),
    "React_Flood_Short": (2.0, {"rush": 0.1, "up": 0.55, "down": 0.84, "up2": 0.98, "reveal": 1.1, "down2": 1.28}, react_flood_short),
    # `tap`, `tap2`: a finger on it; `die`: it goes; `back`: it comes on again, no better.
    "React_Lights": (4.0, {"tap": 1.2, "tap2": 1.48, "die": 2.02, "reveal": 2.5, "back": 3.05}, react_lights),
    "React_Lights_Short": (2.0, {"tap": 0.5, "tap2": 0.74, "die": 1.0, "reveal": 1.1, "back": 1.65}, react_lights_short),
    # `snag`: the right sleeve; `snag2`: the left; `tear`: loose.
    "React_Brambles": (4.0, {"snag": 0.6, "snag2": 1.5, "tear": 1.93, "reveal": 2.4}, react_brambles),
    "React_Brambles_Short": (2.0, {"snag": 0.25, "snag2": 0.65, "tear": 0.95, "reveal": 1.1}, react_brambles_short),
    # `scoop`: a handful; `run`: it runs through their fingers; `reveal`: their shoulders come down.
    "React_Ash": (4.0, {"scoop": 1.5, "run": 1.95, "reveal": 3.0}, react_ash),
    "React_Ash_Short": (2.0, {"scoop": 0.58, "run": 0.85, "reveal": 1.3}, react_ash_short),
    "Enter_Sinkhole": (0.9, {}, enter_sinkhole),
    "Enter_Flood": (0.85, {}, enter_flood),
    "Enter_Brambles": (0.95, {"tear": 0.55}, enter_brambles),
    # `lift`, `open`: the cover, from and to; `in`, `turn`, `pull`, `shut`: over the edge, round, the cover, and out of sight.
    "Find_Hide": (2.35, {"lift": 0.78, "open": 1.16}, find_hide),
    "Find_Hide_Low": (2.35, {"lift": 0.78, "open": 1.16}, find_hide_low),
    "Find_Hide_Short": (1.0, {"lift": 0.28, "open": 0.58}, find_hide_short),
    "Find_Hide_Low_Short": (1.0, {"lift": 0.28, "open": 0.58}, find_hide_low_short),
    "Hold_Hide": (4.0, {}, hold_hide),
    "Use_Hide": (3.9, {"in": 0.82, "turn": 1.7, "pull": 2.32, "shut": 2.66}, use_hide),
    "Use_Hide_Short": (2.0, {"in": 0.08, "turn": 0.66, "pull": 0.96, "shut": 1.18}, use_hide_short),
    "Leave_Hide": (1.7, {"drop": 0.08, "shut": 0.44, "pat": 0.7, "pat2": 0.98}, leave_hide),
    "Out_Hide": (0.95, {"open": 0.2, "out": 0.24, "stand": 0.85}, out_hide),
    # `take`: the page is theirs; `sit`, `pencil`; `x1`...: letters struck off; `ring`: the word; `reveal`; `fold`, `put`.
    "Find_Cypher": (2.35, {"take": 0.72}, find_cypher),
    "Find_Cypher_Up": (2.35, {"take": 0.72}, find_cypher_up),
    "Find_Cypher_Short": (1.0, {"take": 0.3}, find_cypher_short),
    "Find_Cypher_Up_Short": (1.0, {"take": 0.3}, find_cypher_up_short),
    "Hold_Cypher": (4.0, {}, hold_cypher),
    "Use_Cypher": (4.5, {"sit": 0.05, "pencil": 0.82, "x1": 1.12, "x2": 1.42, "x3": 1.72, "ring": 2.95, "reveal": 3.5}, use_cypher),
    "Use_Cypher_Short": (2.0, {"sit": 0.02, "pencil": 0.3, "x1": 0.4, "x2": 0.52, "x3": 0.64, "ring": 0.8, "reveal": 1.2}, use_cypher_short),
    "Use_Cypher_Late": (3.5, {"line": 0.3, "reveal": 1.6, "wave": 1.7}, use_cypher_late),
    "Use_Cypher_Late_Short": (2.0, {"line": 0.05, "reveal": 0.55, "wave": 0.5}, use_cypher_late_short),
    "Leave_Cypher": (1.7, {"fold": 0.12, "put": 0.9}, leave_cypher),
    "Leave_Cypher_Up": (1.7, {"fold": 0.12, "put": 0.9}, leave_cypher_up),
    # `lift`, `down`: the plank; `take`: the hammer; `creak`, `pop`: the nailed one; `reveal`: something in there.
    "Find_Boards": (2.75, {"lift": 0.68, "down": 1.92, "take": 2.24}, find_boards),
    "Find_Boards_Short": (1.1, {"take": 0.37}, find_boards_short),
    "Hold_Boards": (4.0, {}, hold_boards),
    "Use_Boards": (4.2, {"creak": 0.6, "creak2": 0.94, "pop": 1.32, "reveal": 3.1}, use_boards),
    "Use_Boards_Short": (2.1, {"creak": 0.34, "pop": 0.58, "reveal": 1.4}, use_boards_short),
    "Leave_Boards": (1.7, {"put": 0.47, "pat": 0.82, "pat2": 1.06}, leave_boards),
    # `hit`...: the blows; `next`: the second plank; `turn`, `back`: round, and against it.
    "Bar_Boards": (4.0, {"hit": 0.36, "hit2": 0.68, "next": 0.95, "hit3": 1.46, "hit4": 1.78, "turn": 1.95, "back": 2.45, "reveal": 2.6}, bar_boards),
    "Bar_Boards_Short": (2.1, {"hit": 0.16, "next": 0.36, "hit3": 0.56, "hit4": 0.88, "turn": 0.98, "back": 1.38, "reveal": 1.4}, bar_boards_short),
    # `truck`: the camera goes to it. `rub`...; `stick`; `open`; `in`, `up`: into the seat; `shut`.
    "Find_Truck": (4.2, {"take": 1.0, "jingle": 1.4, "reveal": 1.9, "truck": 2.4}, find_truck),
    "Find_Truck_Short": (2.3, {"take": 0.36, "reveal": 0.7, "truck": 0.95}, find_truck_short),
    "Board_Truck": (3.9, {"rub": 0.3, "rub2": 0.75, "stick": 1.82, "open": 2.05, "in": 2.5, "duck": 2.9, "up": 3.4, "shut": 3.6}, board_truck),
    "Board_Truck_Short": (1.6, {"open": 0.28, "in": 0.55, "duck": 0.82, "up": 1.18, "shut": 1.35}, board_truck_short),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_2.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
