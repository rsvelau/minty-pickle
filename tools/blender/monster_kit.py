"""Midnight Shift: shared parts and pipeline for monster models (Blender 5.3), docs/CHARACTER_RIGS.md.

The Werewolf (make_werewolf.py) and the Barghest (make_barghest.py) were built first; this kit is what they
taught, for the rest of the roster (make_monsters.py):

  - build(): rig (make_rig.py plan) + extra bones → body (lofted, textured: texture_kit.py) → a glowing
    second material for eyes or runes → skin (automatic weights, then each part limited to the bones it
    belongs to, from a table) → a blocky shadow stand-in → clips (make_monster_anims.py) → Collection
    Exporter → .blend + .glb, checked against the budget (≤ 6,000 triangles, ≤ 600 KB, ≤ 30 bones).
  - parts, in metres at full size: a torso lofted along a spine, tubes along bone chains, a head lofted
    forward with a separate jaw, glowing eyes, ragged skirts and robes, cloth strips, spikes and tufts.

Tags name the part a vertex belongs to; the skin table maps a tag (minus an _L/_R side) to the bones it
may follow, "{s}" standing for its side.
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
import investigator_kit as K  # noqa: E402
import make_rig  # noqa: E402
import make_werewolf as WW  # noqa: E402
import texture_kit as TK  # noqa: E402
from make_grunge import tube_ring  # noqa: E402

REPO = K.REPO
TRI_LIMIT, KB_LIMIT, BONE_LIMIT = 6000, 600, 30
palette = K.palette
cone, tuft, resample, tangents, prof_ring = WW.cone, WW.tuft, WW.resample, WW.tangents, WW.prof_ring


class W(WW.Beast):
    """A monster under construction: the TexBuilder (w.B), its canvas (w.cv), bone positions (w.H, w.T),
    glow faces (w.glow) and the atlas layout (w.L: name -> px rect)."""

    def __init__(self, rig, layout):
        super().__init__(rig)
        self.cv = self.f.cv
        self.L = layout


def surf(w, rect, rings, top_first=True, seam=0.0):
    rect = w.L[rect] if isinstance(rect, str) else rect
    n = len(rings[0])
    return TK.Surface(rect, [((j / n) + seam) % 1.0 for j in range(n)], TK.ring_vs(rings, top_first))


# ---- parts ------------------------------------------------------------------------------------

def torso(w, keys, rings_n, rect, tag="torso", N=24, bump=None, p=2.4, forward=False, cap0=None, cap1=None):
    """A body lofted through centres (y, z) with (half-width, front depth, back depth), resampled to
    rings_n rings. forward=True for a horizontal body (quadruped, crab) whose axis runs nose-ward.
    Returns (Surface, rings, centres, rows)."""
    rows = resample(keys, rings_n)
    centres = [Vector((0, r[0], r[1])) for r in rows]
    axes = tangents(centres)
    if forward:
        axes = [-a for a in axes]
    rings = []
    for i, ((y, z, Wd, df, db), c, ax) in enumerate(zip(rows, centres, axes)):
        rings.append(prof_ring(c, ax, Wd, df, db, N, p=p, bump=(lambda j, i=i: bump(i, j)) if bump else None))
    s = surf(w, rect, rings)
    w.B.loft_tex(rings, tag, s, cap0=cap0, cap1=cap1)
    return s, rings, centres, rows


def tube(w, path, rect, tag, n=10, ref=(1, 0, 0), seam=0.5, bulge=None, cap0=None, cap1=None, res=None):
    """A textured tube along [(point, radius across, radius along ref)]; res resamples the path.
    bulge(i, j) -> scale for a vertex (shag, knuckles, muscle)."""
    if res:
        path = resample(path, res)
    pts = [p for p, *_ in path]
    rings = []
    for i, ((p, ru, rw), t) in enumerate(zip(path, tangents(pts))):
        r = tube_ring(p, t, Vector(ref), ru, rw, n)
        if bulge:
            r = [p + (q - p) * bulge(i, j) for j, q in enumerate(r)]
        rings.append(r)
    s = surf(w, rect, rings, seam=seam)
    w.B.loft_tex(rings, tag, s, cap0=cap0, cap1=cap1)
    return s


def chain(w, bones, radii, rect, tag, n=10, ref=(1, 0, 0), res=None, start=0.0, end=1.0, **kw):
    """A tube down a chain of bones (head of the first to the tail of the last), radii per joint."""
    pts = [w.H(bones[0])] + [w.T(b) for b in bones]
    a, b = pts[0], pts[-1]
    pts[0] = pts[0] + (pts[1] - pts[0]) * start
    pts[-1] = pts[-2] + (pts[-1] - pts[-2]) * end
    path = [(p, r[0], r[1]) for p, r in zip(pts, radii)]
    return tube(w, path, rect, tag, n=n, ref=ref, res=res or len(path) * 2, **kw)


PROF_ROUND = [(0, 1), (0.3, 0.985), (0.58, 0.9), (0.8, 0.74), (0.95, 0.5), (1, 0.2), (0.98, -0.1), (0.9, -0.42),
              (0.72, -0.78), (0, -1.0), (-0.72, -0.78), (-0.9, -0.42), (-0.98, -0.1), (-1, 0.2), (-0.95, 0.5),
              (-0.8, 0.74), (-0.58, 0.9), (-0.3, 0.985)]


class Head:
    """A head lofted forward from O along fwd: sections (d, half-width, top, bottom). hp(d, x, z) is a
    point in its frame (x across, z up)."""

    def __init__(self, w, O, fwd, sections, rect, tag="head", prof=PROF_ROUND, res=None, cap0=None, cap1=None):
        self.O, self.fwd = Vector(O), Vector(fwd).normalized()
        up = Vector((0, 0, 1))
        self.up = (up - up.dot(self.fwd) * self.fwd).normalized()
        self.side = Vector((1, 0, 0))
        if res:
            sections = resample(sections, res)
        self.sections = sections
        rings = [[self.hp(d, hw * px, (top if pz > 0 else -bot) * pz) for px, pz in prof]
                 for d, hw, top, bot in sections]
        self.s = surf(w, rect, rings, seam=0.5)
        w.B.loft_tex(rings, tag, self.s, cap0=cap0, cap1=cap1)

    def hp(self, d, x, z):
        return self.O + self.fwd * d + self.side * x + self.up * z


def jaw(w, h, sections, rect, tag="jaw", res=None, cap0=None, cap1=None):
    """A lower jaw under a Head: sections (d, half-width, top, bottom) in the head's frame."""
    if res:
        sections = resample(sections, res)
    prof = [(-1, 1), (-0.5, 1.05), (0.5, 1.05), (1, 1), (0.92, 0.3), (0.6, -0.4), (0, -0.6), (-0.6, -0.4),
            (-0.92, 0.3)]
    rings = [[h.hp(d, hw * px, top if pz >= 1 else bot + (top - bot) * (pz + 0.6) / 1.6) for px, pz in prof]
             for d, hw, top, bot in sections]
    s = surf(w, rect, rings)
    w.B.loft_tex(rings, tag, s, cap0=cap0, cap1=cap1)
    return s


