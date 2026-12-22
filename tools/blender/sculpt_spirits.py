"""Midnight Shift: the drifting dead, sculpted (see sculpt_kit.py, sculpt_monsters.py): the Shade, the Lantern Man,
the Duppy, the Pontianak, La Llorona and the Preta. Their looks follow the figures they replace
(src/render/monsterModels.js); all stand on the floater rig, their hems on its skirt chains."""

import math

import bpy
import numpy as np
from mathutils import Vector

import make_monster_anims as MA
import make_monsters as M1
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p, _sym
from sculpt_folk import crown
from sculpt_ghosts import _lace, _w, hair_cap, sleeve
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3  # noqa: F401
from sculpt_parts import SIDES, Frame


def layer(w, k, rows, n, mat, seed=1, rag=(0.0, 0.12), flute=0.03, th=0.008, ribbons=0, ribbon_l=(0.1, 0.24), ribbon_r=0.028, power=1.0):
    """A skirt on the skirt chains, its folds deepening to a ragged hem, with loose ribbons off it.
    rows: (z, half-width, front, back) in units of k."""
    rng = np.random.default_rng(seed)
    g0 = rng.uniform(0, 1, n) ** power * (rag[1] - rag[0]) + rag[0]
    sw = _w(M1.skirt_weights(k))
    z, a_, f_, b_ = rows[0]
    rows = [(z + 0.035, a_ * 0.72, f_ * 0.62, b_ * 0.62)] + list(rows)                      # the top tucked in against the waist
    R, _ = A.skirt(w.g, [tuple(a * k for a in r) for r in rows], n, sw, mat, rag=lambda j: float(g0[j]),
                   wave=lambda i, j: 1 + (0.01 + flute * max(0, i - 1)) * (1 if j % 2 else -1) + (0.03 * math.sin(j * 1.9 + i + seed) if i else 0), th=th)
    for j in range(ribbons):
        p = R[-1, int(j * n / ribbons) % n]
        o = unit(p * v3((1, 1, 0)))
        L, ph = rng.uniform(*ribbon_l), rng.uniform(0, 6.28)
        pts = [p + v3((0, 0, 0.03)) - o * 0.003] + [p + o * 0.07 * t + v3((0.035 * math.sin(ph + t * 6) * t, 0.035 * math.cos(ph + t * 5) * t, -L * t)) for t in (0.33, 0.66, 1.0)]
        pts = [q * v3((1, 1, 0)) + v3((0, 0, max(q[2], 0.01))) for q in pts]
        tube(w.g, list(curve(pts, 5)), [ribbon_r, ribbon_r * 0.8, ribbon_r * 0.55, ribbon_r * 0.3, 0], sw, mat=mat, n=3, tip=True, flat=0.3, ref=tuple(o), dens=0.6)
    return R


def mane(w, fr, k, n, L, r, seed=1, lo=48, hi=312, z=(0.02, 0.1), out=0.045, front=1.0, mat="hair", wob=(0.012, 0.03), res=6, wts=None, veil=0.0):
    """Long hair from the scalp, hanging down the back and before the shoulders. veil: how far the front locks fall
    across the face."""
    rng = np.random.default_rng(seed)
    hw = wts or _w(M1._float_skin(k)["hair"])
    roots = []
    for p, o, a in crown(fr, None, n, seed, lo=lo, hi=hi, z=z):
        l_ = rng.uniform(*L) * k
        f = 1 if math.cos(a) > 0 else 0
        sx = math.copysign(1, math.sin(a))
        ph, am = rng.uniform(0, 6.28), rng.uniform(*wob)
        pts = [p - o * 0.006 + v3((0, 0.01, 0.012)), p + o * (0.018 + out * 0.25) - v3((0, 0, 0.03))]
        for q in (0.3, 0.55, 0.8, 1.0):
            x = o[0] * (0.05 + out * 1.2 * q) + sx * 0.03 * f * (1 - veil) + am * math.sin(ph + q * 7)
            y = (0.045 + 0.05 * q) if not f else (-0.05 - 0.02 * q) * front
            pts.append(p + v3((x, y + o[1] * out * q + am * math.cos(ph + q * 6), -l_ * q)))
        roots.append((pts, r * rng.uniform(0.8, 1.2)))
    A.strands(w, roots, hw, mat, n=3, res=res, dens=0.7)


def raise_head(dz, dy=0.0):
    """prep: a longer neck: the head and all on it go up by dz (metres)."""
    def f(rig):
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        eb = rig.data.edit_bones
        for n in ("head", "jaw", "socket_head"):
            eb[n].use_connect = False
        d = Vector((0, dy, dz))
        eb["neck"].tail += d
        for n in ("head", "jaw", "socket_head"):
            h, t = eb[n].head.copy(), eb[n].tail.copy()
            eb[n].head, eb[n].tail = h + d, t + d
        bpy.ops.object.mode_set(mode="OBJECT")
    return f


def hollow_eyes(rgb, Q, m, fr, col="#17121a", r=0.034, amt=0.95, y=0.029, z=0.007):
    for _, x in SIDES:
        e = np.linalg.norm((Q - fr(0.08, x * y, z)) * np.array([0.9, 1, 1], F), axis=1)
        rgb = blend(rgb, hexc(col), m * sstep(r, r * 0.45, e) * amt)
    return rgb


# ============================================================================================
# The Shade: a cowl with nothing in it but two cold eyes
# ============================================================================================

def shade(w):
    k = 2.0 / 1.8
    b = w.part("body", k=0.045, tau=0.026)
    A.trunk(b, k, "dark", gaunt=0.3, muscle=0.0, width=1.02)
    b.ell((0, 0.05 * k, 1.42 * k), (0.19 * k, 0.1 * k, 0.1 * k), bone="chest", mat="dark", k=0.05)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.11, 0.08, bone="hips", mat="dark", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.045, 0.03, 0.021), "dark", muscle=0.0, knob=0.6)
        A.hand(b, w, s, 1.5, "dark", claw=0.17, curl=(8, 16, 14), spread=16, finger=1.75, fat=0.58, claw_col=("#0c0b12", "#2a2838"), claw_r=0.0062, claw_bend=0.5)
        sleeve(w, s, ((0.0, 0.085), (0.5, 0.08), (1.0, 0.09), (1.42, 0.12), (1.8, 0.17)), "smoke", frill=0.09, n=14, th=0.007)
    fr = Frame((0, -0.05 * k, 1.68 * k), (0, -1, -0.16), 1.1 * k)
    # the cowl: a deep hood of shadow, hollow in front
    hd = w.part("cowl", k=0.03, share=0.6, res=0.0055, tau=0.016)
    fr.ell(hd, (-0.02, 0, 0.03), (0.112, 0.125, 0.125), bone="head", mat="smoke")
    fr.chain(hd, [(-0.03, 0, 0.09), (-0.085, 0, 0.15), (-0.14, 0, 0.165)], [0.08, 0.045, 0.012], "head", mat="smoke", k=0.04)
    fr.chain(hd, [(-0.02, 0, -0.03), (-0.045, 0, -0.12), (-0.05, 0, -0.2)], [0.1, 0.11, 0.13], ("head", "neck", "chest"), mat="smoke", k=0.05)
    fr.ell(hd, (0.085, 0, 0.0), (0.075, 0.11, 0.108), op="sub", bone=None, k=0.012)
    fr.ell(hd, (0.03, 0, -0.005), (0.055, 0.045, 0.07), bone="head", mat="void", k=0.004)          # and only the ghost of a face
    for _, x in SIDES:
        fr.ell(hd, (0.079, x * 0.022, 0.012), (0.014, 0.012, 0.0085), op="sub", bone=None, k=0.006)
        S.dome(w.g, fr(0.071, x * 0.0225, 0.012), fr.dir(1, x * 0.2, 0), fr.dir(0, x * 0.35, 1), 0.0055 * fr.s, 0.0115 * fr.s, 0.004 * fr.s, "head", rim=8)
    hd.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 1, 0.45], F), 15, 3, 4) - 0.5)
    hd.focus(fr(0.05, 0, 0), 0.12, 0.7)
    b.displace = lambda Q: 0.012 * (fbm(Q * np.array([1, 1, 0.4], F), 16, 3, 4) - 0.5)
    # shadow in torn layers, trailing to the ground
    layer(w, k, [(1.08, 0.13, 0.1, 0.1), (0.82, 0.2, 0.18, 0.19), (0.55, 0.27, 0.25, 0.27), (0.32, 0.335, 0.3, 0.35), (0.1, 0.39, 0.34, 0.45)], 24, "smoke", seed=2, rag=(0.0, 0.2), flute=0.03, ribbons=16, ribbon_l=(0.12, 0.3), ribbon_r=0.034)
    layer(w, k, [(1.12, 0.14, 0.11, 0.11), (0.9, 0.2, 0.17, 0.18), (0.66, 0.27, 0.24, 0.26), (0.42, 0.33, 0.3, 0.33)], 20, "dark", seed=3, rag=(0.0, 0.34), flute=0.034, ribbons=8, ribbon_l=(0.16, 0.36))
    rng = np.random.default_rng(7)
    # a mantle over the shoulders, its rags hanging
    pin = w.pin("body")
    rows, rg = [], rng.uniform(0, 0.16, 22)
    for i, (z, a, f, bk) in enumerate(((1.5, 0.085, 0.07, 0.085), (1.46, 0.165, 0.1, 0.13), (1.38, 0.222, 0.125, 0.16), (1.22, 0.235, 0.155, 0.185), (0.98, 0.25, 0.17, 0.21))):
        rows.append([(math.sin(t) * a * k * (1 + 0.05 * (j % 2) * (i > 1)), (-math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.012) * k, (z + (float(rg[j]) * (i == 4)) + 0.04 * (i == 3) * float(rg[j])) * k) for j, t in enumerate(np.linspace(0, 2 * math.pi, 23)[:-1])])
    S.sheet(w.g, rows, lambda p: pin(p) if p[2] > 1.3 * k else {"chest": 0.6, "spine": 0.4}, "smoke", closed=True, th=0.008, normal=lambda i, j: (math.sin(2 * math.pi * j / 22), -math.cos(2 * math.pi * j / 22), 0.3))
    # smoke curling off the back and shoulders
    for i in range(22):
        t = rng.uniform(math.radians(60), math.radians(300))
        z = rng.uniform(1.2, 1.5)
        q = v3((math.sin(t) * 0.2 * k, -math.cos(t) * 0.14 * k, z * k))
        o = unit(v3((math.sin(t) * 0.6, 0.9 - 0.4 * math.cos(t), 0.6)))
        L, ph = rng.uniform(0.18, 0.4), rng.uniform(0, 6.28)
        pts = [q - o * 0.03] + [q + o * L * u + v3((math.sin(ph + u * 6), math.cos(ph + u * 5) * 0.5, math.sin(ph * 2 + u * 5))) * 0.05 * u for u in (0.25, 0.5, 0.75, 1.0)]
        tube(w.g, list(curve(pts, 6)), [0.024, 0.026, 0.02, 0.014, 0.007, 0], "chest", mat="smoke", n=4, tip=True, flat=0.5, dens=0.5)

    def smoke(a, b_, c_, seed):
        cols = [hexc(x) for x in (a, b_, c_)]

        def f(c):
            q = c.Q + c.G * (c.A / 5)[:, None]
            n1 = fbm(q, 14, 4, seed)
            rim = np.clip(1 - np.abs(c.N[:, 1]), 0, 1) ** 2
            low = sstep(0.75 * k, 0.05, c.P[:, 2])
            return ramp(np.clip(0.3 + (n1 - 0.5) * 2.2 + rim * 0.16 + low * 0.3, 0, 1), *cols), 0.01 * n1
        return f
    w.flow = {"smoke": (0, 0, -1), "dark": (0, 0, -1)}
    w.mats = {"smoke": smoke("#0b0a10", "#23202f", "#4a4660", 3), "dark": smoke("#08070c", "#191722", "#383448", 5), "void": S.plain("#050508", 0.2)}
    w.dens = [(fr(0.02, 0, 0), 0.17, 1.6)]


