"""Midnight Shift: sculpted figures (Blender 5.3 + numpy), for the monsters' second generation (2026-12-22).

The first monsters were lofted tubes with painted rectangles. This kit gets far more out of the same budget
(6,000 triangles, 30 bones, one 512 px texture, 600 KB) by working as a sculptor does, high to low:

  1. SCULPT   A body is a signed distance field: muscles, bones, brows and knuckles as capsules and ellipsoids
              melted together, sockets, mouths and grooves carved out (Sculpt: cap, ell, chain, carve...).
              A limb grows out of the trunk with no seam.
  2. MESH     Meshed finely (surface nets, ~150,000 triangles), what's buried in another part cut away, then
              reduced to its share of the triangle budget, with more kept where `detail` asks (faces, hands).
  3. PARTS    Claws, teeth, horns, cloth, hair and props are added as plain geometry (horn, tube, sheet, loft).
  4. UNWRAP   Everything into one atlas, faces and hands given more pixels than backs and thighs.
  5. BAKE     Each texel finds its point on the *sculpt* and paints it there, in 3D (no seams): a material's
              colour and fine relief (pores, strands, cracks, weave), ambient occlusion, dirt in the creases,
              worn edges, and the light and shade of the forms the low mesh lost.
  6. SKIN     Every shape in the sculpt names its bone; a vertex follows the shapes it lies nearest.

The rigs, clips and names are the ones the game already plays (make_rig.py, make_*_anims.py). Deterministic.
"""

import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gltf_settings  # noqa: E402
import investigator_kit as K  # noqa: E402
import make_rig  # noqa: E402
import make_werewolf as WW  # noqa: E402

try:
    import sculpt_fast as FAST  # noqa: E402
except ImportError:
    FAST = None

REPO = K.REPO
TRI_LIMIT, KB_LIMIT, BONE_LIMIT, SHADOW_LIMIT = 6000, 600, 30, 500
TEX = 512                        # texture size
SS = 1 if os.environ.get("SCULPT_DRAFT") else 2   # samples a side per texel (a draft bakes four times as fast)
F = np.float32


def hexc(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)


def _col(c):
    return hexc(c) if isinstance(c, str) else np.asarray(c, F)


def v3(p):
    return np.array([p[0], p[1], p[2]], F)


def unit(v):
    v = np.asarray(v, F)
    return v / max(float(np.linalg.norm(v)), 1e-9)


def lerp(a, b, t):
    return a + (b - a) * t


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---- noise ---------------------------------------------------------------------------------------

def _hash(ix, iy, iz, seed):
    h = (ix.astype(np.uint32) * np.uint32(374761393) + iy.astype(np.uint32) * np.uint32(668265263)
         + iz.astype(np.uint32) * np.uint32(2147483647) + np.uint32((seed * 1274126177 + 12345) & 0xffffffff))
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
    h = (h ^ (h >> np.uint32(16))) * np.uint32(2246822519)
    return ((h ^ (h >> np.uint32(13))) & np.uint32(0xffffff)).astype(F) / F(0xffffff)


def noise(P, freq=1.0, seed=0):
    """Value noise in 0..1. freq may be a 3-vector (stretched grain)."""
    if FAST:
        f3 = np.broadcast_to(np.asarray(freq, np.float64), 3)
        return FAST.noise(np.ascontiguousarray(P, F), f3[0], f3[1], f3[2], (seed * 1274126177 + 12345) & 0xffffffff)
    Q = P * np.asarray(freq, F)
    i = np.floor(Q)
    f = Q - i
    f = f * f * (3 - 2 * f)
    i = i.astype(np.int64)
    x, y, z = i[:, 0], i[:, 1], i[:, 2]
    out = 0
    for dx in (0, 1):
        wx = f[:, 0] if dx else 1 - f[:, 0]
        for dy in (0, 1):
            wy = f[:, 1] if dy else 1 - f[:, 1]
            for dz in (0, 1):
                wz = f[:, 2] if dz else 1 - f[:, 2]
                out = out + _hash(x + dx, y + dy, z + dz, seed) * wx * wy * wz
    return out


def fbm(P, freq=1.0, octaves=4, seed=0, gain=0.5):
    s, a, n = 0, 1.0, 0
    fr = np.asarray(freq, F)
    for o in range(octaves):
        s = s + a * noise(P, fr, seed + o * 17)
        n += a
        a *= gain
        fr = fr * 2.03
    return s / n


def worley(P, freq=1.0, seed=0):
    """(distance to the nearest cell point, distance to the second, a random value per cell)."""
    Q = P * np.asarray(freq, F)
    i = np.floor(Q).astype(np.int64)
    d1 = np.full(len(Q), 9.0, F)
    d2 = np.full(len(Q), 9.0, F)
    cid = np.zeros(len(Q), F)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                x, y, z = i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz
                c = np.stack([x + _hash(x, y, z, seed), y + _hash(x, y, z, seed + 1), z + _hash(x, y, z, seed + 2)], 1)
                d = np.sqrt(((Q - c) ** 2).sum(1)).astype(F)
                near = d < d1
                d2 = np.where(near, d1, np.minimum(d2, d))
                cid = np.where(near, _hash(x, y, z, seed + 3), cid)
                d1 = np.where(near, d, d1)
    return d1, d2, cid


# ---- the distance field ----------------------------------------------------------------------------

class Prim:
    __slots__ = ("kind", "a", "b", "ra", "rb", "R", "r3", "k", "op", "mat", "bones", "axis", "flat", "fn", "bend")


def _sd(p, P):
    if p.kind == "cap":
        ab = p.b - p.a
        L2 = max(float(ab @ ab), 1e-12)
        q = P - p.a
        t = np.clip((q @ ab) / L2, 0, 1)
        r = p.ra + (p.rb - p.ra) * t
        q = q - t[:, None] * ab
        if p.flat is not None:                      # an oval section: thinner along `flat` by a factor
            n, s = p.flat
            c = q @ n
            q = q + (c * (s - 1))[:, None] * n
            ln = np.sqrt((q * q).sum(1))
            return (ln - r) / (1 + (s - 1) * np.minimum(1, np.abs(c) * s / np.maximum(ln, 1e-6)))
        return np.sqrt((q * q).sum(1)) - r
    if p.kind == "ell":
        q = (P - p.a) @ p.R
        k0 = np.sqrt(((q / p.r3) ** 2).sum(1))
        k1 = np.sqrt(((q / (p.r3 * p.r3)) ** 2).sum(1))
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    if p.kind == "box":
        q = np.abs((P - p.a) @ p.R) - p.r3
        return np.sqrt((np.maximum(q, 0) ** 2).sum(1)) + np.minimum(q.max(1), 0) - p.ra
    raise ValueError(p.kind)


def frame_of(axis, ref=(0, 0, 1)):
    """A rotation whose columns are (side, axis, up): local x across, y along, z up."""
    y = unit(axis)
    r = np.asarray(ref, F)
    if abs(float(r @ y)) > 0.98:
        r = np.array([1, 0, 0], F) if abs(y[0]) < 0.9 else np.array([0, 1, 0], F)
    z = unit(r - (r @ y) * y)
    x = np.cross(y, z)
    return np.stack([x, y, z], 1).astype(F)


