"""Midnight Shift: the kit the premade buildings are made with (Blender 5.3; docs/ASSET_BUDGET.md): a mesh of coloured
faces, solids and lettering to put in it, the light and dirt baked into its colours, and the export. Used by
make_diner.py and make_gas_station.py; each calls R.seed() with its own number first, so a build repeats exactly.
"""

import argparse
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector, geometry, noise
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402

R = random.Random()


def paths(name):
    """Where a building's .blend and .glb go."""
    return os.path.join(HERE, "models", f"{name}.blend"), os.path.join(REPO, "public", "models", "props", f"{name}.glb")


def rgb(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def mul(a, k):
    return tuple(min(1.0, x * k) for x in a)


def jit(c, amount=0.06):
    return mul(c, 1 + R.uniform(-amount, amount))


P = {k: rgb(v) for k, v in dict(
    steel="#aab2b8", steel2="#7d868d", red="#a8262a", red2="#7c1a1f", cream="#d8cba8", cream2="#b9aa86",
    teal="#2f7d7a", brick="#7a3f30", brick2="#693528", mortar="#4c443e", asphalt="#34373b", asphalt2="#2b2e32",
    walk="#7d7b74", walk2="#6b6963", line="#b3a878", crack="#17181a", weed="#5c6b33", weed2="#7b7a40", dead="#5d4b34",
    block="#8b8779", block2="#7b776a", tar="#2f3033", rust="#7a4224", rust2="#54301e", glass="#141c24", glass2="#273744",
    dark="#0b0d10", ply="#9a7a4e", ply2="#7f6340", wood="#6a5238", green="#2f5140", green2="#24402f", black="#1a1b1d",
    bag="#1c1e22", bag2="#2a2c31", white="#d9d6cc", paper="#cfc7ae", blue="#2b4a7a", tarp="#2d5f8c", bulb="#8d8468",
    deadtube="#6d7478", yellow="#c79a2e", board="#c9c6b4").items()}
# Glows: a lit thing's own colour (unlit material).
G = {k: rgb(v) for k, v in dict(
    cyan="#48e6ff", pink="#ff3f74", red="#ff3b30", warm="#ffd68a", amber="#ffb14a", white="#fff1cf", panel="#d8cfa6",
    wall="#d08a3c", wall2="#8a4a1c", seat="#a8231c", seat2="#6a120e", top="#b9834a", floor="#6a4a2a", shade="#3a1c0c",
    dim="#4a2a14").items()}


class Mesh:
    """Faces with a colour each, points welded as they're added. kind: how the bake treats a face
    (None paint, 'wire' the same but too thin to shade anything, 'chrome', 'ground', 'flat': text and decals, no occlusion, 'glow': the glowing material)."""

    def __init__(self):
        self.v, self.ix, self.f, self.text, self.log, self._n = [], {}, [], [], [], 0

    def vert(self, p):
        k = (round(p[0] * 2000), round(p[1] * 2000), round(p[2] * 2000))
        if k not in self.ix:
            self.ix[k] = len(self.v)
            self.v.append(Vector(p))
        return self.ix[k]

    def face(self, pts, col, kind=None):
        ids = []
        for p in pts:
            i = self.vert(p)
            if i not in ids:
                ids.append(i)
        if len(ids) > 2:
            self.f.append((ids, col, kind))

    def tris(self):
        return sum(len(f[0]) - 2 for f in self.f)

    def mark(self, name):
        n = self.tris()
        self.log.append((name, n - self._n))
        self._n = n

    # -- solids ------------------------------------------------------------------------------
    def box(self, x0, x1, y0, y1, z0, z1, col, kind=None, skip="b", top=None, frame=None):
        """skip: faces left out, of b(ottom) t(op) f(ront, +X) k (back, -X) l(eft, -Y) r(ight, +Y)."""
        F = frame or (lambda x, y, z: (x, y, z))
        q = {"b": [(x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (x1, y0, z0)], "t": [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
             "f": [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], "k": [(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)],
             "l": [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], "r": [(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)]}
        for k, pts in q.items():
            if k not in skip:
                self.face([F(*p) for p in pts], top if (k == "t" and top) else col, kind)

    def tube(self, path, r, col, n=6, kind=None, closed=False, caps=False, r1=None):
        """A pipe along a path, `n` sides."""
        pts = [Vector(p) for p in path]
        m = len(pts)
        rings, ref = [], None
        for i, p in enumerate(pts):
            a = pts[i - 1] if (i or closed) else p
            b = pts[(i + 1) % m] if (i < m - 1 or closed) else p
            d1, d2 = (p - a), (b - p)
            t = ((d1.normalized() if d1.length > 1e-6 else Vector()) + (d2.normalized() if d2.length > 1e-6 else Vector()))
            t = t.normalized() if t.length > 1e-6 else d2.normalized()
            if ref is None:
                ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            u = t.cross(ref).normalized()
            w = u.cross(t).normalized()
            ref = w
            rr = r if r1 is None else r + (r1 - r) * i / (m - 1)
            rings.append([p + (u * math.cos(2 * math.pi * (k + 0.5) / n) + w * math.sin(2 * math.pi * (k + 0.5) / n)) * rr for k in range(n)])
        for i in range(m if closed else m - 1):
            A, B = rings[i], rings[(i + 1) % m]
            for k in range(n):
                j = (k + 1) % n
                self.face([A[j], A[k], B[k], B[j]], col, kind)
        if caps:
            self.face(rings[0], col, kind)
            self.face(rings[-1][::-1], col, kind)

    def lathe(self, c, prof, col, n=10, kind=None, top=True, tilt=None):
        """prof: [(radius, z[, colour])], going up; a closing disc on top."""
        c = Vector(c)
        rings = []
        for e in prof:
            ring = [Vector((math.cos(2 * math.pi * k / n) * e[0], math.sin(2 * math.pi * k / n) * e[0], e[1])) for k in range(n)]
            if tilt:
                ring = [tilt @ p for p in ring]
            rings.append([c + p for p in ring])
        for i in range(len(prof) - 1):
            cc = prof[i][2] if len(prof[i]) > 2 else col
            for k in range(n):
                j = (k + 1) % n
                self.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], cc, kind)
        if top and prof[-1][0] > 0.005:
            self.face(rings[-1], prof[-1][2] if len(prof[-1]) > 2 else col, kind)

    def wall(self, outline, z0, z1, col, kind=None, skip=None, off0=0.0, off1=0.0, jitter=0.0):
        """A band round a closed plan outline (anticlockwise). off0/off1: pushed out at the bottom / top."""
        a, b = push(outline, off0), push(outline, off1)
        n = len(outline)
        for i in range(n):
            j = (i + 1) % n
            if skip and skip((Vector(outline[i]) + Vector(outline[j])) / 2):
                continue
            self.face([(*a[i], z0), (*a[j], z0), (*b[j], z1), (*b[i], z1)], jit(col, jitter) if jitter else col, kind)

    def cap(self, outline, z, col, kind=None, up=True):
        pts = [(*p, z) for p in outline]
        self.face(pts if up else pts[::-1], col, kind)

    def poly(self, loops, F, col, kind=None):
        """A flat shape with holes: loops of (u, v), placed by F(u, v)."""
        flat = [p for lo in loops for p in lo]
        for t in geometry.tessellate_polygon([[Vector((u, v, 0)) for u, v in lo] for lo in loops]):
            a, b, c = (flat[i] for i in t)
            if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0:
                b, c = c, b
            self.face([F(*a), F(*b), F(*c)], col, kind)

    def lettering(self, before):
        """Everything added since face `before` is lettering: remember its bounds."""
        ids = {i for f in self.f[before:] for i in f[0]}
        lo = [min(self.v[i][k] for i in ids) - 0.003 for k in range(3)]
        hi = [max(self.v[i][k] for i in ids) + 0.003 for k in range(3)]
        self.text.append([round(x, 4) for x in lo + hi])


def push(outline, d):
    if not d:
        return [tuple(p) for p in outline]
    n, out = len(outline), []
    for i in range(n):
        a, p, b = Vector(outline[i - 1]), Vector(outline[i]), Vector(outline[(i + 1) % n])
        n1, n2 = (p - a).normalized(), (b - p).normalized()
        nn = Vector((n1.y + n2.y, -n1.x - n2.x))
        nn.normalize()
        k = 1 / max(0.5, nn.dot(Vector((n1.y, -n1.x))))
        out.append(tuple(p + nn * d * k))
    return out


def rrect(x0, x1, y0, y1, r, seg=5, step=None):
    """A rounded rectangle, anticlockwise from the front right of the -Y corner. r: one radius or four
    (front-left, front-right, back-right, back-left, seen from the front)."""
    rs = r if isinstance(r, (tuple, list)) else (r,) * 4
    out = []
    for (cx, cy, a0), rr in zip(((x1, y0, -90), (x1, y1, 0), (x0, y1, 90), (x0, y0, 180)), rs):
        sx, sy = (-1 if cx == x1 else 1), (1 if cy == y0 else -1)
        c = (cx + sx * rr, cy + sy * rr)
        if rr < 1e-6:
            out.append((cx, cy))
            continue
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            out.append((c[0] + rr * math.cos(a), c[1] + rr * math.sin(a)))
    if step:
        res = []
        for i, p in enumerate(out):
            q = out[(i + 1) % len(out)]
            L = math.dist(p, q)
            m = max(1, round(L / step))
            res += [(p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m) for k in range(m)]
        out = res
    return out


def frame(o, right, up=(0, 0, 1)):
    """A wall's own axes: F(u along it, v up, d out from it)."""
    o, r, z = Vector(o), Vector(right).normalized(), Vector(up).normalized()
    n = r.cross(z)
    return lambda u, v, d=0.0: tuple(o + r * u + z * v + n * d)


def lbox(M, F, u0, u1, v0, v1, d0, d1, col, kind=None, skip="k", top=None):
    """A box on a wall (skip k: its back, against the wall)."""
    M.box(d0, d1, u0, u1, v0, v1, col, kind, skip, top, frame=lambda d, u, v: F(u, v, d))


def lquad(M, F, u0, u1, v0, v1, d, col, kind=None):
    M.face([F(u0, v0, d), F(u1, v0, d), F(u1, v1, d), F(u0, v1, d)], col, kind)


# A one-line font (height 1, width as given) for neon tubes and painted lettering.
FONT = {
    "A": (.6, [[(0, 0), (0, .65), (.3, 1), (.6, .65), (.6, 0)], [(0, .38), (.6, .38)]]),
    "B": (.58, [[(0, 0), (0, 1), (.42, 1), (.54, .88), (.54, .64), (.42, .53), (0, .53)], [(.42, .53), (.58, .4), (.58, .13), (.44, 0), (0, 0)]]),
    "C": (.58, [[(.58, .84), (.42, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.42, 0), (.58, .16)]]),
    "D": (.6, [[(0, 0), (0, 1), (.36, 1), (.6, .76), (.6, .24), (.36, 0), (0, 0)]]),
    "E": (.52, [[(.52, 0), (0, 0), (0, 1), (.52, 1)], [(0, .52), (.42, .52)]]),
    "F": (.52, [[(0, 0), (0, 1), (.52, 1)], [(0, .52), (.42, .52)]]),
    "G": (.6, [[(.58, .84), (.42, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .46), (.34, .46)]]),
    "H": (.58, [[(0, 0), (0, 1)], [(.58, 0), (.58, 1)], [(0, .52), (.58, .52)]]),
    "I": (.06, [[(.03, 0), (.03, 1)]]),
    "K": (.56, [[(0, 0), (0, 1)], [(.54, 1), (0, .42)], [(.2, .62), (.56, 0)]]),
    "L": (.5, [[(0, 1), (0, 0), (.5, 0)]]),
    "M": (.7, [[(0, 0), (0, 1), (.35, .45), (.7, 1), (.7, 0)]]),
    "N": (.6, [[(0, 0), (0, 1), (.6, 0), (.6, 1)]]),
    "O": (.62, [[(.16, 0), (0, .18), (0, .82), (.16, 1), (.46, 1), (.62, .82), (.62, .18), (.46, 0), (.16, 0)]]),
    "P": (.56, [[(0, 0), (0, 1), (.42, 1), (.56, .86), (.56, .6), (.42, .46), (0, .46)]]),
    "R": (.58, [[(0, 0), (0, 1), (.42, 1), (.56, .86), (.56, .62), (.42, .48), (0, .48)], [(.3, .48), (.58, 0)]]),
    "S": (.56, [[(.56, .86), (.42, 1), (.14, 1), (0, .86), (0, .64), (.14, .53), (.42, .47), (.56, .36), (.56, .14), (.42, 0), (.14, 0), (0, .14)]]),
    "T": (.6, [[(.3, 0), (.3, 1)], [(0, 1), (.6, 1)]]),
    "U": (.6, [[(0, 1), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, 1)]]),
    "V": (.6, [[(0, 1), (.3, 0), (.6, 1)]]),
    "W": (.8, [[(0, 1), (.2, 0), (.4, .7), (.6, 0), (.8, 1)]]),
    "Y": (.6, [[(0, 1), (.3, .5), (.6, 1)], [(.3, .5), (.3, 0)]]),
    "2": (.56, [[(0, .84), (.14, 1), (.42, 1), (.56, .84), (.56, .62), (0, 0), (.56, 0)]]),
    "4": (.6, [[(.44, 0), (.44, 1), (0, .3), (.6, .3)]]),
    "1": (.24, [[(0, .8), (.2, 1), (.2, 0)]]),
    "5": (.56, [[(.54, 1), (.04, 1), (0, .54), (.36, .6), (.56, .44), (.56, .16), (.42, 0), (.14, 0), (0, .14)]]),
    "9": (.56, [[(.56, .56), (.42, .44), (.14, .44), (0, .58), (0, .86), (.14, 1), (.42, 1), (.56, .86), (.56, .2), (.4, 0), (.1, 0)]]),
    ".": (.08, [[(.04, 0), (.04, .1)]]),
}