SPIRIT_ARMS = {**_sym("upperarm", 0.45, -0.2, -0.85), **_sym("forearm", 0.2, -0.75, -0.6)}
SHADE_BASE = dict(SPIRIT_ARMS, spine=("r", (10, 0, 0)), chest=("r", (8, 0, 0)), head=("r", (-8, 0, 0)))
SHADE_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("R", 0.8),
    # Chill Touch: one long hand, reaching slowly until it rests on them.
    "Chill_Touch": X.g(1.15, 0.52,
                       (0.25, _p(X._arms((-0.5, 0.2, -0.7), (-0.2, -0.6, -0.4), (0.3, 0.1, -1), (0.2, -0.3, -1)), spine=(4, 0, -10), chest=(4, 0, -14), head=(-4, 10, 8), hips_loc=(0, 0.08, 0.0))),
                       ("H", _p({"upperarm_R": ("a", (-0.1, -1, 0.05)), "forearm_R": ("a", (0.05, -1, 0.02)), "hand_R": ("r", (-14, 0, 0)), "upperarm_L": ("a", (0.4, 0.25, -0.9))}, spine=(20, 0, 12), chest=(12, 0, 20), head=(-18, 14, -18), hips_loc=(0, -0.2, 0.0))),
                       (0.78, _p({"upperarm_R": ("a", (-0.1, -1, -0.05)), "forearm_R": ("a", (0.1, -1, -0.05)), "hand_R": ("r", (24, 0, 0)), "upperarm_L": ("a", (0.4, 0.25, -0.9))}, spine=(22, 0, 14), chest=(12, 0, 20), head=(-18, 18, -18), hips_loc=(0, -0.22, -0.02)))),
    # Slip Through Shadows: it pours down into its own hem, then towers up with both hands raised.
    "Slip_Through_Shadows": X.g(1.25, 0.78,
                                (0.2, _p(X._arms((-0.3, -0.5, -0.8), (0.4, -0.8, 0.1), (0.3, -0.5, -0.8), (-0.4, -0.8, 0.1)), spine=(20, 0, 0), chest=(14, 0, 0), head=(20, 0, 0), hips_loc=(0, 0, -0.2))),
                                (0.42, _p(X._arms((-0.5, -0.7, -0.4), (0.3, -0.9, -0.3), (0.5, -0.7, -0.4), (-0.3, -0.9, -0.3)), hips=(12, 0, 0), spine=(38, 0, 0), chest=(26, 0, 0), neck=(12, 0, 0), head=(20, 0, 0), hips_loc=(0, 0, -0.6))),
                                ("H", _p(X._arms((-0.55, -0.35, 0.9), (-0.2, -0.75, 0.75), (0.55, -0.35, 0.9), (0.2, -0.75, 0.75)), spine=(-6, 0, 0), chest=(-8, 0, 0), head=(6, 0, 0), hips_loc=(0, -0.16, 0.14))),
                                (0.95, _p(X._arms((-0.2, -1, -0.15), (0.05, -0.95, -0.4), (0.2, -1, -0.15), (-0.05, -0.95, -0.4)), spine=(20, 0, 0), chest=(12, 0, 0), head=(-14, 0, 0), hips_loc=(0, -0.24, 0.0)))),
    "Fade": X.fade(1.1),
}), Idle=3.5, Walk=1.6, Run=1.0)


# ============================================================================================
# The Lantern Man: a drowned shape of fen-mist holding up a light
# ============================================================================================

LAN_BASE = {"spine": ("r", (12, 0, 0)), "chest": ("r", (8, 0, 0)), "head": ("r", (-6, 0, 0)),
            "upperarm_L": ("a", (0.7, -0.6, 0.3)), "forearm_L": ("a", (0.25, -0.5, 0.95)), "hand_L": ("r", (20, 0, 0)),
            "upperarm_R": ("a", (-0.45, -0.15, -0.9)), "forearm_R": ("a", (-0.2, -0.7, -0.65))}


