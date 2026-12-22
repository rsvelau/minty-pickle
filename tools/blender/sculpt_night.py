"""Midnight Shift: the riders of sleepers and the things that aren't men, sculpted (see sculpt_kit.py,
sculpt_monsters.py): the Mare, the Mother of Mares, the Night Foal, the Night Hag, the Erlking, the Golem and the
Clockwork Golem. Their looks follow the figures they replace (src/render/monsterModels.js)."""

import math

import numpy as np

import make_monster_anims as MA
import make_monsters as M1
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p
from sculpt_folk import crown
from sculpt_ghosts import hair_cap, sleeve
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3  # noqa: F401
from sculpt_parts import SIDES, Frame
from sculpt_small import belt
from sculpt_spirits import hollow_eyes, layer
from sculpt_things import _smoke, gbox, lathe, rot
from sculpt_walkers import cloth_skirt, patch_on, person

TAU = 2 * math.pi
_a = X._arms


# ============================================================================================
# The Mare: a crouching hag behind a floor-length curtain of matted hair; her Mother, and her Foals
# ============================================================================================

def ghost_faces(rgb, P, k, m, spots, hair="#33424f", face_="#e9f1f6", dark_="#18222e", amt=0.88):
    """Pale faces painted on hanging cloth, where m: spots of (angle from the front, height / k, size, tilt)."""
    Q = P / k
    th, rr = np.arctan2(Q[:, 0], -Q[:, 1]), np.hypot(Q[:, 0], Q[:, 1])
    for t, z0, sc, tl in spots:
        u_, v_ = ((th - t + math.pi) % TAU - math.pi) * rr / sc / 0.075, (Q[:, 2] - z0) / sc / 0.1
        u, v = u_ * math.cos(tl) - v_ * math.sin(tl), v_ * math.cos(tl) + u_ * math.sin(tl)
        wide = 1 - 0.28 * np.clip(-v, 0, 1)
        face = sstep(1.0, 0.62, np.hypot(u / wide, v)) * m
        hr = sstep(1.75, 1.0, np.hypot(u / 1.05, (v + 0.35) / 1.25)) * m * (1 - face)
        rgb = blend(rgb, hexc(hair), hr * (0.35 + 0.4 * noise(P * np.array([1, 1, 0.12], F), 90, 7)))
        rgb = blend(rgb, hexc(face_), face * amt)
        dark = np.maximum.reduce([sstep(0.24, 0.1, np.hypot((u - x * 0.36) / 1.15, v - 0.12)) for x in (1, -1)] + [sstep(0.2, 0.08, np.hypot(u / 1.1, (v + 0.52) / 1.5)), 0.4 * sstep(0.1, 0.03, np.abs(u - 0.07)) * sstep(0.32, 0.1, np.abs(v + 0.1))])
        rgb = blend(rgb, hexc(dark_), face * dark * 0.92)
    return rgb


def _h(L=(0.1, -0.1, -1), R=(-0.1, -0.1, -1), B=(0, 0.12, -1)):
    """Where the hair hangs or flies (left, right, back), in the world."""
    return {"hair_L": ("w", L), "hair_R": ("w", R), "hair_back": ("w", B)}


def _mare_base(c=1.0, lean=1.0):
    """c: how deep the crouch. The hair bones aim straight down whatever the head does."""
    return {"hips": ("r", (10 * lean, 0, 0)), "spine": ("r", (20 * lean, 0, 0)), "chest": ("r", (16 * lean, 0, 0)), "neck": ("r", (-14 * lean, 0, 0)), "head": ("r", (-22 * lean, 0, 0)), "hips_loc": (0, 0.1 * c, -0.36 * c),
            "thigh_L": ("r", (-78 * c, -20 * c, 0)), "thigh_R": ("r", (-78 * c, 20 * c, 0)), "shin_L": ("r", (108 * c, 0, 0)), "shin_R": ("r", (108 * c, 0, 0)), "foot_L": ("r", (-40 * c, 0, 0)), "foot_R": ("r", (-40 * c, 0, 0)),
            "upperarm_L": ("a", (0.55, -0.55, -0.7)), "forearm_L": ("a", (0.1, -0.6, -0.85)), "upperarm_R": ("a", (-0.55, -0.55, -0.7)), "forearm_R": ("a", (-0.1, -0.6, -0.85)),
            **_h()}


def mare_bones(k, hz):
    return lambda rig: [("hair_L", (0.07 * k, -0.03 * k, hz), (0.13 * k, -0.06 * k, hz - 0.5 * k), "head"), ("hair_R", (-0.07 * k, -0.03 * k, hz), (-0.13 * k, -0.06 * k, hz - 0.5 * k), "head"),
                        ("hair_back", (0, 0.09 * k, hz), (0, 0.15 * k, hz - 0.5 * k), "head")]


def _curtain(w, fr, n, L, r, seed, knots=7, z=(0.02, 0.115), mat="hair", part=0.34, res=6, cap=0.98):
    """Hair to the floor on three bones (left, right, back), parted a little before the face, elf-locks knotted in it."""
    if cap:
        hair_cap(w, fr, vol=cap, share=0.07)
    rng = np.random.default_rng(seed)
    roots, kn = [], []
    for p, o, a in crown(fr, None, n, seed, lo=14, hi=346, z=z):
        l_ = rng.uniform(*L)
        fc = math.cos(a)
        sx = math.copysign(1, math.sin(a))
        bn = "hair_back" if fc < -0.45 else "hair_L" if sx > 0 else "hair_R"
        spread = 0.11 * fr.s
        pts = [p - o * 0.008, p + o * 0.02 * fr.s + v3((0, 0, -0.02))]
        ph, am = rng.uniform(0, 6.28), rng.uniform(0.01, 0.028) * fr.s
        for q in (0.2, 0.45, 0.72, 1.0):
            out = spread * (0.3 + 0.7 * math.sin(math.pi * min(0.75, q)))
            pts.append(p + v3((o[0] * out + sx * max(0, fc) * part * 0.1 * fr.s + am * math.sin(ph + q * 8), o[1] * out + am * math.cos(ph + 7 * q), -l_ * q)))
        roots.append((pts, r * rng.uniform(0.75, 1.25), bn))
        kn.append((pts, bn))
    for bn in ("hair_L", "hair_R", "hair_back"):
        hz = w.H(bn)[2]
        A.strands(w, [(p, q) for p, q, b in roots if b == bn], lambda p, bn=bn, hz=hz: (lambda t: {"head": 1 - t, bn: t})(float(np.clip((hz + 0.02 - p[2]) / (0.12 * fr.s), 0, 1))), mat, n=3, res=res, flat=0.4)
    for i in rng.permutation(len(kn))[:knots]:
        pts, bn = kn[i]
        c = curve(pts, 9)[int(rng.integers(3, 7))]
        s_ = r * rng.uniform(1.0, 1.45)
        lathe(w.g, c - v3((0, 0, s_)), (0.1, 0.1, 1), [(0, s_ * 0.3), (s_ * 0.7, s_), (s_ * 1.5, s_ * 0.85), (s_ * 2.1, s_ * 0.25)], 5, bn, "knot", cap=False)


def _mare_mats(seed=0, skin=("#8d8c9a", "#3c3b49", "#bab9c6"), hair=("#131217", "#040405", "#35333e"), rag=("#77747c", "#2f2c35", "#a5a2aa")):
    return {"skin": S.skin(*skin, vein="#4a4468", vein_amt=0.8, wrinkle=1.1, seed=1 + seed, scale=0.8, blush="#6c5f78"), "lip": S.skin("#4a3f4c", "#1d1720", "#6f6270", seed=2), "gum": S.skin("#3c1a22", "#16080c", "#663340", seed=3),
            "hair": S.hair(*hair, seed=4 + seed, freq=130), "knot": S.hair(hair[0], hair[1], hair[2], seed=5, freq=220), "rag": S.cloth(*rag, seed=6 + seed, weave=360, fold=1.0, stain="#2c2630", stain_amt=0.5), "hoof": S.bone("#26232a", "#0b0a0d", "#4c4852", seed=7),
            "bone": S.bone("#cfc6ac", "#6e664e", "#ece5cf", seed=8), "cord": S.leather("#4a3a30", "#1c1510", "#6e5a4a", seed=9, scale=0.4)}


def mare(w):
    k = 1.95 / 1.8
    b = person(w, k, "skin", gaunt=1.25, width=0.94, hand=1.4, r=(0.05, 0.034, 0.026), legr=(0.074, 0.046, 0.032), boot=0, bootmat="skin", knob=1.2, curl=(18, 30, 24), spread=17, finger=1.5, fat=0.64, claw=0.06, claw_col=("#2c2a34", "#0c0b10"), claw_r=0.0072)
    A.spine_knobs(b, [(0, 0.115 * k, 1.0 * k), (0, 0.115 * k, 1.2 * k), (0, 0.12 * k, 1.42 * k), (0, 0.05 * k, 1.56 * k)], 0.02, "skin", ("hips", "spine", "chest", "neck"), n=12, k=0.014)
    A.ribs(b, (0, 0.0, 1.27 * k), (0.15 * k, 0.1 * k, 0.17 * k), "skin", 0.013, n=6, gap=0.036 * k, th=0.008)
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.03, 1.62 * k), 0.034, "skin", k=k, cords=1.4)
    fr = Frame((0, -0.035, 1.69 * k), (0, -1, -0.05), 1.12)
    hd = w.part("head", k=0.02, share=0.8, res=0.0043, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.35, brow=1.1, nose=0.75, hook=0.3, chin=1.15, jaw_open=30, wide=0.94, socket=1.6, cheek=1.25, ears="human", tooth=("#7c745e", "#cfc7a8"), teeth="needles", eye=0.0095, long=1.22, brow_tilt=0.4, mouth_w=1.2)
    _curtain(w, fr, 44, (1.0, 1.42), 0.021, 5, knots=9)
    # a torn shift
    cloth_skirt(w, k, [(1.04, 0.14, 0.1, 0.108), (0.9, 0.175, 0.135, 0.145), (0.72, 0.2, 0.155, 0.17), (0.52, 0.215, 0.165, 0.185)], 20, "rag", seed=4, rag=(0, 0.26), amt=0.7, z1=0.5, flute=0.035, th=0.008)
    rows = []
    rg = np.random.default_rng(3).uniform(0, 0.1, 17)
    for i, (z, a, f, bk) in enumerate(((1.4, 0.15, 0.115, 0.12), (1.3, 0.16, 0.12, 0.125), (1.17, 0.15, 0.115, 0.12), (1.0, 0.15, 0.11, 0.118))):
        rows.append([(math.sin(t) * a * k, (-math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.003) * k, (z + (rg[j] if i == 0 else 0)) * k) for j, t in enumerate(TAU * j / 17 for j in range(17))])
    S.sheet(w.g, rows, lambda p: (lambda t: {"chest": t, "spine": 1 - t})(float(np.clip((p[2] / k - 1.08) / 0.2, 0, 1))), "rag", closed=True, th=0.007, normal=lambda i, j: (math.sin(TAU * j / 17), -math.cos(TAU * j / 17), 0))
    w.flow = {"rag": (0, 0, -1), "hair": (0, 0, -1)}
    w.mats = _mare_mats()
    w.paint = _mare_paint(w, fr)
    w.dens = [(fr(0.02, 0, -0.03), 0.17, 2.0)]


