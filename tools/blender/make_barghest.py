"""Midnight Shift: the Barghest (Blender 5.3), built to docs/CHARACTER_RIGS.md (monster).

The black dog of the legends: a huge, shaggy hound (~1 m at the shoulder, calf-sized), fur blacker than
black, a heavy mane and ragged fringes, glowing red eyes, panting with its mouth open and its tongue out.
Swirls of darkness coil round it: three ribbons, each on its own bone (`wisp_1`..`wisp_3`, parented to
`root`) that every clip spins round the hound.

  - rig: make_rig.py `quadruped` plan at 1.25 (24 bones) plus the three wisp bones: 27, sockets included;
    clips Death_Gaze, Stalk, Shadow_Trap from the card;
  - `body`: one flat-shaded mesh, colours in `Col`, plus the glowing eyes (second material);
  - `shadow`: a blocky stand-in for the dog (the darkness doesn't cast);
  - skinning: automatic weights, then limited part by part (each wisp 100% to its bone);
  - clips: make_hound_anims.py. No Death (it can't be killed: its health is "–") and no Attack_Ranged;
  - Collection Exporter to public/models/monsters/barghest.glb.

  blender --background --factory-startup --python make_barghest.py -- [--blend ...] [--glb ...]
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_hound_anims  # noqa: E402
import make_rig  # noqa: E402
import make_werewolf as WW  # noqa: E402
from make_grunge import tube_ring  # noqa: E402

BLEND = os.path.join(HERE, "models", "barghest.blend")
GLB = os.path.join(K.REPO, "public", "models", "monsters", "barghest.glb")
HEIGHT = 1.25
TRI_LIMIT = 6000

C = K.palette(
    fur="#141417", fur2="#1b1b20", sheen="#2a2a32", black="#09090b", nose="#050506",
    gum="#3a1015", tongue="#66232c", fang="#d9d2bf", claw="#3a3633",
    dark1="#0d0a12", dark2="#1a1424", dark3="#261c36",
)
EYE = (1.0, 0.04, 0.02)
WISP_BONES = ("wisp_1", "wisp_2", "wisp_3")


def add_wisp_bones(rig):
    """Three bones at the origin, pointing up, parented to root: the swirls spin round them."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    col = rig.data.collections["DEF"]
    for i, n in enumerate(WISP_BONES):
        b = eb.new(n)
        b.head, b.tail = Vector((0, 0, 0.05 * i)), Vector((0, 0, 0.05 * i + 0.3))
        b.parent = eb["root"]
        b.use_deform = True
        col.assign(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    for n in WISP_BONES:
        rig.pose.bones[n].rotation_mode = "QUATERNION"


def shaggy(i, j, n):
    """Fur colour: mostly black, a little sheen so the form reads."""
    if (i * 5 + j * 3) % 11 == 0:
        return C["sheen"]
    if (i + j) % 3 == 0:
        return C["fur2"]
    if (i * 2 + j) % 7 == 0:
        return C["black"]
    return C["fur"]


def build_body(w):
    B = w.B
    cone = WW.cone

    # -- body: rump to chest, along the back ----------------------------------------------------
    rows = [  # y, z, half-width, belly depth, back height
        (0.53, 0.93, 0.15, 0.14, 0.12), (0.44, 0.92, 0.235, 0.22, 0.15), (0.3, 0.91, 0.25, 0.22, 0.16),
        (0.15, 0.91, 0.225, 0.18, 0.15), (0.0, 0.92, 0.24, 0.22, 0.15), (-0.15, 0.93, 0.265, 0.3, 0.16),
        (-0.3, 0.95, 0.275, 0.34, 0.18), (-0.42, 0.97, 0.255, 0.32, 0.19), (-0.51, 1.0, 0.205, 0.26, 0.18),
    ]
    centres = [Vector((0, y, z)) for y, z, *_ in rows]
    axes = [-a for a in WW.tangents(centres)]          # pointing forward: column 0 under the belly
    N = 16
    rings = []
    for i, ((y, z, W, df, db), c, ax) in enumerate(zip(rows, centres, axes)):
        def bump(j, i=i):
            if j in (0, 1, 15) and 3 <= i <= 7:
                return 0.12 if (i + j) % 2 else 0.02     # ragged belly fringe
            if 5 <= j <= 11:
                return 0.07 if (i + j) % 2 else -0.02     # shaggy flanks and back
            return 0.03 if (i + j) % 2 else 0.0
        rings.append(WW.prof_ring(c, ax, W, df, db, N, p=2.2, bump=bump))
    B.loft(rings, "body", lambda i, j: shaggy(i, j, N), cap0=C["fur"], cap1=C["fur"])
    # Tufts standing up along the spine and hanging under the belly.
    for i in range(2, len(rings) - 1):
        top = rings[i][8]
        cone(w, top - Vector((0, 0, 0.03)), top + Vector((0.02 * (-1) ** i, 0.06, 0.07)), 0.045,
             C["fur2"], "body", sides=4)
    for i in (3, 4, 5, 6, 7):
        bot = rings[i][0]
        cone(w, bot + Vector((0, 0, 0.03)), bot + Vector((0.03 * (-1) ** i, 0.04, -0.09)), 0.05,
             C["black"], "body", sides=4)

    # -- neck and mane --------------------------------------------------------------------------
    neck_c = [Vector((0, -0.42, 1.0)), Vector((0, -0.55, 1.12)), Vector((0, -0.64, 1.22))]
    nax = [-a if a.y > 0 else a for a in WW.tangents(neck_c)]
    nax = WW.tangents(neck_c)
    nr = [WW.prof_ring(c, a, W, df, db, 14, p=2.2, bump=lambda j, b=b: b if j % 2 else -b * 0.3)
          for c, a, (W, df, db, b) in zip(neck_c, nax, ((0.2, 0.26, 0.2, 0.05), (0.19, 0.2, 0.2, 0.16),
                                                       (0.13, 0.13, 0.14, 0.06)))]
    B.loft(nr, "neck", lambda i, j: C["fur2"] if j % 2 else C["fur"])
    # The mane: a ring of shaggy spikes round the neck, swept back.
    for k in range(14):
        a = 2 * math.pi * k / 14
        base = Vector((0, -0.56, 1.13)) + Vector((math.sin(a) * 0.17, 0, math.cos(a) * 0.17))
        tip = base + Vector((math.sin(a) * 0.12, 0.14, math.cos(a) * 0.1 + 0.02))
        cone(w, base, tip, 0.055, C["black"] if k % 2 else C["fur2"], "neck", sides=4)

    # -- head: a broad skull and a heavy muzzle, mouth open --------------------------------------
    O = Vector((0, -0.66, 1.25))
    fwd = Vector((0, -1, -0.18)).normalized()
    up = Vector((0, 0, 1))
    up = (up - up.dot(fwd) * fwd).normalized()
    side = Vector((1, 0, 0))

    def hp(d, x, z):
        return O + fwd * d + side * x + up * z

    heads = [(-0.07, 0.1, 0.09, -0.08), (0.0, 0.135, 0.12, -0.1), (0.07, 0.14, 0.115, -0.09),
             (0.14, 0.115, 0.085, -0.06), (0.19, 0.085, 0.064, -0.045), (0.27, 0.075, 0.056, -0.04),
             (0.33, 0.065, 0.05, -0.036), (0.36, 0.035, 0.028, -0.024)]
    prof = [(0, 1), (0.7, 0.86), (1, 0.32), (0.95, -0.55), (0.6, -1), (0, -1), (-0.6, -1), (-0.95, -0.55),
            (-1, 0.32), (-0.7, 0.86)]
    hrings = [[hp(d, hw * px, (top if pz > 0 else -bot) * pz) for px, pz in prof] for d, hw, top, bot in heads]

    def head_col(i, j):
        if j in (4, 5, 6) and i >= 3:
            return C["gum"]                              # roof of the open mouth
        if i >= 6 and j in (0, 1, 9):
            return C["nose"]
        if i >= 4:
            return C["black"] if (i + j) % 2 else C["fur"]
        return shaggy(i, j, 10)

    B.loft(hrings, "head", head_col, cap0=C["fur"], cap1=C["nose"])
    for sx in (1, -1):
        c = hp(0.15, sx * 0.07, 0.064)
        n = (fwd * 0.75 + side * sx * 0.5 + up * 0.35).normalized()
        c = c + n * 0.012
        a = (up - up.dot(n) * n).normalized() * 0.02
        b = n.cross(a).normalized() * 0.032
        ids = B.ring([c + a, c + b, c - a, c - b], "head")
        tip = B.ring([c + n * 0.01], "head")[0]
        for j in range(4):
            B.face((ids[j], ids[(j + 1) % 4], tip), C["black"])
            w.glow.add(len(B.faces) - 1)
        # Ears: laid back, ragged.
        base = hp(0.01, sx * 0.1, 0.09)
        cone(w, base, base + up * 0.08 - fwd * 0.12 + side * sx * 0.05, 0.05, C["black"], "head", sides=4,
             ref=fwd)
        # Shaggy cheeks.
        b0 = hp(0.06, sx * 0.13, -0.04)
        cone(w, b0, b0 + side * sx * 0.06 - fwd * 0.12 - up * 0.03, 0.045, C["fur2"], "head", sides=4, ref=fwd)
        # Upper fangs.
        f0 = hp(0.31, sx * 0.04, -0.034)
        cone(w, f0, f0 - up * 0.045 + fwd * 0.005, 0.009, C["fang"], "head")

    # Lower jaw (opens on its bone) with a tongue lolling out over the side.
    jaw = [(0.05, 0.11, -0.075, -0.14), (0.13, 0.09, -0.066, -0.125), (0.21, 0.07, -0.05, -0.1),
           (0.3, 0.058, -0.044, -0.082), (0.34, 0.032, -0.044, -0.064)]
    jprof = [(-1, 1), (-0.5, 1.05), (0.5, 1.05), (1, 1), (0.85, 0), (0, -0.2), (-0.85, 0)]
    jr = []
    for d, hw, top, bot in jaw:
        jr.append([hp(d, hw * px, top if pz >= 1 else (bot + (top - bot) * 0.5 if pz == 0 else bot))
                   for px, pz in jprof])
    B.loft(jr, "jaw", lambda i, j: C["gum"] if j == 1 else (C["black"] if (i + j) % 2 else C["fur"]),
           cap0=C["fur"], cap1=C["black"])
    for sx in (1, -1):
        f0 = hp(0.29, sx * 0.036, -0.042)
        cone(w, f0, f0 + up * 0.036, 0.008, C["fang"], "jaw")
    tpath = [hp(0.12, 0.0, -0.06), hp(0.22, 0.01, -0.055), hp(0.32, 0.03, -0.06), hp(0.39, 0.05, -0.1),
             hp(0.42, 0.06, -0.16)]
    trs = []
    for k, p in enumerate(tpath):
        wd = (0.04, 0.042, 0.04, 0.034, 0.022)[k]
        trs.append([p - side * wd, p + side * wd, p + side * wd + up * 0.012, p - side * wd + up * 0.012])
    B.loft(trs, "jaw", lambda i, j: C["tongue"], cap0=C["tongue"], cap1=C["tongue"])

    # -- legs -----------------------------------------------------------------------------------
    for s in ("L", "R"):
        sx = 1 if s == "L" else -1
        for fore in (True, False):
            if fore:
                a, b, c, d = w.H(f"upperarm_{s}"), w.H(f"forearm_{s}"), w.H(f"hand_{s}"), w.T(f"hand_{s}")
                radii = [(0.13, 0.14), (0.12, 0.12), (0.09, 0.085), (0.078, 0.072), (0.062, 0.06),
                         (0.055, 0.055), (0.05, 0.052)]
                tag = f"fleg_{s}"
            else:
                a, b, c, d = w.H(f"thigh_{s}"), w.H(f"shin_{s}"), w.H(f"foot_{s}"), w.T(f"foot_{s}")
                radii = [(0.165, 0.155), (0.155, 0.145), (0.1, 0.095), (0.082, 0.076), (0.06, 0.058),
                         (0.054, 0.054), (0.05, 0.052)]
                tag = f"hleg_{s}"
            pts = [a + Vector((0, 0, 0.08)), a + (b - a) * 0.45, b + (a - b) * 0.08, b + (c - b) * 0.35,
                   b + (c - b) * 0.8, c, c + (d - c) * 0.4]
            tans = WW.tangents(pts)
            rings = []
            for i, (p, (ru, rw), t) in enumerate(zip(pts, radii, tans)):
                r = tube_ring(p, t, Vector((sx, 0, 0)), ru, rw, 8)
                if i in (1, 3):                      # feathering on the backs of the legs
                    r = [p + (q - p) * (1.2 if j in (3, 4, 5) else 1.0) for j, q in enumerate(r)]
                rings.append(r)
            B.loft(rings, tag, lambda i, j: shaggy(i, j, 8))
            # Paw: on the ground, toes forward, dark claws.
            foot = Vector((d.x, d.y, 0))
            paw = [(0.03, 0.065, 0.08), (-0.03, 0.07, 0.068), (-0.1, 0.065, 0.045), (-0.135, 0.04, 0.026)]
            prs = []
            for dy, wd, h in paw:
                cc = foot + Vector((0, dy, 0))
                prs.append([cc + Vector(q) for q in ((wd, 0, 0), (wd, 0, h * 0.6), (wd * 0.6, 0, h),
                                                     (-wd * 0.6, 0, h), (-wd, 0, h * 0.6), (-wd, 0, 0))])
            B.loft(prs, f"paw_{s}{'f' if fore else 'h'}", lambda i, j: C["fur2"] if j in (2, 3) else C["black"],
                   cap0=C["black"], cap1=C["black"])
            for k in range(4):
                b0 = foot + Vector((-0.045 + 0.03 * k, -0.125, 0.012))
                cone(w, b0, b0 + Vector((0, -0.04, -0.012)), 0.009, C["claw"],
                     f"paw_{s}{'f' if fore else 'h'}")

    # -- tail: long, shaggy, hanging --------------------------------------------------------------
    tp = [w.H("tail_1") + Vector((0, -0.05, 0)), w.H("tail_1"), w.H("tail_2"), w.H("tail_3"),
          (w.H("tail_3") + w.T("tail_3")) / 2, w.T("tail_3")]
    trad = [0.06, 0.06, 0.075, 0.08, 0.065, 0.015]
    trs = []
    for i, (p, r, t) in enumerate(zip(tp, trad, WW.tangents(tp))):
        ring = tube_ring(p, t, Vector((0, 0, 1)), r, r, 8)
        if 2 <= i <= 4:
            ring = [p + (q - p) * (1.25 if j % 2 else 0.9) for j, q in enumerate(ring)]
        trs.append(ring)
    B.loft(trs, "tail", lambda i, j: C["fur2"] if j % 3 == 0 else C["black"], cap1=C["fur"])

    # -- swirls of darkness: three ribbons coiling round the hound, each on its own bone ----------
    def ribbon(bone, turns0, sweep, radius, z0, z1, width, cols, wobble):
        n = 14
        rings = []
        for k in range(n):
            u = k / (n - 1)
            a = turns0 + sweep * u
            r = radius * (1 + wobble * math.sin(3 * a))
            p = Vector((math.cos(a) * r, math.sin(a) * r * 1.15, z0 + (z1 - z0) * u))
            tang = Vector((-math.sin(a), math.cos(a) * 1.15, (z1 - z0) / max(sweep * r, 1e-3))).normalized()
            # Tapering at both ends and puffing in and out along the way, like smoke; twisting a little.
            wdt = width * math.sin(math.pi * (0.08 + 0.84 * u)) * (0.75 + 0.35 * math.sin(7 * u + turns0))
            out = Vector((math.cos(a), math.sin(a), 0))
            upv = tang.cross(out).normalized()
            tw = 0.5 * math.sin(4 * u + turns0)
            upv, out = (upv * math.cos(tw) + out * math.sin(tw)), (out * math.cos(tw) - upv * math.sin(tw))
            rings.append([p - upv * wdt, p + upv * wdt, p + upv * wdt + out * 0.016, p - upv * wdt + out * 0.016])
        B.loft(rings, bone, lambda i, j: cols[(i + j) % len(cols)], cap0=cols[0], cap1=cols[0])

    ribbon("wisp_1", 0.0, 4.4, 0.8, 0.1, 0.95, 0.15, (C["dark1"], C["dark2"], C["dark3"]), 0.08)
    ribbon("wisp_2", 2.1, 3.8, 0.92, 0.85, 0.18, 0.12, (C["dark2"], C["dark1"]), 0.1)
    ribbon("wisp_3", 4.0, 3.2, 0.68, 0.38, 1.25, 0.1, (C["dark3"], C["dark1"], C["dark2"]), 0.06)
    return w


def _allowed(tag, s):
    x = tag[-1] if tag[-1] in "LR" else s
    if tag == "body":
        return ["hips", "spine", "chest", "neck", "upperarm_L", "upperarm_R", "thigh_L", "thigh_R", "tail_1"]
    if tag == "neck":
        return ["chest", "neck", "head"]
    if tag == "head":
        return ["head"]
    if tag == "jaw":
        return ["jaw"]
    if tag.startswith("fleg_"):
        return ["chest", f"upperarm_{x}", f"forearm_{x}", f"hand_{x}"]
    if tag.startswith("hleg_"):
        return ["hips", f"thigh_{x}", f"shin_{x}", f"foot_{x}"]
    if tag.startswith("paw_"):
        side, end = tag[4], tag[5]
        return [f"hand_{side}"] if end == "f" else [f"foot_{side}"]
    if tag == "tail":
        return ["hips", "tail_1", "tail_2", "tail_3"]
    if tag in WISP_BONES:
        return [tag]
    raise ValueError(tag)


SHADOW_W = {"hips": 0.17, "spine": 0.18, "chest": 0.22, "neck": 0.13, "head": 0.1, "jaw": 0.05,
            "upperarm": 0.08, "forearm": 0.05, "hand": 0.05, "thigh": 0.1, "shin": 0.05, "foot": 0.05,
            "tail": 0.06}


def build(blend=BLEND, glb=GLB):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = make_rig.build("quadruped", name="barghest", height=HEIGHT,
                         clips=["Death Gaze", "Stalk", "Shadow Trap"])
    add_wisp_bones(rig)
    coll = rig.users_collection[0]
    w = build_body(WW.Beast(rig))
    body = K.make_mesh(w.f, coll)
    glow = bpy.data.materials.new("eyes_glow")
    bsdf = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*EYE, 1)
    bsdf.inputs["Emission Color"].default_value = (*EYE, 1)
    bsdf.inputs["Emission Strength"].default_value = 2.0
    body.data.materials.append(glow)
    for i in w.glow:
        body.data.polygons[i].material_index = 1
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    shadow = WW.make_shadow(rig, coll, SHADOW_W)
    st = sum(len(p.vertices) - 2 for p in shadow.data.polygons)
    print(f"BODY barghest: {len(body.data.vertices)} verts, {tris} triangles; shadow {st}")
    if tris > TRI_LIMIT or st > 500:
        raise SystemExit("over budget")
    WW.skin(rig, body, w.B.tags, allowed=_allowed)
    make_hound_anims.animate(rig)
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
    return rig, body


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_barghest.py")
    ap.add_argument("--blend", default=BLEND)
    ap.add_argument("--glb", default=GLB)
    a = ap.parse_args(argv)
    build(a.blend, a.glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
