"""Midnight Shift: colour textures for figures, painted in code (Blender 5.3, numpy only).

docs/CHARACTER_RIGS.md allows a figure one colour texture of at most 512 × 512 on its one material, with
one UV map; vertex colours, if present, multiply it. This module gives the lofted figures of
investigator_kit.py / make_werewolf.py / make_barghest.py that texture:

  - TexBuilder: a Builder whose lofts can be *textured*: each lofted part unwraps into a rectangle of the
    atlas (rings down, columns across; the seam where the column angle is 180°, at the back), and its faces
    get vertex colour white so the texture shows as painted. Untextured faces (caps, claws, accessories) map
    to a white patch and keep their colour in the vertex colours.
  - Surface: where a lofted part lives in the atlas, with helpers to paint in its own terms: a cell (ring
    band × column), an angle round the part and a height (heads: paint a face at θ = ±22°, z = 1.67 m).
  - Canvas: a small numpy painter (rects, soft ellipses, thick lines, noise, strokes), and painters for
    cloth and fur: plaid, denim, knit, quilting, hair strands, curls, fur.
  - to_image(): the packed Blender image (sRGB), exported by gltf_settings.py as WebP.

Everything is deterministic (fixed seeds), so a rebuild paints the same texture.
"""

import math

import bpy
import numpy as np
from mathutils import Vector

from make_grunge import Builder

SIZE = 512
MARGIN = 1.5                            # px kept clear round each part's rectangle
WHITE_PATCH = (504, 504, 512, 512)      # px, x0 y0 x1 y1: untextured faces sample this (pure white)


# ---- the canvas -----------------------------------------------------------------------------------

