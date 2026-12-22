"""Midnight Shift: the four-legged and half-turned monsters, sculpted (see sculpt_kit.py, sculpt_monsters.py):
the Malformed Werewolf, the Barghest (also the pack's) and the Hellhounds."""

import math

import numpy as np

import make_barghest as BG
import make_hound_anims as HA
import make_malformed_anims as MFA
import make_malformed_werewolf as MF
import make_monster_anims as MA
import make_monsters as M1
import sculpt_kit as S
import sculpt_parts as A
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, unit, v3, worley
from sculpt_parts import SIDES, Frame


# ============================================================================================
# The Malformed Werewolf: half-turned, lopsided, wretched
# ============================================================================================

def malformed(w):
    K = MF.KS
    P = lambda x, y, z: (x * K, y * K, z * K)  # noqa: E731
    R = lambda *a: [q * K for q in a]  # noqa: E731
    b = w.part("body", k=0.045, tau=0.026)
    # a starved trunk, twisted; a great hump over the left shoulder
    b.ell(P(0, 0.06, 1.03), R(0.15, 0.11, 0.12), bone="hips", mat="hide")
    b.cap(P(0, 0.05, 1.05), P(0.015, -0.01, 1.33), 0.12 * K, 0.14 * K, bone=("hips", "spine"), mat="bare", k=0.05)
    b.ell(P(0.015, -0.09, 1.5), R(0.21, 0.17, 0.22), axis=(0, -1, 0.35), bone="chest", mat="bare", k=0.05)
    b.ell(P(0.03, -0.02, 1.62), R(0.22, 0.15, 0.15), axis=(0, 1, -0.4), bone="chest", mat="fur", k=0.05)
    b.ell(P(0.15, 0.03, 1.72), R(0.18, 0.15, 0.16), axis=(0.2, 1, -0.2), bone=("chest", "shoulder_L"), mat="fur", k=0.05)       # hump
    b.ell(P(0.25, -0.03, 1.66), R(0.12, 0.13, 0.13), bone=("shoulder_L"), mat="fur", k=0.05)
    A.ribs(b, P(0.015, -0.075, 1.45), R(0.2, 0.155, 0.2), "bare", K, n=6, gap=0.05 * K, th=0.012, drop=0.07 * K, blend=0.014, hi=140)
    A.spine_knobs(b, [P(0, 0.175, 1.1), P(0, 0.155, 1.25), P(0.01, 0.13, 1.45), P(0.0, 0.07, 1.7)], 0.02 * K, "bare", ("hips", "spine", "chest", "chest"), n=11, k=0.014)
    b.carve_ell(P(0, -0.19, 1.17), R(0.12, 0.08, 0.1), k=0.06)
    b.cap(P(0.03, -0.24, 1.6), P(-0.26, -0.14, 1.66), 0.02 * K, 0.018 * K, bone=("chest", "shoulder_R"), mat="bare", k=0.018)      # a collarbone
    for s, x in SIDES:
        b.cap(P(x * 0.05, 0.0, 1.7), P(x * 0.24, -0.1, 1.7), 0.07 * K, 0.055 * K, bone=("chest", f"shoulder_{s}"), mat="fur" if x > 0 else "bare", k=0.045)
    # the left arm: swollen, over-muscled, hanging to the ground
    A.arm(b, w, "L", 1.2, (0.135, 0.105, 0.08), "fur", muscle=1.15, knob=0.35, foremat="fur")
    U = lerp(w.H("forearm_L"), w.H("hand_L"), 0.35)
    b.ell(U + (0.03, 0.03, 0), (0.09, 0.16, 0.085), axis=w.H("hand_L") - w.H("forearm_L"), bone="forearm_L", mat="fur", k=0.03)
    A.hand(b, w, "L", 1.7, "paw", claw=0.075, curl=(18, 26, 22), spread=17, finger=1.05, fat=1.15, claw_col=("#8f8164", "#e2d9bf"), claw_r=0.0095)
    # the right: withered, drawn up to the chest
    A.arm(b, w, "R", 1.0, (0.05, 0.034, 0.024), "bare", muscle=0.12, knob=0.6)
    A.hand(b, w, "R", 0.95, "bare", claw=0.028, curl=(46, 58, 40), spread=12, finger=1.15, fat=0.85, claw_col=("#5a4a3a", "#a89a7c"), claw_r=0.006)
    A.dog_leg(b, w, "L", (0.135, 0.085, 0.048, 0.045), "fur", muscle=0.85)
    A.paw(b, w, w.H("toe_L") + v3((0, 0.02, 0)), w.T("toe_L") - w.H("toe_L"), 1.08, "paw", "toe_L", claw=0.05)
    A.leg(b, w, "R", K, (0.085, 0.054, 0.034), "bare", muscle=0.25, knob=0.8)
    A.foot(b, w, "R", 1.02, "bare", w=1.0, claw=0.016, claw_col=("#4a3a30", "#8a7a64"))
    A.neck(b, P(0.02, -0.17, 1.68), P(0.0, -0.33, 1.83), 0.095 * K, "fur", k=1.2)
    # the head: a muzzle that stopped growing, canted, the jaw out of line
    fr = Frame(P(0.0, -0.37, 1.9), (0.02, -1, -0.2), 1.1 * K, roll=-9)
    A.canine_head(b, w, fr, "fur", muzzle="face", ln=0.66, wide=0.98, jaw_open=17, snarl=1.0, brow=0.9, tongue="tongue", tooth=("#a89668", "#ddd2b4"),
                  ears=dict(base=(-0.015, 0.072, 0.08), tip=(-0.07, 0.125, 0.18), w=0.042, mat="fur", inner="ear"))
    rng = np.random.default_rng(12)
    pal = rng.permutation(1)
    del pal
    b.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 1, 0.45], F), 22, 2, 4) - 0.45) * (hairy(Q) > 0.5) + 0.012 * jeans(Q)

    def hairy(Q):
        """Where the pelt has come in: the left side, the back, the head; patches elsewhere."""
        q = Q / K
        side = q[:, 0] * 2.6 + np.clip(q[:, 1] + 0.02, -0.3, 0.3) * 2.2 + (q[:, 2] > 1.74) * 0.6 - (q[:, 0] < -0.12) * (q[:, 2] < 1.05) * 1.2
        side = np.where((q[:, 0] > 0.02) & (q[:, 2] < 1.0), 1.0, side)
        return sstep(0.02, 0.16, side + (fbm(Q, 9, 3, 41) - 0.5) * 1.5)

    def jeans(Q):
        q = Q / K
        lo = 0.44 + (fbm(Q * np.array([1, 1, 0.2], F), 24, 2, 8) - 0.5) * 0.16
        hi = 1.09 + (fbm(Q * np.array([1, 1, 0.2], F), 20, 2, 9) - 0.5) * 0.05
        lo = np.where(q[:, 0] > 0.02, 0.86 + (fbm(Q * np.array([1, 1, 0.2], F), 22, 2, 18) - 0.5) * 0.14 + 0.2 * np.clip(q[:, 0] - 0.1, 0, 1), lo)
        arm = np.minimum(_seg(Q, w.H("forearm_L"), w.T("hand_L")) - 0.17, _seg(Q, w.H("hand_R"), w.T("hand_R")) - 0.12) < 0
        return sstep(lo - 0.006, lo + 0.006, q[:, 2]) * sstep(hi + 0.006, hi - 0.006, q[:, 2]) * ~arm * (q[:, 1] < 0.2)

    pin = w.pin("body")
    for z in np.linspace(1.2, 1.84, 15):                                              # a mangy crest
        y = np.interp(z, [1.2, 1.45, 1.66, 1.84], [0.17, 0.15, 0.17, -0.18])
        for q in (0.0, 0.07, 0.15):
            if rng.random() < 0.8:
                A.tufts(w, "body", [P(0.02 + q + rng.normal(0, 0.012), y, z)], 0.13, 0.034, "fur", sweep=(0.15, 0.9, -0.1), rng=rng, lift=0.55, steps=2)
    for i in range(16):
        t = 2 * math.pi * i / 16
        if rng.random() < 0.82:
            A.tufts(w, "body", [P(math.sin(t) * 0.16 + 0.02, -0.24 + 0.05 * math.cos(t), 1.76 + math.cos(t) * 0.14)], 0.12, 0.036, "fur", sweep=(math.sin(t) * 0.4, 0.8, -0.5), rng=rng, lift=0.4, steps=2)
    J, E, W_ = w.H("upperarm_L"), w.H("forearm_L"), w.H("hand_L")
    A.tufts(w, "body", [lerp(J, E, t) + (0.1, 0.09, 0) for t in np.linspace(0, 1, 6)] + [lerp(E, W_, t) + (0.06, 0.1, 0) for t in np.linspace(0.05, 0.85, 8)]
            + [lerp(J, E, t) + (0.13, -0.02, 0.02) for t in np.linspace(0, 0.8, 5)], 0.13, 0.038, "fur", sweep=(0.25, 0.6, -0.55), rng=rng, lift=0.32, steps=2)
    Kn, Ho = w.H("shin_L"), w.H("foot_L")
    A.tufts(w, "body", [lerp(Kn, Ho, t) + (0, 0.09, 0) for t in np.linspace(0, 1, 5)], 0.1, 0.028, "fur", sweep=(0, 0.5, -0.8), rng=rng, lift=0.35, steps=2)
    A.tufts(w, "body", [fr(0.0, x * 0.115, z) for x in (1, -1) for z in (0.0, -0.05, 0.04)], 0.09, 0.03, "fur", sweep=(0, 0.9, -0.3), rng=rng, lift=0.25, steps=2)
    tl = curve([P(0, 0.13, 1.08), P(0, 0.33, 0.98), P(0, 0.5, 0.82), P(0, 0.63, 0.62)], 9)                              # a rat's tail, hair in clumps
    b.chain([P(0, 0.05, 1.08)] + [tuple(x) for x in tl[::2]], [0.05, 0.042, 0.03, 0.024, 0.02, 0.012], ("hips", "tail_1", "tail_1", "tail_2", "tail_3", "tail_3"), mat="bare", k=0.03)
    for i in (1, 3, 5, 7, 8):
        A.tufts(w, "body", [tl[i] + (math.sin(i * 2.3 + q) * 0.05, 0, math.cos(i * 2.3 + q) * 0.05) for q in (0, 2, 4)], 0.09, 0.026, "fur", sweep=(0, 0.6, -0.8), rng=rng, lift=0.25, steps=1)
    # a strip of shirt round the withered arm and over the ribs
    J, E = w.H("upperarm_R"), w.H("forearm_R")
    ax = unit(E - J)
    rows = [S.ring_pts(lerp(J, E, t), ax, r, r, 9) for t, r in ((0.3, 0.064), (0.45, 0.058), (0.62, 0.06))]
    rows[-1] = [p + ax * 0.05 * math.sin(i * 2.4) for i, p in enumerate(rows[-1])]
    S.sheet(w.g, rows, "upperarm_R", "shirt", closed=True, normal=lambda i, j: rows[i][j] - lerp(J, E, (0.3, 0.45, 0.62)[i]))
    rows = []
    for i, t in enumerate(np.linspace(0, 1, 6)):
        a, _ = w.surface("body", P(-0.2 + 0.32 * t, -0.28, 1.66 - 0.36 * t), out=0.012)
        c, _ = w.surface("body", P(-0.24 + 0.32 * t, -0.27, 1.58 - 0.34 * t - 0.03 * (i % 2)), out=0.013)
        rows.append([a, (a + c) / 2 + (0, -0.008, 0), c])
    S.sheet(w.g, rows, pin, "shirt", normal=lambda i, j: (0, -1, 0))

    fur_ = S.fur("#5a4636", "#2c2018", "#927a5e", seed=1)
    w.flow = {"face": (0, 1, -0.1)}
    bare = S.skin("#b0917c", "#7c5548", "#d0b7a2", vein="#6a4a5c", vein_amt=0.55, wrinkle=0.6, mottle=0.9, seed=2, blush="#96453c")
    w.mats = {"fur": fur_, "hide": bare, "bare": bare, "face": S.skin("#6a4c3e", "#33231d", "#94745f", seed=3, wrinkle=0.9),
              "paw": S.leather("#33261f", "#17110d", "#5a463a", seed=10), "nose": S.leather("#1c1512", "#0c0908", "#3a2e28", seed=11, scale=0.4),
              "gum": S.skin("#6a2a2a", "#38100f", "#9a4a44", seed=12, wrinkle=0.8), "tongue": S.skin("#8c4440", "#5a1f1f", "#b8706a", seed=13),
              "ear": S.skin("#7a5648", "#46291f", "#9c7664", seed=14), "shirt": S.cloth("#a89c86", "#5d5443", "#cfc6b0", seed=15, stain="#4b2a18", stain_amt=0.6),
              "denim": S.cloth("#3a4a66", "#1c263a", "#687b9a", seed=16, weave=330, wear="#8090a6", stain="#2a221d", stain_amt=0.45)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        body = part == "body"
        skinny = body & np.isin(mat.astype(str), ("fur", "bare", "hide"))
        m = hairy(Q) * skinny
        # hair on the skin, skin through the hair
        rgb2, h2 = rgb.copy(), h.copy()
        k = skinny & (mat != "fur")
        if k.any():
            G = c.sub(k)
            G.D = np.tile(np.array([0, 0.2, -1], F), (int(k.sum()), 1))
            G.G, G.A, G.Q = G.D, (G.P * G.D).sum(1), G.P - (G.P * G.D).sum(1)[:, None] * G.D
            rgb2[k], h2[k] = fur_(G)
        rgb = np.where(k[:, None], rgb * (1 - m[:, None]) + rgb2 * m[:, None], rgb)
        h = np.where(k, h * (1 - m) + (h2 + 0.004) * m, h)
        mange = skinny & (mat == "fur")
        if mange.any():
            sore = (sstep(0.64, 0.7, fbm(Q, 7.5, 3, 77))) * mange
            r3, h3 = bare(c.sub(mange))
            x = sore[mange][:, None]
            rgb[mange] = rgb[mange] * (1 - x) + r3 * np.array([0.98, 0.82, 0.78], F) * x
        rgb, h = A.over(c, rgb, h, jeans(Q) * body, w.mats["denim"], 0.004)
        rgb = S.blood(rgb, Q, [fr(0.19, 0.02, -0.07), fr(0.17, -0.03, -0.08), fr(0.16, 0, -0.13), w.T("hand_L"), lerp(w.H("hand_L"), w.T("hand_L"), 0.6)], 0.075, seed=1, amt=0.8)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.1, 0, 0), 0.22, 1.7), (w.T("hand_L"), 0.24, 1.1), (w.T("hand_R"), 0.13, 1.3)]


