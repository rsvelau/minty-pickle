"""Midnight Shift: what's been dropped, knocked over or left on the floors, as pieces (Blender 5.3; set_kit.py,
set_furniture.py), in place of the code-built kinds of the same names (render/props.js clutterKinds).

  python make_set_litter.py [names]    -> public/models/props/pack-litter.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import P, R, C, jit, mix, mul, piece, run  # noqa: E402
import set_furniture as F  # noqa: E402

L = "litter"
TAU = math.tau


@piece(L, "chairTipped")
def chair_tipped(s, _):
    """On its back, one leg snapped off beside it."""
    with s.at(0, .21, -.05, rx=-90):
        s.chair((0, 0, 0), 0, "oak")
    s.bar((.3, .03, -.2), (.42, .03, -.5), .04, "oak2")
    s.box(.38, .035, .36, (-.02, .0, -.02), "#6a3f38", rot=(0, 28, 0))


@piece(L, "armchairTipped")
def armchair_tipped(s, _):
    with s.at(0, .44, -.42, rx=-90):
        with s.at(0, -.42, 0):
            F.armchair(s, .88, .86, "#694b60")
            s.box(.8, .02, .78, (0, .08, 0), "#2a221c", skip="t")
            for k in range(5):                                           # its springs, through the hessian
                x, z = -.25 + .125 * k, R.uniform(-.2, .2)
                s.tube([(x + .03 * math.cos(q * 1.6), .08 - q * .016, z + .03 * math.sin(q * 1.6)) for q in range(7)], .005, "steel2", 3)
    s.ball(.05, (.3, .03, .1), "linen", (1.4, .5, 1), 6, 3, .3)


@piece(L, "tableTipped")
def table_tipped(s, _):
    """On its side, its top a shield towards -x."""
    with s.at(-.05, .3, 0, rz=90):
        F.table(s, .6, .6, .7, "oak", "square")
    s.shards(7, .3, .3, .012, "porcelain", .07)
    s.splat(.18, .12, (-.3, .008, .34), "#3a2618", 9, .4)
    F.cup(s, -.16, .04, .36, "teal")


@piece(L, "cabinetFallen", limit=900)
def cabinet_fallen(s, _):
    """Face down on what was in front of it; its back is split and its door flung off."""
    s.box(1.4, .54, 1.9, (0, .05, -.05), "oak2", skip="", j=.03)
    for k in range(5):                                                   # its back boards
        if k != 3:
            s.box(.26, .02, 1.84, (-.54 + k * .27, .59, -.05), jit(C("#7a5a3a"), .12), skip="b")
        else:
            s.panel(.25, 1.8, (.27, .5915, -.05), "#0d0a08", rot=(-90, 0, 0))
            s.box(.24, .02, .8, (.3, .62, -.5), "#7a5a3a", rot=(5, 4, 7), skip="")
    s.box(1.44, .6, .07, (0, .02, .93), "oak", skip="")
    with s.at(.86, .02, .72, ry=34):
        s.box(.62, .03, 1.2, (0, 0, 0), "oak", skip="")
        s.box(.42, .012, .46, (0, .03, -.28), mul(C("oak"), .7), skip="b")
        s.box(.42, .012, .46, (0, .03, .28), mul(C("oak"), .7), skip="b")
    for x, z, c in ((-.3, 1.2, "wine"), (.15, 1.15, "linen2"), (.95, -.4, "navy")):
        s.soft(.34, .09, .26, (x, 0, z), c, .05, rot=(0, R.uniform(0, 90), 0), puff=.03)
    s.tube([(.75, .03, -.3), (.95, .04, -.1), (1.05, .03, .15)], .035, "navy", 5, r1=.05, caps=True)


@piece(L, "stoolTipped")
def stool_tipped(s, _):
    with s.at(-.02, .19, 0, rz=90, ry=0):
        F.stool(s, (0, 0, 0), "red2", .74)


@piece(L, "bookPile")
def book_pile(s, _):
    cols = ("navy", "wine", "green2", "brown", "mustard", "purple")
    def book(x, y, z, ry, c, w=.2, d=.27, h=.045, rx=0, rz=0):
        with s.at(x, y, z, ry=ry, rx=rx, rz=rz):
            c = jit(C(c), .12)
            s.box(w, h, d, (0, 0, 0), c, skip="b")
            s.box(.004, h * .7, d * .96, (w / 2, h * .15, 0), "paper", skip="blk")
            s.panel(w * .5, .02, (0, h + .002, -d * .2), mul(c, 1.8), rot=(-90, 0, 0))
    y = 0
    for k in range(6):
        book(-.06 + R.uniform(-.03, .03), y, -.02 + R.uniform(-.03, .03), R.uniform(-28, 28) + 180 * (k % 2), cols[k], h=R.uniform(.03, .055))
        y += .05
    book(.22, .0, -.1, 60, "sage")
    book(.2, .035, .05, 100, "leather", rz=14)
    with s.at(.3, .012, .33, ry=25):                                     # one splayed open, a page torn
        for q in (-1, 1):
            s.box(.18, .02, .26, (q * .093, 0, 0), "paper", rot=(0, 0, q * 5))
            for k in range(5):
                s.panel(.12, .008, (q * .093, .033, -.08 + k * .04), "ink", rot=(-90, 0, 0))
    s.papers(2, .3, .25, .012)


@piece(L, "papers", cast=False)
def papers(s, _):
    for x, z, r in ((-.3, -.1, 17), (.1, .2, 80), (.35, -.25, 126), (-.05, .35, 46), (-.35, .3, 166), (.12, -.2, 200)):
        with s.at(x, .008 + R.uniform(0, .006), z, ry=r):
            c = jit(mix(P["paper"], P["linen2"], R.random() * .6), .05)
            s.face([(-.11, 0, .15), (.11, 0, .15), (.11, .004, -.11), (.07, .016, -.15), (-.11, .002, -.15)], c, "flat")
            for k in range(R.randint(3, 6)):
                s.panel(R.uniform(.1, .17), .009, (-.01, .006, -.09 + k * .035), "#5a5248", rot=(-90, 0, 0))
    with s.at(.32, .01, .3, ry=-20):                                     # a photograph, one face ringed
        s.face([(-.07, 0, .05), (.07, 0, .05), (.07, 0, -.05), (-.07, 0, -.05)], "white", "flat")
        s.face([(-.06, .002, .04), (.06, .002, .04), (.06, .002, -.04), (-.06, .002, -.04)], "#3c3a36", "flat")
        s.tube([(.02 + .018 * math.cos(TAU * k / 7), .005, .018 * math.sin(TAU * k / 7)) for k in range(7)], .003, "red", 3, closed=True)


@piece(L, "bottles")
def bottles(s, _):
    s.bottle((-.14, 0, -.02), .3, "green", .042, n=8, label="cream")
    s.bottle((-.3, .042, .02), .28, "#5a3216", .042, rot=(0, 0, -88), n=8)
    s.bottle((-.02, 0, -.08), .2, "#6d8a8c", .035, n=7)

    for k in range(7):
        x, z = .24 + R.uniform(-.1, .1), .06 + R.uniform(-.1, .1)
        a = R.uniform(0, 6)
        s.face([(x + math.sin(a + q * 2.1) * .04, .01, z + math.cos(a + q * 2.1) * .026) for q in range(3)], jit(C("#4c7a58"), .2), "chrome")
    s.lathe((.26, 0, .06), [(.04, 0), (.042, .05)], "green", 7, top=False)
    s.splat(.16, .1, (.13, .005, .09), "#2c1c14", 9, .4)


@piece(L, "lampToppled")
def lamp_toppled(s, _):
    with s.at(-.72, .16, 0, rz=-92):
        s.lathe((0, 0, 0), [(.16, 0), (.16, .02), (.05, .05), (.018, .08), (.016, .7), (.03, .73), (.016, .76), (.014, 1.36)], "brass2", 8, top=False)
    with s.at(.62, .17, .08, rz=-76, ry=14):
        F.lampshade(s, (0, 0, 0), .17, .1, .26, "#cbb78a", n=10)

    for k in range(6):
        a, x, z = R.uniform(0, 6), .72 + R.uniform(-.1, .3), .1 + R.uniform(-.12, .18)
        s.face([(x + math.sin(a + q * 2.1) * .03, .01, z + math.cos(a + q * 2.1) * .02) for q in range(3)], "white2", "flat")
    s.tube([(-.72, .02, .02), (-.6, .012, .2), (-.3, .012, .24), (-.1, .012, .16), (.1, .012, .28)], .006, "black", 3)


@piece(L, "doll")
def doll(s, _):
    """Porcelain, sat up, her head on one side. One eye's open."""
    sk, dr = C("#e2d3c0"), C("#6c2c3c")
    s.lathe((0, .0, 0), [(.11, 0), (.1, .05), (.06, .14), (.05, .22), (.03, .25)], dr, 9, sq=.85)
    for k in range(9):                                                    # lace round her hem
        a, b = TAU * k / 9, TAU * (k + 1) / 9
        s.leaf([(math.sin(a) * .112, .012, math.cos(a) * .1), (math.sin(b) * .112, .012, math.cos(b) * .1), (math.sin((a + b) / 2) * .125, .002, math.cos((a + b) / 2) * .112)], "linen", None)
    for q in (-1, 1):
        s.tube([(q * .045, .03, .07), (q * .05, .03, .16)], .022, sk, 6, r1=.018)
        s.box(.035, .045, .05, (q * .05, .01, .165), "black", taper=.8)
        s.tube([(q * .05, .22, 0), (q * .09, .16, .02), (q * .07, .1, .07)], .02, dr, 5, r1=.014)
        s.ball(.016, (q * .068, .095, .075), sk, n=5, m=3)
    with s.at(0, .25, 0, rz=-19, rx=6):
        s.ball(.072, (0, .075, .01), sk, (.95, 1.05, 1), 9, 6)
        s.ball(.079, (0, .087, -.012), "#3c2416", (1, 1, .95), 8, 5)
        for q in (-1, 1):
            s.tube([(q * .068, .08, 0), (q * .088, .03, .01), (q * .08, -.02, .015)], .018, "#3c2416", 5, r1=.008)
        s.cyl(.014, .014, .006, (-.026, .08, .076), "#101215", 6, rot=(90, 0, 0))
        s.panel(.026, .006, (.026, .08, .081), "#5a4038")
        s.panel(.02, .008, (0, .042, .08), "#8a2a2c")
        s.line((.03, .1, .078), (.045, .03, .062), .005, "#2a2220", "flat")
        s.box(.05, .02, .02, (.05, .14, .01), "wine", rot=(0, 0, 20), skip="")


