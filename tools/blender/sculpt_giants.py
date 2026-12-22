"""Midnight Shift: the great beasts and brutes, sculpted (see sculpt_kit.py, sculpt_monsters.py): the Prime Werewolf,
the Barghest Alpha and its Whelp, the Lesser Rakshasa, the Corrupted Yaksha, the Shambler and the Red Monarch.
Their looks follow the figures they replace (src/render/monsterModels.js)."""

import math

import numpy as np

import make_barghest as BG
import make_beast_anims as MB
import make_hound_anims as MH
import make_monster_anims as MA
import make_monsters as M1
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p
from sculpt_beasts import _darkness, hound_body
from sculpt_folk import crown, held
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3, worley  # noqa: F401
from sculpt_parts import SIDES, Frame
from sculpt_small import belt, blade
from sculpt_things import lathe
from sculpt_walkers import cloth_skirt, person

TAU = 2 * math.pi
_a = X._arms


def links(w, pts, r, bone, mat="iron"):
    """A chain of flat loops along `pts`, each turned a quarter from the last."""
    c = [v3(p) for p in pts]
    for i, (a, b) in enumerate(zip(c, c[1:])):
        d = unit(b - a)
        s = unit(np.cross(d, (0.3, 1, 0.2)))
        if i % 2:
            s = np.cross(d, s)
        m, L = (a + b) / 2, float(np.linalg.norm(b - a)) * 0.72
        loop = [m + d * math.cos(t) * L + s * math.sin(t) * r * 2.3 for t in np.linspace(0, TAU, 7)]
        tube(w.g, loop, [r] * 7, bone(m) if callable(bone) else bone, mat=mat, n=3, cap1=False, dens=0.6)


# ============================================================================================
# The Prime Werewolf: half as big again, silver-grey under a black mane, broken steel in its hide
# ============================================================================================

def prime(w):
    K = 1.25
    P = lambda x, y, z: (x * K, y * K, z * K)  # noqa: E731
    R = lambda *a: [q * K for q in a]  # noqa: E731
    b = w.part("body", k=0.06, tau=0.034)
    b.ell(P(0, 0.065, 1.03), R(0.18, 0.13, 0.14), bone="hips", mat="fur")
    b.cap(P(0, 0.05, 1.08), P(0, -0.01, 1.34), 0.155 * K, 0.18 * K, bone=("hips", "spine"), mat="belly", k=0.07)
    b.ell(P(0, -0.09, 1.53), R(0.285, 0.22, 0.27), axis=(0, -1, 0.35), bone="chest", mat="fur", k=0.07)
    b.ell(P(0, -0.02, 1.4), R(0.23, 0.18, 0.21), axis=(0, -1, 0.3), bone="spine", mat="fur", k=0.07)
    b.ell(P(0, 0.01, 1.69), R(0.27, 0.17, 0.16), axis=(0, 1, -0.5), bone="chest", mat="mane", k=0.07)
    for s, x in SIDES:
        b.ell(P(x * 0.125, -0.28, 1.56), R(0.135, 0.07, 0.115), axis=(x * 0.35, -1, 0.2), bone="chest", mat="belly", k=0.035)
        b.cap(P(x * 0.22, 0.02, 1.54), P(x * 0.135, 0.06, 1.2), 0.095 * K, 0.055 * K, bone=("chest", "spine"), mat="fur", k=0.06)
        b.cap(P(x * 0.05, 0.03, 1.74), P(x * 0.27, -0.1, 1.73), 0.1 * K, 0.105 * K, bone=("chest", f"shoulder_{s}"), mat="mane", k=0.06)
        b.ell(P(x * 0.13, 0.095, 1.58), R(0.095, 0.05, 0.14), axis=(-x * 0.3, 1, 0.3), bone="chest", mat="fur", k=0.035)
        for i in range(4):
            b.ell(P(x * 0.057, -0.165 - 0.018 * i, 1.16 + 0.07 * i), R(0.053, 0.026, 0.034), axis=(0, -1, 0.2), bone="spine", mat="belly", k=0.02)
        for i in range(4):
            b.chain([P(x * 0.21, -0.18 + i * 0.012, 1.5 - i * 0.055), P(x * 0.25, -0.06 + i * 0.012, 1.53 - i * 0.055), P(x * 0.2, 0.06, 1.56 - i * 0.055)], [0.017] * 3, "chest", mat="fur", k=0.02)
        A.arm(b, w, s, 1.55, (0.155 * K, 0.105 * K, 0.072 * K), "fur", muscle=1.1, knob=0.3, foremat="arm")
        A.hand(b, w, s, 2.12, "paw", claw=0.135, curl=(22, 28, 18), spread=17, finger=1.05, fat=1.15, claw_col=("#a8946a", "#f6eed8"), claw_r=0.0145)
        A.dog_leg(b, w, s, R(0.165, 0.1, 0.055, 0.05), "fur", muscle=1.0, shinmat="leg")
        A.paw(b, w, w.H(f"toe_{s}") + v3((0, 0.02, 0)), w.T(f"toe_{s}") - w.H(f"toe_{s}"), 1.45, "paw", f"toe_{s}", claw=0.075, claw_col=("#a8946a", "#f6eed8"))
    A.neck(b, P(0, -0.16, 1.71), P(0, -0.33, 1.87), 0.135 * K, "mane", k=1.7)
    b.ell(P(0, -0.23, 1.79), R(0.185, 0.145, 0.165), axis=(0, -1, 0.7), bone="neck", mat="mane", k=0.06)
    b.chain([w.H("tail_1") + v3(P(0, -0.06, 0.02)), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], R(0.055, 0.055, 0.08, 0.075, 0.015), ("hips", "tail_1", "tail_2", "tail_3", "tail_3"), mat="tail", k=0.035)
    fr = Frame(P(0, -0.385, 1.915), (0, -1, -0.16), 1.2 * K)
    A.canine_head(b, w, fr, "head", ln=1.04, wide=1.06, jaw_open=19, tongue="tongue", snarl=1.25, brow=1.1, teeth=1.15, tooth=("#b8a478", "#f4ecd6"), ears=dict(base=(-0.015, 0.07, 0.085), tip=(-0.095, 0.115, 0.21), w=0.047, mat="head", inner="ear", notch=0.5))
    b.displace = lambda Q: 0.02 * (fbm(Q * np.array([1, 1, 0.45], F), 19, 2, 4) - 0.45) * sstep(0.14, 0.36, Q[:, 2]) * (np.linalg.norm(Q - fr(0.13, 0, 0), axis=1) > 0.25)
    # the mane: black, from the brow to the loins
    rng = np.random.default_rng(5)
    kw = dict(rng=rng, steps=2, sides=3)
    for z in np.linspace(1.2, 1.86, 17):
        y = np.interp(z, [1.2, 1.5, 1.68, 1.86], [0.18, 0.2, 0.15, -0.14])
        for q in (-1, 1):
            A.tufts(w, "body", [P(q * 0.03 + rng.normal(0, 0.01), y, z)], 0.27, 0.055, "mane", sweep=(q * 0.2, 0.9, 0.05), lift=0.62, **kw)
    for ring, (yy, zz, r, n, L) in enumerate(((-0.31, 1.86, 0.155, 13, 0.2), (-0.24, 1.79, 0.2, 15, 0.25), (-0.15, 1.71, 0.25, 15, 0.27), (-0.08, 1.62, 0.29, 14, 0.24))):
        for i in range(n):
            t = TAU * (i + 0.5 * ring) / n
            A.tufts(w, "body", [P(math.sin(t) * r, yy + (0.05 if math.cos(t) > 0 else -0.05), zz + math.cos(t) * r)], L, 0.062, "mane", sweep=(math.sin(t) * 0.4, 0.75, -0.55), lift=0.4, **kw)
    for s, x in SIDES:
        E, J, W_ = w.H(f"forearm_{s}"), w.H(f"upperarm_{s}"), w.H(f"hand_{s}")
        A.tufts(w, "body", [E + (x * 0.03, 0.12, 0.03), E + (x * 0.05, 0.12, 0.1), E + (x * 0.06, 0.1, -0.06)] + [lerp(E, W_, t) + (x * 0.04, 0.1, 0) for t in (0.3, 0.5, 0.7)], 0.19, 0.046, "arm", sweep=(x * 0.2, 0.7, -0.4), lift=0.35, **kw)
        A.tufts(w, "body", [J + (x * 0.12, 0.06, 0.08), J + (x * 0.15, -0.02, 0.0), J + (x * 0.13, 0.1, -0.1), J + (x * 0.16, 0.02, -0.15)], 0.19, 0.055, "mane", sweep=(x * 0.6, 0.4, -0.7), lift=0.3, **kw)
        Kn, Ho = w.H(f"shin_{s}"), w.H(f"foot_{s}")
        A.tufts(w, "body", [Kn + (0, 0.15, -0.04), Kn + (x * 0.08, 0.1, 0.12)] + [lerp(Kn, Ho, t) + (0, 0.11, 0.02) for t in (0.3, 0.6, 0.9)], 0.16, 0.042, "leg", sweep=(0, 0.5, -0.8), lift=0.3, **kw)
        A.tufts(w, "body", [fr(0.0, x * 0.115, 0.0), fr(-0.02, x * 0.11, -0.05), fr(-0.05, x * 0.1, 0.04), fr(0.03, x * 0.1, -0.085), fr(0.07, x * 0.085, -0.1)], 0.17, 0.042, "mane", sweep=(x * 0.35, 0.9, -0.3), lift=0.25, **kw)
    Tl = curve([w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], 8)
    for i, p in enumerate(Tl[1:]):
        for a in range(5):
            q = TAU * (a / 5 + i * 0.13)
            A.tufts(w, "body", [p + (math.sin(q) * 0.1, 0, math.cos(q) * 0.1)], 0.19, 0.046, "tail" if a % 2 else "mane", sweep=(0, 0.6, -0.75), lift=0.25, **kw)
    # the alpha's hide: what the hunters left in it
    pin = w.pin("body")
    for p, d, L, kind in ((P(0.2, 0.3, 1.66), (0.5, 0.9, 0.7), 0.3, "shaft"), (P(-0.26, 0.2, 1.6), (-0.8, 0.8, 0.5), 0.22, "shaft"), (P(-0.12, 0.3, 1.42), (-0.4, 1, 0.35), 0.17, "sword"), (P(0.3, -0.1, 1.2), (1, 0.1, 0.35), 0.16, "shaft")):
        q, n = w.surface("body", p)
        d = unit(d)
        if kind == "shaft":
            tube(w.g, [q - d * 0.04, q + d * L * 0.5, q + d * L], [0.0125, 0.0115, 0.012], pin(q), mat="wood", n=5)
            for a in range(3):
                spike(w.g, q + d * L, q + d * (L + 0.03 + 0.02 * a) + v3((0.008 * (a - 1), 0, 0.004)), 0.006, pin(q), None, mat="wood", sides=3)
        else:
            sd = unit(np.cross(d, (0, 0, 1)))
            up = np.cross(sd, d)
            blade(w, [[q + d * t + up * h_, q + d * t + sd * 0.005, q + d * t - up * h_, q + d * t - sd * 0.005] for t, h_ in ((-0.03, 0.024), (L * 0.62, 0.024), (L * 0.8, 0.017), (L, 0.003))], pin(q), "iron")
    w.flow = {"fur": (0, 0.25, -1), "belly": (0, -0.1, -1), "mane": (0, 0.8, -0.6), "head": (0, 1, -0.1)}
    w.mats = {
        "fur": S.fur("#6f6d69", "#3a3837", "#a9a59c", seed=1, freq=52, depth=0.011, patch=0.12), "belly": S.fur("#8d8980", "#4c4844", "#c6c0b2", seed=4, freq=52, patch=0.12),
        "mane": S.fur("#2b2724", "#0e0c0c", "#5d5852", seed=3, freq=50, depth=0.012), "arm": S.fur("#5e5c5a", "#2a2828", "#979289", seed=5, freq=52, patch=0.12), "leg": S.fur("#5e5c5a", "#2a2828", "#979289", seed=6, freq=52, patch=0.12),
        "tail": S.fur("#6a6764", "#2a2828", "#b4b0a6", seed=7, freq=52), "head": S.fur("#75736e", "#373534", "#b4afa4", seed=8, clump=28, freq=78, depth=0.005, patch=0.12), "muzzle": S.fur("#5b5855", "#262424", "#908b83", seed=9, clump=36, freq=90, depth=0.003),
        "paw": S.leather("#2f2b2c", "#141213", "#565050", seed=10), "nose": S.leather("#1c1a1c", "#0c0b0c", "#3a3638", seed=11, scale=0.4), "gum": S.skin("#6e2222", "#3a0d10", "#a04a44", seed=12, wrinkle=0.8),
        "tongue": S.skin("#8c3a3c", "#5a1a1f", "#b8625e", seed=13), "ear": S.skin("#6b4a48", "#3a2426", "#8c6660", seed=14), "wood": S.wood("#5d422b", "#2a1b10", "#8a6845", seed=15), "iron": S.metal("#6e6f72", "#2b2c30", "#adaeaa", rust="#8a4520", rust_amt=0.6, seed=16),
    }

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = S.blood(rgb, Q, [fr(d, x * y, z) for d, y, z in ((0.27, 0.03, -0.05), (0.2, 0.045, -0.06), (0.25, 0, -0.13), (0.12, 0.05, -0.1)) for x in (1, -1)] + [P(0.02, -0.36, 1.7), P(-0.05, -0.38, 1.6), P(0.06, -0.37, 1.5)], 0.095, seed=1)
        rgb = S.blood(rgb, Q, [w.T("hand_L"), w.T("hand_R"), lerp(w.H("hand_L"), w.T("hand_L"), 0.5), lerp(w.H("hand_R"), w.T("hand_R"), 0.4)], 0.17, seed=2, amt=0.85)
        rgb = S.blood(rgb, Q, [P(0.2, 0.22, 1.66), P(-0.26, 0.14, 1.6), P(-0.12, 0.2, 1.42), P(0.22, -0.08, 1.2)], 0.05, seed=3, amt=0.7)
        for p0, d, n_, ln in ((P(0.13, -0.36, 1.6), (0.5, 0, -0.9), 4, 0.17), (P(-0.12, -0.3, 1.4), (-0.7, 0, -0.7), 3, 0.13), (P(-0.2, 0.16, 1.55), (-0.3, 0, -0.95), 4, 0.16)):        # old scars, a rival's claws
            d = unit(d)
            sd = unit(np.cross(d, (0, 1, 0)))
            for i in range(n_):
                q = Q - v3(p0) - sd * 0.045 * i
                a = sstep(0.011, 0.004, np.abs(q @ sd)) * (np.abs(q @ d) < ln * (1 - 0.12 * i)) * (np.abs(q[:, 1]) < 0.16)
                rgb = blend(rgb, hexc("#a06a60"), a * 0.85)
                h = h - a * 0.007
        q = Q - fr(0.1, 0.05, 0.05)                                                                                                                                                     # and one through the eye
        a = sstep(0.008, 0.003, np.abs(q @ fr.x - 0.25 * (q @ fr.u))) * (np.abs(q @ fr.u) < 0.12) * (q @ fr.f > -0.05) * (np.abs(q @ fr.x) < 0.06)
        return blend(rgb, hexc("#b8857a"), a * 0.9), h - a * 0.005
    w.paint = paint
    w.dens = [(fr(0.12, 0, 0), 0.32, 1.7), (w.T("hand_L"), 0.3, 1.1), (w.T("hand_R"), 0.3, 1.1)]


