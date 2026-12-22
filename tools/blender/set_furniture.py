"""Midnight Shift: what the interior packs share (make_set_home, make_set_shops, make_set_halls), over set_kit.Set.
Each draws standing on y 0, its front +z, in metres."""
import math

from set_kit import P, R, C, G, glow, jit, mix, mul  # noqa: F401

TAU = math.tau
CLOTHES = ("#6e3548", "#2b3a58", "#b7a888", "#552a2a", "#3a5648", "#7a6b88", "#2b2a2c", "#a85a3a")


def feet(s, w, d, h=.08, col="walnut2", r=.035):
    for x in (-1, 1):
        for z in (-1, 1):
            s.cyl(r * .7, r, h, (x * (w / 2 - r * 1.5), 0, z * (d / 2 - r * 1.5)), col, 5, caps="")


def fronts(s, w, y0, y1, z, rows, cols, col, knob="brass", t=.022, gap=.018, open_=None, x0=0.0):
    """Drawer or door fronts on a face at z: raised, a pull on each. open_: (row, col, out) stands open that far."""
    c = C(col)
    cw, rh = w / cols, (y1 - y0) / rows
    for r in range(rows):
        for k in range(cols):
            x, y = x0 - w / 2 + cw * (k + .5), y0 + rh * r + gap / 2
            out = open_[2] if open_ and open_[:2] == (r, k) else 0
            h, ww = rh - gap, cw - gap
            if out:
                s.box(ww, h, out + t, (x, y, z + (out + t) / 2), jit(mul(c, 1.05), .05), skip="bkt")
                s.face([(x - ww / 2, y + h, z + out), (x + ww / 2, y + h, z + out), (x + ww / 2, y + h, z + out + t), (x - ww / 2, y + h, z + out + t)][::-1], mul(c, 1.2))
                s.face([(x - ww / 2, y + h * .75, z), (x - ww / 2, y + h * .75, z + out), (x + ww / 2, y + h * .75, z + out), (x + ww / 2, y + h * .75, z)], "#14100c", "flat")
                s.soft(ww * .5, .05, out * .6, (x - ww * .1, y + h * .75, z + out / 2), "linen", .02)
            else:
                s.box(ww, h, t, (x, y, z + t / 2), jit(mul(c, 1.05), .05), skip="bk")
            if knob:
                s.box(min(.12, ww * .3), .022, .025, (x, y + h * .5, z + out + t + .012), knob, skip="k")


def doors(s, w, y0, y1, z, n, col, knob="brass", ajar=None, t=.025, x0=0.0):
    """Cupboard doors, panelled; ajar: (which, degrees)."""
    c, dw = C(col), w / n
    for k in range(n):
        side = -1 if k < n / 2 else 1                                     # hinged at its outer edge
        x = x0 - w / 2 + dw * (k + .5)
        a = ajar[1] if ajar and ajar[0] == k else 0
        with s.at(x + side * dw / 2, y0, z, ry=side * a):
            with s.at(-side * dw / 2, 0, 0):
                h = y1 - y0
                s.box(dw - .014, h, t, (0, 0, t / 2), jit(c, .04), skip="b" if a else "bk")
                s.panel(dw * .66, h * .82, (0, h / 2, t + .003), mul(c, .66))
                s.panel(dw * .54, h * .74, (0, h / 2 - .006, t + .009), mul(c, 1.1))
                if knob:
                    s.box(.022, .07, .025, (-side * dw * .4, h * .5, t + .012), knob, skip="k")
        if a:
            s.panel(dw * .92, (y1 - y0) * .96, (x, (y0 + y1) / 2, z + .004), "#0f0c0a")


def turned(s, x, z, h, r=.03, col="walnut", y=0):
    s.lathe((x, y, z), [(r * .6, 0), (r, h * .06), (r * .6, h * .14), (r * 1.05, h * .45), (r * .7, h * .62), (r * 1.15, h * .68), (r * .9, h * .72), (r * 1.1, h)], col, 6, top=False)