class Sculpt:
    """One closed part of the figure: a list of shapes, melted together in order."""

    def __init__(self, name, k=0.03, share=1.0, tau=0.022, res=None):
        self.name, self.k, self.share, self.tau, self.res = name, k, share, tau, res
        self.prims = []
        self.displace = None                         # fn(P) -> metres added to the distance (coarse relief)
        self.detail = []                             # (centre, radius, weight): keep more triangles, pixels here
        self.wfn = None                              # fn(point) -> {bone: weight}, instead of the shapes' bones
        self.hide_in = []                            # other parts whose inside buries this one

    def _add(self, kind, op, k, mat, bones, **kw):
        p = Prim()
        p.kind, p.op, p.k, p.mat = kind, op, self.k if k is None else k, mat
        p.bones = (bones, bones) if isinstance(bones, str) else bones
        p.flat = p.fn = p.bend = None
        p.ra = p.rb = 0.0
        p.R = np.eye(3, dtype=F)
        p.r3 = None
        for a, b in kw.items():
            setattr(p, a, b)
        self.prims.append(p)
        return p

    def cap(self, a, b, ra, rb=None, bone=None, mat=None, k=None, op="add", flat=None):
        """A tapering capsule. flat=(direction, factor): thinner that way."""
        a, b = v3(a), v3(b)
        if flat is not None:
            flat = (unit(flat[0]), float(flat[1]))
        return self._add("cap", op, k, mat, bone, a=a, b=b, ra=float(ra), rb=float(ra if rb is None else rb),
                         axis=unit(b - a) if np.linalg.norm(b - a) > 1e-6 else np.array([0, 0, -1], F), flat=flat)

    def ell(self, c, r, axis=(0, 1, 0), up=(0, 0, 1), bone=None, mat=None, k=None, op="add"):
        """An ellipsoid: radii (across, along `axis`, towards `up`)."""
        r = np.asarray(r if hasattr(r, "__len__") else (r, r, r), F)
        R = frame_of(axis, up)
        return self._add("ell", op, k, mat, bone, a=v3(c), b=v3(c), R=R, r3=r, axis=R[:, 1].copy())

    def box(self, c, r, axis=(0, 1, 0), up=(0, 0, 1), round_=0.005, bone=None, mat=None, k=None, op="add"):
        R = frame_of(axis, up)
        return self._add("box", op, k, mat, bone, a=v3(c), b=v3(c), R=R, r3=np.asarray(r, F), ra=round_,
                         axis=R[:, 1].copy())

    def chain(self, pts, rad, bones, **kw):
        """Capsules end to end. bones: one name per joint (shared ends blend), or one for all."""
        n = len(pts)
        bones = [bones] * n if isinstance(bones, str) else bones
        for i in range(n - 1):
            self.cap(pts[i], pts[i + 1], rad[i], rad[i + 1], bone=(bones[i], bones[i + 1]), **kw)

    def carve(self, *a, k=0.012, **kw):
        return self.cap(*a, op="sub", k=k, **kw)

    def carve_ell(self, *a, k=0.012, **kw):
        return self.ell(*a, op="sub", k=k, **kw)

    def focus(self, c, r, w=1.0):
        self.detail.append((v3(c), float(r), float(w)))

    def bounds(self):
        lo, hi = np.full(3, 9e9), np.full(3, -9e9)
        for p in self.prims:
            if p.op != "add":
                continue
            r = max(p.ra, p.rb) if p.kind == "cap" else float(np.linalg.norm(p.r3)) if p.kind == "box" else float(p.r3.max())
            r += 0.03
            lo = np.minimum(lo, np.minimum(p.a, p.b) - r)
            hi = np.maximum(hi, np.maximum(p.a, p.b) + r)
        return lo, hi

    def _raw(self, P, prims):
        d = np.full(len(P), 1e3, F)
        for p in prims:
            e = _sd(p, P).astype(F)
            k = p.k
            if p.op == "sub":
                h = np.maximum(k - np.abs(d + e), 0) / k if k > 0 else 0
                d = np.maximum(d, -e) + h * h * k * 0.25
            else:
                h = np.maximum(k - np.abs(d - e), 0) / k if k > 0 else 0
                d = np.minimum(d, e) - h * h * k * 0.25
        return d

    def _dists(self, C):
        """Every shape's distance from every point of C (few points, many shapes), in one go."""
        n = len(self.prims)
        if getattr(self, "_packed", None) is None or self._packed[0] != n:
            ci = np.array([i for i, p in enumerate(self.prims) if p.kind == "cap"], int)
            ei = np.array([i for i, p in enumerate(self.prims) if p.kind != "cap"], int)
            cp, ep = [self.prims[i] for i in ci], [self.prims[i] for i in ei]
            self._packed = (n, ci, ei,
                            np.array([p.a for p in cp], F).reshape(-1, 3), np.array([p.b - p.a for p in cp], F).reshape(-1, 3),
                            np.array([p.ra for p in cp], F), np.array([p.rb for p in cp], F),
                            np.array([p.flat[0] if p.flat else (0, 0, 1) for p in cp], F).reshape(-1, 3),
                            np.array([p.flat[1] if p.flat else 1.0 for p in cp], F),
                            np.array([p.a for p in ep], F).reshape(-1, 3), np.array([p.R for p in ep], F).reshape(-1, 3, 3),
                            np.array([p.r3 for p in ep], F).reshape(-1, 3), np.array([p.kind == "box" for p in ep], bool),
                            np.array([p.ra for p in ep], F), np.array([p.op == "add" for p in self.prims]),
                            np.array([p.k for p in self.prims], F))
        _, ci, ei, a, ab, ra, rb, fn, fs, ea, eR, er, isbox, rnd = self._packed[:14]
        out = np.empty((len(C), n), F)
        if len(ci):
            q = C[:, None] - a[None]
            t = np.clip((q * ab).sum(2) / np.maximum((ab * ab).sum(1), 1e-12), 0, 1)
            q = q - t[..., None] * ab
            c = (q * fn).sum(2)
            q = q + (c * (fs - 1))[..., None] * fn
            ln = np.sqrt((q * q).sum(2))
            out[:, ci] = (ln - ra - (rb - ra) * t) / (1 + (fs - 1) * np.minimum(1, np.abs(c) * fs / np.maximum(ln, 1e-6)))
        if len(ei):
            q = np.einsum("cej,ejk->cek", C[:, None] - ea[None], eR)
            k0 = np.sqrt(((q / er) ** 2).sum(2))
            k1 = np.sqrt(((q / (er * er)) ** 2).sum(2))
            e = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
            if isbox.any():
                w = np.abs(q) - er
                e = np.where(isbox, np.sqrt((np.maximum(w, 0) ** 2).sum(2)) + np.minimum(w.max(2), 0) - rnd, e)
            out[:, ei] = e
        return out

    def _cut(self, P, size):
        """Split points into cubes: (order, starts, ends, which shapes can matter in each)."""
        key = np.floor(P / size).astype(np.int64)
        code = (key[:, 0] + 4096) * 8192 * 8192 + (key[:, 1] + 4096) * 8192 + key[:, 2] + 4096
        order = np.argsort(code, kind="stable")
        c = code[order]
        starts = np.concatenate([[0], np.flatnonzero(np.diff(c)) + 1])
        ends = np.append(starts[1:], len(c))
        Q = P[order]
        lo, hi = np.minimum.reduceat(Q, starts), np.maximum.reduceat(Q, starts)
        mid = ((lo + hi) / 2).astype(F)
        rad = np.linalg.norm(hi - lo, axis=1) / 2 + 1e-4
        used = np.empty((len(starts), len(self.prims)), bool)
        for s in range(0, len(starts), 2000):
            dc = self._dists(mid[s:s + 2000])
            add, k = self._packed[14], self._packed[15]
            r = rad[s:s + 2000, None]
            near = np.where(add, dc, 9e9).min(1, keepdims=True)
            used[s:s + 2000] = np.where(add, dc * 0.85 - 2 * r < near + k + 0.025, dc * 0.85 - r < k + 0.01)
        return order, starts, ends, used

    def _blocks(self, P, size):
        order, starts, ends, used = self._cut(P, size)
        for a, b, u in zip(starts, ends, used):
            yield order[a:b], [self.prims[j] for j in np.flatnonzero(u)]

    def _fast(self, P, size):
        order, starts, ends, used = self._cut(P, size)
        if getattr(self, "_np", None) is None or self._np[0] != len(self.prims):
            ps = self.prims
            f = lambda g, w: np.array([g(p) for p in ps], w)  # noqa: E731
            self._np = (len(ps), f(lambda p: {"cap": 0, "ell": 1, "box": 2}[p.kind], np.int64), f(lambda p: p.a, F), f(lambda p: p.b - p.a, F),
                        f(lambda p: p.R, F), f(lambda p: p.r3 if p.r3 is not None else (1, 1, 1), F), f(lambda p: p.ra, F), f(lambda p: p.rb, F),
                        f(lambda p: p.flat[0] if p.flat else (0, 0, 1), F), f(lambda p: p.flat[1] if p.flat else 1.0, F),
                        f(lambda p: p.k, F), f(lambda p: p.op == "sub", bool))
        n = used.sum(1)
        return FAST.raw(np.ascontiguousarray(P, F), starts, ends, order, np.nonzero(used)[1], np.concatenate([[0], np.cumsum(n)]), *self._np[1:])

    def d(self, P, size=0.12):
        P = np.asarray(P, F)
        out = np.empty(len(P), F)
        if not len(P):
            return out
        if FAST:
            out = self._fast(P, size)
        elif len(P) == 1:
            use = self._blocks(P, size)
            out[0] = self._raw(P, next(use)[1])[0]
        else:
            for idx, use in self._blocks(P, size):
                out[idx] = self._raw(P[idx], use)
        if self.displace:
            near = np.abs(out) < 0.12
            if near.any():
                out[near] -= self.displace(P[near])
        return out

    def grad(self, P, e=0.003):
        g = np.zeros((len(P), 3), F)
        for s in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)):
            s = np.array(s, F)
            g += s * self.d(P + s * e)[:, None]
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

    def near(self, P, tau=None, top=4):
        """Which shapes a surface point belongs to: (indices n×top, weights n×top), softest at the joins."""
        tau = tau or self.tau
        adds = [i for i, p in enumerate(self.prims) if p.op == "add"]
        if len(P) < 64:
            D = self._dists(P)[:, adds]
        else:                                         # by neighbourhood: only the shapes within reach
            D = np.full((len(P), len(adds)), 9.0, F)
            col = {id(self.prims[i]): c for c, i in enumerate(adds)}
            for idx, use in self._blocks(P, 0.1):
                for p in use:
                    if p.op == "add":
                        D[idx, col[id(p)]] = _sd(p, P[idx])
        o = np.argsort(D, 1)[:, :top]
        dd = np.take_along_axis(D, o, 1)
        w = np.exp(-(dd - dd[:, :1]) / tau)
        return np.array(adds)[o], w / w.sum(1, keepdims=True)

    def weights(self, P, tau=None):
        """Per point: {bone: weight} from the shapes it lies nearest (or from wfn, where a figure sets one)."""
        P = np.asarray(P, F)
        if self.wfn:
            return [self.wfn(p) for p in P]
        out = []
        for s in range(0, len(P), 20000):
            Q = P[s:s + 20000]
            I, W_ = self.near(Q, tau, top=min(6, sum(p.op == "add" for p in self.prims)))
            ts = np.zeros_like(W_)
            for pi in np.unique(I):
                p = self.prims[pi]
                r, c = np.nonzero(I == pi)
                if p.kind == "cap":
                    ab = p.b - p.a
                    ts[r, c] = np.clip(((Q[r] - p.a) @ ab) / max(float(ab @ ab), 1e-9), 0, 1)
            for row in range(len(Q)):
                w = {}
                for pi, x, t in zip(I[row], W_[row], ts[row]):
                    b0, b1 = self.prims[pi].bones
                    t = float(sstep(0.0, 1.0, t))
                    w[b0] = w.get(b0, 0) + x * (1 - t)
                    w[b1] = w.get(b1, 0) + x * t
                out.append(w)
        return out


