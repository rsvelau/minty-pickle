"""Midnight Shift: a wardrobe for investigators (Blender 5.3): a figure from a short description.

The first four investigators (make_investigators.py) are built part by part. The roster (make_roster.py)
has many more, so this module turns a description (a dict: body, face, hair, hat, glasses, torso, sleeves,
legs, skirt, shoes, accessories) into the same parts on the same rig, painted into the same 512 px atlas
(investigator_kit.LAYOUT). Everything is in the reference frame (1.78 m) like investigator_kit.

A description, in short (every key optional except sex):

  sex "m" / "f"; build: slim, average, athletic, broad, heavy, stocky, curvy
  skin: hex; face: {shape: face_shape kwargs, width, iris, brow, lip, makeup..., marks: [...]}
  hair: {style: short / flattop / receding / horseshoe / sleek / long / bob / pixie, colour, ...,
         bun / space_buns / ponytail / low_tail / braids / fringe / locks}
  hat: {kind: patrol / helmet / campaign / trucker / cap_back / beanie, colour, ...}
  glasses: {kind: round / rect / aviator / thick / bcg, colour, lens, perch}
  torso: {pattern, open, under, edge, tucked, waist, ease, bulk, panels, decals, collar, neck}
  sleeves: {pattern, length: long / short / elbow / pushed / none, fit, cuff, roll}
  hands: {glove}
  legs: {pattern, fit, hem, cuff, decals...}; skirt: {pattern, top, hem, flare, open, pleats}
  shoes: {kind, colour, sole, ...}
  extras: [{kind: belt / duty_belt / box / chain / choker / hoops / studs / armband / watch / ...}]

A pattern is a hex colour or a tuple: ("plaid", base, bands, period), ("denim", base, light),
("acid", base, light), ("knit", base, cable), ("rib", base), ("woodland", [colours]),
("chocchip", base, blobs, chips), ("stripes", base, colour, period, width), ("geo", [colours]),
("floral", base, [colours]), ("cord", base), ("leather", base), ("mesh", base, under), ("nylon", base),
("linen", base), ("solid", base, grain).
"""

import math

import numpy as np
from mathutils import Vector

import face_kit as FK
import faces
import gear
import hats
import investigator_kit as K
import texture_kit as TK
from make_grunge import tube_ring, vring

mix = TK.mix
H = TK._hex if hasattr(TK, "_hex") else None


def _c(x):
    """A colour: hex string or rgb tuple."""
    if isinstance(x, str):
        return K._hex(x)
    return tuple(x)


def dark(c, t=0.3):
    return mix(_c(c), (0, 0, 0), t)


def light(c, t=0.3):
    return mix(_c(c), (1, 1, 1), t)


def interp(z, table):
    xs = [a for a, _ in table]
    ys = [b for _, b in table]
    if xs[0] > xs[-1]:
        xs, ys = xs[::-1], ys[::-1]
    return float(np.interp(z, xs, ys))


# ================================================================================================
# Patterns
# ================================================================================================

def fill(cv, r, pat, seed=0):
    """Paint pattern `pat` over pixel rect r."""
    r = tuple(float(v) for v in r)
    if r[2] - r[0] < 0.5 or r[3] - r[1] < 0.5:
        return
    if not isinstance(pat, tuple) or (len(pat) == 3 and all(isinstance(v, float) for v in pat)):
        c = _c(pat)
        cv.rect(r, c)
        cv.noise(r, 0.04, cell=2, seed=seed)
        return
    kind, *a = pat
    x0, y0, x1, y1 = r
    rng = np.random.default_rng(seed + 17)
    if kind == "solid":
        cv.rect(r, _c(a[0]))
        cv.noise(r, a[1] if len(a) > 1 else 0.04, cell=2, seed=seed)
    elif kind == "plaid":
        base, bands, period = a
        TK.plaid(cv, r, _c(base), [(s, w, _c(c), al) for s, w, c, al in bands], period)
    elif kind == "denim":
        TK.denim(cv, r, _c(a[0]), _c(a[1]), seed=seed)
    elif kind == "acid":                       # acid wash: pale blotches over the denim
        TK.denim(cv, r, _c(a[0]), _c(a[1]), seed=seed)
        for _ in range(int((x1 - x0) * (y1 - y0) / 90)):
            cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(2, 7), rng.uniform(2, 6), _c(a[1]), 0.55,
                       soft=1.0, within=r)
    elif kind == "knit":
        TK.knit(cv, r, _c(a[0]), _c(a[1]), cable_every=a[2] if len(a) > 2 else 22, seed=seed)
    elif kind == "rib":
        cv.rect(r, _c(a[0]))
        for k in range(int(x0), int(x1), 3):
            cv.rect((k, y0, k + 1, y1), dark(a[0], 0.22))
        cv.noise(r, 0.04, cell=2, seed=seed)
    elif kind == "woodland":                   # four-colour woodland camouflage blobs
        cols = [_c(c) for c in a[0]]
        cv.rect(r, cols[0])
        for col, n, sz in ((cols[1], 1.0, 9), (cols[2], 0.8, 7), (cols[3], 0.6, 5)):
            for _ in range(int((x1 - x0) * (y1 - y0) / 260 * n)):
                cx, cy = rng.uniform(x0 - 6, x1 + 6), rng.uniform(y0 - 6, y1 + 6)
                pts = [(cx, cy)]
                for k in range(4):
                    cx += rng.uniform(-sz, sz)
                    cy += rng.uniform(-sz * 0.5, sz * 0.5)
                    pts.append((cx, cy))
                cv.polyline(pts, sz * rng.uniform(0.6, 1.1), col, 1.0, within=r)
        cv.noise(r, 0.05, cell=2, seed=seed)
    elif kind == "chocchip":                   # six-colour desert: brown blobs, black/white chips
        base, blobs, chips = _c(a[0]), [_c(c) for c in a[1]], [_c(c) for c in a[2]]
        cv.rect(r, base)
        for col in blobs:
            for _ in range(int((x1 - x0) * (y1 - y0) / 420)):
                cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(6, 13), rng.uniform(3, 7), col, 1.0,
                           within=r)
        for _ in range(int((x1 - x0) * (y1 - y0) / 55)):
            col = chips[rng.integers(len(chips))]
            cx, cy = rng.uniform(x0, x1), rng.uniform(y0, y1)
            cv.ellipse(cx, cy, 1.2, 1.0, col, 1.0, within=r)
        cv.noise(r, 0.04, cell=2, seed=seed)
    elif kind == "stripes":                    # horizontal stripes
        base, col, period, width = _c(a[0]), _c(a[1]), a[2], a[3]
        cv.rect(r, base)
        y = y0
        while y < y1:
            cv.rect((x0, y, x1, min(y1, y + width)), col)
            y += period
        cv.noise(r, 0.04, cell=2, seed=seed)
    elif kind == "geo":                        # a big geometric knit: triangles and zigzags
        cols = [_c(c) for c in a[0]]
        cv.rect(r, cols[0])
        step = 18
        for row, yy in enumerate(np.arange(y0, y1, step)):
            for col_i, xx in enumerate(np.arange(x0, x1, step)):
                c = cols[1 + (row + col_i) % (len(cols) - 1)]
                if (row * 3 + col_i) % 4 == 0:
                    continue
                pts = [(xx, yy + step), (xx + step / 2, yy), (xx + step, yy + step)]
                if (row + col_i) % 2:
                    pts = [(xx, yy), (xx + step / 2, yy + step), (xx + step, yy)]
                for k in range(6):
                    t = k / 5
                    cv.line(pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t,
                            pts[2][0] + (pts[1][0] - pts[2][0]) * t, pts[2][1] + (pts[1][1] - pts[2][1]) * t,
                            2.2, c, 1.0, within=r)
            cv.line(x0, yy + step - 1, x1, yy + step - 1, 1.6, cols[-1], 0.8, within=r)
        cv.noise(r, 0.07, cell=2, seed=seed)
    elif kind == "floral":
        base, cols = _c(a[0]), [_c(c) for c in a[1]]
        cv.rect(r, base)
        for _ in range(int((x1 - x0) * (y1 - y0) / 70)):
            cx, cy = rng.uniform(x0, x1), rng.uniform(y0, y1)
            col = cols[rng.integers(len(cols))]
            for k in range(5):
                ang = k * 1.256 + rng.uniform(0, 1)
                cv.ellipse(cx + math.cos(ang) * 2.2, cy + math.sin(ang) * 2.2, 1.7, 1.7, col, 0.95, within=r)
            cv.ellipse(cx, cy, 1.0, 1.0, (0.95, 0.85, 0.3), 1.0, within=r)
            if rng.random() < 0.5:
                cv.line(cx + 3, cy + 2, cx + 7, cy + 5, 1.2, (0.3, 0.5, 0.25), 0.9, within=r)
    elif kind == "cord":                       # corduroy wales
        base = _c(a[0])
        cv.rect(r, base)
        for k in range(int(x0), int(x1), 3):
            cv.rect((k, y0, k + 1, y1), dark(base, 0.25))
            cv.rect((k + 1, y0, k + 2, y1), light(base, 0.08))
        cv.noise(r, 0.06, cell=3, seed=seed)
    elif kind == "leather":
        base = _c(a[0])
        cv.rect(r, base)
        cv.noise(r, 0.1, cell=3, seed=seed)
        for _ in range(int((x1 - x0) * (y1 - y0) / 400)):
            cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(3, 9), rng.uniform(6, 16), light(base, 0.25), 0.35,
                       soft=1.0, within=r)
    elif kind == "mesh":
        base, under = _c(a[0]), _c(a[1])
        cv.rect(r, under)
        for k in range(int(x0), int(x1), 3):
            cv.rect((k, y0, k + 1.4, y1), base, 0.85)
        for k in range(int(y0), int(y1), 3):
            cv.rect((x0, k, x1, k + 1.4), base, 0.85)
    elif kind == "nylon":                      # a shell fabric: smooth with soft sheen
        base = _c(a[0])
        cv.rect(r, base)
        cv.noise(r, 0.03, cell=2, seed=seed)
        for _ in range(int((x1 - x0) * (y1 - y0) / 700) + 1):
            cv.ellipse(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(4, 10), rng.uniform(10, 22), light(base, 0.3), 0.25,
                       soft=1.0, within=r)
    elif kind == "linen":
        base = _c(a[0])
        cv.rect(r, base)
        cv.noise(r, 0.06, cell=1, seed=seed)
        for _ in range(int((x1 - x0) * (y1 - y0) / 30)):
            y = rng.uniform(y0, y1)
            x = rng.uniform(x0, x1)
            cv.line(x, y, x + rng.uniform(3, 9), y, 0.8, dark(base, 0.12), 0.5, within=r)
    elif kind == "check":                      # small shirting check
        base, col, period = _c(a[0]), _c(a[1]), a[2] if len(a) > 2 else 6
        TK.plaid(cv, r, base, [(0, 1, col, 0.6)], period)
    else:
        raise ValueError(f"unknown pattern {kind}")


def base_colour(pat):
    if not isinstance(pat, tuple) or (len(pat) == 3 and all(isinstance(v, float) for v in pat)):
        return _c(pat)
    kind, *a = pat
    if kind in ("woodland", "geo"):
        return _c(a[0][0])
    return _c(a[0])


# 3 x 5 block letters for patches and lettering
FONT = {
    "A": ["010", "101", "111", "101", "101"], "B": ["110", "101", "110", "101", "110"],
    "C": ["011", "100", "100", "100", "011"], "D": ["110", "101", "101", "101", "110"],
    "E": ["111", "100", "110", "100", "111"], "F": ["111", "100", "110", "100", "100"],
    "I": ["111", "010", "010", "010", "111"], "L": ["100", "100", "100", "100", "111"],
    "M": ["10001", "11011", "10101", "10001", "10001"], "N": ["101", "111", "111", "111", "101"],
    "O": ["010", "101", "101", "101", "010"], "P": ["110", "101", "110", "100", "100"],
    "R": ["110", "101", "110", "101", "101"], "S": ["011", "100", "010", "001", "110"],
    "T": ["111", "010", "010", "010", "010"], "U": ["101", "101", "101", "101", "111"],
    "W": ["10001", "10001", "10101", "11011", "10001"], "X": ["101", "101", "010", "101", "101"],
    "Y": ["101", "101", "010", "010", "010"], "H": ["101", "101", "111", "101", "101"],
    "G": ["011", "100", "101", "101", "011"], "K": ["101", "110", "100", "110", "101"],
    " ": ["000"] * 5,
    "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"], "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "011", "001", "111"], "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"], "8": ["111", "101", "111", "101", "111"],
    "9": ["111", "101", "111", "001", "111"], "V": ["101", "101", "101", "101", "010"], "J": ["001", "001", "001", "101", "010"],
    "Z": ["111", "001", "010", "100", "111"],
}


