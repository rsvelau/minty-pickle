"""Hats that fit the head they're on (wardrobe.Dressed.hat calls `wear`).

A crown is rings round the skull: each ring is (k, front z, back z): k scales the head's own outline at the hatband
(plus `fit`), and the height runs from front to back, so a hat sits level, tipped or slouched. Bills and brims grow out
of the lowest ring. Painted at 4x and averaged down, with more of the texture's width given to the front.
Kinds: patrol, trucker, cap_back, beanie, campaign, helmet (PASGT). Heights are in the 1.80 m reference frame.
"""
import math

import numpy as np
from mathutils import Vector

import face_kit as FK
import texture_kit as TK

N = 20                                   # columns round a crown
BAND_Z = 1.716                           # where the skull is measured for the hatband
_UT = (np.array([0, 60, 180.0]), np.array([0, .27, .5]))
SS = 4

CROWNS = {
    "patrol": dict(fit=.010, rings=[(.95, 1.722, 1.702), (1.0, 1.719, 1.699), (1.008, 1.734, 1.714), (1.006, 1.762, 1.742), (.965, 1.794, 1.773),
                                    (.92, 1.7985, 1.777), (.50, 1.797, 1.781)]),
    "trucker": dict(fit=.010, rings=[(.95, 1.722, 1.702), (1.0, 1.719, 1.699), (1.025, 1.746, 1.724), (1.01, 1.776, 1.752), (.90, 1.803, 1.776),
                                     (.66, 1.819, 1.795), (.32, 1.823, 1.806), (.07, 1.822, 1.812)]),
    "cap_back": dict(fit=.018, rings=[(.95, 1.722, 1.710), (1.0, 1.719, 1.707), (1.02, 1.743, 1.733), (1.0, 1.769, 1.761), (.89, 1.793, 1.787),
                                      (.66, 1.809, 1.805), (.32, 1.817, 1.815), (.07, 1.818, 1.818)]),
    "beanie": dict(fit=.007, rings=[(.95, 1.722, 1.690), (1.03, 1.716, 1.684), (1.075, 1.728, 1.698), (1.06, 1.748, 1.722), (1.0, 1.753, 1.728),
                                    (1.02, 1.774, 1.752), (.95, 1.798, 1.780), (.74, 1.817, 1.806), (.38, 1.826, 1.821), (.06, 1.826, 1.826)]),
    "campaign": dict(fit=.009, rings=[(1.0, 1.737, 1.711), (1.0, 1.752, 1.727), (.975, 1.779, 1.760), (.93, 1.803, 1.792), (.80, 1.826, 1.818),
                                      (.42, 1.838, 1.834), (.10, 1.843, 1.841)]),
    "helmet": dict(fit=.021, rings=[(.96, 0, 0), (1.05, 0, 0), (1.022, .014, .016), (1.01, .5, .5), (.985, 1.768, 1.752), (.89, 1.797, 1.786),
                                    (.66, 1.817, 1.811), (.33, 1.827, 1.825), (.06, 1.829, 1.829)]),
    "hardhat": dict(fit=.017, rings=[(.97, 1.737, 1.712), (1.04, 1.733, 1.708), (1.035, 1.748, 1.725), (1.005, 1.784, 1.768), (.89, 1.813, 1.804),
                                     (.63, 1.833, 1.829), (.30, 1.841, 1.840), (.06, 1.842, 1.842)]),
    "fedora": dict(fit=.010, rings=[(1.0, 1.737, 1.720), (1.0, 1.755, 1.738), (.985, 1.786, 1.772), (.95, 1.817, 1.804), (.76, 1.836, 1.822),
                                    (.40, 1.823, 1.812), (.08, 1.816, 1.808)]),
    "blackhat": dict(fit=.010, rings=[(1.0, 1.739, 1.722), (1.0, 1.757, 1.740), (.99, 1.795, 1.782), (.96, 1.830, 1.819), (.84, 1.840, 1.830),
                                      (.45, 1.830, 1.822), (.08, 1.826, 1.820)]),
    "cowboy": dict(fit=.010, rings=[(1.0, 1.739, 1.724), (.995, 1.758, 1.743), (.97, 1.792, 1.777), (.90, 1.825, 1.813), (.74, 1.840, 1.830),
                                    (.38, 1.824, 1.816), (.08, 1.816, 1.810)]),
    "tophat": dict(fit=.010, rings=[(1.0, 1.739, 1.724), (.99, 1.762, 1.748), (.965, 1.808, 1.798), (.985, 1.862, 1.856), (1.03, 1.905, 1.901),
                                    (1.0, 1.911, 1.908), (.10, 1.911, 1.910)]),
    "flatcap": dict(fit=.010, rings=[(.97, 1.732, 1.700), (1.02, 1.727, 1.695), (1.10, 1.742, 1.727), (1.08, 1.760, 1.762), (.92, 1.776, 1.791),
                                     (.52, 1.792, 1.806), (.08, 1.799, 1.806)]),
    "kufi": dict(fit=.008, rings=[(.97, 1.742, 1.718), (1.0, 1.738, 1.714), (1.0, 1.760, 1.738), (.985, 1.795, 1.778), (.94, 1.806, 1.790),
                                  (.52, 1.814, 1.804), (.08, 1.817, 1.809)]),
    "scrubcap": dict(fit=.010, rings=[(.96, 1.735, 1.672), (1.0, 1.731, 1.668), (1.03, 1.752, 1.706), (1.03, 1.780, 1.748), (.93, 1.805, 1.790),
                                      (.64, 1.821, 1.816), (.30, 1.826, 1.826), (.06, 1.826, 1.827)]),
    "bandana": dict(fit=.007, rings=[(.96, 1.728, 1.680), (1.0, 1.724, 1.676), (1.01, 1.745, 1.706), (1.0, 1.770, 1.744), (.89, 1.795, 1.780),
                                     (.62, 1.810, 1.804), (.30, 1.816, 1.815), (.06, 1.816, 1.816)]),
}
BILLED = ("patrol", "trucker", "cap_back", "campaign", "hardhat", "fedora", "blackhat", "tophat", "cowboy", "flatcap")
_RIM = (np.array([0, 34, 58, 76, 104, 180.0]), np.array([1.720, 1.716, 1.694, 1.664, 1.656, 1.650]))      # a helmet's edge

