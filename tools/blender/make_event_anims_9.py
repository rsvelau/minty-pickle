"""Midnight Shift: the ninth event-clip library (Blender 5.3). docs/EVIDENCE_ART.md, "Finding it".

How an investigator finds each clue: public/models/investigators/event-clips-9.glb, <= 450 KB. One or more a clue.

  Find_Eyes     Eyes in the Dark. Follows their Walk along the wall: they feel it, look round, turn to the window
                and hold a light on it until there is nothing there
  Find_Paws     Giant Pawprints. Down on a knee, a hand over one; the next is trodden in front of them, and they're up
  Find_Claws    Claw Marks in a Locked Room. Their fingers down the cuts, then their hand back from the new ones
  Find_Sky      Torn Open From Above: the scrap in their fingers, and it closes on them; up, at the hole; out from under it
  Find_Nobody   Blood With No Body: down by it, a hand over the clean place where a hand lay; a drop lands on it; they look up
  Find_Drag     Drag Marks to the Water: down by the shoe, a hand in the furrow; the water comes up over it
  Find_Engine   A Dismantled Engine: over the side of a car, into an empty bay; round to the heaps; a hand out to one, and it slides; the hand is wet; up and back
  Find_Posters  A Wall of Missing Posters: the fallen half of a wet sheet lifted, and pressed flat; the hand away; round, to the street
  Find_Scorch   Scorched Room: the light along the burn and round the corner; a hand near it; the paper rolls down off a hole
  Find_Shrine   Offerings Licked Clean: the light darts to the corners, finds the shrine, and sinks to the bowls
  Find_Hollow   A Hollow Body: a hand on a sleeper's shoulder dents it; the covers drawn down, the light put to the tear; away
  Find_Lights   Wandering Lights: a hand out after one, and a foot, and it goes through; out of it, and the light down the hole
  Find_Clocks   Every Clock Stopped: an ear to it; their own watch, and that to their ear; and it strikes
  Find_Glass_Out, Find_Glass_In   Glass Broken Outward, from either side: in at the hole, then round; out through it, then back

The window is on their left as they come; the act (src/play/findActs.js) turns them to it between `turn` and `face`.
Names, frames and `short` as in make_event_anims_5.py.

  blender --background --factory-startup --python make_event_anims_9.py -- [--glb out.glb]
"""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_event_anims_8 as G  # noqa: E402

A, S, P, H, body, legs, LD, RD, _shock, stand, EL, ER = G.A, G.S, G.P, G.H, G.body, G.legs, G.LD, G.RD, G._shock, G.stand, G.EL, G.ER
GLB = os.path.join(S.REPO, "public", "models", "investigators", "event-clips-9.glb")

# The light, in the left hand: at the hip, and held up by the shoulder.
LOW = ((0.23, 0.3, 1.02), (0, 1, -0.25), (-1, 0, 0.1), EL)
LIT = lambda dx=0.0, dz=0.0, y=0.4: ((0.17 + dx, y, 1.44 + dz), (0, 1, 0.0), (-1, 0, 0.1), (1, 0, -0.6))
WARD = lambda y=0.32, z=1.3: ((-0.12, y, z), (0.35, 0.1, 1), (0, 1, 0.1), (-1, 0.1, -0.5))


def find_eyes():
    """They stop. Something is looking at them. They don't want to look, and look; and go at it with the light."""
    lit = lambda lean, look, step="L", y=0.0, dx=0.0, k=0.5, R=None, z=-0.06, turn=0: _shock(H(P(body(lean, turn, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=LIT(dx), R=R), k)
    pivot = P(H(P(body(4, 16, (4, 26), loc=(0, 0, -0.03)), {"thigh_L": ("r", (-26, -10, 0)), "shin_L": ("r", (40, 0, 0)), "foot_L": ("r", (-8, 0, 0)), "thigh_R": ("r", (4, 5, 0)), "shin_R": ("r", (8, 0, 0)), "foot_R": ("r", (-8, 0, 0))}), L=LOW), RD)
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.22, stand(5, (12, 0), z=-0.03, L=LOW)), (0.45, _shock(stand(1, (2, 0), z=-0.03, L=LOW), 0.9)), (0.85, _shock(stand(1, (2, 6), z=-0.03, L=LOW), 1)),
            (1.1, _shock(stand(0, (0, 52), turn=8, z=-0.03, L=LOW), 1)), (1.3, _shock(stand(0, (0, 56), turn=10, z=-0.03, L=LOW), 1)), (1.5, _shock(pivot, 0.8)),
            (1.72, lit(-7, (4, 0), y=0.1, R=WARD(0.26, 1.34), k=1.1)), (2.0, lit(-3, (-2, 0), y=0.06, R=WARD(), k=0.9)), (2.5, lit(1, (-3, 2), y=0.03, R=WARD(0.34, 1.26), k=0.7)), (3.0, lit(8, (-6, 0), y=-0.02, R=WARD(0.36, 1.2), k=0.6)),
            (3.45, lit(13, (-10, 0), y=-0.05, k=0.4, z=-0.08)), (3.85, lit(13, (-8, 18), y=-0.05, dx=0.05, k=0.3, z=-0.08, turn=4)), (4.3, lit(10, (-6, -16), y=-0.04, dx=-0.06, k=0.2, turn=-4)), (4.75, lit(4, (0, 0), y=0, k=0.1, z=-0.04)), (5.3, stand(2, (8, 0), L=LOW))]


# ---- Down by a print ----
KNEEL_LIT = lambda dz=0.0, y=0.34: ((0.27, y, 0.66 + dz), (0, 1, -0.4), (-1, 0, 0.1), (1, 0, -0.5))
FLAT = lambda y=0.58, z=0.13: ((-0.16, y, z), (1, 0, 0), (0, 1, -0.12), (-1, -0.3, 0.3))              # palm down, fingers ahead