class Canvas:
    """RGB floats in sRGB, row 0 at the top (as an image editor shows it)."""

    def __init__(self, size=SIZE, fill=(0.5, 0.5, 0.5)):
        self.n = size
        self.px = np.empty((size, size, 3), np.float32)
        self.px[:] = fill
        x0, y0, x1, y1 = WHITE_PATCH
        self.px[y0:y1, x0:x1] = 1.0
        yy, xx = np.mgrid[0:size, 0:size]
        self.xx, self.yy = xx.astype(np.float32) + 0.5, yy.astype(np.float32) + 0.5

    def _clip(self, r):
        x0, y0, x1, y1 = r
        return (max(0, int(round(x0))), max(0, int(round(y0))), min(self.n, int(round(x1))),
                min(self.n, int(round(y1))))

    def rect(self, r, col, alpha=1.0):
        x0, y0, x1, y1 = self._clip(r)
        if x1 > x0 and y1 > y0:
            self.px[y0:y1, x0:x1] = self.px[y0:y1, x0:x1] * (1 - alpha) + np.asarray(col) * alpha

    def _win(self, bx0, by0, bx1, by1, within=None):
        """The pixel window (slices) of a bounding box, clipped to the canvas and to `within`."""
        if within is not None:
            wx0, wy0, wx1, wy1 = within
            bx0, by0, bx1, by1 = max(bx0, wx0), max(by0, wy0), min(bx1, wx1), min(by1, wy1)
        x0, y0, x1, y1 = self._clip((math.floor(bx0), math.floor(by0), math.ceil(bx1), math.ceil(by1)))
        if x1 <= x0 or y1 <= y0:
            return None
        return slice(y0, y1), slice(x0, x1)

    def _blend(self, win, m, col, alpha):
        a = np.clip(m, 0, 1) * alpha
        sub = self.px[win]
        sub[:] = sub * (1 - a[..., None]) + np.asarray(col, np.float32) * a[..., None]

    def ellipse(self, cx, cy, rx, ry, col, alpha=1.0, soft=0.0, within=None):
        rx, ry = max(rx, 1e-3), max(ry, 1e-3)
        win = self._win(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, within)
        if win is None:
            return
        d = ((self.xx[win] - cx) / rx) ** 2 + ((self.yy[win] - cy) / ry) ** 2
        m = np.clip((1 - d) / soft, 0, 1) if soft > 0 else (d <= 1).astype(np.float32)
        self._blend(win, m, col, alpha)

    def line(self, x0, y0, x1, y1, width, col, alpha=1.0, soft=0.6, within=None):
        pad = width / 2 + soft + 1
        win = self._win(min(x0, x1) - pad, min(y0, y1) - pad, max(x0, x1) + pad, max(y0, y1) + pad, within)
        if win is None:
            return
        px, py = self.xx[win] - x0, self.yy[win] - y0
        dx, dy = x1 - x0, y1 - y0
        L2 = max(dx * dx + dy * dy, 1e-6)
        t = np.clip((px * dx + py * dy) / L2, 0, 1)
        d = np.hypot(px - t * dx, py - t * dy)
        m = np.clip((width / 2 + soft - d) / max(soft, 1e-3), 0, 1)
        self._blend(win, m, col, alpha)

    def polyline(self, pts, width, col, alpha=1.0, within=None):
        for a, b in zip(pts, pts[1:]):
            self.line(a[0], a[1], b[0], b[1], width, col, alpha, within=within)

    def noise(self, r, amount, cell=4, seed=0, mono=True):
        """Multiply the area by 1 ± amount of blocky value noise (cell px): weave, grain, skin."""
        x0, y0, x1, y1 = self._clip(r)
        if x1 <= x0 or y1 <= y0:
            return
        rng = np.random.default_rng(seed)
        h, w = y1 - y0, x1 - x0
        gh, gw = h // cell + 2, w // cell + 2
        g = rng.random((gh, gw, 1 if mono else 3)).astype(np.float32) * 2 - 1
        up = np.repeat(np.repeat(g, cell, 0), cell, 1)[:h, :w]
        self.px[y0:y1, x0:x1] *= (1 + amount * up)

    def strokes(self, r, count, length, width, cols, angle=90, jitter=25, alpha=0.8, seed=0, curl=0.0):
        """Short strokes (fur, hair): `angle` in degrees, 90 = straight down the image."""
        rng = np.random.default_rng(seed)
        x0, y0, x1, y1 = r
        for _ in range(count):
            cx, cy = rng.uniform(x0, x1), rng.uniform(y0, y1)
            a = math.radians(angle + rng.uniform(-jitter, jitter))
            L = length * rng.uniform(0.6, 1.2)
            col = cols[rng.integers(len(cols))]
            if curl:
                pts = []
                for k in range(5):
                    s = k / 4 * L
                    aa = a + curl * math.sin(k * 1.3)
                    pts.append((cx + math.cos(aa) * s, cy + math.sin(aa) * s))
                self.polyline(pts, width, col, alpha, within=r)
            else:
                self.line(cx, cy, cx + math.cos(a) * L, cy + math.sin(a) * L, width, col, alpha, within=r)

    def clamp(self):
        np.clip(self.px, 0, 1, out=self.px)

    def to_image(self, name):
        self.clamp()
        img = bpy.data.images.get(name)
        if img is None:
            img = bpy.data.images.new(name, self.n, self.n, alpha=False)
        rgba = np.ones((self.n, self.n, 4), np.float32)
        rgba[..., :3] = self.px[::-1]                   # Blender stores the bottom row first
        img.pixels.foreach_set(rgba.ravel())
        img.update()
        img.pack()
        return img


# ---- surfaces: where a lofted part sits in the atlas ---------------------------------------------

def seam_u(angles):
    """u for each column from its angle (degrees from the front, round towards +X), with the seam at
    180° (the back): the front is u = 0.5."""
    return [((a + 180.0) % 360.0) / 360.0 for a in angles]


def face_u(angles, front=0.66):
    """Like seam_u, but the front half (±90°) takes `front` of the width: more pixels for a face."""
    out = []
    for a in angles:
        a = ((a + 180.0) % 360.0) - 180.0          # -180..180, 0 = front
        if abs(a) <= 90:
            u = 0.5 + a / 90.0 * front / 2
        else:
            side = 1 if a > 0 else -1
            u = 0.5 + side * (front / 2 + (abs(a) - 90) / 90.0 * (1 - front) / 2)
        out.append(u % 1.0)
    return out


