"""Midnight Shift: the faces of the archetypes (archetypes.py), on the same genes as faces.py (F)."""


def add(F):
    return {
        # ---- arcane ----
        # 20s, long oval, hollow-cheeked, black-lined eyes, a small dark cupid's bow
        "vesper": F(width=.95, jaw=-4, cheek_w=1.5, cheek=1.6, hollow=.85, chin=.95, chin_w=.7, chin_z=1.5, ex=31.5, ew=15.4, eu=5.4, el=4.4, tilt=1.6, hood=.35, lash=1.0, bz=22, bt=1.5, arch=4.4, btilt=1.0, b0=14, brow=.3,
                    nw=.84, nlen=1, tip=19.5, bridge=10.5, mw=20.5, ul=5.4, ll=6.6, smile=-.5, bow=1.6, lip_a=1.0, blush=.02, marks=[("liner", "#0a080a"), ("eyeshadow", "#3a1a30", .75)]),
        # 30s, broad cheekbones, heavy-lidded, full plum mouth
        "crowe": F(width=.99, jaw=-1, cheek_w=2, cheek=1.7, hollow=.4, chin=1.0, chin_w=.9, ex=33, ew=15.2, eu=4.6, el=4.0, tilt=2.2, hood=.65, lash=.95, bz=19.5, bt=2.8, arch=3.2, btilt=1.0, brow=.6, nw=1.26, nlen=.5, tip=19.5,
                   bridge=7.5, bulb=.3, mw=25, ul=8.0, ll=9.8, smile=-.2, bow=1.3, lip_a=1.0, marks=[("liner", "#080608"), ("eyeshadow", "#5a2a7a", .6)]),
        # 19, round-cheeked pixie, wide-set eyes, button nose, black lips
        "aldana": F(width=.975, jaw=-3, fat=.45, cheek=1.0, hollow=0, chin=.75, chin_w=.78, chin_z=-3.5, ex=33.5, ew=15, eu=6.4, el=4.8, tilt=.4, lash=1.0, bz=20, bt=2.0, arch=1.4, btilt=-.4, brow=.25, nw=1.0, nlen=-3, tip=16, bridge=6,
                    upturn=1.8, mw=21.5, ul=5.8, ll=7.6, smile=-.6, bow=1.4, lip_a=1.0, blush=.1, marks=[("liner", "#0a080a"), ("eyeshadow", "#7a1420", .6), ("mole", -.021, 1.622)]),
        # 30, cadaverous: long jaw, deep eyes, a blade of a nose
        "graves": F(width=.955, jaw=-1, cheek_w=1, cheek=1.7, hollow=1.0, chin=1.25, chin_w=.9, chin_z=5, brow=1.35, ex=30.5, ew=14, eu=4.2, el=4.2, tilt=-.4, hood=.7, lash=.7, bz=15.5, bt=3.6, arch=1.0, btilt=1.2, nw=.88, nlen=3.5, tip=24, bridge=13,
                    hump=1.2, mw=24, ul=3.4, ll=5.4, smile=-.8, bags=.6, nl=.3, frown=.4, blush=0, marks=[("liner", "#0c0a0c"), ("eyeshadow", "#2a2230", .5)]),
        # 20s, soft romantic: rounded jaw, wistful downturned eyes, full lips
        "sable": F(width=.965, jaw=-2, fat=.15, cheek=1.2, hollow=.45, chin=.95, chin_w=.95, brow=.85, ex=32, ew=15, eu=5.4, el=4.4, tilt=-1.2, hood=.3, lash=.8, bz=18.5, bt=3.4, arch=2.4, btilt=-.4, nw=.95, nlen=1, tip=20.5, bridge=10.5, mw=22,
                   ul=5.6, ll=8.4, smile=-.3, bow=1.4, blush=.15, marks=[("liner", "#1a1016"), ("mole", .034, 1.612)]),

        # ---- engineering ----
        # 50s foreman: slab cheeks, squint, big grey moustache
        "kruger": F(width=1.03, jaw=4, fat=.45, cheek=1.0, chin=1.1, chin_w=1.3, brow=1.4, ex=31, ew=13.2, eu=3.6, el=3.4, tilt=-1.2, hood=.9, bz=15, bt=5.2, arch=1.0, btilt=-.8, nw=1.25, nlen=1.5, tip=22.5, bridge=11, bulb=.8, mw=26, ul=3, ll=5.6,
                    smile=.3, nl=.8, bags=.65, lines=.8, crows=.95, jowl=.5, dbl=.3, beard="walrus", marks=[("ruddy", .4), ("sunspots",)]),
        # 30s, strong chin, wry, freckle-free tan, wide mouth
        "delacroix": F(width=.98, jaw=2, cheek=1.35, hollow=.4, chin=1.2, chin_w=1.0, chin_z=1.5, ex=31.8, ew=14.6, eu=4.8, el=3.9, tilt=.8, lash=.5, bz=17.5, bt=4.0, arch=2.4, btilt=.6, brow=.6, nw=1.0, nlen=1.2, tip=20.5, bridge=11, hump=.9, mw=26.5,
                       ul=4.6, ll=7, smile=1.4, crook=.8, nl=.25, crows=.25, marks=[("sunburn", .25), ("scar", (.020, 1.572), (.027, 1.584))]),
        # 40s, massive: wide jaw, broad nose, gap-toothed grin
        "odell": F(width=1.05, jaw=5.5, fat=.5, cheek=1.25, hollow=0, chin=1.1, chin_w=1.4, brow=1.3, ex=33, ew=13.8, eu=4.2, el=3.7, tilt=.2, hood=.5, bz=16.5, bt=5.0, arch=1.4, nw=1.55, nlen=.5, tip=20.5, bridge=6.5, bulb=.9, mw=30, ul=6.6, ll=9.4,
                   smile=1.8, teeth=2.6, nl=.6, crows=.45, bags=.3, dbl=.4),
        # 40s, square, sooty, goatee
        "santos": F(width=1.02, jaw=3.5, fat=.3, cheek=1.3, hollow=.15, chin=1.0, chin_w=1.2, brow=1.2, ex=31, ew=14, eu=4.3, el=3.8, tilt=.4, hood=.5, bz=15.5, bt=5.4, arch=1.6, btilt=.2, b0=11.5, nw=1.28, nlen=1.5, tip=21, bridge=9.5, bulb=.5, mw=25.5,
                    ul=4.4, ll=7.2, smile=.2, nl=.5, bags=.55, lines=.3, beard="goatee", marks=[("sunburn", .2)]),
        # 20s, small neat face, single lids, determined
        "nguyen": F(width=.97, jaw=-3, fat=.2, cheek=1.3, hollow=.1, chin=.9, chin_w=.8, chin_z=-1.5, ex=32.5, ew=14.8, eu=4.4, el=3.8, tilt=2.2, mono=True, lash=.4, bz=18.5, bt=3.8, arch=1.4, btilt=.8, brow=.4, nw=1.05, nlen=-1.5, tip=16.5, bridge=6.5,
                    bulb=.2, mw=22.5, ul=4.8, ll=7, smile=.5, frown=.2),

        # ---- speed ----
        # 30s redhead: bony, sun-bitten, hollow runner's cheeks
        "rourke": F(width=.96, jaw=0, cheek=1.5, hollow=1.0, chin=1.15, chin_w=.95, chin_z=2, brow=1.0, ex=31, ew=13.8, eu=4.4, el=3.8, tilt=-.4, bz=17, bt=3.4, arch=1.4, nw=.96, nlen=1.5, tip=22, bridge=11.5, hump=1.0, mw=26, ul=3.4, ll=5.6, smile=1.0,
                    nl=.35, crows=.4, blush=.6, beard="stubble", marks=[("sunburn", .35)]),
        # 20s sprinter: long neck of a face, high forehead, sharp focus
        "okoro": F(width=.965, jaw=-1.5, cheek=1.75, cheek_w=1, hollow=.55, chin=1.05, chin_w=.85, chin_z=1, ex=32.5, ew=15, eu=4.8, el=3.9, tilt=2.0, lash=.6, bz=19, bt=3.0, arch=2.4, btilt=1.2, brow=.55, nw=1.24, nlen=-.5, tip=18.5, bridge=6.5, bulb=.25,
                   mw=25, ul=7.8, ll=9.6, smile=-.1, frown=.2, marks=[("gloss",)]),
        # 50s: apple cheeks, tanned, big smile lines
        "pell": F(width=1.0, jaw=.5, fat=.55, cheek=1.15, hollow=0, chin=.9, chin_w=.95, chin_z=-1, ex=31.8, ew=14, eu=4.6, el=3.6, tilt=-.6, hood=.5, lash=.85, bz=20, bt=2.4, arch=3.0, btilt=-.4, brow=.35, nw=.96, nlen=-.5, tip=19, bridge=9, upturn=1.2,
                  mw=28.5, ul=3.8, ll=5.8, smile=2.2, teeth=2.4, nl=.7, crows=.95, lines=.4, bags=.25, blush=.8, lip_a=1.0, marks=[("eyeshadow", "#60a8c8", .55)]),
        # 20s, long: high forehead, deep-set eyes, big straight nose
        "vukic": F(width=.98, jaw=2.5, cheek=1.35, hollow=.7, chin=1.25, chin_w=1.1, chin_z=4, brow=1.4, ex=30.5, ew=13.8, eu=4.2, el=3.7, tilt=0, hood=.55, bz=15, bt=5.0, arch=.8, btilt=.2, nw=1.02, nlen=3.5, tip=24.5, bridge=14, hump=1.0, mw=25, ul=4, ll=6.6,
                   smile=.2, beard="shadow", nl=.2),
        # 20, sporty: round eyes, dimpled small chin, bright grin
        "tran": F(width=.985, jaw=-1.5, fat=.25, cheek=1.35, hollow=0, chin=.9, chin_w=.95, chin_z=-2, ex=32.8, ew=14.6, eu=5.2, el=4.2, tilt=1.2, mono=True, lash=.45, bz=18, bt=3.6, arch=2.0, btilt=.2, brow=.35, nw=1.14, nlen=-2, tip=17, bridge=6.5, bulb=.4,
                  mw=27, ul=4.8, ll=6.8, smile=2.0, teeth=2.2, nl=.25, blush=.6),

        # ---- apothecary ----
        # 60s, patrician: long nose, thin lips, kind creased eyes
        "whitlock": F(width=.965, jaw=-1.5, fat=.15, cheek=1.35, hollow=.55, chin=1.0, chin_w=.85, chin_z=1.5, ex=31, ew=14, eu=4.4, el=3.8, tilt=-1.0, hood=.7, lash=.35, bz=19, bt=2.8, arch=2.8, btilt=-.4, brow=.5, nw=.9, nlen=2.8, tip=22.5, bridge=11.5,
                      hump=1.2, mw=24, ul=2.8, ll=4.8, smile=.7, nl=.75, crows=.9, lines=.7, bags=.6, jowl=.4, lip_a=.8),
        # 40s, bookish: large eyes, moustache, soft chin
        "banerjee": F(width=.985, jaw=-1, fat=.35, cheek=1.0, hollow=.15, chin=.85, chin_w=.95, chin_z=-1, brow=1.0, ex=31.2, ew=15, eu=5.4, el=4.6, tilt=-.2, hood=.4, bz=17.5, bt=5.4, arch=2.0, btilt=-.2, b0=11, nw=1.18, nlen=2.4, tip=22.5, bridge=11,
                      hump=.8, bulb=.5, mw=24.5, ul=4.6, ll=7, smile=.5, nl=.5, bags=.8, lines=.45, beard="thick"),
        # 40s, calm: smooth oval, broad brow, level gaze
        "adeyemi": F(width=1.0, jaw=1.5, cheek=1.5, hollow=.3, chin=1.05, chin_w=1.05, chin_z=1, brow=1.0, ex=32.6, ew=14.6, eu=4.4, el=3.8, tilt=.6, hood=.4, bz=17.5, bt=4.0, arch=1.6, nw=1.38, nlen=.8, tip=20, bridge=7.5, bulb=.4, mw=26, ul=6.4, ll=8.8,
                     smile=.4, nl=.4, crows=.25, bags=.45),
        # 30s, Nordic: wide pale face, light lashes, thin straight nose
        "lund": F(width=.99, jaw=1.5, cheek_w=1.5, cheek=1.45, hollow=.3, chin=1.05, chin_w=.95, ex=32.6, ew=14.4, eu=4.6, el=4.0, tilt=.4, lash=.2, bz=18.5, bt=2.8, arch=1.2, btilt=.4, brow=.5, nw=.84, nlen=.2, tip=19.5, bridge=11, mw=23.5, ul=3.6, ll=5.8,
                  smile=-.2, bags=.35, blush=.5, frown=.2),
        # 70, wizened: hook nose, sunken cheeks, wild brows
        "koenig": F(width=.955, jaw=-3, cheek=1.8, hollow=1.0, chin=1.2, chin_w=.8, chin_z=3, brow=1.35, slope=.3, ex=30, ew=14, eu=5.6, el=4.8, tilt=-.8, hood=.5, bz=19, bt=6.6, arch=3.6, btilt=1.2, nw=1.08, nlen=5, tip=26, bridge=14, hump=3.0, bulb=.4,
                    mw=26, ul=2.6, ll=4.8, smile=1.2, nl=1.0, bags=.95, lines=1.0, crows=.9, beard="trim", marks=[("sunspots",)]),

        # ---- sleuthing ----
        # 40s, hard-boiled: heavy stubble, creased, cleft jaw
        "malone": F(width=1.0, jaw=3.5, cheek=1.35, hollow=.6, chin=1.3, chin_w=1.15, chin_z=1.5, brow=1.55, ex=30.8, ew=13.6, eu=3.8, el=3.6, tilt=-.8, hood=.85, bz=14, bt=4.6, arch=.6, btilt=.2, nw=1.05, nlen=1.5, tip=22, bridge=12.5, crook=1.6, mw=25.5,
                    ul=3.4, ll=5.8, smile=-.4, nl=.6, bags=.8, lines=.6, crows=.4, frown=.6, beard="stubble", marks=[("scar", (-.030, 1.590), (-.022, 1.574))]),
        # 30s anchor: symmetrical, arched brows, scarlet smile
        "hart": F(width=.97, jaw=-1, cheek_w=1, cheek=1.55, hollow=.45, chin=.95, chin_w=.88, ex=31.8, ew=15.2, eu=5.3, el=4.1, tilt=1.8, lash=1.0, bz=20.5, bt=3.0, arch=4.0, btilt=.4, brow=.45, nw=.86, nlen=.2, tip=20, bridge=10.5, mw=26.5, ul=5.2, ll=7.4,
                  smile=1.4, teeth=1.8, bow=1.2, lip_a=1.0, blush=.65, marks=[("eyeshadow", "#9a7a5a", .5), ("lipliner", "#7a1020")]),
        # 60s: droopy, jowled, twinkling, salt-and-pepper stubble
        "fitch": F(width=1.02, jaw=2.5, fat=.7, cheek=.75, hollow=0, chin=.8, chin_w=1.1, chin_z=-.5, brow=1.2, ex=30.6, ew=13.4, eu=4.0, el=4.0, tilt=-1.8, hood=.9, bz=17, bt=5.8, arch=2.8, btilt=-1.2, nw=1.36, nlen=3, tip=24, bridge=10, bulb=1.3, mw=25,
                   ul=3, ll=6, smile=.9, nl=.95, bags=1.0, lines=.7, crows=.8, jowl=.9, dbl=.7, beard="stubble", marks=[("ruddy", .3)]),
        # 30s: poised, sculpted, sceptical brow
        "baptiste": F(width=.975, jaw=.5, cheek_w=1, cheek=1.6, hollow=.45, chin=1.05, chin_w=.92, ex=32.4, ew=14.8, eu=4.6, el=3.8, tilt=1.4, hood=.35, lash=.6, bz=19.5, bt=3.4, arch=3.0, btilt=1.4, brow=.6, nw=1.18, nlen=.8, tip=20, bridge=8.5, bulb=.2,
                      mw=24, ul=6.6, ll=8.6, smile=-.3, frown=.3, nl=.2, lip_a=.9),
        # 20s, eager: thin face, raised brows, crooked half-smile
        "yoon": F(width=.96, jaw=-1.5, cheek=1.2, hollow=.5, chin=.95, chin_w=.88, chin_z=1, brow=.75, ex=32, ew=14.4, eu=4.6, el=3.6, tilt=1.0, mono=True, bz=20, bt=4.4, arch=2.4, btilt=-.2, nw=1.02, nlen=.6, tip=19, bridge=8, mw=25, ul=4.2, ll=6.2, smile=1.3,
                  bags=.5, beard="shadow", nl=.15),

        # ---- faith ----
        # 60s, ruddy and gentle: soft jaw, white brows
        "doyle": F(width=1.0, jaw=1.5, fat=.4, cheek=1.1, hollow=.2, chin=.95, chin_w=1.1, brow=1.15, ex=31.2, ew=13.8, eu=4.4, el=3.7, tilt=-1.2, hood=.75, bz=17.5, bt=5.0, arch=2.2, btilt=-.8, nw=1.1, nlen=1.8, tip=22, bridge=11, bulb=.5, mw=24.5, ul=3, ll=5.2,
                   smile=.8, nl=.75, bags=.65, lines=.8, crows=.8, jowl=.45, marks=[("ruddy", .4)]),
        # 50s: plain, scrubbed, shrewd
        "agnes": F(width=.98, jaw=.5, fat=.35, cheek=1.1, hollow=.1, chin=.95, chin_w=.95, ex=31.2, ew=13.8, eu=4.6, el=3.8, tilt=-.4, hood=.55, lash=.15, bz=18, bt=3.0, arch=1.4, btilt=-.2, brow=.6, nw=1.0, nlen=.8, tip=20.5, bridge=10, mw=23, ul=2.8, ll=4.8,
                   smile=.4, nl=.6, bags=.5, lines=.55, crows=.65, blush=.6, lip_a=.5),
        # 40s: long bearded face, warm hooded eyes
        "rosen": F(width=.975, jaw=-1, cheek=1.25, hollow=.5, chin=1.0, chin_w=1.0, chin_z=2.5, brow=1.1, ex=30.8, ew=14.4, eu=4.8, el=4.2, tilt=-1.0, hood=.55, bz=17.5, bt=4.8, arch=2.2, btilt=-.6, nw=1.08, nlen=2, tip=22.5, bridge=11.5, hump=.8, mw=24, ul=3.8,
                   ll=6.4, smile=.6, nl=.45, bags=.6, lines=.5, crows=.6, beard="full", beard_grey=.25),
        # 40s: composed, straight-nosed, trimmed beard
        "rahman": F(width=.985, jaw=1.5, cheek=1.35, hollow=.35, chin=1.1, chin_w=1.05, brow=1.2, ex=31.4, ew=14.6, eu=4.6, el=3.9, tilt=.4, hood=.45, lash=.5, bz=16.5, bt=5.0, arch=1.8, btilt=.2, nw=1.06, nlen=1.8, tip=22.5, bridge=12.5, mw=24.5, ul=4.4, ll=7,
                    smile=.5, nl=.35, crows=.4, lines=.3, beard="beard", beard_grey=.2),
        # 40s: broad serene face, wind-reddened cheeks, crescent eyes
        "tenzin": F(width=1.03, jaw=1, fat=.35, cheek_w=2.5, cheek=1.7, hollow=0, chin=.9, chin_w=1.05, chin_z=-1, ex=33, ew=14.2, eu=3.8, el=3.2, tilt=1.4, mono=True, lash=.15, bz=19, bt=2.8, arch=2.0, btilt=-.2, brow=.4, nw=1.2, nlen=-.5, tip=17.5, bridge=6.5,
                    bulb=.4, mw=26, ul=4.4, ll=6.6, smile=1.5, nl=.5, crows=.7, blush=.85, lip_a=.5),

        # ---- fighting ----
        # 50s boxer: twice-broken nose, scarred brow, cauliflower scowl
        "brannigan": F(width=1.04, jaw=5, fat=.2, cheek=1.35, hollow=.35, chin=1.25, chin_w=1.4, brow=2.0, ex=30.6, ew=13, eu=3.2, el=3.4, tilt=-.8, hood=1.0, bz=13, bt=4.4, arch=.2, btilt=-.2, nw=1.4, nlen=0, tip=18.5, bridge=8, crook=3.4, bulb=.6, mw=26, ul=3,
                       ll=5.8, smile=-.7, nl=.8, bags=.8, lines=.75, crows=.6, frown=.8, jowl=.3, beard="stubble", marks=[("scar_brow", 1), ("ruddy", .4), ("scar", (.034, 1.636), (.046, 1.646))]),
        # 50s biker: meaty, sunburnt, a great blond beard
        "hollander": F(width=1.05, jaw=4, fat=.9, cheek=1.1, hollow=0, chin=1.0, chin_w=1.3, brow=1.5, ex=31, ew=13.2, eu=3.8, el=3.5, tilt=-.6, hood=.7, bz=15, bt=5.2, arch=1.0, btilt=-.2, nw=1.35, nlen=1.5, tip=23, bridge=10.5, bulb=1.0, mw=26, ul=3.4, ll=6.4,
                       smile=-.2, nl=.7, bags=.6, crows=.6, jowl=.4, beard="full", beard_grey=.35, marks=[("sunburn", .5)]),
        # 20s: wiry, sharp-chinned, sneering, wispy moustache
        "voss": F(width=.95, jaw=-1, cheek=1.6, hollow=.95, chin=1.1, chin_w=.78, chin_z=2, brow=1.2, ex=30.4, ew=13.8, eu=3.9, el=3.7, tilt=1.2, hood=.65, bz=14.5, bt=3.6, arch=.8, btilt=1.2, nw=.98, nlen=1, tip=21.5, bridge=10.5, crook=-1.4, mw=24.5, ul=3.4,
                  ll=5.6, smile=-.3, frown=.5, nl=.25, bags=.5, beard="wispy", marks=[("acne",), ("scar", (-.050, 1.655), (-.038, 1.628))]),
        # 30s: hard cheekbones, thick liner, split lip, cold stare
        "tate": F(width=.985, jaw=2.5, cheek_w=1, cheek=1.6, hollow=.6, chin=1.15, chin_w=1.0, ex=31.6, ew=14.8, eu=4.3, el=3.9, tilt=1.6, hood=.6, lash=.8, bz=16.5, bt=3.2, arch=1.4, btilt=1.8, brow=.9, nw=1.08, nlen=.2, tip=19.5, bridge=9.5, crook=1.4, mw=25, ul=5,
                  ll=7.4, smile=-.7, frown=.6, lip_a=.95, marks=[("liner", "#0c0a0a"), ("eyeshadow", "#2a2028", .55), ("scar_brow", -1), ("scar", (.016, 1.588), (.020, 1.600))]),
        # 30s: enormous, wide flat cheeks, soft eyes, heavy beard line
        "kahale": F(width=1.07, jaw=6, fat=.8, cheek=1.3, cheek_w=1.5, hollow=0, chin=1.0, chin_w=1.45, brow=1.35, ex=33.4, ew=14, eu=4.0, el=3.6, tilt=.6, hood=.6, bz=16, bt=5.6, arch=1.2, btilt=.4, nw=1.6, nlen=.8, tip=21, bridge=8, bulb=1.0, mw=28, ul=6.4, ll=9,
                    smile=-.1, nl=.35, dbl=.6, bags=.25, beard="beard"),

        # ---- the town ----
        # 20s: heart-shaped, sleepy, freckled, bored
        "keller": F(width=.975, jaw=-2.5, fat=.2, cheek=1.2, hollow=.1, chin=.9, chin_w=.82, ex=31.8, ew=14.6, eu=4.4, el=4.0, tilt=-.8, hood=.6, lash=.5, bz=18.5, bt=3.2, arch=1.6, btilt=-.3, brow=.4, nw=.98, nlen=.4, tip=19.5, bridge=9, upturn=1.0, mw=23, ul=5.0,
                    ll=7.6, smile=-.3, bow=1.1, blush=.45),
        # 20, square and sunny: perfect teeth, small eyes
        "whitmore": F(width=1.0, jaw=3.5, cheek=1.4, hollow=.55, chin=1.2, chin_w=1.15, chin_z=1, brow=1.0, ex=31, ew=13.6, eu=4.0, el=3.5, tilt=.4, bz=16, bt=4.0, arch=1.6, btilt=.6, nw=.9, nlen=.8, tip=21.5, bridge=12.5, mw=28, ul=3.4, ll=5.8, smile=1.6, teeth=2.6,
                      nl=.3, blush=.5),
        # 20s: full round cheeks, dimples, thick lashes
        "ruiz": F(width=1.0, jaw=-1.5, fat=.6, cheek=1.2, hollow=0, chin=.8, chin_w=.88, chin_z=-2.5, ex=32.2, ew=15.2, eu=5.9, el=4.4, tilt=1.4, lash=.95, bz=19, bt=4.2, arch=3.0, btilt=.2, brow=.35, nw=1.12, nlen=-1.2, tip=18, bridge=7.5, bulb=.4, mw=26, ul=6.2,
                  ll=8.2, smile=1.6, nl=.3, blush=.65, lip_a=.9),
        # 20s: long face, easy grin, wide-set eyes, thin moustache
        "bishop": F(width=.975, jaw=.5, cheek=1.35, hollow=.45, chin=1.05, chin_w=.95, chin_z=3, brow=1.0, ex=33.2, ew=14.4, eu=4.8, el=4.0, tilt=.4, bz=18, bt=4.4, arch=2.0, nw=1.3, nlen=1.2, tip=20.5, bridge=8, bulb=.3, mw=27, ul=6, ll=8.6, smile=1.5, teeth=1.6,
                    nl=.25, beard="pencil"),
        # 60s farmer: leathery, white chin beard, far-off squint
        "larson": F(width=1.01, jaw=2.5, cheek=1.35, hollow=.65, chin=1.15, chin_w=1.1, chin_z=2, brow=1.5, ex=30.8, ew=13.2, eu=3.3, el=3.2, tilt=-1.4, hood=.95, bz=14.5, bt=5.4, arch=1.4, btilt=-1.0, nw=1.15, nlen=2.8, tip=23.5, bridge=12.5, hump=1.4, bulb=.5,
                    mw=25, ul=2.6, ll=5, smile=.4, nl=.9, bags=.7, lines=1.0, crows=1.0, jowl=.35, beard="strap", marks=[("sunspots",), ("sunburn", .45)]),
        # 40s mum: soft, tired, crooked front smile
        "foster": F(width=1.0, jaw=.5, fat=.65, cheek=.95, hollow=0, chin=.85, chin_w=1.0, chin_z=-1.5, ex=31, ew=14.4, eu=4.8, el=4.0, tilt=-1.0, hood=.45, lash=.4, bz=19, bt=3.6, arch=2.6, btilt=-.6, brow=.35, nw=1.06, nlen=.6, tip=20, bridge=9, bulb=.6, mw=24.5,
                    ul=3.8, ll=6, smile=1.1, nl=.5, bags=.75, crows=.4, dbl=.4, lines=.25, blush=.55),
        # 19, raver: tiny chin, huge eyes, glitter
        "yamada": F(width=.965, jaw=-4, fat=.35, cheek=1.0, hollow=0, chin=.75, chin_w=.75, chin_z=-2.5, ex=33, ew=15, eu=6.2, el=4.8, tilt=1.6, mono=True, lash=.95, bz=21, bt=1.8, arch=2.8, btilt=.2, brow=.2, nw=.92, nlen=-3, tip=15.5, bridge=5.5, mw=20, ul=5.2, ll=7.4,
                    smile=1.0, bow=1.4, blush=.9, lip_a=.9, marks=[("eyeshadow", "#60c0f8", .75), ("gloss",)]),
        # 30s: pudgy, weak chin, overbite, earnest
        "shapiro": F(width=1.015, jaw=0, fat=.8, cheek=.75, hollow=0, chin=.45, chin_w=.9, chin_z=-3.5, brow=.8, ex=30.6, ew=13.8, eu=4.8, el=4.2, tilt=-.8, hood=.3, bz=18.5, bt=4.6, arch=2.4, btilt=-.8, nw=1.16, nlen=2, tip=23, bridge=10.5, bulb=.8, mw=23, ul=4.8,
                     ll=5.6, smile=.7, teeth=1.6, nl=.35, bags=.45, dbl=.7, blush=.6),
        # 40s waitress: knowing, painted, beauty spot
        "dupree": F(width=.975, jaw=0, cheek=1.45, hollow=.5, chin=1.0, chin_w=.85, chin_z=1, ex=31.4, ew=14.6, eu=4.6, el=3.9, tilt=.6, hood=.6, lash=1.0, bz=22, bt=1.7, arch=4.6, btilt=-.2, brow=.3, nw=.94, nlen=1, tip=20.5, bridge=10, mw=25.5, ul=4.6, ll=7, smile=1.0,
                    crook=.6, nl=.5, crows=.55, bags=.35, lip_a=1.0, blush=.7, marks=[("eyeshadow", "#4a90b8", .7), ("mole", .024, 1.606)]),
        # 20s: spaced-out surfer: long chin, sleepy grin, sunburnt nose
        "mckay": F(width=.965, jaw=-.5, cheek=1.2, hollow=.6, chin=1.15, chin_w=.9, chin_z=3.5, brow=.95, ex=31.6, ew=14, eu=3.7, el=3.6, tilt=-1.4, hood=.85, bz=18.5, bt=3.6, arch=2.4, btilt=-1.0, nw=1.02, nlen=.8, tip=21, bridge=10, bulb=.3, mw=27.5, ul=3.6, ll=6.2,
                   smile=1.8, nl=.25, blush=.4, beard="goatee", marks=[("sunburn", .5)]),

        # ---- marksmanship ----
        # 60s: a woodsman: weathered, one eye half shut from years of sighting, full grey beard
        "hutchins": F(width=1.03, jaw=2, fat=.55, cheek=1.0, hollow=.05, chin=.95, chin_w=1.15, brow=1.5, ex=30.6, ew=13.2, eu=3.4, el=3.5, tilt=-1.2, hood=.95, bz=15.5, bt=6.0, arch=1.6, btilt=-.6, nw=1.3, nlen=1.6, tip=23, bridge=10.5, bulb=1.1, mw=25, ul=2.8,
                      ll=5.4, smile=.5, nl=.85, bags=.9, lines=.85, crows=1.0, jowl=.3, beard="full", beard_grey=.7, marks=[("ruddy", .45), ("sunspots",)]),
        # 40s: long, sun-creased and lantern-jawed, a horseman's squint, thick moustache
        "calloway": F(width=.965, jaw=3, cheek=1.6, hollow=.85, chin=1.35, chin_w=1.05, chin_z=4, brow=1.45, ex=30.6, ew=14, eu=3.3, el=3.2, tilt=-.2, hood=.7, bz=15, bt=4.4, arch=.8, btilt=0, nw=.98, nlen=2.2, tip=23.5, bridge=13, hump=1.2, mw=25.5, ul=3.4,
                      ll=5.8, smile=.3, nl=.75, bags=.5, lines=.7, crows=1.0, frown=.3, beard="thick", marks=[("sunburn", .35)]),
        # 40s: brisk and freckled, snub nose, a competitor's level mouth
        "marsh": F(width=1.0, jaw=1.2, fat=.3, cheek_w=1.5, cheek=1.35, hollow=.1, chin=1.0, chin_w=1.0, chin_z=-.5, ex=32, ew=14.4, eu=4.4, el=3.8, tilt=.2, hood=.5, lash=.5, bz=18, bt=3.4, arch=2.2, btilt=.2, brow=.5, nw=1.02, nlen=-.4, tip=18.5, bridge=9, upturn=1.4,
                   mw=25.5, ul=3.8, ll=6.2, smile=.7, nl=.5, crows=.55, lines=.3, blush=.45, lip_a=.8, marks=[("freckles", 60)]),
        # 20s: long and clean-boned, wide pale eyes, wind-burnt cheeks
        "solberg": F(width=.97, jaw=1.8, cheek_w=2, cheek=1.7, hollow=.5, chin=1.1, chin_w=.92, chin_z=1.5, ex=33, ew=15, eu=4.8, el=3.9, tilt=1.0, hood=.3, lash=.35, bz=18.5, bt=3.2, arch=1.6, btilt=.8, brow=.55, nw=.88, nlen=1.0, tip=21, bridge=11.5, mw=24.5, ul=4.4,
                     ll=6.6, smile=.2, nl=.1, blush=.9, frown=.15),
        # 30s: broad and hard, straight heavy brows, trimmed beard, a nick through the lip
        "reyes": F(width=1.02, jaw=4, cheek=1.45, hollow=.45, chin=1.2, chin_w=1.25, brow=1.5, ex=31.6, ew=14, eu=4.0, el=3.6, tilt=.4, hood=.6, bz=14.5, bt=5.4, arch=.6, btilt=.4, nw=1.2, nlen=1.4, tip=22.5, bridge=11.5, crook=1.2, mw=26, ul=4.6, ll=7.2,
                   smile=-.3, nl=.45, bags=.4, frown=.4, beard="beard", marks=[("scar", (.014, 1.590), (.018, 1.606))]),
    }