def _mare_paint(w, fr):
    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#14121c", r=0.037, amt=0.9)
        for s, _ in SIDES:
            d = np.linalg.norm(Q - w.T(f"hand_{s}"), axis=1)
            rgb = blend(rgb, hexc("#2a2633"), (mat == "skin") * sstep(0.2, 0.05, d) * 0.7)
        return rgb, h
    return paint


_SQ = dict(thigh_L=(-14, 0, 0), thigh_R=(-14, 0, 0), shin_L=(20, 0, 0), shin_R=(20, 0, 0))
_UP = dict(thigh_L=(52, 8, 0), thigh_R=(52, -8, 0), shin_L=(-78, 0, 0), shin_R=(-78, 0, 0), foot_L=(28, 0, 0), foot_R=(28, 0, 0))   # out of the crouch
_SIT = _p(_a((-0.4, -0.75, -0.6), (0.1, -0.45, -0.95), (0.4, -0.75, -0.6), (-0.1, -0.45, -0.95)), spine=(10, 0, 0), chest=(8, 0, 0), head=(10, 0, 0), jaw=(24, 0, 0), hips_loc=(0, -0.34, 0.02), thigh_L=(-8, -14, 0), thigh_R=(-8, 14, 0))


def ride(L=1.35, h=0.3):
    """A spring from the crouch, up onto the sleeper's chest, and there she sits, pressing down."""
    return X.g(L, L * 0.44, (L * 0.16, _p(_a((-0.6, 0.1, -0.8), (-0.2, -0.4, -0.9), (0.6, 0.1, -0.8), (0.2, -0.4, -0.9)), spine=(8, 0, 0), head=(-10, 0, 0), hips_loc=(0, 0.08, -0.07), **_SQ)),
               (L * 0.31, _p(_a((-0.5, -0.8, 0.5), (0.0, -0.8, 0.6), (0.5, -0.8, 0.5), (0.0, -0.8, 0.6)), _h((0.4, 0.8, -0.5), (-0.4, 0.8, -0.5), (0, 1, -0.4)), spine=(-14, 0, 0), chest=(-10, 0, 0), jaw=(34, 0, 0), hips_loc=(0, -0.2, h), **_UP)),
               ("H", _SIT), (L * 0.6, dict(_SIT, **_p(hips_loc=(0, -0.34, -0.03), spine=(16, 0, 4), chest=(12, 0, 0), head=(4, 0, 10), jaw=(36, 0, 0)))), (L * 0.76, dict(_SIT, **_p(hips_loc=(0, -0.32, 0.0), head=(8, 0, -8)))))


def slip(L=1.0):
    """Down on all fours and away sideways, into the dark."""
    return X.g(L, L * 0.5, (L * 0.25, _p(_a((-0.7, -0.4, -0.6), (-0.3, -0.5, -0.85), (0.7, -0.4, -0.6), (0.3, -0.5, -0.85)), spine=(12, 0, 0), chest=(8, 0, 0), head=(-6, 0, 14), hips_loc=(0, 0.06, -0.08), **_SQ)),
               ("H", _p(_a((-0.5, -0.7, -0.5), (-0.1, -0.6, -0.8), (0.8, 0.0, -0.6), (0.4, -0.2, -0.9)), _h((-0.2, -0.7, -0.8), (-0.5, -0.6, -0.8), (-0.3, -0.5, -0.9)), hips=(0, 0, 46), spine=(18, 0, 14), chest=(10, 0, 10), head=(-6, 0, -40), hips_loc=(0.06, 0.32, -0.1), **_SQ)),
               (L * 0.74, _p(hips=(0, 0, 24), spine=(12, 0, 8), head=(0, 0, -24), hips_loc=(0.04, 0.24, -0.06))))


MARE_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.75),
    # Creep: one long hand, then the other, along the floor; the face comes up through the hair.
    "Creep": X.g(1.4, 0.95, (0.35, _p({"upperarm_R": ("a", (-0.3, -0.95, -0.35)), "forearm_R": ("a", (0.05, -0.85, -0.55)), "upperarm_L": ("a", (0.7, 0.1, -0.7))}, spine=(16, 0, 12), chest=(8, 0, 14), head=(4, 0, -20), hips_loc=(0, -0.08, -0.05))),
                 (0.68, _p({"upperarm_L": ("a", (0.3, -0.95, -0.35)), "forearm_L": ("a", (-0.05, -0.85, -0.55)), "upperarm_R": ("a", (-0.6, -0.3, -0.75))}, spine=(16, 0, -12), chest=(8, 0, -14), head=(4, 0, 20), hips_loc=(0, -0.18, -0.06))),
                 ("H", _p(_a((-0.35, -0.95, -0.1), (0.1, -0.95, 0.1), (0.35, -0.95, -0.1), (-0.1, -0.95, 0.1)), _h((0.55, 0.1, -0.9), (-0.55, 0.1, -0.9)), spine=(8, 0, 0), chest=(4, 0, 0), neck=(-12, 0, 0), head=(-14, 12, 0), jaw=(40, 0, 0), hips_loc=(0, -0.3, 0.06))),
                 (1.15, _p(spine=(12, 0, 0), head=(-6, 0, 0), jaw=(18, 0, 0), hips_loc=(0, -0.2, -0.02)))),
    "Ride": ride(), "Slip_Away": slip(),
}, Idle=3.4, Walk=1.1, Run=0.62)


# ---- the Mother: she stands; horse-skulled, hung with the braids of everyone she has ridden ----

def mother(w):
    k = 2.75 / 1.8
    b = person(w, k, "skin", gaunt=1.0, width=1.05, belly=0.75, hand=2.1, r=(0.074, 0.05, 0.038), legr=(0.11, 0.066, 0.046), boot=0, bootmat="skin", knob=1.0, curl=(16, 28, 22), spread=16, finger=1.55, fat=0.66, claw=0.12, claw_col=("#2c2a34", "#0c0b10"), claw_r=0.0105)
    A.spine_knobs(b, [(0, 0.12 * k, 1.0 * k), (0, 0.115 * k, 1.2 * k), (0, 0.12 * k, 1.42 * k), (0, 0.05 * k, 1.56 * k)], 0.03, "skin", ("hips", "spine", "chest", "neck"), n=12, k=0.02)
    for s, x in SIDES:
        b.ell((x * 0.07 * k, -0.105 * k, 1.2 * k), (0.045 * k, 0.03 * k, 0.09 * k), axis=(0, -1, -0.2), bone="chest", mat="skin", k=0.04)
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.03, 1.62 * k), 0.052, "skin", k=k, cords=1.4)
    fr = Frame((0, -0.04, 1.69 * k), (0, -1, -0.05), 1.52)
    hd = w.part("head", k=0.028, share=0.6, res=0.0056, tau=0.018)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.2, brow=0.9, nose=0.6, chin=1.15, jaw_open=30, wide=0.98, socket=1.5, cheek=1.2, ears=None, tooth=("#7c745e", "#cfc7a8"), teeth="needles", eye=0.0085, long=1.22, mouth_w=1.25)
    # a mare's skull for a crown, its jaw gone, its teeth over her brow
    sk = w.part("skull", k=0.014, share=0.4, res=0.0068, tau=0.02)
    fr.ell(sk, (0.0, 0, 0.125), (0.066, 0.09, 0.055), tilt=(1, 0, -0.25), bone="head", mat="bone")
    fr.chain(sk, [(0.05, 0, 0.135), (0.13, 0, 0.105), (0.215, 0, 0.062)], [0.052, 0.036, 0.028], "head", mat="bone", k=0.02)
    fr.ell(sk, (0.225, 0, 0.058), (0.032, 0.03, 0.02), bone="head", mat="bone", k=0.012)
    for _, x in SIDES:
        fr.cap(sk, (0.04, x * 0.055, 0.15), (0.075, x * 0.05, 0.15), 0.013, 0.012, bone="head", mat="bone", k=0.01)
        fr.ell(sk, (0.065, x * 0.055, 0.128), (0.024, 0.024, 0.018), op="sub", bone=None, k=0.006)
        fr.ell(sk, (0.236, x * 0.016, 0.066), (0.009, 0.022, 0.009), op="sub", bone=None, k=0.004)
        for i in range(5):
            p = fr(0.12 + 0.024 * i, x * (0.028 - 0.0015 * i), 0.074 - 0.0085 * i)
            spike(w.g, p + fr.u * 0.01, p - fr.u * 0.022, 0.0125, "head", ("#8a7f62", "#ded5b8"), sides=4)
        A.strands(w, [([fr(-0.03, x * 0.05, 0.17), fr(-0.06, x * 0.09, 0.25), fr(-0.11, x * 0.115, 0.33)], 0.03)], "head", "bone", n=5, res=4, flat=0.6)
    _curtain(w, fr, 40, (1.55, 2.2), 0.034, 7, knots=0, z=(0.02, 0.1), cap=0.94)
    # braids of the ridden, knotted into her belt: some still have their ribbons
    cloth_skirt(w, k, [(1.0, 0.16, 0.125, 0.122), (0.84, 0.2, 0.165, 0.17), (0.6, 0.235, 0.19, 0.205), (0.34, 0.26, 0.205, 0.235), (0.14, 0.275, 0.21, 0.25)], 22, "rag", seed=6, rag=(0, 0.3), amt=0.62, z1=0.2, flute=0.035, th=0.012)
    rg = belt(w, "body", 1.01 * k, 0.25, "cord", th=0.022, n=21, reach=0.12)
    rng = np.random.default_rng(2)
    hg = A.hang(1.0 * k, 0.3 * k, 0.55)
    for i in range(13):
        q = rg[int(i * 20 / 13)] + unit(rg[int(i * 20 / 13)] * v3((1, 1, 0))) * 0.035
        L = rng.uniform(0.4, 0.75)
        o = unit(q * v3((1, 1, 0)))
        col = ("braid1", "braid2", "braid3", "hair")[i % 4]
        n = 7
        for sgn in (1, -1):
            sd = unit(np.cross(o, (0, 0, 1)))
            tube(w.g, [q + o * (0.02 + 0.13 * t) + sd * sgn * 0.011 * math.cos(math.pi * j) - v3((0, 0, L * t)) for j, t in enumerate(np.linspace(0, 1, n))], [0.018 * (1 - 0.35 * t) for t in np.linspace(0, 1, n)], hg, mat=col, n=3)
        lathe(w.g, q + o * 0.145 - v3((0, 0, L - 0.01)), (0, 0, -1), [(0, 0.017), (0.014, 0.019), (0.026, 0.015), (0.09, 0.003)], 4, hg, col, mats={0: "ribbon", 1: "ribbon"}, cap=False)
    # and her foals: small skulls on a cord round her neck
    for i in range(7):
        t = (i - 3) * 0.36
        q, n_ = w.surface("body", (math.sin(t) * 0.17 * k, -0.4, (1.36 - 0.1 * math.cos(t)) * k), n=(0, -1, 0), out=0.02)
        f2 = Frame(q + v3((0, -0.012, -0.03)), (0, -0.7, -0.7), 0.3)
        lathe(w.g, f2(-0.06, 0, 0.03), tuple(f2.f), [(0, 0.02), (0.03, 0.03), (0.055, 0.024), (0.1, 0.013), (0.12, 0.01)], 6, "chest", "bone", ref=tuple(f2.u))
    tube(w.g, [w.surface("body", (math.sin(t) * 0.17 * k, -0.4 if math.cos(t) > 0 else 0.4, (1.4 - 0.12 * math.cos(t)) * k), n=(0, -1 if math.cos(t) > 0 else 1, 0), out=0.012)[0] for t in np.linspace(-1.35, 1.35, 11)], [0.009] * 11, "chest", mat="cord", n=4)
    w.flow = {"rag": (0, 0, -1), "hair": (0, 0, -1), "bone": (0, 1, 0)}
    w.mats = dict(_mare_mats(3, skin=("#82808f", "#35343f", "#aeadba"), rag=("#4c4752", "#1a171e", "#75707c")), braid1=S.hair("#6a4426", "#2a180c", "#a2764a", seed=11, freq=150), braid2=S.hair("#a88a4c", "#52401e", "#d8bf84", seed=12, freq=150), braid3=S.hair("#6e6a68", "#2e2c2b", "#a8a4a0", seed=13, freq=150), ribbon=S.cloth("#8a2430", "#3c0c14", "#b84a54", seed=14))
    base = _mare_paint(w, fr)

    def paint(c, part, mat, rgb, h):
        rgb, h = base(c, part, mat, rgb, h)
        return S.blood(rgb, c.P, [fr(0.09, x, -0.1) for x in (-0.03, 0, 0.03)], 0.05, seed=2, amt=0.7, run=4), h
    w.paint = paint
    w.dens = [(fr(0.06, 0, 0.02), 0.27, 1.8)]


