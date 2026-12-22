"""Midnight Shift: the roster's two-legged dead and disguised, sculpted (see sculpt_kit.py, sculpt_monsters.py): the
Jiangshi, Kuchisake-onna, the Pishtaco, the Nachzehrer, the Aswang and the Ghul. Their looks follow the figures they
replace (src/render/monsterModels.js)."""

import math

import numpy as np

import make_monster_anims as MA
import make_test_anims as T
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p, _sym
from sculpt_folk import crown, held
from sculpt_ghosts import hair_cap, sleeve
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3  # noqa: F401
from sculpt_parts import SIDES, Frame
from sculpt_small import belt, blade
from sculpt_spirits import hollow_eyes, mane
from sculpt_things import _membrane, gbox, lathe

TAU = 2 * math.pi


def cloth_skirt(w, k, rows, n, mat, seed=1, rag=(0, 0.05), amt=0.7, z0=1.0, z1=0.2, lo=0, hi=360, flute=0.03, th=0.009, yc=0.0, x0=0.03):
    """A skirt or coat tail on the legs; rows in units of k."""
    rng = np.random.default_rng(seed)
    g0 = rng.uniform(rag[0], rag[1], n)
    return A.skirt(w.g, [tuple(a * k for a in r) for r in rows], n, A.hang(z0 * k, z1 * k, amt, x0=x0), mat, rag=lambda j: float(g0[j]),
                   wave=lambda i, j: 1 + flute * min(i, 2) * 0.7 * (1 if j % 2 else -1), th=th, lo=lo, hi=hi, yc=yc)


def patch_on(w, part, pts, mat, wt=None, th=0.006, n=(0, -1, 0)):
    """A sheet of points (rows) dropped onto a part's surface; each point (x, z, out), projected along -n."""
    n = v3(n)
    rows = [[w.surface(part, v3((x, 0, z)) + n * 0.4, n=tuple(n), out=o)[0] for x, z, o in r] for r in pts]
    S.sheet(w.g, rows, wt or w.pin(part), mat, th=th, normal=lambda i, j: n)
    return rows


def person(w, k, mat, skin="skin", r=(0.05, 0.036, 0.028), gaunt=0.3, muscle=0.0, width=0.95, hand=1.0, foremat=None, legr=(0.075, 0.05, 0.036), legmat=None, boot=0.6, bootmat="boot", knob=0.4, belly=0.0, share=1.0, hipmat=None, **hk):
    b = w.part("body", k=0.04, tau=0.022, share=share)
    A.trunk(b, k, mat, gaunt=gaunt, muscle=muscle, width=width, belly=belly, hipmat=hipmat)
    hk = dict(dict(curl=(14, 24, 22), spread=12, finger=1.2, fat=0.85, claw=0.02, claw_col=("#6e6650", "#3a3428"), claw_r=0.0062), **hk)
    for s, x in SIDES:
        A.arm(b, w, s, k, r, mat, muscle=muscle, knob=knob, foremat=foremat)
        A.hand(b, w, s, hand, skin, **{q: (v[s] if isinstance(v, dict) else v) for q, v in hk.items()})
        A.leg(b, w, s, k, legr, legmat or mat, muscle=0.2, knob=knob)
        A.foot(b, w, s, k, bootmat, boot=boot, up=0.003)
    return b


def ring_on(w, part, z, r, out, n=17, yc=0.0, reach=0.08):
    return [w.surface(part, (math.sin(t) * r, -math.cos(t) * r + yc, z), n=(math.sin(t), -math.cos(t), 0), out=out, reach=reach)[0] for t in np.linspace(0, TAU, n)]


# ============================================================================================
# The Jiangshi: a stiff corpse in an official's court robes; the talisman on its brow has torn
# ============================================================================================

JIA_ARMS = {"upperarm_L": ("a", (0.05, -1, 0.02)), "forearm_L": ("a", (-0.04, -1, 0.0)), "hand_L": ("r", (14, 0, 0)), "upperarm_R": ("a", (-0.05, -1, 0.02)), "forearm_R": ("a", (0.04, -1, 0.0)), "hand_R": ("r", (14, 0, 0))}
JIA_BASE = {"spine": ("r", (-2, 0, 0)), "head": ("r", (-6, 0, 0)), "thigh_L": ("r", (0, 4, 0)), "thigh_R": ("r", (0, -4, 0))}


def jiangshi(w):
    k = 1.8 / 1.8
    b = person(w, k, "robe", gaunt=0.0, width=1.0, hand=1.16, r=(0.06, 0.05, 0.045), legmat="under", bootmat="boot", curl=(6, 10, 10), spread=9, finger=1.35, fat=0.72, claw=0.12, claw_col=("#4a4436", "#17140f"), claw_r=0.0066, claw_bend=0.25)
    for s, x in SIDES:
        sleeve(w, s, ((0.0, 0.082), (0.5, 0.08), (1.0, 0.088), (1.5, 0.102), (1.74, 0.11)), "robe", n=14, th=0.009)
        sleeve(w, s, ((1.62, 0.1), (1.78, 0.112), (1.98, 0.128)), "cuff", n=14, th=0.01)                       # horse-hoof cuffs
        b.ell(w.H(f"upperarm_{s}") + v3((x * 0.01, 0, 0.012)), (0.07, 0.072, 0.055), bone=(f"shoulder_{s}", f"upperarm_{s}"), mat="robe", k=0.02)
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.016, 1.62 * k), 0.038, "skin", k=k, cords=1.3)
    fr = Frame((0, -0.018, 1.695 * k), (0, -1, -0.03), 1.08)
    hd = w.part("head", k=0.02, share=0.7, res=0.0042, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.05, brow=1.05, nose=0.8, chin=1.0, jaw_open=16, wide=1.0, socket=1.6, cheek=1.3, ears="human", tooth=("#8c8058", "#dcd2a8"), teeth="fangs", eye=0.0082, long=1.06, brow_tilt=0.7, tooth_len=1.2)
    # the robe, stiff to the ankles, split at the sides, the wave border at its hem
    cloth_skirt(w, k, [(1.06, 0.145, 0.105, 0.11), (0.9, 0.172, 0.135, 0.14), (0.62, 0.198, 0.16, 0.17), (0.38, 0.218, 0.175, 0.19), (0.12, 0.236, 0.19, 0.21)], 26, "robe", seed=3, rag=(0, 0.035), amt=0.55, z1=0.1, flute=0.012, th=0.01)
    # surcoat to the knee, over it, open down the front
    cloth_skirt(w, k, [(1.09, 0.152, 0.112, 0.117), (0.92, 0.188, 0.15, 0.156), (0.66, 0.222, 0.184, 0.196), (0.47, 0.24, 0.2, 0.216)], 24, "coat", seed=5, rag=(0, 0.05), amt=0.5, lo=7, hi=353, flute=0.018, th=0.01)
    rows = []
    for i, (z, a, f, bk) in enumerate(((1.475, 0.075, 0.065, 0.075), (1.44, 0.15, 0.092, 0.105), (1.36, 0.19, 0.118, 0.13), (1.22, 0.182, 0.125, 0.13), (1.07, 0.162, 0.118, 0.123))):
        rows.append([(math.sin(t) * a, -math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.004, z) for t in np.linspace(0, TAU, 25)[:-1]])
    S.sheet(w.g, rows, w.pin("body"), "coat", closed=True, th=0.009, normal=lambda i, j: (math.sin(TAU * j / 24), -math.cos(TAU * j / 24), 0.2))
    for y in (-1, 1):                                                                       # rank badges, front and back: a crane over waves
        f = -0.147 if y < 0 else 0.153
        S.sheet(w.g, [[(q * 0.088, f + 0.016 * abs(q) ** 2 * -y, z) for q in (-1, 0, 1)] for z in (1.345, 1.26, 1.175)], {"chest": 0.75, "spine": 0.25}, "badge", th=0.005, normal=lambda i, j, y=y: (0, y, 0))
    ring = [(math.sin(t) * 0.075, -math.cos(t) * 0.068 + 0.002, 1.492) for t in np.linspace(0, TAU, 15)]
    tube(w.g, ring, [0.017] * 15, "chest", mat="cuff", n=5, cap1=False)
    # court beads, 24 of them, and the pendants
    for i in range(24):
        t = TAU * (i + 0.5) / 24
        q = v3((math.sin(t) * 0.112, (-0.142 if math.cos(t) > -0.2 else 0.06) - 0.0, 1.36 - 0.15 * math.cos(t)))
        n = v3((0, -1, 0))
        if math.cos(t) < -0.55:
            q = v3((math.sin(t) * 0.112, 0.03 + 0.075 * math.cos(t), 1.36 - 0.15 * math.cos(t) - 0.02))
        lathe(w.g, q - n * 0.002, tuple(n), [(-0.009, 0.004), (0.0, 0.0125), (0.0105, 0.004)], 5, "chest", "bead" if i % 6 else "jade", cap=False)
    # the hat: a flared black brim, a cap of red fringe, gilt knob, peacock feather
    c0 = lambda r, t, z: fr(-0.012 + math.cos(t) * r, math.sin(t) * r * 0.97, z)  # noqa: E731
    S.sheet(w.g, [[c0(r, TAU * j / 22, z) for j in range(22)] for r, z in ((0.102, 0.05), (0.128, 0.062), (0.158, 0.098), (0.164, 0.112))], "head", "hat", closed=True, th=0.009, normal=lambda i, j: (math.sin(TAU * j / 22) * 0.6, -math.cos(TAU * j / 22) * 0.6, -0.6))
    S.sheet(w.g, [[c0(r * (1 + 0.05 * (j % 2) * (i > 1)), TAU * j / 24, z) for j in range(24)] for i, (r, z) in enumerate(((0.016, 0.168), (0.07, 0.15), (0.11, 0.118), (0.134, 0.076)))], "head", "fringe", closed=True, th=0.007, normal=lambda i, j: (math.sin(TAU * j / 24) * 0.5, -math.cos(TAU * j / 24) * 0.5, 1))
    lathe(w.g, fr(-0.012, 0, 0.16), tuple(fr.u), [(0, 0.013), (0.012, 0.018), (0.024, 0.009), (0.036, 0.0175), (0.05, 0.0165), (0.062, 0.003)], 7, "head", "gold")
    q = fr(-0.05, 0, 0.162)
    S.sheet(w.g, [[q + fr.x * a * wd - fr.f * d + fr.u * u for a in (-1, 0, 1)] for d, u, wd in ((0, 0.0, 0.004), (0.07, -0.01, 0.007), (0.15, -0.05, 0.011), (0.22, -0.11, 0.02), (0.26, -0.16, 0.012))], "head", "feather", th=0.003, normal=lambda i, j: (0, 0.5, 1))
    # the queue down its back
    A.strands(w, [([fr(-0.1, 0, -0.02), fr(-0.125, 0, -0.1), v3((0.0, 0.14, 1.42)), v3((0.0, 0.158, 1.2)), v3((0.01, 0.165, 0.95)), v3((0.012, 0.172, 0.78))], 0.022)], lambda p: {"head": 1.0} if p[2] > 1.55 else {"chest": 0.6, "spine": 0.4} if p[2] > 1.1 else {"hips": 0.6, "spine": 0.4}, "hair", n=5, res=11, dens=1.2)
    # the talisman: yellow paper from the brim before its face, torn off short on one side
    rows = []
    for i, z in enumerate((0.09, 0.03, -0.035, -0.1, -0.15)):
        rows.append([fr(0.152 - 0.008 * i + 0.006 * math.sin(i * 1.5), 0.052 + q * 0.03 + 0.004 * i, z + (0.05 * (q > 0) + 0.018 * (q == 0)) * (i == 4)) for q in (-1, 0, 1)])
    S.sheet(w.g, rows, "head", "paper", th=0.0035, normal=lambda i, j: tuple(fr.f), dens=2.2)
    w.flow = {"robe": (0, 0, -1), "coat": (0, 0, -1), "fringe": (0, -0.2, -1)}
    silk = S.cloth("#24345e", "#0d1530", "#4a639c", seed=4, weave=520, fold=0.6, stain="#1c1a18", stain_amt=0.35)

    def robe(c):
        rgb, h = silk(c)
        z = c.P[:, 2]
        th_ = np.arctan2(c.P[:, 0], -c.P[:, 1])
        wv = 0.33 + 0.022 * np.sin(th_ * 13) + 0.0
        m = (z < wv) * 1.0
        band = np.abs(((wv - z) * 26 + 0.5 * np.sin(th_ * 26)) % 1.0 - 0.5)
        col = ramp(np.clip(band * 2, 0, 1), hexc("#8a6c24"), hexc("#2f6a72"), hexc("#d6c48a"))
        rgb = blend(rgb, col, m * 0.8)
        return blend(rgb, hexc("#a8862a"), sstep(0.012, 0.006, np.abs(z - wv - 0.012)) * 0.85), h + 0.002 * m

    def coat(c):
        rgb, h = S.cloth("#1b1d28", "#090a10", "#3a3e50", seed=6, weave=520, fold=0.6, stain="#3a2c1e", stain_amt=0.35)(c)
        q = c.P * 13
        d = np.stack([np.sin(q[:, 0] * TAU / 2) * 0 + (q[:, 0] + 0.5 * np.floor(q[:, 2])) % 1 - 0.5, q[:, 2] % 1 - 0.5], 1)
        rr = np.hypot(d[:, 0], d[:, 1])
        ring_ = sstep(0.05, 0.02, np.abs(rr - 0.3)) + sstep(0.09, 0.05, rr)
        return blend(rgb, hexc("#5a5a78"), np.clip(ring_, 0, 1) * 0.35), h

    def badge(c):
        x, z = c.P[:, 0], c.P[:, 2] - 1.26
        rgb = np.tile(hexc("#1f3560"), (len(x), 1))
        edge = sstep(0.076, 0.079, np.maximum(np.abs(x), np.abs(z)))
        wave_ = (z < -0.035 + 0.008 * np.sin(x * 160))
        rgb = blend(rgb, hexc("#3f8a86"), wave_ * (0.6 + 0.4 * (np.abs((z * 90 + np.sin(x * 160) * 0.5) % 1 - 0.5) > 0.25)))
        rgb = blend(rgb, hexc("#d2403a"), sstep(0.014, 0.011, np.hypot(x - 0.045, z - 0.045)))
        crane = np.minimum(np.hypot((x + 0.004) * 0.8, z * 1.5 - 0.0) - 0.02, np.abs(z - 0.012 - np.abs(x) * 0.55) * 1.4 + np.maximum(np.abs(x) - 0.055, 0) * 3 - 0.006)
        rgb = blend(rgb, hexc("#ece4cc"), sstep(0.004, 0.0, crane))
        n1 = fbm(c.P, 60, 2, 3)
        return blend(rgb, hexc("#b8923a"), edge * 0.95) * (0.7 + 0.5 * n1)[:, None], 0.002 * n1
    w.mats = {"skin": S.skin("#8f9e84", "#3f4a3a", "#bdc8ac", vein="#46553f", vein_amt=0.7, wrinkle=1.0, seed=1, scale=0.8, blush="#6f7e74"), "lip": S.skin("#4c4640", "#221e1b", "#6e665c", seed=2), "gum": S.skin("#3a1614", "#160707", "#5e2c28", seed=3), "robe": robe, "coat": coat, "badge": badge,
              "under": S.cloth("#2a2a30", "#101014", "#4a4a52", seed=7), "boot": S.cloth("#17161a", "#070709", "#36343c", seed=8, weave=400), "boot_sole": S.cloth("#cfc8b6", "#7a7362", "#ece6d6", seed=9), "cuff": S.cloth("#7e6a34", "#3a2e12", "#c2a860", seed=10, weave=520, fold=0.5),
              "bead": S.plain("#7a2018", 0.3), "jade": S.plain("#4f9a72", 0.2), "hat": S.cloth("#121216", "#050506", "#2c2c34", seed=11, weave=300), "fringe": S.hair("#a3201c", "#4c0a0a", "#d2493c", seed=12, freq=170), "gold": S.metal("#a8862a", "#4c3a10", "#e6cc78", seed=13),
              "feather": S.hair("#2c6a58", "#102a2c", "#6ab08a", seed=14), "hair": S.hair("#141214", "#050505", "#3a363a", seed=15, freq=120), "paper": S.cloth("#d8b832", "#8e7012", "#f2dc72", seed=16, weave=200, fold=0.2, stain="#6e4a18", stain_amt=0.4)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#1c1a22", r=0.033, amt=0.85)
        x, z = (Q[:, 0] - 0.055), Q[:, 2] - fr.O[2]                                         # the spell, in vermilion
        g_ = np.minimum.reduce([np.abs(x) + np.maximum(np.abs(z + 0.02) - 0.085, 0)] + [np.abs(z - z0 - 0.25 * x) + np.maximum(np.abs(x) - wd, 0) for z0, wd in ((0.06, 0.018), (0.035, 0.012), (0.005, 0.02), (-0.03, 0.014), (-0.06, 0.02))] + [np.abs(np.hypot(x, z + 0.075) - 0.013)])
        rgb = blend(rgb, hexc("#a01410"), (mat == "paper") * sstep(0.0042, 0.0022, g_) * 0.95)
        dust = sstep(0.62, 0.75, fbm(Q, 11, 3, 21)) * np.isin(mat.astype(str), ("robe", "coat", "hat"))
        return blend(rgb, hexc("#6e6454"), dust * 0.4), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 2.0), ((0, -0.15, 1.26), 0.12, 1.3)]


