"""Midnight Shift: what's in the houses, the hotel, the apartments and the mansion, as pieces (Blender 5.3; set_kit.py,
set_furniture.py). Each takes the place of the code-built kind of the same name (render/props.js, interiorProps.js).

  python make_set_home.py [names]      -> public/models/props/pack-home.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import G, P, R, C, glow, jit, mix, mul, piece, run  # noqa: E402,F401
import set_furniture as F  # noqa: E402

H = "home"
TAU = math.tau
S = 7 / 6


# -- shared -------------------------------------------------------------------------------------------------------
@piece(H, "ixRug", cast=False)
def ix_rug(s, _):
    F.rug(s, 2.6, 1.8, "#6e2c2a", "#2f1a20", "#a3803f", .03)


@piece(H, "ixRugOld", cast=False)
def ix_rug_old(s, _):
    F.rug(s, 2.6, 1.8, "#4b3a30", "#241c18", "#64563a", .22)
    s.splat(.36, .24, (.5, .026, -.2), "#2a1512", 10, .4)


@piece(H, "ixRunner", cast=False)
def ix_runner(s, _):
    F.rug(s, S, .9, "#5a2026", "#2d1216", None, .05, fringe=False)
    for q in (-1, 1):
        s.box(S, .004, .025, (0, .013, q * .34), "brass2", kind="flat")


@piece(H, "crate")
def crate(s, _):
    s.crate((0, 0, 0), 1.0, .98, "pine2")
    s.panel(.34, .2, (.12, .56, .53), "paper", rot=(0, 0, 4))
    s.text("KEEP DRY", .09, (0, .27, .53), "ink", fit=.7, rot=(0, 0, 0))


@piece(H, "ixCrateStack")
def crate_stack(s, _):
    s.crate((0, 0, 0), .9, .75, "pine2", 4)
    s.crate((.05, .75, .02), .74, .58, "oak", -9)
    s.carton(.5, .34, .42, (-.1, 1.34, .04), 20, open_=True)
    s.tube([(.3, 1.34, .2), (.42, 1.38, .33), (.44, 1.0, .42), (.4, .72, .46)], .018, "rope", 4)
    s.text("FRAGILE", .1, (0, .3, .475), "red2", rot=(0, 4, 0), fit=.6)


@piece(H, "ixRubble")
def ix_rubble(s, _):
    """Ceiling come down: plaster, lath, bricks, a lamp still on its wire."""
    s.splat(.72, .66, (0, .008, 0), "#7b7468", 12, .3)
    s.splat(.52, .5, (.02, .014, 0), "#5a5449", 11, .3)
    for k in range(15):
        a, q = R.uniform(0, TAU), R.uniform(0, .42)
        h = R.uniform(.02, .5) * (1 - q)
        s.box(R.uniform(.2, .5), R.uniform(.03, .07), R.uniform(.18, .4), (math.cos(a) * q, h, math.sin(a) * q), jit(C(R.choice(("plaster", "#8b8374", "#6d665a"))), .1), rot=(R.uniform(-40, 40), R.uniform(0, 180), R.uniform(-35, 35)), skip="")
    for k in range(9):
        a, q = R.uniform(0, TAU), R.uniform(.2, .62)
        s.box(.2, .06, .1, (math.cos(a) * q, .02 + .2 * max(0, .45 - q), math.sin(a) * q), jit(C("brick"), .16), rot=(R.uniform(-25, 25), R.uniform(0, 180), R.uniform(-25, 25)), skip="")
    for k in range(8):
        a = R.uniform(0, 180)
        with s.at(R.uniform(-.2, .2), R.uniform(.15, .45), R.uniform(-.2, .2), ry=a, rz=R.uniform(-32, 32)):
            s.box(R.uniform(.6, 1.1), .02, .04, (0, 0, 0), jit(C("pine2"), .2), skip="")
    with s.at(0, .5, .05, ry=25, rz=19):
        s.box(1.35, .12, .14, (0, 0, 0), "#4a392a", skip="", j=.08)
        for q in (-.4, .1, .45):
            s.cyl(.008, .004, .1, (q, .12, 0), "iron2", 3)
    s.tube([(.1, .75, -.1), (.3, .55, -.3), (.42, .12, -.42)], .008, "black", 3)


@piece(H, "ixFurniturePile")
def furniture_pile(s, _):
    """Somebody barricaded this."""
    with s.at(0, .27, -.1, rx=90):                                     # a chest of drawers on its back
        s.box(1.0, .5, .5, (0, -.25, 0), "oak2", skip="")
    s.box(1.02, .5, .48, (-.04, 0, -.12), "oak2", j=.04)
    F.fronts(s, 1.0, .03, .48, .12, 2, 2, "oak", open_=(1, 1, .12), x0=-.04)
    with s.at(-.1, .56, -.08, rx=14, rz=-7):
        s.box(1.05, .045, .66, (0, 0, 0), "walnut", skip="", j=.05)
        for x, z in ((-.45, -.26), (.45, -.26), (.45, .26)):
            s.bar((x, .04, z), (x * 1.04, .46, z * 1.05), .05, "walnut2")
    s.chair((.24, .98, .02), 25, "oak", tilt=(174, 24))
    s.box(.4, .32, .36, (.32, .58, -.18), "cardboard", rot=(3, 18, 4), skip="")
    s.soft(.6, .14, .4, (-.3, .72, .0), "linen2", .07, rot=(12, 30, -14))
    s.tube([(-.6, .5, .1), (-.2, .9, .15), (.3, .85, .2), (.5, .3, .2)], .012, "rope", 3)


@piece(H, "ixCoffeeTable")
def coffee_table(s, _):
    F.table(s, 1.2, .6, .47, "walnut")
    s.box(1.0, .02, .42, (0, .14, 0), "walnut2", skip="")
    F.folded(s, -.25, .16, 0, ("wine", "grey2"), .3, .24, .02)
    for k, c in enumerate(("navy", "mustard")):
        s.box(.28, .022, .2, (-.28, .47 + k * .023, .05), c, rot=(0, 8 - 21 * k, 0))
    F.plate(s, .3, .47, .02, .085, "white2")
    F.cup(s, .3, .485, .02, a=40)
    s.box(.16, .035, .1, (.05, .47, -.12), "red2", rot=(0, 25, 0))       # a pack of cards, some dealt
    for k in range(4):
        s.panel(.06, .09, (.04 + k * .075, .474, .13), "white", rot=(-90, 0, R.uniform(-20, 20)))
    s.splat(.05, .05, (-.02, .4712, .17), "#2f1f15", 8, .05)


@piece(H, "ixConsole")
def console(s, _):
    F.table(s, 1.0, .38, .82, "walnut", over=.03)
    F.table_lamp(s, (.28, .82, 0), 1.15, "brass", "#cbb88a")
    F.picture(s, .24, .3, (-.24, .97, -.03), (-14, 12, 0), "brass2", "portrait", .03, .02)
    s.lathe((-.02, .82, .08), [(.05, 0), (.075, .03), (.07, .035), (.045, .012)], "sage", 8)
    s.tube([(-.04, .845, .08), (0, .85, .1), (.03, .845, .07)], .006, "brass", 3)   # keys left in the bowl
    s.panel(.2, .13, (.0, .823, -.1), "paper", rot=(-90, 0, 15))
    s.box(.7, .015, .26, (0, .16, 0), "walnut2", skip="")


@piece(H, "ixDiningSet")
def dining_set(s, _):
    """Supper, never cleared."""
    s.lathe((0, .69, 0), [(.53, 0), (.55, .02), (.55, .05)], "oak", 14)
    s.lathe((0, 0, 0), [(.05, .06), (.09, .2), (.05, .34), (.07, .6), (.16, .69)], "oak2", 8, top=False)
    for a in range(4):
        with s.at(ry=45 + a * 90):
            s.bar((0, .16, .04), (0, .03, .34), .06, "oak2", .07)
    s.chair((0, 0, -.72), 0, "oak")
    s.chair((-.72, 0, 0), 90, "oak")
    s.chair((.72, 0, 0), -90, "oak")
    s.chair((.08, 0, .72), 160, "oak")
    for a in (0, 90, 180, 270):
        with s.at(0, .74, 0, ry=a):
            F.plate(s, 0, 0, .36)
            s.box(.012, .004, .15, (.17, 0, .36), "steel", kind="chrome")
            s.box(.014, .004, .15, (-.17, 0, .36), "steel", kind="chrome")
            if a != 180:
                F.cup(s, .16, 0, .22, "#8fa3a8")
    s.ball(.07, (0, .77, .36), "#6b4a26", (1, .4, .8), 6, 3, .2)
    s.lathe((0, .74, 0), [(.11, 0), (.15, .06), (.13, .065), (.1, .02, C("#6d3f1e"))], "sage", 9)
    s.candle((.14, .74, .06), .1, .02, False)
    s.shards(4, .1, .1, .745, "#8fa3a8", .03)


@piece(H, "ixClothes", cast=False)
def clothes(s, _):
    """Dropped where they came off: a shirt, trousers, one sock."""
    def shirt(c):
        s.face([(-.2, .02, .3), (.2, .02, .3), (.19, .025, -.1), (.4, .015, .02), (.45, .015, -.12), (.18, .025, -.28), (.06, .03, -.3), (0, .03, -.25), (-.06, .03, -.3), (-.18, .025, -.28), (-.44, .015, -.2), (-.42, .015, -.05), (-.19, .025, -.1)], c)
        s.panel(.012, .5, (0, .032, .02), mul(C(c), .7), rot=(-90, 0, 0))
    with s.at(-.14, 0, .16, ry=30, s=.8):
        shirt("#40597c")
    with s.at(.12, .01, -.08, ry=-60):
        s.face([(-.16, .025, -.3), (.16, .025, -.3), (.2, .02, .3), (.05, .02, .32), (0, .03, -.05), (-.14, .02, .3), (-.27, .02, .24)][::-1], "#7b3334")
        s.panel(.3, .03, (0, .029, -.28), "#241d18", rot=(-90, 0, 0))
    s.ball(.07, (.05, .02, .42), "linen", (1.4, .4, .7), 6, 3, .2)


@piece(H, "ixClothesPile")
def clothes_pile(s, _):
    for k in range(18):
        a, q = R.uniform(0, TAU), R.uniform(0, .42) * (1 - k / 26)
        s.soft(R.uniform(.3, .5), R.uniform(.09, .16), R.uniform(.24, .4), (math.cos(a) * q, .04 + k * .035 * (1 - q), math.sin(a) * q), jit(C(R.choice(F.CLOTHES)), .1), .06, rot=(R.uniform(-28, 28), R.uniform(0, 180), R.uniform(-28, 28)), puff=.04)
    s.tube([(.35, .3, .3), (.5, .16, .42), (.56, .03, .55)], .035, "linen2", 5, r1=.05, caps=True)
    s.tube([(-.3, .5, .2), (-.52, .3, .3), (-.6, .06, .4)], .04, "#552a2a", 5, r1=.05, caps=True)
    s.box(.1, .06, .26, (.5, 0, -.3), "leather", rot=(0, 40, 0), taper=.8)


@piece(H, "ixCoatStand")
def coat_stand(s, _):
    s.lathe((0, .07, 0), [(.05, 0), (.03, .1), (.025, .8), (.04, .84), (.025, .9), (.022, 1.6), (.04, 1.66), (.02, 1.72)], "walnut", 7)
    for a in range(4):
        with s.at(ry=a * 90 + 20):
            s.tube([(0, .16, .02), (0, .1, .14), (0, .02, .24)], .02, "walnut", 4)
            s.tube([(0, 1.5, .02), (0, 1.56, .12), (0, 1.68, .15)], .012, "brass", 4, caps=True)
    with s.at(.1, 0, .07, ry=35):                                        # a long wet coat, a hat over it
        s.lathe((0, .52, .05), [(.17, 0), (.15, .4), (.19, .72), (.15, .9), (.05, .98)], "#2c3040", 8, sq=.6)
        for q in (-1, 1):
            s.tube([(q * .15, 1.38, .05), (q * .2, 1.1, .08), (q * .18, .78, .1)], .05, "#262a38", 6, caps=True)
        s.panel(.02, .7, (0, .92, .152), "#15171d")
    with s.at(-.1, 0, -.08, ry=200):
        s.lathe((0, .8, .03), [(.14, 0), (.13, .3), (.16, .5), (.04, .66)], "leather", 7, sq=.55)
    s.lathe((.02, 1.7, .08), [(.15, 0), (.15, .012), (.085, .02), (.08, .1), (.05, .115)], "#37302a", 9, rot=(10, 0, -8))
    s.splat(.14, .1, (.13, .006, .13), "#26241f", 8)


@piece(H, "ixDesk")
def desk(s, _):
    F.table(s, 1.1, .6, .79, "oak", "square", over=.03)
    s.box(.38, .62, .52, (.32, .08, 0), "oak2", skip="b")
    F.fronts(s, .36, .1, .68, .26, 3, 1, "oak", open_=(1, 0, .1), x0=.32)
    with s.at(-.1, 0, .46):
        s.chair((0, 0, 0), 168, "oak")
    s.box(.38, .1, .3, (-.12, .79, -.06), "#2c2f2c", taper=(1, .7))       # a typewriter, a page in it
    s.cyl(.035, .035, .42, (-.33, .9, -.13), "black", 7, rot=(0, 0, -90), caps="tb")
    s.leaf([(-.24, .91, -.14), (0, .91, -.14), (0, 1.14, -.2), (-.24, 1.14, -.2)], "paper", "flat")
    for k in range(4):
        s.panel(.17, .012, (-.12, 1.0 + k * .03, -.158), "ink", rot=(-14, 0, 0))
    for k in range(3):
        s.box(.32, .012, .022, (-.12, .835 + k * .012, .07 - k * .03), "cream")
    s.box(.2, .05, .28, (.3, .79, .05), "paper", rot=(0, 6, 0), j=.03)
    s.papers(3, .3, .18, .793)
    F.cup(s, .42, .79, -.2)
    s.papers(3, .5, .5, .01)


@piece(H, "cabinet")
def cabinet(s, _):
    """A wardrobe, one door not quite shut."""
    F.feet(s, 1.4, .58, .08)
    s.box(1.38, 1.8, .54, (0, .07, 0), "oak2", skip="b")
    F.fronts(s, 1.34, .1, .38, .27, 1, 2, "oak")
    F.doors(s, 1.34, .4, 1.84, .27, 2, "oak", ajar=(1, 24))
    s.box(1.44, .05, .6, (0, 1.87, 0), "oak", skip="", taper=1.02)
    s.box(1.36, .04, .54, (0, 1.92, 0), "oak2", taper=.96)
    s.box(.5, .16, .34, (-.32, 1.96, -.02), "leather", rot=(0, 8, 0))
    s.box(.52, .02, .03, (-.32, 2.03, .16), "brass2", rot=(0, 8, 0))
    s.soft(.4, .1, .3, (.35, 1.96, 0), "linen2", .04, rot=(0, -10, 0))
    s.face([(.62, .9, .3), (.68, .9, .34), (.66, .5, .36), (.61, .46, .31)], "wine", None)


@piece(H, "sofa")
def sofa(s, _):
    F.sofa(s, 2.2, .88, "#4d6a6e", .92)
    s.soft(.42, .14, .4, (-.55, .66, -.02), "mustard", .07, rot=(-58, 14, 6), puff=.05)
    s.grid(lambda u, v: (.42 + .5 * u, [.93, .95, .72, .6, .55, .32][min(5, round(v * 5))] + .012 * math.sin(u * 14), [-.42, -.26, -.15, -.02, .3, .455][min(5, round(v * 5))]), 5, 5, lambda u, v: C("wine") if int(v * 5) % 2 else C("linen2"), both=True)


@piece(H, "armchair")
def armchair(s, _):
    F.armchair(s, .88, .86, "#694b60")
    s.box(.26, .02, .19, (.02, .52, .14), "paper", rot=(0, 18, 0))
    s.panel(.2, .03, (.02, .545, .1), "ink", rot=(-90, 0, -18))


@piece(H, "table")
def low_table(s, _):
    F.table(s, 1.1, .6, .44, "oak")
    s.lathe((-.24, .44, 0), [(.1, 0), (.15, .05), (.14, .055), (.1, .02)], "teal", 9)
    for k in range(3):
        s.ball(.045, (-.24 + .05 * math.cos(k * 2.1), .49, .05 * math.sin(k * 2.1)), ("#8a5a20", "#6e3a1c", "#79602a")[k], n=6, m=4, rough=.1)
    s.box(.28, .02, .2, (.2, .44, .04), "navy", rot=(0, 20, 0))
    s.box(.26, .025, .19, (.22, .46, .02), "wine", rot=(0, -4, 0))
    s.box(.2, .02, .06, (.33, .44, -.18), "black", rot=(0, 30, 0))


@piece(H, "chair")
def chair(s, _):
    s.chair((0, 0, 0), 0, "oak", seat="oak", back=3)
    s.soft(.38, .035, .36, (0, .49, .01), "#6a3f38", .02)


@piece(H, "stool")
def stool(s, _):
    F.stool(s, (0, 0, 0), "red2", .78)


@piece(H, "bed")
def bed(s, _):
    """Along x, its head at -x."""
    with s.at(0, 0, 0, ry=90):
        F.bed(s, .98, 2.02, "#633a55", "walnut", .95)
        s.ball(.07, (.2, .62, -.5), "#6b4a2c", (1, 1.1, 1), 6, 4)            # a bear, waiting
        s.ball(.05, (.2, .72, -.5), "#7a5835", n=6, m=4)
        for q in (-1, 1):
            s.ball(.02, (.2 + q * .04, .765, -.5), "#6b4a2c", n=4, m=3)


@piece(H, "nightstand")
def nightstand(s, _):
    F.feet(s, .44, .38, .07)
    s.box(.42, .46, .36, (0, .06, 0), "walnut", skip="b")
    F.fronts(s, .4, .08, .5, .18, 2, 1, "oak2")
    s.box(.46, .03, .4, (0, .52, 0), "walnut", skip="")
    F.table_lamp(s, (-.07, .55, -.05), .92, "sage", "#d9caa0")
    s.box(.1, .08, .05, (.13, .55, .06), "cream", rot=(0, -12, 0))        # a clock, stopped
    s.panel(.075, .055, (.125, .59, .087), "ink", rot=(0, -12, 0))
    s.box(.13, .02, .17, (.13, .55, -.1), "ink", rot=(0, 10, 0))


@piece(H, "dresser")
def dresser(s, _):
    F.feet(s, 1.18, .48, .07)
    s.box(1.16, .7, .46, (0, .06, 0), "walnut", skip="b")
    F.fronts(s, 1.12, .08, .74, .23, 3, 2, "oak2", open_=(2, 0, .1))
    s.box(1.22, .035, .52, (0, .76, 0), "oak2", skip="")
    F.picture(s, .74, .6, (0, 1.1, -.17), (-5, 0, 0), "oak2", "mirror", .05, .035)
    for q in (-1, 1):
        s.bar((q * .39, .79, -.2), (q * .39, 1.14, -.21), .035, "oak2")
    s.lathe((-.42, .795, .02), [(.03, 0), (.035, .05), (.012, .08), (.02, .1)], "rose", 6)
    s.lathe((-.33, .795, -.04), [(.025, 0), (.02, .09), (.01, .13)], "amber" if "amber" in P else "mustard", 6)
    s.box(.18, .07, .12, (.38, .795, .02), "leather", rot=(0, -14, 0))
    s.box(.4, .004, .24, (0, .796, .05), "linen", kind="flat")
    s.box(.05, .015, .18, (.05, .8, .06), "bone", rot=(0, 60, 0))


@piece(H, "kitchenette")
def kitchenette(s, _):
    """Sink, stove, cupboards over it; a pan boiled dry."""
    s.box(1.98, .1, .5, (0, 0, -.03), "black", skip="b")
    s.box(1.98, .76, .58, (0, .09, -.01), "clap2", skip="b")
    F.doors(s, 1.2, .12, .66, .28, 3, "clap", "steel2", ajar=(1, 18), x0=-.38)
    F.fronts(s, 1.2, .68, .84, .28, 1, 3, "clap", "steel2", x0=-.38)
    s.box(2.0, .045, .62, (0, .85, 0), "#5d6660", skip="b")
    s.box(2.0, .16, .03, (0, .895, -.29), "tile", skip="bk")
    for x in range(8):
        s.panel(.008, .15, (-.86 + x * .25, .97, -.272), "grey2")
    # The sink, dishes in it.
    s.face([(-.75, .8965, .19), (-.25, .8965, .19), (-.25, .8965, -.17), (-.75, .8965, -.17)], "steel2", "chrome")
    s.face([(-.71, .898, .15), (-.29, .898, .15), (-.29, .898, -.13), (-.71, .898, -.13)], "#1b2022", "flat")
    s.tube([(-.5, .9, -.21), (-.5, 1.1, -.2), (-.5, 1.13, -.12), (-.5, 1.07, -.05)], .014, "steel", 5, kind="chrome")
    F.plate(s, -.56, .905, .02, .11)
    F.plate(s, -.44, .92, .0, .1, "sage")
    # The stove.
    s.box(.56, .74, .03, (.62, .1, .285), "white2", skip="bk")
    s.panel(.4, .22, (.62, .42, .303), "#141618")
    s.bar((.4, .62, .32), (.84, .62, .32), .02, "steel")
    for k in range(4):
        s.cyl(.022, .02, .02, (.43 + k * .125, .74, .3), "black", 6, rot=(90, 0, 0))
    for x in (.48, .76):
        for z in (-.15, .13):
            s.cyl(.085, .085, .008, (x, .897, z), "#121314", 9)
    s.lathe((.48, .905, .13), [(.1, 0), (.11, .08), (.1, .08), (.09, .01, C("#17100b"))], "iron2", 9)
    s.bar((.48, .97, .23), (.48, .985, .33), .022, "black")
    s.lathe((.76, .905, -.15), [(.09, 0), (.11, .06), (.05, .14), (.02, .15)], "red2", 8)   # a kettle
    s.tube([(.7, 1.02, -.15), (.76, 1.12, -.15), (.82, 1.02, -.15)], .01, "black", 3)
    # Cupboards over it, one hanging open and bare.
    s.box(1.96, .58, .3, (0, 1.44, -.16), "clap2", skip="")
    F.doors(s, 1.92, 1.46, 2.0, -.01, 4, "clap", "steel2", ajar=(2, 62))
    s.panel(.06, .3, (-.95, 1.2, -.28), "red2")


@piece(H, "frontDesk")
def front_desk(s, _):
    """The hotel's: a bell, the register, keys on their hooks, one missing."""
    s.box(2.4, 1.0, .5, (0, 0, .08), "#4a2a22", skip="b")
    for k in range(5):
        s.box(.4, .72, .02, (-.94 + k * .47, .14, .342), "#5c3529", skip="bk")
        s.panel(.28, .58, (-.94 + k * .47, .5, .365), "#3b201a")
    s.box(2.44, .1, .54, (0, 0, .09), "#2d1813", skip="b")
    s.box(2.5, .055, .66, (0, 1.0, .06), "oak", skip="")
    s.bar((-1.22, 1.0, .4), (1.22, 1.0, .4), .025, "brass", caps=False)
    s.lathe((.5, 1.055, .22), [(.055, 0), (.055, .012), (.045, .04), (.015, .055), (.012, .07)], "brass", 8)
    with s.at(-.12, 1.055, .1, rx=8):                                    # the register, open
        for q in (-1, 1):
            s.box(.24, .02, .32, (q * .122, 0, 0), "paper", rot=(0, 0, q * -3))
            for k in range(5):
                s.panel(.17, .008, (q * .12, .028, -.1 + k * .045), "ink", rot=(-90, 0, 0))
    s.line((.16, 1.08, .2), (.05, 1.09, .16), .014, "navy")
    F.table_lamp(s, (-.85, 1.055, .06), 1.05, "brass", "#3f6b4c")
    s.box(.34, .14, .3, (.95, 1.055, .02), "black", taper=(1, .7))
    # The keys behind.
    s.box(1.3, .68, .05, (0, 1.42, -.47), "walnut2", skip="k")
    s.box(1.36, .05, .09, (0, 2.1, -.45), "walnut", skip="k")
    for r in range(3):
        for k in range(7):
            x, y = -.51 + k * .17, 1.94 - r * .2
            s.box(.012, .012, .03, (x, y, -.41), "brass", skip="bk")
            if (r, k) not in ((1, 3), (2, 5)):
                s.panel(.022, .06, (x, y - .035, -.4), "brass")
                s.panel(.045, .05, (x, y - .085, -.398), "wine")
            else:
                s.panel(.06, .1, (x, y - .05, -.418), "#1e120c")


