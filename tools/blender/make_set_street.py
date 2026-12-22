"""Midnight Shift: the street, the churchyard and the wet ground, as pieces (Blender 5.3; set_kit.py). Each is drawn by
render/props.js in place of its code-built kind of the same name, one instanced mesh a kind: its front +z, its foot at y 0.

  python make_set_street.py [names]    -> public/models/props/pack-street.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import P, R, C, jit, mix, mul, piece, run  # noqa: E402

S = "street"
TAU = math.tau


def lichen(s, w, h, at, rot=(0, 0, 0)):
    """Moss creeping up a stone from its foot: ragged at its top."""
    with s.at(*at, rx=rot[0], ry=rot[1], rz=rot[2]):
        s.face([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w * .42, h * .1, 0), (w * .16, h * .02, 0), (w * .05, h * .5, 0), (-w * .16, h * .22, 0), (-w * .4, h * .3, 0)], "#4c5540", "flat")


# -- wet ground ----------------------------------------------------------------------------------------------------
# The water itself is render/props.js puddleWater and its kin (it catches the moon), y .05: these are the banks round it.
def bank(s, r, x=0, z=0, sx=1.0, wet=3):
    """Mud sloping up out of the water in rings, a lip of clods, prints going round it, reeds and grass at its edge."""
    n, rings = 18, ((.8, .02), (.98, .04), (1.09, .1), (1.2, .055), (1.34, .012))
    wob = [R.uniform(.93, 1.08) for _ in range(n)]
    cols = ("#231b11", "#372b1b", "#4d3e29", "#5a4a32")
    p = lambda k, i: (x + math.sin(TAU * k / n) * r * sx * rings[i][0] * wob[k % n], rings[i][1] * (.7 + .5 * wob[(k * 5) % n]), z + math.cos(TAU * k / n) * r * rings[i][0] * wob[k % n])
    for i in range(4):
        for k in range(n):
            s.face([p(k, i), p(k, i + 1), p(k + 1, i + 1), p(k + 1, i)], jit(C(cols[i]), .1))
    for k in range(9):
        a = R.uniform(0, TAU)
        q = R.uniform(1.04, 1.2)
        s.ball(R.uniform(.1, .24), (x + math.sin(a) * r * sx * q, .04, z + math.cos(a) * r * q), jit(C("#55452e"), .14), (1.3, .5, 1), 6, 2, .2, half=True)
    a0 = R.uniform(0, TAU)
    for k in range(5):                                                   # someone went round it
        a = a0 + k * .2
        with s.at(x + math.sin(a) * r * sx * (1.22 + .06 * (k % 2)), .062, z + math.cos(a) * r * (1.22 + .06 * (k % 2)), ry=math.degrees(a) + 90):
            s.splat(.055, .15, (0, 0, 0), "#1f1810", 6, .1)
    for k in range(wet):
        a = R.uniform(0, TAU)
        px, pz = x + math.sin(a) * r * sx * 1.2, z + math.cos(a) * r * 1.2
        if k == 0:
            for q in range(7):                                           # reeds, two in seed
                h, b = R.uniform(.8, 1.35), R.uniform(0, TAU)
                bx, bz = px + math.cos(b) * R.uniform(0, .22), pz + math.sin(b) * R.uniform(0, .22)
                tip = (bx + math.cos(b) * .2, h, bz + math.sin(b) * .2)
                c = jit(mix(P["weed2"], P["dead"], .5), .2)
                s.leaf([(bx - .02, .03, bz), (bx + .02, .03, bz), tip], c)
                if q < 2:
                    s.cyl(.028, .024, .2, (bx + math.cos(b) * .13, h * .72, bz + math.sin(b) * .13), "#4a2f1c", 5)
        else:
            s.weeds(px, pz, .03, 6, .45)
    s.leaves(5, r * sx * 1.25, r * 1.25, .1)


@piece(S, "puddleBank", cast=False)
def puddle_bank(s, _):
    bank(s, 2.3, wet=4)
    with s.at(1.9, .02, 1.75, ry=35):                                    # a boot that stayed in it
        s.box(.11, .08, .28, (0, .05, 0), "#3b3f2c", taper=.9)
        s.cyl(.065, .075, .2, (0, .1, -.08), "#444a33", 6, top="black")


@piece(S, "puddlesBank", cast=False)
def puddles_bank(s, _):
    bank(s, 1.5, -1.0, .7, 1.2, 3)
    bank(s, 1.3, 1.2, -.9, 1.0, 2)


@piece(S, "rutsMud", cast=False)
def ruts_mud(s, _):
    """Where something heavy got stuck, and the boards they tried under its wheels."""
    nu, nv = 14, 20
    hump = [[R.uniform(-1, 1) for _ in range(nv + 1)] for _ in range(nu + 1)]
    def f(u, v):
        x, z = (u - .5) * 6.3, (.5 - v) * 6.0
        e = max(abs(u - .5), abs(v - .5)) * 2
        rut = min(abs(z - 1), abs(z + 1))
        k = hump[round(u * nu)][round(v * nv)]
        y = (.012 if e > .97 else .0 + (.015 if rut < .5 else .13 + .07 * k) * min(1, (1 - e) * 5) + .012)
        w = 1 - .12 * (e > .97) * k
        return (x * w, y, z * w)
    def col(u, v):
        z = (.5 - v) * 6.0
        rut = min(abs(z - 1), abs(z + 1))
        return C("#241b11") if rut < .45 else mix(C("#4a3b27"), C("#5b4a31"), R.random())
    s.grid(f, nu, nv, col, j=.09)
    for z in (-1.0, 1.0):                                                # tread bars pressed in the ruts' sides
        for k in range(12):
            for q in (-1, 1):
                s.panel(.09, .2, (-2.6 + k * .47, .115, z + q * .64), "#2e2316", rot=(-90 + q * 14, 24 * q, 0))
    for k in range(9):
        s.ball(R.uniform(.08, .17), (R.uniform(-2.7, 2.7), .12, R.choice((-2.1, 0, 2.1)) + R.uniform(-.2, .2)), jit(C("#5e4d34"), .14), (1.2, .6, 1), 6, 2, .2, half=True)
    s.box(1.7, .04, .24, (1.9, .1, 1.05), "ply2", rot=(0, 6, 5), j=.1)
    s.box(1.3, .04, .2, (2.1, .12, -.92), "grey", rot=(0, -9, -6), j=.1)
    for x, z in ((-2.5, -2.4), (2.4, 2.45), (2.4, -2.5)):
        s.weeds(x, z, .02, 6, .45)


# -- the street ------------------------------------------------------------------------------------------------------
@piece(S, "barricade")
def barricade(s, _):
    """HIGHWAY DEPT. sawhorse: striped boards, a flasher on it, sandbags on its feet."""
    for sx in (-1, 1):
        x = sx * 1.0
        for q in (-1, 1):
            s.bar((x, .02, q * .24), (x, .98, q * .035), .07, "grey", .04)
        s.bar((x, .3, -.17), (x, .3, .17), .05, "grey2", .03)
        s.soft(.34, .12, .3, (x + sx * .02, .3 + .02, 0), "#6d6448", .05, puff=.02)
    for y, z, h in ((.72, .1, .22), (.42, .17, .18)):
        with s.at(0, y, z, rx=-13):
            s.box(2.3, h, .03, (0, 0, 0), "white2", skip="")
            n = 8
            for k in range(n):                                          # the stripes, scuffed
                x0 = -1.15 + 2.3 * k / n
                w = 2.3 / n
                if R.random() < .93:
                    s.face([(x0 + .01, .004, .019), (x0 + w * .52, .004, .019), (x0 + w * .98, h - .004, .019), (x0 + w * .46, h - .004, .019)], jit(C("orange"), .1), "flat")
    s.box(2.3, .16, .03, (0, .74, -.1), "white2", rot=(13, 0, 0), skip="")
    s.box(.16, .1, .1, (-.85, .95, .02), "iron2")
    s.cyl(.085, .085, .06, (-.85, 1.0 - .02 + .1, -.01), "#c77a1c", 8, rot=(90, 0, 0), caps="tb")
    s.text("ROAD CLOSED", .1, (.1, .765, .155), "iron", rot=(-13, 0, 0))


@piece(S, "cone")
def cone(s, _):
    s.box(.4, .035, .4, (0, 0, 0), "#1f1d1c", taper=.94)
    s.lathe((0, .035, 0), [(.155, 0, C("orange")), (.118, .2, C("white2")), (.09, .34, C("orange")), (.072, .43, C("white2")), (.054, .52, C("orange")), (.03, .66)], "orange", 10, top=False)
    s.cyl(.03, .028, .01, (0, .69, 0), "black", 6)
    s.splat(.05, .03, (.12, .038, .14), "dirt", 6)


@piece(S, "dumpster", limit=700)
def dumpster(s, _):
    g = C("#2f5b45")
    prof = [(-.55, .16), (.5, .16), (.6, .5), (.6, 1.02), (-.6, 1.22), (-.6, .5)]       # its side: (z, y)
    s.side(prof, -.93, .93, g, skip=(3,), j=.03)
    for x in (-.93, -.47, 0, .47, .93):                                 # ribs down its front
        s.bar((x, .5, .615), (x, 1.0, .615), .05, mul(g, .82), .04, caps=False)
    s.box(1.98, .06, .06, (0, .99, .6), mul(g, .8), skip="")
    for sx in (-1, 1):
        s.box(.08, .16, .6, (sx * .97, .66, 0), mul(g, .7), skip="")
        for z in (-.42, .4):
            s.cyl(.07, .07, .05, (sx * .78 - .025, .07, z), "black", 8, rot=(0, 0, -90), caps="tb")
            s.box(.08, .06, .12, (sx * .78, .11, z), "iron")
    # Two lids: one down, one held up by what's in it.
    with s.at(-.47, 1.23, -.6, rx=9.6):
        s.box(.92, .035, 1.22, (0, 0, .61), "#23272a", skip="")
        for k in (-1, 0, 1):
            s.box(.05, .02, 1.1, (k * .3, .035, .6), "#2e3336")
    with s.at(.47, 1.23, -.6, rx=-14):
        s.box(.92, .035, 1.22, (0, 0, .61), "#23272a", skip="", rot=(0, 0, 0))
        for k in (-1, 0, 1):
            s.box(.05, .02, 1.1, (k * .3, .035, .6), "#2e3336")
    s.box(1.8, .02, 1.1, (.0, .98, -.02), "#0b0c0c", skip="b", rot=(9.6, 0, 0))
    s.bag(.35, .2, .93, .27)
    s.bag(.72, .05, .95, .22, "white2")
    s.carton(.34, .3, .26, (.2, 1.0, .33), 22)
    s.bag(-.72, .82, 0, .26)
    s.text("NO PARKING", .11, (0, .62, .604 + .006), mix(C("cream"), g, .25), rot=(0, 0, 0), fit=1.2)
    for x, y, w, h in ((-.7, .35, .3, .16), (.62, .56, .22, .3), (.1, .24, .5, .08)):
        z = .515 + (y - .16) * .29 if y < .5 else .602
        s.panel(w, h, (x, y, z + .008), jit(P["rust"], .15), rot=(16 if y < .5 else 0, 0, 0))


@piece(S, "carHulk", limit=1500)
def car_hulk(s, _):
    """Long dead, along x, its nose +x: settled on its rims, the glass gone, a sapling through the engine."""
    with s.at(0, -.14, 0, ry=90, rz=2):
        s.car("#4d4a3c", "stripped", L=4.15, W=1.7, glass="#0a0b0b", wheels=True, rust=.62, flat=(0, 2, 3), hood=52, doors=((1, .35, 38),), detail=False)
    for x, z, n in ((-1.6, .9, 5), (1.4, -.85, 5), (.2, .95, 4), (1.9, .7, 5)):
        s.weeds(x, z, 0, n, .5)
    s.tube([(1.35, .3, .1), (1.42, .95, .14), (1.36, 1.6, .05)], .035, "bark", 4, r1=.012)
    for a in range(5):
        with s.at(1.4, .95 + a * .13, .1, ry=a * 80):
            s.leaf([(0, 0, 0), (.1, .1, .3), (-.06, .13, .34)], jit(C("#7a5a2c"), .2))
    s.shards(8, 1.6, 1.0)


@piece(S, "gate")
def gate(s, _):
    """The cemetery's iron gate, chained; one leaf sags."""
    for sx in (-1, 1):
        x = sx * 1.8
        s.box(.38, .12, .38, (x, 0, 0), "stone2")
        for k in range(5):
            s.box(.31, .3, .31, (x, .12 + k * .3, 0), jit(C("stone"), .12), taper=.985, skip="b")
        s.box(.4, .07, .4, (x, 1.62, 0), "stone2", skip="")
        s.box(.36, .12, .36, (x, 1.69, 0), "stone", taper=.25)
        s.ball(.09, (x, 1.88, 0), "stone", n=7, m=4)
        s.splat(.1, .13, (x, 1.7, .05), "#5d6748", 7)
        lichen(s, .12, .3, (x, .5, .162))
        with s.at(x - sx * .16, 0, 0, rz=0 if sx < 0 else 2.2):
            w = 1.6
            px = lambda t: -sx * t * w
            for y in (.22, .34, 1.2):
                s.bar((px(0), y, 0), (px(1), y, 0), .035, "iron", .025)
            for k in range(8):
                t = (k + .5) / 8
                top = 1.3 + .3 * math.sin(math.pi / 2 * t)
                s.bar((px(t), .1, 0), (px(t), top, 0), .024, "iron2", caps=False)
                s.lathe((px(t), top, 0), [(.02, 0), (.034, .035), (.001, .13)], "iron2", 4, top=False)
            s.tube([(px(t / 6), 1.2 + .33 * math.sin(math.pi / 2 * t / 6) - .02, 0) for t in range(7)], .02, "iron", 4)
            s.tube([(px(.5) + math.cos(TAU * k / 9) * .16, .77 + math.sin(TAU * k / 9) * .16, .02) for k in range(9)], .014, "iron", 3, closed=True)
            s.bar((px(0), .08, 0), (px(0), 1.4, 0), .045, "iron")
            s.bar((px(1), .08, 0), (px(1), 1.58, 0), .035, "iron")
    for k in range(5):
        s.tube([(.09 * math.cos(TAU * q / 6) * (1.2 if k % 2 else .7), .84 + k * .035 + .05 * math.sin(TAU * q / 6), .05 * math.sin(TAU * q / 6 + k)) for q in range(6)], .011, "steel2", 3, closed=True)
    s.box(.09, .1, .04, (.02, .72, .06), "brass", skip="")
    s.weeds(-1.5, .14, 0, 4, .35)
    s.weeds(1.45, -.12, 0, 5, .4)


