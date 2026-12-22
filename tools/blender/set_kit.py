"""Midnight Shift: the set kit (Blender 5.3): how every premade building, prop and tile dressing after the diner and the
gas station is made (docs/ASSET_BUDGET.md). building_kit.py underneath; this adds

  Set        a mesh drawn in the game's own axes: metres, x to the right, y up, z to the front, with a stack of
             transforms (`with s.at(x, y, z, ry=..)`), so furniture can be dressed into a building and the other way round;
  the solids, soft shapes, cloth, lettering, siding, roofs, windows, doors, trees, rocks, cars.. to build with;
  building() and piece(), which register what the make_set_*.py scripts make, and run(), which bakes and exports it:
             a building to public/models/props/<file>.glb (as the diner), a pack of pieces to one .glb, a mesh a kind.

Pieces take the place of the code-built props of the same name (src/render/props.js), so they keep those footprints: back
to -z, front to +z, standing on y = 0. What glows is drawn in the same mesh (src/render/pieceModels.js).
"""

import contextlib
import json
import math
import os
import subprocess
import sys
import time

import bpy
from mathutils import Euler, Matrix, Vector, geometry, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import building_kit as kit  # noqa: E402
import gltf_settings  # noqa: E402
from building_kit import FONT, G, P, R, Mesh, jit, mix, mul, rgb  # noqa: E402

TAU = math.tau

FONT.update({
    "J": (.5, [[(.5, 1), (.5, .18), (.36, 0), (.14, 0), (0, .16)]]),
    "Q": (.62, [[(.16, 0), (0, .18), (0, .82), (.16, 1), (.46, 1), (.62, .82), (.62, .18), (.46, 0), (.16, 0)], [(.36, .28), (.64, -.06)]]),
    "X": (.58, [[(0, 0), (.58, 1)], [(0, 1), (.58, 0)]]),
    "Z": (.56, [[(0, 1), (.56, 1), (0, 0), (.56, 0)]]),
    "0": (.56, [[(.16, 0), (0, .18), (0, .82), (.16, 1), (.4, 1), (.56, .82), (.56, .18), (.4, 0), (.16, 0)]]),
    "3": (.56, [[(0, .86), (.14, 1), (.42, 1), (.54, .86), (.54, .64), (.42, .53), (.2, .53)], [(.42, .53), (.56, .4), (.56, .14), (.42, 0), (.14, 0), (0, .14)]]),
    "6": (.56, [[(.5, 1), (.16, .9), (0, .6), (0, .14), (.14, 0), (.42, 0), (.56, .14), (.56, .4), (.42, .54), (.14, .54), (0, .42)]]),
    "7": (.54, [[(0, 1), (.54, 1), (.16, 0)]]),
    "8": (.56, [[(.14, .53), (0, .66), (0, .86), (.14, 1), (.42, 1), (.56, .86), (.56, .66), (.42, .53), (.14, .53), (0, .4), (0, .14), (.14, 0), (.42, 0), (.56, .14), (.56, .4), (.42, .53)]]),
    "-": (.3, [[(0, .48), (.3, .48)]]), "'": (.08, [[(.04, 1), (.04, .8)]]), "!": (.08, [[(.04, 1), (.04, .3)], [(.04, .1), (.04, 0)]]),
    "?": (.5, [[(0, .84), (.14, 1), (.38, 1), (.5, .84), (.5, .64), (.25, .46), (.25, .3)], [(.25, .1), (.25, 0)]]),
    "+": (.5, [[(0, .5), (.5, .5)], [(.25, .75), (.25, .25)]]), "$": (.56, [[(.56, .86), (.42, 1), (.14, 1), (0, .86), (0, .64), (.14, .53), (.42, .47), (.56, .36), (.56, .14), (.42, 0), (.14, 0), (0, .14)], [(.28, 1.1), (.28, -.1)]]),
    "&": (.66, [[(.66, 0), (.12, .72), (.12, .9), (.24, 1), (.38, 1), (.46, .88), (.46, .74), (0, .34), (0, .12), (.14, 0), (.36, 0), (.62, .38)]]),
    ":": (.08, [[(.04, .22), (.04, .32)], [(.04, .66), (.04, .76)]]), "/": (.4, [[(0, 0), (.4, 1)]]), "%": (.3, [[(0, 0), (.3, 1)]]), ",": (.08, [[(.05, .08), (0, -.12)]]),
})

# The town's colours: old paint, damp wood, sodium light. (Anything may also be given as "#rrggbb".)
P.update({k: rgb(v) for k, v in dict(
    oak="#8a6238", oak2="#6d4a28", walnut="#54361f", walnut2="#3d2616", pine="#a88352", pine2="#8a693e", grey="#7d776b", grey2="#5f5a50",
    log="#6b4c31", log2="#4f3724", bark="#4a3626", bark2="#35271c", cut="#b48a58", moss="#53663a", moss2="#3c4d2b", fir="#24402c",
    fir2="#1a3023", fern="#4b6a34", fern2="#364f28", stone="#7f7b72", stone2="#625f58", rock="#5b5a55", rock2="#444440", iron="#2c2e31",
    iron2="#3f4347", brass="#a98238", brass2="#7a5b25", copper="#8d5533", cloth="#8b8472", linen="#cfc8b4", linen2="#aea690",
    rose="#8f4148", wine="#5f2329", navy="#2a3a55", sage="#7d8a6b", olive="#5c6040", mustard="#b08b35", brown="#5b4230", leather="#6b3f27",
    porcelain="#d8d8cf", tile="#c4c8c0", mint="#8fb3a0", skin="#c79a78", bone="#cfc3a2", blood="#4a1412", blood2="#33100e", ash="#2b2826",
    char="#171514", dirt="#4a3c2c", dirt2="#382d21", gravel="#6d685e", sand="#a3946f", sand2="#897a58", straw="#b09a5a", hay="#a08848",
    cardboard="#9a7a50", cardboard2="#7d623f", soot="#1f1d1c", shake="#5b5142", shake2="#463e33", slate="#3a3e44", slate2="#2c3035",
    plaster="#b8ae98", barn="#7e2f25", barn2="#5f231c", clap="#c9c5b6", clap2="#a7a394", purple="#4d3b5a", orange="#b8622a", pink="#c07a86",
    ink="#1c1a18", white2="#cfccc0", block3="#6b675d", sea="#5d7f86", rope="#a08a5c", net="#5f7566", plastic="#d5d3ca", screen="#1b2a2c").items()})
G.update({k: rgb(v) for k, v in dict(
    lamp="#ffd694", window="#e0a24c", window2="#a8692c", window3="#6a3c18", tv="#9fc4e8", green="#58ff8c", tube="#e6f4ff", ember="#ff6a22",
    ember2="#c23a10", flame="#ffc860", violet="#c060ff", magenta="#ff48c8", blue="#58a0ff", yellow="#ffe060", dimblue="#31445c", fridge="#cfe9ee").items()})


def C(c):
    """A colour: a palette name, '#rrggbb', or itself."""
    if isinstance(c, str):
        return rgb(c) if c[0] == "#" else P[c]
    return c


def glow(name, k=1.0):
    return mul(G[name], k)


def shade(c, k):
    return mul(C(c), k)


def seed(name):
    """Every piece starts from its own seed, so changing one never changes the next."""
    R.seed("midnight:" + name)


