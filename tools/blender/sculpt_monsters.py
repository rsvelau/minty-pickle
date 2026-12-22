"""Midnight Shift: the monsters, second generation (2026-12-22): sculpted, baked, close to the full budget.

Every monster that has a Blender model, rebuilt on sculpt_kit.py (see its header for how) with the rigs and clips it
already had: the poses, abilities and hit times still live in make_monsters.py, make_beast_anims.py,
make_hound_anims.py and make_malformed_anims.py, so the game plays them unchanged. The bodies in make_werewolf.py,
make_barghest.py, make_malformed_werewolf.py and make_monsters.py are the first generation, kept for reference.

  python sculpt_monsters.py -- --who werewolf,wendigo        (all of them without --who)
  python sculpt_monsters.py -- --who redcap --export-only    (only the .glb, from the saved .blend)
  node tools/blender/meshopt_glb.mjs public/models/monsters/<id>.glb        (the bpy wheel exports unpacked)

SCULPT_OUT=<folder> writes the .blend and .glb there instead of into the repository.
"""

import argparse
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_beast_anims as MB  # noqa: E402
import make_monster_anims as MA  # noqa: E402
import make_monsters as M1  # noqa: E402
import sculpt_kit as S  # noqa: E402
import sculpt_parts as A  # noqa: E402
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, sstep, tube, unit, v3  # noqa: E402
from sculpt_parts import SIDES, Frame  # noqa: E402


# ============================================================================================
# The Werewolf
# ============================================================================================