@piece(S, "van", limit=2600)
def van(s, _):
    """The team's van: along x, its nose +x. Its lamps, hazards and beams are the game's (vanLights at x 2.47)."""
    cream, brown, stripe = C("#ded0a4"), C("#80512f"), C("#c9762d")
    rust = P["rust"]
    with s.at(0, 0, 0, ry=90):                                          # drawn with its nose to the front, z
        hw = .97
        #        z     half-width  foot  belt  roof
        st = [(-2.4, .9, .42, 1.22, 1.98), (-2.3, .97, .32, 1.24, 2.1), (-.9, .985, .32, 1.24, 2.14), (.9, .985, .32, 1.24, 2.14), (1.45, .985, .32, 1.24, 2.1), (1.95, .97, .32, 1.2, 1.24), (2.36, .93, .36, 1.08, 1.12), (2.42, .88, .44, .98, 1.02)]
        def sec(e):
            z, w, f, b, t = e
            up = max(0, t - b)
            return [(w * .94, f, z), (w, f + .2, z), (w, b - .1, z), (w * .995, b + .04 if up > .1 else b, z), (w * (.9 if up > .3 else .95), max(b + .005, t - .12) if up > .1 else b + .002, z), (w * (.8 if up > .3 else .85), t if up > .1 else b + .02, z)]
        rows = [sec(e) for e in st]
        tones = (mul(cream, .8), cream, stripe, brown, mul(cream, 1.05))
        for i, (A, B) in enumerate(zip(rows, rows[1:])):
            for sg in (1, -1):
                X = lambda p: (p[0] * sg, p[1], p[2])
                for k in range(5):
                    q = [X(A[k]), X(B[k]), X(B[k + 1]), X(A[k + 1])]
                    c = tones[k]
                    c = mix(c, rust, R.uniform(.35, .7)) if (k == 0 and R.random() < .4) else jit(c, .03)
                    s.face(q[::-1] if sg > 0 else q, c)
            a, b = A[5], B[5]
            q = [(a[0], a[1], a[2]), (b[0], b[1], b[2]), (-b[0], b[1], b[2]), (-a[0], a[1], a[2])]
            s.face(q[::-1], mul(cream, .98) if i not in (4,) else brown)
        for sg, e in ((-1, rows[0]), (1, rows[-1])):
            pts = [(-p[0], p[1], p[2]) for p in e] + [(p[0], p[1], p[2]) for p in e[::-1]]
            s.face(pts[::-1] if sg > 0 else pts, mul(cream, .84) if sg > 0 else mul(brown, .95))
        s.face([(-.9, .33, -2.3), (.9, .33, -2.3), (.9, .33, 2.3), (-.9, .33, 2.3)], "black")
        gl = C("#17232b")
        # Windscreen, on the slope between stations 1.45 and 1.95.
        f = lambda u, v: ((u - .5) * (1.66 - .12 * v), 1.26 + (2.0 - 1.26) * v + .018, 1.95 - .5 * v * (2.0 - 1.26) / (2.1 - 1.24) + .02)
        s.grid(f, 1, 1, gl, kind="flat")
        s.face([f(.12, .08), f(.3, .08), f(.62, .94), f(.46, .94)], mul(gl, 1.9), "flat")
        for u in (.25, .62):
            s.line(f(u, .02), f(u + .22, .3), .02, "black", "flat")
        # Side glass on the lean above the belt.
        g = lambda sg, z, v: (sg * (.985 - .1 * v + .012), 1.3 + .7 * v * .9, z)
        for sg in (1, -1):
            for z0, z1, look in ((.72, 1.42, "cab"), (-.55, .45, "curtain"), (-1.95, -.75, "curtain")):
                q = [g(sg, z1, .08), g(sg, z0, .08), g(sg, z0, .86), g(sg, z1, .86)]
                s.face(q if sg > 0 else q[::-1], gl, "flat")
                e = lambda z, v: tuple(a + b for a, b in zip(g(sg, z, v), (sg * .008, .001, 0)))
                if look == "curtain":                                   # orange curtains, drawn but for a chink
                    for a, b in ((z0 + .03, z0 + .42 * (z1 - z0)), (z0 + .55 * (z1 - z0), z1 - .03)):
                        q = [e(b, .1), e(a, .1), e(a, .82), e(b, .82)]
                        s.face(q if sg > 0 else q[::-1], jit(C("#8a4a26"), .1), "flat")
                else:
                    q = [e(z0 + .5, .1), e(z0 + .3, .1), e(z0 + .12, .84), e(z0 + .32, .84)]
                    s.face(q if sg > 0 else q[::-1], mul(gl, 1.8), "flat")
            for z in (.62, 1.5, -.62):                                  # the doors' edges
                q = [(sg * .992, .4, z - .008), (sg * .992, .4, z + .008), (sg * .994, 1.14, z + .008), (sg * .994, 1.14, z - .008)]
                s.face(q[::-1] if sg > 0 else q, mul(cream, .3), "flat")
            s.box(.03, .035, .16, (sg * .995, 1.02, .78), "steel", kind="chrome")
            s.bar((sg * .96, 1.34, 1.52), (sg * 1.12, 1.42, 1.56), .025, "steel2")
            s.box(.04, .2, .14, (sg * 1.12, 1.36, 1.56), "steel2", skip="")
            # The wheels, in dark arches.
            for z in (1.55, -1.6):
                ring = [(sg * .992, .34 + math.sin(math.pi * k / 7) * .47, z + math.cos(math.pi * k / 7) * .5) for k in range(8)]
                s.face(ring[::-1] if sg > 0 else ring, "#08090a", "flat")
                s.tyre((sg * .9, .36, z), (1, 0, 0), .36, .22, 11, "#17181a", hub="steel2")
                s.cyl(.07, .05, .04, (sg * 1.0, .36, z), "steel", 6, rot=(0, 0, -90 * sg), kind="chrome")
            # The badge the crew painted on its side: a moon in a ring.
            with s.at(sg * .995, .78, -.05, ry=90 * sg):
                s.cyl(.3, .3, .006, (0, 0, 0), "navy", 14, rot=(90, 0, 0))
                s.cyl(.2, .2, .004, (0, 0, .008), "#e6d9a6", 12, rot=(90, 0, 0))
                s.cyl(.17, .17, .003, (.075, .05, .014), "navy", 12, rot=(90, 0, 0))
        # Bumpers, grille, plate.
        s.box(1.96, .2, .12, (0, .38, 2.46), "steel2", kind="chrome", skip="", taper=.97)
        s.box(1.96, .2, .12, (0, .38, -2.46), "steel2", kind="chrome", skip="", taper=.97)
        s.box(1.0, .28, .03, (0, .7, 2.41), "iron")
        for k in range(4):
            s.box(.98, .022, .02, (0, .72 + k * .062, 2.44), "steel2", skip="bk")
        s.ball(.07, (0, .84, 2.45), "steel", (1, 1, .4), 8, 4, kind="chrome")
        for x in (-.68, .68):
            s.cyl(.17, .17, .04, (x, .72, 2.41), "steel2", 10, rot=(90, 0, 0), top="iron", kind="chrome")
        s.panel(.34, .15, (0, .5, 2.525), "#d9c26a")
        s.text("MIDNITE", .06, (0, .47, 2.53), "navy", fit=.3)
        s.box(.02, .7, .02, (0, .5, -2.41), mul(cream, .35), skip="k")
        for x in (-.42, .42):
            s.panel(.62, .42, (x, 1.62, -2.385), gl, rot=(-7, 180, 0))
        s.panel(.34, .15, (-.62, .72, -2.415), "#d9c26a", rot=(0, 180, 0))
        s.tyre((.35, 1.12, -2.55), (0, 0, 1), .34, .22, 11, "#17181a", hub="steel2")
        # The roof rack and what it carries.
        for x in (-.72, .72):
            s.bar((x, 2.27, -1.75), (x, 2.27, .75), .035, "iron2")
            for z in (-1.7, -.5, .7):
                s.bar((x, 2.1, z), (x, 2.27, z), .03, "iron2", caps=False)
        for z in (-1.7, -1.1, -.5, .1, .7):
            s.bar((-.72, 2.26, z), (.72, 2.26, z), .028, "iron2")
        s.soft(.7, .3, 1.0, (-.28, 2.28, -1.1), "tarp", .08, puff=.04)
        for z in (-1.35, -.9):
            s.tube([(-.65, 2.27, z), (-.64, 2.56, z), (-.28, 2.625, z), (.08, 2.56, z), (.09, 2.27, z)], .012, "rope", 3)
        s.box(.42, .2, .6, (.42, 2.28, -1.25), "#6b6f58", top="#5d614c")
        s.tyre((.35, 2.37, -.1), (0, 1, 0), .3, .18, 10, "#17181a")
        for x in (.5, -.5):                                              # a pair of spots
            s.cyl(.1, .12, .1, (x, 2.24, .8), "iron", 8, rot=(90, 0, 0), top="white2")
        s.tube([(-.8, 2.05, 1.2), (-.84, 2.6, 1.1), (-.86, 2.95, 1.0)], .01, "iron", 3)