# ---- meshing ---------------------------------------------------------------------------------------

def surface_nets(sc, h):
    lo, hi = sc.bounds()
    n = np.ceil((hi - lo) / h).astype(int) + 3
    B = 8
    nb = np.ceil(n / B).astype(int)
    n = nb * B
    lo = lo - h
    g = np.full(tuple(n), 1.0, F)
    bi = np.stack(np.meshgrid(*[np.arange(x) for x in nb], indexing="ij"), -1).reshape(-1, 3)
    cen = (lo + (bi * B + (B - 1) / 2) * h).astype(F)
    dc = sc.d(cen, size=0.25)
    half = math.sqrt(3) * B * h / 2 * 1.5 + 0.03
    keep = bi[np.abs(dc) < half]
    for b in bi[dc <= -half]:                         # solid blocks
        g[b[0] * B:b[0] * B + B, b[1] * B:b[1] * B + B, b[2] * B:b[2] * B + B] = -1.0
    off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing="ij"), -1).reshape(-1, 3)
    for s in range(0, len(keep), 400):
        idx = (keep[s:s + 400, None] * B + off[None]).reshape(-1, 3)
        g[idx[:, 0], idx[:, 1], idx[:, 2]] = sc.d((lo + idx * h).astype(F), size=0.1)
    ins = g < 0
    corners = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    N = [x - 1 for x in g.shape]
    cnt = sum(ins[a:a + N[0], b:b + N[1], c:c + N[2]].astype(np.int8) for a, b, c in corners)
    cells = np.stack(np.nonzero((cnt > 0) & (cnt < 8)), 1)
    vid = np.full(N, -1, np.int64)
    vid[cells[:, 0], cells[:, 1], cells[:, 2]] = np.arange(len(cells))
    acc, num = np.zeros((len(cells), 3), F), np.zeros(len(cells), F)
    for a in corners:
        for ax in range(3):
            if a[ax]:
                continue
            b = list(a)
            b[ax] = 1
            ga = g[cells[:, 0] + a[0], cells[:, 1] + a[1], cells[:, 2] + a[2]]
            gb = g[cells[:, 0] + b[0], cells[:, 1] + b[1], cells[:, 2] + b[2]]
            x = (ga < 0) != (gb < 0)
            t = np.where(x, ga / np.where(x, ga - gb, 1), 0)
            pt = np.tile(np.array(a, F), (len(cells), 1))
            pt[:, ax] = t
            acc += pt * x[:, None]
            num += x
    V = lo + (cells + acc / num[:, None]) * h
    Fs = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        sl0, sl1 = [slice(0, -1)] * 3, [slice(0, -1)] * 3
        sl1[ax] = slice(1, None)
        A, Bv = ins[tuple(sl0)], ins[tuple(sl1)]
        e = np.stack(np.nonzero(A != Bv), 1)
        e = e[(e[:, u] > 0) & (e[:, w] > 0)]
        flip = ~A[e[:, 0], e[:, 1], e[:, 2]]
        q = []
        for du, dw in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = e.copy()
            c[:, u] -= du
            c[:, w] -= dw
            q.append(vid[c[:, 0], c[:, 1], c[:, 2]])
        q = np.stack(q, 1)
        q[flip] = q[flip][:, ::-1]
        Fs.append(q)
    return V.astype(F), np.concatenate(Fs)


def _bpy_mesh(name, V, Fa):
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], Fa.tolist())
    me.update()
    return me


def _arrays(me):
    V = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get("co", V)
    me.calc_loop_triangles()
    T = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", T)
    return V.reshape(-1, 3), T.reshape(-1, 3)


