"""Midnight Shift: investigators 2-4 (Blender 5.3), on the shared rig, built with investigator_kit.py.

  dylan   1.83 m  African American, preppy with an urban edge: curly taper (curls on top, faded sides),
                  a maroon university crewneck with a white shirt collar showing, under a thick oversized
                  charcoal puffer jacket (worn open, orange lining), baggy stonewash jeans stacked over
                  wheat work boots.
  monica  1.65 m  Latina, 90s R&B fly girl: sleek hair in a high ponytail with a purple scrunchie, big gold
                  hoops and a gold rope choker, dark lip liner; a cropped long-sleeve purple top with white
                  and black colour-blocking (midriff showing), high-waisted baggy sand cargo pants
                  bloused into black combat boots.
  susan   1.67 m  The 90s girl next door: voluminous shoulder-length curly brown hair with a burgundy
                  headband, a few freckles; a green cable-knit crewneck over a white blouse collar,
                  light-wash high-waisted mom jeans with rolled cuffs, white socks, white canvas sneakers.

Each is one mesh `body` (≤ 2,500 triangles, colours in `Col`) on make_rig.py's investigator skeleton at
its height, with make_test_anims.py's clips, a Collection Exporter, saved as
tools/blender/models/investigator_<name>.blend and exported to public/models/investigators/<name>.glb.

  blender --background --factory-startup --python make_investigators.py -- [--who dylan,monica,susan]
"""

import argparse
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import investigator_kit as K  # noqa: E402


def _both(fn):
    for s in ("L", "R"):
        fn(s, 1 if s == "L" else -1)


# ---- Dylan ----------------------------------------------------------------------------------

DYLAN = K.palette(
    skin="#7b4f36", eyes="#24170f", brows="#2b1d16", lips="#5c3426",
    hair="#1d1612", hair_dark="#120d0a", fade="#3e2b21",
    puffer="#2b2e35", puffer_dark="#1d1f24", lining="#c8642a",
    sweat="#7a1f2e", sweat_print="#e9dcbd", sweat_rib="#5c1622", shirt="#f2f0ea",
    jeans="#7a8ba6", jeans_dark="#64758f", jeans_light="#94a4bc",
    boot="#c08a4a", boot_dark="#9b6b35", lace="#7d5428", sole="#4a3424",
)


