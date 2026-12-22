"""Midnight Shift: what moves on the premade buildings (Blender 5.3; set_kit.py), as pieces render/landmarks.js LIVE turns or
swings over them, and the parts of the wrecks and the hermit's cabin that are fitted to the ground where they lie (their
builders in landmarks.js place each one).

  python make_set_moving.py            -> public/models/props/pack-moving.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import P, R, C, glow, jit, mix, mul, piece, run  # noqa: E402
from mathutils import Matrix  # noqa: E402  (bpy, loaded by set_kit, brings it)

M = "moving"


@piece(M, "swingSeat")
def swing_seat(s, _):
    """Hung from the origin."""
    for x in (-.26, .26):
        s.tube([(x, 0, 0), (x, -1.0, .02), (x, -2.0, 0)], .014, "iron2", 3)
    s.grid(lambda u, v: ((u - .5) * .6, -2.05 - .05 * math.sin(math.pi * u), (.5 - v) * .26), 4, 1, "black", both=True)


@piece(M, "merryGoRound")
def merry(s, _):
    """Its hub at the origin, its deck .25 over it."""
    cols = ("#b0432f", "#5c7590", "#b08b35", "#7d8a6b")
    n = 12
    for k in range(n):
        a, b = math.tau * k / n, math.tau * (k + 1) / n
        p = lambda t, r, y: (math.sin(t) * r, y, math.cos(t) * r)
        c = jit(C(cols[k // 3]), .12)
        if R.random() < .3:
            c = mix(c, P["rust"], .5)
        s.face([p(a, .22, .27), p(a, 1.7, .25), p(b, 1.7, .25), p(b, .22, .27)], c)
        s.face([p(a, 1.7, .13), p(b, 1.7, .13), p(b, 1.7, .25), p(a, 1.7, .25)], "steel2")
        s.face([p(b, .22, .13), p(b, 1.7, .13), p(a, 1.7, .13), p(a, .22, .13)], "soot", "flat")
    s.cyl(.24, .2, .5, (0, 0, 0), "iron2", 8)
    for k in range(6):
        with s.at(0, 0, 0, ry=60 * k + 15):
            s.tube([(0, .4, .2), (0, 1.05, .5), (0, 1.1, 1.3), (0, .26, 1.62)], .028, "steel", 5)
    with s.at(.7, .27, .8, ry=40):                                       # one mitten left on it
        s.box(.1, .03, .18, (0, 0, 0), "red", taper=.8)


@piece(M, "bellRope")
def bell_rope(s, _):
    s.tube([(0, 0, 0), (.02, -1.7, 0), (0, -3.6, .02)], .025, "rope", 4)
    s.ball(.06, (0, -3.62, .02), "rope", (1, 1.4, 1), 6, 3)
    s.tube([(0, -3.6, .02), (.05, -3.85, .03)], .03, "red2", 4, r1=.05)


def framed(s, rows):
    """What's drawn in it is moved by a matrix (its rows, 3 x 4) first."""
    return s.stack.append(s.stack[-1] @ Matrix((*rows, (0, 0, 0, 1))))


