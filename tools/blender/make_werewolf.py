"""Midnight Shift: the Werewolf (Blender 5.3), built to docs/CHARACTER_RIGS.md (monster).

A head taller than the investigators and far bulkier: ~2.05 m to the top of the head while hunched (2.3 m
if it stood straight), shoulders humped, head thrust forward, long arms ending in clawed hands. Dark grey
fur with hackles down the spine and a ruff, glowing red eyes, a wolf's muzzle with fangs and blood caked
round the jaws and on the hands. Digitigrade dog legs (knee forward, hock back, walking on the paws) and
a bushy tail. Torn remains of the man it was: denim cut-offs ripped at the thighs with a belt, a strip of
denim clinging round one shin, the shreds of a dirty white shirt round the collar and arms and hanging off
the body in strips.

  - rig: make_rig.py `digitigrade` plan (the biped's 30 bones on dog legs), clips Vicious_Pursuit,
    Terrifying_Howl, Lick_Wounds from the card;
  - `body`: one flat-shaded mesh, colours in `Col`, plus a second, glowing material for the eyes;
  - `shadow`: a blocky stand-in (required over 2,500 triangles);
  - skinning: automatic weights, then limited part by part to the bones that part belongs to;
  - clips: make_beast_anims.py (hunched, canine motion);
  - Collection Exporter to public/models/monsters/werewolf.glb.

  blender --background --factory-startup --python make_werewolf.py -- [--blend ...] [--glb ...]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_beast_anims  # noqa: E402
import make_rig  # noqa: E402
from make_grunge import _se, tube_ring  # noqa: E402

REPO = K.REPO
BLEND = os.path.join(HERE, "models", "werewolf.blend")
GLB = os.path.join(REPO, "public", "models", "monsters", "werewolf.glb")
TRI_LIMIT = 6000
SHADOW_LIMIT = 500

C = K.palette(
    fur="#3d3d42", fur_dark="#2a2a2e", fur_light="#57575d", belly="#4b4b51", muzzle="#2b2b2e",
    nose="#121214", inner_ear="#4a3434", gum="#4a1416", fang="#e6dfcc", claw="#cfc3a6",
    blood="#5e1712", blood_dark="#3b0e0b",
    shirt="#bfb6a2", shirt_dark="#8f8775", denim="#34445f", denim_light="#4f6383",
    belt="#4a3020", buckle="#9c8650",
)
EYE = (1.0, 0.04, 0.02)            # glowing red (linear-ish; the game draws it unlit)


class Beast:
    def __init__(self, rig):
        self.f = K.Fig(rig, K.REF_HEIGHT)     # k = 1: modelled in metres at full size
        self.B = self.f.B
        self.glow = set()
        self.rig = rig

    def H(self, n):
        return self.rig.data.bones[n].head_local.copy()

    def T(self, n):
        return self.rig.data.bones[n].tail_local.copy()


def prof_ring(c, axis, W, Df, Db, n=16, p=2.4, bump=None):
    """Cross-section perpendicular to `axis` (in the YZ plane): width along X, front (belly side)
    depth Df, back depth Db, column 0 at the front centre, going round towards +X."""
    axis = Vector(axis).normalized()
    side = Vector((1, 0, 0))
    front = side.cross(axis).normalized()
    pts = []
    for j in range(n):
        s, cc = _se(2 * math.pi * j / n, p)
        d = Df if cc > 0 else Db
        m = 1.0 + (bump(j) if bump else 0.0)
        pts.append(Vector(c) + side * (W * s * m) + front * (d * cc * m))
    return pts


def tangents(pts):
    out = []
    for i in range(len(pts)):
        a = Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])
        out.append(a.normalized())
    return out


def cone(w, base, tip, r, colour, tag, sides=3, ref=(0, 0, 1)):
    """A claw, fang or ear: a `sides`-gon base (radius r) to a point."""
    base, tip = Vector(base), Vector(tip)
    ring = tube_ring(base, tip - base, Vector(ref), r, r, sides)
    ids = w.B.ring(ring, tag)
    t = w.B.ring([tip], tag)[0]
    for j in range(sides):
        w.B.face((ids[j], ids[(j + 1) % sides], t), colour)


def build_body(w):
    B = w.B

    # -- torso: pelvis to the shoulder hump, following the hunched spine ----------------------
    rows = [  # centre y, z, half-width, front depth, back depth
        (0.07, 0.9, 0.18, 0.125, 0.145), (0.065, 0.98, 0.22, 0.145, 0.165), (0.05, 1.06, 0.225, 0.15, 0.165),
        (0.04, 1.11, 0.22, 0.15, 0.16), (0.02, 1.2, 0.225, 0.16, 0.16), (-0.01, 1.32, 0.275, 0.2, 0.185),
        (-0.05, 1.44, 0.33, 0.235, 0.21), (-0.09, 1.54, 0.365, 0.245, 0.24), (-0.13, 1.63, 0.38, 0.225, 0.27),
        (-0.18, 1.71, 0.33, 0.19, 0.26), (-0.22, 1.77, 0.22, 0.14, 0.2),
    ]
    centres = [Vector((0, y, z)) for y, z, *_ in rows]
    axes = tangents(centres)
    N = 16
    rings = []
    for i, ((y, z, W, df, db), c, ax) in enumerate(zip(rows, centres, axes)):
        def bump(j, i=i):
            if j == 8 and i >= 5:
                return 0.14 if i % 2 else 0.06          # hackles along the spine
            if j in (6, 7, 9, 10) and i >= 4:
                return 0.04 * (1 if (i + j) % 2 else -0.5)   # shaggy flanks
            return 0.0
        rings.append(prof_ring(c, ax, W, df, db, N, bump=bump))

    def torso_col(i, j):
        front = j in (15, 0, 1)
        if i <= 1:
            if i == 1 and j in (3, 4):
                return C["denim_light"]                 # a frayed patch
            return C["denim"]                           # what's left of the jeans
        if i == 2:
            return C["buckle"] if j == 0 else C["belt"]
        if i == 3 and j % 3 == 0:
            return C["denim"]                           # torn waistband tatters above the belt
        if i == 9 and j in (13, 14, 1, 3):
            return C["shirt"] if j % 2 else C["shirt_dark"]   # what's left of the collar
        if i in (8, 9) and j == 0:
            return C["blood"] if i == 9 else C["blood_dark"]   # blood dripped from the jaws
        if i in (6, 7) and j in (11, 12):
            return C["shirt"]                           # a shred of shirt stuck on the right flank
        if i in (5, 6) and j == 4:
            return C["shirt_dark"]
        if front and 3 <= i <= 7:
            return C["belly"]
        if j == 8:
            return C["fur_dark"]                        # spine
        if (i + j) % 5 == 0:
            return C["fur_light"]
        if (i * 3 + j) % 7 == 0:
            return C["fur_dark"]
        return C["fur"]

    B.loft(rings, "torso", torso_col, cap0=C["denim"])

    # Hackles: spikes of fur standing up along the hump and the back of the neck.
    for k, t in enumerate((0.45, 0.6, 0.75, 0.9)):
        i0 = int(t * (len(rings) - 1))
        p0 = rings[i0][8]
        n0 = (p0 - centres[i0]).normalized()
        cone(w, p0 - n0 * 0.02, p0 + n0 * 0.1 + Vector((0, 0.05, 0.03)), 0.05, C["fur_dark"], "torso",
             sides=4, ref=(1, 0, 0))

    # -- neck and ruff --------------------------------------------------------------------------
    nrows = [((0, -0.2, 1.71), 0.19, 0.17, 0.21, 0.0), ((0, -0.29, 1.8), 0.18, 0.15, 0.18, 0.16),
             ((0, -0.35, 1.86), 0.13, 0.12, 0.14, 0.0)]
    nc = [Vector(c) for c, *_ in nrows]
    nax = tangents(nc)
    nr = [prof_ring(c, ax, W, df, db, 12, bump=lambda j, b=b: b if j % 2 else -b * 0.3)
          for (c0, W, df, db, b), c, ax in zip(nrows, nc, nax)]
    B.loft(nr, "neck", lambda i, j: C["fur_light"] if j % 2 else C["fur"])

    # -- head: cranium and upper muzzle, lofted forward along the head ---------------------------
    O = Vector((0, -0.37, 1.9))
    fwd = Vector((0, -1, -0.14)).normalized()
    up = Vector((0, -0.14, 1)).normalized()
    up = (up - up.dot(fwd) * fwd).normalized()
    side = Vector((1, 0, 0))

    def hp(d, x, z):
        return O + fwd * d + side * x + up * z

    heads = [  # d, half-width, top, bottom (the mouth line from 0.12 on)
        (-0.07, 0.1, 0.075, -0.08), (0.0, 0.135, 0.105, -0.1), (0.06, 0.145, 0.105, -0.095),
        (0.12, 0.122, 0.082, -0.065), (0.165, 0.085, 0.058, -0.046), (0.24, 0.07, 0.048, -0.04),
        (0.3, 0.058, 0.04, -0.036), (0.33, 0.03, 0.022, -0.022),
    ]
    prof = [(0, 1), (0.7, 0.86), (1, 0.32), (0.95, -0.55), (0.6, -1), (0, -1), (-0.6, -1), (-0.95, -0.55),
            (-1, 0.32), (-0.7, 0.86)]
    hrings = [[hp(d, hw * px, (top if pz > 0 else -bot) * pz) for px, pz in prof] for d, hw, top, bot in heads]

    def head_col(i, j):
        mouth = j in (4, 5, 6)                          # the underside: the roof of the mouth
        if i >= 5 and j in (0, 1, 9):
            return C["nose"] if i == 6 else C["muzzle"]
        if mouth and i >= 3:
            return C["gum"]
        if i >= 3 and j in (3, 7):
            return C["blood"] if (i + j) % 2 else C["blood_dark"]   # caked round the lips
        if i >= 4:
            return C["muzzle"]
        if i == 3 and j in (1, 9):
            return C["fur_dark"]                        # heavy brow over the eyes
        return C["fur_light"] if (i + j) % 4 == 0 else C["fur"]

    B.loft(hrings, "head", head_col, cap0=C["fur"], cap1=C["nose"])

    # Glowing eyes: small wedges on the brow slope (the second material).
    for sx in (1, -1):
        # On the slope between the brow (d 0.12) and the muzzle (d 0.165), just proud of the surface.
        c = hp(0.14, sx * 0.064, 0.058)
        n = (fwd * 0.75 + side * sx * 0.5 + up * 0.35).normalized()
        c = c + n * 0.012
        a = (up - up.dot(n) * n).normalized() * 0.019
        b = n.cross(a).normalized() * 0.03
        ids = B.ring([c + a, c + b, c - a, c - b], "head")
        tip = B.ring([c + n * 0.01], "head")[0]
        for j in range(4):
            B.face((ids[j], ids[(j + 1) % 4], tip), C["fur_dark"])
            w.glow.add(len(B.faces) - 1)

    # Ears: tall, swept back.
    for sx in (1, -1):
        base = hp(0.0, sx * 0.09, 0.085)
        tip = base + up * 0.11 - fwd * 0.08 + side * sx * 0.06       # shorter, swept back and out
        cone(w, base, tip, 0.052, C["fur_dark"], "head", sides=4, ref=fwd)

    # Cheek ruff: tufts sweeping back off the jowls.
    for sx in (1, -1):
        for d, z, ln in ((0.03, -0.03, 0.12), (0.07, -0.07, 0.1)):
            b0 = hp(d, sx * 0.12, z)
            cone(w, b0, b0 + side * sx * 0.06 - fwd * ln - up * 0.02, 0.035, C["fur_light"], "head", sides=4,
                 ref=fwd)

    # Fangs, upper.
    for sx in (1, -1):
        b0 = hp(0.27, sx * 0.034, -0.03)
        cone(w, b0, b0 - up * 0.04 + fwd * 0.004, 0.008, C["fang"], "head")

    # -- lower jaw (its own bone: opens for the howl and the bite) ------------------------------
    jaw = [(0.04, 0.1, -0.072, -0.135), (0.12, 0.082, -0.064, -0.12), (0.2, 0.062, -0.044, -0.09),
           (0.29, 0.048, -0.038, -0.074), (0.318, 0.026, -0.038, -0.058)]
    jprof = [(-1, 1), (-0.5, 1.05), (0.5, 1.05), (1, 1), (0.85, 0), (0, -0.2), (-0.85, 0)]
    jr = []
    for d, hw, top, bot in jaw:
        pts = []
        for px, pz in jprof:
            z = top if pz >= 1 else (bot + (top - bot) * 0.5 if pz == 0 else bot)
            pts.append(hp(d, hw * px, z))
        jr.append(pts)

    def jaw_col(i, j):
        if j in (1,):
            return C["gum"]                             # tongue / floor of the mouth
        if i >= 2 or j in (0, 2, 3):
            return C["blood"] if (i + j) % 2 else C["blood_dark"]   # caked on the chin and lips
        return C["muzzle"]

    B.loft(jr, "jaw", jaw_col, cap0=C["blood_dark"], cap1=C["blood_dark"])
    for sx in (1, -1):
        b0 = hp(0.25, sx * 0.03, -0.036)
        cone(w, b0, b0 + up * 0.032, 0.007, C["fang"], "jaw")

    # -- arms -----------------------------------------------------------------------------------
    for s in ("L", "R"):
        sx = 1 if s == "L" else -1
        J, E, Wr, Tp = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}"), w.T(f"hand_{s}")
        du, df_ = (E - J).normalized(), (Wr - E).normalized()
        stops = [(J - du * 0.08, du, 0.16, 0.15), (J + du * 0.06, du, 0.165, 0.155),
                 (J + (E - J) * 0.45, du, 0.145, 0.135), (E - du * 0.06, du, 0.118, 0.112),
                 (E + df_ * 0.03, df_, 0.118, 0.112), (E + (Wr - E) * 0.4, df_, 0.124, 0.114),
                 (E + (Wr - E) * 0.75, df_, 0.104, 0.096), (Wr + df_ * 0.01, df_, 0.08, 0.074)]
        N = 10
        rings = []
        for i, (p, ax, ry, rp) in enumerate(stops):
            r = tube_ring(p, ax, Vector((0, 0, 1)), rp, ry, N)
            if i in (2, 5, 6):                          # fur tufts on the outside of the arm
                for j in range(N):
                    if j % 2 == 0:
                        r[j] = p + (r[j] - p) * 1.13
            rings.append(r)

        def arm_col(i, j, sx=sx):
            if i == 1 and j in (0, 1, 2, 4, 8, 9) or i == 2 and j in (1, 9):   # a torn sleeve, in tatters
                return C["shirt"] if (i + j) % 4 else C["shirt_dark"]
            if i == 6:
                return C["blood"] if j % 2 else C["blood_dark"]     # caked to the wrist
            if i == 5 and j % 3 == 0:
                return C["blood_dark"]
            if (i * 3 + j) % 7 == 0:
                return C["fur_light"]
            return C["fur_dark"] if (i + j) % 4 == 0 else C["fur"]

        B.loft(rings, f"arm_{s}", arm_col)
        # A shaggy tuft off the back of the elbow.
        b0 = E + Vector((0, 0.03, 0.02))
        cone(w, b0, b0 + Vector((sx * 0.05, 0.13, 0.03)), 0.045, C["fur_dark"], f"arm_{s}", sides=4)

        # Hand: a big paw-like hand, blood to the knuckles, four claws and a thumb claw.
        dh = (Tp - Wr).normalized()
        across = Vector((0, -1, 0))
        across = (across - across.dot(dh) * dh).normalized()
        hand = [(-0.01, 0.07, 0.045), (0.06, 0.088, 0.05), (0.13, 0.09, 0.042), (0.18, 0.07, 0.03)]
        hr = [tube_ring(Wr + dh * d, dh, across, wd, th, 8) for d, wd, th in hand]
        B.loft(hr, f"hand_{s}", lambda i, j: C["blood"] if (i + j) % 2 else C["blood_dark"],
               cap1=C["blood_dark"])
        thick = dh.cross(across).normalized()
        for k in range(4):
            off = across * (-0.06 + 0.04 * k)
            b0 = Wr + dh * 0.17 + off
            cone(w, b0, b0 + dh * 0.1 - thick * 0.03 * sx, 0.014, C["claw"], f"hand_{s}")
        b0 = Wr + dh * 0.06 + across * 0.085
        cone(w, b0, b0 + across * 0.06 + dh * 0.05, 0.016, C["claw"], f"hand_{s}")

    # -- legs: digitigrade (hip, knee forward, hock back, the long rear foot, the paw) ------------
    for s in ("L", "R"):
        sx = 1 if s == "L" else -1
        hip, knee, hock, ball, tip = (w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}"),
                                      w.H(f"toe_{s}"), w.T(f"toe_{s}"))
        path = [(hip + Vector((0, 0, 0.06)), 0.175, 0.165), (hip + (knee - hip) * 0.3, 0.185, 0.165),
                (hip + (knee - hip) * 0.62, 0.155, 0.135), (knee + (hip - knee) * 0.12, 0.118, 0.105),
                (knee, 0.1, 0.092), (knee + (hock - knee) * 0.18, 0.096, 0.084),
                (knee + (hock - knee) * 0.55, 0.075, 0.068), (hock + (knee - hock) * 0.08, 0.062, 0.058),
                (hock, 0.07, 0.056), (hock + (ball - hock) * 0.5, 0.05, 0.046),
                (ball + Vector((0, 0.015, 0.01)), 0.052, 0.05)]
        pts = [p for p, *_ in path]
        tans = tangents(pts)
        N = 10
        rings = []
        for i, ((p, ru, rw), t) in enumerate(zip(path, tans)):
            r = tube_ring(p, t, Vector((sx, 0, 0)), ru, rw, N)
            if i in (2, 5, 7):
                for j in range(N):
                    if j % 2:
                        r[j] = p + (r[j] - p) * 1.12
            rings.append(r)

        def leg_col(i, j, sx=sx, s=s):
            if i == 0:
                return C["denim"]
            if i == 1:
                return C["denim_light"] if (j + (s == "L")) % 4 == 0 else C["denim"]
            if i == 2 and j % 2 == 0:
                return C["denim"]                       # ripped off ragged at mid-thigh
            if s == "L" and i == 6 and j % 3 != 2:
                return C["denim"]                       # a strip of denim clinging round the shin
            if i == 8 and j in (4, 5, 6):
                return C["fur_dark"]                    # the hock
            return C["fur_dark"] if (i + j) % 4 == 0 else C["fur"]

        B.loft(rings, f"leg_{s}", leg_col)

        # Paw: from the ball of the foot forward, flat on the ground, with four toe claws.
        dp = (tip - ball)
        dp.z = 0
        dp.normalize()
        paw = [(-0.02, 0.068, 0.08), (0.06, 0.082, 0.066), (0.15, 0.078, 0.048), (0.21, 0.052, 0.03)]
        pr = []
        for d, wd, h in paw:
            c = Vector((ball.x, ball.y, 0)) + dp * d
            pr.append([c + Vector(q) for q in ((wd, 0, 0.0), (wd, 0, h * 0.6), (wd * 0.6, 0, h),
                                               (-wd * 0.6, 0, h), (-wd, 0, h * 0.6), (-wd, 0, 0.0))])
        B.loft(pr, f"paw_{s}", lambda i, j: C["fur_dark"] if j in (2, 3) and i % 2 else C["muzzle"],
               cap0=C["muzzle"], cap1=C["muzzle"])
        for k in range(4):
            b0 = Vector((ball.x - 0.05 + 0.033 * k, 0, 0.014)) + Vector((0, ball.y, 0)) + dp * 0.2
            cone(w, b0, b0 + dp * 0.065 - Vector((0, 0, 0.013)), 0.012, C["claw"], f"paw_{s}")

    # -- tail: bushy ----------------------------------------------------------------------------
    tp = [w.H("tail_1") + Vector((0, -0.04, 0.02)), w.H("tail_1"), w.H("tail_2"),
          w.H("tail_3"), (w.H("tail_3") + w.T("tail_3")) / 2, w.T("tail_3")]
    trad = [0.06, 0.075, 0.1, 0.1, 0.075, 0.015]
    tt = tangents(tp)
    trs = []
    for i, (p, r, t) in enumerate(zip(tp, trad, tt)):
        ring = tube_ring(p, t, Vector((0, 0, 1)), r, r * 0.9, 8)
        if 2 <= i <= 4:
            ring = [p + (q - p) * (1.15 if j % 2 else 0.95) for j, q in enumerate(ring)]
        trs.append(ring)
    B.loft(trs, "tail", lambda i, j: C["fur_light"] if j % 3 == 0 else C["fur_dark"], cap1=C["fur_light"])

    # -- clothing scraps hanging off the body ---------------------------------------------------
    def strip(path, wdt, th, tag, colour):
        """A thin hanging strip of cloth (solid, so it reads from both sides)."""
        rings = []
        for k, (p, axis_w) in enumerate(path):
            p = Vector(p)
            a = Vector(axis_w).normalized() * wdt[k]
            n = Vector((0, 0, 1)).cross(a).normalized() * th
            rings.append([p - a, p + a, p + a + n, p - a + n])
        B.loft(rings, tag, colour, cap0=colour(0, 0), cap1=colour(len(rings) - 2, 0))

    shirt = lambda i, j: C["shirt_dark"] if (i + j) % 3 == 0 else C["shirt"]   # noqa: E731
    blood_shirt = lambda i, j: C["blood"] if i == 2 and j in (0, 2) else shirt(i, j)  # noqa: E731
    # A shred of shirt hanging from the right shoulder down the back.
    strip([((-0.2, 0.08, 1.74), (1, 0.3, 0)), ((-0.18, 0.2, 1.6), (1, 0.2, 0)),
           ((-0.17, 0.27, 1.45), (1, 0.1, 0)), ((-0.15, 0.3, 1.3), (1, 0.15, 0.2))],
          (0.06, 0.07, 0.06, 0.03), 0.012, "scrap_chest", blood_shirt)
    # Another from the left side of the chest over the belly.
    strip([((0.17, -0.27, 1.5), (1, -0.4, 0)), ((0.15, -0.25, 1.38), (1, -0.3, 0)),
           ((0.12, -0.22, 1.27), (1, -0.2, 0))], (0.05, 0.05, 0.025), 0.012, "scrap_chest", blood_shirt)
    # A torn flap of denim hanging from the left hip.
    strip([((0.23, -0.02, 1.0), (0.1, -1, 0)), ((0.25, -0.03, 0.88), (0.15, -1, 0)),
           ((0.26, -0.04, 0.77), (0.2, -1, 0))], (0.06, 0.055, 0.03), 0.012, "scrap_hips",
          lambda i, j: C["denim_light"] if j == 1 else C["denim"])
    return w


# ---- skinning ----------------------------------------------------------------------------------

def _allowed(tag, s):
    if tag in ("head",):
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
    if tag.startswith("paw_"):
        x = tag[-1]
        return [f"foot_{x}", f"toe_{x}"]
    if tag == "tail":
        return ["hips", "tail_1", "tail_2", "tail_3"]
    if tag == "scrap_chest":
        return ["spine", "chest"]
    if tag == "scrap_hips":
        return ["hips", f"thigh_{s}"]
    raise ValueError(tag)


def skin(rig, body, tags, allowed=None):
    """Automatic weights, then each part keeps only the bones it belongs to (≤ 4, normalised)."""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    bones = rig.data.bones
    idx = {g.index: g.name for g in body.vertex_groups}
    new = {}
    for v in body.data.vertices:
        tag = tags[v.index]
        s = "L" if v.co.x >= 0 else "R"
        ok = (allowed or _allowed)(tag, s)
        w = {idx[g.group]: g.weight for g in v.groups if g.weight > 1e-3 and idx[g.group] in ok}
        if tag == "scrap_hips":                         # hangs off the hips, nudged by the thigh
            w = {"hips": 0.75, f"thigh_{s}": 0.25}
        if tag == "torso" and v.co.z > 1.0:
            w.pop("thigh_L", None)
            w.pop("thigh_R", None)
        if not w:
            w = {min(ok, key=lambda n: K._seg_dist(v.co, bones[n].head_local, bones[n].tail_local)): 1.0}
        w = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
        tot = sum(w.values())
        new[v.index] = {k: x / tot for k, x in w.items()}
    for g in list(body.vertex_groups):
        body.vertex_groups.remove(g)
    used = sorted({n for x in new.values() for n in x})
    groups = {n: body.vertex_groups.new(name=n) for n in used}
    for vi, x in new.items():
        for n, wt in x.items():
            groups[n].add([vi], wt, "REPLACE")


# ---- shadow stand-in ---------------------------------------------------------------------------

SHADOW_W = {"hips": 0.19, "spine": 0.2, "chest": 0.27, "neck": 0.12, "head": 0.1, "jaw": 0.05,
            "upperarm": 0.1, "forearm": 0.085, "hand": 0.07, "thigh": 0.13, "shin": 0.075, "foot": 0.05,
            "toe": 0.06, "tail": 0.07}


def make_shadow(rig, coll, widths=None):
    widths = widths or SHADOW_W
    verts, faces, groups = [], [], []
    quads = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    for b in rig.data.bones:
        key = b.name.rsplit("_", 1)[0] if b.name[-2:] in ("_L", "_R") else b.name
        key = "tail" if key.startswith("tail") else key
        if key not in widths:
            continue
        wd, ln, m = widths[key], b.length, b.matrix_local
        base = len(verts)
        for y in (0.0, ln):
            for x, z in ((-wd, -wd), (wd, -wd), (wd, wd), (-wd, wd)):
                verts.append(m @ Vector((x, y, z)))
        faces += [tuple(base + i for i in q) for q in quads]
        groups.append((b.name, range(base, base + 8)))
    lo = min(v.z for v in verts)
    if lo < 0:                                          # keep it above the ground
        for v in verts:
            v.z = max(v.z, 0.0)
    me = bpy.data.meshes.new("shadow")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("shadow", me)
    coll.objects.link(ob)
    for name, ids in groups:
        ob.vertex_groups.new(name=name).add(list(ids), 1.0, "REPLACE")
    ob.parent = rig
    ob.modifiers.new("Armature", "ARMATURE").object = rig
    ob.display_type = "WIRE"
    return ob


# ---- pipeline ----------------------------------------------------------------------------------

def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("digitigrade", name="werewolf",
                         clips=["Vicious Pursuit", "Terrifying Howl", "Lick Wounds"])
    coll = rig.users_collection[0]
    w = build_body(Beast(rig))
    body = K.make_mesh(w.f, coll)
    # The eyes: a second material that glows (the game draws it unlit in its emissive colour).
    glow = bpy.data.materials.new("eyes_glow")
    bsdf = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*EYE, 1)
    bsdf.inputs["Emission Color"].default_value = (*EYE, 1)
    bsdf.inputs["Emission Strength"].default_value = 2.0
    body.data.materials.append(glow)
    for i in w.glow:
        body.data.polygons[i].material_index = 1
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    shadow = make_shadow(rig, coll)
    st = sum(len(p.vertices) - 2 for p in shadow.data.polygons)
    print(f"BODY werewolf: {len(body.data.vertices)} verts, {tris} triangles; shadow {st}")
    if tris > TRI_LIMIT or st > SHADOW_LIMIT:
        raise SystemExit("over budget")
    skin(rig, body, w.B.tags)
    make_beast_anims.animate(rig)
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
    ap = argparse.ArgumentParser(prog="make_werewolf.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
