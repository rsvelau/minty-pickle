"""Midnight Shift: the hand-prop kit (Blender 5.3). docs/SKILL_ANIMATIONS.md D4.

Low-poly shapes by family, one object each, named as src/render/handProps.js names them, all in one file:
public/models/props/hand-kit.glb. The game clones a family by name onto a hand socket while a skill plays, tinted
per card. The hand-prop axes (as make_hand_props.py): the origin where the palm closes, the working end (the barrel,
the blade, the bat's barrel, the beam) along Blender +Z, which is the socket's own Y in the game; a flat thing's
back (a gun's top, a blade's spine) towards the back of the right hand, Blender (-0.707, -0.707, 0).

Families: Phase 1 revolver, flashlight (from make_hand_props.py), bat, knife, medkit (a bandage roll); Phase 2
club (a crowbar), blade (a machete), axe, sledge, long_gun, crossbow, spear, pistol (a flare gun), bottle, brick,
jar, chain, can (a spray can), extinguisher, sprayer (a nozzle wand), cutters (bolt cutters), slingshot, torch; Phase 3
crucifix, book (open), beads, bell, bowl (a singing bowl), lantern (hangs below the hand), candle, bag (a pouch, hangs),
shaker, relic, cards, charm, mirror, watch, wand, staff (a cane), aspergillum, megaphone, boombox, shield (left hand),
hand_of_glory; Phase 5 shovel, skillet. Glowing parts (the torch's flame, lantern, candle, the Hand of Glory's wicks) use the lens material.

  blender --background --factory-startup --python make_hand_kit.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_hand_props as H  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "hand-kit.glb")
C = K.palette(wood="#c99a62", wood_dk="#9a7040", tape="#26262a", knob="#7a5530", steel="#c8ccd2", steel_dk="#8a8f96",
              edge="#e8ecf0", handle="#3a2418", rivet="#b0a080", white="#ece8de", white_dk="#c8c2b4", red="#b02a2a",
              iron="#4a4d52", iron_dk="#2e3034", gun="#26282c", stock="#6a4426", glass="#5f8f5a", glass_dk="#3f6a3c",
              cork="#a07a50", brick="#9a4a32", brick_dk="#7a3624", jar="#b8cdd0", lid="#b0a070", orange="#e0661c",
              orange_dk="#a8460e", rubber="#1c1c1e", cloth="#6a5a40", flame="#ffb040", haft="#b08850",
              silver="#d8dce2", silver_dk="#9aa0a8", brass="#c8a048", brass_dk="#8a6a28", page="#ece2c8",
              leather="#5a2e1c", bead="#3a2a22", wax="#efe6cc", skin="#b89a78", plastic="#2a2c30", glass_lt="#b8c8d0",
              cloth_dk="#4a3c2a", gold="#d8b040")
LIMIT = 600            # triangles per family
TURN = Matrix.Rotation(math.radians(-135), 4, "Z")   # top/spine (+X) to the back of the right hand
TURN_L = Matrix.Rotation(math.radians(135), 4, "Z")  # the same for the left hand (its mirror image)


def bat():
    """A wooden baseball bat, 0.84 m: knob, taped handle, the barrel swelling to 66 mm."""
    M = H.PropMesh()
    rings = [(-0.105, 0.0), (-0.105, 0.024), (-0.092, 0.024), (-0.088, 0.014), (0.12, 0.015),   # (the knob just past the lower hand) (0.3, 0.022),
             (0.48, 0.031), (0.66, 0.033), (0.71, 0.03), (0.72, 0.0)]

    def col(k):
        z = rings[k][0]
        if k <= 2:
            return C["knob"]
        return C["tape"] if z < 0.1 else C["wood"] if k < len(rings) - 3 else C["wood_dk"]
    M.tube(rings, 10, col)
    return M, None


def knife():
    """A short blade (the letter opener, a kitchen knife, a dagger): a dark handle, a guard, a pointed steel blade."""
    M = H.PropMesh()
    # Handle: an eight-sided grip from the pommel (-0.06) to the guard (0.045).
    M.tube([(-0.065, 0.0), (-0.065, 0.011), (-0.055, 0.013), (0.04, 0.012), (0.045, 0.0)], 8,
           lambda k: C["rivet"] if k == 0 else C["handle"])
    # Guard: a flat bar across the blade's width (x), thin in y.
    M.box((-0.024, -0.006, 0.04), (0.024, 0.006, 0.052), C["steel_dk"])
    # Blade: flat (3 mm), 24 mm wide at the guard, its spine at +x, tapering to the point at z 0.21.
    t = 0.0015
    spine, edge = 0.008, -0.016
    pts = [(spine, 0.052), (edge, 0.052), (edge * 0.6, 0.17), (spine * 0.2, 0.215), (spine, 0.17)]
    for y, col in ((t, C["steel"]), (-t, C["edge"])):
        q = [(x, y, z) for x, z in pts]
        M.face(q if y > 0 else q[::-1], col)
    for i in range(len(pts)):           # the rim between the two faces
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % len(pts)]
        M.face([(x0, -t, z0), (x1, -t, z1), (x1, t, z1), (x0, t, z0)], C["steel_dk"])
    return M, TURN


def medkit():
    """A bandage roll in the hand (the Medical Kit, the Stretcher's straps): white, a loose tail, a red-cross band."""
    M = H.PropMesh()
    M.tube([(-0.045, 0.0), (-0.045, 0.034), (0.045, 0.034), (0.045, 0.0)], 10,
           lambda k: C["white_dk"] if k != 1 else C["white"])
    M.tube([(-0.01, 0.0352), (0.01, 0.0352)], 10, lambda k: C["red"])
    # The loose end: a strip hanging off the roll.
    M.box((0.03, -0.018, -0.035), (0.034, 0.018, -0.12), C["white"])
    return M, None


def _blade(M, z0, z1, w, t=0.0015, spine_x=0.01, tip=0.06, col=None):
    """A flat blade from z0 to z1 in the x-z plane, its spine at +x, the edge at -x, a point at z1."""
    edge = spine_x - w
    pts = [(spine_x, z0), (edge, z0), (edge * 0.8, z1 - tip), (spine_x * 0.3, z1), (spine_x, z1 - tip * 0.5)]
    for y in (t, -t):
        q = [(x, y, z) for x, z in pts]
        M.face(q if y > 0 else q[::-1], col or (C["steel"] if y > 0 else C["edge"]))
    for i in range(len(pts)):
        (x0, z0_), (x1, z1_) = pts[i], pts[(i + 1) % len(pts)]
        M.face([(x0, -t, z0_), (x1, -t, z1_), (x1, t, z1_), (x0, t, z0_)], C["steel_dk"])


def _haft(M, z0, z1, r, col, sides=6):
    M.tube([(z0, 0.0), (z0, r), (z1, r), (z1, 0.0)], sides, lambda k: col)


def club():
    """A crowbar (the crowbar, pipe wrench, nail board, door knocker: tinted per card): a hex bar, a hooked claw."""
    M = H.PropMesh()
    _haft(M, -0.1, 0.42, 0.012, C["iron"])
    M.hexa([(-0.012, -0.012, 0.42), (0.012, -0.012, 0.42), (0.012, 0.012, 0.42), (-0.012, 0.012, 0.42),
            (0.03, -0.012, 0.5), (0.054, -0.012, 0.49), (0.054, 0.012, 0.49), (0.03, 0.012, 0.5)], C["iron"])
    M.box((0.04, -0.012, 0.44), (0.07, 0.012, 0.49), C["iron_dk"])
    M.box((-0.018, -0.016, -0.1), (0.018, 0.016, 0.06), C["tape"])          # the grip wrap
    return M, TURN


def blade():
    """A machete (the machete, the Witch Hunter's sword, the sabre: tinted): a wooden grip, a long broad blade."""
    M = H.PropMesh()
    M.tube([(-0.07, 0.0), (-0.07, 0.014), (0.06, 0.013), (0.065, 0.0)], 8, lambda k: C["handle"])
    M.box((-0.03, -0.007, 0.058), (0.026, 0.007, 0.07), C["steel_dk"])
    _blade(M, 0.07, 0.52, 0.045, spine_x=0.014, tip=0.09)
    return M, TURN


def axe():
    """A fireman's axe (and the ice axe): a wooden haft 0.75 m, the head at the far end, the edge at -x."""
    M = H.PropMesh()
    _haft(M, -0.125, 0.6, 0.016, C["haft"])          # (just past the lower hand: a longer butt hits the forearm)
    M.box((-0.02, -0.018, 0.5), (0.03, 0.018, 0.6), C["red"])               # the eye
    M.hexa([(-0.02, -0.012, 0.5), (-0.02, 0.012, 0.5), (-0.02, 0.012, 0.6), (-0.02, -0.012, 0.6),
            (-0.13, -0.002, 0.46), (-0.13, 0.002, 0.46), (-0.13, 0.002, 0.64), (-0.13, -0.002, 0.64)], C["steel"])
    M.hexa([(0.03, -0.012, 0.52), (0.03, 0.012, 0.52), (0.03, 0.012, 0.58), (0.03, -0.012, 0.58),
            (0.1, -0.004, 0.545), (0.1, 0.004, 0.545), (0.1, 0.004, 0.555), (0.1, -0.004, 0.555)], C["red"])  # the pick
    return M, TURN


def sledge():
    """A sledgehammer (the maul, the railroad hammer): a long haft, a heavy block head across it."""
    M = H.PropMesh()
    _haft(M, -0.125, 0.62, 0.017, C["haft"])
    M.box((-0.09, -0.04, 0.56), (0.09, 0.04, 0.65), C["iron"])
    M.box((-0.1, -0.045, 0.555), (-0.088, 0.045, 0.655), C["iron_dk"])
    M.box((0.088, -0.045, 0.555), (0.1, 0.045, 0.655), C["iron_dk"])
    return M, TURN


def long_gun():
    """A shotgun or rifle (tinted): the hand on the wrist of the stock, the barrel forward to 0.68 m, the stock back to
    the shoulder (-0.32), dropping; the top (+x) up the gun."""
    M = H.PropMesh()
    bx = 0.045                                  # the bore above the wrist
    M.tube([(0.02, 0.011), (0.68, 0.011)], 8, lambda k: C["gun"], axis_xy=(bx, 0), phase=math.pi / 8, cap1=C["rubber"])
    M.box((bx - 0.03, -0.016, 0.02), (bx + 0.012, 0.016, 0.16), C["gun"])                 # the receiver
    M.box((bx - 0.045, -0.018, 0.2), (bx - 0.012, 0.018, 0.44), C["stock"])               # the fore-end
    M.hexa([(-0.02, -0.014, 0.04), (bx, -0.014, 0.04), (bx, 0.014, 0.04), (-0.02, 0.014, 0.04),
            (-0.025, -0.017, -0.32), (bx - 0.035, -0.017, -0.32), (bx - 0.035, 0.017, -0.32), (-0.025, 0.017, -0.32)],
           C["stock"])                                                                    # the stock
    M.box((-0.03, -0.018, -0.34), (bx - 0.03, 0.018, -0.32), C["rubber"])                 # the butt pad
    M.box((-0.035, -0.004, 0.02), (-0.012, 0.004, 0.08), C["gun"])                        # the trigger guard
    return M, TURN


def crossbow():
    """A crossbow: a stock like a short gun's, a bow across the front (limbs along y), the string back."""
    M = H.PropMesh()
    M.box((0.0, -0.014, -0.25), (0.04, 0.014, 0.42), C["stock"])
    M.box((0.035, -0.006, 0.0), (0.05, 0.006, 0.42), C["iron"])                           # the rail
    for s in (-1, 1):
        M.hexa([(0.03, 0.0, 0.4), (0.05, 0.0, 0.4), (0.05, 0.0, 0.43), (0.03, 0.0, 0.43),
                (0.03, s * 0.28, 0.33), (0.045, s * 0.28, 0.33), (0.045, s * 0.28, 0.35), (0.03, s * 0.28, 0.35)],
               C["iron_dk"])
        M.box((0.042, min(0, s * 0.28), 0.15), (0.044, max(0, s * 0.28), 0.152), C["white_dk"])   # the string
    M.box((-0.03, -0.004, 0.0), (0.0, 0.004, 0.05), C["iron"])
    return M, TURN


def spear():
    """A spear (the improvised spear): the rear hand at the origin, the shaft to 1.3 m; only a hand's width behind
    it (a longer butt runs into the hip at the lunge)."""
    M = H.PropMesh()
    _haft(M, -0.1, 1.3, 0.014, C["haft"])
    M.box((-0.016, -0.016, 1.18), (0.016, 0.016, 1.3), C["cloth"])                        # the lashing
    _blade(M, 1.28, 1.48, 0.04, t=0.003, spine_x=0.02, tip=0.1)
    return M, TURN


def pistol():
    """A flare gun (the nail gun, the spear gun: tinted): a fat orange barrel over a stubby grip."""
    M = H.PropMesh()
    bx = 0.07
    M.tube([(-0.02, 0.0), (-0.02, 0.019), (0.16, 0.019), (0.16, 0.0)], 10, lambda k: C["orange"], axis_xy=(bx, 0))
    M.tube([(0.159, 0.0), (0.159, 0.013), (0.161, 0.013)], 10, lambda k: C["rubber"], axis_xy=(bx, 0))
    M.hexa([(bx - 0.02, -0.015, 0.03), (bx - 0.02, 0.015, 0.03), (bx - 0.02, 0.015, -0.02), (bx - 0.02, -0.015, -0.02),
            (-0.05, -0.016, -0.03), (-0.05, 0.016, -0.03), (-0.045, 0.016, -0.07), (-0.045, -0.016, -0.07)], C["orange_dk"])
    M.box((bx - 0.04, -0.004, 0.0), (bx - 0.02, 0.004, 0.04), C["rubber"])
    return M, TURN


def bottle():
    """A bottle (the Molotov, the holy-water flask: tinted), held round the body: the neck along +z."""
    M = H.PropMesh()
    M.tube([(-0.09, 0.0), (-0.09, 0.034), (0.07, 0.034), (0.1, 0.014), (0.16, 0.013), (0.16, 0.0)], 10,
           lambda k: C["glass_dk"] if k in (0, 4) else C["glass"])
    M.box((-0.006, -0.006, 0.16), (0.006, 0.006, 0.21), C["cloth"])                       # the rag / cork
    return M, None


def brick():
    """A brick (the salt lick: tinted), gripped across its width."""
    M = H.PropMesh()
    M.box((-0.035, -0.05, -0.1), (0.035, 0.05, 0.1), C["brick"])
    M.box((-0.036, -0.051, -0.02), (0.036, 0.051, 0.02), C["brick_dk"])
    return M, None


def jar():
    """A mason jar (salt, the specimen jar: tinted): glass, a metal lid at +z."""
    M = H.PropMesh()
    M.tube([(-0.06, 0.0), (-0.06, 0.04), (0.05, 0.04), (0.06, 0.032), (0.06, 0.0)], 10, lambda k: C["jar"])
    M.tube([(0.06, 0.0), (0.06, 0.034), (0.08, 0.034), (0.08, 0.0)], 10, lambda k: C["lid"])
    return M, None


def chain():
    """A chain (the iron chain, the silver chain, the garrotte wire: tinted): links along +z, 0.28 m, toward the other
    hand."""
    M = H.PropMesh()
    for i in range(5):                          # 0.28 m: the hands' span when pulled taut (longer runs into the arm)
        z = -0.02 + i * 0.052
        if i % 2:
            M.box((-0.004, -0.014, z), (0.004, 0.014, z + 0.06), C["iron"])
        else:
            M.box((-0.014, -0.004, z), (0.014, 0.004, z + 0.06), C["iron_dk"])
    return M, None


def can():
    """A spray can (bear spray, hairspray, the thermite charge: tinted): the nozzle cap at +z."""
    M = H.PropMesh()
    M.tube([(-0.09, 0.0), (-0.09, 0.028), (0.08, 0.028), (0.095, 0.018), (0.095, 0.0)], 10,
           lambda k: C["red"] if k == 1 else C["steel_dk"])
    M.box((-0.008, -0.008, 0.095), (0.008, 0.008, 0.115), C["white"])
    return M, None


def extinguisher():
    """A fire extinguisher, gripped at its neck and aimed like a gun: the red body out ahead of the hand (+z, so it
    never runs back into the arm and chest), the valve at the hand, the black horn at the far end."""
    M = H.PropMesh()
    M.box((-0.012, -0.03, -0.04), (0.012, 0.03, 0.03), C["rubber"])                       # the valve and lever
    M.tube([(0.02, 0.0), (0.02, 0.03), (0.06, 0.06), (0.36, 0.06), (0.36, 0.0)], 10, lambda k: C["red"])
    M.tube([(0.36, 0.012), (0.42, 0.012), (0.48, 0.03), (0.48, 0.0)], 8, lambda k: C["rubber"])  # the horn
    return M, None


def sprayer():
    """A nozzle wand (the welding torch, the brine soaker, the bug sprayer): a pistol grip, a long thin wand to +z."""
    M = H.PropMesh()
    M.box((-0.05, -0.014, -0.02), (0.02, 0.014, 0.03), C["rubber"])
    M.tube([(0.0, 0.009), (0.48, 0.009), (0.5, 0.014), (0.5, 0.0)], 6, lambda k: C["steel_dk"], axis_xy=(0.02, 0))
    M.box((0.0, -0.022, 0.08), (0.045, 0.022, 0.13), C["red"])                            # the valve
    return M, TURN


def cutters():
    """Bolt cutters (the jumper cables' clamps): two long red handles from the grip to the jaws at +z."""
    M = H.PropMesh()
    for s in (-1, 1):
        M.hexa([(-0.014, s * 0.05 - 0.012, -0.08), (0.014, s * 0.05 - 0.012, -0.08), (0.014, s * 0.05 + 0.012, -0.08),
                (-0.014, s * 0.05 + 0.012, -0.08), (-0.01, s * 0.012 - 0.008, 0.42), (0.01, s * 0.012 - 0.008, 0.42),
                (0.01, s * 0.012 + 0.008, 0.42), (-0.01, s * 0.012 + 0.008, 0.42)], C["red"])
    M.box((-0.018, -0.025, 0.42), (0.018, 0.025, 0.5), C["iron"])
    M.hexa([(-0.014, -0.02, 0.5), (0.014, -0.02, 0.5), (0.014, 0.02, 0.5), (-0.014, 0.02, 0.5),
            (-0.006, -0.004, 0.58), (0.006, -0.004, 0.58), (0.006, 0.004, 0.58), (-0.006, 0.004, 0.58)], C["iron_dk"])
    return M, TURN


def slingshot():
    """A slingshot, in the left hand: the handle, a Y fork at +z (prongs along x), the rubber band."""
    M = H.PropMesh()
    _haft(M, -0.07, 0.04, 0.013, C["haft"])
    for s in (-1, 1):
        M.hexa([(-0.01, -0.01, 0.03), (0.01, -0.01, 0.03), (0.01, 0.01, 0.03), (-0.01, 0.01, 0.03),
                (s * 0.05 - 0.008, -0.008, 0.13), (s * 0.05 + 0.008, -0.008, 0.13), (s * 0.05 + 0.008, 0.008, 0.13),
                (s * 0.05 - 0.008, 0.008, 0.13)], C["haft"])
    M.box((-0.05, -0.003, 0.12), (0.05, 0.003, 0.125), C["rubber"])
    return M, None


def torch():
    """A makeshift torch (the pyre-keeper's torch): a stick, a rag head wrapped round its top, the flame glowing."""
    M = H.PropMesh()
    _haft(M, -0.08, 0.36, 0.014, C["haft"])           # (only a hand's width below the fist: it clears the forearm)
    M.tube([(0.3, 0.0), (0.3, 0.03), (0.42, 0.032), (0.42, 0.0)], 8, lambda k: C["cloth"])
    M.tube([(0.42, 0.028), (0.48, 0.03), (0.56, 0.0)], 6, lambda k: C["flame"])
    M.glow.extend(range(len(M.faces) - 12, len(M.faces)))
    return M, None


def _glow_last(M, n):
    M.glow.extend(range(len(M.faces) - n, len(M.faces)))


def crucifix():
    """A crucifix (the heavy silver one, the ornamental one: tinted): the upright along +z, the arms across y."""
    M = H.PropMesh()
    M.box((-0.008, -0.008, -0.05), (0.008, 0.008, 0.2), C["silver"])
    M.box((-0.008, -0.06, 0.11), (0.008, 0.06, 0.13), C["silver"])
    M.box((-0.01, -0.012, 0.115), (0.01, 0.012, 0.135), C["silver_dk"])
    return M, None


def book():
    """An open book (the grimoires: tinted), held under its spine: the two halves in a shallow V along +y/-y, the
    pages towards +x (the reader), the top edge at +z."""
    M = H.PropMesh()
    for s_ in (-1, 1):
        M.hexa([(-0.006, 0.0, -0.02), (-0.006, 0.0, 0.2), (0.0, 0.0, 0.2), (0.0, 0.0, -0.02),
                (0.014, s_ * 0.15, -0.02), (0.014, s_ * 0.15, 0.2), (0.02, s_ * 0.15, 0.2), (0.02, s_ * 0.15, -0.02)],
               C["leather"])
        M.hexa([(0.0, s_ * 0.008, -0.012), (0.0, s_ * 0.008, 0.192), (0.012, s_ * 0.008, 0.192), (0.012, s_ * 0.008, -0.012),
                (0.022, s_ * 0.142, -0.012), (0.022, s_ * 0.142, 0.192), (0.034, s_ * 0.142, 0.192),
                (0.034, s_ * 0.142, -0.012)], C["page"])
    return M, TURN


def beads():
    """Prayer beads (the mala, the rosary, the scapular: tinted): a loop of beads hanging below the hand, a cross."""
    M = H.PropMesh()
    n = 14
    for i in range(n):
        a = 2 * math.pi * i / n
        x, z = 0.045 * math.sin(a), -0.05 + 0.05 * math.cos(a)
        M.box((x - 0.007, -0.007, z - 0.007), (x + 0.007, 0.007, z + 0.007), C["bead"])
    M.box((-0.003, -0.003, -0.14), (0.003, 0.003, -0.1), C["silver"])
    M.box((-0.015, -0.003, -0.12), (0.015, 0.003, -0.114), C["silver"])
    return M, None


def bell():
    """A hand bell (the sleigh bell: tinted): a short handle, the bell flaring to its mouth at +z."""
    M = H.PropMesh()
    _haft(M, -0.06, 0.03, 0.011, C["wood_dk"])
    M.tube([(0.03, 0.0), (0.03, 0.012), (0.06, 0.028), (0.11, 0.036), (0.12, 0.045), (0.12, 0.0)], 10,
           lambda k: C["brass"] if k < 4 else C["brass_dk"])
    return M, None


def bowl():
    """A singing bowl, on the flat of the hand: brass, the opening along +z."""
    M = H.PropMesh()
    M.tube([(0.0, 0.0), (0.0, 0.04), (0.03, 0.065), (0.06, 0.072), (0.058, 0.064), (0.03, 0.056), (0.008, 0.03),
            (0.008, 0.0)], 12, lambda k: C["brass"] if k < 3 else C["brass_dk"])
    return M, None


def lantern():
    """A lantern (kerosene, skull, salt lamp: tinted), hanging from its bail below the hand (-z): the glass glows."""
    M = H.PropMesh()
    M.box((-0.004, -0.04, -0.005), (0.004, 0.04, 0.005), C["iron"])           # the bail where the hand closes
    for y in (-0.04, 0.04):
        M.box((-0.003, y - 0.003, -0.09), (0.003, y + 0.003, 0.0), C["iron"])
    M.tube([(-0.09, 0.0), (-0.09, 0.03), (-0.1, 0.04), (-0.1, 0.0)], 8, lambda k: C["iron_dk"])   # the top cap
    M.tube([(-0.2, 0.034), (-0.1, 0.034)], 8, lambda k: C["flame"])
    _glow_last(M, 8)
    M.tube([(-0.26, 0.0), (-0.26, 0.05), (-0.2, 0.05), (-0.2, 0.0)], 8, lambda k: C["brass_dk"])  # the fount
    return M, None


def candle():
    """A candle in a little dish (the blessed candle): the flame glows."""
    M = H.PropMesh()
    M.tube([(-0.01, 0.0), (-0.01, 0.045), (0.0, 0.045), (0.0, 0.0)], 10, lambda k: C["brass"])
    M.tube([(0.0, 0.016), (0.13, 0.016), (0.13, 0.0)], 8, lambda k: C["wax"])
    M.tube([(0.135, 0.0), (0.145, 0.008), (0.17, 0.0)], 6, lambda k: C["flame"])
    _glow_last(M, 12)
    return M, None


def bag():
    """A pouch (the hex bag, silver dust, the salt sack: tinted), held by its tied neck, the body hanging below."""
    M = H.PropMesh()
    M.tube([(0.02, 0.0), (0.02, 0.01), (-0.01, 0.012), (-0.03, 0.04), (-0.1, 0.05), (-0.14, 0.035), (-0.15, 0.0)], 8,
           lambda k: C["cloth"] if k != 1 else C["cloth_dk"])
    return M, None


def shaker():
    """A salt shaker: glass, a domed steel cap at +z."""
    M = H.PropMesh()
    M.tube([(-0.05, 0.0), (-0.05, 0.022), (0.04, 0.022), (0.04, 0.0)], 8, lambda k: C["glass_lt"])
    M.tube([(0.04, 0.0), (0.04, 0.024), (0.06, 0.02), (0.07, 0.0)], 8, lambda k: C["steel"])
    return M, None


def relic():
    """A reliquary (the saint's relic, the pillar of salt: tinted): a little gold case, a window, a cross on top."""
    M = H.PropMesh()
    M.box((-0.03, -0.03, -0.02), (0.03, 0.03, 0.08), C["gold"])
    M.box((0.031, -0.018, 0.0), (0.033, 0.018, 0.06), C["glass_lt"])
    M.box((-0.005, -0.005, 0.08), (0.005, 0.005, 0.13), C["gold"])
    M.box((-0.005, -0.02, 0.1), (0.005, 0.02, 0.11), C["gold"])
    return M, TURN


def cards():
    """A fanned hand of cards (the tarot deck)."""
    M = H.PropMesh()
    for k, a in enumerate((-25, 0, 25)):
        r = Matrix.Rotation(math.radians(a), 3, "X")
        q = [r @ Vector(p) for p in ((0.002 * k, -0.03, -0.01), (0.002 * k, 0.03, -0.01), (0.002 * k, 0.03, 0.1),
                                     (0.002 * k, -0.03, 0.1))]
        M.face([tuple(v) for v in q], C["white"] if k != 1 else C["red"])
        M.face([tuple(v + Vector((-0.001, 0, 0))) for v in q[::-1]], C["leather"])
    return M, TURN


def charm():
    """A charm (the good-luck charm, the worry stone, the talisman, the purity seal: tinted): a little disc on a cord."""
    M = H.PropMesh()
    M.box((-0.002, -0.002, 0.0), (0.002, 0.002, 0.04), C["cloth_dk"])
    M.tube([(0.04, 0.0), (0.04, 0.026), (0.052, 0.026), (0.052, 0.0)], 10, lambda k: C["silver"], phase=0.0)
    return M, TURN


def mirror():
    """A silver hand mirror: the handle, an oval frame and the glass facing +x."""
    M = H.PropMesh()
    _haft(M, -0.07, 0.04, 0.01, C["silver_dk"])
    ring = [(0.0, 0.045 * math.cos(2 * math.pi * i / 12), 0.11 + 0.065 * math.sin(2 * math.pi * i / 12)) for i in range(12)]
    M.face([(0.004, y, z) for _, y, z in ring], C["glass_lt"])
    M.face([(-0.004, y, z) for _, y, z in ring[::-1]], C["silver"])
    for i in range(12):
        (_, y0, z0), (_, y1, z1) = ring[i], ring[(i + 1) % 12]
        M.face([(-0.004, y0, z0), (-0.004, y1, z1), (0.004, y1, z1), (0.004, y0, z0)], C["silver_dk"])
    return M, TURN


def _disc(M, centre, axis, r, depth, col, sides=12, face=None):
    """A short round prism (a speaker, a watch case) centred at `centre`, its faces across `axis` ("x", "y", "z")."""
    cx, cy, cz = centre
    ring = []
    for i in range(sides):
        a, b_ = r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides)
        ring.append({"x": (0, a, b_), "y": (a, 0, b_), "z": (a, b_, 0)}[axis])
    off = {"x": (depth / 2, 0, 0), "y": (0, depth / 2, 0), "z": (0, 0, depth / 2)}[axis]
    top = [(cx + u + off[0], cy + v + off[1], cz + w + off[2]) for u, v, w in ring]
    bot = [(cx + u - off[0], cy + v - off[1], cz + w - off[2]) for u, v, w in ring]
    M.face(top, face or col)
    M.face(bot[::-1], col)
    for i in range(sides):
        j = (i + 1) % sides
        M.face([bot[i], bot[j], top[j], top[i]], col)


