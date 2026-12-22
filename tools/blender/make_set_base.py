"""Midnight Shift: the Home Base's bays (Blender 5.3; set_kit.py), as pieces: a shell (in use, or a ruin), and for each
station what every level brings (level 3 stands on 1 and 2). render/factoryProps.js puts them together and keeps what
blinks, swings or burns. Metres, the bay's middle at 0, its front +z; the pad's top at .2.

  python make_set_base.py     -> public/models/props/pack-base.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import set_kit  # noqa: E402
from set_kit import C, R, glow, jit, mix, mul, piece  # noqa: E402

_run = set_kit.run
set_kit.run = lambda *a: None          # the furniture of the other sets, to stand in these bays
import make_set_halls as HL  # noqa: E402
import make_set_home as HM  # noqa: E402
import make_set_shops as SH  # noqa: E402
set_kit.run = _run
set_kit.PIECES.clear()
import set_furniture as F  # noqa: E402

A = "base"
TAU = math.tau
W, D = 19.3, 12.8                      # a bay of 3 x 2 spaces, a little in from its edges
WW = 45.0                              # the Dormitory's, seven wide
ZB, ZF = -D / 2, D / 2
Y = .2


def put(s, fn, x, z, ry=0, y=Y, k=1.3):
    with s.at(x, y, z, ry, s=k):
        fn(s, None)


def seat(s, at, ry, col, seat=None, k=1.4):
    with s.at(*at, s=k):
        s.chair((0, 0, 0), ry, col, **({"seat": seat} if seat else {}))


def tin(s, w, h, c, m=None, ragged=0):
    """Corrugated sheet along x from 0, on z = 0, both sides."""
    m = m or max(3, round(w / .32))
    e = w / m / 2
    for q in range(m):
        x = w * q / m
        hh = h - R.uniform(0, ragged)
        for x0, x1, z0, z1 in ((x, x + e, 0, .08), (x + e, x + 2 * e, .08, 0)):
            cc = jit(c, .05)
            s.face([(x0, 0, z0), (x1, 0, z1), (x1, hh, z1), (x0, hh, z0)], cc)
    s.face([(w, 0, -.01), (0, 0, -.01), (0, h - ragged, -.01), (w, h - ragged, -.01)], mul(c, .6))


def ibeam(s, x, z, h, y=Y, c="steel2"):
    s.box(.34, h, .07, (x, y, z - .15), c, skip="bt")
    s.box(.34, h, .07, (x, y, z + .15), c, skip="bt")
    s.box(.08, h, .24, (x, y, z), mul(C(c), .8), skip="btkf")


def truss(s, x0, x1, y, z, c="steel2"):
    s.bar((x0, y, z), (x1, y, z), .12, c)
    s.bar((x0, y + .6, z), (x1, y + .6, z), .12, c)
    n = round((x1 - x0) / 1.2)
    for k in range(n):
        a, b = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n
        s.line((a, y + (0 if k % 2 else .6), z), (b, y + (.6 if k % 2 else 0), z), .07, mul(C(c), .85))


def slab(s, w, ruin):
    n, m = round(w / 3.2), 3
    for i in range(n):
        for j in range(m):
            x0, x1 = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            z0, z1 = ZB + D * j / m, ZB + D * (j + 1) / m
            s.face([(x0, Y, z1), (x1, Y, z1), (x1, Y, z0), (x0, Y, z0)], jit(C("#5b5852" if not ruin else "#4b4843"), .09))
    for a, b in (((-w / 2, ZF), (w / 2, ZF)), ((w / 2, ZF), (w / 2, ZB)), ((w / 2, ZB), (-w / 2, ZB)), ((-w / 2, ZB), (-w / 2, ZF))):
        s.face([(a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], Y, b[1]), (a[0], Y, a[1])], "#3c3a36")
    for i in range(1, n):
        s.panel(.035, D, (-w / 2 + w * i / n, Y + .004, 0), "black", rot=(-90, 0, 0))
    for _ in range(round(w / 5)):
        s.splat(R.uniform(.5, 1.2), R.uniform(.3, .7), (R.uniform(-.4, .4) * w, Y + .008, R.uniform(-3, 4)), "#2b2925", 10, .35)
    if not ruin:                                                          # the hazard line along the front
        k = round(w / .8)
        for i in range(k):
            x = -w / 2 + w * i / k
            if R.random() < .9:
                s.face([(x, Y + .006, ZF - .05), (x + w / k * .5, Y + .006, ZF - .05), (x + w / k * .8, Y + .006, ZF - .3), (x + w / k * .3, Y + .006, ZF - .3)], jit(C("mustard"), .1))


def shell(s, w):
    slab(s, w, False)
    n = round(w / 4.8)
    pw = (w - .7) / n
    for i in range(n):                                                    # sheet over a brick footing, a pier between
        x = -w / 2 + .35 + pw * i
        s.box(pw, .9, .26, (x + pw / 2, Y, ZB + .24), jit(C("brick"), .07), skip="blr")
        for q in range(3):
            s.panel(pw, .02, (x + pw / 2, Y + .24 + q * .22, ZB + .372), "#3a241c")
        with s.at(x, Y + .9, ZB + .2):
            tin(s, pw, 3.1, C(("steel2", "#5d6a66", "#6f6a60")[i % 3]))
        # A long window up in the sheets, wired glass, a pane out.
        for k in range(4):
            gl = (i * 4 + k) % 7
            s.panel(pw / 5.4, .7, (x + pw * (.22 + k * .187), Y + 3.2, ZB + .3), "#0b0d0f" if gl == 3 else mix(C("glass2"), C("#7d8f8c"), .3 + .1 * (gl % 3)))
        s.box(pw * .82, .08, .1, (x + pw / 2, Y + 2.8, ZB + .27), "iron2", skip="k")
        s.box(pw * .82, .08, .1, (x + pw / 2, Y + 3.54, ZB + .27), "iron2", skip="k")
    for i in range(n + 1):
        x = max(-w / 2 + .2, min(w / 2 - .2, -w / 2 + .35 + pw * i))
        ibeam(s, x, ZB + .42, 3.5 if abs(x) < 5.3 else 5.0)                # (stopping under the name)
    for q in (-1, 1):                                                     # side partitions, half the depth
        with s.at(q * (w / 2 - .12), Y, ZB + .4 if q < 0 else ZB + 6.2, ry=-90 if q < 0 else 90):
            tin(s, 5.8, 2.6, C("#6a6458"))
        s.box(.16, .12, 5.8, (q * (w / 2 - .12), Y + 2.6, ZB + 3.3), "steel2")
        ibeam(s, q * (w / 2 - .2), ZB + 6.2, 2.9)
    truss(s, -w / 2 + .2, w / 2 - .2, 5.0, ZB + .42)
    s.tube([(-w / 2 + .5, 4.3, ZB + .5), (w / 2 - .5, 4.3, ZB + .5)], .05, "rust", 5)     # pipe, conduit, a fuse box
    s.box(.6, .85, .22, (-w / 2 + 1.1, Y + 1.2, ZB + .5), "#5d6a66", skip="k")
    s.tube([(-w / 2 + 1.1, Y + 2.05, ZB + .5), (-w / 2 + 1.1, 4.3, ZB + .5)], .03, "iron2", 4)
    s.box(10.3, 1.7, .12, (0, 3.75, ZB + .7 - .32), "#1a1816")              # behind the name
    for q in (-1, 1):
        s.box(.1, 1.9, .16, (q * 5.15, 3.65, ZB + .4), "steel2")
    for x, z in ((-w / 2 + .3, ZF - .4), (w / 2 - .4, 1.2)):
        s.weeds(x, z, Y, 3, .3)


@piece(A, "bsBay", limit=3500)
def bay(s, _):
    shell(s, W)


@piece(A, "bsBayWide", limit=6000)
def bay_wide(s, _):
    shell(s, WW)


def ruin(s, w):
    slab(s, w, True)
    n = round(w / 3.2)
    pw = w / n
    for i in range(n):
        x = -w / 2 + pw * i
        if R.random() < .85:                                              # what's left of the footing
            s.box(pw - R.uniform(0, .5), R.uniform(.4, .95), .3, (x + pw / 2, Y, ZB + .24), jit(C("brick"), .1), skip="b", taper=(R.uniform(.75, 1), 1))
        if R.random() < .62:
            with s.at(x + .1, Y + .4, ZB + .25, rz=R.uniform(-5, 5), rx=R.uniform(-6, 3)):
                tin(s, pw - .3, R.uniform(1.7, 3.4), C(R.choice(("rust", "rust2", "#6a5a4c"))), ragged=.5)
        else:                                                             # a sheet come down
            with s.at(x + .2, Y + .1, ZB + R.uniform(1.6, 3), ry=R.uniform(-30, 30), rx=84):
                tin(s, pw - .5, 2.4, C(R.choice(("rust", "rust2"))), ragged=.3)
    for q in (-1, 1):
        ibeam(s, q * (w / 2 - .25), ZB + .42, 5 if q < 0 else 2.2, c="rust")
    s.bar((-w / 2 + .3, 5.1, ZB + .5), (w / 2 - 2, .55, ZB + 3.0), .32, "rust")  # the gantry, down at one end
    s.bar((-w / 2 + .3, 5.5, ZB + .5), (w / 2 - 1.6, .95, ZB + 3.1), .1, "rust2")
    for i in range(round(w * .7)):                                        # rubble
        x, z = R.gauss(.1, .22) * w, R.uniform(-4, 3.5)
        x = max(-w / 2 + .8, min(w / 2 - .8, x))
        s.rock(R.uniform(.22, .7), (x, Y + .05, z), R.choice(("#5b5852", "#6b665d", "brick")), (1.3, .7, 1))
    for i in range(9):
        s.box(.42, .16, .2, (R.uniform(-.42, .42) * w, Y, R.uniform(-3, 4.6)), jit(C("brick"), .14), rot=(0, R.uniform(0, 180), 0), skip="b")
    for i in range(4):
        x, z, a = R.uniform(-.35, .35) * w, R.uniform(-3, 3), R.uniform(0, TAU)
        s.tube([(x, Y + .2, z), (x + math.cos(a) * .9, Y + .7, z + math.sin(a) * .7), (x + math.cos(a) * 1.4, Y + 1.5, z + math.sin(a) * .8)], .03, "rust", 3)
    s.lathe((w * .3, Y + .32, 2.5), [(.32, 0), (.32, .4), (.34, .43), (.32, .46), (.32, .95), (0, .95)], "rust", 9)
    for q in (-1, 1):                                                     # taped off
        s.bar((q * w * .36, Y, ZF - .4), (q * w * .36 + q * .1, Y + 1.15, ZF - .45), .1, "pine2")
    for a, b in ((-w * .36, 0), (0, w * .36)):
        s.leaf([(a, Y + (.95 if a else .7), ZF - .42), (b, Y + (.95 if b else .7), ZF - .42), (b, Y + (1.06 if b else .82), ZF - .42), (a, Y + (1.06 if a else .82), ZF - .42)], "yellow")
    for i in range(round(w / 1.6)):
        s.weeds(R.uniform(-.47, .47) * w, R.choice((R.uniform(-5, 4), ZF - .3)), Y, 5, .6)
    s.fern((-w * .4, Y, -2.5), .7, 5)


@piece(A, "bsRuinA", "bsRuinB", limit=3000)
def ruin_ab(s, _):
    ruin(s, W)


@piece(A, "bsRuinWide", limit=5000)
def ruin_wide(s, _):
    ruin(s, WW)


@piece(A, "bsLamp")
def lamp(s, _):
    """A work lamp under the gantry: its bulb (live) at 0, facing down."""
    s.lathe((0, .02, 0), [(.42, 0), (.36, .12), (.14, .26), (.09, .4)], "#2f4a3c", 9)
    s.tube([(0, .4, 0), (0, .62, -.25), (0, .62, -.5)], .03, "iron2", 4)


@piece(A, "bsScorch", cast=False)
def scorch(s, _):
    s.splat(5.4, 3.0, (0, Y + .012, .3), "#1c1916", 16, .3)
    s.splat(3.2, 1.8, (.3, Y + .016, .2), "#100e0c", 14, .35)
    for _ in range(9):
        s.box(R.uniform(.4, 1.4), .1, .14, (R.uniform(-3.5, 3.5), Y + .02, R.uniform(-1.6, 2)), "#15120f", rot=(0, R.uniform(0, 180), R.uniform(-5, 5)), skip="b")
    s.shards(10, 3, 2, Y + .02)


def stripe(s, col, w=W):
    """The station's colour, along its wall."""
    c = C(col)
    s.box(w * .94, .3, .06, (0, Y + 2.3, ZB + .6 - .24), c, skip="klr")
    for q in range(5):
        s.box(w * .012, .3, .062, (-w * .42 + q * w * .2 + R.uniform(-.4, .4), Y + 2.3, ZB + .36), mul(c, .5), skip="klr")


