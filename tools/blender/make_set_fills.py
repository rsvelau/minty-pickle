"""Midnight Shift: the landmarks painted space by space (motel, trailer park, junkyard, clear-cut, log deck, quarantine
camp, sea stack, fishing dock) and the Old Clocktower, as pieces (Blender 5.3; set_kit.py). render/landmarks.js puts a
space together from these by its neighbours; render/clocktower.js keeps the tower's dials and hands running.

  python make_set_fills.py [names]     -> public/models/props/pack-fills.glb, pack-tower.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import G, P, R, C, glow, jit, mix, mul, piece, run  # noqa: E402,F401
import set_furniture as F  # noqa: E402

A = "fills"
TAU = math.tau
W = 7.0


# -- the motel -----------------------------------------------------------------------------------------------------
@piece(A, "flMotelA", "flMotelB", "flMotelC", mud=.4, limit=2000)
def motel(s, name):
    """A unit, seven metres along x, joined to the next. A: dark. B: somebody's in, the set on. C: door left open."""
    k = "ABC".index(name[-1])
    z = 1.05
    door = ("teal", "wine", "sage")[k]
    s.box(W, 3.3, .1, (0, 0, -3.4), "clap2", skip="flrb")
    s.box(W, .34, 4.5, (0, 0, -1.2), "block2", skip="btklr")
    # The front: boards to the sill, plaster above, the paint going.
    for a in range(5):
        s.panel(W / 5, 2.2, (-W / 2 + W * (a + .5) / 5, 2.3, z), jit(C("clap2"), .05))
        s.panel(W / 5, .86, (-W / 2 + W * (a + .5) / 5, .77, z), jit(C("#7d5a45"), .06))
    s.box(W, .07, .04, (0, 1.2, z + .02), "cream2", skip="klr")
    s.door(1.05, 2.15, (-1.6, .06, z), door, "cream2", look="panel", knob=-1, open_=58 if k == 2 else 0)
    if k == 1:
        s.window(2.1, 1.25, (1.2, 1.05, z), "lit", "cream2", (2, 1), curtain="wine")
        s.lamp(1.2, 1.7, 1.9, "warm", 1.2, 3.2)
    else:
        s.window(2.1, 1.25, (1.2, 1.05, z), "broken" if k == 2 else "dark", "cream2", (2, 1))
        if k == 0:                                                        # curtains, not quite shut
            for q in (-1, 1):
                s.grid(lambda u, v: (1.2 + q * (.09 + .92 * (u if q > 0 else 1 - u)), 1.07 + 1.2 * v, z + .016 + .01 * math.sin(u * 28)), 7, 1, "#5d4a3a", j=.07)
    # An air conditioner, dripping; the bulb by the door, a number under it.
    s.box(.7, .42, .34, (1.2, .5, z + .16), "steel2", skip="k")
    for q in range(4):
        s.panel(.6, .03, (1.2, .59 + q * .08, z + .332), "iron")
    s.panel(.1, .4, (1.34, .28, z + .015), "rust")
    s.box(.14, .2, .1, (-.82, 2.02, z + .05), "iron2")
    if k != 2:
        s.lathe((-.82, 1.9, z + .08), [(.03, 0), (.06, .06), (.05, .12)], glow("lamp", .9), 6, kind="glow")
        s.lamp(-.82, 1.8, z + .5, "warm", 1.1, 2.6)
    # The walkway, the posts, the roof's overhang.
    s.box(W, .1, 1.7, (0, 0, 1.95), "walk2", skip="blr")
    for q in range(3):
        s.panel(.02, 1.7, (-W / 3 + q * W / 3, .103, 1.95), "crack", rot=(-90, 0, 0))
    for x in (-3.36, 3.36):
        s.box(.11, 3.3, .11, (x, .1, 2.45), "cream2", skip="bt")
        s.box(.22, .12, .22, (x, .1, 2.45), "block2", skip="b")
    s.face([(-W / 2, 3.3, 2.72), (-W / 2, 3.3, z), (W / 2, 3.3, z), (W / 2, 3.3, 2.72)], "cream2")
    s.box(W, .3, .06, (0, 3.25, 2.75), "teal", skip="lr")
    s.box(W, .05, .07, (0, 3.31, 2.79), "cream2", skip="lr")
    n = 7                                                                 # the roof, low, in felt strips, one lifting
    for q in range(n):
        x0, x1 = -W / 2 + W * q / n, -W / 2 + W * (q + 1) / n
        c = jit(C("tar"), .12)
        up = .12 if (q, k) in ((2, 0), (5, 2)) else 0
        s.face([(x0, 3.56, 2.8), (x1, 3.56 + up, 2.8), (x1, 3.86, -.6), (x0, 3.86, -.6)], c)
        s.face([(x0, 3.86, -.6), (x1, 3.86, -.6), (x1, 3.5, -3.7), (x0, 3.5, -3.7)], mul(c, .85))
    s.box(W, .24, .05, (0, 3.28, -3.7), "teal", skip="lrf")
    for q in (-1, 1):                                                     # the ends, where the row stops
        x = q * (W / 2 - .004)
        s.box(.012, 3.4, 4.45, (x - q * .006, 0, -1.18), "clap2", skip="bt")
        pts = [(x, 3.3, 2.75), (x, 3.3, -3.65), (x, 3.5, -3.65), (x, 3.86, -.6), (x, 3.56, 2.75)]
        s.face(pts if q > 0 else pts[::-1], "cream2")
    s.box(.9, .4, .7, (2.0, 3.72, -1.6), "steel2", skip="b")              # a vent box, an aerial
    if k != 1:
        s.tube([(-2.2, 3.7, -1.4), (-2.2, 5.0, -1.4)], .02, "steel2", 4)
        for y, w in ((4.9, .5), (4.72, .65), (4.54, .8)):
            s.line((-2.2 - w / 2, y, -1.4), (-2.2 + w / 2, y, -1.4), .02, "steel2")
    if k == 0:                                                            # what each one's left out front
        s.chair((-.2, .1, 1.75), 24, "white2")
        s.bottle((.22, .1, 1.7), .24, "#5a3216")
    elif k == 1:
        s.box(.34, .5, .22, (-2.55, .1, 1.5), "wine", rot=(0, 20, 0))
        s.box(.3, .02, .02, (-2.55, .66, 1.5), "black", rot=(0, 20, 0))
    else:
        s.splat(.7, .3, (-1.3, .106, 1.75), "blood2", 10, .35)
        s.ribbon([(-1.3, 1.8), (-.9, 2.3), (-.5, 2.75)], [.34, .24, .1], .108, "blood2")
    for x, zz in ((-3.0, 2.95), (.4, 2.9), (2.7, 3.05)):
        s.weeds(x, zz, 0, 4, .4)


@piece(A, "flMotelSign", limit=900)
def motel_sign(s, _):
    """On its pole at (2.6, 3.0): the board's boxes; what's lit on them is live."""
    s.lathe((0, 0, 0), [(.34, 0), (.32, .3), (.16, .34)], "block2", 8)
    s.tube([(0, .3, 0), (0, 7.4, 0)], .11, "iron2", 7)
    s.tube([(.45, 4.9, 0), (.45, 7.2, 0)], .05, "iron2", 5)
    s.box(3.5, 1.2, .24, (0, 6.32, 0), "#3a1512", skip="")
    s.box(3.62, .09, .3, (0, 6.26, 0), "cream2", skip="")
    s.box(3.62, .09, .3, (0, 7.49, 0), "cream2", skip="")
    s.box(2.6, .72, .2, (0, 5.42, 0), "#14241a", skip="")
    s.prism([(-1.9, 7.6), (-.6, 7.6), (-.2, 8.0), (-1.2, 8.5)], -.08, .08, "mustard")   # the arrow over it
    for k in range(6):
        s.ball(.045, (-1.75 + k * .27, 7.72, .1), glow("lamp", 1) if k not in (2, 5) else "deadtube", n=5, m=3, kind="glow" if k not in (2, 5) else None)
    s.box(1.5, .3, .1, (0, 4.85, 0), "white2", skip="")
    s.text("COLOR TV", .17, (0, 4.92, .056), "blue", fit=1.3)
    s.panel(.5, .1, (.9, 6.2, .13), "rust", rot=(0, 0, 60))
    for x, z in ((.3, .2), (-.3, .1), (.1, -.35)):
        s.weeds(x, z, 0, 5, .5)


