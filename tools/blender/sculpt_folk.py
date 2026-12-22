"""Midnight Shift: the two-legged monsters, sculpted (see sculpt_kit.py, sculpt_monsters.py): the Wendigo, the
Skinwalker, the Redcap, the Strigoi and the Shadow People."""

import math

import numpy as np

import make_monster_anims as MA
import make_monsters as M1
import monster_kit as MK
import sculpt_kit as S
import sculpt_parts as A
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3  # noqa: F401
from sculpt_parts import SIDES, Frame


# ============================================================================================
# The Wendigo: starved, frostbitten, its lips gnawed away
# ============================================================================================

def wendigo(w):
    k = 3.0 / 1.8
    b = w.part("body", k=0.05, tau=0.035)
    A.trunk(b, k, "skin", gaunt=1.0, muscle=0.0, width=1.0)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.06, 0.042, 0.033), "skin", muscle=0.18, knob=0.95, foremat="arm")
        A.hand(b, w, s, 2.05, "black", claw=0.2, curl=(16, 26, 24), spread=13, finger=1.55, fat=0.82, claw_col=("#17161a", "#4a484c"), claw_r=0.0085, claw_bend=0.45)
        A.leg(b, w, s, k, (0.098, 0.062, 0.042), "skin", muscle=0.12, knob=0.95)
        A.foot(b, w, s, k * 1.05, "black", w=1.0, ln=1.12, claw=0.05, claw_col=("#17161a", "#4a484c"))
    A.neck(b, (0, 0.03, 1.44 * k), (0, -0.035, 1.63 * k), 0.036 * k, "skin", k=k, cords=1.3)
    fr = Frame((0, -0.03, 1.69 * k), (0, -1, -0.08), 1.06 * k)
    A.human_head(b, w, fr, "face", gum="gum", lip="gum", gaunt=1.15, brow=1.25, nose=0, chin=0.95, jaw_open=17, wide=0.92, socket=1.3, cheek=1.1, ears="point", ear_len=0.7,
                 tooth=("#8c7c58", "#d6ccae"), teeth="needles", eye=0.0061, long=1.12, mouth_w=1.12, tooth_len=1.15)
    b.displace = lambda Q: 0.006 * (fbm(Q, 16, 3, 4) - 0.5)
    # greasy strands, matted with frost
    rng = np.random.default_rng(4)
    roots = []
    for i in range(24):
        a = math.radians(rng.uniform(75, 285))
        z = rng.uniform(0.02, 0.115)
        r = math.sqrt(max(0.02, 1 - ((z - 0.045) / 0.084) ** 2))
        p = fr(-0.012 + math.cos(a) * 0.092 * r, math.sin(a) * 0.069 * r, z)
        o = unit(p - fr(-0.012, 0, 0.03))
        L = rng.uniform(0.22, 0.5)
        roots.append(([p - o * 0.01, p + o * 0.05 + v3((0, 0.02, -0.02)), p + o * 0.07 + v3((rng.normal(0, 0.03), 0.06, -L * 0.55)), p + o * 0.05 + v3((rng.normal(0, 0.05), 0.09, -L))], 0.02))
    A.strands(w, roots, "head", "hair", n=3, res=5)
    # rags of what it wore
    r3 = np.random.default_rng(6)
    rag = r3.uniform(0.0, 0.3, 18)
    A.skirt(w.g, [(1.005 * k, 0.132 * k, 0.105 * k, 0.1 * k), (0.95 * k, 0.148 * k, 0.118 * k, 0.112 * k), (0.84 * k, 0.155 * k, 0.12 * k, 0.12 * k), (0.68 * k, 0.16 * k, 0.12 * k, 0.13 * k)], 18,
            A.hang(1.0 * k, 0.7 * k, 0.45), "rag", rag=lambda j: float(rag[j]), wave=lambda i, j: 1 + 0.05 * (j % 2) * (i > 0))
    pts = [(0.17 * k * math.sin(t), -0.13 * k * math.cos(t) + 0.005, (1.0 + 0.012 * math.sin(3 * t)) * k) for t in np.linspace(0, 2 * math.pi, 15)]
    pts = [w.surface("body", (p[0], p[1], p[2]), out=0.028)[0] for p in pts]
    tube(w.g, pts, [0.017] * 15, "hips", mat="rope", n=5, cap1=False)
    for dx, L in ((0.02, 0.2), (-0.02, 0.27)):
        p = pts[0] + v3((dx, -0.02, 0))
        tube(w.g, [p, p + v3((dx, -0.03, -L * 0.5)), p + v3((dx * 2, -0.02, -L))], [0.016, 0.014, 0.02], A.hang(1.0 * k, 0.7 * k, 0.4), mat="rope", n=4)
    skin = S.skin("#67757f", "#323c46", "#94a2aa", vein="#2c3650", vein_amt=0.9, wrinkle=1.0, mottle=0.9, seed=1, scale=1.35, blush="#5d5a6c")
    w.mats = {"skin": skin, "arm": skin, "face": S.skin("#6d7a84", "#2f3841", "#9caab0", vein="#2c3650", vein_amt=0.8, wrinkle=1.2, seed=2),
              "black": S.skin("#2b2c33", "#101116", "#54575f", wrinkle=1.0, seed=3, scale=1.3), "gum": S.skin("#3a2224", "#1a0d0f", "#5e3c3a", seed=4, wrinkle=1.0),
              "hair": S.hair("#4a4a4a", "#1c1b1c", "#a9b4ba", seed=5), "rag": S.cloth("#6b6250", "#332d22", "#978b72", seed=6, weave=150, stain="#33160f", stain_amt=0.5), "rope": S.wood("#7c6c4c", "#3c3222", "#a4946c", seed=7, ring=90)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        sk = (part == "body") & np.isin(mat.astype(str), ("skin", "arm", "face"))
        # frostbite climbs from the fingers and toes in ragged tongues
        bite = np.zeros(len(Q), F)
        for s, _ in SIDES:
            for a, b_, reach in ((w.H(f"hand_{s}"), w.H(f"forearm_{s}"), 0.75), (w.H(f"foot_{s}"), w.H(f"shin_{s}"), 0.45)):
                ab = b_ - a
                t = ((Q - a) @ ab) / (ab @ ab)
                near = np.linalg.norm(Q - a - np.clip(t, 0, 1)[:, None] * ab, axis=1) < 0.16
                n = fbm(Q * np.array([1, 1, 0.35], F), 13, 3, 21)
                bite = np.maximum(bite, near * sstep(reach, reach - 0.3, t + (n - 0.5) * 1.3))
        if sk.any():
            r2, _ = w.mats["black"](c.sub(sk))
            m = bite[sk][:, None]
            rgb[sk] = rgb[sk] * (1 - m) + r2 * m
            edge = (bite * (1 - bite) * 4)[sk]
            rgb[sk] = blend(rgb[sk], hexc("#6a3a48"), edge * 0.55)
        # frost on whatever faces up
        fro = sstep(0.35, 0.95, c.N[:, 2] + (fbm(Q, 24, 3, 22) - 0.5) * 1.3) * sstep(1.0, 2.2, Q[:, 2]) * (part == "body")
        rgb = blend(rgb, hexc("#cfdae2"), fro * 0.6)
        rgb = S.blood(rgb, Q, [fr(0.08, x, z) for x in (-0.02, 0.0, 0.02) for z in (-0.105, -0.13)] + [(0.03, -0.17, 1.5 * k), (-0.05, -0.18, 1.4 * k)], 0.05, seed=1, amt=0.7, run=5)
        rgb = S.blood(rgb, Q, [w.T(f"hand_{s}") + v3((0, 0, -0.1)) for s, _ in SIDES], 0.16, seed=2, amt=0.7)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.03, 0, 0), 0.24, 2.0), (w.T("hand_L"), 0.4, 0.9), (w.T("hand_R"), 0.4, 0.9)]
    w.ao_far = 0.35


# ============================================================================================
# Shared: hair caps, held things
# ============================================================================================

def held(w, s, base, hold, size):
    """For a thing gripped in hand s: (grip in the posed frame, to_rest) where to_rest(p) gives rest points nudged
    into the palm."""
    M, back = MK.posed_frame(w.rig, M1.full_pose(base, hold), f"hand_{s}")
    from mathutils import Vector
    g = v3(M @ Vector((0, w.rig.data.bones[f"hand_{s}"].length * 0.55, 0)))
    _, _, pal = A.palm(w, s)
    W, T = w.H(f"hand_{s}"), w.T(f"hand_{s}")
    want = W + unit(T - W) * 0.088 * size + pal * 0.021 * size               # where the curled fingers close
    nudge = want - v3(back(Vector(tuple(g))))
    return g, (lambda p: v3(back(Vector(tuple(float(x) for x in p)))) + nudge)