# -- shared odds and ends ----------------------------------------------------------------------------------------------
def bench(s, w=4.0, d=1.2, col="oak2"):
    """A workbench, standing on 0, its back to -z."""
    for k in range(4):
        s.box(w, .1, d / 4 - .015, (0, .92, -d / 2 + d * (k + .5) / 4), jit(C(col), .1))
    for q in (-1, 1):
        for z in (-d / 2 + .1, d / 2 - .1):
            s.box(.14, .92, .14, (q * (w / 2 - .12), 0, z), col, skip="bt")
    s.box(w - .3, .06, d - .2, (0, .25, 0), mul(C(col), .8))


def drum(s, x, z, col, y=Y, r=.31, h=.92):
    s.lathe((x, y, z), [(r, 0), (r, h * .32), (r * 1.07, h * .35), (r, h * .38), (r, h * .66), (r * 1.07, h * .69), (r, h * .72), (r, h), (r * .9, h), (r * .88, h * .96)], col, 10)


def monitor(s, x, y, z):
    """A desk monitor: its screen (live) goes at z + .4."""
    s.box(1.0, .85, .72, (x, y, z), "#3a3c3a")
    s.box(.7, .6, .3, (x, y + .12, z - .48), "#2b2d2c")
    s.panel(.88, .66, (x, y + .46, z + .364), "#0a1210")
    s.box(.86, .05, .32, (x, y, z + .7), "#4a4c48", rot=(6, 0, 0))


def rifle(s, x, y, z, k, rz=7):
    with s.at(x, y, z, rz=rz):
        w, m = ("walnut", "black") if k % 2 else ("oak2", "iron2")
        s.box(.13, .42, .07, (0, 0, 0), w, taper=(.6, 1), skip="b")
        s.box(.08, .4, .07, (.0, .42, 0), m)
        s.box(.06, .32, .06, (.0, .8, 0), w)
        s.bar((0, .8, .0), (0, 1.36, 0), .035, m)


def ammo(s, x, y, z, ry=0, open_=False):
    with s.at(x, y, z, ry):
        s.box(1.1, .55, .7, (0, 0, 0), "#4d5a3a", skip="b")
        for q in (-1, 1):
            s.box(.08, .57, .74, (q * .42, 0, 0), "#3a452c", skip="b")
        s.text("7.62", .16, (0, .22, .375), "mustard", fit=.6)
        if open_:
            s.box(1.1, .06, .7, (0, .62, -.45), "#4d5a3a", rot=(-70, 0, 0))
            for k in range(6):
                s.box(.12, .08, .5, (-.4 + k * .16, .52, 0), "brass", skip="b")


def sandbags(s, pts, rows):
    """A wall of them through (x, z) points."""
    for r in range(rows):
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            L = math.hypot(x1 - x0, z1 - z0)
            n = max(1, round(L / .85))
            a = math.degrees(math.atan2(-(z1 - z0), x1 - x0))
            for k in range(n):
                t = (k + .5 + (.5 if r % 2 else 0)) / n
                if t > 1:
                    continue
                s.soft(.88, .3, .5, (x0 + (x1 - x0) * t, Y + r * .27, z0 + (z1 - z0) * t), jit(C(("#8a7a58", "#7d6f50", "#94845f")[(k + r) % 3]), .06), .1, rot=(0, a + R.uniform(-5, 5), 0))


def locker(s, x, z, n, col="#5d6a66", open_=None):
    for k in range(n):
        xx = x + k * .62
        s.box(.6, 2.1, .6, (xx, Y, z), jit(C(col), .06), skip="b")
        if k == open_:
            s.panel(.52, 1.95, (xx, Y + 1.05, z + .302), "black")
            s.box(.5, 1.95, .04, (xx - .28, Y + .08, z + .56), jit(C(col), .06), rot=(0, 78, 0))
            continue
        s.panel(.52, 1.98, (xx, Y + 1.05, z + .304), mul(C(col), 1.12))
        for q in range(3):
            s.panel(.3, .035, (xx, Y + 1.7 + q * .09, z + .309), "black")
        s.box(.05, .14, .03, (xx + .18, Y + 1.0, z + .31), "iron2", skip="k")


# -- the Mechanic Shop ------------------------------------------------------------------------------------------------------
@piece(A, "bsShop1", limit=3500)
def shop1(s, _):
    stripe(s, "#d8982c")
    with s.at(-5.4, Y, ZB + 1.45, s=1.1):                                    # the bench: a vice, a job half done
        bench(s, 4.4)
        s.box(.2, .3, .34, (-1.6, 1.02, .4), "blue")
        s.box(.5, .14, .12, (-1.6, 1.3, .45), "steel")
        s.lathe((.9, 1.02, 0), [(.3, 0), (.3, .14), (.12, .16), (.12, .3)], "steel2", 9)
        s.box(.5, .3, .3, (1.7, 1.02, -.1), "red2")
        s.box(4.4, 1.5, .06, (0, 1.4, -.66), "#4c4438")
        for k in range(11):                                                 # tools on their nails, one outline with none
            x, h = -2 + k * .4, (.5, .7, .4, .62, .85, .5)[k % 6]
            if k == 7:
                s.panel(.12, .6, (x, 2.2, -.625), "#7a705c")
                continue
            s.box(.05, h, .04, (x, 2.55 - h, -.6), ("steel", "steel2", "oak")[k % 3], skip="k")
            s.box((.2, .12, .26)[k % 3], .12, .06, (x, 2.5, -.59), "steel" if k % 3 else "iron2", skip="k")
        s.crate((-1.2, .3, 0), .5, .4)
    for k in range(4):
        s.tyre((6.8 + .06 * (k % 2), Y + .14 + k * .26, 3.0), (0, 1, 0), .46, .26, 11)
    s.tyre((5.9, Y + .46, 3.4), (.35, .2, 1), .46, .26, 11)
    for q in (-1, 1):                                                     # an engine on the hoist
        s.bar((1.2, Y, -2.6 + q * .9), (1.2, Y + 3.2, -2.6), .1, "mustard")
        s.bar((3.2, Y, -2.6 + q * .9), (3.2, Y + 3.2, -2.6), .1, "mustard")
    s.bar((1.0, Y + 3.2, -2.6), (3.4, Y + 3.2, -2.6), .14, "mustard")
    s.line((2.2, Y + 3.2, -2.6), (2.2, Y + 1.7, -2.6), .05, "steel")
    s.box(.9, .7, .6, (2.2, Y + .85, -2.6), "#4e5250", taper=(.8, .9))
    s.box(.7, .2, .7, (2.2, Y + 1.5, -2.6), "red2")
    for q in range(4):
        s.tube([(1.85 + q * .22, Y + 1.35, -2.3), (1.85 + q * .22, Y + 1.2, -2.05), (2.0 + q * .16, Y + .9, -2.0)], .05, "rust", 5)
    s.splat(.7, .5, (2.2, Y + .014, -2.5), "#15120f", 10, .3)
    drum(s, -8.6, -4.6, "blue")
    drum(s, -8.5, -3.7, "rust")
    s.box(.7, .5, .4, (-2.4, Y, -4.9), "red", rot=(0, 15, 0))


