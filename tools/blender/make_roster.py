"""Midnight Shift: the investigator roster (Blender 5.3): thirty more investigators, each described in a few
lines and built by wardrobe.py on the shared rig (investigator_kit.py), textured, with the clip set for their
movement style (make_test_anims.py): "tactical" for law enforcement and the military, otherwise "male" or
"female".

  blender --background --factory-startup --python make_roster.py -- [--who vance,rostova,...]

Each writes tools/blender/models/investigator_<id>.blend and public/models/investigators/<id>.glb.
"""

import argparse
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import investigator_kit as K  # noqa: E402
import wardrobe as WD  # noqa: E402

# ------------------------------------------------------------------------------------------------
# Shared colours
# ------------------------------------------------------------------------------------------------
WHITE_SHIRT = ("solid", "#ece9e2", 0.03)
WOODLAND = ("woodland", ["#6f7552", "#3f4a2c", "#5f4a32", "#1c1c18"])
WOODLAND_FADED = ("woodland", ["#8a8c6e", "#5c6448", "#7a6650", "#3a3a34"])
CHOCCHIP = ("chocchip", "#c9b38a", ["#9a7a52", "#7a5a3a"], ["#1a1612", "#f0ece2"])

ROSTER = {}


def person(id_, name, height, style, **d):
    d["name"] = name
    ROSTER[id_] = (height, style, d)


# ================================================================================================
# Law enforcement & military (tactical movement)
# ================================================================================================

person("vance", "Detective Marcus Vance", 1.81, "tactical",
       sex="m", build="average", skin="#b98a66",
       face=dict(shape=dict(nose=1.25, cheek=1.6, jaw=1.15, chin=1.05), iris="#3e2414", brow="#16100c",
                 marks=[("circles", 0.6), ("crooked",), ("mustache", "trim"), ("lines", 0.35)]),
       hair=dict(style="short", colour="#17110e", lift=0.014, side=0.005, back=0.005, front=0.007, fade=1.735,
                 fade_col="#6a4a36", part=38, length=6, count=900),
       torso=dict(pattern=("solid", "#a8966f", 0.05), open=True, tucked=False, ease=0.03, flare=0.05,
                  under=("solid", "#38383c", 0.04), edge="#8a7a58", neck=None,
                  collar=dict(colour="#9a8862", rows=[(1.45, 0.14, 0.106), (1.52, 0.115, 0.09), (1.575, 0.09, 0.078)],
                              lo=40, hi=320, step=20, th=0.02),
                  decals=[("vneck", 1.3, 9, WHITE_SHIRT), ("tie", 1.44, 1.2, "#6a2234", "#c8a040", True),
                          ("collar_points", "#ece9e2", 9, 1.47, 0.025)]),
       skirt=dict(pattern=("solid", "#a8966f", 0.05), top=0.8, hem=0.5, flare=0.14, open=26, ease=0.03, rings=4),
       sleeves=dict(pattern=("solid", "#a8966f", 0.05), fit=0.024, cuff="#ece9e2"),
       legs=dict(pattern=("solid", "#38383c", 0.04), fit="straight", decals=[("crease",), ("bunch",)]),
       shoes=dict(kind="dress", colour="#1c1816", detail="laces brogue shine scuff", eyelets=3),
       extras=[dict(kind="belt", colour="#151313", z=0.985, buckle="#a8a8a8", under=True,
                    gear=[(16, "pager", "#b8bcc0")])])


NAVY_UNI = ("solid", "#1c2433", 0.04)
person("rostova", "Officer Elena Rostova", 1.70, "tactical",
       sex="f", build="athletic", skin="#f1d2bd",
       face=dict(shape=dict(jaw=1.45, chin=1.2, cheek=1.1, nose=0.95), iris="#8a949a", brow="#6a5232", brow_z=1.698,
                 freckles="#c99a7a", lip="#c88078", marks=[("frown",)]),
       hair=dict(style="sleek", open="sleek", colour="#9a7a4a", lift=0.01, side=0.008, back=0.01, front=0.008,
                 bottom=1.6, angle=80, shine=True, bun=[(0, 0.075, 1.8, 0.04)], scrunchie="#111111"),
       torso=dict(pattern=NAVY_UNI, tucked=True, ease=0.006,
                  decals=[("buttons", 0, 1.0, 1.42, 6, "#2a3244", 1.3), ("zip", 0, 0.99, 1.45, "#141a26"),
                          ("box", 34, 1.33, 28, 0.06, "#18202e", 1.0, "#0e121a"),
                          ("box", -34, 1.33, 28, 0.06, "#18202e", 1.0, "#0e121a"),
                          ("shield", 34, 1.355, 5, "#d8c070"), ("box", -34, 1.38, 18, 0.012, "#d8d4c8"),
                          ("collar_points", "#1c2433", 15, 1.49, 0.035)]),
       sleeves=dict(pattern=NAVY_UNI, fit=0.008, cuff="#141a26", decals=[("patch", 0.15, 7, "#c8b060", "#1c2433")]),
       legs=dict(pattern=NAVY_UNI, fit="straight", decals=[("crease",), ("seam", 1.0)]),
       shoes=dict(kind="boot", colour="#121214", detail="laces shine", eyelets=5),
       extras=[dict(kind="belt", colour="#141212", z=0.985, width=0.05, buckle="#c0c0c0",
                    gear=[(-100, "radio", "#161616"), (115, "light", "#202024"), (-128, "holster", "#141414"),
                          (170, "cuffs", "#1a1a1a"), (50, "pouch", "#141414"), (-55, "mag", "#141414")])])

person("miller", "Sergeant Major Arthur Miller", 1.80, "tactical",
       sex="m", build="stocky", skin="#c28c68",
       face=dict(shape=dict(jaw=1.2, chin=1.1, cheek=1.0, nose=1.15), iris="#5a6a6a", brow="#7a7470",
                 marks=[("sunspots",), ("lines", 0.65), ("crows", 0.6), ("ruddy", 0.15), ("mustache", "walrus", "#8a8478")]),
       hair=dict(style="short", colour="#5c5652", lift=0.008, side=0.004, back=0.005, fade=1.7, grey=0.8,
                 fade_col="#a07a60", cut_above=1.74),
       hat=dict(kind="patrol", colour="#4f5536", worn=True),
       glasses=dict(kind="aviator", colour="#c8a040"),
       torso=dict(pattern=WOODLAND_FADED, tucked=False, ease=0.014,
                  decals=[("box", 30, 1.3, 30, 0.08, WOODLAND_FADED, 1.0, "#3a3e2c"),
                          ("box", -30, 1.3, 30, 0.08, WOODLAND_FADED, 1.0, "#3a3e2c"),
                          ("box", 32, 0.9, 32, 0.09, WOODLAND_FADED, 1.0, "#3a3e2c"),
                          ("box", -32, 0.9, 32, 0.09, WOODLAND_FADED, 1.0, "#3a3e2c"),
                          ("box", -30, 1.365, 26, 0.014, "#5a5e44"), ("text", -30, 1.365, "MILLER", 0.9, "#141414"),
                          ("box", 30, 1.365, 26, 0.014, "#5a5e44"), ("text", 30, 1.365, "US ARMY", 0.8, "#141414"),
                          ("buttons", 0, 0.82, 1.42, 7, "#2a2a22", 1.2), ("collar_points", "#6a6c52", 17, 1.49, 0.04)]),
       sleeves=dict(pattern=WOODLAND_FADED, length="rolled", roll=0.012, fit=0.014, hem="#9a9a80", hair=True),
       legs=dict(pattern=WOODLAND_FADED, fit="loose", tucked=True, decals=[("cargo",)]),
       shoes=dict(kind="combat", colour="#161414", shaft_col="#3e4430", detail="laces cross", eyelets=8,
                  sole="#0e0e0e"))