@piece(L, "candles")
def candles(s, _):
    s.splat(.21, .19, (0, .006, 0), "#c9bf9f", 12, .3)
    s.splat(.13, .11, (.01, .012, 0), "linen", 10, .3)
    s.candle((-.08, .012, .02), .13, .038, True)
    s.candle((.07, .012, -.05), .07, .038, True)
    s.candle((.02, .012, .1), .03, .036, False)
    s.cyl(.032, .03, .17, (-.05, .035, -.12), "linen", 7, rot=(0, 30, -86), caps="tb")
    for x, z in ((.13, .09), (.15, .06)):
        s.line((x, .016, z), (x + .06, .016, z + .02), .008, "char", "flat")


@piece(L, "stain", cast=False)
def stain(s, _):
    """Something was dragged from here."""
    s.splat(.44, .36, (-.12, .006, 0), "#31110f", 13, .35)
    s.splat(.3, .24, (-.14, .009, 0), "#250b0a", 11, .35)
    for k in range(4):
        z = -.13 + k * .085
        s.ribbon([(.12, z), (.4, z + R.uniform(-.03, .03)), (R.uniform(.6, .78), z + R.uniform(-.05, .05))], [.055, .035, .008], .0075 + k * .0006, "#31110f")
    for k in range(8):
        a, q = R.uniform(0, TAU), R.uniform(.4, .56)
        s.splat(.022, .016, (-.1 + math.cos(a) * q, .0065, math.sin(a) * q * .8), "#31110f", 6)


