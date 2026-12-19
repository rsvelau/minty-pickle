"""Midnight Shift: the Malformed Werewolf (Blender 5.3), built to docs/CHARACTER_RIGS.md (monster).

docs/BLENDER_ASSETS.md P1-A. The tutorial's only monster: a failed, half-turned wolf-man, the Werewolf's
family but smaller, lopsided and wretched. ~1.9 m hunched (the Werewolf: 2.05 m).

  - asymmetric: a swollen, over-muscled LEFT arm hanging nearly to the ground with long claws; a withered,
    thin RIGHT arm held tucked to the chest (the clips hold it there). The left leg a digitigrade wolf leg on a
    paw; the right thinner, more human (plantigrade, a bare foot), so it limps;
  - a crooked spine: a twist and a hump on the left shoulder; the head thrust forward and canted;
  - patchy, mangy fur over pale sore skin: fur on the left side, the back and the head; bare skin with tufts
    on the right arm, the right leg and the belly; a sparse, uneven ruff;
  - a half-formed muzzle: too short, the jaw out of line, uneven teeth; glowing yellow-amber eyes (second
    material `eyes_glow`) so it never reads as the red-eyed Werewolf;
  - torn jeans on the right leg only, a strip of shirt on the withered arm.

  - rig: make_rig.py `digitigrade` plan at 2.13 m (hunched ~1.9 m), clips Vicious_Pursuit, Terrifying_Howl,
    Lick_Wounds (the card) and Leap (the ambush's jump through the Bar's window). The asymmetry is in the mesh,
    the weights and a few moved joints (a longer left arm, a shorter right arm, a plantigrade right leg), not
    extra bones;
  - clips: make_malformed_anims.py (the limp, the three-legged lope, the backhand, the leap);
  - Collection Exporter to public/models/monsters/malformed-werewolf.glb.

  blender --background --factory-startup --python make_malformed_werewolf.py -- [--blend ...] [--glb ...]
"""

import argparse
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_malformed_anims  # noqa: E402
import make_rig  # noqa: E402
import make_werewolf as WW  # noqa: E402
import texture_kit as TK  # noqa: E402
from make_grunge import tube_ring  # noqa: E402

REPO = K.REPO
BLEND = os.path.join(HERE, "models", "malformed-werewolf.blend")
GLB = os.path.join(REPO, "public", "models", "monsters", "malformed-werewolf.glb")
TRI_LIMIT = 6000
KB_LIMIT = 600
SHADOW_LIMIT = 500
HEIGHT = 2.13                 # the rig's upright reference height; hunched it tops out at ~1.9 m
KS = HEIGHT / 2.3             # modelled in the Werewolf's frame (2.3 m), scaled at the end

C = K.palette(
    fur="#5a4636", fur_dark="#3e3025", fur_light="#78614c", skin="#b49a86", skin_sore="#a0705f",
    skin_pale="#c9b4a2", paw="#2e231b", claw="#d8cfb8", nose="#1c1512", gum="#5a2a2a", tooth="#ddd2b4",
    inner_ear="#6a4a40", blood="#5e1712", denim="#3a4a66", denim_light="#56698a", shirt="#a89c86",
    shirt_dark="#7d735f",
)
EYE = (1.0, 0.62, 0.06)       # glowing yellow-amber (the Werewolf's are red)

# The atlas (px): left and right limbs each have their own (they differ).
LAYOUT = {
    "torso": (0, 0, 256, 256), "head": (256, 0, 512, 144), "arm_L": (256, 144, 384, 400),
    "leg_L": (384, 144, 512, 400), "arm_R": (0, 256, 96, 400), "leg_R": (96, 256, 192, 400),
    "neck": (192, 256, 256, 400), "tail": (0, 400, 64, 512), "hand_L": (64, 400, 192, 464),
    "hand_R": (64, 464, 128, 512), "paw": (128, 464, 192, 512), "foot_R": (192, 400, 256, 464),
    "jaw": (192, 464, 256, 512), "scrap": (256, 400, 384, 512), "denim": (384, 400, 512, 512),
}

prof_ring, tangents, cone, resample, band, tuft = WW.prof_ring, WW.tangents, WW.cone, WW.resample, WW.band, WW.tuft


def surf(key, rings, top_first=True, seam=0.0):
    n = len(rings[0])
    us = [((j / n) + seam) % 1.0 for j in range(n)]
    return TK.Surface(LAYOUT[key], us, TK.ring_vs(rings, top_first))


def mange(cv, rect, seed, amount=0.35, blob=(5, 14), cols=None):
    """Bare, sore patches scattered over fur: each a ragged cluster of small blobs, thinning at its edge."""
    rng = np.random.default_rng(seed)
    x0, y0, x1, y1 = rect
    area = (x1 - x0) * (y1 - y0)
    for _ in range(max(1, int(area * amount / 1100))):
        cx, cy = rng.uniform(x0, x1), rng.uniform(y0, y1)
        R = rng.uniform(*blob) * 1.3
        for _ in range(int(R * 1.6)):
            d = abs(rng.normal(0, 0.5)) * R
            a = rng.uniform(0, 2 * math.pi)
            x, y = cx + math.cos(a) * d, cy + math.sin(a) * d * rng.uniform(0.5, 1.0)
            r = rng.uniform(1.2, 3.2) * (1.4 - d / R * 0.6)
            cv.ellipse(x, y, r, r * rng.uniform(0.5, 1.0), C["skin"], 0.9, soft=0.6, within=rect)
        if rng.random() < 0.5:
            cv.ellipse(cx, cy, R * 0.25, R * 0.18, C["skin_sore"], 0.6, soft=0.8, within=rect)