@piece(H, "mailboxes")
def mailboxes(s, _):
    s.box(1.4, 1.72, .26, (0, .04, 0), "brass2", skip="b")
    s.box(1.44, .05, .3, (0, 1.76, 0), "walnut", skip="")
    s.box(1.44, .3, .3, (0, 0, 0), "walnut", skip="b")
    for r in range(5):
        for k in range(5):
            x, y = -.54 + k * .27, .34 + r * .275
            if (r, k) == (2, 3):                                          # one forced, stuffed with letters
                s.panel(.24, .24, (x, y + .125, .133), "#0d0b08")
                for q in range(4):
                    s.box(.19, .012, .1, (x, y + .03 + q * .03, .14), "paper", rot=(0, R.uniform(-8, 8), R.uniform(-9, 9)), j=.08)
                with s.at(x - .12, y, .135, ry=-70):
                    s.box(.235, .23, .012, (.118, .004, 0), "brass", skip="b")
                continue
            s.box(.245, .245, .018, (x, y, .139), jit(C("brass"), .1), skip="bk")
            s.panel(.13, .035, (x, y + .185, .151), "#1d160c")
            s.panel(.09, .03, (x, y + .1, .151), "paper")
            s.box(.022, .03, .012, (x + .085, y + .1, .155), "brass2", skip="bk")
    for k in range(3):
        s.panel(.2, .12, (R.uniform(-.4, .5), .008 + k * .004, .26 + R.uniform(-.05, .05)), "paper", rot=(-90, 0, R.uniform(0, 180)))