def find_paws():
    """Down on a knee, a hand over the print, as wide as it goes: it is nothing like as big. Then the next one sinks in."""
    k = lambda lean, look, R=None, dz=0.0, sh=0.0: _shock(A._kneel(lean, look, R=R or FLAT(), L=KNEEL_LIT(dz)), sh)
    up = P(H(P(body(6, 0, (6, 0), loc=(0, -0.02, -0.12)), legs("R", 30, 34)), R=WARD(0.3, 1.2), L=LIT(0, -0.12)), {})
    back = lambda look, dx=0.0, z=-0.05, sh=0.7: _shock(H(P(body(-3, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=LIT(dx, -0.05), R=WARD(0.24, 1.3)), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.35, stand(9, (30, 0), z=-0.03, L=LOW)), (0.95, k(24, (14, 0), FLAT(0.46, 0.45))), (1.3, k(33, (10, 0), FLAT(0.56, 0.26))), (1.65, k(37, (8, 0), FLAT(0.6, 0.12))),
            (2.05, k(37, (8, 5), FLAT(0.61, 0.11))), (2.45, k(37, (6, -4), FLAT(0.6, 0.11))), (2.72, _shock(k(35, (-22, 0), FLAT(0.56, 0.2)), 0.8)), (3.05, k(26, (-16, 0), FLAT(0.42, 0.42), sh=1.0)), (3.3, k(25, (-16, 0), FLAT(0.4, 0.46), sh=1.0)),
            (3.62, _shock(up, 0.9)), (3.95, back((8, 0))), (4.3, back((2, 0))), (4.7, back((-4, 20), 0.05)), (5.15, back((-4, -18), -0.05)), (5.6, back((4, 0), sh=0.5))]


def find_changed():
    """Along the hands with the light; down on a knee by one, and their own laid flat in it, slowly. They look along its fingers. It is warm: they have their hand back, and hold it; up, and back from it, the light going on ahead, and their eyes with it."""
    k = lambda lean, look, R, dz=0.0, sh=0.0: _shock(A._kneel(lean, look, R=R, L=KNEEL_LIT(dz)), sh)
    def low(lean, look, R, dz, tip, sh=0.0):      # (tipped forward from the hips as well, to get a hand flat on the floor; the legs as they were)
        p = P(k(lean, look, R, dz, sh), {}); p["hips"] = ("r", (4 + tip, 0, 0))
        for side in "LR": r = p[f"thigh_{side}"][1]; p[f"thigh_{side}"] = ("r", (r[0] - tip, r[1], r[2]))
        return p
    PRESS = lambda y=0.5, z=0.035: ((-0.24, y, z), (1, 0, 0), (0, 1, -0.12), (-1, -0.3, 0.3))
    drawn = ((-0.06, 0.26, 0.94), *CHEST[1:])
    up = P(H(P(body(4, 0, (6, 0), loc=(0, -0.02, -0.12)), legs("R", 30, 34)), R=WARD(0.24, 1.2), L=LIT(0, -0.1)), {})
    away = lambda look, dx=0.0, z=-0.05, sh=0.8: _shock(H(P(body(-3, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=LIT(dx, -0.06), R=CHEST), sh)
    return [(0.0, stand(5, (18, 0), L=LOW)), (0.4, stand(9, (28, -6), z=-0.03, L=LOW)), (1.0, k(26, (16, -6), PRESS(0.44, 0.42))), (1.5, k(74, (-14, -6), PRESS(0.47, 0.12), -0.24)), (1.95, low(96, (-44, -6), PRESS(0.48, -0.03), -0.45, 24)),
            (2.4, low(96, (-50, -4), PRESS(0.48, -0.035), -0.45, 24)), (2.75, low(96, (-48, -6), PRESS(0.48, -0.035), -0.45, 24, 0.3)), (3.0, k(36, (8, -8), ((-0.1, 0.38, 0.6), *CHEST[1:]), -0.05, 1.1)), (3.3, k(24, (12, -10), drawn, 0.0, 1.0)),
            (3.65, k(22, (-6, 0), drawn, 0.02, 0.9)), (4.0, _shock(up, 0.9)), (4.4, away((6, 4))), (4.85, away((3, -6), -0.02)), (5.3, away((0, 4), 0.02)), (5.8, away((-2, 0), sh=0.6))]


def find_drag():
    """Along the furrows with the light, and down on a knee by the shoe; their fingers in the furrow. The water rises over them. Up, and the light down to the water."""
    k = lambda lean, look, R=None, dz=0.0, sh=0.0: _shock(A._kneel(lean, look, R=R or FLAT(), L=KNEEL_LIT(dz)), sh)
    up = P(H(P(body(6, 0, (10, 0), loc=(0, -0.02, -0.12)), legs("R", 30, 34)), R=WARD(0.26, 1.15), L=LIT(0, -0.12)), {})
    back = lambda look, dx=0.0, z=-0.05, sh=0.7, R=((-0.02, 0.17, 1.28), (0.8, 0.05, 0.5), (0.5, 0.2, 0.8), (-1, 0.1, -0.6)): _shock(H(P(body(-3, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=LIT(dx, -0.05), R=R), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.4, stand(8, (28, 6), z=-0.03, L=LOW)), (0.95, k(24, (16, 4), FLAT(0.46, 0.4))), (1.3, k(33, (14, 0), FLAT(0.56, 0.18))), (1.65, k(38, (12, 0), FLAT(0.61, 0.08))),
            (2.0, k(38, (12, 3), FLAT(0.62, 0.05))), (2.4, k(38, (8, 0), FLAT(0.61, 0.06))), (2.62, _shock(k(34, (10, 0), FLAT(0.5, 0.3)), 0.9)), (2.95, k(27, (12, 0), FLAT(0.42, 0.42), sh=1.0)),
            (3.3, _shock(up, 0.8)), (3.7, back((14, 0))), (4.1, back((2, 0), 0.02)), (4.6, back((-4, 7), 0.03)), (5.05, back((-3, -7), -0.03)), (5.6, back((12, 0), sh=0.5))]


def find_shrine():
    """The light to one corner, another; there is something in this one. They hold it there; their hand comes up over their mouth; and it sinks."""
    s = lambda lean, look, turn=0, L=LIT(), R=None, y=0.0, z=-0.02, k=0.0: _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    R1 = ((-0.2, 0.2, 1.12), (0.5, 0.4, 0.8), (0.9, -0.2, 0.0), (-1, -0.1, -0.5))
    mouth = lambda d=0.0: ((-0.05, 0.2 + d, 1.45), (0.75, -0.1, 0.65), (0.1, -1, 0.1), (-1, 0.2, -0.6))
    left, right = (lambda z, dz=0.0: LIT(0.12, dz, 0.36)), (lambda z, dz=0.0: LIT(-0.14, dz, 0.4))
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.2, s(3, (18, 26), 8, left(0, -0.16), k=0.4)), (0.55, s(3, (18, 30), 10, left(0, -0.16), k=0.5)), (0.75, s(-1, (-16, 30), 10, left(0, 0.06), R=R1, k=0.8)), (0.98, s(-1, (-16, 32), 10, left(0, 0.06), R=R1, k=0.8)),
            (1.22, s(-1, (-16, -30), -10, right(0, 0.06), R=R1, k=0.9)), (1.45, s(-1, (-16, -33), -11, right(0, 0.06), R=R1, k=0.9)), (1.66, s(3, (18, -28), -9, right(0, -0.16), R=R1, k=0.9)), (1.88, s(3, (18, -28), -9, right(0, -0.16), R=R1, k=0.9)),
            (2.1, s(0, (-4, 28), 8, left(0, 0), R=R1, k=1.0)), (2.35, s(0, (-4, 28), 8, left(0, 0), R=R1, k=1.0)), (2.62, s(-4, (2, 0), 0, LIT(0, 0, 0.36), R=R1, z=-0.03, k=1.3)), (3.2, s(-2, (4, 0), 0, LIT(0, 0, 0.36), R=R1, k=1.0)),
            (3.7, s(4, (14, 0), 0, LIT(0, -0.06, 0.38), R=mouth(0.03), z=-0.03, k=0.8)), (4.4, s(9, (24, 0), 0, LIT(0, -0.12, 0.38), R=mouth(), z=-0.04, k=0.7)), (5.2, s(10, (25, -4), 0, LIT(0, -0.13, 0.38), R=mouth(), z=-0.04, k=0.8)), (6.1, s(9, (25, 3), 0, LIT(0, -0.13, 0.38), R=mouth(), z=-0.04, k=0.6))]


def find_hollow():
    """By the bed. A hand on the sleeper's shoulder: it dents. They take the covers by the edge and draw them down, to the right; bend, and put the light to what they find. Away from it, a hand to their chest."""
    s = lambda lean, look, R, y=0.0, k=0.0, L=LIT(0.02, -0.12, 0.34): _shock(stand(lean, look, y=y, z=-0.03, R=R, L=L), k)
    on = lambda z, y=0.54, x=0.05: ((x, y, z), (0.25, 1, -0.35), (0.1, -0.35, -1), (-1, -0.2, 0.3))
    grip = lambda x, y, z: ((x, y, z), (0.1, 0.8, -0.6), (0.2, -0.6, -0.8), (-1, -0.1, 0.3))
    inn = lambda lean, look, R, dx=-0.52: s(lean, look, R, y=0.0, L=((0.17 + dx, 0.47, 1.02), (0.05, 0.7, -0.75), (-1, 0, 0.1), (1, 0, -0.4)))
    b = lambda lean, look, R, y=0.0, z=-0.06, k=0.9: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs("L", 22, 20, 5)), L=LIT(0.04, -0.1, 0.32), R=R), k)
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.3, s(5, (20, -14), ((-0.2, 0.15, 1.05), (0.3, 0.6, 0.7), (0.9, -0.2, 0), (-1, -0.1, -0.5)))), (0.75, s(14, (20, 8), on(1.06, 0.4))), (1.0, s(19, (18, 8), on(0.96))),
            (1.25, s(22, (18, 8), on(0.87))), (1.5, s(20, (20, 6), on(0.98, 0.42, 0.1), k=0.4)), (1.72, s(24, (20, 6), grip(0.17, 0.4, 0.86))), (2.0, s(25, (20, -4), grip(-0.03, 0.4, 0.86))), (2.5, s(26, (20, -16), grip(-0.47, 0.38, 0.83))),
            (2.85, inn(27, (22, -14), grip(-0.5, 0.32, 0.78))), (3.2, inn(31, (22, -14), grip(-0.52, 0.3, 0.77))), (3.85, inn(32, (22, -12), grip(-0.52, 0.3, 0.77))), (4.1, b(-2, (18, -10), CHEST, k=1.3)),
            (4.5, b(1, (21, -8), CHEST, k=1.1)), (5.2, b(3, (23, -2), CHEST, z=-0.05, k=0.9)), (5.9, b(3, (23, 0), CHEST, z=-0.05, k=0.7))]


# ---- At a door ----
PALM = lambda z, y=0.5, x=-0.14: ((x, y, z), (1, 0.05, 0), (0, 0.22, 1), (-0.45, -0.2, -1))             # against the wood, fingers up
CHEST = ((-0.02, 0.17, 1.28), (0.8, 0.05, 0.5), (0.5, 0.2, 0.8), (-1, 0.1, -0.6))                      # held to them


def find_claws():
    """Up the door with the light and down it; their fingers in the cuts, and down; and their hand back as if it burned."""
    s = lambda lean, look, R=None, y=0.02, z=-0.02, k=0.0, L=LIT(0.07, -0.26, 0.26): _shock(stand(lean, look, y=y, z=z, R=R, L=L), k)
    b = lambda lean, look, R, y=0.0, z=-0.05, k=0.9: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs("L", 24, 22, 5)), L=LIT(0.07, -0.24, 0.27), R=R), k)
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.35, s(2, (-14, 0))), (0.7, s(4, (12, 0))), (1.05, s(6, (2, -4), PALM(1.42, 0.42))), (1.3, s(7, (2, -4), PALM(1.42))), (1.7, s(8, (8, -4), PALM(1.3))), (2.1, s(9, (12, -4), PALM(1.18), z=-0.04)),
            (2.35, s(6, (4, 6), PALM(1.17), k=0.8)), (2.5, s(6, (2, 8), PALM(1.17), k=0.9)), (2.72, b(-6, (2, 8), CHEST, 0.02, k=1.2)), (3.1, b(-4, (4, 7), CHEST)), (3.45, b(-7, (8, 7), CHEST, k=1.1)), (3.9, b(-5, (12, 6), WARD(0.22, 1.24))),
            (4.2, b(-8, (14, 6), WARD(0.26, 1.28), k=1.1)), (4.6, b(-2, (30, 0), WARD(0.22, 1.2))), (5.0, b(-1, (28, 0), WARD(0.2, 1.16), k=0.7)), (5.5, b(-2, (0, 0), CHEST, k=0.6))]


# ---- At a hole in the glass ----
def _by(lean, look, y=0.0, z=-0.05, turn=0, k=0.4, R=None, dx=0.0, dz=0.0, step="L"):
    return _shock(H(P(body(lean, turn, look, loc=(0, y, z)), legs(step, 22, 20, 4)), L=LIT(dx, dz), R=R), k) if R else P(_shock(H(P(body(lean, turn, look, loc=(0, y, z)), legs(step, 22, 20, 4)), L=LIT(dx, dz)), k), RD)


def find_glass_out():
    """In through the hole, with the light. The last splinter falls and smashes by them; and they come round to where the rest of it lies."""
    turn = P(H(P(body(4, 18, (6, 30), loc=(0, 0, -0.04)), {"thigh_L": ("r", (-26, -10, 0)), "shin_L": ("r", (40, 0, 0)), "foot_L": ("r", (-8, 0, 0)), "thigh_R": ("r", (4, 5, 0)), "shin_R": ("r", (8, 0, 0)), "foot_R": ("r", (-8, 0, 0))}), L=LIT(0.04, -0.12)), RD)
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.3, stand(2, (14, 40), turn=6, L=LOW)), (0.55, P(turn, {})), (0.85, _by(2, (0, 0))), (1.3, _by(9, (-2, 6), -0.02, dx=0.04)), (1.75, _by(13, (-4, -8), -0.03, dx=-0.05)), (2.15, _by(13, (-2, 0), -0.03, k=0.6)),
            (2.4, _by(6, (34, 0), k=1.0, dz=-0.25)), (2.75, _by(2, (38, 8), k=1.1, dz=-0.3)), (3.0, _shock(turn, 1.1)), (3.3, _shock(turn, 1.1)), (3.55, _by(-6, (12, 0), 0.05, k=1.1, R=WARD(0.26, 1.32), dz=-0.1)), (4.0, _by(-3, (8, 4), 0.03, k=0.9, R=WARD(0.3, 1.26), dz=-0.08)),
            (4.5, _by(2, (0, -8), k=0.8, R=WARD(0.3, 1.24), dx=-0.03)), (5.0, _by(3, (-4, 10), k=0.7, R=WARD(0.26, 1.2), dx=0.03)), (5.5, _by(1, (0, 0), k=0.5, R=WARD(0.2, 1.14)))]


def find_glass_in():
    """To the hole, and the light out through it, on what lies there. The last splinter falls past; they lean out after it, over the rest; and back from the hole."""
    turn = P(H(P(body(4, 16, (4, 26), loc=(0, 0, -0.03)), {"thigh_L": ("r", (-26, -10, 0)), "shin_L": ("r", (40, 0, 0)), "foot_L": ("r", (-8, 0, 0)), "thigh_R": ("r", (4, 5, 0)), "shin_R": ("r", (8, 0, 0)), "foot_R": ("r", (-8, 0, 0))}), L=LOW), RD)
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.3, stand(2, (6, 42), turn=6, L=LOW)), (0.55, turn), (0.85, _by(4, (10, 0), dz=-0.05)), (1.3, _by(14, (14, 6), -0.03, z=-0.08)), (1.8, _by(17, (16, -6), -0.05, z=-0.09, dx=-0.04)), (2.15, _by(17, (14, 0), -0.05, z=-0.09, k=0.6)),
            (2.35, _by(13, (12, 0), -0.03, k=1.1)), (2.8, _by(15, (4, 0), -0.04, z=-0.08, k=1.0)), (3.3, _by(18, (-6, 3), -0.06, z=-0.1, k=0.9)), (3.8, _by(18, (-12, 0), -0.06, z=-0.1, k=0.9)), (4.15, _by(-4, (-4, 0), 0.05, k=1.2, R=WARD(0.24, 1.32))), (4.6, _by(-3, (0, 18), 0.04, k=0.9, R=WARD(0.22, 1.24))), (5.0, _by(-2, (0, -14), 0.03, k=0.8, R=WARD(0.2, 1.2))), (5.4, _by(0, (4, 0), 0.02, k=0.5, R=WARD(0.18, 1.12)))]