person("chen", "Special Agent David Chen", 1.75, "tactical",
       sex="m", build="lean", skin="#e2b892",
       face=dict(shape=dict(jaw=0.9, chin=1.0, cheek=1.05, nose=0.9), width=0.97, iris="#2a1a10", brow="#120e0c",
                 eye_h=0.0046, marks=[("frown",)]),
       hair=dict(style="short", colour="#0f0d0d", lift=0.024, side=0.01, back=0.008, front=0.014, part=40, shine=True,
                 fade=1.66, fade_col="#3a2e28", angle=70),
       torso=dict(pattern=("nylon", "#1d2a45"), open=True, tucked=False, ease=0.022, edge="#152036",
                  under=WHITE_SHIRT, collar=dict(colour="#1d2a45", lo=45, hi=315),
                  decals=[("collar_points", "#ece9e2", 10, 1.47, 0.03), ("buttons", 0, 1.05, 1.42, 5, "#cfcac0", 1.0),
                          ("text", 180, 1.3, "FBI", 7, "#e8c030"), ("text", 45, 1.33, "FBI", 1.4, "#e8c030"),
                          ("band", 0.775, 0.81, "#152036"), ("zip", 24, 0.8, 1.45, "#9a9a9a"), ("zip", -24, 0.8, 1.45, "#9a9a9a")]),
       sleeves=dict(pattern=("nylon", "#1d2a45"), fit=0.02, cuff="#152036", cuff_band="#152036"),
       legs=dict(pattern=("solid", "#c2ae86", 0.03), fit="straight", decals=[("pleats",), ("crease",), ("bunch",)]),
       shoes=dict(kind="loafer", colour="#5a3a22", detail="moc shine", sole="#2a1a10"),
       extras=[dict(kind="belt", colour="#3a2416", z=0.985, buckle="#b8a060", under=True)])

person("tjenkins", "Corporal Tanya Jenkins", 1.66, "tactical",
       sex="f", build="average", skin="#5e3a26",
       face=dict(shape=dict(cheek=1.35, chin=0.8, jaw=0.9, lips=1.6, nose=1.05), width=1.03, iris="#2a1a10",
                 brow="#140c08", lip="#4e2a22", marks=[("scar_brow", 1)]),
       hair=dict(style="sleek", open="sleek", colour="#16100c", lift=0.01, side=0.012, back=0.014, bottom=1.6,
                 curl=1.5, cut_above=1.73, braids=dict(n=12, length=0.13, lo=70, hi=290)),
       hat=dict(kind="patrol", colour="#c4ad84", pattern=CHOCCHIP),
       glasses=dict(kind="bcg", colour="#161414"),
       torso=dict(pattern=("solid", "#4e5236", 0.06), tucked=False, ease=0.01, bulk=0.03,
                  collar=dict(colour="#4e5236", rows=[(1.45, 0.15, 0.11), (1.53, 0.12, 0.095)], lo=30, hi=330, step=20, th=0.025),
                  decals=[("band", 0.775, 0.86, CHOCCHIP), ("line", 0, 0.88, 0, 1.44, 2.0, "#383a26"),
                          ("box", 30, 1.06, 30, 0.07, "#454a30", 1.0, "#30321f"),
                          ("box", -30, 1.06, 30, 0.07, "#454a30", 1.0, "#30321f")]),
       sleeves=dict(pattern=CHOCCHIP, fit=0.014, cuff="#8a7a5a"),
       legs=dict(pattern=CHOCCHIP, fit="loose", tucked=True, decals=[("cargo",)]),
       shoes=dict(kind="combat", colour="#b49a70", detail="laces suede", eyelets=8, sole="#6a5a40"),
       extras=[dict(kind="vest_gear", items=[(22, 1.2, (0.05, 0.03, 0.06), "#45492f"), (-22, 1.2, (0.05, 0.03, 0.06), "#45492f")])])

person("hawkins", "Deputy Carl Hawkins", 1.78, "tactical",
       sex="m", build="heavy", skin="#e2b49a",
       face=dict(shape=dict(nose=1.45, jaw=1.1, chin=0.9, cheek=0.9), width=1.04, iris="#8ab0c8", brow="#9a7a52",
                 marks=[("ruddy", 0.4), ("capillaries",), ("jowls", 0.3), ("circles", 0.3)]),
       hair=dict(style="short", open="receding", colour="#9a7a52", lift=0.008, side=0.006, back=0.007, thin=0.7, part=55,
                 fade=1.66, fade_col="#b89474"),
       glasses=dict(kind="thick", colour="#5a3a1e"),
       torso=dict(pattern=("solid", "#c8b48a", 0.04), tucked=True, ease=0.008, neck_r=0.06,
                  lower=("solid", "#4a3626", 0.04),
                  decals=[("buttons", 0, 1.0, 1.42, 6, "#a8946a", 1.3),
                          ("box", 32, 1.31, 28, 0.06, "#bca880", 1.0, "#9a8862"),
                          ("box", -32, 1.31, 28, 0.06, "#bca880", 1.0, "#9a8862"),
                          ("star", 32, 1.345, 6, "#d8dce0"), ("box", -32, 1.37, 18, 0.012, "#2a2a2a"),
                          ("stain", 90, 1.32, 14, 0.07, "#8a7650", 0.45), ("stain", -90, 1.32, 14, 0.07, "#8a7650", 0.45),
                          ("collar_points", "#c8b48a", 16, 1.49, 0.04)]),
       sleeves=dict(pattern=("solid", "#c8b48a", 0.04), length="short", fit=0.014, hair=True,
                    decals=[("patch", 0.25, 6, "#5a4028", "#d8b860")]),
       legs=dict(pattern=("solid", "#4a3626", 0.04), fit="straight", decals=[("stripe", "#c8a040", 2.0), ("crease",)]),
       shoes=dict(kind="cowboy", colour="#6a4428", detail="stitch scuff", stitch="#c8a070"),
       extras=[dict(kind="belt", colour="#3a2618", z=0.985, width=0.045, buckle="#c0b080",
                    gear=[(-110, "holster", "#2a1a10"), (165, "cuffs", "#2a1a10"), (60, "pouch", "#2a1a10")])])

SWAT = ("solid", "#1c1c1f", 0.05)
person("oconnor", "SWAT Operator Liam O'Connor", 1.86, "tactical",
       sex="m", build="broad", skin="#e8b898",
       face=dict(shape=dict(jaw=1.55, chin=1.25, cheek=1.1, brow=1.4, nose=1.1), width=1.05, iris="#4a7a4a",
                 brow="#5a3420", eye_h=0.0048, stubble="#5a3e2a", marks=[("frown",)]),
       hair=dict(style="short", colour="#7a4a2a", lift=0.004, side=0.003, back=0.004, fade=1.7, fade_col="#c08a70",
                 cut_above=1.745),
       hat=dict(kind="beanie", colour="#151517", dz=0.008),
       torso=dict(pattern=("solid", "#141416", 0.08), tucked=False, ease=0.01, bulk=0.042, neck_r=0.064,
                  collar=dict(colour="#141416", rows=[(1.45, 0.15, 0.11), (1.52, 0.12, 0.096)], lo=40, hi=320, th=0.02),
                  decals=[("band", 0.775, 0.88, SWAT), ("text", 180, 1.27, "SWAT", 3.6, "#d8d8d8"),
                          ("box", 0, 1.32, 30, 0.035, "#26262a", 1.0, "#0c0c0e"),
                          ("text", 0, 1.32, "POLICE", 1.3, "#d8d8d8")]),
       sleeves=dict(pattern=SWAT, fit=0.016, cuff="#141416"),
       hands=dict(glove="#141210", fingerless=True),
       legs=dict(pattern=SWAT, fit="loose", tucked=True, decals=[("cargo",), ("kneepad", "#0e0e10")]),
       shoes=dict(kind="combat", colour="#121212", detail="laces cross", eyelets=8),
       extras=[dict(kind="vest_gear", items=[(-14, 1.1, (0.045, 0.03, 0.07), "#1a1a1c"), (0, 1.1, (0.045, 0.03, 0.07), "#1a1a1c"),
                                             (14, 1.1, (0.045, 0.03, 0.07), "#1a1a1c"), (34, 1.24, (0.05, 0.03, 0.08), "#1a1a1c"),
                                             (-34, 1.24, (0.05, 0.03, 0.06), "#1a1a1c")]),
               dict(kind="belt", colour="#101010", z=0.97, width=0.05, buckle="#3a3a3a",
                    gear=[(-105, "holster", "#101010"), (110, "pouch", "#101010"), (160, "radio", "#141414")]),
               dict(kind="box", at=(0.072, -0.03, 0.5), normal=(0, -1, 0), size=(0.075, 0.02, 0.08), colour="#101012", tag="leg_L"),
               dict(kind="box", at=(-0.072, -0.03, 0.5), normal=(0, -1, 0), size=(0.075, 0.02, 0.08), colour="#101012", tag="leg_R")])

