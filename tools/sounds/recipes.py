# How each sound is made. @sound(name, level, takes, vary): level = its loudness in the game (dB, louder is nearer 0),
# takes = how many different versions, vary = how far the game may nudge its pitch. The moments inside a sound
# (the crate landing at 0.8 s, the bolt at 0.07 s) match the scenes that play it: keep them.
import numpy as np
from dsp import *
import dsp

RECIPES = {}
def sound(name, level, takes=1, vary=.04, stereo=False, kbps=None):
    def add(fn): RECIPES[name] = dict(fn=fn, level=level, takes=takes, vary=vary, kbps=kbps, stereo=stereo); return fn
    return add
STREET = dict(t60=.9, wet=.16, bright=3500, echoes=((.11, .06), (.19, .035)))
NEAR = dict(t60=.28, wet=.12, bright=4500)
def body(x, **k): return room(x, **{**NEAR, **k})
def cloth(d, a=.03, tau=.08, lo=900, hi=5000):
    x = bp(noise(d), lo, hi) * hit_env(d, a, tau); return x * (.55 + .45 * np.abs(wander(d, 45)))
def dirt(d, density, tau, lo=1200, hi=6500): return grains(d, density, lambda: grit(lo, hi), lambda t: np.exp(-t / tau))
def whoosh(d, f, peak=.45, q=1.4):
    t = T(d) / d; e = np.where(t < peak, (t / peak) ** 2.2, np.exp(-(t - peak) / .14)); return sweep(noise(d), f, q) * e

# --- the table: buttons, dice, cards ----------------------------------------------------------
@sound('ui-tap', -29, 3)
def _(): return Mix(.12).put(wood(r(1150, 1350), .1, .014, .0008)).put(bp(noise(.02), 2500, 8000) * hit_env(.02, .0005, .003), 0, .3).mono
@sound('skill-launch', -25, 2)
def _():
    m = Mix(.6).put(whoosh(.32, curve(.32, (0, 500), (.2, 2600), (.32, 1500))), 0, 1.1)
    m.put(metal(1900, .5, .14, 10, 3), .13, .10); return body(m.put(thump(120, .2, .05), .13, .5).mono)
def die(hard=1.0):
    """Plastic on wood: a click, not a note (designer, 2026-12-24: the first ones rang like a vibraphone). So noise, gone
    in a couple of milliseconds, its colour different at every knock, and nothing that holds a pitch."""
    f = r(2200, 4200); m = Mix(.04).put(bp(noise(.03), f * .6, min(f * 2.6, 15000), 1) * hit_env(.03, .0001, r(.0009, .0017)), 0, 1.5 * hard)
    m.put(bp(noise(.03), 900, 2600, 1) * hit_env(.03, .0002, r(.0018, .003)), .0002, .9)                     # the body of the die
    return m.put(bp(noise(.03), 5000, 14000, 1) * hit_env(.03, .0001, .0006), r(.0008, .0025), .7 * hard).mono  # its edge, a hair later
def knock(): return bp(noise(.06), 160, 750, 1) * hit_env(.06, .0005, r(.004, .007))                           # the table under it: a dull tap
def table(): return Mix(.16).put(wood(r(190, 250), .15, .03, .002), 0, 1).mono
@sound('dice-roll', -25, 4, .05)
def _():
    m = Mix(1.15)
    for _i in range(3):             # three dice: thrown, bouncing closer together, then rattling to rest
        t, gap, g = _i * r(.01, .03), r(.13, .19), 1.0
        while gap > .018 and t < .95:
            p = r(-.4, .4); m.put(die(g ** .5), t, g * r(.6, 1), p).put(knock(), t, g * r(.45, .8), p)
            if rng_().random() < .45: m.put(die(), t + r(.008, .03), g * .5, -p)   # (one die against another)
            t += gap * r(.8, 1.15); gap *= r(.68, .82); g *= r(.7, .84)
    return body(m.mono, t60=.12, wet=.05)
def rng_(): return dsp.rng
@sound('dice-slot', -28, 3)
def _(): return body(Mix(.14).put(die(), 0, 1).put(knock(), .0005, .9).put(die(.6), r(.028, .04), .32).put(knock(), .034, .2).mono, t60=.1, wet=.04)   # set down: click, and its settling
@sound('card', -27, 3)
def _():
    d = .3; e = curve(d, (0, 0), (.05, .7), (.12, .25), (.17, 1), (.2, .3), (d, 0))
    x = sweep(noise(d), curve(d, (0, 1800), (.14, 4200), (d, 2600)), .8) * e * (.6 + .4 * np.abs(wander(d, 70)))
    return body(Mix(.36).put(x).put(bp(noise(.02), 1200, 6000) * hit_env(.02, .0006, .004), .165, .9).put(table(), .167, .25).mono, t60=.18, wet=.08)
def ring(f): return modal(.9, [(f, .32, 1), (f * 1.004, .3, .7), (f * 2.13, .17, .8), (f * 2.74, .12, .5), (f * 3.9, .07, .5), (f * 5.2, .03, .4)], .0003)
@sound('coin', -25, 3, .03)
def _():
    f = r(2350, 2700); m = Mix(1.1).put(ring(f), 0, .8).put(ring(f * 1.12), .075, 1)
    for t, g in ((.2, .4), (.29, .28), (.345, .18), (.38, .11)): m.put(ring(f * r(.98, 1.02)), t, g).put(wood(420, .1, .02), t, g * .5)
    return body(m.mono, t60=.35)
def music_box(f, d=1.8, tau=.55): return modal(d, [(f, tau, 1), (f * 1.002, tau, .4), (f * 2.76, tau * .28, .35), (f * 5.4, tau * .1, .25), (f * 8.9, tau * .04, .15)], .0006)
@sound('found', -23, 1, .01, True)
def _():                             # a lid lifts, and something in it catches the light
    m = Mix(2).put(cloth(.2, .02, .05), 0, .25).put(wood(280, .2, .04), .02, .35)
    for k, f in enumerate((587.3, 880, 1174.7)): m.put(music_box(f), .06 + k * .085, .5, -.3 + .3 * k)
    return room(m.b, 1.3, .22)
@sound('evidence', -21, 1, .01, True)
def _():                             # a low string under a cold, sour chime: this means something
    d = 2.6; m = Mix(3); t = T(d)
    for f, p in ((146.8, -.3), (155.6, .3), (73.4, 0)):
        s = sum(np.sin(2 * np.pi * f * k * t * (1 + .0004 * k) + r(0, 6)) / k ** 1.5 for k in range(1, 12)) * (1 + .15 * wander(d, 6))
        m.put(lp(s, 1400) * curve(d, (0, 0), (.25, 1), (.9, .6), (d, 0)), 0, .2, p)
    m.put(music_box(1174.7, 2.4, .9), .02, .5, -.2).put(music_box(1244.5, 2.4, .8), .2, .34, .25).put(thump(58, .8, .25), 0, .9)
    return room(m.b, 2.2, .3, bright=3500)
def bubble(): f = r(380, 1100); d = r(.03, .08); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * (T(d) / d) ** 2)) / SR) * np.sin(np.pi * T(d) / d) ** 1.5
@sound('craft', -24, 2, .03)
def _():
    m = Mix(1.3).put(ring(1720), 0, .3).put(ring(2230), .09, .16).put(grains(.9, 26, bubble, lambda t: np.sin(np.pi * min(1, t / .9)) ** .6), .1, .55)
    m.put(bp(noise(.9), 3500, 9000) * curve(.9, (0, 0), (.35, .5), (.9, 0)), .15, .16); return body(m.mono, t60=.5, wet=.16)
@sound('heal', -24, 1, .02, True)
def _():
    d = 1.5; m = Mix(1.8); t = T(d)
    for f, p, w in ((261.6, -.4, 0), (392, .3, .08), (523.3, 0, .16), (659.3, .4, .24)):
        s = sum(np.sin(2 * np.pi * f * k * (1 + b) * t + r(0, 6)) / k ** 2.2 for k in (1, 2, 3, 4) for b in (0, .003)); m.put(s * curve(d, (0, 0), (.3, 1), (.7, .6), (d, 0)), w, .16, p)
    m.put(bp(noise(1.2), 500, 2200) * curve(1.2, (0, 0), (.35, 1), (1.2, 0)), 0, .13); return room(m.b, 1.6, .3, bright=4000)
@sound('win', -18, 1, 0, True)
def _():                             # dawn: slow brass and a bell, opening from minor into major
    m = Mix(5.2)
    def horn(f, d): 
        e = curve(d, (0, 0), (.14, 1), (d * .55, .75), (d, 0)); v = 1 + .003 * np.sin(2 * np.pi * 4.6 * T(d)) * np.clip(T(d) - .4, 0, 1); ph = 2 * np.pi * np.cumsum(f * v) / SR
        return sum(np.sin(k * ph + r(0, .4)) / k * e ** (1 + k * .22) * np.exp(-f * k / 2600) for k in range(1, 18))
    for at, d, fs in ((0, 1.3, (146.8, 220, 293.7, 349.2)), (.95, 1.3, (174.6, 261.6, 349.2, 440)), (1.9, 3.2, (146.8, 220, 293.7, 370, 587.3))):
        for k, f in enumerate(fs): m.put(horn(f, d), at + k * .012, .17, -.5 + k * .27)
    m.put(bell(587.3, 3.2, 1.3), 1.92, .22).put(thump(73, .9, .3), 1.9, .5).put(thump(65, .5, .2), 0, .3); return room(m.b, 2.4, .26)
@sound('lose', -18, 1, 0, True)
def _():                             # strings sliding down off a wrong chord, and the last bell
    d = 4.2; m = Mix(5)
    for f, p in ((110, -.4), (116.5, .4), (164.8, -.15), (233.1, .2), (55, 0)):
        fr = f * curve(d, (0, 1), (1.6, .985), (d, .84)) * (1 + .004 * wander(d, 5)); ph = 2 * np.pi * np.cumsum(fr) / SR
        m.put(lp(sum(np.sin(k * ph + r(0, 6)) / k for k in range(1, 16)), 1100) * curve(d, (0, 0), (.35, 1), (1.8, .7), (d, 0)), 0, .17, p)
    m.put(bell(98, 4.5, 2.2), 0, .55).put(thump(41, 1.6, .5), 0, .8); return room(m.b, 2.8, .32, bright=3000)

# --- investigators ----------------------------------------------------------------------------
@sound('footstep', -39, 6, .06)
def _():                             # a boot on a gritty street: heel, roll, toe
    g = r(.055, .085); m = Mix(.34).put(thump(r(82, 100), .14, .022, 1.5), 0, .75).put(lp(noise(.09), r(480, 750)) * hit_env(.09, .001, .016), 0, 1.5)
    m.put(dirt(.1, 260, .035), .004, .35).put(lp(noise(.08), 900) * hit_env(.08, .003, .014), g, .7).put(dirt(.12, 320, .04), g - .01, .3); return body(m.mono, t60=.3, wet=.10)