def find_clocks():
    """The light on its face; a hand on the case, and an ear to it. Nothing. They look at their watch; hold it to their ear; and the clock strikes."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, turn=0, L=LIT(0.05, -0.1, 0.32): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda lean, look, R, y=0.0, z=-0.05, k=0.9: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs("L", 24, 22, 5)), L=LIT(0.05, -0.08, 0.3), R=R), k)
    watch = ((-0.03, 0.33, 1.3), (0, -0.7, -0.6), (1, 0.05, 0.1), (-1, 0.1, -0.7))
    ear = ((-0.14, 0.12, 1.6), (0, 0.4, 0.9), (0.1, -0.6, 0.8), (-1, 0.3, -0.5))
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.4, s(1, (-12, 0))), (0.8, s(3, (-6, 4))), (1.15, s(8, (4, -4), PALM(1.28), y=0.03)), (1.5, s(13, (4, -34), PALM(1.26), y=0.06, turn=-6)), (2.1, s(14, (6, -36), PALM(1.25), y=0.06, turn=-6)), (2.45, s(6, (-4, -4), PALM(1.27), y=0.02)),
            (2.8, s(1, (22, -6), watch)), (3.15, s(2, (26, -6), watch)), (3.4, s(2, (24, -5), watch)), (3.7, s(1, (6, -16), ear)), (4.1, s(1, (8, -18), ear)), (4.2, s(1, (8, -18), ear)),
            (4.36, b(-8, (-10, 0), CHEST, 0.0, k=1.3)), (4.75, b(-5, (-8, 0), CHEST, k=1.0)), (5.1, b(-3, (-4, -24), WARD(0.22, 1.24), k=0.8)), (5.5, b(-3, (-4, -26), WARD(0.2, 1.2), k=0.7)), (5.9, b(-2, (-6, 0), CHEST, k=0.6))]


def find_shadow():
    """In the dark. They light the lantern in their left hand, see something on the wall by it, and raise it, slowly, as high as a head. It goes out; it comes on; and they let go of it, and are back from the wall, looking to one side and the other, and turn and go."""
    hang = lambda z, x=0.27, y=0.34: ((x, y, z), (0, 1, 0.25), (-1, 0, 0.1), (0.35, -0.1, -1))
    s = lambda lean, look, lamp, R=None, y=0.0, z=-0.02, k=0.0, turn=0: _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=lamp), k)
    OPEN = ((0.3, 0.36, 1.36), (0.2, 0.7, 0.7), (0, 1, 0), (1, 0, -0.5))
    b = lambda step, look, k, lean=-6, z=-0.05, turn=0, L=OPEN, R=CHEST: _shock(H(P(body(lean, turn, look, loc=(0, 0, z)), legs(step, 24, 22, 5)), L=L, R=R), k)
    run = lambda step, look, lean=9: _shock(P(body(lean, 0, look, loc=(0, 0, -0.06)), legs(step, 34, 30, 5), LD, RD), 0.4)
    strike = lambda z, y=0.3: ((0.1, y, z), (0.6, 0.6, -0.4), (0.4, -0.4, 0.8), (-1, 0, -0.5))
    return [(0.0, s(3, (12, 0), hang(1.1))), (0.25, s(5, (22, 14), hang(1.16), strike(0.95))), (0.5, s(5, (22, 14), hang(1.16), strike(0.93, 0.32))), (0.8, s(3, (12, 16), hang(1.17))), (1.1, s(1, (8, 30), hang(1.18, 0.3), k=0.3)),
            (1.45, s(5, (8, 28), hang(1.19, 0.32, 0.38), k=0.3)), (2.0, s(6, (2, 27), hang(1.42, 0.33, 0.4), k=0.4)), (2.5, s(6, (-5, 26), hang(1.68, 0.33, 0.4), k=0.5)), (2.9, s(6, (-9, 26), hang(1.87, 0.33, 0.4), k=0.5)), (3.3, s(7, (-9, 26), hang(1.89, 0.33, 0.41), k=0.5)),
            (3.38, s(6, (0, 12), hang(1.85, 0.32, 0.38), k=0.7)), (3.58, s(7, (-9, 26), hang(1.88, 0.33, 0.4), k=0.6)), (3.98, s(3, (-9, 26), hang(1.86, 0.32, 0.37), k=1.1)), (4.12, b("L", (-6, 24), 1.3)), (4.4, b("R", (-4, 20), 1.2)), (4.65, b("L", (0, 40), 1.0, turn=16)),
            (4.95, b("R", (0, 48), 1.0, turn=20)), (5.2, b("L", (0, -34), 1.0, turn=-14)), (5.5, b("R", (0, -50), 1.0, turn=-20)), (5.75, b("L", (0, 6), 0.9, lean=2)), (5.97, run("R", (6, 0))), (6.19, run("L", (6, 12))), (6.41, run("R", (6, 26))), (6.63, run("L", (6, 12))), (6.85, run("R", (6, 0))), (7.0, run("L", (6, 0)))]


def find_frost():
    """One print on the glass. They put a hand out to it, and think better of it, and put it out; the ends of their fingers brush it; and they snatch it back, and get away from the window, looking up at it and along it."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, turn=0, L=LIT(0.04, -0.12, 0.26): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda step, lean, look, R=CHEST, y=0.0, z=-0.05, k=0.9: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=LIT(0.0, -0.06, 0.26), R=R), k)
    out = lambda y, z=1.42: ((-0.13, y, z), (1, 0, 0.1), (0, 1, 0.22), (-0.5, -0.2, -1))      # a hand out ahead, the fingers first
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.4, s(4, (0, -2))), (0.85, s(8, (4, -3), y=0.02)), (1.2, s(6, (3, -3), out(0.22, 1.3), y=0.01)), (1.55, s(6, (3, -4), out(0.42, 1.34), y=0.01, k=0.2)),
            (1.8, s(3, (4, -6), out(0.3, 1.36), y=-0.01, k=0.6)), (2.05, s(4, (4, -4), out(0.33, 1.37), k=0.4)), (2.5, s(9, (2, -3), out(0.49, 1.4), y=0.03, k=0.3)), (2.75, s(12, (2, -3), out(0.55, 1.42), y=0.04, k=0.2)), (2.92, s(12, (2, -3), out(0.55, 1.45), y=0.04, k=0.3)),
            (3.08, b("L", -4, (-4, -2), out(0.2, 1.42), k=1.3)), (3.28, b("L", -9, (-8, 0), k=1.4)), (3.6, b("R", -8, (-12, 4), k=1.2)), (3.95, b("L", -6, (-20, 2), k=1.0)), (4.45, b("L", -4, (-18, -10), k=0.9)), (5.0, b("L", -3, (-6, -26), k=0.9)), (5.5, b("L", -3, (-4, -30), k=0.8)), (6.0, b("L", -3, (-4, -20), k=0.7))]


def find_barricade():
    """At the wardrobe's side, a look up it. The shoulder to it, and shove: it rocks, and settles. Lower, feet set wide, and heave: it goes up on its edge, hangs, and goes over; they stumble after it, and up. Round to the door, three steps. A hand to the knob; they pull, going back with it, and let it swing. Then what is on it: the hand comes in to them."""
    EASE = ((0.2, 0.26, 1.2), (0, 1, 0.1), (-1, 0, 0.1), (1, 0, -0.6))
    def ram(lean, y, z, reach, look=(6, 0), step="L", stride=34, knee=34, k=1.0, turn=14):
        p = P(body(lean, turn, look, loc=(0, y, z)), legs(step, stride, knee, 6))
        return _shock(H(p, R=((-0.2, reach, 1.24), (1, 0, 0), (0.1, 0.15, 1), (-1, -0.2, -0.6)), L=((0.17, reach - 0.06, 1.12), (0, 1, 0.1), (-1, 0, 0.1), (1, 0, -0.7))), k)
    go = lambda step, lean=6, look=(6, 0), k=0.4: _shock(H(P(body(lean, 0, look, loc=(0, 0, -0.03)), legs(step, 26, 20, 3)), L=EASE, R=((-0.24, 0.16, 1.0), (1, 0, 0), (0, 0.8, -0.3), (-1, -0.4, 0))), k)
    knob = lambda y, x=-0.2, z=1.02: ((x, y, z), (0.9, 0.1, 0.45), (0.12, 1, 0.05), (-1, -0.4, -0.5))
    b = lambda lean, look, R=CHEST, y=0.0, z=-0.05, k=0.9, step="L", L=LIT(0.0, -0.1, 0.32): _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 20, 5)), L=L, R=R), k)
    return [(0.0, stand(3, (0, 0), L=LOW)), (0.3, stand(-1, (-20, 0), L=EASE)), (0.62, ram(12, 0.0, -0.05, 0.4, (4, 0), k=0.6)), (0.8, ram(24, 0.05, -0.08, 0.42)), (1.0, ram(28, 0.08, -0.09, 0.44)),
            (1.22, ram(15, 0.0, -0.06, 0.4, (2, 0), k=0.7)), (1.42, ram(26, 0.02, -0.14, 0.42, (10, 0), stride=40, knee=46, k=1.3)), (1.75, ram(33, 0.06, -0.12, 0.45, (4, 0), stride=42, knee=36, k=1.5)), (2.0, ram(37, 0.09, -0.1, 0.5, (2, 0), stride=42, knee=30, k=1.5)),
            (2.25, ram(40, 0.05, -0.12, 0.5, (0, 0), step="R", stride=38, knee=40, k=1.0)), (2.42, _shock(H(P(body(10, 0, (22, 0), loc=(0, 0, -0.06)), legs("R", 26, 28, 5)), L=EASE, R=WARD(0.34, 1.3)), 1.4)), (2.7, b(-3, (24, 0), WARD(0.24, 1.1), L=EASE)),
            (2.95, go("L")), (3.17, go("R")), (3.38, go("L", 7, (4, 0))), (3.6, b(9, (10, -4), knob(0.52), y=0.02, k=0.5)), (3.82, b(11, (10, -4), knob(0.53), y=0.02, k=0.7)),
            (4.0, b(1, (8, 0), knob(0.44), y=-0.02, k=0.9, step="R")), (4.22, b(-3, (6, 4), knob(0.4), y=-0.02, k=0.8, step="L")), (4.45, b(-4, (4, 8), WARD(0.28, 1.2), step="R", k=1.0)), (4.75, b(-6, (2, 10), CHEST, k=1.3)), (5.3, b(4, (4, 10), CHEST, k=0.9)), (6.3, b(7, (6, 12), CHEST, k=0.6))]


