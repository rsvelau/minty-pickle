"""Midnight Shift: shared parts and pipeline for figures (Blender 5.3): investigators, and pieces the
monsters reuse.

Figures are modelled in the *reference frame* (the investigator rig at 1.78 m: hips ~0.97 m, chin ~1.55 m,
crown ~1.78 m) and the finished mesh is scaled to the figure's height, on a rig built at that height, so
every investigator shares the skeleton, the clips and the weight rules (docs/CHARACTER_RIGS.md).

Since 2026-11-30 a figure may carry one colour texture (≤ 512 px) and up to 5,000 triangles: the parts here
are finer (heads sculpted with a nose, brow, cheekbones and chin, and ears; 24-column torsos; fuller hair)
and textured through texture_kit.py: each part unwraps into its own rectangle of the atlas and is painted in
code (faces, plaid, denim, knit, quilting, hair). Untextured bits (caps, accessories) keep flat colours in
the vertex colours.

Pipeline (build): rig (make_rig.py) → body (your function) → texture → skin (automatic weights, cleaned
by part) → shadow stand-in → test clips (make_test_anims.py) → Collection Exporter → .blend + .glb.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import make_rig  # noqa: E402
import make_test_anims  # noqa: E402
import texture_kit as TK  # noqa: E402
from make_grunge import Builder, _hex, _se, tube_ring, vring  # noqa: E402,F401

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
REF_HEIGHT = 1.78
TRI_LIMIT = 5000                    # investigators (docs/ASSET_BUDGET.md, raised 2026-11-30)
KB_LIMIT = 450


def palette(**hexes):
    return {k: _hex(v) for k, v in hexes.items()}


class Fig:
    """A figure under construction: a TexBuilder, its canvas, and the rig's joints in the reference
    frame."""

    def __init__(self, rig, height):
        self.B = TK.TexBuilder()
        self.cv = TK.Canvas()
        self.rig = rig
        self.k = height / REF_HEIGHT
        self.slouch_amount = 0.0
        self.surfaces = {}

    def head_of(self, bone):
        return self.rig.data.bones[bone].head_local / self.k

    def tail_of(self, bone):
        return self.rig.data.bones[bone].tail_local / self.k

    def slouch(self, z):
        return -self.slouch_amount * max(0.0, min(1.0, (z - 1.2) / 0.3))


# The atlas for an investigator (px, x0 y0 x1 y1). Left and right limbs share their rectangle.
LAYOUT = {
    "head": (0, 0, 320, 176), "hair": (320, 0, 512, 176),
    "torso": (0, 176, 256, 432), "sleeve": (256, 176, 384, 432), "leg": (384, 176, 512, 432),
    "shoe": (0, 432, 128, 512), "hair2": (128, 432, 256, 512), "neck": (256, 432, 320, 480),
    "extra": (320, 432, 504, 512),
}


def _surface(f, key, rings, angles=None, umap=None, top_first=True, zs=None, us=None):
    rect = LAYOUT[key] if isinstance(key, str) else key
    n = len(rings[0])
    if us is None:
        us = (umap or TK.seam_u)(angles) if angles is not None else [((j / n) + 0.5) % 1.0 for j in range(n)]
    vs = TK.ring_vs(rings, top_first)
    return TK.Surface(rect, us, vs, angles=angles, zs=zs, umap=umap or TK.seam_u)


# ---- torso ----------------------------------------------------------------------------------

def open_angles(edge=24, inner=14):
    """An open garment (shirt, jacket) over what's worn under it: (angle, inset) for 24 columns.
    Columns: 0..1 under (left of centre), 2 edge, 3..20 garment, 21 edge, 22..23 under."""
    side = [(inner, True), (edge, True), (edge, False)] + [(a, False) for a in (38, 55, 72, 90, 108, 126, 144, 162)]
    return [(0, True)] + side + [(180, False)] + [(360 - a, i) for a, i in reversed(side)]


CLOSED_ANGLES = [(a, False) for a in (0, 15, 30, 45, 60, 75, 90, 108, 126, 144, 162, 180,
                                       198, 216, 234, 252, 270, 285, 300, 315, 330, 345)]
OPEN_ANGLES = open_angles()


def torso_ring(z, w, df, db, yc, angles, inset=0.016, p=2.6, chest=0.0):
    pts = []
    for deg, ins in angles:
        s, c = _se(math.radians(deg), p)
        d = df if c > 0 else db
        x, y = w * s, yc - d * c
        if chest and c > 0.3:                           # a little shape across the chest
            y -= chest * (1 - abs(s)) * c
        if ins:
            y += inset
            x *= 0.97
        pts.append(Vector((x, y, z)))
    return pts


def torso(f, rows, colour=None, angles=CLOSED_ANGLES, inset=0.016, tag="torso", cap0=None, cap1=None,
          rect="torso", chest=None):
    """rows: (z, half-width, front depth, back depth). Returns the Surface (paint it afterwards)."""
    chest = chest or (lambda z: 0.0)
    rings = [torso_ring(z, w, df, db, f.slouch(z), angles, inset, chest=chest(z)) for z, w, df, db in rows]
    s = _surface(f, rect, rings, angles=[a for a, _ in angles], top_first=False, zs=[r[0] for r in rows])
    f.B.loft_tex(rings, tag, s, colour, cap0=cap0, cap1=cap1)
    f.surfaces["torso"] = s
    return s


def collar(f, rows, col, lo=60, hi=300, step=20, th=0.012, tag="collar", top=None):
    """A band round the back of the neck, open at the front: rows of (z, half-width, depth)."""
    rings = []
    for z, w, d in rows:
        outer, inner = [], []
        for deg in range(lo, hi + 1, step):
            t = math.radians(deg)
            outer.append(Vector((w * math.sin(t), f.slouch(z) - d * math.cos(t), z)))
            inner.append(Vector(((w - th) * math.sin(t), f.slouch(z) - (d - th) * math.cos(t), z)))
        rings.append(outer + inner[::-1])
    f.B.loft(rings, tag, lambda i, j: col, cap0=col, cap1=top or col)


def neck(f, colour, r=0.052, zs=(1.43, 1.49, 1.55, 1.6)):
    rings = [vring(z, r, r + 0.003, r - 0.002, 12, yc=f.slouch(z) + 0.008) for z in zs]
    s = _surface(f, "neck", rings, angles=[j * 30 for j in range(12)], top_first=False, zs=list(zs))
    f.B.loft_tex(rings, "neck", s)
    f.cv.rect(s.rect, colour)
    x, y = s.px(0.5, 0.9)
    f.cv.ellipse(x, y, s.w * 0.3, s.h * 0.25, TK.mix(colour, (0, 0, 0), 0.25), 0.4, soft=1.0, within=s.rect)
    return s


# ---- head -----------------------------------------------------------------------------------

HEAD_ANGLES = [0, 7, 14, 22, 31, 41, 53, 67, 84, 104, 128, 154, 180, 206, 232, 256, 276, 293, 307, 319,
               329, 338, 346, 353]
HEAD_ZS = [1.538, 1.552, 1.567, 1.583, 1.6, 1.616, 1.632, 1.648, 1.665, 1.683, 1.703, 1.725, 1.748, 1.77,
           1.786]


def head_profile(z):
    """(half-width, front, back) of a plain head at height z (reference frame)."""
    table = [  # z, rx, front, back
        (1.538, 0.04, 0.05, 0.03), (1.552, 0.058, 0.074, 0.046), (1.567, 0.067, 0.088, 0.058),
        (1.583, 0.072, 0.094, 0.07), (1.6, 0.076, 0.097, 0.082), (1.616, 0.078, 0.099, 0.089),
        (1.632, 0.079, 0.1, 0.094), (1.648, 0.08, 0.1, 0.097), (1.665, 0.081, 0.099, 0.099),
        (1.683, 0.082, 0.098, 0.1), (1.703, 0.081, 0.095, 0.1), (1.725, 0.078, 0.089, 0.097),
        (1.748, 0.071, 0.079, 0.089), (1.77, 0.056, 0.062, 0.073), (1.786, 0.03, 0.034, 0.042),
    ]
    zs = [t[0] for t in table]
    out = []
    for k in (1, 2, 3):
        out.append(float(_interp(z, zs, [t[k] for t in table])))
    return out


def _interp(x, xs, ys):
    if x <= xs[0]:
        return ys[0]
    for a, b, ya, yb in zip(xs, xs[1:], ys, ys[1:]):
        if x <= b:
            return ya + (yb - ya) * (x - a) / (b - a)
    return ys[-1]


def _g(x, mu, s):
    return math.exp(-((x - mu) / s) ** 2)


def face_shape(nose=1.0, brow=1.0, cheek=1.0, chin=1.0, jaw=1.0, lips=1.0):
    """A shaping function (theta degrees, z) -> extra radius (m): the features that make a face read in
    profile and three-quarter view."""
    def fn(theta, z):
        t = ((theta + 180) % 360) - 180
        r = 0.0
        r += nose * 0.026 * _g(t, 0, 7) * _g(z, 1.636, 0.018)          # nose tip
        r += nose * 0.012 * _g(t, 0, 6) * _g(z, 1.66, 0.016)           # bridge
        r += brow * 0.007 * _g(abs(t), 20, 14) * _g(z, 1.69, 0.008)    # brow ridge
        r -= 0.006 * _g(abs(t), 22, 9) * _g(z, 1.672, 0.008)           # eye sockets
        r += cheek * 0.006 * _g(abs(t), 45, 16) * _g(z, 1.645, 0.016)  # cheekbones
        r += lips * 0.005 * _g(t, 0, 12) * _g(z, 1.598, 0.008)         # lips
        r += chin * 0.009 * _g(t, 0, 16) * _g(z, 1.567, 0.012)         # chin
        r += jaw * 0.004 * _g(abs(t), 70, 20) * _g(z, 1.575, 0.02)     # jaw corner
        return r
    return fn


def head(f, shape=None, width=1.0, depth=1.0, fwd=-0.004, cap=(0.85, 0.65, 0.55), zs=HEAD_ZS):
    """A sculpted head (22 columns, dense at the front). Returns the Surface (face_u: the front half takes
    two thirds of the width, for the face)."""
    shape = shape or face_shape()
    yc = f.slouch(1.7) + fwd
    rings = []
    for z in zs:
        rx, fr, bk = head_profile(z)
        pts = []
        for a in HEAD_ANGLES:
            t = math.radians(a)
            s, c = math.sin(t), math.cos(t)
            ry = (fr if c > 0 else bk) * depth
            dr = shape(a, z)
            pts.append(Vector(((rx * width + dr * abs(s)) * s, yc - (ry + dr * max(c, 0)) * c, z)))
        rings.append(pts)
    s = _surface(f, "head", rings, angles=HEAD_ANGLES, umap=TK.face_u, top_first=False, zs=list(zs))
    f.B.loft_tex(rings, "head", s, cap0=None)
    # close the bottom (under the chin) and the crown with flat skin
    f.B.face(list(reversed(range(len(f.B.verts) - len(rings) * len(HEAD_ANGLES),
                                 len(f.B.verts) - (len(rings) - 1) * len(HEAD_ANGLES)))), cap)
    f.B.face(list(range(len(f.B.verts) - len(HEAD_ANGLES), len(f.B.verts))), cap)
    f.surfaces["head"] = s
    s.yc = yc
    return s


def ears(f, yc, colour, z=1.645, size=1.0, width=1.0):
    """Small ears on the sides of the head (flat colour)."""
    for sx in (1, -1):
        rx, _, _ = head_profile(z)
        base = Vector((sx * (rx * width - 0.006), yc + 0.006, z))
        rings = []
        for k, (out, h, d) in enumerate(((0.0, 0.026, 0.016), (0.012, 0.03, 0.018), (0.018, 0.022, 0.013))):
            c = base + Vector((sx * out * size, 0.004 * k, 0))
            rings.append([c + Vector((0, d * size * math.cos(a), h * size * math.sin(a)))
                          for a in (math.radians(x) for x in (90, 150, 210, 270, 330, 30))])
        f.B.loft(rings, "head", lambda i, j: colour, cap1=TK.mix(colour, (0, 0, 0), 0.15))


# ---- hair -----------------------------------------------------------------------------------

def hair_arc(z, a, bf, bb, t0, th, yc, M=7, lo=None, hi=None, bump=0.0, phase=0, xoff=0.0):
    lo = t0 if lo is None else lo
    hi = 360 - t0 if hi is None else hi
    outer, inner = [], []
    for k in range(M):
        t = math.radians(lo + (hi - lo) * k / (M - 1))
        s, c = math.sin(t), math.cos(t)
        b = bf if c > 0 else bb
        e = bump if (k + phase) % 2 else 0.0
        outer.append(Vector(((a + e) * s + xoff, yc - (b + e) * c, z)))
        inner.append(Vector(((a - th) * s + xoff, yc - (b - th) * c, z)))
    return outer + inner[::-1]


def hair_shell(f, rows, yc, M=7, tag="hair", rag=None, bumps=None, rect="hair", cap1=None, lo=None, hi=None,
               colour=(0.5, 0.4, 0.3)):
    """Solid hair, open at the face: rows (z, a, front, back, opening, thickness), top row tiny.
    Textured: columns across the arc (outer then inner), rings down. Returns the Surface."""
    rings = []
    for i, (z, a, fr, b, t0, th) in enumerate(rows):
        r = hair_arc(z, a, fr, b, t0, th, yc, M, lo=lo, hi=hi, bump=bumps(i) if bumps else 0.0, phase=i)
        if rag and i == len(rows) - 1:
            for k in range(M):
                r[k].z += rag[k % len(rag)]
                r[2 * M - 1 - k].z += rag[k % len(rag)]
        rings.append(r)
    n = 2 * M
    us = [j / n for j in range(n)]
    s = TK.Surface(LAYOUT[rect] if isinstance(rect, str) else rect, us, TK.ring_vs(rings, True),
                   zs=[r[0] for r in rows])
    f.B.loft_tex(rings, tag, s, cap0=colour, cap1=cap1 or colour)
    return s


def tube(f, path, tag, colour, n=6, ref=(1, 0, 0), cap0=None, cap1=None, phase=0.0, rect=None):
    """A tube along path [(point, ru, rw)], rings perpendicular to it. With rect: textured."""
    rings = []
    for i, (p, ru, rw) in enumerate(path):
        p = Vector(p)
        a = Vector(path[min(i + 1, len(path) - 1)][0]) - Vector(path[max(i - 1, 0)][0])
        rings.append(tube_ring(p, a, Vector(ref), ru, rw, n, phase))
    if rect:
        s = _surface(f, rect, rings)
        f.B.loft_tex(rings, tag, s, cap0=cap0, cap1=cap1)
        return s
    return f.B.loft(rings, tag, colour, cap0=cap0, cap1=cap1)


def torus(f, centre, axis, ref, radius, r_tube, colour, tag, segs=10, sides=3, squash=1.0):
    u, w = _frame_v(axis, ref)
    axis = Vector(axis).normalized()
    rings = []
    for i in range(segs + 1):
        a = 2 * math.pi * (i % segs) / segs
        radial = u * math.cos(a) + w * math.sin(a)
        c = Vector(centre) + radial * radius
        rings.append([c + radial * (r_tube * math.cos(2 * math.pi * j / sides))
                      + axis * (r_tube * squash * math.sin(2 * math.pi * j / sides)) for j in range(sides)])
    f.B.loft(rings, tag, lambda i, j: colour)


def _frame_v(axis, ref):
    axis = Vector(axis).normalized()
    ref = Vector(ref)
    u = (ref - ref.dot(axis) * axis).normalized()
    return u, axis.cross(u)


def palette_cells(f, s, colour):
    s.paint_cells(f.cv, colour, s.bands, s.cols)


# ---- arms -----------------------------------------------------------------------------------

def sleeve(f, s, stops, n=12, cuff_colour=None, lining=0.62, rect="sleeve"):
    """stops: (segment 'u'/'f', fraction, radius front-back, radius in the arm's plane). Textured
    (both sleeves share the rectangle). Returns the Surface."""
    J, E, W = f.head_of(f"upperarm_{s}"), f.head_of(f"forearm_{s}"), f.head_of(f"hand_{s}")
    rings, last = [], None
    for seg, t, ry, rp in stops:
        a, b = (J, E) if seg == "u" else (E, W)
        p = a + (b - a) * t
        rings.append(tube_ring(p, (b - a).normalized(), Vector((0, 0, 1)), rp, ry, n))
        last = (p, (b - a).normalized())
    surf = _surface(f, rect, rings)
    ids = f.B.loft_tex(rings, f"sleeve_{s}", surf)
    if cuff_colour:
        p, d = last
        cin = [p + d * 0.005 + (q - p) * lining for q in rings[-1]]
        cid = f.B.ring(cin, f"sleeve_{s}")
        for j in range(n):
            k = (j + 1) % n
            f.B.face((ids[-1][j], ids[-1][k], cid[k], cid[j]), cuff_colour)
    return surf


def mitten(f, s, colour, size=1.0):
    """A mitten hand: palm and fingers in one, a thumb, knuckles a shade darker (flat colours)."""
    W, Tp = f.head_of(f"hand_{s}"), f.tail_of(f"hand_{s}")
    dh = (Tp - W).normalized()
    rows = [(-0.02, 0.029, 0.021), (0.012, 0.038, 0.024), (0.045, 0.045, 0.024), (0.075, 0.046, 0.022),
            (0.1, 0.043, 0.02), (0.118, 0.036, 0.016), (0.13, 0.022, 0.011)]
    rings = [tube_ring(W + dh * d * size, dh, Vector((0, 0, 1)), t * size, w * size, 8) for d, w, t in rows]
    knuck = TK.mix(colour, (0, 0, 0), 0.12)
    f.B.loft(rings, f"hand_{s}", lambda i, j: knuck if i == 3 and j in (0, 1, 7) else colour, cap1=colour)
    base = W + dh * 0.03 * size + Vector((0, -0.033 * size, 0))
    mid = base + (dh * 0.022 + Vector((0, -0.022, 0))) * size
    tip = mid + (dh * 0.022 + Vector((0, -0.01, 0))) * size
    ax = (tip - base).normalized()
    f.B.loft([tube_ring(base, ax, dh, 0.014 * size, 0.016 * size, 6),
              tube_ring(mid, ax, dh, 0.012 * size, 0.013 * size, 6),
              tube_ring(tip, ax, dh, 0.009 * size, 0.01 * size, 6)], f"hand_{s}", lambda i, j: colour,
             cap1=colour)


# ---- legs and feet --------------------------------------------------------------------------

def knee_fwd(z):
    return -0.02 * max(0.0, 1 - abs(z - 0.51) / 0.4)


def leg(f, s, rows, hem_inner=None, hem_colour=None, inward=0.012, n=12, rect="leg"):
    """rows: (z, rx, ry) from the top (inside the torso) down. Textured (both legs share the rectangle),
    the seam on the inside of the leg. Returns the Surface."""
    sx = 1 if s == "L" else -1
    x0 = f.head_of(f"thigh_{s}").x
    rings = [vring(z, rx, ry, ry, n, xc=x0 - sx * inward * max(0.0, min(1.0, (z - 0.76) / 0.21)),
                   yc=knee_fwd(z)) for z, rx, ry in rows]
    # The seam on the inside of each leg, and the right leg mirrored, so the front is u = 0.25 and the
    # outside u = 0.5 on both (they share the rectangle).
    angles = [j * 360 / n for j in range(n)]
    us = [((a - 270) % 360) / 360 if sx > 0 else ((90 - a) % 360) / 360 for a in angles]
    surf = TK.Surface(LAYOUT[rect], us, TK.ring_vs(rings, True), zs=[r[0] for r in rows])
    ids = f.B.loft_tex(rings, f"leg_{s}", surf)
    if hem_inner:
        z = rows[-1][0]
        hid = f.B.ring(vring(z, hem_inner, hem_inner, hem_inner, n, xc=x0, yc=knee_fwd(z)), f"leg_{s}")
        for j in range(n):
            k = (j + 1) % n
            f.B.face((ids[-1][j], ids[-1][k], hid[k], hid[j]), hem_colour)
    return surf


SHOE_SECS = [(0.08, 0.04, 0.08), (0.06, 0.046, 0.098), (0.03, 0.049, 0.108), (0.0, 0.05, 0.108),
             (-0.035, 0.052, 0.098), (-0.07, 0.054, 0.082), (-0.105, 0.054, 0.07), (-0.14, 0.049, 0.062),
             (-0.165, 0.04, 0.055), (-0.184, 0.024, 0.045)]


def shoe(f, s, secs=None, shaft=None, shaft_colour=None, sole_h=0.026, welt_h=0.034, sole=(0.1, 0.1, 0.1),
         welt=(0.4, 0.35, 0.3), rect="shoe", flat=(0.2, 0.2, 0.2)):
    """A shoe or boot lofted heel to toe; the upper is textured (shared rectangle), sole and welt flat.
    shaft: (z, r) rings of an ankle shaft (boots, socks), textured too (shaft_colour: flat colour
    instead). Returns the upper's Surface."""
    x0 = f.head_of(f"thigh_{s}").x
    if shaft:
        rings = [vring(z, r, r + 0.002, r, 10, xc=x0, yc=0.012) for z, r in shaft]
        if shaft_colour:
            f.B.loft(rings, f"boot_{s}", lambda i, j: shaft_colour)
        else:
            x_0, y_0, x_1, y_1 = LAYOUT[rect]
            ss = _surface(f, (x_0, y_0, x_1, y_0 + (y_1 - y_0) * 0.35), rings)
            f.B.loft_tex(rings, f"boot_{s}", ss)
    secs = secs or SHOE_SECS
    upper, lower = [], []
    for y, w, h in secs:
        lower.append([Vector(p) for p in ((x0 + w + 0.005, y, 0.0), (x0 + w + 0.005, y, sole_h),
                                          (x0 - w - 0.005, y, sole_h), (x0 - w - 0.005, y, 0.0))])
        upper.append([Vector(p) for p in ((x0 + w, y, welt_h), (x0 + w * 0.92, y, h * 0.6),
                                          (x0 + w * 0.6, y, h), (x0, y, h * 1.02), (x0 - w * 0.6, y, h),
                                          (x0 - w * 0.92, y, h * 0.6), (x0 - w, y, welt_h))])
    f.B.loft(lower, f"boot_{s}", lambda i, j: sole if j != 1 else welt, cap0=sole, cap1=sole)
    x_0, y_0, x_1, y_1 = LAYOUT[rect]
    su = TK.Surface((x_0, y_0 + (y_1 - y_0) * 0.35, x_1, y_1), [k / 6 for k in range(7)],
                    TK.ring_vs(upper, True))
    f.B.loft_tex(upper, f"boot_{s}", su, closed=False)
    # close the heel and the toe
    f.B.face(list(range(len(f.B.verts) - len(upper) * 7, len(f.B.verts) - (len(upper) - 1) * 7))[::-1], flat)
    f.B.face(list(range(len(f.B.verts) - 7, len(f.B.verts))), flat)
    return su


# ---- the old untextured mesh (monsters before 2026-11-30 used it) -----------------------------------

def make_mesh(f, coll):
    B = f.B
    me = bpy.data.meshes.new("body")
    me.from_pydata([tuple(v * f.k) for v in B.verts], [], B.faces)
    me.validate()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly, c in zip(me.polygons, B.cols):
        for li in poly.loop_indices:
            col.data[li].color_srgb = (*c, 1.0)
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    mat = bpy.data.materials.get("figure") or bpy.data.materials.new("figure")
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    attr = nt.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 1.0
    me.materials.append(mat)
    body = bpy.data.objects.new("body", me)
    coll.objects.link(body)
    return body


# ---- skin -----------------------------------------------------------------------------------

def _seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (a + ab * t - p).length


def _lerp_w(z, z0, z1, a, b):
    t = max(0.0, min(1.0, (z - z0) / (z1 - z0)))
    out = {}
    for n, w in a.items():
        out[n] = out.get(n, 0) + w * (1 - t)
    for n, w in b.items():
        out[n] = out.get(n, 0) + w * t
    return out


def hair_weights(z):
    """Hair by height (reference frame): the head above the jaw, then resting on the neck and the
    shoulders (chest) the further down it hangs, so long hair doesn't stretch with the arms."""
    if z > 1.56:
        return {"head": 1.0}
    if z > 1.52:
        return _lerp_w(z, 1.52, 1.56, {"head": 0.75, "neck": 0.25}, {"head": 1.0})
    if z > 1.42:
        return _lerp_w(z, 1.42, 1.52, {"head": 0.35, "neck": 0.35, "chest": 0.3},
                       {"head": 0.75, "neck": 0.25})
    return _lerp_w(z, 1.3, 1.42, {"head": 0.15, "neck": 0.25, "chest": 0.6},
                   {"head": 0.35, "neck": 0.35, "chest": 0.3})


def skirt_weights(p):
    """A skirt or coat tails (reference frame): the hips at the waist, more and more the thigh on its side
    further down (split between both thighs near the middle), so the hem follows the legs a little."""
    side = "L" if p.x >= 0 else "R"
    other = "R" if side == "L" else "L"
    d = max(0.0, min(1.0, (0.93 - p.z) / 0.35))
    lat = min(1.0, abs(p.x) / 0.09)
    th = 0.7 * d
    w = {"hips": 1.0 - th}
    if th:
        w[f"thigh_{side}"] = th * (0.5 + 0.5 * lat)
        if lat < 1.0:
            w[f"thigh_{other}"] = th * 0.5 * (1 - lat)
    return w


def skin(f, body, tags):
    """Automatic weights, then cleaned by part. Tags: head, hair*, ponytail, earring, hat, glasses, necklace,
    collar, neck, torso, skirt, held_L, pack, sleeve_X, hand_X, leg_X, boot_X."""
    rig = f.rig
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    bones = rig.data.bones
    deform = [b.name for b in bones if b.use_deform and b.name != "root"
              and not b.name.startswith("socket_")]
    idx = {g.index: g.name for g in body.vertex_groups}

    def nearest(p, allowed):
        return min(allowed, key=lambda n: _seg_dist(p, bones[n].head_local, bones[n].tail_local))

    new = {}
    for v in body.data.vertices:
        p = v.co / f.k
        tag = tags[v.index]
        w = {idx[g.group]: g.weight for g in v.groups if g.weight > 1e-4 and idx[g.group] in deform}
        s = "L" if p.x >= 0 else "R"
        if tag in ("head", "earring", "hat", "glasses"):
            w = {"head": 1.0}
        elif tag == "skirt":
            w = skirt_weights(p)
        elif tag == "held_L":                       # carried under the left arm, against the ribs
            w = {"upperarm_L": 0.55, "chest": 0.45}
        elif tag == "pack":                         # on the back
            w = {"chest": 0.8, "spine": 0.2}
        elif tag.startswith("hair"):
            w = hair_weights(p.z)
        elif tag == "ponytail":
            w = {"head": 1.0} if p.z > 1.55 else _lerp_w(p.z, 1.4, 1.55, {"head": 0.55, "neck": 0.3,
                                                                          "chest": 0.15}, {"head": 1.0})
        elif tag == "necklace":
            w = {"neck": 0.4, "chest": 0.6}
        elif tag == "collar":
            w = {"neck": 0.4, "chest": 0.6} if p.z > 1.44 else {"chest": 1.0}
        elif tag == "neck":
            w = _lerp_w(p.z, 1.45, 1.58, {"chest": 0.6, "neck": 0.4}, {"neck": 0.6, "head": 0.4})
        elif tag == "torso":
            ang = math.degrees(math.atan2(p.x, -p.y))
            if p.z < 0.95:
                thigh = 0.0 if abs(p.x) < 0.04 else min(0.35, 0.35 * (0.95 - p.z) / 0.17)
                w = {"hips": 1 - thigh}
                if thigh:
                    w[f"thigh_{s}"] = thigh
            elif abs(ang) < 70 or p.z < 1.38:
                w = {k: x for k, x in w.items() if k in ("hips", "spine", "chest", "neck")}
                if not w:
                    w = {nearest(v.co, ["hips", "spine", "chest"]): 1.0}
            else:
                w = {k: x for k, x in w.items() if k in ("chest", "neck", f"shoulder_{s}", "spine")}
                if not w:
                    w = {"chest": 1.0}
        elif tag.startswith("sleeve_") or tag.startswith("hand_"):
            s = tag[-1]
            ok = {"chest", f"shoulder_{s}", f"upperarm_{s}", f"forearm_{s}", f"hand_{s}"}
            if tag.startswith("hand_"):
                ok = {f"forearm_{s}", f"hand_{s}"}
            w = {k: x for k, x in w.items() if k in ok}
            if not w:
                w = {nearest(v.co, sorted(ok)): 1.0}
        elif tag.startswith("leg_"):
            s = tag[-1]
            ok = {"hips", f"thigh_{s}", f"shin_{s}", f"foot_{s}"}
            w = {k: x for k, x in w.items() if k in ok}
            if p.z > 0.9:
                w = _lerp_w(p.z, 0.88, 0.97, {f"thigh_{s}": 0.8, "hips": 0.2},
                            {f"thigh_{s}": 0.5, "hips": 0.5})
            if not w:
                w = {nearest(v.co, sorted(ok)): 1.0}
        elif tag.startswith("boot_"):
            s = tag[-1]
            toe_y = bones[f"toe_{s}"].head_local.y / f.k
            if p.z > 0.12 and p.y > -0.06:
                w = _lerp_w(p.z, 0.1, 0.24, {f"foot_{s}": 0.7, f"shin_{s}": 0.3},
                            {f"shin_{s}": 0.85, f"foot_{s}": 0.15})
            elif p.y < toe_y + 0.02:
                w = _lerp_w(p.y, toe_y - 0.03, toe_y + 0.02, {f"toe_{s}": 1.0},
                            {f"toe_{s}": 0.5, f"foot_{s}": 0.5})
            else:
                w = {f"foot_{s}": 1.0}
        if not w:
            w = {nearest(v.co, deform): 1.0}
        w = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
        tot = sum(w.values())
        new[v.index] = {k: x / tot for k, x in w.items()}

    for g in list(body.vertex_groups):
        body.vertex_groups.remove(g)
    used = sorted({n for w in new.values() for n in w})
    groups = {n: body.vertex_groups.new(name=n) for n in used}
    for vi, w in new.items():
        for n, x in w.items():
            groups[n].add([vi], x, "REPLACE")


# A blocky shadow stand-in for an investigator (required over 2,500 triangles), per bone half-widths (m).
SHADOW_W = {"hips": 0.15, "spine": 0.15, "chest": 0.17, "neck": 0.05, "head": 0.1, "shoulder": 0.05,
            "upperarm": 0.05, "forearm": 0.045, "hand": 0.035, "thigh": 0.075, "shin": 0.06, "foot": 0.05,
            "toe": 0.04}


def build(name, height, body_fn, blend, glb, image_name=None, style="male"):
    """Rig at `height`, body from body_fn(fig) in the reference frame (it paints f.cv too), texture,
    skin, shadow stand-in, clips (in the given movement style: make_test_anims.STYLES), Collection Exporter,
    .blend and .glb."""
    import make_werewolf as WW                      # its shadow builder is generic
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("investigator", name="investigator", height=height)
    rig["model"] = name
    coll = rig.users_collection[0]
    f = Fig(rig, height)
    body_fn(f)
    body = TK.make_textured_mesh(f.B, coll, f.k, image_name or f"{name}_colour", f.cv)
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    shadow = WW.make_shadow(rig, coll, {k: v * f.k for k, v in SHADOW_W.items()})
    st = sum(len(p.vertices) - 2 for p in shadow.data.polygons)
    print(f"BODY {name}: {len(body.data.vertices)} verts, {len(body.data.polygons)} faces, {tris} triangles; "
          f"shadow {st}")
    if tris > TRI_LIMIT:
        raise SystemExit(f"{name} over budget: {tris} > {TRI_LIMIT}")
    skin(f, body, f.B.tags)
    make_test_anims.animate(rig, verbose=False, style=style)     # male, female or tactical movement
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="figure")
    bpy.context.scene.frame_set(1)
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    print(f"SAVED {os.path.abspath(blend)} ({os.path.getsize(blend)} bytes)")
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in coll.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_figure(os.path.abspath(glb))
    kb = os.path.getsize(glb) / 1024
    print(f"EXPORTED {os.path.abspath(glb)} ({os.path.getsize(glb)} bytes, {kb:.0f} KB)")
    if kb > KB_LIMIT:
        print(f"WARNING {name}: {kb:.0f} KB is over {KB_LIMIT} KB")
    return rig, body, tris