def _seg(P, a, b):
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * ab, axis=1)


# ============================================================================================
# A great hound on the quadruped plan (Barghest, Hellhounds)
# ============================================================================================

def hound_body(b, w, k, mat, legmat, pawmat, heavy=1.0, claw_col=("#2a2624", "#6b645c"), muscle=0.8, neck_r=0.15, tail_r=(0.05, 0.045, 0.04, 0.012), claw=0.05, paw=1.15):
    P = lambda x, y, z: (x * k, y * k, z * k)  # noqa: E731
    h = heavy
    b.ell(P(0, -0.2, 0.93), [a * k for a in (0.2 * h, 0.3, 0.245 * h)], bone="chest", mat=mat, k=0.07 * k)
    b.cap(P(0, -0.05, 0.94), P(0, 0.3, 0.97), 0.19 * k * h, 0.14 * k, bone=("chest", "hips"), mat=mat, k=0.07 * k)
    b.ell(P(0, 0.08, 0.95), [a * k for a in (0.165 * h, 0.2, 0.175)], bone="spine", mat=mat, k=0.07 * k)
    b.ell(P(0, 0.38, 0.95), [a * k for a in (0.165, 0.17, 0.155)], bone="hips", mat=mat, k=0.06 * k)
    b.ell(P(0, -0.3, 1.09), [a * k for a in (0.13 * h, 0.2, 0.1)], bone="chest", mat=mat, k=0.06 * k)              # withers
    b.ell(P(0, -0.43, 0.88), [a * k for a in (0.12 * h, 0.09, 0.16)], bone="chest", mat=mat, k=0.05 * k)           # breastbone
    for s, x in SIDES:
        A.fore_leg(b, w, s, [a * k for a in (0.105 * h, 0.06, 0.045)], mat, k, muscle, shinmat=legmat)
        A.dog_leg(b, w, s, [a * k for a in (0.125 * h, 0.08, 0.043, 0.045)], mat, k, muscle, bones=("thigh", "shin", "foot"), shinmat=legmat)
        for bone in ("hand", "foot"):
            c = lerp(w.H(f"{bone}_{s}"), w.T(f"{bone}_{s}"), 0.45)
            A.paw(b, w, c, (x * 0.06, -1), paw * k, pawmat, f"{bone}_{s}", claw=claw * k, claw_col=claw_col, focus=0.5)
        for i in range(6):                                                                                       # ribs
            y = -0.27 + i * 0.075
            b.chain([P(x * 0.12 * h, y + 0.03, 1.1), P(x * 0.198 * h, y, 0.96), P(x * 0.15 * h, y - 0.03, 0.8)], [0.012 * k, 0.015 * k, 0.012 * k], "chest" if i < 3 else "spine", mat=mat, k=0.022 * k)
    n0, n1 = v3(P(0, -0.3, 1.02)), v3(P(0, -0.57, 1.23))
    b.chain([n0, lerp(n0, n1, 0.5) + (0, 0, 0.015 * k), n1], [neck_r * 1.3 * k, neck_r * 1.05 * k, neck_r * 0.85 * k], ("chest", "neck", "head"), mat=mat, k=0.06 * k)
    b.chain([w.H("tail_1") - v3((0, 0.06 * k, 0)), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], [tail_r[0] * k] + [a * k for a in tail_r],
            ("hips", "tail_1", "tail_2", "tail_3", "tail_3"), mat=mat, k=0.03 * k)


