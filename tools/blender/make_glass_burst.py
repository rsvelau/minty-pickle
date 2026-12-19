"""Midnight Shift: a window pane bursting outward (Blender 5.3), a cutscene prop.

docs/BLENDER_ASSETS.md P1-E. The ambush: the second wolf comes out through the Bar's window (the Glass Broken
Outward clue). The pane is broken round an impact point a little off centre: radial cracks and three rings of
them give 30 shards (flat triangles and slivers, 9-30 cm), each its own object, `shard_01` .. `shard_30`, with its
origin at its own centre so the game can throw and spin it along the wolf's leap. What stays in the frame is one
more object, `remnant`: the glass teeth round the edge, a jagged hole in the middle.

The pane is 1.2 m wide (Y) x 1.5 m tall (Z), 6 mm thick, facing +X, origin at its centre (the objects' own
origins are offsets from it; the scene is otherwise at rest). Glass is a dark solid colour (docs/ASSET_BUDGET.md
rule 3: no transparency); the cut edges are a pale blue-green, the faint tint of window glass seen edge on, and
each shard's faces a little lighter or darker so they glint as they turn. One material, colours in `Col`. No
`shadow`: glass doesn't cast. <= 1,500 triangles.

  blender --background --factory-startup --python make_glass_burst.py -- [--blend ...] [--glb ...]
"""

import argparse
import math
import os
import sys

import bpy
import bmesh  # noqa: I001  (after bpy: the pip `bpy` module provides it)
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
from make_hand_props import PropMesh, to_object  # noqa: E402

BLEND = os.path.join(HERE, "models", "glass-burst.blend")
GLB = os.path.join(K.REPO, "public", "models", "props", "glass-burst.glb")
TRI_LIMIT = 1500
W, H, T = 1.2, 1.5, 0.006               # the pane: width (y), height (z), thickness (x)
C = K.palette(glass="#1c252c", edge="#8fb8c0")
IMPACT = (0.06, 0.1)                    # (y, z): where the wolf hit, a little right of centre and up
RAYS = 10
RINGS = (0.1, 0.23, 0.38)              # crack rings' radii round the impact


def _ring_point(rng, a, r, jit):
    rr = r * (1 + rng.uniform(-jit, jit))
    return (IMPACT[0] + rr * math.cos(a), IMPACT[1] + rr * math.sin(a))


def crack_plan(seed=7):
    """2D (y, z) polygons: the 30 shards (inner triangles, two rings of quads) and the jagged edge of the hole."""
    rng = np.random.default_rng(seed)
    base = np.sort((np.arange(RAYS) + rng.uniform(-0.3, 0.3, RAYS)) * 2 * math.pi / RAYS)
    # Each ray bends a little as it runs out: its own angle per ring.
    ang = [[a + rng.uniform(-0.08, 0.08) for a in base] for _ in RINGS]
    pts = [[_ring_point(rng, ang[k][i], RINGS[k], 0.2) for i in range(RAYS)] for k in range(len(RINGS))]
    # The outer ring's edge between rays is toothed: two jagged points in each gap (shared with the remnant).
    teeth = []
    for i in range(RAYS):
        a0, a1 = ang[-1][i], ang[-1][(i + 1) % RAYS] + (2 * math.pi if i == RAYS - 1 else 0)
        teeth.append([_ring_point(rng, a0 + (a1 - a0) * f, RINGS[-1] * (1 + d), 0.04)
                      for f, d in ((rng.uniform(0.2, 0.45), rng.uniform(-0.05, 0.3)),
                                   (rng.uniform(0.55, 0.85), rng.uniform(-0.15, 0.12)))])
    shards = []
    for i in range(RAYS):
        j = (i + 1) % RAYS
        shards.append([IMPACT, pts[0][i], pts[0][j]])
        shards.append([pts[0][i], pts[1][i], pts[1][j], pts[0][j]])
        shards.append([pts[1][i], pts[2][i], *teeth[i], pts[2][j], pts[1][j]])
    hole = []
    for i in range(RAYS):
        hole += [pts[2][i], *teeth[i]]
    return shards, hole


