"""Midnight Shift: the ??? room's altar, close-up version (Blender 5.3), a cutscene prop.

docs/BLENDER_ASSETS.md P1-C. The homecoming ends on Mikey stopped before it, the camera a few metres behind his
shoulder; the board keeps its cheap code-built version (src/render/factoryProps.js B.hbAltar).

Something old that was here before the factory was built round it:
  - a long, low, rough-hewn stone altar block, 4.2 m long (along Y) x 2.2 m deep (X) x 1.3 m high, dark
    grey-violet (#2a2630), chipped edges, lichen at the foot;
  - a thick capstone slab on top, 4.6 x 2.6 x 0.25 m (#3a3440), overhanging it, cracked right across (two pieces,
    a jagged gap between them, one sunk a little);
  - carved glyphs in the slab's top face (a 2.6 x 1.6 m panel) and down the block's front face, as their own
    material `glyph_glow` (emissive purple #a060ff) so the game can make them flicker and pulse. Abstract strokes,
    no recognisable religious symbols;
  - four leaning standing stones at the corners, 0.35-0.5 m thick, 2.6-3.0 m tall. (The plan said "about 3 m
    apart along, 2 m across", but that is inside the 4.6 x 2.6 m slab: they stand just outside its corners, 5.4 m
    apart along and 3.4 m across);
  - candle stubs and old wax on the slab, a rusted wrench and a tin cup left on it.
Home Base's people are drawn 1.7x, so it's waist-high to them.

Facing +X (the front, glyphs on the front face), origin at the centre of the block's foot, metres. One mesh with
two materials (stone x vertex tint with one tileable 1024 px texture; the glyph glow), plus a `shadow` of boxes.
Cutscene-only, so over the board's budget: up to ~20k triangles (docs/BLENDER_ASSETS.md).

  blender --background --factory-startup --python make_altar_hero.py -- [--blend ...] [--glb ...]
"""

import argparse
import math
import os
import sys

import bpy
import bmesh  # noqa: I001  (after bpy: the pip `bpy` module provides it)
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import texture_kit as TK  # noqa: E402

BLEND = os.path.join(HERE, "models", "altar-hero.blend")
GLB = os.path.join(K.REPO, "public", "models", "props", "altar-hero.glb")
TRI_LIMIT = 20000
C = K.palette(block="#2a2630", slab="#3a3440", stone="#33303a", lichen="#4a5a3a", lichen2="#6a7448",
              dark="#16131a", wax="#e8dcb8", wax_old="#c8b890", wick="#1a1410", rust="#6a3a1e", rust2="#8a5028",
              tin="#8a8a86", tin_in="#3a3a38", glyph="#a060ff")
GLYPH = (0.627, 0.376, 1.0)             # #a060ff
BLOCK = (2.2, 4.2, 1.3)                 # x (depth, front at +X), y (length), z
SLAB = (2.6, 4.6, 0.25)
TILE = 1.6                              # metres per repeat of the stone texture


# ---- noise -----------------------------------------------------------------------------------

def _h(ix, iy, iz, seed):
    n = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791) ^ (seed * 2654435761)
    n = (n ^ (n >> 13)) * 1274126177
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def vnoise(p, scale, seed=0):
    """Smooth value noise in 0..1."""
    x, y, z = p.x / scale, p.y / scale, p.z / scale
    ix, iy, iz = math.floor(x), math.floor(y), math.floor(z)
    fx, fy, fz = x - ix, y - iy, z - iz
    sx, sy, sz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (sx if dx else 1 - sx) * (sy if dy else 1 - sy) * (sz if dz else 1 - sz)
                out += w * _h(ix + dx, iy + dy, iz + dz, seed)
    return out


def fbm(p, scale, seed=0):
    return 0.55 * vnoise(p, scale, seed) + 0.3 * vnoise(p, scale / 2.3, seed + 1) + 0.15 * vnoise(p, scale / 5, seed + 2)


# ---- the mesh --------------------------------------------------------------------------------