@piece(L, "suitcase")
def suitcase(s, _):
    """Packed in a hurry and dropped, burst open."""
    c = C("#5b3a26")
    with s.at(-.02, 0, 0, ry=8):
        s.box(.62, .13, .42, (0, 0, 0), c, skip="bt")
        s.box(.6, .1, .4, (0, 0, 0), "#7a6a58", skip="b")
        for x in (-.28, .28):
            for z in (-.18, .18):
                s.box(.07, .135, .07, (x, 0, z), mul(c, .55), skip="b")
        with s.at(0, .13, -.21, rx=-106):
            s.box(.62, .06, .42, (0, -.06, .21), c, skip="")

        for x, z, c2, r in ((-.14, .02, "#40597c", 5), (.14, -.04, "linen", -10), (.05, .1, "#7b3334", 24)):
            s.soft(.28, .09, .24, (x, .08, z), c2, .05, rot=(0, r, 0), puff=.03)
        s.tube([(-.1, .17, .12), (-.12, .13, .24), (-.1, .02, .32)], .05, "#40597c", 6, r1=.06, caps=True)
        s.tube([(-.08, .06, .215), (-.07, .06, .26), (.07, .06, .26), (.08, .06, .215)], .012, "black", 4)
    s.soft(.3, .04, .24, (.4, 0, .24), "rose", .03, rot=(0, 30, 0))
    s.box(.14, .02, .1, (.4, .045, .22), "navy", rot=(0, 10, 0))
    s.box(.02, .025, .16, (-.28, 0, .36), "teal", rot=(0, 70, 0))