def lantern_man(w):
    from sculpt_folk import held
    k = 1.95 / 1.8
    b = w.part("body", k=0.045, tau=0.024)
    A.trunk(b, k, "mist", gaunt=1.0, muscle=0.0, width=0.9)
    b.ell((0, 0.05 * k, 1.4 * k), (0.15 * k, 0.09 * k, 0.1 * k), bone="chest", mat="mist", k=0.05)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.82 * k), 0.1, 0.07, bone="hips", mat="mist", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.044, 0.029, 0.022), "mist", muscle=0.05, knob=0.9)
        A.hand(b, w, s, 1.4, "mist", claw=0.045, curl=(66, 78, 46) if s == "L" else (14, 24, 20), spread=5 if s == "L" else 18, finger=1.65, fat=0.62, claw_col=("#3a4434", "#6a745a"), claw_r=0.0055)
    A.neck(b, (0, 0.03, 1.44 * k), (0, -0.04, 1.62 * k), 0.034 * k, "mist", k=k, cords=1.4)
    fr = Frame((0, -0.05 * k, 1.69 * k), (0, -1, 0.08), 1.08 * k)
    hd = w.part("head", k=0.02, share=0.6, res=0.0046, tau=0.014)
    A.human_head(hd, w, fr, "mist", gum="gum", lip="mist", gaunt=1.3, brow=1.1, nose=0.55, chin=1.0, jaw_open=30, wide=0.9, socket=1.75, cheek=1.15, ears=None, teeth=None, eye=0.0075, long=1.28, mouth_w=0.9, brow_tilt=-0.7)
    hd.displace = b.displace = lambda Q: 0.01 * (fbm(Q * np.array([1, 1, 0.4], F), 17, 3, 4) - 0.5)
    rng = np.random.default_rng(5)
    # a hat of rotten reed-thatch, brim in tatters
    ht = w.part("hat", k=0.02, share=0.28, res=0.007)
    fr.ell(ht, (-0.03, 0, 0.085), (0.1, 0.11, 0.07), tilt=(1, 0, 0.2), bone="head", mat="reed")
    fr.chain(ht, [(-0.04, 0, 0.12), (-0.075, 0.01, 0.19)], [0.07, 0.028], "head", mat="reed", k=0.03)
    ht.displace = lambda Q: 0.008 * (fbm(Q, 34, 3, 5) - 0.5)
    rows, rg = [], rng.uniform(0, 0.05, 26)
    for i, r in enumerate((0.1, 0.135, 0.17, 0.205)):
        rows.append([fr(-0.03 + math.cos(t) * r * 1.05, math.sin(t) * r, 0.082 - 0.32 * (r - 0.1) - 0.05 * abs(math.sin(t)) * i / 3 + 0.008 * math.sin(j * 2.2) * i + (float(rg[j]) * 0.4 if i == 3 else 0)) - (fr(-0.03 + math.cos(t), math.sin(t), 0.08) - fr(-0.03, 0, 0.08)) * (float(rg[j]) if i == 3 else 0) for j, t in enumerate(2 * math.pi * j / 26 for j in range(26))])
    S.sheet(w.g, rows, "head", "reed", closed=True, th=0.011, normal=lambda i, j: (0, 0, 1))
    for i in range(18):                                                                   # weed and reeds hanging off it
        t = rng.uniform(0, 6.28)
        q = fr(-0.03 + math.cos(t) * 0.195, math.sin(t) * 0.185, 0.03)
        L = rng.uniform(0.07, 0.24) * (0.4 if math.cos(t) > 0.55 else 1)
        tube(w.g, [q + fr.u * 0.02, q - v3((0, 0, L * 0.5)) + v3((rng.normal(0, 0.012), 0.0, 0)), q - v3((0, 0, L)) + v3((rng.normal(0, 0.02), 0.01, 0))], [0.007, 0.0085, 0], "head", mat="weed", n=3, tip=True, flat=0.4, dens=0.6)
    # mist: shoulders to ground, thinning into a trailing tail
    for sd, mt, rg_, rows_, n in ((3, "fog", (0.0, 0.18), [(1.1, 0.115, 0.09, 0.1), (0.85, 0.16, 0.13, 0.17), (0.58, 0.2, 0.16, 0.26), (0.34, 0.215, 0.16, 0.38), (0.12, 0.2, 0.12, 0.52)], 22), (4, "mist", (0.05, 0.36), [(1.14, 0.12, 0.095, 0.1), (0.94, 0.17, 0.14, 0.17), (0.7, 0.215, 0.18, 0.24), (0.46, 0.25, 0.2, 0.33)], 18)):
        layer(w, k, rows_, n, mt, seed=sd, rag=rg_, flute=0.035, ribbons=13 if sd == 3 else 7, ribbon_l=(0.12, 0.34), ribbon_r=0.034)
    pin = w.pin("body")
    rows, rg = [], rng.uniform(0, 0.2, 20)
    for i, (z, a, f, bk) in enumerate(((1.49, 0.075, 0.06, 0.075), (1.44, 0.15, 0.09, 0.115), (1.36, 0.195, 0.11, 0.15), (1.22, 0.2, 0.13, 0.17), (1.05, 0.2, 0.14, 0.19))):
        rows.append([(math.sin(t) * a * k * (1 + 0.06 * (j % 2) * (i > 1)), (-math.cos(t) * (f if math.cos(t) > 0 else bk) + 0.012) * k, (z + float(rg[j]) * (i == 4)) * k) for j, t in enumerate(np.linspace(0, 2 * math.pi, 21)[:-1])])
    S.sheet(w.g, rows, lambda p: pin(p) if p[2] > 1.3 * k else {"chest": 0.6, "spine": 0.4}, "fog", closed=True, th=0.007, normal=lambda i, j: (math.sin(2 * math.pi * j / 20), -math.cos(2 * math.pi * j / 20), 0.3))
    # the lantern: rusted iron, four panes, the marsh light inside it
    gr, R = held(w, "L", {k_: v for k_, v in LAN_BASE.items()}, {}, 1.4)
    H = "hand_L"
    top = gr - v3((0, 0, 0.035))
    ring = [R(top + v3((math.sin(a) * 0.045, 0, math.cos(a) * 0.04 + 0.0))) for a in np.linspace(0, 2 * math.pi, 11)]
    tube(w.g, ring, [0.0052] * 11, H, mat="iron", n=4, cap1=False)
    c0 = top - v3((0, 0, 0.05))
    ax = R(c0 - v3((0, 0, 1))) - R(c0)
    ref = tuple(R(c0 + v3((1, 0, 0))) - R(c0))
    tube(w.g, [R(c0 - v3((0, 0, d))) for d in (0, 0.018, 0.05, 0.058)], [0.014, 0.024, 0.075, 0.08], H, mat="iron", n=8, ref=ref, cap0=True)
    tube(w.g, [R(c0 - v3((0, 0, d))) for d in (0.205, 0.215, 0.235)], [0.076, 0.078, 0.06], H, mat="iron", n=8, ref=ref, cap0=True)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        p = c0 + v3((math.cos(a) * 0.066, math.sin(a) * 0.066, 0))
        tube(w.g, [R(p - v3((0, 0, 0.055))), R(p - v3((0, 0, 0.21)))], [0.0062, 0.0062], H, mat="iron", n=4)
        for dz in (0.108, 0.158):
            a2 = a + math.pi / 2
            p2 = c0 + v3((math.cos(a2) * 0.066, math.sin(a2) * 0.066, 0))
            tube(w.g, [R(p - v3((0, 0, dz))), R(p2 - v3((0, 0, dz)))], [0.0032, 0.0032], H, mat="iron", n=3)
    for r0, r1, m in ((0.05, 1.0, "flame"), (0.031, 1.32, "core")):
        fl = [c0 - v3((0, 0, 0.2)), c0 - v3((0, 0, 0.175)), c0 - v3((0.004, 0, 0.145)), c0 - v3((-0.004, 0, 0.115)), c0 - v3((0.005, 0, 0.085)), c0 - v3((0, 0, 0.066))]
        tube(w.g, [R(p) for p in fl], [r0 * a for a in (0.35, 0.8, 1.0, 0.75, 0.36, 0)], H, mat=m, n=8, tip=True, ref=ref, cap0=True)
    del ax

    def fog(a, b_, c_, seed, glow=0.0):
        cols = [hexc(x) for x in (a, b_, c_)]

        def f(c):
            q = c.Q + c.G * (c.A / 5)[:, None]
            n1 = fbm(q, 13, 4, seed)
            v = np.abs(fbm(c.P, 11, 3, seed + 3) * 2 - 1)
            rgb = ramp(np.clip(0.42 + (n1 - 0.5) * 2.0, 0, 1), *cols)
            rgb = blend(rgb, hexc("#2b3a26"), (1 - sstep(0, 0.07, v)) * 0.4)
            return rgb, 0.01 * n1, np.full(len(n1), glow, F)
        return f

    def flame(a, b_, e):
        def f(c):
            n1 = fbm(c.P * np.array([1, 1, 0.5], F), 50, 2, 3)
            return ramp(np.clip(n1 * 1.3, 0, 1), hexc(a), hexc(b_), hexc(b_)), np.zeros(len(n1), F), np.full(len(n1), e, F)
        return f
    w.flow = {"fog": (0, 0, -1), "mist": (0, 0, -1), "reed": (0, 0.5, -1)}
    w.mats = {"mist": fog("#2f3a2e", "#6e7c68", "#aab59c", 3), "fog": fog("#3a4638", "#85937c", "#c4ceb2", 5, 0.05), "gum": S.plain("#0d120c", 0.2), "reed": S.wood("#6e6238", "#2e2816", "#a3945e", seed=6, ring=130), "weed": S.plain("#38502a", 0.5, 60, 7),
              "iron": S.metal("#4c4844", "#1d1a18", "#7f7a74", rust="#7a4422", rust_amt=0.9, seed=8), "flame": flame("#a8c83c", "#e6ff8a", 0.9), "core": flame("#f0ffb0", "#ffffe0", 1.0)}
    lp = R(c0 - v3((0, 0, 0.14)))

    def paint(c, part, mat, rgb, h):
        near = np.linalg.norm(c.P - lp, axis=1)
        lit = sstep(0.3, 0.06, near) * np.isin(mat.astype(str), ("mist", "iron"))
        rgb = blend(rgb, hexc("#a8b858"), lit * np.where(mat == "iron", 0.12, 0.35))
        rgb = hollow_eyes(rgb, c.P, (part == "head") * 1.0, fr, "#10170f")
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 1.8), (lp, 0.12, 1.4)]


