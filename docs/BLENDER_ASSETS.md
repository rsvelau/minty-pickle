# Blender assets to make

A running list of the models and clips the game still needs from Blender, in the order we need them, with what
each one must be. Started 2026-12-19 for the tutorial and its cutscenes (docs/TUTORIAL.md §5-6: the night, the
rescue, the homecoming at Home Base).

Every figure follows **docs/CHARACTER_RIGS.md** (the contract the game reads: names, scale, facing, bone
collections, clip names, `stride` / `events`, sockets, the export) and the budgets in **docs/ASSET_BUDGET.md**.
What's below is only what's particular to each asset. When one is done: drop the `.glb` where it says, add it to
`public/models/manifest.json`, run `tools/blender/check_model.py` on it, add its row to CHARACTER_RIGS.md
(Investigators / Monsters), and tick it off here. Then tell Claude: each P1 item needs a small hook in the
cutscenes or the board to be used (noted per item), and the scenes get re-checked with it.

Priorities (designer, 2026-12-19: P1 is everything the tutorial and its cutscenes need to look their best):
**P1** the tutorial night, the rescue and the homecoming. **P2** nice to have, only if the code-built versions fall
short. **P3** the rest of the roster (no date).

## P1 at a glance (make them in this order)

| # | Asset | File | Where it's seen | Until it exists |
|---|---|---|---|---|
| A | Malformed Werewolf, with 10 clips | `monsters/malformed-werewolf.glb` | The whole tutorial fight, the ambush, the rescue (two of them) | A blocky code-built figure |
| B | 10 cutscene clips for the shared investigator set | re-export `investigators/grunge.glb` (Mikey), `dylan.glb`, `monica.glb`, `susan.glb` first, then the rest | The rescue and the homecoming | Figures glide, stand or hold `Death`'s last frame |
| C | The ??? room's altar, close-up version | `props/altar-hero.glb` | The homecoming's last shot (Mikey stops before it) | Two plain boxes with a glowing panel |
| D | Hand props: a revolver and a flashlight | `props/revolver.glb`, `props/flashlight.glb` | Dylan's shot, Monica's light (and every hunt later) | Empty hands |
| E | Window glass burst | `props/glass-burst.glb` | The ambush: the wolf through the Bar's window | A white flash and a sound, no glass |

A and B matter most: they're on screen in almost every shot. C is the scene's closing image. D and E are small.

**All five done 2026-12-19** (built with Blender 5.3's `bpy` module on Linux, scripts in `tools/blender/`, each
in the manifest and checked; notes under each item). **Hooked in 2026-12-19** too: the cutscenes (and, for the hand
props, the board) use every one of them; each item's "Hooked" note says how. Each still falls back as listed when
its model or clip is missing.

---

## P1-A. Malformed Werewolf (`monsters/malformed-werewolf.glb`)

The tutorial's only monster, and two of them are in the rescue (one dead in the street, one that ambushes Mikey
and then runs from Dylan's shot). It's drawn in code now (`src/render/monsterModels.js`), which is the blocky
stand-in the designer flagged.