@sound('splash', -22, 3)
def _():
    m = Mix(.95).put(sweep(noise(.4), curve(.4, (0, 1500), (.4, 380)), .8, 'lp') * hit_env(.4, .012, .07), 0, 1.1).put(thump(95, .2, .04), 0, .5)
    m.put(bp(noise(.6), 1600, 7500) * hit_env(.6, .03, .11) * (.4 + .6 * np.abs(wander(.6, 60))), .02, .5).put(grains(.7, 42, bubble, lambda t: np.exp(-t / .28)), .06, .33); return body(m.mono, t60=.4)
@sound('spark', -23, 3)
def _():
    m = Mix(.6)
    for t in (0, .05, .13, .13 + r(.04, .1)): m.put(hp(noise(.03), 1800) * hit_env(.03, .0002, r(.002, .006)), t, r(.7, 1.3))
    t = T(.36); buzz = np.sign(np.sin(2 * np.pi * 60 * t)) * np.abs(np.sin(2 * np.pi * 120 * t)) ** 6
    return body(m.put(bp(buzz + noise(.36) * np.abs(buzz), 300, 7000) * hit_env(.36, .002, .08) * (np.abs(wander(.36, 50)) > .25), 0, .8).mono, t60=.35)
@sound('rustle', -26, 3, .06)
def _():
    m = Mix(.5)
    for t in (0, .08, .17): m.put(cloth(.16, .018, .035, 1300, 7500), t, r(.6, 1))
    return body(m.put(grains(.34, 130, lambda: grit(2500, 9000)), 0, .35).mono, t60=.2, wet=.07)
def murmur(d, base, syll=.17, vowels='a o e uh i u'.split(), **k):
    """Speech with no words in it: a pitch that rises and falls, vowels running into each other."""
    pts, lev, forms, t = [(0, base)], [(0, 0)], [(0, 'uh')], .03
    while t < d - .12:
        s = syll * r(.7, 1.5); f = base * r(.86, 1.22) * (1 - .12 * t / d); pts.append((t + s * .4, f)); lev += [(t + s * .3, r(.55, 1)), (t + s * .92, r(.03, .22))]
        forms.append((t + s * .4, vowels[int(rng_().integers(len(vowels)))])); t += s * (1 if rng_().random() < .82 else 1.9)
    pts.append((d, base * .85)); lev.append((d, 0)); F = [curve(d, *[(a, VOWEL[v][k_]) for a, v in forms]) if len(forms) > 1 else VOWEL['uh'][k_] for k_ in range(4)]
    return throat(curve(d, *pts), F, tilt=1.0, jitter=.012, breath=.2, top=6500, **k) * np.clip(curve(d, *sorted(lev)), 0, 1)
def small_speaker(x, lo=420, hi=2900, drive=4): return bp(sat(bp(x, lo, hi, 4), drive), lo, hi, 2)
@sound('walkie', -24, 2, .02)
def _():
    d = .78; m = Mix(1.0); st = noise(.95) * (.6 + .4 * np.abs(wander(.95, 30))) * curve(.95, (0, 1), (.08, .9), (.14, .3), (.72, .3), (.8, 1), (.88, .9), (.95, 0))
    m.put(murmur(.62, r(105, 135)), .13, .9).put(st, 0, .5); x = small_speaker(m.mono)
    return Mix(1.0).put(x).put(wood(2200, .05, .005), 0, .5).put(wood(1800, .05, .006), .86, .6).mono
@sound('hide', -23, 2)
def _(): return body(Mix(.7).put(cloth(.28, .06, .06, 700, 4200), 0, .7).put(wood(120, .4, .06, .004), .2, 1).put(thump(72, .25, .05), .2, .9).put(metal(900, .2, .03, 8, 4), .215, .12).mono, t60=.3)
@sound('swing', -23, 4, .07)
def _(): return whoosh(.34, curve(.34, (0, 280), (.13, r(1200, 1700)), (.34, 380)), .36, 1.7) + .35 * whoosh(.34, curve(.34, (0, 900), (.13, 3800), (.34, 1200)), .36, 1.2)
@sound('stab', -22, 3)
def _(): return body(Mix(.4).put(whoosh(.13, curve(.13, (0, 1400), (.09, 5200), (.13, 3000)), .7, 2), 0, .8).put(metal(3300, .35, .1, 10, 2.6), .05, .07).put(lp(noise(.12), 1300) * hit_env(.12, .002, .02), .085, 1.3).put(squelch(.16), .09, .5).mono)
def squelch(d): return grains(d, 90, lambda: sweep(noise(.03), curve(.03, (0, r(500, 1400)), (.03, r(1500, 2800))), 4) * np.hanning(N(.03)), lambda t: np.exp(-t / (d * .4)))
def gun(big=1.0):
    d = .9; crack = hp(noise(.05), 700) * hit_env(.05, .00008, .0035); blast = sweep(noise(d), curve(d, (0, 7000), (.05, 1900), (.25, 520), (d, 160)), .7, 'lp') * hit_env(d, .0004, .055)
    x = sat(Mix(d).put(crack, 0, 2.6).put(blast, 0, 3.0).put(thump(52 / big ** .4, .5, .085, 3.2, .0006), 0, 1.5 * big).mono, 2.4)
    return Mix(1.1).put(x).put(metal(1700, .2, .03, 12, 4), .06, .07).put(wood(900, .1, .01), .095, .1).mono
@sound('shot', -13, 3)
def _(): return room(gun(), t60=1.5, wet=.34, bright=3800, echoes=((.13, .20), (.24, .12), (.41, .07)))
@sound('far-shot', -20, 3, .06)
def _(): return far(gun(), ((.17, .7), (.33, .42), (.52, .26)))
def far(x, echoes=(), t60=2.0, f=1100, wet=.9):
    y = room(lp(x, f), t60=t60, wet=wet, pre=.03, bright=1500, echoes=echoes); return y
@sound('throw', -25, 3, .07)
def _(): return Mix(.5).put(cloth(.16, .04, .03), 0, .45).put(whoosh(.36, curve(.36, (0, 450), (.16, 1000), (.36, 300)), .42, 1.3), .03, 1).mono
@sound('cast', -21, 2, .02, True)
def _():                             # whispers drawn inward, then let go in a cold hum
    d = 1.5; m = Mix(1.7)
    for p in (-.6, .6): m.put(whisper(.8), r(0, .1), .4, p)
    for f, p in ((220, -.3), (233.1, .3), (329.6, 0), (466.2, .5)):
        a = np.sin(2 * np.pi * f * T(d) + 1.6 * np.sin(2 * np.pi * f * 1.414 * T(d)) * curve(d, (0, 0), (.3, 1), (d, .1))); m.put(a * curve(d, (0, 0), (.22, .8), (.32, 1), (d, 0)), 0, .13, p)
    m.put(sweep(noise(.5), curve(.5, (0, 300), (.27, 3200), (.5, 900)), 1.5) * curve(.5, (0, 0), (.27, 1), (.5, 0)), 0, .8).put(thump(64, .7, .2), .27, .7); return room(m.b, 1.8, .35)
def whisper(d):
    e = np.zeros(N(d)); t = 0; w = noise(d); vs = list(VOWEL.values()); pts = []
    while t < d: s = r(.09, .2); i, j = N(t), min(len(e), N(t + s)); e[i:j] = np.sin(np.pi * np.linspace(0, 1, j - i)) ** .7 * r(.4, 1); pts.append((t + s / 2, vs[int(rng_().integers(6))])); t += s
    return sum(sweep(w, curve(d, *[(a, v[k]) for a, v in pts]), 6) * (1, .8, .5)[k] for k in range(3)) * e + bp(w, 4500, 8000) * e ** 3 * .25
@sound('use', -26, 3)
def _(): return body(Mix(.4).put(cloth(.14, .015, .03), 0, .6).put(wood(r(520, 640), .15, .02), .055, .55).put(metal(2100, .25, .05, 8, 3), .06, .10).mono)
@sound('reload', -22, 2)
def _():
    m = Mix(.55)
    def clack(f, g, t): m.put(metal(f, .25, .035, 16, 6), t, .33 * g).put(wood(f * .32, .12, .014, .0006), t, .8 * g).put(bp(noise(.03), 1500, 8000) * hit_env(.03, .0003, .004), t, .9 * g)
    clack(1500, .7, 0); m.put(bp(noise(.1), 1800, 6000) * hit_env(.1, .03, .02) * (.4 + .6 * np.abs(wander(.1, 160))), .03, .4); clack(1050, 1, .12); clack(1900, .3, .15); return body(m.mono)

# --- blows ------------------------------------------------------------------------------------
def punch(f=85, wet=.5, crunch=0):
    m = Mix(.6).put(thump(f, .35, .055, 2.2), 0, 1.3).put(lp(noise(.2), 1500) * hit_env(.2, .0008, .022), 0, 2.2).put(bp(noise(.04), 1500, 5000) * hit_env(.04, .0003, .005), 0, .9).put(squelch(.22), .012, wet)
    if crunch: m.put(grains(.13, 150, lambda: wood(r(700, 2100), .05, .006, .0005), lambda t: np.exp(-t / .05)), .004, crunch)
    return sat(m.mono, 1.8)
@sound('hit', -17, 4, .06)
def _(): return body(punch(r(78, 95), .5, .25), t60=.45)
@sound('hit-weak', -16, 3, .03)
def _():                             # the same blow, and something in it sears
    m = Mix(1.4).put(punch(74, .6, .6)).put(metal(1244, 1.2, .42, 9, 3.2), .004, .17).put(bell(1244.5, 1.1, .5), .004, .14)
    m.put(hp(noise(.7), 3000) * hit_env(.7, .02, .16) * (.5 + .5 * np.abs(wander(.7, 80))), .03, .3); return room(m.mono, .9, .2)
@sound('blocked', -20, 3, .05)
def _(): return body(Mix(.75).put(metal(r(520, 640), .7, .13, 24, 9), 0, .4).put(thump(130, .2, .035), 0, .7).put(lp(noise(.08), 3000) * hit_env(.08, .0004, .01), 0, 1).mono, t60=.6, wet=.18)
@sound('hurt', -17, 4, .05)
def _():                             # the blow, and the breath it knocks out of you
    d = .34; f = r(125, 165); v = throat(curve(d, (0, f * 1.35), (.06, f * 1.5), (d, f * .8)), VOWEL['uh'], tilt=1.0, rough=.35, breath=.7, jitter=.02) * curve(d, (0, 0), (.03, 1), (.13, .6), (d, 0))
    return body(Mix(.75).put(punch(72, .3, .2), 0, 1).put(v, .045, .42).mono, t60=.4)
