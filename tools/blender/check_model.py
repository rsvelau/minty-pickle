"""Midnight Shift: check a model against docs/ASSET_BUDGET.md and docs/CHARACTER_RIGS.md (Blender 5.3).

Reports PASS / WARN / FAIL per rule and exits 1 if anything FAILs.

Command line (the .blend opens first, then the script runs on it):

  blender --background models/investigator/investigator.blend --python check_model.py --
      [--collection investigator] [--kind investigator|monster|prop] [--footprint 1] [--no-export]

Inside Blender:

  import sys; sys.path.append(r"<this folder>"); import check_model
  check_model.check("werewolf")              # a collection name; kind is worked out

Kind: a collection named `investigator` is the investigator; one with an armature is a monster; anything
else is a prop or building (--footprint = how many spaces it covers, default from its size).
Unless --no-export, it exports to a temp file with gltf_settings.py to measure the real .glb size.
"""

import argparse
import json
import math
import os
import re
import sys
import tempfile

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gltf_settings  # noqa: E402

FPS = 24
SPACE = 7.0  # metres
KB = 1024

INVESTIGATOR_BONES = [
    "root", "hips", "spine", "chest", "neck", "head", "socket_head",
    *[f"{b}_{s}" for s in "LR" for b in ("shoulder", "upperarm", "forearm", "hand", "socket_hand",
                                          "thigh", "shin", "foot", "toe")],
]
REQUIRED_CLIPS = {"Idle", "Walk"}
# clip: (min s, max s, loops); from the clip table in CHARACTER_RIGS.md.
CLIP_RULES = {
    "Idle": (2.0, 4.0, True), "Walk": (None, None, True), "Run": (None, None, True),
    "Hit": (0.3, 0.5, False), "Death": (0.8, 1.5, False),
    "Attack_Close": (0.5, 0.9, False), "Attack_Ranged": (0.5, 0.9, False),
}
INVESTIGATOR_CLIPS = {"Melee_Swing", "Melee_Stab", "Shoot_Pistol", "Shoot_Long", "Reload", "Throw",
                      "Cast", "Use"}
# The cutscenes' clips (docs/BLENDER_ASSETS.md P1-B); optional, no length rules. Loops close.
CUTSCENE_CLIPS = {"Drag_Pull", "Dragged", "Startle_Turn", "Aim_Pistol", "Flashlight_Raise", "Kneel_Check",
                  "Kneel_Rise", "Press_Button", "Lie_Rest", "Stumble_Walk"}
CUTSCENE_LOOPS = {"Drag_Pull", "Dragged", "Aim_Pistol", "Lie_Rest", "Stumble_Walk"}
# Raised 2026-11-30 after the phone stress test (docs/ASSET_BUDGET.md): investigators 2,500 -> 5,000
# triangles; files allow for a colour texture.
LIMITS = {
    "investigator": dict(tris=5000, bones=25, kb=450),
    "monster": dict(tris=6000, bones=30, kb=600),
}
TEXTURE_MAX = 512          # px, each side: one colour texture per figure
SHADOW_STAND_IN_OVER = 2500  # a body over this many triangles needs a `shadow` stand-in
NAME_RE = re.compile(r"^[a-z0-9]+(_[a-z0-9]+)*(_[LR])?$")


class Report:
    def __init__(self, title):
        self.title, self.rows = title, []

    def add(self, level, rule, detail=""):
        self.rows.append((level, rule, detail))

    def ok(self, cond, rule, detail="", fail="FAIL"):
        self.add("PASS" if cond else fail, rule, detail)
        return cond

    @property
    def failed(self):
        return any(r[0] == "FAIL" for r in self.rows)

    def print(self):
        print(f"CHECK {self.title}")
        for level, rule, detail in self.rows:
            print(f"{level:4} {rule}" + (f"  ({detail})" if detail else ""))
        n = {k: sum(1 for r in self.rows if r[0] == k) for k in ("PASS", "WARN", "FAIL")}
        print(f"SUMMARY {n['PASS']} pass, {n['WARN']} warn, {n['FAIL']} fail")


# ---- helpers ------------------------------------------------------------------------------

