"""Midnight Shift: the EVERGREEN gas station (Blender 5.3), a premade building (docs/ASSET_BUDGET.md).

A 1960s service station off the highway, its lights still on and nobody there: white and green enamel, a canopy tilted
up at the road on V-shaped legs, its tubes failing; three pumps with glass globes (one smashed); a family's station wagon
left at the last of them, the nozzle still in it, the driver's door open; a dark trail from there to the service bay
that's half open. The office is lit, the till out, BACK IN 5 on the door. HELP is painted on the roof.

2 x 3 spaces: 12.88 m deep (X) x 19.32 m long (Y), facing +X, origin at the base centre. Budget: 15,000 triangles, a
`shadow` stand-in, one material + one glow, no textures (building_kit.py bakes the light and dirt into `Col`).

  python make_gas_station.py [--blend ...] [--glb ...]        (the bpy module), or
  blender --background --factory-startup --python make_gas_station.py -- [...]
  node meshopt_glb.mjs --building ../../public/models/props/gas-station.glb       (always: the export alone is ~1 MB)
"""

import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import building_kit as kit  # noqa: E402
from building_kit import G, P, R, Mesh, bag, crate, crow, frame, jit, lbox, lquad, mix, mul, push, rgb, rrect, tyre, write  # noqa: E402

BUDGET = 15000
R.seed(1964)

P.update({k: rgb(v) for k, v in dict(
    enamel="#d3d2c4", enamel2="#bdbcae", ever="#1f5a42", ever2="#163f2f", orange="#b8622a", paint="#c9c5b2", flake="#8f8b7e",
    car="#4d6875", car2="#3a505b", wood2="#6e4c2e", smear="#1d0d0c", smear2="#270f0d", tyre="#1b1c1e", chalk="#b9b7a8").items()})
G.update({k: rgb(v) for k, v in dict(
    neon="#5dffa0", tube="#eaf6ff", tube2="#9db4bd", room="#c9a860", room2="#7d6433", floor2="#5d4c30", cooler="#bfe8ee",
    work="#c8782c", work2="#4a2812", work3="#1f110a", tool="#0f0907", cola="#e0352c").items()})

# ---- the plan -----------------------------------------------------------------------------------
LX, LY = 6.44, 9.66                                  # the lot, half
G0 = 0.15                                            # its level
BX0, BX1, BY0, BY1, H, PAR = -5.85, -1.9, -8.9, 5.4, 3.95, 4.42      # the building; its roof and parapet
OFFICE = -1.1                                        # where the bays end and the office begins (Y)
ISLE = (2.4, -1.75, 4.65)                            # the pump island: X, and from Y to Y
CAN = [(-2.7, -2.0), (3.5, -2.7), (4.25, 1.45), (3.5, 5.7), (-2.7, 5.1)]         # the canopy, from above
CAR = (4.6, -1.3)                                    # the wagon: its middle (X), its nose (Y)
SIGN = (5.4, 8.35)


def can_z(x):
    return 4.66 + (x + 2.7) * .14                    # its underside, rising to the road


FRONT = frame((BX1, BY0, 0), (0, 1, 0))
SIDE_L = frame((BX0, BY0, 0), (1, 0, 0))
SIDE_R = frame((BX1, BY1, 0), (-1, 0, 0))
BACK = frame((BX0, BY1, 0), (0, -1, 0))


def strip(M, pts, w, z, col, kind="flat"):
    """A ribbon on the ground through [(x, y)], widths w (one, or one a point)."""
    prev = None
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        L = math.dist(a, b)
        nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
        t = (w[i] if isinstance(w, (list, tuple)) else w) / 2
        cur = ((x + nx * t, y + ny * t, z), (x - nx * t, y - ny * t, z))
        if prev:
            M.face([prev[1], cur[1], cur[0], prev[0]], col, kind)
        prev = cur


def lot(M):
    nx, ny = 11, 17
    for i in range(nx):
        for j in range(ny):
            x0, x1 = -LX + 2 * LX * i / nx, -LX + 2 * LX * (i + 1) / nx
            y0, y1 = -LY + 2 * LY * j / ny, -LY + 2 * LY * (j + 1) / ny
            if x0 > BX0 - .1 and x1 < BX1 and y0 > BY0 and y1 < BY1:
                continue
            M.face([(x0, y0, G0), (x1, y0, G0), (x1, y1, G0), (x0, y1, G0)], jit(P["asphalt"], .06), "ground")
    M.box(-LX, LX, -LY, LY, 0, G0, P["asphalt2"], "ground", skip="bt")

    def blob(x, y, rx, ry, col, z, n=11):
        M.face([(x + math.cos(2 * math.pi * k / n) * rx * (r := R.uniform(.75, 1.1)), y + math.sin(2 * math.pi * k / n) * ry * r, G0 + z) for k in range(n)], col, "flat")

    def crack(x, y, a, n, w=.035):
        pts = [(x, y)]
        for _ in range(n):
            a += R.uniform(-.75, .75)
            L = R.uniform(.3, .65)
            x, y = max(-6.3, min(6.3, x + math.cos(a) * L)), max(-9.5, min(9.5, y + math.sin(a) * L))
            pts.append((x, y))
        strip(M, pts, [w * 2 * (1 - k / len(pts)) + .012 for k in range(len(pts))], G0 + .02, P["crack"])
    for c in ((6.2, -7.2, 2.7, 7), (1.2, -8.2, .4, 6), (3.6, -5.2, .9, 6), (.6, 6.2, .9, 6), (-4.2, 7.2, .4, 7), (6.2, 5.6, 2.6, 5), (-.6, -3.2, -.8, 5)):
        crack(*c)
    # Concrete aprons at the bays, oil, a rainbow of spilt fuel by the smashed pump.
    for k in range(5):
        y = -8.75 + k * 1.52
        M.face([(BX1, y, G0 + .03), (-.55, y, G0 + .03), (-.55, y + 1.48, G0 + .03), (BX1, y + 1.48, G0 + .03)], jit(P["walk"], .1), "ground")
    blob(-1.0, -3.4, .4, .6, mul(P["asphalt2"], .6), .05)
    blob(1.9, -6.9, .6, .8, mul(P["asphalt2"], .6), .022)
    blob(5.2, -5.6, .5, .7, mul(P["asphalt2"], .62), .022)
    blob(1.15, 1.5, .55, 1.0, rgb("#1f2a35"), .022, 13)
    blob(1.2, 1.45, .4, .72, rgb("#3a3350"), .036, 11)
    blob(1.15, 1.4, .24, .42, rgb("#2f5552"), .05, 9)
    # Painted ways in and out.
    for y, s in ((-7.0, -1), (6.4, 1)):
        x = 5.0
        M.face([(x + .45, y - .07, G0 + .02), (x + .45, y + .07, G0 + .02), (x - .4, y + .07, G0 + .02), (x - .4, y - .07, G0 + .02)], mul(P["line"], .75), "flat")
        t = [(x + s * .95, y, G0 + .02), (x + s * .4, y + s * .3, G0 + .02), (x + s * .4, y - s * .3, G0 + .02)]
        M.face(t, mul(P["line"], .75), "flat")
    # What was dragged from the car to the open bay.
    path = [(5.95, .55), (6.0, -.6), (5.75, -1.6), (5.1, -2.5), (4.1, -3.3), (3.0, -4.2), (1.9, -5.2), (.8, -6.1), (-.4, -6.75), (-1.2, -7.0), (-1.95, -7.05)]
    at = lambda t: tuple(path[int(t)][k] + (path[min(int(t) + 1, len(path) - 1)][k] - path[int(t)][k]) * (t % 1) for k in (0, 1))
    t = 0.0
    while t < len(path) - 1.05:                                           # in smears, with breaks where they were lifted
        e = min(len(path) - 1.01, t + R.uniform(.5, 1.25))
        for side, w0 in ((-.12, .2), (.1, .13)):
            a, b = t + R.uniform(0, .15), e - R.uniform(0, .25)
            pts = [at(a + (b - a) * k / 4) for k in range(5)]
            pts = [(x + side * .8, y + side + R.uniform(-.03, .03)) for x, y in pts]
            strip(M, pts, [w0 * R.uniform(.45, .8), w0 * R.uniform(.8, 1.2), w0 * R.uniform(.7, 1.3), w0 * R.uniform(.6, 1), w0 * R.uniform(.2, .5)], G0 + (.055 if side < 0 else .07), P["smear"] if side < 0 else P["smear2"])
        t = e + R.uniform(.05, .3)
    for x, y in ((4.75, -3.1), (3.4, -4.6), (1.3, -5.3), (.2, -6.1)):          # fingers, holding on
        for k in range(4):
            strip(M, [(x + k * .05, y - k * .07), (x + .3 + k * .04, y + .26 - k * .07)], [.03, .012], G0 + .07, P["smear2"])
    M.mark("lot")

    # The kerbed strip by the road, gone to weeds.
    for y0, y1 in ((-4.6, 2.0),):
        o = rrect(5.98, 6.4, y0, y1, .2, 3)
        M.wall(o, G0, G0 + .16, P["walk"])
        M.cap(o, G0 + .16, rgb("#3a3126"))
    M.mark("kerb strip")


def coursed(M, F, L, holes=()):
    """Painted block: green to the waist, cream above, flaking."""
    rows, h = 7, (H - G0) / 7
    for r in range(rows):
        n = max(1, round(L / 1.2))
        edges = sorted({0, L, *(min(L, max(0, L * (k + (.5 if r % 2 else 0)) / n)) for k in range(n + 1)), *(e for a, b, _, _ in holes for e in (a, b))})
        v0, v1 = G0 + r * h, G0 + (r + 1) * h
        for u0, u1 in zip(edges, edges[1:]):
            if u1 - u0 < .02 or any(u0 >= a - .01 and u1 <= b + .01 and v0 >= c - .01 and v1 <= d + .01 for a, b, c, d in holes):
                continue
            c = P["ever"] if r < 2 else P["paint"]
            lquad(M, F, u0, u1, v0, v1, 0, jit(P["flake"] if R.random() < .13 else c, .07))


def enamel(M, F, u0, u1, v0, v1, d=0.0, nu=1, nv=1, col="enamel"):
    """Porcelain panels with a dark seam between."""
    for i in range(nu):
        for k in range(nv):
            a0, a1 = u0 + (u1 - u0) * i / nu, u0 + (u1 - u0) * (i + 1) / nu
            b0, b1 = v0 + (v1 - v0) * k / nv, v0 + (v1 - v0) * (k + 1) / nv
            lquad(M, F, a0, a1, b0, b1, d, jit(P[col], .05))
            if k:
                lquad(M, F, a0, a1, b0 - .012, b0 + .012, d + .012, P["steel2"], "flat")
            if i:
                lquad(M, F, a0 - .012, a0 + .012, b0, b1, d + .012, P["steel2"], "flat")


def fade(c, at, reach, base, dark):
    """How lit a glowing room's wall is at `at`, by its distance from the lamp c."""
    return mix(dark, base, max(.06, min(1, 1.35 - math.dist(at, c) / reach)))