def dylan(f):
    C = DYLAN
    # Puffer jacket, worn open over the crewneck; quilted (alternate bands bulge and darken).
    rows = [(0.84, 0.206, 0.136, 0.141), (0.885, 0.214, 0.142, 0.147), (0.95, 0.208, 0.137, 0.142),
            (1.02, 0.216, 0.144, 0.148), (1.09, 0.21, 0.14, 0.143), (1.16, 0.22, 0.148, 0.148),
            (1.23, 0.224, 0.152, 0.148), (1.3, 0.232, 0.154, 0.153), (1.37, 0.234, 0.146, 0.154),
            (1.43, 0.218, 0.122, 0.137), (1.47, 0.172, 0.097, 0.107), (1.5, 0.09, 0.07, 0.072)]
    nb = len(rows) - 1

    def jacket(i, j):
        if j in (0, 13):                               # the crewneck, between the fronts
            if i == nb - 1:
                return C["shirt"]                      # white button-down collar at the neck
            if i == nb - 2:
                return C["sweat_rib"]
            if i == 7:
                return C["sweat_print"]                # varsity lettering across the chest
            if i == 0:
                return C["sweat_rib"]
            return C["sweat"]
        if j in (1, 12):
            return C["lining"]                         # orange lining at the open edges
        if i == 0:
            return C["puffer_dark"]                    # hem band
        return C["puffer_dark"] if i % 2 == 0 else C["puffer"]

    K.torso(f, rows, jacket, angles=K.OPEN_ANGLES, inset=0.032, cap1=C["shirt"])
    K.collar(f, [(1.455, 0.13, 0.105), (1.565, 0.098, 0.086)],
             lambda i, j: C["puffer"], lo=50, hi=310, step=37, th=0.02, top=C["lining"])
    K.neck(f, C["skin"])

    yc = K.head(f, K.face_colours(C, lips="lips", brows="brows"), nose=1.15)
    # Curly taper: volume on top (bumpy), tight and faded at the temples, behind the ears and the nape.
    # (Nearly closed at the front on top: curls have no parting.)
    taper = [(1.836, 0.004, 0.004, 0.005, 3, 0.002), (1.826, 0.062, 0.06, 0.07, 3, 0.03),
             (1.806, 0.092, 0.092, 0.102, 3, 0.035), (1.781, 0.101, 0.101, 0.111, 4, 0.035),
             (1.756, 0.098, 0.1, 0.112, 22, 0.03), (1.725, 0.088, 0.095, 0.108, 48, 0.012),
             (1.69, 0.087, 0.09, 0.106, 78, 0.006), (1.655, 0.086, 0.085, 0.102, 100, 0.005),
             (1.62, 0.084, 0.08, 0.094, 118, 0.005)]
    curls = K.strand_colours(C, light=None)
    K.hair_shell(f, taper, yc, lambda i, j: C["fade"] if i >= 5 else curls(i, j), M=9,
                 bumps=lambda i: 0.011 if 1 <= i <= 4 else 0.0, cap1=C["fade"])

    def arms(s, sx):
        stops = [("u", -0.15, 0.078, 0.062), ("u", 0.1, 0.085, 0.079), ("u", 0.45, 0.08, 0.076),
                 ("u", 0.85, 0.077, 0.073), ("f", 0.12, 0.075, 0.071), ("f", 0.5, 0.073, 0.069),
                 ("f", 0.84, 0.07, 0.066), ("f", 0.9, 0.048, 0.046), ("f", 1.0, 0.044, 0.042)]

        def col(i, j):
            if i >= 6:
                return C["puffer_dark"]                # knit cuff
            return C["puffer_dark"] if i % 2 else C["puffer"]

        K.sleeve(f, s, stops, col, cuff_colour=C["puffer_dark"], lining=0.7)
        K.mitten(f, s, C["skin"], size=1.04)

        legs = [(0.97, 0.075, 0.08), (0.86, 0.092, 0.095), (0.74, 0.092, 0.094), (0.62, 0.088, 0.09),
                (0.555, 0.086, 0.088), (0.505, 0.085, 0.087), (0.455, 0.085, 0.086), (0.34, 0.084, 0.084),
                (0.24, 0.086, 0.086), (0.18, 0.094, 0.092), (0.145, 0.098, 0.096), (0.115, 0.092, 0.09)]

        def jeans(i, j):
            z = (legs[i][0] + legs[i + 1][0]) / 2
            if i >= 8:
                return C["jeans_dark"] if i % 2 else C["jeans"]      # stacked at the ankle
            if 0.6 < z < 0.9 and j in (0, 7):
                return C["jeans_light"]
            if 0.43 < z < 0.58 and j in (0, 7):
                return C["jeans_light"]
            return C["jeans"]

        K.leg(f, s, legs, jeans, hem_inner=0.062, hem_colour=C["jeans_dark"])

        def boot(i, j):
            if j in (0, 6, 7):
                return C["sole"]
            if j in (1, 5):
                return C["boot_dark"]
            if j == 3 and 1 <= i <= 2:
                return C["lace"]
            return C["boot"]

        secs = [(0.078, 0.046, 0.09), (0.047, 0.051, 0.105), (0.0, 0.052, 0.112), (-0.05, 0.055, 0.094),
                (-0.105, 0.057, 0.078), (-0.15, 0.052, 0.072), (-0.186, 0.034, 0.058)]
        K.shoe(f, s, boot, secs=secs, shaft=[(0.06, 0.058), (0.14, 0.06), (0.2, 0.062)],
               shaft_colour=lambda i, j: C["boot"], sole_h=0.03, welt_h=0.038)

    _both(arms)


# ---- Monica ---------------------------------------------------------------------------------

MONICA = K.palette(
    skin="#c68b62", eyes="#2b1c15", brows="#24170f", lips="#6e3a2e",
    hair="#241813", hair_dark="#160e0a", hair_light="#3a2a20",
    top="#6b3aa6", top_white="#f1eee8", top_black="#1d1b22",
    pants="#c8b48a", pants_dark="#a8956c", band="#8f7d58",
    boot="#1c1c1f", boot_dark="#101012", lace="#45454b", sole="#0b0b0c",
    gold="#e2b23c",
)