def werewolf(fig):
    w = fig
    b = w.part("body", k=0.05, tau=0.028)
    # the trunk: a deep, hunched barrel of muscle on narrow loins
    b.ell((0, 0.065, 1.03), (0.17, 0.12, 0.13), bone="hips", mat="fur")
    b.cap((0, 0.05, 1.08), (0, -0.01, 1.34), 0.15, 0.17, bone=("hips", "spine"), mat="belly", k=0.06)
    b.ell((0, -0.09, 1.52), (0.255, 0.2, 0.25), axis=(0, -1, 0.35), bone="chest", mat="fur", k=0.06)
    b.ell((0, -0.02, 1.4), (0.215, 0.17, 0.2), axis=(0, -1, 0.3), bone="spine", mat="fur", k=0.06)
    b.ell((0, 0.0, 1.66), (0.24, 0.14, 0.13), axis=(0, 1, -0.5), bone="chest", mat="back", k=0.06)            # the hump
    for s, x in SIDES:
        b.ell((x * 0.11, -0.255, 1.55), (0.12, 0.06, 0.1), axis=(x * 0.35, -1, 0.2), bone="chest", mat="belly", k=0.03)       # breast
        b.cap((x * 0.2, 0.02, 1.52), (x * 0.13, 0.06, 1.2), 0.085, 0.05, bone=("chest", "spine"), mat="fur", k=0.05)            # flank
        b.cap((x * 0.05, 0.03, 1.72), (x * 0.26, -0.1, 1.72), 0.085, 0.09, bone=("chest", f"shoulder_{s}"), mat="back", k=0.05)
        b.ell((x * 0.12, 0.085, 1.58), (0.085, 0.045, 0.13), axis=(-x * 0.3, 1, 0.3), bone="chest", mat="back", k=0.03)         # shoulder blade
        for i in range(3):                                                                                              # belly
            b.ell((x * 0.055, -0.155 - 0.02 * i, 1.2 + 0.075 * i), (0.052, 0.024, 0.036), axis=(0, -1, 0.2), bone="spine", mat="belly", k=0.018)
        for i in range(4):                                                                                              # ribs under the pelt
            b.chain([(x * 0.2, -0.17 + i * 0.012, 1.5 - i * 0.055), (x * 0.235, -0.06 + i * 0.012, 1.53 - i * 0.055), (x * 0.19, 0.06, 1.56 - i * 0.055)], [0.013] * 3, "chest", mat="fur", k=0.018)
        A.arm(b, w, s, 1.25, (0.135, 0.092, 0.062), "fur", muscle=0.95, knob=0.3, foremat="arm")
        A.hand(b, w, s, 1.62, "paw", claw=0.088, curl=(24, 30, 20), spread=15, finger=1.05, fat=1.12, claw_col=("#8b7a5c", "#d9cdb0"), claw_r=0.0105)
        A.dog_leg(b, w, s, (0.15, 0.092, 0.05, 0.047), "fur", muscle=0.9, shinmat="leg")
        A.paw(b, w, w.H(f"toe_{s}") + np.array([0, 0.02, 0], F), w.T(f"toe_{s}") - w.H(f"toe_{s}"), 1.12, "paw", f"toe_{s}", claw=0.05)
    A.neck(b, (0, -0.16, 1.7), (0, -0.33, 1.86), 0.125, "mane", k=1.4)
    b.ell((0, -0.24, 1.78), (0.165, 0.13, 0.15), axis=(0, -1, 0.7), bone=("neck"), mat="mane", k=0.05)
    b.chain([w.H("tail_1") + (0, -0.06, 0.02), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], [0.05, 0.05, 0.075, 0.07, 0.015],
            ("hips", "tail_1", "tail_2", "tail_3", "tail_3"), mat="tail", k=0.03)
    fr = Frame((0, -0.385, 1.905), (0, -1, -0.16), 1.17)
    A.canine_head(b, w, fr, "head", jaw_open=15, tongue="tongue", snarl=1.1, ears=dict(base=(-0.015, 0.07, 0.085), tip=(-0.095, 0.115, 0.215), w=0.047, mat="head", inner="ear"))
    b.displace = lambda P: 0.016 * (fbm(P * np.array([1, 1, 0.45], F), 24, 2, 4) - 0.45) * sstep(0.12, 0.3, P[:, 2]) * (np.linalg.norm(P - fr(0.13, 0, 0), axis=1) > 0.2) \
        + 0.014 * denim_mask(P)

    def denim_mask(P):
        z = P[:, 2]
        thigh = (np.abs(P[:, 0]) > 0.02) & (z < 1.3)
        lo = 0.71 + 0.035 * np.sin(P[:, 0] * 21) + (fbm(P * np.array([1, 1, 0.2], F), 24, 2, 8) - 0.5) * 0.13
        hi = 1.135 + (fbm(P * np.array([1, 1, 0.2], F), 20, 2, 9) - 0.5) * 0.05
        away = (np.abs(P[:, 0]) < 0.42) & (P[:, 1] < 0.24)                             # not the hands hanging beside it
        hand = np.minimum(np.linalg.norm(P - w.H("hand_L"), axis=1), np.linalg.norm(P - w.H("hand_R"), axis=1)) < 0.33
        return sstep(lo - 0.006, lo + 0.006, z) * sstep(hi + 0.006, hi - 0.006, z) * thigh * away * ~hand

    # fur in clumps: hackles, ruff, elbows, thighs, tail
    rng = np.random.default_rng(5)
    for i, z in enumerate(np.linspace(1.28, 1.82, 17)):
        y = np.interp(z, [1.28, 1.5, 1.66, 1.82], [0.17, 0.18, 0.13, -0.13])
        for q in (-1, 1):
            A.tufts(w, "body", [(q * 0.022 + rng.normal(0, 0.01), y, z)], 0.15, 0.034, "back", sweep=(q * 0.15, 0.9, 0.0), rng=rng, lift=0.62, steps=2)
    for ring, (yy, zz, r, n, L) in enumerate(((-0.29, 1.82, 0.15, 15, 0.14), (-0.22, 1.755, 0.19, 17, 0.16), (-0.13, 1.68, 0.23, 15, 0.15))):
        for i in range(n):
            t = 2 * math.pi * (i + 0.5 * ring) / n
            p = (math.sin(t) * r, yy - 0.25 * math.cos(t) * -r * 0.0 + (0.05 if math.cos(t) > 0 else -0.05), zz + math.cos(t) * r)
            A.tufts(w, "body", [p], L, 0.042, "mane", sweep=(math.sin(t) * 0.4, 0.8, -0.5), rng=rng, lift=0.4, steps=2)
    for s, x in SIDES:
        E, J, W_ = w.H(f"forearm_{s}"), w.H(f"upperarm_{s}"), w.H(f"hand_{s}")
        A.tufts(w, "body", [E + (x * 0.02, 0.1, 0.02), E + (x * 0.04, 0.1, 0.08), E + (x * 0.05, 0.08, -0.05), lerp(E, W_, 0.35) + (x * 0.03, 0.09, 0), lerp(E, W_, 0.55) + (x * 0.04, 0.07, 0)],
                0.13, 0.036, "arm", sweep=(x * 0.2, 0.7, -0.4), rng=rng, lift=0.35, steps=2)
        A.tufts(w, "body", [J + (x * 0.1, 0.05, 0.06), J + (x * 0.12, -0.02, 0.0), J + (x * 0.1, 0.08, -0.08), J + (x * 0.13, 0.02, -0.12)], 0.13, 0.042, "back", sweep=(x * 0.6, 0.4, -0.7), rng=rng, lift=0.3, steps=2)
        Kn, Ho = w.H(f"shin_{s}"), w.H(f"foot_{s}")
        A.tufts(w, "body", [Kn + (0, 0.12, -0.03), lerp(Kn, Ho, 0.4) + (0, 0.1, 0.02), lerp(Kn, Ho, 0.75) + (0, 0.08, 0.02), Ho + (0, 0.06, 0.02), Ho + (x * 0.02, 0.05, -0.05)], 0.11, 0.03, "leg", sweep=(0, 0.5, -0.8), rng=rng, lift=0.35, steps=2)
        A.tufts(w, "body", [fr(0.0, x * 0.115, 0.0), fr(-0.02, x * 0.11, -0.05), fr(-0.05, x * 0.1, 0.04), fr(0.03, x * 0.1, -0.085)], 0.11, 0.032, "head", sweep=(x * 0.35, 0.9, -0.25), rng=rng, lift=0.25, steps=2)
    for t, r in ((0.15, 0.1), (0.3, 0.12), (0.45, 0.13), (0.6, 0.12), (0.75, 0.1), (0.9, 0.07)):
        P = curve([w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")], 21)[int(t * 20)]
        for a in range(5):
            q = 2 * math.pi * (a / 5 + t)
            A.tufts(w, "body", [P + (math.sin(q) * 0.08, 0, math.cos(q) * 0.08)], 0.13, 0.036, "tail", sweep=(0, 0.6, -0.75), rng=rng, lift=0.25, steps=2)
    A.tufts(w, "body", [w.T("tail_3") - (0, 0.02, -0.02)] * 3, 0.15, 0.03, "tail", sweep=(0, 0.6, -0.8), rng=rng, lift=0.1, steps=2)
    # what's left of the shirt: a collar's rag down the back, a strip across the breast; the belt
    pin = w.pin("body")
    rows = []
    for i, (y, z, hw) in enumerate(((0.1, 1.71, 0.12), (0.17, 1.62, 0.13), (0.2, 1.52, 0.12), (0.205, 1.42, 0.1), (0.215, 1.32, 0.075), (0.225, 1.24, 0.045))):
        rows.append([(-0.1 + hw * q + 0.012 * math.sin(i * 2 + q * 5), y - 0.05 * q * q + 0.012 * math.sin(q * 6 + i), z + 0.02 * math.sin(q * 9 + i)) for q in np.linspace(-1, 1, 5)])
    S.sheet(w.g, rows, lambda p: {"chest": 0.7, "spine": 0.3} if p[2] < 1.5 else {"chest": 1.0}, "shirt", normal=lambda i, j: (0, 1, 0.1))
    rows = []
    for i, t in enumerate(np.linspace(0, 1, 7)):
        a, _ = w.surface("body", (0.24 - 0.36 * t, -0.3 + 0.03 * t, 1.66 - 0.33 * t), out=0.012)
        c, _ = w.surface("body", (0.27 - 0.36 * t, -0.3 + 0.03 * t, 1.58 - 0.3 * t - 0.02 * (i % 2)), out=0.014)
        rows.append([a, (a + c) / 2 + (0, -0.008, 0), c])
    S.sheet(w.g, rows, pin, "shirt", normal=lambda i, j: (0, -1, 0))
    belt = []
    for r_, dz in ((0.014, 0.024), (0.022, 0.0), (0.014, -0.024)):
        ring = []
        for j in range(18):
            t = 2 * math.pi * j / 18
            q, _ = w.surface("body", (math.sin(t) * 0.17, 0.04 - math.cos(t) * 0.15, 1.095 + dz - 0.02 * math.cos(t)), n=(math.sin(t), -math.cos(t), 0), out=r_, reach=0.04)
            ring.append(q)
        belt.append(ring)
    S.sheet(w.g, belt, "hips", "leather", closed=True, back=False, normal=lambda i, j: (math.sin(2 * math.pi * j / 18), -math.cos(2 * math.pi * j / 18), 0), axis=(1, 0, 0))
    q, _ = w.surface("body", (0.02, -0.3, 1.075), n=(0, -1, 0), out=0.028)
    for dx, dz, rx, rz in ((0, 0.024, 0.03, 0.006), (0, -0.024, 0.03, 0.006), (0.028, 0, 0.006, 0.024), (-0.028, 0, 0.006, 0.024)):
        tube(w.g, [q + (dx - (rx if rx > rz else 0), 0, dz - (rz if rz > rx else 0)), q + (dx + (rx if rx > rz else 0), 0, dz + (rz if rz > rx else 0))], [0.006, 0.006], "hips", n=4, colour=(hexc("#8d7a48"), hexc("#b7a468")), cap0=True)

    w.flow = {"fur": (0, 0.25, -1), "back": (0, 0.3, -1), "belly": (0, -0.1, -1), "mane": (0, 0.8, -0.6), "head": (0, 1, -0.1)}
    w.mats = {
        "fur": S.fur("#4b4a4e", "#232226", "#807d80", seed=1), "back": S.fur("#37363b", "#17171a", "#67656a", seed=2, depth=0.009),
        "mane": S.fur("#4a484b", "#1f1e21", "#8d8987", seed=3, depth=0.01), "belly": S.fur("#625e5e", "#322f31", "#9a948f", seed=4),
        "arm": S.fur("#434247", "#1d1c20", "#76737a", seed=5), "leg": S.fur("#434247", "#1d1c20", "#76737a", seed=6),
        "tail": S.fur("#403f43", "#1c1b1e", "#7b787b", seed=7), "head": S.fur("#4d4b4e", "#232225", "#8a8684", seed=8, clump=34, freq=95, depth=0.004),
        "muzzle": S.fur("#3a3739", "#1a1819", "#5f5a59", seed=9, clump=45, freq=110, depth=0.002),
        "paw": S.leather("#2f2b2c", "#141213", "#514a48", seed=10), "nose": S.leather("#1c1a1c", "#0c0b0c", "#3a3638", seed=11, scale=0.4),
        "gum": S.skin("#6e2222", "#3a0d10", "#a04a44", seed=12, wrinkle=0.8), "tongue": S.skin("#8c3a3c", "#5a1a1f", "#b8625e", seed=13),
        "ear": S.skin("#6b4a48", "#3a2426", "#8c6660", seed=14), "shirt": S.cloth("#a69c86", "#5d5443", "#cfc6b0", seed=15, stain="#4b2018", stain_amt=0.45, wear="#6d6350"),
        "denim": S.cloth("#3b4d6b", "#1e2940", "#6b7f9f", seed=16, weave=330, wear="#8595ac", stain="#2a221d", stain_amt=0.3), "leather": S.leather("#4c3422", "#23160e", "#7b5a3c", seed=17),
    }

    def paint(c, part, mat, rgb, h):
        body = part == "body"
        P = c.P
        m = denim_mask(P) * body
        rgb, h = A.over(c, rgb, h, m, w.mats["denim"], 0.004)
        edge = sstep(0.0, 0.5, m) * sstep(1.0, 0.5, m)
        rgb = blend(rgb, hexc("#aab4c2"), edge * 0.7)
        seam = body & (np.abs(np.abs(P[:, 0]) - 0.2) < 0.0) & (m > 0.5)
        rgb = blend(rgb, hexc("#b08a4a"), seam * 0.6)
        jawpts = [fr(0.27, 0.03, -0.05), fr(0.27, -0.03, -0.05), fr(0.2, 0.045, -0.06), fr(0.2, -0.045, -0.06), fr(0.25, 0, -0.13), fr(0.12, 0.05, -0.1), (0.02, -0.33, 1.68), (-0.05, -0.34, 1.6), (0.05, -0.33, 1.52)]
        rgb = S.blood(rgb, P, jawpts, 0.075, seed=1)
        hands = [w.T("hand_L") + w.H("hand_L") * 0, w.T("hand_R"), lerp(w.H("hand_L"), w.T("hand_L"), 0.5), lerp(w.H("hand_R"), w.T("hand_R"), 0.4)]
        rgb = S.blood(rgb, P, hands, 0.13, seed=2, amt=0.85)
        for p0, d, n_ in (((0.12, -0.33, 1.58), (0.5, 0, -0.9), 3), ((-0.2, 0.12, 1.55), (-0.3, 0, -0.95), 4)):        # old claw scars
            d = unit(d)
            sd = unit(np.cross(d, (0, 1, 0)))
            for i in range(n_):
                q = P - v3(p0) - sd * 0.032 * i
                along = q @ d
                r = np.sqrt(np.maximum((q * q).sum(1) - along ** 2, 0))
                a = sstep(0.0085, 0.003, np.abs(q @ sd)) * (np.abs(along) < 0.1) * (np.abs(q[:, 1]) < 0.12)
                rgb = blend(rgb, hexc("#8a5750"), a * 0.85)
                h = h - a * 0.006
                del r
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.12, 0, 0), 0.26, 1.7), (w.T("hand_L"), 0.24, 1.2), (w.T("hand_R"), 0.24, 1.2)]


