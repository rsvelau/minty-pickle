"""Midnight Shift: the archetypes: fifty more investigators (make_roster.py builds them like the rest).

Five looks for each specialism (a found survivor whose best stat is that one has a chance of wearing one of them:
src/game/cards/survivors.js ARCHETYPES) and ten more ordinary people of the 1990s. Their faces are in
archetype_faces.py, what they carry in gear.py, their hats in hats.py.
"""

LIME, HI_ORANGE, TAPE = "#c6e01c", "#ff6a14", "#d6dadc"
BLACK = ("solid", "#17161a", 0.04)
WHITE = ("solid", "#eeebe4", 0.03)
DENIM = ("denim", "#3f5a84", "#7a98c0")
OLD_DENIM = ("denim", "#6d88ac", "#b0c4dc")
DARK_DENIM = ("denim", "#26344e", "#4a648c")
BIB = ("denim", "#45608a", "#7f9cc4")
KHAKI = ("solid", "#b8a47c", 0.04)


def hivis(col, z0=.775, z1=1.44, sash=True):
    """Reflective tape: two bands round the body and one over each shoulder."""
    d = [("vstripe", a - 5, a + 5, z0 + .19, 1.47, TAPE) for a in (34, -34, 146, -146)] if sash else []
    d += [("band", z, z + .045, TAPE) for z in (.90, 1.08)]
    for z in (.90, 1.08):
        d += [("line", -180, z - .004, 180, z - .004, 1.2, "#6a7024", .5)]
    return d


def necktie(col, motif=None, loose=False, z0=1.44, z1=1.0):
    return ("tie", z0, z1, col, motif, loose)


