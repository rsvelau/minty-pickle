"""Midnight Shift: the premade buildings of the coast (Blender 5.3; set_kit.py). Their moving parts are drawn over them by
render/landmarks.js LIVE.

  python make_set_coast.py [names]   -> public/models/props/<name>.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_set_town import block, ridge  # noqa: E402
import set_kit  # noqa: E402
from set_kit import P, R, C, building, glow, jit, mix, mul, run  # noqa: E402

set_kit.BUILDINGS.clear()                                                   # (only this script's own)
set_kit.PIECES.clear()


def crab_pot(s, x, y, z, ry=0, r=.42):
    with s.at(x, y, z, ry=ry):
        for yy in (.03, .34):
            s.lathe((0, yy, 0), [(r, 0), (r + .01, .045)], "rust2", 7, top=False)
        for k in range(7):
            a, b = math.tau * k / 7, math.tau * (k + 1) / 7
            s.line((math.sin(a) * r, .04, math.cos(a) * r), (math.sin(b) * r, .36, math.cos(b) * r), .018, "#6f7f62")
            s.line((math.sin(b) * r, .04, math.cos(b) * r), (math.sin(a) * r, .36, math.cos(a) * r), .018, "#6f7f62")
        for k in range(5):
            t = -r + 2 * r * (k + .5) / 5
            q = math.sqrt(max(0, r * r - t * t))
            s.line((t, .37, -q), (t, .37, q), .02, "#6f7f62")
            if k % 2:
                s.line((-q, .372, t), (q, .372, t), .02, "#6f7f62")


def buoy(s, x, y, z, col="#b0432f", h=.34):
    s.lathe((x, y, z), [(.02, 0), (.1, .06), (.1, h * .5)], "white2", 7, top=False)
    s.lathe((x, y, z), [(.1, h * .5), (.09, h * .8), (.02, h)], col, 7)


def shore(s, w, d, col, col2, n=16):
    s.splat(w, d, (0, .012, 0), col, n, .05)
    s.splat(w * .6, d * .55, (.4, .02, .3), col2, 12, .25)


# ---- the lighthouse ------------------------------------------------------------------------------------------------------------
@building("lighthouse", (2, 2), lambda sh: (block(sh, 5.2, 5.2, 1.4, -1.8, -1.5), block(sh, 3.2, 3.2, 14.6, -1.8, -1.5, 1.4), block(sh, 3.4, 3.4, 3.8, -1.8, -1.5, 16.0), block(sh, 4.4, 3.6, 3.2, 3.5, 2.6), ridge(sh, 5.0, 4.3, 3.2, 1.9, 3.5, 2.6)))
def lighthouse(s):
    """The keeper has been gone nine years; somebody trims the lamp. LIVE: the lamp's glow and two beams, at (-1.8, 18, -1.5)."""
    shore(s, 6.5, 6.4, "#3b3e38", "#4a4a3a")
    for k in range(15):                                                            # basalt, wet and black
        a = math.tau * k / 15 + R.uniform(-.1, .1)
        q = R.uniform(4.6, 5.5)
        if math.cos(a) > .75:
            continue
        r = R.uniform(.7, 1.25)
        s.rock(r, (math.sin(a) * q, r * .2, math.cos(a) * q), jit(C("#363938"), .16), (1.1, .75, 1), 7, 4, moss=.18)
    tx, tz, H = -1.8, -1.5, 15.0
    with s.at(tx, 0, tz):
        s.lathe((0, 0, 0), [(3.0, 0), (2.85, 1.2), (2.7, 1.38), (2.2, 1.4)], "#7f7d74", 14)
        s.lathe((0, .5, 0), [(3.0, 0), (3.02, .08)], "#5d5b54", 14, top=False)
        n, rows = 14, 9
        rr = lambda y: 2.3 - .75 * (y / H) ** .9
        for r in range(rows):                                                       # the tower: white, weathered on the sea side, a red band
            y0, y1 = H * r / rows, H * (r + 1) / rows
            for k in range(n):
                a, b = math.tau * k / n, math.tau * (k + 1) / n
                c = C("#a8372c") if r in (3, 6) else C("#d9d6ca")
                if R.random() < .3:
                    c = mix(c, C("#7d786a"), R.uniform(.15, .5))
                p = lambda t, y: (math.sin(t) * rr(y), 1.4 + y, math.cos(t) * rr(y))
                s.face([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], jit(c, .04))
        for y, a in ((3.4, 25), (7.6, 140), (11.4, -20), (5.8, 230)):                      # its slit windows going up; one lit
            with s.at(0, 1.4 + y, 0, ry=a):
                z = rr(y) + .0
                s.box(.75, 1.15, .16, (0, 0, z - .06), "#8b887c", skip="k")
                s.panel(.45, .85, (0, .57, z + .105), glow("window2") if y > 11 else "glass", kind="glow" if y > 11 else "flat")
                if y > 11:
                    s.halo(0, .6, z + .4, "#ffc070", 2.4, .35)
        s.box(1.5, 2.6, .5, (0, 1.2, 2.15), "#7f7d74", skip="k")
        s.door(1.0, 2.1, (0, 1.4, 2.41), "#4a2a20", trim="#5d5b54", look="plank")
        for k in range(5):
            s.box(1.7, .28 * (5 - k), .34, (0, 0, 2.75 + k * .34), jit(C("#6b6a62"), .1), skip="b")
        for k in range(6):                                                                 # tallies scratched by the door
            s.line((.95 + k * .06, 2.3, 2.42), (.96 + k * .06, 2.6, 2.42), .02, "#2a2622", "flat")
        with s.at(0, 1.4 + H, 0):                                                              # the gallery and the lantern
            s.lathe((0, -.5, 0), [(1.56, 0), (2.25, .5), (2.3, .5), (2.3, .68), (1.2, .68)], "#2e3032", 14, top=False)
            m = 14
            for k in range(m):
                a, b = math.tau * k / m, math.tau * (k + 1) / m
                p = lambda t, q, y: (math.sin(t) * q, y, math.cos(t) * q)
                s.bar(p(a, 2.2, .16), p(a, 2.2, 1.2), .05, "#2e3032", caps=False)
                if k != 3:
                    for y in (.7, 1.2):
                        s.bar(p(a, 2.2, y), p(b, 2.2, y), .045, "#2e3032", caps=False)
            s.lathe((0, .18, 0), [(1.25, 0), (1.25, .62)], "#a8372c", 10, top=False)
            s.lathe((0, .8, 0), [(1.32, 0), (1.32, .08), (.4, .08)], "#2e3032", 10, top=False)
            s.lathe((0, .88, 0), [(.5, 0), (.72, .35), (.8, .85), (.72, 1.35), (.5, 1.7)], glow("lamp"), 10, kind="glow", top=False)     # the lens, its rings
            for y in (1.15, 1.72, 2.3):
                s.lathe((0, y, 0), [(.8, 0), (.83, .05), (.8, .1)], "brass", 10, top=False)
            for k in range(10):
                a = math.tau * (k + .5) / 10
                s.bar((math.sin(a) * 1.24, .85, math.cos(a) * 1.24), (math.sin(a) * 1.24, 2.7, math.cos(a) * 1.24), .06, "#2e3032", caps=False)
            for y in (1.75, 2.66):
                s.lathe((0, y, 0), [(1.24, 0), (1.28, .04), (1.24, .08)], "#2e3032", 10, top=False)
            for k in range(10):
                a, b = math.tau * k / 10, math.tau * (k + 1) / 10
                p = lambda t, q, y: (math.sin(t) * q, y, math.cos(t) * q)
                s.face([p(a, 1.62, 2.7), p(b, 1.62, 2.7), p(b, .85, 3.5), p(a, .85, 3.5)], jit(C("#8f2f26"), .1))
                s.face([p(a, .85, 3.5), p(b, .85, 3.5), p(b, .16, 3.9), p(a, .16, 3.9)], jit(C("#9b382c"), .1))
                s.face([p(b, 1.62, 2.7), p(a, 1.62, 2.7), p(a, 0, 2.72)], "soot", "flat")
            s.ball(.24, (0, 4.05, 0), "#2e3032", n=8, m=5)
            s.cyl(.03, .02, 1.1, (0, 4.2, 0), "copper", 4)
            s.lamp(0, 1.7, 0, "warm", 2.4, 3.2)
    # The keeper's cottage: the lamp's oil at the door, a plate still on the sill, the roof giving.
    with s.at(3.5, .1, 2.6):
        w, d, h = 4.4, 3.6, 2.8
        for side, L in (("f", w), ("k", w), ("l", d), ("r", d)):
            with s.wall(side, w, d):
                holes = [(.45, 1.35, .9, 2.0), (1.8, 2.65, 0, 2.1), (3.1, 4.0, .9, 2.0)] if side == "f" else [(L / 2 - .5, L / 2 + .5, .9, 2.0)]
                s.siding(L, 0, h, "#c4c0b0", holes, .24, j=.08, worn=.28, bare="grey2")
                for k, q in enumerate(holes):
                    if q[2]:
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), ("broken", "", "boarded")[k] if side == "f" else "dark", trim="#7a2c24")
                if side == "f":
                    s.door(.85, 2.1, (2.22, 0, 0), "#7a2c24", trim="#8a8474", look="plank", open_=0)
                if side in "lr":
                    g = lambda y: (d / 2 * (y - h) / 1.75, d - d / 2 * (y - h) / 1.75)
                    s.siding(d, h, h + 1.6, "#c4c0b0", (), .24, j=.08, worn=.28, gable=g)
        s.gabled(w + .6, d + .8, h, 1.85, "#6d2c24", 5, 8, moss=.18, gone=.1, trim="#8a8474")
        s.box(.6, 1.7, .6, (1.4, h + .9, -.7), "stone", j=.08)
        s.box(.72, .1, .72, (1.4, h + 2.6, -.7), "stone2", skip="")
        s.box(1.3, .14, .8, (.02, 0, d / 2 + .42), "stone")
        s.lathe((1.05, 0, d / 2 + .5), [(.14, 0), (.16, .04), (.16, .3), (.06, .38), (.05, .46)], "#7a2c24", 8)
        s.bar((-1.9, 0, d / 2 + .6), (-1.75, 1.7, d / 2 + .06), .05, "oak2")
        for k in range(3):
            buoy(s, -1.4 + k * .28, 1.75 - .1 * (k % 2), d / 2 + .1, ("#b0432f", "#c8a030", "#3a6a90")[k])
    for a, b in (((-6.3, 6.2), (-1.0, 6.2)), ((.8, 6.2), (6.4, 6.2)), ((6.4, 6.2), (6.4, .2))):                  # pickets, gapped
        L = math.dist(a, b)
        with s.at(a[0], 0, a[1], ry=-math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
            for y in (.3, .75):
                s.bar((0, y, 0), (L, y, 0), .05, "#a8a496")
            for k in range(int(L / .33) + 1):
                if R.random() > .13:
                    s.prism([(k * .33 - .05, 0), (k * .33 + .05, 0), (k * .33 + .05, .92), (k * .33, 1.02), (k * .33 - .05, .92)], .03, .06, jit(C("#c4c0b0"), .1))
    s.ribbon([(-.1, 6.3), (-.3, 4.4), (-1.6, 2.6)], [1.3, 1.0, 1.4], .03, "#77705f")
    with s.at(-4.7, .02, 4.4, ry=28, rz=9):                                                                              # his dory, drawn up, holed
        prof = lambda u: .62 * math.sin(math.pi * min(1, .12 + u * .88)) ** .7
        n = 7
        for k in range(n):
            u, v = k / n, (k + 1) / n
            z0, z1 = -1.6 + 3.2 * u, -1.6 + 3.2 * v
            a, b = prof(u), prof(v)
            for sg in (1, -1):
                q = [(sg * a * .6, .06, z0), (sg * b * .6, .06, z1), (sg * b, .55 + .1 * v * v, z1), (sg * a, .55 + .1 * u * u, z0)]
                if not (k == 3 and sg > 0):
                    s.leaf(q if sg < 0 else q[::-1], jit(C("#5c7a80"), .1), None)
            s.leaf([(-a * .6, .06, z0), (a * .6, .06, z0), (b * .6, .06, z1), (-b * .6, .06, z1)], "#5a4c3a", None)
        for z in (-.7, .5):
            s.box(1.15, .05, .24, (0, .4, z), "oak2", skip="")
        s.bar((-.3, .55, -1.2), (.5, .62, 1.3), .05, "pine2")
    for _ in range(26):
        a, q = R.uniform(0, 6.28), R.uniform(3.2, 6.2)
        s.weeds(math.sin(a) * q, math.cos(a) * q, 0, 4, .45, "straw" if R.random() < .5 else None)


# ---- the cannery -------------------------------------------------------------------------------------------------------------------
@building("cannery", (3, 2), lambda sh: (block(sh, 12, 8, 6.4, -2, -1.6), ridge(sh, 12.8, 8.8, 6.4, 2.4, -2, -1.6), block(sh, 4.4, 3.6, 3.4, 6.6, 2.4), block(sh, 1.4, 1.4, 13, 2.2, -4.0), block(sh, 4.8, 7, 2.6, 7.0, -2.6)))
def cannery(s):
    """PACIFIC PRIDE: the line stopped mid-shift. The pier behind it is its own piece (canneryPier, make_set_moving.py)."""
    s.ground(20.2, 13.2, "#4b4d49", .1, 2.2, .12)
    s.splat(4.5, 1.8, (-2.6, .108, 4.3), "#30363a", 12, .25)
    s.splat(1.6, .8, (3.2, .108, 5.2), "#30363a", 10, .25)
    W, D, H = 12.0, 8.0, 6.2
    with s.at(-2, .1, -1.6):
        F = [(1.4, 5.0, 0, 3.9), (6.6, 8.0, 1.6, 3.0), (8.8, 10.2, 1.6, 3.0)]
        for side, L in (("f", W), ("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D):
                g = (lambda x: H + 2.2 * (1 - abs(x - D / 2) / (D / 2))) if side in "lr" else None
                holes = F if side == "f" else ([(k * 2.6 + 1.2, k * 2.6 + 2.6, 2.2, 3.6) for k in range(int(L / 2.8))])
                s.corrugated(L, 0, H, "#7d8078", holes, .55, .06, rust=.6, gable=g)
                s.box(L, .5, .08, (L / 2, 0, .06), "stone2", skip="kb")
                for q in holes:
                    if q[2]:
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], .06), R.choice(("dark", "broken", "broken", "dark")), trim="rust2", bars=(3, 3))
        s.gabled(W + .7, D + .8, H, 2.35, "#6b5a50", 6, 11, "tin", trim="rust2", rust=.65)
        for x in (-3.4, 0, 3.4):                                                                        # roof vents turning in the wind once
            s.cyl(.4, .4, .5, (x, H + 2.0, 0), "steel2", 9)
            s.ball(.52, (x, H + 2.75, 0), "steel", (1, .8, 1), 9, 5)
        with s.wall("f", W, D):
            s.recess(3.6, 3.9, 3.0, (3.2, 0, 0), "#2c3230", "#4c5552", "#1c201f")                       # the line: a belt, cans on it, a hook, one apron
            s.box(.35, 4.1, .3, (1.22, 0, .1), "rust2", skip="b")
            s.box(.35, 4.1, .3, (5.18, 0, .1), "rust2", skip="b")
            s.box(4.3, .45, .4, (3.2, 3.85, .12), "steel2", skip="")
            for k in range(3):
                s.box(3.5, .3, .05, (3.2, 3.55 - k * .3, .02 + .02 * (k % 2)), jit(C("steel2"), .1), rot=(0, 0, k * 1.6), skip="")
            s.box(3.4, .12, .8, (3.2, .9, -1.7), "black", skip="")
            for x in (1.8, 3.2, 4.6):
                s.box(.1, .9, .7, (x, 0, -1.7), "steel2")
            for k in range(9):
                s.cyl(.09, .09, .2, (1.75 + k * .35, 1.02, -1.7 + R.uniform(-.2, .2)), "steel" if k % 3 else "#b0432f", 7, rot=None if k % 4 else (90, 40, 0), caps="tb")
            s.lathe((3.2, 3.0, -1.4), [(.4, 0), (.12, .24), (.04, .7)], "steel2", 8)
            s.lathe((3.2, 3.02, -1.4), [(.01, 0), (.32, .01)], glow("tube", .8), 8, kind="glow", top=False)
            s.lamp(3.2, 2.7, -1.1, "cool", 1.7, 4.5)
            s.halo(3.2, 2.2, .3, "#a8d8e0", 5, .22)
            s.splat(1.0, .5, (3.6, .01, -.6), "blood2", 10)
            s.ribbon([(3.6, .3), (3.8, 1.6), (4.6, 2.6)], [.6, .4, .15], .012, "#4a1a18")
            s.box(10.4, 1.35, .08, (6.0, 4.55, .1), "#33506a", j=.06, skip="k")
            s.text("PACIFIC PRIDE", .72, (6.0, 5.02, .15), "cream", .17, fit=9.6)
            s.text("PACKING CO.  -  EST. 1931", .26, (6.0, 4.65, .15), "cream", .16, fit=7)
            for k in range(5):
                x = 1.5 + k * 2.2 + R.uniform(-.5, .5)
                s.panel(.12, R.uniform(.4, 1.0), (x, 4.2, .15), "rust")
    # The stack; the retorts, the third with its door open and something that isn't salmon.
    with s.at(2.2, .1, -4.0):
        s.lathe((0, 0, 0), [(.85, 0), (.75, 5), (.62, 12.6), (.74, 12.65), (.74, 13), (.55, 13), (.5, 12.4)], "#6a4e40", 10)
        for y in (8, 10.5):
            s.lathe((0, y, 0), [(.73, 0), (.75, .14)], "rust2", 10, top=False)
    for k in range(3):
        with s.at(7.0, .1, -4.9 + k * 2.4):
            for x in (-1.4, 1.4):
                s.box(.4, .6, 1.5, (x, 0, 0), "stone2", j=.06)
            s.lathe((-2.2, 1.5, 0), [(.6, 0), (1.0, .3), (1.02, 4.2)], jit(C("#7a5a44" if k % 2 else "#6f6a60"), .1), 11, rot=(0, 0, -90), top=False)
            for x in (-1.2, .2, 1.6):
                s.lathe((x, 1.5, 0), [(1.05, 0), (1.05, .1)], "rust2", 11, rot=(0, 0, -90), top=False)
            if k < 2:
                s.lathe((2.0, 1.5, 0), [(1.1, 0), (1.1, .14), (.7, .32), (.1, .4)], "#59605c", 11, rot=(0, 0, -90))
                s.lathe((2.42, 1.5, 0), [(.3, 0), (.34, .03), (.3, .06)], "red2", 8, rot=(0, 0, -90), top=False)
            else:
                s.lathe((1.98, 1.5, 0), [(1.0, 0), (.02, -.6)], "black", 11, rot=(0, 0, -90), top=False)
                with s.at(2.1, 1.5, -1.1, ry=-70):
                    s.lathe((0, 0, 1.0), [(1.05, 0), (1.05, .12), (.3, .3)], "#59605c", 11, rot=(90, 0, 0))
                s.tube([(1.7, .85, .1), (2.15, .62, .15), (2.3, .3, .3), (2.35, .12, .5)], .1, "#7d8a78", 5, r1=.05)       # a hand and arm, too long
                for q in range(4):
                    s.tube([(2.35, .12, .5), (2.42 + q * .05, .04, .68 + q * .02 - .1 * (q == 0))], .025, "#7d8a78", 3, r1=.01)
            s.cyl(.05, .05, .9, (.4, 2.4, 0), "steel2", 6)
    # The office: a light on, nobody billed for it.
    with s.at(6.6, .1, 2.4):
        w, d, h = 4.4, 3.6, 2.9
        for side, L in (("f", w), ("k", w), ("l", d), ("r", d)):
            with s.wall(side, w, d):
                holes = [(.5, 2.0, 1.0, 2.1), (2.8, 3.7, 0, 2.1)] if side == "f" else ([(1.1, 2.3, 1.0, 2.1)] if side != "l" else ())
                s.siding(L, 0, h, "#8d8a78", holes, .26, worn=.25)
                for q in holes:
                    if q[2]:
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), "lit", trim="#5b5646", curtain=None)
                if side == "f":
                    s.door(.9, 2.1, (3.25, 0, 0), "#33506a", trim="#5b5646")
                    s.text("OFFICE", .15, (3.25, 2.25, .06), "cream", .17)
                    s.lamp(1.25, 1.5, .8, "warm", 1.3, 3)
                    s.halo(1.25, 1.6, .6, "#ffc070", 4, .32)
                    s.face([(1.0, 1.02, .02), (1.35, 1.02, .02), (1.3, 1.5, .02), (1.05, 1.5, .02)], "#241812", "flat")      # its clerk, at the desk
                    s.ball(.11, (1.17, 1.62, .02), "#241812", (1, 1.2, .1), 7, 4)
                    s.panel(.5, .7, (2.42, 1.45, .03), "paper")
                    s.text("SHIFT", .09, (2.42, 1.62, .035), "ink", .18)
                    s.text("CANCELLED", .07, (2.42, 1.48, .035), "red", .18, fit=.42)
        s.flatroof(w + .4, d + .4, h, "#3c3a36", .16, "#5b5646", 1, True)
    # Totes stacked, one spilled; a net heap; a pallet jack; gulls that don't move.
    for k, (x, y, z, a) in enumerate(((-1.0, 0, 5.4, 4), (.4, 0, 5.5, -3), (1.8, 0, 5.4, 2), (-.9, .74, 5.4, -4), (.5, .74, 5.45, 5), (-.4, 1.48, 5.4, 10))):
        with s.at(x, .1 + y, z, ry=a):
            c = "#3a6a90" if k % 3 else "#c9c8bd"
            s.box(1.25, .66, 1.05, (0, 0, 0), jit(C(c), .1), taper=1.04, skip="b" + ("t" if k in (2, 5) else ""), j=.06)
            s.box(1.36, .07, 1.16, (0, .64, 0), mul(C(c), .85), skip="") if k not in (2, 5) else s.face([(-.62, .5, .52), (.62, .5, .52), (.62, .5, -.52), (-.62, .5, -.52)], "#6b7a80" if k == 2 else "black", "flat")
    with s.at(3.9, .1, 5.3, ry=20, rx=78):
        s.box(1.25, .66, 1.05, (0, 0, 0), "#3a6a90", skip="t", taper=1.04)
    for k in range(9):                                                                                    # fish, gone to leather; bones
        with s.at(4.0 + R.uniform(-.6, .8), .115, 5.9 + R.uniform(-.2, .3), ry=R.uniform(0, 360)):
            s.leaf([(0, 0, -.24), (.06, .02, -.05), (.03, .02, .13), (.09, .01, .24), (-.09, .01, .24), (-.03, .02, .13), (-.06, .02, -.05)], jit(C("#8a9296"), .2))
    s.grid(lambda u, v: (-8.6 + 2.6 * u, .1 + .85 * (math.sin(math.pi * u) * math.sin(math.pi * v)) ** .6 * (1 + .25 * math.sin(u * 17 + v * 9)), 5.8 - 2.2 * v), 8, 7, "#50695a", j=.22)
    for k in range(6):
        s.ball(.12, (-8.2 + k * .38, .5 + .4 * math.sin(k * 2.0) ** 2, 5.0 - .2 * (k % 3)), "#c07030", n=6, m=4)
    with s.at(-8.4, .1, .8, ry=80):                                                                             # a forklift on flat tyres
        s.box(1.2, .8, 1.9, (0, .3, 0), "mustard", j=.12)
        s.box(1.0, .5, .5, (0, 1.1, -.65), "rust", j=.12)
        for sx in (-.52, .52):
            s.bar((sx, 1.05, .5), (sx, 2.25, .3), .07, "iron2")
            s.bar((sx, 1.55, -.8), (sx, 2.25, -.6), .07, "iron2")
            s.bar((sx * .7, .05, 1.05), (sx * .7, 2.7, 1.05), .1, "iron2")
            s.box(.12, .06, 1.2, (sx * .7, .1, 1.7), "steel2", skip="")
            for z in (-.6, .65):
                s.tyre((sx * 1.15, .28, z), (1, 0, 0), .3, .22, 9)
        s.box(1.2, .06, 1.1, (0, 2.25, -.15), "iron2", skip="")
    s.bar((-9.0, .1, -5.6), (-9.0, 4.4, -1.4), .9, "#4d463d", .16)                                                  # the fish ladder up from the pier
    for q in (-.46, .46):
        s.bar((-9.0 + q, .3, -5.6), (-9.0 + q, 4.6, -1.4), .06, "rust", .24)
    for z, y in ((-3.6, 2.1), (-1.6, 4.1)):
        for q in (-.42, .42):
            s.box(.12, y, .12, (-9.0 + q, .1, z), "iron2")
    for x, y, z, a in ((-5.2, 8.7, -1.6, 20), (.6, 8.7, -1.6, 200), (7.2, 3.5, 3.6, 100), (-1.5, .1, 6.4, 40)):
        with s.at(x, y, z, ry=a, s=1.25):
            s.ball(.12, (0, .2, 0), "white2", (.8, .75, 1.7), 6, 4)
            s.ball(.07, (0, .33, .15), "white2", n=6, m=3)
            s.lathe((0, .32, .2), [(.025, 0), (.004, .1)], "mustard", 4, rot=(95, 0, 0))
            s.leaf([(-.1, .25, .08), (.1, .25, .08), (.03, .24, -.32), (-.03, .24, -.32)], "grey")
            for q in (-.04, .04):
                s.line((q, 0, 0), (q, .14, 0), .015, "mustard")
    s.crate((9.2, .1, 5.4), .9, .6, "pine2", 14)
    s.lathe((8.0, .1, 5.7), [(.3, 0), (.34, .4), (.3, .8)], "#33506a", 9, top="black")
    s.crack(-5, 5, .108, 5, 5)
    for _ in range(16):
        s.weeds(R.uniform(-9.8, 9.8), R.uniform(5.6, 6.5), .1, 4, .4)