def width(text, h, gap=0.22):
    return sum((FONT[c][0] if c != " " else 0.3) + gap for c in text) * h - gap * h


def write(M, F, text, u, v, h, col, w=0.05, d=0.02, centre=True, kind="flat", gap=0.22, neon=None, dead=(), mark=True):
    """Lettering on a wall frame: flat strokes, or neon tubes (neon=radius). dead: letters left dark."""
    before = len(M.f)
    if centre:
        u -= width(text, h, gap) / 2
    for k, c in enumerate(text):
        if c == " ":
            u += (0.3 + gap) * h
            continue
        cw, strokes = FONT[c]
        for s in strokes:
            pts = [(u + a * h, v + b * h) for a, b in s]
            if neon:
                off = k in dead
                M.tube([F(a, b, d) for a, b in pts], neon, P["deadtube"] if off else col, 4, None if off else "glow")
                continue
            for (a0, b0), (a1, b1) in zip(pts, pts[1:]):
                L = math.hypot(a1 - a0, b1 - b0)
                tx, ty = (a1 - a0) / L * w / 2, (b1 - b0) / L * w / 2
                a0, b0, a1, b1 = a0 - tx * .8, b0 - ty * .8, a1 + tx * .8, b1 + ty * .8
                M.face([F(a0 + ty, b0 - tx, d), F(a1 + ty, b1 - tx, d), F(a1 - ty, b1 + tx, d), F(a0 - ty, b0 + tx, d)], col, kind)
        u += (cw + gap) * h
    if mark:
        M.lettering(before)