def _pose(*d, **kw):
    return _p(*d, **kw)


_OUT = X._arms((-0.05, -1, 0.02), (0.04, -1, 0.0), (0.05, -1, 0.02), (-0.04, -1, 0.0))
_LOW, _AIR = X.crouch(0.75), dict(thigh_L=(-8, 0, 0), thigh_R=(-8, 0, 0), shin_L=(16, 0, 0), shin_R=(16, 0, 0), foot_L=(30, 0, 0), foot_R=(30, 0, 0))
JIA_SHOTS = X.pack({
    "Hit": X.HIT,
    # It goes over like a plank, arms still out.
    "Death": (1.25, None, [(0.0, None), (0.3, _p(_OUT, hips=(-10, 0, 0), hips_loc=(0, 0.04, 0.0))), (0.75, _p(_OUT, hips=(-55, 0, 0), hips_loc=(0, 0.35, -0.42))), (0.95, _p(_OUT, hips=(-90, 0, 0), jaw=(14, 0, 0), hips_loc=(0, 0.5, -0.78))), (1.05, _p(_OUT, hips=(-86, 0, 0), jaw=(14, 0, 0), hips_loc=(0, 0.5, -0.75))), (1.25, _p(_OUT, hips=(-90, 0, 0), jaw=(14, 0, 0), hips_loc=(0, 0.5, -0.78)))]),
    "Attack_Close": X.g(0.7, 0.3, (0.16, _p(_OUT, hips=(-8, 0, 0), spine=(-6, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.06, 0.0))), ("H", _p(_OUT, hips=(14, 0, 0), spine=(8, 0, 0), head=(-10, 0, 0), jaw=(28, 0, 0), hips_loc=(0, -0.16, 0.0), thigh_L=(-14, 0, 0), thigh_R=(-14, 0, 0))), (0.45, _p(_OUT, hips=(10, 0, 0), jaw=(16, 0, 0), hips_loc=(0, -0.13, 0.0), thigh_L=(-10, 0, 0), thigh_R=(-10, 0, 0)))),
    "Hop": X.g(1.0, 0.62, (0.14, _p(_OUT, spine=(8, 0, 0), hips_loc=(0, 0.02, -0.1), **_LOW)), (0.28, _p(_OUT, hips_loc=(0, -0.08, 0.22), **_AIR)), (0.4, _p(_OUT, spine=(8, 0, 0), hips_loc=(0, -0.14, -0.1), **_LOW)), (0.52, _p(_OUT, hips_loc=(0, -0.2, 0.26), jaw=(20, 0, 0), **_AIR)), ("H", _p(_OUT, spine=(12, 0, 0), head=(-10, 0, 0), jaw=(32, 0, 0), hips_loc=(0, -0.28, -0.08), **_LOW))),
    # Drain Qi: the fingers turn up and it draws the breath out of them, head tipping back.
    "Drain_Qi": X.g(1.3, 0.55, (0.25, _p(_OUT, spine=(10, 0, 0), head=(-6, 0, 0), jaw=(34, 0, 0), hand_L=(-30, 0, 0), hand_R=(-30, 0, 0), hips_loc=(0, -0.08, 0))),
                    ("H", _p(X._arms((-0.12, -1, 0.12), (0.12, -0.95, 0.35), (0.12, -1, 0.12), (-0.12, -0.95, 0.35)), spine=(4, 0, 0), chest=(-4, 0, 0), head=(-16, 0, 0), jaw=(40, 0, 0), hand_L=(-50, 0, 0), hand_R=(-50, 0, 0), hips_loc=(0, -0.04, 0.02))),
                    (0.95, _p(X._arms((-0.2, -0.9, 0.05), (0.2, -0.8, 0.6), (0.2, -0.9, 0.05), (-0.2, -0.8, 0.6)), spine=(-8, 0, 0), chest=(-10, 0, 0), head=(-26, 0, 0), jaw=(30, 0, 0), hand_L=(-40, 0, 0), hand_R=(-40, 0, 0), hips_loc=(0, 0.03, 0.04)))),
    "Stiff-Armed_Lunge": X.g(0.95, 0.46, (0.2, _p(_OUT, hips=(-10, 0, 0), spine=(-4, 0, 0), hips_loc=(0, 0.08, -0.1), **_LOW)), ("H", _p(_OUT, hips=(34, 0, 0), spine=(6, 0, 0), head=(-34, 0, 0), jaw=(36, 0, 0), hips_loc=(0, -0.38, 0.1), thigh_L=(4, 0, 0), thigh_R=(4, 0, 0), foot_L=(24, 0, 0), foot_R=(24, 0, 0))), (0.66, _p(_OUT, hips=(16, 0, 0), head=(-16, 0, 0), jaw=(18, 0, 0), hips_loc=(0, -0.3, -0.08), **_LOW))),
}, Idle=3.2, Walk=0.62, Run=0.5)


def hop(rig, base, shots, hold, high=0.16):
    """MA.humanoid's clips, with the walk and run replaced by two-footed hops."""
    import make_beast_anims as MB
    from make_test_anims import base_pose

    def gait(h, lean):
        def fn(t, L):
            u = t / L
            a = math.sin(math.pi * min(1, max(0, (u - 0.25) / 0.6)))                          # in the air
            c = max(0.0, 1 - abs(((u - 0.12 + 0.5) % 1) - 0.5) / 0.16)                         # the landing, and the spring
            p = MA.merge(base_pose("biped"), base)
            p = MA.merge(p, _p({}, spine=(lean + 6 * c, 0, 0), jaw=(6 * c, 0, 0), thigh_L=(-26 * c - 8 * a, 0, 0), thigh_R=(-26 * c - 8 * a, 0, 0), shin_L=(46 * c + 14 * a, 0, 0), shin_R=(46 * c + 14 * a, 0, 0), foot_L=(-20 * c + 26 * a, 0, 0), foot_R=(-20 * c + 26 * a, 0, 0), hips_loc=(0, 0, h * a - 0.06 * c)))
            p.update(hold)
            return p
        return fn
    orig = T._gait
    one, hits, ln = shots

    def idle(t, L):
        p = MA.merge(MA.merge(T.idle(t, L, "biped"), base), _p({}, hips=(1.6 * math.sin(TAU * t / L), 0, 0), jaw=(3 + 3 * math.sin(TAU * 2 * t / L), 0, 0)))
        p.update(hold)
        return p

    def base_fn():
        p = MA.merge(base_pose("biped"), base)
        p.update(hold)
        return p
    del orig
    R, _ = MB.key_clips(rig, ln, {"Idle": idle, "Walk": gait(high, 0), "Run": gait(high * 1.5, 4)}, one, hits, base_fn, drop=("Attack_Ranged",))
    MA._finish(rig, R, stride=(0.8, 1.35))


# ============================================================================================
# Kuchisake-onna: a pale trench coat, shears, a mask; and under the mask, her mouth
# ============================================================================================

KUC_BASE = {"head": ("r", (4, 12, 0)), "upperarm_L": ("a", (0.25, 0.0, -1)), "forearm_L": ("a", (0.05, -0.2, -1))}
KUC_HOLD = {"upperarm_R": ("a", (-0.28, 0.0, -1)), "forearm_R": ("a", (-0.1, -0.55, -0.85)), "hand_R": ("r", (0, 0, 0))}