_LUP = {"upperarm_L": ("a", (0.35, -0.75, 0.6)), "forearm_L": ("a", (0.0, -0.6, 1))}
LAN_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("R", 0.8),
    # Will-o'-the-Wisp: the light dances up and away, and the other hand comes round from behind it.
    "Will-o'-the-Wisp": X.g(1.2, 0.62,
                            (0.22, _p({"upperarm_L": ("a", (0.85, -0.6, 0.3)), "forearm_L": ("a", (0.6, -0.6, 0.7)), "upperarm_R": ("a", (-0.4, 0.3, -0.8))}, chest=(0, 0, 18), head=(0, 12, 14), hips_loc=(0, 0.02, 0.06))),
                            (0.42, _p({"upperarm_L": ("a", (0.1, -0.9, 0.55)), "forearm_L": ("a", (-0.4, -0.7, 0.8)), "upperarm_R": ("a", (-0.8, 0.4, 0.1)), "forearm_R": ("a", (-0.5, 0.1, 0.8))}, chest=(-4, 0, -10), head=(0, -10, -10), hips_loc=(0, 0.06, 0.1))),
                            ("H", _p({"upperarm_L": ("a", (0.9, -0.1, 0.4)), "forearm_L": ("a", (0.7, -0.1, 0.9)), "upperarm_R": ("a", (0.0, -1, -0.1)), "forearm_R": ("a", (0.5, -0.85, -0.3))}, spine=(16, 0, 10), chest=(12, 0, 22), head=(-14, 0, -14), jaw=(18, 0, 0), hips_loc=(0, -0.2, 0.0))),
                            (0.85, _p({"upperarm_L": ("a", (0.8, -0.3, 0.3)), "forearm_L": ("a", (0.4, -0.4, 0.9)), "upperarm_R": ("a", (0.35, -0.8, -0.5)), "forearm_R": ("a", (0.7, -0.4, -0.5))}, spine=(16, 0, 12), chest=(12, 0, 28), jaw=(10, 0, 0), hips_loc=(0, -0.18, -0.02)))),
    # Lead Astray: it backs off, swinging the lantern: this way, this way.
    "Lead_Astray": X.g(1.6, 0.62,
                       (0.3, _p({"upperarm_L": ("a", (0.75, -0.8, 0.1)), "forearm_L": ("a", (0.7, -0.75, 0.3))}, spine=(4, 0, 8), chest=(0, 0, 18), head=(-4, 14, 10), hips_loc=(0.04, 0.1, 0.03))),
                       ("H", _p({"upperarm_L": ("a", (-0.2, -0.95, 0.15)), "forearm_L": ("a", (-0.55, -0.8, 0.35)), "upperarm_R": ("a", (-0.6, -0.7, -0.2)), "forearm_R": ("a", (-0.5, -0.7, 0.5))}, spine=(4, 0, -8), chest=(0, 0, -18), head=(-4, -14, -10), hips_loc=(-0.04, 0.18, 0.06))),
                       (0.95, _p({"upperarm_L": ("a", (0.75, -0.8, 0.15)), "forearm_L": ("a", (0.7, -0.75, 0.35)), "upperarm_R": ("a", (-0.5, -0.8, -0.1)), "forearm_R": ("a", (-0.2, -0.8, 0.6)), "hand_R": ("r", (40, 0, 0))}, spine=(6, 0, 8), chest=(0, 0, 18), head=(-4, 14, 10), hips_loc=(0.04, 0.24, 0.03))),
                       (1.25, _p({"upperarm_L": ("a", (0.1, -0.95, 0.2)), "forearm_L": ("a", (-0.2, -0.8, 0.5)), "upperarm_R": ("a", (-0.4, -0.85, -0.2)), "forearm_R": ("a", (-0.1, -0.95, 0.1)), "hand_R": ("r", (-20, 0, 0))}, spine=(8, 0, 0), head=(-4, -6, 0), hips_loc=(0, 0.16, 0.02)))),
    # Gutter Out: it folds itself round the light till only a glimmer shows.
    "Gutter_Out": X.g(1.2, 0.55,
                      (0.25, _p({"upperarm_L": ("a", (0.35, -0.8, -0.3)), "forearm_L": ("a", (-0.45, -0.85, 0.15)), "upperarm_R": ("a", (-0.5, -0.8, -0.2)), "forearm_R": ("a", (0.5, -0.85, 0.1))}, spine=(16, 0, 0), chest=(14, 0, 0), head=(14, 0, 0), hips_loc=(0, 0.1, -0.06))),
                      ("H", _p({"upperarm_L": ("a", (0.3, -0.55, -0.75)), "forearm_L": ("a", (-0.65, -0.65, 0.1)), "upperarm_R": ("a", (-0.35, -0.6, -0.75)), "forearm_R": ("a", (0.75, -0.6, 0.25))}, hips=(0, 0, 20), spine=(32, 0, 10), chest=(24, 0, 10), neck=(14, 0, 0), head=(22, 0, 0), hips_loc=(0, 0.28, -0.3))),
                      (0.85, _p({"upperarm_L": ("a", (0.3, -0.6, -0.7)), "forearm_L": ("a", (-0.6, -0.7, 0.1)), "upperarm_R": ("a", (-0.35, -0.65, -0.7)), "forearm_R": ("a", (0.7, -0.65, 0.2))}, hips=(0, 0, 10), spine=(26, 0, 6), chest=(20, 0, 4), neck=(10, 0, 0), head=(16, 0, 0), hips_loc=(0, 0.24, -0.2)))),
}), Idle=3.5, Walk=1.6, Run=1.0)


# ============================================================================================
# The Duppy: the restless dead in a burial gown, a cloth tied under its jaw
# ============================================================================================

def duppy(w):
    k = 1.9 / 1.8
    b = w.part("body", k=0.04, tau=0.024)
    A.trunk(b, k, "gown", gaunt=0.75, muscle=0.0, width=0.94)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.1, 0.075, bone="hips", mat="gown", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.044, 0.03, 0.024), "gown", muscle=0.05, knob=0.7, foremat="skin")
        A.hand(b, w, s, 1.28, "skin", claw=0.045, curl=(14, 26, 24), spread=15, finger=1.55, fat=0.68, claw_col=("#6e6650", "#3a3428"), claw_r=0.0058)
        sleeve(w, s, ((0.0, 0.07), (0.5, 0.066), (1.0, 0.072), (1.4, 0.088), (1.72, 0.12)), "gown", frill=0.05, th=0.007)
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.022, 1.63 * k), 0.034 * k, "skin", k=k, cords=1.4)
    fr = Frame((0, -0.022, 1.705 * k), (0, -1, -0.02), 1.05 * k)
    hd = w.part("head", k=0.02, share=0.75, res=0.0042, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.35, brow=1.05, nose=0.7, chin=1.0, jaw_open=11, wide=0.94, socket=1.8, cheek=1.35, ears="human", ear_len=0.8, tooth=("#8c8260", "#d8d0ae"), teeth="crooked", eye=0.0062, long=1.12, brow_tilt=-0.5, tooth_len=0.9)
    # the jaw-cloth: under the chin, over the crown, knotted there, its ends sticking up
    pts = []
    for a in np.linspace(0, 2 * math.pi, 23):
        c_ = fr(0.012 - 0.012 * math.cos(a), math.sin(a) * 0.2, 0.0 + math.cos(a) * 0.24)
        q, n = w.surface("head", c_, n=unit(c_ - fr(0.01, 0, -0.005)), out=0.0055, reach=0.05)
        pts.append(q)
    for dy in (0.011, -0.013):
        tube(w.g, [p + fr.f * dy for p in pts], [0.0155 * fr.s] * 23, lambda p: {"jaw": 1.0} if p[2] < fr(0, 0, -0.085)[2] else {"head": 1.0}, mat="tie", n=4, flat=0.42, ref=tuple(fr.f), cap1=False)
    kn = fr(0.005, 0.01, 0.135)
    for d, L in ((fr.x * 0.8 + fr.u * 0.9, 0.09), (-fr.x * 0.9 + fr.u * 0.5 - fr.f * 0.2, 0.11), (fr.x * 0.4 + fr.u * 0.3 - fr.f * 0.8, 0.07)):
        d = unit(d)
        tube(w.g, [kn - d * 0.01, kn + d * L * 0.5, kn + d * L - v3((0, 0, 0.03))], [0.012, 0.019, 0.013], "head", mat="tie", n=4, flat=0.35, ref=tuple(fr.f))
    # what hair is left
    mane(w, fr, k, 16, (0.12, 0.3), 0.0095, seed=5, lo=95, hi=265, z=(0.0, 0.06), out=0.03, res=4)
    # the gown: long and plain, gone to tatters, stained with the ground
    layer(w, k, [(1.06, 0.118, 0.085, 0.092), (0.84, 0.165, 0.14, 0.15), (0.58, 0.225, 0.2, 0.215), (0.34, 0.28, 0.25, 0.27), (0.14, 0.325, 0.29, 0.32)], 26, "under", seed=4, rag=(0, 0.16), ribbons=15, ribbon_l=(0.08, 0.2))
    layer(w, k, [(1.13, 0.12, 0.093, 0.098), (0.94, 0.157, 0.13, 0.135), (0.7, 0.215, 0.19, 0.2), (0.4, 0.275, 0.245, 0.265)], 22, "gown", seed=6, rag=(0, 0.3), ribbons=7, ribbon_l=(0.1, 0.24))
    rng = np.random.default_rng(3)
    # a yoke with a frill at the collar; grave-ribbon at the breast
    ring = [w.surface("body", (math.sin(t) * 0.1 * k, -math.cos(t) * 0.09 * k, 1.485 * k), out=0.012)[0] for t in np.linspace(0, 2 * math.pi, 25)]
    rows = [ring, [p + v3((math.sin(t), -math.cos(t), 0)) * (0.024 + 0.012 * (j % 2)) - v3((0, 0, 0.03)) for j, (p, t) in enumerate(zip(ring, np.linspace(0, 2 * math.pi, 25)))]]
    S.sheet(w.g, rows, w.pin("body"), "gown", th=0.005, normal=lambda i, j: (math.sin(j * math.pi / 12), -math.cos(j * math.pi / 12), 0.4))
    kn = w.surface("body", (0, -0.1, 1.37 * k), n=(0, -1, 0), out=0.012)[0]
    for x in (1, -1):
        tube(w.g, [kn, kn + v3((x * 0.035, -0.012, 0.014)), kn + v3((x * 0.045, -0.006, -0.01)), kn], [0.006, 0.011, 0.01, 0.006], "chest", mat="ribbon", n=4, flat=0.4, ref=(0, 1, 0))
        tube(w.g, [kn, kn + v3((x * 0.02, -0.014, -0.07)), kn + v3((x * 0.03, -0.012, -0.15 - 0.03 * x))], [0.007, 0.01, 0.012], {"chest": 0.7, "spine": 0.3}, mat="ribbon", n=4, flat=0.35, ref=(0, 1, 0))
    del rng
    w.flow = {"gown": (0, 0, -1), "under": (0, 0, -1), "hair": (0, 0.1, -1)}
    w.mats = {"skin": S.skin("#7e7f6c", "#36382d", "#aeb098", vein="#3d4a3a", vein_amt=0.7, wrinkle=1.2, seed=1, scale=0.8, blush="#6a5a4a"), "lip": S.skin("#5a4c42", "#2a221d", "#7e6e60", seed=2), "gum": S.skin("#2a1a16", "#0e0806", "#50352e", seed=3),
              "gown": S.cloth("#bdb8a4", "#6a6556", "#dfdbc8", seed=4, weave=420, fold=0.95, stain="#6b5d44", stain_amt=0.55), "under": S.cloth("#8e8a78", "#45422f", "#b3af9c", seed=5, weave=420, fold=1.0, stain="#40361f", stain_amt=0.65),
              "tie": S.cloth("#dcd6c2", "#8a8472", "#f2eedd", seed=6, weave=420, fold=0.5, stain="#7a6648", stain_amt=0.35), "ribbon": S.cloth("#3a2f36", "#171216", "#5e5058", seed=7), "hair": S.hair("#6a675c", "#2e2c26", "#9a978a", seed=8)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#12140f", r=0.036)
        cl = np.isin(mat.astype(str), ("gown", "under"))
        mud = sstep(0.55 * k, 0.1 * k, Q[:, 2] + (fbm(Q, 9, 3, 9) - 0.5) * 0.35)
        rgb = blend(rgb, hexc("#3a3020"), cl * mud * 0.65)
        mold = sstep(0.6, 0.75, fbm(Q, 17, 3, 12)) * cl
        return blend(rgb, hexc("#5a6644"), mold * 0.4), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 2.0), (w.T("hand_L"), 0.13, 1.2), (w.T("hand_R"), 0.13, 1.2)]