MOTHER_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("L", 0.8),
    # Stampede: she drops her skulled head and goes through them.
    "Stampede": X.g(1.15, 0.56, (0.2, _p(_a((-0.6, 0.3, -0.6), (-0.3, -0.3, -0.9), (0.6, 0.3, -0.6), (0.3, -0.3, -0.9)), spine=(-14, 0, 0), chest=(-8, 0, 0), head=(-16, 0, 0), jaw=(30, 0, 0), hips_loc=(0, 0.14, 0.02), thigh_R=(-50, 0, 0), shin_R=(60, 0, 0))),
                    ("H", _p(_a((-0.6, 0.5, -0.4), (-0.5, 0.7, -0.4), (0.6, 0.5, -0.4), (0.5, 0.7, -0.4)), _h((0.3, 0.9, -0.4), (-0.3, 0.9, -0.4), (0, 1, -0.15)), hips=(10, 0, 0), spine=(30, 0, 0), chest=(16, 0, 0), neck=(6, 0, 0), head=(16, 0, 0), jaw=(10, 0, 0), hips_loc=(0, -0.5, -0.12), **X.step(1.5))),
                    (0.8, _p(_a((-0.6, 0.3, -0.6), (-0.4, 0.4, -0.7), (0.6, 0.3, -0.6), (0.4, 0.4, -0.7)), spine=(24, 0, 8), chest=(14, 0, 10), head=(-10, 0, 16), jaw=(30, 0, 0), hips_loc=(0, -0.42, -0.1), **X.step(1.2, "L")))),
    "Ride": X.grab(1.3, low=0.35),
    # Brood: she opens her hair like a curtain and bids them out.
    "Brood": X.g(1.7, 0.95, (0.35, _p(_a((-0.3, -0.8, -0.5), (0.35, -0.75, 0.4), (0.3, -0.8, -0.5), (-0.35, -0.75, 0.4)), spine=(16, 0, 0), chest=(12, 0, 0), head=(12, 0, 0), hips_loc=(0, 0.02, -0.06))),
                 ("H", _p(_a((-0.85, -0.5, 0.15), (-0.7, -0.7, 0.35), (0.85, -0.5, 0.15), (0.7, -0.7, 0.35)), _h((1, -0.3, -0.7), (-1, -0.3, -0.7)), spine=(-10, 0, 0), chest=(-10, 0, 0), head=(-22, 0, 0), jaw=(44, 0, 0), hips_loc=(0, 0.04, 0.02), hand_L=(-20, 0, 0), hand_R=(-20, 0, 0))),
                 (1.3, _p(_a((-0.8, -0.6, -0.1), (-0.6, -0.8, 0.1), (0.8, -0.6, -0.1), (0.6, -0.8, 0.1)), _h((0.6, -0.2, -0.9), (-0.6, -0.2, -0.9)), spine=(4, 0, 0), head=(6, 0, 0), jaw=(20, 0, 0)))),
    "Slip_Away": X.back_off(1.1, 1.0),
}, Idle=4.0, Walk=1.5, Run=0.85)


# ---- a Foal: child-high, big-headed, all knees; it has hooves ----

def foal(w):
    k = 1.3 / 1.8
    b = person(w, k, "skin", gaunt=0.9, width=0.96, belly=0.7, hand=0.98, r=(0.036, 0.026, 0.021), legr=(0.058, 0.04, 0.03), boot=0, bootmat="skin", knob=1.3, curl=(24, 36, 28), spread=16, finger=1.3, fat=0.72, claw=0.03, claw_col=("#2c2a34", "#0c0b10"), claw_r=0.0055)
    for s, x in SIDES:                                                                       # hooves over the toes
        a, t = w.H(f"foot_{s}"), w.T(f"toe_{s}")
        c = lerp(a, t, 0.42)
        b.cap(v3((c[0], c[1] + 0.012, 0.066)), v3((c[0], c[1] - 0.016, 0.028)), 0.036, 0.052, bone=(f"foot_{s}", f"toe_{s}"), mat="hoof", k=0.01)
        b.cap(v3((c[0], c[1] + 0.02, 0.035)), v3((c[0], c[1] - 0.05, 0.028)), 0.042, 0.04, bone=f"foot_{s}", mat="hoof", k=0.02)
        b.carve_ell((c[0], c[1], -0.062), (0.13, 0.16, 0.063), k=0.003)
        A.tufts(w, "body", [v3((c[0] + math.sin(q) * 0.04, c[1] + math.cos(q) * 0.04, 0.09)) for q in np.linspace(0, TAU, 9)[:-1]], 0.055, 0.017, "hair", sweep=(0, 0.1, -1), lift=0.25, sides=3)
    A.spine_knobs(b, [(0, 0.12 * k, 1.0 * k), (0, 0.115 * k, 1.2 * k), (0, 0.115 * k, 1.42 * k), (0, 0.05 * k, 1.56 * k)], 0.015, "skin", ("hips", "spine", "chest", "neck"), n=11, k=0.01)
    A.neck(b, (0, 0.02 * k, 1.44 * k), (0, -0.02 * k, 1.62 * k), 0.03, "skin", k=k, cords=1.2)
    fr = Frame((0, -0.035, 1.74 * k), (0, -1, -0.05), 1.18)
    hd = w.part("head", k=0.02, share=1.0, res=0.0042, tau=0.012)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.7, brow=0.8, nose=0.45, chin=0.8, jaw_open=26, wide=1.05, socket=1.75, cheek=1.0, ears="point", ear_len=1.5, tooth=("#9a8f6e", "#e2dabc"), teeth="human", eye=0.0125, long=1.12, mouth_w=1.4, tooth_len=1.5, nose_w=1.4)
    _curtain(w, fr, 34, (0.4, 0.72), 0.0195, 9, knots=6, z=(0.03, 0.115))
    A.strands(w, [([fr(0.05 - 0.02 * i, 0.01 * (-1) ** i, 0.105), fr(0.06 - 0.03 * i, 0.012 * (-1) ** i, 0.19), fr(0.045 - 0.05 * i, 0.03 * (-1) ** i, 0.225)], 0.018) for i in range(5)], "head", "hair", n=3, res=4)          # a forelock that stands up
    cloth_skirt(w, k, [(1.0, 0.15, 0.115, 0.11), (0.86, 0.19, 0.155, 0.155), (0.7, 0.215, 0.175, 0.18)], 18, "rag", seed=7, rag=(0, 0.14), amt=0.7, z1=0.6, flute=0.04, th=0.007)
    rows = [[(math.sin(t) * a * k, (-math.cos(t) * f + 0.004) * k, z * k) for t in (TAU * j / 15 for j in range(15))] for z, a, f in ((1.4, 0.15, 0.12), (1.28, 0.165, 0.13), (1.12, 0.165, 0.14), (0.98, 0.16, 0.12))]
    S.sheet(w.g, rows, lambda p: (lambda t: {"chest": t, "spine": 1 - t})(float(np.clip((p[2] / k - 1.08) / 0.2, 0, 1))), "rag", closed=True, th=0.007, normal=lambda i, j: (math.sin(TAU * j / 15), -math.cos(TAU * j / 15), 0))
    w.flow = {"rag": (0, 0, -1), "hair": (0, 0, -1)}
    w.mats = _mare_mats(6, skin=("#9a98a8", "#474656", "#c6c5d2"), hair=("#1b1820", "#070609", "#46414f"), rag=("#8f8c92", "#413e46", "#bab7bd"))
    w.paint = _mare_paint(w, fr)
    w.dens = [(fr(0.02, 0, -0.02), 0.18, 2.0)]


FOAL_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.65), "Nip": X.bite(0.75, 1.1, 44),
    # Kick: it spins on its hands and lets fly behind, like a colt.
    "Kick": X.g(0.95, 0.46, (0.2, _p(_a((-0.4, -0.8, -0.5), (0.0, -0.7, -0.8), (0.4, -0.8, -0.5), (0.0, -0.7, -0.8)), hips=(0, 0, 110), spine=(26, 0, 10), chest=(16, 0, 0), head=(-6, 0, -30), hips_loc=(0, -0.04, -0.06), **_SQ)),
                ("H", _p(_a((-0.3, -0.75, -0.7), (0.0, -0.35, -1), (0.3, -0.75, -0.7), (0.0, -0.35, -1)), hips=(34, 0, 176), spine=(26, 0, 0), chest=(16, 0, 0), head=(-20, 0, 20), jaw=(30, 0, 0), hips_loc=(0, -0.2, 0.1), thigh_L=(150, 4, 0), thigh_R=(142, -4, 0), shin_L=(-96, 0, 0), shin_R=(-90, 0, 0), foot_L=(70, 0, 0), foot_R=(70, 0, 0))),
                (0.64, _p(_a((-0.4, -0.8, -0.5), (0.0, -0.7, -0.8), (0.4, -0.8, -0.5), (0.0, -0.7, -0.8)), hips=(6, 0, 120), spine=(20, 0, 0), chest=(12, 0, 0), head=(-6, 0, -20), hips_loc=(0, -0.1, -0.05), **_SQ))),
    "Shy_Away": X.back_off(0.85, 1.0),
}, Idle=2.8, Walk=0.8, Run=0.48)


# ============================================================================================
# The Night Hag: bent double, hung with other people's candles, a nose to stir a pot with
# ============================================================================================

HAG_BASE = {"hips": ("r", (14, 0, 0)), "spine": ("r", (30, 0, 0)), "chest": ("r", (22, 0, 0)), "neck": ("r", (-24, 0, 0)), "head": ("r", (-34, 0, 4)), "hips_loc": (0, 0.1, -0.13), "thigh_L": ("r", (-40, -8, 0)), "thigh_R": ("r", (-40, 8, 0)), "shin_L": ("r", (56, 0, 0)), "shin_R": ("r", (56, 0, 0)), "foot_L": ("r", (-30, 0, 0)), "foot_R": ("r", (-30, 0, 0)),
            "upperarm_L": ("a", (0.5, -0.45, -0.75)), "forearm_L": ("a", (-0.05, -1, 0.1)), "upperarm_R": ("a", (-0.5, -0.45, -0.75)), "forearm_R": ("a", (0.05, -1, 0.1)), "hand_L": ("r", (10, 0, 0)), "hand_R": ("r", (10, 0, 0))}