@piece(H, "plant")
def plant(s, _):
    F.pot(s, (0, 0, 0), .21, .36, "#8d5533")
    F.leafy(s, (0, .32, 0), 13, .42, .85, "fern", .5, .11)
    s.leaves(5, .35, .35, .01)


@piece(H, "clock")
def clock(s, _):
    """The tall case clock: stopped at midnight."""
    w = C("walnut")
    s.box(.5, .1, .32, (0, 0, 0), mul(w, .8), skip="b")
    s.box(.46, .4, .28, (0, .1, 0), w, skip="b")
    s.box(.34, .9, .22, (0, .5, 0), mul(w, .95), skip="b")
    s.box(.46, .46, .27, (0, 1.4, 0), w, skip="")
    s.prism([(-.25, 1.86), (.25, 1.86), (.2, 1.93), (.06, 2.03), (0, 2.0), (-.06, 2.03), (-.2, 1.93)], -.13, .15, mul(w, 1.1))
    for q in (-1, 1):
        s.cyl(.02, .02, .4, (q * .205, 1.43, .13), "brass2", 5, caps="")
        s.ball(.03, (q * .2, 1.92, .1), "brass", n=5, m=4)
    s.panel(.22, .74, (0, .95, .115), "#0c0a08")
    s.bar((0, 1.28, .118), (.015, .78, .118), .01, "brass", caps=False)
    s.cyl(.065, .065, .012, (.018, .74, .118), "brass", 9, rot=(90, 0, 0), kind="chrome")
    s.cyl(.17, .17, .012, (0, 1.64, .135), "#d8cba4", 14, rot=(90, 0, 0))
    for k in range(12):
        a = TAU * k / 12
        s.panel(.012, .03, (math.sin(a) * .14, 1.64 + math.cos(a) * .14, .15), "ink", rot=(0, 0, -math.degrees(a)))
    s.bar((0, 1.64, .153), (0, 1.76, .153), .012, "ink")
    s.bar((0, 1.64, .156), (.004, 1.73, .156), .02, "ink")
    s.panel(.3, .2, (0, .3, .143), mul(w, .7))
    s.box(.02, .05, .02, (.14, .9, .115), "brass")


