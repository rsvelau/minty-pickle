"""Midnight Shift: what's in the bar, the library, the curio shop, the church, the funeral home and the hospital, as pieces
(Blender 5.3; set_kit.py, set_furniture.py), in place of the code-built kinds of the same names.

  python make_set_halls.py [names]     -> public/models/props/pack-halls.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import G, P, R, C, glow, jit, mix, mul, piece, run  # noqa: E402,F401
import set_furniture as F  # noqa: E402

H = "halls"
TAU = math.tau
S = 7 / 6


# -- the bar -----------------------------------------------------------------------------------------------------
def bar_front(s, w, z, d=.6, h=1.05):
    s.box(w, h - .1, d, (0, .1, z), "walnut2", skip="b")
    s.box(w, .1, d - .1, (0, 0, z - .05), "black", skip="b")
    n = max(2, round(w / .5))
    for k in range(n):
        x = -w / 2 + w * (k + .5) / n
        s.box(w / n - .06, h - .32, .018, (x, .2, z + d / 2 + .009), "walnut", skip="bk")
        s.panel(w / n - .18, h - .46, (x, .2 + (h - .32) / 2, z + d / 2 + .021), "walnut2")
    s.box(w, .055, d + .14, (0, h, z + .03), "oak", skip="lr", kind=None)
    s.box(w, .03, .05, (0, h - .03, z + d / 2 + .08), "oak2", skip="lr")
    s.tube([(-w / 2, .2, z + d / 2 + .13), (w / 2, .2, z + d / 2 + .13)], .02, "brass", 6)
    s.bar((0, .2, z + d / 2 + .13), (0, .2, z + d / 2), .025, "brass", caps=False)


@piece(H, "brCounter")
def br_counter(s, _):
    bar_front(s, S, -.76, .56)
    y = 1.105
    F.stool(s, (0, 0, .08), "red2", .76)
    F.tap(s, -.36, y, -.78, "red2")
    F.tap(s, -.26, y, -.78)
    s.box(.24, .02, .14, (-.31, y, -.66), "steel2")
    s.lathe((.14, y, -.62), [(.035, 0), (.042, .13), (.036, .13), (.032, .03, C("#8a5a1c"))], "#8ea3a6", 7)   # half a beer
    s.lathe((.36, y, -.6), [(.06, 0), (.065, .025), (.05, .025), (.045, .01, C("ash"))], "sage", 7)
    s.line((.4, y + .03, -.6), (.34, y + .03, -.56), .01, "white")
    s.panel(.1, .1, (.12, y + .003, -.45), "linen", rot=(-90, 0, 20))


@piece(H, "barCounter")
def bar_counter(s, _):
    """Freestanding, the whole of it."""
    bar_front(s, 2.6, -.05, .56)
    y = 1.105
    for q in (-1, 1):
        s.box(.1, 1.12, .66, (q * 1.3, 0, -.03), "walnut", skip="b")
    for x in (-.5, -.38, -.26):
        F.tap(s, x, y, -.12, ("red2", "black", "green2")[round((x + .5) / .12)])
    s.box(.4, .02, .16, (-.38, y, .02), "steel2")
    for x in (.3, .42, .95):
        s.lathe((x, y, .06), [(.035, 0), (.042, .13), (.036, .13), (.032, .03, C("#8a5a1c"))], "#8ea3a6", 7)
    s.bottle((.6, y, 0), .28, "#5a3216")
    s.box(.26, .1, .2, (-.95, y, 0), "black")
    s.lathe((1.1, y, .1), [(.06, 0), (.065, .025), (.05, .025), (.045, .01, C("ash"))], "sage", 7)


def backbar(s, w, d):
    s.box(w, .82, d, (0, .06, 0), "walnut2", skip="b")
    F.doors(s, w - .06, .1, .84, d / 2, 2 if w < 1.5 else 4, "walnut")
    s.box(w + (.04 if w > 1.5 else 0), .045, d + .04, (0, .88, 0), "oak", skip="")
    # A mirror, spotted; shelves of bottles in front of it.
    s.box(w, 1.24, .03, (0, .925, -d / 2 + .02), "walnut2", skip="b")
    s.panel(w - .1, 1.1, (0, 1.5, -d / 2 + .038), "#52646a", kind="chrome")
    s.face([(-w * .4, 1.0, -d / 2 + .041), (-w * .28, 1.0, -d / 2 + .041), (w * .02, 2.02, -d / 2 + .041), (-w * .1, 2.02, -d / 2 + .041)], "#7e9196", "flat")
    for q in (-1, 1):
        s.box(.05, 1.24, .12, (q * (w / 2 - .025), .925, -d / 2 + .07), "walnut", skip="b")
    s.box(w, .07, .2, (0, 2.12, -d / 2 + .1), "walnut", skip="")
    for y in (1.3, 1.68):
        s.box(w - .1, .025, .16, (0, y, -d / 2 + .12), "oak2", skip="k")
        F.bottles(s, -w / 2 + .1, w / 2 - .1, y + .025, -d / 2 + .13, round(w / .1), .3)


@piece(H, "brBackBar")
def br_backbar(s, _):
    backbar(s, S, .46)
    s.box(.24, .2, .2, (-.32, .925, .02), "brass2", taper=(1, .7))         # the till
    for k in range(4):
        s.lathe((.08 + k * .1, .925, .06), [(.03, 0), (.036, .1)], "#8ea3a6", 6, top=False)


@piece(H, "backBar")
def back_bar(s, _):
    backbar(s, 2.36, .42)
    s.box(.3, .24, .22, (-.8, .925, .02), "brass2", taper=(1, .7))
    for k in range(6):
        s.lathe((.1 + k * .11, .925, .05), [(.03, 0), (.036, .1)], "#8ea3a6", 6, top=False)
    s.tube([(-.62, 2.02, -.13), (.62, 2.02, -.13)], .014, glow("red", .8), 4, kind="glow")
    s.lamp(0, 2.0, -.08, "red", .7, .7)


@piece(H, "brBooth")
def br_booth(s, _):
    for q in (-1, 1):
        with s.at(0, 0, q * .78, ry=0 if q < 0 else 180):                # a bench facing the table
            s.box(1.04, .3, .5, (0, .02, 0), "walnut2", skip="b")
            s.soft(1.03, .14, .52, (0, .32, .02), "#74201f", .05, puff=.02)
            s.box(1.05, 1.08, .06, (0, 0, -.29), "walnut2", skip="b")
            for k in range(4):                                           # buttoned back
                s.soft(.255, .6, .11, (-.384 + .256 * k, .45, -.21), jit(C("#6a1b1b"), .05), .045)
            s.box(1.05, .05, .12, (0, 1.08, -.27), "oak2", skip="")
    s.lathe((0, 0, 0), [(.2, 0), (.2, .02), (.05, .05), (.04, .1), (.04, .7)], "iron2", 8, top=False)
    s.box(.86, .045, .62, (0, .72, 0), "oak2", skip="")
    s.box(.88, .025, .64, (0, .73, 0), "steel2", kind="chrome", skip="bt")
    for x, z in ((-.2, .14), (.24, -.12)):
        s.lathe((x, .765, z), [(.035, 0), (.042, .13), (.036, .13), (.032, .04, C("#8a5a1c"))], "#8ea3a6", 7)
    s.lathe((0, .765, 0), [(.05, 0), (.06, .06), (.03, .1)], "red2", 7)
    s.candle((0, .85, 0), .02, .02, False)
    s.leaf([(.36, .47, -.62), (.42, .475, -.58), (.38, .475, -.5)], "linen") # its stuffing, slashed


@piece(H, "brHighTop")
def br_hightop(s, _):
    s.lathe((0, 0, 0), [(.25, 0), (.24, .02), (.06, .05), (.035, .1), (.035, 1.0), (.1, 1.04), (.31, 1.045), (.32, 1.06), (.32, 1.085)], "walnut2", 11)
    F.stool(s, (-.37, 0, 0), "red2", .72, .95)
    F.stool(s, (.37, 0, .05), "red2", .72, .95)
    s.lathe((.1, 1.085, .02), [(.032, 0), (.04, .13), (.034, .13), (.03, .06, C("#8a5a1c"))], "#8ea3a6", 7)
    s.bottle((-.1, 1.085, -.08), .22, "#5a3216")
    s.papers(1, .05, .05, 1.088, "linen", .05)


@piece(H, "brPoolTable")
def br_pool(s, _):
    for x in (-.94, .94):
        for z in (-.4, .4):
            F.turned(s, x, z, .66, .07, "walnut2")
    s.box(2.04, .16, .94, (0, .6, 0), "walnut2", skip="t")
    s.box(1.96, .01, .86, (0, .785, 0), "#24563a", skip="b")
    for q in (-1, 1):
        s.box(2.2, .09, .12, (0, .74, q * .49), "walnut", skip="")
        s.box(.12, .09, .86, (q * 1.04, .74, 0), "walnut", skip="fk")
        s.box(1.9, .045, .035, (0, .785, q * .415), "#1d4630", skip="b")
        s.box(.035, .045, .8, (q * .965, .785, 0), "#1d4630", skip="b")
        for x in (-.98, 0, .98):
            s.cyl(.055, .055, .008, (x, .826, q * .44), "#060606", 8)
        for x in (-.7, -.35, .35, .7):
            s.panel(.02, .02, (x, .8325, q * .5), "bone", rot=(-90, 45, 0))
    balls = [(-.5, .1, "white"), (.42, -.06, "red"), (.6, .15, "yellow"), (.45, .22, "blue"), (.74, -.1, "black"), (.2, -.26, "orange"), (.66, .02, "purple"), (-.1, .3, "green")]
    for x, z, c in balls:
        s.ball(.032, (x, .827, z), c, n=7, m=5, kind="chrome")
    s.tube([(-.75, .85, .36), (.55, .86, .02)], .009, "oak", 5, r1=.005)
    s.tube([(-.95, .845, .41), (-.75, .85, .36)], .014, "#241510", 5, r1=.01)
    s.box(.03, .03, .03, (-.98, .83, .2), "#3a68a0")


@piece(H, "brJukebox")
def br_jukebox(s, _):
    """The only thing on in here."""
    prof = [(-.43, .0), (.43, .0), (.43, 1.1)] + [(.43 * math.cos(math.pi * k / 8), 1.2 + .45 * math.sin(math.pi * k / 8)) for k in range(9)] + [(-.43, 1.1)]
    s.prism(prof, -.34, .24, "walnut2", skip=(0,))
    def arch(r, y0, w, z, c, k):
        pts = [(r, y0)] + [(r * math.cos(math.pi * q / 8), 1.2 + r * math.sin(math.pi * q / 8)) for q in range(9)] + [(-r, y0)]
        for a, b in zip(pts, pts[1:]):
            q = [(a[0], a[1], z), (b[0], b[1], z), (b[0] * (1 - w), b[1] - (w * r if b[1] > 1.2 else 0) * (b[1] - 1.2) / r, z), (a[0] * (1 - w), a[1] - (w * r if a[1] > 1.2 else 0) * (a[1] - 1.2) / r, z)]
            s.face(q, c, k)
    arch(.42, .1, .07, .25, "brass", None)
    arch(.385, .14, .16, .262, glow("amber", .95), "glow")
    arch(.315, .16, .08, .27, glow("magenta", .75), "glow")
    s.panel(.54, .4, (0, 1.14, .255), glow("window2", .55), kind="glow")
    s.face([(math.sin(TAU * k / 11) * .16, 1.2 - math.cos(TAU * k / 11) * .1, .266) for k in range(11)], "#0d0c10", "flat")
    s.panel(.05, .05, (0, 1.2, .272), "red")
    s.box(.56, .1, .12, (0, .8, .28), "steel", kind="chrome", skip="k")
    for k in range(8):
        s.box(.045, .03, .02, (-.22 + k * .063, .9, .3), "white" if k % 3 else "red2", skip="k")
        s.panel(.05, .03, (-.22 + k * .063, .85, .343), "paper")
    for k in range(6):
        s.box(.03, .52, .02, (-.2 + k * .08, .2, .245), "brass", skip="bk")
    s.panel(.5, .52, (0, .46, .243), "#5a1c24")
    s.box(.9, .1, .62, (0, 0, -.03), "black", skip="b")
    s.lamp(0, 1.0, .4, "warm", 1.4, .9)


@piece(H, "brDartboard", cast=False)
def br_dartboard(s, _):
    """On its wall behind (z .03): centre 1.74 up."""
    y = 1.74
    s.cyl(.215, .215, .035, (0, y, .035), "black", 14, rot=(90, 0, 0))
    for k in range(20):
        a, b = TAU * (k - .5) / 20, TAU * (k + .5) / 20
        p = lambda t, r: (math.sin(t) * r, y + math.cos(t) * r, .073)
        c = "#d8caa0" if k % 2 else "#1a1a1a"
        s.face([p(a, .035), p(b, .035), p(b, .165), p(a, .165)], c, "flat")
        s.face([p(a, .165), p(b, .165), p(b, .178), p(a, .178)], "red2" if k % 2 == 0 else "green", "flat")
    s.cyl(.035, .035, .003, (0, y, .073), "green", 8, rot=(90, 0, 0))
    s.cyl(.015, .015, .003, (0, y, .077), "red", 6, rot=(90, 0, 0))
    for x, yy, c in ((.05, .06, "red"), (-.02, .09, "blue"), (.1, -.11, "yellow")):
        s.line((x, y + yy, .075), (x + .01, y + yy + .01, .15), .008, "steel")
        s.leaf([(x - .012, y + yy + .01, .15), (x + .03, y + yy + .01, .15), (x + .01, y + yy + .012, .19)], c)


@piece(H, "brKegs")
def br_kegs(s, _):
    F.keg(s, (-.27, 0, -.18))
    F.keg(s, (.22, 0, -.2))
    F.keg(s, (-.05, 0, .24))
    F.keg(s, (-.02, .6, -.12), "#8a7a5a")
    s.tube([(-.02, 1.2, -.12), (-.02, 1.28, -.1), (.12, 1.22, .06), (.3, .9, .12), (.34, .3, .18), (.36, .03, .3)], .012, "black", 4)
    s.splat(.2, .14, (.28, .006, .3), "#33260f", 9, .35)


@piece(H, "brStoolPile")
def br_stool_pile(s, _):
    F.stool(s, (.1, 0, -.05), "red2", .74)
    with s.at(.12, .84 + .74, -.03, rx=176, rz=6):                       # one upside down on it
        F.stool(s, (0, 0, 0), "red2", .74)
    with s.at(-.7, .19, .3, rz=-88, ry=24):
        F.stool(s, (0, 0, 0), "red2", .74)
    with s.at(.36, .2, .42, rz=86, ry=-14):
        F.stool(s, (0, 0, 0), "red2", .74)


# -- the library ---------------------------------------------------------------------------------------------------
def stack(s, wood, cols, h=2.0, end=False):
    """One sub of double-sided shelving."""
    c = C(wood)
    s.box(S, .1, .6, (0, 0, 0), mul(c, .8), skip="blr")
    s.box(S, h - .1, .03, (0, .1, 0), mul(c, .6), skip="btlr")
    for k in range(5):
        y = .1 + k * (h - .15) / 4.6
        s.box(S, .025, .58, (0, y, 0), mul(c, .95), skip="lr")
        if k < 4:
            for q in (0, 180):
                with s.at(ry=q):
                    s.books(-S / 2 + .03, S / 2 - .03, y + .025, .265, .3, .22, .06 if not end else .1, cols)
    s.box(S, .06, .64, (0, h, 0), mul(c, 1.1), skip="")
    for q in (-1, 1):
        s.box(.03, h, .6, (q * (S / 2 - .015), 0, 0), c, skip="b")


@piece(H, "lbStackA")
def lb_a(s, _):
    stack(s, "oak2", ("wine", "navy", "green2", "brown", "mustard", "leather"))


@piece(H, "lbStackB")
def lb_b(s, _):
    stack(s, "walnut", ("purple", "leather", "navy", "sage", "grey2", "barn2"))


@piece(H, "lbStackEnd")
def lb_end(s, _):
    """Along z, its end panel and card at +z."""
    with s.at(ry=90):
        stack(s, "oak2", ("navy", "wine", "sage", "brown", "leather"))
    s.box(.62, 2.0, .03, (0, 0, S / 2), "oak", skip="bk")
    for y, h in ((.2, .7), (1.0, .5)):
        s.panel(.44, h, (0, y + h / 2, S / 2 + .017), "oak2")
    s.box(.3, .18, .015, (0, 1.64, S / 2 + .02), "brass", skip="k")
    s.panel(.26, .14, (0, 1.73, S / 2 + .037), "paper")
    s.text("133.1", .07, (0, 1.695, S / 2 + .04), "ink", fit=.22)


@piece(H, "bookshelf")
def bookshelf(s, _):
    ys = F.shelfcase(s, 1.78, 1.94, .36, 5, "oak2")
    for k, y in enumerate(ys):
        s.books(-.84, .84 if k != 3 else .2, y, .14, .29, .2, .08)
    F.pot(s, (.62, ys[3], .02), .07, .13, "teal", n=7)
    s.ball(.08, (.4, ys[3] + .08, .03), "bone", (.9, 1, 1.1), 7, 5)


@piece(H, "bookshelfFallen")
def bookshelf_fallen(s, _):
    """Pushed over on what it held."""
    for k in range(20):
        a, q = R.uniform(0, TAU), R.uniform(.1, .62)
        s.box(R.uniform(.16, .22), R.uniform(.03, .06), R.uniform(.22, .3), (math.cos(a) * q * .95, R.uniform(0, .16) * (1 - q), .28 + math.sin(a) * q * .75), jit(C(R.choice(("navy", "wine", "green2", "brown", "mustard", "purple", "leather"))), .14), rot=(R.uniform(-22, 22), R.uniform(0, 180), R.uniform(-22, 22)), skip="")
    with s.at(0, .2, -1.1, rx=74):
        s.box(1.1, 1.9, .03, (0, 0, -.16), "walnut", skip="")
        for q in (-1, 1):
            s.box(.035, 1.9, .32, (q * .54, 0, 0), "oak2", skip="")
        for y in (.05, .5, .95, 1.4, 1.84):
            s.box(1.06, .028, .3, (0, y, 0), "oak2", skip="", rot=(0, 0, 9 if y == .95 else 0))
        s.books(-.5, -.1, .53, .1, .26, .2, 0)
    s.papers(5, .6, .45, .012)


@piece(H, "readingTable")
def reading_table(s, _):
    F.table(s, 2.0, .9, .75, "oak")
    lamp(s, 0, .75, 0)
    s.box(.2, .04, .28, (-.6, .75, .1), "wine", rot=(0, 15, 0))
    s.box(.19, .035, .26, (-.6, .79, .1), "navy", rot=(0, -8, 0))
    openbook(s, .5, .75, .12, 6)
    s.box(.02, .012, .16, (.78, .75, .14), "mustard", rot=(0, 30, 0))


def lamp(s, x, y, z):
    """A banker's lamp, left on."""
    s.box(.2, .02, .14, (x, y, z), "brass2")
    s.tube([(x, y, z), (x, y + .3, z)], .012, "brass", 5)
    s.prism([(x - .19, y + .28), (x + .19, y + .28), (x + .17, y + .36), (x - .17, y + .36)], z - .075, z + .075, "#2c6a48", skip=(0,))
    s.panel(.34, .13, (x, y + .283, z), glow("lamp", .9), rot=(90, 0, 0), kind="glow")
    s.lamp(x, y + .2, z, "warm", 1.2, .9)