def _tris(ob):
    me = ob.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def _world_bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    if not pts:
        return Vector(), Vector()
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def _transform_applied(ob):
    return (ob.location.length < 1e-4 and max(abs(a) for a in ob.rotation_euler) < 1e-4
            and max(abs(s - 1) for s in ob.scale) < 1e-4
            and (ob.rotation_mode != "QUATERNION"
                 or abs(ob.rotation_quaternion[0] - 1) < 1e-4))


def _is_glow(mat):
    if not mat or not mat.node_tree:       # 5.x: materials always use nodes (use_nodes is deprecated)
        return False
    for n in mat.node_tree.nodes:
        if n.type == "EMISSION":
            return True
        if n.type == "BSDF_PRINCIPLED":
            strength = n.inputs.get("Emission Strength")
            color = n.inputs.get("Emission Color")
            if strength and strength.default_value > 0 and color and max(color.default_value[:3]) > 0:
                return True
    return False


def _is_transparent(mat):
    if not mat:
        return False
    if getattr(mat, "surface_render_method", "DITHERED") == "BLENDED":
        return True
    if mat.node_tree:
        for n in mat.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                a = n.inputs.get("Alpha")
                if a and (a.default_value < 1 or a.is_linked):
                    return True
    return False


def _uses_palette_texture(ob):
    return bool(ob.data.uv_layers) and any(
        m and m.node_tree and any(n.type == "TEX_IMAGE" and n.image for n in m.node_tree.nodes)
        for m in ob.data.materials)


def _channelbag(action, slot):
    from bpy_extras import anim_utils
    return anim_utils.action_get_channelbag_for_slot(action, slot)


def _check_mesh_common(r, ob, label):
    """Rules shared by every shipped mesh: materials, colours, shape keys, modifiers."""
    mats = [m for m in ob.data.materials]
    glows = [m for m in mats if _is_glow(m)]
    plain = [m for m in mats if not _is_glow(m)]
    r.ok(len(plain) <= 1 and len(mats) - len(plain) <= 1,
         f"{label}: one material (+1 glow)", f"{[m.name if m else None for m in mats]}")
    trans = [m.name for m in mats if m and _is_transparent(m) and m not in glows]
    r.ok(not trans, f"{label}: no transparency except glows", ", ".join(trans))
    if _uses_palette_texture(ob):
        images = {n.image.name: n.image for m in ob.data.materials if m and m.node_tree
                  for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image}
        r.ok(len(images) == 1, f"{label}: one colour texture", ", ".join(images))
        for img in images.values():
            w, h = img.size
            r.ok(max(w, h) <= TEXTURE_MAX, f"{label}: texture `{img.name}` ≤ {TEXTURE_MAX} px",
                 f"{w} × {h}")
        r.ok(len(ob.data.uv_layers) == 1, f"{label}: one UV map", f"{[u.name for u in ob.data.uv_layers]}",
             fail="WARN")
        r.add("PASS", f"{label}: colours from a texture (vertex colours, if any, tint it)")
    else:
        cols = ob.data.color_attributes
        active = cols.active_color
        good = (active is not None and active.name == "Col" and active.domain == "CORNER"
                and active.data_type == "BYTE_COLOR")
        r.ok(good, f"{label}: active Color Attribute `Col` (Face Corner, Byte Color)",
             f"active={active.name if active else None}"
             + (f" {active.domain}/{active.data_type}" if active else ""))
        r.ok(len(cols) <= 1, f"{label}: one colour layer", f"{[c.name for c in cols]}", fail="WARN")
    r.ok(not ob.data.shape_keys, f"{label}: no shape keys")
    subd = [m.name for m in ob.modifiers if m.type in ("SUBSURF", "MULTIRES")]
    r.ok(not subd, f"{label}: no subdivision", ", ".join(subd))
    gn = [m.name for m in ob.modifiers if m.type == "NODES"]
    if gn:
        r.add("WARN", f"{label}: Geometry Nodes modifier: its tree must end in Realize Instances",
              ", ".join(gn))