def walls(M):
    L = BY1 - BY0
    of = OFFICE - BY0                                                     # the office's edge, along the front
    bays = ((.55, 3.55), (4.25, 7.25))
    top = 3.05
    coursed(M, SIDE_L, BX1 - BX0)
    coursed(M, BACK, L)
    coursed(M, SIDE_R, BX1 - BX0, [(.5, 1.95, G0 + (H - G0) * 2 / 7, G0 + (H - G0) * 5 / 7)])
    for u0, u1 in ((0, .55), (3.55, 4.25), (7.25, of + .35)):
        enamel(M, FRONT, u0, u1, G0, .95, col="ever")
        enamel(M, FRONT, u0, u1, .95, top, nv=3)
    enamel(M, FRONT, 0, of + .35, top, H, nu=7)
    for v in (3.12, 3.82):
        lquad(M, FRONT, 0, of + .35, v - .035, v + .035, .03, P["ever"], "flat")
    write(M, FRONT, "LUBE", 2.05, 3.3, .36, P["ever"], .075, .03)
    write(M, FRONT, "TIRES", 5.75, 3.3, .36, P["ever"], .075, .03)
    # The parapet: enamel, two green lines round it, a steel cap.
    o = [(BX0 - .05, BY0 - .05), (BX1 + .07, BY0 - .05), (BX1 + .07, BY1 + .05), (BX0 - .05, BY1 + .05)]
    M.wall(o, H, PAR, P["enamel2"])
    M.wall(o, H + .1, H + .19, P["ever"], None, None, .014, .014)
    M.wall(o, H + .26, H + .3, P["orange"], None, None, .014, .014)
    M.wall(o, PAR, PAR + .06, P["steel"], "chrome", None, .04, .04)
    inner = push(o, -.24)
    for i in range(4):
        j = (i + 1) % 4
        a, b, c, d = push(o, .04)[i], push(o, .04)[j], inner[j], inner[i]
        M.face([(*a, PAR + .06), (*b, PAR + .06), (*c, PAR + .06), (*d, PAR + .06)], P["steel"], "roof")
        M.face([(*c, H + .02), (*d, H + .02), (*d, PAR + .06), (*c, PAR + .06)][::-1], P["enamel2"])
    M.wall(o, H - .01, H, P["enamel2"], None, None, 0, 0)
    M.mark("walls, parapet")

    open_bay(M, *bays[0], top)
    # The other bay, shut: four rows of panels, one of windows; a dent low down, from inside.
    u0, u1 = bays[1]
    n, rows, D = 4, 5, -.1
    for a, s in ((u0, 1), (u1, -1)):
        q = [FRONT(a, G0, D), FRONT(a, G0, 0), FRONT(a, top, 0), FRONT(a, top, D)]
        M.face(q[::-1] if s > 0 else q, P["steel2"])
    M.face([FRONT(u0, top, 0), FRONT(u0, top, D), FRONT(u1, top, D), FRONT(u1, top, 0)], mul(P["steel2"], .5))
    for r in range(rows):
        v0, v1 = G0 + (top - G0) * r / rows, G0 + (top - G0) * (r + 1) / rows
        lquad(M, FRONT, u0, u1, v0, v1, D, jit(P["enamel2"], .04))
        lquad(M, FRONT, u0, u1, v0 - .012, v0 + .012, D + .015, P["black"], "flat")
        for i in range(n):
            a0, a1 = u0 + (u1 - u0) * i / n + .09, u0 + (u1 - u0) * (i + 1) / n - .09
            if r == 3:
                lquad(M, FRONT, a0, a1, v0 + .1, v1 - .1, D + .012, P["glass"], "flat")
                if i != 2:
                    M.face([FRONT(a0 + .1, v0 + .1, D + .025), FRONT(a0 + .2, v0 + .1, D + .025), FRONT(a0 + .4, v1 - .1, D + .025), FRONT(a0 + .3, v1 - .1, D + .025)], P["glass2"], "flat")
            else:
                C = FRONT((a0 + a1) / 2, (v0 + v1) / 2, D + (.17 if (r, i) == (1, 1) else .05 if (r, i) in ((1, 2), (0, 1)) else -.03))
                E = [FRONT(a0, v0 + .08, D + .012), FRONT(a1, v0 + .08, D + .012), FRONT(a1, v1 - .08, D + .012), FRONT(a0, v1 - .08, D + .012)]
                for k, sh in enumerate((1.05, .92, .78, .92)):
                    M.face([E[k], E[(k + 1) % 4], C], mul(P["enamel2"], sh))
    lbox(M, FRONT, (u0 + u1) / 2 - .12, (u0 + u1) / 2 + .12, G0 + .2, G0 + .25, D, D + .06, P["steel"], "chrome")
    M.mark("shut bay")


def open_bay(M, u0, u1, top):
    """Half up and hanging crooked; inside, one work lamp on a hook, the lift, tools on the wall."""
    F, g = FRONT, "glow"
    D, lo = -3.3, G0 + .03
    lamp = ((u0 + u1) / 2 + .5, 2.0, -2.2)
    lit = lambda u, v, d, base: fade(lamp, (u, v, d), 2.0, G[base], G["work3"])
    nu, nv, nd = 5, 4, 3
    for i in range(nu):
        a0, a1 = u0 + (u1 - u0) * i / nu, u0 + (u1 - u0) * (i + 1) / nu
        for k in range(nv):
            b0, b1 = lo + (top - lo) * k / nv, lo + (top - lo) * (k + 1) / nv
            lquad(M, F, a0, a1, b0, b1, D, lit((a0 + a1) / 2, (b0 + b1) / 2, D, "work"), g)
        for k in range(nd):
            d0, d1 = D * k / nd, D * (k + 1) / nd
            M.face([F(a0, lo, d0), F(a1, lo, d0), F(a1, lo, d1), F(a0, lo, d1)], lit((a0 + a1) / 2, lo, (d0 + d1) / 2, "work2"), g)
    for u, s in ((u0, 1), (u1, -1)):
        for k in range(nd):
            d0, d1 = D * (k + 1) / nd, D * k / nd
            for b0, b1 in ((lo, 1.6), (1.6, top)):
                q = [F(u, b0, d0), F(u, b0, d1), F(u, b1, d1), F(u, b1, d0)]
                M.face(q if s < 0 else q[::-1], lit(u, (b0 + b1) / 2, (d0 + d1) / 2, "work"), g)
    M.face([F(u0, top, D), F(u1, top, D), F(u1, top, 0), F(u0, top, 0)], G["work3"], g)
    B = lambda a, b, c, d, e, f, col, skip="b": lbox(M, F, a, b, c, d, e, f, col, g, skip)
    # The lift: a post, two rails; the wall of tools; a bench; the lamp.
    c = (u0 + u1) / 2 - .35
    B(c - .12, c + .12, lo, 1.25, -1.9, -1.66, G["work2"])
    for s in (-.45, .3):
        B(c + s, c + s + .15, 1.25, 1.36, -2.9, -.7, mix(G["work2"], G["work"], .35), skip="")
    B(u0 + .1, u1 - .1, .95, 1.03, D, D + .55, mix(G["work2"], G["work"], .5), skip="")
    for u in (u0 + .15, u1 - .25):
        B(u, u + .1, lo, .95, D + .4, D + .5, G["work3"])
    for k, (w, h) in enumerate(((.05, .5), (.05, .38), (.16, .3), (.05, .55), (.2, .2), (.05, .42), (.05, .3), (.12, .45))):
        u = u0 + .3 + k * .32
        lquad(M, F, u, u + w, 2.25 - h, 2.25, D + .04, G["tool"], g)
        lquad(M, F, u - .04, u + w + .04, 2.13 - h * .1, 2.25, D + .05, G["tool"], g)
    M.tube([F(lamp[0], top, lamp[2]), F(lamp[0], lamp[1] + .1, lamp[2])], .012, G["tool"], 3, g)
    M.lathe(F(lamp[0], lamp[1] - .12, lamp[2]), [(.03, 0), (.09, .06), (.07, .2), (.02, .24)], rgb("#fff0c0"), 7, g)
    strip_in = [F(u0 + 1.3, lo + .02, -.02), F(u0 + 1.65, lo + .02, -.02), F(u0 + 1.5, lo + .02, -1.5), F(u0 + 1.25, lo + .02, -1.5)]
    M.face(strip_in, G["tool"], g)
    # The door: its panels run crooked, the lowest torn out of its track.
    a0, a1 = u0 + .02, u1 - .02
    low = lambda t: 1.72 + .42 * t                                       # the bottom edge, from left to right
    for k in range(3):
        v = lambda t, k=k: low(t) + (top - low(t)) * k / 3
        w = lambda t, k=k: low(t) + (top - low(t)) * (k + 1) / 3
        for i in range(4):
            t0, t1 = i / 4, (i + 1) / 4
            ua, ub = a0 + (a1 - a0) * t0, a0 + (a1 - a0) * t1
            bend = lambda t: -.08 + (.3 * max(0, 1 - abs(t - .5) * 3) if k == 0 else 0)
            M.face([F(ua, v(t0), bend(t0)), F(ub, v(t1), bend(t1)), F(ub, w(t1), -.08), F(ua, w(t0), -.08)], jit(P["enamel2"], .07))
            M.face([F(ub, v(t1), bend(t1) - .02), F(ua, v(t0), bend(t0) - .02), F(ua, w(t0), -.1), F(ub, w(t1), -.1)], P["steel2"])
        M.face([F(a0, w(0) - .015, -.06), F(a1, w(1) - .015, -.06), F(a1, w(1) + .015, -.06), F(a0, w(0) + .015, -.06)], P["black"], "flat")
    for k in range(4):                                                   # claws, through the enamel
        M.face([F(a0 + 1.3 + k * .13, 1.98 + k * .05, .16 - k * .01), F(a0 + 1.34 + k * .13, 1.98 + k * .05, .16 - k * .01), F(a0 + 1.24 + k * .13, 2.62, -.03)], P["dark"], "flat")
    for a, s in ((u0, 1), (u1, -1)):
        lbox(M, F, a - .05, a + .05, G0, top, 0, .06, P["steel"], "chrome", skip="kb")
    M.mark("open bay")