WHITES = ("solid", "#f2f0ea", 0.025)
person("jpark", "Lieutenant Sarah Jenkins-Park", 1.68, "tactical",
       sex="f", build="slim", skin="#e8c0a0",
       face=dict(shape=dict(chin=0.7, jaw=0.65, cheek=1.55, nose=0.85), iris="#2a1a12", brow="#14100e", lip="#7a4a3c",
                 marks=[("contour", 0.35)]),
       hair=dict(style="sleek", open="sleek", colour="#0e0c0c", lift=0.012, side=0.01, back=0.014, bottom=1.6, angle=80,
                 shine=True, back_curtain=dict(bottom=1.47, rows=4, lo=118, hi=242, rag=0.4),
                 clips=[dict(at=(0.074, -0.03, 1.735), size=(0.022, 0.008, 0.01), colour="#6a3a18"),
                        dict(at=(-0.074, -0.03, 1.735), size=(0.022, 0.008, 0.01), colour="#6a3a18")]),
       torso=dict(pattern=WHITES, tucked=True, ease=0.006, lower=WHITES,
                  decals=[("buttons", 0, 1.0, 1.42, 6, "#d8c070", 1.4),
                          ("box", 30, 1.33, 26, 0.055, "#ecebe4", 1.0, "#d8d6cc"),
                          ("box", -30, 1.33, 26, 0.055, "#ecebe4", 1.0, "#d8d6cc"),
                          ("box", 28, 1.385, 6, 0.01, "#2a5aa0"), ("box", 33, 1.385, 6, 0.01, "#c03030"),
                          ("box", 38, 1.385, 6, 0.01, "#e0c040"), ("box", -30, 1.385, 16, 0.011, "#1a1a1a"),
                          ("collar_points", "#f2f0ea", 16, 1.49, 0.04)]),
       sleeves=dict(pattern=WHITES, length="short", fit=0.012),
       legs=dict(pattern=WHITES, fit="straight", decals=[("crease",)]),
       shoes=dict(kind="dress", colour="#f4f2ec", detail="shine", sole="#e0ddd4", welt="#e8e6de"),
       extras=[dict(kind="boards", colour="#121212", stripe="#d8b040"),
               dict(kind="belt", colour="#f0eee8", z=0.985, width=0.03, buckle="#d8b040"),
               dict(kind="held_cap", crown="#f6f5f0", band="#141414", visor="#0e0e0e", badge="#d8b040")])

GREY_UNI = ("solid", "#6a7078", 0.035)
person("castellano", "State Trooper Ray Castellano", 1.83, "tactical",
       sex="m", build="athletic", skin="#c8986a",
       face=dict(shape=dict(nose=1.25, jaw=1.2, chin=1.1, cheek=1.1), iris="#2a1a10", brow="#120e0c",
                 brow_w=(4.0, 3.6, 3.0, 2.0), marks=[("unibrow",), ("goatee", "#141010")]),
       hair=dict(style="short", colour="#141010", lift=0.008, side=0.005, back=0.006, fade=1.69, fade_col="#6a4a32",
                 cut_above=1.735),
       hat=dict(kind="campaign", colour="#8a7452", brim=0.11),
       glasses=dict(kind="aviator", colour="#b8bcc0", lens="#c8ced6", perch=True, perch_dz=0.036),
       torso=dict(pattern=GREY_UNI, tucked=True, ease=0.006,
                  decals=[("buttons", 0, 1.0, 1.4, 5, "#8a9098", 1.3), ("tie", 1.47, 1.12, "#1e2640"),
                          ("box", 32, 1.32, 26, 0.06, "#646a72", 1.0, "#50565e"),
                          ("box", -32, 1.32, 26, 0.06, "#646a72", 1.0, "#50565e"),
                          ("shield", 32, 1.36, 5, "#d8c070"), ("box", -32, 1.37, 18, 0.012, "#d8d4c8"),
                          ("collar_points", "#6a7078", 15, 1.49, 0.04)]),
       sleeves=dict(pattern=GREY_UNI, fit=0.01, cuff="#50565e", decals=[("patch", 0.15, 7, "#1e2a50", "#d8c070")]),
       legs=dict(pattern=GREY_UNI, fit="straight", decals=[("stripe", "#1e2640", 1.6)]),
       shoes=dict(kind="riding", colour="#0e0e10", detail="shine", sole="#0a0a0a"),
       extras=[dict(kind="belt", colour="#121212", z=0.985, width=0.045, buckle="#c0c0c0",
                    gear=[(-110, "holster", "#101010"), (165, "cuffs", "#141414"), (100, "mag", "#141414")])])

person("washington", "Military Police Specialist Andre Washington", 1.84, "tactical",
       sex="m", build="athletic", skin="#4e3020",
       face=dict(shape=dict(cheek=1.45, jaw=1.25, chin=1.05, lips=1.3), iris="#24140c", brow="#0e0a08",
                 lip="#4a2a20", mouth_deg=18, marks=[("smile",)]),
       hair=dict(style="short", colour="#0e0a08", lift=0.006, side=0.003, back=0.004, fade=1.72, fade_col="#3a2418",
                 cut_above=1.7),
       hat=dict(kind="helmet", colour="#0c0c0e", text="MP", text_col="#f2f2f2"),
       torso=dict(pattern=WOODLAND, tucked=False, ease=0.012,
                  decals=[("box", 30, 1.3, 30, 0.08, WOODLAND, 1.0, "#26281c"),
                          ("box", -30, 1.3, 30, 0.08, WOODLAND, 1.0, "#26281c"),
                          ("box", -30, 1.365, 26, 0.014, "#5a5e44"), ("text", -30, 1.365, "WASHINGTON", 0.6, "#141414"),
                          ("buttons", 0, 0.82, 1.42, 7, "#2a2a22", 1.2), ("collar_points", "#4a5036", 17, 1.49, 0.04)]),
       sleeves=dict(pattern=WOODLAND, fit=0.014, cuff="#2a2e1e"),
       legs=dict(pattern=WOODLAND, fit="loose", tucked=True, decals=[("cargo",)]),
       shoes=dict(kind="combat", colour="#0e0e10", detail="laces cross shine", eyelets=8),
       extras=[dict(kind="armband", colour="#f4f4f2", at=0.3, len=0.22),
               dict(kind="belt", colour="#f2f2ee", z=0.93, width=0.05, buckle="#d8d8d8", out=0.012,
                    gear=[(-110, "holster", "#f0f0ec"), (60, "pouch", "#f0f0ec"), (-60, "pouch", "#f0f0ec")])])

