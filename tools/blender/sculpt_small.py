"""Midnight Shift: the small folk, sculpted (see sculpt_kit.py, sculpt_monsters.py): the Goblin, the Gremlin,
the Kappa and the Weeping Kappa. Their looks follow the figures they replace (src/render/monsterModels.js)."""

import math

import numpy as np

import make_monster_anims as MA
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p
from sculpt_folk import crown, held
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3, worley  # noqa: F401
from sculpt_parts import SIDES, Frame


def blade(w, rows, bone, mat):
    """A lens-shaped blade: rows of 4 points (edge, face, back, face) from its root to its tip."""
    ids = [w.g.verts(r, bone, axis=tuple(unit(rows[-1][0] - rows[0][0]))) for r in rows]
    for a, b in zip(ids, ids[1:]):
        for j in range(4):
            w.g.quad(a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j], mat=mat)


def belt(w, part, z, r, mat, th=0.01, n=17, bone="hips", out=None, rows=(0.0,), reach=0.08):
    """A strap or rope lying on the body at height z. Returns its points."""
    ring = [w.surface(part, (math.sin(t) * r, -math.cos(t) * r, z), n=(math.sin(t), -math.cos(t), 0), out=th if out is None else out, reach=reach)[0] for t in np.linspace(0, 2 * math.pi, n)]
    for dz in rows:
        tube(w.g, [p + v3((0, 0, dz)) for p in ring], [th] * n, bone, mat=mat, n=5, cap1=False)
    return ring


def stitches(rgb, h, m, u, v, dark="#150d08", light="#a08a5c", freq=42):
    """A seam along u = 0 with cross stitches, where m."""
    s = m * (np.abs(u) < 0.0035)
    rgb = blend(rgb, hexc(dark), s * 0.85)
    x = m * (np.abs(np.abs(u) - np.abs(((v * freq) % 1.0) - 0.5) * 0.03) < 0.0024) * (np.abs(u) < 0.016)
    return blend(rgb, hexc(light), x * 0.85), h - 0.003 * s


# ============================================================================================
# The Goblin: bare feet, a pointed cap, a rusty knife, a night's takings on its belt
# ============================================================================================

GOB_BASE = {"spine": ("r", (16, 0, 0)), "chest": ("r", (10, 0, 0)), "neck": ("r", (-10, 0, 0)), "head": ("r", (-12, 0, 0)),
            "thigh_L": ("r", (-26, -6, 0)), "thigh_R": ("r", (-26, 6, 0)), "shin_L": ("r", (44, 0, 0)), "shin_R": ("r", (44, 0, 0)),
            "foot_L": ("r", (-18, 0, 0)), "foot_R": ("r", (-18, 0, 0)), "hips_loc": (0, 0.03, -0.1),
            "upperarm_L": ("a", (0.55, -0.2, -0.9)), "forearm_L": ("a", (0.1, -0.95, -0.1)), "hand_L": ("r", (10, 0, 0))}
GOB_HOLD = {"upperarm_R": ("a", (-0.5, -0.1, -0.95)), "forearm_R": ("a", (-0.15, -1, 0.15)), "hand_R": ("r", (0, 0, 0))}


