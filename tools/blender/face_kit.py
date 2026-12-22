"""Midnight Shift: investigators' heads (Blender 5.3): sculpted faces, ears, hair and hands.

Every face comes from one description (a dict of "genes": faces.py), used twice: `Head.relief` sculpts it (how far
each point stands out from a plain head: nose, brow, lids, cheekbones, lips, chin, folds, beard) and `paint`
colours it, in the same metres, so the painted lids, lips and creases sit exactly on the sculpted ones.

  - The mesh is a loft in (t, z): t = degrees round the head from the front, z = height (reference frame, 1.78 m
    figure). Columns and rows follow the features: columns land on the eye corners, rows bend along the lids, the
    lips and the jawline. Rows merge away from the face, where nothing needs them.
  - The texture gives the front of the face most of its pixels (T_MAP, Z_MAP), the eyes most of all.
  - `hair_cap` grows hair from a hairline (a height for every angle: HAIRLINES) instead of draping a shell over
    the head; the scalp it covers is dropped from the mesh.
"""

import math

import numpy as np
from mathutils import Vector

import texture_kit as TK

mix = TK.mix


def dark(c, t):
    return mix(c, (0, 0, 0), t)


def light(c, t):
    return mix(c, (1, 1, 1), t)


GENES = dict(
    # bone structure: 1.0 = average, or offsets in millimetres where named so
    width=1.0, jaw=0.0, cheek_w=0.0, fat=0.0, chin=1.0, chin_w=1.0, chin_z=0.0, cheek=1.0, hollow=0.3, brow=1.0,
    slope=0.0,
    # eyes (mm): half spacing, half width, opening above and below, tilt (outer corner up), hood 0..1
    ex=31.5, ew=14.3, eu=5.0, el=4.0, tilt=0.8, ez=0.0, hood=0.2, mono=False, lash=0.4, iris_r=5.7,
    # brows (mm): height over the eye, thickness, arch, tilt (outer end up), start and end
    bz=17.5, bt=4.2, arch=2.2, btilt=0.5, b0=13.0, b1=46.0,
    # nose: width, length (mm longer), tip and bridge height (mm), hump, bulb, upturn (mm)
    nw=1.0, nlen=0.0, tip=21.0, bridge=10.0, hump=0.0, bulb=0.0, upturn=0.0, crook=0.0,
    # mouth (mm): half width, upper and lower lip, corners up, height
    mw=24.5, ul=5.2, ll=7.2, smile=0.4, mz=0.0, bow=1.0, teeth=0.0,
    # age and weight: 0..1
    nl=0.15, crows=0.0, lines=0.0, bags=0.1, jowl=0.0, dbl=0.0, frown=0.0,
    lip_col=None, lip_a=0.75, blush=0.35, blush_col=None, beard=None, beard_col=None, beard_grey=0.0,
)

T_COLS_SIDE = [47, 58, 72, 88, 106, 130, 155]


def _smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _g2(x, z, cx, cz, rx, rz):
    return np.exp(-((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)


def _seg(x, z, a, b):
    """Distance to a segment, and how far along it (0..1)."""
    ax, az = a
    dx, dz = b[0] - ax, b[1] - az
    t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-12), 0, 1)
    return np.hypot(x - ax - t * dx, z - az - t * dz), t


def _line(x, z, pts):
    d = np.full(np.shape(x), 9.0)
    for a, b in zip(pts, pts[1:]):
        d = np.minimum(d, _seg(x, z, a, b)[0])
    return d


# the plain head: height, half width, front, back
_Z = np.array([1.53, 1.545, 1.56, 1.58, 1.60, 1.625, 1.648, 1.665, 1.685, 1.705, 1.725, 1.748, 1.77, 1.786])
_W = np.array([.040, .0465, .053, .0605, .0665, .0730, .0775, .0790, .0800, .081, .078, .071, .056, .030])
_F = np.array([.074, .080, .084, .087, .088, .0885, .089, .0895, .0915, .0935, .089, .079, .062, .034])
_B = np.array([.030, .046, .058, .070, .082, .092, .097, .099, .100, .100, .097, .089, .073, .042])

# how the texture spends its pixels: t (degrees from the front) -> u; z -> v (0 at the top)
_TM = (np.array([0, 45, 90, 180.0]), np.array([0, .325, .425, .5]))
_zk = np.array([1.525, 1.545, 1.65, 1.698, 1.72, 1.79])
_zd = np.array([.35, 1.0, 1.75, .8, .22])
_zc = np.concatenate([[0], np.cumsum(np.diff(_zk) * _zd)])
_ZM = (_zk, _zc / _zc[-1])


def t_to_u(t):
    t = ((np.asarray(t, float) + 180) % 360) - 180
    return 0.5 + np.sign(t) * np.interp(np.abs(t), *_TM)


class HeadSurface(TK.Surface):
    """The head's rectangle in the atlas, addressed by angle and height like any other Surface."""

    def __init__(self, rect):
        super().__init__(rect, [0.5], [0, 1], angles=[0], zs=[1.54, 1.79], umap=lambda a: [float(t_to_u(x)) for x in a])

    def v_of_z(self, z):
        return 1 - float(np.interp(z, *_ZM))

    def px_per_deg(self):
        return self.w * 0.65 / 90

    def px_per_m(self):
        return abs(self.at(0, 1.6)[1] - self.at(0, 1.64)[1]) / 0.04


