"""Midnight Shift: the premade buildings out of town (Blender 5.3; set_kit.py): the mill, the farm, the towers, the trails.
Their moving parts are drawn over them by render/landmarks.js LIVE.

  python make_set_country.py [names]   -> public/models/props/<name>.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_set_nature import conifer  # noqa: E402
from make_set_town import block, ridge  # noqa: E402
import set_kit  # noqa: E402
from set_kit import G, P, R, C, building, glow, jit, mix, mul, run, shade  # noqa: E402

set_kit.BUILDINGS.clear()                                                   # (only this script's own)
set_kit.PIECES.clear()


def fire_ring(s, x, z, r=.75, lit=False, y=0):
    s.splat(r * .95, r * .95, (x, y + .012, z), "ash", 10, .1)
    for k in range(10):
        a = math.tau * k / 10
        s.rock(.2, (x + math.sin(a) * r, y + .07, z + math.cos(a) * r), jit(C("rock"), .15), (1.1, .8, 1), 6, 3)
    for k in range(5):
        a = 1.2 * k + .4
        s.bar((x + math.sin(a) * r * .6, y + .06, z + math.cos(a) * r * .6), (x - math.sin(a) * r * .25, y + .22, z - math.cos(a) * r * .25), .1, "char")
    if lit:
        for k in range(7):
            a = R.uniform(0, 6.28)
            d = r * R.uniform(.05, .35)
            s.face(
                [(x + math.sin(a) * d + .07 * math.sin(q * 2.1), y + .06 + .02 * k / 7, z + math.cos(a) * d + .07 * math.cos(q * 2.1)) for q in range(3)], glow("ember", R.uniform(.6, 1)), "glow")


# ---- the lumber mill ----------------------------------------------------------------------------------------------------------
@building("lumber-mill", (4, 3), lambda sh: (block(sh, 14.4, 9, 7.2, -5.2, -4.1), ridge(sh, 15, 9.8, 7.2, 2.6, -5.2, -4.1), block(sh, 6.2, 5.6, 4.6, 6.4, -5.4), block(sh, 1.4, 1.4, 14, 9.4, -7.2), block(sh, 8.4, 5, 2.2, -5.6, 5.4)))
def lumber_mill(s):
    """BLACKWOOD LUMBER, shut since the accident. LIVE: steam from the stack at x 9.4, y 14.2, z -7.2."""
    s.ground(26.6, 19.6, "#453a2b", .1, 2.4, .13)
    s.splat(6, 3.6, (2.4, .108, 2.4), "#5b4a33", 13, .3)                    # sawdust, mud, tracks
    s.splat(3.4, 2.2, (-1, .114, 1.4), "#7a6442", 11, .3)
    for z in (.4, 2.0):
        s.ribbon([(13.2, 6.2 + z), (7, 5.0 + z), (3, 2.0 + z), (1.6, -1 + z)], .5, .12, "#30271c")
    W, D, H = 14.4, 9.0, 6.8
    with s.at(-5.2, .1, -4.1):
        gap = [(4.4, 10.0, 0, 4.8)]
        for side, L in (("f", W), ("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D):
                g = (lambda x: H + 2.45 * (1 - abs(x - D / 2) / (D / 2))) if side in "lr" else None
                s.corrugated(L, 0, H, "#6f7475", gap if side == "f" else ([(3.2, 5.8, 0, 3.4)] if side == "r" else ()), .6, .06, rust=.5, gable=g)
                s.box(L, .3, .08, (L / 2, 0, .06), "stone2", skip="kb")
        s.gabled(W + .7, D + .9, H, 2.6, "#5d4438", 6, 12, "tin", trim="#4b4038", rust=.55)
        # Its great door stands open: the head saw inside, a lamp over it.
        with s.wall("f", W, D):
            s.recess(5.6, 4.8, 4.2, (7.2, 0, 0), "#39332c", "#6a5638", "#231f1b")
            for x in (4.4, 10.0):
                s.box(.25, 4.9, .3, (x, 0, .06), "#4b4038", skip="b")
            s.box(6.0, .3, .3, (7.2, 4.8, .06), "#4b4038", skip="")
            s.box(2.8, 4.7, .1, (11.5, .05, .22), "#7c3b2b", j=.05)                # one leaf slid back
            for a in (0, 1):
                s.bar((10.15 + a * 2.7, .1, .3), (12.85 - a * 2.7, 4.7, .3), .16, "#5b2a20")
            s.box(1.5, .75, 3.8, (6.4, 0, -2.1), "iron2", j=.08)                      # the carriage, a log on it
            s.logbar((6.4, 1.15, -3.9), (6.4, 1.15, -.5), .42, "log")
            with s.at(7.4, 1.25, -1.9, ry=90):
                s.lathe((0, 0, 0), [(1.15, 0), (1.15, .03), (.16, .05)], "steel2", 18, rot=(90, 0, 0), kind="chrome")
                s.lathe((0, 0, -.01), [(.16, 0), (1.15, 0)], "rust", 18, rot=(90, 0, 0), top=False)
                for k in range(18):
                    a = math.tau * k / 18
                    s.leaf([(math.cos(a) * 1.12, math.sin(a) * 1.12, .015), (math.cos(a + .12) * 1.3, math.sin(a + .12) * 1.3, .015), (math.cos(a + .2) * 1.12, math.sin(a + .2) * 1.12, .015)], "steel")
                s.face([(.1, .5, .062), (.75, .75, .045), (.95, .2, .045), (.4, -.1, .062)], "#5a1a14", "flat")
            s.splat(1.2, .8, (8.0, .012, -1.2), "blood2", 9)
            s.lathe((7.2, 3.9, -1.8), [(.5, 0), (.16, .3), (.05, .8)], "#2f5140", 9)
            s.lathe((7.2, 3.92, -1.8), [(.02, 0), (.4, .01)], glow("lamp"), 9, kind="glow", top=False)
            s.lamp(7.2, 3.6, -1.6, "warm", 2.0, 6)
            s.halo(7.2, 3.2, .4, "#ffc070", 6.5, .3)
            s.box(9.2, 1.0, .08, (7.2, 5.45, .1), "#d2c8aa", j=.03, skip="k")
            s.text("BLACKWOOD LUMBER", .58, (7.2, 5.66, .15), "#4a2a1c", .17, fit=8.6)
            for x in (1.3, 13.2):
                s.window(1.4, 1.1, (x, 3.0, .06), "broken" if x < 3 else "dark", trim="#4b4038", bars=(4, 3))
            s.box(1.3, .8, .04, (2.6, 1.7, .1), "white2", skip="k")
            s.text("0 DAYS", .22, (2.6, 2.14, .13), "red", .18)
            s.text("SINCE ACCIDENT", .1, (2.6, 1.88, .13), "ink", .18)
        with s.wall("r", W, D):
            s.recess(2.6, 3.4, 1.6, (4.5, 0, 0), "#26221e", "#5a4a30", "#171513")
    # The office: lean-to, one window, stairs.
    with s.at(6.4, .1, -5.4):
        w, d, h = 6.2, 5.6, 3.7
        for side, L in (("f", w), ("k", w), ("l", d), ("r", d)):
            with s.wall(side, w, d):
                holes = [(1.0, 2.6, 1.1, 2.4), (3.9, 5.0, 0, 2.2)] if side == "f" else [(1.8, 3.2, 1.2, 2.4)]
                s.boards(L, 0, h, "#675a45", holes, .4, batten=.07, worn=.2)
                for q in holes:
                    if q[2]:
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), "dark" if side != "f" else "broken", trim="#4b4038")
                    else:
                        s.door(1.1, 2.2, (4.45, 0, 0), "#4a5a4a", trim="#4b4038", look="glass", glass="#141a18")
                        s.text("PAY", .16, (4.45, 1.5, .08), "#c0b890", .16)
        s.gabled(w + .6, d + .8, h, 1.5, "#5d4438", 5, 7, "tin", trim="#4b4038", rust=.6)
        s.box(2.0, .12, 1.0, (4.45 - w / 2, 0, d / 2 + .5), "grey")
    # The stack, its boiler; guys.
    with s.at(9.4, .1, -7.2):
        s.box(2.4, .5, 2.4, (0, 0, 0), "brick", j=.08)
        s.lathe((0, .5, 0), [(.95, 0), (.85, .6), (.72, 7), (.64, 13.2), (.76, 13.25), (.76, 13.6), (.6, 13.6), (.55, 12.8)], "#5c4a40", 11)
        for y in (3.4, 6.6, 9.8):
            s.lathe((0, y, 0), [(.8, 0), (.82, .16)], "rust2", 11, top=False)
        for a in (100, 220, 340):
            s.line((0, 11.4, 0), (math.sin(math.radians(a)) * 3.0, .1, math.cos(math.radians(a)) * 2.2), .03, "iron2")
        for k in range(12):
            s.bar((.86 - .02 * k, 1 + k, .2), (.86 - .02 * k, 1 + k, -.2), .04, "iron2", caps=False)
    # The conveyor from the shed down to the burner pile; the logs; lumber in stickered stacks; the rusted blade.
    with s.at(3.9, .1, -1.2, ry=26):
        s.bar((0, 3.7, -4.2), (0, .9, 4.4), 1.0, "#4d463d", .22)
        for sx in (-.52, .52):
            s.bar((sx, 3.95, -4.2), (sx, 1.15, 4.4), .06, "rust", .28)
        for z, y in ((-2.4, 2.95), (.4, 2.05), (3.2, 1.15)):
            for sx in (-.45, .45):
                s.bar((sx * 1.4, 0, z), (sx, y, z), .12, "iron2")
            s.bar((-.6, y * .3, z), (.55, y * .8, z), .06, "iron2")
        for k in range(8):
            s.box(.5, .05, .2, (R.uniform(-.3, .3), 3.72 - (k + .5) * .345, -3.7 + k * 1.05), "pine", rot=(18, R.uniform(0, 90), 0))
        s.lathe((0, 0, 5.3), [(1.7, 0), (1.2, .6), (.3, 1.3), (.05, 1.45)], "#a08250", 10)
    for row in range(3):
        for k in range(6 - row):
            x0, r = -5.6 - 2.45 + k * .98 + row * .49, R.uniform(.42, .5)
            s.logbar((x0, .55 + row * .84, 3.0 + R.uniform(-.2, .2)), (x0 + R.uniform(-.1, .1), .55 + row * .84, 8.2 + R.uniform(-.3, .4)), r, jit(C(("log", "bark", "log2")[(k + row) % 3]), .1), 8, moss=.12)
    for sx in (-8.7, -2.5):
        s.bar((sx, .1, 3.8), (sx - .1, 2.2, 3.8), .14, "iron2")
        s.bar((sx, .1, 7.4), (sx - .1, 2.2, 7.4), .14, "iron2")
    for x, z, n in ((8.6, .6, 6), (11.2, 1.0, 4), (9.9, 7.6, 3)):
        with s.at(x, .1, z, ry=R.uniform(-8, 8)):
            for r in range(n):
                s.box(2.1, .22, 4.0, (R.uniform(-.05, .05), .12 + r * .34, 0), jit(C("pine2"), .16))
                for q in (-1.5, 0, 1.5):
                    s.box(2.2, .1, .12, (0, r * .34 + (.02 if r else 0), q), "oak2")
            if n == 6:
                s.grid(lambda u, v: ((u - .5) * 2.5, .14 + n * .34 + .03 * math.sin(u * 9) - .5 * max(0, abs(u - .5) - .43) * 9, (.5 - v) * 2.4 + .9), 6, 2, "tarp", j=.08, both=True)
    with s.at(5.6, 0, 7.7, rx=-12):
        s.lathe((0, 1.25, 0), [(1.3, 0), (1.3, .05), (.2, .08)], "rust", 18, rot=(90, 0, 0))
        for k in range(18):
            a = math.tau * k / 18
            s.leaf([(math.cos(a) * 1.27, 1.25 + math.sin(a) * 1.27, .02), (math.cos(a + .14) * 1.5, 1.25 + math.sin(a + .14) * 1.5, .02), (math.cos(a + .24) * 1.27, 1.25 + math.sin(a + .24) * 1.27, .02)], "rust2")
        s.text("KEEP OUT", .3, (0, 1.5, .09), "cream", .18, fit=1.7)
    with s.at(-11.6, .1, 6.2, ry=165):                                                # a flatbed that never left
        with s.at(0, .3, 0, s=1.2):
            s.car("#5c6a4a", rust=.5, L=4.4, flat=(1, 3))
    with s.at(1.4, .1, 6.5, ry=14):                                                      # a forklift
        s.box(1.2, .8, 1.9, (0, .35, 0), "yellow", j=.1)
        s.box(1.0, .5, .5, (0, 1.15, -.65), "yellow", j=.1)
        for sx in (-.52, .52):
            s.bar((sx, 1.1, .5), (sx, 2.3, .3), .07, "iron2")
            s.bar((sx, 1.6, -.8), (sx, 2.3, -.6), .07, "iron2")
            s.bar((sx * .7, .1, 1.05), (sx * .7, 2.8, 1.05), .1, "iron2")
            s.box(.12, .06, 1.2, (sx * .7, .3, 1.7), "steel2", skip="")
            for z in (-.6, .65):
                s.tyre((sx * 1.15, .33, z), (1, 0, 0), .33, .22, 9)
        s.box(1.2, .06, 1.1, (0, 2.3, -.15), "iron2", skip="")
        s.box(.5, .1, .5, (0, 1.2, .0), "black")
    s.cyl(.35, .35, .95, (12.2, .1, -2.4), "rust", 9, top="rust2")
    s.cyl(.35, .35, .95, (11.4, .1, -2.0), "blue", 9, top="navy")
    s.box(.5, .32, .4, (-1.2, .1, 3.0), "mustard", rot=(0, 30, 0), taper=.7)                       # a hard hat, an axe in a stump
    with s.at(-1.6, .1, 8.0):
        s.cyl(.5, .42, .55, (0, 0, 0), "bark", 9, top="cut")
        s.bar((0, .6, 0), (.55, 1.25, .1), .05, "pine")
        s.box(.09, .26, .16, (.03, .5, 0), "steel2", rot=(0, 0, -40), skip="")
    for _ in range(26):
        side = R.random() < .6
        s.weeds(R.uniform(-13, 13) if side else R.choice((-13, 13)) * R.uniform(.93, 1), R.choice((-9.5, 9.4)) * R.uniform(.94, 1) if side else R.uniform(-9, 9), .1, 5, .6)
    s.leaves(16, 12.8, 9.2, .115)


# ---- the fire lookout ------------------------------------------------------------------------------------------------------------------
@building("lookout", (1, 1), lambda sh: (block(sh, 3.9, 3.9, 2.7, 0, 0, 15.2), ridge(sh, 5, 5, 17.8, 1.5), block(sh, .4, .4, 15, 2.2, 2.2), block(sh, .4, .4, 15, -2.2, 2.2), block(sh, .4, .4, 15, 2.2, -2.2), block(sh, .4, .4, 15, -2.2, -2.2)))
def lookout(s):
    """The light's on up there. The last ladder rungs have been taken off from the inside."""
    H, a, t = 15.0, 2.75, 1.7
    f = lambda u, sx, sz: (sx * (a - (a - t) * u), H * u, sz * (a - (a - t) * u))
    s.splat(3.0, 3.0, (0, .012, 0), "#4b4231", 12, .1)
    for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        s.bar(f(0, sx, sz), f(1, sx, sz), .3, "oak2")
        s.box(.7, .3, .7, (sx * a, 0, sz * a), "stone", j=.1, taper=.8)
    cs = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
    for k in range(4):
        u, v = k / 4, (k + 1) / 4
        for i in range(4):
            p, q = cs[i], cs[(i + 1) % 4]
            s.bar(f(v, *p), f(v, *q), .16, "#59432c", caps=False)
            s.bar(f(u + .02, *p), f(v, *q), .1, "#4e3a27", caps=False)
            if (k + i) % 3:
                s.bar(f(u + .02, *q), f(v, *p), .1, "#4e3a27", caps=False)
    # Stairs zigzag inside it; the last flight is gone.
    for k in range(5):
        y0, y1, d = k * 2.6, (k + 1) * 2.6, 1 if k % 2 else -1
        z = .55 if k % 2 else -.55
        x = 1.35 - k * .09
        for q in (-.36, .36):
            s.bar((-d * x, y0 + .1, z + q), (d * x, y1, z + q), .08, "#59432c", .16)
        for n in range(8):
            if k == 4 and n > 2 or R.random() < .05:
                continue
            u = (n + .5) / 8
            s.box(.3, .05, .76, (-d * x + 2 * d * x * u, y0 + .15 + 2.6 * u, z), jit(C("grey"), .12), skip="")
        s.box(.8, .08, 1.95, (d * (x + .1), y1, 0), "grey", j=.1, skip="")
    s.box(5.4, .16, 5.4, (0, H, 0), "#59432c", j=.05, skip="")
    with s.at(0, H + .16, 0):
        for k in range(4):                                                              # the walkway's rail
            with s.at(0, 0, 0, ry=90 * k):
                for y in (.5, 1.0):
                    s.bar((-2.6, y, 2.6), (2.6, y, 2.6), .08, "oak2", caps=False)
                for x in (-2.6, -.9, .9):
                    s.box(.1, 1.05, .1, (x, 0, 2.6), "oak2")
                with s.at(-1.8, 0, 1.8):                                                    # the cab: windows all round
                    s.boards(3.6, 0, .95, "#7d6a4c", board=.4, worn=.25)
                    s.boards(3.6, 2.2, 2.5, "#7d6a4c", board=.6)
                    for q in range(4):
                        s.box(.12, 1.3, .1, (q * 1.16 + .06, .93, 0), "white2", skip="bt")
                        if q < 3:
                            look = glow("window2", .8 + .25 * (q % 2)) if k != 2 else C("glass")
                            s.face([(q * 1.16 + .1, .95, -.02), (q * 1.16 + 1.2, .95, -.02), (q * 1.16 + 1.2, 2.2, -.02), (q * 1.16 + .1, 2.2, -.02)], look, "glow" if k != 2 else "flat")
                    if k == 0:                                                               # someone at the glass
                        s.face([(1.55, .95, 0), (2.05, .95, 0), (1.95, 1.62, 0), (1.65, 1.62, 0)], "#1d140c", "flat")
                        s.ball(.14, (1.8, 1.75, 0), "#1d140c", (1, 1.2, .1), 8, 4)
            with s.at(0, 2.5, 0, ry=90 * k):                                                      # shutters propped up, the roof
                s.leaf([(-1.7, -.1, 1.82), (1.7, -.1, 1.82), (1.7, .18, 3.0), (-1.7, .18, 3.0)], "#6b5a40", None) if k != 1 else None
                s.roof((-2.45, 0, 2.45), (2.45, 0, 2.45), (.03, 1.6, .03), (-.03, 1.6, .03), 5, 5, "shake2", moss=.2, gone=.06)
                s.face([(2.45, -.02, 2.45), (-2.45, -.02, 2.45), (0, .25, 0)], "soot", "flat")
        s.cyl(.04, .03, 2.0, (0, 4.0, 0), "iron", 4)
        s.lathe((0, 6.0, 0), [(.05, 0), (.012, .5)], "copper", 5)
        s.halo(0, 1.5, 2.4, "#ffc070", 6, .4)
        s.lamp(0, 1.5, 2.9, "warm", 1.0, 3)
        s.rope((1.6, 0, 2.7), (1.7, -11.5, 3.1), 0, .03, "rope", 1)                                  # a rope let down; a bucket on it
    s.lathe((1.72, 3.1, 3.12), [(.15, 0), (.2, .36)], "steel2", 8, top="black")
    for _ in range(12):
        z = R.uniform(0, 6.28)
        s.weeds(math.sin(z) * 2.9, math.cos(z) * 2.9, 0, 4, .55)
    s.box(.9, .5, .05, (-1.0, 1.5, 3.02), "white2", rot=(0, 0, -6), skip="")
    s.text("NO", .14, (-1.0, 1.78, 3.05), "red", .2)
    s.text("VISITORS", .12, (-1.0, 1.58, 3.05), "red", .2)
    s.bar((-1.0, 0, 3.0), (-1.0, 1.95, 3.0), .1, "oak2")