def goblin(w):
    k = 1.08 / 1.8
    b = w.part("body", k=0.03, tau=0.018)
    A.trunk(b, k, "skin", gaunt=0.55, muscle=0.15, width=1.02, belly=0.9, hipmat="rag")
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.066 * k, 0.05 * k, 0.04 * k), "skin", muscle=0.45, knob=0.9)
        A.leg(b, w, s, k, (0.092 * k, 0.068 * k, 0.05 * k), "skin", muscle=0.5, knob=0.9)
        A.foot(b, w, s, k * 1.45, "skin", w=1.15, ln=1.05, claw=0.02, claw_col=("#4a4028", "#8a7a50"))
        A.hand(b, w, s, 1.08, "skin", claw=0.024, curl=(66, 82, 50) if s == "R" else (26, 40, 34), spread=5 if s == "R" else 16, finger=1.25, fat=1.05, claw_col=("#3a3020", "#7a6a48"), claw_r=0.008)
    A.neck(b, (0, 0.02, 1.43 * k), (0, -0.03, 1.6 * k), 0.046 * k, "skin", k=k, cords=1.0)
    fr = Frame((0, -0.045 * k, 1.675 * k), (0, -1, -0.04), 1.5 * k)
    hd = w.part("head", k=0.02, share=0.8, res=0.0035, tau=0.012)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.85, brow=1.6, nose=2.6, hook=1.6, chin=1.5, jaw_open=16, wide=1.1, socket=1.3, cheek=1.35, ears=None, tooth=("#7a6a30", "#cfc07a"), teeth="crooked",
                 eye=0.0105, mouth_w=1.45, nose_w=1.25, long=0.98, brow_tilt=1.2, tooth_len=1.1)
    for p, r in (((0.1, 0.018, -0.012), 0.0055), ((0.062, 0.048, -0.07), 0.006), ((0.07, -0.05, 0.0), 0.0045)):
        fr.ell(hd, p, (r, r, r), bone="head", mat="skin", k=0.003)
    for _, x in SIDES:                                                                       # ears like a bat's, one of them notched
        A.ear(w, fr, x, base=(-0.012, 0.07, 0.012), tip=(-0.075, 0.262 - 0.03 * (x < 0), 0.085 + 0.03 * (x < 0)), w=0.042, mat="skin", inner="ear")
    # the cap: greasy leather, sewn from two pieces, its point fallen back
    c = w.part("cap", k=0.018, share=0.25, res=0.005)
    fr.ell(c, (-0.014, 0, 0.068), (0.086, 0.102, 0.058), tilt=(1, 0, 0.1), bone="head", mat="cap")
    fr.chain(c, [(-0.02, 0, 0.09), (-0.045, -0.006, 0.155), (-0.09, -0.02, 0.2), (-0.15, -0.035, 0.205), (-0.195, -0.045, 0.165)], [0.075, 0.056, 0.037, 0.022, 0.011], "head", mat="cap", k=0.025)
    for i in range(18):
        t0, t1 = 2 * math.pi * i / 18, 2 * math.pi * (i + 1) / 18
        q = lambda t: (-0.014 + math.cos(t) * 0.104, math.sin(t) * 0.089, 0.052 + 0.012 * math.cos(t) + 0.004 * math.sin(5 * t))  # noqa: E731
        fr.cap(c, q(t0), q(t1), 0.0115, 0.0115, bone="head", mat="cap", k=0.008)
    c.displace = lambda Q: 0.005 * (fbm(Q, 30, 3, 5) - 0.5)
    b.displace = lambda Q: 0.0035 * (fbm(Q, 34, 3, 6) - 0.5) * (Q[:, 2] > 0.08)
    rng = np.random.default_rng(3)
    roots = []
    for p, o, a in crown(fr, None, 18, 5, lo=78, hi=282, z=(0.02, 0.045)):
        L = rng.uniform(0.05, 0.11)
        roots.append(([p - o * 0.004, p + o * 0.018 - v3((0, 0, 0.012)), p + o * 0.026 + v3((rng.normal(0, 0.01), 0.008, -L))], 0.0085))
    A.strands(w, roots, "head", "hair", n=3, res=4)
    # rags: a patched jerkin over one shoulder, a kilt of tatters
    r2 = np.random.default_rng(8)
    hg = A.hang(0.98 * k, 0.6 * k, 0.65)
    rg = r2.uniform(0, 0.09, 22)
    A.skirt(w.g, [(1.02 * k, 0.17 * k, 0.185 * k, 0.135 * k), (0.92 * k, 0.185 * k, 0.185 * k, 0.15 * k), (0.8 * k, 0.195 * k, 0.18 * k, 0.155 * k), (0.62 * k, 0.2 * k, 0.17 * k, 0.17 * k)], 22, hg, "rag", rag=lambda j: float(rg[j]), wave=lambda i, j: 1 + 0.05 * (j % 2) * (i > 0), th=0.006)
    pin = w.pin("body")
    rows = []
    rj = r2.uniform(0, 0.045, 20)
    for i, z in enumerate((1.45, 1.37, 1.26, 1.14, 1.0)):
        rr = []
        for j in range(20):
            t = 2 * math.pi * j / 20
            zz = z * k + (float(rj[j]) if i == 0 else 0)
            p, n = w.surface("body", (math.sin(t) * 0.12 * k, -math.cos(t) * 0.07 * k, zz), n=(math.sin(t), -math.cos(t), 0), out=0.0145 + 0.0025 * math.sin(j * 2.4 + i), reach=0.09)
            rr.append(p if i else p * v3((0.95, 1, 1)))
        rows.append(rr)
    S.sheet(w.g, rows, pin, "jerkin", closed=True, th=0.006, normal=lambda i, j: (math.sin(2 * math.pi * j / 20), -math.cos(2 * math.pi * j / 20), 0))
    ring = belt(w, "body", 1.0 * k, 0.15 * k, "rope", 0.0075, out=0.016)
    # its takings: a pouch, a ring of keys, a stolen silver spoon, a string of buttons
    pk = w.part("pouch", k=0.008, share=0.07, res=0.0045)
    p = ring[13] + v3((-0.008, -0.004, -0.028))
    pk.ell(p, (0.026, 0.018, 0.03), axis=(-1, -0.6, 0), bone="hips", mat="pouch")
    pk.cap(p + v3((-0.006, -0.016, 0.026)), p + v3((-0.006, 0.014, 0.026)), 0.009, bone="hips", mat="pouch", k=0.006)
    q = ring[2] + v3((0.004, -0.008, -0.008))
    tube(w.g, [q + v3((math.sin(a) * 0.014, -0.002, -0.014 + math.cos(a) * 0.014)) for a in np.linspace(0, 2 * math.pi, 9)], [0.0022] * 9, hg, mat="iron", n=4, cap1=False)
    for i in range(3):
        a = q + v3((0.008 * (i - 1), -0.004 - 0.002 * i, -0.026))
        e = a + v3((0.012 * (i - 1), -0.004, -0.042))
        tube(w.g, [a, e], [0.0028, 0.0024], hg, mat="iron", n=4)
        spike(w.g, e + v3((0, 0, 0.008)), e + v3((0.012, 0, 0.007)), 0.004, hg, None, mat="iron", sides=4)
    q = ring[4] + v3((0.006, -0.004, 0.01))
    tube(w.g, [q, q + v3((0.004, -0.004, -0.04)), q + v3((0.006, -0.006, -0.06)), q + v3((0.007, -0.007, -0.074)), q + v3((0.007, -0.007, -0.088))], [0.0028, 0.0026, 0.007, 0.0095, 0.004], hg, mat="silver", n=6, flat=0.5, ref=(1, 0, 0))
    for i in range(6):
        t = math.radians(-50 + 20 * i)
        q, n = w.surface("body", (math.sin(t) * 0.1 * k, -0.3 * k, (1.44 - 0.1 * math.cos(t)) * k), n=(math.sin(t) * 0.5, -1, 0), out=0.012)
        S.dome(w.g, q, n, (0, 0, 1), 0.0085, 0.0085, 0.004, "chest", glow=False, rim=6, colour=("#b89a4a", "#8a8c90", "#5a3a2a")[i % 3])
    # the knife: a rusted kitchen blade, its handle bound in twine
    gr, R = held(w, "R", GOB_BASE, GOB_HOLD, 1.08)
    ax = unit(v3((0.05, -0.55, 0.85)))
    Y = unit(np.cross(ax, (1, 0, 0)))
    XX = np.cross(ax, Y)
    tube(w.g, [R(gr + ax * t) for t in (-0.045, -0.035, 0.0, 0.035, 0.045)], [0.0085, 0.0105, 0.0088, 0.0098, 0.008], "hand_R", mat="rope", n=6, cap0=True)
    rows = []
    for t, a, c_, th in ((0.043, 0.008, 0.008, 0.0035), (0.052, 0.02, 0.01, 0.0035), (0.1, 0.021, 0.0098, 0.0032), (0.125, 0.014, 0.0098, 0.003), (0.138, 0.0185, 0.0095, 0.003), (0.18, 0.012, 0.0085, 0.0025), (0.21, 0.001, 0.0045, 0.001)):
        o = gr + ax * t
        rows.append([R(o + Y * a), R(o + XX * th), R(o - Y * c_), R(o - XX * th)])
    blade(w, rows, "hand_R", "iron")
    w.flow = {"rag": (0, 0, -1), "jerkin": (0, 0, -1), "cap": (0, 0, -1)}
    skin = S.skin("#7d8560", "#40472f", "#a9ad86", vein="#4a4a34", vein_amt=0.4, wrinkle=1.2, seed=2, scale=0.55, blush="#8f6a4a")
    w.mats = {"skin": skin, "lip": S.skin("#6a4a40", "#30201a", "#8f6a5a", seed=3), "gum": S.skin("#54221e", "#260c0a", "#7c3e38", seed=4), "ear": S.skin("#96705a", "#5a3a30", "#b8907a", seed=5, scale=0.5, vein="#6a2a2a", vein_amt=0.8),
              "cap": S.leather("#5f3f27", "#2a1a10", "#8a6340", seed=6, scale=0.6), "rag": S.cloth("#54432f", "#261d13", "#7d6748", seed=7, weave=420, fold=0.8, stain="#1f1710", stain_amt=0.5),
              "jerkin": S.leather("#4c3a28", "#22180f", "#735a3e", seed=8, scale=0.6), "pouch": S.leather("#75583a", "#37261a", "#9c7c54", seed=9, scale=0.5), "rope": S.wood("#8a7750", "#43381f", "#b7a272", seed=11, ring=110),
              "iron": S.metal("#75706a", "#2f2a27", "#a8a49c", rust="#8f4a22", rust_amt=0.95, seed=12), "silver": S.metal("#b4b4b0", "#6a6a6a", "#eeeeea", seed=13), "hair": S.hair("#3a3226", "#171209", "#5e5340", seed=14)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        j = (mat == "jerkin")
        rgb, h = stitches(rgb, h, j * (Q[:, 1] < 0), Q[:, 0] - 0.012, Q[:, 2])
        patch = j * (np.maximum(np.abs(Q[:, 0] + 0.045), np.abs(Q[:, 2] - 1.2 * k) * 0.9) < 0.03) * (Q[:, 1] < 0)
        rgb = blend(rgb, hexc("#6a5a30"), patch * 0.6)
        rgb = blend(rgb, hexc("#5a4a2a"), (part == "body") * sstep(0.16, 0.02, Q[:, 2]) * 0.5)              # muddy feet
        m = (mat == "cap")
        rgb, h = stitches(rgb, h, m, Q[:, 0] - 0.0, Q[:, 2] + Q[:, 1])
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.03, 0, 0.0), 0.17, 1.8), (w.T("hand_R"), 0.09, 1.1)]
    w.ao_far = 0.14