def night_hag(w):
    k = 1.72 / 1.8
    b = person(w, k, "skin", gaunt=0.7, width=1.0, belly=0.4, hand=1.32, r=(0.05, 0.034, 0.026), legr=(0.074, 0.05, 0.036), boot=0, bootmat="skin", knob=1.5, curl=(24, 40, 30), spread=17, finger=1.5, fat=0.66, claw=0.05, claw_col=("#6a5a34", "#2a2010"), claw_r=0.0078, claw_bend=0.6)
    b.ell((0, 0.105 * k, 1.4 * k), (0.13 * k, 0.09 * k, 0.12 * k), bone="chest", mat="skin", k=0.05)                    # the hump
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.035, 1.62 * k), 0.034, "skin", k=k, cords=1.8)
    fr = Frame((0, -0.045, 1.69 * k), (0, -1, -0.02), 1.18)
    hd = w.part("head", k=0.02, share=0.9, res=0.0043, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.1, brow=1.5, nose=1.75, hook=1.5, chin=1.75, jaw_open=16, wide=0.96, socket=1.4, cheek=1.4, ears="human", ear_len=1.2, tooth=("#6e5f34", "#c4b478"), teeth="crooked", eye=0.0082, long=1.06, brow_tilt=0.9, mouth_w=1.15)
    for q, r_ in (((0.112, 0.016, -0.02), 0.0055), ((0.075, -0.046, -0.075), 0.006), ((0.086, 0.02, 0.05), 0.0045), ((0.082, 0.022, -0.125), 0.006)):       # warts
        p, _ = w.surface("head", fr(*q))
        hd.ell(p, r_ * 1.18, bone="head", mat="skin", k=0.004)
    rng = np.random.default_rng(3)
    # hair: a bird's nest, bone pins through it
    from sculpt_spirits import mane
    mane(w, fr, k, 34, (0.26, 0.5), 0.017, seed=4, lo=36, hi=324, z=(0.03, 0.12), out=0.06, res=5, wts=lambda p: {"head": 1.0} if p[2] > 1.56 * k else {"head": 0.45, "chest": 0.55}, wob=(0.012, 0.04))
    for i in range(12):
        a = rng.uniform(0, TAU)
        p = fr(-0.02 + math.cos(a) * 0.05, math.sin(a) * 0.05, 0.115)
        tube(w.g, list(curve([p, p + fr.dir(math.cos(a) * 0.5, math.sin(a) * 0.7, 1) * 0.05, p + fr.dir(math.cos(a + 1.5), math.sin(a + 1.5), 0.5) * 0.085, p + fr.dir(math.cos(a + 2.6), math.sin(a + 2.6), 0.1) * 0.075], 6)), [0.017, 0.018, 0.016, 0.013, 0.01, 0], "head", mat="hair", n=3, tip=True)
    for x, z in ((0.09, 0.13), (-0.1, 0.105)):
        tube(w.g, [fr(0.02, x, z), fr(-0.05, -x * 0.9, z + 0.045)], [0.004, 0.0075], "head", mat="bone", n=4, cap0=True)
    # rags on rags, a knitted shawl knotted at the breast
    cloth_skirt(w, k, [(1.08, 0.15, 0.115, 0.115), (0.92, 0.195, 0.16, 0.165), (0.68, 0.24, 0.195, 0.21), (0.42, 0.268, 0.21, 0.235), (0.17, 0.285, 0.22, 0.255)], 22, "rag", seed=3, rag=(0, 0.17), amt=0.66, z1=0.25, flute=0.04, th=0.01)
    cloth_skirt(w, k, [(1.09, 0.156, 0.12, 0.12), (0.92, 0.208, 0.17, 0.178), (0.68, 0.252, 0.206, 0.226), (0.48, 0.272, 0.218, 0.245)], 18, "rag2", seed=9, rag=(0, 0.3), amt=0.55, lo=35, hi=325, flute=0.045, th=0.01)
    r1 = rng.uniform(0, 0.12, 23)
    rows = []
    for i, (z, a, f, bk) in enumerate(((1.53, 0.066, 0.055, 0.08), (1.47, 0.16, 0.09, 0.165), (1.38, 0.225, 0.125, 0.215), (1.24, 0.24, 0.155, 0.225), (1.06, 0.235, 0.17, 0.215))):
        rows.append([(math.sin(t) * a * k * (1 + 0.04 * (-1) ** j * (i > 1)), (-math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.012) * k, (z + (r1[j] if i == 4 else 0) + 0.1 * (i == 4) * max(0, math.cos(t))) * k) for j, t in enumerate(TAU * j / 23 for j in range(23))])
    pin = w.pin("body")
    S.sheet(w.g, rows, lambda p: pin(p) if p[2] > 1.36 * k else {"chest": 0.7, "spine": 0.3}, "shawl", closed=True, th=0.01, normal=lambda i, j: (math.sin(TAU * j / 23), -math.cos(TAU * j / 23), 0.4))
    kn = w.part("knot", k=0.012, share=0.06, res=0.006)
    kn.ell((0.0, -0.135 * k, 1.34 * k), (0.032, 0.022, 0.026), bone="chest", mat="shawl")
    for x in (1, -1):
        tube(w.g, [(0, -0.14 * k, 1.33 * k), (x * 0.03, -0.165 * k, 1.27 * k), (x * 0.045, -0.165 * k, 1.17 * k)], [0.018, 0.026, 0.03], "chest", mat="shawl", n=4, flat=0.4, ref=(0, 1, 0))
    # belt of snuffed candles, and one she hasn't yet
    rg = belt(w, "body", 1.07 * k, 0.19, "cord", th=0.014, n=19, reach=0.1)
    hg = A.hang(1.05 * k, 0.5 * k, 0.4)
    for i in range(9):
        o = unit(rg[1 + 2 * i % 18] * v3((1, 1, 0)))
        q = rg[1 + 2 * i % 18] + o * 0.035 - v3((0, 0, 0.03))
        L = rng.uniform(0.09, 0.17)
        d = unit(v3((rng.normal(0, 0.12), rng.normal(0, 0.12), -1)))
        lathe(w.g, q, tuple(d), [(0, 0.0135), (L * 0.3, 0.0165), (L * 0.55, 0.0145), (L * 0.85, 0.0165), (L, 0.012)], 6, hg, "wax", ref=(1, 0, 0))
        tube(w.g, [q + d * L, q + d * (L + 0.014)], [0.0035, 0.0025], hg, mat="wick", n=3)
        tube(w.g, [q, q + v3((0, 0, 0.04))], [0.004, 0.004], hg, mat="cord", n=3)
    w.flow = {"rag": (0, 0, -1), "rag2": (0, 0, -1), "shawl": (0, 0, -1), "hair": (0, 0.2, -1)}
    w.mats = {"skin": S.skin("#a89f8c", "#4e4638", "#d0c8b4", vein="#5e5068", vein_amt=0.7, wrinkle=1.6, seed=1, scale=0.7, blush="#8e6558"), "lip": S.skin("#6a4a44", "#2e1c1a", "#8c6a60", seed=2), "gum": S.skin("#4a1f20", "#1c0a0b", "#743a36", seed=3), "hair": S.hair("#6a655c", "#262320", "#a7a194", seed=4, freq=140),
              "rag": S.cloth("#4b463e", "#1b1814", "#756e61", seed=5, weave=260, fold=1.0, stain="#241d14", stain_amt=0.5), "rag2": S.cloth("#5a4a44", "#231a17", "#84716a", seed=6, weave=240, fold=1.0, stain="#1f1712", stain_amt=0.5), "shawl": S.cloth("#4a3444", "#1c1119", "#74586c", seed=7, weave=110, fold=0.9, stain="#1e1518", stain_amt=0.4),
              "bone": S.bone("#cfc4a6", "#6e6248", "#ece4cc", seed=8), "cord": S.leather("#4a3826", "#1e150c", "#70583e", seed=9, scale=0.4), "wax": S.plain("#d8caa0", 0.3, 30, 3), "wick": S.plain("#15110e", 0.1)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#3a2620", r=0.028, amt=0.75)
        rgb = blend(rgb, hexc("#a4604e"), (mat == "skin") * (part == "head") * sstep(0.045, 0.012, np.linalg.norm(Q - fr(0.135, 0, -0.035), axis=1)) * 0.6)
        return blend(rgb, hexc("#2c2419"), sstep(0.3, 0.03, Q[:, 2] + (fbm(Q, 12, 3, 5) - 0.5) * 0.25) * 0.6), h
    w.paint = paint
    w.dens = [(fr(0.04, 0, -0.03), 0.18, 2.1)]


HAG_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.75), "Crooked_Claws": X.claws(1.0, 0.6, 1.2), "Ride_the_Sleeper": X.pounce(1.3, 0.3, 0.42),
    # Snuff the Lights: one crooked finger along the row, then a pinch, and a breath, and dark.
    "Snuff_the_Lights": X.g(1.6, 1.08, (0.3, _p({"upperarm_R": ("a", (-0.65, -0.7, 0.25)), "forearm_R": ("a", (-0.2, -0.75, 0.75))}, spine=(-14, 0, -10), chest=(-8, 0, -10), head=(-4, 0, 12), hips_loc=(0, 0.02, 0.05))),
                            (0.62, _p({"upperarm_R": ("a", (0.1, -0.95, 0.35)), "forearm_R": ("a", (0.4, -0.8, 0.6))}, spine=(-14, 0, 10), chest=(-8, 0, 12), head=(-4, 0, -12), hips_loc=(0, 0.0, 0.05))),
                            (0.85, _p({"upperarm_R": ("a", (-0.2, -0.9, 0.3)), "forearm_R": ("a", (0.2, -0.45, 1))}, spine=(-20, 0, 0), chest=(-16, 0, 0), head=(-8, 0, 0), jaw=(-6, 0, 0), hips_loc=(0, 0.05, 0.06))),
                            ("H", _p({"upperarm_R": ("a", (-0.2, -0.95, -0.2)), "forearm_R": ("a", (0.15, -0.95, -0.25)), "upperarm_L": ("a", (0.7, 0.2, -0.5))}, spine=(12, 0, 0), chest=(10, 0, 0), neck=(10, 0, 0), head=(-6, 0, 0), jaw=(24, 0, 0), hips_loc=(0, -0.14, -0.04))),
                            (1.3, _p({"upperarm_R": ("a", (-0.45, -0.6, -0.6))}, spine=(6, 0, 0), head=(-6, 14, 0), jaw=(16, 0, 0), hips_loc=(0, -0.08, -0.02)))),
}, Idle=3.4, Walk=1.2, Run=0.72)


# ============================================================================================
# The Erlking: mist with a crown on; his daughters' faces are in the folds of his train
# ============================================================================================

ERL_BASE = {"spine": ("r", (-3, 0, 0)), "chest": ("r", (4, 0, 0)), "head": ("r", (6, 0, 0)), "upperarm_L": ("a", (0.35, -0.15, -1)), "forearm_L": ("a", (0.05, -0.75, -0.6)), "upperarm_R": ("a", (-0.35, -0.7, -0.6)), "forearm_R": ("a", (-0.02, -0.95, 0.3)), "hand_R": ("r", (-14, 0, 0))}