class Mesh:
    """Faces with a tint and triplanar UVs (the texture repeats every TILE metres); TK.make_textured_mesh
    reads verts / faces / cols / uvs / white_uv."""

    def __init__(self):
        self.verts, self.faces, self.cols, self.uvs = [], [], [], []
        self.white_uv = (0.999, 0.999)
        self.glow = []
        self._key = {}

    def v(self, p, share=True):
        p = Vector(p)
        k = (round(p.x, 4), round(p.y, 4), round(p.z, 4))
        if share and k in self._key:
            return self._key[k]
        self.verts.append(p)
        i = len(self.verts) - 1
        if share:
            self._key[k] = i
        return i

    def face(self, ids, col, glow=False, uv=True):
        ids = list(ids)
        pts = [self.verts[i] for i in ids]
        n = Vector((0, 0, 0))
        for a, b in zip(pts, pts[1:] + pts[:1]):
            n += a.cross(b)
        ax = max(range(3), key=lambda i: abs(n[i]))
        u_ax, v_ax = [(1, 2), (0, 2), (0, 1)][ax]
        self.faces.append(tuple(ids))
        self.cols.append(col)
        self.uvs.append([(p[u_ax] / TILE, p[v_ax] / TILE) for p in pts] if uv and not glow else None)
        if glow:
            self.glow.append(len(self.faces) - 1)


def rough_box(M, lo, hi, cell, amp, seed, tint, skip_bottom=True, chip=0.06, tint_fn=None):
    """A box gridded every ~`cell` m, its surface pushed in by noise (more at the edges: chipped)."""
    lo, hi = Vector(lo), Vector(hi)
    size = hi - lo
    n = [max(1, round(size[i] / cell)) for i in range(3)]

    def disp(p):
        on = [i for i in range(3) if abs(p[i] - lo[i]) < 1e-6 or abs(p[i] - hi[i]) < 1e-6]
        q = p.copy()
        d = amp * (0.3 + 0.7 * fbm(p, 0.5, seed))
        if len(on) >= 2:                                  # an edge: chipped
            d += chip * max(0.0, fbm(p, 0.35, seed + 7) - 0.4) / 0.6 + amp * 0.6
        for i in on:
            q[i] += d if abs(p[i] - lo[i]) < 1e-6 else -d
        return q

    for ax in range(3):
        for side in (0, 1):
            if ax == 2 and side == 0 and skip_bottom:
                continue
            a, b = [i for i in range(3) if i != ax]
            grid = []
            for i in range(n[a] + 1):
                row = []
                for j in range(n[b] + 1):
                    p = Vector((0, 0, 0))
                    p[ax] = hi[ax] if side else lo[ax]
                    p[a] = lo[a] + size[a] * i / n[a]
                    p[b] = lo[b] + size[b] * j / n[b]
                    row.append(M.v(disp(p)))
                grid.append(row)
            for i in range(n[a]):
                for j in range(n[b]):
                    q = (grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
                    c = M.verts[q[0]]
                    col = tint_fn(c) if tint_fn else tint
                    M.face(q, col)
    return disp


def lichen_tint(base, seed):
    def fn(p):
        f = fbm(p, 0.4, seed)
        k = max(0.0, min(1.0, (0.45 - p.z) / 0.45)) * (0.6 + 0.8 * f)     # thick at the foot, gone by ~0.5 m
        w = max(0.0, min(1.0, k - 0.35))
        col = TK.mix(base, C["lichen"] if f > 0.5 else C["lichen2"], w)
        return TK.mix(col, C["dark"], 0.25 * (1 - f) * (1 if p.z < 0.08 else 0))
    return fn


def prism(M, ring_fn, zs, col_fn, cap_top=True):
    """Stacked rings (a list of points at each z) lofted, capped on top."""
    rings = [[M.v(p, share=False) for p in ring_fn(z, k)] for k, z in enumerate(zs)]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            q = (a[j], a[(j + 1) % n], b[(j + 1) % n], b[j])
            M.face(q, col_fn(M.verts[q[0]]))
    if cap_top:
        top = rings[-1]
        c = M.v(sum((M.verts[i] for i in top), Vector()) / n, share=False)
        for j in range(n):
            M.face((top[j], top[(j + 1) % n], c), col_fn(M.verts[c]))
    return rings


def slab_piece(M, outline, z0, z1, seed, sink=0.0, tilt=(0.0, 0.0)):
    """One piece of the cracked capstone: an outline (x, y) extruded from z0 to z1, the sides roughened, the
    top flat (the glyphs sit on it), the top edge chipped."""
    def zt(x, y):
        return z1 - sink + tilt[0] * x + tilt[1] * y

    def zb(x, y):
        return z0 - sink + tilt[0] * x + tilt[1] * y

    pts = []                                              # subdivide the outline every ~0.2 m
    for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1]):
        L = math.hypot(x1 - x0, y1 - y0)
        k = max(1, round(L / 0.2))
        for i in range(k):
            pts.append((x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k))
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    levels = 4
    rings = []
    for lv in range(levels + 1):
        t = lv / levels
        ring = []
        for (x, y) in pts:
            p = Vector((x, y, 0))
            d = 0.025 * fbm(Vector((x, y, t)), 0.3, seed)
            if lv == levels:
                d += 0.05 * max(0.0, fbm(Vector((x, y, 5)), 0.25, seed + 3) - 0.45) / 0.55 + 0.012   # chipped rim
            dx, dy = cx - x, cy - y
            L = math.hypot(dx, dy) or 1.0
            ring.append(M.v(Vector((x + dx / L * d, y + dy / L * d, zb(x, y) + (zt(x, y) - zb(x, y)) * t)), share=False))
        rings.append(ring)
    n = len(pts)
    stone = lambda p: TK.mix(C["slab"], C["stone"], 0.4 * fbm(p, 0.6, seed + 9))  # noqa: E731
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            q = (a[j], a[(j + 1) % n], b[(j + 1) % n], b[j])
            M.face(q, stone(M.verts[q[0]]))
    M.face(list(reversed(rings[0])), C["dark"])           # underside (shows past the overhang)
    M.face(rings[-1], C["slab"])                          # the top: one n-gon, the export triangulates it
    return zt


