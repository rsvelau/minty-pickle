"""Midnight Shift: what's in the market, the pharmacy, the boutique, the outdoor store, the florist's and the cafe, as
pieces (Blender 5.3; set_kit.py, set_furniture.py), in place of the code-built kinds of the same names.

  python make_set_shops.py [names]     -> public/models/props/pack-shops.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import G, P, R, C, glow, jit, mix, mul, piece, run  # noqa: E402,F401
import set_furniture as F  # noqa: E402

N = "shops"
TAU = math.tau
S = 7 / 6
AISLE = {"A": ("red", "mustard", "cream", "blue", "orange"), "B": ("green", "white2", "navy", "purple", "yellow"), "C": ("barn2", "orange", "brown", "cream", "teal")}


# -- shelving ------------------------------------------------------------------------------------------------------
def gondola(s, a, b, h=1.62, levels=4, kind="mix", d=.45, header=None, gaps=.14, hi=.28, cap=True):
    """One sub of a double-sided run: goods a to the front, b to the back; the price strips along its shelves."""
    s.box(S, .1, d * 2, (0, 0, 0), "iron2", skip="blr")
    s.box(S, h, .03, (0, .1, 0), "#8e948f", skip="b")
    step = (h - .1) / levels
    for k in range(levels):
        y = .1 + step * k
        dd = d - (0 if k == 0 else .05)
        for q in (0, 180):
            with s.at(ry=q):
                s.box(S, .02, dd, (0, y, dd / 2), "#b3b7b2", skip="klr")
                s.panel(S, .035, (0, y + .008, dd + .004), "cream")
                for t in range(3):
                    s.panel(.05, .03, (-.4 + t * .38 + R.uniform(-.05, .05), y + .008, dd + .007), R.choice(("yellow", "white", "red2")))
                s.goods(-S / 2 + .02, S / 2 - .02, y + .02, dd - .03, min(hi, step * .8), a if q == 0 else b, .16, kind, gaps, .1, .2)
    if cap:
        s.box(S, .05, .3, (0, h + .1, 0), header or "#b3b7b2", skip="lr")


@piece(N, "mkGondolaA")
def mk_a(s, _):
    gondola(s, AISLE["A"], AISLE["C"])


@piece(N, "mkGondolaB")
def mk_b(s, _):
    gondola(s, AISLE["B"], AISLE["A"])


@piece(N, "mkGondolaC")
def mk_c(s, _):
    gondola(s, AISLE["C"], AISLE["B"])


@piece(N, "mkGondolaEnd", limit=1900)
def mk_end(s, _):
    """Its run goes back along z; the end faces +z, this week's bargain on it."""
    with s.at(ry=90):
        gondola(s, AISLE["A"], AISLE["C"], gaps=.2, kind="box")
    z = S / 2
    s.box(.9, 1.66, .03, (0, .1, z - .015), "#8e948f", skip="b")
    for k, y in enumerate((.12, .62, 1.12)):
        s.box(.9, .02, .28, (0, y, z + .14), "#b3b7b2", skip="k")
        s.panel(.9, .04, (0, y + .008, z + .284), "yellow")
        for r in range(2 if k else 3):
            for i in range(5 - r):
                if R.random() < .93:
                    s.lathe((-.32 + r * .08 + i * .16, y + .02 + r * .13, z + .15), [(.062, 0), (.062, .02, C("red2")), (.062, .11), (.058, .125)], "steel2", 6)
    s.box(.84, .32, .03, (0, 1.84, z - .02), "red2", skip="b")
    s.text("2 FOR 1", .19, (0, 1.9, z), "yellow", fit=.7)


def wall_shelf(s, cols, h=2.0, levels=5, col="#b3b7b2", kind="mix", d=.46, hi=.3, header=None, gaps=.14):
    s.box(S, h, .03, (0, 0, -d / 2 + .0), "#8e948f", skip="b")
    s.box(S, .1, d, (0, 0, .01), "iron2", skip="bklr")
    step = (h - .16) / levels
    for k in range(levels):
        y, dd = .1 + step * k, d - (0 if k == 0 else .08)
        s.box(S, .02, dd, (0, y, -d / 2 + .01 + dd / 2), col, skip="klr")
        s.panel(S, .035, (0, y + .008, -d / 2 + dd + .014), "cream")
        for t in range(3):
            s.panel(.05, .03, (-.4 + t * .38 + R.uniform(-.05, .05), y + .008, -d / 2 + dd + .017), R.choice(("yellow", "white", "red2")))
        s.goods(-S / 2 + .02, S / 2 - .02, y + .02, -d / 2 + dd - .02, min(hi, step * .8), cols, .2, kind, gaps, .09, .19)
    if header:
        s.box(S, .16, .05, (0, h - .02, -d / 2 + .06), header, skip="lr")


@piece(N, "mkWallShelfA")
def mk_wa(s, _):
    wall_shelf(s, AISLE["A"])


@piece(N, "mkWallShelfB")
def mk_wb(s, _):
    wall_shelf(s, AISLE["B"])


@piece(N, "mkWallShelfC")
def mk_wc(s, _):
    wall_shelf(s, AISLE["C"])


@piece(N, "storeShelf")
def store_shelf(s, _):
    with s.at(-.45, 0, 0, s=(.9 / S, .8, 1)):
        wall_shelf(s, AISLE["A"], levels=4)
    with s.at(.45, 0, 0, s=(.9 / S, .8, 1)):
        wall_shelf(s, AISLE["B"], levels=4, gaps=.34)


# -- the market ----------------------------------------------------------------------------------------------------
def cooler(s, h=2.05, d=.86, frame="#c9cec8"):
    """An upright glass-doored case: its goods lit within; the doors' frames and a gleam."""
    c = C(frame)
    s.box(S, .16, d - .06, (0, 0, -.02), "iron2", skip="b")
    s.box(S, h - .16, .06, (0, .16, -d / 2 + .03), c, skip="b")
    for q in (-1, 1):
        s.box(.05, h - .16, d - .04, (q * (S / 2 - .025), .16, 0), c, skip="b")
    s.box(S, .24, d, (0, h - .24, 0), c, skip="")
    s.panel(S - .1, .17, (0, h - .12, d / 2 + .004), glow("fridge", .7), kind="glow")
    s.panel(S - .1, h - .44, (0, .18 + (h - .44) / 2, -d / 2 + .065), glow("fridge", .22), kind="glow")
    for q in (-1, 0, 1):
        s.box(.04 if q else .06, h - .42, .04, (q * (S / 2 - .07), .18, d / 2 - .02), "steel2", skip="bt")
    for y in (.16, h - .26):
        s.box(S - .1, .04, .04, (0, y, d / 2 - .02), "steel2", skip="lr")
    for q in (-1, 1):
        s.bar((q * .07, .9, d / 2 + .02), (q * .07, 1.3, d / 2 + .02), .022, "steel", kind="chrome")
        x0 = -.46 if q < 0 else .12
        s.leaf([(x0, .24, d / 2 + .002), (x0 + .07, .24, d / 2 + .002), (x0 + .28, h - .3, d / 2 + .002), (x0 + .21, h - .3, d / 2 + .002)], "#8fa9b0", "flat", both=False)
    s.lamp(0, h - .4, .1, "cool", 1.3, 1.3)
    return h, d


@piece(N, "mkCoolerA")
def mk_coolera(s, _):
    h, d = cooler(s)
    for k in range(5):
        y = .2 + k * .32
        s.box(S - .12, .014, .5, (0, y, -.06), "steel2", skip="klr")
        s.goods(-.5, .5, y + .014, .16, .24, ("white2", "blue", "cream", "red", "teal"), .2, "box", .16, .1, .18)
    s.text("FROZEN", .11, (0, h - .175, d / 2 + .008), "blue")
    for k in range(5):                                                    # frost at the foot of the glass, a hand's print in it
        s.leaf([(-.5 + k * .22, .2, d / 2 + .006), (-.3 + k * .22, .2, d / 2 + .006), (-.4 + k * .22, .3 + R.uniform(0, .1), d / 2 + .006)], "#c3d4d6", "flat", both=False)


@piece(N, "mkCoolerB")
def mk_coolerb(s, _):
    """The open dairy case."""
    h, d = 2.05, .86
    c = C("#c9cec8")
    s.box(S, .4, d - .04, (0, 0, 0), "#35525e", skip="b")
    s.box(S, .06, d, (0, .38, 0), "steel2", skip="b")
    s.box(S, h - .4, .1, (0, .4, -d / 2 + .05), c, skip="b")
    s.panel(S - .1, h - .66, (0, 1.12, -d / 2 + .104), glow("fridge", .3), kind="glow")
    for q in (-1, 1):
        s.side([(-d / 2, .4), (d / 2, .4), (d / 2 - .05, .7), (d / 2 - .22, 1.2), (d / 2 - .1, h - .25), (d / 2 - .1, h), (-d / 2, h)], q * (S / 2 - .02) - .02, q * (S / 2 - .02) + .02, c)
    s.box(S, .2, d - .1, (0, h - .1, -.05), c, skip="")
    s.panel(S - .06, .15, (0, h, d / 2 - .096), glow("fridge", .8), kind="glow")
    s.text("DAIRY", .1, (0, h - .05, d / 2 - .092), "blue")
    s.box(S - .1, .02, .5, (0, h - .12, -.05), glow("tube", .9), skip="t", kind="glow")
    for k, y in enumerate((.44, .84, 1.2, 1.55)):
        dd = .58 - .08 * k
        s.box(S - .08, .02, dd, (0, y, -d / 2 + .1 + dd / 2), "steel2", skip="klr")
        s.panel(S - .08, .035, (0, y + .008, -d / 2 + .1 + dd + .003), "yellow")
        if k < 2:                                                         # milk by the gallon
            for i in range(8):
                if R.random() < .82:
                    x = -.49 + i * .14
                    s.box(.11, .16, .13, (x, y + .02, -d / 2 + dd - .02), "white2", skip="bk")
                    s.box(.09, .06, .1, (x, y + .18, -d / 2 + dd - .02), "white2", skip="b", taper=.4)
                    s.panel(.08, .07, (x, y + .1, -d / 2 + dd + .05), ("blue", "red", "blue", "green")[i % 4])
        else:
            s.goods(-.5, .5, y + .02, -d / 2 + .06 + dd, .18, ("cream", "rose", "mustard", "white", "blue"), .14, "mix", .2, .08, .13)
    s.lamp(0, 1.75, .1, "cool", 1.4, 1.3)