def _clean(V, T):
    """Part the mesh where it only touches itself (edges with more than two faces), which stops a collapse."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me := _bpy_mesh("c", V, T))
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    bad = [e for e in bm.edges if len(e.link_faces) > 2]
    if bad:
        bmesh.ops.split_edges(bm, edges=bad)
    small = [f for f in bm.faces if f.calc_area() < 1e-12]
    if small:
        bmesh.ops.delete(bm, geom=small, context="FACES")
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    V, T = _arrays(me)
    bpy.data.meshes.remove(me)
    return V, T


def _decimate(V, T, target, w=None, factor=0.0):
    me = _bpy_mesh("hi", V, T)
    ob = bpy.data.objects.new("hi", me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.use_collapse_triangulate = True
    m.ratio = min(1.0, target / (len(T) * (T.shape[1] - 2)))
    if w is not None:
        vg = ob.vertex_groups.new(name="d")
        lv = np.round(w * 20).astype(int)
        for q in np.unique(lv):
            vg.add(np.flatnonzero(lv == q).tolist(), float(q) / 20, "REPLACE")
        m.vertex_group = "d"
        m.vertex_group_factor = factor
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    V2, T2 = _arrays(ev.to_mesh())
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return V2, T2


QUALITY = 93                          # WebP quality of the colour texture
FOCUS = 0.1                                          # how hard `detail` pulls triangles (Decimate's group factor)


def reduce_mesh(sc, V, T, target):
    """Decimate to `target` triangles in two passes: evenly, then with the regions under `detail` held back (an edge
    there costs more to collapse, so faces and hands keep a finer mesh)."""
    T = T if T.shape[1] == 3 else np.concatenate([T[:, [0, 1, 2]], T[:, [0, 2, 3]]])
    if len(T) > target * 9:
        V, T = _decimate(*_clean(V, T), target * 8)
    if not sc.detail:
        return _decimate(V, T, target)
    w = np.zeros(len(V), F)
    for c, r, x in sc.detail:
        w = np.maximum(w, x * (1 - sstep(r * 0.7, r * 1.2, np.linalg.norm(V - c, axis=1))))
    V, T = _decimate(V, T, target, 1 - 0.9 * np.clip(w, 0, 1), FOCUS)
    for _ in range(4):                                # pinched spots can stop the collapse short: clean up and go on
        if len(T) <= target * 1.005:
            break
        V, T = _decimate(*_clean(V, T), target)
    return V, T


def mesh_part(sc, h, target, others):
    V, Q = surface_nets(sc, sc.res or h)
    if len(Q) == 0:
        raise SystemExit(f"{sc.name}: nothing there")
    # float bits of islands and what's buried in another part: gone
    dead = np.zeros(len(V), bool)
    for o in others:
        if o.name in sc.hide_in:
            dead |= o.d(V) < -0.012
    Q = Q[~dead[Q].all(1)]
    used = np.unique(Q)
    re = np.full(len(V), -1)
    re[used] = np.arange(len(used))
    V, Q = V[used], re[Q]
    if target >= 2 * len(Q):
        T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
        return V, T, len(Q) * 2
    V2, T2 = reduce_mesh(sc, V, Q, target)
    # onto the sculpt again: the collapse shrinks convex forms a little
    d = sc.d(V2)
    g = sc.grad(V2)
    V2 = V2 - g * np.clip(d, -0.02, 0.02)[:, None] * 0.8
    return V2.astype(F), T2, len(Q) * 2


# ---- plain geometry -------------------------------------------------------------------------------

class Geo:
    """Everything that isn't sculpt: triangles with a material (a function, or a colour for tiny things)."""

    def __init__(self):
        self.V, self.W, self.X, self.T, self.M, self.C, self.G, self.dens = [], [], [], [], [], [], [], []

    def verts(self, pts, weights, axis=(0, 0, -1), colour=None):
        """weights: a bone name, a dict, or a list of dicts. axis: strand direction(s). colour: per vertex."""
        i0 = len(self.V)
        n = len(pts)
        for k, p in enumerate(pts):
            self.V.append(v3(p))
            w = weights[k] if isinstance(weights, list) else weights
            self.W.append({w: 1.0} if isinstance(w, str) else dict(w(v3(p))) if callable(w) else dict(w))
            a = axis[k] if isinstance(axis, list) else axis
            self.X.append(unit(a))
            self.C.append(_col((colour[k] if isinstance(colour, list) else colour) if colour is not None
                                 else (1, 1, 1)))
        return list(range(i0, i0 + n))

    def tri(self, a, b, c, mat=None, glow=False, dens=1.0):
        self.T.append((a, b, c))
        self.M.append(mat)
        self.G.append(glow)
        self.dens.append(dens)

    def quad(self, a, b, c, d, **kw):
        # split along the shorter diagonal
        if np.linalg.norm(self.V[a] - self.V[c]) <= np.linalg.norm(self.V[b] - self.V[d]):
            self.tri(a, b, c, **kw)
            self.tri(a, c, d, **kw)
        else:
            self.tri(a, b, d, **kw)
            self.tri(b, c, d, **kw)


def ring_pts(c, axis, ra, rb, n, ref=(0, 0, 1), phase=0.0):
    R = frame_of(axis, ref)
    return [v3(c) + R[:, 0] * (math.cos(t) * ra) + R[:, 2] * (math.sin(t) * rb)
            for t in (2 * math.pi * (j + phase) / n for j in range(n))]


def _tangents(P):
    P = [v3(p) for p in P]
    return [unit(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]) for i in range(len(P))]


def curve(pts, n):
    """n points along a smooth (Catmull-Rom) curve through pts; tuples of any length."""
    A = np.array([np.concatenate([np.atleast_1d(np.asarray(x, F)) for x in (p if isinstance(p, tuple) and hasattr(p[0], "__len__") else (p,))]) for p in pts], F)
    A = np.vstack([2 * A[0] - A[1], A, 2 * A[-1] - A[-2]])
    m = len(pts) - 1
    out = []
    for k in range(n):
        x = k * m / (n - 1)
        i = min(int(x), m - 1)
        t = x - i
        a, b, c, d = A[i], A[i + 1], A[i + 2], A[i + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out, F)


def tube(g, path, radii, w, mat=None, n=6, ref=(0, 0, 1), flat=1.0, cap0=False, cap1=True, colour=None, dens=1.0,
         tip=False, scale=None):
    """A tube through `path`; flat < 1 squashes it along ref. tip=True closes it in a point. w: weights as in
    Geo.verts, or a function of the point. colour: (from, to) for an untextured one."""
    tg = _tangents(path)
    rows = []
    m = len(path)
    for i, (p, r, t) in enumerate(zip(path, radii, tg)):
        pts = [v3(p)] if (tip and i == m - 1) else ring_pts(p, t, r, r * flat, n, ref)
        if scale:
            pts = [v3(p) + (q - v3(p)) * scale(i, j) for j, q in enumerate(pts)]
        ws = w(v3(p)) if callable(w) else (w[i] if isinstance(w, list) else w)
        col = None if colour is None else lerp(_col(colour[0]), _col(colour[1]), i / (m - 1))
        rows.append(g.verts(pts, ws, axis=tuple(t), colour=None if col is None else tuple(col)))
    for a, b in zip(rows, rows[1:]):
        for j in range(n):
            k = (j + 1) % n
            if len(b) == 1:
                g.tri(a[j], b[0], a[k], mat=mat, dens=dens)
            else:
                g.quad(a[j], b[j], b[k], a[k], mat=mat, dens=dens)
    if cap0:
        for j in range(1, n - 1):
            g.tri(rows[0][0], rows[0][j], rows[0][j + 1], mat=mat, dens=dens)
    if cap1 and len(rows[-1]) > 1:
        for j in range(1, n - 1):
            g.tri(rows[-1][0], rows[-1][j + 1], rows[-1][j], mat=mat, dens=dens)
    return rows


def spike(g, a, b, r, w, colour, sides=4, bend=None, mat=None, steps=1, flat=1.0, ref=(0, 0, 1), dens=1.0):
    """A claw, tooth, horn tip or thorn from a to b; bend: how far its middle bows. colour: (root, tip)."""
    a, b = v3(a), v3(b)
    mid = (a + b) / 2 + (v3(bend) if bend is not None else 0)
    if steps == 1:
        path, rad = [a, b], [r, 0]
    else:
        path, rad = [], []
        for i in range(steps + 1):
            t = i / steps
            path.append((1 - t) ** 2 * a + 2 * t * (1 - t) * mid + t * t * b)
            rad.append(r * (1 - t) ** 0.8)
    if colour is not None and not isinstance(colour, tuple):
        colour = (colour, colour)
    return tube(g, path, rad, w, mat=mat, n=sides, tip=True, colour=colour, flat=flat, ref=ref, dens=dens)


def sheet(g, rows, w, mat, th=0.006, normal=None, dens=1.0, closed=False, back=True, edge=True, axis=(0, 0, -1)):
    """Cloth, hide, membrane: a grid of points (rows of equal length), given a thickness (both faces drawn).
    w: weights (name, dict or fn(point)). normal: fn(i, j) -> outward direction, else worked out."""
    R = np.array([[v3(p) for p in r] for r in rows], F)
    m, n = R.shape[:2]
    dv = np.gradient(R, axis=0)
    du = (np.roll(R, -1, 1) - np.roll(R, 1, 1)) if closed else np.gradient(R, axis=1)
    N = np.cross(du, dv)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    if normal is not None:
        ref = np.array([[v3(normal(i, j)) for j in range(n)] for i in range(m)], F)
        if (N * ref).sum(2).mean() < 0:
            N = -N
    flip = (np.cross(du, dv) * N).sum(2).mean() < 0
    wf = w if callable(w) else (lambda p: w)
    sides = []
    for s in ((0.5, -0.5) if back else (0.5,)):
        ids = []
        for i in range(m):
            pts = [R[i, j] + N[i, j] * th * s for j in range(n)]
            ax = [tuple(unit(dv[i, j])) for j in range(n)]
            ids.append(g.verts(pts, [wf(R[i, j]) for j in range(n)], axis=ax))
        sides.append(ids)
    cols = n if closed else n - 1
    for si, ids in enumerate(sides):
        rev = flip ^ (si == 1)
        for i in range(m - 1):
            for j in range(cols):
                k = (j + 1) % n
                q = (ids[i][j], ids[i][k], ids[i + 1][k], ids[i + 1][j])
                g.quad(*(q[::-1] if rev else q), mat=mat, dens=dens if si == 0 else dens * 0.6)
    if edge and back:                                 # only the free lower edge and the two sides, where they show
        A, Bk = sides
        q = [(A[m - 1][j], A[m - 1][(j + 1) % n], Bk[m - 1][(j + 1) % n], Bk[m - 1][j]) for j in range(cols)]
        for x in q:
            g.quad(*(x[::-1] if flip else x), mat=mat, dens=dens)
    return R, N