_FEAST = dict(spine=(30, 0, 0), chest=(20, 0, 0), hips_loc=(0, 0.02, -0.34), **X.crouch(1.5))
_FA = _a((-0.4, -0.7, -0.75), (0.1, -0.75, -0.65), (0.4, -0.7, -0.75), (-0.1, -0.75, -0.65))
_BIG = _a((-1, 0.05, 0.0), (-0.35, -0.35, 1), (1, 0.05, 0.0), (0.35, -0.35, 1))
PRIME_SHOTS = X.pack({
    "Hit": (0.417, None, MB.HIT[1]), "Death": (1.35, None, MB.DEATH[1]), "Attack_Close": X.claws(0.85, 0.6, 1.2),
    "Savage_Pursuit": (0.95, 0.38, MB.PURSUIT[1]), "Rallying_Call": (1.6, 0.6, MB.HOWL[1]),
    # Blood Feast: down over the body, tearing, the head thrown up to swallow
    "Blood_Feast": X.g(1.6, 0.5, (0.3, _p(_FA, neck=(10, 0, 0), head=(-6, 0, 0), jaw=(38, 0, 0), **_FEAST)), ("H", _p(_FA, neck=(22, 0, 0), head=(16, 0, 0), jaw=(4, 0, 0), **_FEAST)),
                         (0.72, _p(_FA, neck=(16, 0, 14), head=(10, 0, 20), jaw=(8, 0, 0), **_FEAST)), (0.94, _p(_FA, neck=(16, 0, -14), head=(10, 0, -20), jaw=(4, 0, 0), **_FEAST)),
                         (1.22, _p(_a((-0.5, -0.4, -0.75), (0.1, -0.8, -0.3), (0.5, -0.4, -0.75), (-0.1, -0.8, -0.3)), spine=(4, 0, 0), chest=(-4, 0, 0), neck=(-24, 0, 0), head=(-30, 0, 0), jaw=(30, 0, 0), hips_loc=(0, 0.02, -0.12)))),
    # Alpha’s Hide: it swells, shrugs the steel off, and roars
    "Alpha’s_Hide": X.g(1.2, 0.5, (0.24, _p(_a((-0.3, -0.5, -0.85), (0.5, -0.8, -0.2), (0.3, -0.5, -0.85), (-0.5, -0.8, -0.2)), spine=(18, 0, 0), chest=(14, 0, 0), head=(14, 0, 0), hips_loc=(0, 0.02, -0.1), **X.crouch(0.5))),
                          ("H", _p(_BIG, spine=(-14, 0, 0), chest=(-14, 0, 0), neck=(-6, 0, 0), head=(-6, 0, 0), jaw=(40, 0, 0), hips_loc=(0, 0.02, 0.04))), (0.68, _p(_BIG, spine=(-12, 0, 12), chest=(-12, 0, 16), neck=(-4, 0, -10), head=(-4, 0, -12), jaw=(40, 0, 0))),
                          (0.86, _p(_BIG, spine=(-12, 0, -12), chest=(-12, 0, -16), neck=(-4, 0, 10), head=(-4, 0, 12), jaw=(36, 0, 0)))),
}, Idle=3.4, Walk=1.25, Run=0.72)


# ============================================================================================
# The Barghest's Alpha: ash-maned, scarred, dragging the chain that didn't hold it; and the Whelp
# ============================================================================================

def _ribbon(w, k, bone, t0, sweep, radius, z0, z1, width, wob, n=15):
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
        rows.append([(p - up * wd * e0) * k, (p + o * wd * 0.35) * k, (p + up * wd * e1) * k])
    S.sheet(w.g, rows, bone, "dark", th=0.012, dens=0.6, edge=False)


def alpha(w):
    k = 1.35
    P = lambda x, y, z: (x * k, y * k, z * k)  # noqa: E731
    b = w.part("body", k=0.065, tau=0.036)
    hound_body(b, w, k, "fur", "leg", "paw", heavy=1.1, neck_r=0.16, muscle=1.0, claw=0.065, paw=1.25, claw_col=("#4a443c", "#a89e8a"))
    fr = Frame(P(0, -0.61, 1.26), (0, -1, -0.16), 1.27 * k)
    A.canine_head(b, w, fr, "head", ln=1.05, wide=1.05, jaw_open=21, tongue="tongue", snarl=1.25, brow=1.15, tooth=("#a69a7c", "#efe8d2"), teeth=1.15, ears=dict(base=(-0.02, 0.07, 0.08), tip=(-0.1, 0.12, 0.19), w=0.046, mat="head", inner="ear", notch=0.6))
    b.displace = lambda Q: 0.026 * (fbm(Q * np.array([1, 0.55, 0.55], F), 15, 2, 4) - 0.45) * sstep(0.18, 0.4, Q[:, 2]) * (np.linalg.norm(Q - fr(0.13, 0, 0), axis=1) > 0.27)
    rng = np.random.default_rng(17)
    kw = dict(rng=rng, steps=2, sides=3)
    for ring, (y, z, r, n, L) in enumerate(((-0.62, 1.28, 0.13, 11, 0.2), (-0.53, 1.22, 0.17, 13, 0.27), (-0.43, 1.14, 0.21, 14, 0.31), (-0.32, 1.06, 0.24, 14, 0.31))):
        for i in range(n):
            t = TAU * (i + 0.5 * (ring % 2)) / n
            c = math.cos(t)
            A.tufts(w, "body", [P(math.sin(t) * r, y + 0.1 * c, z + c * r * 0.95)], L * 1.1, 0.07, "mane", sweep=(math.sin(t) * 0.3, 0.8, -0.55), lift=0.4, **kw)
    for y in np.linspace(-0.25, 0.42, 11):
        for q in (-0.05, 0.05):
            A.tufts(w, "body", [P(q + rng.normal(0, 0.01), y, 1.22)], 0.25, 0.058, "mane", sweep=(q, 1, -0.05), lift=0.5, **kw)
    for s, x in SIDES:
        A.tufts(w, "body", [P(x * 0.23, y, z) for y in np.linspace(-0.3, 0.36, 6) for z in (0.98, 0.86)], 0.21, 0.06, "shag", sweep=(x * 0.1, 0.75, -0.7), lift=0.22, **kw)
        A.tufts(w, "body", [P(x * 0.07, y, 0.68) for y in np.linspace(-0.3, 0.28, 6)], 0.22, 0.054, "shag", sweep=(0, 0.45, -1), lift=0.4, **kw)
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        A.tufts(w, "body", [lerp(J, E, t) + (x * 0.03, 0.13, 0) for t in (0.4, 0.7, 1.0)] + [lerp(E, W_, t) + (0, 0.1, 0) for t in (0.25, 0.5, 0.75)], 0.18, 0.045, "leg", sweep=(0, 0.6, -0.8), lift=0.3, **kw)
        H, Kn, Ho = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}")
        A.tufts(w, "body", [lerp(H, Kn, t) + (x * 0.04, 0.19, 0) for t in (0.1, 0.45, 0.8)] + [lerp(Kn, Ho, t) + (0, 0.11, 0.04) for t in (0.3, 0.6, 0.95)], 0.18, 0.048, "leg", sweep=(0, 0.6, -0.8), lift=0.3, **kw)
        A.tufts(w, "body", [fr(0.0, x * 0.115, 0.0), fr(-0.02, x * 0.11, -0.05), fr(-0.04, x * 0.1, 0.04), fr(0.04, x * 0.1, -0.085)], 0.19, 0.046, "mane", sweep=(x * 0.35, 0.9, -0.3), lift=0.28, **kw)
    for i, p in enumerate(curve([w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], 7)):
        for a in range(4):
            q = TAU * (a / 4 + i * 0.13)
            A.tufts(w, "body", [p + (math.sin(q) * 0.07, 0, math.cos(q) * 0.07)], 0.22, 0.05, "mane", sweep=(0, 0.75, -0.65), lift=0.25, **kw)
    # the church's collar, and the chain it broke
    ax = unit(v3((0, -0.62, 0.55)))
    c0 = v3(P(0, -0.47, 1.155))
    sd, up = v3((1, 0, 0)), unit(np.cross((1, 0, 0), ax))
    ring = [c0 + (sd * math.sin(t) + up * math.cos(t)) * 0.345 for t in np.linspace(0, TAU, 15)]
    tube(w.g, ring, [0.036] * 15, {"neck": 0.7, "chest": 0.3}, mat="iron", n=5, flat=0.5, ref=tuple(ax), cap1=False)
    for i in range(0, 14, 2):
        o = unit(ring[i] - c0)
        spike(w.g, ring[i], ring[i] + o * 0.12, 0.02, {"neck": 0.7, "chest": 0.3}, None, mat="iron", sides=4)
    low = min(ring, key=lambda p: p[2])
    ch = curve([low, low + v3((0.03, -0.05, -0.2)), low + v3((0.07, 0.0, -0.42)), low + v3((0.05, 0.05, -0.62))], 9)
    links(w, ch, 0.0125, {"neck": 0.35, "chest": 0.65})
    for a in (("wisp_1", 0.0, 4.4, 0.8, 0.1, 0.95, 0.15, 0.08), ("wisp_2", 2.1, 3.8, 0.92, 0.85, 0.18, 0.12, 0.1), ("wisp_3", 4.0, 3.2, 0.68, 0.38, 1.25, 0.1, 0.06), ("wisp_1", 3.0, 2.6, 1.02, 0.55, 0.05, 0.06, 0.12, 12), ("wisp_3", 1.0, 2.4, 0.86, 1.15, 0.45, 0.05, 0.08, 12)):
        _ribbon(w, k, *a)
    w.flow = {"fur": (0, 1, -0.35), "mane": (0, 0.8, -0.6), "head": (0, 1, -0.1), "leg": (0, 0.1, -1)}
    q = dict(patch=0.25, freq=50)
    w.mats = {"fur": S.fur("#1f1e24", "#09090b", "#45454f", seed=1, **q), "mane": S.fur("#87818d", "#3b3743", "#cfc9d2", seed=2, freq=50), "shag": S.fur("#2c2a32", "#0d0c10", "#625e6c", seed=12, **q), "leg": S.fur("#1c1b20", "#09090b", "#3e3e48", seed=3, **q),
              "head": S.fur("#25242a", "#0b0b0e", "#59565f", seed=4, clump=28, freq=78, depth=0.005), "muzzle": S.fur("#4a474f", "#1b1a1f", "#8a8590", seed=5, clump=36, freq=90, depth=0.003),
              "paw": S.leather("#1b1a1d", "#09080a", "#36343a", seed=6), "nose": S.leather("#0c0b0d", "#050505", "#2a282e", seed=7, scale=0.4), "gum": S.skin("#4a161c", "#220709", "#7a2c32", seed=8, wrinkle=0.8),
              "tongue": S.skin("#7a2a34", "#46141b", "#a4505a", seed=9), "ear": S.skin("#33222a", "#170d12", "#4c343e", seed=10), "iron": S.metal("#5a5b60", "#212226", "#96979a", rust="#5a3424", rust_amt=0.35, seed=11), "dark": _darkness}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        for p0, d, n_ in ((P(0.2, 0.05, 1.05), (0.1, 0.9, -0.5), 4), (P(-0.2, -0.2, 0.95), (0.1, 0.8, 0.6), 3), (P(-0.16, 0.42, 0.95), (0, 0.4, -0.9), 3)):
            d = unit(d)
            sd_ = unit(np.cross(d, (1, 0, 0)))
            for i in range(n_):
                q_ = Q - v3(p0) - sd_ * 0.05 * i
                a = sstep(0.012, 0.004, np.abs(q_ @ sd_)) * (np.abs(q_ @ d) < 0.17) * (np.abs(q_[:, 0]) < 0.16) * (part == "body")
                rgb = blend(rgb, hexc("#7a5a62"), a * 0.8)
                h = h - a * 0.007
        return S.blood(rgb, Q, [fr(0.27, 0.03, -0.05), fr(0.27, -0.03, -0.05), fr(0.2, 0, -0.12)], 0.08, seed=4, amt=0.8), h
    w.paint = paint
    w.dens = [(fr(0.12, 0, 0), 0.36, 1.7)]


# Flush Out: it plants its feet and bays at the walls, stamping, until whoever is inside runs
_BAY = dict(neck=(-16, 0, 0), head=(-8, 0, 0), upperarm_L=(-14, 0, 0), upperarm_R=(-14, 0, 0), tail_1=(26, 0, 0))
FLUSH = (1.4, [(0.0, None), (0.2, _p(neck=(18, 0, 0), head=(4, 0, 0), jaw=(4, 0, 0), hips_loc=(0, 0.08, -0.1), **MH._CROUCH)), ("H", _p(jaw=(46, 0, 0), hips_loc=(0, -0.16, 0.02), **_BAY)), (0.58, _p(jaw=(8, 0, 0), hips_loc=(0, -0.1, -0.03), **_BAY)),
               (0.76, _p(**{**_BAY, "neck": (-16, 0, 16), "head": (-8, 0, 10)}, jaw=(46, 0, 0), hips_loc=(0, -0.17, 0.02))), (0.92, _p(jaw=(8, 0, 0), hips_loc=(0, -0.1, -0.03), **_BAY)), (1.1, _p(**{**_BAY, "neck": (-18, 0, -16), "head": (-10, 0, -10)}, jaw=(46, 0, 0), hips_loc=(0, -0.16, 0.02))), (1.4, None)])