def _export_size(objects, settings_kind):
    path = os.path.join(tempfile.mkdtemp(prefix="midnight_check_"), "model.glb")
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if settings_kind == "figure":
        gltf_settings.export_figure(path)
    else:
        gltf_settings.export_prop(path)
    return os.path.getsize(path)


# ---- figures ------------------------------------------------------------------------------

def _plan_of(rig):
    if isinstance(rig.get("plan"), str):      # set by make_rig.py
        return rig["plan"]
    names = set(rig.data.bones.keys())
    if any(n.startswith("skirt_") for n in names) or not {"thigh_L", "shin_L"} <= names:
        return "floater" if any(n.startswith("skirt_") for n in names) else "other"
    if "shoulder_L" not in names and "upperarm_L" in names:
        return "quadruped"
    return "biped"


def _check_figure(r, coll, kind, do_export):
    lim = LIMITS[kind]
    objs = {o.name: o for o in coll.all_objects}
    rig, body, shadow = objs.get("rig"), objs.get("body"), objs.get("shadow")
    r.ok(rig is not None and rig.type == "ARMATURE", "armature object named `rig`")
    r.ok(body is not None and body.type == "MESH", "skinned mesh named `body`")
    if not rig or not body:
        return
    extra = sorted(set(objs) - {"rig", "body", "shadow"})
    r.ok(not extra, "collection holds only rig, body, shadow", ", ".join(extra), fail="WARN")
    scene = bpy.context.scene
    r.ok(scene.render.fps == FPS and scene.render.fps_base == 1, "scene at 24 fps",
         f"{scene.render.fps / scene.render.fps_base:g} fps")
    r.ok(scene.unit_settings.scale_length == 1.0, "unit scale 1.0 (metres)")

    for ob in filter(None, (rig, body, shadow)):
        r.ok(_transform_applied(ob), f"{ob.name}: transforms applied (at origin, rotation 0, scale 1)",
             f"loc={tuple(round(v, 3) for v in ob.location)} scale={tuple(round(v, 3) for v in ob.scale)}")

    # -- bones
    bones = rig.data.bones
    exported = [b for b in bones if b.use_deform]
    plan = "investigator" if kind == "investigator" else _plan_of(rig)
    r.ok(len(exported) <= lim["bones"], f"exported bones ≤ {lim['bones']} (sockets included)",
         f"{len(exported)}")
    bad = [b.name for b in bones if not NAME_RE.match(b.name)]
    r.ok(not bad, "bone names lowercase with _L/_R, no dots", ", ".join(bad[:8]))
    if kind == "investigator":
        missing = [n for n in INVESTIGATOR_BONES if n not in bones or not bones[n].use_deform]
        extra_def = [b.name for b in exported if b.name not in INVESTIGATOR_BONES]
        r.ok(not missing, "investigator skeleton complete (deforming)", ", ".join(missing))
        r.ok(not extra_def, "no extra deforming bones on the investigator", ", ".join(extra_def))
        want_sockets = ["socket_head", "socket_hand_L", "socket_hand_R"]
    else:
        want_sockets = ["socket_head", "socket_chest"]
    for s in want_sockets:
        if s not in bones:
            r.add("FAIL", f"socket `{s}` present")
        else:
            r.ok(bones[s].use_deform, f"socket `{s}` has Deform on (else it isn't exported)")
    r.ok("root" in bones and bones["root"].parent is None, "`root` is the top bone")

    # -- left/right and facing
    side = [b.name for b in bones if b.name.endswith("_L") and b.head_local.x < -1e-3]
    r.ok(not side, "_L bones on +X (the figure's left)", ", ".join(side[:6]))
    if plan in ("investigator", "biped") and "toe_L" in bones:
        r.ok(bones["toe_L"].tail_local.y < bones["foot_L"].head_local.y, "faces −Y (toes point −Y)")
    elif plan in ("quadruped", "many_legged") and "head" in bones and "hips" in bones:
        r.ok(bones["head"].head_local.y < bones["hips"].head_local.y, "faces −Y (head toward −Y)")
    else:
        r.add("WARN", "facing −Y not checkable for this body plan: check in Front view")

    # -- mesh: triangles, origin, size
    tris = _tris(body)
    r.ok(tris <= lim["tris"], f"body triangles ≤ {lim['tris']:,}", f"{tris:,}")
    lo, hi = _world_bbox(body)
    size = hi - lo
    if plan not in ("floater", "rigid"):
        r.ok(abs(lo.z) <= 0.03, "origin at the feet (lowest point at z = 0)", f"lowest z = {lo.z:.3f} m")
    else:
        r.ok(lo.z >= -0.03, "origin on the ground under it (nothing below z = 0)", f"lowest z = {lo.z:.3f} m")
    cx, cy = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
    r.ok(abs(cx) <= 0.1 * max(size.x, 0.1), "centred left-right on the origin", f"x centre {cx:.3f} m",
         fail="WARN")
    if kind == "investigator":
        r.ok(1.6 <= size.z <= 1.9, "investigator about 1.75 m tall", f"{size.z:.2f} m", fail="WARN")
    else:
        r.add("PASS", "height (compare with the card)", f"{size.z:.2f} m")
    _check_mesh_common(r, body, "body")

    # -- shadow
    if shadow:
        st = _tris(shadow)
        r.ok(st <= 500, "shadow stand-in ≤ 500 triangles", f"{st}")
        r.ok(any(m.type == "ARMATURE" and m.object == rig for m in shadow.modifiers),
             "shadow is skinned to the rig")
    elif tris > SHADOW_STAND_IN_OVER:
        r.add("FAIL", f"a figure over {SHADOW_STAND_IN_OVER:,} triangles needs a `shadow` stand-in", f"body {tris:,}")
    else:
        r.add("PASS", "no shadow stand-in: the body casts")

    # -- skinning
    arm_mods = [m for m in body.modifiers if m.type == "ARMATURE"]
    r.ok(len(arm_mods) == 1 and arm_mods[0].object == rig, "body has one Armature modifier on `rig`")
    deform_names = {b.name for b in exported}
    groups = {g.index: g.name for g in body.vertex_groups}
    weighted_sockets = sorted({groups[i] for i in groups if groups[i].startswith("socket_")})
    r.ok(not weighted_sockets, "sockets have no vertex groups", ", ".join(weighted_sockets))
    over4 = unweighted = unnorm = 0
    for v in body.data.vertices:
        ws = [g.weight for g in v.groups if groups.get(g.group) in deform_names and g.weight > 1e-4]
        if not ws:
            unweighted += 1
        if len(ws) > 4:
            over4 += 1
        if ws and abs(sum(ws) - 1) > 0.01:
            unnorm += 1
    r.ok(over4 == 0, "≤ 4 bone influences per vertex (Weights → Limit Total)", f"{over4} vertices over")
    r.ok(unweighted == 0, "every vertex weighted to a deforming bone", f"{unweighted} unweighted")
    r.ok(unnorm == 0, "weights normalised (Weights → Normalize All)", f"{unnorm} vertices off",
         fail="WARN")
    ghost = sorted(set(groups.values()) - set(bones.keys()))
    if ghost:
        r.add("WARN", "vertex groups with no bone (ignored by the export)", ", ".join(ghost[:6]))

    # -- clips
    clips = {}
    for act in bpy.data.actions:
        if not act.use_fake_user and not (rig.animation_data and rig.animation_data.action == act):
            continue
        slot = next((s for s in act.slots if s.target_id_type == "OBJECT"), None)
        clips[act.name] = (act, slot)
    for need in sorted(REQUIRED_CLIPS):
        r.ok(need in clips, f"required clip `{need}`")
    unsaved = [a.name for a in bpy.data.actions if not a.use_fake_user]
    if unsaved:
        r.add("WARN", "Actions without Fake User (lost on save if unassigned)", ", ".join(unsaved))
    known = set(CLIP_RULES) | (INVESTIGATOR_CLIPS | CUTSCENE_CLIPS if kind == "investigator" else set())
    if kind == "investigator":
        missing_opt = sorted(INVESTIGATOR_CLIPS - set(clips))
        if missing_opt:
            r.add("WARN", "investigator clips missing (fall back to Attack_*)", ", ".join(missing_opt))
    abilities = sorted(set(clips) - known)
    if abilities:
        r.add("PASS" if kind == "monster" else "WARN",
              "ability clips (named as on the card)" if kind == "monster" else "clips not in the list",
              ", ".join(abilities))
    bad_names = [n for n in clips if " " in n or "." in n]
    r.ok(not bad_names, "clip names have no spaces or dots", ", ".join(bad_names))

    lengths = {}
    for name, (act, slot) in sorted(clips.items()):
        if slot is None:
            r.add("FAIL", f"clip `{name}`: has an Object slot for the rig")
            continue
        cb = _channelbag(act, slot)
        fcs = list(cb.fcurves) if cb else []
        if act.use_frame_range:
            f0, f1 = act.frame_start, act.frame_end
        elif fcs:
            f0 = min(fc.range()[0] for fc in fcs)
            f1 = max(fc.range()[1] for fc in fcs)
        else:
            f0 = f1 = 0
        secs = (f1 - f0) / FPS
        lengths[name] = secs
        lo_s, hi_s, loops = CLIP_RULES.get(name, (None, None, name in CUTSCENE_LOOPS))
        if lo_s is not None:
            r.ok(lo_s - 0.05 <= secs <= hi_s + 0.05, f"clip `{name}`: {lo_s}–{hi_s} s", f"{secs:.2f} s",
                 fail="WARN")
        if not fcs:
            r.add("WARN", f"clip `{name}`: no keys")
            continue
        root_keys = [fc.data_path for fc in fcs if fc.data_path.startswith('pose.bones["root"]')]
        r.ok(not root_keys, f"clip `{name}`: `root` not animated")
        other = [s.identifier for s in act.slots if s.target_id_type != "OBJECT"]
        r.ok(not other, f"clip `{name}`: animates only the rig", ", ".join(other))
        if loops:
            worst = max(abs(fc.evaluate(f0) - fc.evaluate(f1)) for fc in fcs)
            r.ok(worst < 1e-3, f"clip `{name}`: loops (last pose = first)", f"max diff {worst:.4f}",
                 fail="WARN")
        if name in ("Walk", "Run"):
            drift = 0.0
            for fc in fcs:
                if fc.data_path == 'pose.bones["hips"].location' and fc.array_index in (0, 2):
                    vals = [fc.evaluate(f) for f in range(int(f0), int(f1) + 1)]
                    drift = max(drift, max(vals) - min(vals))
            r.ok(drift < 0.1, f"clip `{name}`: in place (no forward travel)", f"hips travel {drift:.2f}",
                 fail="WARN")

    # -- timing data
    stride = rig.get("stride")
    r.ok(isinstance(stride, (int, float)) and stride > 0, "`stride` on rig (metres per Walk cycle)",
         f"{stride}")
    if "Run" in clips:
        sr = rig.get("stride_run")
        r.ok(isinstance(sr, (int, float)) and sr > 0, "`stride_run` on rig", f"{sr}", fail="WARN")
    for clip, prop in (("Drag_Pull", "stride_drag"), ("Stumble_Walk", "stride_stumble")):
        if clip in clips:
            v = rig.get(prop)
            r.ok(isinstance(v, (int, float)) and v > 0, f"`{prop}` on rig ({clip})", f"{v}", fail="WARN")
    ev_raw = rig.get("events")
    try:
        ev = json.loads(ev_raw) if isinstance(ev_raw, str) else None
    except ValueError:
        ev = None
    if r.ok(isinstance(ev, dict), "`events` on rig is a JSON string", f"{str(ev_raw)[:60]}"):
        for clip, data in ev.items():
            hit = data.get("hit") if isinstance(data, dict) else None
            if clip not in clips:
                r.add("WARN", f"events: `{clip}` has no clip")
            elif not isinstance(hit, (int, float)) or not 0 <= hit <= lengths.get(clip, 0):
                r.add("FAIL", f"events: `{clip}` hit time inside the clip",
                      f"hit={hit}, clip {lengths.get(clip, 0):.2f} s")
        no_hit = [c for c in ("Attack_Close", "Attack_Ranged") if c in clips and c not in ev]
        if no_hit:
            r.add("WARN", "attack clips without a `hit` time (the game uses 40%)", ", ".join(no_hit))

    # -- file size
    if do_export:
        size = _export_size([o for o in (rig, body, shadow) if o], "figure")
        r.ok(size <= lim["kb"] * KB, f".glb ≤ {lim['kb']} KB", f"{size / KB:.0f} KB")