def letters(cv, x, y, text, px, col, within=None, alpha=1.0, sx=1.0):
    """Block letters centred on (x, y), each pixel of the font `px` image pixels (times sx across)."""
    glyphs = [FONT.get(ch, FONT[" "]) for ch in text.upper()]
    w = (sum(len(g[0]) + 1 for g in glyphs) - 1) * px * sx
    xc = x - w / 2
    for g in glyphs:
        for r, row in enumerate(g):
            for c, bit in enumerate(row):
                if bit == "1":
                    x0 = xc + c * px * sx
                    y0 = y - 2.5 * px + r * px
                    cv.rect((x0, y0, x0 + px * sx, y0 + px), col, alpha)
        xc += (len(g[0]) + 1) * px * sx


# ================================================================================================
# The body: proportions
# ================================================================================================

MALE_KEYS = [(0.775, 0.192, 0.125, 0.132), (0.84, 0.186, 0.12, 0.126), (0.905, 0.18, 0.114, 0.12),
             (0.97, 0.174, 0.108, 0.115), (1.04, 0.168, 0.104, 0.11), (1.11, 0.168, 0.106, 0.108),
             (1.18, 0.176, 0.112, 0.108), (1.25, 0.188, 0.118, 0.11), (1.32, 0.198, 0.12, 0.116),
             (1.385, 0.204, 0.112, 0.118), (1.44, 0.186, 0.092, 0.104), (1.475, 0.144, 0.075, 0.085),
             (1.5, 0.08, 0.06, 0.062)]
FEMALE_KEYS = [(0.78, 0.19, 0.122, 0.135), (0.86, 0.19, 0.118, 0.13), (0.9, 0.192, 0.118, 0.132),
               (0.97, 0.186, 0.112, 0.125), (1.04, 0.172, 0.104, 0.113), (1.11, 0.166, 0.104, 0.108),
               (1.18, 0.17, 0.114, 0.106), (1.25, 0.176, 0.124, 0.107), (1.32, 0.18, 0.121, 0.11),
               (1.385, 0.182, 0.104, 0.11), (1.44, 0.166, 0.087, 0.097), (1.475, 0.129, 0.071, 0.081),
               (1.5, 0.074, 0.06, 0.062)]
# width, depth, belly (m at the navel), arm and leg thickness
BUILDS = {"slim": (0.95, 0.95, 0.0, 0.93), "average": (1.0, 1.0, 0.0, 1.0), "athletic": (1.07, 1.03, 0.0, 1.06),
          "broad": (1.13, 1.08, 0.0, 1.1), "heavy": (1.1, 1.12, 0.04, 1.08), "stocky": (1.08, 1.08, 0.022, 1.05),
          "curvy": (1.04, 1.04, 0.012, 1.04), "lean": (0.98, 0.97, 0.0, 0.97)}

TORSO_ZS_UNTUCKED = [0.775, 0.82, 0.87, 0.92, 0.97, 1.03, 1.09, 1.15, 1.21, 1.27, 1.33, 1.385, 1.42, 1.45, 1.477,
                     1.5]
TORSO_ZS_TUCKED = [0.86, 0.885, 0.92, 0.97, 1.03, 1.09, 1.15, 1.21, 1.26, 1.31, 1.355, 1.395, 1.43, 1.46, 1.48,
                   1.5]


def torso_dims(d, z):
    """(half-width, front, back) of the bare torso of description d at height z (no ease)."""
    keys = MALE_KEYS if d["sex"] == "m" else FEMALE_KEYS
    bw, bd, belly, _ = BUILDS[d.get("build", "average")]
    kz = [k[0] for k in keys]
    w, df, db = (K._interp(z, kz, [k[i] for k in keys]) for i in (1, 2, 3))
    shoulder = 1.0 if z < 1.25 else 1 + (bw - 1) * 0.6        # the build widens the shoulders a bit less
    w *= bw if z < 1.25 else bw * 0 + (1 + (bw - 1) * 0.85)
    df *= bd
    db *= bd
    df += belly * K._g(z, 1.03, 0.13)
    w += belly * 0.5 * K._g(z, 1.0, 0.16)
    _ = shoulder
    return w, df, db


ARM_BARE = [(-0.15, 0.056, 0.042), (0.05, 0.056, 0.052), (0.3, 0.054, 0.05), (0.6, 0.05, 0.047),
            (0.88, 0.046, 0.043), (1.1, 0.046, 0.043), (1.4, 0.044, 0.041), (1.7, 0.038, 0.036),
            (1.9, 0.032, 0.031), (1.97, 0.03, 0.029)]
LEG_BARE = [(0.97, 0.072, 0.076), (0.9, 0.08, 0.084), (0.82, 0.077, 0.081), (0.74, 0.071, 0.074),
            (0.66, 0.065, 0.067), (0.58, 0.058, 0.06), (0.53, 0.054, 0.056), (0.49, 0.053, 0.055),
            (0.44, 0.054, 0.056), (0.36, 0.055, 0.057), (0.27, 0.049, 0.05), (0.2, 0.041, 0.042),
            (0.15, 0.037, 0.038), (0.11, 0.035, 0.036)]


def arm_bare(d, p):
    k = BUILDS[d.get("build", "average")][3] * (1.0 if d["sex"] == "m" else 0.88)
    ry = interp(p, [(a, b) for a, b, _ in ARM_BARE]) * k
    rp = interp(p, [(a, c) for a, _, c in ARM_BARE]) * k
    return ry, rp


def leg_bare(d, z):
    k = BUILDS[d.get("build", "average")][3]
    if d["sex"] == "f":
        k *= 1.0 if z > 0.6 else 0.93
    rx = interp(z, [(a, b) for a, b, _ in LEG_BARE]) * k
    ry = interp(z, [(a, c) for a, _, c in LEG_BARE]) * k
    return rx, ry


# ================================================================================================
# The figure
# ================================================================================================