# -- the trailer park -----------------------------------------------------------------------------------------------
@piece(A, "flTrailerA", "flTrailerB", "flTrailerC", mud=.6, limit=2000)
def trailer(s, name):
    """Up on blocks, 5.8 along x. A: washing out, nobody in. B: the light on. C: gone to ruin."""
    k = "ABC".index(name[-1])
    c, stripe = C(("cream2", "#93a59a", "#a59a80")[k]), ("teal", "wine", "#7a4a22")[k]
    L, D, y0, h = 5.8, 2.6, .5, 2.4
    z1, z0 = .7, -1.9
    zc = (z0 + z1) / 2
    n = 12
    for q in (0, 1):                                                      # ribbed metal, a band of colour round it
        with s.at(0, 0, zc, ry=q * 180):
            for i in range(n):
                x = -L / 2 + L * (i + .5) / n
                cc = jit(c, .06)
                s.panel(L / n, .75, (x, y0 + .375, D / 2), cc)
                s.panel(L / n, .3, (x, y0 + .9, D / 2), jit(C(stripe), .08))
                s.panel(L / n, h - 1.05, (x, y0 + 1.05 + (h - 1.05) / 2, D / 2), cc)
                s.box(.03, h, .02, (x + L / n / 2, y0, D / 2 + .01), mul(c, .85), skip="bkt") if i < n - 1 else None
    for q in (-1, 1):
        x = q * L / 2
        for a, b, cc in ((0, .75, c), (.75, 1.05, C(stripe)), (1.05, h, c)):
            p = [(x, y0 + a, z1), (x, y0 + a, z0), (x, y0 + b, z0), (x, y0 + b, z1)]
            s.face(p if q > 0 else p[::-1], cc)
    s.side([(z0 - .06, y0 + h), (z1 + .06, y0 + h), (z1 + .06, y0 + h + .05), (zc + .7, y0 + h + .2), (zc - .7, y0 + h + .2), (z0 - .06, y0 + h + .05)], -L / 2 - .06, L / 2 + .06, "steel2")
    for i in range(4):
        s.splat(.5, .35, (-2 + i * 1.3, y0 + h + .206, zc + R.uniform(-.3, .3)), ("rust", "tar", "moss2", "rust")[i], 8, .35)
    for x in (-2.3, -.8, .8, 2.3):                                        # blocks, the skirt between them half off
        for z in (z1 - .2, z0 + .2):
            s.box(.4, .5, .3, (x, 0, z), "block2", skip="bt")
    for i, x in enumerate((-2.55, -1.5, -.4, 2.5)):
        s.box(1.0 if x > -2 else .7, .46, .03, (x, 0, z1 - .02), jit(C("steel2"), .15), rot=(0, 0, (0, 2, -7, 0)[i]), skip="b")
    s.door(.85, 1.95, (1.6, y0 + .1, z1), "white2" if k else "cream", "steel2", look="flush", open_=70 if k == 2 else 0)
    if k != 2:
        s.panel(.4, .4, (1.6, y0 + 1.6, z1 + .035), glow("window2", .5) if k == 1 else "glass2", kind="glow" if k == 1 else None)
    look = ("dark", "lit", "broken")[k]
    for x, w in ((-1.2, .95), (.15, .7)):
        s.window(w, .62, (x, y0 + 1.25, z1), look if x < 0 else ("dark" if k != 2 else "boarded"), "steel2", (2, 1), curtain="rose")
    s.window(.8, .6, (-.8, y0 + 1.25, z0), "dark", "steel2", (2, 1), rot=(0, 180, 0))
    if k == 1:
        s.lamp(-1.2, 2.0, 1.6, "warm", 1.1, 2.4)
    # Wooden steps, and a sagging awning over them.
    for i in range(3):
        s.box(1.15, .2 * (3 - i), .3, (1.6, 0, z1 + .2 + i * .3), "pine2", skip="bk", j=.1)
    s.face([(.9, y0 + 2.18, z1 + .02), (.9, y0 + 1.86, z1 + 1.1), (2.35, y0 + (1.86 if k != 2 else 1.4), z1 + 1.1), (2.35, y0 + 2.18, z1 + .02)], stripe)
    s.face([(.9, y0 + 2.17, z1 + .02), (.9, y0 + 1.85, z1 + 1.1), (2.35, y0 + (1.85 if k != 2 else 1.39), z1 + 1.1), (2.35, y0 + 2.17, z1 + .02)][::-1], mul(C(stripe), .6))
    for x in (.95, 2.3):
        s.bar((x, 0, z1 + 1.06), (x, y0 + 1.86, z1 + 1.06), .035, "steel2")
    # A gas bottle on the hitch end, a dish, an aerial.
    s.bar((-L / 2, .5, zc), (-L / 2 - .38, .45, zc), .1, "iron2")
    s.lathe((-3.12, .05, zc + .55), [(.13, 0), (.15, .06), (.15, .55), (.08, .68), (.05, .72)], "white2", 8)
    s.tube([(-2.2, y0 + h + .15, zc), (-2.2, y0 + h + 1.3, zc)], .018, "steel2", 4)
    for y, w in ((1.2, .5), (1.05, .7)):
        s.line((-2.2 - w / 2, y0 + h + y, zc), (-2.2 + w / 2, y0 + h + y, zc), .02, "steel2")
    # The yard: a lawn chair, a stake and a chain; no dog.
    if k != 2:
        s.chair((-2.0, 0, 2.05), 20, "#3f6f8c", seat="white2")
        s.crate((-1.35, 0, 2.3), .42, .34, "pine2")
        s.bottle((-1.35, .34, 2.3), .22, "#5a3216")
    s.tube([(2.55, 0, 2.6), (2.55, .55, 2.6)], .03, "iron2", 5, caps=True)
    s.tube([(2.55, .45, 2.6), (2.2, .03, 2.75), (1.5, .02, 2.5), (.9, .02, 2.85), (.5, .02, 2.75)], .02, "steel", 3)
    s.tube([(.5 + math.cos(TAU * i / 7) * .13, .03, 2.75 + math.sin(TAU * i / 7) * .13) for i in range(7)], .025, "leather", 4, closed=True)
    s.splat(1.3, .7, (1.7, .006, 2.6), "dirt2", 10, .3)
    if k == 0:                                                            # washing, left out for days
        for x in (-3.1, .1):
            s.bar((x, 0, 3.1), (x, 1.8, 3.1), .05, "pine2")
        s.rope((-3.1, 1.75, 3.1), (.1, 1.75, 3.1), .1, .01, "rope", 5)
        for i, cc in enumerate(("linen", "navy", "rose", "linen2")):
            x = -2.7 + i * .66
            s.leaf([(x - .22, 1.66, 3.1), (x + .22, 1.65, 3.1), (x + .24, .95 + .1 * (i % 2), 3.14), (x - .2, .9 + .12 * (i % 3), 3.08)], cc)
    elif k == 1:
        s.tyre((-2.9, .1, 2.8), (0, 1, 0), .34, .2)
        s.ball(.16, (-.2, .14, 2.3), "red2", n=8, m=5)
        s.box(1.0, .2, .6, (2.5, .02, -2.7), "#3f6f8c", skip="")
    else:
        s.box(1.0, .5, .55, (-2.0, 0, 1.6), "white2", rot=(0, 12, 0))
        s.soft(1.5, .22, .8, (-1.9, .0, 2.6), "#6a6558", .06, rot=(0, -14, 0))
        for i in range(5):
            s.box(R.uniform(.5, 1.1), .03, .14, (R.uniform(-.8, 1), R.uniform(0, .08), R.uniform(1.8, 3)), jit(C("pine2"), .2), rot=(0, R.uniform(0, 180), 0), skip="b")
    for i in range(7):
        s.weeds(R.uniform(-3.1, 3.1), R.choice((-2.4, .95, 3.0)), 0, 4, .4)