def openbook(s, x, y, z, a, k=1.0):
    with s.at(x, y, z, ry=a, s=k):
        s.box(.42, .01, .3, (0, 0, 0), "leather", skip="b")
        for q in (-1, 1):
            s.box(.2, .022, .28, (q * .1, .008, 0), "paper", rot=(0, 0, q * 3), skip="b")
            for r in range(5):
                s.panel(.14, .008, (q * .1, .038, -.09 + r * .04), "#5a5248", rot=(-90, 0, 0))


@piece(H, "lbTableSet")
def lb_tableset(s, _):
    F.table(s, 2.0, .9, .78, "oak")
    lamp(s, 0, .78, 0)
    openbook(s, .5, .78, .2, 8)
    for k, c in enumerate(("wine", "sage", "navy")):
        s.box(.2, .035, .28, (-.52, .78 + k * .036, -.15), c, rot=(0, 12 - 17 * k, 0), j=.05)
    for x, z, a in ((-.5, -.68, 0), (.5, -.68, -8), (-.5, .68, 180), (.56, .72, 152)):
        s.chair((x, 0, z), a, "oak2")
    s.papers(3, .3, .2, .782)


@piece(H, "lbDesk")
def lb_desk(s, _):
    """The issue desk."""
    s.box(2.2, .96, .62, (0, .06, 0), "walnut", skip="b")
    s.box(2.14, .06, .56, (0, 0, 0), "black", skip="b")
    for k in range(5):
        s.box(.38, .7, .02, (-.86 + k * .43, .18, .32), "oak2", skip="bk")
        s.panel(.27, .58, (-.86 + k * .43, .53, .333), "walnut")
    s.box(2.3, .05, .8, (0, 1.02, 0), "oak", skip="")
    s.box(.4, .34, .3, (-.62, 1.07, -.1), "#c5bda4", skip="b", taper=(.96, .8))   # a terminal: green on black
    s.panel(.3, .22, (-.62, 1.24, .038), glow("green", .32), rot=(-5, 0, 0), kind="glow")
    for k in range(4):
        s.panel(.1 + .04 * (k % 3), .012, (-.68, 1.31 - k * .04, .046 - k * .003), glow("green", 1), rot=(-5, 0, 0), kind="glow")
    s.box(.4, .03, .16, (-.62, 1.07, .2), "#b5ad94", taper=(1, .9))
    s.books(.28, .78, 1.07, .06, .27, .2, 0)
    for x in (.26, .8):
        s.box(.02, .2, .18, (x, 1.07, -.04), "iron2")
    s.lathe((.02, 1.07, .16), [(.045, 0), (.045, .012), (.02, .04), (.01, .05)], "brass", 7)
    s.box(.1, .04, .06, (.98, 1.07, .2), "wine")
    s.box(.026, .07, .026, (.98, 1.11, .2), "oak2")
    s.text("RETURNS", .08, (.0, .2, .345), "brass")
    s.papers(3, .3, .15, 1.073)


