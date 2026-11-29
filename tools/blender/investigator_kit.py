"""Midnight Shift: shared parts and pipeline for investigator models (Blender 5.3).

What make_grunge.py proved, made reusable for the other investigators (make_investigators.py):
  - every figure is modelled in the *reference frame*: the investigator rig at 1.78 m, the same numbers
    make_grunge.py uses (hips ~0.97 m, chin ~1.55 m, crown ~1.78 m). The finished mesh is scaled to the
    figure's own height, on a rig built at that height, so the skeleton, the clips and the weight rules
    are shared and only the size differs;
  - parts: open or closed torsos, a head with a nose, hair shells (solid, open at the face), sleeves,
    mitten hands, trouser legs, boots and sneakers, ring accessories (hoops, chains);
  - colours are face colours in the `Col` Color Attribute (sRGB values, as a designer picks them);
  - skinning: automatic weights, then cleaned by part (hair on head/neck/chest, open fronts on
    chest/spine, no `root`, no sockets, ≤ 4 influences, normalised);
  - the pipeline: rig (make_rig.py) → body → skin → test clips (make_test_anims.py) → Collection Exporter
    → .blend + .glb.

Inside Blender, see make_investigators.py for how a figure is put together.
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
from make_grunge import Builder, _hex, _se, tube_ring, vring  # noqa: E402,F401

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
REF_HEIGHT = 1.78
TRI_LIMIT = 2500


def palette(**hexes):
    return {k: _hex(v) for k, v in hexes.items()}


class Fig:
    """A figure under construction: the Builder plus the rig's joints in the reference frame."""

    def __init__(self, rig, height):
        self.B = Builder()
        self.rig = rig
        self.k = height / REF_HEIGHT
        self.slouch_amount = 0.0

    def head_of(self, bone):
        return self.rig.data.bones[bone].head_local / self.k

    def tail_of(self, bone):
        return self.rig.data.bones[bone].tail_local / self.k

    def slouch(self, z):
        return -self.slouch_amount * max(0.0, min(1.0, (z - 1.2) / 0.3))


# ---- torso ----------------------------------------------------------------------------------

# An open garment: (angle from the front in degrees, inset). Inset points sit `inset` metres behind the
# garment's fronts: what's worn underneath. Columns: 0 under | 1 front edge | 2..11 garment | 12 edge | 13 under
OPEN_ANGLES = [(0, True), (22, True), (22, False), (55, False), (90, False), (125, False),
               (155, False), (180, False), (205, False), (235, False), (270, False), (305, False),
               (338, False), (338, True)]
# A closed garment: 12 columns, 0/11 either side of the centre front, 5/6 either side of the back.
CLOSED_ANGLES = [(a, False) for a in (0, 25, 55, 90, 125, 155, 180, 205, 235, 270, 305, 335)]


def torso_ring(z, w, df, db, yc, angles, inset=0.016, p=2.6):
    pts = []
    for deg, ins in angles:
        s, c = _se(math.radians(deg), p)
        d = df if c > 0 else db
        x, y = w * s, yc - d * c
        if ins:
            y += inset
            x *= 0.97
        pts.append(Vector((x, y, z)))
    return pts


def torso(f, rows, colour, angles=CLOSED_ANGLES, inset=0.016, tag="torso", cap0=None, cap1=None):
    """rows: (z, half-width, front depth, back depth). colour(band, column) -> rgb."""
    rings = [torso_ring(z, w, df, db, f.slouch(z), angles, inset) for z, w, df, db in rows]
    return f.B.loft(rings, tag, colour, cap0=cap0, cap1=cap1)


def collar(f, rows, colour, lo=60, hi=300, step=40, th=0.012, tag="collar", top=None):
    """A band round the back of the neck, open at the front: rows of (z, half-width, depth)."""
    rings = []
    for z, w, d in rows:
        outer, inner = [], []
        for deg in range(lo, hi + 1, step):
            t = math.radians(deg)
            outer.append(Vector((w * math.sin(t), f.slouch(z) - d * math.cos(t), z)))
            inner.append(Vector(((w - th) * math.sin(t), f.slouch(z) - (d - th) * math.cos(t), z)))
        rings.append(outer + inner[::-1])
    f.B.loft(rings, tag, colour, cap0=colour(0, 0), cap1=top or colour(0, 0))


def neck(f, colour, r=0.052, zs=(1.44, 1.51, 1.585)):
    f.B.loft([vring(z, r, r + 0.002, r - 0.002, 8, yc=f.slouch(z) + 0.01) for z in zs], "neck",
             lambda i, j: colour)


