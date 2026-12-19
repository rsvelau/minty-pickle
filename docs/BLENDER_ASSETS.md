# Blender assets to make

A running list of the models and clips the game still needs from Blender, in the order we need them, with what
each one must be. Started 2026-12-19 for the tutorial and its rescue cutscene (docs/TUTORIAL.md §5).

Every figure follows **docs/CHARACTER_RIGS.md** (the contract the game reads: names, scale, facing, bone
collections, clip names, `stride` / `events`, sockets, the export) and the budgets in **docs/ASSET_BUDGET.md**.
What's below is only what's particular to each asset. When one is done: drop the `.glb` where it says, add it to
`public/models/manifest.json`, run `tools/blender/check_model.py` on it, add its row to CHARACTER_RIGS.md
(Investigators / Monsters), and tick it off here.

Priorities: **P1** the tutorial and its rescue can't look finished without it. **P2** makes the rescue better.
**P3** the rest of the roster (no date).

---

## P1. Malformed Werewolf (`monsters/malformed-werewolf.glb`)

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

## P1. Dragging (two new investigator clips)

At the end of the rescue Susan drags Mikey toward the van. Today both just glide. Every investigator shares one
skeleton and one set of clips (CHARACTER_RIGS.md §1), so these join the shared set: every investigator's `.glb`
is re-exported with them (`tools/blender/` builds the set for all of them).

| Clip | Notes |
|---|---|
| `Drag_Pull` | The rescuer **walks backward**, bent at the waist, both hands low in front as if holding someone under the arms. Loops, **in place** (the game moves her backward along the path). One cycle = two short, effortful steps. Add `stride_drag` (metres per cycle) to the `rig` custom properties so her feet don't slide. |
| `Dragged` | The one being dragged: lying on the back, the shoulders lifted off the ground as if held under the arms (hands of the rescuer at the armpits, ~0.5 m behind the head), arms limp and raised, heels on the ground, the head lolling. Loops, in place, a little sway and the heels bumping. Starts from the end of `Death` (the cutscene blends from it). |

Line the two up: when the rescuer stands 0.6 m behind the dragged one's head, facing the same way, her hands
should sit at his armpits. The cutscene will place them that way.

## P2. Rescue and homecoming extras (investigator clips)

Small one-shots and loops that make the rescue and the homecoming read better. Each falls back to `Idle` until it exists.

| Clip | Who uses it now | Notes |
|---|---|---|
| `Kneel_Check` | Susan, "He's still alive" | Drops to one knee beside someone lying down, two fingers to the neck, holds. ~1.2 s in, then holds the last frame. |
| `Kneel_Rise` | Susan, before the drag | Back up from `Kneel_Check` to standing. 0.8 s. |
| `Flashlight_Raise` | Monica, as her light comes on | Raises the flashlight hand (`socket_hand_L`) to shoulder height and sweeps it once. ~1 s, holds. The light and beam stay code-built and follow the socket. |
| `Aim_Pistol` | Dylan, "I have a clear shot!" | Two-handed pistol aim, held: the start of `Shoot_Pistol` frozen at full extension. Loops (a little breathing). `Shoot_Pistol` follows it. |
| `Startle_Turn` | Mikey, as the wolf reaches him | A sharp half-turn over the right shoulder, arms coming up. 0.4 s. Plays into `Death`. |
| `Press_Button` | Monica, at Home Base's gate | Reaches out at chest height and presses a wall button with the right hand, a small push, back. 0.8 s. (Uses `Use` until then.) |
| `Lie_Rest` | Mikey, laid up on the cot (the homecoming) | Lying on the back, head on a pillow, one arm across the chest: slow breathing, a shift or two. Loops ~6 s. Starts from the end of `Death`'s pose so it can blend in. (Holds the last frame of `Death` until then.) |
| `Stumble_Walk` | Mikey, out of the Dormitory | A weak, unsteady walk: a hand pressed to the ribs, short uneven steps, a lurch every second step, the head down. Loops, in place; add `stride_stumble` to `rig`. (The cutscene sways the plain `Walk` until then.) |

## P2. Set pieces (props, optional)

The rescue's set pieces near the camera are already high-detail copies made in code (`src/render/heroProps.js`:
the van, the wrecked car, barricades, cones, lamp posts, stop signs). These are only worth doing in Blender if
the code versions fall short once the figures are finished:

| Asset | File | Notes |
|---|---|---|
| Rescue van | `props/van-hero.glb` | The crew's van: a 1970s-80s boxy passenger van, two-tone cream and brown with an orange stripe, rust and dirt, roof rack with a tarp and a ladder, spare tyre on the back, plate "HWB 427", a sliding door on the passenger side (+Z when facing +X) as its own object so it can open. Faces +X (props rule: ASSET_BUDGET.md rule 7). Cutscene-only, so over the board's budget: up to ~50k triangles, a 1024 px texture. |
| Window glass burst | `props/glass-burst.glb` | 20-30 separate shards (each its own object, or one bone each) for the ambush's window. The game throws them along the wolf's leap. |

## P3. The rest of the roster

41 of the 55 monster cards are still drawn in code. None block the tutorial. In star order, the 1-star ones first
(they're the base the designer is building out): Goblin, Shade, Barghest Whelp, Night Foal, Lantern Man, Kappa,
Duppy, Pontianak, Gremlin, Kelpie. Then the rest (`node -e` over `src/game/cards/monsters.js` against the
manifest lists them). Each gets its own section here, with its card's look, when it's next.
