# Skill animations: the plan

How every player skill in the game gets its own Blender animation, and a prop in the hand, so you can tell at a glance
what someone did. Written 2026-12-19 to direct the work: what to build, in what order, how each piece is built and
checked, and when it's done. It follows **docs/CHARACTER_RIGS.md** (the rig contract: bone names, sockets, clip
rules, the export) and **docs/ASSET_BUDGET.md** (sizes). Tick items off here as they land.

## 1. Where we are

- **What counts as a player skill:**
  - **177 Equipment skills** on 113 cards (78 common, 17 uncommon, 11 rare, 7 legendary).
  - **About 30 board actions**: investigate, take from a Care Package, give, hide, force a door, and the monster
    verbs (seal, ward, unstick, calm, coin, bow, erase, linchpin, fix, look, cut, shut, burn, lead, answer, scatter).
  - **6 active field synergies.**
  - **The TOC's skills** (Ping, Sanctify, Pillar, and the TOC synergies that act on a hunter).
  - Characters have no skills of their own; their stats only change numbers.
- **What plays today:**
  - `src/play/skillAnims.js` sorts all 177 skills into **8 generic clips**: `Melee_Swing` 59, `Cast` 44, `Use` 39,
    `Shoot_Long` 13, `Melee_Stab` 11, `Shoot_Pistol` 5, `Throw` 4, plus `Reload`.
  - Those clips are placeholder motion from `tools/blender/make_test_anims.py`.
  - Hands are empty in play. The revolver and flashlight models exist, but only the cutscenes use them.
  - Board actions and synergies play nothing at all.
- **Budget pressure:** every investigator `.glb` already carries 25 clips at 371–434 KB of its 450 KB budget. New
  clips can't go into the 36 figure files (decision D1).

## 2. Goal and done-ness

Every Equipment skill, board action and active synergy plays a clip chosen for it, with the item in hand where it
has one. The clip reads at board distance and in the attack close-up, and lands its blow on the clip's `hit` time.

The work is done when all of these hold:
- the mapping test passes (every skill and action maps to a clip that exists, with a fallback);
- the review screen (§5, step 0.4) shows every clip on a figure with its prop;
- the contact sheets have been looked at;
- `npm test` passes and the budgets hold;
- the designer has seen both editions.

## 3. Decisions