def add(enrol):
    def person(id_, name, height, style, **d):
        """Belts drawn snug on the torso (inside an open coat: on what's worn under it), trousers over boot tops."""
        t = d["torso"]
        for x in d.get("extras", []):
            if x["kind"] == "belt":
                x["snug"] = True
                if x.get("under"):
                    x["out"] = max(x.get("out", 0), t.get("ease", 0) - .012) if t.get("open") else x.get("out", .005)
        enrol(id_, name, height, style, roomy=True, **d)

    # ============================================================================================
    # Arcane: the 90s goths
    # ============================================================================================
    person("vesper", "Lilith Vesper", 1.72, "female",
           sex="f", build="slim", skin="#f3e6e2", shade="#c9a8b0",
           face=dict(iris="#7a9a8a", brow="#120e12", lip="#3a0a18", sclera="#f0ece8"),
           hair=dict(style="long", open="face", colour="#141218", light="#3a3448", lift=.046, side=.026, back=.036, front=.024, bottom=1.47, curls=.012, curl=1.1,
                     back_curtain=dict(bottom=1.22, rows=6, vol=.012)),
           torso=dict(pattern=("solid", "#4a1020", 0.06), lower=BLACK, waist=.98, ease=.004, neck_r=.047,
                      panels=[("#f3e6e2", 1.385, 1.5)],
                      decals=[("band", 1.365, 1.39, "#0e0c0f")] + [("vstripe", a - 1.6, a + 1.6, .98, 1.37, "#120c10") for a in (24, -24, 60, -60, 120, -120)]
                      + [("line", -7, 1.02 + k * .05, 7, 1.05 + k * .05, 1.1, "#d8d0c8") for k in range(7)] + [("line", 7, 1.02 + k * .05, -7, 1.05 + k * .05, 1.1, "#d8d0c8") for k in range(7)]),
           skirt=dict(pattern=BLACK, top=1.0, hem=.16, flare=.24, rings=5, n=16, pleats=.007, rag=.03, decals=[("folds", .7)], hem_col="#4a1020", hem_px=3),
           sleeves=dict(pattern=("mesh", "#141216", "#d8c8c8"), length="long", fit=.008, cuff="#0e0c0f"),
           hands=dict(nails="#0c0a0c"),
           legs=dict(pattern=None, tights=BLACK), shoes=dict(kind="platform", colour="#121114", detail="laces shine cross", sole="#0c0b0d", lace="#2a282c"),
           extras=[dict(kind="choker", colour="#0c0a0c"), dict(kind="cross", theta=0, z=1.40, h=.066, ankh=True, colour="#c8ccd2"),
                   dict(kind="cord", path=[(7, 1.425), (45, 1.462), (100, 1.476)], r=.0018, colour="#a8acb2", n=3), dict(kind="cord", path=[(-7, 1.425), (-45, 1.462), (-100, 1.476)], r=.0018, colour="#a8acb2", n=3)])

    VELVET = ("solid", "#3a1a4e", 0.12)
    person("crowe", "Morgana Crowe", 1.76, "female",
           sex="f", build="average", skin="#6e4630",
           face=dict(iris="#2a1810", brow="#0c0808", lip="#4a1238"),
           hair=dict(style="long", open="face", colour="#121014", light="#5a2a7a", lift=.018, side=.016, back=.018, front=.014, bottom=1.60, lines=True,
                     braids=dict(n=6, length=.22, lo=64, hi=296)),
           torso=dict(pattern=VELVET, open=True, tucked=False, ease=.018, flare=.03, edge="#241030", under=("solid", "#121014", .05),
                      collar=dict(colour="#2e143e", rows=[(1.45, .135, .102), (1.56, .112, .090)], lo=44, hi=316, step=30),
                      decals=[("buttons", 16, .95, 1.30, 5, "#b8bcc4", 1.6), ("buttons", -16, .95, 1.30, 5, "#b8bcc4", 1.6)]),
           skirt=dict(pattern=VELVET, top=.80, hem=.24, flare=.18, open=24, ease=.02, rings=4, n=11, decals=[("folds", .4)]),
           sleeves=dict(pattern=VELVET, fit=.016, cuff="#1a0c22", decals=[("band", .86, .90, "#b8bcc4")]),
           hands=dict(nails="#4a1238"),
           legs=dict(pattern=("leather", "#18171a"), fit="tight"), shoes=dict(kind="riding", colour="#141316", detail="shine laces cross", lace="#4a464e", eyelets=8),
           extras=[dict(kind="cord", path=[(0, 1.30), (30, 1.42), (80, 1.472), (180, 1.478), (-80, 1.472), (-30, 1.42), (0, 1.30)], r=.0022, colour="#b8bcc4", n=3, out=.006),
                   dict(kind="item", theta=0, z=1.285, size=(.032, .012, .042), colour="#b8bcc4", face="#7a30b0", face_z=0, out=.008)])

    TARTAN = ("plaid", "#7a1420", [(0, 7, "#121012", .85), (12, 2, "#e0d8c8", .6)], 20)
    person("aldana", "Nyx Aldana", 1.62, "female",
           sex="f", build="slim", skin="#e8c4a8",
           face=dict(iris="#4a3020", brow="#1a0c10", lip="#141014"),
           hair=dict(style="bob", open="bob", colour="#8e1220", light="#d83040", dark="#30060c", lift=.022, side=.020, back=.022, front=.018, bottom=1.575,
                     fringe=dict(top=1.8, bottom=1.715), shine=True, space=True, bun=[(.070, .012, 1.790, .034), (-.070, .012, 1.790, .034)]),
           torso=dict(pattern=BLACK, tucked=True, lower=BLACK, waist=1.02, ease=.004,
                      decals=[("print", 0, 1.27, ["#e8e4dc", "#121012", "#e8e4dc"], 9), ("line", -8, 1.21, 8, 1.21, 1.4, "#e8e4dc"), ("line", -5, 1.19, 5, 1.19, 1.2, "#e8e4dc")]),
           skirt=dict(pattern=TARTAN, top=.99, hem=.70, flare=.26, pleats=.010, n=22, rings=3),
           sleeves=dict(pattern=("stripes", "#141216", "#b8b2b0", 9, 4), length="long", fit=.004), hands=dict(glove="#141216", fingerless=True, nails="#141014"),
           legs=dict(pattern=None, tights=("mesh", "#121014", "#d8b098"), decals=[("run",)]),
           shoes=dict(kind="combat", colour="#141316", detail="laces cross shine", sole="#0c0b0d", welt="#2a282a", lace="#c02030", eyelets=8),
           extras=[dict(kind="choker", colour="#101012")]
           + [dict(kind="belt", colour="#121114", z=.985, width=.04, buckle="#c8ccd2")]
           + [dict(kind="item", theta=a, z=.985, size=(.010, .010, .010), colour="#c8ccd2", out=.007) for a in range(-80, 81, 20) if a]
           + [dict(kind="cord", path=[(35, .97), (62, .87), (95, .90), (118, .97)], r=.003, colour="#c8ccd2", n=3, out=.020), dict(kind="studs", colour="#c8ccd2")])

    person("graves", "Damien Graves", 1.86, "male",
           sex="m", build="lean", skin="#efdcd4", shade="#b89aa0",
           face=dict(iris="#8a9aa8", brow="#100c10", lip="#7a4a50"),
           hair=dict(style="long", open="face", colour="#121016", light="#34303e", lift=.012, side=.014, back=.016, front=.010, bottom=1.50, part=4, shine=True,
                     back_curtain=dict(bottom=1.20, rows=6), locks=[((.080, -.045, 1.60), .016, .20, .012)]),
           torso=dict(pattern=("solid", "#1b1a1e", .10), open=True, tucked=False, ease=.024, flare=.05, edge="#0c0b0d", under=("mesh", "#1c1a20", "#c8b0aa"),
                      collar=dict(colour="#19181b", rows=[(1.45, .142, .106), (1.53, .122, .096), (1.60, .132, .106)], lo=42, hi=318, step=20),
                      decals=[("line", 26, 1.30, 44, 1.46, 1.4, "#3a383e"), ("line", -26, 1.30, -44, 1.46, 1.4, "#3a383e"), ("buttons", 27, .95, 1.25, 4, "#8a8e96", 1.7)]),
           skirt=dict(pattern=("solid", "#1b1a1e", .10), top=.80, hem=.20, flare=.17, open=24, ease=.028, rings=4, decals=[("folds", .5)]),
           sleeves=dict(pattern=("solid", "#1b1a1e", .10), fit=.020, cuff="#0c0b0d"), hands=dict(nails="#0c0a0c"),
           legs=dict(pattern=("leather", "#141316"), fit="slim", tucked=True),
           shoes=dict(kind="combat", colour="#121114", detail="laces cross shine zipper", sole="#0c0b0d", eyelets=8, lace="#2e2c30"),
           extras=[dict(kind="belt", colour="#0e0d0f", z=.985, width=.045, buckle="#c0c4ca", under=True), dict(kind="cross", theta=0, z=1.30, h=.075, colour="#c0c4ca"),
                   dict(kind="cord", path=[(1, 1.33), (12, 1.44), (45, 1.474)], r=.002, colour="#a0a4aa", n=3), dict(kind="cord", path=[(-1, 1.33), (-12, 1.44), (-45, 1.474)], r=.002, colour="#a0a4aa", n=3)])

    BROCADE = ("solid", "#4a1626", .14)
    person("sable", "Tobias Sable", 1.78, "male",
           sex="m", build="slim", skin="#e6cbb8",
           face=dict(iris="#3a5a40", brow="#1a1012", lip="#8a5058"),
           hair=dict(style="long", open="face", colour="#2a1420", light="#5a2a40", lift=.016, side=.018, back=.020, front=.010, bottom=1.545, curl=1.0, curls=.005, cut_above=1.745, rag=.018,
                     curl_locks=dict(wave=.10, sway=3, depth=.005, coil=.004)),
           hat=dict(kind="tophat", colour="#1c1a20", band="#5a1424", brim=.046, dz=-.002, fit=.015),
           torso=dict(pattern=BROCADE, open=False, tucked=False, ease=.010, flare=.0,
                      panels=[(("linen", "#ece6da"), 1.10, 1.5, -13, 13)],
                      decals=[("vneck", 1.10, 20, ("linen", "#ece6da"), 1.5), ("buttons", 0, .84, 1.07, 5, "#c0a860", 1.7), ("line", 0, .775, 0, 1.10, 1, "#0c0a0e"),
                              ("line", -34, 1.0, -4, 1.03, 1.3, "#c0a860")]),
           sleeves=dict(pattern=("linen", "#ece6da"), fit=.026, cuff="#ece6da", cuff_band="#d8d0c0"), hands=dict(nails="#1a1016"),
           legs=dict(pattern=("solid", "#18161a", .04), fit="straight", decals=[("stripe", "#2a2630", 1.6)]), shoes=dict(kind="dress", colour="#141214", detail="laces shine brogue", eyelets=4),
           extras=[dict(kind="item", theta=0, z=1.44, size=(.075, .022, .036), colour="#f4efe4", out=.004), dict(kind="item", theta=0, z=1.395, size=(.062, .020, .055), colour="#e6e0d2", out=.004),
                   dict(kind="item", theta=0, z=1.445, size=(.020, .010, .026), colour="#7a1424", out=.026), dict(kind="studs", colour="#c8ccd2")])

    # ============================================================================================
    # Engineering: the site crew
    # ============================================================================================
    person("kruger", "Walt Kruger", 1.80, "male",
           sex="m", build="stocky", skin="#dba58a",
           face=dict(iris="#5a7a9a", brow="#9a9088", beard="#a8a098"),
           hair=dict(style="short", colour="#a49c92", lift=.010, side=.006, back=.006, front=.006, cut_above=1.735, count=600, length=4),
           hat=dict(kind="hardhat", colour="#eceae2", logo="#1a4a9a"),
           torso=dict(pattern=("nylon", HI_ORANGE), open=True, tucked=False, ease=.026, edge="#d8dc30", under=("plaid", "#2c4a74", [(0, 6, "#14243c", .8), (11, 2, "#c8d0d8", .6)], 18), edge_deg=34, inner_deg=26,
                      decals=hivis(HI_ORANGE) + [("collar_points", "#2c4a74", 14, 1.49, .035)]),
           sleeves=dict(pattern=("plaid", "#2c4a74", [(0, 6, "#14243c", .8), (11, 2, "#c8d0d8", .6)], 18), length="pushed", roll=.014, fit=.020, hair=True),
           legs=dict(pattern=OLD_DENIM, fit="straight", decals=[("seam",), ("fade", "#c0d0e4"), ("stain", .3, .6, 9, 7, "#5a4a38")]),
           shoes=dict(kind="boot", colour="#9a6a34", detail="laces scuff", sole="#d8cbb0", welt="#c8b088", lace="#e8c878"),
           extras=[dict(kind="belt", colour="#4a3020", z=.985, buckle="#b0b4b8", under=True, gear=[(-112, "radio", "#1a1a1c")]),
                   dict(kind="item", theta=36, z=1.32, size=(.05, .010, .07), colour="#e8e6e0", face="#c02a20", face_z=.1), dict(kind="item", theta=-38, z=1.33, size=(.010, .010, .06), colour="#e0b020"),
                   dict(kind="item", theta=-34, z=1.335, size=(.008, .010, .055), colour="#2050a0")])

    person("delacroix", "Josie Delacroix", 1.70, "female",
           sex="f", build="athletic", skin="#c98f68",
           face=dict(iris="#4a6a3a", brow="#3a2012", lip="#a85a4a"),
           hair=dict(style="long", open="face", colour="#5a2f18", light="#9a5a30", lift=.010, side=.012, back=.012, front=.008, bottom=1.60, cut_above=1.735, ponytail=dict(tie="#e8e020", low=True)),
           hat=dict(kind="hardhat", colour="#f2c414", logo="#c02418"),
           torso=dict(pattern=("nylon", LIME), open=True, tucked=False, ease=.016, edge="#ff6a14", under=("rib", "#e8e6e2"), edge_deg=34, inner_deg=26, decals=hivis(LIME), panels=[]),
           sleeves=dict(length="none"), hands=dict(glove="#c89858"),
           legs=dict(pattern=("solid", "#a88a5c", .07), fit="loose", decals=[("seam",), ("kneepad", "#8a7048"), ("cargo", .74, .60), ("stain", .2, .7, 8, 6, "#6a5638")]),
           shoes=dict(kind="boot", colour="#7a4a26", detail="laces scuff", sole="#2a2420", welt="#c8a870", lace="#e8d8b0"),
           extras=[dict(kind="belt", colour="#8a5a30", z=.955, width=.055, out=.012, buckle="#c0c4c8", gear=[(62, "tools", "#8a5a30"), (-66, "tools", "#7a4e28"), (-98, "hammer", "#c89a5a"), (28, "tape", "#e8b818")]),
                   dict(kind="goggles", z=1.750, zb=1.725, out=.034, lens="#a8c0c4", colour="#30343a"), dict(kind="watch", colour="#1a1a1c", face="#8aa0a8")])

    person("odell", "Reggie Odell", 1.88, "male",
           sex="m", build="broad", skin="#4a2e20",
           face=dict(iris="#1e120a", brow="#0c0806", lip="#6a3a30"),
           hair=dict(style="short", colour="#0e0b0a", lift=.006, side=.004, back=.004, front=.004, cut_above=1.735, curl=1, count=700, length=3),
           hat=dict(kind="hardhat", colour="#f07818", stripe=TAPE),
           torso=dict(pattern=("nylon", LIME), tucked=False, ease=.034, bulk=.012,
                      panels=[(("nylon", "#1c2230"), .775, .885)], decals=[("zip", 0, .78, 1.49, "#20242c")] + hivis(LIME) + [("box", 34, 1.22, 24, .09, "#b0c818", 1.0, "#8a9c14"), ("box", -34, 1.22, 24, .09, "#b0c818", 1.0, "#8a9c14")],
                      collar=dict(colour="#1c2230", rows=[(1.455, .128, .100), (1.525, .094, .082)], lo=24, hi=336, step=20)),
           sleeves=dict(pattern=("nylon", LIME), fit=.030, cuff="#1c2230", decals=[("band", .30, .345, TAPE), ("band", .62, .665, TAPE), ("band", .90, 1.0, "#1c2230")]), hands=dict(glove="#e8742a"),
           legs=dict(pattern=("nylon", "#1c2230"), fit="loose", decals=[("seam",), ("bunch",)]),
           shoes=dict(kind="boot", colour="#2e2a28", detail="laces toecap", toe="#4a4644", sole="#141212", lace="#d8b040"),
           extras=[dict(kind="earmuffs", colour="#d02818", out=.016), dict(kind="sledge")])

    person("santos", "Manny Santos", 1.74, "male",
           sex="m", build="stocky", skin="#a06a48",
           face=dict(iris="#24140c", brow="#120c0a", beard="#1a1210"),
           hair=dict(style="short", colour="#16100e", lift=.010, side=.006, back=.006, front=.006, cut_above=1.735, count=700),
           hat=dict(kind="bandana", colour="#1e3a78"),
           torso=dict(pattern=("denim", "#6a7884", "#94a2ae"), tucked=True, ease=.016, lower=("solid", "#5a4a3a", .08),
                      panels=[(("leather", "#8a6238"), .86, 1.36, -46, 46)], decals=[("line", -46, 1.36, 46, 1.36, 2, "#5a3c20"), ("line", 46, .86, 46, 1.36, 1.6, "#5a3c20"), ("line", -46, .86, -46, 1.36, 1.6, "#5a3c20"),
                      ("box", 0, 1.24, 32, .08, "#7a5630", 1, "#5a3c20"), ("stain", 20, 1.05, 14, .06, "#2a2018", .4), ("stain", -26, 1.18, 10, .05, "#2a2018", .4), ("collar_points", "#6a7884", 15, 1.49, .04)]),
           skirt=dict(pattern=("leather", "#8a6238"), top=.95, hem=.52, flare=.06, span=(-66, 66), n=10, rings=4, ease=.022),
           sleeves=dict(pattern=("denim", "#6a7884", "#94a2ae"), length="long", fit=.020, decals=[("band", .62, 1.0, "#a87840")], cuff="#a87840"), hands=dict(glove="#a87840"),
           legs=dict(pattern=("solid", "#5a4a3a", .08), fit="loose", decals=[("seam",), ("stain", .3, .4, 9, 8, "#2a2018")]),
           shoes=dict(kind="boot", colour="#3a2a20", detail="laces scuff", sole="#141210"),
           extras=[dict(kind="weldmask", colour="#2e3a34", tip=84, dz=.010), dict(kind="ribbon", path=[(30, 1.35), (52, 1.44), (120, 1.455), (180, 1.30)], w=.022, colour="#6a4828"),
                   dict(kind="ribbon", path=[(-30, 1.35), (-52, 1.44), (-120, 1.455), (-180, 1.30)], w=.022, colour="#6a4828")])

    ORANGE_CO = ("solid", "#e0681c", .05)
    person("nguyen", "Kim Nguyen", 1.64, "female",
           sex="f", build="slim", skin="#e2b48c",
           face=dict(iris="#22140c", brow="#18100e", lip="#b06a60"),
           hair=dict(style="long", open="face", colour="#141012", light="#3a343a", lift=.010, side=.012, back=.012, front=.008, bottom=1.575, cut_above=1.735, shine=True),
           hat=dict(kind="hardhat", colour="#2468c0", stripe=TAPE, logo="#e8c020"),
           torso=dict(pattern=ORANGE_CO, tucked=True, lower=ORANGE_CO, ease=.018,
                      decals=[("zip", 0, .90, 1.48, "#4a4c50"), ("band", 1.14, 1.185, TAPE), ("pockets", 1.31, 24, .075, 34), ("collar_points", "#c85a14", 15, 1.49, .04), ("box", 34, 1.36, 20, .014, "#f0ece0")]),
           sleeves=dict(pattern=ORANGE_CO, length="pushed", roll=.012, fit=.018, decals=[("band", .30, .35, TAPE)]), hands=dict(glove="#2a2c30", fingerless=True),
           legs=dict(pattern=ORANGE_CO, fit="straight", decals=[("seam",), ("cargo", .74, .6), ("bunch",)]),
           shoes=dict(kind="boot", colour="#2a2624", detail="laces", sole="#121010", lace="#e8c020"),
           extras=[dict(kind="belt", colour="#20242a", z=.985, width=.05, out=.008, buckle="#b8bcc0", gear=[(-70, "drill", "#e0b010"), (74, "tools", "#2a2c30"), (-112, "radio", "#161618"), (34, "tape", "#d8d8d4")]),
                   dict(kind="rope", colour="#e8d020", turns=2), dict(kind="goggles", z=1.748, zb=1.724, out=.032, lens="#e0c878", colour="#1c1e22")])

    # ============================================================================================
    # Speed: runners and players
    # ============================================================================================
    person("rourke", "Shane Rourke", 1.80, "male",
           sex="m", build="lean", skin="#f0c4a4",
           face=dict(iris="#5a90a8", brow="#a8602c", freckles="#c07a4a", beard="#b86a34"),
           hair=dict(style="short", colour="#b8622a", light="#e09a58", lift=.022, side=.012, back=.012, front=.012, count=900, length=6),
           torso=dict(pattern=("nylon", "#1a8a6a"), tucked=False, ease=.012, decals=[("vneck", 1.41, 30, "#f0c4a4"), ("vstripe", 62, 84, .775, 1.43, "#f0f0ec"), ("vstripe", -84, -62, .775, 1.43, "#f0f0ec"),
                      ("box", 0, 1.17, 62, .165, "#f6f4ee", 1, "#c8c4ba"), ("text", 0, 1.165, "417", 4, "#16181c"), ("box", 0, 1.235, 62, .030, "#d02828"), ("text", 0, 1.235, "FUN RUN", 1, "#ffffff")]),
           sleeves=dict(length="none"), legs=dict(pattern=("nylon", "#143a6a"), hem=.74, fit="loose", bare_below=True, decals=[("sock", .19, "#f0eee8")]),
           shoes=dict(kind="sneaker", colour="#f0f0ec", detail="laces swoosh", accent="#e04020", sole="#e8e4da", sock="#f0eee8", lace="#f0a020"),
           extras=[dict(kind="headband", colour="#f0f0ec", stripe="#d02828", z=1.728, h=.030, out=.017), dict(kind="watch", colour="#16181c", face="#a8b8a0")])

    person("okoro", "Ada Okoro", 1.74, "female",
           sex="f", build="athletic", skin="#3e261a",
           face=dict(iris="#1a0e08", brow="#0a0706", lip="#6a342c"),
           hair=dict(style="sleek", open="sleek", colour="#0d0a0a", lift=.010, side=.007, back=.009, bottom=1.6, angle=80, shine=True, lines=True, ponytail=dict(tie="#f0c020")),
           torso=dict(pattern=("nylon", "#d8202c"), tucked=True, lower=("nylon", "#161820"), waist=.99, ease=.003, panels=[("#3e261a", .99, 1.14)],
                      decals=[("band", 1.14, 1.16, "#f0c020"), ("vstripe", 66, 80, 1.16, 1.42, "#f0c020"), ("vstripe", -80, -66, 1.16, 1.42, "#f0c020"), ("vneck", 1.37, 30, "#3e261a"),
                              ("band", .955, .99, "#d8202c")]),
           sleeves=dict(length="none"), legs=dict(pattern=("nylon", "#161820"), hem=.70, fit="tight", bare_below=True, decals=[("stripe", "#d8202c", 2)]),
           shoes=dict(kind="sneaker", colour="#f0c020", detail="laces swoosh", accent="#d8202c", sole="#f0eee8", lace="#ffffff"),
           extras=[dict(kind="ribbon", path=[(4, 1.24), (24, 1.40), (75, 1.470), (180, 1.476), (-75, 1.470), (-24, 1.40), (-4, 1.24)], w=.018, colour="#2050b0", stripe="#f0f0f0", out=.009),
                   dict(kind="item", theta=0, z=1.215, size=(.050, .008, .050), colour="#e8b830", face="#f8dc78", face_z=0, out=.010), dict(kind="studs", colour="#f0c84a")])

    SHELL = ("nylon", "#1a9a9a")
    person("pell", "Barb Pell", 1.65, "female",
           sex="f", build="average", skin="#eebda0",
           face=dict(iris="#3a78a0", brow="#9a7a50", lip="#e05a80"),
           hair=dict(style="bob", open="bob", colour="#d8bc80", light="#f4e4b8", lift=.036, side=.030, back=.032, front=.026, bottom=1.585, curls=.010, curl=1.2, cut_above=None),
           torso=dict(pattern=SHELL, tucked=False, ease=.034, decals=[("zip", 0, .78, 1.49, "#f0f0f0"), ("band", 1.22, 1.30, "#e0409a"), ("band", 1.30, 1.325, "#f0e040"), ("line", 0, 1.10, 90, 1.24, 6, "#7a40b0"), ("line", 0, 1.10, -90, 1.24, 6, "#7a40b0"), ("band", .775, .81, ("rib", "#167a7a"))],
                      collar=dict(colour="#e0409a", rows=[(1.455, .124, .098), (1.53, .090, .080)], lo=26, hi=334, step=20)),
           sleeves=dict(pattern=SHELL, fit=.032, cuff="#e0409a", decals=[("band", .30, .46, "#e0409a"), ("band", .46, .50, "#f0e040"), ("band", .92, 1.0, ("#167a7a"))]),
           legs=dict(pattern=SHELL, fit="baggy", decals=[("stripe", "#e0409a", 4), ("bunch",)]), shoes=dict(kind="chunky", colour="#f6f4f0", detail="laces panel", accent="#e0409a", accent2="#1a9a9a", sole="#f0eee8"),
           extras=[dict(kind="visor", colour="#f4f2ee", bill="#e0409a", out=.038, z=1.742), dict(kind="item", theta=56, z=.90, size=(.075, .034, .10), colour="#e8c020", face="#2a2c30", face_z=0),
                   dict(kind="cord", path=[(56, .955), (40, 1.20), (30, 1.40), (60, 1.468)], r=.0022, colour="#1a1a1c", n=3), dict(kind="hoops", colour="#e8c050", r=.014, th=.003, segs=10)])

    JERSEY = ("nylon", "#5a2a9a")
    person("vukic", "Luka Vukic", 1.90, "male",
           sex="m", build="athletic", skin="#e6b896",
           face=dict(iris="#6a5a3a", brow="#2a1c14", beard="#3a2a20"),
           hair=dict(style="short", colour="#33241a", lift=.020, side=.007, back=.007, front=.014, fade=1.70, fade_col="#8a6a56", count=1000, length=5),
           torso=dict(pattern=JERSEY, tucked=False, ease=.030, 
                      decals=[("vneck", 1.40, 32, "#e6b896"), ("vstripe", 66, 88, .775, 1.44, "#f0b020"), ("vstripe", -88, -66, .775, 1.44, "#f0b020"), ("line", 66, .78, 66, 1.44, 1.4, "#ffffff"), ("line", -66, .78, -66, 1.44, 1.4, "#ffffff"), ("text", 0, 1.33, "HAWKS", 2, "#f0b020"), ("text", 0, 1.17, "23", 6, "#ffffff"),
                              ("line", 0, 1.395, 32, 1.50, 2.4, "#f0b020"), ("line", 0, 1.395, -32, 1.50, 2.4, "#f0b020")]),
           sleeves=dict(length="none", decals=[("band", .60, .66, "#f0f0ee")]), legs=dict(pattern=JERSEY, hem=.50, fit="baggy", ease=.012, bare_below=True, decals=[("stripe", "#f0b020", 6), ("sock", .27, "#f0eee8", 1)]),
           shoes=dict(kind="hightop", colour="#f2f0ec", detail="laces panel swoosh", accent="#5a2a9a", accent2="#f0b020", sole="#e8e4dc"),
           extras=[dict(kind="headband", colour="#5a2a9a", z=1.728, h=.034, out=.015)])

    KIT = ("nylon", "#f0c818")
    person("tran", "Mia Tran", 1.66, "female",
           sex="f", build="athletic", skin="#dca87c",
           face=dict(iris="#2a180e", brow="#1a1210", lip="#b86a5c"),
           hair=dict(style="sleek", open="sleek", colour="#1a1214", light="#4a3a3a", lift=.012, side=.009, back=.011, bottom=1.6, angle=80, shine=True, ponytail=dict(tie="#1a7a40")),
           torso=dict(pattern=KIT, tucked=False, ease=.024, decals=[("vstripe", -9, 9, .775, 1.45, "#1a7a40"), ("text", 0, 1.23, "9", 6, "#ffffff"), ("shield", 32, 1.36, 5, "#1a7a40"), ("collar_points", "#1a7a40", 16, 1.49, .035), ("stain", -40, .95, 16, .05, "#4a6a24", .4)]),
           sleeves=dict(pattern=KIT, length="short", fit=.018, hem="#1a7a40"), hands=dict(),
           legs=dict(pattern=("nylon", "#1a7a40"), hem=.68, fit="loose", bare_below=True, decals=[("sock", .44, "#f0c818"), ("stain", .2, .52, 8, 5, "#6a5a30")]),
           shoes=dict(kind="sneaker", colour="#17181a", detail="laces stripes3", accent="#f4f4f0", sole="#e8e4dc", lace="#f4f4f0"),
           extras=[dict(kind="headband", colour="#1a7a40", z=1.745, h=.018, out=.016), dict(kind="armband", colour="#f4f4f0", at=.22, len=.10)])

    # ============================================================================================
    # Apothecary: doctors and scientists
    # ============================================================================================
    COAT = ("solid", "#efeee9", .025)
    coat_skirt = lambda hem=.50, **k: dict(dict(pattern=COAT, top=.80, hem=hem, flare=.13, open=26, ease=.026, rings=4, decals=[("folds", .16)]), **k)    # noqa: E731
    coat_collar = dict(colour="#e2e1da", rows=[(1.45, .138, .104), (1.52, .112, .088), (1.56, .094, .080)], lo=42, hi=318, step=20, th=.014)
    lapels = [("line", 20, 1.24, 38, 1.44, 2.2, "#c8c7c0"), ("line", -20, 1.24, -38, 1.44, 2.2, "#c8c7c0"), ("line", 38, 1.44, 26, 1.46, 1.6, "#c8c7c0"), ("line", -38, 1.44, -26, 1.46, 1.6, "#c8c7c0"), ("pockets", .90, 26, .11, 40)]
    STETH = [dict(kind="cord", path=[(14, 1.17), (17, 1.30), (30, 1.42), (80, 1.474), (180, 1.482), (-80, 1.474), (-30, 1.42), (-17, 1.30), (-6, 1.20)], r=.0050, colour="#2a2c34", out=.010, per=3),
             dict(kind="item", theta=14, z=1.150, size=(.032, .012, .032), colour="#b8bcc2", face="#e8eaec", face_z=0, out=.010)]

    person("whitlock", "Dr. Eleanor Whitlock", 1.68, "female",
           sex="f", build="average", skin="#f0cdb8",
           face=dict(iris="#5a7a8a", brow="#8a8078", lip="#b0564e"),
           hair=dict(style="bob", open="bob", colour="#b8b4ae", light="#eceae6", dark="#6a6662", lift=.022, side=.018, back=.022, front=.018, bottom=1.575, shine=True, part=24),
           glasses=dict(kind="oval", colour="#8a7038"),
           torso=dict(pattern=COAT, open=True, tucked=False, ease=.026, flare=.04, edge="#d8d7d0", under=("solid", "#2a6a72", .05), collar=coat_collar,
                      decals=lapels + [("box", 34, 1.36, 14, .012, "#2a4a9a")]),
           skirt=coat_skirt(), sleeves=dict(pattern=COAT, fit=.022, cuff="#2a6a72"),
           legs=dict(pattern=("solid", "#3a3c44", .04), fit="straight", decals=[("crease",)]), shoes=dict(kind="loafer", colour="#3a2420", detail="moc shine"),
           extras=STETH + [dict(kind="item", theta=-36, z=1.31, size=(.052, .006, .070), colour="#f4f4f0", face="#c09a88", face_z=.12), dict(kind="item", theta=38, z=1.345, size=(.008, .010, .05), colour="#c02020"),
                           dict(kind="item", theta=42, z=1.345, size=(.008, .010, .05), colour="#1a2a6a"), dict(kind="studs", colour="#f0ece0")])

    person("banerjee", "Dr. Anil Banerjee", 1.76, "male",
           sex="m", build="average", skin="#9a6a46",
           face=dict(iris="#1e120a", brow="#14100e", beard="#1a1412"),
           hair=dict(style="short", open="receding", colour="#1c1716", light="#4a4340", lift=.024, side=.014, back=.014, front=.012, curl=.8, curls=.006, count=900, grey=.25),
           torso=dict(pattern=COAT, open=True, tucked=False, ease=.028, flare=.04, edge="#d8d7d0", under=("check", "#c8d4e0", "#8aa0bc", 6), collar=coat_collar,
                      decals=lapels + [necktie("#a86a1c"), ("collar_points", "#d4dee8", 11, 1.48, .03), ("stain", 48, 1.08, 8, .035, "#b89a28", .7), ("stain", -44, .98, 7, .03, "#4a8a5a", .6), ("stain", 58, 1.20, 5, .02, "#7a4a9a", .6)]),
           skirt=coat_skirt(decals=[("folds", .16)]), sleeves=dict(pattern=COAT, fit=.024, cuff="#c8d4e0", decals=[("band", .955, 1.0, "#c8b870")]),
           legs=dict(pattern=("cord", "#6a5236"), fit="straight"), shoes=dict(kind="wallabee", colour="#5a4028", detail="laces suede moc", sole="#c8b088"),
           extras=[dict(kind="goggles", z=1.745, zb=1.71, out=.018, lens="#a8c8c0", colour="#3a4a44")]
           + [dict(kind="item", theta=30 + 5 * k, z=1.335 + .004 * (k % 2), size=(.013, .013, .062), colour="#dce8ea", face=c, face_z=-.2, out=.004) for k, c in enumerate(("#38b050", "#d84a30", "#3a70d0"))])

    SCRUBS = ("solid", "#2e8a74", .06)
    person("adeyemi", "Dr. Joseph Adeyemi", 1.82, "male",
           sex="m", build="athletic", skin="#54331f",
           face=dict(iris="#1c100a", brow="#0c0806", lip="#7a4438"),
           hair=dict(style="short", colour="#100c0b", lift=.004, side=.003, back=.003, front=.003, curl=1, cut_above=1.73, count=600, length=3),
           hat=dict(kind="scrubcap", colour="#2a6a9a", dots="#f0d860"),
           torso=dict(pattern=SCRUBS, tucked=False, ease=.026, decals=[("vneck", 1.38, 15, "#54331f"), ("line", 0, 1.375, 16, 1.49, 2, "#1e6454"), ("line", 0, 1.375, -16, 1.49, 2, "#1e6454"), ("box", 32, 1.29, 24, .085, "#2a7e6a", 1, "#1e6454"),
                              ("stain", -18, 1.08, 9, .04, "#5a1a18", .55), ("stain", -6, 1.00, 5, .025, "#5a1a18", .5)]),
           sleeves=dict(pattern=SCRUBS, length="short", fit=.024), hands=dict(glove="#dfe4d8"),
           legs=dict(pattern=SCRUBS, fit="loose", decals=[("seam",), ("bunch",)]), shoes=dict(kind="mule", colour="#e8e6e0", sole="#d0ccc2", detail=""),
           extras=[dict(kind="facemask", colour="#a8d0d8"), dict(kind="item", theta=-34, z=.90, size=(.028, .014, .046), colour="#1a1a1c"), dict(kind="item", theta=32, z=1.325, size=(.050, .006, .064), colour="#f4f4f0", face="#54331f", face_z=.12),
                   dict(kind="watch", colour="#20242a", face="#d0d8d8")])

    person("lund", "Dr. Freya Lund", 1.73, "female",
           sex="f", build="slim", skin="#f6dccb",
           face=dict(iris="#6aa0b8", brow="#c0a070", lip="#c87a70"),
           hair=dict(style="sleek", open="sleek", colour="#dcc48c", light="#f6ecc8", dark="#9a8048", lift=.012, side=.009, back=.011, bottom=1.6, angle=80, shine=True, bun=[(0, .085, 1.755, .040)], scrunchie="#2a4a6a"),
           torso=dict(pattern=("solid", "#e8ece8", .025), tucked=True, lower=("solid", "#e8ece8", .025), ease=.020,
                      panels=[(("nylon", "#e8c41c"), .86, 1.37, -58, 58)], decals=[("line", -58, 1.37, 58, 1.37, 2, "#a8880c"), ("line", 58, .86, 58, 1.37, 1.6, "#a8880c"), ("line", -58, .86, -58, 1.37, 1.6, "#a8880c"),
                      ("oval", 0, 1.27, 15, .055, "#141414"), ("oval", 0, 1.27, 5, .018, "#e8c41c"), ("line", -5, 1.255, -2, 1.27, 2.2, "#e8c41c"), ("line", 5, 1.255, 2, 1.27, 2.2, "#e8c41c"), ("line", 0, 1.29, 0, 1.275, 2.2, "#e8c41c"),
                      ("stain", 24, 1.05, 10, .05, "#6a8a1c", .5)]),
           skirt=dict(pattern=("nylon", "#e8c41c"), top=.96, hem=.34, flare=.08, span=(-82, 82), n=12, rings=4, ease=.022, decals=[("folds", .2)]),
           sleeves=dict(pattern=("solid", "#e8ece8", .025), fit=.024, decals=[("band", .60, 1.0, "#2a9a88")], cuff="#1e7a6c"), hands=dict(glove="#2a9a88"),
           legs=dict(pattern=("solid", "#e8ece8", .025), fit="straight", tucked=True), shoes=dict(kind="riding", colour="#22262a", detail="shine", sole="#d8c030", welt="#d8c030"),
           extras=[dict(kind="respirator", z=1.415), dict(kind="ribbon", path=[(40, 1.36), (56, 1.44), (120, 1.455), (180, 1.33)], w=.02, colour="#c8a410"), dict(kind="ribbon", path=[(-40, 1.36), (-56, 1.44), (-120, 1.455), (-180, 1.33)], w=.02, colour="#c8a410")])

    TUNIC = ("solid", "#e6e8e4", .03)
    person("koenig", "Dr. Otto Koenig", 1.71, "male",
           sex="m", build="slim", skin="#efc8b4",
           face=dict(iris="#6a98a0", brow="#dcd8d0", beard="#dcd8d0"),
           hair=dict(style="short", open="receding", colour="#dedad2", light="#ffffff", dark="#8a867e", lift=.050, side=.044, back=.040, front=.012, curl=1.0, curls=.022, clump=.006),
           glasses=dict(kind="round", colour="#2a2a2c", lens="#a8bcb8"),
           torso=dict(pattern=TUNIC, tucked=False, ease=.026, flare=.03, decals=[("line", -22, .78, -22, 1.47, 1.5, "#a8aaa4"), ("buttons", -28, .84, 1.42, 7, "#2a2c30", 1.8), ("box", 34, 1.31, 22, .07, "#dcded8", 1, "#a8aaa4"), ("stain", 24, 1.02, 14, .06, "#3a3428", .45), ("stain", 50, 1.16, 9, .04, "#6a7a28", .5)],
                      collar=dict(colour="#d8dad4", rows=[(1.455, .118, .094), (1.545, .076, .070)], lo=10, hi=350, step=20)),
           skirt=dict(pattern=TUNIC, top=.80, hem=.42, flare=.13, rings=4, ease=.022, decals=[("folds", .2), ("stripe", .44, .8, "#a8aaa4")]),
           sleeves=dict(pattern=TUNIC, fit=.024, decals=[("band", .60, 1.0, "#1c1d20")], cuff="#121214"), hands=dict(glove="#1c1d20"),
           legs=dict(pattern=("solid", "#4a463e", .05), fit="straight", decals=[("crease",)]), shoes=dict(kind="dress", colour="#201a18", detail="laces scuff", eyelets=4),
           extras=[dict(kind="item", theta=30, z=1.35, size=(.010, .012, .06), colour="#c8ccd0"), dict(kind="item", theta=38, z=1.345, size=(.016, .014, .060), colour="#c8e8c0", face="#50d060", face_z=-.2)])

    # ============================================================================================
    # Sleuthing: reporters, private eyes, detectives
    # ============================================================================================
    TRENCH = ("solid", "#b09468", .05)
    person("malone", "Jack Malone", 1.83, "male",
           sex="m", build="average", skin="#dcae90",
           face=dict(iris="#5a7078", brow="#2a201a", beard="#3a3029"),
           hair=dict(style="short", colour="#2e241e", lift=.010, side=.006, back=.006, front=.006, cut_above=1.735, count=700),
           hat=dict(kind="fedora", colour="#4c4138", band="#1a1614", brim=.060),
           torso=dict(pattern=TRENCH, open=True, tucked=False, ease=.030, flare=.05, edge="#8a7450", under=("solid", "#e4e0d6", .03),
                      collar=dict(colour="#9e845a", rows=[(1.45, .145, .110), (1.53, .124, .098), (1.60, .126, .104)], lo=40, hi=320, step=20, th=.018),
                      decals=[necktie("#5a1a20", None, True, 1.40), ("collar_points", "#f0ece2", 11, 1.48, .03), ("line", 24, 1.22, 46, 1.42, 2.4, "#8a7450"), ("line", -24, 1.22, -46, 1.42, 2.4, "#8a7450"), ("buttons", 34, .98, 1.20, 3, "#4a3820", 2), ("buttons", -34, .98, 1.20, 3, "#4a3820", 2)]),
           skirt=dict(pattern=TRENCH, top=.80, hem=.36, flare=.17, open=24, ease=.032, rings=5, decals=[("folds", .25)]),
           sleeves=dict(pattern=TRENCH, fit=.026, cuff="#8a7450", decals=[("band", .84, .875, "#8a7450")]),
           legs=dict(pattern=("solid", "#4a4640", .05), fit="straight", decals=[("crease",), ("bunch",)]), shoes=dict(kind="dress", colour="#2a1c14", detail="laces brogue scuff", eyelets=4),
           extras=[dict(kind="belt", colour="#9e845a", z=1.03, width=.045, out=.008, buckle="#4a3820"), dict(kind="boards", colour="#a88c60")])

    BLAZER = ("solid", "#b81c34", .04)
    person("hart", "Vivian Hart", 1.71, "female",
           sex="f", build="slim", skin="#ecc2a2",
           face=dict(iris="#4a7a52", brow="#6a3c20", lip="#c01c30"),
           hair=dict(style="long", open="face", colour="#a8522a", light="#e09a5a", dark="#5a2410", lift=.040, side=.032, back=.034, front=.030, bottom=1.52, curl_locks=dict(wave=.16, sway=2.4, depth=.004, coil=.005), rag=.012, flare=.03, shine=True),
           torso=dict(pattern=BLAZER, open=True, tucked=False, ease=.022, bulk=.004, flare=.03, edge="#8a1024", under=("solid", "#f2eee4", .03),
                      collar=dict(colour="#a0162c", rows=[(1.45, .134, .102), (1.52, .106, .086)], lo=44, hi=316, step=20),
                      decals=[("line", 22, 1.16, 40, 1.42, 2.2, "#7a0e20"), ("line", -22, 1.16, -40, 1.42, 2.2, "#7a0e20"), ("buttons", 22, .92, 1.12, 3, "#e0b850", 2.2), ("pockets", .92, 22, .02, 46)]),
           skirt=dict(pattern=("solid", "#1c1a20", .04), top=.86, hem=.55, flare=.02, rings=4, ease=.004),
           sleeves=dict(pattern=BLAZER, fit=.020, shoulder=.016, cuff="#f2eee4", decals=[("band", .955, .975, "#e0b850")]), hands=dict(nails="#c01c30"),
           legs=dict(pattern=None, tights=("solid", "#b08468", .02)), shoes=dict(kind="pump", colour="#1c1a20", detail="shine"),
           extras=[dict(kind="ribbon", path=[(3, 1.22), (20, 1.38), (70, 1.470), (180, 1.476), (-70, 1.470), (-20, 1.38), (-3, 1.22)], w=.010, colour="#1a3a8a", out=.008),
                   dict(kind="item", theta=0, z=1.175, size=(.062, .005, .085), colour="#f6f4ee", face="#c86a3a", face_z=.08, out=.012), dict(kind="item", theta=0, z=1.205, size=(.062, .006, .016), colour="#c01c20", out=.013),
                   dict(kind="chain", colour="#f0ece0", r=.060, z=1.515, th=.005, segs=18), dict(kind="studs", colour="#e0b850"), dict(kind="item", theta=52, z=.95, size=(.038, .018, .070), colour="#24262a", face="#a8acb0", out=.004)])

    CANVAS = ("solid", "#8a8258", .08)
    person("fitch", "Gus Fitch", 1.72, "male",
           sex="m", build="stocky", skin="#e6b298",
           face=dict(iris="#6a5230", brow="#b0a89c", beard="#b8b0a6"),
           hair=dict(style="short", open="receding", colour="#b0a89e", light="#dcd6cc", lift=.010, side=.010, back=.010, front=.006, cut_above=1.735, count=600),
           hat=dict(kind="flatcap", colour="#6a5a48", pattern=("plaid", "#6a5a48", [(0, 3, "#3a3026", .6), (7, 1, "#b0a084", .5)], 12)),
           glasses=dict(kind="thick", colour="#3a2a1c"),
           torso=dict(pattern=CANVAS, open=True, tucked=False, ease=.030, edge="#5a5438", edge_deg=30, inner_deg=20, under=("check", "#d8c8a0", "#a88858", 7),
                      decals=[("pockets", 1.31, 24, .08, 44), ("pockets", 1.18, 28, .10, 46), ("pockets", .92, 34, .13, 48), ("collar_points", "#d8c8a0", 14, 1.49, .035), ("stain", 4, 1.10, 4, .02, "#5a2a14", .5)]),
           sleeves=dict(pattern=("check", "#d8c8a0", "#a88858", 7), length="pushed", roll=.014, fit=.022, hair=True),
           legs=dict(pattern=("cord", "#5a4632"), fit="loose", decals=[("bunch",)]), shoes=dict(kind="wallabee", colour="#4a3424", detail="laces scuff", sole="#2a221c"),
           extras=[dict(kind="camera", z=1.16, flash=True)]
           + [dict(kind="item", theta=a, z=1.335, size=(.018, .018, .034), colour="#1a1a1c", face="#e8b820", face_z=0) for a in (34, 42, 50)] + [dict(kind="watch", colour="#5a3a20", face="#e8e4d8")])

    CAMEL = ("solid", "#7a5a3a", .05)
    person("baptiste", "Simone Baptiste", 1.75, "female",
           sex="f", build="athletic", skin="#62402c",
           face=dict(iris="#24140c", brow="#0e0a08", lip="#7a3a34"),
           hair=dict(style="short", open="pixie", colour="#120e0d", light="#3a302c", lift=.024, side=.014, back=.014, front=.012, curl=1.0, curls=.007, count=1200, length=3),
           torso=dict(pattern=CAMEL, open=True, tucked=False, ease=.022, flare=.04, edge="#5a4028", under=("rib", "#1c1a1e"), neck="#1c1a1e", neck_r=.054,
                      collar=dict(colour="#6a4c30", rows=[(1.45, .136, .104), (1.555, .100, .086)], lo=42, hi=318, step=20),
                      decals=[("line", 22, 1.12, 42, 1.42, 2.4, "#4e3622"), ("line", -22, 1.12, -42, 1.42, 2.4, "#4e3622"), ("buttons", 24, .92, 1.08, 2, "#2a1c10", 2), ("pockets", .92, 26, .02, 46)]),
           skirt=dict(pattern=CAMEL, top=.80, hem=.42, flare=.14, open=26, ease=.024, rings=4, decals=[("folds", .22)]),
           sleeves=dict(pattern=CAMEL, fit=.018, cuff="#1c1a1e"),
           legs=dict(pattern=("solid", "#34343c", .05), fit="straight", decals=[("crease",)]), shoes=dict(kind="boot", colour="#241a16", detail="shine zipper"),
           extras=[dict(kind="belt", colour="#1a1412", z=.985, buckle="#c8a850", under=True, gear=[(24, "badge", "#e0b840")]), dict(kind="item", theta=16, z=.985, size=(.034, .010, .044), colour="#1a1412", face="#e8c048", face_z=0, out=.012),
                   dict(kind="hoops", colour="#d8b048", r=.012, th=.003, segs=10), dict(kind="watch", colour="#2a1c14", face="#e8e4d8")])

    person("yoon", "Danny Yoon", 1.77, "male",
           sex="m", build="lean", skin="#e8be98",
           face=dict(iris="#22140c", brow="#17110f", beard="#2a201c"),
           hair=dict(style="short", colour="#16110f", light="#3e3632", lift=.028, side=.014, back=.014, front=.022, part=-26, count=1000, length=8),
           glasses=dict(kind="rect", colour="#1a1a1c"),
           torso=dict(pattern=("stripes", "#e4e8ee", "#d8dee8", 4, 1), tucked=True, lower=("solid", "#5a5648", .05), ease=.022,
                      decals=[("line", 0, .99, 0, 1.46, 1, "#b8bec8"), necktie("#d8a020", None, True, 1.38, 1.02), ("collar_points", "#eef0f4", 15, 1.49, .042), ("stain", -20, 1.17, 6, .03, "#6a4424", .5), ("box", 34, 1.31, 22, .065, "#dce2ea", 1, "#b0b8c4")]),
           sleeves=dict(pattern=("stripes", "#e4e8ee", "#d8dee8", 4, 1), length="pushed", roll=.016, fit=.024),
           legs=dict(pattern=("solid", "#5a5648", .05), fit="straight", decals=[("pleats",), ("crease",), ("bunch",)]), shoes=dict(kind="loafer", colour="#5a3a24", detail="moc scuff"),
           extras=[dict(kind="belt", colour="#3a2618", z=.985, buckle="#c0a050"), dict(kind="ribbon", path=[(30, .99), (33, 1.20), (44, 1.42), (100, 1.462), (150, 1.30), (165, .99)], w=.026, colour="#7a1c24"),
                   dict(kind="ribbon", path=[(-30, .99), (-33, 1.20), (-44, 1.42), (-100, 1.462), (-150, 1.30), (-165, .99)], w=.026, colour="#7a1c24"), dict(kind="satchel", colour="#6a4a2c"),
                   dict(kind="item", theta=28, z=1.355, size=(.070, .006, .040), colour="#f8f6ee", face="#c02020", face_z=0), dict(kind="item", theta=38, z=1.330, size=(.008, .010, .060), colour="#e8b820")])

    # ============================================================================================
    # Faith
    # ============================================================================================
    CASSOCK = ("solid", "#1a191d", .05)
    person("doyle", "Father Michael Doyle", 1.79, "male",
           sex="m", build="average", skin="#eec0a8",
           face=dict(iris="#5a86a8", brow="#d0ccc4"),
           hair=dict(style="short", colour="#d8d4cc", light="#ffffff", dark="#8e8a84", lift=.018, side=.010, back=.010, front=.012, part=30, count=900, length=8, shine=True),
           torso=dict(pattern=CASSOCK, tucked=False, ease=.016, neck="#1a191d", neck_r=.055, decals=[("line", 0, .775, 0, 1.49, 1.2, "#060607"), ("buttons", 0, .80, 1.44, 14, "#4a4850", 1.5)]),
           skirt=dict(pattern=CASSOCK, top=.93, hem=.13, flare=.17, rings=7, n=18, ease=.018, decals=[("folds", .7), ("buttons", .5, 12, "#4a4850")]),
           sleeves=dict(pattern=CASSOCK, fit=.018, cuff="#f0eee8"), legs=dict(pattern=BLACK, fit="straight"), shoes=dict(kind="dress", colour="#141214", detail="laces shine", eyelets=4),
           extras=[dict(kind="belt", colour="#0e0d10", z=1.02, width=.075, out=.006), dict(kind="ribbon", path=[(34, 1.02), (34, .80)], w=.05, colour="#0e0d10", out=.012),
                   dict(kind="item", theta=0, z=1.512, size=(.040, .010, .030), colour="#f8f6f0", out=-.002), dict(kind="cross", theta=0, z=1.20, h=.095, th=.012, colour="#d8b048"),
                   dict(kind="cord", path=[(0, 1.24), (20, 1.40), (70, 1.470), (180, 1.478), (-70, 1.470), (-20, 1.40), (0, 1.24)], r=.0025, colour="#d8b048", n=3)])

    person("agnes", "Sister Agnes Keane", 1.65, "female",
           sex="f", build="average", skin="#f0c8b0",
           face=dict(iris="#6a8a6a", brow="#9a8a78", lip="#c08a7c"),
           hair=dict(style="long", open="face", colour="#17161a", light="#2a282e", dark="#08080a", lift=.024, side=.024, back=.026, front=.020, bottom=1.47, rag=0, clump=0, cloth=("solid", "#19181c", .04),
                     back_curtain=dict(bottom=1.10, rows=6, vol=.012, rag=.15)),
           torso=dict(pattern=CASSOCK, tucked=False, ease=.022, neck="#f2f0ea", neck_r=.054, panels=[(("linen", "#f2f0ea"), 1.375, 1.5, -64, 64)], decals=[("line", -64, 1.375, 64, 1.375, 1.4, "#b8b4aa")]),
           skirt=dict(pattern=CASSOCK, top=.98, hem=.14, flare=.18, rings=5, n=16, ease=.02, decals=[("folds", .7)]),
           sleeves=dict(pattern=CASSOCK, fit=.030, cuff="#0e0d10"), legs=dict(pattern=None, tights=BLACK), shoes=dict(kind="flat", colour="#121114", detail="shine"),
           extras=[dict(kind="coif", colour="#f4f2ec"), dict(kind="facemask", colour="#f2f0ea"), dict(kind="belt", colour="#0c0b0e", z=1.02, width=.03, out=.008),
                   dict(kind="cross", theta=0, z=1.235, h=.080, th=.010, colour="#c8ccd2"), dict(kind="cord", path=[(0, 1.265), (24, 1.40), (60, 1.455)], r=.002, colour="#a8acb2", n=3), dict(kind="cord", path=[(0, 1.265), (-24, 1.40), (-60, 1.455)], r=.002, colour="#a8acb2", n=3),
                   dict(kind="cord", path=[(60, 1.01), (56, .85), (62, .76), (70, .85), (74, 1.01)], r=.005, colour="#5a3420", out=.016, n=4), dict(kind="cross", theta=62, z=.735, h=.045, colour="#8a5a34")])

    FROCK = ("solid", "#1e1d21", .05)
    person("rosen", "Rabbi Eli Rosen", 1.77, "male",
           sex="m", build="average", skin="#ecc4a8",
           face=dict(iris="#4a3a24", brow="#4a3a2e", beard="#5a4636"),
           hair=dict(style="short", colour="#46362a", lift=.012, side=.010, back=.010, front=.008, cut_above=1.735, curl=.6, count=800),
           hat=dict(kind="blackhat", colour="#1a191c", band="#0c0b0d", brim=.064),
           glasses=dict(kind="round", colour="#8a7a50"),
           torso=dict(pattern=FROCK, open=True, tucked=False, ease=.024, flare=.04, edge="#0c0b0e", under=WHITE, collar=dict(colour="#17161a", rows=[(1.45, .134, .102), (1.52, .108, .086)], lo=44, hi=316, step=20),
                      decals=[("collar_points", "#f4f2ec", 13, 1.485, .036), ("buttons", 0, 1.0, 1.42, 6, "#d8d4ca", 1.1), ("line", 22, 1.12, 42, 1.42, 2.2, "#0a090c"), ("line", -22, 1.12, -42, 1.42, 2.2, "#0a090c")]),
           skirt=dict(pattern=FROCK, top=.80, hem=.42, flare=.14, open=25, ease=.026, rings=4, decals=[("folds", .4)]),
           sleeves=dict(pattern=FROCK, fit=.020, cuff="#f0eee8"), legs=dict(pattern=BLACK, fit="straight", decals=[("crease",)]), shoes=dict(kind="dress", colour="#161416", detail="laces shine", eyelets=4),
           extras=[dict(kind="belt", colour="#121114", z=.985, buckle="#a8a8a8", under=True)]
           + [dict(kind="cord", path=[(sg * (17 + 2 * q), .95), (sg * (19 + 3 * q), .80), (sg * (18 + 5 * q), .72)], r=.0024, colour="#f4f2ea", n=3, out=.018, per=2) for sg in (1, -1) for q in (0, 1)])

    THOBE = ("linen", "#ece4d2")
    person("rahman", "Imam Yusuf Rahman", 1.81, "male",
           sex="m", build="average", skin="#a8744e",
           face=dict(iris="#22140a", brow="#1c1512", beard="#241c18"),
           hair=dict(style="short", colour="#1a1412", lift=.008, side=.005, back=.005, front=.005, cut_above=1.735, count=700),
           hat=dict(kind="kufi", colour="#f2ede0", trim="#a8884a"),
           torso=dict(pattern=("solid", "#4a3c30", .06), open=True, tucked=False, ease=.028, flare=.03, edge="#a8884a", under=THOBE, edge_deg=28, inner_deg=18,
                      decals=[("line", 0, 1.22, 0, 1.49, 1.2, "#b8ae98"), ("buttons", 0, 1.25, 1.45, 4, "#c8bfa8", 1.4)],
                      collar=dict(colour="#e4dcc8", rows=[(1.465, .092, .080), (1.535, .066, .062)], lo=14, hi=346, step=20)),
           skirt=dict(pattern=THOBE, top=.96, hem=.17, flare=.13, rings=7, n=18, ease=.012, decals=[("folds", .28)]),
           sleeves=dict(pattern=THOBE, fit=.028, cuff="#d8cfb8"), legs=dict(pattern=("linen", "#dcd4c0"), fit="straight"), shoes=dict(kind="sandal", colour="#5a3c24", detail="strap", straps=(.3, .6), sock="#a8744e", sole="#3a281a"),
           extras=[dict(kind="cord", path=[(22, 1.26), (30, 1.40), (72, 1.470), (180, 1.478), (-72, 1.470), (-30, 1.40), (-22, 1.26), (0, 1.14), (22, 1.26)], r=.0055, colour="#7a4a24", n=4, out=.004), dict(kind="cord", path=[(0, 1.145), (0, 1.09)], r=.006, colour="#a8884a", n=4, out=.006)])

    MAROON, SAFFRON = ("solid", "#7a2028", .06), ("solid", "#e0962a", .05)
    person("tenzin", "Venerable Tenzin Dolma", 1.63, "female",
           sex="f", build="average", skin="#cf9468",
           face=dict(iris="#2a180e", brow="#2a201c", lip="#b06a58"),
           hair=dict(style="short", colour="#a9764f", light="#c08c62", dark="#8a5e40", lift=.013, side=.0015, back=.002, front=.002, clump=0, density=.35),
           torso=dict(pattern=SAFFRON, tucked=False, ease=.018, decals=[("line", -6, 1.05, -14, 1.49, 1.8, "#a86414"), ("line", -34, 1.05, -30, 1.49, 1.4, "#a86414"), ("vneck", 1.45, 14, "#cf9468"), ("robe", MAROON)]),
           skirt=dict(pattern=MAROON, top=1.02, hem=.13, flare=.16, rings=7, n=18, ease=.022, decals=[("folds", .5)]),
           sleeves=dict(pattern=SAFFRON, length="none"), legs=dict(pattern=None), shoes=dict(kind="sandal", colour="#6a4426", detail="strap", straps=(.3, .6), sole="#3a2616"),
           extras=[dict(kind="cord", path=[(t, 1.268 + .20 * __import__("math").sin(__import__("math").radians(t)) * (1 if t < 200 else 1)) for t in range(0, 361, 30)], r=.011, colour="#6a1a22", n=5, out=-.004),
                   dict(kind="cord", path=[(-4, 1.20), (18, 1.38), (62, 1.472), (180, 1.480), (-62, 1.472), (-28, 1.38), (-4, 1.20)], r=.0062, colour="#5a3018", n=4, out=.006), dict(kind="cord", path=[(-4, 1.205), (-4, 1.15)], r=.006, colour="#e0962a", n=4, out=.010)])

    # ============================================================================================
    # Fighting: brawlers and gang members
    # ============================================================================================
    person("brannigan", "Mick Brannigan", 1.79, "male",
           sex="m", build="broad", skin="#e6ae92",
           face=dict(iris="#6a8a98", brow="#8a7a6c", beard="#9a8c80"),
           hair=dict(style="short", open="receding", colour="#8a7e74", lift=.005, side=.004, back=.004, front=.004, density=.6, count=500, length=3, grey=.4),
           torso=dict(pattern=("solid", "#8e9094", .10), tucked=False, ease=.026, decals=[("band", .775, .83, ("rib", "#7c7e82")), ("text", 0, 1.31, "MICKS", 2, "#3a2a2c"), ("text", 0, 1.255, "GYM", 3, "#3a2a2c"), ("stain", 0, 1.16, 22, .07, "#5a5c62", .5), ("stain", 90, 1.30, 18, .09, "#5a5c62", .45), ("stain", -90, 1.30, 18, .09, "#5a5c62", .45), ("stain", 0, 1.45, 24, .03, "#5a5c62", .5)]),
           sleeves=dict(pattern=("solid", "#8e9094", .10), length="cap", fit=.030, decals=[("ink", 3, .30, .52)]), hands=dict(glove="#ddd4c2", fingerless=True),
           legs=dict(pattern=("solid", "#4a4c52", .08), fit="loose", decals=[("bunch",), ("stripe", "#c8c4ba", 1.2)]), shoes=dict(kind="combat", colour="#1a1a1c", detail="laces cross", sole="#c8c0b0", lace="#f0ece4", eyelets=9),
           extras=[dict(kind="ribbon", path=[(46, 1.10), (44, 1.30), (66, 1.458), (180, 1.462), (-66, 1.458), (-44, 1.30), (-46, 1.04)], w=.05, colour="#e8e4da", stripe="#dcd8ce", out=.012)])

    CUT = ("leather", "#1e1b1a")
    person("hollander", "Dutch Hollander", 1.87, "male",
           sex="m", build="heavy", skin="#e0a084",
           face=dict(iris="#7a9aa8", brow="#9a6a3c", beard="#b07a48"),
           hair=dict(style="long", open="face", colour="#9a6e42", light="#d0a470", lift=.010, side=.0135, back=.014, front=.010, bottom=1.535, cut_above=1.735, rag=0),
           hat=dict(kind="bandana", colour="#1c1a1e"),
           glasses=dict(kind="aviator", colour="#8a8d92", lens="#23262a"),
           torso=dict(pattern=CUT, open=True, tucked=False, ease=.022, edge="#0e0c0c", under=("solid", "#4a4c52", .10), edge_deg=32, inner_deg=24,
                      decals=[("oval", 180, 1.27, 62, .19, "#b8261c", "#e8e2d2"), ("oval", 180, 1.27, 30, .10, "#e8e2d2"), ("oval", 174, 1.285, 7, .025, "#141212"), ("oval", 186, 1.285, 7, .025, "#141212"), ("box", 180, 1.40, 74, .034, "#e8e2d2", 1, "#b8261c"), ("text", 180, 1.40, "IRON CROWS", 1, "#141212"),
                              ("box", 38, 1.36, 18, .030, "#e8e2d2", 1, "#b8261c"), ("oval", -38, 1.35, 9, .035, "#e08a20"), ("print", 0, 1.20, ["#8a8c90", "#2a2c30"], 6), ("line", 26, 1.30, 26, .80, 1, "#8a8d92")]),
           sleeves=dict(length="none", decals=[("ink", 11, .06, .93, "#8a3a34")]), hands=dict(glove="#201c1a", fingerless=True),
           legs=dict(pattern=("denim", "#34425a", "#64789a"), fit="straight", decals=[("seam",), ("fade", "#7a8eae"), ("stain", .28, .62, 9, 8, "#1e1c1c"), ("chain", "#c8ccd0")]), shoes=dict(kind="combat", colour="#1a1716", detail="shine scuff", sole="#121010"),
           extras=[dict(kind="belt", colour="#141110", z=.965, width=.045, buckle="#d0b060", under=True, out=.016)])

    FLAN = ("plaid", "#7a1e22", [(0, 8, "#1a1214", .8), (14, 2, "#d8ccb8", .55)], 24)
    person("voss", "Ricky Voss", 1.76, "male",
           sex="m", build="lean", skin="#eac0a6",
           face=dict(iris="#5a7a5a", brow="#4a3424", beard="#5a4230"),
           hair=dict(style="short", colour="#4a3626", lift=.004, side=.003, back=.003, front=.003, density=.6, cut_above=1.74, count=500, length=3),
           hat=dict(kind="bandana", colour="#a81c22"),
           torso=dict(pattern=FLAN, open=True, tucked=False, ease=.034, flare=.03, edge="#4a1014", edge_deg=34, inner_deg=24, under=("rib", "#f0eee8")),
           sleeves=dict(pattern=FLAN, fit=.030, cuff="#4a1014", cuff_band="#4a1014"), legs=dict(pattern=("solid", "#c0ac84", .05), fit="baggy", ease=.010, decals=[("crease",), ("bunch",), ("chain", "#c8ccd0")]),
           shoes=dict(kind="sneaker", colour="#17171a", detail="laces wave toecap", accent="#17171a", sole="#f0ece4", toe="#f0ece4"),
           extras=[dict(kind="belt", colour="#17171a", z=.965, under=True, out=.014, buckle="#c8ccd0"), dict(kind="cord", path=[(0, 1.36), (22, 1.42), (70, 1.474), (180, 1.482), (-70, 1.474), (-22, 1.42), (0, 1.36)], r=.0042, colour="#d8b048", n=4), dict(kind="studs", colour="#e8e8ec"),
                   dict(kind="ribbon", path=[(-128, .96), (-130, .80), (-126, .70)], w=.05, colour="#a81c22", out=.006)])

    person("tate", "Roxy Tate", 1.73, "female",
           sex="f", build="athletic", skin="#d09a76",
           face=dict(iris="#4a4a3a", brow="#1a1412", lip="#7a2030"),
           hair=dict(style="short", open="pixie", colour="#241a18", lift=.004, side=.003, back=.003, front=.003, fade=1.74, fade_col="#6a5044", density=.7, count=400, length=3),
           torso=dict(pattern=("denim", "#2e3a50", "#5a6c8a"), open=True, tucked=False, ease=.014, edge="#1a2030", edge_deg=32, inner_deg=22, under=("solid", "#17161a", .05),
                      decals=[("oval", 180, 1.27, 56, .17, "#e8e2d2", "#a01c5a"), ("star", 180, 1.27, 15, "#a01c5a"), ("box", 40, 1.33, 16, .028, "#e8c020"), ("oval", -38, 1.34, 8, .03, "#d02020", "#f0f0f0"), ("pockets", 1.30, 22, .07, 42), ("band", .775, .80, "#8a9ab4"), ("print", 0, 1.24, ["#c02030", "#17161a", "#c02030"], 7)]),
           sleeves=dict(length="none", decals=[("ink", 23, .06, .75, "#a83a5a"), ("band", .84, .93, "#17161a")]), hands=dict(glove="#1a1819", fingerless=True, nails="#17161a"),
           legs=dict(pattern=("acid", "#3a3c42", "#8a8c92"), fit="tight", tucked=True, decals=[("run",), ("chain", "#c8ccd0")]), shoes=dict(kind="combat", colour="#1c1a1b", detail="laces cross scuff", lace="#c02030", sole="#121010", eyelets=8),
           extras=[dict(kind="spikes", colour="#241a18", tip="#d02a6a", n=9, length=.115), dict(kind="belt", colour="#141213", z=.975, width=.045, buckle="#c8ccd2", under=True, out=.010), dict(kind="hoops", colour="#c8ccd2", r=.014, th=.003, segs=8)]
           + [dict(kind="item", theta=a, z=1.425, size=(.009, .010, .009), colour="#c8ccd2", out=.003) for a in (38, 50, -38, -50)])

    person("kahale", "Big Sam Kahale", 1.90, "male",
           sex="m", build="heavy", skin="#8a5a3c",
           face=dict(iris="#1e120a", brow="#120c0a", beard="#1a1210"),
           hair=dict(style="long", open="face", colour="#17110f", light="#3e322c", lift=.018, side=.018, back=.022, front=.014, bottom=1.55, curl_locks=dict(wave=.12, sway=2.6, depth=.005, coil=.004), rag=.015),
           torso=dict(pattern=BLACK, tucked=False, ease=.014, decals=[("vneck", 1.40, 30, "#8a5a3c"), ("text", 30, 1.33, "SECURITY", 1, "#f0f0ec"), ("text", 180, 1.32, "SECURITY", 2, "#f0f0ec")]),
           sleeves=dict(length="none", decals=[("ink", 41, .03, .60), ("ink", 43, .30, .62), ("band", .84, .92, "#2a2220")]),
           legs=dict(pattern=("solid", "#4a4a3c", .07), fit="loose", decals=[("cargo",), ("seam",), ("bunch",)]), shoes=dict(kind="combat", colour="#1a1817", detail="laces scuff", sole="#121010"),
           extras=[dict(kind="belt", colour="#141213", z=.955, width=.045, buckle="#a8acb0", out=.004, gear=[(-108, "radio", "#161618"), (118, "light", "#1a1a1e")]), dict(kind="cord", path=[(0, 1.38), (26, 1.435), (70, 1.474), (180, 1.480), (-70, 1.474), (-26, 1.435), (0, 1.38)], r=.003, colour="#2a1c14", n=3),
                   dict(kind="item", theta=0, z=1.36, size=(.020, .010, .040), colour="#f0e8d4", out=.004)])

    # ============================================================================================
    # The town, more of it: ten ordinary people of the 1990s
    # ============================================================================================
    person("keller", "Jodie Keller", 1.69, "female",
           sex="f", build="average", skin="#f2cdb6",
           face=dict(iris="#5a8a6a", brow="#7a5a3a", lip="#b8584e", freckles="#c89070"),
           hair=dict(style="long", open="face", colour="#9a7448", light="#d8b880", lift=.012, side=.012, back=.014, front=.010, bottom=1.50, part=2, shine=True, clips=[dict(at=(.058, -.062, 1.752), size=(.034, .008, .012), colour="#2a6ad0")]),
           torso=dict(pattern=("solid", "#1c4aa0", .05), open=True, tucked=False, ease=.018, edge="#f0c820", edge_deg=28, inner_deg=19, under=("solid", "#f0c820", .04),
                      decals=[("collar_points", "#f0c820", 16, 1.49, .045), ("line", 0, 1.38, 0, 1.49, 1.2, "#b89410"), ("text", 180, 1.34, "VIDEO", 3, "#f0c820"), ("box", 180, 1.25, 50, .06, "#f0c820"), ("text", 180, 1.25, "BARN", 2, "#1c4aa0")]),
           sleeves=dict(pattern=("solid", "#f0c820", .04), length="short", fit=.018, hem="#1c4aa0"), legs=dict(pattern=("solid", "#b8a47c", .04), fit="loose", decals=[("pleats",), ("crease",)]),
           shoes=dict(kind="sneaker", colour="#f0eee8", detail="laces panel", accent="#1c4aa0"),
           extras=[dict(kind="item", theta=38, z=1.33, size=(.062, .006, .024), colour="#f8f6f0", face="#d02828", face_z=0), dict(kind="item", theta=-36, z=1.325, size=(.028, .006, .028), colour="#e04a8a", face="#ffffff", face_z=0), dict(kind="watch", colour="#e04a8a", face="#f0f0f0")])

    person("whitmore", "Chad Whitmore", 1.83, "male",
           sex="m", build="athletic", skin="#f0c4a0",
           face=dict(iris="#4a80b8", brow="#a07c4a"),
           hair=dict(style="short", colour="#c8a060", light="#f0d898", lift=.030, side=.014, back=.014, front=.026, part=28, shine=True, count=1000, length=9),
           torso=dict(pattern=("solid", "#e88a9a", .04), tucked=True, lower=KHAKI, ease=.018, decals=[("line", 0, 1.30, 0, 1.48, 1.2, "#b86070"), ("buttons", 0, 1.33, 1.45, 3, "#f8f4ee", 1.2), ("collar_points", "#f09aaa", 17, 1.49, .045), ("oval", 34, 1.36, 4, .014, "#1a4a2a")]),
           sleeves=dict(pattern=("solid", "#e88a9a", .04), length="short", fit=.020, hem="#d07888"), legs=dict(pattern=KHAKI, fit="loose", decals=[("pleats",), ("crease",), ("cuff", .15, "#a8946c")]),
           shoes=dict(kind="boat", colour="#6a3e24", detail="moc laces", sole="#f0ece4", lace="#d8b888"),
           extras=[dict(kind="belt", colour="#5a3420", z=.985, buckle="#d8b048"), dict(kind="cord", path=[(12, 1.36), (32, 1.42), (72, 1.462), (125, 1.43), (180, 1.40), (-125, 1.43), (-72, 1.462), (-32, 1.42), (-12, 1.36)], r=.024, colour="#f0ead8", n=5, out=-.010),
                   dict(kind="cord", path=[(12, 1.37), (0, 1.34), (-9, 1.24), (-11, 1.10)], r=.017, colour="#f0ead8", n=5, out=-.004), dict(kind="cord", path=[(-12, 1.37), (0, 1.35), (9, 1.25), (11, 1.13)], r=.017, colour="#e4dcc6", n=5, out=.002), dict(kind="watch", colour="#d0b050", face="#f4f2ea")])

    STRIPE = ("stripes", "#f0ece4", "#c83a4a", 12, 6)
    person("ruiz", "Gabby Ruiz", 1.63, "female",
           sex="f", build="curvy", skin="#cf966c",
           face=dict(iris="#3a2412", brow="#241812", lip="#b04a4a"),
           hair=dict(style="long", open="face", colour="#3a2218", light="#7a4a30", lift=.034, side=.028, back=.030, front=.026, bottom=1.52, curl_locks=dict(wave=.085, sway=3.4, depth=.006, coil=.006), rag=.012, flare=.02,
                     clips=[dict(at=(-.05, -.07, 1.775), size=(.05, .016, .026), colour="#3ab0a0")]),
           torso=dict(pattern=STRIPE, tucked=True, lower=BIB, waist=1.04, ease=.014, panels=[(BIB, 1.03, 1.33, -34, 34), (BIB, 1.03, 1.22, 146, -146)],
                      decals=[("line", -34, 1.33, 34, 1.33, 1.6, "#d8a840"), ("line", 34, 1.04, 34, 1.33, 1.3, "#d8a840"), ("line", -34, 1.04, -34, 1.33, 1.3, "#d8a840"), ("box", 0, 1.22, 34, .09, BIB, 1, "#d8a840")]),
           sleeves=dict(pattern=STRIPE, length="elbow", fit=.018), legs=dict(pattern=BIB, fit="baggy", decals=[("seam", 1.2, "#d8a840"), ("cuff", .17, "#a8c0dc"), ("fade", "#a0b8d8")]),
           shoes=dict(kind="hightop", colour="#c83a4a", detail="laces cross toecap", sole="#f4f0e8", lace="#f8f6f0"),
           extras=[dict(kind="ribbon", path=[(27, 1.325), (36, 1.41), (70, 1.465), (120, 1.44), (166, 1.21)], w=.030, colour="#45608a"), dict(kind="ribbon", path=[(-27, 1.325), (-36, 1.41), (-70, 1.465), (-120, 1.44), (-166, 1.21)], w=.030, colour="#45608a"),
                   dict(kind="item", theta=27, z=1.315, size=(.024, .008, .028), colour="#d8b048"), dict(kind="item", theta=-27, z=1.315, size=(.024, .008, .014), colour="#d8b048"), dict(kind="hoops", colour="#e0b84a", r=.020, th=.0035, segs=12)])

    WIND = ("nylon", "#e8e6e0")
    person("bishop", "Terrell Bishop", 1.80, "male",
           sex="m", build="average", skin="#6a4228",
           face=dict(iris="#22140c", brow="#100b09", lip="#8a4c40", beard="#140e0c"),
           hair=dict(style="flattop", colour="#100c0b", lift=.060, side=.008, back=.008, front=.008, flat=.92, fade=1.72, fade_col="#3a241a", count=1400, length=3, curl=.6),
           torso=dict(pattern=WIND, tucked=False, ease=.036, decals=[("band", 1.24, 1.5, "#5a30a8"), ("band", 1.215, 1.24, "#f0d020"), ("line", -90, 1.00, 0, 1.22, 9, "#18a890"), ("line", 0, 1.22, 90, 1.00, 9, "#18a890"), ("line", 90, 1.0, 180, 1.2, 9, "#18a890"), ("line", -90, 1.0, -180, 1.2, 9, "#18a890"),
                              ("box", 46, 1.09, 20, .06, "#e84a8a"), ("oval", -52, 1.33, 14, .05, "#f07820"), ("zip", 0, 1.20, 1.49, "#f0f0f0"), ("band", .775, .82, ("rib", "#4a2890"))],
                      collar=dict(colour="#4a2890", rows=[(1.455, .126, .098), (1.53, .092, .080)], lo=24, hi=336, step=20)),
           sleeves=dict(pattern=WIND, fit=.034, cuff="#4a2890", decals=[("band", 0, .26, "#5a30a8"), ("band", .26, .29, "#f0d020"), ("band", .50, .66, "#e84a8a"), ("band", .92, 1.0, "#4a2890")]),
           legs=dict(pattern=DENIM, fit="baggy", decals=[("seam",), ("fade", "#90aad0"), ("bunch",)]), shoes=dict(kind="chunky_high", colour="#f4f2ee", detail="laces panel padded", accent="#5a30a8", accent2="#18a890", sole="#eceae4"),
           extras=[dict(kind="cord", path=[(0, 1.37), (24, 1.43), (70, 1.476), (180, 1.484), (-70, 1.476), (-24, 1.43), (0, 1.37)], r=.006, colour="#e0b84a", n=4), dict(kind="pack", colour="#2a2c34", w=.24, h=.28, depth=.09, z=1.22)])

    person("larson", "Dale Larson", 1.82, "male",
           sex="m", build="stocky", skin="#dc9c7c",
           face=dict(iris="#5a86a0", brow="#c8c0b4", beard="#d0c8bc"),
           hair=dict(style="short", colour="#c0b8ac", lift=.012, side=.012, back=.012, front=.008, cut_above=1.735, count=600),
           hat=dict(kind="trucker", colour="#2a6a34", mesh="#d8c040", logo="#d8a820", bill="#2a6a34"),
           torso=dict(pattern=("solid", "#b83a34", .07), tucked=True, lower=("denim", "#3a4f72", "#6a86ae"), waist=1.02, ease=.016, panels=[(("denim", "#3a4f72", "#6a86ae"), 1.01, 1.35, -34, 34), (("denim", "#3a4f72", "#6a86ae"), 1.01, 1.24, 146, -146)],
                      decals=[("buttons", 0, 1.38, 1.46, 3, "#e8e0d0", 1.2), ("line", -34, 1.35, 34, 1.35, 1.5, "#c89a48"), ("box", 0, 1.25, 40, .10, ("denim", "#3a4f72", "#6a86ae"), 1, "#c89a48"), ("line", 6, 1.20, 6, 1.30, 1.1, "#c89a48"), ("stain", 14, 1.10, 10, .04, "#2a241c", .5)]),
           sleeves=dict(pattern=("solid", "#b83a34", .07), length="pushed", roll=.012, fit=.018, hair=True), legs=dict(pattern=("denim", "#3a4f72", "#6a86ae"), fit="loose", decals=[("seam", 1.2, "#c89a48"), ("fade", "#8aa4c8"), ("stain", .3, .48, 9, 7, "#4a3a28"), ("bunch",)]),
           shoes=dict(kind="boot", colour="#6a4a30", detail="scuff laces", sole="#3a2c20"),
           extras=[dict(kind="ribbon", path=[(s * 27, 1.345), (s * 38, 1.42), (s * 72, 1.463), (s * 120, 1.44), (s * 160, 1.23)], w=.034, colour="#3a4f72") for s in (1, -1)]
           + [dict(kind="item", theta=s * 27, z=1.335, size=(.026, .008, .028), colour="#d0a850") for s in (1, -1)] + [dict(kind="ribbon", path=[(-138, .94), (-140, .82), (-136, .76)], w=.06, colour="#b8302a", out=.010), dict(kind="item", theta=10, z=1.285, size=(.010, .012, .05), colour="#e8c020")])

    person("foster", "Nancy Foster", 1.66, "female",
           sex="f", build="curvy", skin="#eec4aa",
           face=dict(iris="#6a4a2a", brow="#5a3a28", lip="#b85a5a"),
           hair=dict(style="bob", open="bob", colour="#6a4430", light="#a87850", lift=.034, side=.030, back=.030, front=.026, bottom=1.60, curls=.013, curl=1.4),
           glasses=dict(kind="round", colour="#a8843c"),
           torso=dict(pattern=("knit", "#2a6a4a", "#1e5038", 16), open=True, tucked=False, ease=.030, edge="#c8322e", under=("rib", "#f0e8da"), neck="#f0e8da", neck_r=.053,
                      decals=[("band", 1.10, 1.115, "#c8322e"), ("band", 1.27, 1.285, "#c8322e"), ("star", 48, 1.19, 6, "#f0e8da"), ("star", -48, 1.19, 6, "#f0e8da"), ("star", 100, 1.19, 6, "#f0e8da"), ("star", -100, 1.19, 6, "#f0e8da"), ("star", 150, 1.19, 6, "#f0e8da"), ("star", -150, 1.19, 6, "#f0e8da"),
                              ("buttons", 21, .86, 1.36, 5, "#d8b048", 1.8), ("band", .775, .82, ("rib", "#1e5038"))]),
           sleeves=dict(pattern=("knit", "#2a6a4a", "#1e5038", 16), fit=.026, cuff="#c8322e", decals=[("band", .32, .345, "#c8322e"), ("band", .52, .545, "#c8322e"), ("band", .93, 1.0, "#1e5038")]),
           legs=dict(pattern=OLD_DENIM, fit="tapered", ease=.006, decals=[("seam",), ("pleats",)]), shoes=dict(kind="sneaker", colour="#f6f4f0", detail="laces panel", accent="#d8dce4", sock="#f0eee8"),
           extras=[dict(kind="satchel", colour="#7a4a30", theta=122), dict(kind="studs", colour="#d8b048"), dict(kind="watch", colour="#d8b048", face="#f4f2ea")])

    person("yamada", "Rei Yamada", 1.60, "female",
           sex="f", build="slim", skin="#f2d2b4",
           face=dict(iris="#3a2418", brow="#4a3a5a", lip="#d86a9a"),
           hair=dict(style="sleek", open="sleek", colour="#4a58c8", light="#9ab0f8", dark="#1c2468", lift=.012, side=.010, back=.012, bottom=1.6, shine=True, part=0, bun=[(.064, .006, 1.796, .038), (-.064, .006, 1.796, .038)],
                     clips=[dict(at=(.05, -.075, 1.758), size=(.018, .008, .014), colour="#f0e040"), dict(at=(-.05, -.075, 1.758), size=(.018, .008, .014), colour="#50e0a0")]),
           torso=dict(pattern=("solid", "#f078c0", .03), tucked=True, lower=("nylon", "#a8b0bc"), waist=.96, ease=.004, panels=[("#f2d2b4", .96, 1.10)],
                      decals=[("band", 1.10, 1.115, "#ffffff"), ("star", 0, 1.27, 12, "#f8f060"), ("band", 1.45, 1.465, "#ffffff")]),
           sleeves=dict(pattern=("solid", "#f078c0", .03), length="cap", fit=.010, hem="#ffffff", decals=[("band", .74, .765, "#f0e040"), ("band", .78, .805, "#50e0a0"), ("band", .82, .845, "#f07830"), ("band", .86, .885, "#60c0f8")]), hands=dict(nails="#50e0a0"),
           legs=dict(pattern=("nylon", "#a8b0bc"), fit="wide", decals=[("stripe", "#f07830", 3), ("cargo", .72, .56), ("seam", 1, "#6a7280")]), shoes=dict(kind="platform", colour="#f4f4f6", detail="laces stripes3", accent="#f078c0", sole="#e8e6f0", welt="#f078c0"),
           extras=[dict(kind="belt", colour="#f07830", z=.945, width=.03, buckle="#e8e8ec"), dict(kind="chain", colour="#f8f060", r=.062, z=1.50, th=.007, segs=12), dict(kind="chain", colour="#60c0f8", r=.072, z=1.485, th=.006, tilt=.35, segs=12),
                   dict(kind="pack", colour="#f0e040", w=.17, h=.19, depth=.07, z=1.27)])

    person("shapiro", "Howie Shapiro", 1.70, "male",
           sex="m", build="stocky", skin="#f2cbb4",
           face=dict(iris="#6a5436", brow="#5a3a26"),
           hair=dict(style="short", open="receding", colour="#6a4630", light="#a87c58", lift=.034, side=.026, back=.024, front=.020, curl=1.3, curls=.014),
           glasses=dict(kind="thick", colour="#201a18"),
           torso=dict(pattern=("check", "#f0f0e6", "#c8c8a0", 7), tucked=True, lower=("solid", "#6a6258", .04), waist=1.03, ease=.018, decals=[("line", 0, 1.03, 0, 1.46, 1, "#c8c8b8"), necktie("#7a5a2a", None, False, 1.46, 1.10), ("collar_points", "#f4f4ec", 15, 1.49, .04), ("box", 34, 1.31, 24, .075, "#ecece0", 1, "#b8b8a0")]),
           sleeves=dict(pattern=("check", "#f0f0e6", "#c8c8a0", 7), length="short", fit=.026), legs=dict(pattern=("solid", "#6a6258", .04), fit="straight", bottom=.17, decals=[("crease",), ("seam",)]),
           shoes=dict(kind="wallabee", colour="#3a2a22", detail="laces", sole="#2a2220", sock="#f0f0ec", sock_h=.18),
           extras=[dict(kind="belt", colour="#2a1e18", z=1.02, buckle="#c0a050", gear=[(60, "pager", "#1a1a1c"), (-70, "pouch", "#4a4e44")]), dict(kind="item", theta=34, z=1.325, size=(.050, .008, .042), colour="#f8f8f4", out=.004), dict(kind="item", theta=30, z=1.352, size=(.007, .010, .04), colour="#c02020", out=.005),
                   dict(kind="item", theta=34, z=1.352, size=(.007, .010, .04), colour="#1a3aa0", out=.005), dict(kind="item", theta=38, z=1.352, size=(.007, .010, .04), colour="#18181a", out=.005), dict(kind="watch", colour="#24262a", face="#9aa890")])

    PINK = ("solid", "#e88aa0", .035)
    person("dupree", "Lorna Dupree", 1.70, "female",
           sex="f", build="average", skin="#e2ae90",
           face=dict(iris="#4a6a8a", brow="#8a5a30", lip="#d02a48"),
           hair=dict(style="sleek", open="sleek", colour="#d8904a", light="#f8c880", dark="#8a4a1c", lift=.040, side=.016, back=.020, front=.030, bottom=1.6, shine=True, bun=[(0, .040, 1.835, .050)]),
           torso=dict(pattern=PINK, tucked=True, lower=PINK, waist=1.02, ease=.012, decals=[("vneck", 1.40, 15, "#e2ae90"), ("collar_points", "#f6f4ee", 24, 1.485, .055), ("buttons", 0, 1.05, 1.37, 5, "#f8f6f0", 1.6), ("pockets", 1.30, 20, .06, 36), ("line", -46, 1.33, -26, 1.33, 1.6, "#f6f4ee"), ("line", 46, 1.33, 26, 1.33, 1.6, "#f6f4ee")]),
           skirt=dict(pattern=PINK, top=.985, hem=.52, flare=.18, ease=.024, rings=4, n=18, decals=[("folds", .22), ("stripe", .5, 34, "#f6f4ee"), ("stripe", .5 - .19, .8, "#c8c4ba"), ("stripe", .5 + .19, .8, "#c8c4ba")]),
           sleeves=dict(pattern=PINK, length="short", fit=.018, hem="#f6f4ee"), hands=dict(nails="#d02a48"), legs=dict(pattern=None, tights=("solid", "#cf9a7c", .02), decals=[("sock", .19, "#f6f4ee", 1)]),
           shoes=dict(kind="sneaker", colour="#f6f4f0", detail="laces", sock="#f6f4ee", sole="#e8e4dc"),
           extras=[dict(kind="belt", colour="#f6f4ee", z=1.0, width=.045, out=.014), dict(kind="item", theta=34, z=1.355, size=(.058, .007, .020), colour="#b8c0c8", face="#d02a48", face_z=0),
                   dict(kind="item", theta=-34, z=.93, size=(.055, .012, .075), colour="#3a7a4a", face="#f8f6ee", face_z=0, out=.022), dict(kind="studs", colour="#d02a48")])

    person("mckay", "Skeeter McKay", 1.78, "male",
           sex="m", build="slim", skin="#eab48c",
           face=dict(iris="#5aa0a8", brow="#a88448", beard="#c09a5c"),
           hair=dict(style="long", open="face", colour="#c8a058", light="#f4dc9c", dark="#7a5a28", lift=.014, side=.016, back=.018, front=.012, bottom=1.47, part=-6, wave=.004, rag=.02, back_curtain=dict(bottom=1.30, rows=5)),
           torso=dict(pattern=("solid", "#e8e0d0", .04), tucked=False, ease=.022, decals=[("tiedye", ["#d83a4a", "#f0a020", "#f0e050", "#3aa860", "#2a7ac8", "#7a3ab0"])]),
           sleeves=dict(pattern=("solid", "#7a3ab0", .05), length="short", fit=.026, hem="#2a7ac8", decals=[("band", .90, .925, "#5a3a20")]),
           legs=dict(pattern=("solid", "#7a7a58", .07), hem=.47, fit="baggy", ease=.008, bare_below=True, decals=[("cargo", .72, .57), ("fray",)]), shoes=dict(kind="sandal", colour="#4a3a2c", detail="strap", straps=(.25, .6), sole="#2a2420"),
           skirt=dict(pattern=("plaid", "#3a5a8a", [(0, 7, "#1a2a44", .8), (12, 2, "#e0d8c0", .6)], 20), top=.94, hem=.62, flare=.10, span=(66, 294), n=14, rings=3, ease=.034, rag=.02),
           extras=[dict(kind="belt", colour="#33507a", z=.935, width=.05, out=.014), dict(kind="cord", path=[(6, .94), (10, .84), (14, .74)], r=.016, colour="#3a5a8a", n=5, out=.012), dict(kind="cord", path=[(-4, .94), (-8, .85), (-10, .77)], r=.016, colour="#33507a", n=5, out=.012),
                   dict(kind="cord", path=[(0, 1.42), (30, 1.455), (70, 1.476), (180, 1.482), (-70, 1.476), (-30, 1.455), (0, 1.42)], r=.0045, colour="#f0ead8", n=4)])


    # ============================================================================================
    # Marksmanship: people who shoot for sport, for meat or for a living (the police and the army have their own looks)
    # ============================================================================================
    BUFFALO = ("plaid", "#8e2420", [(0, 12, "#17131a", .80)], 24)
    BLAZE = ("nylon", "#f2621a")
    person("hutchins", "Earl Hutchins", 1.77, "male",
           sex="m", build="stocky", skin="#e0a88c",
           face=dict(iris="#6a7a5a", brow="#8a8078", beard="#a8a096"),
           hair=dict(style="short", colour="#8a8078", lift=.010, side=.008, back=.008, front=.006, cut_above=1.735, count=600),
           hat=dict(kind="trucker", colour="#f2621a", mesh="#d8541a", logo="#3a4a2a", bill="#3a4a2a"),
           torso=dict(pattern=BLAZE, open=True, tucked=False, ease=.030, edge="#a83e10", edge_deg=30, inner_deg=22, under=BUFFALO,
                      decals=[("pockets", .93, 26, .12, 52), ("band", .775, .80, "#a83e10"), ("box", 180, 1.30, 62, .10, "#f4f0e4", 1, "#1c1a18"), ("text", 180, 1.30, "417", 3, "#1c1a18"), ("box", 44, 1.32, 22, .06, "#c84c12", 1, "#a83e10")]),
           sleeves=dict(pattern=BUFFALO, fit=.026, cuff="#5a1814", cuff_band="#5a1814"), hands=dict(glove="#5a4632", fingerless=True),
           legs=dict(pattern=("woodland", ["#5a5a3a", "#3a4428", "#4a3a28", "#1e1e18"]), fit="loose", decals=[("bunch",), ("stain", .25, .40, 9, 7, "#3a2c1c")]),
           shoes=dict(kind="boot", colour="#4a3a26", detail="laces scuff", sole="#1e1a16", lace="#c8a860"),
           extras=[dict(kind="binoculars", z=1.19), dict(kind="belt", colour="#3a2a1c", z=.965, under=True, buckle="#a8a49a")])

    SHIRT = ("solid", "#d8c49a", .04)
    person("calloway", "Wade Calloway", 1.85, "male",
           sex="m", build="lean", skin="#d89a78",
           face=dict(iris="#5a8aa8", brow="#6a4a30", beard="#7a5636"),
           hair=dict(style="short", colour="#6a4a30", lift=.010, side=.007, back=.009, front=.006, cut_above=1.735, count=700),
           hat=dict(kind="cowboy", colour="#c8b08a", band="#3a2416", brim=.088, curl=.044, snap=.022),
           torso=dict(pattern=SHIRT, tucked=True, lower=DENIM, waist=.985, ease=.014,
                      panels=[("#7a2a22", 1.36, 1.5)], decals=[("line", -180, 1.36, 180, 1.36, 1.6, "#f0e6cc"), ("buttons", 0, 1.02, 1.42, 7, "#f4eede", 1.5), ("line", 0, 1.0, 0, 1.46, 1.0, "#a8946a"), ("pockets", 1.27, 17, .075, 40),
                                                                ("star", 34, 1.42, 5, "#e8c868"), ("star", -34, 1.42, 5, "#e8c868")]),
           sleeves=dict(pattern=SHIRT, fit=.016, cuff="#7a2a22", cuff_band="#7a2a22"), legs=dict(pattern=DENIM, fit="straight", decals=[("seam", 1.2, "#c89a48"), ("fade", "#9ab4d4"), ("bunch",)]),
           shoes=dict(kind="boot", colour="#6a3a20", detail="shine", sole="#2a1a12"),
           extras=[dict(kind="gunbelt", colour="#5a3018"),
                   dict(kind="cord", path=[(-3, 1.24), (-2, 1.34), (0, 1.44)], r=.003, colour="#1c1614"), dict(kind="cord", path=[(4, 1.25), (3, 1.34), (0, 1.44)], r=.003, colour="#1c1614"),
                   dict(kind="item", theta=0, z=1.405, size=(.026, .008, .032), colour="#c8ccd0", face="#2a8a8a", face_z=0, out=.008)])

    VEST = ("solid", "#24365a", .05)
    person("marsh", "Peggy Marsh", 1.68, "female",
           sex="f", build="average", skin="#e8b89a",
           face=dict(iris="#5a6a48", brow="#8a5a34", lip="#b8584e"),
           hair=dict(style="long", open="face", colour="#a8683a", light="#d89a60", lift=.012, side=.010, back=.014, front=.010, bottom=1.60, cut_above=1.735, ponytail=dict(tie="#24365a", low=True)),
           hat=dict(kind="trucker", colour="#f0ece2", mesh="#24365a", logo="#c02a2a", bill="#24365a"),
           glasses=dict(kind="aviator", colour="#3a3c40", lens="#e8a828"),
           torso=dict(pattern=VEST, open=True, tucked=False, ease=.022, edge="#c02a2a", edge_deg=28, inner_deg=20, under=("solid", "#f0ece2", .03),
                      decals=[("box", -46, 1.36, 24, .13, "#7a4a2a", 1, "#5a341c"), ("oval", 44, 1.36, 13, .045, "#e8c040", "#c02a2a"), ("oval", 58, 1.30, 11, .038, "#f0ece2", "#2a6a3a"), ("star", 40, 1.29, 5, "#e8c040"),
                              ("pockets", .92, 26, .11, 52), ("box", 180, 1.34, 78, .055, "#c02a2a"), ("text", 180, 1.34, "SKEET", 2, "#f4f0e6"), ("star", 180, 1.22, 15, "#e8c040"), ("text", 180, 1.10, "CHAMP", 2, "#f4f0e6")]),
           sleeves=dict(pattern=("solid", "#f0ece2", .03), length="short", fit=.016, hem="#24365a"), hands=dict(glove="#7a4a2a", fingerless=True),
           legs=dict(pattern=KHAKI, fit="straight", decals=[("crease",), ("bunch",)]), shoes=dict(kind="sneaker", colour="#6a4a32", detail="laces panel", accent="#4a3220", sole="#e0d8c4", lace="#e8e0cc"),
           extras=[dict(kind="earmuffs", colour="#c02a2a"), 
                   dict(kind="item", theta=98, z=.93, size=(.095, .060, .100), colour="#5a3a22"), dict(kind="item", theta=98, z=.985, size=(.075, .040, .020), colour="#c02a2a", out=.012)])

    RACE = ("nylon", "#e8ecf2")
    person("solberg", "Ingrid Solberg", 1.75, "female",
           sex="f", build="athletic", skin="#f0c4ac",
           face=dict(iris="#5a90b8", brow="#b89a68", lip="#c87a70"),
           hair=dict(style="sleek", open="sleek", colour="#d8bc7c", light="#f4e2ac", lift=.012, side=.009, back=.011, bottom=1.6, angle=80, shine=True, braids=dict(n=2, length=.20, lo=150, hi=210)),
           torso=dict(pattern=RACE, tucked=False, ease=.010, decals=[("band", 1.36, 1.5, "#1a3a7a"), ("band", 1.335, 1.36, "#c8202c"), ("vstripe", 66, 88, .775, 1.36, "#1a3a7a"), ("vstripe", -88, -66, .775, 1.36, "#1a3a7a"),
                                                                     ("box", 0, 1.22, 58, .15, "#f0c820", 1, "#1a1c20"), ("text", 0, 1.21, "7", 5, "#1a1c20"), ("box", 180, 1.22, 58, .15, "#f0c820", 1, "#1a1c20"), ("text", 180, 1.21, "7", 5, "#1a1c20"), ("zip", 0, 1.32, 1.49, "#c8ccd4")],
                      collar=dict(colour="#1a3a7a", rows=[(1.455, .118, .094), (1.52, .092, .080)], lo=20, hi=340, step=20)),
           sleeves=dict(pattern=RACE, fit=.006, cuff="#1a3a7a", decals=[("band", 0, .30, "#1a3a7a"), ("band", .30, .35, "#c8202c")]), hands=dict(glove="#1a1c22"),
           legs=dict(pattern=("nylon", "#1a3a7a"), fit="tight", decals=[("stripe", "#e8ecf2", 4)]), shoes=dict(kind="hightop", colour="#e8ecf0", detail="laces panel", accent="#c8202c", accent2="#1a3a7a", sole="#1a1c20"),
           extras=[dict(kind="headband", colour="#c8202c", stripe="#f4f4f4", z=1.735, h=.044, out=.015), dict(kind="rifle", wood="#c89a5a", strap="#1a1c22"), dict(kind="armband", colour="#1a1c22", at=.24, len=.08)])

    person("reyes", "Dominic Reyes", 1.83, "male",
           sex="m", build="broad", skin="#b87c56",
           face=dict(iris="#4a3420", brow="#1c1412", beard="#1e1614"),
           hair=dict(style="long", open="face", colour="#1c1614", light="#44362e", lift=.012, side=.010, back=.014, front=.012, bottom=1.60, shine=True, ponytail=dict(tie="#5a3a22", low=True)),
           glasses=dict(kind="aviator", colour="#c8a850", lens="#2a2018"),
           torso=dict(pattern=("solid", "#4e3524", .10), open=True, tucked=False, ease=.030, edge="#2a1a10", edge_deg=30, inner_deg=22, under=("solid", "#23262a", .05),
                      collar=dict(colour="#3a261a", rows=[(1.45, .130, .100), (1.52, .112, .092)], lo=44, hi=316, step=30),
                      decals=[("pockets", .95, 22, .10, 54), ("band", .775, .81, ("rib", "#2a1a10")), ("line", 60, 1.40, 100, 1.40, 1.2, "#2a1a10"), ("line", -60, 1.40, -100, 1.40, 1.2, "#2a1a10"), ("stain", 180, 1.2, 30, .12, "#6a4a34", .3)]),
           sleeves=dict(pattern=("solid", "#4e3524", .10), fit=.022, cuff="#2a1a10", cuff_band="#2a1a10"), hands=dict(glove="#1c1816", fingerless=True),
           legs=dict(pattern=DARK_DENIM, fit="straight", decals=[("seam",), ("fade", "#5a7298"), ("bunch",)]), shoes=dict(kind="boot", colour="#241c18", detail="laces scuff", sole="#121010"),
           extras=[dict(kind="bandolier", colour="#2e1e14", shell="#c03020", n=6), dict(kind="belt", colour="#1c1612", z=.955, width=.045, buckle="#b8bcc0", under=True, gear=[(20, "badge", "#d8b040")])])


ARCANE = ["vesper", "crowe", "aldana", "graves", "sable"]
ENGINEERING = ["kruger", "delacroix", "odell", "santos", "nguyen"]
SPEED = ["rourke", "okoro", "pell", "vukic", "tran"]
ALCHEMY = ["whitlock", "banerjee", "adeyemi", "lund", "koenig"]
SLEUTHING = ["malone", "hart", "fitch", "baptiste", "yoon"]
FAITH = ["doyle", "agnes", "rosen", "rahman", "tenzin"]
MARKSMANSHIP = ["hutchins", "calloway", "marsh", "solberg", "reyes"]
FIGHTING = ["brannigan", "hollander", "voss", "tate", "kahale"]
TOWN = ["keller", "whitmore", "ruiz", "bishop", "larson", "foster", "yamada", "shapiro", "dupree", "mckay"]