@piece(L, "frameDown")
def frame_down(s, _):
    """A picture off its nail, face up, its glass starred over two people and a third."""
    with s.at(0, .02, 0, rx=-86, ry=0):
        F.picture(s, .62, .44, (0, 0, .005), None, "brass2", "none", .045, .03)
        s.panel(.5, .32, (0, 0, .016), "#6d6350")
        for x, h in ((-.1, .19), (.04, .17), (.17, .24)):
            s.face([(x - .04, -.16, .019), (x + .04, -.16, .019), (x + .03, -.16 + h * .66, .019), (x - .03, -.16 + h * .66, .019)], "#27211c", "flat")
            s.face([(x + math.sin(TAU * k / 7) * .024, -.16 + h * .84 - math.cos(TAU * k / 7) * .03, .02) for k in range(7)], "#b7a78c" if x < .1 else "#0d0b0a", "flat")
        for k in range(6):
            a = TAU * k / 6 + .3
            s.line((.1, .04, .024), (.1 + math.cos(a) * .13, .04 + math.sin(a) * .11, .024), .005, "#dfe6e6", "flat")
    for x, z in ((.36, .1), (-.35, -.16), (.3, .22), (.38, -.08)):
        a = R.uniform(0, 6)
        s.face([(x + math.sin(a + k * 2.1) * .035, .008, z + math.cos(a + k * 2.1) * .02) for k in range(3)], "#93a6ab", "chrome")


@piece(L, "boxes")
def boxes(s, _):
    s.carton(.55, .42, .48, (0, 0, 0), 4)
    s.carton(.42, .34, .38, (-.02, .42, .01), -13, open_=True)
    s.tube([(-.08, .7, 0), (-.1, .86, .04), (-.04, .9, .02)], .02, "wine", 4)     # something woolly out of its top
    s.box(.1, .16, .03, (.08, .68, -.05), "brass2", rot=(8, 20, 10))
    with s.at(.58, .16, .06, rz=-62, ry=18):
        s.carton(.38, .34, .36, (0, -.16, 0), 0, "cardboard2")