# ---- head -----------------------------------------------------------------------------------

HEAD_ANGLES = [0, 15, 36, 62, 95, 135, 180, 225, 265, 298, 324, 345]
# Columns: 0/11 centre (nose, lips, chin) | 1/10 eyes | 2/9 cheeks | 3/8 jaw corner | 4/7 ears | 5/6 back
# Bands: 0 under the jaw | 1 chin and mouth | 2 upper lip | 3 nose | 4 eyes | 5 brow | 6 forehead | 7 crown
HEAD_ROWS = [  # z, rx, front, back, nose push
    (1.545, 0.048, 0.055, 0.035, 0), (1.565, 0.068, 0.088, 0.055, 0.004),
    (1.6, 0.076, 0.098, 0.08, 0.004), (1.632, 0.079, 0.103, 0.092, 0.03),
    (1.667, 0.08, 0.1, 0.098, 0.012), (1.691, 0.081, 0.097, 0.1, 0.004),
    (1.735, 0.077, 0.088, 0.097, 0), (1.77, 0.058, 0.065, 0.078, 0),
]


def head(f, colour, rows=HEAD_ROWS, width=1.0, nose=1.0, fwd=-0.004, top=None, bottom=None):
    """colour(band, column). Returns the head's y centre (for hair)."""
    yc = f.slouch(1.7) + fwd
    rings = [vring(z, rx * width, fr, b, 12, yc=yc, push={0: p * nose}, angles=HEAD_ANGLES)
             for z, rx, fr, b, p in rows]
    f.B.loft(rings, "head", colour, cap0=bottom or colour(0, 0), cap1=top or colour(len(rows) - 2, 6))
    return yc


def face_colours(C, skin="skin", eyes="eyes", lips=None, brows=None, cheeks=None, extra=None):
    """A head colour function: eyes on 1/10 in the eye band, optional lips, brows, cheek colour.
    extra(band, column) may return a colour to override (stubble, freckles)."""
    def col(i, j):
        if extra:
            c = extra(i, j)
            if c:
                return c
        if i == 4 and j in (1, 10):
            return C[eyes]
        if brows and i == 5 and j in (1, 10):
            return C[brows]
        if lips and i == 1 and j in (0, 11):
            return C[lips]
        if cheeks and i in (2, 3) and j in (2, 9):
            return C[cheeks]
        return C[skin]
    return col


# ---- hair -----------------------------------------------------------------------------------

def hair_arc(z, a, bf, bb, t0, th, yc, M=7, lo=None, hi=None, bump=0.0, phase=0):
    """One ring of a solid hair shell: an outer arc from lo to hi degrees (default: open at the face by
    t0 either side of the front) and the inner arc back, `th` inside it. `bump` pushes every other
    outer point out (curls)."""
    lo = t0 if lo is None else lo
    hi = 360 - t0 if hi is None else hi
    outer, inner = [], []
    for k in range(M):
        t = math.radians(lo + (hi - lo) * k / (M - 1))
        s, c = math.sin(t), math.cos(t)
        b = bf if c > 0 else bb
        e = bump if (k + phase) % 2 else 0.0
        outer.append(Vector(((a + e) * s, yc - (b + e) * c, z)))
        inner.append(Vector(((a - th) * s, yc - (b - th) * c, z)))
    return outer + inner[::-1]


def hair_shell(f, rows, yc, colour, M=7, tag="hair", rag=None, bumps=None, cap1=None):
    """rows: (z, a, front, back, opening, thickness). The first row should be tiny (it closes the
    crown). rag: per-outer-point z offsets for the last row (an uneven ends). bumps(i) -> bump size."""
    rings = []
    for i, (z, a, fr, b, t0, th) in enumerate(rows):
        r = hair_arc(z, a, fr, b, t0, th, yc, M, bump=bumps(i) if bumps else 0.0, phase=i)
        if rag and i == len(rows) - 1:
            for k in range(M):
                r[k].z += rag[k % len(rag)]
                r[2 * M - 1 - k].z += rag[k % len(rag)]
        rings.append(r)
    f.B.loft(rings, tag, colour, cap0=colour(0, 0), cap1=cap1 or colour(len(rows) - 2, 1))


def strand_colours(C, base="hair", dark="hair_dark", light="hair_light"):
    def col(i, j):
        if (i * 3 + j * 5) % 7 == 0:
            return C[dark]
        if light and (i * 2 + j * 3) % 11 == 0:
            return C[light]
        return C[base]
    return col