def kuchisake(w):
    k = 1.7 / 1.8
    b = person(w, k, "coat", r=(0.054, 0.042, 0.036), gaunt=0.0, width=0.9, hand=1.0, legmat="stocking", legr=(0.07, 0.046, 0.032), bootmat="shoe", boot=0.35, knob=0, curl={"L": (12, 20, 18), "R": (62, 74, 44)}, spread=8, finger=1.2, fat=0.72, claw=0.016, claw_col=("#8a2630", "#c24a52"), claw_r=0.0055)
    for s, x in SIDES:
        b.ell((x * 0.055 * k, -0.085 * k, 1.315 * k), (0.052, 0.045, 0.052), axis=(x * 0.2, -1, -0.1), bone="chest", mat="coat", k=0.025)
        sleeve(w, s, ((0.0, 0.07), (0.6, 0.06), (1.2, 0.056), (1.9, 0.056)), "coat", n=10, th=0.007)
        sleeve(w, s, ((1.66, 0.06), (1.72, 0.063), (1.8, 0.06)), "coat", n=10, th=0.009)                        # cuff strap
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.018, 1.62 * k), 0.031, "skin", k=k, cords=0.6)
    fr = Frame((0, -0.02, 1.7 * k), (0, -1, -0.02), 1.02)
    hd = w.part("head", k=0.02, share=0.85, res=0.004, tau=0.012)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.35, brow=0.6, nose=0.65, chin=0.8, jaw_open=13, wide=0.92, socket=1.05, cheek=0.95, ears=None, tooth=("#b9ae92", "#f0e8d2"), teeth="human", eye=0.0085, long=1.04, brow_tilt=0.5, mouth_w=1.7)
    for _, x in SIDES:                                                                       # cut from ear to ear
        for i in range(5):
            t0, t1 = i / 5, (i + 1) / 5
            q = lambda t: (0.086 - 0.052 * t * t, x * (0.018 + 0.052 * t), -0.074 + 0.046 * t)  # noqa: E731
            fr.cap(hd, q(t0), q(t1), 0.0075 - 0.0008 * i, 0.0065 - 0.0008 * i, bone=None, op="sub", k=0.004)
        for i in range(5):
            t = 0.25 + 0.16 * i
            p = fr(0.078 - 0.052 * t * t, x * (0.016 + 0.05 * t), -0.069 + 0.046 * t)
            spike(w.g, p, p - fr.u * 0.011, 0.0042, "head", ("#b9ae92", "#f0e8d2"), sides=4, flat=0.6, ref=tuple(fr.f))
    hair_cap(w, fr, vol=1.05)
    rng = np.random.default_rng(3)
    roots = []
    for p, o, a in crown(fr, None, 40, 9, lo=36, hi=324, z=(0.02, 0.11)):
        L = rng.uniform(0.27, 0.33)
        f = math.cos(a) > 0
        sx = math.copysign(1, math.sin(a))
        roots.append(([p - o * 0.006, p + o * 0.016 - v3((0, 0, 0.03)), p + v3((sx * 0.018 * f + o[0] * 0.03, 0.0 if f else 0.012, -L * 0.6)), p + v3((o[0] * 0.02 + sx * 0.012 * f, -0.008 if f else 0.02, -L))], 0.021))
    A.strands(w, roots, lambda p: {"head": 1.0} if p[2] > 1.55 * k else {"head": 0.55, "chest": 0.45}, "hair", n=3, res=5)
    for i in range(9):                                                                       # a blunt fringe
        x = (i - 4) * 0.0145
        tube(w.g, [fr(0.045, x * 0.9, 0.118), fr(0.088 - 0.04 * (x / 0.06) ** 2, x * 1.05, 0.075), fr(0.1 - 0.05 * (x / 0.06) ** 2, x * 1.08, 0.036)], [0.0125, 0.0125, 0.008], "head", mat="hair", n=3, tip=False)
    # the mask, held by one ear-loop now (its own bone)
    rows = []
    for i, z in enumerate((-0.022, -0.05, -0.08, -0.112)):
        rows.append([fr(0.108 - 0.075 * q * q + 0.012 * (1 - q * q) * (i in (1, 2)), q * 0.071, z + 0.008 * q * q) for q in np.linspace(-1, 1, 7)])
    S.sheet(w.g, rows, "mask", "gauze", th=0.0055, normal=lambda i, j: tuple(fr.f + fr.x * (j - 3) * 0.2), dens=1.6)
    for x in (1, -1):
        tube(w.g, [fr(0.034, x * 0.07, -0.022), fr(-0.005, x * 0.083, -0.012), fr(0.0, x * 0.083, -0.07), fr(0.034, x * 0.07, -0.1)], [0.0026] * 4, "mask" if x < 0 else "head", mat="gauze", n=3)
    # the coat: double-breasted, belted, its collar up, long and stained
    cloth_skirt(w, k, [(1.06, 0.135, 0.103, 0.1), (0.92, 0.17, 0.138, 0.14), (0.7, 0.2, 0.162, 0.17), (0.5, 0.222, 0.178, 0.19), (0.3, 0.24, 0.19, 0.206)], 26, "coat", seed=3, rag=(0, 0.012), amt=0.62, z1=0.25, lo=5, hi=365 - 12, flute=0.02, th=0.01)
    rg = belt(w, "body", 1.06 * k, 0.16, "belt", th=0.0175, n=17, reach=0.06)
    gbox(w.g, rg[0] + v3((0.012, -0.012, 0)), (0.026, 0.007, 0.024), np.eye(3), "hips", "horn")
    tube(w.g, [rg[0] + v3((-0.02, -0.012, 0)), rg[0] + v3((-0.05, -0.03, -0.08)), rg[0] + v3((-0.06, -0.035, -0.19))], [0.015, 0.018, 0.018], A.hang(1.0 * k, 0.4 * k, 0.4), mat="belt", n=4, flat=0.3, ref=(0, 1, 0))
    rows = []
    for i, (z, q, y) in enumerate(((1.455, 0.068, 0.0), (1.51, 0.08, 0.004), (1.565, 0.1, 0.012))):
        rows.append([(math.sin(t) * q * k, (-math.cos(t) * q + y) * k, (z - 0.055 * max(0, math.cos(t)) * i / 2) * k) for t in np.linspace(math.radians(26), math.radians(334), 15)])
    S.sheet(w.g, rows, "chest", "coat", th=0.009, normal=lambda i, j: (math.sin(math.radians(26 + 22 * j)), -math.cos(math.radians(26 + 22 * j)), 0))
    for x in (1, -1):
        patch_on(w, "body", [[(x * a * k, z * k, 0.012 + 0.006 * (a > 0.05)) for a in (a0, (a0 + a1) / 2, a1)] for z, a0, a1 in ((1.465, 0.035, 0.07), (1.4, 0.025, 0.112), (1.33, 0.014, 0.085), (1.24, 0.004, 0.022))], "coat")
        for z in (1.2, 1.13, 0.98, 0.88):
            q, n = w.surface("body", (x * 0.052 * k, -0.4, z * k), n=(0, -1, 0), out=0.004) if z > 1.0 else (v3((x * 0.05 * k, -(0.128 if z > 0.95 else 0.147) * k, z * k)), v3((0, -1, 0)))
            S.dome(w.g, q, n, (0, 0, 1), 0.0125, 0.0125, 0.006, "spine" if z > 1.05 else "hips", glow=False, rim=6, mat="horn")
        sh = w.H("shoulder_L" if x > 0 else "shoulder_R")
        q, n = w.surface("body", (x * 0.13 * k, 0.0, 1.6 * k), n=(0, 0, 1), out=0.004)
        gbox(w.g, q, (0.032, 0.016, 0.004), np.array([[1, 0, 0.0], [0, 1, 0], [-0.35 * x, 0, 1]], F), "chest", "belt")
        del sh
    # the shears: long, tailor's, one blade on its own bone
    gr, R = held(w, "R", KUC_BASE, KUC_HOLD, 1.0)
    pv = gr + v3((0, -0.055, -0.1))
    d0 = unit((0.0, -0.32, -1))
    sd = unit(np.cross(d0, (1, 0, 0)))
    for sgn, bone in ((1, "hand_R"), (-1, "shear")):
        a = math.radians(9) * sgn
        dv = unit(d0 * math.cos(a) + sd * math.sin(a))
        ov = unit(sd * math.cos(a) - d0 * math.sin(a)) * sgn
        off = v3((0.0045 * sgn, 0, 0))
        rows = []
        for t, hw in ((-0.02, 0.013), (0.02, 0.017), (0.1, 0.016), (0.2, 0.0125), (0.29, 0.008), (0.35, 0.0015)):
            c0 = pv + dv * t + off
            rows.append([R(c0 + ov * hw), R(c0 + v3((0.0028, 0, 0))), R(c0 - ov * hw * 0.45), R(c0 - v3((0.0028, 0, 0)))])
        blade(w, rows, bone, "steel")
        h0 = pv - dv * 0.018 + off
        ce = pv - dv * 0.118 - ov * 0.028 + off
        tube(w.g, [R(h0), R(lerp(h0, ce, 0.55) - ov * 0.004)], [0.0095, 0.0085], bone, mat="black", n=5)
        tube(w.g, [R(ce + (dv * math.cos(t) * 0.043 + ov * math.sin(t) * 0.027)) for t in np.linspace(0, TAU, 11)], [0.0082] * 11, bone, mat="black", n=4, cap1=False)
    S.dome(w.g, R(pv + v3((-0.008, 0, 0))), R(pv + v3((-1, 0, 0))) - R(pv), R(pv + d0) - R(pv), 0.009, 0.009, 0.004, "hand_R", glow=False, rim=6, mat="steel")
    w.flow = {"coat": (0, 0, -1), "hair": (0, 0.05, -1)}
    w.mats = {"skin": S.skin("#ddd0c4", "#93827c", "#f4ebe0", vein="#8a7284", vein_amt=0.35, wrinkle=0.25, seed=1, scale=0.8, blush="#cfa49c"), "lip": S.skin("#9a2c30", "#4c0f14", "#c25a58", seed=2), "gum": S.skin("#6a1518", "#2a0608", "#9a3230", seed=3),
              "coat": S.cloth("#b9a988", "#6e6048", "#dccfb0", seed=4, weave=380, fold=0.65, stain="#6e573e", stain_amt=0.2), "belt": S.cloth("#a29272", "#5a4d36", "#c6b896", seed=5, weave=380), "horn": S.plain("#3a2a1c", 0.4, 60, 3), "stocking": S.cloth("#2c2628", "#141012", "#463e42", seed=6),
              "shoe": S.leather("#3c1a1c", "#180809", "#6a3234", seed=7, scale=0.4), "shoe_sole": S.leather("#161213", "#080606", "#2c2628", seed=8), "hair": S.hair("#141013", "#050405", "#3c343c", seed=9, freq=170), "gauze": S.cloth("#e8e6de", "#a8a59a", "#fbfaf4", seed=10, weave=520, fold=0.35, stain="#9a2a24", stain_amt=0.0),
              "steel": S.metal("#aeb3ba", "#5a5e66", "#eef0f2", rust="#7a2c1e", rust_amt=0.35, seed=11), "black": S.metal("#26262a", "#0e0e11", "#5a5a60", rust="#6a3c24", rust_amt=0.4, seed=12)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#5a3034", r=0.024, amt=0.6)
        cut = [fr(0.086 - 0.052 * t * t, x * (0.018 + 0.052 * t), -0.074 + 0.046 * t) for x in (1, -1) for t in (0.15, 0.4, 0.65, 0.9)]
        rgb = S.blood(rgb, Q, cut, 0.014, seed=2, amt=0.95, run=3, fresh="#7c1512")
        g_ = (mat == "gauze")
        q = np.abs(np.hypot((Q[:, 0]) * 0.6, Q[:, 2] - fr(0, 0, -0.045)[2] + 0.9 * Q[:, 0] ** 2 * -4) - 0.026)
        rgb = blend(rgb, hexc("#a02a24"), g_ * sstep(0.014, 0.002, q) * sstep(0.35, 0.6, fbm(Q, 40, 3, 5)) * 0.85)          # it has soaked through: a smile
        rgb = S.blood(rgb, Q, [(-0.12, -0.18, 0.62), (-0.08, -0.17, 0.5), (0.05, -0.16, 1.12), (-0.15, -0.12, 0.42)], 0.06, seed=4, amt=0.75, run=2.5)
        rgb = S.blood(rgb, Q, [R(pv + d0 * t) for t in (0.12, 0.2, 0.28, 0.34)], 0.03, seed=6, amt=0.8)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.03, 0, -0.03), 0.16, 2.3)]


def kuc_bones(rig):
    k = 1.7 / 1.8
    import monster_kit as MK
    from make_monsters import full_pose
    from mathutils import Vector
    M, back = MK.posed_frame(rig, full_pose(KUC_BASE, KUC_HOLD), "hand_R")
    g = M @ Vector((0, rig.data.bones["hand_R"].length * 0.55, 0))
    a = back(g + Vector((0, -0.055, -0.1)))
    return [("mask", (0.076, -0.03, 1.7 * k - 0.05), (0.076, -0.03, 1.7 * k + 0.02), "head"), ("shear", a, back(g + Vector((0, -0.135, -0.35))), "hand_R")]