@piece(A, "bsShop2", limit=2600)
def shop2(s, _):
    for z in (-.4, 3.0):                                                  # the two-post lift, a car up on it
        s.box(.4, 3.4, .34, (1.0, Y, z), "mustard", skip="b")
        s.box(.8, .08, .7, (1.0, Y, z), "iron2", skip="b")
    for q in (-1, 1):
        s.box(2.6, .14, .2, (1.0, Y + 1.36, 1.3 + q * .75), "iron2")
        s.box(.2, .16, 1.0, (1.0, Y + 1.34, 1.3 + q * 1.2), "mustard")
    with s.at(1.0, Y + 1.3, 1.3, ry=0):
        s.car("#3f6480", "stripped", rust=.12, wheels=False)
    s.box(.9, .24, .7, (1.6, Y, 1.4), "iron2")                            # what drips from it
    s.box(1.5, .1, .55, (-1.5, Y + .06, .9), "red2", rot=(0, 24, 0))        # a creeper


@piece(A, "bsShop3", limit=1800)
def shop3(s, _):
    with s.at(-8.3, Y, 1.0, ry=90, s=1.15):                               # the chest: nine drawers, one out
        s.box(1.3, 1.3, .6, (0, .14, 0), "red", skip="b")
        F.fronts(s, 1.26, .2, 1.4, .3, 5, 2, C("red2"), "steel", open_=(3, 1, .2))
        s.box(1.0, .4, .45, (0, 1.44, 0), "red2")
    for x, c in ((-8.0, "#3d6b45"), (-7.55, "#8c2f28")):                    # bottles for the torch
        s.lathe((x, Y, ZB + 1.4), [(.18, 0), (.18, 1.25), (.09, 1.42), (.06, 1.55)], c, 8)
    s.tube([(-7.9, Y + 1.5, ZB + 1.4), (-7.0, Y + .5, ZB + 2.3), (-6.0, Y + 1.15, ZB + 1.8)], .025, "red2", 4)
    s.box(1.8, 1.9, .05, (-5.2, Y + .0, ZB + 3.6), "#3a5a44", rot=(0, 14, 0))    # a welder's curtain
    locker(s, 4.4, ZB + 1.0, 4, "#7a3a2c", 2)
    s.box(1.6, 1.1, 1.0, (8.0, Y, -4.9), "#5d6a66")                        # the compressor
    s.lathe((8.0, Y + 1.5, -4.9), [(.0, -.3), (.34, -.3), (.34, .3), (0, .3)], "steel2", 9)


@piece(A, "bsShop4", limit=2600)
def shop4(s, _):
    with s.at(-4.2, Y, 3.7, ry=6):
        s.car("#8c2a26", "parked", rust=0)
    with s.at(7.6, Y, -.6, ry=-90, s=1.1):
        bench(s, 3.0)
        s.lathe((0, 1.02, 0), [(.3, 0), (.3, .1), (.1, .15), (.1, 1.0), (.3, 1.02), (.3, 1.3), (.1, 1.4)], "sage", 8)
        for k in range(5):
            s.box(.3, .24, .3, (-1.2 + k * .32, .32, .1), ("blue", "red2", "mustard")[k % 3])
    s.rope((-9, 4.6, -.4), (-1, 4.6, -.4), .5, .03, "orange", 6)


# -- the Sanctuary ----------------------------------------------------------------------------------------------------------
def leadlight(s, x, w, h, cols, y=Y + 1.0):
    """A pointed window, lit from behind, in the back wall."""
    z = ZB + .52
    s.box(w + .4, .18, .3, (x, y - .18, z), "stone", skip="k")
    n, m = 4, 5
    top = lambda u: h * (.72 + .28 * (1 - abs(u * 2 - 1)))
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        for j in range(m):
            v0, v1 = j / m, (j + 1) / m
            p = [(x + (u0 - .5) * w + .03, y + top(u0) * v0 + .03, z), (x + (u1 - .5) * w - .03, y + top(u1) * v0 + .03, z), (x + (u1 - .5) * w - .03, y + top(u1) * v1 - .03, z), (x + (u0 - .5) * w + .03, y + top(u0) * v1 - .03, z)]
            s.face(p, glow(cols[(i * 2 + j * 3) % len(cols)], R.uniform(.35, .7)), "glow")
    s.face([(x - w / 2 - .08, y, z - .02), (x + w / 2 + .08, y, z - .02), (x + w / 2 + .08, y + h * .72, z - .02), (x, y + h * 1.03, z - .02), (x - w / 2 - .08, y + h * .72, z - .02)], "black")
    for q in (-1, 1):
        s.box(.2, h * .72, .24, (x + q * (w / 2 + .1), y, z), "stone", skip="bk")
        s.bar((x + q * (w / 2 + .1), y + h * .72, z), (x, y + h * 1.06, z), .22, "stone")


@piece(A, "bsSanctuary1", limit=4000)
def sanct1(s, _):
    stripe(s, "#d8c890")
    s.box(5.6, .22, 3.2, (0, Y, -4.6), "stone2", skip="b")                  # a step up
    put(s, HL.ch_altar, 0, -4.7, y=Y + .22, k=1.5)
    s.box(.22, 2.9, .16, (0, Y + 1.1, ZB + .62), "oak2")                    # two timbers, for now
    s.box(1.6, .22, .18, (0, Y + 2.9, ZB + .64), "oak2")
    s.rope((-.12, Y + 3.0, ZB + .76), (.12, Y + 3.05, ZB + .76), .06, .04, "rope", 3)
    s.panel(2.0, 6.4, (0, Y + .012, 1.2), "wine", rot=(-90, 0, 0))
    for q in (-1, 1):
        for x in (2.6, 5.0):
            put(s, HL.ch_pew, q * x, 1.3, 180, k=1.45)
        s.candle((q * 1.9, Y + .22, -3.4), .5, .07)
        s.candle((q * 2.15, Y + .22, -3.6), .3, .07)


@piece(A, "bsSanctuary2", limit=4000)
def sanct2(s, _):
    leadlight(s, 0, 2.8, 2.7, ("violet", "blue", "amber", "red", "cyan"))
    for q in (-1, 1):
        for x in (2.6, 5.0):
            put(s, HL.ch_pew, q * x, 4.4, 180, k=1.45)
        put(s, HL.ch_candlestand, q * 3.3, -4.2, k=1.4)


@piece(A, "bsSanctuary3", limit=4500)
def sanct3(s, _):
    put(s, HL.ch_candlerack, -6.4, -4.4, 20, k=1.5)
    put(s, HL.ch_statue, 6.4, -4.6, -14, k=1.5)
    put(s, HL.ch_lectern, 2.7, -2.4, 180, k=1.4)
    put(s, HL.ch_hymnals, -7.9, .8, 90, k=1.4)


@piece(A, "bsSanctuary4", limit=4500)
def sanct4(s, _):
    leadlight(s, -5.6, 1.8, 2.3, ("red", "amber", "magenta"))
    leadlight(s, 5.6, 1.8, 2.3, ("cyan", "blue", "green"))
    put(s, HL.ch_font, -4.2, -1.8, k=1.6)
    put(s, HL.ch_statue, -8.0, -3.0, 40, k=1.4)
    for q in (-1, 1):                                                     # banners
        s.leaf([(q * 8.0 - .6, 4.8, ZB + .8), (q * 8.0 + .6, 4.8, ZB + .8), (q * 8.0 + .6, 2.4, ZB + .85), (q * 8.0, 2.0, ZB + .85), (q * 8.0 - .6, 2.4, ZB + .85)], "wine")
        s.box(.08, .9, .02, (q * 8.0, 3.2, ZB + .87), "brass")
        s.box(.5, .08, .02, (q * 8.0, 3.7, ZB + .87), "brass")


# -- the Apothecary ---------------------------------------------------------------------------------------------------------
def jarshelf(s, x):
    with s.at(x, Y, ZB + 1.0, s=1.0):
        F.shelfcase(s, 3.4, 3.0, .6, 5, "walnut")
        for lv in range(4):
            y = .13 + lv * .58 + .03
            for k in range(9):
                if R.random() < .16:
                    continue
                xx, r, h = -1.45 + k * .36, R.uniform(.09, .14), R.uniform(.22, .4)
                g = R.random() < .2
                c = ("green", "amber", "cyan", "violet", "red")[(k + lv) % 5]
                s.lathe((xx, y, .06), [(r, 0), (r, h * .75), (r * .5, h * .88), (r * .55, h)], glow(c, .35) if g else jit(C(("#6d8a4e", "#8a5a2c", "#547f86", "#6d4a72", "#8c3a30", "white2")[(k * 2 + lv) % 6]), .12), 6, kind="glow" if g else None)


@piece(A, "bsApothecary1", limit=5000)
def apo1(s, _):
    stripe(s, "#57b873")
    jarshelf(s, -5.2)
    jarshelf(s, -1.2)
    with s.at(3.86, Y, 1.93):                                             # the still: a copper pot over a flame (brew live at 1.42)
        s.lathe((0, .0, 0), [(.7, 0), (.72, .24), (.6, .26)], "brick", 10)
        s.lathe((0, .28, 0), [(.5, 0), (.86, .24), (.95, .6), (.86, .92), (.8, .95), (.74, .92), (.7, .6)], "brass2", 14)
        for k in range(5):
            s.ball(.12, (math.cos(k * 1.3) * .5, .26, math.sin(k * 1.3) * .5), glow("ember", 1), n=5, m=3, kind="glow")
        s.lathe((1.7, .0, 0), [(.34, 0), (.34, 1.3), (.2, 1.5), (.1, 1.9)], "brass", 10)
        s.tube([(1.7, 1.85, 0), (1.5, 2.3, 0), (.9, 2.2, 0), (.6, 1.25, 0)], .06, "brass", 6)
        s.tube([(1.7 + .42 * math.cos(k * .9), .3 + k * .07, .42 * math.sin(k * .9)) for k in range(15)], .035, "brass2", 4)
    with s.at(-3.9, Y, 2.5, s=1.15):                                       # the mixing table
        bench(s, 3.4, 1.3, "walnut2")
        s.lathe((-1.1, 1.02, 0), [(.12, 0), (.2, .16), (.18, .16), (.1, .04)], "stone", 8)
        s.bar((-1.15, 1.1, 0), (-.9, 1.4, .06), .05, "stone2")
        for k in range(7):
            HL.jar(s, -.5 + k * .24, 1.02, -.35 + .1 * (k % 2), .07, .2, ("#7d8a4e", "#8c3a30", "#547f86")[k % 3])
        HL.openbook(s, .5, 1.02, .2, 12, 1.4)
        HL.skull(s, 1.4, 1.02, .1, 1.2, -20)
        s.candle((1.1, 1.02, -.3), .2, .035)