# ---- glyphs ----------------------------------------------------------------------------------

def glyph_strokes(rng):
    """One abstract glyph on a 3x3 grid: 2-4 strokes, sometimes a hooked or crossed end. No letters, no
    religious signs (crosses, stars, crescents are avoided by construction: strokes never form a symmetric +)."""
    pts = [(i, j) for i in range(3) for j in range(3)]
    strokes = []
    a = pts[rng.integers(len(pts))]
    for _ in range(int(rng.integers(2, 5))):
        while True:
            b = pts[rng.integers(len(pts))]
            if b != a and abs(b[0] - a[0]) <= 1 or b != a and abs(b[1] - a[1]) <= 1:
                break
        strokes.append((a, b))
        a = b if rng.random() < 0.7 else pts[rng.integers(len(pts))]
    if len(strokes) == 2 and {strokes[0][0], strokes[0][1]} | {strokes[1][0], strokes[1][1]} == {(0, 1), (2, 1), (1, 0), (1, 2)}:
        strokes.append(((0, 0), (1, 1)))                  # break up a plain cross
    return strokes


def lay_glyphs(M, origin, du, dv, normal, cols, rows, size, gap, seed, surface=None):
    """Glyphs in a panel: origin is the panel's corner, du/dv unit vectors along it, normal out of the
    surface; each stroke a thin quad lifted 6 mm (`surface(p)` gives the offset of a rough surface)."""
    rng = np.random.default_rng(seed)
    w = 0.022
    for r in range(rows):
        for c in range(cols):
            if rng.random() < 0.08:
                continue                                  # worn away
            g0 = origin + du * (c * (size + gap)) + dv * (r * (size + gap))
            for a, b in glyph_strokes(rng):
                p0 = g0 + du * (a[0] * size / 2) + dv * (a[1] * size / 2)
                p1 = g0 + du * (b[0] * size / 2) + dv * (b[1] * size / 2)
                along = (p1 - p0).normalized()
                side = normal.cross(along).normalized() * (w / 2)
                ext = along * (w / 2)
                quad = [p0 - ext - side, p1 + ext - side, p1 + ext + side, p0 - ext + side]
                lift = [normal * (0.006 + (surface(q) if surface else 0.0)) for q in quad]
                ids = [M.v(q + lf, share=False) for q, lf in zip(quad, lift)]
                n = (M.verts[ids[1]] - M.verts[ids[0]]).cross(M.verts[ids[3]] - M.verts[ids[0]])
                if n.dot(normal) < 0:
                    ids.reverse()
                M.face(ids, C["glyph"], glow=True)