@piece(M, "busWreck", limit=5000)
def bus_wreck(s, _):
    """HAWTHORN BEND SCHOOL DIST. No. 13, on its side: nose +x, roof +z, its left side up (y 0 to 2.45)."""
    W, H, L = 2.45, 2.9, 12.4
    framed(s, ((0, 0, 1, 0), (1, 0, 0, W / 2), (0, 1, 0, -H / 2)))                 # drawn upright, nose to the front, laid over
    yel, blk = C("#b98a1c"), C("#17181a")
    hw, z0, z1 = W / 2, -L / 2, L / 2
    prof = [(hw, 0), (hw, .55), (hw, 1.35), (hw, 2.2), (hw * .86, 2.65), (hw * .45, H), (-hw * .45, H), (-hw * .86, 2.65), (-hw, 2.2), (-hw, 1.35), (-hw, .55), (-hw, 0)]
    n = 14
    paint = lambda k=1.0: mix(mul(yel, k), P["rust"], R.uniform(.3, .8)) if R.random() < .2 else jit(mul(yel, k), .06)
    for i in range(n):
        a, b = z0 + L * i / n, z0 + L * (i + 1) / n
        for j, (p, q) in enumerate(zip(prof, prof[1:])):
            side = 1 if p[0] > 0 and q[0] > 0 else -1 if p[0] < 0 and q[0] < 0 else 0
            if side and {p[1], q[1]} == {1.35, 2.2} and 0 < i < n - 1:               # the windows: some out, one starred, something dark in one
                x = side * hw
                lo, hi = 1.42, 2.14
                gone = R.random() < .3
                for u, v, y0, y1, c, kind in ((a, a + .08, 1.35, 2.2, blk, None), (b - .08, b, 1.35, 2.2, blk, None), (a + .08, b - .08, 1.35, lo, yel, None), (a + .08, b - .08, hi, 2.2, yel, None), (a + .08, b - .08, lo, hi, P["black"] if gone else P["glass2"], "flat")):
                    f = [(x, y0, u), (x, y0, v), (x, y1, v), (x, y1, u)]
                    s.face(f[::-1] if side > 0 else f, c, kind)
                if gone:
                    for k in range(3):
                        t = a + .15 + k * .26
                        f = [(x + .004 * side, lo, t), (x + .004 * side, lo, t + .2), (x + .004 * side, lo + R.uniform(.1, .3), t + .08)]
                        s.face(f[::-1] if side > 0 else f, "glass2", "flat")
                elif i == 9 and side > 0:                                               # a palm on the glass, from inside
                    for k in range(5):
                        s.line((x + .008, 1.75, a + .45), (x + .008, 1.75 + .17 * math.cos((k - 2) * .4), a + .45 + .17 * math.sin((k - 2) * .4)), .03, "#8a9a98", "flat")
                    s.panel(.1, .1, (x + .008, 1.75, a + .45), "#8a9a98", rot=(0, 90, 0))
                continue
            s.face([(p[0], p[1], a), (q[0], q[1], a), (q[0], q[1], b), (p[0], p[1], b)], paint(1.12 if j in (4, 5, 6) else 1))
    for y in (.5, 1.18):                                                                    # black rails
        for sx in (1, -1):
            s.box(.05, .1, L, (sx * (hw + .02), y, 0), blk, skip="")
    s.face([(-hw, 0, z1), (-hw, 0, z0), (hw, 0, z0), (hw, 0, z1)], "#2a2622")
    back = [(x, y, z0) for x, y in prof][::-1]
    s.face(back, jit(yel, .06))
    front = [(x, y, z1) for x, y in prof]
    s.face(front, jit(yel, .06))
    with s.at(0, 0, z0 - .01, ry=180):                                                       # the emergency door, sprung
        with s.at(-.5, .3, .02, ry=-38):
            s.box(1.0, 1.95, .05, (.5, 0, 0), mul(yel, .9), skip="")
            s.panel(.7, .6, (.5, 1.45, .03), "glass2")
        s.panel(.95, 1.9, (0, 1.27, .006), "black")
        s.text("EMERGENCY DOOR", .13, (0, 2.32, .02), "ink", .18, fit=1.3)
        for sx in (-.85, .85):
            s.cyl(.12, .12, .05, (sx, 2.42, .0), "red", 8, rot=(90, 0, 0), caps="t")
            s.panel(.22, .16, (sx, .75, .02), "red2")
    with s.at(0, 0, z1):
        s.panel(1.95, .75, (0, 1.78, .01), "black")                                             # the windscreen, out
        for k in range(5):
            s.face([(-.9 + k * .4, 1.42, .015), (-.65 + k * .4, 1.42, .015), (-.8 + k * .4, 1.42 + R.uniform(.12, .35), .015)], "glass2", "flat")
        s.panel(1.6, .24, (0, 2.42, .012), "black")
        s.text("SCHOOL BUS", .17, (0, 2.34, .02), "#d8c060", .18, fit=1.45)
        # Its nose: hood sprung, grille, lamps, bumper.
        w = .88
        s.face([(-w, .15, 0), (-w, .15, 2.0), (-w, 1.12, 1.95), (-w, 1.28, 0)], paint())
        s.face([(w, .15, 0), (w, .15, 2.0), (w, 1.12, 1.95), (w, 1.28, 0)][::-1], paint())
        s.face([(-w, 1.05, 1.9), (w, 1.05, 1.9), (w, 1.05, 0), (-w, 1.05, 0)], "#1c1a18")
        with s.at(0, 1.3, .05, rx=-13):
            s.box(1.8, .06, 1.9, (0, 0, .95), yel, j=.08, skip="")
        s.box(.8, .3, .9, (0, .95, .95), "iron2", j=.1)
        s.face([(-w, .15, 2.0), (w, .15, 2.0), (w, 1.12, 1.95), (-w, 1.12, 1.95)], "#26272a")
        for k in range(6):
            s.box(1.1, .04, .04, (0, .35 + k * .12, 2.0), "steel2", skip="k")
        for sx in (-.7, .7):
            s.cyl(.14, .14, .06, (sx, .72, 1.97), "steel", 8, rot=(90, 0, 0), caps="t")
            s.box(.36, .62, 1.0, (sx * 1.5, .3, 1.1), yel, j=.1)
        s.box(2.3, .3, .16, (0, .18, 2.12), blk, j=.05, rot=(0, 5, 0), skip="")
        s.bar((-hw, 1.9, .05), (-hw - .1, 1.75, .75), .03, "iron2")
        s.box(.06, .4, .26, (-hw - .1, 1.6, .75), blk, skip="")
    s.box(.06, 1.75, .95, (-hw - .01, .35, z1 - .75), "#1c1d20", skip="")                              # its door
    with s.at(hw + .03, .75, -.4, ry=90):
        s.text("HAWTHORN BEND SCHOOL DIST.", .22, (0, 0, .025), "ink", .17, fit=7.6)
    with s.at(hw + .03, .75, 4.9, ry=90):
        s.text("13", .28, (0, -.02, .025), "ink", .18)
    with s.at(0, H, 0):                                                                                  # on the roof: a hatch open, its number
        s.box(.8, .1, .8, (0, 0, -2), "steel2", skip="b")
        for q in range(4):                                                                               # four long rents in the tin
            s.face([(-.4 + q * .24, .006, .6), (-.34 + q * .24, .006, 1.4), (-.36 + q * .24, .006, 2.7), (-.43 + q * .24, .006, 1.5)][::-1], "black", "flat")
    for z in (z1 - 1.3, z0 + 3.3):                                                                          # axles, wheels, the frame
        s.bar((-hw + .1, -.12, z), (hw - .1, -.12, z), .16, "iron2")
        for sx in (-1, 1):
            s.tyre((sx * (hw - .22), -.12, z), (1, 0, 0), .5, .34, 12, hub="steel2")
    for sx in (-.45, .45):
        s.box(.14, .2, L - 2, (sx, -.2, -.6), "#33291f", skip="t")
    s.tube([(.7, -.12, z1 - 2), (.75, -.14, 0), (.6, -.2, z0 + .3)], .05, "rust", 5)
    s.box(.8, .35, 1.3, (-.75, -.35, -1.2), "#33291f")