class Head:
    def __init__(self, genes, yc):
        self.g = dict(GENES, **genes)
        unknown = set(genes) - set(GENES)
        if unknown:
            raise SystemExit(f"unknown face genes: {unknown}")
        g, mm = self.g, 0.001
        self.yc = yc
        self.ez = 1.667 + g["ez"] * mm
        self.ex, self.ew = g["ex"] * mm, g["ew"] * mm * 1.03
        self.mz = 1.5955 + g["mz"] * mm
        self.mw = g["mw"] * mm
        self.ul, self.ll = g["ul"] * mm * 1.18, g["ll"] * mm * 1.18
        self.tz = 1.6305 - g["nlen"] * mm + g["upturn"] * mm * 0.5
        self.nb = self.tz - 0.0125 + g["upturn"] * mm * 0.5
        self.bz = self.ez + g["bz"] * mm
        self.chin_z = 1.546 - g["chin_z"] * mm

    # ---- shape
    def W(self, z):
        g = self.g
        w = np.interp(z, _Z, _W)
        w = w + g["jaw"] * .001 * np.exp(-((z - 1.588) / .024) ** 2) + g["cheek_w"] * .001 * np.exp(-((z - 1.645) / .017) ** 2)
        w = w + g["fat"] * .005 * np.exp(-((z - 1.605) / .032) ** 2)
        return w * g["width"]

    def x_of(self, t, z):
        return self.W(z) * np.sin(np.radians(t))

    def jawline(self, t):
        a = np.abs(((np.asarray(t, float) + 180) % 360) - 180)
        lift = np.interp(a, [0, 30, 47, 60, 75, 90, 110, 180], [0, .002, .008, .017, .029, .040, .046, .046])
        return self.chin_z + lift * (1 - 0.35 * self.g["jowl"])

    def relief(self, x, z, eyes=True):
        """How far (m) the face stands out towards the viewer at (x, z)."""
        g, mm = self.g, .001
        x = np.asarray(x, float)
        z = np.asarray(z, float)
        a = np.abs(x)
        xn = x - g["crook"] * mm * np.exp(-((z - 1.648) / .008) ** 2)
        an = np.abs(xn)
        tz, nb, ez = self.tz, self.nb, self.ez
        tip, br = g["tip"] * mm, g["bridge"] * mm
        nz = [nb - .006, nb - .001, nb + .004, tz - .001, tz + .006, (tz + ez) / 2 + .003, ez - .003, ez + .006, ez + .018]
        nh = [0, tip * .30, tip * .74, tip, tip * .95, (tip * .92 + br) / 2 + g["hump"] * mm, br + g["hump"] * mm * .6,
              br * .72, br * .1]
        nw = g["nw"]
        ww = [.0100 * nw, .0095 * nw, .0095 * nw, .0095 * nw, .0095 * nw, .0088, .0085, .0095, .013]
        w = np.interp(z, nz, ww)
        d = np.interp(z, nz, nh) * np.exp(-(an / w) ** 1.9)
        d = d + (.0085 + .002 * g["bulb"]) * _g2(an, z, .0128 * nw, nb + .0055, .0048, .0058)             # wings
        d = d + g["bulb"] * .0035 * _g2(an, z, .004, tz, .010, .009)
        d = d - .0065 * _g2(a, z, self.ex - .001, ez + .002, .017, .012)                                 # sockets
        d = d - .0035 * _g2(a, z, .0165, ez + .003, .006, .010)
        d = d + g["brow"] * .0055 * _g2(a, z, .027, self.bz - .003, .021, .0065) + g["brow"] * .0015 * _g2(a, z, 0, self.bz, .012, .010)
        d = d + g["cheek"] * .0050 * _g2(a, z, .047, 1.647, .014, .011)
        d = d + (.0030 + .0045 * g["fat"]) * _g2(a, z, .034, 1.626, .016, .015)
        d = d - g["hollow"] * .0065 * _g2(a, z, .046, 1.607, .013, .015)
        d = d + .0050 * _g2(a, z, 0, self.mz + .002, .027, .020)                                       # muzzle
        lx = np.clip(1 - (a / self.mw) ** 2, 0, 1) ** .6
        zl = self.mouth_line(x)
        d = d + lx * (.0040 * (.5 + .1 * g["ul"]) * np.exp(-((z - zl - self.ul * .5) / .0032) ** 2)
                      + .0048 * (.4 + .085 * g["ll"]) * np.exp(-((z - zl + self.ll * .48) / .0040) ** 2)
                      - .0026 * np.exp(-((z - zl) / .0016) ** 2))
        d = d - .0012 * _g2(a, z, 0, (nb + zl) / 2 + .002, .003, .005)                                  # philtrum
        d = d - .0026 * _g2(a, z, 0, self.mz - .0185, .020, .0055)
        cw = .0225 * g["chin_w"]
        d = d + g["chin"] * .0072 * np.exp(-(a / cw) ** 2.2 - ((z - self.chin_z - .012) / .014) ** 2)
        fold, _ = _seg(a, z, (.0185 * nw ** .5, nb + .006), (self.mw + .007, self.mz - .004))
        d = d - g["nl"] * .0030 * np.exp(-(fold / .0030) ** 2) + g["nl"] * .0015 * _g2(a, z, .034, 1.612, .008, .012)
        d = d + g["bags"] * .0018 * _g2(a, z, self.ex, ez - .0115, .012, .004)
        d = d + g["jowl"] * .0060 * _g2(a, z, .038, self.chin_z + .016, .013, .012)
        d = d + self.beard_mask(x, z) * self.beard_thick()
        return d

    def mouth_line(self, x):
        q = np.clip(np.abs(x) / self.mw, 0, 1.3)
        return self.mz + self.g["smile"] * .001 * (q ** 2.2) * 2 - .0007 * np.exp(-((np.abs(x)) / .004) ** 2)

    def lids(self, a):
        """The lid edges (upper, lower) at |x| = a."""
        g, mm = self.g, .001
        e = np.clip((np.asarray(a, float) - self.ex) / self.ew, -1, 1)
        mid = self.ez + g["tilt"] * mm * e
        up = g["eu"] * mm * 1.12 * np.clip(1 - np.abs(e + .12 * (1 - e * e)) ** 2.3, 0, 1) ** .8
        lo = g["el"] * mm * 1.08 * np.clip(1 - np.abs(e - .15 * (1 - e * e)) ** 2.5, 0, 1) ** .85
        return mid + up, mid - lo, e

    def point(self, t, z, out=0.0, relief=True):
        """The skin at angle t, height z (Vector), `out` metres off it."""
        z = float(z)
        W = float(self.W(z))
        s, c = math.sin(math.radians(t)), math.cos(math.radians(t))
        x = W * s
        if c > 0:
            p = .80 + .20 * float(_smooth(z, 1.69, 1.722))
            y = -float(np.interp(z, _Z, _F)) * c ** p * (1 - self.g["slope"] * .05 * float(_smooth(z, 1.69, 1.76)))
            if relief:
                y -= float(self.relief(x, z)) * min(1, c * 3) 
        else:
            y = -float(np.interp(z, _Z, _B)) * c
        v = Vector((x, self.yc + y, z))
        if out:
            n = Vector((s, -c, 0.25 if z > 1.74 else 0)).normalized()
            v += n * out
        return v

    # ---- beards: a mask over (x, z), used by the sculpt and the paint
    def beard_thick(self):
        return {None: 0, "stubble": 0, "shadow": 0, "wispy": .001, "pencil": .0008, "strap": .001, "soul": .002, "trim": .003,
                "goatee": .005, "thick": .0045, "walrus": .0075, "beard": .0065, "full": .010}[self.g["beard"]]

    def beard_mask(self, x, z, soft=.0022):
        kind = self.g["beard"]
        a = np.abs(np.asarray(x, float))
        z = np.asarray(z, float)
        if not kind:
            return np.zeros(np.broadcast(a, z).shape)
        zl = self.mouth_line(a)
        top = self.nb - .0015
        S = lambda v: np.clip(v / soft + .5, 0, 1)                                    # noqa: E731
        lip_t = zl + self.ul * np.clip(1 - (a / self.mw) ** 2, 0, 1) ** .7 + .0005
        lip_b = zl - self.ll * np.clip(1 - (a / self.mw) ** 2, 0, 1) ** .6 - .0012
        off_lips = np.maximum(S(z - lip_t), np.maximum(S(lip_b - z), S(a - self.mw - .001)))

        def tache(half, droop, h=1.0):
            up = top - np.clip(a / half, 0, 1) ** 2 * .006 * h
            lo = lip_t - np.clip((a - self.mw * .55) / .012, 0, 1) * droop
            return S(half - a - np.clip(lip_t - z, 0, None) * .45) * S(up - z) * S(z - lo)
        cheek = np.interp(a, [0, .026, .034, .045, .058, .066, .075], [1.603, 1.6035, 1.6055, 1.612, 1.628, 1.650, 1.668])
        m = {
            "trim": lambda: tache(.0285, .005), "pencil": lambda: tache(.0235, .003) * S(lip_t + .003 - z),
            "thick": lambda: tache(.0315, .010, .8), "walrus": lambda: tache(.035, .018, .6),
            "soul": lambda: S(.005 - a) * S(lip_b - z) * S(z - lip_b + .009),
            "strap": lambda: S(self.jawline(np.degrees(np.arcsin(np.clip(a / self.W(z), 0, 1)))) + .009 - z) * S(z - 1.535),
        }
        if kind in m:
            r = m[kind]()
            if kind == "strap":
                r = np.maximum(r, S(a - .0725 * self.g["width"]) * S(1.66 - z))
            return r
        if kind in ("goatee", "wispy"):
            ch = S(np.interp(z, [1.54, 1.575, 1.60, 1.61], [.018, .023, .029, .029]) - a) * S(1.603 - z) * off_lips
            ch = ch * (1 - .8 * S(self.mw * .86 - a) * S(z - self.mz + .018) * S(a - .005))
            return np.maximum(ch, tache(.029, .02))
        full = S(cheek - z) * off_lips
        return np.maximum(full, tache(.031, .02))

    # ---- the mesh
    def build(self, B, rect, white=(1, 1, 1)):
        g = self.g
        We = float(self.W(self.ez))
        t0 = math.degrees(math.asin((self.ex - self.ew) / We))
        t1 = math.degrees(math.asin(min(.95, (self.ex + self.ew) / We)))
        half = [t0 * .34, t0 * .68, t0] + [t0 + (t1 - t0) * k for k in (.25, .5, .75)] + [t1] + T_COLS_SIDE
        ts = [0] + half + [180] + [-t for t in half[::-1]]
        self.ts = ts
        ez, mz, nb, tz = self.ez, self.mz, self.nb, self.tz
        rows = ["in", "under", "jaw", self.chin_z + .012, mz - .0185, "lb", "lm", "ln", "um", "ut", nb - .001, nb + .0055, tz + .001,
                (tz + ez) / 2 + .001, ez - .0125, "L", "M", "U", "C", self.bz - .005, self.bz + .003, 1.711, 1.733, 1.752, 1.769,
                1.780, 1.786]
        R = len(rows)
        self.rows = R

        def row_z(r, t):
            a = abs(t)
            jz = float(self.jawline(t))
            v = rows[r]
            x = float(self.x_of(a, 1.60))
            zl = float(self.mouth_line(min(x, self.mw * 1.15)))
            q = max(0.0, 1 - (x / self.mw) ** 2)
            if v == "in":
                return jz + .004
            if v == "under":
                return jz - .001 - .010 * g["dbl"] * max(0, math.cos(math.radians(a)))
            if v == "jaw":
                return jz
            z = {"lb": zl - max(self.ll * q ** .6, .0030) - .0004, "lm": zl - max(self.ll * .5 * q ** .6, .0016), "ln": zl,
                 "um": zl + max(self.ul * .5 * q ** .6, .0016), "ut": zl + max(self.ul * q ** .6, .0030) + .0004}.get(v)
            if z is None and isinstance(v, str):
                xe = float(self.x_of(a, ez))
                up, lo, e = (float(k) for k in self.lids(xe))
                mid = ez + g["tilt"] * .001 * e
                over = max(0.0, (abs(xe - self.ex) - self.ew) / .012)
                gap = .0012 + .0035 * min(1, over)
                up, lo = max(up, mid + gap), min(lo, mid - gap)
                z = {"L": lo, "M": (up + lo) / 2, "U": up, "C": up + .0042}[v]
            elif z is None:
                z = v
            if z < ez - .013 and r > 2:                                     # squeeze the lower rows up to the jawline
                hi = ez - .0125
                z = jz + (z - self.chin_z) * (hi - jz) / (hi - self.chin_z)
            return z

        # which row each row merges into, by how far round the head it is
        def merge(r, t):
            a = abs(t)
            if a >= 100:
                keep = [0, 2, 4, 10, 14, 18, 20, 21, 22, 23, 24, 25, 26]
            elif a >= 56:
                keep = [0, 1, 2, 4, 7, 10, 12, 14, 16, 18, 20, 21, 22, 23, 24, 25, 26]
            else:
                return r
            return min(keep, key=lambda k: (abs(k - r), k))
        s = HeadSurface(rect)
        s.yc = self.yc
        ids, tz_ = {}, {}
        for r in range(R):
            for j, t in enumerate(ts):
                if merge(r, t) != r:
                    continue
                z = row_z(r, t)
                if r < 2:
                    p = self.point(t, max(row_z(2, t), 1.545))
                    k = .80 if r == 1 else .52
                    p = Vector((p.x * k, self.yc + .010 + (p.y - self.yc - .010) * k, z))
                    uvz = 1.541 if r == 1 else 1.530
                else:
                    p = self.point(t, z)
                    uvz = z
                    a = abs(p.x)
                    if rows[r] in ("L", "M", "U", "C") and abs(t) < 60:
                        e = min(1.0, abs(a - self.ex) / self.ew)
                        k = 1 - e ** 3
                        p.y -= {"L": .0022, "M": .0016, "U": .0032, "C": .0012 + .0022 * g["hood"]}[rows[r]] * k
                ids[r, j] = B.ring([p], "head")[0]
                tz_[ids[r, j]] = (t, uvz)
        n = len(ts)
        self.faces = []

        def uv(vi, tref):
            t, z = tz_[vi]
            u = float(t_to_u(t))
            if abs(t) == 180:
                u = 0.0 if tref < 0 else 1.0
            x, y = s.px(u, s.v_of_z(z))
            return (x / TK.SIZE, 1 - y / TK.SIZE)
        for r in range(R - 1):
            for j in range(n):
                k = (j + 1) % n
                q = [ids[merge(r, ts[j]), j], ids[merge(r, ts[k]), k], ids[merge(r + 1, ts[k]), k], ids[merge(r + 1, ts[j]), j]]
                q = [v for i, v in enumerate(q) if v not in q[:i]]
                if len(q) < 3:
                    continue
                tref = ts[j] if abs(ts[j]) != 180 else ts[k]
                self.faces.append((len(B.faces), [tz_[v] for v in q]))
                B.face(q, white, uv=[uv(v, tref) for v in q])
        top = [ids[merge(R - 1, t), j] for j, t in enumerate(ts)]
        self.faces.append((len(B.faces), [(0, 1.786)]))
        B.face(top, white, uv=[uv(v, 1) for v in top])
        self.surface = s
        return s

    def ears(self, B, colour, size=1.0):
        """An ear each side: the rim standing out, the bowl set in."""
        dk = mix(colour, (.45, .14, .10), .26)
        for sx in (1, -1):
            W = float(self.W(1.65))
            c = Vector((sx * (W - .0035), self.yc + .010, 1.6495))
            prof = [(90, .033), (45, .0315), (5, .027), (-40, .024), (-80, .0295), (-120, .022), (180, .015), (130, .024)]
            back, rim, bowl = [], [], []
            for deg, r in prof:
                a = math.radians(deg)
                dy, dz = r * math.cos(a) * .74 * size, r * math.sin(a) * size
                flare = (.0145 if -30 < deg < 100 else .009) if deg not in (180, 130, -120) else .0055
                lean = .15 * dz
                back.append(c + Vector((0, dy * .72, dz * .8)))
                rim.append(c + Vector((sx * flare * size, dy + lean + .003, dz)))
                bowl.append(c + Vector((sx * flare * .55 * size, dy * .62 + lean * .6 + .001, dz * .64)))
            rings = [back, rim, bowl]
            ids = [B.ring(q, "head") for q in rings]
            for i in range(2):
                for j in range(8):
                    k = (j + 1) % 8
                    B.face((ids[i][j], ids[i][k], ids[i + 1][k], ids[i + 1][j]), colour if i == 0 else mix(colour, dk, .25))
            B.face(ids[2], dk)

    def hide(self, B, covered):
        """Drop the head faces every corner of which `covered(t, z)`."""
        gone = {i for i, c in self.faces if all(covered(t, z) for t, z in c)}
        for name in ("faces", "cols", "uvs"):
            lst = getattr(B, name)
            lst[:] = [v for i, v in enumerate(lst) if i not in gone]
        self.faces = []
        return len(gone)