# -- the junkyard ---------------------------------------------------------------------------------------------------
HULKS = ("#5a3a2c", "#43505c", "#6d6038", "#565652", "#5c2f2a", "#40564a")


@piece(A, "flHulksA", "flHulksB", "flHulksC", mud=.5, limit=3200)
def hulks(s, name):
    k = "ABC".index(name[-1])
    s.ground(6.6, 6.6, "dirt", .02, 2.2, .1)
    for i, (x, z, a, rz) in enumerate((((-.4, .2, 24, 0), (-.2, .0, 100, 3)), ((.6, -.5, 80, 0), (.4, -.4, 65, -4)), ((-.6, -.6, -30, 0), (1.35, 1.1, 48, 0)))[k]):
        stacked = i and k != 2
        with s.at(x, 1.0 if stacked else -.12, z, ry=a, rz=rz):
            s.car(HULKS[(k * 2 + i) % 6], "stripped", rust=.55, wheels=False, detail=False)
    for i in range(6):                                                    # tyres: a stack, and some that got away
        s.tyre((-2.5 + .05 * (i % 2), .12 + i * .2, 2.4) if i < 4 else ((2.4, .1, 2.3) if i == 4 else (2.6, .1, -2.4)), (0, 1, 0), .36, .2, 9)
    if k == 0:
        s.box(1.9, .1, 1.3, (2.1, .3, -2.1), "steel2", rot=(20, 30, 14), skip="")
        s.box(.8, .5, .6, (-2.3, 0, -2.3), "iron2", rot=(0, 30, 0))
        s.crow(-.2, 2.42, 0, 70)
    elif k == 1:
        s.lathe((-2.2, 0, -2.0), [(.29, 0), (.29, .3), (.31, .32), (.29, .34), (.29, .85), (.26, .85), (.24, .7, C("black"))], "rust", 9)
        s.box(.65, 1.5, .6, (-2.6, 0, -.4), "white2", rot=(0, 14, 0))
        s.box(.62, .02, .56, (-1.7, .02, .7), "white2", rot=(0, 40, 0))
    else:
        s.crow(1.3, 1.26, 1.2, 160)
        for i in range(3):
            s.tube([(-2.6 + i * .3, .1 + i * .06, 1.4), (-1.2 + i * .2, .2, .9 - i * .2)], .06, "rust", 6, caps=True)
    s.splat(.9, .6, (.9, .03, 2.3), "#17140f", 10, .3)
    s.shards(6, 2.4, 2.4, .03)
    for x, z in ((-3, -3), (3, .2), (.2, 3), (-3, .6), (2.9, 2.9)):
        s.weeds(x, z, 0, 5, .5)


@piece(A, "flJunkFence", mud=.5)
def junk_fence(s, _):
    """Along x, 7 long, on z = 0: corrugated sheets and old doors nailed to posts."""
    n = 8
    for k in range(n):
        w = W / n
        x, h = -W / 2 + w * (k + .5), R.uniform(1.75, 2.35)
        c = jit(C(("steel2", "rust", "steel2", "#5c6e64", "rust2", "#6e5a44", "steel2", "#7a4034")[k]), .1)
        rz = R.uniform(-2.5, 2.5)
        with s.at(x, .03, 0, rz=rz):
            m = 4
            for q in range(m):                                            # its ridges
                xx = -w / 2 + w * q / m
                e = w / m / 2
                for x0, x1, z0, z1 in ((xx, xx + e, 0, .05), (xx + e, xx + 2 * e, .05, 0)):
                    s.face([(x0, 0, z0), (x1, 0, z1), (x1, h, z1), (x0, h, z0)], jit(c, .04))
            s.face([(w / 2, 0, -.005), (-w / 2, 0, -.005), (-w / 2, h, -.005), (w / 2, h, -.005)], mul(c, .7))
    for x in (-3.4, -1.1, 1.2, 3.4):
        s.box(.12, 2.5, .12, (x, 0, -.08), "pine2", skip="b")
    s.tube([(-W / 2, 2.55, -.08), (0, 2.5, -.08), (W / 2, 2.55, -.08)], .012, "steel2", 3)


@piece(A, "flCrane", limit=1300)
def crane(s, _):
    """The magnet crane: its mast at (-2, -2), a car's bonnet still stuck to the magnet at (2.4, .9)."""
    y = C("#a8802a")
    s.box(2.0, .5, 1.6, (-2, .25, -2), "iron2")
    for q in (-1, 1):
        s.box(2.4, .5, .4, (-2, 0, -2 + q * .8), "black", skip="b")
    s.box(1.3, 1.5, 1.2, (-2, .75, -2), y, skip="b")
    s.panel(.9, .7, (-2, 1.75, -1.395), "glass2")
    s.box(1.0, .8, .9, (-2.9, .8, -2.3), "rust")
    a, b = (-1.9, 2.2, -1.9), (2.4, 7.2, .9)
    along = lambda t, o: (a[0] + (b[0] - a[0]) * t + o[0], a[1] + (b[1] - a[1]) * t + o[1], a[2] + (b[2] - a[2]) * t + o[2])
    for o in ((-.2, 0, .3), (.2, 0, -.3), (-.25, .45, 0)):
        s.bar(along(0, o), along(1, (o[0] * .3, o[1] * .3, o[2] * .3)), .07, y)
    for k in range(9):
        t, u = k / 9, (k + 1) / 9
        for p, q in (((-.2, 0, .3), (-.25, .45, 0)), ((-.25, .45, 0), (.2, 0, -.3)), ((.2, 0, -.3), (-.2, 0, .3))):
            f, g_ = 1 - .7 * t, 1 - .7 * u
            s.line(along(t, tuple(e * f for e in p)), along(u, tuple(e * g_ for e in q)), .045, mul(y, .85))
    s.line((-2.6, 2.3, -2.4), b, .03, "iron2")
    s.line(b, (2.4, 3.9, .9), .04, "iron2")
    s.lathe((2.4, 3.45, .9), [(.75, 0), (.78, .1), (.72, .26), (.3, .34), (.1, .46)], "iron2", 12)
    s.lathe((2.4, 3.449, .9), [(.75, 0), (.01, .001)][::-1], "iron", 12, top=False)
    s.box(1.3, .05, 1.0, (2.45, 3.36, .95), "wine", rot=(9, 20, 6), skip="")


