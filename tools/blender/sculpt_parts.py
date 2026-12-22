"""Midnight Shift: anatomy for sculpt_kit.py. Each function adds shapes to a Sculpt (or plain geometry to a
Figure), placed on the rig's joints, so a body fits the clips it already has.

Heads work in their own frame (Frame): d forward, x to the figure's left, z up, in units of a human head at
scale 1 (skull centre at the origin, 0.23 m from chin to crown).
"""

import math

import numpy as np

import sculpt_kit as S
from sculpt_kit import F, curve, fbm, hexc, lerp, spike, sstep, tube, unit, v3  # noqa: F401

SIDES = (("L", 1), ("R", -1))


class Frame:
    def __init__(self, O, fwd=(0, -1, 0), scale=1.0, roll=0.0):
        self.O, self.f, self.s = v3(O), unit(fwd), scale
        up = np.array([0, 0, 1], F)
        up = unit(up - (up @ self.f) * self.f)
        side = np.array([1, 0, 0], F)
        side = unit(side - (side @ self.f) * self.f)
        c, n = math.cos(math.radians(roll)), math.sin(math.radians(roll))
        self.x, self.u = side * c + up * n, up * c - side * n

    def __call__(self, d, x, z):
        return self.O + (self.f * d + self.x * x + self.u * z) * self.s

    def dir(self, d, x, z):
        return unit(self.f * d + self.x * x + self.u * z)

    def ell(self, sc, c, r, tilt=(1, 0, 0), up=(0, 0, 1), **kw):
        """An ellipsoid: r = (across, along `tilt`, up), in head units."""
        return sc.ell(self(*c), [a * self.s for a in r], axis=self.dir(*tilt), up=self.dir(*up), **kw)

    def cap(self, sc, a, b, ra, rb=None, flat=None, **kw):
        if flat is not None:
            flat = (self.dir(*flat[0]), flat[1])
        return sc.cap(self(*a), self(*b), ra * self.s, None if rb is None else rb * self.s, flat=flat, **kw)

    def chain(self, sc, pts, rad, bones, **kw):
        return sc.chain([self(*p) for p in pts], [r * self.s for r in rad], bones, **kw)


def over(c, rgb, h, m, mat, lift=0.0):
    """Lay a material over the paint where m > 0 (cloth over fur, mud over skin)."""
    k = m > 0.01
    if k.any():
        r2, h2 = mat(c.sub(k))
        x = np.clip(m[k], 0, 1)
        rgb[k] = rgb[k] * (1 - x[:, None]) + r2 * x[:, None]
        h[k] = h[k] * (1 - x) + (h2 + lift) * x
    return rgb, h


def ragged(P, z, amp=0.03, freq=26, seed=3, width=0.004):
    """1 above a torn edge at height z, 0 below it."""
    e = z + (fbm(P * np.array([1, 1, 0.15], F), freq, 3, seed) - 0.5) * 2 * amp
    return sstep(e - width, e + width, P[:, 2])


def skirt(g, rows, n, w, mat, rag=None, wave=None, yc=0.0, th=0.008, lo=0.0, hi=360.0, x=0.0, dens=0.8, back=True):
    """Cloth hanging round a body: rows = (z, half-width, front, back) downward. lo..hi: the arc in degrees round
    from the front (0), towards +X; rag(j) lifts the hem of column j; wave(i, j) scales the radius."""
    full = hi - lo >= 359.9
    ang = [math.radians(lo + (hi - lo) * j / (n if full else n - 1)) for j in range(n)]
    out = []
    for i, (z, a, f, b) in enumerate(rows):
        r = []
        for j, t in enumerate(ang):
            q = wave(i, j) if wave else 1.0
            c = math.cos(t)
            zz = z + (rag(j) * (i / (len(rows) - 1)) ** 2 if rag else 0.0)
            r.append((x + math.sin(t) * a * q, yc - c * (f if c > 0 else b) * q, zz))
        out.append(r)
    return S.sheet(g, out, w, mat, th=th, closed=full, dens=dens, back=back, normal=lambda i, j: (math.sin(ang[j]), -math.cos(ang[j]), 0))


def hang(z0, z1, amt=0.5, top="hips", x0=0.03):
    """Weights for cloth from the waist (z0) down to z1: more and more of it follows the nearer thigh."""
    def f(p):
        t = amt * float(np.clip((z0 - p[2]) / (z0 - z1), 0, 1))
        q = float(np.clip(0.5 + p[0] / (2 * x0), 0, 1)) if x0 else 0.5
        return {top: 1 - t, "thigh_L": t * q, "thigh_R": t * (1 - q)}
    return f


# ---- trunk --------------------------------------------------------------------------------------

def ribs(sc, centre, r, mat, k, n=7, gap=0.03, th=0.0075, drop=0.05, bone="chest", lo=25, hi=165, blend=0.012):
    """Rib arcs standing out of a rib cage (an ellipsoid at `centre`, radii r = across, deep, high), from beside
    the breastbone round to the back, sloping up behind."""
    c = v3(centre)
    for i in range(n):
        z0 = r[2] * 0.62 - i * gap
        for _, sx in SIDES:
            pts = []
            for a in np.linspace(math.radians(lo + i * 3), math.radians(hi), 7):
                z = z0 + drop * (a / math.pi - 0.35)
                q = max(0.05, 1 - (z / r[2]) ** 2) ** 0.5
                pts.append(c + np.array([sx * math.sin(a) * r[0] * q, -math.cos(a) * r[1] * q, z], F) * 1.0)
            sc.chain(pts, [th * k] * 7, bone, mat=mat, k=blend * k)


def spine_knobs(sc, pts, r, mat, bones, n=14, k=0.012):
    c = curve([v3(p) for p in pts], n)
    m = len(bones) - 1
    for i, p in enumerate(c):
        sc.ell(p, (r * 0.8, r, r * 0.62), axis=(0, 1, 0.25), bone=bones[min(m, int(i / n * (m + 1)))], mat=mat, k=k)