# ---- the clutter on the slab -----------------------------------------------------------------

def cylinder(M, c, r, h, col, top_col=None, sides=8, lean=(0, 0)):
    ring = lambda z, k: [Vector((c.x + r * math.cos(2 * math.pi * j / sides) + lean[0] * z,  # noqa: E731
                                 c.y + r * math.sin(2 * math.pi * j / sides) + lean[1] * z, c.z + z))
                         for j in range(sides)]
    rings = [[M.v(p, share=False) for p in ring(z, 0)] for z in (0.0, h)]
    for j in range(sides):
        M.face((rings[0][j], rings[0][(j + 1) % sides], rings[1][(j + 1) % sides], rings[1][j]), col)
    M.face(rings[1], top_col or col)


def puddle(M, c, r, col, seed, sides=9):
    rng = np.random.default_rng(seed)
    pts = [Vector((c.x + r * (0.7 + 0.5 * rng.random()) * math.cos(2 * math.pi * j / sides),
                   c.y + r * (0.7 + 0.5 * rng.random()) * math.sin(2 * math.pi * j / sides), c.z)) for j in range(sides)]
    M.face([M.v(p, share=False) for p in pts], col)


def box(M, lo, hi, col, rot=0.0, about=None):
    lo, hi = Vector(lo), Vector(hi)
    about = about or (lo + hi) / 2
    cs, sn = math.cos(rot), math.sin(rot)
    pts = []
    for z in (lo.z, hi.z):
        for x, y in ((lo.x, lo.y), (hi.x, lo.y), (hi.x, hi.y), (lo.x, hi.y)):
            dx, dy = x - about.x, y - about.y
            pts.append(Vector((about.x + dx * cs - dy * sn, about.y + dx * sn + dy * cs, z)))
    ids = [M.v(p, share=False) for p in pts]
    for q in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        M.face([ids[i] for i in q], col)


def clutter(M, top):
    """Candle stubs and old wax, a rusted wrench, a tin cup."""
    rng = np.random.default_rng(31)
    spots = [(0.9, -1.7), (1.0, -1.45), (0.75, -1.9), (-0.9, 1.8), (-1.0, 1.55), (0.95, 1.75), (-0.8, -1.85),
             (0.2, -1.95), (-0.3, 1.95)]
    for k, (x, y) in enumerate(spots):
        z = top(x, y)
        puddle(M, Vector((x, y, z + 0.004)), 0.07 + 0.05 * rng.random(), C["wax_old"], seed=k)
        h = 0.04 + 0.12 * rng.random()
        r = 0.022 + 0.012 * rng.random()
        cylinder(M, Vector((x, y, z + 0.004)), r, h, C["wax"] if k % 3 else C["wax_old"], top_col=C["wax_old"], sides=7,
                 lean=(0.08 * (rng.random() - 0.5), 0.08 * (rng.random() - 0.5)))
        cylinder(M, Vector((x, y, z + 0.004 + h)), 0.004, 0.015, C["wick"], sides=4)
    # The wrench: a handle and two jaws, lying on the slab near the front right.
    x, y = 0.85, 0.55
    z = top(x, y) + 0.004
    rot = 0.6
    box(M, (x - 0.16, y - 0.014, z), (x + 0.16, y + 0.014, z + 0.012), C["rust"], rot, Vector((x, y, z)))
    box(M, (x + 0.15, y - 0.035, z), (x + 0.2, y - 0.012, z + 0.014), C["rust2"], rot, Vector((x, y, z)))
    box(M, (x + 0.15, y + 0.012, z), (x + 0.2, y + 0.035, z + 0.014), C["rust2"], rot, Vector((x, y, z)))
    # The tin cup, beside it.
    x, y = 0.7, 0.85
    z = top(x, y) + 0.004
    cylinder(M, Vector((x, y, z)), 0.045, 0.09, C["tin"], top_col=C["tin_in"], sides=10)


# ---- the stone texture (tileable) ------------------------------------------------------------