def table(s, w, d, h, col, leg="turned", t=.045, apron=.08, over=.04):
    c = C(col)
    s.box(w, t * .6, d, (0, h - t * .6, 0), mul(c, 1.08), skip="b")
    s.box(w - .03, t * .4, d - .03, (0, h - t, 0), mul(c, .8), skip="t")
    s.box(w - over * 3, apron, d - over * 3, (0, h - t - apron, 0), mul(c, .82), skip="bt")
    for x in (-1, 1):
        for z in (-1, 1):
            px, pz = x * (w / 2 - over * 2), z * (d / 2 - over * 2)
            if leg == "turned":
                turned(s, px, pz, h - t - .02, .034, mul(c, .8))
            else:
                s.box(.06, h - t, .06, (px, 0, pz), mul(c, .8), skip="bt", taper=1.2)


def lampshade(s, at, r0, r1, h, col="#d8c79a", lit=False, n=9):
    """A cloth shade, open at top and bottom."""
    c = C(col)
    with s.at(*at):
        A = lambda k, r, y: (math.sin(TAU * k / n) * r, y, math.cos(TAU * k / n) * r)
        for k in range(n):
            q = [A(k, r0, 0), A(k + 1, r0, 0), A(k + 1, r1, h), A(k, r1, h)]
            s.face(q, glow("lamp", .8 if k % 2 else .72) if lit else jit(c, .05), "glow" if lit else None)
            s.face([A(k, r0 * .97, 0), A(k, r1 * .96, h), A(k + 1, r1 * .96, h), A(k + 1, r0 * .97, 0)], glow("lamp", 1.0) if lit else mul(c, .6), "glow" if lit else None)
        s.tube([A(k, r0, .0) for k in range(n)], .007, mul(c, .6), 3, closed=True)
        s.ball(.03, (0, h * .4, 0), G["white"] if lit else "white2", n=5, m=3, kind="glow" if lit else None)


def table_lamp(s, at, k=1.0, col="brass", shade="#d8c79a", lit=False):
    with s.at(*at, s=k):
        s.lathe((0, 0, 0), [(.075, 0), (.075, .02), (.03, .04), (.06, .1), (.065, .16), (.02, .23), (.014, .32)], col, 8, top=False)
        lampshade(s, (0, .28, 0), .16, .09, .19, shade, lit)


def cushions(s, w, d, y, z, n, col, b=.06, h=.16):
    cw = w / n
    for k in range(n):
        s.soft(cw - .015, h * R.uniform(.92, 1.05), d, (-w / 2 + cw * (k + .5), y, z), jit(C(col), .06), b, puff=.025, rot=(0, R.uniform(-1.5, 1.5), 0))


def sofa(s, w, d, col, h=.86, arms=.2, n=3, worn=True, seat=.44):
    c = C(col)
    feet(s, w, d, .1)
    s.soft(w - .02, seat - .22, d - .04, (0, .09, 0), mul(c, .82), .04)
    with s.at(0, .3, -d / 2 + .14, rx=-7):
        s.soft(w - .02, h - .32, .22, (0, 0, 0), c, .08, puff=.0)
    cw = (w - arms * 2) / n
    for k in range(n):
        x = -w / 2 + arms + cw * (k + .5)
        s.soft(cw - .02, .17, d - .3, (x, seat - .16, .1), jit(mul(c, 1.07), .05), .05, puff=.03)
        s.soft(cw - .03, .36, .16, (x, seat, -d / 2 + .3), jit(mul(c, 1.03), .05), .06, rot=(-12, 0, 0))
    for q in (-1, 1):
        s.soft(arms, .52, d - .06, (q * (w / 2 - arms / 2), .1, .02), mul(c, .92), .08, puff=.02)
    if worn:                                                              # stuffing out of one arm
        s.splat(.06, .08, (w / 2 - arms / 2, .665, d * .22), "linen", 7, .4)


def armchair(s, w, d, col, h=.95, legs=True):
    c = C(col)
    if legs:
        feet(s, w - .06, d - .08, .1)
    s.soft(w - .02, .24, d - .06, (0, .09, 0), mul(c, .82), .04)
    s.soft(w - .34, .17, d - .22, (0, .3, .08), mul(c, 1.08), .05, puff=.03)
    with s.at(0, .3, -d / 2 + .13, rx=-8):
        s.soft(w - .1, h - .33, .2, (0, 0, 0), c, .09)
        s.soft(w - .36, h - .56, .07, (0, .14, .1), mul(c, 1.06), .05)
    for q in (-1, 1):
        s.soft(.17, .5, d - .1, (q * (w / 2 - .085), .1, .02), mul(c, .92), .07, puff=.02)
        s.cyl(.05, .05, .01, (q * (w / 2 - .085), .54, d / 2 - .035), mul(c, 1.15), 7, rot=(90, 0, 0))


