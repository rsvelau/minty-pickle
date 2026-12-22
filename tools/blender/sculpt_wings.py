"""Midnight Shift: the ones on the wing, sculpted (see sculpt_kit.py, sculpt_monsters.py): the Manananggal, the Ahool
and the Sluagh. Their looks follow the figures they replace (src/render/monsterModels.js). All stand on the floater
rig, its skirt chains cut away for wing bones, legs or birds."""

import math

import bpy
import numpy as np
from mathutils import Euler, Quaternion, Vector

import make_beast_anims as MB
import make_monster_anims as MA
import make_monsters as M1
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p, _sym
from sculpt_folk import crown  # noqa: F401
from sculpt_ghosts import _w, hair_cap
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3  # noqa: F401
from sculpt_night import ghost_faces
from sculpt_parts import SIDES, Frame
from sculpt_spirits import hollow_eyes, mane

TAU = 2 * math.pi
_a = X._arms


# ---- rigs -------------------------------------------------------------------------------------------------------

def cut(rig, drop):
    """Take away the skirt bones that `drop` names (an extra_bones step, before the new ones go in)."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    for n in [b.name for b in eb if drop(b.name)]:
        eb.remove(eb[n])
    bpy.ops.object.mode_set(mode="OBJECT")


def mirror(bones):
    """Left-hand bones and their right-hand twins."""
    m = lambda n: n[:-2] + "_R" if n.endswith("_L") else n  # noqa: E731
    f = lambda p: (-p[0], p[1], p[2])  # noqa: E731
    return [b for n, h, t, p in bones for b in ((n, h, t, p), (m(n), f(h), f(t), m(p)))]


# ---- wings ------------------------------------------------------------------------------------------------------

def bat_wing(w, x, names, J, E, W_, tips, root, body, mats=("wing", "wbone"), r=0.022, seed=1, bow=0.05, claw=0.09, rag=0.06, arm=True):
    """A bat's wing on three bones: the arm J-E-W, a finger from the wrist to each tip (leading edge first), the
    membrane between them, scalloped and torn at its hem, and joined to the flank at `root`. x: +1 left, -1 right.
    body(p): the weights where it meets the body."""
    sd = "L" if x > 0 else "R"
    n1, n2, n3 = (f"{n}_{sd}" for n in names)
    J, E, W_, root = (v3(p) for p in (J, E, W_, root))
    tips = [v3(t) for t in tips]
    M = v3((x, 1, 1))
    rng = np.random.default_rng(seed)

    def wts(p):
        q = abs(float(p[0]))
        b = float(sstep(J[0] - 0.02, J[0] + 0.13, q))
        m = float(sstep(E[0] - 0.1, E[0] + 0.1, q))
        t = float(sstep(W_[0] - 0.05, W_[0] + 0.13, q))
        out = {n1: b * (1 - m), n2: b * m * (1 - t), n3: b * m * t}
        for n, v in (body(p) if b < 1 else {}).items():
            out[n] = out.get(n, 0) + (1 - b) * v
        return {n: v for n, v in out.items() if v > 0.01}

    span = unit(tips[0] - J)
    drop = unit(tips[-1] - W_)
    nrm = unit(np.cross(span, drop))
    nrm = nrm if nrm[1] > 0 else -nrm                       # the membrane billows backwards
    fingers = [[W_ + (t - W_) * u + (tips[0] - W_) * 0.0 + nrm * bow * math.sin(math.pi * u) * 0.6 + v3((0, 0, 0.05)) * math.sin(math.pi * u) for u in np.linspace(0, 1, 6)] for t in tips]

    def sheet(rows):
        S.sheet(w.g, [[p * M for p in r_] for r_ in rows], wts, mats[0], th=0.005, normal=lambda i, j: tuple(-nrm * M), dens=0.75, axis=(0, 0, -1))

    def at(path, u):
        i = min(int(u * (len(path) - 1)), len(path) - 2)
        return lerp(path[i], path[i + 1], u * (len(path) - 1) - i)

    for a, b in zip(fingers, fingers[1:]):
        cols = np.linspace(0, 1, 6)
        hem = [1 - 0.2 * math.sin(math.pi * s) - (rng.uniform(0, rag) if 0 < s < 1 else 0) for s in cols]
        sheet([[lerp(at(a, u * h_), at(b, u * h_), s) + nrm * bow * math.sin(math.pi * s) * u for s, h_ in zip(cols, hem)] for u in (0.03, 0.3, 0.55, 0.8, 1.0)])
    top = [W_, lerp(W_, E, 0.5), E, lerp(E, J, 0.5), J]                                # the great inner panel, arm to flank
    last = fingers[-1]
    cols = np.linspace(0, 1, 9)
    rows = []
    hem = [0.0 if s in (0, 1) else 0.17 * math.sin(math.pi * s) + rng.uniform(0, rag) for s in cols]
    for u in (0.0, 0.25, 0.5, 0.75, 1.0):
        row = []
        for s, h_ in zip(cols, hem):
            lo_ = lerp(last[-1], root, s)
            q = u * (1 - h_)
            p = lerp(at(top, s), lo_, q)
            if s == 0:
                p = at(last, u)
            row.append(p + nrm * bow * 1.3 * math.sin(math.pi * s) * u)
        rows.append(row)
    sheet(rows)
    sheet([[lerp(J, W_, s) + v3((0, -0.01, 0.0)) for s in (0.05, 0.35, 0.65, 0.97)], [at([J, E, W_], s) for s in (0.05, 0.35, 0.65, 0.97)]])       # and the web before the elbow
    for f, rr in zip(fingers, (1.0, 0.85, 0.8, 0.8)):
        tube(w.g, [p * M for p in f], [r * 0.52 * rr * q for q in (1.15, 0.85, 1.0, 0.7, 0.55, 0.2)], wts, mat=mats[1], n=5, dens=0.8)
        spike(w.g, f[-1] * M, (f[-1] + unit(f[-1] - f[-2]) * 0.05) * M, r * 0.3, wts(f[-1] * M), ("#8d7f66", "#d9cdb0"), sides=3)
    if arm:
        pts = [J, lerp(J, E, 0.3), lerp(J, E, 0.7), E, lerp(E, W_, 0.3), lerp(E, W_, 0.75), W_]
        tube(w.g, [p * M for p in pts], [r * q for q in (1.5, 1.7, 1.15, 1.25, 1.3, 0.9, 1.15)], wts, mat=mats[1], n=8, cap0=True)
    up = unit(W_ - E)
    for dx, L in ((0.0, 1.0), (0.35, 0.6)):
        a = W_ + v3((dx * 0.06, -0.008, 0.005))
        spike(w.g, a * M, (a + (up * 0.7 + v3((0.25 * dx, -0.75, 0.25))) * claw * L) * M, r * 0.62, n3, ("#5a4c3a", "#e6dabe"), sides=5, steps=3, bend=(0, 0, claw * 0.3))
    return wts


def wing_beat(names, amp=(20, 14, 16), rate=2.2, extra=None):
    """post: the wings keep beating through every one-shot, dying away at its ends."""
    def post(name, t, L, pose, R):
        if name in ("Idle", "Walk", "Run"):
            k = 0.0
        else:
            k = math.sin(math.pi * min(1.0, t / L)) * (0.0 if name == "Death" else 1.0)
        ph = TAU * max(1, round(rate * L)) * t / L
        if k:
            for s, x in SIDES:
                for i, n in enumerate(names):
                    b = f"{n}_{s}"
                    r = R.rest[b]
                    d = Euler((0, math.radians(-x * k * amp[i] * math.sin(ph - 0.7 * i)), 0), "XYZ").to_quaternion()
                    pose[b] = (pose[b][0] @ (r.inverted() @ d @ r), pose[b][1])
        if extra:
            extra(name, t, L, pose, R)
    return post


# ============================================================================================
# The Manananggal: a woman from the waist up, on a bat's wings, trailing what she left behind
# ============================================================================================

MK_ = 1.9 / 1.8
MAN_W = [(0.075, 0.1, 1.42), (0.38, 0.2, 1.66), (0.7, 0.12, 1.9)]
MAN_TIP = [(1.36, 0.2, 1.93), (1.34, 0.32, 1.42), (1.02, 0.38, 1.06), (0.6, 0.36, 0.94)]


def _man_bones(rig):
    cut(rig, lambda n: n.startswith("skirt_") and (n.endswith("_3") or n == "skirt_4_2"))
    k = MK_
    J, E, W_ = (tuple(q * k for q in p) for p in MAN_W)
    T_ = tuple(q * k for q in MAN_TIP[0])
    return mirror([("wing_1_L", J, E, "chest"), ("wing_2_L", E, W_, "wing_1_L"), ("wing_3_L", W_, T_, "wing_2_L")])


def _guts(k):
    """Skirt weights on chains of two."""
    f = _w(M1.skirt_weights(k))

    def g(p):
        out = {}
        for n, v in f(p).items():
            n = "skirt_4_1" if n.startswith("skirt_4") else n.replace("_3", "_2")
            out[n] = out.get(n, 0) + v
        return out
    return g


def manananggal(w):
    k = MK_
    b = w.part("body", k=0.035, tau=0.022)
    A.trunk(b, k, "blouse", gaunt=0.45, muscle=0.05, width=0.92)
    b.cap((0, 0.01, 1.06 * k), (0, 0.01, 0.97 * k), 0.112 * k, 0.09 * k, bone="hips", mat="skin", k=0.03)
    b.ell((0, 0.01, 0.945 * k), [a * k for a in (0.1, 0.075, 0.045)], bone="hips", mat="gut", k=0.012)           # the cut
    A.ribs(b, (0, 0.0, 1.22 * k), (0.125 * k, 0.095 * k, 0.15 * k), "blouse", k, n=5, gap=0.032, th=0.006, drop=0.03, bone="chest")
    A.spine_knobs(b, [(0, 0.1 * k, 1.42 * k), (0, 0.115 * k, 1.25 * k), (0, 0.095 * k, 1.05 * k)], 0.012, "skin", ("chest", "spine", "hips"), n=9)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.044, 0.032, 0.024), "skin", muscle=0.25, knob=0.6)
        A.hand(b, w, s, 1.3, "skin", claw=0.13, curl=(14, 24, 20), spread=16, finger=1.35, fat=0.72, claw_col=("#5c4a38", "#efe2c4"), claw_r=0.0068, claw_bend=0.8)
        b.ell((x * 0.07 * k, 0.095 * k, 1.42 * k), [a * k for a in (0.06, 0.035, 0.08)], axis=(x * 0.3, 1, 0), bone="chest", mat="skin", k=0.03)     # the wings' shoulders
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.018, 1.62 * k), 0.034 * k, "skin", k=k, cords=1.0)
    fr = Frame((0, -0.02, 1.7 * k), (0, -1, -0.06), 1.12 * k)
    hd = w.part("head", k=0.02, share=0.7, res=0.0044, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.85, brow=1.0, nose=0.85, chin=0.95, jaw_open=34, wide=0.94, socket=1.35, cheek=1.2, ears=None, tooth=("#b9ab84", "#f2ead2"), teeth="fangs", eye=0.0092, long=1.06, brow_tilt=1.3, mouth_w=1.3)
    hair_cap(w, fr, vol=1.04)

    def hw(p):
        c = float(sstep(1.62 * k, 1.42 * k, p[2]))
        d = float(sstep(1.3 * k, 1.05 * k, p[2]))
        return {"head": 1 - c, "chest": c * (1 - d), "spine": c * d} if c > 0 else {"head": 1.0}
    mane(w, fr, k, 40, (0.55, 0.85), 0.021, seed=21, lo=58, hi=302, z=(0.02, 0.105), out=0.09, wob=(0.015, 0.04), wts=hw)
    mane(w, fr, k, 14, (0.35, 0.6), 0.014, seed=22, lo=42, hi=318, z=(0.06, 0.115), out=0.13, wob=(0.02, 0.045), wts=hw)
    # the tongue: long, thin, feeling about before her
    tg = [fr(0.05, 0, -0.07), fr(0.1, 0, -0.082), fr(0.15, 0.012, -0.12), fr(0.165, 0.03, -0.2), fr(0.17, 0.02, -0.29), fr(0.195, -0.02, -0.36), fr(0.235, -0.035, -0.385)]
    tube(w.g, list(curve([tuple(p) for p in tg], 11)), [0.0135, 0.014, 0.0125, 0.0115, 0.0105, 0.0095, 0.0085, 0.0075, 0.006, 0.004, 0], "jaw", mat="tongue", n=6, tip=True, flat=0.7)
    # what she trails
    gw = _guts(k)
    rng = np.random.default_rng(4)
    for i in range(11):
        t = TAU * i / 11 + 0.3
        p0 = v3((math.sin(t) * 0.06 * k, 0.01 - math.cos(t) * 0.045 * k, 0.95 * k))
        L, ph, r = rng.uniform(0.3, 0.66), rng.uniform(0, 6.28), rng.uniform(0.013, 0.027)
        path = [p0] + [p0 + v3((math.sin(t) * 0.13 * q + 0.035 * math.sin(ph + q * 9), -math.cos(t) * 0.1 * q + 0.035 * math.cos(ph + q * 8), -L * q)) for q in (0.2, 0.4, 0.6, 0.8, 1.0)]
        c = curve([tuple(p) for p in path], 10)
        tube(w.g, list(c), [r * (1 + 0.28 * math.sin(j * 2.3 + i)) * (1 - 0.5 * j / 9) for j in range(9)] + [0], gw, mat="gut", n=5, tip=True, dens=0.7)
    for i in range(7):                                                                                             # the stump of the spine
        z = (0.93 - 0.036 * i) * k
        y = 0.045 + 0.006 * i
        b2 = gw((0, y, z))
        tube(w.g, [(0, y, z), (0, y + 0.002, z - 0.03)], [0.02 - 0.0015 * i, 0.016 - 0.0015 * i], b2, mat="bone", n=6, cap0=True, dens=0.7)
        spike(w.g, (0, y + 0.01, z - 0.012), (0, y + 0.042, z - 0.026), 0.007, b2, ("#a3957a", "#ddd0b2"), sides=3)
    for i in range(16):                                                                                            # skin and blouse, torn off short
        t = TAU * (i + rng.uniform(-0.3, 0.3)) / 16
        o = v3((math.sin(t), -math.cos(t) * 0.8, 0))
        p = o * 0.1 * k + v3((0, 0.01, 1.0 * k))
        tube(w.g, [p, p + o * 0.012 + v3((0, 0, -0.05)), p + o * 0.004 + v3((0, 0, -rng.uniform(0.08, 0.15)))], [0.024, 0.017, 0], "hips", mat="blouse" if i % 3 else "gut", n=3, tip=True, flat=0.3, ref=tuple(o), dens=0.7)
    J, E, W_ = (tuple(q * k for q in p) for p in MAN_W)
    for s, x in SIDES:
        bat_wing(w, x, ("wing_1", "wing_2", "wing_3"), J, E, W_, [tuple(q * k for q in p) for p in MAN_TIP], (0.075 * k, 0.1 * k, 1.12 * k), lambda p: {"chest": 1.0} if p[2] > 1.3 * k else {"spine": 1.0}, r=0.021, seed=6 if x > 0 else 9, rag=0.09)
    w.flow = {"hair": (0, 0.1, -1), "blouse": (0, 0, -1)}
    w.mats = {"skin": S.skin("#b88870", "#6e4438", "#dcb299", vein="#5c2f3c", vein_amt=0.55, wrinkle=0.5, seed=1, blush="#a35a4c"), "lip": S.skin("#7a2226", "#380a0e", "#a84a4a", seed=2), "gum": S.skin("#4a0e12", "#1c0406", "#7e2a2c", seed=3),
              "tongue": S.skin("#a03040", "#5a101c", "#d06a72", seed=4, wrinkle=0.8), "gut": S.skin("#7a1418", "#38060a", "#b8444a", vein="#4c0a2a", vein_amt=0.8, wrinkle=0.8, mottle=1.0, seed=5), "bone": S.bone(seed=6), "hair": S.hair("#120c0c", "#040303", "#3a2c2a", seed=7, freq=150),
              "blouse": S.cloth("#b3a288", "#6c5a46", "#d8cab0", seed=8, weave=380, fold=0.8, stain="#4a1412", stain_amt=0.45), "wing": _membrane("#43292a", "#1a1012", "#6d4540", 9), "wbone": S.skin("#2f2021", "#120b0c", "#5a4140", wrinkle=0.8, seed=10)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#2a1012", r=0.031, amt=0.85)
        bl = mat == "blouse"
        torn = bl * (1 - A.ragged(Q, 1.05 * k, amp=0.05, seed=5)) * (part == "body")                             # skin through the blouse's rents
        torn = np.maximum(torn, bl * (part == "body") * sstep(0.66, 0.72, fbm(Q, 9, 3, 12)))
        rgb = blend(rgb, hexc("#a87762"), torn * 0.9)
        rgb = S.blood(rgb, Q, [fr(0.09, 0.012, -0.08), fr(0.085, -0.014, -0.09), (0.0, -0.1, 1.45 * k)], 0.045, seed=2, amt=0.85, run=4)
        rgb = S.blood(rgb, Q, [(0, -0.1, 0.99 * k), (0.09, 0, 0.99 * k), (-0.09, 0, 0.99 * k), (0, 0.1, 0.99 * k)], 0.075, seed=6, amt=0.9, run=1.5)
        for s in "LR":
            rgb = S.blood(rgb, Q, [w.T(f"hand_{s}")], 0.08, seed=3, amt=0.8)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.16, 2.0), (w.T("hand_L"), 0.12, 1.2), (w.T("hand_R"), 0.12, 1.2)]


def _membrane(base, dark, light, seed):
    """Bat's leather: thin and warm between the fingers, veined, wrinkled along the span, scarred."""
    sk = S.skin(base, dark, light, vein="#7a2f2c", vein_amt=0.9, wrinkle=1.0, mottle=1.0, seed=seed, scale=1.6)

    def f(c):
        rgb, h = sk(c)
        n = fbm(c.P * np.array([0.5, 1, 1.6], F), 26, 3, seed + 3)
        rgb = rgb * (0.75 + 0.5 * n)[:, None]
        return blend(rgb, hexc(light), sstep(0.72, 0.78, fbm(c.P, 14, 2, seed + 5)) * 0.45), h + 0.003 * n
    return f


