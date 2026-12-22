"""Midnight Shift: what people carry and wear over their clothes (a mixin for wardrobe.Dressed): the gear of the
archetypes in archetypes.py. Everything lies on the figure's own torso or head surface, so it fits any build.

Paths and places on the torso are (theta, z): theta in degrees, 0 front, + the figure's left, 180 the back; z in the
1.80 m reference frame. In `extras`:

  cord     a tube along a path (stethoscope, beads, rope): path, r, colour, out
  ribbon   a flat strap along a path (braces, lanyard, stole, harness, sash): path, w, colour, out
  item     a box on the torso (badge, pocket pens, press card, cross): theta, z, size, colour, out; lift; tag
  cross    a pendant cross (or `ankh`): theta, z, h, colour
  rifle, binoculars, gunbelt, bandolier (a marksman's)
  camera, sledge, wrench, rope, satchel, respirator, facemask, earmuffs, goggles, headband, weldmask, spikes, visor
"""
import math

import numpy as np
from mathutils import Matrix, Vector

import face_kit as FK
import investigator_kit as K

UP = Vector((0, 0, 1))


def _smooth_path(path, per=3):
    """More points between (theta, z) stops, eased so a strap bends rather than breaks."""
    p = np.array(path, float)
    p[:, 0] = np.degrees(np.unwrap(np.radians(p[:, 0])))        # 80 -> 180 -> -80 goes on round the back
    if len(p) < 3:
        return [tuple(p[0] + (p[-1] - p[0]) * k / per) for k in range(per + 1)]
    out = []
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    for i in range(1, len(q) - 2):
        for k in range(per):
            t = k / per
            out.append(tuple(.5 * (2 * q[i] + (q[i + 1] - q[i - 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t
                                   + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t ** 3)))
    return out + [tuple(p[-1])]


class Gear:
    def _col(self, c):
        return K._hex(c) if isinstance(c, str) else tuple(c)

    def sp(self, theta, z, out=0.0):
        """surface_pt, with the shape of the chest."""
        p, n = self.surface_pt(theta, z, out)
        c = math.cos(math.radians(theta))
        if c > .3:
            p.y -= (.011 * K._g(z, 1.27, .05) if self.d["sex"] == "f" else .006 * K._g(z, 1.3, .06)) * (1 - abs(math.sin(math.radians(theta)))) * c
        return p, n

    # ---- on the torso
    def x_cord(self, x):
        col = self._col(x["colour"])
        r = x.get("r", .005)
        pts = [self.sp(t, z, x.get("out", .003) + r)[0] for t, z in _smooth_path(x["path"], x.get("per", 2))]
        K.tube(self.f, [(p, r, r) for p in pts], x.get("tag", "torso"), lambda i, j: col, n=x.get("n", 3), ref=(.3, -.9, .2), cap0=col, cap1=col)

    def x_ribbon(self, x):
        B, col, w = self.f.B, self._col(x["colour"]), x.get("w", .02) / 2
        pn = [self.sp(t, z, x.get("out", .005)) for t, z in _smooth_path(x["path"], x.get("per", 3))]
        rows = []
        for i, (p, n) in enumerate(pn):
            d = pn[min(i + 1, len(pn) - 1)][0] - pn[max(i - 1, 0)][0]
            side = n.cross(d).normalized() * w
            rows.append(B.ring([p + side, p - side], x.get("tag", "torso")))
        a, b = pn[0][0], pn[1][0]
        for i in range(len(rows) - 1):
            q = [rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]]
            v = [B.verts[k] for k in q]
            nm = (v[1] - v[0]).cross(v[2] - v[0])
            stripe = x.get("stripe") and i % 2
            c = self._col(x["stripe"]) if stripe else col
            B.face(q if nm.dot(pn[i][1]) > 0 else q[::-1], c)
        _ = a, b

    def x_item(self, x):
        s = x["size"]
        p, n = self.sp(x["theta"], x["z"], x.get("out", .002) + s[1] / 2)
        self.x_box(dict(at=p, normal=n, size=s, colour=x["colour"], tag=x.get("tag", "torso")))
        if x.get("face"):                                       # a photo, a dial, a second colour on its front
            self.x_box(dict(at=p + n * (s[1] / 2) + Vector((0, 0, s[2] * x.get("face_z", -.1))), normal=n,
                            size=(s[0] * .62, .002, s[2] * .5), colour=x["face"], tag=x.get("tag", "torso")))

    def x_cross(self, x):
        h, th = x.get("h", .05), x.get("th", .007)
        z, t = x["z"], x.get("theta", 0)
        bar = z + h * (.17 if not x.get("ankh") else .05)
        self.x_item(dict(theta=t, z=z if not x.get("ankh") else z - h * .2, size=(th, .005, h if not x.get("ankh") else h * .6), colour=x["colour"], out=.006))
        p, n = self.sp(t, bar, .009)
        self.x_box(dict(at=p, normal=n, size=(h * .62, .005, th), colour=x["colour"]))
        if x.get("ankh"):
            K.torus(self.f, p + Vector((0, 0, h * .27)), tuple(n), (0, 0, 1), h * .20, .0035, self._col(x["colour"]), "torso", segs=8, sides=3)

    def x_camera(self, x):
        t, z = x.get("theta", 0), x.get("z", 1.18)
        self.x_ribbon(dict(path=[(t + 9, z + .02), (24, 1.36), (70, 1.468), (180, 1.472), (-70, 1.468), (-24, 1.36), (t - 9, z + .02)], w=.014,
                           colour=x.get("strap", "#2a2320"), out=.008))
        self.x_item(dict(theta=t, z=z, size=(.105, .042, .064), colour="#1b1b1d", out=.006))
        self.x_item(dict(theta=t, z=z + .024, size=(.107, .044, .016), colour="#b4b6b8", out=.005))
        self.x_item(dict(theta=t, z=z + .040, size=(.034, .034, .018), colour="#1b1b1d", out=.008))
        p, n = self.sp(t, z - .003, .044)
        K.tube(self.f, [(p, .025, .025), (p + n * .022, .025, .025), (p + n * .024, .021, .021), (p + n * .020, .018, .018)], "torso",
               lambda i, j: (.10, .10, .11) if i < 1 else (.55, .56, .58) if i == 1 else (.05, .05, .07), n=10, ref=(0, 0, 1), cap1=self._col("#38465e"))
        if x.get("flash"):
            self.x_item(dict(theta=t, z=z + .066, size=(.045, .034, .036), colour="#141416", out=.010, face="#e8ecf0", face_z=0))

    def _strapped(self, x, parts):
        """Something long across the back: from hip to shoulder, held by a strap over the chest."""
        y = self.sp(180, 1.25)[0].y
        a, b = Vector((x.get("x0", .15), y + .040, x.get("z0", .92))), Vector((x.get("x1", -.15), y + .036, x.get("z1", 1.50)))
        self.x_ribbon(dict(path=[(-128, 1.44), (-62, 1.462), (-30, 1.36), (0, 1.22), (40, 1.10), (100, 1.04), (150, 1.06)], w=.026, colour=x.get("strap", "#3a2c20")))
        parts(a, b, (b - a).normalized())

    def x_sledge(self, x):
        wood, iron = self._col(x.get("wood", "#b98a50")), self._col(x.get("iron", "#4a4e54"))

        def parts(a, b, d):
            K.tube(self.f, [(a, .011, .011), (a.lerp(b, .3), .013, .013), (b, .012, .012)], "pack", lambda i, j: wood, n=6, ref=(0, 1, 0), cap0=wood, cap1=wood)
            u = d.cross(Vector((0, 1, 0))).normalized()
            K.tube(self.f, [(b - u * .068, .024, .024), (b - u * .058, .029, .029), (b + u * .058, .029, .029), (b + u * .068, .024, .024)], "pack",
                   lambda i, j: iron, n=8, ref=(0, 1, 0), cap0=FK.light(iron, .3), cap1=FK.light(iron, .3))
        self._strapped(x, parts)

    def x_wrench(self, x):
        red, iron = self._col(x.get("colour", "#b8261c")), self._col("#80858a")

        def parts(a, b, d):
            u = d.cross(Vector((0, 1, 0))).normalized()
            K.tube(self.f, [(a, .012, .020), (a.lerp(b, .25), .010, .014), (a.lerp(b, .72), .011, .018)], "pack", lambda i, j: red, n=6, ref=(0, 1, 0), cap0=red)
            m = a.lerp(b, .72)
            K.tube(self.f, [(m, .013, .026), (m + d * .10, .013, .024), (m + d * .13 + u * .012, .012, .020)], "pack", lambda i, j: iron, n=4, ref=(0, 1, 0), cap0=iron, cap1=iron)
            K.tube(self.f, [(m + d * .145 - u * .030, .012, .012), (m + d * .150 + u * .03, .012, .014), (m + d * .09 + u * .046, .011, .010)], "pack", lambda i, j: iron, n=4,
                   ref=(0, 1, 0), cap0=iron, cap1=iron)
        self._strapped(x, parts)

    def x_rifle(self, x):                                       # slung, muzzle up; `scope`, `mags` (a biathlete's)
        wood, iron = self._col(x.get("wood", "#6a4226")), self._col(x.get("iron", "#26282c"))

        def parts(a, b, d):
            u = d.cross(Vector((0, 1, 0))).normalized()
            u = u if u.z < 0 else -u                            # the underside of the gun
            L = (b - a).length
            at = lambda t, o=0.0: a + d * L * t + u * o          # noqa: E731
            K.tube(self.f, [(at(0, .030), .012, .040), (at(.16, .022), .013, .034), (at(.27, .012), .012, .017), (at(.36, .004), .014, .024), (at(.62, .004), .012, .018), (at(.72, 0), .009, .012)],
                   "pack", lambda i, j: wood, n=6, ref=(0, 1, 0), cap0=iron, cap1=wood)
            K.tube(self.f, [(at(.34, -.014), .009, .009), (at(.52, -.014), .009, .009), (at(1.08, -.012), .0065, .0065)], "pack", lambda i, j: iron, n=5, ref=(0, 1, 0), cap0=iron, cap1=iron)
            K.tube(self.f, [(at(.30, .026), .004, .004), (at(.35, .040), .004, .004), (at(.40, .026), .004, .004)], "pack", lambda i, j: iron, n=3, ref=(0, 1, 0))
            if x.get("scope"):
                K.tube(self.f, [(at(.30, -.038), .013, .013), (at(.35, -.038), .009, .009), (at(.46, -.038), .009, .009), (at(.52, -.038), .015, .015)], "pack", lambda i, j: iron, n=6,
                       ref=(0, 1, 0), cap0=self._col("#38465e"), cap1=self._col("#38465e"))
        self._strapped(x, parts)

    def x_binoculars(self, x):
        z, col = x.get("z", 1.20), self._col(x.get("colour", "#1d1f1e"))
        self.x_ribbon(dict(path=[(8, z + .03), (24, 1.36), (70, 1.468), (180, 1.472), (-70, 1.468), (-24, 1.36), (-8, z + .03)], w=.014, colour=x.get("strap", "#2a2320"), out=.008, per=2))
        self.x_item(dict(theta=0, z=z + .012, size=(.030, .022, .040), colour=x.get("colour", "#1d1f1e"), out=.014))
        for sx in (1, -1):
            p, _n = self.sp(sx * 9, z, .032)
            K.tube(self.f, [(p + Vector((0, 0, .050)), .015, .015), (p + Vector((0, 0, .020)), .017, .017), (p + Vector((0, 0, -.005)), .024, .024), (p + Vector((0, 0, -.045)), .026, .026)],
                   "torso", lambda i, j: FK.light(col, .10) if i == 1 else col, n=8, ref=(0, 1, 0), cap0=self._col("#30343a"), cap1=self._col("#4a5a78"))

    def x_gunbelt(self, x):                                     # slung low, cartridges in loops, a revolver each side asked for
        col, z = self._col(x["colour"]), x.get("z", .955)
        self.x_ribbon(dict(path=[(t, z - .020 * math.cos(math.radians(2 * t - 180)) * .6) for t in range(-180, 181, 30)], w=.046, colour=x["colour"], out=x.get("out", .010), per=1))
        self.x_ribbon(dict(path=[(t, z + .012) for t in (110, 145, 180, 215, 250)], w=.020, colour="#c89a48", stripe=x["colour"], out=x.get("out", .010) + .005, per=4))
        self.x_item(dict(theta=0, z=z + .012, size=(.062, .008, .046), colour=x.get("buckle", "#d8b860"), out=x.get("out", .010), face="#8a6a30", face_z=0))
        for sx in x.get("sides", (-1,)):
            p, n = self.sp(sx * 92, z - .010, x.get("out", .010) + .020)
            K.tube(self.f, [(p + Vector((0, -.004, .012)), .017, .036), (p + Vector((0, 0, -.040)), .017, .032), (p + Vector((0, .006, -.135)), .011, .017)], "torso",
                   lambda i, j: FK.dark(col, .12), n=6, ref=(1, 0, 0), cap0=FK.dark(col, .4), cap1=FK.dark(col, .3))
            g, i_ = self._col(x.get("grip", "#e8dcc4")), self._col("#8a8f96")
            K.tube(self.f, [(p + Vector((0, -.004, .012)), .011, .020), (p + Vector((0, 0, .032)), .011, .018)], "torso", lambda i, j: i_, n=5, ref=(1, 0, 0), cap1=i_)
            K.tube(self.f, [(p + Vector((0, .010, .028)), .010, .012), (p + Vector((0, .034, .046)), .010, .013), (p + Vector((0, .052, .034)), .011, .015)], "torso", lambda i, j: g, n=5, ref=(1, 0, 0), cap1=g)

    def x_bandolier(self, x):                                   # over one shoulder, a row of shells
        path = [(180, 1.22), (-140, 1.38), (-95, 1.462), (-45, 1.41), (0, 1.24), (50, 1.08), (115, 1.03), (180, 1.22)]
        self.x_ribbon(dict(path=path, w=.050, colour=x["colour"], out=.007, per=2))
        self.x_ribbon(dict(path=[(-58, 1.436), (-45, 1.41), (0, 1.24), (50, 1.08)], w=.030, colour=x.get("shell", "#b8261c"), stripe=x["colour"], out=.014, per=x.get("n", 7)))

    def x_rope(self, x):                                        # coils over one shoulder and across the body
        for k in range(x.get("turns", 3)):
            o, dz = .004 + .0035 * k, .016 * (k - 1)
            self.x_cord(dict(path=[(180, 1.24 + dz), (-140, 1.40 + dz * .6), (-95, 1.468), (-45, 1.42 + dz * .5), (0, 1.25 + dz), (55, 1.08 + dz), (110, 1.03 + dz), (180, 1.24 + dz)],
                             r=.0075, colour=x["colour"], out=o, per=2))

    def x_satchel(self, x):
        t, z = x.get("theta", 118), x.get("z", .93)
        self.x_ribbon(dict(path=[(t + 4, z + .08), (170, 1.18), (-140, 1.40), (-75, 1.465), (-35, 1.36), (0, 1.22), (50, 1.08), (t - 8, z + .08)], w=.024, colour=x["colour"], out=.008))
        self.x_item(dict(theta=t, z=z, size=(.21, .06, .16), colour=x["colour"], out=.006))
        self.x_item(dict(theta=t, z=z + .035, size=(.215, .066, .09), colour=FK.light(self._col(x["colour"]), .12), out=.006))
        self.x_item(dict(theta=t, z=z - .015, size=(.018, .072, .026), colour="#c8a860", out=.006))

    def x_respirator(self, x):                                  # hanging at the throat on its straps
        z = x.get("z", 1.41)
        self.x_ribbon(dict(path=[(14, z + .01), (45, 1.462), (180, 1.476), (-45, 1.462), (-14, z + .01)], w=.012, colour="#222428", out=.010))
        self.x_item(dict(theta=0, z=z, size=(.070, .050, .062), colour=x.get("colour", "#5a6068"), out=.012))
        self.x_item(dict(theta=0, z=z - .008, size=(.028, .070, .028), colour="#2a2c30", out=.012))
        for sx in (1, -1):
            p, n = self.sp(sx * 13, z - .012, .040)
            d = (n + Vector((sx * .55, 0, -.1))).normalized()
            K.tube(self.f, [(p, .026, .026), (p + d * .026, .028, .028), (p + d * .030, .022, .022)], "torso", lambda i, j: self._col(x.get("filter", "#d060a0")), n=9,
                   ref=(0, 0, 1), cap1=self._col("#2a2c30"))

    # ---- on the head and neck
    def _head_ring(self, zf, zb, out, ts):
        """Points round the head (over the hair by `out`), from zf at the front to zb at the back."""
        pts = []
        for t in ts:
            z = (zf + zb) / 2 + (zf - zb) / 2 * math.cos(math.radians(t))
            pts.append(self.hs.point(t, z, relief=False) + Vector((math.sin(math.radians(t)), -math.cos(math.radians(t)), 0)) * out)
        return pts

    def x_headband(self, x):
        h, o, col = x.get("h", .03) / 2, x.get("out", .012), self._col(x["colour"])
        zf, zb = x.get("z", 1.725), x.get("zb", x.get("z", 1.725) - .022)
        ts = [18 * k for k in range(20)]
        rings = [self._head_ring(zf + dz, zb + dz, oo, ts) for dz, oo in (((-h, o - .007), (-h * .8, o), (0, o + .003), (h * .8, o), (h, o - .007)) if h > .012 else ((-h, o - .006), (0, o + .002), (h, o - .006)))]
        s = self._col(x["stripe"]) if x.get("stripe") else col
        self.f.B.loft(rings, "hat", lambda i, j: s if i in (1, 2) and x.get("stripe") and x.get("wide") else s if i == 1 and x.get("stripe") else col)
        if x.get("knot"):                                       # tied at the back, two tails
            c = self._head_ring(zf, zb, o + .008, [180])[0]
            self.x_box(dict(at=c, normal=(0, 1, 0), size=(.026, .016, .022), colour=x["colour"], tag="hat"))
            for sx in (1, -1):
                K.tube(self.f, [(c, .010, .004), (c + Vector((sx * .018, .012, -.045)), .014, .003), (c + Vector((sx * .030, .010, -.10)), .010, .002)], "hat",
                       lambda i, j: FK.dark(col, .12), n=4, ref=(0, 1, 0), cap1=col)

    def x_goggles(self, x):
        z, o = x.get("z", 1.735), x.get("out", .014)
        lens, frame = self._col(x.get("lens", "#7f9ea0")), self._col(x.get("colour", "#26282c"))
        self.x_headband(dict(z=z, zb=x.get("zb", z - .03), h=.014, out=o, colour=x.get("strap", "#1c1d20")))
        ts = [-44, -38, -24, -8, -4, 4, 8, 24, 38, 44]
        rings = [self._head_ring(z + dz, z + dz, o + oo, ts) for dz, oo in ((-.019, -.004), (-.019, .014), (-.014, .017), (.014, .015), (.019, .011), (.019, -.006))]
        self.f.B.loft(rings, "hat", lambda i, j: lens if i == 2 and j in (1, 2, 6, 7) else FK.dark(frame, .1) if j in (0, 8) else frame, closed=False)

    def x_earmuffs(self, x):
        col = self._col(x["colour"])
        W, o = float(self.hs.W(1.65)), x.get("out", .010)
        y = self.hs.yc + .010
        z = x.get("z", 1.650)
        for sx in (1, -1):
            c = Vector((sx * (W + o), y, z))
            d = Vector((sx, 0, 0))
            K.tube(self.f, [(c - d * .010, .028, .034), (c, .031, .037), (c + d * .014, .030, .036), (c + d * .022, .022, .027)], "hat",
                   lambda i, j: (.08, .08, .09) if i == 0 else col, n=10, ref=(0, 0, 1) if x.get("flip") else (0, 1, 0), cap1=FK.light(col, .12))
        # the band, over the crown (or behind a hard hat: to its brim)
        top = x.get("band")
        if top:
            pts = [Vector((math.sin(math.radians(a)) * (W + o + .004), y, z + .02 + math.cos(math.radians(a)) * (top - z - .02))) for a in range(-90, 91, 18)]
            K.tube(self.f, [(p, .009, .004) for p in pts], "hat", lambda i, j: (.09, .09, .10), n=4, ref=(0, 1, 0))
        else:
            for sx in (1, -1):
                K.tube(self.f, [(Vector((sx * (W + o + .012), y, z + .025)), .008, .004), (Vector((sx * (W + o + .016), y, z + .085)), .008, .004)], "hat",
                       lambda i, j: (.09, .09, .10), n=4, ref=(0, 1, 0))

    def x_facemask(self, x):                                    # a surgical mask pulled down under the chin
        col, y0 = self._col(x["colour"]), self.f.slouch(1.5) + .008
        rings = []
        for z, r in ((1.488, .056), (1.496, .066), (1.522, .073), (1.542, .068), (1.546, .058)):
            rings.append([Vector((r * math.sin(math.radians(a)) * (1 - .10 * (abs(a) / 75)), y0 - r * 1.06 * math.cos(math.radians(a)), z + .010 * (abs(a) / 75) ** 2)) for a in range(-75, 76, 25)])
        self.f.B.loft(rings, "neck", lambda i, j: FK.dark(col, .12) if i == 2 else col, closed=False)

    def x_weldmask(self, x):                                    # tipped up on its hinges
        col = self._col(x["colour"])
        yc, zc, a = self.hs.yc, 1.700, math.radians(x.get("tip", 62))
        R = Matrix.Rotation(-a, 3, "X")
        rows = [(1.545, .070, .115), (1.565, .098, .150), (1.625, .112, .158), (1.665, .114, .155), (1.715, .114, .152), (1.765, .104, .136), (1.790, .075, .100)]
        ts = [-88, -66, -40, -18, 18, 40, 66, 88]
        out, inn = [], []
        for z, w, d in rows:
            def pt(k, q=1.0):
                p = Vector((w * q * math.sin(math.radians(k)), -d * q * max(0, math.cos(math.radians(k))) ** .7 - .010, z - zc))
                p = R @ p
                return Vector((p.x, p.y + yc, p.z + zc + x.get("dz", .018)))
            out.append([pt(t) for t in ts])
            inn.append([pt(t, .94) for t in ts])
        glass = self._col("#16241c")
        self.f.B.loft([o + i[::-1] for o, i in zip(out, inn)], "hat",
                      lambda i, j: glass if i == 3 and j == 3 else FK.dark(col, .5) if (j > 7 or i == 3 and j in (2, 4)) else col, cap0=FK.dark(col, .4), cap1=FK.dark(col, .4))
        for sx in (1, -1):
            c = Vector((sx * .100, yc - .004, zc + .010))
            K.tube(self.f, [(c, .018, .018), (c + Vector((sx * .014, 0, 0)), .016, .016)], "hat", lambda i, j: (.10, .10, .11), n=8, ref=(0, 0, 1), cap1=self._col("#8a8d92"))

    def x_visor(self, x):                                       # an open sun visor: a band and a bill
        self.x_headband(dict(z=x.get("z", 1.732), h=.030, out=x.get("out", .014), colour=x["colour"], zb=1.71))
        col, z, o = self._col(x["bill"]), x.get("z", 1.732) - .010, x.get("out", .014)
        ts = list(range(-60, 61, 12))
        a = self._head_ring(z, z, o - .004, ts)
        b = [p + Vector((p.x * .10, -.066 * (1 - abs(t / 60) ** 2.6) ** .62, -.018 * (t / 60) ** 2 - .012 * (1 - abs(t / 60)))) for p, t in zip(a, ts)]
        lo = [p - Vector((0, 0, .004)) for p in b]
        la = [p - Vector((0, 0, .005)) for p in a]
        self.f.B.loft([a, b, lo, la], "hat", lambda i, j: col if i < 2 else FK.dark(col, .35), closed=False)

    def x_spikes(self, x):                                      # a mohawk: a row of teased blades over the crown
        col, n, L = self._col(x["colour"]), x.get("n", 9), x.get("length", .10)
        tip = self._col(x.get("tip", x["colour"]))
        yc = self.hs.yc
        for k in range(n):
            a = math.radians(-62 + 185 * k / (n - 1))           # 0 straight up, - towards the front
            d = Vector((0, math.sin(a), math.cos(a)))
            base = Vector((0, yc + d.y * .088, 1.700 + d.z * .086))
            q = L * (1 - .45 * ((k / (n - 1) - .40) / .6) ** 2) * (1 + .10 * math.sin(k * 2.3))
            lean = Vector((.010 * math.sin(k * 1.7), .018, 0))
            c = lambda i, j, k=k: FK.mix(col, tip, i / 3) if (j + k) % 2 else FK.dark(FK.mix(col, tip, i / 3), .28)    # noqa: E731
            K.tube(self.f, [(base - d * .012, .015, .024), (base + d * q * .35, .012, .024), (base + d * q * .75 + lean * .6, .007, .014), (base + d * q + lean, .001, .002)],
                   "hat", c, n=5, ref=(1, 0, 0))

    def x_coif(self, x):                                        # the white band a veil is pinned to
        col = self._col(x["colour"])
        ts = [-66, -56, -44, -30, -15, 0, 15, 30, 44, 56, 66]
        rows = []
        for q in (0, .35, 1):
            row = []
            for t in ts:
                a = abs(t) / 66
                z = 1.716 - .070 * a ** 3 + .040 * q
                row.append(self.hs.point(t, z, relief=False) + Vector((math.sin(math.radians(t)), -math.cos(math.radians(t)), 0)) * (.004 + .006 * q))
            rows.append(row)
        self.f.B.loft(rows, "hat", lambda i, j: FK.dark(col, .10) if i == 0 else col, closed=False)

    # ---- painted: tattoos on bare skin
    def ink(self, rect, seed, col="#24303c", n=9, accent=None):
        """Flash and tribal lines over a painted rect."""
        rng = np.random.default_rng(seed)
        cv, x0, y0, x1, y1 = self.cv, *rect
        c = self._col(col)
        for k in range(n):
            x, y = rng.uniform(x0 + 6, x1 - 6), y0 + (y1 - y0) * (k + .5) / n
            kind, r = k % 3, rng.uniform(6, 11)
            if kind == 0:                                       # a rose: petals round a dark heart
                for q in range(6):
                    cv.ellipse(x + math.cos(q * 1.05) * r * .6, y + math.sin(q * 1.05) * r * .6, r * .45, r * .45, self._col(accent) if accent else c, .62, within=rect)
                    cv.ellipse(x + math.cos(q * 1.05) * r * .6, y + math.sin(q * 1.05) * r * .6, r * .22, r * .22, c, .5, within=rect)
                cv.ellipse(x, y, r * .3, r * .3, c, .9, within=rect)
            elif kind == 1:                                     # barbs
                for q in range(-2, 3):
                    cv.polyline([(x - r * 1.6, y + q * 3 + 4), (x, y + q * 3 - 4), (x + r * 1.6, y + q * 3 + 3)], 1.7, c, .75, within=rect)
            else:                                               # a scroll
                cv.polyline([(x + math.cos(q * .55) * r * (1 - q / 16), y + math.sin(q * .55) * r * (1 - q / 16)) for q in range(14)], 1.8, c, .78, within=rect)
        cv.noise(rect, .02, cell=2, seed=seed)