def stone_texture(size=1024):
    """Light, neutral grain: the vertex tints give the colours. Periodic noise, so it repeats seamlessly."""
    cv = TK.Canvas(size, (0.8, 0.8, 0.8))
    rng = np.random.default_rng(5)

    def periodic(cells, amp):
        g = rng.random((cells, cells)).astype(np.float32)
        t = np.linspace(0, cells, size, endpoint=False)
        i0 = np.floor(t).astype(int)
        f = t - i0
        f = f * f * (3 - 2 * f)
        i1 = (i0 + 1) % cells
        a = g[i0][:, i0] * (1 - f)[None, :] + g[i0][:, i1] * f[None, :]
        b = g[i1][:, i0] * (1 - f)[None, :] + g[i1][:, i1] * f[None, :]
        return ((a * (1 - f)[:, None] + b * f[:, None]) - 0.5) * amp

    v = periodic(4, 0.18) + periodic(11, 0.14) + periodic(37, 0.1) + periodic(128, 0.08)
    v += (rng.random((size, size)).astype(np.float32) - 0.5) * 0.08          # grit
    spots = rng.random((size, size)) < 0.004                                  # pale and dark specks
    v[spots] += 0.25
    spots = rng.random((size, size)) < 0.006
    v[spots] -= 0.3
    cv.px[:] = np.clip(0.78 + v, 0, 1)[..., None]
    # Hairline cracks and chisel scars, wrapped round the tile edges.
    for _ in range(26):
        x, y = rng.uniform(0, size), rng.uniform(0, size)
        pts = [(x, y)]
        a = rng.uniform(0, 2 * math.pi)
        for _ in range(int(rng.integers(4, 10))):
            a += rng.normal(0, 0.5)
            x, y = x + math.cos(a) * rng.uniform(10, 30), y + math.sin(a) * rng.uniform(10, 30)
            pts.append((x, y))
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                cv.polyline([(px + dx, py + dy) for px, py in pts], 1.4, (0.45, 0.45, 0.45), alpha=0.6)
    cv.clamp()
    return cv


# ---- build -----------------------------------------------------------------------------------