class Set:
    """Drawing in the game's axes (x right, y up, z front). Rotations in degrees, turned x, then z, then y."""

    def __init__(self):
        self.M = Mesh()
        self.stack = [Matrix()]
        self.lamps = []
        self.halos = []

    # -- placing ---------------------------------------------------------------------------------
    @contextlib.contextmanager
    def at(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
        sc = s if isinstance(s, (tuple, list)) else (s, s, s)
        self.stack.append(self.stack[-1] @ Matrix.Translation((x, y, z)) @ _rot(rx, ry, rz) @ Matrix.Diagonal((*sc, 1)))
        try:
            yield self
        finally:
            self.stack.pop()

    def P(self, p):
        q = self.stack[-1] @ Vector(p)
        return (q.z, q.x, q.y)

    def face(self, pts, col, kind=None):
        c = C(col)
        if self.stack[-1].determinant() < 0:
            pts = list(pts)[::-1]
        self.M.face([self.P(p) for p in pts], c, kind)

    def lamp(self, x, y, z, hue="warm", k=1.0, reach=3.0):
        """Light a lit thing throws on what's near it (baked)."""
        hue = {"warm": (1.0, .75, .4), "cool": (.75, .92, 1.0), "red": (1.0, .3, .2), "green": (.45, 1.0, .6), "pink": (1.0, .35, .75), "blue": (.45, .65, 1.0), "ember": (1.0, .45, .15)}.get(hue, hue)
        self.lamps.append((self.P((x, y, z)), hue, k, reach))

    def halo(self, x, y, z, hex_, size=4, k=.3, flame=False):
        """A soft glow in the air there (metres across, strength), flickering if it's a flame: drawn by render/landmarks.js
        from the file's extras."""
        a, b, c = self.P((x, y, z))
        self.halos.append([hex_, size, k, [round(b, 2), round(c, 2), round(a, 2)], int(flame)])

    def tris(self):
        return self.M.tris()

    # -- whole buildings ---------------------------------------------------------------------------
    def wall(self, side, w, d, y=0):
        """One wall of a w x d house: x runs along it from 0, it faces the front. side: f k l r."""
        at = {"f": (-w / 2, d / 2, 0), "r": (w / 2, d / 2, 90), "k": (w / 2, -d / 2, 180), "l": (-w / 2, -d / 2, -90)}[side]
        return self.at(at[0], y, at[1], ry=at[2])

    def gabled(self, W, D, y, rise, col, rows=5, cols=9, kind="shingle", trim="clap", moss=0, gone=.03, rust=.4, under="soot", t=.14):
        """A gable roof W x D (its overhang included), its ridge along x, eaves at y."""
        a, b = W / 2, D / 2
        for s in (1, -1):
            q = ((-a * s, y, b * s), (a * s, y, b * s), (a * s, y + rise, 0), (-a * s, y + rise, 0))
            if kind == "shingle":
                self.roof(*q, rows, cols, col, moss=moss, gone=gone)
            else:
                self.tinroof(*q, cols, col, rust=rust)
            self.face([(-a * s, y - t, b * s), (a * s, y - t, b * s), (a * s, y, b * s), (-a * s, y, b * s)], C(trim))
            self.face([(a * s, y - t, b * s), (-a * s, y - t, b * s), (-a * s, y + rise - t, 0), (a * s, y + rise - t, 0)], C(under), "flat")
            for e in (1, -1):                                              # bargeboards
                q = [(e * a, y - t, b * s), (e * a, y - t + rise, 0), (e * a, y + rise, 0), (e * a, y, b * s)]
                self.face(q if e * s < 0 else q[::-1], mul(C(trim), .95))
        self.bar((-a, y + rise + .01, 0), (a, y + rise + .01, 0), .16, mul(C(col), .8), .07)

    def flatroof(self, W, D, y, col="#3c3b3a", para=.45, trim="grey2", ac=1, junk=True):
        """A flat, tarred roof behind a parapet: patches, ponding, an air conditioner, vents."""
        nx, nz = max(2, round(W / 2)), max(2, round(D / 2))
        for i in range(nx):
            for k in range(nz):
                x0, x1, z0, z1 = -W / 2 + W * i / nx, -W / 2 + W * (i + 1) / nx, -D / 2 + D * k / nz, -D / 2 + D * (k + 1) / nz
                self.face([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], jit(C(col), .12))
        if para:
            for side, L in (("f", W), ("k", W), ("l", D), ("r", D)):
                with self.wall(side, W, D, y):
                    self.box(L, para, .22, (L / 2, 0, -.11), jit(C(trim), .06), top=mul(C(trim), 1.15), skip="b")
        for i in range(ac):
            x, z = W * R.uniform(-.28, .28), D * R.uniform(-.26, .05)
            with self.at(x, y, z, ry=R.choice((0, 90))):
                self.box(1.5, .95, 1.1, (0, .12, 0), "#8d8f8a", j=.05)
                self.box(1.6, .12, 1.2, (0, 0, 0), "grey2")
                self.lathe((0, 1.07, 0), [(.42, 0), (.42, .06), (.34, .06), (.3, -.02)], "iron2", 10)
                for k in range(4):
                    self.panel(1.2, .05, (0, .3 + k * .17, .556), "#4a4c49")
                self.tube([(.75, .4, .2), (1.2, .4, .3), (1.25, .05, .4)], .05, "steel2", 4)
        if junk:
            for _ in range(2):
                self.cyl(.12, .12, .5, (W * R.uniform(-.4, .4), y, D * R.uniform(-.4, .4)), "steel2", 6, top="black")
            self.splat(W * .16, D * .13, (W * R.uniform(-.2, .25), y + .012, D * R.uniform(0, .25)), "#22282d", 9)
            for _ in range(3):
                x, z = W * R.uniform(-.4, .3), D * R.uniform(-.4, .4)
                self.ribbon([(x, z), (x + R.uniform(1, 2), z + R.uniform(-.6, .6))], .16, y + .02, "#1f1f20")
            with self.at(0, y, 0):
                self.leaves(8, W * .42, D * .42, .03)

    def recess(self, w, h, d, at, wall="#6b6458", floor="#5d5347", ceil="#3c3a36", back=None):
        """A room seen through an opening w x h in a wall facing the front, d deep: its inside only."""
        x, y, z = at
        a = w / 2
        self.face([(x - a, y, z - d), (x + a, y, z - d), (x + a, y + h, z - d), (x - a, y + h, z - d)], back or wall)
        self.face([(x - a, y, z), (x + a, y, z), (x + a, y, z - d), (x - a, y, z - d)], floor)
        self.face([(x - a, y + h, z - d), (x + a, y + h, z - d), (x + a, y + h, z), (x - a, y + h, z)], ceil)
        self.face([(x - a, y, z), (x - a, y, z - d), (x - a, y + h, z - d), (x - a, y + h, z)], shade(wall, .85))
        self.face([(x + a, y, z - d), (x + a, y, z), (x + a, y + h, z), (x + a, y + h, z - d)], shade(wall, .85))

    def mullions(self, w, h, at, n=3, col="steel2", t=.07, mid=None):
        """A shop window's frame."""
        x, y, z = at
        for k in range(n + 1):
            self.box(t, h, t, (x - w / 2 + w * k / n, y, z), col, skip="bt")
        for yy in (y, y + h - t, *((y + mid,) if mid else ())):
            self.box(w, t, t * 1.1, (x, yy, z), col, skip="lr")

    # -- solids ------------------------------------------------------------------------------------
    def box(self, w, h, d, at, col, rot=None, top=None, skip="b", taper=None, kind=None, j=0):
        """Standing on `at` (its base's middle). skip: b t f(ront) k(back) l r left out. taper: its top, as a share."""
        if rot:
            with self.at(*at, rx=rot[0], ry=rot[1], rz=rot[2]):
                return self.box(w, h, d, (0, 0, 0), col, None, top, skip, taper, kind, j)
        x, y, z = at
        tx, tz = taper if isinstance(taper, (tuple, list)) else (taper or 1, taper or 1)
        a, b, c, e = w / 2, d / 2, w / 2 * tx, d / 2 * tz
        B = [(x - a, y, z - b), (x + a, y, z - b), (x + a, y, z + b), (x - a, y, z + b)]
        T = [(x - c, y + h, z - e), (x + c, y + h, z - e), (x + c, y + h, z + e), (x - c, y + h, z + e)]
        q = {"b": B, "t": T[::-1], "f": [B[3], B[2], T[2], T[3]], "k": [B[1], B[0], T[0], T[1]], "r": [B[2], B[1], T[1], T[2]], "l": [B[0], B[3], T[3], T[0]]}
        col = C(col)
        for k, pts in q.items():
            if k not in skip:
                c0 = C(top) if (k == "t" and top is not None) else col
                self.face(pts, jit(c0, j) if j else c0, kind)

    def soft(self, w, h, d, at, col, b=.05, rot=None, kind=None, puff=0, skip=""):
        """A cushion: rounded corners and top edge, its top puffed up."""
        if rot:
            with self.at(*at, rx=rot[0], ry=rot[1], rz=rot[2]):
                return self.soft(w, h, d, (0, 0, 0), col, b, None, kind, puff, skip)
        x, y, z = at
        b = min(b, w * .45, d * .45, h * .6)
        def ring(i, yy):
            a, e = w / 2 - i, d / 2 - i
            return [(x - a + b, yy, z + e), (x + a - b, yy, z + e), (x + a, yy, z + e - b), (x + a, yy, z - e + b), (x + a - b, yy, z - e), (x - a + b, yy, z - e), (x - a, yy, z - e + b), (x - a, yy, z + e - b)]
        r0, r1, r2 = ring(b * .25, y), ring(0, y + h - b), ring(b * .8, y + h)
        for A, B in ((r0, r1), (r1, r2)):
            for k in range(8):
                j = (k + 1) % 8
                self.face([A[k], A[j], B[j], B[k]], col, kind)
        if "t" in skip:
            return
        if puff:
            m = (x, y + h + puff, z)
            for k in range(8):
                self.face([r2[k], r2[(k + 1) % 8], m], col, kind)
        else:
            self.face(r2, col, kind)

    def cyl(self, r0, r1, h, at, col, n=8, rot=None, caps="t", top=None, kind=None, j=0):
        """r0 at its base, r1 at its top. caps: which ends are closed (t, b)."""
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            A = [(math.sin(TAU * k / n) * r0, 0, math.cos(TAU * k / n) * r0) for k in range(n)]
            B = [(math.sin(TAU * k / n) * r1, h, math.cos(TAU * k / n) * r1) for k in range(n)]
            c = C(col)
            for k in range(n):
                q = (k + 1) % n
                self.face([A[k], A[q], B[q], B[k]], jit(c, j) if j else c, kind)
            if "t" in caps and r1 > .004:
                self.face(B, C(top) if top is not None else c, kind)
            if "b" in caps and r0 > .004:
                self.face(A[::-1], C(top) if top is not None else c, kind)

    def lathe(self, at, prof, col, n=8, rot=None, kind=None, top=True, sq=1.0):
        """prof: [(radius, height[, colour])]; sq squashes it front to back."""
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            rings = [[(math.sin(TAU * k / n) * e[0], e[1], math.cos(TAU * k / n) * e[0] * sq) for k in range(n)] for e in prof]
            for i in range(len(prof) - 1):
                c = prof[i][2] if len(prof[i]) > 2 else col
                for k in range(n):
                    q = (k + 1) % n
                    self.face([rings[i][k], rings[i][q], rings[i + 1][q], rings[i + 1][k]], c, kind)
            if top and prof[-1][0] > .004:
                self.face(rings[-1], prof[-1][2] if len(prof[-1]) > 2 else col, kind)

    def tube(self, path, r, col, n=5, r1=None, caps=False, closed=False, kind=None):
        self.M.tube([self.P(p) for p in path], r * self._scale(), C(col), n, kind, closed, caps, None if r1 is None else r1 * self._scale())

    def _scale(self):
        return abs(self.stack[-1].determinant()) ** (1 / 3)

    def bar(self, a, b, w, col, h=None, kind=None, caps=True, roll=0):
        """A square stick from a to b, w thick (h: the other way)."""
        h = h or w
        A, B = Vector(a), Vector(b)
        t = (B - A).normalized()
        up = Vector((0, 1, 0)) if abs(t.y) < .95 else Vector((0, 0, 1))
        u = t.cross(up).normalized()
        v = u.cross(t).normalized()
        if roll:
            q = Matrix.Rotation(math.radians(roll), 3, t)
            u, v = q @ u, q @ v
        c = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        ra = [A + u * x + v * y for x, y in c]
        rb = [B + u * x + v * y for x, y in c]
        for k in range(4):
            j = (k + 1) % 4
            self.face([ra[k], rb[k], rb[j], ra[j]], col, kind)
        if caps:
            self.face(ra, col, kind)
            self.face(rb[::-1], col, kind)

    def ball(self, r, at, col, s=(1, 1, 1), n=7, m=4, rough=0, kind=None, j=0, half=False, col2=None, rot=None):
        """A lumpy ball (rough: how lumpy; half: only its top half). col2: toward its underside."""
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            o = Vector((R.uniform(-9, 9), R.uniform(-9, 9), R.uniform(-9, 9)))
            def pt(i, k):
                a = (math.pi / 2 if half else math.pi) * i / m
                q = Vector((math.sin(a) * math.sin(TAU * (k + (i % 2) * .5) / n), math.cos(a), math.sin(a) * math.cos(TAU * (k + (i % 2) * .5) / n)))
                f = r * (1 + rough * noise.noise(q * 1.6 + o) * 1.8) if rough else r
                return (q.x * f * s[0], q.y * f * s[1], q.z * f * s[2])
            rings = [[pt(i, k) for k in range(n)] for i in range(1, m + (1 if half else 0))]
            c0, c1 = C(col), C(col2) if col2 is not None else C(col)
            col_at = lambda i: mix(c0, c1, i / max(1, len(rings)))
            top = pt(0, 0)
            for k in range(n):
                self.face([rings[0][k], rings[0][(k + 1) % n], top], jit(c0, j) if j else c0, kind)
            for i, (A, B) in enumerate(zip(rings, rings[1:])):
                e = i % 2                                             # rows are offset by half a step: two triangles, zigzag
                for k in range(n):
                    q = (k + 1) % n
                    c = col_at(i + 1)
                    if e == 0:                                         # A is row i+1 (odd: shifted)
                        self.face([A[k], B[k], B[q]], jit(c, j) if j else c, kind)
                        self.face([A[k], B[q], A[q]], jit(c, j) if j else c, kind)
                    else:
                        self.face([A[k], B[k], A[q]], jit(c, j) if j else c, kind)
                        self.face([A[q], B[k], B[q]], jit(c, j) if j else c, kind)
            if not half:
                bot = pt(m, 0)
                for k in range(n):
                    self.face([rings[-1][(k + 1) % n], rings[-1][k], bot], jit(c1, j) if j else c1, kind)

    def rock(self, r, at, col="rock", s=(1, .75, 1), n=7, m=4, moss=0, j=.12):
        """A boulder, sunk a little; moss: how much of its top is green."""
        before = len(self.M.f)
        self.ball(r, at, col, s, n, m, rough=.34, j=j)
        if moss:
            for i in range(before, len(self.M.f)):
                ids, c, k = self.M.f[i]
                nn = geometry.normal([self.M.v[q] for q in ids])
                t = max(0, min(1, (nn.z - .75 + moss * .6) * 2.2))
                if t > .1:
                    self.M.f[i] = (ids, mix(c, jit(P["moss"], .18), t), k)

    def prism(self, prof, z0, z1, col, cap=None, kind=None, caps="fk", skip=(), j=0):
        """A plan drawn from the front [(x, y)], anticlockwise, from z0 (back) to z1 (front)."""
        n = len(prof)
        for i in range(n):
            if i in skip:
                continue
            a, b = prof[i], prof[(i + 1) % n]
            self.face([(*a, z1), (*a, z0), (*b, z0), (*b, z1)], jit(C(col), j) if j else col, kind)
        c = cap if cap is not None else col
        tris = geometry.tessellate_polygon([[Vector((u, v, 0)) for u, v in prof]])
        for t in tris:
            a, b, e = (prof[i] for i in t)
            if (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]) < 0:
                b, e = e, b
            if "f" in caps:
                self.face([(*a, z1), (*b, z1), (*e, z1)], c, kind)
            if "k" in caps:
                self.face([(*a, z0), (*e, z0), (*b, z0)], c, kind)

    def side(self, prof, x0, x1, col, **k):
        """As prism, the plan drawn from the right side: [(z, y)] anticlockwise seen from +x with the front to the left:
        given simply as (z, y) anticlockwise in z, y; run from x0 to x1."""
        with self.at(0, 0, 0, ry=90):                                 # its z axis becomes x; its x axis becomes -z
            self.prism([(-z, y) for z, y in prof][::-1], x0, x1, col, **k)

    def grid(self, f, nu, nv, col, both=False, kind=None, j=0):
        """A sheet through f(u, v), u and v from 0 to 1; seen from the side where u goes right and v goes up. col: a
        colour or col(u, v)."""
        p = [[f(i / nu, k / nv) for k in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for k in range(nv):
                c = C(col((i + .5) / nu, (k + .5) / nv) if callable(col) else col)
                c = jit(c, j) if j else c
                q = [p[i][k], p[i + 1][k], p[i + 1][k + 1], p[i][k + 1]]
                self.face(q, c, kind)
                if both:
                    self.face(self._back(q), mul(c, .8), kind)

    def leaf(self, pts, col, kind="wire", both=True):
        """A thin thing seen from both sides."""
        self.face(pts, col, kind)
        if both:
            self.face(self._back(pts), mul(C(col), .85), kind)

    @staticmethod
    def _back(pts, by=.002):
        """The same face from behind, a hair off it (two faces on the same corners lose one another in the export)."""
        v = [Vector(p) for p in pts]
        n = geometry.normal(v) * by
        return [tuple(q - n) for q in v[::-1]]

    # -- flat things ---------------------------------------------------------------------------------
    def panel(self, w, h, at, col, rot=None, kind="flat"):
        """A flat rectangle facing the front, its middle at `at`."""
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            self.face([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], col, kind)

    def splat(self, rx, rz, at, col, n=9, rough=.25, kind="flat", ry=0):
        """A stain, a puddle, a scatter of dust, lying at height at[1]."""
        with self.at(*at, ry=ry):
            pts = []
            for k in range(n):
                q = R.uniform(1 - rough, 1 + rough * .5)
                pts.append((math.sin(TAU * k / n) * rx * q, 0, math.cos(TAU * k / n) * rz * q))
            self.face(pts, col, kind)

    def ribbon(self, pts, w, y, col, kind="flat"):
        """A strip on the ground through [(x, z)], w wide (one, or one a point)."""
        prev = None
        for i, (x, z) in enumerate(pts):
            a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
            L = math.dist(a, b) or 1
            nx, nz = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
            t = (w[i] if isinstance(w, (list, tuple)) else w) / 2
            cur = ((x + nx * t, y, z + nz * t), (x - nx * t, y, z - nz * t))
            if prev:
                self.face([prev[0], prev[1], cur[1], cur[0]], col, kind)
            prev = cur

    def crack(self, x, z, y, a, n=6, w=.05, col="crack", lim=None):
        pts = [(x, z)]
        a = math.radians(a)
        for _ in range(n):
            a += R.uniform(-.75, .75)
            L = R.uniform(.25, .6)
            x, z = x + math.cos(a) * L, z + math.sin(a) * L
            if lim:
                x, z = max(-lim[0], min(lim[0], x)), max(-lim[1], min(lim[1], z))
            pts.append((x, z))
        self.ribbon(pts, [w * 2 * (1 - k / len(pts)) + .012 for k in range(len(pts))], y, col)

    def text(self, t, h, at, col, w=.12, rot=None, neon=None, dead=(), gap=.22, fit=None, d=0.0, centre=True):
        """Lettering facing the front, its middle (across) and foot at `at`. w: a stroke's width, a share of the height.
        neon: the tube's radius. fit: squeezed to at most this wide."""
        t = t.upper()
        wide = kit.width(t, h, gap)
        k = min(1, fit / wide) if fit else 1
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            with self.at(0, 0, d, s=(k, 1, 1)):
                kit.write(self.M, lambda u, v, e=0.0: self.P((u, v, e)), t, 0, 0, h, C(col), w * h, 0, centre, "flat", gap, neon, dead)

    # -- small things ----------------------------------------------------------------------------------
    def papers(self, n, w, d, y=.012, col="paper", s=.12):
        for k in range(n):
            x, z, a = R.uniform(-w, w), R.uniform(-d, d), R.uniform(0, 360)
            with self.at(x, y + k * .004, z, ry=a):
                q = s * R.uniform(.8, 1.2)
                self.face([(-q, 0, q * 1.3), (q, 0, q * 1.3), (q, .01 * (k % 3), -q * 1.3), (-q, .01, -q * 1.3)], jit(C(col), .14), "flat")

    def shards(self, n, w, d, y=.014, col="#8fa3a8", s=.06):
        for _ in range(n):
            x, z, a, q = R.uniform(-w, w), R.uniform(-d, d), R.uniform(0, 6.3), s * R.uniform(.5, 1.3)
            self.face([(x + math.sin(a + k * 2.1) * q, y, z + math.cos(a + k * 2.1) * q * .7) for k in range(3)], jit(C(col), .25), "flat")

    def weeds(self, x, z, y=0, n=4, h=.4, col=None, lean=.2):
        """A tuft of dead grass: `n` blades."""
        for _ in range(n):
            a, hh, l_ = R.uniform(0, TAU), h * R.uniform(.5, 1.2), lean * R.uniform(.3, 1.2)
            c = jit(mix(P["weed2"], P["dead"], R.random()) if col is None else C(col), .2)
            bx, bz, w = x + math.cos(a) * .04, z + math.sin(a) * .04, .02 + h * .02
            tip = (bx + math.cos(a) * l_, y + hh, bz + math.sin(a) * l_)
            self.leaf([(bx - math.sin(a) * w, y, bz + math.cos(a) * w), (bx + math.sin(a) * w, y, bz - math.cos(a) * w), tip], c)

    def bottle(self, at, h=.26, col="green2", r=None, rot=None, n=6, label=None):
        r = r or h * .16
        self.lathe(at, [(r, 0, label or col), (r, h * .58), (r * .36, h * .8), (r * .34, h)] if n > 5 else [(r, 0, label or col), (r, h * .56), (r * .3, h)], col, n, rot)

    def books(self, x0, x1, y, z, hi=.26, d=.18, gaps=.12, cols=None, fall=True):
        """A shelf of books, spines to the front at z, between x0 and x1."""
        cols = cols or ("wine", "navy", "green2", "brown", "mustard", "leather", "grey2", "purple", "linen2", "teal", "barn2")
        x = x0
        while x < x1 - .025:
            if R.random() < gaps:
                x += R.uniform(.03, .14)
                continue
            w, h = R.uniform(.036, .078), hi * R.uniform(.68, 1)
            if x + w > x1:
                break
            c, dz = jit(C(R.choice(cols)), .16), R.uniform(0, .03)
            lean = R.uniform(6, 16) if fall and R.random() < .1 and x + w + h * .28 < x1 else 0
            with self.at(x + (h * math.sin(math.radians(lean)) if lean else 0), y, z - dz, rz=lean):
                self.face([(0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0)], c)
                self.face([(0, h, 0), (w, h, 0), (w, h, -d), (0, h, -d)], P["paper"])
                if R.random() < .5:
                    self.face([(w, 0, 0), (w, 0, -d), (w, h, -d), (w, h, 0)], mul(c, .8))
                if R.random() < .35:
                    self.panel(w * .7, h * .12, (w / 2, h * .74, .003), mul(c, 1.7) if sum(c) < 1.2 else mul(c, .5))
            x += w + (h * math.sin(math.radians(lean)) + .02 if lean else .002)

    def goods(self, x0, x1, y, z, hi=.28, cols=(), d=.2, kind="mix", gaps=.14, wmin=.1, wmax=.2):
        """A shelf of groceries: boxes and tins with a label each, some gone."""
        cols = cols or ("red", "blue", "mustard", "sage", "white", "orange", "teal", "cream", "wine")
        x = x0
        while x < x1 - wmin * .8:
            w = min(R.uniform(wmin, wmax), x1 - x)
            if R.random() < gaps:
                x += w
                continue
            h, c = hi * R.uniform(.55, 1), jit(C(R.choice(cols)), .12)
            can = kind == "cans" or (kind == "mix" and R.random() < .3)
            if can:
                r = min(w, .11) / 2
                hh = hi * R.uniform(.45, .62)
                self.lathe((x + r, y, z - r), [(r, 0, c), (r, hh)], P["steel2"], 6)
                x += r * 2 + .01
                continue
            self.box(w - .012, h, d, (x + w / 2, y, z - d / 2 - R.uniform(0, .03)), c, skip="bk")
            self.panel(w * .6, h * .34, (x + w / 2, y + h * R.uniform(.45, .65), z + .004), mix(c, P["cream"], .72))
            x += w

    def rope(self, a, b, sag, r, col, n=5, sides=3, kind="wire"):
        A, B = Vector(a), Vector(b)
        self.tube([tuple(A.lerp(B, k / n) - Vector((0, sag * 4 * (k / n) * (1 - k / n), 0))) for k in range(n + 1)], r, col, sides, kind=kind)

    def candle(self, at, h=.16, r=.025, lit=True, col="linen"):
        self.cyl(r * 1.1, r, h, at, col, 5)
        x, y, z = at
        if lit:
            self.lathe((x, y + h + .01, z), [(.002, 0), (.013, .018), (.009, .038), (.001, .07)], G["flame"], 4, kind="glow", top=False)
            self.lamp(x, y + h + .1, z, "warm", .7, .9)

    def crate(self, at, s=.5, h=None, col="pine", ry=0, open_=False, j=.14):
        """A slatted wooden crate."""
        h = h or s
        with self.at(*at, ry=ry):
            t = .025
            self.box(s - t * 2, h - .03, s - t * 2, (0, 0, 0), mul(C(col), .32 if open_ else .5), skip="b" + ("t" if open_ else ""))
            n = max(2, round(h / .16))
            for k in range(n):
                y0, hh = h * k / n + .008, h / n - .022
                for a in range(4):
                    with self.at(ry=a * 90):
                        self.box(s, hh, t, (0, y0, s / 2 - t / 2), jit(C(col), j), skip="bk")
            for a in range(4):
                with self.at(ry=a * 90):
                    self.box(.05, h, t, (s / 2 - .025, 0, s / 2 + .001), jit(mul(C(col), .85), j), skip="bkt")
            if not open_:
                for k in range(3):
                    self.box(s, .02, s / 3 - .015, (0, h - .012, -s / 3 + k * s / 3), jit(C(col), j), skip="b")

    def carton(self, w, h, d, at, ry=0, col="cardboard", open_=False, label=True):
        """A cardboard box, taped; or open, its flaps out."""
        with self.at(*at, ry=ry):
            c = jit(C(col), .12)
            self.box(w, h, d, (0, 0, 0), c, skip="b" + ("t" if open_ else ""))
            if open_:
                self.face([(-w / 2 + .01, h * .5, d / 2 - .01), (w / 2 - .01, h * .5, d / 2 - .01), (w / 2 - .01, h * .5, -d / 2 + .01), (-w / 2 + .01, h * .5, -d / 2 + .01)], mul(c, .35))
                for s in (1, -1):
                    self.leaf([(s * w / 2, h, d / 2)[:3], (s * w / 2, h, -d / 2), (s * (w / 2 + w * .3), h + .04, -d / 2 + .03), (s * (w / 2 + w * .3), h + .04, d / 2 - .03)][::s], mul(c, 1.1), None)
                    self.face([(s * (w / 2 - .008), h, s * -d / 2), (s * (w / 2 - .008), h, s * d / 2), (s * (w / 2 - .008), h * .5, s * d / 2), (s * (w / 2 - .008), h * .5, s * -d / 2)], mul(c, .5))
                    self.face([(-s * w / 2, h, s * (d / 2 - .008)), (-s * w / 2, h * .5, s * (d / 2 - .008)), (s * w / 2, h * .5, s * (d / 2 - .008)), (s * w / 2, h, s * (d / 2 - .008))][::-1], mul(c, .5))
            else:
                self.box(w + .004, .004, .06, (0, h, 0), mul(c, 1.35), skip="b", kind="flat")
            if label:
                self.panel(w * .4, h * .3, (w * .15, h * .55, d / 2 + .004), "paper")

    def legs(self, w, d, h, col, t=.05, foot=.7, inset=0, y=0):
        """Four tapering legs under a w x d top."""
        for sx in (-1, 1):
            for sz in (-1, 1):
                x, z = sx * (w / 2 - t / 2 - inset), sz * (d / 2 - t / 2 - inset)
                f = t * foot / 2
                B = [(x - f, y, z - f), (x + f, y, z - f), (x + f, y, z + f), (x - f, y, z + f)]
                T = [(x - t / 2, y + h, z - t / 2), (x + t / 2, y + h, z - t / 2), (x + t / 2, y + h, z + t / 2), (x - t / 2, y + h, z + t / 2)]
                for k in range(4):
                    j = (k + 1) % 4
                    self.face([B[j], B[k], T[k], T[j]], col)

    def chair(self, at=(0, 0, 0), ry=0, col="oak", seat=None, back=3, h=.45, w=.42, hb=.92, tilt=None):
        """A kitchen chair, facing the front."""
        with self.at(*at, ry=ry, rx=(tilt or (0, 0))[0], rz=(tilt or (0, 0))[1]):
            c = C(col)
            self.legs(w, w, h, mul(c, .85), .045, .7)
            self.box(w, .04, w, (0, h, 0), C(seat) if seat else c, skip="")
            for sx in (-1, 1):
                self.bar((sx * (w / 2 - .025), h + .03, -w / 2 + .03), (sx * (w / 2 - .025), hb, -w / 2 - .06), .04, c)
            self.box(w - .02, .11, .025, (0, hb - .11, -w / 2 - .05), c, rot=(-6, 0, 0), skip="")
            for k in range(back):
                x = (k - (back - 1) / 2) * (w - .1) / max(1, back)
                self.bar((x, h + .03, -w / 2 + .03), (x, hb - .1, -w / 2 - .045), .022, mul(c, .9), caps=False)

    def tyre(self, at, axis=(0, 1, 0), r=.33, w=.2, n=10, col="iron", hub=None):
        c = self.P(at)
        a = Vector(self.P(tuple(Vector(at) + Vector(axis)))) - Vector(c)
        kit.tyre(self.M, c, a, r * self._scale(), w * self._scale(), n, C(col))
        if hub:
            u = a.normalized().orthogonal().normalized()
            v = a.normalized().cross(u)
            for s in (1, -1):
                o = Vector(c) + a.normalized() * s * w * .32 * self._scale()
                self.M.face([tuple(o + (u * math.cos(TAU * k * s / n) + v * math.sin(TAU * k * s / n)) * r * .56 * self._scale()) for k in range(n)], C(hub))

    def crow(self, x, y, z, a=0):
        p = self.P((x, y, z))
        kit.crow(self.M, *p, math.radians(a))

    def bag(self, x, z, y=0, r=.4, col="bag"):
        p = self.P((x, y, z))
        kit.bag(self.M, p[0], p[1], r, p[2], col)

    # -- walls and what's in them --------------------------------------------------------------------------
    def siding(self, L, y0, y1, col, holes=(), board=.24, lap=.018, j=.07, worn=.1, bare="grey", gable=None):
        """Clapboards on a wall along x from 0 to L, facing the front at z = 0. holes: [(x0, x1, y0, y1)] left out.
        gable: g(y) -> (x from, x to) for boards cut to a roof's slope."""
        n = max(1, round((y1 - y0) / board))
        for r in range(n):
            a, b = y0 + (y1 - y0) * r / n, y0 + (y1 - y0) * (r + 1) / n
            lo, hi = gable(a) if gable else (0, L)
            lo2, hi2 = gable(b) if gable else (0, L)
            cut = [lo]
            step = R.uniform(1.6, 3.4)
            x = lo + step * R.uniform(.3, 1)
            while x < hi - .5:
                cut.append(x)
                x += R.uniform(1.6, 3.6)
            for h in holes:
                if h[2] < b - .02 and h[3] > a + .02:
                    cut += [e for e in h[:2] if lo < e < hi]
            cut = sorted(set(cut + [hi]))
            for u, v in zip(cut, cut[1:]):
                m = (u + v) / 2
                if v - u < .015 or any(h[0] - .01 <= m <= h[1] + .01 and h[2] < (a + b) / 2 < h[3] for h in holes):
                    continue
                c = jit(C(col), j)
                if R.random() < worn:
                    c = mix(c, C(bare), R.uniform(.35, .8))
                T = lambda q: lo2 + (hi2 - lo2) * (q - lo) / max(.01, hi - lo)
                self.face([(u, a, lap), (v, a, lap), (T(v), b, 0), (T(u), b, 0)], c)
                self.face([(u, a, 0), (v, a, 0), (v, a, lap), (u, a, lap)], mul(c, .35))

    def boards(self, L, y0, y1, col, holes=(), board=.3, j=.1, gap=.0, gable=None, worn=.08, bare="grey", batten=None):
        """Upright boards (barn siding); batten: strips of this width over the joints."""
        n = max(1, round(L / board))
        for k in range(n):
            a, b = L * k / n + gap / 2, L * (k + 1) / n - gap / 2
            m = (a + b) / 2
            ya, yb = (gable(a), gable(b)) if gable else (y1, y1)
            spans = [(y0, None)]
            for h in sorted((h for h in holes if h[0] < m < h[1]), key=lambda h: h[2]):
                s = spans.pop()
                if h[2] > s[0] + .02:
                    spans.append((s[0], h[2]))
                spans.append((h[3], None))
            for s0, s1 in spans:
                c = jit(C(col), j)
                if R.random() < worn:
                    c = mix(c, C(bare), R.uniform(.4, .9))
                if s1 is None and min(ya, yb) - s0 < .03:
                    continue
                self.face([(a, s0, 0), (b, s0, 0), (b, s1 or yb, 0), (a, s1 or ya, 0)], c)
                if batten and k and s1 is None:
                    self.box(batten, ya - s0, .025, (a, s0, .012), mul(c, .85), skip="btk")

    def corrugated(self, L, y0, y1, col, holes=(), pitch=.35, depth=.05, j=.05, rust=.3, gable=None):
        """Ribbed tin, streaked with rust."""
        n = max(2, round(L / pitch))
        for k in range(n):
            a, b = L * k / n, L * (k + 1) / n
            for q, (u, v, zu, zv) in enumerate(((a, (a + b) / 2, 0, depth), ((a + b) / 2, b, depth, 0))):
                m = (u + v) / 2
                ya, yb = (gable(u), gable(v)) if gable else (y1, y1)
                spans = [(y0, None)]
                for h in sorted((h for h in holes if h[0] < m < h[1]), key=lambda h: h[2]):
                    s = spans.pop()
                    if h[2] > s[0] + .02:
                        spans.append((s[0], h[2]))
                    spans.append((h[3], None))
                for s0, s1 in spans:
                    e0, e1 = (s1 or ya), (s1 or yb)
                    c = jit(mul(C(col), 1.0 if q else .84), j)
                    if R.random() < rust:                                  # a streak down from a nail
                        f = R.uniform(.25, .7)
                        self.face([(u, s0, zu), (v, s0, zv), (v, s0 + (e1 - s0) * f, zv), (u, s0 + (e0 - s0) * f, zu)], mix(c, P["rust"], R.uniform(.2, .6)))
                        self.face([(u, s0 + (e0 - s0) * f, zu), (v, s0 + (e1 - s0) * f, zv), (v, e1, zv), (u, e0, zu)], c)
                    else:
                        self.face([(u, s0, zu), (v, s0, zv), (v, e1, zv), (u, e0, zu)], c)

    def bricks(self, L, y0, y1, col="brick", holes=(), h=.42, w=1.1, j=.1, odd=.12, gable=None):
        """Brick, read as patches of it; a few courses drawn over by brickwork()."""
        rows = max(1, round((y1 - y0) / h))
        for r in range(rows):
            a, b = y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows
            lo, hi = gable(a) if gable else (0, L)
            lo2, hi2 = gable(b) if gable else (0, L)
            n = max(1, round((hi - lo) / w))
            cut = {lo, hi, *(min(hi, max(lo, lo + (hi - lo) * (k + (.5 if r % 2 else 0)) / n)) for k in range(n + 1))}
            for q in holes:
                if q[2] < b - .02 and q[3] > a + .02:
                    cut |= {e for e in q[:2] if lo < e < hi}
            cut = sorted(cut)
            for u, v in zip(cut, cut[1:]):
                m = (u + v) / 2
                if v - u < .015 or any(q[0] - .01 <= m <= q[1] + .01 and q[2] < (a + b) / 2 < q[3] for q in holes):
                    continue
                c = jit(C(col), j)
                if R.random() < odd:
                    c = mul(c, R.choice((.72, 1.18)))
                T = lambda x: lo2 + (hi2 - lo2) * (x - lo) / max(.01, hi - lo)
                self.face([(u, a, 0), (v, a, 0), (T(v), b, 0), (T(u), b, 0)], c)

    def brickwork(self, L, y0, y1, n, col="brick", holes=()):
        """Single bricks standing a little proud, scattered: enough for the eye to read the rest as brick."""
        for _ in range(n):
            u, v = R.uniform(.05, L - .3), y0 + .075 * R.randint(0, max(1, int((y1 - y0) / .075) - 1))
            if any(q[0] - .24 <= u <= q[1] + .02 and q[2] - .08 <= v <= q[3] + .02 for q in holes):
                continue
            self.panel(.21, .062, (u + .1, v + .035, .008), jit(mul(C(col), R.choice((.7, .82, 1.2, 1.32))), .08))

    def roof(self, a, b, c, d, rows, cols, col, lip=.03, j=.12, gone=.03, moss=0, kind=None):
        """Shingles over the slope a (eave, left) b (eave, right) c (ridge, right) d (ridge, left), courses overlapping."""
        A, B, Cc, D = map(Vector, (a, b, c, d))
        n = (B - A).cross(D - A).normalized()
        for r in range(rows):
            t0, t1 = r / rows, (r + 1) / rows
            off = .5 / cols if r % 2 else 0
            cut = [0] + [min(1, k / cols + off) for k in range(0 if off else 1, cols)] + [1]
            for u, v in zip(cut, cut[1:]):
                if v - u < 1e-4:
                    continue
                q = [A.lerp(D, t0).lerp(B.lerp(Cc, t0), u), A.lerp(D, t0).lerp(B.lerp(Cc, t0), v), A.lerp(D, t1).lerp(B.lerp(Cc, t1), v), A.lerp(D, t1).lerp(B.lerp(Cc, t1), u)]
                k = jit(C(col), j)
                if R.random() < gone:
                    self.face(q, mul(P["pine2"], .5), kind)
                    continue
                if moss and R.random() < moss:
                    k = mix(k, jit(P["moss2"], .2), R.uniform(.4, .9))
                up = n * (lip * R.uniform(.8, 1.3))
                self.face([q[0] + up, q[1] + up, q[2] + n * .004, q[3] + n * .004], k, kind)
                self.face([q[0], q[1], q[1] + up, q[0] + up], mul(k, .4), kind)

    def tinroof(self, a, b, c, d, n, col, rib=.05, j=.06, rust=.35, rows=2):
        """Standing-seam or ribbed tin over a slope, rusting."""
        A, B, Cc, D = map(Vector, (a, b, c, d))
        nn = (B - A).cross(D - A).normalized()
        for k in range(n):
            for r in range(rows):
                u, v, t0, t1 = k / n, (k + 1) / n, r / rows, (r + 1) / rows
                q = [A.lerp(D, t0).lerp(B.lerp(Cc, t0), u), A.lerp(D, t0).lerp(B.lerp(Cc, t0), v), A.lerp(D, t1).lerp(B.lerp(Cc, t1), v), A.lerp(D, t1).lerp(B.lerp(Cc, t1), u)]
                c0 = jit(C(col), j)
                if R.random() < rust:
                    c0 = mix(c0, P["rust"], R.uniform(.3, .85))
                self.face(q, c0)
            if k:
                e0, e1 = A.lerp(B, k / n), D.lerp(Cc, k / n)
                s = (B - A).normalized() * .022
                self.face([e0 - s, e0 + nn * rib, e1 + nn * rib, e1 - s][::-1], mul(C(col), 1.1))
                self.face([e0 + s, e0 + nn * rib, e1 + nn * rib, e1 + s], mul(C(col), .75))

    def window(self, w, h, at, look="dark", trim="clap", bars=(2, 2), rot=None, t=.09, sill=True, deep=.05, curtain=None, hue="window"):
        """A sash window on a wall facing the front, its foot's middle at `at`. look: dark, lit, broken, boarded, empty."""
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            tr = C(trim)
            for s in (-1, 1):
                self.box(t, h, deep, (s * (w / 2 + t / 2), 0, deep / 2), tr, skip="bkt")
            self.box(w + t * 2.6, t * 1.2, deep + .03, (0, h, deep / 2 + .012), tr, skip="k")
            if sill:
                self.box(w + t * 3, t * .7, deep + .09, (0, -t * .7, deep / 2 + .04), mul(tr, .9), skip="k")
            z = .012
            nx, ny = bars
            if look in ("lit", "tv"):
                m, k = (0, h * .62), G[hue] if look == "lit" else G["tv"]
                for i in range(nx):
                    for q in range(ny):
                        cx, cy = -w / 2 + w * (i + .5) / nx, h * (q + .5) / ny
                        f = max(.45, 1.15 - math.dist((cx, cy), m) / max(w, h) * .9)
                        self.panel(w / nx, h / ny, (cx, cy, z), mul(k, f), kind="glow")
                if curtain:
                    for s in (-1, 1):
                        self.face([(s * w / 2, 0, z + .012), (s * w * .16, h, z + .012), (s * w / 2, h, z + .012)][::s], mul(mix(C(curtain), k, .3), .8), "glow")
            elif look == "broken":
                self.panel(w, h, (0, h / 2, z), "#07090b")
                for sx, sy in ((-1, 0), (1, 0), (-1, 1), (1, 1), (1, 0)):
                    y0 = h * sy
                    a, b = R.uniform(.25, .7) * w * .6, R.uniform(.3, .75) * h * .6
                    q = [(sx * w / 2, y0, z + .012), (sx * (w / 2 - a), y0, z + .012), (sx * w / 2, y0 + (b if sy == 0 else -b), z + .012)]
                    self.face(q if (sx > 0) == (sy == 1) else q[::-1], jit(P["glass2"], .15), "flat")
            else:
                self.panel(w, h, (0, h / 2, z), "glass" if look != "empty" else "#07090b")
                if look == "dark":                                       # the sky, slantwise in the glass
                    self.face([(-w * .42, h * .1, z + .01), (-w * .2, h * .1, z + .01), (w * .3, h * .95, z + .01), (w * .08, h * .95, z + .01)], "glass2", "flat")
                    if curtain:
                        for s in (-1, 1):
                            self.face([(s * w / 2, 0, z + .014), (s * w * .2, h, z + .014), (s * w / 2, h, z + .014)][::s], mul(C(curtain), .55), "flat")
            b = .035
            if look not in ("boarded", "empty"):
                for i in range(1, nx):
                    if look != "broken" or R.random() < .6:
                        self.box(b, h, .03, (-w / 2 + w * i / nx, 0, z + .02), tr, skip="bkt")
                for q in range(1, ny):
                    self.box(w, b, .035, (0, h * q / ny - b / 2, z + .022), tr, skip="klr")
            if look == "boarded":
                n = max(2, round(h / .34))
                for q in range(n):
                    self.box(w + t * 2.2 * R.uniform(.8, 1.15), .19, .03, (R.uniform(-.04, .04), h * (q + .5) / n - .1, deep + .012 + .02 * (q % 2)), jit(P["ply2"], .22), rot=(0, 0, R.uniform(-9, 9)), skip="k")

    def door(self, w, h, at, col="walnut", trim="clap", rot=None, look="panel", t=.1, knob=1, open_=0, glass=None, step=False):
        """A door on a wall facing the front. look: panel, plank, flush, glass (its upper half `glass`), dark (gone)."""
        with self.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
            tr = C(trim)
            for s in (-1, 1):
                self.box(t, h, .06, (s * (w / 2 + t / 2), 0, .03), tr, skip="bkt")
            self.box(w + t * 2.6, t * 1.2, .09, (0, h, .042), tr, skip="k")
            c = C(col)
            if open_ or look == "dark":
                self.panel(w, h, (0, h / 2, .01), "#050607")
            if look == "dark":
                return
            with self.at(-knob * w / 2, 0, .02, ry=-open_ * knob):
                with self.at(knob * w / 2, 0, 0):
                    self.box(w - .015, h - .01, .035, (0, 0, .004), c, skip="bk" if not open_ else "b")
                    z = .024
                    if look == "plank":
                        for k in range(1, 5):
                            self.panel(.014, h, (-w / 2 + w * k / 5, h / 2, z), mul(c, .4))
                        for y in (.3, h - .4):
                            self.box(w * .92, .12, .025, (0, y, z), mul(c, .8), skip="k")
                    elif look in ("panel", "glass"):
                        rows = ((.12, .42), (.5, .94)) if look == "panel" else ((.1, .42),)
                        for a, b in rows:
                            for s in (-1, 1):
                                self.panel(w * .33, h * (b - a), (s * w * .215, h * (a + b) / 2, z), mul(c, .62))
                                self.panel(w * .25, h * (b - a) - w * .08, (s * w * .215, h * (a + b) / 2 - .008, z + .006), mul(c, 1.12))
                        if look == "glass":
                            self.panel(w * .72, h * .42, (0, h * .71, z), glass if glass else "glass", kind="glow" if glass else "flat")
                            self.panel(.03, h * .42, (0, h * .71, z + .008), mul(c, .9))
                    self.ball(.035, (knob * w * .4, h * .46, z + .035), "brass", n=5, m=3)

    def fence(self, a, b, h=1.0, col="clap", gap=.16, w=.09, point=True, gone=.06):
        """Pickets from (x, z) to (x, z)."""
        L = math.dist(a, b)
        with self.at(a[0], 0, a[1], ry=-math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
            for y in (h * .25, h * .72):
                self.box(L, .07, .035, (L / 2, y, -.03), mul(C(col), .85), skip="lrb")
            n = int(L / gap)
            for k in range(n + 1):
                if R.random() < gone:
                    continue
                x, hh = L * k / n, h * R.uniform(.94, 1.03)
                with self.at(x, 0, 0, rz=R.uniform(-3, 3)):
                    c = jit(C(col), .12)
                    q = [(-w / 2, .02, 0), (w / 2, .02, 0), (w / 2, hh - w * .7, 0)] + ([(0, hh, 0)] if point else []) + [(-w / 2, hh - w * .7, 0)]
                    self.face(q, c)
                    self.face([(x_, y_, -.012) for x_, y_, _ in q[::-1]], mul(c, .8))

    def chainlink(self, a, b, h=2.1, barb=True, mesh=True, posts=None, col="steel2", down=False):
        """A chain-link run from (x, z) to (x, z): posts, rails, the wire drawn as a few zigzags."""
        L = math.dist(a, b)
        n = posts or max(1, round(L / 2.3))
        with self.at(a[0], 0, a[1], ry=-math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
            for k in range(n + 1):
                x = L * k / n
                self.tube([(x, 0, 0), (x, h + (.0 if not barb else .02), 0)] + ([(x, h + .32, .2)] if barb else []), .03, col, 5)
            self.tube([(0, h, 0), (L, h, 0)], .018, col, 3, kind="wire")
            self.tube([(0, .08, 0), (L, .08, 0)], .01, col, 3, kind="wire")
            if barb:
                for t in (.4, 1.0):
                    self.tube([(0, h + .32 * t, .2 * t), (L / 2, h + .32 * t - .03, .2 * t), (L, h + .32 * t, .2 * t)], .007, "steel2", 3, kind="wire")
            if mesh:
                m = max(4, round(L / .32))
                for s in (0, 1):
                    path = [(L * k / m, h - .04 if (k + s) % 2 else .1, 0) for k in range(m + 1)]
                    for p, q in zip(path, path[1:]):
                        self.line(p, q, .012, "steel2")

    def line(self, a, b, w, col, kind="wire"):
        """The thinnest thing there is: one flat strip, seen from both sides (4 triangles)."""
        A, B = Vector(a), Vector(b)
        t = (B - A).normalized()
        n = t.cross(Vector((0, 0, 1))) if abs(t.z) < .9 else t.cross(Vector((0, 1, 0)))
        n = n.normalized() * w / 2
        self.leaf([tuple(A - n), tuple(B - n), tuple(B + n), tuple(A + n)], col, kind)

    def ground(self, w, d, col, y=.15, n=1.4, j=.07, side=None, holes=()):
        """A lot: paving in patches, its edge down to the board."""
        nx, nz = max(1, round(w / n)), max(1, round(d / n))
        for i in range(nx):
            for k in range(nz):
                x0, x1, z0, z1 = -w / 2 + w * i / nx, -w / 2 + w * (i + 1) / nx, -d / 2 + d * k / nz, -d / 2 + d * (k + 1) / nz
                if any(a - .01 <= x0 and x1 <= b + .01 and c - .01 <= z0 and z1 <= e + .01 for a, b, c, e in holes):
                    continue
                self.face([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], jit(C(col), j), "ground")
        self.box(w, y, d, (0, 0, 0), C(side) if side else mul(C(col), .7), skip="bt", kind="ground")

    # -- things that grow -------------------------------------------------------------------------------------
    def trunk(self, path, r0, r1, col="bark", n=7, flare=1.35, moss=0):
        """A tree trunk through a path of points."""
        pts = [Vector(p) for p in path]
        rings = []
        for i, p in enumerate(pts):
            t = i / (len(pts) - 1)
            r = r0 + (r1 - r0) * t
            if i == 0:
                r *= flare
            rings.append([p + Vector((math.sin(TAU * k / n) * r * R.uniform(.9, 1.1), 0, math.cos(TAU * k / n) * r * R.uniform(.9, 1.1))) for k in range(n)])
        for i, (A, B) in enumerate(zip(rings, rings[1:])):
            for k in range(n):
                q = (k + 1) % n
                c = jit(C(col), .16)
                if moss and i < 2 and R.random() < moss:
                    c = mix(c, P["moss2"], .6)
                self.face([A[k], A[q], B[q], B[k]], c)
        return rings[-1]

    def bough(self, at, a, L, droop, col, w=.34, cut=3, both=True):
        """A conifer's bough: a flat, ragged spray hanging outward along bearing a (degrees)."""
        with self.at(*at, ry=a):
            tip = (0, -droop, L)
            c = jit(C(col), .16)
            pts = [(0, 0, 0)]
            for k in range(1, cut):
                t = k / cut
                pts.append((w * L * (1 - t * .75) * R.uniform(.8, 1.2) * .6, -droop * t * t - .05 * L, L * t))
            left = [(-x, y, z) for x, y, z in pts[:0:-1]]
            ring = pts + [tip] + left
            mid = [(0, -droop * (k / cut) ** 2 + .05 * L * (1 - k / cut), L * k / cut) for k in range(cut + 1)]
            for k in range(cut):
                r0 = pts[k] if k else mid[0]
                r1 = pts[k + 1] if k + 1 < cut else tip
                l0 = (-r0[0], r0[1], r0[2])
                l1 = (-r1[0], r1[1], r1[2])
                self.face([mid[k], mid[k + 1], r1, r0] if k + 1 < cut else [mid[k], tip, r0], mul(c, 1.08))
                self.face([mid[k], l0, l1, mid[k + 1]] if k + 1 < cut else [mid[k], l0, tip], mul(c, .92))
            if both:
                self.face(self._back(ring), mul(c, .5), "wire")

    def fern(self, at, r=.7, n=7, col="fern", h=.5):
        """A sword fern: arching fronds."""
        for k in range(n):
            a = 360 * k / n + R.uniform(-16, 16)
            L, hh = r * R.uniform(.75, 1.15), h * R.uniform(.75, 1.2)
            c = jit(C(col), .2)
            with self.at(*at, ry=a):
                w = L * .15
                p = [(0, .02, 0), (0, hh, L * .45), (0, hh * .75, L * .8), (0, hh * .3, L)]
                self.leaf([p[0], (w, p[1][1] - .02, p[1][2]), p[1], ], c)
                self.leaf([p[0], p[1], (-w, p[1][1] - .02, p[1][2])], mul(c, .85))
                self.leaf([p[1], (w, p[1][1] - .02, p[1][2]), (w * .7, p[2][1], p[2][2]), p[3], p[2]], mul(c, 1.1))
                self.leaf([p[1], p[2], p[3], (-w * .7, p[2][1], p[2][2]), (-w, p[1][1] - .02, p[1][2])], mul(c, .92))

    def leaves(self, n, rx, rz, y=.012, cols=("#6b4a24", "#7a5a2c", "#4a3420", "#8a6a30"), s=.07):
        """Fallen leaves."""
        for _ in range(n):
            x, z, a, q = R.uniform(-rx, rx), R.uniform(-rz, rz), R.uniform(0, 6.28), s * R.uniform(.7, 1.3)
            self.face([(x + math.sin(a + k * 1.571) * q * (1 if k % 2 else .55), y + R.uniform(0, .025), z + math.cos(a + k * 1.571) * q * (1 if k % 2 else .55)) for k in range(4)], jit(C(R.choice(cols)), .2), "flat")

    def logbar(self, a, b, r, col="log", n=8, cut="cut", r1=None, moss=0, rings=True):
        """A felled log from a to b, its ends sawn."""
        r1 = r1 or r
        A, B = Vector(a), Vector(b)
        t = (B - A).normalized()
        u = t.cross(Vector((0, 1, 0)))
        u = u.normalized() if u.length > .1 else Vector((1, 0, 0))
        v = u.cross(t).normalized()
        q = lambda o, rr, k: o + (u * math.cos(TAU * k / n) + v * math.sin(TAU * k / n)) * rr
        for k in range(n):
            j = (k + 1) % n
            c = jit(C(col), .15)
            up = math.sin(TAU * (k + .5) / n)
            if moss and up > .3 and R.random() < moss:
                c = mix(c, P["moss"], .7)
            self.face([q(A, r, k), q(A, r, j), q(B, r1, j), q(B, r1, k)][::-1], c)
        for o, rr, s in ((A, r, 1), (B, r1, -1)):
            ring = [q(o, rr, k) for k in range(n)]
            self.face(ring[::s], jit(C(cut), .1))
            if rings:
                self.face([q(o - t * .006 * s, rr * .45, k) for k in range(n)][::s], mul(C(cut), .74), "flat")

    # -- a car -------------------------------------------------------------------------------------------------
    def car(self, col="car", state="parked", L=4.6, W=1.76, glass="glass", wheels=True, rust=.0, lights=False, wagon=False, doors=(), hood=0, flat=(), detail=True):
        """A 1980s saloon, its nose to the front (+z), its wheels on y = 0. rust: how far gone (0 to 1). state: parked, stripped."""
        c = C(col)
        paint = lambda k=1.0: mix(mul(c, k), P["rust"], min(1, rust * R.uniform(.2, 1.5))) if rust else mul(c, k)
        hw, n, t = W / 2, L / 2, -L / 2
        lo, belt, roofy = .3, .86, 1.36
        # Stations from tail to nose: (z, half width, foot, shoulder height, bonnet/boot height)
        st = [(t, hw * .9, .42, .72, .8), (t + .12, hw * .97, lo, .82, .9), (t + .95, hw, lo, belt, .92), (-.55, hw, lo, belt, .93), (.55, hw, lo, belt, .93), (n - 1.15, hw, lo, belt, .9), (n - .2, hw * .96, lo, .76, .8), (n, hw * .88, .42, .66, .7)]
        def sec(s):
            z, w, f, sh, top = s
            return [(w * .97, f, z), (w, (f + sh) / 2, z), (w * .985, sh, z), (w * .88, top, z)]
        rows = [sec(s) for s in st]
        arch = {2: "rear", 6: "front"}
        for i, (A, B) in enumerate(zip(rows, rows[1:])):
            for s in (1, -1):
                X = lambda p: (p[0] * s, p[1], p[2])
                for k in range(3):
                    q = [X(A[k]), X(B[k]), X(B[k + 1]), X(A[k + 1])]
                    self.face(q[::-1] if s > 0 else q, paint((.82, 1.0, 1.12)[k]))
            if i in (0, 1, 5, 6) and not (hood and i in (5,)):
                self.face([(A[3][0], A[3][1], A[3][2]), (B[3][0], B[3][1], B[3][2]), (-B[3][0], B[3][1], B[3][2]), (-A[3][0], A[3][1], A[3][2])][::-1], paint(1.15))
        for s, S_ in ((-1, st[0]), (1, st[-1])):
            z, w, f, sh, top = S_
            self.face([(-w * .97, f, z), (w * .97, f, z), (w, (f + sh) / 2, z), (w * .985, sh, z), (w * .88, top, z), (-w * .88, top, z), (-w * .985, sh, z), (-w, (f + sh) / 2, z)][::s], paint(.8))
        # Underneath: dark.
        self.face([(-hw * .95, lo, t + .1), (hw * .95, lo, t + .1), (hw * .95, lo, n - .1), (-hw * .95, lo, n - .1)], "black")
        # The cabin.
        zb, zt0, zt1, zf = (t + .3 if wagon else t + .95), (t + .55 if wagon else t + 1.5), .35, n - 1.15
        rw, bw, by = hw * .7, hw * .86, .915
        gl = C(glass)
        roof = [(-rw, roofy, zt1), (rw, roofy, zt1), (rw, roofy, zt0), (-rw, roofy, zt0)]
        self.face(roof, paint(1.12))
        fr = [(-bw, by, zf), (bw, by, zf), (rw, roofy, zt1), (-rw, roofy, zt1)]
        bk = [(bw, by, zb), (-bw, by, zb), (-rw, roofy, zt0), (rw, roofy, zt0)]
        for q in (fr, bk):
            self.face(q, paint(.8))
            m = sum((Vector(p) for p in q), Vector()) / 4
            nn = (Vector(q[1]) - Vector(q[0])).cross(Vector(q[3]) - Vector(q[0])).normalized() * .012
            self.face([tuple(m + (Vector(p) - m) * .88 + nn) for p in q], gl, "flat")
        for s in (1, -1):
            q = [(s * bw, by, zf), (s * bw, by, zb), (s * rw, roofy, zt0), (s * rw, roofy, zt1)]
            q = q if s > 0 else q[::-1]
            self.face(q, paint(.85))
            f = lambda u, v, e=.012: tuple((Vector((s * bw, by, zb)).lerp(Vector((s * bw, by, zf)), u)).lerp(Vector((s * rw, roofy, zt0)).lerp(Vector((s * rw, roofy, zt1)), u), v) + Vector((s * e, e * .5, 0)))
            for u0, u1 in ((.06, .47), (.53, .93)):
                p = [f(u0, .1), f(u1, .1), f(u1, .86), f(u0, .86)]
                self.face(p[::-1] if s > 0 else p, gl, "flat")
            if detail:
                for z in (-.62, .38, zf + .12):                                  # the doors' edges
                    q = [(s * (hw + .006), .36, z - .008), (s * (hw + .006), .36, z + .008), (s * (hw + .002), belt, z + .008), (s * (hw + .002), belt, z - .008)]
                    self.face(q[::-1] if s > 0 else q, mul(c, .25), "flat")
                for z in (-.5, .52):
                    self.box(.03, .03, .16, (s * (hw + .01), .74, z - .05), "steel", kind="chrome", skip="b")
                self.box(.04, .05, L * .62, (s * (hw + .004), .52, -.1), "iron", skip="b")
        # Wheels in dark arches.
        for i, (wx, wz) in enumerate(((1, n - .85), (-1, n - .85), (1, t + .85), (-1, t + .85))):
            ring = [(wx * (hw + .01), .31 + math.sin(math.pi * k / 6) * .4, wz + math.cos(math.pi * k / 6) * .42) for k in range(7)]
            self.face(ring[::-1] if wx > 0 else ring, "#08090a", "flat")
            if wheels and i not in flat:
                self.tyre((wx * (hw - .08), .31, wz), (1, 0, 0), .31, .2, 9, "#17181a", hub="steel2")
            elif i in flat:
                self.tyre((wx * (hw - .08), .2, wz), (1, .1, 0), .22, .12, 8, "rust2", hub="rust2")
        # Bumpers, lamps, plates.
        for z, s in ((n + .03, 1), (t - .03, -1)):
            self.box(W * .94, .12, .1, (0, .42, z), "steel2", kind="chrome", skip="")
        for s in (-1, 1):
            self.panel(.3, .15, (s * hw * .62, .62, n + .012), G["white"] if lights else mul(P["steel"], .9), kind="glow" if lights else "flat")
            self.panel(.3, .14, (s * hw * .62, .64, t - .012), G["red"] if lights else P["red2"], rot=(0, 180, 0), kind="glow" if lights else "flat")
        self.panel(hw * .72, .14, (0, .61, n + .012), "iron")
        self.panel(.32, .13, (0, .56, t - .012), "paper", rot=(0, 180, 0))
        if hood:                                                                  # the bonnet up, an engine under it
            z0 = n - 1.15
            with self.at(0, .92, z0, rx=-hood):
                self.box(W * .84, .03, .98, (0, 0, .49), paint(1.1), skip="")
            self.box(W * .8, .02, .92, (0, .62, z0 + .5), "#0c0d0e", skip="")
            self.box(.6, .22, .6, (0, .63, z0 + .48), "iron2")
            self.cyl(.16, .16, .08, (0, .85, z0 + .48), "black", 8)
        for side, z, an in doors:                                                 # a door standing open
            with self.at(side * hw, 0, z, ry=side * an):
                self.box(.06, .5, 1.0, (0, .36, -.5), paint(1.0), skip="")
                self.box(.03, .42, .9, (0, .86, -.48), gl, skip="b")


def _rot(rx, ry, rz):
    return Euler((math.radians(rx), math.radians(ry), math.radians(rz)), "XZY").to_matrix().to_4x4()


# ---- light and dirt ------------------------------------------------------------------------------------------------------
def bake(M, lamps, mud=.5, mudto=1.3, floor=True, rays=28, ao=1.0, reach=2.2, grime=.16, gain=1.0):
    """As building_kit.bake, for anything: the board it stands on shades it too, and indoors nothing's muddy."""
    tris, V = [], [tuple(v) for v in M.v]
    for ids, _, kind in M.f:
        if kind not in ("wire", "flat"):
            tris += [(ids[0], ids[k], ids[k + 1]) for k in range(1, len(ids) - 1)]
    if floor:
        b = len(V)
        V += [(-60, -60, -.004), (60, -60, -.004), (60, 60, -.004), (-60, 60, -.004)]
        tris += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
    tree = BVHTree.FromPolygons(V, tris)
    dirs = [(math.sqrt((k + .5) / rays) * math.cos(k * 2.39996), math.sqrt((k + .5) / rays) * math.sin(k * 2.39996), math.sqrt(1 - (k + .5) / rays)) for k in range(rays)]
    cache = {}

    def occ(vi, n, inward):
        key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in cache:
            t = n.orthogonal().normalized()
            b = n.cross(t)
            o = M.v[vi] + n * .012 + inward * .02
            s = 0.0
            for d in dirs:
                h = tree.ray_cast(o, t * d[0] + b * d[1] + n * d[2], reach)
                if h[0] is not None:
                    s += 1 - h[3] / reach
            cache[key] = 1 - s / rays
        return cache[key]

    fbm = lambda p, f: noise.noise(p * f) * .65 + noise.noise(p * f * 2.7) * .35
    out = []
    for ids, col, kind in M.f:
        if kind == "glow":
            out.append([col] * len(ids))
            continue
        pts = [M.v[i] for i in ids]
        n = geometry.normal(pts)
        mid = sum(pts, Vector()) / len(pts)
        cs = []
        for i, p in zip(ids, pts):
            c = col
            if kind == "chrome":
                z = n.z
                c = mul(mix(c, rgb("#8fa3b4"), .25), 1.18 + .25 * z if z > .25 else (.62 + 1.1 * max(0, z) + .28 * abs(n.x * .8 + n.y * .6) if z > -.2 else .42))
                c = mix(c, P["rust"], max(0, min(1, (fbm(p + Vector((3, 1, 7)), 1.1) - .24) * 3.2)) * .55)
            if kind != "flat":
                c = mul(c, 1 + grime * fbm(p, .9 if mud else 1.7))
                a = occ(i, n, (mid - p).normalized() if (mid - p).length > 1e-6 else Vector())
                c = tuple(x * y for x, y in zip(c, mix((.30, .31, .37), (1.0, 1.0, 1.0), a ** (1.15 * ao))))
                if mud and kind != "ground" and p.z < mudto and abs(n.z) < .7:
                    c = mix(c, rgb("#3d352b"), mud * (mudto - max(0, p.z)) / mudto)
            for at, hue, k, far in lamps:
                d = Vector(at) - p
                f = max(0.0, 1 - d.length / far) ** 1.5 * max(0.0, .25 + .75 * d.normalized().dot(n)) * k if d.length > 1e-6 else 0
                if f:
                    c = tuple(min(1.0, x * (1 + f * 1.4 * h) + f * .10 * h) for x, h in zip(c, hue))
            cs.append(c if gain == 1 else tuple(min(1.0, x * gain) for x in c))
        out.append(cs)
    return out


# ---- what's made -----------------------------------------------------------------------------------------------------------
BUILDINGS, PIECES = {}, {}


def building(file, cells, shadow):
    """@building('farm', (3, 3), shadow): fn(s) draws it (its long side along x), shadow(s) the stand-in that casts."""
    def reg(fn):
        BUILDINGS[file] = (fn, cells, shadow)
        return fn
    return reg


def piece(pack, *names, cast=True, limit=None, mud=0, crease=33, ao=1.0):
    """@piece('market', 'mkCart'): fn(s, name) draws each kind of that name."""
    def reg(fn):
        for n in names:
            PIECES[n] = (pack, fn, dict(cast=cast, limit=limit, mud=mud, crease=crease, ao=ao))
        return fn
    return reg


def run(argv=None):
    """python make_set_x.py [names or packs...]: everything registered, or only those."""
    argv = sys.argv[1:] if argv is None else argv
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(kit.REPO, "public", "models", "props")
    todo = []
    for file, (fn, cells, shadow) in BUILDINGS.items():
        if not argv or file in argv:
            todo.append(_building(file, fn, cells, shadow, out))
    packs = sorted({p for p, _, _ in PIECES.values()})
    for pack in packs:
        if not argv or pack in argv:
            todo.append(_pack(pack, out))
    if todo:
        subprocess.run(["node", os.path.join(here, "meshopt_glb.mjs"), "--building", *todo], check=True)


def _scene(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new(name)
    sc.collection.children.link(coll)
    return coll


def _export(obs, glb):
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    gltf_settings.export_prop(os.path.abspath(glb))


def _building(file, fn, cells, shadow, out):
    t0 = time.time()
    seed(file)
    s, sh = Set(), Set()
    fn(s)
    shadow(sh)
    M, S = s.M, sh.M
    for v in M.v:                                                          # weeds and rocks end at the board
        v.z = max(0.0, v.z)
    lo = [min(v[k] for v in M.v) for k in range(3)]
    hi = [max(v[k] for v in M.v) for k in range(3)]
    w, d = max(cells) * 7, min(cells) * 7
    over = [k for k, v in (("x", max(-lo[1], hi[1]) - w / 2), ("z", max(-lo[0], hi[0]) - d / 2), ("y", -lo[2] - .06)) if v > 0]
    total, budget = M.tris(), 2500 * cells[0] * cells[1]
    coll = _scene(file)
    ob = kit.to_object(M, file, coll, bake(M, s.lamps, floor=False), (kit.material(file), kit.material(f"{file}_glow", True)))
    ob["text_boxes"] = json.dumps(M.text)
    ob["halos"] = json.dumps(s.halos)
    so = kit.to_object(S, "shadow", coll)
    glb = os.path.join(out, f"{file}.glb")
    _export([ob, so], glb)
    print(f"BUILDING {file}: {total} of {budget} triangles, shadow {S.tris()}, x {lo[1]:.2f}..{hi[1]:.2f} z {lo[0]:.2f}..{hi[0]:.2f} y {lo[2]:.2f}..{hi[2]:.2f}, {time.time() - t0:.0f} s"
          + (f"  ** OUTSIDE its spaces: {over}" if over else "") + ("  ** OVER BUDGET" if total > budget or S.tris() > total / 2 else ""))
    return glb


# Furniture stands in lit rooms, by the shelf and the row: its own shade is kept light, or its colours go.
INDOORS = {"home", "halls", "shops", "litter", "base"}


def _pack(pack, out):
    t0, obs, n = time.time(), [], 0
    coll = _scene(pack)
    mats = (kit.material(pack), kit.material(f"{pack}_glow", True))
    for name, (p, fn, o) in PIECES.items():
        if p != pack:
            continue
        seed(name)
        s = Set()
        fn(s, name)
        M = s.M
        ob = kit.to_object(M, name, coll, bake(M, s.lamps, mud=o["mud"], mudto=.7, ao=o["ao"] * (.5 if pack in INDOORS else 1), reach=1.6, gain=1.25 if pack in INDOORS else 1), mats)
        for k, v in dict(cast=int(o["cast"]), crease=o["crease"], text_boxes=json.dumps(M.text) if M.text else None).items():
            if v is not None:
                ob[k] = v
        obs.append(ob)
        n += M.tris()
        lo = [min(v[k] for v in M.v) for k in range(3)]
        hi = [max(v[k] for v in M.v) for k in range(3)]
        print(f"  {name:20s} {M.tris():5d}  x {lo[1]:.2f}..{hi[1]:.2f} z {lo[0]:.2f}..{hi[0]:.2f} y {lo[2]:.2f}..{hi[2]:.2f}" + ("  ** OVER" if o["limit"] and M.tris() > o["limit"] else ""))
    glb = os.path.join(out, f"pack-{pack}.glb")
    _export(obs, glb)
    print(f"PACK {pack}: {len(obs)} pieces, {n} triangles, {time.time() - t0:.0f} s")
    return glb