# ---- props and buildings -------------------------------------------------------------------

def _check_prop(r, coll, footprint, do_export):
    meshes = [o for o in coll.all_objects if o.type == "MESH"]
    main = [o for o in meshes if o.name != "shadow"]
    shadow = next((o for o in meshes if o.name == "shadow"), None)
    r.ok(len(main) == 1, "one mesh (Join before export), plus an optional `shadow`",
         ", ".join(o.name for o in main))
    if not main:
        return
    ob = main[0]
    r.ok(_transform_applied(ob), f"{ob.name}: transforms applied")
    lo, hi = _world_bbox(ob)
    size = hi - lo
    if footprint is None:
        footprint = max(1, math.ceil(size.x / SPACE - 0.05)) * max(1, math.ceil(size.y / SPACE - 0.05))
    r.ok(abs(lo.z) <= 0.03, "origin at the base (lowest point at z = 0)", f"{lo.z:.3f} m")
    r.ok(abs((lo.x + hi.x) / 2) <= 0.05 * max(size.x, 1) and abs((lo.y + hi.y) / 2) <= 0.05 * max(size.y, 1),
         "origin at the base centre", f"centre ({(lo.x + hi.x) / 2:.2f}, {(lo.y + hi.y) / 2:.2f})", fail="WARN")
    tris = _tris(ob)
    per = tris / footprint
    r.add("PASS" if per <= 2000 else ("WARN" if per <= 2500 else "FAIL"),
          "≤ 2,000 triangles per space (tile) / 2,500 (building)",
          f"{tris:,} over {footprint} space(s) = {per:,.0f}")
    _check_mesh_common(r, ob, ob.name)
    if shadow:
        st = _tris(shadow)
        r.ok(st <= tris / 2, "shadow-casting part ≤ half the triangles", f"{st:,} of {tris:,}")
    else:
        r.add("WARN", "no `shadow` mesh: the whole asset would cast (budget: ≤ half)")
    r.add("WARN", "facing +X can't be checked automatically: check in Top view")
    if do_export:
        size_b = _export_size([o for o in (ob, shadow) if o], "prop")
        r.ok(size_b <= 150 * KB, ".glb ≤ ~150 KB", f"{size_b / KB:.0f} KB", fail="WARN")