**Look.** A failed, half-turned wolf-man: the same family as the Werewolf (`monsters/werewolf.glb`) but smaller,
lopsided and wretched where the Werewolf is powerful. About **1.9 m** hunched (shorter than the Werewolf's 2.1 m;
roughly level with the investigators' heads).
- **Asymmetric**: a swollen, over-muscled **left** arm that hangs nearly to the ground with long claws; a
  withered, thin **right** arm held tucked to the chest. The left leg is a proper digitigrade wolf leg; the right
  is shorter, thinner and more human, so it limps.
- A **crooked spine** (a twist and a hump on the left shoulder), the head thrust forward and canted.
- **Patchy, mangy fur** over pale, sore-looking skin: fur on the left side, the back and the head; bare skin with
  tufts on the right arm, the right leg and the belly. Sparse, uneven ruff.
- A half-formed muzzle: too short, the jaw slightly out of line, uneven teeth. **Glowing eyes** like the
  Werewolf's (second material `eyes_glow`, emissive), but yellow-amber, not red, so the two read as different
  monsters.
- Clothes, what's left of them: torn jeans on the right leg only, a strip of shirt on the withered arm.
- Colours to keep from the stand-in: fur `#5a4636`, skin `#b49a86`, dark paws `#2e231b`, claws `#d8cfb8`.

**Rig.** Reuse the Werewolf's: `tools/blender/make_rig.py`, the `digitigrade` biped plan (30 bones, 4 sockets),
`rig["legs"] = "digitigrade"`, built hunched. The asymmetry is in the mesh and the weights, not extra bones.
`tools/blender/make_werewolf.py` is the template to copy.

**Clips** (`tools/blender/make_beast_anims.py` gives the Werewolf's set; re-time and re-pose them for the limp):

| Clip | Notes |
|---|---|
| `Idle` | Hunched, breathing hard, the withered arm twitching, the head jerking. 3 s. |
| `Walk` | In place, a **limp**: a long step on the good left leg, a short hop on the right. `stride` from the gait. |
| `Run` | In place, a **lopsided lope** that drops onto the big left arm every other stride (three-legged). It's what the wolf does when it bolts from Dylan's shot and when it runs Mikey down. `stride_run`. |
| `Hit` | A flinch: the whole body jerks away from the blow and the good arm comes up. 0.4 s. Used when Dylan's shot hits. |
| `Death` | Folds onto its side, the big arm sprawled. Ends lying flat, inside its footprint. The rescue uses this pose for the first wolf's body in the street. |
| `Attack_Close` | **The sucker punch**: a wind-up of the swollen left arm and a backhand swipe. `hit` at ~0.35 s. The tutorial's ambush uses it (Mikey turns into it). |
| `Leap` | **New clip, for the cutscene**: crouched, springs up and forward, arms out, lands in a crouch. About 1.0 s, **in place** (the game moves it along the arc). The ambush's jump out of the Bar's window. |
| `Vicious_Pursuit` | Its card ability: a lunge forward with both arms (the good one leading). |
| `Terrifying_Howl` | Rears up as far as the crooked spine lets it, head back, a broken, wavering howl. |
| `Lick_Wounds` | Hunches over the withered arm and licks it. |

When it's in, the cutscene's `Attack_Close`, `Hit` and `Run` pick it up by name (the code-built lunge and flinch
stop), and `Leap` gets hooked to the window jump. Budget: monster, ≤ 6,000 triangles, `shadow` ≤ 500, ≤ 600 KB.

> **Done 2026-12-19.** `tools/blender/make_malformed_werewolf.py` (mesh, texture, rig) and
> `make_malformed_anims.py` (the 10 clips). 2.13 m rig, 4,487 triangles + shadow 276, 353 KB; `stride` 1.22 m
> (the limp), `stride_run` 2.67 m (the lope); `hit` events in Attack_Close (0.35 s), Vicious_Pursuit, Terrifying_Howl,
> Lick_Wounds. The rig itself is reshaped for the asymmetry (longer, heavier left arm; short withered right arm; the
> right leg plantigrade, its IK targets moved to match), the weights follow. `Death` rolls onto its right side.
> `check_model.py`: 70 pass, 0 warn, 0 fail. In the manifest, so the board and cutscenes now load it in place of
> the code-built figure. Renders: `tools/blender/renders/malformed-werewolf/`.
>
> **Hooked.** The rescue asks for `Attack_Close` by name (it asked for `Attack`, which fell back to the code-built
> lunge), `Hit` and `Run` (by speed) as before, and `Leap` plays as the wolf comes out of the Bar's window, the arc
> starting 0.2 s in (after the crouch); the scene can now `place` a figure up in the window (`lift`).

## P1-B. Cutscene clips (the shared investigator set)

Every investigator shares one skeleton and one set of clips (CHARACTER_RIGS.md §1), so these join the shared set.
Re-export the four starters first, they're the only ones in the cutscenes: **Mikey** (`investigators/grunge.glb`;
the manifest maps `mikey` to it), **Dylan** (`dylan.glb`), **Monica** (`monica.glb`), **Susan** (`susan.glb`). The
rest of the roster can follow whenever (`tools/blender/` builds the set for all of them). All clips are **in place**
(the game moves the figure); looping ones repeat their first frame at the end. Until a clip exists the game falls
back as noted, so they can arrive one at a time.

| Clip | Who uses it, where | Notes | Until then |
|---|---|---|---|
| `Drag_Pull` | Susan (rescue), Dylan and Susan (homecoming): hauling Mikey | The rescuer **walks backward**, bent at the waist, both hands low in front as if holding someone under the arms. Loops; one cycle = two short, effortful steps. Add `stride_drag` (metres per cycle) to the `rig` custom properties so the feet don't slide. Two people use it side by side (one at each shoulder), so keep the hands close to the body's midline-to-side, ~0.4 m apart. | `Walk`, moving backward |
| `Dragged` | Mikey, being hauled (rescue, homecoming) | Lying on the back, the shoulders lifted off the ground as if held under the arms (the rescuers' hands at the armpits, ~0.5 m behind the head), arms limp and raised, heels on the ground, the head lolling. Loops: a little sway, the heels bumping. Starts from the end of `Death` (the cutscene blends from it). | `Death`'s last frame, sliding |
| `Startle_Turn` | Mikey, as the second wolf reaches him (the ambush) | A sharp half-turn over the right shoulder, arms coming up to guard. 0.4 s. Plays straight into `Death`. | A plain turn |
| `Aim_Pistol` | Dylan, "I have a clear shot!" | Two-handed pistol aim, held: the start of `Shoot_Pistol` frozen at full extension, a little breathing. Loops. `Shoot_Pistol` follows it. Holds the revolver (D) in `socket_hand_R`. | `Idle` |
| `Flashlight_Raise` | Monica, as her light comes on over Mikey | Raises the flashlight hand (`socket_hand_L`) to shoulder height and sweeps it once across the ground ahead. ~1 s, holds the end. The beam stays code-built and follows the socket. | `Idle` |
| `Kneel_Check` | Susan, "He's still alive" | Drops to one knee beside someone lying down, two fingers to the neck. ~1.2 s in, holds the last frame. | `Idle` |
| `Kneel_Rise` | Susan, before the drag | Back up from `Kneel_Check` to standing. 0.8 s. | (a cut) |
| `Press_Button` | Monica, at Home Base's gate | Reaches out at chest height and presses a wall button with the right hand, a small push, back. 0.8 s. | `Use` |
| `Lie_Rest` | Mikey, laid up on the cot through the three-day time lapse | Lying on the back, head on a pillow, one arm across the chest: slow breathing, a shift or two, a turn of the head. Loops ~6 s. Starts from `Death`'s end pose so it can blend in. The time lapse plays it sped up, so small, slow moves read best. | `Death`'s last frame |
| `Stumble_Walk` | Mikey, out of the Dormitory and into the ??? room | A weak, unsteady walk: a hand pressed to the ribs, short uneven steps, a lurch every second step, the head down. Loops; add `stride_stumble` to `rig`. | `Walk`, swayed by the game |

Line up the drag: when a rescuer stands 0.6 m behind the dragged one's head, facing the same way, their hands
should sit at his armpits. The cutscene places them that way (at the home's 1.7x scale it scales the gap too).

> **Done 2026-12-19.** The ten clips are in the shared set (`make_rig.py` `CUTSCENE_CLIPS`, poses in
> `make_test_anims.py`); Mikey, Dylan, Monica and Susan re-exported with them (25 clips, 371-391 KB each, under
> 450; `check_model.py` 110 pass, 0 warn, 0 fail each). `stride_drag` (~0.81 m for Mikey) and `stride_stumble`
> (~0.99 m) are on each `rig`. The rest of the roster picks them up on its next rebuild.
> **The drag line-up differs from the plan:** with the rescuer bent over and the hands low (0.6 m off the ground)
> at the armpits, the rescuer's origin stands **1.21 m behind the dragged figure's origin** (about 0.25 m past the
> top of his head), facing the same way, not 0.6 m. The two rescuers' hands are 0.34 m apart, so one at each
> shoulder sit ~0.35 m to either side. Scale both by the figure's size at the homecoming (1.7x).
> Also: the hold clips now keep each socket exactly where it's aimed (the wrist bends round the grip), which is
> what puts the revolver's barrel and the flashlight's beam where the clip points them; `Idle`'s low-ready
> flashlight changed slightly with it.
>
> **Hooked.** `Character.loop(clip)` holds a looping clip in place of Idle / Walk (blending in from Death's last frame
> too, timed by `stride_drag` / `stride_stumble` while moving), and `play(clip, { hold })` keeps a one-shot on its
> last frame until the next clip or a move. In the scenes (`app/cutsceneSteps.js`: the `pose` step, `anim ... hold`,
> `move ... clip`): the drag step puts the rescuers in `Drag_Pull` and the dragged in `Dragged` and uses the line-up
> above (1.21 m, 0.35 m to a side), and the rescue's end is now a drag by Susan; Mikey's `Startle_Turn` into the
> blow; Dylan's `Aim_Pistol` through his line and the shot; Monica's `Flashlight_Raise` as her light comes up; Susan's
> `Kneel_Check` for "He's still alive" and `Kneel_Rise` before the drag; Monica's `Press_Button` at the gate (falls
> back to `Use`); `Lie_Rest` on the cot (3x for the time lapse); `Stumble_Walk` out of the Dormitory and to the altar
> (the game's own sway steps aside when it plays).

## P1-C. The ??? room's altar, close-up (`props/altar-hero.glb`)

The homecoming now ends on Mikey standing before the altar in the ??? room (factory plot `hbAltar`, its sign reads
"???"), lit purple; the camera is a few metres behind his shoulder. Today it's two plain boxes, four stubby posts and
a glowing panel (`src/render/factoryProps.js B.hbAltar`): fine from the board's height, not in close-up.

**Look.** Something old that was here before the factory was built round it: a long, low **stone altar block**
about **4.2 m x 2.2 m x 1.3 m** (Home Base's people are drawn 1.7x, so this is a waist-high altar to them), with a
**thick capstone slab** (4.6 x 2.6 x 0.25 m) overhanging it. Rough-hewn, weathered dark grey-violet stone
(`#2a2630` block, `#3a3440` slab), chipped edges, a crack across the slab, lichen at the foot. **Carved glyphs** in
the slab's top face in a 2.6 x 1.6 m panel, and down the block's front; the glyphs are a separate mesh or material
(`glyph_glow`, emissive purple `#a060ff`) so the game can make them flicker and pulse. Four **standing stones** at
the corners (about 3 m apart along, 2 m across; 0.35-0.5 m thick, 2.6-3.0 m tall, uneven), leaning slightly.
Scattered candle stubs and old wax on the slab, a few factory things left on it (a rusted wrench, a tin cup).
Leave the meaning open: no recognisable religious symbols.

**Export.** Origin at the centre of the block's foot, faces +X (the front, glyphs on the front face, toward +X;
ASSET_BUDGET.md rule 7), metres. Cutscene-only (the board keeps its cheap version), so over budget is fine: up to
~20k triangles, one 1024 px texture plus the emissive glyph map. **Hook:** the cutscene set swaps it in near the
camera, as it does the van (`heroProps.js` / `cutsceneSet.js`).

> **Done 2026-12-19.** `tools/blender/make_altar_hero.py`: 3,386 triangles (217 glyph quads on `glyph_glow`),
> one tileable 1024 px stone texture under vertex tints, a box `shadow`; 280 KB. The capstone is two pieces split
> by a jagged crack, the +Y piece sunk 2 cm. **The standing stones** stand just outside the slab's corners (5.4 m
> apart along, 3.4 m across): "3 m along, 2 m across" would put them inside the 4.6 x 2.6 m slab.
> `check_model.py` flags the triangles per space and the 1024 px texture, both allowed for this cutscene-only prop.
>
> **Hooked.** The board's altar stones and glyph panel are their own group, `hbAltarStone` (`factoryProps.js`), so the
> cutscene set (`cutsceneSet.js`) hides them and stands the close-up in their place when a camera is near; its
> `glyph_glow` gets its own material there and breathes, with a faint flicker. The board keeps its cheap version.

## P1-D. Hand props: revolver and flashlight

The sockets are in every investigator rig already (`socket_hand_R` for the weapon in use, `socket_hand_L` for the
flashlight; CHARACTER_RIGS.md, "Attachment points") but nothing is held yet, so Dylan "shoots" with empty hands and Monica's beam
comes out of her fist. Two small models, parented to the socket by the game:

| Asset | File | Notes |
|---|---|---|
| Revolver | `props/revolver.glb` | A worn six-shot service revolver, ~0.28 m long, dark blued steel, a wooden grip. Origin at the grip where the palm closes, the barrel along **+Z** (out of the hand, the socket's forward). ≤ 800 triangles. |
| Flashlight | `props/flashlight.glb` | A long metal police-style flashlight, ~0.3 m, black with a ribbed grip, the lens a separate material (`lens_glow`, emissive) at the +Z end. Origin where the hand grips it, the lens along **+Z**. ≤ 600 triangles. The beam stays code-built, from the lens. |

**Hook:** the game parents them at the sockets (the revolver only while a pistol skill or the rescue's aim plays).
Worth it beyond the tutorial: every hunt's flashlight and revolver use them.

> **Done 2026-12-19.** `tools/blender/make_hand_props.py`: revolver 254 triangles, 11 KB; flashlight 586
> triangles (the lens on `lens_glow`), 24 KB. One mesh each, colours in `Col`, no `shadow` (too small to cast).
> **Axes, checked in three.js against Mikey's Aim_Pistol and Flashlight_Raise:** parent the model straight to the
> socket bone, no extra rotation: its +Z (glTF +Y) runs along the socket's Y, down the barrel and out of the lens.
> The revolver's top (sights, hammer) faces the back of the right hand, Blender (-0.707, -0.707, 0) in the
> model: in the socket's frame the back of the hand is (-0.707, 0, 0.707). `check_model.py` flags "origin at the
> base" (they're held at the grip, as asked).
>
> **Hooked** (`render/handProps.js`). On the board every animated investigator holds the flashlight in
> `socket_hand_L` (the code-built beam now starts at its lens) and the revolver in `socket_hand_R`, shown only while
> `Aim_Pistol` or `Shoot_Pistol` plays. In the rescue Dylan carries the revolver and Monica the flashlight (the
> scene's `carry`).

## P1-E. Window glass burst (`props/glass-burst.glb`)

The ambush: the second wolf bursts out through the Bar's window (the Glass Broken Outward clue). Today there's a
white flash and a smash sound, but no glass. **20-30 separate shards** (each its own object, or one bone each),
flat irregular triangles and slivers 5-30 cm across, clear glass with a faint blue edge tint, arranged flat in the
plane of a 1.2 m x 1.5 m window pane (origin at the pane's centre, the pane facing +X). Plus a frame-sized **jagged
remnant** (glass teeth left in the frame) as one more object. ≤ 1,500 triangles total. **Hook:** the game throws
the shards outward along the wolf's leap and leaves the remnant in the frame.

> **Done 2026-12-19.** `tools/blender/make_glass_burst.py`: 30 shards (`shard_01`..`shard_30`, 9-31 cm: radial
> cracks and three rings round an impact point a little off centre) and `remnant`, 588 triangles, 63 KB. Each
> shard is a 6 mm plate whose **origin is its own centre** (its object position is the offset from the pane's
> centre), so the game can spin it in place as it throws it. Glass is a dark solid colour with pale blue-green cut
> edges (no transparency, ASSET_BUDGET.md rule 3). `check_model.py` flags the separate objects and their
> unapplied positions: both deliberate.
>
> **Hooked** (`render/glassBurst.js`). The rescue's cast has it (`model: 'glass-burst'`) a hand outside the Bar's
> window, stretched to 2.4 x 2.2 m (the board's storefront glass is far bigger than 1.2 x 1.5 m); as the wolf leaps the
> shards fly out along the leap, spread from the impact, tumble and land flat in the street over 1.4 s, and the
> remnant stays in the frame.

---

## P2. Set pieces (props, optional)

The cutscenes' set pieces near the camera are already high-detail copies made in code (`src/render/heroProps.js`:
the van, the wrecked car, barricades, cones, lamp posts, stop signs, Home Base's roller shutter, the Dormitory's
cot). These are only worth doing in Blender if the code versions fall short once the figures are finished:

| Asset | File | Notes |
|---|---|---|
| Rescue van | `props/van-hero.glb` | The crew's van: a 1970s-80s boxy passenger van, two-tone cream and brown with an orange stripe, rust and dirt, roof rack with a tarp and a ladder, spare tyre on the back, plate "HWB 427", a sliding door on the passenger side (+Z when facing +X) as its own object so it can open. Faces +X (props rule: ASSET_BUDGET.md rule 7). Cutscene-only, so over the board's budget: up to ~50k triangles, a 1024 px texture. |
| Cot | `props/cot-hero.glb` | The Dormitory's iron-framed cot with a mattress, pillow and an army blanket, at the home's 1.7x scale (3.6 m x 1.6 m, mattress top 0.95 m). Only if the code one looks off once `Lie_Rest` is in. |

## P3. The rest of the roster

41 of the 55 monster cards are still drawn in code. None block the tutorial. In star order, the 1-star ones first
(they're the base the designer is building out): Goblin, Shade, Barghest Whelp, Night Foal, Lantern Man, Kappa,
Duppy, Pontianak, Gremlin, Kelpie. Then the rest (`node -e` over `src/game/cards/monsters.js` against the
manifest lists them). Each gets its own section here, with its card's look, when it's next.