def bare(cv, rect, seed, tufts=0.5):
    """Pale skin with sore blotches and a few tufts of hair."""
    cv.rect(rect, C["skin"])
    cv.noise(rect, 0.05, cell=3, seed=seed)
    rng = np.random.default_rng(seed + 1)
    x0, y0, x1, y1 = rect
    for _ in range(int((x1 - x0) * (y1 - y0) / 500)):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        cv.ellipse(x, y, rng.uniform(3, 9), rng.uniform(2, 6), C["skin_sore"], 0.55, soft=0.8, within=rect)
        if rng.random() < 0.2:
            cv.ellipse(x, y, rng.uniform(2, 5), rng.uniform(2, 4), C["skin_pale"], 0.6, soft=0.8, within=rect)
    if tufts:
        for _ in range(int((x1 - x0) * (y1 - y0) * tufts / 900)):
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            cv.strokes((x - 6, y - 6, x + 6, y + 6), 10, 6, 1.2, (C["fur"], C["fur_dark"]), alpha=0.85,
                       seed=int(rng.integers(1 << 30)))


class Beast(WW.Beast):
    """The Werewolf's builder state, but modelled in the 2.3 m frame on a rig built at HEIGHT."""

    def H(self, n):
        return self.rig.data.bones[n].head_local / KS

    def T(self, n):
        return self.rig.data.bones[n].tail_local / KS


# ---- the skeleton's asymmetry -----------------------------------------------------------------