@piece(H, "lbCatalog")
def lb_catalog(s, _):
    F.feet(s, .94, .5, .1)
    s.box(.94, 1.12, .5, (0, .1, 0), "oak2", skip="b")
    s.box(1.0, .04, .56, (0, 1.22, 0), "oak", skip="")
    for r in range(6):
        for k in range(4):
            x, y = -.342 + k * .228, .13 + r * .18
            out = .2 if (r, k) == (4, 1) else 0
            if out:
                s.box(.21, .16, out, (x, y, .25 + out / 2), "oak", skip="bkt")
                s.box(.18, .1, out - .02, (x, y + .02, .25 + out / 2), "paper", skip="bk")
            s.box(.21, .163, .018, (x, y, .259 + out), jit(C("oak"), .07), skip="bk")
            s.panel(.085, .045, (x, y + .1, .27 + out), "paper")
            s.box(.03, .022, .025, (x, y + .035, .279 + out), "brass", skip="k")
    openbook(s, .16, 1.26, .02, -10, .8)
    s.papers(4, .3, .1, 1.262, s=.05)
    s.papers(5, .4, .1, .01, s=.05)


@piece(H, "lbReadingChair")
def lb_chair(s, _):
    F.armchair(s, .86, .8, "#6b3324", 1.02)
    openbook(s, .02, .51, .12, 24, .7)
    s.lathe((.55, 0, -.2), [(.13, 0), (.13, .02), (.03, .05), (.014, .08), (.012, 1.38)], "brass2", 8, top=False)
    s.lathe((.55, 1.38, -.2), [(.16, 0), (.13, .1), (.05, .17), (.02, .2)], "#2c6a48", 9)
    s.lathe((.55, 1.381, -.2), [(.0, 0), (.15, 0)][::-1], glow("lamp", .9), 9, top=False, kind="glow")
    s.lamp(.5, 1.2, -.1, "warm", 1.4, 1.1)


@piece(H, "lbGlobe")
def lb_globe(s, _):
    for a in range(3):
        with s.at(ry=a * 120):
            s.bar((0, .02, .26), (0, .62, .2), .035, "walnut")
            s.bar((0, .24, .24), (0, .2, 0), .02, "walnut", caps=False)
    s.tube([(math.cos(TAU * k / 14) * .33, .82, math.sin(TAU * k / 14) * .33) for k in range(14)], .025, "walnut", 4, closed=True)
    for a in range(3):
        with s.at(ry=a * 120):
            s.bar((0, .6, .21), (0, .82, .33), .025, "walnut")
    def sea(th, ph):
        return math.sin(ph * 2.1 + 1.3) + .8 * math.cos(ph * 3.3 + th * 2.2) + .5 * math.sin(th * 5) > .55
    n, m, r = 14, 9, .275
    pt = lambda i, k: (math.sin(math.pi * i / m) * math.sin(TAU * k / n) * r, .86 + math.cos(math.pi * i / m) * r, math.sin(math.pi * i / m) * math.cos(TAU * k / n) * r)
    for i in range(m):
        for k in range(n):
            land = sea(math.pi * (i + .5) / m, TAU * (k + .5) / n) or i in (0, m - 1)
            c = jit(C("#8d8450" if land else "#4a6d7c"), .1)
            q = [pt(i, k), pt(i + 1, k), pt(i + 1, k + 1), pt(i, k + 1)]
            s.face(q if 0 < i < m - 1 else [p for j, p in enumerate(q) if not (i == 0 and j == 3) and not (i == m - 1 and j == 2)], c)
    s.tube([(math.cos(a) * .3 * math.cos(.4), .86 + math.sin(a) * .3, math.cos(a) * .3 * math.sin(.4)) for a in (-1.57, -1, -.5, 0, .5, 1, 1.57)], .012, "brass", 4)


@piece(H, "lbBookHeap")
def lb_heap(s, _):
    cols = ("navy", "wine", "green2", "brown", "mustard", "purple", "leather", "sage", "barn2")
    for k in range(34):
        a, q = R.uniform(0, TAU), R.uniform(0, .52) * (1 - .5 * k / 34)
        y = max(0, (.72 * k / 34) * (1 - q * 1.2)) * .95
        w, h, d = R.uniform(.17, .25), R.uniform(.035, .07), R.uniform(.24, .34)
        with s.at(math.cos(a) * q, y, math.sin(a) * q, ry=R.uniform(0, 360), rx=R.uniform(-22, 22), rz=R.uniform(-22, 22)):
            c = jit(C(R.choice(cols)), .15)
            s.box(w, h, d, (0, 0, 0), c, skip="")
            s.box(.006, h * .7, d * .95, (w / 2, h * .15, 0), "paper", skip="bl")
    openbook(s, .05, .74, .05, 40)
    openbook(s, .42, .01, .44, 200)
    s.papers(5, .55, .5, .01)


# -- the curio shop --------------------------------------------------------------------------------------------------
def jar(s, x, y, z, r=.05, h=.16, stuff="#7d8a4e"):
    """Something in spirits."""
    s.lathe((x, y, z), [(r, 0), (r, h * .72), (r * .7, h * .84), (r * .8, h * .86), (r * .8, h)], stuff, 8, top=True)
    s.cyl(r * .85, r * .85, h * .12, (x, y + h * .9, z), "black", 8)
    s.panel(r * 1.1, h * .28, (x, y + h * .36, z + r * 1.0 + .002), "paper")


def skull(s, x, y, z, k=1.0, a=0, col="bone"):
    with s.at(x, y, z, ry=a, s=k):
        s.ball(.09, (0, .11, 0), col, (.85, .95, 1.1), 8, 6)
        s.box(.09, .05, .07, (0, .015, .05), col, taper=1.1)
        for q in (-1, 1):
            s.ball(.024, (q * .034, .1, .085), "#120d09", n=5, m=3)
        s.panel(.02, .026, (0, .068, .099), "#120d09")
        s.panel(.07, .008, (0, .04, .089), "#2a2016")


def mask(s, x, y, z, col, a=0):
    with s.at(x, y, z, ry=a):
        s.grid(lambda u, v: ((u - .5) * .17 * (1 - .5 * abs(v - .55)), (v - .5) * .27, .055 * math.cos((u - .5) * 2.6)), 4, 4, col, both=True)
        for q in (-1, 1):
            s.panel(.035, .018, (q * .035, .04, .056), "black", rot=(0, 0, q * 18))
        s.panel(.06, .025, (0, -.07, .057), "black")
        s.panel(.02, .08, (0, .0, .064), "red2")


@piece(H, "curioCabinet")
def curio_cabinet(s, _):
    s.box(1.16, .3, .42, (0, 0, 0), "walnut2", skip="b")
    F.doors(s, 1.1, .03, .28, .21, 2, "walnut")
    F.glasscase(s, 1.16, .42, .3, 1.94, "walnut", 4)
    s.box(1.22, .05, .48, (0, 1.94, 0), "walnut", skip="")
    s.box(1.1, .02, .36, (0, .3, 0), "wine", skip="b")
    ys = [.32, .72, 1.13, 1.54]
    skull(s, -.32, ys[2], 0, 1.05, 12)
    jar(s, .02, ys[2], .02, .06, .22, "#7d8a4e")
    jar(s, .2, ys[2], 0, .05, .18, "#8a6a4a")
    F.pot(s, (.4, ys[2], 0), .07, .18, "teal", n=8)
    mask(s, -.3, ys[1] + .16, -.02, "#7a4a2a", 6)
    mask(s, .32, ys[1] + .16, -.02, "#4a5a4a", -8)
    s.box(.2, .1, .14, (0, ys[1], 0), "brass2")
    s.ball(.07, (-.35, ys[0] + .09, .02), "#8ea8b4", n=9, m=6, kind="chrome")
    s.cyl(.05, .06, .03, (-.35, ys[0], .02), "walnut", 8)
    s.books(-.12, .22, ys[0], .06, .24, .16, 0)
    s.box(.1, .2, .1, (.38, ys[0], 0), "leather", taper=.6)
    for x, c in ((-.36, "brass"), (-.16, "sage"), (.1, "#7a5a8a"), (.34, "bone")):
        s.lathe((x, ys[3], 0), [(.03, 0), (.06, .06), (.04, .14), (.025, .18), (.035, .2)], c, 7)


@piece(H, "cuCase")
def cu_case(s, _):
    s.box(.88, .52, .56, (0, 0, 0), "walnut2", skip="b")
    for x in (-.22, .22):
        s.box(.38, .38, .016, (x, .08, .288), "walnut", skip="bk")
    F.glasscase(s, .9, .6, .52, 1.0, "walnut")
    s.box(.84, .012, .54, (0, .52, 0), "wine", skip="b")
    skull(s, -.24, .53, .02, 1, 14)
    s.box(.2, .1, .14, (.06, .53, -.08), "brass2")
    jar(s, .3, .53, -.06, .055, .24, "#6f7a4a")
    s.tube([(.0, .54, .14), (.08, .545, .18), (.16, .54, .13), (.22, .545, .17)], .009, "brass", 4)
    s.box(.02, .012, .2, (-.02, .535, .1), "steel", rot=(0, 60, 0))
    F.tag(s, (.1, .56, .22), rot=(-50, 0, 0))


@piece(H, "cuCounter")
def cu_counter(s, _):
    s.box(2.2, .16, .66, (0, 0, 0), "walnut2", skip="b")
    F.glasscase(s, 2.26, .7, .16, .98, "walnut", 2)
    s.box(2.18, .012, .62, (0, .16, 0), "wine", skip="b")
    s.box(2.3, .04, .24, (0, .98, -.24), "oak2", skip="")
    s.box(2.3, .04, .06, (0, .98, .34), "oak2", skip="")
    for x, y in ((-.85, .17), (-.4, .17), (.1, .17), (.6, .17)):
        F.folded(s, x, y, 0, ("navy",), .22, .2, .03)
    skull(s, -.85, .2, 0, .8, 20)
    for k in range(5):
        s.lathe((-.7 + k * .34, .58, -.02), [(.03, 0), (.05, .05), (.03, .12), (.04, .15)], ("brass", "teal", "bone", "rose", "steel2")[k], 7)
    s.tube([(-.42, .22, .05), (-.36, .24, .1), (-.3, .22, .04)], .01, "brass", 4)
    s.box(.16, .05, .1, (.1, .2, 0), "brass2")
    s.box(.1, .12, .1, (.6, .2, 0), "bone", taper=.6)
    # The till: brass, ornate, its drawer sprung; and a hand of glory for a paperweight.
    s.box(.42, .18, .34, (.72, 1.02, -.16), "brass2")
    s.prism([(.52, 1.2), (.92, 1.2), (.88, 1.42), (.56, 1.42)], -.3, -.14, "brass")
    s.box(.38, .08, .12, (.72, 1.04, .06), "brass", skip="k")
    for r in range(3):
        for k in range(5):
            s.cyl(.014, .014, .012, (.58 + k * .07, 1.215 + r * .03, -.12 + r * -.02), "white", 5, rot=(70, 0, 0))
    s.box(.2, .12, .03, (.72, 1.42, -.22), "black")
    s.lathe((-.7, 1.02, -.22), [(.06, 0), (.06, .02), (.03, .04), (.035, .12)], "iron2", 7)
    for k in range(5):
        s.tube([(-.72 + k * .012, 1.12, -.22), (-.75 + k * .026, 1.26 - .02 * abs(k - 2), -.22)], .011, "#8a7a5e", 4, caps=True)
    openbook(s, -.05, 1.02, -.22, 0, .8)