# ---- the trawler --------------------------------------------------------------------------------------------------------------------------
@building("trawler", (2, 1), lambda sh: (block(sh, 7.5, 3.2, 2.5, -.6, 0), block(sh, 2.6, 2.0, 1.8, 3.7, .2, .8), block(sh, 2.8, 2.6, 2.4, -1.7, .2, 2.6)))
def trawler(s):
    """MARIANNE, up the beach since the storm. The wheelhouse light is on, and the logbook's still being kept."""
    s.splat(6.5, 3.05, (0, .012, 0), "#77694f", 15, .06)
    s.splat(5.6, 2.5, (.2, .02, .15), "#655940", 13, .2)
    with s.at(-.2, 0, 0, rx=9, ry=3):
        L = 10.2
        n = 10
        def half(u, k):                                                                                 # half beam at station u, level k: keel, bilge, wale, rail
            f = (min(1, (1 - u) / .42)) ** .62 if u > .58 else 1 - .12 * (1 - u / .58) ** 2
            return max(.02, (.18, 1.15, 1.72, 1.86)[k] * f * (1 if k > 1 else (1 if u < .8 else max(0, (1 - u) / .2) ** .4)))
        sheer = lambda u: 2.35 + 1.0 * max(0, u - .45) ** 1.6 * 2.2 + .18 * (1 - u) ** 2
        yk = lambda u, k: (-.35 + .5 * max(0, u - .8) * 5 * .8, .55 + .3 * max(0, u - .7), 1.35 + .25 * u, sheer(u))[k]
        xk = lambda u, k: -L / 2 + L * u + (0, .1, .35, .75)[k] * max(0, u - .7) / .3
        cols = ("#6e2a22", "#6e2a22", "#b9b6a8")
        for i in range(n):
            u, v = i / n, (i + 1) / n
            for sg in (1, -1):
                for k in range(3):
                    q = [(xk(u, k), yk(u, k), sg * half(u, k)), (xk(v, k), yk(v, k), sg * half(v, k)), (xk(v, k + 1), yk(v, k + 1), sg * half(v, k + 1)), (xk(u, k + 1), yk(u, k + 1), sg * half(u, k + 1))]
                    c = C(cols[k])
                    if R.random() < .42:
                        c = mix(c, P["rust"], R.uniform(.25, .7))
                    if k == 0 and i in (4, 5) and sg > 0:                                                  # stove in: black, ribs showing
                        s.face(q, "black", "flat")
                        for t in (.2, .5, .8):
                            a0 = [q[0][e] + (q[1][e] - q[0][e]) * t for e in range(3)]
                            a1 = [q[3][e] + (q[2][e] - q[3][e]) * t for e in range(3)]
                            s.bar(a0, a1, .1, "oak2")
                        continue
                    s.face(q if sg > 0 else q[::-1], jit(c, .07))
                hi = lambda t, e=0.0: (xk(t, 3), yk(t, 3) + e, sg * (half(t, 3) + .04))
                s.bar(hi(u, .04), hi(v, .04), .16, "#4c5a5e", .12)
                s.bar(hi(u, -.95), hi(v, -.95), .07, "#4c5a5e", caps=False)
        q = [(-L / 2, yk(0, k), half(0, k)) for k in range(4)]
        s.face([(x, y, -z) for x, y, z in q] + q[::-1], jit(C("#b9b6a8"), .1))                                   # the transom
        with s.at(-L / 2 - .02, 1.75, 0, ry=-90):
            s.text("MARIANNE", .3, (0, .1, .02), "#20262a", .17, fit=2.7)
            s.text("CAPE LAMENT", .17, (0, -.2, .02), "#20262a", .17, fit=2.0)
        deck = [(xk(u / 8, 3), sheer(u / 8) - .55, half(u / 8, 3) * .95) for u in range(9)]
        for (xa, ya, za), (xb, yb, zb) in zip(deck, deck[1:]):
            s.face([(xa, ya, za), (xb, yb, zb), (xb, yb, -zb), (xa, ya, -za)], jit(C("#6f6552"), .13))
            for sg in (1, -1):
                w = [(xa, ya, sg * za), (xb, yb, sg * zb), (xb, yb + .55, sg * zb), (xa, ya + .55, sg * za)]
                s.face(w[::-1] if sg > 0 else w, "#8d8b80")
        for sg in (1, -1):                                                                                        # her name on the bow
            with s.at(2.75, 2.45, sg * 1.62, ry=(24 if sg > 0 else 156)):
                s.text("MARIANNE", .25, (0, 0, .06), "#20262a", .17, fit=1.6)
        # The wheelhouse, lit.
        with s.at(-1.7, 1.85, 0):
            w, d, h = 2.8, 2.4, 2.35
            for side, LL in (("f", w), ("k", w), ("l", d), ("r", d)):
                with s.wall(side, w, d):
                    m = 3 if side in "fk" else 2
                    s.boards(LL, 0, 1.15, "#c4c1b2", board=.4, worn=.3)
                    s.boards(LL, 1.95, h, "#c4c1b2", board=.7, worn=.3)
                    for k in range(m + 1):
                        s.box(.16, .82, .08, (min(LL - .08, max(.08, k * LL / m)), 1.14, -.02), "#a8a598", skip="bt")
                    for k in range(m):
                        a, b = k * LL / m + .08, (k + 1) * LL / m - .08
                        broke = side == "r" and k == 1
                        s.face([(a, 1.15, -.04), (b, 1.15, -.04), (b, 1.95, -.04), (a, 1.95, -.04)], "black" if broke else glow("window2", R.uniform(.8, 1.05)), "flat" if broke else "glow")
                    if side == "f":
                        s.face([(1.2, 1.15, -.02), (1.6, 1.15, -.02), (1.52, 1.55, -.02), (1.28, 1.55, -.02)], "#1d140c", "flat")
                        s.ball(.12, (1.4, 1.66, -.02), "#1d140c", (1, 1.15, .1), 7, 4)
            s.box(3.2, .14, 2.8, (0, h, 0), "#5c3a30", j=.05, skip="")
            s.lamp(0, 1.6, 1.8, "warm", 1.4, 2.8)
            s.halo(0, 1.6, 1.6, "#ffc070", 4.6, .36)
            s.lathe((-.7, h + .14, 0), [(.32, 0), (.32, 1.0), (.4, 1.05), (.4, 1.2)], "#6e2a22", 9, top="black")
            s.box(.9, .1, .16, (.8, h + .45, 0), "white2", skip="")                                                   # radar
            s.cyl(.04, .04, .32, (.8, h + .14, 0), "steel2", 5)
            s.lathe((.4, h + .14, 1.05), [(.1, 0), (.1, .16), (.04, .22)], "#b0432f", 7)
            s.lathe((1.46, .55, .85), [(.28, -.05), (.34, 0), (.28, .05), (.2, 0)], "#c07030", 10, rot=(0, 0, -90), top=False)       # a life ring
        # Mast, boom, gantry, drum, nets over the side.
        s.tube([(.9, 1.9, 0), (.95, 6.9, 0)], .1, "#8d8b80", 6, r1=.06, caps=True)
        s.tube([(.95, 3.0, 0), (3.4, 5.2, .2)], .06, "#8d8b80", 5, caps=True)
        for a in ((4.9, 3.4, 0), (-4.9, 2.6, 1.3), (-4.9, 2.6, -1.3)):
            s.line((.95, 6.8, 0), a, .025, "iron2")
        s.line((3.3, 5.1, .2), (3.3, 3.1, .3), .03, "iron2")
        s.tube([(3.3, 3.1, .3), (3.42, 2.92, .3), (3.3, 2.78, .3), (3.2, 2.9, .3)], .03, "iron2", 4)
        for sg in (1, -1):
            s.bar((-4.6, 1.9, sg * 1.45), (-4.5, 4.9, sg * .95), .16, "rust")
            s.bar((-4.5, 4.2, sg * 1.05), (-3.3, 2.0, sg * 1.35), .1, "rust")
        s.bar((-4.5, 4.9, -1.05), (-4.5, 4.9, 1.05), .18, "rust")
        for z in (-.5, .5):
            s.lathe((-4.5, 4.6, z), [(.17, -.05), (.17, .05)], "iron2", 7, rot=(90, 0, 0))
        s.lathe((-4.0, 2.5, -1.0), [(.62, 0), (.62, .08), (.42, .1), (.46, 1.0), (.42, 1.9), (.62, 1.92), (.62, 2.0)], "#50695a", 10, rot=(90, 0, 0))
        s.grid(lambda u, v: (-4.6 + 2.2 * u + .12 * math.sin(v * 9), 2.95 - 2.1 * (1 - v) + .1 * math.sin(u * 7), 1.75 + .32 * math.sin(math.pi * (1 - v)) + .06 * math.sin(u * 15)), 7, 5, "#50695a", j=.2, both=True)
        for k in range(5):
            buoy(s, -4.4 + k * .5, 1.35 + .3 * math.sin(k * 2), 2.05, "#c07030", .3)
        for k in range(3):
            crab_pot(s, 2.2 + k * .15, 1.95 + k * .36, -.55, k * 20, .45)
        s.box(.9, .35, .9, (.0, 1.88, 0), "#4c5a5e", j=.05)                                                            # the hatch, pushed up from below
        s.box(.95, .07, .95, (-.1, 2.35, 0), "#4c5a5e", rot=(0, 0, 24), skip="")
        for q in range(4):
            s.line((.25 + q * .07, 2.24 + .0 * q, .3), (.25 + q * .07, 1.92, .47), .02, "#c0b8a0", "flat")
    s.tube([(4.8, 2.5, .6), (5.3, 1.0, 1.3), (5.7, .1, 1.9)], .035, "iron2", 4)                                               # her anchor, set in the sand
    with s.at(5.8, .1, 2.0, rz=35, ry=30):
        s.tube([(0, 0, 0), (0, .9, 0)], .05, "rust2", 5, caps=True)
        s.tube([(-.4, .28, 0), (-.25, .02, 0), (0, -.06, 0), (.25, .02, 0), (.4, .28, 0)], .05, "rust2", 5, caps=True)
        s.bar((-.28, .75, 0), (.28, .75, 0), .05, "rust2")
    s.bar((-1.0, .02, 2.75), (.5, 2.15, 1.75), .34, "grey", .06)                                                                  # a plank up to her; wet prints
    for k in range(5):
        s.panel(.12, .26, (1.6 + k * .42, .035, 2.6 - .14 * (k % 2)), "#403826", rot=(-90, 90, 0))
    for k in range(12):
        x = R.uniform(-5.8, 5.8)
        s.rock(R.uniform(.1, .26), (x, .04, R.choice((-2.7, 2.6)) + R.uniform(-.2, .2)), "#6b665c", n=6, m=3)
    for _ in range(9):
        s.weeds(R.uniform(-6, 6), R.choice((-2.75, 2.75)), 0, 4, .4, "straw")