def crown(fr, sc, n, seed, lo=60, hi=300, z=(0.0, 0.12)):
    """Points over the scalp with their outward direction: n of them, between angles lo..hi from the face."""
    rng = np.random.default_rng(seed)
    out = []
    for i in range(n):
        a = math.radians(lo + (hi - lo) * (i + 0.5) / n + rng.normal(0, 4))
        zz = rng.uniform(*z)
        r = math.sqrt(max(0.03, 1 - ((zz - 0.045) / 0.084) ** 2))
        p = fr(-0.012 + math.cos(a) * 0.094 * r, math.sin(a) * 0.075 * r, zz)
        out.append((p, unit(p - fr(-0.012, 0, 0.03)), a))
    return out


# ============================================================================================
# The Skinwalker: a stitched hide, a beast's skull, emerald runes
# ============================================================================================

def skinwalker(w):
    k = 2.3 / 1.8
    b = w.part("body", k=0.045, tau=0.028)
    A.trunk(b, k, "skin", gaunt=0.72, muscle=0.3, width=1.02)
    A.arm(b, w, "L", k, (0.062, 0.043, 0.034), "skin", muscle=0.5, knob=0.6)
    A.arm(b, w, "R", k, (0.062, 0.043, 0.034), "skin", muscle=0.5, knob=0.6)
    A.hand(b, w, "L", 1.55, "hand", claw=0.075, curl=(16, 24, 22), spread=14, finger=1.25, fat=0.92, claw_col=("#1e1814", "#6a5c48"))
    A.hand(b, w, "R", 1.55, "hand", claw=0.06, curl=(62, 82, 48), spread=5, finger=1.12, fat=0.95, claw_col=("#1e1814", "#6a5c48"))
    for s, x in SIDES:
        A.leg(b, w, s, k, (0.086, 0.057, 0.038), "skin", muscle=0.4, knob=0.6)
        A.foot(b, w, s, k * 1.02, "hand", claw=0.03, claw_col=("#1e1814", "#6a5c48"))
    A.neck(b, (0, 0.03, 1.45 * k), (0, -0.02, 1.62 * k), 0.04 * k, "skin", k=k, cords=1.1)
    # the skull hood: a coyote's skull, worn over a face lost in shadow
    fr = Frame((0, -0.012 * k, 1.695 * k), (0, -1, -0.3), 1.12 * k)
    sk = w.part("skull", k=0.02, share=0.34, res=0.006)
    H = "head"
    fr.ell(sk, (-0.01, 0, 0.055), (0.094, 0.12, 0.082), bone=H, mat="bone", k=0.03)
    fr.cap(sk, (-0.12, 0, 0.09), (0.06, 0, 0.135), 0.012, 0.01, bone=H, mat="bone", k=0.03)                         # crest
    fr.chain(sk, [(0.09, 0, 0.06), (0.18, 0, 0.034), (0.285, 0, 0.018)], [0.058, 0.04, 0.03], H, mat="bone", k=0.03)
    fr.ell(sk, (0.292, 0, 0.016), (0.03, 0.028, 0.02), bone=H, mat="bone", k=0.012)
    for _, x in SIDES:
        fr.chain(sk, [(0.115, x * 0.055, 0.015), (0.045, x * 0.108, 0.02), (-0.03, x * 0.095, 0.03)], [0.012, 0.0135, 0.012], H, mat="bone", k=0.012)   # cheekbone arch
        fr.cap(sk, (0.125, x * 0.03, 0.098), (0.075, x * 0.082, 0.09), 0.013, 0.012, bone=H, mat="bone", k=0.014)
        fr.cap(sk, (0.13, x * 0.04, 0.012), (0.275, x * 0.026, 0.0), 0.015, 0.014, bone=H, mat="bone", k=0.012)               # tooth row
        fr.ell(sk, (0.105, x * 0.066, 0.055), (0.026, 0.034, 0.025), op="sub", tilt=(1, x * 0.75, 0), bone=None, k=0.008)      # orbit
        fr.ell(sk, (0.045, x * 0.082, 0.045), (0.018, 0.034, 0.022), op="sub", bone=None, k=0.012)
        fr.ell(sk, (0.302, x * 0.0115, 0.03), (0.0085, 0.024, 0.0105), op="sub", bone=None, k=0.004)
        S.dome(w.g, fr(0.098, x * 0.052, 0.054), fr.dir(1, x * 0.55, 0), fr.dir(0, 0, 1), 0.0125 * k, 0.0155 * k, 0.008 * k, H, rim=8)
        for d, xx, l, r in ((0.275, 0.026, 0.05, 0.0082), (0.25, 0.031, 0.018, 0.006), (0.228, 0.034, 0.02, 0.0065), (0.204, 0.038, 0.024, 0.0075), (0.178, 0.043, 0.02, 0.0072), (0.154, 0.047, 0.016, 0.0065)):
            p = fr(d, x * xx, -0.006)
            spike(w.g, p, p - fr.u * l * fr.s, r * fr.s, H, ("#a8997a", "#e8dfc8"), sides=4, steps=2 if l > 0.03 else 1, bend=fr.f * 0.008)
        p = fr(0.3, x * 0.009, -0.004)
        spike(w.g, p, p - fr.u * 0.016 * fr.s, 0.006 * fr.s, H, ("#a8997a", "#e8dfc8"), sides=3)
    fr.ell(sk, (0.02, 0, -0.045), (0.078, 0.16, 0.055), op="sub", bone=None, k=0.012)
    # his own face, below it: a gaunt jaw and a slit of mouth
    f2 = Frame((0, 0.0, 1.655 * k), (0, -1, -0.06), 0.97 * k)
    A.human_head(b, w, f2, "face", gum="face", gaunt=1.0, jaw_open=6, wide=0.95, ears=None, teeth="crooked", eye=None, socket=1.0, focus=0.35, nose=0.6)
    # the hide: coyote and deer, over the shoulders like a cape, ragged to the calves
    pin = w.pin("body", 0.06)
    rng = np.random.default_rng(6)
    rag = rng.uniform(0.0, 0.32, 17)

    def cape(p):
        z = p[2] / k
        if z > 1.36:
            w_ = pin(p)
            tot = {}
            for bn, x in w_.items():
                bn = {"upperarm_L": "shoulder_L", "upperarm_R": "shoulder_R"}.get(bn, bn)
                if bn.startswith(("forearm", "hand")):
                    bn = "chest"
                tot[bn] = tot.get(bn, 0) + x
            return tot
        t = float(np.clip((1.36 - z) / 0.4, 0, 1))
        if z > 0.96:
            return {"chest": 1 - t, "spine": t * 0.6, "hips": t * 0.4}
        u = float(np.clip((0.96 - z) / 0.5, 0, 1)) * 0.4
        q = float(np.clip(0.5 + p[0] / 0.16, 0, 1))
        return {"hips": 0.6 + 0.4 * (1 - u) - 0.0, "spine": 0.0, "thigh_L": u * q, "thigh_R": u * (1 - q)}
    A.skirt(w.g, [(1.585 * k, 0.085 * k, 0.05 * k, 0.085 * k), (1.51 * k, 0.15 * k, 0.095 * k, 0.115 * k), (1.44 * k, 0.215 * k, 0.12 * k, 0.135 * k), (1.32 * k, 0.215 * k, 0.12 * k, 0.15 * k), (1.12 * k, 0.2 * k, 0.12 * k, 0.16 * k),
                  (0.9 * k, 0.2 * k, 0.12 * k, 0.17 * k), (0.68 * k, 0.21 * k, 0.12 * k, 0.185 * k), (0.42 * k, 0.225 * k, 0.12 * k, 0.2 * k)], 17, cape, "pelt", rag=lambda j: float(rag[j]) * 1.0,
            wave=lambda i, j: 1 + 0.045 * math.sin(j * 2.2 + i), lo=52, hi=308, th=0.016)
    for i in range(30):                                                             # a ruff of longer hair
        t = math.radians(48 + 264 * (i % 15 + 0.5 * (i // 15)) / 15)
        rr, zz = (0.19, 1.475) if i < 15 else (0.125, 1.55)
        p = v3((math.sin(t) * rr * k, -math.cos(t) * (0.115 if i < 15 else 0.095) * k + 0.01, zz * k))
        o = unit((math.sin(t), -math.cos(t), 0.25))
        spike(w.g, p - o * 0.015, p + o * 0.055 + v3((0, 0.02, -0.12 - 0.05 * rng.random())), 0.034, cape(p), None, sides=3, steps=2, mat="pelt", flat=0.55, ref=o, bend=o * 0.03, dens=0.7)
    for x in (1, -1):                                                                # deer legs tied at the breast, hooves and all
        pts = [w.surface("body", (x * q[0] * k, -0.2 * k, q[1] * k), n=(x * 0.2, -1, 0), out=0.02)[0] for q in ((0.15, 1.44), (0.1, 1.36), (0.04, 1.29), (-0.02, 1.2))]
        tube(w.g, list(curve(pts, 6)), [0.034, 0.03, 0.024, 0.021, 0.02, 0.024], pin, mat="deer", n=5, flat=0.75, ref=(0, 1, 0))
        q = pts[-1]
        spike(w.g, q, q + v3((-x * 0.012, -0.004, -0.06)), 0.024, pin(q), ("#2a201a", "#14100d"), sides=5, steps=2)
    # a belt of sinew hung with bones, a little skull, feathers; a loincloth of hide
    ring = [w.surface("body", (math.sin(t) * 0.12 * k, -math.cos(t) * 0.1 * k, (0.985 + 0.008 * math.sin(3 * t)) * k), n=(math.sin(t), -math.cos(t), 0), out=0.018, reach=0.08)[0] for t in np.linspace(0, 2 * math.pi, 15)]
    tube(w.g, ring, [0.017] * 15, "hips", mat="leather", n=5, cap1=False)
    hg = A.hang(0.98 * k, 0.6 * k, 0.45)
    A.skirt(w.g, [(0.985 * k, 0.1 * k, 0.112 * k, 0.1 * k), (0.86 * k, 0.09 * k, 0.128 * k, 0.1 * k), (0.72 * k, 0.085 * k, 0.13 * k, 0.1 * k), (0.56 * k, 0.07 * k, 0.13 * k, 0.1 * k)], 7, hg, "hide", rag=lambda j: 0.09 * abs(j - 3) / 3 + 0.03 * (j % 2), lo=-62, hi=62, th=0.012)
    A.skirt(w.g, [(0.985 * k, 0.1 * k, 0.1 * k, 0.112 * k), (0.86 * k, 0.09 * k, 0.1 * k, 0.125 * k), (0.66 * k, 0.08 * k, 0.1 * k, 0.13 * k)], 6, hg, "hide", rag=lambda j: 0.04 * (j % 2), lo=120, hi=240, th=0.012)
    for i, j in enumerate((1, 2, 3, 11, 12, 13)):
        p = ring[j] + v3((0, -0.012, -0.01))
        L = 0.07 + 0.03 * (i % 3)
        o = unit(p * v3((1, 1, 0)))
        spike(w.g, p, p + o * 0.012 + v3((0, 0, -L)), 0.0125, hg, ("#d6cbb0", "#8f8064"), sides=4, steps=2, bend=o * 0.012)
    # rib bones across the breast on a thong
    pts = [w.surface("body", (q[0] * k, -0.25 * k, q[1] * k), n=(q[0], -1, 0), out=0.014)[0] for q in ((0.1, 1.43), (0.055, 1.36), (0.0, 1.33), (-0.055, 1.36), (-0.1, 1.43))]
    th = curve(pts, 9)
    tube(w.g, list(th), [0.007] * 9, pin, mat="leather", n=4)
    for i in range(1, 8):
        p = th[i] + v3((0, -0.012, 0))
        L = 0.055 + 0.055 * math.sin(math.pi * i / 8)
        spike(w.g, p, p + v3((0.02 * (i - 4) / 4, -0.006, -L)), 0.0105, pin(p), ("#dcd2b8", "#9a8b6c"), sides=4, steps=2, bend=(0, -0.012, 0))
    # the staff: gnarled wood, a raven's skull and feathers at its head, runes burning along it
    g, R = held(w, "R", M1.SKIN_BASE, M1.SKIN_HOLD, 1.55)
    top, bot = v3((g[0], g[1], g[2] + 0.66 * k)), v3((g[0], g[1] + 0.02 * k, 0.085))
    n = 15
    P = [lerp(bot, top, i / (n - 1)) + v3((0.017 * k * math.sin(i * 1.35), 0.014 * k * math.cos(i * 1.1), 0)) * (abs(i / (n - 1) - (g[2] - bot[2]) / (top[2] - bot[2])) > 0.05) for i in range(n)]
    rr = [0.0165 * k * (1.0 + 0.32 * (i % 3 == 0) + 0.25 * (i / n)) for i in range(n)]
    tube(w.g, [R(p) for p in P], rr, "hand_R", mat="wood", n=7, ref=(1, 0, 0), cap0=True)
    for d, L in (((0.7, -0.1, 0.8), 0.17), ((-0.75, 0.15, 0.75), 0.15), ((0.1, 0.65, 0.8), 0.13), ((-0.1, -0.5, 1.0), 0.12)):
        d = unit(d)
        q = [top - v3((0, 0, 0.02 * k)), top + d * L * 0.55 * k, top + d * L * k * 0.75 + v3((0, 0, 0.06 * k)), top + d * L * k * 0.55 + v3((0, 0, 0.13 * k))]
        tube(w.g, [R(x) for x in curve(q, 5)], [0.017 * k, 0.014 * k, 0.011 * k, 0.008 * k, 0], "hand_R", mat="wood", n=5, tip=True)
    S.dome(w.g, R(top + v3((0, 0, 0.055 * k))), R(top + v3((0, -1, 0.055 * k))) - R(top + v3((0, 0, 0.055 * k))), R(top + v3((0, 0, 1))) - R(top), 0.036 * k, 0.03 * k, 0.03 * k, "hand_R", rim=6)
    S.dome(w.g, R(top + v3((0, 0, 0.055 * k))), R(top + v3((0, 1, 0.055 * k))) - R(top + v3((0, 0, 0.055 * k))), R(top + v3((0, 0, 1))) - R(top), 0.036 * k, 0.03 * k, 0.03 * k, "hand_R", rim=6)
    for i in (4, 6, 9, 11, 13):
        q = P[i] + v3((0, -rr[i] * 1.12, 0))
        S.dome(w.g, R(q), R(q + v3((0, -1, 0))) - R(q), R(q + v3((0, 0, 1))) - R(q), 0.024 * k, 0.0085 * k, 0.004 * k, "hand_R", rim=4)
    for i, (dx, dy) in enumerate(((0.05, 0.02), (-0.055, 0.0), (0.02, -0.05), (-0.02, 0.05))):
        a = top + v3((dx * 0.5 * k, dy * 0.5 * k, -0.01))
        q = [a, a + v3((dx * k, dy * k, -0.07 * k)), a + v3((dx * 1.2 * k, dy * 1.2 * k, -0.2 * k))]
        tube(w.g, [R(x) for x in curve(q, 4)], [0.004 * k, 0.018 * k, 0.017 * k, 0], "hand_R", mat="feather", n=4, flat=0.22, tip=True)
    skin = S.skin("#a08d78", "#58483a", "#c9b79e", vein="#5a4438", vein_amt=0.5, wrinkle=0.9, seed=1, blush="#7c5140")
    w.flow = {"pelt": (0, 0.1, -1), "hide": (0, 0, -1)}
    w.mats = {"skin": skin, "face": S.skin("#8a7560", "#3e3026", "#b39c80", wrinkle=1.2, seed=2), "hand": S.skin("#6e5846", "#33261d", "#94795f", wrinkle=1.0, seed=3), "bone": S.bone("#cfc4a6", "#6e5f45", "#ece4cc", seed=4),
              "pelt": _pelt, "deer": S.fur("#7a5a3c", "#46301f", "#b58f64", seed=6), "hide": S.leather("#6b5038", "#35261a", "#94744f", seed=7), "leather": S.leather("#3e2c20", "#1c130d", "#6a4e38", seed=8),
              "wood": S.wood("#55402c", "#241a11", "#80634a", seed=9), "feather": S.hair("#22222a", "#0c0c10", "#5a5c6c", seed=10)}
    runes = [(1, 0)]
    del runes

    def paint(c, part, mat, rgb, h):
        Q = c.P
        em = np.zeros(len(Q), F)
        sk_ = (part == "body") & (mat == "skin")
        if sk_.any():
            i = np.flatnonzero(sk_)
            m = _runes(Q[i], c.N[i], 0.105, 5)
            glow = np.clip(m, 0, 1)
            halo = np.clip(_runes(Q[i], c.N[i], 0.105, 5, soft=4.0) - glow, 0, 1)
            rgb[i] = blend(rgb[i], hexc("#1c4a30"), halo * 0.8)
            rgb[i] = blend(rgb[i], hexc("#57ff95"), glow)
            h[i] -= glow * 0.004
            em[i] = glow
        return rgb, h, em
    w.paint = paint
    w.dens = [(fr(0.12, 0, 0.02), 0.27, 1.6), (w.T("hand_L"), 0.2, 1.1)]


def _pelt(c):
    """Coyote and deer hides sewn together with sinew."""
    a = np.arctan2(c.P[:, 0], c.P[:, 1])
    z = c.P[:, 2]
    cell = np.floor(a * 1.35 + 0.25 * np.sin(z * 5)) + 7 * np.floor(z * 1.6 + 0.3 * np.sin(a * 3 + 1))
    which = (np.sin(cell * 12.9898) * 43758.5453) % 1.0
    r1, h1 = _P1(c)
    r2, h2 = _P2(c)
    r3, h3 = _P3(c)
    m2, m3 = (which > 0.45) & (which <= 0.75), which > 0.75
    rgb = np.where(m2[:, None], r2, np.where(m3[:, None], r3, r1))
    u = a * 1.35 + 0.25 * np.sin(z * 5)
    v = z * 1.6 + 0.3 * np.sin(a * 3 + 1)
    e = np.minimum(np.abs(u - np.round(u)) / 1.35 * 0.25, np.abs(v - np.round(v)) / 1.6)
    seam = 1 - sstep(0.004, 0.011, e)
    rgb = blend(rgb, hexc("#2a160f"), seam * 0.85)
    st = (np.sin((z + a * 0.25) * 230) > 0.35) * (e < 0.02)
    rgb = blend(rgb, hexc("#a86a4c"), st * 0.75)
    spots = m2 * sstep(0.7, 0.76, noise(c.P, 26, 50))
    rgb = blend(rgb, hexc("#d8c6a4"), spots * 0.7)
    return rgb, h1 - 0.008 * seam + 0.004 * st


_P1 = S.fur("#80603f", "#3a2818", "#bb9a6c", seed=30)
_P2 = S.fur("#6e4c30", "#3a2517", "#9a7450", seed=31)
_P3 = S.fur("#5a4a3c", "#241c16", "#8e7c68", seed=32)


def _runes(P, N, cell, seed, soft=1.0):
    """Angular marks cut in the skin, one here and there on a grid laid over the body from its dominant side."""
    ax = np.abs(N[:, 0]) > np.abs(N[:, 1])
    u = np.where(ax, P[:, 1], P[:, 0]) / cell
    v = P[:, 2] / cell / 1.15
    iu, iv = np.floor(u), np.floor(v)
    fu, fv = u - iu - 0.5, v - iv - 0.5
    rid = (np.sin(iu * 12.9898 + iv * 78.233 + ax * 37.7 + seed) * 43758.5453) % 1.0
    on = rid < 0.3
    kind = np.floor(rid * 1000) % 5
    G = [[((0, -.35), (0, .35)), ((0, .35), (.22, .1)), ((0, .05), (-.22, -.2))], [((-.2, -.35), (0, .35)), ((0, .35), (.2, -.35)), ((-.1, 0), (.1, 0))], [((0, -.35), (0, .35)), ((-.22, .15), (0, .35)), ((.22, .15), (0, .35))],
         [((-.18, .3), (.18, .3)), ((.18, .3), (-.18, -.3)), ((-.18, -.3), (.18, -.3))], [((0, .35), (.22, 0)), ((.22, 0), (0, -.35)), ((0, -.35), (-.22, 0)), ((-.22, 0), (0, .35))]]
    out = np.zeros(len(P), F)
    for q in range(5):
        m = np.flatnonzero(on & (kind == q))
        if not len(m):
            continue
        d = np.full(len(m), 9.0, F)
        for a, b in G[q]:
            a, b = np.array(a, F), np.array(b, F)
            X = np.stack([fu[m], fv[m]], 1) - a
            t = np.clip((X @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            d = np.minimum(d, np.linalg.norm(X - t[:, None] * (b - a), axis=1))
        out[m] = 1 - sstep(0.03 * soft, 0.055 * soft, d)
    return out


# ============================================================================================
# The Redcap: a squat old murderer in a blood-soaked cap
# ============================================================================================

def redcap(w):
    k = 1.2 / 1.8
    b = w.part("body", k=0.035, tau=0.02, share=1.0)
    A.trunk(b, k, "tunic", gaunt=0.0, muscle=0.25, width=1.3, belly=1.3, hipmat="wool")
    b.ell((0, 0.05 * k, 1.4 * k), [a * k for a in (0.21, 0.12, 0.11)], bone="chest", mat="tunic", k=0.04)        # a hunch
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.085 * k * 1.1, 0.062 * k * 1.1, 0.052 * k * 1.1), "tunic", muscle=0.55, foremat="skin", knob=0.4)
        A.leg(b, w, s, k, (0.125 * k, 0.092 * k, 0.072 * k), "wool", muscle=0.6, shinmat="wrap")
        A.foot(b, w, s, k * 1.35, "boot", w=1.12, boot=0.75, up=0.004)
        b.ell(w.H(f"foot_{s}") + v3((0, 0.004, 0.02)), (0.058, 0.062, 0.05), bone=(f"shin_{s}", f"foot_{s}"), mat="boot", k=0.012)
    A.hand(b, w, "R", 1.12, "skin", claw=0.02, curl=(66, 84, 50), spread=5, finger=1.05, fat=1.3, claw_col=("#3a3020", "#7a6a48"), claw_r=0.0095)
    A.hand(b, w, "L", 1.12, "skin", claw=0.02, curl=(66, 84, 50), spread=5, finger=1.05, fat=1.3, claw_col=("#3a3020", "#7a6a48"), claw_r=0.0095)
    A.neck(b, (0, 0.02, 1.43 * k), (0, -0.02, 1.6 * k), 0.062 * k, "skin", k=k)
    fr = Frame((0, -0.035 * k, 1.665 * k), (0, -1, -0.04), 1.28 * k)
    hd = w.part("head", k=0.02, share=0.75, res=0.0036, tau=0.012)
    hd.hide_in = []
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.75, brow=1.9, nose=1.7, hook=1.7, chin=1.65, jaw_open=13, wide=1.12, socket=1.15, cheek=1.35, ears="point", ear_len=2.0, tooth=("#7a6426", "#cdb75c"), teeth="crooked",
                 eye=0.0088, mouth_w=1.32, nose_w=1.35, long=1.02, brow_tilt=1.0, tooth_len=1.05)
    fr.ell(hd, (0.095, 0.02, -0.02), (0.006, 0.006, 0.006), bone="head", mat="skin", k=0.003)                              # a wart or three
    fr.ell(hd, (0.07, -0.045, -0.075), (0.007, 0.006, 0.006), bone="jaw", mat="skin", k=0.003)
    # the cap: thick felt, soaked and dripping, its peak flopped over
    c = w.part("cap", k=0.02, share=0.3, res=0.005)
    fr.ell(c, (-0.012, 0, 0.075), (0.098, 0.112, 0.062), tilt=(1, 0, 0.12), bone="head", mat="cap", k=0.02)
    fr.chain(c, [(-0.01, 0, 0.1), (-0.03, 0.01, 0.16), (-0.075, 0.03, 0.205), (-0.135, 0.055, 0.195), (-0.175, 0.07, 0.15)], [0.088, 0.068, 0.047, 0.031, 0.017], "head", mat="cap", k=0.03)
    for i in range(18):
        t0, t1 = 2 * math.pi * i / 18, 2 * math.pi * (i + 1) / 18
        q = lambda t: (-0.012 + math.cos(t) * 0.112, math.sin(t) * 0.1, 0.058 + 0.014 * math.cos(t) + 0.005 * math.sin(4 * t))  # noqa: E731
        fr.cap(c, q(t0), q(t1), 0.0175, 0.0175, bone="head", mat="cap", k=0.012)
    c.displace = lambda Q: 0.007 * (fbm(Q, 26, 3, 5) - 0.5)
    b.displace = lambda Q: 0.007 * (fbm(Q * np.array([1, 1, 0.5], F), 24, 3, 6) - 0.5) * (Q[:, 2] > 0.1)
    for i in range(7):                                                                       # drips from the brim
        t = math.radians(-70 + 140 * i / 6 + 8 * math.sin(i * 5))
        p = fr(-0.012 + math.cos(t) * 0.125, math.sin(t) * 0.112, 0.048)
        spike(w.g, p, p - v3((0, 0, 0.025 + 0.02 * (i * 3 % 4) / 3)), 0.0065, "head", ("#5e0b0b", "#7c1210"), sides=4, steps=2)
    # stringy grey hair and a wisp of beard
    rng = np.random.default_rng(3)
    roots = []
    for p, o, a in crown(fr, None, 24, 5, lo=72, hi=288, z=(0.02, 0.05)):
        L = rng.uniform(0.12, 0.21)
        roots.append(([p - o * 0.005, p + o * 0.018 - v3((0, 0, 0.03)), p + o * 0.035 + v3((rng.normal(0, 0.012), 0.01, -L * 0.6)), p + o * 0.03 + v3((rng.normal(0, 0.02), 0.02, -L))], 0.013))
    for i in range(7):
        x = (i - 3) / 3
        p = fr(0.07 - 0.03 * abs(x), x * 0.045, -0.128 + 0.02 * abs(x))
        roots.append(([p + v3((0, 0.004, 0.008)), p + v3((x * 0.006, -0.012, -0.02)), p + v3((x * 0.01, -0.012, -0.06 - 0.025 * (1 - abs(x))))], 0.009))
    A.strands(w, roots[:24], "head", "hair", n=3, res=4)
    A.strands(w, roots[24:], "jaw", "hair", n=3, res=4)
    for _, x in SIDES:                                                                      # brows like thorn hedges
        for i in range(4):
            p = fr(0.094 - 0.009 * i, x * (0.014 + 0.014 * i), 0.034 + 0.003 * i)
            spike(w.g, p, p + (fr.f * 0.6 + fr.x * x * (0.5 + 0.3 * i) + fr.u * 0.55) * 0.02, 0.0042, "head", ("#6c6a60", "#a8a698"), sides=3)
    # the tunic's skirt, a rope, a pouch, a string of teeth
    hg = A.hang(0.95 * k, 0.62 * k, 0.6)
    A.skirt(w.g, [(1.0 * k, 0.185 * k, 0.185 * k, 0.14 * k), (0.9 * k, 0.205 * k, 0.2 * k, 0.16 * k), (0.78 * k, 0.22 * k, 0.2 * k, 0.175 * k), (0.66 * k, 0.228 * k, 0.2 * k, 0.185 * k)], 20, hg, "leather",
            rag=lambda j: 0.02 * (j % 3) + 0.03 * (j % 7 == 0), wave=lambda i, j: 1 + 0.04 * (j % 2) * (i > 0), th=0.007)
    ring = [w.surface("body", (math.sin(t) * 0.18 * k, -math.cos(t) * 0.18 * k, 1.005 * k), n=(math.sin(t), -math.cos(t), 0), out=0.012, reach=0.06)[0] for t in np.linspace(0, 2 * math.pi, 17)]
    for dz in (0, 0.016):
        tube(w.g, [p + v3((0, 0, dz)) for p in ring], [0.0098] * 17, "hips", mat="rope", n=5, cap1=False)
    p = ring[2] + v3((0.012, -0.012, -0.028))
    pk = w.part("pouch", k=0.01, share=0.09, res=0.005)
    pk.ell(p, (0.034, 0.02, 0.036), axis=(0.5, -1, 0), bone="hips", mat="pouch")
    pk.cap(p + v3((-0.022, -0.012, 0.03)), p + v3((0.026, -0.006, 0.03)), 0.011, bone="hips", mat="pouch", k=0.008)
    for i in range(9):
        t = math.radians(-58 + 116 * i / 8)
        q, n = w.surface("body", (math.sin(t) * 0.12 * k, -0.3 * k, (1.455 - 0.12 * math.cos(t)) * k), n=(math.sin(t) * 0.5, -1, 0), out=0.004)
        spike(w.g, q, q + n * 0.004 - v3((0, 0, 0.026)), 0.0062, "chest", ("#a59668", "#e2d8b4"), sides=4)
    # iron toe-caps and studs
    for s, x in SIDES:
        for i in range(3):
            A0 = w.H(f"foot_{s}") + v3((x * 0.0, 0.0, 0.0))
            q, n = w.surface("body", A0 + v3((x * 0.06, -0.03 - 0.03 * i, 0.045 - 0.008 * i)))
            S.dome(w.g, q - n * 0.002, n, (0, 0, 1), 0.0075, 0.0075, 0.006, f"foot_{s}", glow=False, rim=5, colour="#77797c")
    # the pike in his right hand: ash, iron, old blood
    g, R = held(w, "R", M1.RED_BASE, M1.RED_HOLD, 1.12)
    bot, top = v3((g[0], g[1], 0.068)), v3((g[0], g[1] - 0.04 * k, g[2] + 1.0 * k))
    pts = [lerp(bot, top, t) for t in np.linspace(0, 1, 8)]
    tube(w.g, [R(p) for p in pts], [0.0118 + 0.001 * (i % 2) for i in range(8)], "hand_R", mat="wood", n=6, cap0=True)
    ax = unit(top - bot)
    X, Y = v3((1, 0, 0)), unit(np.cross(ax, (1, 0, 0)))

    def blade(rows, mat="iron", bone="hand_R", R_=R):
        ids = [w.g.verts([R_(p) for p in r], bone, axis=tuple(R_(rows[-1][0]) - R_(rows[0][0]))) for r in rows]
        for a, b_ in zip(ids, ids[1:]):
            m = len(a)
            for j in range(m):
                q = (a[j], a[(j + 1) % m], b_[(j + 1) % m], b_[j])
                w.g.quad(*q, mat=mat)
        return ids
    tube(w.g, [R(top - ax * 0.075), R(top - ax * 0.02), R(top + ax * 0.012)], [0.0165, 0.0195, 0.0145], "hand_R", mat="iron", n=6)                   # the socket
    rows = []
    for t, hw, th in ((0.0, 0.012, 0.0095), (0.035, 0.03, 0.0085), (0.06, 0.036, 0.0075), (0.1, 0.03, 0.0065), (0.118, 0.022, 0.006), (0.128, 0.027, 0.006), (0.175, 0.014, 0.0045), (0.215, 0.002, 0.002)):
        c0 = top + ax * t
        rows.append([c0 + X * hw, c0 + Y * th, c0 - X * hw, c0 - Y * th])
    blade(rows)
    for x in (1, -1):                                                                          # hooked lugs below it
        a = top - ax * 0.012
        spike(w.g, R(a), R(a + X * x * 0.062 - ax * 0.028), 0.0105, "hand_R", None, mat="iron", sides=4, steps=3, bend=R(a + ax * 0.02) - R(a))
    for i in range(3):                                                                         # a rag knotted round the shaft
        a = top - ax * 0.085
        q = [a, a + v3((0.018 * (i - 1), -0.012, -0.045)), a + v3((0.028 * (i - 1), 0.004, -0.11 - 0.02 * i))]
        tube(w.g, [R(p) for p in curve(q, 4)], [0.012, 0.014, 0.012, 0], "hand_R", mat="cap", n=4, flat=0.35, tip=True)
    # the sickle in his left
    g2, R2 = held(w, "L", M1.RED_BASE, M1.RED_HOLD, 1.12)
    hb, ht = g2 - v3((0, 0, 0.07 * k)), g2 + v3((0, 0, 0.115 * k))
    tube(w.g, [R2(lerp(hb, ht, t)) for t in (0, 0.15, 0.5, 0.9, 1)], [0.0135, 0.0115, 0.0105, 0.0125, 0.012], "hand_L", mat="wood", n=6, cap0=True)
    rows = []
    for i in range(10):
        a = math.radians(i * 23)
        c0 = ht + v3((0, -math.sin(a) * 0.125 * k, (1 - math.cos(a)) * 0.125 * k + 0.006))
        o = v3((0, -math.sin(a), -math.cos(a)))                                                # out of the curve
        hw = 0.021 * k * (0.75 + 0.5 * math.sin(math.pi * min(1, i / 9 + 0.15))) * (1 - 0.0 * i) * (1.0 if i < 9 else 0.1)
        rows.append([c0 + o * hw * 0.55, c0 + v3((0.0038, 0, 0)), c0 - o * hw * 1.15, c0 - v3((0.0038, 0, 0))])
    blade(rows, bone="hand_L", R_=R2)
    w.flow = {"cap": (0, 0, -1), "tunic": (0, 0, -1), "wool": (0, 0, -1)}
    leath = S.leather("#5a3f29", "#291a10", "#84613f", seed=1, scale=0.7)
    w.mats = {"skin": S.skin("#7b8768", "#3c4632", "#a4ad88", vein="#4c4a3a", vein_amt=0.4, wrinkle=1.3, seed=2, scale=0.62, blush="#8a5a4a"), "lip": S.skin("#6d5148", "#33211d", "#8f6f62", seed=3), "gum": S.skin("#5a241f", "#2a0d0b", "#84423a", seed=4),
              "tunic": leath, "leather": S.leather("#4d3522", "#22160d", "#765535", seed=5, scale=0.7), "pouch": S.leather("#6e5236", "#33231a", "#96754f", seed=6, scale=0.5), "wool": S.cloth("#6e6452", "#3a3328", "#958a72", seed=7, weave=420, fold=0.7),
              "wrap": _wraps(k), "boot": S.metal("#54565a", "#232427", "#8c8e90", rust="#7a4222", rust_amt=0.55, seed=9), "boot_sole": S.leather("#2a2019", "#120d0a", "#4a3a2e", seed=10), "rope": S.wood("#8a7750", "#43381f", "#b7a272", seed=11, ring=110),
              "hair": S.hair("#8b8a80", "#45443d", "#c6c5b8", seed=12), "wood": S.wood("#6a4b30", "#2e1e12", "#94704a", seed=13), "iron": S.metal("#6e6f72", "#2b2c30", "#adaeaa", rust="#8a4520", rust_amt=0.75, seed=14),
              "cap": S.cloth("#6a1013", "#2c0406", "#98201f", seed=15, weave=300, fold=1.0, stain="#260304", stain_amt=0.55)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        t = (mat == "tunic")                                                                    # seams and laces down the front
        z = Q[:, 2]
        lace = t * (np.abs(Q[:, 0]) < 0.004) * (Q[:, 1] < -0.02)
        rgb = blend(rgb, hexc("#150d08"), lace * 0.9)
        x_ = t * (np.abs(np.abs(Q[:, 0]) - np.abs(((z * 42) % 1.0) - 0.5) * 0.034) < 0.0026) * (Q[:, 1] < -0.02) * (np.abs(Q[:, 0]) < 0.018)
        rgb = blend(rgb, hexc("#a08a5c"), x_ * 0.9)
        seam = t * (np.abs(((z + 0.02 * np.sin(Q[:, 0] * 14)) * 9) % 1.0 - 0.5) < 0.02)
        rgb = blend(rgb, hexc("#1c110a"), seam * 0.6)
        h = h - 0.004 * np.maximum(lace, seam)
        # the cap has bled down his face and shoulders
        rgb = S.blood(rgb, Q, [fr(0.09, x, 0.05) for x in (-0.05, -0.01, 0.045)] + [fr(0.0, 0.09, 0.02), fr(0.0, -0.09, 0.02)], 0.0185, seed=1, amt=0.75, run=6)
        rgb = S.blood(rgb, Q, [(0.03, -0.12, 1.4 * k), (-0.05, -0.12, 1.3 * k), (0.13, -0.02, 1.43 * k), (-0.06, -0.14, 1.12 * k)], 0.055, seed=2, amt=0.7)
        rgb = S.blood(rgb, Q, [R(top + ax * t_) for t_ in (0.1, 0.16, 0.2)], 0.04, seed=3, amt=0.85)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.03, 0, 0.0), 0.16, 1.9), (w.T("hand_L"), 0.09, 1.1), (w.T("hand_R"), 0.09, 1.1)]
    w.ao_far = 0.16