def watch():
    """A pocket watch held out on its chain: the case at +z, its face towards +x."""
    M = H.PropMesh()
    M.box((-0.002, -0.002, 0.0), (0.002, 0.002, 0.05), C["silver_dk"])
    _disc(M, (0.0, 0.0, 0.078), "x", 0.027, 0.012, C["silver"], face=C["white"])
    return M, TURN


def wand():
    """A wand of rowan: a tapering stick, a knob at the grip."""
    M = H.PropMesh()
    M.tube([(-0.06, 0.0), (-0.06, 0.012), (-0.04, 0.012), (-0.035, 0.008), (0.3, 0.004), (0.3, 0.0)], 6,
           lambda k: C["wood_dk"] if k < 2 else C["haft"])
    return M, None


def staff():
    """A walking cane (the silver-tipped cane): the hand on the top, the shaft along +z to a silver tip at 0.86 m."""
    M = H.PropMesh()
    M.tube([(-0.04, 0.0), (-0.04, 0.02), (0.02, 0.016), (0.03, 0.011), (0.82, 0.011), (0.82, 0.0)], 8,
           lambda k: C["silver"] if k < 2 else C["wood_dk"])
    M.tube([(0.82, 0.012), (0.86, 0.008), (0.86, 0.0)], 8, lambda k: C["silver"])
    return M, None