GOB_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": (0.583, 0.24, X.T.STAB[1]),
    # Chase: bounding after them, the knife stabbing overhand from the leap.
    "Chase": X.g(0.85, 0.36,
                 (0.2, _p(X._arms((-0.45, 0.35, 0.8), (-0.1, -0.3, 1), (0.5, 0.5, -0.7), (0.2, -0.2, -1)), spine=(20, 0, 0), head=(-20, 0, 0), jaw=(14, 0, 0), hips_loc=(0, 0.08, -0.2), **X.crouch(1.1))),
                 ("H", _p(X._arms((-0.15, -1, 0.0), (0.0, -0.85, -0.6), (0.5, -0.8, 0.2), (0.2, -1, 0.3)), spine=(26, 0, 6), chest=(10, 0, 12), head=(-22, 0, 0), jaw=(26, 0, 0), thigh_L=(-58, 0, 0), shin_L=(70, 0, 0), thigh_R=(6, 0, 0), shin_R=(50, 0, 0), hips_loc=(0, -0.24, 0.14))),
                 (0.55, _p(X._arms((0.0, -0.8, -0.65), (0.15, -0.5, -0.9), (0.5, -0.7, -0.4), (0.1, -1, -0.2)), spine=(30, 0, 8), head=(-18, 0, 0), hips_loc=(0, -0.2, -0.22), **X.crouch(1.1)))),
    # Route: out round the side of them: a sidelong scuttle, then a backhand slash at the legs.
    "Route": X.g(0.9, 0.42,
                 (0.18, _p(X._arms((0.35, -0.75, -0.3), (0.8, -0.4, 0.0), (0.7, 0.2, -0.6), (0.4, -0.5, -0.6)), spine=(18, 10, 16), chest=(6, 0, 28), head=(-10, 0, -34), hips_loc=(0.12, 0.02, -0.16), **X.crouch(0.9, 10))),
                 ("H", _p(X._arms((-0.7, -0.75, -0.35), (-0.55, -0.85, -0.45), (0.7, 0.3, -0.5), (0.5, -0.2, -0.7)), spine=(24, -8, -12), chest=(8, 0, -26), head=(-14, 0, 24), jaw=(18, 0, 0), hips_loc=(-0.12, -0.14, -0.2), **X.crouch(1.1, 14))),
                 (0.6, _p(X._arms((-0.95, -0.2, -0.3), (-0.9, -0.3, -0.2), (0.6, 0.1, -0.6), (0.4, -0.5, -0.6)), spine=(20, -8, -18), chest=(6, 0, -32), head=(-10, 0, 30), hips_loc=(-0.14, -0.1, -0.18), **X.crouch(1.0, 14)))),
    # Skulk: bent double, one hand on the ground, sneaking off with a look back.
    "Skulk": X.g(1.0, 0.4,
                 (0.22, _p(X._arms((-0.4, -0.5, -0.8), (0.3, -0.8, -0.3), (0.45, -0.6, -0.9), (0.2, -0.5, -0.9)), spine=(34, 0, 0), chest=(14, 0, 0), head=(-26, 0, 20), hips_loc=(0, 0.1, -0.24), **X.crouch(1.35))),
                 ("H", _p(X._arms((-0.4, -0.3, -0.9), (0.3, -0.8, -0.4), (0.5, -0.4, -1), (0.25, -0.3, -1)), spine=(38, 0, 12), chest=(14, 0, 18), head=(-22, 0, -44), hips_loc=(0, 0.2, -0.27), **X.crouch(1.45))),
                 (0.7, _p(X._arms((-0.4, -0.5, -0.8), (0.3, -0.8, -0.3), (0.45, -0.6, -0.9), (0.2, -0.5, -0.9)), spine=(34, 0, -6), chest=(12, 0, -8), head=(-22, 0, 30), hips_loc=(0, 0.16, -0.24), **X.crouch(1.35)))),
}, Walk=0.72, Run=0.46)


# ============================================================================================
# The Gremlin: a knee-high saboteur in a cut-down flying jacket
# ============================================================================================

GRE_BASE = {"spine": ("r", (22, 0, 0)), "chest": ("r", (10, 0, 0)), "neck": ("r", (-14, 0, 0)), "head": ("r", (-14, 0, 0)),
            "thigh_L": ("r", (-46, -16, 0)), "thigh_R": ("r", (-46, 16, 0)), "shin_L": ("r", (78, 8, 0)), "shin_R": ("r", (78, -8, 0)),
            "foot_L": ("r", (-32, 0, 0)), "foot_R": ("r", (-32, 0, 0)), "hips_loc": (0, 0.05, -0.24),
            "upperarm_L": ("a", (0.6, -0.35, -0.8)), "forearm_L": ("a", (0.25, -0.85, -0.55)), "hand_L": ("r", (10, 0, 0))}
GRE_HOLD = {"upperarm_R": ("a", (-0.65, -0.35, -0.55)), "forearm_R": ("a", (-0.25, -0.75, 0.65)), "hand_R": ("r", (0, 0, 0))}