# -- path lanterns and the mansion's gaslights (the glass, flame and halo are the game's) ------------------------------------
def head(s, x, y, z):
    """The cage of a carriage lantern round the game's glass (.2 x .3, y +.05 to +.35)."""
    with s.at(x, y, z):
        s.lathe((0, -.05, 0), [(.03, 0), (.07, .05), (.125, .06), (.135, .09)], "#1f2824", 8)
        for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            s.bar((a * .108, .04, b * .108), (a * .122, .37, b * .122), .018, "#1f2824", caps=False)
        s.box(.3, .025, .3, (0, .365, 0), "#2c3832", skip="")
        s.box(.29, .1, .29, (0, .39, 0), "#1f2824", taper=.42)
        s.box(.1, .06, .1, (0, .49, 0), "#2c3832", taper=.8)
        s.lathe((0, .55, 0), [(.06, 0), (.03, .025), (.022, .04), (.001, .09)], "#2c3832", 6, top=False)


def post(s, h):
    s.lathe((0, 0, 0), [(.15, 0), (.15, .05), (.115, .08), (.12, .13), (.075, .22), (.058, .42), (.07, .45), (.042, .49), (.036, 1.18), (.06, 1.2), (.06, 1.24), (.034, 1.27), (.028, h)], "#1f2824", 8, top=False)
    for a in range(4):
        with s.at(ry=45 + a * 90):
            s.box(.03, .17, .05, (0, .06, .1), "#2c3832", taper=.4)