@sound('injury', -20, 2, .02, True)
def _():                             # a crack of bone; a high ringing that will not settle
    m = Mix(1.7).put(grains(.09, 260, lambda: wood(r(500, 1900), .06, .009, .0004), lambda t: np.exp(-t / .035)), 0, 1.2).put(squelch(.3), .02, .5).put(thump(60, .6, .16), 0, 1); d = 1.5
    for f, p in ((233, -.5), (247, .5), (349, .1)): m.put(lp(bowed(f, d), 1700) * curve(d, (0, 0), (.09, 1), (.5, .5), (d, 0)), .03, .16, p)
    return room(m.b, 1.3, .25)
def bowed(f, d): ph = 2 * np.pi * np.cumsum(f * (1 + .005 * wander(d, 11))) / SR; return sum(np.sin(k * ph + r(0, 6)) / k for k in range(1, 20)) * (1 + .35 * wander(d, 24))
@sound('death', -16, 2, .02, True)
def _():
    d = 1.1; m = Mix(3); v = throat(curve(d, (0, 190), (.12, 215), (.5, 150), (d, 82)), [curve(d, (0, a), (d, b)) for a, b in zip(VOWEL['a'], VOWEL['uh'])], rough=.5, breath=.6, jitter=.03) * curve(d, (0, 0), (.05, 1), (.4, .6), (d, 0))
    m.put(punch(62, .8, .5), 0, .9).put(v, .06, .5).put(punch(55, 0), .95, .6).put(cloth(.3, .02, .07), .97, .4)
    for f, p in ((55, 0), (58.3, .4), (82.4, -.4)): m.put(lp(bowed(f, 2.6), 500) * curve(2.6, (0, 0), (.3, 1), (2.6, 0)), 0, .22, p)
    return room(m.b, 1.9, .26, bright=3000)

# --- monsters ---------------------------------------------------------------------------------
def beast(d, f0, forms, rough=.8, breath=.55, drive=2.6, low=.6, **k):
    """A big throat: two voices rubbing against each other, and one an octave under."""
    a = throat(f0, forms, tilt=.75, jitter=.03, rough=rough, breath=breath, **k); b = throat(f0 * 1.063, [np.asarray(f) * .93 for f in forms], tilt=.8, jitter=.04, rough=rough, rough_hz=f0 * .37, breath=breath, **k)
    c = throat(f0 * .5, [np.asarray(f) * .72 for f in forms], tilt=.9, jitter=.03, rough=.4, breath=.2, **k); return sat(a + .7 * b + low * c, drive)
@sound('monster-step', -35, 4, .06)
def _(): return room(Mix(.7).put(thump(r(42, 50), .5, .085, 1.9), 0, 1.5).put(lp(noise(.25), 420) * hit_env(.25, .003, .035), 0, 1.8).put(dirt(.28, 300, .07, 900, 4500), .008, .5).put(lp(noise(.12), 700) * hit_env(.12, .004, .02), .085, .5).mono, .6, .16, bright=2500)
@sound('monster-attack', -14, 4, .05)
def _():                             # a snarl with a lunge under it
    d = .85; f = r(78, 98); F = [curve(d, (0, .75 * a), (.2, 1.15 * a), (d, .7 * a)) for a in (560, 1250, 2500, 3500)]
    v = beast(d, curve(d, (0, f * .8), (.16, f * 1.45), (.4, f * 1.2), (d, f * .65)), F, .85, .7) * curve(d, (0, 0), (.05, .7), (.17, 1), (.42, .65), (d, 0))
    return room(Mix(1).put(v).put(whoosh(.4, curve(.4, (0, 200), (.2, 900), (.4, 250)), .5), .06, .9).mono, .8, .18, bright=3800)
@sound('monster-roar', -12, 3, .03, True)
def _():
    d = 2.2; f = r(62, 74); F = [curve(d, (0, .6 * a), (.35, 1.1 * a), (1.2, 1.2 * a), (d, .6 * a)) for a in (520, 1080, 2300, 3300)]
    v = beast(d, curve(d, (0, f * .8), (.3, f * 1.55), (1.1, f * 1.4), (d, f * .7)), F, .8, .75, 3.0, .9) * curve(d, (0, 0), (.12, .6), (.38, 1), (1.25, .8), (d, 0))
    return room(Mix(2.3).put(v).put(lp(noise(d), 130) * curve(d, (0, 0), (.4, 1), (d, 0)), 0, 1.0).mono, 1.8, .3, bright=3200, echoes=((.17, .16), (.33, .09)))
@sound('monster-howl', -15, 3, .03, True)
def _():                             # up, held, breaking and falling; and a second, further off, that answers wrong
    def howl(d, top, breath):
        f = curve(d, (0, top * .46), (.45, top * .93), (.75, top), (d * .62, top * .97), (d * .85, top * .74), (d, top * .5)) * (1 + .010 * np.sin(2 * np.pi * 5.1 * T(d)) * np.clip(T(d) - .8, 0, 1)); f *= 1 + .012 * wander(d, 4)
        F = [curve(d, (0, 340), (.6, 620), (d * .6, 660), (d, 380)), curve(d, (0, 760), (.6, 1100), (d, 800)), 2400, 3400]
        return throat(f, F, tilt=1.15, jitter=.006, rough=.14, breath=breath, bw=1.4) * curve(d, (0, 0), (.3, .7), (.8, 1), (d * .65, .85), (d, 0))
    top = r(500, 570); m = Mix(3.8).put(howl(2.7, top, .10), 0, .9).put(lp(howl(2.4, top * 1.09, .14), 1500), .75, .3, .6).put(lp(howl(2.7, top * .5, .2), 1200), .02, .22, -.4)
    return room(m.b, 2.8, .34, bright=3000, pre=.03, echoes=((.29, .13), (.47, .08)))
@sound('monster-appears', -13, 1, .01, True)
def _():
    d = 3.4; m = Mix(4); m.put(sat(thump(36, 2.4, .7, 2.6), 2), 0, 1.5).put(lp(noise(1.2), 300) * hit_env(1.2, .004, .28), 0, 2.2).put(metal(140, 3, 1.1, 40, 14, .002), 0, .35)
    for f, p in ((155.6, -.7), (164.8, .7), (220, -.3), (233.1, .3), (311, 0)): m.put(lp(bowed(f, d), 2300) * curve(d, (0, 0), (.35, .25), (1.1, 1), (1.6, .6), (d, 0)), .1, .13, p)
    b = 1.7; m.put(beast(b, curve(b, (0, 40), (.7, 52), (b, 36)), (380, 800, 2100, 3000), .9, .8) * curve(b, (0, 0), (.6, 1), (b, 0)), .7, .5); return room(m.b, 2.8, .3, bright=3500)
@sound('monster-defeated', -14, 1, .01, True)
def _():                             # the roar comes apart into breath and ash
    d = 2.4; m = Mix(3.8); F = [curve(d, (0, 1.15 * a), (d, .55 * a)) for a in (620, 1300, 2500, 3400)]
    m.put(beast(d, curve(d, (0, 150), (.25, 175), (1, 100), (d, 38)), F, .8, .8) * curve(d, (0, 0), (.06, 1), (.8, .7), (d, 0)), 0, .85).put(punch(50, .4, .6), .02, .7)
    m.put(grains(2.4, 170, lambda: grit(1800, 8000), lambda t: np.sin(np.pi * t / 2.4)), .9, .35).put(sweep(noise(2.3), curve(2.3, (0, 1600), (2.3, 200)), .9) * curve(2.3, (0, 0), (.6, 1), (2.3, 0)), .8, .6).put(thump(40, 1.5, .4), 1.9, .9); return room(m.b, 2.4, .3)
@sound('swarm', -20, 2, .04, True)
def _():
    d = 1.5; m = Mix(1.6)
    for _i in range(26):
        f = r(165, 330) * (1 + .10 * wander(d, 3) + .02 * wander(d, 20)); ph = 2 * np.pi * np.cumsum(f) / SR; m.put(sum(np.sin(k * ph + r(0, 6)) / k ** .7 for k in range(1, 15)) * np.clip(.5 + wander(d, 3.5), 0, 1.4) * r(.3, 1), 0, .05, r(-.9, .9))
    m.b *= curve(d, (0, 0), (.3, 1), (.9, .8), (d, 0))[:, None].repeat(2, 1) if len(m.b) == N(d) else np.pad(curve(d, (0, 0), (.3, 1), (.9, .8), (d, 0)), (0, len(m.b) - N(d)))[:, None]
    return room(m.b, .7, .15, bright=6000)

# --- the world --------------------------------------------------------------------------------
@sound('door-bash', -14, 3, .05)
def _():
    m = Mix(1).put(wood(r(88, 105), .6, .10, .004), 0, 1.6).put(thump(58, .4, .08, 2), 0, 1.5).put(lp(noise(.2), 1400) * hit_env(.2, .0008, .025), 0, 1.8)
    m.put(grains(.26, 120, lambda: wood(r(500, 1900), .09, .014, .0005), lambda t: np.exp(-t / .07)), .008, .8).put(metal(1400, .4, .06, 14, 4), .045, .14).put(metal(1200, .4, .05, 14, 4), .12, .07); return room(sat(m.mono, 1.5), .8, .2)
@sound('blocked-door', -20, 2)
def _():
    m = Mix(.7)
    for t, g in ((0, 1), (.09, .85)): m.put(wood(r(125, 140), .3, .05, .004), t, g).put(thump(80, .2, .04), t, g * .8).put(metal(1700, .2, .03, 12, 4), t + .012, g * .15)
    return body(m.mono, t60=.5)
@sound('trap', -16, 2)
def _(): return body(Mix(1).put(metal(780, .9, .17, 26, 9, .0002), 0, .7).put(thump(95, .25, .05), .004, .9).put(hp(noise(.04), 1500) * hit_env(.04, .0001, .005), 0, 1.6).put(modal(.7, [(f, .2, 1 / k) for k, f in enumerate((410, 463, 830, 1240), 1)], .001) * (1 + .7 * np.sin(2 * np.pi * 31 * T(.7))), .02, .3).mono, t60=.7, wet=.18)
@sound('crate-drop', -16, 2)
def _():                             # falling air, then the landing at 0.8 s
    m = Mix(1.9).put(sweep(noise(.8), curve(.8, (0, 900), (.8, 260)), 1.6) * curve(.8, (0, 0), (.7, 1), (.8, .3)), 0, .5).put(wood(95, .6, .09, .004), .8, 1.7).put(thump(48, .6, .11, 2), .8, 1.7).put(lp(noise(.2), 900) * hit_env(.2, .001, .03), .8, 1.8)
    m.put(grains(.4, 80, lambda: wood(r(350, 1300), .1, .02), lambda t: np.exp(-t / .11)), .81, .8).put(wood(130, .4, .06, .003), 1.02, .6).put(dirt(.5, 160, .16), .82, .5); return room(m.mono, .9, .18)