def gremlin(w):
    k = 0.92 / 1.8
    b = w.part("body", k=0.026, tau=0.016)
    A.trunk(b, k, "skin", gaunt=0.45, muscle=0.1, width=0.95, belly=0.5, hipmat="skin")
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.056 * k, 0.045 * k, 0.038 * k), "skin", muscle=0.35, knob=1.0)
        A.leg(b, w, s, k, (0.08 * k, 0.058 * k, 0.044 * k), "skin", muscle=0.45, knob=1.0)
        A.foot(b, w, s, k * 1.65, "skin", w=1.2, ln=1.25, claw=0.028, claw_col=("#2a2418", "#6a5c3a"))
        A.hand(b, w, s, 1.15, "skin", claw=0.03, curl=(66, 82, 50) if s == "R" else (22, 34, 30), spread=5 if s == "R" else 20, finger=1.4, fat=0.86, claw_col=("#2a2418", "#6a5c3a"), claw_r=0.0075)
    A.neck(b, (0, 0.02, 1.43 * k), (0, -0.03, 1.6 * k), 0.045 * k, "skin", k=k)
    fr = Frame((0, -0.05 * k, 1.72 * k), (0, -1, -0.05), 1.95 * k)
    hd = w.part("head", k=0.02, share=0.95, res=0.0033, tau=0.012)
    A.human_head(hd, w, fr, "skin", gum="gum", lip="lip", gaunt=0.7, brow=1.35, nose=0, chin=0.85, jaw_open=20, wide=1.18, socket=1.55, cheek=1.3, ears=None, tooth=("#8a7c50", "#e6dcb8"), teeth="needles",
                 eye=0.0145, mouth_w=1.6, long=0.86, brow_tilt=0.9, tooth_len=0.72)
    fr.chain(hd, [(0.066, 0, 0.004), (0.098, 0, -0.012), (0.135, 0, -0.026), (0.168, 0, -0.045)], [0.013, 0.012, 0.0105, 0.0125], "head", mat="skin", k=0.01)      # the long, sharp nose
    for _, x in SIDES:
        fr.ell(hd, (0.16, x * 0.0065, -0.052), (0.0035, 0.006, 0.004), op="sub", bone=None, k=0.002)
        for i, (dz, r) in enumerate(((0.0, 0.0045), (0.012, 0.0038))):
            fr.cap(hd, (0.062, x * 0.05, -0.05 + dz), (0.045, x * 0.068, -0.03 + dz), r, r * 0.6, bone="head", mat="skin", k=0.005)
        A.ear(w, fr, x, base=(-0.015, 0.07, 0.035), tip=(-0.06, 0.255, 0.16), w=0.07, mat="skin", inner="ear")
        for t in (0.35, 0.62):                                                               # nicks and a rivet through the ear
            q = lerp(fr(-0.015, x * 0.07, 0.035), fr(-0.06, x * 0.255, 0.16), t)
            if x > 0:
                S.dome(w.g, q + fr.f * 0.006, fr.f, fr.u, 0.006, 0.006, 0.005, "head", glow=False, rim=5, colour="#b0a070")
    # goggles pushed up on the brow, their strap round the skull
    for _, x in SIDES:
        c0, n0 = fr(0.068, x * 0.034, 0.083), fr.dir(1, x * 0.15, 0.75)
        ring = S.ring_pts(c0, n0, 0.027 * fr.s, 0.027 * fr.s, 9)
        tube(w.g, [c0 - n0 * 0.012, c0 + n0 * 0.009, c0 + n0 * 0.012], [0.03 * fr.s, 0.031 * fr.s, 0.023 * fr.s], "head", mat="brass", n=9, cap1=False)
        S.dome(w.g, c0 + n0 * 0.008, n0, fr.u, 0.0245 * fr.s, 0.0245 * fr.s, 0.004, "head", glow=False, rim=9, mat="glass")
        del ring
    pts = [fr(-0.012 + math.cos(t) * 0.1, math.sin(t) * 0.093, 0.066 - 0.012 * math.cos(t)) for t in np.linspace(math.radians(38), math.radians(322), 13)]
    tube(w.g, pts, [0.013 * fr.s] * 13, "head", mat="strap", n=4, flat=0.4, cap1=False)
    rng = np.random.default_rng(3)
    roots = []
    for i in range(13):                                                                      # a crest of bristles
        a = -0.03 - 0.075 * i / 12
        p = fr(a + 0.045, rng.normal(0, 0.01), 0.128 - 0.05 * (i / 12) ** 2)
        roots.append(([p - fr.u * 0.006, p + (fr.u - fr.f * 0.5) * 0.02 + fr.x * rng.normal(0, 0.006), p + (fr.u * 0.6 - fr.f) * 0.045 + fr.x * rng.normal(0, 0.014)], 0.0075))
    A.strands(w, roots, "head", "hair", n=3, res=3)
    b.displace = lambda Q: 0.003 * (fbm(Q, 38, 3, 6) - 0.5) * (Q[:, 2] > 0.08)
    # the jacket: cracked brown leather hacked off short, a dirty fleece collar, one sleeve gone
    pin = w.pin("body")
    rows = []
    for i, z in enumerate((1.46, 1.38, 1.27, 1.16, 1.03)):
        rr = []
        for j in range(19):
            t = math.radians(16 + (360 - 32) * j / 18)
            p, _ = w.surface("body", (math.sin(t) * 0.12 * k, -math.cos(t) * 0.07 * k, z * k), n=(math.sin(t), -math.cos(t), 0), out=0.0145 + 0.003 * math.sin(j * 2.1 + i) + 0.004 * (i == 4), reach=0.09)
            rr.append(p)
        rows.append(rr)
    S.sheet(w.g, rows, pin, "jacket", th=0.008, normal=lambda i, j: (math.sin(math.radians(16 + 328 * j / 18)), -math.cos(math.radians(16 + 328 * j / 18)), 0))
    from sculpt_ghosts import sleeve
    sleeve(w, "L", ((0.0, 0.05), (0.5, 0.044), (1.0, 0.041), (1.4, 0.04), (1.62, 0.043)), "jacket", n=9, th=0.006)
    sleeve(w, "R", ((0.0, 0.05), (0.42, 0.047), (0.62, 0.049)), "jacket", n=9, th=0.006, frill=0.02)
    fl = w.part("fleece", k=0.014, share=0.18, res=0.005)
    ps = [(math.sin(t) * 0.075, -math.cos(t) * 0.055 + 0.004, 1.475 * k + 0.012 * math.cos(t + math.pi)) for t in np.linspace(math.radians(28), math.radians(332), 13)]
    fl.chain(ps, [0.017] * 13, "chest", mat="fleece")
    fl.displace = lambda Q: 0.009 * (fbm(Q, 60, 2, 9) - 0.5)
    ring = belt(w, "body", 1.0 * k, 0.15 * k, "strap", 0.008, out=0.012)
    # tools through the belt: pliers, a screwdriver, a coil of stolen wire
    hg = A.hang(0.98 * k, 0.5 * k, 0.5)
    q = ring[3] + v3((0.004, -0.008, 0.02))
    tube(w.g, [q, q + v3((0.002, -0.002, -0.02)), q + v3((0.003, -0.003, -0.024)), q + v3((0.005, -0.005, -0.07))], [0.008, 0.0095, 0.0035, 0.003], hg, mat="redpaint", n=6, cap0=True)
    q = ring[13] + v3((-0.006, -0.004, -0.012))
    for dz in (0.0, 0.006, 0.012):
        tube(w.g, [q + v3((math.sin(a) * 0.012, math.cos(a) * 0.024, -0.02 + dz * 0.4 + math.sin(a) * 0.006 + math.cos(a + dz * 90) * 0.022)) for a in np.linspace(0, 2 * math.pi, 9)], [0.0026] * 9, "hips", mat="brass", n=3, cap1=False)
    # the spanner, nearly as long as its arm
    gr, R = held(w, "R", GRE_BASE, GRE_HOLD, 1.15)
    ax = unit(v3((0.1, -0.35, 0.95)))
    Y = unit(np.cross(ax, (1, 0, 0)))
    XX = np.cross(ax, Y)
    pt = lambda a, y, x: R(gr + ax * a + Y * y + XX * x)  # noqa: E731

    def bar(rows_):
        blade(w, [[pt(a, y + hw, th), pt(a, y + hw, -th), pt(a, y - hw, -th), pt(a, y - hw, th)] for a, y, hw, th in rows_], "hand_R", "steel")
    bar(((-0.07, 0, 0.004, 0.003), (-0.068, 0, 0.009, 0.0045), (0.0, 0, 0.0078, 0.0045), (0.1, 0, 0.0088, 0.0045), (0.122, 0, 0.019, 0.0062), (0.135, 0, 0.022, 0.0062), (0.137, 0, 0.004, 0.004)))
    for sg in (1, -1):
        bar(((0.128, sg * 0.0145, 0.0085, 0.0062), (0.15, sg * 0.0185, 0.0075, 0.0062), (0.17, sg * 0.016, 0.0058, 0.0058), (0.176, sg * 0.013, 0.001, 0.002)))
        bar(((-0.062, sg * 0.007, 0.006, 0.0048), (-0.082, sg * 0.0115, 0.005, 0.0048), (-0.094, sg * 0.0085, 0.001, 0.002)))
    w.flow = {"jacket": (0, 0, -1)}
    skin = S.skin("#737c4c", "#3a4024", "#a0a672", vein="#454a2a", vein_amt=0.4, wrinkle=1.1, seed=2, scale=0.5, blush="#7a6a3a")
    w.mats = {"skin": skin, "lip": S.skin("#5a4a34", "#2a2016", "#7e6a50", seed=3), "gum": S.skin("#5a2028", "#280a0e", "#84404a", seed=4), "ear": S.skin("#9a6e58", "#5e3a2e", "#bc917a", seed=5, scale=0.5, vein="#702a2a", vein_amt=0.9),
              "jacket": S.leather("#5e3d25", "#2a190e", "#8f6640", seed=6, scale=0.55), "strap": S.leather("#33241a", "#170f0a", "#57402c", seed=7, scale=0.4), "fleece": S.fur("#b8a888", "#6d5f48", "#ded2b4", seed=8, clump=50, freq=110, depth=0.003),
              "brass": S.metal("#a5813c", "#4d3916", "#dcbc70", rust="#3f5a48", rust_amt=0.4, seed=9), "steel": S.metal("#8d9298", "#3e4247", "#c6cbd0", rust="#7a4a2a", rust_amt=0.4, seed=10), "redpaint": S.metal("#8c2a1c", "#3d0f0a", "#b84a34", rust="#5a4a3a", rust_amt=0.4, seed=11),
              "hair": S.hair("#2a2a18", "#10100a", "#4a4a30", seed=12), "glass": lambda c: (ramp(np.clip((c.N[:, 2] + 0.4) * 0.7 + (fbm(c.P, 40, 2, 2) - 0.5) * 0.5, 0, 1), hexc("#101c1c"), hexc("#2f5250"), hexc("#a9d4c4")), np.zeros(len(c.P), F))}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        j = (mat == "jacket")
        rgb, h = stitches(rgb, h, j * (Q[:, 1] > 0), Q[:, 0], Q[:, 2], light="#8a744c", freq=60)
        q = Q - v3((-0.045, 0.0, 1.31 * k))                                                       # half a faded roundel on the back
        r = np.hypot(q[:, 0] - 0.05, q[:, 2])
        back = j * (Q[:, 1] > 0)
        rgb = blend(rgb, hexc("#3a4a6a"), back * (r < 0.034) * 0.5)
        rgb = blend(rgb, hexc("#a89a80"), back * (r < 0.023) * 0.5)
        rgb = blend(rgb, hexc("#7a2a20"), back * (r < 0.011) * 0.6)
        oil = sstep(0.62, 0.72, fbm(Q, 26, 3, 40)) * (mat == "skin") * (part == "body")
        return blend(rgb, hexc("#17140f"), oil * 0.75), h
    w.paint = paint
    w.dens = [(fr(0.03, 0, 0.0), 0.17, 1.8), (w.T("hand_R"), 0.09, 1.1)]
    w.ao_far = 0.13