# ============================================================================================
# The Barghest: blacker than black, wreathed in darkness
# ============================================================================================

def barghest(w):
    b = w.part("body", k=0.05, tau=0.028)
    hound_body(b, w, 1.0, "fur", "leg", "paw", heavy=0.98, neck_r=0.14)
    fr = Frame((0, -0.61, 1.25), (0, -1, -0.16), 1.2)
    A.canine_head(b, w, fr, "head", ln=1.05, jaw_open=20, tongue="tongue", snarl=1.1, tooth=("#a69a7c", "#e6dfca"),
                  ears=dict(base=(-0.02, 0.07, 0.08), tip=(-0.1, 0.12, 0.195), w=0.046, mat="head", inner="ear"))
    b.displace = lambda Q: 0.02 * (fbm(Q * np.array([1, 0.55, 0.55], F), 20, 2, 4) - 0.45) * sstep(0.14, 0.3, Q[:, 2]) * (np.linalg.norm(Q - fr(0.13, 0, 0), axis=1) > 0.2)
    # the shag: a mane, a ridge down the back, fringes under the belly and behind the legs
    rng = np.random.default_rng(7)
    kw = dict(rng=rng, steps=2, sides=3)
    for ring, (y, z, r, n, L) in enumerate(((-0.62, 1.27, 0.12, 11, 0.13), (-0.53, 1.21, 0.15, 13, 0.18), (-0.44, 1.13, 0.18, 14, 0.2), (-0.34, 1.05, 0.21, 14, 0.2))):
        for i in range(n):
            t = 2 * math.pi * (i + 0.5 * (ring % 2)) / n
            c = math.cos(t)
            A.tufts(w, "body", [(math.sin(t) * r, y + 0.1 * c, z + c * r * 0.95)], L, 0.05, "mane", sweep=(math.sin(t) * 0.3, 0.8, -0.55), lift=0.38, **kw)
    for i, y in enumerate(np.linspace(-0.25, 0.42, 12)):
        for q in (-0.05, 0.05):
            A.tufts(w, "body", [(q + rng.normal(0, 0.01), y, 1.2)], 0.15, 0.042, "mane", sweep=(q, 1, -0.1), lift=0.42, **kw)
    for s, x in SIDES:
        A.tufts(w, "body", [(x * 0.21, y, z) for y in np.linspace(-0.3, 0.36, 7) for z in (0.98, 0.88)], 0.16, 0.046, "mane", sweep=(x * 0.1, 0.75, -0.7), lift=0.22, **kw)
        A.tufts(w, "body", [(x * 0.07, y, 0.7) for y in np.linspace(-0.3, 0.28, 7)], 0.16, 0.04, "mane", sweep=(0, 0.45, -1), lift=0.4, **kw)
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        A.tufts(w, "body", [lerp(J, E, t) + (x * 0.02, 0.1, 0) for t in (0.4, 0.7, 1.0)] + [lerp(E, W_, t) + (0, 0.07, 0) for t in (0.2, 0.42, 0.65, 0.88)], 0.13, 0.034, "leg", sweep=(0, 0.6, -0.8), lift=0.3, **kw)
        H, Kn, Ho = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}")
        A.tufts(w, "body", [lerp(H, Kn, t) + (x * 0.03, 0.14, 0) for t in (0.1, 0.35, 0.6, 0.85)] + [lerp(Kn, Ho, t) + (0, 0.08, 0.03) for t in (0.25, 0.5, 0.75, 1.0)], 0.13, 0.036, "leg", sweep=(0, 0.6, -0.8), lift=0.3, **kw)
        A.tufts(w, "body", [fr(0.0, x * 0.115, 0.0), fr(-0.02, x * 0.11, -0.05), fr(-0.04, x * 0.1, 0.04), fr(0.04, x * 0.1, -0.085), fr(0.09, x * 0.06, -0.12)], 0.12, 0.034, "head", sweep=(x * 0.35, 0.9, -0.3), lift=0.25, **kw)
    Tl = curve([w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], 8)
    for i, p in enumerate(Tl):
        for a in range(4):
            q = 2 * math.pi * (a / 4 + i * 0.13)
            A.tufts(w, "body", [p + (math.sin(q) * 0.05, 0, math.cos(q) * 0.05)], 0.16, 0.036, "mane", sweep=(0, 0.75, -0.65), lift=0.25, **kw)
    # the darkness: torn ribbons coiling round it, each on its own bone
    def ribbon(bone, t0, sweep, radius, z0, z1, width, wob, n=17):
        rows = []
        r2 = np.random.default_rng(int(t0 * 100))
        for i in range(n):
            u = i / (n - 1)
            a = t0 + sweep * u
            r = radius * (1 + wob * math.sin(3 * a))
            p = v3((math.cos(a) * r, math.sin(a) * r * 1.15, z0 + (z1 - z0) * u))
            tg = unit((-math.sin(a), math.cos(a) * 1.15, (z1 - z0) / max(sweep * r, 1e-3)))
            wd = width * math.sin(math.pi * (0.03 + 0.94 * u)) * (0.75 + 0.35 * math.sin(7 * u + t0))
            o = v3((math.cos(a), math.sin(a), 0))
            up = unit(np.cross(tg, o))
            tw = 0.6 * math.sin(4 * u + t0)
            up, o = up * math.cos(tw) + o * math.sin(tw), o * math.cos(tw) - up * math.sin(tw)
            e0, e1 = 1 + r2.uniform(-0.35, 0.45), 1 + r2.uniform(-0.35, 0.45)
            rows.append([p - up * wd * e0, p + o * wd * 0.35, p + up * wd * e1])
        S.sheet(w.g, rows, bone, "dark", th=0.012, dens=0.6, edge=False)
    for a in (("wisp_1", 0.0, 4.4, 0.8, 0.1, 0.95, 0.15, 0.08), ("wisp_2", 2.1, 3.8, 0.92, 0.85, 0.18, 0.12, 0.1), ("wisp_3", 4.0, 3.2, 0.68, 0.38, 1.25, 0.1, 0.06),
              ("wisp_1", 3.0, 2.6, 1.02, 0.55, 0.05, 0.06, 0.12, 13), ("wisp_2", 5.2, 2.8, 0.6, 0.2, 1.1, 0.055, 0.1, 13), ("wisp_3", 1.0, 2.4, 0.86, 1.15, 0.45, 0.05, 0.08, 13)):
        ribbon(*a)
    w.flow = {"fur": (0, 1, -0.35), "mane": (0, 0.8, -0.6), "head": (0, 1, -0.1), "leg": (0, 0.1, -1)}
    kw = dict(patch=0.25)
    w.mats = {"fur": S.fur("#1d1d23", "#08080a", "#3f404c", seed=1, **kw), "mane": S.fur("#17171c", "#060608", "#3a3b48", seed=2, **kw), "leg": S.fur("#1a1a1f", "#08080a", "#383944", seed=3, **kw),
              "head": S.fur("#1f1f25", "#09090b", "#464753", seed=4, clump=34, freq=95, depth=0.004), "muzzle": S.fur("#1a1a1e", "#08080a", "#3c3c46", seed=5, clump=45, freq=110, depth=0.002),
              "paw": S.leather("#1b1a1d", "#09080a", "#36343a", seed=6), "nose": S.leather("#0c0b0d", "#050505", "#2a282e", seed=7, scale=0.4), "gum": S.skin("#4a161c", "#220709", "#7a2c32", seed=8, wrinkle=0.8),
              "tongue": S.skin("#7a2a34", "#46141b", "#a4505a", seed=9), "ear": S.skin("#33222a", "#170d12", "#4c343e", seed=10), "dark": _darkness}
    w.dens = [(fr(0.12, 0, 0), 0.27, 1.7)]