@piece(A, "bsApothecary2", limit=3500)
def apo2(s, _):
    s.rope((-8.8, 4.1, -3.2), (8.8, 4.1, -3.2), .35, .03, "rope", 8)         # herbs hung to dry, one root with a face
    for k in range(13):
        x = -8 + k * 1.33
        y = 4.1 - .35 * (1 - (x / 8.8) ** 2)
        for q in range(4):
            s.bough((x, y, -3.2), 90 * q + R.uniform(-20, 20), R.uniform(.5, .8), 1.5, ("fern2", "#8a7a3a", "#6d4a72", "sage")[k % 4], both=False)
    put(s, HL.hs_cabinet, 8.2, -2.0, -90, k=1.5)
    drum(s, 6.6, 4.4, "#3d6b45")
    s.bag(7.6, 4.6, Y, .5)


@piece(A, "bsApothecary3", limit=4500)
def apo3(s, _):
    jarshelf(s, 2.8)
    jarshelf(s, 6.6)
    with s.at(.2, Y, -1.2, s=1.1):                                        # glassware, running
        bench(s, 3.6, 1.1, "steel2")
        for x, c, r in ((-1.3, "green", .2), (-.4, "violet", .16), (.5, "cyan", .22), (1.35, "amber", .15)):
            s.lathe((x, 1.16, 0), [(.04, 0), (r, r * .7), (r * .8, r * 1.5), (.05, r * 2), (.05, r * 2 + .22)], glow(c, .45), 8, kind="glow")
            s.lathe((x, 1.02, 0), [(r * .7, 0), (r * .7, .03)], "iron2", 7)
        s.tube([(-1.3, 1.8, 0), (-.9, 2.0, 0), (-.4, 1.75, 0), (0, 2.0, 0), (.5, 1.85, 0), (1, 2.0, 0), (1.35, 1.7, 0)], .025, "white2", 4)


@piece(A, "bsApothecary4", limit=3500)
def apo4(s, _):
    with s.at(-7.4, Y, 3.0):                                              # a cauldron on chains, something in it
        for k in range(3):
            a = TAU * k / 3 + .3
            s.bar((math.cos(a) * 1.1, 0, math.sin(a) * 1.1), (0, 2.6, 0), .09, "oak2")
        s.line((0, 2.5, 0), (0, 1.5, 0), .05, "iron2")
        s.lathe((0, .5, 0), [(.2, 0), (.66, .3), (.7, .65), (.58, .9), (.66, .95), (.55, .92), (.55, .8)], "black", 12)
        s.lathe((0, 1.28, 0), [(.56, 0), (0, .02)], glow("green", .7), 12, kind="glow")
        s.bar((.2, 1.2, .1), (.7, 1.9, .2), .05, "bone")
        for k in range(5):
            s.ball(.15, (math.cos(k * 1.26) * .3, .05, math.sin(k * 1.26) * .3), glow("ember", .9), n=5, m=3, kind="glow")
        s.lamp(0, 1.6, .5, "green", 1, 2.5)
    put(s, HL.cu_shelf, -8.4, -1.6, 90, k=1.4)
    s.splat(1.2, 1.2, (.2, Y + .014, 3.6), "#3a2a3c", 14, .1)


# -- the Library -------------------------------------------------------------------------------------------------------------
@piece(A, "bsLibrary1", limit=7000)
def lib1(s, _):
    stripe(s, "#b98a50")
    for k in range(4):
        put(s, (HL.lb_a, HL.lb_b)[k % 2], -2.7 + k * 1.75, ZB + 1.2, k=1.5)
    s.panel(6.4, 3.6, (0, Y + .012, 3.3), "wine", rot=(-90, 0, 0))
    s.panel(5.8, 3.0, (0, Y + .016, 3.3), "navy", rot=(-90, 0, 0))
    with s.at(0, Y, 3.6, s=1.3):                                          # the reading table (its top 1.22 up, a tome to come at -.6)
        F.table(s, 2.6, 1.2, .78, C("walnut"))
        HL.lamp(s, .62, .78, 0)
        HL.openbook(s, .2, .78, .3, -10, 1.3)
        s.books(-1.2, -.8, .78, -.4)
    seat(s, (-1.0, Y, 5.0), 184, "walnut")
    seat(s, (1.3, Y, 2.0), -14, "walnut")
    s.lamp(.8, 1.7, 3.6, "green", .6, 1.8)


@piece(A, "bsLibrary2", limit=5500)
def lib2(s, _):
    for x in (-6.4, 6.3):
        put(s, HL.lb_b, x, ZB + 1.2, k=1.5)
    put(s, HL.lb_catalog, -7.9, .6, 90, k=1.4)
    put(s, HL.lb_chair, 6.8, 3.6, -40, k=1.4)
    put(s, HL.lb_heap, 5.2, 4.6, k=1.4)


@piece(A, "bsLibrary3", limit=7000)
def lib3(s, _):
    for x in (-4.9, 4.7):
        put(s, HL.lb_end, x, -1.6, k=1.5)
        put(s, HL.lb_a, x + (-1.75 if x < 0 else 1.75), -1.6, k=1.5)
    put(s, HL.lb_globe, -4.6, 3.6, k=1.5)
    for q in (0, .55):                                                    # the ladder on its rail
        s.bar((1.2 + q, Y, ZB + 2.7), (1.2 + q, 3.6, ZB + 1.5), .06, "oak")
    for k in range(8):
        t = (k + .5) / 8
        s.bar((1.2, Y + 3.4 * t, ZB + 2.7 - 1.2 * t), (1.75, Y + 3.4 * t, ZB + 2.7 - 1.2 * t), .045, "oak")


@piece(A, "bsLibrary4", limit=4000)
def lib4(s, _):
    with s.at(-8.0, Y, 4.6, ry=60, s=1.3):                                 # a case for what shouldn't lie about
        F.glasscase(s, 1.4, .7, .8, 1.5)
        s.box(1.4, .8, .7, (0, 0, 0), "walnut2", skip="b")
        HL.openbook(s, 0, .84, 0, 0, 1.6)
        s.rope((-.7, 1.2, .38), (.7, 1.2, .38), .1, .03, "iron2", 5)
    with s.at(0, Y + .02, .2):                                            # chalk on the floor, candles round it
        n = 22
        for r in (1.5, 1.2):
            for k in range(n):
                a, b = TAU * k / n, TAU * (k + 1) / n
                s.line((math.cos(a) * r, 0, math.sin(a) * r), (math.cos(b) * r, 0, math.sin(b) * r), .035, "white2", "flat")
        for k in range(7):
            a, b = TAU * k * 3 / 7, TAU * (k + 1) * 3 / 7
            s.line((math.cos(a) * 1.2, 0, math.sin(a) * 1.2), (math.cos(b) * 1.2, 0, math.sin(b) * 1.2), .035, "white2", "flat")
            s.candle((math.cos(a) * 1.65, 0, math.sin(a) * 1.65), R.uniform(.12, .34), .06)


# -- the Armory --------------------------------------------------------------------------------------------------------------
def gunrack(s, x, z=ZB + 1.0, n=6, k0=0):
    with s.at(x, Y, z):
        s.box(3.0, 2.5, .1, (0, 0, -.2), "#4c4438")
        s.box(3.0, .3, .5, (0, 0, .05), "oak2", skip="b")
        s.box(3.0, .1, .2, (0, 1.5, -.05), "oak2")
        s.box(3.1, .14, .3, (0, 2.45, -.12), "oak2")
        for k in range(n):
            rifle(s, -1.25 + k * .48, .32, .08, k + k0, R.uniform(3, 8))
        for k in range(4):
            s.box(.18, .1, .05, (-1.1 + k * .7, 2.1, -.13), "iron2")
            s.box(.07, .18, .05, (-1.16 + k * .7, 1.96, -.13), "walnut")


@piece(A, "bsArmory1", limit=6500)
def arm1(s, _):
    stripe(s, "#b83c2e")
    z = ZF - .4
    for q in (-1, 1):                                                     # the cage, and the door raiders go for
        with s.at(0, Y, 0):
            s.chainlink((q * 1.85, z), (q * 9.0, z), 3.3, True)
        s.box(.3, 3.9, .4, (q * 1.8, Y, z), "iron2", skip="b")
    s.box(3.9, .5, .5, (0, Y + 3.5, z), "iron2")
    for k in range(9):
        s.box(3.3, .37, .1 + .06 * (k % 2), (0, Y + .02 + k * .385, z), jit(C("#8a7430"), .06), skip="lr")
    s.text("ARMORY", .4, (0, Y + 2.2, z + .1), "black", fit=2.4)
    s.box(.4, .34, .16, (1.15, Y + .9, z + .14), "steel")
    s.tube([(1.02, Y + 1.24, z + .14), (1.05, Y + 1.46, z + .14), (1.25, Y + 1.46, z + .14), (1.28, Y + 1.24, z + .14)], .035, "steel2", 4)
    for x, y in ((-1.1, .5), (-.4, 1.1), (.6, .7)):                         # where something tried it
        s.line((x, Y + y, z + .086), (x + .3, Y + y + .5, z + .086), .04, "black", "flat")
    gunrack(s, -5.6)
    gunrack(s, -1.8, k0=1)
    ammo(s, -5.8, Y, 0, 8)
    ammo(s, -5.7, Y + .55, .05, -6, True)
    ammo(s, -4.3, Y, .4, 30)
    with s.at(3.2, Y, 1.2, s=1.1):
        bench(s, 3.2)
        rifle(s, -.9, 1.06, .1, 0, -86)
        s.box(.5, .3, .3, (1.1, 1.02, -.2), "red2")
        s.lathe((.5, 1.02, .2), [(.1, 0), (.1, .22), (.04, .28)], "mustard", 7)