@piece(H, "cuShelf")
def cu_shelf(s, _):
    ys = F.shelfcase(s, 1.1, 2.0, .4, 5, "walnut")
    for x, c in ((-.35, "#7d8a4e"), (-.2, "#8a6a4a"), (-.05, "#6a7a6a"), (.12, "#8a4a3a"), (.3, "#7d8a4e")):
        jar(s, x, ys[2], .02, .055, R.uniform(.18, .27), c)
    s.books(-.5, .1, ys[1], .12, .27, .2, 0)
    skull(s, .32, ys[1], .02, 1.0, -10)
    mask(s, -.28, ys[3] + .18, 0, "#6e3a24", 10)
    mask(s, .05, ys[3] + .18, 0, "#3f5548", 0)
    s.lathe((.35, ys[3], 0), [(.05, 0), (.08, .1), (.03, .2), (.05, .24)], "brass", 8)
    s.box(.3, .24, .24, (-.3, ys[0], 0), "leather", taper=(1, .96))
    s.box(.32, .02, .25, (-.3, ys[0] + .16, 0), "brass2", skip="b")
    s.crate((.22, ys[0], 0), .28, .22, "pine2")
    F.pot(s, (-.35, ys[4], 0), .08, .2, "sage", n=8)
    s.box(.24, .15, .2, (-.02, ys[4], 0), "brass2", rot=(0, 12, 0))
    s.ball(.09, (.32, ys[4] + .1, .02), "#8ea8b4", n=9, m=6, kind="chrome")
    s.crow(-.1, 2.05, 0, 100)                                             # stuffed. Probably.
    s.box(.3, .13, .26, (.3, 2.05, 0), "cardboard", rot=(0, 9, 0))