def pillow(s, x, y, z, w=.5, d=.34, col="linen", ry=0, rx=0):
    s.soft(w, .1, d, (x, y, z), col, .07, rot=(rx, ry, 0), puff=.05)


def bed(s, w, l, cover, wood, head=1.0, posts=False, slept=True, foot=.5, sheet="linen"):
    """Its head to the back (-z)."""
    c, k = C(wood), C(cover)
    z0, z1 = -l / 2, l / 2
    for q in (-1, 1):
        s.box(.045, .16, l - .1, (q * (w / 2 - .02), .22, 0), mul(c, .9), skip="b")
        for z, h in ((z0 + .035, head * (1.1 if posts else .94)), (z1 - .035, foot)):
            if posts:
                turned(s, q * (w / 2 - .03), z, h, .042, c)
                s.ball(.05, (q * (w / 2 - .03), h + .04, z), c, n=6, m=4)
            else:
                s.box(.07, h, .06, (q * (w / 2 - .035), 0, z), c)
    # The headboard, arched and panelled.
    arch = [(-w / 2 + .05, .34), (w / 2 - .05, .34), (w / 2 - .05, head * .78), (w * .3, head * .92), (0, head), (-w * .3, head * .92), (-w / 2 + .05, head * .78)]
    s.prism(arch, z0 + .01, z0 + .055, c, skip=(0,))
    for q in (-1, 1):
        s.panel(w * .36, head * .28, (q * w * .22, head * .68, z0 + .059), mul(c, .7))
    s.box(w - .1, foot - .16, .04, (0, .2, z1 - .035), mul(c, .95))
    s.soft(w - .06, .24, l - .12, (0, .26, 0), sheet, .05)                   # the mattress
    top = .5
    for x in ((-w * .23, w * .23) if w > 1.2 else (0,)):
        pillow(s, x, top - .005, z0 + .28, min(.62, w * .62) if w <= 1.2 else w * .42, .36, jit(C("linen"), .04), R.uniform(-9, 9))
    # The covers: down the sides, turned back at one corner, a hollow where somebody lay.
    zt = z0 + l * .34
    def f(u, v):
        x = (u - .5) * 2
        z = zt + (z1 - .07 - zt) * (1 - v)
        over = max(0, abs(x) - .8) / .2
        px = math.copysign(min(abs(x), .8) / .8 * (w / 2 + .005) + (.012 if over > .5 else 0), x) if x else 0
        y = top + .055 - over * .3 + (.02 * math.sin(u * 17 + v * 6) if over == 0 else 0)
        if slept and over == 0:
            y -= .03 * math.exp(-((x - .15) ** 2) * 9) * (1 - .3 * v)
        return (px, y, z + (.1 * (1 - abs(x)) if slept and v == 1 else 0))
    s.grid(f, 10, 5, lambda u, v: jit(k, .07), j=0)
    if slept:                                                             # the sheet folded back over it
        s.box(w * .98, .03, .14, (0, top + .045, zt + .03), "linen", rot=(0, 3, 0), taper=.96)


def shelfcase(s, w, h, d, levels, col, back=None, base=.09, crown=True, t=.03, sides=True):
    """An open bookcase, its shelves' heights returned."""
    c = C(col)
    s.box(w, h, .02, (0, 0, -d / 2 + .01), mul(c, .55) if back is None else back, skip="b")
    if sides:
        for q in (-1, 1):
            s.box(t, h, d, (q * (w / 2 - t / 2), 0, 0), c, skip="b")
    s.box(w, .03, d, (0, h - .03, 0), mul(c, 1.05), skip="")
    if crown:
        s.box(w + .05, .05, d + .04, (0, h, 0), mul(c, 1.1), skip="b", taper=.97)
    s.box(w - t, base, d - .02, (0, 0, 0), mul(c, .85), skip="b")
    ys = [base + (h - base - .06) * k / levels for k in range(levels)]
    for y in ys[1:]:
        s.box(w - t * 2, .022, d - .02, (0, y - .022, .005), mul(c, .95), skip="k")
    return ys