def erlking(w):
    k = 2.2 / 1.8
    b = w.part("body", k=0.045, tau=0.026)
    A.trunk(b, k, "robe", gaunt=0.1, muscle=0.0, width=0.96)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.12, 0.09, bone="hips", mat="robe", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.05, 0.034, 0.024), "robe", muscle=0.0, knob=0.3, foremat="skin")
        A.hand(b, w, s, 1.42, "skin", curl=(8, 16, 14) if s == "R" else (18, 26, 22), spread=12, finger=1.55, fat=0.62, claw=0.035, claw_col=("#6a7280", "#aab4c0"), claw_r=0.0056)
        sleeve(w, s, ((0.0, 0.085), (0.5, 0.075), (1.0, 0.085), (1.42, 0.13), (1.84, 0.2)), "robe", n=14, th=0.008, frill=0.05)
        sleeve(w, s, ((1.78, 0.192), (1.86, 0.206)), "silver", n=14, th=0.009)
    A.neck(b, (0, 0.02, 1.44 * k), (0, -0.018, 1.62 * k), 0.036, "skin", k=k, cords=1.0)
    fr = Frame((0, -0.02, 1.69 * k), (0, -1, -0.02), 1.2)
    hd = w.part("head", k=0.02, share=0.75, res=0.0046, tau=0.014)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.1, brow=1.15, nose=1.15, hook=0.35, chin=1.1, jaw_open=6, wide=0.88, socket=1.35, cheek=1.35, ears="point", ear_len=1.6, tooth=("#b6b29c", "#eeead8"), teeth="human", eye=0.0078, long=1.26, brow_tilt=0.5, mouth_w=0.95)
    rng = np.random.default_rng(6)
    from sculpt_spirits import mane
    mane(w, fr, k, 34, (0.42, 0.74), 0.019, seed=6, lo=50, hi=310, z=(0.02, 0.1), out=0.05, res=6, wob=(0.01, 0.035))
    roots = []                                                                                # beard and moustaches of mist
    for i in range(17):
        x = (i - 8) / 8
        p = fr(0.072 - 0.03 * x * x, x * 0.05, -0.13 + 0.045 * x * x)
        L = (0.5 - 0.25 * abs(x)) * rng.uniform(0.8, 1.1)
        roots.append(([p + fr.u * 0.012, p + v3((x * 0.012, -0.022, -0.05)), p + v3((x * 0.03 + 0.02 * math.sin(i * 2), -0.03 + 0.014 * math.sin(i), -L * 0.55)), p + v3((x * 0.012 + 0.03 * math.sin(i * 1.7), -0.02, -L))], 0.0155))
    A.strands(w, roots, lambda p: {"jaw": 1.0} if p[2] > 1.5 * k else {"jaw": 0.55, "chest": 0.45}, "beard", n=3, res=6)
    for x in (1, -1):
        A.strands(w, [([fr(0.103, x * 0.01, -0.062), fr(0.104, x * 0.035, -0.078), fr(0.085, x * 0.056, -0.13), fr(0.08, x * 0.05, -0.21)], 0.0085)], "head", "beard", n=3, res=5)
    # the crown: alder twigs, tarnished gold, catkins and black cones
    rim = [fr(-0.012 + math.cos(t) * 0.103, math.sin(t) * 0.083, 0.066 + 0.006 * math.sin(3 * t)) for t in np.linspace(0, TAU, 17)]
    tube(w.g, rim, [0.0095] * 17, "head", mat="gold", n=5, cap1=False)
    tube(w.g, [p + fr.u * 0.013 * math.sin(i * 2.3) + (p - fr(-0.012, 0, 0.066)) * 0.05 for i, p in enumerate(rim)], [0.0065] * 17, "head", mat="twig", n=4, cap1=False)
    for i in range(11):
        t = TAU * i / 11 + 0.05
        o = fr.dir(math.cos(t), math.sin(t), 0)
        p = fr(-0.012 + math.cos(t) * 0.103, math.sin(t) * 0.083, 0.066)
        H = (0.25 if i % 2 == 0 else 0.15) * (1.2 if i in (0,) else 1) * rng.uniform(0.88, 1.1)
        sd = np.cross(fr.u, o)
        m1 = p + fr.u * H * 0.45 + o * 0.028 + sd * 0.014 * (-1) ** i
        tip = p + fr.u * H + o * 0.055 - sd * 0.012 * (-1) ** i
        tube(w.g, [p, m1, tip], [0.0085, 0.0068, 0], "head", mat="gold" if i % 2 == 0 else "twig", n=4, tip=True)
        for q, sg in ((0.45, 1), (0.7, -1)):
            c0 = lerp(m1, tip, q * 0.6)
            tube(w.g, [c0, c0 + sd * sg * 0.022 + fr.u * 0.028, c0 + sd * sg * 0.028 + fr.u * 0.062], [0.0056, 0.0045, 0], "head", mat="gold" if i % 2 == 0 else "twig", n=3, tip=True)
        if i % 3 == 1:
            lathe(w.g, m1 + sd * 0.012, tuple(-fr.u + o * 0.3), [(0, 0.003), (0.006, 0.009), (0.016, 0.0095), (0.026, 0.003)], 5, "head", "cone", cap=False)
    # the robe, mist from the knee down
    layer(w, k, [(1.08, 0.14, 0.11, 0.108), (0.84, 0.2, 0.18, 0.19), (0.56, 0.265, 0.25, 0.29), (0.3, 0.33, 0.3, 0.42), (0.04, 0.4, 0.35, 0.6)], 26, "robe", seed=2, rag=(0, 0.12), flute=0.045, ribbons=14, ribbon_l=(0.12, 0.26), ribbon_r=0.036)
    layer(w, k, [(1.12, 0.148, 0.118, 0.115), (0.86, 0.212, 0.186, 0.2), (0.56, 0.285, 0.27, 0.32), (0.36, 0.335, 0.31, 0.42)], 20, "mist", seed=5, rag=(0, 0.3), flute=0.05, ribbons=6, ribbon_l=(0.14, 0.3))
    rows = []
    for i, (z, a, f, bk) in enumerate(((1.53, 0.075, 0.066, 0.085), (1.47, 0.17, 0.1, 0.13), (1.38, 0.235, 0.13, 0.165), (1.26, 0.25, 0.15, 0.185))):
        rows.append([(math.sin(t) * a * k, (-math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.008) * k, (z + 0.035 * (j % 2) * (i == 3) - 0.05 * (i == 3) * max(0, math.cos(t))) * k) for j, t in enumerate(TAU * j / 22 for j in range(22))])
    pin = w.pin("body")
    S.sheet(w.g, rows, lambda p: pin(p), "mantle", closed=True, th=0.011, normal=lambda i, j: (math.sin(TAU * j / 22), -math.cos(TAU * j / 22), 0.4))
    lathe(w.g, (0, -0.128 * k, 1.36 * k), (0, -1, 0.1), [(0, 0.034), (0.01, 0.036), (0.017, 0.026)], 10, "chest", "gold", mats={1: "gem"}, ref=(0, 0, 1))
    rg = belt(w, "body", 1.09 * k, 0.17, "silver", th=0.013, n=17, reach=0.1)
    tube(w.g, [rg[0] + v3((0.005, -0.012, 0)), rg[0] + v3((0.01, -0.06, -0.14)), rg[0] + v3((0.0, -0.1, -0.36)), rg[0] + v3((0.008, -0.13, -0.56))], [0.013, 0.012, 0.012, 0.02], w_skirt(k), mat="silver", n=5)
    w.flow = {"robe": (0, 0, -1), "mist": (0, 0, -1), "mantle": (0, 0, -1), "hair": (0, 0.1, -1), "beard": (0, 0, -1)}
    robe = S.cloth("#7d8b98", "#36404c", "#b8c6d0", seed=1, weave=520, fold=1.0)
    w.mats = {"robe": lambda c: (lambda r: (blend(r[0], hexc("#c8d6e0"), sstep(0.75, 0.0, c.P[:, 2] + (fbm(c.P, 7, 3, 3) - 0.5) * 0.5) * 0.7), r[1]))(robe(c)), "mist": S.cloth("#a4b4c0", "#5c6c7a", "#dbe6ec", seed=2, weave=60, fold=1.0), "mantle": S.cloth("#4a5866", "#1e262f", "#7c8c9a", seed=3, weave=420, fold=0.8),
              "skin": S.skin("#c6ccd2", "#6c7682", "#eceff2", vein="#6a7a9a", vein_amt=0.6, wrinkle=0.6, seed=4, scale=0.8, blush="#8e98b0"), "face": S.skin("#ccd6de", "#76838f", "#eef3f6", vein="#7a8caa", vein_amt=0.4, wrinkle=0.1, seed=5, scale=0.7), "lip": S.skin("#7a8090", "#3c404c", "#9ea4b2", seed=6), "lip2": S.skin("#8a8ea2", "#4c5062", "#aeb2c4", seed=6), "eye": S.plain("#e8eef4", 0.1), "gum": S.skin("#3c2c38", "#170f15", "#64505e", seed=7),
              "hair": S.hair("#a8b2ba", "#56606a", "#e6ecf0", seed=8, freq=150), "beard": S.hair("#b8c2ca", "#66707a", "#f0f4f6", seed=9, freq=150), "gold": S.metal("#9a7f3a", "#40321a", "#dcc27a", rust="#3f6a58", rust_amt=0.4, seed=10), "twig": S.wood("#4a3a2c", "#1c140e", "#75604a", seed=11), "cone": S.plain("#241a14", 0.4), "silver": S.metal("#8c98a4", "#3e4852", "#d4dde4", seed=12), "gem": S.plain("#5fa8d8", 0.2)}

    def paint(c, part, mat, rgb, h):
        rgb = hollow_eyes(rgb, c.P, (part == "head") * (mat == "skin"), fr, "#3a4660", r=0.03, amt=0.75)
        # his daughters: pale faces that come and go in the folds
        cl = np.isin(mat.astype(str), ("mist", "robe"))
        rgb = ghost_faces(rgb, c.P, k, cl, ((0.42, 0.66, 1.0, 0.2), (-0.5, 0.45, 1.1, -0.25), (0.75, 0.3, 1.15, -0.15), (-1.35, 0.68, 1.0, 0.2), (1.75, 0.55, 1.1, 0.25), (2.7, 0.62, 1.1, -0.2), (-2.6, 0.36, 1.2, 0.2)))
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, 0.0), 0.18, 1.9)]


def w_skirt(k):
    from sculpt_ghosts import _w
    return _w(M1.skirt_weights(k))