# -- the clear-cut -------------------------------------------------------------------------------------------------
@piece(A, "flCutA", "flCutB", "flCutC", mud=.2, limit=1900)
def clearcut(s, name):
    k = "ABC".index(name[-1])
    spots = [((-2.2, -1.8), (1.4, -2.3), (2.4, 1.1), (-.6, 1.9), (-2.7, 1.2)), ((-1.0, -2.4), (2.5, -1.0), (-2.5, .4), (1.2, 2.4)), ((2.3, -2.3), (-2.3, -1.2), (-.2, .4), (2.4, 2.0), (-2.4, 2.4))][k]
    for i, (x, z) in enumerate(spots):
        r, h = R.uniform(.38, .72), R.uniform(.45, .95)
        n = 9
        ring = [(math.sin(TAU * q / n), math.cos(TAU * q / n), R.uniform(.92, 1.08)) for q in range(n)]
        for q in range(n):
            a, b = ring[q], ring[(q + 1) % n]
            c = jit(C("bark"), .18)
            fl = lambda e, j_: r * e[2] * (1.5 if j_ % 2 else 1.22)
            s.face([(x + a[0] * fl(a, q), 0, z + a[1] * fl(a, q)), (x + b[0] * fl(b, q + 1), 0, z + b[1] * fl(b, q + 1)), (x + b[0] * r * b[2], h, z + b[1] * r * b[2]), (x + a[0] * r * a[2], h, z + a[1] * r * a[2])], c)
        s.face([(x + a[0] * r * a[2], h, z + a[1] * r * a[2]) for a in ring], jit(C("cut"), .1))
        for f, d in ((.72, .8), (.42, .9)):                               # its rings
            s.face([(x + a[0] * r * f, h + .004 / f, z + a[1] * r * f) for a in ring], mul(C("cut"), d), "flat")
        s.box(r * .5, .16, .06, (x + r * .3, h - .02, z - r * .4), "cut", rot=(-18, 20, 0), taper=(.7, .3), skip="b")  # the hinge, torn
    def slash(x, z, m):
        for _ in range(m):
            a, L = R.uniform(0, TAU), R.uniform(.7, 1.5)
            p = (x + R.uniform(-.5, .5), R.uniform(.04, .4), z + R.uniform(-.5, .5))
            s.bar(p, (p[0] + math.cos(a) * L, max(.03, p[1] + R.uniform(-.2, .4)), p[2] + math.sin(a) * L), R.uniform(.05, .11), jit(C("log"), .18))
        for q in range(5):
            s.bough((x + R.uniform(-.6, .6), .25, z + R.uniform(-.6, .6)), R.uniform(0, 360), R.uniform(.6, 1.0), .2, ("#5e4a2a", "fir2")[q % 2], both=False)
    slash(*((.2, -.4), (.2, .1), (.6, -1.4))[k], 9)
    if k == 1:                                                            # a snag, snapped; an axe left in a stump
        s.trunk([(-1.8, 0, 2.4), (-1.75, 1.6, 2.38), (-1.62, 2.9, 2.3)], .42, .3, "bark2", 8)
        for q in range(6):
            a = TAU * q / 6
            s.lathe((-1.62 + math.cos(a) * .2, 2.85, 2.3 + math.sin(a) * .2), [(.1, 0), (.004, R.uniform(.35, .9))], "cut", 4, top=False)
    if k == 2:
        s.logbar((-1.4, .26, -2.7), (1.3, .26, -1.9), .26, moss=.2)
        s.box(.06, .72, .04, (-.2, .72, .42), "oak", rot=(-40, 20, 0))
        s.box(.05, .2, .26, (-.2, .66, .4), "steel2", rot=(-40, 20, 0))
    if k == 0:
        s.box(.3, .24, .2, (.9, 0, 2.2), "red2")                          # a jerrican, orange tape on a stake
        s.tube([(.9, .24, 2.2), (.98, .33, 2.2)], .025, "black", 5)
        s.bar((2.9, 0, -2.9), (2.9, 1.1, -2.9), .05, "pine2")
        s.leaf([(2.9, .95, -2.9), (3.2, .82, -2.8), (3.22, .92, -2.8), (2.9, 1.04, -2.9)], "orange")
    s.leaves(16, 3.2, 3.2, .012, ("cut", "#8a6a3e", "#5e4a2a"), .1)       # chips
    for _ in range(4):
        s.weeds(R.uniform(-3, 3), R.uniform(-3, 3), 0, 4, .5)
    s.fern((R.uniform(-2.8, -2.2), 0, -2.9), .6, 5)


# -- the log deck ------------------------------------------------------------------------------------------------------
@piece(A, "flLogsA", "flLogsB", limit=1500)
def logs(s, name):
    """Along x, the space's whole length: the rows run on into the next."""
    b = name[-1] == "B"
    s.box(.3, .22, 6.2, (-2.4, 0, 0), "log2", skip="b")
    s.box(.3, .22, 6.2, (2.4, 0, 0), "log2", skip="b")
    top = 0
    for row in range(3):
        m = 6 - row - (1 if b and row == 2 else 0)
        for k in range(m):
            z, y = -2.6 + k * 1.03 + row * .515, .7 + row * .86
            r = R.uniform(.42, .53)
            x0, x1 = -W / 2 + R.uniform(.02, .3), W / 2 - R.uniform(.02, .3)
            s.logbar((x0, y, z), (x1, y + R.uniform(-.02, .02), z), r, ("log", "log2", "bark")[(k + row) % 3], 9, r1=r * R.uniform(.88, 1), moss=.12)
            top = y + r
            if R.random() < .4:                                           # a scaler's mark on the butt
                s.panel(.16, .16, (x1 + .012, y, z), "orange", rot=(0, 90, 45))
    for x in (-1.6, 1.6):                                                 # chains over the lot, a bar to twist them
        pts = [(x, .1, -3.2), (x, .9, -3.2), (x, 2.1, -2.1), (x, 2.98, -1.0), (x, 3.0, 1.0), (x, 2.1, 2.15), (x, .9, 3.2), (x, .1, 3.2)]
        s.tube(pts, .035, "iron2", 4)
    for q in (-1, 1):
        for x in (-2.9, 2.9):
            s.bar((x, 0, q * 3.3), (x, 1.5, q * 3.36), .1, "iron2")
    if b:
        s.crow(.4, 3.0, .1, 40)
        s.splat(.35, .16, (-.5, 2.98, .55), "blood2", 8, .3)
    s.leaves(12, 3.2, 3.3, .012, ("bark", "cut", "#5e4a2a"), .12)