# ================================================================================================
# Middle-aged civilians
# ================================================================================================

person("linda", "Linda Henderson", 1.63, "female",
       sex="f", build="curvy", skin="#f0c8ac",
       face=dict(shape=dict(cheek=1.2, chin=0.8, jaw=0.85, nose=0.9), width=1.03, iris="#8a7040", brow="#a08050",
                 lip="#d88a9a", blush="#e8a0a0", marks=[("crows", 0.5), ("eyeshadow", "#a8b8d0", 0.45), ("gloss",)]),
       hair=dict(style="bob", open="bob", colour="#d8b878", lift=0.05, side=0.04, back=0.045, front=0.035, bottom=1.53,
                 curls=0.016, curl=1.8, count=1500, length=7, width=1.7, flare=0.01,
                 fringe=dict(top=1.8, bottom=1.745, out=0.006, deg=50, drop=0.015)),
       torso=dict(pattern=("nylon", "#7cc8c0"), tucked=False, ease=0.02,
                  decals=[("vneck", 1.33, 11, ("solid", "#f4f2ec", 0.03)), ("zip", 0, 0.8, 1.33, "#e8e8e8"),
                          ("band", 0.775, 0.81, "#5aa8a0"), ("line", 60, 1.45, 85, 0.8, 3, "#f4f2ec"),
                          ("line", -60, 1.45, -85, 0.8, 3, "#f4f2ec")]),
       sleeves=dict(pattern=("nylon", "#7cc8c0"), fit=0.018, cuff="#5aa8a0", cuff_band="#5aa8a0",
                    decals=[("stripe", "#f4f2ec", 2.5)]),
       legs=dict(pattern=("acid", "#7a9ac0", "#c8d8e8"), fit="tapered", decals=[("seam",)]),
       shoes=dict(kind="sneaker", colour="#f2f0ea", sole="#e8e4da", welt="#d8d4ca", detail="laces", lace="#f8f8f4",
                  accent="#3a6ac0"),
       extras=[dict(kind="studs", colour="#e8d8a0")])

PLAID_BUFFALO = ("plaid", "#a8221c", [(0, 15, "#161313", 0.92)], 30)
person("kowalski", "Bob Kowalski", 1.78, "male",
       sex="m", build="heavy", skin="#e8b89a",
       face=dict(shape=dict(nose=1.6, jaw=1.15, chin=0.85, cheek=0.95), width=1.06, iris="#5a6a7a", brow="#8a8680",
                 brow_w=(4.4, 4.0, 3.4, 2.6), marks=[("capillaries",), ("ruddy", 0.25), ("jowls", 0.45), ("lines", 0.4)]),
       hair=dict(style="short", open="receding", colour="#9a9690", lift=0.01, side=0.007, back=0.008, angle=70,
                 shine=True, grey=0.4, grey_col="#c8c4bc"),
       torso=dict(pattern=PLAID_BUFFALO, tucked=True, ease=0.01, waist=1.02, neck_r=0.066,
                  decals=[("buttons", 0, 1.03, 1.42, 6, "#e0d8c8", 1.3), ("collar_points", "#8a1a16", 16, 1.49, 0.04),
                          ("box", 30, 1.3, 26, 0.055, PLAID_BUFFALO, 1.0, "#5a1210")]),
       sleeves=dict(pattern=PLAID_BUFFALO, fit=0.016, cuff="#6a1410"),
       legs=dict(pattern=("denim", "#2c3a58", "#4a5a7a"), fit="straight", decals=[("seam",)]),
       shoes=dict(kind="boot", colour="#6a4a2a", detail="laces scuff padded", lace="#3a2414", sole="#2a1a10"),
       extras=[dict(kind="belt", colour="#5a3a22", z=1.01, width=0.045, buckle="#b89a50")])

person("thorne", "Dr. Aris Thorne", 1.82, "male",
       sex="m", build="slim", skin="#e6c0a2",
       face=dict(shape=dict(cheek=1.55, jaw=0.85, chin=0.95, nose=1.15), width=0.95, iris="#4a3a2a", brow="#3a322c",
                 marks=[("circles", 0.35), ("beard", "#4a4038", "#b8b4ac")]),
       hair=dict(style="sleek", open="sleek", colour="#2a2420", lift=0.008, side=0.007, back=0.009, angle=80, thin=0.35,
                 grey=0.25, ponytail=dict(low=True)),
       glasses=dict(kind="round", colour="#b0a890"),
       torso=dict(pattern=("cord", "#6a4a30"), open=True, tucked=False, ease=0.02, edge="#5a3e28",
                  under=("rib", "#8a8a8c"), neck="#8a8a8c",
                  collar=dict(colour="#6a4a30", rows=[(1.45, 0.13, 0.1), (1.52, 0.1, 0.085)], lo=45, hi=315),
                  decals=[("band", 0.775, 0.8, "#5a3e28"), ("box", -40, 0.92, 26, 0.06, ("cord", "#644630"), 1.0, "#4a321e"),
                          ("box", 40, 0.92, 26, 0.06, ("cord", "#644630"), 1.0, "#4a321e")]),
       sleeves=dict(pattern=("cord", "#6a4a30"), fit=0.016, cuff="#8a8a8c",
                    decals=[("band", 0.42, 0.56, "#4a3a2c")]),
       legs=dict(pattern=("solid", "#7a7650", 0.04), fit="straight", decals=[("pleats",), ("crease",)]),
       shoes=dict(kind="sandal", colour="#6a4a30", sock="#8a8680", sock_h=0.14, detail="sock_upper", sole="#3a2a1c"))

GEO = ("geo", ["#5a2878", "#c0307a", "#2a1a3a", "#e0a0d0", "#8a4ab0"])
person("bmorales", "Brenda Morales", 1.62, "female",
       sex="f", build="curvy", skin="#c99a74",
       face=dict(shape=dict(cheek=1.2, chin=0.85, lips=1.3), iris="#24140c", brow="#1a100c", lip="#7a2040",
                 brow_w=(1.5, 1.4, 1.2, 0.9), brow_z=1.697, marks=[("liner", "#0e0a0a"), ("eyeshadow", "#6a3a6a", 0.4)]),
       hair=dict(style="bob", open="bob", colour="#3a2418", lift=0.05, side=0.042, back=0.05, front=0.035, bottom=1.51,
                 curls=0.018, curl=1.9, count=1600, length=7, width=1.7, flare=0.012,
                 clips=[dict(at=(-0.1, 0.03, 1.77), size=(0.05, 0.03, 0.035), colour="#c03080")]),
       torso=dict(pattern=GEO, tucked=True, ease=0.03, flare=0.0, lower=("solid", "#151417", 0.03), waist=1.03),
       sleeves=dict(pattern=GEO, fit=0.028, cuff="#2a1a3a", cuff_band="#2a1a3a"),
       legs=dict(pattern=("solid", "#151417", 0.03), fit="tight", decals=[("seam", 1.0, "#2a2a2e")]),
       shoes=dict(kind="flat", colour="#1a1818", detail="suede", sole="#0e0e0e"),
       extras=[dict(kind="hoops", colour="#e2b23c", r=0.022, th=0.006)])