@piece(S, "lanternPost")
def lantern_post(s, _):
    post(s, 2.2)
    head(s, 0, 2.25, 0)
    s.bar((-.24, 2.02, 0), (.24, 2.02, 0), .02, "#2c3832")
    for x in (-.24, .24):
        s.ball(.022, (x, 2.02, 0), "#2c3832", n=5, m=3)
    s.panel(.16, .22, (0, 1.6, .045), "paper", rot=(0, 0, 5))              # a flyer: somebody's missing
    s.panel(.09, .1, (.004, 1.63, .05), "grey2", rot=(0, 0, 5))


@piece(S, "lanternHook")
def lantern_hook(s, _):
    post(s, 2.4)
    s.tube([(0, 2.38, 0), (.02, 2.58, 0), (.18, 2.72, 0), (.38, 2.72, 0), (.52, 2.6, 0), (.52, 2.46, 0)], .022, "#1f2824", 5, caps=True)
    s.tube([(.02, 2.2, 0), (.2, 2.36, 0), (.24, 2.56, 0), (.14, 2.62, 0), (.1, 2.52, 0)], .013, "#2c3832", 4)
    head(s, .52, 1.92, 0)


@piece(S, "lanternTwin")
def lantern_twin(s, _):
    post(s, 2.55)
    s.lathe((0, 2.55, 0), [(.05, 0), (.03, .04), (.045, .08), (.001, .17)], "#2c3832", 6, top=False)
    for q in (-1, 1):
        s.tube([(0, 2.3, 0), (q * .2, 2.42, 0), (q * .34, 2.64, 0), (q * .42, 2.62, 0), (q * .42, 2.52, 0)], .018, "#1f2824", 5, caps=True)
        head(s, q * .42, 1.98, 0)
    s.bar((-.42, 2.52, 0), (.42, 2.52, 0), .022, "#1f2824")