def _wraps(k):
    base = S.cloth("#7c7058", "#3e3626", "#a5987a", seed=8, weave=420, fold=0.4)

    def f(c):
        rgb, h = base(c)
        q = (c.P[:, 2] * 34 + 0.35 * np.sin(np.arctan2(c.P[:, 1], np.abs(c.P[:, 0]) - 0.067) * 1.0)) % 1.0
        e = sstep(0.0, 0.12, q) * sstep(1.0, 0.9, q)
        return rgb * (0.45 + 0.55 * e)[:, None], h + 0.004 * e + 0.003 * q
    return f


# ============================================================================================
# The Strigoi: a noble corpse in moth-eaten velvet
# ============================================================================================

def strigoi(w):
    k = 1.9 / 1.8
    b = w.part("body", k=0.04, tau=0.024)
    A.trunk(b, k, "velvet", gaunt=0.0, muscle=0.12, width=0.97, hipmat="breech")
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.062, 0.05, 0.043), "velvet", muscle=0.2)
        b.ell(w.H(f"upperarm_{s}") + v3((x * 0.0, 0, 0.018)), (0.062, 0.07, 0.055), bone=(f"shoulder_{s}", f"upperarm_{s}"), mat="velvet", k=0.02)      # a puffed shoulder
        A.hand(b, w, s, 1.22, "hand", claw=0.05, curl=(14, 24, 20), spread=11, finger=1.38, fat=0.82, claw_col=("#6a5c48", "#2a2018"), claw_r=0.0062, claw_bend=0.25)
        A.leg(b, w, s, k, (0.078, 0.052, 0.042), "breech", muscle=0.35, shinmat="stock")
        A.foot(b, w, s, k * 0.98, "shoe", w=0.92, ln=1.12, boot=0.35)
        E, W_ = w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        d = unit(W_ - E)
        for t0, t1, r0, r1 in ((0.7, 0.9, 0.052, 0.062),):                                  # the turned-back cuff
            b.cap(lerp(E, W_, t0), lerp(E, W_, t1), r0, r1, bone=f"forearm_{s}", mat="cuff", k=0.006)
        rows = []                                                                          # lace falling over the hand
        for i, (t, r) in enumerate(((0.9, 0.04), (1.02, 0.056), (1.12, 0.074))):
            rows.append([p + d * 0.018 * (j % 2) * (i == 2) for j, p in enumerate(S.ring_pts(lerp(E, W_, t), d, r * 1.0, r * 0.9, 14))])
        c0 = [lerp(E, W_, t) for t in (0.9, 1.02, 1.12)]
        S.sheet(w.g, rows, f"forearm_{s}", "lace", closed=True, th=0.005, normal=lambda i, j: rows[i][j] - c0[i])
    # the coat's lapels, the frilled shirt between them, the high collar
    for s, x in SIDES:
        b.chain([(x * 0.05 * k, -0.075 * k, 1.47 * k), (x * 0.075 * k, -0.115 * k, 1.36 * k), (x * 0.06 * k, -0.115 * k, 1.2 * k), (x * 0.055 * k, -0.11 * k, 1.02 * k)], [0.016, 0.022, 0.017, 0.014], ("chest", "chest", "spine", "hips"), mat="cuff", k=0.01)
        for i in range(5):
            q, n = w.surface("body", (x * 0.082 * k, -0.25, (1.33 - 0.065 * i) * k), n=(x * 0.2, -1, 0), out=0.0)
            S.dome(w.g, q - n * 0.001, n, (0, 0, 1), 0.009, 0.009, 0.007, w.pin("body")(q), glow=False, rim=6, colour="#a9a294")
    for i in range(6):                                                                     # the jabot's frills
        z = (1.44 - 0.034 * i) * k
        hw = 0.026 + 0.016 * math.sin(math.pi * (i + 1.4) / 7.5)
        b.chain([(-hw, -0.1 * k - 0.012, z + 0.006), (-hw * 0.4, -0.112 * k - 0.024, z - 0.008), (hw * 0.4, -0.112 * k - 0.024, z - 0.004), (hw, -0.1 * k - 0.012, z - 0.012)], [0.01, 0.013, 0.013, 0.01], "chest", mat="shirt", k=0.008)
    b.cap((0, -0.09 * k, 1.22 * k), (0, -0.088 * k, 1.03 * k), 0.036, 0.03, bone=("chest", "hips"), mat="vest", k=0.012, flat=((0, 1, 0), 1.6))
    n = 15
    rows = []
    for i, (z, a, f, bk) in enumerate(((1.475, 0.082, 0.07, 0.07), (1.55, 0.098, 0.075, 0.085), (1.66, 0.135, 0.075, 0.115))):
        r = []
        for j in range(n):
            t = math.radians(48 + 264 * j / (n - 1))
            c = math.cos(t)
            up = 1 - 0.55 * (abs(j - (n - 1) / 2) / ((n - 1) / 2)) ** 4
            r.append((math.sin(t) * a * k, (-c * (f if c > 0 else bk) + 0.012) * k, (1.475 + (z - 1.475) * up) * k))
        rows.append(r)
    S.sheet(w.g, rows, lambda p: {"chest": 0.85, "neck": 0.15}, "velvet", th=0.012, normal=lambda i, j: (math.sin(math.radians(48 + 264 * j / (n - 1))), -math.cos(math.radians(48 + 264 * j / (n - 1))), 0))
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.018, 1.64 * k), 0.043 * k, "skin", k=k, cords=0.9)
    fr = Frame((0, -0.018, 1.702 * k), (0, -1, -0.02), 1.03 * k)
    hd = w.part("head", k=0.02, share=0.62, res=0.0048, tau=0.014)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.12, brow=1.25, nose=1.15, hook=0.9, chin=1.12, jaw_open=11, wide=0.93, socket=1.15, cheek=1.3, ears="point", ear_len=1.7, tooth=("#a59a7c", "#e8e0ca"), teeth="fangs", eye=0.0074, long=1.1,
                 brow_tilt=0.7, tooth_len=1.1, mouth_w=1.02)
    # hair swept back from a widow's peak, to the collar
    hr = w.part("hair", k=0.015, share=0.16, res=0.006)
    fr.ell(hr, (-0.034, 0, 0.06), (0.076, 0.09, 0.0775), bone="head", mat="hair", k=0.02)
    fr.chain(hr, [(0.066, 0, 0.082), (0.02, 0, 0.122), (-0.05, 0, 0.122)], [0.011, 0.022, 0.026], "head", mat="hair", k=0.02)
    fr.ell(hr, (-0.085, 0, -0.02), (0.062, 0.035, 0.075), bone="head", mat="hair", k=0.02)
    rng = np.random.default_rng(3)
    roots = []
    for i in range(17):
        x = (i - 8) / 8
        p = fr(-0.095 + 0.045 * abs(x) ** 2, x * 0.07, 0.0 + 0.02 * (i % 2))
        roots.append(([p, p + v3((x * 0.01, 0.018, -0.05)), p + v3((x * 0.02 + rng.normal(0, 0.006), 0.03, -0.11 - 0.05 * rng.random()))], 0.017))
    for i in range(8):                                                                      # combed ridges over the crown
        x = (i - 3.5) / 3.5
        pts = [fr(0.052 - 0.02 * abs(x) + 0.014 * (i % 2), x * 0.046, 0.108 - 0.018 * x * x), fr(0.0, x * 0.062, 0.135 - 0.022 * x * x), fr(-0.07, x * 0.066, 0.12 - 0.02 * x * x), fr(-0.118, x * 0.05, 0.055)]
        roots.append((pts, 0.0125))
    A.strands(w, roots, "head", "hair", n=4, res=5)
    # the medallion on its chain
    q, nn = w.surface("body", (0, -0.4, 1.225 * k), n=(0, -1, 0), out=0.012)
    pts = [w.surface("body", (x * 0.06 * k * t, -0.4, (1.225 + 0.23 * t ** 1.4) * k), n=(0, -1, 0), out=0.008)[0] for x, t in [(-1, 1), (-1, 0.66), (-1, 0.33), (1, 0.0), (1, 0.33), (1, 0.66), (1, 1)]]
    tube(w.g, pts, [0.0045] * 7, "chest", mat="silver", n=4)
    for r0, d0, m_ in ((0.034, 0.0, "silver"), (0.022, 0.009, "silver")):
        ring = w.g.verts([q + nn * d0 + v3((math.sin(t) * r0, 0, math.cos(t) * r0)) for t in np.linspace(0, 2 * math.pi, 11)[:-1]], "chest")
        c1 = w.g.verts([q + nn * (d0 + 0.009)], "chest")[0]
        for j in range(10):
            A._facing(w.g, (ring[j], ring[(j + 1) % 10], c1), nn, m_)
    S.dome(w.g, q + nn * 0.015, nn, (0, 0, 1), 0.0115, 0.0085, 0.007, "chest", rim=6)
    # coat tails to the calves, open in front and split behind
    hg = A.hang(0.98 * k, 0.45 * k, 0.55)
    rng = np.random.default_rng(8)
    rag = rng.uniform(0, 0.09, 12)
    for lo, hi in ((36, 176), (184, 324)):
        A.skirt(w.g, [(1.06 * k, 0.108 * k, 0.09 * k, 0.082 * k), (0.95 * k, 0.142 * k, 0.12 * k, 0.12 * k), (0.8 * k, 0.175 * k, 0.135 * k, 0.15 * k), (0.62 * k, 0.2 * k, 0.15 * k, 0.175 * k), (0.42 * k, 0.225 * k, 0.16 * k, 0.2 * k)], 9, hg, "velvet",
                rag=lambda j: float(rag[j]), wave=lambda i, j: 1 + 0.05 * math.sin(j * 2.1 + i * 0.4) * (i > 0), lo=lo, hi=hi, th=0.011)
    w.flow = {"velvet": (0, 0, -1), "breech": (0, 0, -1), "hair": (0, 1, -0.5), "cuff": (0, 0, -1)}
    vel = S.cloth("#35202f", "#120910", "#604056", seed=1, weave=480, fold=0.95, wear="#5a3a4e", stain="#2a1a1e", stain_amt=0.2)
    w.mats = {"velvet": vel, "cuff": _brocade, "breech": S.cloth("#2b2029", "#100a0f", "#4c3a48", seed=2, weave=480, fold=0.7), "stock": S.cloth("#b0a891", "#6b6250", "#d6cfb8", seed=3, weave=480, fold=0.5, stain="#5a4a38", stain_amt=0.35),
              "vest": _brocade, "shirt": S.cloth("#cfc7b2", "#837a66", "#f0ead8", seed=4, weave=420, fold=0.9, stain="#5e1512", stain_amt=0.18), "lace": S.cloth("#d2cab6", "#8a816c", "#f2ecdc", seed=5, weave=150, fold=0.4),
              "skin": S.skin("#a7a69e", "#5c5c5e", "#cfcec2", vein="#4a4660", vein_amt=0.8, wrinkle=0.8, seed=6, scale=0.8, blush="#7e7078"), "hand": S.skin("#96948c", "#4a484a", "#c0beb2", vein="#43405a", vein_amt=0.9, wrinkle=1.1, seed=7, scale=0.7),
              "lip": S.skin("#7a6264", "#423236", "#94807e", seed=8), "gum": S.skin("#541c20", "#26090c", "#80383c", seed=9), "hair": S.hair("#28232a", "#0c0a0d", "#6a6270", seed=10), "silver": S.metal("#9a978f", "#48463f", "#dcd8cc", rust="#3a362e", rust_amt=0.3, seed=11),
              "shoe": S.leather("#241a1c", "#0e0a0b", "#4c3c3e", seed=12, scale=0.7), "shoe_sole": S.leather("#3a241e", "#170d0a", "#5a3a30", seed=13)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        v = np.isin(mat.astype(str), ("velvet",))                                            # moth holes: dark, their edges frayed pale
        d1, d2, cid = S.worley(Q, 13, 44)
        hole = v * (cid > 0.62) * sstep(0.22, 0.17, d1)
        ringm = v * (cid > 0.62) * sstep(0.32, 0.24, d1) * (1 - hole)
        rgb = blend(rgb, hexc("#6a5262"), ringm * 0.4)
        rgb = blend(rgb, hexc("#0c060a"), hole * 0.9)
        h = h - hole * 0.006
        # hollow, bruised lids
        for _, x in SIDES:
            e = np.linalg.norm((Q - fr(0.075, x * 0.028, 0.004)) * np.array([1, 1, 1.25], F), axis=1)
            rgb = blend(rgb, hexc("#3a2630"), (part == "head") * sstep(0.032, 0.012, e) * 0.75)
        rgb = S.blood(rgb, Q, [fr(0.08, x, -0.1) for x in (-0.018, 0.02)] , 0.013, seed=1, amt=0.85, run=7)
        rgb = S.blood(rgb, Q, [w.T(f"hand_{s}") + v3((0, 0, -0.06)) for s, _ in SIDES], 0.06, seed=2, amt=0.6)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, 0), 0.17, 2.1), (w.T("hand_L"), 0.14, 1.3), (w.T("hand_R"), 0.14, 1.3)]


