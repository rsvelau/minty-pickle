"""Midnight Shift: the floating women, sculpted (see sculpt_kit.py, sculpt_monsters.py): the Banshee and the White
Lady. Their skirts and hair hang from the rig's chains."""

import math

import numpy as np
from mathutils import Vector

import make_monster_anims as MA
import make_monsters as M1
import sculpt_kit as S
import sculpt_parts as A
from sculpt_folk import crown
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, sstep, tube, unit, v3, worley  # noqa: F401
from sculpt_parts import SIDES, Frame


def _w(fn):
    """A make_monsters weight function (Vector, side) as one of the point alone."""
    return lambda p: fn(Vector((float(p[0]), float(p[1]), float(p[2]))), "L" if p[0] > 0 else "R")


def sleeve(w, s, rows, mat, n=14, th=0.006, frill=0.0, bones=None, flat=0.95):
    """A sleeve down the arm: rows = (t along shoulder..wrist 0..2, radius)."""
    J, E, W = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")

    def at(t):
        return lerp(J, E, t) if t <= 1 else E + (W - E) * (t - 1)

    def wt(p):
        d = unit(W - J)
        t = float((np.asarray(p) - J) @ d) / float((W - J) @ d) * 2
        a = float(np.clip((t - 0.8) / 0.4, 0, 1))
        return {f"upperarm_{s}": 1 - a, f"forearm_{s}": a}
    out, cs = [], []
    for i, (t, r) in enumerate(rows):
        c, d = at(t), unit(W - J)
        cs.append(c)
        fold = 1 if i < len(rows) - 2 else 0
        out.append([c + (p - c) * (1 + (0.12 if not fold else 0.04) * math.sin(j * 2.6 + i)) + d * frill * (j % 2) * (i == len(rows) - 1)
                    for j, p in enumerate(S.ring_pts(c, d, r, r * flat, n, (0, 0, 1)))])
    S.sheet(w.g, out, wt, mat, closed=True, th=th, normal=lambda i, j: out[i][j] - cs[i])


def hair_cap(w, fr, share=0.12, res=0.006, vol=1.0):
    hr = w.part("hair", k=0.015, share=share, res=res)
    fr.ell(hr, (-0.03, 0, 0.056), (0.086 * vol, 0.1 * vol, 0.09 * vol), bone="head", mat="hair", k=0.02)
    fr.ell(hr, (-0.085, 0, -0.03), (0.075 * vol, 0.045 * vol, 0.09), bone="head", mat="hair", k=0.03)
    for _, x in SIDES:
        fr.chain(hr, [(0.062, x * 0.012, 0.108), (0.05, x * 0.058, 0.07), (0.022, x * 0.08, 0.0), (0.012, x * 0.078, -0.09)], [0.015, 0.018, 0.019, 0.012], "head", mat="hair", k=0.016)
    return hr


# ============================================================================================
# The Banshee: crimson hair, torn mourning robes, a scream
# ============================================================================================