# -- the quarantine camp -----------------------------------------------------------------------------------------------
@piece(A, "flTentA", "flTentB", mud=.4, limit=1500)
def qtent(s, name):
    """A white frame tent. B: lit from within, someone's shadow on it."""
    lit = name[-1] == "B"
    c = C("white2") if not lit else mix(C("white2"), G["window2"], .45)
    kind = "glow" if lit else None
    k_ = .34 if lit else 1
    s.box(4.4, .06, 5.0, (0, 0, -.2), "ply2", skip="b")
    L, w, e, r = 4.4, 1.9, 1.7, 2.75                                      # length on z, half width, eave, ridge
    z0, z1 = -2.4, 2.0
    n = 4
    for i in range(n):
        a, b = z0 + L * i / n, z0 + L * (i + 1) / n
        for q in (-1, 1):
            sag = .06
            p = [(q * w, e, a), (q * w, e, b), (0, r, b), (0, r, a)]
            m = [(q * w / 2, (e + r) / 2 - sag, a), (q * w / 2, (e + r) / 2 - sag, b)]
            lo, hi = [p[1], p[0], m[0], m[1]], [m[1], m[0], p[3], p[2]]
            for f_ in (lo, hi):
                s.face(f_[::-1] if q < 0 else f_, mul(jit(c, .05), k_ * 1.05), kind)
            g_ = [(q * w, .06, a), (q * w, .06, b), (q * w, e, b), (q * w, e, a)]
            s.face(g_[::-1] if q > 0 else g_, mul(jit(c, .05), k_ * .85), kind)
    s.face([(w, .06, z0), (-w, .06, z0), (-w, e, z0), (0, r, z0), (w, e, z0)], mul(c, k_ * .8), kind)
    for q in (-1, 1):
        s.face([(q * w, .06, z1), (q * w, e, z1), (0, r, z1), (q * .5, .06, z1)][::q], mul(c, k_ * .9), kind)
        s.leaf([(q * .5, .06, z1 + .01), (q * 1.0, .06, z1 + .5), (q * .5, 1.7, z1 + .12), (q * .1, 2.35, z1 + .01)], mul(c, .9))
        s.tube([(q * w, .06, z1 + .02), (q * w, e, z1 + .02), (0, r, z1 + .02)], .03, "steel2", 4)
        for z in (z0, z1):
            s.line((q * w, e, z), (q * 3.0, 0, z + (.5 if z > 0 else -.4)), .02, "rope")
            s.bar((q * 3.0, .16, z + (.5 if z > 0 else -.4)), (q * 3.06, 0, z + (.54 if z > 0 else -.44)), .035, "iron2")
    s.face([(-.5, .06, z1 - .03), (.5, .06, z1 - .03), (0, r - .1, z1 - .03)], glow("window2", .8) if lit else "#0a0c0c", "glow" if lit else None)
    if lit:
        s.lamp(0, 1.2, 2.8, "warm", 1.4, 2.8)
        for q in (1,):                                                    # leaning over a table, on the side wall
            x = w + .012
            blob = [(-.9, .1), (-.35, .1), (-.3, .8), (-.05, 1.05), (.2, .95), (.25, 1.05), (-.05, 1.25), (-.02, 1.45), (-.2, 1.58), (-.38, 1.45), (-.4, 1.25), (-.7, .95)]
            s.face([(x, y, -z) for z, y in blob], "#6d6a55", "flat")
    s.box(.46, .46, .012, (0, 2.0, z1 + .06), "red2", rot=(0, 0, 45), skip="b")   # the mark
    s.box(.38, .38, .012, (0, 2.06, z1 + .07), "yellow", rot=(0, 0, 45), skip="b")
    for x, z, cc in ((-2.7, 1.3, "yellow"), (-2.7, .6, "yellow"), (2.6, -1.3, "blue")):     # drums
        s.lathe((x, 0, z), [(.27, 0), (.27, .28), (.285, .3), (.27, .32), (.27, .8), (.25, .8), (.24, .77)], cc, 9)
    s.box(.02, .24, .24, (-2.42, .3, 1.3), "black", rot=(45, 0, 0), skip="b")
    s.box(.9, .5, .5, (2.5, 0, 1.4), "steel2", rot=(0, 10, 0))            # a generator, its cable
    s.box(.3, .2, .4, (2.5, .5, 1.4), "red2", rot=(0, 10, 0))
    s.tube([(2.1, .1, 1.4), (1.7, .02, 1.9), (2.0, .02, 2.4), (1.0, .02, 2.5), (.4, .07, 2.0)], .02, "orange", 3)
    s.bag(-2.4, 2.6, 0, .28, "bag2")
    s.bag(-1.9, 2.8, 0, .24)
    s.splat(.3, .5, (.1, .066, 2.15), "blood2" if not lit else "dirt2", 9, .3)


@piece(A, "flQFence", mud=.3, limit=700)
def qfence(s, _):
    """Along x, 7 long: chain-link, tarps on some of it, tape on the rest."""
    s.chainlink((-W / 2, 0), (W / 2, 0), 2.2, True)
    s.leaf([(-3.3, .15, .04), (-1.2, .2, .05), (-1.2, 2.1, .04), (-3.3, 2.15, .04)], "#3f5a4a", None)
    s.leaf([(-1.2, 1.04, .05), (1.2, .94, .06), (1.2, 1.06, .06), (-1.2, 1.16, .05)], "yellow", None)
    s.leaf([(1.2, .94, .06), (3.5, 1.08, .05), (3.5, 1.2, .05), (1.2, 1.06, .06)], "yellow", None)
    for k in range(7):
        x = -1.0 + k * .62
        s.panel(.13, .11, (x, 1.06 - .04 * math.sin(k), .066), "black", rot=(0, 0, 12))


@piece(A, "flQSign")
def qsign(s, _):
    """Wired to the fence, facing +z."""
    s.box(2.4, .8, .03, (0, 1.15, .06), "yellow", skip="k")
    s.box(2.4, .06, .034, (0, 1.17, .062), "black", skip="k")
    s.box(2.4, .06, .034, (0, 1.87, .062), "black", skip="k")
    s.text("BIOHAZARD", .24, (.14, 1.55, .084), "black", fit=1.75)
    s.text("KEEP OUT", .2, (.14, 1.28, .084), "red2", fit=1.75)
    for k in range(3):
        a = TAU * k / 3 + .5
        s.tube([(-1.0 + math.cos(a) * .09 + math.cos(TAU * i / 7) * .09, 1.55 + math.sin(a) * .09 + math.sin(TAU * i / 7) * .09, .09) for i in range(7)], .016, "black", 3, closed=True)


# -- the coast ------------------------------------------------------------------------------------------------------------
@piece(A, "flStackA", "flStackB", limit=2400)
def seastack(s, name):
    """Basalt, column on column, out of the surf (from 2.5 under it): gulls' white on the ledges, a dead spruce on top."""
    b = name[-1] == "B"
    top = 13.5 if b else 15.5
    tiers = [(-2.5, 3.2, 11), (1.4, 2.9, 10), (4.6, 2.45, 9), (8.0, 1.95, 8), (11.0, 1.5, 6)]
    for i, (y, r, n) in enumerate(tiers):
        y1 = tiers[i + 1][0] + .2 if i < 4 else top
        ox, oz = R.uniform(-.25, .25), R.uniform(-.25, .25)
        for k in range(n):                                                # six-sided pillars, shoulder to shoulder
            a = TAU * k / n + R.uniform(-.1, .1)
            rr = r * .72
            x, z = ox + math.cos(a) * rr, oz + math.sin(a) * rr
            h = y1 - y + R.uniform(-.5, 1.1)
            w = r * TAU * .72 / n * .72
            c = jit(C(("#565b5d", "#494e51", "#626663")[k % 3]), .1)
            wet = mul(c, .6)
            s.lathe((x, y, z), ([(w * 1.12, 0, wet), (w * 1.08, 3.4 + R.uniform(-.3, .4))] if i == 0 else [(w * 1.05, 0)]) + [(w * R.uniform(.9, 1.0), h)], c, 6)
            if R.random() < .4 and i > 0:
                s.splat(w * .8, w * .7, (x, y + h + .01, z), "#a9a99d", 6, .2)
                p = (x + math.cos(a) * w * .93, y + h, z + math.sin(a) * w * .93)
                s.line(p, (p[0] + math.cos(a) * .06, p[1] - R.uniform(.7, 1.8), p[2] + math.sin(a) * .06), .16, "#a9a99d")
        s.lathe((ox, y, oz), [(r * .75, 0), (r * .7, y1 - y + .3)], "#494e51", 7)
    s.lathe((0, top - .1, 0), [(1.75, 0), (1.9, .3), (1.3, .65), (.4, .8)], "#46532f", 9)
    for k in range(9):
        a = TAU * k / 9
        s.fern((math.cos(a) * 1.3, top + .2, math.sin(a) * 1.3), .55, 4, "fern2", .4) if k % 3 == 0 else s.weeds(math.cos(a) * 1.5, math.sin(a) * 1.5, top + .1, 4, .6)
    lean = 1.8 if b else 1.3
    s.trunk([(.1, top + .5, .1), (.1 + lean * .4, top + 2.6, .2), (.1 + lean, top + 5.6, .4)], .2, .05, "#8a8478", 6)
    for t, a, L in ((.35, .4, 1.3), (.5, 2.9, 1.1), (.65, 4.6, 1.0), (.8, 1.2, .8), (.9, 3.6, .6)):
        x, y = .1 + lean * t, top + .5 + 5.1 * t
        s.tube([(x, y, .3), (x + math.cos(a) * L * .6, y + .1, .3 + math.sin(a) * L * .6), (x + math.cos(a) * L, y + .5, .3 + math.sin(a) * L)], .045, "#8a8478", 4, r1=.012)
    s.crow(.1 + lean * .8, top + 4.9, .35, 60)
    for k in range(5):                                                    # gulls, asleep on it
        a, i = R.uniform(0, TAU), 1 + k % 3
        y, r = tiers[i + 1][0] + .5, tiers[i][1] * .72
        s.ball(.13, (math.cos(a) * r, y + .5, math.sin(a) * r), "white", (1.5, .8, .8), 6, 4)