_BEC = {"upperarm_R": ("a", (-0.3, -0.95, 0.0)), "forearm_R": ("a", (-0.05, -0.95, 0.35))}
ERL_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("R", 0.8),
    # Soft Whispers: he bends to a child's height, a hand beside his mouth.
    "Soft_Whispers": X.g(1.6, 0.8, (0.35, _p({"upperarm_L": ("a", (0.4, -0.8, -0.25)), "forearm_L": ("a", (-0.4, -0.4, 0.9)), **_BEC}, spine=(14, 0, 6), chest=(10, 0, 6), head=(-6, 14, 0), hips_loc=(0, -0.06, -0.1))),
                         ("H", _p({"upperarm_L": ("a", (0.4, -0.85, -0.2)), "forearm_L": ("a", (-0.45, -0.4, 0.85)), "upperarm_R": ("a", (-0.2, -0.85, -0.5)), "forearm_R": ("a", (0.0, -0.95, 0.15))}, spine=(30, 0, 8), chest=(20, 0, 8), neck=(-6, 0, 0), head=(-16, 18, 0), jaw=(10, 0, 0), hips_loc=(0, -0.18, -0.28))),
                         (1.05, _p({"upperarm_L": ("a", (0.4, -0.85, -0.2)), "forearm_L": ("a", (-0.45, -0.4, 0.85)), "upperarm_R": ("a", (-0.25, -0.85, -0.45)), "forearm_R": ("a", (0.0, -0.9, 0.35))}, spine=(30, 0, 6), chest=(20, 0, 6), head=(-14, 10, 0), jaw=(4, 0, 0), hips_loc=(0, -0.18, -0.28)))),
    # His Daughters: the arms open, and the train spreads with the faces in it.
    "His_Daughters": X.g(1.7, 0.95, (0.35, _p(_a((-0.3, -0.6, -0.7), (0.6, -0.6, 0.3), (0.3, -0.6, -0.7), (-0.6, -0.6, 0.3)), spine=(8, 0, 0), chest=(8, 0, 0), head=(12, 0, 0), hips_loc=(0, 0.02, -0.06))),
                         ("H", _p(_a((-0.95, -0.3, 0.1), (-0.85, -0.5, 0.35), (0.95, -0.3, 0.1), (0.85, -0.5, 0.35)), spine=(-8, 0, 0), chest=(-8, 0, 0), head=(-8, 0, 0), jaw=(12, 0, 0), hips_loc=(0, 0.0, 0.1), skirt_1_1=(-14, 12, 0), skirt_2_1=(-14, -12, 0), skirt_3_1=(14, -12, 0), skirt_4_1=(14, 12, 0), skirt_1_2=(-22, 0, 0), skirt_2_2=(-22, 0, 0))),
                         (1.3, _p(_a((-0.9, -0.45, -0.1), (-0.7, -0.7, 0.2), (0.9, -0.45, -0.1), (0.7, -0.7, 0.2)), spine=(4, 0, 0), chest=(2, 0, 0), head=(4, 0, 0), hips_loc=(0, -0.02, 0.04)))),
    "Come_With_Me": X.beckon(1.5, "R", 1.2),
}), Idle=4.0, Walk=1.8, Run=1.1)


# ============================================================================================
# The Golem: river clay, thumbed into the shape of a man, a word on its brow
# ============================================================================================

GOL_BASE = {"spine": ("r", (6, 0, 0)), "chest": ("r", (6, 0, 0)), "neck": ("r", (6, 0, 0)), "head": ("r", (-6, 0, 0)), "upperarm_L": ("a", (0.42, -0.08, -1)), "forearm_L": ("a", (0.12, -0.32, -1)), "upperarm_R": ("a", (-0.42, -0.08, -1)), "forearm_R": ("a", (-0.12, -0.32, -1)), "thigh_L": ("r", (-4, -6, 0)), "thigh_R": ("r", (-4, 6, 0)), "shin_L": ("r", (8, 0, 0)), "shin_R": ("r", (8, 0, 0)), "foot_L": ("r", (-4, 6, 0)), "foot_R": ("r", (-4, -6, 0))}


def _golem_body(w, k, clock=False):
    b = w.part("body", k=0.045, tau=0.05)
    P = lambda x, y, z: (x * k, y * k, z * k)  # noqa: E731
    C = "clay"
    bx = lambda c, r, bone, ax=(0, 1, 0), up=(0, 0, 1), kk=0.035, rd=0.085: b.box(P(*c), [max(0.004, a * k - rd * 0.85) for a in r], axis=ax, up=up, round_=rd, bone=bone, mat=C, k=kk)  # noqa: E731
    bx((0, 0.01, 0.98), (0.17, 0.115, 0.085), "hips")
    bx((0, 0.0, 1.14), (0.16, 0.11, 0.09), "spine")
    bx((0, 0.0, 1.31), (0.235, 0.135, 0.11), "chest", up=(0, 0.08, 1))
    bx((0, 0.035, 1.425), (0.25, 0.115, 0.07), "chest")
    for s, x in SIDES:
        bx((x * 0.095, -0.115, 1.335), (0.085, 0.04, 0.062), "chest", kk=0.02)                                        # slab pectorals
        for i, z in enumerate((1.19, 1.115, 1.045)):
            bx((x * 0.056, -0.1, z), (0.045, 0.03, 0.03), "spine", kk=0.014, rd=0.03)
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        u, v = unit(E - J), unit(W_ - E)
        b.ell(J + v3((x * 0.012, 0, 0.012)) * k, [a * k for a in (0.105, 0.105, 0.095)], bone=(f"shoulder_{s}", f"upperarm_{s}"), mat=C, k=0.03)
        b.cap(J + u * 0.03 * k, E - u * 0.035 * k, 0.074 * k, 0.066 * k, bone=f"upperarm_{s}", mat=C, k=0.03)
        b.ell(E, [a * k for a in (0.066, 0.066, 0.066)], bone=(f"upperarm_{s}", f"forearm_{s}"), mat=C, k=0.012)
        b.box(lerp(E, W_, 0.56), [0.03 * k, 0.085 * k, 0.036 * k], axis=tuple(v), up=(0, -1, 0), round_=0.08, bone=f"forearm_{s}", mat=C, k=0.02)
        b.box(lerp(E, W_, 0.9), [0.052 * k, 0.012 * k, 0.056 * k], axis=tuple(v), up=(0, -1, 0), round_=0.045, bone=f"forearm_{s}", mat=C, k=0.012)
        A.hand(b, w, s, 2.45, C, curl=(26, 38, 30), spread=8, finger=0.92, fat=1.75, focus=0.7)
        H, Kn, An = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}")
        b.cap(H + v3((x * 0.012, 0, 0.0)) * k, Kn + v3((0, 0, 0.05)) * k, 0.1 * k, 0.082 * k, bone=f"thigh_{s}", mat=C, k=0.03)
        b.ell(Kn + v3((0, -0.012, 0)) * k, [a * k for a in (0.078, 0.082, 0.07)], bone=(f"thigh_{s}", f"shin_{s}"), mat=C, k=0.012)
        b.box(lerp(Kn, An, 0.56), [0.026 * k, 0.032 * k, 0.12 * k], axis=(0, 1, 0), up=tuple(Kn - An), round_=0.07, bone=f"shin_{s}", mat=C, k=0.02)
        b.cap(lerp(Kn, An, 0.8), An - v3((0, 0, 0.02)) * k, 0.062 * k, 0.07 * k, bone=(f"shin_{s}", f"foot_{s}"), mat=C, k=0.02)
        T_ = w.H(f"toe_{s}")
        b.box((An[0] + x * 0.01, An[1] - 0.045 * k, 0.045 * k), [0.048 * k, 0.1 * k, 0.022 * k], axis=(0, 1, 0), round_=0.055, bone=(f"foot_{s}"), mat=C, k=0.03)
        for i in range(4):
            b.ell((T_[0] + (i - 1.5) * 0.04 * k, T_[1] - (0.03 - 0.006 * abs(i - 1.2)) * k, 0.032 * k), [a * k for a in (0.024, 0.045, 0.034)], bone=f"toe_{s}", mat=C, k=0.01)
        b.box((T_[0], T_[1] + 0.0, -0.05 * k), [0.2 * k, 0.4 * k, 0.05 * k], round_=0.001, op="sub", k=0.004)
    b.cap(P(0, 0.025, 1.47), P(0, -0.015, 1.6), 0.085 * k, 0.075 * k, bone=("chest", "neck"), mat=C, k=0.03)
    fr = Frame(P(0, -0.03, 1.675), (0, -1, 0), 1.12 * k)
    hd = w.part("head", k=0.018, share=0.6, res=0.0072, tau=0.03)
    hb = lambda c, r, m="head", kk=0.012, op="add", rd=0.02: hd.box(fr(*c), [a * fr.s for a in r], axis=tuple(fr.f), up=tuple(fr.u), round_=rd, bone=None if op == "sub" else m, mat=None if op == "sub" else C, k=kk, op=op)  # noqa: E731
    hb((-0.01, 0, 0.04), (0.028, 0.042, 0.032), kk=0.03, rd=0.072)
    hb((0.03, 0, -0.03), (0.032, 0.026, 0.028), kk=0.03, rd=0.05)
    hb((0.07, 0, 0.026), (0.056, 0.016, 0.006), rd=0.024)                                         # one thick brow
    hb((0.088, 0, -0.012), (0.014, 0.022, 0.034), rd=0.018)
    hb((0.035, 0, -0.09), (0.06, 0.05, 0.028), "jaw", rd=0.03)
    hb((0.09, 0, -0.068), (0.045, 0.024, 0.0055), op="sub", kk=0.008, rd=0.003)
    for s, x in SIDES:
        fr.ell(hd, (0.088, x * 0.03, 0.004), (0.022, 0.03, 0.017), op="sub", bone=None, k=0.012)
        S.dome(w.g, fr(0.074, x * 0.031, 0.002), fr.dir(1, x * 0.12, 0), fr.dir(0, 0, 1), 0.0095 * fr.s, 0.0145 * fr.s, 0.007 * fr.s, "head", rim=8)
        fr.ell(hd, (-0.012, x * 0.085, -0.002), (0.012, 0.022, 0.032), bone="head", mat=C, k=0.01)
        fr.cap(hd, (0.062, x * 0.05, -0.022), (0.03, x * 0.062, -0.04), 0.02, 0.016, bone="head", mat=C, k=0.012)
    hd.focus(fr(0.05, 0, 0), 0.3, 0.7)
    lump = lambda Q: 0.034 * (fbm(Q, 7, 3, 4) - 0.5) - 0.02 * sstep(0.06, 0.0, S.worley(Q, 9, 7)[0] if hasattr(S, "worley") else noise(Q, 9, 7) * 0.12)  # noqa: E731
    b.displace = lump
    hd.displace = lambda Q: 0.008 * (fbm(Q, 14, 3, 4) - 0.5)
    # the word, pressed into the brow and burning
    y0 = 0.098
    S.sheet(w.g, [[fr(y0 - 0.012 * abs(q) ** 2, q * 0.046, z) for q in (1, 0.5, 0, -0.5, -1)] for z in (0.092, 0.07, 0.048)], "head", "emet", th=0.012, normal=lambda i, j: tuple(fr.f), dens=1.6)
    w.dens = [(fr(0.05, 0, 0.02), 0.3, 1.7)]
    w.ao_far = 0.35
    return b, hd, fr


def _emet(fr, hot="#ffb347"):
    """The three Hebrew letters (aleph, mem, tav), read right to left, as glowing strokes."""
    segs = [((0.45, 0.95), (0.95, 0.05)), ((0.92, 0.95), (0.76, 0.5)), ((0.46, 0.05), (0.6, 0.55)),                                  # alef
            ((0.24, 0.95), (0.2, 0.2)), ((0.24, 0.85), (-0.05, 0.92)), ((-0.05, 0.92), (-0.18, 0.55)), ((-0.18, 0.55), (-0.2, 0.05)), ((0.2, 0.08), (-0.02, 0.05)),     # mem
            ((-0.42, 0.92), (-0.86, 0.92)), ((-0.46, 0.95), (-0.48, 0.05)), ((-0.86, 0.92), (-0.86, 0.1)), ((-0.86, 0.1), (-0.98, 0.05))]                            # tav
    clay = S.skin("#6a6055", "#332c25", "#8c8172", seed=4)

    def f(c):
        rgb, h = clay(c)
        d = (c.P - fr.O) / fr.s
        x, z = -(d @ np.asarray(fr.x)) / 0.043, ((d @ np.asarray(fr.u)) - 0.052) / 0.036            # (the wearer's right is the reader's left)
        x = -x
        g_ = np.full(len(x), 9.0, F)
        for (x0, z0), (x1, z1) in segs:
            a, b = np.array([x0, z0], F), np.array([x1, z1], F)
            q = np.stack([x, z], 1)
            t = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None]
            g_ = np.minimum(g_, np.linalg.norm(q - a - t * (b - a), axis=1))
        m = sstep(0.12, 0.05, g_)
        rgb = blend(rgb, hexc("#5a2a10"), sstep(0.3, 0.08, g_) * 0.7)
        return blend(rgb, hexc(hot), m), h - 0.004 * m, m * 0.9
    return f


