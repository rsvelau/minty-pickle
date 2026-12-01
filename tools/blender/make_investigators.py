"""Midnight Shift: the four investigators (Blender 5.3), textured, on the shared rig (investigator_kit.py).

  mikey   1.78 m  90s grunge, late 20s: long light-brown hair parted in the middle, full beard stubble, an
                  open red-and-black plaid flannel over a faded band T-shirt, worn jeans bunched over
                  scuffed dark boots. (Ships as investigators/grunge.glb.)
  dylan   1.83 m  African American, preppy with an urban edge: curly taper, a maroon university crewneck
                  with a white shirt collar, under a thick oversized charcoal puffer worn open, baggy
                  stonewash jeans stacked over wheat work boots.
  monica  1.65 m  Latina, 90s R&B fly girl: sleek hair in a high ponytail with a purple scrunchie, big gold
                  hoops, a gold rope choker, brown lip liner; a cropped long-sleeve colour-block top,
                  high-waisted sand cargo pants bloused into black combat boots.
  susan   1.67 m  The 90s girl next door: big shoulder-length brown curls with a burgundy headband,
                  freckles; a green cable-knit crewneck over a white blouse collar, light-wash mom jeans
                  with rolled cuffs, white socks, white canvas sneakers.

Budget (docs/ASSET_BUDGET.md, 2026-11-30): ≤ 5,000 triangles, a `shadow` stand-in (over 2,500), one colour
texture ≤ 512 px, ≤ 450 KB with clips. The triangles go on the silhouette and the joints; faces, prints,
plaid and stubble are painted into the texture.

  blender --background --factory-startup --python make_investigators.py -- [--who mikey,dylan,monica,susan]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import investigator_kit as K  # noqa: E402
import texture_kit as TK  # noqa: E402

mix = TK.mix


def rows_at(keys, zs):
    """Interpolate torso keys (z, w, df, db) at heights zs (more rings, the same shape)."""
    out = []
    kz = [k[0] for k in keys]
    for z in zs:
        out.append((z, *(K._interp(z, kz, [k[i] for k in keys]) for i in (1, 2, 3))))
    return out


def _both(fn):
    for s in ("L", "R"):
        fn(s, 1 if s == "L" else -1)


def shade_body(cv, s, dark, zs=(1.3,), sides=(90, 270), alpha=0.25):
    """Soft shadows down the sides of a torso (under the arms) and at its hem."""
    for a in sides:
        for z in zs:
            x, y = s.at(a, z)
            cv.ellipse(x, y, s.w * 0.07, s.h * 0.35, dark, alpha, soft=1.0, within=s.rect)


def shade_tube(cv, s, dark, light, alpha=0.22):
    """Light on top (u 0.5), shadow underneath (the seam), for sleeves."""
    x0, y0, x1, y1 = s.rect
    w = x1 - x0
    for k in range(int(w)):
        u = k / w
        t = abs(u - 0.5) * 2                         # 0 on top, 1 underneath
        cv.rect((x0 + k, y0, x0 + k + 1, y1), dark, alpha * t * t)
        cv.rect((x0 + k, y0, x0 + k + 1, y1), light, alpha * 0.6 * (1 - t) ** 3)


# ============================================================================================
# Mikey
# ============================================================================================

MIKEY = K.palette(
    skin="#dfa987", shade="#b97f62", stubble="#7f6352", sclera="#f1ece4", iris="#6b5a35", lash="#3b2a20",
    brow="#7a5a3a", lip="#b5786a",
    hair="#a07a4c", hair_dark="#6f5233", hair_light="#c49a68",
    red="#a8261f", red_dark="#5e1410", black="#1e1414", stripe_lt="#c94a3a",
    tee="#4a4a4f", tee_dark="#36363a", print_="#d8d2c4", print2="#b8a04a",
    jeans="#4d6c98", jeans_fade="#8aa6c9", jeans_dark="#3a5580",
    boot="#262020", boot_lt="#4d423d", sole="#151313", welt="#8a7546", lace="#120f0e",
)


def mikey(f):
    C, cv = MIKEY, None
    cv = f.cv
    f.slouch_amount = 0.016
    keys = [(0.775, 0.192, 0.125, 0.132), (0.84, 0.186, 0.12, 0.126), (0.905, 0.18, 0.114, 0.12),
            (0.97, 0.174, 0.108, 0.115), (1.04, 0.166, 0.104, 0.11), (1.11, 0.165, 0.106, 0.108),
            (1.18, 0.172, 0.112, 0.108), (1.25, 0.182, 0.118, 0.11), (1.32, 0.192, 0.12, 0.116),
            (1.385, 0.198, 0.112, 0.118), (1.44, 0.18, 0.092, 0.104), (1.475, 0.14, 0.075, 0.085),
            (1.5, 0.078, 0.06, 0.062)]
    zs = [0.775, 0.82, 0.87, 0.92, 0.97, 1.03, 1.09, 1.15, 1.21, 1.27, 1.33, 1.385, 1.42, 1.45, 1.477, 1.5]
    s = K.torso(f, rows_at(keys, zs), angles=K.OPEN_ANGLES, cap1=C["skin"],
                chest=lambda z: 0.008 * K._g(z, 1.3, 0.06))
    # The flannel: a red check, dark red and black bands crossing.
    TK.plaid(cv, s.rect, C["red"], [(0, 9, C["black"], 0.75), (13, 3, C["red_dark"], 0.6),
                                    (22, 2, C["stripe_lt"], 0.5)], period=30)
    # The band tee between the open fronts, with its print; the placket edges.
    for i in range(s.bands):
        for j in (0, 1, 22, 23):
            cv.rect(s.cell(i, j), C["tee"])
        for j in (2, 21):
            r = s.cell(i, j)
            cv.rect(r, C["red_dark"], 0.55)
    x, y = s.at(0, 1.29)
    cv.ellipse(x, y, 8, 7, C["print_"], 0.9, within=s.rect)
    cv.ellipse(x, y, 5, 4.5, C["tee"], 1.0, within=s.rect)
    cv.ellipse(x, y, 2.4, 2.4, C["print2"], 1.0, within=s.rect)
    for k in range(5):                                # ragged lettering under it
        cv.rect((x - 11 + k * 4.5, y + 11, x - 8 + k * 4.5, y + 15 + (k % 2) * 2), C["print_"], 0.85)
    cv.noise(s.rect, 0.06, cell=3, seed=3)
    for side in (1, -1):                              # buttons down the left front, chest pockets
        for z in (1.0, 1.1, 1.2, 1.3, 1.4):
            x, y = s.at(side * 27, z)
            if side > 0:
                cv.ellipse(x, y, 1.6, 1.6, mix(C["print_"], C["red"], 0.3), 0.9, within=s.rect)
        x0, y0 = s.at(side * 36, 1.37)
        x1, y1 = s.at(side * 62, 1.28)
        r = (min(x0, x1), y0, max(x0, x1), y1)
        cv.rect(r, C["red_dark"], 0.25)
        cv.rect((r[0], r[1], r[2], r[1] + 3), C["red_dark"], 0.6)
    shade_body(cv, s, (0, 0, 0), zs=(1.25,), alpha=0.25)
    cv.rect((s.rect[0], s.cell(0, 0)[1], s.rect[2], s.cell(0, 0)[3]), C["red_dark"], 0.45)   # hem
    K.collar(f, [(1.465, 0.115, 0.09), (1.54, 0.076, 0.068)], C["red_dark"], lo=50, hi=310, step=26)
    K.neck(f, C["skin"])

    hs = K.head(f, K.face_shape(nose=1.05, chin=1.1, jaw=1.1), cap=C["stubble"])
    TK.paint_face(cv, _face_base(cv, hs, C), dict(
        skin=C["skin"], shade=C["shade"], sclera=C["sclera"], iris=C["iris"], lash=C["lash"],
        brow=C["brow"], lip=C["lip"], stubble=C["stubble"], eye_deg=22, eye_z=1.672, brow_z=1.69,
        nose_z=1.628, mouth_z=1.596))

    # Long hair: a shell parted in the middle falling round the face, a curtain down the back,
    # two locks over the shoulders and a few strays.
    yc = hs.yc
    shell = [(1.822, 0.004, 0.004, 0.005, 3, 0.002), (1.81, 0.06, 0.056, 0.072, 3, 0.02),
             (1.797, 0.08, 0.078, 0.094, 4, 0.024), (1.776, 0.094, 0.096, 0.106, 6, 0.026),
             (1.75, 0.1, 0.104, 0.112, 15, 0.026), (1.72, 0.103, 0.108, 0.115, 30, 0.026),
             (1.69, 0.106, 0.11, 0.117, 40, 0.026), (1.655, 0.108, 0.109, 0.119, 47, 0.026),
             (1.62, 0.11, 0.106, 0.12, 52, 0.026), (1.585, 0.112, 0.102, 0.121, 56, 0.026),
             (1.55, 0.114, 0.096, 0.122, 59, 0.026), (1.52, 0.116, 0.09, 0.123, 61, 0.025),
             (1.495, 0.118, 0.086, 0.124, 63, 0.022)]
    sh = K.hair_shell(f, shell, yc, M=11, rag=[0, -0.012, 0, -0.018, -0.004, -0.01, 0, -0.016, -0.006, -0.012, 0],
                      colour=C["hair"])
    TK.hair_strands(cv, sh.rect, C["hair"], C["hair_dark"], C["hair_light"], seed=1)
    x, _ = sh.px(0.25, 0)                              # the middle parting, darker, at the crown
    cv.line(x, sh.rect[1], x, sh.rect[1] + sh.h * 0.2, 2.5, C["hair_dark"], 0.8, within=sh.rect)
    back = [(1.58, 0.105, 0.124, 0.024), (1.53, 0.11, 0.125, 0.026), (1.48, 0.118, 0.128, 0.026),
            (1.43, 0.126, 0.134, 0.026), (1.38, 0.132, 0.142, 0.024), (1.33, 0.135, 0.147, 0.022),
            (1.28, 0.137, 0.15, 0.02)]
    brings = []
    rag = [0.0, -0.04, -0.012, -0.055, -0.018, -0.05, -0.008, -0.042, 0.0]
    for i, (z, a, d, th) in enumerate(back):
        r = K.hair_arc(z, a, d, d, 0, th, f.slouch(z) + 0.005, M=9, lo=116, hi=244)
        if i == len(back) - 1:
            for k in range(9):
                r[k].z += rag[k]
                r[17 - k].z += rag[k]
        brings.append(r)
    sb = TK.Surface(K.LAYOUT["hair2"], [j / 18 for j in range(18)], TK.ring_vs(brings, True))
    f.B.loft_tex(brings, "hair_back", sb, cap1=C["hair_dark"])
    TK.hair_strands(cv, sb.rect, C["hair"], C["hair_dark"], C["hair_light"], seed=2, length=sb.h * 0.5)
    for side in (1, -1):
        for (x0, y0, z0), wd, ln in (((0.086, -0.058, 1.64), 0.02, 1.0), ((0.104, -0.02, 1.6), 0.016, 0.85)):
            path = []
            for k in range(6):
                t = k / 5
                p = Vector((side * (x0 + 0.03 * t), y0 - 0.075 * t * ln + f.slouch(1.5), z0 - 0.27 * t * ln))
                path.append((p, wd * (1 - 0.5 * t), 0.012 * (1 - 0.4 * t)))
            K.tube(f, path, "hair_lock", None, n=6, ref=(0, -1, 0), cap1=C["hair_dark"], rect="hair2")

    _arms_and_hands(f, C, plaid=True)
    _legs_jeans_boots(f, C)


def _face_base(cv, hs, C):
    """Skin over the whole head rectangle (hair covers the rest) with a little grain; returns hs."""
    cv.rect(hs.rect, C["skin"])
    cv.noise(hs.rect, 0.025, cell=3, seed=5)
    return hs


def _arms_and_hands(f, C, plaid=False):
    cv = f.cv
    stops = [("u", -0.15, 0.062, 0.046), ("u", 0.05, 0.064, 0.058), ("u", 0.3, 0.062, 0.057),
             ("u", 0.6, 0.059, 0.055), ("u", 0.88, 0.056, 0.052), ("f", 0.08, 0.054, 0.05),
             ("f", 0.35, 0.053, 0.049), ("f", 0.65, 0.052, 0.048), ("f", 0.86, 0.056, 0.052),
             ("f", 0.97, 0.058, 0.054)]
    s = None
    for side in ("L", "R"):
        s = K.sleeve(f, side, stops, n=12, cuff_colour=C["red_dark"])
        K.mitten(f, side, C["skin"])
    TK.plaid(cv, s.rect, C["red"], [(0, 9, C["black"], 0.75), (13, 3, C["red_dark"], 0.6),
                                    (22, 2, C["stripe_lt"], 0.5)], period=30, offset=(7, 0))
    x0, y0, x1, y1 = s.rect
    cv.rect((x0, y1 - (y1 - y0) * 0.12, x1, y1), C["red_dark"], 0.7)       # cuffs
    shade_tube(cv, s, (0, 0, 0), (1, 1, 1))


def _legs_jeans_boots(f, C):
    cv = f.cv
    rows = [(0.97, 0.07, 0.074), (0.9, 0.078, 0.083), (0.82, 0.079, 0.083), (0.74, 0.076, 0.079),
            (0.65, 0.072, 0.075), (0.575, 0.067, 0.07), (0.525, 0.065, 0.068), (0.48, 0.064, 0.066),
            (0.43, 0.062, 0.063), (0.34, 0.06, 0.06), (0.25, 0.062, 0.062), (0.19, 0.068, 0.067),
            (0.15, 0.076, 0.074), (0.11, 0.07, 0.07)]
    s = None
    for side in ("L", "R"):
        s = K.leg(f, side, rows, hem_inner=0.056, hem_colour=C["jeans_dark"])
    TK.denim(cv, s.rect, C["jeans"], C["jeans_fade"], seed=4)
    for z, ry in ((0.78, 0.13), (0.5, 0.05)):        # faded thighs and knees (front, u = 0.25)
        x, y = s.at(0, z) if False else s.px(0.25, s.v_of_z(z))
        cv.ellipse(x, y, s.w * 0.17, s.h * ry, C["jeans_fade"], 0.55, soft=1.0, within=s.rect)
    x, _ = s.px(0.5, 0)
    cv.line(x, s.rect[1], x, s.rect[3], 1.2, C["jeans_dark"], 0.7)            # outside seam
    for v in (0.82, 0.88, 0.94):                        # bunched at the hem
        y = s.rect[1] + s.h * v
        cv.line(s.rect[0], y, s.rect[2], y + 2, 2.0, C["jeans_dark"], 0.5)
    for side in ("L", "R"):
        su = K.shoe(f, side, shaft=[(0.05, 0.054), (0.12, 0.056), (0.19, 0.057)], sole=C["sole"],
                    welt=C["welt"], flat=C["boot"])
    sr = K.LAYOUT["shoe"]
    cv.rect(sr, C["boot"])
    cv.noise(sr, 0.12, cell=4, seed=9)
    x0, y0, x1, y1 = sr
    for k in range(6):                                 # laces up the front
        y = y0 + 6 + k * 7
        cv.line(x0 + (x1 - x0) * 0.4, y, x0 + (x1 - x0) * 0.6, y + 3, 1.5, C["lace"], 0.9)
    cv.ellipse(x0 + (x1 - x0) * 0.5, y1 - 8, 18, 6, C["boot_lt"], 0.6, soft=1.0, within=sr)    # scuffed toe


# ============================================================================================
# Dylan
# ============================================================================================

DYLAN = K.palette(
    skin="#7b4f36", shade="#5e3a27", sclera="#efe6da", iris="#2a1a10", lash="#140c08", brow="#1d130e",
    lip="#6a3b2c",
    hair="#1c1512", hair_dark="#0e0a08", hair_light="#3a2b22", fade="#3e2b21",
    puffer="#2c2f37", puffer_dark="#1b1d22", seam="#121317", lining="#cf6a2c",
    sweat="#7a1f2e", sweat_dark="#5c1622", print_="#eadfbe", shirt="#f3f1ea",
    jeans="#7a8ca8", jeans_dark="#5f718d", jeans_light="#9aaac2",
    boot="#c08a4a", boot_dark="#8e6332", lace="#6e4a22", sole="#4a3424",
)


def dylan(f):
    C, cv = DYLAN, f.cv
    keys = [(0.84, 0.206, 0.136, 0.141), (0.95, 0.21, 0.138, 0.143), (1.09, 0.212, 0.14, 0.143),
            (1.23, 0.226, 0.152, 0.148), (1.3, 0.233, 0.154, 0.153), (1.37, 0.235, 0.146, 0.154),
            (1.43, 0.218, 0.122, 0.137), (1.47, 0.172, 0.097, 0.107), (1.5, 0.09, 0.07, 0.072)]
    zs = [0.84, 0.87, 0.92, 0.98, 1.04, 1.1, 1.16, 1.22, 1.28, 1.335, 1.385, 1.425, 1.455, 1.48, 1.5]
    rows = rows_at(keys, zs)
    # quilting: every other ring a little fuller
    rows = [(z, w * (1.018 if i % 2 else 1.0), df * (1.02 if i % 2 else 1.0), db * (1.02 if i % 2 else 1.0))
            for i, (z, w, df, db) in enumerate(rows)]
    s = K.torso(f, rows, angles=K.open_angles(edge=26, inner=15), inset=0.032, cap1=C["shirt"])
    TK.quilted(cv, s.rect, C["puffer"], C["seam"], every=int(s.h / (s.bands / 2)))
    for i in range(s.bands):                          # the crewneck between the open fronts
        for j in (0, 1, 22, 23):
            cv.rect(s.cell(i, j), C["sweat"])
        for j in (2, 21):
            cv.rect(s.cell(i, j), C["lining"])
    sx0, sy0 = s.at(-26, 1.33)
    sx1, sy1 = s.at(26, 1.2)
    cv.noise((min(sx0, sx1), s.rect[1], max(sx0, sx1), s.rect[3]), 0.05, cell=2, seed=8)
    # varsity lettering in an arch, and a number
    for k in range(-3, 4):
        x, y = s.at(k * 5.2, 1.335 - 0.012 * (k / 3) ** 2)
        cv.rect((x - 2.2, y - 4, x + 2.2, y + 4), C["print_"], 1.0)
        cv.rect((x - 0.8, y - 1.5, x + 0.8, y + 1.5), C["sweat"], 1.0)
    x, y = s.at(0, 1.25)
    cv.rect((x - 7, y - 6, x - 1, y + 6), C["print_"], 1.0)
    cv.rect((x + 1, y - 6, x + 7, y + 6), C["print_"], 1.0)
    cv.rect((x - 5, y - 3, x - 3, y + 1), C["sweat"], 1.0)
    cv.rect((x + 3, y - 1, x + 5, y + 3), C["sweat"], 1.0)
    for j in (0, 1, 22, 23):                           # the white shirt collar at the neck, ribbed hem
        cv.rect(s.cell(s.bands - 1, j), C["shirt"])
        cv.rect(s.cell(s.bands - 2, j), C["sweat_dark"])
        cv.rect(s.cell(0, j), C["sweat_dark"])
    for side in (1, -1):                               # the shirt's collar points over the crewneck
        x0, y0 = s.at(side * 3, 1.49)
        x1, y1 = s.at(side * 16, 1.485)
        x2, y2 = s.at(side * 8, 1.455)
        for t in range(6):
            a = t / 5
            cv.line(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x2, y2, 1.6, C["shirt"], 1.0, within=s.rect)
        cv.line(x1, y1, x2, y2, 1.0, mix(C["shirt"], (0, 0, 0), 0.3), 0.8, within=s.rect)
    shade_body(cv, s, (0, 0, 0), zs=(1.2,), alpha=0.3)
    K.collar(f, [(1.455, 0.132, 0.106), (1.51, 0.118, 0.096), (1.575, 0.1, 0.087)], C["puffer"],
             lo=46, hi=314, step=22, th=0.022, top=C["lining"])
    K.neck(f, C["skin"], r=0.054)

    hs = K.head(f, K.face_shape(nose=1.15, lips=1.5, chin=1.0, jaw=1.2), width=1.02, cap=C["skin"])
    TK.paint_face(cv, _face_base(cv, hs, C), dict(
        skin=C["skin"], shade=C["shade"], sclera=C["sclera"], iris=C["iris"], lash=C["lash"], brow=C["brow"],
        lip=C["lip"], eye_deg=22, eye_z=1.672, brow_z=1.69, nose_z=1.626, mouth_z=1.596, mouth_deg=17,
        brow_w=(3.6, 3.2, 2.6, 1.8)))
    K.ears(f, hs.yc, mix(C["skin"], C["shade"], 0.3), width=1.02)
    # Curly taper: tight curls on top (bumpy), faded short at the temples, behind the ears and the nape.
    # (Closed all round on top, t0 = 0: curls have no parting.)
    taper = [(1.826, 0.004, 0.004, 0.005, 0, 0.002), (1.82, 0.048, 0.046, 0.054, 0, 0.022),
             (1.81, 0.076, 0.074, 0.084, 0, 0.028), (1.796, 0.094, 0.093, 0.104, 0, 0.032),
             (1.777, 0.101, 0.101, 0.111, 0, 0.033), (1.756, 0.1, 0.102, 0.113, 18, 0.03),
             (1.735, 0.092, 0.098, 0.11, 40, 0.016), (1.71, 0.088, 0.093, 0.107, 62, 0.008),
             (1.685, 0.087, 0.09, 0.106, 80, 0.006), (1.655, 0.086, 0.086, 0.103, 98, 0.005),
             (1.625, 0.084, 0.081, 0.096, 114, 0.005), (1.6, 0.08, 0.078, 0.088, 124, 0.004)]
    sh = K.hair_shell(f, taper, hs.yc, M=15, bumps=lambda i: 0.009 if 1 <= i <= 5 else 0.0, cap1=C["fade"],
                      colour=C["hair"])
    x0, y0, x1, y1 = sh.rect
    cv.rect(sh.rect, C["hair"])
    TK.hair_strands(cv, (x0, y0, x1, y0 + (y1 - y0) * 0.45), C["hair"], C["hair_dark"], C["hair_light"], seed=6,
                    count=900, length=6, curl=1.6, width=1.6)
    for k in range(int((y1 - y0) * 0.55)):             # the fade: darker hair into skin tone
        t = k / ((y1 - y0) * 0.55)
        y = y0 + (y1 - y0) * 0.45 + k
        cv.rect((x0, y, x1, y + 1), mix(C["hair"], C["fade"], t * 0.9))
    cv.noise((x0, y0 + (y1 - y0) * 0.45, x1, y1), 0.15, cell=2, seed=12)

    stops = [("u", -0.15, 0.08, 0.064), ("u", 0.06, 0.087, 0.081), ("u", 0.3, 0.084, 0.079),
             ("u", 0.58, 0.08, 0.076), ("u", 0.86, 0.078, 0.074), ("f", 0.1, 0.076, 0.072),
             ("f", 0.38, 0.075, 0.071), ("f", 0.66, 0.073, 0.069), ("f", 0.84, 0.07, 0.066),
             ("f", 0.9, 0.048, 0.046), ("f", 1.0, 0.044, 0.042)]
    for side in ("L", "R"):
        ss = K.sleeve(f, side, stops, n=12, cuff_colour=C["puffer_dark"], lining=0.7)
        K.mitten(f, side, C["skin"], size=1.04)
    TK.quilted(cv, ss.rect, C["puffer"], C["seam"], every=22)
    x0, y0, x1, y1 = ss.rect
    cv.rect((x0, y1 - (y1 - y0) * 0.14, x1, y1), C["puffer_dark"])          # knit cuffs
    for k in range(0, int(x1 - x0), 3):
        cv.rect((x0 + k, y1 - (y1 - y0) * 0.14, x0 + k + 1, y1), C["seam"], 0.6)
    shade_tube(cv, ss, (0, 0, 0), (1, 1, 1), alpha=0.25)

    rows = [(0.97, 0.075, 0.08), (0.9, 0.088, 0.092), (0.82, 0.092, 0.095), (0.72, 0.091, 0.093),
            (0.62, 0.088, 0.09), (0.555, 0.086, 0.088), (0.505, 0.085, 0.087), (0.455, 0.085, 0.086),
            (0.38, 0.084, 0.084), (0.3, 0.084, 0.084), (0.24, 0.087, 0.086), (0.2, 0.093, 0.091),
            (0.165, 0.099, 0.097), (0.135, 0.095, 0.093), (0.11, 0.09, 0.088)]
    for side in ("L", "R"):
        sl = K.leg(f, side, rows, hem_inner=0.062, hem_colour=C["jeans_dark"])
    TK.denim(cv, sl.rect, C["jeans"], C["jeans_light"], seed=14)
    x, y = sl.px(0.25, 0.3)
    cv.ellipse(x, y, sl.w * 0.15, sl.h * 0.2, C["jeans_light"], 0.45, soft=1.0, within=sl.rect)
    for v in (0.74, 0.8, 0.86, 0.92):                   # stacked at the ankle
        y = sl.rect[1] + sl.h * v
        cv.line(sl.rect[0], y, sl.rect[2], y + 3, 2.4, C["jeans_dark"], 0.55)
    for side in ("L", "R"):
        secs = [(y, w + 0.004, h + 0.006) for y, w, h in K.SHOE_SECS]
        K.shoe(f, side, secs=secs, shaft=[(0.05, 0.06), (0.13, 0.062), (0.2, 0.064)], sole=C["sole"],
               welt=C["boot_dark"], sole_h=0.03, welt_h=0.038, flat=C["boot"])
    sr = K.LAYOUT["shoe"]
    cv.rect(sr, C["boot"])
    cv.noise(sr, 0.1, cell=3, seed=15)
    x0, y0, x1, y1 = sr
    for k in range(6):
        y = y0 + 6 + k * 7
        cv.line(x0 + (x1 - x0) * 0.42, y, x0 + (x1 - x0) * 0.58, y + 3, 1.6, C["lace"], 0.9)
    cv.rect((x0, y0, x1, y0 + 5), C["boot_dark"], 0.8)                       # padded collar


# ============================================================================================
# Monica
# ============================================================================================

MONICA = K.palette(
    skin="#c68b62", shade="#a06a45", sclera="#f1e8de", iris="#2f1d12", lash="#120a07", brow="#1d120c",
    lip="#7b3c32", liner="#4a2018", blush="#c47658",
    hair="#231813", hair_dark="#120c09", hair_light="#4a372a",
    top="#6b3aa6", top_dark="#4e2a7c", top_white="#f1eee8", top_black="#1d1b22",
    pants="#c8b48a", pants_dark="#a38f66", pants_seam="#8a7652",
    boot="#1c1c1f", boot_lt="#3a3a40", lace="#5a5a60", sole="#0b0b0c", gold="#e2b23c",
)


def monica(f):
    C, cv = MONICA, f.cv
    keys = [(0.86, 0.19, 0.11, 0.128), (0.93, 0.19, 0.108, 0.13), (1.0, 0.165, 0.095, 0.108),
            (1.02, 0.158, 0.092, 0.1), (1.07, 0.15, 0.09, 0.094), (1.115, 0.153, 0.094, 0.096),
            (1.125, 0.159, 0.101, 0.101), (1.19, 0.163, 0.112, 0.1), (1.26, 0.17, 0.124, 0.102),
            (1.32, 0.175, 0.12, 0.106), (1.385, 0.178, 0.1, 0.108), (1.44, 0.162, 0.085, 0.095),
            (1.475, 0.128, 0.07, 0.08), (1.5, 0.072, 0.058, 0.06)]
    zs = [0.86, 0.9, 0.95, 1.0, 1.02, 1.05, 1.085, 1.115, 1.125, 1.16, 1.2, 1.24, 1.28, 1.32, 1.36, 1.4, 1.44,
          1.475, 1.5]
    s = K.torso(f, rows_at(keys, zs), cap0=C["pants"], cap1=C["skin"],
                chest=lambda z: 0.012 * K._g(z, 1.27, 0.045))
    zb = s.zs

    def band_y(z0, z1):
        return s.px(0, s.v_of_z(z1))[1], s.px(0, s.v_of_z(z0))[1]

    def zrect(z0, z1):
        a, b = band_y(z0, z1)
        return (s.rect[0], a, s.rect[2], b)

    cv.rect(s.rect, C["top"])
    cv.rect(zrect(0.86, 1.0), C["pants"])
    cv.noise(zrect(0.86, 1.0), 0.06, cell=2, seed=21)
    cv.rect(zrect(1.0, 1.02), C["pants_seam"])                              # waistband
    for a in (-40, 40, 160, 200):                                           # belt loops
        x, y = s.at(a, 1.01)
        cv.rect((x - 1.5, y - 4, x + 1.5, y + 4), C["pants_dark"])
    cv.rect(zrect(1.02, 1.115), C["skin"])                                  # the midriff
    x, y = s.at(0, 1.06)
    cv.ellipse(x, y, 1.5, 2.2, C["shade"], 0.8, within=s.rect)               # navel
    cv.rect(zrect(1.115, 1.13), C["top_black"])                              # crop-top hem
    cv.rect(zrect(1.31, 1.36), C["top_white"])                               # colour-block
    cv.rect(zrect(1.3, 1.312), C["top_black"])
    cv.rect(zrect(1.36, 1.372), C["top_black"])
    cv.rect(zrect(1.475, 1.5), C["top_black"])                               # neck rib
    cv.noise(zrect(1.13, 1.5), 0.04, cell=2, seed=22)
    shade_body(cv, s, (0, 0, 0), zs=(1.25,), alpha=0.22)
    x, y = s.at(0, 1.2)
    cv.ellipse(x, y, 18, 6, C["top_dark"], 0.35, soft=1.0, within=s.rect)      # under the bust
    K.neck(f, C["skin"], r=0.05)
    K.torus(f, (0, 0.008, 1.53), (0, 0, 1), (0, -1, 0), 0.057, 0.0065, C["gold"], "necklace", segs=16, sides=4)

    hs = K.head(f, K.face_shape(nose=0.85, lips=1.6, cheek=1.3, chin=0.9, jaw=0.8), width=0.97, cap=C["skin"])
    TK.paint_face(cv, _face_base(cv, hs, C), dict(
        skin=C["skin"], shade=C["shade"], sclera=C["sclera"], iris=C["iris"], lash=C["lash"], brow=C["brow"],
        lip=C["lip"], blush=C["blush"], eye_deg=22, eye_z=1.673, brow_z=1.692, nose_z=1.628, mouth_z=1.597,
        mouth_deg=15, eye_w=10, eye_h=0.0064, lashes=True, brow_w=(2.6, 2.4, 2.0, 1.2)))
    x, y = hs.at(0, 1.597)                                                   # brown lip liner
    ppd, ppm = hs.px_per_deg(), hs.px_per_m()
    cv.ellipse(x, y, 15.5 * ppd, 0.0095 * ppm, C["liner"], 0.6, within=hs.rect)
    cv.ellipse(x, y - 0.0035 * ppm, 14.5 * ppd, 0.0034 * ppm, mix(C["lip"], C["shade"], 0.2), 1.0, within=hs.rect)
    cv.ellipse(x, y + 0.0045 * ppm, 13 * ppd, 0.0046 * ppm, C["lip"], 1.0, within=hs.rect)
    cv.line(x - 15 * ppd, y, x + 15 * ppd, y, 1.2, C["liner"], 0.9, within=hs.rect)
    K.ears(f, hs.yc, mix(C["skin"], C["shade"], 0.25), width=0.97, size=0.9)
    # Slicked back into a high ponytail; hoops; the scrunchie.
    sleek = [(1.812, 0.004, 0.004, 0.005, 0, 0.002), (1.803, 0.05, 0.046, 0.06, 0, 0.012),
             (1.792, 0.072, 0.07, 0.085, 0, 0.013), (1.776, 0.084, 0.082, 0.098, 0, 0.014),
             (1.757, 0.087, 0.086, 0.104, 12, 0.014), (1.735, 0.085, 0.09, 0.106, 32, 0.012),
             (1.712, 0.085, 0.091, 0.106, 52, 0.011), (1.69, 0.085, 0.09, 0.106, 76, 0.01),
             (1.665, 0.084, 0.088, 0.104, 104, 0.01), (1.635, 0.082, 0.085, 0.099, 122, 0.01),
             (1.6, 0.074, 0.08, 0.092, 136, 0.01)]
    sh = K.hair_shell(f, sleek, hs.yc, M=11, colour=C["hair"])
    TK.hair_strands(cv, sh.rect, C["hair"], C["hair_dark"], C["hair_light"], seed=31, angle=80)
    x0, y0, x1, y1 = sh.rect
    for k in range(5):                                                       # combed-back shine
        cv.line(x0 + (x1 - x0) * (0.12 + k * 0.06), y0 + 4, x0 + (x1 - x0) * (0.1 + k * 0.06), y1 - 6, 1.4,
                C["hair_light"], 0.5)
    yc = hs.yc
    path = [((0, yc + 0.07, 1.79), 0.03, 0.03), ((0, yc + 0.095, 1.805), 0.037, 0.037),
            ((0, yc + 0.12, 1.806), 0.04, 0.036), ((0, yc + 0.148, 1.785), 0.042, 0.037),
            ((0, yc + 0.166, 1.745), 0.043, 0.037), ((0, yc + 0.175, 1.695), 0.041, 0.035),
            ((0, yc + 0.172, 1.645), 0.038, 0.032), ((0, yc + 0.164, 1.595), 0.033, 0.029),
            ((0, yc + 0.152, 1.545), 0.027, 0.024), ((0, yc + 0.14, 1.5), 0.018, 0.017),
            ((0, yc + 0.13, 1.46), 0.006, 0.006)]
    sp = K.tube(f, path, "ponytail", None, n=8, cap0=C["hair"], cap1=C["hair_dark"], rect=K.LAYOUT["hair2"])
    TK.hair_strands(cv, sp.rect, C["hair"], C["hair_dark"], C["hair_light"], seed=32, length=sp.h * 0.4)
    x0, y0, x1, y1 = sp.rect
    cv.rect((x0, y0, x1, y0 + (y1 - y0) * 0.1), C["top"])                     # scrunchie
    cv.noise((x0, y0, x1, y0 + (y1 - y0) * 0.1), 0.2, cell=2, seed=33)
    K.torus(f, (0, yc + 0.09, 1.802), (0, 0.6, 0.35), (0, 0, 1), 0.04, 0.014, C["top"], "ponytail", segs=10,
            sides=4)
    for sx in (1, -1):
        K.torus(f, (sx * 0.089, yc + 0.012, 1.585), (1, 0, 0), (0, 0, 1), 0.031, 0.0045, C["gold"], "earring",
                segs=16, sides=4)

    stops = [("u", -0.15, 0.052, 0.04), ("u", 0.06, 0.054, 0.05), ("u", 0.32, 0.05, 0.047),
             ("u", 0.62, 0.047, 0.045), ("u", 0.88, 0.044, 0.042), ("f", 0.1, 0.042, 0.04),
             ("f", 0.4, 0.04, 0.038), ("f", 0.7, 0.038, 0.036), ("f", 0.9, 0.036, 0.035), ("f", 1.0, 0.035, 0.034)]
    for side in ("L", "R"):
        ss = K.sleeve(f, side, stops, n=12, cuff_colour=C["top_black"], lining=0.75)
        K.mitten(f, side, C["skin"], size=0.92)
    cv.rect(ss.rect, C["top"])
    x0, y0, x1, y1 = ss.rect
    xm = (x0 + x1) / 2
    cv.rect((xm - 9, y0, xm + 9, y1), C["top_white"])                       # the stripe down the arm
    cv.rect((xm - 11, y0, xm - 9, y1), C["top_black"])
    cv.rect((xm + 9, y0, xm + 11, y1), C["top_black"])
    cv.rect((x0, y1 - (y1 - y0) * 0.1, x1, y1), C["top_black"])              # cuffs
    shade_tube(cv, ss, (0, 0, 0), (1, 1, 1), alpha=0.2)

    rows = [(0.97, 0.07, 0.075), (0.9, 0.082, 0.087), (0.82, 0.087, 0.09), (0.74, 0.088, 0.09),
            (0.66, 0.087, 0.089), (0.59, 0.084, 0.086), (0.54, 0.083, 0.085), (0.5, 0.082, 0.084),
            (0.45, 0.081, 0.082), (0.4, 0.08, 0.08), (0.35, 0.078, 0.078), (0.31, 0.074, 0.074),
            (0.29, 0.062, 0.062), (0.275, 0.056, 0.056)]
    for side in ("L", "R"):
        sl = K.leg(f, side, rows)
    cv.rect(sl.rect, C["pants"])
    cv.noise(sl.rect, 0.05, cell=2, seed=34)
    x0, y0, x1, y1 = sl.rect
    px, _ = sl.px(0.5, 0)                                                    # cargo pocket on the outer thigh
    _, py0 = sl.px(0, sl.v_of_z(0.74))
    _, py1 = sl.px(0, sl.v_of_z(0.58))
    cv.rect((px - 13, py0, px + 13, py1), C["pants_dark"])
    cv.rect((px - 14, py0 - 1, px + 14, py0 + 5), C["pants_seam"])
    cv.line(px - 13, py0 + 5, px + 13, py0 + 5, 1, C["pants"], 0.5)
    cv.line(px, y0, px, y1, 1.2, C["pants_seam"], 0.8)                        # outside seam
    for v in (0.86, 0.92):                                                   # bloused over the boots
        y = y0 + (y1 - y0) * v
        cv.line(x0, y, x1, y + 2, 2.0, C["pants_dark"], 0.6)
    for side in ("L", "R"):
        secs = [(y, w + 0.002, h + 0.008) for y, w, h in K.SHOE_SECS]
        K.shoe(f, side, secs=secs, sole=C["sole"], welt=C["boot_lt"], sole_h=0.034, welt_h=0.042,
               shaft=[(0.05, 0.056), (0.13, 0.058), (0.21, 0.06), (0.29, 0.064), (0.3, 0.064)], flat=C["boot"])
    sr = K.LAYOUT["shoe"]
    cv.rect(sr, C["boot"])
    cv.noise(sr, 0.1, cell=3, seed=35)
    x0, y0, x1, y1 = sr
    xm = (x0 + x1) / 2
    for k in range(10):                                                      # laced all the way up
        y = y0 + 3 + k * 7.5
        cv.line(xm - 9, y, xm + 9, y + 4, 1.5, C["lace"], 0.9)
        cv.line(xm + 9, y, xm - 9, y + 4, 1.5, C["lace"], 0.9)


# ============================================================================================
# Susan
# ============================================================================================

SUSAN = K.palette(
    skin="#f0c6a6", shade="#d39b7d", freckle="#c98d68", blush="#ea9e8a", sclera="#f6f1ea", iris="#4c7a6a",
    lash="#3a2418", brow="#5b3a24", lip="#cf7b72",
    hair="#6e4529", hair_dark="#4a2c18", hair_light="#93623e", headband="#7a2433",
    sweater="#3e6b52", cable="#4e7e62", rib="#2f5640", blouse="#f6f3ea",
    jeans="#93adcc", jeans_light="#b4c7de", jeans_seam="#7894b6", sock="#f2f0ea",
    shoe="#f2f0ea", shoe_sole="#ddd6c8", stripe="#2f4f7a", lace="#cfccc4",
)


def susan(f):
    C, cv = SUSAN, f.cv
    keys = [(0.86, 0.19, 0.118, 0.13), (0.9, 0.192, 0.118, 0.132), (0.97, 0.186, 0.112, 0.125),
            (1.04, 0.175, 0.105, 0.115), (1.11, 0.172, 0.105, 0.11), (1.18, 0.175, 0.115, 0.108),
            (1.25, 0.18, 0.125, 0.108), (1.32, 0.184, 0.122, 0.11), (1.385, 0.185, 0.105, 0.11),
            (1.44, 0.168, 0.088, 0.098), (1.475, 0.13, 0.072, 0.082), (1.5, 0.075, 0.06, 0.062)]
    zs = [0.86, 0.885, 0.92, 0.97, 1.03, 1.09, 1.15, 1.21, 1.26, 1.31, 1.355, 1.395, 1.43, 1.46, 1.48, 1.5]
    s = K.torso(f, rows_at(keys, zs), cap0=C["jeans"], cap1=C["skin"],
                chest=lambda z: 0.011 * K._g(z, 1.27, 0.05))
    TK.knit(cv, s.rect, C["sweater"], C["cable"], cable_every=21, seed=41)

    def zrect(z0, z1):
        a = s.px(0, s.v_of_z(z1))[1]
        b = s.px(0, s.v_of_z(z0))[1]
        return (s.rect[0], a, s.rect[2], b)

    rr = zrect(0.86, 0.9)                                                    # ribbed hem
    cv.rect(rr, C["rib"])
    for k in range(int(rr[0]), int(rr[2]), 3):
        cv.rect((k, rr[1], k + 1, rr[3]), mix(C["rib"], (0, 0, 0), 0.3))
    cv.rect(zrect(1.475, 1.5), C["blouse"])                                  # the blouse collar
    for side in (1, -1):
        x, y = s.at(side * 14, 1.47)
        cv.ellipse(x, y, 9, 7, C["blouse"], 1.0, within=s.rect)
        cv.line(x - side * 8, y - 2, x + side * 6, y + 6, 1.0, mix(C["blouse"], (0, 0, 0), 0.25), 0.7,
                within=s.rect)
    cv.rect(zrect(1.465, 1.477), C["rib"], 0.8)                              # the crewneck rib, under it
    shade_body(cv, s, (0, 0, 0), zs=(1.25,), alpha=0.22)
    x, y = s.at(0, 1.2)
    cv.ellipse(x, y, 20, 7, (0, 0, 0), 0.18, soft=1.0, within=s.rect)
    K.neck(f, C["skin"], r=0.049)

    def freckles_on(i, j):
        return None

    hs = K.head(f, K.face_shape(nose=0.8, lips=1.2, cheek=1.2, chin=0.85, jaw=0.7), width=0.97, cap=C["skin"])
    TK.paint_face(cv, _face_base(cv, hs, C), dict(
        skin=C["skin"], shade=C["shade"], sclera=C["sclera"], iris=C["iris"], lash=C["lash"], brow=C["brow"],
        lip=C["lip"], blush=C["blush"], freckles=C["freckle"], eye_deg=22, eye_z=1.673, brow_z=1.693,
        nose_z=1.628, mouth_z=1.598, mouth_deg=14, eye_w=10, eye_h=0.0064, lashes=True,
        brow_w=(2.6, 2.4, 2.0, 1.3)))
    # Big shoulder-length curls with a velvet headband; a few loose ringlets round the face.
    curls = [(1.835, 0.004, 0.004, 0.005, 3, 0.002), (1.826, 0.056, 0.052, 0.064, 3, 0.026),
             (1.812, 0.084, 0.082, 0.094, 4, 0.032), (1.792, 0.104, 0.102, 0.114, 6, 0.036),
             (1.768, 0.117, 0.114, 0.126, 13, 0.038), (1.74, 0.124, 0.12, 0.132, 26, 0.04),
             (1.71, 0.128, 0.122, 0.136, 36, 0.041), (1.675, 0.132, 0.122, 0.14, 45, 0.042),
             (1.64, 0.136, 0.119, 0.143, 51, 0.042), (1.6, 0.14, 0.114, 0.146, 55, 0.04),
             (1.56, 0.143, 0.108, 0.148, 57, 0.038), (1.52, 0.145, 0.103, 0.149, 59, 0.034),
             (1.488, 0.146, 0.1, 0.148, 60, 0.03)]
    sh = K.hair_shell(f, curls, hs.yc, M=13, bumps=lambda i: 0.014 if i >= 3 else 0.007,
                      rag=[0, -0.03, -0.01, -0.035, 0, -0.025, -0.01, -0.03, 0, -0.02, -0.012, -0.028, 0],
                      colour=C["hair"])
    TK.hair_strands(cv, sh.rect, C["hair"], C["hair_dark"], C["hair_light"], seed=42, count=1400, length=7,
                    curl=1.8, width=1.7)
    x0, y0, x1, y1 = sh.rect
    vb0, vb1 = sh.vs[2], sh.vs[3]                                            # the headband (outer half)
    cv.rect((x0, y0 + vb0 * (y1 - y0), x0 + (x1 - x0) * 0.5, y0 + vb1 * (y1 - y0)), C["headband"])
    cv.noise((x0, y0 + vb0 * (y1 - y0), x0 + (x1 - x0) * 0.5, y0 + vb1 * (y1 - y0)), 0.08, cell=2, seed=43)
    for side in (1, -1):                                                     # ringlets framing the face
        for x0_, z0, ln in ((0.075, 1.7, 0.09), (0.095, 1.66, 0.1)):
            path = []
            for k in range(6):
                t = k / 5
                p = Vector((side * (x0_ + 0.012 * math.sin(t * 9)), hs.yc - 0.085 + 0.01 * t,
                            z0 - ln * t))
                path.append((p, 0.012 * (1 - 0.4 * t), 0.01))
            K.tube(f, path, "hair_lock", None, n=4, ref=(0, -1, 0), cap1=C["hair_dark"], rect="hair2")
    for k in range(7):                                                       # ringlets round the ends
        a = math.radians(120 + k * 20)
        x0_, y0_ = math.sin(a) * 0.15, hs.yc - math.cos(a) * 0.15
        path = []
        for m in range(5):
            t = m / 4
            path.append((Vector((x0_ * (1 + 0.05 * t) + 0.01 * math.sin(t * 8), y0_ * (1 + 0.05 * t),
                                 1.52 - 0.07 * t - 0.01 * (k % 3))), 0.016 * (1 - 0.5 * t), 0.014 * (1 - 0.5 * t)))
        K.tube(f, path, "hair_lock", None, n=5, ref=(0, 0, 1), cap1=C["hair_dark"], rect="hair2")
    TK.hair_strands(cv, K.LAYOUT["hair2"], C["hair"], C["hair_dark"], C["hair_light"], seed=44, curl=1.8,
                    length=6, width=1.6)

    stops = [("u", -0.15, 0.058, 0.044), ("u", 0.06, 0.061, 0.056), ("u", 0.32, 0.058, 0.054),
             ("u", 0.62, 0.055, 0.051), ("u", 0.88, 0.052, 0.048), ("f", 0.1, 0.05, 0.047),
             ("f", 0.4, 0.05, 0.047), ("f", 0.7, 0.051, 0.048), ("f", 0.86, 0.05, 0.047),
             ("f", 0.93, 0.043, 0.041), ("f", 1.02, 0.04, 0.038)]
    for side in ("L", "R"):
        ss = K.sleeve(f, side, stops, n=12, cuff_colour=C["rib"], lining=0.75)
        K.mitten(f, side, C["skin"], size=0.92)
    TK.knit(cv, ss.rect, C["sweater"], C["cable"], cable_every=32, seed=45)
    x0, y0, x1, y1 = ss.rect
    rr = (x0, y1 - (y1 - y0) * 0.15, x1, y1)
    cv.rect(rr, C["rib"])
    for k in range(int(x0), int(x1), 3):
        cv.rect((k, rr[1], k + 1, rr[3]), mix(C["rib"], (0, 0, 0), 0.3))
    shade_tube(cv, ss, (0, 0, 0), (1, 1, 1), alpha=0.2)

    rows = [(0.97, 0.072, 0.076), (0.9, 0.082, 0.086), (0.82, 0.082, 0.086), (0.74, 0.079, 0.082),
            (0.66, 0.074, 0.077), (0.58, 0.068, 0.07), (0.53, 0.065, 0.067), (0.49, 0.064, 0.066),
            (0.44, 0.062, 0.063), (0.36, 0.059, 0.059), (0.27, 0.055, 0.055), (0.2, 0.053, 0.053),
            (0.175, 0.06, 0.06), (0.135, 0.06, 0.06)]
    for side in ("L", "R"):
        sl = K.leg(f, side, rows, hem_inner=0.045, hem_colour=C["jeans_seam"])
    TK.denim(cv, sl.rect, C["jeans"], C["jeans_light"], seed=46)
    x, y = sl.px(0.25, 0.25)
    cv.ellipse(x, y, sl.w * 0.15, sl.h * 0.15, C["jeans_light"], 0.5, soft=1.0, within=sl.rect)
    x0, y0, x1, y1 = sl.rect
    cuff0 = y0 + (y1 - y0) * sl.v_of_z(0.175)
    cv.rect((x0, cuff0, x1, y1), C["jeans_light"])                            # rolled cuffs
    cv.line(x0, cuff0, x1, cuff0, 1.5, C["jeans_seam"], 0.8)
    xs, _ = sl.px(0.5, 0)
    cv.line(xs, y0, xs, cuff0, 1.2, C["jeans_seam"], 0.7)
    for side in ("L", "R"):
        secs = [(y, w - 0.004, h * 0.7) for y, w, h in K.SHOE_SECS]
        K.shoe(f, side, secs=secs, sole=C["shoe_sole"], welt=C["stripe"], sole_h=0.018, welt_h=0.026,
               shaft=[(0.05, 0.043), (0.14, 0.045)], shaft_colour=C["sock"], flat=C["shoe"])
    sr = K.LAYOUT["shoe"]
    cv.rect(sr, C["shoe"])
    cv.noise(sr, 0.04, cell=2, seed=47)
    x0, y0, x1, y1 = sr
    xm = (x0 + x1) / 2
    for k in range(4):
        y = y0 + (y1 - y0) * 0.4 + k * 6
        cv.line(xm - 8, y, xm + 8, y + 2, 1.5, C["lace"], 0.9)
    cv.rect((x0, y1 - 6, x1, y1), C["shoe_sole"], 0.9)


# name: (height m, builder, file name, movement style). The style picks the clip set
# (make_test_anims.py): "male", "female", or "tactical" for police or soldier characters of either sex.
FIGURES = {"mikey": (1.78, mikey, "grunge", "male"), "dylan": (1.83, dylan, "dylan", "male"),
           "monica": (1.65, monica, "monica", "female"), "susan": (1.67, susan, "susan", "female")}


def build(name, style=None, blend=None, glb=None):
    """Build one investigator. style, blend, glb override the defaults (e.g. to try another style)."""
    height, fn, file, default_style = FIGURES[name]
    blend = blend or os.path.join(K.HERE, "models", f"investigator_{file}.blend")
    glb = glb or os.path.join(K.REPO, "public", "models", "investigators", f"{file}.glb")
    return K.build(name, height, fn, blend, glb, image_name=f"{name}_colour", style=style or default_style)


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_investigators.py")
    ap.add_argument("--who", default=",".join(FIGURES))
    ap.add_argument("--style", choices=["male", "female", "tactical"],
                    help="movement style for everyone built (default: each figure's own)")
    ap.add_argument("--out", help="write .blend/.glb to this folder instead of the repo (to try a style)")
    a = ap.parse_args(argv)
    for name in a.who.split(","):
        name = name.strip()
        blend = glb = None
        if a.out:
            tag = f"{name}_{a.style}" if a.style else name
            blend, glb = os.path.join(a.out, f"{tag}.blend"), os.path.join(a.out, f"{tag}.glb")
        build(name, a.style, blend, glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