def alpha_anims(rig):
    MH.ONE_SHOTS["Flush_Out"], MH.LENGTHS["Flush_Out"], MH.HITS["Flush_Out"] = FLUSH, 1.4, 0.4
    return MH.animate(rig)


def whelp(w):
    k = 0.66
    P = lambda x, y, z: (x * k, y * k, z * k)  # noqa: E731
    b = w.part("body", k=0.036, tau=0.02)
    hound_body(b, w, k, "fur", "leg", "paw", heavy=0.86, neck_r=0.115, muscle=0.35, claw=0.045, paw=1.75, tail_r=(0.04, 0.034, 0.028, 0.008), claw_col=("#4a443c", "#a89e8a"))
    fr = Frame(P(0, -0.61, 1.27), (0, -1, -0.1), 1.62 * k)
    A.canine_head(b, w, fr, "head", ln=0.76, wide=1.08, jaw_open=12, tongue="tongue", snarl=0.5, brow=1.1, eye=0.0155, tooth=("#b8ac8c", "#f0ead6"), teeth=0.85, ears=dict(base=(-0.02, 0.078, 0.07), tip=(-0.1, 0.185, 0.235), w=0.066, mat="head", inner="ear"))
    b.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 0.55, 0.55], F), 28, 2, 4) - 0.45) * sstep(0.08, 0.2, Q[:, 2]) * (np.linalg.norm(Q - fr(0.13, 0, 0), axis=1) > 0.16)
    rng = np.random.default_rng(23)
    kw = dict(rng=rng, steps=2, sides=3)
    for ring, (y, z, r, n, L) in enumerate(((-0.55, 1.24, 0.11, 9, 0.1), (-0.45, 1.15, 0.15, 11, 0.13), (-0.34, 1.07, 0.18, 11, 0.13))):
        for i in range(n):
            t = TAU * (i + 0.5 * (ring % 2)) / n
            c = math.cos(t)
            A.tufts(w, "body", [P(math.sin(t) * r, y + 0.1 * c, z + c * r * 0.95)], L, 0.03, "mane", sweep=(math.sin(t) * 0.4, 0.7, -0.4), lift=0.5, **kw)
    for y in np.linspace(-0.22, 0.42, 10):
        A.tufts(w, "body", [P(rng.normal(0, 0.03), y, 1.2)], 0.1, 0.028, "mane", sweep=(rng.normal(0, 0.3), 1, 0.1), lift=0.55, **kw)
    for s, x in SIDES:
        A.tufts(w, "body", [P(x * 0.2, y, z) for y in (-0.2, 0.05, 0.3) for z in (0.98, 0.86)] + [P(x * 0.06, y, 0.72) for y in np.linspace(-0.25, 0.2, 4)], 0.09, 0.028, "fur", sweep=(x * 0.1, 0.6, -0.8), lift=0.3, **kw)
        J, E, W_, H, Kn, Ho = (w.H(f"{q}_{s}") for q in ("upperarm", "forearm", "hand", "thigh", "shin", "foot"))
        A.tufts(w, "body", [E + (0, 0.06, 0), lerp(E, W_, 0.4) + (0, 0.05, 0), lerp(H, Kn, 0.5) + (x * 0.02, 0.09, 0), lerp(Kn, Ho, 0.4) + (0, 0.06, 0.02), Ho + (0, 0.05, 0.01)], 0.075, 0.022, "leg", sweep=(0, 0.6, -0.8), lift=0.35, **kw)
        A.tufts(w, "body", [fr(0.0, x * 0.11, 0.0), fr(-0.03, x * 0.105, -0.05), fr(-0.05, x * 0.09, 0.05), fr(0.03, x * 0.09, -0.08), fr(-0.06, x * 0.03, 0.1)], 0.075, 0.026, "mane", sweep=(x * 0.5, 0.8, -0.1), lift=0.4, **kw)
    for i, p in enumerate(curve([w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], 7)):
        for a in range(3):
            q = TAU * (a / 3 + i * 0.13)
            A.tufts(w, "body", [p + (math.sin(q) * 0.03, 0, math.cos(q) * 0.03)], 0.075 + 0.008 * i, 0.022, "mane", sweep=(0, 0.75, -0.65), lift=0.3, **kw)
    _ribbon(w, k, "wisp_1", 0.4, 4.6, 0.72, 0.08, 0.95, 0.12, 0.08)
    w.flow = {"fur": (0, 1, -0.35), "mane": (0, 0.8, -0.6), "head": (0, 1, -0.1), "leg": (0, 0.1, -1)}
    q = dict(patch=0.3, freq=80, clump=26)
    w.mats = {"fur": S.fur("#1f1d22", "#09080b", "#464350", seed=1, depth=0.006, **q), "mane": S.fur("#2c2732", "#100e13", "#5f586a", seed=2, depth=0.006, **q), "leg": S.fur("#1c1a1f", "#09080a", "#3c3a44", seed=3, depth=0.005, **q),
              "head": S.fur("#24222a", "#0b0a0d", "#524e5c", seed=4, clump=44, freq=120, depth=0.003), "muzzle": S.fur("#1d1b20", "#0a090b", "#45424c", seed=5, clump=55, freq=140, depth=0.0015),
              "paw": S.leather("#242126", "#0d0c0e", "#48444c", seed=6, scale=0.6), "nose": S.leather("#0f0d10", "#050505", "#343038", seed=7, scale=0.3), "gum": S.skin("#5a1c24", "#2a0a0d", "#8a3a40", seed=8), "tongue": S.skin("#9a4450", "#5a1c26", "#c47a80", seed=9),
              "ear": S.skin("#5a3a44", "#2a171e", "#7e5862", seed=10), "dark": _darkness}
    w.dens = [(fr(0.1, 0, 0), 0.19, 1.8)]


def _wisp(name, t, L, pose, R):
    from mathutils import Quaternion
    pose["wisp_1"] = (Quaternion((0, 1, 0), TAU * t / L), None)


_UPB = dict(neck=(-34, 0, 0), head=(-36, 0, 0), hips=(-10, 0, 0), upperarm_L=(8, 0, 0), upperarm_R=(8, 0, 0), tail_1=(-10, 0, 0))
WHE_SHOTS = X.pack({
    "Hit": X.HOUND_HIT, "Death": X.hound_death(-0.36), "Attack_Close": (0.75, 0.3, MH.BITE[1]),
    "Baleful_Stare": (1.2, 0.48, [(t if t == "H" else t * 0.96, p) for t, p in MH.GAZE[1]]),
    "Mournful_Bay": X.g(1.5, 0.5, (0.24, _p(neck=(14, 0, 0), head=(10, 0, 0), jaw=(2, 0, 0))), ("H", _p(jaw=(34, 0, 0), **_UPB)), (0.85, _p(jaw=(24, 0, 0), **{**_UPB, "head": (-40, 0, 6)})), (1.15, _p(jaw=(36, 0, 0), **{**_UPB, "head": (-36, 0, -6)}))),
    "Slink": (1.0, 0.4, MH.STALK[1]),
}, Idle=2.6, Walk=0.95, Run=0.55)


# ============================================================================================
# The Lesser Rakshasa: towering, ash-dark, tusked, in raw hides and bone
# ============================================================================================

RAK_BASE = {"spine": ("r", (14, 0, 0)), "chest": ("r", (10, 0, 0)), "neck": ("r", (-6, 0, 0)), "head": ("r", (-14, 0, 0)), "thigh_L": ("r", (-20, -7, 0)), "thigh_R": ("r", (-20, 7, 0)), "shin_L": ("r", (34, 0, 0)), "shin_R": ("r", (34, 0, 0)),
            "foot_L": ("r", (-14, 0, 0)), "foot_R": ("r", (-14, 0, 0)), "hips_loc": (0, 0.05, -0.08), "upperarm_L": ("a", (0.5, -0.15, -0.9)), "forearm_L": ("a", (0.12, -0.65, -0.8)), "upperarm_R": ("a", (-0.5, -0.15, -0.9)), "forearm_R": ("a", (-0.12, -0.65, -0.8))}