def aspergillum():
    """An aspergillum: a short handle and a pierced silver ball at +z."""
    M = H.PropMesh()
    _haft(M, -0.07, 0.12, 0.01, C["silver_dk"])
    M.tube([(0.12, 0.0), (0.125, 0.02), (0.15, 0.028), (0.175, 0.02), (0.18, 0.0)], 8, lambda k: C["silver"])
    return M, None


def megaphone():
    """A megaphone: the pistol grip at the origin, the cone along +z from the mouthpiece to the bell."""
    M = H.PropMesh()
    M.tube([(0.0, 0.0), (0.0, 0.025), (0.06, 0.03), (0.3, 0.11), (0.3, 0.0)], 10,
           lambda k: C["white"] if k != 2 else C["red"], axis_xy=(0.06, 0))
    M.box((-0.05, -0.014, 0.06), (0.04, 0.014, 0.1), C["plastic"])
    return M, TURN


def boombox():
    """A boombox carried by its handle: the body below the hand (-x), two speakers facing +y."""
    M = H.PropMesh()
    M.box((-0.006, -0.008, -0.12), (0.006, 0.008, 0.12), C["steel_dk"])       # the handle
    M.box((-0.2, -0.05, -0.17), (-0.02, 0.05, 0.17), C["plastic"])
    for z in (-0.09, 0.09):
        _disc(M, (-0.11, -0.052, z), "y", 0.05, 0.004, C["steel_dk"])
    return M, TURN