def office(M):
    F, g = FRONT, "glow"
    L, of = BY1 - BY0, OFFICE - BY0
    d0, d1 = of + .4, of + 1.4                                            # the door
    w0, w1 = of + 1.75, L - .15                                           # the window
    sill, head, lean = .95, 3.1, .34
    enamel(M, F, d1, w0, G0, head, nv=3)
    enamel(M, F, w1, L, G0, head, nv=3)
    enamel(M, F, w0, w1, G0, sill, nu=4, col="ever")
    enamel(M, F, of + .35, L, head, H, nu=5)
    # The room behind the glass, lit by its one good tube.
    D, lo, top = -2.5, .4, head + .1
    lamp = ((w0 + w1) / 2, 2.9, -1.1)
    lit = lambda u, v, d, base: fade(lamp, (u, v, d), 2.7, G[base], mul(G["room2"], .35))
    nu, nv = 6, 3
    for i in range(nu):
        a0, a1 = w0 + (w1 - w0) * i / nu, w0 + (w1 - w0) * (i + 1) / nu
        for k in range(nv):
            b0, b1 = lo + (top - lo) * k / nv, lo + (top - lo) * (k + 1) / nv
            lquad(M, F, a0, a1, b0, b1, D, lit((a0 + a1) / 2, (b0 + b1) / 2, D, "room" if k else "room2"), g)
    for u, s in ((w0, 1), (w1, -1)):
        for e0, e1 in ((D, D / 2), (D / 2, 0)):
            q = [F(u, lo, e0), F(u, lo, e1), F(u, top, e1), F(u, top, e0)]
            M.face(q if s < 0 else q[::-1], lit(u, 2, (e0 + e1) / 2, "room"), g)
    M.face([F(w0, lo, 0), F(w1, lo, 0), F(w1, lo, D), F(w0, lo, D)], G["floor2"], g)
    M.face([F(w0, top, D), F(w1, top, D), F(w1, top, 0), F(w0, top, 0)], mul(G["room"], .7), g)
    M.face([F(w0, head - .01, 0), F(w1, head - .01, 0), F(w1, head - .01, lean), F(w0, head - .01, lean)], P["enamel2"])
    B = lambda a, b, c, d, e, f, col, skip="b", t=None: lbox(M, F, a, b, c, d, e, f, col, g, skip, t)
    c = w0 + 2.75
    B(c - 1.0, c + .95, lo, 1.4, -1.55, -1.05, mul(G["room2"], .8), t=G["room"])                # the counter
    B(c - 1.04, c + .99, 1.4, 1.45, -1.6, -1.0, G["warm"], skip="")
    B(c + .1, c + .55, 1.45, 1.8, -1.52, -1.15, rgb("#5a6a62"))                                  # the till, drawer out
    lquad(M, F, c + .15, c + .5, 1.65, 1.78, -1.13, G["neon"], g)
    B(c + .12, c + .53, 1.46, 1.54, -1.15, -.85, rgb("#8a9a90"))
    for k in range(4):
        lquad(M, F, c + .15 + k * .09, c + .21 + k * .09, 1.545, 1.546, -1.1, G["shade"], g)
    B(c - .8, c - .45, 1.45, 1.68, -1.4, -1.2, G["seat"])                                        # gum, jerky
    B(c - .38, c - .12, 1.45, 1.58, -1.35, -1.15, G["cooler"])
    stock = ("#c8402c", "#2f7d9a", "#d8b040", "#4a9a5a", "#d8d0b8", "#7a4a8a")
    for r in range(3):                                                                           # shelves of oil and tins
        v = 1.75 + r * .42
        B(w0 + .15, w0 + 2.5, v - .035, v, D, D + .3, G["shade"], skip="")
        u = w0 + .2
        while u < w0 + 2.35:
            w = R.uniform(.09, .2)
            if R.random() < .82:
                lquad(M, F, u, u + w, v, v + R.uniform(.16, .29), D + .22, mul(rgb(R.choice(stock)), R.uniform(.55, .85)), g)
            u += w + R.uniform(.02, .06)
    circ = [(c + .75 + .2 * math.cos(2 * math.pi * k / 10), 2.55 + .2 * math.sin(2 * math.pi * k / 10)) for k in range(10)]
    M.face([F(u, v, D + .04) for u, v in circ], G["white"], g)                                    # stopped at midnight
    lquad(M, F, c + .74, c + .76, 2.55, 2.71, D + .06, G["tool"], g)
    lquad(M, F, c + .755, c + .775, 2.55, 2.67, D + .06, G["tool"], g)
    B(c - .75, c + .1, 3.02, 3.08, -1.15, -1.02, G["tube"], skip="")
    lquad(M, F, c + .2, c + .55, 2.2, 2.75, D + .04, G["warm"], g)                                # a calendar
    lquad(M, F, c + .23, c + .52, 2.48, 2.72, D + .055, rgb("#4a7a6a"), g)

    # The window leans out over the drive: steel frame, two bars, OPEN in neon.
    W = lambda u, v, d=0.0: F(u, v, lean * (v - sill) / (head - sill) + d)
    for v in (sill, head - .06):
        lbox(M, W, w0 - .05, w1 + .05, v, v + .06, -.05, .05, P["steel"], "chrome", skip="")
    for k in range(4):
        u = w0 + (w1 - w0) * k / 3
        lbox(M, W, u - .03, u + .03, sill + .06, head - .06, -.04, .045, P["steel"], "chrome", skip="tb")
    M.face([F(w0 - .05, sill, 0), F(w0 - .05, head, lean), F(w0 - .05, head, 0)], P["ever"])
    M.face([F(w1 + .05, sill, 0), F(w1 + .05, head, 0), F(w1 + .05, head, lean)], P["ever"])
    M.face([F(w0 - .05, head, 0), F(w0 - .05, head, lean + .05), F(w1 + .05, head, lean + .05), F(w1 + .05, head, 0)], P["steel"], "chrome")
    write(M, W, "OPEN", w0 + .75, 2.35, .34, G["red"], d=-.08, neon=.02, dead=(1,))
    ox = (w0 + .75, 2.52)
    ring = [(ox[0] + .72 * math.cos(2 * math.pi * k / 14), ox[1] + .33 * math.sin(2 * math.pi * k / 14)) for k in range(14)]
    M.tube([W(u, v, -.08) for u, v in ring], .016, G["cyan"], 3, "glow", closed=True)
    # A star of cracks in the last pane; a hand, dragged down the glass.
    s = (w1 - .7, 1.75)
    for k in range(9):
        a, r = k * .7 + R.uniform(-.2, .2), R.uniform(.25, .6)
        p = (s[0] + math.cos(a) * r * .8, s[1] + math.sin(a) * r)
        n = (-math.sin(a) * .012, math.cos(a) * .012)
        M.face([W(s[0] - n[0], s[1] - n[1], .02), W(*p, .02), W(s[0] + n[0], s[1] + n[1], .02)], P["steel"], "flat")

    # The door: a steel frame, dark glass, a card hung on it.
    E = -.08
    lbox(M, F, d0 - .05, d0, G0, 2.75, 0, .06, P["steel"], "chrome", skip="kb"), lbox(M, F, d1, d1 + .05, G0, 2.75, 0, .06, P["steel"], "chrome", skip="kb")
    lbox(M, F, d0 - .05, d1 + .05, 2.4, 2.47, E, .06, P["steel"], "chrome", skip="k")
    enamel(M, F, of + .35, d1, 2.75, head)
    lquad(M, F, d0, d1, 2.47, 2.75, E, mix(P["glass2"], G["room2"], .3), "flat")
    for a, b, v0, v1 in ((d0, d0 + .1, G0, 2.4), (d1 - .1, d1, G0, 2.4), (d0 + .1, d1 - .1, G0, G0 + .3), (d0 + .1, d1 - .1, 2.3, 2.4)):
        lquad(M, F, a, b, v0, v1, E, P["steel2"], "chrome")
    lquad(M, F, d0 + .1, d1 - .1, G0 + .3, 1.2, E - .02, P["glass"], "flat")
    lquad(M, F, d0 + .1, d1 - .1, 1.2, 2.3, E - .02, mix(P["glass"], G["room2"], .35), "flat")
    M.tube([F(d0 + .1, 1.2, E), F(d0 + .1, 1.2, E + .07), F(d1 - .1, 1.2, E + .07), F(d1 - .1, 1.2, E)], .018, P["steel"], 4, "chrome")
    m = (d0 + d1) / 2
    lquad(M, F, m - .3, m + .3, 1.62, 1.98, E + .01, P["paper"], "flat")
    write(M, F, "BACK", m, 1.83, .11, P["red2"], .022, E + .025)
    write(M, F, "IN 5", m, 1.67, .11, P["red2"], .022, E + .025)
    h = (d1 - .27, 1.42)
    for k in range(4):
        lquad(M, F, h[0] + k * .036, h[0] + k * .036 + .024, h[1], h[1] + .13 + .03 * (k in (1, 2)), E + .01, P["smear2"], "flat")
    M.face([F(h[0], h[1] - .3, E + .01), F(h[0] + .06, h[1] - .38, E + .01), F(h[0] + .135, h[1], E + .01), F(h[0], h[1], E + .01)], P["smear2"], "flat")
    M.box(BX1, BX1 + .9, OFFICE + .25, OFFICE + 1.55, G0, G0 + .1, P["walk2"], top=P["walk"])
    # The side window: the end of the same room.
    a0, a1, b0, b1 = .5, 1.95, G0 + (H - G0) * 2 / 7, G0 + (H - G0) * 5 / 7
    for q in ((a0, a1, b0, b0 + .06), (a0, a1, b1 - .06, b1), (a0, a0 + .06, b0 + .06, b1 - .06), (a1 - .06, a1, b0 + .06, b1 - .06), ((a0 + a1) / 2 - .02, (a0 + a1) / 2 + .02, b0 + .06, b1 - .06)):
        lbox(M, SIDE_R, *q, -.1, .05, P["steel"], "chrome", skip="k")
    for i in range(2):
        u0, u1 = a0 + (a1 - a0) * i / 2, a0 + (a1 - a0) * (i + 1) / 2
        lquad(M, SIDE_R, u0, u1, b0, b0 + .7, -.1, mul(G["room2"], .9 - .3 * i), g)
        lquad(M, SIDE_R, u0, u1, b0 + .7, b1, -.1, mul(G["room"], .85 - .25 * i), g)
    for r in range(3):
        for k in range(5):
            lquad(M, SIDE_R, a0 + .14 + k * .25, a0 + .3 + k * .25, b0 + .1 + r * .45, b0 + .36 + r * .45, -.085, mul(G["shade"], R.uniform(.7, 1.5)), g)
    M.mark("office")

    # The soda machine by the door, still cold; the ice chest round the side, its lid up.
    y = BY0 + 7.32
    z = G0 + .03
    M.box(BX1 + .02, BX1 + .72, y, y + .86, z, z + 1.85, P["red"], skip="bk", top=mul(P["red"], .7))
    K = frame((BX1 + .72, y, z), (0, 1, 0))
    lquad(M, K, .05, .81, .95, 1.78, .012, G["cola"], g)
    write(M, K, "COLD", .43, 1.4, .22, G["white"], .05, .03, kind="glow")
    lquad(M, K, .08, .78, 1.27, 1.3, .03, G["white"], g)
    for k in range(5):
        lquad(M, K, .1 + k * .14, .2 + k * .14, 1.02, 1.2, .03, mul(rgb(stock[k]), 1.1), g)
    lquad(M, K, .12, .56, .18, .42, .012, P["dark"], "flat")
    lbox(M, K, .64, .76, .55, .85, 0, .03, P["steel"], "chrome")
    x0, x1 = 2.25, 3.75
    lbox(M, SIDE_R, x0, x1, G0 + .05, G0 + 1.2, .02, .8, P["white"], skip="k")
    lquad(M, SIDE_R, x0 + .1, x1 - .1, G0 + .5, G0 + 1.05, .815, P["blue"], "flat")
    write(M, SIDE_R, "ICE", (x0 + x1) / 2, G0 + .58, .38, P["white"], .08, .83)
    lquad(M, SIDE_R, x0 + .1, x1 - .1, G0 + 1.2, G0 + 1.201, .7, G["cooler"], g)
    M.face([SIDE_R(x0 + .08, G0 + 1.215, .74), SIDE_R(x1 - .08, G0 + 1.215, .74), SIDE_R(x1 - .08, G0 + 1.215, .1), SIDE_R(x0 + .08, G0 + 1.215, .1)], G["cooler"], g)
    lbox(M, SIDE_R, x0, x1, G0 + 1.22, G0 + 1.95, .02, .09, P["white"], skip="k")
    M.mark("soda, ice")