# ---- painting -----------------------------------------------------------------------------------------

def _noise(shape, cell, seed):
    rng = np.random.default_rng(seed)
    h, w = shape
    gy, gx = np.arange(h) / cell[0], np.arange(w) / cell[1]
    g = rng.random((int(gy[-1]) + 2, int(gx[-1]) + 2)) * 2 - 1
    iy, ix = gy.astype(int), gx.astype(int)
    fy, fx = (gy - iy)[:, None], (gx - ix)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = g[iy][:, ix] * (1 - fx) + g[iy][:, ix + 1] * fx
    b = g[iy + 1][:, ix] * (1 - fx) + g[iy + 1][:, ix + 1] * fx
    return a * (1 - fy) + b * fy


def paint(cv, head, c):
    """Paint the face. c: colours (skin, shade, iris, lash, brow, lip, sclera) and `marks` (freckles, scars, make-up:
    [(name, args...)]), `seed`."""
    g, s = head.g, head.surface
    x0, y0, x1, y1 = (int(v) for v in s.rect)
    M = TK.MARGIN
    u = np.clip((np.arange(x0, x1) + .5 - x0 - M) / (x1 - x0 - 2 * M), 0, 1)
    v = np.clip((np.arange(y0, y1) + .5 - y0 - M) / (y1 - y0 - 2 * M), 0, 1)
    T = np.sign(u - .5) * np.interp(np.abs(u - .5), _TM[1], _TM[0])
    Zc = np.interp(1 - v, _ZM[1], _ZM[0])
    T, Z = np.meshgrid(T, Zc)
    X = head.W(Z) * np.sin(np.radians(T))
    A = np.abs(X)
    front = (np.abs(T) < 92).astype(float)
    P = np.empty(T.shape + (3,))
    skin, shade = np.array(c["skin"], float), np.array(c["shade"], float)
    P[:] = skin
    lum = float(skin.mean())
    seed = c.get("seed", 1)

    def put(m, col, alpha=1.0):
        a = (np.clip(m, 0, 1) * alpha * front)[..., None]
        P[:] = P * (1 - a) + np.asarray(col, float) * a

    def edge(d, soft=.0006):
        return np.clip(d / soft + .5, 0, 1)

    def stroke(pts, w, col, alpha, soft=.0007):
        put(edge(w / 2 - _line(A, Z, pts), soft), col, alpha)

    # skin: grain, blotches, warmer cheeks and nose, a paler forehead
    P *= (1 + .018 * _noise(T.shape, (1.3, 1.3), seed) + .022 * _noise(T.shape, (13, 17), seed + 1))[..., None]
    red = np.array([.78, .30, .24]) if lum > .5 else np.array([.55, .22, .14])
    blush = np.array(c["blush"]) if c.get("blush") else mix(skin, red, .55)
    put(_g2(A, Z, .040, 1.636, .016, .015), blush, g["blush"])
    put(_g2(A, Z, 0, head.tz, .012, .010), mix(skin, red, .5), .35)
    put(_g2(A, Z, 0, 1.72, .05, .025), light(tuple(skin), .12), .35)
    # the sculpt's own hollows and heights, as soft shading
    gx = np.linspace(-.09, .09, 181)
    gz = np.linspace(1.53, 1.79, 261)
    GX, GZ = np.meshgrid(gx, gz)
    D = head.relief(GX, GZ) - head.beard_mask(GX, GZ) * head.beard_thick()

    def blur(a, r):
        k = np.ones(2 * r + 1) / (2 * r + 1)
        for _ in range(2):
            a = np.apply_along_axis(lambda q: np.convolve(np.pad(q, r, "edge"), k, "valid"), 0, a)
            a = np.apply_along_axis(lambda q: np.convolve(np.pad(q, r, "edge"), k, "valid"), 1, a)
        return a
    cav = blur(D, 5) - blur(D, 1)
    ix = np.clip((X - gx[0]) / .001, 0, 180).round().astype(int)
    iz = np.clip((Z - gz[0]) / .001, 0, 260).round().astype(int)
    cav = cav[iz, ix] * _smooth(Z, head.jawline(T) + .001, head.jawline(T) + .012)
    put(cav / .0036, dark(tuple(shade), .06), .40)
    put(-cav / .0035, light(tuple(skin), .25), .30)
    put(_smooth(A, .050, .074) * _smooth(Z, 1.70, 1.64), shade, .30)                     # the face turning away
    under = np.clip((head.jawline(T) - .0005 - Z) / .010, 0, 1)
    P[:] = P * (1 - under[..., None] * .45) + shade * .82 * under[..., None] * .45

    # tired, lined, weathered
    ez = head.ez
    put(_g2(A, Z, head.ex - .002, ez - .0095, .013, .0045), mix(shade, (.35, .15, .28), .45), .22 + .5 * g["bags"])
    stroke([(head.ex - .010, ez - .0100), (head.ex, ez - .0135), (head.ex + .010, ez - .0115)], .0010, dark(shade, .1), .65 * g["bags"])
    stroke([(.0180 * g["nw"] ** .5, head.nb + .006), (.0265, (head.nb + head.mz) / 2 + .002), (head.mw + .0075, head.mz - .002)],
           .0014, dark(tuple(shade), .18), min(.9, 1.0 * g["nl"] ** 1.3), soft=.0016)
    if g["nl"] > .5:
        stroke([(head.mw + .003, head.mz - .005), (head.mw + .006, head.mz - .020)], .0012, dark(shade, .15), .8 * (g["nl"] - .3))
    for dz in (-.004, 0, .0045):
        stroke([(head.ex + head.ew + .004, ez + dz * .4), (head.ex + head.ew + .013, ez + dz * 1.7)], .0008, dark(shade, .15), .75 * g["crows"])
    for k, z in enumerate((1.706, 1.716, 1.726)):
        stroke([(0, z), (.018, z + .0016), (.036, z - .0014)], .0009, dark(shade, .1), .75 * g["lines"] * (1 - .15 * k))
    stroke([(.0042, head.bz - .006), (.0052, head.bz + .005)], .0010, dark(shade, .2), .8 * g["frown"])

    marks = {m[0]: m[1:] for m in c.get("marks", [])}
    if "ruddy" in marks or "sunburn" in marks:
        k = marks.get("ruddy", marks.get("sunburn"))[0]
        put(_g2(A, Z, .036, 1.634, .022, .018) + _g2(A, Z, 0, head.tz + .004, .014, .017), (.80, .36, .30), min(.6, k) * .75)
    rng = np.random.default_rng(seed + 9)

    def spots(n, xr, zr, r, col, alpha):
        for _ in range(n):
            cx, cz = rng.choice((-1, 1)) * rng.uniform(*xr), rng.uniform(*zr)
            put(edge(rng.uniform(.6, 1.2) * r - np.hypot(X - cx, Z - cz), .0009), col, alpha * rng.uniform(.5, 1))
    if c.get("freckles"):
        spots(70, (.002, .056), (1.622, 1.662), .0010, c["freckles"], .75)
        spots(22, (0, .045), (1.70, 1.728), .0009, c["freckles"], .4)
    if "sunspots" in marks:
        spots(26, (.018, .065), (1.60, 1.73), .0017, mix(skin, (.42, .22, .08), .4), .55)
    if "acne" in marks:
        spots(46, (.030, .056), (1.605, 1.640), .0010, dark(shade, .1), .5)
    if "capillaries" in marks:
        spots(16, (0, .013), (head.nb + .003, head.tz + .012), .0009, (.62, .18, .17), .6)
    if "mole" in marks:
        mx, mz_ = marks["mole"]
        put(edge(.0014 - np.hypot(X - mx, Z - mz_)), (.16, .08, .05), .9)
    if "eyeshadow" in marks:
        col, al = marks["eyeshadow"][0], (marks["eyeshadow"] + (.5,))[1]
        up, lo, e = head.lids(A)
        put(edge(Z - up + .0005) * edge(up + .010 - Z, .006) * edge(head.ew * 1.15 - np.abs(A - head.ex), .004), col, al)

    # stubble and beards
    hair = np.array(c.get("beard_col") or c["brow"], float)
    kind = g["beard"]
    if kind:
        m = _smooth(np.abs(T), 88, 76) * head.beard_mask(X, Z, .0045 if kind in ("stubble", "shadow", "beard", "full") else .0022)
        grain = _noise(T.shape, (3.2, 1.1), seed + 3) * .6 + _noise(T.shape, (1, 1), seed + 4) * .5
        grain = grain * (1 - .6 * _smooth(np.abs(T), 40, 55))
        if kind in ("stubble", "shadow", "wispy"):
            al = {"stubble": .50, "shadow": .24, "wispy": .42}[kind]
            put(m, mix(skin, hair, .55), al)
            put(m * (grain > .25), hair, al * .9)
        else:
            put(m, hair, .95)
            put(m * np.clip(grain, 0, 1), light(tuple(hair), .28), .55)
            put(m * np.clip(-grain, 0, 1), dark(tuple(hair), .5), .6)
            if g["beard_grey"]:
                gn = _noise(T.shape, (4, 1.1), seed + 6) * (1 - .3 * _smooth(np.abs(T), 40, 55))
                put(m * np.clip((gn - 1 + g["beard_grey"] * 1.9) * 2, 0, 1), (.70, .67, .63), .62)

    # mouth: two lips with their own shapes, the line between, a shine on the lower one
    q = np.clip(A / head.mw, 0, 1)
    zl = head.mouth_line(X)
    bow = 1 - g["bow"] * .22 * np.exp(-(A / .0032) ** 2) + g["bow"] * .10 * np.exp(-((A - .0065) / .0045) ** 2)
    top = zl + head.ul * np.clip(1 - q ** 1.7, 0, 1) ** .8 * bow
    bot = zl - head.ll * np.clip(1 - q ** 2.6, 0, 1) ** .75
    lip = np.array(c["lip"], float)
    la, inside = g["lip_a"], edge(head.mw - A, .002)
    put(edge(top - Z, .0011) * edge(Z - zl) * inside, dark(tuple(lip), .17), la)
    put(edge(zl - Z) * edge(Z - bot, .0011) * inside, lip, la)
    if "lipliner" in marks:
        for zz in (top, bot):
            put(edge(.0008 - np.abs(Z - zz)) * inside, marks["lipliner"][0], .75)
    put(_g2(A, Z, .004, head.mz - head.ll * .5, .008, .0015), light(tuple(lip), .55), .55 if "gloss" in marks else .22)
    if g["teeth"]:
        gap = g["teeth"] * .001 * np.clip(1 - (A / (head.mw * .85)) ** 2, 0, 1) ** .5
        put(edge(gap - np.abs(Z - zl + .0004)) * edge(head.mw * .85 - A), (.90, .87, .80), .95)
        put(edge(.0005 - np.abs(Z - zl - gap)) * inside, dark(tuple(lip), .65), .8)
        put(edge(.0005 - np.abs(Z - zl + gap)) * inside, dark(tuple(lip), .55), .7)
    else:
        put(edge(.00095 - np.abs(Z - zl), .0008) * edge(head.mw + .001 - A, .003), dark(tuple(lip), .68), .92)
    put(_g2(A, Z, head.mw + .001, head.mz + g["smile"] * .002, .0028, .0024), dark(tuple(shade), .3), .55)

    # nose: nostrils, the crease round the wing, the shadow under it
    nw = g["nw"]
    put(_g2(A, Z, 0, head.nb - .0015, .012 * nw, .0030), dark(tuple(shade), .10), .38)
    put(edge(1 - ((A - .0070 * nw) / .0034) ** 2 - ((Z - head.nb - .0010) / .0015) ** 2, .7), dark(tuple(shade), .66), .85)
    stroke([(.0172 * nw, head.nb + .001), (.0186 * nw, head.nb + .006), (.0165 * nw, head.nb + .0105)], .0012, dark(tuple(shade), .25), .55, .0012)
    put(_g2(X, Z, .0015, head.tz + .002, .0040, .0036), light(tuple(skin), .45), .38)
    put(_g2(X, Z, .0010, (head.tz + ez) / 2 + .004, .0022, .010), light(tuple(skin), .35), .25)

    # eyes
    up, lo, e = head.lids(A)
    inn = np.abs(A - head.ex) < head.ew
    put(edge(Z - up) * edge(up + .0075 - Z, .003) * edge(head.ew * 1.08 - np.abs(A - head.ex), .003),
        mix(shade, (.45, .22, .20), .25), .38)
    ball = edge(up - Z) * edge(Z - lo) * inn
    sclera = np.array(c["sclera"], float) * (.93 if lum > .4 else .90)
    put(ball, sclera)
    put(ball * np.clip(np.abs(e) - .55, 0, 1) * 1.6, (.72, .42, .38), .45)
    ic, iz_ = head.ex - .0003, ez + g["tilt"] * .0001 + .0006
    ir = g["iris_r"] * .001
    r = np.hypot(A - ic, Z - iz_)
    iris = np.array(c["iris"], float)
    put(ball * edge(ir - r, .0008), dark(tuple(iris), .5))
    put(ball * edge(ir * .82 - r, .0014), iris)
    put(ball * edge(ir * .8 - r, .001) * np.clip((iz_ - Z) / ir + .25, 0, 1), light(tuple(iris), .38), .7)
    put(ball * edge(ir * .43 - r, .0006), (.02, .015, .015))
    put(ball * np.clip(1 - (up - Z) / .0034, 0, 1), (.10, .06, .06), .55)                 # the lid's shadow on the eye
    for sx in (1, -1):
        put(ball * edge(.00125 - np.hypot(X - sx * ic + .0018, Z - iz_ - .0021), .0009), (1, 1, 1), .95)
    lash = np.array(c["lash"], float)
    thick = .0011 + .0011 * g["lash"]
    span = edge(head.ew * 1.03 - np.abs(A - head.ex), .0015)
    put(edge(thick - np.abs(Z - up - thick * .4), .0008) * span * (.72 + .28 * np.clip(e + .6, 0, 1)), lash, .95)
    put(edge(.0006 - np.abs(Z - lo + .0004), .0009) * span, mix(lash, shade, .45), .50 + .3 * g["lash"])
    if g["lash"] > .6:
        ox, oz = head.ex + head.ew, ez + g["tilt"] * .001
        stroke([(ox - .002, oz + .001), (ox + .0040, oz + .0042)], .0015, lash, .9)
    if not g["mono"]:
        cz = up + .0036 - .0022 * g["hood"]
        put(edge(.0006 - np.abs(Z - cz), .0009) * edge(head.ew * .90 - np.abs(A - head.ex - .002), .005), dark(tuple(shade), .3), .62)
    else:
        put(edge(.0005 - np.abs(Z - up - .0032), .0012) * edge(head.ew * .6 - np.abs(A - head.ex - .004), .006), dark(tuple(shade), .2), .3)
    if "liner" in marks:
        put(edge(.0014 - np.abs(Z - up - .0008), .0008) * span, marks["liner"][0], .95)
        put(edge(.0009 - np.abs(Z - lo + .0003), .0008) * span, marks["liner"][0], .8)
        ox, oz = head.ex + head.ew, ez + g["tilt"] * .001
        stroke([(ox - .003, oz + .001), (ox + .0065, oz + .0060)], .0018, marks["liner"][0], .95)

    # brows: a tapered band of hairs
    b0, b1 = g["b0"] * .001, g["b1"] * .001
    k = np.clip((A - b0) / (b1 - b0), 0, 1)
    cz = head.bz + g["btilt"] * .001 * (k - .3) * 2 + g["arch"] * .001 * np.clip(1 - ((k - .62) / .62) ** 2, -1, 1)
    half = g["bt"] * .0005 * np.interp(k, [0, .12, .5, 1], [.72, 1.0, .95, .22])
    hairs = np.clip(.78 + .5 * _noise(T.shape, (2.2, 1.0), seed + 5), 0, 1)
    band = edge(half - np.abs(Z - cz), .0016) * edge(A - b0, .003) * edge(b1 - A, .002)
    if "scar_brow" in marks:
        sx = marks["scar_brow"][0]
        band = band * (1 - edge(.0013 - _seg(X * sx, Z, (.036, head.bz + .008), (.0315, head.bz - .008))[0]))
        put(edge(.0009 - _seg(X * sx, Z, (.037, head.bz + .010), (.0305, head.bz - .010))[0]), light(tuple(skin), .22), .8)
    put(band * hairs, c["brow"], .93)
    if "unibrow" in marks:
        put(_g2(A, Z, 0, head.bz - .001, .010, .0022) * hairs, c["brow"], .5)
    if "scar" in marks:
        a, b = marks["scar"]
        put(edge(.0009 - _seg(X, Z, a, b)[0]), mix(skin, (.95, .72, .68), .55), .85)
        put(edge(.0006 - np.abs(_seg(X, Z, a, b)[0] - .0013)), shade, .5)
    cv.px[y0:y1, x0:x1] = np.clip(P, 0, 1)
    head.grid = (T, Z, X)