def eye(w, centre, normal, up, a=0.02, b=0.03, depth=0.01, tag="head", rim=(0.05, 0.05, 0.05)):
    """A glowing eye: a small diamond proud of the surface, on the glow material."""
    n = Vector(normal).normalized()
    av = (Vector(up) - Vector(up).dot(n) * n).normalized() * a
    bv = n.cross(av).normalized() * b
    c = Vector(centre) + n * 0.004
    ids = w.B.ring([c + av, c + bv, c - av, c - bv], tag)
    tip = w.B.ring([c + n * depth], tag)[0]
    for j in range(4):
        w.B.face((ids[j], ids[(j + 1) % 4], tip), rim)
        w.glow.add(len(w.B.faces) - 1)


def glow_quad(w, pts, tag, colour=(0, 0, 0)):
    """A flat glowing shape (a rune, a crack): the points, in order, on the glow material."""
    ids = w.B.ring([Vector(p) for p in pts], tag)
    w.B.face(ids, colour)
    w.glow.add(len(w.B.faces) - 1)


def skirt(w, rows, rect, tag, N=20, yc=0.0, rag=None, seam=0.5, wave=None, cap0=None):
    """A hanging skirt, robe or rag, top to bottom: rows (z, rx, ry). rag(j) lowers the last row's
    points (ragged hem); wave(i, j) -> radius scale (folds)."""
    rings = []
    for i, (z, rx, ry) in enumerate(rows):
        r = []
        for j in range(N):
            t = 2 * math.pi * j / N
            k = wave(i, j) if wave else 1.0
            r.append(Vector((rx * k * math.sin(t), yc - ry * k * math.cos(t), z)))
        if rag and i == len(rows) - 1:
            for j in range(N):
                r[j].z -= rag(j)
        rings.append(r)
    s = surf(w, rect, rings, seam=seam)
    w.B.loft_tex(rings, tag, s, cap0=cap0)
    return s, rings