@sound('thunderclap', -11, 2, .04, True)
def _():                             # close by: it tears, cracks, and rolls away over the hills
    m = Mix(4.2).put(grains(.22, 150, lambda: hp(noise(.02), 1800) * hit_env(.02, .0002, .004), lambda t: .3 + 3 * t), 0, .7).put(noise(.12) * hit_env(.12, .0005, .03), .16, 2.2).put(thump(46, 1.2, .3, 2.2), .17, 1.8)
    for t, g, p in ((.3, 1, -.3), (.75, .7, .35), (1.3, .5, -.1), (1.95, .35, .3)): m.put(lp(noise(1.9), r(130, 260)) * hit_env(1.9, .08, .5) * (.6 + .4 * np.abs(wander(1.9, 9))), t, g * 3.2, p)
    return room(m.b, 2.4, .3, bright=2200)
@sound('gale', -20, 2, .05, True)
def _():                             # a gust getting up, through trees and wires
    d = 3.4; m = Mix(d + .4); e = curve(d, (0, 0), (1.1, 1), (1.9, .7), (2.4, .85), (d, 0))
    m.put(sweep(noise(d), curve(d, (0, 260), (1.1, 720), (1.9, 460), (2.4, 640), (d, 240)), 1.3) * e, 0, 1.1, -.2).put(sweep(noise(d), curve(d, (0, 700), (1.2, 1750), (2, 1100), (2.5, 1500), (d, 600)), 9) * e ** 2, .1, .5, .35)
    m.put(bp(noise(d), 2600, 8000) * e ** 2 * (.5 + .5 * np.abs(wander(d, 24))), 0, .2, .1); return room(m.b, 1.2, .18)
@sound('breaker', -20, 3)
def _():                             # a street's lights going out: a heavy switch, and the hum dying
    d = .6; t = T(d); hum = sum(np.sin(2 * np.pi * np.cumsum(curve(d, (0, 100 * k), (d, 58 * k))) / SR) / k for k in (1, 2, 3, 5)) * hit_env(d, .002, .13)
    return room(Mix(.8).put(metal(r(620, 760), .3, .04, 14, 6, .0004), 0, .8).put(wood(150, .2, .03, .002), 0, 1).put(thump(70, .3, .06), .004, 1).put(hum, .01, .4).mono, .9, .2)
@sound('smash', -17, 2)
def _():                             # a jar on a hard floor: the crack, then its pieces skating off
    m = Mix(1.2).put(hp(noise(.05), 2500) * hit_env(.05, .0002, .009), 0, 1.4).put(metal(r(2300, 2700), .5, .05, 26, 4.5, .0002), 0, .8).put(thump(190, .1, .02), 0, .5)
    m.put(grains(.75, 55, lambda: metal(r(3200, 6800), .2, r(.02, .06), 5, 2.0, .0002), lambda t: np.exp(-t / .17)), .012, .55); return body(m.mono, t60=.45, wet=.16)
@sound('timber', -16, 2)
def _():                             # a beam: it cracks, and comes down in three
    m = Mix(1.4).put(grains(.12, 130, lambda: wood(r(700, 1900), .08, .012, .0004)), 0, 1).put(hp(noise(.03), 1200) * hit_env(.03, .0002, .006), .01, 1)
    for t, g in ((.08, 1), (.23, .75), (.36, .5)): m.put(wood(r(95, 130), .5, .08, .004), t, g * 1.5).put(thump(r(50, 62), .4, .08), t, g * 1.4).put(lp(noise(.16), 900) * hit_env(.16, .001, .03), t, g * 1.4)
    return room(m.put(dirt(.6, 150, .2), .14, .45).mono, .7, .16)
def engine(d, rpm, load, rough=.2):
    """Four cylinders firing: each a thump down a pipe, uneven when it is old."""
    m = np.zeros(N(d)); t = 0.0; k = 0; uneven = (1, .82, .95, .7)
    while t < d - .01:
        i = N(t); hz = float(np.interp(t, T(d), rpm)) / 30; g = float(np.interp(t, T(d), load)) * uneven[k % 4] * r(1 - rough, 1 + rough); m[min(i, len(m) - 1)] += g; t += 1 / hz * r(1 - rough * .1, 1 + rough * .1); k += 1
    pipe = modal(.12, [(62, .03, 1), (118, .025, .9), (205, .015, .7), (390, .010, .4), (760, .006, .25)], .002); air = lp(noise(.05), 1600) * hit_env(.05, .001, .009)
    from scipy.signal import fftconvolve as c; return sat(c(m, norm(pipe))[:N(d)] + c(m, norm(air))[:N(d)] * .4, 1.6)
@sound('truck', -18, 1, .02)
def _():                             # the starter grinds, it catches, it settles
    d = 2.1; st = T(.45); crank = bp(np.sign(np.sin(2 * np.pi * (170 + 25 * np.sin(2 * np.pi * 9 * st)) * st)) + noise(.45), 250, 2600) * (.55 + .45 * np.sin(2 * np.pi * 9 * st)) * curve(.45, (0, 0), (.03, 1), (.4, 1), (.45, 0))
    e = engine(d - .38, curve(d - .38, (0, 500), (.35, 2100), (.9, 1150), (d - .38, 850)), curve(d - .38, (0, .5), (.3, 1.2), (.9, .7), (1.3, .6), (d - .38, 0))); return room(Mix(d).put(crank, 0, .35).put(e, .38, 1).mono, .6, .1, bright=2500)
@sound('truck-cough', -20, 2)
def _():
    m = Mix(.85)
    for k in range(5): m.put(engine(.1, curve(.1, (0, 900), (.1, 500)), curve(.1, (0, 1), (.1, .3)), .5), k * .09, r(.5, 1))
    return body(m.put(lp(noise(.25), 800) * hit_env(.25, .01, .05), .46, .9).mono, t60=.4)
@sound('hammer', -18, 4)
def _(): return body(Mix(.45).put(metal(r(2300, 2600), .3, .045, 14, 3.4, .0002), 0, .4).put(wood(r(230, 265), .25, .04, .0015), 0, 1.3).put(thump(110, .15, .03), 0, .7).mono, t60=.5, wet=.16)
@sound('door-creak', -24, 3, .06)
def _():                             # a hinge sticking and slipping: ticks so close together that they sing
    d = r(.5, .62); x = np.zeros(N(d)); t = 0.0; rate = curve(d, (0, 90), (.12, 260), (.26, 190), (.4, 330), (d, 120)) * (1 + .2 * wander(d, 14))
    while t < d - .005: i = min(N(t), len(x) - 1); x[i] += r(.5, 1); t += 1 / max(40, rate[i])
    from scipy.signal import fftconvolve as c; h = modal(.06, [(620, .012, .7), (1140, .010, 1), (1730, .008, .9), (2650, .006, .6), (3900, .004, .35)], .0004)
    return room(c(x, h)[:len(x)] * curve(d, (0, 0), (.06, .8), (.2, .6), (.36, 1), (d, 0)), .6, .17)
@sound('scribble', -27, 3, .07)
def _():
    m = Mix(.32); w = 0
    for k in range(3): s = r(.05, .07); m.put(bp(noise(s), 1700, 7000) * np.sin(np.pi * T(s) / s) ** .7 * (.5 + .5 * np.abs(wander(s, 220))), k * .075, r(.7, 1)).put(wood(430, .06, .01), k * .075, .14)
    return m.mono
@sound('bolt', -20, 3)
def _(): return body(Mix(.5).put(bp(noise(.08), 900, 4500) * curve(.08, (0, 0), (.02, .7), (.08, .9)) * (.5 + .5 * np.abs(wander(.08, 200))), 0, .6).put(metal(560, .4, .06, 20, 7), .07, .5).put(wood(150, .25, .04, .002), .07, 1).put(thump(85, .15, .03), .07, .7).mono, t60=.45)

# --- the town's night -------------------------------------------------------------------------
@sound('siren', -22, 1, .02)
def _():                             # a patrol car going by, a street away
    d = 2.7; t = T(d); f = 640 + 700 * (.5 - .5 * np.cos(2 * np.pi * t / .8)) ** .8; f *= curve(d, (0, 1.035), (1.1, 1.03), (1.6, .97), (d, .965)); ph = 2 * np.pi * np.cumsum(f) / SR
    x = bp(sum(np.sin(k * ph) / k ** .8 for k in range(1, 9)), 500, 3600) * curve(d, (0, 0), (.25, .4), (1.3, 1), (d, 0)); eng = lp(noise(d), 260) * curve(d, (0, 0), (1.35, 1), (d, 0))
    return room(lp(x, 2100) * .55 + eng * 1.3, 1.9, .4, bright=2200, echoes=((.21, .25), (.36, .15)))
@sound('rotor', -20, 1, .02, True)
def _():
    d = 3.3; m = Mix(d + .2); k = 0; t = 0
    while t < d - .1:                # two blades slapping the air, 11 times a second
        m.put(sat(sweep(noise(.12), curve(.12, (0, 750), (.12, 130)), 1.1, 'lp') * hit_env(.12, .009, .024) * 3 + thump(48, .12, .03, 1.4, .006) * 1.2, 1.4), t, r(.85, 1), -.8 + 1.6 * t / d); t += .0905; k += 1
    m.put(bp(noise(d), 900, 2600) * .08 + .015 * np.sin(2 * np.pi * 1130 * T(d))); m.b *= np.pad(curve(d, (0, 0), (.7, .8), (1.7, 1), (2.6, .7), (d, 0)), (0, len(m.b) - N(d)))[:, None]; return room(m.b, 1.4, .2, bright=2200)
@sound('alarm', -23, 1, .01)
def _():                             # a clapper on a gong on a shop wall
    m = Mix(.95)
    for k in range(8): m.put(modal(.5, [(1480, .13, 1), (1493, .12, .6), (2210, .09, .7), (3380, .06, .6), (4720, .035, .5), (6300, .02, .3)], .0004), k * .055, r(.85, 1))
    return room(m.mono, .9, .2)
@sound('scream', -19, 2, .03, True)
def _():                             # somebody, streets away
    d = 1.6; f = r(640, 720); f0 = curve(d, (0, f * .8), (.14, f * 1.5), (.7, f * 1.62), (1.1, f * 1.4), (d, f * .8)); F = [curve(d, (0, .8 * a), (.2, 1.25 * a), (d, a)) for a in (850, 1500, 2900, 4000)]
    v = throat(f0, F, tilt=.7, jitter=.022, rough=.42, rough_hz=np.full(N(d), 72.0), breath=.35, bw=1.6) * curve(d, (0, 0), (.08, .9), (.7, 1), (1.05, .7), (d, 0)); return room(lp(sat(v, 1.6), 3000, 1), 2.3, .55, pre=.03, bright=2800, echoes=((.2, .3), (.37, .18)))
