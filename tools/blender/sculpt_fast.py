"""Compiled inner loops for sculpt_kit.py (numba): the distance of points from a list of shapes, and value noise.
Optional: without numba, sculpt_kit falls back on the same sums in numpy, several times slower."""

import math

import numba as nb
import numpy as np


@nb.njit(cache=True, fastmath=True, parallel=True)
def raw(P, starts, ends, order, lists, lstart, kind, a, ab, R, r3, ra, rb, fn, fs, k, sub):
    """The melted distance: block i covers order[starts[i]:ends[i]] and uses shapes lists[lstart[i]:lstart[i+1]]."""
    out = np.empty(len(P), np.float32)
    for b in nb.prange(len(starts)):
        for oi in range(starts[b], ends[b]):
            i = order[oi]
            d = 1e3
            for li in range(lstart[b], lstart[b + 1]):
                j = lists[li]
                x, y, z = P[i, 0] - a[j, 0], P[i, 1] - a[j, 1], P[i, 2] - a[j, 2]
                if kind[j] == 0:
                    L2 = ab[j, 0] ** 2 + ab[j, 1] ** 2 + ab[j, 2] ** 2
                    t = min(1.0, max(0.0, (x * ab[j, 0] + y * ab[j, 1] + z * ab[j, 2]) / max(L2, 1e-12)))
                    x -= t * ab[j, 0]
                    y -= t * ab[j, 1]
                    z -= t * ab[j, 2]
                    r = ra[j] + (rb[j] - ra[j]) * t
                    s = fs[j]
                    if s != 1.0:
                        c = x * fn[j, 0] + y * fn[j, 1] + z * fn[j, 2]
                        x += c * (s - 1) * fn[j, 0]
                        y += c * (s - 1) * fn[j, 1]
                        z += c * (s - 1) * fn[j, 2]
                        ln = math.sqrt(x * x + y * y + z * z)
                        e = (ln - r) / (1 + (s - 1) * min(1.0, abs(c) * s / max(ln, 1e-6)))
                    else:
                        e = math.sqrt(x * x + y * y + z * z) - r
                else:
                    u = x * R[j, 0, 0] + y * R[j, 1, 0] + z * R[j, 2, 0]
                    v = x * R[j, 0, 1] + y * R[j, 1, 1] + z * R[j, 2, 1]
                    w = x * R[j, 0, 2] + y * R[j, 1, 2] + z * R[j, 2, 2]
                    p, q, r = r3[j, 0], r3[j, 1], r3[j, 2]
                    if kind[j] == 1:
                        k0 = math.sqrt((u / p) ** 2 + (v / q) ** 2 + (w / r) ** 2)
                        k1 = math.sqrt((u / (p * p)) ** 2 + (v / (q * q)) ** 2 + (w / (r * r)) ** 2)
                        e = k0 * (k0 - 1) / max(k1, 1e-6)
                    else:
                        u, v, w = abs(u) - p, abs(v) - q, abs(w) - r
                        e = math.sqrt(max(u, 0.0) ** 2 + max(v, 0.0) ** 2 + max(w, 0.0) ** 2) + min(max(u, v, w), 0.0) - ra[j]
                kk = k[j]
                if sub[j]:
                    h = max(kk - abs(d + e), 0.0) / kk if kk > 0 else 0.0
                    d = max(d, -e) + h * h * kk * 0.25
                else:
                    h = max(kk - abs(d - e), 0.0) / kk if kk > 0 else 0.0
                    d = min(d, e) - h * h * kk * 0.25
            out[i] = d
    return out


@nb.njit(inline="always")
def _h(x, y, z, seed):
    h = np.uint32(np.uint32(x) * np.uint32(374761393) + np.uint32(y) * np.uint32(668265263)
                  + np.uint32(z) * np.uint32(2147483647) + np.uint32(seed))
    h = np.uint32((h ^ (h >> np.uint32(13))) * np.uint32(1274126177))
    h = np.uint32((h ^ (h >> np.uint32(16))) * np.uint32(2246822519))
    return ((h ^ (h >> np.uint32(13))) & np.uint32(0xffffff)) / 16777215.0


@nb.njit(cache=True, fastmath=True, parallel=True)
def noise(P, fx, fy, fz, seed):
    out = np.empty(len(P), np.float32)
    for i in nb.prange(len(P)):
        x, y, z = P[i, 0] * fx, P[i, 1] * fy, P[i, 2] * fz
        ix, iy, iz = math.floor(x), math.floor(y), math.floor(z)
        x, y, z = x - ix, y - iy, z - iz
        x, y, z = x * x * (3 - 2 * x), y * y * (3 - 2 * y), z * z * (3 - 2 * z)
        ix, iy, iz = np.int64(ix), np.int64(iy), np.int64(iz)
        s = 0.0
        for a in range(2):
            for b in range(2):
                for c in range(2):
                    s += _h(ix + a, iy + b, iz + c, seed) * (x if a else 1 - x) * (y if b else 1 - y) * (z if c else 1 - z)
        out[i] = s
    return out