_OPEN = dict(shear=(-34, 0, 0))
_OFF = dict(mask=(0, 0, 112))
KUC_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH,
    "Attack_Close": X.g(0.7, 0.3, (0.17, _p({"upperarm_R": ("a", (-0.5, 0.35, 0.7)), "forearm_R": ("a", (-0.2, -0.3, 1))}, chest=(-4, 0, -22), spine=(-4, 0, -6), hips_loc=(0, 0.04, 0), **_OPEN)), ("H", _p({"upperarm_R": ("a", (0.0, -1, 0.0)), "forearm_R": ("a", (0.2, -1, -0.2))}, chest=(12, 0, 22), spine=(12, 0, 8), hips_loc=(0, -0.14, -0.05), jaw=(20, 0, 0), **X.step())), (0.46, _p({"upperarm_R": ("a", (0.3, -0.8, -0.5)), "forearm_R": ("a", (0.6, -0.6, -0.5))}, chest=(12, 0, 28), spine=(12, 0, 10), hips_loc=(0, -0.13, -0.06), **X.step()))),
    # Am I Pretty? A step closer, head on one side; she unhooks the mask, and smiles.
    "Am_I_Pretty?": X.g(1.7, 1.12,
                        (0.35, _p({"upperarm_L": ("a", (0.3, -0.75, -0.45)), "forearm_L": ("a", (-0.42, -0.5, 0.95)), "hand_L": ("r", (10, 0, 0))}, head=(4, -10, -4), hips_loc=(0, -0.05, 0))),
                        (0.6, _p({"upperarm_L": ("a", (0.4, -0.75, -0.4)), "forearm_L": ("a", (-0.2, -0.45, 0.95))}, head=(2, -22, 0), hips_loc=(0, -0.06, 0), mask=(0, 0, 60))),
                        (0.82, _p({"upperarm_L": ("a", (0.55, -0.6, -0.5)), "forearm_L": ("a", (0.3, -0.6, 0.6))}, head=(-2, 16, 0), jaw=(18, 0, 0), hips_loc=(0, -0.08, 0), **_OFF, **_OPEN)),
                        ("H", _p({"upperarm_L": ("a", (0.6, -0.5, -0.5)), "forearm_L": ("a", (0.2, -0.9, 0.1)), "upperarm_R": ("a", (-0.1, -1, 0.0)), "forearm_R": ("a", (0.1, -0.95, 0.25))}, spine=(18, 0, 6), chest=(10, 0, 14), head=(-16, 10, -8), jaw=(34, 0, 0), hips_loc=(0, -0.2, -0.05), **X.step(), **_OFF)),
                        (1.35, _p({"upperarm_L": ("a", (0.35, -0.75, -0.4)), "forearm_L": ("a", (-0.35, -0.5, 0.95))}, spine=(8, 0, 2), head=(0, 8, 0), jaw=(10, 0, 0), hips_loc=(0, -0.08, -0.02), mask=(0, 0, 40)))),
    # Scissors: snip, snip, and shut.
    "Scissors": X.g(1.1, 0.66,
                    (0.18, _p({"upperarm_R": ("a", (-0.3, -0.8, 0.1)), "forearm_R": ("a", (0.0, -0.8, 0.6))}, chest=(0, 0, -10), head=(2, -8, 0), hips_loc=(0, 0.0, 0), **_OPEN)),
                    (0.3, _p({"upperarm_R": ("a", (-0.3, -0.85, 0.15)), "forearm_R": ("a", (0.0, -0.85, 0.6))}, chest=(0, 0, -10), head=(2, -8, 0))),
                    (0.44, _p({"upperarm_R": ("a", (-0.35, -0.3, 0.5)), "forearm_R": ("a", (0.0, -0.6, 0.9))}, chest=(-6, 0, -20), spine=(-4, 0, -6), hips_loc=(0, 0.06, 0), **_OPEN, **_OFF)),
                    ("H", _p({"upperarm_R": ("a", (0.05, -1, 0.12)), "forearm_R": ("a", (0.1, -1, 0.2)), "upperarm_L": ("a", (0.6, 0.4, -0.7))}, chest=(14, 0, 24), spine=(18, 0, 8), head=(-14, 0, -10), jaw=(34, 0, 0), hips_loc=(0, -0.26, -0.08), **X.step(1.3), **_OFF)),
                    (0.84, _p({"upperarm_R": ("a", (0.1, -1, 0.0)), "forearm_R": ("a", (0.25, -1, 0.05))}, chest=(12, 0, 26), spine=(16, 0, 8), hips_loc=(0, -0.24, -0.08), jaw=(16, 0, 0), **X.step(1.2), mask=(0, 0, 60)))),
    # Right Behind You: gone; and then upright and very near, the shears already coming down.
    "Right_Behind_You": X.g(1.15, 0.72,
                            (0.2, _p(X._arms((-0.15, 0.1, -1), (-0.05, 0, -1), (0.15, 0.1, -1), (0.05, 0, -1)), head=(16, 0, 0), spine=(6, 0, 0), hips_loc=(0, 0.1, -0.04))),
                            (0.46, _p({"upperarm_R": ("a", (-0.35, 0.2, 0.95)), "forearm_R": ("a", (0.1, -0.35, 1))}, head=(-4, 26, 0), chest=(-8, 0, -8), jaw=(16, 0, 0), hips_loc=(0, -0.12, 0.05), foot_L=(14, 0, 0), foot_R=(14, 0, 0), **_OPEN, **_OFF)),
                            ("H", _p({"upperarm_R": ("a", (0.0, -1, -0.25)), "forearm_R": ("a", (0.15, -0.8, -0.65)), "upperarm_L": ("a", (0.3, -0.9, -0.1)), "forearm_L": ("a", (-0.3, -0.9, 0.2))}, spine=(24, 0, 8), chest=(16, 0, 12), head=(-16, 8, 0), jaw=(36, 0, 0), hips_loc=(0, -0.24, -0.09), **X.step(), **_OFF)),
                            (0.9, _p({"upperarm_R": ("a", (0.05, -0.8, -0.6)), "forearm_R": ("a", (0.2, -0.6, -0.8))}, spine=(20, 0, 8), chest=(14, 0, 14), head=(-10, 0, 0), hips_loc=(0, -0.2, -0.08), **X.step(), mask=(0, 0, 60)))),
}, Idle=4.0, Walk=1.15, Run=0.6)


# ============================================================================================
# The Pishtaco: a gaunt butcher in a long coat and a broad hat, a cleaver, jars of fat at his belt
# ============================================================================================

PIS_BASE = {"spine": ("r", (6, 0, 0)), "chest": ("r", (4, 0, 0)), "head": ("r", (-14, 0, 0)), "upperarm_L": ("a", (0.35, 0.05, -1)), "forearm_L": ("a", (0.05, -0.5, -0.9))}
PIS_HOLD = {"upperarm_R": ("a", (-0.4, -0.15, -0.95)), "forearm_R": ("a", (-0.1, -0.95, 0.25)), "hand_R": ("r", (0, 0, 0))}


