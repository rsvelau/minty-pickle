"""Midnight Shift: the grunge investigator (Blender 5.3), built to docs/CHARACTER_RIGS.md.

A late-20s man in 90s grunge: long light-brown hair parted in the middle, full beard stubble, an open
red plaid flannel over a faded dark-grey band T-shirt, worn mid-blue jeans bunched over scuffed dark
boots. 1.78 m, slouched a little, in the shared investigator A-pose. He carries the flashlight in his
left hand (the game hangs the lens and beam on `socket_hand_L`; only the hand is modelled).

Everything is built from code, so it can be re-run and tweaked:
  - the rig: make_rig.build("investigator", height=1.78), no placeholder body;
  - `body`: one low-poly, flat-shaded mesh of lofted rings, one material, colours in the `Col` Color
    Attribute (plaid, stubble and denim fade are face colours on the right faces), ≤ 2,500 triangles;
  - skinning: automatic weights, then cleaned (hair on head/neck/chest, shirt fronts on chest/spine,
    no `root`, no sockets, ≤ 4 influences, normalised);
  - the test clips from make_test_anims.py;
  - a Collection Exporter to public/models/investigators/grunge.glb.

Command line:

  blender --background --factory-startup --python make_grunge.py -- [--blend out.blend] [--glb out.glb]

Defaults: tools/blender/models/investigator_grunge.blend and public/models/investigators/grunge.glb.
"""

import argparse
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

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
BLEND = os.path.join(HERE, "models", "investigator_grunge.blend")
GLB = os.path.join(REPO, "public", "models", "investigators", "grunge.glb")
HEIGHT = 1.78
TRI_LIMIT = 2500