def neck_tone(cv, s, skin, shade):
    """A neck like the jaw it meets: shaded under the chin, two soft tendons, the hollow of the throat."""
    cv.rect(s.rect, skin)
    cv.noise(s.rect, .025, cell=3, seed=6)
    x0, y0, x1, y1 = s.rect
    for k in range(int(y1 - y0)):
        a = max(0.0, 1 - k / ((y1 - y0) * .62))
        cv.rect((x0, y0 + k, x1, y0 + k + 1), dark(shade, .18), .62 * a)
    for sd in (-1, 1):
        x, _ = s.px(.5 + sd * .085, 0)
        cv.line(x + sd * 4, y0, x - sd * 1, y1, 2.0, shade, .32, within=s.rect)
    x, y = s.px(.5, .95)
    cv.ellipse(x, y, s.w * .05, s.h * .14, dark(shade, .1), .5, soft=1.0, within=s.rect)


# ---- hair ---------------------------------------------------------------------------------------------

# The hairline: its height at each angle round the head (0 front, 90 over the ear, 180 the nape). None: it hangs to
# the hair's bottom edge.
HAIRLINES = {
    "short": [(0, 1.735), (12, 1.738), (28, 1.742), (41, 1.735), (50, 1.722), (57, 1.702), (63, 1.682), (69, 1.655), (75, 1.648),
              (80, 1.660), (88, 1.678), (100, 1.674), (110, 1.645), (125, 1.616), (180, 1.602)],
    "widow": [(0, 1.727), (8, 1.734), (20, 1.741), (34, 1.741), (44, 1.734), (51, 1.722), (57, 1.702), (63, 1.682), (69, 1.655), (75, 1.648),
              (80, 1.660), (88, 1.678), (100, 1.674), (110, 1.645), (125, 1.616), (180, 1.602)],
    "low": [(0, 1.727), (20, 1.728), (36, 1.726), (46, 1.722), (52, 1.706), (58, 1.690), (64, 1.668), (70, 1.645), (76, 1.642),
            (81, 1.660), (88, 1.678), (100, 1.674), (110, 1.645), (125, 1.616), (180, 1.602)],
    "sharp": [(0, 1.732), (20, 1.733), (40, 1.733), (49, 1.730), (52, 1.712), (56, 1.697), (63, 1.688), (67, 1.650), (74, 1.645),
              (80, 1.660), (88, 1.678), (100, 1.674), (110, 1.645), (125, 1.620), (180, 1.608)],
    "receding": [(0, 1.743), (10, 1.746), (22, 1.759), (34, 1.764), (44, 1.754), (52, 1.732), (58, 1.712), (64, 1.686), (69, 1.655),
                 (75, 1.648), (80, 1.660), (88, 1.678), (100, 1.674), (110, 1.645), (125, 1.616), (180, 1.602)],
    "sleek": [(0, 1.742), (16, 1.745), (31, 1.742), (42, 1.730), (51, 1.713), (58, 1.699), (66, 1.688), (74, 1.676), (84, 1.676),
              (96, 1.668), (108, 1.642), (125, 1.616), (180, 1.602)],
    "pixie": [(0, 1.731), (18, 1.732), (34, 1.728), (44, 1.722), (52, 1.704), (59, 1.682), (65, 1.652), (71, 1.640), (78, 1.652),
              (88, 1.672), (100, 1.662), (110, 1.632), (125, 1.606), (180, 1.590)],
    "face": [(0, 1.740), (14, 1.739), (28, 1.731), (38, 1.722), (46, 1.703), (51, 1.682), (55, 1.655), (58, None), (180, None)],
    "bob": [(0, 1.738), (16, 1.737), (30, 1.729), (40, 1.719), (47, 1.699), (52, 1.675), (56, 1.650), (59, None), (180, None)],
}
CAP_TS = [0, 9, 18, 28, 37, 45, 52, 58, 64, 70, 77, 88, 102, 120, 140, 160]