def pishtaco(w):
    k = 2.0 / 1.8
    b = person(w, k, "coat", r=(0.066, 0.048, 0.04), gaunt=0.15, width=0.96, hand=1.24, legmat="trouser", legr=(0.078, 0.056, 0.042), boot=0.75, curl={"L": (18, 28, 26), "R": (64, 80, 48)}, spread=10, finger=1.4, fat=0.78, claw=0.02)
    for s, x in SIDES:
        sleeve(w, s, ((0.0, 0.088), (0.6, 0.074), (1.2, 0.066), (1.86, 0.07)), "coat", n=11, th=0.009)
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.03, 1.62 * k), 0.036, "skin", k=k, cords=1.5)
    fr = Frame((0, -0.035, 1.7 * k), (0, -1, -0.06), 1.1)
    hd = w.part("head", k=0.02, share=0.75, res=0.0044, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.25, brow=1.35, nose=1.25, hook=0.9, chin=1.35, jaw_open=9, wide=0.88, socket=1.35, cheek=1.35, ears="human", tooth=("#8c7c4c", "#d6c892"), teeth="crooked", eye=0.0072, long=1.24, brow_tilt=0.8, mouth_w=1.15)
    rng = np.random.default_rng(4)
    mane(w, fr, k, 20, (0.14, 0.24), 0.013, seed=6, lo=72, hi=288, z=(-0.01, 0.05), out=0.03, res=4, wts=lambda p: "head" and {"head": 1.0}, wob=(0.004, 0.012))
    for i in range(9):                                                                       # a thin beard
        x = (i - 4) / 4
        p = fr(0.07 - 0.03 * abs(x), x * 0.042, -0.135 + 0.025 * abs(x))
        tube(w.g, [p + fr.u * 0.01, p + v3((x * 0.008, -0.016, -0.03)), p + v3((x * 0.004, -0.014, -0.085 - 0.03 * (1 - abs(x))))], [0.009, 0.0095, 0], "jaw", mat="hair", n=3, tip=True)
    # the hat
    rows = []
    for i, q in enumerate((0.098, 0.135, 0.17, 0.2)):
        rows.append([fr(-0.012 + math.cos(t) * q * 1.05, math.sin(t) * q, 0.078 - 0.1 * (q - 0.098) + 0.16 * (q - 0.03) * math.cos(t) + 0.045 * (q / 0.2) ** 2 * abs(math.sin(t))) for t in (TAU * j / 24 for j in range(24))])
    S.sheet(w.g, rows, "head", "felt", closed=True, th=0.011, normal=lambda i, j: (0, 0, 1))
    ht = w.part("crown", k=0.02, share=0.14, res=0.007)
    fr.ell(ht, (-0.012, 0, 0.09), (0.1, 0.11, 0.055), bone="head", mat="felt")
    fr.cap(ht, (-0.012, 0, 0.08), (-0.02, 0, 0.16), 0.1, 0.082, bone="head", mat="felt", k=0.02)
    fr.ell(ht, (0.02, 0, 0.255), (0.12, 0.028, 0.05), op="sub", bone=None, k=0.03)
    tube(w.g, [w.surface("crown", fr(-0.012 + math.cos(t) * 0.2, math.sin(t) * 0.2, 0.09), n=tuple(fr.dir(math.cos(t), math.sin(t), 0)), out=0.003, reach=0.12)[0] for t in np.linspace(0, TAU, 17)], [0.014] * 17, "head", mat="band", n=4, flat=0.4, cap1=False)
    # the coat, open over the apron; its collar and cape
    cloth_skirt(w, k, [(1.08, 0.152, 0.112, 0.112), (0.92, 0.185, 0.14, 0.15), (0.7, 0.22, 0.155, 0.19), (0.46, 0.25, 0.165, 0.225), (0.24, 0.272, 0.175, 0.255)], 26, "coat", seed=4, rag=(0, 0.06), amt=0.6, z1=0.2, lo=30, hi=330, flute=0.03, th=0.012)
    rows = []
    for i, (z, a, f, bk) in enumerate(((1.49, 0.075, 0.07, 0.08), (1.45, 0.17, 0.1, 0.12), (1.36, 0.235, 0.12, 0.155), (1.25, 0.25, 0.135, 0.175))):
        rows.append([(math.sin(t) * a * k, (-math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.008) * k, (z + 0.018 * (j % 2) * (i == 3)) * k) for j, t in enumerate(np.linspace(math.radians(28), math.radians(332), 21))])
    S.sheet(w.g, rows, w.pin("body"), "coat", th=0.01, normal=lambda i, j: (math.sin(math.radians(28 + 15.2 * j)), -math.cos(math.radians(28 + 15.2 * j)), 0.35))
    rows = []
    for i, (z, q, y) in enumerate(((1.455, 0.078, 0.0), (1.53, 0.092, 0.006), (1.6, 0.118, 0.018))):
        rows.append([(math.sin(t) * q * k, (-math.cos(t) * q + y) * k, (z - 0.07 * max(0, math.cos(t)) * i / 2) * k) for t in np.linspace(math.radians(34), math.radians(326), 13)])
    S.sheet(w.g, rows, "chest", "coat", th=0.01, normal=lambda i, j: (math.sin(math.radians(34 + 24.3 * j)), -math.cos(math.radians(34 + 24.3 * j)), 0))
    # the apron: bib and skirt, hide, black with old fat
    patch_on(w, "body", [[(q * hw * k, z * k, 0.012) for q in (-1, -0.5, 0, 0.5, 1)] for z, hw in ((1.38, 0.075), (1.28, 0.088), (1.17, 0.1), (1.07, 0.118))], "apron", th=0.008)
    hg = A.hang(1.0 * k, 0.3 * k, 0.6)
    S.sheet(w.g, [[(q * hw * k, (-y + 0.03 * q * q) * k + 0.008 * (-1) ** j * (i > 0), (z + (rng.uniform(0, 0.05) if i == 4 else 0)) * k) for j, q in enumerate(np.linspace(-1, 1, 9))] for i, (z, hw, y) in enumerate(((1.08, 0.118, 0.118), (0.92, 0.135, 0.148), (0.74, 0.15, 0.17), (0.55, 0.158, 0.182), (0.4, 0.162, 0.19)))], hg, "apron", th=0.009, normal=lambda i, j: (0, -1, 0))
    for x in (1, -1):
        q, _ = w.surface("body", (x * 0.07 * k, -0.4, 1.375 * k), n=(0, -1, 0), out=0.014)
        tube(w.g, [q, v3((x * 0.075 * k, -0.075 * k, 1.46 * k)), v3((x * 0.06 * k, 0.03, 1.5 * k))], [0.009] * 3, "chest", mat="strap", n=4, flat=0.5, ref=(0, 1, 0))
    rg = belt(w, "body", 1.06 * k, 0.2, "strap", th=0.0185, n=19, reach=0.09)
    # tools of the trade: knives in the belt, jars of fat, the powder pouch
    for i, (j, L, tl) in enumerate(((17, 0.2, 0.1), (16, 0.16, -0.12))):
        q = rg[j] + v3((-0.012, -0.024, 0.03))
        d = unit((tl, -0.05, -1))
        tube(w.g, [q + v3((0, 0, 0.085)), q], [0.0125, 0.011], "hips", mat="wood", n=5, cap0=True)
        blade(w, [[q + d * t + v3((hw, 0, 0)), q + d * t - v3((0, 0.0025, 0)), q + d * t - v3((hw * 0.7, 0, 0)), q + d * t + v3((0, 0.0025, 0))] for t, hw in ((0, 0.015), (L * 0.6, 0.017), (L * 0.88, 0.009), (L, 0.001))], "hips", "steel")
    for j, sz in ((2, 1.0), (3, 0.8)):
        q = rg[j] + unit(rg[j] * v3((1, 1, 0))) * 0.052 - v3((0, 0, 0.135 * sz))
        lathe(w.g, q, (0, 0, 1), [(0, 0.03 * sz), (0.008, 0.041 * sz), (0.075 * sz, 0.042 * sz), (0.09 * sz, 0.03 * sz)], 8, "hips", "fat", ref=(1, 0, 0))
        lathe(w.g, q + v3((0, 0, 0.088 * sz)), (0, 0, 1), [(0, 0.031 * sz), (0.012, 0.034 * sz), (0.022, 0.029 * sz)], 8, "hips", "strap", ref=(1, 0, 0))
        tube(w.g, [q + v3((0, 0, 0.1 * sz)), rg[j]], [0.005, 0.005], "hips", mat="strap", n=3)
    pc = w.part("pouch", k=0.012, share=0.09, res=0.006)
    q = rg[5] + v3((0.035, 0, -0.06))
    pc.ell(q, (0.038, 0.05, 0.052), bone="hips", mat="pouch")
    pc.cap(q + v3((-0.005, -0.02, 0.05)), q + v3((-0.005, 0.02, 0.05)), 0.016, bone="hips", mat="pouch", k=0.01)
    # the cleaver
    gr, R = held(w, "R", PIS_BASE, PIS_HOLD, 1.24)
    ax = unit((0.0, -0.22, 1))
    fw = unit(v3((0, -1, 0)) - ax * (v3((0, -1, 0)) @ ax))
    tube(w.g, [R(gr + ax * t) for t in (-0.085, -0.07, 0.0, 0.06, 0.085)], [0.0165, 0.019, 0.0155, 0.0165, 0.013], "hand_R", mat="wood", n=6, cap0=True)
    b0 = gr + ax * 0.082
    side = unit(np.cross(ax, fw))
    prof = [(0.0, -0.014, 0.02), (0.02, -0.02, 0.07), (0.05, -0.022, 0.118), (0.13, -0.022, 0.13), (0.2, -0.02, 0.134), (0.225, -0.012, 0.128)]
    blade(w, [[R(b0 + ax * t + fw * f1), R(b0 + ax * t + fw * (f0 + 0.012) + side * 0.0052), R(b0 + ax * t + fw * f0), R(b0 + ax * t + fw * (f0 + 0.012) - side * 0.0052)] for t, f0, f1 in prof], "hand_R", "steel")
    tp = [R(b0 + ax * 0.225 + fw * f + side * s_) for f, s_ in ((0.128, 0), (0.0, 0.0052), (-0.012, 0), (0.0, -0.0052))]
    A._facing(w.g, w.g.verts(tp, "hand_R", axis=tuple(R(fw) - R(v3((0, 0, 0))))), R(ax) - R(v3((0, 0, 0))), "steel")
    w.flow = {"coat": (0, 0, -1), "hair": (0, 0.05, -1)}
    w.mats = {"skin": S.skin("#c9bea8", "#6e604e", "#e8dfca", vein="#7a6a7a", vein_amt=0.5, wrinkle=1.2, seed=1, scale=0.8, blush="#a8786a"), "lip": S.skin("#7a5a50", "#38241f", "#9c7c6e", seed=2), "gum": S.skin("#4a1c1a", "#1e0a09", "#742f2a", seed=3), "hair": S.hair("#3a342e", "#151210", "#6e6458", seed=4),
              "coat": S.leather("#2f2822", "#120e0b", "#5a4c40", seed=5, scale=1.2), "trouser": S.cloth("#38322c", "#171411", "#5a5148", seed=6), "boot": S.leather("#231a14", "#0d0907", "#483a2e", seed=7), "boot_sole": S.leather("#120d0a", "#060403", "#2a221c", seed=8), "felt": S.cloth("#27211d", "#0d0a09", "#4a4038", seed=9, weave=300, fold=0.5), "band": S.leather("#4a3020", "#20140c", "#74543c", seed=10),
              "apron": S.leather("#b5a382", "#6a563c", "#d8caa8", seed=11, scale=1.4), "strap": S.leather("#4a3424", "#1e140d", "#74563e", seed=12, scale=0.5), "wood": S.wood("#5a3a22", "#26170d", "#8a6240", seed=13), "steel": S.metal("#9ea4aa", "#4a4f55", "#e0e4e8", rust="#6e3a24", rust_amt=0.45, seed=14),
              "fat": S.skin("#d8c67a", "#8e7434", "#f4eab4", vein="#a8403a", vein_amt=0.4, seed=15, scale=0.4), "pouch": S.leather("#6a5038", "#30221a", "#94745a", seed=16, scale=0.5)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#4a3a32", r=0.024, amt=0.6)
        ap = (mat == "apron")
        g_ = fbm(Q, 7, 4, 22)
        rgb = blend(rgb, hexc("#4a3420"), ap * sstep(0.45, 0.7, g_) * 0.7)
        rgb2 = S.blood(rgb, Q, [(0.03, -0.17, 1.2 * k), (-0.05, -0.18, 1.0 * k), (0.06, -0.2, 0.85 * k), (-0.02, -0.2, 0.7 * k), (0.09, -0.2, 0.6 * k)], 0.1, seed=3, amt=0.85, run=3)
        rgb = np.where(ap[:, None], rgb2, rgb)
        rgb = S.blood(rgb, Q, [R(b0 + ax * t + fw * 0.12) for t in (0.05, 0.11, 0.17, 0.21)], 0.045, seed=6, amt=0.9)
        rgb = S.blood(rgb, Q, [w.T("hand_R"), w.T("hand_L")], 0.09, seed=7, amt=0.5)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 2.0)]


_CHB = {"upperarm_R": ("a", (-0.45, 0.25, 0.9)), "forearm_R": ("a", (0.0, 0.1, 1))}
_CHH = {"upperarm_R": ("a", (0.0, -1, -0.1)), "forearm_R": ("a", (0.12, -0.95, -0.4))}
PIS_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH,
    "Attack_Close": X.g(0.75, 0.32, (0.18, _p(_CHB, chest=(-6, 0, -20), spine=(-6, 0, -6), hips_loc=(0, 0.05, 0))), ("H", _p(_CHH, chest=(14, 0, 18), spine=(16, 0, 6), hips_loc=(0, -0.14, -0.07), **X.step())), (0.5, _p(_CHH, chest=(16, 0, 22), spine=(16, 0, 8), hips_loc=(0, -0.14, -0.08), **X.step()))),
    # Cleaver: a long stride and a chop with the whole back in it.
    "Cleaver": X.g(1.05, 0.52, (0.3, _p(_CHB, {"upperarm_L": ("a", (0.5, -0.8, 0.0)), "forearm_L": ("a", (0.0, -1, 0.2))}, chest=(-12, 0, -26), spine=(-10, 0, -10), head=(4, 0, 18), hips_loc=(0, 0.08, 0.02))), ("H", _p(_CHH, {"upperarm_L": ("a", (0.6, 0.5, -0.6))}, chest=(22, 0, 22), spine=(26, 0, 8), head=(-18, 0, -8), jaw=(22, 0, 0), hips_loc=(0, -0.28, -0.14), **X.step(1.5))), (0.7, _p(_CHH, chest=(22, 0, 24), spine=(26, 0, 10), hips_loc=(0, -0.28, -0.15), **X.step(1.5)))),
    # Render: he takes hold with one hand and draws the edge down, slowly, like dressing meat.
    "Render": X.g(1.4, 0.58, (0.26, _p({"upperarm_L": ("a", (0.35, -0.95, 0.05)), "forearm_L": ("a", (-0.1, -1, 0.1))}, _CHB, spine=(6, 0, 10), hips_loc=(0, -0.06, -0.03))), ("H", _p({"upperarm_L": ("a", (0.3, -0.95, 0.0)), "forearm_L": ("a", (-0.2, -0.95, 0.1)), "upperarm_R": ("a", (0.0, -0.95, 0.15)), "forearm_R": ("a", (0.35, -0.9, 0.1))}, spine=(18, 0, 6), chest=(10, 0, 10), head=(-4, 0, 0), hips_loc=(0, -0.18, -0.08), **X.step())), (0.85, _p({"upperarm_L": ("a", (0.3, -0.9, 0.05)), "forearm_L": ("a", (-0.2, -0.95, 0.15)), "upperarm_R": ("a", (-0.2, -0.75, -0.6)), "forearm_R": ("a", (0.35, -0.85, -0.4))}, spine=(24, 0, 0), chest=(14, 0, 8), head=(6, 0, 0), jaw=(14, 0, 0), hips_loc=(0, -0.18, -0.12), **X.step())), (1.08, _p({"upperarm_L": ("a", (0.3, -0.85, 0.05)), "forearm_L": ("a", (-0.2, -0.9, 0.3)), "upperarm_R": ("a", (-0.35, -0.3, -0.9)), "forearm_R": ("a", (-0.1, -0.8, -0.6))}, spine=(14, 0, -6), chest=(8, 0, 0), head=(0, 0, 10), jaw=(20, 0, 0), hips_loc=(0, -0.12, -0.08), **X.step(0.7)))),
    # Sleeping Powder: a pinch from the pouch, up to his lips on an open palm, and he blows.
    "Sleeping_Powder": X.g(1.35, 0.8, (0.26, _p({"upperarm_L": ("a", (0.4, 0.15, -0.95)), "forearm_L": ("a", (0.05, -0.55, -0.8))}, spine=(8, 0, 14), chest=(4, 0, 12), head=(8, 0, 10))), (0.55, _p({"upperarm_L": ("a", (0.35, -0.8, -0.3)), "forearm_L": ("a", (-0.35, -0.55, 0.8)), "hand_L": ("r", (-60, 0, 0))}, spine=(-4, 0, 0), chest=(-10, 0, 0), head=(-6, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.03, 0))), ("H", _p({"upperarm_L": ("a", (0.3, -0.95, -0.1)), "forearm_L": ("a", (-0.2, -0.95, 0.4)), "hand_L": ("r", (-70, 0, 0))}, spine=(18, 0, 0), chest=(12, 0, 0), head=(-10, 0, 0), jaw=(20, 0, 0), hips_loc=(0, -0.14, -0.03), **X.step(0.8))), (1.02, _p({"upperarm_L": ("a", (0.6, -0.8, -0.1)), "forearm_L": ("a", (0.4, -0.9, 0.25)), "hand_L": ("r", (-50, 0, 0))}, spine=(16, 0, 6), chest=(12, 0, 14), head=(-8, 0, 6), jaw=(16, 0, 0), hips_loc=(0, -0.13, -0.03), **X.step(0.8)))),
}, Idle=3.6, Walk=1.15, Run=0.68)


# ============================================================================================
# The Nachzehrer: swollen and ruddy from the grave, chewing its own shroud
# ============================================================================================

