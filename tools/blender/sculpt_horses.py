"""Midnight Shift: the horses and what they carry or draw, sculpted (see sculpt_kit.py, sculpt_monsters.py): the
Kelpie, the Dullahan, the Death Coach, its Driver and the Ankou. Their looks follow the figures they replace
(src/render/monsterModels.js). One horse, on the quadruped rig moved to a horse's joints (`horse_rig`): the front
leg's forearm / hand bones are its cannon and hoof; the hind leg's foot is cannon and hoof in one."""

import math

import bpy
import numpy as np
from mathutils import Euler, Vector

import make_monster_anims as MA
import monster_kit as MK
import roster_shots as X
import sculpt_kit as S
import sculpt_parts as A
from make_beast_anims import _p
from sculpt_folk import crown
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3  # noqa: F401
from sculpt_parts import SIDES, Frame
from sculpt_things import gbox, lathe

TAU = 2 * math.pi

# Joints in units of the height at the withers, facing -Y.
JOINTS = {
    "hips": ((0, 0.42, 0.86), (0, 0.22, 0.88)), "spine": ((0, 0.22, 0.88), (0, -0.08, 0.86)), "chest": ((0, -0.08, 0.86), (0, -0.36, 0.88)),
    "neck": ((0, -0.36, 0.9), (0, -0.62, 1.27)), "head": ((0, -0.62, 1.27), (0, -0.86, 1.04)), "jaw": ((0, -0.67, 1.17), (0, -0.84, 1.0)),
    "socket_head": ((0, -0.66, 1.36), (0, -0.66, 1.43)), "socket_chest": ((0, -0.3, 0.8), (0, -0.3, 0.9)),
    "tail_1": ((0, 0.55, 0.9), (0, 0.63, 0.76)), "tail_2": ((0, 0.63, 0.76), (0, 0.66, 0.55)), "tail_3": ((0, 0.66, 0.55), (0, 0.66, 0.3)),
    "upperarm": ((0.125, -0.36, 0.64), (0.125, -0.37, 0.36)), "forearm": ((0.125, -0.37, 0.36), (0.125, -0.36, 0.1)), "hand": ((0.125, -0.36, 0.1), (0.125, -0.41, 0.0)),
    "thigh": ((0.125, 0.36, 0.76), (0.13, 0.3, 0.52)), "shin": ((0.13, 0.3, 0.52), (0.125, 0.47, 0.36)), "foot": ((0.125, 0.47, 0.36), (0.125, 0.42, 0.02)),
}


def horse_rig(k, y0=0.0, extra=()):
    """prep: the quadruped's bones moved to a horse k metres high at the withers, y0 along; then extra bones."""
    def f(rig):
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        eb = rig.data.edit_bones
        for b in eb:
            b.use_connect = False
        for n, (h, t) in JOINTS.items():
            for s, x in ((("_L", 1), ("_R", -1)) if f"{n}_L" in eb else (("", 1),)):
                b = eb[n + s]
                b.head = Vector((h[0] * x * k, h[1] * k + y0, h[2] * k))
                b.tail = Vector((t[0] * x * k, t[1] * k + y0, t[2] * k))
        for s in "LR":
            for up, low, sg in (("forearm", "hand", 1), ("shin", "foot", -1)):
                if f"ik_{low}_{s}" in eb:
                    b, i = eb[f"{low}_{s}"], eb[f"ik_{low}_{s}"]
                    i.head, i.tail = b.head.copy(), b.tail.copy()
                if f"pole_{up}_{s}" in eb:
                    i = eb[f"pole_{up}_{s}"]
                    i.head = eb[f"{up}_{s}"].head + Vector((0, 0.5 * k * sg, 0))
                    i.tail = i.head + Vector((0, 0, 0.1 * k))
        bpy.ops.object.mode_set(mode="OBJECT")
        if extra:
            MK.add_bones(rig, extra)
    return f


def horse(w, k, y0=0.0, coat="coat", gaunt=0.3, head=True, eye=0.011, tooth=("#8a7c58", "#d6ccae"), jaw_open=4, res=None, share=1.0, hoof="hoof", ears=True):
    """The horse's body, on part "body". Returns the head's Frame (d along the face, 0.4 long)."""
    b = w.part("body", k=0.05 * k, tau=0.03 * k, share=share, res=res)
    P = lambda x, y, z: (x * k, y * k + y0, z * k)  # noqa: E731
    R = lambda *r: [a * k for a in r]  # noqa: E731
    g = gaunt
    b.ell(P(0, 0.05, 0.775), R(0.152 - 0.02 * g, 0.34, 0.172 - 0.02 * g), bone=("spine"), mat=coat, k=0.07 * k)
    b.ell(P(0, -0.24, 0.775), R(0.142, 0.22, 0.185), bone="chest", mat=coat, k=0.07 * k)
    b.ell(P(0, -0.39, 0.77), R(0.118, 0.12, 0.13), bone="chest", mat=coat, k=0.05 * k)
    b.ell(P(0, 0.38, 0.825), R(0.15, 0.2, 0.145), bone="hips", mat=coat, k=0.06 * k)
    b.ell(P(0, -0.24, 0.935), R(0.05, 0.16, 0.06), bone="chest", mat=coat, k=0.05 * k)                          # withers
    b.cap(P(0, -0.1, 0.945), P(0, 0.42, 0.955), 0.022 * k * (1 + g), 0.022 * k * (1 + g), bone=("chest", "hips"), mat=coat, k=(0.06 - 0.03 * g) * k)
    if g > 0.4:
        A.spine_knobs(b, [P(0, -0.2, 0.985), P(0, 0.05, 0.965), P(0, 0.4, 0.975)], 0.017 * k, coat, ("chest", "spine", "hips"), n=13, k=0.012 * k)
        for i in range(8):
            y = -0.2 + i * 0.058
            for _, x in SIDES:
                b.chain([P(x * 0.09, y + 0.03, 0.92), P(x * 0.142, y + 0.012, 0.82), P(x * 0.13, y - 0.012, 0.7), P(x * 0.07, y - 0.03, 0.61)], [0.0115 * k * g + 0.003 * k] * 4, "chest" if i < 3 else "spine", mat=coat, k=0.018 * k)
        for _, x in SIDES:
            b.ell(P(x * 0.1, 0.3, 0.9), R(0.035, 0.05, 0.035), bone="hips", mat=coat, k=0.025 * k)                 # hooks
            b.carve_ell(P(x * 0.155, 0.22, 0.82), R(0.03 * g, 0.06, 0.06), k=0.05 * k)                             # the flank, sunk
    fl = (v3((1, 0, 0)), 1.35 + 0.25 * g)
    b.chain([P(0, -0.33, 0.86), P(0, -0.47, 1.03), P(0, -0.58, 1.18), P(0, -0.635, 1.27)], R(0.15, 0.118, 0.092, 0.078), ("chest", "neck", "neck", "head" if head else "neck"), mat=coat, k=0.05 * k, flat=fl)
    for _, x in SIDES:
        b.cap(P(x * 0.05, -0.62, 1.2), P(x * 0.06, -0.42, 0.86), 0.022 * k, 0.03 * k, bone=("neck", "chest"), mat=coat, k=0.03 * k)
    for s, x in SIDES:
        J, E, W_ = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}")
        T_ = w.T(f"hand_{s}")
        U, Fo, Ha = f"upperarm_{s}", f"forearm_{s}", f"hand_{s}"
        X_ = v3((x, 0, 0))
        b.ell(P(x * 0.115, -0.3, 0.8), R(0.045, 0.1, 0.155), axis=(0, 1, 0.45), bone="chest", mat=coat, k=0.04 * k)       # shoulder
        b.ell(P(x * 0.12, -0.24, 0.66), R(0.045, 0.075, 0.075), bone=("chest"), mat=coat, k=0.04 * k)
        b.cap(J + v3((0, 0, 0.04 * k)), E, 0.062 * k, 0.034 * k, bone=(U, U), mat=coat, k=0.04 * k)
        b.ell(lerp(J, E, 0.3) - v3((0, 0.022 * k, 0)), R(0.034, 0.032, 0.1), bone=U, mat=coat, k=0.025 * k)
        b.ell(E - v3((0, 0.004 * k, 0)), R(0.035, 0.034, 0.045), bone=(U, Fo), mat=coat, k=0.015 * k)                    # knee
        b.cap(E, W_, 0.0225 * k, 0.021 * k, bone=(Fo, Fo), mat=coat, k=0.018 * k)
        b.cap(E + v3((0, 0.022 * k, -0.02 * k)), W_ + v3((0, 0.016 * k, 0.01 * k)), 0.0095 * k, 0.011 * k, bone=(Fo, Fo), mat=coat, k=0.008 * k)
        b.ell(W_, R(0.029, 0.031, 0.03), bone=(Fo, Ha), mat=coat, k=0.012 * k)
        hoofs = [(W_, T_, Ha)]
        H, Kn, Ho, To = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}"), w.T(f"foot_{s}")
        Th, Sh, Ft = f"thigh_{s}", f"shin_{s}", f"foot_{s}"
        b.cap(H + v3((0, 0.02 * k, 0.03 * k)), Kn, 0.105 * k, 0.062 * k, bone=(Th, Th), mat=coat, k=0.05 * k)
        b.ell(H + v3((x * 0.012 * k, 0.085 * k, -0.05 * k)), R(0.062, 0.085, 0.135), axis=(0, 1, 0.3), bone=Th, mat=coat, k=0.045 * k)
        b.ell(Kn - v3((0, 0.015 * k, 0)), R(0.045, 0.045, 0.05), bone=(Th, Sh), mat=coat, k=0.025 * k)
        b.cap(Kn, Ho, 0.055 * k, 0.03 * k, bone=(Sh, Sh), mat=coat, k=0.03 * k)
        b.ell(lerp(Kn, Ho, 0.35) + v3((0, 0.01 * k, 0.02 * k)), R(0.036, 0.075, 0.045), axis=Ho - Kn, bone=Sh, mat=coat, k=0.025 * k)
        b.cap(lerp(Kn, Ho, 0.55) + v3((0, 0.032 * k, 0.045 * k)), Ho + v3((0, 0.03 * k, 0.04 * k)), 0.0125 * k, 0.015 * k, bone=(Sh, Ft), mat=coat, k=0.014 * k)
        b.ell(Ho + v3((0, 0.01 * k, 0.012 * k)), R(0.033, 0.042, 0.045), bone=(Sh, Ft), mat=coat, k=0.015 * k)                 # hock
        an = lerp(Ho, To, 0.72)
        b.cap(Ho, an, 0.026 * k, 0.022 * k, bone=(Ft, Ft), mat=coat, k=0.018 * k)
        b.cap(Ho + v3((0, 0.022 * k, -0.02 * k)), an + v3((0, 0.016 * k, 0.01 * k)), 0.0095 * k, 0.011 * k, bone=(Ft, Ft), mat=coat, k=0.008 * k)
        b.ell(an, R(0.03, 0.032, 0.031), bone=Ft, mat=coat, k=0.012 * k)
        hoofs.append((an, v3((To[0], an[1] - 0.05 * k, 0)), Ft))
        for a, t, bn in hoofs:                                                                   # pastern and hoof
            t = v3((t[0], t[1], 0))
            m = v3((t[0], t[1] + 0.012 * k, 0.05 * k))
            b.cap(a, m, 0.021 * k, 0.027 * k, bone=(bn, bn), mat=coat, k=0.012 * k)
            b.cap(m + v3((0, 0.0, 0.0)), t + v3((0, -0.004 * k, 0.02 * k)), 0.031 * k, 0.036 * k, bone=bn, mat=hoof, k=0.008 * k)
            b.carve_ell(t + v3((0, 0, -0.055 * k)), R(0.09, 0.09, 0.055), k=0.003 * k)
        del X_
    if not head:
        return None
    fr = Frame(P(0, -0.65, 1.285), (0, -0.7, -0.62), k * 1.02)
    hd = w.part("head", k=0.022 * k, share=0.45, res=0.0065 * k, tau=0.015 * k)
    fr.ell(hd, (0.0, 0, 0.0), (0.062, 0.085, 0.078), bone="head", mat=coat, k=0.03 * k)
    fr.chain(hd, [(0.03, 0, 0.028), (0.16, 0, 0.02), (0.29, 0, 0.004), (0.35, 0, -0.004)], [0.052, 0.045, 0.034, 0.034], "head", mat=coat, k=0.025 * k)
    fr.ell(hd, (0.355, 0, -0.012), (0.04, 0.042, 0.04), bone="head", mat="muzzle", k=0.02 * k)
    fr.cap(hd, (0.05, 0, 0.066), (0.31, 0, 0.036), 0.012, 0.012, bone="head", mat=coat, k=0.02 * k)                  # the nose bone
    a = math.radians(jaw_open)
    Jw = lambda d, x, z: (0.05 + (d - 0.05) * math.cos(a) + (z + 0.04) * math.sin(a), x, -0.04 - (d - 0.05) * math.sin(a) + (z + 0.04) * math.cos(a))  # noqa: E731
    for _, x in SIDES:
        fr.ell(hd, (0.07, x * 0.036, -0.045), (0.022, 0.075, 0.062), bone=("head", "jaw"), mat=coat, k=0.025 * k)     # jowl
        fr.cap(hd, (0.085, x * 0.05, 0.022), (0.22, x * 0.03, 0.0), 0.0125, 0.007, bone="head", mat=coat, k=0.012 * k)   # cheek ridge
        fr.cap(hd, (0.075, x * 0.044, 0.052), (0.125, x * 0.045, 0.045), 0.012, 0.01, bone="head", mat=coat, k=0.01 * k)  # brow
        if g > 0.2:
            fr.ell(hd, (0.05, x * 0.066, 0.045), (0.012 * g + 0.006, 0.025, 0.018), op="sub", bone=None, k=0.012 * k)
            fr.ell(hd, (0.19, x * 0.056, -0.01), (0.014 * g + 0.004, 0.055, 0.022), op="sub", bone=None, k=0.016 * k)
        fr.ell(hd, (0.105, x * 0.055, 0.032), (0.014, 0.02, 0.013), op="sub", bone=None, k=0.008 * k)
        S.dome(w.g, fr(0.104, x * 0.0465, 0.032), fr.dir(0.25, x, 0.15), fr.u, eye * fr.s, eye * 1.45 * fr.s, eye * 0.75 * fr.s, "head", rim=8)
        fr.ell(hd, (0.368, x * 0.026, 0.0), (0.0105, 0.016, 0.0115), bone="head", mat="muzzle", k=0.008 * k)
        fr.ell(hd, (0.377, x * 0.031, 0.002), (0.0075, 0.012, 0.0085), tilt=(1, x * 0.8, 0.2), op="sub", bone=None, k=0.004 * k)
        fr.chain(hd, [Jw(0.08, x * 0.035, -0.082), Jw(0.2, x * 0.022, -0.062), Jw(0.32, x * 0.013, -0.048)], [0.02, 0.0145, 0.014], ("jaw"), mat=coat, k=0.014 * k)
        if ears:
            A.ear(w, fr, x, base=(-0.012, 0.04, 0.062), tip=(0.0, 0.062, 0.175), w=0.03, mat=coat, inner="ear")
    if jaw_open <= 8:
        fr.cap(hd, (0.06, 0, -0.045), (0.3, 0, -0.03), 0.034, 0.024, bone="head", mat=coat, k=0.015 * k)
    fr.ell(hd, Jw(0.335, 0, -0.046), (0.024, 0.03, 0.02), bone="jaw", mat="muzzle", k=0.012 * k)
    fr.cap(hd, Jw(0.12, 0, -0.066), Jw(0.31, 0, -0.046), 0.022, 0.016, bone="jaw", mat="gum", k=0.01 * k)
    if jaw_open > 8:
        fr.ell(hd, Jw(0.29, 0, -0.026), (0.03, 0.1, 0.008), op="sub", bone=None, k=0.005 * k)
        for i in range(6):
            q = -1 + 2 * (i + 0.5) / 6
            for top in (0, 1):
                d, xx = 0.366 - 0.016 * q * q, q * 0.022
                p = fr(d, xx, -0.034) if top else fr(*Jw(d - 0.014, xx, -0.038))
                e = p + (-fr.u if top else unit(fr(*Jw(0.2, 0, 0)) - fr(*Jw(0.2, 0, -0.1)))) * 0.02 * fr.s
                tube(w.g, [p, e], [0.0058 * fr.s, 0.005 * fr.s], "head" if top else "jaw", n=4, flat=0.6, ref=fr.f, colour=tooth)
    else:
        for _, x in SIDES:
            fr.cap(hd, (0.385, x * 0.012, -0.036), (0.24, x * 0.038, -0.04), 0.0035, 0.003, bone=None, op="sub", k=0.004 * k)
    hd.focus(fr(0.2, 0, 0), 0.22 * k, 0.7)
    w.dens = [(fr(0.18, 0, 0), 0.25 * k, 1.5)]
    return fr