def pot(s, at, r, h, col="#8d5533", soil=True, n=9):
    c = C(col)
    s.lathe(at, [(r * .68, 0), (r * .92, h * .8), (r * 1.08, h * .8), (r * 1.08, h), (r * .9, h), (r * .84, h * .88, C("#2c2116"))], c, n)


def leafy(s, at, n, r, h, col="fern", droop=.35, w=.09):
    """Long leaves arching up and out of a pot."""
    x, y, z = at
    for k in range(n):
        a = TAU * k / n + R.uniform(-.3, .3)
        rr, hh = r * R.uniform(.55, 1.05), h * R.uniform(.55, 1.05)
        c = jit(mix(C(col), P["dead"], .5 if R.random() < .15 else 0), .16)
        dx, dz = math.cos(a), math.sin(a)
        p = lambda t, e: (x + dx * rr * t - dz * e, y + hh * math.sin(min(1, t * 1.25) * math.pi / 2) - hh * droop * max(0, t - .5) * 2 * t, z + dz * rr * t + dx * e)
        s.leaf([p(0, 0), p(.45, -w / 2), p(.7, -w * .4), p(1, 0), p(.7, w * .4), p(.45, w / 2)], c)


def cloth(s, w, d, at, col, drop=.18, n=4, rot=0):
    """A cloth over a table top w x d at height at[1], its edges hanging."""
    c = C(col)
    with s.at(*at, ry=rot):
        s.box(w, .006, d, (0, 0, 0), c, skip="b")
        for a, L, o in ((0, w, d / 2), (90, d, w / 2), (180, w, d / 2), (270, d, w / 2)):
            with s.at(ry=a):
                for k in range(n):
                    x0, x1 = -L / 2 + L * k / n, -L / 2 + L * (k + 1) / n
                    e = .03 * (1 if k % 2 else -.2)
                    s.leaf([(x0, -drop * R.uniform(.85, 1.1), o + .02 + e), (x1, -drop * R.uniform(.85, 1.1), o + .02 - e), (x1, .003, o + .003), (x0, .003, o + .003)], jit(mul(c, .93), .05), None)


def folded(s, x, y, z, cols, w=.34, d=.27, h=.045, ry=0):
    for k, c in enumerate(cols):
        s.box(w * R.uniform(.92, 1.03), h, d * R.uniform(.94, 1.03), (x + R.uniform(-.01, .01), y + k * h * .97, z), jit(C(c), .08), rot=(0, ry + R.uniform(-5, 5), 0), taper=.94)


def garment(s, x, y, z, col, w=.4, h=.75, d=.07, ry=0, long_=False):
    """Hung from (x, y, z), seen from its side: shoulders along local x."""
    c = jit(C(col), .08)
    with s.at(x, y, z, ry=ry):
        a, b = w / 2, w / 2 * R.uniform(.85, 1.05)
        F = [(-b, -h, d / 2), (b, -h, d / 2), (a, -.1, d / 2), (.05, -.02, d * .3), (-.05, -.02, d * .3), (-a, -.1, d / 2)]
        K = [(p[0], p[1], -p[2]) for p in F]
        s.face(F, c)
        s.face(K[::-1], mul(c, .85))
        for i, j in ((1, 2), (2, 3), (4, 5), (5, 0)):
            s.face([F[i], K[i], K[j], F[j]], mul(c, .92))
        s.line((0, -.02, 0), (.01, .05, 0), .01, "steel")


def flower(s, at, tip, col, r=.045, stem="fern"):
    s.line(at, tip, .01, stem)
    c = jit(C(col), .16)
    x, y, z = tip                                                       # a cup of five petals, seen from above
    ring = [(x + math.sin(TAU * k / 5) * r, y + r * .5, z + math.cos(TAU * k / 5) * r) for k in range(5)]
    for k in range(5):
        s.face([(x, y - .01, z), ring[(k + 1) % 5], ring[k]], mul(c, .8))
        s.face([(x, y + r * .15, z), ring[k], ring[(k + 1) % 5]], c)


