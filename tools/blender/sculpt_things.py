"""Midnight Shift: the shapes that aren't people or dogs, sculpted (see sculpt_kit.py, sculpt_monsters.py): the
Ushi-Oni, the Poltergeist and the Adze."""

import math

import numpy as np
from mathutils import Vector

import make_monster_anims as MA
import make_monsters as M1
import sculpt_kit as S
import sculpt_parts as A
from sculpt_kit import F, blend, curve, fbm, hexc, lerp, noise, ramp, spike, sstep, tube, unit, v3, worley  # noqa: F401
from sculpt_parts import SIDES, Frame


# ============================================================================================
# The Ushi-Oni: an ox's head on a crab the size of a car
# ============================================================================================

def ushi_oni(w):
    k = 2.2 / 1.6
    P = lambda x, y, z: (x * k, y * k, z * k)  # noqa: E731
    b = w.part("shell", k=0.07, tau=0.05, share=1.0)
    ch = dict(mat="chitin")
    b.ell(P(0, 0.3, 0.93), [a * k for a in (0.58, 0.44, 0.25)], bone="hips", k=0.12, **ch)
    b.ell(P(0, 0.62, 0.86), [a * k for a in (0.36, 0.24, 0.19)], axis=(0, 1, -0.3), bone="hips", k=0.09, **ch)
    b.ell(P(0, -0.12, 0.97), [a * k for a in (0.55, 0.4, 0.26)], bone="chest", k=0.12, **ch)
    b.ell(P(0, 0.0, 0.8), [a * k for a in (0.42, 0.6, 0.12)], bone=("chest"), mat="belly", k=0.08)
    for i, (y, wd, z) in enumerate(((0.66, 0.3, 0.98), (0.47, 0.47, 1.09), (0.26, 0.57, 1.165), (0.04, 0.6, 1.2), (-0.17, 0.55, 1.205), (-0.36, 0.42, 1.18))):     # overlapping plates
        pts = [P(math.sin(a) * wd, y + 0.05 * math.cos(a) ** 2, 0.92 + (z - 0.92) * math.cos(a) ** 0.8) for a in np.linspace(-1.35, 1.35, 9)]
        b.chain(pts, [0.03 * k, 0.045 * k, 0.05 * k, 0.055 * k, 0.06 * k, 0.055 * k, 0.05 * k, 0.045 * k, 0.03 * k], "hips" if y > 0.14 else "chest", k=0.035, flat=((0, 0.4, 1), 1.35), **ch)
    rng = np.random.default_rng(2)
    for s, x in SIDES:
        for i, y in enumerate((-0.32, -0.12, 0.1, 0.3, 0.48)):                                # a rim of horned lobes
            q = P(x * (0.5 + 0.12 * math.sin(math.pi * (i + 0.6) / 5)), y, 0.97)
            b.ell(q, (0.09 * k, 0.1 * k, 0.05 * k), bone="chest" if y < 0.14 else "hips", k=0.05, **ch)
            spike(w.g, q, v3(q) + v3((x * 0.2 * k, 0.09 * k, 0.05 * k)), 0.055 * k, w.pin("shell")(q), None, mat="horny", sides=6, steps=3, bend=(0, -0.02, 0.03))
    for i in range(7):                                                                         # the back's great thorns
        y = 0.62 - 0.155 * i
        for x in ((0,) if i % 2 else (-0.2, 0.2)):
            q, n = w.surface("shell", P(x, y, 1.4), n=(x * 0.6, 0, 1), reach=0.3)
            L = (0.2 if x == 0 else 0.15) * k * (0.75 + 0.35 * math.sin(math.pi * (i + 1) / 8))
            b.ell(q, (0.06 * k, 0.07 * k, 0.04 * k), axis=(0, 1, 0), bone="hips" if y > 0.14 else "chest", k=0.05, **ch)
            spike(w.g, q - n * 0.02, q + unit(n + v3((0, 0.55, 0))) * L, 0.048 * k, w.pin("shell")(q), None, mat="horny", sides=6, steps=3, bend=v3((0, -0.03, 0.03)))
    for i, p in enumerate(A.scatter(b, 46, 4, lambda p, n: n[2] > 0.35 and p[1] > -0.5, spacing=0.07)):  # barnacles
        r = rng.uniform(0.016, 0.034)
        n = b.grad(p[None])[0]
        b.cap(p, p + n * r * 0.9, r * 1.25, r * 0.72, bone="hips" if p[1] > 0.19 else "chest", mat="barnacle", k=0.012)
        b.ell(p + n * r * 1.6, (r * 0.5,) * 3, op="sub", bone=None, k=0.004)
    # six jointed legs, each a pair of swollen plates over a dark joint
    lg = w.part("legs", k=0.03, tau=0.03, share=1.25, res=0.0125)
    for n in (1, 2, 3):
        for s, x in SIDES:
            th, sh, ft = f"leg{n}_thigh_{s}", f"leg{n}_shin_{s}", f"leg{n}_foot_{s}"
            H, Kn, An, T = w.H(th), w.H(sh), w.H(ft), w.T(ft)
            u, v = unit(Kn - H), unit(An - Kn)
            up = unit(np.cross(u, (0, 1, 0)) * -x)
            up = up if up[2] > 0 else -up
            lg.cap(H - u * 0.14 * k, H + u * 0.05, 0.1 * k, 0.085 * k, bone=("chest" if n < 3 else "hips", th), mat="joint", k=0.04)
            lg.cap(lerp(H, Kn, 0.08), lerp(H, Kn, 0.88), 0.075 * k, 0.092 * k, bone=th, k=0.03, flat=((0, 1, 0), 1.15), **ch)
            lg.ell(lerp(H, Kn, 0.55) + up * 0.02 * k, (0.075 * k, 0.24 * k, 0.09 * k), axis=u, up=up, bone=th, k=0.03, **ch)
            lg.ell(Kn, [0.072 * k] * 3, bone=(th, sh), mat="joint", k=0.02)
            o = unit(np.cross(v, (0, 1, 0)) * -x)
            o = o if o[0] * x > 0 else -o
            lg.cap(lerp(Kn, An, 0.07), lerp(Kn, An, 0.93), 0.082 * k, 0.05 * k, bone=sh, k=0.03, **ch)
            lg.ell(lerp(Kn, An, 0.3) + o * 0.018 * k, (0.068 * k, 0.26 * k, 0.078 * k), axis=v, up=o, bone=sh, k=0.03, **ch)
            lg.cap(lerp(Kn, An, 0.06) + o * 0.07 * k, lerp(Kn, An, 0.85) + o * 0.04 * k, 0.02 * k, 0.012 * k, bone=sh, k=0.02, **ch)                # a keel
            lg.ell(An, [0.045 * k] * 3, bone=(sh, ft), mat="joint", k=0.015)
            lg.chain([lerp(An, T, 0.05), lerp(An, T, 0.45) + v3((x * 0.03, 0, 0)), T + v3((0, 0, 0.012))], [0.047 * k, 0.034 * k, 0.008], ft, mat="tip", k=0.02)
            for i, (t, L) in enumerate(((0.22, 0.1), (0.5, 0.085), (0.76, 0.065))):
                q = lerp(Kn, An, t) + o * (0.075 - 0.04 * t) * k
                spike(w.g, q, q + unit(o + v3((0, 0, 0.7))) * L * k, 0.022 * k, sh, None, mat="horny", sides=4, steps=2, bend=(0, 0, 0.012))
            for t in (0.4, 0.8):
                q = lerp(H, Kn, t) + up * 0.085 * k
                spike(w.g, q, q + unit(up + u * 0.7) * 0.09 * k, 0.024 * k, th, None, mat="horny", sides=4, steps=2, bend=(0, 0, 0.012))
    # the pincers
    pn = w.part("pincers", k=0.03, tau=0.03, share=0.62, res=0.01)
    for s, x in SIDES:
        u_, l_ = f"pincer_upper_{s}", f"pincer_lower_{s}"
        a, c, t = w.H(u_), w.T(u_), w.T(l_)
        ax, d = unit(c - a), unit(t - c)
        side = unit(np.cross(d, (0, 0, 1)))
        pn.cap(a - ax * 0.14 * k, a + ax * 0.02, 0.085 * k, 0.09 * k, bone=("chest", u_), mat="joint", k=0.04)
        pn.cap(lerp(a, c, 0.05), lerp(a, c, 0.6), 0.09 * k, 0.12 * k, bone=u_, **ch)
        pn.ell(lerp(a, c, 0.85) + v3((0, 0, 0.02 * k)), (0.13 * k, 0.21 * k, 0.15 * k), axis=ax * 0.5 + d * 0.5, bone=u_, k=0.05, **ch)
        L = float(np.linalg.norm(t - c))
        up = np.cross(side, d)
        up = up if up[2] > 0 else -up
        pn.chain([c + up * 0.06 * k, c + d * L * 0.4 + up * 0.12 * k, c + d * L * 0.8 + up * 0.09 * k, c + d * L * 1.02 + up * 0.03 * k], [0.09 * k, 0.065 * k, 0.038 * k, 0.012 * k], u_, k=0.03, flat=(side, 1.3), **ch)
        pn.chain([c - up * 0.045 * k, c + d * L * 0.4 - up * 0.085 * k, c + d * L * 0.78 - up * 0.055 * k, t + up * 0.0], [0.075 * k, 0.055 * k, 0.034 * k, 0.012 * k], l_, k=0.02, flat=(side, 1.3), **ch)
        for i in range(5):                                                                     # the blades' teeth
            f = 0.2 + 0.15 * i
            q = c + d * L * f + up * (0.058 + 0.0 * i) * k * (1 - 0.55 * abs(f - 0.4))
            spike(w.g, q + up * 0.02 * k, q - up * 0.04 * k, 0.018 * k, u_, ("#4a1a14", "#c8b496"), sides=4)
            q = c + d * L * f - up * (0.04 * k) * (1 - 0.5 * abs(f - 0.4))
            spike(w.g, q - up * 0.02 * k, q + up * 0.032 * k, 0.016 * k, l_, ("#4a1a14", "#c8b496"), sides=4)
        for i in range(3):
            q = lerp(a, c, 0.35 + 0.3 * i) + v3((x * 0.02, 0, 0.125 * k))
            spike(w.g, q, q + v3((x * 0.03, 0.03, 0.09 * k)), 0.026 * k, u_, None, mat="horny", sides=5, steps=2)
    # the ox: a bull's neck, black and shaggy, thrust out of the shell
    ox = w.part("ox", k=0.06, tau=0.035, share=0.95, res=0.0115)
    hd = w.H("head")
    n0 = v3(P(0, -0.3, 1.0))
    ox.chain([n0, lerp(n0, hd, 0.55) + v3((0, 0, 0.09 * k)), hd + v3((0, 0.02 * k, 0.05 * k))], [0.3 * k, 0.27 * k, 0.21 * k], ("chest", "chest", "head"), mat="fur", k=0.08)
    ox.ell(P(0, -0.38, 0.86), [a * k for a in (0.17, 0.16, 0.16)], bone="chest", mat="fur", k=0.08)                                                  # dewlap
    fr = Frame(hd + v3((0, 0.05 * k, 0.07 * k)), (0, -1, -0.36), k)
    H, J_ = "head", "jaw"
    fr.ell(ox, (0.03, 0, 0.02), (0.195, 0.2, 0.17), bone=H, mat="fur", k=0.05)
    fr.ell(ox, (0.1, 0, 0.1), (0.15, 0.12, 0.09), bone=H, mat="fur", k=0.05)                                                                       # poll
    fr.cap(ox, (0.12, 0, 0.0), (0.38, 0, -0.005), 0.145, 0.108, bone=H, mat="hide", k=0.05)
    fr.ell(ox, (0.43, 0, -0.005), (0.128, 0.075, 0.084), bone=H, mat="nose", k=0.035)
    for s, x in SIDES:
        fr.cap(ox, (0.18, x * 0.075, 0.115), (0.07, x * 0.185, 0.115), 0.042, 0.04, bone=H, mat="fur", k=0.03)                                      # brow
        fr.cap(ox, (0.17, x * 0.15, 0.0), (0.04, x * 0.18, 0.0), 0.04, 0.045, bone=H, mat="fur", k=0.035)                                           # cheek
        fr.cap(ox, (0.2, x * 0.06, 0.07), (0.38, x * 0.05, 0.06), 0.03, 0.026, bone=H, mat="hide", k=0.03)
        fr.ell(ox, (0.175, x * 0.137, 0.062), (0.04, 0.05, 0.034), tilt=(1, x * 0.9, 0), op="sub", bone=None, k=0.02)
        fr.ell(ox, (0.465, x * 0.072, 0.024), (0.045, 0.04, 0.036), bone=H, mat="nose", k=0.02)
        fr.ell(ox, (0.495, x * 0.082, 0.022), (0.026, 0.034, 0.021), tilt=(1, x * 0.8, 0.2), op="sub", bone=None, k=0.008)
        fr.cap(ox, (0.2, x * 0.105, -0.075), (0.44, x * 0.085, -0.062), 0.034, 0.03, bone=H, mat="lip", k=0.02)
        for i in range(4):
            fr.cap(ox, (0.3 + 0.035 * i, x * 0.03, 0.095 - 0.008 * i), (0.28 + 0.04 * i, x * 0.105, 0.045 - 0.006 * i), 0.011, 0.009, bone=H, mat="hide", k=0.012)
    a = math.radians(16)

    def J(d, x, z):
        dd, zz = d - 0.08, z + 0.05
        return (0.08 + dd * math.cos(a) + zz * math.sin(a), x, -0.05 - dd * math.sin(a) + zz * math.cos(a))
    fr.ell(ox, J(0.33, 0, -0.085), (0.095, 0.2, 0.045), tilt=(math.cos(a / 2), 0, -math.sin(a / 2)), op="sub", bone=None, k=0.015)
    for s, x in SIDES:
        fr.chain(ox, [J(0.05, x * 0.14, -0.08), J(0.2, x * 0.11, -0.165), J(0.36, x * 0.078, -0.15), J(0.44, x * 0.03, -0.14)], [0.06, 0.05, 0.038, 0.036], (H, J_, J_, J_), mat="hide", k=0.03)
    fr.cap(ox, J(0.16, 0, -0.175), J(0.4, 0, -0.155), 0.075, 0.05, bone=J_, mat="gum", k=0.025, flat=((0, 0, 1), 2.2))
    fr.chain(ox, [J(0.18, 0, -0.13), J(0.34, 0, -0.115), J(0.45, 0.02, -0.13), J(0.52, 0.035, -0.2)], [0.045, 0.045, 0.04, 0.02], J_, mat="tongue", k=0.012, flat=((0, 0, 1), 2.0))
    ox.focus(fr(0.3, 0, -0.02), 0.32 * k, 0.9)
    ox.focus(fr(0.05, 0, 0.04), 0.25 * k, 0.5)
    ju = unit(fr(*J(0.3, 0, 0)) - fr(*J(0.3, 0, -0.1)))
    T = ("#8e7e58", "#ddd2b0")
    for s, x in SIDES:
        S.dome(w.g, fr(0.158, x * 0.142, 0.06), fr.dir(0.7, x * 0.8, 0.12), fr.dir(-0.2, -x * 0.35, 1), 0.024 * k, 0.034 * k, 0.018 * k, H, rim=9)
        for d, xx, l, r in ((0.45, 0.05, 0.04, 0.014), (0.415, 0.078, 0.11, 0.0185), (0.37, 0.088, 0.045, 0.015), (0.325, 0.095, 0.05, 0.016), (0.28, 0.1, 0.042, 0.016), (0.235, 0.104, 0.036, 0.015)):
            q = fr(d, x * xx, -0.075)
            spike(w.g, q, q - fr.u * l * k, r * k, H, T, sides=5, steps=2 if l > 0.06 else 1, bend=fr.f * 0.02)
        for d, xx, l, r in ((0.43, 0.035, 0.045, 0.014), (0.4, 0.066, 0.13, 0.02), (0.35, 0.078, 0.045, 0.015), (0.3, 0.09, 0.045, 0.015), (0.25, 0.098, 0.04, 0.015)):
            q = fr(*J(d, x * xx, -0.125))
            spike(w.g, q, q + ju * l * k + fr.x * x * 0.012 * k, r * k, J_, T, sides=5, steps=2 if l > 0.06 else 1, bend=fr.x * x * 0.02)
        # great scarred horns, out and forward
        q0 = fr(0.05, x * 0.13, 0.13)
        pts = [q0, q0 + fr.x * x * 0.17 * k + fr.u * 0.05 * k - fr.f * 0.03 * k, q0 + fr.x * x * 0.33 * k + fr.u * 0.15 * k + fr.f * 0.03 * k, q0 + fr.x * x * 0.38 * k + fr.u * 0.32 * k + fr.f * 0.16 * k, q0 + fr.x * x * 0.31 * k + fr.u * 0.44 * k + fr.f * 0.31 * k]
        c = curve(pts, 11)
        tube(w.g, list(c), [0.078 * k * (1 - (i / 10) ** 1.25) * (1.06 if i % 2 else 0.96) + 0.002 for i in range(10)] + [0], H, mat="horn", n=9, tip=True, dens=1.0)
        ring = [q0 + (np.cos(t) * fr.u + np.sin(t) * fr.f) * 0.082 * k + fr.x * x * 0.012 * k for t in np.linspace(0, 2 * math.pi, 9)[:-1]]
        A.tufts(w, "ox", ring[::2], 0.12, 0.045, "fur", sweep=(x, 0.3, 0.1), rng=rng, lift=0.4, sides=3)
        # ears under them
        e0 = fr(0.0, x * 0.185, 0.045)
        rows = [[e0 + fr.x * x * q * 0.2 * k - fr.u * q * q * 0.07 * k + (fr.f * m + fr.u * 0.25 * abs(m)) * 0.05 * k * math.sin(math.pi * (0.18 + 0.8 * q)) for m in (-1, 0, 1)] for q in (0, 0.35, 0.7, 1.0)]
        S.sheet(w.g, rows, H, "hide", th=0.012, normal=lambda i, j: fr.f + fr.u * 0.3)
        for i in range(3):                                                                     # foam and slaver
            q = fr(*J(0.24 + 0.07 * i, x * (0.115 - 0.014 * i), -0.135))
            tube(w.g, [q, q + v3((x * 0.012, 0, -0.05)), q + v3((x * 0.012, 0, -0.12 - 0.04 * (i % 2)))], [0.016, 0.011, 0], J_, n=4, tip=True, colour=("#c9c5b6", "#efece2"))
    # a mane: long black locks over the neck and between the horns
    kw = dict(rng=rng, steps=2, sides=3, dens=0.6)
    nk = [n0, lerp(n0, hd, 0.55) + v3((0, 0, 0.09 * k)), hd + v3((0, 0.02 * k, 0.05 * k))]
    for j, t in enumerate((0.25, 0.55, 0.85)):
        c = lerp(nk[0], nk[2], t) + v3((0, 0, 0.05 * k))
        for i in range(15):
            q = math.radians(-165 + 330 * i / 14)
            A.tufts(w, "ox", [c + v3((math.sin(q) * 0.27 * k, 0, math.cos(q) * 0.27 * k))], 0.3, 0.075, "fur", sweep=(math.sin(q) * 0.3, 0.55, -0.9), lift=0.22, **kw)
    A.tufts(w, "ox", [fr(0.1 + 0.03 * i, xx, 0.18) for i in range(3) for xx in (-0.07, -0.02, 0.03, 0.08)], 0.2, 0.05, "fur", sweep=(0, -1, -0.45), lift=0.3, **kw)
    A.tufts(w, "ox", [fr(*J(d, xx, -0.21)) for d in (0.2, 0.28, 0.36) for xx in (-0.04, 0.04)], 0.2, 0.045, "fur", sweep=(0, 0.1, -1), lift=0.4, **kw)

    ox.displace = lambda Q: 0.012 * (fbm(Q, 13, 3, 6) - 0.5)
    b.displace = lambda Q: 0.014 * (fbm(Q, 7, 3, 7) - 0.5)
    lg.displace = lambda Q: 0.009 * (fbm(Q, 9, 3, 8) - 0.5)
    w.flow = {"fur": (0, 0.6, -0.9)}
    c1 = _chitin("#5a100e", "#150506", "#94301f", 1)
    w.mats = {"chitin": c1, "belly": _chitin("#5c4434", "#261812", "#94765a", 2), "joint": _chitin("#2a1210", "#0e0606", "#5a2c22", 3), "tip": _chitin("#241012", "#0b0506", "#54302a", 4), "horny": S.bone("#4a2a20", "#170a08", "#a88462", seed=5, crack=0.6),
              "barnacle": S.bone("#b9b09a", "#665d4a", "#e3dcc8", seed=6, crack=0.3), "fur": S.fur("#242226", "#0a090b", "#4e4a52", seed=7, freq=42, clump=13), "hide": S.fur("#2b272a", "#0d0b0d", "#575057", seed=8, freq=60, clump=22, depth=0.004),
              "nose": S.leather("#33262a", "#120c0e", "#6a5257", seed=9, scale=1.4), "lip": S.leather("#3c2628", "#170c0d", "#6c4a4b", seed=10), "gum": S.skin("#6e2224", "#350c0e", "#a04c48", seed=11, wrinkle=0.9, scale=1.6), "tongue": S.skin("#8a3c42", "#4a1a20", "#b8686a", seed=12, scale=1.6),
              "horn": S.bone("#bfb08e", "#4e4028", "#e6dcc0", seed=13, crack=1.0)}

    def paint(c, part, mat, rgb, h):
        # the horns blacken to the tip
        m = (mat == "horn")
        if m.any():
            t = np.abs(c.P[:, 0]) / k
            rgb = blend(rgb, hexc("#1e1712"), m * sstep(0.36, 0.52, t + 0.0 * t) * 0.0 + m * sstep(1.72, 2.05, c.P[:, 2] + 0.05 * noise(c.P, 20, 3)) * 0.8)
        # weed and slime in the shell's low places
        low = np.isin(mat.astype(str), ("chitin",)) * sstep(0.02, -0.12, c.cur) * sstep(0.45, 0.6, fbm(c.P, 5, 3, 61))
        rgb = blend(rgb, hexc("#2f3a22"), low * 0.7)
        return rgb, h
    w.paint = paint
    w.dens = [(fr(0.25, 0, 0), 0.45 * k, 1.5)]
    w.ao_far = 0.4