def find_repeat():
    """To the door, a hand to the knob; they pull, going back with it. Someone is in there. They start, and drop into a crouch, the light out ahead and a hand up between them and it, ready, and hold it, hardly moving. The door slams: they flinch behind the arm. Then they go for it, and snatch it open, and stand braced for what is there. Nothing: it goes out of them, slowly."""
    knob = lambda y, x=-0.2, z=1.02: ((x, y, z), (0.9, 0.1, 0.45), (0.12, 1, 0.05), (-1, -0.4, -0.5))
    b = lambda lean, look, R=None, y=0.0, z=-0.04, k=0.5, step="L", L=LIT(0.02, -0.12, 0.34): _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 20, 16, 5)), L=L, **({"R": R} if R else {})), k)
    guard = lambda y=0.42, z=1.06, x=-0.4: ((x, y, z), (0.45, -0.1, 1), (0.1, 1, 0.12), (-1, -0.5, -0.2))
    set_ = lambda lean, look, R, y=0.0, z=-0.1, k=1.0, turn=0, ry=0.4: _shock(H(P(body(lean, turn, look, loc=(0, y, z)), legs("L", 34, 34, 9)), L=LIT(0.0, -0.1, ry), R=R), k)
    shield = ((0.0, 0.27, 1.5), (0.75, -0.1, 0.6), (0.15, -1, 0.2), (-0.8, 0.5, -0.2))
    return [(0.0, stand(3, (4, 0), L=LOW)), (0.3, b(9, (10, -4), knob(0.5), y=0.02)), (0.48, b(11, (10, -4), knob(0.52), y=0.02, k=0.6)), (0.7, b(1, (6, 0), knob(0.44), step="R", k=0.7)), (0.9, b(-2, (2, 0), knob(0.4), k=0.7)),
            (1.15, b(-3, (0, 0), guard(0.3, 1.0), k=0.9)), (1.38, set_(-7, (0, 0), guard(0.3, 1.12), y=-0.05, k=1.5, ry=0.32)), (1.65, set_(9, (-5, 0), guard())), (2.0, set_(11, (-6, 3), guard(0.45, 1.08), turn=3)), (2.4, set_(12, (-7, -2), guard(0.45, 1.05), turn=-2, k=1.1)), (2.8, set_(9, (-5, 0), guard(0.4), y=-0.03, k=1.2)), (3.1, set_(6, (-3, 0), guard(0.36, 1.1), y=-0.06, k=1.4)),
            (3.32, set_(-6, (12, 14), shield, y=-0.08, k=1.6, turn=8, ry=0.3)), (3.5, set_(2, (8, 8), shield, y=-0.06, k=1.4, turn=6, ry=0.3)), (3.72, b(8, (4, 0), knob(0.42, -0.2, 1.1), y=0.02, z=-0.07, k=1.0)), (3.92, b(13, (6, -4), knob(0.52), y=0.03, z=-0.07, k=1.0)), (4.0, b(13, (6, -4), knob(0.52), y=0.03, z=-0.08, k=1.1)), (4.18, b(-5, (2, 0), knob(0.4), step="R", z=-0.08, k=1.2)),
            (4.42, set_(4, (0, 0), guard(0.38), k=1.3)), (4.8, set_(8, (0, -8), guard(0.42), k=1.0)), (5.2, b(6, (2, 9), guard(0.32, 0.98), z=-0.05, k=0.7)), (5.6, b(3, (5, 0), k=0.3)), (6.2, b(1, (10, 0), k=0.0))]


def find_knots():
    """Along it with the light, and down on a knee by it. Their hand to one of the cuffs, and into it. It shuts. They are drawn down over the mattress, and brace, and pull, and tear loose; up and away from it, holding the wrist."""
    k = lambda lean, look, R=None, dz=0.0, sh=0.0: _shock(A._kneel(lean, look, R=R or FLAT(), L=KNEEL_LIT(dz)), sh)
    grip = lambda y, z, x=-0.12: ((x, y, z), (0.35, 0.9, -0.15), (0.1, 0.2, 1), (-1, -0.2, 0.2))
    up = P(H(P(body(-4, 0, (6, 0), loc=(0, 0.1, -0.12)), legs("L", 32, 34)), R=((-0.1, 0.3, 1.2), (0.6, 0.4, 0.5), (0.5, 0.2, 0.8), (-1, 0.1, -0.6)), L=LIT(0, -0.12)), {})
    HOLD = ((-0.02, 0.19, 1.2), (0.85, 0.1, 0.4), (0.4, 0.3, 0.8), (-1, 0.1, -0.6))
    b = lambda lean, look, z=-0.05, sh=0.7: _shock(H(P(body(lean, 0, look, loc=(0, 0.14, z)), legs("L", 24, 22, 5)), L=LIT(0.03, -0.16, 0.36), R=HOLD), sh)
    return [(0.0, stand(3, (14, 0), L=LOW)), (0.4, stand(8, (28, 8), z=-0.03, L=LOW)), (0.95, k(22, (18, 4), grip(0.4, 0.55))), (1.3, k(28, (18, 0), grip(0.46, 0.38))), (1.65, k(31, (16, 0), grip(0.5, 0.32))),
            (2.05, k(29, (16, 3), grip(0.48, 0.4))), (2.3, k(29, (16, 0), grip(0.48, 0.4))), (2.45, k(38, (4, 0), grip(0.6, 0.26, -0.06), sh=1.0)), (2.65, k(41, (0, 0), grip(0.64, 0.24, -0.05), sh=1.0)), (2.85, k(30, (8, 4), grip(0.54, 0.34, -0.08), sh=1.1)),
            (3.02, k(40, (0, -4), grip(0.63, 0.25, -0.05), sh=1.1)), (3.25, k(24, (10, 6), grip(0.48, 0.42, -0.1), sh=1.2)), (3.4, k(16, (8, 0), grip(0.3, 0.62), sh=1.2)), (3.68, _shock(up, 1.0)), (4.05, b(-5, (18, 0))), (4.5, b(1, (26, 3))), (5.1, b(3, (28, 6), sh=0.5)), (5.9, b(3, (28, 4), sh=0.4))]


def find_flies():
    """Up to it: a dark door. It is moving. They put a hand out to it, and it comes off the door at them: arms over their face, down and away from it, beating at it. Then nothing; they lower the arm, put the light on what is left, and then on the floor by it."""
    s = lambda lean, look, R=None, y=0.02, k=0.0, L=LIT(0.05, -0.2, 0.3): _shock(stand(lean, look, y=y, z=-0.02, R=R, L=L), k)
    over = lambda x=0.02, y=0.24, z=1.55: ((x, y, z), (0.75, -0.1, 0.6), (0.15, -1, 0.2), (-0.8, 0.5, -0.2))
    duck = lambda lean, turn, look, R, x=0.0, k=1.0, z=-0.16: _shock(H(P(body(lean, turn, look, loc=(x, 0.16, z)), legs("L", 34, 40, 6)), L=((0.2, 0.26, 1.42), (-0.4, 0.5, 0.6), (-0.8, 0.2, 0.4), (1, 0.2, -0.5)), R=R), k)
    b = lambda lean, look, R, k=0.6, z=-0.05: _shock(H(P(body(lean, 0, look, loc=(0, 0.16, z)), legs("L", 24, 22, 5)), L=LIT(0.03, -0.14, 0.34), R=R), k)
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.35, s(3, (2, 0))), (0.8, s(8, (4, 5))), (1.15, s(12, (2, -4), PALM(1.3, 0.34))), (1.55, s(14, (2, 0), PALM(1.32, 0.42))), (1.75, s(13, (2, 0), PALM(1.32, 0.43), k=0.5)),
            (1.92, duck(-8, 0, (-6, 0), over(-0.05, 0.3, 1.5), k=1.4, z=-0.06)), (2.15, duck(16, 16, (28, 14), over(), k=1.2)), (2.4, duck(20, 20, (32, 12), over(), k=1.2)), (2.62, duck(14, 6, (20, -8), ((-0.42, 0.34, 1.5), (0.1, 0.5, 0.8), (0.4, 0.8, -0.3), (-1, 0, -0.3)), k=1.0)),
            (2.8, duck(15, 16, (24, 14), over(), k=1.2)), (3.05, duck(17, -10, (26, -16), over(), k=1.0)), (3.3, duck(14, -12, (20, -14), ((-0.46, 0.3, 1.3), (0.1, 0.6, 0.6), (0.4, 0.8, -0.3), (-1, 0, -0.3)), k=1.0)), (3.55, duck(15, 4, (22, 6), over(), k=0.9)),
            (3.95, b(8, (16, 0), over(-0.02, 0.27, 1.5), z=-0.1)), (4.35, b(3, (18, 0), WARD(0.24, 1.32))), (4.65, b(-1, (6, -4), CHEST, k=0.8)), (5.1, b(5, (30, 8), CHEST)), (5.8, b(7, (32, 9), CHEST, k=0.4))]


def find_soil():
    """Along the earth with the light, to the hole. Down at the edge of it, a hand on a broken board, and the light goes in: they lean over and look. The board gives. They pitch forward, catch themselves, scramble back from it and up."""
    down = lambda lean, look, R, z=0.0, sh=0.0: _shock(A._kneel(lean, look, R=R, L=KNEEL_LIT(z)), sh)
    up = P(H(P(body(-6, 0, (26, 0), loc=(0, 0.16, -0.14)), legs("R", 34, 40)), R=WARD(0.24, 1.0), L=LIT(-0.04, -0.12, 0.36)), {})
    away = lambda y, look, z=0.0, sh=0.5: _shock(H(P(body(-3, 0, look, loc=(0, y, -0.04)), legs("L", 20, 18, 4)), L=LIT(-0.02, -0.12, 0.36), R=CHEST), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.35, stand(6, (26, 8), z=-0.03, L=LOW)), (0.7, stand(8, (28, -6), z=-0.03, L=LOW)), (1.2, down(24, (18, -4), FLAT(0.44, 0.34))), (1.5, down(34, (20, 0), FLAT(0.56, 0.07))),
            (1.9, down(42, (24, 6), FLAT(0.58, 0.05), z=-0.05)), (2.3, down(44, (24, -8), FLAT(0.58, 0.05), z=-0.06)), (2.6, down(44, (24, 0), FLAT(0.58, 0.05), z=-0.06)),
            (2.72, down(54, (10, 0), FLAT(0.62, -0.16), z=-0.1, sh=1.0)), (2.95, down(30, (20, 0), FLAT(0.4, 0.3), z=0.0, sh=1.0)), (3.3, up), (3.7, away(0.34, (24, 0), sh=0.9)), (4.2, away(0.34, (22, -4))), (4.9, away(0.34, (24, 4), sh=0.3)), (5.7, away(0.34, (22, 0), sh=0.2))]