def trunk(sc, k, mat, gaunt=0.0, muscle=0.0, width=1.0, belly=0.0, y=0.0, hipmat=None):
    """A human trunk on the biped plan (pelvis 0.95, shoulders 1.42, in units of k)."""
    g, m, w = gaunt, muscle, width
    P = lambda x, yy, z: (x * k, (yy + y) * k, z * k)  # noqa: E731
    hm = hipmat or mat
    sc.ell(P(0, 0.005, 0.95), [a * k for a in (0.135 * w, 0.09, 0.09)], bone="hips", mat=hm, k=0.05 * k)
    for _, sx in SIDES:                                             # hip bones, buttocks
        sc.ell(P(sx * 0.1 * w, -0.035, 1.0), [a * k for a in (0.03, 0.045, 0.035)], axis=(sx, 1, 0.3), bone="hips", mat=hm, k=(0.045 - 0.025 * g) * k)
        sc.ell(P(sx * 0.06 * w, 0.055, 0.92), [a * k * (1 - 0.25 * g) for a in (0.07, 0.065, 0.075)], bone="hips", mat=hm, k=0.04 * k)
    ab = 0.105 * w * (1 - 0.2 * g + 0.1 * m)
    sc.cap(P(0, 0.0, 1.0), P(0, -0.005, 1.2), ab * k, (0.1 * w) * k, bone=("hips", "spine"), mat=mat, k=0.05 * k, flat=((0, 1, 0), 1.32 + 0.25 * g))
    if belly:
        sc.ell(P(0, -0.05 - 0.04 * belly, 1.07), [a * k for a in (0.13 * w, 0.075 + 0.05 * belly, 0.12)], bone="spine", mat=mat, k=0.06 * k)
    sc.ell(P(0, 0.0, 1.3), [a * k for a in (0.142 * w, 0.1, 0.165)], bone=("chest"), mat=mat, k=0.05 * k)
    sc.ell(P(0, 0.02, 1.22), [a * k for a in (0.12 * w, 0.08, 0.12)], bone=("spine"), mat=mat, k=0.05 * k)
    for s, sx in SIDES:
        sc.cap(P(sx * 0.02, 0.0, 1.415), P(sx * 0.165 * w, 0.0, 1.415), 0.045 * k, 0.05 * k, bone=("chest", f"shoulder_{s}"), mat=mat, k=0.05 * k)
        sc.cap(P(sx * 0.03, 0.025, 1.51), P(sx * 0.15 * w, 0.02, 1.43), (0.035 + 0.018 * m) * k, 0.03 * k, bone=("neck", f"shoulder_{s}"), mat=mat, k=0.045 * k)
        sc.cap(P(sx * 0.014, -0.078, 1.425), P(sx * 0.15 * w, -0.035, 1.445), 0.011 * k, 0.012 * k, bone=("chest", f"shoulder_{s}"), mat=mat, k=(0.03 - 0.016 * g) * k)   # collarbone
        sc.ell(P(sx * 0.07 * w, -0.082, 1.35), [a * k for a in (0.075, 0.026 + 0.022 * m, 0.055 + 0.012 * m)], axis=(sx * 0.3, 1, 0), bone="chest", mat=mat, k=0.035 * k)
        sc.ell(P(sx * 0.075 * w, 0.075, 1.36), [a * k for a in (0.05, 0.022, 0.075)], axis=(-sx * 0.25, 1, 0), bone="chest", mat=mat, k=(0.035 - 0.018 * g) * k)   # shoulder blade
        sc.cap(P(sx * 0.125 * w, 0.03, 1.33), P(sx * 0.075 * w, 0.03, 1.12), (0.035 + 0.02 * m) * k, 0.03 * k, bone=("chest", "spine"), mat=mat, k=0.05 * k)
        if m > 0.3:
            for i in range(3):
                sc.ell(P(sx * 0.036, -0.082 - 0.004 * m, 1.21 - i * 0.055), [a * k for a in (0.033, 0.018, 0.026)], bone="spine", mat=mat, k=0.014 * k)
    if g > 0.3:
        ribs(sc, P(0, 0, 1.3), [a * k for a in (0.142 * w, 0.1, 0.16)], mat, k, n=8, gap=0.032 * k, th=0.0075 * (0.6 + 0.5 * g), drop=0.05 * k)
        spine_knobs(sc, [P(0, 0.083, 1.0), P(0, 0.088, 1.15), P(0, 0.1, 1.32), P(0, 0.07, 1.47)], 0.014 * k, mat, ("hips", "spine", "chest", "chest"), n=13, k=0.01 * k)
        sc.carve_ell(P(0, -0.135, 1.1), [a * k for a in (0.085 * w, 0.06, 0.075)], k=0.05 * k)       # sunken belly


def neck(sc, a, b, r, mat, k=1.0, cords=0.0, bones=("chest", "neck", "head")):
    a, b = v3(a), v3(b)
    m = (a + b) / 2
    sc.chain([a, m, b], [r * 1.2, r * 0.95, r], list(bones), mat=mat, k=0.035 * k)
    if cords:
        for _, sx in SIDES:
            sc.cap(a + np.array([sx * 0.012, -0.045, -0.01], F) * k, b + np.array([sx * 0.04, 0.005, 0.01], F) * k, 0.009 * k * cords, 0.01 * k * cords, bone=(bones[0], bones[2]), mat=mat, k=0.012 * k)
        sc.ell(m + np.array([0, -r * 0.95, 0.0], F), (0.011 * k, 0.012 * k, 0.016 * k), bone="neck", mat=mat, k=0.012 * k)


# ---- arms ----------------------------------------------------------------------------------------

def arm(sc, fig, s, k, r, mat, muscle=0.5, foremat=None, knob=0.0, bulge=1.0):
    """Shoulder to wrist: r = (shoulder, elbow, wrist) radii in metres. muscle 0..1.5; knob: a bony elbow."""
    J, E, W = fig.H(f"upperarm_{s}"), fig.H(f"forearm_{s}"), fig.H(f"hand_{s}")
    u, v = unit(E - J), unit(W - E)
    Lu, Lf = float(np.linalg.norm(E - J)), float(np.linalg.norm(W - E))
    fr = np.array([0, -1, 0], F)
    f1 = unit(fr - (fr @ u) * u)
    out = np.cross(u, f1) * (1 if s == "L" else -1)
    if out[0] * (1 if s == "L" else -1) < 0:
        out = -out
    U, FO, Ha = f"upperarm_{s}", f"forearm_{s}", f"hand_{s}"
    fm = foremat or mat
    b = r[0]
    sc.cap(J, E, b * 0.72, r[1] * 0.95, bone=(U, U), mat=mat, k=0.04 * k)
    sc.ell(J + u * 0.03 * k + out * b * 0.25, (b * (0.95 + 0.25 * muscle), b * 1.5, b * (0.95 + 0.15 * muscle)), axis=u, up=f1, bone=(f"shoulder_{s}", U), mat=mat, k=0.035 * k)
    if muscle > 0.05:
        sc.ell(J + u * Lu * 0.55 + f1 * b * 0.42, (b * 0.62, Lu * 0.3, b * (0.35 + 0.4 * muscle)), axis=u, up=f1, bone=U, mat=mat, k=0.022 * k)
        sc.ell(J + u * Lu * 0.45 - f1 * b * 0.4 + out * b * 0.15, (b * 0.62, Lu * 0.34, b * (0.32 + 0.38 * muscle)), axis=u, up=f1, bone=U, mat=mat, k=0.022 * k)
    sc.cap(E, W, r[1], r[2], bone=(FO, FO), mat=fm, k=0.035 * k)
    mr = lerp(r[1], r[2], 0.3)
    sc.ell(E + v * Lf * 0.26 * bulge + out * mr * 0.4, (mr * (0.55 + 0.4 * muscle), Lf * 0.3, mr * (0.7 + 0.3 * muscle)), axis=v, up=f1, bone=FO, mat=fm, k=0.022 * k)
    sc.ell(E + v * Lf * 0.3 * bulge - out * mr * 0.35 + f1 * mr * 0.2, (mr * (0.5 + 0.35 * muscle), Lf * 0.28, mr * (0.6 + 0.35 * muscle)), axis=v, up=f1, bone=FO, mat=fm, k=0.02 * k)
    if knob:
        sc.ell(E - f1 * r[1] * 0.6, [r[1] * (0.55 + 0.35 * knob)] * 3, bone=(U, FO), mat=mat, k=0.012 * k)
        sc.ell(E + out * r[1] * 0.55, [r[1] * (0.45 + 0.3 * knob)] * 3, bone=(U, FO), mat=mat, k=0.012 * k)
        sc.ell(W + out * r[2] * 0.6 - f1 * r[2] * 0.3, [r[2] * (0.4 + 0.3 * knob)] * 3, bone=(FO, Ha), mat=fm, k=0.01 * k)
    sc.ell(W, (r[2], r[2] * 1.3, r[2] * 1.05), axis=v, up=f1, bone=(FO, Ha), mat=fm, k=0.02 * k)