def _darkness(c):
    q = c.Q + c.G * (c.A / 6)[:, None]
    a = fbm(q, 26, 3, 3)
    b = noise(c.P, 5, 5)
    rgb = ramp(0.15 + (a - 0.5) * 1.6 + b * 0.5, hexc("#07050b"), hexc("#171021"), hexc("#2e2244"))
    return rgb, 0.01 * a


# ============================================================================================
# The Hellhounds: charred rock over a furnace
# ============================================================================================

def _plates(P, freq=9.5, seed=5):
    Q = P + 0.05 * (np.stack([fbm(P, 9, 2, seed + i) for i in range(3)], 1) - 0.5)
    d1, d2, cid = worley(Q, freq, seed)
    return d2 - d1, cid


def lava_rock(base, dark, light, seed=0, amt=1.0, hot=0.5):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        e, cid = _plates(c.P)
        e2, _ = _plates(c.P, 27, seed + 31)
        wide = 0.02 + 0.13 * sstep(0.62 - 0.35 * hot, 0.85 - 0.25 * hot, fbm(c.P, 3.6, 2, seed + 3)) * amt
        glow = 1 - sstep(wide * 0.35, wide, e)
        fine = (1 - sstep(0.01, 0.06, e2)) * sstep(0.55, 0.7, fbm(c.P, 5, 2, seed + 4)) * 0.7 * amt
        halo = np.exp(-e / (wide * 2.2)) * (wide > 0.035)
        g = fbm(c.P, 45, 3, seed)
        rgb = ramp(0.42 + (g - 0.5) * 1.7 + (cid - 0.5) * 0.45, dark, base, light)
        rgb = blend(rgb, hexc("#7a2208"), halo * 0.55)
        m = np.maximum(glow * (wide > 0.03), fine)
        heat = ramp(np.clip(m * 0.75 + (fbm(c.P, 30, 2, seed + 7) - 0.5) * 0.7, 0, 1), hexc("#8c1802"), hexc("#ff5210"), hexc("#ffb53c"))
        rgb = rgb * (1 - m[:, None]) + heat * m[:, None]
        return rgb, 0.012 * sstep(0.0, 0.14, e) + 0.004 * g + 0.003 * sstep(0, 0.1, e2), np.clip(m, 0, 1)
    return f