def find_lights():
    """Their own light let fall; a hand out to another, and after it, and a foot. It goes through: down on the other knee, arms flung out. They haul it out, get back from it, and put the light down the hole."""
    s = lambda lean, look, R, y=0.0, z=-0.03, k=0.0, L=LOW: _shock(stand(lean, look, y=y, z=z, R=R, L=L), k)
    out = lambda y, z=1.32, x=-0.07: ((x, y, z), (0.15, 1, 0.15), (0.25, -0.35, 1), (-1, 0.1, -0.6))
    step = P(H(P(body(13, 0, (-4, 0), loc=(0, -0.14, -0.05)), {"thigh_R": ("r", (-38, 3, 0)), "shin_R": ("r", (36, 0, 0)), "foot_R": ("r", (4, 0, 0)), "thigh_L": ("r", (14, -3, 0)), "shin_L": ("r", (10, 0, 0)), "foot_L": ("r", (-16, 0, 0))}), R=out(0.72, 1.36), L=LOW), {})
    down = lambda lean, look, y, z, R, L, k: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), {"thigh_R": ("r", (-24, 5, 0)), "shin_R": ("r", (16, 0, 0)), "foot_R": ("r", (18, 0, 0)), "thigh_L": ("r", (4, -6, 0)), "shin_L": ("r", (88, 0, 0)), "foot_L": ("r", (30, 0, 0))}), R=R, L=L), k)
    fling = ((-0.42, 0.46, 0.92), (-0.3, 0.7, 0.5), (0, -0.4, 1), (-1, -0.2, 0.2)), ((0.48, 0.4, 0.98), (0.4, 1, 0.2), (-1, 0.3, 0.1), (1, -0.1, 0.2))
    nearer = lambda h, y: ((h[0][0], h[0][1] - y, h[0][2]), *h[1:])      # (the hands go back with them)
    haul = P(H(P(body(-4, 0, (20, 0), loc=(0, 0.2, -0.2)), {"thigh_R": ("r", (-62, 4, 0)), "shin_R": ("r", (52, 0, 0)), "foot_R": ("r", (14, 0, 0)), "thigh_L": ("r", (-22, -6, 0)), "shin_L": ("r", (62, 0, 0)), "foot_L": ("r", (-40, 0, 0))}), R=WARD(0.34, 1.0), L=((0.36, 0.34, 1.02), (0.1, 1, 0.0), (-1, 0, 0.1), EL)), {})
    away = lambda y, look, k=0.5, z=-0.04, dz=0.0: _shock(H(P(body(1, 0, look, loc=(0, y, z)), legs("L", 20, 18, 4)), L=nearer(LIT(-0.02, -0.02 + dz, 0.37), y), R=nearer(CHEST, y)), k)
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.35, s(3, (-2, 0), None, k=0.3)), (0.75, s(4, (-5, 0), out(0.34, 1.18))), (1.15, s(7, (-5, 0), out(0.52, 1.3), y=-0.03)), (1.5, s(10, (-5, 0), out(0.6, 1.34), y=-0.06)), (1.72, s(11, (-5, 0), out(0.62, 1.34), y=-0.08)),
            (1.98, step), (2.16, down(24, (-2, 0), -0.24, -0.3, *fling, 0.9)), (2.32, down(34, (-14, 0), -0.25, -0.46, *fling, 1.1)), (2.6, down(26, (-4, 0), -0.22, -0.45, *fling, 1.0)),
            (2.95, _shock(haul, 0.9)), (3.3, away(0.03, (18, 0), 1.0, -0.1)), (3.7, away(0.08, (24, 0), 0.9)), (4.3, away(0.08, (26, 4), 0.7, dz=-0.02)), (5.0, away(0.07, (27, -3), 0.6, dz=-0.02)), (5.7, away(0.08, (26, 0), 0.6))]


def find_roots():
    """Trudging on, head down, the light hanging off. It comes up, on, at what is ahead: they stop short. They look along it, out to its end on their right, leaning to see; and stay as they are."""
    heavy = lambda side, y, lean: P(H(P(body(lean, 3 if side == "L" else -3, (20, 0), loc=(0, y, -0.02)), legs(side, 20, 16, 4)), L=LOW), {})
    s = lambda lean, look, L, y=0.0, z=-0.02, k=0.0, R=None, turn=0: _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    low = lambda dx=0.0, dz=-0.24: ((0.17 + dx, 0.4, 1.44 + dz), (0, 1, -0.45), (-1, 0, 0.1), (1, 0, -0.6))
    near = ((-0.16, 0.24, 1.12), (0.7, 0.25, 0.5), (0.4, 0.2, 0.9), (-1, 0, -0.6))      # the other hand half up
    return [(0.0, heavy("L", -0.03, 12)), (0.35, heavy("L", -0.05, 14)), (0.62, s(9, (10, 0), low(dz=-0.3))), (0.85, s(2, (12, 0), low(), y=-0.05, k=0.5, R=near)), (1.3, s(6, (16, 0), low(), y=-0.01, k=0.35, R=near)),
            (1.9, s(8, (16, -4), low(-0.02), z=-0.02, k=0.3, R=near)), (2.5, s(9, (18, -18), low(-0.1), k=0.3, R=near, turn=-10)), (3.1, s(11, (20, -28), low(-0.2), y=-0.03, k=0.35, R=near, turn=-20)),
            (4.0, s(12, (20, -30), low(-0.2), y=-0.04, k=0.35, R=near, turn=-22)), (4.9, s(11, (20, -30), low(-0.2), y=-0.03, k=0.4, R=near, turn=-22)), (5.6, s(12, (20, -30), low(-0.2), y=-0.04, k=0.35, R=near, turn=-22))]


def find_shoe():
    """Along the tracks with the light; down on a knee, two fingers to the laces. The light goes up from it and across, and their head with it, the hand drawn in. Back to the shoe; up; the light on the same ground again: across it, and they all stand there still. They stand there, ready."""
    k = lambda lean, look, R, dz=0.0, sh=0.0: _shock(A._kneel(lean, look, R=R, L=KNEEL_LIT(dz)), sh)
    drawn = ((-0.04, 0.24, 0.92), *CHEST[1:])
    up = P(H(P(body(4, 0, (6, 0), loc=(0, -0.02, -0.12)), legs("R", 30, 34)), R=WARD(0.24, 1.2), L=LIT(0, -0.1)), {})
    away = lambda look, dx=0.0, z=-0.05, sh=0.7: _shock(H(P(body(-3, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=LIT(dx, -0.06), R=CHEST), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.35, stand(8, (28, 4), z=-0.03, L=LOW)), (0.9, k(24, (18, 4), FLAT(0.42, 0.42))), (1.25, k(58, (0, 4), FLAT(0.5, 0.16), -0.15)), (1.6, k(102, (-34, 6), FLAT(0.47, -0.04), -0.4)),
            (1.95, k(103, (-35, 4), FLAT(0.47, -0.05), -0.4)), (2.25, k(27, (-10, 10), FLAT(0.45, 0.32), 0.05, 0.4)), (2.6, k(21, (-16, 14), drawn, 0.08, 0.9)), (3.05, k(20, (-15, -4), drawn, 0.08, 0.9)), (3.45, k(20, (-14, -20), drawn, 0.08, 0.9)),
            (3.75, k(26, (12, 2), drawn, 0.0, 0.8)), (4.1, _shock(up, 0.9)), (4.45, away((6, -14), -0.06)), (4.8, away((6, -10), -0.05)), (5.2, away((6, 10), 0.05)), (5.8, away((5, 4), 0.02, sh=0.5))]


def find_hair():
    """Side on to the door, which is at their right shoulder (the act turns them): their eyes and their light on the room, over their left, and their right hand out behind it all for the knob. It closes on a handful; and it's back, and so are they, round to the door, with the light on it. They hold the hand off from them, shake it, and wipe it on their leg, and never look away."""
    ASIDE = lambda dx=0.0, dz=0.0: ((0.44 + dx, 0.24, 1.18 + dz), (1, 0.15, -0.2), (-0.15, 1, 0.1), (0.5, -0.9, -0.7))
    s = lambda lean, look, R=None, turn=8, L=ASIDE(), y=0.0, k=0.0: _shock(stand(lean, look, turn=turn, y=y, z=-0.02, R=R, L=L), k)
    b = lambda step, lean, look, R, y=0.0, z=-0.05, k=0.9, L=LIT(0.02, -0.16, 0.4): _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=L, R=R), k)
    grip = lambda x, z, y=0.06: ((x, y, z), (-0.8, 0.55, -0.1), (-0.15, 0.1, 1), (-0.3, -1, -0.3))      # out to their side, palm down over it
    off = lambda x=-0.16, y=0.46, z=1.12: ((x, y, z), (-0.1, 0.9, 0.1), (0.2, 0.2, -1), (-1, -0.3, -0.6))      # held out from them, palm down
    leg = lambda z: ((-0.15, 0.2, z), (0.1, 0.2, -1), (0, -1, 0), (-1, -0.2, 0.2))
    return [(0.0, s(3, (8, 30))), (0.4, s(3, (9, 42), L=ASIDE(0.03))), (0.7, s(3, (8, 46), grip(-0.34, 0.99))), (0.92, s(4, (8, 44), grip(-0.43, 0.95), L=ASIDE(-0.03))), (1.08, s(4, (8, 44), grip(-0.455, 0.885), L=ASIDE(-0.03))), (1.42, s(4, (4, 38), grip(-0.45, 0.885), L=ASIDE(-0.03), k=0.4)),
            (1.6, b("L", -4, (12, -34), grip(-0.34, 1.12, 0.12), k=1.3, L=ASIDE(0.1, 0.06))), (1.82, b("L", -10, (18, -14), off(-0.22, 0.3, 1.26), k=1.4)), (2.1, b("R", -8, (18, -4), off(), k=1.2)), (2.45, b("L", -6, (16, -4), off(), k=1.1)), (2.9, b("L", -3, (14, -4), off(-0.16, 0.47, 1.1), k=0.9)),
            (3.05, b("L", -3, (14, -4), off(-0.16, 0.46, 1.22), k=0.9)), (3.17, b("L", -3, (15, -4), off(-0.16, 0.48, 1.0), k=0.9)), (3.3, b("L", -3, (14, -4), off(-0.16, 0.46, 1.2), k=0.9)), (3.42, b("L", -3, (15, -4), off(-0.16, 0.48, 1.0), k=0.9)),
            (3.8, b("L", -1, (14, -4), leg(0.92), k=0.8)), (4.05, b("L", 0, (14, -4), leg(0.72), k=0.7)), (4.25, b("L", 0, (14, -4), leg(0.9), k=0.7)), (4.5, b("L", 1, (13, -4), leg(0.72), k=0.6)), (5.0, b("L", 3, (12, -4), leg(0.78), k=0.6)), (5.6, b("L", 5, (12, -4), leg(0.78), k=0.5))]