def k_(names, L, hit, keys):
    """A gesture on the wing: keys = (time, pose, wings' (up, mid, out[, back[, sweep]]))."""
    return X.g(L, hit, *[(t, MA.merge(p, MA.wings(names, *wg))) for t, p, wg in keys])


def with_wings(names, shot, ups):
    """A roster gesture with the wings set at each of its middle keys."""
    L, hit, ks = shot
    it = iter(ups)
    return L, hit, [(t, p if p is None else MA.merge(p, MA.wings(names, *next(it, ups[-1])))) for t, p in ks]


MW = ("wing_1", "wing_2", "wing_3")
MAN_BASE = {**_sym("upperarm", 0.6, -0.45, -0.6), **_sym("forearm", 0.1, -0.95, -0.1), "head": ("r", (-2, 0, 0)), "hips": ("r", (6, 0, 0))}


def _man_shots():
    down, up = (-34, -18, -14, 4), (40, 14, 10, 0)
    return X.pack(X.flow({
        "Hit": with_wings(MW, X.HIT, [(24, 20, 20, 14), (10, 6, 6, 4)]),
        "Death": (1.25, None, [(0.0, None),
                               (0.25, _p(_a((-0.9, -0.2, 0.3), (-0.6, -0.4, 0.8), (0.9, -0.2, 0.3), (0.6, -0.4, 0.8)), MA.wings(MW, 44, 24, 20), spine=(-16, 0, 0), chest=(-14, 0, 0), head=(-26, 0, 0), jaw=(30, 0, 0), hips_loc=(0, 0.06, 0.12))),
                               (0.65, _p(_a((-0.7, -0.4, 0.5), (-0.4, -0.5, 0.8), (0.7, -0.4, 0.5), (0.4, -0.5, 0.8)), MA.wings(MW, 52, 20, 30, 20), hips=(34, 12, 0), spine=(12, 0, 6), head=(-8, 0, 12), jaw=(26, 0, 0), hips_loc=(0, 0, -0.45))),
                               (1.0, _p(_a((-0.8, -0.3, 0.45), (-0.5, -0.8, 0.3), (0.7, -0.6, 0.3), (0.2, -0.9, 0.3)), MA.wings(MW, 2, -16, -18, 20), hips=(74, 6, 0), spine=(10, 0, 8), chest=(4, 0, 0), neck=(-8, 0, 0), head=(-6, 0, 30), jaw=(16, 0, 0), hips_loc=(0, -0.05, -0.86))),
                               (1.25, _p(_a((-0.8, -0.3, 0.45), (-0.5, -0.8, 0.3), (0.7, -0.6, 0.3), (0.2, -0.9, 0.3)), MA.wings(MW, -16, -22, -20, 20), hips=(78, 6, 0), spine=(8, 0, 8), chest=(2, 0, 0), neck=(-6, 0, 0), head=(-2, 0, 34), jaw=(12, 0, 0), hips_loc=(0, -0.05, -0.9)))]),
        "Attack_Close": with_wings(MW, X.claw("R", 0.75), [up, down, (-10, -6, -4)]),
        # Swooping Claws: up on a great downstroke, then on them, both hands raking.
        "Swooping_Claws": k_(MW, 1.05, 0.52, [
            (0.28, _p(_a((-0.7, 0.2, 0.7), (-0.2, -0.4, 1), (0.7, 0.2, 0.7), (0.2, -0.4, 1)), hips=(-14, 0, 0), spine=(-8, 0, 0), head=(18, 0, 0), jaw=(8, 0, 0), hips_loc=(0, 0.16, 0.3)), (50, 20, 14, 4)),
            ("H", _p(_a((-0.3, -1, -0.1), (-0.05, -1, -0.25), (0.3, -1, -0.1), (0.05, -1, -0.25)), hips=(46, 0, 0), spine=(10, 0, 0), chest=(6, 0, 0), neck=(-20, 0, 0), head=(-26, 0, 0), jaw=(32, 0, 0), hips_loc=(0, -0.42, -0.12)), (-26, -22, -10, 34, 16)),
            (0.72, _p(_a((0.2, -0.8, -0.6), (0.5, -0.6, -0.6), (-0.2, -0.8, -0.6), (-0.5, -0.6, -0.6)), hips=(40, 0, 0), spine=(14, 0, 8), chest=(8, 0, 0), neck=(-16, 0, 0), head=(-20, 0, -10), jaw=(20, 0, 0), hips_loc=(0, -0.34, -0.1)), (24, 8, 0, 16, 8))]),
        # Through the Thatch: she hangs over the roof, and the tongue and one long arm go down through it.
        "Through_the_Thatch": k_(MW, 1.3, 0.62, [
            (0.32, _p(_a((-0.6, -0.3, 0.6), (0.2, -0.7, 0.7), (0.6, -0.3, 0.6), (-0.2, -0.7, 0.7)), hips=(30, 0, 0), spine=(10, 0, 0), head=(-10, 16, 0), jaw=(4, 0, 0), hips_loc=(0, 0.05, 0.36)), (38, 12, 8)),
            ("H", _p(_a((-0.15, -0.55, 1.0), (0.05, -0.4, 1.0), (0.9, 0.1, 0.4), (0.7, -0.6, 0.4)), hips=(96, 0, 0), spine=(22, 0, 8), chest=(14, 0, 10), neck=(10, 0, 0), head=(-14, 0, 0), jaw=(30, 0, 0), hips_loc=(0, -0.3, 0.16)), (30, 10, 0, 12)),
            (0.86, _p(_a((-0.15, -0.55, 1.0), (0.2, -0.3, 1.0), (0.9, 0.1, 0.4), (0.7, -0.6, 0.4)), hips=(100, 0, 6), spine=(24, 0, 14), chest=(14, 0, 16), neck=(10, 0, 0), head=(-8, 0, 12), jaw=(34, 0, 0), hips_loc=(0, -0.3, 0.08)), (34, 14, 4, 12)),
            (1.08, _p(_a((-0.4, -0.6, -0.3), (0.3, -0.7, 0.5), (0.5, -0.5, -0.4), (0.0, -0.9, 0.2)), hips=(30, 0, 0), spine=(4, 0, 0), jaw=(14, 0, 0), hips_loc=(0, -0.05, 0.2)), (-20, -14, -8))]),
        # Rejoin: she looks back towards home, gathers herself and is up and away.
        "Rejoin": k_(MW, 1.2, 0.66, [
            (0.3, _p(_a((-0.4, -0.4, -0.8), (0.3, -0.8, 0.1), (0.4, -0.4, -0.8), (-0.3, -0.8, 0.1)), hips=(12, 0, 30), spine=(10, 0, 12), head=(4, 0, 40), hips_loc=(0, 0.05, -0.18)), (46, 22, 16)),
            ("H", _p(_a((-0.3, 0.3, -1), (-0.1, 0.2, -1), (0.3, 0.3, -1), (0.1, 0.2, -1)), hips=(-22, 0, 46), spine=(-8, 0, 6), neck=(-14, 0, 0), head=(-16, 0, 10), jaw=(26, 0, 0), hips_loc=(0, 0.2, 0.5)), (-44, -20, -12)),
            (0.9, _p(_a((-0.4, 0.1, -0.9), (-0.1, -0.4, -0.9), (0.4, 0.1, -0.9), (0.1, -0.4, -0.9)), hips=(-6, 0, 26), spine=(-2, 0, 4), head=(-4, 0, 10), jaw=(10, 0, 0), hips_loc=(0, 0.12, 0.3)), (30, 10, 8))]),
    }), Idle=2.4, Walk=1.2, Run=0.8)