@piece(S, "lanternStone")
def lantern_stone(s, _):
    s.box(.46, .14, .46, (0, 0, 0), "stone2", taper=.94)
    for k in range(3):
        s.box(.34 - .008 * k, .3, .34 - .008 * k, (0, .14 + k * .3, 0), jit(C("stone"), .1), taper=.98, skip="b")
    s.box(.42, .06, .42, (0, 1.04, 0), "stone2", skip="")
    s.box(.36, .06, .36, (0, 1.1, 0), "stone", taper=.8)
    s.splat(.12, .09, (-.1, 1.102, .14), "#5d6748", 7)
    lichen(s, .14, .34, (.08, .3, .172))
    lichen(s, .1, .2, (.173, .24, -.05), rot=(0, 90, 0))
    s.weeds(-.2, .22, 0, 4, .25)
    head(s, 0, 1.2, 0)
    s.cyl(.03, .02, .07, (.13, 1.16, .15), "linen", 5)


@piece(S, "gasSconce")
def gas_sconce(s, _):
    """On the wall behind (z 0): the shade the game lights is at z about .19, y 1.73."""
    Z = .19
    prof = [(-.05, 1.55), (.05, 1.55), (.065, 1.62), (.045, 1.68), (.055, 1.76), (0, 1.83), (-.055, 1.76), (-.045, 1.68), (-.065, 1.62)]
    s.prism(prof, 0, .022, "brass2", caps="f")
    s.ball(.028, (0, 1.7, .03), "brass", n=6, m=3)
    s.tube([(0, 1.66, .02), (0, 1.6, .09), (0, 1.6, .16), (0, 1.66, Z)], .013, "brass", 5)
    s.lathe((0, 1.655, Z), [(.014, 0), (.03, .02), (.022, .035), (.05, .07), (.047, .078)], "brass", 8)
    s.box(.045, .012, .008, (.0, 1.615, .1), "brass2", skip="")


@piece(S, "gasStandard")
def gas_standard(s, _):
    s.lathe((0, 0, 0), [(.18, 0), (.18, .03), (.13, .06), (.09, .14), (.05, .3), (.06, .33), (.03, .37)], "iron", 9, top=False)
    s.lathe((0, .37, 0), [(.026, 0), (.02, .5), (.044, .53), (.044, .57), (.02, .6), (.018, 1.18), (.05, 1.24), (.052, 1.27)], "brass", 7)
    for a in range(3):
        with s.at(ry=a * 120):
            s.tube([(0, .1, .1), (0, .05, .17), (0, .03, .2)], .025, "iron2", 4, r1=.03)