@piece(H, "portrait")
def portrait(s, _):
    """Stood on a chest against the wall. Its eyes are gone."""
    s.box(.98, .3, .3, (0, 0, 0), "walnut2", skip="b")
    F.doors(s, .92, .03, .28, .15, 2, "walnut")
    s.box(1.02, .03, .33, (0, .3, 0), "walnut", skip="")
    F.picture(s, .96, 1.42, (0, 1.05, -.02), (-4, 0, 0), "brass2", "portrait", .08, .05)
    for q in (-1, 1):
        for v in (-1, 1):
            s.ball(.055, (q * .44, 1.05 + v * .67, .035 - v * .045), "brass", n=6, m=3)
    for x, h in ((-.36, .08), (-.27, .05), (.37, .1)):
        s.candle((x, .33, .08), h, .02, False)


@piece(H, "fourPoster", limit=1300)
def four_poster(s, _):
    """Along x, its head at -x: moth-eaten curtains, one torn down."""
    with s.at(0, 0, 0, ry=90):
        F.bed(s, 1.44, 2.02, "wine", "walnut2", 1.2, foot=.6)
        for x in (-1, 1):
            for z in (-1, 1):
                s.lathe((x * .7, 0, z * .99), [(.05, 0), (.055, .5), (.035, .6), (.045, 1.2), (.03, 1.4), (.04, 2.08)], "walnut2", 6, top=False)
                s.ball(.045, (x * .7, 2.17, z * .99), "walnut", n=6, m=3)
        for x in (-1, 1):
            s.box(.06, .08, 2.0, (x * .7, 2.04, 0), "walnut", skip="")
        for z in (-1, 1):
            s.box(1.44, .08, .06, (0, 2.04, z * .99), "walnut", skip="")
        s.grid(lambda u, v: ((u - .5) * 1.4, 2.1 - .1 * math.sin(math.pi * u) * math.sin(math.pi * v), (.5 - v) * 1.98), 4, 5, "#54283a", both=True, j=.05)
        def drape(x0, z0, x1, z1, h=1.55, gone=0):
            n = 7
            s.grid(lambda u, v: (x0 + (x1 - x0) * u + .03 * math.sin(u * 20) * (z1 != z0), 2.05 - h * (1 - v) * (1 - gone * u), z0 + (z1 - z0) * u + .03 * math.sin(u * 20) * (x1 != x0)), n, 2, "#5e2c40", both=True, j=.08)
        drape(-.74, -.98, -.74, -.45)
        drape(.74, -.45, .74, -.98)
        drape(-.74, .55, -.74, .98, 1.5, .4)
        for k in range(8):                                               # the fringe round the top
            for q in (-1, 1):
                s.leaf([(q * .735, 2.05, -.94 + k * .25), (q * .735, 2.05, -.72 + k * .25), (q * .74, 1.9, -.83 + k * .25)], "#7a5a2c", None)