@sound('voices', -23, 3, .05)
def _(): return room(lp(Mix(1.6).put(murmur(1.0, 118), 0, 1).put(murmur(.8, 196), .5, .7).put(murmur(1.1, 98), .28, .35).mono, 950), .7, .35, bright=1800)
@sound('machine-voice', -21, 3, .02)
def _():                             # a man on an old tape
    d = 1.25; v = murmur(d, r(108, 124), .15); w = 1 + .010 * np.sin(2 * np.pi * 2.3 * T(d)) + .004 * wander(d, 9); p = np.clip(np.cumsum(w), 0, len(v) - 1); v = np.interp(p, np.arange(len(v)), v)
    x = small_speaker(v, 380, 3000, 3) + bp(noise(d), 1500, 6000) * .11 * curve(d, (0, 0), (.03, 1), (d - .05, 1), (d, 0)); return body(Mix(1.3).put(x).put(wood(1500, .06, .008), 0, .5).mono, t60=.2, wet=.08)
@sound('heartbeat', -18, 2, .03)
def _():
    m = Mix(.55)
    for t, g, f in ((0, 1, 48), (.15, .7, 58)): m.put(sat(thump(f, .3, .055, 1.7, .012), 2.6), t, g).put(lp(noise(.12), 190) * hit_env(.12, .012, .025), t, g * 1.6)
    return m.mono
@sound('midnight-bell', -16, 1, 0, True)
def _():                             # the church, three strokes; the third is a shade flat
    m = Mix(8.4)
    for k, cents in enumerate((1, 1, .994)): m.put(bell(130.8 * cents, 5, 2.6, .0022), k * 1.6, .8, .1).put(metal(700, .5, .08, 20, 6), k * 1.6, .06).put(thump(65, .5, .12), k * 1.6, .3)
    return room(m.b, 3.2, .3, bright=3200, pre=.04, echoes=((.31, .14), (.52, .08)))
@sound('clock-strain', -26, 2, .03)
def _():                             # a stopped clock's works: a tooth lifts, shivers against it, and drops back
    m = Mix(.6)
    m.put(metal(2300, .07, .02, 16, 5), .01, .5).put(wood(1500, .05, .008, .0003), .01, .6)
    for k in range(6): m.put(wood(r(1900, 2400), .03, .004, .0002), .09 + k * r(.034, .042), r(.1, .22))
    m.put(wood(900, .08, .014, .0006), .36, 1).put(metal(1700, .1, .03, 16, 5), .36, .35)
    return body(m.mono, t60=.12, wet=.08)
@sound('clock-strike', -17, 1, 0, True)
def _():                             # one stroke of a tall clock that isn't going: the hammer, a cracked bell, its wooden case
    m = Mix(4.2)
    m.put(wood(420, .12, .02, .001), 0, .4).put(bell(311, 3.6, 1.5, .0016), .01, .8).put(bell(303, 3.0, 1.1, .0022), .01, .3).put(metal(1240, .4, .07, 18, 6), .01, .1).put(thump(90, .3, .08), 0, .3)
    return room(m.b, 1.6, .22, bright=3000, pre=.02)
@sound('lamp-dip', -21, 1, .03)
def _():                             # a flame that nearly goes: it gulps, flutters low, and catches again
    m = Mix(1.1).put(thump(70, .16, .05), 0, .5)
    for i in range(9): m.put(bp(noise(.09), 160, 900, 2) * hit_env(.09, .012, .03), i * .055 + r(-.01, .01), .9 - .07 * i)
    m.put(bp(noise(.4), 220, 2400, 2) * hit_env(.4, .03, .11), .45, 1).put(grains(.4, 14, lambda: grit(1800, 6000), lambda t: 1), .5, .2)
    return body(m.mono, t60=.25, wet=.1)
@sound('lamp-light', -24, 1, .03)
def _():                             # an old lantern lit: its lever squeaks, a match rasps, the wick takes, the glass is let down
    m = Mix(1.3).put(wood(1350, .1, .02, .001), 0, .25).put(grains(.22, 160, lambda: grit(2200, 8000), lambda t: 1 - t * 3), .14, .8)
    m.put(bp(noise(.5), 240, 2000, 2) * hit_env(.5, .05, .13), .3, 1).put(metal(2300, .25, .05, 9, 3, .0004), .72, .25)
    return body(m.mono, t60=.3, wet=.12)
@sound('lamp-drop', -16, 1, .03, True)
def _():                             # tin and glass on the floor, a bounce, and it rolls to a stop
    m = Mix(1.7)
    for t, g in ((0, 1), (.36, .5), (.6, .24)): m.put(thump(110, .16, .04), t, .7 * g).put(metal(r(620, 700), .6, .1, 12, 4, .0004), t, .8 * g).put(metal(r(2900, 3300), .3, .06, 12, 4, .0003), t + .006, .35 * g)
    m.put(grains(.3, 26, lambda: grit(3500, 9000), lambda t: np.exp(-t / .1)), .01, .4).put(grains(.6, 30, lambda: grit(500, 1800), lambda t: 1 - t), .72, .22)
    return room(m.mono, .7, .16)
def strain(d, n, lo, hi):             # cloth twisted hard: it sticks and slips, faster as it goes
    m = Mix(d + .2); t = 0.
    for i in range(n):
        m.put(bp(noise(.05), lo, hi, 2) * hit_env(.05, .001, r(.006, .014)), t, r(.4, 1)); t += d / n * r(.5, 1.5) * (1.4 - .8 * i / n)
        if t > d: break
    return m.mono
@sound('sheets-shut', -16, 2, .03)
def _():                             # it all draws tight at once: a snap of linen, the braids creaking, the mattress's springs
    m = Mix(1.5).put(cloth(.14, .004, .05, 700, 5200), 0, 1).put(thump(105, .2, .05), .01, .7).put(strain(.8, 46, 320, 1900), .05, 1.1).put(strain(.6, 30, 180, 800), .12, .9)
    for t in (.09, .2, .38, .62): f = r(210, 420); m.put(modal(.7, [(f, .22, 1), (f * 2.7, .12, .5), (f * 5.1, .06, .3)], .002), t, r(.12, .25))
    return body(m.mono, t60=.3, wet=.12)
@sound('sheets-tear', -18, 1, .03)
def _():                             # and one of them gives: threads going, then cloth
    m = Mix(.9).put(grains(.32, 190, lambda: grit(1400, 7500), lambda t: .4 + t * 2), 0, 1).put(cloth(.3, .02, .1, 900, 5000), .2, .7).put(thump(90, .2, .05), .3, .4)
    return body(m.mono, t60=.3, wet=.1)
def flies(d, n, lo, hi, env, spread=.9):
    m = Mix(d + .1); t = T(d)
    for _i in range(n):
        f = r(lo, hi) * (1 + .13 * wander(d, 4) + .03 * wander(d, 24)); ph = 2 * np.pi * np.cumsum(f) / SR; on = np.clip(.35 + wander(d, 5), 0, 1.5)
        m.put(sum(np.sin(k * ph + r(0, 6)) / k ** .75 for k in range(1, 14)) * on * r(.3, 1), 0, .05, r(-spread, spread))
    m.b[:len(t)] *= env(t)[:, None]; m.b[len(t):] = 0
    return m.b
@sound('flies-on', -27, 1, .02, True)
def _():                             # flies thick on something, walking: a low sour drone, now and then one getting up
    d = 3.4; return room(flies(d, 22, 120, 190, lambda t: np.clip(t / .35, 0, 1) * np.clip((d - t) / .4, 0, 1)), .5, .12, bright=3200)
@sound('flies-rise', -15, 1, .02, True)
def _():                             # all of them at once, off it and round your head; and away into the room, to one
    d = 3.9; m = Mix(d + .2).put(flies(d, 34, 170, 330, lambda t: np.clip(t / .07, 0, 1) * np.exp(-np.maximum(0, t - 1.3) / .55)), 0, 1).put(flies(d, 3, 190, 260, lambda t: .35 * np.clip(t / .5, 0, 1) * np.clip((d - .4 - t) / .5, 0, 1)), 0, 1)
    return room(m.put(whoosh(.5, curve(.5, (0, 500), (.12, 2600), (.5, 700)), .2, 1.2), 0, .5).b, .6, .14, bright=6500)
@sound('soil-press', -25, 2, .03)
def _():                             # a hand going into loose damp earth
    return body(Mix(.6).put(grains(.32, 120, lambda: grit(500, 2600), lambda t: np.exp(-t / .12)), 0, .9).put(cloth(.25, .02, .08, 200, 1400), 0, .5).put(thump(70, .16, .03), .02, .35).mono, t60=.18, wet=.08)
@sound('soil-gives', -17, 1, .02, True)
def _():                             # an old board snaps under somebody's weight and goes down a deep hole, and loose earth runs in after it
    m = Mix(2.6).put(grains(.12, 260, lambda: grit(900, 6000), lambda t: np.exp(-t / .03)), 0, 1).put(grains(.09, 200, lambda: grit(700, 3500), lambda t: np.exp(-t / .03)), .07, .7, .2)
    m.put(thump(95, .2, .05), 0, .7).put(thump(62, .3, .05), .62, .6).put(knock(), .62, .5, -.2)
    for p in (-.4, .4): m.put(grains(1.9, 150, lambda: grit(400, 4200), lambda t: min(1, t / .1) * np.exp(-max(0, t - .4) / .42)), .1, .55, p)
    return room(m.b, .9, .2)
@sound('roots-creep', -25, 2, .03)
def _():                             # thick roots pushing on over a floor, a few centimetres: green wood strains, and loose earth goes before it
    d = 1.3; m = Mix(1.7).put(grains(d, 30, lambda: grit(400, 1700), lambda t: np.sin(np.pi * min(1, t / d)) ** 1.5), 0, .7).put(cloth(1.1, .35, .4, 180, 1100), .05, .4)
    m.put(bowed(r(58, 70), d) * curve(d, (0, 0), (.4, 1), (.8, .5), (d, 0)), 0, .22)
    for t in (.2, .5, .66, .95): m.put(wood(r(150, 290), .14, .02, .003), t + r(-.05, .05), r(.2, .5))
    return body(m.mono, t60=.25, wet=.1)
@sound('blood-drip', -22, 2, .04)
def _():                             # one thick drop from a height into a thin wet pool on a hard floor: a small flat slap, and the round note under it
    f = r(360, 430); n = .09; g = np.arange(int(44100 * n)) / 44100
    m = Mix(.5).put(grains(.02, 300, lambda: grit(1200, 6000), lambda t: np.exp(-t / .006)), 0, .5).put(thump(150, .05, .012), 0, .5)
    m.put(np.sin(2 * np.pi * (f * g + f * 4.5 * g ** 2)) * np.exp(-g / .022) * np.clip(g / .003, 0, 1), .014, .55)
    return body(m.mono, t60=.5, wet=.22)
@sound('rag-curl', -24, 2, .03)
def _():                             # something like wet leather, or a wing, closing up slowly: it creaks as it folds, tighter and quicker, and sticks to itself
    d = .75; m = Mix(1.0).put(grains(d, 90, lambda: grit(500, 2600), lambda t: .2 + (t / d) ** 1.6), 0, .8).put(cloth(.7, .3, .15, 300, 2200), .03, .6)
    for k in range(7): m.put(wood(r(260, 420) * (1 + k * .06), .07, .012, .002), d * (1 - .8 ** (k + 1)) + r(-.01, .01), .18 + .05 * k)
    return body(m.put(thump(120, .1, .03), .66, .4).mono, t60=.2, wet=.08)