def _chitin(base, dark, light, seed):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        m = fbm(c.P, 5, 3, seed)
        g = fbm(c.P, 34, 2, seed + 1)
        d1, d2, cid = worley(c.P, 24, seed + 2)
        pit = sstep(0.3, 0.12, d1) * (cid > 0.35)
        band = np.sin((c.A * 7 + 1.5 * fbm(c.P, 4, 2, seed + 5)) * 6.283)
        rgb = ramp(0.46 + (m - 0.5) * 1.5 + (g - 0.5) * 0.6 - pit * 0.22 + 0.1 * band, dark, base, light)
        return rgb, 0.005 * m + 0.0025 * g - 0.003 * pit
    return f


# ============================================================================================
# The Poltergeist: a room's furniture, whirling round the shape of a man
# ============================================================================================

def gbox(g, c, half, R, w, mat, taper=1.0, mats=None):
    """A box: half extents along R's columns; taper narrows its top. mats: another material per face index."""
    c = v3(c)
    V = [c + R @ (np.array([sx * half[0] * (taper if sz > 0 else 1), sy * half[1] * (taper if sz > 0 else 1), sz * half[2]], F)) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    for fi, q in enumerate(((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5))):
        ax = R[:, 0] if half[0] >= max(half[1], half[2]) else R[:, 1] if half[1] >= half[2] else R[:, 2]
        ids = g.verts([V[i] for i in q], w, axis=tuple(ax))
        g.quad(*ids, mat=(mats or {}).get(fi, mat))


def lathe(g, base, axis, prof, n, w, mat, ref=(0, 0, 1), cap=True, mats=None):
    """A turned shape: prof = (height, radius) along axis."""
    ax = unit(axis)
    rows = [g.verts(S.ring_pts(v3(base) + ax * z, ax, max(r, 0.001), max(r, 0.001), n, ref), w, axis=tuple(ax)) for z, r in prof]
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(n):
            q = (j + 1) % n
            g.quad(a[j], b[j], b[q], a[q], mat=(mats or {}).get(i, mat))
    if cap:
        for j in range(1, n - 1):
            g.tri(rows[0][0], rows[0][j], rows[0][j + 1], mat=mat)
            g.tri(rows[-1][0], rows[-1][j + 1], rows[-1][j], mat=mat)


def rot(yaw=0.0, pitch=0.0, roll=0.0):
    a, b, c = yaw, pitch, roll
    Z = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    X = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    Y = np.array([[math.cos(c), 0, math.sin(c)], [0, 1, 0], [-math.sin(c), 0, math.cos(c)]])
    return (Z @ X @ Y).astype(F)


LEG = ((0.0, 0.014), (0.025, 0.019), (0.05, 0.012), (0.12, 0.018), (0.2, 0.022), (0.26, 0.013), (0.29, 0.021), (0.33, 0.021), (0.38, 0.017))


def poltergeist(w):
    g, H = w.g, w.H
    # the chair: turned legs (one snapped), a caned seat, a spindled back
    c, R = H("chair"), rot(0.4, 0.16, -0.12)
    at = lambda x, y, z: c + R @ v3((x, y, z))  # noqa: E731
    gbox(g, at(0, 0, 0), (0.2, 0.19, 0.018), R, "chair", "wood")
    gbox(g, at(0, 0, 0.022), (0.165, 0.155, 0.007), R, "chair", "cane")
    for x, y, ln in ((0.17, 0.16, 1), (-0.17, 0.16, 1), (0.17, -0.16, 0.5), (-0.17, -0.16, 1)):
        lathe(g, at(x, y, -0.018), -(R @ v3((-x * 0.25, -y * 0.25, 1))), [(z * 1.05, r) for z, r in LEG[::-1]][::-1] if ln == 1 else [(z, r) for z, r in LEG[:5]] + [(0.215, 0.006)], 7, "chair", "wood")
    for x in (0.17, -0.17):
        lathe(g, at(x, 0.17, 0.015), R @ v3((0, 0.16, 1)), [(0, 0.017), (0.05, 0.02), (0.08, 0.013), (0.2, 0.018), (0.32, 0.014), (0.42, 0.018), (0.47, 0.021), (0.5, 0.006)], 7, "chair", "wood")
    for z, hz in ((0.42, 0.035), (0.14, 0.014)):
        gbox(g, at(0, 0.17 + 0.16 * z, z), (0.165, 0.012, hz), R, "chair", "wood")
    for x in (-0.1, -0.05, 0.0, 0.05, 0.1):
        if x != 0.05:
            lathe(g, at(x, 0.197, 0.15), R @ v3((0, 0.16, 1)), [(0, 0.007), (0.1, 0.011), (0.24, 0.007)], 5, "chair", "wood", cap=False)
    for x in (0.165, -0.165):
        tube(g, [at(x, 0.15, -0.22), at(x, -0.15, -0.22)], [0.01, 0.01], "chair", mat="wood", n=5)
    # an oil lamp, still lit
    c, R = H("lamp") - v3((0, 0, 0.2)), rot(0.3, -0.25, 0.22)
    up = R @ v3((0, 0, 1))
    lathe(g, c, up, [(0, 0.08), (0.012, 0.084), (0.025, 0.06), (0.05, 0.025), (0.09, 0.02), (0.11, 0.045), (0.15, 0.075), (0.19, 0.078), (0.225, 0.05), (0.24, 0.032), (0.27, 0.036), (0.285, 0.036)], 11, "lamp", "brass")
    lathe(g, c + up * 0.285, up, [(0, 0.03), (0.04, 0.05), (0.085, 0.052), (0.15, 0.032), (0.23, 0.027)], 9, "lamp", "glass", cap=False)
    first = len(g.T)
    lathe(g, c + up * 0.288, up, [(0, 0.012), (0.03, 0.021), (0.06, 0.016), (0.1, 0.002)], 6, "lamp", None)
    for i in range(first, len(g.T)):
        g.G[i] = True
    for s in (1, -1):
        h0 = c + up * 0.17 + R @ v3((s * 0.07, 0, 0))
        tube(g, list(curve([h0, h0 + R @ v3((s * 0.045, 0, 0.03)), h0 + R @ v3((s * 0.04, 0, 0.07)), h0 + R @ v3((-s * 0.012, 0, 0.065))], 6)), [0.007] * 6, "lamp", mat="brass", n=4)
    # plates: one whole, one chipped, one broken across
    for i, n in enumerate(("plate_1", "plate_2", "plate_3")):
        c, R = H(n), rot(i * 1.3, 0.7 + 0.5 * i, 0.4 - 0.5 * i)
        m = 16
        prof = ((0.0, 0.0), (0.0, 0.07), (0.012, 0.085), (0.018, 0.13), (0.012, 0.132), (0.004, 0.09), (-0.008, 0.07), (-0.008, 0.0))
        rows = []
        for z, r in prof:
            ring = []
            for j in range(m):
                t = 2 * math.pi * j / m
                q = r
                if i == 1 and j in (3, 4):
                    q = min(r, 0.1 - 0.012 * (j - 3))
                x, y = math.cos(t) * q, math.sin(t) * q
                if i == 2:
                    y = max(y, -0.03 + 0.03 * math.sin(x * 60))
                ring.append(c + R @ v3((x, y, z)))
            rows.append(g.verts(ring, n, axis=tuple(R[:, 0])))
        for a, b in zip(rows, rows[1:]):
            for j in range(m):
                q = (j + 1) % m
                g.quad(a[j], a[q], b[q], b[j], mat="china")
        if i == 2:
            for q in range(5):
                a = c + R @ v3((0.05 * (q - 2), -0.075 - 0.02 * (q % 2), 0.02 * (q % 3)))
                d = [R @ v3((math.cos(t) * 0.03, math.sin(t) * 0.022, 0.004 * math.sin(t * 3))) for t in (0.2 + q, 2.2 + q, 4.4 + q)]
                f = g.verts([a + e for e in d], n)
                bk = g.verts([a + e - R[:, 2] * 0.006 for e in d], n)
                g.tri(f[0], f[1], f[2], mat="china")
                g.tri(bk[0], bk[2], bk[1], mat="china")
                for j in range(3):
                    g.quad(f[j], bk[j], bk[(j + 1) % 3], f[(j + 1) % 3], mat="china")
    # books: one shut, one flying open
    c, R = H("book_1"), rot(0.3, 0.35, 0.2)
    P = lambda x, y, z: c + R @ v3((x, y, z))  # noqa: E731
    gbox(g, P(0.004, 0, 0), (0.086, 0.122, 0.022), R, "book_1", "pages")
    for z in (0.026, -0.026):
        gbox(g, P(0, 0, z), (0.095, 0.13, 0.004), R, "book_1", "book")
    tube(g, [P(-0.093, -0.13, 0), P(-0.093, 0.13, 0)], [0.03, 0.03], "book_1", mat="book", n=8, flat=0.42, ref=tuple(R[:, 0]), cap0=True)
    for y in (-0.08, 0.0, 0.08):
        tube(g, [P(-0.096, y - 0.006, 0), P(-0.096, y + 0.006, 0)], [0.033, 0.033], "book_1", mat="book", n=8, flat=0.45, ref=tuple(R[:, 0]), cap0=True)
    c, R = H("book_2"), rot(-0.6, 0.55, -0.3)
    for s in (1, -1):
        R2 = R @ rot(0, 0, -s * 0.35)
        gbox(g, c + R2 @ v3((s * 0.09, 0, -0.004)), (0.092, 0.13, 0.004), R2, "book_2", "book2")
        gbox(g, c + R2 @ v3((s * 0.085, 0, 0.012)), (0.082, 0.122, 0.012), R2, "book_2", "pages", mats={1: "page"})
    for i, (a0, lift) in enumerate(((0.35, 0.02), (0.9, 0.03), (1.5, 0.035), (2.2, 0.03))):                 # leaves caught in the wind
        rows = []
        for q in np.linspace(0, 1, 4):
            r = 0.165 * q
            t = a0 + 0.7 * q * math.sin(i + 1)
            rows.append([c + R @ v3((math.cos(t) * r, y, 0.02 + math.sin(t) * r)) for y in (-0.118, 0, 0.118)])
        S.sheet(g, rows, "book_2", "page", th=0.0022, edge=False)
    # pictures in gilt frames: a portrait with its eyes scratched out, a landscape split across
    for n, yaw, pit, rol, hw, hh, m in (("frame", 0.35, 0.12, 0.16, 0.17, 0.215, "portrait"), ("frame_2", -0.4, -0.1, -0.22, 0.2, 0.145, "scene")):
        c, R = H(n), rot(yaw, pit, rol)
        prof = ((0.0, -0.014), (0.004, 0.016), (0.02, 0.024), (0.034, 0.012), (0.044, 0.016), (0.05, -0.014))
        cs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        rows = []
        for o, d in prof:
            rows.append(g.verts([c + R @ v3((sx * (hw + o - 0.012), -d, sz * (hh + o - 0.012))) for sx, sz in cs], n, axis=tuple(R[:, 0])))
        for a, b in zip(rows, rows[1:]):
            for j in range(4):
                q = (j + 1) % 4
                g.quad(a[j], b[j], b[q], a[q], mat="gilt")
        for j, (sx, sz) in enumerate(cs):                                                                 # carved corners
            q = c + R @ v3((sx * (hw + 0.012), -0.024, sz * (hh + 0.012)))
            S.dome(g, q, -R[:, 1], R[:, 2], 0.03, 0.03, 0.014, n, glow=False, rim=7, mat="gilt")
        w.pics[m] = (c, R, hw, hh)
        ids = g.verts([c + R @ v3((sx * hw, 0.002, sz * hh)) for sx, sz in cs], n, axis=tuple(R[:, 2]))
        g.quad(*ids, mat=m, dens=1.5)
        ids = g.verts([c + R @ v3((sx * (hw + 0.03), 0.0145, sz * (hh + 0.03))) for sx, sz in cs[::-1]], n, axis=tuple(R[:, 2]))
        g.quad(*ids, mat="wood", dens=0.5)
    # bent silver
    def ware(n, R, path, rad, flat):
        c = H(n)
        tube(g, [c + R @ v3(p) for p in path], rad, n, mat="silver", n=6, flat=flat, ref=tuple(R[:, 1]), cap0=True)
    R = rot(0.5, 0.3, 0.4)
    ware("fork", R, [(0, 0, -0.02), (0.002, 0, 0.05), (0.01, 0, 0.11), (0.03, 0, 0.16), (0.05, 0, 0.19)], [0.011, 0.0065, 0.0055, 0.01, 0.017], 0.4)
    for q in (-1, -0.33, 0.33, 1):
        a = H("fork") + R @ v3((0.052 + q * 0.003, 0, 0.187)) + R @ v3((0.012 * q, 0, -0.004 * q))
        spike(g, a, a + R @ v3((0.045 + 0.012 * q, 0.012 * q, 0.055)), 0.0035, "fork", None, mat="silver", sides=4, steps=2, bend=(0.006, 0, 0.01))
    R = rot(-0.8, -0.3, -0.5)
    ware("knife", R, [(0, 0, -0.03), (0, 0, 0.02), (0, 0, 0.09), (0, 0, 0.1)], [0.011, 0.012, 0.0095, 0.012], 0.6)
    ware("knife", R, [(0, 0, 0.1), (0.002, 0, 0.15), (0.005, 0, 0.21), (0.014, 0, 0.25), (0.02, 0, 0.262)], [0.013, 0.016, 0.017, 0.011, 0.001], 0.18)
    R = rot(1.2, 0.5, 0.2)
    ware("spoon", R, [(0, 0, -0.02), (0.002, 0, 0.06), (0.012, 0, 0.12), (0.02, 0, 0.14), (0.034, 0, 0.165), (0.05, 0, 0.19), (0.058, 0, 0.2)], [0.011, 0.006, 0.0055, 0.014, 0.024, 0.017, 0.002], 0.35)

    def page(c, R, n, sz=1.0, curl=0.5, seed=0):
        rr = np.random.default_rng(seed)
        rows = []
        for i, v in enumerate(np.linspace(-1, 1, 4)):
            t = curl * v
            rows.append([c + R @ v3((u * 0.068 * sz * (1 - 0.18 * rr.random() * (i in (0, 3))), math.sin(t * 1.6) * 0.045 * sz + 0.012 * u * u * sz, v * 0.095 * sz + 0.02 * rr.random() * (i in (0, 3)))) for u in (-1, 0, 1)])
        S.sheet(g, rows, n, "page", th=0.0025, edge=False)
    for i, n in enumerate(("page_1", "page_2", "page_3")):
        page(H(n), rot(i * 2.0, 0.5 * i, 0.4), n, 1.15, 0.8, i)

    def shard(c, d, L, r, n, m="stone", sides=6, seed=0):
        rr = np.random.default_rng(seed)
        d = unit(d)
        prof = [(-0.42, 0.0), (-0.28, 0.55), (0.0, 1.0), (0.3, 0.72), (0.58, 0.0)]
        rows = []
        for t, q in prof:
            ring = [c + d * t * L + (p - c) for p in S.ring_pts(c, d, r * max(q, 0.02), r * max(q, 0.02) * 0.7, sides)]
            rows.append(g.verts([p + rr.normal(0, r * 0.14, 3) * (q > 0) for p in ring], n, axis=tuple(d)))
        for a, b in zip(rows, rows[1:]):
            for j in range(sides):
                q = (j + 1) % sides
                g.quad(a[j], b[j], b[q], a[q], mat=m)
    for i in range(1, 7):
        n = f"shard_{i}"
        shard(H(n), (math.sin(i * 2.1), math.cos(i * 1.7), 0.7), 0.36, 0.075, n, seed=i)
    # the smoke that binds it: torn ribbons winding round the hollow
    for n, z0, z1, r0, turns, wd, ph in (("ribbon_1", 0.22, 1.15, 0.45, 1.35, 0.075, 0.0), ("ribbon_2", 0.95, 2.08, 0.38, 1.15, 0.07, 1.0), ("ribbon_1", 0.05, 0.75, 0.3, 1.5, 0.045, 2.6), ("ribbon_2", 1.3, 1.95, 0.26, 1.3, 0.04, 4.0), ("ribbon_1", 0.6, 1.5, 0.33, 1.1, 0.04, 4.4)):
        rows, rr = [], np.random.default_rng(int(ph * 10) + 1)
        N = 17
        for m in range(N):
            t = m / (N - 1)
            a = turns * 2 * math.pi * t + ph
            r = r0 * (1 + 0.25 * math.sin(t * 5 + ph))
            p = v3((math.cos(a) * r, math.sin(a) * r, z0 + (z1 - z0) * t))
            o = v3((math.cos(a), math.sin(a), 0))
            q = wd * math.sin(math.pi * (0.03 + 0.94 * t))
            uu = unit(v3((0, 0, 1)) + o * 0.5 * math.sin(4 * t + ph))
            rows.append([p - uu * q * rr.uniform(0.7, 1.35), p + o * q * 0.35, p + uu * q * rr.uniform(0.7, 1.35)])
        S.sheet(g, rows, n, "smoke", th=0.01, dens=0.7, edge=False)
    # the hollow itself, drawn in debris: a head, shoulders, arms flung wide, a trunk
    rng = np.random.default_rng(21)
    out = [v3((math.cos(a) * 0.165, 0, 1.76 + math.sin(a) * 0.2)) for a in np.linspace(0, 2 * math.pi, 18)[:-1]]
    for x in np.linspace(-0.98, 0.98, 22):
        for z in (1.56, 1.36):
            out.append(v3((x, 0, z - 0.13 * abs(x))))
    for z in np.linspace(0.42, 1.3, 11):
        for x in (-0.28, 0.28):
            out.append(v3((x * (1 + 0.3 * (1.3 - z)), 0, z)))
    names = [n for n in M1.POLT_PARTS]
    rest = {n: H(n) for n in names}
    for m, p in enumerate(out):
        p = p + v3((rng.uniform(-0.04, 0.04), rng.uniform(-0.22, 0.22), rng.uniform(-0.04, 0.04)))
        n = min(names, key=lambda q: float(np.linalg.norm(rest[q] - p)))
        d = unit(rng.uniform(-1, 1, 3))
        kind = m % 5
        if kind in (0, 3):
            shard(p, d, rng.uniform(0.13, 0.22), rng.uniform(0.026, 0.04), n, "stone" if m % 2 else "plaster", sides=5, seed=m)
        elif kind in (1, 4):                                                                               # splinters
            spike(g, p, p + d * 0.13, 0.012, n, None, mat="wood", sides=4, steps=2, bend=(0.004, 0.006, 0), flat=0.55)
            spike(g, p, p - d * 0.07, 0.012, n, None, mat="wood", sides=4, flat=0.55)
        else:
            page(p, rot(*rng.uniform(-3, 3, 3)), n, 0.62, rng.uniform(0.3, 1.2), m)
    w.mats = {"wood": S.wood("#6e4a2d", "#2f1c10", "#a07548", seed=1, ring=50), "cane": _cane, "brass": S.metal("#8f7236", "#3c2c12", "#cfb26c", rust="#3e5a48", rust_amt=0.35, seed=2), "glass": lambda c: _lit_glass(c), "china": _china, "book": S.leather("#6a1f1c", "#2c0b0a", "#96433a", seed=3, scale=0.5),
              "book2": S.leather("#22402f", "#0d1c14", "#40664c", seed=4, scale=0.5), "pages": _pages, "page": _page, "gilt": S.metal("#9a7a38", "#40300f", "#d8bc74", rust="#2e2412", rust_amt=0.4, seed=5), "portrait": lambda c: _portrait(c, w.pics["portrait"]),
              "scene": lambda c: _scene(c, w.pics["scene"]), "silver": S.metal("#9b9c9c", "#3a3b40", "#e4e4de", rust="#2e2c2c", rust_amt=0.3, seed=6), "stone": S.skin("#4a4a52", "#1c1c22", "#7c7c86", seed=7, wrinkle=0.8, mottle=1.2), "plaster": S.skin("#8a8478", "#48443c", "#b9b3a4", seed=8, wrinkle=0.6), "smoke": _smoke}


def _smoke(c):
    q = c.P * np.array([1, 1, 1.0], F) + 0.06 * fbm(c.P, 7, 2, 81)[:, None]
    a = fbm(q, 13, 4, 80)
    return ramp(0.5 + (a - 0.5) * 2.6, hexc("#14131b"), hexc("#37354a"), hexc("#78789a")), 0.012 * a


def _lit_glass(c):
    a = noise(c.P, 30, 85)
    return ramp(0.35 + 0.6 * a, hexc("#6a7690"), hexc("#a9b8dc"), hexc("#dfe8ff")), 0.001 * a, np.full(len(a), 0.6, F)


def _cane(c):
    a, b = np.sin(c.A * 260), np.sin(c.Q.sum(1) * 260)
    return ramp(0.5 + 0.25 * a * b + (noise(c.P, 20, 86) - 0.5) * 0.5, hexc("#4a3518"), hexc("#9a7a44"), hexc("#c9ab70")), 0.002 * a * b


def _china(c):
    ctr = c.P
    n = fbm(ctr, 40, 2, 87)
    d1, d2, _ = worley(ctr, 14, 88)
    cr = (1 - sstep(0.0, 0.035, d2 - d1)) * sstep(0.5, 0.65, noise(ctr, 8, 89))
    v = np.abs(np.sin(ctr[:, 0] * 95) * np.sin(ctr[:, 1] * 95 + 1) * np.sin(ctr[:, 2] * 95 + 2))
    rgb = ramp(0.6 + (n - 0.5), hexc("#a9a698"), hexc("#dedbd0"), hexc("#f4f2ea"))
    rgb = blend(rgb, hexc("#2e4a86"), sstep(0.34, 0.5, v) * 0.85)
    return blend(rgb, hexc("#3a342c"), cr * 0.8), -0.002 * cr


def _pages(c):
    s = noise(c.P, 260, 90)
    return ramp(0.5 + (s - 0.5) * 1.4 + (noise(c.P, 12, 91) - 0.5) * 0.7, hexc("#7e735a"), hexc("#c9bea2"), hexc("#e6ddc6")), 0.001 * s


def _page(c):
    m = fbm(c.P, 14, 3, 92)
    rgb = ramp(0.55 + (m - 0.5) * 1.4, hexc("#93866a"), hexc("#d3c9b0"), hexc("#ece5d2"))
    ln = (np.sin(c.A * 560) > 0.25) * (noise(c.P, 90, 93) > 0.38)
    return blend(rgb, hexc("#3a3128"), ln * 0.6), 0.001 * m


def _pic_uv(c, pic):
    o, R, hw, hh = pic
    q = (c.P - o) @ R
    return q[:, 0] / hw, q[:, 2] / hh


def _portrait(c, pic):
    """A sitter in black, the face smeared, the eyes gouged out of the canvas."""
    u, v = _pic_uv(c, pic)
    n = fbm(c.P, 40, 3, 94)
    rgb = ramp(0.4 + (n - 0.5) + 0.25 * (v + 1) / 2, hexc("#17120c"), hexc("#3a2c1c"), hexc("#5c4830"))
    r = np.hypot(u / 1.0, (v + 1.25) / 0.95)
    rgb = blend(rgb, hexc("#0f0d10"), sstep(0.98, 0.9, r))
    rgb = blend(rgb, hexc("#cfc4ae"), sstep(0.2, 0.14, np.abs(u)) * (v < -0.28) * (v > -0.5 - np.abs(u)))
    f = np.hypot(u / 0.34, (v - 0.12) / 0.42)
    rgb = blend(rgb, hexc("#2a1c12"), sstep(1.28, 1.15, np.hypot(u / 0.36, (v - 0.22) / 0.42)))
    face = ramp(0.55 + (n - 0.5) * 1.2 - 0.35 * np.clip(u, -1, 1), hexc("#6e4e38"), hexc("#b08e6c"), hexc("#d8bc98"))
    m = sstep(1.0, 0.9, f)[:, None]
    rgb = rgb * (1 - m) + face * m
    rgb = blend(rgb, hexc("#5a2c24"), sstep(0.05, 0.025, np.abs(v + 0.1)) * (np.abs(u) < 0.12))
    for x in (-0.13, 0.13):
        g = sstep(0.12, 0.07, np.hypot((u - x) * 1.0, (v - 0.2) * 0.9) + 0.05 * (noise(c.P, 130, 95) - 0.5))
        s = sstep(0.022, 0.008, np.abs((u - x) - 0.5 * (v - 0.2))) * (np.abs(v - 0.2) < 0.4)
        s2 = sstep(0.022, 0.008, np.abs((u - x) + 0.8 * (v - 0.2))) * (np.abs(v - 0.2) < 0.3)
        rgb = blend(rgb, hexc("#0a0706"), np.maximum(g, np.maximum(s, s2) * 0.8))
    return rgb, 0.002 * n


def _scene(c, pic):
    """A house on a moor under a sick moon."""
    u, v = _pic_uv(c, pic)
    n = fbm(c.P, 26, 3, 96)
    rgb = ramp(0.5 + v * 0.35 + (n - 0.5) * 0.9, hexc("#4a5048"), hexc("#2c3c48"), hexc("#141d2c"))
    rgb = blend(rgb, hexc("#d8d3a4"), sstep(0.15, 0.12, np.hypot((u - 0.45) * 1.38, v - 0.52)))
    hill = v < -0.25 + 0.12 * np.sin(u * 3 + 1) + 0.03 * n
    rgb = blend(rgb, hexc("#1a1f14"), hill.astype(F))
    house = (np.abs(u + 0.3) < 0.2) & (v > -0.3) & (v < 0.12) | (np.abs(u + 0.3) < 0.27 * (0.42 - v) / 0.3) & (v >= 0.12) & (v < 0.42) | (np.abs(u + 0.18) < 0.03) & (v > 0.2) & (v < 0.5)
    rgb = blend(rgb, hexc("#0a090b"), house.astype(F))
    win = house & (np.abs(np.abs(u + 0.3) - 0.09) < 0.035) & (np.abs(v + 0.02) < 0.06)
    rgb = blend(rgb, hexc("#e0a848"), win.astype(F))
    cut = sstep(0.03, 0.012, np.abs(v - 0.9 * u + 0.1 + 0.05 * np.sin(u * 9)))
    return blend(rgb, hexc("#060505"), cut), 0.002 * n - 0.004 * cut


# ============================================================================================
# The Adze: a swollen, breathing pod, and what comes out of it
# ============================================================================================

def adze(w):
    b = w.part("pod", k=0.09, tau=0.05, share=1.0)
    prof = [(z, M1.pod_radius(z)) for z in (0.1, 0.35, 0.65, 0.95, 1.25, 1.55, 1.82, 2.03, 2.18)]
    for z, r in prof:
        b.ell((0, 0, z), (r * 0.97, r * 0.97, min(0.3, z * 0.8) if z < 2 else 0.16), bone="pod_1", mat="skin", k=0.12)
    b.chain([(0, 0, 2.15), (0.02, 0.01, 2.27), (-0.015, 0.02, 2.33)], [0.12, 0.05, 0.025], "pod_3", mat="skin", k=0.05)
    b.wfn = lambda p: M1._pod_w(Vector((float(p[0]), float(p[1]), float(p[2]))))
    rng = np.random.default_rng(3)
    holes = []
    for name, z, ang, parent in M1.FLIES:
        a = math.radians(ang)
        r = M1.pod_radius(z)
        o = unit((math.sin(a), -math.cos(a), 0.15))
        holes.append((name, v3((math.sin(a) * r, -math.cos(a) * r, z)), o, parent))
    # ribs of gristle from the crown to the ground, writhing veins between them, sores
    for i in range(9):
        t0 = 2 * math.pi * i / 9 + 0.2
        pts = []
        for z in np.linspace(2.2, 0.075, 13):
            t = t0 + 0.16 * math.sin(z * 3.1 + i * 1.7)
            r = M1.pod_radius(z) * 0.985
            pts.append((math.sin(t) * r, -math.cos(t) * r, z))
        b.chain(pts, [0.03, 0.036, 0.042, 0.046, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.048, 0.046, 0.05], "pod_1", mat="gristle", k=0.075)
    for i in range(17):
        t, z = rng.uniform(0, 6.28), rng.uniform(1.0, 2.05)
        pts = []
        for q in range(9):
            r = M1.pod_radius(z) * 1.0
            pts.append((math.sin(t) * r, -math.cos(t) * r, z))
            t += rng.uniform(-0.14, 0.14)
            z -= rng.uniform(0.07, 0.13)
            if z < 0.08:
                break
        if len(pts) > 2:
            b.chain(pts, list(np.linspace(0.021, 0.009, len(pts))), "pod_1", mat="vein", k=0.02)
    for i in range(34):
        t, z = rng.uniform(0, 6.28), rng.uniform(0.2, 2.0)
        r = M1.pod_radius(z)
        p = v3((math.sin(t) * r, -math.cos(t) * r, z))
        if min(float(np.linalg.norm(p - h[1])) for h in holes) < 0.2:
            continue
        q = rng.uniform(0.03, 0.065)
        b.ell(p, (q, q * 0.75, q), axis=(math.sin(t), -math.cos(t), 0), bone="pod_1", mat="sore", k=0.022)
    for name, p, o, parent in holes:                                                         # torn mouths
        side = unit(np.cross(o, (0, 0, 1)))
        up = np.cross(side, o)
        for i in range(9):
            t0, t1 = 2 * math.pi * i / 9, 2 * math.pi * (i + 1) / 9
            e = lambda t, i=i: p + (side * math.cos(t) * 0.115 + up * math.sin(t) * 0.1) + o * (0.018 + 0.012 * math.sin(t * 4 + p[2] * 5))  # noqa: E731
            b.cap(e(t0), e(t1), 0.027, 0.027, bone="pod_1", mat="lip", k=0.03)
        b.ell(p + o * 0.03, (0.088, 0.19, 0.076), axis=o, up=up, op="sub", bone=None, k=0.02)
        b.focus(p, 0.16, 0.55)
        for i in range(7):                                                                    # flaps of skin peeled back
            t = 2 * math.pi * (i + 0.5 * rng.random()) / 7
            q = p + (side * math.cos(t) * 0.118 + up * math.sin(t) * 0.105) + o * 0.02
            d = unit(o * 0.9 + (side * math.cos(t) + up * math.sin(t)) * 0.75)
            spike(w.g, q, q + d * rng.uniform(0.05, 0.1), 0.026, b.wfn(q), None, mat="lip", sides=4, steps=2, bend=o * 0.012, flat=0.35, ref=o)
    b.displace = lambda Q: 0.022 * (fbm(Q * np.array([1, 1, 0.6], F), 7, 3, 4) - 0.5)
    # roots and threads, sunk in the ground
    for i in range(11):
        t = 2 * math.pi * i / 11 + 0.3 + rng.uniform(-0.12, 0.12)
        o = v3((math.sin(t), -math.cos(t), 0))
        L = rng.uniform(0.8, 1.02)
        pts = [o * 0.42 + v3((0, 0, 0.32)), o * 0.56 + v3((0, 0, 0.2)), o * 0.72 + v3((0.04 * math.sin(i * 3), 0.04 * math.cos(i * 3), 0.06)), o * L + v3((0.07 * math.sin(i * 5), 0.07 * math.cos(i * 5), 0.012))]
        if i % 3 != 2:
            b.chain([tuple(p) for p in curve(pts, 7)], [0.07, 0.06, 0.048, 0.037, 0.028, 0.02, 0.012], "pod_1", mat="gristle", k=0.05)
        else:
            tube(w.g, list(curve([o * 0.5 + v3((0, 0, 0.75)), o * 0.74 + v3((0, 0, 0.34)), o * 0.98 + v3((0, 0, 0.0))], 5)), [0.013, 0.009, 0.008, 0.009, 0.016], "pod_1", mat="thread", n=4)
    # matted hair
    A.tufts(w, "pod", [(math.sin(t) * 0.7, -math.cos(t) * 0.7, z) for t, z in zip(rng.uniform(0, 6.28, 34), rng.uniform(0.5, 2.1, 34))], 0.13, 0.012, "hair", sweep=(0, 0, -1), rng=rng, lift=0.3, sides=3, steps=2, dens=0.4)
    # the flies: as long as a forearm, half out of the holes
    for name, p, o, parent in holes:
        _fly(w, name, p, o, rng)
    for i, (name, p, o, parent) in enumerate(holes):                                          # ichor
        side = unit(np.cross(o, (0, 0, 1)))
        for q, L, r in ((0.02, 0.24, 0.017), (-0.045, 0.15, 0.013), (0.06, 0.11, 0.01)):
            pts = []
            for t in np.linspace(0, 1, 5):
                s, n = w.surface("pod", p + side * q * (1 + 0.2 * t) - v3((0, 0, 0.105 + L * t)), out=0.004)
                pts.append(s)
            first = len(w.g.T)
            tube(w.g, pts, [r * 0.8, r, r * 0.75, r * 0.85, r * 1.15], b.wfn, n=4, flat=0.5, ref=tuple(o))
            for m in range(first, len(w.g.T)):
                w.g.G[m] = True
    w.mats = {"skin": _membrane("#a3966c", "#5a4a3c", "#cbbf90", 1), "gristle": _membrane("#8a7a58", "#43352a", "#b7a87c", 2), "vein": S.skin("#6e2846", "#35101f", "#97486a", seed=3, scale=1.5), "sore": _sore, "lip": S.skin("#7e3a4c", "#351420", "#b06a74", seed=5, wrinkle=1.3, scale=1.4),
              "thread": S.wood("#a89c78", "#574c34", "#d2c8a6", seed=6), "hair": S.hair("#3a2e22", "#17110b", "#66543e", seed=7), "fly": _flybody, "wing": _wing}

    def paint(c, part, mat, rgb, h):
        Q = c.P
        for name, p, o, parent in holes:
            q = Q - p
            r = np.linalg.norm(q, axis=1)
            ins = (part == "pod") * sstep(0.1, 0.07, np.linalg.norm(q - (q @ o)[:, None] * o, axis=1)) * ((q @ o) < 0.02) * (r < 0.25)
            rgb = blend(rgb, hexc("#0e0808"), ins * 0.92)
            rgb = blend(rgb, hexc("#5a2440"), (part == "pod") * sstep(0.27, 0.12, r + 0.06 * (noise(Q, 14, 8) - 0.5)) * (1 - ins) * 0.55)
        return rgb, h
    w.paint = paint
    w.dens = [(h[1], 0.17, 1.35) for h in holes]
    w.ao_far = 0.32


def _fly(w, name, p, o, rng):
    g = w.g
    side = unit(np.cross(o, (0, 0, 1)))
    up = np.cross(side, o)
    P = lambda d, x, z: p + o * d + side * x + up * z  # noqa: E731
    # abdomen (in the hole), thorax, head
    tube(g, [P(-0.06, 0, 0.0), P(-0.01, 0, 0.004), P(0.045, 0, 0.008), P(0.075, 0, 0.01), P(0.13, 0, 0.018), P(0.19, 0, 0.016), P(0.24, 0, 0.008)],
         [0.066, 0.078, 0.066, 0.044, 0.072, 0.064, 0.024], name, mat="fly", n=7)
    tube(g, [P(0.238, 0, 0.008), P(0.255, 0, 0.008), P(0.295, 0, 0.004), P(0.335, 0, -0.012)], [0.024, 0.045, 0.049, 0.014], name, mat="fly", n=7, flat=0.95)
    tube(g, [P(0.315, 0, -0.03), P(0.325, 0, -0.07), P(0.335, 0, -0.115)], [0.013, 0.009, 0.013], name, mat="fly", n=4)              # the sucker
    for x in (1, -1):
        S.dome(g, P(0.286, x * 0.03, 0.016), o * 0.45 + side * x + up * 0.25, up, 0.034, 0.03, 0.024, name, rim=8)                                        # compound eyes
        tube(g, [P(0.33, x * 0.008, 0.012), P(0.355, x * 0.016, 0.022), P(0.38, x * 0.03, 0.012)], [0.005, 0.004, 0], name, mat="fly", n=3, tip=True)
        b0 = P(0.14, x * 0.035, 0.07)                                                                                                                  # a wing, held back and out
        out = unit(side * x * 0.85 + up * 0.42 - o * 0.35)
        back = unit(np.cross(out, np.cross(side * x, up) if False else o))
        ch = unit(np.cross(out, back))
        ch = ch if ch @ o > 0 else -ch
        rows = []
        for t, a, b_ in ((0.0, 0.016, 0.016), (0.2, 0.047, 0.036), (0.45, 0.07, 0.05), (0.74, 0.068, 0.045), (0.93, 0.036, 0.024), (1.0, 0.008, 0.008)):
            c = b0 + out * 0.34 * t + back * 0.03 * math.sin(3 * t)
            rows.append([c - ch * a, c - ch * a * 0.2 + back * 0.008, c + ch * b_])
        S.sheet(g, rows, name, "wing", th=0.004, edge=False, dens=1.1)
        for i, (d, fwd) in enumerate(((0.18, 0.75), (0.13, 0.12), (0.08, -0.5))):                                                                        # legs braced on the rim
            a = P(d, x * 0.045, -0.035)
            kn = P(d + fwd * 0.08, x * 0.15, 0.035 + 0.01 * i)
            an = P(d + fwd * 0.12 - 0.05, x * 0.205, -0.075)
            ft = P(d + fwd * 0.14 - 0.06, x * 0.245, -0.11)
            tube(g, [a, kn, an, ft], [0.0125, 0.0095, 0.006, 0], name, mat="fly", n=3, tip=True)
    for i in range(3):                                                                                                                                 # bristles
        q = P(0.1 + 0.045 * i, rng.uniform(-0.03, 0.03), 0.078)
        spike(g, q, q + unit(up - o * 0.8) * 0.045, 0.004, name, ("#0d0d0b", "#2e2e26"), sides=3)


def _membrane(base, dark, light, seed):
    sk = S.skin(base, dark, light, vein="#6a2c50", vein_amt=0.8, wrinkle=1.1, mottle=1.1, seed=seed, scale=1.8)

    def f(c):
        rgb, h = sk(c)
        b = sstep(0.5, 0.72, fbm(c.P, 3.1, 3, seed + 60))
        rgb = blend(rgb, hexc("#5c2f5c"), b * 0.62)
        rgb = blend(rgb, hexc("#331a38"), sstep(0.7, 0.85, fbm(c.P, 3.1, 3, seed + 60)) * 0.6)
        q = c.P * np.array([1, 1, 0.22], F)
        rgb = rgb * (0.86 + 0.28 * fbm(q, 30, 2, seed + 61))[:, None]
        return rgb, h
    return f


def _sore(c):
    n = fbm(c.P, 24, 2, 65)
    return ramp(0.5 + (n - 0.5) * 1.8, hexc("#6a3048"), hexc("#b08a5a"), hexc("#d6c878")), 0.003 * n


def _flybody(c):
    b = np.sin(c.A * 170)
    n = fbm(c.P, 60, 2, 66)
    rgb = ramp(0.35 + 0.22 * b + (n - 0.5) * 1.3, hexc("#0b0c0c"), hexc("#262a2a"), hexc("#4c5c58"))
    return blend(rgb, hexc("#2c4c5c"), sstep(0.55, 0.75, noise(c.P, 24, 67)) * 0.45), 0.003 * b * 0.5 + 0.002 * n


def _wing(c):
    d1, d2, _ = worley(c.P, 30, 68)
    v = 1 - sstep(0.03, 0.1, d2 - d1)
    n = noise(c.P, 12, 69)
    rgb = ramp(0.3 + 0.7 * n, hexc("#6a7268"), hexc("#a3a99a"), hexc("#c9cbb8"))
    return blend(rgb, hexc("#26241c"), v * 0.85), 0.002 * v


def _polt(fig):
    fig.pics = {}
    poltergeist(fig)


MONSTERS = {
    "ushi-oni": lambda: S.build("ushi-oni", "many_legged", 2.2, ["Abduct", "Run Down", "Miasma"], ushi_oni, M1._ushi_anims, glow=(1.0, 0.1, 0.05), h=0.0135),
    "poltergeist": lambda: S.build("poltergeist", "rigid", 2.0, ["Torment", "Heave"], _polt, lambda rig: MA.vortex(rig, M1.POLT_PARTS, M1.POLT_SHOTS, M1.POLT_HITS, M1.POLT_LENGTHS),
                                   extra_bones=M1._polt_bones, glow=(0.6, 0.7, 1.0)),
    "adze": lambda: S.build("adze", "pod", 2.3, ["Hotel Victim", "Bar Victim", "Infirmary Victim"], adze,
                            lambda rig: MA.pod(rig, M1.POD_BONES, [n for n, *_ in M1.FLIES], M1.ADZE_SHOTS, M1.ADZE_HITS, M1.ADZE_LENGTHS), extra_bones=M1._adze_bones, glow=(0.75, 0.95, 0.2), h=0.0115),
}