def _clay(base="#776e62", dark="#38322b", light="#a59b8c", seed=1):
    sk = S.skin(base, dark, light, wrinkle=0.3, mottle=1.4, seed=seed, scale=2.2)

    def f(c):
        rgb, h = sk(c)
        Q = c.P
        # thumb-prints: rows of shallow whorled dents
        g_ = Q * np.array([9, 9, 9], F)
        ci = np.floor(g_)
        fpt = g_ - ci - 0.5
        r_ = np.linalg.norm(fpt, axis=1)
        pr = sstep(0.42, 0.3, r_) * (noise(ci, 1.7, 9) > 0.45)
        rgb = blend(rgb, hexc(dark), pr * (0.25 + 0.25 * np.sin(r_ * 90)))
        wet = fbm(Q, 3.2, 3, 12)
        rgb = blend(rgb, hexc("#4e4a42"), sstep(0.52, 0.68, wet) * 0.55)
        ck = np.abs(fbm(Q, 6, 4, 21) - 0.5)                                                      # drying cracks
        rgb = blend(rgb, hexc("#211c17"), sstep(0.014, 0.003, ck) * 0.85)
        silt = sstep(0.55, 0.05, Q[:, 2] + (fbm(Q, 6, 3, 8) - 0.5) * 0.4)
        return blend(rgb, hexc("#39362c"), silt * 0.6), h - 0.012 * pr * sstep(0.42, 0.1, r_) - 0.008 * sstep(0.014, 0.003, ck)
    return f


def golem(w):
    k = 2.4 / 1.8
    b, hd, fr = _golem_body(w, k)
    # river things pressed into it: pebbles, a mussel or two, reeds; a rag of sacking and a rope for decency
    rng = np.random.default_rng(5)
    for i in range(26):
        t, z = rng.uniform(0, TAU), rng.uniform(0.98, 1.44)
        q, n = w.surface("body", (math.sin(t) * 0.45 * k, -math.cos(t) * 0.35 * k, z * k), n=(math.sin(t), -math.cos(t), 0), reach=0.5)
        r_ = rng.uniform(0.012, 0.027)
        S.dome(w.g, q - n * 0.004, n, (0, 0.3, 1), r_, r_ * 1.25, r_ * 0.75, w.pin("body")(q), glow=False, rim=6, mat="pebble")
    for i in range(16):
        s, x = SIDES[i % 2]
        t = rng.uniform(0.6, 2.6)
        q, n = w.surface("body", (x * math.sin(t) * 0.3 * k, (-math.cos(t) * 0.12 + 0.03) * k, 1.5 * k), n=(0, 0, 1), reach=0.3)
        d = unit(v3((x * rng.uniform(-0.2, 0.7), rng.uniform(-0.2, 0.6), 1)))
        L = rng.uniform(0.1, 0.24)
        tube(w.g, [q - n * 0.01, q + d * L * 0.6, q + d * L + v3((x * 0.03, 0.04, -0.02))], [0.0085, 0.0075, 0], w.pin("body")(q), mat="reed", n=3, tip=True)
    cloth_skirt(w, k, [(1.0, 0.185, 0.135, 0.14), (0.88, 0.215, 0.165, 0.17), (0.7, 0.235, 0.185, 0.19), (0.56, 0.245, 0.19, 0.195)], 20, "sack", seed=4, rag=(0, 0.18), amt=0.72, z1=0.5, flute=0.03, th=0.013)
    for z in (1.0, 1.022):
        belt(w, "body", z * k, 0.27, "rope", th=0.016, n=21, reach=0.12)
    w.flow = {"sack": (0, 0, -1)}
    w.mats = {"clay": _clay(), "emet": _emet(fr), "pebble": S.bone("#5c5a56", "#2a2826", "#8c8a84", seed=3), "reed": S.wood("#5e6238", "#2a2c18", "#8a8c58", seed=4), "sack": S.cloth("#6e5e44", "#2f2618", "#97866a", seed=5, weave=130, fold=0.9, stain="#2c2418", stain_amt=0.5), "rope": S.wood("#8a7650", "#40341e", "#b8a478", seed=6, ring=120)}

    def paint(c, part, mat, rgb, h):
        moss = sstep(0.5, 1.0, c.N[:, 2] + (fbm(c.P, 14, 3, 31) - 0.5) * 1.2) * np.isin(mat.astype(str), ("clay",)) * (part == "body")
        rgb = blend(rgb, hexc("#4a5230"), moss * 0.55)
        return blend(rgb, hexc("#ffb050"), (mat == "clay") * sstep(0.055, 0.02, np.min([np.linalg.norm(c.P - fr(0.075, x * 0.03, 0.004), axis=1) for x in (1, -1)], axis=0)) * 0.35), h
    w.paint = paint


GOL_CLIPS = {
    "Hit": X.HIT, "Death": X.DEATH,
    "Attack_Close": X.g(0.85, 0.38, (0.22, _p({"upperarm_R": ("a", (-0.6, 0.55, -0.1)), "forearm_R": ("a", (-0.2, -0.3, 0.8))}, chest=(-4, 0, -26), spine=(-2, 0, -10), hips_loc=(0, 0.06, 0))), ("H", _p({"upperarm_R": ("a", (0.0, -1, 0.0)), "forearm_R": ("a", (0.1, -1, 0.05))}, chest=(10, 0, 30), spine=(10, 0, 12), hips_loc=(0, -0.16, -0.06), **X.step())), (0.56, _p({"upperarm_R": ("a", (0.1, -0.95, -0.2)), "forearm_R": ("a", (0.3, -0.95, -0.1))}, chest=(10, 0, 32), spine=(10, 0, 12), hips_loc=(0, -0.15, -0.06), **X.step()))),
    "Clay_Fists": X.slam(1.25, 0.14),
    # Crushing Grip: takes hold, lifts, and closes.
    "Crushing_Grip": X.g(1.6, 0.62, (0.3, _p(_a((-0.7, -0.6, -0.4), (-0.2, -0.9, 0.0), (0.7, -0.6, -0.4), (0.2, -0.9, 0.0)), spine=(12, 0, 0), chest=(8, 0, 0), hips_loc=(0, 0.0, -0.1), **X.crouch(0.6))),
                         ("H", _p(_a((-0.35, -0.95, -0.3), (0.35, -0.9, 0.0), (0.35, -0.95, -0.3), (-0.35, -0.9, 0.0)), spine=(20, 0, 0), chest=(12, 0, 0), head=(-16, 0, 0), hips_loc=(0, -0.16, -0.1), **X.step())),
                         (0.95, _p(_a((-0.4, -0.95, 0.35), (0.3, -0.7, 0.6), (0.4, -0.95, 0.35), (-0.3, -0.7, 0.6)), spine=(-8, 0, 0), chest=(-8, 0, 0), head=(-10, 0, 0), jaw=(16, 0, 0), hips_loc=(0, -0.06, 0.0))),
                         (1.15, _p(_a((-0.25, -0.95, 0.3), (0.5, -0.65, 0.5), (0.25, -0.95, 0.3), (-0.5, -0.65, 0.5)), spine=(-4, 0, 0), chest=(-2, 0, 0), head=(-4, 0, 0), jaw=(20, 0, 0), hips_loc=(0, -0.08, -0.02)))),
    # Unbidden: the word flares, the head comes up, and nobody told it to.
    "Unbidden": X.g(1.6, 1.05, (0.35, _p(_a((-0.35, 0.0, -1), (-0.05, -0.1, -1), (0.35, 0.0, -1), (0.05, -0.1, -1)), spine=(16, 0, 0), chest=(14, 0, 0), neck=(14, 0, 0), head=(26, 0, 0), hips_loc=(0, 0.02, -0.05))),
                    (0.75, _p(_a((-0.7, 0.2, -0.6), (-0.4, -0.5, -0.4), (0.7, 0.2, -0.6), (0.4, -0.5, -0.4)), spine=(-10, 0, 0), chest=(-10, 0, 0), neck=(-6, 0, 0), head=(-12, 0, 0), hips_loc=(0, 0.02, 0.0), thigh_R=(-62, 0, 0), shin_R=(66, 0, 0))),
                    ("H", _p(_a((-0.7, -0.3, -0.5), (-0.3, -0.9, -0.1), (0.7, -0.3, -0.5), (0.3, -0.9, -0.1)), spine=(12, 0, 0), chest=(8, 0, 0), head=(-14, 0, 0), jaw=(24, 0, 0), hips_loc=(0, -0.22, -0.09), **X.step(1.2))),
                    (1.3, _p(spine=(8, 0, 0), head=(-6, 0, 0), jaw=(10, 0, 0), hips_loc=(0, -0.16, -0.06), **X.step(0.9)))),
}
GOL_SHOTS = X.pack(GOL_CLIPS, Idle=4.0, Walk=1.7, Run=1.0)


# ---- the Clockwork Golem: the same clay, and somebody has been improving it ----

def gear(w, c, axis, r, bone, mat, teeth=10, th=0.03, hub=0.3, ref=(0, 0, 1)):
    """A toothed brass wheel: a ring of teeth, a dished face, a hub."""
    ax = unit(axis)
    u = unit(v3(ref) - ax * (v3(ref) @ ax))
    v = np.cross(ax, u)
    c = v3(c)
    n = teeth * 4
    pt = lambda i, q, z: c + (u * math.cos(TAU * i / n) + v * math.sin(TAU * i / n)) * q + ax * z  # noqa: E731
    out = [r if (i % 4) < 2 else r * 0.8 for i in range(n)]
    rows = [w.g.verts([pt(i, out[i], z) for i in range(n)], bone, axis=tuple(ax)) for z in (-th / 2, th / 2)]
    inn = w.g.verts([pt(i, r * 0.62, th / 2) for i in range(0, n, 2)], bone, axis=tuple(ax))
    dis = w.g.verts([pt(i, r * 0.55, th * 0.12) for i in range(0, n, 2)], bone, axis=tuple(ax))
    for i in range(n):
        q = (i + 1) % n
        w.g.quad(rows[0][i], rows[0][q], rows[1][q], rows[1][i], mat=mat)
    m = n // 2
    for i in range(m):
        q = (i + 1) % m
        w.g.tri(rows[1][2 * i], rows[1][2 * i + 1], inn[i], mat=mat)
        w.g.quad(inn[i], rows[1][2 * i + 1], rows[1][(2 * i + 2) % n], inn[q], mat=mat)
        w.g.quad(dis[i], inn[i], inn[q], dis[q], mat="dark")
    cc = w.g.verts([c + ax * th * 0.12], bone, axis=tuple(ax))[0]
    for i in range(m):
        w.g.tri(cc, dis[i], dis[(i + 1) % m], mat=mat)
    lathe(w.g, c + ax * th * 0.1, tuple(ax), [(0, r * hub), (th * 0.7, r * hub), (th * 0.95, r * hub * 0.6)], 6, bone, "steel")


def _rivets(w, rows, bone, r=0.012, part=None):
    for q, n in rows:
        S.dome(w.g, q, n, (0, 0.3, 1), r, r, r * 0.7, bone, glow=False, rim=5, mat="brassd")