def rakshasa(w):
    k = 2.9 / 1.8
    b = w.part("body", k=0.055, tau=0.032)
    A.trunk(b, k, "skin", gaunt=0.45, muscle=1.15, width=1.4)
    b.ell((0, 0.055 * k, 1.43 * k), [a * k for a in (0.225, 0.13, 0.11)], bone="chest", mat="skin", k=0.05 * k)
    b.ell((0, -0.01 * k, 1.29 * k), [a * k for a in (0.225, 0.145, 0.15)], bone="chest", mat="skin", k=0.05 * k)
    b.ell((0, 0.0, 1.08 * k), [a * k for a in (0.165, 0.115, 0.13)], bone="spine", mat="skin", k=0.05 * k)
    for s, x in SIDES:
        b.ell((x * 0.105 * k, -0.125 * k, 1.36 * k), [a * k for a in (0.105, 0.04, 0.075)], axis=(x * 0.3, -1, 0.1), bone="chest", mat="skin", k=0.022 * k)
        b.cap((x * 0.05 * k, 0.04 * k, 1.54 * k), (x * 0.24 * k, 0.01 * k, 1.44 * k), 0.07 * k, 0.075 * k, bone=("chest", f"shoulder_{s}"), mat="skin", k=0.05 * k)
        for i in range(3):
            b.ell((x * 0.045 * k, -0.115 * k, (1.2 - 0.06 * i) * k), [a * k for a in (0.042, 0.018, 0.027)], bone="spine", mat="skin", k=0.012 * k)
    cl = ("#4a4030", "#d8ccae")
    for s, x in SIDES:
        A.arm(b, w, s, k, [a * k for a in (0.11, 0.078, 0.058)], "skin", muscle=1.25, knob=0.7)
        A.hand(b, w, s, 2.35, "dark", claw=0.12, curl=(20, 30, 24), spread=16, finger=1.18, fat=1.1, claw_col=cl, claw_r=0.0125)
        A.leg(b, w, s, k, [a * k for a in (0.14, 0.095, 0.062)], "skin", muscle=1.1, knob=0.6, shinmat="dark")
        A.foot(b, w, s, k * 1.22, "dark", w=1.2, claw=0.05, claw_col=cl)
        for i in range(3):                                                                              # cords in the neck and forearm
            b.cap((x * (0.03 + 0.02 * i) * k, -0.03 * k, 1.44 * k), (x * (0.025 + 0.012 * i) * k, (-0.05 + 0.02 * i) * k, 1.58 * k), 0.012 * k, 0.012 * k, bone=("chest", "neck"), mat="skin", k=0.012 * k)
    A.neck(b, (0, 0.0, 1.43 * k), (0, -0.06 * k, 1.62 * k), 0.085 * k, "skin", k=k)
    fr = Frame((0, -0.075 * k, 1.665 * k), (0, -1, -0.12), 1.5)
    hd = w.part("head", k=0.03, share=0.75, res=0.0062, tau=0.018)
    A.canine_head(hd, w, fr, "face", muzzle="face", nose="nose", ln=0.42, wide=1.22, jaw_open=26, brow=1.2, snarl=1.7, cheeks=1.15, tongue="tongue", teeth=1.15, tooth=("#8a7440", "#e2d2a2"), eye=0.0135, ears=dict(base=(-0.02, 0.112, 0.0), tip=(-0.06, 0.21, 0.035), w=0.036, mat="face", inner="dark", notch=0.5))
    for _, x in SIDES:
        fr.cap(hd, (0.12, x * 0.02, 0.082), (0.07, x * 0.1, 0.105), 0.021, 0.016, bone="head", mat="face", k=0.02)        # a shelf of brow
        fr.ell(hd, (0.175, x * 0.032, 0.012), (0.022, 0.024, 0.018), bone="head", mat="face", k=0.014)                  # flared nostrils
        fr.ell(hd, (0.196, x * 0.03, 0.006), (0.009, 0.012, 0.009), op="sub", bone=None, k=0.005)
        a = fr(0.13, x * 0.06, -0.075)
        spike(w.g, a, fr(0.21, x * 0.13, 0.09), 0.03, "jaw", ("#7e6a3c", "#eee2bd"), sides=6, steps=4, bend=(fr.f * 0.5 + fr.x * x * 0.8 - fr.u * 0.5) * 0.1)
        a = fr(0.15, x * 0.045, -0.02)
        spike(w.g, a, fr(0.165, x * 0.06, -0.12), 0.016, "head", ("#7e6a3c", "#eee2bd"), sides=5, steps=2, bend=fr.f * 0.02)
        spike(w.g, fr(0.03, x * 0.07, 0.11), fr(-0.04, x * 0.15, 0.27), 0.03, "head", ("#2c2620", "#8e8066"), sides=6, steps=4, bend=(fr.x * x + fr.f * 0.3) * 0.06)        # stub horns in the hair
    tg = curve([fr(0.1, 0, -0.055), fr(0.175, 0.005, -0.07), fr(0.21, 0.015, -0.14), fr(0.2, 0.03, -0.24), fr(0.215, 0.035, -0.33)], 8)
    tube(w.g, list(tg), [0.03, 0.034, 0.036, 0.034, 0.03, 0.026, 0.018, 0], "jaw", mat="tongue", n=6, flat=0.42, ref=tuple(fr.f), tip=True)
    # hair like a burnt thicket
    rng = np.random.default_rng(31)
    lk = []
    for p, o, a in crown(fr, None, 60, 31, lo=52, hi=308, z=(0.02, 0.12)):
        L, ph = rng.uniform(0.3, 0.62), rng.uniform(0, 6.28)
        f = math.cos(a) > 0.3
        p = p + o * 0.03
        pts = [p - o * 0.05, p + o * 0.07 + v3((0, 0, 0.05))]
        for q in (0.35, 0.7, 1.0):
            pts.append(p + o * (0.1 + 0.16 * q) + v3((0.05 * math.sin(ph + 5 * q), (0.12 if not f else 0.05) * q + 0.04 * math.cos(ph + 6 * q), 0.05 - L * q * (0.55 if f else 1))))
        lk.append((pts, rng.uniform(0.02, 0.034)))
    A.strands(w, lk, "head", "hair", n=3, res=5)
    lk = [([fr(0.12 - 0.02 * abs(i), i * 0.022, -0.15), fr(0.13 - 0.02 * abs(i), i * 0.028, -0.2), fr(0.1, i * 0.03, -0.27 - 0.03 * (i % 2))], 0.017) for i in range(-3, 4)]
    A.strands(w, lk, "jaw", "hair", n=3, res=4)
    # raw hides over the back and one shoulder
    pin = w.pin("body")
    rows = []
    for i, (y, z, hw) in enumerate(((-0.12, 1.5, 0.15), (0.02, 1.53, 0.2), (0.13, 1.46, 0.225), (0.16, 1.32, 0.215), (0.15, 1.16, 0.17), (0.13, 1.0, 0.12), (0.12, 0.86, 0.05))):
        rows.append([w.surface("body", ((0.03 + hw * q + 0.014 * math.sin(i * 2 + q * 5)) * k, (y + 0.1 - 0.05 * q * q) * k, (z + 0.02 * math.sin(q * 9 + i) - 0.03 * abs(q)) * k), out=0.028, reach=0.4)[0] for q in np.linspace(-1, 1, 8)])
    S.sheet(w.g, rows, pin, "hide", th=0.02, normal=lambda i, j: (0, 1, 0.3))
    kw = dict(rng=rng, steps=2, sides=3)
    for r in rows:
        for p in r[::2]:
            A.tufts(w, "body", [p], 0.13, 0.05, "hide", sweep=(0, 0.3, -1), lift=0.45, **kw)
    for sgn in (1, -1):                                                                                 # the paws of it, tied at the breast
        pts = curve([v3((sgn * 0.17 + 0.03, -0.02, 1.52)) * k, v3((sgn * 0.13, -0.17, 1.42)) * k, v3((sgn * 0.02, -0.23, 1.3)) * k, v3((sgn * -0.025, -0.24, 1.16)) * k], 6)
        tube(w.g, list(pts), [0.05, 0.058, 0.05, 0.045, 0.05, 0.02], pin, mat="hide", n=5, flat=0.4, ref=(0, 1, 0))
    rk = np.random.default_rng(4)
    rag = rk.uniform(0, 0.16, 18)
    A.skirt(w.g, [(z * k, a * k, f * k, c * k) for z, a, f, c in ((1.03, 0.18, 0.135, 0.13), (0.9, 0.24, 0.195, 0.18), (0.74, 0.27, 0.225, 0.2), (0.56, 0.28, 0.23, 0.21))], 18, A.hang(0.98 * k, 0.6 * k, 0.85), "hide2", rag=lambda j: float(rag[j]), wave=lambda i, j: 1 + 0.05 * (j % 2) * i, th=0.014)
    ring = belt(w, "body", 1.02 * k, 0.2 * k, "rope", th=0.018, n=19, rows=(0.0, 0.034), reach=0.2)
    # a belt of bones, a skull at the hip, a string of fingers
    bn = ("#8e7c58", "#e8dcbc")
    for i, p in enumerate(ring[:-1]):
        o = unit(v3((p[0], p[1], 0)))
        if i in (2, 16):
            continue
        L = 0.17 + 0.05 * (i * 7 % 3)
        q = p + o * 0.026
        tube(w.g, [q + v3((0, 0, 0.02)), q + v3((0, 0, 0.0)), q + v3((0, 0, -L * 0.5)), q - v3((0, 0, L - 0.02)), q - v3((0, 0, L))], [0.013, 0.02, 0.0115, 0.02, 0.012], "hips", mat="bone", n=5)
    for i, sc in ((2, 0.8), (16, 0.7)):
        o = unit(v3((ring[i][0], ring[i][1], 0)))
        f2 = Frame(ring[i] + o * 0.06 - v3((0, 0, 0.09)), tuple(o + v3((0, 0, -0.15))), sc)
        pt = w.part(f"skull{i}", k=0.01, share=0.13, res=0.006)
        f2.ell(pt, (0, 0, 0.03), (0.075, 0.09, 0.075), bone="hips", mat="bone")
        f2.cap(pt, (0.045, 0, -0.03), (0.05, 0, -0.06), 0.036, 0.028, bone="hips", mat="bone", k=0.02)
        for _, x in SIDES:
            f2.ell(pt, (0.078, x * 0.03, 0.012), (0.02, 0.022, 0.018), op="sub", bone=None, k=0.005)
            f2.ell(pt, (0.045, x * 0.05, -0.018), (0.014, 0.026, 0.01), bone="hips", mat="bone", k=0.01)
        f2.ell(pt, (0.085, 0, -0.026), (0.008, 0.02, 0.011), op="sub", bone=None, k=0.004)
    for i in range(13):
        t = math.radians(-64 + 128 * i / 12)
        q, n = w.surface("body", (math.sin(t) * 0.15 * k, -0.35 * k, (1.44 - 0.17 * math.cos(t)) * k), n=(math.sin(t) * 0.4, -1, 0), out=0.02, reach=0.5)
        spike(w.g, q + v3((0, 0, 0.02)), q + n * 0.02 - v3((0, 0, 0.075 + 0.02 * (i % 3))), 0.0135, "chest", bn, sides=4, steps=2)
    # pauldrons: a beast's jaw on one shoulder, horned plates on both
    for s, x in SIDES:
        J = w.H(f"upperarm_{s}")
        pt = w.part(f"pauldron_{s}", k=0.03, share=0.16, res=0.0085)
        B_ = f"shoulder_{s}"
        c = J + v3((x * 0.05, 0.0, 0.1))
        pt.ell(c, (0.16, 0.175, 0.075), axis=(0, 1, 0), up=(x * 0.5, 0, 1), bone=B_, mat="bone")
        pt.ell(c - v3((x * 0.02, 0, 0.055)), (0.15, 0.17, 0.07), axis=(0, 1, 0), up=(x * 0.5, 0, 1), op="sub", bone=None, k=0.01)
        for i in range(4):
            y = -0.12 + 0.08 * i
            pt.cap(c + v3((-x * 0.1, y, 0.06)), c + v3((x * 0.13, y * 1.05, -0.01)), 0.02, 0.016, bone=B_, mat="bone", k=0.018)
        for y, L in ((-0.09, 0.2), (0.0, 0.3), (0.09, 0.22)):
            spike(w.g, c + v3((x * 0.05, y, 0.055)), c + v3((x * (0.09 + L * 0.35), y * 1.5, 0.05 + L)), 0.036, B_, ("#8a7850", "#efe5c8"), sides=6, steps=4, bend=v3((x * 0.06, 0, 0)))
    b.displace = lambda Q: 0.011 * (fbm(Q * np.array([1, 1, 0.6], F), 17, 3, 6) - 0.5) * (Q[:, 2] > 0.1)
    w.flow = {"hide": (0, 0.1, -1), "hide2": (0, 0, -1)}
    w.mats = {"skin": S.skin("#47423e", "#1c1917", "#7a716a", vein="#5a2a26", vein_amt=0.5, wrinkle=0.8, seed=1, scale=1.4), "dark": S.skin("#33302d", "#131110", "#5e5751", seed=2, wrinkle=1.2, scale=1.3), "face": S.skin("#4d4641", "#1d1917", "#84786f", vein="#6a2c26", vein_amt=0.5, wrinkle=1.4, seed=3, scale=1.1, blush="#6a3028"),
              "nose": S.leather("#241c1a", "#0c0908", "#4a3c38", seed=4), "gum": S.skin("#6a1f20", "#300b0d", "#9a4642", seed=5, wrinkle=0.8), "tongue": S.skin("#8e2830", "#4a0f16", "#c25a5c", seed=6, wrinkle=0.5), "hair": S.hair("#241d1a", "#0a0807", "#5a4a3e", seed=7),
              "hide": S.fur("#5e4730", "#271a0f", "#96754f", seed=8, freq=48, depth=0.01), "hide2": S.leather("#4a3520", "#1e130a", "#78593a", seed=9), "rope": S.wood("#8a7750", "#43381f", "#b7a272", seed=10), "bone": S.bone("#cfc1a0", "#6e5d40", "#ece2c6", seed=11)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        sk = (mat == "skin") | (mat == "face")
        z = Q[:, 2] / k                                                                                 # war paint: ash bands and a hand's drag of red
        band = sk * (np.abs(((z + 0.03 * np.sin(Q[:, 0] * 8)) * 14) % 1.0 - 0.5) < 0.12) * (np.abs(Q[:, 0]) > 0.3 * k) * (fbm(Q, 12, 2, 8) > 0.42)
        rgb = blend(rgb, hexc("#b8aa92"), band * 0.55)
        d = Q - fr(0.1, 0, 0.05)
        st = (part == "head") * sstep(0.02, 0.012, np.abs(np.abs(d @ fr.x) - 0.09)) * ((d @ fr.f) > -0.1) * (fbm(Q, 20, 2, 9) > 0.35)
        rgb = blend(rgb, hexc("#7a1512"), st * 0.75)
        rgb = S.blood(rgb, Q, [tg[4], tg[6], fr(0.16, 0.04, -0.13), fr(0.16, -0.04, -0.13), (0.03, -0.3, 1.4 * k), (-0.06, -0.3, 1.3 * k)], 0.09, seed=1)
        return S.blood(rgb, Q, [w.T("hand_L"), w.T("hand_R")], 0.16, seed=2, amt=0.85), h
    w.paint = paint
    w.dens = [(fr(0.08, 0, 0), 0.3, 1.8), (w.T("hand_L"), 0.24, 1.0), (w.T("hand_R"), 0.24, 1.0)]


_CON = _a((-0.9, -0.35, 0.15), (-0.4, -0.5, 0.8), (0.9, -0.35, 0.15), (0.4, -0.5, 0.8))
RAK_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.85, 1.2, 1.2), "Impenetrable_Fog": X.breathe(1.35, 34),
    # Deceptive Strike: the left hand shows, the right one lands
    "Deceptive_Strike": X.g(1.15, 0.56, (0.22, _p({"upperarm_L": ("a", (0.7, 0.1, 0.75)), "forearm_L": ("a", (0.2, -0.3, 1)), "upperarm_R": ("a", (-0.4, 0.5, -0.7)), "forearm_R": ("a", (-0.3, 0.1, -0.9))}, chest=(-6, 0, 18), head=(-4, 0, -12), jaw=(18, 0, 0), hips_loc=(0, 0.06, 0))),
                              (0.4, _p({"upperarm_L": ("a", (0.35, -0.85, 0.35)), "forearm_L": ("a", (0.1, -0.7, 0.7)), "upperarm_R": ("a", (-0.5, 0.65, -0.55)), "forearm_R": ("a", (-0.4, 0.2, -0.8))}, chest=(4, 0, 26), spine=(4, 0, 10), head=(-4, 0, -18), hips_loc=(0, -0.04, -0.05))),
                              ("H", _p({"upperarm_R": ("a", (0.05, -1, 0.1)), "forearm_R": ("a", (0.25, -0.95, 0.25)), "upperarm_L": ("a", (0.6, 0.3, -0.6)), "forearm_L": ("a", (0.4, -0.3, -0.8))}, chest=(12, 0, -32), spine=(14, 0, -14), head=(-14, 0, 22), jaw=(34, 0, 0), hips_loc=(0, -0.24, -0.1), **X.step(1.2))),
                              (0.78, _p({"upperarm_R": ("a", (0.35, -0.8, 0.5)), "forearm_R": ("a", (0.6, -0.5, 0.7)), "upperarm_L": ("a", (0.6, 0.3, -0.6)), "forearm_L": ("a", (0.4, -0.3, -0.8))}, chest=(4, 0, -36), spine=(6, 0, -14), head=(-14, 0, 24), jaw=(28, 0, 0), hips_loc=(0, -0.2, -0.05), **X.step(1.0)))),
    # Illusory Allies: the hands draw shapes on the air, then fling them out
    "Illusory_Allies": X.g(1.5, 0.75, (0.25, _p(_a((-0.25, -0.8, -0.35), (0.45, -0.75, 0.35), (0.25, -0.8, -0.35), (-0.45, -0.75, 0.35)), spine=(6, 0, 0), chest=(6, 0, 0), head=(12, 0, 0), jaw=(6, 0, 0))),
                             (0.5, _p(_a((-0.4, -0.8, 0.0), (0.5, -0.6, 0.6), (0.4, -0.8, -0.5), (-0.5, -0.8, 0.1)), spine=(6, 0, 8), chest=(4, 0, 10), head=(10, 0, -8), jaw=(10, 0, 0))), ("H", _p(_CON, spine=(-8, 0, 0), chest=(-10, 0, 0), head=(-10, 0, 0), jaw=(32, 0, 0), hips_loc=(0, 0.0, 0.03))),
                             (1.1, _p(_CON, spine=(-8, 0, 6), chest=(-10, 0, 10), head=(-8, 0, -14), jaw=(28, 0, 0), hips_loc=(0, 0.0, 0.03)))),
}, Idle=3.6, Walk=1.4, Run=0.85)


# ============================================================================================
# The Corrupted Yaksha: a temple's guardian of the woods, gone to rot and root
# ============================================================================================

YAK_BASE = {"spine": ("r", (6, 0, 0)), "chest": ("r", (6, 0, 0)), "neck": ("r", (-2, 0, 0)), "head": ("r", (-6, 0, 4)), "thigh_L": ("r", (-10, -7, 0)), "thigh_R": ("r", (-10, 7, 0)), "shin_L": ("r", (18, 0, 0)), "shin_R": ("r", (18, 0, 0)), "foot_L": ("r", (-8, 0, 0)), "foot_R": ("r", (-8, 0, 0)),
            "hips_loc": (0, 0.02, -0.03), "upperarm_L": ("a", (0.6, -0.2, -0.8)), "forearm_L": ("a", (0.25, -0.75, -0.45)), "upperarm_R": ("a", (-0.6, -0.2, -0.8)), "forearm_R": ("a", (-0.25, -0.75, -0.45))}


def _bark(base, dark, light, seed, moss=0.0, rot=0.3):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        q = c.Q + c.G * (c.A / 5)[:, None] + 0.012 * (np.stack([fbm(c.P, 22, 2, seed + i) for i in range(3)], 1) - 0.5)
        d1, d2, cid = worley(q, 34, seed)
        crack = sstep(0.16, 0.02, d2 - d1)
        g = fbm(q, 120, 3, seed + 5)
        rgb = ramp(0.45 + (g - 0.5) * 1.5 + (cid - 0.5) * 0.4, dark, base, light)
        rgb = blend(rgb, dark * 0.45, crack * 0.85)
        r_ = sstep(0.6, 0.72, fbm(c.P, 7, 3, seed + 8)) * rot
        rgb = blend(rgb, hexc("#141410"), r_ * 1.4 * (0.5 + 0.5 * noise(c.P, 60, 3)))
        m = sstep(0.5, 0.75, fbm(c.P, 9, 3, seed + 9) * 0.7 + 0.45 * np.clip(c.N[:, 2], 0, 1)) * moss
        rgb = blend(rgb, ramp(noise(c.P, 130, seed), hexc("#1f2c10"), hexc("#445a24"), hexc("#74883e")), m)
        sap = crack * sstep(0.66, 0.78, fbm(c.P, 5, 2, seed + 11))
        rgb = blend(rgb, hexc("#7cff52"), sap)
        return rgb, 0.011 * sstep(0.0, 0.2, d2 - d1) + 0.004 * g + 0.004 * m, sap * 0.8
    return f