def hairline(name, bottom):
    pts = [(t, bottom if z is None else z) for t, z in HAIRLINES[name]]
    ts, zs = zip(*pts)
    return lambda t: float(np.interp(abs(((t + 180) % 360) - 180), ts, zs))


def hair_cap(f, head, line, colour, lift=.014, side=.010, back=None, front=None, bottom=1.60, top_cut=None, flat=None, curls=0.0,
             fade=None, part=None, clump=.0022, flare=0.0, rag=0.0, rect=None, seed=1, sweep=0.0, wave=0.0, volume=1.0, fringe=None, locks=None):
    """Hair grown from the hairline up over the crown. Returns (its Surface, covered(t, z)).

    lift, side, back, front: how far it stands off the skull. fade: below this height it's clipped to the skin.
    part: degrees of a parting. flat: a flat top. top_cut: stop there (a hat covers the rest). sweep: pushed up and
    over at the front (m). curls / wave: lumps, and waves down long hair (m).
    fringe: the height a fringe hangs to over the forehead.
    locks: long hair in curls: dict(wave = the length of one curl (m), sway = how far a lock swings (degrees), depth = the
    furrows between locks (m), coil = how far each curl bulges (m), tendrils = loose curls each side of the face)."""
    back = side if back is None else back
    front = side if front is None else front
    ze0 = hairline(line, bottom)
    fz = float(fringe) if fringe else None

    def ze(t):
        a, z = abs(((t + 180) % 360) - 180), ze0(t)
        return z if fz is None or a > 52 else min(z, fz + max(0.0, a - 40) / 12 * (ze0(52) - fz) + .004 * math.sin(t * .9))
    long_ = line in ("face", "bob")
    rng = np.random.default_rng(seed)
    side_ts = CAP_TS
    if locks:                                                   # from the face back: a crest, a furrow, a crest...
        side_ts = [0, 12, 24, 36, 46] + [57 + 10.25 * k for k in range(12)]
    ts = side_ts + [180] + [-t for t in side_ts[:0:-1]]
    zc = 1.786 + lift
    zcut = top_cut or 9
    low = min(ze(t) for t in ts)
    rows = [zc] + [1.70 + (zc - 1.70) * math.sin(math.radians(a)) for a in (74, 60, 47, 35, 24, 13)]
    if flat:
        rows = [zc, zc - .003, zc - .010, zc - .028, 1.768, 1.750, 1.735, 1.72]
    lowest = [1.704 if not fz or fz > 1.704 else fz, 1.688, 1.670, 1.650, 1.628, 1.602] if not long_ else [1.70, 1.678, 1.65, 1.62]
    z = lowest[-1]
    if long_:
        n = max(1, round((z - low) / (.036 if not locks else locks["wave"] / 3.3)))
        lowest += [z + (low - z) * k / n for k in range(1, n + 1)]
    rows = [z for z in rows + lowest if z <= zcut + 1e-6 and z >= low - .012]
    if top_cut:
        rows = [top_cut] + [z for z in rows if z < top_cut - .006]
    n = len(ts)
    swirl = rng.uniform(-1, 1, (len(rows), n))
    lump = np.array([((-1) ** j) * .6 + rng.uniform(-.6, .6) for j in range(n)])

    if locks:
        crest = [round((abs(t) - 57) / 10.25) % 2 == 0 if abs(t) >= 57 else abs(t) in (12, 36) for t in ts]
        ph = [0.0] * n
        for j in range(n):
            ph[j] = 1.1 * math.sin(j * 1.9 + seed) + 1.6 * math.sin(j * .43 + seed)
        for j in range(n):
            if not crest[j]:
                ph[j] = (ph[j - 1] + ph[(j + 1) % n]) / 2
        drop_ = [rng.uniform(.45, 1.0) for _ in range(n)]

        def turn(j, z):
            return 2 * math.pi * (1.70 - z) / locks["wave"] + ph[j]

    def full(t, z):
        s, c = math.sin(math.radians(t)), math.cos(math.radians(t))
        k = 1.0
        if z > 1.70:
            q = (z - 1.70) / (zc - 1.70)
            k = max(.10, (1 - q ** 2) ** .5) if not flat else max(.62, (1 - q ** 7) ** (1 / 3))
        zp = min(z, 1.705) if z > 1.62 or not long_ else 1.62
        W = max(float(head.W(max(zp, 1.60))), float(head.W(1.648)) if long_ and z < 1.648 else 0)
        F = float(np.interp(max(zp, 1.6), _Z, _F)) if zp < 1.70 else .0935
        Bk = float(np.interp(max(zp, 1.6), _Z, _B))
        drop = max(0.0, 1.62 - z)
        o = side + flare * drop
        a = (W + o) * k
        b = ((F + front) if c > 0 else (Bk + back + flare * drop)) * k
        if c > 0:
            z = z + sweep * max(0, c) ** 2 * max(0.0, k - .25)
        return Vector((a * s, head.yc - b * c, z))
    surf = TK.Surface(rect, [t_to_u(0)], [0, 1], zs=[max(rows), min(rows)])
    span = rows[0] - rows[-1] or 1

    idv = {}

    def vert(i, j):
        """The vertex for row i, column j; rows below the hairline sit on it."""
        t = ts[j]
        e = ze(t)
        z = max(rows[i], e)
        key = (j, i if rows[i] >= e else "e")
        if key in idv:
            return idv[key]
        h = z - e
        ramp = min(1.0, .06 + h / .016) if h < .016 else 1.0
        a = abs(t)
        p = full(t, z)
        if locks and a >= 57:                                   # the lock swings, and its curls bulge
            q = float(_smooth(z, 1.735, 1.66))
            sg = -1 if t < 0 or t == -180 else 1
            p = full(t + locks["sway"] * q * math.sin(turn(j, z)) * (sg if a < 180 else 0), z)
            rad = Vector((p.x, p.y - head.yc, 0)).normalized()
            p += rad * ((locks["depth"] if crest[j] else -locks["depth"]) * (.25 + .75 * q)
                        + locks["coil"] * q * math.cos(turn(j, z)) * (1 if crest[j] else .3))
        elif locks and rows[i] >= e:                            # the front lifts and rolls away from the face
            q = float(_smooth(h, 0, .02)) * (1 - float(_smooth(z, zc - .012, zc)))
            p += Vector((p.x, p.y - head.yc, 0)).normalized() * q * (.0035 if crest[j] else -.0045)
        if long_:
            ramp = max(ramp if a < 57 else 0, float(_smooth(a, 50, 70)) * .92 + .08, float(_smooth(z, 1.685, 1.72)) if a >= 52 else 0)
        else:
            ramp = ramp if a < 95 else min(1.0, .25 + h / .030)
        if fz and a < 48:                                       # a fringe stands off the forehead
            ramp = max(ramp, .55 * (1 - a / 60))
        if fade and z < fade:
            ramp *= max(.12, 1 - (fade - z) / .035)
        if top_cut:
            ramp = min(ramp, .55)
        sk = head.point(t, max(z, 1.60) if not long_ else max(z, 1.605), out=.0016, relief=z < 1.7)
        if z > 1.77:
            sk = Vector((p.x * .8, head.yc + (p.y - head.yc) * .8, min(z, 1.788)))
        sk.z = z if z < 1.77 else sk.z
        p = sk.lerp(p, ramp * (volume if h < .03 else 1))
        rad = Vector((p.x, p.y - head.yc, 0))
        if rad.length > .01:
            rad.normalize()
            am = lump[j] * clump * ramp + swirl[min(i, len(rows) - 1), j] * curls * min(1, h / .01 if a < 57 else 1)
            am += wave * math.sin(z * 95 + abs(t) * .05) * ramp
            if part is not None and z > 1.735:
                am -= .006 * math.exp(-(((t - part + 180) % 360 - 180) / 9) ** 2)
            p += rad * am
            if curls:
                p.z += swirl[min(i, len(rows) - 1), (j * 7 + 3) % n] * curls * .5
        if locks and i >= len(rows) - 2 and a >= 57:            # each lock ends in a point of its own
            e_ = i - len(rows) + 2
            p.z -= rag * (drop_[j] if crest[j] else -.45) * (.35 + .65 * e_)
            if crest[j] and e_:
                p -= rad * .012
        elif rag and rows[i] == rows[-1] and long_:
            p.z -= rag * (.5 + .5 * lump[j]) * (1 if a > 57 else 0)
        tag = "hair" if z < 1.6 else "head"
        idv[key] = f.B.ring([p], tag)[0]
        return idv[key]

    def row_v(i, j):
        return min(rows[0], max(rows[i], ze(ts[j])))

    def uv2(i, j, tref):
        t = ts[j]
        u = (t + 180) / 360 if not (t == 180 and tref < 0) else 0.0
        x, y = surf.px(u, (rows[0] - row_v(i, j)) / span)
        return (x / TK.SIZE, 1 - y / TK.SIZE)
    for i in range(len(rows) - 1):
        for j in range(n):
            k = (j + 1) % n
            q = [(i, j), (i, k), (i + 1, k), (i + 1, j)]
            vs = [vert(*c) for c in q]
            keep = [m for m in range(4) if vs[m] not in vs[:m]]
            if len(keep) < 3:
                continue
            tref = ts[j] if ts[j] != 180 else ts[k]
            f.B.face([vs[m] for m in keep], (1, 1, 1), uv=[uv2(*q[m], tref) for m in keep])
    if not top_cut:
        f.B.face([vert(0, j) for j in range(n)][::-1], (1, 1, 1), uv=[uv2(1, j, 1) for j in range(n)][::-1])
    if long_:                                                   # turned under at the ends, and lined behind the face
        dk = dark(colour, .55)
        col = [j for j in range(n) if abs(ts[j]) >= 57]
        last = len(rows) - 1
        inner = {}
        for j in col:
            p = f.B.verts[vert(last, j)]
            inner[j] = f.B.ring([Vector((p.x * .62, head.yc + .008 + (p.y - head.yc - .008) * .62, p.z + .016))], "hair")[0]
        for a, b in zip(col, col[1:]):
            f.B.face([vert(last, a), vert(last, b), inner[b], inner[a]], dk)
        for j, sx in ((col[0], 1), (col[-1], -1)):
            strip = [i for i in range(len(rows)) if rows[i] < 1.63]
            deep = [f.B.ring([Vector((sx * .040, head.yc + .035, rows[i]))], "hair")[0] for i in strip]
            for m in range(len(strip) - 1):
                q = [vert(strip[m], j), vert(strip[m + 1], j), deep[m + 1], deep[m]]
                f.B.face(q if q[0] != q[1] else q[1:], dk)

    for k in range(locks.get("tendrils", 0) if locks else 0):    # loose curls beside the face
        for sg in (1, -1):
            t0, z0, L = (53 + 9 * k) * sg, 1.716 - .01 * k, .160 - .035 * k + .012 * sg
            rings = []
            for i in range(9):
                q = i / 8
                w = turn(0, 0) + sg * .6 + k * 1.7 + q * L / locks["wave"] * 2 * math.pi
                c = head.point(t0 + 5 * q * sg, z0 - L * q, out=.002, relief=False).lerp(full(t0 + 5 * q * sg, z0 - L * q), .45)
                out = Vector((c.x, c.y - head.yc, 0)).normalized()
                r = .0085 * math.sin(math.pi * min(1, .22 + q * .78)) ** .6 + .0012
                c += out * (-.006 + .010 * min(1, q * 5) + .006 * math.cos(w) * min(1, q * 4)) + Vector((-out.y, out.x, 0)) * .007 * math.sin(w) * min(1, q * 4)
                rings.append([c + out * (r * math.cos(b)) + Vector((-out.y, out.x, 0)) * (r * math.sin(b)) for b in (0, 1.5708, 3.1416, 4.7124)])
            s2 = TK.Surface(rect, [.62, .66, .70, .66], [.30 + .60 * i / 8 for i in range(9)])
            f.B.loft_tex(rings, "head", s2, cap1=dark(colour, .5))

    def covered(t, z):
        a = abs(t)
        if long_ and a > 62:
            return z > 1.60
        return z > ze0(t) + (.012 if a < 60 else .016) and not (fade and z < fade + .004)
    surf.at = full
    surf.locks = locks and dict(locks, ts=[t for t in ts], ph=ph)
    surf.ze, surf.scalp_ze, surf.rows, surf.long_ = ze, ze0, rows, long_
    return surf, covered