def find_nobody():
    """The light along it, head last. Down on a knee at the hand; their own out over it, slowly. A drop lands on the back of it. They keep still; turn it over, and look at it; and look up, and the light goes up, as slowly. Another comes out of nothing, and falls. Up, and back from it, and never a look away from up there."""
    k = lambda lean, look, R, dz=0.0, sh=0.0, y=0.34: _shock(A._kneel(lean, look, R=R, L=KNEEL_LIT(dz, y)), sh)
    SEE = ((-0.14, 0.38, 0.9), (0.6, 0.55, 0.6), (0.2, 0.9, -0.5), (-1, 0, -0.4))
    HELD = ((-0.2, 0.34, 0.82), (0.6, 0.45, 0.7), (0.3, 0.8, -0.5), (-1, 0, -0.4))
    HIGH = ((0.2, 0.38, 0.86), (0, 0.35, 1), (-1, 0, 0.1), (1, 0, -0.5))
    up = P(H(P(body(-4, 0, (-20, 0), loc=(0, 0.1, -0.13)), legs("R", 32, 36)), R=WARD(0.2, 1.05), L=((0.19, 0.34, 1.34), (0, 0.5, 1), (-1, 0, 0.1), (1, 0, -0.6))), {})
    back = lambda look, z=-0.04, sh=0.7, x=0.0: _shock(H(P(body(-4, 0, look, loc=(x, 0.12, z)), legs("L", 24, 22, 5)), L=((0.19, 0.33, 1.38), (0, 0.5, 1), (-1, 0, 0.1), (1, 0, -0.6)), R=CHEST), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.35, stand(8, (26, 14), z=-0.03, L=LOW)), (0.9, stand(9, (24, -10), z=-0.03, L=LIT(0.0, -0.1))), (1.35, k(22, (18, -6), FLAT(0.36, 0.5))), (1.85, k(50, (2, -6), FLAT(0.42, 0.42), -0.05)), (2.3, k(64, (-8, -6), FLAT(0.34, 0.42), -0.12, y=0.36)),
            (2.42, k(63, (-8, -7), FLAT(0.335, 0.425), -0.12, 0.5, y=0.36)), (2.75, k(62, (-9, -6), FLAT(0.34, 0.425), -0.12, 0.3, y=0.36)), (3.1, k(20, (16, -8), SEE, 0.0, 0.3)), (3.4, k(18, (18, -8), SEE, 0.0, 0.3)),
            (4.0, _shock(A._kneel(0, (-24, -4), R=HELD, L=HIGH), 0.5)), (4.55, _shock(A._kneel(-2, (-30, -2), R=HELD, L=HIGH), 0.5)), (5.0, _shock(A._kneel(-4, (-28, -2), R=HELD, L=HIGH), 0.9)), (5.3, _shock(up, 0.9)), (5.6, back((-20, 0))), (6.0, back((-17, 3), sh=0.5))]


def find_sky():
    """Over the piece of roof with the light. A hand out to what is on the nail; they bend to look. It closes on their fingers: they have it off, and hold the hand to them. Something makes them look up. They don't like it there; and get out from under it, and never take their eyes off it."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, L=LIT(0.06, -0.1, 0.34): _shock(stand(lean, look, y=y, z=z, R=R, L=L), k)
    TAKE = lambda y, z, x=-0.16: ((x, y, z), (0.75, 0.1, 0.65), (0.1, 1, 0.15), (-1, 0.1, -0.5))
    SKY = lambda dx=0.0: ((0.2 + dx, 0.3, 1.46), (-0.1, 0.45, 1), (-1, 0, 0.1), (1, 0, -0.6))
    HELD = ((-0.06, 0.24, 1.2), (0.7, 0.2, 0.6), (0.4, 0.3, 0.8), (-1, 0.1, -0.6))
    b = lambda lean, look, R, z=-0.05, k=0.9, y=0.0, L=LIT(0.0, -0.06, 0.3): _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs("L", 24, 22, 5)), L=L, R=R), k)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.35, s(7, (22, -16))), (0.65, s(8, (20, 6), z=-0.03)), (1.1, s(20, (14, -2), TAKE(0.42, 0.64), y=0.02, z=-0.09)), (1.4, s(29, (10, -2), TAKE(0.42, 0.63), y=0.02, z=-0.1)),
            (1.75, s(30, (10, -3), TAKE(0.42, 0.63), y=0.02, z=-0.1, k=0.3)), (2.05, s(28, (12, -3), TAKE(0.41, 0.65), y=0.01, z=-0.1, k=0.9)), (2.22, b(-5, (18, -4), HELD, k=1.2)), (2.6, b(0, (20, -4), HELD, k=0.8)),
            (2.85, b(-1, (4, 2), HELD, k=0.9)), (3.3, b(-6, (-26, 3), HELD, k=0.7, L=SKY())), (3.9, b(-8, (-31, 7), HELD, k=0.7, L=SKY(0.03))), (4.5, b(-8, (-30, -3), HELD, k=0.9, L=SKY(-0.03))),
            (4.75, _shock(P(H(P(body(-5, 0, (-24, 0), loc=(0, 0.06, -0.05)), legs("R", 26, 24)), R=HELD, L=SKY()), {}), 1.0)), (5.1, b(-5, (-20, 0), HELD, k=0.9, L=SKY())), (6.0, b(-3, (-17, 3), CHEST, k=0.7, L=SKY()))]


def find_bones():
    """They stop, and put the light down to their feet, and look. Up from there: to another; a third; and the rest of it. They stand; and go back a step."""
    s = lambda lean, look, L, sh=0.0, z=-0.02: _shock(stand(lean, look, z=z, R=((-0.25, 0.1, 0.92), (0, 0.25, -1), (1, 0, 0), (-0.6, -1, 0)), L=L), sh)
    b = lambda look, sh=0.9, step="L": _shock(H(P(body(-5, 0, look, loc=(0, 0, -0.05)), legs(step, 24, 22, 5)), L=LIT(0.02, -0.06), R=CHEST), sh)
    DOWN = LIT(0.02, -0.2, 0.32)
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.25, s(4, (16, 0), LOW)), (0.5, s(9, (34, 0), DOWN, z=-0.03)), (1.1, s(10, (35, 0), DOWN, 0.1, z=-0.03)), (1.5, s(7, (24, -5), LIT(0, -0.17, 0.34), 0.2)), (1.85, s(7, (23, -5), LIT(0, -0.17, 0.34), 0.2)),
            (2.2, s(5, (17, 3), LIT(0.01, -0.13, 0.36), 0.3)), (2.5, s(5, (16, 3), LIT(0.01, -0.13, 0.36), 0.3)), (3.0, s(1, (8, 0), LIT(0.02, -0.08), 0.6)), (4.4, s(0, (7, 2), LIT(0.02, -0.07), 0.7)), (4.75, b((6, 0))), (5.1, b((5, 0), step="R")), (6.0, b((5, 0), 0.8, step="R"))]


def find_burn():
    """Behind a chair. A hand on the back of it; they lean over, the light with them, to see who it is. Nobody. They start back, the hand to their chest; the light finds the floor in front of it. They stand there."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, L=LIT(0.02, -0.1, 0.34): _shock(stand(lean, look, y=y, z=z, R=R, L=L), k)
    on = lambda y=0.43, z=1.1, x=-0.13: ((x, y, z), (0.25, 1, -0.3), (0.1, -0.3, -1), (-1, -0.2, 0.2))
    b = lambda lean, look, k=1.0, L=LIT(0.1, -0.2, 0.34), z=-0.06: _shock(H(P(body(lean, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=L, R=CHEST), k)
    IN = ((0.33, 0.5, 1.3), (0, 0.8, -0.6), (-1, 0, 0.1), (1, 0, -0.6))
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.3, s(3, (10, 0))), (0.6, s(6, (14, -3), on(0.34, 1.2))), (0.9, s(10, (16, -4), on(), y=0.02)), (1.2, s(11, (16, -4), on(), y=0.02)),
            (1.6, s(24, (22, -2), on(0.42), y=0.06, L=IN)), (1.9, s(28, (26, -2), on(0.42), y=0.07, L=IN)), (2.45, s(28, (28, -2), on(0.42), y=0.07, L=IN, k=0.3)),
            (2.7, b(-8, (10, 0), 1.3)), (3.1, b(-3, (16, 0), 1.1)), (3.45, b(1, (24, 0), 1.0, L=LIT(0.1, -0.19, 0.36))), (4.2, b(2, (26, 0), 0.9, L=LIT(0.1, -0.19, 0.36))), (4.5, b(-4, (18, 0), 1.2, L=LIT(0.1, -0.19, 0.35))), (6.0, b(-3, (20, 0), 0.9, L=LIT(0.1, -0.19, 0.35)))]