def _rect_hit(p):
    """Where the ray from the impact through p meets the pane's edge."""
    d = Vector((p[0] - IMPACT[0], p[1] - IMPACT[1]))
    ts = []
    for lim, comp, o in ((W / 2, 0, IMPACT[0]), (-W / 2, 0, IMPACT[0]), (H / 2, 1, IMPACT[1]), (-H / 2, 1, IMPACT[1])):
        if abs(d[comp]) > 1e-9:
            t = (lim - o) / d[comp]
            if t > 0:
                ts.append(t)
    t = min(ts)
    return (IMPACT[0] + d.x * t, IMPACT[1] + d.y * t)


def _angle(p):
    return math.atan2(p[1] - IMPACT[1], p[0] - IMPACT[0])


def slab(M, poly, col, edge_col, edge_ok=lambda i: True):
    """A flat polygon (y, z) as a 6 mm plate: front (+X) and back faces, and side faces on the edges asked for.
    (Winding doesn't matter: the mesh's normals are recalculated outward.)"""
    M.face([(T / 2, y, z) for y, z in poly], col)
    M.face([(-T / 2, y, z) for y, z in poly][::-1], col)
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        if edge_ok(i):
            M.face([(T / 2, *a), (T / 2, *b), (-T / 2, *b), (-T / 2, *a)], edge_col)


def _shade(k):
    return tuple(min(1.0, c * k) for c in C["glass"])


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new("glass-burst")
    scene.collection.children.link(coll)
    shards, hole = crack_plan()
    rng = np.random.default_rng(3)
    objs, tris = [], 0
    for k, poly in enumerate(shards):
        M = PropMesh()
        slab(M, poly, _shade(rng.uniform(0.75, 1.5)), C["edge"])
        cy = sum(p[0] for p in poly) / len(poly)
        cz = sum(p[1] for p in poly) / len(poly)
        ob = to_object(M, f"shard_{k + 1:02d}", coll, xform=Matrix.Translation((0, -cy, -cz)))
        ob.location = (0, cy, cz)
        objs.append(ob)
    # The remnant: from each point of the hole's jagged edge out to the frame, the frame's corners where they fall.
    corners = [(W / 2, H / 2), (-W / 2, H / 2), (-W / 2, -H / 2), (W / 2, -H / 2)]
    M = PropMesh()
    n = len(hole)
    for i in range(n):
        a, b = hole[i], hole[(i + 1) % n]
        oa, ob_ = _rect_hit(a), _rect_hit(b)
        a0, a1 = _angle(a), _angle(b)
        if a1 < a0:
            a1 += 2 * math.pi
        mid = []
        for c in corners:
            ac = _angle(c)
            while ac < a0:
                ac += 2 * math.pi
            if ac < a1:
                mid.append((ac, c))
        poly = [a, oa, *[c for _, c in sorted(mid)], ob_, b]
        slab(M, poly, C["glass"], C["edge"], edge_ok=lambda e, m=len(poly): e == m - 1)   # only the broken edge
    objs.append(to_object(M, "remnant", coll))
    for ob in objs:
        tris += sum(len(p.vertices) - 2 for p in ob.data.polygons)
    sizes = [max(ob.dimensions.y, ob.dimensions.z) for ob in objs[:-1]]
    print(f"BODY glass-burst: {len(objs) - 1} shards ({min(sizes) * 100:.0f}-{max(sizes) * 100:.0f} cm) + remnant, "
          f"{tris} triangles")
    if tris > TRI_LIMIT:
        raise SystemExit("over budget")
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="prop")
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[-1]
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED glass-burst: {os.path.getsize(glb) / 1024:.1f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_glass_burst.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