def hand(sc, fig, s, size, mat, claw=None, curl=(18, 28, 22), spread=9, finger=1.0, fat=1.0, claw_col=("#1a1512", "#0a0908"),
         thumb=True, focus=1.0, splay=0.0, fingers=4, claw_r=0.0085, claw_bend=0.35, claw_mat=None, tipmat=None):
    """Palm, fingers of three joints and a thumb, curled a little towards the palm. size: 1 = a hand 0.19 m long.
    claw: length (m) of the claws, drawn as spikes. Returns the fingertips [(point, direction)]."""
    W, Tp = fig.H(f"hand_{s}"), fig.T(f"hand_{s}")
    sx = 1 if s == "L" else -1
    dh = unit(Tp - W)
    ac = np.array([0, -1, 0], F)
    ac = unit(ac - (ac @ dh) * dh)                    # towards the index finger
    pal = np.cross(dh, ac) * sx                       # out of the palm
    z = size
    bone = f"hand_{s}"
    at = lambda a, b, c: W + (dh * a + ac * b + pal * c) * z  # noqa: E731
    fl = (pal, 1.75)
    for b in (-0.022, -0.007, 0.008, 0.023):          # the palm, one long bone a finger
        sc.cap(at(0.0, b * 0.62, 0), at(0.082 - abs(b - 0.005) * 0.35, b, 0), 0.0165 * z * fat, 0.0145 * z * fat, bone=bone, mat=mat, k=0.014 * z, flat=(pal, 1.15))
    sc.ell(at(0.035, 0.02, 0.009), (0.015 * z * fat, 0.032 * z, 0.013 * z * fat), axis=dh + ac * 0.35, up=pal, bone=bone, mat=mat, k=0.014 * z)
    tips = []
    lens = {4: (0.92, 1.0, 0.95, 0.76), 3: (0.95, 1.0, 0.85)}[fingers]
    xs = {4: (0.025, 0.0085, -0.0085, -0.0245), 3: (0.022, 0.0, -0.022)}[fingers]
    for i, (ln, b) in enumerate(zip(lens, xs)):
        p = at(0.082 - abs(b - 0.005) * 0.35, b, 0)
        ang = math.radians(spread * (b / 0.0245))
        d0 = unit(dh * math.cos(ang) + ac * math.sin(ang))
        th = 0.0
        L = [a * z * ln * finger for a in (0.042, 0.027, 0.022)]
        rr = [a * z * fat for a in (0.0098, 0.0088, 0.0078, 0.006)]
        pts, dr = [p], None
        for j in range(3):
            th += math.radians(curl[j] * (1 + splay * (i - 1.5) * 0.3))
            dr = unit(d0 * math.cos(th) + pal * math.sin(th))
            p = p + dr * L[j]
            pts.append(p)
        sc.chain(pts, rr, bone, mat=mat if tipmat is None else mat, k=0.006 * z)
        for q, rk in ((pts[0], 0.0112), (pts[1], 0.0104), (pts[2], 0.0092)):      # knuckles
            sc.ell(q - pal * 0.002 * z, [rk * z * fat] * 3, bone=bone, mat=mat, k=0.004 * z)
        tips.append((p, dr))
    if thumb:
        a = at(0.022, 0.026, 0.008)
        d1 = unit(dh * 0.62 + ac * 0.68 + pal * 0.35)
        d2 = unit(dh * 0.85 + ac * 0.35 + pal * 0.45)
        b = a + d1 * 0.036 * z * finger
        c = b + d2 * 0.032 * z * finger
        e = c + unit(d2 + pal * 0.15) * 0.024 * z * finger
        sc.chain([a, b, c, e], [x * z * fat for x in (0.0145, 0.0112, 0.0098, 0.007)], bone, mat=mat, k=0.01 * z)
        tips.append((e, unit(d2 + pal * 0.15)))
    if claw:
        for p, d in tips:
            n = unit(pal - (pal @ d) * d)
            q = p - d * 0.006 * z
            spike(fig.g, q - n * 0.001 * z, q + d * claw + n * claw * claw_bend, claw_r * z, bone, claw_col, sides=4, bend=-n * claw * 0.16 + d * claw * 0.05, steps=2, flat=0.8, ref=n)
    if focus:
        sc.focus(at(0.09, 0, 0.01), 0.13 * z * max(1, finger * 0.85), focus)
    return tips


# ---- legs ----------------------------------------------------------------------------------------