@piece(A, "bsArmory2", limit=3500)
def arm2(s, _):
    gunrack(s, 2.0)
    ammo(s, -7.6, Y, -.2, 80)
    ammo(s, -7.6, Y + .55, -.2, 92)
    drum(s, -8.4, 3.2, "red")
    drum(s, -7.5, 3.8, "red")
    s.text("FUEL", .2, (-7.5, Y + .4, 4.13), "white", fit=.5)


@piece(A, "bsArmory3", limit=3500)
def arm3(s, _):
    gunrack(s, 5.8, k0=1)
    locker(s, 6.4, -1.8, 4, "#55604a", 1)
    for k in range(3):                                                    # vests on a rail
        s.box(.6, .85, .3, (-2.4 + k * .8, Y + .9, -1.6), ("#3a452c", "navy", "#3a452c")[k], taper=(.8, 1))
        s.box(.5, .2, .06, (-2.4 + k * .8, Y + 1.1, -1.42), "black")
    s.bar((-3.1, Y + 1.9, -1.6), (-.1, Y + 1.9, -1.6), .06, "steel2")
    for x in (-3.1, -.1):
        s.bar((x, Y, -1.6), (x, Y + 1.9, -1.6), .07, "steel2")


@piece(A, "bsArmory4", limit=3500)
def arm4(s, _):
    with s.at(-1.4, Y, 2.6, ry=-20):                                       # the big gun, on its tripod
        for a in (.5, 2.6, 4.7):
            s.bar((0, 1.0, 0), (math.cos(a) * .9, 0, math.sin(a) * .9), .07, "iron2")
        s.box(1.1, .3, .26, (0, .95, 0), "black")
        s.bar((.5, 1.12, 0), (1.9, 1.16, 0), .09, "iron2")
        s.box(.3, .34, .3, (-.1, .8, .28), "#4d5a3a")
        for k in range(6):
            s.box(.05, .05, .2, (-.2 + k * .02, 1.0 - k * .1, .5), "brass")
    s.box(.7, .6, .3, (0, Y + 4.0, ZF - .4), "black")                         # the alarm's housing
    with s.at(7.8, Y, 2.6, ry=-90):                                       # the vault
        s.box(1.9, 2.3, 1.3, (0, 0, 0), "#3f4a48", skip="b")
        s.box(1.6, 2.0, .08, (0, .15, .66), "#55625f", skip="k")
        s.tube([(math.cos(TAU * k / 9) * .28, 1.2 + math.sin(TAU * k / 9) * .28, .82) for k in range(9)], .035, "steel", 4, closed=True)
        for k in range(3):
            a = TAU * k / 3
            s.bar((0, 1.2, .8), (math.cos(a) * .28, 1.2 + math.sin(a) * .28, .82), .04, "steel")


