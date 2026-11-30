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
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_beast_anims  # noqa: E402
import make_rig  # noqa: E402
import texture_kit as TK  # noqa: E402
from make_grunge import _se, tube_ring  # noqa: E402

REPO = K.REPO
BLEND = os.path.join(HERE, "models", "werewolf.blend")
GLB = os.path.join(REPO, "public", "models", "monsters", "werewolf.glb")
TRI_LIMIT = 6000
KB_LIMIT = 600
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


# The atlas (px): each part's rectangle; left and right limbs share theirs.
LAYOUT = {
    "torso": (0, 0, 256, 256), "head": (256, 0, 512, 144), "arm": (256, 144, 384, 400),
    "leg": (384, 144, 512, 400), "tail": (0, 256, 128, 384), "neck": (128, 256, 256, 384),
    "hand": (0, 384, 128, 448), "paw": (128, 384, 256, 448), "jaw": (256, 400, 384, 464),
    "scrap": (384, 400, 504, 504), "denim": (0, 448, 128, 512),
}


def resample(rows, n):
    """Linear re-sampling of a list of tuples to n entries (more rings, the same shape)."""
    out = []
    for k in range(n):
        t = k * (len(rows) - 1) / (n - 1)
        i = min(int(t), len(rows) - 2)
        a, b, u = rows[i], rows[i + 1], t - i
        out.append(tuple(x + (y - x) * u for x, y in zip(a, b)))
    return out


def surf(rect, rings, top_first=True, seam=0.0):
    n = len(rings[0])
    us = [((j / n) + seam) % 1.0 for j in range(n)]
    return TK.Surface(LAYOUT[rect] if isinstance(rect, str) else rect, us, TK.ring_vs(rings, top_first))


def band(s, v0, v1):
    x0, y0 = s.px(0, v0)
    x1, y1 = s.px(1, v1)
    return (s.rect[0], min(y0, y1), s.rect[2], max(y0, y1))


def tuft(w, p, out, length, r, col, tag, back=(0, 0.04, 0.02)):
    """A clump of fur standing off the surface at p, along `out`, swept a little back."""
    out = Vector(out).normalized()
    cone(w, p - out * 0.015, p + out * length + Vector(back), r, col, tag, sides=4)