@piece(M, "busGround", "carGround", limit=2600, ao=.5)
def wreck_ground(s, kind):
    """The ground they tore up, drawn on the flat; landmarks.js lays every corner on the terrain."""
    def flat(L, D, x, z, col, y=.03, ry=0.0, n=5):
        with s.at(x, y, z, ry=ry):
            e = [R.uniform(.75, 1.05) for _ in range(40)]
            s.grid(lambda u, v: ((u - .5) * L * e[int(v * 8)], 0, (.5 - v) * D * e[20 + int(u * 8)]), n, n, col, j=.14)
    def heap(x, z, r):
        s.ball(r, (x, .02, z), jit(C("#4f3d28"), .1), (1.3, .5, 1), 8, 3, rough=.3, half=True)
        for _ in range(3):
            s.rock(.13, (x + R.uniform(-r, r), .1, z + R.uniform(-r, r)), "#5d4a33", n=5, m=3)
    def crushed(x, z):
        with s.at(x, .06, z, ry=R.uniform(0, 360)):
            for k in range(7):
                a = R.uniform(-1, 1)
                L = R.uniform(.5, 1.1)
                s.leaf([(0, .02, 0), (math.sin(a) * L * .5 + .09, .09, math.cos(a) * L * .5), (math.sin(a) * L, .03, math.cos(a) * L), (math.sin(a) * L * .5 - .09, .08, math.cos(a) * L * .5)], jit(C("#33422a" if k % 2 else "#4a4427"), .2))
    def shrub(x, z, r):
        s.ball(r, (x, r * .55, z), jit(C("#31432f"), .15), (1, .8, 1), 8, 5, rough=.45)
        for _ in range(5):
            a = R.uniform(0, 6.28)
            s.line((x + math.sin(a) * r * .5, r * .5, z + math.cos(a) * r * .5), (x + math.sin(a) * r * 1.25, r * R.uniform(.7, 1.5), z + math.cos(a) * r * 1.25), .03, "#4a3826")
    def branch(x, z):
        a = R.uniform(0, 6.28)
        s.tube([(x, .06, z), (x + math.cos(a) * .6, .12, z + math.sin(a) * .6), (x + math.cos(a) * 1.15, .05, z + math.sin(a) * 1.15)], .04, "#4a3826", 4, r1=.015)
    def glass(x0, x1, z0, z1, n):
        for _ in range(n):
            x, z, a = R.uniform(x0, x1), R.uniform(z0, z1), R.uniform(0, 6.28)
            s.face([(x + .08 * math.sin(a + q * 2.1), .025, z + .08 * math.cos(a + q * 2.1)) for q in range(3)], jit(C("#a4b8c0"), .2), "flat")
    if kind == "busGround":
        L = 12.4
        for sg in (1, -1):
            end = sg * (L / 2 + (2.1 if sg > 0 else .2))
            flat(5.6, 5.4, sg * (L / 2 + .1), .1, "#4a3a27")
            flat(2.4, 3.4, end + sg * 1.0, -.2, "#3a2c1c", .05, 8)
            heap(end + sg * .7, -1.3, 1.0)
            heap(end + sg * 1.3, .9, .85)
            for _ in range(7):
                crushed(sg * (L / 2 - 2.6 + R.uniform(0, 4)), R.uniform(-2.3, 2.3))
            for _ in range(4):
                branch(sg * (L / 2 - 1.5 + R.uniform(0, 3)), R.uniform(-2.5, 2.5))
            for _ in range(4):
                shrub(sg * min(9.4, L / 2 + 2.8 + R.uniform(0, 1)), R.uniform(-2.5, 2.5), R.uniform(.45, .75))
            for z in (-2.7, 2.7):
                shrub(sg * (L / 2 - 1 + R.uniform(0, 2)), z, R.uniform(.4, .6))
        for x, n, w in ((-1.3, 3.0, .16), (-1.0, 2.4, .08), (1.1, 3.2, .18), (1.45, 2.2, .08)):
            with s.at(x, 0, -(1.45 + n / 2 - .2), ry=-3):
                s.grid(lambda u, v: ((u - .5) * w * 2.4, .035, (.5 - v) * n * .95), 1, 6, "#232527")
                s.grid(lambda u, v: ((u - .5) * w, .045, (.5 - v) * n), 1, 6, "#7a7c78", j=.2)
        glass(-3, 3, -2.6, 3, 34)
        with s.at(1.2, .03, 2.5, ry=30):                                                      # a lunchbox, a shoe, exercise books: no children
            s.box(.36, .26, .13, (0, 0, 0), "#a03a30")
            s.box(.1, .09, .24, (.7, 0, .1), "white2", rot=(0, 40, 0), taper=.8)
            for k in range(4):
                s.box(.3, .02, .22, (-.6 - k * .35, 0, .2 * (k % 2)), ("yellow", "blue", "paper", "sage")[k], rot=(0, k * 50, 0), skip="b")
        for k in range(3):                                                                       # a flare burnt out, one still going
            s.cyl(.025, .025, .22, (-2.2 + k * 1.6, .05, 2.9 - .2 * k), "red", 5, rot=(90, 30 * k, 0), caps="tb")
        return
    A, half, CX = .62, 3.5, .1
    CZ = half - .6
    d = (math.cos(A), math.sin(A))
    for sd in (-.8, .8):                                                                              # skid marks
        x, z = -half, .2 + sd * .9
        for k in range(6):
            t = (k + 1) / 6
            nx, nz = -half + (CX - 1.4 * d[0] + half) * t, .2 + (CZ - 1.4 * d[1] - .2) * t * t + sd * .9
            s.ribbon([(x, z), ((x + nx) / 2, (z + nz) / 2), (nx, nz)], .22, .025, "#141516")
            x, z = nx, nz
    nose = (CX + 2.2 * d[0], CZ + 2.2 * d[1])
    flat(4.2, 3.2, nose[0] - .6, half + 1.4, "#4a3a27", .03, -14)
    flat(2.6, 1.6, nose[0] - .2, half + .2, "#3a2c1c", .05, -22)
    for k in range(3):
        heap(nose[0] + .7 + R.uniform(0, .3), nose[1] - .3 + k * .5, R.uniform(.6, .85))
    for _ in range(6):
        crushed(nose[0] - 2.4 + R.uniform(0, 3), half + .4 + R.uniform(0, 2.2))
    for _ in range(4):
        branch(nose[0] - 2 + R.uniform(0, 3), half + .4 + R.uniform(0, 2))
    for _ in range(3):
        shrub(nose[0] + 1.5 + R.uniform(0, 1), half + .6 + R.uniform(0, 2.2), R.uniform(.45, .7))
        shrub(nose[0] - 3.2 - R.uniform(0, 1), half + .8 + R.uniform(0, 1.8), R.uniform(.4, .6))
    with s.at(nose[0] - 1.6, .06, half - .2, ry=28):                                                       # the marker post it flattened
        s.box(.12, .1, 1.2, (0, 0, 0), "white2")
        s.box(.13, .03, .18, (0, .1, -.4), "#c0602c")
    glass(CX - 1.2, CX + 2.4, CZ - 1.6, CZ + 1.6, 22)
    for k in range(4):                                                                                       # someone walked away from it, on the wrong side
        s.splat(.12, .08, (-1.3 - k * .55, .03, 1.2 - k * .5), "#4a1412", 6)
    s.box(.3, .1, .2, (-1.2, .03, 1.9), "leather", rot=(0, 30, 0))