@piece(H, "grandPiano", limit=1200)
def piano(s, _):
    """The keys at +z; its lid up, a string sprung."""
    b = C("#1b1a1c")
    plan = [(-.74, .45), (.74, .45), (.74, -.05), (.62, -.5), (.3, -.78), (.12, -1.08), (-.2, -1.16), (-.55, -1.08), (-.72, -.8)]
    def slab_(pts, y0, y1, c, top=True, k=1.0):
        n = len(pts)
        for i in range(n):
            a, e = pts[i], pts[(i + 1) % n]
            s.face([(a[0] * k, y0, a[1] * k), (e[0] * k, y0, e[1] * k), (e[0] * k, y1, e[1] * k), (a[0] * k, y1, a[1] * k)], c, "chrome")
        if top:
            s.face([(p[0] * k, y1, p[1] * k) for p in pts], top if top is not True else c, None)
    slab_(plan, .62, .95, b, C("#6d4a22"))
    slab_(plan, .952, .953, b, "#8a6430", .93)
    s.face([(p[0], .62, p[1]) for p in plan[::-1]], "#0c0c0d")
    for k in range(9):                                                    # strings, one let go
        x = -.6 + k * .12
        s.line((x, .958, .32), (x - .02, .958, -.92 + abs(k - 1.5) * .11), .008, "steel", "flat")
    s.tube([(.3, .96, 0), (.36, 1.2, -.05), (.3, 1.32, .06), (.38, 1.4, .1)], .004, "steel", 3)
    with s.at(-.74, .97, 0, rz=38):                                       # the lid
        pts = [(p[0] + .74, p[1]) for p in plan]
        s.face([(x, 0, z) for x, z in pts], mul(b, 1.4), "chrome")
        s.face([(x, -.02, z) for x, z in pts[::-1]], "#0d0d0e", "chrome")
        for i in range(len(pts)):
            a, e = pts[i], pts[(i + 1) % len(pts)]
            s.face([(a[0], -.02, a[1]), (e[0], -.02, e[1]), (e[0], 0, e[1]), (a[0], 0, a[1])], b)
    s.bar((.6, .96, -.1), (.22, 1.72, -.12), .02, "#1b1a1c")
    s.box(1.46, .1, .3, (0, .6, .58), b, skip="")
    s.box(1.3, .02, .16, (0, .7, .62), "bone")
    for k in range(18):
        s.panel(.006, .15, (-.612 + k * .072, .7215, .62), "ink", rot=(-90, 0, 0))
        if k % 7 not in (2, 6):
            s.box(.03, .02, .09, (-.612 + k * .072, .72, .585), "black", skip="b")
    for q in (-1, 1):
        s.box(.08, .14, .3, (q * .7, .7, .58), b, skip="b")
    s.box(.7, .28, .02, (0, .97, .36), b, rot=(-14, 0, 0), skip="b")
    for q in (-1, 1):
        s.panel(.2, .24, (q * .105, 1.11, .345), "paper", rot=(-14, 0, 0))
    for x, z in ((-.6, .4), (.6, .4), (-.25, -.9)):
        F.turned(s, x, z, .62, .06, "#1b1a1c")
    s.box(.86, .05, .36, (0, .44, 1.12), b, skip="")
    s.soft(.82, .07, .33, (0, .49, 1.12), "wine", .03, puff=.01)
    with s.at(0, 0, 1.12):
        s.legs(.8, .32, .44, b, .06)
    s.lathe((.55, .955, .2), [(.05, 0), (.02, .03), (.02, .1), (.05, .12)], "brass", 7)
    s.candle((.55, 1.07, .2), .07, .02, False)


def ghost(s, prof, w, seed_=0, col="#b9b4a6"):
    """A dust sheet over something: prof is its middle's height front to back [(z, y)], w across; hem in folds on the floor."""
    c = C(col)
    n, m = 14, len(prof) - 1
    def f(u, v):
        x = (u - .5) * 2
        i = min(m, round(v * m))
        z, y = prof[i]
        e = max(0, abs(x) - .78) / .22
        xx = math.copysign(min(1, abs(x) / .78) * w / 2 + e * .035 * (1 + math.sin(i * 2.4 + u * 3)), x) if x else 0
        yy = y * (1 - e) + .008 * e - (.03 * math.sin(math.pi * abs(x)) if e == 0 else 0)
        zz = z + (.025 * math.sin(u * 22) if i in (0, m) else 0)
        return (xx, max(.006, yy), zz)
    s.grid(f, n, m, c, j=.05)


@piece(H, "sheeted")
def sheeted(s, _):
    """An armchair under a dust sheet. Or somebody sitting in one."""
    ghost(s, [(.53, .006), (.45, .2), (.42, .46), (.2, .5), (-.1, .56), (-.2, .96), (-.34, .99), (-.42, .6), (-.5, .006)], .94)
    s.ball(.13, (.02, .96, -.12), "#b9b4a6", (1, 1.05, 1), 8, 5)
    s.tube([(-.38, .55, -.1), (-.4, .62, .15), (-.38, .52, .4)], .07, "#b1ac9e", 6, caps=True)
    s.tube([(.38, .55, -.1), (.4, .62, .15), (.38, .52, .4)], .07, "#b1ac9e", 6, caps=True)


@piece(H, "sheetedSofa")
def sheeted_sofa(s, _):
    ghost(s, [(.52, .006), (.44, .2), (.4, .46), (.2, .5), (-.08, .55), (-.2, .92), (-.34, .95), (-.44, .6), (-.54, .006)], 2.24)
    for x in (-1, 1):
        s.tube([(x * 1.02, .55, -.12), (x * 1.04, .64, .12), (x * 1.02, .52, .4)], .09, "#b1ac9e", 7, caps=True)
    s.splat(.14, .1, (.3, .55, .1), "#8f8775", 8)


@piece(H, "candelabra")
def candelabra(s, _):
    s.lathe((0, 0, 0), [(.17, 0), (.17, .02), (.08, .05), (.04, .1), (.025, .16), (.022, .6), (.045, .66), (.02, .72), (.02, 1.3), (.04, 1.36), (.02, 1.4), (.02, 1.5)], "iron2", 8)
    for q, h in ((-1, .13), (0, .17), (1, .09)):
        if q:
            s.tube([(0, 1.3, 0), (q * .14, 1.27, 0), (q * .27, 1.36, 0), (q * .28, 1.47, 0)], .016, "iron2", 5)
        s.lathe((q * .28, 1.48, 0), [(.015, 0), (.06, .02), (.055, .025), (.03, .015)], "iron2", 8)
        s.cyl(.024, .02, h, (q * .28, 1.5, 0), "linen", 6)
        s.tube([(q * .28 + .022, 1.5 + h * .8, .01), (q * .28 + .035, 1.49, .015), (q * .28 + .04, 1.42, .012)], .007, "linen", 3)
    s.splat(.06, .05, (.2, .012, .06), "linen", 7)


@piece(H, "tvSet")
def tv_set(s, _):
    s.box(.68, .06, .42, (0, .36, 0), "walnut", skip="")
    s.legs(.62, .38, .37, "walnut2", .045)
    s.box(.6, .03, .36, (0, .16, 0), "walnut2", skip="")
    s.box(.4, .08, .26, (-.05, .19, 0), "black")
    F.tv(s, (0, .42, 0), .64, .46, .44, "off")
    for q in (-1, 1):
        s.tube([(0, .88, -.05), (q * .2, 1.08, -.08)], .006, "steel", 3)
    s.box(.1, .03, .07, (0, .88, -.05), "black")


@piece(H, "floorLamp")
def floor_lamp(s, _):
    s.lathe((0, 0, 0), [(.16, 0), (.16, .02), (.05, .05), (.018, .08), (.016, .7), (.03, .73), (.016, .76), (.014, 1.36)], "brass2", 8, top=False)
    F.lampshade(s, (0, 1.33, 0), .21, .13, .29, "#cbb78a", n=10)
    s.tube([(.07, 1.35, .05), (.075, 1.2, .055)], .004, "brass", 3)


# -- hotel and apartments ----------------------------------------------------------------------------------------
@piece(H, "htBed")
def ht_bed(s, _):
    F.bed(s, 1.58, 2.02, "#6a3a4a", "walnut", 1.1, posts=True)
    s.box(.24, .01, .16, (-.35, .57, .2), "paper", rot=(0, 20, 0))


@piece(H, "apBed")
def ap_bed(s, _):
    F.bed(s, 1.0, 2.0, "#3c5b78", "oak", .98)
    F.folded(s, .2, .53, .62, ("sage", "linen2"), .36, .28, .05, 12)


@piece(H, "htDresserTV")
def ht_dresser(s, _):
    F.feet(s, 1.96, .46, .06)
    s.box(1.96, .72, .46, (0, .05, 0), "walnut", skip="b")
    F.fronts(s, 1.92, .07, .75, .23, 3, 3, "walnut", open_=(1, 2, .13))
    s.box(2.0, .035, .5, (0, .77, 0), "oak2", skip="")
    F.tv(s, (-.4, .805, -.02), .7, .48, .4, "off")
    F.table_lamp(s, (.6, .805, -.02), 1.05, "teal", "#cbb88a")
    s.box(.2, .02, .28, (.2, .805, .04), "wine", rot=(0, 10, 0))
    s.box(.1, .07, .12, (.88, .805, .05), "linen", rot=(0, -8, 0))
    s.panel(.13, .1, (.29, .807, -.12), "paper", rot=(-90, 0, 20))