NAC_BASE = {"spine": ("r", (14, 0, 0)), "chest": ("r", (10, 0, 0)), "neck": ("r", (-6, 0, 0)), "head": ("r", (-10, 0, 6)), "upperarm_R": ("a", (-0.45, -0.1, -0.95)), "forearm_R": ("a", (-0.1, -0.55, -0.8)), "thigh_L": ("r", (0, -5, 0)), "thigh_R": ("r", (0, 5, 0))}
NAC_HOLD = {"upperarm_L": ("a", (0.42, -0.9, -0.35)), "forearm_L": ("a", (-0.75, -0.2, 0.75)), "hand_L": ("r", (0, 0, 0))}


def nachzehrer(w):
    k = 1.8 / 1.8
    b = person(w, k, "skin", gaunt=0.0, muscle=0.25, width=1.22, belly=1.5, hand=1.14, r=(0.075, 0.058, 0.046), legr=(0.1, 0.066, 0.05), boot=0, bootmat="skin", knob=0.2, curl={"R": (20, 32, 28), "L": (62, 78, 46)}, spread=10, finger=1.05, fat=1.2, claw=0.03, claw_col=("#5a4a34", "#241a10"), claw_r=0.0085)
    b.ell((0, -0.055, 1.05), (0.2, 0.185, 0.19), bone=("spine", "hips"), mat="skin", k=0.06)
    for s, x in SIDES:
        b.ell((x * 0.085, -0.1, 1.31), (0.085, 0.05, 0.065), axis=(x * 0.2, -1, -0.4), bone="chest", mat="skin", k=0.03)
        b.ell((x * 0.11, 0.06, 1.42), (0.09, 0.07, 0.06), bone="chest", mat="skin", k=0.05)
    A.neck(b, (0, 0.02, 1.43), (0, -0.03, 1.6), 0.062, "skin", k=k)
    fr = Frame((0, -0.04, 1.675), (0, -1, -0.06), 1.16)
    hd = w.part("head", k=0.02, share=0.75, res=0.0045, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.0, brow=1.2, nose=1.0, chin=1.0, jaw_open=24, wide=1.2, socket=1.1, cheek=1.2, ears="human", tooth=("#7a6a40", "#c8b888"), teeth="crooked", eye=0.0085, long=0.96, brow_tilt=0.4, mouth_w=1.35, nose_w=1.25)
    fr.ell(hd, (0.03, 0.055, -0.07), (0.045, 0.035, 0.045), bone=("head", "jaw"), mat="skin", k=0.03)                  # one cheek stuffed
    fr.ell(hd, (0.02, 0, -0.125), (0.05, 0.06, 0.035), bone="jaw", mat="skin", k=0.03)                                # a second chin
    rng = np.random.default_rng(5)
    mane(w, fr, k, 18, (0.1, 0.24), 0.0105, seed=5, lo=60, hi=300, z=(0.03, 0.11), out=0.02, res=4, wts=lambda p: {"head": 1.0}, wob=(0.004, 0.014))
    # the shroud: wound round it, to the ground, the hem rotted
    cloth_skirt(w, k, [(1.19, 0.2, 0.2, 0.135), (1.06, 0.232, 0.258, 0.155), (0.9, 0.245, 0.255, 0.18), (0.62, 0.255, 0.225, 0.215), (0.36, 0.27, 0.225, 0.235), (0.1, 0.285, 0.235, 0.255)], 26, "shroud", seed=3, rag=(0, 0.17), amt=0.62, z1=0.15, flute=0.024, th=0.011, z0=0.95)
    cloth_skirt(w, k, [(1.2, 0.206, 0.206, 0.14), (1.05, 0.242, 0.268, 0.163), (0.86, 0.262, 0.268, 0.195), (0.62, 0.275, 0.248, 0.232)], 22, "rag", seed=8, rag=(0, 0.26), amt=0.5, flute=0.03, th=0.01, z0=0.95)
    for z0, r_, tl in ((1.13, 0.256, 0.05), (0.98, 0.272, -0.045)):                                                    # the winding bands
        tube(w.g, [(math.sin(t) * r_ * 0.97, -math.cos(t) * (r_ + 0.005 if math.cos(t) > 0 else r_ * 0.66) , z0 + tl * math.sin(t)) for t in np.linspace(0, TAU, 21)], [0.02] * 21, {"hips": 0.5, "spine": 0.5}, mat="rag", n=4, flat=0.45, ref=(0, 0, 1), cap1=False)
    # a fold of it over one shoulder
    P_ = []
    for i, (x, y, z) in enumerate(((-0.15, -0.2, 1.16), (-0.06, -0.21, 1.27), (0.05, -0.18, 1.39), (0.13, -0.09, 1.475), (0.155, 0.02, 1.5), (0.12, 0.13, 1.42), (0.05, 0.18, 1.28), (0.0, 0.18, 1.14))):
        d = v3((0.045, 0.012 * (i > 3) * -1, -0.05))
        rw = []
        for q in (-1, -0.4, 0.3, 1):
            p = v3((x, y, z)) + d * q
            s_, _ = w.surface("body", p + unit(p - v3((0, 0.02, 1.25))) * 0.12, out=0.013 + 0.008 * (q in (-0.4,)), reach=0.3)
            rw.append(s_)
        P_.append(rw)
    S.sheet(w.g, P_, w.pin("body"), "shroud", th=0.008, normal=lambda i, j: P_[i][j] - v3((0, 0.02, 1.25)))
    # the strip it's eating: from the fist into the mouth, and hanging
    gr, R = held(w, "L", NAC_BASE, NAC_HOLD, 1.14)
    m0 = fr(0.085, 0.012, -0.085)
    S.sheet(w.g, [[m0 + fr.x * q * hw - fr.f * d - fr.u * u for q in (-1, 0, 1)] for d, u, hw in ((0.04, 0.0, 0.018), (-0.012, 0.004, 0.024), (-0.04, 0.035, 0.022), (-0.042, 0.085, 0.026), (-0.036, 0.13, 0.016))], "jaw", "rag", th=0.007, normal=lambda i, j: tuple(fr.f))
    for i, (dx, L) in enumerate(((-0.018, 0.42), (0.016, 0.56), (0.0, 0.3))):
        pts = [gr + v3((dx, 0.0, 0.045)), gr + v3((dx, -0.02, -0.05)), gr + v3((dx * 1.6, -0.03, -L * 0.5)), gr + v3((dx * 2.4 + 0.01, -0.02, -L))]
        tube(w.g, [R(p) for p in curve(pts, 6)], [0.02, 0.026, 0.03, 0.03, 0.026, 0], "hand_L", mat="rag", n=4, flat=0.25, tip=True)
    w.flow = {"shroud": (0, 0, -1), "rag": (0, 0, -1)}
    w.mats = {"skin": S.skin("#a9604f", "#532a24", "#cf9480", vein="#5a2440", vein_amt=1.0, wrinkle=0.6, mottle=1.3, seed=1, scale=1.1, blush="#8a2c2a"), "lip": S.skin("#6a2226", "#2c0c0f", "#93413f", seed=2), "gum": S.skin("#3a1012", "#160506", "#6a2a26", seed=3), "hair": S.hair("#4a4034", "#1c1712", "#7a6c58", seed=4),
              "shroud": S.cloth("#c6bda0", "#6e6448", "#e6dfc6", seed=5, weave=360, fold=1.0, stain="#5a4a30", stain_amt=0.55), "rag": S.cloth("#a89d80", "#574c34", "#cbc2a4", seed=6, weave=360, fold=1.0, stain="#463823", stain_amt=0.65)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#3a1218", r=0.028, amt=0.7)
        rgb = S.blood(rgb, Q, [fr(0.09, x, -0.09) for x in (-0.03, 0, 0.03)] + [fr(0.06, x, -0.13) for x in (-0.03, 0.03)], 0.03, seed=2, amt=0.85, run=4)
        rgb = S.blood(rgb, Q, [(0, -0.22, 1.3), (0.06, -0.24, 1.18), (-0.05, -0.26, 1.08), (0.02, -0.27, 0.95)], 0.08, seed=3, amt=0.7, run=2.5)
        soil = sstep(0.62, 0.12, Q[:, 2] + (fbm(Q, 9, 3, 9) - 0.5) * 0.5)
        rgb = blend(rgb, hexc("#2e2417"), soil * 0.72)
        nails = np.minimum(np.linalg.norm(Q - w.T("hand_R"), axis=1), np.linalg.norm(Q - w.T("hand_L"), axis=1))
        return blend(rgb, hexc("#3a2c1c"), sstep(0.13, 0.05, nails) * 0.5 * (mat == "skin")), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.18, 2.0)]


NAC_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.8),
    "Grave_Hunger": X.bite(1.0, 1.2, 44),
    # Chewing the Shroud: tearing at it, head jerking, jaws working.
    "Chewing_the_Shroud": X.g(1.8, 0.9, (0.25, _p(head=(10, 0, -6), jaw=(16, 0, 0), chest=(6, 0, 0))), (0.45, _p({"upperarm_L": ("a", (0.35, -0.85, -0.45)), "forearm_L": ("a", (-0.35, -0.85, 0.3))}, head=(-14, 0, 8), jaw=(-2, 0, 0), chest=(-4, 0, 0))), (0.65, _p(head=(8, 0, -8), jaw=(18, 0, 0), chest=(6, 0, 0))), ("H", _p({"upperarm_L": ("a", (0.4, -0.9, -0.35)), "forearm_L": ("a", (-0.2, -0.95, 0.1))}, head=(-20, 10, 14), neck=(-8, 0, 0), jaw=(-2, 0, 0), chest=(-8, 0, 6), hips_loc=(0, 0.04, 0))), (1.15, _p(head=(2, 0, 0), jaw=(14, 0, 0))), (1.32, _p(head=(4, 0, 2), jaw=(0, 0, 0))), (1.5, _p(head=(2, 0, -2), jaw=(12, 0, 0)))),
    # The Bell: it stops, listens, and rocks with the tolling, hauling on a rope no one else can see.
    "The_Bell": X.g(1.7, 0.85, (0.3, _p(X._arms((-0.2, -0.5, 0.9), (0.1, -0.15, 1), (0.2, -0.5, 0.9), (-0.1, -0.15, 1)), spine=(-14, 0, 0), chest=(-10, 0, 0), head=(-14, 14, 0), hips_loc=(0, 0.02, 0.03))), ("H", _p(X._arms((-0.25, -0.7, -0.6), (0.15, -0.8, -0.2), (0.25, -0.7, -0.6), (-0.15, -0.8, -0.2)), spine=(26, 0, 0), chest=(16, 0, 0), head=(-10, 0, 0), jaw=(34, 0, 0), hips_loc=(0, -0.04, -0.18), **X.crouch(0.9))), (1.15, _p(X._arms((-0.2, -0.55, 0.85), (0.1, -0.2, 1), (0.2, -0.55, 0.85), (-0.1, -0.2, 1)), spine=(-10, 0, 0), chest=(-8, 0, 0), head=(-10, -10, 0), hips_loc=(0, 0.02, 0.02))), (1.42, _p(X._arms((-0.25, -0.7, -0.6), (0.15, -0.8, -0.2), (0.25, -0.7, -0.6), (-0.15, -0.8, -0.2)), spine=(18, 0, 0), chest=(10, 0, 0), jaw=(20, 0, 0), hips_loc=(0, -0.03, -0.12), **X.crouch(0.6)))),
}, Idle=3.4, Walk=1.4, Run=0.85)


# ============================================================================================
# The Aswang: the neighbour, come out of the crowd: grey and long, folded wings, a yard of tongue
# ============================================================================================

ASW_BASE = {"spine": ("r", (22, 0, 0)), "chest": ("r", (14, 0, 0)), "neck": ("r", (-14, 0, 0)), "head": ("r", (-18, 0, 0)), "thigh_L": ("r", (-24, -7, 0)), "thigh_R": ("r", (-24, 7, 0)), "shin_L": ("r", (42, 0, 0)), "shin_R": ("r", (42, 0, 0)), "foot_L": ("r", (-18, 0, 0)), "foot_R": ("r", (-18, 0, 0)), "hips_loc": (0, 0.05, -0.1),
            "upperarm_L": ("a", (0.6, -0.35, -0.8)), "forearm_L": ("a", (0.15, -0.95, -0.2)), "upperarm_R": ("a", (-0.6, -0.35, -0.8)), "forearm_R": ("a", (-0.15, -0.95, -0.2))}