- **D1. One shared clip library, not 36 re-exports.**
  - All investigators share one skeleton, so the skill clips go in one file: `investigators/skill-clips.glb`
    (armature and clips, no mesh).
  - It's loaded once, and its clips are bound to every investigator by bone name: three.js `AnimationMixer` binds
    tracks by node name, so a clip made on one rig plays on any clone with the same bone names.
  - The figure files keep their 25 clips. When both have a clip, the library's wins.
  - Estimate: about 54 clips at about 6 KB each after compression (Mikey's 25 clips came to about 150 KB), so the
    file comes to roughly 300–350 KB. It gets its own budget line: **≤ 400 KB**, raised to **≤ 450 KB** on 2026-12-20 when ground contact keyed the
    feet and toes in every clip (409 KB).
  - Investigators move in three styles (male, female, tactical). Skill clips are style-neutral at first; a per-style
    library is a later option, not a need.
- **D2. Clips by motion, not by card.**
  - A clip is a kind of motion (an overhead chop, a two-hand bat swing, holding a holy item out). §4's table puts
    each of the 177 skills on one of **42 skill clips** (plus "none" for Fencing Shoes' Lunge).
  - About 10 are signature one-offs (the chainsaw, the harpoon's reel, the bow).
  - The table moves into code as `CLIP_OF` in `src/play/skillAnims.js`, keyed `card id:skill name`, with a test that
    every skill on every card has an entry. The current rules (`LONG_GUNS`, `STABS`…) stay only as the fallback for
    cards added later.
- **D3. Every new clip falls back to an existing one** (§4's last column), so a figure missing it still moves as
  today. `resolveClip` gets the new links.
- **D4. Props by family, in one kit file.**
  - About 30 low-poly families (a knife, a two-hand haft, a long gun, a bottle, a book…), each ≤ 600 triangles.
  - They're named nodes in one `props/hand-kit.glb` (≤ 250 KB), fetched once and cloned by node name.
  - Each card maps to a family, a hand and a tint (`HAND_PROP_OF` in `src/render/handProps.js`), so the Weathered
    Machete and the Cavalry Sabre share a blade shape in different colours.
  - The 7 legendaries get their own shapes in Phase 5.
  - The existing `revolver.glb` and `flashlight.glb` join the kit (kept as files for the cutscenes).
- **D5. When a prop shows.**
  - A skill's prop appears at the start of the clip and goes away after it ends (0.2 s after), or at its
    `release` event if it's thrown.
  - Nobody carries weapons on their body yet (open question 2).
  - The left-hand flashlight from `Idle` / `Walk` hides while a two-hand clip plays (open question 1).
- **D6. Clip events.** Besides `hit` (the blow lands), two optional new events in the rig's `events` JSON:
  - `release`: a thrown thing leaves the hand; the projectile starts there.
  - `light`: a light comes on (lantern, flare, Hand of Glory).

  The game reads them like `hit` (`src/play/play.js` `equipUse`).

## 4. The skill clips (every Equipment skill)

Lengths are seconds at 24 fps. **Hit** is when the blow lands (or the effect fires), as a fraction of the length.
Every clip starts and ends near `Idle` so the 0.15 s cross-fades are clean. Hands: R, L or 2 (both).

### 4.1 What each clip is

| Clip | Motion (what must read) | Len | Hit | Hands | Prop family | Falls back to |
|---|---|---|---|---|---|---|
| `Swing_1H` | Wind up behind the shoulder, a flat swing across the body, follow-through | 0.75 | 0.45 | R | club / blade / torch / crucifix | `Melee_Swing` |
| `Swing_2H` | Bat swing: hips turn first, both hands, a big horizontal arc | 0.9 | 0.5 | 2 | bat / shovel / staff / peavey | `Melee_Swing` |
| `Chop_Overhead` | Two-hand lift over the head, rise onto the toes, chop down, knees bend | 1.0 | 0.55 | 2 | axe / maul / sledge / rail hammer | `Melee_Swing` |
| `Butt_Strike` | Long gun turned round, a short jab with the stock | 0.6 | 0.45 | 2 | long gun | `Melee_Swing` |
| `Stab_1H` | Step in, a straight underhand thrust, pull back | 0.6 | 0.4 | R | knife / spike / flare | `Melee_Stab` |
| `Thrust_2H` | Spear grip, lunge forward with the front foot, both arms drive | 0.8 | 0.5 | 2 | spear / lance | `Melee_Stab` |
| `Choke` | Step in, the chain or wire looped between the hands, both arms pull back hard | 1.0 | 0.6 | 2 | chain / wire | `Melee_Swing` |
| `Clamp` | Both arms forward, jaws or clamps close (a squeeze) | 0.7 | 0.5 | 2 | bolt cutters / jumper cables | `Melee_Swing` |
| `Spray` | Nozzle at chest height, braced stance, a 0.5 s sweep (the game adds the spray) | 1.0 | 0.3 | 2 | extinguisher / sprayer / spray can | `Cast` |
| `Saw_Rip` | Chainsaw pushed forward at the hip, body shaking, push in | 1.1 | 0.5 | 2 | chainsaw | `Melee_Swing` |
| `Parry` | Blade up to block, turn the wrist, a quick cut back | 0.7 | 0.6 | R | sabre | `Melee_Swing` |
| `Shoot_Pistol` | (rebuild) Two-hand raise, aim, recoil up, settle | 0.6 | 0.35 | R+L | revolver / flare gun / nail gun / spear gun | `Attack_Ranged` |
| `Shoot_Hip` | Pistol at the hip, fanned shots (three small recoils) | 0.8 | 0.25 | R | revolver | `Shoot_Pistol` |
| `Shoot_Sky` | Arm straight up, fire into the sky, look up | 0.8 | 0.45 | R | flare gun | `Shoot_Pistol` |
| `Shoot_Long` | (rebuild) Shoulder the gun, cheek to the stock, shot, the shoulder rocks back | 0.75 | 0.4 | 2 | long gun / crossbow | `Attack_Ranged` |
| `Harpoon_Reel` | Shoot, then three hand-over-hand cranks, leaning back | 1.4 | 0.3 | 2 | harpoon gun | `Shoot_Long` |
| `Draw_Bow` | Bow arm out, draw to the cheek, hold, loose, the string hand flies back | 1.1 | 0.7 | 2 | bow | `Shoot_Long` |
| `Throw` | (rebuild) Overhand: arm back, step, throw, follow through; `release` before `hit` | 0.75 | rel 0.4 | R | bottle / brick / jar / spear / lantern | `Attack_Ranged` |
| `Sling` | Slingshot at arm's length, pull to the cheek, let go | 0.8 | 0.6 | 2 | slingshot | `Throw` |
| `Cast_Bolt` | The item thrust forward at arm's length, a jolt through the body (the spell leaves it) | 0.8 | 0.45 | R | wand / book / jar / card / bag | `Cast` |
| `Poppet_Pin` | The doll in the left hand, the right pushes a pin in, a twist | 1.0 | 0.6 | 2 | poppet | `Cast` |
| `Present` | The holy item held out at full stretch toward the target, the other hand up to shield the face, a step forward | 0.9 | 0.5 | R | crucifix / mirror / relic / talisman / flashlight / watch / lantern | `Cast` |
| `Read_Aloud` | The book open in the left hand, the right hand raised, the head bent to read, a push | 1.2 | 0.7 | 2 | book | `Cast` |
| `Sprinkle` | Three flicks of the wrist forward (the aspergillum, a pinch of salt or dust) | 0.9 | 0.5 | R | aspergillum / shaker / pouch | `Cast` |
| `Ring_Bell` | Item raised to the face; bell: shaken; bowl: struck and circled | 1.0 | 0.4 | R (+L) | bell / bowl | `Cast` |
| `Pray` | Head bowed, hands together at the chest (beads in them), a small bow | 1.2 | 0.7 | 2 | beads / rosary / scapular / candle | `Use` |
| `Shout` | Megaphone (or boombox) raised, lean in, shout | 0.9 | 0.4 | R | megaphone / boombox | `Cast` |
| `Hold_Up` | The light raised high overhead, held; `light` event | 0.9 | 0.5 | R | lantern / torch / candle / lamp / flashlight / Hand of Glory | `Use` |
| `Drink` | Bottle to the mouth, head back, wipe the mouth | 1.0 | 0.6 | R | bottle | `Use` |
| `Bandage` | Kneel on one knee, wrap the forearm or leg (two loops), tug tight | 1.4 | 0.8 | 2 | medical kit | `Use` |
| `Brace` | Plant the feet wide, crouch behind the shield / axe / cane | 0.7 | 0.5 | 2 | shield / ice axe / cane | `Use` |
| `Veil_Up` | Both hands pull the veil or hood over the head, shrink a little | 0.8 | 0.6 | 2 | veil / hood (cloth) | `Use` |
| `Fidget` | A small one-hand gesture: rub a stone, kiss a charm, flip a coin, draw a card | 0.8 | 0.5 | R | stone / charm / card | `Use` |
| `Pour_Circle` | Turn on the spot while pouring a line around the feet (salt, chalk, fire sweep) | 1.4 | 0.8 | R | sack / lamp / chalk / torch | `Use` |
| `Set_Low` | Crouch, set something on the ground, work at it with both hands, stand | 1.3 | 0.7 | 2 | trap / charge / boombox / wood | `Use` |
| `Hammer_Nail` | One hand holds the spike to the door, the other hammers it twice | 1.0 | 0.7 | 2 | spike + hammer | `Use` |
| `Wrap_Lock` | Chain looped twice round the handles, pulled tight | 1.1 | 0.8 | 2 | chain | `Use` |
| `Pry` | Bar into the gap at chest height, lean back on it with the body weight | 1.0 | 0.7 | 2 | crowbar | `Use` |
| `Crank` | Wrench on a valve, two turns of the whole body | 1.1 | 0.8 | 2 | pipe wrench | `Use` |
| `Tug` | Grab low, a hard pull back with both arms (a cord, a pin, a teammate) | 0.7 | 0.55 | 2 | cord | `Use` |
| `Lunge_Step` | A fencer's quick advance: two short steps forward, on the balls of the feet | 0.6 | 0.6 | — | — | `Run` |
| `Sacrifice` | Fetish raised in both hands, it crumbles; the figure sags | 1.3 | 0.6 | 2 | fetish | `Cast` |
| `Reload` | (rebuild) Break or open the gun, load, snap it shut | 1.25 | — | 2 | the gun used | `Attack_Ranged` |

### 4.2 Which skill plays which clip (all 177)

Generated from the cards on 2026-12-19 (`EQUIPMENT_CARDS`). Columns: skills on that clip, how many of them are on
common cards, and the list. It becomes `CLIP_OF` in Phase 0.

| Clip | Skills | Common | Card: skill |
|---|---|---|---|
| `Swing_1H` | 17 | 9 | Witch Hunter’s Sword: Smite; Heavy Silver Crucifix: Smite; Weathered Machete: Chop; Salt Lick: Bludgeon; Makeshift Torch: Bludgeon; Crowbar: Bludgeon; Marlin Spike: Bludgeon; Death’s Door Knocker: Bludgeon; Death’s Door Knocker: Knock Knock; Cast-Iron Skillet: Clang; Nail-Studded 2×4: Swing; Pipe Wrench: Bludgeon; Swinging Censer: Bludgeon; Swinging Censer: Incense; Silver-Tipped Cane: Bludgeon; Antique Cavalry Sabre: Slash; The Pyre-Keeper’s Torch: Bludgeon |
| `Present` | 15 | 8 | Witch Hunter’s Sword: Bless; Heavy Silver Crucifix: Seal; Cursebreaker Dagger: Seal; Cursebreaker Dagger: Break the Curse; Powerful Flashlight: Blind; Ornamental Crucifix: Attach; Bronze Skull Lantern: Spiritual Backlash; Blessed Scapular: Wrathful Penance; Crystal Talisman: Barrier; Crystal Talisman: Bind; Death’s Door Knocker: Open House; Silver Hand Mirror: Reflection; Witch’s Athame: Bind; Saint’s Finger Bone: Relic; Silvered Pocket Watch: Stop the Clock |
| `Stab_1H` | 10 | 6 | Cursebreaker Dagger: Pierce; Cut Spike: Pierce; Kitchen Knife: Pierce; Marlin Spike: Pierce; Road Flare: Sear; The Ninth Nail: Pierce; The Ninth Nail: Fix; Silver Letter Opener: Pierce; Witch’s Athame: Pierce; Jagged Quartz Shard: Pierce |
| `Set_Low` | 9 | 5 | Compact Boombox: Distract; Tripwire Alarm: Rig the Tripwire; Homemade Spring Snare: Rig the Snare; Thermite Charge: Burn Through; Thermite Charge: Breach; Coil of Razor Wire: String Wire; Rusty Bear Trap: Set Trap; Deadfall Trap: Rig Deadfall; Bonfire: Light Bonfire |
| `Cast_Bolt` | 8 | 2 | Witch Hunter’s Sword: Pyre; Pillar of Salt Idol: Petrify; Hex Bag: Hex; Tarot Deck: The Tower; Water-Stained Grimoire: Eldritch Bolt; Corked Spell Jar: Uncork; Wand of Rowan: Rowan Bolt; Necromancer’s Grimoire: Eldritch Bolt |
| `Shoot_Long` | 8 | 7 | Rock Salt Shotgun: Salt Shot; Dragon’s Breath Shotgun: Incendiary Shot; Dragon’s Breath Shotgun: Breach; Hunting Rifle: Sniper Shots; Hunting Rifle: Center Shots; Eccentric Crossbow: Piercing Tip; Eccentric Crossbow: Flighted Bolt; Box of Silver Bullets: Silver Round |
| `Chop_Overhead` | 8 | 6 | Fireman’s Axe: Chop; Fireman’s Axe: Breach; Railroad Hammer: Bludgeon; Ice Axe: Chop; Splitting Maul: Heave; Splitting Maul: Breach; Sledgehammer: Smash; Sledgehammer: Breach |
| `Pray` | 8 | 5 | Ornamental Crucifix: Invoke; Blessed Scapular: Protective Faith; Mala Beads: Fervent Prayer; Purity Seal: Sacrificial Seal; Bone Rosary: Decade; The Ninth Nail: Stigmata; Silver Sleigh Bell: Protective Faith; Blessed Votive Candle: Vigil |
| `Hold_Up` | 7 | 6 | Makeshift Torch: Hold It Back; Powerful Flashlight: Spotlight; Bronze Skull Lantern: Ominous Illumination; Glowing Salt Lamp: Salt Glow; Blessed Votive Candle: Keep the Flame; Kerosene Lantern: Set It Down; Hand of Glory: Light the Fingers |
| `Spray` | 7 | 3 | Fire Extinguisher: Spray; Welding Torch: Torch; Welding Torch: Weld Shut; Brine-Filled Super Soaker: Brine Jet; Hairspray & Lighter: Flame Burst; Bug-Sprayer Flamethrower: Gout; Bear Spray: Mace |
| `Pour_Circle` | 6 | 4 | Salt Lick: Salt Circle; Glowing Salt Lamp: Salt Circle; Sack of Road Salt: Salt Circle; The Pyre-Keeper’s Torch: Firewall; The Pyre-Keeper’s Torch: Inferno; Summoning Circle: Draw the Circle |
| `Throw` | 6 | 6 | Improvised Spear: Javelin; Molotov Cocktail: Immolate; Brick: Hurl; Mason Jar of Salt: Hurl; Flask of Holy Water: Splash; Kerosene Lantern: Smash Lantern |
| `Swing_2H` | 6 | 6 | Baseball Bat: Bludgeon; Baseball Bat: Shatter; Log Peavey: Gaffe; Salt-Crusted Shovel: Bludgeon; Rune-Carved Walking Staff: Bludgeon; Gravedigger’s Shovel: Bludgeon |
| `Shoot_Pistol` | 5 | 3 | Compact Revolver: Controlled Shots; Flare Gun: Direct Impact; Nail Gun: Tack; Rebar Spear-Gun: Shoot; Rebar Spear-Gun: Pin It |
| `Thrust_2H` | 4 | 1 | Improvised Spear: Pierce; Saint Michael’s Lance: Thrust; Saint Michael’s Lance: Cast Down; Saint Michael’s Lance: Smite the Serpent |
| `Brace` | 4 | 2 | Ice Axe: Brace; Silver-Tipped Cane: Brace; Riot Shield: Cover; Riot Shield: Hunker Down |
| `Fidget` | 4 | 3 | Good Luck Charm: Lucky; Worry Stone: Rub; Worry Stone: Toss; Tarot Deck: The Star |
| `Clamp` | 4 | 1 | Jumper Cables & Car Battery: Jolt; Bolt Cutters: Snip; Bolt Cutters: Cut the Lock; Bolt Cutters: Live Wire |
| `Choke` | 3 | 2 | Iron Chain: Choke; Heavy Silver Chain: Choke; Silver-Wire Garrotte: Strangle |
| `Ring_Bell` | 3 | 2 | Singing Bowl: Pacifying Song; Singing Bowl: Ethereal Tap; Silver Sleigh Bell: Toll |
| `Drink` | 3 | 3 | Calming Tonic: Sip; Calming Tonic: Overdose; Questionable Stimulant: Drink |
| `Sprinkle` | 3 | 2 | Aspergillum: Sprinkle; Pouch of Silver Dust: Scatter; Diner Salt Shaker: Pinch of Salt |
| `Read_Aloud` | 3 | 0 | Water-Stained Grimoire: Barrier; Necromancer’s Grimoire: Bind; Necromancer’s Grimoire: Word of Unmaking |
| `Butt_Strike` | 2 | 2 | Rock Salt Shotgun: Bludgeon; Dragon’s Breath Shotgun: Stock Strike |
| `Shoot_Sky` | 2 | 2 | Flare Gun: Illuminate; Flare Gun: Signal |
| `Wrap_Lock` | 2 | 2 | Iron Chain: Lock; Heavy Silver Chain: Lock |
| `Bandage` | 2 | 2 | Medical Kit: Dress Wound; Stretcher: Strap In |
| `Shout` | 2 | 1 | Compact Boombox: Rally; Megaphone: Call |
| `Veil_Up` | 2 | 2 | Mourning Veil: Weeping Barrier; Viper Hood: Camouflage |
| `Hammer_Nail` | 1 | 1 | Cut Spike: Nail Shut |
| `Shoot_Hip` | 1 | 1 | Compact Revolver: Hip Fire |
| `Pry` | 1 | 1 | Crowbar: Breach |
| `Sacrifice` | 1 | 1 | Sacrificial Fetish: Sacrifice |
| `Saw_Rip` | 1 | 1 | Leaky Old Chainsaw: Rip |
| `Harpoon_Reel` | 1 | 1 | Harpoon Gun: Reel In |
| `Crank` | 1 | 0 | Pipe Wrench: Crank the Hydrant |
| `Tug` | 1 | 0 | Homemade Spring Snare: Release |
| `Poppet_Pin` | 1 | 1 | Pin-Cushion Poppet: Stick a Pin |
| `Parry` | 1 | 0 | Antique Cavalry Sabre: Riposte |
| `Sling` | 1 | 1 | Slingshot & Rock Salt: Sling |
| `Draw_Bow` | 1 | 0 | Hunting Bow: Draw |
| `—` | 1 | 1 | Fencing Shoes: Lunge |
| `Lunge_Step` | 1 | 1 | Fencing Shoes: Close Gap |

## 5. Board actions, synergies and the TOC

Board actions reuse skill and cutscene clips where the motion is the same. Twelve new clips (marked **new**) cover
the rest. They're short (≤ 1.2 s) so turns don't drag. Each plays on the acting investigator's figure when the rules
send their event.

| Action (rules.js) | What happens | Clip |
|---|---|---|
| `investigate` | Search an Investigation marker (draw the Obol) | **`Search_Low`** new: crouch, rummage with both hands, look up |
| `crate` / `drop` | Take from / leave in a Care Package | **`Pick_Up`** new: bend, lift something to the chest (`drop`: played in reverse, or `Set_Low`) |
| `give`, `passSurvivor`, `stashSurvivor` | Hand an item or a Survivor over | **`Hand_Over`** new: arm out at chest height; the taker plays it too |
| `hide` | Into a Hiding Spot | **`Duck`** new: drop low, look round, tuck in |
| `force` | Force a blocked door | **`Shoulder_Barge`** new: two short steps, the shoulder drives in |
| `board` / `drive` / `park` | The Decrepit Truck | none (the figure hides; the truck moves) |
| `strike` (the Cosor) | Stab from Close | `Stab_1H` |
| `relight` (memorials) | Light a candle at the memorial | `Set_Low` (`light` event) |
| `seal` (nail, talisman) | Press it to the monster's back | `Stab_1H` (nail) / `Present` (talisman) |
| `ward` (Hag Stone) | Hang it over the door | **`Reach_Up`** new: both arms up, hang, step back |
| `unstick`, `unpin`, `linchpin` | Pull someone or something loose | `Tug` |
| `calm` (Erlking's Child) | Kneel to the child | `Kneel_Check` (exists) |
| `coin` (Nachzehrer) | Set an Obol in its mouth | `Press_Button` (exists: a reach-and-place) |
| `bow` (Kappa) | Bow to it | **`Bow`** new: a deep, formal bow, held a beat |
| `erase` (Golem) | Rub a letter off its brow | `Reach_Up` |
| `fix` (Gremlin), `craft` | Fix a jammed item; Alchemy | **`Tinker`** new: hands busy at the chest, a check, a nod |
| `look` (Aswang) | Look a Stranger in the eye | **`Stare`** new: lean in, hold still (loops) |
| `cut` (Yaksha grove) | Clear a grove | `Chop_Overhead` |
| `shut` (Sluagh) | Shut a building's side | **`Push`** new: both palms drive a door shut |
| `burn` (Pishtaco's Lair) | Set it alight | `Throw` (a lit bottle) or `Hold_Up` (a torch), by the Equipment used |
| `lead` (Aswang Stranger), `answer` (Kuchisake-onna) | Take someone along; answer her | **`Beckon`** new: a wave toward oneself / an open-hand gesture |
| `scatter` (Duppy) | Scatter beans | `Sprinkle` |
| `sacrifice` | The Fetish's answer | `Sacrifice` |
| synergy `overwatch` | Switch it on | `Aim_Pistol` / a held `Shoot_Long` aim (loops, until it's switched off) |
| synergy `field-tonic` | Heal on your space | `Drink` (self) / `Hand_Over` (a teammate) |
| synergy `tripwire`, `wayside-shrine` | Set on your space | `Set_Low` |
| synergy `guardian-angel` | Rush to a teammate | `Run`, then `Brace` beside them |
| synergy `blink` | Appear elsewhere | none (an effect) |
| TOC: Ping, Spotter, Benediction, Ward Caster, Field Fortifier, Sentry Gun, Surveillance Cams | The van helps a hunter | **`Radio`** new: hand to the ear, a nod; on the hunter it helps |
| TOC: Sanctify, Pillar of Light, Spirit Box | Acts on a space or a card | none (the board's effect) |

## 6. Phases (do them in this order)

Ordered by how often each thing is seen: the tutorial first, then the common cards. Each phase ends with a commit to
`main`, both editions updated, and a short report (what landed, the contact sheet, what's next).

### Phase 0: plumbing (code; no new art)
1. **Library loading** (`src/render/characters.js`): `createCharacters` also fetches
   `investigators/skill-clips.glb` (listed in the manifest as `"skillClips"`). Every `Character` adds the library's
   clips to its own (`mixer.clipAction(clip)` binds by bone name), keeping its own when both exist. Tests: a fake
   library clip plays on a figure built without it.
2. **The table** (`src/play/skillAnims.js`): `CLIP_OF` from §4.2, `ACTION_CLIP` from §5, the fallbacks of §4.1 in
   `resolveClip`. Tests: every skill of every card and every listed action maps to a known clip; every new clip falls
   back to one of today's 8 within two steps.
3. **Props during a skill** (`src/render/handProps.js`, new): the kit's families, `HAND_PROP_OF` card → family,
   hand, tint. `equipUse` attaches the prop at the socket (`socket_hand_R` / `_L`, scale `SOCKET_SCALE`, no extra
   rotation: the cutscene `grip` code already does this), hides the flashlight during two-hand clips, and takes the
   prop away at the clip's end or its `release`. Events `release` and `light` are read next to `hit`.
4. **Review screen**: a dev-edition list under Extras that plays any clip on any investigator with its prop, in the
   attack close-up camera, with a slow-motion toggle; and `tools/skill_sheet.mjs` (Playwright) that saves a contact
   sheet of every clip (3 frames each: wind-up, `hit`, end) for review.
5. Done when today's 8 clips play through the new path, the revolver and flashlight show in play, and the tests pass.

### Phase 1: the tutorial and the starters (≈ 8 clips, 6 props)
- Clips: `Swing_2H` (Baseball Bat), `Bandage` (Medical Kit), `Stab_1H` (Silver Letter Opener), `Shoot_Pistol`
  rebuilt, `Hold_Up` and `Present` (the flashlight's Spotlight and Blind), and board `Search_Low` and `Pick_Up`.
- Props: bat, medical kit, letter opener (the knife family), flashlight and revolver from the kit.
- Check against the tutorial night (docs/TUTORIAL.md beats 2, 11 and the fight) in the browser.

### Phase 2: the common attacks (≈ 12 clips, ≈ 12 props)
- Clips: `Swing_1H`, `Chop_Overhead`, `Shoot_Long` rebuilt, `Throw` rebuilt, `Reload` rebuilt, `Spray`,
  `Butt_Strike`, `Thrust_2H`, `Choke`, `Clamp`, `Sling`, `Shoot_Sky`.
- Props: crowbar/wrench (club), machete (blade), axe, sledge/maul, shotgun, rifle, crossbow, bottle, brick, chain,
  spray can / extinguisher, bolt cutters.

### Phase 3: support and self (≈ 17 clips, ≈ 10 props)
- Clips: `Pray`, `Cast_Bolt`, `Read_Aloud`, `Sprinkle`, `Ring_Bell`, `Shout`,
  `Drink`, `Brace`, `Veil_Up`, `Fidget`, `Pour_Circle`, `Set_Low`, `Hammer_Nail`, `Wrap_Lock`, `Pry`, `Crank`, `Tug`.
- `Present` (from Phase 1) is checked again with each new item it holds.
- Props: crucifix, book, beads, bell/bowl, lantern/candle, shaker/pouch, sack, megaphone, shield, spike + hammer.

### Phase 4: board actions, synergies, the TOC (10 new clips)
- `Pick_Up` is already in from Phase 1; the rest of §5's new clips: `Hand_Over`, `Duck`, `Shoulder_Barge`,
  `Reach_Up`, `Bow`, `Tinker`, `Stare`, `Push`, `Beckon`, `Radio`.
- Then the play hooks: each action's event plays its clip (the rules already announce them).

### Phase 5: signatures and legendaries
- Clips: `Saw_Rip`, `Harpoon_Reel`, `Draw_Bow`, `Poppet_Pin`, `Parry`, `Shoot_Hip`, `Lunge_Step`, `Sacrifice`.
- Unique props for the 7 legendaries: Witch Hunter's Sword, Cursebreaker Dagger, Death's Door Knocker, The Ninth
  Nail, Saint Michael's Lance, Necromancer's Grimoire, The Pyre-Keeper's Torch.
- And the rares with their own silhouette: Rebar Spear-Gun, Aspergillum, Swinging Censer, Cavalry Sabre, Hand of
  Glory, Bug-Sprayer Flamethrower.

## 7. How each clip is built (the recipe)

1. **Script**: `tools/blender/make_skill_anims.py`, in the style of `make_test_anims.py`.
   - A clip is a short list of keyed poses (`_p(...)` bone rotations over the base pose), one marked `H` for the hit.
   - `_keyed_times` stretches the keys to the clip's length with `H` on `hit`.
   - FK on deform bones only, 24 fps; loops end on their first pose.
   - It builds the library rig (`make_rig.py` investigator plan, no mesh), keys every clip, writes `events` with
     `hit` / `release` / `light`, and exports `public/models/investigators/skill-clips.glb`.
   - Then `meshopt_glb.mjs` compresses it, dropping tracks that never move.
   - Run it with the bpy venv (`tools/blender/README.md`).
2. **Hand props**: `tools/blender/make_hand_kit.py`, building on `make_hand_props.py`.
   - Each family is a node at the grip origin, in the socket's axes (the gun's top toward the hand's back; checked
     for the revolver and flashlight).
   - Export `public/models/props/hand-kit.glb`.
3. **Poses that hold a thing** keep the socket exact and the hand square to it (the "f" pose rule in
   `make_test_anims.py`), so the barrel or blade points where the arm points.
4. **Checks before the game sees it**:
   - `tools/blender/check_model.py` on both files (bone names, clip list, events, sizes).
   - `tools/blender/render_figure.py --pose <Clip>:<frame>` contact sheets (wind-up, hit, end), from the front and
     the side, with the prop attached. Look at every sheet.
5. **In the game**:
   - The review screen and `tools/skill_sheet.mjs` sheet, in three.js, on two body types (Mikey and Monica).
   - Then a real playtest turn for each phase's cards (a dev game with the card dealt).
   - Watch for: the blow on `hit` (the tracer and the flinch line up), no foot sliding, props in the palm, nothing
     through the body, and a clean cross-fade to `Idle`.
6. **Size**: the library ≤ 400 KB and the kit ≤ 250 KB, added to docs/ASSET_BUDGET.md's table.
7. **Docs**: each phase adds its clips to CHARACTER_RIGS.md ("Investigators only"), ticks them here, and adds a
   README line.

## 8. Open questions for the designer (defaults used until answered)

1. **The flashlight in the left hand** (every `Idle` / `Walk`): hide it during two-hand skills and bring it back
   after? *Default: yes.*
2. **Carried weapons**: show the item only while it's used, or also carried (a bat on the back, a gun in a
   holster)? *Default: only while used.*
3. **Board actions take a beat** (≤ 1.2 s each): fine, or skip them when the game speed is set to fast? *Default:
   they play, and a fast speed setting skips them.*
4. **Placed things** (traps, boombox, bonfire, sentry gun, wayside shrine): a model left on the board? *Default: a
   P2 list in docs/BLENDER_ASSETS.md, after Phase 3.*
5. **One clip set for every body type, or per style** (male, female, tactical)? *Default: one, style-neutral;
   per-style only where something looks wrong.*
6. **Tinted family props for most cards and unique models for the legendaries and the rares listed in Phase 5?**
   *Default: yes.*

## 9. Progress

| Phase | State |
|---|---|
| 0. Plumbing | **done** 2026-12-20 (notes below) |
| 1. Tutorial and starters | **done** 2026-12-20: 8 clips, 5 kit families (notes below) |
| 2. Common attacks | **done** 2026-12-20: 12 clips, 18 kit families (notes below) |
| 3. Support and self | **done** 2026-12-20: 17 clips, 21 kit families (notes below) |
| 4. Board actions, synergies, TOC | **done** 2026-12-20: 10 clips + `Sacrifice`, the play hooks (notes below) |
| 5. Signatures and legendaries | **done** 2026-12-20: 7 clips, 15 signature props, 2 kit families (notes below) |

### Phase 0 and 1 notes (2026-12-20)

- **The library** (`public/models/investigators/skill-clips.glb`, 69 KB) holds `Swing_2H`, `Stab_1H`,
  `Shoot_Pistol`, `Present`, `Hold_Up`, `Bandage`, `Search_Low` and `Pick_Up`. A library clip **replaces** a
  figure's own clip of the same name (the rebuilt `Shoot_Pistol` wins over the old one); a figure's own events merge
  under the library's. Only investigators take it (`rig.userData.plan === 'investigator'`). The hips' position
  tracks are rescaled to each figure's hip height (`fitClips`), so Monica and Mikey both plant their feet.
- **Keys are in seconds**, not marked `H`: each clip is a list of (seconds, pose) with the `hit` event at the key
  that lands. `reach(side, at, holds, hand, elbow, twist)` solves the arm to put the socket at a point in the chest's
  frame; `twist` undoes a turned torso so a thrust still goes forward.
- **The free arm:** one-handed clips keep the base pose's left arm (the flashlight held low). `Present` and `Hold_Up`
  hang the left arm at the side, and the flashlight is put away for them, as for the two-handed clips
  (`TWO_HANDED` in skillAnims.js: the set of clips that pose the left hand).
- **The hand kit** (`public/models/props/hand-kit.glb`, 48 KB): `revolver`, `flashlight`, `bat`, `knife`, `medkit`
  (`KIT_FAMILIES` in handProps.js; a test keeps it equal to the file's nodes). Cards whose family isn't built yet
  hold nothing (and play their clip all the same).
- **A blending bug fixed** (`Character.play` / `#toBase`): a finished one-shot stays clamped on its last frame, and
  going back to `Idle` faded out only the running clips, so the next skill played at half weight mixed with the end
  of the last one. Now every scheduled clip fades.
- **Sounds** follow the fallback chain (`Swing_2H` sounds like `Melee_Swing`).
- **Review**: Extras → Cutscenes → "Skill clips · Mikey" / "· Monica" (the reel, `src/play/skillReel.js`: each clip
  with a card that uses it whose prop is built, captioned); `window.__reviewSkills(who, clips, {yaw})` and
  `window.__cutsceneSlow` in the console. `node tools/skill_sheet.mjs [who] [out] [clips] [yaw]` writes the contact
  sheet (frames + index.html) against a running dev server. No slow-motion button yet: the console's
  `__cutsceneSlow` does it.
- **Still to look at, later phases:** `Hold_Up` points the lens up rather than out; `Stab_1H` is an underhand thrust
  from the hip (reads as a stab, could be crisper).

### Phase 2 notes (2026-12-20)

- **Clips** (12, in the library): `Swing_1H`, `Chop_Overhead`, `Shoot_Long` (rebuilt), `Throw` (rebuilt, `release`
  0.3 s: the thrown thing leaves the hand), `Reload` (rebuilt: the gun low across the body, two loads at the breech,
  snapped shut), `Spray`, `Butt_Strike`, `Thrust_2H`, `Choke`, `Clamp`, `Sling`, `Shoot_Sky`. The library is now 20
  clips, 153 KB.
- **Kit families** (18 new, 23 in all, 116 KB): club (a crowbar), blade (a machete), axe, sledge, long_gun, crossbow,
  spear, pistol (a flare gun), bottle, brick, jar, chain, can (a spray can), extinguisher, sprayer (a nozzle wand),
  cutters, slingshot, torch (its flame glows). Cards share a family and are told apart by tint.
- **The slingshot is held in the left hand** now (the right draws the band): `salt-slingshot` → `['slingshot', 'L']`.
- **Turned torsos:** `_tw(deg)` shares a turn between the hips, spine and chest, and `reach(..., twist=deg)` keeps the
  hands' targets where they are while the shoulders turn (the long gun's bladed stance, the throw's wind-up, the
  sweeping spray).
- **Review:** the reel shows `Reload` with the Rock Salt Shotgun (any firearm's reload plays it; it isn't a listed
  skill). A test checks that the reel picks a card with a built prop wherever one exists.
- **To look at again:** `Butt_Strike` reads best from the side; `Clamp`'s jaws don't move (one rigid prop in the
  right hand); the thrown spear points up on the wind-up (a javelin would be carried level).

### Phase 3 notes (2026-12-20)

- **Clips** (17): `Pray`, `Cast_Bolt`, `Read_Aloud`, `Sprinkle`, `Ring_Bell`, `Shout`, `Drink`, `Brace`, `Veil_Up`,
  `Fidget`, `Pour_Circle` (a turn of about 190°, keyed in steps under 180° so the hips don't flip), `Set_Low`,
  `Hammer_Nail`, `Wrap_Lock`, `Pry`, `Crank`, `Tug`. The library is now 37 clips, 258 KB.
- **Kit families** (21 new, 44 in all, 205 KB of 250): crucifix, book (open), beads, bell, bowl, lantern (hangs below
  the hand), candle, bag (hangs), shaker, relic, cards, charm, mirror, watch, wand, staff (a cane), aspergillum,
  megaphone, boombox, shield (left hand), hand_of_glory. The lantern, candle and Hand of Glory glow like the torch.
  **The kit is near its budget:** Phase 5's legendaries should be their own small files, not more kit families.
- **A clip can set the hand** (`CLIP_HAND` / `heldPropOf` in handProps.js): `Read_Aloud` holds the book in the left
  hand (the right is raised), `Hammer_Nail` the spike in the left (the right hammers). The flashlight is put away
  when the prop goes in the left hand, as before.
- **Present re-checked** with the crucifix, the saint's relic, the hand mirror and the pocket watch; `Hold_Up` with
  the kerosene lantern, the Hand of Glory and the candle: all read.
- **Review:** the reel and `tools/skill_sheet.mjs` take `Clip@card-id` to show a clip with a named card's prop.
- **To look at again:** the boombox raised for `Shout` covers the face (held on the shoulder would read better);
  `Pry` levers the bar nearly upright; the sheet can't tell the hands apart from the front (`Hammer_Nail` reads best
  from the side).

### Phase 4 notes (2026-12-20)

- **Clips** (11): `Hand_Over`, `Duck`, `Shoulder_Barge`, `Reach_Up`, `Bow`, `Tinker`, `Stare` (a held lean of 1.2 s,
  not a loop: a loop would keep the game drawing at full rate), `Push`, `Beckon`, `Radio`, and `Sacrifice` (from §4.1,
  built here). The library is now 48 clips, 319 KB of 400.
- **The play hooks** (`src/play/play.js`): `session.dispatch` is wrapped: when an action succeeds, `moveClips(action)`
  (skillAnims.js `MOVE_CLIP`, by action type) plays its clip on the actor once their pawn reaches their space, and
  on the teammate too for `give` / `passSurvivor`. Synergies play by their `synergy` event (`SYNERGY_CLIP`): field
  ones on the user, the TOC's (`Radio`) on the current hunter. Investigating and taking from a crate still play by
  their events (`ACTION_CLIP`). Board actions hold no prop. Online games (where the server applies actions) don't
  play them yet.
- **Choices against §5:** `seal` plays `Stab_1H` for both the nail and the talisman, and `burn` plays `Hold_Up` (a
  torch) whatever the Equipment; `drop` plays `Set_Low`. **Overwatch plays nothing**: its held aim would loop, and a
  looping clip keeps the frame loop at full rate until the figure moves. Blink and the Spirit Box play nothing (§5).
- **Tests:** every action type in `MOVE_CLIP` is a `case` in rules.js, every synergy in `SYNERGY_CLIP` exists, and a
  hand-over animates both seats.
- **To look at again:** `Shoulder_Barge` reads as a turn more than a charge from the front; `Stare` is subtle by
  design.

### Phase 5 notes (2026-12-20)

- **Clips** (7; `Sacrifice` came in Phase 4): `Saw_Rip` (braced at the hip, the saw judders as it bites), `Harpoon_Reel`
  (shouldered, fired, then reeled in on the crank), `Draw_Bow` (side-on, drawn to the cheek, loosed), `Poppet_Pin`
  (the doll held up, a pin driven in and twisted), `Parry` (en garde, a beat across, a lunging riposte), `Shoot_Hip`
  (fanned from the hip, twice), `Lunge_Step` (a fencer's lunge; no prop). The library is now 55 clips, 371 KB of 400.
  `Parry`, `Shoot_Hip` and `Lunge_Step` put the flashlight away.
- **Signature props** (`tools/blender/make_signature_props.py` -> `public/models/props/signature-props.glb`, 15 parts,
  2,032 triangles, 101 KB): its own file, not more kit families (the kit is near its budget, and these are seen less
  often). `HAND_PROP_OF` names them `'sig:<part>'`; `handPropOf` returns the part's `model`. The 7 legendaries:
  `sword` (a long holy blade, the rune in its fuller glowing), `cursebreaker` (a wavy silver dagger, a blue rune),
  `knocker` (a skull door-knocker on a haft), `ninth_nail` (a forged spike, its point glowing), `lance` (a gilt
  winged head, a pennant), `necro_grimoire` (bone-cornered, the pages glowing green), `pyre_torch` (an iron brazier
  torch). And: `spear_gun`, `censer` (built flung out along its chain, as in its swing), `sabre` (curved, a basket
  guard), `flamethrower` (a tank under the wand, a pilot flame), `chainsaw`, `harpoon_gun`, `bow` (left hand),
  `poppet` (left hand; the Sacrificial Fetish uses it tinted).
- **Choices against the plan:** the Aspergillum and the Hand of Glory keep their kit families (each already has its
  own shape there, used only by that card). Two kit families that cards named but nothing built are in too: `shovel`
  and `skillet` (the kit: 46 families, 212 KB of 250). Every card that names a prop now has one (a test checks).
- **Checked** in the review reel on Mikey: the 7 clips and every signature prop on a clip of its card. Fixed on the
  way: the chainsaw pointed down while braced (the chest leans with the spine; the bar is lifted to make up for it);
  the censer's rigid chain stood up from the hand mid-swing (now built flung out).
- **To look at again:** the Ninth Nail is small at the board's scale; `Shoot_Hip` is quick and low, best seen from
  the side.

### Polish notes (2026-12-20)

- **Reworked clips:** `Shoulder_Barge` (a crouched charge, the right shoulder leading, the hips dropped; no longer
  reads as a turn), `Stare` (a hand shading the eyes, a lean, a look left and right), `Stab_1H` (a straight thrust at
  chest height from a draw-back at the ribs), `Hold_Up` (the lens points forward, not at the sky), `Pry` (the bar at a
  lever's angle, not upright), `Shoot_Hip` (0.8 s, a bigger kick and crouch).
- **New clips** (library 57, 386 KB of 400): `Lob` (the kerosene lantern's Smash Lantern: swung back low, thrown
  underhand; fallback `Throw`) and `Raise_Lantern` (the lanterns' light skills: held high, hanging plumb; fallback
  `Hold_Up`). The boombox's Rally is now `Hold_Up` (on Shout it covered the face); `Shout` is the megaphone's alone.
- **Props:** the Ninth Nail is 0.43 m with a glowing ember tip. Several props' tails were shortened where they ran
  into the body (extinguisher tank moved in front of the hand, spear, axe, sledge, shovel, bat, torch, lance,
  harpoon, pyre torch); the chain is 5 links.
- **Grow-in:** a prop grows into the hand over the first 0.04-0.16 s of its clip and shrinks away over the last
  (`propGrow` in `src/render/handProps.js`), so it never pops in through the body during the blend.
- **The clipping check** (`node tools/prop_clip_check.mjs <who> [min cm] [filter]`): poses every clip/prop pair the
  cards use (24 moments each) and measures how deep the prop goes into the skinned body. Mikey: 58 pairs at 1.5 cm or
  deeper at the start, 3 at 3 cm or deeper now. All 34 investigators at 3 cm or deeper: 346 (from 411 after the first
  round of fixes; Susan 2, Mikey 3, Dylan 9, Monica 9, Novak 21). Fixed on the way: the extinguisher in the chest, the
  spear butt in the hip, the boombox in the face, the bat and shovel butts in the chest and hips in `Swing_2H`, the
  lantern in the thigh in `Lob`, the boombox in the hips in `Set_Low`, and the arms in `Brace`, `Pour_Circle`,
  `Cast_Bolt`, `Butt_Strike`, the long-gun clips, `Chop_Overhead`, `Wrap_Lock`, `Pray` and `Poppet_Pin`.
- **Left as they are:** most of what remains is a handle's tail lying 3-6 cm into the forearm of a bulky figure
  (the clips are solved on Mikey's 1.78 m rig and shared; a thick forearm swallows the last few cm of a flashlight,
  sack or haft), a long gun's stock pressed into a broad shoulder, and single-moment grazes mid-swing. Fixing those
  would mean per-figure arm offsets.

## Hands and wrists (designer, 2026-12-31: always bent, too small, and held things went through them)
The models' hands are a palm and stiff fingers, 11 cm long on a figure 1.79 m tall (a person's are 19), and a held thing's socket lies in the
middle of the palm, across the fingers. All of it is put right as a figure loads and as it is drawn, for every investigator and clip
(`src/render/hands.js`, `src/render/wrists.js`); nothing in `public/models` changed, and monsters are left alone.
- **Shape** (`HAND`, `fitHands`): the hands made again at 10.7% of a person's height, three joints to each finger and the thumb
  (`finger_<0-3, 4 the thumb>_<joint>_<side>`), in the model's own skin, glove and nail colours. About 300 triangles more a figure.
- **Grip** (`poseHands`): what is in a socket is measured where it's held (`gripOf`, kept on `userData.grip`); the hand turns to lie along the
  handle as far as wrist and forearm go (slantwise: up to 62 degrees for something slim, as a flashlight is held, 42 for something fat), the handle against the palm, and closes round it. The arm
  moves a few centimetres to suit, so **what is held stays where the clip put it**. The other hand closes too where it lies along the same haft.
- A new hand prop needs nothing but its origin where the palm closes and its handle along Y. A gun goes in `GUNS` (its handle stands across the
  barrel); a flat or hanging thing in `PINNED` (the hand doesn't turn about it).
- **Not limp** (designer): `COCKED`, a hand is held a little back at the wrist, less with the arm hanging down.
- **Empty** hands hang a little curled, and lie flat where the clip bends them back against something. `WRIST`: how far a wrist goes each way.
- In a clip give a hand on a wall a low elbow, and name the directions the right way round: `holds` is where the **thumb** points, `hand` the **fingers**.
- A tool that sets a clip's time itself calls `ch.pose()`, not `ch.mixer.update(0)`, to see what the game draws.