def suitcase(s, w, h, d, at, col, ry=0, rot=None):
    with s.at(*at, ry=ry, rx=(rot or (0, 0))[0], rz=(rot or (0, 0))[1]):
        c = C(col)
        s.soft(w, h, d, (0, 0, 0), c, .03)
        for x in (-.3, .3):
            s.box(.045, h + .008, d + .012, (x * w, 0, 0), mul(c, .5), skip="b")
        s.box(w + .008, .015, d + .01, (0, h * .52, 0), "brass2", skip="tb")
        s.tube([(-.07, h * .5, d / 2), (-.06, h * .5, d / 2 + .045), (.06, h * .5, d / 2 + .045), (.07, h * .5, d / 2)], .012, mul(c, .5), 4)


@piece(H, "htLuggageRack")
def luggage_rack(s, _):
    for x in (-.28, .28):
        for q in (-1, 1):
            s.bar((x, .02, q * .2), (x, .55, -q * .18), .03, "oak2")
    for q in (-1, 1):
        s.bar((-.32, .55, q * .19), (.32, .55, q * .19), .032, "oak2")
    for x in (-.18, 0, .18):
        s.box(.06, .008, .38, (x, .552, 0), "wine", skip="b")
    suitcase(s, .6, .26, .4, (0, .565, 0), "#5b3a26")
    s.panel(.12, .08, (.12, .828, .05), "cream", rot=(-90, 0, 20))
    s.panel(.1, .07, (-.12, .829, -.08), "teal", rot=(-90, 0, -12))


@piece(H, "htLuggageCart")
def luggage_cart(s, _):
    F.wheel4(s, .78, .46, .06)
    s.box(.9, .05, .56, (0, .13, 0), "brass", skip="")
    s.box(.84, .012, .5, (0, .18, 0), "wine", skip="b")
    for x in (-.42, .42):
        for z in (-.24, .24):
            s.bar((x, .18, z), (x, 1.62, z), .028, "brass", caps=False)
    for z in (-.24, .24):
        s.tube([(-.42 * math.cos(math.pi * k / 8), 1.62 + .5 * math.sin(math.pi * k / 8), z) for k in range(9)], .015, "brass", 5)
    s.bar((-.05, 2.12, -.24), (-.05, 2.12, .24), .025, "brass")
    s.bar((-.42, 1.66, 0), (.42, 1.66, 0), .022, "brass")
    for x in (-.42, .42):
        s.bar((x, 1.66, -.24), (x, 1.66, .24), .025, "brass")
    F.garment(s, .08, 1.62, 0, "#2b3a58", .4, .85, .07, 85)
    suitcase(s, .62, .22, .42, (-.06, .19, -.02), "#5b2f2a", 4)
    suitcase(s, .5, .18, .34, (.05, .415, 0), "#33465e", -9)
    s.cyl(.14, .14, .16, (.0, .6, .02), "leather", 10, top="oak")


@piece(H, "apFridge")
def fridge(s, _):
    c = C("#cfc8ad")
    s.box(.68, 1.72, .6, (0, .02, -.04), c, skip="b")
    s.soft(.67, 1.08, .07, (0, .06, .295), jit(c, .03), .02)
    s.soft(.67, .54, .07, (0, 1.17, .295), jit(c, .03), .02)
    for y, h in ((.72, .36), (1.22, .3)):
        s.tube([(-.27, y, .33), (-.27, y + .03, .37), (-.27, y + h - .03, .37), (-.27, y + h, .33)], .014, "steel", 4, kind="chrome")
    for x, y, w, h, c2 in ((.1, 1.45, .13, .17, "paper"), (.2, .85, .2, .15, "white"), (-.03, .95, .1, .12, "yellow"), (.16, 1.0, .11, .08, "paper")):
        s.panel(w, h, (x, y, .334), c2, rot=(0, 0, R.uniform(-7, 7)))
        s.cyl(.014, .014, .01, (x, y + h * .42, .334), R.choice(("red", "blue", "mustard")), 5, rot=(90, 0, 0))
    for a, b in (((.13, .84), (.2, .88)), ((.2, .88), (.27, .83)), ((.2, .88), (.2, .81))):   # a child's drawing, a tall thin man
        s.line((a[0], a[1], .339), (b[0], b[1], .339), .008, "black", "flat")
    s.carton(.3, .2, .22, (-.1, 1.74, -.05), 10)
    s.lathe((.2, 1.74, 0), [(.06, 0), (.08, .1), (.05, .13)], "sage", 7)


@piece(H, "apTable")
def ap_table(s, _):
    s.box(.8, .035, .8, (0, .73, 0), "#c9bd9a", skip="")
    for a in range(4):
        with s.at(ry=a * 90):
            s.box(.8, .035, .012, (0, .73, .4), "steel", kind="chrome", skip="bk")
    s.lathe((0, 0, 0), [(.26, 0), (.25, .02), (.05, .06), (.035, .1), (.035, .68), (.12, .73)], "steel2", 8, top=False)
    F.plate(s, .14, .765, .06, .12)
    s.ball(.045, (.15, .775, .07), "#8a6a3a", (1.3, .5, 1), 6, 3, .2)
    F.cup(s, -.18, .765, .1, "teal", a=200)
    s.box(.13, .2, .06, (-.14, .765, -.18), "mustard", rot=(0, 20, 0))
    s.panel(.1, .06, (-.13, .88, -.147), "red", rot=(0, 20, 0))
    s.box(.24, .012, .3, (.17, .765, -.2), "paper", rot=(0, -14, 0))
    s.panel(.18, .03, (.17, .78, -.3), "ink", rot=(-90, 0, 14))


@piece(H, "apBike")
def bike(s, _):
    """A small wheel for the stairwell: 1.06 long. Leaning on its stand."""
    with s.at(0, 0, 0, rz=0, rx=5):
        def whl(x):
            s.tube([(x + math.cos(TAU * k / 14) * .235, .26 + math.sin(TAU * k / 14) * .235, 0) for k in range(14)], .022, "#17181a", 5, closed=True)
            s.tube([(x + math.cos(TAU * k / 12) * .205, .26 + math.sin(TAU * k / 12) * .205, 0) for k in range(12)], .008, "steel", 3, closed=True)
            for k in range(6):
                a = math.pi * k / 6
                s.line((x + math.cos(a) * .2, .26 + math.sin(a) * .2, .001), (x - math.cos(a) * .2, .26 - math.sin(a) * .2, .001), .006, "steel2")
            s.cyl(.025, .025, .07, (x, .26, -.035), "steel", 6, rot=(90, 0, 0), caps="tb")
        whl(-.29)
        whl(.29)
        c = "#39708c"
        A, B, D, E = (-.29, .26, 0), (-.05, .25, 0), (-.13, .68, 0), (.2, .7, 0)
        for a, b in ((A, B), (A, (-.115, .6, 0)), (B, D), (B, (.21, .62, 0)), ((-.115, .62, 0), E)):
            s.tube([a, b], .017, c, 5)
        s.tube([(.17, .82, 0), E, (.215, .6, 0), (.29, .26, 0)], .016, c, 5)
        s.tube([(.27, .86, -.22), (.17, .84, -.12), (.17, .82, 0), (.17, .84, .12), (.27, .86, .22)], .012, "steel", 4, caps=True, kind="chrome")
        for q in (-1, 1):
            s.tube([(.17, .841, q * .13), (.27, .861, q * .225)], .018, "black", 5, caps=True)
        s.soft(.24, .05, .13, (-.15, .7, 0), "black", .03)
        s.cyl(.07, .07, .015, (-.05, .25, .03), "steel2", 9, rot=(90, 0, 0), caps="tb")
        s.bar((-.05, .25, .05), (-.03, .11, .07), .018, "steel2")
        s.box(.08, .02, .08, (-.03, .1, .11), "black", skip="")
        s.box(.2, .14, .2, (.33, .68, 0), "wire" if "wire" in P else "rope", skip="t", taper=1.15)
        s.box(.03, .05, .05, (.22, .73, 0), "red2")