def strip(w, path, widths, th, tag, rect, cap=(0.5, 0.5, 0.5)):
    """A thin hanging strip of cloth or hide (solid): path [(point, across)]."""
    rings = []
    for k, (p, axis_w) in enumerate(path):
        p = Vector(p)
        a = Vector(axis_w).normalized() * widths[k]
        n = Vector((0, 0, 1)).cross(a)
        n = (n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))) * th
        rings.append([p - a, p + a, p + a + n, p - a + n])
    rect = w.L[rect] if isinstance(rect, str) else rect
    s = TK.Surface(rect, [0, 0.45, 0.5, 0.95], TK.ring_vs(rings, True))
    w.B.loft_tex(rings, tag, s, cap0=cap, cap1=cap)
    return s


def spikes(w, base_pts, outs, length, r, col, tag, sides=4, back=(0, 0, 0)):
    for p, o in zip(base_pts, outs):
        tuft(w, Vector(p), o, length, r, col, tag, back=back)


# ---- skin ------------------------------------------------------------------------------------

def table_allowed(table):
    """table: tag prefix -> list of bone names with {s}, or a callable(co) -> {bone: weight} (fixed)."""
    def allowed(tag, s):
        side = tag[-1] if tag[-2:] in ("_L", "_R") else s
        key = tag[:-2] if tag[-2:] in ("_L", "_R") else tag
        v = table[key]
        return v if callable(v) else [b.replace("{s}", side) for b in v]
    return allowed


def skin(rig, body, tags, table):
    """Automatic weights, then each part keeps only its bones (or fixed weights), ≤ 4, normalised."""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    bones = rig.data.bones
    allowed = table_allowed(table)
    idx = {g.index: g.name for g in body.vertex_groups}
    new = {}
    for v in body.data.vertices:
        s = "L" if v.co.x >= 0 else "R"
        ok = allowed(tags[v.index], s)
        if callable(ok):
            w = ok(v.co, s)
        else:
            ok = [b for b in ok if b in bones]
            w = {idx[g.group]: g.weight for g in v.groups if g.weight > 1e-3 and idx[g.group] in ok}
            if not w:
                w = {min(ok, key=lambda n: K._seg_dist(v.co, bones[n].head_local, bones[n].tail_local)): 1.0}
        w = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
        tot = sum(w.values())
        new[v.index] = {k: x / tot for k, x in w.items()}
    for g in list(body.vertex_groups):
        body.vertex_groups.remove(g)
    groups = {n: body.vertex_groups.new(name=n) for n in sorted({n for x in new.values() for n in x})}
    for vi, x in new.items():
        for n, wt in x.items():
            groups[n].add([vi], wt, "REPLACE")


def auto_shadow_widths(rig, scale=0.25, lo=0.03, hi=0.16, skip=()):
    out = {}
    for b in rig.data.bones:
        if not b.use_deform or b.name == "root" or b.name.startswith("socket_") or b.name.startswith(skip or ("~",)):
            continue
        key = b.name.rsplit("_", 1)[0] if b.name[-2:] in ("_L", "_R") else b.name
        out[key] = max(lo, min(hi, b.length * scale))
    return out