def yaksha(w):
    k = 1.95 / 1.8
    b = w.part("body", k=0.045, tau=0.025)
    A.trunk(b, k, "bark", muscle=0.3, width=1.22, belly=1.7)
    b.ell((0, -0.12 * k, 1.1 * k), [a * k for a in (0.165, 0.13, 0.15)], bone="spine", mat="bark", k=0.05)
    b.ell((0, -0.252 * k, 1.075 * k), (0.018, 0.022, 0.018), op="sub", bone=None, k=0.012)                          # a navel like a knothole
    for s, x in SIDES:
        A.arm(b, w, s, k, [a * k for a in (0.066, 0.046, 0.036)], "bark", muscle=0.45, knob=1.0)
        A.hand(b, w, s, 1.5, "bark", claw=0.075, curl=(14, 20, 18), spread=20, finger=1.4, fat=0.85, claw_col=("#33261a", "#6e5638"), claw_r=0.0088)
        A.leg(b, w, s, k, [a * k for a in (0.112, 0.082, 0.07)], "bark", muscle=0.45, knob=0.9)
        A.foot(b, w, s, k * 1.1, "bark", w=1.25, claw=None)
    A.neck(b, (0, 0.01, 1.43 * k), (0, -0.02, 1.6 * k), 0.07 * k, "bark", k=k)
    b.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 1, 0.35], F), 30, 3, 6) - 0.45)
    fr = Frame((0, -0.03 * k, 1.665 * k), (0, -1, -0.04), 1.26 * k)
    hd = w.part("head", k=0.022, share=0.8, res=0.0042, tau=0.014)
    A.human_head(hd, w, fr, "face", gum="gum", gaunt=0.35, brow=1.9, nose=1.0, chin=1.35, jaw_open=17, wide=1.24, socket=1.35, cheek=1.6, ears="human", tooth=("#5e5432", "#c2b684"), eye=0.0115, mouth_w=1.45, nose_w=1.9, brow_tilt=0.6, ear_len=1.5)
    for _, x in SIDES:
        spike(w.g, fr(0.085, x * 0.035, -0.095), fr(0.115, x * 0.055, -0.03), 0.0095, "jaw", ("#5e5432", "#cfc392"), sides=5, steps=3, bend=fr.f * 0.018)
        fr.chain(hd, [(0.0, x * 0.09, -0.03), (0.005, x * 0.098, -0.075), (0.0, x * 0.094, -0.11)], [0.012, 0.01, 0.013], "head", mat="face", k=0.008)                                # long lobes
        lathe(w.g, fr(0.0, x * 0.095, -0.15), tuple(fr.u), ((0, 0.003), (0.008, 0.016), (0.022, 0.02), (0.036, 0.008)), 7, "head", "gold")
    # the temple crown, tier on tier, and its flame
    base = fr(-0.012, 0, 0.082)
    q = fr.s
    lathe(w.g, base, tuple(fr.u - fr.f * 0.08), [(z * q, r * q) for z, r in ((-0.015, 0.104), (0.0, 0.116), (0.012, 0.116), (0.018, 0.102), (0.042, 0.1), (0.05, 0.108), (0.06, 0.106), (0.066, 0.084), (0.088, 0.08), (0.095, 0.087), (0.104, 0.084), (0.11, 0.06), (0.132, 0.054), (0.139, 0.06), (0.147, 0.042), (0.175, 0.026), (0.19, 0.03), (0.2, 0.014), (0.26, 0.002))], 12, "head", "gold")
    for t0, L, z in [(t, 0.085, 0.01) for t in (0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65)] + [(t, 0.05, 0.058) for t in (0.28, -0.28, 0.85, -0.85)]:
        r = 0.112 if z < 0.05 else 0.09
        o = fr.f * math.cos(t0) + fr.x * math.sin(t0)
        p = base + o * r * q + fr.u * z * q
        sd = np.cross(fr.u, o)
        S.sheet(w.g, [[p + sd * h_ * q + fr.u * z_ * q + o * (0.012 * math.sin(z_ * 30)) * q for h_ in (-hw, 0, hw)] for z_, hw in ((0, 0.02), (L * 0.35, 0.026), (L * 0.7, 0.014), (L, 0.001))], "head", "gold", th=0.007, normal=lambda i, j, o=o: o)
    # collar, armlets, belt: temple gold gone green
    for z, r0, th in ((1.42, 0.2, 0.013), (1.385, 0.2, 0.01)):
        pts = [w.surface("body", (math.sin(t) * 0.115 * k, -0.105 * k * math.cos(t) + 0.012, (z + 0.055 - 0.06 * max(0, math.cos(t))) * k), n=(math.sin(t), -math.cos(t), 0.55), out=0.008, reach=0.14)[0] for t in np.linspace(0, TAU, 21)]
        tube(w.g, pts, [th] * 21, "chest", mat="gold", n=5, cap1=False)
        if z > 1.4:
            for i in (0, 1, 2, 3, 17, 18, 19):
                p = pts[i + 0]
                S.dome(w.g, p + v3((0, -0.008, -0.03)), (0, -1, 0), (0, 0, 1), 0.02, 0.014, 0.01, "chest", glow=False, rim=6, mat="gold")
    for s, x in SIDES:
        for a_, b_, t, r in ((f"upperarm_{s}", f"forearm_{s}", 0.42, 0.062), (f"forearm_{s}", f"hand_{s}", 0.86, 0.045)):
            A0, B0 = w.H(a_), w.H(b_)
            d = unit(B0 - A0)
            lathe(w.g, lerp(A0, B0, t) - d * 0.022, tuple(d), ((0, r * k), (0.006, r * k * 1.16), (0.02, r * k * 1.04), (0.036, r * k * 1.16), (0.044, r * k)), 10, a_, "gold", cap=False)
    cloth_skirt(w, k, [(0.99, 0.165, 0.15, 0.125), (0.88, 0.2, 0.185, 0.16), (0.74, 0.215, 0.19, 0.18), (0.58, 0.225, 0.185, 0.185)], 20, "cloth", seed=3, rag=(0, 0.17), amt=0.6, z1=0.55, flute=0.05)
    belt(w, "body", 0.985 * k, 0.17 * k, "gold", th=0.015, rows=(0.0,), reach=0.15)
    # branches: from the shoulders, the elbows, the skull; roots from the feet; moss
    rng = np.random.default_rng(9)

    def branch(p, d, L, r, bone, depth=2):
        d = unit(d)
        m = p + d * L * 0.5 + v3(rng.normal(0, 0.1, 3)) * L
        e = m + unit(d + v3((0, 0, 0.35)) + v3(rng.normal(0, 0.25, 3))) * L * 0.5
        tube(w.g, [p - d * r, m, e], [r, r * 0.66, 0], bone, mat="bark", n=4 if depth > 1 else 3, tip=True)
        if depth:
            for q_ in (0.35, 0.68):
                branch(lerp(p, m, q_ * 1.4) if q_ < 0.5 else lerp(m, e, 0.35), d + v3(rng.normal(0, 0.75, 3)), L * 0.5, r * 0.5, bone, depth - 1)
        elif rng.uniform() < 0.8:                                                                       # a dead leaf
            o = unit(v3(rng.normal(0, 1, 3)))
            sd = unit(np.cross(o, d)) * 0.013
            w.g.quad(*w.g.verts([e - d * 0.02, e + sd + o * 0.018, e + o * 0.045, e - sd + o * 0.018], bone), mat="leaf")
            w.g.quad(*w.g.verts([e - d * 0.02, e - sd + o * 0.018, e + o * 0.045, e + sd + o * 0.018], bone), mat="leaf")
    for s, x in SIDES:
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        for p, d, L, r, bn in ((J + (x * 0.0, 0.04, 0.05), (x * 0.45, 0.35, 1), 0.36, 0.02, f"shoulder_{s}"), (J + (-x * 0.06, 0.05, 0.05), (x * 0.05, 0.6, 1), 0.27, 0.016, "chest"), (J + (x * 0.05, 0.0, 0.0), (x * 1, 0.25, 0.55), 0.24, 0.015, f"upperarm_{s}"), (E, (x * 0.6, 0.8, 0.5), 0.24, 0.015, f"forearm_{s}"), (lerp(E, W_, 0.5), (x * 0.9, 0.4, 0.5), 0.17, 0.011, f"forearm_{s}")):
            branch(w.surface("body", p, n=tuple(unit(d)), reach=0.15)[0], d, L, r, bn, 2 if L > 0.3 else 1)
        Ft = w.H(f"foot_{s}")
        for i in range(7):
            a = -0.6 + i * 0.75
            o = v3((math.sin(a) * x, -math.cos(a), 0))
            L = rng.uniform(0.14, 0.26) * (0.55 if o[0] * x < -0.3 else 1)
            p = v3((Ft[0], Ft[1] - 0.03, 0.055)) + o * 0.04
            pts = [p, p + o * L * 0.35 + v3((0, 0, -0.02)), p + o * L * 0.7 + v3((rng.normal(0, 0.03), rng.normal(0, 0.03), -0.036)), p + o * L + v3((rng.normal(0, 0.04), rng.normal(0, 0.04), -0.046))]
            tube(w.g, list(curve(pts, 5)), [0.03, 0.022, 0.016, 0.01, 0], f"foot_{s}", mat="bark", n=5, tip=True)
        A.tufts(w, "body", [J + (x * a_, b_, 0.06) for a_, b_ in ((-0.08, 0.0), (-0.04, 0.05), (0.0, -0.03), (0.03, 0.03), (-0.12, 0.05), (0.05, 0.0))], 0.055, 0.026, "moss", sweep=(x * 0.4, 0, -0.6), rng=rng, lift=0.45, sides=3)
    lk = []
    for p, o, a in crown(fr, None, 20, 9, lo=70, hi=290, z=(0.0, 0.05)):                                # hanging moss for hair
        L = rng.uniform(0.14, 0.32)
        lk.append(([p - o * 0.006, p + o * 0.03 - v3((0, 0, 0.03)), p + o * 0.045 + v3((rng.normal(0, 0.02), 0.02, -L * 0.6)), p + o * 0.04 + v3((rng.normal(0, 0.03), 0.03, -L))], 0.016))
    A.strands(w, lk, "head", "moss", n=3, res=4)
    lk = [([fr(0.07 - 0.012 * abs(i), i * 0.013, -0.128), fr(0.085 - 0.012 * abs(i), i * 0.016, -0.17), fr(0.07, i * 0.02, -0.22 - 0.02 * (i % 2))], 0.011) for i in range(-3, 4)]
    A.strands(w, lk, "jaw", "moss", n=3, res=4)
    w.mats = {"bark": _bark("#5a4530", "#21170e", "#8f7350", 1, moss=0.75), "face": _bark("#64503a", "#271c11", "#9c8060", 2, moss=0.3, rot=0.15), "gum": S.skin("#2a2a14", "#0e0f06", "#4c4c24", seed=3), "moss": S.fur("#465a28", "#1c2810", "#76893f", seed=4, freq=90, depth=0.004), "leaf": S.leather("#6e5a26", "#3a2a10", "#a08a40", seed=5, scale=0.5),
              "gold": S.metal("#8f7834", "#3a2e12", "#d2b968", rust="#48604e", rust_amt=0.34, seed=6), "cloth": S.cloth("#5a3324", "#26130c", "#8a5a40", seed=7, weave=260, fold=0.8, wear="#6a6a34", stain="#1a2408", stain_amt=0.6)}
    w.flow = {"bark": (0, 0, -1)}
    w.dens = [(fr(0.03, 0, 0), 0.18, 1.8)]


YAK_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claws(1.0, 0.55, 1.0),
    # Strangling Roots: both hands thrust at the earth, then wrench upwards, fists closing
    "Strangling_Roots": X.g(1.4, 0.7, (0.32, _p(_a((-0.3, -0.6, -0.9), (-0.05, -0.35, -1), (0.3, -0.6, -0.9), (0.05, -0.35, -1)), spine=(26, 0, 0), chest=(16, 0, 0), head=(-10, 0, 0), hips_loc=(0, 0.02, -0.12), **X.crouch(0.6))), (0.48, _p(_a((-0.3, -0.65, -0.85), (0.1, -0.45, -0.95), (0.3, -0.65, -0.85), (-0.1, -0.45, -0.95)), hand_L=(40, 0, 0), hand_R=(40, 0, 0), spine=(26, 0, 0), chest=(16, 0, 0), head=(-10, 0, 0), hips_loc=(0, 0.02, -0.12), **X.crouch(0.6))),
                              ("H", _p(_a((-0.5, -0.8, 0.3), (0.1, -0.5, 1), (0.5, -0.8, 0.3), (-0.1, -0.5, 1)), hand_L=(40, 0, 0), hand_R=(40, 0, 0), spine=(-8, 0, 0), chest=(-8, 0, 0), head=(-6, 0, 0), jaw=(28, 0, 0), hips_loc=(0, 0.02, 0.03))), (1.0, _p(_a((-0.45, -0.8, 0.35), (0.25, -0.4, 1), (0.45, -0.8, 0.35), (-0.25, -0.4, 1)), hand_L=(46, 0, 0), hand_R=(46, 0, 0), spine=(-6, 0, 5), chest=(-6, 0, 6), jaw=(24, 0, 0)))),
    "Root_Surge": X.slam(1.2, 0.14),
    # Through the Trees: the arms rise into boughs, it stands dead still, and sinks away
    "Through_the_Trees": X.g(1.6, 0.8, (0.35, _p(_a((-0.7, 0.1, 0.7), (-0.35, -0.1, 1), (0.7, 0.1, 0.7), (0.35, -0.1, 1)), spine=(-8, 0, 0), chest=(-6, 0, 0), head=(-14, 0, 0))), ("H", _p(_a((-0.8, 0.15, 0.65), (-0.6, 0.1, 0.9), (0.55, 0.1, 0.85), (0.2, -0.1, 1)), spine=(-8, 6, 0), chest=(-6, 6, 0), head=(-16, 8, 0), hips_loc=(0, 0.04, -0.06), **X.crouch(0.3))), (1.15, _p(_a((-0.8, 0.15, 0.6), (-0.6, 0.1, 0.9), (0.6, 0.1, 0.8), (0.3, -0.1, 1)), spine=(-4, -5, 0), chest=(-4, -5, 0), head=(-12, -8, 0), hips_loc=(0, 0.06, -0.12), **X.crouch(0.6)))),
}, Idle=4.0, Walk=1.5, Run=0.95)