# ---- the tsunami siren ------------------------------------------------------------------------------------------------------------------------
@building("tsunami-siren", (1, 1), lambda sh: [block(sh, .5, .5, 11, 0, -.6), block(sh, 2.6, 2.6, .8, 0, -.6, 11.1), block(sh, 1.8, .1, 1.4, -1.1, 1.3, 1.2)])
def tsunami_siren(s):
    """It was tested the first Monday of the month; now it goes when it likes. LIVE: the beacon at (0, 12.45, -.6)."""
    s.splat(2.8, 2.7, (0, .012, 0), "#57564a", 12, .08)
    s.box(2.6, .16, 2.4, (0, 0, -.5), "stone", j=.06)
    s.tube([(0, .1, -.6), (0, 11.2, -.6)], .2, "#7a8680", 9, r1=.15)
    s.lathe((0, .16, -.6), [(.42, 0), (.42, .06), (.24, .2)], "#59605c", 8)
    for k in range(6):
        s.bar((-.28, 2.6 + k * 1.4, -.6), (.28, 2.6 + k * 1.4, -.6), .05, "iron2")
    s.box(.75, .8, .75, (0, 11.1, -.6), "#a8a598", j=.04, skip="")
    for k in range(4):
        with s.at(0, 11.5, -.6, ry=45 + 90 * k):
            s.lathe((0, 0, .35), [(.14, 0), (.2, .45), (.42, .8), (.72, .98)], "#b0a236" if k != 1 else "#8a7a3a", 10, rot=(90, 0, 0), top=False)
            s.lathe((0, 0, 1.33), [(.72, 0), (.38, -.2), (.1, -.55)], "#2a2a26", 10, rot=(90, 0, 0), top=False)
    s.lathe((0, 11.9, -.6), [(.3, 0), (.3, .12), (.18, .18), (.18, .34)], "#59605c", 8)
    s.lathe((0, 12.24, -.6), [(.16, 0), (.17, .2), (.08, .34)], "#7a1a14", 8)
    with s.at(.85, .16, -.55):                                                                                        # the box: open, a fuse out, dials lit
        s.box(.8, 1.35, .45, (0, .1, 0), "#59685c", j=.05)
        s.box(.7, 1.15, .02, (0, .2, .228), "#1c211e", skip="k")
        for k in range(8):
            s.box(.07, .13, .04, (-.22 + (k % 4) * .13, .85 - (k // 4) * .22, .245), "black" if k != 5 else "#c07030", skip="k")
        for k in range(3):
            s.panel(.05, .05, (-.2 + k * .14, 1.2, .245), glow(("green", "amber", "red")[k]), kind="glow")
        with s.at(.4, .15, .24, ry=70):
            s.box(.75, 1.2, .03, (.38, 0, 0), "#59685c", skip="")
        s.tube([(.1, .4, .25), (.2, .1, .45), (.4, -.12, .6)], .02, "red2", 4)
        s.lamp(0, 1.0, .5, "green", .6, 1.4)
        s.tube([(-.4, 1.2, 0), (-.6, 1.6, -.02), (-.72, 2.4, -.05)], .035, "black", 4)
    for x in (-1.85, -.35):                                                                                             # the sign
        s.box(.11, 2.75, .11, (x, 0, 1.2), "steel2")
    with s.at(-1.1, 1.2, 1.28, rz=-2):
        s.box(1.85, 1.45, .05, (0, 0, 0), "#24508c", skip="")
        for a, b in (((-.87, .05), (.87, .05)), ((.87, .05), (.87, 1.4)), ((.87, 1.4), (-.87, 1.4)), ((-.87, 1.4), (-.87, .05))):
            s.line((a[0], a[1], .03), (b[0], b[1], .03), .035, "white", "flat")
        s.text("TSUNAMI", .17, (0, 1.15, .032), "white", .19)
        s.text("HAZARD ZONE", .15, (0, .93, .032), "white", .19, fit=1.55)
        s.tube([(-.6, .36, .03), (-.45, .6, .03), (-.15, .78, .03), (.12, .7, .03), (.17, .55, .03), (.03, .5, .03), (.0, .38, .03)], .025, "white", 3, kind="flat")
        s.line((-.7, .34, .032), (.7, .34, .032), .03, "white", "flat")
        for k, (x, y) in enumerate(((.42, .42), (.6, .48))):                                                                # two running up the hill
            s.line((x, y, .032), (x + .06, y + .17, .032), .035, "white", "flat")
            s.ball(.035, (x + .08, y + .22, .032), "white", (1, 1, .1), 6, 3)
        s.text("IN CASE OF EARTHQUAKE", .07, (0, .22, .032), "white", .18, fit=1.6)
        s.text("GO TO HIGH GROUND", .07, (0, .11, .032), "white", .18, fit=1.4)
        s.text("IT IS TOO LATE", .15, (.05, .55, .04), "#a01c16", .2, rot=(0, 0, 9), fit=1.7)
    s.lathe((2.0, 0, 1.4), [(.3, 0), (.26, .06), (.06, .7)], "#c0602c", 8)                                                     # a cone; sandbags
    s.lathe((2.0, .3, 1.4), [(.2, 0), (.155, .16)], "white2", 8, top=False)
    for k, (x, y, z) in enumerate(((1.9, 0, -1.6), (2.4, 0, -1.2), (2.1, .2, -1.4), (1.5, 0, -1.9))):
        s.soft(.62, .22, .36, (x, y, z), jit(C("sand2"), .1), .07, rot=(0, k * 35, 0), puff=.03)
    for _ in range(14):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * 2.7, math.cos(a) * 2.5, 0, 4, .5)


# ---- the bait shop ---------------------------------------------------------------------------------------------------------------------------------
@building("bait-shop", (1, 1), lambda sh: (block(sh, 4.4, 3.3, 3.0, 0, -.9), block(sh, 5.0, 4.4, .3, 0, -.7, 3.0), block(sh, 1.5, .8, 1.0, 1.5, 1.6)))
def bait_shop(s):
    """LIVE BAIT. Something in the tank has been taking the bait."""
    s.box(6.2, .14, 6.0, (0, 0, 0), "#5b4f3c", skip="bt")
    for k in range(15):
        s.box(.4, .05, 6.0, (-2.9 + k * .414, .1, 0), jit(C("grey"), .14), skip="b")
    with s.at(0, .15, -.9):
        w, d, h = 4.4, 3.3, 2.75
        F = [(.45, 1.35, 0, 2.05), (1.9, 3.95, .95, 2.1)]
        for side, L in (("f", w), ("k", w), ("l", d), ("r", d)):
            with s.wall(side, w, d):
                g = (lambda x: h + .5 * ((1 - x / L) if side == "r" else x / L)) if side in "lr" else None
                holes = F if side == "f" else ([(1.0, 2.2, 1.0, 2.0)] if side != "k" else ())
                H = h + .5 if side == "f" else h
                s.boards(L, 0, H, "#6f7a74", holes, .24, j=.13, worn=.3, gable=g)
                if side in "lr":
                    s.window(1.2, 1.0, (1.6, 1.0, 0), "dark", trim="#a8a598")
        with s.wall("f", w, d):
            s.door(.9, 2.05, (.9, 0, 0), "#33506a", trim="#a8a598", look="glass", glass="glass")
            s.panel(.4, .26, (.9, 1.45, .06), "white2")
            s.text("BACK SOON", .07, (.9, 1.42, .066), "red", .18, fit=.36)
            s.recess(2.05, 1.15, .8, (2.925, .95, 0), "#2e3a38", "#5b4f3c", "#1c2220")                                      # the window: lures, jars, the tank
            s.box(2.25, .1, .2, (2.925, .87, .08), "#a8a598", skip="k")
            for x in (1.86, 3.99):
                s.box(.09, 1.25, .08, (x, .9, .03), "#a8a598", skip="k")
            s.box(2.25, .1, .08, (2.925, 2.08, .03), "#a8a598", skip="k")
            s.box(.85, .5, .35, (3.4, .97, -.35), glow("green", .35), kind="glow")
            for k in range(3):
                s.tube([(3.1 + k * .22, 1.0, -.17), (3.15 + k * .22, 1.2 + .1 * (k % 2), -.165), (3.08 + k * .24, 1.4, -.17)], .03, "#0c1a12", 4, kind="flat")
            for k in range(3):
                s.lathe((2.15 + k * .24, .97, -.3), [(.09, 0), (.09, .2), (.07, .24)], ("#a06a2c", "#5c7a50", "#7a3a30")[k], 7, top="steel2")
            s.text("LIVE BAIT", .3, (2.925, 1.68, .05), glow("red"), .16, neon=.016, dead=(5,), fit=1.85)
            s.lamp(2.9, 1.7, .5, "red", 1.1, 2.2)
            s.halo(2.9, 1.7, .3, "#ff6a4a", 3, .4)
            s.lathe((.9, 2.42, .3), [(.13, 0), (.04, .1)], "iron2", 7)                                                            # the bulb over the door
            s.tube([(.9, 2.5, 0), (.9, 2.56, .2), (.9, 2.5, .3)], .015, "iron2", 4)
            s.lathe((.9, 2.33, .3), [(.02, 0), (.055, .05), (.03, .1)], glow("lamp"), 6, kind="glow")
            s.lamp(.9, 2.2, .5, "warm", 1.3, 2.3)
            s.halo(.9, 2.35, .35, "#ffe0a0", 2.1, .55, True)
        with s.at(0, 3.0, d / 2 + .5):                                                                                                # the board over it all
            s.box(4.2, .62, .07, (0, .42, .12), "#2c4458", skip="", rot=(0, 0, 1))
            s.text("BAIT - TACKLE - ICE", .28, (0, .6, .17), "cream", .16, fit=3.8, rot=(0, 0, 1))
        s.tinroof((-2.65, h + .72, d / 2 + .7), (2.65, h + .72, d / 2 + .7), (2.65, h + .02, -d / 2 - .4), (-2.65, h + .02, -d / 2 - .4), 9, "#7c8078", rust=.55)
        s.face([(2.65, h + .68, d / 2 + .7), (-2.65, h + .68, d / 2 + .7), (-2.65, h - .02, -d / 2 - .4), (2.65, h - .02, -d / 2 - .4)], "soot", "flat")
        s.box(5.3, .14, .07, (0, h + .6, d / 2 + .7), "#a8a598", skip="")
        s.cyl(.09, .09, .8, (-1.4, h + .3, -.7), "steel2", 6)
        s.lathe((-1.4, h + 1.1, -.7), [(.16, 0), (.02, .12)], "steel2", 6)
        s.grid(lambda u, v: (.7 + 1.7 * u, h + .32 + .33 * (1 - v) * 1.1 - .12 + .07 * math.sin(u * 8), .9 - 1.6 * v), 4, 4, "#50695a", j=.2)          # a net thrown up there
    with s.at(1.5, .15, 1.45):                                                                                                          # the ice chest: dripping, not water
        s.box(1.5, .95, .75, (0, 0, 0), "#c9d2d4", j=.04)
        s.box(1.56, .08, .8, (0, .95, 0), "#a9b4b8", skip="")
        s.text("ICE", .42, (-.25, .28, .385), "#2460a8", .2)
        s.box(.2, .06, .05, (.5, .82, .4), "steel2", skip="")
        s.ribbon([(-.4, .4), (-.35, .8), (-.1, 1.15)], [.5, .45, .2], .012, "blood2")
        s.panel(.08, .5, (-.62, .6, .386), "#5a1a18")
    for k, (x, y, z, a) in enumerate(((-2.4, 0, 1.4, 0), (-2.45, .38, 1.38, 30), (-1.5, 0, 2.2, 15), (-2.45, 0, 2.35, 50))):
        crab_pot(s, x, .15 + y, z, a)
    for k in range(5):                                                                 # buoys on the wall, a gaff
        buoy(s, 2.28, 1.15 + .42 * (k % 2) + .1, -2.1 + k * .52, ("#b0432f", "#c8a030", "#3a6a90", "#4a7a50", "#c07030")[k])
    s.bar((2.55, .15, 1.1), (2.35, 2.9, .72), .05, "pine2")
    s.tube([(2.35, 2.9, .72), (2.42, 3.05, .74), (2.5, 2.95, .78)], .02, "steel", 4)
    s.lathe((.35, .15, 1.3), [(.17, 0), (.21, .32)], "steel2", 8, top="#2c3a30")                                                                   # a bucket; what got out of it
    s.tube([(.45, .45, 1.35), (.62, .4, 1.45), (.7, .2, 1.55), (.95, .17, 1.75), (1.1, .17, 2.1)], .035, "#1c241c", 5, r1=.012)
    s.box(.3, .22, .2, (-.75, .15, 1.6), "#3a5a3a", rot=(0, 25, 0), j=.05)
    s.papers(3, 2.2, 2.0, .165)
    for x, z in ((-2.7, 2.7), (2.8, 2.7), (2.8, -.4)):
        s.box(.16, .9, .16, (x, .1, z), "log2")
        s.lathe((x, .86, z), [(.1, 0), (.12, .05), (.1, .1)], "rope", 6, top=False)
    s.rope((-2.7, .85, 2.7), (2.8, .85, 2.7), .3, .03, "rope", 8, 4)


if __name__ == "__main__":
    run()