@piece(H, "apTrash")
def trash(s, _):
    for x, z, c, lid in ((-.24, 0, "#49584a", True), (.3, .06, "#4a4e58", False)):
        s.lathe((x, 0, z), [(.24, 0), (.27, .3), (.275, .32), (.27, .34), (.29, .62), (.295, .64), (.29, .66), (.3, .86)] + ([] if lid else [(.27, .86), (.26, .7, C("black"))]), c, 11)
        if lid:
            s.lathe((x, .87, z), [(.32, 0), (.32, .03), (.2, .08), (.03, .1)], mul(C(c), .85), 11)
            s.tube([(x - .06, .96, z), (x - .05, 1.0, z), (x + .05, 1.0, z), (x + .06, .96, z)], .012, "steel2", 3)
        else:
            s.bag(x, z, .6, .24)
            s.bag(x + .02, z - .06, .76, .2, "white2")
    s.bag(.02, .4, 0, .22)
    s.box(.3, .02, .3, (-.34, .0, .38), "cardboard", rot=(0, 20, 0), skip="b")
    s.bottle((.36, .03, .44), .24, "green", rot=(88, 40, 0))
    s.splat(.2, .12, (.14, .006, .46), "#2c2418", 8)


@piece(H, "apStairs")
def ap_stairs(s, _):
    F.stairs(s, 1.9, 10, .18, .32, 1.6, "oak", None, (1,), "walnut2")
    s.box(.24, .02, .3, (-.3, .555, .8), "paper", rot=(0, 25, 0))
    s.ball(.07, (.35, .97, .2), "red2", n=7, m=5)                          # a child's ball, on the fifth stair


# -- the mansion -------------------------------------------------------------------------------------------------
@piece(H, "msChandelier")
def chandelier(s, _):
    """Hung from 3.2."""
    s.tube([(0, 3.2, 0), (0, 2.86, 0)], .008, "iron2", 3)
    s.lathe((0, 2.4, 0), [(.01, 0), (.04, .04), (.02, .08), (.06, .16), (.075, .22), (.02, .3), (.03, .4), (.012, .48)], "#3d352a", 7, top=False)
    for k in range(6):
        a = TAU * k / 6
        x, z = math.sin(a), math.cos(a)
        s.tube([(x * .05, 2.56, z * .05), (x * .16, 2.47, z * .16), (x * .32, 2.48, z * .32), (x * .39, 2.58, z * .39)], .012, "#3d352a", 4)
        s.lathe((x * .39, 2.58, z * .39), [(.012, 0), (.045, .02), (.03, .02)], "#4c4234", 6)
        s.cyl(.017, .014, R.uniform(.05, .11), (x * .39, 2.6, z * .39), "linen", 5)
        b = a + TAU / 12
        s.rope((x * .39, 2.58, z * .39), (math.sin(a + TAU / 6) * .39, 2.58, math.cos(a + TAU / 6) * .39), .06, .005, "#93a6ab", 4)
        s.lathe((math.sin(b) * .3, 2.36, math.cos(b) * .3), [(.001, 0), (.022, .04), (.001, .1)], "#93a6ab", 4, top=False, kind="chrome")
    s.leaf([(.1, 2.7, .02), (.3, 2.6, .24), (.05, 2.6, .1)], "#6f6d66", "wire")   # a cobweb


@piece(H, "msStairs")
def ms_stairs(s, _):
    F.stairs(s, 2.1, 10, .19, .32, 1.6, "walnut2", "#5e2228", (-1, 1), "walnut2")


@piece(H, "msWardrobe")
def ms_wardrobe(s, _):
    F.feet(s, 1.12, .6, .09, "walnut2", .05)
    s.box(1.08, 2.04, .56, (0, .08, 0), "walnut2", skip="b")
    s.panel(.98, 1.68, (0, 1.14, .283), "#080607")
    s.box(1.18, .06, .64, (0, 2.12, 0), "walnut", skip="", taper=1.03)
    s.prism([(-.55, 2.18), (.55, 2.18), (.4, 2.24), (.12, 2.32), (-.12, 2.32), (-.4, 2.24)], -.05, .25, "walnut2")
    s.box(1.12, .26, .6, (0, .06, .02), "walnut", skip="b")
    F.fronts(s, 1.04, .09, .3, .32, 1, 2, "walnut2")
    F.doors(s, 1.02, .34, 2.08, .285, 2, "walnut", ajar=(1, 64))
    F.garment(s, .14, 1.94, .25, "#2b2129", .34, 1.1, .09, 60)              # what's hung in it; and fingers round the edge
    F.garment(s, .32, 1.94, .25, "#5b4c56", .3, .8, .09, 75)
    for k in range(4):
        s.tube([(.02, 1.32 - k * .024, .286), (.045, 1.32 - k * .026, .32), (.02, 1.315 - k * .028, .335)], .008, "#b4a892", 4)


@piece(H, "msVanity")
def ms_vanity(s, _):
    for q in (-1, 1):
        s.box(.3, .62, .44, (q * .34, .08, -.02), "walnut2", skip="b")
        F.fronts(s, .28, .1, .68, .2, 3, 1, "walnut", x0=q * .34)
        with s.at(q * .34, 0, -.02):
            F.feet(s, .3, .44, .08)
    s.box(1.02, .035, .5, (0, .72, 0), "walnut", skip="")
    s.box(.4, .08, .4, (0, .64, 0), "walnut2", skip="t")
    F.picture(s, .52, .8, (0, 1.2, -.19), (-4, 0, 0), "brass2", "mirror", .05, .035)
    for q in (-1, 1):
        F.picture(s, .24, .66, (q * .37, 1.14, -.13), (-3, -q * 28, 0), "brass2", "mirror", .035, .03)
    for a in range(4):                                                    # cracked from one point
        b = math.radians(30 + a * 85)
        s.line((.06, 1.28, -.168), (.06 + math.cos(b) * .2, 1.28 + math.sin(b) * .22, -.166), .008, "#dfe6e6", "flat")
    s.lathe((-.32, .755, .08), [(.035, 0), (.045, .05), (.015, .08), (.02, .11)], "rose", 7)
    s.lathe((-.2, .755, .02), [(.02, 0), (.025, .06), (.008, .09), (.02, .1)], "#6b8f8c", 6)
    s.lathe((.32, .755, .05), [(.06, 0), (.06, .05), (.05, .055)], "brass", 8)
    s.box(.05, .015, .2, (.08, .755, .1), "bone", rot=(0, 50, 0))
    s.tube([(.28, .815, .05), (.24, .8, .12), (.3, .757, .16), (.36, .757, .12)], .008, "white", 3)
    with s.at(0, 0, .46):
        for a in range(4):
            with s.at(ry=45 + 90 * a):
                F.turned(s, 0, .2, .36, .028, "walnut2")
        s.soft(.42, .12, .38, (0, .35, 0), "#5e2c38", .05, puff=.03)


@piece(H, "msDiningTable", limit=2400)
def ms_dining(s, _):
    """Laid for ten. Nobody's sat; there's dust on the plates."""
    F.table(s, 3.4, 1.1, .78, "walnut2")
    s.box(3.1, .006, .5, (0, .781, 0), "linen", kind="flat")
    for x in (-1.15, -.38, .38, 1.15):
        s.chair((x, 0, -.74), R.uniform(-4, 4), "walnut2", seat="wine", back=2, hb=1.05)
        s.chair((x + (.12 if x == .38 else 0), 0, .74), 180 + (24 if x == .38 else R.uniform(-4, 4)), "walnut2", seat="wine", back=2, hb=1.05)
        for q in (-1, 1):
            F.plate(s, x, .782, q * .36, .115)
            s.box(.012, .004, .14, (x + .16, .782, q * .36), "steel", kind="chrome", skip="b")
            s.box(.014, .004, .14, (x - .16, .782, q * .36), "steel", kind="chrome", skip="b")
            s.lathe((x + .16, .782, q * .2), [(.026, 0), (.006, .01), (.006, .06), (.03, .1), (.027, .14)], "#8ea3a6", 5, top=False)
    s.chair((-1.62, 0, 0), 90, "walnut2", seat="wine", back=2, hb=1.15)
    s.chair((1.62, 0, 0), -90, "walnut2", seat="wine", back=2, hb=1.15)
    s.lathe((0, .787, 0), [(.09, 0), (.03, .03), (.018, .1), (.03, .2), (.015, .3)], "brass2", 7, top=False)
    for q in (-1, 0, 1):
        if q:
            s.tube([(0, 1.0, 0), (q * .12, .99, 0), (q * .2, 1.09, 0)], .01, "brass2", 4)
        s.cyl(.03, .035, .015, (q * .2, 1.09, 0), "brass2", 6)
        s.candle((q * .2, 1.1, 0), (.12, .19, .07)[q + 1], .016, False)
    s.lathe((-.75, .787, 0), [(.16, 0), (.2, .02), (.18, .02), (.12, .012)], "steel", 10, kind="chrome")
    s.lathe((-.75, .8, 0), [(.15, 0), (.13, .08), (.06, .13), (.015, .14), (.02, .17)], "steel", 10, kind="chrome")
    s.lathe((.8, .787, 0), [(.09, 0), (.14, .06), (.12, .06), (.08, .02)], "teal", 9)
    for k in range(4):
        s.ball(.042, (.8 + .05 * math.cos(k * 1.7), .85, .05 * math.sin(k * 1.7)), "#3f2f22", n=5, m=4, rough=.2)