class Surface:
    """A lofted part in the atlas: rect (px), u for each column, v for each ring (0 top .. 1 bottom of
    the rect). angles / zs (optional) let painters address it by angle and height."""

    def __init__(self, rect, us, vs, angles=None, zs=None, umap=None):
        self.rect, self.us, self.vs = rect, us, vs
        self.angles, self.zs = angles, zs
        self.umap = umap or seam_u

    def px(self, u, v):
        """Pixel for (u, v), inset by MARGIN so linear filtering never samples the next part."""
        x0, y0, x1, y1 = self.rect
        return x0 + MARGIN + u * (x1 - x0 - 2 * MARGIN), y0 + MARGIN + v * (y1 - y0 - 2 * MARGIN)

    @property
    def w(self):
        return self.rect[2] - self.rect[0]

    @property
    def h(self):
        return self.rect[3] - self.rect[1]

    def v_of_z(self, z):
        zs, vs = self.zs, self.vs
        if zs[0] > zs[-1]:
            zs, vs = zs[::-1], vs[::-1]
        return float(np.interp(z, zs, vs))

    def at(self, theta, z):
        """Pixel at an angle (degrees from the front, + towards the figure's left) and a height."""
        u = self.umap([theta])[0]
        return self.px(u, self.v_of_z(z))

    def px_per_deg(self):
        a = self.at(-5, self.zs[len(self.zs) // 2])[0]
        b = self.at(5, self.zs[len(self.zs) // 2])[0]
        return abs(b - a) / 10.0

    def px_per_m(self):
        return abs(self.at(0, self.zs[0])[1] - self.at(0, self.zs[-1])[1]) / max(abs(self.zs[-1] - self.zs[0]), 1e-6)

    def cell(self, i, j):
        """Pixel rect of band i (between rings i and i+1), column j."""
        u0 = self.us[j]
        u1 = self.us[(j + 1) % len(self.us)]
        if u1 < u0 - 0.5:
            u1 += 1.0                                   # the column across the seam (a zero-width one stays zero)
        x0, y0 = self.px(u0, self.vs[i])
        x1, y1 = self.px(u1, self.vs[i + 1])
        return (min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))

    def paint_cells(self, cv, colour, bands, cols, bleed=1.0):
        for i in range(bands):
            for j in range(cols):
                c = colour(i, j)
                if c is not None:
                    x0, y0, x1, y1 = self.cell(i, j)
                    cv.rect((x0 - bleed, y0 - bleed, x1 + bleed, y1 + bleed), c)


def ring_vs(rings, top_first=True):
    """v for each ring by distance along the part (so the texture isn't stretched)."""
    cs = [sum((Vector(p) for p in r), Vector()) / len(r) for r in rings]
    d = [0.0]
    for a, b in zip(cs, cs[1:]):
        d.append(d[-1] + (b - a).length)
    tot = d[-1] or 1.0
    vs = [x / tot for x in d]
    return vs if top_first else [1 - x for x in vs]


# ---- the builder ------------------------------------------------------------------------------------

class TexBuilder(Builder):
    """A Builder whose faces may carry UVs. face(..., uv=[(u, v) per corner]) for textured faces;
    without uv, the face samples the white patch and its colour stays in the vertex colours."""

    def __init__(self):
        super().__init__()
        self.uvs = []
        self.glow = set()
        x0, y0, x1, y1 = WHITE_PATCH
        self.white_uv = ((x0 + x1) / 2 / SIZE, 1 - (y0 + y1) / 2 / SIZE)

    def face(self, idx, col, uv=None):
        super().face(idx, col)
        self.uvs.append(uv)

    def loft_tex(self, rings, tag, surface, colour=None, closed=True, cap0=None, cap1=None):
        """A textured loft: faces get UVs in `surface`, vertex colour white; colour(i, j), if given, is
        also painted into the texture's cells later (see paint_cells)."""
        ids = [self.ring(r, tag(i) if callable(tag) else tag) for i, r in enumerate(rings)]
        n = len(rings[0])
        us, vs = surface.us, surface.vs
        white = (1.0, 1.0, 1.0)

        def uv(u, v):
            x, y = surface.px(u, v)
            return (x / SIZE, 1 - y / SIZE)

        for i in range(len(ids) - 1):
            a, b = ids[i], ids[i + 1]
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                uj, uk = us[j], us[k]
                if abs(uk - uj) > 0.5:                  # crossing the seam (either way round)
                    if uj < uk:
                        uj += 1.0
                    else:
                        uk += 1.0
                self.face((a[j], a[k], b[k], b[j]), white,
                          uv=[uv(uj, vs[i]), uv(uk, vs[i]), uv(uk, vs[i + 1]), uv(uj, vs[i + 1])])
        if cap0:
            self.face(list(reversed(ids[0])), cap0)
        if cap1:
            self.face(ids[-1], cap1)
        surface.bands, surface.cols = len(ids) - 1, (n if closed else n - 1)
        surface.colour = colour
        return ids


def make_textured_mesh(B, coll, k, image_name, canvas, name="body", smooth=False, crease=62):
    """The mesh `body` from a TexBuilder: one material, image texture × vertex colours (as the game
    draws it), one UV map, the `Col` attribute (white on textured faces). smooth: soft shading, with edges
    sharper than `crease` degrees kept hard (investigators); otherwise flat (monsters)."""
    import bmesh
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v * k) for v in B.verts], [], B.faces)
    me.validate(verbose=len(me.polygons) != len(B.faces))
    assert len(me.polygons) == len(B.faces), "a face was dropped as degenerate"
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    if smooth:
        me.set_sharp_from_angle(angle=math.radians(crease))
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    uvl = me.uv_layers.new(name="UVMap")
    for poly, c, face, uv in zip(me.polygons, B.cols, B.faces, B.uvs):
        corner = {vi: (uv[n] if uv else B.white_uv) for n, vi in enumerate(face)}
        for li in poly.loop_indices:
            col.data[li].color_srgb = (*c, 1.0)
            uvl.data[li].uv = corner[me.loops[li].vertex_index]
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.active_color_index

    img = canvas.to_image(image_name)
    mat = bpy.data.materials.get("figure") or bpy.data.materials.new("figure")
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Linear"
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    nt.links.new(tex.outputs["Color"], mix.inputs[6])
    nt.links.new(vc.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 1.0
    me.materials.append(mat)
    body = bpy.data.objects.new(name, me)
    coll.objects.link(body)
    return body


# ---- cloth, hair and fur painters -------------------------------------------------------------------

def mix(a, b, t):
    return tuple(x * (1 - t) + y * t for x, y in zip(a, b))


def plaid(cv, r, base, bands, period, offset=(0, 0)):
    """A woven plaid over rect r: bands = [(start px, width px, colour, alpha)] repeating every `period`
    px both ways; where a horizontal and a vertical band cross, both darken (as a real check does)."""
    x0, y0, x1, y1 = cv._clip(r)
    cv.rect(r, base)
    xx = cv.xx[y0:y1, x0:x1] - x0 + offset[0]
    yy = cv.yy[y0:y1, x0:x1] - y0 + offset[1]
    for start, width, col, alpha in bands:
        for coord in (xx, yy):
            m = (((coord - start) % period) < width).astype(np.float32) * alpha
            sub = cv.px[y0:y1, x0:x1]
            sub[:] = sub * (1 - m[..., None]) + np.asarray(col, np.float32) * m[..., None]
    # the twill: a faint diagonal weave
    m = (((xx + yy) % 4) < 1).astype(np.float32) * 0.08
    sub = cv.px[y0:y1, x0:x1]
    sub *= (1 - m[..., None])


def denim(cv, r, base, light, seed=0):
    cv.rect(r, base)
    x0, y0, x1, y1 = cv._clip(r)
    xx = cv.xx[y0:y1, x0:x1]
    yy = cv.yy[y0:y1, x0:x1]
    m = (((xx - yy) % 3) < 1).astype(np.float32) * 0.18                 # twill lines
    sub = cv.px[y0:y1, x0:x1]
    sub[:] = sub * (1 - m[..., None]) + np.asarray(light, np.float32) * m[..., None]
    cv.noise(r, 0.06, cell=2, seed=seed)
    cv.noise(r, 0.05, cell=9, seed=seed + 1)


def knit(cv, r, base, cable, rib=None, cable_every=24, seed=0):
    cv.rect(r, base)
    x0, y0, x1, y1 = r
    x = x0 + cable_every / 2
    while x < x1:
        cv.rect((x - 4, y0, x + 4, y1), cable, 0.9)
        y = y0
        while y < y1:                                  # the twist of the cable
            cv.line(x - 4, y, x + 4, y + 5, 1.4, mix(cable, (0, 0, 0), 0.35), 0.8, within=r)
            y += 7
        x += cable_every
    cv.noise(r, 0.07, cell=2, seed=seed)


def quilted(cv, r, base, seam, every=18, horizontal=True):
    """Puffer quilting: each panel lighter in the middle, a dark seam between."""
    cv.rect(r, base)
    x0, y0, x1, y1 = r
    span = (y1 - y0) if horizontal else (x1 - x0)
    k = 0
    while k * every < span:
        a = (y0 if horizontal else x0) + k * every
        for s in range(every):
            t = abs(s - every / 2) / (every / 2)            # 0 in the middle, 1 at the seams
            shade = mix((1.12, 1.12, 1.12), (0.78, 0.78, 0.78), t * t)
            band = (x0, a + s, x1, a + s + 1) if horizontal else (a + s, y0, a + s + 1, y1)
            c = tuple(min(1, b * sh) for b, sh in zip(base, shade))
            cv.rect(band, c)
        line = (x0, a - 0.6, x1, a + 0.6) if horizontal else (a - 0.6, y0, a + 0.6, y1)
        cv.rect(line, seam)
        k += 1


def hair_strands(cv, r, base, dark, light, seed=0, count=None, length=None, angle=90, curl=0.0, width=1.4):
    cv.rect(r, base)
    x0, y0, x1, y1 = r
    area = (x1 - x0) * (y1 - y0)
    count = count or int(area / 22)
    length = length or (y1 - y0) * 0.35
    cv.strokes(r, count, length, width, [dark, light, dark], angle=angle, jitter=8 if not curl else 40,
               alpha=0.55, seed=seed, curl=curl)


def fur(cv, r, base, dark, light, seed=0, density=1.0, length=9, angle=90):
    cv.rect(r, base)
    x0, y0, x1, y1 = r
    n = int((x1 - x0) * (y1 - y0) / 14 * density)
    cv.strokes(r, n, length, 1.3, [dark, dark, light], angle=angle, jitter=18, alpha=0.6, seed=seed)
    cv.noise(r, 0.08, cell=5, seed=seed + 3)


# ---- a face ---------------------------------------------------------------------------------------

def paint_face(cv, s, f):
    """Paint a face on a head Surface (s.at(theta, z) addresses it). f: a dict of colours and
    positions (reference-frame metres): eye_z, eye_deg, mouth_z, nose_z, brow_z, and the colours skin,
    shade, sclera, iris, lash, brow, lip; optional blush, stubble (colour), freckles (colour)."""
    ppd, ppm = s.px_per_deg(), s.px_per_m()
    R = s.rect
    sk, shade = f["skin"], f["shade"]
    # soft modelling: brow shadow, nose sides, under the nose and the lower lip, cheek and jaw shading
    for side in (1, -1):
        x, y = s.at(side * f["eye_deg"], f["eye_z"] + 0.006)
        cv.ellipse(x, y, 13 * ppd, 0.014 * ppm, shade, 0.35, soft=1.0, within=R)       # eye socket
        x, y = s.at(side * 7, f["nose_z"] + 0.02)
        cv.ellipse(x, y, 3 * ppd, 0.022 * ppm, shade, 0.3, soft=1.0, within=R)        # nose side
        x, y = s.at(side * 58, (f["mouth_z"] + f["eye_z"]) / 2)
        cv.ellipse(x, y, 18 * ppd, 0.05 * ppm, shade, 0.25, soft=1.0, within=R)       # under the cheekbone
        if f.get("blush"):
            x, y = s.at(side * 34, f["nose_z"] + 0.006)
            cv.ellipse(x, y, 10 * ppd, 0.012 * ppm, f["blush"], 0.45, soft=1.0, within=R)
    x, y = s.at(0, f["nose_z"] - 0.004)
    cv.ellipse(x, y, 9 * ppd, 0.005 * ppm, shade, 0.45, soft=1.0, within=R)           # under the nose
    x, y = s.at(0, f["mouth_z"] - 0.013)
    cv.ellipse(x, y, 10 * ppd, 0.006 * ppm, shade, 0.4, soft=1.0, within=R)           # under the lower lip
    if f.get("stubble"):
        rng = np.random.default_rng(7)
        st = f["stubble"]
        for z0, z1, a in ((f["mouth_z"] - 0.06, f["mouth_z"] + 0.004, 75), (f["mouth_z"] + 0.004,
                                                                              f["nose_z"] - 0.002, 26)):
            x0, y0 = s.at(-a, z1)
            x1, y1 = s.at(a, z0)
            cv.ellipse((x0 + x1) / 2, (y0 + y1) / 2, abs(x1 - x0) / 2, abs(y1 - y0) / 2 + 1, st, 0.55,
                       soft=0.5, within=R)
            for _ in range(int(abs(x1 - x0) * abs(y1 - y0) / 3)):
                px_, py_ = rng.uniform(x0, x1), rng.uniform(min(y0, y1), max(y0, y1))
                cv.rect((px_, py_, px_ + 1, py_ + 1), mix(st, (0, 0, 0), 0.35), 0.5)
        for side in (1, -1):                                  # sideburns into the jaw
            x, y = s.at(side * 80, f["mouth_z"] + 0.01)
            cv.ellipse(x, y, 10 * ppd, 0.035 * ppm, st, 0.5, soft=0.8, within=R)
    if f.get("freckles"):
        rng = np.random.default_rng(11)
        for _ in range(26):
            side = rng.choice((-1, 1))
            x, y = s.at(side * rng.uniform(8, 42), f["nose_z"] + rng.uniform(-0.004, 0.016))
            cv.ellipse(x, y, 0.8, 0.8, f["freckles"], 0.7, within=R)
    # eyes: white, iris, pupil, a catchlight; the upper lid line and a crease
    ew, eh = f.get("eye_w", 9.5) * ppd, f.get("eye_h", 0.0058) * ppm
    for side in (1, -1):
        x, y = s.at(side * f["eye_deg"], f["eye_z"])
        cv.ellipse(x, y, ew, eh, f["sclera"], 1.0, within=R)
        cv.ellipse(x - side * 0.3, y + 0.3, eh * 1.05, eh * 1.05, f["iris"], 1.0, within=R)
        cv.ellipse(x - side * 0.3, y + 0.3, eh * 0.5, eh * 0.5, (0.04, 0.03, 0.03), 1.0, within=R)
        cv.ellipse(x - side * 0.3 + 1.0, y - eh * 0.45, 0.9, 0.9, (1, 1, 1), 0.9, within=R)
        cv.line(x - ew * 1.05, y + eh * 0.2, x - ew * 0.3, y - eh * 1.05, 2.0, f["lash"], 0.95, within=R)
        cv.line(x - ew * 0.3, y - eh * 1.05, x + ew * 0.6, y - eh * 0.9, 2.0, f["lash"], 0.95, within=R)
        cv.line(x + ew * 0.6, y - eh * 0.9, x + ew * 1.05, y + eh * 0.1, 1.6, f["lash"], 0.95, within=R)
        if f.get("lashes"):                                 # a flick at the outer corner
            xo = x + side * ew * 1.0
            cv.line(xo, y - eh * 0.4, xo + side * ew * 0.35, y - eh * 1.2, 1.4, f["lash"], 0.9, within=R)
        cv.line(x - ew * 0.8, y - eh * 1.9, x + ew * 0.8, y - eh * 1.9, 1.0, shade, 0.5, within=R)
        # brow: thicker towards the nose, arching up and out
        bz = f["brow_z"]
        pts = [s.at(side * a, bz + dz) for a, dz in ((8, -0.002), (17, 0.002), (27, 0.0035), (35, 0.001))]
        widths = f.get("brow_w", (3.2, 2.8, 2.2, 1.5))
        for (a0, b0), (a1, b1), wd in zip(pts, pts[1:], widths):
            cv.line(a0, b0, a1, b1, wd, f["brow"], 0.95, within=R)
    # nose tip highlight and nostrils
    x, y = s.at(0, f["nose_z"] + 0.012)
    cv.ellipse(x, y, 2.5 * ppd, 0.01 * ppm, mix(sk, (1, 1, 1), 0.25), 0.5, soft=1.0, within=R)
    for side in (1, -1):
        x, y = s.at(side * 6, f["nose_z"] + 0.002)
        cv.ellipse(x, y, 2.4 * ppd, 0.0028 * ppm, mix(shade, (0, 0, 0), 0.4), 0.85, within=R)
    # mouth: upper and lower lip, the line between, the corners
    mw = f.get("mouth_deg", 15)
    x, y = s.at(0, f["mouth_z"])
    cv.ellipse(x, y - 0.0035 * ppm, mw * ppd, 0.0036 * ppm, mix(f["lip"], shade, 0.25), 1.0, within=R)
    cv.ellipse(x, y + 0.0045 * ppm, mw * 0.85 * ppd, 0.0048 * ppm, f["lip"], 1.0, within=R)
    cv.ellipse(x, y + 0.0032 * ppm, mw * 0.4 * ppd, 0.0016 * ppm, mix(f["lip"], (1, 1, 1), 0.3), 0.6,
               within=R)
    cv.line(x - mw * ppd, y, x + mw * ppd, y, 1.3, mix(f["lip"], (0, 0, 0), 0.6), 0.9, within=R)
    for side in (1, -1):
        cv.ellipse(x + side * mw * ppd, y, 1.2, 1.2, mix(shade, (0, 0, 0), 0.3), 0.7, within=R)