@piece(L, "tvBroken")
def tv_broken(s, _):
    """Put through from the front, thrown on its back."""
    with s.at(-.02, .24, -.1, rx=-58, rz=5):
        with s.at(0, -.23, 0):
            F.tv(s, (0, 0, 0), .64, .46, .42, "broken")
            z = .42 * .22 + .42 * .275 + .012
            for k in range(8):                                            # the teeth of its screen
                a = TAU * k / 8
                x0, y0 = -.077 + math.cos(a) * .195, .235 + math.sin(a) * .165
                x1, y1 = -.077 + math.cos(a + .6) * .195, .235 + math.sin(a + .6) * .165
                t = R.uniform(.35, .75)
                s.face([(x0, y0, z + .01), (x1, y1, z + .01), (x0 + (-.077 - x0) * t, y0 + (.235 - y0) * t, z + .012)], jit(C("#6e8388"), .2), "chrome")
    for k in range(6):
        a, x, z = R.uniform(0, 6), R.uniform(-.34, .3), R.uniform(-.1, .1) + .0
        s.face([(x + math.sin(a + q * 2.1) * .04, .01, z + math.cos(a + q * 2.1) * .03) for q in range(3)], "#6e8388", "chrome")
    s.tube([(.1, .1, -.35), (.25, .02, -.5), (.33, .012, -.4)], .008, "black", 3)


@piece(L, "shoe")
def shoe(s, _):
    """Just the one."""
    c = C("red2")
    with s.at(-.06, 0, 0):
        prof = [(-.12, .012), (.13, .012), (.135, .035), (.1, .06), (.03, .085), (-.03, .125), (-.12, .13), (-.13, .07)]
        s.side(prof, -.042, .042, c)
        s.side([(-.125, 0), (.13, 0), (.135, .014), (-.125, .014)], -.047, .047, "white2")
        s.side([(-.125, 0), (-.06, 0), (-.055, .02), (-.125, .02)], -.044, .044, "black")
        s.panel(.06, .1, (0, .1285, -.075), "#170c0c", rot=(-88, 0, 0))
        for k in range(3):
            s.line((-.025, .075 + k * .018, .055 - k * .035), (.025, .08 + k * .018, .05 - k * .035), .007, "linen", "flat")
        s.tube([(.02, .1, .02), (.07, .05, .04), (.085, .008, .08)], .004, "linen", 3)


@piece(L, "bucketTipped")
def bucket_tipped(s, _):
    with s.at(-.35, .16, 0, rz=-90, ry=4):
        s.lathe((0, 0, 0), [(.11, 0), (.15, .28), (.158, .28), (.158, .3), (.14, .3), (.11, .04, C("#23282a"))], "#6b7c84", 11)
    s.tube([(-.07, .3, -.02), (.05, .2, .16), (.03, .03, .2)], .006, "steel", 3)
    s.splat(.3, .2, (.2, .006, .08), "#2a3034", 11, .35)
    for k in range(6):
        a = -.5 + k * .24
        tip = (.05 + math.cos(a) * R.uniform(.35, .55), .03, .02 + math.sin(a) * .42)
        F.flower(s, (-.04, .03, .02), tip, ("#6d3038", "#8c5a4a", "#a08a4a")[k % 3], .04, "#4b5230")


@piece(L, "deadFlowers")
def dead_flowers(s, _):
    with s.at(0, .02, 0):
        s.face([(-.02, .015, .34), (.02, .015, .34), (.14, .006, -.14), (-.14, .006, -.14)], "paper", None)
        for k in range(7):
            x = -.1 + k * .033
            tip = (x, .05, -.15 - .03 * (k % 2))
            F.flower(s, (x * .2, .03, .28), tip, ("#4d2f33", "#5b4436", "#3f2a2c")[k % 3], .042, "#474a2a")
        s.box(.06, .025, .03, (0, .01, .18), "wine", skip="b")
    for k in range(6):
        s.splat(.018, .012, (R.uniform(-.14, .14), .008, R.uniform(-.25, .3)), "#4d2f33", 5)