# ============================================================================================
# The Shambler: a heaving mass that swallowed something bright
# ============================================================================================

SHA_BASE = {"spine": ("r", (10, 0, 0)), "chest": ("r", (6, 0, 0)), "head": ("r", (-10, 0, 0)), "upperarm_L": ("a", (0.85, -0.25, -0.65)), "forearm_L": ("a", (0.3, -0.5, -0.9)), "upperarm_R": ("a", (-0.85, -0.25, -0.65)), "forearm_R": ("a", (-0.3, -0.5, -0.9)), "thigh_L": ("r", (-6, 0, 0)), "thigh_R": ("r", (-6, 0, 0)), "shin_L": ("r", (12, 0, 0)), "shin_R": ("r", (12, 0, 0)), "foot_L": ("r", (-6, 0, 0)), "foot_R": ("r", (-6, 0, 0))}


def _hide(base, dark, light, seed, lit=1.0):
    """A wet, stretched hide with something alight behind it: green in the thin places, violet in the deep."""
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        W = c.P + 0.09 * (np.stack([fbm(c.P, 5, 2, seed + i) for i in range(3)], 1) - 0.5)
        d1, d2, cid = worley(W, 6.5, seed)
        g, fine = fbm(c.P, 26, 3, seed + 4), noise(c.P, 150, seed + 5)
        rgb = ramp(0.45 + (g - 0.5) * 1.5 + (fine - 0.5) * 0.3, dark, base, light)
        vein = sstep(0.055, 0.01, d2 - d1) * sstep(0.35, 0.55, fbm(c.P, 3, 2, seed + 6))
        glow = sstep(0.34, 0.06, d1) * sstep(0.42, 0.66, fbm(c.P, 2.4, 2, seed + 7)) * lit
        hue = sstep(0.4, 0.6, noise(c.P, 1.9, seed + 8))[:, None]
        hot = hexc("#4dffa0") * hue + hexc("#a85cff") * (1 - hue)
        e = np.clip(glow * (0.55 + 0.7 * noise(c.P, 38, seed + 9)) + vein * 0.55 * lit, 0, 1)
        rgb = rgb * (1 - e[:, None] * 0.9) + hot * e[:, None] * 0.9
        pore = sstep(0.72, 0.8, noise(c.P, 55, seed + 12))
        return blend(rgb, dark * 0.6, pore * 0.6), 0.012 * g + 0.006 * vein - 0.004 * pore + 0.01 * glow, e * 0.75
    return f


def shambler(w):
    k = 2.5 / 1.8
    b = w.part("body", k=0.11, tau=0.07, share=1.0)
    H = dict(mat="hide")
    b.ell((0, 0.0, 1.12), (0.5, 0.42, 0.38), bone="hips", **H)
    b.ell((0, -0.1, 1.42), (0.62, 0.52, 0.46), bone="spine", **H)
    b.ell((0, 0.02, 1.85), (0.6, 0.45, 0.42), bone="chest", **H)
    b.ell((0.34, 0.02, 2.08), (0.36, 0.33, 0.29), bone=("chest", "shoulder_L"), **H)                       # lopsided: a great swelling on one shoulder
    b.ell((0.2, 0.3, 1.95), (0.32, 0.26, 0.3), bone="chest", mat="fold", k=0.06)
    b.ell((-0.36, 0.05, 1.88), (0.28, 0.3, 0.3), bone=("chest", "shoulder_R"), **H)
    b.ell((-0.38, -0.2, 1.48), (0.26, 0.24, 0.25), bone="spine", mat="fold", k=0.05)
    b.ell((0.2, -0.42, 1.2), (0.32, 0.22, 0.25), bone=("spine", "hips"), mat="fold", k=0.05)
    b.ell((-0.18, 0.34, 1.35), (0.33, 0.24, 0.3), bone="spine", mat="fold", k=0.06)
    rng = np.random.default_rng(6)
    for z, a0, rx, ry, bn, th in ((1.62, 0.1, 0.63, 0.53, "spine", 0.06), (1.36, -0.15, 0.65, 0.56, "spine", 0.075), (1.12, 0.2, 0.56, 0.48, "hips", 0.07), (0.92, 0.0, 0.47, 0.4, "hips", 0.055)):          # rolls of it, sagging
        b.chain([(math.sin(t) * rx, -math.cos(t) * ry - 0.02, z - 0.07 * math.cos(t) + a0 * math.sin(t) * 0.5 + rng.normal(0, 0.02)) for t in np.linspace(-1.9, 1.9, 9)], [th * q for q in (0.5, 0.8, 1, 1.1, 1.15, 1.1, 1, 0.8, 0.5)], bn, mat="fold", k=0.045)
    for i in range(16):                                                                                  # boils
        t, z = rng.uniform(0, TAU), rng.uniform(1.0, 2.2)
        q, n = w.surface("body", (math.sin(t) * 0.62, -math.cos(t) * 0.55, z), n=(math.sin(t), -math.cos(t), 0), reach=0.5)
        r = rng.uniform(0.04, 0.09)
        b.ell(q, (r, r, r * 0.85), axis=tuple(n), bone="spine" if z < 1.65 else "chest", mat="boil", k=0.025)
    for s, x in SIDES:
        J, E, W_, T_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}"), w.T(f"hand_{s}")
        big = 1.22 if s == "L" else 1.0
        b.cap(J + (x * 0.12, 0, 0.0), E, 0.2 * big, 0.145 * big, bone=(f"shoulder_{s}", f"upperarm_{s}"), k=0.09, **H)
        b.cap(E, W_, 0.145 * big, 0.17 * big, bone=(f"forearm_{s}", f"forearm_{s}"), k=0.07, mat="fold")
        for t, r in ((0.25, 0.165), (0.6, 0.18), (0.92, 0.185)):
            b.ell(lerp(E, W_, t) + (x * 0.02, 0.03, 0), (r * big, r * big * 0.95, 0.06), axis=(1, 0, 0), up=tuple(W_ - E), bone=f"forearm_{s}", mat="fold", k=0.035)
        d = unit(T_ - W_)
        b.ell(lerp(W_, T_, 0.35), (0.16 * big, 0.17 * big, 0.12 * big), axis=(0, 1, 0), up=tuple(d), bone=f"hand_{s}", k=0.05, **H)
        for i in range(4):                                                                              # sausage fingers, half melted together
            o = v3((0, -0.12 + 0.075 * i, 0)) * big
            p = lerp(W_, T_, 0.6) + o
            b.chain([p, p + d * 0.12 * big + o * 0.25, p + unit(d + v3((-x * 0.45, 0, 0))) * (0.21 + 0.03 * (i in (1, 2))) * big + o * 0.3], [0.06 * big, 0.055 * big, 0.034 * big], f"hand_{s}", mat="fold", k=0.02)
            e = p + unit(d + v3((-x * 0.45, 0, 0))) * 0.23 * big + o * 0.3
            spike(w.g, e, e + unit(d + v3((-x * 0.5, -0.1, 0))) * 0.085, 0.022, f"hand_{s}", ("#1c1622", "#6a5c78"), sides=5, steps=2)
        Hp, Kn, Ft = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}")
        off = v3((x * 0.13, 0, 0))
        b.cap(Hp + off * 0.8, Kn + off, 0.26, 0.205, bone=("hips", f"thigh_{s}"), k=0.08, **H)
        b.cap(Kn + off, Ft + off + (0, 0, 0.06), 0.2, 0.19, bone=(f"shin_{s}", f"shin_{s}"), k=0.05, mat="fold")
        for t in (0.35, 0.75):
            c = lerp(Kn, Ft, t) + off
            b.chain([c + v3((math.sin(a) * 0.19, -math.cos(a) * 0.19, 0.02 * math.sin(3 * a))) for a in np.linspace(0, TAU, 9)], [0.042] * 9, f"shin_{s}", mat="fold", k=0.03)
        b.ell(Ft + off + (0, -0.05, 0.03), (0.2, 0.25, 0.1), bone=(f"shin_{s}", f"foot_{s}"), k=0.05, **H)
        for i in range(3):
            q = Ft + off + v3(((i - 1) * 0.115, -0.25 + 0.03 * abs(i - 1), -0.02))
            b.ell(q, (0.058, 0.07, 0.05), bone=f"foot_{s}", mat="fold", k=0.025)
            spike(w.g, q + v3((0, -0.045, 0.01)), q + v3((0, -0.12, -0.015)), 0.026, f"foot_{s}", ("#1c1622", "#6a5c78"), sides=5, steps=2)
    # the head: hardly one. A maw, and too many eyes
    fr = Frame((0, -0.27, 2.27), (0, -1, -0.12), 2.6)
    b.ell((0, -0.13, 2.24), (0.29, 0.29, 0.25), bone=("chest", "head"), **H)
    hd = w.part("head", k=0.03, share=0.6, res=0.0075, tau=0.03)
    fr.ell(hd, (-0.01, 0, 0.0), (0.098, 0.102, 0.086), bone="head", mat="hide")
    fr.cap(hd, (0.07, -0.05, 0.034), (0.074, 0.055, 0.04), 0.024, 0.02, bone="head", mat="fold", k=0.05)
    fr.ell(hd, (0.02, 0, -0.075), (0.092, 0.085, 0.042), bone="jaw", mat="fold", k=0.03)
    fr.ell(hd, (0.085, 0, -0.045), (0.06, 0.077, 0.019), op="sub", bone=None, k=0.02)
    fr.ell(hd, (0.03, 0, -0.046), (0.055, 0.066, 0.016), bone="head", mat="maw", k=0.004)
    for i in range(9):
        a = math.radians(-62 + 15.5 * i)
        for up_, bn, z in ((-1, "head", -0.03), (1, "jaw", -0.066)):
            if (i * 5 + up_) % 7 == 0:
                continue
            p = fr(-0.005 + math.cos(a) * 0.098, math.sin(a) * 0.08, z)
            spike(w.g, p - fr.u * up_ * 0.02, p + fr.u * up_ * (0.03 + 0.017 * ((i * 3) % 4) / 3) * 2.2 + fr.f * 0.012, 0.0165, bn, ("#4a4030", "#d6ccae"), sides=4, steps=2)
    for d, y, z, r in ((0.082, 0.042, 0.02, 0.0135), (0.086, -0.036, 0.012, 0.0115), (0.078, 0.004, 0.048, 0.0078), (0.066, -0.072, 0.03, 0.007), (0.06, 0.078, 0.005, 0.0062), (0.066, 0.064, 0.05, 0.0058)):
        o = unit(fr.f + fr.x * y * 6 + fr.u * z * 4)
        q, n = w.surface("head", fr(d, y, z), n=tuple(o), out=0.0, reach=0.2)
        S.dome(w.g, q - n * 0.004, n, fr.u, r * 2.6 * 0.85, r * 2.6, r * 1.5, "head")
    # ropes of slime off the arms and belly, things that didn't quite go down
    for i in range(16):
        s, x = SIDES[i % 2]
        E, W_ = w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        p = lerp(E, W_, rng.uniform(0, 1)) + (rng.normal(0, 0.05), rng.normal(0, 0.08), -0.08) if i < 9 else v3((rng.uniform(-0.45, 0.45), -0.42, rng.uniform(1.05, 1.3)))
        q, n = w.surface("body", p, reach=0.4)
        L = rng.uniform(0.12, 0.3)
        tube(w.g, [q + v3((0, 0, 0.03)) - n * 0.02, q + n * 0.012 - v3((0, 0, L * 0.4)), q + n * 0.012 - v3((0, 0, L * 0.75)), q + n * 0.01 - v3((0, 0, L))], [0.03, 0.011, 0.018, 0], w.pin("body")(q), mat="slime", n=5, tip=True)
    for p, d, L in (((-0.3, 0.5, 1.95), (-0.4, 1, 0.8), 0.34), ((0.45, -0.3, 1.5), (0.9, -0.6, 0.2), 0.24), ((-0.55, -0.1, 1.25), (-1, -0.1, 0.25), 0.26), ((0.1, 0.6, 1.5), (0.2, 1, 0.1), 0.27)):                                    # bones it hasn't finished with
        q, n = w.surface("body", p, reach=0.5)
        d = unit(d)
        tube(w.g, [q - d * 0.08, q + d * L * 0.4, q + d * L * 0.85, q + d * L * 0.95, q + d * L], [0.026, 0.021, 0.024, 0.04, 0.026], w.pin("body")(q), mat="bone", n=6)
    b.displace = lambda Q: 0.03 * (fbm(Q, 7, 3, 6) - 0.5) * sstep(0.02, 0.2, Q[:, 2])
    w.mats = {"hide": _hide("#2e243c", "#0f0b16", "#5a4c6c", 1), "fold": _hide("#3a2c48", "#160f1f", "#6a5678", 2, lit=0.75), "boil": _hide("#5a4468", "#241830", "#a088b0", 3, lit=1.6), "maw": S.skin("#4a1838", "#1a0614", "#8a3a68", seed=4), "slime": lambda c: (ramp(noise(c.P, 40, 5), hexc("#1c5a3a"), hexc("#3fae70"), hexc("#a0f0b4")), 0 * c.A, 0.35 * np.ones(len(c.P), F)), "bone": S.bone("#b8ac8c", "#5a4c38", "#ddd2b2", seed=6)}
    w.dens = [(fr(0.05, 0, 0), 0.34, 1.6)]