def tag(s, at, w=.12, h=.08, rot=(0, 0, 0), col="paper"):
    s.panel(w, h, at, col, rot=rot)
    s.panel(w * .6, h * .22, (at[0], at[1] + h * .05, at[2] + .003), "red2", rot=rot)


def plate(s, x, y, z, r=.12, col="porcelain"):
    s.lathe((x, y, z), [(r * .6, 0), (r, .018), (r * .7, .008, mul(C(col), .85))], col, 9)


def cup(s, x, y, z, col="porcelain", r=.038, h=.085, a=0):
    s.lathe((x, y, z), [(r * .8, 0), (r, h), (r * .82, h), (r * .75, h * .75, C("#24160e"))], col, 7)
    with s.at(x, y, z, ry=a):
        s.tube([(r * .9, h * .8, 0), (r * 1.7, h * .7, 0), (r * 1.6, h * .3, 0), (r * .88, h * .22, 0)], .007, col, 3)


def picture(s, w, h, at, rot=None, frame="brass2", look="portrait", t=.05, d=.04):
    """A framed picture facing the front, its middle at `at`."""
    with s.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
        f = C(frame)
        for q in (-1, 1):
            s.box(t, h, d, (q * (w / 2 - t / 2), -h / 2, d / 2), f, skip="k")
            s.box(w - t * 2, t, d, (0, q * (h / 2 - t / 2) - t / 2, d / 2), mul(f, 1.12), skip="klr")
        if look == "mirror":
            s.panel(w - t * 2, h - t * 2, (0, 0, .008), "#5f7076", kind="chrome")
            s.face([(-w * .34, -h * .3, .012), (-w * .2, -h * .3, .012), (w * .22, h * .38, .012), (w * .08, h * .38, .012)], "#8b9ca0", "flat")
            return
        s.panel(w - t * 2, h - t * 2, (0, 0, .008), "#1d1814")
        if look == "portrait":                                            # a pale face over a dark coat; its eyes scratched out
            hw, hh = w / 2 - t, h / 2 - t
            s.face([(-hw * .8, -hh, .012), (hw * .8, -hh, .012), (hw * .62, -hh * .2, .012), (hw * .2, hh * .06, .012), (-hw * .2, hh * .06, .012), (-hw * .62, -hh * .2, .012)], "#2b2129", "flat")
            s.face([(-hw * .1, -hh * .15, .015), (hw * .1, -hh * .15, .015), (hw * .16, hh * .08, .015), (-hw * .16, hh * .08, .015)], "#c9bda4", "flat")
            s.face([(math.sin(TAU * k / 9) * hw * .27, hh * .34 - math.cos(TAU * k / 9) * hh * .28, .018) for k in range(9)], "#b39a80", "flat")
            s.face([(-hw * .3, hh * .36, .021), (hw * .3, hh * .36, .021), (hw * .24, hh * .66, .021), (0, hh * .74, .021), (-hw * .24, hh * .66, .021)], "#2a1c14", "flat")
            for q in (-1, 1):
                s.line((q * hw * .02, hh * .24, .024), (q * hw * .2, hh * .36, .024), .014, "#0c0908", "flat")
        elif look == "sea":
            hw, hh = w / 2 - t, h / 2 - t
            s.face([(-hw, -hh * .1, .012), (hw, -hh * .1, .012), (hw, hh, .012), (-hw, hh, .012)], "#4a5a62", "flat")
            s.face([(-hw, -hh, .012), (hw, -hh, .012), (hw, -hh * .1, .012), (-hw, -hh * .1, .012)], "#26383f", "flat")
            s.face([(-hw * .3, -hh * .2, .016), (hw * .2, -hh * .2, .016), (0, hh * .6, .016)], "#b9ad8e", "flat")