# ---- the cedar grove -----------------------------------------------------------------------------------------------------------------------
@building("cedar-grove", (2, 2), lambda sh: [ridge(sh, 4.6, 4.6, 4.6, 12, x, z) for x, z in ((-4.4, -4.2), (4.2, -4.4), (-4.7, 3.6), (4.6, 3.4))] + [block(sh, 1.6, 1.6, 5, x, z) for x, z in ((-4.4, -4.2), (4.2, -4.4), (-4.7, 3.6), (4.6, 3.4))] + [block(sh, 9.0, 1.3, 1.5, -.3, .9)])
def cedar_grove(s):
    """The oldest trees in the county, faces grown over where something was carved."""
    s.splat(6.5, 6.4, (0, .012, 0), "#2f3322", 15, .06)
    s.splat(4.0, 3.2, (.6, .02, 1.4), "#3a3324", 12, .2)
    for i, (x, z, h) in enumerate(((-4.0, -4.0, 21), (4.0, -4.0, 18.5), (-4.1, 3.7, 17.5), (4.0, 3.5, 20))):
        with s.at(x, 0, z, ry=R.uniform(0, 360)):
            s.trunk([(0, 0, 0), (.1, 1.4, 0), (0, h * .4, 0), (0, h * .92, 0)], .98, .12, "#5e3f2c", 9, 1.5, .5)
            for k in range(6):
                a = 60 * k + 20
                q = lambda r: (math.sin(math.radians(a)) * r, math.cos(math.radians(a)) * r)
                s.tube([(*q(.55)[:1], 2.3, q(.55)[1]), (q(.95)[0], .85, q(.95)[1]), (q(1.7)[0], .02, q(1.7)[1])], .42, jit(C("#573a29"), .1), 5, r1=.12)
            n = 12
            for t in range(n):
                u = t / (n - 1)
                L = min(2.5, 2.7 * (1 - u) ** .6 + .4)
                for k in range(7 if u < .6 else 5):
                    s.bough((0, h * (.26 + .7 * u), 0), 60 * k + t * 37 + R.uniform(-12, 12), L * R.uniform(.8, 1.05), 1.5 * (1 - u) * R.uniform(.7, 1.3) + .3, mix(P["fir"], C("#35543c"), R.random()), .85, 3 if u < .35 else 2, both=False)
            s.cyl(.28, .01, 1.6, (0, h - 1.6, 0), "#2a4833", 5, caps="")
    with s.at(-4.0, 0, -4.0, ry=48):                                                          # a face in the bark
        for sx in (-.24, .24):
            s.ball(.11, (sx, 2.35, .86), "black", (1.1, .75, .5), 7, 4)
        s.ball(.17, (0, 1.85, .9), "black", (.8, 1.35, .5), 8, 4)
    s.logbar((-4.6, .85, 1.7), (4.0, .7, .1), .82, "#4b3c2a", 10, "#6b5439", .62, .75)              # the nurse log
    for k in range(5):
        x = -3.6 + k * 1.6
        with s.at(x, 1.55 - k * .05, 1.5 - k * .29, s=.24):
            conifer(s, 7, 2.0, 4, 5, .16, "#2b4a37", flat=True)
    for k in range(7):
        x = -3.9 + k * 1.15
        s.ball(.5, (x, 1.45 - k * .035, 1.55 - k * .21), "moss", (1.2, .3, .9), 7, 2, half=True, rough=.4)
    for _ in range(18):
        a, d = R.uniform(0, 6.28), R.uniform(2.2, 6.0)
        s.fern((math.sin(a) * d, 0, math.cos(a) * d), R.uniform(.6, 1.0), 6, "fern" if R.random() < .7 else "fern2", R.uniform(.4, .6))
    for k in range(8):                                                                          # a ring of mushrooms, one candle in it
        a = math.tau * k / 8
        x, z = 1.0 + math.sin(a) * 1.1, 4.1 + math.cos(a) * .95
        s.cyl(.03, .025, .16, (x, 0, z), "bone", 4, caps="")
        s.lathe((x, .15, z), [(.13, 0), (.08, .07), (.01, .09)], "#b4602c", 6)
    s.candle((1.0, .02, 4.1), .16, .04, True)
    s.lamp(1.0, .35, 4.1, "warm", 1.2, 2.4)
    s.halo(1.0, .28, 4.1, "#ffb050", 2, .45, True)
    s.leaves(20, 6, 6, .024, ("#4a3420", "#5a3a22", "#6b4a24"))