GRE_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH, "Attack_Close": (0.65, 0.26, X.T.SWING[1]),
    # Gnaw: it leaps up, hangs on with both hands and chews.
    "Gnaw": X.g(1.0, 0.36,
                (0.2, _p(X._arms((-0.4, 0.5, -0.8), (-0.1, -0.4, -0.9), (0.4, 0.5, -0.8), (0.1, -0.4, -0.9)), spine=(30, 0, 0), head=(-24, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.1, -0.3), **X.crouch(1.7, 14))),
                ("H", _p(X._arms((-0.3, -1, 0.2), (0.3, -0.9, 0.1), (0.3, -1, 0.2), (-0.3, -0.9, 0.1)), spine=(20, 0, 0), chest=(8, 0, 0), head=(4, 0, 0), jaw=(0, 0, 0), thigh_L=(-80, -14, 0), thigh_R=(-74, 14, 0), shin_L=(90, 0, 0), shin_R=(84, 0, 0), hips_loc=(0, -0.3, 0.22))),
                (0.5, _p(X._arms((-0.3, -1, 0.1), (0.3, -0.9, 0.0), (0.3, -1, 0.1), (-0.3, -0.9, 0.0)), spine=(22, 0, 0), chest=(8, 0, 6), head=(-14, 0, 16), jaw=(34, 0, 0), thigh_L=(-80, -14, 0), thigh_R=(-74, 14, 0), shin_L=(90, 0, 0), shin_R=(84, 0, 0), hips_loc=(0, -0.3, 0.2))),
                (0.62, _p(X._arms((-0.3, -1, 0.1), (0.3, -0.9, 0.0), (0.3, -1, 0.1), (-0.3, -0.9, 0.0)), spine=(24, 0, 0), chest=(8, 0, -6), head=(6, 0, -14), jaw=(0, 0, 0), thigh_L=(-76, -14, 0), thigh_R=(-70, 14, 0), shin_L=(88, 0, 0), shin_R=(82, 0, 0), hips_loc=(0, -0.28, 0.14)))),
    # Spare Parts: a quick snatch, and the prize clutched to the chest.
    "Spare_Parts": X.g(0.95, 0.34,
                       (0.18, _p({"upperarm_L": ("a", (0.7, 0.35, -0.4)), "forearm_L": ("a", (0.6, -0.4, 0.2))}, spine=(18, 0, 16), chest=(6, 0, 18), head=(-14, 0, -14), hips_loc=(0, 0.08, -0.24), **X.crouch(1.45, 14))),
                       ("H", _p({"upperarm_L": ("a", (0.1, -1, 0.15)), "forearm_L": ("a", (0.0, -1, 0.1)), "hand_L": ("r", (30, 0, 0))}, spine=(30, 0, -12), chest=(10, 0, -18), head=(-26, 0, 14), jaw=(20, 0, 0), thigh_L=(-70, -8, 0), shin_L=(60, 0, 0), thigh_R=(-6, 8, 0), shin_R=(40, 0, 0), foot_R=(-10, 0, 0), hips_loc=(0, -0.26, -0.2))),
                       (0.55, _p({"upperarm_L": ("a", (0.4, -0.45, -0.9)), "forearm_L": ("a", (-0.75, -0.65, 0.35)), "hand_L": ("r", (40, 0, 0))}, spine=(34, 0, 6), chest=(16, 0, 10), head=(4, 0, -26), jaw=(12, 0, 0), hips_loc=(0, 0.06, -0.28), **X.crouch(1.6, 14)))),
    # Out of Your Kit: it bursts up out of the bag, spanner first.
    "Out_of_Your_Kit": X.g(1.0, 0.4,
                           (0.2, _p(X._arms((-0.4, -0.6, -0.8), (0.4, -0.8, 0.0), (0.4, -0.6, -0.8), (-0.4, -0.8, 0.0)), spine=(46, 0, 0), chest=(20, 0, 0), head=(20, 0, 0), hips_loc=(0, 0.04, -0.36), **X.crouch(1.95, 12))),
                           ("H", _p(X._arms((-0.3, -0.2, 1), (-0.05, -0.1, 1), (0.8, -0.2, 0.5), (0.5, -0.3, 0.9)), spine=(-14, 0, 0), chest=(-10, 0, 0), head=(-10, 0, 0), jaw=(30, 0, 0), thigh_L=(-14, -18, 0), thigh_R=(-14, 18, 0), shin_L=(30, 0, 0), shin_R=(30, 0, 0), hips_loc=(0, -0.08, 0.42))),
                           (0.6, _p(X._arms((-0.1, -1, 0.0), (0.05, -0.8, -0.6), (0.7, -0.3, -0.3), (0.5, -0.8, 0.1)), spine=(32, 0, 10), chest=(10, 0, 14), head=(-22, 0, 0), jaw=(20, 0, 0), hips_loc=(0, -0.2, -0.24), **X.crouch(1.5, 14)))),
}, Walk=0.6, Run=0.4)