def tv(s, at, w=.6, h=.45, d=.42, k="off", ry=0):
    """A wood-grain set with its dials."""
    with s.at(*at, ry=ry):
        s.box(w, h, d * .55, (0, 0, d * .22), "walnut", skip="bk")
        s.box(w * .8, h * .8, d * .45, (0, h * .05, -d * .27), "black", skip="b", taper=1)
        z = d * .22 + d * .275
        s.panel(w * .93, h * .9, (0, h / 2, z + .003), "#1a1816")
        c = {"off": C("screen"), "on": glow("tv", .8), "broken": C("#050607")}[k]
        s.face([(-w * .42, h * .14, z + .008), (w * .18, h * .14, z + .008), (w * .2, h * .5, z + .02), (w * .18, h * .88, z + .008), (-w * .42, h * .88, z + .008), (-w * .44, h * .5, z + .02)], c, "glow" if k == "on" else "chrome")
        if k == "off":
            s.face([(-w * .34, h * .6, z + .022), (-w * .16, h * .82, z + .022), (-w * .34, h * .82, z + .022)], "#4a5f64", "flat")
        for y in (.72, .5):
            s.cyl(w * .055, w * .045, .02, (w * .33, h * y, z + .004), "steel2", 7, rot=(90, 0, 0))
        for q in range(3):
            s.panel(w * .16, .01, (w * .33, h * (.16 + .07 * q), z + .006), "#4a4038")


def rug(s, w, d, base, border, pattern=None, worn=0, fringe=True):
    c, b = C(base), C(border)
    n, m = max(4, round(w / .2)), max(3, round(d / .2))
    def col(u, v):
        x, z = abs(u - .5) * w, abs(v - .5) * d
        ex, ez = w / 2 - x, d / 2 - z
        e = min(ex, ez)
        k = b if e < .11 else C(pattern) if pattern and .2 < e < .33 else c
        if pattern and e > .33 and (x / w * 2.3 + z / d * 2.3) < .42:
            k = C(pattern) if (x / w + z / d) > .08 else b
        k = jit(k, .07)
        return mix(k, C("#3b3128"), R.uniform(.2, .6)) if R.random() < worn else k
    s.grid(lambda u, v: ((u - .5) * w, .012 + (.006 if .05 < u < .95 and (round(u * n) + round(v * m)) % 5 == 0 else 0), (.5 - v) * d), n, m, col, kind="flat")
    if fringe:
        for q in (-1, 1):
            for k in range(round(d / .08)):
                z = -d / 2 + .04 + k * .08
                s.face([(q * w / 2, .011, z - .012), (q * (w / 2 + .05), .006, z + R.uniform(-.02, .02)), (q * w / 2, .011, z + .012)][::q], "linen2", "flat")


def slats(s, w, h, at, n, col, rot=None, gap=.012):
    with s.at(*at, *((rot[1], rot[0], rot[2]) if rot else ())):
        for k in range(n):
            s.box(w / n - gap, h, .02, (-w / 2 + w * (k + .5) / n, 0, 0), jit(C(col), .1))


def stairs(s, w, n, rise, run_, z0, col, carpet=None, rail=(1,), newel="walnut", side="boards"):
    """Climbing to the back from z0: treads with noses, risers, a panelled side; a banister on each side in `rail`."""
    c = C(col)
    for k in range(n):
        z, y = z0 - k * run_, rise * k
        s.face([(-w / 2, y, z), (w / 2, y, z), (w / 2, y + rise - .03, z), (-w / 2, y + rise - .03, z)], jit(mul(c, .7), .06))
        s.box(w + .02, .03, run_ + .025, (0, y + rise - .03, z - run_ / 2 + .0125), jit(c, .09), skip="k" + ("b" if k else ""))
        if carpet:
            cw = w * .62
            s.box(cw, .008, run_ + .03, (0, y + rise, z - run_ / 2 + .015), jit(C(carpet), .06), skip="bk", kind="flat")
            s.panel(cw, rise - .03, (0, y + rise / 2 - .015, z + .004), mul(C(carpet), .75))
            s.bar((-cw / 2 - .04, y + .012, z + .008), (cw / 2 + .04, y + .012, z + .008), .012, "brass", caps=False) if k else None
    H, z1 = rise * n, z0 - n * run_
    for q in (-1, 1):
        pts = [(z0, 0)]
        for k in range(n):
            a, b = z0 - k * run_, z0 - (k + 1) * run_
            y = rise * (k + 1) - .03
            f = [(q * w / 2, 0, a), (q * w / 2, 0, b), (q * w / 2, y, b), (q * w / 2, y, a)]
            s.face(f if q > 0 else f[::-1], jit(mul(c, .62), .08))
    s.face([(w / 2, 0, z1), (-w / 2, 0, z1), (-w / 2, H - .03, z1), (w / 2, H - .03, z1)], mul(c, .5))
    for q in rail:
        x = q * (w / 2 - .03)
        p = lambda t: (x, .9 + rise + (H - rise) * t, z0 - run_ / 2 - (n - 1) * run_ * t)
        s.bar(p(-.05), p(1.03), .06, newel, .075)
        for k in range(n):
            t = k / (n - 1)
            a = p(t)
            s.lathe((x, rise * (k + 1), a[2]), [(.02, 0), (.014, .2), (.024, .42), (.014, .6), (.016, a[1] - rise * (k + 1) - .02)], mul(C(newel), 1.15), 4, top=False)
        for t, base, hh in ((-.05, 0, None), (1.03, H, None)):
            a = p(t)
            s.box(.13, a[1] + .1 - base, .13, (x, base, a[2]), newel, skip="b")
            s.box(.17, .035, .17, (x, a[1] + .1, a[2]), newel, skip="")
            s.ball(.065, (x, a[1] + .18, a[2]), newel, n=7, m=4)