@piece(L, "plantTipped")
def plant_tipped(s, _):
    with s.at(-.5, .2, 0, rz=-88):
        F.pot(s, (0, 0, 0), .21, .34, "#8d5533")
        F.leafy(s, (0, .32, 0), 10, .34, .8, "#4d5a30", .5, .1)
    s.splat(.34, .26, (.08, .008, .06), "#2f2318", 11, .35)
    for k in range(7):
        s.ball(R.uniform(.025, .05), (R.uniform(-.15, .35), .01, R.uniform(-.2, .3)), "#3a2c1e", (1.2, .6, 1), 5, 2, .3, half=True)
    for x, z, r in ((-.5, .3, 20), (-.38, .4, 80), (-.6, -.24, 140)):
        s.box(.12, .02, .09, (x, 0, z), "#8d5533", rot=(0, r, 8), skip="b")


@piece(L, "mannequinFallen")
def mannequin_fallen(s, _):
    """Face up, an arm a little way off, reaching."""
    sk = C("#c9bda8")
    with s.at(0, .12, -.42, rx=90):
        s.lathe((0, 0, 0), [(.05, -.08), (.05, 0), (.17, .1), (.19, .22), (.12, .42), (.14, .56), (.15, .72), (.1, .82)], sk, 9, sq=.62, top=False)
        s.lathe((0, .3, 0), [(.19, 0), (.135, .12), (.15, .28), (.155, .4)], "#6e3548", 9, sq=.66, top=False)

    s.ball(.1, (-.02, .1, -.62), sk, (.82, .9, 1.1), 9, 6)
    s.tube([(.1, .06, .55), (.12, .05, .78), (.16, .04, .94)], .035, sk, 6, r1=.025, caps=True)
    for k in range(4):
        s.tube([(.14 + k * .015, .04, .94), (.13 + k * .025, .05, 1.0), (.135 + k * .026, .025, 1.05)], .008, sk, 3)
    s.tube([(-.16, .1, -.2), (-.2, .05, .06), (-.12, .04, .24)], .034, sk, 6, r1=.024, caps=True)


@piece(L, "wheelchairTipped")
def wheelchair_tipped(s, _):
    with s.at(-.02, .31, -.05, rz=90):
        F.wheelchair(s)


@piece(L, "ivFallen")
def iv_fallen(s, _):
    with s.at(-.95, .05, 0, rz=-89):
        s.tube([(0, .03, 0), (0, 1.75, 0)], .013, "steel", 5)
        s.tube([(-.0, 1.68, -.12), (0, 1.76, -.1), (0, 1.76, .1), (0, 1.68, .12)], .009, "steel", 4)
    for a in range(5):
        with s.at(-.95, .05, 0, rx=a * 72):
            s.bar((0, 0, 0), (-.01, .0, .2) if a not in (1, 2) else (-.01, 0, .12), .022, "steel2")
    s.soft(.15, .03, .2, (.86, .0, .14), "#a9bfc0", .02, rot=(0, 24, 0))
    s.panel(.08, .09, (.86, .034, .14), "white", rot=(-90, 0, -24))
    s.tube([(.78, .015, .12), (.5, .012, .24), (.2, .012, .16), (-.1, .012, .25), (-.3, .012, .18)], .006, "#a9bfc0", 3)
    s.splat(.12, .07, (-.32, .006, .18), "#31110f", 8, .4)