def leg(sc, fig, s, k, r, mat, muscle=0.4, shinmat=None, knob=0.0):
    """A human leg: r = (thigh, knee, ankle) radii in metres."""
    H, Kn, A = fig.H(f"thigh_{s}"), fig.H(f"shin_{s}"), fig.H(f"foot_{s}")
    sx = 1 if s == "L" else -1
    u, v = unit(Kn - H), unit(A - Kn)
    Lu, Lf = float(np.linalg.norm(Kn - H)), float(np.linalg.norm(A - Kn))
    f = np.array([0, -1, 0], F)
    X = np.array([sx, 0, 0], F)
    T_, Sh, Ft = f"thigh_{s}", f"shin_{s}", f"foot_{s}"
    sm = shinmat or mat
    sc.cap(H, Kn, r[0] * 0.9, r[1], bone=(T_, T_), mat=mat, k=0.04 * k)
    sc.ell(H + u * Lu * 0.38 + f * r[0] * 0.35, (r[0] * 0.75, Lu * 0.4, r[0] * (0.5 + 0.3 * muscle)), axis=u, up=f, bone=T_, mat=mat, k=0.03 * k)
    sc.ell(H + u * Lu * 0.4 - f * r[0] * 0.38, (r[0] * 0.7, Lu * 0.38, r[0] * (0.45 + 0.25 * muscle)), axis=u, up=f, bone=T_, mat=mat, k=0.03 * k)
    sc.ell(H + u * Lu * 0.72 - X * r[1] * 0.45 + f * r[1] * 0.4, (r[1] * 0.5, Lu * 0.13, r[1] * (0.4 + 0.3 * muscle)), axis=u, up=f, bone=T_, mat=mat, k=0.018 * k)
    sc.ell(Kn + f * r[1] * 0.45, (r[1] * (0.62 + 0.25 * knob), r[1] * (0.75 + 0.2 * knob), r[1] * (0.6 + 0.35 * knob)), axis=u, up=f, bone=(T_, Sh), mat=mat, k=0.016 * k)
    sc.cap(Kn, A, r[1] * 0.92, r[2], bone=(Sh, Sh), mat=sm, k=0.035 * k)
    sc.ell(Kn + v * Lf * 0.27 - f * r[1] * 0.45, (r[1] * (0.7 + 0.15 * muscle), Lf * 0.27, r[1] * (0.45 + 0.4 * muscle)), axis=v, up=f, bone=Sh, mat=sm, k=0.025 * k)
    sc.cap(Kn + v * Lf * 0.12 + f * r[1] * 0.6, A + f * r[2] * 0.35, r[1] * 0.32, r[2] * 0.5, bone=(Sh, Sh), mat=sm, k=(0.02 - 0.008 * knob) * k)
    for q in (1, -1):                                 # ankle bones
        sc.ell(A + X * q * r[2] * 0.7, [r[2] * (0.45 + 0.2 * knob)] * 3, bone=(Sh, Ft), mat=sm, k=0.012 * k)


def foot(sc, fig, s, k, mat, w=1.0, ln=1.0, claw=None, claw_col=("#1a1512", "#0a0908"), toes=True, boot=0.0, up=0.0):
    """A bare foot with toes, or (boot > 0) a boot with a heel and a welt."""
    A, B, Tt = fig.H(f"foot_{s}"), fig.H(f"toe_{s}"), fig.T(f"toe_{s}")
    sx = 1 if s == "L" else -1
    Ft, To = f"foot_{s}", f"toe_{s}"
    g = 0.0
    P = lambda x, y, z: np.array([A[0] + sx * x * k * w, A[1] + y * k * ln, g + z * k], F)  # noqa: E731
    b = 1 + boot * 0.35
    sc.ell(P(0, 0.035, 0.03), [a * k for a in (0.031 * b * w, 0.036 * b, 0.03 * b)], bone=Ft, mat=mat, k=0.02 * k)            # heel
    sc.cap(P(0, 0.0, 0.085), P(0, -0.1, 0.034), 0.034 * k * b, 0.026 * k * b, bone=(Ft, Ft), mat=mat, k=0.03 * k)
    sc.cap(P(0.012, 0.01, 0.028), P(0.014, -0.12, 0.022), 0.024 * k * b, 0.022 * k * b, bone=(Ft, Ft), mat=mat, k=0.022 * k)
    sc.cap(P(-0.018, 0.0, 0.03), P(-0.02, -0.12, 0.024), 0.02 * k * b, 0.024 * k * b, bone=(Ft, To), mat=mat, k=0.022 * k)
    if boot:
        sc.ell(P(0, -0.155, 0.034), [a * k for a in (0.054 * w, 0.055 * ln, 0.036 + up)], bone=To, mat=mat, k=0.02 * k)
        sc.box(P(0, -0.075, 0.01), (0.05 * k * w, 0.118 * k * ln, 0.0085 * k), round_=0.006 * k, bone=(Ft), mat=mat + "_sole", k=0.0)
        sc.box(P(0, 0.035, 0.014), (0.043 * k * w, 0.034 * k, 0.014 * k), round_=0.004 * k, bone=(Ft), mat=mat + "_sole", k=0.0)
    elif toes:
        for i, (x, y, r, l) in enumerate(((-0.031, -0.125, 0.0145, 0.052), (-0.01, -0.13, 0.0112, 0.05), (0.008, -0.127, 0.0105, 0.044),
                                          (0.024, -0.12, 0.0098, 0.037), (0.038, -0.108, 0.0092, 0.03))):
            a, m, e = P(x, y, 0.02), P(x, y - l * 0.55, 0.021), P(x, y - l, 0.012)
            sc.chain([a, m, e], [r * k, r * k * 0.95, r * k * 0.85], To, mat=mat, k=0.006 * k)
            if claw:
                spike(fig.g, e + np.array([0, 0.003, 0.004], F) * k, e + np.array([0, -claw, -0.008 * k], F), 0.007 * k, To, claw_col, sides=4, steps=1)
        sc.focus(P(0, -0.14, 0.02), 0.07 * k, 0.5)


# ---- beasts --------------------------------------------------------------------------------------

def dog_leg(sc, fig, s, r, mat, k=1.0, muscle=0.7, bones=("thigh", "shin", "foot", "toe"), shinmat=None):
    """A digitigrade hind leg on the digitigrade plan: r = (thigh, knee, hock, ball)."""
    H, Kn, Ho = (fig.H(f"{b}_{s}") for b in bones[:3])
    Ba = fig.H(f"{bones[3]}_{s}") if len(bones) > 3 else fig.T(f"{bones[2]}_{s}")
    T_, Sh, Ft = (f"{b}_{s}" for b in bones[:3])
    sx = 1 if s == "L" else -1
    X = np.array([sx, 0, 0], F)
    u, v, w = unit(Kn - H), unit(Ho - Kn), unit(Ba - Ho)
    f = unit(np.cross(u, X)) * (1 if np.cross(u, X)[1] < 0 else -1)
    Lu, Lf = float(np.linalg.norm(Kn - H)), float(np.linalg.norm(Ho - Kn))
    sm = shinmat or mat
    sc.cap(H + np.array([0, 0.01, 0.03], F) * k, Kn, r[0] * 0.85, r[1], bone=(T_, T_), mat=mat, k=0.05 * k)
    sc.ell(H + u * Lu * 0.38 + f * r[0] * 0.3, (r[0] * 0.75, Lu * 0.46, r[0] * (0.55 + 0.25 * muscle)), axis=u, up=f, bone=T_, mat=mat, k=0.03 * k)
    sc.ell(H + u * Lu * 0.4 - f * r[0] * 0.5, (r[0] * 0.75, Lu * 0.44, r[0] * (0.5 + 0.3 * muscle)), axis=u, up=f, bone=T_, mat=mat, k=0.03 * k)
    sc.ell(Kn + f * r[1] * 0.25, [r[1] * 0.95] * 3, bone=(T_, Sh), mat=mat, k=0.02 * k)
    sc.cap(Kn, Ho, r[1] * 0.85, r[2], bone=(Sh, Sh), mat=sm, k=0.035 * k)
    sc.ell(Kn + v * Lf * 0.3 + np.array([0, 0.35, 0.5], F) * r[1] * 0.6, (r[1] * 0.75, Lf * 0.3, r[1] * (0.45 + 0.35 * muscle)), axis=v, up=(0, 1, 1), bone=Sh, mat=sm, k=0.025 * k)
    sc.cap(Kn + v * Lf * 0.55 + np.array([0, 0.05, 0.04], F) * k, Ho + np.array([0, 0.03, 0.02], F) * k, r[2] * 0.5, r[2] * 0.6, bone=(Sh, Ft), mat=sm, k=0.014 * k)   # the tendon
    sc.ell(Ho + np.array([0, 0.018, 0.012], F) * k, [r[2] * 1.0] * 3, bone=(Sh, Ft), mat=sm, k=0.015 * k)
    sc.cap(Ho, Ba, r[2] * 0.92, r[3], bone=(Ft, Ft), mat=sm, k=0.025 * k)


