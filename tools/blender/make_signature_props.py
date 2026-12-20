"""Midnight Shift: the signature hand props (Blender 5.3). docs/SKILL_ANIMATIONS.md Phase 5.

The legendary items and the cards with a shape of their own, one object each, in one file of their own:
public/models/props/signature-props.glb. The hand kit (make_hand_kit.py) is near its size budget, and these are
seen less often, so they load apart from it. src/render/handProps.js names a card's signature prop as 'sig:<name>'.

Same axes as the kit: the origin where the palm closes, the working end along Blender +Z (the socket's own Y in the
game), a flat thing's spine or a gun's top towards +X, turned to the back of the hand by TURN / TURN_L.

Legendaries: sword (the Witch Hunter's Sword), cursebreaker (the Cursebreaker Dagger), knocker (Death's Door
Knocker), ninth_nail, lance (Saint Michael's Lance), necro_grimoire, pyre_torch. Rares and one-offs: spear_gun
(the Rebar Spear-Gun), censer (flung out along its chain), sabre (the Cavalry Sabre), flamethrower (the Bug-Sprayer), chainsaw, harpoon_gun,
bow (the Hunting Bow, left hand), poppet (the Pin-Cushion Poppet, left hand; the Sacrificial Fetish tinted).

  blender --background --factory-startup --python make_signature_props.py -- [--glb out.glb]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_hand_props as H  # noqa: E402
import make_hand_kit as HK  # noqa: E402

GLB = os.path.join(K.REPO, "public", "models", "props", "signature-props.glb")
C = dict(HK.C)
C.update(K.palette(holy="#f2e6b8", holy_dk="#b89a50", rune="#7ad0ff", bone="#e6dcc0", bone_dk="#a89c7c",
                   blood="#7a1a1a", violet="#4a2a4a", violet_dk="#2a1630", ember="#ff7a20", rebar="#7a5a46",
                   yellow="#e0b020", yellow_dk="#9a7810", green="#5a9a40", green_dk="#3a6a28", burlap="#a08a60",
                   pin="#d8d8e0", pinhead="#c02020", bow="#7a4a24", bow_dk="#4a2a14", string="#e8e0c8"))
LIMIT = 900            # triangles per prop
TURN, TURN_L = HK.TURN, HK.TURN_L


def _plate(M, pts, t, col, back=None, rim=None):
    """A flat shape in the x-z plane, `t` thick in y: `pts` [(x, z)] counter-clockwise seen from +y."""
    for y in (t, -t):
        q = [(x, y, z) for x, z in pts]
        M.face(q if y > 0 else q[::-1], col if y > 0 else (back or col))
    for i in range(len(pts)):
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % len(pts)]
        M.face([(x0, -t, z0), (x1, -t, z1), (x1, t, z1), (x0, t, z0)], rim or col)


def sword():
    """The Witch Hunter's Sword: a long straight double-edged blade, a wide cross-guard, a gilt pommel, a glowing
    holy rune down the fuller."""
    M = H.PropMesh()
    M.tube([(-0.12, 0.0), (-0.12, 0.022), (-0.1, 0.022), (-0.095, 0.012), (0.06, 0.013), (0.065, 0.0)], 8,
           lambda k: C["gold"] if k < 2 else C["leather"])
    M.box((-0.012, -0.09, 0.06), (0.012, 0.09, 0.08), C["gold"])
    M.box((-0.016, -0.1, 0.055), (0.016, -0.08, 0.085), C["holy_dk"])
    M.box((-0.016, 0.08, 0.055), (0.016, 0.1, 0.085), C["holy_dk"])
    w = 0.024
    _plate(M, [(w, 0.08), (w * 0.85, 0.74), (0.0, 0.82), (-w * 0.85, 0.74), (-w, 0.08)],
           0.003, C["steel"], C["edge"], C["steel_dk"])
    M.box((-0.006, -0.0035, 0.12), (0.006, 0.0035, 0.6), C["holy"])               # the rune in the fuller
    HK._glow_last(M, 6)
    return M, TURN


def cursebreaker():
    """The Cursebreaker Dagger: a wavy silver blade with a glowing blue rune, a crescent guard, a bone grip."""
    M = H.PropMesh()
    M.tube([(-0.07, 0.0), (-0.07, 0.014), (-0.06, 0.016), (0.04, 0.013), (0.045, 0.0)], 8,
           lambda k: C["silver_dk"] if k == 0 else C["bone"])
    _plate(M, [(-0.045, 0.06), (-0.035, 0.04), (0.0, 0.05), (0.035, 0.04), (0.045, 0.06), (0.0, 0.058)], 0.006,
           C["silver"], rim=C["silver_dk"])
    pts = [(0.012, 0.055), (0.018, 0.1), (0.008, 0.14), (0.014, 0.19), (0.0, 0.25), (-0.014, 0.19), (-0.008, 0.14),
           (-0.018, 0.1), (-0.012, 0.055)]
    _plate(M, pts, 0.002, C["silver"], C["edge"], C["silver_dk"])
    M.box((-0.003, -0.0025, 0.07), (0.003, 0.0025, 0.2), C["rune"])
    HK._glow_last(M, 6)
    return M, TURN


def knocker():
    """Death's Door Knocker: a heavy black iron door knocker on a short haft: a ring through a skull's jaw."""
    M = H.PropMesh()
    HK._haft(M, -0.1, 0.3, 0.013, C["iron_dk"], sides=8)
    M.box((-0.018, -0.018, -0.1), (0.018, 0.018, 0.05), C["leather"])
    # The skull at the head: a block with a brow and two dark sockets facing +x.
    M.box((-0.045, -0.04, 0.3), (0.045, 0.04, 0.39), C["iron"])
    M.box((-0.05, -0.042, 0.36), (0.05, 0.042, 0.4), C["iron"])
    for y in (-0.018, 0.018):
        M.box((0.045, y - 0.01, 0.35), (0.048, y + 0.01, 0.37), C["blood"])
    # The ring hanging from the jaw, a square torus in the y-z plane.
    r0, r1, zc = 0.05, 0.065, 0.26
    n = 8
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        q = []
        for r in (r0, r1):
            for a in (a0, a1):
                q.append((0.0, r * math.cos(a), zc + r * math.sin(a)))
        (i0, i1, o0, o1) = q
        for x0, x1 in ((-0.008, 0.008),):
            M.hexa([(x0, *i0[1:]), (x0, *o0[1:]), (x0, *o1[1:]), (x0, *i1[1:]),
                    (x1, *i0[1:]), (x1, *o0[1:]), (x1, *o1[1:]), (x1, *i1[1:])], C["gold"] if i % 2 else C["brass_dk"])
    return M, TURN


def ninth_nail():
    """The Ninth Nail: a big hand-forged iron spike (made larger than life so it reads at the board's scale), a
    square shank, a broad flat head, glowing from the tip."""
    M = H.PropMesh()
    M.tube([(-0.08, 0.0), (-0.08, 0.04), (-0.06, 0.04), (-0.055, 0.0)], 8, lambda k: C["iron"])
    M.hexa([(-0.016, -0.016, -0.055), (0.016, -0.016, -0.055), (0.016, 0.016, -0.055), (-0.016, 0.016, -0.055),
            (-0.006, -0.006, 0.28), (0.006, -0.006, 0.28), (0.006, 0.006, 0.28), (-0.006, 0.006, 0.28)], C["iron_dk"])
    M.hexa([(-0.0085, -0.0085, 0.16), (0.0085, -0.0085, 0.16), (0.0085, 0.0085, 0.16), (-0.0085, 0.0085, 0.16),
            (-0.0065, -0.0065, 0.28), (0.0065, -0.0065, 0.28), (0.0065, 0.0065, 0.28), (-0.0065, 0.0065, 0.28)],
           C["ember"])
    M.tube([(0.28, 0.0085), (0.35, 0.0)], 4, lambda k: C["ember"], phase=math.pi / 4)
    HK._glow_last(M, 10)
    M.box((-0.02, -0.02, -0.045), (0.02, 0.02, 0.05), C["cloth"])                # rag wound round the grip
    return M, None


def lance():
    """Saint Michael's Lance: a long ash shaft, a gilt leaf-shaped head over a winged collar, a pennant."""
    M = H.PropMesh()
    HK._haft(M, -0.1, 1.3, 0.015, C["haft"], sides=8)                                # (a short butt: see the kit's spear)
    M.tube([(1.24, 0.0), (1.24, 0.022), (1.3, 0.022), (1.3, 0.0)], 8, lambda k: C["gold"])
    _plate(M, [(-0.09, 1.25), (-0.02, 1.3), (0.02, 1.3), (0.09, 1.25), (0.02, 1.27), (-0.02, 1.27)], 0.004,
           C["gold"], rim=C["holy_dk"])                                              # the wings
    _plate(M, [(0.0, 1.3), (0.04, 1.36), (0.03, 1.48), (0.0, 1.56), (-0.03, 1.48), (-0.04, 1.36)], 0.004,
           C["holy"], C["gold"], C["holy_dk"])
    M.box((-0.006, -0.0045, 1.34), (0.006, 0.0045, 1.5), C["holy"])
    HK._glow_last(M, 6)
    # The pennant off the shaft, white with a red cross band, hanging towards -x.
    _plate(M, [(-0.015, 1.04), (-0.015, 1.2), (-0.2, 1.17), (-0.14, 1.12), (-0.2, 1.07)], 0.002, C["white"])
    M.box((-0.16, -0.003, 1.1), (-0.015, 0.003, 1.14), C["red"])
    return M, TURN


def necro_grimoire():
    """The Necromancer's Grimoire, open: black-violet boards with bone corners, a skull boss on the cover, the
    pages glowing a sickly green."""
    M = H.PropMesh()
    for s_ in (-1, 1):
        M.hexa([(-0.008, 0.0, -0.02), (-0.008, 0.0, 0.22), (0.0, 0.0, 0.22), (0.0, 0.0, -0.02),
                (0.014, s_ * 0.16, -0.02), (0.014, s_ * 0.16, 0.22), (0.022, s_ * 0.16, 0.22),
                (0.022, s_ * 0.16, -0.02)], C["violet_dk"])
        for z in (-0.02, 0.19):
            M.box((0.01, s_ * 0.13 - 0.016, z), (0.026, s_ * 0.13 + 0.016, z + 0.03), C["bone"])
    for s_ in (-1, 1):
        M.hexa([(0.0, s_ * 0.008, -0.012), (0.0, s_ * 0.008, 0.212), (0.012, s_ * 0.008, 0.212),
                (0.012, s_ * 0.008, -0.012), (0.022, s_ * 0.152, -0.012), (0.022, s_ * 0.152, 0.212),
                (0.034, s_ * 0.152, 0.212), (0.034, s_ * 0.152, -0.012)], (0.72, 0.9, 0.62))
        HK._glow_last(M, 6)
    M.box((-0.03, -0.03, 0.07), (-0.008, 0.03, 0.13), C["bone"])                 # the skull on the spine
    M.box((-0.032, -0.02, 0.09), (-0.029, -0.006, 0.105), C["violet_dk"])
    M.box((-0.032, 0.006, 0.09), (-0.029, 0.02, 0.105), C["violet_dk"])
    return M, TURN


def pyre_torch():
    """The Pyre-Keeper's Torch: a black iron torch, a twisted shaft, a caged brazier holding a tall flame."""
    M = H.PropMesh()
    M.tube([(-0.09, 0.0), (-0.09, 0.018), (-0.075, 0.014), (0.3, 0.016), (0.33, 0.026), (0.33, 0.0)], 8,   # (short below the fist)
           lambda k: C["iron_dk"] if k != 3 else C["iron"])
    for i in range(4):                                                            # the cage bars
        a = math.pi / 4 + i * math.pi / 2
        x, y = 0.045 * math.cos(a), 0.045 * math.sin(a)
        M.box((x - 0.004, y - 0.004, 0.33), (x + 0.004, y + 0.004, 0.44), C["iron_dk"])
    M.tube([(0.33, 0.0), (0.33, 0.04), (0.36, 0.045), (0.36, 0.0)], 8, lambda k: C["iron"])
    M.tube([(0.36, 0.0), (0.36, 0.04), (0.44, 0.046), (0.52, 0.03), (0.62, 0.0)], 8, lambda k: C["flame"])
    HK._glow_last(M, 24)
    return M, None


def spear_gun():
    """The Rebar Spear-Gun: a welded box frame over a pistol grip, rubber bands, a length of rebar as the spear."""
    M = H.PropMesh()
    M.box((-0.045, -0.016, -0.08), (0.0, 0.016, 0.02), C["rubber"])                 # the grip
    M.box((0.0, -0.02, -0.05), (0.05, 0.02, 0.32), C["iron"])                       # the stock / rail
    M.box((0.0, -0.035, 0.3), (0.05, 0.035, 0.34), C["iron_dk"])                    # the muzzle block
    for y in (-0.03, 0.03):
        M.box((0.04, y - 0.004, 0.06), (0.048, y + 0.004, 0.31), C["red"])          # the bands
    M.tube([(0.0, 0.0), (0.0, 0.007), (0.62, 0.007), (0.66, 0.0)], 6, lambda k: C["rebar"], axis_xy=(0.058, 0))
    return M, TURN


def censer():
    """The Swinging Censer: held by its chain, the bowl flung out along it (+z, as in the swing that is its only use;
    built hanging to -z, then turned): a pierced brass bowl, embers glowing inside."""
    M = H.PropMesh()
    M.box((-0.012, -0.012, -0.01), (0.012, 0.012, 0.01), C["brass"])                # the ring in the hand
    for i in range(6):
        z = -0.02 - i * 0.04
        if i % 2:
            M.box((-0.003, -0.01, z - 0.045), (0.003, 0.01, z), C["brass_dk"])
        else:
            M.box((-0.01, -0.003, z - 0.045), (0.01, 0.003, z), C["brass"])
    M.tube([(-0.26, 0.0), (-0.26, 0.012), (-0.28, 0.04), (-0.3, 0.05)], 8, lambda k: C["brass"])     # the lid
    M.tube([(-0.32, 0.05), (-0.34, 0.052)], 8, lambda k: C["ember"])
    HK._glow_last(M, 8)
    M.tube([(-0.34, 0.052), (-0.38, 0.045), (-0.4, 0.02), (-0.4, 0.0)], 8, lambda k: C["brass_dk"])
    M.tube([(-0.3, 0.05), (-0.32, 0.05)], 8, lambda k: C["brass"])
    return M, Matrix.Rotation(math.pi, 4, "X")


def sabre():
    """The Cavalry Sabre: a long curved single-edged blade, a brass basket guard closing round the knuckles."""
    M = H.PropMesh()
    M.tube([(-0.07, 0.0), (-0.07, 0.016), (-0.06, 0.016), (0.055, 0.013), (0.06, 0.0)], 8,
           lambda k: C["brass"] if k == 0 else C["leather"])
    # The guard: a plate at the blade's root and a knuckle bow down the -x (edge) side to the pommel.
    _plate(M, [(-0.045, 0.058), (0.02, 0.058), (0.02, 0.075), (-0.045, 0.075)], 0.02, C["brass"], rim=C["brass_dk"])
    M.box((-0.05, -0.006, -0.06), (-0.04, 0.006, 0.07), C["brass"])
    M.box((-0.05, -0.006, -0.075), (0.0, 0.006, -0.06), C["brass_dk"])
    # The blade curves towards the spine side (+x) as it runs out, the edge on -x.
    pts, back = [], []
    n = 7
    for i in range(n + 1):
        u = i / n
        z = 0.075 + u * 0.66
        bend = 0.09 * u * u
        w = 0.03 * (1 - 0.35 * u)
        pts.append((bend + 0.008, z))
        back.append((bend + 0.008 - w, z))
    tip = (0.09 + 0.02, 0.765)
    _plate(M, pts + [tip] + back[::-1], 0.0016, C["steel"], C["edge"], C["steel_dk"])
    return M, TURN


def flamethrower():
    """The Bug-Sprayer Flamethrower: a green pump tank under the hand, a brass wand, a lit pilot at the nozzle."""
    M = H.PropMesh()
    M.box((-0.05, -0.015, -0.03), (0.02, 0.015, 0.03), C["rubber"])
    M.tube([(-0.12, 0.0), (-0.12, 0.045), (0.02, 0.045), (0.04, 0.02), (0.04, 0.0)], 10,
           lambda k: C["green"] if k == 1 else C["green_dk"], axis_xy=(-0.03, 0))   # the tank, slung under the wand
    M.tube([(0.0, 0.008), (0.46, 0.008), (0.48, 0.016), (0.48, 0.0)], 6, lambda k: C["brass"], axis_xy=(0.03, 0))
    M.tube([(0.48, 0.0), (0.48, 0.012), (0.53, 0.018), (0.58, 0.0)], 6, lambda k: C["flame"], axis_xy=(0.03, 0))
    HK._glow_last(M, 12)
    return M, TURN


def chainsaw():
    """The Leaky Old Chainsaw: held by the rear handle, the body forward, the bar and chain out along +z, a front
    hand-bar over the top for the left hand."""
    M = H.PropMesh()
    M.box((-0.02, -0.016, -0.06), (0.03, 0.016, 0.06), C["rubber"])                # the rear handle
    M.box((-0.06, -0.06, 0.06), (0.09, 0.06, 0.3), C["orange"])                    # the engine body
    M.box((-0.065, -0.062, 0.12), (0.06, 0.062, 0.18), C["orange_dk"])
    M.box((0.09, -0.005, 0.1), (0.13, 0.005, 0.28), C["rubber"])                    # the front hand-bar
    M.box((-0.03, -0.006, 0.28), (0.04, 0.006, 0.72), C["steel_dk"])                # the bar
    M.box((-0.034, -0.0035, 0.28), (0.044, 0.0035, 0.74), C["iron"])                # the chain round it
    return M, TURN


def harpoon_gun():
    """The Harpoon Gun: a long gun with a pistol grip, a reel on the left side, a barbed harpoon loaded in the
    muzzle."""
    M = H.PropMesh()
    M.box((-0.08, -0.016, -0.09), (-0.03, 0.016, 0.02), C["stock"])                 # the grip
    M.box((-0.04, -0.022, -0.13), (0.03, 0.022, 0.04), C["stock"])                 # the stock behind (short: clears the chest)
    M.tube([(0.0, 0.0), (0.0, 0.02), (0.5, 0.018), (0.5, 0.0)], 8, lambda k: C["gun"], axis_xy=(0.0, 0))
    HK._disc(M, (0.0, 0.05, 0.12), "y", 0.04, 0.03, C["steel_dk"], face=C["cloth"])   # the line reel
    M.tube([(0.5, 0.006), (0.66, 0.006)], 6, lambda k: C["steel"])
    _plate(M, [(0.0, 0.66), (0.025, 0.64), (0.008, 0.72), (0.0, 0.76), (-0.008, 0.72), (-0.025, 0.64)], 0.003,
           C["steel"], rim=C["steel_dk"])
    return M, TURN


def bow():
    """The Hunting Bow, gripped in the left hand: the limbs up and down from the grip (+z and -z), curving back
    away from the target, the string drawn on the archer's side (+x before the turn)."""
    M = H.PropMesh()
    M.box((-0.016, -0.014, -0.06), (0.016, 0.014, 0.06), C["leather"])
    n = 6
    for s_ in (-1, 1):
        pts = []
        for i in range(n + 1):
            u = i / n
            z = s_ * (0.06 + u * 0.62)
            x = 0.12 * u * u - 0.01                                            # the limb sweeps to +x (towards the string)
            w = 0.013 * (1 - 0.6 * u)
            pts.append((x, z, w))
        for i in range(n):
            (x0, z0, w0), (x1, z1, w1) = pts[i], pts[i + 1]
            M.hexa([(x0 - w0, -0.012, z0), (x0 + w0 * 0.4, -0.012, z0), (x0 + w0 * 0.4, 0.012, z0), (x0 - w0, 0.012, z0),
                    (x1 - w1, -0.012, z1), (x1 + w1 * 0.4, -0.012, z1), (x1 + w1 * 0.4, 0.012, z1),
                    (x1 - w1, 0.012, z1)], C["bow"] if i % 2 == 0 else C["bow_dk"])
    xs = 0.12 - 0.01
    M.box((xs - 0.0015, -0.0015, -0.68), (xs + 0.0015, 0.0015, 0.68), C["string"])
    return M, TURN_L


def poppet():
    """The Pin-Cushion Poppet, held up in the left hand: a burlap doll, head up (+z), arms out, stuck with pins."""
    M = H.PropMesh()
    M.box((-0.022, -0.035, -0.06), (0.022, 0.035, 0.07), C["burlap"])             # the body
    M.box((-0.018, -0.07, 0.03), (0.018, 0.07, 0.06), C["burlap"])                # the arms
    M.tube([(0.07, 0.0), (0.07, 0.03), (0.12, 0.03), (0.13, 0.0)], 8, lambda k: C["burlap"])   # the head
    M.box((0.026, -0.022, 0.09), (0.031, -0.008, 0.1), C["rubber"])               # button eyes
    M.box((0.026, 0.008, 0.09), (0.031, 0.022, 0.1), C["rubber"])
    for (y, z, a) in ((-0.02, 0.02, 0.3), (0.025, -0.02, -0.3), (0.0, 0.11, 0.0), (0.05, 0.045, 0.6)):
        x0, x1 = 0.02, 0.07
        M.box((x0, y - 0.0012, z - 0.0012), (x1, y + 0.0012, z + 0.0012), C["pin"])
        M.box((x1, y - 0.004, z - 0.004), (x1 + 0.008, y + 0.004, z + 0.004), C["pinhead"])
    M.box((-0.023, -0.036, -0.02), (0.023, 0.036, -0.005), C["cloth_dk"])          # the twine round its waist
    return M, None


BUILD = {
    "sword": (sword, (1.0, 0.92, 0.6)),
    "cursebreaker": (cursebreaker, (0.5, 0.85, 1.0)),
    "knocker": (knocker, None),
    "ninth_nail": (ninth_nail, (1.0, 0.45, 0.15)),
    "lance": (lance, (1.0, 0.92, 0.6)),
    "necro_grimoire": (necro_grimoire, (0.6, 1.0, 0.5)),
    "pyre_torch": (pyre_torch, (1.0, 0.65, 0.25)),
    "spear_gun": (spear_gun, None),
    "censer": (censer, (1.0, 0.55, 0.2)),
    "sabre": (sabre, None),
    "flamethrower": (flamethrower, (1.0, 0.65, 0.25)),
    "chainsaw": (chainsaw, None),
    "harpoon_gun": (harpoon_gun, None),
    "bow": (bow, None),
    "poppet": (poppet, None),
}


def build(glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("signature-props")
    scene.collection.children.link(coll)
    obs = []
    total = 0
    for name, (fn, glow) in BUILD.items():
        M, xform = fn()
        ob = H.to_object(M, name, coll, glow_rgb=glow, xform=xform)
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        total += tris
        print(f"PART {name}: {tris} triangles, {ob.dimensions.x:.3f} x {ob.dimensions.y:.3f} x {ob.dimensions.z:.3f} m")
        if tris > LIMIT:
            raise SystemExit(f"{name} over budget")
        obs.append(ob)
    print(f"TOTAL {total} triangles")
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1024:.1f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_signature_props.py")
    ap.add_argument("--glb", default=GLB)
    build(ap.parse_args(argv).glb)


if __name__ == "__main__":
    _cli()