def glasscase(s, w, d, y0, y1, frame="walnut", shelves=1):
    """A glazed case's posts and rails, its shelves; the glass itself left out, but a gleam across the front and top."""
    c = C(frame)
    for x in (-1, 1):
        for z in (-1, 1):
            s.box(.03, y1 - y0, .03, (x * (w / 2 - .015), y0, z * (d / 2 - .015)), c, skip="bt")
    for z in (-1, 1):
        s.box(w, .03, .03, (0, y1 - .03, z * (d / 2 - .015)), c, skip="")
    for x in (-1, 1):
        s.box(.03, .03, d - .06, (x * (w / 2 - .015), y1 - .03, 0), c, skip="fk")
    s.face([(-w / 2 + .03, y0, -d / 2 + .02), (w / 2 - .03, y0, -d / 2 + .02), (w / 2 - .03, y1 - .03, -d / 2 + .02), (-w / 2 + .03, y1 - .03, -d / 2 + .02)], mul(c, .5))
    for k in range(1, shelves):
        s.box(w - .06, .01, d * .75, (0, y0 + (y1 - y0) * k / shelves, -d * .08), "#8fa7a8", skip="k")
    for x0, L in ((-w * .3, .07), (-w * .16, .03)):
        s.leaf([(x0, y0 + .02, d / 2 - .004), (x0 + L, y0 + .02, d / 2 - .004), (x0 + L + w * .16, y1 - .04, d / 2 - .004), (x0 + w * .16, y1 - .04, d / 2 - .004)], "#8ea3a6", "flat", both=False)
    s.leaf([(w * .1, y1 + .002, d / 2 - .04), (w * .2, y1 + .002, d / 2 - .04), (w * .32, y1 + .002, -d / 2 + .04), (w * .22, y1 + .002, -d / 2 + .04)], "#8ea3a6", "flat", both=False)


def stool(s, at, top="red2", h=.75, k=1.0):
    with s.at(*at, s=k):
        s.lathe((0, 0, 0), [(.19, 0), (.18, .02), (.05, .05), (.028, .1), (.028, h - .06)], "steel2", 9, top=False)
        s.tube([(math.sin(TAU * q / 9) * .14, .26, math.cos(TAU * q / 9) * .14) for q in range(9)], .01, "steel2", 3, closed=True)
        for q in (0, 120, 240):
            with s.at(ry=q):
                s.bar((0, .26, 0), (0, .26, .14), .012, "steel2", caps=False)
        s.lathe((0, h - .07, 0), [(.16, 0, C("steel")), (.19, .015, C("steel")), (.195, .04), (.17, .075)], top, 10)


def wheel4(s, w, d, r=.045, col="black"):
    for x in (-1, 1):
        for z in (-1, 1):
            s.cyl(r, r, .03, (x * w / 2 - .015, r, z * d / 2), col, 7, rot=(0, 0, -90), caps="tb", top="steel2")