def shield():
    """A riot shield in the left hand: the handle at the origin, the clear panel 0.5 x 0.9 m in front of the knuckles."""
    M = H.PropMesh()
    M.box((-0.012, -0.012, -0.06), (0.012, 0.012, 0.06), C["plastic"])
    M.box((0.06, -0.26, -0.46), (0.075, 0.26, 0.46), C["glass_lt"])
    M.box((0.076, -0.2, 0.2), (0.078, 0.2, 0.28), C["white"])                 # the POLICE band
    M.box((0.012, -0.01, -0.04), (0.06, 0.01, 0.04), C["plastic"])
    return M, TURN_L


def hand_of_glory():
    """The Hand of Glory: a withered hand on a short stand, a candle wick burning at each fingertip."""
    M = H.PropMesh()
    _haft(M, -0.06, 0.03, 0.012, C["iron_dk"])
    M.box((-0.012, -0.035, 0.03), (0.012, 0.035, 0.1), C["skin"])
    tips = []
    for k, y in enumerate((-0.03, -0.015, 0.0, 0.015, 0.03)):
        h = 0.16 + (0.01 if k in (1, 2, 3) else -0.01)
        M.box((-0.005, y - 0.005, 0.1), (0.005, y + 0.005, h), C["skin"])
        tips.append(h)
    for y, h in zip((-0.03, -0.015, 0.0, 0.015, 0.03), tips):
        M.box((-0.004, y - 0.004, h), (0.004, y + 0.004, h + 0.02), C["flame"])
    _glow_last(M, 30)
    return M, None