def add_bones(rig, specs):
    """Extra deforming bones: (name, head, tail, parent)."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    col = rig.data.collections["DEF"]
    for name, head, tail, parent in specs:
        b = eb.new(name)
        b.head, b.tail = Vector(head), Vector(tail)
        b.parent = eb[parent]
        b.use_deform = True
        col.assign(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    for name, *_ in specs:
        rig.pose.bones[name].rotation_mode = "QUATERNION"


# ---- pipeline --------------------------------------------------------------------------------

def build(name, plan, height, clips, layout, body_fn, table, anim_fn, *, tail=True, extra_bones=None,
          glow=(1.0, 0.1, 0.05), glow_strength=2.0, shadow_widths=None, blend=None, glb=None, prep=None):
    """Build, skin, animate and export one monster. Returns (rig, body, triangles, kb)."""
    blend = blend or os.path.join(HERE, "models", f"{name}.blend")
    glb = glb or os.path.join(REPO, "public", "models", "monsters", f"{name}.glb")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build(plan, name=name, height=height, clips=clips, tail=tail)
    if extra_bones:
        add_bones(rig, extra_bones(rig))
    if prep:
        prep(rig)
    coll = rig.users_collection[0]
    w = W(rig, layout)
    body_fn(w)
    body = TK.make_textured_mesh(w.B, coll, 1.0, f"{name}_colour", w.cv)
    if w.glow:
        g = bpy.data.materials.new(f"{name}_glow")
        bsdf = next(n for n in g.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*glow, 1)
        bsdf.inputs["Emission Color"].default_value = (*glow, 1)
        bsdf.inputs["Emission Strength"].default_value = glow_strength
        body.data.materials.append(g)
        for i in w.glow:
            body.data.polygons[i].material_index = 1
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    shadow = WW.make_shadow(rig, coll, shadow_widths or auto_shadow_widths(rig))
    st = sum(len(p.vertices) - 2 for p in shadow.data.polygons)
    nb = sum(1 for b in rig.data.bones if b.use_deform)
    print(f"BODY {name}: {len(body.data.vertices)} verts, {tris} triangles; shadow {st}; {nb} bones")
    if tris > TRI_LIMIT or st > 500 or nb > BONE_LIMIT:
        raise SystemExit(f"{name}: over budget ({tris} triangles, shadow {st}, {nb} bones)")
    skin(rig, body, w.B.tags, table)
    anim_fn(rig)
    rel = os.path.relpath(glb, os.path.dirname(os.path.abspath(blend))).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="figure")
    bpy.context.scene.frame_set(1)
    os.makedirs(os.path.dirname(os.path.abspath(blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in coll.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(os.path.dirname(os.path.abspath(glb)), exist_ok=True)
    gltf_settings.export_figure(os.path.abspath(glb))
    kb = os.path.getsize(glb) / 1024
    print(f"EXPORTED {name}: {kb:.0f} KB" + (f"  OVER {KB_LIMIT} KB" if kb > KB_LIMIT else ""))
    return rig, body, tris, kb


def posed_frame(rig, pose, bone):
    """For an object held in `bone` while the rig stands in `pose`: returns (M, to_rest). M is the
    bone's posed matrix (armature space); to_rest(v) maps a point placed in the posed world back to
    where it must sit at rest, so it lands in the hand once the pose plays."""
    import make_test_anims as T
    R = T.Rig(rig)
    rig.data.pose_position = "POSE"      # (tags it: a rig just built ignores its first pose otherwise)
    rig.update_tag(refresh={"OBJECT", "DATA"})
    bpy.context.view_layer.update()
    for pb in rig.pose.bones:
        for con in pb.constraints:
            con.mute = True
    for n, (q, loc) in R.solve(pose).items():
        pb = rig.pose.bones[n]
        pb.rotation_quaternion = q
        if loc is not None:
            pb.location = loc
    bpy.context.view_layer.update()
    M = rig.pose.bones[bone].matrix.copy()
    X = rig.data.bones[bone].matrix_local @ M.inverted()
    for pb in rig.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    bpy.context.view_layer.update()
    return M, (lambda v: X @ Vector(v))


def held_tube(w, to_rest, path, rect, tag, n=8, ref=(1, 0, 0), bulge=None, cap0=None, cap1=None):
    """A tube (staff, pole, blade) placed in the posed world, stored at rest (see posed_frame)."""
    pts = [Vector(p) for p, *_ in path]
    rings = []
    for i, ((p, ru, rw), t) in enumerate(zip(path, tangents(pts))):
        r = tube_ring(Vector(p), t, Vector(ref), ru, rw, n)
        if bulge:
            r = [Vector(p) + (q - Vector(p)) * bulge(i, j) for j, q in enumerate(r)]
        rings.append([to_rest(q) for q in r])
    s = surf(w, rect, rings, seam=0.5)
    w.B.loft_tex(rings, tag, s, cap0=cap0, cap1=cap1)
    return s