def banshee(w):
    k = 1.9 / 1.8
    b = w.part("body", k=0.04, tau=0.024)
    A.trunk(b, k, "robe", gaunt=0.42, muscle=0.0, width=0.9)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.1, 0.075, bone="hips", mat="robe", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.045, 0.031, 0.024), "robe", muscle=0.1, knob=0.45, foremat="skin")
        A.hand(b, w, s, 1.22, "skin", claw=0.07, curl=(12, 22, 20), spread=16, finger=1.5, fat=0.72, claw_col=("#6e6660", "#2c2626"), claw_r=0.006)
        sleeve(w, s, ((0.02, 0.066), (0.5, 0.066), (1.0, 0.075), (1.45, 0.1), (1.86, 0.145)), "robe", frill=0.05)
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.022, 1.63 * k), 0.034 * k, "skin", k=k, cords=1.5)
    fr = Frame((0, -0.02, 1.703 * k), (0, -1, 0.02), 1.02 * k)
    hd = w.part("head", k=0.02, share=0.55, res=0.0048, tau=0.014)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.15, brow=0.85, nose=0.75, chin=0.9, jaw_open=34, wide=0.92, socket=1.6, cheek=1.2, ears=None, tooth=("#9c927c", "#ddd6c4"), teeth="needles", eye=0.0052, long=1.15, tooth_len=0.8,
                 brow_tilt=-0.8, mouth_w=1.0)
    hair_cap(w, fr, vol=1.03)
    # wild, tangled crimson hair, past the waist
    hw = _w(M1._float_skin(k)["hair"])
    rng = np.random.default_rng(11)
    roots = []
    for ring, (n, zlo, zhi, L0, L1, out, r0) in enumerate(((30, 0.02, 0.09, 0.8, 1.15, 0.045, 0.029), (22, 0.04, 0.115, 0.45, 0.9, 0.1, 0.021))):
        for p, o, a in crown(fr, None, n, 5 + ring, lo=48, hi=312, z=(zlo, zhi)):
            L = rng.uniform(L0, L1) * k
            f = 1 if math.cos(a) > 0 else 0                                                 # locks beside the face fall before the shoulders
            sx = math.copysign(1, math.sin(a))
            ph, am = rng.uniform(0, 6.28), rng.uniform(0.015, 0.04) * (1 + 0.2 * ring)
            pts = [p - o * 0.006 + v3((0, 0.01, 0.012)), p + o * (0.018 + out * 0.25) - v3((0, 0, 0.03))]
            for q in (0.3, 0.55, 0.8, 1.0):
                pts.append(p + v3((o[0] * (0.05 + out * 1.2 * q) + sx * 0.03 * f + am * math.sin(ph + q * 7), (0.045 + 0.05 * q if not f else -0.05 - 0.02 * q) + o[1] * out * q + am * math.cos(ph + q * 6), -L * q)))
            roots.append((pts, r0 * rng.uniform(0.8, 1.2)))
    A.strands(w, roots, hw, "hair", n=3, res=6, dens=0.7)
    # robes in layers, the hems worn to threads
    sw = _w(M1.skirt_weights(k))
    r2 = np.random.default_rng(2)
    g0, g1 = r2.uniform(0, 0.14, 26), r2.uniform(0.0, 0.24, 20)
    R, _ = A.skirt(w.g, [(1.04 * k, 0.118 * k, 0.08 * k, 0.086 * k), (0.84 * k, 0.17 * k, 0.15 * k, 0.15 * k), (0.62 * k, 0.24 * k, 0.215 * k, 0.215 * k), (0.42 * k, 0.3 * k, 0.28 * k, 0.28 * k), (0.25 * k, 0.345 * k, 0.325 * k, 0.325 * k)], 26, sw, "under",
                   rag=lambda j: float(g0[j]), wave=lambda i, j: 1 + (0.015 + 0.028 * i) * (1 if j % 2 else -1) + 0.03 * math.sin(j * 1.9 + i), th=0.009)
    A.skirt(w.g, [(1.075 * k, 0.118 * k, 0.09 * k, 0.09 * k), (0.95 * k, 0.15 * k, 0.12 * k, 0.12 * k), (0.77 * k, 0.215 * k, 0.19 * k, 0.19 * k), (0.52 * k, 0.29 * k, 0.265 * k, 0.265 * k)], 20, sw, "robe",
            rag=lambda j: float(g1[j]), wave=lambda i, j: 1 + (0.01 + 0.03 * i) * (1 if j % 2 else -1) + 0.04 * math.sin(j * 2.3 + i), th=0.009)
    for j in range(0, 26):
        if j % 5 == 4:
            continue
        p = R[-1, j]
        o = unit(p * v3((1, 1, 0)))
        L = r2.uniform(0.1, 0.24)
        ph = r2.uniform(0, 6.28)
        pts = [p + v3((0, 0, 0.03)) - o * 0.003] + [p + o * 0.07 * t + v3((0.035 * math.sin(ph + t * 6) * t, 0.035 * math.cos(ph + t * 5) * t, -L * t)) for t in (0.33, 0.66, 1.0)]
        pts = [q * v3((1, 1, 0)) + v3((0, 0, max(q[2], 0.01))) for q in pts]
        tube(w.g, list(curve(pts, 5)), [0.03, 0.024, 0.016, 0.009, 0], sw, mat="under", n=3, tip=True, flat=0.3, ref=tuple(o), dens=0.6)
    # a rope of black beads and a shroud's sash
    ring = [w.surface("body", (math.sin(t) * 0.12 * k, -math.cos(t) * 0.1 * k, 1.09 * k + 0.012 * math.sin(2 * t)), n=(math.sin(t), -math.cos(t), 0), out=0.02, reach=0.06)[0] for t in np.linspace(0, 2 * math.pi, 15)]
    tube(w.g, ring, [0.021] * 15, {"hips": 0.6, "spine": 0.4}, mat="sash", n=5, flat=0.6, cap1=False)
    for dx, L in ((0.03, 0.42), (-0.025, 0.55)):
        q = ring[0] + v3((dx, -0.004, 0))
        tube(w.g, [q, q + v3((dx * 0.6, -0.05, -L * 0.35)), q + v3((dx, -0.13, -L * 0.7)), q + v3((dx * 1.4, -0.17, -L))], [0.02, 0.024, 0.027, 0.02], sw, mat="sash", n=4, flat=0.3, ref=(0, 1, 0))
    skin = S.skin("#cfcdc6", "#77757c", "#efede6", vein="#5a566e", vein_amt=0.75, wrinkle=0.6, seed=1, scale=0.8, blush="#a59ca6")
    w.flow = {"robe": (0, 0, -1), "under": (0, 0, -1), "hair": (0, 0.15, -1), "sash": (0, 0, -1)}
    w.mats = {"skin": skin, "lip": S.skin("#8a7a80", "#43363c", "#a89aa0", seed=2), "gum": S.skin("#2c1016", "#0e0406", "#5a2a30", seed=3), "robe": S.cloth("#c6c4c0", "#6f6d74", "#eceae4", seed=4, weave=420, fold=0.95, stain="#5d5a60", stain_amt=0.35),
              "under": S.cloth("#8d8c93", "#46454e", "#b7b5ba", seed=5, weave=420, fold=1.0, stain="#3c3a40", stain_amt=0.4), "hair": S.hair("#5e0a12", "#1c0205", "#9a2426", seed=6, freq=150), "sash": S.cloth("#3a363e", "#17151a", "#5c5862", seed=7, weave=420, fold=0.8)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        hd_ = (part == "head") & np.isin(mat.astype(str), ("skin", "lip"))
        for _, x in SIDES:                                                                   # black, sunken, weeping
            e = np.linalg.norm((Q - fr(0.08, x * 0.029, 0.007)) * np.array([0.9, 1, 1], F), axis=1)
            rgb = blend(rgb, hexc("#17121a"), hd_ * sstep(0.034, 0.016, e) * 0.95)
            for dx, L in ((0.0, 0.12), (0.009, 0.085), (-0.009, 0.07)):
                p0 = fr(0.075, x * (0.03 + dx), -0.006)
                q = Q - p0
                wob = 0.0035 * np.sin(Q[:, 2] * 130 + dx * 700)
                t = hd_ * sstep(0.0052, 0.0022, np.abs(q[:, 0] - wob)) * (q[:, 2] < 0) * (q[:, 2] > -L) * (Q[:, 1] < fr.O[1] - 0.02)
                rgb = blend(rgb, hexc("#1d1720"), t * 0.85)
        fade = sstep(0.62 * k, 0.2 * k, Q[:, 2]) * np.isin(mat.astype(str), ("robe", "under"))        # the hems go to shadow
        rgb = rgb * (1 - 0.45 * fade[:, None])
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 2.1), (w.T("hand_L"), 0.14, 1.3), (w.T("hand_R"), 0.14, 1.3)]