def horse_mane(w, k, y0, fr, mat="mane", n=26, L=(0.24, 0.36), r=0.02, seed=1, side=0.5, forelock=True, res=5):
    """Locks from the crest, falling mostly to one side."""
    rng = np.random.default_rng(seed)
    roots = []
    for i in range(n):
        t = (i + 0.5) / n
        c = curve([(0, -0.63, 1.355), (0, -0.52, 1.24), (0, -0.4, 1.09), (0, -0.28, 0.98)], 20)[int(t * 19)]
        p = v3((c[0] * k, c[1] * k + y0, c[2] * k))
        x = 1 if rng.random() < side else -1
        l_ = rng.uniform(*L) * k
        q = p + v3((x * 0.03 * k, 0.035 * k, 0.025 * k))
        roots.append(([p - v3((0, 0.01 * k, 0.02 * k)), q, p + v3((x * 0.115 * k, 0.05 * k, -l_ * 0.45)), p + v3((x * rng.uniform(0.1, 0.15) * k, rng.uniform(0.03, 0.09) * k, -l_))], r * k * rng.uniform(0.8, 1.25)))
    A.strands(w, roots, lambda p: {"neck": 0.8, "head": 0.2} if p[2] > 1.2 * k else {"neck": 0.75, "chest": 0.25}, mat, n=3, res=res)
    if forelock and fr is not None:
        roots = []
        for i in range(7):
            p = fr(-0.01, (i - 3) * 0.009, 0.075)
            roots.append(([p, fr(0.04, (i - 3) * 0.013, 0.088), fr(0.13 + rng.uniform(0, 0.05), (i - 3) * 0.015, 0.06), fr(0.2 + rng.uniform(0, 0.06), (i - 3) * 0.018, 0.045)], 0.013 * k))
        A.strands(w, roots, "head", mat, n=3, res=4)


def horse_tail(w, k, y0, mat="mane", n=18, r=0.022, seed=2, L=1.0, res=6):
    rng = np.random.default_rng(seed)
    pts = [w.H("tail_1"), w.H("tail_2"), w.H("tail_3"), w.T("tail_3")]
    zs = [p[2] for p in pts]

    def wt(p):
        z = float(p[2])
        for i in range(3):
            if z >= zs[i + 1] or i == 2:
                t = float(np.clip((zs[i] - z) / max(zs[i] - zs[i + 1], 1e-3), 0, 1))
                return {f"tail_{i + 1}": 1 - 0.5 * t, f"tail_{min(3, i + 2)}": 0.5 * t} if i < 2 else {"tail_3": 1.0}
    roots = []
    for i in range(n):
        a = TAU * i / n
        o = v3((math.cos(a) * 0.035 * k, math.sin(a) * 0.03 * k, 0))
        ln = rng.uniform(0.75, 1.0) * L
        path = [pts[0] + v3((0, -0.04 * k, 0.02 * k)) + o * 0.4, pts[0] + o * 0.8 + v3((0, 0.02 * k, 0)), pts[1] + o * 1.5, lerp(pts[1], pts[2], ln) + o * 1.7, lerp(pts[2], pts[3], ln) + o * rng.uniform(0.8, 2.2) + v3((rng.normal(0, 0.012), 0.01, 0)) * k]
        roots.append((path, r * k * rng.uniform(0.8, 1.25)))
    A.strands(w, roots, wt, mat, n=3, res=res)


def short_coat(base, dark, light, seed=0, patch=0.6, vein=None):
    f0 = S.fur(base, dark, light, freq=110, clump=44, depth=0.0016, seed=seed, patch=patch)
    vn = None if vein is None else hexc(vein)

    def f(c):
        rgb, h = f0(c)
        sheen = np.clip(c.N[:, 2], 0, 1) ** 2 * sstep(0.45, 0.7, fbm(c.P, 8, 2, seed + 4))
        rgb = blend(rgb, hexc(light), sheen * 0.3)
        if vn is not None:
            v = np.abs(fbm(c.P + 0.03 * fbm(c.P, 11, 2, seed + 7)[:, None], 8.5, 3, seed + 6) * 2 - 1)
            rgb = blend(rgb, vn, (1 - sstep(0.0, 0.05, v)) * sstep(0.4, 0.6, noise(c.P, 5, seed + 8)) * 0.6)
        return rgb, h
    return f


CALM = {"neck": ("r", (-10, 0, 0)), "head": ("r", (-4, 0, 0)), "jaw": ("r", (-20, 0, 0)), "tail_1": ("r", (38, 0, 0)), "tail_2": ("r", (16, 0, 0)), "tail_3": ("r", (8, 0, 0))}
_FOLD = dict(upperarm_L=(-52, 0, 0), upperarm_R=(-38, 0, 0), forearm_L=(82, 0, 0), forearm_R=(70, 0, 0), hand_L=(20, 0, 0), hand_R=(20, 0, 0))
_STRIKE = dict(upperarm_L=(-70, 0, 0), upperarm_R=(-48, 0, 0), forearm_L=(24, 0, 0), forearm_R=(50, 0, 0))


def _up(a, z=0.0, y=0.0, **kw):
    """Reared by a degrees: the hind legs stay under it."""
    return _p(hips=(-a, 0, 0), thigh_L=(a * 0.72, 0, 0), thigh_R=(a * 0.86, 0, 0), shin_L=(-a * 0.1, 0, 0), foot_L=(a * 0.3, 0, 0), foot_R=(a * 0.2, 0, 0), hips_loc=(0, y, z), **kw)


REAR = X.g(1.25, 0.72,                      # up on its hind legs, the forefeet boxing, and down on top of them
           (0.28, _p(neck=(-16, 0, 0), head=(14, 0, 0), jaw=(10, 0, 0), hips_loc=(0, 0.1, -0.08), thigh_L=(-14, 0, 0), thigh_R=(-14, 0, 0), shin_L=(22, 0, 0), shin_R=(22, 0, 0), foot_L=(-8, 0, 0), foot_R=(-8, 0, 0))),
           (0.52, _up(46, 0.02, neck=(4, 0, 0), head=(20, 0, 0), jaw=(26, 0, 0), tail_1=(-20, 0, 0), **_FOLD)),
           ("H", _up(38, 0.0, -0.1, neck=(20, 0, 0), head=(10, 0, 0), jaw=(30, 0, 0), tail_1=(-10, 0, 0), **_STRIKE)),
           (0.95, _p(hips=(4, 0, 0), neck=(22, 0, 0), head=(-6, 0, 0), jaw=(12, 0, 0), upperarm_L=(-16, 0, 0), upperarm_R=(8, 0, 0), hips_loc=(0, -0.14, -0.05))))
HORSE_HIT = (0.417, None, [(0.0, None), (0.1, _p(neck=(-22, 0, 10), head=(16, 0, 10), jaw=(26, 0, 0), hips=(-6, 0, 0), hips_loc=(0, 0.1, -0.02))), (0.417, None)])
HORSE_BITE = X.g(0.75, 0.32, (0.18, _p(neck=(-18, 0, 10), head=(6, 0, 0), jaw=(8, 0, 0), hips_loc=(0, 0.08, -0.02))),
                 ("H", _p(neck=(38, 0, -8), head=(-34, 0, 0), jaw=(34, 0, 0), upperarm_L=(-22, 0, 0), upperarm_R=(8, 0, 0), hips_loc=(0, -0.16, -0.02))),
                 (0.45, _p(neck=(34, 0, -14), head=(-22, 0, -12), jaw=(4, 0, 0), upperarm_L=(-20, 0, 0), upperarm_R=(8, 0, 0), hips_loc=(0, -0.14, -0.02))))


def charge(L=1.1, hit=0.5, low=1.0, extra=None, extra_h=None):
    """Two bounds, head down, through whatever is in front."""
    e, h = extra or {}, extra_h or extra or {}
    gather = dict(upperarm_L=(26, 0, 0), upperarm_R=(18, 0, 0), forearm_L=(30, 0, 0), forearm_R=(24, 0, 0), thigh_L=(-30, 0, 0), thigh_R=(-24, 0, 0), shin_L=(24, 0, 0), shin_R=(20, 0, 0))
    out = dict(upperarm_L=(-46, 0, 0), upperarm_R=(-34, 0, 0), forearm_L=(10, 0, 0), forearm_R=(18, 0, 0), thigh_L=(30, 0, 0), thigh_R=(22, 0, 0), shin_L=(10, 0, 0), shin_R=(10, 0, 0))
    return X.g(L, hit,
               (hit * 0.4, _p(spine=(12, 0, 0), neck=(14 * low, 0, 0), head=(4, 0, 0), jaw=(8, 0, 0), hips_loc=(0, 0.1, -0.05), **gather, **e)),
               ("H", _p(hips=(-6, 0, 0), spine=(-6, 0, 0), neck=(30 * low, 0, 0), head=(-14, 0, 0), jaw=(26, 0, 0), tail_1=(30, 0, 0), tail_2=(16, 0, 0), hips_loc=(0, -0.3, 0.07), **out, **h)),
               (hit + (L - hit) * 0.36, _p(hips=(4, 0, 0), spine=(12, 0, 0), neck=(18 * low, 0, 0), head=(-4, 0, 0), jaw=(16, 0, 0), tail_1=(14, 0, 0), hips_loc=(0, -0.24, -0.04), **gather, **h)),
               (hit + (L - hit) * 0.7, _p(neck=(8, 0, 0), hips_loc=(0, -0.12, 0.02), upperarm_L=(-20, 0, 0), thigh_R=(14, 0, 0), **e)))


def wheel_away(L=1.1, extra=None):
    """The haunches gather and swing it round: it's off."""
    e = extra or {}
    return X.g(L, L * 0.5,
               (L * 0.26, _up(12, -0.04, 0.12, neck=(-14, 0, 24), head=(8, 0, 12), jaw=(14, 0, 0), upperarm_L=(-26, 0, 0), forearm_L=(44, 0, 0), **e)),
               ("H", _up(24, -0.02, 0.2, spine=(0, 0, 18), chest=(0, 0, 18), neck=(-8, 0, 30), head=(6, 0, 16), jaw=(18, 0, 0), tail_1=(10, 0, -30), upperarm_L=(-44, 0, 0), upperarm_R=(-30, 0, 0), forearm_L=(70, 0, 0), forearm_R=(60, 0, 0), **e)),
               (L * 0.74, _p(spine=(0, 0, 10), chest=(0, 0, 10), neck=(4, 0, 16), hips_loc=(0, 0.16, -0.04), upperarm_R=(-18, 0, 0), forearm_R=(24, 0, 0), thigh_L=(10, 0, 0), **e)))


HORSE_L = dict(Idle=4.0, Walk=2.2, Run=1.2)


# ============================================================================================
# The Kelpie: a fine grey horse, dripping, river weed in its mane; its eyes are a drowned green
# ============================================================================================

KEL_K = 1.38


