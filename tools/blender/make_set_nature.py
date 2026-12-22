"""Midnight Shift: what grows, falls and lies about outdoors (Blender 5.3; set_kit.py): the props of every nature tile, as
one pack, in the late autumn the blackberries set (2026-12-22): conifers in ragged boughs, maples nearly bare, everything
rotting. Only the board's own: the trees round the map (src/render/surroundings.js) are not these.

  python make_set_nature.py            -> public/models/props/pack-nature.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import P, R, C, jit, mix, mul, piece, run  # noqa: E402

N = "nature"


def conifer(s, h, r, tiers, per, trunk, col, bare=.16, droop=.38, col2="fir2", bark="bark", lean=0, flat=False):
    """Boughs in whorls up a trunk: long and drooping low down, short and lifting at the top."""
    top = (lean, h * .985, 0)
    s.trunk([(0, -.05, 0), (lean * .4, h * .42, 0), (lean * .8, h * .93, 0)], trunk, trunk * .2, bark, 6)
    a0 = R.uniform(0, 360)
    for t in range(tiers):
        u = t / (tiers - 1)
        y = h * (bare + (1 - bare) * (u ** .9) * .93)
        L = r * (1 - u) ** .75 + r * .16
        n = max(3, round(per * (1 - u * .45)))
        for k in range(n):
            a = a0 + 360 * k / n + t * 47 + R.uniform(-14, 14)
            c = mix(C(col), C(col2), R.random())
            s.bough((lean * u, y + R.uniform(-.12, .12) * h * .05, 0), a, L * R.uniform(.78, 1.12), L * droop * R.uniform(.7, 1.3) * (1.25 - u), c, .5, 2 if flat or u > .6 else 3, both=False)
    s.cyl(r * .13, .01, h * .12, (lean, h * .9, 0), col, 5, caps="")
    return top


@piece(N, "fir")
def fir(s, _):
    conifer(s, 7, 2.05, 7, 6, .16, "#2b4a37", col2="#1d3728", flat=True)


@piece(N, "cedar")
def cedar(s, _):
    h = 15.6
    s.trunk([(0, -.05, 0), (.05, .9, 0), (0, 6, 0), (.05, 14.6, 0)], .62, .06, "#5e3f2c", 8, flare=1.7, moss=.4)
    for k in range(5):                                                   # a fluted foot
        a = 72 * k + 20
        s.bar((math.sin(math.radians(a)) * .5, .9, math.cos(math.radians(a)) * .5), (math.sin(math.radians(a)) * 1.15, -.05, math.cos(math.radians(a)) * 1.15), .3, "#573a29", caps=False)
    for t in range(12):
        u = t / 11
        y, L = 1.9 + (h - 2.7) * u, 2.95 * (1 - u) ** .7 + .5
        for k in range(6 if u < .6 else 4):
            s.bough((0, y, 0), 60 * k + t * 41 + R.uniform(-12, 12), L * R.uniform(.8, 1.08), L * .62 * R.uniform(.7, 1.2), mix(P["fir"], C("#31503a"), R.random()), .56, 3 if u < .5 else 2, both=False)
    s.cyl(.3, .01, 1.5, (0, h - 1.5, 0), "#2a4833", 5, caps="")


@piece(N, "oldFir")
def old_fir(s, _):
    h = 24.6
    s.trunk([(0, -.05, 0), (.05, 1.2, 0), (0, 9, 0), (.15, 17, 0), (.1, 23, 0)], 1.05, .16, "#5a4433", 9, flare=1.45, moss=.7)
    for k in range(10):                                                  # deep furrows in the bark
        a = math.radians(36 * k + 9)
        s.bar((math.sin(a) * 1.0, 1.1, math.cos(a) * 1.0), (math.sin(a + .06) * .84, R.uniform(5, 8), math.cos(a + .06) * .84), .09, "#33261c", caps=False)
    for k in range(7):                                                   # dead stubs
        a, y = R.uniform(0, 360), R.uniform(5, 11)
        with s.at(0, y, 0, ry=a):
            s.tube([(0, 0, .5), (0, .1, 1.5), (0, -.1, R.uniform(1.9, 2.6))], .07, "#6d6354", 4, r1=.015)
    for t in range(13):
        u = t / 12
        y, L = 10.2 + 13.4 * u, (3.3 * (1 - u) ** .7 + .35) * (.7 if t == 0 else 1)
        for k in range(6 if u < .7 else 4):
            if R.random() < .1:
                continue
            s.bough((.1, y + R.uniform(-.3, .3), 0), 60 * k + t * 39 + R.uniform(-16, 16), L * R.uniform(.7, 1.12), L * .42 * R.uniform(.5, 1.3), mix(P["fir"], P["fir2"], R.random()), .5, 3 if u < .7 else 2, both=False)
    s.cyl(.3, .01, 1.6, (.1, h - 1.6, 0), "fir", 5, caps="")
    for k in range(3):                                                   # shelf fungus
        s.ball(.24, (math.sin(k + .5) * .98, 2.2 + k * .5, math.cos(k + .5) * .98), "#b59a6a", (1, .35, 1), 6, 3)


def bare_tree(s, h, r, limbs, col, twig=2, leaf=None, nleaf=0, spread=.62, moss=0, seedy=0, bend=.3):
    """A deciduous tree in late autumn: limbs, twigs, the last of its leaves in ragged clumps."""
    tips = []
    fork = h * R.uniform(.28, .36)
    s.trunk([(0, -.05, 0), (R.uniform(-.1, .1), fork * .5, 0), (0, fork, 0)], r, r * .72, col, 7, 1.5, moss)
    for k in range(limbs):
        a = math.tau * k / limbs + R.uniform(-.35, .35)
        hh, d = h * R.uniform(.78, 1.0), h * spread * R.uniform(.35, .6)
        p = [(0, fork * .92, 0), (math.sin(a) * d * .35, fork + (hh - fork) * .4, math.cos(a) * d * .35), (math.sin(a) * d * .75, fork + (hh - fork) * .75, math.cos(a) * d * .75), (math.sin(a) * d, hh, math.cos(a) * d)]
        s.tube(p, r * .5, jit(C(col), .12), 5, r1=.03)
        for q in range(twig):
            i = 1 + q % 2
            b, L = a + R.uniform(-1.3, 1.3), h * R.uniform(.14, .24)
            o = p[i]
            e = (o[0] + math.sin(b) * L, o[1] + L * R.uniform(.5, 1), o[2] + math.cos(b) * L)
            m = tuple((x + y) / 2 + (.1 if n == 1 else 0) for n, (x, y) in enumerate(zip(o, e)))
            s.tube([o, m, e], r * .2, col, 3, r1=.012)
            tips.append(e)
        tips.append(p[3])
    if leaf:
        for _ in range(nleaf):
            x, y, z = R.choice(tips)
            q = R.uniform(.5, 1.0) * h * .085
            s.ball(q, (x + R.uniform(-.4, .4), y + R.uniform(-.5, .2), z + R.uniform(-.4, .4)), R.choice(leaf), (1.15, .62, 1), 6, 3, rough=.5, j=.2)
    return tips


@piece(N, "maple")
def maple(s, _):
    bare_tree(s, 11.4, .46, 5, "#57493a", 3, ("#6e4a24", "#7c5628", "#573a22", "#665230"), 17, .66, .9)
    for k in range(5):                                                   # licorice fern and moss on its trunk
        a = k * 1.25
        s.ball(.34, (math.sin(a) * .36, .9 + k * .55, math.cos(a) * .36), "moss2", (1, 1.5, 1), 5, 3, rough=.4)


@piece(N, "alder")
def alder(s, _):
    h = 9.7
    s.trunk([(0, -.05, 0), (.08, 3, .05), (-.06, 6, 0), (.05, h * .97, 0)], .2, .03, "#a49f93", 6, 1.3)
    for k in range(9):                                                   # its dark eyes and lichen
        a, y = R.uniform(0, 6.28), R.uniform(.6, 5.5)
        q = .2 * (1 - y / 11)
        with s.at(math.sin(a) * q * 1.02 + .05, y, math.cos(a) * q * 1.02, ry=math.degrees(a)):
            s.panel(.14, .06, (0, 0, .02), "#2c2a27")
    for k in range(15):
        a, y = 137 * k, 3.2 + 6.0 * k / 15
        L = (1.65 - .9 * (k / 15)) * R.uniform(.7, 1.05)
        with s.at(0, y, 0, ry=a):
            s.tube([(0, 0, 0), (0, L * .35, L * .6), (R.uniform(-.2, .2), L * .8, L)], .05, "#8b857a", 3, r1=.01)
            s.tube([(0, L * .3, L * .5), (.25 * L, L * .7, L * .7)], .022, "#8b857a", 3, r1=.008)
            if R.random() < .7:
                s.ball(.36, (R.uniform(-.1, .1), L * .8, L * .92), R.choice(("#6f5a2c", "#5c4c2a", "#7c6a34")), (1, .7, 1), 5, 3, rough=.6, j=.2)


@piece(N, "snag")
def snag(s, _):
    end = s.trunk([(0, -.05, 0), (.05, 2, 0), (-.08, 5.5, .05), (.05, 9.2, 0)], .5, .24, "#8a8174", 8, 1.5, .4)
    for k, p in enumerate(end):                                          # snapped off in splinters
        q = end[(k + 1) % len(end)]
        m = (p + q) / 2
        s.face([tuple(p), tuple(q), (m.x * .9, 9.2 + R.uniform(.2, 1.25), m.z * .9)], "#a3957c")
        s.face([tuple(q), tuple(p), (m.x * .9, 9.2 + .1, m.z * .9)], "#5c5142")
    for k in range(9):
        a, y, L = 137 * k, 2.6 + k * .7, R.uniform(.5, 1.5)
        with s.at(0, y, 0, ry=a):
            s.tube([(0, 0, .25), (0, .1, L * .7), (.1, -.12, L)], .06, "#7c7366", 4, r1=.014)
    for y, a in ((4.4, 20), (5.6, 200), (6.4, 70)):                      # woodpecker holes
        with s.at(0, y, 0, ry=a):
            s.panel(.16, .24, (0, 0, .4), "#15110d")
    for k in range(4):
        with s.at(0, 1.3 + k * .42, 0, ry=130 + k * 20):
            s.ball(.2, (0, 0, .42), "#a08a60", (1.2, .3, .8), 6, 2, half=True)


@piece(N, "shorePine")
def shore_pine(s, _):
    p = [(0, -.05, 0), (.25, 1.3, 0), (1.0, 2.7, .1), (2.1, 3.9, 0), (3.1, 4.6, 0)]
    s.trunk(p, .24, .1, "#54453a", 6, 1.5)
    for a, b in (((1.0, 2.7, .1), (1.9, 3.3, 1.5)), ((1.6, 3.3, .05), (3.0, 3.9, -1.5)), ((2.1, 3.9, 0), (1.5, 5.2, -.4)), ((2.6, 4.2, 0), (4.4, 5.0, .7)), ((.6, 2.0, .05), (.1, 2.7, -.7))):
        m = tuple((x + y) / 2 + (.2 if i == 1 else 0) for i, (x, y) in enumerate(zip(a, b)))
        s.tube([a, m, b], .08, "#54453a", 4, r1=.03)
    # Needles in flat, wind-combed pads, all streaming the same way.
    for x, y, z, r in ((1.9, 3.5, 1.3, .95), (3.0, 4.1, -1.3, 1.05), (1.5, 5.3, -.4, .9), (2.7, 5.3, .3, 1.2), (4.2, 5.1, .6, 1.05), (3.4, 5.7, -.4, .95), (.25, 2.85, -.75, .5)):
        s.ball(r, (x, y, z), R.choice(("#2f4a36", "#26402f", "#385238")), (1.25, .3, .85), 8, 3, rough=.5, j=.14, col2="fir2")
        for k in range(3):
            q = r * R.uniform(.5, .9)
            s.bough((x + r * .5, y - .05, z + R.uniform(-.4, .4) * r), 90 + R.uniform(-32, 32), q * 1.15, .1, "#33503a", .4, 2)
    s.weeds(.2, .2, 0, 4, .4)


@piece(N, "swordFern")
def sword_fern(s, _):
    s.fern((0, 0, 0), 1.3, 9, "fern", .72)
    s.fern((0, 0, 0), 1.2, 4, "#6b5326", .22)                             # last year's, brown and flat
    s.ball(.16, (0, .02, 0), "#3a2c1e", (1, .7, 1), 5, 3)


@piece(N, "salal")
def salal(s, _):
    for k in range(13):
        a, d = R.uniform(0, 360), R.uniform(.15, .7)
        with s.at(0, 0, 0, ry=a):
            h = R.uniform(.45, .95)
            s.line((0, 0, d * .3), (0, h, d), .03, "#4c3626")
            for q in range(4):
                t = R.uniform(.4, 1)
                c = jit(mix(C("#33502f"), C("#54683a"), R.random()) if R.random() < .85 else C("#7a3f2c"), .15)
                with s.at(0, h * t, d * (.3 + .7 * t), ry=R.uniform(0, 360), rx=R.uniform(-25, 30)):
                    w = R.uniform(.11, .17)
                    s.leaf([(0, 0, 0), (w, .02, w * 1.1), (0, -.02, w * 2.5), (-w, .02, w * 1.1)], c)
    s.ball(.6, (0, .12, 0), "#22331f", (1.1, .7, 1), 7, 3, rough=.4)


@piece(N, "stump")
def stump(s, _):
    n, h = 9, 1.15
    prof = [(1.28, -.03), (.92, .3), (.78, .75), (.74, h)]
    ring = lambda r, y, k: (math.sin(math.tau * k / n) * r * (1 + .1 * math.sin(k * 2.4 + y * 3)), y + (.16 * math.sin(k * .7) if y == h else 0), math.cos(math.tau * k / n) * r * (1 + .1 * math.cos(k * 1.7)))
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        for k in range(n):
            c = jit(P["bark"], .2)
            s.face([ring(r0, y0, k), ring(r0, y0, k + 1), ring(r1, y1, k + 1), ring(r1, y1, k)], mix(c, P["moss2"], .55) if R.random() < .3 else c)
    s.face([ring(.74, h, k) for k in range(n)], "#8f7450")
    s.face([(x * .6, y + .012, z * .6) for x, y, z in (ring(.74, h, k) for k in range(n))], "#6f5638", "flat")
    s.face([(x * .25, y + .02, z * .25) for x, y, z in (ring(.74, h, k) for k in range(n))], "#3a2a1c", "flat")
    with s.at(-.1, h, -.62, ry=10):                                       # the hinge it tore from
        for k in range(5):
            s.face([(-.4 + k * .16, -.1, 0), (-.24 + k * .16, -.1, 0), (-.32 + k * .16, R.uniform(.3, .75), .03)], "#a58a60")
            s.face([(-.24 + k * .16, -.1, -.03), (-.4 + k * .16, -.1, -.03), (-.32 + k * .16, .4, -.03)], "#6d573a")
    for a in (25, 205):                                                   # springboard notches
        with s.at(0, .72, 0, ry=a):
            s.box(.3, .15, .1, (0, 0, .74), "#120d09", skip="bk", kind="flat")
    # Huckleberry growing out of the top, moss, a candle-snuff of fungus.
    for k in range(6):
        a = R.uniform(0, 6.28)
        e = (.2 + math.sin(a) * .55, h + R.uniform(.7, 1.35), .15 + math.cos(a) * .55)
        s.line((.2, h - .02, .15), e, .03, "#5c3a2a")
        for q in range(3):
            t = .5 + q * .24
            with s.at(.2 + (e[0] - .2) * t, h + (e[1] - h) * t, .15 + (e[2] - .15) * t, ry=R.uniform(0, 360)):
                s.leaf([(0, 0, 0), (.09, .03, .1), (0, 0, .24), (-.09, .03, .1)], R.choice(("#5d3b2a", "#64602f", "#44522d")))
    s.ball(.42, (-.15, h - .02, .1), "moss", (1.2, .3, 1), 7, 2, half=True, rough=.4)
    for k in range(3):
        with s.at(0, .3 + k * .17, 0, ry=80 + k * 18):
            s.ball(.17, (0, 0, .86), "#b98e55", (1.3, .28, .9), 6, 2, half=True)


@piece(N, "mushrooms", cast=False)
def mushrooms(s, _):
    s.splat(.62, .55, (0, .008, 0), "#33291e", 8)
    for x, z, h, r, c in ((-.45, .1, .3, .19, "#9a5a2c"), (-.18, -.2, .24, .15, "#a86a34"), (.02, .12, .42, .22, "#b4742f"), (.2, -.14, .2, .13, "#8a3524"), (.3, .3, .3, .16, "#9c6230"), (-.05, .6, .16, .1, "#8a3524"), (-.6, -.3, .14, .09, "#b4742f")):
        lean = R.uniform(-.06, .06)
        s.tube([(x, 0, z), (x + lean, h, z)], .035, "#cbbf9f", 5, r1=.022)
        s.lathe((x + lean, h - .02, z), [(r, 0), (r * .92, .045), (r * .55, .105), (r * .12, .13)], c, 8)
        s.lathe((x + lean, h - .015, z), [(.02, .02), (r * .96, 0)], "#d8c69c", 8, top=False)
    s.leaves(5, .7, .6)


@piece(N, "skunkCabbage")
def skunk_cabbage(s, _):
    for k in range(7):
        with s.at(0, 0, 0, ry=360 * k / 7 + R.uniform(-15, 15)):
            L, h, w = R.uniform(.8, 1.15), R.uniform(.35, .8), R.uniform(.2, .28)
            c = jit(mix(C("#4f6b2e"), C("#7b7034"), R.random() * .7), .12)
            s.leaf([(0, 0, .04), (w, h * .9, L * .5), (0, h * .8, L * .5)], c, None)
            s.leaf([(0, 0, .04), (0, h * .8, L * .5), (-w, h * .9, L * .5)], mul(c, .85), None)
            s.leaf([(w, h * .9, L * .5), (w * .5, h * .7, L * .85), (0, h * .4, L), (0, h * .8, L * .5)], mul(c, 1.1), None)
            s.leaf([(0, h * .8, L * .5), (0, h * .4, L), (-w * .5, h * .7, L * .85), (-w, h * .9, L * .5)], c, None)
    s.splat(.6, .5, (0, .01, 0), "#1f1c18", 8)
    s.cyl(.05, .03, .34, (.05, 0, .05), "#9b8a3a", 5)


@piece(N, "mossRock")
def moss_rock(s, _):
    s.rock(.82, (0, .3, 0), "#5f605b", (1.12, .86, 1.0), 9, 6, moss=.8)
    s.rock(.32, (.62, .08, .5), "#5a5b56", (1.2, .7, 1), 6, 3, moss=.5)
    s.weeds(-.66, .52, 0, 5, .36, "#58683a")
    for k in range(4):
        a = R.uniform(0, 360)
        with s.at(.05, .92, -.05, ry=a):
            s.leaf([(0, 0, 0), (.04, .16, .12), (0, .1, .3), (-.04, .16, .12)], "fern")


@piece(N, "talus")
def talus(s, _):
    for r, x, y, z, sc in ((1.05, 0, .55, 0, (1.05, .95, .95)), (.7, 1.35, .3, .7, (1.2, .75, .9)), (.55, -.85, .22, .9, (1, .8, 1.1)), (.62, .5, 1.45, -.35, (1.1, .75, .9)), (.34, 1.9, .1, -.3, (1, .8, 1)), (.26, .3, .1, 1.35, (1.2, .7, 1))):
        with s.at(x, y, z, ry=R.uniform(0, 360), rx=R.uniform(-15, 15)):
            s.rock(r, (0, 0, 0), jit(C("#66655f"), .1), sc, 7, 4, moss=.42, j=.14)
    s.weeds(.9, 1.0, 0, 4, .35)
    s.weeds(-1.0, -.4, 0, 3, .3)


def fallen(s, L, r, col="#5a4433", moss=.6, y=None):
    y = r * .85 if y is None else y
    s.logbar((-L / 2, y, 0), (L / 2, y * .92, .1), r, col, 9, "#7d6748", r * .8, moss)


@piece(N, "rootWad")
def root_wad(s, _):
    s.logbar((-2.1, 1.05, 0), (5.1, .5, .2), .62, "#5a4433", 9, "#7d6748", .4, .5)
    for k in range(15):                                                  # the roots it tore up, a wall of earth in them
        a, L = math.tau * k / 15 + R.uniform(-.2, .2), R.uniform(1.15, 2.05)
        o = (-2.25, 1.6 + math.cos(a) * .4, math.sin(a) * .4)
        m = (-2.6 - R.uniform(0, .4), 1.6 + math.cos(a) * L * .65, math.sin(a) * L * .65)
        e = (-2.5 - R.uniform(-.3, 1.0), max(.05, 1.6 + math.cos(a + .25) * L), math.sin(a + .25) * L)
        s.tube([o, m, e], .15, jit(P["bark2"], .2), 4, r1=.03)
    s.ball(1.55, (-2.35, 1.5, 0), "#3e2f22", (.32, 1.0, 1.05), 9, 6, rough=.4, j=.2)
    for k in range(5):
        s.rock(R.uniform(.12, .24), (-2.75, R.uniform(.7, 2.3), R.uniform(-1, 1)), "#6a665d", (1, 1, 1), 5, 3)
    s.splat(1.1, 1.7, (-2.9, .015, 0), "#2a2119", 10)                       # the hole it left
    s.fern((1.0, 1.35, .1), .6, 6, "fern", .4)
    for x in (.2, 2.4, 3.6):
        s.ball(.36, (x, 1.35 - x * .16, .1), "moss", (1.5, .35, .9), 7, 2, half=True, rough=.4)


@piece(N, "deadfall")
def deadfall(s, _):
    fallen(s, 7.4, .46)
    for x, a in ((-2.2, 50), (-.6, -40), (1.3, 65), (2.6, -55)):
        with s.at(x, .6, 0, rx=a):
            s.tube([(0, .2, 0), (.1, .7, 0), (.3, R.uniform(.9, 1.35), .08)], .07, "#6d5a46", 4, r1=.015)
    for x in (-2.9, -1.4, .4, 1.9):
        s.ball(.42, (x, .74, .02), "moss", (1.7, .32, .9), 7, 2, half=True, rough=.5)
    s.fern((-.4, .78, .1), .5, 5, "fern", .36)
    for k in range(4):
        with s.at(2.4 + k * .16, .5 - k * .04, .36, ry=5):
            s.ball(.14, (0, 0, 0), "#c08f52", (1.2, .3, 1), 6, 2, half=True)
    s.leaves(6, 3, .8)


@piece(N, "branches", cast=False)
def branches(s, _):
    for k in range(7):
        a, L = R.uniform(0, 360), R.uniform(1.0, 1.9)
        with s.at(R.uniform(-.3, .4), .05 + k * .012, R.uniform(-.2, .5), ry=a):
            s.tube([(0, 0, -L * .45), (R.uniform(-.1, .1), .05, 0), (0, .02, L * .5)], .035, jit(P["bark"], .2), 3, r1=.01)
            if k < 4:
                s.bough((0, .06, L * .15), R.uniform(-30, 30), .55, .04, "#46432a" if k % 2 else "fir2", .5, 2)
    s.leaves(9, 1.1, 1.1)


@piece(N, "wireFence")
def wire_fence(s, _):
    xs = (-2.95, -1.0, .95, 2.95)
    tilt = (4, -7, 14, -3)
    top = []
    for x, t in zip(xs, tilt):
        with s.at(x, -.05, 0, rz=t):
            s.cyl(.075, .06, 1.35, (0, 0, 0), jit(C("#6d6353"), .15), 6, top="#8a7c64")
        top.append(lambda h, x=x, t=t: (x - math.sin(math.radians(t)) * h, h * math.cos(math.radians(t)) - .05, .07))
    for h, sag in ((.4, .1), (.75, .04), (1.1, .07)):
        for a, b in zip(top, top[1:]):
            s.rope(a(h), b(h), sag, .008, "#6e5342", 4)
            for k in range(1, 4):
                p = [x + (y - x) * k / 4 for x, y in zip(a(h), b(h))]
                s.line((p[0] - .03, p[1] - sag * .9 - .04, p[2]), (p[0] + .03, p[1] - sag * .9 + .04, p[2]), .012, "#6e5342")
    s.leaf([(-.2, .62, .09), (.1, .6, .1), (.05, .35, .12), (-.12, .3, .1)], "#7c2f28", None)            # a scrap of cloth
    for x in xs:
        s.weeds(x + .1, .05, 0, 4, .45)


@piece(N, "boulder")
def boulder(s, _):
    s.rock(.66, (0, .24, 0), "#6b6b66", (1, .85, .95), 8, 5, moss=.35)
    s.weeds(.5, .3, 0, 3, .25)


@piece(N, "shrub")
def shrub(s, _):
    for k in range(9):
        a = math.tau * k / 9 + R.uniform(-.3, .3)
        s.line((0, 0, 0), (math.sin(a) * .75, R.uniform(.7, 1.25), math.cos(a) * .75), .035, "#4b3728")
    for k in range(7):
        a, d = math.tau * k / 7, R.uniform(.3, .52)
        s.ball(R.uniform(.28, .42), (math.sin(a) * d, R.uniform(.35, .95), math.cos(a) * d), R.choice(("#33432a", "#46452a", "#2c3c28")), (1, .85, 1), 6, 4, rough=.5, j=.18, col2="#231f17")
    for k in range(16):
        a, e = R.uniform(0, 360), R.uniform(.3, 1.2)
        with s.at(0, e, 0, ry=a, rx=R.uniform(-30, 30)):
            q = .82 * math.sqrt(max(.1, 1 - (e / 1.5) ** 2))
            s.leaf([(0, 0, q - .12), (.07, .02, q), (0, .0, q + .14), (-.07, .02, q)], R.choice(("#4c6236", "#6a5a30", "#75452c")))


@piece(N, "log")
def log(s, _):
    fallen(s, 3.6, .38, "#5e4632", .5)
    s.tube([(.6, .5, .1), (.75, .9, .2), (.95, 1.05, .2)], .08, "#5e4632", 5, r1=.04, caps=True)
    s.ball(.3, (-.7, .62, 0), "moss", (1.8, .35, 1), 7, 2, half=True, rough=.4)
    for k in range(3):
        s.ball(.12, (-.1 + k * .2, .42, .36), "#b98e55", (1.2, .3, 1), 6, 2, half=True)
    s.leaves(6, 1.6, .5)
    s.weeds(-1.3, .4, 0, 4, .4)


@piece(N, "steppingStone")
def stepping_stone(s, _):
    n = 9
    q = [(math.sin(math.tau * k / n) * .54 * R.uniform(.86, 1), math.cos(math.tau * k / n) * .52 * R.uniform(.86, 1)) for k in range(n)]
    for k in range(n):
        a, b = q[k], q[(k + 1) % n]
        s.face([(a[0], -.35, a[1]), (b[0], -.35, b[1]), (b[0], .08, b[1]), (a[0], .08, a[1])], jit(C("#4d504c"), .1))
        s.face([(a[0], .08, a[1]), (b[0], .08, b[1]), (b[0] * .84, .13, b[1] * .84), (a[0] * .84, .13, a[1] * .84)], jit(C("#6f736d"), .1))
    s.face([(x * .84, .13, z * .84) for x, z in q], "#7e817a")
    s.splat(.24, .16, (.12, .136, .1), "#5b6a45", 7)
    s.splat(.14, .18, (-.2, .136, -.14), "#565b54", 7)


@piece(N, "weeds")
def weeds(s, _):
    s.splat(2.75, 2.7, (0, .012, 0), "#3c3626", 13, .16)
    s.splat(1.5, 1.3, (.5, .02, -.3), "#4a4129", 9, .3)
    for _ in range(46):
        a, d = R.uniform(0, 6.28), 2.55 * math.sqrt(R.random())
        s.weeds(math.sin(a) * d, math.cos(a) * d, 0, R.randint(3, 4), R.uniform(.35, .85), None, .3)
    for _ in range(13):                                                  # dead stalks: dock, thistle, Queen Anne's lace
        a, d = R.uniform(0, 6.28), 2.3 * math.sqrt(R.random())
        x, z, h = math.sin(a) * d, math.cos(a) * d, R.uniform(.8, 1.45)
        c = R.choice(("#5a3a26", "#6d5a3a", "#4c3a2a"))
        s.line((x, 0, z), (x + .08, h, z), .025, c)
        if R.random() < .5:
            s.lathe((x + .08, h - .03, z), [(.01, 0), (.11, .06), (.09, .075)], "#7a6748", 6)
        else:
            s.cyl(.045, .02, .34, (x + .06, h * .72, z), c, 5)
    for x, z in ((-1.3, .8), (1.4, 1.1), (.4, -1.6)):
        s.ball(.42, (x, .16, z), "#3f4527", (1.1, .7, 1), 7, 3, rough=.6, j=.2)
    s.tyre((-.9, .17, -1.4), (.1, 1, .15), .34, .2, 10)
    with s.at(1.6, .03, -.6, ry=40):
        s.cyl(.034, .034, .13, (0, .03, 0), "#8a3a30", 6, rot=(90, 0, 0), caps="tb")


@piece(N, "hedge")
def hedge(s, _):
    """Laurel nobody has cut in years: brown inside, a gap broken through it."""
    for k in range(15):
        x = -3.0 + 6.0 * k / 14
        if k in (9, 10):
            s.line((x, 0, 0), (x + .2, .8, .2), .04, "#4b3728")
            continue
        h = R.uniform(1.0, 1.38)
        s.line((x, 0, R.uniform(-.2, .2)), (x + R.uniform(-.2, .2), h, 0), .06, "#4b3728")
        s.ball(.56, (x, h * .52, R.uniform(-.08, .08)), R.choice(("#2e4229", "#36492c", "#45492a")), (.78, h * .92, 1.0), 7, 5, rough=.42, j=.18, col2="#27251a")
    for k in range(26):
        x, a = R.uniform(-3.1, 3.1), R.uniform(0, 6.28)
        if .5 < x < 1.5:
            continue
        with s.at(x, R.uniform(.5, 1.4), math.cos(a) * .5, ry=R.uniform(0, 360), rx=R.uniform(-30, 30)):
            s.leaf([(0, 0, 0), (.08, .02, .1), (0, 0, .26), (-.08, .02, .1)], R.choice(("#4c6236", "#5c6538", "#75502c")))
    s.leaves(14, 3.1, .9)
    for x in (-2.4, -.4, 2.2):
        s.weeds(x, .7, 0, 5, .4)


@piece(N, "grassTufts")
def grass_tufts(s, _):
    for x, z, n, h in ((0, 0, 7, .5), (.42, .2, 6, .38), (.2, .32, 4, .26)):
        s.weeds(x, z, 0, n, h, None, .24)
    s.leaves(2, .4, .3)


@piece(N, "mudPatch", cast=False)
def mud_patch(s, _):
    s.splat(1.35, .95, (0, .01, 0), "#40331f", 11, .22)
    s.splat(1.0, .66, (.05, .018, 0), "#342918", 10, .25)
    s.splat(.5, .28, (.2, .026, .1), "#27303a", 9, .3)
    for k in range(3):                                                    # a boot went in, and out again
        with s.at(-.75 + k * .5, .03, -.18 + (k % 2) * .34, ry=80):
            s.splat(.06, .15, (0, 0, 0), "#1c160e", 7, .1)
            s.splat(.05, .06, (0, .001, -.2), "#1c160e", 6, .1)


def drift(s, L, r, col, bend=.2, wad=False, y=None):
    y = y or r * .8
    p = [(-L / 2, y, 0), (-L / 6, y + .04, bend), (L / 5, y, bend * .7), (L / 2, y * .8, -bend * .3)]
    s.trunk([(x, yy, z) for x, yy, z in p][:1] * 1 + p[1:], r, r * .5, col, 8, 1.0) if False else s.tube(p, r, jit(C(col), .08), 8, r1=r * .55, caps=True)
    for k in range(3):                                                    # splits, silver with salt
        t = R.uniform(-.4, .4)
        s.line((t * L, y + r * .93, bend * .6), (t * L + L * .16, y + r * .88, bend * .55), .035, "#5f5647", "flat")
    if wad:
        for k in range(9):
            a, q = math.tau * k / 9, R.uniform(.4, .8) * r * 2.4
            s.tube([(-L / 2, y + r * .1, 0), (-L / 2 - .3, y + math.cos(a) * q * .6 + .2, math.sin(a) * q * .6), (-L / 2 - R.uniform(.2, .8), max(.03, y + .2 + math.cos(a) * q), math.sin(a) * q)], r * .28, jit(C(col), .15), 4, r1=.03)


@piece(N, "driftLog", "driftLog2", "driftLog3", "driftLog4")
def drift_logs(s, name):
    if name == "driftLog":
        drift(s, 6.4, .36, "#a39a86", .3, True)
        s.tube([(1.2, .4, .2), (1.5, .95, .4), (1.9, 1.1, .5)], .1, "#a39a86", 5, r1=.03)
    elif name == "driftLog2":
        drift(s, 4.8, .33, "#8f8571", .35)
        s.tube([(-.6, .4, .3), (-.8, .75, .55)], .09, "#8f8571", 5, r1=.05, caps=True)
        s.ball(.2, (.7, .5, .3), "#4a4f3a", (1.6, .4, .8), 6, 3, rough=.4)
    elif name == "driftLog3":
        drift(s, 3.0, .27, "#b0a78f", .12)
        s.tube([(.3, .3, .1), (.5, .75, -.1), (.75, .88, -.2)], .07, "#b0a78f", 4, r1=.02)
        s.tube([(.7, .3, .05), (1.2, .5, .35)], .06, "#b0a78f", 4, r1=.02)
    else:                                                                 # a sawn beam off some pier, its bolts still in
        s.bar((-2.3, .16, -.2), (2.05, .15, .15), .3, "#7d725e")
        for x in (-1.7, -1.3, 1.4):
            s.cyl(.045, .045, .06, (x, .31, -.15 + (x + 2.3) * .08), "rust", 6)
        s.ribbon([(-1.9, -.2), (-1.4, -.1)], .2, .318, "#5b4a38")
        for k in range(5):
            s.ball(.05, (.2 + k * .12, .32, .0 + (k % 2) * .08), "#c9c2ad", (1, .7, 1), 5, 2, half=True)
    s.leaves(3, 1.2, .5, cols=("#54502f", "#3d3a22"))


@piece(N, "driftJam", "driftJam2")
def drift_jam(s, name):
    two = name == "driftJam2"
    for k in range(9 if two else 8):
        a, L, r = R.uniform(0, 180), R.uniform(3.0, 6.3), R.uniform(.18, .36)
        with s.at(R.uniform(-.7, .7), .15 + k * .17, R.uniform(-.7, .7), ry=a, rz=R.uniform(-9, 9)):
            drift(s, L, r, R.choice(("#a39a86", "#8f8571", "#b0a78f", "#7a705e")), R.uniform(-.2, .2), k == 2, y=r)
    with s.at(.6, .2, 1.3, ry=30):
        s.crate((0, 0, 0), .7, .5, "#8d846f", 0, True)
    s.ball(.23, (-1.4, .25, 1.6), "#b0582a", (1, 1, 1), 8, 5)             # a float, net and rope
    s.rope((-1.4, .4, 1.6), (.4, 1.3, .3), .35, .02, "rope", 6)
    for _ in range(7):
        s.tube([(x := R.uniform(-1.6, 1.6), .9, z := R.uniform(-1.2, 1.2)), (x + .2, .5, z + .3), (x + .1, .06, z + .5)], .03, "#4b4426", 3, r1=.01)


@piece(N, "kelp", cast=False)
def kelp(s, _):
    """Bull kelp thrown up in a heap: whips, bulbs, blades."""
    for k in range(5):
        a, L = math.radians(72 * k + R.uniform(-20, 20)), R.uniform(1.5, 2.7)
        p = [(0, .07, 0)] + [(math.sin(a + q * .28 * (1 if k % 2 else -1)) * L * q / 4, .05 + .03 * (q % 2), math.cos(a + q * .28 * (1 if k % 2 else -1)) * L * q / 4) for q in range(1, 5)]
        s.tube(p, .035, jit(C("#5b5226"), .15), 4, r1=.05)
        x, y, z = p[-1]
        s.ball(.12, (x, .1, z), "#6e6330", (1, 1, 1), 6, 4)
        for q in range(4):
            b = a + (q - 1.5) * .45
            e = (x + math.sin(b) * .7, .03, z + math.cos(b) * .7)
            s.leaf([(x, .08, z), (x + math.sin(b + .12) * .4, .06, z + math.cos(b + .12) * .4), e, (x + math.sin(b - .12) * .4, .05, z + math.cos(b - .12) * .4)], jit(C("#4a4a22"), .2))
    s.splat(.7, .6, (0, .02, 0), "#3b381d", 9, .35)
    for x, z in ((.7, .4), (-.6, .7), (.2, -.9)):
        s.lathe((x, .0, z), [(.09, 0), (.07, .05), (.01, .08)], "#c3b48f", 6)


@piece(N, "beachGrass")
def beach_grass(s, _):
    for k in range(15):
        a, h, l_ = R.uniform(0, 6.28), R.uniform(.7, 1.55), R.uniform(.15, .55)
        c = jit(mix(C("#8f8a55"), C("#b3a366"), R.random()), .15)
        x, z = math.cos(a) * .1, math.sin(a) * .1
        w = .028
        p = (x + l_ * .3 + math.cos(a) * l_ * .4, h * .65, z + math.sin(a) * l_ * .4)
        e = (x + l_ * .8 + math.cos(a) * l_ * .5, h, z + math.sin(a) * l_ * .5)
        sx, sz = -math.sin(a) * w, math.cos(a) * w
        s.leaf([(x - sx, 0, z - sz), (x + sx, 0, z + sz), (p[0] + sx * .8, p[1], p[2] + sz * .8), (p[0] - sx * .8, p[1], p[2] - sz * .8)], c)
        s.leaf([(p[0] - sx * .8, p[1], p[2] - sz * .8), (p[0] + sx * .8, p[1], p[2] + sz * .8), e], mul(c, 1.1))
    s.lathe((0, -.02, 0), [(.42, 0), (.22, .1), (.05, .14)], "sand", 7)


@piece(N, "dune")
def dune(s, _):
    def f(u, v):
        x, z = (u - .5) * 7.4, (.5 - v) * 6.8
        d = math.hypot(x / 3.7, z / 3.4)
        k = max(0, 1 - d * d)
        h = 2.0 * k ** 1.15 * (1 + .25 * math.sin(x * 1.1 + z * .5)) + .07 * math.sin(x * 3.2 + z * 1.4) * k
        if d > 1:
            x, z = x / d, z / d
        return (x, max(0, h) - .02, z)
    s.grid(f, 14, 12, lambda u, v: mix(P["sand"], P["sand2"], .5 + .5 * math.sin(u * 7 + v * 4)), j=.02)
    for x, z in ((-1.2, .5), (.3, -.6), (1.5, .4), (-.3, 1.4), (.9, -1.6)):
        u, v = x / 7.4 + .5, .5 - z / 6.8
        y = f(u, v)[1]
        for k in range(8):
            a, h = R.uniform(0, 6.28), R.uniform(.5, 1.1)
            c = jit(C("#a0965a"), .18)
            s.leaf([(x - math.sin(a) * .03, y - .05, z + math.cos(a) * .03), (x + math.sin(a) * .03, y - .05, z - math.cos(a) * .03), (x + .3 + math.cos(a) * .35, y + h, z + math.sin(a) * .35)], c)
    # A length of old sand fence, half buried.
    for k in range(11):
        x = -2.4 + k * .2
        y = f(x / 7.4 + .5, .5 - 1.9 / 6.8)[1]
        with s.at(x, y - .1, 1.9 + .05 * math.sin(k), rz=R.uniform(-9, 9)):
            s.box(.045, R.uniform(.5, .8), .015, (0, 0, 0), jit(C("#8d8069"), .15), skip="blr")


@piece(N, "basaltCols")
def basalt_cols(s, _):
    for k, (x, z, r, h) in enumerate(((0, 0, .62, 3.3), (-.95, .35, .5, 2.3), (.95, .2, .52, 2.6), (.4, -.95, .55, 2.9), (-.55, -.85, .52, 2.0), (.3, .92, .45, 1.45), (-.4, 1.1, .4, .8), (1.7, -.55, .45, 1.6), (1.55, .95, .42, .95), (-1.35, -.55, .38, 1.2), (1.05, -1.7, .4, 1.0))):
        with s.at(x, 0, z, ry=R.uniform(0, 60), rz=R.uniform(-3, 3)):
            c = jit(C("#3b3f40"), .12)
            n = 6
            q = lambda rr, y, i: (math.sin(math.tau * i / n) * rr, y + .07 * math.sin(i * 2 + k), math.cos(math.tau * i / n) * rr)
            ys = [-.1] + [h * t for t in (.36, .7)] + [h]
            for y0, y1 in zip(ys, ys[1:]):
                w = R.uniform(.95, 1.02)
                for i in range(n):
                    s.face([q(r * w, y0, i), q(r * w, y0, i + 1), q(r * w, y1 - .03, i + 1), q(r * w, y1 - .03, i)], jit(c, .1))
            s.face([q(r * .98, h - .03, i) for i in range(n)], mul(c, 1.4))
            if k in (0, 3, 7):                                             # gulls
                s.face([q(r * .6, h - .018, i) for i in range(n)], "#a9a89c", "flat")
    s.rock(.5, (2.2, .1, .3), "#34383a", (1.1, .7, 1), 6, 3)
    s.rock(.36, (-1.1, .08, 1.0), "#34383a", (1.2, .7, 1), 6, 3)
    for x, z in ((.75, 1.15), (-1.3, .75)):
        s.weeds(x, z, 0, 4, .4)


@piece(N, "tidePool", cast=False)
def tide_pool(s, _):
    n = 12
    rim = [(math.sin(math.tau * k / n) * R.uniform(1.2, 1.42), math.cos(math.tau * k / n) * R.uniform(1.05, 1.35)) for k in range(n)]
    for k in range(n):
        a, b = rim[k], rim[(k + 1) % n]
        y = .2 + .1 * math.sin(k * 1.9)
        y2 = .2 + .1 * math.sin((k + 1) % n * 1.9)
        s.face([(a[0], -.02, a[1]), (b[0], -.02, b[1]), (b[0] * .84, y2, b[1] * .84), (a[0] * .84, y, a[1] * .84)], jit(C("#34393a"), .16))
        s.face([(a[0] * .84, y, a[1] * .84), (b[0] * .84, y2, b[1] * .84), (b[0] * .66, .07, b[1] * .66), (a[0] * .66, .07, a[1] * .66)], jit(C("#2b3132"), .16))
    s.face([(x * .68, .1, z * .68) for x, z in rim], "#1d3540", "flat")
    s.face([(x * .3 - .2, .106, z * .2 + .2) for x, z in rim], "#35586a", "flat")
    def star(x, z, y, r, c, a0):
        p = [(x + math.sin(a0 + math.pi * k / 5) * (r if k % 2 == 0 else r * .36), y, z + math.cos(a0 + math.pi * k / 5) * (r if k % 2 == 0 else r * .36)) for k in range(10)]
        for k in range(10):
            s.face([p[k], p[(k + 1) % 10], (x, y + r * .3, z)], c)
    star(.35, .25, .12, .22, "#a84a2a", .3)
    star(-.95, .3, .2, .19, "#6a3a6a", 1.1)
    for x, z, c in ((-.35, -.3, "#3f8a6a"), (-.1, -.5, "#4a9a74"), (.55, -.35, "#3f8a6a")):       # anemones
        s.lathe((x, .1, z), [(.08, 0), (.1, .05), (.12, .07, C("#7ac0a0")), (.03, .06)], c, 8)
    for k in range(11):                                                   # mussels, barnacles
        a = 1.8 + k * .16
        s.ball(.06, (math.sin(a) * 1.05, .26 + .02 * (k % 3), math.cos(a) * 1.0), "#1f2530" if k % 3 else "#b7b2a0", (.6, .6, 1.1), 5, 3)
    for k in range(4):
        a = 4 + k * .3
        s.leaf([(math.sin(a) * 1.0, .26, math.cos(a) * 1.0), (math.sin(a + .1) * .7, .14, math.cos(a + .1) * .7), (math.sin(a) * .45, .115, math.cos(a) * .45), (math.sin(a - .1) * .7, .13, math.cos(a - .1) * .7)], "#4a4a22")


if __name__ == "__main__":
    run()
