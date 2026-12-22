"""Midnight Shift: who each investigator is, from the neck up: one entry each, on face_kit.GENES (everything left out
is average). `marks`: freckles, scars and make-up; `hair`: how it grows (face_kit.hair_cap / paint_hair).

A face should be known by its bones before its hair: no two entries share the same jaw, nose, eyes and brows.
Units: ratios around 1.0, or millimetres (face_kit.GENES says which)."""


def F(marks=(), hair=None, **genes):
    return dict(genes=genes, marks=list(marks), hair=hair or {})


FACES = {
    # ---- the four starters ----
    # late 20s, unshaven, long bony face, heavy-lidded, a long nose with a bump
    "mikey": F(jaw=-1.5, cheek_w=-1, cheek=1.25, hollow=.95, chin=1.15, chin_w=.9, chin_z=3, brow=1.25, ex=31, ew=14, eu=4.2, el=3.9, tilt=-.6,
               hood=.75, bz=15.5, bt=4.6, arch=.8, btilt=-.4, nw=.95, nlen=2.5, tip=22, bridge=12.5, hump=1.6, mw=25, ul=4, ll=6.6, smile=-.1,
               nl=.22, bags=.45, beard="stubble", blush=.25, crook=.5),
    # early 20s, open round-cheeked face, broad nose, full mouth, easy half-smile
    "dylan": F(jaw=2.5, fat=.12, cheek=1.05, hollow=.1, chin=1.0, chin_w=1.2, ex=33, ew=14.8, eu=5.4, el=4.4, tilt=1.0, bz=17.5, bt=5.0, arch=1.4,
               btilt=.4, b1=48, nw=1.28, tip=19, bridge=6.5, bulb=.45, mw=27, ul=7.6, ll=9.6, smile=1.0, brow=.85, nl=.12),
    # early 20s, heart-shaped, high cheekbones, big winged eyes, thin arched 90s brows
    "monica": F(width=.97, jaw=-3.5, cheek_w=1.5, cheek=1.35, hollow=.35, chin=.95, chin_w=.78, ex=31.5, ew=15.2, eu=5.9, el=4.2, tilt=2.4, lash=1.0,
                bz=20.5, bt=2.2, arch=3.6, btilt=.6, b0=14.5, b1=48, brow=.35, nw=1.0, nlen=-1, tip=18.5, bridge=8, bulb=.15, mw=24.5, ul=6.6, ll=8.6,
                smile=.7, bow=1.4, lip_a=.95, marks=[("lipliner", "#4a2018"), ("gloss",), ("mole", .021, 1.6095)]),
    # early 20s, soft oval, wide-set round green eyes, small upturned nose, freckles
    "susan": F(width=.975, jaw=-3, fat=.28, cheek=.85, hollow=0, chin=.75, chin_w=.85, chin_z=-2, ex=33.2, ew=14.8, eu=6.5, el=4.9, tilt=-.3, lash=.85,
               bz=19, bt=3.4, arch=2.3, btilt=-.2, brow=.4, nw=.92, nlen=-3, tip=17.5, bridge=7, upturn=2.2, bulb=.2, mw=22.5, ul=4.6, ll=7.2, smile=1.0,
               blush=.6),

    # ---- law enforcement and the military ----
    # 40s, tired detective: gaunt, broken nose, moustache
    "vance": F(jaw=.5, cheek=1.5, hollow=1.0, chin=1.1, chin_z=2, brow=1.4, ex=30.5, ew=13.8, eu=4.0, el=3.8, tilt=-1.0, hood=.8, bz=14.5, bt=4.8, arch=.6,
               btilt=-.6, nw=1.08, nlen=2, tip=22, bridge=12, hump=2.0, crook=2.6, mw=24, ul=4, ll=6.2, smile=-.5, nl=.7, bags=.95, lines=.5, crows=.4,
               frown=.4, beard="thick", hair=dict(line="widow", sweep=.02)),
    # 30s, square-jawed, pale grey eyes, straight level brows
    "rostova": F(width=.985, jaw=3.8, cheek=1.2, hollow=.45, chin=1.2, chin_w=1.15, ex=31, ew=14.2, eu=4.7, el=3.9, tilt=.9, lash=.55, bz=16, bt=3.6, arch=.5,
                 btilt=.6, brow=.8, nw=.88, nlen=.5, tip=20, bridge=11, mw=24, ul=3.8, ll=5.8, smile=-.5, frown=.45, nl=.12, lip_a=.6),
    # 60s, weathered, big walrus moustache, deep lines
    "miller": F(jaw=2.5, fat=.25, cheek=1.0, chin=1.0, chin_w=1.2, brow=1.55, ex=31.5, ew=13.2, eu=3.5, el=3.5, tilt=-1.4, hood=1.0, bz=14, bt=5.6, arch=1.6,
                btilt=-1.0, nw=1.2, nlen=3, tip=22, bridge=11.5, bulb=.6, mw=25, ul=3, ll=5.5, nl=.95, bags=.85, lines=.95, crows=.95, jowl=.55,
                beard="walrus", marks=[("sunspots",), ("ruddy", .2)]),
    # 30s, neat and narrow, smooth lids, thin mouth
    "chen": F(width=.975, jaw=-2, cheek=1.15, hollow=.45, chin=1.05, chin_w=.92, ex=31.5, ew=14.6, eu=3.7, el=3.4, tilt=1.8, mono=True, brow=.65, bz=18.5,
              bt=4.4, arch=1.0, btilt=1.0, nw=1.0, nlen=0, tip=17.5, bridge=7.5, mw=23, ul=3.8, ll=6, smile=-.2, frown=.35, nl=.18, lip_a=.55),
    # 20s, round cheeks, small chin, broad short nose, a scarred brow
    "tjenkins": F(width=1.01, jaw=-.5, fat=.4, cheek=1.35, hollow=0, chin=.8, chin_w=.92, chin_z=-2.5, ex=32.5, ew=15, eu=5.6, el=4.6, tilt=1.4, lash=.7, bz=18,
                  bt=4.0, arch=2.0, btilt=.6, brow=.5, nw=1.3, nlen=-2, tip=17, bridge=5.5, bulb=.4, mw=25, ul=8, ll=9.8, smile=.2,
                  marks=[("scar_brow", 1)]),
    # 50s, heavy, small eyes, a drinker's nose, double chin
    "hawkins": F(width=1.03, jaw=3.5, fat=1.0, cheek=.6, hollow=0, chin=.6, chin_w=1.1, chin_z=-2, brow=.9, ex=30, ew=12.8, eu=3.9, el=3.6, tilt=-.8, hood=.7,
                 bz=17, bt=3.6, arch=1.8, btilt=-.5, nw=1.35, nlen=.5, tip=22, bridge=9, bulb=1.0, mw=24, ul=3.2, ll=6, smile=-.3, nl=.65, bags=.8, jowl=.9,
                 dbl=1.0, lines=.35, marks=[("ruddy", .45), ("capillaries",)]),
    # 30s, huge jaw, cleft brow, flattened nose, red stubble
    "oconnor": F(width=1.03, jaw=6.5, cheek=1.2, hollow=.3, chin=1.35, chin_w=1.45, brow=1.9, ex=31, ew=13.6, eu=3.8, el=3.7, tilt=.2, hood=.7, bz=13.5, bt=5.0,
                 arch=.3, btilt=.2, nw=1.15, nlen=-.5, tip=19.5, bridge=9.5, crook=-1.8, mw=26, ul=3.6, ll=6.2, smile=-.6, frown=.7, nl=.3, beard="stubble",
                 marks=[("scar", (-.046, 1.640), (-.034, 1.622))]),
    # 30s, fine-boned, pointed chin, high cheekbones, long almond eyes
    "jpark": F(width=.96, jaw=-5, cheek_w=2, cheek=1.6, hollow=.6, chin=.9, chin_w=.65, chin_z=1, ex=31.5, ew=15, eu=4.6, el=3.6, tilt=2.6, hood=.1, lash=.7, bz=19.5,
               bt=3.4, arch=2.0, btilt=1.2, brow=.4, nw=.9, tip=18, bridge=8.5, mw=22.5, ul=5, ll=7, smile=.1, bow=1.3, lip_a=.8),
    # 40s, dark and hawkish: aquiline nose, joined brows, goatee
    "castellano": F(jaw=2.5, cheek=1.2, hollow=.55, chin=1.2, chin_w=1.05, brow=1.5, ex=30, ew=14.2, eu=4.7, el=4.0, tilt=-.2, hood=.45, bz=14.5, bt=6.2, arch=1.4,
                    btilt=0, b0=8.5, b1=48, nw=1.1, nlen=3, tip=24, bridge=14, hump=2.4, mw=25, ul=4.4, ll=7, nl=.45, bags=.4, lines=.3, beard="goatee",
                    marks=[("unibrow",)]),
    # 20s, broad smile, high round cheekbones, wide nose
    "washington": F(jaw=3, cheek=1.6, cheek_w=1.5, hollow=.4, chin=1.05, chin_w=1.2, brow=1.15, ex=33, ew=14.6, eu=4.6, el=3.7, tilt=.8, bz=17, bt=4.8, arch=1.6, nw=1.42,
                    tip=19.5, bridge=6, bulb=.5, mw=30, ul=6.4, ll=8.6, smile=2.2, teeth=2.7, nl=.45, crows=.15),

    # ---- the town ----
    # 40s, plump and friendly, crinkled eyes, blue shadow
    "linda": F(width=1.0, jaw=.5, fat=.75, cheek=.85, hollow=0, chin=.75, chin_w=.95, chin_z=-3, ex=31.5, ew=14.2, eu=5.2, el=4.0, tilt=-.8, lash=.9, bz=20.5, bt=2.6,
               arch=3.0, btilt=-.6, brow=.3, nw=1.0, nlen=-1.5, tip=18, bridge=7.5, bulb=.45, mw=25, ul=4.2, ll=6.4, smile=1.9, nl=.5, crows=.75, bags=.35, dbl=.5,
               lip_a=.95, blush=.75, marks=[("eyeshadow", "#8fa8d0", .55), ("gloss",)]),
    # 60s, big soft face, potato nose, bushy grey brows
    "kowalski": F(width=1.045, jaw=4.5, fat=.85, cheek=.8, hollow=0, chin=.85, chin_w=1.3, brow=1.35, ex=30.5, ew=12.8, eu=3.6, el=3.6, tilt=-1.6, hood=.95, bz=15.5,
                  bt=6.8, arch=1.6, btilt=-1.2, b0=12, nw=1.4, nlen=2.5, tip=23, bridge=10.5, bulb=1.2, mw=26, ul=2.8, ll=5.6, smile=.5, nl=.9, bags=.95, jowl=1.0,
                  dbl=.8, lines=.8, crows=.6, marks=[("ruddy", .3), ("capillaries",)]),
    # 50s, long scholar's face, sunken cheeks, grey beard
    "thorne": F(width=.955, jaw=-3, cheek=1.6, hollow=1.0, chin=1.0, chin_z=5, brow=1.2, slope=.3, ex=30, ew=13.6, eu=4.3, el=4.0, tilt=-1.0, hood=.65, bz=17.5, bt=4.2,
                arch=2.0, btilt=-.4, nw=.9, nlen=4, tip=23, bridge=13, hump=1.0, mw=23, ul=3, ll=5.4, nl=.6, bags=.7, lines=.75, crows=.45, beard="full",
                beard_grey=.6),
    # 30s, round face, thin drawn brows, dark liner, plum lips
    "bmorales": F(width=.99, jaw=0, fat=.6, cheek=1.15, hollow=0, chin=.85, chin_w=.85, chin_z=-2, ex=32, ew=15.2, eu=5.5, el=4.2, tilt=1.9, lash=1.0, bz=22.5, bt=1.6,
                  arch=4.2, btilt=.2, b0=15, brow=.3, nw=1.14, nlen=-1, tip=18, bridge=7, bulb=.4, mw=24, ul=6.6, ll=8.4, smile=.3, bow=1.3, lip_a=1.0,
                  marks=[("liner", "#0e0a0a"), ("eyeshadow", "#6a3a6a", .55), ("mole", -.019, 1.6115)]),
    # 40s, square and worn, flat broad cheeks, pitted skin
    "takahashi": F(width=1.015, jaw=4.5, cheek=1.25, hollow=.25, chin=1.0, chin_w=1.25, brow=.85, ex=32.5, ew=14, eu=3.6, el=3.7, tilt=.6, mono=True, bz=17.5, bt=4.6,
                   arch=.6, btilt=-.4, nw=1.2, tip=18, bridge=7, bulb=.3, mw=24.5, ul=3.8, ll=6, smile=-.6, nl=.55, bags=.85, lines=.4, beard="shadow", hair=dict(line="low"),
                   marks=[("acne",)]),
    # 50s, sharp and polished: thin nose, high brows, narrow chin
    "sterling": F(width=.955, jaw=-3.5, cheek=1.65, hollow=.8, chin=.95, chin_w=.72, chin_z=1.5, ex=30.5, ew=14.2, eu=4.6, el=3.6, tilt=1.4, hood=.55, lash=.8, bz=21,
                  bt=2.4, arch=3.4, btilt=.8, brow=.5, nw=.8, nlen=2, tip=21.5, bridge=12.5, hump=.6, mw=23, ul=3.0, ll=5.0, smile=-.4, nl=.5, crows=.55, lines=.25,
                  bags=.3, lip_a=.95, hair=dict(part=34, wave=.002), marks=[("eyeshadow", "#a080a4", .55)]),
    # 50s, warm grin, moustache, laugh lines
    "brooks": F(width=1.03, jaw=2.5, fat=.55, cheek=1.2, hollow=0, chin=.95, chin_w=1.25, brow=1.2, ex=32, ew=14, eu=4.2, el=3.6, tilt=-.8, hood=.55, bz=16.5, bt=4.4,
                arch=1.8, btilt=-.4, nw=1.45, nlen=1, tip=21, bridge=7.5, bulb=.75, mw=28, ul=5, ll=8, smile=1.9, teeth=2.2, nl=.85, crows=.7, lines=.45, bags=.4,
                jowl=.35, beard="thick", beard_grey=.3),
    # 40s, long-chinned redhead, pale lashes, freckles
    "omalley": F(width=.98, jaw=-.5, cheek=1.0, hollow=.35, chin=1.15, chin_w=.95, chin_z=3.5, ex=32, ew=14.2, eu=5.2, el=4.2, tilt=-.6, lash=.35, bz=19, bt=2.6, arch=2.4,
                 btilt=-.3, brow=.45, nw=.92, nlen=1.5, tip=20.5, bridge=10, upturn=.8, mw=25.5, ul=3.0, ll=5.4, smile=1.3, nl=.4, crows=.5, blush=.65),
    # 40s, thick features: heavy brows, great nose, blue jaw
    "pappas": F(width=1.02, jaw=5, fat=.2, cheek=1.0, hollow=.15, chin=1.15, chin_w=1.35, brow=1.8, ex=30.5, ew=13.8, eu=4.0, el=3.9, tilt=-.8, hood=.8, bz=14, bt=6.4,
                arch=1.0, btilt=-.6, b0=10.5, nw=1.32, nlen=3.5, tip=25, bridge=13, hump=2.8, bulb=.6, mw=27, ul=4.6, ll=7.6, smile=.5, nl=.6, bags=.6, lines=.45,
                beard="stubble"),
    # 40s, elegant oval, long neck of a face, lined full lips
    "wright": F(width=.955, jaw=-2.5, cheek=1.7, cheek_w=1, hollow=.6, chin=1.0, chin_w=.82, chin_z=2.5, ex=32, ew=15.2, eu=4.8, el=3.9, tilt=2.0, lash=.9, hood=.3, bz=20,
                bt=3.0, arch=3.2, btilt=.8, brow=.55, nw=1.12, nlen=.5, tip=19.5, bridge=8, mw=24.5, ul=6.2, ll=8.6, smile=.2, bow=1.2, lip_a=.9, nl=.25, hair=dict(part=-20),
                marks=[("lipliner", "#3e2014"), ("gloss",)]),
    # 19, lanky: narrow face, big ears of a boy, wispy chin
    "zimmerman": F(width=.94, jaw=-3.5, cheek=1.0, hollow=.75, chin=.8, chin_w=.75, chin_z=1.5, brow=.9, ex=30, ew=13.6, eu=4.0, el=4.2, tilt=-.8, hood=.6, bz=17, bt=3.4,
                   arch=1.2, btilt=-.4, nw=.92, nlen=2, tip=21.5, bridge=10, bulb=.5, mw=23, ul=4.4, ll=6.2, smile=-.2, bags=.5, beard="wispy",
                   marks=[("acne",)]),
    # 20, small round face, wide-set lined eyes, dark lips
    "maya": F(width=.965, jaw=-3.5, fat=.3, cheek=1.05, hollow=0, chin=.8, chin_w=.75, chin_z=-3, ex=33.5, ew=15.2, eu=5.4, el=4.3, tilt=2.2, mono=True, lash=.9, bz=20, bt=2.6,
              arch=1.6, btilt=1.0, brow=.25, nw=.98, nlen=-2.5, tip=15.5, bridge=5.5, bulb=.2, mw=20.5, ul=5.4, ll=7.0, smile=-.3, bow=1.5, lip_a=1.0,
              marks=[("liner", "#120c10")]),
    # 20s, chiselled: strong square jaw, chinstrap, sharp line-up
    "carter": F(jaw=4.5, cheek=1.45, hollow=.7, chin=1.3, chin_w=1.25, brow=1.25, ex=32, ew=14.4, eu=4.2, el=3.8, tilt=1.2, bz=15.5, bt=4.4, arch=1.0, btilt=.9, nw=1.2, nlen=.5,
                tip=20.5, bridge=8.5, mw=26, ul=6.6, ll=8.6, smile=-.1, beard="strap"),
    # 17, elfin: tiny pointed chin, button nose, big eyes
    "beaumont": F(width=.95, jaw=-5, fat=.2, cheek=1.0, hollow=0, chin=.75, chin_w=.6, chin_z=-3.5, ex=32.5, ew=15, eu=6.8, el=4.9, tilt=1.0, lash=.85, bz=20.5, bt=2.8, arch=2.6,
                  btilt=0, brow=.2, nw=.82, nlen=-3.5, tip=15.5, bridge=6, upturn=2.8, mw=20.5, ul=4.8, ll=7.2, smile=1.1, bow=1.3, blush=.75, lip_a=.9,
                  marks=[("gloss",)]),
    # 20s, lean, long dimpled cheeks, thick brows, soul patch
    "jmorales": F(width=.975, jaw=1, cheek=1.5, hollow=1.0, chin=1.1, chin_w=.95, chin_z=1.5, brow=1.1, ex=31, ew=14.8, eu=5.0, el=4.2, tilt=.6, lash=.6, bz=16, bt=5.8, arch=2.2,
                  btilt=.3, b0=11, nw=1.1, nlen=1.5, tip=21.5, bridge=11, mw=26, ul=5.6, ll=8, smile=.9, nl=.28, beard="soul"),
    # 20s, severe: razor cheekbones, ice-blue eyes, dark lips
    "ivanova": F(width=.95, jaw=-3, cheek_w=3, cheek=1.9, hollow=1.0, chin=1.05, chin_w=.75, chin_z=.5, ex=31, ew=15.2, eu=4.6, el=3.8, tilt=2.9, hood=.5, lash=.9, bz=17.5, bt=2.8,
                 arch=1.6, btilt=1.8, brow=.7, nw=.84, nlen=.5, tip=20, bridge=11.5, mw=23.5, ul=5.2, ll=7.4, smile=-.9, bow=1.2, lip_a=1.0, blush=.12,
                 marks=[("liner", "#151012")]),
    # 20, the quarterback: big straight grin, dimpled square chin
    "bmiller": F(jaw=4, cheek=1.2, hollow=.35, chin=1.35, chin_w=1.3, brow=1.1, ex=31.5, ew=14.2, eu=4.6, el=3.7, tilt=.8, bz=16.5, bt=4.6, arch=1.2, btilt=.5, nw=.98, tip=20,
                 bridge=11, mw=29.5, ul=3.8, ll=6.2, smile=2.0, teeth=2.3, lip_a=.95, nl=.4, blush=.45, hair=dict(sweep=.035, front=.018)),
    # 20s, oval, sculpted cheeks, wide full lips
    "jross": F(width=.985, jaw=-2, fat=.2, cheek=1.55, hollow=.2, chin=.95, chin_w=.9, ex=33, ew=15.6, eu=5.7, el=4.4, tilt=2.4, lash=1.0, bz=20.5, bt=3.2, arch=3.4, btilt=.8,
               brow=.4, nw=1.22, nlen=-1, tip=18, bridge=6, bulb=.3, mw=26, ul=8.6, ll=10.4, smile=.5, bow=1.2, lip_a=.95, marks=[("lipliner", "#2e1610"), ("gloss",)]),
    # 20s, long straight nose, strong soft brows, big dark eyes
    "patel": F(width=.98, jaw=-2, fat=.18, cheek=1.05, hollow=.1, chin=.9, chin_w=.88, ex=31, ew=15.4, eu=6.0, el=4.6, tilt=1.2, lash=.75, bz=18, bt=4.8, arch=2.6, btilt=.2, b0=10.5,
               brow=.55, nw=1.05, nlen=2.2, tip=21.5, bridge=11.5, hump=.8, mw=23.5, ul=5.6, ll=7.8, smile=.4, bags=.35, marks=[("mole", .031, 1.618)]),
    # 20s, outdoors: sun-reddened, scruffy beard, squint
    "novak": F(width=1.0, jaw=2, cheek=1.2, hollow=.55, chin=1.15, chin_w=1.1, brow=1.35, ex=31, ew=13.8, eu=3.6, el=3.3, tilt=.1, hood=.6, bz=14.5, bt=4.6, arch=.8, btilt=.2,
               nw=1.0, nlen=1, tip=21, bridge=11, hump=.8, mw=25.5, ul=3.4, ll=5.8, smile=.7, crows=.35, nl=.25, beard="beard",
               marks=[("sunburn", .4)]),
}

import archetype_faces  # noqa: E402
FACES.update(archetype_faces.add(F))