def behind(M, F, text, u, v, h, col, w, d, gap):
    """The backs of standing letters, `d` behind their faces."""
    n = len(M.f)
    write(M, F, text, u, v, h, col, w, d, centre=False, kind=None, gap=gap, mark=False)
    M.f[n:] = [(ids[::-1], c, k) for ids, c, k in M.f[n:]]


def canopy(M):
    T = .46
    n = len(CAN)
    under = [(x, y, can_z(x)) for x, y in CAN]
    # Its ceiling, in strips, with the tubes: two dead, one hanging by its wire.
    xs = [-2.7, -1.2, .3, 1.8, 3.5]
    edge = lambda x: (-2.0 - .7 * (x + 2.7) / 6.2, 5.1 + .6 * (x + 2.7) / 6.2)
    for x0, x1 in zip(xs, xs[1:]):
        (a0, a1), (b0, b1) = edge(x0), edge(x1)
        for k in range(5):
            y = lambda a, b, t: a + (b - a) * t / 5
            M.face([(x0, y(a0, a1, k), can_z(x0)), (x0, y(a0, a1, k + 1), can_z(x0)), (x1, y(b0, b1, k + 1), can_z(x1)), (x1, y(b0, b1, k), can_z(x1))], jit(P["enamel2"], .05))
    M.face([under[1], under[3], under[2]], P["enamel2"])
    for i, x in enumerate((-.9, .75, 2.9)):
        for j, y in enumerate((-1.0, 1.4, 3.8)):
            dead, hang = (i, j) in ((0, 0), (1, 2)), (i, j) == (2, 0)
            z = can_z(x) - .02
            dz = lambda yy: -.75 * (yy - y + .8) / 1.6 if hang else 0
            for a, b, h, col, kind in ((-.17, .17, 0, P["steel2"], None), (-.1, .1, -.05, P["bulb"] if dead else G["tube"], "flat" if dead else "glow")):
                q = [(x + a, y - .8), (x + a, y + .8), (x + b, y + .8), (x + b, y - .8)]
                M.face([(p, r, z + h + a * 0 + (p - x) * .14 + dz(r)) for p, r in q], col, kind)
                if h:
                    for s in (a, b):
                        e = [(x + s, y - .8, z + h + s * .14 + dz(y - .8)), (x + s, y + .8, z + h + s * .14 + dz(y + .8)), (x + s, y + .8, z + s * .14 + dz(y + .8)), (x + s, y - .8, z + s * .14 + dz(y - .8))]
                        M.face(e if s > 0 else e[::-1], col, kind)
            if hang:
                M.tube([(x, y + .8, z - .75), (x, y + .72, z)], .012, P["black"], 3)
    # The fascia: enamel with a green flash and a neon line round its foot.
    for i in range(n):
        p, q = CAN[i], CAN[(i + 1) % n]
        for z0, z1, d, c in ((0, T, 0, "enamel"), (.1, .25, .014, "ever"), (.3, .34, .014, "orange")):
            e = push(CAN, d) if d else CAN
            a, b = e[i], e[(i + 1) % n]
            M.face([(*a, can_z(a[0]) + z0), (*b, can_z(b[0]) + z0), (*b, can_z(b[0]) + z1), (*a, can_z(a[0]) + z1)], P[c])
        if i != 4:
            a, b = push(CAN, .045)[i], push(CAN, .045)[(i + 1) % n]
            for k in range(3):
                P0, P1 = [tuple(a[j] + (b[j] - a[j]) * t for j in (0, 1)) for t in ((k + .02) / 3, (k + .98) / 3)]
                dead = (i, k) in ((0, 1), (2, 2), (3, 0))
                M.tube([(*P0, can_z(P0[0]) + .02), (*P1, can_z(P1[0]) + .02)], .026, P["deadtube"] if dead else G["neon"], 4, None if dead else "glow")
    # On top: ribbed tin, rust, a sheet peeled back, windfall off the firs.
    top = lambda x: can_z(x) + T
    m = 12
    for k in range(m):
        for x0, x1 in zip(xs, xs[1:]):
            (a0, a1), (b0, b1) = edge(x0), edge(x1)
            y = lambda a, b, t: a + (b - a) * t / m
            if k == 8 and x0 == .3:                                       # the hole, its sheet curled up beside it
                q = [(x0, y(a0, a1, k), top(x0)), (x1, y(b0, b1, k), top(x1)), (x1, y(b0, b1, k + 1), top(x1)), (x0, y(a0, a1, k + 1), top(x0))]
                M.face([(a, b, c - .16) for a, b, c in q], P["dark"], "flat")
                curl = [(q[0], q[1]), ((x0, q[0][1] - .25, top(x0) + .22), (x1, q[1][1] - .3, top(x1) + .3)), ((x0 + .1, q[0][1] - .3, top(x0) + .5), (x1 - .1, q[1][1] - .2, top(x1) + .62))]
                for (a, b), (c, d) in zip(curl, curl[1:]):
                    under = [(x, y - .015, z - .015) for x, y, z in (c, d, b, a)]
                    M.face([a, b, d, c], P["rust"], "roof"), M.face(under, P["rust2"])
                continue
            M.face([(x0, y(a0, a1, k), top(x0)), (x1, y(b0, b1, k), top(x1)), (x1, y(b0, b1, k + 1), top(x1)), (x0, y(a0, a1, k + 1), top(x0))], P["steel2"], "roof")
        if k:
            (a0, a1), (b0, b1) = edge(xs[0]), edge(xs[-1])
            ya, yb = a0 + (a1 - a0) * k / m, b0 + (b1 - b0) * k / m
            for s, c in ((-1, "steel2"), (1, "steel")):
                q = [(xs[0], ya + s * .045, top(xs[0])), (xs[-1], yb + s * .045, top(xs[-1])), (xs[-1], yb, top(xs[-1]) + .06), (xs[0], ya, top(xs[0]) + .06)]
                M.face(q if s < 0 else q[::-1], P[c], "roof")
    M.face([(*CAN[1], top(CAN[1][0])), (*CAN[2], top(CAN[2][0])), (*CAN[3], top(CAN[3][0]))], P["steel2"], "roof")
    for x, y, a, L in ((-.4, -.3, .5, 1.5), (1.4, .6, 2.2, 1.0), (-1.6, 3.6, 1.2, 1.2)):
        z = top(x) + .06
        tip = (x + math.cos(a) * L, y + math.sin(a) * L)
        M.tube([(x, y, z), (*tip, top(tip[0]) + .1)], .03, P["dead"], 3, r1=.01)
        for k in range(3):
            t, b = .35 + k * .22, a + (-1) ** k * .8
            p = (x + math.cos(a) * L * t, y + math.sin(a) * L * t)
            e = (p[0] + math.cos(b) * .4, p[1] + math.sin(b) * .4)
            M.face([(p[0], p[1] - .02, top(p[0]) + .09), (e[0] + .1, e[1] - .1, top(e[0]) + .07), (e[0] - .06, e[1] + .12, top(e[0]) + .1)], jit(rgb("#4a3a24"), .2), "flat")
    M.mark("canopy")

    # The legs: a V at each end of the island. Struts back to the parapet.
    ix, y0, y1 = ISLE
    for y in (y0 + .5, y1 - .5):
        for x in (ix - 1.35, ix + 1.15):
            s = .13
            a, b = Vector((ix + (.09 if x > ix else -.09), y, G0 + .1)), Vector((x, y, can_z(x)))
            for q in (((-s, -s), (s, -s)), ((s, -s), (s, s)), ((s, s), (-s, s)), ((-s, s), (-s, -s))):
                (px, py), (qx, qy) = q
                M.face([a + Vector((px, py, 0)), a + Vector((qx, qy, 0)), b + Vector((qx, qy, 0)), b + Vector((px, py, 0))], P["ever"])
        M.box(ix - .3, ix + .3, y - .24, y + .24, G0 + .17, G0 + .42, P["walk2"])
    for y in (-1.2, 1.6, 4.4):
        M.tube([(-2.15, y, PAR), (-2.15, y, can_z(-2.15))], .05, P["steel2"], 5)
    M.mark("canopy legs")

    # EVERGREEN along the front edge, tubes over green letters.
    F0 = frame((3.2, 1.5, 0), (0, 1, 0))
    base, h = top(3.2) + .16, .78
    text, gap = "EVERGREEN", .2
    u = -kit.width(text, h, gap) / 2
    M.box(3.1, 3.18, 1.5 + u - .1, 1.5 - u + .1, base - .08, base - .02, P["steel2"], skip="")
    for y in (u + .1, u / 2, 0, -u / 2, -u - .1):
        M.tube([(3.14, 1.5 + y, top(3.14)), (3.14, 1.5 + y, base - .04)], .025, P["steel2"], 4)
        M.tube([(3.12, 1.5 + y, base + .5), (2.5, 1.5 + y, top(2.5))], .018, P["rust2"], 3)
    first = len(M.f)
    write(M, F0, text, u, base, h, P["ever"], .17, 0, centre=False, kind=None, gap=gap, mark=False)
    behind(M, F0, text, u, base, h, P["ever2"], .17, -.05, gap)
    write(M, F0, text, u, base, h, G["neon"], d=.05, centre=False, gap=gap, neon=.03, dead=(1, 7), mark=False)
    M.lettering(first)
    M.mark("EVERGREEN")


