"""Midnight Shift: the hand props, a revolver and a flashlight (Blender 5.3).

docs/BLENDER_ASSETS.md P1-D. The game parents them at an investigator's hand sockets (CHARACTER_RIGS.md,
"Attachment points"): the revolver at `socket_hand_R` while a pistol skill or the rescue's aim plays, the
flashlight at `socket_hand_L` (the beam stays code-built, from the lens).

  - Revolver (props/revolver.glb): a worn six-shot service revolver, 0.27 m from the hammer to the muzzle,
    dark blued steel, a wooden grip. <= 800 triangles.
  - Flashlight (props/flashlight.glb): a long black police flashlight, 0.30 m, a ribbed grip, a wider head and
    the lens as its own material (`lens_glow`, emissive) at the +Z end. <= 600 triangles.

The axes (the hand-prop rule, unlike the board's props, which face +X):
  - origin where the palm closes round the grip;
  - the barrel / the beam along Blender **+Z**. glTF turns that into +Y, the socket bone's own Y (head to tail),
    which is what the hold clips aim (make_test_anims.py: "f" poses keep the socket exact);
  - the revolver's top (sights, hammer) toward the back of the hand. In a socket's frame the back of the hand is
    always (-0.707, 0, 0.707) for the right hand (bone X and Z; glTF X and Z), i.e. Blender (-0.707, -0.707, 0):
    the gun is modelled top-up along +X and turned -135 degrees about Z to match. The flashlight is round and
    doesn't care.
Each is one mesh, colours in the `Col` attribute, one material (+ the lens's glow). No `shadow` mesh: small held
things don't cast (docs/ASSET_BUDGET.md rule 6).

  blender --background --factory-startup --python make_hand_props.py -- [--only revolver|flashlight]
          [--blend-dir ...] [--glb-dir ...]
"""

import argparse
import math
import os
import sys

import bpy
import bmesh  # noqa: I001  (after bpy: the pip `bpy` module provides it)
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402

BLEND_DIR = os.path.join(HERE, "models")
GLB_DIR = os.path.join(K.REPO, "public", "models", "props")
C = K.palette(steel="#23262c", steel2="#30343b", steel_hi="#4a4f58", bore="#08090a", wood="#5a3820",
              wood2="#704828", wood_dk="#3a2414", black="#17181a", rib="#26272a", bezel="#3c3e42", tail="#202124")
LENS = (1.0, 0.95, 0.8)
LIMITS = {"revolver": 800, "flashlight": 600}