@piece(H, "msSideboard")
def ms_sideboard(s, _):
    F.feet(s, 2.12, .5, .1, "walnut2", .05)
    s.box(2.1, .78, .48, (0, .09, 0), "walnut2", skip="b")
    F.doors(s, 2.04, .12, .66, .24, 4, "walnut", ajar=(2, 14))
    F.fronts(s, 2.04, .68, .85, .24, 1, 3, "walnut")
    s.box(2.18, .04, .55, (0, .87, 0), "walnut", skip="")
    F.picture(s, 1.7, .86, (0, 1.42, -.2), (-3, 0, 0), "brass2", "mirror", .07, .05)
    F.pot(s, (-.62, .91, .02), .1, .2, "porcelain", n=8)
    for k in range(5):
        F.flower(s, (-.62, 1.08, .02), (-.62 + R.uniform(-.16, .16), 1.28 + R.uniform(0, .12), .02 + R.uniform(-.08, .12)), "#5e3a34", .035, "#4b472c")
    s.lathe((.55, .91, .02), [(.08, 0), (.1, .1), (.06, .18), (.03, .22), (.045, .26)], "sage", 8)
    s.lathe((.05, .91, .04), [(.15, 0), (.17, .012), (.14, .012)], "steel2", 10, kind="chrome")
    s.bottle((.02, .925, .03), .24, "#6b3a1e")
    for x in (.1, .16):
        s.lathe((x, .925, .06), [(.022, 0), (.026, .07)], "#8ea3a6", 6, top=False)


@piece(H, "msFireplace")
def ms_fireplace(s, _):
    """The last of the fire still in it."""
    st, dk = C("#6d6860"), C("#4d4943")
    s.box(2.3, .06, .6, (0, 0, 0), dk, skip="b")
    for q in (-1, 1):
        s.box(.42, 1.12, .42, (q * .86, .06, -.08), st, skip="b", j=.03)
        s.box(.48, .12, .47, (q * .86, .06, -.07), dk, skip="b")
        s.box(.28, .7, .02, (q * .86, .28, .14), mul(st, 1.12), skip="bk")
        s.box(.48, .08, .47, (q * .86, 1.1, -.07), mul(st, 1.1), skip="")
    s.box(1.32, .36, .4, (0, .82, -.08), st, skip="k", j=.03)
    s.box(.24, .3, .06, (0, .86, .13), mul(st, 1.15), taper=1.25, skip="k")
    s.box(2.28, .09, .56, (0, 1.18, -.02), mul(st, 1.12), skip="")
    # The hearth: sooty brick, a grate, embers.
    s.face([(-.65, .06, -.26), (.65, .06, -.26), (.65, .82, -.26), (-.65, .82, -.26)], "#15110f")
    for q in (-1, 1):
        s.face([(q * .65, .06, .1), (q * .65, .06, -.26), (q * .65, .82, -.26), (q * .65, .82, .1)][::q], "#221b17")
    s.face([(-.65, .062, .1), (.65, .062, .1), (.65, .062, -.26), (-.65, .062, -.26)], "#1d1815")
    for k in range(6):
        s.bar((-.34 + k * .136, .16, -.2), (-.34 + k * .136, .16, .06), .02, "iron", caps=False)
    for z in (-.18, .05):
        s.bar((-.42, .15, z), (.42, .15, z), .026, "iron")
        for x in (-.4, .4):
            s.bar((x, .06, z), (x, .32 if z > 0 else .15, z), .03, "iron2")
    s.logbar((-.34, .23, -.06), (.3, .22, -.1), .06, "char", 7, "char")
    s.logbar((-.22, .3, -.04), (.33, .29, .0), .05, "char", 7, "ember" if "ember" in P else "char")
    for k in range(9):
        s.ball(R.uniform(.02, .035), (R.uniform(-.3, .3), .18, R.uniform(-.16, .03)), glow(R.choice(("ember", "ember2", "ember2")), R.uniform(.5, .9)), n=5, m=3, kind="glow")
    s.lamp(0, .28, -.02, "ember", 1.3, 1.1)
    s.splat(.4, .13, (0, .068, -.05), "ash", 9)
    # Over it.
    F.picture(s, .66, .88, (0, 1.74, -.2), (-3, 0, 0), "brass2", "portrait", .07, .05)
    for q in (-1, 1):
        s.lathe((q * .78, 1.27, .02), [(.05, 0), (.02, .03), (.016, .16), (.04, .19)], "brass", 7)
        s.candle((q * .78, 1.46, .02), .1, .018, False)
    s.box(.17, .16, .1, (.42, 1.27, 0), "walnut", taper=.8)
    s.cyl(.05, .05, .01, (.42, 1.36, .046), "#d8cba4", 9, rot=(90, 0, 0))
    s.tube([(1.0, .06, .24), (1.06, .75, .12)], .01, "iron2", 4)


@piece(H, "msDesk")
def ms_desk(s, _):
    for q in (-1, 1):
        s.box(.5, .7, .76, (q * .64, .02, 0), "walnut2", skip="b")
        F.fronts(s, .46, .06, .7, .38, 3, 1, "walnut", x0=q * .64)
        s.panel(.6, .5, (q * .892, .38, 0), "walnut", rot=(0, 90 * q, 0))
    s.box(.8, .1, .7, (0, .62, -.02), "walnut2", skip="t")
    s.box(1.88, .05, .86, (0, .72, 0), "walnut", skip="")
    s.box(1.1, .006, .54, (0, .77, .06), "#2f4a38", skip="b")
    s.box(.42, .02, .3, (.02, .776, .12), "paper", rot=(0, 6, 0))
    for k in range(5):
        s.panel(.32, .008, (.02, .799, .02 + k * .045), "ink", rot=(-90, 0, -6))
    s.splat(.07, .05, (.18, .8, .2), "blood", 8, .4)
    s.lathe((.32, .77, -.12), [(.035, 0), (.035, .04), (.015, .05)], "ink", 6)
    s.line((.32, .81, -.12), (.42, 1.0, -.18), .02, "linen")
    # A green-shaded lamp.
    s.lathe((.68, .77, -.14), [(.08, 0), (.08, .02), (.02, .04), (.015, .32)], "brass", 8, top=False)
    s.lathe((.68, 1.08, -.14), [(.15, 0), (.13, .07), (.05, .1)], "#2f6b48", 9)
    s.books(-.86, -.5, .77, -.12, .26, .2, 0)
    s.box(.03, .24, .22, (-.46, .77, -.22), "brass2")
    s.ball(.09, (-.7, .87, .2), "bone", (.9, 1, 1.15), 8, 6)               # somebody's skull for a paperweight
    s.box(.09, .05, .08, (-.7, .77, .25), "bone")
    for q in (-1, 1):
        s.ball(.022, (-.7 + q * .035, .875, .29), "#15100c", n=5, m=3)
    # The chair, turned from the desk.
    with s.at(-.05, 0, .72, ry=160):
        for a in range(4):
            with s.at(ry=a * 90 + 45):
                s.bar((0, .1, 0), (0, .05, .27), .04, "walnut2")
        s.cyl(.03, .03, .32, (0, .08, 0), "iron2", 6)
        s.soft(.5, .12, .48, (0, .38, 0), "#5d2a22", .05, puff=.02)
        s.soft(.5, .72, .12, (0, .46, -.23), "#54251e", .06, rot=(-8, 0, 0))
        for q in (-1, 1):
            s.tube([(q * .26, .44, .12), (q * .28, .64, .12), (q * .28, .66, -.18)], .025, "walnut2", 5, caps=True)
        for x in (-.12, .12):
            for y in (.7, .92):
                s.ball(.014, (x, y, -.185 - (y - .46) * .14), "brass", n=4, m=3)


run()