def pumps(M):
    ix, y0, y1 = ISLE
    o = rrect(ix - .5, ix + .5, y0, y1, .5, 5)
    M.wall(o, G0, G0 + .17, P["yellow"], jitter=.12)
    M.cap(o, G0 + .17, P["walk"])
    base = G0 + .17

    def pump(y, lean=0.0, wrecked=False):
        sl, cl = math.sin(lean), math.cos(lean)
        T = lambda u, v, d: (ix + d, y + u * cl + v * sl, base + v * cl - u * sl)
        out = [(-.35, 0), (.35, 0), (.35, 1.2), (.3, 1.4), (.16, 1.52), (-.16, 1.52), (-.3, 1.4), (-.35, 1.2)]
        D = .25
        for i, p in enumerate(out):
            q = out[(i + 1) % len(out)]
            if i:
                M.face([T(*p, D), T(*p, -D), T(*q, -D), T(*q, D)][::-1], P["steel"] if 2 <= i <= 6 else P["enamel"], "chrome" if 2 <= i <= 6 else None)
        for s in (1, -1):
            f = lambda u, v, d=0.0, s=s: T(u * s, v, s * (D + d))
            M.face([f(u, v) for u, v in out], P["enamel"])
            if wrecked and s > 0:                                        # its panel off: the works
                lquad(M, f, -.28, .28, .1, .8, .012, P["dark"], "flat")
                for k in range(3):
                    M.tube([f(-.2 + k * .17, .15, .02), f(-.12 + k * .13, .45, .07), f(-.2 + k * .2, .74, .02)], .02, P[("rust", "steel2", "orange")[k]], 3)
            else:
                lquad(M, f, -.29, .29, .08, .8, .012, P["ever"])
                lquad(M, f, -.22, .22, .52, .56, .025, P["orange"], "flat")
                M.face([f(-.13, .2, .025), f(.13, .2, .025), f(0, .46, .025)], P["enamel"], "flat")
            lquad(M, f, -.27, .27, .88, 1.32, .012, P["dark"], "flat")
            on = not wrecked
            for v, t in ((1.12, "1.19"), (.93, "0000")):
                lquad(M, f, -.21, .21, v - .02, v + .13, .025, G["warm"] if on else P["paper"], "glow" if on else "flat")
                for k in range(4 if v < 1 else 0):
                    lquad(M, f, -.17 + k * .095, -.12 + k * .095, v + .015, v + .095, .035, P["black"], "flat")
                if v > 1:
                    write(M, f, t, 0, v + .01, .09, P["black"], .018, .035, mark=True)
        # The globe: a lit disc of milk glass with a fir on it.
        neck = [T(0, 1.5, 0), T(0, 1.6, 0)]
        M.tube(neck, .1, P["steel"], 8, "chrome")
        c, r, n = 1.86, .27, 14
        ring = [(r * math.cos(2 * math.pi * k / n), c + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
        if wrecked:
            for k in range(7, 14):                                       # its lower half, in teeth
                a, b = ring[k], ring[(k + 1) % n]
                M.face([T(*a, .06), T(*b, .06), T((a[0] + b[0]) / 2 * .7, (a[1] + b[1]) / 2 + .1, .06)], P["white"], "flat")
                M.face([T(*b, -.06), T(*a, -.06), T((a[0] + b[0]) / 2 * .7, (a[1] + b[1]) / 2 + .1, -.06)], P["white"], "flat")
        else:
            for s in (1, -1):
                f = lambda u, v, d=0.0, s=s: T(u * s, v, s * (.1 + d))
                M.face([f(u * .9, c + (v - c) * .9) for u, v in ring], G["white"], "glow")
                for k in range(3):
                    M.face([f(-.13 + k * .03, c - .14 + k * .1, .012), f(.13 - k * .03, c - .14 + k * .1, .012), f(0, c + .01 + k * .1, .012)], rgb("#1f8a5a"), "glow")
                for k in range(n):
                    a, b = ring[k], ring[(k + 1) % n]
                    M.face([f(a[0] * .9, c + (a[1] - c) * .9), f(*a, -.05), f(*b, -.05), f(b[0] * .9, c + (b[1] - c) * .9)], mul(G["white"], .8), "glow")
        M.tube([T(*p, 0) for p in ring], .055, P["steel"], 4, "chrome", closed=True)
        return T
    A, B, C = pump(-.15), pump(1.45, .07, True), pump(3.05)
    # Hoses: one hung up, one trailing on the drive, one still in the car.
    for T in (A, B):
        lbox(M, lambda u, v, d, T=T: T(.35 + d, v, u), -.06, .06, .8, 1.05, 0, .06, P["steel2"], skip="k")
    M.tube([A(.35, 1.25, .1), A(.52, 1.15, .1), A(.6, .7, .08), A(.52, .3, .05), A(.44, .5, .02), A(.42, .85, 0)], .025, P["black"], 5)
    M.tube([A(.44, .82, 0), A(.44, 1.02, 0), A(.5, 1.1, .1)], .03, P["steel"], 5, "chrome")
    M.tube([B(-.35, 1.25, -.1), B(-.5, 1.1, -.2), (ix - .55, .85, G0 + .2), (ix - 1.0, .95, G0 + .05), (ix - 1.35, 1.4, G0 + .05), (ix - 1.1, 1.85, G0 + .05)], .025, P["black"], 5)
    M.tube([(ix - 1.1, 1.85, G0 + .06), (ix - 1.02, 2.0, G0 + .08), (ix - 1.1, 2.15, G0 + .05)], .035, P["steel"], 5, "chrome")
    fill = (CAR[0] - .93, CAR[1] + 4.25, G0 + .78)
    M.tube([C(.35, 1.25, .1), C(.42, 1.1, .3), (ix + .62, 3.25, G0 + .5), (ix + .85, 3.1, G0 + .42), (fill[0] - .2, fill[1], fill[2] - .06)], .025, P["black"], 5)
    M.tube([(fill[0] - .24, fill[1], fill[2] - .1), (fill[0] - .1, fill[1], fill[2]), (fill[0] + .05, fill[1], fill[2])], .035, P["steel"], 5, "chrome")
    # A bin, a squeegee bucket, oil in a rack.
    M.lathe((ix, 3.95 - .05, base), [(.17, 0), (.2, .62), (.22, .64), (.2, .7), (.12, .7, P["dark"])], P["steel2"], 9)
    M.lathe((ix + .18, .62, base), [(.12, 0), (.15, .24), (.12, .22, P["glass2"])], P["blue"], 8)
    M.tube([(ix + .18, .62, base + .1), (ix + .3, .72, base + .75)], .014, P["wood"], 3)
    for k in range(6):
        M.lathe((ix - .2 + (k % 2) * .16, .52 + (k // 2) * .16 + .02, base), [(.06, 0), (.06, .2)], P[("orange", "ever", "yellow")[k % 3]], 6)
    M.mark("pumps")


def wagon(M):
    """A 1970s station wagon, nose to -Y, cases on its roof; the driver's door open, the lamp inside still on."""
    cx, y0 = CAR
    W, g = .92, "glow"
    T = lambda l, w, z: (cx + w, y0 + l, G0 + z)
    arch = lambda c, s: [(c + .43 * math.cos(math.pi * k / 7) * s, .33 + .43 * math.sin(math.pi * k / 7)) for k in range(8)]
    belt = lambda l: .80 + .10 * min(1, l / 1.3) if l < 1.3 else .9
    door = (1.5, 2.52)
    lower = [(.02, .36), *arch(.95, -1), *arch(3.85, -1), (4.8, .33), (4.9, .45)]
    upper = [(4.88, .9), (1.3, .9), (.06, .8), (0, .66)]
    for s in (1, -1):
        F = (lambda u, v: T(u, W, v)) if s > 0 else (lambda u, v: T(-u, -W, v))
        up = upper if s < 0 else [(4.88, .9), (door[1], .9), (door[1], .4), (door[0], .4), (door[0], .9), (1.3, .9), (.06, .8), (0, .66)]
        M.poly([[(u * s, v) for u, v in lower + up]], F, P["car"])
        # wood down the side, a chrome line over it
        for a, b in ((1.5, 3.36), (4.33, 4.8)) if s < 0 else ((2.56, 3.36), (4.33, 4.8)):
            q = [(a, .5), (b, .5), (b, .8), (a, .8)]
            for u0, u1, v0, v1, d, c, k in ((a, b, .5, .8, .012, "wood2", None), (a, b, .8, .83, .025, "steel", "chrome"), (a, b, .47, .5, .025, "steel", "chrome")):
                p = [T(u0, s * (W + d), v0), T(u1, s * (W + d), v0), T(u1, s * (W + d), v1), T(u0, s * (W + d), v1)]
                M.face(p if s > 0 else p[::-1], P[c], k)
        # the shoulder up to the glass
        for a, b in ((0.06, 1.3), (1.3, 1.5), (1.5, 2.52), (2.52, 4.88)):
            if s > 0 and a == 1.5:
                continue
            za, zb = belt(a), belt(b)
            p = [T(a, s * W, za), T(b, s * W, zb), T(b, s * (W - .1), zb + .05), T(a, s * (W - .1), za + .05)]
            M.face(p if s > 0 else p[::-1], mul(P["car"], 1.12))
        for c in (.95, 3.85):
            M.face([T(c + .58 * math.cos(2 * math.pi * k / 12), s * (W - .16), max(.04, .33 + .56 * math.sin(2 * math.pi * k / 12))) for k in range(12)][::s], P["dark"], "flat")
            a, b = T(c, s * (W - .15), .31), T(c, s * (W + .015), .31)
            M.tube([a, b], .32, P["tyre"], 11, caps=True)
            M.tube([T(c, s * (W + .0), .31), T(c, s * (W + .035), .31)], .17, P["steel2"], 9, "chrome", caps=True)
    # hood, nose, tail
    V = W - .1
    for (a, za), (b, zb) in (((0.06, .85), (.3, .9)), ((.3, .9), (1.3, .95))):
        for w0, w1, k in ((-V, -.35, 1), (-.35, .35, 1.08), (.35, V, 1)):
            M.face([T(a, w0, za), T(a, w1, za), T(b, w1, zb), T(b, w0, zb)], mul(P["car"], 1.1 * k))
    M.face([T(0, -W, .66), T(0, W, .66), T(.06, W, .8), T(.06, -W, .8)], P["car"])
    M.face([T(.06, -W, .8), T(.06, W, .8), T(.06, V, .85), T(.06, -V, .85)], P["car"])
    M.face([T(.02, -W, .36), T(.02, W, .36), T(0, W, .66), T(0, -W, .66)], P["black"])
    for k in range(3):
        M.box(cx - .52, cx + .52, y0 - .03, y0, G0 + .43 + k * .07, G0 + .46 + k * .07, P["steel"], "chrome", skip="r")
    for s in (-1, 1):
        M.tube([T(.02, s * .72, .55), T(-.05, s * .72, .55)], .12, P["steel"], 9, "chrome")
        c = T(-.05, s * .72, .55)
        M.face([(c[0] + .105 * math.cos(2 * math.pi * k / 9), c[1] - .002, c[2] + .105 * math.sin(2 * math.pi * k / 9)) for k in range(9)], G["warm"] if s > 0 else P["bulb"], g if s > 0 else "flat")
    M.box(cx - .95, cx + .95, y0 - .17, y0 - .03, G0 + .28, G0 + .42, P["steel"], "chrome", skip="")
    M.box(cx - .95, cx + .95, y0 + 4.91, y0 + 5.04, G0 + .3, G0 + .44, P["steel"], "chrome", skip="")
    M.face([T(4.9, W, .45), T(4.9, -W, .45), T(4.88, -W, .9), T(4.88, W, .9)], P["car"])
    M.face([T(4.88, W, .9), T(4.88, -W, .9), T(4.88, -V, .95), T(4.88, V, .95)], P["car"])
    for s in (-1, 1):
        x0, x1 = sorted((cx + s * .66, cx + s * .86))
        M.box(x0, x1, y0 + 4.88, y0 + 4.93, G0 + .5, G0 + .82, G["cola"] if s > 0 else P["red2"], g if s > 0 else None, skip="l")
    M.box(cx - .2, cx + .2, y0 + 4.88, y0 + 4.92, G0 + .52, G0 + .66, P["paper"], skip="l")
    M.box(cx - V + .02, cx + V - .02, y0 + 1.32, y0 + 4.86, G0 + .9, G0 + .945, P["car2"], skip="blrfk")
    # the glasshouse
    zb, zt, wb, wt = .945, 1.44, .82, .68
    gl = mix(P["glass"], P["glass2"], .35)
    for s in (1, -1):
        S = lambda l, t, d=0.0, s=s: T(l, s * (wb + (wt - wb) * t + d), zb + (zt - zb) * t)
        A0, A1, D0, D1 = 1.3, 1.85, 4.84, 4.6
        ls = lambda t: (A0 + (A1 - A0) * t, D0 + (D1 - D0) * t)
        q = [S(2.58 if s > 0 else ls(0)[0], 0), S(ls(0)[1], 0), S(ls(1)[1], 1), S(2.58 if s > 0 else ls(1)[0], 1)]
        M.face(q if s > 0 else q[::-1], gl, "flat")
        for a, b in ((A0, A1), (2.56, 2.56), (3.62, 3.62), (D0 - .08, D1 - .08)):
            q = [S(a, 0, .012), S(a + .08, 0, .012), S(b + .08, 1, .012), S(b, 1, .012)]
            M.face(q if s > 0 else q[::-1], P["car"])
        for t0, t1 in ((0, .09), (.86, 1)):
            for a, b in (((A0, D0),) if s < 0 or t0 else ((2.56, D0),)):
                k0, k1 = (a if a != A0 else ls(t0)[0]), ls(t0)[1]
                q = [S(k0, t0, .02), S(k1, t0, .02), S(ls(t1)[1], t1, .02), S(a if a != A0 else ls(t1)[0], t1, .02)]
                M.face(q if s > 0 else q[::-1], P["car"])
    M.face([T(1.3, -wb, zb), T(1.3, wb, zb), T(1.85, wt, zt), T(1.85, -wt, zt)], gl, "flat")
    M.face([T(1.36, -.5, zb + .06), T(1.36, -.3, zb + .06), T(1.8, .05, zt - .04), T(1.8, -.12, zt - .04)][::1], P["glass2"], "flat")
    M.face([T(4.84, wb, zb), T(4.84, -wb, zb), T(4.6, -wt, zt), T(4.6, wt, zt)], gl, "flat")
    M.box(cx - wt - .03, cx + wt + .03, y0 + 1.8, y0 + 4.66, G0 + zt, G0 + zt + .06, mul(P["car"], 1.05), skip="")
    for w in (-.5, .5):
        M.tube([T(2.2, w, zt + .14), T(4.4, w, zt + .14)], .015, P["steel"], 3, "chrome")
    for l, w, L, D, h, c in ((2.35, -.1, .8, .52, .24, "wood2"), (3.3, .1, .62, .7, .2, "red2"), (4.05, -.1, .3, .6, .28, "blue")):
        M.box(cx + w - D / 2, cx + w + D / 2, y0 + l, y0 + l + L, G0 + zt + .15, G0 + zt + .15 + h, P[c], skip="")
        M.box(cx + w - D / 2 - .012, cx + w + D / 2 + .012, y0 + l + L * .3, y0 + l + L * .3 + .05, G0 + zt + .15, G0 + zt + .162 + h, P["black"], skip="b")
    # inside, by the roof lamp: the bench, the dash and the wheel
    lamp = (2.2, 0, 1.38)
    lit = lambda l, w, z, c: fade(lamp, (l, w, z), .95, c, G["shade"])
    a, b, w0, w1, z0, z1 = 1.42, 2.58, -.6, W - .02, .4, zt
    tan, tan2 = rgb("#c08a48"), rgb("#8a5a2c")
    M.face([T(a, w0, z0), T(a, w1, z0), T(b, w1, z0), T(b, w0, z0)], lit(2, .3, z0, tan2), g)
    for l0, l1 in ((a, 2.0), (2.0, b)):
        M.face([T(l0, w0, z0), T(l1, w0, z0), T(l1, w0, z1), T(l0, w0, z1)], lit((l0 + l1) / 2, w0, .9, tan), g)
    M.face([T(a, w1, z0), T(a, w0, z0), T(a, w0, .95), T(a, w1, .95)], lit(a, 0, .7, tan2), g)
    M.face([T(b, w0, z0), T(b, wt, z0), T(b, wt, z1), T(b, w0, z1)][::1], lit(b, 0, .9, tan), g)
    M.face([T(a, w0, z1 - .01), T(b, w0, z1 - .01), T(b, wt, z1 - .01), T(a + .4, wt, z1 - .01)], rgb("#ffe0a0"), g)
    M.box(cx + w0, cx + .78, y0 + 2.05, y0 + 2.57, G0 + z0, G0 + .68, mul(tan2, .9), g, skip="br", top=tan)
    M.box(cx + w0, cx + .78, y0 + 2.4, y0 + 2.57, G0 + .68, G0 + 1.12, mul(tan2, 1.1), g, skip="br", top=tan)
    c = Vector(T(1.72, .38, .92))
    M.tube([c + Vector((.17 * math.cos(2 * math.pi * k / 9), .06 * math.sin(2 * math.pi * k / 9), .16 * math.sin(2 * math.pi * k / 9))) for k in range(9)], .014, G["tool"], 3, g, closed=True)
    # the door, thrown wide
    an = math.radians(57)
    H_ = lambda s, d, z: T(door[0] + s * math.cos(an) - d * math.sin(an), W + s * math.sin(an) + d * math.cos(an) - .02, z)
    f = lambda x, y, z: H_(y, x, z)
    M.box(-.07, 0, .02, 1.02, .4, .92, P["car"], skip="", frame=f)
    M.box(0, .012, .08, .98, .5, .8, P["wood2"], skip="k", frame=f)
    M.box(-.085, -.07, .06, .98, .46, .86, tan2, skip="f", frame=f)
    M.tube([H_(.04, -.035, .92), H_(.42, -.035, 1.42), H_(.98, -.035, 1.42), H_(1.0, -.035, .92)], .02, P["steel"], 4, "chrome")
    M.face([T(4.12, -W - .012, .7), T(4.12, -W - .012, .86), T(4.38, -W - .012, .86), T(4.38, -W - .012, .7)], P["dark"], "flat")
    # a child's bear, on the ground by the door
    bx, by, bz = 5.95, 1.5, G0 + .02
    fur = rgb("#8a5c34")
    M.lathe((bx, by, bz), [(.09, 0), (.12, .08), (.1, .18), (.05, .22)], fur, 7)
    M.lathe((bx, by, bz + .21), [(.05, 0), (.085, .06), (.07, .14), (.02, .17)], fur, 7)
    for s in (-1, 1):
        M.lathe((bx, by + s * .07, bz + .34), [(.03, 0), (.03, .03), (.01, .05)], fur, 5)
        M.tube([(bx + .05, by + s * .07, bz + .05), (bx + .2, by + s * .1, bz + .05)], .04, fur, 5, caps=True)
    M.mark("station wagon")


def roof(M):
    x0, x1, y0, y1, z = BX0 + .19, BX1 - .17, BY0 + .19, BY1 - .19, H + .02
    nx, ny = 4, 12
    for i in range(nx):
        for j in range(ny):
            a, b = x0 + (x1 - x0) * i / nx, x0 + (x1 - x0) * (i + 1) / nx
            c, d = y0 + (y1 - y0) * j / ny, y0 + (y1 - y0) * (j + 1) / ny
            M.face([(a, c, z), (b, c, z), (b, d, z), (a, d, z)], jit(P["tar"], .14), "ground")
    # HELP, in what was left of the line paint; the can and the roller where they were dropped.
    F = lambda u, v, d=0.0: (-2.45 - v, y0 + .22 + u, z + d)
    write(M, F, "HELP", 0, .4, 1.98, P["chalk"], .28, .03, centre=False)
    u = kit.width("HELP", 1.98)
    M.face([F(u - .35, .1, .03), F(u - .22, -.02, .03), F(u - .1, .45, .03), F(u - .3, .5, .03)], P["chalk"], "flat")
    cx, cy = -2.55, y0 + .3 + u + .35
    M.tube([(cx, cy, z + .12), (cx + .02, cy + .28, z + .12)], .12, P["steel2"], 8, caps=True)
    M.face([(cx - .2, cy - .5, z + .03), (cx + .18, cy - .42, z + .03), (cx + .2, cy, z + .03), (cx - .12, cy + .02, z + .03)], P["chalk"], "flat")
    M.tube([(cx - .7, cy - .1, z + .05), (cx - 1.5, cy + .25, z + .05)], .018, P["wood"], 4)
    M.tube([(cx - .7, cy - .22, z + .06), (cx - .7, cy + .05, z + .06)], .05, P["chalk"], 6, caps=True)
    # Over the office: the cooler, a skylight, vents, an aerial.
    a0, a1, b0, b1 = -5.2, -4.0, .1, 1.4
    M.box(a0, a1, b0, b1, z + .1, z + .95, P["enamel2"], skip="b")
    for k in range(5):
        M.box(a1, a1 + .025, b0 + .1, b1 - .1, z + .22 + k * .13, z + .28 + k * .13, mul(P["enamel2"], .55), skip="kblr")
    M.lathe(((a0 + a1) / 2, (b0 + b1) / 2, z + .955), [(.46, 0), (.46, .06), (.4, .06), (.38, .03, P["black"])], P["steel2"], 12)
    M.tube([(a1 + .02, .8, z + .3), (-3.5, .8, z + .3), (-3.5, 1.5, z + .1)], .06, P["steel"], 6, "chrome")
    M.box(-4.6, -3.3, 2.5, 3.9, z, z + .3, P["steel2"], skip="b")
    for i in range(2):
        s0, s1 = 2.55 + i * .68, 3.17 + i * .68
        M.face([(-4.55, s0, z + .31), (-3.35, s0, z + .31), (-3.35, s1, z + .31), (-4.55, s1, z + .31)], mul(G["room"], .8 if i else .55), "glow")
    for x, y, r in ((-3.0, -1.3, .16), (-5.2, 4.5, .2)):
        M.lathe((x, y, z), [(r * .6, 0), (r * .6, .35), (r * 1.3, .4), (r * 1.4, .55), (r * .5, .72)], P["steel2"], 9, "chrome")
    M.tube([(-5.4, 2.4, z), (-5.4, 2.4, z + 2.4)], .022, P["steel2"], 4, "wire")
    for k in range(4):
        M.tube([(-5.4, 2.4 - .5 + k * .06, z + 2.3 - k * .18), (-5.4, 2.4 + .5 - k * .06, z + 2.3 - k * .18)], .01, P["steel2"], 3, "wire")
    M.mark("roof")
    # A ladder up the end wall.
    for u in (1.0, 1.45):
        M.tube([SIDE_L(u, G0, .42), SIDE_L(u, PAR + .55, .1)], .025, P["wood2"], 4)
    for k in range(12):
        t = (k + .6) / 12
        v, d = G0 + (PAR + .55 - G0) * t, .42 - .32 * t
        M.tube([SIDE_L(1.0, v, d), SIDE_L(1.45, v, d)], .016, P["wood2"], 3)
    M.mark("ladder")


def yard(M):
    """The side by the ice, and round the back."""
    F = SIDE_R
    # the washroom door, its key gone
    B = BACK
    for u, t in ((1.2, "MEN"), (2.9, "WOMEN")):
        lbox(M, B, u - .5, u + .5, G0, 2.35, 0, .05, P["ever2"])
        lbox(M, B, u - .42, u + .42, G0 + .08, 2.27, .05, .08, P["ever"])
        lquad(M, B, u - .3, u + .3, 1.62, 1.86, .09, P["paper"], "flat")
        write(M, B, t, u, 1.68, .12, P["black"], .02, .105)
        lbox(M, B, u + .28, u + .34, 1.1, 1.25, .08, .13, P["steel"], "chrome")
    lbox(M, B, 1.95, 2.15, 2.6, 2.68, 0, .22, P["black"])
    M.lathe(B(2.05, 2.44, .13), [(.03, 0), (.06, .05), (.06, .15)], G["amber"], 6, "glow")
    for u in (5.2, 8.2, 11.0):                                            # high windows, wired glass
        lbox(M, B, u - .55, u + .55, 2.5, 3.1, 0, .05, P["steel2"])
        lquad(M, B, u - .48, u + .48, 2.57, 3.03, .062, P["glass"], "flat")
        for k in range(4):
            M.tube([B(u - .36 + k * .24, 2.55, .085), B(u - .36 + k * .24, 3.05, .085)], .012, P["rust2"], 3)
    M.tube([B(13.9, H, .09), B(13.9, .4, .09), B(13.9, .25, .22)], .055, P["rust"], 6)
    lbox(M, B, 6.4, 6.85, 1.2, 1.85, 0, .16, P["steel2"])
    M.tube([B(6.62, 1.85, .07), B(6.62, H + .1, .07)], .03, P["steel2"], 5)
    for u in (9.4, 9.75, 10.1):                                           # the tanks' vent pipes
        M.tube([B(u, G0, .2), B(u, 4.9, .2), B(u, 5.02, .32)], .035, P["steel2"], 5)
    M.mark("back wall")

    # The propane cage against the wall.
    y = BY1 + .1
    x0, x1 = -5.75, -4.7                                                  # under the wall's far end
    zt = G0 + 1.65
    for x in (x0, x1):
        for yy in (y + 1.0, y + 1.9):
            M.box(x - .03, x + .03, yy - .03, yy + .03, G0, zt, P["steel2"], skip="b")
    M.box(x0 - .05, x1 + .05, y + .95, y + 1.95, zt, zt + .05, P["steel2"], skip="")
    M.box(x0, x1, y + 1.0, y + 1.9, G0 + .8, G0 + .84, P["steel2"], skip="")
    for k in range(6):
        t = k / 5
        M.tube([(x1, y + 1.0 + .9 * t, G0), (x1, y + 1.0 + .9 * t, zt)], .01, P["steel2"], 3, "wire")
    for lv in (G0, G0 + .84):
        for i in range(2):
            for j in range(2):
                M.lathe((x0 + .28 + i * .5, y + 1.24 + j * .44, lv), [(.15, 0), (.18, .1), (.18, .4), (.08, .52), (.08, .6)], jit(P["enamel"], .1), 7)
    f = frame((x1, y + 1.45, 0), (0, 1, 0))
    lquad(M, f, -.42, .42, zt - .32, zt - .05, .03, P["red2"], "flat")
    write(M, f, "PROPANE", 0, zt - .26, .13, P["white"], .022, .045)
    # Tyres, stacked and spilt; drums; bags; crates.
    for x, yy, n in ((-3.6, 8.8, 5), (-2.75, 9.05, 3), (-4.5, 8.9, 4)):
        for k in range(n):
            tyre(M, (x + R.uniform(-.05, .05), yy + R.uniform(-.05, .05), G0 + .1 + k * .2), (R.uniform(-.05, .05), R.uniform(-.05, .05), 1), .34, .2, 9, jit(P["tyre"], .2))
    tyre(M, (-2.0, 8.75, G0 + .31), (.35, 1, .22), .34, .2, 9, P["tyre"])
    tyre(M, (-1.0, 9.0, G0 + .1), (0, .05, 1), .34, .2, 9, P["tyre"])
    tyre(M, (-1.45, -9.1, G0 + .31), (.1, 1, -.25), .34, .2, 9, P["tyre"])
    for x, yy, c in ((-1.2, 6.3 - .1, "ever"), (-1.75, 5.85, "rust"), (-1.1, 5.72, "orange")):
        M.lathe((x + .9, yy, G0), [(.29, 0), (.29, .3), (.31, .32), (.29, .34), (.29, .6), (.31, .62), (.29, .64), (.29, .9), (.26, .9), (.26, .87, mul(P[c], .5))], P[c], 10)
    bag(M, -5.7, 8.9, .42, G0), bag(M, -5.5, 8.15, .36, G0, "bag2")
    crate(M, .55, 5.75, G0, .3, "blue"), crate(M, .56, 5.77, G0 + .33, .1, "red")
    # A fence along the back, one bay of it down.
    X, ys = -6.25, (5.5, 6.85, 8.2, 9.55)
    for yy in ys:
        M.tube([(X, yy, G0), (X, yy, 2.2)], .035, P["steel2"], 5)
    for a, b in zip(ys, ys[1:]):
        for v in (.3, 2.1) if a != 6.85 else (.3,):
            M.tube([(X, a, v), (X, b, v)], .018, P["steel2"], 3, "wire")
        if a != 6.85:
            for k in range(8):
                t = (b - a) * k / 8
                w = (b - a) / 8
                M.tube([(X, a + t, .3), (X, min(b, a + t + w * 2.5), 1.2), (X, a + t, 2.1)], .007, P["steel2"], 3, "wire")
    M.mark("yard")


def forecourt(M):
    """In front of the bays and the office: a tool chest and its tools, cones, a board, firewood."""
    x, y, z = -1.15, -5.1, G0 + .03
    M.box(x - .28, x + .28, y - .42, y + .42, z + .12, z + .95, P["red"], skip="", top=mul(P["red"], 1.2))
    f = frame((x + .28, y, z), (0, 1, 0))
    for k in range(5):
        out = .16 if k == 3 else .015
        lbox(M, f, -.38, .38, .17 + k * .155, .3 + k * .155, 0, out, mul(P["red"], 1.15))
        lbox(M, f, -.2, .2, .245 + k * .155, .265 + k * .155, out, out + .02, P["steel"], "chrome")
    for a in (-.32, .32):
        for b in (-.2, .2):
            M.tube([(x + b, y + a - .03, z + .06), (x + b, y + a + .03, z + .06)], .06, P["black"], 6, caps=True)
    for a, b, an, L in ((.55, .5, .4, .3), (.8, .1, 2.0, .24), (.65, -.5, 1.1, .34), (1.1, .35, 2.7, .28), (.45, -.15, -.5, .2)):
        ca, sa = math.cos(an), math.sin(an)
        g = lambda u, v, w, px=x + a, py=y + b, ca=ca, sa=sa: (px + u * ca - v * sa, py + u * sa + v * ca, z + w)
        M.box(-L / 2, L / 2, -.02, .02, .0, .03, P["steel"], "chrome", frame=g)
        M.box(L / 2 - .02, L / 2 + .06, -.05, .05, .0, .035, P["steel"], "chrome", frame=g)
    for cx, cy, tip in ((.1, -8.5, None), (1.5, -3.6, None), (3.3, -7.9, 1.0)):
        if tip is None:
            M.box(cx - .19, cx + .19, cy - .19, cy + .19, G0 + .03, G0 + .07, P["orange"], skip="b")
            M.lathe((cx, cy, G0 + .07), [(.15, 0), (.115, .2, P["white"]), (.08, .36), (.03, .6)], P["orange"], 9)
        else:                                                            # knocked over
            d = Vector((math.cos(tip), math.sin(tip), 0))
            c = Vector((cx, cy, G0 + .17))
            M.tube([c, c + d * .2], .15, P["orange"], 9, r1=.115)
            M.tube([c + d * .2, c + d * .36 - Vector((0, 0, .03))], .115, P["white"], 9, r1=.08)
            M.tube([c + d * .36 - Vector((0, 0, .03)), c + d * .6 - Vector((0, 0, .1))], .08, P["orange"], 9, r1=.03, caps=True)
            M.tube([c - d * .04, c], .21, P["orange"], 4, caps=True)
    # A sandwich board.
    bx, by = 1.0, -4.0
    for s in (1, -1):
        b = frame((bx + s * .28, by, G0 + .02), (0, s, 0), (-s * .25, 0, 1))
        lbox(M, b, -.36, .36, .06, 1.1, -.03, 0, P["ever"], skip="")
        lquad(M, b, -.31, .31, .3, 1.05, .012, P["paper"], "flat")
        write(M, b, "FULL", 0, .82, .15, P["black"], .034, .026)
        write(M, b, "SERVICE", 0, .6, .12, P["red2"], .026, .026)
        write(M, b, "24 HRS", 0, .38, .13, P["black"], .028, .026)
    # Firewood, stacked under the window.
    n = 0
    for row in range(4):
        for k in range(9 - row % 2):
            if row == 3 and k > 4:
                continue
            py, pz = 3.0 + .09 + k * .185 + (row % 2) * .09, G0 + .1 + row * .16
            L = R.uniform(.4, .48)
            M.tube([(BX1 + .03, py, pz), (BX1 + .03 + L, py, pz)], .092, jit(P["dead"], .2), 6)
            e = [(BX1 + .031 + L, py + .092 * math.cos(math.pi * (q + .5) / 3), pz + .092 * math.sin(math.pi * (q + .5) / 3)) for q in range(6)]
            M.face(e, jit(P["ply"], .15))
    # Where somebody left in a hurry.
    for dy in (0, 1.45):
        strip(M, [(-.3, -8.4 + dy * .55), (1.3, -8.1 + dy * .7), (3.2, -8.0 + dy), (4.9, -8.2 + dy), (6.3, -8.6 + dy)], [.1, .2, .22, .2, .14], G0 + .035, mul(P["asphalt2"], .5))
    M.mark("forecourt")


def telephone(M):
    """The payphone by the road, off its hook. An air line."""
    x, y = 2.6, 7.6
    M.box(x - .1, x + .1, y - .1, y + .1, G0, 1.0, P["steel2"])
    F = frame((x + .1, y, 0), (0, 1, 0))
    M.box(x - .12, x + .1, y - .38, y + .38, .98, 2.15, P["blue"], skip="")
    for s in (-1, 1):                                                     # its hood
        ya, yb = sorted((y + s * .38, y + s * .43))
        M.face([F(s * .43, 1.0, .12), F(s * .43, 1.0, .3), F(s * .43, 2.25, .5), F(s * .43, 2.25, -.22), F(s * .43, 1.0, -.22)][::-s], P["blue"])
        M.face([F(s * .38, 1.0, 0), F(s * .38, 1.0, .3), F(s * .38, 2.25, .5), F(s * .38, 2.25, 0)][::s], mul(P["blue"], .7))
        M.box(x + .1, x + .4, ya, yb, 1.0, 1.02, P["blue"])
    M.box(x - .12, x + .6, y - .45, y + .45, 2.2, 2.42, P["blue"], skip="")
    lquad(M, F, -.4, .4, 2.23, 2.39, .515, G["cooler"], "glow")
    write(M, F, "PHONE", 0, 2.255, .11, P["blue"], .024, .53)
    lbox(M, F, -.17, .13, 1.25, 1.85, 0, .14, P["black"])
    lquad(M, F, -.12, .08, 1.4, 1.6, .152, P["steel"], "chrome")
    for i in range(3):
        for k in range(3):
            lquad(M, F, -.1 + i * .06, -.065 + i * .06, 1.42 + k * .058, 1.455 + k * .058, .165, P["black"], "flat")
    lbox(M, F, -.12, .08, 1.68, 1.78, .14, .16, P["glass2"], "flat")
    M.tube([F(-.14, 1.4, .1), F(-.26, 1.1, .22), F(-.24, .8, .26), F(-.2, .72, .26)], .012, P["steel"], 4, "chrome")
    M.tube([F(-.2, .74, .26), F(-.17, .68, .27), F(-.17, .52, .27), F(-.2, .46, .26)], .032, P["black"], 5, caps=True)
    x, y = 4.7, 6.0
    M.box(x - .16, x + .16, y - .16, y + .16, G0, G0 + 1.15, P["red"], skip="b", top=P["steel"])
    write(M, frame((x + .16, y, 0), (0, 1, 0)), "AIR", 0, G0 + .75, .15, P["white"], .032, .02)
    ring = [(x + .18, y + .14 * math.cos(a) , G0 + .42 + .16 * math.sin(a)) for a in (k * math.pi / 4 for k in range(8))]
    M.tube(ring, .022, P["black"], 4, closed=True)
    M.mark("telephone, air")


def pole_sign(M):
    x, y = SIGN
    for dy in (-.75, .75):
        M.tube([(x, y + dy, G0), (x, y + dy, 6.6)], .085, P["steel2"], 7)
        M.lathe((x, y + dy, G0), [(.24, 0), (.22, .16), (.1, .2)], P["walk2"], 8)
    F, K = frame((x, y, 0), (0, 1, 0)), frame((x, y, 0), (0, -1, 0))
    lbox(M, F, -1.24, 1.24, 2.6, 4.02, -.15, .15, P["steel2"], "chrome", skip="")
    board = rrect(-1.24, 1.24, 4.2, 5.95, .4, 4)
    for f, s in ((F, 1), (K, -1)):
        lquad(M, f, -1.15, 1.15, 2.69, 3.93, .17, G["panel"], "glow")
        for v in (3.05, 3.36):
            lquad(M, f, -1.15, 1.15, v - .01, v + .01, .185, mul(P["steel2"], .6), "flat")
        write(M, f, "REG 1.19", 0, 3.5, .34, P["black"], .065, .19, gap=.26)
        write(M, f, "NO ATTENDANT", 0, 3.13, .16, P["red2"], .034, .19, gap=.26)
        write(M, f, "LOCK YOUR DOORS", 0, 2.79, .15, P["black"], .03, .19, gap=.24)
        M.face([f(u, v, .2) for u, v in board], P["ever"])
        for a, b in zip(board, board[1:] + board[:1]):
            if s > 0:
                M.face([F(*a, -.2), F(*b, -.2), F(*b, .2), F(*a, .2)], P["steel"], "chrome")
        edge = push(board, -.09)
        M.tube([f(u, v, .235) for u, v in edge], .024, G["neon"], 4, "glow", closed=True)
        write(M, f, "GAS", 0, 4.62, .92, G["warm"], d=.27, neon=.045)
        # The fir: three boughs in green tin, outlined in neon.
        tree = [(-1.05, 6.35), (-.42, 7.2), (-.76, 7.2), (-.24, 8.0), (-.5, 8.0), (0, 9.05), (.5, 8.0), (.24, 8.0), (.76, 7.2), (.42, 7.2), (1.05, 6.35)]
        M.poly([tree], lambda u, v, f=f: f(u, v, .06), P["ever"])
        for a, b in zip(tree, tree[1:] + tree[:1]):
            if s > 0:
                M.face([F(*b, -.06), F(*a, -.06), F(*a, .06), F(*b, .06)][::-1], P["steel2"])
        inner = [(-.86, 6.45), (-.24, 7.28), (-.57, 7.28), (-.08, 8.08), (-.33, 8.08), (0, 8.8), (.33, 8.08), (.08, 8.08), (.57, 7.28), (.24, 7.28), (.86, 6.45)]
        M.tube([f(u, v, .1) for u, v in inner[:6]], .03, G["neon"], 4, "glow")
        M.tube([f(u, v, .1) for u, v in inner[5:]], .03, G["neon"], 4, "glow")
        M.tube([f(u, v, .1) for u, v in (inner[-1], inner[0])], .03, P["deadtube"], 4)
    M.box(x - .06, x + .06, y - .14, y + .14, 5.95, 6.35, P["wood2"], skip="tb")
    M.mark("pole sign")


def dressing(M):
    for c in ((3.14, -1.0, can_z(3.14) + 1.42, .3), (3.3, 5.0, can_z(3.3) + .52, 2.6), (-2.0, -6.0, PAR + .06, -.6)):
        crow(M, *c)
    # paper, glass under the smashed globe, weeds in the joints
    for _ in range(9):
        x, y, a, s = R.uniform(-.4, 6.2), R.choice((R.uniform(-9.3, -3.6), R.uniform(5.9, 9.3))), R.uniform(0, 6.3), R.uniform(.1, .17)
        M.face([(x + math.cos(a + k * 1.571) * s, y + math.sin(a + k * 1.571) * s * .8, G0 + .09 + .03 * (k % 2)) for k in range(4)], jit(P["paper"], .15), "flat")
    for _ in range(12):
        x, y, a, s = R.uniform(2.75, 3.4), R.uniform(1.0, 2.1), R.uniform(0, 6.3), R.uniform(.04, .09)
        M.face([(x + math.cos(a + k * 2.1) * s, y + math.sin(a + k * 2.1) * s, G0 + (.19 if x < 2.85 else .03)) for k in range(3)], P["white"], "flat")
    spots = [(R.uniform(6.08, 6.3), R.uniform(-4.4, 1.8), .16) for _ in range(13)]
    spots += [(R.uniform(-6.3, 6.3), R.choice((-9.5, 9.5)), 0) for _ in range(12)]
    spots += [(BX0 - .15, R.uniform(-8.6, 1.0), 0) for _ in range(8)] + [(SIGN[0] + R.uniform(-.4, .4), SIGN[1] + R.uniform(-1.0, 1.0), 0) for _ in range(6)]
    spots += [(R.uniform(-5.6, -2.2), BY0 - .15, 0) for _ in range(4)]
    for x, y, up in spots:
        for _ in range(R.randint(4, 5)):
            a, h, l_ = R.uniform(0, 6.28), R.uniform(.16, .48), R.uniform(.05, .2)
            c = jit(mix(P["weed2"], P["dead"], R.random()), .2)
            bx, by = x + math.cos(a) * .04, y + math.sin(a) * .04
            tip = (max(-6.43, min(6.43, bx + math.cos(a) * l_)), max(-9.65, min(9.65, by + math.sin(a) * l_)), G0 + up + h)
            b = [(bx + math.cos(a + k * 2.094) * .024, by + math.sin(a + k * 2.094) * .024, G0 + up) for k in range(3)]
            for k in range(3):
                M.face([b[k], b[(k + 1) % 3], tip], c, "flat")
    M.mark("dressing")


def shadow_mesh():
    """The shadow-casting stand-in: plain solids a little inside what they stand for."""
    S = Mesh()
    c = (1, 1, 1)
    i = .08
    S.box(BX0 + i, BX1 - i, BY0 + i, BY1 - i, 0, PAR - .05, c)
    e = push(CAN, -.06)
    S.face([(x, y, can_z(x) + .06) for x, y in e][::-1], c)
    S.face([(x, y, can_z(x) + .4) for x, y in e], c)
    for k in range(5):
        a, b = e[k], e[(k + 1) % 5]
        S.face([(*a, can_z(a[0]) + .06), (*b, can_z(b[0]) + .06), (*b, can_z(b[0]) + .4), (*a, can_z(a[0]) + .4)], c)
    ix, y0, y1 = ISLE
    for y in (y0 + .5, y1 - .5):
        for x in (ix - 1.35, ix + 1.15):
            S.tube([(ix, y, G0), (x, y, can_z(x) + .1)], .1, c, 4)
    for y in (-.15, 1.45, 3.05):
        S.box(ix - .2, ix + .2, y - .3, y + .3, 0, 1.75, c)
        if y != 1.45:
            S.tube([(ix - .06, y, G0 + 2.03), (ix + .06, y, G0 + 2.03)], .23, c, 8, caps=True)
    cx, n = CAR
    S.box(cx - .85, cx + .85, n + .05, n + 4.85, .3, G0 + .85, c, skip="")
    S.box(cx - .68, cx + .68, n + 1.7, n + 4.6, G0 + .85, G0 + 1.42, c)
    S.box(cx - .4, cx + .4, n + 2.4, n + 4.3, G0 + 1.42, G0 + 1.75, c)
    F0 = frame((3.2, 1.5, 0), (0, 1, 0))
    b, h = can_z(3.2) + .62, .78
    u = -kit.width("EVERGREEN", h, .2) / 2
    write(S, F0, "EVERGREEN", u, b, h, c, .14, 0, centre=False, kind=None, gap=.2, mark=False)
    behind(S, F0, "EVERGREEN", u, b, h, c, .14, -.05, .2)
    x, y = SIGN
    for dy in (-.75, .75):
        S.box(x - .06, x + .06, y + dy - .06, y + dy + .06, 0, 6, c)
    S.box(x - .1, x + .1, y - 1.18, y + 1.18, 2.66, 3.96, c, skip="")
    S.box(x - .14, x + .14, y - 1.18, y + 1.18, 4.26, 5.9, c, skip="")
    for v, w, t in ((6.4, .98, 7.25), (7.22, .7, 8.05), (8.02, .46, 8.95)):
        for s in (1, -1):
            S.face([(x + s * .03, y - w, v), (x + s * .03, y + w, v), (x + s * .03, y, t + .5 * (t < 8.5))][::s], c)
    S.box(-5.1, -4.1, .2, 1.3, H, H + .95, c)
    S.box(BX1, BX1 + .65, BY0 + 7.4, BY0 + 8.1, 0, 1.85, c)
    S.box(2.5, 3.1, 7.2, 8.0, 1.0, 2.38, c, skip="")
    for x, y, h in ((-3.6, 8.8, 1.1), (-2.75, 9.05, .7), (-4.5, 8.9, .9)):
        S.lathe((x, y, 0), [(.3, 0), (.3, h)], c, 7)
    return S


# What the lit things throw on what's near them: (where, colour, strength, reach).
LAMPS = [((2.9, 1.4, 4.9), (.75, .95, 1.0), .9, 5.0), ((.75, .2, 4.6), (.75, .95, 1.0), .9, 4.8), ((-.9, 3.4, 4.3), (.75, .95, 1.0), .7, 4.2),
         ((-1.2, 3.2, 1.9), (1.0, .8, .4), .9, 2.4), ((-1.6, -6.9, 1.0), (1.0, .55, .2), 1.3, 2.4), ((-.7, -1.15, 1.4), (1.0, .25, .2), 1.0, 1.6),
         ((5.6, 8.35, 5.2), (.4, 1.0, .6), .7, 3.0), ((5.9, 8.35, 2.6), (1.0, .85, .55), .6, 2.6), ((5.9, .9, 1.1), (1.0, .7, .3), 1.0, 1.4),
         ((5.3, -2.3, .6), (1.0, .85, .5), 1.2, 2.0), ((BX0 - .4, 3.35, 2.4), (1.0, .6, .2), 1.5, 1.9), ((3.1, 7.6, 2.1), (.6, .9, 1.0), .7, 1.6)]


def build(blend=None, glb=None):
    parts = [lot, walls, office, canopy, pumps, wagon, roof, yard, forecourt, telephone, pole_sign, dressing]
    kit.build("gas-station", BUDGET, parts, shadow_mesh, LAMPS, blend, glb)


if __name__ == "__main__" and bpy.app.background:
    kit.cli(__file__, "gas-station", build)