def dome(g, c, normal, up, ra, rb, depth, w, glow=True, rim=8, mat=None, colour=None):
    """A glowing eye: a low dome (ra high, rb wide)."""
    n = unit(normal)
    u = unit(np.asarray(up, F) - float(np.asarray(up, F) @ n) * n)
    s = np.cross(n, u)
    c = v3(c)
    outer = g.verts([c + u * ra * math.cos(t) + s * rb * math.sin(t) for t in (2 * math.pi * j / rim for j in range(rim))], w, colour=colour)
    tip = g.verts([c + n * depth], w, colour=colour)[0]
    for j in range(rim):
        k = (j + 1) % rim
        a, b = outer[j], outer[k]
        nn = np.cross(g.V[b] - g.V[a], g.V[tip] - g.V[a])
        g.tri(*((a, b, tip) if nn @ n > 0 else (b, a, tip)), glow=glow, mat=mat)


# ---- materials ------------------------------------------------------------------------------------
# A material is fn(c) -> (rgb n×3, height n in metres). c: P (points), N (normals), D (strand direction),
# A (metres along the strand), Q (offset across it), ao, seed.

class Ctx:
    def __init__(self, **kw):
        self.__dict__.update(kw)

    def sub(self, m):
        return Ctx(**{k: (v[m] if isinstance(v, np.ndarray) and len(v) == len(m) else v) for k, v in self.__dict__.items()})


def ramp(t, *cols):
    """Colours spread evenly over t = 0..1."""
    t = np.clip(t, 0, 1) * (len(cols) - 1)
    i = np.minimum(t.astype(int), len(cols) - 2)
    C = np.array(cols, F)
    f = (t - i)[:, None]
    return C[i] * (1 - f) + C[i + 1] * f


def blend(rgb, col, m):
    m = np.clip(m, 0, 1)[:, None]
    return rgb * (1 - m) + np.asarray(col, F) * m


def fur(base, dark, light, freq=62, stretch=11, clump=19, depth=0.009, seed=0, patch=0.3):
    """Strands gathered into locks, dark at the roots, pale at the tips. freq is near the texture's own limit."""
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        X = np.cross(c.D, c.N)
        side = (c.Q * X).sum(1)
        q = c.Q + c.G * (c.A / stretch)[:, None] + X * ((noise(c.P, 9, seed + 5) - 0.5) * 0.05)[:, None]
        lock = noise(q, clump, seed)
        ridge = 1 - np.abs(noise(q, clump * 1.7, seed + 2) * 2 - 1)
        st = noise(q, freq, seed + 1)
        # each lock ends in a paler tip and starts in shadow, at its own height
        saw = (c.A * 9 + 1.7 * noise(q, clump, seed + 4) + side * 2) % 1.0
        t = 0.44 + (lock - 0.5) * 0.6 + (st - 0.5) * 1.15 + (ridge - 0.5) * 0.55 + (saw - 0.5) * 0.28 + (noise(c.P, 5, seed + 9) - 0.5) * patch
        return ramp(t, dark, base, light), depth * (0.5 * lock + 0.4 * ridge + 0.35 * st + 0.25 * saw)
    return f


def skin(base, dark, light, vein=None, vein_amt=0.0, wrinkle=0.35, pores=1.0, mottle=0.6, scale=1.0, seed=0, blush=None):
    base, dark, light = map(hexc, (base, dark, light))
    vein = None if vein is None else hexc(vein)
    blush = None if blush is None else hexc(blush)

    def f(c):
        s = 1 / scale
        m = fbm(c.P, 9 * s, 3, seed)
        fine = fbm(c.P, 120 * s, 2, seed + 2)
        wr = 1 - np.abs(fbm(c.Q + c.D * c.A[:, None], np.array([26, 26, 26], F) * s, 3, seed + 3) * 2 - 1) ** 0.5
        rgb = ramp(0.5 + (m - 0.5) * 1.9 * mottle + (fine - 0.5) * 0.45, dark, base, light)
        h = 0.0016 * pores * fine + 0.004 * wrinkle * (1 - wr)
        if blush is not None:
            rgb = blend(rgb, blush, sstep(0.52, 0.75, fbm(c.P, 7 * s, 2, seed + 21)) * 0.55)
        if vein is not None and vein_amt:
            v = np.abs(fbm(c.P + 0.03 * fbm(c.P, 11 * s, 2, seed + 7)[:, None], 8.5 * s, 3, seed + 6) * 2 - 1)
            v = (1 - sstep(0.0, 0.05, v)) * sstep(0.35, 0.6, noise(c.P, 5 * s, seed + 8))
            rgb = blend(rgb, vein, v * vein_amt)
            h = h + 0.003 * v * vein_amt
        return rgb, h
    return f


def bone(base="#d9d0ba", dark="#7e7058", light="#efe8d4", seed=0, crack=1.0):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        q = c.Q + c.G * (c.A / 6)[:, None]
        g = fbm(q, 70, 3, seed)
        d1, d2, _ = worley(c.P + 0.02 * fbm(c.P, 20, 2, seed + 4)[:, None], 16, seed + 5)
        cr = (1 - sstep(0.0, 0.05, d2 - d1)) * crack * sstep(0.45, 0.6, noise(c.P, 9, seed + 6))
        rgb = ramp(0.55 + (g - 0.5) * 1.5 + (fbm(c.P, 8, 2, seed + 1) - 0.5), dark, base, light)
        return blend(rgb, dark * 0.5, cr * 0.8), 0.0025 * g - 0.004 * cr
    return f


def cloth(base, dark, light, weave=260, fold=0.5, wear=None, seed=0, stain=None, stain_amt=0.0, stripe=None):
    base, dark, light = map(hexc, (base, dark, light))
    wear = None if wear is None else hexc(wear)
    stain = None if stain is None else hexc(stain)

    def f(c):
        X = np.cross(c.D, c.N)
        a, b = c.A * weave, (c.Q * X).sum(1) * weave
        wv = 0.5 + 0.25 * np.sin(a * 6.283 / 2) * np.sin(b * 6.283 / 2)
        q = c.Q + c.G * (c.A / 7)[:, None]
        fo = fbm(q, 17, 3, seed)
        gr = fbm(c.P, 60, 2, seed + 2)
        t = 0.5 + (fo - 0.5) * 2.2 * fold + (gr - 0.5) * 0.7 + (wv - 0.5) * 0.35
        rgb = ramp(t, dark, base, light)
        if stripe is not None:
            col, freq, amt = stripe
            rgb = blend(rgb, hexc(col), (np.sin((c.Q * X).sum(1) * freq) > 0.6) * amt)
        if wear is not None:
            rgb = blend(rgb, wear, sstep(0.6, 0.75, fbm(c.P, 14, 3, seed + 3)) * 0.6)
        if stain is not None:
            rgb = blend(rgb, stain, sstep(0.62 - 0.3 * stain_amt, 0.72, fbm(c.P, 6.5, 4, seed + 4)) * 0.8)
        return rgb, 0.012 * fold * fo + 0.0008 * wv
    return f


def leather(base, dark, light, seed=0, scale=1.0):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        d1, d2, cid = worley(c.P, 75 / scale, seed)
        cr = 1 - sstep(0.0, 0.18, d2 - d1)
        m = fbm(c.P, 12, 3, seed + 4)
        rgb = ramp(0.5 + (m - 0.5) * 1.5 + (cid - 0.5) * 0.16 - cr * 0.16, dark, base, light)
        return rgb, 0.0015 * (1 - cr) + 0.004 * m
    return f