# ---- the trailhead ---------------------------------------------------------------------------------------------------------------------------
@building("trailhead", (1, 1), lambda sh: (block(sh, 3.1, .3, 3.0, 0, -1.3), ridge(sh, 3.9, 1.7, 2.8, .8, 0, -1.3)))
def trailhead(s):
    """A flashlight someone dropped, still on."""
    s.splat(3.1, 2.7, (0, .012, 0), "#5e584a", 13, .08)
    s.ribbon([(-.4, 3.0), (.2, 1.2), (1.6, .2), (3.0, -.2)], [1.1, .9, .9, 1.0], .022, "#4b4335")
    kz = -1.3
    for x in (-1.45, 1.45):
        s.box(.24, 2.8, .24, (x, 0, kz), "log2", j=.05)
        s.bar((x, 2.0, kz + .1), (x, 2.75, kz + .75), .12, "log2")
    s.box(2.75, 1.5, .12, (0, 1.05, kz), "#5b4329", skip="")
    with s.at(0, 0, kz):
        s.gabled(3.9, 1.8, 2.8, .75, "shake", 4, 8, moss=.35, trim="log2")
    with s.at(0, 0, kz + .07):                                                             # the map
        s.panel(1.75, 1.25, (-.4, 1.8, 0), "#cfc3a0")
        for k in range(5):
            s.tube([(-.1 + math.cos(a * math.pi / 5) * (.12 + k * .12), 1.85 + math.sin(a * math.pi / 5) * (.07 + k * .08), .006) for a in range(10)], .005, "#9a8a62", 3, closed=True, kind="flat")
        for k in range(8):
            u = k / 8
            s.line((-1.15 + u * 1.3, 1.32 + .5 * u + .12 * math.sin(u * 9), .012), (-1.05 + u * 1.3, 1.36 + .5 * u + .12 * math.sin(u * 9 + .5), .012), .02, "#a02a20", "flat")
        s.panel(.07, .07, (-1.15, 1.3, .012), "#a02a20", rot=(0, 0, 45))
        s.text("YOU ARE HERE", .055, (-.86, 1.22, .012), "ink", .18)
        s.text("LOST LAKE", .07, (.15, 2.28, .012), "ink", .18)
        s.box(1.9, .05, .1, (-.4, 2.45, 0), "log2", skip="k")
        for x, y, t in ((.9, 1.95, "MISSING"), (.92, 1.35, "BEARS")):
            s.panel(.52, .55, (x, y, .004), "paper", rot=(0, 0, R.uniform(-5, 5)))
            s.text(t, .075, (x, y + .15, .012), "#a02020", .2, fit=.44)
            s.panel(.26, .22, (x, y, .01), "#6f6b62")
            s.panel(.34, .025, (x, y - .18, .01), "#8a8578")
        for q in range(3):                                                                   # claw marks right across it
            s.line((.45 + q * .1, 2.35, .02), (.2 + q * .1, 1.4, .02), .03, "#2a1e12", "flat")
    with s.at(2.2, 0, .1, ry=-14):                                                            # the register, its lid up, its pages out
        s.box(.16, 1.05, .16, (0, 0, 0), "log2")
        s.box(.6, .28, .45, (0, 1.05, 0), "#6a5a3e", j=.05)
        s.box(.6, .04, .45, (0, 1.32, -.24), "#6a5a3e", rot=(-65, 0, 0), skip="")
        s.box(.4, .03, .3, (0, 1.335, .02), "paper")
        s.line((.05, 1.37, .1), (.2, 1.38, -.05), .015, "ink")
    with s.at(-2.2, 0, .9):                                                                     # the fingerpost
        s.box(.16, 2.7, .16, (0, 0, 0), "log2")
        for y, a, t, m in ((2.1, 8, "LOST LAKE", "2.1"), (1.65, 200, "RIDGE TRAIL", "4.6"), (1.2, 60, "SHELTER", "0.8")):
            with s.at(0, y, 0, ry=a):
                s.prism([(-.15, 0), (1.15, 0), (1.32, .16), (1.15, .32), (-.15, .32)], .08, .14, "#7d5d38")
                s.text(t, .13, (.4, .1, .145), "cream", .16, fit=.85)
                s.text(m, .1, (1.0, .11, .145), "cream", .16)
    s.logbar((-3.0, .24, 2.7), (-.9, .24, 2.9), .24, "log", moss=.3)
    s.logbar((1.0, .24, 2.75), (3.0, .24, 2.5), .24, "log", moss=.3)
    with s.at(.9, 0, 1.5, ry=140):                                                              # the flashlight, a boot, drag marks
        s.lathe((0, .06, 0), [(.045, -.2), (.045, .08), (.075, .14), (.075, .2)], "#2a2c30", 8, rot=(90, 0, 0), top=False)
        s.lathe((0, .06, .199), [(.07, 0), (.005, .004)], glow("warm"), 8, rot=(90, 0, 0), kind="glow", top=False)
        s.face([(-.05, .026, .25), (-.7, .026, 1.9), (.7, .026, 1.9), (.05, .026, .25)], mul(C("#8b8060"), 1.35), "flat")
        s.lamp(0, .3, .9, "warm", 1.4, 2.0)
    s.halo(.9, .1, 1.3, "#fff2c0", 1.6, .5)
    s.box(.11, .2, .3, (-.2, .02, .6), "leather", rot=(0, 60, 90), taper=.7)
    for x in (-.35, -.1):
        s.ribbon([(x, .5), (x - .5, -.2), (x - .7, -.6)], .07, .03, "#332b20")
    for _ in range(14):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * 2.95, math.cos(a) * 2.75, 0, 4, .5)
    for x, z in ((-2.6, -1.6), (2.7, -1.8), (2.7, 1.5)):
        s.fern((x, 0, z), .75, 7)
    s.leaves(12, 2.8, 2.6, .025)