# ---- things found at more than one place ------------------------------------------------------------
def crow(M, x, y, z, a):
    """Perched at (x, y, z), looking along bearing a."""
    ca, sa = math.cos(a), math.sin(a)
    T = lambda p: (x + p[0] * ca - p[1] * sa, y + p[0] * sa + p[1] * ca, z + p[2])
    prof = [(-.3, .06, .02), (-.12, .12, .07), (.04, .17, .085), (.13, .24, .055), (.19, .29, .05), (.24, .285, .02)]
    c = rgb("#14161b")
    rings = [[T((px, py * r, pz + pp * r)) for py, pp in ((0, -1), (.9, -.2), (.6, .8), (-.6, .8), (-.9, -.2))] for px, pz, r in prof]
    for A, B in zip(rings, rings[1:]):
        for k in range(5):
            M.face([A[k], A[(k + 1) % 5], B[(k + 1) % 5], B[k]][::1], c)
    M.face(rings[0][::-1], c)
    tip = T((.33, 0, .27))
    for k in range(5):
        M.face([rings[-1][k], rings[-1][(k + 1) % 5], tip], rgb("#3a3526"))


def bag(M, x, y, r, z, c="bag"):
    """A tied bin bag, r across its half."""
    n = 9
    w = [R.uniform(.85, 1.12) for _ in range(n)]
    prof = [(.62, 0), (1.0, .28), (.92, .62), (.5, .95), (.1, 1.12), (.2, 1.3)]
    rings = [[(x + math.cos(2 * math.pi * k / n) * r * a * w[(k + i) % n], y + math.sin(2 * math.pi * k / n) * r * a * w[(k + i) % n], z + h * r * .95) for k in range(n)] for i, (a, h) in enumerate(prof)]
    for P0, P1 in zip(rings, rings[1:]):
        for k in range(n):
            M.face([P0[k], P0[(k + 1) % n], P1[(k + 1) % n], P1[k]], jit(P[c], .25))
    M.face(rings[-1], P[c])