def register(s, x, y, z, ry=0, lit=True):
    with s.at(x, y, z, ry=ry):
        s.box(.4, .1, .38, (0, 0, 0), "#2b2c2e", skip="b")
        s.box(.38, .13, .3, (0, .1, -.03), "#c0bba8", taper=(1, .55))
        for r in range(3):
            for k in range(6):
                s.panel(.036, .03, (-.12 + k * .046, .142 + r * .034, .102 - r * .023), ("white", "white", "red")[k // 2] if r else "steel", rot=(-55, 0, 0))
        s.box(.2, .1, .05, (.05, .23, -.09), "#2b2c2e")
        s.panel(.15, .05, (.05, .285, -.062), glow("green", .7) if lit else "screen", kind="glow" if lit else "flat")
        s.leaf([(-.15, .22, -.06), (-.08, .22, -.06), (-.08, .32, -.09), (-.15, .3, -.09)], "white", "flat")


@piece(N, "mkCheckout")
def mk_checkout(s, _):
    """Lane four. Belt stopped mid-shop."""
    c = C("#b9b2a0")
    s.box(2.2, .8, .72, (0, .06, 0), c, skip="b")
    s.box(2.14, .06, .66, (0, 0, 0), "black", skip="b")
    s.box(2.2, .14, .02, (0, .5, .362), "red2", skip="bk")
    s.box(2.24, .035, .76, (0, .86, 0), "#8a8577", skip="b")
    s.box(1.32, .012, .5, (-.36, .895, 0), "#1a1b1c", skip="b")
    for q in (-1, 1):
        s.box(1.36, .03, .03, (-.36, .895, q * .27), "steel2", skip="b", kind="chrome")
    register(s, .62, .895, -.1, 0)
    s.box(.13, .08, .16, (.64, .895, .24), "iron", rot=(0, 10, 0))
    # A lane lamp, still on.
    s.bar((.98, .89, -.28), (.98, 1.3, -.28), .03, "steel2", caps=False)
    s.box(.24, .24, .24, (.98, 1.3, -.28), glow("yellow", .75), kind="glow", skip="")
    s.text("4", .17, (.98, 1.335, -.158), "ink")
    s.lamp(.98, 1.4, -.1, "warm", .8, .8)
    # What was on the belt.
    s.carton(.16, .22, .08, (-.6, .907, .05), 12, "mustard")
    s.box(.14, .24, .1, (-.82, .907, -.06), "white2", rot=(0, -8, 0))
    s.box(.14, .08, .1, (-.82, 1.147, -.06), "white2", rot=(0, -8, 0), taper=(.2, 1))
    s.lathe((-.42, .907, -.08), [(.045, 0), (.045, .02, C("red")), (.045, .1), (.042, .115)], "steel2", 8)
    s.lathe((-.3, .907, .1), [(.045, 0), (.045, .02, C("teal")), (.045, .1), (.042, .115)], "steel2", 8)
    s.box(.3, .03, .03, (-.12, .907, 0), "red2", rot=(0, 90, 0))
    # Gum and tabloids by the near end.
    s.box(.3, 1.3, .06, (-1.0, 0, .42), "steel2", skip="b")
    for r in range(4):
        y = .28 + r * .26
        s.box(.28, .05, .14, (-1.0, y, .52), "steel2", skip="b")
        for k in range(2):
            s.box(.12, .2, .03, (-1.07 + k * .14, y + .03, .52 + .02 * k), jit(C(("red", "yellow", "blue", "rose", "green", "white")[(r * 2 + k) % 6]), .1), rot=(-10, 0, 0), skip="b")
            s.panel(.08, .05, (-1.07 + k * .14, y + .19, .513 + .02 * k), "white", rot=(-10, 0, 0))
    # The bagging end.
    s.box(.56, .58, .62, (1.38, .02, -.03), mul(c, .85), skip="b")
    s.box(.6, .03, .66, (1.38, .6, -.03), "steel2", skip="b")
    with s.at(1.34, .63, -.02, ry=8):
        s.box(.28, .34, .18, (0, 0, 0), "cardboard", skip="bt", j=.04)
        s.box(.26, .02, .16, (0, .26, 0), "#2a1e12", skip="b")
        s.box(.08, .18, .06, (-.06, .24, 0), "mustard")
        s.cyl(.028, .02, .3, (.06, .22, .02), "#b98d4a", 6, rot=(8, 0, -10))


def heap(s, w, d, y, r, cols, n, x=0, z=0, h=.1, seg=6):
    """Fruit piled on a bed, tidy enough: rows, the back higher."""
    for k in range(n):
        u, v = R.uniform(-.5, .5), R.uniform(-.5, .5)
        t = k / n
        s.ball(r * R.uniform(.88, 1.08), (x + u * (w - r * 2) * (1 - t * .5), y + r * .5 + h * t, z + v * (d - r * 2) * (1 - t * .5)), jit(C(R.choice(cols)), .1), n=seg, m=3)


@piece(N, "mkProduceTable", limit=2100)
def mk_produce(s, _):
    """Six slanted bins; some of it's gone over."""
    s.box(2.2, .5, .9, (0, 0, 0), "oak2", skip="b", j=.04)
    for k in range(9):
        s.box(.22, .46, .015, (-.97 + k * .2425, .02, .457), jit(C("oak2"), .14), skip="bk")
    s.box(2.32, .06, 1.0, (0, .5, 0), "oak", skip="b")
    fruit = ((("red2", "#8a2a1c"), ("#b5662a", "#c47a2e"), ("#4f7332", "#5f8038")), (("#c2b04a",), ("#a33a22", "#b2482a"), ("#5a3358", "#4a2a4c")))
    for i, x in enumerate((-.77, 0, .77)):
        for q in (0, 1):
            with s.at(x, .56, .02 if q == 0 else -.02, ry=q * 180):
                with s.at(0, .16, .02, rx=17):
                    s.box(.72, .02, .46, (0, 0, .23), "#3b2a1c", skip="b")
                    for z in (0, .46):
                        s.box(.74, .11, .025, (0, -.02, z), "oak", skip="b")
                    for e in (-1, 1):
                        s.box(.025, .11, .46, (e * .36, -.02, .23), "oak2", skip="bfk")
                    heap(s, .7, .44, .0, .058, fruit[q][i], 11, 0, .23, .07)
                s.box(.18, .11, .012, (.12, -.01, .53), "cream", rot=(-10, 0, 0), skip="k")
                s.panel(.1, .04, (.12, .05, .54), "red2", rot=(-10, 0, 0))
                s.panel(.7, .16, (0, .05, .474), "oak2")
    s.box(.02, .4, .02, (0, .7, 0), "steel")
    s.box(.5, .2, .03, (0, 1.05, 0), "green2", skip="") 
    s.text("FRESH", .12, (0, 1.09, .018), "cream", fit=.42)


def barrel(s, r, h, col="oak2"):
    c = C(col)
    n = 12
    for k in range(n):
        a, b = TAU * k / n, TAU * (k + 1) / n
        cc = jit(c, .14)
        for (r0, y0), (r1, y1) in (((r * .86, 0), (r, h * .5)), ((r, h * .5), (r * .88, h))):
            s.face([(math.sin(a) * r0, y0, math.cos(a) * r0), (math.sin(b) * r0, y0, math.cos(b) * r0), (math.sin(b) * r1, y1, math.cos(b) * r1), (math.sin(a) * r1, y1, math.cos(a) * r1)], cc)
        s.face([(math.sin(a) * r * .88, h, math.cos(a) * r * .88), (math.sin(b) * r * .88, h, math.cos(b) * r * .88), (math.sin(b) * r * .8, h, math.cos(b) * r * .8), (math.sin(a) * r * .8, h, math.cos(a) * r * .8)], mul(cc, 1.2))
    s.cyl(r * .81, r * .81, .01, (0, h - .06, 0), "#22170f", n)
    for y, k in ((.1, .915), (.32, .975), (.68, .975), (.9, .92)):
        s.lathe((0, h * y - .02, 0), [(r * k + .01, 0), (r * k + .013, .04)], "iron2", n, top=False)


def card(s, y, z):
    s.box(.02, .24, .02, (0, y - .2, z), "oak2", skip="b")
    s.box(.3, .18, .015, (0, y, z), "cream", rot=(-8, 0, 0), skip="")
    s.panel(.2, .06, (0, y + .11, z + .004), "red2", rot=(-8, 0, 0))
    s.panel(.14, .02, (0, y + .045, z + .012), "ink", rot=(-8, 0, 0))


@piece(N, "mkBarrelApples")
def mk_apples(s, _):
    barrel(s, .4, .68)
    heap(s, .74, .74, .63, .075, ("red2", "#8a2a1c", "#7a5a2a"), 15, h=.12)
    card(s, .74, .36)


@piece(N, "mkBarrelOranges")
def mk_oranges(s, _):
    barrel(s, .4, .68)
    heap(s, .74, .74, .63, .078, ("#b5662a", "#c47a2e"), 15, h=.12)
    card(s, .74, .36)


@piece(N, "mkBarrelMelons")
def mk_melons(s, _):
    barrel(s, .41, .55)
    for x, z, y in ((-.17, -.14, .56), (.18, -.12, .57), (0, .18, .56), (.02, -.02, .74)):
        with s.at(x, y + .06, z, ry=R.uniform(0, 180), rz=R.uniform(-20, 20)):
            r = .15
            for k in range(10):                                           # striped, segment by segment
                a, b = TAU * k / 10, TAU * (k + 1) / 10
                c = jit(C("#5f7d3a" if k % 2 else "#39552a"), .08)
                pt = lambda t, i: (math.sin(math.pi * i / 5) * math.sin(t) * r, math.cos(math.pi * i / 5) * r * 1.15, math.sin(math.pi * i / 5) * math.cos(t) * r)
                for i in range(5):
                    q = [pt(a, i), pt(a, i + 1), pt(b, i + 1), pt(b, i)]
                    s.face(q[:3] if i == 0 else ([q[0], q[1], q[3]] if i == 4 else q), c)
    card(s, .62, .38)


@piece(N, "mkBakery", limit=1700)
def mk_bakery(s, _):
    for x in (-1.04, 1.04):
        for z in (-.29, .29):
            s.bar((x, 0, z), (x, 1.7, z), .035, "steel2")
    for k in range(4):
        y = .22 + k * .42
        s.box(2.1, .025, .6, (0, y, 0), "steel2", skip="")
        s.panel(2.06, .05, (0, y + .0, .304), "cream")
        for i in range(8):
            if R.random() < (.85 if k else .4):
                x = -.88 + i * .25
                c = jit(C(("#a8703a", "#8a5526", "#bb8a4c")[(i + k) % 3]), .1)
                if (i + k) % 3 == 0:                                       # a round loaf, crossed
                    s.ball(.1, (x, y + .04, .05), c, (1, .62, 1), 7, 4)
                    s.panel(.1, .016, (x, y + .107, .05), mul(c, 1.5), rot=(-90, 0, 40))
                elif (i + k) % 3 == 1:
                    s.soft(.15, .13, .36, (x, y + .025, 0), c, .05, puff=.02)
                else:
                    s.tube([(x, y + .06, -.24), (x + .01, y + .065, 0), (x, y + .06, .24)], .045, c, 6, caps=True)
    s.box(2.1, .24, .04, (0, 1.62, .29), "#6b4426", skip="")
    s.text("BAKERY", .15, (0, 1.665, .312), "cream")
    s.box(.24, .1, .2, (-.7, 1.6, -.1), "white2")


def cart(s, dead=False):
    """Its handle at -x. The wire's drawn as bars, few enough."""
    w = C("steel")
    T = [(-.5, .98, -.25), (.42, .9, -.21), (.42, .9, .21), (-.5, .98, .25)]
    B = [(-.42, .5, -.22), (.34, .54, -.18), (.34, .54, .18), (-.42, .5, .22)]
    s.tube(T, .012, w, 4, closed=True)
    s.tube(B, .009, w, 3, closed=True)
    lerp = lambda a, b, t: tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
    for i, n in ((0, 7), (1, 3), (2, 7), (3, 3)):
        for k in range(n):
            t = (k + .5) / n
            s.line(lerp(T[i], T[(i + 1) % 4], t), lerp(B[i], B[(i + 1) % 4], t), .009, w)
        s.line(lerp(T[i], B[i], .5), lerp(T[(i + 1) % 4], B[(i + 1) % 4], .5), .009, w)
    for k in range(5):
        t = (k + .5) / 5
        s.line(lerp(B[0], B[1], t), lerp(B[3], B[2], t), .009, w)
    for k in range(3):
        s.line(lerp(B[0], B[3], (k + .5) / 3), lerp(B[1], B[2], (k + .5) / 3), .009, w)
    for q in (-1, 1):
        s.tube([(-.55, 1.02, q * .24), (-.46, .96, q * .24), (-.42, .5, q * .23), (-.4, .16, q * .24), (.4, .16, q * .2)], .014, "steel2", 4)
        s.line((.34, .54, q * .18), (.3, .17, q * .205), .014, "steel2")
        for x, z in ((-.38, .24), (.36, .2)):
            s.cyl(.05, .05, .025, (x, .05, q * z - .0125), "black", 7, rot=(90, 0, 0), caps="tb", top="steel2")
            s.box(.03, .07, .04, (x, .09, q * z), "steel2")
    for z in (-.12, 0, .12):
        s.line((-.38, .18, z), (.38, .18, z), .01, w)
    s.tube([(-.56, 1.03, -.26), (-.56, 1.03, .26)], .02, "red2", 6, caps=True)


@piece(N, "mkCart")
def mk_cart(s, _):
    cart(s)
    s.box(.2, .26, .1, (.15, .55, .02), "mustard", rot=(0, 20, 8))
    s.lathe((-.1, .54, -.05), [(.045, 0), (.045, .02, C("red")), (.045, .1), (.042, .115)], "steel2", 7)
    s.bag(-.2, .06, .53, .13, "white2")


@piece(N, "mkCartTipped")
def mk_cart_tipped(s, _):
    with s.at(-.02, .57, 0, rz=90):
        cart(s)
    s.box(.2, .1, .26, (-.75, 0, -.34), "mustard", rot=(0, 30, 0))


@piece(N, "mkCartPile", limit=1400)
def mk_cart_pile(s, _):
    cart(s)
    with s.at(.1, .5, .0, rz=24, ry=-24, rx=10):
        cart(s)
    with s.at(-.1, .27, .86, rx=-88, ry=14):
        with s.at(0, -.6, 0):
            cart(s)


@piece(N, "mkCartCorral", limit=2300)
def mk_corral(s, _):
    for q in (-1, 1):
        s.tube([(-1.1, 0, q * .34), (-1.1, .8, q * .34), (-1.04, .86, q * .34), (1.04, .86, q * .34), (1.1, .8, q * .34), (1.1, 0, q * .34)], .025, "red2", 6)
        s.bar((-1.1, .42, q * .34), (1.1, .42, q * .34), .03, "red2", caps=False)
    for k in range(4):
        with s.at(-.42 + k * .3, 0, 0):
            cart(s)
    s.box(.5, .26, .03, (-.8, .86, .34), "red2", skip="b")
    s.text("CARTS", .13, (-.8, .92, .36), "white2", fit=.42)


@piece(N, "mkSpill")
def mk_spill(s, _):
    """Clean-up on three."""
    s.splat(.34, .26, (.12, .006, -.05), "#b9b19c", 12, .4)
    s.box(.28, .1, .2, (-.18, 0, -.28), "red2", rot=(0, 24, 0))
    s.panel(.18, .1, (-.18, .102, -.28), "cream", rot=(-90, 0, -24))
    s.box(.22, .07, .3, (.28, 0, -.38), "cream", rot=(0, -20, 0))
    for x, z, a, c in ((-.32, .12, 30, "blue"), (.36, .1, 110, "teal"), (-.05, .02, 70, "mustard")):
        with s.at(x, .045, z, ry=a):
            s.cyl(.045, .045, .12, (-.06, 0, 0), c, 8, rot=(0, 0, -90), caps="tb", top="steel2")
    for x, z in ((.05, .26), (.24, .3), (-.16, .36), (.42, -.12), (.14, .16)):
        s.ball(.052, (x, .05, z), jit(C("#b5662a"), .1), n=7, m=5)
    s.lathe((-.32, 0, -.02), [(.05, 0), (.045, .03), (.05, .05)], "#6d8a8c", 7, top=False)
    s.splat(.1, .07, (-.3, .008, .0), "#6d1f1a", 8, .4)


@piece(N, "mkBoxes")
def mk_boxes(s, _):
    s.carton(.56, .4, .5, (0, 0, 0), 5)
    s.carton(.46, .34, .42, (.02, .4, -.02), -10, open_=True)
    s.carton(.42, .32, .36, (.34, 0, .3), 24, "cardboard2")
    s.lathe((.02, .56, 0), [(.05, 0), (.05, .12), (.045, .135)], "steel2", 7)


@piece(N, "mkBoxStack")
def mk_boxstack(s, _):
    y = 0
    for w, h, d, a, c in ((.74, .46, .64, 4, "cardboard"), (.66, .42, .6, -9, "cardboard2"), (.6, .4, .5, 12, "cardboard"), (.48, .34, .42, -20, "cardboard2")):
        s.carton(w, h, d, (R.uniform(-.05, .05), y, R.uniform(-.04, .04)), a, c, open_=y > 1.2)
        y += h


@piece(N, "mkPallet")
def mk_pallet(s, _):
    for z in (-.48, 0, .48):
        s.box(1.1, .08, .1, (0, 0, z), "pine2", skip="b", j=.1)
    for k in range(6):
        s.box(.15, .025, 1.1, (-.47 + k * .188, .08, 0), jit(C("pine2"), .14), skip="b")
    y = .105
    for r in range(3):
        for k in range(4):
            x, z = (-.25 if k % 2 else .25), (-.25 if k < 2 else .25)
            if not (r == 2 and k == 3):
                s.carton(.49, .36, .49, (x, y + r * .365, z), 0, ("cardboard", "cardboard2")[(k + r) % 2])
    s.carton(.4, .3, .36, (-.24, y + .73, .24), 14, open_=True)
    s.tube([(-.51, y + .5, -.51), (.51, y + .52, -.51), (.51, y + .5, .51), (-.51, y + .48, .51)], .01, "white2", 3, closed=True)
    s.leaf([(-.512, .2, .3), (-.512, .2, -.51), (-.512, .8, -.51), (-.512, .55, .1)], "#a9b4b6", "flat")


@piece(N, "mkGondolaFallen", limit=1700)
def mk_fallen(s, _):
    """Two bays gone over like a card house, the shelves' goods under them."""
    for x, a, y in ((-.56, 72, .16), (.56, 66, .2)):
        with s.at(x, y, -.75, rx=a):
            gondola(s, AISLE["A"] if x < 0 else AISLE["B"], AISLE["C"], gaps=.55, cap=True)
    for k in range(22):
        x, z = R.uniform(-1.1, 1.1), R.uniform(.5, 1.6)
        c = jit(C(R.choice(AISLE["A"] + AISLE["C"])), .12)
        if k % 3:
            s.box(R.uniform(.12, .2), R.uniform(.06, .1), R.uniform(.18, .28), (x, 0, z), c, rot=(0, R.uniform(0, 180), 0), skip="b")
        else:
            with s.at(x, .045, z, ry=R.uniform(0, 180)):
                s.cyl(.045, .045, .12, (-.06, 0, 0), c, 7, rot=(0, 0, -90), caps="tb", top="steel2")
    s.splat(.4, .3, (.3, .006, 1.2), "#b9b19c", 11, .4)


@piece(N, "mkDisplay")
def mk_display(s, _):
    """A pyramid of tins on a cloth. One's missing from the bottom."""
    s.box(.78, .56, .78, (0, 0, 0), "red2", skip="b")
    F.cloth(s, .78, .78, (0, .565, 0), "red2", .3, 4)
    y = .575
    for r, n in enumerate((4, 3, 2, 1)):
        for i in range(n):
            for k in range(n):
                if (r and 0 < i < n - 1 and 0 < k < n - 1) or (r, i, k) == (0, 3, 0) or (r == 0 and 0 < i < 3 and 0 < k < 3):
                    continue
                s.lathe(((i - (n - 1) / 2) * .13, y + r * .13, (k - (n - 1) / 2) * .13), [(.055, 0), (.055, .02, C("blue" if (i + k + r) % 2 else "cream")), (.055, .11), (.052, .125)], "steel2", 6)
    s.box(.3, .2, .015, (0, .3, .45), "yellow", rot=(-6, 0, 0), skip="")
    s.text("SALE", .1, (0, .35, .464), "red2", rot=(-6, 0, 0), fit=.24)


@piece(N, "produce")
def produce(s, _):
    s.box(1.76, .56, .84, (0, 0, 0), "oak2", skip="b", j=.04)
    for i, (x, c) in enumerate(((-.59, ("red2", "#8a2a1c")), (0, ("#b5662a", "#c47a2e")), (.59, ("#4f7332", "#5f8038")))):
        with s.at(x, .56, 0, rx=6):
            for z in (-.41, .41):
                s.box(.58, .16, .025, (0, 0, z), "oak", skip="b")
            for e in (-1, 1):
                s.box(.025, .16, .82, (e * .285, 0, 0), "oak", skip="bfk")
            s.box(.56, .06, .8, (0, 0, 0), "#33241a", skip="b")
            heap(s, .54, .78, .07, .07, c, 14, h=.1)
        s.box(.2, .12, .012, (x, .4, .43), "cream", skip="k")
        s.panel(.12, .04, (x, .47, .438), "red2")


@piece(N, "counter")
def counter(s, _):
    s.box(1.8, .88, .56, (0, .06, 0), "walnut", skip="b")
    s.box(1.74, .06, .5, (0, 0, 0), "black", skip="b")
    for k in range(4):
        s.box(.41, .66, .016, (-.66 + k * .44, .16, .288), "oak2", skip="bk")
    s.box(1.9, .045, .66, (0, .94, 0), "oak", skip="")
    register(s, .5, .985, -.06, 0, False)
    s.lathe((-.1, .985, .14), [(.05, 0), (.05, .012), (.02, .04), (.01, .05)], "brass", 7)
    s.box(.24, .16, .2, (-.55, .985, -.02), "leather", taper=(1, .9))
    s.papers(2, .3, .1, .99)


# -- the pharmacy ---------------------------------------------------------------------------------------------------
PILLS = (("white", "blue", "red2", "green", "yellow"), ("teal", "white", "rose", "orange", "navy"))


@piece(N, "phWallShelfA")
def ph_wa(s, _):
    wall_shelf(s, PILLS[0], 1.9, 6, "#c9ccc4", "mix", .42, .2, "#2f7a58")


@piece(N, "phWallShelfB")
def ph_wb(s, _):
    wall_shelf(s, PILLS[1], 1.9, 6, "#c9ccc4", "mix", .42, .2, "#2f7a58", gaps=.22)


@piece(N, "phGondolaA")
def ph_ga(s, _):
    gondola(s, PILLS[0], PILLS[1], 1.45, 4, "mix", .43, "#2f7a58", hi=.22)


@piece(N, "phGondolaB")
def ph_gb(s, _):
    gondola(s, PILLS[1], PILLS[0], 1.45, 4, "mix", .43, "#2f7a58", hi=.22)


@piece(N, "phGondolaEnd")
def ph_end(s, _):
    with s.at(ry=90):
        gondola(s, PILLS[0], PILLS[1], 1.45, 4, "mix", .43, "#2f7a58", hi=.2, gaps=.3)
    z = S / 2
    s.box(.86, 1.45, .03, (0, .1, z - .015), "#c9ccc4", skip="b")
    for k in range(3):
        y = .16 + k * .45
        s.box(.84, .02, .18, (0, y, z + .09), "#b3b7b2", skip="k")
        s.panel(.84, .035, (0, y + .008, z + .184), "yellow")
        s.goods(-.4, .4, y + .02, z + .16, .28, ("red2", "white", "blue"), .1, "box", .1, .14, .2)
    s.box(.7, .28, .03, (0, 1.66, z - .02), "#2f7a58", skip="b")
    s.text("REMEDIES", .13, (0, 1.735, z), "cream", fit=.6)


@piece(N, "phSpinner")
def ph_spinner(s, _):
    """Reading glasses, and one pair of eyes drawn on the mirror."""
    s.lathe((0, 0, 0), [(.28, 0), (.28, .03), (.06, .06), (.022, .1), (.022, .4)], "iron2", 9, top=False)
    s.box(.32, 1.1, .32, (0, .42, 0), "#c9ccc4", skip="")
    for a in range(4):
        with s.at(ry=a * 90):
            for r in range(6):
                y = .52 + r * .16
                if R.random() < .82:
                    c = R.choice(("black", "brown", "red2", "navy", "steel2"))
                    for q in (-1, 1):
                        s.tube([(q * .06 + .035 * math.cos(TAU * k / 6), y + .03 * math.sin(TAU * k / 6), .185) for k in range(6)], .006, c, 3, closed=True)
                    s.line((-.025, y, .185), (.025, y, .185), .008, c)
            s.panel(.26, .015, (0, .46, .163), "steel2")
    s.box(.36, .2, .36, (0, 1.54, 0), "#2f7a58", skip="")
    s.text("SPECS", .1, (0, 1.59, .184), "cream", fit=.3)


@piece(N, "phBPMachine")
def ph_bp(s, _):
    """Sit. Put your arm in. It knows."""
    c = C("#c5c2b2")
    s.box(.58, .72, .5, (0, 0, -.04), c, skip="b")
    s.box(.6, .05, .56, (0, .72, -.02), "#365a86", skip="")
    s.box(.56, .62, .2, (0, .77, -.19), c, skip="b", taper=(1, .8))
    s.panel(.42, .2, (0, 1.2, -.078), "screen", rot=(-4, 0, 0))
    s.text("199/0", .08, (0, 1.16, -.07), G["red"], rot=(-4, 0, 0), neon=.007, fit=.32)
    s.panel(.42, .1, (0, 1.0, -.09), "#2f7a58", rot=(-4, 0, 0))
    s.lathe((-.18, .86, .18), [(.1, 0), (.1, .24)], "iron", 9, rot=(90, 0, 0), top=False)
    s.lathe((-.18, .86, -.0), [(.085, 0), (.085, .2)][::-1], "black", 9, rot=(90, 0, 0), top=False)
    s.box(.44, .36, .4, (0, 0, .5), "#365a86", skip="b")
    s.soft(.45, .08, .42, (0, .36, .5), "#2b4a70", .03, puff=.02)


@piece(N, "pharmCounter")
def pharm_counter(s, _):
    s.box(2.0, .94, .56, (0, .06, 0), "#c9ccc4", skip="b")
    s.box(1.94, .06, .5, (0, 0, 0), "black", skip="b")
    s.box(2.0, .14, .016, (0, .72, .288), "#2f7a58", skip="bk")
    s.box(2.1, .045, .66, (0, 1.0, 0), "#76938a", skip="")
    y = 1.045
    register(s, -.6, y, -.06, 0)
    s.lathe((.1, y, .02), [(.05, 0), (.08, .03), (.095, .1), (.08, .1), (.06, .04)], "porcelain", 9)     # mortar and pestle
    s.tube([(.1, y + .06, .02), (.16, y + .2, -.02)], .014, "porcelain", 5, r1=.02, caps=True)
    for k in range(4):
        s.lathe((.42 + k * .1, y, -.1 + .05 * (k % 2)), [(.03, 0), (.03, .09, C("white")), (.032, .09), (.032, .115)], "#a5642a", 7)
    s.box(.2, .02, .28, (.72, y, .1), "paper", rot=(0, 14, 0))
    for h, w in ((.5, .16), (.16, .5)):                                   # the green cross, lit
        s.box(w, h, .07, (0, 1.87 - h / 2, -.24), "#1d5a3c", skip="")
        s.panel(w - .03, h - .03, (0, 1.87, -.202), glow("green", .8), kind="glow")
    s.bar((0, y, -.24), (0, 1.62, -.24), .03, "steel2", caps=False)
    s.lamp(0, 1.85, -.1, "green", 1.1, 1.1)


# -- the boutique ---------------------------------------------------------------------------------------------------
def torso(s, y, dress=None, sk="#c9bda8", w=1.0, head_=True):
    s.lathe((0, y, 0), [(.12 * w, 0), (.16 * w, .08), (.115 * w, .24), (.14 * w, .4), (.165 * w, .52), (.06, .6), (.045, .68)], sk, 10, sq=.66)
    if head_:
        s.ball(.085, (0, y + .77, .01), sk, (.85, 1.2, 1), 9, 6)
    if dress:
        s.lathe((0, y - .42, 0), [(.3 * w, 0), (.24 * w, .16), (.18 * w, .42), (.13 * w, .64), (.155 * w, .8), (.18 * w, .92), (.09, .98)], dress, 11, sq=.72, top=False)


@piece(N, "mannequin")
def mannequin(s, _):
    s.lathe((0, 0, 0), [(.17, 0), (.17, .02), (.04, .04), (.014, .07), (.014, .92)], "iron2", 9, top=False)
    torso(s, .88, None)
    s.lathe((0, .92, 0), [(.175, 0), (.13, .18), (.155, .34), (.18, .49), (.09, .55)], "#6e3548", 10, sq=.7, top=False)
    s.tube([(-.16, 1.4, 0), (-.18, 1.2, .04), (-.12, 1.06, .12)], .034, "#c9bda8", 6, r1=.024, caps=True)
    F.tag(s, (.05, 1.12, .13), .06, .08)


@piece(N, "btWindowMannequin")
def bt_window(s, _):
    """Turned her head since you came in."""
    s.box(.88, .24, .58, (0, 0, 0), "#cdc4b1", skip="b")
    s.box(.92, .05, .62, (0, .24, 0), "#ddd5c4", skip="b")
    s.cyl(.012, .012, .7, (0, .29, -.03), "steel", 5)
    for q in (-1, 1):
        s.tube([(q * .06, 1.0, 0), (q * .07, .64, .02), (q * .06, .33, .01)], .05, "#c9bda8", 6, r1=.028)
        s.box(.06, .05, .15, (q * .06, .29, .04), "red2", taper=.8)
    torso(s, 1.16, "#6e3548", head_=False)
    with s.at(0, 1.92, 0, ry=52):
        s.ball(.09, (0, .0, .01), "#c9bda8", (.85, 1.2, 1), 9, 6)
        s.ball(.1, (0, .03, -.02), "#241812", (.95, 1.12, .95), 8, 5)
        s.lathe((0, .07, 0), [(.2, 0), (.2, .012), (.1, .02), (.095, .1), (.08, .11)], "black", 11)
        s.panel(.05, .012, (0, -.04, .1), "red2")
        for q in (-1, 1):
            s.panel(.026, .01, (q * .032, .012, .1), "ink")
    s.tube([(-.15, 1.66, 0), (-.26, 1.42, .02), (-.18, 1.24, .1)], .034, "#c9bda8", 6, r1=.022, caps=True)
    s.tube([(.15, 1.66, 0), (.25, 1.46, .04), (.38, 1.52, .14)], .034, "#c9bda8", 6, r1=.022, caps=True)
    s.tube([(math.cos(TAU * k / 9) * .075, 1.75 + math.sin(TAU * k / 9) * .02, math.sin(TAU * k / 9) * .06) for k in range(9)], .009, "white", 4, closed=True)


@piece(N, "btFitting")
def bt_fitting(s, _):
    """Two cubicles. One curtain's drawn, and there are feet under it."""
    c = C("#cdc4b1")
    s.box(2.2, 2.1, .05, (0, 0, -.5), c, skip="b")
    for x in (-1.08, 0, 1.08):
        s.box(.05, 2.1, 1.0, (x, 0, 0), mul(c, .92), skip="b")
        s.box(.07, .05, 1.04, (x, 2.1, 0), "#ddd5c4", skip="b")
    s.box(2.2, .06, .06, (0, 2.04, .5), "#ddd5c4", skip="")
    s.tube([(-1.08, 1.98, .46), (1.08, 1.98, .46)], .014, "brass", 5)
    def drape(x0, x1):
        n = 11
        s.grid(lambda u, v: (x0 + (x1 - x0) * u, .22 + 1.74 * v, .46 + .03 * math.sin(u * 34)), n, 1, "#6e3548", both=True, j=.06)
    drape(-1.04, -.05)
    drape(.62, 1.04)
    for x in (-.62, -.46):
        s.box(.085, .07, .22, (x, 0, .3), "black", taper=.8)
        s.cyl(.035, .04, .14, (x, .06, .24), "#b7a892", 6)
    F.picture(s, .46, 1.3, (.5, 1.1, -.47), None, "brass2", "mirror", .04, .025)
    s.box(.4, .05, .3, (.86, .42, -.3), "#ddd5c4", skip="")
    F.folded(s, .86, .47, -.3, ("teal", "mustard"), .26, .22, .04)
    F.garment(s, .3, 1.86, -.4, "#2b3a58", .36, .8, .06, 0)
    s.box(.2, .1, .02, (-.55, 2.12, .5), "brass", skip="b")


@piece(N, "btCubby")
def bt_cubby(s, _):
    c = C("#cdc4b1")
    s.box(1.1, 1.9, .03, (0, 0, -.195), mul(c, .7), skip="b")
    for x in (-.535, 0, .535):
        s.box(.03, 1.9, .4, (x, 0, .0), c, skip="b")
    for k in range(6):
        s.box(1.1, .03, .4, (0, k * .37 + (.0 if k else 0), 0), c, skip="" if k else "b")
        if k < 5:
            for q in (-1, 1):
                if (k, q) == (2, 1):
                    s.lathe((q * .27, k * .37 + .03, 0), [(.16, 0), (.16, .012), (.09, .02), (.085, .11), (.06, .12)], "black", 9)
                elif R.random() < .92:
                    F.folded(s, q * .27, k * .37 + .03, .02, [R.choice(F.CLOTHES) for _ in range(R.randint(2, 5))], .38, .28, .05)


@piece(N, "btMirror")
def bt_mirror(s, _):
    """In it, the room behind you, and someone at the back of it."""
    for q in (-1, 1):
        s.bar((q * .33, 0, .1), (q * .33, 0, -.06), .04, "brass2")
        s.bar((q * .33, .02, .08), (q * .33, 1.1, .02), .035, "brass2")
    with s.at(0, .1, .02, rx=-4):
        F.picture(s, .66, 1.78, (0, .89, 0), None, "brass", "mirror", .05, .035)
        s.panel(.6, 1.72, (0, .89, -.012), "walnut2", rot=(0, 180, 0))
        s.prism([(-.2, 1.76), (.2, 1.76), (.08, 1.86), (0, 1.9), (-.08, 1.86)], 0, .035, "brass")
        s.face([(.06, .62, .0135), (.2, .62, .0135), (.18, 1.06, .0135), (.09, 1.06, .0135)], "#2f3a3e", "flat")
        s.face([(.135 + math.sin(TAU * k / 7) * .035, 1.12 - math.cos(TAU * k / 7) * .05, .0135) for k in range(7)], "#2f3a3e", "flat")


@piece(N, "btRoundRack")
def bt_round(s, _):
    s.lathe((0, 0, 0), [(.3, 0), (.3, .02), (.05, .05), (.024, .09), (.024, 1.32)], "steel2", 9)
    s.tube([(math.cos(TAU * k / 14) * .42, 1.3, math.sin(TAU * k / 14) * .42) for k in range(14)], .014, "steel", 4, closed=True, kind="chrome")
    for a in range(3):
        with s.at(ry=a * 60):
            s.bar((-.42, 1.3, 0), (.42, 1.3, 0), .018, "steel", caps=False)
    for k in range(15):
        a = TAU * k / 15
        if k != 4:
            F.garment(s, math.cos(a) * .42, 1.26, math.sin(a) * .42, F.CLOTHES[k % len(F.CLOTHES)], .34, R.uniform(.6, .85), .06, -math.degrees(a) + 6)
    s.lathe((0, 1.32, 0), [(.14, 0), (.14, .015)], "white2", 8)
    F.tag(s, (0, 1.42, 0), .16, .1)


@piece(N, "btTable")
def bt_table(s, _):
    F.table(s, 1.0, .8, .78, "#cdc4b1", "square")
    for k, (x, z) in enumerate(((-.27, -.18), (.24, -.18), (-.27, .2), (.24, .2))):
        F.folded(s, x, .78, z, [F.CLOTHES[(k * 2 + i) % len(F.CLOTHES)] for i in range(3 if k != 2 else 1)], .38, .28, .05, 0)
    s.tube([(-.12, .84, .22), (.0, .83, .32), (.06, .72, .42), (.08, .5, .44)], .04, F.CLOTHES[4], 5, r1=.05, caps=True)
    F.tag(s, (0, .86, .02), .16, .1)
    s.box(.02, .06, .02, (0, .78, .02), "brass")


@piece(N, "rack")
def rack(s, _):
    for q in (-1, 1):
        s.bar((q * .88, .06, -.22), (q * .88, .06, .22), .035, "steel2")
        s.bar((q * .88, .06, 0), (q * .88, 1.5, 0), .03, "steel2")
        for z in (-.2, .2):
            s.ball(.03, (q * .88, .03, z), "black", n=5, m=3)
    s.bar((-.9, 1.5, 0), (.9, 1.5, 0), .028, "steel", kind="chrome")
    s.bar((-.88, .14, 0), (.88, .14, 0), .02, "steel2", caps=False)
    for k in range(13):
        if k not in (8, 9):
            F.garment(s, -.74 + k * .115, 1.45, 0, F.CLOTHES[(k * 3) % len(F.CLOTHES)], .4, R.uniform(.62, 1.0), .07, 82 + R.uniform(-6, 6))
    s.tube([(.24, 1.45, .02), (.2, 1.42, .06), (.28, 1.42, .06)], .005, "steel", 3)


# -- the outdoor store ----------------------------------------------------------------------------------------------
GEAR = ("#46603a", "#a85a22", "#7a2c20", "#33495f", "#6a6440", "mustard")


@piece(N, "odShelf")
def od_shelf(s, _):
    od_run(s)


def od_run(s, end=False):
    c = C("pine2")
    s.box(S, .1, .56, (0, 0, 0), mul(c, .7), skip="blr")
    s.box(S, 1.7, .03, (0, .1, 0), mul(c, .6), skip="b")
    for q in (-1, 1):
        s.box(.04, 1.82, .58, (q * (S / 2 - .02), 0, 0), c, skip="b")
    for k in range(4):
        y = .1 + k * .42
        s.box(S, .025, .6, (0, y, 0), c, skip="lr", j=.05)
        for q in (0, 180):
            with s.at(ry=q):
                x = -.52
                while x < .4:
                    w = min(R.uniform(.13, .22), .53 - x)
                    r = R.random()
                    cc = jit(C(R.choice(GEAR)), .1)
                    if r < .3:                                            # a rolled sleeping bag, strapped
                        s.cyl(.085, .085, .22, (x + w / 2, y + .11, .04), cc, 7, rot=(90, 0, 0), top=mul(cc, .7))
                        s.cyl(.088, .088, .02, (x + w / 2, y + .11, .19), "black", 7, rot=(90, 0, 0), caps="")
                    elif r < .55:
                        s.soft(w, .24, .2, (x + w / 2, y + .025, .16), cc, .05)
                        s.box(w * .6, .08, .03, (x + w / 2, y + .05, .27), mul(cc, .8), skip="bk")
                    elif r < .85:
                        F.folded(s, x + w / 2, y + .025, .16, [cc, R.choice(GEAR)], w, .2, .055)
                    x += w + .02
    s.box(S, .04, .62, (0, 1.82, 0), mul(c, 1.1), skip="b")


@piece(N, "odShelfEnd")
def od_end(s, _):
    with s.at(ry=90):
        od_run(s)
    s.box(.58, 1.8, .03, (0, 0, S / 2 + .005), "pine", skip="bk")
    s.box(.4, .22, .02, (0, 1.42, S / 2 + .025), "green", skip="k")
    s.text("CAMP", .12, (0, 1.47, S / 2 + .038), "cream", fit=.32)
    for x in (-.14, .1):                                                  # a lantern and a coil on hooks
        s.box(.02, .02, .06, (x, 1.24, S / 2 + .04), "iron")
    s.tube([(.1 + .07 * math.cos(TAU * k / 9), 1.16 + .09 * math.sin(TAU * k / 9), S / 2 + .045) for k in range(9)], .018, "rope", 4, closed=True)
    s.lathe((-.14, 1.0, S / 2 + .07), [(.04, 0), (.045, .03), (.03, .05), (.035, .13), (.02, .18)], "red2", 7)


@piece(N, "odBarrel")
def od_barrel(s, _):
    barrel(s, .38, .8)
    for k in range(6):                                                    # walking sticks, an oar, a baseball bat
        a = TAU * k / 6 + .3
        s.tube([(math.cos(a) * .12, .5, math.sin(a) * .12), (math.cos(a) * .24, 1.3 + .05 * (k % 3), math.sin(a) * .24)], .016, jit(C(("oak", "pine", "walnut")[k % 3]), .1), 5, r1=.022 if k % 2 else .034, caps=True)
    s.tube([(.02, .5, 0), (.05, 1.24, .03)], .02, "oak", 5)
    s.leaf([(.0, 1.2, .03), (.11, 1.2, .03), (.13, 1.5, .04), (.0, 1.5, .04)], "oak", None)
    s.panel(.24, .14, (0, .45, .392), "cream")
    s.panel(.16, .03, (0, .46, .396), "red2")


@piece(N, "odMannequin")
def od_mannequin(s, _):
    """Dressed for the woods, a pack on; facing the front."""
    s.lathe((0, 0, 0), [(.2, 0), (.2, .025), (.04, .05), (.016, .08), (.016, .5)], "iron2", 9, top=False)
    for q in (-1, 1):
        s.tube([(q * .08, .96, 0), (q * .09, .55, .02), (q * .085, .14, 0)], .075, "#4a4a34", 6, r1=.055)
        s.box(.1, .12, .24, (q * .085, .02, .04), "leather", taper=.8)
        s.tube([(q * .2, 1.5, 0), (q * .26, 1.24, .02), (q * .22, 1.02, .1)], .06, "#a85a22", 6, r1=.045, caps=True)
        s.tube([(q * .11, 1.56, .06), (q * .12, 1.36, .15), (q * .15, 1.12, .1)], .02, "#33422c", 4)
    s.lathe((0, .9, 0), [(.19, 0), (.18, .2), (.19, .42), (.21, .58), (.12, .68), (.08, .74)], "#a85a22", 10, sq=.72)
    s.panel(.018, .56, (0, 1.2, .139), "#2a2018")
    s.ball(.09, (0, 1.74, .01), "#c9bda8", (.85, 1.2, 1), 8, 6)
    s.lathe((0, 1.76, 0), [(.102, 0), (.1, .06), (.05, .14), (.01, .15)], "#7a2c20", 9)
    s.soft(.36, .5, .18, (0, 1.06, -.24), "#46603a", .07)
    s.soft(.24, .2, .07, (0, 1.12, -.36), "#3a5030", .03)
    s.cyl(.08, .08, .4, (-.2, 1.64, -.24), "mustard", 8, rot=(0, 0, -90), caps="tb")


@piece(N, "odBootWall")
def od_boots(s, _):
    s.box(1.1, 2.0, .04, (0, 0, -.2), "pine2", skip="b", j=.04)
    for r in range(5):
        y = .08 + r * .39
        s.box(1.08, .025, .28, (0, y, -.05), "pine", skip="k")
        for k in range(4):
            if (r, k) in ((3, 2),):
                continue
            c = jit(C(("leather", "iron", "#7a5a2a", "#33495f", "#5b3a26")[(r + k) % 5]), .08)
            for q in (-1, 1):
                x = -.4 + k * .265 + q * .055
                hh = .2 if (r + k) % 3 else .28
                with s.at(x, y + .025, -.04, ry=q * 5):
                    s.side([(-.09, .0), (.12, .0), (.125, .05), (.03, .1), (.01, hh), (-.085, hh)], -.04, .04, c)
                    s.box(.084, .02, .22, (0, 0, .015), "black", skip="b")
    s.box(1.1, .04, .1, (0, 2.0, -.17), "pine", skip="b")


@piece(N, "odRodRack")
def od_rods(s, _):
    s.box(1.0, .14, .32, (0, 0, 0), "pine2", skip="b")
    s.box(1.0, .08, .05, (0, 1.42, -.13), "pine2", skip="")
    for q in (-1, 1):
        s.box(.05, 1.5, .05, (q * .475, .14, -.15), "pine2", skip="b")
    for k in range(6):
        x = -.38 + k * .15
        c = ("black", "#6b2c1c", "#35502c")[k % 3]
        s.tube([(x, .14, -.01), (x, .5, -.03)], .018, "#a88a5c", 5, caps=True)
        s.tube([(x, .5, -.03), (x, 1.3, -.085), (x + .01, 2.08, -.11)], .008, c, 4, r1=.003)
        s.cyl(.035, .035, .04, (x - .02, .46, .02), "steel2", 8, rot=(0, 0, -90), caps="tb")
        s.box(.012, .012, .05, (x + .03, .44, .04), "black")
        for y in (.8, 1.1, 1.4, 1.75):
            s.tube([(x + .014 * math.cos(TAU * q / 4), y + .014 * math.sin(TAU * q / 4), -.045 - (y - .5) * .06) for q in range(4)], .003, "steel", 3, closed=True)
    s.box(.2, .12, .14, (.3, .14, .06), "#46603a")


def packs(s, gone=0):
    for k in range(5):
        if k == gone - 1:
            continue
        x, c = -.62 + k * .31, jit(C(GEAR[k]), .06)
        if k % 2:
            s.soft(.27, .56, .2, (x, .86, .0), c, .06, puff=.02)
            s.soft(.19, .2, .07, (x, .92, .13), mul(c, .85), .03)
            s.box(.28, .1, .22, (x, 1.36, .01), mul(c, .8), taper=.9)
            for q in (-1, 1):
                s.line((x + q * .07, 1.3, .113), (x + q * .07, 1.1, .118), .018, "black", "flat")
        else:
            F.garment(s, x, 1.46, .02, c, .3, .74, .2)
            s.line((x, 1.42, .125), (x, .74, .125), .014, "black", "flat")


@piece(N, "gearRack")
def gear_rack(s, _):
    s.box(1.6, 1.76, .04, (0, .04, -.21), "#6a5a3e", skip="b", j=.03)
    for k in range(5):
        s.panel(1.58, .012, (0, .34 + k * .3, -.186), "#40351f")
    for q in (-1, 1):
        s.box(.05, 1.8, .4, (q * .775, 0, -.03), "pine2", skip="b")
    s.box(1.6, .04, .4, (0, 1.5, -.03), "pine2", skip="")
    s.box(1.6, .04, .4, (0, .58, -.03), "pine2", skip="")
    packs(s)
    for k, c in enumerate(("#a85a22", "#46603a", "#33495f", "mustard")):  # sleeping bags below, on their ends
        s.cyl(.14, .14, .3, (-.56 + k * .36, .18, -.16), C(c), 9, rot=(90, 0, 0), top=mul(C(c), .75))
        s.tube([(-.56 + k * .36 + math.cos(a) * .07, .18 + math.sin(a) * .07, .143) for a in (0, 1.2, 2.4, 3.6, 4.8)], .008, "linen", 3)
    s.box(1.5, .04, .34, (0, 0, -.03), "pine2", skip="b")
    for k in range(3):
        s.soft(.34, .14, .26, (-.45 + k * .45, 1.54, -.03), GEAR[(k + 2) % 5], .05, puff=.03)


@piece(N, "gearRackFallen")
def gear_fallen(s, _):
    with s.at(0, .1, -1.15, rx=74):
        s.box(1.04, 1.1, .04, (0, .04, -.16), "#6a5a3e", skip="")
        for q in (-1, 1):
            s.box(.05, 1.14, .32, (q * .5, 0, 0), "pine2", skip="")
        for y in (.0, .5, 1.1):
            s.box(1.04, .04, .32, (0, y, 0), "pine2", skip="")
    for k in range(5):
        x, z = -.38 + k * .19, -.2 + .06 * (k % 2)
        s.soft(.26, .16, .4, (x, 0, z - .1), jit(C(GEAR[k]), .06), .06, rot=(0, R.uniform(-30, 30), 0), puff=.03)


@piece(N, "tent")
def tent(s, _):
    """Pitched for show. Its flap's unzipped, and there's a lamp in it."""
    c = C("#b0622a")
    a = .82
    A, B = (0, 1.3, .5), (0, 1.3, -.5)
    s.box(1.7, .02, 1.7, (0, 0, 0), "#4d5a3a", skip="b")
    for q in (-1, 1):
        s.grid(lambda u, v: (q * (a * (1 - v) - .05 * math.sin(math.pi * v)), 1.3 * v + .02, q * ((.82 - 1.64 * u) * (1 - v) + (.5 - u) * v)), 5, 3, c, j=.06)
        s.tube([(q * .84, .02, .84), (q * .02, 1.32, .5)], .014, "steel2", 4)
        s.tube([(q * .84, .02, -.84), (q * .02, 1.32, -.5)], .014, "steel2", 4)
    s.face([(-.8, .02, -.81), (0, 1.3, -.5), (.8, .02, -.81)], mul(c, .8))
    s.face([(-.8, .02, .81), (.8, .02, .81), (0, 1.3, .5)], "#1a100a")
    s.face([(-.8, .02, .825), (-.26, .02, .825), (0, 1.3, .515)], mul(c, .92))
    s.leaf([(.26, .02, .825), (.8, .02, .825), (0, 1.3, .515)], mul(c, .92), None) 
    s.leaf([(.26, .02, .83), (0, 1.24, .535), (.42, .5, .82), (.5, .1, .9)], mul(c, 1.12), None)
    s.panel(.2, .3, (0, .2, .84), glow("lamp", .5), rot=(-13, 0, 0), kind="glow")
    s.tube([(0, 1.32, .5), (0, 1.32, -.5)], .014, "steel2", 4)
    for x, z in ((-.8, .8), (.8, .8), (-.8, -.8), (.8, -.8)):
        s.bar((x, .1, z), (x * 1.03, 0, z * 1.03), .02, "mustard")


@piece(N, "canoe")
def canoe(s, _):
    """Along x on two trestles, a paddle in it."""
    for x in (-1.25, 1.25):
        for q in (-1, 1):
            s.bar((x - .12, 0, q * .32), (x, .52, q * .24), .05, "pine2")
            s.bar((x + .12, 0, q * .32), (x, .52, q * .24), .05, "pine2")
        s.bar((x, .5, -.34), (x, .5, .34), .07, "pine2")
    c = C("#8e2e22")
    n, m = 12, 6
    def hull(u, v, k=1.0):
        t = u * 2 - 1
        w = .38 * (1 - abs(t) ** 2.6) + .012
        keel = .52 + .2 * abs(t) ** 4
        rim = .86 + .14 * abs(t) ** 3
        a = math.pi * v
        return (t * 2.08, rim - (rim - keel) * math.sin(a) ** .7 * k, -math.cos(a) * w * k)
    s.grid(lambda u, v: hull(u, v), n, m, lambda u, v: jit(c if .16 < v < .84 else mul(c, 1.15), .05))
    s.grid(lambda u, v: hull(1 - u, v, .95), n, m, "#a5804e", j=.06)
    for q in (0, 1):
        s.tube([hull(k / n, q) for k in range(n + 1)], .018, "oak2", 4)
    for x, w in ((-1.2, .5), (0, .7), (1.2, .5)):
        s.box(.16, .025, w, (x, .84, 0), "oak", skip="")
    s.tube([(-.9, .8, .08), (.5, .88, -.06)], .015, "oak", 5)
    s.leaf([(.5, .88, -.13), (.5, .88, .02), (.95, .9, .0), (1.0, .905, -.06), (.95, .9, -.13)][::-1], "oak", None)
    F.tag(s, (0, .74, .39), .26, .16, (20, 0, 0))


# -- the florist's ----------------------------------------------------------------------------------------------------
BLOOM = ("#a84a5c", "#c2a53e", "#cfc6d2", "#b05a32", "#7a4a96", "#d2919c")


def bucket(s, x, y, z, r=.13, h=.28, col="#6b7a7c", bloom="#a84a5c", n=8, hi=.34, wilt=.12):
    """A galvanised bucket of one flower."""
    s.lathe((x, y, z), [(r * .78, 0), (r, h * .94), (r * 1.06, h * .94), (r * 1.06, h), (r * .92, h), (r * .86, h * .82, C("#1c2420"))], col, 7)
    for k in range(n):
        a = TAU * k / n + R.uniform(-.2, .2)
        q = r * (R.uniform(.9, 1.35) if k % 3 else .3)
        dead = R.random() < wilt
        tip = (x + math.cos(a) * q, y + h + hi * (R.uniform(.6, 1.0) if not dead else .35), z + math.sin(a) * q)
        F.flower(s, (x + math.cos(a) * r * .3, y + h * .85, z + math.sin(a) * r * .3), tip, "#5b4436" if dead else bloom, .055, "#3f5a30")
    for k in range(5):
        a = TAU * k / 5 + .4
        s.leaf([(x + math.cos(a) * r * .5, y + h * .9, z + math.sin(a) * r * .5), (x + math.cos(a + .35) * r * 1.4, y + h + .1, z + math.sin(a + .35) * r * 1.4), (x + math.cos(a) * r * 1.7, y + h + .17, z + math.sin(a) * r * 1.7)], jit(C("fern"), .15))


@piece(N, "flowerBucket")
def flower_bucket(s, _):
    bucket(s, 0, 0, 0, .15, .33, bloom=BLOOM[0], n=9, hi=.36)
    F.tag(s, (0, .2, .16), .1, .07)


@piece(N, "flowerStand", limit=2600)
def flower_stand(s, _):
    for k, (z, y) in enumerate(((.13, .28), (-.07, .62), (-.25, .96))):
        s.box(1.4, .04, .28, (0, y, z), "pine2", skip="", j=.05)
        s.box(1.4, .14, .02, (0, y - .12, z + .13), "pine", skip="", j=.05)
        for i, x in enumerate((-.47, 0, .47)):
            bucket(s, x, y + .04, z, .105, .2, bloom=BLOOM[(k * 3 + i) % 6], n=4, hi=.26, wilt=.2)
    for q in (-1, 1):
        s.box(.04, .28, .5, (q * .66, 0, -.05), "pine2", skip="b")
        s.box(.04, .34, .3, (q * .66, .28, -.2), "pine2", skip="b")
        s.box(.04, .34, .14, (q * .66, .62, -.3), "pine2", skip="b")


@piece(N, "flCooler", limit=1900)
def fl_cooler(s, _):
    h, d = cooler(s, 2.1, .86)
    for r, y in enumerate((.2, 1.0)):
        s.box(S - .12, .02, .56, (0, y, -.04), "steel2", skip="klr")
        for k, x in enumerate((-.34, 0, .34)):
            bucket(s, x, y + .02, .0, .11, .24, bloom=BLOOM[(r * 3 + k) % 6], n=5, hi=.3, wilt=.1 + .4 * (k == 1))
    s.text("ROSES", .11, (0, h - .175, d / 2 + .008), "#8a2c40")


@piece(N, "flBuckets")
def fl_buckets(s, _):
    for k, (x, z) in enumerate(((-.23, -.16), (.2, -.2), (-.1, .22), (.3, .16))):
        bucket(s, x, 0, z, .14, .32, bloom=BLOOM[k], n=7, hi=.3, wilt=.2)
    s.splat(.2, .12, (.05, .006, .4), "#2a3034", 9, .4)


@piece(N, "flWorkTable")
def fl_table(s, _):
    F.table(s, 2.0, .85, .92, "pine2", "square")
    s.box(1.86, .03, .74, (0, .28, 0), "pine2", skip="", j=.05)
    y = .92
    for z, c in ((-.26, "#b9959b"), (-.08, "#93a585")):                  # paper on rolls
        s.cyl(.075, .075, .72, (-.86, y + .08, z), c, 9, rot=(0, 0, -90), caps="tb", top="cardboard")
    s.box(.62, .004, .5, (.1, y, .08), "#b9959b", skip="b", kind="flat")
    for k in range(8):                                                    # a bouquet half made
        F.flower(s, (.12, y + .03, .28), (-.02 + k * .045, y + .06 + .02 * (k % 2), -.12 - .03 * (k % 3)), BLOOM[k % 3], .045)
    for q in (-1, 1):                                                     # secateurs, open
        s.tube([(.55 + q * .035, y + .015, .3), (.56, y + .015, .16), (.56 - q * .03, y + .015, .06)], .01, "red2" if q > 0 else "steel", 4)
    s.lathe((.74, y, -.2), [(.05, 0), (.05, .06), (.03, .06), (.03, .07), (.05, .07), (.05, .08)], "wine", 9)
    s.tube([(.74, y + .05, -.15), (.62, y + .01, .0), (.5, y + .01, -.02)], .008, "wine", 3)
    for x, c in ((-.7, "#8d5533"), (-.45, "#8d5533"), (-.2, "teal")):
        F.pot(s, (x, .31, -.05), .1, .18, c, n=8)
    s.lathe((.4, .31, 0), [(.12, 0), (.15, .24), (.155, .26), (.13, .26), (.12, .2, C("#1c2420"))], "#6b7a7c", 9)
    s.bag(.75, 0, .31, .16)
    s.leaves(8, .8, .45, .012, ("#4b6a34", "#6e3548", "#8a7a3a"))


@piece(N, "flPotted")
def fl_potted(s, _):
    """A big palm, watching the door."""
    F.pot(s, (0, 0, 0), .28, .46, "sage", n=10)
    s.tube([(0, .4, 0), (.03, .8, .02), (0, 1.15, 0)], .05, "bark", 6, r1=.035)
    F.leafy(s, (0, 1.1, 0), 11, .5, .78, "fern", .65, .13)
    F.leafy(s, (.02, .75, 0), 6, .42, .4, "fern2", .5, .1)
    s.leaves(5, .4, .4, .012)


# -- the cafe -------------------------------------------------------------------------------------------------------
def cafe_base(s, w=S, d=.7, h=.9):
    s.box(w, h - .08, d - .04, (0, .08, -.02), "#5b2f22", skip="b")
    s.box(w, .08, d - .14, (0, 0, -.04), "black", skip="b")
    n = max(2, round(w / .3))
    for k in range(n):
        s.box(w / n - .02, h - .2, .014, (-w / 2 + w * (k + .5) / n, .12, d / 2 - .033), jit(C("#6e3b2a"), .07), skip="bk")
    s.box(w, .045, d + .02, (0, h, 0), "#b5a78c", skip="lr" if w == S else "")
    return h + .045


@piece(N, "cfCounterCase")
def cf_case(s, _):
    y = cafe_base(s)
    F.glasscase(s, S - .06, .58, y, y + .4, "steel2", 2)
    s.panel(S - .14, .02, (0, y + .375, .24), glow("lamp", .9), rot=(-90, 0, 0), kind="glow")
    s.lamp(0, y + .34, .1, "warm", 1.0, .7)
    for k in range(5):
        x = -.4 + k * .2
        if k != 3:
            s.lathe((x, y + .012, .08), [(.075, 0), (.08, .01)], "porcelain", 8)
            s.lathe((x, y + .02, .08), [(.065, 0), (.07, .06, C("#d8c8a8")), (.06, .065)], ("#5b3420", "#8f4148", "#a8703a", "x", "#5b3420")[k], 8)
        c = jit(C(("#a8703a", "#bb8a4c")[k % 2]), .1)
        s.tube([(x - .06, y + .23, .0), (x, y + .25, .03), (x + .06, y + .23, .0)], .03, c, 6, r1=.015, caps=True)
    F.tag(s, (-.2, y + .06, .296), .1, .06)


@piece(N, "cfCounterMachine")
def cf_machine(s, _):
    y = cafe_base(s)
    s.box(.76, .08, .46, (0, y, -.06), "iron2", skip="b")
    s.box(.76, .3, .3, (0, y + .08, -.14), "steel", kind="chrome", skip="b")
    s.box(.78, .08, .46, (0, y + .34, -.08), "red2", skip="")
    for q in (-1, 1):
        s.box(.04, .38, .46, (q * .39, y, -.08), "steel2", skip="b")
        s.cyl(.045, .045, .06, (q * .18, y + .26, .06), "steel2", 8, caps="b")
        s.bar((q * .18, y + .27, .08), (q * .18, y + .25, .22), .03, "black")
        F.cup(s, q * .18, y + .08, .06, "porcelain", .03, .05)
        s.tube([(q * .33, y + .3, .08), (q * .35, y + .2, .13), (q * .34, y + .1, .14)], .008, "steel", 4)
    s.cyl(.04, .04, .012, (0, y + .22, .015), "white", 8, rot=(90, 0, 0))
    for k in range(5):
        F.cup(s, -.28 + k * .14, y + .42, -.1, "porcelain", .034, .055, a=k * 50)
    s.lathe((.5, y, .1), [(.05, 0), (.05, .12), (.06, .16)], "steel", 8, kind="chrome", top=False)


@piece(N, "cfCounterTill")
def cf_till(s, _):
    y = cafe_base(s)
    register(s, -.05, y, -.02)
    s.lathe((.4, y, .12), [(.07, 0), (.08, .02), (.08, .17), (.06, .2)], "#8ea3a6", 9)          # the tip jar
    for k in range(4):
        s.cyl(.022, .022, .006, (.4 + R.uniform(-.03, .03), y + .02 + k * .01, .12), "brass", 6)
    s.panel(.1, .05, (.4, y + .1, .203), "paper")
    s.box(.2, .26, .02, (-.42, y, .1), "ink", rot=(-10, 14, 0), skip="b")
    s.panel(.12, .02, (-.415, y + .18, .085), "cream", rot=(-10, 14, 0))
    s.panel(.1, .02, (-.415, y + .12, .096), "cream", rot=(-10, 14, 0))


@piece(N, "cfBackCounter")
def cf_back(s, _):
    y = cafe_base(s, S, .6)
    s.box(S, .035, .26, (0, 1.56, -.17), "oak", skip="lr")
    for q in (-1, 1):
        s.bar((q * .45, 1.55, -.06), (q * .45, 1.36, -.29), .025, "iron2")
    for k, c in enumerate(("porcelain", "#3d2618", "sage", "#8a4a2a", "porcelain")):
        x = -.46 + k * .23
        s.lathe((x, 1.595, -.16), [(.065, 0), (.075, .03), (.075, .17), (.05, .2), (.06, .21), (.055, .235), (.015, .25)], c, 8)
        s.panel(.07, .05, (x, 1.69, -.082), "paper")
    s.box(.3, .1, .3, (.3, y, -.06), "black", skip="b")                   # a grinder, half full
    s.box(.18, .22, .18, (.3, y + .1, -.08), "steel2", kind="chrome")
    s.lathe((.3, y + .32, -.08), [(.05, 0), (.1, .1), (.1, .16), (.09, .16), (.07, .08, C("#2a190f"))], "#8ea3a6", 8)
    for k in range(3):
        F.plate(s, -.25, y + k * .018, .0, .11)
    F.cup(s, -.02, y, .08, "teal", a=140)


@piece(N, "cfFridge")
def cf_fridge(s, _):
    with s.at(0, 0, 0, s=(1.06 / S, 1.9 / 2.05, .6 / .86)):
        h, d = cooler(s)
        for k in range(4):
            y = .2 + k * .4
            s.box(S - .12, .014, .5, (0, y, -.06), "steel2", skip="klr")
            for i in range(9):
                if R.random() < .82:
                    s.bottle((-.46 + i * .115, y + .014, .1), .28, ("red2", "white", "orange", "blue", "green")[(i // 2 + k) % 5], .042, n=5)
        s.text("COLD", .11, (0, h - .175, d / 2 + .008), "red2")


@piece(N, "cfWindowBar")
def cf_windowbar(s, _):
    s.box(S, .045, .4, (0, 1.04, -.25), "oak", skip="lr")
    for q in (-1, 1):
        s.bar((q * .46, 1.04, -.1), (q * .46, .72, -.42), .035, "iron2")
        s.box(.05, 1.04, .05, (q * .46, 0, -.42), "iron2", skip="b")
    F.stool(s, (0, 0, .13), "leather", .74)
    F.cup(s, .2, 1.085, -.22, a=20)
    F.plate(s, -.14, 1.085, -.25, .09)
    s.box(.07, .03, .06, (-.14, 1.1, -.25), "#a8703a", rot=(0, 24, 0))
    s.box(.3, .008, .22, (-.4, 1.086, -.24), "paper", rot=(0, -12, 0))
    s.panel(.2, .03, (-.41, 1.096, -.3), "ink", rot=(-90, 0, 12))


@piece(N, "cfCondiments")
def cf_condiments(s, _):
    y = cafe_base(s, .92, .46)
    for k, c in enumerate(("steel", "porcelain", "steel")):
        s.lathe((-.34 + k * .14, y, -.08), [(.05, 0), (.055, .16), (.04, .2), (.05, .22)], c, 8, kind="chrome" if c == "steel" else None)
    s.box(.2, .14, .16, (.12, y, -.08), "#cdc4b1", skip="b")
    s.box(.17, .02, .13, (.12, y + .13, -.08), "white")
    for k in range(3):
        s.lathe((.32, y + k * .035, -.06), [(.045, 0), (.05, .05)], "white", 8, top=k == 2)
    for k in range(5):
        s.line((-.1 + k * .012, y + .06, .1), (-.12 + k * .02, y + .2, .09), .008, "oak")
    s.lathe((-.08, y, .1), [(.035, 0), (.04, .09)], "teal", 7)
    s.cyl(.1, .1, .01, (.0, .55, .197), "black", 9, rot=(90, 0, 0))
    s.splat(.06, .05, (.3, y + .002, .14), "#3b2414", 8, .4)


def round_table(s, top="porcelain"):
    s.lathe((0, 0, 0), [(.22, 0), (.21, .02), (.06, .05), (.03, .09), (.03, .7), (.12, .725), (.33, .73), (.345, .74), (.345, .76), (.33, .77)], "iron2", 12, top=False)
    s.cyl(.33, .33, .001, (0, .77, 0), top, 12)


@piece(N, "cafeTable")
def cafe_table(s, _):
    round_table(s)
    F.cup(s, .08, .772, .05, "teal", a=30)
    s.lathe((-.12, .772, -.08), [(.03, 0), (.036, .06), (.02, .09)], "#8ea3a6", 7)
    F.flower(s, (-.12, .85, -.08), (-.1, .99, -.06), "#5e3a34", .03)


@piece(N, "cfTable2")
def cf_table2(s, _):
    round_table(s)
    s.chair((-.62, 0, 0), 90, "walnut", seat="leather", back=2)
    s.chair((.63, 0, .03), -78, "walnut", seat="leather", back=2)
    F.plate(s, -.14, .772, .04, .075)
    F.cup(s, -.14, .782, .04, a=30)
    F.plate(s, .15, .772, -.05, .1)
    s.ball(.04, (.15, .785, -.05), "#a8703a", (1.3, .6, 1), 6, 3, .2)
    s.box(.14, .006, .1, (0, .773, .2), "paper", rot=(0, 24, 0), kind="flat")


@piece(N, "cfChairStack")
def cf_chairstack(s, _):
    for k in range(4):
        with s.at(.02 * (k % 2), k * .125, k * .035):
            if k:                                                          # each one's legs hide in the one below it
                s.box(.42, .04, .42, (0, .45, 0), "leather", skip="")
                for q in (-1, 1):
                    s.bar((q * .185, .48, -.18), (q * .185, .92, -.27), .04, "walnut")
                    s.bar((q * .185, .3, .18), (q * .185, .45, .18), .04, "walnut", caps=False)
                s.box(.4, .11, .025, (0, .81, -.26), "walnut", rot=(-6, 0, 0), skip="")
            else:
                s.chair((0, 0, 0), 0, "walnut", seat="leather", back=2)
    with s.at(-.36, .33, .3, rz=90, rx=0, ry=16):
        with s.at(0, -.4, 0):
            round_table(s)


run()