DUP_BASE = dict(SPIRIT_ARMS, spine=("r", (6, 0, 0)), chest=("r", (4, 0, 0)), head=("r", (0, 10, 0)))
DUP_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("R", 0.8),
    # Calling Your Name: a hand cupped by the mouth, then crooked: you, come here; and it takes hold.
    "Calling_Your_Name": X.g(1.4, 0.9,
                             (0.25, _p(X._arms((-0.45, -0.75, -0.25), (0.35, -0.35, 1), (0.4, 0.1, -0.9), (0.3, -0.4, -0.8)), chest=(-4, 0, 10), head=(-8, 16, 12), jaw=(26, 0, 0), hips_loc=(0, 0.04, 0.02))),
                             (0.55, _p(X._arms((-0.3, -0.95, -0.05), (0.0, -0.9, 0.4), (0.4, 0.1, -0.9), (0.3, -0.4, -0.8)), chest=(4, 0, 12), head=(-6, -14, -8), jaw=(14, 0, 0), hand_R=(-20, 0, 0), hips_loc=(0, 0.0, 0.03))),
                             ("H", _p(X._arms((-0.2, -1, 0.05), (0.05, -1, 0.0), (0.2, -1, 0.05), (-0.05, -1, 0.0)), hips=(8, 0, 0), spine=(16, 0, 0), chest=(12, 0, 0), head=(-18, 0, 0), jaw=(30, 0, 0), hips_loc=(0, -0.28, 0.0))),
                             (1.1, _p(X._arms((-0.4, -0.8, -0.4), (0.4, -0.9, 0.1), (0.4, -0.8, -0.4), (-0.4, -0.9, 0.1)), spine=(16, 0, 6), chest=(10, 0, 8), head=(-8, 10, 0), jaw=(8, 0, 0), hips_loc=(0, -0.16, -0.04)))),
    "Duppy_Breath": X.breathe(1.2),
    "Fade_Among_the_Graves": X.fade(1.2, -1.0),
}), Idle=3.5, Walk=1.7, Run=1.0)


# ============================================================================================
# The Pontianak: a white gown, black hair to her knees, long nails, frangipani
# ============================================================================================

def pontianak(w):
    k = 1.75 / 1.8
    b = w.part("body", k=0.04, tau=0.022)
    A.trunk(b, k, "gown", gaunt=0.2, muscle=0.0, width=0.9)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.1, 0.075, bone="hips", mat="gown", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.042, 0.029, 0.022), "gown", muscle=0.05, knob=0.2, foremat="skin")
        A.hand(b, w, s, 1.06, "skin", claw=0.17, curl=(10, 16, 14), spread=17, finger=1.3, fat=0.74, claw_col=("#efe8d2", "#8f7f5c"), claw_r=0.0066, claw_bend=0.7)
        sleeve(w, s, ((0.0, 0.066), (0.5, 0.066), (1.0, 0.08), (1.45, 0.11), (1.8, 0.15)), "gown", frill=0.03, th=0.007)
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.018, 1.62 * k), 0.032 * k, "skin", k=k, cords=0.5)
    fr = Frame((0, -0.02, 1.7 * k), (0, -1, -0.1), 1.02 * k)
    hd = w.part("head", k=0.02, share=0.6, res=0.0042, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.6, brow=0.7, nose=0.7, chin=0.8, jaw_open=24, wide=0.92, socket=1.45, cheek=1.0, ears=None, tooth=("#c9bfa6", "#f2ecda"), teeth="fangs", eye=0.0082, long=1.04, brow_tilt=0.7, mouth_w=1.15)
    hair_cap(w, fr, vol=1.05)
    nz = fr(-0.095, 0, -0.105)                                                             # the hole at the nape, the nail long gone
    hd.carve(nz - fr.f * 0.02, nz + fr.f * 0.03, 0.0075, 0.005, k=0.003)
    mane(w, fr, k, 34, (0.95, 1.2), 0.03, seed=11, lo=62, hi=298, z=(0.02, 0.1), out=0.05, wob=(0.008, 0.02))
    mane(w, fr, k, 20, (0.7, 1.05), 0.02, seed=12, lo=50, hi=310, z=(0.05, 0.115), out=0.09, wob=(0.01, 0.026))
    # locks across the face: one eye through them
    rng = np.random.default_rng(6)
    roots = []
    for i, x in enumerate((-0.052, 0.008, 0.02, 0.032, 0.044, 0.054)):
        p = fr(0.045, x * 0.6, 0.118)
        L = rng.uniform(0.5, 0.78) * k
        roots.append(([p, fr(0.092, x * 0.95, 0.05), fr(0.108, x * 1.05, -0.03), fr(0.112, x * 1.15, -0.13), v3((x * 1.6, -0.15, 1.38 * k)), v3((x * 1.9 + rng.normal(0, 0.012), -0.155, 1.7 * k - L))], 0.0125))
    A.strands(w, roots, _w(M1._float_skin(k)["hair"]), "hair", n=3, res=8, dens=0.8)
    # frangipani: five white petals, a yellow heart
    for ctr, n0, sz in ((fr(0.02, 0.083, 0.055), fr.dir(0.35, 1, 0.3), 0.03), (fr(-0.02, 0.092, 0.025), fr.dir(0.0, 1, 0.0), 0.025), (fr(-0.005, 0.078, 0.09), fr.dir(0.2, 0.8, 0.8), 0.024)):
        n0 = unit(n0)
        u0 = unit(np.cross(n0, fr.f))
        v0 = np.cross(n0, u0)
        c_ = ctr + n0 * 0.016
        for i in range(5):
            t = 2 * math.pi * i / 5
            d, e = u0 * math.cos(t) + v0 * math.sin(t), -u0 * math.sin(t) + v0 * math.cos(t)
            S.sheet(w.g, [[c_ - e * sz * 0.1, c_ + e * sz * 0.1], [c_ + d * sz * 0.6 - e * sz * 0.42 + n0 * sz * 0.2, c_ + d * sz * 0.6 + e * sz * 0.36 + n0 * sz * 0.34], [c_ + d * sz * 1.05 - e * sz * 0.14 + n0 * sz * 0.3, c_ + d * sz * 1.02 + e * sz * 0.2 + n0 * sz * 0.36]], "head", "petal", th=0.0015, normal=lambda i, j: n0, edge=False, dens=1.5)
        S.dome(w.g, c_ + n0 * 0.002, n0, u0, sz * 0.2, sz * 0.2, sz * 0.12, "head", glow=False, rim=5, colour="#e8b830")
    layer(w, k, [(1.05, 0.115, 0.085, 0.09), (0.84, 0.165, 0.145, 0.15), (0.58, 0.235, 0.21, 0.22), (0.32, 0.3, 0.27, 0.29), (0.08, 0.36, 0.325, 0.37)], 28, "under", seed=4, rag=(0, 0.06), flute=0.034, ribbons=9, ribbon_l=(0.05, 0.12))
    layer(w, k, [(1.12, 0.112, 0.09, 0.093), (0.95, 0.15, 0.13, 0.13), (0.72, 0.215, 0.195, 0.2), (0.44, 0.285, 0.26, 0.275), (0.24, 0.335, 0.3, 0.33)], 24, "gown", seed=6, rag=(0, 0.13), flute=0.032)
    w.flow = {"gown": (0, 0, -1), "under": (0, 0, -1), "hair": (0, 0.1, -1)}
    w.mats = {"skin": S.skin("#d5cec4", "#86807e", "#f1ece4", vein="#6b6480", vein_amt=0.6, wrinkle=0.35, seed=1, scale=0.8, blush="#b0a0a4"), "lip": S.skin("#6e2a30", "#32090f", "#9a4a4e", seed=2), "gum": S.skin("#3a0e14", "#160406", "#64262c", seed=3),
              "gown": _lace("#dedacf", "#8f8b84", "#f7f4ec", 4), "under": S.cloth("#c4bfb4", "#76726c", "#e6e2d8", seed=5, weave=420, fold=0.95, stain="#8c7f6c", stain_amt=0.25), "hair": S.hair("#0f0c10", "#040305", "#34303a", seed=6, freq=150), "petal": S.plain("#f6f0e2", 0.08)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#241318", r=0.03, amt=0.85)
        rgb = S.blood(rgb, Q, [fr(0.09, 0.012, -0.075), fr(0.085, -0.014, -0.08)], 0.02, seed=2, amt=0.75, run=4)
        for s in "LR":
            rgb = S.blood(rgb, Q, [w.T(f"hand_{s}")], 0.05, seed=3, amt=0.55)
        gown = np.isin(mat.astype(str), ("gown", "under"))
        rgb = S.blood(rgb, Q, [(0.03, -0.2, 0.9 * k), (-0.02, -0.17, 1.02 * k)], 0.07, seed=5, amt=0.55, run=4, fresh="#3d0f0c", old="#210706") if gown.any() else rgb
        return blend(rgb, hexc("#5c5046"), gown * sstep(0.3 * k, 0.02, Q[:, 2]) * 0.5), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.16, 2.0), (w.T("hand_L"), 0.12, 1.2), (w.T("hand_R"), 0.12, 1.2)]