@piece(M, "carWreck", limit=2200)
def car_wreck(s, _):
    """Nose to +x; its hood up, one door out, on the far side of the road from home."""
    framed(s, ((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0)))
    s.car("#6d2a24", rust=.3, L=4.5, hood=34, lights=True, doors=((-1, .55, 62),), flat=(1,))
    for k in range(6):                                                                                          # the windscreen, starred
        a = k * 1.05
        s.line((.25, 1.12, 1.0), (.25 + .3 * math.cos(a), 1.12 + .16 * math.sin(a), 1.0 - .16 * math.sin(a)), .012, "#b8c8cc", "flat")
    s.box(1.7, .28, .14, (.05, .22, 2.32), "steel2", rot=(0, 9, 8), skip="")


CW, CD, CZ = 6.2, 4.6, -1.5456                                                                                      # (as B.hermitCabin has them)


@piece(M, "hcCabin", limit=7000)
def hc_cabin(s, _):
    """The hermit's cabin, level, its sill at y 0; piers and steps are put under it where it stands (landmarks.js)."""
    fz = CZ + CD / 2
    with s.at(0, 0, CZ):
        s.box(CW + .25, .22, CD + .25, (0, 0, 0), "log2", j=.06, skip="")
        n, r = 9, .15
        doorway, win, lit = (1.7, 2.7), (.35, 1.25), (4.5, 5.5)
        for side, L in (("f", CW), ("k", CW), ("l", CD), ("r", CD)):
            with s.wall(side, CW, CD, .2):
                s.face([(0, 0, -.12), (L, 0, -.12), (L, 2.7, -.12), (0, 2.7, -.12)], "#8a8068", "flat")                # chinking
                for k in range(n):
                    y = r + k * .3
                    cut = [(-.25 if k % 2 == (side in "lr") else -.05, L + (.25 if k % 2 == (side in "lr") else .05))]
                    if side == "f":
                        holes = ([doorway] if y < 2.1 else []) + ([win, lit] if .95 < y < 2.0 else [])
                        for a, b in sorted(holes):
                            u, v = cut.pop()
                            cut += [(u, a), (b, v)]
                    for a, b in cut:
                        s.logbar((a, y, -.02), (b, y, -.02), r, jit(C("#5b4430"), .14), 6, rings=False)
                if side == "f":
                    s.door(1.0, 2.05, (2.2, 0, .06), "#4a3524", trim="log2", look="plank")
                    s.window(.9, .95, (.8, 1.05, .06), "boarded", trim="log2")
                    s.window(1.0, .95, (5.0, 1.05, .06), "lit", trim="log2", curtain="#7a3a2c")
                    s.lamp(5.0, 1.6, .7, "warm", 1.6, 2.8)
                    s.ball(.1, (2.2, 2.4, .15), "bone", (.8, 1.3, .7), 6, 4)                                             # antlers and a skull over the door
                    for sx in (-1, 1):
                        s.tube([(2.2 + sx * .07, 2.5, .14), (2.2 + sx * .4, 2.6, .2), (2.2 + sx * .55, 2.95, .2)], .035, "#a89878", 4, r1=.01)
                        s.tube([(2.2 + sx * .4, 2.6, .2), (2.2 + sx * .3, 2.88, .22)], .025, "#a89878", 4, r1=.008)
                    for k in range(4):                                                                                      # charms: bones on threads
                        s.line((3.0 + k * .28, 2.6, .5), (3.0 + k * .28, 2.1 - .12 * (k % 2), .5), .01, "rope")
                        s.ball(.05, (3.0 + k * .28, 2.06 - .12 * (k % 2), .5), "bone", (.6, 1.8, .6), 5, 3)
                if side in "lr":
                    g = lambda y: (CD / 2 * (y - 2.7) / 2.0, CD - CD / 2 * (y - 2.7) / 2.0)
                    s.siding(CD, 2.7, 4.6, "shake2", (), .3, j=.16, gable=g)
        s.gabled(CW + .9, CD + .9, 2.9, 2.2, "shake", 7, 11, moss=.5, gone=.05, trim="log2")
        s.cyl(.13, .13, 1.6, (-1.8, 3.9, -.7), "iron2", 7)
        s.lathe((-1.8, 5.5, -.7), [(.24, 0), (.02, .18)], "rust2", 7)
        s.lathe((-1.8, 4.3, -.7), [(.3, 0), (.14, .14)], "rust2", 7, top=False)
    for k in range(11):                                                                                                       # the porch
        s.box(.54, .07, 1.72, (-CW / 2 + .28 + k * .564, .18, fz + .86), jit(C("grey"), .15), skip="k" if k else "")
    s.box(CW, .18, .1, (0, 0, fz + 1.66), "log2", skip="k")
    for x in (-CW / 2 + .15, CW / 2 - .15):
        s.box(.18, 2.35, .18, (x, .25, fz + 1.55), "log2")
    s.roof((-CW / 2 - .3, 2.5, fz + 1.95), (CW / 2 + .3, 2.5, fz + 1.95), (CW / 2 + .3, 2.98, fz + .1), (-CW / 2 - .3, 2.98, fz + .1), 3, 11, "shake", moss=.5)
    s.face([(CW / 2 + .3, 2.45, fz + 1.95), (-CW / 2 - .3, 2.45, fz + 1.95), (-CW / 2 - .3, 2.92, fz + .1), (CW / 2 + .3, 2.92, fz + .1)], "#2b2118", "flat")
    s.box(CW + .6, .13, .1, (0, 2.42, fz + 1.93), "log2", skip="")
    with s.at(1.0, .25, fz + .85, ry=-14):                                                                                         # the rocker, tipped forward: just left
        for sx in (-.24, .24):
            s.tube([(sx, .18, -.5), (sx, .04, -.12), (sx, .06, .22), (sx, .2, .48)], .028, "oak2", 4)
        s.chair((0, .1, 0), 0, "oak", back=5, w=.5, hb=1.1)
        s.soft(.44, .07, .42, (0, .57, 0), "#6a3a34", .03, puff=.02)
    s.lathe((1.75, .25, fz + .5), [(.12, 0), (.14, .22)], "steel2", 7, top="black")
    s.box(.4, .3, .3, (-2.6, .25, fz + .4), "oak2", j=.1)
    s.lathe((-2.6, .55, fz + .4), [(.06, 0), (.07, .1), (.04, .2)], "#5a7a5a", 7)
    for k in range(3):                                                                                                               # traps on the wall
        s.lathe((-2.95 + k * .28, 1.35 - .15 * (k % 2), fz + .22), [(.13, 0), (.13, .02), (.1, .02)], "rust2", 8, rot=(90, 0, 0), top=False)


