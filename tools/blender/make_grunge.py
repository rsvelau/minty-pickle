"""Midnight Shift: Mikey, the grunge investigator, and the small mesh helpers every figure builder uses.

Mikey is now built with the other investigators (make_investigators.py, textured, on investigator_kit.py);
this script still builds him on its own, to the same files:

  blender --background --factory-startup --python make_grunge.py

    -> tools/blender/models/investigator_grunge.blend, public/models/investigators/grunge.glb

The helpers below (Builder, tube_ring, vring, _se, _hex) are imported by investigator_kit.py,
texture_kit.py, make_werewolf.py and make_barghest.py.
"""

import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))


def _hex(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


class Builder:
    """Collects vertices (with a tag for the weight clean-up) and coloured faces."""

    def __init__(self):
        self.verts, self.tags, self.faces, self.cols = [], [], [], []

    def ring(self, pts, tag):
        start = len(self.verts)
        for p in pts:
            self.verts.append(Vector(p))
            self.tags.append(tag)
        return list(range(start, start + len(pts)))

    def face(self, idx, col):
        self.faces.append(tuple(idx))
        self.cols.append(col)

    def loft(self, rings, tag, colour, closed=True, cap0=None, cap1=None):
        """rings: lists of points, all the same length. colour(band, column) -> rgb.
        cap0 / cap1: colour for an n-gon closing the first / last ring (None: open)."""
        ids = [self.ring(r, tag(i) if callable(tag) else tag) for i, r in enumerate(rings)]
        n = len(rings[0])
        for i in range(len(ids) - 1):
            a, b = ids[i], ids[i + 1]
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                self.face((a[j], a[k], b[k], b[j]), colour(i, j))
        if cap0:
            self.face(list(reversed(ids[0])), cap0)
        if cap1:
            self.face(ids[-1], cap1)
        return ids


def _frame(axis, ref):
    """Unit vectors u (towards ref, perpendicular to axis) and w = axis x u."""
    axis = Vector(axis).normalized()
    ref = Vector(ref)
    u = (ref - ref.dot(axis) * axis).normalized()
    return u, axis.cross(u)


def tube_ring(c, axis, ref, ru, rw, n, phase=0.0):
    u, w = _frame(axis, ref)
    out = []
    for j in range(n):
        a = phase + 2 * math.pi * j / n
        out.append(Vector(c) + u * (ru * math.cos(a)) + w * (rw * math.sin(a)))
    return out


def vring(z, rx, ryf, ryb, n, xc=0.0, yc=0.0, push=None, angles=None):
    """Horizontal ring, vertex 0 at the front (-Y), going round towards +X (the figure's left).
    angles: degrees for each vertex instead of n even steps."""
    pts = []
    for j in range(n):
        t = math.radians(angles[j]) if angles else 2 * math.pi * j / n
        s, c = math.sin(t), math.cos(t)
        ry = ryf if c > 0 else ryb
        p = Vector((xc + rx * s, yc - ry * c, z))
        if push and j in push:
            p.y -= push[j]
        pts.append(p)
    return pts


def _se(t, p=2.6):
    """Superellipse (sin, cos) for angle t: boxier than a circle, for the torso."""
    s, c = math.sin(t), math.cos(t)
    return (math.copysign(abs(s) ** (2 / p), s), math.copysign(abs(c) ** (2 / p), c))


def _cli():
    sys.path.insert(0, HERE)
    import make_investigators
    make_investigators.build("mikey")


if __name__ == "__main__" and bpy.app.background:
    _cli()
