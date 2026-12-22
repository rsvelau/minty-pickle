"""Midnight Shift: the Shuttered diner (Blender 5.3), a premade building (docs/ASSET_BUDGET.md).

A streamlined 1950s railcar diner, long closed: fluted stainless steel, red enamel and cream porcelain, a glass-block
vestibule under a stepped neon fin with a giant coffee cup, DINER in channel letters on the roof (the N dead, the R
hanging), one booth still lit, plywood and a smashed window, a block kitchen behind, its dumpster and junk, and a
roadside sign on the corner of a cracked parking lot.

2 x 3 spaces: 12.88 m deep (X) x 19.32 m long (Y), facing +X, origin at the base centre. Budget: 15,000 triangles, a
`shadow` stand-in, one material + one glow, no textures: every colour (with ambient occlusion, grime and rust baked
in) is in the `Col` attribute.

  python make_diner.py [--blend ...] [--glb ...]        (the bpy module), or
  blender --background --factory-startup --python make_diner.py -- [...]
  node meshopt_glb.mjs --building ../../public/models/props/diner.glb       (always: the export alone is ~1 MB)

`text_boxes` on the mesh (glTF extras): the bounds of every piece of lettering, [x0, y0, z0, x1, y1, z1] in Blender
axes, so the game can keep the signs readable when a building is laid flipped (render/landmarks.js).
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

BLEND = os.path.join(HERE, "models", "diner.blend")
GLB = os.path.join(REPO, "public", "models", "props", "diner.glb")
BUDGET = 15000
R = random.Random(1957)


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


# The roof letters: solid outlines (height 1) with their holes, and where the neon runs.
BLOCK = {
    "D": (.75, [[(0, 0), (.42, 0), (.66, .12), (.75, .35), (.75, .65), (.66, .88), (.42, 1), (0, 1)],
                [(.24, .22), (.24, .78), (.40, .78), (.49, .70), (.51, .6), (.51, .4), (.49, .3), (.40, .22)]],
          [[(.12, .11), (.12, .89), (.42, .89), (.58, .78), (.63, .62), (.63, .38), (.58, .22), (.42, .11), (.12, .11)]]),
    "I": (.26, [[(0, 0), (.26, 0), (.26, 1), (0, 1)]], [[(.13, .09), (.13, .91)]]),
    "N": (.78, [[(0, 0), (.24, 0), (.24, .56), (.54, 0), (.78, 0), (.78, 1), (.54, 1), (.54, .44), (.24, 1), (0, 1)]],
          [[(.12, .09), (.12, .91), (.66, .09), (.66, .91)]]),
    "E": (.62, [[(0, 0), (.62, 0), (.62, .22), (.24, .22), (.24, .40), (.54, .40), (.54, .60), (.24, .60), (.24, .78), (.62, .78), (.62, 1), (0, 1)]],
          [[(.54, .11), (.12, .11), (.12, .89), (.54, .89)], [(.12, .5), (.46, .5)]]),
    "R": (.76, [[(0, 0), (.24, 0), (.24, .36), (.34, .36), (.50, 0), (.76, 0), (.57, .41), (.70, .52), (.74, .68), (.70, .86), (.58, .97), (.42, 1), (0, 1)],
                [(.24, .56), (.24, .80), (.40, .80), (.49, .75), (.50, .68), (.49, .61), (.40, .56)]],
          [[(.12, .09), (.12, .9), (.42, .9), (.58, .82), (.62, .68), (.58, .54), (.42, .46), (.12, .46)], [(.42, .46), (.60, .09)]]),
}

# ---- the plan -----------------------------------------------------------------------------------
LX, LY = 6.44, 9.66                       # the lot, half
CX0, CX1, CY0, CY1, CR = -3.2, 2.0, -8.4, 6.6, 1.4     # the car
G0, WALK = 0.15, 0.27                     # lot and pavement level
Z = dict(base=0.72, sill=1.72, band=1.98, head=3.24, eave=3.74, roof=3.92)
VY, VW, VX = 0.6, 1.35, 3.5               # the vestibule: centre, half width, front
AX0, AY0, AY1, AH = -5.95, -5.4, 3.0, 3.35             # the kitchen annex
ROOF_H, ROOF_IN = 0.98, 2.82


def roof_z(x):
    d = min(CX1 + 0.22 - x, x - CX0 + 0.22)
    t = max(0.0, min(1.0, d / ROOF_IN))
    return Z["roof"] + ROOF_H * math.sqrt(1 - (1 - t) ** 2)


def lot(M):
    # Patched asphalt, slab by slab; the skirt round it.
    nx, ny = 8, 12
    for i in range(nx):
        for j in range(ny):
            x0, x1 = -LX + 2 * LX * i / nx, -LX + 2 * LX * (i + 1) / nx
            y0, y1 = -LY + 2 * LY * j / ny, -LY + 2 * LY * (j + 1) / ny
            if x0 > CX0 and x1 < CX1 and y0 > CY0 + .5 and y1 < CY1 - .5:
                continue                                          # under the building
            M.face([(x0, y0, G0), (x1, y0, G0), (x1, y1, G0), (x0, y1, G0)], jit(P["asphalt"], .05), "ground")
    M.box(-LX, LX, -LY, LY, 0, G0, P["asphalt2"], "ground", skip="bt")
    # Parking bays: worn lines, wheel stops.
    for y in (-8.6, -6.0, -3.4, 3.1, 5.7):
        x = 4.0
        while x < 6.25:
            L = R.uniform(.35, .8)
            if R.random() < .85:
                w = R.uniform(.05, .07)
                M.face([(x, y - w, G0 + .02), (min(6.35, x + L), y - w, G0 + .02), (min(6.35, x + L), y + w, G0 + .02), (x, y + w, G0 + .02)], mul(P["line"], R.uniform(.6, .95)), "flat")
            x += L + R.uniform(.03, .14)
    for y, a in ((-7.3, 0), (-4.7, .16), (4.4, -.05)):
        ca, sa = math.cos(a), math.sin(a)
        F = lambda x, yy, z, y=y, ca=ca, sa=sa: (4.25 + x * ca - yy * sa, y + x * sa + yy * ca, z)
        # A trapezoid bar, painted ends.
        prof = [(-.11, G0), (.11, G0), (.07, G0 + .15), (-.07, G0 + .15)]
        for y0, y1, c in ((-.95, -.6, "yellow"), (-.6, .6, "walk"), (.6, .95, "yellow")):
            for (a0, z0), (a1, z1) in ((prof[1], prof[2]), (prof[2], prof[3]), (prof[3], prof[0])):
                M.face([F(a0, y0, z0), F(a0, y1, z0), F(a1, y1, z1), F(a1, y0, z1)], mul(P[c], .8))
        M.face([F(*p[:1], -.95, p[1]) for p in prof], mul(P["yellow"], .7))
        M.face([F(*p[:1], .95, p[1]) for p in prof][::-1], mul(P["yellow"], .7))
    # Cracks, stains, a puddle.
    def crack(x, y, a, n, w=.035):
        prev = None
        for k in range(n):
            t = w * (1 - k / n) + .006
            nx_, ny_ = -math.sin(a) * t, math.cos(a) * t
            cur = ((x + nx_, y + ny_, G0 + .02), (x - nx_, y - ny_, G0 + .02))
            if prev:
                M.face([prev[1], cur[1], cur[0], prev[0]], P["crack"], "flat")
            prev = cur
            a += R.uniform(-.75, .75)
            L = R.uniform(.25, .6)
            x, y = max(-6.3, min(6.3, x + math.cos(a) * L)), max(-9.5, min(9.5, y + math.sin(a) * L))
    for c in ((6.2, -5.2, 2.7, 7), (4.6, -2.2, .4, 5), (5.0, 1.9, -.6, 7), (3.9, 6.4, .9, 8), (-4.6, -8.9, 1.0, 7), (-6.2, 7.4, .3, 9), (-3.6, 8.2, -.7, 6), (6.2, 4.0, 2.2, 5)):
        crack(*c)

    def blob(x, y, rx, ry, col, z, n=11):
        M.face([(x + math.cos(2 * math.pi * k / n) * rx * (r := R.uniform(.75, 1.1)), y + math.sin(2 * math.pi * k / n) * ry * r, G0 + z) for k in range(n)], col, "flat")
    blob(5.2, -7.2, .5, .7, mul(P["asphalt2"], .62), .022)
    blob(5.35, 4.5, .55, .4, mul(P["asphalt2"], .6), .022)
    blob(5.3, .4, .75, 1.15, rgb("#1c2836"), .022, 14)            # a puddle under the sign's light
    blob(5.35, .5, .45, .75, rgb("#2c4356"), .04, 12)
    blob(-4.7, 7.9, .8, .6, mul(P["asphalt2"], .6), .022)
    M.mark("lot")

    # The pavement along the front: slabs, a kerb, one heaved.
    y = -8.9
    while y < 7.3:
        w = 1.35
        for x0, x1 in ((1.7, 2.75), (2.77, 3.72)):
            lift = .05 if (abs(y + 6.2) < .3 and x0 > 2) else 0
            c = jit(P["walk"], .08)
            M.face([(x0, y + .012, WALK), (x1, y + .012, WALK + lift), (x1, y + w - .012, WALK + lift * .3), (x0, y + w - .012, WALK)], c, "ground")
        y += w
    M.box(1.7, 3.72, -8.9, 7.3, G0, WALK - .012, P["walk2"], "ground", top=P["crack"])
    M.mark("pavement")


def body(M):
    base = rrect(CX0, CX1, CY0, CY1, CR, 6)
    hid = lambda p: (p.x > CX1 - .05 and abs(p.y - VY) < VW) or (p.x < CX0 + .05 and AY0 < p.y < AY1)
    # Brick footing, course by course.
    foot = rrect(CX0 + .1, CX1 - .1, CY0 + .1, CY1 - .1, CR - .1, 4, step=.62)
    for k in range(3):
        z0 = G0 + k * .19
        M.wall(foot, z0, z0 + .19, P["brick"] if k % 2 else P["brick2"], skip=hid, jitter=.16)
    # Steel sill rail, the flutes, the enamel belt with its chrome beads.
    fine = rrect(CX0, CX1, CY0, CY1, CR, 6, step=.6)
    rail = lambda z, h, d, col="steel", o=base: (M.wall(o, z, z + h, P[col], "chrome", hid, d, d), M.wall(o, z + h, z + h + d * .5, P[col], "chrome", hid, d, 0),
                                                 M.wall(o, z - d * .5, z, P[col], "chrome", hid, 0, d))
    rail(Z["base"], .09, .07)
    pts = rrect(CX0, CX1, CY0, CY1, CR, 7, step=.14)
    if len(pts) % 2:
        pts.pop(1)
    a = push(pts, 0)
    b = push(pts, .05)
    zig = [a[i] if i % 2 else b[i] for i in range(len(pts))]
    M.wall(zig, Z["base"] + .12, Z["sill"], P["steel"], "chrome", hid)
    M.wall(fine, Z["sill"], Z["band"], P["red"], None, hid, .03, .03)
    rail(Z["sill"], .045, .075)
    rail(Z["band"] - .06, .06, .075)
    M.mark("car: panels")

    # The window band: the front, both ends, the back; curved glass at the corners.
    def window(F, u0, u1, look="glass", bars=0, h0=Z["band"], h1=Z["head"]):
        t = .055
        for q, hid_ in (((u0, u1, h0, h0 + t), "k"), ((u0, u1, h1 - t, h1), "k"), ((u0, u0 + t, h0 + t, h1 - t), "ktb"), ((u1 - t, u1, h0 + t, h1 - t), "ktb")):
            lbox(M, F, *q, 0, .05, P["steel"], "chrome", skip=hid_)
        D = -.1
        a0, a1, b0, b1 = u0 + t, u1 - t, h0 + t, h1 - t
        rv = mul(P["steel2"], .7)
        M.face([F(a0, b0, 0), F(a1, b0, 0), F(a1, b0, D), F(a0, b0, D)], rv)
        M.face([F(a0, b1, D), F(a1, b1, D), F(a1, b1, 0), F(a0, b1, 0)], rv)
        M.face([F(a0, b0, D), F(a0, b1, D), F(a0, b1, 0), F(a0, b0, 0)], rv)
        M.face([F(a1, b0, 0), F(a1, b1, 0), F(a1, b1, D), F(a1, b0, D)], rv)
        if look == "open":
            return a0, a1, b0, b1
        W, H = a1 - a0, b1 - b0
        if look == "smashed":
            lquad(M, F, a0, a1, b0, b1, D - .25, P["dark"], "flat")
            for q in (((a0, b0), (a1, b0)), ((a1, b0), (a1, b1)), ((a1, b1), (a0, b1)), ((a0, b1), (a0, b0))):
                (ua, va), (ub, vb) = q
                n = 5
                for k in range(n):
                    p0 = (ua + (ub - ua) * k / n, va + (vb - va) * k / n)
                    p1 = (ua + (ub - ua) * (k + 1) / n, va + (vb - va) * (k + 1) / n)
                    s = R.uniform(.12, .42)
                    m_ = (p0[0] + (p1[0] - p0[0]) * R.uniform(.2, .8), p0[1] + (p1[1] - p0[1]) * R.uniform(.2, .8))
                    tip = (m_[0] + ((a0 + a1) / 2 - m_[0]) * s * 1.3, m_[1] + ((b0 + b1) / 2 - m_[1]) * s * 1.3)
                    M.face([F(*p0, D), F(*p1, D), F(*tip, D)], jit(P["glass2"], .3), "flat")
            return a0, a1, b0, b1
        # Dark glass, lighter to the top, with a slanting sheen.
        lquad(M, F, a0, a1, b0, b0 + H * .55, D, P["glass"], "flat")
        lquad(M, F, a0, a1, b0 + H * .55, b1, D, mix(P["glass"], P["glass2"], .5), "flat")
        s0 = a0 + W * .18
        M.face([F(s0, b0, D + .02), F(s0 + W * .16, b0, D + .02), F(s0 + W * .16 + H * .42, b1, D + .02), F(s0 + H * .42, b1, D + .02)], P["glass2"], "flat")
        M.face([F(s0 + W * .22, b0, D + .02), F(s0 + W * .26, b0, D + .02), F(s0 + W * .26 + H * .42, b1, D + .02), F(s0 + W * .22 + H * .42, b1, D + .02)], mul(P["glass2"], .85), "flat")
        if look == "blinds":
            n = 8
            sag = R.uniform(-.13, .13)
            for k in range(n):
                v = b1 - .06 - k * .085
                w = sag * k / n
                M.face([F(a0 + .02, v - .05 - w, D + .05), F(a1 - .02, v - .05 + w, D + .05), F(a1 - .02, v + w, D + .035), F(a0 + .02, v - w, D + .035)], jit(P["cream2"], .1))
        if look == "boards":
            v = b0 + .02
            while v < b1 - .12:
                h, s = R.uniform(.19, .26), R.uniform(-.07, .07)
                g = [(a0 - .1, v - s), (a1 + .1, v + s), (a1 + .1, v + s + h), (a0 - .1, v - s + h)]
                c = jit(P["ply"] if R.random() < .6 else P["ply2"], .12)
                M.face([F(u, w, .1) for u, w in g], c)
                M.face([F(*g[3], .1), F(*g[2], .1), F(*g[2], .055), F(*g[3], .055)], mul(c, 1.1))
                M.face([F(*g[0], .055), F(*g[1], .055), F(*g[1], .1), F(*g[0], .1)], mul(c, .5))
                v += h + R.uniform(.02, .1)
        if bars:
            for k in range(1, bars):
                u = u0 + (u1 - u0) * k / bars
                M.tube([F(u, h0 - .03, .08), F(u, h1 + .03, .08)], .014, P["rust2"], 3)
        return a0, a1, b0, b1

    def run(F, L, wins):
        """A straight stretch of the band: cream porcelain piers between windows [(centre, width, look)]."""
        u, out = 0, []
        for c, w, look in wins:
            pier(F, u, c - w / 2)
            out.append(window(F, c - w / 2, c + w / 2, look))
            u = c + w / 2
        pier(F, u, L)
        return out

    def pier(F, u0, u1):
        if u1 - u0 < .01:
            return
        zs = (Z["band"], (Z["band"] + Z["head"]) / 2, Z["head"])
        for a_, b_ in zip(zs, zs[1:]):
            lquad(M, F, u0, u1, a_, b_, 0, P["cream"])

    y0, y1 = CY0 + CR, CY1 - CR
    front = frame((CX1, y0, 0), (0, 1, 0))
    big = run(front, VY - VW - y0, [(.78, 1.25, "boards"), (2.98, 2.72, "open"), (5.22, 1.25, "blinds")])[1]
    run(frame((CX1, VY + VW, 0), (0, 1, 0)), y1 - VY - VW, [(.88, 1.35, "smashed"), (2.42, 1.35, "blinds")])
    run(frame((CX1 - CR, CY1, 0), (-1, 0, 0)), CX1 - CX0 - 2 * CR, [(.62, .98, "blinds"), (1.78, .98, "glass")])
    run(frame((CX0 + CR, CY0, 0), (1, 0, 0)), CX1 - CX0 - 2 * CR, [(.62, .98, "glass"), (1.78, .98, "boards")])
    back = frame((CX0, y1, 0), (0, -1, 0))
    run(back, y1 - AY1, [(1.1, 1.1, "glass")])
    run(frame((CX0, AY0, 0), (0, -1, 0)), AY0 - y0, [(.8, .95, "boards")])
    arcs = rrect(CX0, CX1, CY0, CY1, CR, 6)
    for c in range(4):                                            # the four corners, 7 points each
        arc = arcs[c * 7:c * 7 + 7]
        for k in range(6):
            p, q = Vector(arc[k]), Vector(arc[k + 1])
            F = frame((*p, 0), (*(q - p), 0))
            L = (q - p).length
            if k in (0, 5):
                pier(F, 0, L)
                continue
            lquad(M, F, 0, L, Z["band"] + .06, Z["band"] + .7, -.03, P["glass"], "flat")
            lquad(M, F, 0, L, Z["band"] + .7, Z["head"] - .06, -.03, mix(P["glass"], P["glass2"], .3 + .2 * (k % 3)), "flat")
            for v in (Z["band"], Z["head"] - .06):
                lbox(M, F, 0, L, v, v + .06, -.03, .04, P["steel"], "chrome", skip="klr")
            if k in (1, 3):
                lbox(M, F, -.03, .03, Z["band"] + .06, Z["head"] - .06, -.03, .04, P["steel"], "chrome", skip="ktb")
            if k == 4:
                lbox(M, F, L - .03, L + .03, Z["band"] + .06, Z["head"] - .06, -.03, .04, P["steel"], "chrome", skip="ktb")
    M.mark("car: windows")

    # The fascia over them, its lettering, the cornice and the neon round the eave.
    M.wall(fine, Z["head"], Z["eave"], P["cream"], None, hid, .02, .02)
    rail(Z["head"] + .02, .05, .06)
    write(M, front, "COFFEE", .95, Z["head"] + .14, .27, P["red"], .055, .045)
    write(M, front, "BURGERS", 2.98, Z["head"] + .14, .27, P["red"], .055, .045)
    write(M, front, "SHAKES", 4.98, Z["head"] + .14, .27, P["red"], .055, .045)
    write(M, frame((CX1, VY + VW, 0), (0, 1, 0)), "HOME MADE PIE", 1.98, Z["head"] + .14, .27, P["red"], .055, .045)
    all_ = lambda p: False
    M.wall(base, Z["eave"], Z["eave"] + .02, P["steel2"], "chrome", all_, .02, .22)
    M.wall(base, Z["eave"] + .02, Z["roof"], P["steel"], "chrome", all_, .22, .22)
    tube_at = push(base, .27)
    n = len(tube_at)
    for z, col, gaps in ((Z["eave"] + .06, "cyan", {3, 9, 10, 21}), (Z["eave"] + .15, "pink", {0, 1, 13, 14})):
        for i in range(n):
            p, q = tube_at[i], tube_at[(i + 1) % n]
            long = math.dist(p, q) > 3
            m = 4 if long else 1
            for k in range(m):
                a_ = [p[j] + (q[j] - p[j]) * (k + .02) / m for j in (0, 1)]
                b_ = [p[j] + (q[j] - p[j]) * (k + .98 if long else k + 1) / m for j in (0, 1)]
                dead = i in gaps or (long and (i * 7 + k * 5 + (z > Z["eave"] + .1)) % 4 == 1)
                M.tube([(*a_, z), (*b_, z)], .024, P["deadtube"] if dead else G[col], 4, None if dead else "glow")
    lquad(M, frame((CX0, AY1, 0), (0, -1, 0)), 0, AY1 - AY0, AH, Z["eave"] + .01, .02, P["cream"])   # above the kitchen's roof
    M.mark("car: fascia, eave")

    # The roof: a stainless shell curving in from the eave all round, seams across it.
    outl = rrect(CX0 - .22, CX1 + .22, CY0 - .22, CY1 + .22, CR + .22, 5, step=1.3)
    cx = (CX0 + CX1) / 2
    ts = (0, .035, .13, .32, .62, 1.0)

    def shrink(t):
        """The outline drawn in by t of the half depth, towards the ridge."""
        out = []
        for x, y in outl:
            yy = y
            lo, hi = CY0 - .22 + ROOF_IN, CY1 + .22 - ROOF_IN
            ty = min(max(y, lo), hi)
            out.append((x + (cx - x) * t, yy + (ty - yy) * t))
        return out
    for t0, t1 in zip(ts, ts[1:]):
        A, B = shrink(t0), shrink(t1)
        za, zb = (Z["roof"] + ROOF_H * math.sqrt(1 - (1 - t) ** 2) for t in (t0, t1))
        for i in range(len(A)):
            j = (i + 1) % len(A)
            M.face([(*A[i], za), (*A[j], za), (*B[j], zb), (*B[i], zb)], P["steel"], "roof")
    xs = [CX1 + .22 - ROOF_IN * t for t in ts]
    xs = xs + [2 * cx - x for x in xs[-2::-1]]
    y = CY0 + 1.9
    while y < CY1 - 1.5:
        for x0, x1 in zip(xs, xs[1:]):
            z0, z1, h = roof_z(x0), roof_z(x1), .05
            M.face([(x0, y - .03, z0 + h), (x0, y + .03, z0 + h), (x1, y + .03, z1 + h), (x1, y - .03, z1 + h)], P["steel"], "roof")
            for s in (-1, 1):
                q = [(x0, y + s * .03, z0 - .01), (x1, y + s * .03, z1 - .01), (x1, y + s * .03, z1 + h), (x0, y + s * .03, z0 + h)]
                M.face(q if s < 0 else q[::-1], P["steel2"], "roof")
        y += 1.22
    M.mark("car: roof")
    booth(M, front, big)


def booth(M, F, hole):
    """The one lit booth, seen through the big window: baked in its own lamplight (the glowing material)."""
    a0, a1, b0, b1 = hole
    g = "glow"
    lo, top, D = 1.02, b1 + .05, -1.75
    # Its walls: warm near the lamp, falling off to the corners.
    c = (a0 + a1) / 2
    nu, nv = 6, 4

    def lit(u, v, d, base):
        r = math.dist((u, v * 1.0, d), (c, 2.55, -.8))
        return mix(G["shade"], base, max(.05, min(1, 1.5 - r * .72)))
    for i in range(nu):
        for k in range(nv):
            u0, u1 = a0 - .1 + (a1 - a0 + .2) * i / nu, a0 - .1 + (a1 - a0 + .2) * (i + 1) / nu
            v0, v1 = lo + (top - lo) * k / nv, lo + (top - lo) * (k + 1) / nv
            base = G["wall"] if k > 1 else mix(G["wall2"], G["seat"], .35)
            lquad(M, F, u0, u1, v0, v1, D, lit((u0 + u1) / 2, (v0 + v1) / 2, D, base), g)
    for u, s in ((a0 - .1, 1), (a1 + .1, -1)):
        for d0, d1 in ((D, D / 2), (D / 2, -.02)):
            q = [F(u, lo, d0), F(u, lo, d1), F(u, top, d1), F(u, top, d0)]
            M.face(q if s < 0 else q[::-1], lit(u, 2.4, (d0 + d1) / 2, G["wall"]), g)
    M.face([F(a0 - .1, lo, -.1), F(a1 + .1, lo, -.1), F(a1 + .1, lo, D), F(a0 - .1, lo, D)], G["dim"], g)
    M.face([F(a0 - .1, top, D), F(a1 + .1, top, D), F(a1 + .1, top, -.02), F(a0 - .1, top, -.02)], mul(G["wall2"], .8), g)
    # Two benches face to face: tufted red backs, piped tops.
    B = lambda *q, col, skip="b", t=None: lbox(M, F, *q, col, g, skip, t)
    for s in (-1, 1):
        e = c + s * (a1 - a0) / 2 * .98
        near = c + s * .62
        u0, u1 = sorted((e, near))
        B(u0, u1, lo, 1.72, D + .1, -.28, col=G["seat2"], t=G["seat"])
        w0, w1 = sorted((e, e - s * .2))
        for k in range(4):
            d0 = D + .1 + k * .34
            B(w0, w1, 1.72, 2.5, d0 + .012, d0 + .328, col=mul(G["seat"], 1.12 - .16 * (k % 2)), t=mul(G["seat"], 1.35))
        B(w0 - .02, w1 + .02, 2.5, 2.56, D + .09, -.26, col=G["amber"], t=G["warm"])
    # The table and what was left on it.
    B(c - .5, c + .5, 1.98, 2.04, D + .12, -.3, col=G["wall"], t=G["top"], skip="")
    B(c - .06, c + .06, lo, 1.98, -.95, -.83, col=G["dim"])
    o = lambda u, d: F(u, 2.04, d)
    M.lathe(o(c - .22, -.5), [(.07, .0), (.075, .13), (.06, .13), (.055, .1, G["shade"])], G["white"], 8, g)
    M.lathe(o(c + .2, -.62), [(.05, 0), (.17, .025), (.17, .035)], G["white"], 10, g)
    M.face([tuple(Vector(o(c + .2, -.62)) + Vector(p)) for p in ((-.1, -.07, .075), (.1, 0, .075), (-.1, .07, .075))], G["seat"], g)
    M.lathe(o(c + .02, -.95), [(.045, 0), (.045, .15), (.018, .22), (.018, .26)], G["red"], 6, g)
    M.lathe(o(c - .1, -.98), [(.045, 0), (.045, .15), (.018, .22), (.018, .26)], G["amber"], 6, g)
    # The lamp over it, a picture and a menu board on the wall.
    M.tube([F(c, top, -.85), F(c, 2.98, -.85)], .012, G["shade"], 3, g)
    M.lathe(F(c, 2.74, -.85), [(.24, 0, G["seat"]), (.2, .1, G["seat"]), (.07, .22, G["seat2"]), (.03, .26)], G["seat2"], 10, g)
    M.lathe(F(c, 2.66, -.85), [(.03, 0), (.08, .05), (.08, .1)], rgb("#fffbe6"), 8, g)
    lquad(M, F, c - .95, c - .35, 2.62, 3.02, D + .04, G["shade"], g)
    lquad(M, F, c - .9, c - .4, 2.67, 2.97, D + .06, rgb("#7fa8a0"), g)
    lquad(M, F, c + .4, c + 1.0, 2.6, 3.04, D + .04, G["shade"], g)
    for k in range(4):
        lquad(M, F, c + .46, c + .94 - .12 * (k % 2), 2.67 + k * .09, 2.70 + k * .09, D + .06, G["white"], g)
    # Slim mullions in front.
    for u in (a0 + (a1 - a0) / 3, a0 + 2 * (a1 - a0) / 3):
        lbox(M, F, u - .022, u + .022, b0, b1, -.08, .02, P["steel"], "chrome", skip="tb")
    M.mark("the lit booth")


def vestibule(M):
    y0, y1 = VY - VW, VY + VW
    side = lambda p: p.x < CX1 + .01
    dw = .74                                                       # half the doorway
    door = lambda p: side(p) or (p.x > VX - .01 and abs(p.y - VY) < dw)
    # A step, the kick wall, glass block round the corners, banded steel above.
    st = rrect(CX1, VX + .32, y0 - .12, y1 + .12, (.7, .7, 0, 0), 4)
    M.wall(st, WALK, WALK + .16, P["walk2"], None, side)
    M.cap(st, WALK + .16, P["walk"])
    z0 = WALK + .16
    full = rrect(CX1, VX, y0, y1, (.6, .6, 0, 0), 5)
    # Break the front run at the doorway.
    def split(ol):
        out = []
        for i, p in enumerate(ol):
            q = ol[(i + 1) % len(ol)]
            out.append(p)
            if abs(p[0] - VX) < .01 and abs(q[0] - VX) < .01:
                out += [(VX, VY - dw), (VX, VY + dw)]
        return out
    ol = split(full)
    M.wall(ol, z0, z0 + .5, P["red"], None, door, .02, .02)
    M.wall(ol, z0 + .5, z0 + .56, P["steel"], "chrome", door, .05, .05)
    M.wall(ol, z0 + .56, z0 + .58, P["steel"], "chrome", door, .05, 0)
    gb = split(rrect(CX1, VX, y0, y1, (.6, .6, 0, 0), 4))
    rows = 6
    zt = 2.98
    for i, p in enumerate(gb):
        q = gb[(i + 1) % len(gb)]
        mid = (Vector(p) + Vector(q)) / 2
        if door(mid):
            continue
        F = frame((*p, 0), (q[0] - p[0], q[1] - p[1], 0))
        L = math.dist(p, q)
        n = max(1, round(L / .3))
        for a in range(n):
            for k in range(rows):
                h = (zt - z0 - .58) / rows
                u0, u1, v0, v1 = L * a / n, L * (a + 1) / n, z0 + .58 + h * k, z0 + .58 + h * (k + 1)
                cc = jit(mix(rgb("#5f8f92"), rgb("#9cc3bd"), k / rows), .14)
                # Each block a shallow pyramid: catches the light in the middle.
                C = F((u0 + u1) / 2, (v0 + v1) / 2, .035)
                E = [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)]
                M.face([E[0], E[1], C], mul(cc, .72)), M.face([E[1], E[2], C], mul(cc, .95))
                M.face([E[2], E[3], C], mul(cc, 1.18)), M.face([E[3], E[0], C], mul(cc, .85))
    # The head: three speed lines under a flat canopy.
    M.wall(full, zt, 3.62, P["red"], None, side, .02, .02)
    for z in (3.0, 3.2, 3.4):
        M.wall(full, z, z + .07, P["steel"], "chrome", side, .07, .07)
        M.wall(full, z + .07, z + .1, P["steel"], "chrome", side, .07, .02)
    can = rrect(CX1, VX + .5, y0 - .3, y1 + .3, (.95, .95, 0, 0), 6)
    M.cap(can, 3.62, P["cream2"], None, up=False)
    M.wall(can, 3.62, 3.84, P["steel"], "chrome", side)
    M.cap(can, 3.84, P["steel2"], "roof")
    M.tube([(*p, 3.73) for p in push(can, .035)[:14]], .026, G["pink"], 4, "glow")
    M.face([(VX - .3, VY - .3, 3.6), (VX - .3, VY + .3, 3.6), (VX + .1, VY + .3, 3.6), (VX + .1, VY - .3, 3.6)][::-1], P["bulb"], "flat")

    # The doors: two leaves with porthole glass, push bars, a chain, a CLOSED sign.
    F = frame((VX, VY, 0), (0, 1, 0))
    D = -.12
    for u in (-dw, dw):
        q = [F(u, z0, D), F(u, z0, .02), F(u, zt, .02), F(u, zt, D)]
        M.face(q[::-1] if u < 0 else q, P["steel2"])
        lbox(M, F, u - .05, u + .05, z0, zt, 0, .06, P["steel"], "chrome", skip="kb")
    lquad(M, F, -dw, dw, 2.62, zt, D, P["glass"], "flat")               # the fanlight
    lbox(M, F, -dw, dw, 2.56, 2.63, D, -.02, P["steel"], "chrome")
    write(M, F, "24 HRS", 0, 2.70, .2, P["cream"], .035, D + .02)
    for s in (-1, 1):
        u0, u1 = sorted((s * .012, s * (dw - .05)))
        c = (u0 + u1) / 2
        circ = [(c + .2 * math.cos(2 * math.pi * k / 14), 1.88 + .3 * math.sin(2 * math.pi * k / 14)) for k in range(14)]
        E = lambda u, v, d=0: F(u, v, D + d)
        M.poly([[(u0, z0), (u1, z0), (u1, 2.56), (u0, 2.56)], circ[::-1]], E, P["red2"])
        M.face([F(u, v, D - .04) for u, v in circ], P["glass"], "flat")
        M.tube([F(u, v, D + .01) for u, v in circ], .022, P["steel"], 3, "chrome", closed=True)
        lbox(M, F, u0 + .03, u1 - .03, z0 + .03, z0 + .3, D, D + .02, P["steel"], "chrome")
        M.tube([F(c - .2, 1.36, D), F(c - .2, 1.36, D + .09), F(c + .2, 1.36, D + .09), F(c + .2, 1.36, D)], .018, P["steel"], 4, "chrome")
    M.tube([F(-.24, 1.38, D + .11), F(-.08, 1.24, D + .14), F(.06, 1.25, D + .14), F(.24, 1.38, D + .11)], .022, P["steel2"], 4)
    M.tube([F(-.24, 1.32, D + .11), F(-.02, 1.16, D + .14), F(.24, 1.32, D + .11)], .02, P["steel2"], 4)
    lbox(M, F, -.05, .05, 1.06, 1.18, D + .09, D + .15, P["yellow"])       # the padlock
    lbox(M, F, -.36, .36, 2.23, 2.47, D + .02, D + .06, P["black"])
    write(M, F, "CLOSED", 0, 2.29, .13, G["red"], .026, D + .08, kind="glow")
    # Handrails down the step.
    for s in (-1, 1):
        y = VY + s * 1.02
        M.tube([(VX + .12, y, z0), (VX + .12, y, 1.28), (VX + .55, y, 1.18), (VX + .55, y, WALK)], .024, P["steel"], 5, "chrome")
    M.mark("vestibule")

    # The fin over it: three steps of enamel and steel, EAT in neon, a cup of coffee on top.
    fins = [(.36, 7.15, 3.36, "red"), (.72, 6.25, 3.14, "cream"), (1.08, 5.35, 2.92, "teal")]
    for k, (hw, zt_, xf, col) in enumerate(fins):
        xb = 1.25 + .12 * k
        inner = fins[k - 1][0] if k else 0
        for s in ((-1, 1) if k else (0,)):
            u0, u1 = (-hw, hw) if not k else sorted((s * inner, s * hw))
            Fy = lambda u: VY + u
            # rounded shoulders to the front and back
            prof = [(xb, 3.84), (xf, 3.84), (xf, zt_ - .3), (xf - .09, zt_ - .09), (xf - .3, zt_), (xb + .3, zt_), (xb + .09, zt_ - .09), (xb, zt_ - .3)]
            if k == 0:
                prof = [(xb, 3.84), (xf, 3.84), (xf, zt_), (xb, zt_)]
            m = len(prof)
            for i in range(1, m):
                (xa, za), (xc, zc) = prof[i], prof[(i + 1) % m]
                edge = P["steel"]
                M.face([(xa, Fy(u0), za), (xa, Fy(u1), za), (xc, Fy(u1), zc), (xc, Fy(u0), zc)], edge if k else P[col], "chrome" if k else None)
            for u, sg in ((u0, -1), (u1, 1)):
                if k and sg != s:
                    continue
                q = [(x, Fy(u), z) for x, z in prof]
                M.face(q if sg < 0 else q[::-1], P[col])
            if k:
                u = (u0 + u1) / 2
                M.tube([(xf + .04, Fy(u), 3.95), (xf + .04, Fy(u), zt_ - .34), (xf - .28, Fy(u), zt_ + .035)], .032, G["pink"] if k == 1 else G["cyan"], 4, "glow")
    F = frame((3.36, VY, 0), (0, 1, 0))
    lbox(M, F, -.4, .4, 7.15, 7.24, -2.15, .06, P["steel"], "chrome", skip="b")
    for e in (-.36, .32):
        lbox(M, F, e, e + .04, 3.84, 7.15, 0, .05, P["steel"], "chrome")
    for k, c in enumerate("EAT"):
        write(M, F, c, 0, 6.18 - k * .88, .72, G["warm"], d=.08, neon=.034)
    # The cup.
    cz, cx_ = 7.24, 2.35
    M.lathe((cx_, VY, cz), [(.3, 0), (.72, .1), (.78, .16), (.74, .17)], P["cream"], 14)
    cup = [(.34, .17), (.42, .22), (.56, .42), (.63, .7, P["red"]), (.655, .84), (.67, 1.02), (.61, 1.02), (.59, .92, rgb("#2c1a10"))]
    M.lathe((cx_, VY, cz), cup, P["cream"], 14)
    M.tube([(cx_, VY + .6, cz + .86), (cx_, VY + .86, cz + .84), (cx_, VY + .98, cz + .66), (cx_, VY + .84, cz + .46), (cx_, VY + .55, cz + .42)], .065, P["cream"], 6)
    for dy, h in ((-.26, .8), (0, 1.1), (.26, .85)):
        M.tube([(cx_, VY + dy + .09 * math.sin(k * 1.35 + dy * 5), cz + 1.0 + h * k / 6) for k in range(7)], .028, G["white"], 4, "glow")
    M.mark("the fin and cup")


def roof_sign(M):
    h, base, x = 1.6, 5.0, 1.15
    text = "DINER"
    gap = .17
    total = sum(BLOCK[c][0] for c in text) + gap * 4
    u = -7.15
    # The scaffold: two rails, posts, braces back to the roof.
    y0, y1 = u - .15, u + total * h + .15
    for z in (base - .05, base + .62 * h):
        M.box(x - .27, x - .19, y0, y1, z - .04, z + .04, P["rust2"], skip="")
    for k in range(5):
        y = y0 + .3 + (y1 - y0 - .6) * k / 4
        M.tube([(x - .23, y, roof_z(x) - .05), (x - .23, y, base + h * .78)], .045, P["steel2"], 4)
        M.tube([(x - .23, y, base + h * .7), (x - 1.45, y, roof_z(x - 1.45) - .03)], .03, P["rust"], 4)
        if k < 4:
            yn = y0 + .3 + (y1 - y0 - .6) * (k + 1) / 4
            M.tube([(x - .23, y, roof_z(x)), (x - .23, yn, base + .55 * h)], .018, P["rust2"], 3)
    for k, c in enumerate(text):
        w, loops, neon = BLOCK[c]
        a = -.13 if c == "R" else 0.0                               # the R has lost a bolt
        ca, sa = math.cos(a), math.sin(a)
        drop = .16 if c == "R" else 0

        def F(p, q, d=0.0, u=u):
            p, q = p * h, (q - 1) * h
            return (x + d, u + p * ca - q * sa, base + h - drop + p * sa + q * ca)
        before = len(M.f)
        M.poly(loops, F, rgb("#23262b"))
        M.poly(loops, lambda p, q: F(p, q, -.2), P["steel2"])
        for i in range(len(M.f) - 1, -1, -1):                       # turn the back face round
            ids, col, kind = M.f[i]
            if col != P["steel2"] or any(abs(M.v[j].x - (x - .2)) > 1e-3 for j in ids) or i < before:
                break
            M.f[i] = (ids[::-1], col, kind)
        for lo in loops:
            for i in range(len(lo)):
                p, q = lo[i], lo[(i + 1) % len(lo)]
                M.face([F(*p, -.2), F(*q, -.2), F(*q, .06), F(*p, .06)], P["red"])
                # the lip, standing proud of the dark face
                e = Vector((q[0] - p[0], q[1] - p[1])).normalized() * .03
                ip, iq = (p[0] - e.y, p[1] + e.x), (q[0] - e.y, q[1] + e.x)
                M.face([F(*p, .06), F(*q, .06), F(*iq, .06), F(*ip, .06)], mul(P["red"], 1.25))
        for s in neon:
            off = c == "N"
            M.tube([F(p, q, .075) for p, q in s], .036, P["deadtube"] if off else G["cyan"], 5, None if off else "glow")
        M.lettering(before)
        u += (w + gap) * h
    # The flip mirrors the word as a whole, not letter by letter.
    boxes, M.text = M.text[-5:], M.text[:-5]
    M.text.append([min(b[k] for b in boxes) for k in range(3)] + [max(b[k] for b in boxes) for k in range(3, 6)])
    M.mark("roof sign")


def roof_junk(M):
    # A mushroom vent or two, the extractor, an aerial, a tarpaulin held down with bricks.
    for x, y, r in ((-.9, 3.4, .3), (-.9, -7.0, .26)):
        z = roof_z(x) - .05
        M.lathe((x, y, z), [(r * .6, 0), (r * .6, .32), (r * 1.25, .34), (r * 1.15, .5), (r * .6, .62), (0.02, .66)], P["steel2"], 10, "chrome")
    x, y = -.4, 5.2
    z = roof_z(x)
    M.tube([(x, y, z - .1), (x, y, z + 2.1)], .025, P["steel2"], 4, "wire")
    M.tube([(x - .7, y, z + 1.9), (x + .7, y, z + 1.9)], .014, P["steel2"], 3, "wire")
    for k in range(6):
        w = .55 - k * .06
        xx = x - .6 + k * .24
        M.tube([(xx, y - w, z + 1.9), (xx, y + w * (.3 if k == 4 else 1), z + (1.75 if k == 4 else 1.9))], .01, P["steel2"], 3, "wire")
    for (y0, y1) in ((-3.9, -2.1),):
        xs = (-.75, -1.3, -1.9, -2.5)
        for (xa, xb) in zip(xs, xs[1:]):
            M.face([(xa, y0 + R.uniform(-.1, .1), roof_z(xa) + .085), (xa, y1, roof_z(xa) + .085), (xb, y1 + R.uniform(-.1, .1), roof_z(xb) + .085), (xb, y0, roof_z(xb) + .085)], jit(P["tarp"], .15))
        for (x, y) in ((-.85, y0 + .15), (-.85, y1 - .2), (-2.4, y0 + .2), (-2.35, y1 - .25)):
            M.box(x - .06, x + .06, y - .11, y + .11, roof_z(x) + .08, roof_z(x) + .19, P["brick"])
    # Crows.
    for (x, y, z, a) in ((.93, -5.62, 6.03, .5), (.93, -2.9, 6.03, -2.4), (4.95, 6.85, 7.56, 2.2)):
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
    M.mark("roof junk, crows")


def annex(M):
    # The block kitchen: coursed walls, a parapet, a tar roof.
    def coursed(F, L, holes=()):
        rows, h = 7, (AH - G0) / 7
        for r_ in range(rows):
            n = max(1, round(L / 1.0))
            edges = [0] + [min(L, max(0, L * (k + (.5 if r_ % 2 else 0)) / n)) for k in range(n + 1)] + [L]
            v0, v1 = G0 + r_ * h, G0 + (r_ + 1) * h
            for u0, u1 in zip(edges, edges[1:]):
                if u1 - u0 < .01:
                    continue
                if any(u0 >= a - .01 and u1 <= b + .01 and v0 >= c - .01 and v1 <= d + .01 for a, b, c, d in holes):
                    continue
                lquad(M, F, u0, u1, v0, v1, 0, jit(P["block"] if (r_ + int(u0 * 2)) % 3 else P["block2"], .07))
    B = frame((AX0, AY1, 0), (0, -1, 0))
    coursed(B, AY1 - AY0)
    coursed(frame((AX0, AY0, 0), (1, 0, 0)), CX0 - AX0)
    coursed(frame((CX0, AY1, 0), (-1, 0, 0)), CX0 - AX0)
    x0, x1, y0, y1 = AX0 - .06, CX0, AY0 - .06, AY1 + .06
    for q in ((x0, x0 + .26, y0, y1), (x0 + .26, x1, y0, y0 + .26), (x0 + .26, x1, y1 - .26, y1)):
        M.box(*q, AH, AH + .3, P["walk2"], skip="")
    for i in range(3):
        for j in range(6):
            a, b = x0 + .26 + (x1 - x0 - .26) * i / 3, x0 + .26 + (x1 - x0 - .26) * (i + 1) / 3
            c, d = y0 + .26 + (y1 - y0 - .52) * j / 6, y0 + .26 + (y1 - y0 - .52) * (j + 1) / 6
            M.face([(a, c, AH + .06), (b, c, AH + .06), (b, d, AH + .06), (a, d, AH + .06)], jit(P["tar"], .14), "ground")
    # The back door, its step, a tin hood, the caged lamp still burning; a barred window.
    u = 5.9
    lbox(M, B, u - .62, u + .62, G0, 2.52, 0, .06, P["green2"])
    lbox(M, B, u - .52, u + .52, G0 + .18, 2.42, .06, .1, P["green"])
    lbox(M, B, u - .38, u + .38, G0 + .3, G0 + .75, .1, .12, P["rust"])
    lbox(M, B, u - .2, u + .2, 1.75, 2.15, .1, .12, P["glass"], "flat")
    M.tube([B(u + .4, 1.15, .1), B(u + .4, 1.15, .17), B(u + .4, 1.4, .17), B(u + .4, 1.4, .1)], .016, P["steel"], 4)
    lbox(M, B, u - .8, u + .8, G0, G0 + .15, 0, .45, P["walk"])
    M.face([B(u - .85, 2.62, .47), B(u + .85, 2.62, .47), B(u + .85, 2.86, .01), B(u - .85, 2.86, .01)], P["rust"], "roof")
    M.face([B(u + .85, 2.6, .47), B(u - .85, 2.6, .47), B(u - .85, 2.84, .01), B(u + .85, 2.84, .01)], P["rust2"])
    lbox(M, B, u + 1.0, u + 1.16, 2.35, 2.42, 0, .2, P["black"])
    M.lathe(B(u + 1.08, 2.2, .12), [(.03, 0), (.06, .05), (.06, .15)], G["amber"], 6, "glow")
    w0, w1, v0, v1 = 2.9, 4.1, 1.6, 2.45
    lbox(M, B, w0 - .08, w1 + .08, v0 - .1, v0, 0, .1, P["walk2"])
    lbox(M, B, w0 - .06, w1 + .06, v0, v1 + .06, 0, .03, P["wood"])
    lquad(M, B, w0, w1, v0 + .04, v1, .05, P["glass"], "flat")
    M.face([B(w0 + .1, v0 + .04, .07), B(w0 + .3, v0 + .04, .07), B(w0 + .75, v1, .07), B(w0 + .55, v1, .07)], P["glass2"], "flat")
    for k in range(7):
        a = w0 + (w1 - w0) * k / 6
        M.tube([B(a, v0 - .02, .12), B(a, v1 + .06, .12)], .014, P["rust2"], 3)
    # Meters, conduit, a downpipe, a gas bottle.
    lbox(M, B, 1.1, 1.55, 1.3, 1.95, 0, .16, P["steel2"])
    M.tube([B(1.325, 1.66, .16), B(1.325, 1.66, .24)], .13, P["glass2"], 8, caps=True)
    M.tube([B(1.32, 1.95, .07), B(1.32, AH + .75, .07), B(1.32, AH + .85, .2)], .03, P["steel2"], 5)
    M.tube([B(.25, AH, .09), B(.25, .45, .09), B(.25, .25, .25)], .055, P["rust"], 6)
    for v in (.9, 2.3):
        lbox(M, B, .16, .34, v, v + .05, 0, .16, P["rust2"])
    M.mark("annex walls")

    # On its roof: the extractor and its duct, the air conditioner, a ladder up the side.
    z = AH + .06
    M.box(-4.9, -3.9, -3.9, -2.7, z, z + .75, P["steel2"], "chrome")
    M.lathe((-4.4, -3.3, z + .75), [(.34, 0), (.34, .3), (.58, .34), (.6, .52), (.42, .72), (.12, .8)], P["steel"], 12, "chrome")
    M.tube([(-3.75, -1.6, z), (-3.75, -1.6, z + 1.15), (-3.62, -1.6, z + 1.42), (-3.3, -1.6, z + 1.55), (-2.6, -1.6, z + 1.55)], .2, P["steel"], 8, "chrome")
    M.lathe((-4.9, .3, z), [(.14, 0), (.14, 1.5), (.25, 1.52), (.05, 1.78)], P["rust"], 8)
    x0, x1, y0, y1 = -5.2, -4.0, 1.1, 2.3
    for a in (y0 + .1, y1 - .2):
        M.box(x0, x1, a, a + .1, z, z + .12, P["wood"])
    M.box(x0, x1, y0, y1, z + .12, z + .95, P["cream2"], skip="")
    for k in range(6):
        v = z + .22 + k * .11
        M.box(x0 - .025, x0, y0 + .1, y1 - .1, v, v + .05, mul(P["cream2"], .6), skip="fblr")
        M.box(x0 + .1, x1 - .1, y1, y1 + .025, v, v + .05, mul(P["cream2"], .6), skip="lbfk")
    M.lathe(((x0 + x1) / 2, (y0 + y1) / 2, z + .955), [(.46, 0), (.46, .06), (.4, .06), (.38, .03, P["black"])], P["steel2"], 14)
    for k in range(4):
        a = k * math.pi / 2 + .4
        c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, z + 1.0))
        p, q = Vector((math.cos(a), math.sin(a), 0)), Vector((math.cos(a + .7), math.sin(a + .7), .02))
        M.face([c, c + p * .36, c + q * .36], P["steel"])
    S = frame((AX0, AY0, 0), (1, 0, 0))
    for u in (.9, 1.35):
        M.tube([S(u, .5, .16), S(u, AH + .95, .16), S(u, AH + .95, -.35)], .024, P["rust"], 4)
    for k in range(11):
        M.tube([S(.9, .7 + k * .29, .16), S(1.35, .7 + k * .29, .16)], .014, P["rust"], 3)
    M.mark("annex roof, ladder")


def yard(M):
    # The dumpster, lid up at one end, stencilled, on castors.
    x0, x1, y0, y1, z0 = -6.15, -4.5, 3.85, 6.15, G0 + .14
    def ring(e, z):
        return [(x0 - e, y0 - e * .3, z), (x1 + e, y0 - e * .3, z), (x1 + e, y1 + e * .3, z), (x0 - e, y1 + e * .3, z)]
    A, B_ = ring(-.12, z0), ring(.03, z0 + 1.15)
    for k in range(4):
        j = (k + 1) % 4
        M.face([A[k], A[j], B_[j], B_[k]], P["green"])
    M.face([(x, y, z0 + .85) for x, y, _ in ring(0, 0)], P["dark"])
    I = ring(-.07, z0 + 1.15)
    J = ring(-.08, z0 + .85)
    for k in range(4):
        j = (k + 1) % 4
        M.face([B_[k], B_[j], I[j], I[k]], mul(P["green"], 1.25))
        M.face([I[k], I[j], J[j], J[k]], P["green2"])
    for y in (y0 + .35, y0 + .85, y0 + 1.4, y0 + 1.9):
        for x, s in ((x1, 1), (x0, -1)):
            M.face([(x - s * .1, y + .05 * s, z0 + .05), (x - s * .1 + s * .09, y, z0 + .05), (x + s * .1, y, z0 + 1.1), (x + s * .02, y + .05 * s, z0 + 1.1)][::s], mul(P["green"], 1.15))
            M.face([(x - s * .01, y, z0 + .05), (x - s * .1, y - .05 * s, z0 + .05), (x + s * .02, y - .05 * s, z0 + 1.1), (x + s * .1, y, z0 + 1.1)][::s], mul(P["green"], .8))
    for s, y in ((-1, y0), (1, y1)):
        M.box(x0 + .3, x1 - .3, *sorted((y - s * .02, y + s * .1)), z0 + .55, z0 + .75, P["green2"], skip="")
    for x in (x0 + .25, x1 - .25):
        for y in (y0 + .25, y1 - .25):
            M.tube([(x - .04, y, G0 + .08), (x + .04, y, G0 + .08)], .08, P["black"], 7, caps=True)
    ym = (y0 + y1) / 2
    M.box(x0 - .03, x1 + .03, ym + .02, y1 + .03, z0 + 1.17, z0 + 1.22, P["black"], skip="")          # the shut lid
    M.box(x0 - .03, x0 + .03, y0 - .03, ym - .02, z0 + 1.17, z0 + 2.45, P["black"], skip="")          # the open one, thrown back
    F = frame((x1 + .005, ym, 0), (0, 1, 0), (.13, 0, 1.0))
    write(M, F, "NO FOOD", 0, .75, .17, P["cream2"], .03, .035)

    def bag(x, y, r, z=G0, c="bag"):
        n = 9
        w = [R.uniform(.85, 1.12) for _ in range(n)]
        prof = [(.62, 0), (1.0, .28), (.92, .62), (.5, .95), (.1, 1.12), (.2, 1.3)]
        rings = [[(x + math.cos(2 * math.pi * k / n) * r * a * w[(k + i) % n], y + math.sin(2 * math.pi * k / n) * r * a * w[(k + i) % n], z + h * r * .95) for k in range(n)] for i, (a, h) in enumerate(prof)]
        for P0, P1 in zip(rings, rings[1:]):
            for k in range(n):
                M.face([P0[k], P0[(k + 1) % n], P1[(k + 1) % n], P1[k]], jit(P[c], .25))
        M.face(rings[-1], P[c])
    bag(-5.2, 4.55, .42, z0 + .8, "bag2")
    bag(-4.05, 4.3, .4)
    bag(-3.95, 5.15, .46, G0, "bag2")
    bag(-5.45, 6.85, .44)
    bag(-4.75, 6.75, .34, G0, "bag2")

    def crate(x, y, z, a, c, s=.36):
        ca, sa = math.cos(a), math.sin(a)
        T = lambda px, py, pz: (x + px * ca - py * sa, y + px * sa + py * ca, z + pz)
        for zz in (0, .13, .24):
            M.box(-s / 2, s / 2, -s / 2, s / 2, zz, zz + .075, P[c], skip="bt", frame=T)
            M.box(-s / 2 + .025, s / 2 - .025, -s / 2 + .025, s / 2 - .025, zz + .07, zz + .075, mul(P[c], .4), skip="bfklr", frame=T)
    crate(-5.75, -5.95, G0, .1, "red"), crate(-5.72, -5.98, G0 + .33, -.12, "blue"), crate(-5.25, -5.9, G0, .5, "yellow")
    crate(-5.75, -5.97, G0 + .66, .3, "teal")
    # An old refrigerator on its back step, door ajar; a grease drum; pallets against the wall.
    M.box(-4.75, -4.0, -6.35, -5.65, G0 + .04, G0 + 1.75, P["white"], skip="b")
    M.box(-4.0 + .01, -3.93, -6.36, -5.64, G0 + .66, G0 + 1.76, mul(P["white"], .92), skip="k")
    M.box(-3.99, -3.93, -6.36, -5.64, G0 + .06, G0 + .62, mul(P["white"], .92), skip="k")
    M.box(-3.93, -3.89, -5.8, -5.75, G0 + .8, G0 + 1.2, P["steel"], "chrome", skip="k")
    for x, y, c in ((-5.9, -7.2, "rust"), (-5.25, -7.45, "teal")):
        M.lathe((x, y, G0), [(.29, 0), (.29, .3), (.31, .32), (.29, .34), (.29, .6), (.31, .62), (.29, .64), (.29, .9), (.26, .9), (.26, .87, mul(P[c], .5))], P[c], 10)
    lean = frame((-3.75, 3.45, G0), (-1, 0, 0), (0, -.24, 1))
    for k in range(6):
        lbox(M, lean, .05, 1.2, .02 + k * .2, .14 + k * .2, .06, .085, jit(P["wood"], .15), skip="k")
    for u in (.08, .58, 1.08):
        lbox(M, lean, u, u + .1, 0, 1.16, 0, .06, mul(P["wood"], .8), skip="k")
    M.mark("yard")


def frontage(M):
    # A bench under the lit window, newspaper boxes, a bin, a planter of dead shrub, a stool thrown out.
    y0, y1, x = -5.1, -3.3, 2.5
    for y in (y0 + .2, y1 - .2):
        M.box(x - .2, x + .22, y - .03, y + .03, WALK, WALK + .42, P["black"])
        M.box(x - .24, x - .18, y - .03, y + .03, WALK + .42, WALK + .85, P["black"])
    for k in range(3):
        M.box(x - .2 + k * .15, x - .08 + k * .15, y0, y1, WALK + .42, WALK + .46, jit(P["wood"], .15))
    for k in range(2):
        M.box(x - .18, x - .14, y0, y1, WALK + .56 + k * .16, WALK + .68 + k * .16, jit(P["wood"], .15))

    def news(y, c, label):
        F = frame((2.86, y, 0), (0, 1, 0))
        M.box(2.42, 2.86, y - .23, y + .23, WALK + .28, WALK + 1.12, P[c])
        M.box(2.55, 2.73, y - .08, y + .08, WALK, WALK + .28, P["black"], skip="bt")
        M.box(2.42, 2.78, y - .19, y + .19, WALK + 1.12, WALK + 1.24, mul(P[c], .85))
        lquad(M, F, -.18, .18, WALK + .62, WALK + 1.04, .02, P["glass"], "flat")
        lquad(M, F, -.14, .14, WALK + .64, WALK + .94, .04, P["paper"], "flat")
        for k in range(3):
            lquad(M, F, -.11, .11 - .05 * (k == 2), WALK + .69 + k * .055, WALK + .71 + k * .055, .055, P["black"], "flat")
        write(M, F, label, 0, WALK + .4, .13, P["white"], .025, .03)
    news(2.55, "red", "NEWS")
    news(3.12, "blue", "FREE")
    M.lathe((2.6, 6.35, WALK), [(.24, 0), (.27, .75), (.3, .78), (.3, .84), (.22, 1.02), (.12, 1.04), (.1, .98, P["dark"])], P["steel2"], 12, "chrome")
    # planters at the vestibule's sides
    for y, w in ((-1.35, .85), (5.0, 1.5)):
        M.box(2.2, 2.62, y - w / 2, y + w / 2, WALK, WALK + .42, P["brick"], skip="b", top=rgb("#2a211a"))
        M.box(2.17, 2.65, y - w / 2 - .03, y + w / 2 + .03, WALK + .36, WALK + .41, P["walk2"], skip="bt")
        for k in range(int(w * 8)):
            a, t = R.uniform(0, 6.28), R.uniform(.35, .8)
            px, py = 2.41 + R.uniform(-.1, .1), y + R.uniform(-w / 2 + .1, w / 2 - .1)
            q = (px + math.cos(a) * .2, py + math.sin(a) * .22, WALK + .42 + t)
            M.tube([(px, py, WALK + .4), ((px + q[0]) / 2 + .03, (py + q[1]) / 2, WALK + .42 + t * .6), q], .014, P["dead"], 3, r1=.004)
    # the stool, on its side
    s0 = Vector((4.55, -1.9, G0 + .2))
    d = Vector((.55, -.45, .0)).normalized()
    M.tube([s0, s0 + d * .1], .2, P["red"], 10, caps=True)
    M.tube([s0 - d * .02, s0 + d * .0], .215, P["steel"], 10, "chrome")
    M.tube([s0 + d * .1, s0 + d * .62 - Vector((0, 0, .04))], .035, P["steel"], 6, "chrome")
    M.tube([s0 + d * .6 - Vector((0, 0, .04)), s0 + d * .64 - Vector((0, 0, .04))], .16, P["steel2"], 10, "chrome", caps=True)
    # broken glass and paper under the smashed window
    for _ in range(16):
        x, y, a, s = R.uniform(2.3, 3.5), R.uniform(3.6, 4.4) - .6, R.uniform(0, 6.3), R.uniform(.04, .1)
        M.face([(x + math.cos(a + k * 2.1) * s, y + math.sin(a + k * 2.1) * s, WALK + .075) for k in range(3)], P["glass2"] if R.random() < .7 else mul(P["glass2"], 1.7), "flat")
    for _ in range(9):
        x, y, a, s = R.uniform(3.9, 6.2), R.choice((R.uniform(-9, -1.4), R.uniform(2.2, 9))), R.uniform(0, 6.3), R.uniform(.1, .17)
        M.face([(x + math.cos(a + k * 1.571) * s, y + math.sin(a + k * 1.571) * s * .8, G0 + .03 + .03 * (k % 2)) for k in range(4)], jit(P["paper"], .15), "flat")
    # Something with four claws went along the flutes by the door, and tore the trim.
    F = frame((CX1 + .06, 3.55, 0), (0, 1, 0))
    for k in range(4):
        pts = [(.1 + k * .14, 1.62 - k * .03), (.42 + k * .15, 1.3 - k * .02), (.85 + k * .17, .98)]
        w = (.03, .045, .008)
        for i in range(2):
            (a, b), (c, e) = pts[i], pts[i + 1]
            M.face([F(a - w[i], b, .03), F(c - w[i + 1], e, .03), F(c + w[i + 1], e, .03), F(a + w[i], b, .03)], P["dark"], "flat")
            M.face([F(a + w[i], b, .03), F(c + w[i + 1], e, .03), F(c + w[i + 1] + .02, e, .05), F(a + w[i] + .025, b, .05)], mul(P["steel"], 1.25), "flat")
    # rust runs down the cream and the enamel
    for u, L in ((-6.62, .5), (-6.9, .3), (-.98, .62), (-1.1, .35), (2.03, .5), (5.12, .6), (4.99, .35), (-5.45, .4)):
        f = frame((CX1, u, 0), (0, 1, 0))
        M.face([f(-.012, Z["head"] - L, .035), f(.012, Z["head"] - L, .035), f(.05, Z["head"] + .02, .035), f(-.04, Z["head"] + .02, .035)], mix(P["rust"], P["cream"], .25), "flat")
    # a notice on the pier, a missing poster on the boards
    f = frame((CX1, -7.0, 0), (0, 1, 0))
    lquad(M, f, .55, 1.0, 2.35, 2.98, .125, P["paper"], "flat")
    lquad(M, f, .62, .93, 2.5, 2.76, .14, mul(P["paper"], .45), "flat")
    write(M, f, "MISSING", .775, 2.83, .075, P["red2"], .016, .145)
    M.mark("frontage")


def road_sign(M):
    """On the corner: a lit GOOD FOOD board with an arrow of bulbs, and the readerboard under it."""
    x, y = 4.95, 8.05
    for dy in (-.85, .85):
        M.tube([(x, y + dy, G0), (x, y + dy, 5.3)], .085, P["steel2"], 7)
        M.lathe((x, y + dy, G0), [(.24, 0), (.22, .16), (.1, .2)], P["walk2"], 8)
    F, K = frame((x, y, 0), (0, 1, 0)), frame((x, y, 0), (0, -1, 0))
    # the readerboard
    lbox(M, F, -1.3, 1.3, 2.95, 4.35, -.16, .16, P["steel2"], "chrome", skip="")
    for f in (F, K):
        lquad(M, f, -1.2, 1.2, 3.05, 4.25, .18, G["panel"], "glow")
        for v in (3.05, 3.44, 3.84):
            lquad(M, f, -1.2, 1.2, v - .012, v + .012, .195, mul(P["steel2"], .6), "flat")
        write(M, f, "SORRY WE R", -.05, 3.92, .23, P["black"], .045, .2, gap=.26)
        write(M, f, "CLO ED", 0, 3.51, .27, P["red2"], .055, .2, gap=.3)
        write(M, f, "DONT STOP HERE", 0, 3.13, .19, P["black"], .036, .2, gap=.26)
    # the board: a swept shape, running out into an arrow at the diner
    shape = [(-1.35, 4.62), (1.15, 4.62), (1.45, 4.9), (1.45, 6.9), (1.15, 7.2), (-.7, 7.2), (-.95, 7.55), (-1.5, 7.55), (-1.5, 4.9)]
    M.poly([shape], lambda u, v: F(u, v, .2), P["red"])
    M.poly([[(-u, v) for u, v in shape][::-1]], lambda u, v: K(u, v, .2), P["red"])
    for i, p in enumerate(shape):
        q = shape[(i + 1) % len(shape)]
        M.face([F(*p, -.2), F(*q, -.2), F(*q, .2), F(*p, .2)], P["steel"], "chrome")
    for f, s in ((F, 1), (K, -1)):
        write(M, f, "GOOD", 0, 6.12, .74, G["warm"], d=.27, neon=.038)
        write(M, f, "FOOD", 0, 5.08, .74, G["warm"], d=.27, neon=.038, dead=(2,))
        # bulbs round the edge, some dead
        L = [Vector(p) for p in shape]
        n, per = 20, sum((L[(i + 1) % len(L)] - L[i]).length for i in range(len(L)))
        t, i, acc = 0, 0, 0.0
        c = Vector((0, 5.95))
        for k in range(n):
            t = per * k / n
            while t > acc + (L[(i + 1) % len(L)] - L[i]).length:
                acc += (L[(i + 1) % len(L)] - L[i]).length
                i += 1
            p = L[i].lerp(L[(i + 1) % len(L)], (t - acc) / (L[(i + 1) % len(L)] - L[i]).length)
            p = p + (c - p).normalized() * .13
            on = R.random() < .72
            o = [f(s * p.x + a, p.y + b, .22) for a, b in ((-.05, 0), (0, -.05), (.05, 0), (0, .05))]
            tip = f(s * p.x, p.y, .29)
            for a in range(4):
                M.face([o[a], o[(a + 1) % 4], tip], G["amber"] if on else P["bulb"], "glow" if on else "flat")
    # the arrow, swooping over and pointing at the door
    a = [(-1.5, 7.3), (-1.95, 7.1), (-2.2, 6.6), (-2.25, 6.0)]
    inner, outer = [(-1.5, 7.1), (-1.82, 6.95), (-2.02, 6.54), (-2.07, 6.0)], [(-1.5, 7.5), (-2.08, 7.25), (-2.38, 6.66), (-2.43, 6.0)]
    for f, s in ((F, 1), (K, -1)):
        for (p0, q0), (p1, q1) in zip(zip(inner, outer), zip(inner[1:], outer[1:])):
            q = [f(s * u, v, .05) for u, v in (p0, q0, q1, p1)]
            M.face(q if s > 0 else q[::-1], P["yellow"])
        h = [(-2.75, 6.02), (-2.25, 5.3), (-1.75, 6.02)]
        q = [f(s * u, v, .05) for u, v in h]
        M.face(q if s > 0 else q[::-1], P["yellow"])
        M.tube([f(s * u, v, .09) for u, v in a + [(-2.25, 5.5)]], .03, G["red"], 4, "glow")
        M.tube([f(s * u, v, .09) for u, v in ((-2.6, 5.96), (-2.25, 5.46), (-1.9, 5.96))], .03, G["red"], 4, "glow")
    M.mark("road sign")


def weeds(M, n):
    """Tufts in the joints and along the walls."""
    spots = []
    for _ in range(n):
        k = R.random()
        if k < .3:
            spots.append((R.uniform(3.74, 3.86), R.uniform(-8.8, 7.2)))
        elif k < .5:
            spots.append((R.uniform(-6.35, 6.3), R.choice((-9.5, 9.5)) + R.uniform(-.08, .08)))
        elif k < .7:
            spots.append((AX0 - .12, R.uniform(-4.8, 2.8)))
        elif k < .85:
            spots.append((R.uniform(-3.0, 1.2), R.choice((CY0 - .1, CY1 + .12))))
        else:
            spots.append((4.95 + R.uniform(-.4, .4), 8.05 + R.uniform(-1.2, 1.2)))
    for x, y in spots:
        for _ in range(R.randint(4, 6)):
            a, h, l_ = R.uniform(0, 6.28), R.uniform(.16, .48), R.uniform(.05, .2)
            c = jit(mix(P["weed"], P["weed2"], R.random()), .2)
            bx, by = x + math.cos(a) * .04, y + math.sin(a) * .04
            tip = (max(-6.43, min(6.43, bx + math.cos(a) * l_)), max(-9.65, min(9.65, by + math.sin(a) * l_)), G0 + h)
            b = [(bx + math.cos(a + k * 2.094) * .024, by + math.sin(a + k * 2.094) * .024, G0) for k in range(3)]
            for k in range(3):
                M.face([b[k], b[(k + 1) % 3], tip], c, "flat")
    M.mark("weeds")


def shadow_mesh():
    """The shadow-casting stand-in: plain solids a little inside what they stand for."""
    S = Mesh()
    c = (1, 1, 1)
    i = .08
    o = rrect(CX0 + i, CX1 - i, CY0 + i, CY1 - i, CR - i, 3)
    S.wall(o, 0, Z["eave"], c)
    e = push(o, .22)
    S.wall(o, Z["eave"], Z["eave"] + .01, c, off1=.22)
    S.wall(e, Z["eave"] + .01, Z["roof"] - .05, c)
    top = [((x + (-.6 - x) * .5), y + (max(-5.8, min(4.0, y)) - y) * .5) for x, y in e]
    n = len(e)
    for k in range(n):
        j = (k + 1) % n
        S.face([(*e[k], Z["roof"] - .05), (*e[j], Z["roof"] - .05), (*top[j], Z["roof"] + .7), (*top[k], Z["roof"] + .7)], c)
    S.cap(top, Z["roof"] + .7, c)
    S.box(AX0 + i, CX0 + .2, AY0 + i, AY1 - i, 0, AH + .2, c)
    v = rrect(CX1 - .2, VX - i, VY - VW + i, VY + VW - i, (.55, .55, 0, 0), 2)
    S.wall(v, 0, 3.7, c)
    S.box(CX1 - .2, VX + .4, VY - VW - .2, VY + VW + .2, 3.66, 3.8, c, skip="")
    for hw, z, x0, x1 in ((.3, 7.1, 1.3, 3.3), (.66, 6.1, 1.45, 3.05), (1.02, 5.2, 1.55, 2.85)):
        S.box(x0, x1, VY - hw, VY + hw, 3.8, z, c)
    S.lathe((2.35, VY, 7.2), [(.28, 0), (.7, .15), (.36, .2), (.6, .9)], c, 8)
    u, h = -7.15, 1.6
    for ch in "DINER":
        w, loops, _ = BLOCK[ch]
        for lo in loops:
            for k in range(len(lo)):
                p, q = lo[k], lo[(k + 1) % len(lo)]
                S.face([(1.0, u + p[0] * h, 5 + p[1] * h), (1.0, u + q[0] * h, 5 + q[1] * h), (1.16, u + q[0] * h, 5 + q[1] * h), (1.16, u + p[0] * h, 5 + p[1] * h)], c)
        S.poly(loops, lambda a, b, u=u: (1.16, u + a * h, 5 + b * h), c)
        k0 = len(S.f)
        S.poly(loops, lambda a, b, u=u: (1.0, u + a * h, 5 + b * h), c)
        S.f[k0:] = [(ids[::-1], cc, kk) for ids, cc, kk in S.f[k0:]]
        u += (w + .17) * h
    for y in (-.85, .85):
        S.box(4.89, 5.01, 8.05 + y - .06, 8.05 + y + .06, 0, 5, c)
    S.box(4.83, 5.07, 6.8, 9.3, 3.0, 4.3, c, skip="")
    S.box(4.8, 5.1, 6.65, 9.4, 4.7, 7.1, c, skip="")
    S.box(-6.05, -4.6, 3.95, 6.05, 0, 1.4, c)
    S.box(-4.65, -4.05, -6.25, -5.75, 0, 1.8, c)
    S.box(-4.8, -4.0, -3.8, -2.8, AH, AH + 1.4, c)
    S.box(-5.1, -4.1, 1.2, 2.2, AH, AH + .95, c)
    return S


# ---- light and dirt, baked into the colours ----------------------------------------------------
def bake(M):
    """Per corner: ambient occlusion, false reflections on the steel, rust, streaks and grime."""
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

    # What the lit things throw on what's near them: (where, colour, strength, reach).
    lamps = [((2.6, -4.0, 1.9), (1.0, .62, .25), 1.5, 2.6), ((3.9, VY, 2.4), (1.0, .25, .2), .8, 2.0), ((5.3, 8.05, 3.2), (1.0, .8, .5), .7, 3.2),
             ((AX0 - .35, AY1 - 6.98, 2.1), (1.0, .6, .2), 1.6, 1.9), ((1.5, -4.3, 5.2), (.2, .8, 1.0), .5, 2.2)]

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


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("diner")
    sc.collection.children.link(coll)
    M = Mesh()
    lot(M), body(M), vestibule(M), roof_sign(M), roof_junk(M), annex(M), yard(M), frontage(M), road_sign(M)
    weeds(M, 40)
    total = M.tris()
    for name, n in M.log:
        print(f"  {name:24s} {n:6d}")
    S = shadow_mesh()
    glowing = sum(len(f[0]) - 2 for f in M.f if f[2] == "glow")
    lo = [min(v[k] for v in M.v) for k in range(3)]
    hi = [max(v[k] for v in M.v) for k in range(3)]
    print(f"BODY diner: {total} triangles of {BUDGET} ({glowing} glowing); shadow {S.tris()}; bounds {[round(x, 2) for x in lo + hi]}")
    ob = to_object(M, "diner", coll, bake(M), (material("diner"), material("diner_glow", True)))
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
    print(f"EXPORTED diner: {os.path.getsize(glb) / 1024:.0f} KB")
    if total > BUDGET:
        print("OVER BUDGET")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else (sys.argv[1:] if __file__ == os.path.abspath(sys.argv[0]) else [])
    ap = argparse.ArgumentParser(prog="make_diner.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