@sound('roof-groan', -18, 1, .03)
def _():                             # a broken beam easing, overhead; a crumb or two of plaster; the night's air over the hole
    d = 2.2; m = Mix(2.6).put(bowed(61, 1.7) * curve(1.7, (0, 0), (.3, 1), (.9, .45), (1.2, .8), (1.7, 0)), .05, .5).put(bowed(93, 1.2) * curve(1.2, (0, 0), (.5, 1), (1.2, 0)), .5, .22)
    m.put(bp(noise(d), 180, 900) * curve(d, (0, 0), (.8, 1), (1.5, .6), (d, 0)), 0, .25)
    for t in (.3, .62, .8, 1.25): m.put(wood(r(140, 240), .16, .02, .003), t, r(.25, .5))
    return room(m.put(grains(1.0, 22, lambda: grit(1500, 6000), lambda t: np.exp(-t / .5)), 1.1, .5, .2).b, .9, .2)
@sound('bone-tick', -24, 2, .03)
def _():                             # one dry bone settling against the next, and the next: small, hollow, and then quiet
    m = Mix(.8)
    for t, g in ((0, 1), (r(.07, .1), .5), (r(.17, .22), .28), (r(.3, .36), .14)): m.put(wood(r(880, 1250), .09, .014, .0006), t, g).put(wood(r(2100, 2700), .05, .007, .0004), t, g * .4).put(grit(1800, 5200), t, g * .2)
    return body(m.mono, t60=.25, wet=.1)
@sound('ember-breath', -20, 1, .03)
def _():                             # embers drawing: a low rush of air into them, the crackle quickening with it; and it dies away in ticks
    d = 1.9; up = curve(d, (0, 0), (.55, 1), (.8, .8), (1.5, .12), (d, 0)); m = Mix(2.1).put(bp(noise(d), 140, 620) * up, 0, .8).put(bp(noise(d), 1400, 4200) * up ** 2, 0, .12)
    m.put(grains(1.8, 110, lambda: grit(1400, 7500), lambda t: np.interp(t, (0, .5, .9, 1.8), (.15, 1, .6, .05))), .02, .9)
    return body(m.put(thump(62, .5, .2), .3, .4).mono, t60=.3, wet=.12)
def _slop(d, hz, g):               # thick wet stuff lifted and let down, `hz` times a second
    x = bp(noise(d), 180, 900) * np.maximum(0, np.sin(2 * np.pi * hz * T(d))) ** 3 * (1 + .5 * wander(d, 6)); return x * g
@sound('engine-idle', -23, 1, .02, kbps=40)
def _():                             # an old engine with its top off: slow, uneven, and wet
    d = 6.2; rpm = 520 * (1 + .1 * wander(d, 1.2)); e = engine(d, rpm, curve(d, (0, .6), (d, .6)), .35)
    return body(Mix(d).put(e, 0, 1).put(_slop(d, 3.1, .5), 0, .5).mono, t60=.3, wet=.1)
@sound('engine-stop', -22, 1, .02, kbps=40)
def _():                             # it stops: two late strokes, a clank, and a drip's worth of quiet
    d = .8; e = engine(.34, curve(.34, (0, 420), (.34, 130)), curve(.34, (0, 1), (.34, .4)), .2)
    return body(Mix(d).put(e, 0, 1).put(metal(410, .3, .06, 9, 2.6, .0004), .3, .35).put(thump(70, .2, .05), .3, .8).mono, t60=.35, wet=.14)
@sound('engine-catch', -15, 1, .02, kbps=48)
def _():                             # it catches by itself: a roar, and down to what it was
    d = 2.6; e = engine(d, curve(d, (0, 700), (.18, 3300), (.55, 2500), (1.3, 1000), (d, 560)), curve(d, (0, .8), (.12, 1.5), (.7, 1.1), (1.6, .7), (d, .5)), .25)
    return room(Mix(d).put(e, 0, 1).put(_slop(d, 5, .6) * curve(d, (0, 1), (d, .4)), 0, .5).put(metal(300, .5, .09, 10, 2.9, .0004), .01, .4).mono, .5, .1, bright=2800)
@sound('light-on', -24, 1, .03)
def _():                             # the switch of a heavy flashlight
    return body(Mix(.3).put(wood(1500, .03, .01, .001), 0, .8).put(wood(2300, .025, .01, .001), .045, .5).mono, t60=.1, wet=.05)
@sound('mirror-turn', -25, 2, .03)
def _():                             # a heavy frame coming round on a dry cord: fibres creak on the hook, and the wood ticks
    d = 1.0; m = Mix(1.3).put(grains(d, 34, lambda: grit(700, 2600), lambda t: .3 + .7 * np.sin(np.pi * min(1, t / d)) ** 2), 0, .7)
    for t in (.08, .3, .47, .71, .9): m.put(wood(r(330, 520), .12, .02, .002), t + r(-.03, .03), r(.25, .55))
    return body(m.mono, t60=.25, wet=.1)
@sound('frost-spread', -15, 1, .03)
def _():                             # a touch, and ice runs out over a whole window: a tick, a rush of needles, the glass crying out under it
    m = Mix(2.6).put(metal(3100, .3, .03, 12, 4, .0003), 0, .5).put(grains(1.7, 260, lambda: grit(3600, 11500), lambda t: np.interp(t, (0, .1, .5, 1.1, 1.7), (.1, .6, 1, .6, 0))), .04, 1.1)
    m.put(bp(noise(1.6), 2400, 7000) * curve(1.6, (0, 0), (.35, 1), (.9, .5), (1.6, 0)), .04, .35).put(bowed(410, 1.4) * curve(1.4, (0, 0), (.3, 1), (.8, .7), (1.4, 0)), .1, .16).put(bowed(617, 1.1) * curve(1.1, (0, 0), (.4, 1), (1.1, 0)), .3, .1)
    for t, f in ((.12, 1500), (.31, 2100), (.52, 1240), (.8, 1850), (1.15, 2500)): m.put(wood(f, .1, .012, .0004), t, .55).put(metal(f * 1.9, .4, .04, 14, 3, .0004), t, .14)
    return room(m.mono, .8, .2)
@sound('wardrobe-down', -11, 1, .03, True)
def _():                             # a wardrobe comes down flat: the floor, the case booming, a chair and crates going under it, and then its door, flat, and rattling still
    m = Mix(1.9)
    for t, g in ((0, 1), (.07, .5), (.17, .25)): m.put(thump(48, .6, .13), t, 1.5 * g).put(wood(r(78, 95), .7, .13, .004), t, 1.3 * g).put(wood(r(140, 180), .4, .07, .003), t + .006, .8 * g)
    m.put(grains(.5, 70, lambda: wood(r(320, 1300), .1, .014, .001), lambda t: np.exp(-t / .11)), .0, .75).put(lp(noise(.5), 900) * np.exp(-T(.5) / .07), 0, .7).put(metal(1450, .5, .08, 14, 5, .0004), .02, .12)
    for t, g in ((.5, 1), (.62, .45), (.7, .25), (.76, .13)): m.put(wood(r(165, 215), .35, .06, .002), t, .8 * g, .3).put(thump(95, .2, .04), t, .6 * g).put(grit(900, 4200), t, .4 * g)
    return body(m.put(dirt(.9, 120, .3), .1, .22).mono, t60=.8, wet=.24)
@sound('mirror-knock', -21, 1, .02, True)
def _():                             # it is back: the frame on the plaster, twice, the loose glass in it, and a little plaster down
    m = Mix(1.1)
    for t, g in ((0, 1), (.2, .45), (.33, .18)): m.put(wood(r(180, 210), .3, .05, .0015), t, g).put(thump(85, .2, .04), t, g * .8).put(metal(2900, .25, .05, 14, 4, .0003), t + .004, g * .14)
    return body(m.put(grains(.5, 40, lambda: grit(2500, 8000), lambda t: np.exp(-t / .18)), .05, .3).mono, t60=.45, wet=.16)
@sound('husk-dent', -25, 2, .03)
def _():                             # a finger through dry paper: one crackle, giving
    return body(Mix(.5).put(grains(.22, 150, lambda: grit(1800, 7500), lambda t: np.exp(-t / .07)), 0, .8).put(wood(520, .06, .01, .001), 0, .25).put(cloth(.16, .01, .05, 900, 5200), .02, .4).mono, t60=.18, wet=.08)
@sound('husk-fold', -22, 1, .02, True)
def _():                             # something dry and empty folding in on itself: crackle after crackle, slower, and the last of the air
    m = Mix(2.6); d = 1.9
    m.put(grains(d, 95, lambda: grit(1400, 7000), lambda t: (.35 + .65 * abs(np.sin(t * 5.3))) * np.exp(-t / .9)), 0, .8)
    for t, g in ((0, 1), (.34, .7), (.8, .8), (1.3, .5)): m.put(cloth(.3, .02, .09, 800, 5200), t, g * .5, r(-.3, .3))
    m.put(lp(noise(d), 700) * curve(d, (0, 0), (.4, 1), (1.3, .4), (d, 0)), 0, .35)
    return room(m.b, .5, .16, bright=3200)
@sound('night-warning', -20, 1, .01, True)
def _():
    d = 2.8; m = Mix(3)
    for f, p in ((73.4, 0), (77.8, .4), (146.8, -.6), (155.6, .6)): m.put(lp(bowed(f, d), 900) * curve(d, (0, 0), (.8, 1), (1.2, .8), (d, 0)), 0, .2, p)
    for k in range(3): m.put(wood(1050 - 90 * (k % 2), .1, .012), .1 + k * .8, .5).put(thump(46, .5, .1), .1 + k * .8, .6)
    return room(m.b, 2.2, .3, bright=3000)

# --- the night around it (loops are crossed over at the ends; src/app/sound.js plays the short ones now and then) ---
@sound('thunder', -20, 3, .08, True, kbps=80)
def _():
    d = 5.5; m = Mix(6)
    for _i in range(9): m.put(lp(noise(1.8), r(90, 330)) * hit_env(1.8, r(.02, .3), r(.2, .6)), abs(r(-.4, 2.8)), r(.4, 1.2), r(-.7, .7))
    m.put(lp(noise(d), 75) * curve(d, (0, 0), (.7, 1), (2.2, .6), (d, 0)), 0, 2.2); return room(m.b, 3, .4, bright=900, dark=35)

