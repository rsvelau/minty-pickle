# The building blocks of the code-made sounds (tools/sounds/make.py): things that ring when struck, throats that
# growl, noise that is shaped, and rooms that echo. All offline, so nothing here has to be fast.
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

SR = 44100
rng = np.random.default_rng(1)
def seed(n):
    global rng
    rng = np.random.default_rng(n)
def r(a, b): return float(rng.uniform(a, b))
def N(d): return max(1, int(round(d * SR)))
def T(d): return np.arange(N(d)) / SR
def noise(d): return rng.standard_normal(N(d)) * 0.35

# --- shaping --------------------------------------------------------------------------------
def curve(d, *pts):
    """A line through (time, value) points, eased so that pitches and swells glide."""
    t, xs, ys = T(d), *zip(*pts)
    from scipy.interpolate import PchipInterpolator
    if len(pts) < 3: return np.interp(t, xs, ys)
    return PchipInterpolator(xs, ys, extrapolate=False)(np.clip(t, xs[0], xs[-1]))
def ending(n):                       # nothing may stop dead (it would click): the last third dies away
    k = max(1, n // 3); e = np.ones(n); e[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return e
def hit_env(d, a, tau): t = T(d); return np.clip(t / max(a, 1e-5), 0, 1) * np.exp(-np.maximum(0, t - a) / tau) * ending(len(t))
def wander(d, rate, amt=1.0):
    """Slow random movement (rate: turns a second), about -amt..amt."""
    k = int(d * rate) + 4
    from scipy.interpolate import CubicSpline
    return np.clip(CubicSpline(np.arange(k), rng.standard_normal(k) * 0.5)(T(d) * rate), -1.3, 1.3) * amt
def _f(x, kind, f, order): return sosfilt(butter(order, np.clip(np.array(f) / (SR / 2), 1e-4, .98), kind, output='sos'), x)
def lp(x, f, o=2): return _f(x, 'low', f, o)
def hp(x, f, o=2): return _f(x, 'high', f, o)
def bp(x, a, b, o=2): return _f(x, 'band', [a, b], o)
def sweep(x, f, q=1.0, kind='bp'):
    """A state-variable filter whose frequency f (a number or an array) moves."""
    f = np.broadcast_to(np.asarray(f, float), x.shape)
    g = np.tan(np.pi * np.clip(f, 20, SR * .45) / SR); k = 1 / q
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2
    out = np.empty(len(x)); s1 = s2 = 0.0
    X, A1, A2, A3 = x.tolist(), a1.tolist(), a2.tolist(), a3.tolist()
    for i in range(len(X)):
        v3 = X[i] - s2; v1 = A1[i] * s1 + A2[i] * v3; v2 = s2 + A2[i] * s1 + A3[i] * v3
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2
        out[i] = k * v1 if kind == 'bp' else v2
    return out
def sat(x, drive=2.0): y = np.tanh(x * drive + .12 * drive) - np.tanh(.12 * drive); return hp(y, 18) / np.tanh(drive)
def norm(x, p=1.0): m = np.max(np.abs(x)); return x * (p / m) if m > 0 else x

class Mix:
    """A strip of tape: put(sound, at, gain, pan)."""
    def __init__(s, d): s.b = np.zeros((N(d), 2))
    def put(s, x, at=0.0, g=1.0, pan=0.0):
        i = N(at) if at > 0 else 0
        if x.ndim == 1: x = np.stack([x * np.sqrt((1 - pan) / 2), x * np.sqrt((1 + pan) / 2)], 1) * np.sqrt(2)
        n = min(len(x), len(s.b) - i)
        if n > 0: s.b[i:i + n] += x[:n] * g
        return s
    @property
    def mono(s): return s.b.mean(1)

# --- things that ring -----------------------------------------------------------------------
def modal(d, modes, contact=0.001, rough=0.35):
    """Something struck: modes [(hertz, decay s, loudness)], hit by a contact this long (hard = short)."""
    n = N(d); t = np.arange(n) / SR; ir = np.zeros(n)
    for f, tau, a in modes:
        if f < SR * .45: ir += a * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + r(0, 6.28))
    c = np.hanning(max(4, N(contact)) + 2)[1:-1]
    c = c * (1 + rough * rng.standard_normal(len(c)))
    return fftconvolve(ir, c / np.abs(c).sum())[:n] * ending(n)
def wood(f, d=.25, tau=.045, hard=.0012):
    return modal(d, [(f * k * r(.97, 1.03), tau / k ** .6, 1 / k ** .7) for k in (1, 1.59, 2.31, 2.9, 3.62, 4.7, 6.1)], hard)
def metal(f, d=.8, tau=.25, n=18, spread=7.0, hard=.0004):
    return modal(d, [(f * r(1, spread), tau * r(.3, 1), r(.3, 1)) for _ in range(n)] + [(f, tau, 1)], hard)