def shovel():
    """A spade (the gravedigger's shovel, the salt-crusted one: tinted): a long haft, a D-grip at the end, the blade
    at +z, its face towards -x (the scoop side)."""
    M = H.PropMesh()
    _haft(M, -0.1, 0.78, 0.015, C["haft"])            # (the D-grip just past the lower hand: it clears the arm in the wind-up)
    M.box((-0.012, -0.05, -0.15), (0.012, 0.05, -0.125), C["iron_dk"])                    # the D-grip's bar
    M.box((-0.012, -0.05, -0.125), (0.012, -0.04, -0.09), C["iron_dk"])
    M.box((-0.012, 0.04, -0.125), (0.012, 0.05, -0.09), C["iron_dk"])
    M.tube([(0.74, 0.0), (0.74, 0.02), (0.82, 0.02), (0.82, 0.0)], 6, lambda k: C["iron"])
    M.hexa([(-0.006, -0.11, 0.8), (0.006, -0.11, 0.8), (0.006, 0.11, 0.8), (-0.006, 0.11, 0.8),
            (-0.01, -0.09, 1.08), (0.002, -0.09, 1.08), (0.002, 0.09, 1.08), (-0.01, 0.09, 1.08)], C["steel_dk"])
    return M, TURN


def skillet():
    """A cast-iron skillet, gripped by its handle: the pan at +z, its open side towards +x."""
    M = H.PropMesh()
    M.box((-0.012, -0.014, -0.08), (0.012, 0.014, 0.1), C["iron_dk"])
    _disc(M, (0.0, 0.0, 0.22), "x", 0.12, 0.03, C["iron_dk"], sides=12, face=C["iron"])
    return M, TURN