def kelpie(w):
    k = KEL_K
    fr = horse(w, k, gaunt=0.12, eye=0.0115, res=0.0095, share=1.05)
    horse_mane(w, k, 0, fr, n=30, L=(0.3, 0.5), r=0.02, side=0.55, seed=1)
    horse_tail(w, k, 0, n=16, L=1.15)
    rng = np.random.default_rng(4)
    b = w["body"]
    b.displace = lambda Q: 0.0045 * (fbm(Q, 20, 3, 4) - 0.5)
    pin = w.pin("body")
    # weed and wrack: over the back, trailing from the mane, round a hock
    for i in range(17):
        y, x = rng.choice((-0.3, -0.14, 0.12, 0.36), p=(0.25, 0.35, 0.15, 0.25)) * k + rng.normal(0, 0.045), rng.choice((1, -1))
        lean = rng.normal(0, 0.16)
        q, n = w.surface("body", (x * 0.07 * k, y, 1.1 * k), n=(x * 0.35, 0, 1), out=0.004)
        L = rng.uniform(0.12, 0.5)
        pts = [q - v3((x * 0.03, 0, 0))]
        for t in (0.35, 0.7, 1.0):
            z = q[2] - L * t
            s_, _ = w.surface("body", (x * 0.4, y + lean * t + rng.normal(0, 0.03) * t, z), n=(x, 0, 0.1), out=0.012, reach=0.1)
            pts.append(s_ if z > 0.62 * k else pts[-1] - v3((0, 0, 0.09)))
        tube(w.g, list(curve(pts, 5)), [0.011, 0.014, 0.012, 0.01, 0], pin, mat="weed", n=3, tip=True, flat=0.3, ref=(x, 0, 0.3), dens=0.7)
    roots = []
    for i in range(12):
        t = rng.uniform(0.05, 0.9)
        c = curve([(0, -0.63, 1.355), (0, -0.52, 1.24), (0, -0.4, 1.09), (0, -0.28, 0.98)], 20)[int(t * 19)] * k
        x = rng.choice((1, -1))
        L = rng.uniform(0.35, 0.6)
        roots.append(([c + (0, 0, -0.01), c + (x * 0.05, 0.03, 0.025), c + (x * 0.17, 0.05, -L * 0.45), c + (x * 0.18, 0.07 + rng.normal(0, 0.03), -L)], 0.014))
    A.strands(w, roots, "neck", "weed", n=3, res=5)
    for s, x in SIDES:                                                                        # wet feather at the fetlocks
        for a, bn in ((w.H(f"hand_{s}"), f"hand_{s}"), (lerp(w.H(f"foot_{s}"), w.T(f"foot_{s}"), 0.72), f"foot_{s}")):
            for j in range(6):
                t = math.radians(40 + 280 * j / 5)
                o = v3((math.sin(t), -math.cos(t), 0))
                spike(w.g, a + o * 0.022 * k, a + o * 0.045 * k - v3((0, -0.012, 0.075 * k)), 0.013, bn, None, mat="mane", sides=3)
    w.flow = {"coat": (0, 1, -0.5), "mane": (0, 0.2, -1)}
    w.mats = {"coat": short_coat("#838c94", "#38424b", "#c2ccd0", seed=1, patch=1.0), "muzzle": S.leather("#3f474e", "#1c2126", "#6d777e", seed=2, scale=0.5), "ear": S.skin("#4a5258", "#23292d", "#707a80", seed=3), "gum": S.plain("#1a2024"),
              "hoof": S.bone("#2c2e2e", "#0e0f10", "#55585a", seed=4), "mane": S.hair("#22382f", "#0a1411", "#486a58", seed=5, freq=150), "weed": S.plain("#466a30", 0.6, 45, 6)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        m = (mat == "coat")
        d = sstep(0.62, 0.7, 1 - fbm(Q, 24, 2, 31)) * sstep(0.45 * k, 0.75 * k, Q[:, 2]) * (part == "body")
        rgb = blend(rgb, hexc("#c4d0d4"), m * d * 0.4)                                        # dapples
        dark = sstep(0.5 * k, 0.15 * k, Q[:, 2])
        rgb = blend(rgb, hexc("#1c2428"), m * dark * 0.75)
        run = sstep(0.62, 0.75, fbm(Q * np.array([1, 1, 0.09], F), 46, 2, 33)) * np.clip(1 - np.abs(c.N[:, 2]), 0, 1)
        rgb = blend(rgb, hexc("#26343a"), m * run * 0.55)                                     # water running down it
        return blend(rgb, hexc("#0e1a18"), (part == "head") * sstep(0.045 * k, 0.018 * k, np.minimum(np.linalg.norm(Q - fr(0.105, 0.05, 0.032), axis=1), np.linalg.norm(Q - fr(0.105, -0.05, 0.032), axis=1))) * 0.8), h
    w.paint = paint


KEL_EXTRA = dict(CALM, neck=("r", (4, 0, 0)), head=("r", (-10, 0, 0)))
KEL_SHOTS = X.pack({
    "Hit": HORSE_HIT, "Death": X.hound_death(-0.6, 86), "Attack_Close": HORSE_BITE, "Rearing_Hooves": REAR,
    # Gentle Nuzzle: it steps up, lowers its head and pushes its nose under a hand.
    "Gentle_Nuzzle": X.g(1.5, 0.62,
                         (0.3, _p(neck=(18, 0, 8), head=(-8, 0, 6), upperarm_L=(-14, 0, 0), forearm_L=(20, 0, 0), hips_loc=(0, -0.04, 0))),
                         ("H", _p(neck=(30, 0, 0), head=(-28, 0, -8), jaw=(6, 0, 0), upperarm_L=(-10, 0, 0), hips_loc=(0, -0.14, -0.01))),
                         (0.9, _p(neck=(24, 0, -4), head=(-36, 0, -14), jaw=(3, 0, 0), upperarm_L=(-8, 0, 0), hips_loc=(0, -0.15, -0.01))),
                         (1.15, _p(neck=(30, 0, 4), head=(-26, 0, 10), jaw=(6, 0, 0), hips_loc=(0, -0.14, -0.01)))),
    # Mist off the Water: it shakes itself from nose to tail; the mist flies; the head comes up beside them.
    "Mist_off_the_Water": X.g(1.4, 0.95,
                              (0.2, _p(neck=(26, 0, 0), head=(-6, 0, 0), hips_loc=(0, 0.06, -0.05))),
                              (0.35, _p(neck=(22, 0, 24), head=(-4, 26, 14), spine=(0, 10, 0), tail_1=(0, 0, 26), hips_loc=(0, 0.06, -0.05))),
                              (0.5, _p(neck=(22, 0, -24), head=(-4, -26, -14), spine=(0, -10, 0), tail_1=(0, 0, -26), hips_loc=(0, 0.06, -0.05))),
                              (0.65, _p(neck=(18, 0, 18), head=(-4, 20, 10), spine=(0, 8, 0), tail_1=(0, 0, 20), hips_loc=(0, 0.05, -0.04))),
                              ("H", _p(neck=(-16, 0, 0), head=(4, 0, 0), jaw=(18, 0, 0), upperarm_L=(-34, 0, 0), forearm_L=(48, 0, 0), hips_loc=(0, -0.12, 0.02)))),
    "To_the_Water": charge(1.2, 0.5, 0.5),
    # Held Under: neck and forehand driven down and leaned on, again and again.
    "Held_Under": X.g(1.5, 0.45,
                      (0.22, _up(12, 0.0, 0.0, neck=(-12, 0, 0), head=(8, 0, 0), upperarm_L=(-30, 0, 0), forearm_L=(44, 0, 0))),
                      ("H", _p(chest=(12, 0, 0), neck=(52, 0, 0), head=(-6, 0, 0), jaw=(16, 0, 0), upperarm_L=(-28, 0, 0), upperarm_R=(-20, 0, 0), forearm_L=(30, 0, 0), forearm_R=(20, 0, 0), hips_loc=(0, -0.1, -0.1))),
                      (0.75, _p(chest=(8, 0, 0), neck=(42, 0, 10), head=(-4, 0, 8), jaw=(6, 0, 0), upperarm_L=(-24, 0, 0), upperarm_R=(-18, 0, 0), forearm_L=(26, 0, 0), forearm_R=(18, 0, 0), hips_loc=(0, -0.08, -0.06))),
                      (1.05, _p(chest=(14, 0, 0), neck=(54, 0, -6), head=(-6, 0, -6), jaw=(14, 0, 0), upperarm_L=(-30, 0, 0), upperarm_R=(-22, 0, 0), forearm_L=(32, 0, 0), forearm_R=(22, 0, 0), hips_loc=(0, -0.1, -0.12)))),
}, **HORSE_L)


# ============================================================================================
# Riders and drivers: a figure built on the two-legged plan's names, then seated and tied to bones of its own
# ============================================================================================

class Seat:
    """Joints for sculpt_parts' limbs where they really are on this figure (metres, before `off` moves them)."""

    def __init__(self, w, joints, tips):
        self.g, self.j, self.t = w.g, joints, tips

    def H(self, n):
        return v3(self.j[n])

    def T(self, n):
        return v3(self.t[n])


def reseat(sc, off, bones):
    """Move every shape of a part by off and give it the figure's own bones."""
    off = v3(off)
    for p in sc.prims:
        p.a, p.b = p.a + off, p.b + off
        if p.bones is not None and p.bones != (None, None):
            p.bones = tuple(bones.get(b, b) for b in p.bones)
    sc.detail = [(c + off, r, a) for c, r, a in sc.detail]


def arms(k, poses):
    """joints, tips for both arms: poses = {side: (elbow, wrist, fingertip)} in units of k."""
    j, t = {}, {}
    for s, x in SIDES:
        e, wr, tp = poses[s]
        j[f"upperarm_{s}"] = (x * 0.17 * k, 0, 1.42 * k)
        j[f"forearm_{s}"], j[f"hand_{s}"] = [a * k for a in e], [a * k for a in wr]
        t[f"hand_{s}"] = [a * k for a in tp]
    return j, t


def vertebrae(w, pts, n, r0, r1, wt, mat="bone", sides=4, wings=((1.0, 0.0), (-0.5, 0.87), (-0.5, -0.87))):
    """A whip or cord of vertebrae along a path."""
    c = curve([v3(p) for p in pts], n)
    for i, p in enumerate(c):
        d = unit(c[min(i + 1, n - 1)] - c[max(i - 1, 0)])
        r = lerp(r0, r1, i / (n - 1))
        L = float(np.linalg.norm(c[min(i + 1, n - 1)] - c[max(i - 1, 0)])) / 2
        ref = unit(np.cross(d, (0.3, 0.5, 0.8)))
        tube(w.g, [p - d * L * 0.5, p + d * L * 0.05, p + d * L * 0.5], [r * 0.6, r, r * 0.45], wt(p) if callable(wt) else wt, mat=mat, n=sides, ref=tuple(ref), cap1=False)
        if r > 0.012:
            for q in [ref * a + np.cross(d, ref) * b_ for a, b_ in wings]:
                spike(w.g, p + q * r * 0.7, p + q * r * 2.0 + d * r * 0.7, r * 0.42, wt(p) if callable(wt) else wt, None, mat=mat, sides=3)


GREATCOAT = dict(coatc=S.cloth("#262126", "#0d0b0d", "#4a4248", seed=11, weave=420, fold=0.8, stain="#120d0d", stain_amt=0.3), collar=S.cloth("#3a1a1e", "#170a0c", "#5e2e32", seed=12, weave=420, fold=0.6),
                 leather=S.leather("#241b17", "#0e0a09", "#4a3a30", seed=13, scale=0.7), leather_sole=S.leather("#15100d", "#080605", "#2c2320", seed=14), brass=S.metal("#8c7440", "#3d3018", "#cbb074", rust="#3f4a38", rust_amt=0.5, seed=15), gore=S.skin("#5a1214", "#220506", "#8a2a28", seed=16, wrinkle=1.4), bone=S.bone(seed=17))


def headless(w, k, off, joints, tips, bones, part="rider", res=0.0065, share=0.8, glove=True):
    """The rider's body: a buttoned greatcoat, a stump of neck in a stiff collar."""
    r = w.part(part, k=0.04 * k, tau=0.022, share=share, res=res)
    st = Seat(w, joints, tips)
    A.trunk(r, k, "coatc", gaunt=0.0, muscle=0.35, width=1.08)
    for s, x in SIDES:
        A.arm(r, st, s, k, (0.074 * k, 0.055 * k, 0.042 * k), "coatc", muscle=0.35)
        H, Wd = st.H(f"hand_{s}"), unit(st.T(f"hand_{s}") - st.H(f"hand_{s}"))
        r.cap(H - Wd * 0.075 * k, H - Wd * 0.01, 0.05 * k, 0.054 * k, bone=f"forearm_{s}", mat="collar", k=0.006)          # turned-back cuffs
        A.hand(r, st, s, 1.0 * k, "leather", curl=(66, 80, 48), spread=4, fat=1.15)
    r.cap((0, 0.005, 1.46 * k), (0, -0.005, 1.55 * k), 0.052 * k, 0.05 * k, bone="neck", mat="gore", k=0.02)
    r.ell((0, -0.005, 1.56 * k), (0.05 * k, 0.05 * k, 0.012 * k), bone="neck", mat="gore", k=0.004)
    r.carve_ell((0, -0.02 * k, 1.572 * k), (0.012 * k, 0.012 * k, 0.03 * k), k=0.004)
    r.ell((0, 0.018 * k, 1.565 * k), (0.018 * k, 0.018 * k, 0.018 * k), bone="neck", mat="bone", k=0.002)
    r.carve_ell((0, 0.018 * k, 1.588 * k), (0.008 * k, 0.008 * k, 0.014 * k), k=0.002)
    r.focus((0, 0, 1.55 * k), 0.09, 0.8)
    reseat(r, off, bones)
    O = lambda x, y, z: v3((x * k, y * k, z * k)) + v3(off)  # noqa: E731
    ch = bones["chest"]
    # the collar, standing; lapels; two rows of buttons
    rows = []
    for i, (z, q, ty) in enumerate(((1.46, 0.078, 0.0), (1.53, 0.088, 0.004), (1.605, 0.112, 0.014))):
        rows.append([O(math.sin(t) * q, -math.cos(t) * q * 0.95 + ty, z - 0.05 * max(0, math.cos(t)) * (i / 2)) for t in np.linspace(math.radians(28), math.radians(332), 13)])
    S.sheet(w.g, rows, ch, "coatc", th=0.01, normal=lambda i, j: (math.sin(math.radians(28 + 304 * j / 12)), -math.cos(math.radians(28 + 304 * j / 12)), 0))
    pin = w.pin(part)
    for x in (1, -1):
        rows = []
        for z, a_, b_ in ((1.46, 0.045, 0.08), (1.4, 0.03, 0.115), (1.33, 0.015, 0.1), (1.25, 0.005, 0.03)):
            rows.append([w.surface(part, O(x * q, -0.3, z), n=(0, -1, 0), out=0.009 + 0.006 * (q > 0.05))[0] for q in (a_, (a_ + b_) / 2, b_)])
        S.sheet(w.g, rows, pin, "collar", th=0.006, normal=lambda i, j: (0, -1, 0))
        for z in (1.21, 1.14, 1.07, 1.0):
            q, n = w.surface(part, O(x * 0.045, -0.3, z), n=(0, -1, 0), out=0.001)
            S.dome(w.g, q, n, (0, 0, 1), 0.0115, 0.0115, 0.007, pin(q), glow=False, rim=6, mat="brass")
    return O, pin


# ============================================================================================
# The Dullahan: a headless rider, his own head held high, a whip of a man's spine
# ============================================================================================

DUL_K, DUL_R = 1.52, 1.02
DUL_OFF = (0, -0.02, 0.64)
DUL_J, DUL_T = arms(DUL_R, {"L": ((0.33, -0.2, 1.3), (0.36, -0.42, 1.5), (0.36, -0.46, 1.66)), "R": ((-0.38, -0.02, 1.2), (-0.5, -0.24, 1.28), (-0.55, -0.4, 1.33))})
_o = lambda p: tuple(a + b for a, b in zip(p, DUL_OFF))  # noqa: E731
DUL_EXTRA = [("rider", _o((0, 0, 0.93)), _o((0, 0, 1.2)), "spine"), ("rider_chest", _o((0, 0, 1.2)), _o((0, 0, 1.5)), "rider"),
             ("arm_L", _o(DUL_J["upperarm_L"]), _o(DUL_T["hand_L"]), "rider_chest"),
             ("armu_R", _o(DUL_J["upperarm_R"]), _o(DUL_J["forearm_R"]), "rider_chest"), ("armf_R", _o(DUL_J["forearm_R"]), _o(DUL_T["hand_R"]), "armu_R"),
             ("whip_1", _o((-0.555, -0.38, 1.33)), _o((-0.72, -0.5, 0.95)), "armf_R")]
RIDE = {"hips": "rider", "spine": "rider", "chest": "rider_chest", "neck": "rider_chest", "shoulder_L": "rider_chest", "shoulder_R": "rider_chest", "upperarm_L": "arm_L", "forearm_L": "arm_L", "hand_L": "arm_L",
        "upperarm_R": "armu_R", "forearm_R": "armf_R", "hand_R": "armf_R"}


def carried_head(w, at, fwd, bone, sc=1.0, part="skull", share=0.35):
    """His own head: grey as old cheese, grinning from ear to ear, its light the rider's lantern."""
    fr = Frame(at, fwd, 1.02 * sc)
    hd = w.part(part, k=0.02, share=share, res=0.0048, tau=0.013)
    A.human_head(hd, w, fr, "pallor", gum="gore", lip="lip", gaunt=1.1, brow=1.3, nose=1.0, hook=0.8, chin=1.1, jaw_open=20, wide=1.0, socket=1.45, cheek=1.35, ears="human", tooth=("#9c8a56", "#e6d9a8"), teeth="crooked", eye=0.0085, long=1.05, brow_tilt=1.1, mouth_w=1.75, H=bone, Jb=bone)
    fr.cap(hd, (-0.02, 0, -0.08), (-0.015, 0, -0.145), 0.042, 0.045, bone=bone, mat="pallor", k=0.02)
    fr.ell(hd, (-0.015, 0, -0.19), (0.05, 0.05, 0.012), bone=bone, mat="gore", k=0.01)
    rng = np.random.default_rng(5)
    roots = []
    for p, o, a in crown(fr, None, 17, 5, lo=62, hi=298, z=(0.02, 0.115)):
        L = rng.uniform(0.1, 0.24)
        roots.append(([p - o * 0.008, p + o * 0.03, p + o * 0.055 + v3((rng.normal(0, 0.012), 0.02, -L * 0.6)), p + o * 0.05 + v3((rng.normal(0, 0.02), 0.04, -L))], 0.019))
    A.strands(w, roots, bone, "hairb", n=3, res=4)
    return fr


def dullahan(w):
    k, r = DUL_K, DUL_R
    fr = horse(w, k, gaunt=0.85, eye=0.0105, jaw_open=16, res=0.0115, share=0.9)
    horse_mane(w, k, 0, fr, n=15, L=(0.18, 0.32), r=0.026, seed=1, side=0.5, res=4)
    horse_tail(w, k, 0, n=8, r=0.03, res=5)
    O, pin = headless(w, r, DUL_OFF, DUL_J, DUL_T, RIDE, res=0.0085, share=0.62)
    rd = w["rider"]
    for s, x in SIDES:                                                                        # booted legs astride
        hip, kn, an, toe = O(x * 0.08, 0.0, 0.95), O(x * 0.24, -0.27, 0.86), O(x * 0.255, -0.17, 0.44), O(x * 0.26, -0.33, 0.4)
        rd.cap(hip, kn, 0.09 * r, 0.068 * r, bone="rider", mat="coatc", k=0.03)
        rd.cap(kn, an, 0.064 * r, 0.043 * r, bone="rider", mat="leather", k=0.02)
        rd.cap(kn + v3((0, 0.01, -0.02)), kn + v3((0, 0.012, -0.07)), 0.072 * r, 0.068 * r, bone="rider", mat="leather", k=0.008)
        rd.cap(an - v3((0, -0.02, 0.03)), toe, 0.042 * r, 0.032 * r, bone="rider", mat="leather", k=0.02)
        tube(w.g, [toe + v3((0, 0.05, 0.42)), toe + v3((0, 0.05, 0.07))], [0.011, 0.011], "rider", mat="leather", n=4, flat=0.4, ref=(1, 0, 0))
        ring = [toe + v3((math.sin(t) * 0.05, 0.05, 0.02 + math.cos(t) * 0.055)) for t in np.linspace(0, TAU, 9)]
        tube(w.g, ring, [0.007] * 9, "rider", mat="brass", n=4, cap1=False)
    # saddle, cloth, girth; bridle and reins
    sd = w.part("saddle", k=0.02, share=0.12, res=0.012)
    sd.ell((0, 0.03, 0.985 * k), (0.15, 0.27, 0.05), axis=(0, 1, 0.02), bone="spine", mat="leather")
    sd.cap((-0.07, 0.29, 1.03 * k), (0.07, 0.29, 1.03 * k), 0.04, bone="spine", mat="leather", k=0.04)
    sd.cap((0, -0.2, 1.0 * k), (0, -0.23, 1.075 * k), 0.032, 0.036, bone="spine", mat="leather", k=0.03)
    rng = np.random.default_rng(3)
    # the greatcoat's skirts, spread over the horse's back and flanks
    for x in (1, -1):
        rows = []
        for i, (a_, z, y0, y1) in enumerate(((0.12, 0.99, -0.13, 0.13), (0.2, 0.93, -0.17, 0.24), (0.3, 0.76, -0.2, 0.33), (0.335, 0.58, -0.2, 0.4), (0.35, 0.36, -0.16, 0.46))):
            rows.append([O(x * a_ * (1 + 0.05 * (-1) ** j * (i > 1)) * (1 - 0.1 * abs(q - 0.4)), y0 + (y1 - y0) * q, z - 0.02 * i * (j % 2) + (rng.uniform(0, 0.1) if i == 4 else 0)) for j, q in enumerate(np.linspace(0, 1, 8))])
        S.sheet(w.g, rows, "rider", "coatc", th=0.012, normal=lambda i, j, x=x: (x, 0, 0.3))
    rows = []
    for i, (z, a_, y) in enumerate(((1.47, 0.09, 0.075), (1.4, 0.2, 0.1), (1.27, 0.24, 0.15), (1.08, 0.26, 0.21), (0.95, 0.28, 0.3), (0.86, 0.3, 0.46), (0.68, 0.31, 0.58))):     # a cape down his back
        rows.append([O(math.sin(math.radians(80) * q) * a_, y * (0.35 + 0.65 * math.cos(math.radians(70) * q)) + 0.014 * (-1) ** j * (i > 1), z + (rng.uniform(0, 0.1) if i == 6 else 0)) for j, q in enumerate(np.linspace(-1, 1, 11))])
    S.sheet(w.g, rows, lambda p: {"rider_chest": 1.0} if p[2] > 1.2 * r + 0.64 else {"rider": 1.0}, "coatc", th=0.012, normal=lambda i, j: (0, 1, 0.2))
    for d, rr in ((0.27, 0.053), (0.045, 0.1)):
        pts = [w.surface("head", fr(d, math.sin(t) * rr * 1.6, math.cos(t) * rr * 1.6 - 0.01), out=0.006)[0] for t in np.linspace(0, TAU, 13)]
        tube(w.g, pts, [0.0095] * 13, "head", mat="leather", n=4, flat=0.5, cap1=False)
    for x in (1, -1):
        a = fr(0.29, x * 0.052, -0.03)
        tube(w.g, [a, fr(0.17, x * 0.062, -0.03), fr(0.06, x * 0.078, 0.0)], [0.008] * 3, "head", mat="leather", n=4)
        tube(w.g, list(curve([a, v3((x * 0.13, -0.62 * k, 0.99 * k)), v3((x * 0.1, -0.33 * k, 1.03 * k)), v3((0, -0.16 * k, 1.09 * k))], 7)), [0.008] * 7, [{"head": 1.0}, {"head": 0.5, "neck": 0.5}, {"neck": 1.0}, {"neck": 0.7, "chest": 0.3}, {"chest": 1.0}, {"chest": 1.0}, {"spine": 1.0}], mat="leather", n=4)
    # his head, held up by the hair
    hr = O(0.36, -0.47, 1.55)
    hf = carried_head(w, hr + v3((0.0, -0.02, 0.21)), (0.1, -1, -0.12), "arm_L", 1.12)
    # the whip
    g0 = O(-0.575, -0.43, 1.35)
    pts = [g0 + v3((-0.05, -0.1, 0.05)), g0 + v3((-0.13, -0.16, -0.05)), g0 + v3((-0.18, -0.14, -0.35)), g0 + v3((-0.2, -0.02, -0.7)), g0 + v3((-0.16, 0.1, -1.0)), g0 + v3((-0.2, 0.24, -1.2))]
    tube(w.g, [g0 + v3((0.05, 0.09, -0.05)), g0, g0 + v3((-0.05, -0.1, 0.05))], [0.015, 0.0165, 0.013], "armf_R", mat="leather", n=6, cap0=True)
    vertebrae(w, pts, 17, 0.026, 0.0075, "whip_1")
    w.flow = {"coat": (0, 1, -0.5), "mane": (0, 0.2, -1), "coatc": (0, 0.2, -1)}
    w.mats = dict(GREATCOAT, coat=short_coat("#1a181b", "#070608", "#47434a", seed=1, patch=0.6), muzzle=S.leather("#121012", "#050405", "#383338", seed=2, scale=0.5), ear=S.skin("#2a1c20", "#120b0d", "#46343a", seed=3), gum=S.skin("#4a161a", "#1e0709", "#74302f", seed=4),
                  hoof=S.bone("#1c1b1c", "#080808", "#444244", seed=5), mane=S.hair("#0f0d10", "#030303", "#37333a", seed=6, freq=150), pallor=S.skin("#a9a88c", "#58583f", "#d6d4b4", vein="#5a5a44", vein_amt=0.7, wrinkle=1.2, seed=7, scale=0.8), lip=S.skin("#7a4a40", "#3a1c18", "#9c6e60", seed=8), hairb=S.hair("#2a231c", "#0e0b08", "#54493c", seed=9))

    def paint(c, part, mat, rgb, h):
        Q = c.P
        rgb = S.blood(rgb, Q, [O(0, -0.1, 1.46), O(0.05, -0.12, 1.4), O(-0.06, -0.11, 1.38)], 0.07, seed=2, amt=0.8)
        rgb = S.blood(rgb, Q, [hf(0.0, 0, -0.17)], 0.05, seed=3, amt=0.8)
        ember = (part == "head") * sstep(0.05 * k, 0.02 * k, np.minimum(np.linalg.norm(Q - fr(0.105, 0.05, 0.032), axis=1), np.linalg.norm(Q - fr(0.105, -0.05, 0.032), axis=1)))
        return blend(rgb, hexc("#5a1c08"), ember * 0.6), h
    w.paint = paint
    w.dens += [(hf(0.02, 0, 0), 0.17, 2.0)]


def _whip(back=1.0):
    return dict(armu_R=(-30, 0, 30 * back), armf_R=(-70, 0, 10), whip_1=(90, 0, 0), rider_chest=(-8, 0, 20 * back))


_LASH = dict(armu_R=(-26, 0, -52), armf_R=(20, 0, -20), whip_1=(-88, 0, -10), rider_chest=(14, 0, -34), rider=(8, 0, 0))
_CROP = dict(armu_R=(20, 0, 10), armf_R=(-20, 0, 0), whip_1=(40, 0, 10), rider=(16, 0, 0), rider_chest=(10, 0, 0), arm_L=(-10, 0, 0))
DUL_SHOTS = X.pack({
    "Hit": (0.417, None, [(0.0, None), (0.1, _p(neck=(-18, 0, 10), head=(14, 0, 8), jaw=(20, 0, 0), rider=(-14, 0, 0), rider_chest=(-10, 0, 12), whip_1=(20, 0, 0), hips_loc=(0, 0.08, -0.02))), (0.417, None)]),
    "Death": X.hound_death(-0.62, 84),
    "Attack_Close": X.g(0.85, 0.42, (0.22, _p(neck=(-8, 0, 0), hips_loc=(0, 0.06, -0.02), **_whip())), ("H", _p(neck=(6, 0, 0), hips_loc=(0, -0.08, 0.0), **_LASH)), (0.6, _p(hips_loc=(0, -0.06, 0), **{**_LASH, "whip_1": (-40, 0, -30)}))),
    # Gallop: two bounds and the whip comes over.
    "Gallop": charge(1.2, 0.56, 0.6, extra=_whip(), extra_h=_LASH),
    "Ride_Down": charge(1.15, 0.5, 1.2, extra=dict(_CROP), extra_h=dict(_CROP, arm_L=(-34, 0, 0))),
    "Wheel_Away": wheel_away(1.15, dict(rider=(18, 0, 0), rider_chest=(6, 0, -16), arm_L=(-16, 0, 0), whip_1=(30, 0, 20))),
}, **HORSE_L)


def _sway(name, t, L, pose, R):
    """The whip swings, the held head turns a little, whatever the horse does."""
    if name not in ("Idle", "Walk", "Run"):
        return
    a = {"Idle": 9, "Walk": 14, "Run": 20}[name]
    n = {"Idle": 1, "Walk": 2, "Run": 2}[name]
    for b, (x, y, z) in {"whip_1": (a * math.sin(TAU * n * t / L), 0, a * 1.3 * math.cos(TAU * n * t / L)), "arm_L": (4 * math.sin(TAU * n * t / L), 0, a * 0.8 * math.sin(TAU * t / L + 1)), "rider": (a * 0.35 * math.cos(TAU * 2 * n * t / L), 0, 0)}.items():
        if b in R.rest:
            d = Euler([math.radians(q) for q in (x, y, z)], "XYZ").to_quaternion()
            r = R.rest[b]
            pose[b] = (r.inverted() @ d @ r, None)


# ============================================================================================
# The Death Coach's Driver: the same rider, down off the box
# ============================================================================================

DRV_BASE = {"spine": ("r", (6, 0, 0)), "chest": ("r", (2, 0, 0)), "upperarm_L": ("a", (0.4, -0.7, -0.25)), "forearm_L": ("a", (0.1, -0.55, 0.9)), "hand_L": ("r", (0, 0, 0))}
DRV_HOLD = {"upperarm_R": ("a", (-0.45, -0.15, -0.95)), "forearm_R": ("a", (-0.25, -0.9, -0.2)), "hand_R": ("r", (0, 0, 0))}


def driver(w):
    from sculpt_folk import held
    k = 1.95 / 1.8
    ident = {b: b for b in RIDE}
    J = {f"{b}_{s}": tuple(w.H(f"{b}_{s}")) for b in ("upperarm", "forearm", "hand") for s in "LR"}
    O, pin = headless(w, k, (0, 0, 0), J, {f"hand_{s}": tuple(w.T(f"hand_{s}")) for s in "LR"}, ident, res=None, share=1.0)
    b = w["rider"]
    for s, x in SIDES:
        A.leg(b, w, s, k, (0.1 * k, 0.07 * k, 0.055 * k), "coatc", muscle=0.4, shinmat="leather")
        A.foot(b, w, s, k * 1.08, "leather", w=1.05, boot=0.6, up=0.004)
        Kn = w.H(f"shin_{s}")
        b.cap(Kn - v3((0, 0, 0.04)), Kn - v3((0, 0, 0.11)), 0.082, 0.076, bone=f"shin_{s}", mat="leather", k=0.008)
    rng = np.random.default_rng(3)
    # the greatcoat, open at the front, to the calf; three shoulder capes, a coachman's
    hg = A.hang(1.0 * k, 0.4 * k, 0.75)
    r0 = rng.uniform(0, 0.09, 24)
    A.skirt(w.g, [(1.02 * k, 0.152 * k, 0.115 * k, 0.115 * k), (0.88 * k, 0.185 * k, 0.14 * k, 0.16 * k), (0.68 * k, 0.225 * k, 0.16 * k, 0.21 * k), (0.48 * k, 0.255 * k, 0.175 * k, 0.25 * k), (0.3 * k, 0.28 * k, 0.185 * k, 0.28 * k)], 24, hg, "coatc",
            rag=lambda j: float(r0[j]), wave=lambda i, j: 1 + 0.04 * (-1) ** j * (i > 0), th=0.011, lo=16, hi=344)
    ring = [w.surface("rider", (math.sin(t) * 0.16 * k, -math.cos(t) * 0.12 * k, 1.03 * k), n=(math.sin(t), -math.cos(t), 0), out=0.012, reach=0.06)[0] for t in np.linspace(0, TAU, 19)]
    tube(w.g, ring, [0.022] * 19, "hips", mat="leather", n=5, flat=0.5, cap1=False)
    gbox(w.g, ring[0] + v3((0, -0.012, 0)), (0.032, 0.008, 0.027), np.eye(3), "hips", "brass")
    for q, (z1, a1) in enumerate(((1.15, 0.27), (1.24, 0.255), (1.32, 0.235))):
        rows = []
        for i, t0 in enumerate((0, 0.35, 0.7, 1)):
            z, a_ = lerp(1.47, z1, t0), (0.095, 0.2 + 0.01 * (2 - q), 0.23 + 0.012 * (2 - q), a1)[i]
            rows.append([(math.sin(t) * a_ * k, (-math.cos(t) * a_ * 0.62 + 0.012) * k - 0.004 * q, (z + 0.012 * (-1) ** j * (i == 3)) * k) for j, t in enumerate(np.linspace(math.radians(24), math.radians(336), 19))])
        S.sheet(w.g, rows, pin, "coatc" if q != 1 else "collar", th=0.008, normal=lambda i, j: (math.sin(math.radians(24 + 312 * j / 18)), -math.cos(math.radians(24 + 312 * j / 18)), 0.4))
    # his head under his arm? No: held out before him, to see by
    from make_monsters import full_pose
    M, back = MK.posed_frame(w.rig, full_pose(DRV_BASE, DRV_HOLD), "hand_L")
    gl = v3(M @ Vector((0, w.rig.data.bones["hand_L"].length * 0.6, 0)))
    toR = lambda p: v3(back(Vector(tuple(float(a) for a in p))))  # noqa: E731
    c0 = toR(gl + v3((0, -0.02, 0.17)))
    f0 = unit(toR(gl + v3((0, -1.02, 0.12))) - c0)
    # (Frame keeps heads upright: turn the whole head by its own up instead)
    fr = Frame(c0, f0, 1.0)
    up = unit(toR(gl + v3((0, -0.02, 1.17))) - c0)
    fr.u = unit(up - (up @ fr.f) * fr.f)
    fr.x = unit(np.cross(fr.u, fr.f)) * -1
    if np.linalg.det(np.array([fr.x, -fr.f, fr.u])) < 0:
        fr.x = -fr.x
    hd = w.part("skull", k=0.02, share=0.5, res=0.0045, tau=0.013)
    A.human_head(hd, w, fr, "pallor", gum="gore", lip="lip", gaunt=1.1, brow=1.3, nose=1.0, hook=0.8, chin=1.1, jaw_open=20, wide=1.0, socket=1.45, cheek=1.35, ears="human", tooth=("#9c8a56", "#e6d9a8"), teeth="crooked", eye=0.0085, long=1.05, brow_tilt=1.1, mouth_w=1.75, H="hand_L", Jb="hand_L")
    fr.cap(hd, (-0.02, 0, -0.08), (-0.015, 0, -0.145), 0.042, 0.045, bone="hand_L", mat="pallor", k=0.02)
    roots = []
    for p, o, a in crown(fr, None, 26, 5, lo=62, hi=298, z=(0.02, 0.115)):
        L = rng.uniform(0.08, 0.2)
        roots.append(([p - o * 0.008, p + o * 0.03, p + o * 0.055 - fr.u * L * 0.6 - fr.f * 0.02, p + o * 0.05 - fr.u * L - fr.f * 0.04], 0.014))
    A.strands(w, roots, "hand_L", "hairb", n=3, res=4)
    # the spine whip, hanging from his right hand to the ground
    gr, R = held(w, "R", DRV_BASE, DRV_HOLD, 1.0 * k)
    tube(w.g, [R(gr + v3((0, 0.07, 0.07))), R(gr), R(gr - v3((0, 0.05, 0.05)))], [0.015, 0.0165, 0.013], "hand_R", mat="leather", n=6, cap0=True)
    a = gr - v3((0, 0.05, 0.05))
    path = [a, a + v3((-0.03, -0.09, -0.06)), a + v3((-0.05, -0.12, -0.3)), a + v3((-0.06, -0.06, -0.62)), a + v3((-0.1, 0.02, -0.8))]
    c = curve([v3(p) for p in path], 30)

    def wt(p):
        i = int(np.argmin([np.linalg.norm(R(q) - p) for q in c]))
        t = i / 29
        return {"whip_1": 1.0} if t < 0.33 else {"whip_2": 1.0} if t < 0.68 else {"whip_3": 1.0}
    vertebrae(w, [R(p) for p in path], 22, 0.0235, 0.0075, wt)
    w.flow = {"coatc": (0, 0, -1)}
    w.mats = dict(GREATCOAT, pallor=S.skin("#a9a88c", "#58583f", "#d6d4b4", vein="#5a5a44", vein_amt=0.7, wrinkle=1.2, seed=7, scale=0.8), lip=S.skin("#7a4a40", "#3a1c18", "#9c6e60", seed=8), hairb=S.hair("#2a231c", "#0e0b08", "#54493c", seed=9))

    def paint(c_, part, mat, rgb, h):
        rgb = S.blood(rgb, c_.P, [O(0, -0.1, 1.46), O(0.05, -0.12, 1.4), O(-0.06, -0.11, 1.36), O(0.0, -0.12, 1.25)], 0.07, seed=2, amt=0.8)
        return blend(rgb, hexc("#3f3626"), (mat == "coatc") * sstep(0.45, 0.25, c_.P[:, 2]) * 0.55), h
    w.paint = paint
    w.dens = [(fr(0.02, 0, 0), 0.17, 2.0)]


def whip_bones(rig):
    """Three bones down the whip, where the posed hand lets it hang."""
    from make_monsters import full_pose
    M, back = MK.posed_frame(rig, full_pose(DRV_BASE, DRV_HOLD), "hand_R")
    g = M @ Vector((0, rig.data.bones["hand_R"].length * 0.55, 0))
    ps = [back(g + Vector(o)) for o in ((-0.01, -0.07, -0.07), (-0.05, -0.16, -0.28), (-0.055, -0.13, -0.55), (-0.1, -0.03, -0.85))]
    return [("whip_1", ps[0], ps[1], "hand_R"), ("whip_2", ps[1], ps[2], "whip_1"), ("whip_3", ps[2], ps[3], "whip_2")]


_BACKW = dict(whip_1=(50, 0, 0), whip_2=(40, 0, 0), whip_3=(40, 0, 0))
_FWDW = dict(whip_1=(-50, 0, 0), whip_2=(-30, 0, 0), whip_3=(-14, 0, 0))
DRV_SHOTS = X.pack({
    "Hit": X.HIT, "Death": X.DEATH,
    "Attack_Close": X.g(0.8, 0.36, (0.2, _p({"upperarm_R": ("a", (-0.4, 0.3, 0.9)), "forearm_R": ("a", (-0.1, 0.6, 0.8))}, chest=(-6, 0, -20), spine=(-6, 0, -8), **_BACKW)),
                        ("H", _p({"upperarm_R": ("a", (-0.2, -1, 0.05)), "forearm_R": ("a", (0.0, -1, -0.1))}, chest=(12, 0, 20), spine=(12, 0, 8), hips_loc=(0, -0.1, -0.05), **X.step(), **_FWDW))),
    # Gallop: long strides, coat flying, and the whip across them as he passes.
    "Gallop": X.g(1.05, 0.55,
                  (0.22, _p({"upperarm_R": ("a", (-0.8, 0.5, -0.2)), "forearm_R": ("a", (-0.7, 0.5, 0.2))}, spine=(18, 0, -10), chest=(6, 0, -22), hips_loc=(0, 0.0, -0.06), thigh_L=(-48, 0, 0), shin_L=(50, 0, 0), thigh_R=(26, 0, 0), shin_R=(30, 0, 0), **_BACKW)),
                  ("H", _p({"upperarm_R": ("a", (-0.15, -1, 0.0)), "forearm_R": ("a", (0.6, -0.8, -0.1))}, spine=(22, 0, 14), chest=(10, 0, 30), hips_loc=(0, -0.28, -0.06), thigh_R=(-50, 0, 0), shin_R=(44, 0, 0), thigh_L=(28, 0, 0), shin_L=(24, 0, 0), **_FWDW)),
                  (0.78, _p({"upperarm_R": ("a", (0.3, -0.8, -0.3)), "forearm_R": ("a", (0.9, -0.3, -0.2))}, spine=(18, 0, 16), chest=(8, 0, 34), hips_loc=(0, -0.22, -0.08), thigh_R=(-30, 0, 0), shin_R=(34, 0, 0), thigh_L=(20, 0, 0), whip_1=(-10, 0, 30), whip_2=(10, 0, 20)))),
    # Spine Whip: round his head, and down with the whole back behind it.
    "Spine_Whip": X.g(1.2, 0.66,
                      (0.22, _p({"upperarm_R": ("a", (-0.8, 0.2, 0.6)), "forearm_R": ("a", (-0.5, 0.5, 0.8))}, chest=(-6, 0, -24), spine=(-6, 0, -10), hips_loc=(0, 0.05, 0), **_BACKW)),
                      (0.44, _p({"upperarm_R": ("a", (-0.15, 0.2, 1)), "forearm_R": ("a", (0.3, 0.2, 1))}, chest=(-14, 0, 6), spine=(-10, 0, 0), hips_loc=(0, 0.07, 0.03), whip_1=(80, 0, 0), whip_2=(50, 0, 0), whip_3=(50, 0, 0))),
                      ("H", _p({"upperarm_R": ("a", (-0.05, -1, -0.2)), "forearm_R": ("a", (0.1, -0.95, -0.4))}, chest=(20, 0, 18), spine=(24, 0, 8), hips_loc=(0, -0.2, -0.12), **X.step(1.2), **_FWDW)),
                      (0.86, _p({"upperarm_R": ("a", (0.05, -0.8, -0.6)), "forearm_R": ("a", (0.2, -0.7, -0.7))}, chest=(20, 0, 22), spine=(24, 0, 10), hips_loc=(0, -0.2, -0.14), **X.step(1.2), whip_1=(-20, 0, 0)))),
    # Back to the Box: a coachman's leap, up and gone, and the lash cracks down from it.
    "Back_to_the_Box": X.g(1.15, 0.62,
                           (0.24, _p({"upperarm_R": ("a", (-0.4, 0.4, -0.8))}, spine=(26, 0, 0), chest=(8, 0, 0), hips_loc=(0, 0.05, -0.28), **X.crouch(1.5), whip_1=(30, 0, 0))),
                           (0.44, _p({"upperarm_R": ("a", (-0.4, 0.3, 0.9)), "forearm_R": ("a", (-0.1, 0.5, 0.9))}, spine=(-4, 0, 0), chest=(-8, 0, -10), hips_loc=(0, -0.02, 0.5), thigh_L=(-50, 0, 0), shin_L=(64, 0, 0), thigh_R=(-20, 0, 0), shin_R=(50, 0, 0), **_BACKW)),
                           ("H", _p({"upperarm_R": ("a", (-0.1, -1, -0.05)), "forearm_R": ("a", (0.05, -1, -0.2))}, spine=(20, 0, 8), chest=(14, 0, 16), hips_loc=(0, -0.12, 0.26), thigh_L=(-60, 0, 0), shin_L=(60, 0, 0), thigh_R=(-30, 0, 0), shin_R=(56, 0, 0), **_FWDW)),
                           (0.86, _p(spine=(24, 0, 4), chest=(10, 0, 8), hips_loc=(0, -0.08, -0.24), **X.crouch(1.3), whip_1=(-10, 0, 0)))),
}, Walk=1.05, Run=0.66)


# ============================================================================================
# Wheels, and what rolls on them
# ============================================================================================

def wheel(w, c, r, bone, x, n=10, rim="rimw", spoke="wood", tyre="iron", wd=0.03, seg=18, hub=0.05):
    """A spoked wheel on an axle along X, at c, dished a little outward (x: its side)."""
    c = v3(c)
    pt = lambda t, q, o: c + v3((o, math.sin(t) * q, math.cos(t) * q))  # noqa: E731
    ri = r - 0.055 * r / 0.42
    prof = [(ri, wd * 0.8, rim), (r, wd, tyre), (r, -wd, rim), (ri, -wd * 0.8, rim)]
    ids = [[w.g.verts([pt(TAU * j / seg, q, o)], bone, axis=(0, math.cos(TAU * j / seg), -math.sin(TAU * j / seg)))[0] for j in range(seg)] for q, o, _ in prof]
    for i in range(4):
        a, b = ids[i], ids[(i + 1) % 4]
        for j in range(seg):
            q = (j + 1) % seg
            w.g.quad(a[j], b[j], b[q], a[q], mat=prof[i][2])
    for j in range(n):
        t = TAU * (j + 0.5) / n
        tube(w.g, [pt(t, hub * 0.7, x * 0.012), pt(t, r - 0.05 * r / 0.42, 0)], [0.018, 0.013], bone, mat=spoke, n=3, ref=(1, 0, 0), cap0=False, cap1=False)
    lathe(w.g, c - v3((x * 0.05, 0, 0)), (x, 0, 0), [(0, hub * 0.85), (0.02, hub), (0.075, hub), (0.11, hub * 0.5)], 7, bone, spoke, ref=(0, 0, 1), mats={2: tyre})


def roll(axles, turns=None, more=None):
    """post: turn the wheels (bones along X, at their axle) with the gait, whole turns a loop."""
    def post(name, t, L, pose, R):
        T_ = {"Idle": 0, "Walk": 1, "Run": 1}
        if name in T_:
            ang = TAU * T_[name] * t / L
        else:
            u = min(1.0, max(0.0, t / L))
            ang = {"Wheel_Away": -1, "Rein_In": 0.5}.get(name, 1) * TAU * (u * u * (3 - 2 * u)) if name not in ("Hit", "Death") else 0.0
        for b in axles:
            d = Euler((ang, 0, 0), "XYZ").to_quaternion()
            r = R.rest[b]
            pose[b] = (r.inverted() @ d @ r, None)
        if more:
            more(name, t, L, pose, R)
    return post


# ============================================================================================
# The Death Coach: a black hearse, its sides ribbed like a carcass; the horse in its shafts has no head
# ============================================================================================

COA_K, COA_Y = 1.45, -1.05
COA_EXTRA = [("coach", (0, 0.9, 0.7), (0, 0.9, 1.0), "root"), ("axle_f", (0, 0.35, 0.36), (0.3, 0.35, 0.36), "coach"), ("axle_r", (0, 1.5, 0.44), (0.3, 1.5, 0.44), "coach"),
             ("lamp_L", (0.5, 0.2, 1.62), (0.5, 0.2, 1.45), "coach"), ("lamp_R", (-0.5, 0.2, 1.62), (-0.5, 0.2, 1.45), "coach")]


def death_coach(w):
    k = COA_K
    horse(w, k, COA_Y, gaunt=0.9, head=False, res=0.0125, share=1.0)
    b = w["body"]
    P = lambda x, y, z: v3((x * k, y * k + COA_Y, z * k))  # noqa: E731
    # the neck ends: raw meat, the bone standing out of it
    e = P(0, -0.655, 1.305)
    d = unit(P(0, -0.66, 1.3) - P(0, -0.54, 1.13))
    b.carve_ell(e + d * 0.085, (0.2, 0.2, 0.075), axis=(1, 0, 0), up=d, k=0.012)
    b.ell(e + d * 0.008, (0.062, 0.095, 0.022), axis=(0, 1, 0.8), up=d, bone="neck", mat="gore", k=0.006)
    b.cap(e - d * 0.04, e + d * 0.045, 0.026, 0.024, bone="neck", mat="bone", k=0.003)
    b.focus(e, 0.13, 0.8)
    for i in range(9):
        t = TAU * i / 9
        q = e + v3((math.sin(t) * 0.055, math.cos(t) * 0.07, -0.01 + 0.03 * math.cos(t)))
        spike(w.g, q - d * 0.02, q + d * (0.03 + 0.03 * (i % 3)) + v3((math.sin(t) * 0.03, math.cos(t) * 0.02, 0)), 0.015, "neck", None, mat="gore", sides=4, steps=2)
    horse_mane(w, k, COA_Y, None, n=13, L=(0.2, 0.34), r=0.027, seed=1, forelock=False, res=4)
    horse_tail(w, k, COA_Y, n=8, r=0.03, res=5)
    # collar, traces, plumes at the withers
    ring = [P(math.sin(t) * 0.155, -0.39 + 0.1 * math.cos(t), 0.82 + 0.21 * math.cos(t)) for t in np.linspace(0, TAU, 13)]
    tube(w.g, ring, [0.036] * 13, "chest", mat="leather", n=5, cap1=False)
    pl = P(0, -0.27, 1.02)
    for i in range(5):
        a = (i - 2) * 0.35
        tube(w.g, [pl, pl + v3((a * 0.05, 0.01, 0.13)), pl + v3((a * 0.13, 0.05, 0.24)), pl + v3((a * 0.2, 0.13, 0.25))], [0.008, 0.026, 0.034, 0], "chest", mat="plume", n=4, flat=0.35, tip=True, ref=(0, 1, 0.3))
    C = "coach"
    I3 = np.eye(3)
    g = w.g
    for x in (1, -1):                                                                        # shafts
        tube(g, list(curve([(x * 0.3, 0.32, 0.62), (x * 0.33, -0.2, 0.78), (x * 0.3, -1.0, 0.98), (x * 0.23, -1.6, 1.05), (x * 0.25, -1.72, 1.02)], 6)), [0.033, 0.033, 0.03, 0.027, 0.022, 0.017], C, mat="black", n=4)
        tube(g, list(curve([P(x * 0.16, -0.36, 0.74), P(x * 0.175, 0.1, 0.72), (x * 0.26, 0.2, 0.62)], 4)), [0.012] * 4, {C: 1.0}, mat="leather", n=4, flat=0.5, ref=(1, 0, 0))
    # undercarriage and springs
    gbox(g, (0, 0.92, 0.56), (0.06, 0.82, 0.045), I3, C, "black")
    for y, z in ((0.35, 0.36), (1.5, 0.44)):
        tube(g, [(-0.6, y, z), (0.6, y, z)], [0.03, 0.03], C, mat="iron", n=6)
        for x in (1, -1):
            tube(g, list(curve([(x * 0.36, y - 0.02, z), (x * 0.4, y + (0.2 if y < 1 else -0.2), z + 0.06), (x * 0.38, y + (0.16 if y < 1 else -0.16), z + 0.24), (x * 0.34, y, 0.7)], 4)), [0.02] * 4, C, mat="iron", n=3, cap0=False, cap1=False)
    # the body: a coffin's outline, narrow at the foot, glass in its sides, drawn curtains
    prof = [(0.16, 0.33), (0.45, 0.43), (0.85, 0.45), (1.3, 0.42), (1.68, 0.34)]                # y, half-width at the waist
    zs = [(0.64, 0.86), (0.74, 0.98), (1.02, 1.04), (1.52, 0.98), (1.6, 1.05)]
    rows = []
    for z, q in zs:
        rows.append([(hw * q, y, z) for y, hw in prof] + [(-hw * q, y, z) for y, hw in reversed(prof)])
    n = len(rows[0])
    cen = v3((0, 0.92, 1.1))
    ids = [g.verts(rw, C, axis=(0, 0, 1)) for rw in rows]
    for i in range(4):
        for j in range(n):
            q = (j + 1) % n
            A._facing(g, (ids[i][j], ids[i][q], ids[i + 1][q], ids[i + 1][j]), (v3(rows[i][j]) + v3(rows[i][q])) / 2 - cen, "glass" if i == 2 else "panel")
    A._facing(g, ids[0][:4], v3((0, 0, -1)), "black")
    # the roof: a coffin lid, its ridge carved; a rail and urns
    lid = [(1.6, 1.1), (1.66, 1.12), (1.8, 0.62), (1.84, 0.3)]
    R_ = [[(hw * q, 0.92 + (y - 0.92) * (1.04 if i < 2 else 0.94 if i == 2 else 0.86), z) for y, hw in prof] + [(-hw * q, 0.92 + (y - 0.92) * (1.04 if i < 2 else 0.94 if i == 2 else 0.86), z) for y, hw in reversed(prof)] for i, (z, q) in enumerate(lid)]
    ids = [g.verts(rw, C, axis=(0, 1, 0)) for rw in R_]
    for i in range(3):
        for j in range(n):
            q = (j + 1) % n
            A._facing(g, (ids[i][j], ids[i][q], ids[i + 1][q], ids[i + 1][j]), v3((R_[i][j][0], (R_[i][j][1] - 0.92) * 0.4, 0.6)), "panel")
    for j in range(4):
        A._facing(g, (ids[3][j], ids[3][j + 1], ids[3][n - 2 - j], ids[3][n - 1 - j]), v3((0, 0, 1)), "panel")
    # ribs: a carcass's, curving up the sides to the roof, a spine along the ridge
    for x in (1, -1):
        for i in range(7):
            y = 0.24 + i * 0.225
            hw = float(np.interp(y, [a for a, _ in prof], [b_ for _, b_ in prof]))
            tube(g, list(curve([(x * hw * 0.8, y + 0.02, 0.68), (x * (hw + 0.09), y, 0.95), (x * (hw + 0.1), y - 0.01, 1.35), (x * (hw * 1.12 + 0.03), y - 0.01, 1.66), (x * 0.05, y + 0.01, 1.87)], 6)), [0.017, 0.027, 0.03, 0.03, 0.027, 0.02], C, mat="bone", n=4, flat=0.75, ref=(0, 1, 0), cap1=False)
    vertebrae(w, [(0, 0.1, 1.84), (0, 0.6, 1.89), (0, 1.2, 1.89), (0, 1.74, 1.83)], 11, 0.052, 0.042, C, wings=((0.0, 1.0), (0.0, -1.0)))
    for x in (1, -1):
        for y in (0.2, 1.62):
            lathe(g, (x * 0.33, y, 1.68), (0, 0, 1), [(0, 0.022), (0.03, 0.013), (0.075, 0.038), (0.17, 0.004)], 5, C, "silver", cap=False)
    # the box: seat, footboard, dash; the reins lie on it, held by no one
    gbox(g, (0, 0.05, 1.2), (0.33, 0.15, 0.035), I3, C, "leather")
    gbox(g, (0, 0.17, 1.38), (0.33, 0.028, 0.16), I3, C, "leather")
    gbox(g, (0, 0.05, 1.0), (0.29, 0.13, 0.17), I3, C, "panel")
    from sculpt_things import rot
    gbox(g, (0, -0.24, 0.86), (0.3, 0.17, 0.018), rot(0, math.radians(24)), C, "black")
    for x in (1, -1):
        tube(g, list(curve([P(x * 0.09, -0.6, 1.17), P(x * 0.13, -0.3, 1.02), (x * 0.14, -0.55, 1.45), (x * 0.08, -0.05, 1.27), (x * 0.05, -0.12, 1.12)], 8)), [0.0095] * 8, [{"neck": 1.0}, {"neck": 0.6, "chest": 0.4}, {"chest": 1.0}, {"chest": 0.7, C: 0.3}, {C: 0.6, "chest": 0.4}, {C: 1.0}, {C: 1.0}, {C: 1.0}], mat="leather", n=3)
    # coffin lamps, burning green
    for s, x in SIDES:
        bn = f"lamp_{s}"
        tube(g, list(curve([(x * 0.33, 0.24, 1.55), (x * 0.42, 0.2, 1.68), (x * 0.5, 0.2, 1.62)], 5)), [0.013] * 5, C, mat="iron", n=4)
        q = v3((x * 0.5, 0.2, 1.6))
        lathe(g, q - v3((0, 0, 0.045)), (0, 0, 1), [(0, 0.075), (0.03, 0.05), (0.055, 0.01)], 6, bn, "iron")
        lathe(g, q - v3((0, 0, 0.27)), (0, 0, 1), [(0, 0.02), (0.02, 0.045), (0.035, 0.05)], 6, bn, "iron")
        lathe(g, q - v3((0, 0, 0.236)), (0, 0, 1), [(0, 0.042), (0.19, 0.06)], 6, bn, "lit", cap=False)
        for j in range(6):
            a = TAU * j / 6
            tube(g, [q + v3((math.cos(a) * 0.046, math.sin(a) * 0.046, -0.236)), q + v3((math.cos(a) * 0.066, math.sin(a) * 0.066, -0.045))], [0.0065, 0.0065], bn, mat="iron", n=3)
    # wheels
    for x in (1, -1):
        wheel(w, (x * 0.58, 0.35, 0.36), 0.36, "axle_f", x, n=8, rim="black", spoke="bone", seg=14)
        wheel(w, (x * 0.6, 1.5, 0.44), 0.44, "axle_r", x, n=9, rim="black", spoke="bone", seg=16)
    # a shroud of black crape off the back
    rng = np.random.default_rng(4)
    rows = [[(xx * (0.36 + 0.03 * i), 1.72 + 0.035 * i + 0.02 * (-1) ** j, z + (rng.uniform(0, 0.16) if i == 4 else 0)) for j, xx in enumerate(np.linspace(-1, 1, 9))] for i, z in enumerate((1.7, 1.5, 1.2, 0.9, 0.55))]
    S.sheet(g, rows, C, "crape", th=0.008, normal=lambda i, j: (0, 1, 0))
    black = S.wood("#17131a", "#060508", "#3a3440", seed=1, ring=70)

    def glass(c):
        u = np.arctan2(c.P[:, 0], c.P[:, 1] - 0.92)
        fold = fbm(np.stack([c.P[:, 1] * 3 + c.P[:, 0] * 3, c.P[:, 2] * 0.15, u], 1), 9, 2, 4)
        lit = sstep(1.5, 1.05, c.P[:, 2]) * sstep(0.45, 0.7, fold)
        rgb = ramp(np.clip(fold * 1.3 - 0.2, 0, 1), hexc("#0a120c"), hexc("#1f3a22"), hexc("#4c7a3e"))
        return rgb, 0.003 * fold, 0.25 * lit

    def panel(c):
        rgb, h = black(c)
        q = np.abs(((c.P[:, 1] - 0.15) / 0.225 + 0.5) % 1 - 0.5)
        ln = sstep(0.03, 0.015, np.abs(c.P[:, 2] - 0.99)) + sstep(0.02, 0.01, np.abs(c.P[:, 2] - 0.76)) + sstep(0.05, 0.02, q) * (c.P[:, 2] < 0.98) * (c.P[:, 2] > 0.77)
        return blend(rgb, hexc("#8a7a4a"), np.clip(ln, 0, 1) * 0.55), h
    w.flow = {"coat": (0, 1, -0.5), "mane": (0, 0.2, -1), "crape": (0, 0, -1)}
    w.mats = dict(GREATCOAT, coat=short_coat("#1a181b", "#070608", "#47434a", seed=1, patch=0.6), hoof=S.bone("#1c1b1c", "#080808", "#444244", seed=5), mane=S.hair("#0f0d10", "#030303", "#37333a", seed=6, freq=150), plume=S.hair("#1c1622", "#070509", "#453a52", seed=7, freq=120),
                  black=black, panel=panel, glass=glass, iron=S.metal("#3f4044", "#17181b", "#77797e", rust="#5e3520", rust_amt=0.6, seed=8), silver=S.metal("#9a9a9c", "#4a4a50", "#dcdcdc", seed=9), crape=S.cloth("#17141a", "#070608", "#37323e", seed=10, weave=420, fold=1.0),
                  lit=lambda c: (ramp(fbm(c.P, 22, 2, 3), hexc("#3fae2c"), hexc("#8cff5a"), hexc("#eaffc0")), np.zeros(len(c.P), F), np.full(len(c.P), 0.95, F)))

    def paint(c, part, mat, rgb, h):
        rgb = S.blood(rgb, c.P, [e - d * 0.03 + v3((x_, 0, -0.01)) for x_ in (-0.06, 0.0, 0.06)], 0.08, seed=2, amt=0.85)
        mud = sstep(0.75, 0.3, c.P[:, 2] + (fbm(c.P, 9, 3, 9) - 0.5) * 0.4) * np.isin(mat.astype(str), ("black", "panel", "bone", "iron"))
        return blend(rgb, hexc("#3a3022"), mud * 0.45), h
    w.paint = paint


def _coach(name, t, L, pose, R):
    """The body rocks on its springs, the lamps swing."""
    n = {"Idle": 1, "Walk": 2, "Run": 2}.get(name, 1)
    q = {"Idle": 0.35, "Walk": 1.3, "Run": 2.4}.get(name, 2.2 if name != "Hit" else 1.5)
    u = 1.0 if name in ("Idle", "Walk", "Run") else math.sin(math.pi * min(1, t / L))
    ph = TAU * n * t / L
    lean = {"Rein_In": -5, "Ride_Down": 2, "Wheel_Away": -2, "Attack_Close": 2}.get(name, 0) * u
    fwd = {"Rein_In": 0.12, "Ride_Down": -0.3, "Wheel_Away": 0.2, "Attack_Close": -0.08}.get(name, 0) * u
    for b, (x, y, z) in {"coach": (lean + q * 0.5 * math.sin(ph) * u, q * math.sin(ph + 1) * u, 0), "lamp_L": (q * 7 * math.sin(ph) * u, q * 5 * math.cos(ph) * u, 0), "lamp_R": (q * 7 * math.sin(ph + 0.7) * u, q * 5 * math.cos(ph + 0.7) * u, 0)}.items():
        d = Euler([math.radians(a) for a in (x, y, z)], "XYZ").to_quaternion()
        r = R.rest[b]
        pose[b] = (r.inverted() @ d @ r, r.inverted() @ Vector((0, fwd, 0)) if b == "coach" else None)


COA_SHOTS = X.pack({
    "Hit": (0.417, None, [(0.0, None), (0.1, _p(neck=(-18, 0, 10), hips_loc=(0, 0.04, -0.02), upperarm_L=(-16, 0, 0), forearm_L=(24, 0, 0))), (0.417, None)]),
    "Attack_Close": X.g(0.8, 0.36, (0.18, _p(neck=(-14, 0, 0), upperarm_L=(-34, 0, 0), forearm_L=(64, 0, 0), hips_loc=(0, 0.04, -0.01))), ("H", _p(neck=(16, 0, 0), upperarm_L=(-44, 0, 0), forearm_L=(8, 0, 0), hips_loc=(0, -0.08, 0))), (0.5, _p(neck=(8, 0, 0), upperarm_L=(-10, 0, 0), hips_loc=(0, -0.05, 0)))),
    "Ride_Down": charge(1.2, 0.52, 0.8),
    # Rein In: hauled back on its haunches, forefeet up, the coach slewing behind it.
    "Rein_In": X.g(1.3, 0.55,
                   (0.25, _p(neck=(14, 0, 0), upperarm_L=(-26, 0, 0), upperarm_R=(-14, 0, 0), hips_loc=(0, -0.04, -0.02))),
                   ("H", _up(27, -0.04, 0.12, neck=(-24, 0, 0), tail_1=(-10, 0, 0), **_FOLD)),
                   (0.85, _up(12, -0.03, 0.1, neck=(-14, 0, 10), upperarm_L=(-26, 0, 0), forearm_L=(48, 0, 0)))),
    "Wheel_Away": wheel_away(1.2),
}, **HORSE_L)


# ============================================================================================
# The Ankou: Death's man in his cart: a white nag, a broad hat, a scythe set backwards
# ============================================================================================

ANK_K, ANK_Y = 1.3, -0.95
ANK_R = 1.05
ANK_OFF = (0, 0.75, 0.665)
ANK_J, ANK_T = arms(ANK_R, {"L": ((0.33, 0.02, 1.16), (0.27, -0.24, 1.08), (0.24, -0.41, 1.07)), "R": ((-0.34, 0.0, 1.17), (-0.35, -0.24, 1.17), (-0.35, -0.42, 1.18))})
_a = lambda p: tuple(x + y for x, y in zip(p, ANK_OFF))  # noqa: E731
ANK_EXTRA = [("cart", (0, 0.75, 0.6), (0, 0.75, 0.9), "root"), ("axle", (0, 0.85, 0.5), (0.3, 0.85, 0.5), "cart"), ("driver", _a((0, 0, 0.93)), _a((0, 0, 1.45)), "cart"), ("ahead", _a((0, 0, 1.55)), _a((0, -0.02, 1.8)), "driver"),
             ("arm_L", _a(ANK_J["upperarm_L"]), _a(ANK_T["hand_L"]), "driver"),
             ("arm_R", _a(ANK_J["upperarm_R"]), _a(ANK_T["hand_R"]), "driver")]
DRIVE = {"hips": "driver", "spine": "driver", "chest": "driver", "neck": "driver", "head": "ahead", "jaw": "ahead", "shoulder_L": "driver", "shoulder_R": "driver", "upperarm_L": "arm_L", "forearm_L": "arm_L", "hand_L": "arm_L", "upperarm_R": "arm_R", "forearm_R": "arm_R", "hand_R": "arm_R"}


def ankou(w):
    k, r = ANK_K, ANK_R
    fr = horse(w, k, ANK_Y, gaunt=1.15, eye=0.0095, res=0.0115, share=0.85)
    horse_mane(w, k, ANK_Y, fr, n=11, L=(0.1, 0.22), r=0.02, seed=1, side=0.3, res=4)
    horse_tail(w, k, ANK_Y, n=6, L=0.8, r=0.024, res=5)
    P = lambda x, y, z: v3((x * k, y * k + ANK_Y, z * k))  # noqa: E731
    g, C, I3 = w.g, "cart", np.eye(3)
    rng = np.random.default_rng(6)
    # the cart: planks, stakes, shafts, two great creaking wheels
    for i in range(5):
        x = -0.4 + 0.2 * i
        gbox(g, (x, 0.8, 0.655 + rng.uniform(-0.004, 0.004)), (0.093, 0.56 + rng.uniform(-0.03, 0.03), 0.018), I3, C, "wood")
    for x in (1, -1):
        for i in range(3):
            gbox(g, (x * (0.5 + 0.02 * i), 0.8 + rng.uniform(-0.02, 0.02), 0.735 + i * 0.105), (0.014, 0.54 + rng.uniform(-0.03, 0.03), 0.044), I3, C, "wood")
        for y in (0.3, 0.8, 1.3):
            tube(g, [(x * 0.49, y, 0.6), (x * 0.565, y, 1.1 + rng.uniform(-0.02, 0.05))], [0.021, 0.018], C, mat="wood", n=4)
        tube(g, list(curve([(x * 0.4, 1.36, 0.62), (x * 0.4, 0.3, 0.66), (x * 0.36, -0.4, 0.78), P(x * 0.21, -0.28, 0.72), P(x * 0.2, -0.46, 0.74)], 6)), [0.033, 0.033, 0.031, 0.028, 0.025, 0.02], C, mat="wood", n=4)
        wheel(w, (x * 0.66, 0.85, 0.5), 0.5, "axle", x, n=9, rim="wood", spoke="wood", seg=16, hub=0.062)
        tube(g, [(x * 0.76, 0.85, 0.5), (x * 0.805, 0.85, 0.5)], [0.02, 0.018], "axle", mat="iron", n=5)
    tube(g, [(-0.72, 0.85, 0.5), (0.72, 0.85, 0.5)], [0.034, 0.034], C, mat="wood", n=6)
    for i in range(3):
        gbox(g, (0, 1.36, 0.735 + i * 0.105), (0.49, 0.014, 0.044), I3, C, "wood")
    # its load: skulls and a shrouded shape
    ld = w.part("load", k=0.03, share=0.24, res=0.012)
    ld.chain([(0.24, 0.72, 0.72), (0.23, 1.0, 0.77), (0.2, 1.26, 0.74)], [0.085, 0.13, 0.075], C, mat="shroud")
    ld.ell((0.24, 0.62, 0.74), (0.08, 0.09, 0.085), bone=C, mat="shroud", k=0.03)
    for i, (x, y, z, a) in enumerate(((-0.27, 1.2, 0.755, 0.4), (-0.1, 1.24, 0.75, -0.3), (-0.21, 1.12, 0.865, 0.1), (-0.34, 1.02, 0.75, 0.9))):
        f_ = Frame((x, y, z), (math.sin(a) * 0.7, 0.6 if i % 2 else -0.8, 0.1), 0.95)
        f_.ell(ld, (0, 0, 0.02), (0.07, 0.085, 0.07), bone=C, mat="bone", k=0.01)
        f_.ell(ld, (0.045, 0, -0.035), (0.045, 0.045, 0.045), bone=C, mat="bone", k=0.012)
        for q in (1, -1):
            f_.ell(ld, (0.082, q * 0.028, 0.006), (0.018, 0.022, 0.018), op="sub", bone=None, k=0.006)
        f_.ell(ld, (0.09, 0, -0.03), (0.009, 0.02, 0.014), op="sub", bone=None, k=0.004)
    ld.displace = lambda Q: 0.008 * (fbm(Q, 18, 3, 5) - 0.5) * (Q[:, 0] > 0.06)
    # the driver, standing: a black cloak on a rack of bones
    rd = w.part("driver", k=0.035, tau=0.02, share=0.5, res=0.009)
    st = Seat(w, ANK_J, ANK_T)
    A.trunk(rd, r, "cloak", gaunt=0.8, muscle=0.0, width=0.98)
    for s, x in SIDES:
        A.arm(rd, st, s, r, (0.05, 0.036, 0.026), "cloak", muscle=0.0, knob=0.6, foremat="cloak")
        A.hand(rd, st, s, 1.12, "bonyskin", curl=(62, 76, 44), spread=5, finger=1.2, fat=0.72)
    A.neck(rd, (0, 0.02, 1.45 * r), (0, -0.02, 1.62 * r), 0.034, "bonyskin", k=r, cords=1.3)
    reseat(rd, ANK_OFF, DRIVE)
    O = lambda x, y, z: v3((x * r, y * r, z * r)) + v3(ANK_OFF)  # noqa: E731
    hf = Frame(O(0, -0.025, 1.7), (0, -1, -0.1), 1.08 * r)
    hd = w.part("face", k=0.02, share=0.4, res=0.0048, tau=0.013)
    A.human_head(hd, w, hf, "bonyskin", gum="gum", lip="bonyskin", gaunt=1.5, brow=1.2, nose=0, chin=1.05, jaw_open=10, wide=0.95, socket=1.9, cheek=1.45, ears=None, tooth=("#9c9070", "#e2dabc"), teeth="human", eye=0.0075, long=1.1, H="ahead", Jb="ahead")
    roots = []
    for p, o, a in crown(hf, None, 17, 5, lo=62, hi=298, z=(-0.01, 0.06)):
        L = rng.uniform(0.3, 0.55)
        f_ = 1 if math.cos(a) > 0 else 0
        roots.append(([p - o * 0.006, p + o * 0.022 - v3((0, 0, 0.03)), p + o * 0.045 + v3((rng.normal(0, 0.012), -0.02 * f_ + 0.03 * (1 - f_), -L * 0.55)), p + o * 0.06 + v3((rng.normal(0, 0.02), -0.03 * f_ + 0.05 * (1 - f_), -L))], 0.02))
    A.strands(w, roots, lambda p: {"ahead": 1.0} if p[2] > O(0, 0, 1.52)[2] else {"ahead": 0.4, "driver": 0.6}, "white", n=3, res=4)
    # the hat
    rows = []
    for i, q in enumerate((0.09, 0.15, 0.22, 0.285)):
        rows.append([hf(-0.015 + math.cos(t) * q * 1.05, math.sin(t) * q, 0.072 - 0.09 * q - 0.05 * (q / 0.285) ** 2 * math.cos(2 * t + 0.4) + 0.012 * math.sin(3 * t) * i / 3) for t in (TAU * j / 20 for j in range(20))])
    S.sheet(g, rows, "ahead", "felt", closed=True, th=0.012, normal=lambda i, j: (0, 0, 1))
    prof = [hf(-0.015, 0, z) for z in (0.055, 0.09, 0.14, 0.185, 0.2)]
    tube(g, prof, [0.108 * r, 0.107 * r, 0.1 * r, 0.082 * r, 0.03 * r], "ahead", mat="felt", n=12)
    tube(g, [hf(-0.015 + math.cos(t) * 0.108, math.sin(t) * 0.108, 0.085) for t in np.linspace(0, TAU, 13)], [0.014] * 13, "ahead", mat="band", n=4, flat=0.5, cap1=False)
    # the cloak to his feet, and over the shoulders
    r0 = rng.uniform(0, 0.1, 22)
    A.skirt(g, [tuple(v) for v in ((O(0, 0, 1.12)[2], 0.13, 0.1, 0.1), (O(0, 0, 0.9)[2], 0.18, 0.15, 0.16), (O(0, 0, 0.55)[2], 0.235, 0.2, 0.22), (O(0, 0, 0.2)[2], 0.28, 0.23, 0.27), (O(0, 0, 0.02)[2], 0.3, 0.24, 0.3))], 22, "driver", "cloak", yc=ANK_OFF[1], rag=lambda j: float(r0[j]), wave=lambda i, j: 1 + (0.02 + 0.02 * i) * (-1) ** j, th=0.011)
    rows = []
    r1 = rng.uniform(0, 0.12, 19)
    for i, (z, a_) in enumerate(((1.52, 0.07), (1.46, 0.16), (1.38, 0.225), (1.2, 0.25), (1.0, 0.27))):
        rows.append([O(math.sin(t) * a_ * (1 + 0.04 * (-1) ** j * (i > 1)), -math.cos(t) * a_ * (0.45 if math.cos(t) > 0 else 0.72) + 0.012, z + float(r1[j]) * (i == 4)) for j, t in enumerate(np.linspace(math.radians(30), math.radians(330), 19))])
    S.sheet(g, rows, "driver", "cloak", th=0.01, normal=lambda i, j: (math.sin(math.radians(30 + 300 * j / 18)), -math.cos(math.radians(30 + 300 * j / 18)), 0.3))
    # the scythe: its blade turned outward, against all custom
    q = O(-0.352, -0.335, 1.185)
    bot, top = q + v3((-0.02, 0.04, -0.62)), q + v3((-0.03, 0.02, 0.98))
    tube(g, list(curve([bot, lerp(bot, q, 0.55) + v3((-0.02, 0.03, 0)), q, lerp(q, top, 0.5) + v3((0, -0.03, 0)), top], 7)), [0.018] * 7, "arm_R", mat="wood", n=5, cap0=True)
    from sculpt_small import blade
    rw = []
    for i in range(10):
        t = i / 9
        a = math.radians(-6 + 62 * t)
        cc = top + v3((0.02 - 0.86 * math.sin(a) * 0.98, -0.1 * t, 0.0 - 0.62 * (1 - math.cos(a)) + 0.03))
        o = v3((-math.sin(a) * 0.7, 0, -math.cos(a)))
        hw = 0.052 * (1 - t) ** 0.6 + 0.002
        rw.append([cc - o * hw * 0.3, cc + v3((0, 0.0055 * (1 - t) + 0.001, 0)), cc + o * hw * 1.25, cc - v3((0, 0.0055 * (1 - t) + 0.001, 0))])
    blade(w, rw, "arm_R", "steel")
    tube(g, [top - v3((0, 0, 0.03)), top + v3((-0.01, 0, 0.055))], [0.026, 0.024], "arm_R", mat="iron", n=6, cap0=True)
    # reins in his left hand
    for x in (1, -1):
        a = fr(0.29, x * 0.052, -0.03)
        tube(g, [a, fr(0.17, x * 0.062, -0.03), fr(0.06, x * 0.078, 0.0)], [0.008] * 3, "head", mat="leather", n=4)
        ps = curve([a, P(x * 0.1, -0.5, 1.05), P(x * 0.09, -0.2, 1.06), P(x * 0.09, 0.45, 1.06), O(0.24 + 0.01 * x, -0.4, 1.07)], 8)
        ws = [{"head": 1.0}, {"head": 0.4, "neck": 0.6}, {"neck": 0.7, "chest": 0.3}, {"chest": 1.0}, {"spine": 1.0}, {"hips": 1.0}, {"hips": 0.4, "arm_L": 0.6}, {"arm_L": 1.0}]
        tube(g, list(ps), [0.009] * 8, ws, mat="leather", n=3)
    ring = [P(math.sin(t) * 0.15, -0.39 + 0.1 * math.cos(t), 0.82 + 0.2 * math.cos(t)) for t in np.linspace(0, TAU, 13)]
    tube(g, ring, [0.032] * 13, "chest", mat="leather", n=5, cap1=False)
    wd = S.wood("#5c4c39", "#271e15", "#8e7a5e", seed=1, ring=70)
    w.flow = {"coat": (0, 1, -0.5), "mane": (0, 0.2, -1), "cloak": (0, 0, -1), "white": (0, 0, -1), "felt": (0, 1, 0)}
    w.mats = {"coat": short_coat("#bdb6a6", "#6b6456", "#e6e1d2", seed=1, patch=0.8, vein="#7a6e64"), "muzzle": S.skin("#7d7069", "#453b38", "#a89a90", seed=2), "ear": S.skin("#8a746a", "#51403a", "#b09a8e", seed=3), "gum": S.plain("#1a1210"), "hoof": S.bone("#4a4338", "#201c16", "#7a7060", seed=4),
              "mane": S.hair("#a8a294", "#5a554a", "#dcd8cc", seed=5), "wood": wd, "iron": S.metal("#55565a", "#222327", "#8f9196", rust="#7a4422", rust_amt=0.8, seed=6), "steel": S.metal("#a4a9ae", "#50555a", "#e2e6ea", rust="#6e4a34", rust_amt=0.3, seed=7),
              "cloak": S.cloth("#19161b", "#070608", "#3d3843", seed=8, weave=420, fold=0.95, stain="#2c2418", stain_amt=0.25), "bonyskin": S.skin("#bcb296", "#62593f", "#e2dabd", vein="#6e6248", vein_amt=0.6, wrinkle=1.2, seed=9, scale=0.8), "white": S.hair("#d2cfc6", "#7e7b74", "#f6f4ee", seed=10),
              "felt": S.cloth("#201c1f", "#0b090a", "#423c41", seed=11, weave=300, fold=0.5), "band": S.cloth("#4a3a2a", "#1e1710", "#6e5a44", seed=12), "bone": S.bone("#cfc5a8", "#75694c", "#ebe3cb", seed=13), "shroud": S.cloth("#9a917c", "#4c4638", "#c4bca6", seed=14, weave=420, fold=1.0, stain="#4a3c26", stain_amt=0.6), "leather": S.leather("#33271d", "#150f0a", "#5e4a38", seed=15, scale=0.7)}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        e = np.isin(part.astype(str), ("face",))
        for _, x in SIDES:
            q = np.linalg.norm((Q - hf(0.08, x * 0.03, 0.007)), axis=1)
            rgb = blend(rgb, hexc("#14100c"), e * sstep(0.036, 0.016, q) * 0.92)
        mud = sstep(0.8, 0.2, Q[:, 2] + (fbm(Q, 9, 3, 9) - 0.5) * 0.5) * np.isin(mat.astype(str), ("wood", "coat"))
        return blend(rgb, hexc("#3a3022"), mud * 0.45), h
    w.paint = paint
    w.dens += [(hf(0.02, 0, 0), 0.17, 2.0)]


def _ank(name, t, L, pose, R):
    """The cart creaks and rocks; his head goes slowly all the way round (the legend: he sees everything)."""
    n = {"Idle": 1, "Walk": 2, "Run": 2}.get(name, 1)
    q = {"Idle": 0.2, "Walk": 1.2, "Run": 2.2}.get(name, 1.4)
    u = 1.0 if name in ("Idle", "Walk", "Run") else math.sin(math.pi * min(1, t / L))
    ph = TAU * n * t / L
    fwd = {"Drive_On": -0.2, "Wheel_Away": 0.2}.get(name, 0) * u
    m = {"cart": (q * 0.5 * math.sin(ph) * u, q * math.sin(ph + 1) * u, 0)}
    if name == "Idle":
        m["ahead"] = (0, 0, 50 * math.sin(TAU * t / L))
    for b, (x, y, z) in m.items():
        d = Euler([math.radians(a) for a in (x, y, z)], "XYZ").to_quaternion()
        r = R.rest[b]
        pose[b] = (r.inverted() @ d @ r, r.inverted() @ Vector((0, fwd, 0)) if b == "cart" else None)


def _spin(name, t, L, pose, R):
    _ank(name, t, L, pose, R)
    if name == "The_Head_Turns":
        u = min(1.0, max(0.0, t / L))
        d = Euler((0, 0, -TAU * (u * u * (3 - 2 * u))), "XYZ").to_quaternion()
        r = R.rest["ahead"]
        pose["ahead"] = (r.inverted() @ d @ r, None)


_SCY_B = dict(driver=(-4, 0, -30), arm_R=(58, 0, -58), ahead=(0, 0, 24))
_SCY_F = dict(driver=(8, 0, 34), arm_R=(82, 0, 44), ahead=(0, 0, -20))
ANK_SHOTS = X.pack({
    "Hit": (0.417, None, [(0.0, None), (0.1, _p(neck=(-16, 0, 8), driver=(-14, 0, 8), ahead=(-14, 0, 10), hips_loc=(0, 0.04, -0.01))), (0.417, None)]),
    "Attack_Close": X.g(0.95, 0.44, (0.24, _p(**_SCY_B)), ("H", _p(**_SCY_F)), (0.62, _p(**{**_SCY_F, "driver": (12, 0, 54)}))),
    "Drive_On": charge(1.25, 0.55, 0.4, extra=dict(arm_L=(-40, 0, 0), driver=(-6, 0, 0)), extra_h=dict(arm_L=(20, 0, 0), driver=(16, 0, 0))),
    "The_Head_Turns": X.g(1.8, 1.2, (0.35, _p(neck=(6, 0, 0), driver=(-4, 0, 0), arm_R=(-6, 0, 0))), ("H", _p(neck=(10, 0, 0), driver=(12, 0, 0), arm_R=(-14, 0, 0))), (1.45, _p(neck=(6, 0, 0), driver=(10, 0, 0)))),
    # The Scythe: wound right round behind him, then the whole circle of it, outward.
    "The_Scythe": X.g(1.35, 0.72, (0.34, _p(neck=(-6, 0, 0), **{**_SCY_B, "driver": (-6, 0, -52)})), (0.5, _p(neck=(-6, 0, 0), **{**_SCY_B, "driver": (-6, 0, -58)})), ("H", _p(neck=(8, 0, 0), **{**_SCY_F, "driver": (16, 0, 30)})), (0.92, _p(**{**_SCY_F, "driver": (14, 0, 78)}))),
}, **HORSE_L)


def _rides(name, k, y0, clips, fn, shots, extra=(), post=None, base=CALM, glow=(1.0, 0.3, 0.05), h=0.0095, stride=None, drop=("Attack_Ranged",), sw=None, **kw):
    return lambda: S.build(name, "quadruped", k, clips, fn, lambda rig: MA.hound(rig, *shots, base_extra=base, post=post, stride=stride, drop=drop), prep=horse_rig(k, y0, extra), glow=glow, h=h, shadow_widths=sw, **kw)


HORSE_SW = {"hips": 0.17, "spine": 0.17, "chest": 0.17, "neck": 0.09, "head": 0.07, "upperarm": 0.06, "forearm": 0.035, "hand": 0.04, "thigh": 0.09, "shin": 0.055, "foot": 0.035, "tail": 0.04}
MONSTERS = {
    "kelpie": _rides("kelpie", KEL_K, 0, ["Gentle Nuzzle", "Rearing Hooves", "Mist off the Water", "To the Water", "Held Under"], kelpie, KEL_SHOTS, base=KEL_EXTRA, glow=(0.35, 1.0, 0.7), sw=HORSE_SW),
    "dullahan": _rides("dullahan", DUL_K, 0, ["Gallop", "Ride Down", "Wheel Away"], dullahan, DUL_SHOTS, DUL_EXTRA, _sway, glow=(1.0, 0.5, 0.08), sw=dict(HORSE_SW, rider=0.17, rider_chest=0.19, armu=0.06, armf=0.05, arm=0.06)),
    "death-coach": _rides("death-coach", COA_K, COA_Y, ["Ride Down", "Rein In", "Wheel Away"], death_coach, COA_SHOTS, COA_EXTRA, roll(("axle_f", "axle_r"), more=_coach), glow=(0.5, 1.0, 0.35), drop=("Attack_Ranged", "Death"), sw=dict(HORSE_SW, coach=0.5)),
    "ankou": _rides("ankou", ANK_K, ANK_Y, ["Drive On", "The Head Turns", "The Scythe"], ankou, ANK_SHOTS, ANK_EXTRA, roll(("axle",), more=_spin), glow=(0.7, 0.9, 1.0), drop=("Attack_Ranged", "Death"), sw=dict(HORSE_SW, cart=0.45, driver=0.2, ahead=0.12, arm=0.05)),
    "death-coach-driver": lambda: S.build("death-coach-driver", "biped", 1.95, ["Gallop", "Spine Whip", "Back to the Box"], driver,
                                          lambda rig: MA.humanoid(rig, DRV_BASE, *DRV_SHOTS, hold={**DRV_HOLD, **{b: DRV_BASE[b] for b in ("upperarm_L", "forearm_L", "hand_L")}}, walk=dict(thigh=28), run=dict(thigh=42, lean=14), drop=("Attack_Ranged",)),
                                          tail=False, extra_bones=whip_bones, glow=(1.0, 0.75, 0.2), h=0.0068),
}