def _sway(name, t, L, pose, R):
    """The entrails swing, a little behind her."""
    for i in (1, 2, 3, 4):
        for j in (1, 2):
            b = f"skirt_{i}_{j}"
            if b not in R.rest:
                continue
            r = R.rest[b]
            ph = TAU * 2 * t / L - j * 0.9 + i * 1.4
            tr = {"Walk": 16, "Run": 24}.get(name, 0)
            d = Euler((math.radians(tr + (7 + 4 * j) * math.sin(ph)), math.radians(6 * j * math.cos(ph)), 0), "XYZ").to_quaternion()
            pose[b] = (pose[b][0] @ (r.inverted() @ d @ r), pose[b][1])


def _man_anims(rig):
    MA.flyer(rig, MAN_BASE, *_man_shots(), MW, hover=0.22, bob=0.08, lean=(26, 50), post=wing_beat(MW, extra=_sway))


# ============================================================================================
# The Ahool: a giant bat with an ape's face, its wings as wide as a car
# ============================================================================================

AH_W = [(0.17, 0.05, 1.44), (0.5, 0.13, 1.3), (0.88, 0.0, 1.66)]
AH_TIP = [(1.58, 0.06, 1.72), (1.52, 0.2, 1.16), (1.16, 0.28, 0.82), (0.7, 0.28, 0.74)]
AW = ("upperarm", "forearm", "hand")