# -- the churchyard ----------------------------------------------------------------------------------------------------
def carve(s, w, y, z, rows, col="#4a4843"):
    """What's cut in a stone: a line or two you can't make out any more."""
    for k in range(rows):
        s.panel(w * (.9, .6, .75, .4)[k % 4], .022, (0, y - k * .065, z), col)


def mossy(s, w, d, h):
    s.splat(w * .3, d * .4, (-w * .16, h + .004, 0), "#5d6748", 7)
    lichen(s, w * .3, h * .22, (w * .28, h * .13, d / 2 + .004))
    lichen(s, d * .7, h * .3, (w / 2 + .004, h * .2, 0), rot=(0, 90, 0))


def slab(s, prof, d, col, face=True):
    """A stone with its front edge bevelled."""
    b = .02
    cx = sum(p[0] for p in prof) / len(prof)
    cy = sum(p[1] for p in prof) / len(prof)
    ins = [(p[0] + (cx - p[0]) * .09, p[1] + (cy - p[1]) * .07) for p in prof]
    s.prism(prof, -d / 2, d / 2 - b, col, caps="k", skip=(0,))
    n = len(prof)
    for i in range(1, n):
        j = (i + 1) % n
        s.face([(*prof[i], d / 2 - b), (*prof[j], d / 2 - b), (*ins[j], d / 2), (*ins[i], d / 2)], mul(C(col), 1.12))
    s.prism(ins, d / 2 - .001, d / 2, mul(C(col), 1.04), caps="f", skip=tuple(range(n)))


@piece(S, "headstone")
def headstone(s, _):
    c = C("#7b7d78")
    with s.at(0, 0, 0, rx=-2.5, rz=1.5):
        slab(s, [(-.29, 0), (.29, 0), (.3, .74), (.22, .84), (.1, .82), (0, .9), (-.1, .82), (-.21, .79), (-.29, .7)], .16, c)
        s.tube([(math.cos(TAU * k / 8) * .07, .67 + math.sin(TAU * k / 8) * .07, .082) for k in range(8)], .008, "#4a4843", 3, closed=True)
        carve(s, .4, .52, .083, 4)
        lichen(s, .14, .1, (.2, .1, .084))
        s.splat(.1, .05, (-.08, .8, .02), "#5d6748", 6)
    s.weeds(-.24, .12, 0, 3, .22)
    s.weeds(.2, .13, 0, 3, .18)


@piece(S, "roundstone")
def roundstone(s, _):
    arc = [(.29 * math.cos(math.pi * k / 7), .6 + .29 * math.sin(math.pi * k / 7)) for k in range(8)]
    with s.at(0, 0, 0, rx=2, rz=-1.5):
        slab(s, [(-.29, 0), (.29, 0)] + arc, .16, "#878781")
        # A death's head with wings, as the old ones have.
        s.ball(.055, (0, .72, .078), "#6a6963", (1, 1.1, .4), 6, 4)
        for q in (-1, 1):
            s.face([(q * .06, .73, .084), (q * .2, .77, .084), (q * .15, .69, .084), (q * .06, .68, .084)][::-q], "#5f5e58", "flat")
            s.panel(.018, .02, (q * .02, .73, .103), "#1c1b19")
        carve(s, .4, .52, .083, 5)
        lichen(s, .2, .16, (-.16, .09, .084))
    s.weeds(.23, .12, 0, 4, .24)
    s.candle((-.12, 0, .2), .08, .025, False)


@piece(S, "cross")
def cross(s, _):
    s.box(.52, .16, .3, (0, 0, 0), "#6b6c67", taper=.9)
    s.box(.34, .1, .22, (0, .16, 0), "#777872", taper=.9)
    c = C("#83847e")
    prof = [(-.065, .26), (.065, .26), (.055, .82), (.23, .81), (.235, .95), (.055, .94), (.065, 1.23), (-.065, 1.24), (-.055, .94), (-.235, .95), (-.23, .81), (-.055, .82)]
    s.prism(prof, -.055, .055, c, j=.04)
    s.tube([(math.cos(TAU * k / 12) * .17, .88 + math.sin(TAU * k / 12) * .17, 0) for k in range(12)], .024, mul(c, .92), 4, closed=True)
    s.box(.07, .07, .02, (0, .845, .055), mul(c, .85), rot=(0, 0, 0), skip="bk")
    s.tube([(-.07, .5, .06), (.0, .6, .075), (.07, .72, .06), (.09, .84, .03)], .012, "moss2", 3)      # ivy up it
    for k in range(6):
        t = k / 5
        s.leaf([(-.06 + .15 * t, .48 + .35 * t, .075), (-.01 + .15 * t, .46 + .35 * t, .09), (-.03 + .15 * t, .53 + .35 * t, .08)], jit(P["moss"], .2), both=False)
    carve(s, .24, .115, .148, 1)
    s.weeds(-.22, .17, 0, 4, .22)


@piece(S, "obelisk")
def obelisk(s, _):
    c = C("#7f817c")
    s.box(1.08, .2, 1.08, (0, 0, 0), "#676963", taper=.97)
    s.box(.86, .22, .86, (0, .2, 0), mul(c, .92), taper=.95)
    s.box(.66, .6, .66, (0, .42, 0), c, taper=.96)
    s.box(.76, .08, .76, (0, 1.02, 0), "#676963", skip="", taper=.92)
    for k in range(3):
        w = .5 - .075 * k
        s.box(w, .58, w, (0, 1.1 + .58 * k, 0), jit(c, .06), taper=(w - .065) / w, skip="b" + ("t" if k < 2 else ""))
    s.box(.27, .3, .27, (0, 2.84, 0), c, taper=.05)
    for a in range(4):
        with s.at(ry=a * 90):
            s.panel(.46, .36, (0, .72, .328), mul(c, .82))
            carve(s, .36, .84, .334, 4)
    s.tube([(math.cos(TAU * k / 10) * .13, 1.5 + math.sin(TAU * k / 10) * .13, .24) for k in range(10)], .022, "#696b65", 4, closed=True)
    s.text("GRAVES", .13, (0, 1.045 - .8, .425), "#4a4843", fit=.6)
    for x, z in ((.3, .4), (-.4, -.2), (.42, -.3)):
        s.splat(.12, .09, (x, .424, z * .9), "#5d6748", 7)
    lichen(s, .14, .5, (-.15, .45, .331))
    s.bottle((.38, .42 - .22 + .0, .46), .2, "green")
    s.crow(0, 3.13, 0, 40)
    for x, z in ((-.5, .5), (.52, -.42), (.5, .5)):
        s.weeds(x, z, 0, 5, .3)