# ============================================================================================
# The White Lady: a murdered bride
# ============================================================================================

def white_lady(w):
    k = 1.75 / 1.8
    b = w.part("body", k=0.038, tau=0.022)
    A.trunk(b, k, "lace", gaunt=0.0, muscle=0.0, width=0.88)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.095, 0.075, bone="hips", mat="dress", k=0.04)
    for s, x in SIDES:
        b.ell((x * 0.058 * k, -0.088 * k, 1.325 * k), (0.052, 0.046, 0.05), axis=(x * 0.2, -1, -0.1), bone="chest", mat="lace", k=0.022)
        A.arm(b, w, s, k, (0.046, 0.034, 0.027), "lace", muscle=0.12, foremat="lace")
        A.hand(b, w, s, 1.1, "skin", claw=0.035, curl=(20, 30, 24), spread=12, finger=1.3, fat=0.78, claw_col=("#8a7e76", "#3a2c2c"), claw_r=0.0055)
        sleeve(w, s, ((1.62, 0.036), (1.84, 0.05), (2.0, 0.07)), "tulle", n=12, frill=0.018)
        b.ell(w.H(f"upperarm_{s}") + v3((x * 0.012, 0, 0.012)), (0.058, 0.06, 0.055), bone=(f"shoulder_{s}", f"upperarm_{s}"), mat="lace", k=0.018)
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.018, 1.63 * k), 0.034 * k, "skin", k=k, cords=0.9)
    fr = Frame((0, -0.018, 1.7 * k), (0, -1, -0.04), 1.0 * k)
    hd = w.part("head", k=0.02, share=0.5, res=0.0046, tau=0.014)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.85, brow=1.15, nose=0.85, chin=0.92, jaw_open=17, wide=0.9, socket=1.25, cheek=1.1, ears=None, tooth=("#a39a84", "#ded6c2"), teeth="human", eye=0.0072, long=1.05, brow_tilt=1.4,
                 tooth_len=1.25)
    hair_cap(w, fr, vol=1.0)
    hw = _w(M1._float_skin(k)["hair"])
    rng = np.random.default_rng(17)
    roots = []
    for p, o, a in crown(fr, None, 30, 7, lo=42, hi=318, z=(0.03, 0.11)):
        L = rng.uniform(0.3, 0.55) * k
        f = math.cos(a) > 0
        sx = math.copysign(1, math.sin(a))
        ph, am = rng.uniform(0, 6.28), rng.uniform(0.012, 0.03)
        pts = [p - o * 0.012, p + o * 0.022]
        for q in (0.35, 0.65, 1.0):
            pts.append(p + v3((o[0] * 0.035 + sx * 0.02 * f + am * math.sin(ph + q * 7), (0.03 + 0.04 * q if not f else -0.035 - 0.02 * q) + am * math.cos(ph + q * 6), -L * q)))
        roots.append((pts, 0.02 * rng.uniform(0.8, 1.2)))
    A.strands(w, roots, hw, "hair", n=3, res=5, dens=0.6)
    # the gown: satin to the ground, two torn falls of tulle over it
    sw = _w(M1.skirt_weights(k))
    r2 = np.random.default_rng(15)
    g0, g1, g2 = r2.uniform(0, 0.05, 28), r2.uniform(0.0, 0.17, 22), r2.uniform(0, 0.15, 18)
    A.skirt(w.g, [(1.03 * k, 0.112 * k, 0.08 * k, 0.086 * k), (0.9 * k, 0.165 * k, 0.145 * k, 0.15 * k), (0.68 * k, 0.245 * k, 0.225 * k, 0.24 * k), (0.4 * k, 0.315 * k, 0.3 * k, 0.32 * k), (0.1 * k, 0.375 * k, 0.355 * k, 0.385 * k)], 28, sw, "dress",
            rag=lambda j: float(g0[j]), wave=lambda i, j: 1 + (0.008 + 0.018 * i) * (1 if j % 2 else -1) + 0.02 * math.sin(j * 1.3 + i), th=0.009)
    A.skirt(w.g, [(1.045 * k, 0.118 * k, 0.088 * k, 0.092 * k), (0.88 * k, 0.19 * k, 0.17 * k, 0.175 * k), (0.62 * k, 0.285 * k, 0.265 * k, 0.28 * k), (0.34 * k, 0.355 * k, 0.335 * k, 0.36 * k)], 22, sw, "tulle",
            rag=lambda j: float(g1[j]), wave=lambda i, j: 1 + (0.01 + 0.025 * i) * (1 if j % 2 else -1) + 0.03 * math.sin(j * 2.1 + i * 1.3), th=0.007)
    A.skirt(w.g, [(1.06 * k, 0.12 * k, 0.092 * k, 0.095 * k), (0.93 * k, 0.185 * k, 0.16 * k, 0.17 * k), (0.72 * k, 0.262 * k, 0.24 * k, 0.26 * k)], 18, sw, "tulle", rag=lambda j: float(g2[j]), wave=lambda i, j: 1 + (0.02 + 0.03 * i) * (1 if j % 2 else -1), th=0.007)
    ring = [w.surface("body", (math.sin(t) * 0.11 * k, -math.cos(t) * 0.09 * k, 1.065 * k), n=(math.sin(t), -math.cos(t), 0), out=0.02, reach=0.06)[0] for t in np.linspace(0, 2 * math.pi, 15)]
    tube(w.g, ring, [0.02] * 15, {"hips": 0.6, "spine": 0.4}, mat="ribbon", n=5, flat=0.5, cap1=False)
    # the veil: torn tulle down her back, faintly shining
    vw = _w(M1.z_weights([(1.9 * k, {"head": 1.0}), (1.6 * k, {"head": 0.7, "neck": 0.3}), (1.3 * k, {"neck": 0.3, "chest": 0.7}), (0.8 * k, {"spine": 1.0})]))
    yc = -0.012 * k
    rag = np.random.default_rng(9).uniform(0, 0.3, 15)
    VR = []
    for i, (z, a, f, bk, t0) in enumerate(((1.835, 0.045, 0.04, 0.05, 40), (1.8, 0.092, 0.085, 0.105, 52), (1.7, 0.122, 0.1, 0.142, 64), (1.55, 0.15, 0.11, 0.165, 74), (1.35, 0.185, 0.12, 0.195, 80), (1.1, 0.225, 0.13, 0.235, 86), (0.86, 0.262, 0.14, 0.275, 90))):
        r = []
        for j in range(15):
            t = math.radians(t0 + (360 - 2 * t0) * j / 14)
            c = math.cos(t)
            q = 1 + (0.006 + 0.012 * i) * (1 if j % 2 else -1)
            zz = z + (float(rag[j]) * ((i / 6) ** 3))
            r.append((math.sin(t) * a * k * q, yc - c * (f if c > 0 else bk) * k * q, zz * k))
        VR.append(r)
    S.sheet(w.g, VR, vw, "veil", th=0.007, normal=lambda i, j: v3(VR[i][j]) * v3((1, 1, 0)) - v3((0, yc, 0)))

    # a circlet of dead flowers
    rf = np.random.default_rng(4)
    for i in range(15):
        t = math.radians(-105 + 210 * i / 14)
        p = fr(-0.018 + math.cos(t) * 0.094, math.sin(t) * 0.09, 0.094 + 0.012 * math.cos(t))
        o = unit(p - fr(-0.02, 0, 0.06))
        r = rf.uniform(0.013, 0.02)
        n = 5
        s1 = unit(np.cross(o, (0, 0, 1)))
        s2 = np.cross(o, s1)
        ids = w.g.verts([p + (s1 * math.cos(q) + s2 * math.sin(q)) * r * (1 if m % 2 else 0.55) + o * 0.006 * (m % 2) for m, q in enumerate(np.linspace(0, 2 * math.pi, 2 * n + 1)[:-1])], "head", axis=tuple(o))
        c0 = w.g.verts([p + o * 0.012], "head", axis=tuple(o))[0]
        for m in range(2 * n):
            A._facing(w.g, (ids[m], ids[(m + 1) % (2 * n)], c0), o, "flower" if i % 3 else "bud")
    skin = S.skin("#c9c6bf", "#6e6b72", "#e9e6de", vein="#40405c", vein_amt=1.0, wrinkle=0.5, seed=1, scale=0.8, blush="#9f959c")
    w.flow = {q: (0, 0, -1) for q in ("dress", "tulle", "veil", "lace", "ribbon")}
    w.flow["hair"] = (0, 0.15, -1)
    w.mats = {"skin": skin, "lip": S.skin("#6a5054", "#30202a", "#8c7074", seed=2), "gum": S.skin("#3a0c10", "#150406", "#6e2628", seed=3), "dress": S.cloth("#c2bba9", "#766d5c", "#e8e2d2", seed=4, weave=480, fold=1.0), "lace": _lace("#cfc8b8", "#8d8371", "#f0ebdf", 5),
              "tulle": _lace("#d2ccbf", "#8b8475", "#f2eee4", 6, holes=0.55), "veil": _veil("#c3c6cd", "#767a88", "#eef0f5", 7, holes=0.75), "ribbon": S.cloth("#8f8a86", "#4b4744", "#b9b4ae", seed=8, weave=480, fold=0.8), "hair": S.hair("#2a2122", "#0c0808", "#5b4a48", seed=9, freq=120),
              "flower": S.skin("#8c7a72", "#4a3a38", "#b8a79c", seed=10, scale=0.5), "bud": S.skin("#5c1f24", "#2a0a0e", "#8a4044", seed=11, scale=0.5)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        names = mat.astype(str)
        for _, x in SIDES:
            e = np.linalg.norm(Q - fr(0.08, x * 0.029, 0.005), axis=1)
            rgb = blend(rgb, hexc("#26222e"), (part == "head") * sstep(0.03, 0.014, e) * 0.85)
        mud = np.isin(names, ("dress", "tulle")) * sstep(0.42, 0.06, Q[:, 2] / k + (fbm(Q, 9, 3, 31) - 0.5) * 0.4)       # grave dirt climbing the hem
        rgb = blend(rgb, hexc("#4c4030"), mud * 0.75)
        front = [(x, -0.12 * k, z * k) for x, z in ((0.0, 1.5), (0.02, 1.42), (-0.02, 1.36), (0.03, 1.28), (0.0, 1.2), (-0.03, 1.12), (0.02, 1.04))]
        rgb = S.blood(rgb, Q, front, 0.042, seed=1, amt=0.85, run=3.5)
        rgb = S.blood(rgb, Q, [(0.03, -0.17 * k, 0.88 * k), (-0.06, -0.2 * k, 0.76 * k), (0.07, -0.25 * k, 0.62 * k)], 0.05, seed=3, amt=0.75, run=4)
        rgb = S.blood(rgb, Q, [fr(0.082, x, -0.1) for x in (-0.012, 0.012)] + [fr(0.07, 0, -0.13)], 0.017, seed=2, amt=0.9, run=5)
        for s, _ in SIDES:                                                                   # to the elbows
            E, W_ = w.H(f"forearm_{s}"), w.T(f"hand_{s}")
            ab = W_ - E
            t = ((Q - E) @ ab) / (ab @ ab)
            near = np.linalg.norm(Q - E - np.clip(t, 0, 1.6)[:, None] * ab, axis=1) < 0.11
            m = near * sstep(0.12, 0.42, t + (fbm(Q * np.array([1, 1, 0.5], F), 22, 3, 33) - 0.5) * 0.9)
            col = hexc("#4c0a0a") + (hexc("#7a1512") - hexc("#4c0a0a")) * fbm(Q, 28, 2, 34)[:, None]
            m = (m * 0.9)[:, None]
            rgb = rgb * (1 - m) + col * (0.6 + 0.45 * rgb.mean(1, keepdims=True)) * m
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, 0), 0.15, 2.1), (w.T("hand_L"), 0.11, 1.3), (w.T("hand_R"), 0.11, 1.3)]