def clockwork(w):
    k = 2.45 / 1.8
    b, hd, fr = _golem_body(w, k, True)
    pin = w.pin("body")
    gz = 1.3 * k
    # the chest cut open, the works in it
    b.carve_ell((0, -0.155 * k, gz), (0.132 * k, 0.11 * k, 0.122 * k), k=0.008)
    ring = [v3((math.sin(t) * 0.137 * k, -0.158 * k + 0.02 * k * math.sin(t) ** 2, gz + math.cos(t) * 0.127 * k)) for t in np.linspace(0, TAU, 21)]
    tube(w.g, ring, [0.021] * 21, "chest", mat="brass", n=5, cap1=False)
    for i in range(10):
        S.dome(w.g, ring[2 * i] + v3((0, -0.018, 0)), (0, -1, 0), (0, 0, 1), 0.011, 0.011, 0.009, "chest", glow=False, rim=5, mat="steel")
    gear(w, (0.025 * k, -0.112 * k, gz + 0.012 * k), (0, -1, 0), 0.088 * k, "gear_1", "brass", 12, 0.03)
    gear(w, (-0.07 * k, -0.092 * k, gz - 0.062 * k), (0, -1, 0), 0.052 * k, "chest", "copper", 8, 0.026)
    gear(w, (-0.066 * k, -0.09 * k, gz + 0.07 * k), (0, -1, 0), 0.042 * k, "chest", "steel", 7, 0.024)
    lathe(w.g, (0.0, -0.06 * k, gz), (0, -1, 0), [(0, 0.05 * k), (0.012, 0.05 * k)], 10, "chest", "furnace", ref=(0, 0, 1))
    # the key in its back
    kz = 1.3 * k
    lathe(w.g, (0, 0.13 * k, kz), (0, 1, 0), [(-0.02, 0.055 * k), (0.018, 0.055 * k), (0.026, 0.042 * k)], 12, "chest", "brass", ref=(0, 0, 1))
    tube(w.g, [(0, 0.14 * k, kz), (0, 0.23 * k, kz)], [0.021, 0.019], "gear_2", mat="steel", n=6)
    for x in (1, -1):
        tube(w.g, [v3((x * (0.012 + 0.09 * (1 - math.cos(t)) * 0.9) * k, (0.245 + 0.0) * k, kz + math.sin(t) * 0.072 * k)) for t in np.linspace(0, TAU, 13)], [0.017] * 13, "gear_2", mat="brass", n=4, cap1=False)
    # brass: a shoulder plate, elbow pistons, a jaw hinge, a patch on the skull, knee caps, a boiler's worth of rivets
    for s, x in SIDES:
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        rows = []
        for i, q in enumerate(np.linspace(-0.5, 1.35, 5)):
            rows.append([w.surface("body", J + v3((x * math.sin(q) * 0.4, math.sin(p) * 0.22, math.cos(q) * 0.4)), n=(x * math.sin(q), math.sin(p) * 0.55, math.cos(q)), out=0.016, reach=0.2)[0] for p in np.linspace(-0.95, 0.95, 5)])
        S.sheet(w.g, rows, {f"shoulder_{s}": 0.5, f"upperarm_{s}": 0.5}, "brass", th=0.016, normal=lambda i, j, rows=rows, J=J: rows[i][j] - J)
        _rivets(w, [(rows[i][j] + unit(rows[i][j] - J) * 0.006, unit(rows[i][j] - J)) for i in (0, 2, 4) for j in (0, 4)] + [(rows[4][2] + unit(rows[4][2] - J) * 0.006, unit(rows[4][2] - J))], f"upperarm_{s}")
        v = unit(W_ - E)
        for q in (-1, 1):                                                                        # pistons down the forearm
            o = v3((0, q * 0.082 * k, 0)) + np.cross(v, (0, 1, 0)) * x * 0.0
            tube(w.g, [E + o + v * 0.01, lerp(E, W_, 0.5) + o], [0.018, 0.018], f"forearm_{s}", mat="brass", n=6, cap0=True)
            tube(w.g, [lerp(E, W_, 0.45) + o, lerp(E, W_, 0.92) + o], [0.0105, 0.0105], f"forearm_{s}", mat="steel", n=5)
        gear(w, E + np.cross(v, (0, 1, 0)) * -x * 0.07 * k, tuple(np.cross(v, (0, 1, 0)) * -x), 0.052 * k, f"forearm_{s}", "copper", 8, 0.024)
        Kn = w.H(f"shin_{s}")
        lathe(w.g, Kn + v3((0, -0.082 * k, 0)), (0, -1, 0.05), [(-0.012, 0.064 * k), (0.012, 0.06 * k), (0.03, 0.036 * k), (0.036, 0.012 * k)], 9, {f"thigh_{s}": 0.5, f"shin_{s}": 0.5}, "brass", ref=(0, 0, 1))
        An = w.H(f"foot_{s}")
        for q in (0.35, 0.8):                                                                      # hoops on the shins
            c = lerp(Kn, An, q)
            tube(w.g, [c + v3((math.sin(t) * 0.1 * k, math.cos(t) * 0.104 * k, 0)) * (1 / max(abs(math.sin(t)), abs(math.cos(t))) ** 0.55) for t in np.linspace(0, TAU, 17)], [0.013] * 17, f"shin_{s}", mat="brass", n=4, flat=0.6, ref=(1, 0, 0), cap1=False)
        gear(w, fr(-0.005, x * 0.086, -0.052), tuple(fr.x * x), 0.026 * fr.s, "head", "brass", 7, 0.018)
    for t in (0.15, 0.7):                                                                          # pipes from the works over the shoulder
        tube(w.g, list(curve([(0.1 * k, -0.13 * k, gz + 0.03 * k), (0.16 * k, -0.16 * k, (1.38 + 0.03 * t) * k), (0.13 * k + 0.05 * t, -0.07 * k, 1.5 * k), (0.09 * k + 0.05 * t, 0.07 * k, 1.5 * k), (0.06 * k, 0.15 * k, 1.38 * k)], 9)), [0.014] * 9, "chest", mat="copper", n=5)
    belt(w, "body", 1.045 * k, 0.27, "brass", th=0.022, n=21, reach=0.12)
    w.mats = {"clay": _clay("#6e655a", "#322d27", "#998f80", 3), "emet": _emet(fr, "#ffc060"), "brass": S.metal("#a57f34", "#463112", "#e8c878", rust="#3f7a68", rust_amt=0.14, seed=2), "brassd": S.metal("#7a5c26", "#33230c", "#b8944e", seed=3), "copper": S.metal("#a45c38", "#442213", "#dc9468", rust="#4a8a78", rust_amt=0.45, seed=4), "steel": S.metal("#7e848a", "#33373c", "#c2c8cc", seed=5), "dark": S.plain("#17120c", 0.3),
              "furnace": lambda c: (np.tile(hexc("#ff8a2a"), (len(c.P), 1)) * (0.5 + 0.7 * fbm(c.P, 30, 3, 2))[:, None], np.zeros(len(c.P), F), np.full(len(c.P), 0.8, F))}

    def paint(c, part, mat, rgb, h):
        d = np.linalg.norm(c.P - v3((0, -0.08 * k, gz)), axis=1)
        rgb = blend(rgb, hexc("#c0561c"), (mat == "clay") * sstep(0.17, 0.06, d) * 0.5)
        oil = sstep(0.6, 0.72, fbm(c.P * np.array([1, 1, 0.3], F), 9, 3, 17)) * (mat == "clay")
        return blend(rgb, hexc("#17120d"), oil * 0.55), h
    w.paint = paint


def clock_bones(rig):
    k = 2.45 / 1.8
    return [("gear_1", (0.025 * k, -0.112 * k, 1.312 * k), (0.025 * k, -0.212 * k, 1.312 * k), "chest"), ("gear_2", (0, 0.14 * k, 1.3 * k), (0, 0.24 * k, 1.3 * k), "chest")]


def tick(name, t, L, pose, R):
    """The works turn in jerks; the key turns back slowly. Whole turns a loop."""
    n = {"Idle": 1, "Walk": 1, "Run": 2}.get(name, 1)
    if name == "Death":
        u = 1 - (1 - min(1, t / L)) ** 2
    else:
        st = 12 * n
        a = t / L * st
        u = (math.floor(a) + min(1, (a % 1) * 3)) / st * n
    from mathutils import Euler
    for b, a in (("gear_1", TAU * u), ("gear_2", -TAU * u)):
        r = R.rest[b]
        pose[b] = (r.inverted() @ Euler((0, a, 0), "XYZ").to_quaternion() @ r, None)


def _biped(name, h_, clips, fn, base, shots, h=0.0062, walk=None, run=None, glow=(1, 1, 1), hold=None, post=None, **kw):
    return lambda: S.build(name, "biped", h_, clips, fn, lambda rig: MA.humanoid(rig, base, *shots, hold=hold, walk=walk, run=run, drop=("Attack_Ranged",), post=post), tail=False, glow=glow, h=h, **kw)


_HEAVY = dict(walk=dict(thigh=20, bob=0.03), run=dict(thigh=30))
MONSTERS = {
    "mare": _biped("mare", 1.95, ["Creep", "Ride", "Slip Away"], mare, _mare_base(1.0), MARE_SHOTS, walk=dict(thigh=20, bob=0.02), run=dict(thigh=32), glow=(0.9, 0.94, 1.0), extra_bones=mare_bones(1.95 / 1.8, 1.72 * 1.95 / 1.8)),
    "mother-of-mares": _biped("mother-of-mares", 2.75, ["Stampede", "Ride", "Brood", "Slip Away"], mother, _mare_base(0.24, 0.62), MOTHER_SHOTS, h=0.0088, walk=dict(thigh=22), run=dict(thigh=36), glow=(0.9, 0.94, 1.0), extra_bones=mare_bones(2.75 / 1.8, 1.72 * 2.75 / 1.8)),
    "night-foal": _biped("night-foal", 1.3, ["Nip", "Kick", "Shy Away"], foal, _mare_base(0.5, 0.7), FOAL_SHOTS, h=0.0046, walk=dict(thigh=24), run=dict(thigh=36), glow=(0.9, 0.94, 1.0), extra_bones=mare_bones(1.3 / 1.8, 1.77 * 1.3 / 1.8)),
    "night-hag": _biped("night-hag", 1.72, ["Crooked Claws", "Ride the Sleeper", "Snuff the Lights"], night_hag, HAG_BASE, HAG_SHOTS, h=0.0058, walk=dict(thigh=18), run=dict(thigh=30), glow=(1.0, 0.55, 0.2)),
    "erlking": lambda: S.build("erlking", "floater", 2.2, ["Soft Whispers", "His Daughters", "Come With Me"], erlking, lambda rig: MA.floater(rig, ERL_BASE, *ERL_SHOTS, hover=0.03, stride=(1.5, 2.6)), glow=(0.62, 0.82, 1.0), h=0.0072),
    "golem": _biped("golem", 2.4, ["Clay Fists", "Crushing Grip", "Unbidden"], golem, GOL_BASE, GOL_SHOTS, h=0.0088, glow=(1.0, 0.75, 0.3), **_HEAVY),
    "clockwork-golem": _biped("clockwork-golem", 2.45, ["Clay Fists", "Crushing Grip", "Unbidden"], clockwork, GOL_BASE, GOL_SHOTS, h=0.009, glow=(1.0, 0.75, 0.3), extra_bones=clock_bones, post=tick, **_HEAVY),
}