SHA_SHOTS = X.pack({"Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.grab(1.1, low=0.05, twist=0.6)}, Idle=4.0, Walk=1.9, Run=1.2)


# ============================================================================================
# The Red Monarch: king of the redcaps, in iron, ermine and what drips from his crown
# ============================================================================================

RMO_BASE = {"spine": ("r", (8, 0, 0)), "chest": ("r", (4, 0, 0)), "neck": ("r", (-6, 0, 0)), "head": ("r", (-4, 0, 0)), "thigh_L": ("r", (-8, -5, 0)), "thigh_R": ("r", (-8, 5, 0)), "shin_L": ("r", (14, 0, 0)), "shin_R": ("r", (14, 0, 0)), "foot_L": ("r", (-6, 0, 0)), "foot_R": ("r", (-6, 0, 0))}
RMO_HOLD = {"upperarm_R": ("a", (-0.45, -0.25, -0.85)), "forearm_R": ("a", (-0.2, -1, 0.12)), "hand_R": ("r", (0, 0, 0))}
_RL = {"upperarm_L": ("a", (0.45, -0.05, -0.9)), "forearm_L": ("a", (0.1, -0.6, -0.8))}


def monarch(w):
    k = 1.72 / 1.8
    b = person(w, k, "robe", r=[a * k for a in (0.076, 0.056, 0.048)], muscle=0.45, width=1.22, belly=0.6, hand=1.32, legr=[a * k for a in (0.1, 0.075, 0.062)], legmat="robe", knob=0.2, skin="iron",
               curl=dict(R=(66, 84, 50), L=(26, 34, 26)), spread=7, finger=1.05, fat=1.4, claw=0.03, claw_col=("#2e2f34", "#9a9ca0"), claw_r=0.0105, boot=0.7, bootmat="iron")
    b.ell((0, 0.055 * k, 1.4 * k), [a * k for a in (0.19, 0.1, 0.1)], bone="chest", mat="robe", k=0.04)
    for s, x in SIDES:                                                                                   # iron boots, greaves, gauntlets: plate on plate
        Kn, Ft, E, W_ = w.H(f"shin_{s}"), w.H(f"foot_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        b.ell(Ft + v3((0, -0.02, 0.02)), (0.075, 0.09, 0.066), bone=(f"shin_{s}", f"foot_{s}"), mat="iron", k=0.012)
        b.ell(Ft + v3((0, -0.11, -0.03)), (0.07, 0.09, 0.05), bone=f"foot_{s}", mat="iron", k=0.012)
        d = unit(Ft - Kn)
        L = float(np.linalg.norm(Ft - Kn))
        lathe(w.g, Kn + d * L * 0.12, tuple(d), [(t * L, r * k) for t, r in ((0, 0.088), (0.02, 0.1), (0.07, 0.092), (0.42, 0.082), (0.46, 0.09), (0.5, 0.08), (0.74, 0.078), (0.79, 0.092))], 11, f"shin_{s}", "iron", ref=(0, -1, 0), cap=False)
        spike(w.g, Kn + v3((0, -0.05, 0)), Kn + v3((x * 0.01, -0.15, 0.045)), 0.03, f"shin_{s}", None, mat="iron", sides=5, steps=2)
        for i in range(4):                                                                             # hobnails and a toe spike
            q, n = w.surface("body", Ft + v3((x * 0.06, -0.02 - 0.035 * i, 0.03)))
            S.dome(w.g, q - n * 0.002, n, (0, 0, 1), 0.009, 0.009, 0.008, f"foot_{s}", glow=False, rim=5, colour="#8e9094")
        spike(w.g, Ft + v3((0, -0.17, -0.035)), Ft + v3((0, -0.265, -0.02)), 0.022, f"foot_{s}", None, mat="iron", sides=5, steps=2, bend=v3((0, 0, 0.012)))
        d = unit(W_ - E)
        L = float(np.linalg.norm(W_ - E))
        lathe(w.g, E + d * L * 0.3, tuple(d), [(t * L, r * k) for t, r in ((0, 0.082), (0.03, 0.094), (0.08, 0.078), (0.35, 0.062), (0.4, 0.07), (0.44, 0.06), (0.66, 0.056), (0.71, 0.066))], 11, f"forearm_{s}", "iron", ref=(0, -1, 0), cap=False)
    A.neck(b, (0, 0.02, 1.43 * k), (0, -0.02, 1.6 * k), 0.064 * k, "skin", k=k)
    fr = Frame((0, -0.035 * k, 1.665 * k), (0, -1, -0.05), 1.32 * k)
    hd = w.part("head", k=0.022, share=0.8, res=0.0041, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.9, brow=2.0, nose=1.6, hook=1.5, chin=1.5, jaw_open=17, wide=1.12, socket=1.25, cheek=1.35, ears="point", ear_len=2.2, tooth=("#7a6426", "#dccb84"), teeth="needles", eye=0.0095, mouth_w=1.42, nose_w=1.3, long=1.04, brow_tilt=1.1, tooth_len=1.7)
    # the crown: iron-dark gold, its points driven through a cap that never dries
    c = w.part("cap", k=0.024, share=0.32, res=0.006)
    fr.ell(c, (-0.015, 0, 0.09), (0.098, 0.115, 0.066), tilt=(1, 0, 0.12), bone="head", mat="cap", k=0.02)
    fr.chain(c, [(-0.01, 0, 0.12), (-0.03, 0.015, 0.2), (-0.075, 0.05, 0.255), (-0.135, 0.09, 0.24), (-0.165, 0.115, 0.17)], [0.088, 0.068, 0.047, 0.031, 0.02], "head", mat="cap", k=0.03)
    for i in range(4):
        fr.chain(c, [(0.075 - 0.03 * i, 0.075, 0.12 + 0.022 * i), (0.07 - 0.03 * i, 0.0, 0.135 + 0.024 * i), (0.06 - 0.03 * i, -0.075, 0.12 + 0.02 * i)], [0.009, 0.013, 0.009], "head", mat="cap", k=0.016)
    c.displace = lambda Q: 0.007 * (fbm(Q, 26, 3, 5) - 0.5)
    q = fr.s
    base, ax = fr(-0.012, 0, 0.052), unit(fr.u + fr.f * 0.1)
    lathe(w.g, base, tuple(ax), [(z * q, r * q) for z, r in ((0, 0.108), (0.004, 0.119), (0.012, 0.12), (0.016, 0.112), (0.034, 0.112), (0.038, 0.121), (0.047, 0.12), (0.051, 0.108))], 16, "head", "gold", ref=tuple(fr.f), cap=False)
    for i in range(8):
        t = TAU * i / 8
        o = fr.f * math.cos(t) + fr.x * math.sin(t)
        p = base + ax * 0.046 * q + o * 0.115 * q
        L = (0.115 if i % 2 == 0 else 0.075) * q
        spike(w.g, p, p + (ax + o * 0.28) * L, 0.021 * q, "head", None, mat="gold", sides=4, steps=2, bend=o * 0.012, flat=0.55, ref=tuple(o))
        S.dome(w.g, base + ax * 0.026 * q + o * 0.112 * q, o, ax, 0.011 * q, 0.011 * q, 0.009 * q, "head", glow=False, rim=6, colour="#8c0c14" if i % 2 == 0 else "#d8c9a0")
    for i in range(9):                                                                                   # the drip
        t = math.radians(-80 + 20 * i + 6 * math.sin(i * 5))
        p = base + (fr.f * math.cos(t) + fr.x * math.sin(t)) * 0.118 * q + ax * 0.004
        spike(w.g, p, p - v3((0, 0, 0.03 + 0.035 * (i * 3 % 4) / 3)), 0.0072, "head", ("#5e0b0b", "#8c1210"), sides=4, steps=2)
    rng = np.random.default_rng(12)
    lk = []
    for p, o, a in crown(fr, None, 26, 5, lo=70, hi=290, z=(0.02, 0.05)):
        L = rng.uniform(0.2, 0.36)
        lk.append(([p - o * 0.005, p + o * 0.025 - v3((0, 0, 0.04)), p + o * 0.045 + v3((rng.normal(0, 0.015), 0.02, -L * 0.6)), p + o * 0.04 + v3((rng.normal(0, 0.025), 0.03, -L))], 0.016))
    A.strands(w, lk, "head", "hair", n=3, res=4)
    lk = []
    for i in range(17):                                                                                 # the beard, plaited to the belt
        x = (i - 8) / 8
        p = fr(0.072 - 0.045 * abs(x), x * 0.062, -0.125 + 0.05 * abs(x))
        L = 0.36 - 0.2 * abs(x) + rng.uniform(-0.03, 0.03)
        lk.append(([p + v3((0, 0.006, 0.012)), p + v3((x * 0.012, -0.025, -0.04)), p + v3((-x * 0.01, -0.035, -L * 0.55)), p + v3((-x * 0.035, -0.02, -L))], 0.0145))
    A.strands(w, lk, "jaw", "hair", n=3, res=5)
    for _, x in SIDES:
        for i in range(5):
            p = fr(0.096 - 0.009 * i, x * (0.012 + 0.013 * i), 0.034 + 0.003 * i)
            spike(w.g, p, p + (fr.f * 0.6 + fr.x * x * (0.5 + 0.3 * i) + fr.u * 0.55) * 0.028, 0.0052, "head", ("#8c8a80", "#cac8ba"), sides=3)
        A.strands(w, [([fr(0.1, x * 0.01, -0.052), fr(0.105, x * 0.04, -0.066), fr(0.08, x * 0.07, -0.1), fr(0.075, x * 0.075, -0.15)], 0.0105)], "head", "hair", n=3, res=5)
    # robes to the shin, open before; the cloak from the shoulders to the ground, ermine at the neck
    cloth_skirt(w, k, [(1.0, 0.165, 0.14, 0.13), (0.86, 0.2, 0.17, 0.165), (0.66, 0.235, 0.2, 0.19), (0.44, 0.26, 0.22, 0.21), (0.27, 0.275, 0.235, 0.225)], 22, "robe", seed=5, rag=(0, 0.1), amt=0.65, z1=0.3, flute=0.05, lo=12, hi=348)
    rag = rng.uniform(0, 0.12, 16)

    def cw(p):
        z = p[2] / k
        if z > 1.05:
            t = float(np.clip((z - 1.05) / 0.3, 0, 1))
            return {"chest": t, "spine": 1 - t}
        t = float(np.clip((1.05 - z) / 1.0, 0, 1))
        h_ = float(np.clip(0.5 + p[0] / 0.3, 0, 1))
        return {"spine": 0.35 * (1 - t), "hips": 0.65 * (1 - t) + 0.45 * t, "thigh_L": 0.55 * t * h_, "thigh_R": 0.55 * t * (1 - h_)}
    A.skirt(w.g, [(z * k, a * k, f * k, c_ * k) for z, a, f, c_ in ((1.47, 0.18, 0.05, 0.115), (1.38, 0.265, 0.08, 0.17), (1.15, 0.29, 0.1, 0.205), (0.85, 0.315, 0.12, 0.24), (0.5, 0.345, 0.14, 0.285), (0.2, 0.37, 0.16, 0.33), (0.035, 0.385, 0.17, 0.36))], 16, cw, "cloak", rag=lambda j: float(rag[j]), wave=lambda i, j: 1 + 0.018 * i * (1 if j % 2 else -1), th=0.012, lo=72, hi=288)
    er = w.part("ermine", k=0.03, share=0.2, res=0.0075)
    er.chain([(math.sin(t) * 0.155 * k, (0.015 - math.cos(t) * 0.1) * k, (1.468 - 0.075 * max(0, math.cos(t)) ** 2) * k) for t in np.linspace(0, TAU, 15)], [0.05 * k] * 15, "chest", mat="ermine", k=0.03)
    er.chain([(math.sin(t) * 0.215 * k, (0.02 - math.cos(t) * 0.125) * k, (1.425 - 0.085 * max(0, math.cos(t)) ** 2) * k) for t in np.linspace(0, TAU, 15)], [0.045 * k] * 15, "chest", mat="ermine", k=0.03)
    er.displace = lambda Q: 0.012 * (fbm(Q, 40, 2, 5) - 0.4)
    for r, z, n in ((0.2, 1.47, 16), (0.27, 1.41, 22)):
        for i in range(n):
            t = TAU * (i + 0.5) / n
            A.tufts(w, "ermine", [(math.sin(t) * r * k, (0.02 - math.cos(t) * r * 0.62) * k, (z - 0.09 * max(0, math.cos(t)) ** 2) * k)], 0.042, 0.02, "ermine", sweep=(math.sin(t) * 0.6, -math.cos(t) * 0.6, -1), rng=rng, lift=0.3, sides=3)
    ring = belt(w, "body", 1.0 * k, 0.17 * k, "leather", th=0.017, rows=(0.0, 0.02), reach=0.12)
    S.dome(w.g, ring[0] + v3((0, -0.014, 0.01)), (0, -1, 0), (0, 0, 1), 0.038, 0.038, 0.018, "hips", glow=False, rim=8, mat="gold")
    for i in (2, 4, 12, 14):                                                                            # caps of the ones before him
        p = ring[i] + v3((0, 0, -0.012))
        o = unit(v3((p[0], p[1], 0)))
        tube(w.g, [p + o * 0.012, p + o * 0.02 - v3((0, 0, 0.05)), p + o * 0.022 - v3((0, 0, 0.11)), p + o * 0.016 - v3((0, 0, 0.16))], [0.012, 0.034, 0.026, 0], "hips", mat="cap", n=6, flat=0.6, tip=True, ref=tuple(o))
    for i in range(7):                                                                                   # a chain of office
        t = math.radians(-66 + 22 * i)
        p, n = w.surface("body", (math.sin(t) * 0.17 * k, -0.4 * k, (1.43 - 0.14 * math.cos(t)) * k), n=(math.sin(t) * 0.5, -1, 0), out=0.012, reach=0.6)
        S.dome(w.g, p, n, (0, 0, 1), 0.021, 0.021, 0.01, "chest", glow=False, rim=6, mat="gold")
    # the pike
    g, R = held(w, "R", RMO_BASE, RMO_HOLD, 1.32)
    bot, top = v3((g[0], g[1] + 0.02, 0.03)), v3((g[0], g[1] - 0.05, 2.02))
    pts = [lerp(bot, top, t) for t in np.linspace(0, 1, 9)]
    tube(w.g, [R(p) for p in pts], [0.0155 + 0.0012 * (i % 2) for i in range(9)], "hand_R", mat="wood", n=6, cap0=True)
    ax, Xx = unit(top - bot), v3((1, 0, 0))
    Y = unit(np.cross(ax, Xx))
    tube(w.g, [R(bot + ax * t) for t in (-0.02, 0.0, 0.06, 0.07)], [0.008, 0.022, 0.022, 0.016], "hand_R", mat="iron", n=6, cap0=True)
    tube(w.g, [R(top + ax * t) for t in (-0.14, -0.13, -0.04, 0.0, 0.03)], [0.018, 0.024, 0.021, 0.028, 0.016], "hand_R", mat="iron", n=6)
    blade(w, [[R(q_) for q_ in (top + ax * t + Xx * h_, top + ax * t + Y * th, top + ax * t - Xx * h_, top + ax * t - Y * th)] for t, h_, th in ((0.0, 0.014, 0.012), (0.05, 0.045, 0.01), (0.1, 0.05, 0.009), (0.17, 0.036, 0.008), (0.2, 0.042, 0.007), (0.3, 0.022, 0.005), (0.4, 0.002, 0.002))], "hand_R", "iron")
    for x in (1, -1):
        spike(w.g, R(top - ax * 0.02), R(top + Xx * x * 0.14 - ax * 0.1), 0.021, "hand_R", None, mat="iron", sides=4, steps=4, bend=R(top + ax * 0.06) - R(top), flat=0.6)
    for i in range(4):
        a_ = top - ax * 0.16
        tube(w.g, [R(q_) for q_ in curve([a_, a_ + v3((0.022 * (i - 1.5), -0.02, -0.07)), a_ + v3((0.04 * (i - 1.5), 0.008 * i, -0.2 - 0.03 * (i % 2)))], 4)], [0.015, 0.02, 0.016, 0], "hand_R", mat="cap", n=4, flat=0.35, tip=True)
    w.flow = {"cap": (0, 0, -1), "robe": (0, 0, -1), "cloak": (0, 0, -1), "ermine": (0, 0, -1)}
    w.mats = {"skin": S.skin("#8a7f68", "#453c2e", "#b8ab8c", vein="#5a3a34", vein_amt=0.5, wrinkle=1.4, seed=2, scale=0.7, blush="#8a4a3e"), "lip": S.skin("#6d4540", "#33191a", "#8f6258", seed=3), "gum": S.skin("#5a1f1f", "#2a0b0b", "#84403a", seed=4), "robe": S.cloth("#4a1018", "#1c0407", "#7c2a30", seed=5, weave=240, fold=0.9, wear="#5a3a2c", stain="#1c0204", stain_amt=0.5),
              "cloak": S.cloth("#5a0f18", "#22050a", "#8e2a32", seed=6, weave=200, fold=1.0, stain="#1a0204", stain_amt=0.55), "ermine": S.fur("#cfc6b2", "#857a68", "#f0ead8", seed=7, freq=85, depth=0.004), "iron": S.metal("#5c5e66", "#1f2025", "#a6a8ac", rust="#7a3a20", rust_amt=0.45, seed=8), "gold": S.metal("#97742c", "#3c2a0c", "#dcb95e", rust="#4a1010", rust_amt=0.35, seed=9),
              "iron_sole": S.leather("#2a2019", "#120d0a", "#4a3a2e", seed=14), "cap": S.cloth("#7e0f14", "#320406", "#b02622", seed=10, weave=260, fold=1.0, stain="#260304", stain_amt=0.6), "hair": S.hair("#a09c90", "#4e4a42", "#dcd8ca", seed=11), "wood": S.wood("#4a3220", "#1e120a", "#745236", seed=12), "leather": S.leather("#3a2416", "#180d07", "#66452c", seed=13)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        hem = (mat == "cloak") | (mat == "robe")                                                        # a tarnished gold border
        z = Q[:, 2] / k
        gold = hem * (mat == "cloak") * (np.abs(((np.abs(np.arctan2(Q[:, 0], Q[:, 1])) - 1.86)) - 0.0) < 0.07) * (z < 1.36)
        rgb = blend(rgb, ramp(noise(Q, 90, 3), hexc("#3c2a0c"), hexc("#8a6a28"), hexc("#c8a452")), gold * 0.85)
        spot = (mat == "ermine") * sstep(0.7, 0.76, noise(Q, 24, 9))
        rgb = blend(rgb, hexc("#1a1614"), spot * 0.9)
        rgb = blend(rgb, hexc("#0c0405"), hem * sstep(0.22, 0.03, z + 0.05 * noise(Q, 12, 4)) * 0.7)
        rgb = S.blood(rgb, Q, [fr(0.09, x, 0.05) for x in (-0.06, -0.02, 0.03, 0.06)] + [fr(0.0, 0.1, 0.02), fr(0.0, -0.1, 0.02)], 0.024, seed=1, amt=0.85, run=7)
        rgb = S.blood(rgb, Q, [(0.08, -0.12, 1.42 * k), (-0.1, -0.1, 1.42 * k), (0.03, -0.17, 1.2 * k), fr(0.09, 0.0, -0.2)], 0.075, seed=2, amt=0.8)
        rgb = S.blood(rgb, Q, [w.T("hand_L"), w.T("hand_R")], 0.08, seed=4, amt=0.7)
        return S.blood(rgb, Q, [R(top + ax * t) for t in (0.1, 0.2, 0.3)], 0.06, seed=3, amt=0.85), h
    w.paint = paint
    w.dens = [(fr(0.03, 0, 0.02), 0.2, 1.8), (w.T("hand_L"), 0.1, 1.1)]


def _pk(U=(-0.45, -0.25, -0.85), Fo=(-0.2, -1, 0.12), H=(0, 0, 0)):
    return {"upperarm_R": ("a", U), "forearm_R": ("a", Fo), "hand_R": ("r", H)}


def _la(U, Fo):
    return {"upperarm_L": ("a", U), "forearm_L": ("a", Fo)}


RMO_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH,
    # a thrust: the pike drops level, and goes in
    "Attack_Close": X.g(0.9, 0.38, (0.22, _p(_pk((-0.5, 0.45, -0.6), (-0.1, -0.9, -0.2), (62, 0, 0)), _la((0.3, -0.7, -0.5), (-0.4, -0.8, 0.0)), chest=(0, 0, -22), spine=(0, 0, -8), head=(0, 0, 18), hips_loc=(0, 0.08, -0.03))), ("H", _p(_pk((-0.15, -0.95, -0.25), (0.05, -1, -0.02), (74, 0, 0)), _la((0.4, -0.2, -0.8), (0.1, -0.7, -0.4)), chest=(10, 0, 20), spine=(12, 0, 8), head=(-8, 0, -18), jaw=(24, 0, 0), hips_loc=(0, -0.2, -0.07), **X.step(1.1))), (0.56, _p(_pk((-0.2, -0.9, -0.3), (0.0, -1, -0.02), (72, 0, 0)), _la((0.4, -0.2, -0.8), (0.1, -0.7, -0.4)), chest=(10, 0, 16), spine=(12, 0, 8), head=(-8, 0, -14), jaw=(14, 0, 0), hips_loc=(0, -0.18, -0.07), **X.step(1.0)))),
    # Iron-Shod Charge: head down, pike levelled, the boots coming down like hammers
    "Iron-Shod_Charge": X.g(1.1, 0.55, (0.25, _p(_pk((-0.5, 0.35, -0.6), (-0.1, -0.95, -0.1), (68, 0, 0)), _la((0.5, 0.3, -0.7), (0.3, -0.5, -0.5)), spine=(18, 0, 0), chest=(8, 0, 0), head=(-14, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.1, -0.06), thigh_R=(-46, 0, 0), shin_R=(50, 0, 0))),
                               (0.4, _p(_pk((-0.45, 0.1, -0.65), (-0.1, -1, -0.05), (72, 0, 0)), _la((0.5, 0.4, -0.7), (0.3, -0.4, -0.6)), spine=(22, 0, 0), chest=(10, 0, 0), head=(-20, 0, 0), jaw=(24, 0, 0), hips_loc=(0, -0.12, 0.0), thigh_L=(-44, 0, 0), shin_L=(44, 0, 0), thigh_R=(18, 0, 0))), ("H", _p(_pk((-0.2, -0.9, -0.3), (0.0, -1, -0.02), (74, 0, 0)), _la((0.5, 0.5, -0.7), (0.3, -0.2, -0.7)), spine=(24, 0, 0), chest=(12, 0, 8), head=(-24, 0, 0), jaw=(36, 0, 0), hips_loc=(0, -0.34, -0.05), **X.step(1.4))), (0.78, _p(_pk((-0.2, -0.9, -0.3), (0.0, -1, -0.02), (72, 0, 0)), _la((0.5, 0.4, -0.7), (0.3, -0.3, -0.7)), spine=(20, 0, 0), chest=(10, 0, 6), head=(-20, 0, 0), jaw=(24, 0, 0), hips_loc=(0, -0.3, -0.07), **X.step(1.2)))),
    # Flanking Hunt: an arm flung out to one side, then the other: go round, go round
    "Flanking_Hunt": X.g(1.3, 0.45, (0.2, _p(_pk(), _la((0.2, -0.6, -0.5), (-0.6, -0.6, 0.4)), chest=(2, 0, -10), head=(0, 0, 8))), ("H", _p(_pk(), _la((1, -0.35, 0.1), (1, -0.4, 0.12)), chest=(-2, 0, 20), head=(-6, 0, 26), jaw=(26, 0, 0))), (0.7, _p(_pk(), _la((0.95, -0.4, 0.12), (1, -0.4, 0.15)), chest=(-2, 0, 18), head=(-6, 0, 24), jaw=(10, 0, 0))), (0.95, _p(_pk((-0.8, -0.5, -0.1), (-0.8, -0.6, 0.2), (0, 0, 0)), _la((0.4, -0.2, -0.8), (0.1, -0.7, -0.5)), chest=(-2, 0, -20), head=(-6, 0, -26), jaw=(28, 0, 0)))),
    # Muster the Court: the pike goes up and its butt comes down, three knocks on the night's door
    "Muster_the_Court": X.g(1.5, 0.45, (0.25, _p(_pk((-0.6, -0.6, 0.05), (-0.3, -0.75, 0.65)), spine=(-6, 0, 0), chest=(-6, 0, 0), head=(-10, 0, 0), jaw=(10, 0, 0))), ("H", _p(_pk((-0.5, -0.4, -0.8), (-0.25, -0.95, -0.15)), spine=(6, 0, 0), chest=(4, 0, 0), head=(-8, 0, 0), jaw=(30, 0, 0))), (0.65, _p(_pk((-0.6, -0.6, 0.0), (-0.3, -0.75, 0.6)), spine=(-4, 0, 0), chest=(-4, 0, 0), head=(-10, 0, 0), jaw=(16, 0, 0))), (0.82, _p(_pk((-0.5, -0.4, -0.8), (-0.25, -0.95, -0.15)), spine=(6, 0, 0), chest=(4, 0, 0), head=(-8, 0, 0), jaw=(30, 0, 0))), (1.05, _p(_pk((-0.75, -0.25, 0.55), (-0.4, -0.3, 1)), _la((0.9, -0.2, 0.2), (0.5, -0.4, 0.8)), spine=(-12, 0, 0), chest=(-10, 0, 0), head=(-20, 0, 0), jaw=(42, 0, 0)))),
    # Blood-Soaked Crown: he dips his fingers in it and smears his face, grinning
    "Blood-Soaked_Crown": X.g(1.4, 0.6, (0.3, _p(_pk(), _la((0.7, -0.6, 0.45), (-0.55, -0.1, 0.9)), head=(12, 0, 0), chest=(4, 0, 0))), (0.45, _p(_pk(), _la((0.75, -0.55, 0.5), (-0.65, 0.0, 0.85)), head=(14, 6, 0), chest=(4, 0, 0))), ("H", _p(_pk(), _la((0.5, -0.8, 0.1), (-0.75, -0.15, 0.7)), head=(-4, -6, 0), jaw=(12, 0, 0))), (0.95, _p(_pk(), _la((0.6, -0.6, -0.4), (0.3, -0.7, 0.5)), spine=(-8, 0, 0), chest=(-8, 0, 0), head=(-18, 0, 0), jaw=(40, 0, 0)))),
}, Idle=3.4, Walk=1.15, Run=0.72)


def _brute(name, h_, clips, fn, base, shots, h, hold=None, walk=None, run=None, glow=(1, 0.1, 0.05), **kw):
    return lambda: S.build(name, "biped", h_, clips, fn, lambda rig: MA.humanoid(rig, base, *shots, hold=hold, walk=walk, run=run, drop=("Attack_Ranged",)), tail=False, glow=glow, h=h, **kw)


MONSTERS = {
    "prime-werewolf": lambda: S.build("prime-werewolf", "digitigrade", 2.3 * 1.25, ["Savage Pursuit", "Rallying Call", "Blood Feast", "Alpha’s Hide"], prime, lambda rig: MA.beast(rig, *PRIME_SHOTS), glow=(1.0, 0.05, 0.02), h=0.0094),
    "alpha-pack": lambda: S.build("alpha-pack", "quadruped", BG.HEIGHT * 1.35, ["Death Gaze", "Stalk", "Flush Out", "Shadow Trap"], alpha, alpha_anims, prep=BG.add_wisp_bones, glow=BG.EYE, h=0.0102),
    "barghest-whelp": lambda: S.build("barghest-whelp", "quadruped", BG.HEIGHT * 0.66, ["Baleful Stare", "Mournful Bay", "Slink"], whelp, lambda rig: MA.hound(rig, *WHE_SHOTS, post=_wisp), extra_bones=lambda rig: [("wisp_1", (0, 0, 0.05), (0, 0, 0.35), "root")], glow=(1.0, 0.38, 0.06), h=0.0052),
    "lesser-rakshasa": _brute("lesser-rakshasa", 2.9, ["Impenetrable Fog", "Deceptive Strike", "Illusory Allies"], rakshasa, RAK_BASE, RAK_SHOTS, 0.0094, walk=dict(thigh=22, bob=0.03), run=dict(thigh=32), glow=(1.0, 0.12, 0.05)),
    "corrupted-yaksha": _brute("corrupted-yaksha", 1.95, ["Strangling Roots", "Root Surge", "Through the Trees"], yaksha, YAK_BASE, YAK_SHOTS, 0.0066, walk=dict(thigh=15, bob=0.02), run=dict(thigh=24), glow=(0.45, 1.0, 0.25)),
    "shambler": _brute("shambler", 2.5, [], shambler, SHA_BASE, SHA_SHOTS, 0.0125, walk=dict(thigh=14, bob=0.03), run=dict(thigh=20), glow=(0.4, 1.0, 0.5)),
    "red-monarch": _brute("red-monarch", 1.72, ["Iron-Shod Charge", "Flanking Hunt", "Muster the Court", "Blood-Soaked Crown"], monarch, RMO_BASE, RMO_SHOTS, 0.0058, hold=dict(RMO_HOLD, **_RL), walk=dict(thigh=20, bob=0.02), run=dict(thigh=32), glow=(1.0, 0.08, 0.03)),
}