def _lace(base, dark, light, seed, holes=0.0):
    """Flowers and net worked in thread; between them the cloth beneath shows darker."""
    ground = S.cloth(base, dark, light, seed=seed, weave=420, fold=0.85)

    def f(c):
        rgb, h = ground(c)
        X = np.cross(c.G, c.N)
        X = X / np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-6)
        u, v = np.arctan2(c.P[:, 0], -c.P[:, 1]) * np.maximum(np.hypot(c.P[:, 0], c.P[:, 1]), 0.05) * 11, c.P[:, 2] * 11
        v = v + 0.5 * (np.floor(u) % 2)
        fu, fv = u % 1 - 0.5, v % 1 - 0.5
        r, a = np.hypot(fu, fv), np.arctan2(fv, fu)
        petal = np.abs(r - (0.27 + 0.09 * np.cos(5 * a)))
        fl = np.maximum(sstep(0.055, 0.025, petal), sstep(0.09, 0.06, r))
        net = np.maximum(sstep(0.12, 0.05, np.abs(((u + v) * 4) % 1 - 0.5)), sstep(0.12, 0.05, np.abs(((u - v) * 4) % 1 - 0.5))) * (r > 0.38) * 0.5
        m = np.maximum(fl, net)
        rgb = rgb * (1 - (0.12 + 0.12 * holes) * (1 - m))[:, None]
        rgb = blend(rgb, hexc(light), m * 0.18)
        if holes:
            t = sstep(0.66, 0.72, fbm(c.P * np.array([1, 1, 0.45], F), 11, 3, seed + 40))
            rgb = rgb * (1 - 0.7 * holes * t)[:, None]
        return rgb, h + 0.0014 * m
    return f


def _veil(*a, **kw):
    """Tulle with a cold light of its own."""
    lace = _lace(*a, **kw)

    def f(c):
        rgb, h = lace(c)
        return rgb, h, np.full(len(h), 0.38, F)
    return f


MONSTERS = {
    "banshee": lambda: S.build("banshee", "floater", 1.9, ["Perch", "Keen", "Swoop"], banshee,
                               lambda rig: MA.floater(rig, M1.BANSHEE_BASE, M1.BANSHEE_SHOTS, M1.BANSHEE_HITS, M1.BANSHEE_LENGTHS, hover=0.15), glow=(1.0, 0.95, 0.9), h=0.006),
    "white-lady": lambda: S.build("white-lady", "floater", 1.75, ["Infatuation", "Wrath", "Regret"], white_lady,
                                  lambda rig: MA.floater(rig, M1.WHITE_BASE, M1.WHITE_SHOTS, M1.WHITE_HITS, M1.WHITE_LENGTHS, hover=0.08, drop=("Attack_Ranged", "Death")),
                                  glow=(0.85, 0.9, 1.0), glow_strength=1.5, h=0.0056),
}
