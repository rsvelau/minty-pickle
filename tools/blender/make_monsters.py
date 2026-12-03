"""Midnight Shift: the rest of the monster roster (Blender 5.3), on monster_kit.py.

  hellhounds     one hound (the game copies, scales and tints it for the pack): charred volcanic rock,
                 glowing ember cracks over the ribs, spine and jaws, basalt plates, obsidian claws.
  skinwalker     gaunt and too tall, under patched coyote and deer pelts, an animal skull for a hood with
                 emerald eyes, bones and little skulls on leather straps, glowing green runes, a staff.
  wendigo        ~3 m, emaciated and hunched: frostbitten grey-blue skin over the ribs, lipless jaws full of
                 bloodied teeth, frost-crusted patchy hair, rags at the waist, long black needle claws.
  banshee        a floating spectral woman: chalk-white skin, weeping dark eyes, screaming mouth, wild
                 crimson hair past her waist, layered tattered mourning robes ending in sculpted tendrils.
  ushi-oni       a giant armoured crab, six legs and two great pincers, barnacled crimson-and-black spikes,
                 with the head and neck of a furious black ox: curved horns, glowing eyes, foaming jaws.
  redcap         a short, stocky, hunched goblin: grey-green leathery skin, stringy grey hair, hooked nose,
                 crooked yellow grin, a leather tunic, wool breeches, iron-shod boots, a blood-soaked cap,
                 a rusted pike and an iron sickle.
  poltergeist    a vortex of stone shards, smoke-stone ribbons and household debris (chair legs, frames,
                 silverware, book pages) round the hollow silhouette of a body.
  white-lady     a furious ghost in a tattered, dirt-stained white wedding dress and torn veil, corpse-pale
                 with dark veins, dark messy hair, blood on her hands, forearms, mouth and bodice.
  strigoi        a gaunt aristocratic vampire: waxy grey skin, pointed ears, fangs, a decayed velvet coat,
                 ruffled shirt, a tarnished medallion, long curved nails (the coffin: make_coffin.py).
  adze           a giant cocoon: veined pale-yellow and bruised-purple membrane, matted hair, burst holes
                 with giant flies half out of them.
  shadow-people  a flat, razor-edged silhouette of a person, matte black, lunging, clawed, ink-like wisps.

  blender --background --factory-startup --python make_monsters.py -- [--who hellhounds,wendigo,...]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_beast_anims as MB  # noqa: E402
import make_hound_anims as MH  # noqa: E402
import make_monster_anims as MA  # noqa: E402
import make_test_anims as T  # noqa: E402
import monster_kit as MK  # noqa: E402
import texture_kit as TK  # noqa: E402
from make_grunge import tube_ring  # noqa: E402

mix = TK.mix
TAU = 2 * math.pi
_p, _sym, _arms = MB._p, MB._sym, T._arms

# A shared atlas layout (px) for the humanoid monsters; limbs share their rectangle left and right.
HUMAN_LAYOUT = {
    "torso": (0, 0, 256, 256), "head": (256, 0, 512, 160), "jaw": (256, 160, 384, 224),
    "neck": (384, 160, 512, 224), "arm": (256, 224, 384, 480), "leg": (384, 224, 512, 480),
    "hand": (0, 256, 128, 320), "foot": (128, 256, 256, 320), "x1": (0, 320, 128, 448),
    "x2": (128, 320, 256, 448), "x3": (0, 448, 256, 504), "x4": (256, 480, 504, 512),
}
HUMAN_SKIN = {
    "torso": ["hips", "spine", "chest", "neck", "shoulder_L", "shoulder_R", "thigh_L", "thigh_R"],
    "chest": ["spine", "chest", "neck"], "neck": ["chest", "neck", "head"], "head": ["head"], "jaw": ["jaw"],
    "arm": ["chest", "shoulder_{s}", "upperarm_{s}", "forearm_{s}", "hand_{s}"],
    "hand": ["forearm_{s}", "hand_{s}"], "leg": ["hips", "thigh_{s}", "shin_{s}", "foot_{s}", "toe_{s}"],
    "foot": ["foot_{s}", "toe_{s}"], "hips": ["hips", "spine", "thigh_L", "thigh_R"],
    "held": ["hand_{s}"],
}
LENGTHS_BIPED = {"Idle": 3.0, "Walk": 1.1, "Run": 0.7, "Hit": 0.417, "Death": 1.25, "Attack_Close": 0.75}


def _both(fn):
    for s, sx in (("L", 1), ("R", -1)):
        fn(s, sx)


def scale_of(w):
    return w.H("hips").z / 0.95


def humanoid(w, sp):
    """A biped-plan body: torso up the spine, neck, a head lofted forward (and a jaw), arms down the
    bones, hands with claws, legs and feet. sp holds the shape in reference units (a 1.75 m human)."""
    k = scale_of(w)
    C = sp["C"]
    out = {}
    keys = [(y * k, z * k, W_ * k, f * k, b * k) for y, z, W_, f, b in sp["torso"]]
    out["torso"] = MK.torso(w, keys, sp.get("rings", 16), "torso", tag="torso", N=sp.get("N", 20),
                            bump=sp.get("bump"), cap0=sp.get("cap0", C["skin"]))
    ny, hy, hz = sp.get("neck_y", 0.0), sp.get("head_y", 0.0), sp.get("head_z", 1.62)
    n0, n1 = Vector((0, ny * k, 1.4 * k)), Vector((0, (hy + 0.02) * k, (hz - 0.04) * k))
    nr = sp.get("neck_r", 0.05)
    out["neck"] = MK.tube(w, [(n0, nr * k, nr * k), ((n0 + n1) / 2, nr * 0.95 * k, nr * 0.95 * k),
                              (n1, nr * 0.9 * k, nr * 0.9 * k)], "neck", "neck", n=12, ref=(0, -1, 0), res=4)
    fwd = Vector((0, -1, sp.get("head_tilt", 0.0)))
    O = Vector((0, (hy + sp.get("head_back", 0.1)) * k, hz * k))
    secs = [(d * k, hw * k, t * k, b * k) for d, hw, t, b in sp["head"]]
    out["head"] = MK.Head(w, O, fwd, secs, "head", res=sp.get("head_res", 12), cap0=C["skin"],
                          cap1=sp.get("nose_col", C["skin"]))
    if sp.get("jaw"):
        out["jaw"] = MK.jaw(w, out["head"], [(d * k, hw * k, t * k, b * k) for d, hw, t, b in sp["jaw"]], "jaw",
                            res=8, cap0=C["skin"], cap1=C["skin"])
    arm = sp["arm"]               # radii (across, along) at shoulder, mid upper, elbow, mid fore, wrist

    def limbs(s, sx):
        J, E, Wr = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        path = [(J - (E - J).normalized() * 0.04 * k, *arm[0]), ((J + E) / 2, *arm[1]), (E, *arm[2]),
                ((E + Wr) / 2, *arm[3]), (Wr, *arm[4])]
        out["arm"] = MK.tube(w, [(p, a * k, b * k) for p, a, b in path], "arm", f"arm_{s}", n=sp.get("arm_n", 10),
                             ref=(0, 0, 1), res=sp.get("arm_res", 10), bulge=sp.get("arm_bulge"))
        Tp = w.T(f"hand_{s}")
        dh = (Tp - Wr).normalized()
        hs = sp.get("hand", 1.0) * k
        across = Vector((0, -1, 0))
        across = (across - across.dot(dh) * dh).normalized()
        hr = [tube_ring(Wr + dh * d * hs, dh, across, wd * hs, th * hs, 8)
              for d, wd, th in ((-0.01, 0.03, 0.022), (0.03, 0.045, 0.024), (0.08, 0.048, 0.022), (0.12, 0.036, 0.016))]
        sh = MK.surf(w, "hand", hr)
        w.B.loft_tex(hr, f"hand_{s}", sh, cap1=C["skin"])
        out["hand"] = sh
        claw = sp.get("claws")
        if claw:
            thick = dh.cross(across).normalized()
            for kk in range(4):
                b0 = Wr + dh * 0.115 * hs + across * (-0.03 + 0.02 * kk) * hs
                MK.cone(w, b0, b0 + dh * claw[0] * k - thick * 0.02 * sx * k, claw[1] * k, C["claw"], f"hand_{s}")
        H_, Kn, A_, F_ = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}"), w.T(f"foot_{s}")
        leg = sp["leg"]           # radii at hip, mid thigh, knee, mid shin, ankle
        path = [(H_ + Vector((0, 0, 0.05 * k)), *leg[0]), ((H_ + Kn) / 2, *leg[1]), (Kn, *leg[2]),
                ((Kn + A_) / 2, *leg[3]), (A_, *leg[4])]
        out["leg"] = MK.tube(w, [(p, a * k, b * k) for p, a, b in path], "leg", f"leg_{s}", n=sp.get("leg_n", 10),
                             ref=(sx, 0, 0), res=sp.get("leg_res", 10), bulge=sp.get("leg_bulge"))
        fx = A_.x
        fl = sp.get("foot", (0.045, 0.06, 0.08))  # half-width, height, heel back
        secs = [(fl[2] * k, fl[0] * 0.85, fl[1]), (0.0, fl[0], fl[1] * 1.05), (-0.08 * k, fl[0] * 1.05, fl[1] * 0.75),
                (-0.15 * k, fl[0] * 0.95, fl[1] * 0.55), (-0.2 * k, fl[0] * 0.6, fl[1] * 0.4)]
        rings = [[Vector((fx + x * wd * k, A_.y + y, z * h * k)) for x, z in
                  ((1, 0), (1, 0.6), (0.6, 1), (0, 1.05), (-0.6, 1), (-1, 0.6), (-1, 0))] for y, wd, h in secs]
        sf = MK.surf(w, "foot", rings)
        w.B.loft_tex(rings, f"foot_{s}", sf, cap0=C.get("foot", C["skin"]), cap1=C.get("foot", C["skin"]))
        out["foot"] = sf
        if sp.get("toe_claws"):
            for kk in range(3):
                b0 = Vector((fx + (-0.025 + 0.025 * kk) * k, A_.y - 0.2 * k, 0.012 * k))
                MK.cone(w, b0, b0 + Vector((0, -0.05 * k, -0.01 * k)), 0.01 * k, C["claw"], f"foot_{s}")

    _both(limbs)
    out["k"] = k
    return out


def build_args(name):
    return dict(blend=None, glb=None)


# ============================================================================================
# Hellhounds
# ============================================================================================

HOUND_C = MK.palette(rock="#1b1817", rock2="#2a2421", rock3="#3a302b", ash="#4a403a", ember="#ff5a14",
                     ember2="#ffb040", glow_core="#ff3a0a", obsidian="#0b0a0d", basalt="#2e2a2a", gum="#3a0e08")
HOUND_LAYOUT = {
    "body": (0, 0, 256, 224), "head": (256, 0, 512, 144), "neck": (256, 144, 384, 272),
    "fleg": (384, 144, 448, 400), "hleg": (448, 144, 512, 400), "tail": (0, 224, 128, 352),
    "jaw": (128, 224, 256, 288), "paw": (128, 288, 256, 352), "plate": (0, 352, 256, 504),
    "x": (256, 400, 384, 504),
}


def cracks(cv, r, seed, n=40, width=(1.2, 2.6)):
    """Glowing ember cracks over charred rock: jagged branching polylines, a hot core inside a glow."""
    import numpy as np
    rng = np.random.default_rng(seed)
    x0, y0, x1, y1 = r
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        a = rng.uniform(0, math.pi * 2)
        pts = [(x, y)]
        for _k in range(int(rng.integers(3, 7))):
            a += rng.uniform(-0.9, 0.9)
            ln = rng.uniform(4, 11)
            x, y = x + math.cos(a) * ln, y + math.sin(a) * ln
            pts.append((x, y))
        wd = rng.uniform(*width)
        cv.polyline(pts, wd * 2.4, HOUND_C["glow_core"], 0.35, within=r)
        cv.polyline(pts, wd, HOUND_C["ember"], 0.95, within=r)
        cv.polyline(pts, wd * 0.4, HOUND_C["ember2"], 0.9, within=r)


def rock(cv, r, seed):
    cv.rect(r, HOUND_C["rock"])
    cv.noise(r, 0.35, cell=6, seed=seed)
    cv.noise(r, 0.2, cell=2, seed=seed + 1)
    cv.strokes(r, int((r[2] - r[0]) * (r[3] - r[1]) / 60), 6, 1.2, (HOUND_C["rock3"], HOUND_C["obsidian"]),
               jitter=80, alpha=0.5, seed=seed + 2)


def hellhound_body(w):
    B, cv, C = w.B, w.cv, HOUND_C
    k = w.H("hips").z / 0.75        # quadruped plan reference: hips at 0.75
    # -- body: a deep, muscular chest, tucked loins, basalt plates over the shoulders --------------
    keys = [(0.42 * k, 0.74 * k, 0.12 * k, 0.11 * k, 0.1 * k), (0.36 * k, 0.74 * k, 0.19 * k, 0.18 * k, 0.13 * k),
            (0.24 * k, 0.74 * k, 0.2 * k, 0.17 * k, 0.13 * k), (0.1 * k, 0.75 * k, 0.17 * k, 0.13 * k, 0.12 * k),
            (-0.04 * k, 0.76 * k, 0.2 * k, 0.2 * k, 0.13 * k), (-0.18 * k, 0.78 * k, 0.24 * k, 0.29 * k, 0.15 * k),
            (-0.3 * k, 0.8 * k, 0.25 * k, 0.31 * k, 0.17 * k), (-0.4 * k, 0.82 * k, 0.22 * k, 0.27 * k, 0.17 * k)]

    def bump(i, j):
        return 0.05 if (8 <= j <= 16 and (i + j) % 3 == 0) else 0.0
    s, rings, centres, rows = MK.torso(w, keys, 17, "body", tag="body", N=24, p=2.0, forward=True, bump=bump,
                                       cap0=C["rock"], cap1=C["rock"])
    rock(cv, s.rect, 1)
    cracks(cv, s.rect, 2, n=34)
    x0, y0, x1, y1 = s.rect
    for j in range(0, int(x1 - x0), 14):                    # ribs: bright cracks round the chest
        pass
    for v in (0.55, 0.62, 0.69, 0.76, 0.83):                # ribs, glowing between the rock
        y = y0 + (y1 - y0) * v
        cv.line(x0 + 10, y, x0 + (x1 - x0) * 0.32, y + 4, 2.2, C["ember"], 0.9, within=s.rect)
        cv.line(x1 - 10, y, x1 - (x1 - x0) * 0.32, y + 4, 2.2, C["ember"], 0.9, within=s.rect)
    xs = (x0 + x1) / 2                                      # the spine, a seam of embers
    cv.line(xs, y0, xs, y1, 3.0, C["ember"], 0.9, within=s.rect)
    cv.line(xs, y0, xs, y1, 1.2, C["ember2"], 0.9, within=s.rect)
    # basalt plates along the spine and over the shoulders
    for i in range(3, len(rings) - 1):
        top = rings[i][12]
        MK.tuft(w, top, (0.15 * (-1) ** i, 0.25, 1), 0.08 + 0.03 * (i > 10), 0.06, C["basalt"], "body", back=(0, 0.05, 0))
    for i in (11, 13, 15):
        for jj in (8, 9, 15, 16):
            p0 = rings[i][jj]
            MK.tuft(w, p0, p0 - centres[i], 0.06, 0.07, C["basalt"], "body", back=(0, 0.04, 0.02))
    # -- neck --------------------------------------------------------------------------------------
    nk = [((0, -0.36 * k, 0.82 * k), 0.17, 0.2, 0.16), ((0, -0.45 * k, 0.9 * k), 0.16, 0.17, 0.15),
          ((0, -0.52 * k, 0.98 * k), 0.13, 0.13, 0.12)]
    nc = [Vector(c) for c, *_ in nk]
    nr = [MK.prof_ring(c, a, W_ * k, df * k, db * k, 18, p=2.2) for c, a, (c0, W_, df, db) in zip(nc, MK.tangents(nc), nk)]
    sn = MK.surf(w, "neck", nr)
    B.loft_tex(nr, "neck", sn)
    rock(cv, sn.rect, 3)
    cracks(cv, sn.rect, 4, n=20)
    # -- head: a broad mastiff skull, short heavy muzzle, mouth a little open -----------------------
    h = MK.Head(w, (0, -0.52 * k, 1.02 * k), (0, -1, -0.15),
                [(-0.06 * k, 0.09 * k, 0.08 * k, 0.07 * k), (0.0, 0.12 * k, 0.11 * k, 0.09 * k),
                 (0.07 * k, 0.13 * k, 0.1 * k, 0.085 * k), (0.13 * k, 0.11 * k, 0.075 * k, 0.06 * k),
                 (0.18 * k, 0.085 * k, 0.06 * k, 0.045 * k), (0.25 * k, 0.075 * k, 0.05 * k, 0.04 * k),
                 (0.29 * k, 0.045 * k, 0.03 * k, 0.026 * k)], "head", res=12, cap0=C["rock"], cap1=C["obsidian"])
    rock(cv, h.s.rect, 5)
    cracks(cv, h.s.rect, 6, n=14)
    hx0, hy0, hx1, hy1 = h.s.rect
    for xa, xb in ((hx0, hx0 + (hx1 - hx0) * 0.08), (hx1 - (hx1 - hx0) * 0.08, hx1)):
        cv.rect((xa, hy0 + (hy1 - hy0) * 0.62, xb, hy1), C["ember"])       # the glowing mouth
    for sx in (1, -1):
        MK.eye(w, h.hp(0.13 * k, sx * 0.065 * k, 0.055 * k), h.fwd * 0.75 + h.side * sx * 0.5 + h.up * 0.35, h.up,
               0.018 * k, 0.03 * k)
        base = h.hp(0.0, sx * 0.09 * k, 0.085 * k)
        MK.cone(w, base, base + h.up * 0.07 * k - h.fwd * 0.12 * k + h.side * sx * 0.05 * k, 0.045 * k, C["basalt"],
                "head", sides=4, ref=h.fwd)
        for dd in (0.24, 0.2):
            f0 = h.hp(dd * k, sx * (0.035 if dd > 0.22 else 0.05) * k, -0.035 * k)
            MK.cone(w, f0, f0 - h.up * 0.04 * k, 0.009 * k, C["obsidian"], "head")
        for z, ln in ((0.11, 0.1), (0.07, 0.08)):                          # basalt horns of rock on the brow
            b0 = h.hp(0.05 * k, sx * 0.08 * k, z * k)
            MK.cone(w, b0, b0 + h.up * ln * k - h.fwd * 0.06 * k + h.side * sx * 0.03 * k, 0.025 * k, C["basalt"],
                    "head", sides=4, ref=h.fwd)
    sj = MK.jaw(w, h, [(0.04 * k, 0.1 * k, -0.065 * k, -0.125 * k), (0.12 * k, 0.085 * k, -0.055 * k, -0.11 * k),
                       (0.2 * k, 0.065 * k, -0.045 * k, -0.09 * k), (0.27 * k, 0.04 * k, -0.04 * k, -0.065 * k)],
                "jaw", res=7, cap0=C["rock"], cap1=C["rock"])
    rock(cv, sj.rect, 7)
    cracks(cv, sj.rect, 8, n=14)
    jx0, jy0, jx1, jy1 = sj.rect
    cv.rect((jx0, jy0, jx0 + (jx1 - jx0) * 0.34, jy1), C["ember"])
    for sx in (1, -1):
        f0 = h.hp(0.23 * k, sx * 0.03 * k, -0.04 * k)
        MK.cone(w, f0, f0 + h.up * 0.035 * k, 0.008 * k, C["obsidian"], "jaw")
    # -- legs, paws, claws ----------------------------------------------------------------------------
    for s, sx in (("L", 1), ("R", -1)):
        for fore in (True, False):
            if fore:
                a, b, c, d = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}"), w.T(f"hand_{s}")
                radii = [(0.12, 0.13), (0.11, 0.11), (0.08, 0.075), (0.066, 0.062), (0.052, 0.05), (0.048, 0.046),
                         (0.046, 0.048)]
                tag, rect = f"fleg_{s}", "fleg"
            else:
                a, b, c, d = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}"), w.T(f"foot_{s}")
                radii = [(0.15, 0.14), (0.14, 0.13), (0.09, 0.085), (0.07, 0.066), (0.052, 0.05), (0.048, 0.048),
                         (0.046, 0.048)]
                tag, rect = f"hleg_{s}", "hleg"
            pts = [a + Vector((0, 0, 0.07 * k)), a + (b - a) * 0.45, b + (a - b) * 0.08, b + (c - b) * 0.35,
                   b + (c - b) * 0.8, c, c + (d - c) * 0.4]
            MK.tube(w, [(p, ru * k, rw * k) for p, (ru, rw) in zip(pts, radii)], rect, tag, n=12, ref=(sx, 0, 0),
                    res=12, bulge=lambda i, j: 1.08 if (i in (2, 3) and j % 3 == 0) else 1.0)
            foot = Vector((d.x, d.y, 0))
            prs = []
            for dy, wd, hh in MK.resample([(0.03, 0.06, 0.075), (-0.03, 0.068, 0.065), (-0.09, 0.062, 0.045),
                                           (-0.125, 0.04, 0.026)], 5):
                cc = foot + Vector((0, dy * k, 0))
                prs.append([cc + Vector(q) * k for q in ((wd, 0, 0), (wd, 0, hh * 0.6), (wd * 0.6, 0, hh), (0, 0, hh * 1.05),
                                                         (-wd * 0.6, 0, hh), (-wd, 0, hh * 0.6), (-wd, 0, 0))])
            pt = f"paw_{s}{'f' if fore else 'h'}"
            B.loft_tex(prs, pt, MK.surf(w, "paw", prs), cap0=C["rock"], cap1=C["rock"])
            for kk in range(4):
                b0 = foot + Vector((-0.045 + 0.03 * kk, -0.12, 0.014)) * k
                MK.cone(w, b0, b0 + Vector((0, -0.05, -0.014)) * k, 0.012 * k, C["obsidian"], pt)
    for key, seed in (("fleg", 9), ("hleg", 10), ("paw", 11)):
        rock(cv, w.L[key], seed)
        cracks(cv, w.L[key], seed + 20, n=10)
    # -- tail: a whip of rock, embers along it --------------------------------------------------------
    tp = [w.H("tail_1") + Vector((0, -0.05 * k, 0)), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")]
    MK.tube(w, [(p, r * k, r * k) for p, r in zip(tp, (0.05, 0.05, 0.045, 0.035, 0.01))], "tail", "tail", n=10,
            ref=(0, 0, 1), res=9)
    rock(cv, w.L["tail"], 12)
    cracks(cv, w.L["tail"], 13, n=14)
    return w


HOUND_SKIN = {
    "body": ["hips", "spine", "chest", "neck", "upperarm_L", "upperarm_R", "thigh_L", "thigh_R", "tail_1"],
    "neck": ["chest", "neck", "head"], "head": ["head"], "jaw": ["jaw"],
    "fleg": ["chest", "upperarm_{s}", "forearm_{s}", "hand_{s}"], "hleg": ["hips", "thigh_{s}", "shin_{s}", "foot_{s}"],
    "paw_Lf": ["hand_L"], "paw_Rf": ["hand_R"], "paw_Lh": ["foot_L"], "paw_Rh": ["foot_R"],
    "tail": ["hips", "tail_1", "tail_2", "tail_3"],
}

_C = MH._CROUCH
HOUND_SHOTS = {
    "Hit": MH.HIT, "Attack_Close": MH.BITE, "Harrow": MH.BITE,
    # Pin: a pounce, forelegs driving down onto the prey, jaws clamping.
    "Pin": (0.9, [(0.0, None), (0.22, _p(neck=(20, 0, 0), jaw=(8, 0, 0), hips_loc=(0, 0.1, -0.1), **_C)),
                  ("H", _p(neck=(-6, 0, 0), head=(8, 0, 0), jaw=(40, 0, 0), upperarm_L=(-50, 0, 0),
                           upperarm_R=(-46, 0, 0), forearm_L=(30, 0, 0), forearm_R=(30, 0, 0), thigh_L=(20, 0, 0),
                           thigh_R=(20, 0, 0), hips_loc=(0, -0.32, 0.12))),
                  (0.55, _p(neck=(30, 0, 0), head=(20, 0, 0), jaw=(6, 0, 0), upperarm_L=(-20, 0, 0),
                            upperarm_R=(-20, 0, 0), hips_loc=(0, -0.3, -0.06))),
                  (0.9, None)]),
    # Demonic Fire: the embers flare; it rears its head and snarls, shoulders hunched.
    "Demonic_Fire": (0.9, [(0.0, None), ("H", _p(neck=(-24, 0, 0), head=(-12, 0, 0), jaw=(38, 0, 0), spine=(-6, 0, 0),
                                                  hips_loc=(0, 0.05, 0.02))),
                           (0.6, _p(neck=(-18, 0, 6), head=(-8, 0, 10), jaw=(30, 0, 0))), (0.9, None)]),
    "Death": (1.25, [(0.0, None), (0.25, _p(neck=(-20, 0, 0), head=(-14, 0, 0), jaw=(34, 0, 0), hips_loc=(0, 0.05, 0))),
                     (0.6, _p(neck=(20, 0, 20), head=(10, 0, 20), hips=(0, 30, 0), hips_loc=(0, 0, -0.25), **_C)),
                     (1.0, _p(neck=(10, 0, 30), head=(0, 0, 30), hips=(0, 82, 0), jaw=(20, 0, 0), upperarm_L=(0, 0, -20),
                              upperarm_R=(0, 0, 20), hips_loc=(0, 0, -0.5))),
                     (1.25, _p(neck=(10, 0, 30), head=(0, 0, 30), hips=(0, 88, 0), jaw=(18, 0, 0), upperarm_L=(0, 0, -20),
                               upperarm_R=(0, 0, 20), hips_loc=(0, 0, -0.52)))]),
}
HOUND_HITS = {"Attack_Close": 0.3, "Harrow": 0.3, "Pin": 0.36, "Demonic_Fire": 0.36}
HOUND_LENGTHS = {"Idle": 3.0, "Walk": 2.0, "Run": 1.167, "Hit": 0.417, "Attack_Close": 0.75, "Harrow": 0.75,
                 "Pin": 0.9, "Demonic_Fire": 0.9, "Death": 1.25}


def hellhounds():
    return MK.build("hellhounds", "quadruped", 1.05, ["Demonic Fire", "Harrow", "Pin"], HOUND_LAYOUT, hellhound_body,
                    HOUND_SKIN, lambda rig: MA.hound(rig, HOUND_SHOTS, HOUND_HITS, HOUND_LENGTHS),
                    glow=(1.0, 0.35, 0.05))


# ============================================================================================
# Wendigo
# ============================================================================================

WENDIGO_C = MK.palette(skin="#6c7884", skin2="#5a6672", skin_dk="#3a434d", frost="#dfe8ee", grime="#3f4038",
                       black="#141416", blood="#5a1210", blood2="#7a1c16", tooth="#c9bfa4", hair="#2c2a28",
                       rag="#5b5244", rag2="#3f382e", claw="#0d0d0f", gum="#3a1a1c")


def wendigo_body(w):
    C, cv = WENDIGO_C, w.cv
    sp = dict(C=C, torso=[(0.0, 0.9, 0.12, 0.08, 0.09), (0.0, 1.0, 0.105, 0.055, 0.08), (0.0, 1.1, 0.1, 0.05, 0.08),
                          (-0.01, 1.2, 0.135, 0.095, 0.085), (-0.01, 1.3, 0.155, 0.1, 0.09),
                          (-0.01, 1.38, 0.165, 0.09, 0.095), (0.0, 1.45, 0.13, 0.07, 0.085), (0.0, 1.5, 0.07, 0.05, 0.05)],
              rings=18, N=22, bump=lambda i, j: (0.09 if (i % 2 == 0 and 6 <= i <= 14 and j in (1, 2, 3, 4, 18, 19, 20, 21)) else
                                                 (0.06 if (j in (10, 11, 12) and 8 <= i <= 16) else 0.0)),
              neck_r=0.038, head_z=1.63, head_y=-0.01, head_back=0.11, head_tilt=-0.05,
              head=[(0.0, 0.055, 0.065, 0.05), (0.04, 0.08, 0.1, 0.075), (0.09, 0.088, 0.11, 0.085),
                    (0.14, 0.078, 0.092, 0.07), (0.18, 0.058, 0.06, 0.05), (0.205, 0.03, 0.03, 0.03)],
              jaw=[(0.06, 0.06, -0.045, -0.11), (0.13, 0.052, -0.042, -0.1), (0.19, 0.035, -0.04, -0.08),
                   (0.205, 0.02, -0.04, -0.065)],
              arm=[(0.04, 0.035), (0.032, 0.03), (0.03, 0.028), (0.026, 0.025), (0.024, 0.022)], arm_n=10, arm_res=10,
              arm_bulge=lambda i, j: 1.25 if i in (4, 5) else 1.0,      # knobbly elbows
              hand=1.7, claws=(0.16, 0.009),
              leg=[(0.06, 0.055), (0.045, 0.042), (0.042, 0.04), (0.034, 0.032), (0.03, 0.028)],
              leg_bulge=lambda i, j: 1.3 if i in (4, 5) else 1.0, foot=(0.035, 0.05, 0.07), toe_claws=True)
    P = humanoid(w, sp)
    k = P["k"]
    s = P["torso"][0]
    # skin: frostbitten grey-blue, grime, the ribs in shadow, frost on the shoulders
    for key, seed in (("torso", 1), ("neck", 2), ("arm", 3), ("leg", 4), ("head", 5), ("jaw", 6), ("hand", 7),
                      ("foot", 8)):
        r = w.L[key]
        cv.rect(r, C["skin"])
        cv.noise(r, 0.12, cell=5, seed=seed)
        cv.noise(r, 0.08, cell=2, seed=seed + 10)
        cv.strokes(r, int((r[2] - r[0]) * (r[3] - r[1]) / 80), 5, 1.2, (C["skin_dk"], C["grime"]), jitter=90,
                   alpha=0.35, seed=seed + 20)
    x0, y0, x1, y1 = s.rect
    for v in (0.35, 0.42, 0.49, 0.56, 0.63):            # the ribcage: dark gaps between the ribs
        y = y0 + (y1 - y0) * v
        for xa, xb in ((x0 + 6, x0 + (x1 - x0) * 0.3), (x1 - 6, x1 - (x1 - x0) * 0.3)):
            cv.line(xa, y, xb, y - 5, 3.0, C["skin_dk"], 0.8, within=s.rect)
    cv.ellipse(x0 + 2, y0 + (y1 - y0) * 0.75, 22, 20, C["skin_dk"], 0.5, soft=1, within=s.rect)   # hollow belly
    cv.ellipse(x1 - 2, y0 + (y1 - y0) * 0.75, 22, 20, C["skin_dk"], 0.5, soft=1, within=s.rect)
    cv.strokes((x0, y0, x1, y0 + (y1 - y0) * 0.15), 200, 4, 1.4, (C["frost"],), alpha=0.6, seed=30)
    ar = w.L["arm"]
    cv.rect((ar[0], ar[3] - (ar[3] - ar[1]) * 0.15, ar[2], ar[3]), C["black"], 0.8)    # blackened, frostbitten
    hr = w.L["hand"]
    cv.rect(hr, C["skin_dk"])
    cv.rect((hr[0], hr[1] + (hr[3] - hr[1]) * 0.5, hr[2], hr[3]), C["black"])
    fr = w.L["foot"]
    cv.rect((fr[0], fr[1] + (fr[3] - fr[1]) * 0.5, fr[2], fr[3]), C["black"], 0.8)
    # the face: sunken sockets, no lips, blood down the jaw
    h = P["head"]
    hx0, hy0, hx1, hy1 = h.s.rect
    for u in (0.4, 0.6):
        xb, _ = h.s.px(u, 0)
        cv.ellipse(xb, hy0 + (hy1 - hy0) * 0.72, 11, 9, C["black"], 0.9, soft=0.5, within=h.s.rect)
    cv.rect((hx0, hy0 + (hy1 - hy0) * 0.75, hx0 + (hx1 - hx0) * 0.07, hy1), C["gum"])
    cv.rect((hx1 - (hx1 - hx0) * 0.07, hy0 + (hy1 - hy0) * 0.75, hx1, hy1), C["gum"])
    jr = w.L["jaw"]
    cv.rect((jr[0], jr[1], jr[0] + (jr[2] - jr[0]) * 0.34, jr[3]), C["gum"])
    cv.strokes((jr[0] + (jr[2] - jr[0]) * 0.34, jr[1], jr[2], jr[3]), 60, 9, 1.6, (C["blood"], C["blood2"]), alpha=0.8,
               seed=31)
    for sx in (1, -1):
        MK.eye(w, h.hp(0.16 * k, sx * 0.035 * k, 0.025 * k), h.fwd + h.side * sx * 0.3, h.up, 0.009 * k, 0.014 * k,
               0.003 * k, rim=C["black"])
        for kk in range(5):                             # rows of long teeth, upper and lower
            d = (0.12 + 0.017 * kk) * k
            x = sx * (0.05 - 0.008 * kk) * k
            f0 = h.hp(d, x, -0.04 * k)
            MK.cone(w, f0, f0 - h.up * 0.035 * k, 0.006 * k, C["tooth"], "head")
            f1 = h.hp(d - 0.005 * k, x * 0.95, -0.046 * k)
            MK.cone(w, f1, f1 + h.up * 0.03 * k, 0.006 * k, C["tooth"], "jaw")
    # frost-crusted, patchy hair: a few long greasy strands and frost on the scalp
    for kk in range(9):
        a = math.radians(100 + kk * 20)
        base = h.hp(0.03 * k, math.sin(a) * 0.075 * k, (0.07 + 0.02 * math.cos(a)) * k)
        ln = (0.18 + 0.08 * (kk % 3)) * k
        path = [(base, 0.012 * k, 0.006 * k), (base + Vector((math.sin(a) * 0.04 * k, 0.03 * k, -ln * 0.5)), 0.01 * k, 0.005 * k),
                (base + Vector((math.sin(a) * 0.05 * k, 0.05 * k, -ln)), 0.003 * k, 0.002 * k)]
        MK.tube(w, path, "x1", "head", n=4, ref=(0, 1, 0), res=4)
    cv.rect(w.L["x1"], C["hair"])
    cv.strokes(w.L["x1"], 160, 10, 1.2, (C["frost"], C["grime"]), angle=90, jitter=6, alpha=0.6, seed=32)
    # rags round the waist, ragged and filthy
    import numpy as np
    rng = np.random.default_rng(5)
    rag = [float(rng.uniform(0.02, 0.14)) * k for _ in range(20)]
    sk, _ = MK.skirt(w, [(1.0 * k, 0.118 * k, 0.088 * k), (0.92 * k, 0.13 * k, 0.1 * k), (0.84 * k, 0.14 * k, 0.11 * k)],
                     "x2", "hips", N=20, rag=lambda j: rag[j], wave=lambda i, j: 1.0 + 0.06 * ((i + j) % 2))
    cv.rect(w.L["x2"], C["rag"])
    cv.strokes(w.L["x2"], 300, 9, 1.4, (C["rag2"], C["grime"]), angle=90, jitter=10, alpha=0.6, seed=33)
    cv.noise(w.L["x2"], 0.15, cell=4, seed=34)
    return w


# Arms out of the A-pose: down and a little forward (added, so the gait's swing still plays on top).
ARMS_DOWN = {"upperarm_L": ("r", (-12, 36, 0)), "upperarm_R": ("r", (-12, -36, 0)),
             "forearm_L": ("r", (-20, 0, 0)), "forearm_R": ("r", (-20, 0, 0))}
_WEN_HUNCH = dict(ARMS_DOWN, spine=("r", (26, 0, 0)), chest=("r", (22, 0, 0)), neck=("r", (-26, 0, 0)),
                  head=("r", (-20, 0, 0)), thigh_L=("r", (-14, 0, 0)), thigh_R=("r", (-14, 0, 0)),
                  shin_L=("r", (24, 0, 0)), shin_R=("r", (24, 0, 0)), foot_L=("r", (-10, 0, 0)),
                  foot_R=("r", (-10, 0, 0)), hips_loc=(0, 0.04, -0.07))
WENDIGO_SHOTS = {
    "Hit": MB.HIT, "Attack_Close": MB.SWIPE, "Death": MB.DEATH,
    "Inhuman_Speed": MB.PURSUIT,
    # Feed: beckons with a long finger (the lure), then lunges and bites.
    "Feed": (1.25, [(0.0, None),
                    (0.25, _p({"upperarm_R": ("a", (-0.3, -1, 0.2)), "forearm_R": ("a", (-0.1, -1, 0.35))},
                              head=(0, 0, 14), jaw=(6, 0, 0))),
                    (0.38, _p({"upperarm_R": ("a", (-0.3, -1, 0.2)), "forearm_R": ("a", (-0.1, -0.4, 1))},
                              head=(-6, 0, 18), jaw=(4, 0, 0))),
                    ("H", _p(_sym("upperarm", 0.35, -1, 0.05), _sym("forearm", 0.15, -1, 0.1), spine=(16, 0, 0),
                             chest=(12, 0, 0), neck=(-14, 0, 0), jaw=(40, 0, 0), thigh_L=(-30, 0, 0), shin_L=(20, 0, 0),
                             hips_loc=(0, -0.28, 0.0))),
                    (0.85, _p(_sym("upperarm", 0.3, -0.9, -0.3), spine=(14, 0, 0), neck=(-6, 0, 0), jaw=(10, 0, 0),
                              hips_loc=(0, -0.2, -0.04))),
                    (1.25, None)]),
    # Regeneration: curls in on itself, shudders, the back arching as the flesh knits.
    "Regeneration": (1.25, [(0.0, None),
                            (0.3, _p(_sym("upperarm", 0.1, -0.9, -0.2), _sym("forearm", -0.6, -0.5, 0.4), spine=(18, 0, 0),
                                     chest=(12, 0, 0), head=(16, 0, 0), hips_loc=(0, 0.04, -0.12), **MB._CROUCH)),
                            ("H", _p(_sym("upperarm", 0.6, 0.2, -0.6), spine=(-14, 0, 0), chest=(-16, 0, 0),
                                     neck=(-20, 0, 0), head=(-24, 0, 0), jaw=(34, 0, 0), hips_loc=(0, 0.02, 0.02))),
                            (0.8, _p(_sym("upperarm", 0.1, -0.9, -0.2), _sym("forearm", -0.6, -0.5, 0.4), spine=(16, 0, 0),
                                     chest=(10, 0, 0), head=(14, 0, 0), hips_loc=(0, 0.04, -0.1), **MB._CROUCH)),
                            (1.25, None)]),
}
WENDIGO_HITS = {"Attack_Close": 0.3, "Inhuman_Speed": 0.36, "Feed": 0.5, "Regeneration": 0.5}
WENDIGO_LENGTHS = {"Idle": 3.0, "Walk": 1.3, "Run": 0.75, "Hit": 0.417, "Death": 1.25, "Attack_Close": 0.75,
                   "Inhuman_Speed": 0.9, "Feed": 1.25, "Regeneration": 1.25}


def wendigo():
    return MK.build("wendigo", "biped", 3.0, ["Regeneration", "Inhuman Speed", "Feed"], HUMAN_LAYOUT, wendigo_body,
                    HUMAN_SKIN, lambda rig: MA.beast(rig, WENDIGO_SHOTS, WENDIGO_HITS, WENDIGO_LENGTHS, base_extra=_WEN_HUNCH),
                    tail=False, glow=(0.75, 0.9, 1.0), glow_strength=2.5)


# ============================================================================================
# Humanoid helpers
# ============================================================================================

def skin_paint(w, keys, base, dark, seed=0, strokes=True, noise=0.1):
    cv = w.cv
    for n, key in enumerate(keys):
        r = w.L[key]
        cv.rect(r, base)
        cv.noise(r, noise, cell=5, seed=seed + n)
        cv.noise(r, noise * 0.6, cell=2, seed=seed + n + 50)
        if strokes:
            cv.strokes(r, int((r[2] - r[0]) * (r[3] - r[1]) / 90), 5, 1.2, (dark,), jitter=90, alpha=0.3, seed=seed + n + 99)


def full_pose(base, hold):
    p = MA.merge(T.base_pose("biped"), base)
    p.update(hold or {})
    return p


def arc_loft(w, rows, yc, lo, hi, M, rect, tag, rag=None, cap=None):
    """A solid draped layer (pelt, coat, cape): rows (z, half-width, front, back, thickness) as arcs from
    lo to hi degrees round the body (0 = front)."""
    import investigator_kit as K
    rings = []
    for i, (z, a, f, b, th) in enumerate(rows):
        r = K.hair_arc(z, a, f, b, 0, th, yc, M, lo=lo, hi=hi)
        if rag and i == len(rows) - 1:
            for kk in range(M):
                r[kk].z -= rag(kk)
                r[2 * M - 1 - kk].z -= rag(kk)
        rings.append(r)
    s = TK.Surface(w.L[rect], [j / (2 * M) for j in range(2 * M)], TK.ring_vs(rings, True))
    w.B.loft_tex(rings, tag, s, cap0=cap, cap1=cap)
    return s


def z_weights(bands):
    """Fixed weights by height: bands [(z, {bone: w})] from the top down, blended between."""
    def fn(co, s):
        z = co.z
        for (za, wa), (zb, wb) in zip(bands, bands[1:]):
            if z >= zb:
                t = 0.0 if za == zb else max(0.0, min(1.0, (za - z) / (za - zb)))
                out = {}
                for b, x in wa.items():
                    out[b.replace("{s}", s)] = out.get(b.replace("{s}", s), 0) + x * (1 - t)
                for b, x in wb.items():
                    out[b.replace("{s}", s)] = out.get(b.replace("{s}", s), 0) + x * t
                return out
        return {b.replace("{s}", s): x for b, x in bands[-1][1].items()}
    return fn


# ============================================================================================
# Skinwalker
# ============================================================================================

SKIN_C = MK.palette(skin="#b8ab98", skin_dk="#8a7a68", scar="#7c5a4e", rune="#3cff7c", coyote="#8a6a48",
                    coyote2="#6b4f34", coyote3="#b89a6c", deer="#7a5a3c", deer2="#d2bc96", skull="#d9d0ba",
                    skull_dk="#9a8f78", leather="#3e2c20", bone="#d0c4a6", sinew="#6a3a2a", wood="#4a3624",
                    wood2="#2c2016", claw="#2a2420", foot="#6a5a4a")
SKIN_BASE = {"spine": ("r", (8, 0, 0)), "chest": ("r", (6, 0, 0)), "neck": ("r", (-6, 0, 0)), "head": ("r", (-6, 0, 0)),
             "upperarm_L": ("r", (-12, 36, 0)), "forearm_L": ("r", (-24, 0, 0)), "hand_L": ("r", (-10, 0, 0))}
SKIN_HOLD = {"upperarm_R": ("a", (-0.32, -0.12, -1)), "forearm_R": ("a", (-0.12, -1, 0.04)),
             "hand_R": ("r", (0, 0, 0))}


def skinwalker_body(w):
    C, cv = SKIN_C, w.cv
    sp = dict(C=C, torso=[(0.0, 0.9, 0.12, 0.08, 0.09), (0.0, 1.0, 0.11, 0.065, 0.08), (0.0, 1.12, 0.11, 0.065, 0.08),
                          (-0.01, 1.24, 0.14, 0.09, 0.085), (-0.01, 1.34, 0.16, 0.095, 0.09), (0.0, 1.42, 0.165, 0.085, 0.09),
                          (0.0, 1.47, 0.12, 0.065, 0.075), (0.0, 1.51, 0.06, 0.045, 0.045)],
              rings=16, N=20, neck_r=0.04, head_z=1.63, head_back=0.09,
              head=[(0.0, 0.05, 0.06, 0.05), (0.05, 0.07, 0.085, 0.07), (0.11, 0.065, 0.075, 0.07), (0.16, 0.035, 0.04, 0.045)],
              arm=[(0.042, 0.036), (0.034, 0.03), (0.031, 0.028), (0.028, 0.026), (0.025, 0.023)], arm_n=10, arm_res=10,
              arm_bulge=lambda i, j: 1.2 if i in (4, 5) else 1.0, hand=1.3, claws=(0.07, 0.008),
              leg=[(0.06, 0.056), (0.048, 0.045), (0.042, 0.04), (0.036, 0.034), (0.03, 0.028)],
              leg_bulge=lambda i, j: 1.2 if i in (4, 5) else 1.0, foot=(0.04, 0.05, 0.07), toe_claws=True)
    P = humanoid(w, sp)
    k = P["k"]
    skin_paint(w, ("torso", "neck", "arm", "leg", "head", "hand", "foot"), C["skin"], C["skin_dk"], seed=1)
    import numpy as np
    rng = np.random.default_rng(3)
    for key in ("torso", "arm", "leg"):                     # scars and glowing runes etched in the skin
        r = w.L[key]
        for _ in range(14):
            x, y = rng.uniform(r[0], r[2]), rng.uniform(r[1], r[3])
            cv.line(x, y, x + rng.uniform(-14, 14), y + rng.uniform(-8, 8), 1.6, C["scar"], 0.7, within=r)
        for _ in range(10):
            x, y = rng.uniform(r[0] + 6, r[2] - 6), rng.uniform(r[1] + 6, r[3] - 6)
            pts = [(x, y), (x + 4, y - 5), (x + 8, y), (x + 4, y + 6), (x + 2, y + 1)]
            cv.polyline(pts, 1.8, C["rune"], 0.95, within=r)
    cv.rect(w.L["hand"], C["skin_dk"])
    # the skull hood: a weathered coyote skull over the head, eye sockets glowing emerald
    O = Vector((0, 0.03 * k, 1.64 * k))
    skull = MK.Head(w, O, (0, -1, -0.1), [(d * k, hw * k, t * k, b * k) for d, hw, t, b in
                                          ((-0.04, 0.075, 0.075, 0.065), (0.03, 0.1, 0.105, 0.085), (0.1, 0.098, 0.1, 0.075),
                                           (0.16, 0.07, 0.065, 0.05), (0.23, 0.05, 0.045, 0.04), (0.29, 0.036, 0.032, 0.03))],
                    "x1", tag="head", res=10, cap0=C["skull"], cap1=C["skull_dk"])
    r = w.L["x1"]
    cv.rect(r, C["skull"])
    cv.noise(r, 0.12, cell=3, seed=4)
    cv.strokes(r, 160, 7, 1.2, (C["skull_dk"],), jitter=60, alpha=0.6, seed=5)
    for u in (0.4, 0.6):
        xb, _ = skull.s.px(u, 0.42)
        cv.ellipse(xb, r[1] + (r[3] - r[1]) * 0.42, 9, 7, (0.05, 0.05, 0.05), 0.95, within=r)
    for sx in (1, -1):
        MK.eye(w, skull.hp(0.11 * k, sx * 0.045 * k, 0.04 * k), skull.fwd + skull.side * sx * 0.35, skull.up,
               0.014 * k, 0.02 * k, 0.004 * k, rim=(0.05, 0.05, 0.05))
        for kk in range(4):                                  # jagged teeth along the snout
            f0 = skull.hp((0.16 + 0.035 * kk) * k, sx * (0.045 - 0.006 * kk) * k, -0.03 * k)
            MK.cone(w, f0, f0 - skull.up * 0.035 * k, 0.006 * k, C["bone"], "head")
    # pelts: coyote and deer hides stitched together over the shoulders and down the back, ragged
    rng2 = np.random.default_rng(6)
    rag = [float(rng2.uniform(0.0, 0.18)) * k for _ in range(9)]
    pel = arc_loft(w, [((1.6 * k), 0.12 * k, 0.07 * k, 0.12 * k, 0.03 * k), (1.5 * k, 0.2 * k, 0.12 * k, 0.13 * k, 0.03 * k),
                       (1.4 * k, 0.21 * k, 0.12 * k, 0.14 * k, 0.03 * k), (1.2 * k, 0.19 * k, 0.12 * k, 0.15 * k, 0.03 * k),
                       (1.0 * k, 0.19 * k, 0.12 * k, 0.16 * k, 0.03 * k), (0.8 * k, 0.2 * k, 0.12 * k, 0.17 * k, 0.03 * k),
                       (0.6 * k, 0.21 * k, 0.12 * k, 0.18 * k, 0.025 * k)], 0.0, 70, 290, 9, "x2", "pelt",
                   rag=lambda kk: rag[kk], cap=C["coyote2"])
    r = w.L["x2"]
    cv.rect(r, C["coyote"])
    x0, y0, x1, y1 = r
    for (a, b, c_), col in (((0.0, 0.3, 0.4), C["deer"]), ((0.55, 0.45, 0.35), C["deer"]), ((0.25, 0.7, 0.3), C["coyote2"])):
        cv.rect((x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, x0 + (x1 - x0) * (a + c_), y0 + (y1 - y0) * (b + 0.25)), col)
    cv.strokes(r, 1400, 7, 1.3, (C["coyote2"], C["coyote3"], C["deer2"]), angle=90, jitter=20, alpha=0.6, seed=7)
    for xx in (0.0, 0.3, 0.55, 0.9):                        # crude stitches between the hides
        x = x0 + (x1 - x0) * xx
        for yy in range(int(y0), int(y1), 7):
            cv.line(x - 3, yy, x + 3, yy + 4, 1.0, C["sinew"], 0.9, within=r)
    # leather straps across the chest, hung with rib bones and little skulls
    for sx in (1, -1):
        path = [(Vector((sx * 0.15 * k, -0.06 * k, 1.44 * k)), (1, 0.3, 0)),
                (Vector((sx * 0.02 * k, -0.11 * k, 1.27 * k)), (1, 0, 0)),
                (Vector((-sx * 0.12 * k, -0.1 * k, 1.08 * k)), (1, -0.3, 0))]
        MK.strip(w, [(p, a) for p, a in path], (0.018 * k, 0.02 * k, 0.018 * k), 0.008 * k, "chest", "x3",
                 cap=C["leather"])
        for t in (0.25, 0.5, 0.75):
            a, b = path[0][0], path[2][0]
            p = a + (b - a) * t + Vector((0, -0.02 * k, 0))
            MK.cone(w, p, p + Vector((sx * 0.02 * k, -0.01 * k, -0.07 * k)), 0.01 * k, C["bone"], "chest")
        sk = path[1][0] + Vector((0, -0.03 * k, -0.02 * k))
        MK.tube(w, [(sk + Vector((0, 0.01 * k, 0)), 0.022 * k, 0.022 * k), (sk + Vector((0, -0.02 * k, -0.005 * k)), 0.024 * k, 0.02 * k),
                    (sk + Vector((0, -0.045 * k, -0.012 * k)), 0.01 * k, 0.01 * k)], "x1", "chest", n=6, ref=(0, 0, 1),
                cap0=C["skull"], cap1=C["skull_dk"])
    r = w.L["x3"]
    cv.rect(r, C["leather"])
    cv.noise(r, 0.15, cell=2, seed=8)
    # the staff: gnarled wood in the right hand, runes glowing along it
    M, to_rest = MK.posed_frame(w.rig, full_pose(SKIN_BASE, SKIN_HOLD), "hand_R")
    grip = M @ Vector((0, w.rig.data.bones["hand_R"].length * 0.55, 0))
    top = Vector((grip.x, grip.y, grip.z + 0.62 * k))
    bot = Vector((grip.x, grip.y + 0.02 * k, 0.02))
    path = [(bot, 0.018 * k, 0.018 * k)] + [(bot + (top - bot) * t + Vector((0.012 * k * math.sin(t * 17), 0.01 * k * math.cos(t * 13), 0)),
                                             0.022 * k, 0.02 * k) for t in (0.2, 0.4, 0.6, 0.8)] + \
        [(top, 0.03 * k, 0.028 * k), (top + Vector((0.03 * k, 0, 0.08 * k)), 0.012 * k, 0.012 * k)]
    MK.held_tube(w, to_rest, path, "x4", "held_R", n=8, ref=(1, 0, 0),
                 bulge=lambda i, j: 1.3 if (i in (2, 4) and j % 3 == 0) else 1.0, cap0=C["wood2"], cap1=C["wood2"])
    r = w.L["x4"]
    cv.rect(r, C["wood"])
    cv.strokes(r, 300, 12, 1.2, (C["wood2"],), angle=0, jitter=8, alpha=0.7, seed=9)
    for t in (0.35, 0.55, 0.75):                            # glowing runes on the staff (the glow material)
        c = bot + (top - bot) * t + Vector((0, -0.026 * k, 0))
        MK.glow_quad(w, [to_rest(c + Vector(v) * k) for v in ((-0.012, 0, 0.02), (0.012, 0, 0.02), (0.006, 0, -0.02),
                                                              (-0.006, 0, -0.02))], "held_R")
    for sx in (1, -1):                                      # runes on the forearms, glowing
        E, Wr = w.H(f"forearm_{'L' if sx > 0 else 'R'}"), w.H(f"hand_{'L' if sx > 0 else 'R'}")
        c = (E + Wr) / 2 + Vector((0, -0.03 * k, 0))
        MK.glow_quad(w, [c + Vector(v) * k for v in ((-0.012, 0, 0.015), (0.012, 0, 0.015), (0.0, 0, -0.02))],
                     f"arm_{'L' if sx > 0 else 'R'}")
    return w


SKIN_SKIN = dict(HUMAN_SKIN, pelt=z_weights([(1.7, {"neck": 0.3, "chest": 0.7}), (1.35, {"chest": 0.8, "spine": 0.2}),
                                              (1.1, {"spine": 0.8, "hips": 0.2}), (0.9, {"hips": 1.0}),
                                              (0.55, {"hips": 0.7, "thigh_{s}": 0.3})]))
SKIN_SHOTS = {
    "Hit": T.HIT, "Death": T.DEATH, "Attack_Close": T.SWING,
    # Wolf Prowl: drops almost to all fours, slinks, then springs with the free claw.
    "Wolf_Prowl": (1.0, [(0.0, None),
                         (0.3, _p({"upperarm_L": ("a", (0.4, -0.6, -0.8)), "forearm_L": ("a", (0.2, -0.5, -0.9))},
                                  spine=(30, 0, 0), chest=(16, 0, 0), neck=(-24, 0, 0), head=(-14, 0, 0),
                                  thigh_L=(-40, 0, 0), thigh_R=(-30, 0, 0), shin_L=(70, 0, 0), shin_R=(60, 0, 0),
                                  foot_L=(-28, 0, 0), foot_R=(-28, 0, 0), hips_loc=(0, 0.1, -0.32))),
                         ("H", _p({"upperarm_L": ("a", (0.2, -1, 0.1)), "forearm_L": ("a", (0.0, -1, 0.15))},
                                  spine=(20, 0, 0), chest=(10, 0, 0), neck=(-16, 0, 0), thigh_L=(-36, 0, 0),
                                  shin_L=(24, 0, 0), thigh_R=(20, 0, 0), hips_loc=(0, -0.3, -0.06))),
                         (0.65, _p({"upperarm_L": ("a", (0.3, -0.8, -0.5))}, spine=(16, 0, 0), thigh_L=(-26, 0, 0),
                                   shin_L=(22, 0, 0), hips_loc=(0, -0.24, -0.06))),
                         (1.0, None)]),
    # Bear Maul: rears up tall, both arms high, and brings them down together.
    "Bear_Maul": (1.0, [(0.0, None),
                        (0.3, _p(_arms((-0.4, 0.2, 1), (-0.2, -0.2, 1), (0.4, 0.2, 1), (0.2, -0.2, 1)), spine=(-14, 0, 0),
                                 chest=(-10, 0, 0), head=(-14, 0, 0), hips_loc=(0, 0.06, 0.08))),
                        ("H", _p(_arms((-0.3, -0.9, -0.3), (-0.1, -0.6, -0.8), (0.3, -0.9, -0.3), (0.1, -0.6, -0.8)),
                                 spine=(26, 0, 0), chest=(16, 0, 0), neck=(-10, 0, 0), thigh_R=(-24, 0, 0),
                                 shin_R=(18, 0, 0), hips_loc=(0, -0.18, -0.1))),
                        (0.65, _p(_arms((-0.3, -0.7, -0.6), (-0.1, -0.4, -0.9), (0.3, -0.7, -0.6), (0.1, -0.4, -0.9)),
                                  spine=(24, 0, 0), chest=(14, 0, 0), hips_loc=(0, -0.16, -0.1))),
                        (1.0, None)]),
    # Curseblood Ritual: the staff raised high, the free hand clawing at the sky, head thrown back.
    "Curseblood_Ritual": (1.5, [(0.0, None),
                                (0.35, _p(_arms((-0.25, -0.2, 1), (-0.1, -0.1, 1), (0.6, -0.2, 0.6), (0.4, -0.2, 0.9)),
                                          spine=(-8, 0, 0), chest=(-10, 0, 0), neck=(-14, 0, 0), head=(-20, 0, 0))),
                                ("H", _p(_arms((-0.2, -0.1, 1), (-0.05, 0.0, 1), (0.7, 0.0, 0.7), (0.5, 0.0, 1)),
                                         spine=(-12, 0, 0), chest=(-14, 0, 0), neck=(-20, 0, 0), head=(-28, 0, 0),
                                         hips_loc=(0, 0, 0.06))),
                                (1.0, _p(_arms((-0.2, -0.1, 1), (-0.05, 0.0, 1), (0.7, 0.0, 0.7), (0.5, 0.0, 1)),
                                         spine=(-12, 0, 6), chest=(-14, 0, -6), neck=(-20, 0, 0), head=(-26, 0, 8),
                                         hips_loc=(0, 0, 0.05))),
                                (1.5, None)]),
}
SKIN_HITS = {"Attack_Close": 0.3, "Wolf_Prowl": 0.4, "Bear_Maul": 0.4, "Curseblood_Ritual": 0.6}
SKIN_LENGTHS = dict(LENGTHS_BIPED, Walk=1.2, Run=0.75, Wolf_Prowl=1.0, Bear_Maul=1.0, Curseblood_Ritual=1.5)


def skinwalker():
    return MK.build("skinwalker", "biped", 2.3, ["Wolf Prowl", "Bear Maul", "Curseblood Ritual"], HUMAN_LAYOUT,
                    skinwalker_body, SKIN_SKIN,
                    lambda rig: MA.humanoid(rig, SKIN_BASE, SKIN_SHOTS, SKIN_HITS, SKIN_LENGTHS, hold=SKIN_HOLD,
                                            walk=dict(thigh=30, lean=8), run=dict(thigh=44, lean=16), drop=("Attack_Ranged",)),
                    tail=False, glow=(0.25, 1.0, 0.45), glow_strength=2.5)


# ============================================================================================
# Redcap
# ============================================================================================

RED_C = MK.palette(skin="#7f8a6e", skin_dk="#5a6450", hair="#9a9890", hair_dk="#6a6862", tooth="#c9b458",
                   gum="#5a2a24", leather="#4a3424", leather2="#33241a", wool="#6a6050", wool2="#4e4638",
                   iron="#5a5c60", iron2="#3a3c40", rust="#8a4a26", cap="#6a0f10", cap2="#3a0606", wood="#5a4028",
                   claw="#3a3530", foot="#3a3c40", eye="#e8d060")
RED_BASE = {"spine": ("r", (14, 0, 0)), "chest": ("r", (8, 0, 0)), "neck": ("r", (-10, 0, 0)), "head": ("r", (-8, 0, 0)),
            "thigh_L": ("r", (-14, 0, 0)), "thigh_R": ("r", (-14, 0, 0)), "shin_L": ("r", (26, 0, 0)),
            "shin_R": ("r", (26, 0, 0)), "foot_L": ("r", (-12, 0, 0)), "foot_R": ("r", (-12, 0, 0)),
            "hips_loc": (0, 0.03, -0.05)}
RED_HOLD = {"upperarm_R": ("a", (-0.35, -0.1, -1)), "forearm_R": ("a", (-0.1, -1, 0.1)), "hand_R": ("r", (0, 0, 0)),
            "upperarm_L": ("a", (0.35, -0.15, -1)), "forearm_L": ("a", (0.15, -1, -0.15)), "hand_L": ("r", (0, 0, 0))}


def redcap_body(w):
    C, cv = RED_C, w.cv
    sp = dict(C=C, torso=[(0.0, 0.86, 0.16, 0.11, 0.12), (0.0, 0.95, 0.17, 0.12, 0.13), (0.0, 1.05, 0.18, 0.13, 0.13),
                          (0.0, 1.17, 0.19, 0.14, 0.13), (0.0, 1.29, 0.2, 0.13, 0.13), (0.0, 1.39, 0.2, 0.11, 0.12),
                          (0.0, 1.46, 0.14, 0.08, 0.09), (0.0, 1.5, 0.07, 0.05, 0.05)],
              rings=14, N=20, neck_r=0.06, head_z=1.64, head_back=0.13, cap0=C["leather"],
              head=[(0.0, 0.07, 0.08, 0.07), (0.06, 0.105, 0.12, 0.1), (0.13, 0.11, 0.12, 0.1), (0.19, 0.095, 0.09, 0.09),
                    (0.23, 0.06, 0.05, 0.06), (0.245, 0.03, 0.025, 0.03)],
              arm=[(0.06, 0.055), (0.05, 0.048), (0.045, 0.042), (0.042, 0.04), (0.036, 0.034)], arm_n=10,
              hand=1.25, claws=(0.04, 0.008),
              leg=[(0.08, 0.075), (0.072, 0.068), (0.06, 0.058), (0.058, 0.056), (0.055, 0.052)],
              foot=(0.07, 0.11, 0.09))
    P = humanoid(w, sp)
    k = P["k"]
    h = P["head"]
    skin_paint(w, ("neck", "head", "hand"), C["skin"], C["skin_dk"], seed=11)
    hx0, hy0, hx1, hy1 = h.s.rect
    hw_, hh_ = hx1 - hx0, hy1 - hy0
    xc = hx0 + hw_ * 0.5                                     # front of the face (u = 0.5)
    cv.ellipse(xc, hy0 + hh_ * 0.78, hw_ * 0.16, hh_ * 0.07, C["gum"], 1.0, within=h.s.rect)   # the wide grin
    for kk in range(9):                                      # crooked yellow teeth
        x = xc - hw_ * 0.14 + kk * hw_ * 0.035
        cv.rect((x, hy0 + hh_ * (0.74 + 0.01 * (kk % 3)), x + hw_ * 0.025, hy0 + hh_ * (0.8 + 0.015 * (kk % 2))), C["tooth"])
    for u in (0.44, 0.56):
        x, _ = h.s.px(u, 0)
        cv.ellipse(x, hy0 + hh_ * 0.52, 5, 4, C["eye"], 1.0, within=h.s.rect)
        cv.ellipse(x, hy0 + hh_ * 0.52, 2, 3, (0.05, 0.03, 0.02), 1.0, within=h.s.rect)
        cv.line(x - 7, hy0 + hh_ * 0.44, x + 7, hy0 + hh_ * 0.47, 2.2, C["hair_dk"], 0.9, within=h.s.rect)
    nose = h.hp(0.2 * k, 0, 0.0)                              # a hooked nose
    MK.cone(w, nose + h.up * 0.03 * k, nose + h.fwd * 0.07 * k - h.up * 0.03 * k, 0.022 * k, C["skin"], "head",
            sides=5, ref=h.up)
    for sx in (1, -1):                                       # pointed ears
        b0 = h.hp(0.08 * k, sx * 0.1 * k, 0.02 * k)
        MK.cone(w, b0, b0 + h.side * sx * 0.08 * k + h.up * 0.04 * k - h.fwd * 0.03 * k, 0.025 * k, C["skin_dk"], "head",
                sides=4, ref=h.fwd)
    # stringy grey hair from under the cap
    for kk in range(11):
        a = math.radians(70 + kk * 22)
        base = h.hp((0.09 - 0.07 * math.cos(a)) * k, math.sin(a) * 0.105 * k, 0.04 * k)
        ln = (0.14 + 0.06 * (kk % 3)) * k
        MK.tube(w, [(base, 0.012 * k, 0.006 * k), (base + Vector((math.sin(a) * 0.03 * k, 0.03 * k, -ln * 0.5)), 0.01 * k, 0.005 * k),
                    (base + Vector((math.sin(a) * 0.04 * k, 0.05 * k, -ln)), 0.003 * k, 0.002 * k)], "x1", "head", n=4,
                ref=(0, 1, 0), res=4)
    cv.rect(w.L["x1"], C["hair"])
    cv.strokes(w.L["x1"], 120, 10, 1.2, (C["hair_dk"],), angle=90, jitter=6, alpha=0.6, seed=12)
    # the cap: thick rough cloth soaked in blood, a floppy peak
    c0 = h.hp(0.09 * k, 0, 0.07 * k)
    path = [(c0 - h.up * 0.01 * k, 0.12 * k, 0.12 * k), (c0 + h.up * 0.05 * k, 0.115 * k, 0.11 * k),
            (c0 + h.up * 0.11 * k + h.fwd * -0.02 * k, 0.085 * k, 0.08 * k), (c0 + h.up * 0.16 * k - h.fwd * 0.06 * k, 0.05 * k, 0.05 * k),
            (c0 + h.up * 0.17 * k - h.fwd * 0.14 * k, 0.02 * k, 0.02 * k)]
    MK.tube(w, path, "x2", "head", n=12, ref=(1, 0, 0), res=8, cap1=C["cap2"])
    r = w.L["x2"]
    cv.rect(r, C["cap"])
    cv.noise(r, 0.2, cell=3, seed=13)
    cv.strokes(r, 120, 10, 2.0, (C["cap2"],), angle=90, jitter=10, alpha=0.7, seed=14)    # blood running down
    # leather tunic, rope belt; wool breeches; iron-shod boots
    s = P["torso"][0]
    cv.rect(s.rect, C["leather"])
    cv.noise(s.rect, 0.15, cell=3, seed=15)
    x0, y0, x1, y1 = s.rect
    cv.rect((x0, y0 + (y1 - y0) * 0.55, x1, y0 + (y1 - y0) * 0.6), C["leather2"])
    for xx in range(int(x0), int(x1), 9):
        cv.line(xx, y0 + 4, xx, y1 - 4, 0.8, C["leather2"], 0.4)
    cv.rect(w.L["arm"], C["leather"])
    cv.noise(w.L["arm"], 0.15, cell=3, seed=16)
    ar = w.L["arm"]
    cv.rect((ar[0], ar[3] - (ar[3] - ar[1]) * 0.12, ar[2], ar[3]), C["skin"])
    cv.rect(w.L["leg"], C["wool"])
    cv.strokes(w.L["leg"], 500, 6, 1.2, (C["wool2"],), angle=90, jitter=40, alpha=0.5, seed=17)
    lr = w.L["leg"]
    cv.rect((lr[0] + 10, lr[1] + 60, lr[0] + 40, lr[1] + 90), C["wool2"])          # patches
    cv.rect(w.L["foot"], C["iron2"])
    fr = w.L["foot"]
    cv.rect((fr[0], fr[1] + (fr[3] - fr[1]) * 0.6, fr[2], fr[3]), C["iron"])
    cv.noise(fr, 0.2, cell=3, seed=18)
    tun = MK.skirt(w, [(0.9 * k, 0.17 * k, 0.12 * k), (0.8 * k, 0.185 * k, 0.135 * k), (0.72 * k, 0.19 * k, 0.14 * k)],
                   "x3", "hips", N=18, rag=lambda j: 0.02 * k * (j % 3))
    cv.rect(w.L["x3"], C["leather2"])
    cv.noise(w.L["x3"], 0.18, cell=3, seed=19)
    # the rusted, notched pike (right hand) and the iron sickle (left)
    pose = full_pose(RED_BASE, RED_HOLD)
    M, to_rest = MK.posed_frame(w.rig, pose, "hand_R")
    g = M @ Vector((0, w.rig.data.bones["hand_R"].length * 0.55, 0))
    bot, top = Vector((g.x, g.y, 0.03)), Vector((g.x, g.y - 0.04 * k, g.z + 1.0 * k))
    MK.held_tube(w, to_rest, [(bot, 0.016 * k, 0.016 * k), ((bot + top) / 2, 0.018 * k, 0.018 * k), (top, 0.016 * k, 0.016 * k)],
                 "x4", "held_R", n=6, cap0=C["wood"], cap1=C["iron2"])
    tip = top + Vector((0, -0.01 * k, 0.22 * k))
    rings = [[to_rest(top + Vector(v) * k) for v in ((-0.035, 0, 0), (0, 0.012, 0), (0.035, 0, 0), (0, -0.012, 0))],
             [to_rest(top + Vector((0, 0, 0.1 * k)) + Vector(v) * k) for v in ((-0.03, 0, 0), (0, 0.01, 0), (0.03, 0, 0), (0, -0.01, 0))]]
    ids = w.B.loft(rings, "held_R", lambda i, j: C["rust"], cap0=C["rust"])
    t_ = w.B.ring([to_rest(tip)], "held_R")[0]
    for j in range(4):
        w.B.face((ids[-1][j], ids[-1][(j + 1) % 4], t_), C["rust"])
    r = w.L["x4"]
    cv.rect(r, C["wood"])
    cv.strokes(r, 200, 12, 1.2, (C["leather2"],), angle=90, jitter=5, alpha=0.6, seed=20)
    M2, to_rest2 = MK.posed_frame(w.rig, pose, "hand_L")
    g2 = M2 @ Vector((0, w.rig.data.bones["hand_L"].length * 0.55, 0))
    hb = g2 + Vector((0, 0, -0.06 * k))
    ht = g2 + Vector((0, 0, 0.1 * k))
    MK.held_tube(w, to_rest2, [(hb, 0.014 * k, 0.014 * k), (ht, 0.014 * k, 0.014 * k)], "x4", "held_L", n=6,
                 cap0=C["wood"], cap1=C["iron2"])
    blade = []
    for kk in range(7):                                      # the curved blade, sweeping forward
        a = math.radians(kk * 30)
        c = ht + Vector((0, -math.sin(a) * 0.13 * k, (1 - math.cos(a)) * 0.13 * k + 0.02 * k))
        wd = 0.02 * k * (1 - kk / 8)
        blade.append([to_rest(c + Vector(v)) for v in ((0.004 * k, 0, wd), (0.004 * k, 0, -wd * 0.3), (-0.004 * k, 0, -wd * 0.3),
                                                       (-0.004 * k, 0, wd))])
    w.B.loft(blade, "held_L", lambda i, j: C["iron"] if j != 1 else C["rust"], cap0=C["iron2"], cap1=C["iron2"])
    return w


RED_SHOTS = {
    "Hit": T.HIT, "Death": T.DEATH, "Attack_Close": T.STAB,
    # Chase: a running pike thrust, the pike levelled with both arms.
    "Chase": (0.75, [(0.0, None),
                     (0.2, _p({"upperarm_R": ("a", (-0.3, 0.3, -0.9)), "forearm_R": ("a", (-0.1, -0.6, 0.2)),
                               "hand_R": ("r", (-60, 0, 0))}, spine=(16, 0, -10), hips_loc=(0, 0.06, -0.04))),
                     ("H", _p({"upperarm_R": ("a", (-0.15, -1, 0.0)), "forearm_R": ("a", (0.0, -1, 0.05)),
                               "hand_R": ("r", (-80, 0, 0))}, spine=(20, 0, 10), chest=(6, 0, 8), thigh_R=(-34, 0, 0),
                              shin_R=(24, 0, 0), thigh_L=(14, 0, 0), hips_loc=(0, -0.16, -0.06))),
                     (0.45, _p({"upperarm_R": ("a", (-0.15, -1, -0.1)), "forearm_R": ("a", (0.0, -1, 0.0)),
                                "hand_R": ("r", (-80, 0, 0))}, spine=(20, 0, 10), thigh_R=(-30, 0, 0), shin_R=(22, 0, 0),
                               hips_loc=(0, -0.14, -0.06))),
                     (0.75, None)]),
    # Route: a sweeping sickle cut from the left, low and wide.
    "Route": (0.75, [(0.0, None),
                     (0.2, _p({"upperarm_L": ("a", (0.7, 0.3, 0.4)), "forearm_L": ("a", (0.5, 0.2, 0.8))},
                              chest=(-4, 0, 24), spine=(0, 0, 10), hips_loc=(0, 0.04, 0))),
                     ("H", _p({"upperarm_L": ("a", (-0.2, -1, -0.2)), "forearm_L": ("a", (-0.7, -0.6, -0.2))},
                              chest=(10, 0, -28), spine=(12, 0, -10), thigh_L=(-26, 0, 0), shin_L=(18, 0, 0),
                              hips_loc=(0, -0.1, -0.06))),
                     (0.45, _p({"upperarm_L": ("a", (-0.4, -0.7, -0.5)), "forearm_L": ("a", (-0.8, -0.3, -0.4))},
                               chest=(12, 0, -34), spine=(12, 0, -12), hips_loc=(0, -0.1, -0.06))),
                     (0.75, None)]),
}
RED_HITS = {"Attack_Close": 0.24, "Chase": 0.3, "Route": 0.3}
RED_LENGTHS = dict(LENGTHS_BIPED, Walk=0.75, Run=0.5, Attack_Close=0.6, Chase=0.75, Route=0.75)


def redcap():
    return MK.build("redcap", "biped", 1.2, ["Chase", "Route"], HUMAN_LAYOUT, redcap_body,
                    dict(HUMAN_SKIN), lambda rig: MA.humanoid(rig, RED_BASE, RED_SHOTS, RED_HITS, RED_LENGTHS,
                                                              hold=RED_HOLD, walk=dict(thigh=24, bob=0.03),
                                                              run=dict(thigh=34, bob=0.045), drop=("Attack_Ranged",)),
                    tail=False, glow=(1.0, 0.85, 0.3))


# ============================================================================================
# Strigoi
# ============================================================================================

STR_C = MK.palette(skin="#9c9a94", skin_dk="#6e6a66", velvet="#2a1824", velvet2="#1a0e16", velvet_lt="#4a3040",
                   shirt="#cdc6b4", shirt_dk="#9a9282", silver="#8c8a84", silver_dk="#5a5852", hair="#1a1618",
                   lip="#5a3a3a", fang="#d8cfb6", nail="#4a4038", claw="#4a4038", foot="#1a1416", gum="#4a2026")
STR_BASE = {"spine": ("r", (6, 0, 0)), "chest": ("r", (4, 0, 0)), "neck": ("r", (-6, 0, 0)), "head": ("r", (-4, 0, 0)),
            "upperarm_L": ("r", (-8, 32, 0)), "upperarm_R": ("r", (-8, -32, 0)), "forearm_L": ("r", (-30, 0, 0)),
            "forearm_R": ("r", (-30, 0, 0)), "hand_L": ("r", (-20, 0, 0)), "hand_R": ("r", (-20, 0, 0))}


def strigoi_body(w):
    C, cv = STR_C, w.cv
    sp = dict(C=C, torso=[(0.0, 0.9, 0.13, 0.085, 0.095), (0.0, 1.0, 0.12, 0.075, 0.085), (0.0, 1.12, 0.12, 0.075, 0.085),
                          (0.0, 1.24, 0.145, 0.1, 0.09), (0.0, 1.34, 0.165, 0.1, 0.095), (0.0, 1.42, 0.17, 0.09, 0.095),
                          (0.0, 1.47, 0.12, 0.065, 0.075), (0.0, 1.51, 0.06, 0.045, 0.045)],
              rings=16, N=22, neck_r=0.042, head_z=1.64, head_back=0.1, cap0=C["velvet"], nose_col=C["skin"],
              head=[(0.0, 0.055, 0.075, 0.05), (0.05, 0.078, 0.105, 0.075), (0.1, 0.08, 0.1, 0.085), (0.15, 0.07, 0.08, 0.09),
                    (0.19, 0.045, 0.05, 0.07), (0.205, 0.025, 0.025, 0.04)],
              jaw=[(0.06, 0.05, -0.05, -0.1), (0.13, 0.045, -0.05, -0.095), (0.18, 0.03, -0.05, -0.085)],
              arm=[(0.05, 0.046), (0.044, 0.04), (0.04, 0.036), (0.036, 0.033), (0.03, 0.028)], arm_n=10,
              hand=1.15, claws=(0.06, 0.006),
              leg=[(0.065, 0.062), (0.055, 0.052), (0.046, 0.044), (0.042, 0.04), (0.036, 0.034)], foot=(0.042, 0.06, 0.08))
    P = humanoid(w, sp)
    k = P["k"]
    h = P["head"]
    skin_paint(w, ("neck", "head", "jaw", "hand"), C["skin"], C["skin_dk"], seed=21, noise=0.06)
    hx0, hy0, hx1, hy1 = h.s.rect
    hw_, hh_ = hx1 - hx0, hy1 - hy0
    for u in (0.36, 0.64):                                   # sunken cheeks, dark sockets
        x, _ = h.s.px(u, 0)
        cv.ellipse(x, hy0 + hh_ * 0.72, 12, 16, C["skin_dk"], 0.6, soft=1, within=h.s.rect)
    for u in (0.43, 0.57):
        x, _ = h.s.px(u, 0)
        cv.ellipse(x, hy0 + hh_ * 0.6, 8, 6, (0.18, 0.12, 0.12), 0.9, soft=0.6, within=h.s.rect)
    jr = w.L["jaw"]
    cv.rect((jr[0], jr[1], jr[0] + (jr[2] - jr[0]) * 0.34, jr[3]), C["gum"])
    for sx in (1, -1):
        MK.eye(w, h.hp(0.15 * k, sx * 0.035 * k, 0.025 * k), h.fwd + h.side * sx * 0.3, h.up, 0.008 * k, 0.014 * k,
               0.003 * k, rim=(0.1, 0.05, 0.05))
        f0 = h.hp(0.175 * k, sx * 0.02 * k, -0.045 * k)       # fangs over the lower lip
        MK.cone(w, f0, f0 - h.up * 0.04 * k, 0.006 * k, C["fang"], "head")
        b0 = h.hp(0.08 * k, sx * 0.075 * k, 0.01 * k)         # pointed ears
        MK.cone(w, b0, b0 + h.side * sx * 0.05 * k + h.up * 0.07 * k - h.fwd * 0.04 * k, 0.025 * k, C["skin"], "head",
                sides=4, ref=h.fwd)
    hair = MK.Head(w, h.O + h.up * 0.01 * k - h.fwd * 0.005 * k, h.fwd, [(d * k, hw * k, t * k, b * k) for d, hw, t, b in
                   ((0.0, 0.06, 0.082, 0.02), (0.05, 0.083, 0.112, 0.02), (0.1, 0.084, 0.108, 0.01), (0.13, 0.07, 0.09, 0.0))],
                   "x1", tag="head", res=6, cap0=C["hair"], cap1=C["hair"])
    cv.rect(w.L["x1"], C["hair"])
    cv.strokes(w.L["x1"], 160, 14, 1.2, ((0.3, 0.26, 0.28),), angle=0, jitter=6, alpha=0.5, seed=22)
    # the coat: dark velvet, moth-eaten; ruffled shirt and the medallion at the front
    s = P["torso"][0]
    cv.rect(s.rect, C["velvet"])
    cv.noise(s.rect, 0.2, cell=3, seed=23)
    x0, y0, x1, y1 = s.rect
    xc = (x0 + x1) / 2
    cv.rect((x0, y0, x0 + (x1 - x0) * 0.1, y1), C["shirt"])
    cv.rect((x1 - (x1 - x0) * 0.1, y0, x1, y1), C["shirt"])
    for yy in range(int(y0), int(y1), 10):                    # ruffles
        cv.ellipse(x0 + 6, yy, 8, 4, C["shirt_dk"], 0.6, within=s.rect)
        cv.ellipse(x1 - 6, yy, 8, 4, C["shirt_dk"], 0.6, within=s.rect)
    import numpy as np
    rng = np.random.default_rng(24)
    for _ in range(18):                                       # moth holes
        cv.ellipse(rng.uniform(x0 + 30, x1 - 30), rng.uniform(y0, y1), rng.uniform(2, 4), rng.uniform(2, 4),
                   C["velvet2"], 0.95, within=s.rect)
    for key in ("arm", "leg"):
        cv.rect(w.L[key], C["velvet"] if key == "arm" else C["velvet2"])
        cv.noise(w.L[key], 0.2, cell=3, seed=25 if key == "arm" else 26)
    ar = w.L["arm"]
    cv.rect((ar[0], ar[3] - (ar[3] - ar[1]) * 0.1, ar[2], ar[3]), C["shirt"])     # lace cuffs
    cv.rect(w.L["foot"], C["foot"])
    for kk in range(5):                                       # the ruffle in front
        z = (1.42 - 0.05 * kk) * k
        p = Vector((0, -0.09 * k - 0.004 * k * kk, z))
        MK.cone(w, p, p + Vector((0, -0.04 * k, -0.02 * k)), 0.028 * k, C["shirt"], "chest", sides=5, ref=(0, 0, 1))
    med = Vector((0, -0.11 * k, 1.27 * k))
    MK.tube(w, [(med + Vector((0, 0.005 * k, 0)), 0.03 * k, 0.03 * k), (med + Vector((0, -0.008 * k, 0)), 0.03 * k, 0.03 * k)],
            "x3", "chest", n=10, ref=(0, 0, 1), cap1=C["silver"])
    cv.rect(w.L["x3"], C["silver_dk"])
    # coat tails to the knees, split at the back and open at the front
    tails = arc_loft(w, [(0.95 * k, 0.15 * k, 0.1 * k, 0.11 * k, 0.012 * k), (0.8 * k, 0.17 * k, 0.12 * k, 0.13 * k, 0.012 * k),
                         (0.62 * k, 0.19 * k, 0.13 * k, 0.15 * k, 0.012 * k), (0.48 * k, 0.2 * k, 0.14 * k, 0.16 * k, 0.012 * k)],
                     0.0, 40, 320, 11, "x2", "hips", rag=lambda kk: 0.02 * k * (kk % 2), cap=C["velvet2"])
    cv.rect(w.L["x2"], C["velvet"])
    cv.noise(w.L["x2"], 0.2, cell=3, seed=27)
    for _ in range(14):
        r = w.L["x2"]
        cv.ellipse(rng.uniform(r[0], r[2]), rng.uniform(r[1], r[3]), 3, 3, C["velvet2"], 0.95, within=r)
    return w


_LIE_ARMS = _arms((-0.25, 0.25, -1), (0.9, -0.5, 0.4), (0.25, 0.25, -1), (-0.9, -0.5, 0.35))   # folded on the chest
# Lying on its back centred on its origin (head towards its back, +Y), so a coffin placed at the Strigoi's
# position, its head end (+X) turned to the Strigoi's back, holds it.
_LIE = dict(hips=(-90, 0, 0), hips_loc=(0, 0.0, -0.78), neck=(4, 0, 0), head=(2, 0, 0))


def _rise(theta):
    """Rising stiffly upright, pivoting about the hips (it levitates out of the coffin), ending where it
    stands."""
    t = math.radians(theta)
    return dict(hips=(-theta, 0, 0), hips_loc=(0, 0.0, -0.78 * math.sin(t)))


STR_SHOTS = {
    "Hit": T.HIT, "Death": T.DEATH, "Attack_Close": T.STAB,
    # Drain: lunges, seizes with both hands, the head darting in to bite.
    "Drain": (1.0, [(0.0, None),
                    (0.25, _p(_arms((-0.4, -0.6, 0.0), (-0.1, -1, 0.2), (0.4, -0.6, 0.0), (0.1, -1, 0.2)), spine=(6, 0, 0),
                              head=(-8, 0, 0), jaw=(6, 0, 0), hips_loc=(0, 0.04, 0))),
                    ("H", _p(_arms((-0.25, -1, 0.0), (0.3, -0.9, -0.1), (0.25, -1, 0.0), (-0.3, -0.9, -0.1)), spine=(20, 0, 0),
                             chest=(10, 0, 0), neck=(16, 0, 14), head=(10, 0, 20), jaw=(30, 0, 0), thigh_R=(-30, 0, 0),
                             shin_R=(20, 0, 0), hips_loc=(0, -0.22, -0.06))),
                    (0.7, _p(_arms((-0.25, -1, -0.1), (0.3, -0.9, -0.2), (0.25, -1, -0.1), (-0.3, -0.9, -0.2)), spine=(18, 0, 0),
                             neck=(14, 0, 14), head=(8, 0, 18), jaw=(8, 0, 0), hips_loc=(0, -0.2, -0.06))),
                    (1.0, None)]),
    # Charm: arms open, palms out, a slow hypnotic sway, head tilting.
    "Charm": (1.5, [(0.0, None),
                    ("H", _p(_arms((-0.8, -0.3, -0.2), (-0.7, -0.6, 0.2), (0.8, -0.3, -0.2), (0.7, -0.6, 0.2)), spine=(-4, 0, 8),
                             head=(-6, 10, 0), hips_loc=(0, 0, 0.02))),
                    (0.9, _p(_arms((-0.8, -0.3, -0.1), (-0.7, -0.6, 0.3), (0.8, -0.3, -0.1), (0.7, -0.6, 0.3)), spine=(-4, 0, -8),
                             head=(-6, -10, 0), hips_loc=(0, 0, 0.02))),
                    (1.5, None)]),
    # Unholy Burn: thrusts a clawed hand out at the Cosor's holder.
    "Unholy_Burn": (0.9, [(0.0, None),
                          (0.25, _p(_arms((-0.4, 0.5, -0.6), (-0.3, 0.2, 0.9)), chest=(-6, 0, -20), head=(-6, 0, 10))),
                          ("H", _p(_arms((-0.1, -1, 0.1), (0.0, -1, 0.15)), chest=(10, 0, 20), spine=(8, 0, 6),
                                   head=(-4, 0, -10), jaw=(20, 0, 0), thigh_R=(-24, 0, 0), shin_R=(14, 0, 0),
                                   hips_loc=(0, -0.12, -0.04))),
                          (0.6, _p(_arms((-0.1, -1, 0.05), (0.0, -1, 0.1)), chest=(10, 0, 20), hips_loc=(0, -0.1, -0.04))),
                          (0.9, None)]),
    # Out of the coffin: lying flat, then rising stiffly upright, levitating about the hips.
    "Coffin_Rise": (1.5, [(0.0, _p(_LIE_ARMS, **_LIE)), (0.4, _p(_LIE_ARMS, **_rise(80))),
                          ("H", _p(**_rise(45))), (1.1, _p(**_rise(6))), (1.5, None)]),
}
STR_HITS = {"Attack_Close": 0.24, "Drain": 0.4, "Charm": 0.6, "Unholy_Burn": 0.36, "Coffin_Rise": 0.6}
STR_LENGTHS = dict(LENGTHS_BIPED, Walk=1.25, Run=0.75, Attack_Close=0.6, Drain=1.0, Charm=1.5, Unholy_Burn=0.9,
                   Coffin_Rise=1.5)


def strigoi():
    def anim(rig):
        import make_beast_anims as MB_
        lengths = dict(STR_LENGTHS, Coffin_Rest=3.0)
        # Coffin_Rest: lying in the coffin, arms folded, the chest barely rising (a loop, so it isn't still).
        orig = MB_.key_clips

        def key_clips(rig_, lengths_, loops, one_shots, hits, base_fn, drop=(), post=None, verbose=True):
            loops = dict(loops)
            loops["Coffin_Rest"] = lambda t, L: MA.merge(
                MA.merge(T.base_pose("biped"), _p(_LIE_ARMS, **_LIE)),
                {"chest": ("r", (1.2 * math.sin(TAU * t / L), 0, 0)), "head": ("r", (0, 0, 0.8 * math.sin(TAU * t / L)))})
            return orig(rig_, lengths_, loops, one_shots, hits, base_fn, drop, post, verbose)
        MB_.key_clips = key_clips
        try:
            MA.humanoid(rig, STR_BASE, STR_SHOTS, STR_HITS, lengths, walk=dict(thigh=24, lean=3, arm=6),
                        run=dict(thigh=36, lean=10, arm=10), drop=("Attack_Ranged",))
        finally:
            MB_.key_clips = orig
    return MK.build("strigoi", "biped", 1.9, ["Drain", "Charm", "Unholy Burn"], HUMAN_LAYOUT, strigoi_body,
                    dict(HUMAN_SKIN), anim, tail=False, glow=(1.0, 0.1, 0.08))


# ============================================================================================
# Shadow People
# ============================================================================================

SHADOW_C = MK.palette(skin="#060608", ink="#0c0b10", ink2="#14121a", claw="#020203", foot="#060608")
SHADOW_BASE = {"spine": ("r", (14, 0, 6)), "chest": ("r", (8, 0, 8)), "neck": ("r", (-10, 0, 0)), "head": ("r", (-8, 0, 0)),
               "upperarm_L": ("r", (-30, 30, 0)), "forearm_L": ("r", (-30, 0, 0)), "upperarm_R": ("r", (10, -20, 0)),
               "forearm_R": ("r", (-20, 0, 0)), "thigh_L": ("r", (-30, 0, 0)), "shin_L": ("r", (30, 0, 0)),
               "thigh_R": ("r", (18, 0, 0)), "shin_R": ("r", (12, 0, 0)), "foot_L": ("r", (0, 0, 0)),
               "hips_loc": (0, 0.0, -0.08)}


def shadow_body(w):
    C, cv = SHADOW_C, w.cv
    flat = 0.022
    sp = dict(C=C, torso=[(0.0, 0.88, 0.14, flat, flat), (0.0, 1.0, 0.12, flat, flat), (0.0, 1.14, 0.12, flat, flat),
                          (0.0, 1.28, 0.16, flat, flat), (0.0, 1.4, 0.19, flat, flat), (0.0, 1.47, 0.13, flat, flat),
                          (0.0, 1.51, 0.05, flat, flat)],
              rings=12, N=16, p=2.0, neck_r=0.035, head_z=1.64, head_back=0.015,
              head=[(0.0, 0.06, 0.08, 0.06), (0.015, 0.085, 0.11, 0.09), (0.03, 0.06, 0.08, 0.06)],
              arm=[(0.04, 0.012), (0.03, 0.01), (0.026, 0.009), (0.022, 0.008), (0.018, 0.007)], arm_n=8,
              hand=1.3, claws=(0.12, 0.007),
              leg=[(0.06, 0.014), (0.045, 0.012), (0.035, 0.01), (0.03, 0.01), (0.026, 0.009)], leg_n=8,
              foot=(0.035, 0.03, 0.06))
    P = humanoid(w, sp)
    k = P["k"]
    for key, r in w.L.items():
        cv.rect(r, C["skin"])
        cv.noise(r, 0.3, cell=8, seed=hash(key) % 97)
    # ink-like tendrils curling off the shoulders and the ankles
    for s, sx in (("L", 1), ("R", -1)):
        for base, out, ln, tag in ((w.H(f"upperarm_{s}") + Vector((0, 0, 0.04 * k)), (sx * 0.4, 0.3, 1), 0.3, "chest"),
                                   (w.H(f"upperarm_{s}") + Vector((-sx * 0.05 * k, 0.01 * k, 0.05 * k)), (sx * 0.2, 0.6, 1), 0.22, "chest"),
                                   (w.H(f"foot_{s}") + Vector((0, 0.03 * k, 0.02 * k)), (sx * 0.5, 0.6, 0.2), 0.22, f"foot_{s}")):
            o = Vector(out).normalized()
            path = []
            for kk in range(6):
                t = kk / 5
                p = base + o * ln * k * t + Vector((0.04 * k * math.sin(t * 5), 0.03 * k * math.cos(t * 4), 0)) * t
                path.append((p, (0, 0, 1) if abs(o.z) < 0.8 else (1, 0, 0)))
            MK.strip(w, path, [0.03 * k * (1 - 0.8 * (kk / 5)) for kk in range(6)], 0.006 * k, tag, "x1", cap=C["skin"])
    return w


SHADOW_SKIN = dict(HUMAN_SKIN)
SHADOW_SHOTS = {
    "Hit": T.HIT,
    "Attack_Close": T.STAB,
    # Umbral Stab: a lunge out of the light, the clawed hand driving through.
    "Umbral_Stab": (0.75, [(0.0, None),
                           (0.2, _p(_arms((-0.4, 0.6, -0.6), (-0.1, 0.2, 1)), spine=(-6, 0, -10), chest=(-6, 0, -16),
                                    hips_loc=(0, 0.08, -0.02))),
                           ("H", _p(_arms((-0.05, -1, 0.1), (0.0, -1, 0.1)), spine=(26, 0, 10), chest=(10, 0, 16),
                                    thigh_R=(-50, 0, 0), shin_R=(40, 0, 0), thigh_L=(24, 0, 0), hips_loc=(0, -0.35, -0.14))),
                           (0.45, _p(_arms((-0.05, -1, 0.0), (0.0, -1, 0.0)), spine=(24, 0, 10), thigh_R=(-46, 0, 0),
                                     shin_R=(38, 0, 0), thigh_L=(22, 0, 0), hips_loc=(0, -0.32, -0.14))),
                           (0.75, None)]),
    # Suffocating Darkness: rises and spreads over its prey, arms wide, folding in.
    "Suffocating_Darkness": (1.25, [(0.0, None),
                                    (0.35, _p(_arms((-1, 0.0, 0.3), (-1, -0.2, 0.5), (1, 0.0, 0.3), (1, -0.2, 0.5)),
                                              spine=(-10, 0, 0), chest=(-10, 0, 0), head=(-10, 0, 0), hips_loc=(0, 0, 0.06))),
                                    ("H", _p(_arms((-0.7, -0.7, 0.2), (0.3, -0.9, -0.2), (0.7, -0.7, 0.2), (-0.3, -0.9, -0.2)),
                                             spine=(30, 0, 0), chest=(20, 0, 0), head=(10, 0, 0), hips_loc=(0, -0.14, 0.02))),
                                    (0.9, _p(_arms((-0.6, -0.7, 0.0), (0.4, -0.8, -0.3), (0.6, -0.7, 0.0), (-0.4, -0.8, -0.3)),
                                             spine=(32, 0, 0), chest=(22, 0, 0), hips_loc=(0, -0.14, 0.0))),
                                    (1.25, None)]),
}
SHADOW_HITS = {"Attack_Close": 0.24, "Umbral_Stab": 0.3, "Suffocating_Darkness": 0.5}
SHADOW_LENGTHS = {"Idle": 3.0, "Walk": 1.0, "Run": 0.6, "Hit": 0.417, "Attack_Close": 0.6, "Umbral_Stab": 0.75,
                  "Suffocating_Darkness": 1.25}


def shadow_people():
    return MK.build("shadow-people", "biped", 1.85, ["Umbral Stab", "Suffocating Darkness"], HUMAN_LAYOUT, shadow_body,
                    SHADOW_SKIN, lambda rig: MA.humanoid(rig, SHADOW_BASE, SHADOW_SHOTS, SHADOW_HITS, SHADOW_LENGTHS,
                                                         walk=dict(thigh=30, lean=10), run=dict(thigh=46, lean=20),
                                                         drop=("Attack_Ranged", "Death")),
                    tail=False)


# ============================================================================================
# Floaters: Banshee and White Lady
# ============================================================================================

CHAIN_ANG = {1: 225, 2: 315, 3: 45, 4: 135}      # where make_rig.plan_floater hangs each skirt chain


def skirt_weights(k, top=0.98):
    """Robe and dress: between the two nearest skirt chains by angle, down the chain by height; the
    hips at the waist."""
    def fn(co, s):
        z = co.z / k
        if z >= top:
            return {"hips": 1.0} if z < 1.12 else {"spine": 1.0}
        a = math.degrees(math.atan2(co.y, co.x)) % 360
        d = sorted(((min(abs(a - ca), 360 - abs(a - ca)), i) for i, ca in CHAIN_ANG.items()))[:2]
        (da, ia), (db, ib) = d
        ta = 1 - da / max(da + db, 1e-6)
        seg = max(1.0, min(3.0, 1 + (1.0 - z) / 0.3))          # 1..3 down the chain
        j0 = int(min(2, math.floor(seg - 1))) + 1
        f = seg - j0
        out = {}
        for i, wt in ((ia, ta), (ib, 1 - ta)):
            out[f"skirt_{i}_{j0}"] = out.get(f"skirt_{i}_{j0}", 0) + wt * (1 - f)
            if j0 < 3:
                out[f"skirt_{i}_{j0 + 1}"] = out.get(f"skirt_{i}_{j0 + 1}", 0) + wt * f
        blend = max(0.0, min(1.0, (z - (top - 0.08)) / 0.08))     # ease into the hips at the waist
        if blend:
            out = {b: x * (1 - blend) for b, x in out.items()}
            out["hips"] = blend
        return out
    return fn


FLOAT_LAYOUT = {
    "torso": (0, 0, 256, 192), "head": (256, 0, 512, 144), "jaw": (256, 144, 384, 208), "neck": (384, 144, 512, 208),
    "sleeve": (256, 208, 384, 400), "skirt": (0, 192, 256, 400), "skirt2": (384, 208, 512, 400),
    "hair": (0, 400, 256, 504), "hand": (256, 400, 320, 464), "x1": (320, 400, 504, 456), "x2": (320, 456, 504, 504),
}
FLOAT_SKIN = {"torso": ["hips", "spine", "chest", "neck", "shoulder_L", "shoulder_R"], "neck": ["chest", "neck", "head"],
              "head": ["head"], "jaw": ["jaw"], "sleeve": ["chest", "shoulder_{s}", "upperarm_{s}", "forearm_{s}", "hand_{s}"],
              "hand": ["forearm_{s}", "hand_{s}"]}


def floater_body(w, sp):
    """Torso, neck, head (+ jaw), sleeves widening to the wrist, bony clawed hands, layered skirts."""
    C, k = sp["C"], w.H("hips").z / 1.0
    out = {"k": k}
    keys = [(y * k, z * k, W_ * k, f * k, b * k) for y, z, W_, f, b in sp["torso"]]
    out["torso"] = MK.torso(w, keys, 14, "torso", tag="torso", N=20)
    n0, n1 = Vector((0, 0, 1.47 * k)), Vector((0, -0.01 * k, 1.64 * k))
    out["neck"] = MK.tube(w, [(n0, 0.045 * k, 0.045 * k), (n1, 0.04 * k, 0.04 * k)], "neck", "neck", n=12, ref=(0, -1, 0), res=3)
    out["head"] = h = MK.Head(w, (0, 0.085 * k, 1.7 * k), (0, -1, -0.05), [(d * k, a * k, t * k, b * k) for d, a, t, b in sp["head"]],
                              "head", res=12, cap0=C["skin"], cap1=C["skin"])
    out["jaw"] = MK.jaw(w, h, [(d * k, a * k, t * k, b * k) for d, a, t, b in sp["jaw"]], "jaw", res=7, cap0=C["skin"],
                        cap1=C["skin"])
    for s, sx in (("L", 1), ("R", -1)):
        J, E, Wr, Tp = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}"), w.T(f"hand_{s}")
        sl = sp["sleeve"]
        path = [(J - (E - J).normalized() * 0.04 * k, *sl[0]), ((J + E) / 2, *sl[1]), (E, *sl[2]), ((E + Wr) / 2, *sl[3]),
                (Wr - (Wr - E).normalized() * 0.01 * k, *sl[4])]
        out["sleeve"] = MK.tube(w, [(p, a * k, b * k) for p, a, b in path], "sleeve", f"sleeve_{s}", n=12, ref=(0, 0, 1),
                                res=10, bulge=lambda i, j: 1.0 + (0.15 if (i > 6 and j % 3 == 0) else 0.0))
        dh = (Tp - Wr).normalized()
        across = Vector((0, -1, 0))
        across = (across - across.dot(dh) * dh).normalized()
        hr = [tube_ring(Wr + dh * d * k, dh, across, wd * k, th * k, 6) for d, wd, th in
              ((-0.02, 0.022, 0.016), (0.03, 0.034, 0.015), (0.08, 0.034, 0.013), (0.11, 0.026, 0.01))]
        w.B.loft_tex(hr, f"hand_{s}", MK.surf(w, "hand", hr), cap1=C["skin"])
        thick = dh.cross(across).normalized()
        for kk in range(4):                                  # long, bony fingers
            b0 = Wr + dh * 0.1 * k + across * (-0.022 + 0.015 * kk) * k
            MK.cone(w, b0, b0 + dh * sp.get("finger", 0.09) * k - thick * 0.02 * sx * k, 0.007 * k, C["claw"], f"hand_{s}")
    return out


BANSHEE_C = MK.palette(skin="#e8e6e2", skin_dk="#b8b4b0", eye="#141018", tear="#2a2028", mouth="#1a0a0e",
                       hair="#a0141a", hair2="#6a0a10", hair3="#d03030", robe="#e2e0dc", robe2="#a8a8ac", robe3="#7c7c84",
                       claw="#d8d4cc")


def banshee_body(w):
    C, cv = BANSHEE_C, w.cv
    P = floater_body(w, dict(C=C, torso=[(0.0, 1.0, 0.13, 0.085, 0.09), (0.0, 1.12, 0.11, 0.07, 0.08),
                                          (0.0, 1.25, 0.13, 0.09, 0.08), (0.0, 1.38, 0.155, 0.09, 0.085),
                                          (0.0, 1.46, 0.13, 0.07, 0.075), (0.0, 1.52, 0.06, 0.045, 0.045)],
                             head=[(0.0, 0.05, 0.065, 0.05), (0.05, 0.075, 0.1, 0.075), (0.1, 0.078, 0.1, 0.08),
                                   (0.15, 0.068, 0.08, 0.075), (0.185, 0.045, 0.05, 0.06), (0.2, 0.02, 0.025, 0.035)],
                             jaw=[(0.06, 0.05, -0.05, -0.11), (0.13, 0.045, -0.05, -0.1), (0.18, 0.03, -0.05, -0.09)],
                             sleeve=[(0.05, 0.045), (0.05, 0.046), (0.055, 0.05), (0.07, 0.062), (0.09, 0.08)], finger=0.1))
    k, h = P["k"], P["head"]
    for key in ("torso", "neck", "head", "jaw", "hand"):
        r = w.L[key]
        cv.rect(r, C["skin"] if key != "torso" else C["robe"])
        cv.noise(r, 0.06, cell=4, seed=len(key))
    hx0, hy0, hx1, hy1 = h.s.rect
    hw_, hh_ = hx1 - hx0, hy1 - hy0
    for u in (0.43, 0.57):                                   # sunken, weeping dark eyes
        x, _ = h.s.px(u, 0)
        cv.ellipse(x, hy0 + hh_ * 0.6, 9, 8, C["eye"], 0.95, soft=0.4, within=h.s.rect)
        cv.line(x, hy0 + hh_ * 0.64, x + 2, hy0 + hh_ * 0.98, 3.0, C["tear"], 0.8, within=h.s.rect)
    jr = w.L["jaw"]
    cv.rect((jr[0], jr[1], jr[0] + (jr[2] - jr[0]) * 0.4, jr[3]), C["mouth"])
    for xa, xb in ((hx0, hx0 + hw_ * 0.08), (hx1 - hw_ * 0.08, hx1)):
        cv.rect((xa, hy0 + hh_ * 0.7, xb, hy1), C["mouth"])
    # robes: layered mourning robes, white over grey, ragged hems ending in tendrils
    import numpy as np
    rng = np.random.default_rng(2)
    rag = [float(rng.uniform(0.0, 0.12)) * k for _ in range(24)]
    sk, rings = MK.skirt(w, [(1.04 * k, 0.12 * k, 0.085 * k), (0.85 * k, 0.17 * k, 0.15 * k), (0.6 * k, 0.24 * k, 0.22 * k),
                             (0.4 * k, 0.3 * k, 0.28 * k), (0.26 * k, 0.34 * k, 0.32 * k)], "skirt", "skirt", N=24,
                         rag=lambda j: rag[j], wave=lambda i, j: 1.0 + 0.07 * math.sin(j * 1.9 + i))
    rag2 = [float(rng.uniform(0.05, 0.2)) * k for _ in range(20)]
    sk2, rings2 = MK.skirt(w, [(1.0 * k, 0.13 * k, 0.095 * k), (0.8 * k, 0.2 * k, 0.18 * k), (0.55 * k, 0.27 * k, 0.25 * k),
                               (0.36 * k, 0.31 * k, 0.29 * k)], "skirt2", "skirt", N=20, rag=lambda j: rag2[j],
                           wave=lambda i, j: 1.0 + 0.08 * math.sin(j * 2.3 + i * 1.7))
    for key, base, dark in (("skirt", C["robe2"], C["robe3"]), ("skirt2", C["robe"], C["robe2"]), ("sleeve", C["robe"], C["robe2"])):
        r = w.L[key]
        cv.rect(r, base)
        cv.strokes(r, 500, 26, 1.6, (dark,), angle=90, jitter=4, alpha=0.45, seed=hash(key) % 50)     # long folds
        cv.noise(r, 0.08, cell=3, seed=3)
    for j in range(0, 24, 2):                                # sculpted wispy tendrils from the hem
        p0 = rings[-1][j]
        o = Vector((p0.x, p0.y, 0)).normalized()
        path = [(p0 + Vector((0, 0, 0.02 * k)), (o.y, -o.x, 0))]
        for kk in range(1, 5):
            t = kk / 4
            path.append((p0 + o * 0.05 * k * t + Vector((0.03 * k * math.sin(t * 6 + j), 0.03 * k * math.cos(t * 5 + j), -0.09 * k * t)),
                         (o.y, -o.x, 0)))
        MK.strip(w, path, [0.03 * k * (1 - 0.85 * (kk / 4)) for kk in range(5)], 0.008 * k, "skirt", "x1", cap=C["robe2"])
    cv.rect(w.L["x1"], C["robe2"])
    cv.strokes(w.L["x1"], 120, 14, 1.4, (C["robe3"], C["robe"]), angle=90, jitter=8, alpha=0.6, seed=4)
    # extremely long, wild, tangled crimson hair, past the waist
    import investigator_kit as K
    sh = K.hair_shell(w.f, [(1.82 * k, 0.004, 0.004, 0.005, 0, 0.002), (1.81 * k, 0.07 * k, 0.065 * k, 0.08 * k, 4, 0.02 * k),
                            (1.78 * k, 0.1 * k, 0.098 * k, 0.11 * k, 10, 0.026 * k), (1.73 * k, 0.11 * k, 0.11 * k, 0.12 * k, 26, 0.03 * k),
                            (1.67 * k, 0.12 * k, 0.11 * k, 0.13 * k, 44, 0.034 * k), (1.6 * k, 0.13 * k, 0.1 * k, 0.14 * k, 54, 0.034 * k),
                            (1.5 * k, 0.15 * k, 0.1 * k, 0.15 * k, 60, 0.03 * k), (1.35 * k, 0.17 * k, 0.1 * k, 0.16 * k, 66, 0.028 * k),
                            (1.15 * k, 0.18 * k, 0.1 * k, 0.17 * k, 72, 0.026 * k), (0.95 * k, 0.19 * k, 0.1 * k, 0.18 * k, 80, 0.022 * k)],
                       h.O.y - 0.085 * k + 0.0, M=13, bumps=lambda i: 0.016 * k if i >= 3 else 0.0,
                       rag=[float(v) * k for v in (0, -0.08, -0.02, -0.12, 0, -0.06, -0.1, -0.03, -0.11, 0, -0.07, -0.02, 0)],
                       rect=w.L["hair"], colour=C["hair"])
    TK.hair_strands(cv, w.L["hair"], C["hair"], C["hair2"], C["hair3"], seed=5, length=26, curl=0.9, width=1.6)
    for kk in range(10):                                     # wild strands flaring out
        a = math.radians(60 + kk * 24)
        base = Vector((math.sin(a) * 0.12 * k, h.O.y - 0.085 * k - math.cos(a) * 0.12 * k, 1.66 * k))
        o = Vector((math.sin(a), -math.cos(a), 0))
        path = [(base, 0.02 * k, 0.008 * k), (base + o * 0.1 * k + Vector((0, 0, -0.2 * k)), 0.018 * k, 0.007 * k),
                (base + o * 0.16 * k + Vector((0.03 * k, 0, -0.5 * k)), 0.012 * k, 0.005 * k),
                (base + o * 0.2 * k + Vector((0, 0.03 * k, -0.75 * k)), 0.003 * k, 0.002 * k)]
        MK.tube(w, path, "x2", "hair", n=4, ref=(0, 0, 1), res=6)
    TK.hair_strands(cv, w.L["x2"], C["hair"], C["hair2"], C["hair3"], seed=6, length=20)
    return w


def _float_skin(k):
    hair = z_weights([(1.9 * k, {"head": 1.0}), (1.55 * k, {"head": 1.0}), (1.42 * k, {"head": 0.5, "neck": 0.5}),
                      (1.2 * k, {"neck": 0.3, "chest": 0.7}), (0.9 * k, {"chest": 0.5, "spine": 0.5})])
    return dict(FLOAT_SKIN, skirt=skirt_weights(k), hair=hair)


_FLY = {**_sym("upperarm", 0.95, 0.2, 0.1), **_sym("forearm", 0.9, 0.0, 0.3)}
BANSHEE_BASE = {**_sym("upperarm", 0.6, 0.1, -0.75), **_sym("forearm", 0.4, -0.3, -0.85), "head": ("r", (-4, 0, 0))}
BANSHEE_SHOTS = {
    "Hit": (0.417, [(0.0, None), (0.1, _p(spine=(-12, 0, 6), chest=(-10, 0, 0), head=(-18, 0, 12), jaw=(20, 0, 0),
                                          hips_loc=(0, 0.1, 0.1))), (0.417, None)]),
    "Death": (1.5, [(0.0, None), (0.3, _p(_FLY, head=(-30, 0, 0), jaw=(40, 0, 0), hips_loc=(0, 0, 0.2))),
                    (0.9, _p(spine=(30, 0, 0), chest=(20, 0, 0), head=(20, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0, -0.4))),
                    (1.5, _p(spine=(50, 0, 0), chest=(30, 0, 0), head=(30, 0, 0), hips_loc=(0, 0, -0.75)))]),
    "Attack_Close": (0.75, [(0.0, None), (0.2, _p(_FLY, spine=(-10, 0, 0), hips_loc=(0, 0.1, 0.1))),
                            ("H", _p(_sym("upperarm", 0.3, -1, 0.0), _sym("forearm", 0.15, -1, -0.1), spine=(24, 0, 0),
                                     jaw=(30, 0, 0), hips_loc=(0, -0.3, -0.05))), (0.75, None)]),
    # Perch: rises up high to a rooftop, robe streaming, arms spread like wings.
    "Perch": (1.25, [(0.0, None), ("H", _p(_FLY, spine=(-10, 0, 0), head=(-10, 0, 0), hips_loc=(0, 0.05, 0.6))),
                     (0.9, _p(_FLY, spine=(-6, 0, 0), hips_loc=(0, 0, 0.7))), (1.25, None)]),
    # Keen: the wail: head thrown back, jaw wide, arms flung out and rigid.
    "Keen": (1.5, [(0.0, None), (0.3, _p(_sym("upperarm", 0.4, -0.3, -0.8), spine=(10, 0, 0), head=(10, 0, 0))),
                   ("H", _p(_FLY, spine=(-16, 0, 0), chest=(-12, 0, 0), neck=(-14, 0, 0), head=(-26, 0, 0), jaw=(55, 0, 0),
                            hips_loc=(0, 0, 0.15))),
                   (1.1, _p(_FLY, spine=(-14, 0, 0), chest=(-10, 0, 0), head=(-24, 0, 0), jaw=(50, 0, 0), hips_loc=(0, 0, 0.12))),
                   (1.5, None)]),
    # Swoop: drops onto the nearest player, diving, claws first.
    "Swoop": (1.0, [(0.0, None), (0.25, _p(_FLY, hips_loc=(0, 0.1, 0.45), spine=(-10, 0, 0))),
                    ("H", _p(_sym("upperarm", 0.3, -1, -0.1), _sym("forearm", 0.15, -1, -0.15), hips=(50, 0, 0), spine=(10, 0, 0),
                             head=(-30, 0, 0), jaw=(30, 0, 0), hips_loc=(0, -0.5, 0.0))),
                    (0.7, _p(_sym("upperarm", 0.4, -0.8, -0.4), hips=(20, 0, 0), jaw=(10, 0, 0), hips_loc=(0, -0.3, -0.02))),
                    (1.0, None)]),
}
BANSHEE_HITS = {"Attack_Close": 0.3, "Perch": 0.5, "Keen": 0.6, "Swoop": 0.4}
BANSHEE_LENGTHS = {"Idle": 3.0, "Walk": 1.5, "Run": 1.0, "Hit": 0.417, "Death": 1.5, "Attack_Close": 0.75, "Perch": 1.25,
                   "Keen": 1.5, "Swoop": 1.0}


def banshee():
    k = 1.9 / 1.8
    return MK.build("banshee", "floater", 1.9, ["Perch", "Keen", "Swoop"], FLOAT_LAYOUT, banshee_body, _float_skin(k),
                    lambda rig: MA.floater(rig, BANSHEE_BASE, BANSHEE_SHOTS, BANSHEE_HITS, BANSHEE_LENGTHS, hover=0.15),
                    glow=(1.0, 0.95, 0.9))


WHITE_C = MK.palette(skin="#dcdad6", skin_dk="#a8a4a0", vein="#4a4a5a", eye="#2a2a30", hair="#1e1a1a", hair2="#3a3030",
                     dress="#e4e0d6", dress2="#c4bcae", lace="#f2efe8", dirt="#7a6e5a", blood="#6e0c0c", blood2="#9a1414",
                     mouth="#2a0808", claw="#cfc8bc")


def white_lady_body(w):
    C, cv = WHITE_C, w.cv
    P = floater_body(w, dict(C=C, torso=[(0.0, 1.0, 0.11, 0.075, 0.08), (0.0, 1.12, 0.1, 0.07, 0.075),
                                          (0.0, 1.25, 0.12, 0.09, 0.075), (0.0, 1.36, 0.14, 0.095, 0.08),
                                          (0.0, 1.45, 0.125, 0.07, 0.07), (0.0, 1.52, 0.055, 0.045, 0.045)],
                             head=[(0.0, 0.048, 0.065, 0.05), (0.05, 0.072, 0.098, 0.072), (0.1, 0.075, 0.098, 0.078),
                                   (0.15, 0.066, 0.078, 0.074), (0.185, 0.044, 0.05, 0.058), (0.2, 0.02, 0.025, 0.035)],
                             jaw=[(0.06, 0.048, -0.05, -0.105), (0.13, 0.043, -0.05, -0.098), (0.18, 0.028, -0.05, -0.088)],
                             sleeve=[(0.044, 0.04), (0.04, 0.037), (0.036, 0.034), (0.034, 0.032), (0.03, 0.028)], finger=0.07))
    k, h = P["k"], P["head"]
    for key in ("neck", "head", "jaw", "hand"):
        r = w.L[key]
        cv.rect(r, C["skin"])
        cv.noise(r, 0.06, cell=4, seed=len(key) + 10)
        cv.strokes(r, 40, 10, 1.0, (C["vein"],), jitter=90, alpha=0.45, seed=len(key))       # dark veins
    hx0, hy0, hx1, hy1 = h.s.rect
    hw_, hh_ = hx1 - hx0, hy1 - hy0
    for u, sgn in ((0.43, 1), (0.57, -1)):                   # glaring eyes, brows knotted in rage
        x, _ = h.s.px(u, 0)
        cv.ellipse(x, hy0 + hh_ * 0.6, 7, 5, C["eye"], 0.9, within=h.s.rect)
        cv.line(x - 8, hy0 + hh_ * 0.5 - sgn * 3, x + 8, hy0 + hh_ * 0.5 + sgn * 3, 2.6, C["hair"], 0.9, within=h.s.rect)
    jr = w.L["jaw"]
    cv.rect((jr[0], jr[1], jr[0] + (jr[2] - jr[0]) * 0.4, jr[3]), C["mouth"])
    cv.strokes((jr[0] + (jr[2] - jr[0]) * 0.4, jr[1], jr[2], jr[3]), 40, 10, 1.8, (C["blood"], C["blood2"]), alpha=0.85, seed=11)
    for xa, xb in ((hx0, hx0 + hw_ * 0.07), (hx1 - hw_ * 0.07, hx1)):
        cv.rect((xa, hy0 + hh_ * 0.72, xb, hy1), C["mouth"])
    for sx in (1, -1):
        MK.eye(w, h.hp(0.15 * k, sx * 0.034 * k, 0.03 * k), h.fwd + h.side * sx * 0.3, h.up, 0.007 * k, 0.012 * k, 0.003 * k,
               rim=C["eye"])
    # the bodice: lace, dirt, blood down the front from the mouth
    s = P["torso"][0]
    cv.rect(s.rect, C["dress"])
    x0, y0, x1, y1 = s.rect
    for yy in range(int(y0), int(y1), 6):
        for xx in range(int(x0), int(x1), 6):
            cv.ellipse(xx + 3 * ((yy // 6) % 2), yy, 1.6, 1.6, C["lace"], 0.7, within=s.rect)
    cv.noise(s.rect, 0.1, cell=6, seed=12)
    for xx in (x0 + 4, x1 - 6):
        cv.strokes((xx - 8, y0, xx + 8, y0 + (y1 - y0) * 0.7), 40, 18, 2.4, (C["blood"], C["blood2"]), angle=90, jitter=8,
                   alpha=0.85, seed=int(xx))
    sr = w.L["sleeve"]                                       # lace sleeves, blood to the elbow
    cv.rect(sr, C["dress"])
    for yy in range(int(sr[1]), int(sr[3]), 6):
        for xx in range(int(sr[0]), int(sr[2]), 6):
            cv.ellipse(xx, yy, 1.4, 1.4, C["lace"], 0.7, within=sr)
    yb = sr[1] + (sr[3] - sr[1]) * 0.55
    cv.rect((sr[0], yb, sr[2], sr[3]), C["blood"], 0.85)
    cv.strokes((sr[0], yb - 20, sr[2], sr[3]), 120, 10, 2.0, (C["blood2"], C["blood"]), alpha=0.8, seed=13)
    hr = w.L["hand"]
    cv.rect(hr, C["blood"])
    cv.strokes(hr, 60, 8, 1.6, (C["blood2"],), alpha=0.8, seed=14)
    # the gown: a full skirt to the ground, a torn tulle layer over it; dirt at the hem
    import numpy as np
    rng = np.random.default_rng(15)
    rag = [float(rng.uniform(0.0, 0.06)) * k for _ in range(24)]
    sk, rings = MK.skirt(w, [(1.04 * k, 0.11 * k, 0.08 * k), (0.9 * k, 0.17 * k, 0.15 * k), (0.65 * k, 0.25 * k, 0.24 * k),
                             (0.38 * k, 0.32 * k, 0.31 * k), (0.12 * k, 0.37 * k, 0.36 * k)], "skirt", "skirt", N=24,
                         rag=lambda j: rag[j], wave=lambda i, j: 1.0 + 0.05 * math.sin(j * 3 + i))
    rag2 = [float(rng.uniform(0.04, 0.2)) * k for _ in range(20)]
    MK.skirt(w, [(1.0 * k, 0.125 * k, 0.09 * k), (0.8 * k, 0.21 * k, 0.19 * k), (0.55 * k, 0.29 * k, 0.28 * k),
                 (0.32 * k, 0.35 * k, 0.34 * k)], "skirt2", "skirt", N=20, rag=lambda j: rag2[j],
             wave=lambda i, j: 1.0 + 0.09 * math.sin(j * 2.1 + i * 1.3))
    for key, base, dark in (("skirt", C["dress"], C["dress2"]), ("skirt2", C["lace"], C["dress2"])):
        r = w.L[key]
        cv.rect(r, base)
        cv.strokes(r, 400, 28, 1.6, (dark,), angle=90, jitter=4, alpha=0.4, seed=hash(key) % 40)
        cv.rect((r[0], r[3] - (r[3] - r[1]) * 0.18, r[2], r[3]), C["dirt"], 0.6)
        cv.noise(r, 0.1, cell=5, seed=16)
    # messy dark hair, and the torn veil falling down her back (glowing faintly: the second material)
    import investigator_kit as K
    K.hair_shell(w.f, [(1.82 * k, 0.004, 0.004, 0.005, 0, 0.002), (1.81 * k, 0.065 * k, 0.06 * k, 0.075 * k, 6, 0.02 * k),
                       (1.78 * k, 0.092 * k, 0.09 * k, 0.1 * k, 12, 0.024 * k), (1.73 * k, 0.1 * k, 0.1 * k, 0.11 * k, 28, 0.026 * k),
                       (1.66 * k, 0.106 * k, 0.1 * k, 0.118 * k, 48, 0.026 * k), (1.58 * k, 0.11 * k, 0.095 * k, 0.122 * k, 58, 0.024 * k),
                       (1.48 * k, 0.12 * k, 0.09 * k, 0.13 * k, 64, 0.02 * k)], h.O.y - 0.085 * k, M=11,
                 bumps=lambda i: 0.012 * k if i >= 2 else 0.0, rag=[float(v) * k for v in (0, -0.05, -0.02, -0.07, 0, -0.04, -0.06, 0, -0.05, -0.02, 0)],
                 rect=w.L["hair"], colour=C["hair"])
    TK.hair_strands(cv, w.L["hair"], C["hair"], (0.05, 0.04, 0.04), C["hair2"], seed=17, length=16, curl=1.2, width=1.5)
    # the torn veil: draped over the crown and down her back to the waist, ragged, glowing faintly
    import investigator_kit as K
    yc = h.O.y - 0.085 * k
    rows = [(1.86 * k, 0.03 * k, 0.03 * k, 0.04 * k, 0, 0.006 * k), (1.84 * k, 0.1 * k, 0.09 * k, 0.12 * k, 40, 0.008 * k),
            (1.75 * k, 0.13 * k, 0.11 * k, 0.15 * k, 60, 0.008 * k), (1.6 * k, 0.16 * k, 0.12 * k, 0.17 * k, 70, 0.008 * k),
            (1.4 * k, 0.2 * k, 0.12 * k, 0.2 * k, 78, 0.008 * k), (1.15 * k, 0.24 * k, 0.12 * k, 0.24 * k, 86, 0.008 * k)]
    rings = []
    for i, (z, a_, f_, b_, t0, th) in enumerate(rows):
        r = K.hair_arc(z, a_, f_, b_, t0, th, yc, 9, lo=max(t0, 1), hi=360 - max(t0, 1))
        if i == len(rows) - 1:
            for kk in range(9):
                dz = (0.05 + 0.12 * ((kk * 7) % 5) / 4) * k
                r[kk].z -= dz
                r[17 - kk].z -= dz
        rings.append(r)
    first = len(w.B.faces)
    w.B.loft(rings, "veil", lambda i, j: (0.92, 0.92, 0.96), cap0=(0.92, 0.92, 0.96), cap1=(0.92, 0.92, 0.96))
    for f in range(first, len(w.B.faces)):
        w.glow.add(f)
    return w


WHITE_BASE = {**_sym("upperarm", 0.55, 0.05, -0.8), **_sym("forearm", 0.4, -0.35, -0.8),
              "hand_L": ("r", (-20, 0, 0)), "hand_R": ("r", (-20, 0, 0)), "head": ("r", (6, 0, 0)), "neck": ("r", (6, 0, 0))}
WHITE_SHOTS = {
    "Hit": BANSHEE_SHOTS["Hit"],
    "Attack_Close": BANSHEE_SHOTS["Attack_Close"],
    # Infatuation: rises in the house she chose, arms opening, head tilting, almost tender.
    "Infatuation": (1.5, [(0.0, _p(spine=(30, 0, 0), chest=(16, 0, 0), head=(20, 0, 0), hips_loc=(0, 0, -0.4))),
                          ("H", _p(_sym("upperarm", 0.8, -0.4, -0.3), _sym("forearm", 0.6, -0.7, 0.1), spine=(-4, 0, 0),
                                   head=(0, 14, 0), hips_loc=(0, 0, 0.05))),
                          (1.1, _p(_sym("upperarm", 0.8, -0.4, -0.3), _sym("forearm", 0.6, -0.7, 0.1), head=(0, 14, 0))),
                          (1.5, None)]),
    # Wrath: a furious lunge, bloody hands clawing, the mouth snarling.
    "Wrath": (0.9, [(0.0, None), (0.25, _p(_FLY, spine=(-12, 0, 0), head=(-10, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.1, 0.05))),
                    ("H", _p(_sym("upperarm", 0.25, -1, 0.05), _sym("forearm", 0.1, -1, 0.0), spine=(26, 0, 0), chest=(12, 0, 0),
                             head=(-14, 0, 0), jaw=(38, 0, 0), hips_loc=(0, -0.35, 0.0))),
                    (0.6, _p(_sym("upperarm", 0.3, -0.9, -0.3), spine=(20, 0, 0), jaw=(16, 0, 0), hips_loc=(0, -0.28, 0.0))),
                    (0.9, None)]),
    # Regret: hands to her face, bowed, then a wail that fills the house.
    "Regret": (1.75, [(0.0, None), (0.4, _p(_sym("upperarm", 0.15, -0.8, -0.4), _sym("forearm", -0.5, -0.3, 0.8), spine=(20, 0, 0),
                                            chest=(10, 0, 0), head=(26, 0, 0))),
                      ("H", _p(_sym("upperarm", 0.8, 0.0, -0.4), _sym("forearm", 0.7, -0.2, -0.2), spine=(-14, 0, 0),
                               chest=(-10, 0, 0), head=(-26, 0, 0), jaw=(50, 0, 0), hips_loc=(0, 0, 0.1))),
                      (1.3, _p(_sym("upperarm", 0.8, 0.0, -0.4), spine=(-12, 0, 0), head=(-22, 0, 0), jaw=(44, 0, 0))),
                      (1.75, None)]),
}
WHITE_HITS = {"Attack_Close": 0.3, "Infatuation": 0.6, "Wrath": 0.36, "Regret": 0.7}
WHITE_LENGTHS = {"Idle": 3.0, "Walk": 1.5, "Run": 1.0, "Hit": 0.417, "Attack_Close": 0.75, "Infatuation": 1.5, "Wrath": 0.9,
                 "Regret": 1.75}


def white_lady():
    k = 1.75 / 1.8
    return MK.build("white-lady", "floater", 1.75, ["Infatuation", "Wrath", "Regret"], FLOAT_LAYOUT, white_lady_body,
                    dict(_float_skin(k), veil=z_weights([(1.9 * k, {"head": 1.0}), (1.6 * k, {"head": 0.7, "neck": 0.3}),
                                                         (1.3 * k, {"neck": 0.3, "chest": 0.7}), (0.8 * k, {"spine": 1.0})])),
                    lambda rig: MA.floater(rig, WHITE_BASE, WHITE_SHOTS, WHITE_HITS, WHITE_LENGTHS, hover=0.08,
                                           drop=("Attack_Ranged", "Death")),
                    glow=(0.85, 0.9, 1.0), glow_strength=1.5)


# ============================================================================================
# Ushi-Oni
# ============================================================================================

USHI_C = MK.palette(chitin="#6e1410", chitin2="#2a0a0a", chitin3="#a8281c", spike="#1a0a0a", barnacle="#cfc6b0",
                    barnacle2="#8a8270", fur="#141214", fur2="#262224", horn="#d8cdb0", horn2="#6a5e4a", nose="#2a1e1e",
                    foam="#f2f0ea", gum="#4a1414", claw="#1a0a0a")
USHI_LAYOUT = {"shell": (0, 0, 256, 256), "head": (256, 0, 512, 160), "jaw": (256, 160, 384, 224),
               "neck": (384, 160, 512, 288), "leg": (256, 224, 384, 480), "pincer": (384, 288, 512, 480),
               "horn": (0, 256, 128, 320), "x1": (128, 256, 256, 384), "x2": (0, 384, 256, 504)}


def ushi_body(w):
    C, cv = USHI_C, w.cv
    k = w.H("hips").z / 0.9
    # the carapace: a wide, low, spiked shell from the abdomen (back) to the front
    keys = [(0.75 * k, 0.9 * k, 0.2 * k, 0.12 * k, 0.1 * k), (0.62 * k, 0.9 * k, 0.45 * k, 0.24 * k, 0.24 * k),
            (0.4 * k, 0.92 * k, 0.62 * k, 0.28 * k, 0.32 * k), (0.12 * k, 0.95 * k, 0.7 * k, 0.28 * k, 0.36 * k),
            (-0.15 * k, 0.97 * k, 0.66 * k, 0.26 * k, 0.33 * k), (-0.38 * k, 1.0 * k, 0.5 * k, 0.24 * k, 0.26 * k),
            (-0.5 * k, 1.02 * k, 0.32 * k, 0.2 * k, 0.2 * k)]
    s, rings, centres, rows = MK.torso(w, keys, 15, "shell", tag="shell", N=28, p=2.2, forward=True,
                                       bump=lambda i, j: 0.06 if (j % 4 == 0 and 9 <= j <= 19) else 0.0,
                                       cap0=C["chitin2"], cap1=C["chitin2"])
    cv.rect(s.rect, C["chitin"])
    cv.noise(s.rect, 0.25, cell=6, seed=1)
    x0, y0, x1, y1 = s.rect
    for v in range(8):                                       # plate seams and crimson/black banding
        y = y0 + (y1 - y0) * (0.1 + 0.11 * v)
        cv.line(x0, y, x1, y + 3, 2.0, C["chitin2"], 0.8)
    cv.rect((x0 + (x1 - x0) * 0.35, y0, x0 + (x1 - x0) * 0.65, y1), C["chitin3"], 0.35)
    import numpy as np
    rng = np.random.default_rng(2)
    for _ in range(70):                                      # barnacles
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        cv.ellipse(x, y, 3, 3, C["barnacle"], 0.9, within=s.rect)
        cv.ellipse(x, y, 1.2, 1.2, C["barnacle2"], 1.0, within=s.rect)
    for i in range(2, len(rings) - 2):                       # jagged spikes over the shell
        for j in (10, 12, 14, 16, 18):
            if (i + j) % 3 == 0:
                p0 = rings[i][j]
                MK.tuft(w, p0, p0 - centres[i] + Vector((0, 0, 0.3)), 0.16 * k * (0.7 + 0.3 * (j == 14)), 0.05 * k,
                        C["spike"], "shell", back=(0, 0.04 * k, 0))
        for j in (6, 22):
            p0 = rings[i][j]
            if i % 2:
                MK.tuft(w, p0, p0 - centres[i], 0.1 * k, 0.04 * k, C["chitin3"], "shell", back=(0, 0.02 * k, 0))
    for _ in range(14):                                      # barnacle lumps standing proud
        i, j = int(rng.integers(3, len(rings) - 3)), int(rng.integers(8, 20))
        p0 = rings[i][j]
        MK.tuft(w, p0, p0 - centres[i], 0.03 * k, 0.03 * k, C["barnacle"], "shell", back=(0, 0, 0))
    # legs: six thick jointed legs, spiked
    for n in (1, 2, 3):
        for s_, sx in (("L", 1), ("R", -1)):
            th, sh, ft = f"leg{n}_thigh_{s_}", f"leg{n}_shin_{s_}", f"leg{n}_foot_{s_}"
            pts = [w.H(th) - (w.T(th) - w.H(th)).normalized() * 0.08 * k, w.H(th), (w.H(th) + w.T(th)) / 2, w.T(th),
                   (w.H(sh) + w.T(sh)) / 2, w.T(sh), w.T(ft)]
            rad = [0.1, 0.1, 0.09, 0.085, 0.07, 0.055, 0.015]
            MK.tube(w, [(p, r * k, r * k * 0.9) for p, r in zip(pts, rad)], "leg", f"leg{n}_{s_}", n=10, ref=(0, 0, 1),
                    res=12, bulge=lambda i, j: 1.18 if (i in (3, 4, 8) and j % 2 == 0) else 1.0)
            for t in (0.3, 0.7):                             # spikes along the legs
                p = w.H(sh) + (w.T(sh) - w.H(sh)) * t
                MK.tuft(w, p + Vector((0, 0, 0.05 * k)), (sx * 0.3, 0, 1), 0.09 * k, 0.025 * k, C["spike"], f"leg{n}_{s_}",
                        back=(0, 0, 0))
    r = w.L["leg"]
    cv.rect(r, C["chitin"])
    cv.noise(r, 0.22, cell=4, seed=3)
    for v in (0.36, 0.62):                                    # dark joints
        y = r[1] + (r[3] - r[1]) * v
        cv.rect((r[0], y - 4, r[2], y + 4), C["chitin2"], 0.85)
    cv.rect((r[0], r[1] + (r[3] - r[1]) * 0.85, r[2], r[3]), C["spike"])       # black tips
    xm = (r[0] + r[2]) / 2
    cv.rect((xm - 12, r[1], xm + 12, r[3]), C["chitin3"], 0.5)                # a paler ridge on top
    # pincers: heavy claws, the lower blade on its own bone
    for s_, sx in (("L", 1), ("R", -1)):
        u_, l_ = f"pincer_upper_{s_}", f"pincer_lower_{s_}"
        a, b = w.H(u_), w.T(u_)
        MK.tube(w, [(a - (b - a).normalized() * 0.08 * k, 0.09 * k, 0.09 * k), (a, 0.1 * k, 0.1 * k), ((a + b) / 2, 0.12 * k, 0.1 * k),
                    (b, 0.14 * k, 0.11 * k)], "pincer", f"pinu_{s_}", n=10, ref=(0, 0, 1), res=7, cap1=C["chitin2"])
        d = (w.T(l_) - w.H(l_))
        tip_u = b + d * 0.85 + Vector((0, 0, 0.12 * k))
        MK.tube(w, [(b + Vector((0, 0, 0.04 * k)), 0.1 * k, 0.07 * k), (b + d * 0.5 + Vector((0, 0, 0.09 * k)), 0.07 * k, 0.05 * k),
                    (tip_u, 0.012 * k, 0.012 * k)], "pincer", f"pinu_{s_}", n=8, ref=(0, 0, 1), res=6)
        MK.tube(w, [(w.H(l_) - Vector((0, 0, 0.03 * k)), 0.08 * k, 0.06 * k), ((w.H(l_) + w.T(l_)) / 2 - Vector((0, 0, 0.02 * k)), 0.06 * k, 0.045 * k),
                    (w.T(l_), 0.012 * k, 0.012 * k)], "pincer", f"pinl_{s_}", n=8, ref=(0, 0, 1), res=6)
    r = w.L["pincer"]
    cv.rect(r, C["chitin3"])
    cv.noise(r, 0.25, cell=4, seed=4)
    cv.strokes(r, 120, 10, 2.0, (C["chitin2"],), angle=90, jitter=30, alpha=0.6, seed=5)
    # the ox: a massive black neck and head thrust from the front of the shell
    hd = w.H("head")
    n0 = Vector((0, -0.35 * k, 1.02 * k))
    MK.tube(w, [(n0, 0.32 * k, 0.3 * k), ((n0 + hd) / 2 + Vector((0, 0, 0.06 * k)), 0.3 * k, 0.28 * k),
                (hd + Vector((0, 0.04 * k, 0.04 * k)), 0.24 * k, 0.22 * k)], "neck", "oxneck", n=18, ref=(0, 0, 1), res=6,
            bulge=lambda i, j: 1.08 if (j % 3 == 0) else 1.0)
    TK.fur(cv, w.L["neck"], C["fur"], (0.02, 0.02, 0.02), C["fur2"], seed=6, length=8)
    h = MK.Head(w, hd + Vector((0, 0.06 * k, 0.04 * k)), (0, -1, -0.3),
                [(d * k, a * k, t * k, b * k) for d, a, t, b in ((-0.05, 0.16, 0.16, 0.14), (0.05, 0.22, 0.2, 0.17),
                                                                  (0.15, 0.2, 0.17, 0.15), (0.25, 0.16, 0.12, 0.12),
                                                                  (0.35, 0.15, 0.1, 0.1), (0.42, 0.14, 0.09, 0.08),
                                                                  (0.46, 0.1, 0.06, 0.05))],
                "head", res=12, cap0=C["fur"], cap1=C["nose"])
    TK.fur(cv, h.s.rect, C["fur"], (0.02, 0.02, 0.02), C["fur2"], seed=7, length=6, angle=0)
    hx0, hy0, hx1, hy1 = h.s.rect
    cv.rect((hx0 + (hx1 - hx0) * 0.3, hy0 + (hy1 - hy0) * 0.85, hx0 + (hx1 - hx0) * 0.7, hy1), C["nose"])
    for xa, xb in ((hx0, hx0 + (hx1 - hx0) * 0.07), (hx1 - (hx1 - hx0) * 0.07, hx1)):
        cv.rect((xa, hy0 + (hy1 - hy0) * 0.6, xb, hy1), C["gum"])
    for sx in (1, -1):
        MK.eye(w, h.hp(0.17 * k, sx * 0.17 * k, 0.08 * k), h.fwd * 0.6 + h.side * sx * 0.7 + h.up * 0.3, h.up, 0.025 * k, 0.04 * k,
               0.01 * k)
        for nn in (0.03,):                                    # flared nostrils
            b0 = h.hp(0.44 * k, sx * 0.05 * k, 0.03 * k)
            MK.cone(w, b0, b0 + h.fwd * 0.04 * k + h.side * sx * 0.03 * k, 0.03 * k, C["nose"], "head", sides=5)
        # thick, curved, scarred horns
        base = h.hp(0.08 * k, sx * 0.18 * k, 0.15 * k)
        path = []
        for m in range(8):
            t = m / 7
            ang = t * 2.2
            p = base + h.side * sx * (0.35 * k * math.sin(ang * 0.8)) + h.up * (0.25 * k * math.sin(ang)) + h.fwd * (0.15 * k * (1 - math.cos(ang)))
            path.append((p, 0.07 * k * (1 - 0.85 * t) + 0.008 * k, 0.07 * k * (1 - 0.85 * t) + 0.008 * k))
        MK.tube(w, path, "horn", "head", n=8, ref=(0, 0, 1), res=10, cap1=C["horn"])
        for m in range(4):                                    # foam at the corners of the mouth
            f0 = h.hp((0.3 + 0.04 * m) * k, sx * 0.13 * k, -0.07 * k)
            MK.tuft(w, f0, h.side * sx + h.up * -0.5, 0.04 * k, 0.025 * k, C["foam"], "jaw", back=(0, 0, -0.01 * k))
    r = w.L["horn"]
    cv.rect(r, C["horn"])
    cv.strokes(r, 80, 8, 1.4, (C["horn2"],), angle=0, jitter=10, alpha=0.7, seed=8)
    sj = MK.jaw(w, h, [(d * k, a * k, t * k, b * k) for d, a, t, b in ((0.1, 0.17, -0.12, -0.22), (0.22, 0.14, -0.1, -0.19),
                                                                         (0.34, 0.12, -0.08, -0.15), (0.42, 0.09, -0.07, -0.12))],
                "jaw", res=7, cap0=C["fur"], cap1=C["fur"])
    TK.fur(cv, sj.rect, C["fur"], (0.02, 0.02, 0.02), C["fur2"], seed=9, length=5, angle=0)
    cv.rect((sj.rect[0], sj.rect[1], sj.rect[0] + (sj.rect[2] - sj.rect[0]) * 0.35, sj.rect[3]), C["gum"])
    cv.strokes((sj.rect[0] + 30, sj.rect[1], sj.rect[2], sj.rect[3]), 50, 6, 2.2, (C["foam"],), alpha=0.8, seed=10)
    return w


USHI_SKIN = {
    "shell": ["hips", "chest"], "oxneck": ["chest", "head"], "head": ["head"], "jaw": ["jaw"],
    "leg1": ["chest", "leg1_thigh_{s}", "leg1_shin_{s}", "leg1_foot_{s}"],
    "leg2": ["chest", "leg2_thigh_{s}", "leg2_shin_{s}", "leg2_foot_{s}"],
    "leg3": ["hips", "leg3_thigh_{s}", "leg3_shin_{s}", "leg3_foot_{s}"],
    "pinu": ["pincer_upper_{s}"], "pinl": ["pincer_lower_{s}"],
}


def _pinch(open_, lift=0.0, fwd=0.0):
    p = {}
    for s, sx in (("L", 1), ("R", -1)):
        p[f"pincer_upper_{s}"] = ("r", (-lift, 0, -sx * fwd))
        p[f"pincer_lower_{s}"] = ("r", (-open_, 0, 0))
    return p


USHI_BASE = {"jaw": ("r", (10, 0, 0)), "head": ("r", (4, 0, 0))}
USHI_SHOTS = {
    "Hit": (0.417, [(0.0, None), (0.1, _p(_pinch(20, 20), chest=(-6, 0, 0), head=(-16, 0, 10), jaw=(26, 0, 0), hips_loc=(0, 0.1, 0.03))),
                    (0.417, None)]),
    "Attack_Close": (0.75, [(0.0, None), (0.25, _p(_pinch(-30, 20, 10), head=(-12, 0, 0), hips_loc=(0, 0.08, 0))),
                            ("H", _p(_pinch(10, -10, -15), head=(16, 0, 0), jaw=(30, 0, 0), chest=(6, 0, 0), hips_loc=(0, -0.2, -0.04))),
                            (0.75, None)]),
    # Abduct: both pincers lunge, clamp shut and lift the victim off the ground.
    "Abduct": (1.25, [(0.0, None), (0.3, _p(_pinch(-35, 10, 20), head=(-10, 0, 0), hips_loc=(0, 0.08, 0))),
                      ("H", _p(_pinch(8, -15, -10), chest=(8, 0, 0), jaw=(24, 0, 0), hips_loc=(0, -0.25, -0.05))),
                      (0.9, _p(_pinch(8, 40, -10), chest=(-6, 0, 0), head=(-10, 0, 0), jaw=(30, 0, 0), hips_loc=(0, -0.1, 0.04))),
                      (1.25, None)]),
    # Run Down: head lowered, horns forward, a charge.
    "Run_Down": (1.0, [(0.0, None), (0.25, _p(_pinch(0, 25, 0), head=(26, 0, 0), chest=(6, 0, 0), hips_loc=(0, 0.12, -0.06))),
                       ("H", _p(_pinch(0, 25, 0), head=(34, 0, 0), chest=(10, 0, 0), jaw=(14, 0, 0), hips_loc=(0, -0.45, -0.02))),
                       (0.7, _p(_pinch(0, 15, 0), head=(14, 0, 0), hips_loc=(0, -0.3, 0.0))), (1.0, None)]),
    # Miasma: rears up, roaring, the poisonous breath pouring out.
    "Miasma": (1.5, [(0.0, None), (0.35, _p(_pinch(-20, 30, 15), chest=(-12, 0, 0), head=(-26, 0, 0), jaw=(20, 0, 0),
                                            hips_loc=(0, 0.08, 0.12))),
                     ("H", _p(_pinch(-30, 40, 20), chest=(-16, 0, 0), head=(-34, 0, 0), jaw=(50, 0, 0), hips_loc=(0, 0.08, 0.18))),
                     (1.1, _p(_pinch(-25, 35, 20), chest=(-14, 0, 0), head=(-30, 6, 0), jaw=(46, 0, 0), hips_loc=(0, 0.06, 0.15))),
                     (1.5, None)]),
    "Death": (1.5, [(0.0, None), (0.3, _p(_pinch(-30, 30), head=(-30, 0, 0), jaw=(46, 0, 0), hips_loc=(0, 0, 0.1))),
                    (1.0, _p(_pinch(10, -20), head=(30, 0, 20), jaw=(20, 0, 0), chest=(10, 0, 0), hips_loc=(0, 0, -0.62))),
                    (1.5, _p(_pinch(10, -25), head=(34, 0, 26), jaw=(22, 0, 0), chest=(12, 0, 4), hips_loc=(0, 0, -0.66)))]),
}
USHI_HITS = {"Attack_Close": 0.3, "Abduct": 0.5, "Run_Down": 0.4, "Miasma": 0.6}
USHI_LENGTHS = {"Idle": 3.0, "Walk": 1.4, "Run": 0.9, "Hit": 0.417, "Death": 1.5, "Attack_Close": 0.75, "Abduct": 1.25,
                "Run_Down": 1.0, "Miasma": 1.5}


def _ushi_anims(rig):
    shots = dict(USHI_SHOTS)
    # Death: the legs curl in as it drops.
    curl = {}
    for n in (1, 2, 3):
        for s, sx in (("L", 1), ("R", -1)):
            curl[f"leg{n}_thigh_{s}"] = ("r", (0, -sx * 25, 0))
            curl[f"leg{n}_shin_{s}"] = ("r", (0, sx * 50, 0))
    nom, keys = shots["Death"]
    shots["Death"] = (nom, [(t, (MA.merge(p, curl) if (p and t != 0.3) else p)) for t, p in keys])
    MA.crab(rig, USHI_BASE, shots, USHI_HITS, USHI_LENGTHS)


def ushi_oni():
    return MK.build("ushi-oni", "many_legged", 2.2, ["Abduct", "Run Down", "Miasma"], USHI_LAYOUT, ushi_body, USHI_SKIN,
                    _ushi_anims, glow=(1.0, 0.1, 0.05))


# ============================================================================================
# Poltergeist
# ============================================================================================

POLT_C = MK.palette(wood="#6a4a30", wood2="#3e2a1a", frame="#8a6a30", frame2="#4a3a1a", glass="#2a3038", silver="#a8a8a4",
                    silver2="#6a6a66", paper="#d8d0bc", paper2="#9a9080", ink="#3a3430", stone="#3a3a40", stone2="#22222a",
                    stone3="#5a5a64", smoke="#2c2a34", book="#5a1e1e", book2="#1e3a2a", lamp="#b89a60", plate="#e0dcd2")
POLT_LAYOUT = {"wood": (0, 0, 128, 128), "frame": (128, 0, 256, 128), "paper": (256, 0, 384, 128), "stone": (384, 0, 512, 128),
               "smoke": (0, 128, 256, 256), "book": (256, 128, 384, 256), "silver": (384, 128, 512, 256),
               "x1": (0, 256, 256, 384)}
POLT_EXTRA = ["frame_2", "fork", "knife", "spoon", "page_1", "page_2", "page_3", "shard_1", "shard_2", "shard_3", "shard_4",
              "shard_5", "shard_6", "ribbon_1", "ribbon_2"]


def _polt_bones(rig):
    """Extra objects for the vortex, placed round a body-shaped hollow: head, shoulders, arms, torso."""
    spots = {"frame_2": (-0.55, 0.1, 1.45), "fork": (0.5, -0.25, 1.25), "knife": (-0.35, -0.3, 1.05), "spoon": (0.25, 0.35, 0.85),
             "page_1": (0.3, -0.25, 1.8), "page_2": (-0.25, 0.25, 1.7), "page_3": (0.6, 0.2, 1.55),
             "shard_1": (0.0, -0.28, 1.95), "shard_2": (0.36, 0.0, 1.6), "shard_3": (-0.36, 0.0, 1.6),
             "shard_4": (0.75, 0.0, 1.35), "shard_5": (-0.75, 0.0, 1.35), "shard_6": (0.0, 0.3, 1.1),
             "ribbon_1": (0.0, 0.0, 0.6), "ribbon_2": (0.0, 0.0, 1.25)}
    return [(n, p, (p[0], p[1], p[2] + 0.2), "root") for n, p in spots.items()]


def poltergeist_body(w):
    C, cv = POLT_C, w.cv
    B = w.B
    H = w.H
    def box(name, size, rect, rot=0.0):
        c = H(name)
        sx, sy, sz = size
        ca, sa = math.cos(rot), math.sin(rot)
        def P(x, y, z):
            return c + Vector((x * ca - y * sa, x * sa + y * ca, z))
        rings = [[P(-sx, -sy, -sz), P(sx, -sy, -sz), P(sx, sy, -sz), P(-sx, sy, -sz)],
                 [P(-sx, -sy, sz), P(sx, -sy, sz), P(sx, sy, sz), P(-sx, sy, sz)]]
        s = TK.Surface(w.L[rect], [0, 0.25, 0.5, 0.75], [0, 1])
        B.loft_tex(rings, name, s, cap0=(0.5, 0.5, 0.5), cap1=(0.6, 0.6, 0.6))

    # the chair: seat and broken legs
    c = H("chair")
    box("chair", (0.2, 0.2, 0.025), "wood", 0.4)
    for dx, dy, ln in ((0.17, 0.17, 0.35), (-0.17, 0.17, 0.4), (0.17, -0.17, 0.2), (-0.17, -0.17, 0.42)):
        p = c + Vector((dx, dy, 0))
        MK.tube(w, [(p, 0.02, 0.02), (p + Vector((0.02, 0.01, -ln)), 0.018, 0.018)], "wood", "chair", n=5)
    MK.tube(w, [(c + Vector((-0.17, 0.17, 0)), 0.02, 0.02), (c + Vector((-0.15, 0.2, 0.45)), 0.02, 0.02)], "wood", "chair", n=5)
    MK.tube(w, [(c + Vector((0.17, 0.17, 0)), 0.02, 0.02), (c + Vector((0.12, 0.22, 0.32)), 0.02, 0.02)], "wood", "chair", n=5)
    # the lamp, plates, books, frames
    lp = H("lamp")
    MK.tube(w, [(lp + Vector((0, 0, -0.25)), 0.08, 0.08), (lp + Vector((0, 0, -0.22)), 0.02, 0.02), (lp + Vector((0, 0, 0.15)), 0.02, 0.02),
                (lp + Vector((0, 0, 0.16)), 0.12, 0.12), (lp + Vector((0, 0, 0.3)), 0.06, 0.06)], "frame", "lamp", n=8)
    for n in ("plate_1", "plate_2", "plate_3"):
        p = H(n)
        MK.tube(w, [(p, 0.12, 0.12), (p + Vector((0, 0, 0.015)), 0.12, 0.12), (p + Vector((0, 0, 0.02)), 0.07, 0.07)], "silver", n,
                n=10, ref=(1, 0, 0), cap0=C["plate"], cap1=C["plate"])
    for n, rot in (("book_1", 0.3), ("book_2", -0.6)):
        box(n, (0.09, 0.13, 0.03), "book", rot)
    for n in ("frame", "frame_2"):
        p = H(n)
        for a, b in (((-0.18, -0.13), (0.18, -0.13)), ((0.18, -0.13), (0.18, 0.13)), ((0.18, 0.13), (-0.18, 0.13)), ((-0.18, 0.13), (-0.18, -0.13))):
            MK.tube(w, [(p + Vector((a[0], 0, a[1])), 0.02, 0.012), (p + Vector((b[0], 0, b[1])), 0.02, 0.012)], "frame", n, n=4,
                    ref=(0, 1, 0))
        box(n, (0.16, 0.006, 0.11), "x1")
    # silverware: bent fork, knife, spoon
    for n, ln, bend in (("fork", 0.2, 0.4), ("knife", 0.22, -0.2), ("spoon", 0.18, 0.5)):
        p = H(n)
        MK.tube(w, [(p, 0.008, 0.004), (p + Vector((0.05, 0, ln * 0.5)), 0.009, 0.004),
                    (p + Vector((0.05 + bend * 0.1, 0, ln)), 0.016 if n != "knife" else 0.012, 0.004)], "silver", n, n=4, ref=(0, 1, 0))
    for n in ("page_1", "page_2", "page_3"):                # torn, curling book pages
        p = H(n)
        MK.strip(w, [(p + Vector((0, 0, -0.08)), (1, 0.2, 0)), (p, (1, 0.1, 0.2)), (p + Vector((0.02, 0.03, 0.08)), (1, -0.1, 0.3))],
                 (0.07, 0.075, 0.06), 0.003, n, "paper", cap=C["paper"])
    for k, n in enumerate([f"shard_{i}" for i in range(1, 7)]):    # jagged stone shards
        p = H(n)
        d = Vector((math.sin(k * 2.1), math.cos(k * 1.7), 0.6)).normalized()
        MK.cone(w, p - d * 0.1, p + d * 0.2, 0.06, C["stone"], n, sides=4, ref=(0, 0, 1))
        MK.cone(w, p - d * 0.1, p - d * 0.25 + Vector((0.05, 0, 0)), 0.06, C["stone2"], n, sides=4, ref=(0, 0, 1))
    # smoke-stone ribbons spiralling round the hollow body
    for n, z0, z1, r0, turns in (("ribbon_1", 0.25, 1.15, 0.45, 1.3), ("ribbon_2", 0.95, 2.05, 0.38, 1.1)):
        path = []
        for m in range(16):
            t = m / 15
            a = turns * math.tau * t
            r = r0 * (1 + 0.25 * math.sin(t * 5))
            p = Vector((math.cos(a) * r, math.sin(a) * r, z0 + (z1 - z0) * t))
            tang = Vector((-math.sin(a), math.cos(a), 0.2))
            path.append((p, tang.cross(Vector((0, 0, 1))).normalized() * 0 + Vector((0, 0, 1)) * 0 + Vector((math.cos(a), math.sin(a), 0))))
        MK.strip(w, path, [0.06 * math.sin(math.pi * (0.05 + 0.9 * m / 15)) + 0.01 for m in range(16)], 0.025, n, "smoke",
                 cap=C["smoke"])
    # The silhouette: shards, splinters and pages packed round a body-shaped hollow (head, shoulders,
    # outstretched arms, torso), each riding the nearest object's bone.
    import numpy as np
    rng = np.random.default_rng(21)
    outline = []
    for m in range(14):                                      # the head
        a = 2 * math.pi * m / 14
        outline.append(Vector((math.cos(a) * 0.17, math.sin(a) * 0.12 * 0 + 0.0, 1.75 + math.sin(a) * 0.2)))
    for x in np.linspace(-0.95, 0.95, 20):                   # shoulders and outstretched arms
        for z in (1.58, 1.36):
            outline.append(Vector((x, 0.0, z + 0.12 * abs(x) * (-1 if z > 1.5 else -1))))
    for z in np.linspace(0.45, 1.3, 9):                      # the torso's sides
        for x in (-0.28, 0.28):
            outline.append(Vector((x * (1 + 0.3 * (1.3 - z)), 0.0, z)))
    names = [n for n in POLT_PARTS]
    rests = {n: H(n) for n in names}
    for m, p in enumerate(outline):
        p = p + Vector((rng.uniform(-0.04, 0.04), rng.uniform(-0.25, 0.25), rng.uniform(-0.04, 0.04)))
        n = min(names, key=lambda q: (rests[q] - p).length)
        kind = m % 3
        d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))).normalized()
        if kind == 0:                                        # a stone shard
            MK.cone(w, p - d * 0.05, p + d * 0.12, 0.035, C["stone"] if m % 2 else C["stone3"], n, sides=4, ref=(0, 0, 1))
        elif kind == 1:                                      # a splinter of wood
            MK.cone(w, p - d * 0.08, p + d * 0.1, 0.015, C["wood"], n, sides=3, ref=(0, 0, 1))
        else:                                                # a torn page
            q = d.cross(Vector((0, 0, 1))).normalized() if abs(d.z) < 0.9 else Vector((1, 0, 0))
            ids = B.ring([p - q * 0.05 - d * 0.04, p + q * 0.05 - d * 0.04, p + q * 0.04 + d * 0.05, p - q * 0.05 + d * 0.04], n)
            B.face(ids, C["paper"])
            ids2 = B.ring([v + d.cross(q) * 0.003 for v in (p - q * 0.05 + d * 0.04, p + q * 0.04 + d * 0.05, p + q * 0.05 - d * 0.04,
                                                            p - q * 0.05 - d * 0.04)], n)
            B.face(ids2, C["paper2"])
    for key, base, dark in (("wood", C["wood"], C["wood2"]), ("frame", C["frame"], C["frame2"]), ("paper", C["paper"], C["paper2"]),
                            ("book", C["book"], C["book2"]), ("silver", C["silver"], C["silver2"]), ("x1", C["glass"], C["stone"])):
        r = w.L[key]
        cv.rect(r, base)
        cv.strokes(r, 120, 10, 1.3, (dark,), angle=0, jitter=8, alpha=0.6, seed=len(key))
    pr = w.L["paper"]
    for yy in range(int(pr[1]) + 8, int(pr[3]), 6):
        cv.line(pr[0] + 8, yy, pr[2] - 8, yy, 1.0, C["ink"], 0.5)
    r = w.L["smoke"]
    cv.rect(r, C["smoke"])
    cv.strokes(r, 600, 20, 2.0, (C["stone2"], C["stone3"]), angle=90, jitter=6, alpha=0.5, seed=3)
    cv.rect(w.L["stone"], C["stone"])
    return w


POLT_PARTS = ["chair", "lamp", "plate_1", "plate_2", "plate_3", "book_1", "book_2", "frame"] + POLT_EXTRA
POLT_SHOTS = {
    "Hit": (0.417, [(0.0, None), (0.12, dict(spread=1.35, lift=0.05)), (0.417, None)]),
    "Attack_Close": (0.75, [(0.0, None), (0.2, dict(spread=0.8)), ("H", dict(fling=0.4, spread=1.1)), (0.75, None)]),
    # Torment: the whole cloud whirls faster and wider, rising.
    "Torment": (1.5, [(0.0, None), (0.3, dict(spread=1.3, speed=2.0, lift=0.1)), ("H", dict(spread=1.7, speed=3.5, lift=0.25)),
                      (1.1, dict(spread=1.6, speed=3.0, lift=0.2)), (1.5, None)]),
    # Heave: draws in tight, then hurls everything at its target.
    "Heave": (1.0, [(0.0, None), (0.3, dict(spread=0.6, speed=1.5)), ("H", dict(spread=1.2, fling=0.9, speed=1.5)),
                    (0.7, dict(spread=1.1, fling=0.5)), (1.0, None)]),
}
POLT_HITS = {"Attack_Close": 0.3, "Torment": 0.6, "Heave": 0.4}
POLT_LENGTHS = {"Idle": 4.0, "Walk": 2.0, "Run": 1.5, "Hit": 0.417, "Attack_Close": 0.75, "Torment": 1.5, "Heave": 1.0}


def poltergeist():
    return MK.build("poltergeist", "rigid", 2.0, ["Torment", "Heave"], POLT_LAYOUT, poltergeist_body,
                    {n: [n] for n in POLT_PARTS}, lambda rig: MA.vortex(rig, POLT_PARTS, POLT_SHOTS, POLT_HITS, POLT_LENGTHS),
                    extra_bones=_polt_bones, glow=(0.6, 0.7, 1.0))


# ============================================================================================
# Adze
# ============================================================================================

ADZE_C = MK.palette(membrane="#b9ad80", membrane2="#958a60", bruise="#6a3a6a", bruise2="#3e2240", vein="#7a2a4a",
                    hair="#3a2e22", ichor="#b0c040", hole="#1a1410", fly="#1c1c18", fly2="#3a3a30", wing="#b8bcb0",
                    eye="#7a1a12", leg="#141410", thread="#c8c0a8")
ADZE_LAYOUT = {"pod": (0, 0, 256, 320), "fly": (256, 0, 384, 128), "wing": (384, 0, 512, 128), "x1": (256, 128, 512, 256)}
POD_BONES = ["pod_1", "pod_2", "pod_3"]
FLIES = [("fly_1", 0.9, 0, "pod_2"), ("fly_2", 1.3, 110, "pod_2"), ("fly_3", 0.6, 200, "pod_1"), ("fly_4", 1.6, 290, "pod_3"),
         ("fly_5", 1.1, 250, "pod_2"), ("fly_6", 1.85, 40, "pod_3"), ("fly_7", 0.45, 70, "pod_1"), ("fly_8", 1.5, 170, "pod_2")]


def pod_radius(z):
    pts = [(0.0, 0.3), (0.15, 0.48), (0.4, 0.64), (0.8, 0.76), (1.2, 0.74), (1.6, 0.62), (1.95, 0.42), (2.2, 0.2), (2.32, 0.04)]
    for (a, ra), (b, rb) in zip(pts, pts[1:]):
        if z <= b:
            t = (z - a) / (b - a)
            return ra + (rb - ra) * (t * t * (3 - 2 * t))
    return 0.04


def _adze_bones(rig):
    out = [("pod_1", (0, 0, 0.0), (0, 0, 0.78), "root"), ("pod_2", (0, 0, 0.78), (0, 0, 1.56), "pod_1"),
           ("pod_3", (0, 0, 1.56), (0, 0, 2.3), "pod_2")]
    for name, z, ang, parent in FLIES:
        a = math.radians(ang)
        r = pod_radius(z)
        p = Vector((math.sin(a) * r, -math.cos(a) * r, z))
        o = Vector((math.sin(a), -math.cos(a), 0.15)).normalized()
        out.append((name, tuple(p), tuple(p + o * 0.2), parent))
    return out


def adze_body(w):
    C, cv = ADZE_C, w.cv
    B = w.B
    zs = [0.0, 0.08, 0.18, 0.32, 0.5, 0.7, 0.9, 1.1, 1.3, 1.5, 1.7, 1.88, 2.04, 2.17, 2.27, 2.32]
    N = 28
    rings = []
    for i, z in enumerate(zs):
        r = pod_radius(z)
        rings.append([Vector((math.sin(t) * r * (1 + 0.05 * math.sin(3 * t + i) + (0.03 if (i + j) % 3 == 0 else 0)),
                              -math.cos(t) * r * (1 + 0.05 * math.sin(3 * t + i)), z))
                      for j, t in ((j, 2 * math.pi * j / N) for j in range(N))])
    s = TK.Surface(w.L["pod"], [((j / N) + 0.5) % 1 for j in range(N)], TK.ring_vs(rings, False))
    B.loft_tex(rings, "pod", s, cap0=C["membrane2"], cap1=C["bruise2"])
    cv.rect(s.rect, C["membrane"])
    cv.noise(s.rect, 0.2, cell=8, seed=1)
    x0, y0, x1, y1 = s.rect
    import numpy as np
    rng = np.random.default_rng(2)
    for _ in range(22):                                       # bruised purple blotches
        cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(16, 36), rng.uniform(16, 46),
                   C["bruise"] if rng.random() < 0.7 else C["bruise2"], 0.6, soft=1, within=s.rect)
    for _ in range(26):                                       # veins
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        pts = [(x, y)]
        for _k in range(6):
            x, y = x + rng.uniform(-10, 10), y + rng.uniform(4, 14)
            pts.append((x, y))
        cv.polyline(pts, 2.0, C["vein"], 0.8, within=s.rect)
    cv.strokes(s.rect, 500, 8, 1.2, (C["hair"],), angle=90, jitter=30, alpha=0.6, seed=3)        # matted hair
    # the burst holes, where the flies come out: ragged dark mouths rimmed with ichor
    for name, z, ang, parent in FLIES:
        u = ((ang + 180) % 360) / 360
        v = float(np.interp(z, zs[::-1], s.vs[::-1]))
        x, y = s.px(u, v)
        cv.ellipse(x, y, 13, 11, C["ichor"], 0.9, within=s.rect)
        cv.ellipse(x, y, 9, 8, C["hole"], 1.0, within=s.rect)
        a = math.radians(ang)
        r = pod_radius(z)
        o = Vector((math.sin(a), -math.cos(a), 0.15)).normalized()
        p = Vector((math.sin(a) * r, -math.cos(a) * r, z))
        rim = []                                              # a torn lip round the hole
        side = o.cross(Vector((0, 0, 1))).normalized()
        upv = side.cross(o).normalized()
        for m in range(8):
            t = 2 * math.pi * m / 8
            rim.append(p + (side * math.cos(t) + upv * math.sin(t)) * 0.09 + o * 0.02 * (1 + (m % 2)))
        ring2 = [p + (q - p) * 0.6 + o * 0.05 for q in rim]
        B.loft([rim, ring2], parent, lambda i, j: C["membrane2"] if j % 2 else C["bruise"])
        # the fly: head, thorax, abdomen, wings, legs, half out of the hole
        f0 = p + o * 0.02
        F = 1.9                                               # giant flies
        body = [(f0 - o * 0.05 * F, 0.05 * F, 0.045 * F), (f0 + o * 0.05 * F, 0.06 * F, 0.055 * F), (f0 + o * 0.12 * F, 0.05 * F, 0.05 * F),
                (f0 + o * 0.18 * F, 0.04 * F, 0.04 * F), (f0 + o * 0.22 * F, 0.02 * F, 0.02 * F)]
        MK.tube(w, body, "fly", name, n=8, ref=(0, 0, 1), cap0=C["fly"], cap1=C["eye"])
        for sx in (1, -1):
            e0 = f0 + o * 0.2 * F + side * sx * 0.025 * F
            MK.eye(w, e0, o + side * sx, Vector((0, 0, 1)), 0.012 * F, 0.014 * F, 0.008 * F, tag=name, rim=C["eye"])
            wb = f0 + o * 0.08 * F + upv * 0.04 * F
            wt = wb + side * sx * 0.22 * F + upv * 0.1 * F - o * 0.08 * F
            quad = [wb - o * 0.03 * F, wb + o * 0.03 * F, wt + o * 0.03 * F, wt - o * 0.05 * F]
            B.face(B.ring(quad, name), C["wing"])                                   # both sides of the wing
            B.face(B.ring([q + upv * 0.004 for q in quad[::-1]], name), C["wing"])
            for m in (0, 1):
                l0 = f0 + o * (0.06 + 0.04 * m) * F - upv * 0.03 * F
                MK.cone(w, l0, l0 + (side * sx * 0.1 - upv * 0.08 + o * 0.03) * F, 0.008 * F, C["leg"], name, sides=3)
    cv.rect(w.L["fly"], C["fly"])
    cv.strokes(w.L["fly"], 80, 6, 1.4, (C["fly2"],), angle=0, alpha=0.6, seed=4)
    # threads binding it to the ground
    for m in range(6):
        a = 2 * math.pi * m / 6 + 0.3
        top = Vector((math.sin(a) * 0.5, -math.cos(a) * 0.5, 0.35))
        bot = Vector((math.sin(a) * 0.95, -math.cos(a) * 0.95, 0.0))
        MK.tube(w, [(top, 0.012, 0.012), ((top + bot) / 2 + Vector((0, 0, 0.05)), 0.01, 0.01), (bot, 0.015, 0.015)], "x1", "thread",
                n=4, ref=(0, 0, 1))
    cv.rect(w.L["x1"], C["thread"])
    # ichor oozing from the holes: glowing drips
    for name, z, ang, parent in FLIES[:6]:
        a = math.radians(ang)
        r = pod_radius(z)
        o = Vector((math.sin(a), -math.cos(a), 0))
        p = Vector((math.sin(a) * r, -math.cos(a) * r, z)) - Vector((0, 0, 0.08)) + o * 0.02
        side = o.cross(Vector((0, 0, 1))).normalized()
        MK.glow_quad(w, [p + side * 0.025, p - side * 0.025, p - Vector((0, 0, 0.12)) + o * 0.01], parent)
    return w


ADZE_SKIN = {"pod": lambda co, s: _pod_w(co), "thread": ["pod_1"], **{n: [n] for n in POD_BONES},
             **{n: [n] for n, *_ in FLIES}}


def _pod_w(co):
    z = co.z
    if z < 0.6:
        return {"pod_1": 1.0}
    if z < 0.95:
        t = (z - 0.6) / 0.35
        return {"pod_1": 1 - t, "pod_2": t}
    if z < 1.4:
        return {"pod_2": 1.0}
    if z < 1.75:
        t = (z - 1.4) / 0.35
        return {"pod_2": 1 - t, "pod_3": t}
    return {"pod_3": 1.0}


ADZE_SHOTS = {
    "Hit": (0.417, [(0.0, None), (0.1, dict(beat=-0.06, sway=8, buzz=1.2)), (0.417, None)]),
    "Attack_Close": (0.75, [(0.0, None), (0.25, dict(beat=0.1, buzz=0.8)), ("H", dict(beat=-0.08, sway=10, buzz=1.5)), (0.75, None)]),
    "Death": (1.5, [(0.0, None), (0.4, dict(beat=0.12, buzz=1.5)), (1.0, dict(beat=-0.1, sag=30, buzz=0.2)),
                    (1.5, dict(beat=-0.15, sag=45, buzz=0.0))]),
}
for _v in ("Hotel_Victim", "Bar_Victim", "Infirmary_Victim"):
    # A swarm bursts out after its victim: the pod swells, convulses, the flies thrash.
    ADZE_SHOTS[_v] = (1.25, [(0.0, None), (0.35, dict(beat=0.14, buzz=0.9)), ("H", dict(beat=-0.1, sway=12, buzz=2.0)),
                             (0.9, dict(beat=0.04, sway=-6, buzz=1.2)), (1.25, None)])
ADZE_HITS = {"Attack_Close": 0.3, "Hotel_Victim": 0.5, "Bar_Victim": 0.5, "Infirmary_Victim": 0.5}
ADZE_LENGTHS = {"Idle": 3.0, "Walk": 2.0, "Hit": 0.417, "Death": 1.5, "Attack_Close": 0.75, "Hotel_Victim": 1.25,
                "Bar_Victim": 1.25, "Infirmary_Victim": 1.25}


def adze():
    return MK.build("adze", "pod", 2.3, ["Hotel Victim", "Bar Victim", "Infirmary Victim"], ADZE_LAYOUT, adze_body, ADZE_SKIN,
                    lambda rig: MA.pod(rig, POD_BONES, [n for n, *_ in FLIES], ADZE_SHOTS, ADZE_HITS, ADZE_LENGTHS),
                    extra_bones=_adze_bones, glow=(0.75, 0.95, 0.2))


# ============================================================================================

MONSTERS = {"hellhounds": hellhounds, "wendigo": wendigo, "skinwalker": skinwalker, "redcap": redcap,
            "strigoi": strigoi, "shadow-people": shadow_people, "banshee": banshee, "white-lady": white_lady,
            "ushi-oni": ushi_oni, "poltergeist": poltergeist, "adze": adze}


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_monsters.py")
    ap.add_argument("--who", default=",".join(MONSTERS))
    a = ap.parse_args(argv)
    for name in a.who.split(","):
        MONSTERS[name.strip()]()


if __name__ == "__main__" and bpy.app.background:
    _cli()