def find_scorch():
    """The light along the wall, to the corner, and back. A hand held near it, for the heat; what they have it over lets go, and comes down at them; they snatch the hand away and get back from it. Then they bend to look into what was behind it, the hand kept to their chest."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, turn=0, L=LIT(0.02, -0.06, 0.32): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda step, lean, look, R=CHEST, y=0.0, z=-0.05, k=0.9: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=LIT(0.02, -0.08, 0.32), R=R), k)
    return [(0.0, stand(3, (10, 0), L=LOW)), (0.3, s(3, (2, 20))), (0.7, s(3, (2, 4))), (1.15, s(3, (2, -24))), (1.55, s(4, (4, -4))), (1.85, s(8, (4, -2), WARD(0.36, 1.26), y=0.02)), (2.1, s(10, (5, -2), WARD(0.44, 1.28), y=0.03)), (2.5, s(11, (5, -2), WARD(0.46, 1.28), y=0.03, k=0.2)),
            (2.68, b("L", -5, (8, 0), WARD(0.24, 1.2), k=1.4)), (2.9, b("L", -9, (12, 0), k=1.4)), (3.3, b("L", -6, (10, 0), k=1.1)), (3.8, b("L", 3, (10, 0), k=0.9)), (4.3, b("L", 10, (8, -2), k=0.7)), (4.7, b("L", 8, (7, 2), k=1.0)), (5.3, b("L", 6, (7, 3), k=0.9)), (6.0, b("L", 7, (7, 1), k=0.8))]


def find_engine():
    """Over the side of the car, a hand on it, the light in under the hood. Nothing there. Their head comes round to what is beside them; they turn to it. Down on a knee, a hand out to the nearest. It slides: the hand back, and they look at it. Up, and away from it."""
    k = lambda lean, look, R, dz=0.0, sh=0.0, y=0.34: _shock(A._kneel(lean, look, R=R, L=KNEEL_LIT(dz, y)), sh)
    SEE = ((-0.1, 0.42, 0.96), (-0.1, 1, 0.2), (0, -0.25, 1), (-1, -0.2, -0.5))      # (their own palm, in the light)
    FENDER = ((-0.22, 0.53, 0.89), (0.1, 1, -0.1), (0.1, 0, -1), (-1, -0.3, 0.2))
    IN = ((0.24, 0.5, 1.26), (0, 0.8, -0.6), (-1, 0, 0.1), (1, 0, -0.6))
    s = lambda lean, look, R=FENDER, y=0.05, z=-0.05, sh=0.0, L=IN, turn=0: _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), sh)
    pivot = P(H(P(body(5, 0, (16, 0), loc=(0, 0, -0.03)), {"thigh_L": ("r", (-26, -10, 0)), "shin_L": ("r", (40, 0, 0)), "foot_L": ("r", (-8, 0, 0)), "thigh_R": ("r", (4, 5, 0)), "shin_R": ("r", (8, 0, 0)), "foot_R": ("r", (-8, 0, 0))}), L=LIT(0, -0.14), R=CHEST), {})
    up = P(H(P(body(0, 0, (8, 0), loc=(0, -0.04, -0.12)), legs("R", 30, 34)), R=WARD(0.26, 1.15), L=LIT(0, -0.12)), {})
    b = lambda lean, look, sh=1.0, z=-0.05: _shock(H(P(body(lean, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=LIT(0.0, -0.1, 0.34), R=CHEST), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.35, s(18, (14, 0), y=0.02)), (0.65, s(27, (16, 4))), (0.95, s(28, (18, -6))), (1.25, s(27, (14, 2))), (1.45, s(24, (4, 0), sh=0.5)), (1.62, s(18, (4, -46), sh=0.8)),
            (1.85, _shock(pivot, 0.5)), (2.1, _shock(stand(6, (22, 0), z=-0.03, L=LIT(0, -0.14), R=CHEST), 0.6)), (2.6, _shock(stand(9, (24, 6), z=-0.04, L=LIT(0, -0.14), R=CHEST), 0.6)),
            (2.95, k(22, (14, 2), FLAT(0.42, 0.46))), (3.25, k(38, (8, 0), FLAT(0.56, 0.1))), (3.42, k(42, (6, 0), FLAT(0.56, 0.02), sh=0.5)), (3.5, k(42, (6, 0), FLAT(0.56, 0.02), sh=0.5)), (3.68, k(24, (4, 0), WARD(0.3, 0.98), sh=1.3)), (3.98, k(18, (22, -4), SEE, sh=0.7)), (4.35, k(18, (24, -4), SEE, sh=0.5)), (4.62, _shock(up, 0.8)), (4.95, b(-5, (12, 0), 1.0)), (5.4, b(-3, (12, 3), 1.0)), (6.0, b(-3, (12, 2), 0.9))]


def find_tread():
    """Up to it with the light down. They see the wheel; down on a knee before it, a hand out to it, and on to the top of it: it stops. They listen. The road goes: the hand back, up, and back from it; the light up, and away along the line."""
    k = lambda lean, look, R, dz=0.0, sh=0.0, y=0.34: _shock(A._kneel(lean, look, R=R, L=KNEEL_LIT(dz, y)), sh)
    top = lambda y, z: ((-0.16, y - 0.1, z - 0.045), (1, 0, 0), (0, 1, -0.3), (-1, -0.2, -0.3))      # (palm down on the top of it)
    up = P(H(P(body(0, 0, (18, 0), loc=(0, -0.04, -0.12)), legs("R", 30, 34)), R=WARD(0.26, 1.15), L=LIT(0, -0.12)), {})
    b = lambda lean, look, sh=1.0, z=-0.05, dx=0.0, dz=-0.1: _shock(H(P(body(lean, 0, look, loc=(0, 0, z)), legs("L", 24, 22, 5)), L=LIT(dx, dz, 0.36), R=CHEST), sh)
    return [(0.0, stand(3, (12, 0), L=LOW)), (0.4, stand(7, (26, -4), z=-0.03, L=LOW)), (0.75, _shock(stand(6, (24, -4), z=-0.03, L=LOW), 0.4)), (1.3, k(14, (16, -2), top(0.34, 0.82))), (1.65, k(18, (14, -2), top(0.42, 0.72))), (2.0, k(23, (12, -3), top(0.5, 0.66))), (2.2, k(25, (12, -3), top(0.53, 0.6))),
            (2.4, k(25, (11, -3), top(0.53, 0.59))), (2.75, k(24, (2, 8), top(0.53, 0.59), sh=0.3)), (3.02, k(24, (0, 10), top(0.53, 0.59), sh=0.3)), (3.2, k(24, (20, -4), top(0.5, 0.66), sh=0.9)), (3.42, k(14, (24, -4), WARD(0.3, 0.98), sh=1.2)), (3.8, _shock(up, 1.0)),
            (4.2, b(-6, (22, 0), 1.1)), (4.6, b(-4, (14, 0), 1.0)), (5.0, b(-1, (4, 0), 0.9, dz=-0.06)), (5.5, b(0, (0, 2), 0.8, dz=-0.03)), (6.0, b(0, (0, 0), 0.8, dz=-0.03))]


def find_hooves():
    """Up along the prints with the light on them, to the wall. It goes along the foot of the wall, to one side and the other, and they lean after it; over their shoulder, the way they came. Then up the wall: their head goes back after it; a start, a step away, the free hand up before them; and they stand under it, looking at the top."""
    s = lambda lean, look, y=0.0, z=-0.03, k=0.3, turn=0, R=None, L=LIT(0.0, -0.3, 0.38): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda step, lean, look, y=0.0, z=-0.05, k=1.0, R=WARD(0.26, 1.2), L=LIT(0.0, -0.06, 0.4): _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=L, R=R), k)
    UPLIT = lambda dz=0.0: ((0.2, 0.36, 1.44 + dz), (0, 0.6, 0.8), (-1, 0, 0.1), (1, 0, -0.6))
    return [(0.0, stand(4, (20, 0), L=LOW)), (0.45, s(6, (24, 6))), (0.85, s(8, (26, 10), y=0.02)), (1.35, s(8, (20, 38), turn=10, L=LIT(0.06, -0.3, 0.36))), (1.55, s(8, (20, 40), turn=10, L=LIT(0.06, -0.3, 0.36))), (2.05, s(8, (20, -30), turn=-10, L=LIT(-0.08, -0.3, 0.38))), (2.25, s(8, (20, -32), turn=-10, L=LIT(-0.08, -0.3, 0.38))),
            (2.8, s(5, (30, 12), k=0.5)), (3.2, s(6, (28, 10), k=0.6)), (3.5, s(6, (18, 10), k=0.6)), (3.85, s(2, (0, 10), k=0.8, L=LIT(0.0, -0.1, 0.38))), (4.1, b("L", -5, (-10, 8), k=1.4)), (4.5, b("L", -6, (-20, 8), k=1.2, L=UPLIT())), (5.0, b("L", -7, (-30, 8), k=1.1, L=UPLIT(0.04))), (5.5, b("L", -7, (-32, 7), L=UPLIT(0.05))), (6.0, b("L", -7, (-32, 7), L=UPLIT(0.05)))]


def find_wards():
    """To the door, the light on what lies there, and up it. A hand out to the charm, to still it; it lifts, and the hand is back at their chest, and they are leaning away from it. A look along it, over their shoulder; and round, the light low and wide over the dark, one way and the other. The knock: a start, and round to the door again."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, turn=0, L=LIT(0.06, -0.1, 0.28): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda step, lean, look, R=CHEST, y=0.0, z=-0.05, k=0.9, L=LIT(0, -0.1, 0.36): _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=L, R=R), k)
    out = lambda y, z=1.38: ((-0.06, y, z), (0.1, 1, 0.25), (0.5, 0.2, -0.8), (-0.7, -0.4, -0.7))
    return [(0.0, stand(4, (18, 0), L=LOW)), (0.4, s(8, (28, 0), L=LOW)), (0.8, s(4, (8, 6))), (1.15, s(3, (2, -3), out(0.34, 1.28))), (1.5, s(7, (2, 0), out(0.5), y=0.02)), (1.75, s(8, (1, 0), out(0.55, 1.4), y=0.03)), (1.95, s(6, (-2, 0), out(0.46, 1.4), k=0.9)),
            (2.15, b("L", -12, (-4, 2), k=1.5)), (2.5, b("L", -10, (-4, 4), k=1.3)), (2.85, b("L", -6, (0, -28), k=1.1)), (3.1, b("L", -3, (4, -36), k=1.1)), (3.5, b("R", 4, (8, -8), y=0.02, k=1.1)), (3.9, b("R", 5, (8, 16), y=0.02, k=1.0)), (4.4, b("R", 5, (8, -18), y=0.02, k=1.0)),
            (4.8, b("R", 4, (7, 0), y=0.02, k=1.0)), (4.95, b("R", -4, (0, 0), k=1.7)), (5.2, b("L", -6, (0, 24), k=1.5)), (5.5, b("L", -5, (0, 0), k=1.3)), (6.0, b("L", -3, (0, 0), k=1.1))]