# ============================================================================================
# The Kappa: a river imp: a dish of water in its crown, a turtle's shell, webbed hands
# ============================================================================================

KAP_BASE = {"spine": ("r", (18, 0, 0)), "chest": ("r", (8, 0, 0)), "neck": ("r", (-12, 0, 0)), "head": ("r", (-12, 0, 0)),
            "thigh_L": ("r", (-34, -20, 0)), "thigh_R": ("r", (-34, 20, 0)), "shin_L": ("r", (56, 12, 0)), "shin_R": ("r", (56, -12, 0)),
            "foot_L": ("r", (-22, 6, 0)), "foot_R": ("r", (-22, -6, 0)), "hips_loc": (0, 0.05, -0.16),
            "upperarm_L": ("a", (0.75, -0.45, -0.55)), "forearm_L": ("a", (0.05, -1, 0.05)), "upperarm_R": ("a", (-0.75, -0.45, -0.55)), "forearm_R": ("a", (-0.05, -1, 0.05))}


def _web(w, s, tips, size, mat):
    """Skin between the fingers."""
    W = w.H(f"hand_{s}")
    dh, ac, pal = A.palm(w, s)
    xs = (0.025, 0.0085, -0.0085, -0.0245)
    kn = [W + (dh * (0.082 - abs(b - 0.005) * 0.35) + ac * b) * size for b in xs]
    for i in range(3):
        rows = []
        for t in (0.0, 0.4, 0.75):
            a, c = lerp(kn[i], tips[i][0], t), lerp(kn[i + 1], tips[i + 1][0], t)
            rows.append([a, (a + c) / 2 - dh * 0.012 * size * t, c])
        S.sheet(w.g, rows, f"hand_{s}", mat, th=0.002, edge=False)