person("takahashi", "Ken Takahashi", 1.72, "male",
       sex="m", build="average", skin="#dcb08a",
       face=dict(shape=dict(jaw=1.35, chin=1.05, cheek=1.1, nose=0.95), width=1.03, iris="#2a1a10", brow="#141010",
                 eye_h=0.005, marks=[("acne",), ("circles", 0.35)]),
       hair=dict(style="short", colour="#141210", lift=0.016, side=0.008, back=0.008, front=0.012, part=40, shine=True,
                 temples="#a8a8a8", fade=1.66, fade_col="#4a3a30"),
       glasses=dict(kind="rect", colour="#b8bcc0"),
       torso=dict(pattern=WHITE_SHIRT, tucked=True, ease=0.018, lower=("solid", "#6a6a6e", 0.04),
                  decals=[("buttons", 0, 1.0, 1.42, 6, "#d8d4cc", 1.2), ("box", 30, 1.31, 22, 0.055, "#e2dfd8", 1.0, "#cfcac0"),
                          ("box", 30, 1.31, 14, 0.04, "#f4f4f4", 1.0, "#a8a8a8"),
                          ("line", 26, 1.31, 26, 1.345, 1.5, "#2a3ab0"), ("line", 30, 1.31, 30, 1.35, 1.5, "#c02020"),
                          ("line", 34, 1.31, 34, 1.34, 1.5, "#141414"),
                          ("tie", 1.47, 1.04, "#2a4a7a", "#c8b060"), ("collar_points", "#ece9e2", 15, 1.49, 0.04)]),
       sleeves=dict(pattern=WHITE_SHIRT, length="short", fit=0.022),
       legs=dict(pattern=("solid", "#6a6a6e", 0.04), fit="straight", decals=[("pleats",), ("crease",)]),
       shoes=dict(kind="dress", colour="#121212", detail="laces shine", eyelets=3),
       extras=[dict(kind="belt", colour="#141212", z=0.985, buckle="#b8b8b8"),
               dict(kind="watch", colour="#1a1a1a", face="#8a9a88")])

NAVY_BLAZER = ("solid", "#1c2448", 0.03)
person("sterling", "Diane Sterling", 1.70, "female",
       sex="f", build="slim", skin="#f0cdb4",
       face=dict(shape=dict(nose=1.1, cheek=1.45, chin=0.9, jaw=0.85), width=0.95, iris="#5a7a9a", brow="#8a7050",
                 brow_z=1.699, lip="#a85a6a", marks=[("eyeshadow", "#a888a8", 0.55), ("crows", 0.35), ("contour", 0.3)]),
       hair=dict(style="bob", open="bob", colour="#e0c890", lift=0.022, side=0.022, back=0.026, front=0.016, bottom=1.575,
                 angle=80, shine=True, count=900),
       torso=dict(pattern=NAVY_BLAZER, tucked=False, ease=0.012, flare=0.02,
                  decals=[("vneck", 1.2, 13, ("solid", "#f2e8d4", 0.02)),
                          ("buttons", 9, 0.98, 1.16, 3, "#d8b040", 2.3), ("buttons", -9, 0.98, 1.16, 3, "#d8b040", 2.3),
                          ("line", 13, 1.2, 15, 1.48, 1.4, "#121834"), ("line", -13, 1.2, -15, 1.48, 1.4, "#121834"),
                          ("oval", 4, 1.455, 7, 0.016, "#f2e8d4", "#d8cbb0"), ("oval", -4, 1.455, 7, 0.016, "#f2e8d4", "#d8cbb0"),
                          ("line", 1, 1.445, 4, 1.39, 2.4, "#f2e8d4"), ("line", -1, 1.445, -3, 1.39, 2.4, "#f2e8d4"),
                          ("box", 40, 0.9, 24, 0.012, "#121834"), ("box", -40, 0.9, 24, 0.012, "#121834")]),
       skirt=dict(pattern=NAVY_BLAZER, top=0.9, hem=0.47, flare=0.06, pleats=0.008, n=20, rings=4),
       sleeves=dict(pattern=NAVY_BLAZER, fit=0.012, shoulder=0.016, cuff="#121834",
                    decals=[("band", 0.93, 0.96, "#d8b040")]),
       legs=dict(pattern=None, skin_col="#e8c4a8"),
       shoes=dict(kind="pump", colour="#1c2448", detail="shine", sole="#121834"),
       extras=[dict(kind="studs", colour="#f4f0e4")])

person("brooks", "Darnell Brooks", 1.80, "male",
       sex="m", build="stocky", skin="#6a4430",
       face=dict(shape=dict(cheek=1.2, jaw=1.15, chin=1.0, nose=1.2, lips=1.3), width=1.05, iris="#2a180e", brow="#2a2420",
                 lip="#5a3428", marks=[("lines", 0.6), ("crows", 0.4), ("mustache", "trim", "#2e2824"), ("smile",)]),
       hair=dict(style="short", open="horseshoe", colour="#2a2622", lift=0.004, side=0.006, back=0.007, grey=0.5,
                 bottom=1.6, cut_above=1.72),
       hat=dict(kind="trucker", colour="#f0ece2", mesh="#22304a", logo="#c02020", text="PARTS", bill="#22304a"),
       torso=dict(pattern=("solid", "#3a4a66", 0.06), tucked=True, ease=0.012, lower=("solid", "#353535", 0.05),
                  decals=[("buttons", 0, 1.0, 1.42, 6, "#c8ccd4", 1.3),
                          ("oval", 32, 1.335, 26, 0.035, "#f2f0ea", "#c02020"), ("text", 32, 1.335, "DARNELL", 0.7, "#c02020"),
                          ("box", -32, 1.31, 26, 0.055, "#34445e", 1.0, "#2a3850"),
                          ("stain", -20, 1.05, 10, 0.03, "#1a1a1a", 0.3), ("collar_points", "#3a4a66", 16, 1.49, 0.04)]),
       sleeves=dict(pattern=("solid", "#3a4a66", 0.06), length="short", fit=0.016),
       hands=dict(),
       legs=dict(pattern=("solid", "#353535", 0.05), fit="loose",
                 decals=[("crease",), ("stain", 0.28, 0.75, 9, 12, "#141414", 0.5), ("stain", 0.2, 0.5, 7, 9, "#141414", 0.4),
                         ("stain", 0.4, 0.35, 6, 8, "#141414", 0.35)]),
       shoes=dict(kind="boot", colour="#5a3e26", detail="laces scuff padded", lace="#2a1a10", sole="#1a1410"),
       extras=[dict(kind="belt", colour="#1a1612", z=0.985, buckle="#a8a8a8")])

STRIPE_TN = ("stripes", "#f0ece4", "#3a4a8a", 7, 3)
DENIM_JUMPER = ("denim", "#5a78a0", "#8aa2c2")
person("omalley", "Patricia O'Malley", 1.65, "female",
       sex="f", build="average", skin="#f2d0bc",
       face=dict(shape=dict(cheek=1.1, chin=0.9, nose=0.95), iris="#5a8ac0", brow="#a8704a", lip="#c87a72",
                 freckles="#c8906a", blush="#e8a090", marks=[("sunspots",), ("crows", 0.4)]),
       hair=dict(style="pixie", open="pixie", colour="#c88a58", lift=0.024, side=0.014, back=0.012, front=0.016, bottom=1.6,
                 angle=70, count=1000, length=6, fringe=dict(top=1.8, bottom=1.735, out=0.008, deg=50, drop=0.012)),
       torso=dict(pattern=STRIPE_TN, tucked=True, lower=DENIM_JUMPER, waist=1.33, ease=0.008, neck="#f0ece4",
                  panels=[(DENIM_JUMPER, 0.84, 1.33, 120, -120)],
                  decals=[("line", 30, 1.33, 26, 1.48, 4, "#5a78a0"), ("line", -30, 1.33, -26, 1.48, 4, "#5a78a0"),
                          ("buttons", 30, 1.33, 1.33, 1, "#c8c0a0", 2.0), ("buttons", -30, 1.33, 1.33, 1, "#c8c0a0", 2.0),
                          ("box", 0, 1.2, 24, 0.05, DENIM_JUMPER, 1.0, "#4a6890")]),
       skirt=dict(pattern=DENIM_JUMPER, top=0.92, hem=0.4, flare=0.1, rings=4),
       sleeves=dict(pattern=STRIPE_TN, fit=0.01, cuff="#3a4a8a"),
       legs=dict(pattern=None, decals=[("sock", 0.2, "#f6f4ee", True)]),
       shoes=dict(kind="chunky", colour="#f4f2ec", sole="#eceae2", detail="laces panel", accent="#1a3a8a", accent2="#c02030"))