def monica(f):
    C = MONICA
    rows = [(0.86, 0.19, 0.11, 0.128), (0.93, 0.19, 0.108, 0.13), (1.0, 0.165, 0.095, 0.108),
            (1.02, 0.158, 0.092, 0.1), (1.07, 0.15, 0.09, 0.094), (1.115, 0.153, 0.094, 0.096),
            (1.125, 0.159, 0.101, 0.101), (1.19, 0.163, 0.112, 0.1), (1.26, 0.17, 0.122, 0.102),
            (1.32, 0.175, 0.118, 0.106), (1.385, 0.178, 0.1, 0.108), (1.44, 0.162, 0.085, 0.095),
            (1.475, 0.128, 0.07, 0.08), (1.5, 0.072, 0.058, 0.06)]

    def body(i, j):
        if i <= 1:
            return C["pants"]                          # high-waisted cargo pants
        if i == 2:
            return C["band"]                           # waistband
        if i in (3, 4):
            return C["skin"]                           # midriff
        if i == 5:
            return C["top_black"]                      # crop-top hem
        if i == 9:
            return C["top_white"]                      # colour-block across the chest
        if i == 12:
            return C["top_black"]                      # neck rib
        return C["top"]

    K.torso(f, rows, body, cap0=C["pants"], cap1=C["skin"])
    K.neck(f, C["skin"], r=0.05)
    # Gold rope choker, round the neck.
    K.torus(f, (0, 0.008, 1.53), (0, 0, 1), (0, -1, 0), 0.057, 0.0065, C["gold"], "necklace",
            segs=12, sides=3)

    yc = K.head(f, K.face_colours(C, lips="lips", brows="brows"), width=0.97, nose=0.85)
    # Slicked back: a thin cap with the hairline high and the ears clear (for the hoops).
    sleek = [(1.812, 0.004, 0.004, 0.005, 8, 0.002), (1.801, 0.056, 0.05, 0.066, 8, 0.012),
             (1.786, 0.082, 0.08, 0.095, 10, 0.014), (1.761, 0.087, 0.086, 0.104, 16, 0.014),
             (1.731, 0.084, 0.09, 0.106, 40, 0.012), (1.7, 0.085, 0.09, 0.106, 70, 0.01),
             (1.67, 0.084, 0.088, 0.104, 105, 0.01), (1.632, 0.082, 0.085, 0.099, 125, 0.01),
             (1.595, 0.07, 0.08, 0.09, 140, 0.01)]
    shine = K.strand_colours(C)
    K.hair_shell(f, sleek, yc, shine, M=7)
    # High ponytail with a purple scrunchie, falling to between the shoulder blades.
    path = [((0, yc + 0.07, 1.79), 0.03, 0.03), ((0, yc + 0.1, 1.808), 0.036, 0.036),
            ((0, yc + 0.126, 1.8), 0.036, 0.034), ((0, yc + 0.156, 1.76), 0.04, 0.036),
            ((0, yc + 0.172, 1.69), 0.038, 0.034), ((0, yc + 0.167, 1.61), 0.033, 0.03),
            ((0, yc + 0.152, 1.53), 0.025, 0.023), ((0, yc + 0.134, 1.46), 0.006, 0.006)]
    K.tube(f, path, "ponytail", lambda i, j: C["top"] if i == 0 else shine(i + 3, j), n=6,
           cap0=C["hair"], cap1=C["hair_dark"])
    # Big gold hoops, hanging from the lobes.
    for sx in (1, -1):
        K.torus(f, (sx * 0.089, yc + 0.012, 1.585), (1, 0, 0), (0, 0, 1), 0.03, 0.0045, C["gold"],
                "earring", segs=10, sides=3)

    def arms(s, sx):
        stops = [("u", -0.15, 0.052, 0.04), ("u", 0.1, 0.054, 0.05), ("u", 0.5, 0.048, 0.046),
                 ("u", 0.88, 0.044, 0.042), ("f", 0.1, 0.042, 0.04), ("f", 0.5, 0.04, 0.038),
                 ("f", 0.88, 0.037, 0.036), ("f", 1.0, 0.035, 0.034)]

        def col(i, j):
            if i == 6:
                return C["top_black"]                  # cuff
            if j in (0, 7):
                return C["top_white"]                  # sporty stripe down the outside of the arm
            return C["top"]

        K.sleeve(f, s, stops, col, cuff_colour=C["top_black"], lining=0.75)
        K.mitten(f, s, C["skin"], size=0.92)

        legs = [(0.97, 0.07, 0.075), (0.86, 0.085, 0.09), (0.74, 0.088, 0.09), (0.63, 0.086, 0.088),
                (0.555, 0.083, 0.085), (0.505, 0.082, 0.084), (0.455, 0.081, 0.082), (0.37, 0.08, 0.08),
                (0.31, 0.075, 0.075), (0.28, 0.058, 0.058)]
        pocket = (1, 2) if sx > 0 else (5, 6)

        def cargo(i, j):
            if i in (2, 3) and j in pocket:
                return C["pants_dark"]                 # cargo pocket on the outer thigh
            if j == (2 if sx > 0 else 5) and i < 8:
                return C["band"] if i in (1, 4, 6) else C["pants"]
            return C["pants"]

        K.leg(f, s, legs, cargo)

        def boot(i, j):
            if j in (0, 6, 7):
                return C["sole"]
            if j in (1, 5):
                return C["boot_dark"]
            if j == 3 and 1 <= i <= 3:
                return C["lace"]
            return C["boot"]

        def shaft(i, j):
            if i == 4:
                return C["boot_dark"]                  # the top's lining
            return C["lace"] if j in (0, 7) else C["boot"]

        secs = [(0.076, 0.043, 0.095), (0.045, 0.048, 0.11), (0.0, 0.049, 0.116), (-0.05, 0.052, 0.094),
                (-0.105, 0.054, 0.074), (-0.15, 0.048, 0.068), (-0.182, 0.031, 0.054)]
        K.shoe(f, s, boot, secs=secs, sole_h=0.032, welt_h=0.04,
               shaft=[(0.06, 0.056), (0.15, 0.058), (0.24, 0.06), (0.3, 0.064), (0.3, 0.054)],
               shaft_colour=shaft)

    _both(arms)