def wheelchair(s):
    """Facing the front, folded back a little: .6 wide."""
    fr = C("steel2")
    for q in (-1, 1):
        s.tube([(q * .27 + .012 * q, .3 + math.cos(TAU * i / 14) * .29, -.06 + math.sin(TAU * i / 14) * .29) for i in range(14)], .016, "black", 4, closed=True)
        s.tube([(q * .31, .3 + math.cos(TAU * i / 12) * .25, -.06 + math.sin(TAU * i / 12) * .25) for i in range(12)], .007, "steel", 3, closed=True)
        for i in range(5):
            a = math.pi * i / 5
            s.line((q * .282, .3 + math.cos(a) * .28, -.06 + math.sin(a) * .28), (q * .282, .3 - math.cos(a) * .28, -.06 - math.sin(a) * .28), .006, "steel2")
        s.tube([(q * .22, .95, -.33), (q * .22, .9, -.24), (q * .22, .46, -.2), (q * .22, .2, -.18)], .014, fr, 5)
        s.tube([(q * .22, .95, -.33), (q * .22, .95, -.38)], .02, "black", 5, caps=True)
        s.tube([(q * .22, .68, -.21), (q * .22, .68, .1), (q * .22, .6, .2), (q * .22, .2, .22), (q * .22, .12, .32)], .014, fr, 5)
        s.box(.05, .03, .26, (q * .22, .69, -.06), "black", skip="b")
        s.box(.18, .018, .14, (q * .11, .1, .36), fr, rot=(12, 0, 0), skip="")
        s.cyl(.07, .07, .03, (q * .22 - .015, .075, .18), "black", 8, rot=(0, 0, -90), caps="tb", top="steel2")
    s.box(.42, .035, .42, (0, .46, 0), "#23303c", skip="")
    s.box(.42, .42, .025, (0, .5, -.225), "#23303c", rot=(-5, 0, 0), skip="")


def tap(s, x, y, z, col="black"):
    s.tube([(x, y, z), (x, y + .22, z), (x, y + .24, z + .05)], .018, "brass", 5, caps=True)
    s.tube([(x, y + .2, z), (x, y + .34, z)], .02, col, 5, r1=.026, caps=True)
    s.tube([(x, y + .22, z + .04), (x, y + .15, z + .08)], .009, "brass", 4)


def bottles(s, x0, x1, y, z, n, hi=.3, cols=("green", "#5a3216", "#6d8a8c", "#7a5a22", "#3d2a4a", "red2", "white2"), gone=.12):
    for k in range(n):
        if R.random() < gone:
            continue
        x = x0 + (x1 - x0) * (k + .5) / n
        s.bottle((x, y, z + R.uniform(-.03, .03)), hi * R.uniform(.75, 1), R.choice(cols), .032, n=5, label=R.choice(("cream", None, "mustard")))


def keg(s, at, col="steel2", rot=None):
    c = jit(C(col), .06)
    s.lathe(at, [(.17, 0), (.2, .02), (.2, .1), (.215, .13), (.215, .17), (.2, .2), (.2, .4), (.215, .43), (.215, .47), (.2, .5), (.2, .58), (.17, .6), (.165, .6), (.16, .56, mul(c, .5))], c, 11, rot)


def robe(s, c, hands="pray", halo=True):
    """A standing saint, 1.15 tall."""
    s.lathe((0, 0, 0), [(.23, 0), (.2, .12), (.17, .4), (.145, .62), (.17, .78), (.155, .9), (.06, .96)], c, 11, sq=.75)
    for k in range(7):
        x = -.13 + k * .043
        s.bar((x * 1.3, .01, .168 - abs(x) * .42), (x * .9, .58, .115 - abs(x) * .3), .024, mul(C(c), .87), caps=False)
    for q in (-1, 1):
        if hands == "pray":
            s.tube([(q * .155, .85, 0), (q * .19, .66, .06), (q * .03, .74, .17)], .045, c, 6, r1=.032)
        else:
            s.tube([(q * .155, .85, 0), (q * .24, .7, .06), (q * .27, .62, .18)], .045, c, 6, r1=.03, caps=True)
    if hands == "pray":
        s.bar((0, .72, .165), (0, .86, .185), .045, mul(C(c), 1.05), .05)
    s.ball(.082, (0, 1.05, .02), c, (.9, 1.12, 1), 8, 6)
    s.ball(.095, (0, 1.06, -.012), mul(C(c), .88), (1, 1.12, .95), 8, 5)
    s.lathe((0, .9, -.01), [(.12, 0), (.09, .1), (.095, .16)], mul(C(c), .88), 8, top=False)