PON_BASE = {**_sym("upperarm", 0.4, -0.3, -0.85), **_sym("forearm", 0.12, -0.9, -0.35), "head": ("r", (6, 6, 0))}
PON_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("R", 0.75),
    # Frangipani on the Wind: a sweet scent: she turns half away, one arm trailing, and strikes as they breathe it in.
    "Frangipani_on_the_Wind": X.g(1.4, 0.88,
                                  (0.3, _p(X._arms((-0.9, -0.1, 0.2), (-0.9, -0.3, 0.3), (0.3, -0.3, -0.9), (-0.2, -0.8, -0.4)), hips=(0, 0, 14), spine=(-4, 0, 10), chest=(-4, 0, 14), head=(4, 16, -26), hips_loc=(0.05, 0.08, 0.06))),
                                  (0.62, _p(X._arms((-0.7, -0.7, 0.35), (-0.4, -0.9, 0.4), (0.3, -0.3, -0.9), (-0.2, -0.8, -0.4)), hips=(0, 0, 6), spine=(0, 0, 6), chest=(0, 0, 8), head=(4, 18, -10), hand_R=(30, 0, 0), hips_loc=(0.02, 0.04, 0.07))),
                                  ("H", _p(X._arms((-0.05, -1, -0.05), (0.4, -0.85, -0.3), (0.35, -0.8, 0.2), (0.1, -0.9, 0.5)), hips=(8, 0, 0), spine=(16, 0, 8), chest=(12, 0, 20), head=(-16, 0, -10), jaw=(34, 0, 0), hips_loc=(0, -0.26, 0.0))),
                                  (1.1, _p(X._arms((0.3, -0.75, -0.6), (0.7, -0.4, -0.5), (0.4, -0.6, -0.3), (0.0, -0.9, 0.2)), spine=(16, 0, 10), chest=(10, 0, 26), head=(-10, 0, -14), jaw=(16, 0, 0), hips_loc=(0, -0.22, -0.02)))),
    "Long_Nails": X.claws(0.95, 0.6, 1.3),
    # The Cry Falls Silent: a baby's cry, thin and far off; it stops, and she is there.
    "The_Cry_Falls_Silent": X.g(1.3, 0.86,
                                (0.24, _p(X._arms((-0.35, -0.65, -0.6), (0.65, -0.7, 0.1), (0.35, -0.65, -0.6), (-0.65, -0.7, 0.1)), spine=(10, 0, 8), chest=(8, 0, 0), head=(18, 14, 0), jaw=(24, 0, 0), hips_loc=(0, 0.06, 0.0))),
                                (0.52, _p(X._arms((-0.35, -0.65, -0.6), (0.65, -0.7, 0.1), (0.35, -0.65, -0.6), (-0.65, -0.7, 0.1)), spine=(10, 0, -8), chest=(8, 0, 0), head=(18, -14, 0), jaw=(0, 0, 0), hips_loc=(0, 0.08, 0.0))),
                                ("H", _p(X._arms((-0.45, -0.9, 0.35), (-0.1, -0.95, 0.35), (0.45, -0.9, 0.35), (0.1, -0.95, 0.35)), hips=(16, 0, 0), spine=(18, 0, 0), chest=(10, 0, 0), neck=(-8, 0, 0), head=(-24, 0, 0), jaw=(44, 0, 0), hips_loc=(0, -0.42, 0.04))),
                                (1.05, _p(X._arms((-0.4, -0.85, -0.2), (0.25, -0.95, 0.0), (0.4, -0.85, -0.2), (-0.25, -0.95, 0.0)), hips=(12, 0, 0), spine=(20, 0, 0), chest=(12, 0, 0), head=(-12, 0, 0), jaw=(10, 0, 0), hips_loc=(0, -0.36, 0.0)))),
}), Idle=3.5, Walk=1.7, Run=1.0)


# ============================================================================================
# La Llorona: drowned in her wedding white, still reaching for them
# ============================================================================================

def la_llorona(w):
    k = 1.85 / 1.8
    b = w.part("body", k=0.04, tau=0.022)
    A.trunk(b, k, "dress", gaunt=0.3, muscle=0.0, width=0.92)
    b.cap((0, 0, 1.0 * k), (0, 0, 0.8 * k), 0.1, 0.075, bone="hips", mat="dress", k=0.04)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.043, 0.031, 0.024), "dress", muscle=0.05, knob=0.35, foremat="skin")
        A.hand(b, w, s, 1.14, "skin", claw=0.03, curl=(12, 22, 20), spread=17, finger=1.35, fat=0.78, claw_col=("#5a6468", "#2e3438"), claw_r=0.0058)
        sleeve(w, s, ((0.0, 0.064), (0.5, 0.056), (1.0, 0.058), (1.4, 0.062), (1.8, 0.09)), "dress", frill=0.045, th=0.007)
    A.neck(b, (0, 0.02, 1.45 * k), (0, -0.018, 1.62 * k), 0.032 * k, "skin", k=k, cords=0.9)
    fr = Frame((0, -0.02, 1.7 * k), (0, -1, 0.0), 1.02 * k)
    hd = w.part("head", k=0.02, share=0.7, res=0.0042, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.95, brow=0.75, nose=0.75, chin=0.85, jaw_open=30, wide=0.92, socket=1.6, cheek=1.1, ears=None, tooth=("#a9a694", "#dcdac8"), teeth="human", eye=0.006, long=1.1, brow_tilt=-1.2)
    hair_cap(w, fr, vol=1.0)
    mane(w, fr, k, 30, (0.6, 0.85), 0.024, seed=21, lo=58, hi=302, z=(0.02, 0.1), out=0.022, wob=(0.006, 0.014))
    # the mantilla: a comb, and wet lace clinging from it to her knees
    vw = _w(M1._float_skin(k)["hair"])
    rng = np.random.default_rng(5)
    rows, n = [], 15
    rg = rng.uniform(0, 0.16, n)
    for i, (z, r, yb) in enumerate(((1.84, 0.045, 0.0), (1.825, 0.09, 0.005), (1.74, 0.112, 0.012), (1.6, 0.125, 0.035), (1.42, 0.195, 0.05), (1.15, 0.225, 0.075), (0.85, 0.25, 0.1), (0.55, 0.285, 0.14))):
        rr = []
        for j in range(n):
            t = math.radians(52 + (360 - 104) * j / (n - 1))
            q = 1 + 0.045 * (1 if j % 2 else -1) * (i > 3) + 0.02 * math.sin(j * 2.1 + i)
            rr.append((math.sin(t) * r * q * k, (-math.cos(t) * r * (0.95 if i < 4 else 0.72) * q + yb - 0.012) * k, (z + (float(rg[j]) if i == 7 else 0) - 0.02 * (i == 0)) * k))
        rows.append(rr)
    S.sheet(w.g, rows, lambda p: vw(p) if p[2] > 0.98 * k else _w(M1.skirt_weights(k))(p), "veil", th=0.006, normal=lambda i, j: (math.sin(math.radians(52 + 256 * j / (n - 1))), -math.cos(math.radians(52 + 256 * j / (n - 1))), 0.15))
    for i in range(7):
        x = (i - 3) / 3
        a = fr(-0.03, x * 0.045, 0.118)
        spike(w.g, a, a + fr.u * (0.075 - 0.028 * x * x) + fr.x * x * 0.02 - fr.f * 0.015, 0.0085, "head", ("#4a3a22", "#8a7044"), sides=4, flat=0.5, ref=tuple(fr.f))
    # the dress: soaked, heavy, dragging; river weed on it
    layer(w, k, [(1.05, 0.115, 0.085, 0.09), (0.84, 0.15, 0.135, 0.145), (0.58, 0.2, 0.18, 0.21), (0.32, 0.275, 0.25, 0.3), (0.07, 0.37, 0.33, 0.46)], 28, "under", seed=4, rag=(0, 0.05), flute=0.026, ribbons=11, ribbon_l=(0.05, 0.1), ribbon_r=0.022)
    layer(w, k, [(1.12, 0.112, 0.09, 0.093), (0.95, 0.142, 0.122, 0.126), (0.7, 0.19, 0.17, 0.19), (0.45, 0.25, 0.225, 0.26), (0.2, 0.325, 0.29, 0.37)], 24, "dress", seed=6, rag=(0, 0.13), flute=0.024)
    sw = _w(M1.skirt_weights(k))
    for i in range(20):
        t, z = rng.uniform(0, 6.28), rng.uniform(0.25, 0.95)
        r = float(np.interp(z, [0.2, 0.45, 0.7, 0.95], [0.335, 0.262, 0.2, 0.15]))
        q = v3((math.sin(t) * r * k, -math.cos(t) * r * 0.95 * k, z * k))
        o = v3((math.sin(t), -math.cos(t), 0))
        L = rng.uniform(0.1, 0.24)
        tube(w.g, [q - o * 0.004, q + o * 0.014 - v3((0.01, 0, L * 0.5)), q + o * 0.03 - v3((rng.normal(0, 0.02), 0, min(L, z * k - 0.01)))], [0.007, 0.0095, 0], sw, mat="weed", n=3, tip=True, flat=0.35, ref=tuple(o), dens=0.6)
    ring = [w.surface("body", (math.sin(t) * 0.12 * k, -math.cos(t) * 0.1 * k, 1.09 * k), n=(math.sin(t), -math.cos(t), 0), out=0.016, reach=0.06)[0] for t in np.linspace(0, 2 * math.pi, 15)]
    tube(w.g, ring, [0.018] * 15, {"hips": 0.6, "spine": 0.4}, mat="sash", n=5, flat=0.6, cap1=False)
    # a rosary wound on the right wrist
    W0, dh = w.H("hand_R"), unit(w.T("hand_R") - w.H("hand_R"))
    e1 = unit(np.cross(dh, (0, 1, 0)))
    e2 = np.cross(dh, e1)
    tube(w.g, [W0 + dh * (0.004 + 0.012 * i / 12) + (e1 * math.cos(i) + e2 * math.sin(i)) * 0.029 for i in range(13)], [0.0045] * 13, "hand_R", mat="sash", n=4)
    q = W0 + dh * 0.012 + e2 * 0.03
    tube(w.g, [q, q - v3((0, 0, 0.09))], [0.0032, 0.0032], "hand_R", mat="sash", n=4)
    for a_, b_ in ((v3((0, 0, -0.09)), v3((0, 0, -0.135))), (v3((-0.014, 0, -0.104)), v3((0.014, 0, -0.104)))):
        tube(w.g, [q + a_, q + b_], [0.0042, 0.0042], "hand_R", mat="gold", n=4, cap0=True)
    w.flow = {"dress": (0, 0, -1), "under": (0, 0, -1), "hair": (0, 0.1, -1), "veil": (0, 0, -1)}
    w.mats = {"skin": S.skin("#94a5a6", "#475658", "#bfcdca", vein="#39505c", vein_amt=0.85, wrinkle=0.7, seed=1, scale=0.8, blush="#7a8a96"), "lip": S.skin("#56616a", "#28303a", "#7a868c", seed=2), "gum": S.skin("#1d2226", "#0a0c0e", "#3c464a", seed=3),
              "dress": S.cloth("#c0c8c6", "#5c6a6e", "#e6ebe6", seed=4, weave=420, fold=1.1, stain="#66756f", stain_amt=0.4), "under": S.cloth("#93a0a2", "#3f4d53", "#bcc7c5", seed=5, weave=420, fold=1.1, stain="#3f4c44", stain_amt=0.5),
              "veil": _lace("#ccd4d2", "#75858a", "#f2f6f2", 7, holes=0.25), "hair": S.hair("#0c0f14", "#030406", "#2d343e", seed=6, freq=150), "weed": S.plain("#3d5a34", 0.5, 60, 9), "sash": S.cloth("#2e3b44", "#12191e", "#4e5f68", seed=8), "gold": S.metal("#a58a4a", "#4d3f20", "#dcc68a", seed=9)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        m = (part == "head") & np.isin(mat.astype(str), ("skin", "lip"))
        rgb = hollow_eyes(rgb, Q, m, fr, "#141b22", r=0.033, amt=0.9)
        for _, x in SIDES:                                                                   # tears, cut black down her face
            for dx, L in ((0.0, 0.13), (0.01, 0.09), (-0.008, 0.075)):
                q = Q - fr(0.075, x * (0.03 + dx), -0.006)
                t = m * sstep(0.005, 0.002, np.abs(q[:, 0] - 0.0035 * np.sin(Q[:, 2] * 120 + dx * 700))) * (q[:, 2] < 0) * (q[:, 2] > -L) * (Q[:, 1] < fr.O[1] - 0.02)
                rgb = blend(rgb, hexc("#1a242c"), t * 0.8)
        cl = np.isin(mat.astype(str), ("dress", "under", "veil"))
        wet = sstep(0.75 * k, 0.15 * k, Q[:, 2] + (fbm(Q * np.array([1, 1, 0.3], F), 12, 3, 9) - 0.5) * 0.4)
        rgb = rgb * (1 - 0.42 * (cl * wet)[:, None])
        return blend(rgb, hexc("#43564a"), cl * wet * 0.35), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 2.0), (w.T("hand_L"), 0.12, 1.2), (w.T("hand_R"), 0.12, 1.2)]