@piece(L, "spilled")
def spilled(s, _):
    """A shopping bag, split."""
    s.leaf([(-.1, .01, -.22), (.16, .01, -.24), (.2, .02, .06), (-.12, .015, .08)], "cardboard", None)
    s.prism([(-.14, .0), (.14, .0), (.12, .2), (-.12, .22)], -.3, -.14, "cardboard", caps="fk")
    s.panel(.1, .08, (0, .11, -.137), "red2")
    for x, z, c, r in ((-.42, -.06, "red2", .045), (.2, .25, "#b5662a", .05), (.33, .02, "#b5662a", .05), (-.1, .3, "#5e7a34", .055), (-.3, .22, "red2", .045)):
        s.ball(r, (x, r * .95, z), jit(C(c), .1), n=7, m=5)
    for x, z, a, c in ((-.2, .14, 30, "red"), (.05, .12, 100, "teal"), (.36, .26, 65, "mustard")):
        with s.at(x, .04, z, ry=a):
            s.cyl(.04, .04, .11, (-.055, 0, 0), c, 8, rot=(0, 0, -90), caps="tb", top="steel2")
    s.box(.16, .05, .24, (.32, 0, -.2), "mustard", rot=(0, 24, 0))
    s.splat(.14, .1, (.26, .006, -.05), "#cfc9ba", 9, .35)


def lamp(s, lit=True):
    """A hurricane lantern."""
    g = C("#35483a")
    s.lathe((0, 0, 0), [(.085, 0), (.095, .02), (.09, .055), (.04, .075), (.05, .085)], g, 10)
    s.lathe((0, .085, 0), [(.042, 0), (.062, .05), (.055, .1), (.036, .13)], "#a98f56", 9, top=False) if not lit else s.lathe((0, .085, 0), [(.042, 0), (.062, .05), (.055, .1), (.036, .13)], mul(C("#ffd694"), .8), 9, top=False, kind="glow")
    s.lathe((0, .215, 0), [(.05, 0), (.055, .015), (.035, .04), (.045, .05), (.03, .065)], g, 9)
    for q in (-1, 1):
        s.tube([(q * .075, .04, 0), (q * .09, .12, 0), (q * .075, .22, 0), (q * .03, .255, 0)], .008, g, 4)
    if lit:
        s.lamp(0, .14, 0, "warm", 1.2, .9)


def coil(s, x, z):
    for k in range(4):
        r = .17 - .018 * (k % 2)
        s.tube([(x + math.cos(TAU * i / 12 + k) * r, .016 + k * .024, z + math.sin(TAU * i / 12 + k) * r) for i in range(12)], .016, jit(C("rope"), .08), 4, closed=True)
    s.tube([(x + .16, .05, z), (x + .24, .015, z + .08), (x + .2, .014, z + .16)], .016, "rope", 4, caps=True)


@piece(L, "lantern")
def lantern(s, _):
    with s.at(-.28, .09, 0, rz=-90, ry=8):
        lamp(s, False)
    s.splat(.12, .08, (-.14, .005, .1), "#2a241a", 8, .35)
    coil(s, .4, .1)


@piece(L, "lanternUp")
def lantern_up(s, _):
    lamp(s)
    s.tube([(-.07, .22, 0), (-.05, .31, .02), (.05, .31, .02), (.07, .22, 0)], .005, "steel2", 3)
    coil(s, .4, .1)


@piece(L, "planks")
def planks(s, _):
    for k, (x, z, a, w) in enumerate(((0, 0, 24, .14), (.05, .05, -13, .15), (-.03, -.06, 4, .12))):
        with s.at(x, k * .028, z, ry=a, rz=(0, 1.5, -2)[k]):
            c = jit(C(("grey", "ply2", "pine2")[k]), .1)
            s.box(1.15, .027, w, (0, 0, 0), c, skip="")
            s.face([(-.575, .029, w * .1), (-.3, .029, w * .02), (-.575, .029, -w * .08)], mul(c, .4), "flat")
            for q in (-.5, .5):
                s.cyl(.006, .004, .05, (q, .025, 0), "rust", 3, rot=(R.uniform(-20, 20), 0, R.uniform(-20, 20)))
    s.tube([(.02, .09, -.28), (.03, .1, .02), (.02, .09, .22), (.08, .08, .27)], .014, "iron2", 5, caps=True)   # a pry bar


run()