def aswang(w):
    k = 1.95 / 1.8
    b = person(w, k, "skin", gaunt=1.1, muscle=0.15, width=0.94, hand=1.42, r=(0.052, 0.036, 0.027), legr=(0.074, 0.048, 0.034), boot=0, bootmat="skin", knob=1.1, curl=(22, 34, 26), spread=16, finger=1.45, fat=0.68, claw=0.085, claw_col=("#2a2226", "#0e0a0c"), claw_r=0.0085)
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.04, 1.62 * k), 0.036, "skin", k=k, cords=1.5)
    fr = Frame((0, -0.045, 1.69 * k), (0, -1, -0.04), 1.12)
    hd = w.part("head", k=0.02, share=0.7, res=0.0044, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.1, brow=1.5, nose=0.5, chin=0.95, jaw_open=30, wide=1.0, socket=1.45, cheek=1.35, ears="point", ear_len=1.4, tooth=("#9a8c68", "#e6dcb8"), teeth="fangs", eye=0.0095, long=1.1, brow_tilt=1.1, mouth_w=1.3, tooth_len=1.25)
    rng = np.random.default_rng(7)
    mane(w, fr, k, 24, (0.3, 0.55), 0.015, seed=8, lo=62, hi=298, z=(0.03, 0.11), out=0.04, res=5, wts=lambda p: {"head": 1.0} if p[2] > 1.6 * k else {"chest": 0.7, "head": 0.3}, wob=(0.01, 0.03))
    # the tongue, on two bones
    t0, t2 = fr(0.065, 0, -0.088), w.T("tongue_1")
    t1 = lerp(w.H("tongue_1"), t2, 0.4)
    pts = curve([t0 - fr.f * 0.03, t0, fr(0.125, 0, -0.115), lerp(t1, w.H("tongue_1"), 0.3), t1, lerp(t1, t2, 0.5), t2], 13)
    tube(w.g, list(pts), [0.013, 0.0165, 0.018, 0.0175, 0.017, 0.016, 0.015, 0.014, 0.0125, 0.011, 0.0085, 0.006, 0], lambda p: (lambda q: {"tongue_1": q, "jaw": 1 - q})(float(np.clip((w.H("tongue_1")[2] - p[2]) / 0.06 + 0.35, 0, 1))), mat="tongue", n=6, flat=0.5, tip=True, ref=(0, 1, 0))
    # wings, folded over its back like a wet cloak
    for s, x in SIDES:
        bn = f"wingarm_{s}"
        J, E = w.H(bn), w.T(bn)
        ti = [v3((x * 0.4, 0.3, 0.42)) * k * v3((1, 1, 1)) + v3((0, 0, 0)), v3((x * 0.27, 0.36, 0.52)) * k, v3((x * 0.14, 0.33, 0.68)) * k, v3((x * 0.045, 0.24, 0.88)) * k]
        tube(w.g, [J - v3((0, 0.03, 0.02)), J, lerp(J, E, 0.5) + v3((x * 0.02, 0.01, 0.01)), E], [0.022, 0.026, 0.02, 0.018], {bn: 1.0}, mat="wingbone", n=6)
        spike(w.g, E, E + v3((x * 0.03, -0.05, 0.085)), 0.013, bn, ("#2a2226", "#0e0a0c"), sides=5, steps=3)
        for t in ti[:3]:
            tube(w.g, list(curve([E, lerp(E, t, 0.45) + v3((x * 0.03, 0.05, 0)), t], 6)), [0.0135, 0.0115, 0.01, 0.0085, 0.0065, 0], bn, mat="wingbone", n=4, tip=True)
        rows = []
        for q in np.linspace(0, 1, 7):
            rw = []
            for i, t in enumerate([ti[0], None, ti[1], None, ti[2], None, ti[3]]):
                if t is None:
                    t = (ti[i // 2] + ti[i // 2 + 1]) / 2 + v3((0, -0.03, 0.09))
                top = lerp(E, J, i / 6)
                rw.append(lerp(top, t, q) + v3((x * 0.03, 0.05 + 0.02 * (i % 2) * -2, 0)) * math.sin(math.pi * q))
            rows.append(rw)
        S.sheet(w.g, rows, lambda p, bn=bn: {bn: 0.85, "spine": 0.15} if abs(p[0]) < 0.12 else {bn: 1.0}, "membrane", th=0.006, normal=lambda i, j, x=x: (x * 0.5, 1, 0))
    # what's left of a decent white shirt and a wrap skirt
    cloth_skirt(w, k, [(1.0, 0.145, 0.105, 0.115), (0.88, 0.175, 0.135, 0.15), (0.72, 0.2, 0.155, 0.175), (0.54, 0.215, 0.165, 0.19)], 22, "wrap", seed=4, rag=(0, 0.2), amt=0.65, z1=0.45, flute=0.03, th=0.009)
    rg = belt(w, "body", 1.0 * k, 0.18, "wrap", th=0.017, n=15, reach=0.09)
    rows = []
    for i, z in enumerate((1.44, 1.36, 1.26, 1.15, 1.07)):
        rw = []
        for j, a in enumerate(np.linspace(math.radians(22), math.radians(155), 9)):
            zz = z + (rng.uniform(0, 0.07) if i == 4 else 0)
            rw.append(w.surface("body", (math.sin(a) * 0.4, -math.cos(a) * 0.4, zz * k), n=(math.sin(a), -math.cos(a), 0), out=0.014 + 0.004 * (j % 2), reach=0.35)[0])
            lim = 0.2 * k                                                                    # (not the arm: the trunk under it)
            rw[-1] = v3((min(rw[-1][0], lim), rw[-1][1], rw[-1][2]))
        rows.append(rw)
    S.sheet(w.g, rows, lambda p: {"chest": float(np.clip((p[2] / k - 1.12) / 0.2, 0, 1)), "spine": 1 - float(np.clip((p[2] / k - 1.12) / 0.2, 0, 1))}, "shirt", th=0.007, normal=lambda i, j: (math.sin(math.radians(22 + 16.6 * j)), -math.cos(math.radians(22 + 16.6 * j)), 0))
    del rg
    w.flow = {"wrap": (0, 0, -1), "shirt": (0, 0, -1), "hair": (0, 0.1, -1)}
    w.mats = {"skin": S.skin("#6f6a74", "#2f2b34", "#9d98a2", vein="#472c4c", vein_amt=0.9, wrinkle=1.1, seed=1, scale=0.85, blush="#5a4450"), "lip": S.skin("#4a3038", "#1f1218", "#6c4c55", seed=2), "gum": S.skin("#5a1820", "#24080d", "#8a3438", seed=3), "tongue": S.skin("#a83248", "#551422", "#d2667a", seed=4, wrinkle=0.6), "hair": S.hair("#1a161a", "#070608", "#443c44", seed=5),
              "wingbone": S.skin("#39303a", "#171219", "#5f5260", seed=6), "membrane": _membrane("#4a3a48", "#1f161f", "#7a6072", 7), "wrap": S.cloth("#7a4a34", "#38201a", "#a8765a", seed=8, weave=300, fold=0.9, stain="#2a1a12", stain_amt=0.4), "shirt": S.cloth("#b9ae92", "#6a5f48", "#dcd4ba", seed=9, weave=420, fold=0.9, stain="#5a4530", stain_amt=0.4)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#150f16", r=0.034, amt=0.85)
        plaid = (mat == "wrap")
        a = np.arctan2(Q[:, 0], -Q[:, 1])
        ln = (np.abs((a * 7 / TAU * 3) % 1 - 0.5) < 0.07) | (np.abs((Q[:, 2] * 11) % 1 - 0.5) < 0.07)
        rgb = blend(rgb, hexc("#d0a862"), plaid * ln * 0.5)
        rgb = S.blood(rgb, Q, [fr(0.08, x, -0.11) for x in (-0.025, 0, 0.025)], 0.028, seed=2, amt=0.85, run=4)
        rgb = S.blood(rgb, Q, [(0.06, -0.15, 1.4), (0.1, -0.15, 1.28)], 0.07, seed=3, amt=0.8, run=2.5)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.03), 0.17, 2.0)]


def asw_bones(rig):
    k = 1.95 / 1.8
    z = 1.69 * k
    return [("tongue_1", (0, -0.13, z - 0.11), (0, -0.165, z - 0.46), "jaw"),
            ("wingarm_L", (0.08 * k, 0.11 * k, 1.4 * k), (0.27 * k, 0.2 * k, 1.62 * k), "chest"), ("wingarm_R", (-0.08 * k, 0.11 * k, 1.4 * k), (-0.27 * k, 0.2 * k, 1.62 * k), "chest")]


_SPREAD = dict(wingarm_L=(0, 34, 46), wingarm_R=(0, -34, -46))
ASW_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("L", 0.75), "Claws": X.g(*[*X.claws(0.95, 0.65, 1.2)[:2]], *[(t, dict(p, **_p({}, **_SPREAD))) for t, p in X.claws(0.95, 0.65, 1.2)[2][1:-1]]),
    # Long Tongue: it rears back, and the tongue whips out straight at them.
    "Long_Tongue": X.g(1.15, 0.5, (0.28, _p(X._arms((-0.7, 0.3, -0.6), (-0.4, -0.5, -0.6), (0.7, 0.3, -0.6), (0.4, -0.5, -0.6)), spine=(-14, 0, 0), chest=(-10, 0, 0), head=(-6, 0, 0), jaw=(10, 0, 0), tongue_1=(30, 0, 0), hips_loc=(0, 0.08, 0.02))), ("H", _p(X._arms((-0.75, 0.45, -0.4), (-0.6, 0.0, -0.8), (0.75, 0.45, -0.4), (0.6, 0.0, -0.8)), spine=(18, 0, 0), chest=(10, 0, 0), neck=(8, 0, 0), head=(-20, 0, 0), jaw=(36, 0, 0), tongue_1=(-104, 0, 0), hips_loc=(0, -0.2, -0.04), **X.step())), (0.68, _p(spine=(14, 0, 0), chest=(10, 0, 0), head=(-16, 0, 0), jaw=(34, 0, 0), tongue_1=(-88, 0, 26), hips_loc=(0, -0.18, -0.04), **X.step())), (0.86, _p(spine=(6, 0, 0), jaw=(20, 0, 0), tongue_1=(-20, 0, -14), hips_loc=(0, -0.08, -0.02)))),
    # Back into the Crowd: the wings fold down round it, it straightens, and it's only somebody walking away.
    "Back_into_the_Crowd": X.g(1.4, 0.8, (0.3, _p(X._arms((-0.35, -0.7, -0.4), (0.5, -0.5, 0.6), (0.35, -0.7, -0.4), (-0.5, -0.5, 0.6)), spine=(10, 0, 0), head=(16, 0, 0), hips_loc=(0, 0.06, -0.08), wingarm_L=(0, -14, -20), wingarm_R=(0, 14, 20), **X.crouch(0.5))), ("H", _p(X._arms((-0.2, 0.05, -1), (-0.05, -0.15, -1), (0.2, 0.05, -1), (0.05, -0.15, -1)), hips=(0, 0, 30), spine=(-20, 0, 6), chest=(-14, 0, 10), neck=(12, 0, 0), head=(14, 0, -30), jaw=(-20, 0, 0), tongue_1=(50, 0, 0), hips_loc=(0, 0.12, 0.07), thigh_L=(20, 6, 0), thigh_R=(20, -6, 0), shin_L=(-34, 0, 0), shin_R=(-34, 0, 0), foot_L=(14, 0, 0), foot_R=(14, 0, 0), wingarm_L=(0, -22, -34), wingarm_R=(0, 22, 34))), (1.08, _p(X._arms((-0.25, 0.1, -1), (-0.05, -0.2, -1), (0.25, 0.1, -1), (0.05, -0.2, -1)), hips=(0, 0, 16), spine=(-12, 0, 4), head=(8, 0, -26), jaw=(-10, 0, 0), hips_loc=(0, 0.1, 0.04), thigh_L=(10, 3, 0), thigh_R=(10, -3, 0), shin_L=(-18, 0, 0), shin_R=(-18, 0, 0)))),
}, Idle=3.2, Walk=1.15, Run=0.62)


# ============================================================================================
# The Ghul: stooped, long-armed, a jackal's face over a desert wrap; and the feet of an ass
# ============================================================================================