def kappa_body(w, weeping=False):
    k = 1.15 / 1.8
    b = w.part("body", k=0.032, tau=0.018)
    A.trunk(b, k, "skin", gaunt=0.25 if weeping else 0.0, muscle=0.45, width=1.2, belly=0.7 if weeping else 1.15)
    b.ell((0, -0.075 * k, 1.13 * k), [a * k for a in (0.135, 0.115, 0.225)], bone=("spine", "chest"), mat="belly", k=0.03)      # the pale plastron
    for s, x in SIDES:
        A.arm(b, w, s, k, (0.082 * k, 0.062 * k, 0.05 * k), "skin", muscle=0.85, knob=0.5)
        A.leg(b, w, s, k, (0.12 * k, 0.085 * k, 0.062 * k), "skin", muscle=0.8, knob=0.5)
        A.foot(b, w, s, k * 1.3, "skin", w=1.5, ln=1.35, claw=0.022, claw_col=("#2a2818", "#7a7450"))
        tips = A.hand(b, w, s, 1.2, "skin", claw=0.022, curl=(12, 20, 18), spread=24, finger=1.12, fat=1.05, claw_col=("#2a2818", "#7a7450"), claw_r=0.0085)
        _web(w, s, tips, 1.2, "web")
    A.neck(b, (0, 0.02, 1.42 * k), (0, -0.04, 1.58 * k), 0.066 * k, "skin", k=k)
    fr = Frame((0, -0.05 * k, 1.66 * k), (0, -1, -0.05), 1.42 * k)
    hd = w.part("head", k=0.02, share=0.75, res=0.0036, tau=0.012)
    for c, r, bn in (((-0.01, 0, 0.03), (0.088, 0.1, 0.072), "head"), ((0.045, 0, 0.0), (0.075, 0.055, 0.055), "head"), ((0.03, 0, -0.055), (0.062, 0.062, 0.03), "jaw")):
        fr.ell(hd, c, r, bone=bn, mat="skin", k=0.025)
    a = math.radians(14 if not weeping else 26)
    fr.chain(hd, [(0.07, 0, -0.006), (0.115, 0, -0.018), (0.152, 0, -0.036), (0.166, 0, -0.056)], [0.034, 0.025, 0.0145, 0.005], "head", mat="beak", k=0.012, flat=(fr.u, 1.5))
    fr.chain(hd, [(0.06, 0, -0.05), (0.06 + 0.055 * math.cos(a), 0, -0.05 - 0.055 * math.sin(a)), (0.06 + 0.083 * math.cos(a), 0, -0.05 - 0.083 * math.sin(a) + 0.006)], [0.03, 0.019, 0.006], "jaw", mat="beak", k=0.01, flat=(fr.u, 1.7))
    fr.ell(hd, (0.1, 0, -0.045), (0.022, 0.045, 0.0075), op="sub", bone=None, k=0.004)
    for _, x in SIDES:
        fr.cap(hd, (0.082, x * 0.018, 0.032), (0.05, x * 0.068, 0.04 - 0.012 * weeping), 0.013, 0.012, bone="head", mat="skin", k=0.012)
        fr.ell(hd, (0.084, x * 0.04, 0.013), (0.019, 0.02, 0.0155), tilt=(1, x * 0.5, 0), op="sub", bone=None, k=0.008)
        S.dome(w.g, fr(0.074, x * 0.0385, 0.012), fr.dir(1, x * 0.5, 0), fr.u, 0.0115 * fr.s, 0.0145 * fr.s, 0.008 * fr.s, "head", rim=8)
        fr.ell(hd, (0.131, x * 0.009, -0.014), (0.0032, 0.007, 0.004), op="sub", bone=None, k=0.002)
        fr.chain(hd, [(0.06, x * 0.07, -0.02), (0.02, x * 0.09, -0.028), (-0.03, x * 0.09, -0.01)], [0.009, 0.012, 0.008], "head", mat="skin", k=0.012)
        for i in range(3):                                                                   # gill slits
            q = fr(-0.03 - 0.014 * i, x * 0.088, -0.035)
            hd.carve(q, q - fr.u * 0.026 - fr.f * 0.006, 0.0035, 0.002, k=0.004)
    # the dish: a rim of horn, the river's water in it
    fr.ell(hd, (-0.012, 0, 0.088), (0.074, 0.08, 0.027), bone="head", mat="dish", k=0.012)
    fr.ell(hd, (-0.012, 0, 0.121), (0.06, 0.066, 0.026), op="sub", bone=None, k=0.004)
    if not weeping:
        S.dome(w.g, fr(-0.012, 0, 0.1045), fr.u, fr.f, 0.064 * fr.s, 0.058 * fr.s, 0.004, "head", glow=False, rim=14, mat="water")
    else:                                                                                    # cracked, and nearly dry: it weeps down its face
        S.dome(w.g, fr(-0.012, 0, 0.0975), fr.u, fr.f, 0.04 * fr.s, 0.038 * fr.s, 0.002, "head", glow=False, rim=12, mat="water")
        for t0 in (0.5, 2.4, 4.4):
            q = [fr(-0.012 + math.cos(t0) * r, math.sin(t0) * r * 0.93, 0.118) for r in (0.04, 0.09)]
            hd.carve(q[0], q[1], 0.004, 0.005, k=0.003)
    rng = np.random.default_rng(3)
    roots = []
    for i in range(34):
        t = 2 * math.pi * i / 34 + rng.normal(0, 0.05)
        front = max(0.0, math.cos(t))
        p, o = fr(-0.012 + math.cos(t) * 0.082, math.sin(t) * 0.078, 0.088), fr.dir(math.cos(t), math.sin(t), 0)
        L = (0.05 if front > 0.35 else rng.uniform(0.1, 0.15)) * (1.7 if weeping and front < 0.35 else 1)
        dn = -fr.u
        roots.append(([p - o * 0.008, p + o * 0.02 + dn * 0.012, p + o * (0.032 if front < 0.35 else 0.024) + dn * L * 0.55, p + o * 0.026 + dn * L + fr.x * rng.normal(0, 0.01)], 0.0125))
    A.strands(w, roots, "head", "hair", n=3, res=4)
    b.displace = lambda Q: 0.0035 * (fbm(Q, 42, 2, 6) - 0.5) * (Q[:, 2] > 0.06)
    # the shell: scutes in rings, a flared rim, weed on it
    sh = w.part("shell", k=0.015, share=0.55, res=0.0062)
    C = v3((0, 0.075 * k, 1.2 * k))
    sh.ell(C + v3((0, 0.03 * k, 0)), [a_ * k for a_ in (0.225, 0.13, 0.3)], axis=(0, 1, 0.12), bone=("chest"), mat="shell")
    rim = [C + v3((math.sin(t) * 0.232 * k, -0.012 * k - 0.02 * k * math.cos(t), math.cos(t) * 0.305 * k)) for t in np.linspace(0, 2 * math.pi, 23)]
    for i in range(22):
        sh.cap(rim[i], rim[i + 1], 0.024 * k * (1.15 if i % 2 else 0.9), 0.024 * k * (0.9 if i % 2 else 1.15), bone="chest", mat="rim", k=0.012)
    sh.carve_ell(C - v3((0, 0.085 * k, 0)), [a_ * k for a_ in (0.195, 0.1, 0.27)], k=0.01)

    def scute(P):
        q = (P - C) / k
        u, v = q[:, 0], q[:, 2]
        row = np.round(v / 0.125)
        cx = np.where(np.abs(u) < 0.075, 0.0, np.sign(u) * 0.15)
        du, dv = np.abs(u - cx) / 0.075, np.abs(v - row * 0.125 - np.where(cx == 0, 0, 0.0)) / 0.0625
        return np.maximum(du, dv), cx, row
    sh.displace = lambda Q: (0.017 * (1 - scute(Q)[0]) - 0.012 * sstep(0.8, 1.0, scute(Q)[0])) * (Q[:, 1] > C[1] - 0.0) + 0.006 * (fbm(Q, 26, 3, 3) - 0.5)
    pin = w.pin("shell")
    for i in range(12 if not weeping else 20):                                                  # river weed trailing off it
        t = rng.uniform(0, 6.28)
        q, n = w.surface("shell", C + v3((math.sin(t) * 0.19 * k, 0.12 * k, math.cos(t) * 0.24 * k)))
        L = rng.uniform(0.08, 0.2)
        tube(w.g, list(curve([q - n * 0.004, q + n * 0.012 - v3((0, 0, L * 0.4)), q + n * 0.006 + v3((rng.normal(0, 0.02), 0.005, -L))], 4)), [0.008, 0.01, 0.0075, 0], pin, mat="weed", n=3, tip=True, flat=0.35, ref=tuple(n), dens=0.6)
    if weeping:                                                                                  # a rag of mourning straw at the hips
        rr = rng.uniform(0, 0.09, 20)
        A.skirt(w.g, [(1.0 * k, 0.17 * k, 0.17 * k, 0.13 * k), (0.86 * k, 0.2 * k, 0.19 * k, 0.16 * k), (0.66 * k, 0.215 * k, 0.19 * k, 0.18 * k)], 20, A.hang(0.98 * k, 0.6 * k, 0.6), "straw", rag=lambda j: float(rr[j]), wave=lambda i, j: 1 + 0.06 * (j % 2) * (i > 0), th=0.006)
    else:
        belt(w, "body", 0.985 * k, 0.17 * k, "straw", 0.011, out=0.006, rows=(0.0, 0.016))
    pal = (("#56744a", "#263a22", "#8da070"), ("#aab672", "#5f6e38", "#d6dba0")) if not weeping else (("#667f82", "#2b3b3f", "#9aadab"), ("#a9b8a8", "#5b6d66", "#d2dccb"))

    def slick(cols, seed, spots):
        base = S.skin(*cols, wrinkle=0.8, seed=seed, scale=0.6, mottle=1.0)

        def f(c):
            rgb, h = base(c)
            d1, d2, cid = worley(c.P, 34, seed + 9)
            sp = sstep(0.42, 0.3, d1) * (cid > 0.45)
            rgb = blend(rgb, hexc(spots), sp * 0.55)
            sheen = np.clip(c.N[:, 2], 0, 1) ** 3
            return blend(rgb, hexc("#d8e8d0"), sheen * sstep(0.5, 0.75, fbm(c.P, 45, 2, seed + 3)) * 0.35), h + 0.002 * sp
        return f

    def shell(c):
        e, cx, row = scute(c.P)
        g_ = fbm(c.P, 30, 3, 5)
        rings = 0.5 + 0.5 * np.sin(e * 26 + g_ * 5)
        rgb = ramp(np.clip(0.75 - e * 0.55 + (g_ - 0.5) * 0.9 + (rings - 0.5) * 0.3, 0, 1), hexc("#1c1a10"), hexc("#55522c"), hexc("#9c9456"))
        moss = sstep(0.5, 0.68, fbm(c.P, 13, 3, 8))
        return blend(rgb, hexc("#3f5c26"), moss * 0.65), 0.004 * g_ + 0.002 * rings
    beak = S.bone("#cfa23a", "#6d4d18", "#f0d480", seed=4, crack=0.6) if not weeping else S.bone("#a89a6a", "#55492a", "#d8cc9a", seed=4, crack=1.2)
    w.mats = {"skin": slick(pal[0], 2, "#1f3a18" if not weeping else "#1d3238"), "belly": S.skin(*pal[1], wrinkle=1.0, seed=3, scale=0.6), "web": S.skin(*pal[1], wrinkle=0.6, seed=5, scale=0.5, vein="#5a4a3a", vein_amt=0.6), "beak": beak,
              "dish": S.bone("#c4c8b4", "#6c705c", "#ecefdc", seed=6), "shell": shell, "rim": S.leather("#6a6436", "#2c2914", "#a39a5e", seed=7, scale=0.7), "hair": S.hair("#1a2016", "#080a06", "#38422e", seed=8),
              "weed": S.plain("#3a5a24", 0.5, 60, 9), "straw": S.wood("#8f7e4e", "#483d20", "#bfae78", seed=10, ring=130),
              "water": lambda c: (ramp(np.clip(0.5 + (fbm(c.P, 60, 2, 3) - 0.5) * 2.2, 0, 1), hexc("#1f5a70"), hexc("#5aa8c0"), hexc("#d4f4ff")), np.zeros(len(c.P), F), np.full(len(c.P), 0.45, F))}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        m = (mat == "belly")                                                                  # plates across the plastron
        z = (Q[:, 2] / k) * 13
        e = np.abs(z % 1 - 0.5)
        rgb = blend(rgb, hexc("#4c5a30" if not weeping else "#46544e"), m * sstep(0.44, 0.49, e) * 0.7)
        h = h + 0.003 * m * sstep(0.49, 0.4, e)
        if weeping:
            for _, x in SIDES:
                p0 = fr(0.08, x * 0.042, -0.004)
                q = Q - p0
                t = (part == "head") * sstep(0.011, 0.004, np.abs(q[:, 0] - x * 0.004 + 0.003 * np.sin(Q[:, 2] * 130))) * (q[:, 2] < 0) * (q[:, 2] > -0.09) * (Q[:, 1] < fr.O[1] - 0.02)
                rgb = blend(rgb, hexc("#b8dce8"), t * 0.75)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.03, 0, 0.02), 0.17, 1.8), (w.T("hand_L"), 0.1, 1.2), (w.T("hand_R"), 0.1, 1.2)]
    w.ao_far = 0.15