@piece(M, "hcWoodpile")
def hc_woodpile(s, _):
    """One stack: x -.4 to .4, z 0 to .75."""
    for r in range(4):
        for c in range(3 - (r == 3)):
            s.logbar((-.31 + c * .3 + (r % 2) * .05, .14 + r * .26, 0), (-.31 + c * .3 + (r % 2) * .05, .14 + r * .26, .75 + R.uniform(-.04, .05)), R.uniform(.125, .15), jit(C("log"), .16), 6, rings=False)


@piece(M, "hcBarrel")
def hc_barrel(s, _):
    s.lathe((0, -.1, 0), [(.33, 0), (.4, .35), (.4, .65), (.34, 1.0), (.29, 1.0)], "oak2", 11, top=False)
    for y in (.12, .7):
        s.lathe((0, y, 0), [(.4, 0), (.41, .07)], "rust2", 11, top=False)
    s.lathe((0, .84, 0), [(.3, 0), (.02, .0)], "#1c2a2c", 11, top=False)
    s.leaf([(.05, .845, .1), (.12, .85, .05), (.1, .845, -.03)], "mustard")


@piece(M, "hcOuthouse")
def hc_outhouse(s, _):
    s.box(1.45, .3, 1.45, (0, -.2, 0), "stone2", j=.08)
    with s.at(0, .1, 0, rz=2.5):
        for side in "fklr":
            with s.wall(side, 1.3, 1.3):
                s.boards(1.3, 0, 2.2, "#6b5a45", [(.28, 1.02, 0, 1.9)] if side == "f" else (), .2, j=.18, worn=.3)
                if side == "f":
                    s.panel(.74, 1.9, (.65, .95, -.02), "black")
                    with s.at(.28, .04, .03, ry=-24):                                               # ajar; two eyes, if you look
                        for k in range(3):
                            s.box(.245, 1.84, .04, (.125 + k * .247, 0, 0), jit(C("#5b4c3a"), .12), skip="")
                        s.box(.7, .1, .03, (.37, .3, .035), "#4a3d2e", skip="")
                        s.box(.7, .1, .03, (.37, 1.5, .035), "#4a3d2e", skip="")
                        for q in range(6):                                                                 # its crescent moon
                            a, b = -1.2 + q * .4, -1.2 + (q + 1) * .4
                            c = lambda t, r, o: (.37 + o - math.cos(t) * r, 1.68 + math.sin(t) * r * .8, .042)
                            s.face([c(a, .1, 0), c(b, .1, 0), c(b, .1, .05), c(a, .1, .05)][::-1], "black", "flat")
                    for x in (.72, .8):
                        s.panel(.028, .02, (x, 1.32, -.015), glow("yellow", .6), kind="glow")
        s.roof((-.85, 2.1, .95), (.85, 2.1, .95), (.85, 2.5, -.85), (-.85, 2.5, -.85), 4, 5, "shake", moss=.5)
        s.face([(.85, 2.06, .95), (-.85, 2.06, .95), (-.85, 2.46, -.85), (.85, 2.46, -.85)], "#2b2118", "flat")