def fore_leg(sc, fig, s, r, mat, k=1.0, muscle=0.7, shinmat=None):
    """A hound's front leg on the quadruped plan: r = (shoulder, elbow, wrist)."""
    J, E, W, Tp = fig.H(f"upperarm_{s}"), fig.H(f"forearm_{s}"), fig.H(f"hand_{s}"), fig.T(f"hand_{s}")
    U, FO, Ha = f"upperarm_{s}", f"forearm_{s}", f"hand_{s}"
    x = np.array([1 if s == "L" else -1, 0, 0], F)
    f = np.array([0, -1, 0], F)
    sm = shinmat or mat
    sc.cap(J, E, r[0] * 0.8, r[1], bone=(U, U), mat=mat, k=0.05 * k)
    sc.ell(lerp(J, E, 0.1) + x * r[0] * 0.15, (r[0] * 0.75, r[0] * (1.1 + 0.2 * muscle), r[0] * 1.9), axis=f, bone=("chest", U), mat=mat, k=0.04 * k)
    sc.ell(lerp(J, E, 0.45) - f * r[0] * 0.55, (r[0] * 0.55, r[0] * 0.6, r[0] * 1.5), axis=f, up=(0, 0.35, 1), bone=U, mat=mat, k=0.025 * k)
    sc.ell(lerp(J, E, 0.5) + f * r[0] * 0.45, (r[0] * 0.5, r[0] * 0.45, r[0] * 1.3), axis=f, bone=U, mat=mat, k=0.025 * k)
    sc.ell(E - f * r[1] * 0.7, [r[1] * 0.62] * 3, bone=(U, FO), mat=sm, k=0.02 * k)
    sc.cap(E, W, r[1] * 0.92, r[2], bone=(FO, FO), mat=sm, k=0.03 * k)
    sc.ell(lerp(E, W, 0.25) + f * r[1] * 0.35 + x * r[1] * 0.2, (r[1] * 0.65, r[1] * 0.6, r[1] * 2.0), axis=f, bone=FO, mat=sm, k=0.02 * k)
    sc.ell(W + f * r[2] * 0.2, (r[2] * 1.12, r[2] * 1.1, r[2] * 1.2), bone=(FO, Ha), mat=sm, k=0.015 * k)
    sc.cap(W, Tp, r[2] * 0.95, r[2] * 1.05, bone=(Ha, Ha), mat=sm, k=0.025 * k)


def palm(fig, s):
    """(along the hand, towards the index finger, out of the palm), as `hand` lays them out."""
    dh = unit(fig.T(f"hand_{s}") - fig.H(f"hand_{s}"))
    ac = np.array([0, -1, 0], F)
    ac = unit(ac - (ac @ dh) * dh)
    return dh, ac, np.cross(dh, ac) * (1 if s == "L" else -1)


def paw(sc, fig, c, d, size, mat, bone, claw=0.05, claw_col=("#cfc3a6", "#6b5d45"), n=4, claw_r=0.0115, focus=0.6):
    """A paw at c (on the ground, under the ankle) pointing along d: pads, arched toes, claws. size 1 = 0.2 m long."""
    c = np.array([c[0], c[1], 0], F)
    d = unit([d[0], d[1], 0])
    x = np.array([-d[1], d[0], 0], F)
    z = np.array([0, 0, 1], F)
    q = lambda a, b, h: c + (d * a + x * b + z * h) * size  # noqa: E731
    sc.ell(q(0.015, 0, 0.042), (0.062 * size, 0.07 * size, 0.042 * size), axis=d, bone=bone, mat=mat, k=0.025 * size)
    for i in range(n):
        b = (i - (n - 1) / 2) * 0.037
        fw = 0.115 - abs(b) * 0.55
        sc.chain([q(0.05, b * 0.75, 0.046), q(fw, b, 0.05), q(fw + 0.045, b * 1.08, 0.02)], [0.025 * size, 0.024 * size, 0.0185 * size], bone, mat=mat, k=0.008 * size)
        if claw:
            spike(fig.g, q(fw + 0.05, b * 1.08, 0.026), q(fw + 0.055, b * 1.1, 0.006) + d * claw, claw_r * size, bone, claw_col, sides=4, bend=z * claw * 0.3, steps=2)
    if focus:
        sc.focus(q(0.1, 0, 0.03), 0.11 * size, focus)