person("pappas", "George Pappas", 1.76, "male",
       sex="m", build="stocky", skin="#d0a07a",
       face=dict(shape=dict(nose=1.55, jaw=1.35, chin=1.1, brow=1.2), width=1.03, iris="#3a2414", brow="#3a3430",
                 eye_h=0.0046, stubble="#4e4844", marks=[("lines", 0.4)]),
       hair=dict(style="short", colour="#4a4440", lift=0.032, side=0.016, back=0.014, front=0.018, curls=0.006, curl=1.2,
                 grey=0.7, count=1200),
       torso=dict(pattern=("linen", "#d8c8a4"), open=True, tucked=False, ease=0.02, edge="#c8b894",
                  under=("rib", "#f0ede6"),
                  under_panels=[(("rib", "#f0ede6"), 0.8, 1.38)],
                  decals=[("vneck", 1.4, 9, "#d0a07a", 1.5), ("box", -36, 1.3, 24, 0.05, ("linen", "#d0c09c"), 1.0, "#b8a884"),
                          ("collar_points", "#d8c8a4", 18, 1.49, 0.045)]),
       sleeves=dict(pattern=("linen", "#d8c8a4"), length="short", fit=0.024, hair=True),
       legs=dict(pattern=("solid", "#b8a07a", 0.04), hem=0.52, fit="loose", decals=[("pleats",), ("sock", 0.33, "#f6f4ee")]),
       shoes=dict(kind="chunky", colour="#f4f2ec", sole="#d8d6d0", detail="laces logo", accent="#8a8a90"))

TERRA = ("linen", "#b8603c")
person("wright", "Cynthia Wright", 1.70, "female",
       sex="f", build="slim", skin="#6a4028",
       face=dict(shape=dict(cheek=1.55, chin=0.95, nose=0.95, lips=1.3), iris="#2a160c", brow="#140c08", lip="#7a4030",
                 marks=[("contour", 0.35), ("lipliner", "#3e2014"), ("gloss",)]),
       hair=dict(style="bob", open="bob", colour="#141010", lift=0.02, side=0.02, back=0.024, front=0.016, bottom=1.5,
                 flare=0.015, angle=80, shine=True, count=900, rag=[0, 0.012, 0.004, 0.014, 0, 0.01, 0.004, 0.012, 0, 0.01, 0]),
       torso=dict(pattern=TERRA, tucked=True, lower=TERRA, ease=0.008,
                  decals=[("vneck", 1.32, 12, "#6a4028"), ("buttons", 0, 0.9, 1.3, 4, "#8a4428", 1.4),
                          ("band", 0.84, 0.88, "#a8532f")]),
       sleeves=dict(length="none"),
       legs=dict(pattern=TERRA, fit="wide", decals=[("crease",)]),
       shoes=dict(kind="mule", colour="#6a4228", detail="suede", sole="#3a2414"),
       extras=[dict(kind="chain", colour="#e2b23c", r=0.058, th=0.0022, z=1.505, tilt=0.35),
               dict(kind="chain", colour="#e2b23c", r=0.07, th=0.0022, z=1.48, tilt=0.5),
               dict(kind="studs", colour="#e2b23c")])

# ================================================================================================
# Twenty-somethings
# ================================================================================================

GREEN_FLANNEL = ("plaid", "#2e4a34", [(0, 9, "#141a16", 0.7), (13, 3, "#6a8a6a", 0.5), (22, 2, "#a8a070", 0.35)], 30)
person("zimmerman", "Tyler Zimmerman", 1.80, "male",
       sex="m", build="slim", skin="#f0d0b8",
       face=dict(shape=dict(jaw=0.85, chin=1.0, cheek=1.0, nose=1.05), width=0.94, iris="#7a7040", brow="#8a7048",
                 eye_h=0.0046, marks=[("wispy", "#a08050"), ("circles", 0.25)]),
       hair=dict(style="long", open="face", colour="#a8905a", lift=0.022, side=0.02, back=0.022, front=0.02, bottom=1.56,
                 part=0, count=1000, rag=[0, -0.02, 0, -0.03, -0.01, -0.02, 0, -0.025, -0.008, -0.02, 0],
                 locks=[((0.07, -0.07, 1.72), 0.014, 0.12, 0.012)]),
       torso=dict(pattern=GREEN_FLANNEL, open=True, tucked=False, ease=0.028, flare=0.02, edge="#1e3022",
                  under=("solid", "#262428", 0.05), collar=dict(colour="#24382a"),
                  decals=[("print", 0, 1.27, ["#c8c0b0", "#262428", "#a83a2a"], 7)]),
       sleeves=dict(pattern=GREEN_FLANNEL, fit=0.024, cuff="#1e3022"),
       legs=dict(pattern=("denim", "#8aa8c8", "#b8cce0"), fit="baggy", decals=[("fray",), ("bunch",), ("fade", "#c8d8e8"),
                                                                            ("seam",)]),
       shoes=dict(kind="hightop", colour="#1a1a1c", sole="#e8e4da", welt="#f0ece4", detail="laces toecap scuff",
                  toe="#ece8de", eyelets=7))

person("maya", "Maya Lin", 1.62, "female",
       sex="f", build="slim", skin="#ecc8a4",
       face=dict(shape=dict(chin=0.9, jaw=0.8, cheek=1.15, nose=0.85), width=0.96, iris="#1e120c", brow="#141010",
                 brow_w=(1.6, 1.5, 1.3, 0.9), lip="#5a3028", eye_h=0.0066),
       hair=dict(style="sleek", open="sleek", colour="#0e0c0c", lift=0.012, side=0.01, back=0.012, bottom=1.6,
                 bun=[(0.065, 0.01, 1.8, 0.036), (-0.065, 0.01, 1.8, 0.036)],
                 locks=[((0.066, -0.066, 1.73), 0.007, 0.1, 0.002)]),
       torso=dict(pattern=("rib", "#f4f2ec"), tucked=True, lower=("denim", "#2a3654", "#44527a"), waist=1.03, ease=0.004,
                  panels=[("#ecc8a4", 1.03, 1.075)], decals=[("band", 1.075, 1.085, "#e6e2da")]),
       sleeves=dict(pattern=("rib", "#f4f2ec"), length="cap", fit=0.006),
       legs=dict(pattern=("denim", "#2a3654", "#44527a"), fit="baggy", decals=[("seam",), ("bunch",)]),
       shoes=dict(kind="platform", colour="#121214", detail="moc shine", sole="#0e0e0e"),
       extras=[dict(kind="choker", colour="#111111"), dict(kind="pack", colour="#141416", w=0.15, h=0.17, depth=0.05, z=1.24)])