@piece(A, "flDock", limit=1300)
def dock(s, _):
    """Along x, seven metres: its deck at 1.15."""
    n = 16
    for k in range(n):
        if k == 10:
            continue
        w = W / n
        s.box(w - .03, .08, 4.2 + R.uniform(-.12, .12), (-W / 2 + w * (k + .5), 1.07 + R.uniform(-.012, .012), 0), jit(C("grey"), .16), skip="b")
    for z in (-1.7, 0, 1.7):
        s.box(W, .2, .16, (0, .87, z), "grey2", skip="lr")
    for x in (-2.9, .6):
        for z in (-1.95, 1.95):
            h = R.uniform(4.4, 5.0)
            s.lathe((x, -3, z), [(.22, 0, C("#26302a")), (.2, 3.5), (.17, h)], "grey2", 7)
            s.lathe((x, .2, z), [(.235, 0), (.24, .35)], "#8c8c7c", 7, top=False)   # barnacles to the tide line
        s.bar((x, -.6, -1.9), (x, .8, 1.9), .12, "grey2")
    for q in range(3):
        s.tube([(.6 + math.cos(TAU * k / 9) * .2, 1.5 + q * .06, 1.95 + math.sin(TAU * k / 9) * .2) for k in range(9)], .03, "rope", 3, closed=True)
    s.tyre((-.8, .95, 2.18), (0, 0, 1), .32, .18, 9)
    s.splat(.5, .34, (1.7, 1.16, .5), "#2a3432", 9, .3)


@piece(A, "flPots", limit=1500)
def crabpots(s, _):
    """On a deck (its top at 0): crab pots, floats, a net over a rail."""
    def pot_(x, y, z, a):
        with s.at(x, y, z, ry=a):
            for yy in (.02, .42):
                s.tube([(math.cos(TAU * k / 9) * .42, yy, math.sin(TAU * k / 9) * .42) for k in range(9)], .02, "rust", 3, closed=True)
            for k in range(9):
                t, u = TAU * k / 9, TAU * (k + 1) / 9
                p, q = (math.cos(t) * .42, math.sin(t) * .42), (math.cos(u) * .42, math.sin(u) * .42)
                s.line((p[0], .02, p[1]), (q[0], .42, q[1]), .012, "net")
                s.line((q[0], .02, q[1]), (p[0], .42, p[1]), .012, "net")
                if k % 3 == 0:
                    s.line((p[0], .42, p[1]), (-p[0], .42, -p[1]), .012, "net")
            s.box(.24, .1, .1, (0, .03, 0), "cardboard")
    pot_(-1.6, 0, -.9, 0)
    pot_(-1.5, .45, -.86, 20)
    pot_(-.65, 0, -1.0, 40)
    pot_(1.9, 0, -.8, 10)
    for x, z, c in ((-2.3, .3, "orange"), (-2.05, .55, "white"), (2.6, -.2, "red"), (.2, -1.3, "orange")):
        s.ball(.15, (x, .14, z), c, (1, 1.15, 1), 8, 5)
    for x in (-2.4, .1):
        s.bar((x, 0, 1.75), (x, 1.05, 1.75), .08, "grey2")
    s.bar((-2.6, 1.0, 1.75), (.3, 1.0, 1.75), .06, "grey2")
    for k in range(9):                                                    # the net
        x = -2.4 + k * .3
        s.line((x, 1.04, 1.8), (x + .3, .12, 1.92), .014, "net")
        s.line((x + .3, 1.04, 1.8), (x, .12, 1.92), .014, "net")
    s.leaf([(-1.5, .02, 1.6), (-.4, .02, 1.55), (-.3, 1.0, 1.79), (-1.6, 1.0, 1.79)], "#41504a", None)
    s.lathe((1.2, 0, .9), [(.17, 0), (.2, .3), (.19, .3), (.17, .2, C("#4a1512"))], "steel2", 8)


@piece(A, "flBoathouse", limit=2600)
def boathouse(s, _):
    """On the deck (its top at 0), 5 along x, its middle at z -1; and a skiff, sunk, at (2.6, -1.3, 2.6)."""
    L, D, h = 5.0, 4.2, 2.7
    z1 = -1 + D / 2
    door = [(1.1, 3.5, 0, 2.3)]
    with s.at(-L / 2, 0, z1):
        s.siding(L, 0, h, "sage", door + [(4.0, 4.7, 1.1, 1.9)], .3, worn=.3)
    with s.at(L / 2, 0, -1 - D / 2, ry=180):
        s.siding(L, 0, h, "sage", (), .36, worn=.3)
    for q in (-1, 1):
        with s.at(q * L / 2, 0, -1 + q * D / 2, ry=q * 90):
            s.siding(D, 0, h, "sage", (), .36, worn=.3)
            s.siding(D, h, h + 1.35, "sage", (), .34, worn=.3, gable=lambda y: ((y - h) / 1.4 * D / 2, D - (y - h) / 1.4 * D / 2))
    for q in (-1, 1):
        for w in (0, D):
            s.box(.12, h, .12, (q * L / 2, 0, -1 - D / 2 + w), "cream2", skip="b")
    n = 9                                                                 # the roof: tin, a sheet slipped
    for q in (-1, 1):
        for k in range(n):
            x0 = -2.75 + 5.5 * k / n
            x1 = x0 + 5.5 / n
            dz = .25 if (q, k) == (1, 6) else 0
            c = jit(C("steel2" if (k + q) % 4 else "rust"), .1)
            f_ = [(x0, h - .14, -1 + q * (D / 2 + .3) + dz), (x1, h - .14, -1 + q * (D / 2 + .3) + dz), (x1, h + 1.42, -1 + dz * .3), (x0, h + 1.42, -1 + dz * .3)]
            s.face(f_ if q > 0 else f_[::-1], c)
            s.face(f_[::-1] if q > 0 else f_, mul(c, .5))
    s.box(5.55, .08, .24, (0, h + 1.39, -1), "steel2")
    s.panel(2.4, 2.3, (-.2, 1.15, z1 - .3), "#07090a")                    # big doors: one open, one off its track
    s.box(1.25, 2.3, .06, (-2.05, .02, z1 + .1), "#6b4b34", skip="b")
    s.box(1.25, 2.25, .06, (.7, .0, z1 + .14), "#6b4b34", rot=(0, 0, -5), skip="b")
    s.box(4.4, .1, .1, (-.6, 2.36, z1 + .08), "iron2")
    s.window(.7, .8, (1.85, 1.1, z1), "lit", "cream2", (2, 2))
    s.lamp(1.85, 1.5, z1 + .7, "warm", 1.1, 2.2)
    s.box(1.7, .4, .05, (-.2, 2.62, z1 + .1), "white2")
    s.text("BOATS", .24, (-.2, 2.7, z1 + .13), "navy", fit=1.4)
    for k in range(3):                                                    # oars, a lifebelt on the wall
        s.bar((2.45 + k * .1, .0, z1 + .25), (2.35 + k * .05, 2.2, z1 + .06), .04, "oak")
    s.tube([(1.86 + math.cos(TAU * k / 10) * .25, .62 + math.sin(TAU * k / 10) * .25, z1 + .08) for k in range(10)], .06, "white", 5, closed=True)
    s.crow(-1.8, h + 1.47, -1, 90)
    with s.at(2.7, -1.35, 2.75, ry=-24, rx=9, rz=16):                     # the skiff
        st = [(-1.7, .55, .1), (-.6, .68, 0), (.6, .64, 0), (1.75, .04, .25)]
        for (xa, wa, ya), (xb, wb, yb) in zip(st, st[1:]):
            for q in (-1, 1):
                o = [(xa, .5 + ya * .5, q * wa), (xb, .5 + yb * .6, q * wb), (xb, ya * 0 + yb, q * wb * .55), (xa, ya, q * wa * .55)]
                s.leaf(o, "#5f7480")
            s.leaf([(xa, ya, -wa * .55), (xa, ya, wa * .55), (xb, yb, wb * .55), (xb, yb, -wb * .55)], "grey2")
        s.leaf([(-1.7, .55, -.55), (-1.7, .55, .55), (-1.7, .1, .3), (-1.7, .1, -.3)], "#5f7480")
        for x in (-.8, .3):
            s.box(.24, .04, 1.2, (x, .38, 0), "grey")