def canine_head(sc, fig, fr, mat, muzzle="muzzle", nose="nose", gum="gum", tooth=("#cbbd97", "#efe6cc"), ln=1.0, wide=1.0, jaw_open=12,
                brow=1.0, snarl=1.0, tongue=None, teeth=1.0, eye=0.0125, ears=None, cheeks=1.0, jaw_bone="jaw", headbone="head", eye_x=0.05):
    """A wolf's or mastiff's head: skull, stop, wrinkled muzzle, lips drawn off the teeth, an open mouth.
    Units: about 0.42 from the back of the skull to the nose at ln = 1. jaw_open: degrees at rest."""
    H = headbone
    s = fr.s
    m = lambda d: 0.1 + (d - 0.1) * ln  # noqa: E731
    fr.ell(sc, (0.0, 0, 0.02), (0.098 * wide, 0.115, 0.092), bone=H, mat=mat, k=0.03 * s)
    fr.ell(sc, (0.06, 0, 0.05), (0.07 * wide, 0.075, 0.055), bone=H, mat=mat, k=0.03 * s)
    fr.cap(sc, (-0.07, 0, 0.09), (0.05, 0, 0.105), 0.014, 0.012, bone=H, mat=mat, k=0.03 * s)                        # crest
    fr.chain(sc, [(0.08, 0, 0.03), (m(0.17), 0, 0.006), (m(0.27), 0, -0.002)], [0.066 * wide, 0.047 * wide, 0.036 * wide], H, mat=muzzle, k=0.03 * s)
    for _, sx in SIDES:
        fr.ell(sc, (0.02, sx * 0.072 * wide, -0.02), (0.042 * cheeks, 0.075, 0.055 * cheeks), bone=H, mat=mat, k=0.03 * s)               # jaw muscle
        fr.cap(sc, (0.075, sx * 0.078 * wide, 0.015), (0.0, sx * 0.1 * wide, 0.03), 0.018, 0.016, bone=H, mat=mat, k=0.018 * s)          # cheekbone
        fr.cap(sc, (0.125, sx * 0.022 * wide, 0.073 * brow), (0.09, sx * 0.074 * wide, 0.083 * brow), 0.017, 0.015, bone=H, mat=mat, k=0.012 * s)     # brow
        fr.cap(sc, (m(0.13), sx * 0.04 * wide, -0.012), (m(0.27), sx * 0.024 * wide, -0.018), 0.026, 0.022, bone=H, mat=muzzle, k=0.014 * s)       # upper lip
        for i in range(3):                                                                                                         # snarl folds
            if snarl:
                fr.cap(sc, (m(0.165 + i * 0.026), sx * 0.012, 0.043 - i * 0.008), (m(0.15 + i * 0.028), sx * 0.045 * wide, 0.012 - i * 0.006), 0.0068 * snarl, 0.005 * snarl, bone=H, mat=muzzle, k=0.007 * s)
        fr.ell(sc, (0.118, sx * eye_x * wide, 0.05), (0.02, 0.022, 0.0165), tilt=(1, sx * 0.55, 0.1), bone=None, op="sub", k=0.008 * s)     # socket
        fr.ell(sc, (m(0.295), sx * 0.016, 0.012), (0.009, 0.012, 0.008), op="sub", bone=None, k=0.004 * s, tilt=(1, sx * 0.7, 0))          # nostril (after the nose, below)
    fr.ell(sc, (m(0.283), 0, 0.012), (0.03 * wide, 0.024, 0.022), bone=H, mat=nose, k=0.008 * s)
    for _, sx in SIDES:
        fr.ell(sc, (m(0.302), sx * 0.014, 0.012), (0.0075, 0.013, 0.007), op="sub", bone=None, k=0.004 * s, tilt=(1, sx * 0.8, 0))
    # the lower jaw, swung open about the hinge
    a = math.radians(jaw_open)
    hd, hz = 0.03, -0.045

    def J(d, x, z):
        dd, zz = d - hd, z - hz
        return (hd + dd * math.cos(a) + zz * math.sin(a), x, hz - dd * math.sin(a) + zz * math.cos(a))
    fr.ell(sc, J(m(0.2), 0, -0.045), (0.043 * wide, 0.12 * ln, 0.024), tilt=(math.cos(a), 0, -math.sin(a)), op="sub", bone=None, k=0.008 * s, )     # the mouth
    for _, sx in SIDES:
        fr.chain(sc, [J(0.015, sx * 0.07 * wide, -0.055), J(0.1, sx * 0.055 * wide, -0.085), J(m(0.2), sx * 0.034 * wide, -0.077), J(m(0.262), sx * 0.012, -0.068)],
                 [0.032, 0.0235, 0.0175, 0.0165], (H, jaw_bone, jaw_bone, jaw_bone), mat=muzzle, k=0.012 * s)
    fr.cap(sc, J(0.07, 0, -0.092), J(m(0.24), 0, -0.077), 0.034 * wide, 0.014, bone=jaw_bone, mat=gum, k=0.012 * s, flat=((0, 0, 1), 2.4))
    if tongue:
        fr.chain(sc, [J(0.08, 0, -0.072), J(m(0.17), 0, -0.058), J(m(0.235), 0.004, -0.058)], [0.022 * wide, 0.021 * wide, 0.014 * wide], jaw_bone, mat=tongue, k=0.004 * s, flat=(fr.u, 2.2))
    # teeth
    g = fig.g
    col = (S.hexc(tooth[0]), S.hexc(tooth[1]))
    up = fr.u
    for _, sx in SIDES:
        rows = [(0.262, 0.021, 0.05, 0.0085), (0.236, 0.031, 0.018, 0.0055), (0.212, 0.036, 0.022, 0.006), (0.186, 0.041, 0.026, 0.0075), (0.158, 0.046, 0.02, 0.007)]
        for d, x, l, r in rows:
            p = fr(m(d), sx * x * wide, -0.03)
            spike(g, p, p - up * l * s * teeth + fr.f * 0.004 * s, r * s, H, col, sides=4, steps=2 if l > 0.03 else 1, bend=fr.f * 0.006 * s if l > 0.03 else None)
        p = fr(m(0.284), sx * 0.008, -0.03)
        spike(g, p, p - up * 0.014 * s * teeth, 0.005 * s, H, col, sides=3)
        ju = unit(fr(*J(0.2, 0, 0)) - fr(*J(0.2, 0, -0.1)))
        for d, x, l, r in ((0.248, 0.019, 0.042, 0.0078), (0.222, 0.028, 0.014, 0.0052), (0.196, 0.034, 0.018, 0.0058), (0.168, 0.041, 0.02, 0.0065)):
            p = fr(*J(m(d), sx * x * wide, -0.07))
            spike(g, p, p + ju * (l + 0.008) * s * teeth, r * s, jaw_bone, col, sides=4, steps=2 if l > 0.03 else 1, bend=fr.f * 0.005 * s if l > 0.03 else None)
        if eye:                                           # the eyes: glowing, sunk under the brow
            c = fr(0.114, sx * (eye_x - 0.001) * wide, 0.05)
            S.dome(g, c, fr.dir(0.8, sx * 0.6, 0.12), fr.dir(-0.1, -sx * 0.35, 1), eye * 0.85 * s, eye * 1.35 * s, eye * 0.75 * s, H, rim=8)
        if ears:
            ear(fig, fr, sx, **ears)
    sc.focus(fr(m(0.18), 0, 0.0), 0.15 * s * max(1, ln), 1.0)
    sc.focus(fr(0.03, 0, 0.02), 0.13 * s, 0.6)