_WRESTLE = X.grab(1.05, low=0.1, twist=1.0)
_BACK = X.g(1.0, 0.45,                       # it bows (and minds its water), then backs away into the shallows, hands paddling
            (0.22, _p(X._arms((-0.3, -0.2, -1), (0.0, -0.4, -0.95), (0.3, -0.2, -1), (0.0, -0.4, -0.95)), spine=(26, 0, 0), chest=(14, 0, 0), head=(-4, 0, 0), hips_loc=(0, 0.1, -0.16), **X.crouch(1.0, 18))),
            ("H", _p(X._arms((-0.9, 0.2, -0.3), (-0.6, -0.5, -0.5), (0.9, 0.2, -0.3), (0.6, -0.5, -0.5)), spine=(12, 0, 10), chest=(4, 0, 10), head=(-14, 0, -16), hips_loc=(0, 0.24, -0.3), **X.crouch(1.7, 22))),
            (0.72, _p(X._arms((-0.7, -0.5, -0.5), (-0.2, -0.95, -0.3), (0.7, -0.5, -0.5), (0.2, -0.95, -0.3)), spine=(14, 0, -8), chest=(4, 0, -8), head=(-14, 0, 12), hips_loc=(0, 0.2, -0.28), **X.crouch(1.6, 22))))
_UNDER = X.g(1.25, 0.42,                     # a dive at the ankles, both hands closing, then hauling back and down
             (0.24, _p(X._arms((-0.7, 0.3, -0.3), (-0.4, -0.3, 0.6), (0.7, 0.3, -0.3), (0.4, -0.3, 0.6)), spine=(4, 0, 0), head=(-14, 0, 0), jaw=(16, 0, 0), hips_loc=(0, 0.1, -0.2), **X.crouch(1.3, 20))),
             ("H", _p(X._arms((-0.35, -0.95, -0.55), (0.25, -1, -0.45), (0.35, -0.95, -0.55), (-0.25, -1, -0.45)), spine=(38, 0, 0), chest=(16, 0, 0), head=(-34, 0, 0), jaw=(30, 0, 0), hips_loc=(0, -0.24, -0.34), **X.crouch(1.6, 18))),
             (0.7, _p(X._arms((-0.45, -0.7, -0.8), (0.35, -0.95, -0.1), (0.45, -0.7, -0.8), (-0.35, -0.95, -0.1)), spine=(22, 0, 14), chest=(8, 0, 12), head=(-20, 0, -10), jaw=(8, 0, 0), hips_loc=(0, 0.06, -0.4), **X.crouch(1.9, 22))),
             (0.95, _p(X._arms((-0.45, -0.6, -0.85), (0.35, -0.95, -0.2), (0.45, -0.6, -0.85), (-0.35, -0.95, -0.2)), spine=(20, 0, -10), chest=(8, 0, -10), head=(-16, 0, 8), hips_loc=(0, 0.16, -0.4), **X.crouch(1.9, 22))))
KAP_COMMON = {"Hit": X.HIT, "Death": X.DEATH, "Attack_Close": X.claw("R", 0.75), "Wrestle": _WRESTLE, "Back_to_the_River": _BACK}


def _small(name, plan_h, clips, fn, base, shots, hold=None, h=0.0046, walk=None, run=None, glow=(1.0, 0.85, 0.3), **kw):
    return lambda: S.build(name, "biped", plan_h, clips, fn,
                           lambda rig: MA.humanoid(rig, base, *shots, hold=hold, walk=walk or dict(thigh=24, bob=0.03), run=run or dict(thigh=34, bob=0.05), drop=("Attack_Ranged",)), tail=False, glow=glow, h=h, **kw)


MONSTERS = {
    "goblin": _small("goblin", 1.08, ["Chase", "Route", "Skulk"], goblin, GOB_BASE, GOB_SHOTS, hold=GOB_HOLD, h=0.0044),
    "gremlin": _small("gremlin", 0.92, ["Gnaw", "Spare Parts", "Out of Your Kit"], gremlin, GRE_BASE, GRE_SHOTS, hold=GRE_HOLD, h=0.004, walk=dict(thigh=26, bob=0.05), run=dict(thigh=38, bob=0.08)),
    "kappa": _small("kappa", 1.15, ["Wrestle", "Pull Under", "Back to the River"], kappa_body, KAP_BASE, X.pack(dict(KAP_COMMON, Pull_Under=_UNDER), Walk=0.8, Run=0.52), h=0.0048),
    "weeping-kappa": _small("weeping-kappa", 1.15, ["Wrestle", "Into the River", "Back to the River"], lambda w: kappa_body(w, True), dict(KAP_BASE, head=("r", (-2, 0, 0))), X.pack(dict(KAP_COMMON, Into_the_River=_UNDER), Walk=0.95, Run=0.55), h=0.0048, glow=(0.55, 0.9, 1.0)),
}