def crate(M, x, y, z, a, c, s=.36):
    """A milk crate, turned by a."""
    ca, sa = math.cos(a), math.sin(a)
    T = lambda px, py, pz: (x + px * ca - py * sa, y + px * sa + py * ca, z + pz)
    for zz in (0, .13, .24):
        M.box(-s / 2, s / 2, -s / 2, s / 2, zz, zz + .075, P[c], skip="bt", frame=T)
        M.box(-s / 2 + .025, s / 2 - .025, -s / 2 + .025, s / 2 - .025, zz + .07, zz + .075, mul(P[c], .4), skip="bfklr", frame=T)


def tyre(M, c, axis, r=.33, w=.2, n=10, col=None):
    """A bare tyre: c its middle, axis across its width."""
    c, a = Vector(c), Vector(axis).normalized()
    u = a.orthogonal().normalized()
    v = a.cross(u)
    prof = [(r * .58, -w * .4), (r * .94, -w * .5), (r, 0), (r * .94, w * .5), (r * .58, w * .4), (r * .55, 0)]
    rings = [[c + a * h + (u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * q for k in range(n)] for q, h in prof]
    for i in range(len(prof)):
        A, B = rings[i], rings[(i + 1) % len(prof)]
        for k in range(n):
            j = (k + 1) % n
            M.face([A[k], A[j], B[j], B[k]], col or P["black"])


# ---- light and dirt, baked into the colours ----------------------------------------------------
def bake(M, lamps):
    """Per corner: ambient occlusion, false reflections on the steel, rust, streaks and grime, and what the lit things
    throw on what's near them: lamps [(where, colour, strength, reach)]."""
    tris = []
    for ids, _, kind in M.f:
        if kind == "wire":
            continue
        for k in range(1, len(ids) - 1):
            tris.append((ids[0], ids[k], ids[k + 1]))
    tree = BVHTree.FromPolygons([tuple(v) for v in M.v], tris)
    N = 40
    dirs = []
    for k in range(N):                                            # a cosine-weighted spiral over the hemisphere
        r, a = math.sqrt((k + .5) / N), k * 2.39996
        dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(max(0, 1 - r * r))))
    cache = {}

    def occ(vi, n, inward):
        key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in cache:
            t = n.orthogonal().normalized()
            b = n.cross(t)
            o = M.v[vi] + n * .012 + inward * .03
            s = 0.0
            for d in dirs:
                w = t * d[0] + b * d[1] + n * d[2]
                h = tree.ray_cast(o, w, 2.2)
                if h[0] is not None:
                    s += 1 - h[3] / 2.2
            cache[key] = 1 - s / N
        return cache[key]

    def fbm(p, f):
        return noise.noise(p * f) * .65 + noise.noise(p * f * 2.7) * .35

    def spill(c, p, n):
        for at, hue, k, reach in lamps:
            d = Vector(at) - p
            f = max(0.0, 1 - d.length / reach) ** 1.5 * max(0.0, .25 + .75 * d.normalized().dot(n)) * k
            c = tuple(min(1.0, x * (1 + f * 1.4 * h) + f * .10 * h) for x, h in zip(c, hue))
        return c

    out = []
    for ids, col, kind in M.f:
        pts = [M.v[i] for i in ids]
        if kind == "glow":
            out.append([col] * len(ids))
            continue
        n = geometry.normal(pts)
        mid = sum(pts, Vector()) / len(pts)
        cs = []
        for i, p in zip(ids, pts):
            c = col
            if kind in ("chrome", "roof"):
                # Steel mirrors a pale sky above, a dark tree line, the lot below.
                z = n.z
                k = 1.18 + .25 * z if z > .25 else (.62 + 1.1 * max(0, z) + .28 * abs(n.x * .8 + n.y * .6) if z > -.2 else .42)
                c = mul(mix(c, rgb("#8fa3b4"), .25), k)
                if kind == "roof":
                    c = mul(c, .72)                               # dulled: it faces the moon
                r = fbm(p + Vector((3, 1, 7)), .75 if kind == "roof" else 1.1)
                t = max(0, min(1, (r - (.1 if kind == "roof" else .24)) * 3.2))
                c = mix(c, P["rust"], t * (.75 if kind == "roof" else .55))
            if kind != "flat":
                c = mul(c, 1 + .16 * fbm(p, .9))
                a = occ(i, n, (mid - p).normalized())
                c = tuple(x * y for x, y in zip(c, mix((.30, .31, .37), (1.0, 1.0, 1.0), a ** 1.15)))
                if kind != "ground" and p.z < 1.3 and abs(n.z) < .7:     # splashed mud along the foot of things
                    c = mix(c, rgb("#3d352b"), .5 * (1.3 - p.z) / 1.15)
            cs.append(spill(c, p, n))
        out.append(cs)
    return out