def build_body(w):
    B, cv = w.B, w.f.cv
    fur_cols = (C["fur_dark"], C["fur_light"])

    # -- torso: pelvis to the shoulder hump, following the hunched spine ----------------------
    keys = [  # centre y, z, half-width, front depth, back depth
        (0.07, 0.9, 0.18, 0.125, 0.145), (0.065, 0.98, 0.22, 0.145, 0.165), (0.05, 1.06, 0.225, 0.15, 0.165),
        (0.04, 1.11, 0.22, 0.15, 0.16), (0.02, 1.2, 0.225, 0.16, 0.16), (-0.01, 1.32, 0.275, 0.2, 0.185),
        (-0.05, 1.44, 0.33, 0.235, 0.21), (-0.09, 1.54, 0.365, 0.245, 0.24), (-0.13, 1.63, 0.38, 0.225, 0.27),
        (-0.18, 1.71, 0.33, 0.19, 0.26), (-0.22, 1.77, 0.22, 0.14, 0.2),
    ]
    rows = resample(keys, 27)
    centres = [Vector((0, y, z)) for y, z, *_ in rows]
    axes = tangents(centres)
    N = 28
    rings = []
    for i, ((y, z, W, df, db), c, ax) in enumerate(zip(rows, centres, axes)):
        def bump(j, i=i, z=z):
            if j == 14 and z > 1.3:
                return 0.12 if i % 2 else 0.05          # hackles along the spine
            if 9 <= j <= 19 and z > 1.18:
                return 0.04 * (1 if (i + j) % 2 else -0.4)   # shaggy flanks and back
            if j in (0, 1, 27) and 1.15 < z < 1.5:
                return 0.03 if (i + j) % 2 else 0.0     # chest fur
            return 0.0
        rings.append(prof_ring(c, ax, W, df, db, N, bump=bump))
    s = surf("torso", rings, top_first=False)
    B.loft_tex(rings, "torso", s, cap0=C["denim"])
    TK.fur(cv, s.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=1, length=10)
    for j in (0, 1, 2, 26, 27):                         # paler chest and belly
        x0, _ = s.px(s.us[j], 0)
        cv.rect((x0, s.rect[1], x0 + s.w / N, s.rect[3]), C["belly"], 0.45)
    xs, _ = s.px(0.5, 0)
    cv.rect((xs - 5, s.rect[1], xs + 5, s.rect[3]), C["fur_dark"], 0.5)      # dark down the spine
    zs = [r[1] for r in rows]
    vz = lambda z: float(np.interp(z, zs, s.vs[::-1][::-1])) if False else float(np.interp(z, zs, s.vs))  # noqa: E731
    dn = band(s, vz(1.12), vz(0.9))
    TK.denim(cv, dn, C["denim"], C["denim_light"], seed=2)                 # the cut-offs' waist
    rng = np.random.default_rng(3)
    for k in range(int(s.w / 4)):                                          # torn ragged top edge
        x = s.rect[0] + k * 4
        cv.rect((x, dn[1] - rng.uniform(0, 14), x + 4, dn[1] + 1), C["denim"], 0.9)
    bl = band(s, vz(1.075), vz(1.045))
    cv.rect(bl, C["belt"])
    x, _ = s.px(0.0, 0)
    cv.rect((s.rect[0], bl[1] - 1, s.rect[0] + 9, bl[3] + 1), C["buckle"])
    cv.rect((s.rect[2] - 9, bl[1] - 1, s.rect[2], bl[3] + 1), C["buckle"])
    for a in (0.3, 0.62, 0.8):                                             # shreds of shirt stuck to the fur
        x, y = s.px(a, vz(1.45))
        cv.ellipse(x, y, 10, 16, C["shirt"], 0.95, within=s.rect)
        cv.strokes((x - 10, y - 16, x + 10, y + 16), 30, 6, 1.2, (C["shirt_dark"],), alpha=0.6, seed=int(a * 50))
    top = band(s, vz(1.77), vz(1.7))                                       # the torn collar
    for k in range(0, int(s.w), 6):
        if (k // 6) % 3:
            cv.rect((s.rect[0] + k, top[1], s.rect[0] + k + 5, top[3]), C["shirt_dark"], 0.9)
    for xx in (s.rect[0] + 3, s.rect[2] - 4):                              # blood down the chest
        cv.line(xx, top[1], xx, top[1] + 30, 2.5, C["blood"], 0.85, within=s.rect)
        cv.line(xx + (3 if xx < s.rect[2] - 5 else -3), top[1], xx, top[1] + 48, 1.5, C["blood_dark"], 0.8, within=s.rect)

    # Hackles and shoulder tufts: the silhouette.
    for zt in (1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.59, 1.63, 1.67, 1.7, 1.73, 1.76):
        i0 = min(range(len(rows)), key=lambda i: abs(rows[i][1] - zt))
        p0 = rings[i0][14]
        n0 = (p0 - centres[i0]).normalized()
        tuft(w, p0, n0, 0.1, 0.05, C["fur_dark"], "torso", back=(0, 0.05, 0.03))
    for sx in (1, -1):
        for zt, jj in ((1.62, 8), (1.55, 9), (1.45, 9), (1.33, 8), (1.22, 7)):
            i0 = min(range(len(rows)), key=lambda i: abs(rows[i][1] - zt))
            j0 = jj if sx > 0 else N - jj
            p0 = rings[i0][j0]
            n0 = (p0 - centres[i0]).normalized()
            tuft(w, p0, n0, 0.07, 0.04, C["fur"], "torso", back=(0, 0.03, -0.02))

    # -- neck and ruff --------------------------------------------------------------------------
    nrows = [((0, -0.2, 1.71), 0.19, 0.17, 0.21, 0.0), ((0, -0.25, 1.76), 0.2, 0.17, 0.2, 0.1),
             ((0, -0.29, 1.8), 0.18, 0.15, 0.18, 0.16), ((0, -0.33, 1.84), 0.15, 0.13, 0.15, 0.08),
             ((0, -0.35, 1.86), 0.13, 0.12, 0.14, 0.0)]
    nc = [Vector(c) for c, *_ in nrows]
    nr = [prof_ring(c, ax, W, df, db, 20, bump=lambda j, b=b: b if j % 2 else -b * 0.3)
          for (c0, W, df, db, b), c, ax in zip(nrows, nc, tangents(nc))]
    sn = surf("neck", nr)
    B.loft_tex(nr, "neck", sn)
    TK.fur(cv, sn.rect, C["fur_light"], C["fur_dark"], C["fur"], seed=4, length=8)
    for k in range(14):                                                    # an outer ruff, longer
        a = 2 * math.pi * (k + 0.5) / 14
        base = Vector((0, -0.25, 1.75)) + Vector((math.sin(a) * 0.19, 0, math.cos(a) * 0.17))
        tuft(w, base, (math.sin(a), 0.6, math.cos(a)), 0.12, 0.055, C["fur_dark"] if k % 2 else C["fur"],
             "neck", back=(0, 0.06, -0.01))
    for k in range(16):                                                    # the ruff
        a = 2 * math.pi * k / 16
        base = Vector((0, -0.28, 1.79)) + Vector((math.sin(a) * 0.17, 0, math.cos(a) * 0.15))
        tuft(w, base, (math.sin(a), 0.4, math.cos(a)), 0.09, 0.05, C["fur_light"] if k % 2 else C["fur"],
             "neck", back=(0, 0.05, 0))

    # -- head: cranium and upper muzzle, lofted forward along the head ---------------------------
    O = Vector((0, -0.37, 1.9))
    fwd = Vector((0, -1, -0.14)).normalized()
    up = Vector((0, -0.14, 1)).normalized()
    up = (up - up.dot(fwd) * fwd).normalized()
    side = Vector((1, 0, 0))

    def hp(d, x, z):
        return O + fwd * d + side * x + up * z

    heads = [  # d, half-width, top, bottom (the mouth line from 0.12 on)
        (-0.08, 0.08, 0.065, -0.07), (-0.04, 0.115, 0.095, -0.09), (0.0, 0.135, 0.108, -0.1),
        (0.04, 0.145, 0.11, -0.098), (0.08, 0.14, 0.1, -0.088), (0.12, 0.122, 0.082, -0.065),
        (0.15, 0.095, 0.064, -0.05), (0.19, 0.083, 0.056, -0.044), (0.24, 0.07, 0.048, -0.04),
        (0.28, 0.062, 0.043, -0.037), (0.31, 0.054, 0.038, -0.034), (0.333, 0.03, 0.022, -0.022),
    ]
    prof = [(0, 1), (0.3, 0.985), (0.58, 0.9), (0.8, 0.74), (0.95, 0.5), (1, 0.2), (0.98, -0.1), (0.9, -0.42),
            (0.72, -0.78), (0, -1.0), (-0.72, -0.78), (-0.9, -0.42), (-0.98, -0.1), (-1, 0.2), (-0.95, 0.5),
            (-0.8, 0.74), (-0.58, 0.9), (-0.3, 0.985)]
    heads = resample(heads, 16)
    hrings = [[hp(d, hw * px, (top if pz > 0 else -bot) * pz) for px, pz in prof] for d, hw, top, bot in heads]
    sh = surf("head", hrings, seam=0.5)                 # seam under the jaw line (column 7)
    B.loft_tex(hrings, "head", sh, cap0=C["fur"], cap1=C["nose"])
    TK.fur(cv, sh.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=5, length=6, angle=0)
    x0, y0, x1, y1 = sh.rect
    vm = sh.vs[8]                                        # the muzzle, darker towards the nose
    for k in range(int(x1 - x0)):
        pass
    cv.rect((x0, y0 + (y1 - y0) * vm, x1, y1), C["muzzle"], 0.75)
    cv.rect((x0 + (x1 - x0) * 0.3, y0 + (y1 - y0) * sh.vs[14], x0 + (x1 - x0) * 0.7, y1), C["nose"])
    for u in (0.18, 0.82):                               # blood caked along the lips
        xb, _ = sh.px(u, 0)
        cv.ellipse(xb, y0 + (y1 - y0) * 0.8, 16, (y1 - y0) * 0.32, C["blood"], 0.85, soft=0.6, within=sh.rect)
        cv.strokes((xb - 16, y0 + (y1 - y0) * 0.55, xb + 16, y1), 40, 7, 1.5, (C["blood_dark"],), alpha=0.7,
                   seed=int(u * 99))
    for xa, xb_ in ((x0, x0 + (x1 - x0) * 0.06), (x1 - (x1 - x0) * 0.06, x1)):   # mouth roof (underneath, at the seam)
        cv.rect((xa, y0 + (y1 - y0) * sh.vs[7], xb_, y1), C["gum"])
    for u in (0.38, 0.62):                               # heavy brows over the eyes
        xb, _ = sh.px(u, 0)
        cv.ellipse(xb, y0 + (y1 - y0) * sh.vs[7], 14, 5, C["fur_dark"], 0.8, soft=0.8, within=sh.rect)

    for sx in (1, -1):                                   # glowing eyes (the second material)
        c = hp(0.14, sx * 0.068, 0.06)
        n = (fwd * 0.75 + side * sx * 0.5 + up * 0.35).normalized()
        c = c + n * 0.012
        a = (up - up.dot(n) * n).normalized() * 0.019
        b = n.cross(a).normalized() * 0.03
        ids = B.ring([c + a, c + b, c - a, c - b], "head")
        tip = B.ring([c + n * 0.01], "head")[0]
        for j in range(4):
            B.face((ids[j], ids[(j + 1) % 4], tip), C["fur_dark"])
            w.glow.add(len(B.faces) - 1)
        base = hp(-0.005, sx * 0.095, 0.085)            # ears: swept back, a tuft inside
        tip_e = base + up * 0.12 - fwd * 0.08 + side * sx * 0.06
        cone(w, base, tip_e, 0.055, C["fur_dark"], "head", sides=5, ref=fwd)
        cone(w, base + fwd * 0.012, base + (tip_e - base) * 0.7 + fwd * 0.012, 0.03, C["inner_ear"], "head",
             sides=3, ref=fwd)
        for d, z, ln in ((0.0, -0.03, 0.13), (0.05, -0.07, 0.11), (-0.04, 0.02, 0.1)):   # cheek ruff
            b0 = hp(d, sx * 0.13, z)
            cone(w, b0, b0 + side * sx * 0.07 - fwd * ln - up * 0.02, 0.035, C["fur_light"], "head", sides=4,
                 ref=fwd)
        for dd in (0.27, 0.22):                         # fangs, upper
            b0 = hp(dd, sx * (0.04 if dd > 0.25 else 0.055), -0.032)
            cone(w, b0, b0 - up * (0.045 if dd > 0.25 else 0.025) + fwd * 0.004, 0.008, C["fang"], "head")

    # -- lower jaw (its own bone: opens for the howl and the bite) ------------------------------
    jaw = [(0.03, 0.1, -0.075, -0.135), (0.08, 0.092, -0.07, -0.128), (0.14, 0.078, -0.06, -0.112),
           (0.2, 0.064, -0.046, -0.092), (0.26, 0.054, -0.04, -0.078), (0.3, 0.046, -0.038, -0.07),
           (0.322, 0.026, -0.038, -0.056)]
    jaw = resample(jaw, 10)
    jprof = [(-1, 1), (-0.5, 1.05), (0.5, 1.05), (1, 1), (0.92, 0.3), (0.6, -0.4), (0, -0.6), (-0.6, -0.4),
             (-0.92, 0.3)]
    jr = []
    for d, hw, top, bot in jaw:
        jr.append([hp(d, hw * px, top if pz >= 1 else bot + (top - bot) * (pz + 0.6) / 1.6) for px, pz in jprof])
    sj = surf("jaw", jr, seam=0.0)
    B.loft_tex(jr, "jaw", sj, cap0=C["fur"], cap1=C["blood_dark"])
    TK.fur(cv, sj.rect, C["muzzle"], C["fur_dark"], C["fur"], seed=6, length=5, angle=0)
    x0, y0, x1, y1 = sj.rect
    cv.rect((x0, y0, x0 + (x1 - x0) * 0.35, y1), C["gum"])                # tongue / floor of the mouth
    cv.ellipse(x0 + (x1 - x0) * 0.65, (y0 + y1) / 2 + 8, (x1 - x0) * 0.4, (y1 - y0) * 0.5, C["blood"], 0.85,
               soft=0.5, within=sj.rect)
    cv.strokes(sj.rect, 60, 6, 1.4, (C["blood_dark"],), alpha=0.7, seed=7)
    for sx in (1, -1):
        b0 = hp(0.25, sx * 0.03, -0.038)
        cone(w, b0, b0 + up * 0.032, 0.007, C["fang"], "jaw")

    # -- arms -----------------------------------------------------------------------------------
    sa = None
    for s_ in ("L", "R"):
        sx = 1 if s_ == "L" else -1
        J, E, Wr, Tp = w.H(f"upperarm_{s_}"), w.H(f"forearm_{s_}"), w.H(f"hand_{s_}"), w.T(f"hand_{s_}")
        du, df_ = (E - J).normalized(), (Wr - E).normalized()
        stops = [(J - du * 0.08, du, 0.16, 0.15), (J + du * 0.04, du, 0.165, 0.157),
                 (J + (E - J) * 0.3, du, 0.155, 0.146), (J + (E - J) * 0.55, du, 0.14, 0.132),
                 (J + (E - J) * 0.8, du, 0.124, 0.118), (E - du * 0.04, du, 0.116, 0.11),
                 (E + df_ * 0.03, df_, 0.116, 0.11), (E + (Wr - E) * 0.25, df_, 0.124, 0.115),
                 (E + (Wr - E) * 0.5, df_, 0.116, 0.107), (E + (Wr - E) * 0.75, df_, 0.102, 0.094),
                 (Wr + df_ * 0.01, df_, 0.08, 0.074)]
        stops = resample(stops, 17)
        rings = []
        for i, (p, ax, ry, rp) in enumerate(stops):
            r = tube_ring(p, ax, Vector((0, 0, 1)), rp, ry, 16)
            if i % 3 == 1:
                r = [p + (q - p) * (1.12 if (j + i) % 2 == 0 else 1.0) for j, q in enumerate(r)]
            rings.append(r)
        sa = surf("arm", rings, seam=0.5)
        B.loft_tex(rings, f"arm_{s_}", sa)
        for t, ln in ((0.3, 0.1), (0.55, 0.09), (0.25, 0.09), (0.5, 0.08)):                  # tufts
            seg = (J, E) if ln >= 0.09 and t < 0.6 and (t, ln) in ((0.3, 0.1), (0.55, 0.09)) else (E, Wr)
            p = seg[0] + (seg[1] - seg[0]) * t
            outv = Vector((sx * 0.6, 0.6, 0.2))
            tuft(w, p + outv.normalized() * 0.09, outv, ln, 0.04, C["fur_dark"], f"arm_{s_}", back=(0, 0.03, 0.03))
        b0 = E + Vector((0, 0.04, 0.02))
        tuft(w, b0, (sx * 0.4, 1, 0.3), 0.12, 0.05, C["fur_dark"], f"arm_{s_}")
        for t, a in ((0.35, 0.0), (0.55, 0.9), (0.7, -0.6)):                 # shaggy forearms
            p = E + (Wr - E) * t
            outv = Vector((sx * math.cos(a), 0.5 + 0.4 * math.sin(a), 0.1))
            tuft(w, p + outv.normalized() * 0.08, outv, 0.07, 0.035, C["fur"], f"arm_{s_}", back=(0, 0.02, 0.03))

        dh = (Tp - Wr).normalized()
        across = Vector((0, -1, 0))
        across = (across - across.dot(dh) * dh).normalized()
        hand = [(-0.01, 0.07, 0.045), (0.03, 0.082, 0.05), (0.07, 0.09, 0.05), (0.11, 0.09, 0.046),
                (0.15, 0.082, 0.038), (0.18, 0.068, 0.03)]
        hand = resample(hand, 9)
        hr = [tube_ring(Wr + dh * d, dh, across, wd, th, 12) for d, wd, th in hand]
        shd = surf("hand", hr)
        B.loft_tex(hr, f"hand_{s_}", shd, cap1=C["blood_dark"])
        thick = dh.cross(across).normalized()
        for k in range(4):
            b0 = Wr + dh * 0.17 + across * (-0.06 + 0.04 * k)
            cone(w, b0, b0 + dh * 0.11 - thick * 0.035 * sx, 0.015, C["claw"], f"hand_{s_}")
        b0 = Wr + dh * 0.06 + across * 0.085
        cone(w, b0, b0 + across * 0.065 + dh * 0.05, 0.017, C["claw"], f"hand_{s_}")
    TK.fur(cv, sa.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=8, length=9)
    x0, y0, x1, y1 = sa.rect
    rng = np.random.default_rng(9)
    for k in range(0, int(x1 - x0), 4):                  # shreds of the sleeve: torn strips, dirty
        u = k / (x1 - x0)
        if rng.random() < 0.55 and (u < 0.6 or u > 0.9):
            yy = y0 + (y1 - y0) * (0.1 + rng.uniform(0.02, 0.2))
            cv.rect((x0 + k, y0 + (y1 - y0) * 0.04, x0 + k + 3, yy), C["shirt_dark"] if rng.random() < 0.5 else C["shirt"])
    cv.noise((x0, y0, x1, y0 + (y1 - y0) * 0.35), 0.08, cell=2, seed=10)
    yb = y0 + (y1 - y0) * 0.86                            # blood caked at the wrists, streaked up the forearm
    for k in range(0, int(x1 - x0), 3):
        cv.rect((x0 + k, yb - rng.uniform(0, 26) ** 1.2, x0 + k + 3, y1), C["blood"], 0.8)
    cv.strokes((x0, yb - 10, x1, y1), 80, 8, 1.5, (C["blood_dark"],), alpha=0.7, seed=11)
    cv.rect(LAYOUT["hand"], C["blood"])
    cv.strokes(LAYOUT["hand"], 160, 8, 1.6, (C["blood_dark"], C["fur_dark"]), alpha=0.7, seed=12, angle=0)

    # -- legs: digitigrade (hip, knee forward, hock back, the long rear foot, the paw) ------------
    sl = None
    for s_ in ("L", "R"):
        sx = 1 if s_ == "L" else -1
        hip, knee, hock, ball, tip = (w.H(f"thigh_{s_}"), w.H(f"shin_{s_}"), w.H(f"foot_{s_}"),
                                      w.H(f"toe_{s_}"), w.T(f"toe_{s_}"))
        path = [(hip + Vector((0, 0, 0.06)), 0.175, 0.165), (hip + (knee - hip) * 0.2, 0.185, 0.168),
                (hip + (knee - hip) * 0.42, 0.178, 0.158), (hip + (knee - hip) * 0.64, 0.155, 0.135),
                (knee + (hip - knee) * 0.14, 0.12, 0.106), (knee, 0.104, 0.094),
                (knee + (hock - knee) * 0.18, 0.098, 0.086), (knee + (hock - knee) * 0.4, 0.088, 0.078),
                (knee + (hock - knee) * 0.65, 0.075, 0.068), (hock + (knee - hock) * 0.08, 0.064, 0.058),
                (hock, 0.07, 0.056), (hock + (ball - hock) * 0.3, 0.055, 0.05),
                (hock + (ball - hock) * 0.65, 0.05, 0.046), (ball + Vector((0, 0.015, 0.012)), 0.054, 0.05)]
        path = resample(path, 19)
        pts = [p for p, *_ in path]
        rings = []
        for i, ((p, ru, rw), t) in enumerate(zip(path, tangents(pts))):
            r = tube_ring(p, t, Vector((sx, 0, 0)), ru, rw, 14)
            if i in (4, 8, 11):
                r = [p + (q - p) * (1.12 if j % 2 else 1.0) for j, q in enumerate(r)]
            rings.append(r)
        sl = surf("leg", rings, seam=0.5)
        dl = 4                                                             # where the cut-offs end
        B.loft_tex(rings, f"leg_{s_}", sl)
        for p0, outv in ((knee + (hock - knee) * 0.3, (sx * 0.3, 1, 0.1)), (hock + Vector((0, 0.05, 0.02)), (0, 1, 0.3)),
                         (hip + (knee - hip) * 0.5, (sx, 0.3, 0)), (knee + (hock - knee) * 0.55, (sx, 0.6, 0)),
                         (knee + Vector((0, 0.04, 0)), (sx * 0.5, 1, 0.2))):
            tuft(w, p0 + Vector(outv).normalized() * 0.06, outv, 0.07, 0.04, C["fur_dark"], f"leg_{s_}", back=(0, 0.02, -0.03))

        dp = (tip - ball)
        dp.z = 0
        dp.normalize()
        paw = resample([(-0.02, 0.068, 0.08), (0.04, 0.08, 0.07), (0.1, 0.082, 0.058), (0.16, 0.074, 0.044),
                        (0.21, 0.052, 0.03)], 8)
        pr = []
        for d, wd, h in paw:
            c = Vector((ball.x, ball.y, 0)) + dp * d
            pr.append([c + Vector(q) for q in ((wd, 0, 0.0), (wd, 0, h * 0.6), (wd * 0.6, 0, h), (0, 0, h * 1.05),
                                               (-wd * 0.6, 0, h), (-wd, 0, h * 0.6), (-wd, 0, 0.0))])
        sp = surf("paw", pr)
        B.loft_tex(pr, f"paw_{s_}", sp, cap0=C["muzzle"], cap1=C["muzzle"])
        for k in range(4):
            b0 = Vector((ball.x - 0.05 + 0.033 * k, 0, 0.014)) + Vector((0, ball.y, 0)) + dp * 0.2
            cone(w, b0, b0 + dp * 0.065 - Vector((0, 0, 0.013)), 0.012, C["claw"], f"paw_{s_}")
    TK.fur(cv, sl.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=13, length=9)
    x0, y0, x1, y1 = sl.rect
    yd = y0 + (y1 - y0) * sl.vs[4]
    TK.denim(cv, (x0, y0, x1, yd), C["denim"], C["denim_light"], seed=14)
    rng = np.random.default_rng(15)
    for k in range(0, int(x1 - x0), 3):                  # ripped off ragged, threads hanging
        ln = rng.uniform(0, 18)
        cv.rect((x0 + k, yd, x0 + k + 3, yd + ln), C["denim"], 0.9)
        if rng.random() < 0.4:
            cv.line(x0 + k + 1, yd + ln, x0 + k + 1, yd + ln + rng.uniform(4, 10), 1, C["shirt"], 0.8)
    ys = y0 + (y1 - y0) * sl.vs[11]                       # a strip of denim clinging round the shin
    cv.rect((x0, ys - 6, x1, ys + 6), C["denim"], 0.85)
    cv.rect((x0, ys - 6, x1, ys - 4), C["denim_light"], 0.7)
    cv.rect(LAYOUT["paw"], C["muzzle"])
    cv.strokes(LAYOUT["paw"], 120, 5, 1.2, (C["fur_dark"], C["fur"]), alpha=0.6, seed=16, angle=0)

    # -- tail: bushy ----------------------------------------------------------------------------
    tp = [w.H("tail_1") + Vector((0, -0.04, 0.02)), w.H("tail_1"), (w.H("tail_1") + w.H("tail_2")) / 2,
          w.H("tail_2"), (w.H("tail_2") + w.H("tail_3")) / 2, w.H("tail_3"),
          (w.H("tail_3") + w.T("tail_3")) / 2, w.T("tail_3") - (w.T("tail_3") - w.H("tail_3")) * 0.15, w.T("tail_3")]
    trad = [0.06, 0.075, 0.09, 0.105, 0.108, 0.1, 0.08, 0.05, 0.012]
    tp, trad = [x[0] for x in resample([(p, r) for p, r in zip(tp, trad)], 13)], \
        [x[1] for x in resample([(p, r) for p, r in zip(tp, trad)], 13)]
    trs = []
    for i, (p, r, t) in enumerate(zip(tp, trad, tangents(tp))):
        ring = tube_ring(p, t, Vector((0, 0, 1)), r, r * 0.9, 12)
        if 2 <= i <= 10:
            ring = [p + (q - p) * (1.18 if (j + i) % 2 else 0.94) for j, q in enumerate(ring)]
        trs.append(ring)
    st = surf("tail", trs)
    B.loft_tex(trs, "tail", st, cap1=C["fur_light"])
    TK.fur(cv, st.rect, C["fur"], C["fur_dark"], C["fur_light"], seed=17, length=12)

    # -- clothing scraps hanging off the body ---------------------------------------------------
    def strip(path, wdt, th, tag, rect):
        rings = []
        for k, (p, axis_w) in enumerate(path):
            p = Vector(p)
            a = Vector(axis_w).normalized() * wdt[k]
            n = Vector((0, 0, 1)).cross(a).normalized() * th
            rings.append([p - a, p + a, p + a + n, p - a + n])
        ss = TK.Surface(rect, [0, 0.45, 0.5, 0.95], TK.ring_vs(rings, True))
        B.loft_tex(rings, tag, ss, cap0=C["shirt"], cap1=C["shirt_dark"])

    sc = LAYOUT["scrap"]
    cv.rect(sc, C["shirt"])
    cv.strokes(sc, 80, 8, 1.3, (C["shirt_dark"],), alpha=0.5, seed=18)
    cv.ellipse(sc[0] + 30, sc[1] + 60, 14, 22, C["blood"], 0.8, soft=0.5, within=sc)
    cv.noise(sc, 0.08, cell=3, seed=19)
    strip([((-0.2, 0.08, 1.74), (1, 0.3, 0)), ((-0.19, 0.15, 1.66), (1, 0.25, 0)), ((-0.18, 0.2, 1.58), (1, 0.2, 0)),
           ((-0.17, 0.27, 1.45), (1, 0.1, 0)), ((-0.16, 0.3, 1.36), (1, 0.12, 0.1)), ((-0.15, 0.3, 1.28), (1, 0.15, 0.2))],
          (0.06, 0.07, 0.07, 0.06, 0.045, 0.025), 0.012, "scrap_chest", sc)
    strip([((0.17, -0.27, 1.5), (1, -0.4, 0)), ((0.16, -0.26, 1.43), (1, -0.35, 0)), ((0.15, -0.25, 1.36), (1, -0.3, 0)),
           ((0.12, -0.22, 1.27), (1, -0.2, 0))], (0.05, 0.05, 0.04, 0.02), 0.012, "scrap_chest", sc)
    dr = LAYOUT["denim"]
    TK.denim(cv, dr, C["denim"], C["denim_light"], seed=20)
    strip([((0.23, -0.02, 1.0), (0.1, -1, 0)), ((0.245, -0.025, 0.93), (0.12, -1, 0)),
           ((0.255, -0.03, 0.86), (0.15, -1, 0)), ((0.26, -0.04, 0.77), (0.2, -1, 0))],
          (0.06, 0.058, 0.05, 0.028), 0.012, "scrap_hips", dr)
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
    body = TK.make_textured_mesh(w.B, coll, 1.0, "werewolf_colour", w.f.cv)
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