def _ahool_bones(rig):
    cut(rig, lambda n: n.startswith("skirt_"))
    return mirror([("thigh_L", (0.1, 0.02, 0.99), (0.19, -0.17, 0.9), "hips"), ("shin_L", (0.19, -0.17, 0.9), (0.16, -0.02, 0.69), "thigh_L"), ("foot_L", (0.16, -0.02, 0.69), (0.16, -0.15, 0.62), "shin_L")])


def _ahool_arms(rig):
    """prep: its arms are its wings: the arm bones laid along them."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    J, E, W_ = AH_W
    for s, x in SIDES:
        m = lambda p: Vector((p[0] * x, p[1], p[2]))  # noqa: E731,B023
        for n, a, b in (("shoulder", (0.04, 0.04, 1.42), J), ("upperarm", J, E), ("forearm", E, W_), ("hand", W_, AH_TIP[0])):
            q = eb[f"{n}_{s}"]
            q.use_connect = False
            q.head, q.tail = m(a), m(b)
        q = eb.get(f"socket_hand_{s}")
        if q:
            q.head, q.tail = m((0.92, -0.03, 1.66)), m((0.92, -0.13, 1.66))
    bpy.ops.object.mode_set(mode="OBJECT")


def ahool(w):
    b = w.part("body", k=0.055, tau=0.03)
    b.ell((0, 0.02, 1.02), (0.15, 0.13, 0.13), bone="hips", mat="fur")
    b.ell((0, 0.0, 1.17), (0.165, 0.145, 0.15), bone="spine", mat="belly", k=0.06)
    b.ell((0, -0.02, 1.37), (0.215, 0.17, 0.18), bone="chest", mat="fur", k=0.06)
    b.ell((0, 0.09, 1.42), (0.2, 0.12, 0.15), bone="chest", mat="fur", k=0.06)
    for s, x in SIDES:
        J, E, W_ = (v3(p) * v3((x, 1, 1)) for p in AH_W)
        b.ell((x * 0.085, -0.135, 1.38), (0.1, 0.055, 0.085), axis=(x * 0.35, -1, 0.1), bone="chest", mat="belly", k=0.03)          # the great flight muscles
        b.cap((x * 0.07, 0.04, 1.47), J, 0.09, 0.1, bone=("chest", f"shoulder_{s}"), mat="fur", k=0.05)
        b.cap(J, lerp(J, E, 0.55), 0.088, 0.062, bone=(f"shoulder_{s}", f"upperarm_{s}"), mat="fur", k=0.045)
        b.cap(lerp(J, E, 0.5), E, 0.062, 0.042, bone=(f"upperarm_{s}", f"upperarm_{s}"), mat="fur", k=0.03)
        b.cap(E, lerp(E, W_, 0.5), 0.046, 0.04, bone=(f"forearm_{s}", f"forearm_{s}"), mat="hide", k=0.02)
        b.cap(lerp(E, W_, 0.5), W_, 0.04, 0.03, bone=(f"forearm_{s}", f"forearm_{s}"), mat="hide", k=0.02)
        b.ell(W_, (0.042, 0.036, 0.04), bone=f"hand_{s}", mat="hide", k=0.02)
        H, K, Ft, T_ = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}"), w.T(f"foot_{s}")
        b.cap(H, K, 0.085, 0.056, bone=("hips", f"thigh_{s}"), mat="fur", k=0.045)
        b.cap(K, Ft, 0.05, 0.03, bone=(f"shin_{s}", f"shin_{s}"), mat="hide", k=0.025)
        b.ell(lerp(Ft, T_, 0.3), (0.036, 0.055, 0.026), axis=tuple(unit(T_ - Ft)), bone=f"foot_{s}", mat="hide", k=0.02)
        for i in range(4):                                                                                        # the feet: hooks to carry a man off by
            o = (i - 1.5) * 0.024
            p = lerp(Ft, T_, 0.45) + v3((o, 0, 0))
            q = p + v3((o * 0.9, -0.075, -0.012))
            r_ = q + v3((o * 0.4, -0.03, -0.045))
            b.chain([p, q, r_], [0.0145, 0.0135, 0.0125], f"foot_{s}", mat="hide", k=0.007)
            spike(w.g, r_, r_ + v3((o * 0.3, 0.035, -0.105)), 0.0125, f"foot_{s}", ("#7c6d54", "#efe4ca"), sides=5, steps=3, bend=(0, -0.035, 0))
        p = lerp(Ft, T_, 0.05)
        spike(w.g, p, p + v3((0, 0.03, -0.09)), 0.012, f"foot_{s}", ("#7c6d54", "#efe4ca"), sides=5, steps=2, bend=(0, 0.03, 0))
    b.cap((0, 0.02, 1.47), (0, -0.07, 1.6), 0.105, 0.085, bone=("chest", "neck"), mat="fur", k=0.05)
    b.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 1, 0.5], F), 24, 3, 4) - 0.5)
    # the head: an ape's face, flat and creased, in a bat's fur
    fr = Frame((0, -0.1, 1.68), (0, -1, -0.12), 1.5)
    hd = w.part("head", k=0.03, share=0.75, res=0.0062, tau=0.018)
    A.human_head(hd, w, fr, "face", gum="gum", lip="face", gaunt=0.0, brow=1.75, nose=0.42, nose_w=2.1, chin=0.75, jaw_open=26, wide=1.16, socket=1.5, cheek=1.35, ears=None, tooth=("#b5a47c", "#f0e6cc"), teeth="fangs", glow_eye=False, eye_up=0.003, mouth_w=1.4, tooth_len=1.5, brow_tilt=0.7)
    fr.cap(hd, (0.07, 0.0, -0.036), (0.082, 0, -0.045), 0.036, 0.03, bone="head", mat="face", k=0.03)                 # the muzzle
    fr.ell(hd, (-0.035, 0, 0.055), (0.1, 0.112, 0.092), bone="head", mat="fur", k=0.03)
    for s, x in SIDES:
        fr.ell(hd, (-0.005, x * 0.082, -0.01), (0.03, 0.06, 0.072), bone="head", mat="fur", k=0.03)                    # cheek ruff
        c, n = fr(0.0845, x * 0.039, 0.0125), fr.dir(1, x * 0.42, 0.05)
        S.dome(w.g, c, n, fr.dir(0, 0, 1), 0.0195 * fr.s, 0.021 * fr.s, 0.0095 * fr.s, "head", glow=False, rim=10, mat="eye")
        S.dome(w.g, c + unit(n) * 0.0082 * fr.s, n, fr.dir(0, 0, 1), 0.0075 * fr.s, 0.0065 * fr.s, 0.0025 * fr.s, "head", rim=6)
        A.ear(w, fr, x, base=(-0.02, 0.075, 0.095), tip=(-0.035, 0.155, 0.235), w=0.052, mat="fur", inner="ear", notch=0.4)
    rng = np.random.default_rng(3)
    # fur: a ruff round the neck, shoulders and flanks
    for r_, z, n, L in ((0.15, 1.6, 20, 0.12), (0.2, 1.53, 22, 0.13), (0.225, 1.44, 18, 0.11)):
        for i in range(n):
            t = TAU * (i + rng.uniform(-0.3, 0.3)) / n
            A.tufts(w, "body", [(math.sin(t) * r_, -0.02 - math.cos(t) * r_ * 0.8, z)], L * rng.uniform(0.8, 1.25), 0.027, "ruff", sweep=(math.sin(t) * 0.5, -math.cos(t) * 0.4, -1), rng=rng, lift=0.4, sides=3)
    for i in range(34):
        t, z = rng.uniform(0.7, TAU - 0.7), rng.uniform(1.0, 1.4)
        A.tufts(w, "body", [(math.sin(t) * 0.18, -math.cos(t) * 0.15, z)], rng.uniform(0.06, 0.1), 0.02, "fur", sweep=(math.sin(t) * 0.3, 0.2, -1), rng=rng, lift=0.35, sides=3)
    for i in range(46):                                                                                           # and shaggy over the skull and cheeks
        t, z = rng.uniform(math.radians(62), math.radians(298)), rng.uniform(-0.05, 0.13)
        q = max(0.0, 1 - ((z - 0.04) / 0.105) ** 2) ** 0.5
        A.tufts(w, "head", [fr(-0.03 + math.cos(t) * 0.1 * q, math.sin(t) * 0.11 * q, z)], rng.uniform(0.06, 0.1), 0.021, "ruff", sweep=(math.sin(t) * 0.35, 0.55, -0.75 if z < 0.08 else -0.2), rng=rng, lift=0.28, sides=3)
    for s, x in SIDES:
        bat_wing(w, x, AW, *AH_W, AH_TIP, (0.13, 0.08, 0.98), lambda p: {"chest": 1.0} if p[2] > 1.28 else {"spine": 1.0} if p[2] > 1.08 else {"hips": 1.0}, r=0.03, seed=3 if x > 0 else 5, bow=0.06, claw=0.17, rag=0.05, arm=False)
    w.flow = {"fur": (0, 0.2, -1), "belly": (0, 0, -1), "ruff": (0, 0.1, -1)}
    w.mats = {"fur": S.fur("#4c3e34", "#241c17", "#705f4f", seed=1, freq=56, patch=0.1), "belly": S.fur("#66553f", "#362b22", "#8c7860", seed=2, freq=58, patch=0.1), "ruff": S.fur("#574839", "#2a2119", "#836f5a", seed=3, freq=60, patch=0.1),
              "face": S.skin("#3a2e28", "#140e0c", "#6b5a4e", wrinkle=1.25, seed=4), "hide": S.skin("#342823", "#140e0c", "#5f4d42", wrinkle=1.0, seed=5), "gum": S.skin("#5a181a", "#22080a", "#8e3a38", seed=6), "eye": S.plain("#1a0e08", 0.3), "ear": S.skin("#5c4038", "#2c1c18", "#86645a", vein="#6e2c2c", vein_amt=0.7, seed=7),
              "wing": _membrane("#46362e", "#1c1410", "#735a48", 8), "wbone": S.skin("#2c211c", "#100b09", "#55443a", wrinkle=0.9, seed=9)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = S.blood(rgb, Q, [fr(0.095, 0.02, -0.075), fr(0.095, -0.02, -0.08)], 0.05, seed=2, amt=0.7, run=3)
        for s in "LR":
            rgb = S.blood(rgb, Q, [w.T(f"foot_{s}")], 0.09, seed=3, amt=0.6)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.04, 0, 0), 0.22, 2.0)]


AH_BASE = {"hips": ("r", (10, 0, 0)), "neck": ("r", (-4, 0, 0)), "head": ("r", (-4, 0, 0))}
TUCK = dict(thigh_L=(-6, 0, 0), thigh_R=(-6, 0, 0), shin_L=(16, 0, 0), shin_R=(16, 0, 0))
TALON = dict(thigh_L=(-46, -8, 0), thigh_R=(-46, 8, 0), shin_L=(-34, 0, 0), shin_R=(-34, 0, 0), foot_L=(20, 0, 0), foot_R=(20, 0, 0))
CLUTCH = dict(thigh_L=(-26, 0, 0), thigh_R=(-26, 0, 0), shin_L=(4, 0, 0), shin_R=(4, 0, 0), foot_L=(56, 0, 0), foot_R=(56, 0, 0))


def _ahool_shots():
    up, down = (50, 14, 12), (-42, -18, -16)
    return X.pack({
        "Hit": (0.417, None, [(0.0, None), (0.1, _p(MA.wings(AW, 30, 24, 24, 12), hips=(-16, 0, 8), chest=(-10, 0, 0), head=(-14, 0, 14), jaw=(20, 0, 0), hips_loc=(0, 0.14, 0.04))), (0.25, _p(MA.wings(AW, 10, 8, 8, 4), hips=(-6, 0, 4), head=(-4, 0, 6), jaw=(8, 0, 0), hips_loc=(0, 0.06, 0))), (0.417, None)]),
        "Death": (1.25, None, [(0.0, None),
                               (0.25, _p(MA.wings(AW, 48, 20, 20), hips=(-24, 0, 0), chest=(-10, 0, 0), neck=(-16, 0, 0), head=(-24, 0, 0), jaw=(30, 0, 0), hips_loc=(0, 0.08, 0.1))),
                               (0.65, _p(MA.wings(AW, 64, 20, 30, 14), TUCK and _p(**TALON), hips=(24, 22, 0), spine=(10, 0, 0), head=(0, 0, 20), jaw=(24, 0, 0), hips_loc=(0, 0, -0.34))),
                               (1.0, _p(MA.wings(AW, 2, -8, -16, 26, 8), _p(**CLUTCH), hips=(76, 14, 0), spine=(8, 0, 6), neck=(-14, 0, 0), head=(-10, 0, 30), jaw=(18, 0, 0), hips_loc=(0, -0.04, -0.74))),
                               (1.25, _p(MA.wings(AW, -16, -14, -22, 26, 8), _p(**CLUTCH), hips=(80, 14, 0), spine=(8, 0, 6), neck=(-12, 0, 0), head=(-6, 0, 34), jaw=(14, 0, 0), hips_loc=(0, -0.04, -0.78)))]),
        "Attack_Close": k_(AW, 0.85, 0.36, [
            (0.2, _p(hips=(-18, 0, 0), head=(6, 0, 0), jaw=(24, 0, 0), hips_loc=(0, 0.12, 0.1), **TUCK), up),
            ("H", _p(hips=(-26, 0, 0), spine=(18, 0, 0), chest=(12, 0, 0), neck=(6, 0, 0), jaw=(34, 0, 0), hips_loc=(0, -0.3, 0.0), **TALON), (4, -10, -6, 20)),
            (0.54, _p(hips=(0, 0, 0), spine=(20, 0, 0), chest=(12, 0, 0), neck=(10, 0, 0), jaw=(4, 0, 0), hips_loc=(0, -0.24, 0.0), **CLUTCH), down)]),
        # A-hool!: it climbs, spreads itself against the sky and cries its own name, three notes.
        "A-hool!": k_(AW, 1.6, 0.66, [
            (0.32, _p(spine=(14, 0, 0), chest=(8, 0, 0), head=(14, 0, 0), jaw=(-10, 0, 0), hips_loc=(0, 0.04, -0.08), **TUCK), (-30, -14, -10)),
            ("H", _p(hips=(-14, 0, 0), spine=(-8, 0, 0), chest=(-12, 0, 0), neck=(-14, 0, 0), head=(-20, 0, 0), jaw=(30, 0, 0), hips_loc=(0, 0.02, 0.34)), (34, 16, 10)),
            (0.86, _p(hips=(-10, 0, 0), spine=(-4, 0, 0), chest=(-6, 0, 0), neck=(-8, 0, 0), head=(-10, 0, 0), jaw=(2, 0, 0), hips_loc=(0, 0.02, 0.32)), (20, 8, 4)),
            (1.04, _p(hips=(-16, 0, 0), spine=(-8, 0, 0), chest=(-14, 0, 0), neck=(-16, 0, 0), head=(-24, 0, 10), jaw=(38, 0, 0), hips_loc=(0, 0.02, 0.38)), (40, 18, 14)),
            (1.3, _p(hips=(-10, 0, 0), chest=(-8, 0, 0), neck=(-8, 0, 0), head=(-12, 0, 14), jaw=(26, 0, 0), hips_loc=(0, 0.02, 0.24)), (16, 6, 4))]),
        # Talon Dive: the wings close, it falls, and the feet come through first.
        "Talon_Dive": k_(AW, 1.2, 0.62, [
            (0.22, _p(hips=(-12, 0, 0), head=(20, 0, 0), hips_loc=(0, 0.1, 0.4), **TUCK), up),
            (0.44, _p(hips=(66, 0, 0), neck=(-24, 0, 0), head=(-26, 0, 0), jaw=(14, 0, 0), hips_loc=(0, -0.1, 0.3), **TUCK), (14, -20, -30, 50, 24)),
            ("H", _p(hips=(-34, 0, 0), spine=(20, 0, 0), chest=(14, 0, 0), neck=(10, 0, 0), jaw=(36, 0, 0), hips_loc=(0, -0.44, -0.14), **TALON), (44, 16, 14, 4)),
            (0.86, _p(hips=(0, 0, 0), spine=(16, 0, 0), chest=(10, 0, 0), neck=(12, 0, 0), jaw=(16, 0, 0), hips_loc=(0, -0.3, -0.02), **CLUTCH), down)]),
        # Low Pass: flat out over the heads of everyone in its way, the wrist claws trailing.
        "Low_Pass": k_(AW, 1.1, 0.52, [
            (0.24, _p(hips=(20, 0, 0), head=(-6, 0, 0), hips_loc=(0, 0.24, 0.16), **TUCK), up),
            ("H", _p(hips=(82, 0, 0), spine=(-4, 0, 0), neck=(-26, 0, 0), head=(-34, 0, 0), jaw=(30, 0, 0), hips_loc=(0, -0.5, -0.1), **CLUTCH), (-4, -4, -6)),
            (0.76, _p(hips=(72, 14, 0), spine=(-4, 0, 0), neck=(-24, 0, 0), head=(-28, 0, 12), jaw=(16, 0, 0), hips_loc=(0.06, -0.4, 0.06), **CLUTCH), (18, 4, 0))]),
        # Roof Slam: straight up, and straight down with everything it weighs.
        "Roof_Slam": k_(AW, 1.35, 0.7, [
            (0.26, _p(spine=(12, 0, 0), head=(14, 0, 0), hips_loc=(0, 0.02, -0.1), **TUCK), (56, 20, 16)),
            (0.5, _p(hips=(-16, 0, 0), head=(26, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.04, 0.55), **TUCK), down),
            ("H", _p(hips=(12, 0, 0), spine=(16, 0, 0), chest=(10, 0, 0), neck=(-16, 0, 0), head=(-20, 0, 0), jaw=(38, 0, 0), hips_loc=(0, -0.05, -0.5), **TALON), (56, 24, 20)),
            (0.92, _p(hips=(24, 0, 0), spine=(18, 0, 0), chest=(10, 0, 0), neck=(-18, 0, 0), head=(-20, 0, 10), jaw=(24, 0, 0), hips_loc=(0, -0.08, -0.52), **CLUTCH), (-4, -8, -10))]),
        # Thrash: grounded, on its wrists and belly, it beats about itself and bites.
        "Thrash": k_(AW, 1.2, 0.5, [
            (0.24, _p(hips=(48, 0, -18), neck=(-20, 0, 0), head=(-20, 0, -20), jaw=(24, 0, 0), hips_loc=(0, 0.04, -0.5), **CLUTCH), (54, 6, -10, 8)),
            ("H", _p(hips=(58, 0, 22), spine=(4, 0, 10), neck=(-24, 0, 0), head=(-18, 0, 24), jaw=(40, 0, 0), hips_loc=(0, -0.2, -0.56), **CLUTCH), (2, -12, -24, 26)),
            (0.74, _p(hips=(54, 0, -20), spine=(4, 0, -10), neck=(-22, 0, 0), head=(-18, 0, -24), jaw=(18, 0, 0), hips_loc=(0, -0.14, -0.54), **CLUTCH), (44, 4, -12, 10)),
            (0.95, _p(hips=(40, 0, 8), neck=(-18, 0, 0), head=(-14, 0, 8), jaw=(28, 0, 0), hips_loc=(0, -0.08, -0.4), **CLUTCH), (6, -8, -16, 14))]),
    }, Idle=2.8, Walk=1.3, Run=0.9)


def _ahool_anims(rig):
    MA.flyer(rig, AH_BASE, *_ahool_shots(), AW, amp=(26, 14, 18), rest=(6, 0, 0), hover=0.3, bob=0.1, lean=(30, 58), stride=(2.2, 3.8), post=wing_beat(AW, amp=(12, 8, 12), rate=1.6))


# ============================================================================================
# The Sluagh: the host of the unforgiven dead, one hollow face in a storm of starlings
# ============================================================================================

FLOCKS = 10


def _flock_at(i):
    """Where flock i flies at rest: its angle, its ring, its height."""
    return i * 2.4, 0.46 + 0.075 * (i % 4), 0.6 + 0.135 * ((i * 3) % 10)


def _sluagh_bones(rig):
    cut(rig, lambda n: n.startswith("skirt_"))
    out = [("tail_1", (0, 0.0, 0.98), (0, 0.05, 0.7), "hips"), ("tail_2", (0, 0.05, 0.7), (0, 0.14, 0.42), "tail_1"), ("tail_3", (0, 0.14, 0.42), (0, 0.3, 0.16), "tail_2")]
    for i in range(FLOCKS):
        a, r, z = _flock_at(i)
        p = (math.cos(a) * r, math.sin(a) * r, z)
        out.append((f"flock_{i + 1}", p, (p[0], p[1], p[2] + 0.12), "root"))
    return out


def starling(w, c, d, bone, size=1.0, up=0.6, open_=1.0):
    """One bird: body, bill, fanned tail, wings raised in a V (its bone's scale beats them)."""
    c, d = v3(c), unit(d)
    s = unit(np.cross(d, (0, 0, 1)))
    u = np.cross(s, d)
    q = lambda a, b, h: c + (d * a + s * b + u * h) * size  # noqa: E731
    tube(w.g, [q(-0.055, 0, 0.0), q(-0.03, 0, 0), q(0.012, 0, 0.0), q(0.042, 0, 0.006), q(0.06, 0, 0.008)], [0.006 * size, 0.0165 * size, 0.0195 * size, 0.0145 * size, 0.0065 * size], bone, mat="bird", n=5, cap0=True, dens=0.7)
    spike(w.g, q(0.058, 0, 0.008), q(0.088, 0, 0.003), 0.0048 * size, bone, ("#4a4438", "#a89a6c"), sides=3)
    tl = w.g.verts([q(-0.045, 0, 0.0), q(-0.115, 0.026, -0.004), q(-0.108, 0.0, 0.0), q(-0.115, -0.026, -0.004)], bone, axis=tuple(-d))
    for x in (1, -1):
        r = [q(0.026, x * 0.012, 0.008), q(-0.022, x * 0.012, 0.006), q(0.04, x * 0.06, 0.012 + 0.05 * up), q(-0.034, x * 0.062, 0.01 + 0.048 * up), q(0.012, x * 0.105 * open_, 0.014 + 0.085 * up), q(-0.05, x * 0.1, 0.012 + 0.078 * up), q(-0.045, x * 0.165 * open_, 0.02 + 0.13 * up)]
        for off in (0.0009, -0.0009):
            v = w.g.verts([p + u * off for p in r], bone, axis=tuple(unit(s * x - d * 0.4)))
            for a, b, e in ((0, 1, 2), (1, 3, 2), (2, 3, 4), (3, 5, 4), (4, 5, 6)):
                t = (v[a], v[b], v[e])
                n = np.cross(w.g.V[t[1]] - w.g.V[t[0]], w.g.V[t[2]] - w.g.V[t[0]])
                w.g.tri(*(t if (n @ u > 0) == (off > 0) else t[::-1]), mat="bird", dens=0.6)
    for t in ((tl[0], tl[1], tl[2]), (tl[0], tl[2], tl[3])):
        w.g.tri(*t, mat="bird", dens=0.6)
        w.g.tri(*t[::-1], mat="bird", dens=0.6)


def sluagh(w):
    k = 1.0
    b = w.part("body", k=0.05, tau=0.03)
    A.trunk(b, k, "smoke", gaunt=0.5, muscle=0.0, width=1.0)
    b.ell((0, 0.05, 1.42), (0.21, 0.11, 0.1), bone="chest", mat="smoke", k=0.05)
    b.chain([(0, 0.0, 1.0), (0, 0.04, 0.8), (0, 0.09, 0.58), (0, 0.17, 0.38), (0, 0.28, 0.2), (0.02, 0.4, 0.14)], [0.13, 0.12, 0.095, 0.066, 0.036, 0.012], ("hips", "tail_1", "tail_1", "tail_2", "tail_3", "tail_3"), mat="smoke", k=0.05)
    b.displace = lambda Q: 0.02 * (fbm(Q * np.array([1, 1, 0.4], F), 15, 3, 4) - 0.5)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.05, 0.033, 0.023), "smoke", muscle=0.0, knob=0.8, foremat="skin")
        A.hand(b, w, s, 1.5, "skin", claw=0.12, curl=(10, 18, 16), spread=18, finger=1.6, fat=0.62, claw_col=("#1a1a22", "#6a7080"), claw_r=0.006, claw_bend=0.5)
    A.neck(b, (0, 0.02, 1.45), (0, -0.02, 1.62), 0.036, "skin", k=k, cords=1.0)
    fr = Frame((0, -0.04, 1.7), (0, -1, -0.1), 1.35)
    hd = w.part("head", k=0.02, share=0.7, res=0.0055, tau=0.015)
    A.human_head(hd, w, fr, "skin", gum="void", lip="skin", gaunt=1.15, brow=1.1, nose=0, chin=0.9, jaw_open=40, wide=0.94, socket=1.75, cheek=1.25, ears=None, tooth=("#8f8c80", "#d8d8cc"), teeth="crooked", eye=0.0085, long=1.2, brow_tilt=-0.8, mouth_w=1.15)
    cw = w.part("cowl", k=0.03, share=0.35, res=0.0065, tau=0.018)
    fr.ell(cw, (-0.045, 0, 0.055), (0.099, 0.108, 0.1), bone="head", mat="smoke")
    fr.chain(cw, [(-0.05, 0, -0.03), (-0.06, 0, -0.11), (-0.05, 0, -0.17)], [0.09, 0.085, 0.1], ("head", "neck", "chest"), mat="smoke", k=0.05)
    for _, x in SIDES:
        fr.chain(cw, [(0.045, 0, 0.135), (0.045, x * 0.05, 0.112), (0.02, x * 0.086, 0.04), (0.0, x * 0.084, -0.06), (0.0, x * 0.07, -0.14)], [0.018, 0.021, 0.024, 0.024, 0.03], ("head", "head", "head", "neck", "chest"), mat="smoke", k=0.02)
    cw.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 1, 0.45], F), 18, 3, 6) - 0.5)
    rng = np.random.default_rng(5)

    def sm(p):
        z = float(p[2])
        for n, a, c, m in (("tail_3", "tail_2", 0.42, 0.1), ("tail_2", "tail_1", 0.7, 0.12), ("tail_1", "hips", 0.96, 0.1), ("hips", "spine", 1.12, 0.06), ("spine", "chest", 1.3, 0.08), ("chest", "head", 1.6, 0.07)):
            if z < c + m:
                t = float(sstep(c - m, c + m, z))
                return {n: 1 - t, a: t} if 0 < t < 1 else {n if t <= 0 else a: 1.0}
        return {"head": 1.0}
    # a cowl of feathers and smoke streaming off it, all blown one way
    for i in range(62):
        t = rng.uniform(math.radians(48), math.radians(312))
        z = 1.84 - 1.35 * (i / 62) ** 0.9
        r = 0.115 if z > 1.62 else 0.1 + 0.11 * float(sstep(1.62, 1.44, z)) if z > 1.4 else max(0.05, 0.2 - 0.17 * (1.4 - z))
        y0 = -0.03 if z > 1.6 else 0.02 + 0.22 * float(sstep(0.9, 0.3, z))
        o = v3((math.sin(t), -math.cos(t), 0))
        p = v3((0, y0, z)) + o * r * v3((1, 0.85, 1))
        L = rng.uniform(0.2, 0.42) * (0.75 if z > 1.62 else 1.0)
        ph = rng.uniform(0, 6.28)
        pts = [p - o * 0.012] + [p + o * 0.12 * q ** 1.4 + v3((0.045 * math.sin(ph + q * 5), 0.12 * q + 0.03 * math.cos(ph + q * 5), -L * q)) for q in (0.35, 0.7, 1.0)]
        rr = rng.uniform(0.026, 0.042)
        tube(w.g, list(curve([tuple(q) for q in pts], 5)), [rr * 0.7, rr, rr * 0.8, rr * 0.45, 0], sm(p), mat="feather", n=3, tip=True, flat=0.25, ref=tuple(o), dens=0.6)
    # the flocks: two or three birds to each
    for i in range(FLOCKS):
        a, r, z = _flock_at(i)
        c = v3((math.cos(a) * r, math.sin(a) * r, z))
        for j in range(3 + (i % 4 == 1)):
            da, dr, dz = ((0, 0, 0), (-0.36, 0.09, 0.05), (-0.3, -0.1, -0.05), (0.33, 0.06, -0.03))[j]
            q = v3((math.cos(a + da) * (r + dr), math.sin(a + da) * (r + dr), z + dz))
            starling(w, q, (-math.sin(a + da), math.cos(a + da), 0.12 * math.sin(i + j)), f"flock_{i + 1}", size=rng.uniform(1.15, 1.5), up=(0.75, 0.3, 0.55, 0.2)[j], open_=rng.uniform(0.85, 1.05))
    w.flow = {"smoke": (0, 0.3, -1), "feather": (0, 0.3, -1)}
    w.mats = {"skin": S.skin("#d8dce0", "#7c838e", "#f4f7fa", vein="#59657c", vein_amt=0.7, wrinkle=0.7, seed=1), "void": S.plain("#07070b", 0.1), "bird": _plumage(4),
              "smoke": S.cloth("#1a1a22", "#08080c", "#3a3c4a", seed=2, weave=0.1, fold=1.0), "feather": S.hair("#191921", "#07070a", "#454858", seed=3, freq=120)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#0c0d14", r=0.038, amt=0.95)
        m = (mat == "smoke") * (part == "body")
        # the rest of the host, faces surfacing in the dark
        rgb = ghost_faces(rgb, Q, k, m, ((0.35, 1.3, 0.85, 0.2), (-0.5, 1.16, 0.8, -0.3), (0.25, 0.97, 0.8, 0.1), (-0.3, 0.76, 0.75, -0.15), (2.7, 1.3, 0.95, 0.2), (-2.6, 1.08, 0.85, -0.2), (1.6, 1.14, 0.8, 0.2), (-1.6, 0.86, 0.75, 0.1), (3.0, 0.78, 0.75, 0.1)), hair="#0c0c12", face_="#98a1ae", dark_="#0a0a10", amt=0.75)
        for s in "LR":                                                                                            # the hands go to shadow at the wrist
            E, W_ = w.H(f"forearm_{s}"), w.H(f"hand_{s}")
            t = ((Q - E) @ (W_ - E)) / float((W_ - E) @ (W_ - E))
            near = np.linalg.norm(Q - (E + np.clip(t, 0, 1)[:, None] * (W_ - E)), axis=1) < 0.07
            rgb = blend(rgb, hexc("#1a1a22"), (mat == "skin") * near * sstep(0.95, 0.35, t + 0.3 * (fbm(Q, 18, 2, 7) - 0.5)))
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.19, 2.0), (w.T("hand_L"), 0.12, 1.2), (w.T("hand_R"), 0.12, 1.2)]