TOMMY = ("nylon", "#1c2a52")
person("carter", "DeShawn Carter", 1.83, "male",
       sex="m", build="athletic", skin="#7a4c32",
       face=dict(shape=dict(jaw=1.45, chin=1.15, cheek=1.3, nose=1.05, lips=1.3), iris="#26160c", brow="#120c08",
                 lip="#5a3022", marks=[("mustache", "pencil", "#120c0a"), ("chinstrap", "#120c0a")]),
       hair=dict(style="short", colour="#121010", lift=0.06, side=0.009, back=0.008, front=0.01, flat=0.9, fade=1.725,
                 fade_col="#5a3624", lines=True, curl=1.5, count=1200, length=4),
       torso=dict(pattern=TOMMY, tucked=False, ease=0.032, flare=0.02,
                  panels=[("#c42a2a", 1.17, 1.32), ("#f4f4f2", 1.32, 1.4)],
                  decals=[("zip", 0, 0.78, 1.5, "#e8e8e8"), ("box", 30, 1.37, 8, 0.012, "#c42a2a"),
                          ("box", 30, 1.383, 8, 0.012, "#1c2a52"), ("band", 0.775, 0.81, "#14203e")]),
       sleeves=dict(pattern=TOMMY, fit=0.026, cuff="#14203e", cuff_band="#14203e",
                    decals=[("band", 0.0, 0.3, "#c42a2a"), ("band", 0.3, 0.42, "#f4f4f2")]),
       legs=dict(pattern=("denim", "#6a86ac", "#9ab0cc"), fit="baggy", ease=0.006, decals=[("bunch",), ("fade", "#a8bcd6")]),
       shoes=dict(kind="chunky_high", colour="#f4f4f2", sole="#ececea", welt="#141414", detail="laces panel",
                  accent="#121214", eyelets=7),
       extras=[dict(kind="chain", colour="#e2b23c", r=0.07, th=0.007, z=1.5, tilt=0.35, segs=18)])

FLORAL = ("floral", "#f2e6c8", ["#d84a6a", "#e88aa8", "#6a8ad0", "#f0c040"])
person("beaumont", "Chloe Beaumont", 1.65, "female",
       sex="f", build="slim", skin="#f4d4c0",
       face=dict(shape=dict(chin=0.75, jaw=0.7, cheek=1.25, nose=0.7), iris="#5a7a5a", brow="#b07850", lip="#e08a8a",
                 freckles="#d0946a", blush="#f0a0a0", marks=[("gloss",)]),
       hair=dict(style="long", open="face", colour="#d89a6a", lift=0.015, side=0.016, back=0.018, front=0.014, bottom=1.55,
                 angle=88, back_curtain=dict(bottom=1.2, rows=6),
                 locks=[((0.08, -0.05, 1.62), 0.016, 0.16, 0.012)],
                 clips=[dict(at=(0.06, -0.075, 1.765), size=(0.02, 0.008, 0.014), colour="#f06aa8"),
                        dict(at=(-0.06, -0.075, 1.765), size=(0.02, 0.008, 0.014), colour="#5ab0f0"),
                        dict(at=(0.08, -0.04, 1.75), size=(0.02, 0.008, 0.014), colour="#f0d040"),
                        dict(at=(-0.08, -0.04, 1.75), size=(0.02, 0.008, 0.014), colour="#8ad070")]),
       torso=dict(pattern=("solid", "#f4f2ee", 0.03), tucked=True, lower=FLORAL, waist=1.3, ease=0.006,
                  decals=[("line", 26, 1.3, 26, 1.47, 1.4, "#d84a6a"), ("line", -26, 1.3, -26, 1.47, 1.4, "#d84a6a"),
                          ("band", 1.29, 1.305, "#e8d8b8")]),
       skirt=dict(pattern=FLORAL, top=0.95, hem=0.5, flare=0.14, rings=4),
       sleeves=dict(pattern=("solid", "#f4f2ee", 0.03), length="short", fit=0.01),
       legs=dict(pattern=None, decals=[("anklet", "#d8dce0")]),
       shoes=dict(kind="maryjane", colour="#5a3020", detail="strap shine stitch", stitch="#e0c040", sole="#1a1210"))

BLACK_SHIRT = ("solid", "#18181a", 0.03)
person("jmorales", "Javier Morales", 1.75, "male",
       sex="m", build="lean", skin="#c08a62",
       face=dict(shape=dict(cheek=1.45, jaw=1.15, chin=1.05, nose=1.1), width=0.97, iris="#1e120a", brow="#0e0a08",
                 brow_w=(4.0, 3.6, 3.0, 2.0), marks=[("soul_patch", "#0e0a08")]),
       hair=dict(style="short", colour="#0e0c0c", lift=0.032, side=0.01, back=0.008, front=0.016, curls=0.012, fade=1.68,
                 fade_col="#4a3020", shine=True, count=1200, length=4),
       torso=dict(pattern=BLACK_SHIRT, tucked=False, ease=0.008,
                  decals=[("buttons", 0, 0.82, 1.42, 7, "#e8e4dc", 1.2),
                          ("line", 60, 1.4, 22, 1.33, 1.6, "#d83a1a"), ("line", -60, 1.4, -22, 1.33, 1.6, "#d83a1a"),
                          ("line", 22, 1.33, 8, 1.36, 1.6, "#f0a020"), ("line", -22, 1.33, -8, 1.36, 1.6, "#f0a020"),
                          ("line", 30, 1.37, 18, 1.31, 1.2, "#f0a020"), ("line", -30, 1.37, -18, 1.31, 1.2, "#f0a020"),
                          ("collar_points", "#18181a", 18, 1.49, 0.045)]),
       sleeves=dict(pattern=BLACK_SHIRT, length="short", fit=0.01, hem="#d83a1a"),
       legs=dict(pattern=("solid", "#1c1c1e", 0.04), fit="baggy", decals=[("crease",), ("bunch",), ("chain", "#c8ccd0")]),
       shoes=dict(kind="sneaker", colour="#151517", sole="#f0ece4", welt="#f0ece4", detail="laces wave", accent="#151517"),
       extras=[dict(kind="belt", colour="#141212", z=0.975, buckle="#c0c0c0")])

PLAID_MINI = ("plaid", "#5a1c24", [(0, 6, "#151515", 0.8), (10, 2, "#c0b060", 0.6)], 22)
person("ivanova", "Natasha Ivanova", 1.72, "female",
       sex="f", build="slim", skin="#f4dccc",
       face=dict(shape=dict(cheek=1.65, chin=0.9, jaw=0.85, nose=0.95), width=0.95, iris="#9ac8e8", brow="#5a4a36",
                 lip="#5a1c3a", marks=[("contour", 0.35), ("liner", "#151012")]),
       hair=dict(style="bob", open="bob", colour="#e8dcb0", lift=0.02, side=0.018, back=0.02, front=0.016, bottom=1.57,
                 count=900, rag=[0, -0.03, -0.005, -0.04, -0.01, 0.0, 0.01, -0.005, 0.015, 0.0, 0.02],
                 fringe=dict(top=1.8, bottom=1.72, out=0.008, deg=45, drop=0.02)),
       torso=dict(pattern=("leather", "#151416"), open=True, tucked=False, ease=0.012, edge="#0c0c0e",
                  under=("mesh", "#2a2a2e", "#f4dccc"), inner_deg=10, edge_deg=20,
                  collar=dict(colour="#151416", rows=[(1.45, 0.13, 0.1), (1.52, 0.1, 0.085)], lo=40, hi=320),
                  decals=[("band", 0.775, 0.81, "#0c0c0e"), ("zip", 30, 0.8, 1.3, "#c8ccd0"),
                          ("line", 30, 1.3, 50, 1.44, 1.4, "#c8ccd0"), ("zip", -40, 1.05, 1.2, "#c8ccd0")]),
       skirt=dict(pattern=PLAID_MINI, top=0.92, hem=0.72, flare=0.12, pleats=0.006, n=20, rings=3),
       sleeves=dict(pattern=("leather", "#151416"), fit=0.012, cuff="#0c0c0e"),
       legs=dict(pattern=None, tights=("solid", "#151417", 0.04), decals=[("run",)]),
       shoes=dict(kind="combat", colour="#141414", detail="laces cross stitch shine", stitch="#e0c040", eyelets=8,
                  sole="#121212", welt="#d8b040"))