def reshape_rig(rig):
    """Move joints (no new bones): the left arm longer (it hangs nearly to the ground), the right arm a
    little shorter, the right leg plantigrade (a human knee, ankle and flat foot). Sockets and the IK
    controls follow."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones

    def stretch(chain, scales):
        """Lengthen each bone of a connected chain by its factor; everything below moves along. New
        positions are worked out first and set once (connected heads follow their parents' tails)."""
        names = [chain[0]] + [c.name for c in eb[chain[0]].children_recursive]
        pos = {n: [eb[n].head.copy(), eb[n].tail.copy()] for n in names}
        below = {n: {c.name for c in eb[n].children_recursive} for n in chain}
        for name, s in zip(chain, scales):
            h, t = pos[name]
            d = (t - h) * (s - 1.0)
            pos[name][1] = t + d
            for c in below[name]:
                pos[c][0] = pos[c][0] + d
                pos[c][1] = pos[c][1] + d
        for n in names:
            eb[n].head, eb[n].tail = pos[n]
        for n in names:
            assert (eb[n].head - pos[n][0]).length < 1e-5 and (eb[n].tail - pos[n][1]).length < 1e-5, n

    stretch(["upperarm_L", "forearm_L", "hand_L"], [1.18, 1.42, 1.5])
    stretch(["upperarm_R", "forearm_R", "hand_R"], [0.92, 0.9, 0.85])
    k = KS
    # A human right leg: knee forward, the ankle low, the foot flat.
    hip = eb["thigh_R"].head.copy()
    knee = Vector((-0.185, -0.11, 0.6)) * k
    ankle = Vector((-0.185, 0.03, 0.09)) * k
    ball = Vector((-0.185, -0.12, 0.025)) * k
    tip = Vector((-0.185, -0.2, 0.02)) * k
    eb["thigh_R"].tail = knee
    eb["shin_R"].head, eb["shin_R"].tail = knee, ankle
    eb["foot_R"].head, eb["foot_R"].tail = ankle, ball
    eb["toe_R"].head, eb["toe_R"].tail = ball, tip
    for n in ("thigh_R", "shin_R", "foot_R", "toe_R"):
        eb[n].roll = 0.0
    if "ik_foot_R" in eb:
        eb["ik_foot_R"].head, eb["ik_foot_R"].tail = ankle.copy(), ball.copy()
    if "pole_shin_R" in eb:
        eb["pole_shin_R"].head = knee + Vector((0, -0.5 * k, 0))
        eb["pole_shin_R"].tail = eb["pole_shin_R"].head + Vector((0, 0, 0.1 * k))
    del hip
    bpy.ops.object.mode_set(mode="OBJECT")


# ---- the body --------------------------------------------------------------------------------

def build_body(w):
    B, cv = w.B, w.f.cv

    # -- torso: the Werewolf's hunched trunk, narrower, twisted, with a hump on the left shoulder -----
    keys = [  # centre y, z, half-width, front depth, back depth
        (0.07, 0.9, 0.16, 0.115, 0.13), (0.065, 0.98, 0.19, 0.13, 0.145), (0.05, 1.06, 0.19, 0.13, 0.145),
        (0.04, 1.11, 0.185, 0.135, 0.14), (0.02, 1.2, 0.19, 0.145, 0.14), (-0.01, 1.32, 0.225, 0.17, 0.16),
        (-0.05, 1.44, 0.27, 0.195, 0.185), (-0.09, 1.54, 0.3, 0.2, 0.215), (-0.13, 1.63, 0.31, 0.185, 0.245),
        (-0.18, 1.71, 0.27, 0.16, 0.23), (-0.22, 1.77, 0.18, 0.12, 0.17),
    ]
    rows = resample(keys, 25)
    N = 28

    def twist(z):                       # the spine bends to the left as it rises
        return 0.035 * max(0.0, min(1.0, (z - 1.05) / 0.65))

    centres = [Vector((twist(z), y, z)) for y, z, *_ in rows]
    axes = tangents(centres)
    rings = []
    for i, ((y, z, W, df, db), c, ax) in enumerate(zip(rows, centres, axes)):
        def bump(j, i=i, z=z):
            b = 0.0
            hz = math.exp(-((z - 1.6) / 0.11) ** 2)     # the hump: the left back, high
            if 8 <= j <= 13:
                b += 0.32 * hz * math.sin(math.pi * (j - 7) / 7)
            if 17 <= j <= 22:                            # the right side wasted, a little sunken
                b -= 0.06 * max(0.0, min(1.0, (z - 1.2) / 0.3))
            if j == 14 and z > 1.3:
                b += 0.07 if i % 3 == 0 else 0.0         # a ragged line of hackles
            if 8 <= j <= 13 and z > 1.2 and (i + j) % 3 == 0:
                b += 0.04                                # shaggy left flank
            return b
        rings.append(prof_ring(c, ax, W, df, db, N, bump=bump))
    s = surf("torso", rings, top_first=False)
    B.loft_tex(rings, "torso", s, cap0=C["denim"])
    x0, y0, x1, y1 = s.rect
    TK.fur(cv, s.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=1, length=9)
    zs = [r[1] for r in rows]
    vz = lambda z: float(np.interp(z, zs, s.vs))  # noqa: E731
    rng = np.random.default_rng(2)
    # Bare skin: the belly and the front of the right side (u from 0.55 to 1 is the figure's right,
    # 0 the front centre), with a ragged edge; patches elsewhere.
    for k in range(0, int(s.w), 3):
        u = k / s.w
        if u > 0.62 or u < 0.08:
            top = vz(1.62 if u > 0.75 else 1.42) + rng.uniform(-0.05, 0.05)
            cv.rect((x0 + k, y0 + (y1 - y0) * top, x0 + k + 3, y1), C["skin"], 0.97)
        elif u < 0.14:
            top = vz(1.25) + rng.uniform(-0.06, 0.06)
            cv.rect((x0 + k, y0 + (y1 - y0) * top, x0 + k + 3, y1), C["skin"], 0.9)
    mange(cv, (x0 + s.w * 0.15, y0, x0 + s.w * 0.62, y1), seed=3, amount=0.25)
    for _ in range(40):                                  # sore blotches and ribs on the bare skin
        x, y = rng.uniform(x0 + s.w * 0.64, x1), rng.uniform(y0 + (y1 - y0) * vz(1.5), y1)
        cv.ellipse(x, y, rng.uniform(3, 8), rng.uniform(2, 5), C["skin_sore"], 0.6, soft=0.8, within=s.rect)
    for zr in (1.36, 1.31, 1.26, 1.21):
        yr = y0 + (y1 - y0) * vz(zr)
        cv.line(x0 + s.w * 0.68, yr, x0 + s.w * 0.86, yr + 3, 1.5, C["skin_sore"], 0.6, within=s.rect)
    for k in range(int(s.w * 0.62), int(s.w), 9):          # tufts left on the bare skin
        cv.strokes((x0 + k, y0 + (y1 - y0) * vz(1.55), x0 + k + 6, y0 + (y1 - y0) * vz(1.45)), 6, 6, 1.2,
                   (C["fur"],), alpha=0.9, seed=k)
    dn = band(s, vz(1.1), vz(0.9))                       # the torn jeans' waist (the belt-line remains)
    TK.denim(cv, dn, C["denim"], C["denim_light"], seed=4)
    for k in range(int(s.w / 4)):
        x = x0 + k * 4
        cv.rect((x, dn[1] - rng.uniform(0, 10), x + 4, dn[1] + 1), C["denim"], 0.9)

    # Tufts: hackles and the left shoulder's mane; almost none on the right.
    for zt in (1.3, 1.38, 1.46, 1.55, 1.62, 1.7):
        i0 = min(range(len(rows)), key=lambda i: abs(rows[i][1] - zt))
        p0 = rings[i0][14]
        tuft(w, p0, (p0 - centres[i0]).normalized(), 0.08, 0.04, C["fur_dark"], "torso", back=(0, 0.05, 0.03))
    for zt, jj in ((1.66, 10), (1.6, 11), (1.55, 9), (1.5, 12), (1.42, 9), (1.33, 8)):
        i0 = min(range(len(rows)), key=lambda i: abs(rows[i][1] - zt))
        p0 = rings[i0][jj]
        tuft(w, p0, (p0 - centres[i0]).normalized(), 0.08, 0.045, C["fur"], "torso", back=(0, 0.04, -0.02))
    i0 = min(range(len(rows)), key=lambda i: abs(rows[i][1] - 1.5))
    p0 = rings[i0][20]
    tuft(w, p0, (p0 - centres[i0]).normalized(), 0.05, 0.03, C["fur_dark"], "torso")

    # -- neck and a sparse, uneven ruff --------------------------------------------------------
    nrows = [((0.03, -0.2, 1.71), 0.16, 0.15, 0.18, 0.0), ((0.03, -0.25, 1.76), 0.165, 0.15, 0.17, 0.06),
             ((0.025, -0.29, 1.8), 0.15, 0.13, 0.15, 0.08), ((0.02, -0.33, 1.83), 0.125, 0.11, 0.13, 0.04),
             ((0.015, -0.35, 1.85), 0.11, 0.1, 0.12, 0.0)]
    nc = [Vector(c) for c, *_ in nrows]
    nr = [prof_ring(c, ax, W, df, db, 20, bump=lambda j, b=b: b if j % 3 == 0 else -b * 0.3)
          for (c0, W, df, db, b), c, ax in zip(nrows, nc, tangents(nc))]
    sn = surf("neck", nr)
    B.loft_tex(nr, "neck", sn)
    TK.fur(cv, sn.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=5, length=7)
    mange(cv, sn.rect, seed=6, amount=0.4)
    for k in (0, 1, 2, 4, 5, 7, 8, 11, 13):               # gaps where the ruff fell out
        a = 2 * math.pi * k / 14
        base = Vector((0.03, -0.26, 1.76)) + Vector((math.sin(a) * 0.16, 0, math.cos(a) * 0.14))
        ln = 0.06 + 0.05 * ((k * 7) % 3) / 2
        tuft(w, base, (math.sin(a), 0.5, math.cos(a)), ln, 0.045, C["fur_dark"] if k % 2 else C["fur"],
             "neck", back=(0, 0.05, 0))

    # -- head: thrust forward, canted, a short half-formed muzzle ---------------------------------
    O = Vector((0.02, -0.38, 1.87))
    fwd = Vector((0.08, -1, -0.2)).normalized()
    up0 = Vector((0, -0.2, 1)).normalized()
    up0 = (up0 - up0.dot(fwd) * fwd).normalized()
    side0 = up0.cross(fwd).normalized() * -1            # +X-ish
    roll = math.radians(14)                              # canted: the head tips onto its right side
    side = side0 * math.cos(roll) + up0 * math.sin(roll)
    up = up0 * math.cos(roll) - side0 * math.sin(roll)

    def hp(d, x, z):
        return O + fwd * d + side * x + up * z

    heads = [  # d, half-width, top, bottom
        (-0.08, 0.075, 0.06, -0.065), (-0.04, 0.105, 0.088, -0.085), (0.0, 0.125, 0.1, -0.095),
        (0.04, 0.132, 0.102, -0.093), (0.08, 0.126, 0.093, -0.083), (0.115, 0.108, 0.075, -0.064),
        (0.145, 0.088, 0.062, -0.052), (0.18, 0.078, 0.054, -0.046), (0.21, 0.068, 0.047, -0.042),
        (0.235, 0.044, 0.032, -0.03),
    ]
    prof = [(0, 1), (0.3, 0.985), (0.58, 0.9), (0.8, 0.74), (0.95, 0.5), (1, 0.2), (0.98, -0.1), (0.9, -0.42),
            (0.72, -0.78), (0, -1.0), (-0.72, -0.78), (-0.9, -0.42), (-0.98, -0.1), (-1, 0.2), (-0.95, 0.5),
            (-0.8, 0.74), (-0.58, 0.9), (-0.3, 0.985)]
    heads = resample(heads, 14)
    hrings = []
    for d, hw, top, bot in heads:
        lump = 1.0 + 0.06 * math.exp(-((d - 0.02) / 0.05) ** 2)       # a lumpy brow on the left
        hrings.append([hp(d, hw * px * (lump if px > 0.3 else 1.0), (top if pz > 0 else -bot) * pz)
                       for px, pz in prof])
    sh = surf("head", hrings, seam=0.5)
    B.loft_tex(hrings, "head", sh, cap0=C["fur"], cap1=C["nose"])
    TK.fur(cv, sh.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=7, length=6, angle=0)
    hx0, hy0, hx1, hy1 = sh.rect
    mange(cv, (hx0, hy0 + (hy1 - hy0) * 0.25, hx1, hy1), seed=8, amount=0.18, blob=(4, 9))
    cv.rect((hx0, hy0 + (hy1 - hy0) * sh.vs[7], hx1, hy1), C["skin_sore"], 0.5)    # the bare muzzle
    cv.rect((hx0 + (hx1 - hx0) * 0.3, hy0 + (hy1 - hy0) * sh.vs[12], hx0 + (hx1 - hx0) * 0.7, hy1), C["nose"])
    for xa, xb in ((hx0, hx0 + (hx1 - hx0) * 0.07), (hx1 - (hx1 - hx0) * 0.07, hx1)):
        cv.rect((xa, hy0 + (hy1 - hy0) * sh.vs[6], xb, hy1), C["gum"])
    for u in (0.38, 0.62):
        xb, _ = sh.px(u, 0)
        cv.ellipse(xb, hy0 + (hy1 - hy0) * sh.vs[6], 12, 4, C["fur_dark"], 0.8, soft=0.8, within=sh.rect)

    for sx in (1, -1):                                   # glowing eyes, the left one higher and larger
        big = 1.15 if sx > 0 else 0.9
        c = hp(0.115, sx * 0.062, 0.055 + (0.008 if sx > 0 else -0.004))
        n = (fwd * 0.75 + side * sx * 0.5 + up * 0.35).normalized()
        c = c + n * 0.011
        a = (up - up.dot(n) * n).normalized() * 0.017 * big
        b = n.cross(a).normalized() * 0.026 * big
        ids = B.ring([c + a, c + b, c - a, c - b], "head")
        tip = B.ring([c + n * 0.009], "head")[0]
        for j in range(4):
            B.face((ids[j], ids[(j + 1) % 4], tip), C["fur_dark"])
            w.glow.add(len(B.faces) - 1)
        base = hp(-0.01, sx * 0.085, 0.075)              # ears: the left one whole, the right torn short
        ln = 1.0 if sx > 0 else 0.55
        tip_e = base + (up * 0.11 - fwd * 0.06 + side * sx * 0.05) * ln
        cone(w, base, tip_e, 0.048, C["fur_dark"], "head", sides=5, ref=fwd)
        if sx > 0:
            cone(w, base + fwd * 0.012, base + (tip_e - base) * 0.7 + fwd * 0.012, 0.026, C["inner_ear"], "head",
                 sides=3, ref=fwd)
        b0 = hp(0.0, sx * 0.12, -0.04)                   # a tuft at the cheek
        cone(w, b0, b0 + side * sx * 0.05 - fwd * 0.08 - up * 0.02, 0.03, C["fur_light"], "head", sides=4, ref=fwd)
    for dd, xx, ln in ((0.2, 0.035, 0.04), (0.17, 0.05, 0.02), (0.185, -0.042, 0.028), (0.15, -0.055, 0.035)):
        b0 = hp(dd, xx, -0.03)                           # uneven upper teeth
        cone(w, b0, b0 - up * ln + fwd * 0.004 + side * 0.004, 0.007, C["tooth"], "head")

    # -- the lower jaw: out of line (shifted to its left and twisted) ------------------------------
    joff = side * 0.014
    jaw = [(0.03, 0.09, -0.068, -0.122), (0.08, 0.082, -0.062, -0.112), (0.13, 0.07, -0.052, -0.096),
           (0.18, 0.058, -0.042, -0.08), (0.215, 0.046, -0.036, -0.066), (0.232, 0.026, -0.036, -0.054)]
    jaw = resample(jaw, 8)
    jprof = [(-1, 1), (-0.5, 1.05), (0.5, 1.05), (1, 1), (0.92, 0.3), (0.6, -0.4), (0, -0.6), (-0.6, -0.4),
             (-0.92, 0.3)]
    jr = []
    for d, hw, top, bot in jaw:
        tw = (d - 0.03) * 0.12                            # the twist grows towards the chin
        jr.append([hp(d, hw * px, top if pz >= 1 else bot + (top - bot) * (pz + 0.6) / 1.6) + joff + side * tw
                   for px, pz in jprof])
    sj = surf("jaw", jr)
    B.loft_tex(jr, "jaw", sj, cap0=C["fur"], cap1=C["gum"])
    TK.fur(cv, sj.rect, C["skin_sore"], C["fur_dark"], C["fur"], seed=9, length=5, angle=0)
    x0, y0, x1, y1 = sj.rect
    cv.rect((x0, y0, x0 + (x1 - x0) * 0.35, y1), C["gum"])
    for xx, ln in ((0.032, 0.03), (-0.024, 0.018), (-0.04, 0.026)):
        b0 = hp(0.19, xx, -0.036) + joff + side * 0.02
        cone(w, b0, b0 + up * ln, 0.006, C["tooth"], "jaw")

    # -- the swollen left arm ------------------------------------------------------------------
    J, E, Wr, Tp = w.H("upperarm_L"), w.H("forearm_L"), w.H("hand_L"), w.T("hand_L")
    du, df_ = (E - J).normalized(), (Wr - E).normalized()
    # A heavy shoulder cap, a bicep bulging forward, a knotted elbow, a forearm swelling towards the top,
    # a thick wrist. (ry: across the arm's front-back, rp: side to side.)
    stops = [(J - du * 0.08, du, 0.2, 0.2), (J + du * 0.04, du, 0.225, 0.215),
             (J + (E - J) * 0.22, du, 0.19, 0.175), (J + (E - J) * 0.45, du, 0.215, 0.17),
             (J + (E - J) * 0.68, du, 0.2, 0.155), (J + (E - J) * 0.88, du, 0.14, 0.125),
             (E - du * 0.02, du, 0.12, 0.115), (E + df_ * 0.04, df_, 0.135, 0.125),
             (E + (Wr - E) * 0.2, df_, 0.18, 0.16), (E + (Wr - E) * 0.4, df_, 0.175, 0.15),
             (E + (Wr - E) * 0.62, df_, 0.14, 0.12), (E + (Wr - E) * 0.85, df_, 0.105, 0.092),
             (Wr + df_ * 0.01, df_, 0.1, 0.09)]
    stops = resample(stops, 19)
    rings = []
    for i, (p, ax, ry, rp) in enumerate(stops):
        r = tube_ring(p, ax, Vector((0, 0, 1)), rp, ry, 16)
        r = [p + (q - p) * (1.0 + 0.06 * math.sin(3 * j + i * 1.7)) for j, q in enumerate(r)]   # knotted
        rings.append(r)
    sa = surf("arm_L", rings, seam=0.5)
    B.loft_tex(rings, "arm_L", sa)
    TK.fur(cv, sa.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=10, length=9)
    mange(cv, sa.rect, seed=11, amount=0.12)
    ax0, ay0, ax1, ay1 = sa.rect
    for k in range(0, int(ax1 - ax0), 6):                # veins over the swollen forearm, where it's bare
        if k % 18 == 0:
            cv.line(ax0 + k, ay0 + (ay1 - ay0) * 0.45, ax0 + k + 4, ay0 + (ay1 - ay0) * 0.8, 1.2, C["skin_sore"], 0.6,
                    within=sa.rect)
    for t, ln in ((0.3, 0.1), (0.55, 0.09)):
        p = J + (E - J) * t
        outv = Vector((0.6, 0.6, 0.2))
        tuft(w, p + outv.normalized() * 0.11, outv, ln, 0.05, C["fur_dark"], "arm_L", back=(0, 0.03, 0.03))
    tuft(w, E + Vector((0, 0.05, 0.02)), (0.4, 1, 0.3), 0.12, 0.055, C["fur_dark"], "arm_L")
    for t, a in ((0.35, 0.0), (0.55, 0.9), (0.7, -0.6)):
        p = E + (Wr - E) * t
        outv = Vector((math.cos(a), 0.5 + 0.4 * math.sin(a), 0.1))
        tuft(w, p + outv.normalized() * 0.1, outv, 0.08, 0.04, C["fur"], "arm_L", back=(0, 0.02, 0.03))

    dh = (Tp - Wr).normalized()
    across = Vector((0, -1, 0))
    across = (across - across.dot(dh) * dh).normalized()
    hand = resample([(-0.01, 0.085, 0.055), (0.04, 0.1, 0.06), (0.09, 0.11, 0.062), (0.14, 0.11, 0.058),
                     (0.19, 0.1, 0.048), (0.23, 0.08, 0.036)], 9)
    hr = [tube_ring(Wr + dh * d, dh, across, wd, th, 12) for d, wd, th in hand]
    shd = surf("hand_L", hr)
    B.loft_tex(hr, "hand_L", shd, cap1=C["paw"])
    cv.rect(LAYOUT["hand_L"], C["paw"])
    cv.strokes(LAYOUT["hand_L"], 140, 8, 1.6, (C["fur_dark"], C["fur"]), alpha=0.7, seed=12, angle=0)
    thick = dh.cross(across).normalized()
    for k in range(4):                                   # long claws
        b0 = Wr + dh * 0.22 + across * (-0.075 + 0.05 * k)
        cone(w, b0, b0 + dh * (0.15 + 0.02 * (k % 2)) - thick * 0.05, 0.017, C["claw"], "hand_L")
    b0 = Wr + dh * 0.08 + across * 0.1
    cone(w, b0, b0 + across * 0.08 + dh * 0.06, 0.019, C["claw"], "hand_L")

    # -- the withered right arm: thin, bony, nearly bare, a strip of shirt round it ------------------
    J, E, Wr, Tp = w.H("upperarm_R"), w.H("forearm_R"), w.H("hand_R"), w.T("hand_R")
    du, df_ = (E - J).normalized(), (Wr - E).normalized()
    stops = [(J - du * 0.06, du, 0.105, 0.1), (J + du * 0.04, du, 0.085, 0.08),
             (J + (E - J) * 0.4, du, 0.06, 0.056), (J + (E - J) * 0.8, du, 0.05, 0.047),
             (E, du, 0.055, 0.052), (E + (Wr - E) * 0.3, df_, 0.046, 0.042),
             (E + (Wr - E) * 0.7, df_, 0.038, 0.034), (Wr + df_ * 0.01, df_, 0.034, 0.03)]
    stops = resample(stops, 12)
    rings = [tube_ring(p, ax, Vector((0, 0, 1)), rp, ry, 10) for p, ax, ry, rp in stops]
    sr = surf("arm_R", rings, seam=0.5)
    B.loft_tex(rings, "arm_R", sr)
    bare(cv, sr.rect, seed=13, tufts=0.4)
    rx0, ry0, rx1, ry1 = sr.rect
    ys = ry0 + (ry1 - ry0) * sr.vs[3]                     # the shirt strip, above the elbow
    cv.rect((rx0, ys - 10, rx1, ys + 12), C["shirt"])
    cv.strokes((rx0, ys - 10, rx1, ys + 12), 30, 6, 1.1, (C["shirt_dark"],), alpha=0.6, seed=14)
    for k in range(0, int(rx1 - rx0), 3):
        cv.rect((rx0 + k, ys + 12, rx0 + k + 3, ys + 12 + rng.uniform(0, 8)), C["shirt"], 0.9)
    cv.rect((rx0, ry0, rx1, ry0 + (ry1 - ry0) * 0.12), C["fur"], 0.8)        # fur only at the shoulder
    for t in (0.35, 0.6):
        p = J + (E - J) * t
        tuft(w, p + Vector((-0.04, 0.03, 0)), (-0.5, 0.6, 0), 0.04, 0.02, C["fur_dark"], "arm_R")
    dh = (Tp - Wr).normalized()
    across = Vector((0, -1, 0))
    across = (across - across.dot(dh) * dh).normalized()
    hand = resample([(-0.005, 0.04, 0.026), (0.04, 0.05, 0.026), (0.09, 0.048, 0.022), (0.13, 0.036, 0.016)], 5)
    hr = [tube_ring(Wr + dh * d, dh, across, wd, th, 8) for d, wd, th in hand]
    shr = surf("hand_R", hr)
    B.loft_tex(hr, "hand_R", shr, cap1=C["skin_sore"])
    bare(cv, LAYOUT["hand_R"], seed=15, tufts=0)
    thick = dh.cross(across).normalized()
    for k in range(3):                                   # small, curled claws
        b0 = Wr + dh * 0.125 + across * (-0.025 + 0.025 * k)
        cone(w, b0, b0 + dh * 0.035 + thick * 0.025, 0.008, C["claw"], "hand_R")

    # -- the left leg: a digitigrade wolf leg on a paw (the Werewolf's, a little leaner) -----------
    hip, knee, hock, ball, tip = (w.H("thigh_L"), w.H("shin_L"), w.H("foot_L"), w.H("toe_L"), w.T("toe_L"))
    path = [(hip + Vector((0, 0, 0.06)), 0.165, 0.155), (hip + (knee - hip) * 0.2, 0.175, 0.16),
            (hip + (knee - hip) * 0.42, 0.168, 0.15), (hip + (knee - hip) * 0.64, 0.145, 0.128),
            (knee + (hip - knee) * 0.14, 0.112, 0.1), (knee, 0.098, 0.088),
            (knee + (hock - knee) * 0.18, 0.092, 0.08), (knee + (hock - knee) * 0.4, 0.082, 0.072),
            (knee + (hock - knee) * 0.65, 0.07, 0.063), (hock + (knee - hock) * 0.08, 0.06, 0.054),
            (hock, 0.065, 0.052), (hock + (ball - hock) * 0.3, 0.052, 0.047),
            (hock + (ball - hock) * 0.65, 0.047, 0.043), (ball + Vector((0, 0.015, 0.012)), 0.05, 0.047)]
    path = resample(path, 17)
    pts = [p for p, *_ in path]
    rings = []
    for i, ((p, ru, rw), t) in enumerate(zip(path, tangents(pts))):
        r = tube_ring(p, t, Vector((1, 0, 0)), ru, rw, 14)
        if i in (4, 8, 11):
            r = [p + (q - p) * (1.12 if j % 2 else 1.0) for j, q in enumerate(r)]
        rings.append(r)
    sl = surf("leg_L", rings, seam=0.5)
    B.loft_tex(rings, "leg_L", sl)
    TK.fur(cv, sl.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=16, length=9)
    mange(cv, sl.rect, seed=17, amount=0.15)
    for p0, outv in ((knee + (hock - knee) * 0.3, (0.3, 1, 0.1)), (hock + Vector((0, 0.05, 0.02)), (0, 1, 0.3)),
                     (hip + (knee - hip) * 0.5, (1, 0.3, 0))):
        tuft(w, p0 + Vector(outv).normalized() * 0.06, outv, 0.07, 0.04, C["fur_dark"], "leg_L", back=(0, 0.02, -0.03))
    dp = tip - ball
    dp.z = 0
    dp.normalize()
    paw = resample([(-0.02, 0.064, 0.075), (0.04, 0.075, 0.066), (0.1, 0.077, 0.055), (0.16, 0.07, 0.042),
                    (0.2, 0.05, 0.028)], 7)
    pr = []
    for d, wd, h in paw:
        c = Vector((ball.x, ball.y, 0)) + dp * d
        pr.append([c + Vector(q) for q in ((wd, 0, 0.0), (wd, 0, h * 0.6), (wd * 0.6, 0, h), (0, 0, h * 1.05),
                                           (-wd * 0.6, 0, h), (-wd, 0, h * 0.6), (-wd, 0, 0.0))])
    sp = surf("paw", pr)
    B.loft_tex(pr, "paw_L", sp, cap0=C["paw"], cap1=C["paw"])
    cv.rect(LAYOUT["paw"], C["paw"])
    cv.strokes(LAYOUT["paw"], 80, 5, 1.2, (C["fur_dark"],), alpha=0.6, seed=18, angle=0)
    for k in range(4):
        b0 = Vector((ball.x - 0.048 + 0.032 * k, ball.y, 0.014)) + dp * 0.19
        cone(w, b0, b0 + dp * 0.06 - Vector((0, 0, 0.013)), 0.011, C["claw"], "paw_L")

    # -- the right leg: thinner, human, the torn jeans hanging off it, a bare foot -----------------
    hip, knee, ankle, ball, tip = (w.H("thigh_R"), w.H("shin_R"), w.H("foot_R"), w.H("toe_R"), w.T("toe_R"))
    path = [(hip + Vector((0, 0, 0.05)), 0.14, 0.13), (hip + (knee - hip) * 0.25, 0.13, 0.12),
            (hip + (knee - hip) * 0.55, 0.11, 0.1), (hip + (knee - hip) * 0.85, 0.085, 0.078),
            (knee, 0.075, 0.07), (knee + (ankle - knee) * 0.2, 0.07, 0.064),
            (knee + (ankle - knee) * 0.45, 0.06, 0.055), (knee + (ankle - knee) * 0.75, 0.045, 0.042),
            (ankle + Vector((0, 0, 0.02)), 0.04, 0.038)]
    path = resample(path, 13)
    pts = [p for p, *_ in path]
    rings = []
    for i, ((p, ru, rw), t) in enumerate(zip(path, tangents(pts))):
        r = tube_ring(p, t, Vector((-1, 0, 0)), ru, rw, 12)
        if i <= 7 and i % 2 == 1:                         # the torn denim stands off the leg, ragged
            r = [p + (q - p) * (1.14 if j % 3 else 1.04) for j, q in enumerate(r)]
        rings.append(r)
    slr = surf("leg_R", rings, seam=0.5)
    B.loft_tex(rings, "leg_R", slr)
    lx0, ly0, lx1, ly1 = slr.rect
    bare(cv, slr.rect, seed=19, tufts=0.6)
    yd = ly0 + (ly1 - ly0) * slr.vs[8]                   # the jeans end ragged below the knee
    TK.denim(cv, (lx0, ly0, lx1, yd), C["denim"], C["denim_light"], seed=20)
    for k in range(0, int(lx1 - lx0), 3):
        ln = rng.uniform(0, 16)
        cv.rect((lx0 + k, yd, lx0 + k + 3, yd + ln), C["denim"], 0.9)
        if rng.random() < 0.4:
            cv.line(lx0 + k + 1, yd + ln, lx0 + k + 1, yd + ln + rng.uniform(4, 10), 1, C["shirt"], 0.8)
    for xx in (0.3, 0.7):                                # holes in the denim, skin showing through
        cv.ellipse(lx0 + (lx1 - lx0) * xx, ly0 + (ly1 - ly0) * 0.35, 8, 6, C["skin"], 0.95, within=slr.rect)
    df = tip - ankle
    df.z = 0
    df.normalize()
    foot = resample([(-0.06, 0.042, 0.07), (0.0, 0.048, 0.065), (0.08, 0.05, 0.045), (0.15, 0.048, 0.032),
                     (0.2, 0.042, 0.024), (0.24, 0.03, 0.016)], 7)
    fr = []
    for d, wd, h in foot:
        c = Vector((ankle.x, ankle.y, 0)) + df * d
        fr.append([c + Vector(q) for q in ((wd, 0, 0.0), (wd, 0, h * 0.6), (wd * 0.6, 0, h), (0, 0, h * 1.05),
                                           (-wd * 0.6, 0, h), (-wd, 0, h * 0.6), (-wd, 0, 0.0))])
    sfr = surf("foot_R", fr)
    B.loft_tex(fr, "foot_R", sfr, cap0=C["skin"], cap1=C["skin_sore"])
    bare(cv, LAYOUT["foot_R"], seed=21, tufts=0)
    cv.rect((LAYOUT["foot_R"][0], LAYOUT["foot_R"][3] - 10, LAYOUT["foot_R"][2], LAYOUT["foot_R"][3]),
            C["paw"], 0.6)                                # filthy toes
    for k in range(3):
        b0 = Vector((ankle.x - 0.025 + 0.025 * k, ankle.y, 0.01)) + df * 0.235
        cone(w, b0, b0 + df * 0.03 - Vector((0, 0, 0.006)), 0.008, C["claw"], "foot_R")

    # -- a stub of a tail, thin and mangy ----------------------------------------------------------
    tp = [w.H("tail_1") + Vector((0, -0.04, 0.02)), w.H("tail_1"), (w.H("tail_1") + w.H("tail_2")) / 2,
          w.H("tail_2"), w.H("tail_2") + (w.T("tail_2") - w.H("tail_2")) * 0.6]
    trad = [0.05, 0.055, 0.05, 0.04, 0.012]
    trs = []
    for i, (p, r, t) in enumerate(zip(tp, trad, tangents(tp))):
        ring = tube_ring(p, t, Vector((0, 0, 1)), r, r * 0.9, 8)
        if 1 <= i <= 3:
            ring = [p + (q - p) * (1.2 if (j + i) % 3 == 0 else 0.95) for j, q in enumerate(ring)]
        trs.append(ring)
    st = surf("tail", trs)
    B.loft_tex(trs, "tail", st, cap1=C["fur_dark"])
    TK.fur(cv, st.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=22, length=10)
    mange(cv, st.rect, seed=23, amount=0.4)

    # -- a strip of shirt hanging off the withered arm's shoulder --------------------------------
    sc = LAYOUT["scrap"]
    cv.rect(sc, C["shirt"])
    cv.strokes(sc, 60, 8, 1.3, (C["shirt_dark"],), alpha=0.5, seed=24)
    cv.noise(sc, 0.08, cell=3, seed=25)
    path = [((-0.2, -0.1, 1.7), (0.3, 1, 0)), ((-0.24, -0.16, 1.6), (0.3, 1, 0)),
            ((-0.26, -0.2, 1.5), (0.3, 1, 0)), ((-0.25, -0.22, 1.42), (0.3, 1, 0))]
    wdt = (0.06, 0.055, 0.045, 0.02)
    srings = []
    for k, (p, axis_w) in enumerate(path):
        p = Vector(p)
        a = Vector(axis_w).normalized() * wdt[k]
        nrm = Vector((0, 0, 1)).cross(a).normalized() * 0.012
        srings.append([p - a, p + a, p + a + nrm, p - a + nrm])
    ss = TK.Surface(sc, [0, 0.45, 0.5, 0.95], TK.ring_vs(srings, True))
    B.loft_tex(srings, "scrap_chest", ss, cap0=C["shirt"], cap1=C["shirt_dark"])

    cv.rect(LAYOUT["denim"], C["denim"])
    return w


# ---- skinning --------------------------------------------------------------------------------

def allowed(tag, s):
    if tag == "head":
        return ["head"]
    if tag == "jaw":
        return ["jaw"]
    if tag == "neck":
        return ["chest", "neck", "head"]
    if tag == "torso":
        return ["hips", "spine", "chest", "neck", "shoulder_L", "shoulder_R", "thigh_L", "thigh_R"]
    if tag.startswith("arm_"):
        x = tag[-1]
        return ["chest", f"shoulder_{x}", f"upperarm_{x}", f"forearm_{x}", f"hand_{x}"]
    if tag.startswith("hand_"):
        x = tag[-1]
        return [f"forearm_{x}", f"hand_{x}"]
    if tag.startswith("leg_"):
        x = tag[-1]
        return ["hips", f"thigh_{x}", f"shin_{x}", f"foot_{x}", f"toe_{x}"]
    if tag in ("paw_L", "foot_R"):
        x = tag[-1]
        return [f"foot_{x}", f"toe_{x}"]
    if tag == "tail":
        return ["hips", "tail_1", "tail_2", "tail_3"]
    if tag == "scrap_chest":
        return ["chest", "shoulder_R", "upperarm_R"]
    raise ValueError(tag)


SHADOW_W = {"hips": 0.17, "spine": 0.17, "chest": 0.23, "neck": 0.1, "head": 0.09, "jaw": 0.045,
            "upperarm": 0.1, "forearm": 0.09, "hand": 0.07, "thigh": 0.11, "shin": 0.065, "foot": 0.045,
            "toe": 0.05, "tail": 0.045}


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("digitigrade", name="malformed-werewolf", height=HEIGHT,
                         clips=["Vicious Pursuit", "Terrifying Howl", "Lick Wounds", "Leap"])
    reshape_rig(rig)
    coll = rig.users_collection[0]
    w = build_body(Beast(rig))
    body = TK.make_textured_mesh(w.B, coll, KS, "malformed_werewolf_colour", w.f.cv)
    glow = bpy.data.materials.new("eyes_glow")
    bsdf = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*EYE, 1)
    bsdf.inputs["Emission Color"].default_value = (*EYE, 1)
    bsdf.inputs["Emission Strength"].default_value = 2.0
    body.data.materials.append(glow)
    for i in w.glow:
        body.data.polygons[i].material_index = 1
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    shadow = WW.make_shadow(rig, coll, SHADOW_W)
    st = sum(len(p.vertices) - 2 for p in shadow.data.polygons)
    print(f"BODY malformed-werewolf: {len(body.data.vertices)} verts, {tris} triangles; shadow {st}")
    if tris > TRI_LIMIT or st > SHADOW_LIMIT:
        raise SystemExit("over budget")
    WW.skin(rig, body, w.B.tags, allowed)
    make_malformed_anims.animate(rig)
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="figure")
    bpy.context.scene.frame_set(1)
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    print(f"SAVED {os.path.abspath(blend)} ({os.path.getsize(blend)} bytes)")
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in coll.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_figure(os.path.abspath(glb))
    print(f"EXPORTED {os.path.abspath(glb)} ({os.path.getsize(glb)} bytes)")
    return rig, body


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_malformed_werewolf.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