@piece(S, "monument")
def monument(s, _):
    """A family stone, dead flowers in its vases."""
    c = C("#83847f")
    s.box(1.58, .2, .7, (0, 0, 0), "#686a64", taper=(.98, .95))
    s.box(1.34, .16, .5, (0, .2, 0), mul(c, .93), taper=.96)
    arc = [(.55 * math.cos(math.pi * k / 8), 1.62 + .5 * math.sin(math.pi * k / 8)) for k in range(9)]
    slab(s, [(-.57, .36), (.57, .36), (.55, 1.55)] + arc[0:] + [(-.55, 1.55)], .34, c)
    for q in (-1, 1):
        s.cyl(.05, .045, 1.1, (q * .47, .38, .19), mul(c, 1.05), 7)
        s.box(.14, .06, .1, (q * .47, 1.48, .19), "#686a64", skip="")
        s.lathe((q * .56, .2, .26), [(.05, 0), (.075, .1), (.045, .16), (.06, .19)], "#686a64", 7, top=False)
        for k in range(4):
            a = R.uniform(0, TAU)
            tip = (q * .56 + math.cos(a) * .1, .52 + R.uniform(0, .08), .26 + math.sin(a) * .1)
            s.line((q * .56, .37, .26), tip, .012, "#4b5230")
            s.ball(.03, tip, jit(C("#6d3038"), .25), n=5, m=3)
    s.panel(.72, .62, (0, 1.12, .174), mul(c, .82))
    s.text("MARLOWE", .12, (0, 1.24, .18), "#403f3a", fit=.62)
    carve(s, .5, 1.13, .18, 4)
    s.lathe((0, 1.72, .15), [(.02, 0), (.09, .04), (.1, .12), (.05, .18), (.07, .21), (.001, .28)], mul(c, .9), 8, top=False)   # an urn in relief
    s.splat(.3, .1, (.1, 2.125, -.03), "#5d6748", 8)
    lichen(s, .2, .5, (.36, .62, .176))
    lichen(s, .25, .5, (.572, .66, 0), rot=(0, 90, 0))
    s.weeds(-.7, .32, 0, 5, .3)
    s.weeds(.74, .28, 0, 4, .3)


def figure(s, c, wings=(1, 1), head_=True):
    """A robed angel, standing, hands to her face."""
    s.lathe((0, 0, 0), [(.16, 0), (.135, .1), (.115, .3), (.1, .42), (.12, .52), (.105, .6), (.045, .64)], c, 9, sq=.78)
    for k in range(5):                                                  # the folds of the robe
        x = -.09 + k * .045
        s.bar((x * 1.25, .01, .115 - abs(x) * .3), (x * .8, .4, .08 - abs(x) * .2), .018, mul(C(c), .86), caps=False)
    for q in (-1, 1):
        s.tube([(q * .11, .55, .0), (q * .13, .44, .07), (q * .035, .6 if head_ else .5, .1)], .032, c, 5, r1=.022)
    if head_:
        s.ball(.062, (0, .715, .015), c, (.92, 1.15, 1), 7, 5)
        s.ball(.07, (0, .73, -.012), mul(C(c), .88), (.98, 1.05, .9), 7, 4)
    for q, on in zip((-1, 1), wings):
        L = 1 if on else .45
        for k in range(4):
            y0 = .56 - k * .035
            s.leaf([(q * .03, y0, -.09), (q * (.05 + .16 * L), y0 + (.2 - k * .09) * L, -.13 - .01 * k), (q * (.07 + .17 * L), y0 + (.06 - k * .12) * L, -.13 - .01 * k), (q * .04, y0 - .1, -.09)][::-q], jit(mul(C(c), .95), .06), None)


@piece(S, "angel")
def angel(s, _):
    s.box(.5, .1, .4, (0, 0, 0), "#686a64", taper=.95)
    s.box(.4, .28, .32, (0, .1, 0), "#7b7c76", taper=.94)
    s.box(.44, .04, .36, (0, .38, 0), "#686a64", skip="")
    carve(s, .26, .28, .166, 3)
    with s.at(0, .42, 0, s=.95):
        figure(s, "#8f908a")
    lichen(s, .12, .14, (.1, .19, .165))
    s.splat(.07, .05, (-.13, .424, .1), "#5d6748", 6)
    s.weeds(.24, .18, 0, 4, .2)


@piece(S, "angelBroken")
def angel_broken(s, _):
    s.box(.44, .26, .34, (-.2, 0, -.2), "#7b7c76", rot=(0, 14, 5), taper=.95)
    s.ball(.05, (-.2, .28, -.2), "#6a6963", (1.6, .5, 1.2), 6, 3, .3)
    with s.at(.18, .14, .1, rz=-84, ry=0, rx=0):
        with s.at(0, -.36, 0, s=.85):
            figure(s, "#8f908a", (1, 0), False)
    s.ball(.075, (-.28, .07, .26), "#8f908a", (.95, 1.1, 1), 7, 5)        # her head, looking up at you
    for q in (-1, 1):
        s.panel(.02, .014, (-.28 + q * .026, .1, .333), "#2a2926", rot=(-20, 0, 0))
    for k in range(7):
        s.ball(R.uniform(.02, .05), (R.uniform(-.45, .45), .01, R.uniform(-.4, .38)), jit(C("#7b7c76"), .1), n=5, m=3, rough=.3)
    s.weeds(-.44, -.05, 0, 4, .25)