class Dressed(gear.Gear):
    """Builds description d onto Fig f."""

    def __init__(self, f, d):
        self.f, self.d, self.cv = f, d, f.cv
        self.skin = _c(d["skin"])
        self.shade = _c(d.get("shade") or mix(self.skin, (0.25, 0.08, 0.05), 0.28))
        self.extra_x = K.LAYOUT["extra"][0]          # free columns of the "extra" rect, allocated left to right

    def take_extra(self, width):
        x0, y0, x1, y1 = K.LAYOUT["extra"]
        a = self.extra_x
        b = min(x1, a + width)
        self.extra_x = b
        return (a, y0, b, y1)

    # ------------------------------------------------------------------------------ build all
    def build(self):
        d = self.d
        self.f.slouch_amount = d.get("slouch", 0.0)
        self.torso()
        self.skirt()
        self.head()
        self.hair()
        self.hat()
        self.glasses()
        self.sleeves()
        self.legs()
        self.shoes()
        for x in d.get("extras", []):
            getattr(self, "x_" + x["kind"])(x)

    # ------------------------------------------------------------------------------ torso
    def torso(self):
        f, d, cv = self.f, self.d, self.cv
        t = d["torso"]
        tucked = t.get("tucked", True)
        zs = list(TORSO_ZS_TUCKED if tucked else TORSO_ZS_UNTUCKED)
        if t.get("top"):                              # a short torso (a crop top over a low waist)
            pass
        ease = t.get("ease", 0.0)
        bulk = t.get("bulk", 0.0)                     # a vest: more round the chest and belly
        rows = []
        for z in zs:
            w, df, db = torso_dims(d, z)
            e = ease * min(1.0, max(0.0, (1.5 - z) / 0.06))
            b = bulk * K._g(z, 1.2, 0.17) * min(1.0, max(0.0, (1.47 - z) / 0.06))
            hem = t.get("flare", 0.0) * max(0.0, (0.95 - z) / 0.18)
            rows.append((z, w + e + b * 0.6 + hem, df + e + b + hem * 0.6, db + e + b * 0.8 + hem * 0.6))
        self.rows = rows
        open_ = t.get("open", False)
        angles = K.open_angles(edge=t.get("edge_deg", 24), inner=t.get("inner_deg", 14)) if open_ else K.CLOSED_ANGLES
        chest = (lambda z: 0.011 * K._g(z, 1.27, 0.05)) if d["sex"] == "f" else (lambda z: 0.006 * K._g(z, 1.3, 0.06))
        neck_col = _c(t.get("neck") or d["skin"])
        cap0 = base_colour(t.get("lower") or d["legs"]["pattern"] or d["skin"]) if tucked else base_colour(t["pattern"])
        s = K.torso(f, rows, angles=angles, inset=t.get("inset", 0.018), cap0=cap0, cap1=neck_col, chest=chest)
        self.ts = s
        fill(cv, s.rect, t["pattern"], seed=1)

        def zr(z0, z1, a0=-180, a1=180):
            ya = s.px(0, s.v_of_z(z1))[1]
            yb = s.px(0, s.v_of_z(z0))[1]
            if a0 <= -180 and a1 >= 180:
                return (s.rect[0], ya, s.rect[2], yb)
            xa = s.rect[0] if a0 <= -180 else s.at(a0, z0)[0]
            xb = s.rect[2] if a1 >= 180 else s.at(a1, z0)[0]
            return (min(xa, xb), ya, max(xa, xb), yb)
        self.zr = zr
        if tucked:
            fill(cv, zr(0.84, t.get("waist", 0.99)), t.get("lower") or d["legs"]["pattern"], seed=2)
        for p in t.get("panels", []):                  # (pattern, z0, z1[, a0, a1])
            pat, z0, z1, *aa = p
            if aa and aa[0] > aa[1]:                   # round the back: two pieces
                fill(cv, zr(z0, z1, aa[0], 180), pat, seed=3)
                fill(cv, zr(z0, z1, -180, aa[1]), pat, seed=3)
            else:
                fill(cv, zr(z0, z1, *aa), pat, seed=3)
        if open_:                                      # what's worn under it, between the fronts
            under = t.get("under", d["skin"])
            gx0, gx1 = s.cell(0, 22)[0] - 1, s.cell(0, 1)[2] + 1     # the front gap: columns 22, 23, 0, 1
            fill(cv, (gx0, s.rect[1], gx1, s.rect[3]), under, seed=4)
            for p in t.get("under_panels", []):
                pat, z0, z1 = p
                fill(cv, (gx0, zr(z0, z1)[1], gx1, zr(z0, z1)[3]), pat, seed=5)
            edge = t.get("edge")
            if edge is not None:
                for i in range(s.bands):
                    for j in (2, 21):
                        cv.rect(s.cell(i, j), _c(edge), 0.85)
        for dc in t.get("decals", []):
            if dc[0] in ("box", "oval", "text", "star", "print", "shield") and abs(dc[1]) > 172:
                self.on_back(s, dc)
            else:
                getattr(self, "d_" + dc[0])(s, *dc[1:])
        # soft shading: under the arms, under the chest, at the hem
        for a in (90, 270):
            x, y = s.at(a, 1.25)
            cv.ellipse(x, y, s.w * 0.07, s.h * 0.35, (0, 0, 0), 0.22, soft=1.0, within=s.rect)
        x, y = s.at(0, 1.19 if d["sex"] == "f" else 1.22)
        cv.ellipse(x, y, 20, 6, (0, 0, 0), 0.14, soft=1.0, within=s.rect)
        if not tucked:
            cv.rect((s.rect[0], s.cell(0, 0)[1], s.rect[2], s.cell(0, 0)[3]), (0, 0, 0), 0.25)
        if t.get("collar"):
            c = t["collar"]
            K.collar(f, c.get("rows", [(1.465, 0.118, 0.092), (1.54, 0.078, 0.07)]), _c(c["colour"]),
                     lo=c.get("lo", 50), hi=c.get("hi", 310), step=c.get("step", 26), th=c.get("th", 0.012),
                     top=_c(c["top"]) if c.get("top") else None)
        K.neck(f, neck_col, r=t.get("neck_r", 0.052 if d["sex"] == "m" else 0.049))

    def on_back(self, s, dc):
        """A decal across the seam at the back: the texture is turned half way round, painted, and turned back."""
        x0, y0, x1, y1 = (int(v) for v in s.rect)
        px, half = self.cv.px, (x1 - x0) // 2
        ppd = abs(s.at(-165, 1.2)[0] - s.at(-179.9, 1.2)[0]) / 14.9

        class Back:
            rect, w, h = s.rect, s.w, s.h
            at = staticmethod(lambda t, z: (x0 + half + ((t % 360) - 180) * ppd, s.at(0, z)[1]))
            px_per_deg = staticmethod(lambda: ppd)
            px_per_m = staticmethod(s.px_per_m)
        px[y0:y1, x0:x1] = np.roll(px[y0:y1, x0:x1].copy(), half, 1)
        getattr(self, "d_" + dc[0])(Back, *dc[1:])
        px[y0:y1, x0:x1] = np.roll(px[y0:y1, x0:x1].copy(), -half, 1)

    # decals on the torso (painted). Angles: 0 front, + the figure's left, 180 back.
    def d_buttons(self, s, theta, z0, z1, n, col, r=1.5):
        for k in range(n):
            z = z0 + (z1 - z0) * k / max(1, n - 1)
            x, y = s.at(theta, z)
            self.cv.ellipse(x, y, r, r, _c(col), 0.95, within=s.rect)

    def d_line(self, s, a0, z0, a1, z1, w, col, alpha=0.9):
        xa, ya = s.at(max(-179.9, min(179.9, a0)), z0)
        xb, yb = s.at(max(-179.9, min(179.9, a1)), z1)
        self.cv.line(xa, ya, xb, yb, w, _c(col), alpha, within=s.rect)

    def d_box(self, s, theta, z, w_deg, h_m, col, alpha=1.0, border=None):
        x, y = s.at(theta, z)
        ppd, ppm = s.px_per_deg(), s.px_per_m()
        r = (x - w_deg * ppd / 2, y - h_m * ppm / 2, x + w_deg * ppd / 2, y + h_m * ppm / 2)
        if isinstance(col, tuple) and isinstance(col[0], str) and len(col) > 1 and col[0] in (
                "plaid", "denim", "knit", "rib", "woodland", "chocchip", "stripes", "geo", "floral", "cord",
                "leather", "mesh", "nylon", "linen", "solid", "check", "acid"):
            fill(self.cv, r, col, seed=9)
        else:
            self.cv.rect(r, _c(col), alpha)
        if border:
            for e in ((r[0], r[1], r[2], r[1] + 1.2), (r[0], r[3] - 1.2, r[2], r[3]), (r[0], r[1], r[0] + 1.2, r[3]),
                      (r[2] - 1.2, r[1], r[2], r[3])):
                self.cv.rect(e, _c(border), 0.9)

    def d_oval(self, s, theta, z, w_deg, h_m, col, border=None):
        x, y = s.at(theta, z)
        ppd, ppm = s.px_per_deg(), s.px_per_m()
        if border:
            self.cv.ellipse(x, y, w_deg * ppd / 2 + 1.2, h_m * ppm / 2 + 1.2, _c(border), 1.0, within=s.rect)
        self.cv.ellipse(x, y, w_deg * ppd / 2, h_m * ppm / 2, _c(col), 1.0, within=s.rect)

    def d_text(self, s, theta, z, text, px, col):
        x, y = s.at(theta, z)
        letters(self.cv, x, y, text, px, _c(col), within=s.rect)

    def d_star(self, s, theta, z, r, col):
        x, y = s.at(theta, z)
        pts = []
        for k in range(11):
            a = -math.pi / 2 + k * math.pi / 5
            rr = r if k % 2 == 0 else r * 0.45
            pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr))
        for k in range(10):
            self.cv.line(x, y, pts[k][0], pts[k][1], 2.0, _c(col), 1.0, within=s.rect)
            self.cv.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 1.2, _c(col), 1.0, within=s.rect)
        self.cv.ellipse(x, y, r * 0.5, r * 0.5, _c(col), 1.0, within=s.rect)

    def d_shield(self, s, theta, z, r, col):
        x, y = s.at(theta, z)
        self.cv.ellipse(x, y - r * 0.1, r * 0.8, r * 0.9, _c(col), 1.0, within=s.rect)
        self.cv.line(x - r * 0.6, y + r * 0.4, x, y + r * 1.1, 2.0, _c(col), 1.0, within=s.rect)
        self.cv.line(x + r * 0.6, y + r * 0.4, x, y + r * 1.1, 2.0, _c(col), 1.0, within=s.rect)
        self.cv.ellipse(x, y, r * 0.35, r * 0.35, dark(col, 0.3), 0.8, within=s.rect)

    def d_tie(self, s, z_top, z_bot, col, motif=None, loose=False, knot_w=4):
        """A tie down the front (theta 0); loose: the knot pulled down and the collar open above it."""
        cv = self.cv
        col = _c(col)
        x, yt = s.at(0, z_top)
        _, yb = s.at(0, z_bot)
        if loose:
            cv.line(x - 4, yt - 6, x, yt, 1.4, dark(col, 0.3), 0.7, within=s.rect)
            cv.line(x + 4, yt - 6, x, yt, 1.4, dark(col, 0.3), 0.7, within=s.rect)
        for k in range(int(yb - yt)):
            t = k / max(1, yb - yt)
            w = knot_w * 0.6 + knot_w * 0.9 * t
            cv.rect((x - w / 2, yt + k, x + w / 2, yt + k + 1), col)
        cv.rect((x - knot_w / 2, yt - 2, x + knot_w / 2, yt + 3), dark(col, 0.2))
        if motif:
            rng = np.random.default_rng(5)
            for _ in range(int((yb - yt) / 2)):
                yy = rng.uniform(yt + 4, yb - 2)
                t = (yy - yt) / max(1, yb - yt)
                w = knot_w * 0.6 + knot_w * 0.9 * t
                cv.ellipse(x + rng.uniform(-w / 3, w / 3), yy, 0.8, 0.8, _c(motif), 0.9, within=s.rect)
        cv.line(x - knot_w * 0.75, yb - 2, x, yb + 1.5, 1.0, dark(col, 0.4), 0.8, within=s.rect)
        cv.line(x + knot_w * 0.75, yb - 2, x, yb + 1.5, 1.0, dark(col, 0.4), 0.8, within=s.rect)

    def d_vneck(self, s, z_low, width_deg, pat, z_top=1.5):
        """A V opening at the front showing pat (a blouse, a shirt)."""
        cv = self.cv
        x0, y0 = s.at(0, z_low)
        steps = 14
        for k in range(steps + 1):
            z = z_low + (z_top - z_low) * k / steps
            half = width_deg * k / steps
            xa = s.at(-half, z)[0]
            xb = s.at(half, z)[0]
            y = s.at(0, z)[1]
            fill(cv, (min(xa, xb), y - 2, max(xa, xb), y + 2), pat, seed=11)

    def d_collar_points(self, s, col, spread=14, z=1.49, length=0.035):
        """A shirt's collar points at the neck."""
        for side in (1, -1):
            x0, y0 = s.at(side * 3, z)
            x1, y1 = s.at(side * spread, z - 0.004)
            x2, y2 = s.at(side * (spread * 0.55), z - length)
            for t in range(7):
                a = t / 6
                self.cv.line(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x2, y2, 1.6, _c(col), 1.0, within=s.rect)
            self.cv.line(x1, y1, x2, y2, 1.0, dark(col, 0.3), 0.8, within=s.rect)

    def d_band(self, s, z0, z1, col, alpha=1.0):
        r = self.zr(z0, z1)
        if isinstance(col, tuple) and isinstance(col[0], str) and not col[0].startswith("#"):
            fill(self.cv, r, col)
        else:
            self.cv.rect(r, _c(col), alpha)

    def d_print(self, s, theta, z, cols, r=8):
        """A round band-tee print."""
        x, y = s.at(theta, z)
        c = [_c(k) for k in cols]
        self.cv.ellipse(x, y, r, r * 0.9, c[0], 0.9, within=s.rect)
        self.cv.ellipse(x, y, r * 0.62, r * 0.56, c[1], 1.0, within=s.rect)
        self.cv.ellipse(x, y, r * 0.3, r * 0.3, c[2 % len(c)], 1.0, within=s.rect)

    def d_stain(self, s, theta, z, rx_deg, ry_m, col, alpha=0.35):
        x, y = s.at(theta, z)
        self.cv.ellipse(x, y, rx_deg * s.px_per_deg(), ry_m * s.px_per_m(), _c(col), alpha, soft=1.0, within=s.rect)

    def d_vstripe(self, s, a0, a1, z0, z1, col):
        """A stripe up and down, from angle a0 to a1."""
        r = self.zr(z0, z1, a0, a1)
        fill(self.cv, r, col, 12) if isinstance(col, tuple) else self.cv.rect(r, _c(col))

    def d_pockets(self, s, z, w_deg, h_m, spread=32):
        """A pair of patch pockets, their edges darker than the cloth."""
        for a in (spread, -spread):
            x, y = s.at(a, z)
            w, h = w_deg * s.px_per_deg() / 2, h_m * s.px_per_m() / 2
            for r in ((x - w, y - h, x + w, y - h + 1.6), (x - w, y + h - 1, x + w, y + h), (x - w, y - h, x - w + 1, y + h), (x + w - 1, y - h, x + w, y + h)):
                self.cv.rect(r, (0, 0, 0), .38)

    def d_ink(self, s, theta, z, w_deg, h_m, seed, n=2):
        """A tattoo on bare chest or back."""
        x, y = s.at(theta, z)
        w, h = w_deg * s.px_per_deg() / 2, h_m * s.px_per_m() / 2
        self.ink((x - w, y - h, x + w, y + h), seed, n=n)

    def d_tiedye(self, s, cols, seed=5):
        """A spiral of colours from the middle of the chest."""
        x0, y0, x1, y1 = (int(v) for v in s.rect)
        cx, cy = s.at(8, 1.22)
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(float)
        side = abs(s.at(90, 1.2)[0] - s.at(0, 1.2)[0])           # the back mirrors the front, so the spiral meets itself
        d_ = xx - s.at(0, 1.2)[0]
        xx = s.at(0, 1.2)[0] + np.sign(d_) * np.where(np.abs(d_) < side, np.abs(d_), side - (np.abs(d_) - side) * side / max(1, (x1 - x0) / 2 - side))
        a, r = np.arctan2(yy - cy, xx - cx), np.hypot(yy - cy, xx - cx)
        n = FK._noise(xx.shape, (6, 6), seed)
        q = ((a / (2 * math.pi) * len(cols) + r / 26 + n * .35) % len(cols))
        c = np.array([_c(k) for k in cols])
        i = q.astype(int) % len(cols)
        t = np.clip((q % 1 - .6) / .4, 0, 1)[..., None]
        self.cv.px[y0:y1, x0:x1] = (c[i] * (1 - t) + c[(i + 1) % len(cols)] * t) * (1 + .10 * n[..., None])

    def d_robe(self, s, pat, mid=1.27, swing=.20, seed=6):
        """A robe over the figure's left shoulder and under the right arm: cloth below a slanting edge, folds along it."""
        x0, y0, x1, y1 = (int(v) for v in s.rect)
        keep = self.cv.px[y0:y1, x0:x1].copy()
        fill(self.cv, s.rect, pat, seed)
        ts = np.linspace(-179.9, 179.9, 181)
        th = np.interp(np.arange(x0, x1) + .5, [s.at(t, 1.2)[0] for t in ts], ts)
        zz = np.linspace(.775, 1.5, 60)
        z = np.interp(np.arange(y0, y1) + .5, [s.at(0, q)[1] for q in zz[::-1]], zz[::-1])
        d = (mid + swing * np.sin(np.radians(th)))[None] - z[:, None]
        n = np.sin(d * 150 + 2.0 * np.sin(np.radians(th) * 2)[None]) * .16 + np.sin(d * 67) * .10
        cloth = self.cv.px[y0:y1, x0:x1] * (1 + n[..., None] * np.clip(d / .03, 0, 1)[..., None])
        m = np.clip(d / .003 + .5, 0, 1)[..., None]
        sh = 1 - .35 * np.exp(-np.clip(-d, 0, 1) / .010)[..., None]
        self.cv.px[y0:y1, x0:x1] = np.clip(cloth * m + keep * sh * (1 - m), 0, 1)

    def d_zip(self, s, theta, z0, z1, col):
        self.d_line(s, theta, z0, theta, z1, 1.6, col, 0.95)

    # ------------------------------------------------------------------------------ skirt / coat tails
    def skirt(self):
        sk = self.d.get("skirt")
        if not sk:
            return
        f, d, cv = self.f, self.d, self.cv
        top, hem = sk.get("top", 0.92), sk["hem"]
        flare = sk.get("flare", 0.12)
        n = sk.get("n", 16)
        open_deg = sk.get("open", 0)                  # a coat open at the front: no columns there
        span = sk.get("span")                         # an apron, a shirt tied round the waist: only from a to b
        if span:
            angles = [span[0] + (span[1] - span[0]) * j / (n - 1) for j in range(n)]
            open_deg = 1
        elif open_deg:
            angles = [open_deg + (360 - 2 * open_deg) * j / (n - 1) for j in range(n)]
        else:
            angles = [360 * j / n for j in range(n)]
        nz = sk.get("rings", 5)
        rings, zs = [], []
        for i in range(nz):
            z = top + (hem - top) * i / (nz - 1)
            w, df, db = torso_dims(d, max(z, 0.78))
            e = sk.get("ease", 0.012) + flare * (top - z)
            # never inside the legs' spread: the hips' width at least
            w = max(w + e, 0.17 + flare * (top - z))
            pts = []
            for j, a in enumerate(angles):
                t = math.radians(a)
                bump = sk.get("pleats", 0.0) * (1 if j % 2 else -1) * min(1.0, (top - z) / 0.1)
                sx, cx = math.sin(t), math.cos(t)
                rx = w + bump
                ry = (df if cx > 0 else db) + e + bump
                pts.append(Vector((rx * sx, f.slouch(z) - ry * cx, z)))
            if sk.get("rag") and i == nz - 1:
                rng = np.random.default_rng(3)
                for p in pts:
                    p.z += rng.uniform(-sk["rag"], 0)
            rings.append(pts)
            zs.append(z)
        rect = self.take_extra(sk.get("px", 80 if d.get("hat") else 110))
        us = [((a + 180.0) % 360.0) / 360.0 for a in angles]
        if open_deg:
            us = [j / (n - 1) for j in range(n)]
        surf = TK.Surface(rect, us, TK.ring_vs(rings, True), zs=zs)
        f.B.loft_tex(rings, "skirt", surf, closed=not open_deg)
        fill(cv, rect, sk["pattern"], seed=21)
        if sk.get("hem_col"):
            x0, y0, x1, y1 = rect
            cv.rect((x0, y1 - sk.get("hem_px", 4), x1, y1), _c(sk["hem_col"]))
        if sk.get("pleats"):
            x0, y0, x1, y1 = rect
            for j in range(n):
                x = surf.px(us[j], 0)[0]
                cv.line(x, y0 + (y1 - y0) * 0.15, x, y1, 1.0, dark(base_colour(sk["pattern"]), 0.35), 0.6, within=rect)
        if open_deg:                                   # the inside of the coat, on the back faces
            pass
        for dc in sk.get("decals", []):
            if dc[0] == "belt":
                x0, y0, x1, y1 = rect
                cv.rect((x0, y0, x1, y0 + 5), _c(dc[1]))
            elif dc[0] == "folds":                       # long cloth hanging: soft vertical folds
                x0, y0, x1, y1 = rect
                g = FK._noise((int(y1 - y0), int(x1 - x0)), (90, 5), 23)[..., None] * np.linspace(.3, 1, int(y1 - y0))[:, None, None]
                px = cv.px[int(y0):int(y1), int(x0):int(x1)]
                px[:] = np.clip(px * (1 + (dc[1] if len(dc) > 1 else .3) * g), 0, 1)
            elif dc[0] == "stripe":                      # up and down at u (0..1), w px wide
                x = surf.px(dc[1], 0)[0]
                cv.rect((x - dc[2], rect[1], x + dc[2], rect[3]), _c(dc[3]))
            elif dc[0] == "buttons":
                x = surf.px(dc[1], 0)[0]
                for k in range(dc[2]):
                    cv.ellipse(x, rect[1] + 5 + (rect[3] - rect[1] - 10) * k / max(1, dc[2] - 1), 1.3, 1.3, _c(dc[3]), .95, within=rect)
        self.skirt_surf = surf

    # ------------------------------------------------------------------------------ head and face
    def head(self):
        """The face is faces.py's (bones, age, marks); the description gives the colours."""
        d, fc, hair = self.d, self.d.get("face", {}), self.d.get("hair", {})
        fem = d["sex"] == "f"
        covers = hair.get("open") in ("face", "bob") or hair.get("style") in ("long", "bob")
        self.hs = K.person_head(self.f, d["id"], dict(
            skin=self.skin, shade=self.shade, iris=fc.get("iris", "#4a3020"), lash=fc.get("lash", "#1e1410"),
            brow=fc.get("brow", hair.get("colour", "#2a1e16")), lip=_c(fc.get("lip", mix(self.skin, (0.55, 0.2, 0.2), 0.35))),
            sclera=fc.get("sclera"), blush=fc.get("blush"), freckles=fc.get("freckles"),
            beard_col=fc.get("beard", fc.get("stubble"))), ears=not covers, ear_size=0.92 if fem else 1.0)

    # ------------------------------------------------------------------------------ hair
    OPEN = {
        "face": [(1.83, 0), (1.765, 0), (1.76, 6), (1.75, 15), (1.72, 30), (1.69, 40), (1.655, 47), (1.62, 52), (1.585, 56),
                 (1.55, 59), (1.5, 63), (1.0, 63)],
        "short": [(1.85, 0), (1.765, 0), (1.75, 40), (1.73, 52), (1.71, 64), (1.685, 80), (1.655, 98), (1.625, 114),
                  (1.6, 124), (1.5, 126)],
        "sleek": [(1.85, 0), (1.776, 0), (1.757, 12), (1.735, 32), (1.712, 52), (1.69, 76), (1.665, 104), (1.635, 122),
                  (1.6, 136), (1.5, 140)],
        "bob": [(1.85, 0), (1.775, 0), (1.77, 13), (1.74, 26), (1.71, 36), (1.675, 45), (1.64, 51), (1.6, 55), (1.56, 57),
                (1.52, 59), (1.4, 60)],
        "receding": [(1.85, 0), (1.8, 12), (1.78, 34), (1.76, 50), (1.735, 64), (1.71, 74), (1.685, 84), (1.655, 98),
                     (1.625, 114), (1.6, 124), (1.5, 126)],
        "horseshoe": [(1.85, 96), (1.6, 112), (1.5, 112)],
        "pixie": [(1.85, 0), (1.77, 0), (1.75, 10), (1.73, 28), (1.7, 48), (1.67, 70), (1.64, 92), (1.61, 110),
                  (1.58, 118), (1.5, 120)],
    }

    def hair_rows(self, h):
        """Rows (z, a, front, back, opening, thickness) for hair_shell from a hair description."""
        lift = h.get("lift", 0.012)                    # crown above the scalp
        side = h.get("side", 0.012)                    # offset at the sides
        back = h.get("back", side)
        front = h.get("front", side)
        bottom = h.get("bottom", 1.6)
        n = h.get("rows", 11)
        opening = self.OPEN[h.get("open", "short")]
        flat = h.get("flat")
        flare = h.get("flare", 0.0)
        W = self.hs.g["width"]
        zc = 1.786 + lift
        top = h.get("top", 1.79)                       # where the dome starts closing (cut off by a hat)
        # the dome spaced by angle (round on top), then evenly down to the bottom
        nd = max(3, (n - 1) // 2)
        dome = [1.705 + (zc - 1.705) * math.cos(math.radians(90 * k / nd)) for k in range(1, nd + 1)]
        if flat:
            dome = [zc - 0.004] + [z for z in dome if z < zc - 0.03]
        below = list(np.linspace(1.705, bottom, n - len(dome)))[1:]
        zs = [zc] + dome + below
        rows = []
        prev = None
        for i, z in enumerate(zs):
            o = interp(z, opening)
            if i == 0:
                if flat:
                    rx, fr, bk = K.head_profile(1.72)
                    rows.append((z, (rx * W + side) * flat, (fr + front) * flat, (bk + back) * flat, o, 0.02))
                else:
                    rows.append((z, 0.004, 0.004, 0.005, o, 0.002))
                continue
            if z > 1.705:
                rx, fr, bk = K.head_profile(1.705)
                k = math.sqrt(max(0.0, 1 - ((z - 1.705) / (zc - 1.705)) ** 2))
                if flat:
                    k = max(k, flat)
                k = max(k, 0.12)
                a, fr_, bk_ = (rx * W + side) * k, (fr + front) * k, (bk + back) * k
            else:
                rx, fr, bk = K.head_profile(max(z, 1.56))
                a, fr_, bk_ = rx * W + side, fr + front, bk + back
                if prev is not None and z < 1.66 and h.get("open") in ("face", "bob"):
                    a = max(a, prev[1]) + flare * 0.3
                    fr_ = max(fr_, prev[2])
                    bk_ = max(bk_, prev[3]) + flare * 0.3
            th = max(0.004, min(side, back, front) + 0.003) if z < 1.75 else max(0.004, min(a, fr_, bk_) * 0.5)
            row = (z, a, fr_, bk_, o, min(th, a * 0.8))
            rows.append(row)
            prev = row
        if h.get("cut_above"):
            rows = [r for r in rows if r[0] <= h["cut_above"]]
        return rows

    def hair(self):
        h = self.d.get("hair")
        if h and h.get("style") == "shaved":           # a shaved scalp: its shadow painted on the skin
            T, Z, _X = self.hs.grid
            line = np.interp(np.abs(T), *zip(*FK.HAIRLINES["short"]))
            m = (FK._smooth(Z - line, -.004, .012) * h.get("shade", .30) * (1 + .15 * FK._noise(T.shape, (1.4, 1.4), 9)))[..., None]
            x0, y0, x1, y1 = (int(v) for v in self.hs.surface.rect)
            px = self.cv.px[y0:y1, x0:x1]
            px[:] = np.clip(px * (1 - m) + np.asarray(_c(h["colour"])) * m, 0, 1)
        if not h or h.get("style") in ("bald", "shaved"):
            return
        f, cv = self.f, self.cv
        col = _c(h["colour"])
        self.hair_colour = col
        dk = _c(h.get("dark") or dark(col, 0.45))
        lt = _c(h.get("light") or light(col, 0.22))
        yc = self.hs.yc
        rows = self.hair_rows(h)
        curl = h.get("curl", 0.0)
        o = h.get("open", "short")
        cap = dict(line={"receding": "receding", "horseshoe": "short"}.get(o, o), lift=h.get("lift", 0.012), side=h.get("side", 0.012),
                   back=h.get("back"), front=h.get("front"), bottom=h.get("bottom", 1.6), top_cut=h.get("cut_above"),
                   flat=h.get("flat"), curls=h.get("curls", 0.0) * 0.8, flare=h.get("flare", 0.0) * 2, seed=h.get("seed", 51),
                   curl=curl, shine=h.get("shine", False), grey=h.get("grey", 0.0), fade=h.get("fade"), part=h.get("part"),
                   back_=o == "sleek" and not curl, thin=h.get("thin", 0.0), lines=h.get("lines", False),
                   locks=h.get("curl_locks"),
                   sweep=0.014 if o == "short" and not h.get("flat") and not h.get("cut_above") else 0.0)
        if h.get("fringe"):
            cap["fringe"] = h["fringe"]["bottom"] - 0.022
        for k in ("grey_col", "temples", "fade_col"):
            if h.get(k):
                cap[k] = _c(h[k])
        cap.update(faces.FACES[self.d["id"]]["hair"])
        cap["swept"] = cap.pop("back_")
        self.hair_surf = K.cap_hair(f, self.hs, col, dk, lt, **{k: v for k, v in cap.items() if v is not None})
        hr = K.LAYOUT["hair2"]
        TK.hair_strands(cv, hr, col, dk, lt, seed=55, curl=curl, length=h.get("length2", 14))
        if h.get("cloth"):                            # a veil or headscarf, cut like long hair but painted as cloth
            for k, r in enumerate((K.LAYOUT["hair"], hr)):
                fill(cv, r, h["cloth"], 57 + k)
                g = FK._noise((int(r[3] - r[1]), int(r[2] - r[0])), (70, 9), 24 + k)[..., None]
                px = cv.px[int(r[1]):int(r[3]), int(r[0]):int(r[2])]
                px[:] = np.clip(px * (1 + .28 * g), 0, 1)
        # pieces
        if h.get("back_curtain"):                     # long hair down the back (below the shell)
            bc = h["back_curtain"]
            brings = []
            zs = list(np.linspace(rows[-1][0] + 0.03, bc["bottom"], bc.get("rows", 6)))
            for i, z in enumerate(zs):
                w, df, db = torso_dims(self.d, max(z, 1.3))
                a = max(rows[-1][1] * 0.95, w * 0.62 if z < 1.48 else rows[-1][1]) + bc.get("vol", 0.0)
                dd = max(rows[-1][3], db + 0.02 if z < 1.47 else rows[-1][3]) + bc.get("vol", 0.0)
                if i == 0:                            # its top tucked up under the rest
                    a, dd = a * 0.86, dd * 0.86
                r = K.hair_arc(z, a, dd, dd, 0, 0.022, f.slouch(z) + 0.005, M=9, lo=bc.get("lo", 112),
                               hi=bc.get("hi", 248))
                if i == len(zs) - 1:
                    rag = [0.0, -0.04, -0.012, -0.055, -0.018, -0.05, -0.008, -0.042, 0.0]
                    for k in range(9):
                        r[k].z += rag[k] * bc.get("rag", 1.0)
                        r[17 - k].z += rag[k] * bc.get("rag", 1.0)
                brings.append(r)
            sb = TK.Surface(K.LAYOUT["hair2"], [j / 18 for j in range(18)], TK.ring_vs(brings, True))
            f.B.loft_tex(brings, "hair_back", sb, cap1=dk)
        if h.get("locks"):                            # locks over the shoulders / framing the face
            for (x0_, y0_, z0), wd, ln, dx in h["locks"]:
                for side in (1, -1):
                    path = []
                    for k in range(5):
                        t = k / 4
                        p = Vector((side * (x0_ + dx * t + h.get("lock_wave", 0.0) * math.sin(t * 8)),
                                    yc + y0_ - 0.03 * t * ln, z0 - ln * t))
                        thin = 0.35 if k == 0 else 1.0          # grown out of the rest, not stuck on
                        path.append((p, thin * wd * (1 - 0.45 * t), thin * wd * 0.7 * (1 - 0.4 * t)))
                    K.tube(f, path, "hair_lock", None, n=5, ref=(0, -1, 0), cap1=dk, rect="hair2")
        if h.get("bun"):                              # a bun: (x, y from the head centre, z, radius)
            for (bx, by, bz, br) in h["bun"]:
                rings = []
                for k in range(5):
                    t = -0.8 + 1.6 * k / 4
                    r = br * math.sqrt(1 - t * t)
                    rings.append(vring(bz + br * t, r, r, r, 8, xc=bx, yc=yc + by))
                rings = rings[::-1]
                surf = K._surface(f, "hair2", rings)
                f.B.loft_tex(rings, "hair_bun", surf, cap0=col, cap1=col)
                if h.get("scrunchie"):
                    K.torus(f, (bx, yc + by - br * 0.35 * (1 if by > 0 else 0), bz - br * 0.75),
                            (0, 0.6 if by > 0 else 0, 0.8), (1, 0, 0), br * 0.75, 0.012, _c(h["scrunchie"]),
                            "hair_bun", segs=10, sides=4)
        if h.get("ponytail"):
            pt = h["ponytail"]
            L = pt.get("length", 1.0)
            if pt.get("low"):
                path = [((0, yc + 0.095, 1.63), 0.014, 0.014), ((0, yc + 0.115, 1.61), 0.016, 0.015),
                        ((0, yc + 0.122, 1.58), 0.014, 0.013), ((0, yc + 0.125, 1.55), 0.008, 0.008)]
            else:
                path = [((0, yc + 0.05, 1.768), 0.03, 0.03), ((0, yc + 0.088, 1.799), 0.037, 0.037),
                        ((0, yc + 0.12, 1.806), 0.04, 0.036), ((0, yc + 0.148, 1.785), 0.042, 0.037),
                        ((0, yc + 0.166, 1.745), 0.043, 0.037), ((0, yc + 0.175, 1.695), 0.041, 0.035),
                        ((0, yc + 0.172, 1.645), 0.038, 0.032), ((0, yc + 0.164, 1.595), 0.033, 0.029),
                        ((0, yc + 0.152, 1.545), 0.027, 0.024), ((0, yc + 0.14, 1.5), 0.018, 0.017),
                        ((0, yc + 0.13, 1.46), 0.006, 0.006)]
                if L != 1.0:
                    path = [((0, p[1], 1.79 + (p[2] - 1.79) * L), a, b) for p, a, b in path]
            K.tube(f, path, "ponytail", None, n=8, cap0=col, cap1=dk, rect="hair2")
            if pt.get("tie"):
                p, a, b = path[1]
                K.torus(f, p, (0, 0.6, 0.35) if not pt.get("low") else (0, 0.7, -0.6), (0, 0, 1), a * 1.05, 0.01,
                        _c(pt["tie"]), "ponytail", segs=10, sides=4)
        if h.get("braids"):                           # micro-braids from the shell's edge to the shoulders
            br = h["braids"]
            n, hs = br.get("n", 10), self.hair_surf
            for k in range(n):
                deg = br.get("lo", 62) + (br.get("hi", 298) - br.get("lo", 62)) * k / (n - 1)
                z0 = hs.ze(deg) + 0.012
                p0 = hs.at(deg, z0)
                out = Vector((p0.x, p0.y - yc, 0)).normalized()
                L = br.get("length", 0.14) * (1 + 0.10 * math.sin(k * 2.4)) + z0 - 1.614
                path = []
                for m, (t, rr) in enumerate(((0, 0.0045), (0.12, 0.0085), (0.4, 0.0078), (0.7, 0.0084), (0.93, 0.0072), (1.0, 0.003))):
                    p = p0 + out * (-0.005 + 0.012 * min(1, t * 6) + 0.004 * t) + Vector((0.004 * math.sin(k * 3 + t * 5), 0, -L * t))
                    path.append((p, rr, rr))
                K.tube(f, path, "hair_braid", None, n=4, ref=(0, 0, 1), cap1=dk, rect="hair2")
        for clip in h.get("clips", []):               # butterfly clips, barrettes, a claw clip: on the hair, facing out
            (cx, cy, cz), hs = clip["at"], self.hair_surf
            a = math.degrees(math.atan2(cx, -cy))
            q = hs.at(a, cz)
            nrm = Vector((q.x, q.y - yc, 0)).normalized()
            q = q - nrm * (0.002 if h.get("curl_locks") else -clip["size"][1] * 0.25)
            self.x_box(dict(at=(q.x, q.y - yc, cz), normal=tuple(nrm), size=clip["size"], colour=clip["colour"], tag="hat", head=True))

    # ------------------------------------------------------------------------------ hats
    def hat(self):
        h = self.d.get("hat")
        if h:
            hats.wear(self, h, fill, _c)

    # ------------------------------------------------------------------------------ glasses
    def head_pt(self, theta, z, out=0.0):
        return self.hs.point(theta, z, out=out)

    def glasses(self):
        g = self.d.get("glasses")
        if not g:
            return
        f, d = self.f, self.d
        kind = g["kind"]
        col = _c(g["colour"])
        ez = 1.672 + (g.get("perch_dz", 0.078) if g.get("perch") else 0.0)
        rx, ry = {"round": (0.017, 0.017), "rect": (0.023, 0.0135), "aviator": (0.024, 0.021), "thick": (0.023, 0.018),
                  "bcg": (0.024, 0.019), "oval": (0.019, 0.015)}[kind]
        th = {"round": 0.0018, "rect": 0.0018, "aviator": 0.0016, "thick": 0.0045, "bcg": 0.005, "oval": 0.0016}[kind]
        segs = 10
        inner_pts = {}
        for side in (1, -1):
            if g.get("perch"):
                c = self.head_pt(side * 21, ez, out=0.012)
            else:                                       # on the bridge of the nose, clear of the brows and lashes
                x_ = self.hs.ex
                brow = min(self.hs.point(side * a, z).y for a in (16, 24, 32) for z in ((self.hs.bz - 0.003, self.hs.ez, 1.650)
                                                                                             + ((self.hs.ez - .010, self.hs.ez - ry - .003) if d.get("roomy") else ())))
                c = Vector((0, brow - 0.0035, self.hs.ez - 0.003))
                _ = x_
            c.x = side * max(self.hs.ex + 0.001, rx + 0.0085)
            ax = Vector((math.sin(math.radians(side * 8)), -math.cos(math.radians(side * 8)), 0.0))
            if g.get("perch"):
                ax = (ax + Vector((0, 0, 0.6))).normalized()
            up = Vector((0, 0, 1))
            u = up.cross(ax).normalized() * -1          # horizontal, along the face
            w = ax.cross(u).normalized()
            pts = []
            for k in range(segs):
                a = 2 * math.pi * k / segs
                r1, r2 = rx, ry
                if kind == "aviator":                   # teardrop: fuller low and outward
                    lowout = max(0.0, -math.sin(a)) * max(0.0, side * math.cos(a) * -1 + 0.3)
                    r2 *= 1 + 0.25 * lowout
                pts.append(c + u * (r1 * math.cos(a)) + w * (r2 * math.sin(a)))
            rings = []
            for k in range(segs + 1):
                p = pts[k % segs]
                rad = (p - c).normalized()
                rings.append([p + rad * th, p - rad * th * 0.4 + ax * th, p - rad * th * 0.4 - ax * th * 0.6])
            f.B.loft(rings, "glasses", lambda i, j: col)
            if g.get("lens"):
                ids = f.B.ring(pts, "glasses")
                f.B.face(ids if side > 0 else ids[::-1], _c(g["lens"]))
            # temple arm from the outer edge to the ear
            outer = max(pts, key=lambda p: side * p.x)
            ear = Vector((side * (float(self.hs.W(1.672)) + 0.004), self.hs.yc + 0.006, (1.676 if not g.get('perch') else ez - 0.012)))
            K.tube(f, [(outer, 0.0022, 0.0022), (outer.lerp(ear, 0.5) + Vector((side * 0.004, 0, 0.002)), 0.002, 0.002),
                       (ear, 0.0018, 0.0018)], "glasses", lambda i, j: col, n=3, ref=(0, 0, 1))
            inner_pts[side] = min(pts, key=lambda p: side * p.x)
        a, b = inner_pts[1], inner_pts[-1]
        mid = (a + b) / 2 + Vector((0, -0.002, 0.004))
        K.tube(f, [(a + Vector((0, 0, 0.004)), 0.002, 0.002), (mid, 0.002, 0.002), (b + Vector((0, 0, 0.004)), 0.002, 0.002)],
               "glasses", lambda i, j: col, n=3, ref=(0, 0, 1))

    # ------------------------------------------------------------------------------ arms
    def sleeves(self):
        f, d, cv = self.f, self.d, self.cv
        sl = d.get("sleeves", {})
        length = sl.get("length", "long")
        end = {"long": 1.97, "short": 0.5, "elbow": 0.82, "pushed": 1.4, "rolled": 0.72, "none": -0.2,
               "three_quarter": 1.55, "cap": 0.2}[length] if not isinstance(length, (int, float)) else length
        fit = sl.get("fit", 0.012)
        roll = sl.get("roll", 0.0)
        ps = [-0.15, 0.05, 0.3, 0.6, 0.88, 1.1, 1.4, 1.7, 1.9, 1.97]
        stops, cloth = [], []
        for p in ps:
            if end < 1.96 and abs(p - end) < 0.06:
                continue
            stops.append(p)
        if end < 1.96:
            stops += [end - 0.035, end, end + 0.02]
        stops = sorted(set(round(p, 4) for p in stops))
        rings_spec = []
        for p in stops:
            ry, rp = arm_bare(d, p)
            is_cloth = p <= end + 1e-6
            if not is_cloth and p > 1.35:                 # a bare forearm narrows to the hand's wrist (0.031 x 0.022)
                q, k = min(1.0, (p - 1.35) / 0.6), 0.92 if d["sex"] == "f" else 1.0
                q = q * q * (3 - 2 * q)
                ry, rp = ry + (0.032 * k - ry) * q, rp + (0.0245 * k - rp) * q
            e = fit if is_cloth else 0.0
            if is_cloth and end < 1.96 and abs(p - end) < 1e-6:
                e += roll + 0.004
            if is_cloth and p < 0.05:
                e += sl.get("shoulder", 0.0)
            rings_spec.append(("u" if p < 1.0 else "f", p if p < 1.0 else p - 1.0, ry + e, rp + e))
            cloth.append(is_cloth)
        pat = sl.get("pattern", d["torso"]["pattern"])
        for side in ("L", "R"):
            s = K.sleeve(f, side, rings_spec, n=12, cloth=cloth, cuff_colour=_c(sl.get("cuff", dark(base_colour(pat), 0.3))) if end >= 1.96 else None)
            hands = d.get("hands", {})
            glove = hands.get("glove")
            self.mitten(side, _c(glove) if glove else self.skin, size=0.92 if d["sex"] == "f" else 1.0,
                        tips=self.skin if hands.get("fingerless") else None)
        x0, y0, x1, y1 = s.rect
        if any(cloth):
            idx = 1 + max(i for i, c in enumerate(cloth) if c)    # (the sleeve opens with a ring closing the shoulder)
            v_end = s.vs[idx] if end < 1.96 else 1.0
        else:
            v_end = 0.0
        ye = y0 + (y1 - y0) * v_end + (1.0 if end < 1.96 else 0)
        cv.rect(s.rect, self.skin)
        cv.noise(s.rect, 0.025, cell=3, seed=71)
        if v_end > 0:
            fill(cv, (x0, y0, x1, ye), pat, seed=72)
            if end < 1.96:
                if roll or sl.get("hem"):
                    cv.rect((x0, ye - (y1 - y0) * 0.05, x1, ye), _c(sl.get("hem", dark(base_colour(pat), 0.15))))
                cv.rect((x0, ye - 1.2, x1, ye), dark(base_colour(pat), 0.4), 0.6)
                y2 = y0 + (y1 - y0) * s.vs[idx + 1]          # the sleeve's open end round the arm: its dark inside
                cv.rect((x0, ye, x1, y2 - 1), dark(base_colour(pat), 0.55))
            else:
                cuff = sl.get("cuff_band")
                if cuff:
                    cv.rect((x0, y1 - (y1 - y0) * 0.1, x1, y1), _c(cuff))
        for dc in sl.get("decals", []):
            if dc[0] == "stripe":                      # down the outside of the arm
                xm = (x0 + x1) / 2
                cv.rect((xm - dc[2], y0, xm + dc[2], ye), _c(dc[1]))
            elif dc[0] == "band":                      # a band at v
                cv.rect((x0, y0 + (y1 - y0) * dc[1], x1, y0 + (y1 - y0) * dc[2]), _c(dc[3]))
            elif dc[0] == "patch":                     # a shoulder patch on the outside
                xm = (x0 + x1) / 2
                cv.ellipse(xm, y0 + (y1 - y0) * dc[1], dc[2], dc[2] * 1.2, _c(dc[3]), 1.0, within=s.rect)
                if len(dc) > 4:
                    cv.ellipse(xm, y0 + (y1 - y0) * dc[1], dc[2] * 0.6, dc[2] * 0.7, _c(dc[4]), 1.0, within=s.rect)
            elif dc[0] == "ink":                       # tattoos, from the sleeve's hem down (or v0..v1)
                a_, b_ = (dc[2], dc[3]) if len(dc) > 3 else (max(v_end, .04), .93)
                self.ink((x0, y0 + (y1 - y0) * a_ + 2, x1, y0 + (y1 - y0) * b_), dc[1], accent=dc[4] if len(dc) > 4 else None)
        # light on top, shadow underneath
        w = x1 - x0
        for k in range(int(w)):
            u = k / w
            t = abs(u - 0.5) * 2
            cv.rect((x0 + k, y0, x0 + k + 1, y1), (0, 0, 0), 0.2 * t * t)
        if sl.get("hair"):                             # forearm hair
            cv.strokes((x0, ye + 2, x1, y1 - 4), 80, 3, 0.8, [dark(self.skin, 0.35)], angle=100, jitter=15, alpha=0.4, seed=73)

    def mitten(self, s, colour, size=1.0, tips=None):
        nails = self.d.get("hands", {}).get("nails")
        FK.hand(self.f, s, colour, size, tips, _c(nails) if nails else None)

    # ------------------------------------------------------------------------------ legs
    LEG_ZS = [0.97, 0.9, 0.82, 0.74, 0.66, 0.58, 0.53, 0.49, 0.44, 0.36, 0.27, 0.2, 0.165, 0.135, 0.11]

    def legs(self):
        f, d, cv = self.f, self.d, self.cv
        lg = d["legs"]
        shoe_top = self.shoe_top()
        tucked = lg.get("tucked", False) or self.d["shoes"].get("tall", False)
        bottom = shoe_top - 0.01 if tucked else max(0.11, lg.get("bottom", 0.11))
        if lg.get("bare_below", None) is not None:      # shorts / under a skirt: skin below the hem
            bottom = shoe_top - 0.01 if shoe_top > 0.12 else 0.11
        hem = lg.get("hem")                             # shorts: the hem height (cloth above, skin below)
        fit = lg.get("fit", "straight")
        zs = [z for z in self.LEG_ZS if z > bottom + 0.012] + [bottom]
        if hem:
            zs = sorted(set([z for z in zs if abs(z - hem) > 0.03] + [hem + 0.012, hem, hem - 0.008]), reverse=True)
        rows, cloth = [], []
        for z in zs:
            rx, ry = leg_bare(d, z)
            is_cloth = hem is None or z >= hem - 1e-6
            if lg.get("pattern") is None:
                is_cloth = False
            if is_cloth:
                e = {"tight": 0.003, "slim": 0.007, "straight": 0.01, "loose": 0.016, "baggy": 0.024, "wide": 0.012,
                     "tapered": 0.012, "flare": 0.01}[fit] + lg.get("ease", 0.0)
                rx, ry = rx + e, ry + e
                floor = {"tight": 0.0, "slim": 0.05, "straight": 0.062, "loose": 0.07, "baggy": 0.082, "wide": 0.07,
                         "tapered": 0.0, "flare": 0.06}[fit]
                if z < 0.6:
                    rx, ry = max(rx, floor), max(ry, floor)
                if fit == "wide":
                    rx += 0.07 * max(0.0, (0.6 - z) / 0.5)
                    ry += 0.07 * max(0.0, (0.6 - z) / 0.5)
                if fit == "flare":
                    rx += 0.025 * max(0.0, (0.4 - z) / 0.3)
                    ry += 0.025 * max(0.0, (0.4 - z) / 0.3)
                if fit == "tapered" and z < 0.3:
                    rx, ry = rx - 0.006, ry - 0.006
                if tucked and z < shoe_top + 0.06:      # bloused into the boot tops
                    sh = self.shoe_r
                    k = max(0.0, min(1.0, (z - shoe_top) / 0.06))
                    rx = sh + (rx - sh + 0.008) * k + 0.006 * (1 - k)
                    ry = sh + (ry - sh + 0.008) * k + 0.006 * (1 - k)
                if d.get("roomy") and not tucked and shoe_top > .15 and z < shoe_top + .10:      # over the tops of the boots
                    k = min(1.0, (shoe_top + .10 - z) / .07)
                    rx, ry = max(rx, rx + (self.shoe_r + .017 - rx) * k), max(ry, ry + (self.shoe_r + .028 - ry) * k)
                if hem and abs(z - hem) < 1e-6:
                    rx += 0.006
                    ry += 0.006
            cloth.append(is_cloth)
            rows.append((z, rx, ry))
        hem_close = None if (hem or tucked or lg.get("pattern") is None) else rows[-1][1] - 0.012
        for side in ("L", "R"):
            sl = K.leg(f, side, rows, hem_inner=hem_close, hem_colour=dark(base_colour(lg["pattern"]), 0.4) if hem_close else None)
        x0, y0, x1, y1 = sl.rect
        if lg.get("pattern") is None or hem:
            cv.rect(sl.rect, _c(lg.get("skin_col", self.skin)))
            cv.noise(sl.rect, 0.03, cell=3, seed=81)
            if lg.get("tights"):
                fill(cv, sl.rect, lg["tights"], seed=82)
        if lg.get("pattern") is not None:
            if hem:
                yh = y0 + (y1 - y0) * sl.v_of_z(hem)
                fill(cv, (x0, y0, x1, yh + 1), lg["pattern"], seed=83)
                cv.rect((x0, yh - 3, x1, yh + 1), dark(base_colour(lg["pattern"]), 0.25))
            else:
                fill(cv, sl.rect, lg["pattern"], seed=83)
        base = base_colour(lg["pattern"]) if lg.get("pattern") is not None else self.skin
        self.leg_surf = sl
        for dc in lg.get("decals", []):
            k = dc[0]
            if k == "seam":                              # outside seam (u 0.5)
                x, _ = sl.px(0.5, 0)
                cv.line(x, y0, x, y1, dc[1] if len(dc) > 1 else 1.2, dark(base, 0.3) if len(dc) < 3 else _c(dc[2]), 0.85)
            elif k == "stripe":                          # a uniform stripe down the outside
                x, _ = sl.px(0.5, 0)
                cv.rect((x - dc[2], y0, x + dc[2], y1), _c(dc[1]))
            elif k == "crease":                          # pressed crease down the front
                x, _ = sl.px(0.25, 0)
                cv.line(x, y0, x, y1, 1.2, light(base, 0.18), 0.8)
                cv.line(x + 1.2, y0, x + 1.2, y1, 1.0, dark(base, 0.2), 0.6)
            elif k == "pleats":
                for du in (-0.04, 0.03):
                    x, _ = sl.px(0.25 + du, 0)
                    cv.line(x, y0, x, y0 + (y1 - y0) * 0.22, 1.2, dark(base, 0.25), 0.8)
            elif k == "cargo":                           # a cargo pocket on the outer thigh
                px, _ = sl.px(0.5, 0)
                _, py0 = sl.px(0, sl.v_of_z(dc[1] if len(dc) > 1 else 0.74))
                _, py1 = sl.px(0, sl.v_of_z(dc[2] if len(dc) > 2 else 0.58))
                cv.rect((px - 12, py0, px + 12, py1), dark(base, 0.12))
                cv.rect((px - 13, py0 - 1, px + 13, py0 + 5), dark(base, 0.25))
            elif k == "fade":                            # faded thighs and knees (denim)
                for z, ry in ((0.78, 0.13), (0.5, 0.05)):
                    x, y = sl.px(0.25, sl.v_of_z(z))
                    cv.ellipse(x, y, sl.w * 0.17, sl.h * ry, _c(dc[1]), 0.5, soft=1.0, within=sl.rect)
            elif k == "bunch":                           # stacked at the ankle
                for v in (0.82, 0.88, 0.94):
                    y = y0 + (y1 - y0) * v
                    cv.line(x0, y, x1, y + 2, 2.0, dark(base, 0.3), 0.5)
            elif k == "cuff":                            # rolled cuffs
                yc_ = y0 + (y1 - y0) * sl.v_of_z(dc[1])
                cv.rect((x0, yc_, x1, y1), _c(dc[2]))
                cv.line(x0, yc_, x1, yc_, 1.5, dark(dc[2], 0.3), 0.8)
            elif k == "fray":
                for xx in np.arange(x0, x1, 2.0):
                    cv.line(xx, y1 - 4, xx + 0.5, y1, 0.8, light(base, 0.35), 0.8)
            elif k == "snaps":                           # snap buttons down the outside seam
                x, _ = sl.px(0.5, 0)
                for v in np.arange(0.05, 0.95, 0.08):
                    cv.ellipse(x, y0 + (y1 - y0) * v, 1.6, 1.6, _c(dc[1]), 1.0)
            elif k == "stain":
                x, y = sl.px(dc[1], sl.v_of_z(dc[2]))
                cv.ellipse(x, y, dc[3], dc[4], _c(dc[5]), dc[6] if len(dc) > 6 else 0.5, soft=1.0, within=sl.rect)
            elif k == "kneepad":
                x, y = sl.px(0.25, sl.v_of_z(0.5))
                cv.ellipse(x, y, sl.w * 0.12, sl.h * 0.07, _c(dc[1]), 1.0, within=sl.rect)
            elif k == "run":                             # a run in tights near the knee
                x, y = sl.px(0.27, sl.v_of_z(0.52))
                cv.line(x, y - 8, x + 1, y + 8, 1.6, self.skin, 0.8)
            elif k == "sock":                            # a sock from the shoe up to z
                ys = y0 + (y1 - y0) * sl.v_of_z(dc[1])
                cv.rect((x0, ys, x1, y1), _c(dc[2]))
                cv.noise((x0, ys, x1, y1), 0.04, cell=2, seed=84)
                if len(dc) > 3:                          # slouched: a few folds
                    for v in (0.3, 0.55, 0.8):
                        y = ys + (y1 - ys) * v
                        cv.line(x0, y, x1, y + 2, 1.6, dark(dc[2], 0.15), 0.7)
            elif k == "chain":                           # a wallet chain at the hip
                pts = [sl.px(0.45 + 0.02 * t, sl.v_of_z(0.95 - 0.12 * math.sin(t * math.pi))) for t in np.linspace(0, 1, 8)]
                cv.polyline(pts, 1.5, _c(dc[1]), 0.95, within=sl.rect)
            elif k == "anklet":
                ys = y0 + (y1 - y0) * sl.v_of_z(0.13)
                cv.line(x0, ys, x1, ys + 1, 1.0, _c(dc[1]), 0.9)

    # ------------------------------------------------------------------------------ shoes
    SHOES = {  # kind: (shaft rings (z, r), sole_h, welt_h, sec width +, height *, tall)
        "sneaker": ([(0.05, 0.043), (0.1, 0.044)], 0.024, 0.032, 0.004, 0.82),
        "hightop": ([(0.05, 0.048), (0.12, 0.05), (0.17, 0.05)], 0.024, 0.032, 0.004, 0.86),
        "chunky": ([(0.05, 0.05), (0.12, 0.052)], 0.034, 0.044, 0.01, 0.9),
        "chunky_high": ([(0.05, 0.052), (0.13, 0.055), (0.18, 0.055)], 0.034, 0.044, 0.01, 0.92),
        "boot": ([(0.05, 0.054), (0.12, 0.056), (0.19, 0.057)], 0.026, 0.034, 0.002, 1.0),
        "combat": ([(0.05, 0.055), (0.13, 0.057), (0.21, 0.059), (0.29, 0.062), (0.3, 0.062)], 0.03, 0.04, 0.003, 1.0),
        "cowboy": ([(0.05, 0.052), (0.13, 0.055), (0.22, 0.06), (0.31, 0.066)], 0.03, 0.036, 0.0, 0.92),
        "riding": ([(0.05, 0.05), (0.14, 0.053), (0.25, 0.058), (0.36, 0.064), (0.44, 0.066)], 0.026, 0.032, 0.0, 0.92),
        "dress": (None, 0.016, 0.022, -0.003, 0.72),
        "loafer": (None, 0.016, 0.022, -0.004, 0.7),
        "platform": (None, 0.048, 0.056, 0.0, 0.8),
        "flat": (None, 0.01, 0.014, -0.008, 0.6),
        "pump": (None, 0.03, 0.034, -0.008, 0.6),
        "sandal": (None, 0.026, 0.03, 0.0, 0.62),
        "maryjane": (None, 0.026, 0.034, 0.002, 0.8),
        "boat": (None, 0.016, 0.022, -0.002, 0.72),
        "wallabee": ([(0.05, 0.05), (0.1, 0.051)], 0.024, 0.03, 0.002, 0.86),
        "mule": (None, 0.02, 0.024, -0.006, 0.6),
    }

    def shoe_top(self):
        sh = self.d["shoes"]
        shaft = self.SHOES[sh["kind"]][0]
        if sh.get("tall"):
            pass
        if shaft:
            self.shoe_r = shaft[-1][1]
            return shaft[-1][0]
        self.shoe_r = 0.045
        sock = sh.get("sock_h")
        return sock or 0.1

    def shoes(self):
        f, d, cv = self.f, self.d, self.cv
        sh = d["shoes"]
        shaft, sole_h, welt_h, dw, hk = self.SHOES[sh["kind"]]
        col = _c(sh["colour"])
        sole = _c(sh.get("sole", "#151313"))
        welt = _c(sh.get("welt", dark(col, 0.3)))
        secs = [(y, w + dw, h * hk) for y, w, h in K.SHOE_SECS]
        if sh["kind"] == "cowboy":                      # a narrower, pointed toe
            secs = [(y - (0.02 if y < -0.14 else 0), w * (0.85 if y < -0.12 else 1.0), h) for y, w, h in secs]
        sock_shaft = None
        if not shaft and sh.get("sock"):
            sock_shaft = [(0.05, 0.043), (sh.get("sock_h", 0.12), 0.044)]
        for side in ("L", "R"):
            K.shoe(f, side, secs=secs, sole=sole, welt=welt, sole_h=sole_h, welt_h=welt_h,
                   shaft=shaft or sock_shaft, shaft_colour=_c(sh["sock"]) if (sock_shaft and not shaft) else None,
                   flat=col)
        sr = K.LAYOUT["shoe"]
        x0, y0, x1, y1 = sr
        xm = (x0 + x1) / 2
        fill(cv, sr, sh.get("pattern", col), seed=91)
        style = sh.get("detail", "")
        upper_y0 = y0 + (y1 - y0) * 0.35 if shaft else y0
        if "laces" in style:
            n = sh.get("eyelets", 5)
            for k in range(n):
                y = upper_y0 + 4 + k * ((y1 - upper_y0) * 0.5 / n) if not shaft else y0 + 3 + k * ((y1 - y0) * 0.6 / n)
                cv.line(xm - 8, y, xm + 8, y + 3, 1.5, _c(sh.get("lace", "#e8e4dc")), 0.9)
                if "cross" in style:
                    cv.line(xm + 8, y, xm - 8, y + 3, 1.5, _c(sh.get("lace", "#e8e4dc")), 0.9)
        if "toecap" in style:                            # rubber toe cap (Chucks) / shell toe (Superstars)
            cv.ellipse(xm, y1 - 6, 22, 8, _c(sh.get("toe", "#f2efe8")), 1.0, within=sr)
            if "shell" in style:
                for k in range(4):
                    cv.line(xm - 12 + k * 8, y1 - 12, xm - 12 + k * 8, y1 - 2, 0.8, dark(sh.get("toe", "#f2efe8"), 0.25), 0.8)
        if "stripes3" in style:                          # three stripes on the side
            for k in range(3):
                xx = x0 + (x1 - x0) * (0.12 + k * 0.05)
                cv.line(xx, upper_y0 + 8, xx + 10, y1 - 8, 2.2, _c(sh.get("accent", "#101010")), 1.0)
                xx = x1 - (x1 - x0) * (0.12 + k * 0.05)
                cv.line(xx, upper_y0 + 8, xx - 10, y1 - 8, 2.2, _c(sh.get("accent", "#101010")), 1.0)
        if "swoosh" in style or "wave" in style or "panel" in style or "logo" in style:
            acc = _c(sh.get("accent", "#101010"))
            for sgn in (1, -1):
                xa = xm + sgn * (x1 - x0) * 0.42
                xb = xm + sgn * (x1 - x0) * 0.12
                ym = (upper_y0 + y1) / 2 + 6
                if "swoosh" in style:
                    cv.polyline([(xa, ym - 6), (xa + (xb - xa) * 0.5, ym + 4), (xb, ym - 8)], 3, acc, 1.0, within=sr)
                elif "wave" in style:                    # the Vans side stripe
                    cv.polyline([(xa, ym + 2), (xa + (xb - xa) * 0.3, ym - 6), (xa + (xb - xa) * 0.7, ym + 4), (xb, ym - 8)], 2.5,
                                (1, 1, 1), 1.0, within=sr)
                    cv.polyline([(xa, ym + 2), (xa + (xb - xa) * 0.3, ym - 6), (xa + (xb - xa) * 0.7, ym + 4), (xb, ym - 8)], 1.0,
                                acc, 1.0, within=sr)
                elif "panel" in style:                   # colour panels (Uptempo bubbles, Fila, Reebok)
                    cv.ellipse((xa + xb) / 2, ym, abs(xb - xa) * 0.4, (y1 - upper_y0) * 0.25, acc, 1.0, within=sr)
                else:
                    cv.rect(((xa + xb) / 2 - 5, ym - 3, (xa + xb) / 2 + 5, ym + 3), acc)
                if sh.get("accent2"):
                    cv.rect(((xa + xb) / 2 - 3, ym - 9, (xa + xb) / 2 + 3, ym - 6), _c(sh["accent2"]))
        if "brogue" in style:                            # wingtip perforations
            for k in range(14):
                a = math.pi * k / 13
                cv.ellipse(xm + math.cos(a) * 18, y1 - 14 + math.sin(a) * 8, 0.8, 0.8, dark(col, 0.45), 1.0, within=sr)
            cv.line(x0 + 6, y1 - 16, x1 - 6, y1 - 16, 1.0, dark(col, 0.4), 0.7)
        if "shine" in style:
            cv.ellipse(xm, y1 - 10, 14, 4, (1, 1, 1), 0.35, soft=1.0, within=sr)
            cv.ellipse(xm - 20, upper_y0 + 10, 4, 10, (1, 1, 1), 0.2, soft=1.0, within=sr)
        if "stitch" in style:                            # cowboy-boot stitching / Docs yellow welt (on welt colour)
            for k in range(4):
                cv.polyline([(x0 + 10 + k * 6, y0 + 4), (x0 + 16 + k * 6, y0 + 14), (x0 + 10 + k * 6, y0 + 24)], 1.0,
                            _c(sh.get("stitch", "#d8b060")), 0.9, within=sr)
        if "strap" in style:                             # Mary Jane strap / sandal straps
            for v in sh.get("straps", (0.55,)):
                y = upper_y0 + (y1 - upper_y0) * v
                cv.rect((x0, y - 3, x1, y + 3), _c(sh.get("strap_col", dark(col, 0.3))))
                cv.ellipse(x0 + (x1 - x0) * 0.85, y, 2, 2, (0.75, 0.7, 0.6), 1.0)
        if "sock_upper" in style:                        # sandals: the sock shows over most of the upper
            cv.rect((x0, upper_y0, x1, y1), _c(sh["sock"]))
            for v in (0.35, 0.65):
                y = upper_y0 + (y1 - upper_y0) * v
                cv.rect((x0, y - 4, x1, y + 4), col)
                cv.ellipse(x0 + (x1 - x0) * 0.8, y, 2.2, 2.2, (0.75, 0.7, 0.6), 1.0)
        if "moc" in style:                               # a moccasin seam (loafers, boat shoes)
            cv.ellipse(xm, y1 - 16, 20, 12, dark(col, 0.35), 0.8, within=sr)
            cv.ellipse(xm, y1 - 16, 18.5, 10.5, col, 1.0, within=sr)
            cv.rect((xm - 12, y1 - 30, xm + 12, y1 - 25), dark(col, 0.25))
        if sh.get("shaft_col") and shaft:                # a two-tone boot: canvas above the leather
            cv.rect((x0, y0, x1, y0 + (y1 - y0) * 0.35), _c(sh["shaft_col"]))
            cv.noise((x0, y0, x1, y0 + (y1 - y0) * 0.35), 0.06, cell=2, seed=93)
        if "suede" in style:
            cv.noise(sr, 0.12, cell=2, seed=92)
        if "scuff" in style:
            cv.ellipse(xm, y1 - 8, 18, 6, light(col, 0.25), 0.6, soft=1.0, within=sr)
        if "padded" in style:
            cv.rect((x0, y0, x1, y0 + 5), dark(col, 0.25))
        if "zipper" in style:
            cv.line(xm, y0, xm, upper_y0, 1.2, (0.7, 0.7, 0.7), 0.8)

    # ------------------------------------------------------------------------------ accessories
    def ring_at(self, z, out=0.006, n=16, under=False):
        if under:                                       # on the body, under the outer garment
            w, df, db = torso_dims(self.d, z)
        else:
            zs = [r[0] for r in self.rows]
            w = K._interp(z, zs, [r[1] for r in self.rows])
            df = K._interp(z, zs, [r[2] for r in self.rows])
            db = K._interp(z, zs, [r[3] for r in self.rows])
        return vring(z, w + out, df + out, db + out, n, yc=self.f.slouch(z))

    def surface_pt(self, theta, z, out=0.0, under=False):
        """A point on the torso at angle theta (degrees, 0 front, + the figure's left) and height z."""
        if under:
            w, df, db = torso_dims(self.d, z)
        else:
            zs = [r[0] for r in self.rows]
            w = K._interp(z, zs, [r[1] for r in self.rows])
            df = K._interp(z, zs, [r[2] for r in self.rows])
            db = K._interp(z, zs, [r[3] for r in self.rows])
        t = math.radians(theta)
        s, c = K._se(t, 2.6)
        d = df if c > 0 else db
        p = Vector((w * s, self.f.slouch(z) - d * c, z))
        n = Vector((math.sin(t), -math.cos(t), 0))
        return p + n * out, n

    def x_belt(self, x):
        f = self.f
        z, wdt = x.get("z", 0.985), x.get("width", 0.035)
        col = _c(x["colour"])
        out = x.get("out", 0.005)
        under = x.get("under", False)
        rings = [self.ring_at(z + wdt / 2, out, under=under), self.ring_at(z - wdt / 2, out, under=under)]
        if x.get("snug"):                              # on the torso's own outline
            rings = [[self.surface_pt(18 * k, zz, out, under)[0] for k in range(20)] for zz in (z + wdt / 2, z - wdt / 2)]
        f.B.loft(rings, "torso", lambda i, j: col)
        if x.get("buckle"):
            p, n = self.surface_pt(0, z, out + 0.004, under=under)
            self.x_box(dict(at=p, normal=n, size=(0.022, 0.004, wdt * 0.65), colour=x["buckle"]))
        for item in x.get("gear", []):                 # (theta, kind, colour)
            theta, kind, gc = item
            p, n = self.surface_pt(theta, z, out + 0.01, under=under)
            size = {"radio": (0.03, 0.02, 0.07), "pouch": (0.025, 0.018, 0.03), "holster": (0.03, 0.025, 0.08),
                    "pager": (0.022, 0.01, 0.03), "cuffs": (0.025, 0.014, 0.025), "light": (0.012, 0.012, 0.12),
                    "tools": (0.085, 0.045, 0.11), "hammer": (0.02, 0.02, 0.17), "tape": (0.045, 0.03, 0.045), "drill": (0.05, 0.05, 0.09),
                    "badge": (0.03, 0.006, 0.038), "recorder": (0.034, 0.016, 0.062),
                    "mag": (0.03, 0.014, 0.04), "baton": (0.01, 0.01, 0.16), "keys": (0.012, 0.008, 0.03)}[kind]
            drop = {"radio": -0.03, "holster": -0.045, "light": -0.06, "tools": -0.055, "hammer": -0.075, "drill": -0.05, "baton": -0.07}.get(kind, -0.01)
            self.x_box(dict(at=p + Vector((0, 0, drop)), normal=n, size=size, colour=gc))
            if kind == "tools":                         # a leather pouch with handles standing out of it
                t_ = Vector((-n.y, n.x, 0))
                for q, (dx, hh, cc) in enumerate(((-.024, .055, "#c83020"), (0.0, .07, "#d8a020"), (.024, .045, "#2a50a0"))):
                    b_ = p + t_ * dx + Vector((0, 0, drop + .045))
                    K.tube(f, [(b_, .008, .008), (b_ + Vector((0, 0, hh)), .009, .009)], "torso", lambda i, j, c=_c(cc): c, n=4, ref=(1, 0, 0), cap1=_c(cc))
            if kind == "hammer":                        # its head, above the belt
                self.x_box(dict(at=p + Vector((0, 0, .022)), normal=n, size=(.085, .024, .024), colour="#8a8f94"))
            if kind == "drill":
                self.x_box(dict(at=p + Vector((0, 0, .012)) + n * .012, normal=n, size=(.035, .12, .04), colour=light(gc, .1)))
            if kind == "radio":                         # the antenna
                K.tube(f, [(p + Vector((0, 0, drop + size[2] * 0.9)), 0.004, 0.004),
                           (p + Vector((0, 0, drop + size[2] * 0.9 + 0.07)), 0.003, 0.003)], "torso", lambda i, j, c=_c(gc): c, n=4,
                       ref=(1, 0, 0))

    def x_box(self, x):
        """A box: at (centre), normal (out), size (along the surface, out, up), colour; tag."""
        f = self.f
        c = Vector(x["at"])
        n = Vector(x.get("normal", (0, -1, 0)))
        n.z = 0
        n = n.normalized() if n.length > 1e-6 else Vector((0, -1, 0))
        up = Vector((0, 0, 1))
        t = up.cross(n).normalized()
        a, b, h = x["size"]
        col = _c(x["colour"])
        tag = x.get("tag", "torso")
        if x.get("head"):
            c = Vector((c.x, self.hs.yc + c.y, c.z))
        corners = []
        for dz in (-h / 2, h / 2):
            for dt, dn in ((-a / 2, -b / 2), (a / 2, -b / 2), (a / 2, b / 2), (-a / 2, b / 2)):
                corners.append(c + t * dt + n * dn + up * dz)
        ids = f.B.ring(corners, tag)
        quads = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        for k, q in enumerate(quads):
            f.B.face([ids[i] for i in q], col if k != 4 else light(col, 0.06))

    def x_vest_gear(self, x):
        """Pouches on the front of a vest: [(theta, z, (w, depth, h), colour)]."""
        for theta, z, size, col in x["items"]:
            p, n = self.surface_pt(theta, z, size[1] / 2 + 0.002)
            self.x_box(dict(at=p, normal=n, size=size, colour=col))

    def x_chain(self, x):                              # a necklace / chain round the neck
        K.torus(self.f, (0, x.get("dy", 0.004) + self.f.slouch(1.5), x.get("z", 1.52)), (0, x.get("tilt", 0.25), 1),
                (0, -1, 0), x.get("r", 0.062), x.get("th", 0.006), _c(x["colour"]), "necklace",
                segs=x.get("segs", 16), sides=x.get("sides", 4))

    def x_choker(self, x):
        K.torus(self.f, (0, 0.006 + self.f.slouch(1.5), 1.545), (0, 0, 1), (0, -1, 0), 0.054, 0.005, _c(x["colour"]),
                "necklace", segs=14, sides=4)

    def x_hoops(self, x):
        yc = self.hs.yc
        r = x.get("r", 0.025)
        for sx in (1, -1):
            K.torus(self.f, (sx * 0.087, yc + 0.012, 1.612 - r), (1, 0, 0), (0, 0, 1), r, x.get("th", 0.004),
                    _c(x["colour"]), "earring", segs=x.get("segs", 16), sides=4)

    def x_studs(self, x):
        yc = self.hs.yc
        for sx in (1, -1):
            self.x_box(dict(at=(sx * 0.086, yc + 0.008, 1.623), normal=(sx, 0, 0), size=(0.006, 0.006, 0.006),
                            colour=x["colour"], tag="earring"))

    def x_armband(self, x):                            # a band round the left upper arm
        f = self.f
        J, E = f.head_of("upperarm_L"), f.head_of("forearm_L")
        a, b = J + (E - J) * x.get("at", 0.4), J + (E - J) * (x.get("at", 0.4) + x.get("len", 0.25))
        ry, rp = arm_bare(self.d, x.get("at", 0.4))
        e = self.d.get("sleeves", {}).get("fit", 0.012) + 0.005
        d_ = (E - J).normalized()
        rings = [tube_ring(a, d_, Vector((0, 0, 1)), rp + e, ry + e, 12), tube_ring(b, d_, Vector((0, 0, 1)), rp + e, ry + e, 12)]
        col = _c(x["colour"])
        f.B.loft(rings, "sleeve_L", lambda i, j: col)
        if x.get("text"):                              # the letters as dark quads on the outside
            pass

    def x_watch(self, x):
        f = self.f
        W, E = f.head_of("hand_L"), f.head_of("forearm_L")
        d_ = (W - E).normalized()
        c = W - d_ * 0.03
        ry, rp = arm_bare(self.d, 1.9)
        rings = [tube_ring(c - d_ * 0.01, d_, Vector((0, 0, 1)), rp + 0.004, ry + 0.004, 10),
                 tube_ring(c + d_ * 0.01, d_, Vector((0, 0, 1)), rp + 0.004, ry + 0.004, 10)]
        col = _c(x["colour"])
        f.B.loft(rings, "sleeve_L", lambda i, j: col)
        top = c + Vector((0, 0, ry + 0.006))
        face = dict(at=top, normal=(1, 0, 0), size=(0.024, 0.02, 0.008), colour=x.get("face", col), tag="sleeve_L")
        self.x_box(face)

    def x_pack(self, x):                               # a small backpack
        p, n = self.surface_pt(180, x.get("z", 1.25), x.get("depth", 0.05) / 2)
        self.x_box(dict(at=p, normal=n, size=(x.get("w", 0.17), x.get("depth", 0.05), x.get("h", 0.2)), colour=x["colour"],
                        tag="pack"))
        p2, n2 = self.surface_pt(180, x.get("z", 1.25) - 0.04, x.get("depth", 0.05) + 0.008)
        self.x_box(dict(at=p2, normal=n2, size=(x.get("w", 0.17) * 0.7, 0.016, x.get("h", 0.2) * 0.35),
                        colour=dark(x["colour"], 0.1), tag="pack"))

    def x_boards(self, x):                             # shoulder boards
        for side in (1, -1):
            p = Vector((side * 0.15, self.f.slouch(1.45), 1.455))
            self.x_box(dict(at=p, normal=(side, 0, 0), size=(0.1, 0.05, 0.012), colour=x["colour"]))
            if x.get("stripe"):
                self.x_box(dict(at=p + Vector((side * 0.0, 0, 0.007)), normal=(side, 0, 0), size=(0.02, 0.052, 0.004),
                                colour=x["stripe"]))

    def x_held_cap(self, x):
        """A combination cap carried under the left arm: crown, band and visor, its top facing out."""
        f = self.f
        c = Vector(x.get("at", (0.2, 0.02, 1.16)))
        ax = Vector((1, 0, 0.15)).normalized()           # the cap's up: outwards
        u = Vector((0, -1, 0))
        w = ax.cross(u)
        crown, band, visor = _c(x["crown"]), _c(x["band"]), _c(x.get("visor", x["band"]))
        n = 14
        rings = []
        for h_, r in ((-0.03, 0.088), (0.0, 0.09), (0.012, 0.11), (0.03, 0.125), (0.04, 0.12)):
            rings.append([c + ax * h_ + u * (r * math.cos(2 * math.pi * j / n)) * 0.9 + w * (r * math.sin(2 * math.pi * j / n))
                          for j in range(n)])
        f.B.loft(rings, "held_L", lambda i, j: band if i == 0 else crown, cap0=band, cap1=crown)
        for k in range(1):
            pass
        vis = []
        for k in range(7):
            a = math.radians(-60 + 120 * k / 6)
            inner = c + ax * (-0.03) + u * (0.088 * 0.9 * math.cos(a)) + w * (0.088 * math.sin(a))
            outer = inner + u * 0.045 * math.cos(a) - ax * 0.012
            vis.append([inner, outer, outer - ax * 0.005, inner - ax * 0.005])
        f.B.loft(vis, "held_L", lambda i, j: visor, cap0=visor, cap1=visor)
        self.x_box(dict(at=c + ax * 0.012 + u * 0.1, normal=(0, -1, 0), size=(0.02, 0.01, 0.02), colour=x.get("badge", "#d8b040"),
                        tag="held_L"))

    def x_tube(self, x):                               # a free tube (a Maglite, a baton, a wallet chain)
        K.tube(self.f, [(Vector(p), r, r) for p, r in x["path"]], x.get("tag", "torso"), lambda i, j: _c(x["colour"]), n=x.get("n", 5),
               ref=(1, 0, 0), cap0=_c(x["colour"]), cap1=_c(x["colour"]))


def body_fn(d):
    """investigator_kit.build's body function for description d."""
    def fn(f):
        Dressed(f, d).build()
    return fn
