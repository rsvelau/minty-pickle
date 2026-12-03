"""Midnight Shift: glTF export settings for Blender 5.3 (exporter io_scene_gltf2 5.3.43).

The single source of truth for how models leave Blender. docs/CHARACTER_RIGS.md and
docs/ASSET_BUDGET.md describe these settings; this file is what actually runs.

Use inside Blender (Text Editor or --python):

    import sys; sys.path.append(r"<this folder>")
    import gltf_settings
    gltf_settings.export_figure(r".../public/models/investigator.glb")   # selected rig + body + shadow
    gltf_settings.export_prop(r".../public/models/props/lamp.glb")        # selected static mesh

Or set the same values on a Collection Exporter (Collection properties > Exporters > glTF 2.0)
with gltf_settings.add_collection_exporter(collection, filepath, kind="figure").

Every keyword below was checked against Blender 5.3's operator (blender/verify_export.py).
"""

import bpy

# Shared by everything the game loads.
COMMON = dict(
    export_format="GLB",
    use_selection=True,
    export_yup=True,                       # glTF convention; Blender -Y front arrives facing +Z
    export_apply=True,                     # apply modifiers (not the Armature one)
    export_normals=True,
    export_tangents=False,                 # no normal maps in this game
    export_texcoords=False,                # vertex colours only; export_figure/prop turn it on for a textured mesh
    export_materials="EXPORT",
    export_vertex_color="ACTIVE",          # the active Color Attribute, material node or not
    export_all_vertex_colors=False,        # never ship stray colour layers
    export_active_vertex_color_when_no_material=True,
    export_attributes=False,
    export_image_format="WEBP",            # a figure's colour texture ships as WebP (small)
    export_cameras=False,
    export_lights=False,
    export_extras=True,                    # custom properties -> glTF extras (stride, events, budget tags)
    export_shared_accessors=False,
    # Mesh compression, done by Blender itself. The game's GLTFLoader needs
    # loader.setMeshoptDecoder(MeshoptDecoder) (three/examples/jsm/libs/meshopt_decoder.module.js).
    # EXT_ (not KHR_) because three.js 0.170 reads EXT_meshopt_compression.
    export_meshopt_compression_enable=True,
    export_meshopt_extension="EXT_meshopt_compression",
    export_draco_mesh_compression_enable=False,  # Draco slows skinned-model loading on phones
    export_use_gltfpack=False,
)

# Investigators and monsters: one rig, one skinned body, an optional shadow stand-in, named clips.
FIGURE = dict(
    COMMON,
    export_skins=True,
    export_influence_nb=4,                 # the game's GPU skinning takes 4
    export_all_influences=False,
    export_def_bones=True,                 # deform bones only: sockets must have Deform ticked (see CHARACTER_RIGS.md)
    export_leaf_bone=False,
    export_hierarchy_flatten_bones=False,
    export_armature_object_remove=False,   # keep the `rig` node: stride/events live on it
    export_rest_position_armature=True,
    export_morph=False,                    # no shape keys; a jaw is a bone
    export_animations=True,
    export_animation_mode="ACTIONS",       # one glTF animation per Action (= per clip)
    export_anim_single_armature=True,      # every Action bound to the rig, not only the active one
    export_force_sampling=True,
    export_frame_step=1,
    export_frame_range=False,
    export_anim_slide_to_zero=True,        # every clip starts at 0 s, so loops line up
    export_negative_frame="SLIDE",
    export_optimize_animation_size=True,
    export_optimize_animation_keep_anim_armature=True,
    export_reset_pose_bones=True,          # clips that don't key a bone get the rest pose, not a leftover
    export_bake_animation=False,
    export_sampling_interpolation_fallback="LINEAR",
)

# Static props and premade buildings: no rig, no animation.
PROP = dict(
    COMMON,
    export_skins=False,
    export_animations=False,
    export_morph=False,
)


def _settings(kind):
    return {"figure": FIGURE, "prop": PROP}[kind]


def textured(objects=None):
    """Does any of these meshes (default: the selection) take its colour from an image texture?"""
    objects = objects if objects is not None else bpy.context.selected_objects
    for ob in objects:
        if ob.type != "MESH" or not ob.data.uv_layers:
            continue
        for m in ob.data.materials:
            if m and m.node_tree and any(n.type == "TEX_IMAGE" and n.image for n in m.node_tree.nodes):
                return True
    return False


def export_figure(filepath, **overrides):
    # A textured figure needs its UVs exported (an untextured one ships none).
    return bpy.ops.export_scene.gltf(filepath=filepath, **{**FIGURE, "export_texcoords": textured(), **overrides})


def export_prop(filepath, **overrides):
    return bpy.ops.export_scene.gltf(filepath=filepath, **{**PROP, "export_texcoords": textured(), **overrides})


def add_collection_exporter(collection, filepath, kind="figure"):
    """Attach a glTF Collection Exporter with these settings, so File > Export All
    (or the collection's Export button) re-exports it in one click."""
    with bpy.context.temp_override(collection=collection):
        bpy.ops.collection.exporter_add(name="IO_FH_gltf2")
    exporter = collection.exporters[-1]
    props = exporter.export_properties
    props.filepath = filepath
    for key, value in _settings(kind).items():
        if key == "use_selection":          # a collection exporter exports its collection
            continue
        setattr(props, key, value)
    props.export_texcoords = textured(list(collection.all_objects))   # UVs for a textured figure
    return exporter