# ---- entry points --------------------------------------------------------------------------

def check(collection=None, kind=None, footprint=None, do_export=True):
    if collection is None:
        top = [c for c in bpy.context.scene.collection.children]
        if len(top) != 1:
            raise SystemExit(f"Name the collection to check: {[c.name for c in top]}")
        coll = top[0]
    else:
        coll = bpy.data.collections.get(collection)
        if coll is None:
            raise SystemExit(f"No collection named {collection!r}")
    if kind is None:
        has_arm = any(o.type == "ARMATURE" for o in coll.all_objects)
        kind = "investigator" if coll.name == "investigator" else ("monster" if has_arm else "prop")
    r = Report(f"{coll.name} as {kind} (Blender {bpy.app.version_string})")
    if kind == "prop":
        _check_prop(r, coll, footprint, do_export)
    else:
        _check_figure(r, coll, kind, do_export)
    r.print()
    return r


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="check_model.py")
    ap.add_argument("--collection")
    ap.add_argument("--kind", choices=["investigator", "monster", "prop"])
    ap.add_argument("--footprint", type=int, help="props: spaces covered")
    ap.add_argument("--no-export", action="store_true", help="skip measuring the .glb size")
    a = ap.parse_args(argv)
    r = check(a.collection, a.kind, a.footprint, not a.no_export)
    sys.exit(1 if r.failed else 0)


if __name__ == "__main__" and bpy.app.background:
    _cli()