person("bmiller", "Brandon Miller", 1.85, "male",
       sex="m", build="athletic", skin="#ecc0a0",
       face=dict(shape=dict(jaw=1.4, chin=1.15, cheek=1.1), iris="#4a8ad0", brow="#4a2e1a", mouth_deg=19,
                 marks=[("smile",)]),
       hair=dict(style="short", colour="#5a3a22", lift=0.02, side=0.008, back=0.008, front=0.012, fade=1.68,
                 fade_col="#8a6a50", count=1000, length=5,
                 fringe=dict(top=1.8, bottom=1.755, out=0.018, lift=0.022, deg=40, drop=-0.004)),
       torso=dict(pattern=("check", "#a8c4e0", "#d8e6f2", 5), tucked=True, ease=0.02, lower=("solid", "#c2ad84", 0.04),
                  decals=[("buttons", 0, 1.0, 1.44, 6, "#f4f4f4", 1.2), ("box", 30, 1.3, 22, 0.05, "#a0bcd8", 1.0, "#8aa6c4"),
                          ("collar_points", "#b4cce4", 15, 1.49, 0.04), ("buttons", 15, 1.47, 1.47, 1, "#f4f4f4", 1.0),
                          ("buttons", -15, 1.47, 1.47, 1, "#f4f4f4", 1.0)]),
       sleeves=dict(pattern=("check", "#a8c4e0", "#d8e6f2", 5), length="pushed", roll=0.012, fit=0.02, hair=True),
       legs=dict(pattern=("solid", "#c2ad84", 0.04), hem=0.53, fit="loose", decals=[("pleats",), ("cargo", 0.74, 0.6)]),
       shoes=dict(kind="boat", colour="#7a4a2a", detail="moc laces shine", lace="#c8a070", sole="#f0ece4"),
       extras=[dict(kind="belt", colour="#7a5232", z=0.985, buckle="#c0a060")])

OLIVE = ("solid", "#5e6238", 0.05)
person("jross", "Aaliyah Jenkins-Ross", 1.68, "female",
       sex="f", build="curvy", skin="#5a3626",
       face=dict(shape=dict(lips=1.6, cheek=1.35, chin=0.9, nose=1.0), iris="#24140c", brow="#0e0a08", brow_z=1.698,
                 lip="#6a3a2c", marks=[("contour", 0.4), ("lipliner", "#2e1610"), ("gloss",), ("baby_hairs",)]),
       hair=dict(style="sleek", open="sleek", colour="#0c0a0a", lift=0.01, side=0.008, back=0.01, bottom=1.6, angle=80,
                 shine=True, ponytail=dict(tie="#0c0a0a")),
       torso=dict(pattern=("rib", "#d8a830"), tucked=True, lower=OLIVE, waist=0.95, ease=0.004, neck="#d8a830",
                  panels=[("#5a3626", 0.95, 1.07)], decals=[("band", 1.07, 1.08, "#c8981e")]),
       sleeves=dict(length="none"),
       legs=dict(pattern=OLIVE, fit="baggy", decals=[("cargo",), ("seam",), ("bunch",)]),
       shoes=dict(kind="sneaker", colour="#f4f4f2", sole="#ece8e0", welt="#e0dcd4", detail="laces stripes3 toecap shell",
                  accent="#121214", toe="#ece8e0"),
       extras=[dict(kind="hoops", colour="#e2b23c", r=0.034, th=0.0035, segs=18)])

CARDIGAN = ("knit", "#d8c8a8", "#c6b490", 18)
person("patel", "Samira Patel", 1.63, "female",
       sex="f", build="average", skin="#c89a72",
       face=dict(shape=dict(cheek=1.15, chin=0.9, nose=1.0), iris="#1e120a", brow="#1a100c", brow_w=(3.0, 2.8, 2.3, 1.5),
                 lip="#a86a5a", eye_h=0.0072),
       hair=dict(style="long", open="face", colour="#1e1410", lift=0.024, side=0.024, back=0.026, front=0.02, bottom=1.55,
                 curls=0.006, curl=1.2, count=1300, back_curtain=dict(bottom=1.1, rows=7, vol=0.008),
                 locks=[((0.085, -0.05, 1.62), 0.02, 0.2, 0.015)], lock_wave=0.008),
       glasses=dict(kind="oval", colour="#a89878"),
       torso=dict(pattern=CARDIGAN, open=True, tucked=False, ease=0.03, flare=0.02, edge="#c6b490",
                  under=("solid", "#6a7a8a", 0.06),
                  decals=[("print", 0, 1.25, ["#d8c8a0", "#6a7a8a", "#c0603a"], 6),
                          ("buttons", 22, 0.85, 1.35, 5, "#8a6a4a", 1.5), ("band", 0.775, 0.82, ("rib", "#d0c0a0"))]),
       sleeves=dict(pattern=CARDIGAN, fit=0.026, cuff="#c6b490", cuff_band="#c6b490"),
       legs=dict(pattern=("denim", "#4a6a96", "#7a98c0"), fit="straight", decals=[("seam",), ("fade", "#8aa6c8")]),
       shoes=dict(kind="wallabee", colour="#8a6a44", detail="laces suede moc", sole="#d8c090", welt="#d8c090",
                  lace="#5a3a22"))

person("novak", "Trevor Novak", 1.80, "male",
       sex="m", build="athletic", skin="#e8b898",
       face=dict(shape=dict(jaw=1.2, chin=1.05, nose=1.05), iris="#4aa060", brow="#5a3e26", stubble="#6a4a30",
                 marks=[("sunburn", 0.45), ("chapped",)]),
       hair=dict(style="long", open="face", colour="#6a4a2e", lift=0.02, side=0.022, back=0.024, front=0.02, bottom=1.6,
                 cut_above=1.74, count=1000, rag=[0, -0.02, 0, -0.03, -0.01, -0.02, 0, -0.025, -0.008, -0.02, 0]),
       hat=dict(kind="cap_back", colour="#2a3a5a", dz=0.006),
       torso=dict(pattern=("solid", "#9a9a9e", 0.09), tucked=False, ease=0.022,
                  decals=[("band", 0.775, 0.83, ("rib", "#8a8a8e")), ("oval", 30, 1.33, 7, 0.02, "#c02030", "#1a2a5a"),
                          ("band", 1.47, 1.5, ("rib", "#8a8a8e"))]),
       sleeves=dict(pattern=("solid", "#9a9a9e", 0.09), length="pushed", roll=0.018, fit=0.024, hem="#8a8a8e", hair=True),
       legs=dict(pattern=("nylon", "#1e2a4a"), fit="loose", decals=[("snaps", "#f0f0f0"), ("stripe", "#f0f0f0", 1.0)]),
       shoes=dict(kind="chunky", colour="#f4f4f2", sole="#ecebe6", detail="laces panel", accent="#1a3a8a", accent2="#c02030"))


ORDER = list(ROSTER)


def build(id_, blend=None, glb=None, style=None):
    height, default_style, d = ROSTER[id_]
    blend = blend or os.path.join(K.HERE, "models", f"investigator_{id_}.blend")
    glb = glb or os.path.join(K.REPO, "public", "models", "investigators", f"{id_}.glb")
    return K.build(id_, height, WD.body_fn(d), blend, glb, image_name=f"{id_}_colour", style=style or default_style)


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_roster.py")
    ap.add_argument("--who", default=",".join(ORDER))
    ap.add_argument("--out", help="write .blend/.glb to this folder instead of the repo")
    a = ap.parse_args(argv)
    for id_ in a.who.split(","):
        id_ = id_.strip()
        blend = glb = None
        if a.out:
            blend, glb = os.path.join(a.out, f"{id_}.blend"), os.path.join(a.out, f"{id_}.glb")
        build(id_, blend, glb)


if __name__ == "__main__" and bpy.app.background:
    _cli()