def bell(f, d=4.0, tau=2.2, hard=.0009):
    m = []
    for k, dec, a in ((.5, 1.5, .55), (1, 1, .8), (1.19, .8, .75), (1.5, .55, .4), (2, .7, 1), (2.51, .35, .4), (2.66, .32, .35),
                      (3.01, .3, .5), (4.02, .2, .4), (5.2, .13, .3), (6.5, .09, .24), (8.1, .05, .2)):
        b = r(.0006, .002)          # each partial is two, a hair apart: the slow beating of a cast bell
        m += [(f * k * (1 - b), tau * dec, a * .6), (f * k * (1 + b), tau * dec * .9, a * .5)]
    return modal(d, m, hard)
def thump(f, d=.35, tau=.08, drop=1.8, a=.002):
    t = T(d); fr = f * (1 + (drop - 1) * np.exp(-t / .018))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * hit_env(d, a, tau)
def grains(d, density, make, env=None):
    """Many small sounds at random moments (density a second, thinned by env)."""
    m = Mix(d + .3); t = 0
    while True:
        t += rng.exponential(1 / density)
        if t >= d: break
        e = 1 if env is None else float(env(t))
        if rng.random() < e: m.put(make(), t, r(.3, 1) * (.4 + .6 * e))
    return m.mono
def grit(lo=1500, hi=7000):
    f = r(lo, hi); return bp(noise(.02), f * .7, min(f * 1.4, 18000)) * hit_env(.02, .0004, r(.0015, .005))

# --- throats --------------------------------------------------------------------------------
VOWEL = {'a': (760, 1180, 2600, 3500), 'e': (480, 1850, 2550, 3500), 'i': (300, 2250, 2950, 3600), 'o': (480, 860, 2450, 3300),
         'u': (330, 760, 2300, 3300), 'uh': (620, 1200, 2450, 3400)}
def throat(f0, formants, tilt=1.1, jitter=.008, rough=0.0, rough_hz=None, breath=.15, top=9000, bw=1.0):
    """A voice: f0 (an array of hertz) through moving formants (a list of numbers or arrays).
    rough 0..1: the growl, the cords beating at half and third speed; breath: air in it."""
    n = len(f0); d = n / SR
    f0 = f0 * (1 + jitter * wander(d, 28) + jitter * .6 * wander(d, 90))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    F = [np.broadcast_to(np.asarray(f, float), (n,)) for f in formants]
    def mouth(f):
        g = np.zeros(n)
        for k, c in enumerate(F):
            w = bw * (60 + c * .07); g += (1 / (1 + .55 * k)) / np.sqrt(1 + ((f - c) / w) ** 2 * 1.6)
        return g
    out = np.zeros(n); k = 1
    while k * f0.min() < top and k < 160:
        f = f0 * k; live = f < top * 1.3
        out += np.sin(ph * k + r(0, .8)) * k ** -tilt * mouth(f) * live * (1 + .25 * wander(d, 12)); k += 1
    out = norm(out)
    if rough:
        w = rough_hz if rough_hz is not None else f0 / 2
        p = 2 * np.pi * np.cumsum(np.broadcast_to(w, (n,)) * (1 + .12 * wander(d, 35))) / SR
        am = .5 + .5 * np.sin(p) + .3 * np.sin(p * .667 + 1); out = out * (1 - rough + rough * np.clip(am, 0, 1.4) ** 1.5)
    if breath:
        w = noise(d); air = sum(sweep(w, c, 4 / bw) / (1 + .4 * i) for i, c in enumerate(F))
        out = out + norm(air) * breath * (1 if not rough else (.5 + .5 * np.abs(np.sin(ph / 2))))
    return norm(out)

# --- rooms ----------------------------------------------------------------------------------
def room(x, t60=1.0, wet=.25, pre=.012, bright=5000, dark=120, echoes=(), tail=None):
    """x (mono or stereo) in a space, in stereo; echoes [(s, loudness)] are walls across the street."""
    if x.ndim == 1: x = np.stack([x, x], 1)
    d = tail or t60 * 1.15; t = T(d); ir = np.zeros((N(d), 2))
    for ch in (0, 1):
        for lo, hi, k in ((dark, 500, 1.15), (500, 2000, 1.0), (2000, max(2500, bright), .55)):
            ir[:, ch] += bp(noise(d), lo, hi) * np.exp(-6.9 * t / (t60 * k))
        ir[:, ch] *= np.clip(t / .008, 0, 1)
        for _ in range(7): ir[N(r(.004, .045)), ch] += r(-1, 1) * .9
    ir /= np.sqrt((ir ** 2).sum(0)).mean()
    out = np.zeros((len(x) + N(pre) + len(ir), 2)); out[:len(x)] += x
    for ch in (0, 1):
        w = fftconvolve(x[:, ch], ir[:, ch]); out[N(pre):N(pre) + len(w), ch] += w * wet
        for at, g in echoes:
            e = lp(x[:, ch], 1800) * g; i = N(at * (1 + .03 * ch)); m = min(len(e), len(out) - i); out[i:i + m, ch] += e[:m]
    return out