# letters as strokes on a 1 x 1.4 grid
GLYPHS = {"M": [[(0, 0), (0, 1.4), (.5, .55), (1, 1.4), (1, 0)]], "P": [[(0, 0), (0, 1.4), (.65, 1.4), (.95, 1.2), (.95, .9), (.65, .68), (0, .68)]]}


def _ease(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Crown:
    def __init__(self, who, h):
        self.f, self.cv, self.hs = who.f, who.cv, who.hs
        self.h, self.kind = h, h["kind"]
        spec = CROWNS[self.kind]
        self.fit, self.rings, self.dz = h.get("fit", spec["fit"]), spec["rings"], h.get("dz", 0.0)
        x0, y0, x1, y1 = who.take_extra(h.get("px", 184))
        self.bill_rect = (x1 - 40, y0, x1, y1) if self.kind in BILLED else None
        self.rect = (x0, y0, x1 - (42 if self.bill_rect else 0), y1)

    def at(self, t, i):
        """The crown at angle t (0 front) on ring i."""
        k, zf, zb = self.rings[i]
        a = abs(((t + 180) % 360) - 180)
        s, c = math.sin(math.radians(t)), math.cos(math.radians(t))
        W = float(self.hs.W(BAND_Z)) + self.fit
        F = float(np.interp(BAND_Z, FK._Z, FK._F)) + self.fit
        B = float(np.interp(BAND_Z, FK._Z, FK._B)) + self.fit
        z = (zf + zb) / 2 + (zf - zb) / 2 * c
        if self.kind == "helmet" and zf < 1:
            rim = float(np.interp(a, *_RIM))
            z = rim + (zf + zb) / 2 if i < 3 else (rim + .015 + self.rings[4][1]) / 2          # halfway up to the dome
            k *= 1 + .028 * math.exp(-((a - 88) / 22) ** 2) * (1 - i * .15)            # out over the ears
        if self.kind == "trucker" and zf > 1.73:                                    # the stiff foam front stands up
            q = math.exp(-(a / 48) ** 4)
            k *= 1 + .035 * q * (1.7 if i >= 4 else 1)
            z += .006 * q * (i >= 3)
        if self.kind == "patrol" and i in (3, 4):                                   # soft cloth: it buckles a little
            k *= 1 + .012 * math.sin(math.radians(t * 3 + 40)) - .008 * math.cos(math.radians(t * 5))
            z -= .003 * (.5 - .5 * math.cos(math.radians(t * 4))) * (i == 4)
        if self.kind == "patrol" and i == 6:
            z -= .002
        if self.kind == "beanie" and i > 4:                                         # slumped a little to the back
            k *= 1 + .025 * (1 - c) * (i < 8)
        if self.kind == "campaign" and i >= 2:                                      # the Montana peak: four dents
            d = math.exp(-(((a - 48) / 21) ** 2)) + math.exp(-(((a - 134) / 21) ** 2))
            k *= 1 - (0, 0, .03, .12, .24, .10, 0)[i] * d
            z -= (0, 0, 0, .002, .007, .004, 0)[i] * d
        if self.kind == "hardhat" and i >= 2:                                       # three ridges over the shell
            ridge = max(math.exp(-(min(a, 180 - a) / 7) ** 2), .6 * math.exp(-((min(a, 180 - a) - 36) / 7) ** 2))
            z += .0055 * ridge * (i >= 4) * (i < 7)
            k *= 1 + .022 * ridge * (i in (3, 4))
        if self.kind == "fedora" and i >= 2:                                        # pinched at the front
            d = math.exp(-(((a - 42) / 20) ** 2))
            k *= 1 - (0, 0, .03, .10, .16, .10, 0)[i] * d
            z += .006 * (i in (3, 4)) * math.exp(-(a / 26) ** 2)
        if self.kind == "cowboy" and i >= 2:                                        # the cattleman's crease: a dent each side
            d = math.exp(-(((a - 38) / 20) ** 2))
            k *= 1 - (0, 0, .05, .17, .27, .16, 0)[i] * d
            z += .010 * (i in (3, 4)) * math.exp(-((min(a, 180 - a) - 78) / 34) ** 2)                 # and a ridge over each
        if self.kind in ("bandana", "scrubcap") and i > 1:                          # soft cloth, gathered to the back
            k *= 1 + .010 * math.sin(math.radians(t * 5)) * max(0, -c)
        return Vector((W * k * s, self.hs.yc - (F if c > 0 else B) * k * c, z + self.dz))

    # ---- mesh
    def build(self, lining):
        n = len(self.rings)
        ts = [360 * j / N for j in range(N)]
        rings = [[self.at(t, i) for t in ts] for i in range(n)]
        d = [0.0]
        for a, b in zip(rings, rings[1:]):
            d.append(d[-1] + max((a[j] - b[j]).length for j in (0, N // 4, N // 2)))
        self.arc = d
        self.front = [0.0]                                                          # the same, up the middle of the front
        for a, b in zip(rings, rings[1:]):
            self.front.append(self.front[-1] + (a[0] - b[0]).length)
        us = [.5 + (1 if t <= 180 else -1) * float(np.interp(min(t, 360 - t), *_UT)) for t in ts]
        us = [u % 1.0 for u in us]
        self.surf = TK.Surface(self.rect, us, [1 - x / d[-1] for x in d])
        self.f.B.loft_tex(rings, "hat", self.surf, cap1=lining)

    # ---- paint
    def grid(self):
        x0, y0, x1, y1 = (int(v) for v in self.rect)
        m = TK.MARGIN
        w, h = x1 - x0, y1 - y0
        u = ((np.arange(w * SS) + .5) / SS - m) / (w - 2 * m)
        v = ((np.arange(h * SS) + .5) / SS - m) / (h - 2 * m)
        t = np.sign(u - .5) * np.interp(np.abs(u - .5), _UT[1], _UT[0])
        s = (1 - v) * self.arc[-1]                                                  # metres up from the edge
        self.T, self.S = np.meshgrid(t, s)
        self.X = np.radians(self.T) * .098                                         # metres round from the front
        self.box = (y0, y1, x0, x1)

    def lay(self, mask, colour, alpha=1.0):
        y0, y1, x0, x1 = self.box
        m = np.clip(np.asarray(mask, float), 0, 1).reshape(y1 - y0, SS, x1 - x0, SS).mean((1, 3))[..., None] * alpha
        px = self.cv.px[y0:y1, x0:x1]
        px[:] = px * (1 - m) + np.asarray(colour, float) * m

    def text(self, s, x, y, size, colour, width):
        d = np.full(self.X.shape, 9.0)
        adv = 1.45
        Y = np.interp(self.S, self.arc, self.front)
        left = x - (len(s) * adv - .45) * size / 2
        for i, ch in enumerate(s):
            for line in GLYPHS[ch]:
                d = np.minimum(d, FK._line(self.X, Y, [(left + (i * adv + a) * size, y + (b - .7) * size) for a, b in line]))
        self.lay(d < width, colour)

    def stitch(self, d, colour, alpha=.45):
        """A seam with a row of stitches each side: d = distance from it (m)."""
        self.lay(np.abs(d) < .0011, FK.dark(colour, .5), alpha)
        self.lay((np.abs(np.abs(d) - .0032) < .0007), FK.light(colour, .35), alpha * .55)

    # ---- bills and brims
    def _uv(self, x, y):
        """Bill cloth is cut flat: (x, y) in metres from its middle -> the bill's rectangle."""
        x0, y0, x1, y1 = self.bill_rect
        px = np.clip((x0 + x1) / 2 + x * 170, x0 + 2, x1 - 2)
        py = np.clip(y0 + 4 + y * 420, y0 + 2, y1 - 2)
        return (px / TK.SIZE, 1 - py / TK.SIZE)

    def bill(self, L, under, back=False, slope=.10, curve=.014, half=60):
        """A bill `L` long, falling by `slope` and curved down at the sides."""
        B, M = self.f.B, 11
        sg = 180 if back else 0
        rows = [0, .55, 1.0]
        top, bot, uvs = [], [], []
        for r in rows:
            rt, rb, ru = [], [], []
            for j in range(M):
                q = -1 + 2 * j / (M - 1)
                p = self.at(sg + q * half, 1)
                o = (p - Vector((0, self.hs.yc, p.z)))
                p = p - Vector((o.x, o.y, 0)) * (.02 if r == 0 else -.004)
                out = L * (1 - abs(q) ** 2.6) ** .62 * r
                side = curve * (abs(q) ** 2) * (.35 + .65 * r)
                y = (1 if back else -1) * out
                p = p + Vector((p.x * .05 * r, y, .004 - side - slope * out - .5 * out * out / .09 * .1))
                rt.append(p)
                rb.append(p - Vector((0, 0, .0042 if r < 1 else .0036)))
                ru.append(self._uv(p.x, out + .004 * abs(q)))
            top.append(B.ring(rt, "hat"))
            bot.append(B.ring(rb, "hat"))
            uvs.append(ru)
        w = (1, 1, 1)
        for i in range(2):
            for j in range(M - 1):
                q, uv = [top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j]], [uvs[i][j], uvs[i][j + 1], uvs[i + 1][j + 1], uvs[i + 1][j]]
                B.face(q[::-1], w, uv=uv[::-1])
        for j in range(M - 1):
            q = [bot[0][j], bot[2][j], bot[2][j + 1], bot[0][j + 1]]
            B.face(q[::-1], under)
            q = [top[2][j], top[2][j + 1], bot[2][j + 1], bot[2][j]]
            B.face(q[::-1], under)

    def paint_bill(self, col, rows=3, L=.07):
        x0, y0, x1, y1 = (int(v) for v in self.bill_rect)
        yy, xx = np.mgrid[y0:y1, x0:x1]
        d = (yy - y0 - 4) / 420
        px = self.cv.px[y0:y1, x0:x1]
        for k in range(rows):                                                       # rows of stitching, following the edge
            e = L * (.92 - .2 * k) - np.abs(xx - (x0 + x1) / 2) ** 2 / 170 ** 2 * 5
            m = np.clip(1.2 - np.abs(d - e) * 420, 0, 1)[..., None] * .30
            px[:] = px * (1 - m) + np.asarray(FK.dark(col, .4)) * m
        m = np.clip(1 - d / .012, 0, 1)[..., None] * .4                             # the shadow of the crown
        px[:] = px * (1 - m)

    def brim(self, L, col, under, snap=.007, curl=.007):
        B, M = self.f.B, 24
        inner, outer, low = [], [], []
        for j in range(M):
            t = 360 * j / M
            s, c = math.sin(math.radians(t)), math.cos(math.radians(t))
            p = self.at(t, 0) + Vector((0, 0, .003))
            q = p + Vector((s * L, -c * L, curl * s * s - snap * max(c, 0) - .002))        # flat, the sides turned up a touch
            inner.append(p - Vector((s, -c, 0)) * .003)
            outer.append(q)
            low.append(q - Vector((0, 0, .0045)))
        a, b, c_ = B.ring(inner, "hat"), B.ring(outer, "hat"), B.ring(low, "hat")
        d = B.ring([p - Vector((0, 0, .005)) for p in inner], "hat")
        x0, y0, x1, y1 = self.bill_rect
        for j in range(M):
            k = (j + 1) % M
            U = [x0 + 3 + (x1 - x0 - 6) * j / M, x0 + 3 + (x1 - x0 - 6) * (j + 1) / M]
            uv = [(U[0] / TK.SIZE, 1 - (y0 + 3) / TK.SIZE), (U[0] / TK.SIZE, 1 - (y1 - 3) / TK.SIZE), (U[1] / TK.SIZE, 1 - (y1 - 3) / TK.SIZE),
                  (U[1] / TK.SIZE, 1 - (y0 + 3) / TK.SIZE)]
            B.face([a[j], b[j], b[k], a[k]], (1, 1, 1), uv=uv)
            B.face([b[j], c_[j], c_[k], b[k]], FK.dark(col, .3))
            B.face([c_[j], d[j], d[k], c_[k]], under)


def wear(who, h, fill, colour_of):
    """Build and paint the hat described by `h` on `who` (wardrobe.Dressed)."""
    kind, col = h["kind"], colour_of(h["colour"])
    c = Crown(who, h)
    f, cv, hs = c.f, c.cv, c.hs
    c.build(FK.dark(col, .06) if kind != "trucker" else col)
    pat = h.get("pattern", ("solid", h["colour"], .03))
    fill(cv, c.rect, pat, 61)
    c.grid()
    T, S, X, arc = c.T, c.S, c.X, c.arc
    A = np.abs(T)
    h_, w_ = T.shape
    soft = FK._noise((h_, w_), (44, 60), 5)
    fine = FK._noise((h_, w_), (5, 5), 6)
    rim = arc[1]
    c.lay(np.clip(soft, 0, 1), FK.light(col, .3), .22)
    c.lay(np.clip(-soft, 0, 1), FK.dark(col, .5), .30)
    c.lay(1 - _ease(S, rim, rim + .012), FK.dark(col, .6), .30)
    if kind == "patrol":
        c.stitch(S - arc[2], col)
        c.stitch(np.where(S < arc[4], np.abs(X) - .150, 9), col)
        c.lay(np.abs(S - (arc[4] + arc[5]) / 2) < .0022, FK.dark(col, .55), .55)
        folds = FK._noise((h_, w_), (70, 26), 9) * _ease(S, arc[2], arc[3]) * (S < arc[4])
        c.lay(np.clip(folds, 0, 1), FK.dark(col, .55), .30)
        c.lay(np.clip(-folds, 0, 1), FK.light(col, .4), .22)
        for x in (.112, .127):                                                      # air holes over the ears
            r = np.hypot(np.abs(X) - x, S - arc[3] - .006)
            c.lay(r < .0034, FK.dark(col, .35), .9)
            c.lay(r < .0017, (.05, .05, .05), .9)
        if h.get("worn"):
            c.lay(np.clip(fine, 0, 1) * (np.exp(-((S - arc[4]) / .006) ** 2) + np.exp(-((S - rim) / .005) ** 2)), FK.light(col, .5), .5)
        for k in range(h.get("rank", 0)):                                           # chevrons, pinned to the front
            y = (arc[2] + arc[4]) / 2 + .006 - k * .0058
            c.lay(FK._line(np.abs(X), S, [(0, y + .005), (.0105, y - .003)]) < .0015, (.07, .07, .06), .95)
        if h.get("star"):
            y = (arc[2] + arc[4]) / 2 - .0105
            c.lay(np.hypot(X, S - y) < .0032, (.07, .07, .06), .95)
        fill(cv, c.bill_rect, pat, 63)
        c.bill(.056, FK.dark(col, .35), slope=.16, curve=.010)
        c.paint_bill(col, L=.056)
    elif kind in ("trucker", "cap_back"):
        bill = colour_of(h.get("bill", h["colour"]))
        if kind == "trucker":
            mesh = colour_of(h["mesh"])
            back = A > 52
            c.lay(back, mesh)
            holes = (np.sin(X / .0062 * math.pi) * np.sin(S / .0062 * math.pi)) ** 2
            c.lay(back * (holes > .45), FK.dark(mesh, .65), .8)
            c.lay(back * (np.abs(A - 56) < 2.2), FK.light(mesh, .12), .9)
            c.lay(back * (np.abs(A - 118) < 1.6), FK.light(mesh, .12), .8)
            c.lay(S < rim + .010, mesh)
            y = (arc[2] + arc[4]) / 2 + .001
            r = np.hypot(X / .036, (S - y) / .021)
            logo = colour_of(h["logo"])
            c.lay(r < 1, FK.dark(logo, .35))
            c.lay(r < .92, (.95, .93, .88))
            c.lay(r < .80, logo)
            c.lay((r < .80) * (np.abs(S - y - .16 * X) < .0042), (.95, .93, .88))
            c.lay((A < 52) * np.clip(fine, 0, 1) * _ease(S, rim + .03, rim), FK.dark(col, .5), .35)         # sweat and grease
        else:
            for t in (0, 60, 120, 180):
                c.stitch((A - t) * math.pi / 180 * .1 * np.clip(1 - (S - arc[3]) / (arc[-1] - arc[3]), .1, 1), col, .5)
            y = arc[4] - .004
            for t in (30, 90, 150):
                r = np.hypot((A - t) * .0014, S - y)
                c.lay(r < .0036, FK.light(col, .18), .9)
                c.lay(r < .0016, (.04, .04, .06), .9)
            # the gap over the strap, at the front of a cap worn backwards
            r = np.hypot(X / .030, np.clip(S - rim - .011, -9, 9) / .029)
            gap = (r < 1) * (S > rim + .011)
            c.lay((r < 1.12) * (S > rim), FK.dark(col, .3), .8)
            c.lay(gap, hs.colours["skin"])
            c.lay(gap * _ease(S, rim + .020, rim + .034), who.hair_colour)
            c.lay(gap * _ease(r, .55, 1.0), FK.dark(who.hair_colour, .6), .55)
            c.lay((np.abs(X) < .034) * (np.abs(S - rim - .006) < .0055), FK.dark(col, .22))
            for k in range(-4, 5):
                c.lay(np.hypot(X - k * .006, S - rim - .006) < .0012, (.03, .03, .05), .8)
        c.lay(S > arc[-1] - .006, bill, 1.0)                                        # the button on top
        cv.rect(c.bill_rect, bill)
        c.bill(.070 if kind == "trucker" else .066, FK.dark(bill, .4), back=kind == "cap_back", slope=.22 if kind == "trucker" else .30, curve=.022)
        c.paint_bill(bill, rows=4, L=.068)
    elif kind == "beanie":
        cuff = S < arc[3] + .002
        rib = np.where(cuff, np.cos(X * math.pi * 2 / .0092), np.cos(np.radians(T) * 62))
        c.lay(np.clip(-rib, 0, 1), FK.dark(col, .75), .75)
        c.lay(np.clip(rib, 0, 1) * (.6 + .4 * np.sin(S / .0032 * math.pi)), FK.light(col, .30), .55)
        c.lay(np.abs(S - arc[4]) < .004, (0, 0, 0), .65)
        c.lay(np.exp(-((S - arc[2] - .006) / .007) ** 2), FK.light(col, .4), .22)
    elif kind == "campaign":
        c.lay(np.clip(fine, 0, 1), FK.light(col, .3), .12)
        for t in (48, 134):                                                         # shade in the dents
            c.lay(np.exp(-((A - t) / 15) ** 2) * _ease(S, arc[2], arc[4]) * (1 - _ease(S, arc[5], arc[6])), FK.dark(col, .6), .35)
        band = (S > arc[0] + .001) & (S < arc[0] + .015)
        leather = (.10, .065, .045)
        c.lay(band, leather)
        c.lay(np.exp(-((S - arc[0] - .010) / .002) ** 2) * band, (.35, .25, .18), .5)
        y = arc[2] - .002                                                           # the badge
        bx = np.abs(X) / .0125
        by = (S - y) / .0165
        shield = (bx < np.where(by > -.1, 1.0 - .12 * np.cos(by * 4), np.clip(1 - ((-by - .1) / .9) ** 1.7, 0, 1))) * (by < .95)
        c.lay(shield, (.42, .29, .09))
        c.lay(shield * (bx < .84) * (by < .80), (.86, .68, .28))
        c.lay(np.hypot(X, S - y - .001) < .0062, (.16, .22, .40))
        c.lay(np.hypot(X, S - y - .001) < .0030, (.93, .82, .50))
        cv.rect(c.bill_rect, FK.dark(col, .05))
        x0, y0, x1, y1 = (int(v) for v in c.bill_rect)
        g = np.linspace(0, 1, y1 - y0)[:, None, None]
        px = cv.px[y0:y1, x0:x1]
        px[:] = px * (1 - .45 * np.clip(1 - g / .3, 0, 1)) * (1 - .18 * (np.abs(g - .93) < .012))
        c.brim(h.get("brim", .085), col, FK.dark(col, .35))
    elif kind == "hardhat":
        c.lay(np.exp(-((S - arc[5]) / .010) ** 2) * (A > 20) * (A < 70), (1, 1, 1), .38)          # plastic: a shine
        c.lay(np.abs(S - rim - .004) < .0022, FK.dark(col, .5), .5)
        c.lay(np.clip(fine - .60, 0, 1) * 2, FK.dark(col, .55), .55)                 # knocks and grime
        y = (arc[2] + arc[4]) / 2 - .002
        if h.get("logo"):
            logo = colour_of(h["logo"])
            r = np.hypot(X / .021, (S - y) / .013)
            c.lay(r < 1, logo)
            c.lay((r < .74) & (np.abs(S - y) > .0032), FK.light(logo, .75))
        if h.get("stripe"):                                                         # reflective tape round it
            c.lay((np.abs(S - arc[2] - .008) < .0045) * (A > 34), colour_of(h["stripe"]), .95)
        fill(cv, c.bill_rect, pat, 63)
        c.bill(.040, FK.dark(col, .4), slope=.14, curve=.010)
        c.paint_bill(col, rows=1, L=.040)
    elif kind in ("fedora", "blackhat", "tophat", "cowboy"):
        band = (S > arc[0] + .001) & (S < arc[1] + (.004 if kind != "tophat" else .010))
        rib = colour_of(h.get("band", "#141214"))
        c.lay(np.clip(fine, 0, 1), FK.light(col, .35), .14)
        c.lay(band, rib)
        c.lay(band * (np.abs(np.abs(X - .088) - .010) < .008), FK.light(rib, .16), .9)             # the bow at the side
        if kind == "fedora":
            c.lay(np.exp(-((A - 42) / 15) ** 2) * (S > arc[2]) * (1 - _ease(S, arc[4], arc[5])), FK.dark(col, .6), .42)
        if kind == "tophat":
            c.lay(np.exp(-((A - 40) / 9) ** 2) * (S > arc[1]) * (S < arc[4]), (1, 1, 1), .16)
        c.lay(_ease(S, arc[4] + .004, arc[5]), FK.dark(col, .6), .4)
        cv.rect(c.bill_rect, FK.dark(col, .04))
        x0, y0, x1, y1 = (int(v) for v in c.bill_rect)
        g = np.linspace(0, 1, y1 - y0)[:, None, None]
        px = cv.px[y0:y1, x0:x1]
        px[:] = px * (1 - .5 * np.clip(1 - g / .3, 0, 1)) * (1 - .25 * (g > .90))
        c.brim(h.get("brim", .058), col, FK.dark(col, .35), snap=h.get("snap", .016 if kind == "fedora" else .002), curl=h.get("curl", .012 if kind == "tophat" else .007))
    elif kind == "flatcap":
        for t in (0, 90):
            c.stitch((np.where(A > 90, 180 - A, A) - t * (A <= 90)) * .0017, col, .35)
        fill(cv, c.bill_rect, pat, 63)
        c.bill(.036, FK.dark(col, .45), slope=.24, curve=.012, half=52)
        c.paint_bill(col, rows=1, L=.036)
    elif kind == "kufi":
        knit = np.sin(X / .0052 * math.pi) * np.sin(S / .0052 * math.pi)
        c.lay(np.clip(knit, 0, 1), FK.dark(col, .35), .5)
        for y in (arc[2], arc[3] - .004):
            c.lay(np.abs(S - y) < .0014, colour_of(h.get("trim", "#8a7a58")), .8)
        zig = np.abs(((X / .012) % 1) - .5) * .018
        c.lay(np.abs(S - (arc[2] + arc[3]) / 2 + .0045 - zig) < .0013, colour_of(h.get("trim", "#8a7a58")), .8)
    elif kind == "scrubcap":
        c.lay(np.abs(S - arc[2]) < .0015, FK.dark(col, .4), .5)
        gather = np.sin(X / .010 * math.pi) * (A > 110) * (S < arc[4])
        c.lay(np.clip(gather, 0, 1), FK.dark(col, .5), .35)
        if h.get("dots"):
            q = np.hypot(((X / .022) % 1) - .5, ((S / .020 + .5 * (np.floor(X / .022) % 2)) % 1) - .5)
            c.lay(q < .20, colour_of(h["dots"]), .9)
    elif kind == "bandana":
        white = colour_of(h.get("print", "#efe9dd"))
        ix, iy = np.floor(X / .020), np.floor(S / .018)
        q = np.hypot(((X / .020) % 1) - .5, ((S / .018) % 1) - .5)
        c.lay((q < .30) * (q > .17) * ((ix + iy) % 2 == 0), white, .85)
        c.lay((q < .13), white, .85)
        c.lay(np.abs(S - rim - .007) < .0012, white, .85)
        folds = FK._noise((h_, w_), (60, 20), 9) * _ease(A, 60, 150)
        c.lay(np.clip(folds, 0, 1), FK.dark(col, .55), .45)
        who.x_headband(dict(z=1.728, zb=1.684, h=.012, out=.010, colour=h["colour"], knot=True))
    elif kind == "helmet":
        c.lay(np.exp(-((S - arc[5]) / .012) ** 2) * (.7 + .3 * soft), (1, 1, 1), .20)
        c.lay(np.abs(S - rim - .003) < .0025, FK.light(col, .3), .8)
        white = colour_of(h.get("text_col", "#f0f0f0"))
        c.lay(np.abs(S - arc[3] + .013) < .0036, white, .92)
        c.text(h.get("text", ""), 0, (c.front[2] + c.front[5]) / 2 + .004, .0235, white, .0030)
        c.lay(np.clip(fine - .55, 0, 1) * 2, FK.light(col, .5), .35)                 # scuffs
        web = (.17, .18, .13)                                                       # the chin strap
        for sg in (1, -1):
            path = [(80, 1.672, .010), (74, 1.640, .006), (62, 1.606, .004), (40, 1.572, .004), (16, 1.549, .005), (0, 1.544, .006)]
            rows = []
            for t, z, o in path:
                p, q = hs.point(sg * t, z + .006, out=o), hs.point(sg * t, z - .006, out=o)
                rows.append(f.B.ring([p, q], "head"))
            for a, b in zip(rows, rows[1:]):
                q = [a[0], a[1], b[1], b[0]]
                f.B.face(q[::-1] if sg > 0 else q, web)