@piece(H, "cuTable", limit=1500)
def cu_table(s, _):
    """A trestle of things from a dead man's house, tickets on them."""
    F.table(s, 2.1, .9, .78, "oak2", "square")
    y = .78
    skull(s, -.85, y, .2, 1.1, 24)
    s.box(.34, .3, .28, (-.55, y, -.2), "leather", rot=(0, 12, 0))
    s.box(.36, .03, .3, (-.55, y + .3, -.2), "brass2", rot=(0, 12, 0))
    F.picture(s, .4, .5, (-.1, y + .26, -.24), (-12, 0, 0), "brass2", "portrait")
    mask(s, .32, y + .16, -.2, "#7a4a2a", -10)
    F.table_lamp(s, (.72, y, -.18), 1.0, "rose", "#b09a6a")
    F.pot(s, (.45, y, .16), .09, .22, "teal", n=9)
    s.books(-.45, -.12, y, .3, .24, .18, 0)
    s.tube([(.02, y + .03, .2), (.12, y + .03, .28), (.24, y + .03, .2)], .012, "brass", 4)
    s.box(.18, .12, .14, (.1, y, .1), "brass2", rot=(0, 20, 0))
    for k in range(4):
        s.lathe((.8 + (k % 2) * .1, y, .12 + (k // 2) * .12), [(.025, 0), (.03, .06), (.02, .09)], ("steel2", "sage", "rose", "brass")[k], 6)
    s.cyl(.05, .05, .3, (-.85, y + .05, -.2), "linen2", 7, rot=(0, 0, -90), caps="tb")
    for x, z in ((-.5, .02), (.1, .2), (.6, .0), (-.1, -.1)):
        F.tag(s, (x, y + .02, z + .18), .07, .05, (-60, 0, 0))
    s.crate((-.5, 0, 0), .5, .4, "pine2", 8, open_=True)
    s.carton(.5, .34, .44, (.45, 0, -.05), -8)
    s.tube([(-.62, .3, .1), (-.55, .62, .16), (-.5, .7, .1)], .02, "brass", 5)


@piece(H, "cuGramophone")
def cu_gramophone(s, _):
    s.box(.56, .56, .5, (0, 0, 0), "walnut2", skip="b")
    F.doors(s, .5, .04, .52, .25, 2, "walnut")
    s.box(.6, .03, .54, (0, .56, 0), "oak2", skip="")
    s.box(.44, .16, .42, (0, .59, -.01), "oak2", skip="b")
    s.box(.48, .02, .46, (0, .75, -.01), "walnut", skip="")
    s.cyl(.17, .17, .012, (0, .77, .01), "black", 14)
    s.cyl(.05, .05, .003, (0, .782, .01), "red2", 8)
    s.tube([(.21, .66, .05), (.29, .66, .05), (.29, .6, .05), (.33, .6, .05)], .01, "steel", 4)
    s.tube([(-.02, .8, .1), (-.04, .84, -.02), (-.04, .86, -.18), (-.04, .96, -.22)], .016, "brass2", 5)
    n = 10                                                                # the horn: petals of brass
    rings = [(.02, (-.04, .94, -.22)), (.05, (-.03, 1.02, -.14)), (.11, (0, 1.06, -.0)), (.27, (.03, 1.08, .14))]
    pts = []
    for r, c in rings:
        pts.append([(c[0] + math.sin(TAU * k / n) * r, c[1] + math.cos(TAU * k / n) * r * .95, c[2] + (.05 if k % 2 and r > .2 else 0) + math.cos(TAU * k / n) * -r * .25) for k in range(n)])
    for a, b in zip(pts, pts[1:]):
        for k in range(n):
            q = [a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]]
            c = jit(C("brass"), .1)
            s.face(q, c)
            s.face(s._back(q), mul(c, .6))


@piece(H, "cuStag")
def cu_stag(s, _):
    """Badly stuffed. Facing +x."""
    f, dk = C("#7a5838"), C("#5d4229")
    s.box(.92, .1, .5, (0, 0, 0), "walnut2", skip="b")
    s.box(.84, .03, .42, (0, .1, 0), "#4c5a34", skip="b")
    for x, z, k in ((.28, .1, 0), (.24, -.1, .06), (-.3, .1, .05), (-.26, -.1, 0)):
        s.tube([(x, .78, z), (x + (.02 if x > 0 else -.06), .5, z), (x + k, .32, z), (x + k, .12, z)], .05, dk, 6, r1=.02)
        s.box(.06, .04, .045, (x + k + .01, .12, z), "black")
    s.tube([(-.42, .92, 0), (-.3, .95, 0), (0, .9, 0), (.26, .95, 0), (.36, 1.02, 0)], .17, f, 9, r1=.14, caps=True)
    s.ball(.17, (-.36, .93, 0), f, (1, 1, .95), 8, 5)
    s.tube([(.3, .98, 0), (.44, 1.2, 0), (.5, 1.42, 0)], .12, f, 8, r1=.07)
    s.ball(.1, (.36, .98, 0), "#9a8260", (1, 1.2, .9), 7, 4)
    s.tube([(.48, 1.44, 0), (.6, 1.42, 0), (.74, 1.34, 0)], .075, f, 7, r1=.042, caps=True)
    s.ball(.03, (.75, 1.345, 0), "black", n=5, m=3)
    for q in (-1, 1):
        s.ball(.017, (.58, 1.46, q * .06), glow("amber", .5), n=5, m=3, kind="glow")
        s.leaf([(.47, 1.47, q * .05), (.4, 1.52, q * .17), (.47, 1.54, q * .1)], dk, None)
        A = [(.49, 1.5, q * .03), (.42, 1.66, q * .14), (.44, 1.86, q * .24), (.56, 2.02, q * .24)]
        s.tube(A, .02, "bone", 5, r1=.008)
        for a, b in ((A[1], (.6, 1.74, q * .12)), (A[2], (.62, 1.9, q * .3)), (A[2], (.34, 2.0, q * .29))):
            s.tube([a, b], .013, "bone", 4, r1=.004)
    s.tube([(-.5, 1.0, 0), (-.57, .94, 0)], .035, "#9a8260", 5, r1=.01)
    for y in (.95, .88):                                                  # stitches coming out
        s.line((.02, y, .165), (.14, y - .02, .168), .012, "linen")
    F.tag(s, (.2, .06, .254), .12, .06)


@piece(H, "cuArmour")
def cu_armour(s, _):
    """A suit of armour; its visor's up and there's nothing in it."""
    m, dk = C("#7f868c"), C("#4f5459")
    s.box(.7, .1, .48, (0, 0, 0), "walnut2", skip="b")
    for q in (-1, 1):
        x = q * .11
        s.box(.1, .06, .24, (x, .1, .04), dk, taper=.8)
        s.lathe((x, .14, 0), [(.055, 0), (.075, .18), (.055, .34), (.08, .38), (.07, .43), (.09, .6), (.1, .78)], m, 7)
        s.lathe((x, .5, .02), [(.085, 0), (.09, .05), (.06, .1)], dk, 7)
        s.ball(.115, (q * .25, 1.42, 0), m, (1, .85, 1), 8, 4)
        s.tube([(q * .28, 1.38, 0), (q * .34, 1.16, .02), (q * .3, 1.0, .12)], .055, m, 7, r1=.045)
        s.ball(.06, (q * .34, 1.16, .02), dk, n=6, m=4)
        s.box(.1, .12, .1, (q * .3, .9, .13), dk, taper=.8)
    s.lathe((0, .88, 0), [(.21, 0), (.17, .1), (.16, .16), (.21, .38), (.2, .52), (.1, .6), (.085, .63)], m, 10, sq=.72)
    for k in range(3):
        s.lathe((0, .8 + k * .05, 0), [(.225 - k * .012, 0), (.2 - k * .012, .05)], jit(dk, .1), 10, sq=.76, top=False)
    s.bar((0, 1.04, .13), (0, 1.42, .15), .02, mul(m, 1.2))
    s.lathe((0, 1.5, 0), [(.085, 0), (.12, .08), (.12, .2), (.08, .29), (.01, .32)], m, 9)
    s.panel(.15, .1, (0, 1.64, .118), "#050607")
    s.box(.18, .05, .1, (0, 1.72, .08), m, rot=(-30, 0, 0))
    s.tube([(0, 1.8, 0), (-.0, 1.95, -.06), (0, 1.94, -.18), (0, 1.8, -.24)], .035, "wine", 5, r1=.012)
    s.tube([(.36, .1, .15), (.35, 1.95, .15)], .016, "oak2", 5)
    s.lathe((.35, 1.93, .15), [(.02, 0), (.045, .06), (.001, .25)], "steel", 4)
    s.panel(.06, .08, (.08, 1.2, .148), "rust", rot=(0, 24, 10))


@piece(H, "cuRolledRug")
def cu_rug(s, _):
    def roll(x, z, L, r, c, c2, a):
        with s.at(x, r, z, ry=a):
            s.cyl(r, r, L, (-L / 2, 0, 0), c, 9, rot=(0, 0, -90), caps="", j=.05)
            for q in (-1, 1):
                for k in range(3):
                    rr = r * (1 - k * .3)
                    s.lathe((q * (L / 2 - .001 * k), 0, 0), [(rr, 0), (rr * .82, .002)], (c2, "linen2", c2)[k], 9, rot=(0, 0, -90 * q), top=k == 2)
            for x0 in (-L * .28, L * .28):
                s.cyl(r * 1.04, r * 1.04, .025, (x0, 0, 0), "rope", 9, rot=(0, 0, -90), caps="")
    roll(-.5, -.02, 1.05, .13, "#7a3a2c", "#4a2018", 3)
    roll(-.52, .24, .92, .11, "#3c4d6a", "#26304a", -9)
    F.tag(s, (-.1, .2, .02), .08, .06, (-40, 0, 0))


@piece(H, "cuJunkPile", limit=1300)
def cu_junk(s, _):
    s.crate((-.25, 0, -.2), .55, .5, "pine2", 14)
    s.box(.62, .36, .4, (.3, 0, -.1), "leather", rot=(0, -16, 0))
    s.box(.64, .03, .42, (.3, .22, -.1), "brass2", rot=(0, -16, 0))
    F.picture(s, .6, .76, (.02, .66, -.18), (-20, 10, 8), "brass2", "sea")
    with s.at(-.12, .1, .52, rz=84, ry=8):
        s.lathe((0, 0, 0), [(.1, 0), (.02, .05), (.02, .5), (.07, .55), (.09, .6)], "brass", 8)
    s.chair((.3, .92, .1), 200, "oak2", tilt=(172, -20))
    skull(s, -.1, .5, .12, 1.1, 30)
    s.ball(.15, (.05, .15, .4), "#4a6d7c", n=9, m=6)
    s.tube([(.05 + math.cos(a) * .17, .15 + math.sin(a) * .17, .4) for a in (-1.4, -.7, 0, .7, 1.4)], .012, "brass", 4)
    mask(s, .46, .2, .32, "#7a4a2a", -20)
    F.pot(s, (-.55, .0, .08), .09, .26, "teal", n=8)
    s.tube([(-.6, .02, -.5), (-.35, .9, -.3), (-.28, 1.2, -.26)], .018, "walnut", 5)
    s.crow(-.3, .52, -.3, 200)
    for x, z, a in ((.5, .5, 10), (-.2, .56, 70)):
        s.box(.2, .04, .28, (x, 0, z), jit(C("wine"), .2), rot=(0, a, 0))


# -- the church ------------------------------------------------------------------------------------------------------
def pew(s, w, kneeler=True, d0=0.0):
    c = C("#6a4328")
    for q in (-1, 1):
        prof = [(-.24, 0), (.24, 0), (.25, .46), (.2, .62), (.02, .7), (-.1, .98), (-.2, 1.04), (-.27, .98), (-.25, .5)]
        s.side(prof, q * (w / 2 - .035) - .035, q * (w / 2 - .035) + .035, mul(c, .85))
    s.box(w - .14, .045, .43, (0, .43, .03), c, skip="lr", j=.03)
    s.box(w - .14, .26, .03, (0, .17, .16), mul(c, .8), skip="lrt")
    s.box(w - .14, .5, .035, (0, .47, -.17), c, rot=(-7, 0, 0), skip="lr")
    s.box(w - .1, .05, .08, (0, .96, -.235), mul(c, 1.12), skip="")
    s.box(w - .14, .03, .13, (0, .72, -.3), mul(c, .9), skip="lr")          # the book rail behind
    s.box(w - .14, .08, .015, (0, .74, -.36), mul(c, .9), skip="lr")
    if kneeler:
        s.soft(w - .2, .06, .16, (0, .11, .33), "#6a2628", .03)
        for q in (-1, 1):
            s.box(.04, .12, .12, (q * (w / 2 - .2), 0, .33), mul(c, .8), skip="b")


@piece(H, "chPew")
def ch_pew(s, _):
    pew(s, 2.2)
    for x, a in ((-.6, 0), (.35, 4), (.52, -2)):
        s.box(.13, .2, .035, (x, .74, -.33), "#2a2f44" if x < 0 else "#5a2226", rot=(0, a, 0))
    s.box(.16, .035, .22, (.6, .475, .05), "#5a2226", rot=(0, 24, 0))


@piece(H, "chPewShort")
def ch_pew_short(s, _):
    pew(s, 1.05, False)
    s.box(.13, .2, .035, (.1, .74, -.33), "#5a2226")
    s.lathe((-.24, .475, .04), [(.1, 0), (.1, .008), (.055, .015), (.05, .08), (.03, .085)], "#2b2a2c", 9, sq=1.1)   # a hat, left


@piece(H, "pew")
def old_pew(s, _):
    pew(s, 1.44, False)
    s.box(1.3, .06, .18, (0, .1, .36), "#5a3822", skip="b")
    s.box(.13, .2, .035, (-.3, .74, -.33), "#2a2f44")


@piece(H, "pulpit", limit=2000)
def pulpit(s, _):
    """The whole chancel: dais, runner, the preacher's box, altar and cross."""
    c = C("#5b3d28")
    for k in range(10):                                                  # the dais, boarded
        s.box(.62, .35, 5.0, (-2.79 + k * .62, 0, -.4), jit(c, .1), skip="b" + ("l" if k else "") + ("r" if k < 9 else ""))
    s.box(6.24, .06, .05, (0, .3, 2.1), mul(c, .7), skip="b")
    s.box(3.0, .17, .6, (0, 0, 2.4), jit(c, .1), skip="b")
    s.box(1.5, .006, 4.96, (0, .35, -.4), "#5f1c22", skip="b", kind="flat")
    s.box(1.5, .006, .58, (0, .17, 2.41), "#5f1c22", skip="b", kind="flat")
    for q in (-1, 1):
        s.box(.05, .008, 4.96, (q * .68, .351, -.4), "brass2", skip="b", kind="flat")
    s.panel(1.5, .18, (0, .26, 2.108), "#4c171c")
    # The pulpit, eight-sided.
    with s.at(0, .35, .45):
        s.lathe((0, 0, 0), [(.6, 0), (.6, .06), (.46, .1), (.5, .2), (.56, .3), (.6, .36), (.66, 1.12), (.74, 1.15), (.74, 1.2), (.6, 1.2), (.58, 1.0, C("#1a100a"))], "#6a4328", 8, rot=(0, 22.5, 0))
        for k in range(8):
            with s.at(ry=k * 45 - 0):
                with s.at(0, .42, .585, rx=4.5):
                    s.panel(.36, .58, (0, .3, .004), "#4c2f1b")
                    s.prism([(-.12, .1), (.12, .1), (.12, .38), (0, .52), (-.12, .38)], 0, .012, "#75502f", caps="f")
        s.box(.8, .035, .5, (0, 1.24, .2), "#4c2f1b", rot=(18, 0, 0), skip="")
        with s.at(0, 1.29, .2, rx=18):
            openbook(s, 0, 0, 0, 0, 1.25)
            s.box(.03, .006, .5, (.03, .05, .08), "#7a1f26", skip="b")
    # The altar.
    with s.at(0, .35, -1.7):
        s.box(2.0, .95, .8, (0, 0, 0), "#b9af98", skip="b")
        F.cloth(s, 2.12, .92, (0, .955, 0), "#d9d0ba", .26, 7)
        s.box(.7, .8, .012, (0, .14, .43), "#6d2028", skip="k")
        s.box(.06, .4, .014, (0, .34, .438), "brass", skip="k")
        s.box(.26, .06, .014, (0, .56, .438), "brass", skip="k")
        for x in (-.72, .72):
            s.lathe((x, .965, 0), [(.08, 0), (.03, .04), (.02, .28), (.06, .32), (.05, .34)], "brass", 7)
            s.candle((x, 1.3, 0), .16, .026, True)
        s.lathe((.2, .965, .05), [(.05, 0), (.015, .03), (.015, .1), (.055, .15), (.06, .22), (.05, .22), (.03, .14, C("#3a1014"))], "brass", 8)
        s.lathe((-.16, .965, .08), [(.1, 0), (.12, .015), (.09, .012)], "brass", 9)
    # The cross.
    s.box(.17, 2.8, .12, (0, .35, -2.66), "oak2", skip="b", j=.03)
    s.box(1.3, .17, .12, (0, 2.3, -2.655), "oak", skip="", j=.03)
    for q in (-1, 1):
        s.lathe((q * 2.4, .35, -1.9), [(.14, 0), (.14, .03), (.04, .06), (.03, 1.0), (.1, 1.05), (.09, 1.07)], "iron2", 7)
        s.candle((q * 2.4, 1.42, -1.9), .22, .035, True)
        F.pot(s, (q * 1.5, .35, -2.3), .14, .3, "sage", n=8)
        for k in range(5):
            F.flower(s, (q * 1.5, .62, -2.3), (q * 1.5 + R.uniform(-.24, .24), .92 + R.uniform(0, .16), -2.3 + R.uniform(-.18, .2)), "linen2", .06, "#5a5a34")


@piece(H, "chAltar")
def ch_altar(s, _):
    s.box(2.1, .15, 1.0, (0, 0, 0), "stone2", skip="b")
    for q in (-1, 1):
        s.box(.36, .84, .74, (q * .74, .15, 0), "stone", skip="b", j=.03)
        s.prism([(q * .74 - .09, .3), (q * .74 + .09, .3), (q * .74 + .09, .66), (q * .74, .82), (q * .74 - .09, .66)], .37, .385, "stone2", caps="f")
    s.box(1.14, .84, .66, (0, .15, -.02), "#a09880", skip="b")
    s.box(2.0, .09, .92, (0, .99, 0), "stone", skip="")
    F.cloth(s, 1.94, .9, (0, 1.085, .01), "#d9d0ba", .24, 7)
    s.box(.72, .72, .012, (0, .3, .35), "#6d2028", skip="k")
    s.box(.05, .36, .014, (0, .44, .358), "brass", skip="k")
    s.box(.22, .05, .014, (0, .66, .358), "brass", skip="k")
    s.lathe((0, 1.09, -.22), [(.09, 0), (.08, .03), (.02, .05)], "brass", 7)
    s.box(.045, .58, .035, (0, 1.13, -.22), "brass", skip="b")
    s.box(.32, .045, .035, (0, 1.5, -.22), "brass", skip="")
    for q in (-1, 1):
        s.lathe((q * .62, 1.09, -.12), [(.06, 0), (.02, .03), (.018, .12), (.045, .15)], "brass", 7)
        s.candle((q * .62, 1.24, -.12), .2, .024, True)
    openbook(s, .36, 1.095, .16, -8, .8)
    s.lathe((-.3, 1.09, .12), [(.045, 0), (.013, .03), (.013, .09), (.05, .14), (.055, .2), (.045, .2), (.03, .13, C("#3a1014"))], "brass", 8)


@piece(H, "chCandleStand")
def ch_candlestand(s, _):
    s.lathe((0, 0, 0), [(.19, 0), (.18, .03), (.08, .07), (.035, .14), (.055, .22), (.03, .3), (.026, .8), (.05, .86), (.026, .92), (.03, 1.2), (.09, 1.27), (.095, 1.3), (.04, 1.3)], "brass", 8)
    s.candle((0, 1.3, 0), .33, .04, True)
    s.tube([(.036, 1.55, .01), (.05, 1.45, .014), (.045, 1.32, .02)], .009, "linen", 3)


@piece(H, "chPulpit")
def ch_pulpit(s, _):
    s.box(.96, .14, .96, (0, 0, 0), "walnut2", skip="b", taper=.97)
    s.box(.8, 1.24, .8, (0, .14, 0), "#6a4328", skip="b", taper=1.06)
    for a in (0, 90, 270):
        with s.at(ry=a):
            for q in (-1, 1):
                s.box(.05, 1.22, .03, (q * .39, .16, .415), "#4c2f1b", skip="bk")
            if a:
                s.panel(.56, .86, (0, .78, .42), "#4c2f1b")
                s.panel(.44, .74, (0, .78, .427), "#75502f")
    s.box(.94, .06, .94, (0, 1.38, 0), "#4c2f1b", skip="")
    s.box(.7, .7, .015, (0, .66, .43), "#6d2028", skip="k")
    s.box(.06, .4, .012, (0, .8, .444), "brass", skip="k")
    s.box(.26, .06, .012, (0, 1.02, .444), "brass", skip="k")
    for k in range(7):
        s.leaf([(-.35 + k * .1, .66, .435), (-.25 + k * .1, .66, .435), (-.3 + k * .1, .6, .435)], "brass2", None)
    s.box(.62, .04, .44, (0, 1.5, .1), "#6a4328", rot=(18, 0, 0), skip="")
    with s.at(0, 1.545, .1, rx=18):
        openbook(s, 0, 0, 0, 0)
    s.candle((-.38, 1.44, .3), .12, .02, False)


@piece(H, "chLectern")
def ch_lectern(s, _):
    """A brass eagle carries the book."""
    s.lathe((0, 0, 0), [(.2, 0), (.19, .04), (.08, .08), (.04, .16), (.06, .26), (.035, .34), (.03, .86), (.055, .92), (.07, .96)], "brass2", 8)
    s.ball(.07, (0, 1.0, 0), "brass", (1, 1.2, 1), 7, 5)
    s.ball(.04, (0, 1.12, .1), "brass", n=6, m=4)
    s.lathe((0, 1.12, .135), [(.018, 0), (.001, .05)], "brass2", 5, rot=(100, 0, 0), top=False)
    for q in (-1, 1):
        for k in range(4):
            s.leaf([(q * .05, 1.03, 0), (q * (.27 - k * .03), 1.15 - k * .05, -.08 + k * .02), (q * (.24 - k * .03), 1.08 - k * .05, .0 + k * .02)], jit(C("brass"), .1), None)
    s.box(.52, .025, .38, (0, 1.12, -.01), "brass2", rot=(23, 0, 0), skip="")
    with s.at(0, 1.147, -.01, rx=23):
        openbook(s, 0, 0, 0, 0, 1.05)
        s.box(.025, .004, .42, (.04, .045, .06), "#7a1f26", skip="b")


@piece(H, "chStatue")
def ch_statue(s, _):
    s.box(.6, .1, .5, (0, 0, 0), "stone2", skip="b", taper=.96)
    s.box(.5, .42, .42, (0, .1, 0), "stone", skip="b")
    s.box(.58, .08, .48, (0, .52, 0), "stone2", skip="")
    s.panel(.34, .16, (0, .32, .214), "brass2")
    with s.at(0, .6, 0):
        F.robe(s, "#aaa595")
        s.tube([(math.cos(TAU * k / 12) * .13, 1.14 + math.sin(TAU * k / 12) * .13 - .06, -.08) for k in range(12)], .012, "brass", 4, closed=True)
        for q in (-1, 1):                                                 # she's been weeping
            s.panel(.012, .1, (q * .03, 1.02, .101), "#3a1512")
    for x, h in ((-.2, .06), (-.13, .04), (.2, .07)):
        s.candle((x, .6, .2), h, .018, x > 0)


@piece(H, "chStatueFallen")
def ch_statue_fallen(s, _):
    with s.at(-.05, .0, -.1, ry=12, rz=4):
        s.box(.5, .42, .42, (0, 0, 0), "stone", skip="b", j=.04)
        s.box(.58, .08, .48, (0, .42, 0), "stone2", skip="")
    with s.at(.06, .2, .24, rx=84, ry=0):
        F.robe(s, "#aaa595")
    s.ball(.05, (-.3, .03, .5), "stone", n=6, m=4, rough=.3)
    for k in range(9):
        s.ball(R.uniform(.02, .05), (R.uniform(-.42, .36), .01, R.uniform(.1, 1.3)), jit(C("#aaa595"), .1), n=5, m=3, rough=.3)
    s.splat(.24, .2, (.05, .006, 1.3), "#8d8878", 9, .35)


@piece(H, "chCandleRack")
def ch_candlerack(s, _):
    """Some still burning. Somebody was here."""
    for q in (-1, 1):
        s.bar((q * .42, 0, -.16), (q * .42, .96, -.16), .03, "iron2")
        s.bar((q * .42, 0, .18), (q * .42, .74, .18), .03, "iron2")
    for k in range(4):
        y, z = .74 + k * .08, .16 - k * .105
        s.box(.88, .02, .1, (0, y, z), "iron", skip="")
        for i in range(6):
            x = -.36 + i * .144
            lit = R.random() < .4
            c = "#8a2a24" if (i + k) % 3 else "linen"
            s.lathe((x, y + .02, z), [(.026, 0), (.032, .06), (.026, .06), (.022, .04, glow("ember", .8) if lit else C("#1a0c0a"))], c, 6)
            if lit:
                s.lathe((x, y + .06, z), [(.002, 0), (.012, .018), (.001, .055)], G["flame"], 4, kind="glow", top=False)
    s.lamp(0, 1.0, .05, "warm", 1.5, 1.0)
    s.box(.88, .3, .03, (0, .34, .17), "iron", skip="")
    s.box(.16, .2, .14, (.3, .52, .22), "brass2", skip="")
    s.panel(.07, .01, (.3, .725, .22), "black", rot=(-90, 0, 0))
    s.box(.86, .02, .3, (0, .2, .0), "iron2", skip="")
    for x in (-.28, -.12, .05):
        s.box(.12, .08, .1, (x, .22, 0), "cream", j=.05)


@piece(H, "chFont")
def ch_font(s, _):
    s.lathe((0, 0, 0), [(.34, 0), (.34, .06), (.28, .08), (.27, .14), (.14, .2), (.12, .3), (.14, .62), (.2, .7), (.38, .84), (.42, .9), (.42, 1.04), (.43, 1.06), (.43, 1.1), (.35, 1.1), (.33, 1.03, C("#26343a"))], "#8f8a7c", 8, rot=(0, 22.5, 0))
    for k in range(8):
        with s.at(ry=k * 45):
            s.prism([(-.07, .91), (.07, .91), (.07, .97), (0, 1.03), (-.07, .97)], .388, .4, "#a8a292", caps="f")
    s.splat(.12, .08, (.05, 1.034, .06), "#3a4d54", 8)


@piece(H, "chHymnals")
def ch_hymnals(s, _):
    ys = F.shelfcase(s, .9, .8, .42, 2, "#6a4328", crown=False)
    for y in ys:
        s.books(-.4, .4, y, .16, .24, .18, .06, ("#5a2226", "#2a2f44", "#5a2226"))
    s.box(.94, .04, .46, (0, .8, 0), "#75502f", skip="")
    s.books(-.4, .05, .84, .08, .22, .17, 0, ("#5a2226", "#2a2f44"))
    for k in range(4):
        s.box(.15, .032, .2, (.26, .84 + k * .033, .02), ("#5a2226", "#2a2f44")[k % 2], rot=(0, R.uniform(-14, 14), 0))


@piece(H, "chRunner", cast=False)
def ch_runner(s, _):
    F.rug(s, S + .01, 1.1, "#6b1d23", "#6b1d23", None, .03, fringe=False)
    for q in (-1, 1):
        s.box(S + .01, .004, .06, (0, .016, q * .48), "brass2", skip="b", kind="flat")
        s.box(S + .01, .004, .012, (0, .016, q * .41), "brass2", skip="b", kind="flat")


@piece(H, "chPewPile")
def ch_pewpile(s, _):
    with s.at(-.05, .28, -.05, rx=86, rz=6, ry=0):
        with s.at(0, -.4, 0):
            pew(s, 2.0, False)
    with s.at(.05, .52, .1, rz=24, ry=24, rx=-20):
        with s.at(0, -.35, 0):
            pew(s, 1.2, False)
    for k in range(6):
        s.box(R.uniform(.4, .9), .03, .1, (R.uniform(-.6, .6), R.uniform(0, .1), R.uniform(-.5, .5)), jit(C("#6a4328"), .15), rot=(0, R.uniform(0, 180), R.uniform(-8, 8)), skip="")
    for x, z in ((.7, .3), (-.8, .4)):
        s.box(.14, .035, .2, (x, 0, z), "#5a2226", rot=(0, 40 * x, 0))


# -- the funeral home ---------------------------------------------------------------------------------------------
def coffin(s, L, w, h, y, wood="#54301f", open_=False):
    """Along x."""
    c = C(wood)
    s.box(L, h * .16, w, (0, y, 0), mul(c, .8), skip="")
    s.box(L * .96, h * .62, w * .9, (0, y + h * .14, 0), c, skip="b" + ("t" if open_ else ""), j=.02)
    if not open_:
        s.box(L, h * .1, w, (0, y + h * .74, 0), mul(c, 1.2), skip="")
        s.box(L * .94, h * .16, w * .8, (0, y + h * .84, 0), mul(c, 1.1), taper=(.95, .62))
    for q in (-1, 1):
        s.tube([(-L * .42, y + h * .46, q * (w * .45 + .035)), (L * .42, y + h * .46, q * (w * .45 + .035))], .016, "brass", 6, caps=True, kind="chrome")
        for k in range(4):
            x = -L * .39 + k * L * .26
            s.box(.05, .08, .035, (x, y + h * .4, q * (w * .45 + .015)), "brass2", skip="b")


@piece(H, "casket")
def casket(s, _):
    """Its foot lid down, its head lid up; the pillow's dented and there's nobody there."""
    s.box(2.1, .42, .62, (0, 0, 0), "#33283a", skip="b")
    for k in range(14):                                                  # the bier's skirt, pleated
        for q in (-1, 1):
            s.box(.075, .42, .02, (-.975 + k * .15, 0, q * .32), "#3d3046", skip="bk" if q > 0 else "bf")
    s.box(2.2, .04, .72, (0, .42, 0), "#251c2b", skip="")
    coffin(s, 2.2, .72, .56, .46, "#5b3322", True)
    y = .92
    s.box(2.05, .02, .6, (0, .8, 0), "#c9bfae", skip="b")
    for q in (-1, 1):                                                     # quilted satin
        for k in range(7):
            s.soft(.15, .16, .06, (.15 + k * .15 - (0 if q > 0 else 0), .79, q * .29), "#d3c8b8", .025)
    F.pillow(s, .84, .81, 0, .3, .46, "linen")
    s.splat(.07, .1, (.84, .965, 0), "#a59a88", 8, .1)
    # The foot half's lid, shut; and the head half's, up against the back.
    s.box(1.12, .06, .74, (-.55, y - .02, 0), "#6b3d29", skip="")
    s.box(1.06, .1, .6, (-.55, y + .04, 0), "#633725", taper=(.94, .62))
    with s.at(.56, y, -.34, rx=-64):
        s.box(1.08, .06, .7, (0, -.06, .35), "#6b3d29", skip="")
        s.soft(1.0, .05, .62, (0, 0, .35), "#d3c8b8", .04) 
    for k in range(7):                                                    # a spray of lilies on it
        F.flower(s, (-.5, y + .15, .0), (-.55 + R.uniform(-.34, .34), y + .24 + R.uniform(0, .06), R.uniform(-.18, .2)), ("linen", "linen", "#8f4148")[k % 3], .06, "#4b5a34")


@piece(H, "fnCasketStand")
def fn_casketstand(s, _):
    """In the showroom, along z, a price on it."""
    s.box(.86, .5, 1.02, (0, 0, 0), "#33323a", skip="b")
    s.box(.92, .05, 1.08, (0, .5, 0), "#46454f", skip="")
    with s.at(ry=90):
        coffin(s, 1.06, .74, .62, .55, "#54301f")
    s.panel(.24, .16, (0, .3, .515), "paper")
    s.text("SOLD", .08, (0, .26, .52), "red2", fit=.2)


@piece(H, "chairRow")
def chair_row(s, _):
    """Three folding chairs."""
    for x, a in ((-.66, 0), (0, 3), (.66, -7)):
        with s.at(x, 0, 0, ry=a):
            c = C("#55575f")
            for q in (-1, 1):
                s.bar((q * .2, 0, .2), (q * .2, .92, -.2), .025, c)
                s.bar((q * .175, 0, -.2), (q * .175, .46, .1), .022, c)
            s.soft(.38, .035, .37, (0, .44, 0), "#6a6c74", .02)
            s.box(.36, .2, .02, (0, .7, -.13), "#6a6c74", rot=(-23, 0, 0), skip="")
            s.bar((-.19, .16, .13), (.19, .16, .13), .016, c, caps=False)
    s.panel(.13, .19, (0, .484, .03), "paper", rot=(-90, 0, 14))
    s.line((-.02, .487, -.01), (-.02, .487, .08), .012, "ink", "flat")
    s.line((-.05, .487, .015), (.01, .487, .015), .012, "ink", "flat")


@piece(H, "wreath")
def wreath(s, _):
    for a in (-1, 1):
        s.bar((a * .26, 0, .12), (0, 1.55, -.02), .025, "oak2")
    s.bar((0, 0, -.12), (0, 1.5, -.03), .025, "oak2")
    s.bar((-.15, .62, .07), (.15, .62, .07), .025, "oak2")
    for k in range(26):
        a = TAU * k / 26 + R.uniform(-.08, .08)
        r = .32 + R.uniform(-.045, .045)
        x, y = math.cos(a) * r, 1.3 + math.sin(a) * r
        b = a + R.uniform(.6, 1.7)
        s.leaf([(x, y, .05), (x + math.cos(b) * .12, y + math.sin(b) * .12, .1), (x + math.cos(b + .5) * .15, y + math.sin(b + .5) * .15, .07), (x + math.cos(b + 1.1) * .1, y + math.sin(b + 1.1) * .1, .05)], jit(C(("fir", "fern2", "fern")[k % 3]), .2))
    s.tube([(math.cos(TAU * k / 14) * .31, 1.3 + math.sin(TAU * k / 14) * .31, .03) for k in range(14)], .055, "#22331f", 5, closed=True)
    for k in range(7):
        a = 2.6 + k * .3
        F.flower(s, (math.cos(a) * .3, 1.3 + math.sin(a) * .3, .06), (math.cos(a) * .32, 1.3 + math.sin(a) * .32, .12), ("linen", "#8f4148")[k % 2], .055)
    s.face([(-.36, 1.34, .1), (-.3, 1.42, .1), (.36, 1.16, .1), (.3, 1.08, .1)][::-1], "#5a2a4a", None)
    s.text("REST", .07, (0, 1.215, .108), "brass", rot=(0, 0, -21))


@piece(H, "fnKneeler")
def fn_kneeler(s, _):
    for q in (-1, 1):
        s.box(.05, .84, .3, (q * .46, 0, -.08), "walnut2", skip="b", taper=(1, .7))
        s.box(.05, .12, .5, (q * .46, 0, .08), "walnut2", skip="b")
    s.box(.98, .04, .2, (0, .84, -.08), "walnut", skip="", rot=(8, 0, 0))
    s.box(.88, .44, .02, (0, .34, -.17), "walnut", skip="b")
    s.box(.07, .28, .012, (0, .42, -.156), "brass2", skip="k")
    s.box(.2, .06, .012, (0, .57, -.156), "brass2", skip="k")
    s.box(.9, .1, .26, (0, .06, .18), "walnut2", skip="b")
    s.soft(.88, .1, .28, (0, .15, .18), "#5a2234", .04, puff=.02)
    s.tube([(.1, .888, -.04), (.16, .885, .0), (.22, .86, .03), (.2, .72, .04), (.15, .74, .035)], .007, "bone", 3)


@piece(H, "fnPodium")
def fn_podium(s, _):
    """The book of condolence."""
    s.box(.42, .05, .36, (0, 0, 0), "walnut2", skip="b")
    s.box(.2, .95, .16, (0, .05, 0), "walnut", skip="b", taper=.85)
    s.box(.52, .035, .42, (0, 1.03, 0), "walnut", rot=(17, 0, 0), skip="")
    s.box(.52, .03, .025, (0, 1.0, .2), "walnut2", rot=(17, 0, 0))
    with s.at(0, 1.07, 0, rx=17):
        openbook(s, 0, 0, 0, 0)
    s.line((.12, 1.1, .02), (.2, 1.24, -.05), .016, "white")
    s.box(.14, .1, .2, (.17, .05, .14), "#cfc8ba")


@piece(H, "fnChairStack")
def fn_chairstack(s, _):
    c, d = "#55575f", "#6a6c74"
    for k in range(6):
        with s.at(0, k * .075, k * .012):
            s.box(.4, .03, .4, (0, .42, 0), d, skip="", j=.04)
            s.box(.38, .24, .02, (0, .66, -.2), d, rot=(-10, 0, 0), skip="", j=.04)
            for q in (-1, 1):
                s.bar((q * .2, .42, -.18), (q * .2, .92, -.25), .022, c)
                if k == 0:
                    s.bar((q * .2, 0, -.2), (q * .2, .42, -.17), .025, c)
                    s.bar((q * .2, 0, .2), (q * .2, .42, .17), .025, c)
                else:
                    s.box(.022, .07, .022, (q * .2, .36, .17), c, skip="bt")
    with s.at(-.44, .22, .4, rx=-80, ry=40):
        s.box(.4, .03, .4, (0, .0, 0), d, skip="")
        s.box(.38, .26, .02, (0, .22, -.2), d, skip="")
        for q in (-1, 1):
            s.bar((q * .2, -.42, .2), (q * .2, .48, -.2), .022, c)


# -- the hospital ------------------------------------------------------------------------------------------------------
def ward_bed(s, w, l, lift=22, straps=False):
    """Head at -z: a steel frame on castors, its back raised."""
    F.wheel4(s, w - .16, l - .3, .06)
    c = C("#c4c8c2")
    s.box(w - .1, .05, l - .12, (0, .3, 0), "steel2", skip="")
    for z in (-l / 2 + .2, l / 2 - .2):
        s.box(w * .5, .2, .08, (0, .11, z), "steel2", skip="b")
    for z, h in ((-l / 2 + .02, 1.02), (l / 2 - .02, .78)):
        s.soft(w, h - .3, .05, (0, .28, z), c, .03)
        s.box(w * .7, .1, .06, (0, h - .22, z), "#8fa7a0", skip="")
    s.soft(w - .1, .14, l * .62, (0, .36, l * .17), "#8fa9b4", .04)
    with s.at(0, .38, -l * .14, rx=lift):
        s.soft(w - .1, .14, l * .32, (0, 0, -l * .16), "#8fa9b4", .04)
        F.pillow(s, 0, .13, -l * .22, w * .56, .3, "white2", 5)
    n = 8
    s.grid(lambda u, v: (math.copysign(min(abs(u - .5) * 2.3, 1), u - .5) * (w / 2 - .035), .53 - .2 * max(0, abs(u - .5) * 2 - .8) / .2 + .014 * math.sin(u * 15 + v * 7), l * .43 - l * .5 * v), n, 5, "#a9c0c4", j=.05)
    s.box(w - .06, .03, .12, (0, .53, -l * .07), "white2", rot=(0, 4, 0))
    for q in (-1, 1):
        s.tube([(q * w / 2, .4, -.36), (q * w / 2, .74, -.34), (q * w / 2, .74, .3), (q * w / 2, .4, .32)], .014, "steel", 4, kind="chrome")
        s.bar((q * w / 2, .58, -.35), (q * w / 2, .58, .31), .014, "steel", caps=False)
    if straps:
        for z in (-.05, .45):
            s.box(w - .04, .012, .06, (0, .56, z), "#7a5a3a", skip="b")
            s.box(.07, .02, .08, (.1, .56, z), "steel")
        s.tube([(w / 2 - .02, .56, .1), (w / 2 + .04, .4, .14), (w / 2 + .03, .24, .1)], .018, "#7a5a3a", 4)


@piece(H, "hsBed")
def hs_bed(s, _):
    ward_bed(s, .96, 2.0)
    s.panel(.2, .27, (.1, .62, 1.022), "paper")
    s.box(.22, .02, .02, (.1, .75, 1.02), "steel2")


@piece(H, "hospitalBed")
def hospital_bed(s, _):
    """Along x, its head at -x: this one has straps."""
    with s.at(ry=90):
        ward_bed(s, .94, 2.1, 18, True)
        s.splat(.16, .12, (-.12, .55, .3), "blood", 9, .35)


@piece(H, "hsBedJam")
def hs_bedjam(s, _):
    """Beds and a cabinet shoved up against something."""
    with s.at(0, .55, -.05, rz=78, ry=10):
        with s.at(0, -.4, 0, s=(.95, 1, .5)):
            ward_bed(s, .94, 2.0, 4)
    with s.at(.12, .0, .2, ry=-14, rz=-8):
        s.box(.5, .9, .46, (0, .02, 0), "#b9bfba", skip="")
        F.fronts(s, .46, .06, .88, .23, 3, 1, "#c9cec8", "steel2", open_=(1, 0, .14))
    s.tube([(-.4, .05, .4), (.1, 1.1, .1), (.2, 1.5, .02)], .014, "steel", 5)
    s.soft(.5, .1, .34, (-.3, .0, .42), "white2", .05, rot=(0, 30, 0), puff=.05)
    s.tube([(.4, .2, .45), (.2, .05, .5), (-.05, .03, .46)], .05, "#a9c0c4", 6, r1=.07, caps=True)


@piece(H, "gurney")
def gurney(s, _):
    """Along x, the pillow at +x. The sheet's drawn up over something."""
    for x in (-.8, .8):
        for z in (-.28, .28):
            s.cyl(.06, .06, .03, (x - .015, .06, z), "black", 8, rot=(0, 0, -90), caps="tb", top="steel2")
            s.bar((x, .1, z), (-x * .85, .82, z), .026, "steel")
    s.bar((-.8, .16, -.28), (-.8, .16, .28), .024, "steel")
    s.bar((.8, .16, -.28), (.8, .16, .28), .024, "steel")
    s.box(1.86, .04, .62, (0, .8, 0), "steel2", skip="")
    s.soft(1.82, .09, .58, (0, .84, 0), "#2c4a52", .04)
    for q in (-1, 1):
        s.tube([(-.6, .82, q * .32), (-.58, 1.0, q * .33), (.5, 1.0, q * .33), (.52, .82, q * .32)], .013, "steel", 4, kind="chrome")
    def body(u, v):
        x = -.86 + 1.62 * u
        z = (.5 - v) * 2
        hgt = .2 * math.exp(-((x + .75) / .1) ** 2) + .1 + .1 * math.exp(-((x - .2) / .3) ** 2) + .13 * math.exp(-((x - .66) / .12) ** 2)
        e = abs(z)
        y = .93 + hgt * max(0, 1 - (e / .72) ** 2) if e < .72 else .93 - (e - .72) / .28 * .26
        return (x, y + .008 * math.sin(u * 40), math.copysign(min(e / .72, 1) * .3 + (.03 if e > .8 else 0), z) if e else 0)
    s.grid(body, 14, 8, "#c9c7bb", j=.04)
    s.tube([(.02, .95, .3), (.04, .8, .37), (.06, .66, .38)], .028, "#9a8f80", 6, r1=.02)   # a hand, out from under it
    for k in range(4):
        s.tube([(.045 + k * .012, .66, .385), (.05 + k * .013, .59, .385)], .007, "#9a8f80", 3)
    s.panel(.06, .1, (-.95, .78, .1), "paper", rot=(0, -90, 6))
    s.line((-.9, .92, .1), (-.95, .82, .1), .006, "linen")


@piece(H, "ivStand")
def iv_stand(s, _):
    for a in range(5):
        with s.at(ry=a * 72):
            s.bar((0, .1, 0), (0, .06, .24), .024, "steel2")
            s.ball(.026, (0, .028, .24), "black", n=5, m=3)
    s.tube([(0, .08, 0), (0, 1.86, 0)], .013, "steel", 5, kind="chrome")
    s.cyl(.022, .022, .06, (0, 1.05, 0), "black", 6)
    s.tube([(-.16, 1.8, 0), (-.13, 1.87, 0), (.13, 1.87, 0), (.16, 1.8, 0)], .009, "steel", 4)
    s.soft(.13, .2, .045, (.15, 1.56, 0), "#a9bfc0", .03, kind="chrome")
    s.panel(.08, .09, (.15, 1.67, .026), "white")
    s.soft(.11, .17, .04, (-.15, 1.6, 0), "#5a1512", .03)
    s.cyl(.012, .012, .05, (.15, 1.5, 0), "#a9bfc0", 5)
    s.tube([(.15, 1.5, 0), (.17, 1.2, .05), (.12, .8, .1), (.2, .5, .14), (.26, .38, .1), (.2, .42, .06)], .005, "#a9bfc0", 3)
    s.box(.12, .18, .09, (0, 1.14, .05), "#c5c2b2", skip="")
    s.panel(.08, .04, (0, 1.26, .097), glow("green", .5), kind="glow")


@piece(H, "screen")
def screen(s, _):
    """Three folds of cloth on a frame; a shape behind the middle one."""
    for k, (x0, z0, x1, z1) in enumerate(((-1.2, .04, -.42, -.04), (-.4, -.04, .4, .04), (.42, .04, 1.2, -.03))):
        for x, z in ((x0, z0), (x1, z1)):
            s.bar((x, .1, z), (x, 1.78, z), .024, "steel")
            s.bar((x, .1, z - .05), (x, .1, z + .05), .024, "steel2")
            for q in (-1, 1):
                s.ball(.025, (x, .03, z + q * .045), "black", n=5, m=3)
        s.bar((x0, 1.76, z0), (x1, 1.76, z1), .022, "steel", caps=False)
        s.bar((x0, .34, z0), (x1, .34, z1), .018, "steel", caps=False)
        n = 9
        s.grid(lambda u, v: (x0 + .03 + (x1 - x0 - .06) * u, .36 + 1.38 * v, z0 + (z1 - z0) * u + .022 * math.sin(u * math.pi * 8)), n, 1, "#8fae a4".replace(" ", ""), both=True, j=.05)
    for a, b, w in (((.18, .5), (.3, .9), .05), ((.05, .6), (.16, .95), .04)):
        s.face([(a[0] - w, a[1], .062), (a[0] + w, a[1], .066), (b[0] + w, b[1], .07), (b[0] - w, b[1], .066)], "#4a1712", "flat")


@piece(H, "monitorCart")
def monitor_cart(s, _):
    F.wheel4(s, .4, .32, .045)
    s.box(.46, .04, .38, (0, .09, 0), "steel2", skip="")
    s.bar((0, .13, -.06), (0, .92, -.06), .05, "steel")
    s.box(.46, .03, .36, (0, .5, 0), "steel2", skip="")
    s.box(.3, .12, .24, (0, .53, 0), "#b9b5a4")
    for k in range(3):
        s.cyl(.02, .02, .012, (-.08 + .08 * k, .59, .12), "black", 6, rot=(90, 0, 0))
    s.box(.5, .035, .4, (0, .84, 0), "steel2", skip="")
    s.box(.42, .34, .32, (0, .875, -.02), "#c5c2b2", taper=(.96, .92))
    s.panel(.34, .24, (0, 1.07, .14), "#0b1512", rot=(-3, 0, 0))
    y = 1.08                                                              # a flat line, and one beat
    pts = [(-.15, 0), (-.05, 0), (-.03, .06), (-.01, -.04), (.01, 0), (.15, 0)]
    for a, b in zip(pts, pts[1:]):
        s.line((a[0], y + a[1], .148), (b[0], y + b[1], .148), .009, G["green"], "glow")
    s.panel(.05, .035, (.12, 1.15, .146), glow("red", .9), kind="glow")
    s.tube([(.2, .95, .1), (.27, .7, .14), (.22, .4, .16), (.26, .15, .12)], .008, "black", 3)
    s.lamp(0, 1.05, .3, "green", .6, .5)


@piece(H, "wheelchair")
def wheelchair_(s, _):
    F.wheelchair(s)
    s.soft(.4, .05, .38, (0, .49, .02), "#7a8d94", .02, puff=.02)


@piece(H, "hsCurtain", cast=False)
def hs_curtain(s, _):
    """On a rail beside a bed, at x -.62: hung from the ceiling."""
    x = -.62
    s.tube([(x, 2.5, -1.1), (x, 2.5, 1.1)], .014, "steel", 5)
    for z in (-.7, .7):
        s.line((x, 2.5, z), (x, 3.3, z), .012, "steel2")
    s.grid(lambda u, v: (x + .035 * math.sin(u * 30), .42 + 2.06 * v, -1.05 + 1.05 * u), 15, 2, lambda u, v: jit(C("#8fb0a4"), .06), both=True)
    for k in range(6):
        s.tube([(x, 2.52, -1.0 + k * .19), (x, 2.47, -1.0 + k * .19)], .012, "steel", 3)
    s.face([(x + .04, .7, -.5), (x + .045, .8, -.38), (x + .045, 1.0, -.42), (x + .04, 1.05, -.5), (x + .04, .9, -.56)][::-1], "#5a1c16", "flat")


@piece(H, "hsNurseStation")
def hs_nurse(s, _):
    s.box(2.2, 1.0, .66, (0, .06, 0), "#bdc3bc", skip="b")
    s.box(2.14, .06, .6, (0, 0, 0), "iron2", skip="b")
    for k in range(4):
        s.box(.5, .74, .02, (-.8 + k * .533, .16, .335), "#7f9c95", skip="bk")
    s.box(2.2, .06, .02, (0, .96, .34), "steel2", skip="bk", kind="chrome")
    s.box(2.3, .045, .8, (0, 1.06, 0), "#d2d0c4", skip="")
    s.text("NURSES", .16, (0, .42, .348), "white2")
    y = 1.105
    s.box(.42, .34, .32, (-.62, y, -.12), "#c5c2b2", taper=(.96, .86))
    s.panel(.32, .22, (-.62, y + .18, .03), glow("green", .22), rot=(-5, 0, 0), kind="glow")
    for k in range(3):
        s.panel(.14 + .05 * k, .012, (-.66, y + .24 - k * .045, .036 - k * .003), glow("green", .9), rot=(-5, 0, 0), kind="glow")
    s.box(.4, .025, .15, (-.62, y, .18), "#b5b2a2")
    for k in range(9):                                                    # patients' folders in a rack
        s.box(.02, .24, .18, (.02 + k * .034, y, -.16), jit(C(("mustard", "sage", "cream", "rose")[k % 4]), .06), rot=(0, 0, R.uniform(-5, 5)))
    s.box(.34, .06, .22, (.16, y, -.16), "steel2", skip="b")
    s.box(.2, .07, .2, (.66, y, .0), "red2")                              # the red telephone, off its hook
    s.tube([(.52, y + .03, .2), (.62, y + .03, .26), (.72, y + .03, .28)], .022, "red2", 5, caps=True)
    s.tube([(.66, y + .03, .1), (.62, y + .015, .17), (.55, y + .02, .2)], .008, "black", 3)
    s.papers(4, .5, .24, y + .003)
    F.cup(s, .95, y, -.1, "teal")


@piece(H, "hsVending")
def hs_vending(s, _):
    """Still lit, still humming: nothing left but the one row."""
    c = C("#8a2a26")
    s.box(1.0, 1.82, .74, (0, .03, -.03), c, skip="b")
    s.box(.94, .04, .66, (0, 0, -.03), "black", skip="b")
    s.box(.68, 1.32, .02, (-.12, .42, .345), "steel2", skip="bk")
    s.panel(.62, 1.26, (-.12, 1.05, .357), glow("fridge", .2), kind="glow")
    for r in range(5):
        y = .5 + r * .24
        s.box(.6, .015, .03, (-.12, y, .37), "steel", skip="b")
        for k in range(5):
            if R.random() < (.35 if r != 2 else .9):
                s.box(.085, .15, .03, (-.36 + k * .12, y + .015, .368), mix(jit(C(R.choice(("mustard", "red", "blue", "green", "orange"))), .1), G["fridge"], .2), skip="bk", kind="glow")
    s.box(.2, .3, .02, (.35, 1.05, .345), "steel2", skip="bk")
    for r in range(4):
        for k in range(3):
            s.panel(.035, .035, (.3 + k * .05, 1.13 + r * .05, .358), "white2")
    s.panel(.13, .04, (.35, 1.09, .358), glow("red", .8), kind="glow")
    s.box(.6, .16, .03, (-.12, .18, .345), "black", skip="bk")
    s.panel(.9, .16, (0, 1.76, .342), glow("window", .75), kind="glow")
    s.text("SNACKS", .1, (0, 1.71, .346), "red2")
    s.lamp(0, 1.1, .6, "cool", 1.2, 1.0)


@piece(H, "hsCabinet")
def hs_cabinet(s, _):
    """The drugs cupboard: glass in one door gone, somebody's been in it."""
    c = C("#c9cec8")
    s.box(1.0, .72, .48, (0, .04, 0), c, skip="b")
    F.fronts(s, .96, .08, .72, .24, 2, 2, c, "steel2", open_=(1, 0, .14))
    s.box(.98, 1.1, .03, (0, .76, -.225), mul(c, .8), skip="b")
    for q in (-1, 1):
        s.box(.03, 1.1, .46, (q * .485, .76, 0), c, skip="b")
    s.box(1.02, .05, .5, (0, 1.85, 0), c, skip="")
    for y in (.76, 1.12, 1.48):
        s.box(.94, .015, .4, (0, y, -.02), "steel2", skip="k")
        for k in range(8):
            if R.random() < .7:
                x = -.4 + k * .113
                if R.random() < .5:
                    s.lathe((x, y + .015, R.uniform(-.1, .1)), [(.035, 0), (.035, .1), (.02, .12), (.024, .15)], R.choice(("#7a4a1c", "white2", "#6d8a8c")), 6)
                else:
                    s.box(.08, R.uniform(.07, .14), .1, (x, y + .015, R.uniform(-.08, .08)), jit(C(R.choice(("white", "teal", "cream", "rose"))), .08))
    for q, a in ((-1, 0), (1, 38)):                                        # its doors: frames, a gleam of glass in one
        with s.at(q * .48, .78, .235, ry=q * a):
            for y in (0, 1.02):
                s.box(.46, .04, .02, (-q * .24, y, 0), c, skip="")
            for x in (.02, .46):
                s.box(.035, 1.06, .02, (-q * x, 0, 0), c, skip="")
            if q < 0:
                s.leaf([(.08, .06, .004), (.18, .06, .004), (.4, 1.0, .004), (.3, 1.0, .004)], "#8ea3a6", "flat", both=False)
            else:
                for p in ([(-.04, .05), (-.2, .05), (-.04, .3)], [(-.44, 1.0), (-.26, 1.0), (-.44, .66)]):
                    s.leaf([(x, y, .004) for x, y in p], "#8ea3a6", "flat")
    s.box(.2, .06, .012, (0, 1.86, .252), "red2", skip="k")


run()