def _hex(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


# Colours are sRGB, as a designer would pick them (written with color_srgb).
C = {k: _hex(v) for k, v in dict(
    skin="#dca684", stubble="#a07e6e", eyes="#5a3d2e", lips="#b07a66",
    hair="#9c7549", hair_dark="#7d5c38", hair_light="#b08a5c",
    red="#a8261f", red_dark="#651612", black="#221616", placket="#7a1b16",
    tee="#4b4b4f", tee_print="#8d8b85", tee_dark="#3a3a3e",
    jeans="#4a6996", jeans_fade="#7d9bc2", jeans_mid="#5f80ab", jeans_seam="#3b5680",
    boot="#241e1c", scuff="#4d413b", sole="#151313", welt="#7e6a4c",
).items()}


# ---- mesh building ----------------------------------------------------------------------------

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


# Torso ring: the open shirt is a step between the T-shirt (inset) and the flannel fronts.
#   columns: 0 tee | 1 placket edge | 2..11 flannel | 12 placket edge | 13 tee
TORSO_ANGLES = [(0, True), (22, True), (22, False), (55, False), (90, False), (125, False),
                (155, False), (180, False), (205, False), (235, False), (270, False), (305, False),
                (338, False), (338, True)]
FLANNEL_V = {2: 0, 3: 1, 4: 0, 5: 1, 6: 0, 7: 0, 8: 1, 9: 0, 10: 1, 11: 0}   # vertical stripes


def torso_ring(z, w, df, db, yc):
    pts = []
    for deg, inset in TORSO_ANGLES:
        s, c = _se(math.radians(deg))
        d = df if c > 0 else db
        x, y = w * s, yc - d * c
        if inset:                       # the T-shirt sits behind the shirt fronts
            y += 0.016
            x *= 0.97
        pts.append(Vector((x, y, z)))
    return pts


def build_body(rig):
    B = Builder()
    bones = rig.data.bones
    L = lambda n: bones[n].head_local.copy()           # noqa: E731
    T = lambda n: bones[n].tail_local.copy()           # noqa: E731

    def slouch(z):          # shoulders and head a little forward
        return -0.016 * max(0.0, min(1.0, (z - 1.2) / 0.3))

    # -- torso: shirt tails (hem 0.78) up to the collar --------------------------------------
    torso = [  # z, half-width, front depth, back depth
        (0.775, 0.192, 0.125, 0.132), (0.84, 0.186, 0.12, 0.126), (0.905, 0.18, 0.114, 0.12),
        (0.97, 0.174, 0.108, 0.115), (1.04, 0.166, 0.104, 0.11), (1.11, 0.165, 0.106, 0.108),
        (1.18, 0.172, 0.112, 0.108), (1.25, 0.182, 0.118, 0.11), (1.32, 0.192, 0.12, 0.116),
        (1.385, 0.198, 0.112, 0.118), (1.44, 0.18, 0.092, 0.104), (1.475, 0.14, 0.075, 0.085),
        (1.5, 0.078, 0.06, 0.062),
    ]
    rings = [torso_ring(z, w, df, db, slouch(z)) for z, w, df, db in torso]
    nb = len(rings) - 1

    def torso_col(i, j):
        top = nb - 1 - i                               # band counted from the collar
        if j in (0, 13):
            if i == nb - 1:
                return C["skin"]                       # the neckline
            if i == 8:
                return C["tee_print"]                  # the band-tee print
            if i == 7:
                return C["tee_dark"]
            return C["tee"]
        if j in (1, 12):
            return C["placket"]
        if i == 0:
            return C["red_dark"]                       # shirt-tail hem
        h = top % 3 == 1
        v = FLANNEL_V[j]
        return C["black"] if h and v else (C["red_dark"] if h or v else C["red"])

    B.loft(rings, "torso", torso_col, cap1=C["skin"])

    # Collar: a turned-down band round the back of the neck (a thin closed slab).
    col_rings = []
    for z, w, d in ((1.47, 0.112, 0.088), (1.535, 0.074, 0.066)):
        outer, inner = [], []
        for deg in range(60, 301, 40):
            t = math.radians(deg)
            outer.append(Vector((w * math.sin(t), slouch(z) - d * math.cos(t), z)))
            inner.append(Vector(((w - 0.012) * math.sin(t), slouch(z) - (d - 0.012) * math.cos(t), z)))
        col_rings.append(outer + inner[::-1])
    B.loft(col_rings, "collar", lambda i, j: C["red_dark"], cap0=C["red_dark"], cap1=C["red"])

    # -- neck --------------------------------------------------------------------------------
    B.loft([vring(z, 0.052, 0.054, 0.05, 8, yc=slouch(z) + 0.01) for z in (1.44, 1.51, 1.585)],
           "neck", lambda i, j: C["skin"])

    # -- head (12 round, the front vertex makes the nose) ------------------------------------
    yc = slouch(1.7) - 0.004
    head = [  # z, rx, front, back, nose push
        (1.545, 0.048, 0.055, 0.035, 0), (1.565, 0.068, 0.088, 0.055, 0.004),
        (1.6, 0.076, 0.098, 0.08, 0.004), (1.632, 0.079, 0.103, 0.092, 0.03),
        (1.662, 0.08, 0.1, 0.098, 0.012), (1.695, 0.081, 0.097, 0.1, 0.004),
        (1.735, 0.077, 0.088, 0.097, 0), (1.77, 0.058, 0.065, 0.078, 0),
    ]
    # Uneven steps: narrow at the front so column 1 / 10 sits on each eye, wider round the back.
    ha = [0, 15, 36, 62, 95, 135, 180, 225, 265, 298, 324, 345]
    hrings = [vring(z, rx, f, b, 12, yc=yc, push={0: p}, angles=ha) for z, rx, f, b, p in head]

    def head_col(i, j):
        # columns: 0/11 centre (nose, lips, chin), 1/10 eyes, 2/9 cheeks, 3/8 jaw corner, 4-7 ears, back
        if i == 0:
            return C["stubble"]                        # under the jaw
        if i == 1 and j not in (5, 6):
            return C["stubble"]                        # chin and jawline, back to the ears
        if i == 2 and j in (0, 1, 2, 3, 8, 9, 10, 11):
            return C["stubble"]                        # upper lip, moustache and cheeks
        if i == 4 and j in (1, 10):
            return C["eyes"]                           # eyes under the brow
        return C["skin"]

    B.loft(hrings, "head", head_col, cap0=C["stubble"], cap1=C["skin"])

    # -- hair ----------------------------------------------------------------------------------
    # Shell: open-fronted arcs round the head (outer and inner surface, so it's solid from any
    # side), parted in the middle, falling round the face down to the jaw.
    M = 7

    def arc(z, a, bf, bb, t0, th, ycx, lo=None, hi=None):
        lo = t0 if lo is None else lo
        hi = 360 - t0 if hi is None else hi
        outer, inner = [], []
        for k in range(M):
            t = math.radians(lo + (hi - lo) * k / (M - 1))
            s, c = math.sin(t), math.cos(t)
            b = bf if c > 0 else bb
            outer.append(Vector((a * s, ycx - b * c, z)))
            inner.append(Vector(((a - th) * s, ycx - (b - th) * c, z)))
        return outer + inner[::-1]

    shell = [  # z, a, front, back, opening angle, thickness
        (1.822, 0.004, 0.004, 0.005, 10, 0.002), (1.806, 0.066, 0.062, 0.078, 10, 0.022),
        (1.79, 0.084, 0.082, 0.097, 12, 0.024),
        (1.768, 0.095, 0.097, 0.106, 16, 0.026), (1.728, 0.101, 0.106, 0.113, 26, 0.026),
        (1.683, 0.105, 0.11, 0.117, 40, 0.026), (1.635, 0.107, 0.108, 0.119, 50, 0.026),
        (1.585, 0.109, 0.103, 0.12, 55, 0.026), (1.535, 0.112, 0.094, 0.121, 60, 0.026),
        (1.5, 0.114, 0.088, 0.122, 62, 0.024),
    ]
    srings = [arc(z, a, f, b, t0, th, yc) for z, a, f, b, t0, th in shell]

    def hair_col(i, j):
        if (i * 3 + j * 5) % 7 == 0:
            return C["hair_dark"]                      # a few darker strands: messy
        if (i * 2 + j * 3) % 11 == 0:
            return C["hair_light"]
        return C["hair"]

    B.loft(srings, "hair", hair_col, cap0=C["hair"], cap1=C["hair_dark"])

    # Back: a curtain down the back to below the shoulder blades, ragged at the bottom.
    back = [  # z, half-width, depth at the centre (behind the spine), thickness
        (1.56, 0.105, 0.123, 0.024), (1.5, 0.112, 0.124, 0.026), (1.44, 0.122, 0.13, 0.026),
        (1.38, 0.13, 0.14, 0.024), (1.32, 0.134, 0.145, 0.022), (1.27, 0.136, 0.148, 0.02),
    ]
    rag = [0.0, -0.045, -0.01, -0.06, -0.015, -0.05, 0.0]
    brings = []
    for i, (z, a, d, th) in enumerate(back):
        r = arc(z, a, d, d, 0, th, slouch(z) + 0.005, lo=118, hi=242)
        if i == len(back) - 1:
            for k in range(M):
                r[k].z += rag[k]
                r[2 * M - 1 - k].z += rag[k]
        brings.append(r)
    B.loft(brings, "hair_back", hair_col, cap1=C["hair_dark"])

    # Front locks: two strands over the front of the shoulders.
    for side in (1, -1):
        path = [(0.088, -0.062, 1.64), (0.098, -0.072, 1.56), (0.108, -0.1, 1.49),
                (0.118, -0.13, 1.43), (0.122, -0.142, 1.37)]
        lrings = []
        for k, (x, y, z) in enumerate(path):
            x *= side
            y += slouch(z)
            w = (0.022, 0.026, 0.027, 0.025, 0.018)[k]
            th = 0.016
            # flat ribbon facing forward: across X, thin along the body's normal
            lrings.append([Vector((x - w, y, z)), Vector((x + w, y, z)),
                           Vector((x + w, y + th, z)), Vector((x - w, y + th, z))])
        lrings[-1][0 if side > 0 else 1].z -= 0.03       # ragged ends
        B.loft(lrings, "hair_lock", hair_col, cap1=C["hair_dark"])

    # -- arms: loose flannel sleeves and mitten hands ---------------------------------------
    for s in ("L", "R"):
        sx = 1 if s == "L" else -1
        J, E, W, Tp = L(f"upperarm_{s}"), L(f"forearm_{s}"), L(f"hand_{s}"), T(f"hand_{s}")
        du, df_ = (E - J).normalized(), (W - E).normalized()
        out = Vector((sx, 0, 0))
        stops = [  # (point, axis, radius across (front-back), radius in the arm's plane)
            (J - du * 0.035, du, 0.062, 0.046), (J + du * 0.03, du, 0.064, 0.06),
            (J + (E - J) * 0.55, du, 0.06, 0.056), (E - du * 0.03, du, 0.056, 0.052),
            (E + df_ * 0.025, df_, 0.054, 0.05), (E + (W - E) * 0.5, df_, 0.052, 0.048),
            (W - df_ * 0.025, df_, 0.058, 0.054),
        ]
        srs = []
        for p, ax, ry, rp in stops:
            # u: in the arm's plane, pointing up-out; w: front-back
            srs.append(tube_ring(p, ax, Vector((0, 0, 1)) + out * 0.0, rp, ry, 8))
        nsb = len(srs) - 1

        def sleeve_col(i, j, nsb=nsb):
            if i == nsb - 1:
                return C["red_dark"]                   # cuff
            h = i % 3 == 1
            v = j % 2 == 1
            return C["black"] if h and v else (C["red_dark"] if h or v else C["red"])

        ids = B.loft(srs, f"sleeve_{s}", sleeve_col)
        # cuff lining: an inner ring so the open cuff reads as cloth, not a hole
        cin = [W - df_ * 0.02 + (q - (W - df_ * 0.025)) * 0.62 for q in srs[-1]]
        cid = B.ring(cin, f"sleeve_{s}")
        for j in range(8):
            k = (j + 1) % 8
            B.face((ids[-1][j], ids[-1][k], cid[k], cid[j]), C["red_dark"])

        # Mitten: flat across the palm (front-back wide), thin in the arm's plane.
        dh = (Tp - W).normalized()
        hand = [(-0.02, 0.03, 0.022), (0.02, 0.042, 0.026), (0.07, 0.046, 0.024),
                (0.105, 0.04, 0.02), (0.125, 0.022, 0.012)]
        hrs = [tube_ring(W + dh * d, dh, Vector((0, 0, 1)), t, w, 6) for d, w, t in hand]
        B.loft(hrs, f"hand_{s}", lambda i, j: C["skin"], cap1=C["skin"])
        # thumb: forward (-Y), along the grip
        base = W + dh * 0.035 + Vector((0, -0.035, 0))
        tip = base + dh * 0.03 + Vector((0, -0.03, 0))
        ax = (tip - base).normalized()
        trs = [tube_ring(base, ax, dh, 0.014, 0.016, 4, math.pi / 4),
               tube_ring(tip, ax, dh, 0.011, 0.012, 4, math.pi / 4)]
        B.loft(trs, f"hand_{s}", lambda i, j: C["skin"], cap1=C["skin"])

    # -- legs: baggy jeans bunched at the hem ------------------------------------------------
    for s in ("L", "R"):
        sx = 1 if s == "L" else -1
        x0 = L(f"thigh_{s}").x
        jeans = [  # z, rx, ry
            (0.97, 0.07, 0.074), (0.88, 0.079, 0.084), (0.76, 0.077, 0.08), (0.64, 0.072, 0.075),
            (0.555, 0.066, 0.069), (0.505, 0.064, 0.067), (0.455, 0.062, 0.063), (0.33, 0.06, 0.06),
            (0.21, 0.064, 0.064), (0.155, 0.075, 0.073), (0.11, 0.07, 0.07),
        ]

        def ly(z):          # follow the knee forward a touch
            return -0.02 * max(0.0, 1 - abs(z - 0.51) / 0.4)

        lrs = [vring(z, rx, ry, ry, 8, xc=x0 - sx * 0.012 * max(0.0, min(1.0, (z - 0.76) / 0.21)), yc=ly(z))
               for z, rx, ry in jeans]

        def jeans_col(i, j, sx=sx):
            z = (jeans[i][0] + jeans[i + 1][0]) / 2
            front = j in (0, 7)
            frontish = j in (1, 6)
            if i >= 8:
                return C["jeans_seam"] if i == 9 else C["jeans"]      # bunched hem
            if 0.62 < z < 0.9 and front:
                return C["jeans_fade"]                 # faded thighs
            if 0.62 < z < 0.9 and frontish:
                return C["jeans_mid"]
            if 0.43 < z < 0.6 and front:
                return C["jeans_fade"]                 # faded knees
            if 0.43 < z < 0.6 and frontish:
                return C["jeans_mid"]
            outer = j == (2 if sx > 0 else 6)
            if outer and i in (2, 4):
                return C["jeans_mid"]                  # worn patches
            return C["jeans"]

        ids = B.loft(lrs, f"leg_{s}", jeans_col)
        hem_in = B.ring(vring(0.11, 0.056, 0.056, 0.056, 8, xc=x0, yc=0.0), f"leg_{s}")
        for j in range(8):
            k = (j + 1) % 8
            B.face((ids[-1][j], ids[-1][k], hem_in[k], hem_in[j]), C["jeans_seam"])

        # -- boot: an ankle shaft and a foot lofted heel to toe
        B.loft([vring(z, 0.054, 0.056, 0.054, 8, xc=x0, yc=0.012) for z in (0.06, 0.13, 0.19)],
               f"boot_{s}", lambda i, j: C["boot"])
        secs = [  # y, half-width, top height
            (0.075, 0.042, 0.085), (0.045, 0.047, 0.1), (0.0, 0.048, 0.108), (-0.05, 0.051, 0.088),
            (-0.105, 0.053, 0.068), (-0.15, 0.047, 0.062), (-0.182, 0.03, 0.048),
        ]
        brs = []
        for y, w, h in secs:
            brs.append([Vector(p) for p in (
                (x0 + w + 0.005, y, 0.0), (x0 + w + 0.005, y, 0.026), (x0 + w, y, 0.034),
                (x0 + w * 0.72, y, h), (x0 - w * 0.72, y, h), (x0 - w, y, 0.034),
                (x0 - w - 0.005, y, 0.026), (x0 - w - 0.005, y, 0.0))])
        # rounder heel and toe ends
        for p in brs[0]:
            p.y += 0.006 if abs(p.x - x0) < 0.04 else 0
        for p in brs[-1]:
            p.y -= 0.006 if abs(p.x - x0) < 0.025 else 0

        def boot_col(i, j):
            if j in (0, 6, 7):
                return C["sole"]
            if j in (1, 5):
                return C["welt"]
            if j == 3 and i >= 4:
                return C["scuff"]                      # scuffed toe cap
            if j in (2, 4) and i == 0:
                return C["scuff"]                      # worn heel
            return C["boot"]

        B.loft(brs, f"boot_{s}", boot_col, cap0=C["boot"], cap1=C["scuff"])

    return B


def make_body(rig, coll):
    B = build_body(rig)
    me = bpy.data.meshes.new("body")
    me.from_pydata([tuple(v) for v in B.verts], [], B.faces)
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
    return body, B.tags


# ---- skinning ------------------------------------------------------------------------------

def _seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (a + ab * t - p).length


def skin(rig, body, tags):
    """Automatic weights, then the clean-up the contract and the clothes need."""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    bones = rig.data.bones
    deform = [b.name for b in bones if b.use_deform and b.name != "root"
              and not b.name.startswith("socket_")]
    vg = {g.name: g for g in body.vertex_groups}
    for name in deform:
        if name not in vg:
            vg[name] = body.vertex_groups.new(name=name)
    idx = {g.index: g.name for g in body.vertex_groups}

    def weights(v):
        return {idx[g.group]: g.weight for g in v.groups if g.weight > 1e-4 and idx[g.group] in deform}

    def nearest(p, allowed):
        best = sorted(allowed, key=lambda n: _seg_dist(p, bones[n].head_local, bones[n].tail_local))
        return best[0]

    def lerp_w(z, z0, z1, a, b):
        t = max(0.0, min(1.0, (z - z0) / (z1 - z0)))
        out = {}
        for n, w in a.items():
            out[n] = out.get(n, 0) + w * (1 - t)
        for n, w in b.items():
            out[n] = out.get(n, 0) + w * t
        return out

    side_of = lambda p: "L" if p.x >= 0 else "R"   # noqa: E731
    new = {}
    for v in body.data.vertices:
        p, tag = v.co, tags[v.index]
        w = weights(v)
        s = side_of(p)
        if tag in ("hair", "head"):
            # Hair moves with the head; the lowest band leans on the neck.
            w = {"head": 1.0} if p.z > 1.56 else lerp_w(p.z, 1.5, 1.56, {"head": 0.7, "neck": 0.3},
                                                         {"head": 1.0})
        elif tag in ("hair_back", "hair_lock"):
            # Long hair: head at the top, resting on the neck and shoulders (chest) lower down.
            if p.z > 1.52:
                w = lerp_w(p.z, 1.52, 1.6, {"head": 0.75, "neck": 0.25}, {"head": 1.0})
            elif p.z > 1.42:
                w = lerp_w(p.z, 1.42, 1.52, {"head": 0.35, "neck": 0.35, "chest": 0.3},
                           {"head": 0.75, "neck": 0.25})
            else:
                w = lerp_w(p.z, 1.3, 1.42, {"head": 0.15, "neck": 0.25, "chest": 0.6},
                           {"head": 0.35, "neck": 0.35, "chest": 0.3})
        elif tag == "collar":
            w = {"neck": 0.4, "chest": 0.6}
        elif tag == "neck":
            w = lerp_w(p.z, 1.45, 1.58, {"chest": 0.6, "neck": 0.4}, {"neck": 0.6, "head": 0.4})
        elif tag == "torso":
            ang = math.degrees(math.atan2(p.x, -p.y))
            front = abs(ang) < 70
            if p.z < 0.95:
                # Shirt tails: on the hips, pulled a little by the thighs so legs don't poke through.
                thigh = 0.0 if abs(p.x) < 0.04 else min(0.35, 0.35 * (0.95 - p.z) / 0.17)
                w = {"hips": 1 - thigh}
                if thigh:
                    w[f"thigh_{s}"] = thigh
            elif front or p.z < 1.38:
                # Open fronts and the trunk: spine and chest, never the arms.
                w = {k: x for k, x in w.items() if k in ("hips", "spine", "chest", "neck")}
                if not w:
                    w = {nearest(p, ["hips", "spine", "chest"]): 1.0}
            else:
                # Top of the shoulders: chest and the shoulder bone only.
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
                w = {nearest(p, sorted(ok)): 1.0}
        elif tag.startswith("leg_"):
            s = tag[-1]
            ok = {"hips", f"thigh_{s}", f"shin_{s}", f"foot_{s}"}
            w = {k: x for k, x in w.items() if k in ok}
            if p.z > 0.9:
                w = lerp_w(p.z, 0.88, 0.97, {f"thigh_{s}": 0.8, "hips": 0.2}, {f"thigh_{s}": 0.5, "hips": 0.5})
            if not w:
                w = {nearest(p, sorted(ok)): 1.0}
        elif tag.startswith("boot_"):
            s = tag[-1]
            if p.z > 0.12 and p.y > -0.06:
                w = lerp_w(p.z, 0.1, 0.19, {f"foot_{s}": 0.7, f"shin_{s}": 0.3}, {f"shin_{s}": 0.6, f"foot_{s}": 0.4})
            elif p.y < bones[f"toe_{s}"].head_local.y + 0.02:
                w = lerp_w(p.y, bones[f"toe_{s}"].head_local.y - 0.03, bones[f"toe_{s}"].head_local.y + 0.02,
                           {f"toe_{s}": 1.0}, {f"toe_{s}": 0.5, f"foot_{s}": 0.5})
            else:
                w = {f"foot_{s}": 1.0}
        # keep the 4 strongest, normalise
        w = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
        tot = sum(w.values())
        new[v.index] = {k: x / tot for k, x in w.items()}

    # rewrite every group from scratch
    for g in list(body.vertex_groups):
        body.vertex_groups.remove(g)
    groups = {n: body.vertex_groups.new(name=n) for n in deform}
    for vi, w in new.items():
        for n, x in w.items():
            groups[n].add([vi], x, "REPLACE")
    for n in deform:                    # drop empty groups (sockets never had one)
        g = body.vertex_groups[n]
        if not any(g.index == e.group for v in body.data.vertices for e in v.groups):
            body.vertex_groups.remove(g)


# ---- entry points --------------------------------------------------------------------------

def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("investigator", name="investigator", height=HEIGHT)
    coll = rig.users_collection[0]
    body, tags = make_body(rig, coll)
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print(f"BODY {len(body.data.vertices)} verts, {len(body.data.polygons)} faces, {tris} triangles")
    if tris > TRI_LIMIT:
        raise SystemExit(f"over budget: {tris} > {TRI_LIMIT}")
    skin(rig, body, tags)
    make_test_anims.animate(rig)
    rig.data.pose_position = "POSE"
    # The Collection Exporter stores a path relative to the .blend, so it works on any machine.
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="figure")
    bpy.context.scene.frame_set(1)
    return rig, body


def export(rig, glb=GLB):
    coll = rig.users_collection[0]
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in coll.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_figure(os.path.abspath(glb))
    print(f"EXPORTED {os.path.abspath(glb)} ({os.path.getsize(glb)} bytes)")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_grunge.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    ap.add_argument("--no-export", action="store_true")
    a = ap.parse_args(argv)
    rig, body = build(a.blend, a.glb)
    os.makedirs(os.path.dirname(os.path.abspath(a.blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend), compress=True)
    print(f"SAVED {os.path.abspath(a.blend)} ({os.path.getsize(a.blend)} bytes)")
    if not a.no_export:
        export(rig, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