def hellhound(w):
    k = 1.05 / 1.25
    b = w.part("body", k=0.045, tau=0.024)
    hound_body(b, w, k, "rock", "rock", "claw", heavy=1.14, muscle=1.1, neck_r=0.165, claw_col=("#0d0b0e", "#3a3338"), claw=0.06, paw=1.32, tail_r=(0.055, 0.05, 0.042, 0.02))
    fr = Frame((0, -0.51, 1.045), (0, -1, -0.16), 1.17)
    A.canine_head(b, w, fr, "skull", muzzle="skull", nose="claw", gum="magma", wide=1.17, ln=0.92, jaw_open=22, brow=1.12, snarl=1.3, cheeks=1.15, tongue="magma", tooth=("#1a1518", "#6a5f5c"),
                  teeth=1.1, eye=0.0135, ears=None)
    b.displace = lambda Q: 0.017 * (sstep(0.0, 0.16, _plates(Q)[0]) - 0.8) * sstep(0.1, 0.2, Q[:, 2])
    # obsidian: shards along the spine, the shoulders, the hocks; horns for ears; a jagged tail
    rng = np.random.default_rng(9)
    ob = dict(mat="obsidian")
    for i, y in enumerate(np.linspace(-0.46, 0.38, 15)):
        big = 0.075 + 0.1 * math.sin(math.pi * min(1, (i + 2) / 13)) * (1.0 if i % 2 else 0.65)
        q, n = w.surface("body", (rng.normal(0, 0.012), y, 1.2 if y > -0.3 else 1.3), n=(0, 0, 1), reach=0.15)
        spike(w.g, q - n * 0.03, q + unit(n + v3((rng.normal(0, 0.1), 0.75, 0))) * big * 1.25, 0.036, w.pin("body")(q), None, sides=4, steps=2, bend=n * big * 0.15, flat=0.6, ref=(1, 0, 0), **ob)
        for x in (1, -1):
            if i % 2 == 0:
                q, n = w.surface("body", (x * 0.075, y + 0.02, 1.12), out=0.0)
                spike(w.g, q - n * 0.02, q + unit(n + v3((x * 0.2, 0.9, 0))) * big * 0.8, 0.028, w.pin("body")(q), None, sides=4, flat=0.6, **ob)
    for s, x in SIDES:
        for (d, xx, z), tip, r in (((-0.01, 0.075, 0.075), (-0.15, 0.135, 0.19), 0.036), ((-0.045, 0.06, 0.085), (-0.17, 0.075, 0.2), 0.028), ((0.0, 0.1, 0.02), (-0.13, 0.17, 0.05), 0.028), ((0.01, 0.095, -0.04), (-0.1, 0.16, -0.05), 0.024)):
            a = fr(d, x * xx, z)
            spike(w.g, a, fr(tip[0], x * tip[1], tip[2]), r * 1.17, "head", None, sides=5, steps=3, bend=fr.u * 0.02 - fr.f * 0.01, **ob)
        J, E, Ho = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"foot_{s}")
        for p, d, ln in ((J + (x * 0.08, 0, 0.09), (x * 0.7, 0.7, 0.6), 0.13), (J + (x * 0.1, 0.03, 0.0), (x * 0.8, 0.7, 0.1), 0.1), (J + (x * 0.09, -0.04, 0.05), (x * 0.9, 0.3, 0.5), 0.09), (E + (0, 0.07, 0), (0, 1, 0.35), 0.11),
                         (E + (0, 0.06, -0.06), (0, 1, 0.0), 0.08), (Ho + (0, 0.06, 0.02), (0, 1, 0.5), 0.1), (w.H(f"thigh_{s}") + (x * 0.08, 0.05, 0.03), (x * 0.6, 1, 0.5), 0.12)):
            q, n = w.surface("body", p)
            spike(w.g, q - unit(d) * 0.03, q + unit(d) * ln, 0.03, w.pin("body")(q), None, sides=4, steps=2, bend=(0, 0, 0.01), flat=0.7, **ob)
    Tl = curve([w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], 9)
    for i, p in enumerate(Tl):
        for q in (0, 1, 2):
            a = 2 * math.pi * q / 3 + i * 0.9
            o = v3((math.sin(a), 0, math.cos(a)))
            A_ = p + o * 0.02
            spike(w.g, A_, A_ + unit(o + v3((0, 1.3, -0.4))) * (0.1 + 0.02 * (i % 2)), 0.026, w.pin("body")(p), None, sides=4, flat=0.6, **ob)
    w.mats = {"rock": lava_rock("#312927", "#110d0d", "#5c504a", seed=1, hot=0.55), "skull": lava_rock("#2c2422", "#100c0c", "#574a44", seed=1, hot=0.5, amt=0.75),
              "claw": S.leather("#1c1719", "#0b090b", "#40383a", seed=4), "obsidian": _obsidian,
              "magma": lambda c: _magma(c)}
    w.dens = [(fr(0.12, 0, 0), 0.25, 1.6)]