def paint_hair(cv, head, s, col, dk, lt, seed=51, curl=0.0, shine=False, grey=0.0, grey_col=(.78, .76, .73), fade=None, fade_col=None,
               skin=None, part=None, thin=0.0, temples=None, density=1.0, lines=False, swept=False):
    """Strands from the crown down (or swept back from the face), darker at the roots and the ends, a sheen round
    the crown; clipped sides fade into the skin; and the scalp and hairline painted to match on the head."""
    x0, y0, x1, y1 = (int(v) for v in s.rect)
    h, w = y1 - y0, x1 - x0
    v = (np.arange(h) + .5) / h
    Z = np.interp(v, [0, 1], [s.rows[0], s.rows[-1]])[:, None] * np.ones((1, w))
    U = ((np.arange(w) + .5) / w)[None] * np.ones((h, 1))
    T = U * 360 - 180
    P = np.empty((h, w, 3))
    P[:] = col
    if s.locks:                                                  # strands that swing across each lock as it curls
        sw = np.sin(2 * math.pi * (1.70 - Z) / s.locks["wave"]) * 3.0 * _smooth(Z, 1.74, 1.68)
        wide = np.concatenate([_noise((h, w), (40, 1.6), seed) + .7 * _noise((h, w), (50, 4.0), seed + 1)] * 3, 1)
        cx = (np.arange(w)[None] + sw + w).round().astype(int)
        n1 = np.take_along_axis(wide, cx, 1)
    elif curl:
        n1 = .75 * (_noise((h, w), (2.6, 2.4), seed) + .8 * _noise((h, w), (1.5, 1.4), seed + 1)) + .35 * _noise((h, w), (12, 9), seed + 2)
    elif swept:                                                  # combed back: strands run round the head
        n1 = _noise((h, w), (1.5, 26), seed) + .8 * _noise((h, w), (3.6, 40), seed + 1)
    else:
        n1 = _noise((h, w), (34, 1.5), seed) + .8 * _noise((h, w), (60, 4.5), seed + 1)
    for m, c, a in ((np.clip(-n1, 0, 1), dk, .85 if not curl else .6), (np.clip(n1 - .1, 0, 1), lt, .62)):
        a = (m * a * density)[..., None].clip(0, 1)
        P[:] = P * (1 - a) + np.asarray(c, float) * a
    ze = np.interp(np.abs(T), np.arange(0, 181, 3), [s.ze(t) for t in range(0, 181, 3)])
    root = np.clip(1 - (Z - ze) / .012, 0, 1) if not s.long_ else np.clip(1 - (Z - ze) / .03, 0, 1) * .7
    P *= (1 - .35 * root)[..., None]
    if s.locks:                                                  # curls: dark between the locks, light on each bulge
        L = s.locks
        order = np.argsort(L["ts"])
        tj = np.array(L["ts"])[order]
        pj = np.interp(T, tj, np.array(L["ph"])[order])
        at = (np.abs(T) - 57) / 20.5
        x = 2 * (at - np.round(at))                              # -1..1 across a lock
        q = .30 * _smooth(Z, 1.782, 1.755) + .70 * _smooth(Z, 1.750, 1.68)
        turn = 2 * math.pi * (1.70 - Z) / L["wave"] + pj + 1.5 * x + .5 * n1
        lit = np.clip(np.cos(turn), 0, 1) ** 1.5 * (1 - x ** 2) * q
        shade = np.clip(np.clip(-np.cos(turn), 0, 1) * .55 * q + np.abs(x) ** 3 * (.12 + .73 * q), 0, 1)
        P[:] = P * (1 - .62 * shade[..., None]) + np.asarray(dk) * .30 * shade[..., None]
        P[:] = P * (1 - .55 * lit[..., None]) + np.asarray(light(lt, .22)) * .55 * lit[..., None]
    if shine or not curl:
        g = np.exp(-((Z - 1.765 - .004 * n1) / .009) ** 2) * (.42 if shine else .16)
        P[:] = P * (1 - g[..., None]) + np.asarray(light(lt, .35)) * g[..., None]
    if part is not None:
        d = np.exp(-((((T - part + 180) % 360) - 180) / 2.6) ** 2) * _smooth(Z, 1.738, 1.75)
        P[:] = P * (1 - .6 * d[..., None]) + np.asarray(mix(dk, skin, .12) if skin else dk) * .6 * d[..., None]
    if grey:
        gn = _noise((h, w), (26, 1.2), seed + 7) if not curl else _noise((h, w), (2.4, 2.4), seed + 7)
        side = .55 + .45 * _smooth(np.abs(T), 40, 80) * _smooth(Z, 1.75, 1.70)
        m = np.clip((gn + grey * 1.25 * side - .62) * 1.5, 0, 1)[..., None] * (.40 if curl else .62)
        P[:] = P * (1 - m) + np.asarray(grey_col) * m
    if temples is not None:
        m = (_smooth(Z, 1.745, 1.70) * (np.abs(T) < 125) * (np.abs(T) > 48) * np.clip(_noise((h, w), (14, 1.2), seed + 8) + .55, 0, 1) * .85)[..., None]
        P[:] = P * (1 - m) + np.asarray(temples) * m
    if thin and skin:
        m = (np.clip(_noise((h, w), (20, 1.3), seed + 9) + thin - .45, 0, 1) * _smooth(Z, 1.745, 1.775) * .7)[..., None]
        P[:] = P * (1 - m) + np.asarray(skin) * m
    if fade:
        fc = np.asarray(fade_col if fade_col is not None else mix(col, skin, .55))
        m = np.clip((fade - Z) / .055, 0, 1) * .92
        m = np.clip(m + .16 * _noise((h, w), (1, 1), seed + 5) * (m > 0), 0, 1)[..., None]
        P[:] = P * (1 - m) + fc * m
        if lines:
            for tt in (78, -78):
                d = np.abs(Z - 1.705 - .0006 * (np.abs(T) - 78))
                m = ((d < .0016) * (np.abs(T - tt) < 22))[..., None] * .9
                P[:] = P * (1 - m) + fc * m
    cv.px[y0:y1, x0:x1] = np.clip(P, 0, 1)
    # the scalp under it, with a soft, broken hairline
    T, Z, X = head.grid
    zz = np.interp(np.abs(T), np.arange(0, 181), [s.scalp_ze(t) for t in range(181)])
    if s.long_:
        zz = np.where(np.abs(T) > 57, 1.55, zz)
    n = _noise(T.shape, (3, 1.0), seed + 11) * .0035
    m = np.clip((Z - zz + .0022 + n) / .0030, 0, 1)
    if fade:
        near = np.clip((fade - Z) / .055, 0, 1) * (np.abs(T) > 50)
    else:
        near = np.zeros_like(m)
    base = np.asarray(mix(col, dk, .35))
    tone = base * (1 - near[..., None] * .8) + np.asarray(fade_col if fade_col is not None else base) * near[..., None] * .8
    a = (m * (.93 - .25 * near))[..., None]
    hx0, hy0, hx1, hy1 = (int(q) for q in head.surface.rect)
    px = cv.px[hy0:hy1, hx0:hx1]
    px[:] = px * (1 - a) + tone * a