def build_werewolf():
    import make_beast_anims
    return S.build("werewolf", "digitigrade", None, ["Vicious Pursuit", "Terrifying Howl", "Lick Wounds"], werewolf,
                   make_beast_anims.animate, glow=(1.0, 0.04, 0.02), h=0.0075, shadow_widths=None)


def _registry():
    import sculpt_beasts as B
    import sculpt_folk as FO
    import sculpt_ghosts as GH
    import sculpt_horses as HO
    import sculpt_small as SM
    import sculpt_spirits as SP
    import sculpt_giants as GI
    import sculpt_night as NI
    import sculpt_things as TH
    import sculpt_walkers as WA
    import sculpt_wings as WI
    out = {"werewolf": build_werewolf}
    out.update(B.MONSTERS)
    out.update(FO.MONSTERS)
    out.update(GH.MONSTERS)
    out.update(TH.MONSTERS)
    out.update(SM.MONSTERS)
    out.update(SP.MONSTERS)
    out.update(HO.MONSTERS)
    out.update(WA.MONSTERS)
    out.update(NI.MONSTERS)
    out.update(GI.MONSTERS)
    out.update(WI.MONSTERS)
    return out


MONSTERS = _registry()


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(prog="sculpt_monsters.py")
    ap.add_argument("--who", default=",".join(MONSTERS))
    ap.add_argument("--export-only", action="store_true", help="write the .glb again from the saved .blend")
    a = ap.parse_args(argv)
    for name in a.who.split(","):
        S.reexport(name.strip()) if a.export_only else MONSTERS[name.strip()]()


if __name__ == "__main__" and bpy.app.background:
    _cli()