LLO_BASE = {**_sym("upperarm", 0.35, -0.75, -0.5), **_sym("forearm", 0.05, -1, 0.08), "spine": ("r", (6, 0, 0)), "head": ("r", (0, 8, 0))}
LLO_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("L", 0.8),
    "Clutching_Hands": X.grab(1.1, reach=1.4),
    # Into the River: she takes them in her arms, and goes down with them.
    "Into_the_River": X.g(1.5, 0.55,
                          (0.28, _p(X._arms((-0.75, -0.65, 0.1), (-0.4, -0.9, 0.2), (0.75, -0.65, 0.1), (0.4, -0.9, 0.2)), spine=(-4, 0, 0), chest=(-4, 0, 0), head=(-6, 8, 0), jaw=(14, 0, 0), hips_loc=(0, 0.06, 0.06))),
                          ("H", _p(X._arms((-0.45, -0.9, -0.15), (0.6, -0.8, -0.05), (0.45, -0.9, -0.15), (-0.6, -0.8, -0.05)), hips=(8, 0, 0), spine=(14, 0, 0), chest=(12, 0, 0), head=(8, 0, 0), jaw=(20, 0, 0), hips_loc=(0, -0.28, 0.02))),
                          (0.9, _p(X._arms((-0.4, -0.7, -0.55), (0.75, -0.65, 0.0), (0.4, -0.7, -0.55), (-0.75, -0.65, 0.0)), hips=(10, 0, 0), spine=(24, 0, 8), chest=(18, 0, 6), head=(20, 0, 10), hips_loc=(0, -0.14, -0.34))),
                          (1.15, _p(X._arms((-0.4, -0.7, -0.6), (0.75, -0.65, -0.05), (0.4, -0.7, -0.6), (-0.75, -0.65, -0.05)), hips=(10, 0, 0), spine=(26, 0, -6), chest=(18, 0, -6), head=(22, 0, -8), hips_loc=(0, -0.06, -0.38)))),
    "¡Ay,_mis_hijos!": X.call(1.5, 0.9, 1.0, 44),
}), Idle=3.5, Walk=1.8, Run=1.05)


# ============================================================================================
# The Preta: a swollen belly, a neck like a needle, a mouth like a pinhole
# ============================================================================================

PRE_UP = 0.15