def to_object(M, name, coll, colours=None, mats=()):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in M.v], [], [f[0] for f in M.f])
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", [1 if (f[2] == "glow" and mats) else 0 for f in M.f])
    if colours:
        att = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        flat = []
        for cs in colours:
            for c in cs:
                flat += [min(1, max(0, x)) for x in c] + [1.0]
        att.data.foreach_set("color_srgb", flat)
        me.color_attributes.active_color = att
        me.color_attributes.render_color_index = 0
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(33))         # curves read round, edges stay crisp
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def material(name, glow=False):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = 1.0
    a = m.node_tree.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "Col"
    m.node_tree.links.new(a.outputs["Color"], b.inputs["Base Color"])
    if glow:                                                      # how the game knows it: an emissive material
        b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        b.inputs["Emission Strength"].default_value = 1.0
    m.use_backface_culling = True
    return m


def build(name, budget, parts, shadow, lamps, blend=None, glb=None):
    """parts: functions that each add to the mesh, in order. shadow: makes the stand-in. Writes the .blend and .glb."""
    blend, glb = blend or paths(name)[0], glb or paths(name)[1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new(name)
    sc.collection.children.link(coll)
    M = Mesh()
    for f in parts:
        f(M)
    total = M.tris()
    for part, n in M.log:
        print(f"  {part:24s} {n:6d}")
    S = shadow()
    glowing = sum(len(f[0]) - 2 for f in M.f if f[2] == "glow")
    lo = [min(v[k] for v in M.v) for k in range(3)]
    hi = [max(v[k] for v in M.v) for k in range(3)]
    print(f"BODY {name}: {total} triangles of {budget} ({glowing} glowing); shadow {S.tris()}; bounds {[round(x, 2) for x in lo + hi]}")
    ob = to_object(M, name, coll, bake(M, lamps), (material(name), material(f"{name}_glow", True)))
    ob["text_boxes"] = json.dumps(M.text)
    sh = to_object(S, "shadow", coll)
    sh.display_type = "WIRE"
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="prop")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o in (ob, sh))
    bpy.context.view_layer.objects.active = ob
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED {name}: {os.path.getsize(glb) / 1024:.0f} KB")
    if total > budget:
        print("OVER BUDGET")


def cli(script, name, make):
    """Run make(blend, glb) from the command line (python <script> or blender --python <script> -- ...)."""
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else (sys.argv[1:] if os.path.abspath(script) == os.path.abspath(sys.argv[0]) else [])
    ap = argparse.ArgumentParser(prog=os.path.basename(script))
    ap.add_argument("--blend", default=paths(name)[0])
    ap.add_argument("--glb", default=paths(name)[1])
    a = ap.parse_args(argv)
    make(a.blend, a.glb)
