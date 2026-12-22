"""Midnight Shift: the town's premade buildings (Blender 5.3; set_kit.py), after the diner and the gas station: the shut
shops, the hall, the homes, what stands by the road. Their moving parts are drawn over them by render/landmarks.js LIVE,
at the places the comments here give.

  python make_set_town.py [names]      -> public/models/props/<name>.glb
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import G, P, R, C, building, glow, jit, mix, mul, run, shade  # noqa: E402

Y = .15                                                                    # the lots' paving


def block(sh, w, d, h, x=0, z=0, y=0):
    sh.box(w, h, d, (x, y, z), "grey", skip="")


def ridge(sh, W, D, y, rise, x=0, z=0, ry=0):
    with sh.at(x, 0, z, ry=ry):
        a, b = W / 2, D / 2
        e = lambda px, pz, py: (px, py, pz)
        for s in (1, -1):
            sh.face([e(-a * s, b * s, y), e(a * s, b * s, y), e(a * s, 0, y + rise), e(-a * s, 0, y + rise)], "grey")
            sh.face([e(a * s, b, y), e(a * s, -b, y), e(a * s, 0, y + rise)] if s > 0 else [e(-a, -b, y), e(-a, b, y), e(-a, 0, y + rise)], "grey")
        sh.face([e(-a, -b, y), e(a, -b, y), e(a, b, y), e(-a, b, y)], "grey")


def litter(s, W, D, n=8, weeds=10, leaves=16, y=Y):
    """What blows about a lot nobody sweeps: weeds in the joints, leaves in the corners, a cup, papers."""
    s.papers(n, W * .46, D * .46, y + .012)
    with s.at(0, y, 0):
        s.leaves(leaves, W * .47, D * .47)
    for _ in range(weeds):
        side = R.random() < .5
        x, z = (R.uniform(-.48, .48) * W, R.choice((-.485, .485)) * D) if side else (R.choice((-.485, .485)) * W, R.uniform(-.48, .48) * D)
        s.weeds(x, z, y, 3, .35)
    for _ in range(3):
        s.crack(R.uniform(-.35, .35) * W, R.uniform(.2, .45) * D, y + .008, R.uniform(0, 360), 5, .045)


# ---- the video store ---------------------------------------------------------------------------------------------------
@building("video-store", (2, 2), lambda sh: (block(sh, 10.4, 7.8, 5.0, 0, -1.6), block(sh, 6.6, .3, 1.5, 0, 2.5, 5.0)))
def video_store(s):
    """HAWTHORN VIDEO: the last rental was in October. Magenta letters with one gone, static on the set in the window."""
    s.ground(13.4, 13.4, "#3a3b3c", Y)
    W, D, H, z0 = 10.4, 7.8, 4.4, -1.6
    F = z0 + D / 2
    for k in range(5):                                                     # parking stripes, worn
        s.ribbon([(-5.6 + k * 2.7, 3.4), (-5.6 + k * 2.7, 6.3)], .1, Y + .012, "#8a8778")
    s.splat(.7, .5, (-1.6, Y + .011, 4.9), "#232425")
    with s.at(0, Y, z0):
        wallc = "#5d4b60"
        for side, L in (("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D):
                s.bricks(L, 0, H, wallc, h=.55, w=1.3)
                s.brickwork(L, .2, H - .2, 16, wallc)
                s.box(L + .06, .14, .1, (L / 2, H - .1, .03), "#3a2f3d", skip="k")
        with s.wall("l", W, D):                                            # a side door, a meter, a mural of a film strip half scrubbed off
            s.door(.95, 2.1, (6.4, 0, .01), "#40444a", trim="#2a2a2c", look="flush")
            for k in range(6):
                s.panel(.66, .9, (1.0 + k * .78, 2.2, .012), jit(C("#7a6a78"), .2))
                s.panel(.46, .5, (1.0 + k * .78, 2.2, .02), jit(C("#403444"), .2))
            s.text("SMILE", .5, (3.0, .8, .02), "#8a2a2a", .16)
        with s.wall("r", W, D):
            s.box(.5, .8, .25, (1.2, 1.0, .13), "#6a6d6c")
            s.tube([(1.2, 1.8, .1), (1.2, H, .1)], .035, "steel2", 4)
            s.window(1.2, .7, (5.2, 2.6, 0), "boarded", trim="#3a2f3d")
        # The front: a run of glass over a low sill, posters inside, the shop behind.
        with s.wall("f", W, D):
            holes = [(.5, 7.3, .7, 3.0), (7.9, 9.2, 0, 2.7)]
            s.bricks(W, 0, H, wallc, holes, h=.5, w=1.2)
            s.brickwork(W, 0, H, 20, wallc, holes)
            s.recess(6.8, 2.3, 1.6, (3.9, .7, 0), "#4a4056", "#5a3340", "#2c2830")
            s.mullions(6.8, 2.3, (3.9, .7, 0), 4, "#2c2a30", .08)
            s.box(7.0, .14, .4, (3.9, .58, .08), "#3a2f3d", skip="k")
            for r in range(3):                                             # shelves of cassettes along the back wall
                s.box(4.2, .05, .3, (2.9, .8 + r * .62, -1.42), "walnut", skip="bk")
                s.books(.85, 4.95, .85 + r * .62, -1.3, .4, .2, .2, ("red", "blue", "mustard", "white", "purple", "teal", "black", "orange", "green2"))
            s.text("NEW RELEASES", .18, (2.9, 2.75, -1.56), glow("yellow", .7), .16)
            for k, (x, c, c2) in enumerate(((1.35, "#a82c2c", "#f0d070"), (3.05, "#285a80", "#d8dce0"), (4.75, "#c8a030", "#30201c"))):      # posters in the glass
                s.panel(.92, 1.32, (x, 1.75, -.05), "#d8d0bc", rot=(0, 0, R.uniform(-2, 2)))
                s.panel(.84, 1.22, (x, 1.76, -.04), c, rot=(0, 0, R.uniform(-1, 1)))
                if k == 0:                                                 # a hand coming up out of a lake
                    s.panel(.84, .4, (x, 1.35, -.03), "#1a2030")
                    s.box(.13, .5, .01, (x, 1.45, -.03), c2, skip="bk", kind="flat")
                    for q in range(4):
                        s.box(.035, .22, .01, (x - .05 + q * .036, 1.94, -.03), c2, skip="bk", kind="flat")
                elif k == 1:                                               # a house on a hill, one window
                    s.face([(x - .4, 1.2, -.03), (x + .4, 1.2, -.03), (x + .1, 1.6, -.03), (x - .1, 1.6, -.03)], "#101820", "flat")
                    s.box(.3, .3, .01, (x, 1.55, -.035), "#0c1014", skip="bk", kind="flat")
                    s.face([(x - .2, 1.85, -.03), (x + .2, 1.85, -.03), (x, 2.1, -.03)], "#0c1014", "flat")
                    s.panel(.07, .09, (x, 1.7, -.015), glow("yellow"), kind="glow")
                else:
                    s.ball(.24, (x, 1.8, -.05), c2, (1, 1.1, .12), 10, 5)
                    for e in (-.09, .09):
                        s.panel(.08, .05, (x + e, 1.86, -.008), "#c02020")
                s.text(("DEEP LAKE", "MOTHER", "HE LAUGHS")[k], .11, (x, 1.24 if k else 2.2, -.02), c2, .18)
            # The set still on, on a stand by the glass: its static is LIVE (x 1.45, y 1.35, z 2.13).
            s.box(1.0, .5, .5, (6.55, .7, -.45), "#2a2a2c")
            s.box(.98, .78, .6, (6.55, 1.2, -.5), "#1c1c1e", j=.05)
            s.panel(.78, .58, (6.55, 1.62, -.19), glow("tv", .55), kind="glow")
            s.panel(.8, .08, (6.55, 1.26, -.19), "#55585c")
            s.lamp(6.5, 1.6, .4, "blue", .9, 3)
            s.halo(6.5, 1.6, .3, "#9fc4ff", 3.2, .3)
            # The door: chained, a sign, a pile of post under the flap; the returns slot has long been full.
            s.door(1.2, 2.55, (8.55, 0, -.03), "#2c2a30", trim="#2c2a30", look="glass", glass="#10151a")
            s.panel(.62, .4, (8.55, 1.75, .07), "#c33a34")
            s.text("CLOSED", .13, (8.55, 1.69, .08), "white", .17)
            s.rope((8.1, 1.15, .12), (9.0, 1.12, .12), .1, .02, "steel", 5, 4)
            s.papers(5, .3, .18, .014)
        with s.at(5.0, 0, D / 2):
            pass
        with s.at(4.55, 0, D / 2 + .36):                                   # the drop box
            s.box(.72, 1.25, .6, (0, 0, 0), "#29486a", j=.05)
            s.box(.78, .08, .66, (0, 1.25, 0), "#1d3450", skip="")
            s.panel(.5, .16, (0, .98, .305), "black")
            s.text("RETURNS", .11, (0, 1.1, .31), "white", .17)
            for k in range(9):                                             # tapes stuffed in it and heaped round it
                a = R.uniform(0, 360)
                s.box(.2, .035, .12, (R.uniform(-.45, .6), 0 if k > 5 else .04 * (k % 3), .5 + R.uniform(0, .4)), R.choice(("#1a1a1c", "#c8c4b8", "#a82c2c", "#285a80")), rot=(R.uniform(-10, 10), a, 0), skip="")
            s.box(.2, .035, .13, (.08, .95, .33), "#1a1a1c", rot=(40, 0, 0), skip="")
        # The awning over the glass, torn at one end; the parapet, the letters.
        with s.wall("f", W, D):
            for k in range(9):
                if k == 7:
                    s.leaf([(.35 + k * .82, 3.25, .05), (1.1 + k * .82, 3.25, .05), (.9 + k * .82, 2.5, .3)], "#7a2f52")
                    continue
                x0, x1 = .35 + k * .82, .35 + (k + 1) * .82
                c = jit(C("#8a2f5c" if k % 2 else "#cabfae"), .06)
                s.leaf([(x0, 2.96, 1.1), (x1, 2.96, 1.1), (x1, 3.5, .03), (x0, 3.5, .03)], c, None)
                s.leaf([(x0, 2.72, 1.1), ((x0 + x1) / 2, 2.66, 1.1), (x1, 2.72, 1.1), (x1, 2.96, 1.1), (x0, 2.96, 1.1)], mul(c, .85), None)
            for x in (.4, 4.0, 7.7):
                s.bar((x, 2.95, 1.08), (x, 3.2, .05), .03, "iron")
        s.flatroof(W, D, H, "#38363a", .5, "#4a3b4e")
        with s.at(0, H + .3, D / 2 + .14):                                 # VIDEO on a raceway
            s.box(6.6, 1.55, .24, (0, .1, -.12), "#241d28", j=.04)
            s.box(6.8, .1, .34, (0, 1.65, -.12), "#8a2f5c")
            s.box(6.8, .1, .34, (0, .02, -.12), "#8a2f5c")
            s.text("VIDEO", 1.1, (0, .34, .01), "#5a3050", .2)
            s.text("VIDEO", 1.1, (0, .34, .07), glow("magenta"), neon=.035, dead=(3,))
            for k in range(18):                                            # chaser bulbs, most dead
                x = -3.1 + k * 6.2 / 17
                s.panel(.09, .09, (x, 1.7, .062), glow("yellow") if k % 5 == 1 else "#6a6254", kind="glow" if k % 5 == 1 else "flat")
            s.lamp(0, .6, 1.2, "pink", 1.3, 5)
            s.halo(0, .9, .6, "#ff40c0", 7.5, .34)
        for x in (-2.4, 2.4):
            s.bar((x, H + 1.9, D / 2), (x, H, D / 2 - 1.5), .06, "iron2")
        with s.at(3.6, H, -2.2):                                           # a dish and an aerial
            s.cyl(.05, .05, .9, (0, 0, 0), "steel2", 5)
            s.lathe((0, .9, .1), [(.05, -.1), (.4, -.02), (.62, .16)], "#a9aaa4", 10, rot=(60, 20, 0), top=False)
            s.lathe((0, .9, .1), [(.62, .165), (.4, 0), (.04, -.07)], "#c9cac4", 10, rot=(60, 20, 0), top=False)
    # Out front: a trolley, a bin, a standing cardboard man face down, a car park light.
    with s.at(-5.4, Y, 1.4):
        s.cyl(.32, .28, .9, (0, 0, 0), "#3a4a40", 8, top="black")
        s.bag(.6, .2, 0, .36)
    with s.at(1.4, Y + .03, 4.3, ry=24):
        s.face([(-.35, .02, .9), (.35, .02, .9), (.4, .02, -.4), (.2, .02, -.95), (-.2, .02, -.95), (-.4, .02, -.4)], "#8a7a62", "flat")
        s.face([(-.12, .03, -.6), (.12, .03, -.6), (.12, .03, -.92), (-.12, .03, -.92)], "#c79a78", "flat")
    with s.at(-6.1, 0, 5.9):
        s.cyl(.3, .3, .5, (0, 0, 0), "clap2", 8)
        s.cyl(.07, .055, 6.0, (0, .5, 0), "steel2", 6)
        s.tube([(0, 6.4, 0), (.4, 6.75, -.1), (1.0, 6.75, -.2)], .045, "steel2", 4)
        s.box(.7, .14, .3, (1.2, 6.65, -.22), "iron2", skip="")
        s.panel(.5, .2, (1.2, 6.64, -.22), "#4a4a44", rot=(90, 0, 0))
        s.panel(.5, .62, (0, 2.0, .075), "paper", rot=(0, 0, 4))
        s.text("MISSING", .1, (0, 2.18, .08), "ink", .2)
        s.panel(.3, .26, (0, 1.94, .08), "#6a675f")
    litter(s, 13.3, 13.3)


# ---- the laundromat ------------------------------------------------------------------------------------------------------
@building("laundromat", (2, 1), lambda sh: (block(sh, 11.4, 4.7, 4.0, 0, -.5),))
def laundromat(s):
    """The machines behind the glass: one is still turning (LIVE: its drum at x .06, y 1.0, z .86)."""
    s.ground(13.2, 6.6, "#45453f", Y)
    W, D, H, z0 = 11.4, 4.7, 3.55, -.5
    with s.at(0, Y, z0):
        c = "#7f8074"
        for side, L in (("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D):
                s.bricks(L, 0, H, c, h=.6, w=1.2, j=.06)
                s.box(L, .5, .05, (L / 2, 0, .025), "#4a5a54", skip="kb")
        with s.wall("k", W, D):
            for k in range(3):                                             # dryer vents, lint down the wall
                s.box(.4, .4, .3, (3 + k * 1.4, 1.5, .15), "steel2", skip="k")
                s.panel(.5, .9, (3 + k * 1.4, .95, .012), "#97968b")
            s.door(.95, 2.05, (9.2, 0, 0), "#55584f", trim="#4a5a54", look="flush")
        holes = [(.45, 8.75, .5, 2.75), (9.25, 10.65, 0, 2.6)]
        with s.wall("f", W, D):
            s.bricks(W, 0, H, c, holes, h=.5, w=1.2, j=.06)
            s.recess(8.3, 2.25, 2.0, (4.6, .5, 0), "#a6b3a8", "#8f8f84", "#8a9288")
            s.mullions(8.3, 2.25, (4.6, .5, 0), 5, "steel2", .07)
            for i in range(9):                                             # a checkered floor
                for k in range(2):
                    if (i + k) % 2:
                        x = .45 + i * .922
                        s.face([(x, .506, -.1 - k * .9), (x + .92, .506, -.1 - k * .9), (x + .92, .506, -1.0 - k * .9), (x, .506, -1.0 - k * .9)], "#5f6a62", "flat")
            for k in range(7):                                             # the washers
                x = 1.15 + k * 1.15
                with s.at(x, .5, -1.0):
                    dead = k in (1, 5)
                    s.box(1.02, 1.15, .75, (0, 0, -.38), "#d6d6cc" if not dead else "#b8b4a4", j=.05, top="#bfc1b8")
                    s.lathe((0, .55, .02), [(.36, 0), (.37, .05), (.3, .07)], "steel", 12, rot=(90, 0, 0), top=False, kind="chrome")
                    s.lathe((0, .55, .06), [(.3, 0), (.02, -.02)], "#1a2228", 12, rot=(90, 0, 0), top=False)
                    if k == 5:                                              # its door hanging open, something dark in it
                        s.lathe((.5, .55, .3), [(.34, 0), (.34, .04)], "steel", 12, rot=(0, 0, 90))
                        s.leaf([(-.2, .4, .05), (.12, .36, .05), (.2, -.02, .28), (-.1, .02, .34)], "#5a2024", None)
                    s.panel(.86, .16, (0, 1.05, .012), "#4a5a64")
                    s.box(.1, .07, .05, (.3, 1.02, .03), "red" if k != 4 else "green2", skip="k")
                    if k == 4:
                        s.panel(.06, .06, (-.3, 1.05, .02), glow("green"), kind="glow")
                    if dead:
                        s.panel(.36, .3, (0, .86, .1), "paper", rot=(0, 0, 5))
                        s.text("OUT", .1, (0, .84, .108), "#a02020", .2)
            for x, w in ((2.6, 2.6), (6.2, 2.6)):                          # tubes
                s.box(w, .06, .16, (x, 2.62, -.8), "white", skip="")
                s.panel(w * .95, .1, (x, 2.612, -.8), glow("tube", .9 if x < 4 else .35), rot=(90, 0, 0), kind="glow")
            s.lamp(2.6, 2.4, -.4, "cool", 1.4, 5)
            s.lamp(5.5, 2.0, .7, "cool", .7, 4)
            s.halo(3.6, 1.6, .5, "#cfeee0", 5, .2)
            s.box(2.6, .06, .42, (2.3, .92, -.3), "#c07a3a", skip="b")          # a bench, a basket, one shoe
            for x in (1.2, 3.4):
                s.box(.06, .42, .36, (x, .5, -.3), "steel2")
            s.lathe((3.1, .98, -.3), [(.2, 0), (.27, .26)], "#c8c4b4", 8, top=False)
            s.ball(.2, (3.1, 1.18, -.3), "#7a8aa0", (1.1, .5, 1), 7, 3, rough=.4)
            s.box(.1, .07, .26, (4.0, .51, -.25), "#8a2c2c", rot=(0, 30, 0))
            s.text("WASH 75c  DRY 25c", .17, (2.8, 2.46, .045), "#f0f0e8", .15)
            s.door(1.3, 2.45, (9.95, 0, -.03), "steel2", trim="steel2", look="glass", glass="#1c2826")
            s.panel(.4, .3, (9.95, 1.5, .08), "#e8e0c8")
            s.text("24 HRS", .1, (9.95, 1.46, .09), "#1a1a1a", .17)
            # Sign: green tubes on a long box.
            s.box(8.8, .85, .22, (5.2, 2.9, .11), "#203028", j=.04, skip="k")
            s.box(9.0, .07, .3, (5.2, 3.75, .13), "steel2", skip="k")
            s.text("LAUNDROMAT", .52, (4.85, 3.06, .24), glow("green"), neon=.026, dead=(4,), fit=6.4)
            for k in range(3):                                             # bubbles
                s.tube([(8.6 + k * .36 + math.sin(a * math.pi / 4) * (.17 - k * .03), 3.3 + (k % 2) * .16 + math.cos(a * math.pi / 4) * (.17 - k * .03), .25) for a in range(8)], .014, glow("blue"), 3, closed=True, kind="glow")
            s.lamp(5, 3.1, 1.2, "green", .9, 3.6)
            s.halo(4.9, 3.3, .6, "#80ff90", 6, .26)
        s.flatroof(W, D, H, "#44443f", .4, "#66685c", ac=2)
        for k in range(4):                                                 # mushroom vents, a line of them
            s.cyl(.14, .14, .4, (-4.5 + k * .9, H, -1.4), "steel", 6)
            s.lathe((-4.5 + k * .9, H + .38, -1.4), [(.26, 0), (.2, .12), (.02, .17)], "steel2", 8)
    # Out front: a trolley on its side, a phone-book of flyers, a gumball machine, a bin.
    with s.at(-5.9, Y, 2.3, ry=20):
        s.cyl(.05, .1, .8, (0, 0, 0), "red2", 6)
        s.ball(.2, (0, .98, 0), "#b9cfd0", (1, 1, 1), 8, 5)
        s.box(.22, .16, .22, (0, .7, 0), "red2")
    with s.at(3.2, Y, 2.65, ry=-25):
        for z in (-.25, .25):
            s.tube([(-.45, .05, z), (.4, .05, z), (.45, .9, z), (-.45, .9, z)], .018, "steel", 4, closed=True, kind="chrome")
        for k in range(4):
            s.line((-.4, .2 + k * .2, -.25), (-.4, .2 + k * .2, .25), .02, "steel")
            s.line((.42, .2 + k * .2, -.25), (.42, .2 + k * .2, .25), .02, "steel")
        s.ball(.26, (0, .15, 0), "#6a5a68", (1.2, .55, .9), 7, 3, rough=.4)
    s.cyl(.3, .26, .85, (5.9, Y, 2.5), "#3e4a42", 8, top="black")
    s.splat(1.1, .5, (1.5, Y + .012, 2.55), "#2c3438", 10)                   # water, from under the door
    litter(s, 13.1, 6.5, 6, 8, 10)


# ---- the arcade ------------------------------------------------------------------------------------------------------------
@building("arcade", (2, 2), lambda sh: (block(sh, 10.8, 8.2, 5.4, 0, -1.4), block(sh, 7.2, .5, 1.9, 0, 2.8, 5.3)))
def arcade(s):
    """Blacked out, but somebody has the cabinets on. LIVE: its doorway (x 3.35, y 1.45, z 2.75; 1.7 x 2.3 m) cycles
    through the hues, GAME OVER blinks (x -2.7, y 2.35, z 2.8)."""
    s.ground(13.4, 13.4, "#35353a", Y)
    W, D, H, z0 = 10.8, 8.2, 4.9, -1.4
    with s.at(0, Y, z0):
        c = "#2f2b38"
        for side, L in (("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D):
                s.bricks(L, 0, H, c, h=.6, w=1.4)
                s.box(L + .04, .18, .08, (L / 2, 2.9, .04), "#5a2f7a", skip="k")
        with s.wall("l", W, D):                                             # a painted alien, its eyes kept fresh
            for i, row in enumerate(("..#....#..", "...#..#...", "..######..", ".##.##.##.", "##########", "#.######.#", "#.#....#.#", "...##.##..")):
                for k, ch in enumerate(row):
                    if ch == "#" and R.random() < .92:
                        s.panel(.29, .29, (2.4 + k * .3, 2.75 - i * .3 + .0, .012), jit(C("#5f8a4a"), .16))
            s.door(1, 2.1, (7.0, 0, 0), "#3a3c44", trim="#23202a", look="flush")
        with s.wall("r", W, D):
            s.text("KILROY '84", .42, (3.6, 1.2, .015), "#8a8494", .14)
            s.box(.9, .9, .4, (6.6, 2.0, .2), "#77797a", skip="k")
            for k in range(4):
                s.panel(.74, .06, (6.6, 2.18 + k * .18, .41), "#33353a")
        holes = [(.5, 7.2, .55, 3.0), (7.9, 9.65, 0, 2.65)]
        with s.wall("f", W, D):
            s.bricks(W, 0, H, c, holes, h=.5, w=1.2)
            s.brickwork(W, 0, H, 16, c, holes)
            # Windows painted black from inside, scratched through by somebody.
            s.recess(6.7, 2.45, .16, (3.85, .55, 0), "#0b0b0f", "#17151c", "#17151c", "#0a0a0d")
            s.mullions(6.7, 2.45, (3.85, .55, 0), 4, "#4a4654", .08)
            for x, y, a, L in ((1.0, 1.0, 60, .9), (1.2, 1.0, 72, .8), (1.42, 1.05, 66, .7), (1.6, 1.2, 70, .5)):   # four scratches, light in them
                e = (x + math.cos(math.radians(a)) * L, y + math.sin(math.radians(a)) * L)
                q = Vector2(e[0] - x, e[1] - y)
                s.face([(x, y, -.15), (x + .03, y, -.15), (e[0], e[1], -.15)], glow("violet", .8), "glow")
            for k, (x, col) in enumerate(((3.0, "#c8a030"), (4.6, "#3a7aa0"), (6.3, "#a03a5a"))):                    # decals of old games
                s.panel(1.15, .8, (x, 1.5, -.13), shade(col, .55), rot=(0, 0, (-3, 2, -2)[k]))
                s.text(("STAR HUNT", "MAZE", "OGRE '83")[k], .19, (x, 1.42, -.12), "#d8d0b8", .16, fit=1.0)
            # The way in: a dark passage, cabinets glowing along it.
            s.recess(1.75, 2.65, 1.9, (8.775, 0, 0), "#1c1626", "#2a1830", "#0e0b14")
            for sx, k in ((-1, 0), (1, 1)):
                with s.at(8.775 + sx * .56, 0, -1.2, ry=-sx * 90):
                    s.box(.62, 1.7, .55, (0, 0, .0), ("#30204a", "#4a2030")[k])
                    s.panel(.46, .4, (0, 1.25, .285), glow(("dimblue", "magenta")[k], .8), kind="glow")
                    s.panel(.5, .16, (0, 1.58, .285), glow(("yellow", "green")[k], .8), kind="glow")
                    s.box(.6, .08, .28, (0, .9, .36), "black", skip="k")
            s.box(.1, 2.75, .12, (7.85, 0, .05), glow("violet", .9), kind="glow", skip="bk")
            s.box(.1, 2.75, .12, (9.7, 0, .05), glow("violet", .9), kind="glow", skip="bk")
            s.box(1.95, .1, .12, (8.775, 2.65, .05), glow("violet", .9), kind="glow", skip="k")
            s.lamp(8.78, 1.6, .7, (.75, .4, 1.0), 1.6, 4.4)
            s.halo(8.78, 1.4, .6, "#b050ff", 5, .32)
            # One door leaf propped open, the other off.
            with s.at(9.75, 0, .08, ry=-70):
                s.box(.85, 2.5, .06, (.43, 0, 0), "#3a3644", skip="")
                s.panel(.55, 1.2, (.43, 1.5, .035), "#101018")
        s.flatroof(W, D, H, "#302e35", .55, "#45304f", ac=1)
        # The marquee: ARCADE in amber, checkers, a row of bulbs, a ghost at each end.
        with s.at(0, H + .1, D / 2 + .35):
            s.box(7.2, 1.9, .6, (0, 0, -.3), "#191420", j=.03)
            for k in range(24):
                for r in (0, 1):
                    if (k + r) % 2:
                        s.panel(.3, .13, (-3.45 + k * .3, .1 + r * .13, .012), "#b0342f")
                        s.panel(.3, .13, (-3.45 + k * .3, 1.68 + r * .13, .012), "#b0342f")
            s.text("ARCADE", 1.05, (0, .42, .02), "#5a3a18", .2)
            s.text("ARCADE", 1.05, (0, .42, .08), glow("yellow"), neon=.036, dead=(2,))
            for sx in (-1, 1):                                              # pixel ghosts
                for i, row in enumerate((".###.", "#####", "#.#.#", "#####", "#.#.#")):
                    for k, ch in enumerate(row):
                        if ch == "#":
                            s.panel(.11, .11, (sx * 3.05 + (k - 2) * .115, 1.25 - i * .115, .02), glow("violet" if sx < 0 else "green"), kind="glow")
            s.lamp(0, .6, 1.4, "warm", 1.2, 5)
            s.halo(0, .95, .6, "#ff9a30", 7.5, .3)
        for x in (-3, 3):
            s.bar((x, H + 1.8, D / 2 + .05), (x, H + .05, D / 2 - 1.6), .07, "iron2")
        with s.at(-2.6, H, -2.2, ry=30):                                     # a dead cabinet somebody hauled up to the roof
            s.box(.75, 1.7, .7, (0, 0, 0), "#3a4a6a", rot=(0, 0, 0))
            s.panel(.55, .45, (0, 1.2, .36), "#0c0e10")
            s.box(1.6, .06, 1.6, (1.7, .02, 0), "#6a7078", skip="b")           # a mattress, cans
            s.soft(1.5, .2, .8, (1.7, .08, 0), "#7a7468")
            for k in range(5):
                s.cyl(.034, .034, .12, (1.0 + k * .23, .02, 1.0 + (k % 2) * .2), "#a04038", 5)
    # Out front: a kiddie ride with a cracked rocket, bikes left where they were dropped.
    with s.at(-4.4, Y, 3.7, ry=30):
        s.box(1.1, .4, .8, (0, 0, 0), "#b08b35", j=.05)
        s.box(1.0, .06, .7, (0, .4, 0), "black")
        s.cyl(.06, .06, .35, (0, .45, 0), "steel2", 6)
        s.lathe((.9, 1.05, 0), [(.02, -.2), (.3, .1), (.34, .8), (.2, 1.35), (.02, 1.75)], "#b04038", 10, rot=(0, 0, 90))
        for a in (0, 120, 240):
            with s.at(.75, 1.05, 0, rx=a):
                s.leaf([(0, .3, 0), (.42, .3, 0), (.5, .72, 0), (.25, .72, 0)][::-1], "#d8c890", None)
        s.box(.42, .06, .4, (0, 1.35, 0), "black", rot=(0, 0, 8))
        s.box(.16, .3, .14, (-.7, .4, .2), "steel2")
    for x, z, a, c2 in ((.6, 4.4, 70, "#3a6a90"), (1.6, 5.0, -35, "#8a3a30")):
        with s.at(x, Y + .06, z, ry=a, rx=84):
            for wx in (-.45, .45):
                s.tube([(wx + math.sin(k * math.pi / 5) * .3, .32 + math.cos(k * math.pi / 5) * .3, 0) for k in range(10)], .025, "#1a1a1c", 4, closed=True)
                for k in range(3):
                    q = k * 60
                    s.line((wx - math.sin(math.radians(q)) * .29, .32 - math.cos(math.radians(q)) * .29, 0), (wx + math.sin(math.radians(q)) * .29, .32 + math.cos(math.radians(q)) * .29, 0), .01, "steel")
            for a0, b0 in (((-.45, .32), (-.15, .7)), ((-.15, .7), (.33, .72)), ((.33, .72), (0, .32)), ((0, .32), (-.15, .7)), ((-.45, .32), (0, .32)), ((.33, .82), (.45, .32))):
                s.bar((*a0, 0), (*b0, 0), .035, c2, caps=False)
            s.box(.24, .05, .12, (-.18, .78, 0), "black", skip="")
            s.bar((.33, .9, -.25), (.33, .9, .25), .03, "steel2")
    s.box(1.0, 1.25, .75, (5.6, Y, 3.2), "#56606a", j=.05)                   # a change machine dragged out and pried open
    s.panel(.5, .7, (5.6, Y + .75, 3.585), "black")
    for k in range(7):
        s.cyl(.03, .03, .01, (5.2 + R.uniform(-.3, .8), Y, 3.9 + R.uniform(-.1, .5)), "brass", 5)
    s.shards(9, 3, 2, Y + .014)
    litter(s, 13.3, 13.3)


class Vector2:
    def __init__(self, x, y):
        self.x, self.y = x, y


# ---- the pay phone ------------------------------------------------------------------------------------------------------------
@building("payphone", (1, 1), lambda sh: (block(sh, 1.0, .9, 2.45, -1.3, -.3), block(sh, 2.2, .55, 1.15, 1.3, 0)))
def payphone(s):
    """The box is lit; the handset hangs. The papers beside it say what everyone knows."""
    s.ground(4.9, 3.5, "#6a6c69", Y, 1.2)
    with s.at(-1.3, Y, -.3):
        c = "#2d4c78"
        s.box(1.0, .1, .9, (0, 0, 0), "steel2")
        for x in (-.46, .46):
            for z in (-.41, .41):
                s.box(.07, 2.3, .07, (x, .1, z), "steel", kind="chrome", skip="bt")
        s.box(1.06, .3, .96, (0, 2.1, 0), c, j=.04, skip="")
        s.panel(.84, .2, (0, 2.25, .485), glow("fridge"), kind="glow")
        s.text("PHONE", .13, (0, 2.19, .492), "#1c3a6a", .18)
        for sx in (-1, 1):
            with s.at(sx * .532, 2.25, 0, ry=sx * 90):
                s.panel(.76, .2, (0, 0, 0), glow("fridge", .85), kind="glow")
                s.text("PHONE", .13, (0, -.06, .006), "#1c3a6a", .18)
            s.box(.03, .7, .74, (sx * .47, .25, 0), "steel2", j=.05, skip="")          # half its panels; the glass is gone
            s.shards(5, .3, .3, .115)
        s.box(.8, 1.5, .05, (0, .55, -.42), "steel2", skip="")
        s.box(.46, .74, .24, (-.06, 1.05, -.3), "#1c1e20", j=.03)                  # the set
        s.panel(.4, .24, (-.06, 1.62, -.175), "#c8ccca")
        for r in range(4):
            for k in range(3):
                s.panel(.05, .04, (-.12 + k * .07, 1.5 - r * .06, -.174), "steel")
        s.box(.16, .1, .06, (.05, 1.12, -.16), "steel", kind="chrome", skip="k")
        s.tube([(-.24, 1.35, -.17), (-.22, 1.0, 0), (-.16, .62, .1), (-.14, .75, .12)], .014, "steel", 4, kind="chrome")
        with s.at(-.14, .58, .12, rz=12):                                         # the handset, swinging
            s.tube([(-.02, -.11, 0), (.03, 0, 0), (-.02, .11, 0)], .024, "black", 5)
            s.ball(.04, (-.03, .12, 0), "black", (1.2, .8, 1), 6, 3)
            s.ball(.04, (-.03, -.12, 0), "black", (1.2, .8, 1), 6, 3)
        s.box(.3, .05, .24, (.2, .82, -.28), "steel2", skip="")                       # the shelf, a phone book on a chain, a page torn out
        s.box(.22, .06, .2, (.2, .87, -.28), "#c8b43a", rot=(0, 12, 0))
        s.text("CALL HOME", .1, (0, .62, -.39), "#8a2020", .16)
        s.lamp(0, 2.05, .1, "cool", 1.7, 3)
        s.lamp(0, 1.2, 1.1, "cool", .8, 3)
        s.halo(0, 1.9, .5, "#bfe4ff", 3.4, .36)
    for k, (x, col, name) in enumerate(((.35, "#a5322c", "NEWS"), (1.05, "#2c558c", "HERALD"), (1.78, "#b59a34", "WANT ADS"))):   # newspaper boxes
        with s.at(x + .3, Y, 0, ry=R.uniform(-6, 6), rz=(0, 0, 5)[k]):
            for sx in (-.2, .2):
                s.box(.05, .3, .36, (sx, 0, 0), "iron")
            s.box(.54, .82, .46, (0, .28, 0), col, j=.05, taper=(1, .92))
            s.panel(.4, .34, (0, .84, .222), "#1a1e20")
            s.panel(.36, .28, (0, .84, .226), "paper")
            s.text(("LOCAL TEEN", "SHERIFF:", "FOR SALE")[k], .06, (0, .9, .23), "ink", .2, fit=.32)
            s.text(("STILL MISSING", "NO COMMENT", "CHEAP")[k], .05, (0, .82, .23), "ink", .2, fit=.32)
            s.panel(.2, .1, (0, .75, .23), "#7a776e")
            s.text(name, .1, (0, .46, .232), "white", .18, fit=.44)
            s.box(.14, .2, .08, (.16, 1.08, -.08), "steel2")
    s.papers(9, 1.9, 1.3, Y + .012, s=.17)
    s.box(.4, .2, .3, (2.0, Y, 1.0), "paper", rot=(0, 25, 0), j=.05)                  # a bundle never cut open
    s.line((1.8, Y + .206, 1.06), (2.2, Y + .206, .9), .03, "brown")
    with s.at(-2.15, 0, 1.1):                                                        # a bollard somebody hit
        s.cyl(.1, .1, .95, (0, 0, 0), "mustard", 7, rot=(8, 0, 12), top="mustard")
    for x, z in ((-2.3, -1.6), (2.3, -1.5), (.2, 1.7), (2.35, .3)):
        s.weeds(x, z, Y - .05, 4, .35)
    s.leaves(8, 2.2, 1.5, Y + .01)


# ---- the substation ----------------------------------------------------------------------------------------------------------
@building("substation", (2, 1), lambda sh: (block(sh, 1.9, 1.5, 2.9, -2.8, -.9), block(sh, 1.9, 1.5, 2.9, 2.4, -.9), block(sh, 11.2, .3, .3, 0, -1.9, 6.0), block(sh, .5, .5, 6.1, -5.0, -1.9), block(sh, .5, .5, 6.1, 5.0, -1.9)))
def substation(s):
    """The yard behind its wire. LIVE: the breaker box's lamp (x -2.98, y 1.8, z 3.0) and the arcs at the three hung
    insulators (x -2.6, 0, 2.6; y 5.35, z -1.9)."""
    s.ground(13.1, 6.4, "gravel", Y, 1.3, .16, side="#55524a")
    fx, zb, zf, gate = 6.2, -2.9, 2.55, 1.6
    for a, b in (((-fx, zb), (fx, zb)), ((-fx, zf), (-fx, zb)), ((fx, zb), (fx, zf)), ((-fx, zf), (-gate, zf)), ((gate, zf), (fx, zf))):
        with s.at(0, Y, 0):
            s.chainlink(a, b, 2.3)
    with s.at(0, Y, zf):                                                              # the gates, chained
        for sx in (-1, 1):
            for x in (sx * .06, sx * (gate - .08)):
                s.tube([(x, .1, 0), (x, 2.2, 0)], .035, "steel2", 5)
            for y in (.12, 1.15, 2.2):
                s.tube([(sx * .06, y, 0), (sx * (gate - .08), y, 0)], .03, "steel2", 4)
            for k in range(7):
                x = sx * (.1 + k * .2)
                s.line((x, .12, 0), (x + sx * .5 if k < 5 else x, 1.15, 0), .012, "steel2")
                s.line((x + (sx * .5 if k < 5 else 0), 1.15, 0), (x, 2.2, 0), .012, "steel2")
        s.rope((-.2, 1.2, .05), (.2, 1.2, .05), .12, .02, "steel", 5, 4)
        s.box(.13, .16, .06, (.02, .98, .06), "brass")
        s.box(1.1, .62, .03, (-.82, 1.3, .06), "#e8e4d8", skip="")
        s.panel(1.02, .2, (-.82, 1.78, .078), "#b81e1e")
        s.text("DANGER", .13, (-.82, 1.72, .084), "white", .18)
        s.text("HIGH VOLTAGE", .09, (-.82, 1.55, .08), "ink", .18)
        s.face([(-.9, 1.5, .08), (-.76, 1.44, .08), (-.8, 1.42, .08), (-.72, 1.33, .08), (-.9, 1.42, .08), (-.84, 1.44, .08)], "#b81e1e", "flat")
        s.box(1.2, .42, .03, (.85, 1.35, .06), "#e8e4d0", skip="")
        s.text("HAWTHORN P.U.D.", .1, (.85, 1.6, .08), "ink", .16, fit=1.05)
        s.text("SUBSTATION 7", .1, (.85, 1.43, .08), "ink", .16, fit=1.05)
    for tx, broken in ((-2.8, 0), (2.4, 1)):                                          # the transformers
        with s.at(tx, Y, -.9):
            s.box(2.6, .22, 2.1, (0, 0, 0), "stone", j=.06)
            s.box(1.8, 1.8, 1.3, (0, .22, 0), "#5e6a5b", j=.05)
            s.box(1.95, .1, 1.45, (0, 2.02, 0), "#4e594b", skip="")
            for sx in (-1, 1):                                                        # radiator fins either side
                for k in range(7):
                    s.box(.26, 1.35, .05, (sx * 1.05, .42, -.54 + k * .18), jit(C("#56624f"), .08), skip="b")
                s.tube([(sx * 1.02, 1.82, -.6), (sx * 1.02, 1.82, .6)], .05, "#4e594b", 5)
            s.cyl(.24, .24, 1.5, (-.75, 2.55, -.45), "#5e6a5b", 8, rot=(0, 0, -90), caps="tb")          # the oil drum on top
            for x in (-.55, .55):
                s.bar((x, 2.12, -.45), (x, 2.4, -.45), .08, "#4e594b")
            for x in (-.55, 0, .55):                                                  # bushings
                s.lathe((x, 2.12, .25), [(.1, 0), (.1, .1), (.17, .13), (.1, .2), (.16, .26), (.09, .33), (.15, .39), (.08, .46), (.05, .7)], "#8a4a2c", 8)
            s.box(.5, .7, .16, (.4, .7, .73), "#6f7a68", skip="k")
            s.panel(.16, .16, (.32, 1.18, .812), "#e8e8dc")
            s.splat(.9, .5, (.5, -.0 + .012, 1.3), "#1c1a17", 9)                             # oil
            if broken:                                                                # burst once: scorched, patched
                s.panel(.9, .7, (-.3, 1.3, .656), "char")
                s.box(.8, .5, .04, (-.3, 1.05, .67), "#7d6f5c", rot=(0, 0, 4), skip="k")
    gz, gx, gh = -1.9, 5.0, 6.0                                                        # the gantry
    with s.at(0, Y, gz):
        for x in (-gx, gx):
            f = lambda t, sx, sz: (x + sx * (.42 - .2 * t), gh * t, sz * (.42 - .2 * t))
            for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                s.bar(f(0, sx, sz), f(1, sx, sz), .07, "steel2", caps=False)
            for k in range(6):
                t, u = k / 6, (k + 1) / 6
                for (a, b), (c, d) in (((-1, 1), (1, 1)), ((1, -1), (-1, -1)), ((1, 1), (1, -1)), ((-1, -1), (-1, 1))):
                    s.line(f(t, a, b), f(u, c, d), .035, "steel2")
            s.box(.9, .2, .9, (x, 0, 0), "stone")
        for z in (-.18, .18):
            for y in (5.8, 6.1):
                s.bar((-gx - .3, y, z), (gx + .3, y, z), .06, "steel2")
        for k in range(14):
            x = -gx + k * 2 * gx / 13
            s.line((x, 5.8, .18), (x + .38, 6.1, .18), .03, "steel2")
            s.line((x, 5.8, -.18), (x + .38, 6.1, -.18), .03, "steel2")
        for x in (-2.6, 0, 2.6):                                                       # strings of glass insulators
            s.lathe((x, 5.0, 0), [(.03, 0), (.14, .08), (.05, .14), (.14, .22), (.05, .28), (.14, .36), (.03, .45), (.03, .8)], "#8fb0a4", 7)
            s.rope((x, 5.0, 0), (x * .3 + (-2.8 if x < 1 else 2.4), 2.82, 1.25), .25, .016, "black", 5)
    s.box(1.3, 1.6, .7, (4.6, Y, 1.3), "#84867a", j=.05)                               # the control cabinet, ajar, wires out
    with s.at(4.6, Y, 1.655):
        s.box(.6, 1.35, .03, (.95, .12, .18), "#8f9184", rot=(0, -35, 0), skip="")
        s.panel(.56, 1.3, (.3, .8, .003), "#1a1c1a")
        for k in range(5):
            s.tube([(.1 + k * .09, 1.2 - k * .1, .0), (.15 + k * .08, .9, .1), (.05 + k * .1, .5 + k * .1, .02)], .01, ("red", "black", "mustard", "teal", "white")[k], 3)
    for k in range(8):                                                                 # the cable trench's lids, one lifted
        with s.at(-3.6 + k * .75, Y, .75, rz=0 if k != 5 else 14):
            s.box(.7, .06, .5, (0, 0, 0), jit(C("stone"), .1))
    with s.at(-2.8, Y, 2.85):                                                           # the breaker box by the gate
        s.box(.1, 2.0, .1, (0, 0, -.12), "steel2")
        s.box(.8, 1.05, .3, (0, 1.0, 0), "#6f7a70", j=.04, skip="")
        s.box(.88, .06, .42, (0, 2.05, .02), "#59645a", rot=(6, 0, 0), skip="")
        s.box(.09, .4, .08, (.2, 1.3, .18), "iron", skip="k")
        s.box(.16, .1, .12, (.2, 1.66, .2), "red", skip="")
        s.panel(.5, .12, (0, 1.95, .155), "#202020")
        s.text("MAIN BREAKER", .06, (0, 1.92, .16), "#ffe040", .18, fit=.46)
        s.box(.1, .1, .03, (-.18, 1.6, .15), "iron", skip="k")
        s.tube([(0, 1.0, -.05), (0, .1, -.05)], .04, "steel2", 5)
        s.text("ON", .07, (.2, 1.8, .155), "white", .2)
    s.cyl(.42, .42, .9, (5.6, Y, -.4), "#4a5a6a", 9, top="#5a6a7a")                          # a drum; a dead crow under the wires
    s.crow(.8, Y + .02, .1, 40)
    for _ in range(12):
        s.weeds(R.uniform(-6, 6), R.choice((-2.7, 2.75, 2.3)), Y, 4, .5)
    s.leaves(10, 6, 2.8, Y + .01)


# ---- the grange hall ------------------------------------------------------------------------------------------------------------
@building("grange", (3, 2), lambda sh: (block(sh, 15.4, 7.2, 4.4, 0, -.8), ridge(sh, 16, 8, 4.5, 3.0, 0, -.8), block(sh, 1.7, 1.7, 9.0, 0, -.8)))
def grange(s):
    """HAWTHORN GRANGE No. 412: potlucks, bingo, and tonight's meeting about the missing."""
    s.ground(20.0, 13.2, "#3c4433", .1, 1.9, .14)
    W, D, H, z0, y0 = 15.4, 7.2, 4.0, -.8, .5
    F = z0 + D / 2
    s.ribbon([(0, F + .8), (.2, 5), (0, 6.55)], [2.2, 2.0, 2.4], .115, "#6b6658")               # the gravel walk
    s.ribbon([(2.5, 5.6), (6, 5.2), (9.9, 5.4)], [1.6, 2.6, 2.6], .112, "#564b3a")                # where they park
    with s.at(0, 0, z0):
        s.box(W + .1, y0, D + .1, (0, 0, 0), "stone2", j=.05, skip="bt")
        win = [(1.0, 2.2), (3.1, 4.3), (5.2, 6.4)]
        win += [(W - b, W - a) for a, b in win[::-1]]
        for side, L in (("f", W), ("k", W)):
            with s.wall(side, W, D, y0):
                holes = [(a, b, 1.0, 3.0) for a, b in win]
                if side == "f":
                    holes.append((W / 2 - 1.0, W / 2 + 1.0, 0, 2.6))
                s.siding(W, 0, H, "clap", holes, .29, j=.06, worn=.12)
                for k, (a, b) in enumerate(win):
                    look = ("dark", "lit", "dark", "lit", "dark", "boarded")[k] if side == "f" else ("dark", "boarded", "dark", "dark", "broken", "dark")[k]
                    s.window(b - a, 2.0, ((a + b) / 2, 1.0, 0), look, bars=(2, 4), curtain="linen2" if k == 1 else None)
                    if look == "lit":
                        s.lamp((a + b) / 2, 1.8, .8, "warm", 1.0, 2.6)
                        s.halo((a + b) / 2, 2.0, .5, "#ffc070", 2.8, .26)
                for x in (0, W):
                    s.box(.2, H, .08, (x + (.1 if x == 0 else -.1), 0, .04), "white2", skip="bk")
        for side in "lr":
            with s.wall(side, W, D, y0):
                s.siding(D, 0, H, "clap", [(1.2, 2.3, 1, 2.8)], .29, j=.06, worn=.16)
                s.window(1.1, 1.8, (1.75, 1.0, 0), "dark", bars=(2, 4))
                g = lambda y: (D / 2 * (y - H) / 3.0, D - D / 2 * (y - H) / 3.0)
                s.siding(D, H, H + 2.75, "clap", (), .29, j=.06, gable=g)
                s.lathe((D / 2, H + 1.1, .02), [(.5, 0), (.5, .06), (.4, .07)], "white2", 10, rot=(90, 0, 0))
                s.lathe((D / 2, H + 1.1, .06), [(.4, 0), (.02, .0)], "#22201d", 10, rot=(90, 0, 0), top=False)
                if side == "r":
                    s.door(1.0, 2.1, (5.2, 0, 0), "barn2", look="plank")
                    for k in range(3):
                        s.box(1.4, .17, .32, (5.2, -.17 * (k + 1), .2 + k * .3), "stone", skip="k")
                    s.box(.6, .9, .4, (3.6, -.4, .25), "#8b8d88", j=.05)                    # propane
        s.gabled(W + .8, D + 1.0, H + y0, 3.0, "slate", 7, 15, moss=.16, gone=.04, trim="white2")
        # The belfry, its bell; a weathercock bent over.
        with s.at(0, H + y0 + 2.3, 0):
            s.box(1.7, 1.2, 1.7, (0, 0, 0), "clap", j=.05)
            s.box(1.9, .1, 1.9, (0, 1.2, 0), "white2", skip="")
            for x in (-.72, .72):
                for z in (-.72, .72):
                    s.box(.17, 1.3, .17, (x, 1.3, z), "white2", skip="bt")
            s.lathe((0, 1.65, 0), [(.42, 0), (.34, .1), (.27, .45), (.1, .6)], "brass2", 9)
            s.box(1.5, .1, .1, (0, 2.3, 0), "oak2", skip="")
            for k in range(4):
                with s.at(0, 2.6, 0, ry=90 * k):
                    s.roof((-1.1, 0, 1.1), (1.1, 0, 1.1), (.02, 1.6, 0.02), (-.02, 1.6, .02), 4, 3, "slate")
                    s.face([(1.1, -.0, 1.1), (-1.1, -.0, 1.1), (0, .1, 0)], "soot", "flat")
            with s.at(0, 4.1, 0, rz=16):
                s.cyl(.03, .03, .9, (0, 0, 0), "iron", 4)
                s.leaf([(-.4, .6, 0), (.05, .5, 0), (.35, .85, 0), (.12, .78, 0), (-.1, .95, 0), (-.2, .74, 0)], "rust", None)
    # The front: steps, porch, double doors, the lamp, the name, the board of the missing.
    with s.at(0, 0, F):
        s.box(3.6, y0, 1.7, (0, 0, .85), "grey", j=.05)
        for k in range(8):
            s.box(.42, .03, 1.75, (-1.58 + k * .452, y0, .86), jit(C("grey"), .14), skip="b")
        for k in range(2):
            s.box(2.6, y0 - .17 * (k + 1), .32, (0, 0, 1.86 + k * .32), jit(C("grey2"), .08))
        for x in (-1.65, 1.65):
            s.box(.16, 2.7, .16, (x, y0, 1.6), "white2", skip="bt")
            s.bar((x, y0 + .9, 1.6), (x, y0 + .9, .05), .07, "white2")
            for k in range(4):
                s.bar((x, y0 + .1, .3 + k * .34), (x, y0 + .88, .3 + k * .34), .04, "white2", caps=False)
        with s.at(0, y0 + 2.7, .85):
            with s.at(0, 0, 0, ry=90):
                s.gabled(2.1, 4.0, .1, .9, "slate", 3, 3, trim="white2", moss=.2)
            s.face([(-1.9, .1, .98), (1.9, .1, .98), (0, .95, .98)], "clap")
            s.box(3.8, .14, .1, (0, -.02, .98), "white2", skip="")
            s.lathe((0, .35, 1.0), [(.22, 0), (.22, .04)], "brass2", 9, rot=(90, 0, 0))
            s.text("P H", .16, (0, .27, 1.05), "barn2", .2)
        with s.at(0, y0, 0):
            for sx in (-1, 1):
                s.door(.92, 2.5, (sx * .48, 0, 0), "barn2", trim="white2", look="panel", knob=-sx)
            s.box(.18, .26, .16, (1.3, 2.05, .1), "iron")
            s.panel(.14, .18, (1.3, 2.2, .185), glow("lamp"), kind="glow")
            s.lamp(1.2, 2.2, .5, "warm", 1.6, 3)
            s.halo(1.3, 2.2, .4, "#ffc070", 3, .4)
            s.panel(.4, .5, (-.48, 1.5, .08), "paper")
            s.text("TONIGHT", .07, (-.48, 1.62, .086), "ink", .2)
            s.text("8 PM", .09, (-.48, 1.48, .086), "red", .2)
        s.box(6.0, .56, .06, (-4.1 + 8.2, y0 + 3.2, .06), "white2", skip="k")
        s.text("HAWTHORN GRANGE No. 412", .26, (4.1, y0 + 3.36, .1), "#23322a", .17, fit=5.6)
        with s.at(-4.4, 0, 1.5, ry=6):                                             # the notice board
            for x in (-1.35, 1.35):
                s.box(.12, 2.3, .12, (x, 0, 0), "oak2")
            s.box(2.7, 1.55, .08, (0, .65, 0), "#7c5f3c", skip="")
            s.box(3.0, .1, .34, (0, 2.24, 0), "shake", rot=(8, 0, 0), skip="")
            for k in range(8):                                                     # MISSING, eight times
                x, y = -1.02 + (k % 4) * .68, 1.78 - (k // 4) * .74
                a = R.uniform(-5, 5)
                s.panel(.52, .64, (x, y, .05), "paper" if k % 3 else "#cfc59c", rot=(0, 0, a))
                s.text("MISSING", .075, (x, y + .2, .056), "#a02020" if k % 2 else "ink", .2, fit=.44)
                s.panel(.28, .26, (x, y + .02, .056), jit(C("#7f7b70"), .2), rot=(0, 0, a))
                s.ball(.055, (x, y + .06, .055), "#4a463f", (1, 1.2, .2), 6, 3)
                s.panel(.3, .025, (x, y - .2, .056), "#8a8578")
        s.papers(5, 4, 1.4, .115)
    # The yard: a trestle table left out, folding chairs, the flag down, picket corner, a pickup's worth of pumpkins.
    with s.at(-7.6, .1, 4.9, ry=14):
        s.box(2.4, .06, .8, (0, .72, 0), "pine2", skip="")
        for x in (-.95, .95):
            s.bar((x - .1, 0, -.3), (x, .72, .3), .05, "iron2")
            s.bar((x - .1, 0, .3), (x, .72, -.3), .05, "iron2")
        s.cyl(.2, .2, .34, (-.7, .78, 0), "steel", 9, top="iron2")                    # the coffee urn, cups
        for k in range(5):
            s.cyl(.035, .045, .09, (-.2 + k * .14, .78, R.uniform(-.2, .25)), "white", 5, rot=(0, 0, 90 if k == 3 else 0), caps="")
        s.chair((-.6, 0, 1.0), 170, "iron2", back=1)
        s.chair((.9, .02, 1.3), 60, "iron2", back=1, tilt=(-86, 0))
    with s.at(8.3, .1, 1.6):
        s.cyl(.07, .05, 7.4, (0, 0, 0), "white2", 6)
        s.ball(.1, (0, 7.45, 0), "brass", n=6, m=4)
        s.leaf([(.05, 5.0, 0), (.5, 4.6, .1), (.42, 3.9, .04), (.12, 3.7, .0), (.05, 3.8, 0)], "#7a3034", None)
        s.leaf([(.05, 5.35, 0), (.4, 5.05, .08), (.5, 4.6, .1), (.05, 5.0, 0)], "#33425e", None)
        for k in range(6):
            s.rock(.16, (math.sin(k) * .4, .04, math.cos(k) * .4), "#b7b4a8", n=5, m=3)
    for k in range(5):
        s.lathe((6.2 + (k % 3) * .55, .08, 3.4 + (k // 3) * .5), [(.12, 0), (.27, .1), (.27, .24), (.1, .36), (.03, .33)], "#a8602a", 8)
    for a, b in (((-9.8, 6.4), (-5.2, 6.4)), ((-9.8, -1), (-9.8, 6.4))):
        with s.at(0, .1, 0):
            s.fence(b if a[0] == b[0] else a, a if a[0] == b[0] else b, .95, "clap2", .24)
    for _ in range(26):
        s.weeds(R.uniform(-9.7, 9.7), R.choice((R.uniform(-6.4, -4.8), R.uniform(3.4, 6.4))), .1, 4, .45)
    s.leaves(34, 9.6, 6.3, .11)


# ---- the rectory -----------------------------------------------------------------------------------------------------------------
@building("rectory", (2, 2), lambda sh: (block(sh, 8.4, 6.8, 5.6, -.6, -1.3), ridge(sh, 9, 7.6, 5.6, 3.2, -.6, -1.3), block(sh, 1.9, 1.9, 9.4, 3.4, -1.9)))
def rectory(s):
    """St. Jude's: the last priest left by the window. LIVE: the bell rope swings (from x 2.9, y 6.9, z -.8)."""
    s.ground(13.2, 13.2, "#33362c", .1, 1.7, .16)
    W, D, H, z0, x0, y0 = 8.4, 6.8, 5.0, -1.3, -.6, .5
    s.ribbon([(-.6, 2.6), (-.4, 4.4), (-.9, 6.55)], [1.5, 1.2, 1.7], .112, "#5d594e")
    with s.at(x0, 0, z0):
        s.box(W + .1, y0, D + .1, (0, 0, 0), "stone2", j=.06, skip="bt")
        col = "#8c8674"
        F = [(.9, 2.1, .9, 2.5), (6.3, 7.5, .9, 2.5), (.9, 2.1, 3.3, 4.6), (3.6, 4.8, 3.3, 4.6), (6.3, 7.5, 3.3, 4.6), (3.65, 4.75, 0, 2.3)]
        for side, L in (("f", W), ("k", W), ("l", D), ("r", D)):
            with s.wall(side, W, D, y0):
                holes = F if side == "f" else [(1.4, 2.5, .9, 2.4), (4.3, 5.4, .9, 2.4), (1.4, 2.5, 3.3, 4.5)]
                s.siding(L, 0, H, col, holes, .3, j=.1, worn=.3, bare="grey2")
                for x in (.09, L - .09):
                    s.box(.18, H, .07, (x, 0, .035), "#6d6757", skip="bkt")
                if side in "lr":
                    g = lambda y: (D / 2 * (y - H) / 3.1, D - D / 2 * (y - H) / 3.1)
                    s.siding(D, H, H + 2.9, col, (), .3, j=.1, worn=.3, gable=g)
                    s.window(.7, .9, (D / 2, H + .7, 0), "empty", trim="#6d6757", bars=(2, 2))
                if side == "f":
                    looks = ("boarded", "boarded", "broken", "dark", "boarded")
                    for q, look in zip(F[:5], looks):
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), look, trim="#6d6757")
                    s.face([(3.72, 3.4, .02), (4.0, 3.4, .02), (3.95, 4.3, .02), (3.8, 4.35, .02)], "#6d7070", "flat")   # someone at the window
                    s.ball(.12, (3.87, 4.2, .02), "#8a8d8a", (1, 1.25, .1), 7, 4)
                    s.door(1.05, 2.25, (4.2, 0, 0), "#3f2a20", trim="#6d6757", look="panel")
                    for a in (12, -9):
                        s.box(1.5, .17, .05, (4.2, 1.0 if a > 0 else 1.7, .1), jit(C("ply"), .1), rot=(0, 0, a), skip="k")
                    s.text("GOD IS NOT HERE", .2, (4.2, 2.62, .03), "#5a1512", .15, fit=2.4)
                else:
                    for k, q in enumerate(holes):
                        s.window(q[1] - q[0], q[3] - q[2], ((q[0] + q[1]) / 2, q[2], 0), ("dark", "broken", "boarded", "dark", "dark", "broken")[k + (3 if side == "l" else 0)], trim="#6d6757")
        s.gabled(W + .8, D + .9, H + y0, 3.1, "#37332e", 7, 9, moss=.2, gone=.1, trim="#6d6757")
        s.box(.8, 3.0, .7, (-2.6, H + y0 + .9, -1.2), "brick", j=.05)
        s.box(.95, .14, .85, (-2.6, H + y0 + 3.9, -1.2), "brick2", skip="")
        # The porch: its roof hanging by one post.
        s.box(3.4, y0 - .06, 1.7, (0, 0, D / 2 + .85), "grey2", j=.08)
        for k in range(8):
            if k != 5:
                s.box(.4, .05, 1.76, (-1.48 + k * .424, y0 - .05, D / 2 + .87), jit(C("grey"), .2), skip="b")
        for k in range(2):
            s.box(1.5, .16 * (2 - k), .32, (0, 0, D / 2 + 1.86 + k * .32), "stone", j=.08)
        s.box(.15, 2.5, .15, (-1.55, y0, D / 2 + 1.55), "#6d6757", skip="bt")
        s.box(.15, 1.5, .15, (1.5, y0, D / 2 + 1.7), "#6d6757", rot=(12, 0, 30), skip="b")
        with s.at(0, y0 + 2.75, D / 2 + .1, rx=14, rz=-9):
            s.roof((-1.9, -.1, 1.9), (1.9, -.1, 1.9), (1.9, .35, 0), (-1.9, .35, 0), 3, 5, "#37332e", gone=.2, moss=.3)
            s.face([(1.9, -.14, 1.9), (-1.9, -.14, 1.9), (-1.9, .31, 0), (1.9, .31, 0)], "soot", "flat")
    # The steeple, out of true; the bell still in it.
    with s.at(3.45, 0, -1.9, rz=-3.4):
        for a in range(4):
            with s.at(0, 0, 0, ry=90 * a), s.at(-.95, 0, .95):
                s.siding(1.9, 0, 6.4, "#7d7867", (), .32, j=.12, worn=.3, bare="grey2")
                s.box(.2, 9.0, .08, (.1, 0, .04), "#6d6757", skip="bk")
        s.box(2.2, .16, 2.2, (0, 6.4, 0), "#6d6757", skip="")
        s.box(1.7, .05, 1.7, (0, 6.56, 0), "soot")
        for sx in (-.86, .86):
            for sz in (-.86, .86):
                s.box(.2, 2.3, .2, (sx, 6.56, sz), "#7d7867", skip="bt")
        s.lathe((0, 7.15, 0), [(.56, 0), (.44, .12), (.34, .62), (.13, .82)], "brass2", 9)
        s.box(1.7, .13, .13, (0, 8.0, 0), "oak2", skip="")
        for k in range(4):
            with s.at(0, 8.8, 0, ry=90 * k):
                s.roof((-1.25, 0, 1.25), (1.25, 0, 1.25), (.03, 3.6, .03), (-.03, 3.6, .03), 6, 4, "#37332e", gone=.12, moss=.14)
                s.face([(1.25, 0, 1.25), (-1.25, 0, 1.25), (0, .15, 0)], "soot", "flat")
        s.box(.07, 1.0, .07, (0, 12.2, 0), "iron", rot=(0, 0, 14))                                # the cross, tipped
        s.box(.5, .07, .07, (-.14, 12.75, 0), "iron", rot=(0, 0, 14), skip="")
        for k in range(3):
            s.crow(-.7 + k * .6, 8.8 + .25, 1.28 - k * .05, 80 * k)
    # The yard: a stone angel's plinth with nothing on it, a cold font, graves nobody marked, a dead tree, an iron fence.
    with s.at(-4.9, .1, 4.6):
        s.lathe((0, 0, 0), [(.45, 0), (.45, .12), (.2, .2), (.17, .75), (.46, .95), (.5, 1.1)], "stone", 8, top=False)
        s.lathe((0, 0, 0), [(.5, 1.1), (.42, 1.1), (.1, .98)], "#3a1512", 8)
    for k in range(4):
        with s.at(2.4 + k * 1.15, .1, 4.3 + (k % 2) * .5, ry=R.uniform(-8, 8)):
            s.ball(.42, (0, -.08, .6), "dirt", (.8, .5, 1.7), 7, 3, half=True, rough=.3)
            s.box(.08, .9, .07, (0, 0, -.3), "grey2", rot=(R.uniform(-8, 8), 0, R.uniform(-12, 12)))
            s.box(.5, .08, .07, (0, .58, -.3), "grey2", rot=(0, 0, R.uniform(-14, 14)), skip="")
    with s.at(5.4, .1, 2.0):
        s.box(.5, .3, .09, (.5, 0, .7), "steel2", rot=(70, 40, 0), skip="")                        # a spade left in the last one
        s.bar((.55, .1, .72), (.9, 1.25, .5), .045, "oak2")
    s.trunk([(-5.6, 0, -3.8), (-5.5, 1.8, -3.7), (-5.2, 3.6, -3.9)], .3, .16, "#4b453c", 7)
    for a, h, L in ((20, 3.4, 2.3), (150, 3.0, 1.7), (260, 2.6, 1.1), (80, 2.2, 1.6), (320, 3.5, 1.5)):
        with s.at(-5.3, h, -3.8, ry=a):
            s.tube([(0, 0, 0), (0, .5, L * .4), (.2, .7, L * .7)], .09, "#4b453c", 4, r1=.03)
            s.tube([(0, .5, L * .4), (-.3, 1.2, L * .6)], .04, "#4b453c", 3, r1=.012)
    for a, b in (((-6.4, 6.4), (-2.0, 6.4)), ((.4, 6.4), (6.4, 6.4)), ((6.4, 6.4), (6.4, 1.0))):
        L = math.dist(a, b)
        with s.at(a[0], .1, a[1], ry=-math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
            for y in (.2, 1.0):
                s.box(L, .05, .04, (L / 2, y, 0), "iron", skip="")
            for k in range(int(L / .36) + 1):
                if R.random() > .07:
                    s.box(.035, 1.25, .035, (k * .36, 0, 0), "iron", rot=(R.uniform(-3, 3), 0, R.uniform(-3, 3)), skip="b", taper=.4)
    for _ in range(22):
        s.weeds(R.uniform(-6.3, 6.3), R.uniform(2.6, 6.3), .1, 4, .5)
    s.leaves(24, 6.2, 6.2, .11)


# ---- the burned house ------------------------------------------------------------------------------------------------------------------
@building("burned-house", (2, 2), lambda sh: (block(sh, 7.6, 6.6, .7, -1.6, -1.4), block(sh, 7.6, .4, 3.2, -1.6, -4.6), block(sh, .4, 4.6, 2.6, -5.3, -2.4), block(sh, 1.4, 1.2, 7.4, 1.2, -3.4)))
def burned_house(s):
    """The Alder place: what the fire left. LIVE: a swing on the frame beside it still goes (x 3.9, y 2.65, z 1.0)."""
    s.ground(13.2, 13.2, "#2a2621", .1, 1.7, .2)
    s.splat(5.4, 4.8, (-1.6, .108, -1.2), "#1b1816", 14, .2)
    W, D, z0, x0 = 7.6, 6.6, -1.4, -1.6
    with s.at(x0, .1, z0):
        s.box(W, .55, D, (0, 0, 0), "stone2", j=.08, top="#191614")
        with s.at(0, .55, 0):
            for k in range(11):                                              # the floor: joists, what boards are left
                x = -W / 2 + .4 + k * .68
                s.box(.1, .1, D - .3, (x, 0, 0), "char")
            for k in range(20):
                x, z = R.uniform(-W / 2 + .8, W / 2 - .8), R.uniform(-D / 2 + .5, D / 2 - .5)
                s.box(R.uniform(.9, 2.0), .03, .22, (x, .1, z), jit(C("ash"), .25), rot=(R.uniform(-4, 4), R.uniform(-6, 6), R.uniform(-3, 3)), skip="b")
            def stud(x, z, h, t=.13):
                s.box(t, h, t, (x, 0, z), jit(C("char"), .3), rot=(R.uniform(-3, 3), 0, R.uniform(-3, 3)), taper=.6, skip="b")
            for side, L, top in (("k", W, 3.2), ("l", D, 2.7), ("f", W, 1.3), ("r", D, .9)):
                with s.wall(side, W, D):
                    n = round(L / .62)
                    hs = [max(.25, top * (1 - .75 * (k / n) ** 1.4) + R.uniform(-.3, .3)) for k in range(n + 1)]
                    for k in range(n + 1):
                        s.box(.12, hs[k], .12, (min(L - .07, max(.07, k * L / n)), 0, -.07), jit(C("char"), .3), rot=(R.uniform(-2, 2), 0, R.uniform(-3, 3)), taper=.6)
                    if side in "kl":                                          # blistered siding still on it, a window's hole
                        for r in range(8):
                            y = .12 + r * .28
                            m = [k for k in range(n) if min(hs[k], hs[k + 1]) > y + .2]
                            if not m or R.random() < .12:
                                continue
                            e = (max(m) + 1) * L / n * R.uniform(.75, 1)
                            if 3 <= r <= 6:
                                for u, v in ((0, 1.3), (2.5, e)):
                                    if v > u + .3:
                                        s.face([(u, y, .03), (v, y, .03), (v, y + .27, .015), (u, y + .27, .015)], mix(C("clap2"), C("char"), R.uniform(.45, .95)))
                            else:
                                s.face([(0, y, .03), (e, y, .03), (e, y + .27, .015), (0, y + .27, .015)], mix(C("clap2"), C("char"), R.uniform(.45, .95)))
                        s.window(1.05, 1.0, (1.9, .95, .02), "empty", trim="ash")
            # The door still stands in its frame, shut; number 13, hardly touched.
            with s.at(-.6, 0, D / 2 - .06):
                s.door(1.0, 2.15, (0, 0, .03), "#7a2a24", trim="char", look="panel")
                s.text("13", .16, (0, 1.72, .1), "brass", .16)
            for a, b, r in (((-3.6, 3.0, -3.1), (.4, .2, .2), .16), ((-1.4, 2.7, -3.1), (2.2, .15, -.6), .15), ((-3.6, 2.3, -.8), (-1.2, .15, 1.9), .13), ((.8, 1.8, -3.1), (3.3, .1, 1.4), .13)):
                s.bar(a, b, r, jit(C("char"), .3))                              # rafters, come down
            for k in range(3):
                s.line((-3.5 + k * 1.3, 2.9 - k * .2, -3.0), (-2.6 + k * 1.3, .3, -.6 + k * .5), .08, "ash")
            # What was in the rooms: a bed's springs, a bath, a stove, a fridge on its back.
            with s.at(-2.4, .1, -1.8, ry=8):
                for x in (-.65, .65):
                    s.tube([(x, 0, -.95), (x, 1.05, -.95)], .03, "rust2", 4)
                    s.tube([(x, 0, .95), (x, .7, .95)], .03, "rust2", 4)
                for y, z in ((1.05, -.95), (.7, -.95), (.7, .95), (.35, .95)):
                    s.bar((-.65, y, z), (.65, y, z), .03, "rust2")
                for k in range(7):
                    s.line((-.65, .36, -.9 + k * .3), (.65, .3 + .06 * (k % 2), -.9 + k * .3), .04, "rust2")
                for k in range(4):
                    s.line((-.6 + k * .4, .34, -.95), (-.6 + k * .4, .34, .95), .04, "rust2")
            with s.at(2.7, .1, 1.9, ry=80):
                s.lathe((0, 0, 0), [(.3, .1), (.42, .3), (.46, .62)], "#a8a69c", 10, sq=1.8, top=False)
                s.lathe((0, 0, 0), [(.46, .62), (.38, .6), (.3, .16)], "#4b4742", 10, sq=1.8)
            s.box(.8, .9, .65, (2.2, .1, -2.4), "#3b3a38", j=.1)
            for sx in (-.2, .2):
                s.cyl(.13, .13, .02, (2.2 + sx, 1.0, -2.4), "black", 8)
            s.panel(.55, .4, (2.2, .5, -2.07), "black")
            s.box(.75, .62, 1.6, (.8, .1, .9), "#8f8b80", rot=(0, 24, 0), j=.12)
            s.box(.6, .3, .35, (-1.0, .1, .9), "#231d1a", rot=(0, 40, 0))                      # a rocking horse, nearly
            for _ in range(16):
                s.box(R.uniform(.15, .5), R.uniform(.06, .2), R.uniform(.1, .3), (R.uniform(-3.4, 3.4), .1, R.uniform(-2.9, 2.9)), jit(C("ash"), .5), rot=(R.uniform(-20, 20), R.uniform(0, 180), R.uniform(-20, 20)), skip="b")
            for k in range(4):                                                              # it still smoulders somewhere
                s.face([(-.4 + k * .3, .13, .2), (-.3 + k * .3, .13, .22), (-.33 + k * .3, .13, .08)], glow("ember", .8), "glow")
            s.lamp(0, .3, .2, "ember", .9, 1.6)
            s.halo(0, .4, .2, "#ff6a22", 2.2, .3)
    # The chimney, whole: a hearth hanging open on nothing.
    with s.at(1.2, .1, -3.4):
        for side, L in (("f", 1.5), ("k", 1.5), ("l", 1.2), ("r", 1.2)):
            with s.wall(side, 1.5, 1.2):
                holes = [(.35, 1.15, .75, 1.6)] if side == "f" else ()
                s.bricks(L, 0, 2.6, "#6d3a2c", holes, .3, .5, j=.14)
                s.brickwork(L, 0, 2.6, 9, "#6d3a2c", holes)
        s.recess(.8, .85, .5, (0, .75, .6), "soot", "ash", "black")
        s.box(1.8, .1, .4, (0, 1.72, .66), "char", skip="")
        s.box(1.5, .5, 1.2, (0, 2.6, 0), "#5f3226", taper=(.68, .75), j=.05)
        for side, L in (("f", 1.02), ("k", 1.02), ("l", .9), ("r", .9)):
            with s.wall(side, 1.02, .9, 3.1):
                s.bricks(L, 0, 4.4, "#6d3a2c", (), .37, .5, j=.14)
        s.box(1.2, .2, 1.08, (0, 7.4, 0), "#5f3226", skip="")
        s.cyl(.2, .17, .4, (-.2, 7.6, 0), "#8a5a42", 7, top="black")
        s.crow(.35, 7.62, .1, 200)
        s.cyl(.05, .05, .22, (-.5, 1.82, .7), "#8a8d8a", 6)
    # The yard: a scorched tree, a child's things, the frame of the swing, a mailbox, tape.
    s.trunk([(5.2, 0, -3.9), (5.0, 2.0, -3.8), (5.3, 4.4, -4.0)], .34, .13, "char", 7)
    for a, h, L in ((200, 3.9, 1.5), (300, 3.3, 1.8), (120, 2.8, 1.2), (30, 4.2, 1.2)):
        with s.at(5.15, h, -3.9, ry=a):
            s.tube([(0, 0, 0), (0, .5, L * .5), (.1, .7, L)], .09, "char", 4, r1=.02)
    with s.at(3.9, .1, 1.0):
        for sx in (-1.6, 1.6):
            for z in (-.85, .85):
                s.tube([(sx, 0, z), (sx, 2.62, 0)], .05, "#6d5a48", 5)
        s.tube([(-1.75, 2.62, 0), (1.75, 2.62, 0)], .05, "#6d5a48", 6, caps=True)
        s.line((1.0, 2.6, 0), (1.0, .4, .15), .03, "iron2")                                    # the other hangs by one chain
        s.line((.42, 2.6, 0), (.42, 2.45, 0), .03, "iron2")
        s.box(.55, .05, .24, (1.0, .06, .3), "black", rot=(8, 30, 60), skip="")
        s.splat(.7, .4, (0, .012, 0), "#3b3126", 8)
    with s.at(3.2, .1, 4.4, ry=35):                                                            # a tricycle
        s.tyre((0, .24, .45), (1, 0, 0), .24, .05, 9)
        for sx in (-.25, .25):
            s.tyre((sx, .13, -.35), (1, 0, 0), .13, .05, 8)
        s.tube([(0, .5, .4), (0, .28, -.1), (0, .15, -.35)], .03, "#a03a30", 5)
        s.bar((-.25, .14, -.35), (.25, .14, -.35), .03, "#a03a30")
        s.tube([(0, .24, .45), (0, .66, .36)], .025, "#a03a30", 5)
        s.bar((-.22, .66, .33), (.22, .66, .33), .03, "black")
        s.box(.2, .05, .2, (0, .42, -.12), "black", skip="")
    with s.at(-5.6, .1, 5.7):
        s.box(.1, 1.0, .1, (0, 0, 0), "grey2", rot=(0, 0, -8))
        s.box(.24, .26, .5, (.14, 1.0, 0), "steel2", rot=(0, 0, -8), skip="")
        s.box(.03, .22, .08, (.28, 1.18, -.1), "red", skip="b")
    pts = [(-6.3, 4.6), (-3.2, 5.6), (.6, 5.3), (4.6, 5.9), (6.3, 3.0)]
    for x, z in pts:
        s.box(.07, 1.0, .07, (x, .1, z), "pine", rot=(R.uniform(-8, 8), 0, R.uniform(-8, 8)))
    for a, b in zip(pts, pts[1:]):
        m = ((a[0] + b[0]) / 2, .72, (a[1] + b[1]) / 2)
        s.line((a[0], .98, a[1]), m, .09, "yellow")
        s.line(m, (b[0], .98, b[1]), .09, "yellow")
    for _ in range(18):
        s.weeds(R.uniform(-6.3, 6.3), R.uniform(3.4, 6.3), .1, 4, .42)
    s.leaves(12, 6.2, 6.2, .11)


# ---- the playground ----------------------------------------------------------------------------------------------------------------------
@building("playground", (2, 2), lambda sh: (block(sh, 1.3, 1.3, 2.9, 3.0, 2.9), block(sh, 3.6, .2, .15, 3.5, -2.7, 2.6), block(sh, 3.0, .7, .3, 1.0, 3.0, 1.0)))
def playground(s):
    """LIVE: the merry-go-round turns with nobody on it (its hub at x -2.9, y .3, z -2.4) and one swing goes (x 4.2, y 2.68, z -2.7)."""
    s.ground(13.2, 13.2, "#4e4436", .1, 1.7, .12)
    for x, z, a, b in ((-2.9, -2.4, 2.9, 2.7), (3.5, -2.7, 2.6, 1.9), (.6, 3.0, 3.4, 1.7)):          # bark worn to mud under each
        s.splat(a, b, (x, .108, z), "#5d4f3b", 12, .1)
        s.splat(a * .5, b * .45, (x, .114, z), "#3d3428", 9, .2)
    s.cyl(.24, .3, .2, (-2.9, .1, -2.4), "iron2", 8)
    with s.at(3.5, .1, -2.7):                                                                # the swings
        for sx in (-2.0, 2.0):
            for z in (-.95, .95):
                s.tube([(sx, 0, z), (sx, 2.68, 0)], .05, "#5c7590", 5)
            s.bar((sx, 1.1, -.55), (sx, 1.1, .55), .05, "#5c7590")
        s.tube([(-2.15, 2.68, 0), (2.15, 2.68, 0)], .055, "#5c7590", 6, caps=True)
        for x, tw in ((-.7, 0), (-1.4, 1)):                                                   # one wound over the bar, one still
            if tw:
                for k in range(3):
                    s.tube([(x + k * .13, 2.58, .1), (x + .06 + k * .13, 2.78, 0), (x + .13 + k * .13, 2.58, -.1)], .02, "iron2", 3)
                s.box(.5, .05, .24, (x + .25, 1.85, .1), "black", rot=(0, 0, 24), skip="")
                s.line((x + .05, 2.6, .08), (x + .02, 1.8, .1), .025, "iron2")
                s.line((x + .4, 2.6, .08), (x + .48, 2.0, .1), .025, "iron2")
            else:
                for q in (-.24, .24):
                    s.line((x + q, 2.65, 0), (x + q, .55, 0), .025, "iron2")
                s.box(.55, .05, .24, (x, .52, 0), "black", skip="")
    with s.at(3.0, .1, 2.9):                                                                 # the slide: a rocket's tower
        for sx in (-.55, .55):
            for z in (-.55, .55):
                s.tube([(sx, 0, z), (sx, 2.9, z)], .05, "#b0432f", 5)
        s.box(1.3, .08, 1.3, (0, 1.75, 0), "#b08b35", skip="")
        for k in range(4):
            with s.at(0, 2.9, 0, ry=90 * k):
                s.face([(-.72, 0, .72), (.72, 0, .72), (0, 1.15, 0)], "#5c7590" if k % 2 else "#4c6480")
                s.face([(.72, 0, .72), (-.72, 0, .72), (0, 1.1, 0)], "iron2", "flat")
        s.lathe((0, 4.0, 0), [(.1, 0), (.1, .1), (.01, .5)], "red", 6)
        for y in (2.1, 2.45):
            for z in (-.55, .55):
                s.bar((-.55, y, z), (.55, y, z), .035, "#b0432f")
        for k in range(6):                                                                    # its ladder
            s.bar((.6, .25 + k * .27, -.25), (.6, .25 + k * .27, .25), .04, "#5c7590")
        for z in (-.27, .27):
            s.bar((.6, 0, z), (.6, 2.2, z), .045, "#5c7590")
        n = 8
        c = [(-.62 - 3.4 * k / n, max(.28, 1.8 - 1.55 * min(1, (k / (n - 1)) ** .9))) for k in range(n + 1)]
        for (xa, ya), (xb, yb) in zip(c, c[1:]):
            s.face([(xa, ya, .27), (xa, ya, -.27), (xb, yb, -.27), (xb, yb, .27)][::-1], "steel", "chrome")
            s.face([(xa, ya - .02, -.27), (xa, ya - .02, .27), (xb, yb - .02, .27), (xb, yb - .02, -.27)][::-1], "steel2")
            for z in (-.29, .29):
                s.leaf([(xa, ya - .03, z), (xb, yb - .03, z), (xb, yb + .2, z), (xa, ya + .2, z)], "#b0432f", None)
        for x in (-2.0, -3.5):
            s.tube([(x, 0, 0), (x, .95 if x > -3 else .3, 0)], .04, "#5c7590", 5)
        s.splat(.12, .5, (-3.0, .47, 0), "#4a1412", 7)
    with s.at(-3.6, .1, 3.0):                                                                 # the sandbox
        for a, b in (((-1.5, -1.5), (1.5, -1.5)), ((1.5, -1.5), (1.5, 1.5)), ((1.5, 1.5), (-1.5, 1.5)), ((-1.5, 1.5), (-1.5, -1.5))):
            s.bar((a[0], .13, a[1]), (b[0], .13, b[1]), .26, jit(C("pine2"), .1), .2)
        s.grid(lambda u, v: ((u - .5) * 2.8, .13 + .06 * math.sin(u * 9) * math.cos(v * 7), (.5 - v) * 2.8), 5, 5, "sand", j=.06)
        for k in range(3):                                                                     # a castle; a hand of something coming up under it
            s.lathe((-.5 + k * .34, .14, -.5 + (k % 2) * .2), [(.16, 0), (.12, .24 + .08 * (k == 1)), (.13, .3)], "sand2", 7)
        for k in range(4):
            s.tube([(.5 + k * .08, .12, .45), (.48 + k * .11, .33, .45), (.47 + k * .12, .38, .56)], .025, "bone", 4, r1=.012)
        s.lathe((.9, .2, -.8), [(.11, 0), (.15, .24)], "red", 8, top=False)
        s.tube([(.75, .44, -.8), (.9, .62, -.8), (1.05, .44, -.8)], .012, "white", 3)
        s.box(.1, .02, .3, (-1.0, .2, .8), "blue", rot=(0, 40, 0), skip="")
    with s.at(-.3, .1, .4, ry=20):                                                            # the seesaw
        s.cyl(.1, .1, .5, (0, .42, -.25), "iron2", 6, rot=(90, 0, 0), caps="tb")
        for z in (-.25, .25):
            s.bar((-.3, 0, z), (0, .45, z), .06, "iron2")
            s.bar((.3, 0, z), (0, .45, z), .06, "iron2")
        with s.at(0, .5, 0, rz=13):
            s.box(3.5, .07, .28, (0, 0, 0), "#b08b35", j=.06, skip="")
            for x in (-1.35, 1.35):
                s.tube([(x, .05, -.14), (x, .4, -.14), (x, .4, .14), (x, .05, .14)], .025, "#b0432f", 4)
    with s.at(-5.5, .1, -5.4, ry=35):                                                          # a bench, a coat on it, small shoes
        for k in range(3):
            s.box(1.9, .05, .15, (0, .45, -.17 + k * .18), jit(C("oak2"), .1), skip="")
            s.box(1.9, .15, .05, (0, .58 + k * .2, -.3 - k * .03), jit(C("oak2"), .1), skip="")
        for x in (-.8, .8):
            s.box(.08, .95, .08, (x, 0, -.3), "iron")
            s.box(.08, .45, .08, (x, 0, .16), "iron")
        s.soft(.6, .14, .42, (.4, .5, -.02), "#a8462c", .05, puff=.02)
        for x in (.2, .36):
            s.box(.1, .08, .22, (x, 0, .45), "white", rot=(0, 8, 0), taper=.8)
    with s.at(5.2, .1, 5.2, ry=-20):                                                           # a spring horse
        s.tube([(math.sin(k * 1.3) * .13, .04 + k * .035, math.cos(k * 1.3) * .13) for k in range(13)], .025, "iron2", 4)
        s.ball(.34, (0, .74, 0), "#c9c5b6", (.6, .7, 1.35), 8, 5)
        s.ball(.18, (0, 1.1, .5), "#c9c5b6", (.6, 1.0, 1.35), 7, 4)
        s.box(.14, .4, .24, (0, .8, .33), "#c9c5b6", rot=(18, 0, 0), skip="b")
        s.box(.05, .35, .16, (0, .95, .2), "#7a3a2c", rot=(16, 0, 0), skip="b")
        for sx in (-1, 1):
            s.panel(.05, .05, (sx * .112, 1.15, .56), "black", rot=(0, sx * 90, 0))
        s.bar((-.26, .98, .32), (.26, .98, .32), .035, "red2")
    s.bar((-6.0, .25, 6.2), (-1.4, .25, 6.2), .22, "log")
    s.bar((1.4, .25, 6.2), (6.2, .25, 6.2), .22, "log")
    with s.at(0, .1, 6.2):
        s.box(.1, 1.7, .1, (-1.2, 0, 0), "oak2")
        s.box(1.1, .5, .05, (-1.2, 1.25, .06), "#2f5140", skip="")
        s.text("CLOSED", .14, (-1.2, 1.5, .09), "cream", .17)
        s.text("AT DUSK", .14, (-1.2, 1.3, .09), "cream", .17)
    s.ball(.2, (1.7, .28, 1.0), "#b0432f", n=9, m=6)
    for _ in range(20):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * R.uniform(5.2, 6.3), math.cos(a) * R.uniform(5.2, 6.3), .1, 4, .45)
    s.leaves(34, 6.2, 6.2, .118)


# ---- the memorial --------------------------------------------------------------------------------------------------------------------------
@building("memorial", (1, 1), lambda sh: (block(sh, 2.0, .3, 2.2, 0, -.7), block(sh, 2.4, 1.4, .3, 0, .2)))
def memorial(s):
    """Seven photographs on a school fence. LIVE: six flames, at x -1.05 + .42 k, y .42, z .75 + .16 (k odd)."""
    s.splat(2.5, 1.9, (0, .012, .2), "#4c4536", 12, .15)
    s.splat(1.7, 1.2, (0, .02, .45), "#5d5444", 10, .2)
    with s.at(0, 0, -.75):
        for x in (-1.55, 0, 1.55):
            s.tube([(x, 0, 0), (x, 2.2, 0)], .045, "steel2", 5, caps=True)
        s.tube([(-1.6, 2.15, 0), (1.6, 2.15, 0)], .035, "steel2", 5, caps=True)
        for k in range(11):
            x = -1.55 + k * .31
            s.line((x, .1, 0), (min(1.55, x + 1.0), 2.15, 0), .012, "steel2")
            s.line((x, .1, 0), (max(-1.55, x - 1.0), 2.15, 0), .012, "steel2")
        hair = ("#3a2618", "#b08a4a", "#1c1a18", "#7a3a20", "#5a4632", "#c8a45a", "#2a1e18")
        shirt = ("#a03a30", "#3a6a90", "#c8a030", "#5a7a4a", "#8a5a8a", "#d0ccc0", "#30466a")
        for k, (x, y, w, h) in enumerate(((0, 1.2, .62, .78), (-.78, 1.5, .4, .5), (-.75, .85, .42, .52), (.76, 1.48, .42, .52), (.78, .84, .4, .5), (-1.3, 1.2, .36, .44), (1.32, 1.18, .36, .44))):
            with s.at(x, y, .05, rz=R.uniform(-5, 5)):
                s.box(w, h, .03, (0, 0, 0), "white2" if k else "brass2", skip="")
                s.panel(w * .84, h * .72, (0, h * .54, .02), jit(C("#6d8296"), .25))
                s.panel(w * .5, h * .2, (0, h * .28, .024), shirt[k])
                s.face([(w * .15 * math.sin(a * math.tau / 7), h * .56 + h * .15 * math.cos(a * math.tau / 7), .026) for a in range(7)][::-1], jit(C("#c79a78"), .12), "flat")
                s.face([(-w * .16, h * .6, .03), (w * .16, h * .6, .03), (w * .12, h * .74, .03), (-w * .12, h * .74, .03)], hair[k], "flat")
                s.panel(w * .5, h * .035, (0, h * .1, .02), "ink")
        s.box(2.5, .3, .03, (0, 2.24, .03), "linen", rot=(0, 0, 1.2), skip="")
        s.text("WE ARE STILL LOOKING", .14, (0, 2.32, .05), "#a02020", .18, rot=(0, 0, 1.2), fit=2.3)
        for x, y, c in ((-.33, 1.96, "yellow"), (.4, 1.95, "yellow"), (-1.05, 2.0, "red"), (1.1, 1.75, "yellow")):         # ribbons
            for sx in (-1, 1):
                s.leaf([(x, y, .09), (x + sx * .13, y + .07, .1), (x + sx * .13, y - .05, .1)], c, None)
                s.leaf([(x, y, .09), (x + sx * .03, y - .02, .1), (x + sx * .1, y - .32, .11), (x + sx * .04, y - .34, .11)], mul(C(c), .85), None)
    s.box(2.6, .2, .5, (0, 0, .82), "#4a3626", j=.06)                                             # a plank for the candles
    for k in range(6):
        x, z, h = -1.05 + .42 * k, .75 + .16 * (k % 2), (.12, .17, .09, .14, .17, .1)[k]
        s.lathe((x, .2, z), [(.075, 0), (.08, h * .8), (.05, h * .82)], ("#8a2c30", "white", "#30507a", "white", "#8a2c30", "#4a6a4a")[k], 7)
        s.cyl(.012, .006, .05, (x, .2 + h * .8, z), "black", 3)
        s.face([(x - .02, .2 + h * .86, z + .01), (x + .02, .2 + h * .86, z + .01), (x, .2 + h * .86 + .1, z + .01)], glow("flame"), "glow")
        s.lamp(x, .5, z + .1, "warm", .5, 1.5)
    s.halo(0, .55, .9, "#ffb040", 2.8, .34)
    with s.at(1.55, 0, .5, ry=-28):                                                                # a bear
        s.ball(.24, (0, .24, 0), "#7d5434", (1, 1.1, .85), 8, 5)
        s.ball(.17, (0, .58, .02), "#7d5434", n=8, m=5)
        s.ball(.07, (0, .55, .17), "#b08a5c", n=6, m=3)
        for sx in (-1, 1):
            s.ball(.065, (sx * .13, .72, 0), "#7d5434", n=6, m=3)
            s.ball(.09, (sx * .15, .08, .2), "#7d5434", (.8, .8, 1.4), 6, 4)
            s.ball(.07, (sx * .24, .34, .08), "#7d5434", (.8, 1.4, .8), 6, 4)
            s.panel(.03, .03, (sx * .06, .61, .175), "black")
    for k in range(3):                                                                             # flowers: two bunches gone, one fresh
        with s.at(-1.6 + k * .5, .02, 1.35 + (k % 2) * .2, ry=R.uniform(-60, 60)):
            s.leaf([(-.03, .02, .3), (.03, .02, .3), (.2, .14, -.2), (-.2, .14, -.2)], "#cfd0c4", None)
            for q in range(5):
                s.ball(.06, (-.14 + q * .07, .13, -.24 + (q % 2) * .08), ("#6b5038", "#7a3a2c", "#c84a5a")[k], (1, .8, 1), 5, 3)
    s.box(.5, .5, .06, (.75, 0, 1.45), "#7d9ab0", rot=(-76, 14, 0), skip="")                              # a card, a school shoe, a ball glove
    s.box(.1, .09, .25, (-.6, .02, 1.55), "black", rot=(0, 30, 0), taper=.8)
    s.papers(4, 1.8, 1.1, .024)
    for x, z in ((-2.0, -.6), (2.0, -.7), (2.1, 1.0), (-2.2, .9), (.4, -1.2), (-.9, -1.15)):
        s.weeds(x, z, 0, 5, .42)
    s.leaves(9, 2, 1.5, .024)


# ---- the cairn ------------------------------------------------------------------------------------------------------------------------------
@building("cairn", (1, 1), lambda sh: (block(sh, .9, .9, 2.4, -1.0, .3), block(sh, .8, .8, 1.5, 1.3, -.7), block(sh, 2.0, 1.6, .8, .2, -.3)))
def cairn(s):
    """Stones older than the town; the bones are newer."""
    s.splat(2.9, 2.7, (0, .012, 0), "#3d3a2c", 13, .12)
    s.splat(1.7, 1.5, (.1, .02, .1), "#2d2820", 10, .2)
    for cx, cz, n, r0 in ((-1.1, .35, 7, .6), (1.35, -.85, 5, .52), (.45, 1.6, 4, .42)):
        y = 0
        for k in range(n):
            r = r0 * (1 - k * .11)
            with s.at(cx + R.uniform(-.07, .07), y + r * .33, cz + R.uniform(-.07, .07), ry=R.uniform(0, 360), rz=R.uniform(-6, 6)):
                s.rock(r, (0, 0, 0), jit(C("#7c7a72" if k % 2 else "#696861"), .1), (1.15, .5, .95), 8, 4, moss=.5 if k < 3 else .15, j=.1)
            y += r * .72
    for k in range(9):                                                                                 # the ring they stand in
        a = math.tau * k / 9 + .2
        with s.at(math.sin(a) * 2.45, .05, math.cos(a) * 2.35, ry=R.uniform(0, 360)):
            s.rock(R.uniform(.24, .4), (0, 0, 0), "#6b6a62", (1.1, .8, 1), 6, 4, moss=.4)
    ribs = [(math.radians(200 + k * 24)) for k in range(6)]                                             # the great ribs, leaning in
    for k, a in enumerate(ribs):
        x, z = math.sin(a), math.cos(a)
        h = 2.7 + .5 * math.sin(k * 1.9)
        s.tube([(x * 2.0, -.05, z * 1.8), (x * 2.15, h * .4, z * 1.95), (x * 1.6, h * .8, z * 1.45), (x * .75, h, z * .7)], .14, jit(C("bone"), .1), 6, r1=.035)
    with s.at(.15, .02, .15, ry=18):                                                                       # the skull: long, not a deer's
        s.ball(.3, (0, .24, -.1), "bone", (1, .85, 1.2), 9, 6)
        s.ball(.2, (0, .15, .38), "bone", (.8, .62, 1.7), 8, 5)
        for sx in (-1, 1):
            s.ball(.095, (sx * .16, .27, .13), "black", (.8, 1, .8), 6, 4)
            s.tube([(sx * .2, .42, -.16), (sx * .55, .8, -.3), (sx * .62, 1.25, -.1), (sx * .5, 1.5, .1)], .055, "#8a7a5a", 5, r1=.012)
            s.tube([(sx * .6, 1.05, -.2), (sx * .9, 1.3, -.2)], .035, "#8a7a5a", 4, r1=.01)
            for q in range(4):
                s.lathe((sx * .11, .06, .3 + q * .1), [(.02, 0), (.004, -.06)], "white", 4)
    for k in range(7):                                                                                     # small offerings: teeth, twine figures, a red thread
        a = R.uniform(0, 6.28)
        x, z = math.sin(a) * 1.2, .3 + math.cos(a) * 1.0
        if k % 2:
            s.tube([(x, .03, z), (x + .3, .04, z + .12)], .03, "bone", 5, caps=True)
        else:
            s.line((x, .03, z), (x, .36, z), .035, "oak2")
            s.line((x - .12, .25, z), (x + .12, .22, z), .03, "oak2")
    s.rope((-1.1, 1.5, .8), (1.35, 1.1, -.4), .25, .014, "red2", 7)
    for k in range(5):
        t = .15 + k * .17
        x, y, z = -1.1 + 2.45 * t, 1.5 - .4 * t - 1.0 * t * (1 - t), .8 - 1.2 * t
        s.leaf([(x - .035, y, z), (x + .035, y, z), (x + .02, y - .3, z + .03), (x - .02, y - .26, z)], ("#8a8272", "#7a2c28", "#5c6a5a")[k % 3])
    s.candle((.75, .02, .75), .1, .05, True, "#5a1c1a")
    s.halo(.75, .2, .75, "#ff9040", 1.4, .4)
    s.lamp(.75, .3, .8, "ember", .8, 1.6)
    for _ in range(15):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * R.uniform(1.8, 2.8), math.cos(a) * R.uniform(1.8, 2.7), 0, 4, .5)


# ---- the headless angel ------------------------------------------------------------------------------------------------------------------------
@building("headless-angel", (1, 1), lambda sh: (block(sh, 2.2, 2.2, .35), block(sh, 1.7, 1.7, 1.75), block(sh, .95, .8, 2.3, 0, 0, 1.75), block(sh, 2.5, .25, 1.8, 0, -.55, 2.7)))
def headless_angel(s):
    """Its head lies in the grass, looking down. LIVE: the candle at its feet gutters (x -.5, y .56, z 1.05)."""
    st, dk, pale = "#8b8c81", "#6a6b61", "#b6b3a6"
    s.splat(2.9, 2.8, (0, .012, 0), "#3c402a", 13, .12)
    s.box(2.45, .35, 2.45, (0, 0, 0), dk, j=.08, taper=.97)
    s.box(1.95, .14, 1.95, (0, .35, 0), st, taper=.94)
    s.box(1.72, 1.13, 1.72, (0, .49, 0), st, j=.05, taper=.96, top=dk)
    s.box(2.0, .13, 2.0, (0, 1.61, 0), dk, skip="", taper=.99)
    s.splat(.3, .24, (.8, 1.752, .8), pale, 6)
    with s.at(1.6, 0, 1.4, ry=30, rz=16):
        s.box(.62, .26, .55, (0, .02, 0), st, j=.06, taper=.85)
    s.panel(1.05, .62, (0, 1.03, .85), "#55604f")
    s.text("BELOVED", .16, (0, 1.12, .856), "#9da291", .16)
    s.text("DAUGHTER", .13, (0, .92, .856), "#9da291", .16)
    for x, h in ((-.62, .8), (-.2, .4), (.55, .9), (.7, .6)):                                               # rot down the stone
        s.panel(.08, h, (x, 1.6 - h / 2, .866 if abs(x) > .53 else .87), "#4a4a3d")
    for a, b in (((.62, 1.6), (.45, 1.2)), ((.45, 1.2), (.66, .8)), ((.66, .8), (.5, .5))):
        s.line((a[0], a[1], .875), (b[0], b[1], .875), .03, "#2a2a24")
    y0 = 1.745
    with s.at(0, y0, 0):
        n = 14                                                                                                 # the robe: deep folds to a spread hem
        prof = [(.74, 0), (.66, .25), (.55, .8), (.44, 1.35), (.36, 1.62), (.4, 1.9), (.42, 2.08), (.3, 2.24), (.14, 2.32)]
        def ring(r, y, k):
            a = math.tau * k / n
            f = 1 + (.13 if k % 2 else -.1) * max(0, 1 - y / 1.7)
            return (math.sin(a) * r * f * (1.12 if 1.8 < y < 2.3 else 1), y, math.cos(a) * r * f * (.72 if y > 1.4 else .92))
        for (r0, a0), (r1, a1) in zip(prof, prof[1:]):
            for k in range(n):
                s.face([ring(r0, a0, k), ring(r0, a0, k + 1), ring(r1, a1, k + 1), ring(r1, a1, k)], jit(C(st if k % 2 else dk), .06))
        s.tube([(-.36, 1.5, .1), (0, 1.42, .3), (.36, 1.5, .1)], .05, dk, 5)                                       # a cord
        s.cyl(.13, .12, .16, (0, 2.28, 0), st, 7, caps="")
        s.lathe((0, 2.42, 0), [(.125, 0), (.09, .07), (.05, .02)], pale, 7)                                         # the break
        for k in range(5):
            a = k * 1.3
            s.lathe((math.sin(a) * .07, 2.42, math.cos(a) * .07), [(.04, 0), (.004, R.uniform(.05, .16))], pale, 4)
        s.panel(.07, 1.0, (.03, 1.75, .33), "#3f4033")                                                              # a dark weep
        s.tube([(.4, 2.1, .02), (.52, 1.72, .2), (.12, 1.72, .42), (-.05, 1.9, .42)], .1, st, 6, r1=.06, caps=True)
        s.leaf([(.44, 2.1, .02), (.62, 1.3, .12), (.5, 1.15, .22), (.36, 1.55, .2)], dk, None)                        # the sleeve
        s.tube([(-.4, 2.1, 0), (-.62, 2.4, .1), (-.72, 2.72, .15)], .1, st, 6, caps=True)
        s.lathe((-.72, 2.72, .15), [(.1, 0), (.02, .05)], pale, 6)
        for side in (1, -1):                                                                                       # the wings, feather by feather
            with s.at(.16 * side, 1.72, -.24, ry=side * 30):
                bone_ = [(0, .2), (.5, .85), (1.0, 1.12), (1.35, .9)] if side > 0 else [(0, .2), (.5, .85), (.82, 1.0)]
                s.tube([(x * side, y, 0) for x, y in bone_], .1, st, 5, r1=.05, caps=True)
                m = 9 if side > 0 else 6
                for q in range(m):
                    t = q / 8
                    x = 1.36 * min(1, t * 1.05)
                    y = .25 + 1.0 * math.sin(min(1, t * 1.1) * 1.75)
                    L = .75 + 1.15 * (t ** .8) if not (side > 0 and q == 6) else .5
                    lean = .1 + t * .22
                    for z, k2, c in ((.035, 1, st), (-.05, .62, dk)):
                        w = .15
                        p = [(side * (x - w * .8), y, z), (side * (x + w * .9), y, z), (side * (x + lean + w * .8), y - L * k2 * .8, z), (side * (x + lean + .02), y - L * k2, z), (side * (x + lean - w * .7), y - L * k2 * .82, z)]
                        s.leaf(p if side > 0 else p[::-1], jit(C(c), .1), None)
        for x, y, z, r in ((.38, 2.2, 0, .13), (-.38, 2.22, 0, .15), (-.3, .12, .55, .22), (.45, .06, .4, .2), (.1, 1.44, .34, .1), (.9, 2.75, -.7, .15), (-.6, 2.6, -.5, .14)):
            s.ball(r, (x, y, z), "moss", (1.2, .45, 1), 6, 3, rough=.4)
            for q in range(2):
                e = (x + R.uniform(-.1, .1), y - .02, z + .05)
                s.leaf([(e[0] - .025, e[1], e[2]), (e[0] + .025, e[1], e[2]), (e[0], e[1] - R.uniform(.2, .45), e[2])], "moss2")
    with s.at(.95, .1, 1.85, ry=-30, rx=100):                                                                       # the head, face down, its hair cut in waves
        s.ball(.2, (0, .08, 0), st, (.9, 1.15, 1), 9, 6)
        s.ball(.215, (0, .13, -.04), dk, (.98, 1.0, 1), 9, 4, rough=.12, half=True)
        s.box(.05, .09, .06, (0, .04, .19), st, taper=.5)
        s.lathe((0, -.2, 0), [(.09, 0), (.1, .1)], pale, 6)
    s.ball(.16, (.86, .28, 1.75), "moss", (1.2, .4, 1), 6, 3, rough=.4)
    with s.at(-1.75, .07, 1.0, ry=40, rx=-84):                                                                       # the wing's end
        for q in range(4):
            s.leaf([(-.15 + q * .2, 0, 0), (.08 + q * .2, 0, 0), (.14 + q * .24, .8 + q * .08, .02), (.0 + q * .24, .95 + q * .08, .02)], jit(C(st), .1), None)
    vine = [(-1.0, .1, .7), (-.9, .6, .85), (-.88, 1.1, .5), (-.95, 1.6, .75), (-.5, 1.85, .6), (-.35, 2.6, .5), (-.1, 3.1, .44)]
    s.tube(vine, .035, "#3d3222", 4, r1=.012)
    for a, b in zip(vine, vine[1:]):
        for t in (.2, .5, .8):
            x, y, z = (p + (q - p) * t + R.uniform(-.07, .07) for p, q in zip(a, b))
            with s.at(x, y, z + .03, ry=R.uniform(-60, 60), rz=R.uniform(0, 360)):
                s.leaf([(0, -.1, .02), (.09, 0, .04), (0, .1, .02), (-.09, 0, .04)], R.choice(("#3a5426", "#4a6430", "#6a3a26")))
    s.candle((-.5, .35, 1.05), .14, .05, True)
    s.lamp(-.5, .65, 1.1, "warm", 1.0, 1.7)
    for k in range(3):                                                                                                # what's been left: roses gone black, a doll
        s.line((.1 + k * .09, .36, 1.12), (.3 + k * .05, .38, .9), .02, "#3a3a22")
        s.ball(.045, (.1 + k * .09, .38, 1.14), "#3a1216", n=5, m=3)
    for x, z in ((-1.15, 1.0), (1.0, -1.1), (-1.1, -.9), (1.1, .2)):
        s.ball(.26, (x, .34, z), "moss", (1.2, .3, 1), 7, 2, half=True, rough=.4)
    for _ in range(18):
        a = R.uniform(0, 6.28)
        s.weeds(math.sin(a) * R.uniform(1.5, 2.8), math.cos(a) * R.uniform(1.5, 2.8), 0, 4, .55)
    for k in range(6):
        a = R.uniform(0, 6.28)
        s.rock(R.uniform(.08, .16), (math.sin(a) * 1.9, .02, math.cos(a) * 1.9), st, n=5, m=3)
    s.leaves(10, 2.4, 2.4, .02)


if __name__ == "__main__":
    run()