def _plumage(seed):
    """A starling's black, oiled green and violet, flecked with pale tips."""
    def f(c):
        n = fbm(c.P, 34, 2, seed)
        rgb = ramp(n, hexc("#0b0b10"), hexc("#17181f"), hexc("#25303a"))
        rgb = blend(rgb, hexc("#2b2140"), sstep(0.55, 0.7, noise(c.P, 22, seed + 1)) * 0.6)
        return blend(rgb, hexc("#9a9680"), sstep(0.8, 0.87, noise(c.P, 150, seed + 2)) * 0.75), 0.002 * n
    return f


# What the flocks do in each clip: (time | "H", spread, lift, out ahead, to the left). They end as they began.
FLOCK = {
    "Hit": [(0.0, 1, 0, 0, 0), (0.12, 1.5, 0.1, -0.1, 0), (0.417, 1, 0, 0, 0)],
    "Attack_Close": [(0.0, 1, 0, 0, 0), (0.24, 0.8, 0.15, -0.15, 0), ("H", 0.62, 0.0, 0.7, 0), (0.6, 0.9, 0, 0.4, 0), (0.9, 1, 0, 0, 0)],
    "The_Flock": [(0.0, 1, 0, 0, 0), (0.42, 0.68, 0.32, -0.25, 0), ("H", 0.55, -0.05, 1.05, 0), (0.95, 1.25, 0.0, 0.7, 0), (1.4, 1, 0, 0, 0)],
    "Soul_Pull": [(0.0, 1, 0, 0, 0), (0.4, 1.4, 0.1, 0.35, 0), ("H", 1.15, 0.1, 0.5, 0), (1.05, 0.6, 0.05, 0.0, 0), (1.5, 1, 0, 0, 0)],
    "Westward_Sweep": [(0.0, 1, 0, 0, 0), (0.4, 0.85, 0.1, 0, 0.6), ("H", 1.2, 0.0, 0.35, -0.3), (0.95, 1.3, 0.05, 0.1, -0.85), (1.4, 1, 0, 0, 0)],
    "Death": [(0.0, 1, 0, 0, 0), (0.3, 0.7, 0.1, 0, 0), (0.8, 2.0, 0.55, 0, 0), (1.25, 2.9, 1.15, 0, 0)],
}
TURNS = {"Idle": 1, "Walk": 1, "Run": 1}