def ear(fig, fr, sx, base=(-0.01, 0.068, 0.085), tip=(-0.06, 0.11, 0.225), w=0.045, mat="fur", inner="ear", notch=0.0, bone="head"):
    """A pointed, cupped ear: an outer shell and an inner skin."""
    s = fr.s
    b, t = fr(base[0], sx * base[1], base[2]), fr(tip[0], sx * tip[1], tip[2])
    ax = unit(t - b)
    side = unit(np.cross(ax, fr.dir(0.75, sx * 0.55, 0.1)))
    n = np.cross(side, ax)
    if n @ fr.f < 0:
        n = -n
    L = float(np.linalg.norm(t - b))
    rows = []
    for i, q in enumerate((0.0, 0.3, 0.62, 0.86)):
        hw = w * s * (1.0, 1.02, 0.66, 0.3)[i]
        cup = 0.42 * hw
        c = b + ax * L * q
        rows.append([c - side * hw + n * cup * 0.7, c - side * hw * 0.5 - n * cup * 0.3, c - n * cup * 0.65, c + side * hw * 0.5 - n * cup * 0.3, c + side * hw + n * cup * 0.7])
    g = fig.g
    for off, mt, fl in ((-0.0025 * s, mat, False), (0.0025 * s, inner, True)):
        ids = [g.verts([p + n * off for p in r], bone, axis=tuple(ax)) for r in rows]
        tp = g.verts([t], bone, axis=tuple(ax))[0]
        for a_, b_ in zip(ids, ids[1:]):
            for j in range(4):
                q = (a_[j], a_[j + 1], b_[j + 1], b_[j])
                _facing(g, q, n if fl else -n, mt)
        for j in range(4):
            _facing(g, (ids[-1][j], ids[-1][j + 1], tp), n if fl else -n, mt)


def _facing(g, ids, n, mat, **kw):
    V = [g.V[i] for i in ids]
    c = np.cross(V[1] - V[0], V[2] - V[0])
    if len(ids) == 4:
        c = c + np.cross(V[2] - V[0], V[3] - V[0])
    if c @ n < 0:
        ids = ids[::-1]
    (g.quad if len(ids) == 4 else g.tri)(*ids, mat=mat, **kw)


def tufts(fig, part, pts, length, r, mat, sweep=(0, 0.6, -0.8), rng=None, lift=0.5, sides=4, tau=None, steps=1, dens=0.7):
    """Clumps of fur standing off a part's surface near each point, swept along `sweep`."""
    pin = fig.pin(part, tau)
    rng = rng or np.random.default_rng(1)
    sw = unit(sweep)
    for p in pts:
        q, n = fig.surface(part, p)
        d = unit(n * lift + (sw - (sw @ n) * n) * (1 - lift) + rng.normal(0, 0.12, 3))
        L = length * rng.uniform(0.75, 1.25)
        R = r * rng.uniform(0.85, 1.15)
        spike(fig.g, q - n * R * 0.45, q + d * L, R, pin(q), None, sides=sides, mat=mat, steps=steps, bend=n * L * 0.12, flat=0.6, ref=n, dens=dens)


def scatter(sc, n, seed, cond=lambda p, nn: True, spacing=0.0):
    """Points spread over a part's surface that satisfy cond(point, normal)."""
    rng = np.random.default_rng(seed)
    lo, hi = sc.bounds()
    got = []
    for _ in range(60):
        P = (lo + rng.random((4000, 3)) * (hi - lo)).astype(F)
        d = sc.d(P)
        m = np.abs(d) < 0.05
        P = P[m] - sc.grad(P[m]) * d[m][:, None]
        N = sc.grad(P)
        for p, q in zip(P, N):
            if cond(p, q) and all(np.linalg.norm(p - x) > spacing for x in got):
                got.append(p)
                if len(got) >= n:
                    return got
    return got


# ---- human heads -----------------------------------------------------------------------------------