def find_posters():
    """Along to the last of them. Their hand to the edge of the sheet that hangs, out with it and up, and flat against the wall. They look at it; and nearer. The hand away as if it burned. Round, with their back to it: the light one way down the street, and the other."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, turn=0, L=LIT(0.06, -0.06, 0.3): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda step, lean, look, R=CHEST, y=0.0, z=-0.05, k=0.9, dx=0.0: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs(step, 24, 22, 5)), L=LIT(dx, -0.08, 0.36), R=R), k)
    edge = lambda y, z: ((-0.34, y, z), (1, 0.05, 0), (0, 0.85, 0.5), (-1, -0.2, -0.5))
    flat = lambda z=1.77, y=0.5: ((-0.31, y, z), (1, 0.05, 0), (-0.35, 0.3, 1), (-0.5, -0.2, -1))
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.4, s(3, (4, 8))), (0.85, s(4, (6, -10))), (1.1, s(6, (10, -14), ((-0.2, 0.38, 1.2), (1, 0.05, 0), (0, 0.9, 0.3), (-1, -0.2, -0.5)))), (1.4, s(8, (12, -14), edge(0.5, 1.3), y=0.02)), (1.6, s(8, (12, -14), edge(0.48, 1.31), y=0.02)),
            (1.95, s(5, (4, -14), edge(0.34, 1.52))), (2.3, s(5, (-4, -14), edge(0.42, 1.69))), (2.5, s(6, (-2, -14), flat(), y=0.02)), (2.8, s(7, (0, -14), flat(), y=0.03, k=0.3)), (3.3, s(11, (-3, -13), flat(), y=0.05, k=0.5)), (3.62, s(12, (-3, -13), flat(), y=0.05, k=0.8)),
            (3.85, b("L", -8, (0, -12), WARD(0.24, 1.3), k=1.4)), (4.15, b("L", -6, (2, -10), k=1.3)), (4.4, b("L", -2, (0, 24), k=1.2)), (4.75, b("R", 2, (0, 10), y=0.02, k=1.1)), (5.15, b("R", 4, (-2, 24), y=0.02, dx=0.05)), (5.55, b("R", 4, (-2, -22), y=0.02, dx=-0.06)), (6.0, b("R", 3, (0, -8), y=0.01, dx=-0.02))]


def find_mirrors():
    """The light along the backs of them. They take the oval one by its edge and turn it round; look into it; and let go. It goes back by itself."""
    s = lambda lean, look, R=None, y=0.0, z=-0.02, k=0.0, turn=0, L=LIT(0.02, -0.06, 0.32): _shock(stand(lean, look, turn=turn, y=y, z=z, R=R, L=L), k)
    b = lambda lean, look, R, y=0.0, z=-0.05, k=0.9: _shock(H(P(body(lean, 0, look, loc=(0, y, z)), legs("L", 24, 22, 5)), L=LIT(0.0, -0.06, 0.3), R=R), k)
    edge = lambda x, y, z=1.55: ((x, y, z), (0.15, 1, 0.25), (0.2, -0.2, 1), (-1, 0.1, -0.6))
    return [(0.0, stand(3, (8, 0), L=LOW)), (0.35, s(1, (-8, 22))), (0.65, s(2, (-8, -20))), (0.95, s(9, (-2, 2), edge(-0.24, 0.62), y=0.03)), (1.2, s(11, (-2, 4), edge(-0.24, 0.62), y=0.04)),
            (1.5, s(6, (-2, 3), edge(-0.17, 0.44), y=0.0)), (1.75, s(2, (-2, 0), edge(-0.02, 0.36), y=-0.03)), (2.05, s(4, (-2, -3), edge(0.14, 0.46), y=-0.02)), (2.3, s(5, (-2, -2), edge(0.05, 0.36, 1.36), y=-0.01)),
            (2.75, s(11, (-3, 0), WARD(0.36, 1.32), y=0.03)), (3.25, s(14, (-4, 6), WARD(0.4, 1.4), y=0.05)), (3.55, s(14, (-4, 7), WARD(0.4, 1.42), y=0.05)),
            (3.78, b(-7, (-4, 2), CHEST, 0.0, k=1.2)), (4.2, b(-4, (-4, 4), CHEST, k=1.0)), (4.7, b(-4, (-3, 4), CHEST, k=0.9)), (5.0, b(-7, (-2, 0), CHEST, k=1.1)), (5.7, b(-3, (-4, 0), WARD(0.2, 1.2), k=0.7))]


# see: they feel it; look: their head comes round; turn..face: the body; light: it's on the glass; gone: there's nothing in it.
CLIPS = {
    "Find_Eyes": (5.3, {"see": 0.4, "look": 0.95, "turn": 1.32, "face": 1.72, "light": 1.8, "back": 2.75, "gone": 3.5, "short": 3.0}, find_eyes),
    "Find_Paws": (5.6, {"see": 0.3, "kneel": 1.3, "press": 2.5, "water": 2.75, "up": 3.35, "search": 4.1, "short": 3.1}, find_paws),
    "Find_Claws": (5.5, {"touch": 1.2, "pull1": 2.15, "snatch": 2.52, "pull2": 2.95, "pull3": 3.75, "drop": 4.35, "short": 3.1}, find_claws),
    "Find_Glass_Out": (5.5, {"turn": 0.35, "face": 0.8, "look": 1.2, "stir": 2.2, "past": 2.7, "round": 2.9, "faced": 3.45, "gone": 4.7, "short": 3.1}, find_glass_out),
    "Find_Glass_In": (5.4, {"turn": 0.35, "face": 0.8, "look": 1.2, "stir": 2.15, "past": 2.9, "gone": 3.95, "short": 3.1}, find_glass_in),
    "Find_Drag": (5.6, {"see": 0.2, "kneel": 0.95, "touch": 1.65, "rise": 1.8, "over": 2.5, "up": 2.95, "search": 3.85, "short": 3.35}, find_drag),
    "Find_Shrine": (6.1, {"see": 0.2, "dart1": 0.6, "dart2": 1.05, "dart3": 1.5, "dart4": 1.95, "shrine": 2.42, "down": 3.35, "zoom": 3.1, "food": 4.2, "draw": 4.5, "short": 3.4}, find_shrine),
    "Find_Hollow": (5.9, {"see": 0.3, "touch": 1.0, "press": 1.25, "grab": 1.72, "drawn": 2.5, "lit": 3.15, "away": 3.92, "fall": 4.15, "flat": 5.5, "short": 3.35}, find_hollow),
    "Find_Frost": (6.0, {"see": 0.3, "reach": 1.1, "touch": 2.8, "pull": 3.02, "spread": 4.3, "high": 4.2, "over": 5.3, "short": 3.4}, find_frost),
    "Find_Shadow": (7.0, {"light": 0.45, "arm": 1.05, "pan": 1.5, "head": 2.95, "out": 3.22, "on": 3.6, "drop": 4.02, "floor": 4.42, "look": 4.6, "leave": 5.7, "short": 3.5}, find_shadow),
    "Find_Barricade": (6.3, {"shove": 0.78, "heave": 1.4, "go": 2.0, "thud": 2.42, "turn": 2.75, "grip": 3.6, "pull": 3.85, "let": 4.3, "back": 4.5, "wide": 4.9, "seen": 4.75, "look": 5.5, "short": 3.5}, find_barricade),
    "Find_Repeat": (6.2, {"grip": 0.3, "pull": 0.48, "let": 0.9, "see": 1.2, "ready": 1.65, "first": 2.3, "second": 2.65, "third": 3.0, "slam": 3.08, "shut": 3.26, "grab": 3.92, "yank": 4.0, "wide": 4.38, "ease": 5.2, "short": 3.3}, find_repeat),
    "Find_Knots": (5.9, {"see": 0.3, "kneel": 0.95, "take": 1.6, "shut": 2.35, "free": 3.3, "up": 3.7, "look": 4.4, "short": 3.4}, find_knots),
    "Find_Flies": (5.8, {"see": 0.2, "reach": 1.15, "rise": 1.75, "over": 1.95, "thin": 3.6, "look": 4.5, "short": 3.4}, find_flies),
    "Find_Soil": (5.7, {"see": 0.15, "kneel": 1.2, "touch": 1.5, "look": 1.8, "gives": 2.62, "back": 2.85, "up": 3.3, "still": 4.0, "short": 3.35}, find_soil),
    "Find_Lights": (5.7, {"see": 0.25, "reach": 0.7, "draw": 1.35, "step": 1.8, "in": 2.1, "out": 2.2, "up": 2.85, "look": 3.6, "short": 3.35}, find_lights),
    "Find_Roots": (5.6, {"on": 0.72, "see": 0.85, "creep1": 1.1, "along": 1.9, "creep2": 2.7, "tip": 3.1, "creep3": 4.2, "short": 3.3}, find_roots),
    "Find_Hair": (5.6, {"turn": 1.42, "face": 1.95, "see": 0.4, "reach": 0.7, "take": 1.1, "pull": 1.42, "round": 1.72, "lit": 2.1, "shake": 2.95, "wipe": 3.8, "short": 3.4}, find_hair),
    "Find_Changed": (5.8, {"see": 0.3, "kneel": 1.2, "touch": 1.95, "warm": 2.8, "on": 3.3, "up": 3.8, "last": 4.5, "short": 3.3}, find_changed),
    "Find_Shoe": (5.8, {"see": 0.2, "kneel": 1.0, "touch": 1.55, "raise": 2.05, "others": 2.45, "back": 3.5, "up": 3.85, "again": 4.25, "bare": 5.3, "short": 3.4}, find_shoe),
    "Find_Nobody": (6.0, {"see": 0.15, "one": 0.35, "head": 1.0, "kneel": 1.35, "over": 2.3, "hit": 2.4, "look": 3.05, "up": 3.45, "air": 4.0, "next": 3.72, "go": 5.0, "short": 3.5}, find_nobody),
    "Find_Sky": (6.0, {"see": 0.15, "touch": 1.15, "curl": 1.5, "snatch": 2.08, "up": 2.75, "over": 3.5, "go": 4.6, "short": 3.5}, find_sky),
    "Find_Bones": (6.0, {"see": 0.2, "feet": 0.5, "second": 1.15, "third": 1.85, "heap": 2.5, "rock": 4.1, "back": 4.5, "short": 3.5}, find_bones),
    "Find_Scorch": (6.0, {"see": 0.25, "corner": 1.15, "reach": 1.65, "touch": 2.1, "peel": 2.3, "off": 2.58, "open": 3.0, "look": 3.45, "glow": 4.5, "short": 3.5}, find_scorch),
    "Find_Tread": (6.0, {"see": 0.65, "kneel": 1.3, "touch": 2.2, "still": 2.42, "crack": 3.05, "snatch": 3.25, "up": 3.7, "back": 4.2, "ahead": 4.75, "short": 3.5}, find_tread),
    "Find_Wards": (6.0, {"reach": 1.3, "lift": 1.75, "snatch": 1.95, "behind": 2.95, "round": 3.5, "knock": 4.8, "start": 4.95, "face": 5.4, "short": 3.5}, find_wards),
    "Find_Hooves": (6.0, {"wall": 0.85, "left": 1.4, "right": 2.1, "behind": 2.75, "climb": 3.5, "start": 3.95, "top": 5.1, "crumb": 5.2, "short": 3.4}, find_hooves),
    "Find_Engine": (6.0, {"look": 1.42, "turn": 1.6, "face": 2.05, "rows": 2.1, "kneel": 2.85, "slip": 3.48, "wet": 3.95, "up": 4.45, "block": 5.0, "short": 3.5}, find_engine),
    "Find_Posters": (6.0, {"turn": 0.3, "face": 0.85, "see": 0.95, "take": 1.5, "flat": 2.5, "know": 2.8, "snatch": 3.7, "fall": 3.8, "down": 4.5, "behind": 4.3, "round": 4.8, "short": 3.5}, find_posters),
    "Find_Burn": (6.0, {"see": 0.2, "touch": 0.9, "lean": 1.2, "over": 1.75, "cut": 1.72, "back": 2.5, "feet": 3.3, "flare": 4.2, "short": 3.5}, find_burn),
    "Find_Mirrors": (5.7, {"see": 0.2, "touch": 1.0, "turn": 1.25, "faced": 2.2, "lit": 2.6, "off": 3.65, "back": 3.8, "shut": 4.85, "short": 3.35}, find_mirrors),
    "Find_Clocks": (5.9, {"look": 0.35, "touch": 1.15, "try": 1.75, "watch": 2.75, "ear": 3.65, "strike": 4.2, "round": 4.95, "short": 3.1}, find_clocks),
}
CLIPS = {n: (secs, ev, A._level(fn)) for n, (secs, ev, fn) in CLIPS.items()}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_event_anims_9.py")
    ap.add_argument("--glb", default=GLB)
    S.CLIPS = CLIPS
    S.build(None, ap.parse_args(argv).glb)
