"""Midnight Shift: review renders of a figure (Blender 5.3).

Small square PNGs on a plain mid-grey background, three-point lit, flat-shaded from the `Col` colours
(as the game draws them): front, side and three-quarter in the rest pose, a three-quarter from high above
(about 45° down, as the board camera sees it), and any clip poses you ask for.

  blender --background figure.blend --python render_figure.py -- --out renders/grunge
      [--size 512] [--samples 24] [--pose Walk:passing] [--pose Melee_Swing:hit] [--pose Death:last]

A pose is CLIP:WHEN, WHEN being a frame number, `first`, `last`, `hit` (the clip's `events` hit time)
or `passing` (a quarter of the way into a Walk/Run cycle: the passing pose of make_test_anims.py).
Without --pose: Walk:passing, Melee_Swing:hit (Attack_Close:hit on a monster), Death:last.
"""

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Vector

FPS = 24
GREY = (0.214, 0.214, 0.214)        # linear: sRGB ~#808080


def _setup(size, samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"      # colours as authored, like the game
    scene.view_settings.look = "None"
    world = bpy.data.worlds.get("review") or bpy.data.worlds.new("review")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*GREY, 1)
    bg.inputs["Strength"].default_value = 0.6
    # Camera rays see the plain grey; lighting comes mostly from the three lamps.
    lp = world.node_tree.nodes.new("ShaderNodeLightPath")
    mix = world.node_tree.nodes.new("ShaderNodeMixShader")
    bg2 = world.node_tree.nodes.new("ShaderNodeBackground")
    bg2.inputs["Color"].default_value = (*GREY, 1)
    bg2.inputs["Strength"].default_value = 1.0
    out = world.node_tree.nodes.get("World Output")
    world.node_tree.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
    world.node_tree.links.new(bg.outputs[0], mix.inputs[1])
    world.node_tree.links.new(bg2.outputs[0], mix.inputs[2])
    world.node_tree.links.new(mix.outputs[0], out.inputs["Surface"])

    for name, energy, rot in (("key", 3.2, (50, 0, -35)), ("fill", 1.1, (60, 0, 60)),
                              ("rim", 2.4, (55, 0, 165))):
        ld = bpy.data.lights.new(name, "SUN")
        ld.energy = energy
        ld.angle = math.radians(8)
        lo = bpy.data.objects.new(name, ld)
        lo.rotation_euler = [math.radians(a) for a in rot]
        scene.collection.objects.link(lo)

    for mat in bpy.data.materials:          # matte, like the game's Lambert
        if mat.node_tree:
            for n in mat.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    n.inputs["Roughness"].default_value = 1.0
                    if "Specular IOR Level" in n.inputs:
                        n.inputs["Specular IOR Level"].default_value = 0.0

    cam_d = bpy.data.cameras.new("review")
    cam = bpy.data.objects.new("review", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def _bounds(body):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    me = ev.to_mesh()
    pts = [ev.matrix_world @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo, hi


def _aim(cam, body, azimuth, elevation, lens=60, pad=0.9):
    """Point the camera at the body from azimuth (0 = in front, 90 = the figure's left) and elevation,
    just far enough back that the posed body's bounding box fits the frame."""
    lo, hi = _bounds(body)
    centre = (lo + hi) / 2
    cam.data.lens = lens
    tan_h = math.tan(math.atan(cam.data.sensor_width / 2 / lens)) * pad
    az, el = math.radians(azimuth), math.radians(elevation)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    rot = (-d).to_track_quat("-Z", "Y")
    right, up = rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0))
    dist = 0.0
    for i in range(8):
        corner = Vector((hi.x if i & 1 else lo.x, hi.y if i & 2 else lo.y, hi.z if i & 4 else lo.z))
        o = corner - centre
        dist = max(dist, abs(o.dot(right)) / tan_h + o.dot(d), abs(o.dot(up)) / tan_h + o.dot(d))
    cam.location = centre + d * dist
    cam.rotation_euler = rot.to_euler()
    cam.data.clip_end = dist * 4


def _frame_for(rig, clip, when):
    act = bpy.data.actions[clip]
    f0, f1 = int(act.frame_start), int(act.frame_end)
    if when == "first":
        return f0
    if when == "last":
        return f1
    if when == "passing":
        return f0 + (f1 - f0) / 4
    if when == "hit":
        ev = json.loads(rig.get("events", "{}"))
        return f0 + ev[clip]["hit"] * FPS
    return float(when)


def render(out, size=512, samples=24, poses=("Walk:passing", "Melee_Swing:hit", "Death:last")):
    scene = bpy.context.scene
    rig, body = bpy.data.objects["rig"], bpy.data.objects["body"]
    for o in scene.objects:
        if o.type == "MESH" and o.name != "body":
            o.hide_render = True                   # a shadow stand-in is never drawn
    cam = _setup(size, samples)
    os.makedirs(out, exist_ok=True)
    written = []

    def shot(name, az, el, **kw):
        _aim(cam, body, az, el, **kw)
        scene.render.filepath = os.path.join(out, name + ".png")
        bpy.ops.render.render(write_still=True)
        written.append(scene.render.filepath)

    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    shot("rest_front", 0, 4)
    shot("rest_side", 90, 4)
    shot("rest_three_quarter", 35, 10)
    shot("board_three_quarter", 35, 45, lens=70)

    rig.data.pose_position = "POSE"
    rig.animation_data.action_slot = None
    for spec in poses:
        clip, when = spec.split(":")
        if clip == "Melee_Swing" and clip not in bpy.data.actions:
            clip = "Attack_Close"                   # a monster: its own attack
        if clip not in bpy.data.actions:
            print(f"SKIPPED {spec}: no such clip")
            continue
        rig.animation_data.action = bpy.data.actions[clip]
        if rig.animation_data.action_slot is None and rig.animation_data.action.slots:
            rig.animation_data.action_slot = rig.animation_data.action.slots[0]
        f = _frame_for(rig, clip, when)
        scene.frame_set(int(f), subframe=f - int(f))
        el = 30 if clip == "Death" else 10
        shot(f"{clip.lower()}_{when}", 35, el)
    for p in written:
        print("RENDERED " + p)
    return written


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="render_figure.py")
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--samples", type=int, default=24)
    ap.add_argument("--pose", action="append")
    a = ap.parse_args(argv)
    render(os.path.abspath(a.out), a.size, a.samples,
           a.pose or ("Walk:passing", "Melee_Swing:hit", "Death:last"))


if __name__ == "__main__" and bpy.app.background:
    _cli()