def standing_stone(M, x, y, height, thick, lean, seed):
    rng = np.random.default_rng(seed)
    sides = 7
    radii = [thick * (0.75 + 0.35 * rng.random()) for _ in range(sides)]
    zs = [height * k / 9 for k in range(10)]
    rot = rng.uniform(0, math.pi)

    def ring(z, k):
        t = z / height
        taper = 1.0 - 0.35 * t ** 1.5
        pts = []
        for j in range(sides):
            a = rot + 2 * math.pi * j / sides
            r = radii[j] * taper * (0.92 + 0.16 * vnoise(Vector((j, k, seed)), 1.0, seed))
            pts.append(Vector((x + r * math.cos(a) * 0.75 + lean[0] * z, y + r * math.sin(a) + lean[1] * z, z)))
        return pts

    top_z = height * (0.94 + 0.06 * rng.random())
    zs[-1] = top_z
    prism(M, ring, zs, lichen_tint(C["block"], seed), cap_top=True)


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("altar-hero")
    scene.collection.children.link(coll)
    M = Mesh()

    bx, by, bz = BLOCK
    front_disp = rough_box(M, (-bx / 2, -by / 2, 0), (bx / 2, by / 2, bz), 0.22, 0.03, 1, C["block"],
                           tint_fn=lichen_tint(C["block"], 2))

    # The capstone, cracked across at y ~ 0.7 (a jagged line), the +Y piece sunk 2 cm and tipped.
    sx, sy, sz = SLAB
    crack = [(sx / 2, 0.62), (0.8, 0.7), (0.35, 0.6), (-0.1, 0.78), (-0.55, 0.7), (-0.95, 0.84), (-sx / 2, 0.8)]
    gap = 0.012
    left = [(-sx / 2, -sy / 2), (sx / 2, -sy / 2)] + [(x, y - gap) for x, y in crack]
    right = [(sx / 2, sy / 2)] + [(x, y + gap) for x, y in crack] + [(-sx / 2, sy / 2)]
    right = list(reversed(right))
    top_a = slab_piece(M, left, bz, bz + sz, seed=3)
    top_b = slab_piece(M, right, bz, bz + sz, seed=4, sink=0.02, tilt=(0.004, -0.008))

    def top(x, y):
        return top_a(x, y) if y < 0.7 else top_b(x, y)

    # Glyphs: a 2.6 x 1.6 m panel on the slab's top (x across, y along), skipping the crack; then down the front.
    size, g = 0.17, 0.06
    cols, rows = 7, 11                                    # 1.6 m across x 2.6 m along
    o = Vector((-0.8 + 0.035, -1.3 + 0.03, 0))
    rng = np.random.default_rng(11)
    for r in range(rows):
        for c in range(cols):
            if rng.random() < 0.06:
                continue
            p = o + Vector((c * (size + g), r * (size + g), 0))
            if 0.5 < p.y + size and p.y < 0.95:
                continue                                  # the crack runs through here
            p.z = top(p.x + size / 2, p.y + size / 2)
            lay_glyphs(M, p, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)), 1, 1, size, g,
                       seed=1000 + r * 31 + c)
    # Down the block's front face (+X): three columns of glyphs, each its own 6 mm off the rough stone.
    nx = Vector((1, 0, 0))

    def front_off(q):
        d = front_disp(Vector((bx / 2, q.y, q.z)))
        return d.x - bx / 2

    for col_y in (-1.0, 0.0, 1.0):
        lay_glyphs(M, Vector((bx / 2, col_y - 0.18, 0.28)), Vector((0, 1, 0)), Vector((0, 0, 1)), nx, 2, 4, 0.15, 0.06,
                   seed=int(77 + col_y * 10), surface=front_off)

    # Standing stones just outside the slab's corners, leaning out a little.
    for k, (x, y) in enumerate(((1.7, -2.7), (-1.7, -2.7), (1.7, 2.7), (-1.7, 2.7))):
        h = (2.6, 2.95, 2.8, 3.0)[k]
        standing_stone(M, x, y, h, (0.24, 0.2, 0.25, 0.22)[k],
                       (0.03 * math.copysign(1, x), 0.04 * math.copysign(1, y)), seed=50 + k)

    clutter(M, top)

    cv = stone_texture()
    body = TK.make_textured_mesh(M, coll, 1.0, "altar_stone", cv, name="altar")
    glow = bpy.data.materials.new("glyph_glow")
    bsdf = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*GLYPH, 1)
    bsdf.inputs["Emission Color"].default_value = (*GLYPH, 1)
    bsdf.inputs["Emission Strength"].default_value = 2.0
    body.data.materials.append(glow)
    for i in M.glow:
        body.data.polygons[i].material_index = 1

    # The shadow: the block and slab as boxes, the stones as boxes.
    shadow_boxes = [((-bx / 2, -by / 2, 0), (bx / 2, by / 2, bz)), ((-sx / 2, -sy / 2, bz), (sx / 2, sy / 2, bz + sz))]
    for x, y, h in ((1.7, -2.7, 2.6), (-1.7, -2.7, 2.95), (1.7, 2.7, 2.8), (-1.7, 2.7, 3.0)):
        shadow_boxes.append(((x - 0.2, y - 0.22, 0), (x + 0.2, y + 0.22, h)))
    verts, faces = [], []
    for lo, hi in shadow_boxes:
        b0 = len(verts)
        for z in (lo[2], hi[2]):
            for x, y in ((lo[0], lo[1]), (hi[0], lo[1]), (hi[0], hi[1]), (lo[0], hi[1])):
                verts.append((x, y, z))
        faces += [tuple(b0 + i for i in q) for q in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    me = bpy.data.meshes.new("shadow")
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    shadow = bpy.data.objects.new("shadow", me)
    coll.objects.link(shadow)
    shadow.display_type = "WIRE"

    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print(f"BODY altar-hero: {len(body.data.vertices)} verts, {tris} triangles ({len(M.glow)} glyph quads); "
          f"shadow {sum(len(p.vertices) - 2 for p in me.polygons)}")
    if tris > TRI_LIMIT:
        raise SystemExit("over budget")
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="prop")
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o.name in ("altar", "shadow"))
    bpy.context.view_layer.objects.active = body
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED altar-hero: {os.path.getsize(glb) / 1024:.0f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_altar_hero.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