# -- the Old Clocktower ----------------------------------------------------------------------------------------------------
@piece("tower", "clocktower", mud=.4, limit=7000)
def clocktower(s, _):
    """Two spaces square, its door to the front. The dials (radius 2.7, their middles 20.5 up and 4.84 out), their rings
    and hands are live. Heights as render/clocktower.js."""
    ST, SK = mul(C("stone"), 1.45), mul(C("stone2"), 1.45)
    # Steps and plinth.
    for k, (w, y0, y1) in enumerate(((12.6, -1, .4), (11.8, .4, .8), (11.0, .8, 1.2))):
        for a in range(4):
            with s.at(ry=a * 90):
                m = 7
                for q in range(m):
                    x0, x1 = -w / 2 + w * q / m, -w / 2 + w * (q + 1) / m
                    c = jit(SK, .1)
                    s.face([(x0, y0, w / 2), (x1, y0, w / 2), (x1, y1, w / 2), (x0, y1, w / 2)], c)
                    e = 1 - (.8 if k < 2 else 2.6) / w
                    s.face([(x0, y1, w / 2), (x1, y1, w / 2), (x1 * e, y1, w / 2 * e), (x0 * e, y1, w / 2 * e)], mul(c, 1.15))
    # The shaft, course by course, gone green low down; buttresses at the corners.
    H = 8.4 / 2
    y, r = 1.2, 0
    while y < 16.2:
        h = min(R.uniform(.85, 1.15), 16.3 - y)
        for a in range(4):
            with s.at(ry=a * 90):
                cuts = [-3.5] + sorted(R.uniform(-2.6, 2.6) for _ in range(3)) + [3.5]
                for x0, x1 in zip(cuts, cuts[1:]):
                    if x1 - x0 < .1:
                        continue
                    c = jit(ST, .13)
                    if y < 4 and R.random() < .45:
                        c = mix(c, P["moss2"], .45)
                    o = R.choice((0, 0, .03))
                    s.face([(x0, y, H + o), (x1, y, H + o), (x1, y + h, H + o), (x0, y + h, H + o)], c)
        y += h
        r += 1
    for a in range(4):
        with s.at(ry=a * 90):
            with s.at(H, 0, H):
                y = 1.2
                for w, y1 in ((2.1, 5.2), (1.75, 11.2), (1.4, 16.1)):
                    m = round((y1 - y) / 1.0)
                    for k in range(m):
                        s.box(w, (y1 - y) / m, w, (0, y + (y1 - y) * k / m, 0), jit(SK, .13), skip="b" if k == m - 1 else "bt")
                    s.box(w * 1.06, .3, w * 1.06, (0, y1, 0), mul(SK, 1.15), taper=.72, skip="b")
                    y = y1 + .0
    for yb in (5.4, 11.4):
        for a in range(4):
            with s.at(ry=a * 90):
                s.box(6.9, .3, .26, (0, yb, H + .1), mul(SK, 1.2), skip="klr")
    # Windows: tall slits under pointed heads; two of them lit where nobody lives.
    for a in range(4):
        with s.at(ry=a * 90):
            for yw in (7.3, 13.0):
                lit = (a, yw) in ((0, 13.0), (1, 7.3))
                pts = [(-.36, yw), (.36, yw), (.36, yw + 1.8), (0, yw + 2.45), (-.36, yw + 1.8)]
                s.face([(x, y_, H + .05) for x, y_ in pts], glow("window2", .55) if lit else "#08090b", "glow" if lit else "flat")
                s.box(.05, 2.2, .05, (0, yw, H + .07), "iron2", skip="kb")
                for q in (-1, 1):
                    s.box(.2, 1.8, .2, (q * .46, yw, H + .04), mul(SK, 1.15), skip="bkt")
                    s.bar((q * .46, yw + 1.8, H + .06), (0, yw + 2.62, H + .06), .2, mul(SK, 1.15))
                s.box(1.3, .16, .34, (0, yw - .16, H + .08), mul(SK, 1.2), skip="k")
    # The door: oak and iron under an arch, three steps, a lantern each side; one of them out.
    z = H + .04
    s.prism([(-1.05, 1.2), (1.05, 1.2), (1.05, 3.6)] + [(1.05 * math.cos(math.pi * k / 8), 3.6 + 1.05 * math.sin(math.pi * k / 8)) for k in range(1, 8)] + [(-1.05, 3.6)], z, z + .05, "walnut2", caps="f")
    for k in range(5):
        s.panel(.03, 2.9, (-.7 + k * .35, 2.7, z + .056), "black")
    for yy in (1.7, 3.1):
        s.box(1.9, .12, .05, (0, yy, z + .06), "iron2", skip="k")
    s.tube([(.55 + math.cos(TAU * k / 7) * .12, 2.45 + math.sin(TAU * k / 7) * .12, z + .1) for k in range(7)], .022, "iron2", 4, closed=True)
    s.box(1.9, .18, .05, (0, 2.1, z + .1), "pine2", rot=(0, 0, 17), skip="")   # somebody boarded it. From this side.
    for k in range(9):
        a0, a1 = math.pi * k / 9, math.pi * (k + 1) / 9
        q = lambda a_, rr: (rr * math.cos(a_), 3.6 + rr * math.sin(a_))
        s.prism([q(a0, 1.1), q(a0, 1.55), q(a1, 1.55), q(a1, 1.1)], z, z + (.34 if k == 4 else .24), jit(mul(SK, 1.2), .1), caps="f")
    for q in (-1, 1):
        for k in range(3):
            s.box(.45, .8, .28, (q * 1.32, 1.2 + k * .8, z + .12), jit(mul(SK, 1.2), .1), skip="bkt")
        s.box(.06, .06, .5, (q * 2.1, 3.7, z + .24), "iron2")
        with s.at(q * 2.1, 3.0, z + .46):
            s.lathe((0, 0, 0), [(.08, 0), (.13, .08), (.16, .42), (.2, .46), (.05, .64)], "iron2", 6)
            for a in range(3):
                with s.at(ry=-60 + a * 60):
                    s.panel(.13, .3, (0, .25, .142), glow("lamp", .95) if q > 0 else "glass2", kind="glow" if q > 0 else None)
    s.lamp(2.1, 3.1, z + .9, "warm", 1.8, 4.5)
    for k in range(3):
        s.box(3.4 - k * .4, .4, .45, (0, k * .4 - .0, 6.5 - k * .4), jit(ST, .06), skip="bk")
    s.box(1.5, .7, .05, (-3.0, 2.0, z + .02), "brass2", skip="k")           # its plaque
    s.text("1888", .3, (-3.0, 2.2, z + .05), "ink", fit=1.0)
    # Ivy up one corner; a crack down another face.
    for k in range(44):
        t = R.random() ** 1.5
        x, y_ = 3.3 - R.uniform(0, 2.2) * (1 - t), 1.3 + t * 8.5
        s.leaf([(x, y_, H + .1), (x + .26, y_ - .1, H + .2), (x + .1, y_ - .34, H + .24), (x - .16, y_ - .16, H + .18)], jit(C("fern2"), .25))
    with s.at(ry=90):
        p = [(-.9, 6.2), (-.6, 5.0), (-1.0, 4.1), (-.5, 3.0), (-.8, 1.5)]
        for a_, b_ in zip(p, p[1:]):
            s.line((*a_, H + .045), (*b_, H + .045), .1, "#1c1a18", "flat")
    # The cornice under the clock stage, on brackets.
    s.box(9.0, .3, 9.0, (0, 16.2, 0), mul(SK, .8), skip="t")
    s.box(10.0, .5, 10.0, (0, 16.5, 0), "#3f3a33", skip="")
    for a in range(4):
        with s.at(ry=a * 90):
            for k in range(6):
                s.box(.3, .6, .5, (-3.3 + k * 1.32, 15.9, H + .24), "#3f3a33", skip="kt", taper=(1, 1))
    # The clock stage: clapboard, half its paint left; the dial's place is left out of the boards.
    SW = 9.4 / 2
    for a in range(4):
        with s.at(ry=a * 90):
            with s.at(-SW, 0, SW):
                s.siding(SW * 2, 17.0, 24.0, "#a39f8c", [(SW - 1.8, SW + 1.8, 18.7, 22.3)], .5, worn=.1)
            for q in (-1, 1):
                s.box(.42, 7.0, .12, (q * (SW - .19), 17.0, SW + .05), "#4a443b", skip="bkt")
            for k in range(20):                                           # a dark round behind the dial, a heavy frame
                t0, t1 = TAU * k / 20, TAU * (k + 1) / 20
                P_ = lambda t, rr: (math.sin(t) * rr, 20.5 + math.cos(t) * rr)
                s.prism([P_(t1, 2.78), P_(t1, 3.2), P_(t0, 3.2), P_(t0, 2.78)], SW, SW + (.24 if k % 5 else .3), "#4a443b", caps="f")
            for q in (-1, 1):
                for yy in (17.45, 23.0):
                    s.box(1.0, .5, .05, (q * 3.75, yy, SW + .06), "#4a443b", skip="k")
    s.box(10.3, .22, 10.3, (0, 24.0, 0), "#4a443b", skip="")
    s.box(9.7, .4, 9.7, (0, 24.22, 0), "#3f3a33", skip="b", taper=.92)
    # The belfry: open on every side; the bell, green, hangs still.
    B = 3.3
    y0, y1 = 24.6, 28.5
    s.box(6.6, .06, 6.6, (0, y0, 0), "grey2", skip="b")
    for a in range(4):
        with s.at(ry=a * 90):
            s.box(.85, y1 - y0, .85, (B - .12, y0, B - .12), jit(C("#a39f8c"), .05), skip="bt")
            m = 8
            for k in range(m):                                            # the arch between the posts
                t0, t1 = math.pi * k / m, math.pi * (k + 1) / m
                q = lambda t: (math.cos(t) * 2.7, y1 - 1.7 + 1.35 * math.sin(t))
                s.prism([q(t0), (q(t0)[0], y1), (q(t1)[0], y1), q(t1)], B - .2, B + .1, "#a39f8c", caps="fk", skip=(0, 1, 2))
            s.box(5.6, .09, .1, (0, y0 + 1.0, B), "#4a443b", skip="lr")
            for k in range(10):
                if (a, k) not in ((0, 6), (0, 7), (2, 3)):
                    s.box(.09, 1.0, .07, (-2.4 + k * .53, y0, B), "#4a443b", skip="bt")
    s.bar((-B, y1 - .35, 0), (B, y1 - .35, 0), .3, "oak2")
    s.lathe((0, y0 + 1.35, 0), [(1.2, 0), (1.12, .12), (.84, .55), (.7, 1.15), (.6, 1.6), (.3, 1.85), (.12, 1.95)], "#4f6b5c", 14)
    s.lathe((0, y0 + 1.36, 0), [(.0, .5), (1.12, 0)], "#1a201c", 14, top=False)
    s.tube([(0, y0 + 1.9, 0), (0, y0 + 1.05, 0)], .06, "iron2", 5)
    s.ball(.17, (0, y0 + 1.0, 0), "iron2", n=7, m=5)
    s.tube([(.5, y1 - .4, .5), (.55, y0 + 1.2, .6), (.5, y0 + .1, .5)], .025, "rope", 3)
    s.box(7.9, .28, 7.9, (0, y1, 0), "#4a443b", skip="")
    s.box(7.4, .22, 7.4, (0, y1 + .28, 0), "#3f3a33", skip="b")
    # The spire: shingles, row on row, some gone; a little louvred window each side; the vane.
    ys, n = 29.0, 13
    prof = lambda t: 3.95 * (1 - t) ** 1.0 + .1 + .35 * max(0, .18 - t) / .18
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        a0, a1 = prof(t0), prof(t1)
        h0, h1 = ys + 9 * t0, ys + 9 * t1
        for a in range(4):
            with s.at(ry=a * 90):
                m = max(1, round(6 * (1 - t0)))
                for q in range(m):
                    if R.random() < .05 and k > 1:
                        c = C("walnut2")
                    else:
                        c = jit(C("#4b4a54"), .2)
                    e0, e1 = -1 + 2 * q / m, -1 + 2 * (q + 1) / m
                    o = .07
                    s.face([(e0 * (a0 + o), h0, a0 + o), (e1 * (a0 + o), h0, a0 + o), (e1 * a1, h1, a1), (e0 * a1, h1, a1)], c)
    for a in range(4):
        with s.at(ry=a * 90):
            z_ = prof(.2) + .02
            with s.at(0, 30.7, z_ - .25):
                s.box(1.0, 1.1, .7, (0, 0, .1), "#a39f8c", skip="bk")
                for k in range(5):
                    s.box(.74, .05, .08, (0, .14 + k * .18, .47), "#4a443b", skip="k", rot=(24, 0, 0))
                s.panel(.8, .95, (0, .56, .452), "black")
                for q in (-1, 1):
                    f_ = [(q * .68, 1.0, .62), (0, 1.7, .62), (0, 1.7, -.9), (q * .68, 1.0, -.5)]
                    s.face(f_ if q > 0 else f_[::-1], "#4b4a54")
                s.face([(-.5, 1.1, .46), (.5, 1.1, .46), (0, 1.6, .46)], "#a39f8c")
    top = 38.0
    s.lathe((0, top - .1, 0), [(.16, 0), (.26, .2), (.1, .36), (.05, .5), (.045, 2.0)], "#4f6b5c", 7)
    for q in ((1, 0), (0, 1)):
        s.bar((-q[0] * .5, top + .95, -q[1] * .5), (q[0] * .5, top + .95, q[1] * .5), .05, "iron2")
    with s.at(0, top + 1.62, 0, ry=28):
        s.bar((-1.0, 0, 0), (1.0, 0, 0), .06, "iron2")
        s.leaf([(1.0, .16, 0), (1.38, 0, 0), (1.0, -.16, 0)], "iron2")
        s.leaf([(-1.0, .04, 0), (-1.35, .24, 0), (-1.25, 0, 0), (-1.35, -.24, 0), (-1.0, -.04, 0)], "iron2")
        s.leaf([(-.35, .05, 0), (.25, .05, 0), (.4, .4, 0), (.12, .3, 0), (-.05, .55, 0), (-.3, .42, 0)], "iron2")   # a cat, arched
    s.crow(2.6, 28.99 + .02, 3.7, 20)
    s.crow(-3.4, 24.62, 4.3, 200)


run()