@piece(S, "stoneTipped")
def stone_tipped(s, _):
    """Pushed over, and the ground open where it stood."""
    s.splat(.34, .2, (0, .008, .4), "#221a10", 9)
    s.box(.6, .1, .22, (0, -.02, .44), "#686a64", rot=(-8, 0, 3))
    with s.at(0, .1, .26, rx=-80, rz=2):
        slab(s, [(-.29, 0), (.29, 0), (.3, .82), (.2, .94), (0, 1.0), (-.2, .94), (-.3, .82)], .15, "#7b7d78")
        carve(s, .4, .7, .078, 5)
        s.line((-.3, .55, .079), (.06, .38, .079), .02, "#2c2b28", "flat")
        s.line((.06, .38, .079), (.29, .43, .079), .014, "#2c2b28", "flat")
        lichen(s, .2, .3, (-.18, .16, .079))
    for k in range(5):
        s.ball(R.uniform(.04, .08), (R.uniform(-.3, .3), .01, .42 + R.uniform(-.2, .16)), "#43351f", (1.2, .6, 1), 5, 2, .3, half=True)
    s.weeds(.34, .3, 0, 4, .25)


@piece(S, "bouquet", cast=False)
def bouquet(s, _):
    with s.at(0, .035, .05, ry=0):
        s.face([(-.02, .03, .27), (.02, .03, .27), (.12, .015, -.16), (-.12, .015, -.16)], "paper")
        for q in (-1, 1):
            s.leaf([(q * .02, .03, .27), (q * .12, .015, -.16), (q * .1, .075, -.12)][::q], mul(P["paper"], .85))
        for k in range(8):
            x, z = -.09 + .026 * k, -.17 - .03 * (k % 3)
            s.line((x * .3, .035, .1), (x, .045, z), .01, "#48502e")
            s.ball(.032, (x, .05 + .012 * (k % 2), z), jit(C(("#6d3038", "#8c5a4a", "#7a6a4a")[k % 3]), .2), (1, .8, 1), 6, 3, .15)
        s.box(.07, .03, .025, (0, .02, .13), "wine", skip="")
    for k in range(4):
        s.splat(.02, .012, (R.uniform(-.15, .15), .006, R.uniform(-.25, .1)), "#6d3038", 5)


@piece(S, "urn")
def urn(s, _):
    c = C("#7e7f79")
    s.box(.32, .06, .32, (0, 0, 0), "#686a64")
    s.lathe((0, .06, 0), [(.1, 0), (.06, .05), (.07, .09), (.14, .18), (.165, .3), (.15, .38), (.12, .4), (.17, .44), (.17, .47), (.13, .47), (.12, .42, C("#2c2318"))], c, 10)
    for q in (-1, 1):
        s.tube([(q * .15, .36, 0), (q * .21, .4, 0), (q * .2, .48, 0), (q * .15, .49, 0)], .015, mul(c, .9), 4)
    for k in range(6):
        a = R.uniform(0, TAU)
        t = (math.cos(a) * .13, .56 + R.uniform(0, .1), math.sin(a) * .13)
        s.line((0, .48, 0), t, .014, "#514b2c")
        if k % 2:
            s.ball(.03, t, jit(C("#5e3a34"), .2), n=5, m=3)
    lichen(s, .1, .06, (.04, .03, .163))


@piece(S, "urnTipped")
def urn_tipped(s, _):
    c = C("#7e7f79")
    with s.at(-.4, .16, 0, rz=-88, ry=10):
        s.lathe((0, 0, 0), [(.12, 0), (.06, .05), (.07, .09), (.14, .18), (.165, .3), (.15, .38), (.12, .4), (.17, .44), (.17, .47), (.13, .47), (.1, .42, C("#15110c"))], c, 10)
    s.box(.3, .06, .3, (-.32, 0, -.3), "#686a64", rot=(0, 25, 0))
    s.splat(.24, .15, (.3, .01, .02), "#33271a", 9)
    for k in range(7):
        s.ball(R.uniform(.02, .05), (R.uniform(.12, .52), .01, R.uniform(-.13, .15)), "#3d2f1f", (1.2, .6, 1), 5, 2, .3, half=True)
    for k in range(3):
        s.line((.1, .04, .02), (.36 + .06 * k, .05, -.1 + .1 * k), .014, "#514b2c")
        s.ball(.028, (.37 + .06 * k, .05, -.1 + .1 * k), "#5e3a34", n=5, m=3)


@piece(S, "graveLantern")
def grave_lantern(s, _):
    s.box(.18, .03, .18, (0, 0, 0), "iron", taper=.92)
    for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        s.bar((a * .07, .03, b * .07), (a * .07, .22, b * .07), .012, "iron", caps=False)
    s.candle((0, .03, 0), .08, .028, True)
    s.box(.17, .015, .17, (0, .22, 0), "iron2", skip="")
    s.box(.15, .05, .15, (0, .235, 0), "iron", taper=.4)
    s.tube([(-.035, .28, 0), (-.03, .33, 0), (.03, .33, 0), (.035, .28, 0)], .006, "iron2", 3)
    s.splat(.05, .04, (.02, .034, .02), "linen", 6)


@piece(S, "shovel")
def shovel(s, _):
    """Dropped by a hole somebody started."""
    s.splat(.5, .3, (-.08, .008, .28), "#1c150d", 10)
    for k in range(9):
        a = TAU * k / 9
        s.ball(R.uniform(.05, .1), (-.08 + math.cos(a) * .5, .01, .28 + math.sin(a) * .3), jit(C("#47381f"), .15), (1.3, .6, 1), 6, 2, .25, half=True)
    with s.at(-.1, .09, 0, ry=6, rz=-3):
        s.tube([(-.62, 0, 0), (0, .01, 0), (.38, .0, 0)], .017, "oak", 5)
        s.bar((-.64, .0, -.06), (-.64, .0, .06), .03, "oak2")
        s.grid(lambda u, v: (.36 + .3 * v, -.012 + .025 * abs(u - .5) * 2, (.5 - u) * .2 * (1 - .75 * max(0, v - .6) / .4)), 4, 4, "iron2", both=True)


run()