def _flock_post(shots, hits):
    def state(name, t, L):
        if name not in FLOCK:
            return {"Idle": (1, 0, 0, 0), "Walk": (0.95, 0.03, -0.12, 0), "Run": (0.85, 0.06, -0.28, 0)}[name]
        ks = [(hits[name] if a == "H" else a, *r) for a, *r in FLOCK[name]]
        i = max(0, min(len(ks) - 2, next((j for j in range(len(ks) - 1) if t < ks[j + 1][0]), len(ks) - 2)))
        a, b = ks[i], ks[i + 1]
        u = MB._ease(max(0.0, min(1.0, (t - a[0]) / max(1e-6, b[0] - a[0]))))
        return tuple(x + (y - x) * u for x, y in zip(a[1:], b[1:]))

    def post(name, t, L, pose, R):
        sp, up, fwd, side = state(name, t, L)
        for i in range(FLOCKS):
            n = f"flock_{i + 1}"
            a, r, z = _flock_at(i)
            p0 = Vector((math.cos(a) * r, math.sin(a) * r, z))
            ang = TAU * t / L * (1 if L > 0.6 or name in ("Walk", "Run") else 0)
            e = 1 + 0.16 * math.sin(TAU * t / L + i * 1.7) - 0.16 * math.sin(i * 1.7)
            lag = 1 - 0.3 * (i % 3) / 2                                          # they stream, not all at once
            tgt = Vector((math.cos(a + ang) * r * sp * e + side * lag, math.sin(a + ang) * r * sp * e - fwd * lag, z + up * lag + 0.07 * (math.sin(TAU * 2 * t / L + i) - math.sin(i)) + (0.35 * (1.15 - z) if name in ("The_Flock", "Attack_Close") else 0) * max(0.0, fwd)))
            q = Quaternion((0, 0, 1), ang) @ Euler((0.0, 0.3 * math.sin(TAU * t / L + i) - 0.3 * math.sin(i), 0), "XYZ").to_quaternion()
            rq = R.rest[n]
            pose[n] = (rq.inverted() @ q @ rq, rq.inverted() @ (tgt - p0))
        lean = {"Walk": 16, "Run": 26}.get(name, 0)
        for j in (1, 2, 3):
            b = f"tail_{j}"
            r_ = R.rest[b]
            d = Euler((math.radians(lean * 0.6 + 5 * j * math.sin(TAU * t / L - j)), math.radians(7 * j * math.cos(TAU * t / L - j * 0.9) - 7 * j * math.cos(-j * 0.9)), 0), "XYZ").to_quaternion()
            pose[b] = (pose[b][0] @ (r_.inverted() @ d @ r_), pose[b][1])
    return post