def _brocade(c):
    """Faded silk with a tarnished gold figure."""
    rgb, h = _B0(c)
    a = np.arctan2(c.P[:, 0], -c.P[:, 1]) * 0.15
    u, v = a * 30, c.P[:, 2] * 15
    q = np.sin(u * 3.14) * np.sin(v * 3.14) + 0.45 * np.sin(u * 6.28 + v * 3.14) * np.sin(v * 6.28)
    m = sstep(0.28, 0.42, np.abs(q)) * (0.45 + 0.55 * noise(c.P, 40, 91))
    return blend(rgb, hexc("#a08648"), m * 0.7), h + 0.0015 * m


_B0 = S.cloth("#4a2a3a", "#1c0e16", "#6e4458", seed=90, weave=480, fold=0.5)


# ============================================================================================
# The Shadow People: men cut out of the dark
# ============================================================================================

def shadow_people(w):
    k = 1.85 / 1.8
    b = w.part("body", k=0.045, tau=0.026)
    A.trunk(b, k, "ink", gaunt=0.75, muscle=0.0, width=1.0)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.044, 0.03, 0.022), "ink", muscle=0.15, knob=0.5)
        A.hand(b, w, s, 1.45, "ink", claw=0.15, curl=(12, 20, 18), spread=17, finger=1.6, fat=0.66, claw_col=("#0a0a0f", "#1a1a26"), claw_r=0.0078, claw_bend=0.4)
        A.leg(b, w, s, k, (0.066, 0.041, 0.026), "ink", muscle=0.15, knob=0.45)
        # no feet to speak of: the legs run out into points and drips
        Kf, Ft = w.H(f"foot_{s}"), w.T(f"toe_{s}")
        b.chain([Kf, w.H(f"toe_{s}") + v3((0, 0, 0.008)), Ft + v3((0, -0.03, 0.0))], [0.026, 0.023, 0.012], (f"foot_{s}", f"toe_{s}", f"toe_{s}"), mat="ink", k=0.02)
        b.cap(Kf, Kf + v3((0, 0.035, -0.075)), 0.024, 0.014, bone=f"foot_{s}", mat="ink", k=0.02)
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.02, 1.62 * k), 0.032 * k, "ink", k=k)
    fr = Frame((0, -0.018, 1.7 * k), (0, -1, -0.05), 1.0 * k)
    # a face with nothing on it: hollows where the eyes would be, a mouth stretched open
    for c, r, op, kk in (((-0.012, 0, 0.045), (0.074, 0.094, 0.084), "add", 0.03), ((0.03, 0, -0.03), (0.052, 0.05, 0.085), "add", 0.03), ((0.02, 0, -0.1), (0.034, 0.045, 0.05), "add", 0.03)):
        fr.ell(b, c, r, bone="head" if c[2] > -0.09 else "jaw", mat="ink", k=kk)
    for _, x in SIDES:
        fr.ell(b, (0.09, x * 0.03, 0.012), (0.0185, 0.026, 0.026), op="sub", bone=None, k=0.012, up=(0, -x * 0.3, 1))
        fr.ell(b, (0.05, x * 0.068, -0.06), (0.018, 0.03, 0.03), op="sub", bone=None, k=0.02)
    fr.ell(b, (0.082, 0, -0.078), (0.0175, 0.034, 0.036), op="sub", bone=None, k=0.008)
    b.focus(fr(0.06, 0, -0.03), 0.12, 0.9)
    b.displace = lambda Q: 0.01 * (fbm(Q * np.array([1, 1, 0.4], F), 17, 3, 4) - 0.5)
    # darkness boiling off the crown, the shoulders, the spine and the heels
    rng = np.random.default_rng(5)
    pin = w.pin("body")

    def wisp(p, o, L, r, bone=None, n=4, seg=7):
        p, o = v3(p), unit(o)
        a, f = rng.uniform(0, 6.28), rng.uniform(4, 6.5)
        s1 = unit(np.cross(o, (0.3, 1, 0.2)))
        s2 = np.cross(o, s1)
        P, Rr = [], []
        for i in range(seg):
            t = i / (seg - 1)
            P.append(p - o * 0.02 + o * L * t + (s1 * math.sin(a + f * t) + s2 * math.cos(a * 1.3 + f * 0.8 * t)) * 0.17 * L * t + v3((0, 0.12 * L * t * t, 0.1 * L * t)))
            Rr.append(r * (1 - t) ** 0.75 * (1 + 0.35 * math.sin(3 + t * 9)))
        tube(w.g, P, Rr, pin(p) if bone is None else bone, mat="wisp", n=n, tip=True, flat=0.55, dens=0.5)
    for p, o, a in crown(fr, None, 13, 4, lo=60, hi=300, z=(0.05, 0.125)):
        wisp(p, o * 0.7 + v3((0, 0.25, 0.9)), rng.uniform(0.12, 0.26), 0.02, "head")
    for s, x in SIDES:
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        for i in range(6):
            wisp(lerp(v3((x * 0.05, 0.03, 1.47 * k)), J, i / 5) + v3((0, 0.015, 0.03)), (x * (0.1 + 0.1 * i), 0.5, 1), rng.uniform(0.2, 0.42), 0.024)
        for t in (0.25, 0.55, 0.85):
            wisp(lerp(J, E, t) + v3((x * 0.0, 0.025, 0.0)), (x * 0.5, 0.9, 0.35), rng.uniform(0.14, 0.24), 0.018, f"upperarm_{s}")
        for t in (0.2, 0.5, 0.8):
            wisp(lerp(E, W_, t) + v3((0, 0.02, 0)), (x * 0.6, 0.9, 0.2), rng.uniform(0.14, 0.24), 0.016, f"forearm_{s}")
        Kn, An = w.H(f"shin_{s}"), w.H(f"foot_{s}")
        for t in (0.35, 0.7, 1.0):
            wisp(lerp(Kn, An, t) + v3((0, 0.025, 0)), (x * 0.35, 1, 0.3), rng.uniform(0.16, 0.28), 0.018, f"shin_{s}")
    for z in (1.4, 1.3, 1.18, 1.05):
        for x in (-0.03, 0.035):
            wisp((x, 0.08 * k, z * k), (x * 6, 1, 0.45), rng.uniform(0.18, 0.32), 0.024)
    for i in range(12):                                                                         # tatters where a coat's hem might be
        t = 2 * math.pi * (i + 0.5) / 12
        p = v3((math.sin(t) * 0.12 * k, -math.cos(t) * 0.085 * k, 0.93 * k))
        o = v3((math.sin(t) * 0.3, -math.cos(t) * 0.3 + 0.1, -1))
        L = rng.uniform(0.2, 0.42)
        P = [p + v3((0, 0, 0.05)), p + unit(o) * L * 0.4, p + unit(o) * L * 0.75 + v3((0.02 * math.sin(i), 0.02, 0)), p + unit(o) * L]
        q = float(np.clip(0.5 + p[0] / 0.1, 0, 1))
        tube(w.g, list(curve(P, 5)), [0.036, 0.034, 0.026, 0.015, 0], lambda r, q=q: (lambda u: {"hips": 1 - u, "thigh_L": u * q, "thigh_R": u * (1 - q)})(float(np.clip((0.95 * k - r[2]) / 0.4, 0, 0.6))), mat="wisp", n=4, tip=True, flat=0.4, ref=(math.sin(t), -math.cos(t), 0), dens=0.5)

    def ink(c):
        a = fbm(c.P * np.array([1, 1, 0.3], F), 15, 3, 3)
        rim = np.clip(1.0 - np.abs(c.N[:, 1]), 0, 1) ** 2
        return ramp(np.clip(0.1 + (a - 0.45) * 1.5 + rim * 0.35, 0, 1), hexc("#030305"), hexc("#0b0b11"), hexc("#1d1d2c")), 0.008 * a
    w.mats = {"ink": ink, "wisp": ink}
    w.dens = [(fr(0.0, 0, 0), 0.17, 1.6)]
    w.relief = 0.5