# --- the Attack Obols (docs/ATTACK_SCENES.md) --------------------------------------------------
# Something unseen strikes: only what it does is heard, never what it is. So no throat, claw, wing or hoof, no glass, clock or
# fly (those are evidence), and only breath from whoever is struck. Physical is things; Mental is inside the head, dry and in
# stereo; Spiritual is air. The long ones (marked "until") are cut off by the scene when their moment ends (kit.sustain).
def scrape(d, rate, modes, rumble=.5):
    """Something heavy pushed over a floor: it sticks and slips, `rate` (hertz, an array) times a second."""
    x = np.zeros(N(d)); t = 0.0; rate = rate * (1 + .35 * wander(d, 18))
    while t < d - .004: i = min(N(t), len(x) - 1); x[i] += r(.4, 1); t += r(.7, 1.3) / max(25, rate[i])
    y = fftconvolve(x, modal(.09, modes, .0008))[:len(x)]
    return norm(y) + rumble * norm(lp(noise(d), 260) * (.5 + .5 * np.abs(wander(d, 30)))) + .25 * norm(bp(noise(d), 700, 3200) * np.abs(wander(d, 40)))
OAK = [(148, .03, 1), (262, .022, .9), (415, .016, .7), (690, .01, .5), (1120, .007, .3)]
TIN = [(210, .04, .7), (530, .05, .8), (940, .05, .7), (1630, .04, .5), (2710, .03, .35), (3900, .02, .2)]
def breath_(d, f0=(900, 1500, 2700), way=1):   # a breath with no voice in it: way 1 out, -1 in
    k = curve(d, (0, .85), (d * .4, 1.15), (d, .8)); x = sum(sweep(noise(d), f * k, 3) / (1 + .5 * i) for i, f in enumerate(f0)) + .25 * hp(noise(d), 3500)
    return norm(x) * (curve(d, (0, 0), (d * .18, 1), (d * .5, .5), (d, 0)) if way > 0 else curve(d, (0, 0), (d * .7, 1), (d * .9, .6), (d, 0)))
def drones(d, fs, top=1200): 
    m = Mix(d)
    for k, f in enumerate(fs): ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, (N(d),)) * (1 + .003 * wander(d, 5))) / SR; m.put(lp(sum(np.sin(h * ph + r(0, 6)) / h ** 1.3 for h in range(1, 9)), top), 0, 1, (-1) ** k * min(.8, .25 * k))
    return norm(m.b)
def shaped(x, *pts): return x * curve(len(x) / SR, *pts)[:len(x), None]

@sound('atk-tug', -25, 2, .06)
def _():                             # a collar or a cuff taken hold of, and drawn tight
    return body(Mix(.5).put(cloth(.12, .008, .03, 700, 4200), 0, .9).put(scrape(.26, curve(.26, (0, 60), (.26, 210)), [(1300, .004, 1), (2300, .003, .7)], .1) * curve(.26, (0, 0), (.2, 1), (.26, 0)), .07, .35).mono, t60=.2)
@sound('atk-yank', -18, 2, .05)
def _():                             # hauled off their feet: the cloth cracks, the air goes with them
    m = Mix(.7).put(cloth(.09, .002, .018, 800, 7000), 0, 1.6).put(thump(88, .3, .05), 0, 1).put(whoosh(.42, curve(.42, (0, 320), (.12, 1300), (.42, 380)), .3, 1.4), 0, 1.1)
    return body(m.put(cloth(.2, .02, .05), .08, .6).mono)
@sound('atk-fling', -21, 2, .06)
def _():
    d = .42; x = whoosh(d, curve(d, (0, 260), (.2, 1150), (d, 420)), .55, 1.2); return Mix(.5).put(x).put(bp(noise(d), 500, 3000) * np.abs(np.sin(2 * np.pi * 15 * T(d))) ** 3 * curve(d, (0, 0), (.2, .7), (d, 0)), 0, .5).mono
def fallen(m, hands=(.0, .035)):
    m.put(sat(thump(70, .4, .07, 2), 1.6), .02, 1.4).put(lp(noise(.2), 520) * hit_env(.2, .002, .035), .02, 2)
    for t in hands: m.put(lp(noise(.05), 2400) * hit_env(.05, .0006, .007), t, .8)
    return m.put(cloth(.2, .01, .05), .03, .4)
@sound('atk-land-floor', -18, 2, .06)
def _():                             # someone, on boards: the hands, then the rest of them, and the floor answers
    m = fallen(Mix(.9)); 
    for t, g in ((.02, 1), (.11, .4)): m.put(wood(r(92, 118), .5, .09, .005), t, g * 1.3)
    return body(m.put(grains(.25, 30, lambda: wood(r(300, 700), .08, .015), lambda t: np.exp(-t / .1)), .06, .25).mono, t60=.55, wet=.17)
@sound('atk-land-ground', -18, 2, .06)
def _(): return room(fallen(Mix(.9)).put(dirt(.45, 260, .13), .01, .75).mono, **STREET)
@sound('atk-budge-wood', -23, 2)
def _(): d = .2; return body(Mix(.35).put(scrape(d, curve(d, (0, 70), (d, 130)), OAK) * curve(d, (0, 0), (.02, 1), (.12, .7), (d, 0))).put(wood(140, .2, .04), .17, .6).mono, t60=.5, wet=.18)
@sound('atk-budge-metal', -23, 2)
def _(): d = .2; return body(Mix(.45).put(scrape(d, curve(d, (0, 90), (d, 170)), TIN, .3) * curve(d, (0, 0), (.02, 1), (.12, .7), (d, 0))).put(metal(410, .3, .05, 14, 6), .17, .35).mono, t60=.5, wet=.18)
def run_up(modes, lo, hi, rum): d = .4; return scrape(d, curve(d, (0, lo), (d, hi)), modes, rum) * curve(d, (0, 0), (.06, .3), (.33, 1), (d, 0))
@sound('atk-slide-wood', -19, 2)     # (the blow comes 0.34 s in: attackActs.js)
def _(): return body(Mix(.45).put(run_up(OAK, 70, 260, .8)).mono, t60=.4, wet=.15)
@sound('atk-slide-metal', -20, 2)
def _(): return body(Mix(.45).put(run_up(TIN, 90, 330, .5)).put(grains(.34, 45, lambda: metal(r(500, 900), .1, .02, 8, 6), lambda t: t / .34), 0, .3).mono, t60=.4, wet=.15)
@sound('atk-ram-wood', -16, 2, .05)
def _():
    m = Mix(1).put(thump(66, .4, .07, 2), 0, 1.4).put(lp(noise(.12), 800) * hit_env(.12, .001, .025), 0, 1.6).put(wood(r(110, 135), .5, .09, .003), 0, 1.6).put(cloth(.15, .005, .04), .01, .4)
    return body(m.put(wood(r(170, 210), .3, .05, .002), .19, .7).put(thump(80, .2, .04), .19, .5).mono, t60=.5, wet=.16)      # (it rocks, and comes back down)
@sound('atk-ram-metal', -16, 2, .05)
def _():
    m = Mix(1.2).put(thump(68, .4, .07, 2), 0, 1.3).put(lp(noise(.12), 900) * hit_env(.12, .001, .025), 0, 1.5).put(metal(r(230, 290), .8, .14, 26, 9, .0012), 0, .6).put(cloth(.15, .005, .04), .01, .4)
    return body(m.put(metal(r(380, 460), .5, .07, 18, 7), .2, .3).put(grains(.4, 28, lambda: metal(r(700, 1500), .15, .03, 7, 5), lambda t: np.exp(-t / .14)), .05, .25).mono, t60=.5, wet=.16)
@sound('atk-chair', -19, 2, .05)
def _():                             # a wooden chair over on its back: the rail, the legs, still
    m = Mix(.9)
    for t, f, g in ((0, 235, 1), (.045, 330, .7), (.15, 270, .5), (.2, 390, .32), (.25, 350, .16)): m.put(wood(f * r(.95, 1.05), .3, .045, .0009), t, g * 1.3).put(thump(110, .15, .03), t, g * .6)
    return body(m.mono, t60=.5, wet=.17)
@sound('atk-bins', -18, 2, .05)
def _():                             # dustbins: one into the other, and a lid going round and round on its rim
    m = Mix(2).put(thump(75, .4, .07), 0, .8)
    for t, f, g in ((0, 190, 1), (.06, 260, .8), (.17, 215, .55), (.3, 300, .3)): m.put(metal(f * r(.95, 1.05), 1, .16, 26, 11, .001), t, g * .7).put(lp(noise(.08), 1500) * hit_env(.08, .0006, .015), t, g * .8)
    t, gap = .42, .15
    while gap > .022: m.put(metal(r(610, 660), .3, .06, 12, 5, .0006), t, .1 + gap * 1.5); t += gap; gap *= .84
    return room(m.mono, **STREET)
def jerks(d): t = T(d); return .45 + .55 * np.clip(np.sin(2 * np.pi * 2.2 * t - 1.1), 0, 1) ** .7
@sound('atk-drag-floor', -19, 1, .05)     # until 'free'
def _():
    d = 1.5; j = jerks(d); x = bp(noise(d), 260, 2600) * (.5 + .5 * np.abs(wander(d, 35))) * j * 1.4 + .4 * scrape(d, 60 + 70 * j, OAK, .4) * j; m = Mix(1.7).put(x)
    for k in range(3): m.put(wood(r(100, 140), .3, .05, .003), .12 + .455 * k, .8).put(lp(noise(.05), 1800) * hit_env(.05, .001, .008), .25 + .455 * k, .9)      # (a heel; a hand after something to hold)
    return body(m.mono, t60=.4, wet=.14)
@sound('atk-drag-leaves', -19, 1, .05)     # until 'free'
def _():
    d = 1.5; j = jerks(d); e = lambda t: float(j[min(len(j) - 1, N(t))]); m = Mix(1.7).put(grains(d, 420, lambda: grit(1700, 8500), e), 0, .9).put(bp(noise(d), 900, 6500) * (.3 + .7 * np.abs(wander(d, 50))) * j, 0, .9)
    return room(m.put(lp(noise(d), 380) * j, 0, 1.3).mono, **STREET)
@sound('atk-leaves', -24, 2, .06)
def _():                             # leaves going up all at once, and down again
    d = 1.1; e = lambda t: float(np.interp(t, (0, .06, .3, 1.1), (0, 1, .45, 0))); return Mix(1.3).put(grains(d, 260, lambda: grit(2200, 9000), e)).put(whoosh(.5, curve(.5, (0, 500), (.1, 1500), (.5, 600)), .2, 1), 0, .5).mono
@sound('atk-guard', -19, 2, .05)
def _():                             # taken on the forearms; the boots give a little, and hold
    m = Mix(.9).put(thump(105, .25, .045), 0, 1.1).put(lp(noise(.09), 1100) * hit_env(.09, .0008, .014), 0, 1.7).put(cloth(.14, .004, .03), 0, .7)
    return body(m.put(bp(noise(.3), 500, 3400) * (.4 + .6 * np.abs(wander(.3, 60))) * curve(.3, (0, 0), (.04, 1), (.3, 0)), .07, .55).put(dirt(.25, 160, .1), .08, .3).mono, t60=.35)
@sound('atk-gasp', -26, 2, .05)
def _(): return Mix(.6).put(breath_(.42, way=-1)).mono