SLU_BASE = {**_sym("upperarm", 0.65, -0.35, -0.6), **_sym("forearm", 0.25, -0.85, 0.1), "head": ("r", (4, 8, 0))}
SLU_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.grab(0.9),
    # The Flock: they gather up behind it, and at its scream they go.
    "The_Flock": X.g(1.4, 0.68,
                     (0.42, _p(_a((-0.8, 0.2, 0.6), (-0.4, 0.0, 1), (0.8, 0.2, 0.6), (0.4, 0.0, 1)), spine=(-10, 0, 0), chest=(-10, 0, 0), head=(-8, 0, 0), jaw=(-14, 0, 0), hips_loc=(0, 0.12, 0.1))),
                     ("H", _p(_a((-0.35, -1, 0.05), (-0.1, -1, 0.0), (0.35, -1, 0.05), (0.1, -1, 0.0)), spine=(18, 0, 0), chest=(12, 0, 0), head=(-18, 0, 0), jaw=(16, 0, 0), hips_loc=(0, -0.22, 0.02))),
                     (0.95, _p(_a((-0.7, -0.8, 0.05), (-0.5, -0.9, 0.0), (0.7, -0.8, 0.05), (0.5, -0.9, 0.0)), spine=(16, 0, 0), chest=(10, 0, 0), head=(-16, 0, 8), jaw=(12, 0, 0), hips_loc=(0, -0.18, 0.0)))),
    # Soul Pull: both long hands go out, close on something, and draw it in to the open mouth.
    "Soul_Pull": X.g(1.5, 0.66,
                     (0.4, _p(_a((-0.5, -0.95, 0.15), (-0.2, -1, 0.1), (0.5, -0.95, 0.15), (0.2, -1, 0.1)), spine=(14, 0, 0), chest=(8, 0, 0), head=(-8, 0, 0), jaw=(-8, 0, 0), hand_L=(-20, 0, 0), hand_R=(-20, 0, 0), hips_loc=(0, -0.14, 0.02))),
                     ("H", _p(_a((-0.35, -1, 0.1), (0.05, -1, 0.05), (0.35, -1, 0.1), (-0.05, -1, 0.05)), spine=(18, 0, 0), chest=(10, 0, 0), head=(-12, 0, 0), jaw=(14, 0, 0), hand_L=(40, 0, 0), hand_R=(40, 0, 0), hips_loc=(0, -0.18, 0.0))),
                     (1.05, _p(_a((-0.75, -0.2, -0.3), (0.35, -0.7, 0.75), (0.75, -0.2, -0.3), (-0.35, -0.7, 0.75)), spine=(-8, 0, 0), chest=(-8, 0, 0), neck=(-10, 0, 0), head=(-18, 0, 0), jaw=(22, 0, 0), hand_L=(46, 0, 0), hand_R=(46, 0, 0), hips_loc=(0, 0.12, 0.08)))),
    # Westward Sweep: the whole host goes over from one side to the other, an arm sweeping with it.
    "Westward_Sweep": X.g(1.4, 0.66,
                          (0.4, _p(_a((0.3, -0.7, 0.4), (0.8, -0.4, 0.5), (0.9, 0.0, 0.3), (0.8, -0.2, 0.5)), hips=(0, -8, 24), spine=(0, 0, 14), chest=(0, 0, 18), head=(0, 0, -20), hips_loc=(0.24, 0.05, 0.06))),
                          ("H", _p(_a((-0.7, -0.75, 0.1), (-0.8, -0.6, 0.0), (0.1, -1, 0.1), (-0.5, -0.9, 0.0)), hips=(8, 6, -6), spine=(10, 0, -8), chest=(8, 0, -12), head=(-8, 0, 4), jaw=(14, 0, 0), hips_loc=(-0.05, -0.14, 0.0))),
                          (0.95, _p(_a((-1, 0.1, 0.1), (-0.9, -0.1, 0.2), (-0.3, -0.9, 0.1), (-0.9, -0.5, 0.0)), hips=(4, 12, -26), spine=(6, 0, -14), chest=(4, 0, -20), head=(-4, 0, 16), jaw=(10, 0, 0), hips_loc=(-0.32, -0.02, 0.03)))),
}, Idle=4.0, Walk=2.0, Run=1.4)