# ---- hands ----------------------------------------------------------------------------------------------

def hand(f, s, colour, size=1.0, tips=None, nails=None):
    """A relaxed hand: a palm, four fingers a little curled, a thumb. Same reach as the old mitten."""
    W, Tp = f.head_of(f"hand_{s}"), f.tail_of(f"hand_{s}")
    d = (Tp - W).normalized()
    fwd = Vector((0, -1, 0))
    fwd = (fwd - fwd.dot(d) * d).normalized()                    # towards the thumb
    nrm = d.cross(fwd).normalized()                             # out of the back of the hand
    if nrm.z < 0:
        nrm = -nrm
    tag, dk = f"hand_{s}", dark(mix(colour, (.5, .1, .05), .10), .14)
    tip = tips or colour
    k = size

    def ring(c, w, t, n=8):
        out = []
        for j in range(n):
            a = 2 * math.pi * j / n
            ca, sa = math.cos(a), math.sin(a)
            out.append(c + fwd * (w * math.copysign(abs(ca) ** .8, ca)) + nrm * (t * math.copysign(abs(sa) ** .8, sa)))
        return out
    rows = [(-.022, .027, .020, 0), (.010, .031, .0175, .001), (.040, .040, .0155, .0025), (.066, .0415, .0135, .002)]
    f.B.loft([ring(W + d * a * k + fwd * o * k, w * k, t * k) for a, w, t, o in rows], tag, lambda i, j: colour, cap1=dk)
    for i, (off, ln, r) in enumerate(((.030, .054, .0092), (.0102, .061, .0096), (-.0098, .056, .0092), (-.0292, .043, .0082))):
        base = W + d * .062 * k + fwd * off * k
        curl = .22 + .07 * i
        path, p, dr = [], base, d
        for q, m in enumerate((0, .46, .54)):
            p = p + dr * ln * m * k
            path.append((p, r * k * (1, .92, .66)[q], dr))
            dr = (dr - nrm * (curl * (1.3, 1.6, 0)[q])).normalized()
        rings = []
        for p, rr, dr in path:
            up = dr.cross(fwd).normalized()
            rings.append([p + fwd * rr, p + up * rr * .95, p - fwd * rr, p - up * rr * .95])
        f.B.loft(rings, tag, lambda a, b: tip if tips and a == 1 else (dk if b in (0, 2) and a == 0 else colour), cap1=nails or tip)
    b0 = W + d * .014 * k + fwd * .024 * k - nrm * .003 * k
    b1 = b0 + (d * .027 + fwd * .021 - nrm * .004) * k
    b2 = b1 + (d * .027 + fwd * .006 - nrm * .005) * k
    rings = []
    for p, r, dr in ((b0, .0145, b1 - b0), (b1, .0108, b2 - b0), (b2, .0075, b2 - b1)):
        dr = dr.normalized()
        u = dr.cross(nrm).normalized()
        v = dr.cross(u)
        rings.append([p + (u * math.cos(a) + v * math.sin(a)) * r * k for a in (2 * math.pi * j / 5 for j in range(5))])
    f.B.loft(rings, tag, lambda a, b: tip if tips and a == 1 else colour, cap1=nails or tip)