@piece(M, "hcBlock")
def hc_block(s, _):
    s.cyl(.45, .39, .68, (0, -.08, 0), "bark", 9, top="cut")
    s.bar((0, .66, 0), (.5, 1.3, -.2), .045, "pine")
    s.box(.09, .27, .17, (.02, .58, 0), "steel2", rot=(0, 20, -38), skip="")
    s.splat(.2, .12, (-.12, .606, .1), "blood2", 7)
    for _ in range(7):
        a, q = R.uniform(0, 6.28), R.uniform(.55, .95)
        s.box(.34, .1, .12, (math.sin(a) * q, -.02, math.cos(a) * q), jit(C("cut"), .15), rot=(R.uniform(-8, 8), R.uniform(0, 180), 0))


@piece(M, "hcPost")
def hc_post(s, _):
    s.tube([(0, -.3, 0), (.02, 1.0, 0), (0, 1.86, .02)], .065, "log2", 5, r1=.05, caps=True)
    s.bar((-.3, 1.72, 0), (.3, 1.72, 0), .05, "log2")


@piece(M, "hcWash")
def hc_wash(s, _):
    """A shirt and long johns, hung from y 0; the shirt's sleeves are pegged up, waving."""
    s.leaf([(-.27, 0, 0), (.27, 0, 0), (.6, .1, .04), (.64, -.06, .05), (.28, -.2, .02), (.3, -.85, .06), (-.02, -.8, .1), (-.3, -.86, .05), (-.28, -.2, .02), (-.64, -.06, .05), (-.6, .1, .04)][::-1], "#7a3a34", None)
    s.leaf([(.86, 0, 0), (1.36, 0, 0), (1.4, -.55, .05), (1.44, -1.05, .02), (1.24, -1.06, .06), (1.12, -.5, .08), (1.0, -1.02, .06), (.8, -1.0, .02), (.83, -.5, .05)][::-1], "#a8a493", None)