def _sluagh_anims(rig):
    MA.floater(rig, SLU_BASE, *SLU_SHOTS, hover=0.1, stride=(1.8, 3.2), post=_flock_post(SLU_SHOTS[0], SLU_SHOTS[1]))
    # the wing beats: the birds' bones stretch and flatten upright, whole beats to a clip
    for act in [a for a in bpy.data.actions if a.use_fake_user]:
        rig.animation_data.action = act
        f0, f1 = int(act.frame_start), int(act.frame_end)
        n = max(1, round((f1 - f0) / MA.FPS * 5.5))
        for f in range(f0, f1 + 1):
            u = (f - f0) / (f1 - f0)
            for i in range(FLOCKS):
                v = 0.95 + 0.85 * math.sin(TAU * n * u + i * 2.1)
                pb = rig.pose.bones[f"flock_{i + 1}"]
                pb.scale = (1, v, 1)
                pb.keyframe_insert("scale", frame=f, group=pb.name)
        for fc in MB.T._fcurves(act, rig):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    rig.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)


MONSTERS = {
    "manananggal": lambda: S.build("manananggal", "floater", 1.9, ["Swooping Claws", "Through the Thatch", "Rejoin"], manananggal, _man_anims, extra_bones=_man_bones, glow=(1.0, 0.18, 0.08), h=0.0062),
    "ahool": lambda: S.build("ahool", "floater", 1.8, ["A-hool!", "Talon Dive", "Low Pass", "Roof Slam", "Thrash"], ahool, _ahool_anims, extra_bones=_ahool_bones, prep=_ahool_arms, glow=(1.0, 0.5, 0.12), h=0.0078),
    "sluagh": lambda: S.build("sluagh", "floater", 1.8, ["The Flock", "Soul Pull", "Westward Sweep"], sluagh, _sluagh_anims, extra_bones=_sluagh_bones, glow=(0.6, 0.85, 1.0), h=0.0066),
}