def metal(base="#77777a", dark="#2c2c30", light="#b9b8b4", rust=None, rust_amt=0.5, seed=0):
    base, dark, light = map(hexc, (base, dark, light))
    rust = None if rust is None else hexc(rust)

    def f(c):
        s = fbm(c.Q + c.G * (c.A / 10)[:, None], 90, 2, seed)
        m = fbm(c.P, 16, 3, seed + 1)
        rgb = ramp(0.5 + (s - 0.5) * 1.3 + (m - 0.5), dark, base, light)
        h = 0.001 * s
        if rust is not None:
            r = sstep(0.62 - rust_amt * 0.35, 0.7, fbm(c.P, 22, 4, seed + 2))
            rgb = blend(rgb, rust * (0.6 + 0.8 * noise(c.P, 90, seed + 3))[:, None], r)
            h = h - 0.0015 * r * noise(c.P, 120, seed + 4)
        return rgb, h
    return f


def wood(base, dark, light, seed=0, ring=60):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        q = c.Q + c.G * (c.A / 14)[:, None]
        g = fbm(q, ring, 3, seed)
        k = np.abs(np.sin((g * 3 + noise(c.P, 7, seed + 1)) * 6.283))
        rgb = ramp(0.25 + 0.5 * k + (noise(c.P, 10, seed + 2) - 0.5) * 0.6, dark, base, light)
        return rgb, 0.003 * k
    return f


def hair(base, dark, light, seed=0, freq=170):
    base, dark, light = map(hexc, (base, dark, light))

    def f(c):
        q = c.Q + c.G * (c.A / 22)[:, None]
        s = fbm(q, freq, 2, seed)
        b = fbm(q, 40, 2, seed + 3)
        return ramp(0.5 + (s - 0.5) * 2.0 + (b - 0.5) * 0.6, dark, base, light), 0.002 * b + 0.002 * s
    return f


def plain(col, var=0.12, freq=40, seed=0):
    col = hexc(col) if isinstance(col, str) else np.asarray(col, F)

    def f(c):
        n = fbm(c.P, freq, 2, seed)
        return np.clip(col[None] * (1 + (n - 0.5) * 2 * var)[:, None], 0, 1), 0.001 * n
    return f


def blood(rgb, P, pts, r, seed=0, amt=0.95, run=2.5, fresh="#5c0d0b", old="#2a0606", freq=16):
    """Blood spattered round points, running down from them."""
    m = np.zeros(len(P), F)
    warp = fbm(P * np.array([1, 1, 0.3], F), freq, 3, seed)
    for p in pts:
        q = P - v3(p)
        q = q * np.where(q[:, 2:3] < 0, np.array([1, 1, 1 / run], F), np.array([1, 1, 1], F))
        d = np.sqrt((q * q).sum(1)) / r
        m = np.maximum(m, sstep(0.62, 0.42, d * 0.55 + (warp - 0.5) * 1.1 + 0.05) * (d < 1.8))
    c = hexc(old) + (hexc(fresh) - hexc(old)) * fbm(P, 30, 2, seed + 1)[:, None]
    c = c * (0.55 + 0.9 * rgb.mean(1, keepdims=True) / max(float(rgb.mean()), 1e-3) * 0.5)      # what's under it shows through
    return rgb * (1 - (m * amt)[:, None]) + c * (m * amt)[:, None]


# ---- the figure ------------------------------------------------------------------------------------

class Figure:
    """A monster under construction. parts: Sculpts; g: plain geometry; mats: name -> material.
    paint(c, part, rgb, h) -> (rgb, h): the monster's own marks (blood, scars), painted in 3D."""

    def __init__(self, rig, h=0.009):
        self.rig, self.h = rig, h
        self.parts, self.g, self.mats = [], Geo(), {}
        self.paint = None
        self.ao_amt, self.cav_amt, self.relief, self.lift = 0.72, 0.6, 0.6, 1.0
        self.ao_far = 0.28
        self.dens = []                                # (centre, radius, factor): texture density
        self.flow = {}                                # material -> the way its strands lie (else along its shape)

    def H(self, n):
        return v3(self.rig.data.bones[n].head_local)

    def T(self, n):
        return v3(self.rig.data.bones[n].tail_local)

    def part(self, name, **kw):
        s = Sculpt(name, **kw)
        self.parts.append(s)
        return s

    def __getitem__(self, name):
        return next(p for p in self.parts if p.name == name)

    def pin(self, name, tau=None):
        """Weights for something fixed to a part: a function of the point, for Geo."""
        sc = self[name]
        return lambda p: sc.weights(np.asarray(p, F)[None], tau)[0]

    def surface(self, name, p, n=None, out=0.0, reach=0.6):
        """The point of a part nearest p (and its normal), or the first one met going from p along -n."""
        sc = self[name]
        relief, sc.displace = sc.displace, None        # (its fine relief would only slow this down)
        q = v3(p)[None]
        if n is not None:
            u = unit(n)
            q = q + u * reach
            for _ in range(60):
                d = float(sc.d(q)[0])
                if d < 0.0008:
                    break
                q = q - u * d * 0.8
                if (q[0] - v3(p)) @ u < -2 * reach:   # it missed the part: take the nearest point instead
                    q = v3(p)[None]
                    for _ in range(5):
                        q = q - sc.grad(q) * sc.d(q)[:, None]
                    break
        else:
            for _ in range(5):
                q = q - sc.grad(q) * sc.d(q)[:, None]
        N = sc.grad(q)[0]
        sc.displace = relief
        return q[0] + N * out, N


def _tri_n(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def unwrap(me, density, textured):
    """Smart-project each density class on its own (so no island straddles two), scale, pack, leave the corner."""
    ob = bpy.data.objects.new("uv", me)
    bpy.context.scene.collection.objects.link(ob)
    for o in bpy.context.scene.collection.all_objects:
        if o.name in bpy.context.view_layer.objects:
            o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    classes = sorted(set(np.round(density[textured], 2)))

    def pick(mask):
        bpy.ops.object.mode_set(mode="OBJECT")
        me.polygons.foreach_set("select", mask.astype(bool))
        me.update()
        bpy.ops.object.mode_set(mode="EDIT")

    for d in classes:
        pick(textured & (np.round(density, 2) == d))
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.6,
                                 correct_aspect=True, scale_to_bounds=False)
    pick(textured)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    n = len(me.loops)
    uv = np.empty(n * 2, F)
    me.uv_layers[0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2) * np.repeat(density, 3)[:, None]
    me.uv_layers[0].data.foreach_set("uv", uv.ravel())
    pick(textured)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=0.0035, shape_method="CONVEX" if SS == 1 else "CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    me.uv_layers[0].data.foreach_get("uv", uv := np.empty(n * 2, F))
    uv = uv.reshape(-1, 2)
    t3 = np.repeat(textured, 3)
    lo, hi = uv[t3].min(0), uv[t3].max(0)
    uv = (uv - lo) / max(float((hi - lo).max()), 1e-6) * 0.978 + 0.003
    uv[~t3] = (508 / 512, 508 / 512)                  # the white corner: colour comes from the vertices
    uv = np.round(uv * 4096) / 4096                   # fewer bits: the file packs smaller
    me.uv_layers[0].data.foreach_set("uv", uv.ravel())
    bpy.data.objects.remove(ob)
    return uv.reshape(-1, 3, 2)


def raster(uv, textured):
    """For every sample of the atlas: which triangle, and where in it."""
    S = TEX * SS
    tri = np.full((S, S), -1, np.int32)
    bary = np.zeros((S, S, 3), F)
    best = np.full((S, S), -1e9, F)
    pad = 2.4 * SS
    for t in np.flatnonzero(textured):
        a, b, c = uv[t] * S
        lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c) - pad).astype(int), 0)
        hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c) + pad).astype(int) + 1, S)
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9 or (hi <= lo).any():
            continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
        l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den
        l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den
        l2 = 1 - l0 - l1
        # signed distance to the outline in samples (negative outside): the nearest triangle paints the bleed
        A = abs(den)
        dist = np.minimum(np.minimum(l0 * A / np.linalg.norm(b - c), l1 * A / np.linalg.norm(c - a)),
                          l2 * A / np.linalg.norm(a - b))
        w = (slice(lo[1], hi[1]), slice(lo[0], hi[0]))
        m = (dist > -pad) & (np.minimum(dist, 0.0) > best[w])
        best[w] = np.where(m, np.minimum(dist, 0.0), best[w])
        tri[w] = np.where(m, t, tri[w])
        bary[w] = np.where(m[..., None], np.clip(np.stack([l0, l1, l2], -1), -0.6, 1.6), bary[w])
    return tri, bary