def tube(f, path, tag, colour, n=6, ref=(1, 0, 0), cap0=None, cap1=None, phase=0.0):
    """A tube along path [(point, ru, rw)], rings perpendicular to the path."""
    rings = []
    for i, (p, ru, rw) in enumerate(path):
        p = Vector(p)
        a = Vector(path[min(i + 1, len(path) - 1)][0]) - Vector(path[max(i - 1, 0)][0])
        rings.append(tube_ring(p, a, Vector(ref), ru, rw, n, phase))
    return f.B.loft(rings, tag, colour, cap0=cap0, cap1=cap1)


def torus(f, centre, axis, ref, radius, r_tube, colour, tag, segs=10, sides=3, squash=1.0):
    """A ring (hoop earring, chain): `segs` cross-sections round `axis`, each a `sides`-gon."""
    u, w = _frame_v(axis, ref)
    axis = Vector(axis).normalized()
    rings = []
    for i in range(segs + 1):
        a = 2 * math.pi * (i % segs) / segs
        radial = u * math.cos(a) + w * math.sin(a)
        c = Vector(centre) + radial * radius
        pts = []
        for j in range(sides):
            b = 2 * math.pi * j / sides
            pts.append(c + radial * (r_tube * math.cos(b)) + axis * (r_tube * squash * math.sin(b)))
        rings.append(pts)
    f.B.loft(rings, tag, lambda i, j: colour)


def _frame_v(axis, ref):
    axis = Vector(axis).normalized()
    ref = Vector(ref)
    u = (ref - ref.dot(axis) * axis).normalized()
    return u, axis.cross(u)


# ---- arms -----------------------------------------------------------------------------------

def sleeve(f, s, stops, colour, n=8, cuff_colour=None, lining=0.62):
    """stops: (segment 'u' upper arm / 'f' forearm, fraction along it (may be < 0 or > 1),
    radius front-back, radius in the arm's plane). An open cuff gets a lining ring."""
    J, E, W = f.head_of(f"upperarm_{s}"), f.head_of(f"forearm_{s}"), f.head_of(f"hand_{s}")
    rings, last = [], None
    for seg, t, ry, rp in stops:
        a, b = (J, E) if seg == "u" else (E, W)
        p = a + (b - a) * t
        rings.append(tube_ring(p, (b - a).normalized(), Vector((0, 0, 1)), rp, ry, n))
        last = (p, (b - a).normalized())
    ids = f.B.loft(rings, f"sleeve_{s}", colour)
    if cuff_colour:
        p, d = last
        cin = [p + d * 0.005 + (q - p) * lining for q in rings[-1]]
        cid = f.B.ring(cin, f"sleeve_{s}")
        for j in range(n):
            k = (j + 1) % n
            f.B.face((ids[-1][j], ids[-1][k], cid[k], cid[j]), cuff_colour)


def mitten(f, s, colour, size=1.0):
    W, Tp = f.head_of(f"hand_{s}"), f.tail_of(f"hand_{s}")
    dh = (Tp - W).normalized()
    rows = [(-0.02, 0.03, 0.022), (0.02, 0.042, 0.026), (0.07, 0.046, 0.024),
            (0.105, 0.04, 0.02), (0.125, 0.022, 0.012)]
    rings = [tube_ring(W + dh * d * size, dh, Vector((0, 0, 1)), t * size, w * size, 6) for d, w, t in rows]
    f.B.loft(rings, f"hand_{s}", lambda i, j: colour, cap1=colour)
    base = W + dh * 0.035 * size + Vector((0, -0.035 * size, 0))
    tip = base + (dh * 0.03 + Vector((0, -0.03, 0))) * size
    ax = (tip - base).normalized()
    f.B.loft([tube_ring(base, ax, dh, 0.014 * size, 0.016 * size, 4, math.pi / 4),
              tube_ring(tip, ax, dh, 0.011 * size, 0.012 * size, 4, math.pi / 4)],
             f"hand_{s}", lambda i, j: colour, cap1=colour)


# ---- legs and feet --------------------------------------------------------------------------

def knee_fwd(z):
    return -0.02 * max(0.0, 1 - abs(z - 0.51) / 0.4)