def ghul(w):
    k = 2.0 / 2.3
    P = lambda x, y, z: (x * k, y * k, z * k)  # noqa: E731
    R = lambda *r: [a * k for a in r]  # noqa: E731
    b = w.part("body", k=0.045, tau=0.024)
    b.ell(P(0, 0.065, 1.04), R(0.15, 0.1, 0.11), bone="hips", mat="hide")
    b.cap(P(0, 0.05, 1.1), P(0, -0.0, 1.34), 0.098 * k, 0.115 * k, bone=("hips", "spine"), mat="hide", k=0.05)
    b.ell(P(0, -0.06, 1.5), R(0.19, 0.145, 0.2), axis=(0, -1, 0.35), bone="chest", mat="hide", k=0.05)
    b.ell(P(0, 0.02, 1.62), R(0.2, 0.1, 0.09), bone="chest", mat="hide", k=0.05)
    A.spine_knobs(b, [P(0, 0.17, 1.15), P(0, 0.13, 1.4), P(0, 0.1, 1.64), P(0, -0.08, 1.77)], 0.02, "hide", ("hips", "spine", "chest", "chest"), n=13, k=0.014)
    for s, x in SIDES:
        for i in range(6):
            b.chain([P(x * 0.05, -0.2 + i * 0.012, 1.55 - i * 0.05), P(x * 0.165, -0.13 + i * 0.012, 1.58 - i * 0.052), P(x * 0.19, 0.0 + i * 0.01, 1.6 - i * 0.052), P(x * 0.1, 0.1, 1.62 - i * 0.05)], [0.0095, 0.0115, 0.0115, 0.0095], "chest", mat="hide", k=0.015)
        A.arm(b, w, s, 1.05, (0.066, 0.046, 0.036), "hide", muscle=0.25, knob=1.0)
        A.hand(b, w, s, 1.42, "pad", claw=0.075, curl=(20, 32, 24), spread=15, finger=1.3, fat=0.8, claw_col=("#3a3024", "#120d08"), claw_r=0.009)
        A.dog_leg(b, w, s, (0.1, 0.058, 0.034, 0.03), "hide", muscle=0.35, shinmat="shank")
        a, t = w.H(f"toe_{s}"), w.T(f"toe_{s}")                                              # an ass's hooves
        b.cap(a, lerp(a, t, 0.55), 0.034, 0.036, bone=f"toe_{s}", mat="shank", k=0.015)
        c = lerp(a, t, 0.62)
        b.cap(v3((c[0], c[1] + 0.012, 0.06)), v3((c[0], c[1] - 0.012, 0.026)), 0.04, 0.05, bone=f"toe_{s}", mat="hoof", k=0.008)
        b.carve_ell((c[0], c[1], -0.055), (0.12, 0.12, 0.056), k=0.003)
    A.neck(b, P(0, -0.1, 1.68), P(0, -0.32, 1.86), 0.062, "hide", k=1.0, cords=1.4)
    b.chain([w.H("tail_1") + (0, -0.05, 0.02), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], [0.03, 0.026, 0.019, 0.017, 0.012], ("hips", "tail_1", "tail_2", "tail_3", "tail_3"), mat="hide", k=0.02)
    fr = Frame(P(0, -0.385, 1.905), (0, -1, -0.14), 1.0)
    A.canine_head(b, w, fr, "head", ln=1.12, wide=0.84, jaw_open=17, tongue="tongue", snarl=1.25, eye=0.0115, ears=dict(base=(-0.02, 0.06, 0.08), tip=(-0.06, 0.12, 0.28), w=0.047, mat="head", inner="ear"))
    b.displace = lambda Q: 0.008 * (fbm(Q * np.array([1, 1, 0.5], F), 26, 2, 4) - 0.45) * (np.linalg.norm(Q - fr(0.13, 0, 0), axis=1) > 0.17)
    rng = np.random.default_rng(5)
    kw = dict(rng=rng, steps=2, sides=3)
    for i, z in enumerate(np.linspace(1.2, 1.82, 13)):
        y = np.interp(z, [1.2, 1.5, 1.66, 1.82], [0.17, 0.13, 0.1, -0.1])
        A.tufts(w, "body", [P(rng.normal(0, 0.012), y, z)], 0.1, 0.022, "head", sweep=(0, 0.9, 0.1), lift=0.55, **kw)
    A.tufts(w, "body", [w.T("tail_3") + (0, 0, 0.03)] * 6, 0.17, 0.026, "tuft", sweep=(0, 0.35, -1), lift=0.1, **kw)
    # the wrap: a headcloth fallen to the shoulders, a robe in ribbons, a cord of finger bones
    pin = w.pin("body")
    rows = []
    r1 = rng.uniform(0, 0.14, 21)
    for i, (z, a, f, bk, y) in enumerate(((1.8, 0.1, 0.1, 0.1, -0.2), (1.76, 0.16, 0.14, 0.17, -0.14), (1.67, 0.24, 0.17, 0.22, -0.07), (1.54, 0.265, 0.2, 0.23, -0.05), (1.4, 0.26, 0.2, 0.235, -0.03))):
        rows.append([P(math.sin(t) * a * (1 + 0.06 * (-1) ** j * (i > 0)), y - math.cos(t) * (f if math.cos(t) > 0 else bk), z + (float(r1[j]) if i == 4 else 0)) for j, t in enumerate(TAU * j / 21 for j in range(21))])
    S.sheet(w.g, rows, pin, "wrap", closed=True, th=0.011, normal=lambda i, j: (math.sin(TAU * j / 21), -math.cos(TAU * j / 21), 0.4))
    hg = A.hang(1.12 * k, 0.6 * k, 0.6)
    r2 = rng.uniform(0, 0.24, 24)
    A.skirt(w.g, [tuple(a * k for a in r) for r in ((1.17, 0.15, 0.09, 0.14), (1.0, 0.2, 0.15, 0.19), (0.78, 0.235, 0.21, 0.2), (0.52, 0.26, 0.25, 0.2))], 24, hg, "wrap", rag=lambda j: float(r2[j]), wave=lambda i, j: 1 + 0.045 * (-1) ** j * (i > 0), th=0.011, yc=0.04 * k)
    rg = [w.surface("body", P(math.sin(t) * 0.17, 0.05 - math.cos(t) * 0.14, 1.15), n=(math.sin(t), -math.cos(t), 0), out=0.018, reach=0.08)[0] for t in np.linspace(0, TAU, 17)]
    tube(w.g, rg, [0.015] * 17, "hips", mat="rope", n=5, cap1=False)
    for i in range(7):
        q = rg[(14 + i) % 16] + v3((0, -0.012, -0.01))
        tube(w.g, [q, q - v3((0.004 * (i - 3), 0.004, 0.03)), q - v3((0.006 * (i - 3), 0.004, 0.066))], [0.0085, 0.0052, 0.009], hg, mat="bone", n=5, cap0=True)
    w.flow = {"hide": (0, 0.2, -1), "head": (0, 1, -0.1), "wrap": (0, 0, -1)}
    w.mats = {"hide": S.skin("#6d5a47", "#2f251c", "#9a8469", vein="#4a3428", vein_amt=0.5, wrinkle=1.3, seed=1, scale=1.0, mottle=1.0), "head": S.fur("#6b563f", "#2c2117", "#a08664", seed=2, clump=34, freq=100, depth=0.004), "shank": S.fur("#574736", "#241b13", "#80694f", seed=3, clump=44, freq=110, depth=0.002), "pad": S.leather("#4a3a2e", "#1e1610", "#6e5a48", seed=4, scale=0.7),
              "muzzle": S.fur("#4a3a2c", "#1c140e", "#75604a", seed=5, clump=45, freq=110, depth=0.002), "nose": S.leather("#1a1412", "#080606", "#3a302c", seed=6, scale=0.4), "gum": S.skin("#4c1a1a", "#1f0808", "#7a3430", seed=7), "tongue": S.skin("#8a3a3c", "#481719", "#b0605c", seed=8), "ear": S.skin("#7a5a4c", "#3c2a22", "#9c7a68", seed=9),
              "hoof": S.bone("#2c2622", "#0e0b09", "#544a42", seed=10), "tuft": S.hair("#2a2018", "#0e0a07", "#54442f", seed=11), "wrap": S.cloth("#a5947a", "#54462f", "#cdbd9c", seed=12, weave=320, fold=1.0, stain="#4a3520", stain_amt=0.5), "rope": S.wood("#7a6444", "#3a2c1a", "#a48c64", seed=13, ring=110), "bone": S.bone("#cabd9a", "#6e6044", "#e8dfc4", seed=14)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = S.blood(rgb, Q, [fr(0.2, x, -0.05) for x in (-0.03, 0, 0.03)] + [fr(0.14, 0, -0.1)], 0.045, seed=2, amt=0.75, run=2)
        rgb = S.blood(rgb, Q, [w.T("hand_L"), w.T("hand_R")], 0.08, seed=3, amt=0.6)
        st = (mat == "wrap") * (np.abs((Q[:, 2] * 13) % 1 - 0.5) < 0.05)
        return blend(rgb, hexc("#4a2a22"), st * 0.55), h
    w.paint = paint
    w.dens = [(fr(0.12, 0, 0), 0.22, 1.8)]


GHU_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.75), "Rend": X.claws(1.0, 0.7, 1.3),
    # Calling by Name: upright, almost a man, a hand to its muzzle, in a voice they know; then it drops and lunges.
    "Calling_by_Name": X.g(1.6, 1.12, (0.32, _p({"upperarm_L": ("a", (0.4, -0.75, -0.2)), "forearm_L": ("a", (-0.35, -0.4, 0.95)), "upperarm_R": ("a", (-0.35, -0.1, -0.95))}, spine=(-12, 0, 0), chest=(-10, 0, 0), head=(4, 14, 0), jaw=(16, 0, 0), hips_loc=(0, 0.03, 0.04))), (0.6, _p({"upperarm_L": ("a", (0.4, -0.75, -0.2)), "forearm_L": ("a", (-0.35, -0.4, 0.95)), "upperarm_R": ("a", (-0.3, -0.9, -0.2)), "forearm_R": ("a", (0.0, -0.8, 0.6)), "hand_R": ("r", (40, 0, 0))}, spine=(-12, 0, 0), chest=(-8, 0, 0), head=(4, -14, 0), jaw=(4, 0, 0), hips_loc=(0, 0.03, 0.04))), (0.85, _p(X._arms((-0.7, 0.2, -0.5), (-0.4, -0.4, 0.6), (0.7, 0.2, -0.5), (0.4, -0.4, 0.6)), spine=(10, 0, 0), jaw=(12, 0, 0), hips_loc=(0, 0.06, -0.14), **X.crouch(0.8))), ("H", _p(X._arms((-0.3, -1, 0.05), (0.05, -1, -0.1), (0.3, -1, 0.05), (-0.05, -1, -0.1)), spine=(20, 0, 0), chest=(10, 0, 0), head=(-20, 0, 0), jaw=(38, 0, 0), hips_loc=(0, -0.3, -0.06), **X.step(1.3))), (1.32, _p(X._arms((-0.3, -0.8, -0.5), (0.2, -0.9, -0.2), (0.3, -0.8, -0.5), (-0.2, -0.9, -0.2)), spine=(18, 0, 6), chest=(10, 0, 8), jaw=(14, 0, 0), hips_loc=(0, -0.24, -0.08), **X.step(1.1)))),
    "Among_the_Ruins": X.back_off(1.05, 1.1),
}, Idle=3.4, Walk=1.15, Run=0.62)


def _walker(name, plan_h, clips, fn, base, shots, hold=None, h=0.006, walk=None, run=None, glow=(1.0, 0.85, 0.3), **kw):
    return lambda: S.build(name, "biped", plan_h, clips, fn, lambda rig: MA.humanoid(rig, base, *shots, hold=hold, walk=walk, run=run, drop=("Attack_Ranged",)), tail=False, glow=glow, h=h, **kw)


MONSTERS = {
    "jiangshi": lambda: S.build("jiangshi", "biped", 1.8, ["Hop", "Drain Qi", "Stiff-Armed Lunge"], jiangshi, lambda rig: hop(rig, JIA_BASE, JIA_SHOTS, JIA_ARMS), tail=False, glow=(0.75, 1.0, 0.7), h=0.006),
    "kuchisake-onna": _walker("kuchisake-onna", 1.7, ["Am I Pretty?", "Scissors", "Right Behind You"], kuchisake, KUC_BASE, KUC_SHOTS, KUC_HOLD, h=0.0056, walk=dict(thigh=20, bob=0.015), run=dict(thigh=34), glow=(1.0, 0.25, 0.25), extra_bones=kuc_bones),
    "pishtaco": _walker("pishtaco", 2.0, ["Cleaver", "Render", "Sleeping Powder"], pishtaco, PIS_BASE, PIS_SHOTS, PIS_HOLD, h=0.0066, glow=(0.95, 0.9, 0.65)),
    "nachzehrer": _walker("nachzehrer", 1.8, ["Grave Hunger", "Chewing the Shroud", "The Bell"], nachzehrer, NAC_BASE, NAC_SHOTS, NAC_HOLD, h=0.0062, walk=dict(thigh=18, bob=0.03), run=dict(thigh=30), glow=(1.0, 0.25, 0.2)),
    "aswang": _walker("aswang", 1.95, ["Claws", "Long Tongue", "Back into the Crowd"], aswang, ASW_BASE, ASW_SHOTS, h=0.0062, glow=(1.0, 0.4, 0.1), extra_bones=asw_bones),
    "ghul": lambda: S.build("ghul", "digitigrade", 2.0, ["Calling by Name", "Rend", "Among the Ruins"], ghul, lambda rig: MA.beast(rig, *GHU_SHOTS), glow=(1.0, 0.65, 0.15), h=0.0068),
}