def bake(fig, V, T, owner, mats, axis, uv, textured):
    tri, bary = raster(uv, textured)
    S = tri.shape[0]
    ys, xs = np.nonzero(tri >= 0)
    ti = tri[ys, xs]
    b = bary[ys, xs]
    b = b / b.sum(1, keepdims=True)
    P = (V[T[ti]] * b[..., None]).sum(1).astype(F)
    Nf = _tri_n(V, T)[ti].astype(F)
    # smooth vertex normals, for the plain geometry's roundness
    vn = np.zeros_like(V)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3):
        np.add.at(vn, T[:, k], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    N = (vn[T[ti]] * b[..., None]).sum(1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    D = (axis[T[ti]] * b[..., None]).sum(1).astype(F)
    D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9)
    O = np.zeros_like(P)
    own = owner[ti]
    matid = np.empty(len(P), object)
    rgb, hgt = np.full((len(P), 3), 0.5, F), np.zeros(len(P), F)
    for pi, sc in enumerate(fig.parts):
        m = np.flatnonzero(own == pi)
        if not len(m):
            continue
        Q = P[m]
        d = sc.d(Q)
        Q = Q - sc.grad(Q) * np.clip(d, -0.05, 0.05)[:, None]
        N[m] = sc.grad(Q, 0.0022)
        P[m] = Q
        I, W_ = [], []
        for s in range(0, len(Q), 60000):
            a, w = sc.near(Q[s:s + 60000], tau=0.008, top=2)
            I.append(a)
            W_.append(w)
        I = np.concatenate(I)
        # a ragged edge between materials: the two nearest shapes compete under noise
        Wj = np.concatenate(W_)
        if Wj.shape[1] == 1:                # a part of one shape
            I, Wj = np.repeat(I, 2, 1), np.concatenate([Wj, np.zeros_like(Wj)], 1)
        jit = (noise(Q, 45, 71) - 0.5) * 0.55
        dom = np.where((Wj[:, 1] + jit > Wj[:, 0]) & (Wj[:, 1] > 0.12), I[:, 1], I[:, 0])
        ax = np.stack([p.axis for p in sc.prims])
        oo = np.stack([p.a for p in sc.prims])
        D[m] = ax[dom]
        O[m] = oo[I[:, 0]]
        names = np.array([p.mat or "" for p in sc.prims], object)
        matid[m] = names[dom]
        for nm, way in fig.flow.items():
            w = m[matid[m] == nm]
            D[w], O[w] = unit(way), 0
    gm = np.flatnonzero(own < 0)
    if len(gm):
        matid[gm] = mats[ti[gm]]
    # strands lie in the surface (Dg: their unbent way, which measures along and across them)
    Dg = D / np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-6)
    D -= (D * N).sum(1, keepdims=True) * N
    D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-6)
    # occlusion, from everything sculpted
    occ = np.zeros(len(P), F)
    hs = [0.015, 0.04, 0.08, 0.15, fig.ao_far]
    ws = [0.9, 0.8, 0.65, 0.5, 0.35]
    for h, w in zip(hs, ws):
        q = P + N * h
        dd = np.full(len(P), 9.0, F)
        for sc in fig.parts:
            lo, hi = sc.bounds()
            in_ = ((q > lo - h) & (q < hi + h)).all(1)
            if in_.any():
                dd[in_] = np.minimum(dd[in_], sc.d(q[in_]))
        occ += w * np.clip((h - dd) / h, 0, 1.2)
    ao = np.clip(1 - occ / sum(ws) * 1.25, 0, 1)
    # curvature of the sculpt: creases dark and dirty, edges worn light
    cur = np.zeros(len(P), F)
    for pi, sc in enumerate(fig.parts):
        m = np.flatnonzero(own == pi)
        if len(m):
            e = 0.012
            cur[m] = np.clip((sc.d(P[m] + N[m] * e) + sc.d(P[m] - N[m] * e)) / e * 0.0
                             + sum(sc.d(P[m] + t * e) for t in _tan(N[m])) / (4 * e), -0.5, 0.5)

    c_emit = np.zeros(len(P), F)

    def evaluate(Pq):
        r, h = np.full((len(Pq), 3), 0.5, F), np.zeros(len(Pq), F)
        c_emit[:] = 0
        q = Pq - O
        A = (q * Dg).sum(1)
        c = Ctx(P=Pq, N=N, D=D, G=Dg, A=A, Q=q - A[:, None] * Dg, ao=ao, cur=cur)
        for name in set(matid.tolist()):
            m = matid == name
            f = name if callable(name) else fig.mats[name]
            got = f(c.sub(m))
            r[m], h[m] = got[0], got[1]
            if len(got) > 2:                          # a material that shines by itself (embers): no shading there
                c_emit[m] = got[2]
        if fig.paint:
            pid = np.array([p.name for p in fig.parts] + ["geo"], object)[own]
            got = fig.paint(c, pid, matid, r, h)
            r, h = got[0], got[1]
            if len(got) > 2:
                c_emit[:] = np.maximum(c_emit, got[2])
        return r, h

    rgb, hgt = evaluate(P)
    emit, raw_rgb = c_emit.copy()[:, None], rgb.copy()
    e = 0.0016
    t1, t2 = _tan(N)[:2]
    h1 = evaluate(P + t1 * e)[1]
    h2 = evaluate(P + t2 * e)[1]
    g1, g2 = np.clip((h1 - hgt) / e, -1.6, 1.6), np.clip((h2 - hgt) / e, -1.6, 1.6)
    Nb = N - t1 * g1[:, None] - t2 * g2[:, None]
    Nb /= np.linalg.norm(Nb, axis=1, keepdims=True)
    # the shape the low mesh can't show, as painted light: the sculpt's normal against the triangle's, lit from
    # above and in front (the board's camera and lamps are always above)
    L1, L2 = unit((0.0, -0.45, 0.9)), unit((0.0, 0.9, 0.45))
    lit = lambda n: 0.72 * np.clip(n @ L1, -0.3, 1) + 0.28 * np.clip(n @ L2, -0.3, 1)  # noqa: E731
    rel = 1 + fig.relief * 1.5 * (lit(Nb) - lit(Nf))
    shade = lerp(1.0, ao, fig.ao_amt) * np.clip(1 + fig.cav_amt * 1.6 * cur, 0.5, 1.35) * np.clip(rel, 0.4, 1.75)
    # in the shadows colour turns a little cooler and richer, not just darker
    shade = np.clip(shade * 1.12 * fig.lift, 0.05, 1.9)[:, None]
    rgb = np.clip(rgb, 0, 1) ** (1 + 0.25 * (1 - np.clip(shade, 0, 1))) * shade
    rgb = rgb * (1 - emit) + raw_rgb * emit
    img = np.zeros((S, S, 3), F)
    wgt = np.zeros((S, S), F)
    img[ys, xs] = np.clip(rgb, 0, 1)
    wgt[ys, xs] = 1
    lin = img.reshape(TEX, SS, TEX, SS, 3).sum((1, 3))
    w = wgt.reshape(TEX, SS, TEX, SS).sum((1, 3))
    out = np.where(w[..., None] > 0, lin / np.maximum(w, 1)[..., None], 0)
    have = w > 0
    print(f"  atlas {have.mean() * 100:.0f}% used")
    for _ in range(10):                               # fill the gaps outward, so nothing bleeds in when filtered
        acc, n = np.zeros_like(out), np.zeros(have.shape, F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            acc += np.roll(out * have[..., None], (dy, dx), (0, 1))
            n += np.roll(have, (dy, dx), (0, 1))
        new = ~have & (n > 0)
        out[new] = acc[new] / n[new][:, None]
        have |= new
    out[~have] = out[have].mean(0)
    out[504:, 504:] = 1.0
    return out                                        # row 0 is v = 0 (Blender's order)


def _tan(N):
    r = np.where(np.abs(N[:, 2:3]) < 0.9, np.array([0, 0, 1], F), np.array([1, 0, 0], F))
    a = np.cross(r, N)
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
    b = np.cross(N, a)
    return [a, b, -a, -b]


def trim_weights(w, bones):
    w = {k: x for k, x in w.items() if k in bones}
    w = dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])
    tot = sum(w.values())
    w = {k: round(x / tot * 24) / 24 for k, x in w.items()}   # steps of 1/24: smooth enough, and packs smaller
    w = {k: x for k, x in w.items() if x > 0.03}
    tot = sum(w.values())
    return {k: x / tot for k, x in w.items()}