BUILD = {
    "revolver": (lambda: H.revolver(), None),
    "flashlight": (lambda: H.flashlight(), H.LENS),
    "bat": (bat, None),
    "knife": (knife, None),
    "medkit": (medkit, None),
    "club": (club, None),
    "blade": (blade, None),
    "axe": (axe, None),
    "sledge": (sledge, None),
    "long_gun": (long_gun, None),
    "crossbow": (crossbow, None),
    "spear": (spear, None),
    "pistol": (pistol, None),
    "bottle": (bottle, None),
    "brick": (brick, None),
    "jar": (jar, None),
    "chain": (chain, None),
    "can": (can, None),
    "extinguisher": (extinguisher, None),
    "sprayer": (sprayer, None),
    "cutters": (cutters, None),
    "slingshot": (slingshot, None),
    "torch": (torch, (1.0, 0.65, 0.25)),
    "crucifix": (crucifix, None),
    "book": (book, None),
    "beads": (beads, None),
    "bell": (bell, None),
    "bowl": (bowl, None),
    "lantern": (lantern, (1.0, 0.7, 0.35)),
    "candle": (candle, (1.0, 0.7, 0.35)),
    "bag": (bag, None),
    "shaker": (shaker, None),
    "relic": (relic, None),
    "cards": (cards, None),
    "charm": (charm, None),
    "mirror": (mirror, None),
    "watch": (watch, None),
    "wand": (wand, None),
    "staff": (staff, None),
    "aspergillum": (aspergillum, None),
    "megaphone": (megaphone, None),
    "boombox": (boombox, None),
    "shield": (shield, None),
    "hand_of_glory": (hand_of_glory, (0.6, 1.0, 0.6)),
    "shovel": (shovel, None),
    "skillet": (skillet, None),
}


def build(glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("hand-kit")
    scene.collection.children.link(coll)
    obs = []
    for name, (fn, glow) in BUILD.items():
        M, xform = fn()
        ob = H.to_object(M, name, coll, glow_rgb=glow, xform=xform)
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        print(f"PART {name}: {tris} triangles, {ob.dimensions.x:.3f} x {ob.dimensions.y:.3f} x {ob.dimensions.z:.3f} m")
        if tris > max(LIMIT, H.LIMITS.get(name, 0)):
            raise SystemExit(f"{name} over budget")
        obs.append(ob)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1024:.1f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_hand_kit.py")
    ap.add_argument("--glb", default=GLB)
    build(ap.parse_args(argv).glb)


if __name__ == "__main__":
    _cli()
