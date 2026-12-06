"""Midnight Shift: the Strigoi's coffin (Blender 5.3), a static prop (docs/ASSET_BUDGET.md).

An old, crumbling, six-sided pine coffin with the lid gone: rotting, splintered planks held by rusted iron
nails, dirt and cobwebs outside, tattered moth-eaten dark-crimson satin lining inside. 2.1 m long, facing
+X (the head end), origin at the base centre, one mesh and one material (a small colour texture painted in
code, texture_kit.py), plus a `shadow` box. The Strigoi's own model (make_monsters.py) has `Coffin_Rest` /
`Coffin_Rise` clips to lie in it and climb out.

  blender --background --factory-startup --python make_coffin.py -- [--blend ...] [--glb ...]
"""

import argparse
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import texture_kit as TK  # noqa: E402

BLEND = os.path.join(HERE, "models", "coffin.blend")
GLB = os.path.join(K.REPO, "public", "models", "props", "coffin.glb")
C = K.palette(wood="#6b5238", wood2="#4a3826", rot="#2e2418", nail="#6a3a20", dirt="#4a3c2c", web="#d8d4cc",
              satin="#5a0c14", satin2="#3a060c", satin3="#8a1a24", bottom="#2a2018")
LAYOUT = {"all": (0, 0, 512, 496)}             # one strip: outside, rim, inside (split below)
# The six-sided outline (x along the coffin, y across), head end at +X.
OUTLINE = [(1.05, 0.21), (0.55, 0.35), (-1.05, 0.19), (-1.05, -0.19), (0.55, -0.35), (1.05, -0.21)]
H, WALL, FLOOR = 0.46, 0.035, 0.05