def preta(w):
    k = 1.75 / 1.8
    b = w.part("body", k=0.04, tau=0.022)
    A.trunk(b, k, "skin", gaunt=1.25, muscle=0.0, width=0.95)
    b.ell((0, -0.1 * k, 1.03 * k), [a * k for a in (0.23, 0.21, 0.225)], axis=(0, 1, 0.12), bone=("spine", "hips"), mat="belly", k=0.05)      # the great empty belly
    b.ell((0, -0.31 * k, 1.0 * k), (0.018, 0.016, 0.018), bone="spine", mat="belly", k=0.01)
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.04, 0.0245, 0.0185), "skin", muscle=0.0, knob=1.4)
        A.hand(b, w, s, 1.3, "skin", claw=0.05, curl=(12, 24, 22), spread=18, finger=1.6, fat=0.6, claw_col=("#5a5238", "#2c2818"), claw_r=0.0055)
        b.ell((x * 0.115 * k, -0.01, 1.0 * k), (0.035, 0.06, 0.045), axis=(x, 1, 0.2), bone="hips", mat="skin", k=0.015)          # hip bones
        # thin shanks, that fade out below the knee
        b.chain([(x * 0.085 * k, 0, 0.93 * k), (x * 0.11 * k, -0.045, 0.72 * k), (x * 0.1 * k, 0.03, 0.5 * k)], [0.045, 0.028, 0.016], ("hips", f"skirt_{1 if x < 0 else 2}_1", f"skirt_{1 if x < 0 else 2}_2"), mat="skin", k=0.02)
        b.ell((x * 0.11 * k, -0.055, 0.72 * k), (0.03, 0.03, 0.034), bone=f"skirt_{1 if x < 0 else 2}_1", mat="skin", k=0.012)
    N0, N1 = v3((0, 0.02, 1.47 * k)), v3((0, -0.02, 1.62 * k + PRE_UP))
    b.chain(list(curve([N0, lerp(N0, N1, 0.35) + (0, 0.012, 0), lerp(N0, N1, 0.7) + (0, -0.012, 0), N1], 7)), [0.027, 0.0165, 0.0135, 0.0125, 0.0125, 0.014, 0.02], ("chest", "neck", "neck", "neck", "neck", "neck", "head"), mat="skin", k=0.015)
    for i in range(7):
        q = lerp(N0, N1, 0.12 + i * 0.12) + (0, 0.012, 0)
        b.ell(q, (0.0095, 0.012, 0.0085), bone="neck", mat="skin", k=0.006)
    fr = Frame((0, -0.02, 1.7 * k + PRE_UP), (0, -1, -0.06), 1.12 * k)
    hd = w.part("head", k=0.02, share=0.85, res=0.0042, tau=0.013)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=1.6, brow=1.2, nose=0.6, chin=0.7, jaw_open=0, wide=0.98, socket=2.0, cheek=1.5, ears="human", ear_len=1.25, teeth=None, eye=0.0088, long=1.0, brow_tilt=-1.1, mouth_w=0.32)
    fr.ell(hd, (0.088, 0, -0.068), (0.011, 0.012, 0.011), bone="head", mat="lip", k=0.008)                          # lips drawn to a pinhole
    fr.ell(hd, (0.099, 0, -0.068), (0.0036, 0.01, 0.0036), op="sub", bone=None, k=0.002)
    for i in range(8):
        t = 2 * math.pi * i / 8
        hd.carve(fr(0.0955, math.cos(t) * 0.0055, -0.068 + math.sin(t) * 0.0055), fr(0.083, math.cos(t) * 0.017, -0.068 + math.sin(t) * 0.017), 0.0014, 0.0012, k=0.002)
    b.displace = lambda Q: 0.004 * (fbm(Q, 28, 3, 5) - 0.5)
    mane(w, fr, k, 20, (0.18, 0.55), 0.0095, seed=9, lo=75, hi=285, z=(0.02, 0.1), out=0.05, res=5, wts=lambda p: {"head": 1.0} if p[2] > 1.6 * k else {"neck": 0.5, "chest": 0.5}, wob=(0.01, 0.03))
    # rags at the hips, that fade to smoke
    layer(w, k, [(0.97, 0.165, 0.12, 0.115), (0.8, 0.185, 0.17, 0.15), (0.58, 0.19, 0.17, 0.19), (0.38, 0.17, 0.14, 0.2)], 20, "rag", seed=4, rag=(0.0, 0.36), flute=0.045, ribbons=12, ribbon_l=(0.14, 0.34), ribbon_r=0.03)
    rng = np.random.default_rng(8)
    sw = _w(M1.skirt_weights(k))
    for i in range(16):
        t = rng.uniform(0, 6.28)
        q = v3((math.sin(t) * 0.12, -math.cos(t) * 0.11, rng.uniform(0.45, 0.62) * k))
        L, ph = rng.uniform(0.25, 0.42), rng.uniform(0, 6.28)
        pts = [q] + [q + v3((math.sin(ph + u * 5) * 0.06 * u, math.cos(ph + u * 5) * 0.06 * u + 0.08 * u, -min(L, q[2] - 0.02) * u)) for u in (0.33, 0.66, 1.0)]
        tube(w.g, list(curve(pts, 6)), [0.026, 0.028, 0.022, 0.015, 0.008, 0], lambda p, t=t: sw(v3((math.sin(t) * 0.2, -math.cos(t) * 0.2, p[2]))), mat="smoke", n=4, tip=True, flat=0.6, dens=0.5)
    # a begging bowl on a cord, empty
    ring = [w.surface("body", (math.sin(t) * 0.15 * k, -math.cos(t) * 0.13 * k, (0.92 - 0.0 * math.cos(t)) * k), n=(math.sin(t), -math.cos(t), 0), out=0.012, reach=0.1)[0] for t in np.linspace(0, 2 * math.pi, 15)]
    tube(w.g, ring, [0.009] * 15, "hips", mat="rope", n=4, cap1=False)
    q = ring[11] + v3((-0.03, 0.0, -0.075))
    from sculpt_things import lathe
    lathe(w.g, q - v3((0, 0, 0.03)), (0, 0, 1), [(0.0, 0.022), (0.012, 0.044), (0.04, 0.055), (0.052, 0.054), (0.05, 0.047), (0.018, 0.034)], 10, "hips", "bowl")
    tube(w.g, [ring[11], q + v3((0, 0, 0.022))], [0.0045, 0.0045], "hips", mat="rope", n=4)
    w.flow = {"rag": (0, 0, -1), "smoke": (0, 0, -1)}

    def smoke(c):
        n1 = fbm(c.P * np.array([1, 1, 0.4], F), 16, 3, 3)
        return ramp(np.clip(n1 * 1.4 - 0.2, 0, 1), hexc("#2c3426"), hexc("#5b6650"), hexc("#8d9a7a")), 0.008 * n1
    skin = S.skin("#8f9a80", "#454d3b", "#bcc6a8", vein="#4a5a44", vein_amt=0.75, wrinkle=1.2, seed=1, scale=0.8, blush="#7d7a5c")
    w.mats = {"skin": skin, "belly": S.skin("#a3ab8c", "#5a624a", "#ced4b4", vein="#5a4a5a", vein_amt=1.0, wrinkle=0.3, seed=2, scale=1.1), "lip": S.skin("#6a5a4c", "#32281f", "#8c7a68", seed=3), "gum": S.plain("#120c0a", 0.2),
              "rag": S.cloth("#6a5a40", "#2d2518", "#94815e", seed=4, weave=420, fold=0.9, stain="#2a2216", stain_amt=0.5), "smoke": smoke, "hair": S.hair("#2b2a22", "#100f0b", "#57554a", seed=5), "rope": S.wood("#8a7750", "#43381f", "#b7a272", seed=6, ring=110), "bowl": S.wood("#5a3c22", "#26180c", "#8a6238", seed=7)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = hollow_eyes(rgb, Q, (part == "head") * (mat == "skin"), fr, "#171a10", r=0.036, amt=0.9)
        m = (part == "body") * (mat == "skin") * sstep(0.72 * k, 0.5 * k, Q[:, 2])
        return blend(rgb, hexc("#434b38"), m * 0.8), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, -0.02), 0.17, 2.0), (w.T("hand_L"), 0.12, 1.1), (w.T("hand_R"), 0.12, 1.1)]


PRE_BASE = {**_sym("upperarm", 0.6, -0.55, -0.55), **_sym("forearm", 0.1, -1, 0.0), "spine": ("r", (4, 0, 0)), "neck": ("r", (10, 0, 0)), "head": ("r", (-10, 0, 0))}
PRE_SHOTS = X.pack(X.flow({
    "Hit": X.HIT, "Death": X.FALL, "Attack_Close": X.claw("R", 0.8), "Grasp": X.grab(1.0, reach=1.4),
    # Devour: it drags them close and sets its pinhole mouth to them, the belly heaving.
    "Devour": X.g(1.4, 0.52,
                  (0.24, _p(X._arms((-0.8, -0.5, 0.2), (-0.4, -0.85, 0.4), (0.8, -0.5, 0.2), (0.4, -0.85, 0.4)), spine=(-8, 0, 0), neck=(-14, 0, 0), head=(-8, 0, 0), hips_loc=(0, 0.06, 0.04))),
                  ("H", _p(X._arms((-0.45, -0.95, -0.1), (0.3, -0.95, 0.05), (0.45, -0.95, -0.1), (-0.3, -0.95, 0.05)), spine=(14, 0, 0), chest=(12, 0, 0), neck=(26, 0, 0), head=(-12, 0, 0), hips_loc=(0, -0.22, 0.0))),
                  (0.74, _p(X._arms((-0.45, -0.85, -0.3), (0.45, -0.9, 0.0), (0.45, -0.85, -0.3), (-0.45, -0.9, 0.0)), spine=(6, 0, 0), chest=(4, 0, 0), neck=(34, 0, 6), head=(-6, 0, 10), hips_loc=(0, -0.2, 0.03))),
                  (0.96, _p(X._arms((-0.45, -0.95, -0.2), (0.35, -0.95, 0.05), (0.45, -0.95, -0.2), (-0.35, -0.95, 0.05)), spine=(16, 0, 0), chest=(12, 0, 0), neck=(26, 0, -6), head=(-12, 0, -10), hips_loc=(0, -0.22, -0.02)))),
    "Drift": X.fade(1.2),
}), Idle=3.5, Walk=1.6, Run=1.05)


def _spirit(name, h_, clips, fn, base, shots, hover=0.1, hold=None, h=0.006, glow=(1, 1, 1), gs=2.0, stride=(1.6, 2.8), **kw):
    return lambda: S.build(name, "floater", h_, clips, fn, lambda rig: MA.floater(rig, base, *shots, hover=hover, stride=stride, hold=hold), glow=glow, glow_strength=gs, h=h, **kw)


MONSTERS = {
    "shade": _spirit("shade", 2.0, ["Chill Touch", "Slip Through Shadows", "Fade"], shade, SHADE_BASE, SHADE_SHOTS, hover=0.08, h=0.0068, glow=(0.75, 0.88, 1.0), gs=2.5),
    "lantern-man": _spirit("lantern-man", 1.95, ["Will-o'-the-Wisp", "Lead Astray", "Gutter Out"], lantern_man, LAN_BASE, LAN_SHOTS, hover=0.12, hold={b: LAN_BASE[b] for b in ("upperarm_L", "forearm_L", "hand_L")}, h=0.0062, glow=(0.85, 1.0, 0.45)),
    "duppy": _spirit("duppy", 1.9, ["Calling Your Name", "Duppy Breath", "Fade Among the Graves"], duppy, DUP_BASE, DUP_SHOTS, hover=0.12, glow=(0.5, 1.0, 0.5)),
    "pontianak": _spirit("pontianak", 1.75, ["Frangipani on the Wind", "Long Nails", "The Cry Falls Silent"], pontianak, PON_BASE, PON_SHOTS, hover=0.08, h=0.0056, glow=(1.0, 0.15, 0.12)),
    "la-llorona": _spirit("la-llorona", 1.85, ["Clutching Hands", "Into the River", "¡Ay, mis hijos!"], la_llorona, LLO_BASE, LLO_SHOTS, hover=0.05, h=0.0058, glow=(0.6, 0.88, 1.0)),
    "preta": _spirit("preta", 1.75, ["Grasp", "Devour", "Drift"], preta, PRE_BASE, PRE_SHOTS, hover=0.12, h=0.0058, glow=(0.9, 1.0, 0.6), prep=raise_head(PRE_UP)),
}