# ---- cloth ----------------------------------------------------------------------------------------------

def crumple(rings, amps, seed):
    """Folds in a loft: each ring's points pushed in and out along the ring's own radius, amps[i] metres at ring i."""
    rng = np.random.default_rng(seed)
    n = len(rings[0])
    ph = rng.uniform(0, 6.28, 3)
    for i, (ring, amp) in enumerate(zip(rings, amps)):
        if not amp:
            continue
        c = sum((Vector(p) for p in ring), Vector()) / n
        for j, p in enumerate(ring):
            a = 2 * math.pi * j / n
            k = .55 * math.sin(3 * a + ph[0] + i * 1.7) + .35 * math.sin(5 * a + ph[1] - i * 2.3) + rng.uniform(-.35, .35)
            v = p - c
            if v.length > 1e-4:
                ring[j] = p + v.normalized() * amp * k
    return rings


def cloth_shade(cv, rect, seed, amount=.10, bends=()):
    """Soft folds over a garment's rectangle: slanting light and dark, deeper creases at the bends (v, strength)."""
    x0, y0, x1, y1 = (int(v) for v in rect)
    h, w = y1 - y0, x1 - x0
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    big = _noise((h + w, w + 1), (15, 34), seed)
    iy = np.clip((yy + (xx * .35 if seed % 2 else (w - xx) * .35)).astype(int), 0, h + w - 1)
    m = big[iy, xx.astype(int)]
    fine = _noise((h + w, w + 1), (6, 22), seed + 1)[iy, xx.astype(int)]
    f = m * .75 + fine * .35
    for v, k in bends:
        g = np.exp(-((yy / h - v) / .055) ** 2)
        f = f + g * k * (fine * 1.6 - .35)
    f *= np.clip(np.sin(np.pi * (xx + .5) / w) * 2.5, 0, 1)
    px = cv.px[y0:y1, x0:x1]
    px *= (1 + amount * np.clip(f, -1.6, 1.1))[..., None]


def finish_cloth(cv, layout):
    cloth_shade(cv, layout["torso"], 21, .11, ((.42, .6), (.93, .5)))
    cloth_shade(cv, layout["sleeve"], 22, .11, ((.49, 1.3), (.93, .8), (.12, .5)))
    cloth_shade(cv, layout["leg"], 23, .10, ((.07, .8), (.53, 1.2), (.92, .9)))