MONSTERS = {
    "wendigo": lambda: S.build("wendigo", "biped", 3.0, ["Regeneration", "Inhuman Speed", "Feed"], wendigo,
                               lambda rig: MA.beast(rig, M1.WENDIGO_SHOTS, M1.WENDIGO_HITS, M1.WENDIGO_LENGTHS, base_extra=M1._WEN_HUNCH), tail=False, glow=(0.75, 0.9, 1.0), glow_strength=2.5, h=0.0085),
    "skinwalker": lambda: S.build("skinwalker", "biped", 2.3, ["Wolf Prowl", "Bear Maul", "Curseblood Ritual"], skinwalker,
                                  lambda rig: MA.humanoid(rig, M1.SKIN_BASE, M1.SKIN_SHOTS, M1.SKIN_HITS, M1.SKIN_LENGTHS, hold=M1.SKIN_HOLD, walk=dict(thigh=30, lean=8), run=dict(thigh=44, lean=16), drop=("Attack_Ranged",)),
                                  tail=False, glow=(0.25, 1.0, 0.45), glow_strength=2.5, h=0.0075),
    "redcap": lambda: S.build("redcap", "biped", 1.2, ["Chase", "Route"], redcap,
                              lambda rig: MA.humanoid(rig, M1.RED_BASE, M1.RED_SHOTS, M1.RED_HITS, M1.RED_LENGTHS, hold=M1.RED_HOLD, walk=dict(thigh=24, bob=0.03), run=dict(thigh=34, bob=0.045), drop=("Attack_Ranged",)),
                              tail=False, glow=(1.0, 0.85, 0.3), h=0.0048),
    "strigoi": lambda: S.build("strigoi", "biped", 1.9, ["Drain", "Charm", "Unholy Burn"], strigoi, M1.strigoi_anims, tail=False, glow=(1.0, 0.1, 0.08), h=0.0062),
    "shadow-people": lambda: S.build("shadow-people", "biped", 1.85, ["Umbral Stab", "Suffocating Darkness"], shadow_people,
                                     lambda rig: MA.humanoid(rig, M1.SHADOW_BASE, M1.SHADOW_SHOTS, M1.SHADOW_HITS, M1.SHADOW_LENGTHS, walk=dict(thigh=30, lean=10), run=dict(thigh=46, lean=20), drop=("Attack_Ranged", "Death")),
                                     tail=False, h=0.006),
}