# ---- Susan ----------------------------------------------------------------------------------

SUSAN = K.palette(
    skin="#f0c6a6", freckle="#d59f7c", blush="#e8ad95", eyes="#4a3426", brows="#5b3a24", lips="#c97a6c",
    hair="#6e4529", hair_dark="#53331d", hair_light="#87593a", headband="#7a2433",
    sweater="#3e6b52", cable="#4f7f63", rib="#2f5640", blouse="#f4f1e8",
    jeans="#8ea9c9", jeans_light="#a9c0db", jeans_seam="#7590b2", sock="#f2f0ea",
    shoe="#f1efe9", shoe_sole="#d9d2c4", stripe="#2f4f7a", lace="#c9c6bf",
)


def susan(f):
    C = SUSAN
    rows = [(0.86, 0.19, 0.118, 0.13), (0.9, 0.192, 0.118, 0.132), (0.97, 0.186, 0.112, 0.125),
            (1.04, 0.175, 0.105, 0.115), (1.11, 0.172, 0.105, 0.11), (1.18, 0.175, 0.115, 0.108),
            (1.25, 0.18, 0.125, 0.108), (1.32, 0.184, 0.122, 0.11), (1.385, 0.185, 0.105, 0.11),
            (1.44, 0.168, 0.088, 0.098), (1.475, 0.13, 0.072, 0.082), (1.5, 0.075, 0.06, 0.062)]
    nb = len(rows) - 1

    def sweater(i, j):
        if i == 0:
            return C["rib"]                            # ribbed hem
        if i == nb - 1:
            return C["blouse"]                         # the blouse collar round the neckline
        if i == nb - 2 and j in (0, 1, 10, 11):
            return C["blouse"]                         # its two points at the front
        if j in (0, 11, 3, 8, 5, 6):
            return C["cable"]                          # cable-knit columns
        return C["sweater"]

    K.torso(f, rows, sweater, cap0=C["jeans"], cap1=C["skin"])
    K.neck(f, C["skin"], r=0.049)

    def freckles(i, j):
        if i == 3 and j in (1, 10):
            return C["freckle"]
        return None

    yc = K.head(f, K.face_colours(C, lips="lips", brows="brows", cheeks="blush", extra=freckles),
                width=0.97, nose=0.8)
    # Big shoulder-length curls (bumpy, uneven ends) with a velvet headband.
    curls = [(1.83, 0.004, 0.004, 0.005, 8, 0.002), (1.818, 0.07, 0.066, 0.08, 10, 0.03),
             (1.795, 0.1, 0.098, 0.11, 12, 0.035), (1.765, 0.115, 0.112, 0.124, 18, 0.038),
             (1.725, 0.124, 0.12, 0.132, 30, 0.04), (1.68, 0.13, 0.122, 0.138, 44, 0.042),
             (1.63, 0.136, 0.118, 0.142, 52, 0.042), (1.58, 0.14, 0.112, 0.146, 56, 0.04),
             (1.53, 0.144, 0.105, 0.148, 58, 0.036), (1.485, 0.145, 0.1, 0.148, 60, 0.03)]
    strands = K.strand_colours(C)
    M = 9

    def hair(i, j):
        if i == 2 and j < M - 1:
            return C["headband"]
        return strands(i, j)

    K.hair_shell(f, curls, yc, hair, M=M, bumps=lambda i: 0.013 if i >= 3 else 0.006,
                 rag=[0.0, -0.03, -0.01, -0.035, 0.0, -0.025, -0.01, -0.03, 0.0])

    def arms(s, sx):
        stops = [("u", -0.15, 0.058, 0.044), ("u", 0.1, 0.06, 0.056), ("u", 0.5, 0.056, 0.052),
                 ("u", 0.88, 0.052, 0.048), ("f", 0.1, 0.05, 0.047), ("f", 0.5, 0.049, 0.046),
                 ("f", 0.84, 0.05, 0.047), ("f", 0.92, 0.043, 0.041), ("f", 1.0, 0.04, 0.038)]

        def col(i, j):
            if i >= 6:
                return C["rib"]
            return C["cable"] if j in (0, 4) else C["sweater"]

        K.sleeve(f, s, stops, col, cuff_colour=C["rib"], lining=0.75)
        K.mitten(f, s, C["skin"], size=0.92)

        legs = [(0.97, 0.072, 0.076), (0.86, 0.084, 0.088), (0.74, 0.08, 0.083), (0.63, 0.072, 0.075),
                (0.555, 0.066, 0.068), (0.505, 0.064, 0.066), (0.455, 0.062, 0.063), (0.34, 0.058, 0.058),
                (0.22, 0.054, 0.054), (0.17, 0.06, 0.06), (0.13, 0.06, 0.06)]

        def jeans(i, j):
            if i == 9:
                return C["jeans_light"]                # rolled cuff
            if i == 8:
                return C["jeans_seam"]
            if 0 < i < 3 and j in (0, 7):
                return C["jeans_light"]
            if i in (4, 5) and j in (0, 7):
                return C["jeans_light"]
            return C["jeans"]

        K.leg(f, s, legs, jeans, hem_inner=0.045, hem_colour=C["jeans_seam"])

        def shoe(i, j):
            if j in (0, 6, 7):
                return C["shoe_sole"]
            if j in (1, 5):
                return C["stripe"]                     # the classic stripe round the sole
            if j == 3 and 1 <= i <= 2:
                return C["lace"]
            return C["shoe"]

        secs = [(0.07, 0.04, 0.07), (0.04, 0.044, 0.076), (0.0, 0.045, 0.073), (-0.05, 0.047, 0.062),
                (-0.1, 0.048, 0.052), (-0.14, 0.042, 0.046), (-0.168, 0.028, 0.037)]
        K.shoe(f, s, shoe, secs=secs, sole_h=0.018, welt_h=0.027,
               shaft=[(0.055, 0.042), (0.14, 0.045)], shaft_colour=lambda i, j: C["sock"])

    _both(arms)


FIGURES = {"dylan": (1.83, dylan), "monica": (1.65, monica), "susan": (1.67, susan)}


def build(name):
    height, fn = FIGURES[name]
    blend = os.path.join(K.HERE, "models", f"investigator_{name}.blend")
    glb = os.path.join(K.REPO, "public", "models", "investigators", f"{name}.glb")
    return K.build(name, height, fn, blend, glb)


def _cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="make_investigators.py")
    ap.add_argument("--who", default=",".join(FIGURES))
    a = ap.parse_args(argv)
    for name in a.who.split(","):
        build(name.strip())


if __name__ == "__main__" and bpy.app.background:
    _cli()