# ---- the campsite -------------------------------------------------------------------------------------------------------------------------------
@building("campsite", (1, 1), lambda sh: (block(sh, 3.0, 2.2, .8, -1.5, -1.4), block(sh, .5, .5, 5.2, 2.6, -2.5)))
def campsite(s):
    """The tent was opened from the outside, all at once."""
    s.splat(3.1, 3.05, (0, .012, 0), "#4b4334", 13, .07)
    s.splat(1.6, 1.4, (.9, .02, .4), "#5a5140", 10, .2)
    def tent(u, v):                                                                             # fallen in on one side
        x, z = -3.0 + 2.9 * u, -.35 - 2.2 * v
        ridge_ = 1.25 * (1 - .72 * u) * (1 - abs(v - .5) * 2) ** .85
        return (x + .1 * math.sin(v * 7), max(.03, ridge_ + .07 * math.sin(u * 13) * math.sin(v * 9)), z)
    s.grid(tent, 9, 6, lambda u, v: C("#b0622c") if v < .5 else C("#8f4d24"), both=False, j=.1)
    s.face([(-3.05, .02, -.5), (-3.05, .02, -2.4), (-3.0, 1.2, -1.45)][::-1], "#7a4120")
    for q in range(4):                                                                             # slashed: four long tears
        s.line((-2.6 + q * .17, 1.02 - q * .05, -1.02), (-1.9 + q * .17, .22, -.55), .06, "#160d08", "flat")
    s.leaf([(-.6, .1, -.6), (.3, .04, -.2), (.4, .03, -.8), (-.2, .25, -1.1)], "#b0622c", None)
    s.tube([(-.4, .3, -1.5), (-.1, .9, -1.6), (.35, 1.05, -1.8)], .02, "steel", 4)
    for x, z in ((-3.1, .1), (-.2, .2), (-3.1, -2.8)):
        s.bar((x, 0, z), (x + .05, .2, z + .05), .03, "steel2")
        s.line((x, .15, z), (max(-2.9, min(-.8, x)), .55, max(-2.0, min(-.8, z))), .012, "rope")
    fire_ring(s, .9, .5)
    s.lathe((1.2, .2, .4), [(.12, 0), (.16, .05), (.16, .2)], "black", 8, rot=(24, 0, 20), top="ash")          # a pan in the ashes
    with s.at(2.15, 0, -.55, ry=24, rz=90):                                                                # the cooler, over; what was in it
        s.box(.42, .75, .45, (.21, -.37, 0), "#30689a", skip="t", j=.05)
        s.box(.36, .02, .39, (.21, .37, 0), "white2", skip="b")
    s.box(.78, .07, .48, (2.65, .02, .35), "white2", rot=(0, 64, 0))
    for k in range(5):
        s.cyl(.034, .034, .12, (2.0 + R.uniform(-.4, .6), .035, .1 + R.uniform(-.2, .4)), R.choice(("steel", "#a03a30")), 6, rot=(90, R.uniform(0, 180), 0), caps="tb")
    with s.at(1.9, .02, 1.75, ry=30, rx=-80):                                                                 # a camp chair on its back
        for sx in (-.27, .27):
            s.bar((sx, 0, .22), (sx, .8, -.25), .03, "steel")
            s.bar((sx, 0, -.25), (sx, .42, .25), .03, "steel")
        s.leaf([(-.27, .42, .25), (.27, .42, .25), (.27, .36, -.1), (-.27, .36, -.1)], "#2f5140", None)
        s.leaf([(-.27, .4, -.1), (.27, .4, -.1), (.27, .8, -.25), (-.27, .8, -.25)], "#2f5140", None)
    with s.at(-1.9, .02, 1.45, ry=-38):                                                                         # the bag, dragged; drag marks to the trees
        s.soft(.75, .2, 1.95, (0, 0, 0), "#5c2c40", .08, puff=.05)
        s.soft(.6, .13, .4, (0, .19, -.72), "#c8b890", .04)
        for q in range(3):
            s.line((-.25 + q * .17, .245, -.1), (-.1 + q * .17, .245, .6), .05, "#e0d8c8", "flat")
        for x in (-.2, .16):
            s.ribbon([(x, 1.0), (x + .1, 1.55), (x + .02, 2.0)], .1, .005, "#2c251a")
    s.trunk([(2.6, 0, -2.5), (2.55, 2.4, -2.5), (2.7, 5.2, -2.55)], .24, .1, "#7c7567", 7)
    s.tube([(2.62, 4.4, -2.5), (1.7, 4.75, -2.5), (.8, 4.7, -2.45)], .08, "#7c7567", 5, r1=.03)
    s.line((1.2, 4.72, -2.46), (1.2, 3.05, -2.46), .025, "rope")
    s.ball(.27, (1.2, 2.72, -2.46), "#43533f", (1, 1.35, 1), 8, 5, rough=.1)
    s.line((2.5, 1.0, -2.4), (1.2, 4.7, -2.46), .02, "rope")
    with s.at(-.3, 0, 1.95):                                                                                   # the lantern on its stump
        s.cyl(.42, .36, .5, (0, 0, 0), "bark", 9, top="cut")
        s.lathe((0, .5, 0), [(.1, 0), (.11, .05), (.06, .08)], "#3a4a3a", 8)
        s.lathe((0, .58, 0), [(.065, 0), (.08, .08), (.06, .17)], glow("lamp"), 8, kind="glow", top=False)
        s.lathe((0, .75, 0), [(.09, 0), (.03, .07)], "#3a4a3a", 8)
        s.tube([(-.1, .6, 0), (-.11, .85, 0), (0, .95, 0), (.11, .85, 0), (.1, .6, 0)], .008, "steel2", 3)
        s.lamp(0, .8, 0, "warm", 1.8, 2.8)
        s.halo(0, .7, 0, "#ffcf80", 2.7, .55, True)
        s.box(.16, .03, .22, (.28, .5, .1), "navy", rot=(0, 20, 0))
    s.soft(.4, .5, .28, (.9, .02, 2.5), "#4a5a3a", .06)                                                           # a pack, its things out
    s.papers(3, .9, .6, .03)
    for _ in range(12):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * 2.95, math.cos(a) * 2.95, 0, 4, .5)
    s.leaves(14, 2.9, 2.9, .024)