# -- the Pawn Shop --------------------------------------------------------------------------------------------------------------
@piece(A, "bsPawn1", limit=10500)
def pawn1(s, _):
    stripe(s, "#3aa6c0")
    put(s, HL.cu_counter, 0, 2.0, k=1.5)
    for x in (-3.4, 3.4):
        put(s, HL.cu_case, x, 2.0, k=1.5)
    for k, x in enumerate((-6.6, -4.8, 4.8, 6.6)):
        put(s, HL.cu_shelf, x, ZB + 1.2, k=1.5)
    put(s, HL.cu_gramophone, -7.6, -1.0, 40, k=1.4)
    put(s, HL.cu_armour, 7.9, -1.4, -30, k=1.35)
    for k in range(4):                                                    # sets, none of them tuned
        F.tv(s, (-2.0 + (k % 2) * 1.0 + (k // 2) * .5, Y + (k // 2) * .72, -4.6), .9, .68, .6, "on" if k == 2 else "off")
    for x, c in ((1.3, "oak"), (2.0, "red2"), (2.7, "navy")):                 # guitars
        with s.at(x, Y + .3, ZB + 1.0, rx=-9):
            s.lathe((0, 0, 0), [(0, 0), (.3, .06), (.33, .28), (.2, .52), (.25, .72), (.14, .9), (0, .92)], c, 9)
            s.bar((0, .8, .06), (0, 1.75, .06), .08, "walnut2")
            s.box(.16, .24, .06, (0, 1.7, .06), "black")
    with s.at(6.9, Y, 3.0, ry=-30):                                        # the safe
        s.box(1.4, 1.7, 1.2, (0, .1, 0), "#24302c", skip="b")
        s.box(1.15, 1.4, .06, (0, .25, .61), "#33443f", skip="k")
        s.box(.3, .3, .06, (.2, .95, .66), "brass", skip="k")
        s.box(.08, .4, .1, (-.3, .8, .68), "brass", skip="k")
    for k in range(3):
        put(s, HM.crate, -7.4 + k * .95, 3.6 + (k % 2) * .5, 14 * k, k=1.1)


# -- the Guard Post ------------------------------------------------------------------------------------------------------------
@piece(A, "bsGuard1", limit=5000)
def guard1(s, _):
    stripe(s, "#c9c9c4")
    x, z, top = 4.83, -1.29, 5.2                                          # the watch platform (its beam sweeps from 6.2)
    for a in (-1, 1):
        for b in (-1, 1):
            s.bar((x + a * 1.7, Y, z + b * 1.7), (x + a * 1.35, top, z + b * 1.35), .22, "oak2")
        s.bar((x + a * 1.6, 1.2, z - 1.6), (x + a * 1.42, 4.2, z + 1.42), .1, "pine2")
        s.bar((x - 1.6, 1.2, z + a * 1.6), (x + 1.42, 4.2, z + a * 1.42), .1, "pine2")
    for k in range(8):
        s.box(.42, .1, 3.5, (x - 1.55 + k * .443, top, z), jit(C("pine2"), .1))
    for a in (-1, 1):
        for y in (.55, 1.05):
            s.box(3.5, .1, .07, (x, top + y, z + a * 1.7), "pine2")
            if a > 0:
                s.box(.07, .1, 3.4, (x + 1.7, top + y, z), "pine2")
        for b in (-1, 1):
            s.box(.12, 1.2, .12, (x + a * 1.68, top + .08, z + b * 1.68), "oak2")
    for q in (-.35, .35):                                                 # the ladder
        s.bar((x - 1.9 - .5, Y, z + q), (x - 1.72, top + .9, z + q), .09, "oak")
    for k in range(9):
        t = k / 9 + .05
        s.bar((x - 2.4 + .6 * t, Y + 5.2 * t, z - .35), (x - 2.4 + .6 * t, Y + 5.2 * t, z + .35), .06, "oak")
    sandbags(s, [(-8.4, 5.2), (-4.6, 5.4)], 2)
    with s.at(-5.2, Y, -4.6, s=1.2):                                       # the desk: a phone, a log, a flask
        bench(s, 2.6, 1.0, "walnut2")
        s.box(.3, .14, .26, (-.8, 1.02, 0), "black")
        s.bar((-.98, 1.22, 0), (-.62, 1.22, 0), .07, "black")
        HL.openbook(s, .1, 1.02, .1, 6, 1.3)
        s.lathe((.8, 1.02, -.1), [(.08, 0), (.08, .3), (.05, .38)], "green2", 7)
    seat(s, (-5.0, Y, -3.2), 170, "oak2")


@piece(A, "bsGuard2", limit=3500)
def guard2(s, _):
    sandbags(s, [(-8.4, 5.2), (-4.6, 5.4)], 4)
    sandbags(s, [(3.4, 5.4), (8.4, 5.2)], 3)
    s.lathe((4.83, 5.28, -1.29), [(.2, 0), (.1, .1), (.08, .55)], "iron2", 8)   # the searchlight's stand


@piece(A, "bsGuard3", limit=4500)
def guard3(s, _):
    sandbags(s, [(3.4, 5.4), (8.4, 5.2), (8.8, 2.4)], 4)
    with s.at(-6.4, Y, -.6, ry=20, s=1.2):                                 # a field radio, a map with pins
        bench(s, 2.6, 1.3, "oak2")
        s.box(.8, .55, .4, (-.7, 1.02, -.3), "#4d5a3a")
        for k in range(3):
            s.box(.1, .1, .04, (-.9 + k * .2, 1.3, -.09), "black", skip="k")
        s.tube([(-.4, 1.55, -.3), (-.38, 2.9, -.34)], .015, "steel", 3)
        s.panel(1.3, .9, (.5, 1.026, .1), "paper", rot=(-90, 0, 4))
        s.ribbon([(.1, .3), (.5, 0), (.9, .2)], [.05, .07, .05], 1.03, "blue")
        for k in range(5):
            s.lathe((.1 + k * .2, 1.03, .3 - .13 * (k % 3)), [(.012, 0), (.03, .07), (0, .1)], "red", 4)
    locker(s, -1.6, ZB + 1.0, 4, "navy", 3)
    gunrack(s, 2.4, n=4)


@piece(A, "bsGuard4", limit=5000)
def guard4(s, _):
    for z0, x0, x1 in ((6.1, -8.8, -3.6), (6.1, 3.0, 8.8)):                   # wire along the front
        n = 46
        s.tube([(x0 + (x1 - x0) * k / n, Y + .42 + .38 * math.sin(k * .82), z0 + .3 * math.cos(k * .82) - .3) for k in range(n + 1)], .018, "steel2", 3)
    with s.at(-2.6, Y, 2.6, ry=-12):                                       # a generator, its cable up to the platform
        s.box(1.8, .9, .9, (0, .2, 0), "mustard", skip="b")
        s.box(1.9, .2, 1.0, (0, 0, 0), "iron2", skip="b")
        s.box(.6, .3, .6, (.4, 1.1, 0), "iron2")
        s.tube([(-.6, 1.1, 0), (-.6, 1.6, 0), (-.8, 1.75, 0)], .06, "rust", 5)
    s.tube([(-1.7, Y + .5, 2.4), (0, Y + .03, 1.6), (2.4, Y + .03, .6), (3.2, 2.4, -.1), (3.4, 5.2, -.2)], .035, "black", 4)
    s.box(3.7, .1, 3.7, (4.83, 8.0, -1.29), "steel2", rot=(4, 0, 0))            # a roof over the platform
    for a in (-1, 1):
        for b in (-1, 1):
            s.bar((4.83 + a * 1.68, 6.4, -1.29 + b * 1.68), (4.83 + a * 1.68, 8.05, -1.29 + b * 1.68), .1, "oak2")


# -- the Situation Room -------------------------------------------------------------------------------------------------------------
def files(s, x, z, n, open_=None):
    for k in range(n):
        s.box(.72, 1.75, .8, (x + k * .75, Y, z), jit(C("#6a6f66"), .05), skip="b")
        for q in range(4):
            dz = .35 if (k, q) == open_ else 0
            s.box(.64, .38, .03 + dz, (x + k * .75, Y + .08 + q * .42, z + .4 + dz / 2), "#7d8278", skip="k")
            s.box(.2, .04, .04, (x + k * .75, Y + .3 + q * .42, z + .43 + dz), "iron2", skip="k")


@piece(A, "bsSituation1", limit=4500)
def sit1(s, _):
    stripe(s, "#c84440")
    z = ZB + .62
    s.box(12.4, 2.9, .1, (0, Y + .75, z - .03), "#a5834f", skip="k")           # the board, and what connects
    for y in (.68, 3.6):
        s.box(12.6, .12, .16, (0, Y + y, z), "walnut2", skip="k")
    pins = []
    for i in range(17):
        x, y = -5.6 + i * .7, Y + 1.15 + (i * 5 % 8) * .28
        w, h = R.choice(((.5, .62), (.7, .5), (.44, .44)))
        s.box(w, h, .012, (x, y - h / 2, z + .03 + .002 * i), ("paper", "white2", "#c9b98a")[i % 3], rot=(0, 0, R.uniform(-9, 9)), skip="kblrt")
        if i % 2 == 0:
            s.box(w * .74, h * .58, .012, (x, y - h * .16, z + .045 + .002 * i), ("#3a3f42", "#54473c", "#2b3430")[i % 3], skip="kblrt")
        pins.append((x, y + h * .4, z + .09))
    for a, b in ((0, 5), (5, 9), (9, 2), (2, 12), (12, 16), (16, 9), (5, 14), (14, 7)):
        s.line(pins[a], pins[b], .025, "red")
    for p in pins:
        s.ball(.05, p, "red", n=5, m=3)
    x, y, _z = pins[9]
    s.tube([(x + math.cos(TAU * k / 12) * .55, y - .25 + math.sin(TAU * k / 12) * .5, z + .1) for k in range(12)], .025, "red", 3, closed=True)
    with s.at(0, Y, .55):                                                 # the desk; its screens are live
        s.box(11.4, .1, 1.7, (0, .92, 0), "#5b5f5a")
        for x in (-5.5, -1.9, 1.9, 5.5):
            s.box(.14, .92, 1.4, (x, 0, 0), "#3f433f", skip="bt")
        s.box(11.2, .6, .05, (0, .3, .55), "#4a4e4a", skip="b")
    for x in (0, -2):
        monitor(s, x, 1.22, .45)
        seat(s, (x + .1, Y, 2.5), 180 + R.uniform(-25, 25), "iron2", seat="wine")
    F.cup(s, .85, 1.22, 1.0)
    s.papers(5, 3, 1.4, Y + .02)


for _k, _x in ((2, 2), (3, -4), (4, 4)):
    def _mk(k, x):
        def fn(s, _):
            monitor(s, x, 1.22, .45)
            seat(s, (x, Y, 2.5), 180 + R.uniform(-25, 25), "iron2", seat="wine")
            if k == 2:
                files(s, -8.7, -4.6, 2, (1, 2))
                files(s, 7.4, -4.6, 3, (0, 3))
                s.carton(.6, .4, .45, (-8.6, Y + 1.75, -4.6), 12)
            elif k == 3:                                                  # the mast (its lamp live at 9.3), the receiver
                for q in range(3):
                    a = TAU * q / 3
                    s.bar((7.73 + math.cos(a) * .4, Y, -3.2 + math.sin(a) * .4), (7.73 + math.cos(a) * .06, 9.2, -3.2 + math.sin(a) * .06), .06, "steel")
                for j in range(9):
                    r, r1 = .4 - .034 * j * 1.1, .4 - .034 * (j + 1) * 1.1
                    for q in range(3):
                        a, b = TAU * q / 3, TAU * (q + 1) / 3
                        s.line((7.73 + math.cos(a) * r, Y + j, -3.2 + math.sin(a) * r), (7.73 + math.cos(b) * r1, Y + j + 1, -3.2 + math.sin(b) * r1), .035, "steel2")
                with s.at(8.2, Y, .4, ry=-90, s=1.15):
                    bench(s, 2.4, 1.0, "steel2")
                    s.box(1.6, .8, .5, (0, 1.02, -.1), "#3a4a3a")
                    for q in range(6):
                        s.panel(.14, .14, (-.6 + q * .24, 1.3, .16), glow("amber" if q % 2 else "green", .7), kind="glow")
                    s.lathe((.8, 1.02, .3), [(.12, 0), (.04, .05), (.03, .3), (.06, .34), (.05, .44)], "steel", 7)
            else:                                                         # reels turning over the names; the town on a table
                for q in range(3):
                    s.box(1.1, 2.5, .9, (-8.3, Y, -2.6 + q * 1.15), "#4a5654", skip="b", rot=(0, 90, 0))
                    for j in (-1, 1):
                        s.tube([(-7.83, Y + 1.8 + math.cos(TAU * i / 9) * .2, -2.6 + q * 1.15 + j * .25 + math.sin(TAU * i / 9) * .2) for i in range(9)], .035, "steel", 4, closed=True)
                    for j in range(5):
                        s.panel(.08, .08, (-7.84, Y + 1.1, -3.0 + q * 1.15 + j * .2), glow(("red", "amber", "green")[(j + q) % 3], .8), rot=(0, 90, 0), kind="glow")
                with s.at(-5.4, Y, 4.6):
                    s.box(3.4, .9, 2.0, (0, 0, 0), "walnut2", skip="b")
                    s.panel(3.1, 1.7, (0, .91, 0), glow("green", .16), rot=(-90, 0, 0), kind="glow")
                    for q in range(16):
                        s.box(.2, R.uniform(.08, .3), .2, (-1.3 + (q % 6) * .5, .912, -.6 + (q // 6) * .5), jit(C("#7d8278"), .1), skip="b")
        return fn
    piece(A, f"bsSituation{_k}", limit=3500)(_mk(_k, _x))


# -- Dispatch ----------------------------------------------------------------------------------------------------------------------------
def townmap(s, x, y, z, w, h):
    s.box(w + .2, h + .2, .08, (x, y - .1, z - .06), "walnut2", skip="k")
    s.panel(w, h, (x, y + h / 2, z), "#c9bf98")
    u = lambda a, b: (x - w / 2 + a * w, y + b * h, z + .01)
    pts = [(0, .72), (.18, .6), (.36, .66), (.5, .45), (.7, .4), (1, .2)]
    for a, b in zip(pts, pts[1:]):
        s.line(u(*a), u(*b), .14, "blue", "flat")
    for a, b in (((.1, .1), (.1, .9)), ((.35, .05), (.35, .95)), ((.62, .1), (.62, .95)), ((.85, .3), (.85, .95)), ((.05, .3), (.9, .3)), ((.05, .82), (.95, .82))):
        s.line(u(*a), u(*b), .035, "#5a5140", "flat")
    for k in range(18):
        s.box(R.uniform(.1, .24), R.uniform(.08, .16), .014, u(R.uniform(.12, .9), R.uniform(.1, .88)), jit(C("#8a7a5a"), .15), skip="kblrt")
    for a, b, c in ((.36, .3, "red"), (.62, .82, "red"), (.85, .6, "yellow"), (.1, .5, "green")):
        s.ball(.06, u(a, b), c, n=6, m=4)


@piece(A, "bsDispatch1", limit=5000)
def disp1(s, _):
    stripe(s, "#4684c4")
    townmap(s, -3.9, Y + .9, ZB + .7, 7.2, 2.3)
    with s.at(4.83, Y, -3.4, s=1.2):                                       # the switchboard and the mike
        bench(s, 3.0, 1.1, "walnut2")
        s.box(1.8, 1.0, .5, (-.4, 1.02, -.2), "#4a4438")
        for q in range(18):
            on = q in (4, 11)
            s.panel(.1, .1, (-1.1 + (q % 9) * .18, 1.7 - (q // 9) * .24, .056), glow("amber", .9) if on else "black", kind="glow" if on else None)
        s.tube([(-.8, 1.45, .06), (-.6, 1.12, .3), (-.2, 1.7, .06)], .02, "red2", 3)
        s.lathe((1.0, 1.02, .2), [(.1, 0), (.03, .05), (.03, .32), (.07, .36), (.06, .48)], "steel", 7)
    seat(s, (4.6, Y, -1.8), 186, "walnut")
    put(s, HM.bike, -6.9, 2.4, 0, k=1.7)
    put(s, HM.coat_stand, 8.2, -4.6, k=1.3)


@piece(A, "bsDispatch2", limit=3000)
def disp2(s, _):
    put(s, HM.bike, -4.0, 2.7, 6, k=1.7)
    with s.at(1.2, Y, ZB + 1.0):                                           # helmets on their pegs
        s.box(2.0, 1.6, .08, (0, 1.0, -.2), "oak2")
        for q in range(6):
            s.ball(.2, (-.7 + (q % 3) * .7, 1.45 + (q // 3) * .65, 0), ("red", "white2", "navy", "mustard", "black", "sage")[q], (1, .85, 1.1), 7, 5)
    s.box(1.2, .9, .8, (-8.5, Y, .2), "red2")                               # a pump, a tool box


@piece(A, "bsDispatch3", limit=3000)
def disp3(s, _):
    put(s, HM.bike, -1.1, 2.4, -5, k=1.7)
    locker(s, -8.6, ZB + 1.1, 2, "#4a6a8a")
    with s.at(8.6, Y, .6, ry=-90, s=1.2):                                  # keys, each on its hook
        s.box(2.0, 1.2, .1, (0, 1.0, 0), "oak2")
        for q in range(14):
            s.box(.05, .16, .03, (-.85 + (q % 7) * .28, 1.2 + (q // 7) * .5, .08), ("brass", "steel")[q % 2], skip="k")
    drum(s, 7.8, 4.8, "red")


@piece(A, "bsDispatch4", limit=2600)
def disp4(s, _):
    with s.at(4.4, Y, 3.4, ry=-4):
        s.car("#4c6a55", "parked", L=4.8, W=1.9, wagon=True, lights=True)
        for q in (-1, 1):                                                 # a rack, cans and a spare on it
            s.box(2.6, .06, .06, (-.5, 1.62, q * .6), "iron2")
        s.tyre((-1.0, 1.76, 0), (0, 1, 0), .34, .2, 9)
        for q in range(3):
            s.box(.18, .42, .34, (.1 + q * .22, 1.66, 0), "red2")


# -- the Training Yard -------------------------------------------------------------------------------------------------------------------
@piece(A, "bsYard1", limit=3000)
def yard1(s, _):
    stripe(s, "#d8ac38")
    for i in range(4):                                                    # mats, taped, one curling
        for j in range(2):
            s.box(2.35, .12, 2.75, (-6.5 + i * 2.4, Y, .0 + j * 2.8), jit(C(("navy", "#3f5a6a")[(i + j) % 2]), .06), skip="b")
    s.splat(.5, .3, (-3.2, Y + .126, 1.6), "blood2", 9, .3)
    z = -3.86                                                             # the frame the bags hang from (live)
    for x in (-8.2, -.6):
        s.bar((x, Y, z - .8), (x, 4.75, z), .14, "iron2")
        s.bar((x, Y, z + .8), (x, 4.75, z), .14, "iron2")
    s.bar((-8.5, 4.8, z), (-.3, 4.8, z), .18, "iron2")
    with s.at(5.8, Y, 1.3):                                               # the dummy, much repaired
        s.lathe((0, 0, 0), [(.5, 0), (.45, .12), (.1, .16), (.1, .8)], "oak2", 8)
        s.lathe((0, .7, 0), [(.2, 0), (.34, .2), (.4, .9), (.2, 1.2), (.1, 1.3)], "#a58a5a", 9)
        s.ball(.24, (0, 2.2, 0), "#b89a68", (1, 1.15, 1), 8, 6)
        s.bar((-.95, 1.65, 0), (.95, 1.65, 0), .16, "oak2")
        for y in (.95, 1.35):
            s.tube([(math.cos(TAU * k / 9) * .4, y, math.sin(TAU * k / 9) * .4) for k in range(9)], .03, "rope", 3, closed=True)
        s.line((-.09, 2.24, .23), (.0, 2.32, .24), .03, "black")
        s.line((.02, 2.24, .24), (.12, 2.32, .22), .03, "black")
        s.bar((.1, 1.3, .5), (.18, 1.5, -.1), .05, "steel")


def bell(s, x, y, z, w=2.2, k=2, r=.42):
    s.bar((x - w / 2, y, z), (x + w / 2, y, z), .05, "steel")
    for q in (-1, 1):
        for j in range(k):
            s.tyre((x + q * (w / 2 - .12 - j * .13), y, z), (1, 0, 0), r - j * .08, .11, 10, "black")


@piece(A, "bsYard2", limit=3000)
def yard2(s, _):
    with s.at(2.4, Y, -3.6):                                              # the bench press
        s.box(.55, .14, 2.0, (0, .6, .3), "wine")
        for z in (-.5, 1.1):
            s.box(.5, .6, .1, (0, 0, z), "iron2", skip="b")
        for q in (-1, 1):
            s.box(.1, 1.5, .1, (q * .6, 0, -.7), "iron2", skip="b")
        bell(s, 0, 1.45, -.62)
    bell(s, 5.4, Y + .42, -4.4)
    bell(s, 5.4, Y + .42, -3.2, 1.9, 1)
    with s.at(8.3, Y, -3.6, ry=-90):                                      # dumbbells on a stand
        for y in (.4, .9):
            s.box(2.4, .08, .5, (0, y, 0), "iron2")
            for q in range(5):
                xx = -.95 + q * .47
                s.bar((xx, y + .2, -.2), (xx, y + .2, .2), .06, "steel")
                for j in (-1, 1):
                    s.box(.24, .24, .13, (xx, y + .08, j * .2), "black")
        for q in (-1, 1):
            s.box(.08, 1.0, .5, (q * 1.2, 0, 0), "iron2", skip="b")


@piece(A, "bsYard3", limit=3000)
def yard3(s, _):
    with s.at(8.6, Y, .8, ry=-90):                                        # straw behind the butts
        for k in range(4):
            s.box(1.5, .7, .6, (-.75 + (k % 2) * 1.5, (k // 2) * .7, 0), jit(C("hay"), .08), skip="b")
        for q, x in enumerate((-.75, .75)):
            for r, c in ((.6, "white2"), (.44, "red2"), (.28, "white2"), (.13, "red")):
                s.face([(x + math.cos(TAU * k / 14) * r, .85 + math.sin(TAU * k / 14) * r, .31 + (.6 - r) * .03) for k in range(14)], c)
        for x, y in ((-.7, .9), (-.5, 1.1), (.9, .7)):
            s.bar((x, y, .32), (x + .05, y + .04, 1.0), .025, "oak")
            s.box(.1, .1, .16, (x + .05, y, .95), "red2")
    s.tube([(7.0, 4.9, -5.6), (7.02, 2.4, -5.5), (6.95, Y + .1, -5.55), (7.2, Y + .06, -5.2)], .05, "rope", 5)
    for q in range(5):                                                    # wooden swords in a barrel
        a = q * 1.26
        s.bar((3.6 + math.cos(a) * .1, Y + .4, 4.4 + math.sin(a) * .1), (3.6 + math.cos(a) * .35, Y + 1.7, 4.4 + math.sin(a) * .35), .07, "oak")
    s.lathe((3.6, Y, 4.4), [(.32, 0), (.4, .45), (.34, .9), (.3, .9), (.3, .7, C("black"))], "oak2", 10)


@piece(A, "bsYard4", limit=2600)
def yard4(s, _):
    x0, x1, z0, z1 = -7.75, 1.95, -1.4, 4.2                                 # the ropes: the mats are a ring now
    for x, c in ((x0, "red"), (x1, "blue")):
        for z in (z0, z1):
            s.box(.24, 1.7, .24, (x, Y, z), "iron2", skip="b")
            s.soft(.36, 1.2, .36, (x, Y + .5, z), c, .06)
    for y, c in ((.65, "white2"), (1.05, "red"), (1.45, "white2")):
        for z in (z0, z1):
            s.rope((x0, Y + y, z), (x1, Y + y, z), .05, .035, c, 4, 4)
        for x in (x0, x1):
            s.rope((x, Y + y, z0), (x, Y + y, z1), .04, .035, c, 3, 4)
    s.lathe((2.7, Y, 4.0), [(.2, 0), (.26, .06), (.26, .1)], "steel", 8)
    s.box(.8, .1, .8, (3.0, Y + .5, .4), "oak")
    for q in (-1, 1):
        s.box(.08, .5, .7, (3.0 + q * .34, Y, .4), "oak2", skip="b")
    with s.at(6.0, 3.0, ZB + .85):                                         # the clock over the wall bars
        s.box(1.8, .8, .16, (0, 0, 0), "black")
        s.text("3:00", .42, (0, .2, .1), glow("red", .9), neon=.03, fit=1.4)


@piece(A, "bsBag")
def punchbag(s, _):
    """Hangs from 0."""
    s.line((0, 0, 0), (0, -.55, 0), .04, "steel")
    for k in range(3):
        a = TAU * k / 3
        s.line((0, -.5, 0), (math.cos(a) * .34, -.9, math.sin(a) * .34), .03, "steel")
    s.lathe((0, -2.6, 0), [(.32, 0), (.4, .1), (.42, .8), (.38, 1.6), (.34, 1.7)], "wine", 10)
    for y in (-2.25, -1.4):
        s.tube([(math.cos(TAU * k / 10) * .43, y, math.sin(TAU * k / 10) * .43) for k in range(10)], .035, "steel2", 3, closed=True)


# -- the Altar ------------------------------------------------------------------------------------------------------------------------------
@piece(A, "bsAltar", limit=2500)
def altar(s, _):
    """The stone itself, its middle at 0 and its foot on 0 (the homecoming's close-up stands in for it): its top at 1.57."""
    c = C("#3b3643")
    s.box(4.2, .3, 2.2, (0, 0, 0), mul(c, .8), skip="b")
    for a, w, d in ((0, 3.8, .9), (180, 3.8, .9), (90, 1.8, 1.9), (270, 1.8, 1.9)):
        with s.at(ry=a):
            n = 6 if w > 2 else 3
            for k in range(n):
                x0, x1 = -w / 2 + w * k / n, -w / 2 + w * (k + 1) / n
                s.face([(x0, .3, d), (x1, .3, d), (x1, 1.25, d), (x0, 1.25, d)], jit(c, .1))
                if k % 2:                                                 # cut into it, by no tool anyone knows
                    x = (x0 + x1) / 2
                    s.line((x, .5, d + .01), (x + .1, .95, d + .01), .05, glow("violet", .4), "glow")
                    s.line((x + .1, .95, d + .01), (x - .12, 1.1, d + .01), .05, glow("violet", .4), "glow")
    s.box(4.6, .32, 2.6, (0, 1.25, 0), mul(c, 1.2), taper=.97)
    for q in (-1, 1):
        s.tube([(q * 2.31, 1.3, .7), (q * 2.33, .9, .72), (q * 2.3, .3, .74)], .05, "blood2", 4)


@piece(A, "bsAltarRing", limit=5000)
def altar_ring(s, _):
    """Round it: standing stones, candles that weren't lit by us, a floor heaved up."""
    z0 = -1.29
    for x, z, h in ((-3.6, -2.3, 2.7), (3.6, -2.3, 3.1), (-3.6, 2.3, 2.3), (3.6, 2.3, 2.6), (-5.6, 0, 3.3), (5.6, 0, 1.7)):
        with s.at(x, Y, z0 + z, ry=R.uniform(0, 60), rz=R.uniform(-5, 5)):
            r = .42
            s.lathe((0, -.05, 0), [(r * 1.2, 0), (r, .5), (r * .86, h * .7), (r * .5, h)], "#4a4650", 6)
            s.line((0, h * .35, r * .93), (.05, h * .62, r * .8), .05, glow("violet", .5), "glow")
    n = 26
    for r in (2.9, 3.25):
        for k in range(n):
            a, b = TAU * k / n, TAU * (k + 1) / n
            s.line((math.cos(a) * r * 1.25, Y + .02, z0 + math.sin(a) * r), (math.cos(b) * r * 1.25, Y + .02, z0 + math.sin(b) * r), .06, "blood2", "flat")
    for k in range(9):
        a = TAU * k / 9 + .2
        x, z = math.cos(a) * 3.85, z0 + math.sin(a) * 3.08
        if abs(x) < 1.4 and z > 0:
            continue                                                      # (left clear: whoever kneels there)
        s.candle((x, Y, z), R.uniform(.2, .6), .08)
    for k in range(26):
        a, r = R.uniform(0, TAU), R.uniform(4.2, 6.2)
        z = z0 + math.sin(a) * r * .75
        s.box(R.uniform(.5, 1.1), .14, R.uniform(.4, .9), (max(-9, min(9, math.cos(a) * r * 1.4)), Y - .02, max(ZB + .8, min(ZF - .7, z))), jit(C("#4b4843"), .1), rot=(R.uniform(-13, 13), R.uniform(0, 180), R.uniform(-10, 10)), skip="b") if not (abs(math.cos(a) * r * 1.4) < 2 and z > 0) else None
    for q in (-1, 1):                                                     # roots, up through the slab
        s.tube([(q * 8.6, Y - .1, -5), (q * 7.4, Y + .5, -3.4), (q * 6.6, Y + .1, -2), (q * 6.9, Y + .4, .2), (q * 5.8, Y - .1, 1.8)], .2, "bark2", 6, r1=.06)
    HL.skull(s, -2.5, Y, z0 + 2.2, 1.6, 30)


# -- the Dormitory -----------------------------------------------------------------------------------------------------------------------------
@piece(A, "bsBunkA", "bsBunkB", "bsBunkC", limit=900)
def bunk(s, name):
    """An iron bunk standing on 0, its head to the back: the lower mattress's top at 1.05 (render/factoryProps.js: beds)."""
    k = "ABC".index(name[-1])
    w, L = 1.7, 3.7
    for q in (-1, 1):
        for z in (-L / 2, L / 2):
            s.box(.1, 3.1, .1, (q * w / 2, 0, z), "steel2", skip="b")
        for y in (.72, 2.3):
            s.box(.07, .12, L, (q * w / 2, y, 0), "steel2", skip="b")
    for z in (-L / 2, L / 2):
        for y in (.72, 1.25, 2.3, 2.95):
            s.box(w, .07, .07, (0, y, z), "steel2", skip="lr")
    for i, y in enumerate((.8, 2.38)):
        s.soft(w - .12, .25, L - .12, (0, y, 0), ("linen", "#8f8a74")[i], .05)
        col = (("#6a7a52", "wine"), ("navy", "#7a6a4a"), ("#7a5a5a", "sage"))[k][i]
        if (k, i) != (2, 1):
            s.grid(lambda u, v: ((u - .5) * (w + .04), y + .28 - .13 * max(0, abs(u - .5) * 2 - .8) * 5 + .02 * math.sin(u * 14 + v * 9), L / 2 - .1 - v * L * .62), 6, 4, lambda u, v: jit(C(col), .08), j=0)
        F.pillow(s, 0, y + .25, -L / 2 + .42, 1.0, .5, "linen", R.uniform(-8, 8))
    if k == 2:                                                            # an empty one, its bed rolled
        s.tube([(-.6, 2.8, .9), (.6, 2.8, .9)], .24, "#8f8a74", 8, caps=True)
    for z in (.4, .85, 1.3, 1.75):                                          # its ladder
        s.bar((w / 2 + .08, z + .3, L / 2 - .7), (w / 2 + .08, z + .3, L / 2 - .25), .05, "steel2")
    for z in (-.7, -.25):
        s.bar((w / 2 + .08, .2, L / 2 + z), (w / 2 + .08, 2.5, L / 2 + z), .05, "steel2")
    if k == 0:                                                            # boots, a photo by the pillow
        for q in (0, .22):
            s.box(.16, .14, .36, (-.5 + q, 0, L / 2 - .1), "leather", skip="b", rot=(0, 8, 0))
        s.box(.02, .3, .24, (-w / 2 + .06, 1.6, -L / 2 + .5), "paper")
    elif k == 1:
        s.leaf([(-.7, 2.42, L / 2 + .07), (.1, 2.42, L / 2 + .07), (.12, 1.5, L / 2 + .1), (-.66, 1.6, L / 2 + .1)], "sage")


@piece(A, "bsTrunk")
def trunk(s, _):
    s.box(1.3, .55, .75, (0, 0, 0), "#3a4a3a", skip="b")
    s.box(1.34, .14, .79, (0, .55, 0), "#4a5c48", taper=(1, .9))
    for q in (-1, 1):
        s.box(.07, .72, .8, (q * .42, 0, 0), "leather", skip="b")
    s.box(.2, .16, .04, (0, .44, .4), "brass", skip="k")


@piece(A, "bsDorm1", limit=4500)
def dorm1(s, _):
    stripe(s, "#d8924c", WW)
    fx, fz = 4.5, 3.86                                                    # the fire (live), and what's drawn up to it
    s.lathe((fx, Y, fz), [(.5, 0), (.5, .4), (.54, .43), (.5, .46), (.5, 1.2), (.52, 1.24), (.44, 1.24), (.42, 1.1, C("black"))], "rust", 12)
    for k in range(7):
        a = TAU * k / 7
        s.panel(.1, .2, (fx + math.sin(a) * .503, Y + .3, fz + math.cos(a) * .503), glow("ember", .9), rot=(0, math.degrees(a), 0), kind="glow")
    s.lamp(fx, Y + 1.7, fz, "warm", 1.6, 4.5)
    for a, x, z in ((-70, 6.2, 3.4), (70, 2.9, 4.3)):
        seat(s, (x, Y, z), a, "oak2")
    s.crate((3.4, Y, 2.5), .7, .5)
    s.logbar((5.2, Y + .28, 5.6), (7.4, Y + .28, 5.3), .28, "log")
    s.panel(5, 3.4, (-14, Y + .012, 2.6), "wine", rot=(-90, 0, 3))           # a rug from somebody's house
    s.panel(4.4, 2.8, (-14, Y + .016, 2.6), "#7a5a3a", rot=(-90, 0, 3))
    put(s, HM.armchair, -15.6, 2.0, 40, k=1.3)
    put(s, HM.dining_set, 14.5, 3.0, k=1.4)
    for k in range(4):                                                    # a line of washing
        s.leaf([(-6 + k * 1.1, 2.3, 4.8), (-5.2 + k * 1.1, 2.3, 4.8), (-5.2 + k * 1.1, 1.3, 4.85), (-6 + k * 1.1, 1.25 + .1 * (k % 2), 4.82)], ("linen", "navy", "sage", "rose")[k])
    s.rope((-7, 2.36, 4.8), (-1, 2.36, 4.8), .06, .025, "rope", 4)
    for x in (-7, -1):
        s.bar((x, Y, 4.8), (x, 2.4, 4.8), .09, "pine2")


@piece(A, "bsDorm2", limit=4000)
def dorm2(s, _):
    with s.at(-21.6, 0, 1.6, ry=90):
        locker(s, -1.9, 0, 6, "#5d6a66", 4)
    with s.at(21.6, 0, 1.6, ry=-90):
        locker(s, -1.9, 0, 6, "#4a6a8a", 1)
    put(s, HM.sofa, -14, 4.8, 180, k=1.4)
    put(s, HM.coffee_table, -14, 3.0, k=1.3)


@piece(A, "bsDorm3", limit=5000)
def dorm3(s, _):
    with s.at(9.2, Y, 2.6, s=1.2):                                  # the long table: cards, tins, one place kept
        F.table(s, 3.6, 1.2, .8, C("oak2"), "plain")
        for k in range(5):
            F.plate(s, -1.4 + k * .7, .8, .3 * (-1) ** k, .13)
            F.cup(s, -1.15 + k * .7, .8, .2 * (-1) ** k)
        s.candle((0, .8, 0), .22, .035)
        for q in (-1, 1):
            s.box(3.2, .08, .36, (0, .46, q * 1.0), "oak2")
            for x in (-1.4, 1.4):
                s.box(.1, .46, .3, (x, 0, q * 1.0), "oak2", skip="b")
    put(s, HM.kitchenette, 19.0, 4.4, 180, k=1.4)
    put(s, HL.bookshelf, -18.4, 4.6, 180, k=1.4)


@piece(A, "bsDorm4", limit=5000)
def dorm4(s, _):
    put(s, HL.br_pool, -9.0, 1.9, k=1.4)
    put(s, HL.br_jukebox, -20.6, 4.9, 130, k=1.4)
    put(s, HM.floor_lamp, -17.0, 4.6, k=1.4)
    s.rope((-22, 4.7, 0), (-7.5, 4.7, .4), .5, .02, "black", 10)             # lights strung across, every bulb good
    s.rope((-7.5, 4.7, .4), (7.5, 4.7, 0), .5, .02, "black", 10)
    s.rope((7.5, 4.7, 0), (22, 4.7, .4), .5, .02, "black", 10)
    for q in range(3):
        for k in range(10):
            t = (k + .5) / 10
            s.ball(.08, (-22 + q * 14.6 + t * 14.6, 4.6 - 2.0 * t * (1 - t), .2), glow("lamp", 1), n=5, m=4, kind="glow")


set_kit.run()
