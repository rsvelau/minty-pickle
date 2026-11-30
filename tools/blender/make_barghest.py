"""Midnight Shift: the Barghest (Blender 5.3), built to docs/CHARACTER_RIGS.md (monster).

The black dog of the legends: a huge, shaggy hound (~1 m at the shoulder, calf-sized), fur blacker than
black, a heavy mane and ragged fringes, glowing red eyes, panting with its mouth open and its tongue out.
Swirls of darkness coil round it: three ribbons, each on its own bone (`wisp_1`..`wisp_3`, parented to
`root`) that every clip spins round the hound.

  - rig: make_rig.py `quadruped` plan at 1.25 (24 bones) plus the three wisp bones: 27, sockets included;
    clips Death_Gaze, Stalk, Shadow_Trap from the card;
  - `body`: one flat-shaded mesh, colours in `Col`, plus the glowing eyes (second material);
  - `shadow`: a blocky stand-in for the dog (the darkness doesn't cast);
  - skinning: automatic weights, then limited part by part (each wisp 100% to its bone);
  - clips: make_hound_anims.py. No Death (it can't be killed: its health is "–") and no Attack_Ranged;
  - Collection Exporter to public/models/monsters/barghest.glb.

  blender --background --factory-startup --python make_barghest.py -- [--blend ...] [--glb ...]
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
import make_hound_anims  # noqa: E402
import make_rig  # noqa: E402
import texture_kit as TK  # noqa: E402
import make_werewolf as WW  # noqa: E402
from make_grunge import tube_ring  # noqa: E402

BLEND = os.path.join(HERE, "models", "barghest.blend")
GLB = os.path.join(K.REPO, "public", "models", "monsters", "barghest.glb")
HEIGHT = 1.25
TRI_LIMIT = 6000

C = K.palette(
    fur="#141417", fur2="#1b1b20", sheen="#2a2a32", black="#09090b", nose="#050506",
    gum="#3a1015", tongue="#66232c", fang="#d9d2bf", claw="#3a3633",
    dark1="#0d0a12", dark2="#1a1424", dark3="#261c36",
)
EYE = (1.0, 0.04, 0.02)
WISP_BONES = ("wisp_1", "wisp_2", "wisp_3")


def add_wisp_bones(rig):
    """Three bones at the origin, pointing up, parented to root: the swirls spin round them."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    col = rig.data.collections["DEF"]
    for i, n in enumerate(WISP_BONES):
        b = eb.new(n)
        b.head, b.tail = Vector((0, 0, 0.05 * i)), Vector((0, 0, 0.05 * i + 0.3))
        b.parent = eb["root"]
        b.use_deform = True
        col.assign(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    for n in WISP_BONES:
        rig.pose.bones[n].rotation_mode = "QUATERNION"


def shaggy(i, j, n):
    """Fur colour: mostly black, a little sheen so the form reads."""
    if (i * 5 + j * 3) % 11 == 0:
        return C["sheen"]
    if (i + j) % 3 == 0:
        return C["fur2"]
    if (i * 2 + j) % 7 == 0:
        return C["black"]
    return C["fur"]


# The atlas (px): each part's rectangle; the legs share by front/hind, the three wisps share one.
LAYOUT = {
    "body": (0, 0, 256, 224), "head": (256, 0, 512, 144), "neck": (256, 144, 384, 272),
    "fleg": (384, 144, 448, 400), "hleg": (448, 144, 512, 400), "tail": (0, 224, 128, 352),
    "jaw": (128, 224, 256, 288), "paw": (128, 288, 256, 352), "wisp": (0, 352, 384, 504),
    "tongue": (384, 400, 448, 448), "ear": (448, 400, 504, 448),
}


def build_body(w):
    B, cv = w.B, w.f.cv
    cone, tuft, resample, surf = WW.cone, WW.tuft, WW.resample, WW.surf
    shag = (C["fur2"], C["black"], C["sheen"])

    # -- body: rump to chest, along the back ----------------------------------------------------
    keys = [  # y, z, half-width, belly depth, back height
        (0.53, 0.93, 0.15, 0.14, 0.12), (0.44, 0.92, 0.235, 0.22, 0.15), (0.3, 0.91, 0.25, 0.22, 0.16),
        (0.15, 0.91, 0.225, 0.18, 0.15), (0.0, 0.92, 0.24, 0.22, 0.15), (-0.15, 0.93, 0.265, 0.3, 0.16),
        (-0.3, 0.95, 0.275, 0.34, 0.18), (-0.42, 0.97, 0.255, 0.32, 0.19), (-0.51, 1.0, 0.205, 0.26, 0.18),
    ]
    rows = resample(keys, 19)
    centres = [Vector((0, y, z)) for y, z, *_ in rows]
    axes = [-a for a in WW.tangents(centres)]          # pointing forward: column 0 under the belly
    N = 28
    rings = []
    for i, ((y, z, W, df, db), c, ax) in enumerate(zip(rows, centres, axes)):
        def bump(j, i=i):
            if j in (0, 1, 2, 26, 27) and 4 <= i <= 15:
                return 0.11 if (i + j) % 2 else 0.02     # ragged belly fringe
            if 8 <= j <= 20:
                return 0.07 if (i + j) % 2 else -0.02     # shaggy flanks and back
            return 0.03 if (i + j) % 2 else 0.0
        rings.append(WW.prof_ring(c, ax, W, df, db, N, p=2.2, bump=bump))
    s = surf(LAYOUT["body"], rings)
    B.loft_tex(rings, "body", s, cap0=C["fur"], cap1=C["fur"])
    TK.fur(cv, s.rect, C["fur"], C["black"], C["sheen"], seed=1, length=11, angle=0)
    for i in range(2, len(rings) - 1):                  # tufts up the spine, hanging under the belly, flanks
        top = rings[i][14]
        tuft(w, top, (0.25 * (-1) ** i, 0.3, 1), 0.08, 0.045, shag[i % 3], "body", back=(0, 0.05, 0))
        if 4 <= i <= 15:
            bot = rings[i][0]
            tuft(w, bot, (0.3 * (-1) ** i, 0.2, -1), 0.09, 0.05, C["black"], "body", back=(0, 0.03, 0))
        if i % 2 == 0:
            for jj in (9, 19):
                p0 = rings[i][jj]
                tuft(w, p0, (p0 - centres[i]), 0.06, 0.04, shag[(i + jj) % 3], "body", back=(0, 0.06, -0.02))

    # -- neck and mane --------------------------------------------------------------------------
    nk = [((0, -0.42, 1.0), 0.2, 0.26, 0.2, 0.05), ((0, -0.49, 1.06), 0.205, 0.24, 0.21, 0.1),
          ((0, -0.55, 1.12), 0.19, 0.2, 0.2, 0.16), ((0, -0.6, 1.17), 0.16, 0.16, 0.17, 0.1),
          ((0, -0.64, 1.22), 0.13, 0.13, 0.14, 0.06)]
    nc = [Vector(c) for c, *_ in nk]
    nr = [WW.prof_ring(c, a, W, df, db, 20, p=2.2, bump=lambda j, b=b: b if j % 2 else -b * 0.3)
          for c, a, (c0, W, df, db, b) in zip(nc, WW.tangents(nc), nk)]
    sn = surf(LAYOUT["neck"], nr)
    B.loft_tex(nr, "neck", sn)
    TK.fur(cv, sn.rect, C["fur2"], C["black"], C["sheen"], seed=2, length=9)
    for ring_k, (cy, cz, rad, ln, n) in enumerate(((-0.53, 1.11, 0.18, 0.15, 16), (-0.47, 1.05, 0.21, 0.12, 14))):
        for k in range(n):                                           # the mane: two rows of shaggy spikes
            a = 2 * math.pi * (k + 0.5 * ring_k) / n
            base = Vector((math.sin(a) * rad, cy, cz + math.cos(a) * rad * 0.95))
            tuft(w, base, (math.sin(a), 0.7, math.cos(a)), ln, 0.055, shag[k % 3], "neck", back=(0, 0.04, 0.0))

    # -- head: a broad skull and a heavy muzzle, mouth open --------------------------------------
    O = Vector((0, -0.66, 1.25))
    fwd = Vector((0, -1, -0.18)).normalized()
    up = Vector((0, 0, 1))
    up = (up - up.dot(fwd) * fwd).normalized()
    side = Vector((1, 0, 0))

    def hp(d, x, z):
        return O + fwd * d + side * x + up * z

    heads = resample([(-0.07, 0.1, 0.09, -0.08), (0.0, 0.135, 0.12, -0.1), (0.07, 0.14, 0.115, -0.09),
                      (0.14, 0.115, 0.085, -0.06), (0.19, 0.085, 0.064, -0.045), (0.27, 0.075, 0.056, -0.04),
                      (0.33, 0.065, 0.05, -0.036), (0.36, 0.035, 0.028, -0.024)], 14)
    prof = [(0, 1), (0.3, 0.985), (0.58, 0.9), (0.8, 0.74), (0.95, 0.5), (1, 0.2), (0.98, -0.1), (0.9, -0.42),
            (0.72, -0.78), (0, -1.0), (-0.72, -0.78), (-0.9, -0.42), (-0.98, -0.1), (-1, 0.2), (-0.95, 0.5),
            (-0.8, 0.74), (-0.58, 0.9), (-0.3, 0.985)]
    hrings = [[hp(d, hw * px, (top if pz > 0 else -bot) * pz) for px, pz in prof] for d, hw, top, bot in heads]
    sh = surf(LAYOUT["head"], hrings, seam=0.5)
    B.loft_tex(hrings, "head", sh, cap0=C["fur"], cap1=C["nose"])
    TK.fur(cv, sh.rect, C["fur"], C["black"], C["sheen"], seed=3, length=6, angle=0)
    x0, y0, x1, y1 = sh.rect
    cv.rect((x0, y0 + (y1 - y0) * sh.vs[7], x1, y1), C["black"], 0.55)       # the muzzle, blacker
    cv.rect((x0 + (x1 - x0) * 0.3, y0 + (y1 - y0) * sh.vs[12], x0 + (x1 - x0) * 0.7, y1), C["nose"])
    for xa, xb in ((x0, x0 + (x1 - x0) * 0.07), (x1 - (x1 - x0) * 0.07, x1)):  # roof of the open mouth
        cv.rect((xa, y0 + (y1 - y0) * sh.vs[6], xb, y1), C["gum"])
    for u in (0.36, 0.64):                                                   # heavy brows
        xb, _ = sh.px(u, 0)
        cv.ellipse(xb, y0 + (y1 - y0) * sh.vs[6], 12, 4, C["black"], 0.9, soft=0.8, within=sh.rect)
    for sx in (1, -1):
        c = hp(0.15, sx * 0.075, 0.066)                                      # glowing eyes
        n = (fwd * 0.75 + side * sx * 0.5 + up * 0.35).normalized()
        c = c + n * 0.012
        a = (up - up.dot(n) * n).normalized() * 0.021
        b = n.cross(a).normalized() * 0.034
        ids = B.ring([c + a, c + b, c - a, c - b], "head")
        tip = B.ring([c + n * 0.011], "head")[0]
        for j in range(4):
            B.face((ids[j], ids[(j + 1) % 4], tip), C["black"])
            w.glow.add(len(B.faces) - 1)
        base = hp(0.0, sx * 0.105, 0.09)                                     # ears: laid back, ragged
        cone(w, base, base + up * 0.085 - fwd * 0.13 + side * sx * 0.05, 0.055, C["black"], "head", sides=5, ref=fwd)
        cone(w, base + side * sx * 0.02, base + up * 0.05 - fwd * 0.1 + side * sx * 0.08, 0.03, C["fur2"], "head",
             sides=4, ref=fwd)
        for d, z, ln in ((0.03, -0.03, 0.14), (0.08, -0.07, 0.11), (-0.03, 0.02, 0.11)):   # shaggy cheeks
            b0 = hp(d, sx * 0.135, z)
            cone(w, b0, b0 + side * sx * 0.07 - fwd * ln - up * 0.03, 0.04, shag[int(d * 100) % 3], "head", sides=4,
                 ref=fwd)
        for dd, dz in ((0.31, 0.045), (0.26, 0.028)):                       # fangs
            f0 = hp(dd, sx * (0.04 if dd > 0.3 else 0.055), -0.034)
            cone(w, f0, f0 - up * dz + fwd * 0.005, 0.009, C["fang"], "head")

    # Lower jaw (opens on its bone) with a tongue lolling out over the side.
    jaw = resample([(0.05, 0.11, -0.075, -0.14), (0.13, 0.09, -0.066, -0.125), (0.21, 0.07, -0.05, -0.1),
                    (0.3, 0.058, -0.044, -0.082), (0.34, 0.032, -0.044, -0.064)], 9)
    jprof = [(-1, 1), (-0.5, 1.05), (0.5, 1.05), (1, 1), (0.92, 0.3), (0.6, -0.4), (0, -0.6), (-0.6, -0.4),
             (-0.92, 0.3)]
    jr = [[hp(d, hw * px, top if pz >= 1 else bot + (top - bot) * (pz + 0.6) / 1.6) for px, pz in jprof]
          for d, hw, top, bot in jaw]
    sj = surf(LAYOUT["jaw"], jr)
    B.loft_tex(jr, "jaw", sj, cap0=C["fur"], cap1=C["black"])
    TK.fur(cv, sj.rect, C["black"], C["fur"], C["sheen"], seed=4, length=5, angle=0)
    x0, y0, x1, y1 = sj.rect
    cv.rect((x0, y0, x0 + (x1 - x0) * 0.34, y1), C["gum"])
    for sx in (1, -1):
        for dd in (0.29, 0.24):
            f0 = hp(dd, sx * (0.036 if dd > 0.25 else 0.05), -0.042)
            cone(w, f0, f0 + up * 0.034, 0.008, C["fang"], "jaw")
    tpath = resample([(0.12, 0.0, -0.06), (0.22, 0.01, -0.055), (0.32, 0.03, -0.06), (0.39, 0.05, -0.1),
                      (0.42, 0.06, -0.16), (0.425, 0.062, -0.19)], 9)
    trs = []
    for k, (d, x, z) in enumerate(tpath):
        p = hp(d, x, z)
        wd = 0.042 * (1 - 0.5 * (k / (len(tpath) - 1)) ** 2)
        trs.append([p - side * wd, p - side * wd * 0.4 + up * 0.006, p + side * wd * 0.4 + up * 0.006,
                    p + side * wd, p + side * wd * 0.6 + up * 0.014, p - side * wd * 0.6 + up * 0.014])
    stg = surf(LAYOUT["tongue"], trs)
    B.loft_tex(trs, "jaw", stg, cap0=C["tongue"], cap1=C["tongue"])
    tr_ = LAYOUT["tongue"]
    cv.rect(tr_, C["tongue"])
    cv.line((tr_[0] + tr_[2]) / 2, tr_[1], (tr_[0] + tr_[2]) / 2, tr_[3], 2, TK.mix(C["tongue"], (0, 0, 0), 0.3), 0.7)
    cv.noise(tr_, 0.08, cell=2, seed=5)

    # -- legs -----------------------------------------------------------------------------------
    for s_ in ("L", "R"):
        sx = 1 if s_ == "L" else -1
        for fore in (True, False):
            if fore:
                a, b, c, d = w.H(f"upperarm_{s_}"), w.H(f"forearm_{s_}"), w.H(f"hand_{s_}"), w.T(f"hand_{s_}")
                radii = [(0.13, 0.14), (0.12, 0.12), (0.09, 0.085), (0.078, 0.072), (0.062, 0.06),
                         (0.055, 0.055), (0.05, 0.052)]
                tag, rect = f"fleg_{s_}", LAYOUT["fleg"]
            else:
                a, b, c, d = w.H(f"thigh_{s_}"), w.H(f"shin_{s_}"), w.H(f"foot_{s_}"), w.T(f"foot_{s_}")
                radii = [(0.165, 0.155), (0.155, 0.145), (0.1, 0.095), (0.082, 0.076), (0.06, 0.058),
                         (0.054, 0.054), (0.05, 0.052)]
                tag, rect = f"hleg_{s_}", LAYOUT["hleg"]
            pts = [a + Vector((0, 0, 0.08)), a + (b - a) * 0.45, b + (a - b) * 0.08, b + (c - b) * 0.35,
                   b + (c - b) * 0.8, c, c + (d - c) * 0.4]
            path = resample([(p, ru, rw) for p, (ru, rw) in zip(pts, radii)], 13)
            rings = []
            for i, ((p, ru, rw), t) in enumerate(zip(path, WW.tangents([q[0] for q in path]))):
                r = tube_ring(p, t, Vector((sx, 0, 0)), ru, rw, 14)
                if i in (2, 4, 6):                       # feathering on the backs of the legs
                    r = [p + (q - p) * (1.22 if j in (6, 7, 8) else 1.0) for j, q in enumerate(r)]
                rings.append(r)
            sl = surf(rect, rings, seam=0.5)
            B.loft_tex(rings, tag, sl)
            for t in (0.3, 0.6):                         # shaggy tufts behind the legs
                p0 = path[int(t * (len(path) - 1))][0]
                tuft(w, p0 + Vector((0, 0.06, 0)), (sx * 0.3, 1, -0.3), 0.08, 0.04, C["black"], tag, back=(0, 0.02, -0.03))
            foot = Vector((d.x, d.y, 0))
            paw = resample([(0.03, 0.065, 0.08), (-0.03, 0.07, 0.068), (-0.1, 0.065, 0.045), (-0.135, 0.04, 0.026)], 6)
            prs = []
            for dy, wd, h in paw:
                cc = foot + Vector((0, dy, 0))
                prs.append([cc + Vector(q) for q in ((wd, 0, 0), (wd, 0, h * 0.6), (wd * 0.6, 0, h), (0, 0, h * 1.05),
                                                     (-wd * 0.6, 0, h), (-wd, 0, h * 0.6), (-wd, 0, 0))])
            sp = surf(LAYOUT["paw"], prs)
            pt = f"paw_{s_}{'f' if fore else 'h'}"
            B.loft_tex(prs, pt, sp, cap0=C["black"], cap1=C["black"])
            for k in range(4):
                b0 = foot + Vector((-0.045 + 0.03 * k, -0.125, 0.012))
                cone(w, b0, b0 + Vector((0, -0.04, -0.012)), 0.009, C["claw"], pt)
    for key, seed in (("fleg", 6), ("hleg", 7)):
        TK.fur(cv, LAYOUT[key], C["fur"], C["black"], C["sheen"], seed=seed, length=9)
    cv.rect(LAYOUT["paw"], C["black"])
    cv.strokes(LAYOUT["paw"], 100, 5, 1.2, (C["fur2"],), alpha=0.6, seed=8, angle=0)

    # -- tail: long, shaggy, hanging --------------------------------------------------------------
    tp = [w.H("tail_1") + Vector((0, -0.05, 0)), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"),
          (w.H("tail_3") + w.T("tail_3")) / 2, w.T("tail_3")]
    trad = [0.06, 0.06, 0.075, 0.08, 0.065, 0.015]
    tl = resample([(p, r) for p, r in zip(tp, trad)], 12)
    trs = []
    for i, ((p, r), t) in enumerate(zip(tl, WW.tangents([q[0] for q in tl]))):
        ring = tube_ring(p, t, Vector((0, 0, 1)), r, r, 14)
        if 3 <= i <= 10:
            ring = [p + (q - p) * (1.28 if (j + i) % 2 else 0.9) for j, q in enumerate(ring)]
        trs.append(ring)
    st = surf(LAYOUT["tail"], trs)
    B.loft_tex(trs, "tail", st, cap1=C["fur"])
    TK.fur(cv, st.rect, C["fur"], C["black"], C["sheen"], seed=9, length=12)

    # -- swirls of darkness: ribbons coiling round the hound, each on its own bone -----------------
    wr = LAYOUT["wisp"]
    cv.rect(wr, C["dark1"])
    cv.strokes(wr, 900, 26, 2.2, (C["dark2"], C["dark3"], C["dark1"], (0.02, 0.01, 0.03)), angle=90, jitter=4,
               alpha=0.7, seed=10)
    cv.noise(wr, 0.15, cell=6, seed=11)

    def ribbon(bone, turns0, sweep, radius, z0, z1, width, wobble, slot):
        n = 22
        rings = []
        for k in range(n):
            u = k / (n - 1)
            a = turns0 + sweep * u
            r = radius * (1 + wobble * math.sin(3 * a))
            p = Vector((math.cos(a) * r, math.sin(a) * r * 1.15, z0 + (z1 - z0) * u))
            tang = Vector((-math.sin(a), math.cos(a) * 1.15, (z1 - z0) / max(sweep * r, 1e-3))).normalized()
            wdt = width * math.sin(math.pi * (0.05 + 0.9 * u)) * (0.75 + 0.35 * math.sin(7 * u + turns0))
            out = Vector((math.cos(a), math.sin(a), 0))
            upv = tang.cross(out).normalized()
            tw = 0.5 * math.sin(4 * u + turns0)
            upv, out = (upv * math.cos(tw) + out * math.sin(tw)), (out * math.cos(tw) - upv * math.sin(tw))
            rings.append([p - upv * wdt, p - upv * wdt * 0.3 + out * 0.012, p + upv * wdt * 0.3 + out * 0.012,
                          p + upv * wdt, p + upv * wdt * 0.3 - out * 0.008, p - upv * wdt * 0.3 - out * 0.008])
        x0, y0, x1, y1 = wr
        third = (x1 - x0) / 3
        sw = TK.Surface((x0 + slot * third, y0, x0 + (slot + 1) * third, y1), [j / 6 for j in range(6)],
                        TK.ring_vs(rings, True))
        B.loft_tex(rings, bone, sw, cap0=C["dark1"], cap1=C["dark1"])

    ribbon("wisp_1", 0.0, 4.4, 0.8, 0.1, 0.95, 0.15, 0.08, 0)
    ribbon("wisp_2", 2.1, 3.8, 0.92, 0.85, 0.18, 0.12, 0.1, 1)
    ribbon("wisp_3", 4.0, 3.2, 0.68, 0.38, 1.25, 0.1, 0.06, 2)
    # thinner, fainter tendrils riding the same bones
    ribbon("wisp_1", 3.0, 2.6, 1.02, 0.55, 0.05, 0.06, 0.12, 2)
    ribbon("wisp_2", 5.2, 2.8, 0.6, 0.2, 1.1, 0.055, 0.1, 0)
    ribbon("wisp_3", 1.0, 2.4, 0.86, 1.15, 0.45, 0.05, 0.08, 1)
    return w


def _allowed(tag, s):
    x = tag[-1] if tag[-1] in "LR" else s
    if tag == "body":
        return ["hips", "spine", "chest", "neck", "upperarm_L", "upperarm_R", "thigh_L", "thigh_R", "tail_1"]
    if tag == "neck":
        return ["chest", "neck", "head"]
    if tag == "head":
        return ["head"]
    if tag == "jaw":
        return ["jaw"]
    if tag.startswith("fleg_"):
        return ["chest", f"upperarm_{x}", f"forearm_{x}", f"hand_{x}"]
    if tag.startswith("hleg_"):
        return ["hips", f"thigh_{x}", f"shin_{x}", f"foot_{x}"]
    if tag.startswith("paw_"):
        side, end = tag[4], tag[5]
        return [f"hand_{side}"] if end == "f" else [f"foot_{side}"]
    if tag == "tail":
        return ["hips", "tail_1", "tail_2", "tail_3"]
    if tag in WISP_BONES:
        return [tag]
    raise ValueError(tag)


SHADOW_W = {"hips": 0.17, "spine": 0.18, "chest": 0.22, "neck": 0.13, "head": 0.1, "jaw": 0.05,
            "upperarm": 0.08, "forearm": 0.05, "hand": 0.05, "thigh": 0.1, "shin": 0.05, "foot": 0.05,
            "tail": 0.06}


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("quadruped", name="barghest", height=HEIGHT,
                         clips=["Death Gaze", "Stalk", "Shadow Trap"])
    add_wisp_bones(rig)
    coll = rig.users_collection[0]
    w = build_body(WW.Beast(rig))
    body = TK.make_textured_mesh(w.B, coll, 1.0, "barghest_colour", w.f.cv)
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
    print(f"BODY barghest: {len(body.data.vertices)} verts, {tris} triangles; shadow {st}")
    if tris > TRI_LIMIT or st > 500:
        raise SystemExit("over budget")
    WW.skin(rig, body, w.B.tags, allowed=_allowed)
    make_hound_anims.animate(rig)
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
    ap = argparse.ArgumentParser(prog="make_barghest.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