def human_head(sc, fig, fr, mat, lip=None, gum="gum", gaunt=0.5, brow=1.0, nose=1.0, hook=0.0, chin=1.0, jaw_open=8, wide=1.0,
               socket=1.0, cheek=1.0, ears="human", tooth=("#a8986e", "#e0d6b8"), teeth="human", eye=None, eye_up=0.0, mouth_w=1.0,
               nose_w=1.0, long=1.0, ear_len=1.0, brow_tilt=0.0, H="head", Jb="jaw", glow_eye=True, tooth_len=1.0, focus=1.0):
    """A sculpted human (or once-human) face with an open mouth. Eyes: glowing domes (glow_eye) of radius `eye`."""
    s = fr.s
    lip = lip or mat
    k = lambda v: v * s  # noqa: E731
    L = long
    fr.ell(sc, (-0.012, 0, 0.045), (0.074 * wide, 0.094, 0.082), bone=H, mat=mat, k=k(0.03))
    fr.ell(sc, (0.035, 0, 0.02), (0.06 * wide, 0.05, 0.075), bone=H, mat=mat, k=k(0.03))
    fr.cap(sc, (0.05, 0, -0.01), (0.054, 0, -0.045 * L), 0.04 * wide, 0.034 * wide, bone=H, mat=mat, k=k(0.025))
    for _, sx in SIDES:
        fr.cap(sc, (0.083, sx * 0.012, 0.028 - 0.006 * brow_tilt), (0.064, sx * 0.05 * wide, 0.032 + 0.008 * brow_tilt), 0.0105 * brow, 0.0095 * brow, bone=H, mat=mat, k=k(0.013))
        fr.ell(sc, (0.052, sx * 0.047 * wide, -0.018), (0.017 * cheek, 0.026 * cheek, 0.0125 * cheek), tilt=(1, -sx * 0.7, -0.1), bone=H, mat=mat, k=k(0.017))
        fr.cap(sc, (0.045, sx * 0.056 * wide, -0.014), (-0.005, sx * 0.07 * wide, -0.008), 0.0075, 0.007, bone=H, mat=mat, k=k(0.014))
        if gaunt:
            fr.ell(sc, (0.045, sx * 0.066 * wide, -0.052 * L), (0.02 * gaunt, 0.03, 0.026), op="sub", bone=None, k=k(0.025))
            fr.ell(sc, (0.035, sx * 0.083 * wide, 0.035), (0.016 * gaunt, 0.03, 0.028), op="sub", bone=None, k=k(0.025))     # temple
        fr.ell(sc, (0.082, sx * 0.03 * wide, 0.008 + eye_up), (0.0175 * socket, 0.02, 0.0125 * socket), tilt=(1, sx * 0.35, 0), up=(0, -sx * brow_tilt * 0.4, 1), op="sub", bone=None, k=k(0.01))
        if not glow_eye:                                   # an eyeball and lids
            fr.ell(sc, (0.067, sx * 0.03 * wide, 0.008 + eye_up), (0.0125, 0.0125, 0.0125), bone=H, mat="eye", k=k(0.002))
            for dz, r in ((0.0095, 0.0038), (-0.009, 0.0034)):
                fr.chain(sc, [(0.071, sx * 0.0165 * wide, 0.006 + eye_up), (0.081, sx * 0.03 * wide, 0.008 + eye_up + dz), (0.071, sx * 0.045 * wide, 0.009 + eye_up)], [r * 0.8, r, r * 0.8], H, mat=mat, k=k(0.004))
    # the nose
    if nose:
        tipd, tipz = 0.098 + 0.016 * nose, -0.03 - 0.012 * hook
        fr.chain(sc, [(0.077, 0, 0.017), (0.093 + 0.006 * hook, 0, -0.004), (tipd, 0, tipz)], [0.0085 * nose_w, 0.0085 * nose_w, 0.0105 * nose_w], H, mat=mat, k=k(0.01))
        for _, sx in SIDES:
            fr.ell(sc, (0.089, sx * 0.0125 * nose_w, -0.033), (0.0075 * nose_w, 0.0115, 0.0075), bone=H, mat=mat, k=k(0.006))
            fr.ell(sc, (0.093, sx * 0.0085 * nose_w, -0.0425), (0.0038, 0.0055, 0.0055), op="sub", bone=None, k=k(0.003))
    else:                                                  # a skull's hole
        for _, sx in SIDES:
            fr.ell(sc, (0.09, sx * 0.0065, -0.026), (0.0065, 0.02, 0.013), up=(0, -sx * 0.25, 1), op="sub", bone=None, k=k(0.004))
    # mouth and jaw
    a = math.radians(jaw_open)
    hd, hz = 0.0, -0.03

    def J(d, x, z):
        dd, zz = d - hd, z - hz
        return (hd + dd * math.cos(a) + zz * math.sin(a), x, hz - dd * math.sin(a) + zz * math.cos(a))
    mz = -0.064 * L
    fr.chain(sc, [(0.066, sx * 0.027 * mouth_w, mz + 0.004) if sx else (0.09, 0, mz + 0.007) for sx in (-1, 0, 1)], [0.0065, 0.0085, 0.0065], H, mat=lip, k=k(0.008))
    lz = mz - 0.014
    for _, sx in SIDES:
        fr.chain(sc, [J(-0.002, sx * 0.062 * wide, -0.025), J(0.006, sx * 0.058 * wide, -0.078 * L), J(0.062, sx * 0.027, -0.112 * L), J(0.08, sx * 0.008, -0.113 * L)],
                 [0.012, 0.013, 0.0125, 0.0125 * chin], (H, Jb, Jb, Jb), mat=mat, k=k(0.018))
        fr.cap(sc, (0.03, sx * 0.05 * wide, -0.045 * L), J(0.035, sx * 0.045 * wide, -0.085 * L), 0.016 * (1.15 - 0.4 * gaunt), 0.015 * (1.15 - 0.4 * gaunt), bone=(H, Jb), mat=mat, k=k(0.022))
    fr.ell(sc, J(0.078, 0, -0.112 * L), (0.0165 * chin, 0.013 * chin, 0.0135 * chin), bone=Jb, mat=mat, k=k(0.013))
    fr.cap(sc, J(0.02, 0, -0.1 * L), J(0.066, 0, -0.098 * L), 0.034 * wide, 0.024, bone=Jb, mat=mat, k=k(0.018), flat=((0, 0, 1), 1.9))
    fr.ell(sc, (0.058, 0, (mz + J(0.07, 0, lz)[2]) / 2 - 0.002), (0.0265 * mouth_w, 0.042, 0.0058 + 0.021 * math.sin(a) * 1.7), op="sub", bone=None, k=k(0.004))
    fr.chain(sc, [J(0.066, sx * 0.026 * mouth_w, lz) if sx else J(0.0875, 0, lz - 0.003) for sx in (-1, 0, 1)], [0.006, 0.0082, 0.006], Jb, mat=lip, k=k(0.007))
    g = fig.g
    col = (S.hexc(tooth[0]), S.hexc(tooth[1]))
    if teeth:
        arc = lambda q: (0.081 - 0.022 * abs(q) ** 2.2, q * 0.025 * mouth_w)  # noqa: E731
        ju = unit(fr(*J(0.07, 0, 0)) - fr(*J(0.07, 0, -0.1)))
        nn = {"human": 7, "fangs": 7, "needles": 9, "crooked": 7}[teeth]
        rng = np.random.default_rng(3)
        for i in range(nn):
            q = -1 + 2 * (i + 0.5) / nn
            d, x = arc(q * 0.92)
            for low in (0, 1):
                l, r = {"human": (0.0095, 0.0042), "fangs": (0.009, 0.0042), "needles": (0.021, 0.0036), "crooked": (0.014, 0.0052)}[teeth]
                if teeth == "fangs" and not low and i in (1, 5):
                    l, r = 0.027, 0.0046
                if teeth == "crooked":
                    l *= rng.uniform(0.5, 1.35)
                if teeth == "needles":
                    l *= rng.uniform(0.75, 1.25)
                l *= tooth_len
                j = rng.uniform(-0.25, 0.25) if teeth in ("crooked", "needles") else 0
                if low:
                    p = fr(*J(d - 0.003, x * 0.94, lz + 0.001))
                    e = p + (ju + fr.x * j) * l * s * 0.9
                else:
                    p = fr(d, x, mz + 0.002)
                    e = p + (-fr.u + fr.x * j) * l * s
                if teeth in ("needles",) or l > 0.02:
                    spike(g, p, e, r * s, Jb if low else H, col, sides=3)
                else:
                    tube(g, [p, e], [r * s, r * 0.72 * s], Jb if low else H, n=4, flat=0.6, ref=fr.f, colour=col)
    if eye:
        for _, sx in SIDES:
            c = fr(0.0725, sx * 0.03 * wide, 0.008 + eye_up)
            S.dome(g, c, fr.dir(1, sx * 0.3, 0), fr.dir(0, -sx * brow_tilt * 0.5, 1), eye * s, eye * 1.4 * s, eye * 0.6 * s, H, rim=7)
    for _, sx in SIDES:
        if ears == "human" or ears == "point":
            e = ear_len
            tip = (-0.03 * e, sx * (0.078 * wide + 0.014 * e), 0.02 + 0.03 * e) if ears == "human" else (-0.035 * e - 0.01, sx * (0.074 * wide + 0.03 * e), 0.015 + 0.055 * e)
            pts = [(0.004, sx * 0.07 * wide, -0.03), (-0.012, sx * 0.082 * wide, -0.004), tip]
            fr.chain(sc, pts, [0.0095, 0.0155, 0.009 if ears == "human" else 0.0035], H, mat=mat, k=k(0.008), flat=((0.35, 1, 0), 2.6))
            fr.ell(sc, (0.004, sx * 0.092 * wide, 0.002), (0.008, 0.009, 0.016), op="sub", bone=None, k=k(0.005))
    if focus:
        sc.focus(fr(0.07, 0, -0.035), 0.1 * s, focus)
        sc.focus(fr(0.02, 0, 0.0), 0.13 * s, focus * 0.55)
    return J


def strands(fig, roots, w, mat, n=3, flat=0.45, dens=0.7, res=5):
    """Locks of hair: roots = [(path points, radius)], each a tapering, flattened tube."""
    for pts, r in roots:
        c = curve([v3(p) for p in pts], res)
        rad = [r * (1 - (i / (res - 1)) ** 1.6 * 0.95) for i in range(res)]
        tube(fig.g, list(c), rad, w, mat=mat, n=n, flat=flat, tip=True, dens=dens, ref=(0, 0, 1) if abs(unit(c[-1] - c[0])[2]) < 0.9 else (0, 1, 0))