class PropMesh:
    """Faces with a colour each (and a glow flag), turned into one Blender mesh."""

    def __init__(self):
        self.verts, self.faces, self.cols, self.glow = [], [], [], []

    def v(self, p):
        self.verts.append(Vector(p))
        return len(self.verts) - 1

    def face(self, pts, col, glow=False):
        ids = [self.v(p) for p in pts]
        self.faces.append(ids)
        self.cols.append(col)
        if glow:
            self.glow.append(len(self.faces) - 1)

    def hexa(self, p, col, skip=()):
        """Eight corners: p[0:4] one end (counter-clockwise seen from outside), p[4:8] the other, matched."""
        a, b = p[:4], p[4:]
        sides = {"a": a[::-1], "b": b}
        for k in range(4):
            sides[f"s{k}"] = [a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]]
        for name, q in sides.items():
            if name not in skip:
                self.face(q, col)

    def box(self, lo, hi, col, skip=()):
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        self.hexa([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
                   (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], col, skip)

    def tube(self, rings, sides, col_fn, axis_xy=(0.0, 0.0), cap0=None, cap1=None, phase=0.0):
        """A surface of revolution about a Z-parallel axis: rings = [(z, r), ...]; caps given as colours."""
        cx, cy = axis_xy
        pts = [[(cx + r * math.cos(phase + 2 * math.pi * i / sides), cy + r * math.sin(phase + 2 * math.pi * i / sides), z)
                for i in range(sides)] for z, r in rings]
        for k in range(len(rings) - 1):
            for i in range(sides):
                j = (i + 1) % sides
                self.face([pts[k][i], pts[k][j], pts[k + 1][j], pts[k + 1][i]], col_fn(k))
        if cap0 is not None:
            self.face(pts[0][::-1], cap0)
        if cap1 is not None:
            col, glow = cap1 if isinstance(cap1, tuple) and len(cap1) == 2 else (cap1, False)
            self.face(pts[-1], col, glow)


def to_object(M, name, coll, glow_rgb=None, xform=None):
    me = bpy.data.meshes.new(name)
    verts = [tuple(xform @ v) if xform else tuple(v) for v in M.verts]
    me.from_pydata(verts, [], M.faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.validate()
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly in me.polygons:
        c = M.cols[poly.index]
        poly.use_smooth = False
        for li in poly.loop_indices:
            col.data[li].color_srgb = (*c, 1.0)
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    mat = bpy.data.materials.get("prop") or bpy.data.materials.new("prop")
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    if not any(n.type == "VERTEX_COLOR" for n in nt.nodes):
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.8
    me.materials.append(mat)
    if M.glow:
        g = bpy.data.materials.new("lens_glow")
        gb = next(n for n in g.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        gb.inputs["Base Color"].default_value = (*glow_rgb, 1)
        gb.inputs["Emission Color"].default_value = (*glow_rgb, 1)
        gb.inputs["Emission Strength"].default_value = 3.0
        me.materials.append(g)
        # remove_doubles keeps face order, so the glow indices still hold.
        for i in M.glow:
            me.polygons[i].material_index = 1
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


# ---- the revolver (modelled top-up along +X, barrel +Z, then turned) ------------------------------

def revolver():
    M = PropMesh()
    W = 0.016                               # half the frame's thickness (y)
    bx = 0.075                              # the bore's height above the palm (x)
    # Barrel: an octagon from the cylinder's face to the muzzle (z 0.04 .. 0.205), a darker bore at the end.
    M.tube([(0.038, 0.0105), (0.205, 0.0105)], 8, lambda k: C["steel"], axis_xy=(bx, 0), phase=math.pi / 8,
           cap1=C["bore"])
    # The ejector-rod shroud under the barrel, and the front sight on top.
    M.box((bx - 0.022, -0.006, 0.038), (bx - 0.009, 0.006, 0.17), C["steel2"], skip=("a",))
    M.box((bx + 0.009, -0.0025, 0.188), (bx + 0.021, 0.0025, 0.203), C["steel_hi"], skip=("a",))
    # The cylinder: twelve-sided, six flutes suggested by alternating shades, between the frame's windows.
    cyl_x = bx - 0.004
    M.tube([(-0.004, 0.0185), (0.036, 0.0185)], 12, lambda k: C["steel2"], axis_xy=(cyl_x, 0),
           cap0=C["steel"], cap1=C["steel"])
    for i in range(6):                     # the chambers' rims on the cylinder's face (little dark squares)
        a = 2 * math.pi * i / 6
        cx, cy = cyl_x + 0.0115 * math.cos(a), 0.0115 * math.sin(a)
        M.face([(cx - 0.003, cy - 0.003, 0.0365), (cx + 0.003, cy - 0.003, 0.0365),
                (cx + 0.003, cy + 0.003, 0.0365), (cx - 0.003, cy + 0.003, 0.0365)], C["bore"])
    # The frame: the top strap over the cylinder, the recoil shield behind it, the bottom strap under it.
    M.box((bx + 0.011, -0.007, -0.006), (bx + 0.021, 0.007, 0.04), C["steel"])
    M.box((bx - 0.024, -W, -0.032), (bx + 0.021, W, -0.004), C["steel"])
    M.box((bx - 0.03, -0.007, -0.006), (bx - 0.02, 0.007, 0.04), C["steel"])
    # The rear sight notch: two little posts on the strap's back.
    for y in (-0.005, 0.003):
        M.box((bx + 0.021, y, -0.03), (bx + 0.026, y + 0.002, -0.02), C["steel_hi"], skip=("a",))
    # The hammer: a block behind the frame and a spur curling back.
    M.box((bx + 0.002, -0.005, -0.046), (bx + 0.024, 0.005, -0.032), C["steel2"])
    M.box((bx + 0.016, -0.006, -0.058), (bx + 0.03, 0.006, -0.046), C["steel_hi"])
    # The grip frame and the wooden stocks, slanting down and back from the frame (to -x, -z).
    top_f, top_b = bx - 0.024, bx - 0.024        # where the grip meets the frame (x)
    heel = -0.058                                 # the grip's butt (x): a hand's width below the frame
    M.hexa([(top_f, -0.013, 0.004), (top_f, 0.013, 0.004), (top_b, 0.013, -0.032), (top_b, -0.013, -0.032),
            (heel, -0.015, -0.04), (heel, 0.015, -0.04), (heel + 0.004, 0.015, -0.084),
            (heel + 0.004, -0.015, -0.084)], C["wood"])
    # Darker checkering panels on the stocks' sides (1.5 mm proud).
    for s in (-1, 1):
        y = s * 0.0165
        q = [(top_f - 0.016, y, -0.004), (top_f - 0.016, y, -0.03), (heel + 0.014, y, -0.074), (heel + 0.014, y, -0.046)]
        M.face(q if s > 0 else q[::-1], C["wood_dk"])
    # The butt cap in steel.
    M.hexa([(heel, -0.0155, -0.038), (heel, 0.0155, -0.038), (heel + 0.004, 0.0155, -0.086),
            (heel + 0.004, -0.0155, -0.086), (heel - 0.006, -0.0155, -0.038), (heel - 0.006, 0.0155, -0.038),
            (heel - 0.002, 0.0155, -0.086), (heel - 0.002, -0.0155, -0.086)], C["steel"])
    # The trigger guard: a flat loop under the frame (front, bottom, back), and the trigger inside it.
    gx0 = bx - 0.03                               # the frame's underside
    M.box((gx0 - 0.03, -0.0035, 0.008), (gx0, 0.0035, 0.014), C["steel"])          # front post
    M.box((gx0 - 0.036, -0.0035, -0.022), (gx0 - 0.03, 0.0035, 0.014), C["steel"])  # bottom bar
    M.box((gx0 - 0.03, -0.0035, -0.026), (gx0 - 0.012, 0.0035, -0.02), C["steel"])  # back, into the grip
    M.box((gx0 - 0.022, -0.003, -0.008), (gx0, 0.003, -0.002), C["steel_hi"])      # the trigger
    # Turn it so the top (+X) faces the back of the right hand: Blender (-0.707, -0.707, 0).
    return M, Matrix.Rotation(math.radians(-135), 4, "Z")


# ---- the flashlight (round: lens +Z) ---------------------------------------------------------------

def flashlight():
    M = PropMesh()
    S = 10
    rings = [(-0.17, 0.0165), (-0.163, 0.0175)]
    # The ribbed grip: seven ridges from z -0.14 to 0.03 (a flat-topped ridge, then a groove).
    z = -0.14
    rings.append((z, 0.0175))
    while z < 0.025:
        rings += [(z + 0.004, 0.0187), (z + 0.016, 0.0187), (z + 0.02, 0.0172)]
        z += 0.024
    rings += [(0.06, 0.0172), (0.09, 0.025), (0.13, 0.026)]
    n = len(rings)

    def col(k):
        z0, r0 = rings[k]
        z1, r1 = rings[k + 1]
        if k >= n - 2:
            return C["bezel"]
        if k < 2:
            return C["tail"]
        return C["rib"] if max(r0, r1) > 0.018 and -0.14 <= z0 < 0.03 else C["black"]

    M.tube(rings, S, col, cap0=C["tail"])
    # The bezel's lip and the lens set 4 mm back inside it (the lens its own glowing material).
    lens_r = 0.0215
    M.tube([(0.13, 0.026), (0.13, lens_r), (0.126, lens_r)], S, lambda k: C["bezel"], cap1=(C["black"], True))
    # A switch boot on the side, near the head.
    M.box((0.016, -0.005, 0.035), (0.0215, 0.005, 0.05), C["rib"], skip=("a",))
    return M, None


BUILD = {"revolver": (revolver, None), "flashlight": (flashlight, LENS)}


def build_one(name, blend_dir=BLEND_DIR, glb_dir=GLB_DIR):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
    coll = bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    fn, glow = BUILD[name]
    M, xform = fn()
    ob = to_object(M, name, coll, glow_rgb=glow, xform=xform)
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    dims = ob.dimensions
    print(f"BODY {name}: {len(ob.data.vertices)} verts, {tris} triangles, {dims.x:.3f} x {dims.y:.3f} x "
          f"{dims.z:.3f} m")
    if tris > LIMITS[name]:
        raise SystemExit(f"{name} over budget")
    blend = os.path.join(blend_dir, f"{name}.blend")
    glb = os.path.join(glb_dir, f"{name}.glb")
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="prop")
    os.makedirs(blend_dir, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o is ob)
    bpy.context.view_layer.objects.active = ob
    os.makedirs(glb_dir, exist_ok=True)
    gltf_settings.export_prop(os.path.abspath(glb))
    print(f"EXPORTED {name}: {os.path.getsize(glb) / 1024:.1f} KB")


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_hand_props.py")
    ap.add_argument("--only", choices=sorted(BUILD))
    ap.add_argument("--blend-dir", default=BLEND_DIR)
    ap.add_argument("--glb-dir", default=GLB_DIR)
    a = ap.parse_args(argv)
    for name in ([a.only] if a.only else sorted(BUILD)):
        build_one(name, a.blend_dir, a.glb_dir)


if __name__ == "__main__" and bpy.app.background:
    _cli()