def _obsidian(c):
    e, cid = _plates(c.P, 38, 60)
    g = fbm(c.P, 30, 2, 61)
    rgb = ramp(0.2 + cid * 0.75 + (g - 0.5) * 0.4, hexc("#0a080c"), hexc("#221c26"), hexc("#5a5160"))
    return rgb, 0.004 * cid


def _magma(c):
    a = fbm(c.P + 0.02 * fbm(c.P, 20, 2, 71)[:, None], 26, 3, 70)
    rgb = ramp(0.45 + (a - 0.5) * 2.4, hexc("#5a0d02"), hexc("#e8400a"), hexc("#ffc24a"))
    return rgb, 0.004 * a, np.full(len(a), 0.85, F)


MONSTERS = {
    "malformed-werewolf": lambda: S.build("malformed-werewolf", "digitigrade", MF.HEIGHT, ["Vicious Pursuit", "Terrifying Howl", "Lick Wounds", "Leap"], malformed, MFA.animate,
                                          prep=MF.reshape_rig, glow=MF.EYE, h=0.007, shadow_widths=MF.SHADOW_W),
    "barghest": lambda: S.build("barghest", "quadruped", BG.HEIGHT, ["Death Gaze", "Stalk", "Shadow Trap"], barghest, HA.animate, prep=BG.add_wisp_bones, glow=BG.EYE, h=0.0075,
                                shadow_widths=BG.SHADOW_W),
    "hellhounds": lambda: S.build("hellhounds", "quadruped", 1.05, ["Demonic Fire", "Harrow", "Pin"], hellhound,
                                  lambda rig: MA.hound(rig, M1.HOUND_SHOTS, M1.HOUND_HITS, M1.HOUND_LENGTHS), glow=(1.0, 0.35, 0.05), h=0.0068),
}