def leg(f, s, rows, colour, hem_inner=None, hem_colour=None, inward=0.012):
    """rows: (z, rx, ry) from the top (inside the torso) down. 8 columns, 0/7 at the front.
    hem_inner: radius of a ring that closes the hem onto the shoe (None: open)."""
    sx = 1 if s == "L" else -1
    x0 = f.head_of(f"thigh_{s}").x
    rings = [vring(z, rx, ry, ry, 8, xc=x0 - sx * inward * max(0.0, min(1.0, (z - 0.76) / 0.21)),
                   yc=knee_fwd(z)) for z, rx, ry in rows]
    ids = f.B.loft(rings, f"leg_{s}", colour)
    if hem_inner:
        z = rows[-1][0]
        hid = f.B.ring(vring(z, hem_inner, hem_inner, hem_inner, 8, xc=x0, yc=knee_fwd(z)), f"leg_{s}")
        for j in range(8):
            k = (j + 1) % 8
            f.B.face((ids[-1][j], ids[-1][k], hid[k], hid[j]), hem_colour)
    return x0


def shoe(f, s, colour, secs=None, shaft=None, shaft_colour=None, sole_h=0.026, welt_h=0.034):
    """A foot lofted heel to toe. secs: (y, half-width, top height). colour(band, column), columns:
    0/6/7 sole, 1/5 welt, 2/4 sides, 3 top. shaft: (z, r) rings of an ankle shaft (boots, socks).
    shaft_colour(band, column) colours it (8 columns, 0/7 at the front)."""
    x0 = f.head_of(f"thigh_{s}").x
    if shaft:
        f.B.loft([vring(z, r, r + 0.002, r, 8, xc=x0, yc=0.012) for z, r in shaft], f"boot_{s}",
                 shaft_colour)
    secs = secs or [(0.075, 0.042, 0.085), (0.045, 0.047, 0.1), (0.0, 0.048, 0.108),
                    (-0.05, 0.051, 0.088), (-0.105, 0.053, 0.068), (-0.15, 0.047, 0.062),
                    (-0.182, 0.03, 0.048)]
    rings = []
    for y, w, h in secs:
        rings.append([Vector(p) for p in (
            (x0 + w + 0.005, y, 0.0), (x0 + w + 0.005, y, sole_h), (x0 + w, y, welt_h),
            (x0 + w * 0.72, y, h), (x0 - w * 0.72, y, h), (x0 - w, y, welt_h),
            (x0 - w - 0.005, y, sole_h), (x0 - w - 0.005, y, 0.0))])
    for p in rings[0]:
        p.y += 0.006 if abs(p.x - x0) < 0.04 else 0
    for p in rings[-1]:
        p.y -= 0.006 if abs(p.x - x0) < 0.025 else 0
    f.B.loft(rings, f"boot_{s}", colour, cap0=colour(0, 3), cap1=colour(len(secs) - 2, 3))


# ---- mesh, skin, pipeline -------------------------------------------------------------------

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


def skin(f, body, tags):
    """Automatic weights, then cleaned by part. Tags: head, hair*, ponytail, earring, necklace, collar,
    neck, torso, sleeve_X, hand_X, leg_X, boot_X."""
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
        p = v.co / f.k                          # reference frame, for the heights below
        tag = tags[v.index]
        w = {idx[g.group]: g.weight for g in v.groups if g.weight > 1e-4 and idx[g.group] in deform}
        s = "L" if p.x >= 0 else "R"
        if tag == "head" or tag == "earring":
            w = {"head": 1.0}
        elif tag.startswith("hair"):
            w = hair_weights(p.z)
        elif tag == "ponytail":
            # Swings with the head; the tip, down at the shoulder blades, leans on the neck and chest.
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


def build(name, height, body_fn, blend, glb):
    """Rig at `height`, body from body_fn(fig) in the reference frame, skin, clips, exporter."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("investigator", name="investigator", height=height)
    rig["model"] = name                  # which investigator this is (a glTF extra; the game may ignore it)
    coll = rig.users_collection[0]
    f = Fig(rig, height)
    body_fn(f)
    body = make_mesh(f, coll)
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print(f"BODY {name}: {len(body.data.vertices)} verts, {len(body.data.polygons)} faces, {tris} triangles")
    if tris > TRI_LIMIT:
        raise SystemExit(f"{name} over budget: {tris} > {TRI_LIMIT}")
    skin(f, body, f.B.tags)
    make_test_anims.animate(rig, verbose=False)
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
    print(f"EXPORTED {os.path.abspath(glb)} ({os.path.getsize(glb)} bytes)")
    return rig, body, tris