def finish(fig, coll, name, glow, glow_strength=2.0, budget=TRI_LIMIT - 30):
    """Mesh, unwrap, bake and skin a Figure. Returns the body object."""
    g = fig.g
    left = budget - len(g.T)
    tot = sum(s.share for s in fig.parts) or 1
    if fig.parts and left < 600:
        raise SystemExit(f"{name}: {len(g.T)} triangles of plain geometry leave too little for the sculpt")
    Vs, Ts, own, mats, axs, Ws, cols, dens, glo = [], [], [], [], [], [], [], [], []
    base = 0
    for pi, sc in enumerate(fig.parts):
        V, T, hi = mesh_part(sc, fig.h, int(left * sc.share / tot), fig.parts)
        print(f"  {sc.name}: {hi} -> {len(T)} triangles")
        Vs.append(V)
        Ts.append(T + base)
        own += [pi] * len(T)
        mats += [None] * len(T)
        axs.append(np.tile(np.array([0, 0, -1], F), (len(V), 1)))
        Ws += sc.weights(V)
        cols.append(np.ones((len(V), 3), F))
        dn = np.ones(len(T), F)
        cen = V[T].mean(1)
        for c, r, f in fig.dens:
            dn = np.where(np.linalg.norm(cen - v3(c), axis=1) < r, f, dn)
        dens.append(dn)
        glo += [False] * len(T)
        base += len(V)
    if g.T:
        Vs.append(np.array(g.V, F))
        Ts.append(np.array(g.T, np.int64) + base)
        own += [-1] * len(g.T)
        mats += g.M
        axs.append(np.array(g.X, F))
        Ws += g.W
        cols.append(np.array(g.C, F))
        dens.append(np.array(g.dens, F))
        glo += g.G
    V, T = np.concatenate(Vs), np.concatenate(Ts)
    own, glo, dens = np.array(own), np.array(glo, bool), np.concatenate(dens)
    axs, cols = np.concatenate(axs), np.concatenate(cols)
    m = np.empty(len(mats), object)
    m[:] = mats
    # degenerate triangles out
    ar = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    ok = ar > 1e-9
    T, own, glo, dens, m = T[ok], own[ok], glo[ok], dens[ok], m[ok]
    textured = np.array([(o >= 0) or (x is not None) for o, x in zip(own, m)]) & ~glo
    lowz = fig.floor if hasattr(fig, "floor") else None
    if lowz is not None:
        V[:, 2] = np.maximum(V[:, 2], lowz)
    me = _bpy_mesh("body", V, T)
    if len(me.polygons) != len(T):
        raise SystemExit("faces were dropped")
    t0 = time.time()
    uv = unwrap(me, dens, textured)
    print(f"  unwrapped ({time.time() - t0:.0f} s)")
    px = bake(fig, V, T, own, m, axs, uv, textured)
    img = bpy.data.images.new(f"{name}_colour", TEX, TEX, alpha=False)
    rgba = np.ones((TEX, TEX, 4), F)
    rgba[..., :3] = px
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    for p in me.polygons:
        p.use_smooth = False
    ca = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    cc = np.ones((len(T) * 3, 4), F)
    cc[:, :3] = np.where(np.repeat(textured, 3)[:, None], 1.0, cols[T.ravel()])
    ca.data.foreach_set("color_srgb", cc.ravel())
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    me.materials.append(_figure_material(img))
    gm = bpy.data.materials.new(f"{name}_glow")
    bs = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value = (*glow, 1)
    bs.inputs["Emission Color"].default_value = (*glow, 1)
    bs.inputs["Emission Strength"].default_value = glow_strength
    if glo.any():
        me.materials.append(gm)
        me.polygons.foreach_set("material_index", glo.astype(np.int32))
    body = bpy.data.objects.new("body", me)
    coll.objects.link(body)
    bones = {b.name for b in fig.rig.data.bones if b.use_deform and not b.name.startswith("socket_")}
    groups = {}
    for i, w in enumerate(Ws):
        t = trim_weights(w, bones)
        if not t:
            raise SystemExit(f"{name}: vertex {i} follows no bone ({w})")
        for b, x in t.items():
            groups.setdefault(b, {}).setdefault(round(x, 4), []).append(i)
    for b in sorted(groups):
        vg = body.vertex_groups.new(name=b)
        for x, ids in groups[b].items():
            vg.add(ids, x, "REPLACE")
    body.parent = fig.rig
    body.modifiers.new("Armature", "ARMATURE").object = fig.rig
    return body


def _figure_material(img):
    mat = bpy.data.materials.new("figure")
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Linear"
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
    mx.inputs[0].default_value = 1.0
    nt.links.new(tex.outputs["Color"], mx.inputs[6])
    nt.links.new(vc.outputs["Color"], mx.inputs[7])
    nt.links.new(mx.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 1.0
    return mat


def export(coll, rig, glb):
    """The .glb, its texture a near-lossless WebP: the paint is most of what the budget's last 100 KB can buy."""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in coll.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    gltf_settings.export_figure(os.path.abspath(glb), export_image_quality=QUALITY)


def reexport(name):
    """Write the .glb again from the saved .blend, without sculpting."""
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "models", f"{name}.blend"))
    rig = bpy.data.objects["rig"]
    export(rig.users_collection[0], rig, os.path.join(REPO, "public", "models", "monsters", f"{name}.glb"))


def build(name, plan, height, clips, sculpt_fn, anim_fn, *, tail=True, extra_bones=None, prep=None, rig_name=None,
          glow=(1.0, 0.1, 0.05), glow_strength=2.0, shadow_widths=None, h=0.009, out=None):
    """Rig, sculpt, skin, animate and export one monster (the counterpart of monster_kit.build)."""
    import monster_kit as MK
    t0 = time.time()
    folder = out or os.environ.get("SCULPT_OUT")
    blend = os.path.join(folder or os.path.join(HERE, "models"), f"{name}.blend")
    glb = os.path.join(folder or os.path.join(REPO, "public", "models", "monsters"), f"{name}.glb")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kw = {} if height is None else dict(height=height)
    rig = make_rig.build(plan, name=name, clips=clips, tail=tail, **kw)
    if extra_bones:
        MK.add_bones(rig, extra_bones(rig))
    if prep:
        prep(rig)
    coll = rig.users_collection[0]
    fig = Figure(rig, h=h)
    sculpt_fn(fig)
    print(f"SCULPT {name}: {sum(len(p.prims) for p in fig.parts)} shapes, {len(fig.g.T)} plain triangles ({time.time() - t0:.0f} s)")
    body = finish(fig, coll, name, glow, glow_strength)
    tris = len(body.data.polygons)
    shadow = WW.make_shadow(rig, coll, shadow_widths or MK.auto_shadow_widths(rig))
    st = sum(len(p.vertices) - 2 for p in shadow.data.polygons)
    nb = sum(1 for b in rig.data.bones if b.use_deform)
    print(f"BODY {name}: {len(body.data.vertices)} verts, {tris} triangles; shadow {st}; {nb} bones ({time.time() - t0:.0f} s)")
    if tris > TRI_LIMIT or st > SHADOW_LIMIT or nb > BONE_LIMIT:
        raise SystemExit(f"{name}: over budget")
    anim_fn(rig)
    import ground_clips
    ground_clips.ground(rig)
    rel = os.path.relpath(os.path.join(REPO, "public", "models", "monsters", f"{name}.glb"),
                          os.path.join(HERE, "models")).replace("\\", "/")
    gltf_settings.add_collection_exporter(coll, "//" + rel, kind="figure")
    bpy.context.scene.frame_set(1)
    os.makedirs(os.path.dirname(blend), exist_ok=True)
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), compress=True)
    export(coll, rig, glb)
    print(f"EXPORTED {name}: {os.path.getsize(glb) / 1024:.0f} KB before packing ({time.time() - t0:.0f} s)")
    return rig, body