# ---- the trail shelter ---------------------------------------------------------------------------------------------------------------------------------
@building("trail-shelter", (2, 1), lambda sh: (block(sh, 5.8, 3.4, 1.9, 0, -1.1), ridge(sh, 6.2, 4.4, 1.9, 1.3, 0, -1.0)))
def trail_shelter(s):
    """MARTEN CREEK: a register of names on the back wall, the last few in another hand."""
    s.splat(6.3, 2.95, (0, .012, .2), "#4b4434", 15, .06)
    SW, back, front, hf, hb = 5.6, -2.75, .75, 3.15, 1.75
    for k in range(5):
        y = .2 + k * .36
        s.logbar((-SW / 2 - .3, y, back), (SW / 2 + .3, y, back), .19, jit(C("log" if k % 2 else "log2"), .1), 7, moss=.1)
    for sx in (-1, 1):                                                                                 # side walls: logs stepping up with the roof
        for k in range(8):
            y = .2 + k * .36
            zb = back - .2 if y < hb else back + (y - hb) / (hf - hb) * (front - back)
            if zb < front - .4:
                s.logbar((sx * SW / 2, y + .1, zb), (sx * SW / 2, y + .1, front), .18, jit(C("log" if k % 2 else "log2"), .1), 7)
        s.box(.3, hf + .05, .3, (sx * SW / 2, 0, front + .1), "log2")
    s.face([(-SW / 2, .1, back + .19), (SW / 2, .1, back + .19), (SW / 2, hb, back + .19), (-SW / 2, hb, back + .19)], "#3b2d1f")
    for k in range(9):                                                                                  # names cut in the wall
        s.panel(R.uniform(.3, .6), .05, (-2.1 + (k % 3) * .9, 1.55 - (k // 3) * .17, back + .2), "#8a6c45")
    s.text("HELP US", .26, (1.4, 1.2, back + .2), "#a03a28", .15)
    e = .55
    m = (hf - hb) / (front - back)
    a, b, w = front + e, back - e * .7, SW / 2 + .5
    s.roof((w, hb + .12 - m * .39, b), (-w, hb + .12 - m * .39, b), (-w, hf + .12 + m * e, a), (w, hf + .12 + m * e, a), 6, 9, "shake", moss=.42, gone=.05)
    s.face([(-w, hb + .0 - m * .39, b), (w, hb - m * .39, b), (w, hf + m * e, a), (-w, hf + m * e, a)], "#2b2118", "flat")
    s.box(2 * w, .16, .1, (0, hf + m * e - .02, a), "log2", skip="")
    for sx in (-1, 1):
        s.bar((sx * w, hb + .05 - m * .39, b), (sx * w, hf + .05 + m * e, a), .1, "log2", .16)
    s.box(SW + .3, .3, .28, (0, hf - .32, front + .1), "log2", skip="")
    s.box(2.9, .34, .06, (0, hf - .34, front + .28), "#4a3522", skip="")
    s.text("MARTEN CREEK SHELTER", .15, (0, hf - .25, front + .32), "cream", .16, fit=2.65)
    for k in range(6):                                                                                    # the platform, a bedroll, a mug, a book
        s.box(SW - .5, .06, .34, (0, .45, back + .42 + k * .37), jit(C("pine2"), .13), skip="k" if k else "")
    for x in (-2.3, 0, 2.3):
        s.box(.2, .45, 2.1, (x, 0, back + 1.3), "log2")
    with s.at(-1.4, .51, back + 1.25):
        s.soft(.72, .14, 1.9, (0, 0, 0), "#3f5a4a", .06, puff=.05)
        s.soft(.5, .12, .32, (0, .1, -.72), "#8a3a2c", .04)
    s.cyl(.05, .05, .1, (-.7, .51, back + .8), "blue", 7)
    s.box(.24, .04, .17, (.5, .51, back + .9), "wine", rot=(0, 25, 0))
    s.splat(.7, .35, (1.6, .514, back + 1.4), "blood2", 9)
    fire_ring(s, 0, 2.0, .68, True)
    s.lamp(0, .3, 2.0, "ember", 1.5, 2.2)
    s.halo(0, .3, 2.0, "#ff6a22", 2.4, .45, True)
    for sx in (-1, 1):
        s.logbar((sx * 1.95, .25, 1.35), (sx * 1.95, .25, 2.75), .25, "log", moss=.25)
    for r in range(3):
        for k in range(4 - r):
            s.logbar((SW / 2 + .75 + k * .34 + r * .17, .17 + r * .29, back + .2), (SW / 2 + .75 + k * .34 + r * .17, .17 + r * .29, back + 1.05), .16, jit(C("log"), .15), 6, rings=False)
    with s.at(-SW / 2 - 1.0, 0, .9):
        s.cyl(.34, .3, .5, (0, 0, 0), "bark", 8, top="cut")
        s.bar((0, .52, 0), (.45, 1.15, -.15), .045, "pine")
        s.box(.08, .24, .15, (.02, .46, 0), "steel2", rot=(0, 0, -36), skip="")
        for k in range(4):
            s.box(.35, .1, .12, (R.uniform(-.6, .6), .02, R.uniform(.3, .8)), "cut", rot=(0, R.uniform(0, 180), 0))
    s.box(.35, .5, .35, (SW / 2 + 1.2, 0, 1.0), "steel2", j=.05)                                                   # a bear box, clawed open
    for q in range(3):
        s.line((SW / 2 + 1.08 + q * .08, .45, 1.18), (SW / 2 + 1.05 + q * .08, .1, 1.18), .025, "black", "flat")
    for _ in range(18):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * 6.0, .2 + math.cos(a) * 2.7, 0, 4, .5)
    for x, z in ((-4.6, -2.0), (4.9, -1.0), (-4.4, 2.3), (4.4, 2.2)):
        s.fern((x, 0, z), .8, 7)
    s.leaves(20, 6, 2.6, .024)


# ---- the mine ----------------------------------------------------------------------------------------------------------------------------------------------
@building("mine-adit", (2, 1), lambda sh: (block(sh, 5.0, 1.6, 4.0, -4.0, -2.4), block(sh, 5.0, 1.6, 4.0, 4.0, -2.4), block(sh, 3.4, 1.6, 1.4, 0, -2.4, 3.1), block(sh, 1.2, 1.6, 1.2, .1, 1.5)))
def mine_adit(s):
    """Boarded up, badly, from the inside. There's a light."""
    s.splat(6.5, 3.2, (0, .012, .1), "#4c453a", 15, .05)
    pz = -.75
    def cliff(u, v):                                                                                    # the hillside: one crag, its top green
        x = -6.6 + 13.2 * u
        prof = 3.4 + 1.5 * math.sin(u * 5.3 + .6) + .6 * math.sin(u * 13)
        prof *= 1 if .12 < u < .88 else .75
        if abs(x) < 2.6:                                                                                # (over the portal: never lower than it)
            prof = max(prof, 4.3 + .25 * math.sin(u * 40))
        y = prof * min(1, v * 1.6)
        n = .34 * math.sin(u * 23 + v * 6) + .25 * math.sin(u * 41 + v * 11)
        z = -1.35 + n - 1.0 * v if v < .63 else -1.98 + n * .5 - 1.0 * (v - .63) / .37
        if abs(x) < 1.75 and y < 3.4:
            z = pz - .25
        if y < .02:
            z = min(z + .35, pz + .2)
        return (x, max(0, y), max(-3.25, z))
    def rockcol(u, v):
        c = C("#57534a") if math.sin(u * 31 + v * 9) > -.2 else C("#47443d")
        return mix(c, P["moss2"], .8) if v > .6 else c
    n = 26
    p = [[cliff(i / n, k / 8) for k in range(9)] for i in range(n + 1)]
    for i in range(n):
        for k in range(8):
            q = [p[i][k], p[i + 1][k], p[i + 1][k + 1], p[i][k + 1]]
            mx, my = sum(e[0] for e in q) / 4, sum(e[1] for e in q) / 4
            if abs(mx) < 1.25 and my < 3.0:
                continue
            s.face(q[:3], jit(rockcol((i + .5) / n, (k + .5) / 8), .13))
            s.face([q[0], q[2], q[3]], jit(rockcol((i + .5) / n, (k + .5) / 8), .13))
    for i in range(n):                                                                                        # its back, down to the board
        q0, q1 = p[i][8], p[i + 1][8]
        s.face([(q1[0], 0, -3.25), (q0[0], 0, -3.25), q0, q1], "#3f3b34")
    with s.at(0, 0, pz):
        s.recess(2.5, 3.05, 2.2, (0, 0, 0), "#1a1713", "#2a251d", "#0e0c0a", back="#060505")
        for k, z in enumerate((-.9, -1.8)):                                                                      # props going in
            for x in (-1.1, 1.1):
                s.box(.2, 2.8, .2, (x, 0, z), "log2")
            s.box(2.4, .2, .2, (0, 2.7, z), "log2", skip="")
        for x in (-1.4, 1.4):
            s.box(.4, 3.2, .42, (x, 0, .1), "log", j=.08, rot=(0, 0, -x * 1.6))
        s.box(3.7, .45, .5, (0, 3.15, .1), "log", j=.08, skip="", rot=(0, 0, 2))
        s.text("No 3", .24, (0, 3.28, .37), "cream", .16)
        for y, a, x in ((2.05, 8, 0), (1.45, -6, .1), (.95, 4, -.1)):
            s.box(2.7, .25, .06, (x, y, .32), jit(C("grey"), .15), rot=(0, 0, a), skip="")
        s.box(2.2, .25, .06, (.55, .05, .36), jit(C("grey"), .15), rot=(0, 0, 58), skip="")
        s.box(2.0, .06, .25, (.9, .05, 1.1), jit(C("grey"), .15), rot=(0, 24, 0), skip="")
        s.lathe((-.35, 1.0, -1.5), [(.05, 0), (.07, .08), (.04, .2)], glow("lamp"), 7, kind="glow")                 # the light deep inside
        s.box(.5, .6, .4, (-.35, .4, -1.5), "log2")
        s.lamp(-.35, 1.2, -1.3, "warm", 2.0, 2.4)
        s.halo(-.35, 1.15, -1.0, "#ffb050", 2.4, .5, True)
        for sx in (-.07, .07):                                                                                       # and two eyes farther back
            s.panel(.05, .035, (.6 + sx, 1.5, -2.15), glow("yellow", .8), kind="glow")
    for x in (-.48, .48):
        s.box(.08, .13, 4.9, (x, .07, pz + 1.55), "rust", kind=None)
    for k in range(8):
        s.box(1.5, .08, .22, (R.uniform(-.06, .06), 0, pz - .7 + k * .62), jit(C("log2"), .15), rot=(0, R.uniform(-5, 5), 0))
    with s.at(.1, .2, 1.55, rz=5, ry=4):                                                                                # the cart, a boot in the ore
        for z in (-.5, .5):
            s.bar((-.6, .17, z), (.6, .17, z), .07, "iron2")
            for x in (-.5, .5):
                s.lathe((x + (.05 if x > 0 else -.05), .17, z), [(.2, -.05), (.2, .05), (.05, .06)], "iron2", 9, rot=(0, 0, -90 if x > 0 else 90))
        for side, L in (("f", 1.15), ("k", 1.15), ("l", 1.65), ("r", 1.65)):
            with s.wall(side, 1.15, 1.65, .3):
                s.face([(.12, 0, -.12), (L - .12, 0, -.12), (L, .85, .0), (0, .85, 0)], jit(C("rust"), .1))
                s.face([(L - .12, 0, -.13), (.12, 0, -.13), (0, .85, -.03), (L, .85, -.03)], "rust2")
                s.box(L + .06, .07, .06, (L / 2, .83, 0), "rust2", skip="")
        for k in range(7):
            s.rock(.24, (R.uniform(-.35, .35), .92, R.uniform(-.6, .6)), jit(C("#5b564c"), .2), n=6, m=3)
        s.box(.12, .32, .14, (.2, 1.0, .3), "leather", rot=(20, 0, 24))
    s.lathe((4.6, 0, 1.0), [(1.75, 0), (1.25, .5), (.6, 1.0), (.1, 1.15)], "#6c6152", 11)                                   # tailings, a pick
    for k in range(9):
        a = R.uniform(0, 6.28)
        s.rock(R.uniform(.15, .32), (4.6 + math.sin(a) * 1.5, .1, 1.0 + math.cos(a) * 1.4), "#6c6152", n=6, m=3)
    s.bar((3.7, .3, 1.9), (4.4, 1.2, 1.4), .05, "pine2")
    s.tube([(4.1, 1.3, 1.1), (4.42, 1.24, 1.38), (4.75, 1.05, 1.6)], .045, "iron2", 4, r1=.02)
    with s.at(-2.75, 0, 1.0, rz=6):
        s.box(.12, 1.9, .12, (0, 0, 0), "log2")
        s.box(1.5, .75, .05, (0, 1.2, .08), "#d8d0b8", skip="")
        s.text("DANGER", .2, (0, 1.62, .11), "#a81c16", .18)
        s.text("KEEP OUT", .17, (0, 1.32, .11), "#a81c16", .18)
    s.crate((-4.6, 0, .9), .75, .55, "oak2", 15)
    s.text("TNT", .16, (-4.52, .2, 1.32), "#a81c16", .18, rot=(0, 15, 0))
    s.crate((-5.0, .56, .75), .5, .4, "oak2", -12, True)
    for k in range(3):
        s.lathe((-3.75 + k * .1, .06, 1.6), [(.03, -.12), (.03, .12)], "red2", 5, rot=(90, 0, 70))
    for x in (-5.2, -3.3, 3.1, 5.3):                                                                                          # firs clinging above
        u = (x + 6.6) / 13.2
        y = cliff(u, .75)[1]
        with s.at(x, y - .3, -2.6, s=.42):
            conifer(s, 7, 1.5, 5, 5, .16, "#2b4a37", flat=True)
    for _ in range(12):
        s.weeds(R.uniform(-6.2, 6.2), R.uniform(1.5, 3.0), 0, 4, .5)
    s.leaves(10, 6, 1.6, .024)


# ---- the radio tower -----------------------------------------------------------------------------------------------------------------------------------------
@building("radio-tower", (1, 1), lambda sh: [block(sh, .8, .8, 40, 0, 0), block(sh, 1.8, 1.4, 2.4, 1.9, 1.9)])
def radio_tower(s):
    """WKHB: it still sends something, some nights. LIVE: the red lamp on top (y 40.5)."""
    s.splat(3.1, 3.1, (0, .012, 0), "gravel", 13, .06)
    s.box(2.8, .5, 2.8, (0, 0, 0), "stone", j=.05, taper=.95)
    H, r0, r1 = 40, 1.0, .3
    f = lambda y, k: (math.sin(math.tau * k / 3) * (r0 - (r0 - r1) * y / H), .5 + y * (H - .5) / H, math.cos(math.tau * k / 3) * (r0 - (r0 - r1) * y / H))
    n = 16
    for q in range(n):
        y0, y1 = H * q / n, H * (q + 1) / n
        c = "#a83a2c" if (q // 2) % 2 == 0 else "white2"
        for k in range(3):
            s.bar(f(y0, k), f(y1, k), .13 - .003 * q, c, caps=False)
            s.line(f(y0, k), f(y1, k + 1), .07, c)
            s.line(f(y0, k + 1), f(y1, k), .07, c) if q < 6 else None
            s.line(f(y1, k), f(y1, k + 1), .07, c)
    for a in (60, 180, 300):                                                                                              # guys to their anchors
        x, z = math.sin(math.radians(a)) * 3.15, math.cos(math.radians(a)) * 3.15
        s.box(.4, .4, .4, (x, 0, z), "stone2", taper=.7)
        for y in (13, 26):
            s.line((x, .35, z), (0, y, 0), .035, "iron2")
    s.lathe((0, 40, 0), [(.3, 0), (.3, .12), (.1, .2)], "iron2", 8)
    for y, a in ((22, 40), (24, 200)):                                                                                      # drums
        with s.at(0, y, 0, ry=a):
            s.lathe((0, 0, .55), [(.55, 0), (.6, .3), (.5, .36)], "#c9c8bd", 11, rot=(90, 0, 0))
    with s.at(1.95, 0, 1.9):                                                                                                  # the hut, its door jimmied
        w, d, h = 1.8, 1.5, 2.1
        for side, L in (("f", w), ("k", w), ("l", d), ("r", d)):
            with s.wall(side, w, d, .1):
                s.bricks(L, 0, h, "block", [(.45, 1.3, 0, 1.85)] if side == "f" else (), .35, .7, j=.06)
        s.box(w + .1, .1, d + .1, (0, 0, 0), "stone2")
        s.box(w + .3, .14, d + .3, (0, h + .1, 0), "stone2", rot=(4, 0, 0), skip="")
        with s.wall("f", w, d, .1):
            s.recess(.85, 1.85, .5, (.875, 0, 0), "#1c1f1e", "#1c1f1e", "#0c0e0d")
            s.box(.6, 1.5, .2, (.8, .05, -.36), "#59605c")
            for k in range(6):
                s.panel(.05, .04, (.62 + (k % 3) * .16, 1.25 - (k // 3) * .2, -.25), glow(("green", "red", "amber")[k % 3]), kind="glow")
            s.lathe((.8, .75, -.25), [(.13, 0), (.13, .02)], glow("green", .7), 9, rot=(90, 0, 0), kind="glow")
            s.lamp(.85, 1.1, .1, "green", 1.0, 1.7)
            s.halo(.85, 1.0, .1, "#70ff9a", 1.7, .3)
            with s.at(1.32, 0, .03, ry=-62):
                s.box(.85, 1.85, .05, (.42, 0, 0), "#4a5a5a", skip="")
                s.text("WKHB", .14, (.42, 1.4, .03), "white", .18)
        s.box(.6, .3, .1, (0, 1.7, -.8), "steel2", skip="")
        s.tube([(-.6, 1.4, -.3), (-1.2, .5, -1.0), (-1.9, .55, -1.6)], .05, "black", 5)
    for a, b in (((-3.1, 3.1), (.3, 3.1)), ((-3.1, -3.1), (-3.1, 3.1)), ((3.1, -3.1), (-3.1, -3.1)), ((3.1, 3.1), (3.1, -3.1))):
        s.chainlink(a, b, 1.9, barb=False, posts=2)
    with s.at(-2.2, 1.1, 3.16):
        s.box(1.1, .5, .03, (0, 0, 0), "white2", skip="")
        s.text("NO TRESPASSING", .09, (0, .28, .02), "red", .18, fit=.95)
        s.text("RF HAZARD", .09, (0, .1, .02), "ink", .18)
    for _ in range(9):
        s.weeds(R.uniform(-2.9, 2.9), R.uniform(-2.9, 2.9), 0, 4, .5)


# ---- the farm --------------------------------------------------------------------------------------------------------------------------------------------------
@building("farm", (3, 3), lambda sh: (block(sh, 9, 10.4, 5.6, -4.4, -3.2), ridge(sh, 11.2, 9.8, 5.6, 4.2, -4.4, -3.2, 90), block(sh, 8, 6, 3.7, 4.9, 2.1), ridge(sh, 8.8, 6.8, 3.8, 2.5, 4.9, 2.1), block(sh, 3.2, 3.2, 9.6, 2.6, -7.0), block(sh, 8, 2, .2, 4.9, 6.1, 3.0)))
def farm(s):
    """The Harlan place. The porch light's on; the barn doors are chained from outside."""
    s.ground(20.2, 20.2, "#443f2a", .1, 2.2, .14)
    s.splat(4.6, 3.6, (-4.2, .108, 4.8), "#50442f", 13, .25)
    s.ribbon([(-1.4, 10), (-2.0, 6.5), (-3.6, 4)], [2.4, 2.2, 2.8], .114, "#5a4c35")
    for z in (-.55, .55):
        s.ribbon([(-1.4 + z, 10), (-2.0 + z, 6.5), (-3.6 + z, 3.4)], .32, .12, "#362c1e")
    W, D, H = 9.0, 10.4, 5.4
    with s.at(-4.4, .1, -3.2):                                                                  # the barn: its gable to the road
        g = lambda x: H + 4.0 * (1 - (abs(x - W / 2) / (W / 2)) ** 1.25)
        for side, L in (("f", W), ("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D):
                holes = {"f": [(2.4, 6.6, 0, 4.0), (3.7, 5.3, 5.6, 7.2)], "k": [], "l": [(2, 3, 2, 3), (7, 8, 2, 3)], "r": [(2, 3, 2, 3), (6.8, 7.8, 2, 3)]}[side]
                s.boards(L, 0, H, "barn", holes, .36, j=.13, worn=.22, bare="#6b5346", gable=g if side in "fk" else None)
                for x in (.1, L - .1):
                    s.box(.2, H, .07, (x, 0, .035), "white2", skip="bkt")
                for q in holes:
                    if side in "lr":
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), "dark", trim="white2")
        with s.wall("f", W, D):
            s.recess(1.6, 1.6, 1.2, (4.5, 5.6, 0), "#2b211a", "#7a6638", "#17120e")                    # the loft: hay, a hook, something hung
            s.ball(.6, (4.2, 5.7, -.7), "hay", (1.1, .7, 1), 7, 3, rough=.3)
            s.box(.16, .16, 1.6, (4.5, 7.5, .5), "oak2", skip="k")
            s.line((4.5, 7.5, 1.15), (4.5, 6.3, 1.15), .03, "rope")
            s.tube([(4.5, 6.3, 1.15), (4.6, 6.12, 1.15), (4.5, 5.98, 1.15), (4.42, 6.08, 1.15)], .025, "iron2", 4)
            for sx in (-1, 1):                                                                              # the doors, chained; an X of white on each
                with s.at(4.5 + sx * 1.05, 0, .07):
                    s.box(2.08, 3.9, .08, (0, .05, 0), "barn2", j=.04, skip="k")
                    for y in (.05, 1.95, 3.75):
                        s.box(2.08, .2, .05, (0, y, .06), "white2", skip="k")
                    for x in (-.94, .94):
                        s.box(.2, 3.9, .05, (x, .05, .06), "white2", skip="k")
                    s.bar((-.9 * sx, .2, .08), (.9 * sx, 1.95, .08), .05, "white2", .18)
                    s.bar((.9 * sx, 2.1, .08), (-.9 * sx, 3.8, .08), .05, "white2", .18)
            s.rope((4.1, 1.75, .2), (4.9, 1.75, .2), .16, .035, "steel2", 6, 4)
            s.box(.2, .24, .1, (4.5, 1.42, .24), "brass", skip="")
            for q in range(4):                                                                               # it wants out: gouges, a board stove in
                s.line((5.1 + q * .11, 2.9, .14), (5.0 + q * .11, 2.1, .14), .035, "#c0a888", "flat")
            s.splat(1.3, .5, (4.6, .008, .5), "blood2", 10)
        with s.at(0, 0, 0, ry=90):                                                                            # a gambrel roof, its ridge front to back, sagging
            hw, L2 = W / 2 + .35, D / 2 + .45
            for sgn in (1, -1):
                lo, mid, hi = (H - .15, hw), (H + 2.55, hw * .62), (H + 4.15, 0)
                sag = .28
                cols = 5
                for k in range(cols):
                    x0, x1 = -L2 + 2 * L2 * k / cols, -L2 + 2 * L2 * (k + 1) / cols
                    dip = lambda x: -sag * math.cos(x / L2 * math.pi / 2)
                    for (ya, za), (yb, zb) in ((lo, mid), (mid, hi)):
                        fa = 0 if ya < H else .6
                        q = [(x0 * sgn, ya + dip(x0) * fa, za * sgn), (x1 * sgn, ya + dip(x1) * fa, za * sgn), (x1 * sgn, yb + dip(x1), zb * sgn), (x0 * sgn, yb + dip(x0), zb * sgn)]
                        s.tinroof(*q, 3, "#5a5450", rust=.55, rows=1)
                        s.face([(a, b - .06, c * .995) for a, b, c in q][::-1], "soot", "flat")
        with s.at(0, H + 3.8, .5):                                                                            # the cupola and its cow
            s.box(1.2, 1.1, 1.2, (0, 0, 0), "white2", j=.05)
            for k in range(4):
                with s.at(0, 0, 0, ry=90 * k):
                    s.panel(.7, .6, (0, .6, .606), "#2a2622")
                    s.face([(-.8, 1.1, .8), (.8, 1.1, .8), (0, 1.8, 0)], "#5a5450")
            s.cyl(.03, .03, .9, (0, 1.7, 0), "iron", 4)
            s.bar((-.4, 2.2, 0), (.4, 2.2, 0), .03, "iron")
            s.leaf([(-.4, 2.35, 0), (.35, 2.35, 0), (.5, 2.75, 0), (.3, 2.72, 0), (-.35, 2.7, 0), (-.45, 2.5, 0)], "iron", None)
    # The silo.
    with s.at(2.6, .1, -7.0):
        s.lathe((0, 0, 0), [(1.6, 0), (1.6, 2.0), (1.6, 4.4), (1.6, 7.4)], "#a39b8c", 14, top=False)
        for y in range(1, 8):
            s.lathe((0, y * .95, 0), [(1.64, 0), (1.64, .07)], "rust", 14, top=False)
        s.lathe((0, 7.4, 0), [(1.7, 0), (1.5, .8), (.9, 1.5), (.15, 1.85), (.1, 2.1)], "#7d868d", 14)
        for k in range(10):
            s.bar((-.2, .8 + k * .68, 1.68), (.2, .8 + k * .68, 1.68), .04, "iron2", caps=False)
        for sx in (-.22, .22):
            s.bar((sx, .5, 1.68), (sx, 7.4, 1.68), .04, "iron2", caps=False)
    # The house: porch, one light, one window.
    with s.at(4.9, 0, 2.1):
        w, d, h, y0 = 8.0, 6.0, 3.1, .6
        s.box(w + .1, y0, d + .1, (0, 0, 0), "stone2", j=.05, skip="bt")
        F = [(.8, 2.0, .8, 2.3), (4.0, 5.0, 0, 2.2), (5.9, 7.1, .8, 2.3)]
        for side, L in (("f", w), ("k", w), ("l", d), ("r", d)):
            with s.wall(side, w, d, y0):
                holes = F if side == "f" else [(1.2, 2.3, .8, 2.2), (L - 2.4, L - 1.3, .8, 2.2)]
                s.siding(L, 0, h, "#bdb59f", holes, .27, j=.07, worn=.2)
                for x in (.08, L - .08):
                    s.box(.16, h, .06, (x, 0, .03), "white2", skip="bkt")
                for k, q in enumerate(holes):
                    if q[2]:
                        look = "lit" if side == "f" and k == 0 else "dark"
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), look, trim="white2", curtain="linen2" if look == "lit" else None)
                if side == "f":
                    s.door(1.0, 2.2, (4.5, 0, 0), "#3e5a4e", trim="white2")
                    s.lamp(1.4, 1.5, .7, "warm", 1.2, 2.6)
                    s.halo(1.4, 1.6, .4, "#ffc070", 3, .3)
                    s.box(.14, .2, .14, (5.35, 2.0, .07), glow("lamp"), kind="glow")
                    s.lamp(5.35, 1.9, .5, "warm", 1.8, 3.6)
                    s.halo(5.35, 2.1, .4, "#ffc060", 3.6, .6)
                if side in "lr":
                    gg = lambda y: (d / 2 * (y - h) / 2.4, d - d / 2 * (y - h) / 2.4)
                    s.siding(d, h, h + 2.2, "#bdb59f", (), .27, j=.07, worn=.2, gable=gg)
                    s.window(.8, .9, (d / 2, h + .4, 0), "dark", trim="white2")
        s.gabled(w + .8, d + .8, h + y0, 2.5, "#3a3734", 6, 9, moss=.1, gone=.06, trim="white2")
        s.box(.8, 2.6, .8, (2.2, h + y0 + 1.0, -1.0), "brick", j=.06)
        s.box(.95, .12, .95, (2.2, h + y0 + 3.6, -1.0), "brick2", skip="")
        with s.at(0, 0, d / 2):                                                                         # the porch
            for k in range(14):
                s.box(.56, .08, 2.0, (-3.7 + k * .57, y0 - .08, 1.0), jit(C("grey"), .13), skip="k")
            s.box(8, .5, .06, (0, 0, 1.97), "grey2", skip="kb")
            for x in (-3.85, -1.4, 1.25, 3.85):
                s.box(.14, 2.3, .14, (x, y0, 1.88), "white2", skip="bt")
            for a, b in ((-3.85, -1.4), (1.25, 3.85)):
                s.bar((a, y0 + .8, 1.88), (b, y0 + .8, 1.88), .06, "white2")
                for k in range(8):
                    if R.random() > .12:
                        s.bar((a + (b - a) * (k + .5) / 8, y0, 1.88), (a + (b - a) * (k + .5) / 8, y0 + .8, 1.88), .04, "white2", caps=False)
            s.roof((-4.2, y0 + 2.35, 2.2), (4.2, y0 + 2.35, 2.2), (4.2, y0 + 2.95, .0), (-4.2, y0 + 2.95, .0), 3, 9, "#3a3734", gone=.1)
            s.face([(4.2, y0 + 2.3, 2.2), (-4.2, y0 + 2.3, 2.2), (-4.2, y0 + 2.9, 0), (4.2, y0 + 2.9, 0)], "#6b6554", "flat")
            s.box(8.4, .14, .08, (0, y0 + 2.24, 2.2), "white2", skip="")
            for k in range(3):
                s.box(1.6, y0 - .15 * (k + 1), .3, (.0, 0, 2.12 + k * .3), "grey", j=.1)
            with s.at(-2.6, y0, 1.0, ry=10):                                                                 # the rocker, a shotgun across it
                s.chair((0, .1, 0), 0, "oak", back=4)
                for sx in (-.2, .2):
                    s.tube([(sx, .16, -.42), (sx, .05, -.1), (sx, .07, .2), (sx, .16, .42)], .025, "oak2", 4)
                s.bar((-.5, .62, .1), (.55, .64, .1), .035, "iron2")
                s.bar((-.72, .58, .1), (-.42, .62, .1), .05, "walnut", .1)
            s.lathe((2.0, y0, 1.3), [(.2, 0), (.25, .3)], "copper", 8, top="dirt")
            s.weeds(2.0, 1.3, y0 + .3, 4, .3)
    # The yard: tractor, a scarecrow facing the house, hay, a trough, fence, a truck's bones.
    with s.at(7.6, .1, -4.6, ry=-120):                                                                             # the tractor
        s.box(.75, .75, 1.7, (0, .75, .75), "#a03a28", j=.1)
        s.box(.6, .1, 1.6, (0, 1.5, .75), "#a03a28", skip="")
        s.panel(.6, .6, (0, 1.1, 1.606), "iron")
        s.box(.95, .5, .9, (0, .7, -.5), "rust2")
        s.box(.5, .08, .4, (0, 1.35, -.6), "black", skip="")
        s.box(.5, .35, .06, (0, 1.42, -.82), "black", skip="")
        s.tube([(0, 1.5, 0), (0, 1.75, -.25)], .025, "iron", 4)
        s.lathe((0, 1.75, -.25), [(.2, 0), (.2, .025), (.15, .025), (.15, 0)], "iron", 9, rot=(-40, 0, 0))
        s.cyl(.05, .05, .8, (.18, 1.58, 1.0), "iron2", 5)
        for sx in (-1, 1):
            s.tyre((sx * .8, .78, -.55), (1, 0, 0), .78, .4, 12, hub="yellow")
            s.tyre((sx * .5, .38, 1.35), (1, 0, 0), .38, .2, 9, hub="yellow")
    with s.at(-7.9, .1, 6.4, ry=60):                                                                                # the scarecrow
        s.box(.1, 2.3, .1, (0, 0, 0), "oak2")
        s.box(1.7, .08, .08, (0, 1.7, 0), "oak2", skip="")
        s.leaf([(-.8, 1.62, .06), (.8, 1.62, .06), (.75, 1.35, .08), (.3, 1.3, .1), (.35, .75, .1), (.05, .6, .1), (-.3, .8, .1), (-.3, 1.3, .1), (-.75, 1.4, .08)], "#6d4a3a", None)
        s.leaf([(-.3, .85, .05), (.3, .85, .05), (.24, .2, .1), (.05, .45, .08), (-.2, .15, .1)], "#33435a", None)
        s.ball(.21, (0, 2.0, 0), "#b09a68", (1, 1.15, 1), 8, 5)
        s.lathe((0, 2.12, 0), [(.42, 0), (.2, .05), (.16, .26), (.02, .28)], "#5a4a30", 9)
        for sx in (-.07, .07):
            s.panel(.05, .05, (sx, 2.02, .212), "black")
        s.line((-.1, 1.9, .206), (.1, 1.9, .206), .02, "black", "flat")
        s.crow(.6, 1.78, 0, 40)
        for sx in (-.85, .85):
            s.weeds(sx, 0, 1.55, 3, .25, "straw")
    for x, z, a in ((-9.0, 2.6, 0), (-8.9, 4.0, 14)):                                                                   # round bales
        with s.at(x, .75, z, ry=a):
            s.lathe((0, 0, 0), [(.7, -.55), (.75, -.4), (.75, .4), (.7, .55)], "hay", 11, rot=(0, 0, 90))
            s.lathe((-.55, 0, 0), [(.45, 0), (.2, .03)], "straw", 9, rot=(0, 0, 90))
    for k in range(3):
        s.box(1.0, .42, .5, (-1.6 + k * .2, .1 + k * .42, -9.0 if k < 2 else -9.1), jit(C("hay"), .1), rot=(0, k * 14, 0))
    with s.at(.7, .1, 8.6, ry=90):                                                                                       # a trough, red
        s.box(1.8, .5, .6, (0, 0, 0), "steel2", skip="bt", j=.05)
        s.face([(-.86, .42, .27), (.86, .42, .27), (.86, .42, -.27), (-.86, .42, -.27)], "#4a1613", "flat")
        s.box(1.84, .05, .06, (0, .48, .3), "steel2", skip="")
        s.box(1.84, .05, .06, (0, .48, -.3), "steel2", skip="")
    def rail(a, b):
        L = math.dist(a, b)
        n = round(L / 2.2)
        for k in range(n + 1):
            x, z = a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
            s.box(.13, 1.15, .13, (x, .1, z), jit(C("grey"), .1), rot=(R.uniform(-5, 5), 0, R.uniform(-5, 5)))
            if k < n:
                x1, z1 = a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n
                for y in (.45, .95):
                    fall = R.random() < .12
                    s.bar((x, .1 + y, z), (x1, .1 + (0.05 if fall else y), z1), .05, jit(C("grey"), .12), .14)
    rail((-9.9, 9.8), (-3.2, 9.8))
    rail((1.8, 9.8), (9.8, 9.8))
    rail((-9.9, 9.8), (-9.9, 1.0))
    with s.at(-3.0, .1, 9.7):
        s.box(.12, 1.1, .12, (0, 0, 0), "oak2")
        s.box(.24, .26, .5, (0, 1.1, 0), "steel2", skip="")
    for r in range(4):                                                                                                         # what's left of the corn
        for k in range(7):
            x, z = 5.6 + k * .62, -9.3 + r * .62
            h = R.uniform(1.1, 1.9)
            s.line((x, .1, z), (x + R.uniform(-.2, .3), h, z), .05, "straw")
            for q in range(2):
                y, a = h * R.uniform(.4, .8), R.uniform(0, 6.28)
                s.leaf([(x, y, z), (x + math.sin(a) * .25, y + .2, z + math.cos(a) * .25), (x + math.sin(a) * .5, y - .15, z + math.cos(a) * .5)], jit(C("straw"), .2))
    for _ in range(34):
        s.weeds(R.uniform(-9.8, 9.8), R.choice((R.uniform(6.5, 9.7), R.uniform(-9.8, -8.8))), .1, 4, .5)
    s.leaves(16, 9.6, 9.6, .115)


# ---- the water tower ----------------------------------------------------------------------------------------------------------------------------------------------
@building("water-tower", (2, 2), lambda sh: [block(sh, 5.8, 7.8, 5.2, 0, 0, 13.6), block(sh, 7.8, 5.8, 5.2, 0, 0, 13.6), ridge(sh, 6.6, 6.6, 18.8, 2.2)] + [block(sh, .5, .5, 13.8, x, z) for x, z in ((-3.2, -3.2), (3.2, -3.2), (3.2, 3.2), (-3.2, 3.2))])
def water_tower(s):
    """HAWTHORN BEND, and under it, in red that was wet last week: SHE SEES YOU."""
    s.splat(6.3, 6.2, (0, .012, 0), "#40402f", 14, .06)
    s.splat(2.6, 2.4, (0, .02, 0), "#5b5647", 11, .15)
    H, r = 13.8, 3.9
    leg = lambda u, sx, sz: (sx * (3.75 - .95 * u), H * u, sz * (3.75 - .95 * u))
    cs = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
    for sx, sz in cs:
        s.box(1.1, .5, 1.1, (sx * 3.75, 0, sz * 3.75), "stone", j=.08, taper=.75)
        s.bar(leg(.02, sx, sz), leg(1, sx, sz), .34, "steel2")
    for k in range(3):
        u, v = k / 3, (k + 1) / 3
        for i in range(4):
            p, q = cs[i], cs[(i + 1) % 4]
            s.bar(leg(v, *p), leg(v, *q), .2, "steel2", caps=False)
            s.tube([leg(u + .03, *p), leg(v, *q)], .035, "rust", 4)
            s.tube([leg(u + .03, *q), leg(v, *p)], .035, "rust", 4)
    s.lathe((0, 0, 0), [(.55, 0), (.42, .6), (.42, H - .6), (.8, H)], "#7f8a92", 10, top=False)                       # the riser
    n = 20
    col = "#8fa2a8"
    rings = [(.8, H - .1), (2.6, H + .15), (r, H + .9), (r, H + 2.7), (r, H + 4.6)]
    for (r0, y0), (r1, y1) in zip(rings, rings[1:]):
        for k in range(n):
            a, b = math.tau * k / n, math.tau * (k + 1) / n
            p = lambda t, q, y: (math.sin(t) * q, y, math.cos(t) * q)
            c = jit(C(col), .05)
            f0 = R.uniform(.3, .75)
            if y0 > H + .5 and R.random() < .35:                                                                          # rust running from the seams
                m0 = [p(a, r0 + .004, y0 + (y1 - y0) * (1 - f0)), p(b, r0 + .004, y0 + (y1 - y0) * (1 - f0))]
                s.face([p(a, r0, y0), p(b, r0, y0), m0[1], m0[0]], c)
                s.face([m0[0], m0[1], p(b, r1, y1), p(a, r1, y1)], mix(c, P["rust"], R.uniform(.3, .6)))
            else:
                s.face([p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1)], c)
    for y in (H + .9, H + 2.7, H + 4.6):
        s.lathe((0, y - .05, 0), [(r + .05, 0), (r + .05, .1)], "rust2", n, top=False)
    for k in range(10):                                                                                                       # the roof
        a, b = math.tau * k / 10, math.tau * (k + 1) / 10
        p = lambda t, q, y: (math.sin(t) * q, y, math.cos(t) * q)
        s.face([p(a, r + .15, H + 4.62), p(b, r + .15, H + 4.62), p(b, .3, H + 6.6), p(a, .3, H + 6.6)], jit(mix(C("#5f6f76"), P["rust"], .35 * R.random()), .08))
    s.lathe((0, H + 6.55, 0), [(.35, 0), (.35, .3), (.02, .8)], "#5f6f76", 8)
    s.face([(math.sin(-math.tau * k / 10) * (r + .14), H + 4.6, math.cos(-math.tau * k / 10) * (r + .14)) for k in range(10)], "soot", "flat")
    for k in range(20):                                                                                                         # the catwalk, a length of rail out of it
        a, b = math.tau * k / 20, math.tau * (k + 1) / 20
        p = lambda t, q, y: (math.sin(t) * q, y, math.cos(t) * q)
        s.face([p(a, r, H + .92), p(a, r + .85, H + .92), p(b, r + .85, H + .92), p(b, r, H + .92)], "iron2")
        s.face([p(b, r, H + .86), p(b, r + .85, H + .86), p(a, r + .85, H + .86), p(a, r, H + .86)], "iron")
        s.bar(p(a, r + .82, H + .9), p(a, r + .82, H + 1.95), .05, "iron2", caps=False)
        if k not in (1, 2):
            for y in (1.45, 1.95):
                s.bar(p(a, r + .82, H + y), p(b, r + .82, H + y), .045, "iron2", caps=False)
    def curved(t, h, y, mid, c, w, wide):                                                                                          # letters round the tank
        import building_kit as kit
        tw = kit.width(t, h, .22)
        k = min(1, wide / tw)
        with s.at(0, 0, 0):
            q = lambda u, v, e=0.0: s.P((math.sin(mid + u * k / r) * (r + .02 + e), y + v, math.cos(mid + u * k / r) * (r + .02 + e)))
            kit.write(s.M, q, t, 0, 0, h, C(c), w * h, 0, True, "flat", .22, None, ())
    curved("HAWTHORN BEND", 1.0, H + 3.2, 0, "#1c2c30", .17, 8.6)
    curved("SHE SEES YOU", .62, H + 1.85, .25, "#8a1512", .16, 5.2)
    curved("CLASS OF '79", .45, H + 3.4, math.pi, "#d8d0b8", .14, 4.0)
    for q, L in ((-.35, .7), (.1, 1.1), (.42, .5), (.8, .9)):
        x = lambda y: (math.sin(q) * (r + .02), y, math.cos(q) * (r + .02))
        s.line(x(H + 1.95), x(H + 1.95 - L * .7), .06, "#8a1512", "flat")
    for sx in (-.25, .25):                                                                                                             # the ladder up one leg
        s.bar((-3.75 + sx + .1, .3, 4.05), (-2.85 + sx, H + 1.0, 3.15), .06, "iron2", caps=False)
    for k in range(24):
        u = (k + .5) / 24
        s.line((-4.0 + .1 + .9 * u, .3 + (H + .7) * u, 4.07 - .9 * u), (-3.4 + .9 * u, .3 + (H + .7) * u, 4.07 - .9 * u), .05, "iron2")
    s.chainlink((-6.2, 6.1), (-1.0, 6.1), 1.9, barb=False)
    s.chainlink((1.2, 6.1), (6.2, 6.1), 1.9, barb=False)
    with s.at(2.2, 1.0, 6.16):
        s.box(1.0, .55, .03, (0, 0, 0), "white2", skip="")
        s.text("TOWN WATER", .12, (0, .3, .02), "navy", .18, fit=.88)
        s.text("KEEP OUT", .1, (0, .1, .02), "red", .18)
    with s.at(3.4, 0, .6, ry=-20):                                                                                                       # the valve house
        s.box(1.8, 1.7, 1.5, (0, 0, 0), "block", j=.05)
        s.box(2.1, .14, 1.8, (0, 1.7, 0), "stone2", rot=(5, 0, 0), skip="")
        s.door(.8, 1.5, (0, 0, .75), "#5c6040", trim="stone2", look="flush")
    s.lathe((.8, 0, 1.4), [(.12, 0), (.12, .5), (.22, .5), (.22, .56), (.06, .6)], "red2", 8)
    s.splat(1.5, 1.2, (.3, .026, 1.4), "#262e33", 10)
    for x, z, a in ((-1.8, 2.6, 30), (-2.3, 1.9, 100)):                                                                                   # spray cans, a candle ring's wax
        s.cyl(.04, .04, .18, (x, .05, z), "red", 6, rot=(90, a, 0), caps="tb")
    for x, z in ((-4.9, -4.7), (4.8, -5.0), (5.2, 3.6)):
        s.ball(.7, (x, .3, z), "#37432b", (1.1, .8, 1), 7, 4, rough=.5)
    for _ in range(34):
        a, q = R.uniform(0, 6.28), R.uniform(3, 6.1)
        s.weeds(math.sin(a) * q, math.cos(a) * q, 0, 5, .6)
    s.leaves(14, 5.8, 5.8, .026)


if __name__ == "__main__":
    run()