@piece(M, "canneryPier", limit=3500)
def cannery_pier(s, _):
    """Its origin at the back edge of the cannery; the deck goes out to z -4.6, its piles down into the bay."""
    for k in range(36):
        if k in (22, 23) or R.random() < .03:
            continue
        s.box(.48, .1, 4.7 + R.uniform(-.2, .1), (-8.9 + k * .51, .02, -2.3), jit(C("grey"), .15), rot=(0, R.uniform(-1, 1), 0), skip="")
    for z in (-.2, -2.2, -4.2):
        s.box(18.4, .25, .22, (0, -.24, z), "log2", skip="")
    for k in range(8):
        for z in (-.3, -2.3, -4.3):
            x = -8.6 + k * 2.45
            s.tube([(x, -6.5, z), (x + R.uniform(-.1, .1), -1.4, z), (x, .0 if z > -4 else .85, z)], .2, "#4a3d2e", 6, caps=True)
            s.lathe((x, -6.5, z), [(.235, 0), (.235, 1.6 + R.uniform(-.2, .3))], "#5c6a5c", 6, top=False)
        if k < 7 and k % 2:
            s.bar((x, -.4, -4.3), (x + 2.45, -3.4, -4.3), .12, "#4a3d2e")
    with s.at(4.6, .12, -3.0):                                                                         # a derrick, its hook down the hole
        s.tube([(0, 0, 0), (0, 3.4, 0)], .12, "rust", 6)
        s.tube([(0, 1.0, 0), (-2.0, 3.6, .3)], .08, "rust", 5)
        s.line((0, 3.4, 0), (-2.0, 3.6, .3), .03, "iron2")
        s.line((-2.0, 3.6, .3), (-2.0, -2.4, .3), .03, "iron2")
        s.box(.7, .6, .6, (.2, 0, .5), "#59685c", j=.08)
    for x in (-7.4, -6.2):
        s.box(1.0, .6, .9, (x, .12, -3.6), "#3a6a90", rot=(0, x * 5, 0), j=.08)
    for x in (-3.0, 1.0, 7.0):
        s.lathe((x, .12, -4.3), [(.16, 0), (.13, .3), (.24, .34), (.24, .42)], "iron2", 7)


if __name__ == "__main__":
    run()