@sound('atk-ear', -25, 3, .03)
def _(): return Mix(.8).put(whisper(.6), 0, 1).put(breath_(.3), .5, .15).mono        # close to one ear; there is nothing in it to make out
@sound('atk-inside', -19, 1, .02, True)     # until 'free'
def _():                             # and then inside: more of them, and more, over a note that sours
    d = 2.1; m = Mix(d + .2)
    for k in range(9): m.put(whisper(r(.7, 1.2)), k * .13, .22 + .05 * k, r(-1, 1))
    m.put(shaped(drones(d, (curve(d, (0, 185), (d, 178)), curve(d, (0, 185), (d, 197)), curve(d, (0, 554), (d, 523)))), (0, 0), (.1, .6), (1.2, 1), (d, 0)), 0, .55)
    return m.put(sat(thump(62, .5, .1), 2), 0, .35).b
@sound('atk-knuckles', -23, 2, .05)
def _():                             # a hand closing that nobody told to: the joints, one after another
    m = Mix(.6)
    for k in range(5): m.put(wood(r(900, 1700), .05, .006, .0003), .05 + k * r(.05, .075), r(.5, 1)).put(wood(r(300, 420), .06, .01, .001), .05 + k * .062, .4)
    return body(m.put(scrape(.45, curve(.45, (0, 45), (.45, 100)), [(700, .005, 1), (1250, .004, .6)], .05) * curve(.45, (0, 0), (.3, 1), (.45, 0)), 0, .25).mono, t60=.15, wet=.06)
@sound('atk-clamp', -18, 1, .03, True)     # until 'free'
def _():                             # over the mouth. The breath has nowhere to go; the arm shakes with trying
    d = 1.8; m = Mix(2).put(lp(noise(.06), 2600) * hit_env(.06, .0005, .01), 0, 1.8).put(thump(125, .2, .035), 0, 1)
    for k in range(4): m.put(lp(breath_(.34, (420, 760, 1500), (-1) ** k), 1200), .12 + k * .36, .8, r(-.2, .2))
    m.put(scrape(d, curve(d, (0, 40), (.7, 75), (d, 50)), [(900, .004, 1), (1500, .003, .6)], .05) * curve(d, (0, 0), (.3, 1), (d, 0)), 0, .14)
    return m.put(shaped(drones(d, (92.5, 98, 277)), (0, 0), (.2, .7), (1, 1), (d, 0)), 0, .33).b
@sound('atk-sway', -23, 1, .02, True)
def _():                             # the inner ear lets go: two notes that will not agree which way is up
    d = 1.4; return Mix(d).put(shaped(drones(d, (curve(d, (0, 130), (.6, 146), (d, 117)), curve(d, (0, 131), (.6, 118), (d, 139))), 700), (0, 0), (.4, 1), (d, 0)), 0, 1).put(sat(thump(48, .3, .06, 1.6, .012), 2), .02, .5).put(sat(thump(56, .3, .05, 1.6, .012), 2), .17, .35).b
@sound('atk-spin', -18, 1, .02, True)     # until 'free'
def _():                             # falling, and never any nearer the ground; round and round the head
    d = 2.1; t = T(d); L = np.zeros(N(d)); m = Mix(d + .1)
    for k in range(7):               # (voices an octave apart, all sliding down; each fades in at the top and out at the bottom)
        o = (k - t * .75) % 7; ph = 2 * np.pi * np.cumsum(41 * 2 ** o) / SR; L += np.sin(ph) * np.exp(-((o - 3) / 1.35) ** 2)
    a = np.sin(2 * np.pi * 1.35 * t); e = curve(d, (0, 0), (.12, 1), (1.5, .8), (d, 0)); w = sweep(noise(d), 520 + 260 * a, 1.6)
    m.b[:N(d)] += np.stack([(L * .5 + w * .8) * e * (1 - .65 * a), (L * .5 + w * .8) * e * (1 + .65 * a)], 1); return m.put(thump(52, .5, .12), 0, .8).b
@sound('atk-press', -21, 1, .02, True)     # until 'free'
def _():                             # held out: it leans on the door of the mind, in and in
    d = 1.6; t = T(d); beat = .55 + .45 * np.sin(2 * np.pi * np.cumsum(curve(d, (0, 3), (d, 11))) / SR); return Mix(d).put(shaped(drones(d, (138.6, 146.8, 415.3)), (0, 0), (.1, .8), (1, 1), (d, 0)) * beat[:, None], 0, 1).put(lp(noise(d), 300) * beat * curve(d, (0, 0), (.1, 1), (d, 0)), 0, .7).b
@sound('atk-release', -21, 1, .02, True)
def _():                             # it lets go, all at once: a pop in the ears, a thin ringing, the night back again
    d = 1.3; t = T(d); m = Mix(1.4).put(whoosh(.16, curve(.16, (0, 2600), (.16, 300)), .8, 1.2), 0, .8).put(thump(150, .2, .03, 2.4), .13, .45)
    for f, p in ((2790, -.5), (2822, .5)): m.put(np.sin(2 * np.pi * f * t) * hit_env(d, .01, .3), .14, .07, p)
    return room(m.b, .8, .15)
@sound('atk-mumble', -24, 2, .03)
def _():                             # a name, said badly, by something that has only heard it once
    v = murmur(.62, 132, .19)[::-1]; return room(lp(np.concatenate([v, np.zeros(N(.1))]), 1500), .5, .3, bright=2000)

@sound('atk-draught', -23, 1, .04, True)
def _():                             # a cold breath of air behind them, where there's no window
    d = 1.6; e = curve(d, (0, 0), (.8, 1), (d, 0)); m = Mix(1.7).put(sweep(noise(d), curve(d, (0, 380), (.8, 760), (d, 420)), 7) * e, 0, 1, -.35).put(sweep(noise(d), curve(d, (0, 570), (.9, 1180), (d, 610)), 12) * e, 0, .7, .4)
    return room(m.put(lp(noise(d), 240) * e, 0, .8).b, 1.1, .3, bright=2500)
@sound('atk-shiver', -26, 2, .05)
def _(): d = .6; return Mix(.7).put(breath_(d) * (.35 + .65 * np.abs(np.sin(2 * np.pi * 5.5 * T(d))))).mono
@sound('atk-through', -17, 1, .03, True)
def _():                             # in at the back (the sound goes under), out at the chest 0.55 s on (and opens again)
    d = 1.5; x = sweep(noise(d), curve(d, (0, 1600), (.12, 700), (.5, 330), (.6, 2600), (d, 600)), 1.3, 'lp') * curve(d, (0, .1), (.08, 1), (.45, .55), (.6, 1), (d, 0))
    m = Mix(1.6).put(x, 0, 2.2).put(sat(thump(62, .5, .1, 2.2), 2), 0, .7); m.put(shaped(drones(1.0, (233, 247, 466), 2400), (0, 0), (.06, 1), (1.0, 0)), .52, .5); return room(m.put(breath_(.5), .55, .45).b, 1.3, .28)
@sound('atk-lift', -18, 1, .02, True)     # until 'drop'
def _():                             # up by the breastbone: the air climbs, and climbs, and has them
    d = 2.0; up = curve(d, (0, 1), (1.1, 1.6), (d, 1.9)); e = curve(d, (0, 0), (.4, .8), (1.1, 1), (d, 0)); m = Mix(2.1).put(shaped(drones(d, (110 * up, 116.5 * up, 220 * up, 331 * up), 1800), (0, 0), (.4, .8), (1.1, 1), (d, 0)), 0, .5)
    for p, q in ((-.6, 1), (.6, 1.5)): m.put(sweep(noise(d), 430 * q * up, 6) * e, 0, 1, p)
    return m.put(sat(thump(60, .4, .09), 2), .38, .35).b
@sound('atk-weigh', -17, 1, .02, True)     # until 'free'
def _():                             # all of it, down on top of them
    d = 2.0; e = curve(d, (0, 0), (.12, 1), (1.2, .75), (d, 0)); m = Mix(2.2).put(sat(thump(52, .8, .2, 2.6, .01), 3), 0, .7).put(bp(noise(d), 110, 520) * e, 0, 2)
    m.put(shaped(drones(d, (curve(d, (0, 98), (.4, 66), (d, 60)), curve(d, (0, 104), (.4, 70), (d, 63)), curve(d, (0, 196), (.4, 139), (d, 131))), 1300), (0, 0), (.12, 1), (d, 0)), 0, .9)
    return m.put(whoosh(.5, curve(.5, (0, 1500), (.16, 500), (.5, 160)), .2, 1), 0, .9).b
@sound('atk-part', -20, 1, .03, True)
def _():                             # it can't get in: it goes by on either side
    d = 1.2; m = Mix(1.3)
    for p, k in ((-.9, 1), (.9, 1.14)): m.put(whoosh(d, curve(d, (0, 300 * k), (.45, 1050 * k), (d, 260 * k)), .38, 2), .02 * k, 1.1, p)
    return room(m.put(ring(660) * .3, 0, .35).put(thump(90, .3, .06), 0, .5).b, 1.2, .25)

@sound('atk-boom', -16, 1, .04)
def _(): return Mix(1).put(sat(thump(38, .9, .2, 2.6), 2.2), 0, 1.5).put(lp(noise(.5), 170) * hit_env(.5, .002, .09), 0, 2).mono     # under a Savage or a Devastating one
@sound('atk-mark', -20, 1, .02, True)
def _():                             # what it leaves behind in the mind or the spirit
    d = 1.5; m = Mix(1.7)
    for f, p in ((233, -.6), (247, .6), (698, .1)): m.put(lp(bowed(f, d), 1500) * curve(d, (0, 0), (.15, 1), (.6, .45), (d, 0)), 0, .17, p)
    return room(m.put(thump(70, .5, .12), 0, .35).b, 1.5, .28)
def heave(d, big):                   # the ground opens, over d seconds: earth and stones pushed up and rolling off
    e = lambda t: float(np.interp(t, (0, .08, d * .6, d), (0, 1, .7, 0))); m = Mix(d + .5).put(bp(noise(d), 90, 420) * curve(d, (0, 0), (.08, 1), (d * .6, .8), (d, 0)), 0, 1.5 * big).put(grains(d, 150 * big, lambda: grit(600, 4200), e), 0, 1.8)
    return m.put(grains(d, 16 * big, lambda: Mix(.16).put(wood(r(160, 420), .15, .014, .002)).put(lp(noise(.05), 1100) * hit_env(.05, .001, .008), 0, 1.4).mono, e), 0, 1.6).put(sat(thump(54, .6, .12), 3), 0, .6)
@sound('atk-ground', -18, 1, .04)
def _(): return room(heave(.95, 1).mono, .8, .16)
@sound('atk-ground-big', -16, 1, .03)
def _(): return room(heave(1.6, 1.5).put(sat(thump(46, .8, .18), 3), .35, .8).mono, 1.1, .2)