def ring(z, inset=0.0):
    pts = []
    for x, y in OUTLINE:
        f = 1 - inset / max(abs(y), 0.01)
        pts.append(Vector((x - (inset if x > 0 else -inset), y * f, z)))
    pts = pts + [pts[0]]                     # repeat the first: a seam column for the texture
    return pts


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("coffin")
    scene.collection.children.link(coll)
    B, cv = TK.TexBuilder(), TK.Canvas()
    n = len(OUTLINE) + 1
    perim = [0.0]
    for a, b in zip(ring(0)[:-1], ring(0)[1:]):
        perim.append(perim[-1] + (b - a).length)
    us = [p / perim[-1] for p in perim]

    # One closed shell: down the outside, over the rim, down the inside to the floor (so the lining faces
    # into the coffin), the floor and the bottom closing it.
    rng0 = np.random.default_rng(7)

    def warped(z, inset=0.0):
        """A plank course: each one a little proud or sunk, as old warped boards are."""
        r = ring(z, inset)
        out = []
        for k, p in enumerate(r):
            d = Vector((p.x, p.y, 0)).normalized() * float(rng0.uniform(-0.008, 0.008)) if 0 < z < H else Vector()
            out.append(p + d)
        out[-1] = out[0]
        return out

    rings = [ring(0.0)] + [warped(z) for z in (0.09, 0.18, 0.27, 0.36)] + [ring(H), ring(H, WALL)] + \
        [warped(z, WALL) for z in (0.36, 0.26, 0.16)] + [ring(FLOOR, WALL)]
    surf = TK.Surface(LAYOUT["all"], us, TK.ring_vs(rings, True))
    B.loft_tex(rings, "coffin", surf, closed=False)
    B.face(B.ring(ring(FLOOR, WALL)[:-1], "coffin"), C["satin2"])     # the floor, under the lining
    B.face(B.ring(ring(0.0)[:-1], "coffin")[::-1], C["bottom"])
    va, vb = surf.vs[5], surf.vs[6]                                    # where the rim starts and ends (v)
    for k in range(7):                                                 # splinters broken off the rim
        i = int(rng0.integers(0, len(OUTLINE)))
        a_, b_ = ring(H)[i], ring(H)[i + 1]
        p = a_ + (b_ - a_) * float(rng0.uniform(0.1, 0.9)) - Vector((0, 0, 0.005))
        d = Vector((float(rng0.uniform(-0.3, 0.3)), float(rng0.uniform(-0.3, 0.3)), 1)).normalized()
        tip = p + d * float(rng0.uniform(0.05, 0.11))
        ids = B.ring([p + Vector((0.012, 0, 0)), p + Vector((-0.012, 0.006, 0)), p + Vector((0, -0.01, 0))], "coffin")
        t = B.ring([tip], "coffin")[0]
        for j in range(3):
            B.face((ids[j], ids[(j + 1) % 3], t), C["wood2"])
    X0, Y0, X1, Y1 = LAYOUT["all"]
    LAYOUT["out"] = (X0, Y0, X1, Y0 + (Y1 - Y0) * va)
    LAYOUT["rim"] = (X0, Y0 + (Y1 - Y0) * va, X1, Y0 + (Y1 - Y0) * vb)
    LAYOUT["in"] = (X0, Y0 + (Y1 - Y0) * vb, X1, Y1)

    # outside: weathered planks, rot, rusted nails, dirt at the foot, cobwebs in the corners
    r = LAYOUT["out"]
    cv.rect(r, C["wood"])
    x0, y0, x1, y1 = r
    for k in range(5):
        y = y0 + (y1 - y0) * (0.2 * k)
        cv.line(x0, y, x1, y, 2.0, C["rot"], 0.8)
    cv.strokes(r, 900, 18, 1.0, (C["wood2"],), angle=0, jitter=4, alpha=0.6, seed=1)
    rng = np.random.default_rng(2)
    for _ in range(14):
        cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(8, 24), rng.uniform(5, 14), C["rot"], 0.6, soft=1,
                   within=r)
    for u in us:
        for v in (0.1, 0.3, 0.5, 0.7, 0.9):
            cv.ellipse(x0 + (x1 - x0) * u + 4, y0 + (y1 - y0) * v, 2.2, 2.2, C["nail"], 0.95, within=r)
    cv.rect((x0, y0, x1, y0 + (y1 - y0) * 0.2), C["dirt"], 0.6)        # dirt at the bottom (v = 0)
    for u in us[:-1]:
        cv.strokes((x0 + (x1 - x0) * u - 14, y1 - 40, x0 + (x1 - x0) * u + 14, y1), 30, 14, 0.8, (C["web"],), jitter=90,
                   alpha=0.5, seed=int(u * 100))
    # inside: dark crimson satin, torn and moth-eaten, the wood showing through
    r = LAYOUT["in"]
    cv.rect(r, C["satin"])
    x0, y0, x1, y1 = r
    cv.strokes(r, 400, 30, 2.0, (C["satin2"], C["satin3"]), angle=90, jitter=6, alpha=0.5, seed=3)
    for _ in range(26):
        cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(3, 12), rng.uniform(3, 8), C["wood2"], 0.95,
                   within=r)
    cv.rect(LAYOUT["rim"], C["wood2"])
    cv.noise(LAYOUT["rim"], 0.2, cell=3, seed=4)

    body = TK.make_textured_mesh(B, coll, 1.0, "coffin_colour", cv, name="coffin")
    # the shadow-casting part: a plain box round it
    me = bpy.data.meshes.new("shadow")
    me.from_pydata([(x, y, z) for z in (0.0, H) for x, y in ((-1.05, -0.33), (1.05, -0.33), (1.05, 0.33), (-1.05, 0.33))], [],
                   [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    shadow = bpy.data.objects.new("shadow", me)
    coll.objects.link(shadow)
    shadow.display_type = "WIRE"
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print(f"BODY coffin: {tris} triangles; shadow 12")
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="prop")
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o.name in ("coffin", "shadow"))
    bpy.context.view_layer.objects.active = body
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED coffin: {os.path.getsize(glb) / 1024:.0f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_coffin.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
