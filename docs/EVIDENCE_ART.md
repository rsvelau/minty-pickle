# Evidence art: the 29 clues

Paint notes for the Observations (the evidence realignment, designer, 2026-12-17; the cards are in
`src/game/cards/evidence.js`). Each clue will become one Blender asset with one animation. Until then, every
clue has a placeholder built in code, in `src/render/clues.js`: a ground stain, a small prop, and its wrong
detail moving.

Each clue turns up only where it makes sense (designer, 2026-12-17): its **Place** line below says where, and
a clue on a door, a wall or a window dresses the board's own (rule 6).

**Finding it** (designer, 2026-12-30: "every evidence type should have one or more character animations for when they
discover it"). When a clue turns up, whoever found it acts it out, as with an Event (docs/EVENT_SCENES.md: the full
version the first time on a device, then a short one; companions have the short one; a tap ends it), and then the
Casebook has it.
- `src/play/findSights.js` has the ways of finding each clue (several to a clue are taken in turn), `findActs.js` what
  happens in them, `tools/blender/make_event_anims_9.py` the clips (`event-clips-9.glb`, 450 KB at most), and
  `eventSights.js` SHOTS the camera. A clue with none yet is simply there, as before.
- The clue is the real one at its real place (`discoveries.stage()`): its `prop` puts what the act may set in `c.show`.
  Whoever found it is put before it on a cut, where there's clear floor, and back after; if its picture is in another
  space, that's where the scene is (no trail then).
- A clue marked `passing` leaves nothing on the board. The others stay, as they are.
- A door is 7 cm thick (`src/render/doorSize.js`; it was 21): whatever is on a door takes its face and knob from there. Its face is flat.
- What a door is made of is its building's (`src/render/doorSkin.js`, 2027-01-01): a front door and the doors inside, each its own make
  (panels, planks with strap hinges, a ward's kick plate), wood, paint, wear and old knob. A clue with a leaf of its own skins it with
  `skinLeaf(material, c.doorLook)`; never a door colour of its own. All of them side by side: `/tools/clue-sheet/doors.html` in the dev server.
- About 8 seconds at most, and 4 for the short one. It must be true of every holder, and never hint which.
- See one: Extras → Cutscenes → Evidence, or `__reviewFinds('EY', ['eyes', short 0/1, seat, space])`.
- A clue with a beat of its own does it in the scene when the act says (`show.beat`, seconds into it), and by the clock on
  the board. `show.frame` says what they face: a wall, a door's leaf as it hangs, or the way a trail goes.
- Their flashlight really lights a sculpted clue (`show.light`, `relief.js` uTorch): on a dark street it is hard to see without.
- The scene waits for the clue's textures (`discoveries.prepare`), 8 seconds at most; then only the card. While it waits they get
  a third of each frame (`tick(t, hurry)`), so a slow machine gets there too.
- Finding clear floor asks thousands of rays: only against `nearby()`'s triangles (a shop's shelves took 15 s without it).
- Done: PA, CM, GL (a scene from each side of the window), EY, CK, WT, OF, HL, IR, GS, FL, TB, US, CS, BA. To do: every clue after them as it is redesigned.

**See them:** run `npx vite --port 5179` and open `/tools/clue-sheet/` for all 29, moving: each against a
stand-in for the board's door, wall or window where it dresses one, and both stagings of a clue that has two.
Add `?t=4` to freeze the clock and `?only=<visual>` for one at a time. `docs/evidence-art/clue-sheet.png` is a
still of the sheet.

## The rules for every clue

1. **One picture for every holder.** Three to seven monsters leave each clue. The asset must fit all of them and
   name none of them: no horns, no feathers of one species, no cultural markers that point to one holder.
   There are no per-monster variants, because a variant would give the answer away.
2. **An ordinary thing with one wrong detail.** The ordinary thing makes it readable at a glance (a door, a
   bed, a clock). The wrong detail makes an investigator stop. **The wrong detail is the animation**, and it is
   the only thing that moves.
3. **The night.** The team searches in the evening before midnight. A clue is either a trace that earlier nights
   left, or something happening now. Show no clock time, no daylight, no season and no dawn.
4. **The setting.** Cape Lament is a small 1994 town on the Oregon coast: wood-frame houses, asphalt, rain,
   streetlights, marsh and shore. Flashlights, rotary phones, CRTs, carburettor engines and photocopied posters
   all fit. Mobile phones, LEDs and anything newer do not.
5. **Read from the board camera.** The camera looks down at about 45° from a few spaces away. It can turn, so a
   clue may be seen from any side. Read order: silhouette first, then value contrast, then colour. Small
   things may be made up to about 2× life size (the child's shoe is 2.2×). Keep the wrong detail big enough
   to see moving from there.
6. **Where it turns up, and what it hangs on.** Every clue names a place (`place` on its card; the places are
   in `src/game/cluePlaces.js`). When a card is turned at a spot, the rules deal a face-down card that fits the
   spot if one is left. If none fits, the card still turns, but its picture shows on the nearest space that
   fits, and a trail of pale marks leads there from where it was found. So a clue never has to bring its
   setting with it: **no stage flats.** A clue on a door, a wall or a window dresses the board's own, and the
   asset is only the dressing:
   - **The board's door** (`render/board.js`): an opening 1.2 m wide and 2.1 m high, in a dark casing of two
     posts 0.12 m wide and 0.525 m deep and a head. The leaf is 1.18 × 2.06 m and 0.21 m thick, with two dark
     rails and a brass knob 1.06 m from the hinge and 0.95 m up. It hangs on its west or north jamb. An
     unlocked door stands ajar by about 23°, into the building (between two rooms, into the east or south
     one); a locked door is shut. A small green or red mark on the floor under it says which. Build what goes
     on the leaf as its own object, in the leaf's frame (origin at the hinge, at the foot, the leaf running
     along +X): the game swings it with the leaf. Build what goes on the casing or the wall in the edge's frame
     (origin at the centre of the doorway at floor level, X along the edge, +Z into the space it is seen from).
   - **The board's wall:** 2.6 m high and 0.35 m thick; its face is 0.175 m from the edge's centre line. In the
     cutaway view the walls are lowered to 0.8 m, and whatever hangs on a wall or a door is squashed to fit, so
     keep it flat to the wall and readable when squashed.
   - **The board's window** (a storefront): glass 0.12 m thick from 0.6 m up to the wall's top (2.6 m), across
     6.3 m of the 7 m edge, between masonry piers 0.35 m wide, over a painted bulkhead. In the cutaway view the
     sill drops to 0.3 m. Put what is on the glass just off its faces (0.07 m from the centre line): anything
     inside the glass is hidden.
   - **Out of doors** a clue points somewhere when its place is about something (the drag marks run toward the
     water; the child's shoe points away from the nearest front door; the hoofprints lead to it): build it
     pointing along +X.
   - **Two stagings** are allowed where the card names both, never one per monster: Roots Grown Overnight (floorboards
     in a room, pavement out of doors), Spontaneous Combustion (floorboards, dry grass) and Torn Open From
     Above (the roof come down into a room; out of doors, against a building's wall, the gutter torn
     down).
7. **Footprint.** Fit within a 5 m circle at the centre of the space (a space is 7 m), and no piece taller than
   about 3 m. A free-standing prop shows at 80% on a space of its own and at 55% when the space holds more than
   one find. Build at true scale; the game scales it. A clue on a door, a wall or a window is always at true
   size, so it fits what it hangs on, and stands within about 2 m of that edge.
8. **The ground stain.** Under every prop is a stain painted into a 256 px texture covering 0.9 of the space.
   It is mud, blood, frost, a rug or a glow, and it is what catches the eye from a distance. The Blender
   version can ship a stain texture of its own or keep the coded one.
9. **Night readability.** The board at night is far darker than a daylit render. The placeholders give every
   lit part 30% of its own colour as glow (`NIGHT_LIFT` in `clues.js`). Plan values for that dark: pale
   things (bone, paper, sheets, frost) carry the picture, and dark things need a pale edge or a stain under
   them.
10. **Technical.** Follow `docs/ASSET_BUDGET.md`:
    - one mesh, vertex colours `Col`, one material plus one glow material, no transparency except glows;
    - ≤ 2,000 triangles, a `shadow` stand-in if it casts, ≤ 150 KB .glb;
    - metres, origin at the base centre, facing Blender +X;
    - export with `tools/blender/gltf_settings.py` (`export_prop()`).

    The one addition (a proposal, since the game doesn't load animated props yet):
    - The moving part(s) stay separate objects named `beat_<what>`, animated by one looping Action named
      `Beat`, 4–9 s.
    - Object transforms are preferred. Bones are allowed only where cloth or hair must bend (the sheet, the
      knot, the hair, the roots).
    - Most of the loop is still; the beat is short.

    - A clue on a door also names the parts that ride on the leaf `leaf_<what>`, so the game can hang them on
      the board's leaf and keep them with it as it swings.

    When the first asset lands, `clues.js` swaps that clue's builder for a loader for
    `public/models/clues/<visual>.glb` that plays `Beat`.

### The redesign (designer, 2026-12-29)

*"Redesign the look of all evidence spaces... in as much detail as possible without violating the budget...
unsettling, decayed, violent, or otherwise horror themed... mesh seamlessly with the surrounding environment."* One
clue at a time down the list, each approved before the next. The rules above stand, except how a clue is made:

- **Made in code, not Blender**, each in its own file in `src/render/clues/`: it can then follow the board's slope,
  its ground, doors, walls and glass exactly, and adds nothing to download.
- Budget a clue: **≤ 2,000 triangles, ≤ 512 px across its one baked texture**, few draw calls. A texture is painted a
  few milliseconds a frame (`kit.bake`), so turning up a clue never stops the game.
- `src/render/clues/relief.js` is the sculpted ground: one height function gives the mesh, the colour, the shade in
  the hollows, the ridges and the wet. `kit.lay` puts a mesh on the space's own slope.
- **Judge it on the board**, in the night's light, on every ground it can turn up on, and not only on the clue sheet:
  `node tools/clue_board.mjs` photographs a clue on any space of a map.

| Clue | Redesign |
|---|---|
| PA Giant Pawprints | approved 2026-12-29 |
| CM Claw Marks in a Locked Room | approved 2026-12-29 |
| GL Glass Broken Outward | approved 2026-12-29 |
| EY Eyes in the Dark | approved 2026-12-30, with its scene |
| CK Every Clock Stopped | approved 2026-12-30, with its scene |
| WT Drag Marks to the Water | approved 2026-12-30, with its scene |
| OF Offerings Licked Clean | approved 2026-12-30, with its scene |
| HL A Hollow Body | approved 2026-12-30, with its scene |
| IR Mirrors Turned to the Wall | approved 2026-12-30, with its scene |
| GS Coffin Under the Floorboards | approved 2026-12-31, with its scene |
| FL Flies at a Sealed Door | approved 2026-12-31, with its scene |
| TB Knotted Bedsheets | approved 2026-12-31, with its scene |
| US A Shadow With No Owner | approved 2026-12-31 |
| CS Frost That Won't Melt | approved 2026-12-31 |
| BA Barricaded From Inside | approved 2026-12-31 |
| LH A Doorway That Repeats | approved 2027-01-01 |
| PL Wandering Lights | approved 2027-01-01 |
| RF Roots Grown Overnight | approved 2027-01-01 |
| CH A Child's Shoe | approved 2027-01-01 |
| HR Long Wet Hair | approved 2027-01-01 |
| PB Blood With No Body | approved 2027-01-01 |
| SY Torn Open From Above | approved 2027-01-01 |
| BN Bones Picked Clean | approved 2027-01-01 |
| BU Scorched Room | approved 2027-01-01 (and SC Spontaneous Combustion, kept as a spare) |
| SM A Dismantled Engine | approved 2027-01-02 |
| VN A Wall of Missing Posters | approved 2027-01-02 |
| CP Pavement Cracked by Footsteps | approved 2027-01-02 |
| HF Hoofprints From Nowhere | approved 2027-01-02 |
| WD Esoteric Symbols (was Wards Torn Down) | approved 2027-01-02 |
| TS Transformation Site (a Lair) | built with its scene, awaiting approval |

## Palette

Night blue-greys for the ground and walls (`#3a3c34`, `#8d8577`), and dark woods (`#4a3022`, `#5a3a24`).
Accents carry the clue:
- bone and paper `#e4dcc4`
- old blood `#30020a`–`#6a0008`
- frost `#d8ecff`
- marsh light `#d8ffe8`
- eyeshine `#d8ff70`
- embers `#ff5a10`
- the doorway's violet `#a070ff`

Red is kept for blood and the child's shoe. Glow is kept for things that are light: eyes, marsh lights, the
doorway, embers, the stove, the flashlight.

## The clues

Each entry gives the card text, the evidence sets that carry it (a family is one set), and the notes. "Fits"
says why each holder leaves it, so the picture can be checked against every one.

### PA Giant Pawprints · `pawprints` · 4 sets
*Shaped like a dog's, but wide as a dinner plate, the stride far too long.*
- **Fits:** the Werewolf family (wolf); the Barghest family (the great black dog); the Hellhounds; the
  Skinwalker (it runs as an animal).
- **Place:** out of doors.
- **Picture (redesigned and approved 2026-12-29; `src/render/clues/pawprints.js`):** it stepped
  in a bit of mud. The trail begins in the mud (no print before it): giant prints 1.2 m apart, shallow, rain standing
  in them and shining under the moon. Past the mud they go on to the end of the space over bare ground, each fainter
  than the last.
- **The designer's revisions (2026-12-29):** the first version had a victim's shoeprints, raked fingers and blood in
  the prints: "a little much". No victim and no blood here; not conspicuously deep; the prints carry to the end of
  the space. Then: they begin in the mud and fade after it.
- **Wrong detail / beat:** the last print presses itself down with nothing there to make it, water seeps into it, and
  it fades away again (9 s).
- **Finding it (`Find_Paws`; 7.4 s, then 3.7 s; approved 2026-12-30):** they follow the trail, go down on a knee and put a hand over a print far
  bigger than it. In front of them the next one presses itself down, with nothing there; they're up and back, the light on it,
  then on past it, over nobody.
- **On the board:** it follows the space's own slope, takes the colour of its ground (silt on a road, wet sand on the
  beach), fades into it, runs along a street, and goes up over the curb where the road ends.
- **Cost:** ~1,320 triangles, 1 draw call and the stain, one 512 px texture (and its normal map), nothing to download.

### CM Claw Marks in a Locked Room · `lockedClaws` · 3 sets
*Deep gouges on the inside of a door that was locked.*
- **Fits:** the Werewolf family (the man locked himself in before he turned); the Redcap family (iron talons);
  the Ahool (claws).
- **Place:** in a room with a door. On the board's own door, on the leaf's face toward the room.
- **Picture (redesigned and approved 2026-12-29; `src/render/clues/lockedClaws.js`):** the door
  clawed from top to bottom, over and over: seven sets of four gouges, the old ones grey, the new ones raw, pale wood
  with torn lips. They crowd round the bolt, still shot, and the wood under it is dug out in a hollow. Splinters hang
  from the leaf and lie in a drift at its foot. No blood.
- **Wrong detail / beat:** four fresh gouges drag themselves down the wood in three pulls, with nothing there to make
  them, and the shavings drop to the floor (9 s).
- **Finding it (`Find_Claws`; 7 s, then 3.6 s; approved 2026-12-30):** the light goes up the door and down it; they put their fingers in the
  cuts and draw them down. Beside their hand four new ones drag themselves down, in three pulls; they snatch it away, and
  back off a step at each. Seen from the side the new ones are on.
- **On the board:** where the wood is whole nothing is drawn, so it is the board's own leaf; the cuts go over its two
  rails and swing with it. A locked door has its bolt home in a plate on the wall; one standing ajar has been forced,
  the bolt sticking out past the leaf and the plate torn half off. Mirrored for the leaf's other face.
- **Cost:** ~1,540 triangles, 6 draw calls and the stain, one 512 px texture (and its normal map), nothing to download.

### GL Glass Broken Outward · `glassOut` · 5 sets
*A window smashed, and every shard lies outside. It was broken from within.*
- **Fits:** the Werewolf family (it breaks out); the Banshee (her keen shatters glass); the Poltergeist (things
  thrown from inside); the Golem (a body of clay through the wall); the Ahool (it takes its prey out through
  the window).
- **Place:** a space with a window on one side, seen from either side. On the board's own window.
- **Picture (redesigned and approved 2026-12-29; `src/render/clues/glassOut.js`):** one pane of
  the window burst: a real hole in the board's own glass, broken in straight snaps, with two long teeth hanging from
  the top and stubs along the sill, its edges as thick as the glass, cracks running out to the frame. Over two hundred
  pieces lie out of doors, in a fan up to 4 m from the wall, the biggest slabs dropped against its foot. Indoors the
  floor is bare. No blood.
- **Wrong detail / beat:** all of the glass is on the wrong side. It lies still, a piece catching the light here and there.
  (Until 2026-12-30 a shiver ran out over it, as of something walking off: it read as a wave. **Nothing unseen walks on
  it**: designer.)
- **Finding it (`Find_Glass_Out`, `Find_Glass_In`; 7.2 s, then 3.7 s; approved 2026-12-30):** out of doors they lean to the hole with the
  light. The last loose splinter trembles in the frame, slips, and smashes under it: they jump, see how much of it lies out
  here round their feet, and turn to the dark behind them. From indoors it falls away outside; they put the light out after
  it, over all the rest, and step back from the window. Nothing else moves.
- **On the board:** the hole is left out of the window's glass by its own material (`src/render/brokenGlass.js`), so
  the room or the street shows through it, whether the glass is lit or dark. It is fitted to one pane between that
  building's window bars, comes down with the walls in the cut-away view, and the pieces lie on the ground of the
  space outside, over the curb.
- **Cost:** ~1,090 triangles, 3 draw calls and the stain, one 512 px texture, nothing to download.

### EY Eyes in the Dark · `eyeshine` · 6 sets
*Eyes behind black glass, too high for a man. They close, and open again in another pane.*
- **Fits:** the Barghest family (eyes like saucers); the Skinwalker (a man's eyes in an animal's head); the
  Wendigo; the Shadow People; the Gremlin family (eyes in the dark of a machine); the Corrupted Yaksha.
- **Place:** a space with a window on one side, in a room or out of doors (a door until 2026-12-30). At the board's own
  window.
- **Picture (redesigned and approved 2026-12-30; `src/render/clues/eyeshine.js`):** only there while
  it is being found; the window is an ordinary one before and after. Every pane goes black, whatever is lit behind it,
  the dark spreading like smoke from where the eyes are, with old dirt run down it and one pair of wet, lidded eyes at
  the glass. **Eyes need a great deal of dark round them** (designer: at a door, against lit wood and plaster, they
  looked goofy). One pair at a time, so it may be one thing or several. Nothing of a face. From the other side of the
  window there is nothing, and the room keeps its own light.
- **Finding it (`Find_Eyes`; 8 s, then 4 s):** they walk along the window, watched from higher than a man's eyes. The eyes
  close, and are open again in the next pane, where they stop. They feel it, look round, and turn on it with the
  flashlight. It holds still a moment, its head going over; then it draws back into the dark and is gone, the dark
  closes after it, and there is the room again, with a little breath on the glass that fades.
- **On the board:** nothing stays (`passing`): the Casebook has it. Fitted to that building's bars (the high pair in the
  little panes over a transom, if it has one). With no window (an old save, a map without one) only the card says it.
- **Cost:** 4 triangles, 1 draw call, no texture; the clip library is 14 KB.

### CK Every Clock Stopped · `stoppedClocks` · 6 sets
*Every clock in the building stopped at the same minute, as for a death. No one here has died. Yet.*
- **Fits:** omens of death. The Barghest family (seen before a death); the Banshee; the White Lady; the
  Dullahan family (where it stops, someone dies); the Ankou (the collector of the dead); the Sluagh (it comes
  for the dying).
- **Place:** in a room, against one of its walls if it has one; if not, standing in the middle of it (no wall clock then).
- **Built** (2026-12-30;`src/render/clues/stoppedClocks.js`, ~990 triangles, 5 draw calls and the floor's dark, one 512 px
  picture): a tall-case clock rotting where it stands, its trunk open and its pendulum stopped at the end of its swing, where
  nothing holds it; a clock on the wall and one on a stool, at the same minute; a standing mirror hung with black crape,
  moth-eaten and slipped off one corner, the glass black. Every hand stands at
  midnight (designer, 2026-12-30): they are found before it, stopped at an hour that hasn't come yet. The finder's watch too.
- **Wrong detail / beat:** every 4 s all the second hands strain to go on, together, and fall back to the same second.
- **Finding it** (`Find_Clocks`, 5.9 s, short 3.1): a hand on the case and an ear to it: nothing, but the hand strains. They
  look at their own watch, and hold it to their ear. Then the dead clock strikes, once, its hands where they were. Nobody is there,
  and nothing moves that a clock couldn't.

### WT Drag Marks to the Water · `dragMarks` · 6 sets
*Two heel furrows down to the water's edge. Nothing comes back.*
- **Fits:** the water dwellers, who take people under: the Kappa, the Weeping Kappa, the Ushi-Oni (coast and
  rivers), the Lantern Man (into the marsh), La Llorona, the Kelpie. This code also marks them in the rules:
  they move 1 further through Flooded Out.
- **Place:** out of doors within 3 spaces of water. The furrows run toward the nearest water.
- **Built** (2026-12-30; `src/render/clues/dragMarks.js`, ~1,280 triangles, 2 draw calls and the damp, one 512 px picture): two heel
  furrows through wet silt (its colour from the ground: `GROUNDS`), scuffs where they begin, deeper toward the water and off the
  space into it. They waver and kick (straight ones read as tyre tracks). A shoe stands stuck in one, full of water; past it the furrow
  is a bare heel's. Pondweed. No blood, no other track.
- **Wrong detail / beat:** the water rises in the furrows by itself, brims, and sinks away again (11 s; `flood` in `relief.js`).
- **Finding it** (`Find_Drag`, 5.6 s, short 3.35): down on a knee by the shoe, a hand in the furrow; the water comes up over their
  fingers. They back off, and put the light along the furrows to the water. Nothing is there.

### OF Offerings Licked Clean · `lickedBowl` · 5 sets
*Rows of bowls before a small shrine, licked clean years ago. The last were never touched. The candles are still lit.*
- **Fits:** the Preta family (hungry ghosts); the Kappa and Weeping Kappa (offerings to the river); the Duppy
  (food and rum left for the dead); the Corrupted Yaksha (a shrine spirit). Something was fed, and the arrangement has lapsed.
- **Place:** the corner of a room (`corner`: a plain wall with another wall, or a window, beside it). The board's loose furniture there
  makes way (`clears`).
- **Built** (2026-12-30, the designer's scene; `src/render/clues/lickedBowl.js`, ~1,800 triangles, 5 draw calls, 512 px): a low
  table in a corner no lamp gets into; a little black house of a shrine, its doors open, and in it a figure wrapped in cloth, with no
  face (no one people's shrine); eight bowls in rows, six licked clean, the last two dried and gone over; antique brown bottles, one
  fallen; fruit, webs, dust over all of it, and two clean rings where something was taken away.
- **Wrong detail / beat:** everything is years deep in dust, and the candles are burning. Every 9 s, with no draught, the flames lean in
  toward the shrine together, sink, and stand up again.
- **Finding it** (`Find_Shrine`, 6.1 s, short 3.4): the light darts from corner to corner, finds the shrine and holds; their hand comes up over
  their mouth; it sinks to the bowls, and the camera goes slowly in on them (`show.zoom`, `show.close`). Nothing is touched.

### HL A Hollow Body · `hollowShape` · 4 sets
*Someone asleep, the covers up to their chin. It is only the outside of them.* Rebuilt 2026-12-30 (designer: true of every holder); `src/render/clues/hollowShape.js`.
- **Fits:** the Skinwalker (a skin it climbed out of); the Aswang (the false body it leaves so nobody misses them); the Pishtaco (emptied
  out, and tucked back in); the Manananggal (what she leaves at home; the split is widest low down, by the waist). Not the Kage-onna: she has A Doorway That Repeats now.
- **Place:** in a room; along a plain wall if it has one, else free in the middle. Furniture there makes way.
- **Picture:** an iron bed, a wool blanket, slippers beside it; somebody on their side, their back to the room (no face, so nothing says
  who). Under the covers a dry shell, thin as paper, split down the back like an insect's cocoon (designer, 2026-12-30): ragged curled lips of pale wet
  membrane, side cracks, threads across the gap, sour yellow and brown dried round it; dark and veined inside.
- **Wrong detail / beat:** it breathes; then the breath goes out of it till the covers lie flat; and slowly it fills again (16 s).
- **Finding it (`Find_Hollow`, 5.9 s, short 3.35):** a hand on the shoulder dents it; the covers come down with the hand; the flashlight at the
  split lights the whole shell from inside, empty; they pull away, and it folds in on itself. Sounds: `husk-dent`, `husk-fold`.
- **Traps:** a clean-edged tear round the waist reads as a belt; brown-black lips and an orange glow read as a burn (BU has that); no arm or shoulder, and it reads as a cocoon; a face drawn on cloth is a cartoon ghost;
  the shell must stay well under the covers (it is drawn smaller there). No blood.
- **Budget:** ~1,760 triangles, 3 draw calls and the ground stain, one 512 px texture (the split is cut in its alpha: `ragged()`). Covers and shell are moved in code, only while they move.

### IR Mirrors Turned to the Wall · `turnedMirrors` · 6 sets
*Every mirror in the building turned to face the wall, the plaster scratched around each hook.*
- **Fits:** the Strigoi (no reflection); the Lesser Rakshasa (a mirror shows its true shape); the Jiangshi
  (frightened by its own reflection); the Aswang (its reflection is upside down); the Kage-onna and the Borrowed Shadow
  (what is seen of them and what is there don't agree). Somebody couldn't bear what the glass showed; it never says what.
- **Place:** in a room with a plain wall, on the board's own wall (above a church's or a hall's panelling: nothing hangs under 1.3 m).
- **Picture:** seven mirrors of every shape hung with their backs to the room: damp boards, torn brown paper, framers'
  labels, gilt only at the edges, on twisted cord. A tall one leans on its face; a hand mirror lies face down. Four nails at a
  time have clawed the plaster round every hook, and it lies along the foot of the wall.
- **Wrong detail / beat:** the oval one comes slowly round on its cord, as far as the edge of its glass, and goes back (15 s).
- **Finding it** (`findMirrors`, 7 s): the light along the backs; they turn the oval one round. The glass has gone black from the
  edges in, and it is scratched out where a face would be: they see their own head and shoulders in it, and no face. They let go, and it
  turns its back again by itself (the cord is twisted), and knocks. Sounds: `mirror-turn`, `mirror-knock`.
- **Traps:** scratches straight up and down read as feathers, long ones under the face as a skeleton's hand; a bright glass hides who is in it;
  nothing may stand in the mirror but whoever looks.
- **Budget:** ~940 triangles, 5 draw calls and the ground stain, one 512 px texture.

### GS Coffin Under the Floorboards · `graveSoil` · 12 sets (6 families)
*The floor is burst open from below. Under it is an old grave, and the coffin is empty.*
- **Name:** Grave Soil Indoors until 2026-12-31 (designer: name what we're looking at). Not "grave": the Lair Uncovered Grave has that word.
- **Why it's there** (designer, 2026-12-30: a heap of earth with a coffin in it on top of a floor made no sense): the house stands on an old
  burial, and something has come up through the floor. Ask of every clue how it got there.
- **Fits:** the Strigoi, the Jiangshi and the Nachzehrer climbed out of it; the Ghūl dug its way to it and emptied it; the Ankou came to
  collect; a Shade is whoever lay there, loose in the house.
- **Place:** in a room, in the middle of the floor; the furniture makes way. It takes the floor it's in (`c.floor`): boards, their seams showing near the
  hole; carpet or linoleum torn back, with bare boards under it.
- **Picture:** boards snapped upward round a ragged hole, only as much earth as came up with them; down in the dark a six-sided coffin, its lid
  broken outward and still whole over the feet, the lining stained and in shreds. Nobody.
- **Beat:** a little loose earth runs over the edge and falls in (11 s).
- **Finding it** (`findSoil`, 7 s): the light follows the earth to the hole; they kneel at the edge and shine it down, and the camera leans over with
  them; the board under their hand gives (their own weight: nobody unseen), the earth runs in after it, and they scramble back. Sounds: `soil-press`, `soil-gives`.
- **How:** the hole is one flat piece whose shader follows the eye's ray down to a baked bed (colour and height); nothing is cut from the floor. So
  nothing solid shows below the floor: what falls in is drawn by that shader too (`uFall`).
- **Traps:** an even light makes it shallow; a regular tooth on the broken wood is a comb.
- **Budget:** ~1,300 triangles, 4 draw calls and the grit, two baked pictures (300 and 372 px across).

### FL Flies at a Sealed Door · `sealedFlies` · 3 sets
*Someone taped this door shut from the inside, then sat against it. The flies are on what they left.*
- **Fits:** the Adze (it strikes through swarms of flies); the Nachzehrer (plague); the Preta family (hunger that wastes
  you away). Each is something a person would shut themselves in from, and tape stops none of them.
- **Place:** the indoor side of a door (`roomDoor`). On the board's own door, shut or ajar.
- **How did it get there?** Somebody shut themselves in here years ago: taped the door, every edge of it and across, in
  layers along the foot, stuffed rags against it, and sat down with their back to it. They are gone; what soaked into the
  wood is not, and that is what the flies are at.
- **The room behind is only a room** (designer: "will it be weird to see that on a door just for the room behind to be
  normal and clean?"). So nothing points through the door: the flies never go under it. And nothing is written on it.
- **Picture:** a door so thick with flies that it only looks dark. Round them, old brown tape, black with the ones that
  stuck to it; rags along its foot; dead flies, and the nearly empty roll of tape on the floor where they sat. Where the
  door has been forced since, the tape's torn ends hang.
- **Under them:** the dark, greasy shape of a person's back and head, slid down the wood, and one handprint dragged down
  beside it. No blood, no body, no face.
- **Beat:** they crawl, always; now and then a few get up, go round and settle.
- **The crawling mass** is one flat piece whose shader draws four layers of flies (`heap`, `sealedFlies.js`); the 290 that
  fly are drawn one by one. ~1,820 triangles, 6 draw calls.
- **Finding it** (`Find_Flies`, `findFlies`): a hand out to the dark door; it all comes off at them; arms over their face,
  beating at it; the flies scatter into the dark of the room; the light finds what they were on, and then the roll of tape.
  On the board they are back a few at a time.

### TB Knotted Bedsheets · `knottedSheets` · 4 sets
*Bedsheets braided into hard knots, and the mattress crushed in, as if something heavy had sat on the sleeper's chest.*
- **Fits:** the night-riders, who sit on the chest and drain the sleeper: the Strigoi, the Mare family (the
  mare-knot), the Night Hag, the Nachzehrer (its kin waste away).
- **Place:** in a room, in the middle of the floor.
- **How did it get there?** Somebody grew afraid of their own bed: they dragged the mattress out to sleep anywhere else, and
  drank coffee so as not to. It found them there too. So it can lie in any room, a shop or a church as well as a house.
- **Picture:** a stained old mattress on the floor. The sheets are braided, tight and even as a mane, from its corners to
  one hard knot over where a chest would be, and on to four cuffs, for wrists and ankles, drawn shut to nothing. Under
  the knot the mattress is crushed in to its springs. A sweated-through pillow; three mugs. Nobody is in it; no blood.
- **Never:** hair, a hoof, a grave cloth (each names a holder); anything unseen sitting on it.
- **Beat:** every 14 seconds the braids all draw tight at once, and the mattress folds up a little round the hollow; then
  slowly they give.
- **Finding it** (`Find_Knots`, `findKnots`): down on a knee; they lift one of the cuffs, and it shuts on their wrist, and
  every braid on the bed with it; they are dragged down, brace, and tear loose; the light finds the hollow under the knot.
- ~1,805 triangles, 2 draw calls, a 512 px texture (the mattress) and a 256 px one (the braid and the pillow).

### US A Shadow With No Owner · `ownerlessShadow` · 6 sets
*A shadow on the wall that doesn't move when the lamp does.*
- **Fits:** the Shadow People; the Shade family (shadows of the dead); the Night Hag (the figure at the foot of the
  bed); the Sluagh (the dead); the Preta family (starved spirits kept to the dark: the weakest fit).
- **Place:** in a room with a plain wall. On the board's own wall.
- **How did it get there?** Nobody knows, and the people of the house tried to be rid of it: they whitewashed it over, coat
  after coat. It is on top of every coat. They gave up, and left the ladder, the pot and the brushes.
- **Picture:** a person's fuzzy shadow on the wall, too thin, its fingers too long, and on the floor from the wall to where its
  feet would be; nobody stands there. Its head is in profile. An old lantern lies on the floor where whoever found it let go of
  it, burning low, and throws the ladder's shadow up the wall.
- **Never:** eyes (only the hollows where they'd be), a weapon, horns or wings; the shadow walking, or any of it but the head moving.
- **Beat:** 16 seconds: the flame dips, and when it comes up the head is looking out of the wall; it dips again, and it is in profile.
- **Finding it** (`Find_Shadow`, `findShadow`; the designer's own scene, 2026-12-31): the room is dark (`show.dim`). They light an old, dim
  lantern, and there is an arm's shadow on the wall. Slowly they raise the flame to the head, in profile. The flame goes out,
  and comes on, and the head is looking straight at them. They drop the lantern, back away looking to one side and the other,
  and go. It lasts 8.2 seconds, a little longer than the others (`most`); the short version, 4.
- The wall is one see-through sheet with its own shader: the lantern's light and the ladder's shadow are worked out from where
  the lantern really is, in a hand or on the floor; the shadow is baked, both heads of it, and no light touches it.
- ~660 triangles, 6 draw calls, a 512 px texture, a 64 x 96 one and a 48 px one.

### CS Frost That Won't Melt · `frostHands` · 4 sets
*Frost on a window beside a lit stove, with handprints pressed into it from the other side of the glass.*
- **Fits:** the cold of the dead and the starved, outside, wanting in: the Shade family (shadows of the dead), the Wendigo (winter and
  hunger), the White Lady (a dead woman at the window), the Poltergeist (cold spots: the weakest fit, since it is indoors already).
- **Place:** in a room with a window. On the board's own window, in one pane of it, whatever its bars.
- **How did it get there?** It grew where the hands were. Whoever lives here dragged a paraffin stove up to the glass, boiled a
  kettle on it, and scraped the whole window clean but for one print that wouldn't come off; the scrapings lie in a heap beside the
  lit stove, as dry as when they fell.
- **Picture:** feathers of frost over the glass and its rail, off the sill in icicles, down the wall and over the floor to the stove's
  feet. In it, the prints of dozens of hands, long in the finger, put there from outside, some higher than anybody could reach,
  some dragged down.
- **Never:** a face or a figure at the window; claws; anything but a person's hand, too long.
- **Beat:** 15 seconds: the stove clears a patch of the glass; the frost feathers back over it, and the prints are where they were.
- **Finding it** (`Find_Frost`, `findFrost`; the designer's scene, 2026-12-31): a clean window, but for one print and a small patch of frost round
  it. Their breath smokes. They reach for it, think better of it, reach again, and the ends of their fingers brush it. The frost runs
  out from there over nearly all the glass, down the wall and over the floor (`show.spread`), and it is full of hands. They snatch
  theirs away and back off, their light going up and across the prints. Sound: `frost-spread`.
- One frost for glass, wall and floor (`aOn`: where a spot is on it), its feathers and the prints baked; under the sill it stands out on the
  foundation stone where there is any (`c.foot`, render/discoveries.js). `parts.js`: small solid things, shared with US.
- ~1,950 triangles, 6 draw calls, two 512 px textures.

### BA Barricaded From Inside · `emptyBarricade` · 5 sets
*Furniture stacked hard against the door from inside the room, and no one in there to have stacked it.*
- **Fits:** something wanted in, and somebody in here kept it out; and they are gone all the same. The Mare, the Mother of Mares and the Night Foal
  (they come to a sleeper), the Shambler and the Hidebehind (they come after people), the Poltergeist (it breaks up the furniture and the
  doors), the Shadow People and the Kage-onna (a shut door is nothing to a shadow: the weakest fit for the damage).
- **Place:** in a room with a door. In the board's own doorway, with a leaf of the clue's own in place of the board's (`ownLeaf`; render/board.js
  `hang`), the same size, colour, rails and knob, so its holes are holes. It opens into the room, being barricaded from there.
- **How did it get there?** Somebody dragged all they had to the door, and it held. (The first version, tied shut from inside a wardrobe,
  made no sense: a wardrobe has nothing inside to tie to. Designer, 2026-12-31.)
- **Picture:** a wardrobe on its side on a heap of broken furniture, one of its doors off on the floor; the scores of it all in the floor;
  the door, whole enough on this side, and on the other scored every way, gouged, with pieces gone from it and from its edges.
- **Never:** claw marks (four in a row are CM's); furniture that moves by itself; a body; blood; anything written.
- **Beat:** 14 seconds: the door swings a little on what is left of its hinges. A locked one stays shut.
- **Finding it** (`Find_Barricade`, `findBarricade`; the designer's scene): the wardrobe leans on the door. They put a shoulder to it: it rocks, and
  settles; again, and it goes over with a crash that jolts the shot (`show.shake`; none for whoever asks for less motion), and one of its
  doors comes off. They pull the door open, and its other side comes round into the light. A locked door doesn't open (the rules): they try
  it, and the film cuts to the far side of it, their light coming through the holes. Sound: `wardrobe-down`.
- ~1,150 triangles, 3 draw calls, two 512 px textures.

### LH A Doorway That Repeats · `repeatingDoor` · 4 sets
*Through the doorway is the same room again, with you standing in it, your back turned.*
- **Fits:** the Shambler (impossible geometry); the Lesser Rakshasa (illusion); the Mare family (dream logic); the Lantern Man (it leads
  you in circles); the Kage-onna and the Borrowed Shadow (one of you too many: the weakest).
- **Place:** in a room with a door. The board's own doorway, with a leaf of the clue's own (`ownLeaf`), for the scene.
- **How did it get there?** Nothing was brought: the way out comes back in, for a moment. It was only ever in their head (designer, 2026-12-31).
- **Picture:** through the doorway the same room again, and whoever is in it, from behind; and the next. It is the real room, drawn again
  from as far behind the camera as the rooms are apart (`roomView`, 4.2 m), each through its own doorway, the deepest first. Each room is
  darker and greyer than the last, the damp coming in from its frame.
- **Never:** a glow or a colour round it; a face (their back is always turned); anyone in there who isn't out here; whoever finds it
  puzzled (no hand to the head): they are tense, and ready for it.
- **On the board:** nothing stays (`passing`): the door is the ordinary door again.
- **Finding it** (`Find_Repeat`, `findRepeat`): they open the door on somebody with their back turned, start, and brace, the light out and a hand
  ready; so do all of them. The farthest room goes dark, then the next, and the door slams of itself. They snatch it open: only what is
  really there. A locked door stays shut (the rules): they see it through a panel split out of it, and when it has gone dark the door is whole.
- **Cost:** 52 triangles (155 locked) and up to 6 draw calls of its own, no textures; but each room is the town drawn again (about 100 draw
  calls): 3 of them, 2 without shadows, and only during the scene.

### PL Wandering Lights · `marshLights` · 5 sets
*(redesigned and approved 2027-01-01, with its scene)*
- **Picture:** pale lights hang low over a long stretch of mossy ground that isn't ground: a skin of weed, dead leaves and all, over a
  deep black pool. Where it is broken, somebody's flashlight shines up from the bottom, still on, among older ones that went
  out long ago. An old storm lantern is sunk in the bank; sedge, a drowned branch, mist where the lights light it.
- **Why:** it answers the old card's loose end (why is there a dropped flashlight?): somebody followed them.
- **Beat:** the lights hang and drift; the one on the bottom stutters, every 9 s. **Wrong:** a body, a track, something that
  holds the lights, a light with a shape.
- **Finding it** (`Find_Lights`, `findLights`): a hand out to the nearest light, which draws off; a step after it, through the
  weed and in to the thigh, and all the lights go out; back out of it, and their own light down the hole. (A clip keeps their
  feet on the ground, so the act lowers the whole figure while they are in.)
- **Fits:** Lantern Man and Erlking (lights that lead people off), Adze (a light that comes at night); Gloam (it puts lights
  out, and wants them in the dark); Borrowed Shadow (what you see isn't what is there).
- **Size (designer, 2027-01-01):** three spaces in a row, two where three don't fit, out nearly to their edges; **nobody can
  enter them** for the rest of the night, monsters included, but all can see across (`src/game/pond.js`). It is never under
  anyone, on a marker, where the card turned up, or where it would cut a space off; the trail leads to its nearer end.
- **Where:** `softGround`: outdoors, no street and no rock (a bog hole in the road would be as silly as a grave mound in a parlour).
- **How:** one flat piece; its shader follows the sight down through the water to a baked bed, and adds up the beam in the murk
  on the way. The weed's hole (`open`), the ring and the drops (`ring`) and the lights (`lit`, `lure`) are the scene's.

### RF Roots Grown Overnight · `overnightRoots` · 4 sets
*Thick, gnarled roots, burst up from below since yesterday. They are still growing.*
- **The designer's scene** (2027-01-01; replaced a first design with somebody caught in the roots, which they didn't like): someone trudging on into the
  dark puts their flashlight on the space ahead, and there is a root system near the middle of it; its gnarled vines ever so gently undulate as they
  crawl, centimetres at a time, toward the sides of the space.
- **Rules:** "treated in game just like the overgrown brambles event regarding movement penalties": it *is* that Hazard, with `roots` (`mystery.js`):
  entering it ends the movement, a monster is held up once, Fire and blades cut it down (health 6). Cut or torn, the clue lies still, drawn in (`cut`).
- **Fits:** the Erlking, the Corrupted Yaksha and the Pontianak belong to trees; the Duppy lives among the roots of one. No leaf or fruit: it could be any tree.
- **Place:** anywhere, at true size, to the sides of its space (`full`). It breaks what it comes up through: floorboards, slabs, or turf (`plates`).
- **Picture:** a boss of old roots grown through each other, nine crooked ones out from it, forking; the earth they have dragged along.
- **Beat:** each root pushes on 5 to 7 cm and rests, in its own time, for its last third (about a minute); then its end goes on feeling about at the side of the space.
  The bends swell and sink where they are: nothing travels along them.
- **Finding it** (`findRoots`, 7.5 s): a slow walk, head down, in next to no light (`pace`, `show.dim`); the flashlight on, and they stop short; it goes out along
  one root to its end, and the camera with it: past the end, low, with them behind their light. Nothing jumps. Sounds: `light-on`, `roots-creep`.
- **Traps:** roots that arch off the ground are a spider; a fork close to an end is a beak; a growing mesh needs its own depth material, or its shadow is there
  first; `position` is the middle of each ring, so that the slope of the ground moves the root and not its skin.
- **Budget:** ~1,950 triangles, 3 draw calls, two baked pictures (the ground 512 px across, the bark 256 x 512: worked out per pixel, it flickers).

### CH A Child's Shoe · `childShoe` · 5 sets
*A child's shoe, laces still tied, pointing away from home. Beyond it stand others, much older, all pointing the same way.*
- **Idea:** a child got up in the night and walked out of the front door, one shoe on and one foot bare, letting go of everything on the way: a blanket,
  a toy rabbit dragged by its ear. They stood still, both feet together; and there the tracks end, and the shoe stands. Nothing leads away.
- **Fits:** the child-takers: the Adze, the Kappa, the Kuchisake-onna, La Llorona, the Erlking. No water, candy or song: nothing of who was waiting. No blood.
- **Place:** out of doors, within 2 spaces of a front door; it all goes away from the door (`way`: from the door itself, if it's on this space).
- **Picture:** mud from side to side of the space, rain standing in it; the tracks (their own small picture: the ground's is too coarse for a foot of 20 cm).
- **What is wrong:** there are others: thirteen old shoes, of every kind, standing beyond it, all pointing the same way. They are always there (designer, 2027-01-01:
  they used to come and go, and it looked like a fault).
- **Finding it** (`findShoe`, 7.5 s): they follow the tracks and kneel, a hand on the laces; raise the light, and it finds the others, each as it gets to it;
  back to the shoe; up; and the light goes over the same ground again: they all stand there still.
- **Traps:** at true size a child's shoe can't be seen from the board: there it, the tracks and the rabbit are drawn larger (`uGrown`), and not in the scene.
  The mud is drawn a little nearer than it is, so what stands in it must be too (`SOLID`), or its sole is buried.
- **Budget:** ~1,950 triangles, 4 draw calls, two baked pictures (512 and 256 px).

### HR Long Wet Hair · `wetHair` · 6 sets
*Long black hair, dripping wet, wound round a door handle. It is coming out of the lock.*
- **Fits:** the long-haired women of the water and the night: the Banshee (combing it), the White Lady, the
  Pontianak, the Weeping Kappa (its cousin clue, from La Llorona), the Kuchisake-onna, La Llorona.
- **Place:** a space with a door on one side. On the board's own door, round its knob, on this side.
- **Picture** (redesigned 2027-01-01, `clues/wetHair.js`): the hair comes *out of the lock*, yards of it: wound round and
  round the knob, plastered to the wood (up it as well as down), hanging to the floor and lying there in its own water.
  Nobody is on the other side; an open door shows as much.
- **Wrong detail / beat:** it drips, on a dry night; every 13 s it draws tight by itself, turns the knob, and lets it go.
- **Finding it** (`findHair`; the designer's own, 2027-01-01): they come along the wall with their eyes and their light on the
  rest of the room, and feel for the knob behind them without looking. Their hand closes on wet hair. They snatch it back,
  step away, and put the light on the knob; they shake the hand and wipe it on their leg. The hair does nothing of its own
  here. The light must never cross the door before the grab. Filmed from the side of the hinges: from the other, the door's
  frame hides the lock.
- **Leave out:** a comb, a dress, river weed, blood: each is one woman's.

### PB Blood With No Body · `woundlessBlood` · 5 sets
*Too much blood, and the smear of a body hauled off by the feet. The trail gives out after a few yards. Fresh drops still fall where they lay, out of the empty air.*
- **Fits:** the Redcap family (the cap dyed in blood); the Dullahan family (the basin of blood it throws); the
  Pontianak; the Kuchisake-onna; the Manananggal. Each has the blood and leaves no body; nothing says what hauled it off.
- **Place:** anywhere (one staging for a room and out of doors).
- **How it got there:** somebody lay there while it spread round them, and was then hauled off by the feet. Nothing of what did the
  hauling: no footprint. The trail gives out, and there is nobody at the end of it.
- **Picture** (`clues/woundlessBlood.js`, 2027-01-01): a dark pool, cracked at its edge, and in it a drier patch, still bloody, in the
  **rough** shape of a person (designer, 2027-01-01: the first, a clean sharp outline, was too perfect). Their legs are lost in the
  smear, which goes off in one streaked swath, thinner and more broken until it is nothing, a trailing hand's streaks beside it.
- **Wrong detail / beat:** every 2.9 s a drop gathers out of nothing 2 m up, over the chest, the head or the hand, and falls: as
  if they were up there yet, as they lay. No higher: under any ceiling, and too low to be dropped by something flying.
- **Finding it** (`findNobody`, clip `Find_Nobody`, 7.5 s): the light comes in along the trail to where they lay, and a drop comes down on
  the chest. They kneel and hold a hand over where a hand lay; the next drop lands on the back of it. They look at it, and up, and the
  light with them: nothing. One gathers there in the light, hangs, and falls, and the camera goes down with it to the shape and the trail.
  Sound: `blood-drip`. What is on them is `kit.wear`, not `kit.hold` (fingers close on what is held); `kit.topOf` finds the back of a hand.

### SY Torn Open From Above · `skyTorn` · 4 sets
*Part of a roof wrenched away from above. The dark scrap caught on a nail could be feather or hide.*
- **Fits:** the fliers: the Manananggal, the Aswang (in its bird form), the Sluagh (the flock from the west), the
  Ahool. Bats and birds both leave it, so the scrap must read as either feather or hide
  (designer, 2026-12-29: no plain feathers).
- **Place:** a room (until 2027-01-01 also out of doors by a building: a roof is torn open over somebody's head).
- **How it got there:** something took hold of the roof from outside and pulled. It went off with most of it; the rest came down in the room.
  So what is left overhead is bent **up and out**, and what is on the floor is still nailed together.
- **Picture** (`clues/skyTorn.js`, 2027-01-01): a piece of roof, rafters, boards and mossy shingles, propped on its own broken struts,
  its torn end in the air; laths, plaster and splinters round it; moonlight on the floor in the shape of the hole, dust coming down through it.
- **Wrong detail / beat:** the scrap on its nail stirs in the draught, and every 13 s it curls up, slowly, like a hand, and opens.
- **The hole:** the board has no ceilings; a filmed room has (`render/sceneShell.js`), and over this clue it has the hole in it
  (`tornCeiling`): every scene filmed in that room shows it, whoever is in it. This is where the sky belongs. Nothing is ever up there.
- **Finding it** (`findSky`, clip `Find_Sky`, 7.5 s): the light goes over the piece of roof to the scrap. They take hold of it to see what it is, and it
  closes round their hand. They snatch it away; then look up, and the light with them, and the camera from low on the floor: the
  hole, its beams bent upward, the night behind them. They back out from under it, and don't look away. Sounds: `rag-curl`,
  `roof-groan`. (`show.up`: the camera may look up past level, play.js tickFilm.)

### BN Bones Picked Clean · `pickedBones` · 5 sets
*Bones across the floor, gnawed white, and a heap of them beyond: ribs, spines, skulls. All of them are human.*
- **Fits:** the eaters of people: the Wendigo, the Redcap family, the Ghūl, the Hidebehind, the Ushi-Oni.
- **Place:** anywhere.
- **How it got there:** something eats here, often, and lets fall what it has done with.
- **Picture** (`clues/pickedBones.js`, 2027-01-01): one white bone by itself, its end chewed off; farther in another; a third; and the heap
  they come from, spilled over the floor: long bones and small ones every way, ribs still on their spine, a hip, a run of backbone, a jaw, skulls.
  Dry, scored by teeth, broken ends hollow. The first was a woodpile of them, stacked by size: "way too organized, like a log cabin of bones" (designer).
  The bites have no shape of a mouth in them. No blood.
- **Wrong detail / beat:** it has not quite settled: the skull at the top rocks, and comes to rest (13 s).
- **Finding it** (`findBones`, clip `Find_Bones`, 7.5 s; the designer's own scene): the camera comes in ahead of them, on their chest and face. A few
  steps, and they stop, and put the light to their feet: the first bone. Up from it to the second, the third, and the heap, and over that
  to the skull at the top, which rocks. The camera goes where the light goes, and in on the heap. Sound: `bone-tick`.

### BU Scorched Room · `scorchedRoom` · 4 sets
*Black burns run along the walls, level with the floor, and go on round the corner. The paper has browned and curled away. Where a hole is burned through, old wires show.*
- **Fits:** the Hellhounds (hellfire, that burns whatever it goes past); the Ghūl (a jinn of smokeless fire); the Gremlin family (the
  burns follow the wiring); the Umbra (loosely: it works on the lights, and the wires are what feeds them).
- **Place:** a corner of a room (`corner`).
- **Why it is this clue** (the designer, 2027-01-01): one person burned and nothing round them doesn't fit a hellhound, which is hot to everything.
  That picture is kept as Spontaneous Combustion (below).
- **Picture** (`clues/scorchedRoom.js`): on two walls, black burns level with the floor, breaking off and starting again, with tongues up from
  them; the paper browned and sooted over them, and curled off at their edges, in the room's own pattern (`render/wallGlsl.js`). One hole
  right through the plaster and lath: knob-and-tube wiring, brown cloth on white porcelain, one wire burned bare. Subtle: the wires are only found by looking in.
- **Traps:** rows of burns like bricks; too much orange (it reads as lava: the burns are black, an ember here and there); a soft-edged brown blot. No paw, hand or shape in it.
- **Wrong detail / beat:** it is still hot: a thread of fire creeps along the edges from the corner out, and dies (14 s).
- **Finding it** (`findScorch`, clip `Find_Scorch`, 7.5 s): their light follows a burn to the corner and back. They hold a hand near the wall; the
  paper under it lets go at the top and rolls down, and there is the hole; they start back, then bend to look in. Sounds: `rustle`, `ember-breath`.

### SC Spontaneous Combustion · `coldBurn` · a spare: no monster yet
*Somebody burned away to ash where they sat. Their feet are still in their shoes, and nothing around them is so much as singed.*
- **Fits:** none of today's monsters (the designer, 2027-01-01: it wants one whose fire takes one person and nothing else). It is in `SPARE_OBSERVATIONS`
  (`cards/evidence.js`), so it is never dealt; its scene is in the cutscene list. To use it, move it into `OBSERVATIONS` and give it to 3 sets.
- **Place:** anywhere but a street. Two stagings: an armchair on a house's boards or carpet; anywhere else a folding canvas chair, that somebody carried there.
- **How it got there:** somebody sat down, and caught fire, and only they did. (What people have always told of: the chair, the ash, the feet.)
- **Picture** (`clues/coldBurn.js`, 2027-01-01): from behind, the chair is whole. In front it is burned out to its springs where they were, and
  through the seat to the floor; under it ash, with pale chips in it; the floor burned black, and that stops dead. Their feet, in
  their shoes, one fallen over; beside those a newspaper, not even yellowed. Until then it was a bare scorch.
  The burn has no shape of its own: never a paw or a print. No blood.
- **Wrong detail / beat:** the embers round the edge of it brighten and sink again, as at a breath (12 s); smoke goes up all the time.
- **Finding it** (`findBurn`, clip `Find_Burn`, 7.5 s): they come up behind somebody sitting in a chair, smoke going up as from a cigarette; put a
  hand on its back, and lean over. From in front: nobody. They start back; their light falls on the feet; the embers brighten; in on the feet. Sound: `ember-breath`.

### SM A Dismantled Engine · `heapedEngine` · 4 sets
*Torn out of a car and heaped by kind: pistons with pistons, belts with belts, bolts with bolts. All of it is slick with something that isn't oil.*
- **Fits:** the Gremlin and its Swarm (they take machines apart because they can't leave them alone); the Clockwork Golem (something that looks to
  see what is in there); the Pishtaco (what has come out of the cylinders is red, with fat in it: it sells its victims' fat to grease engines).
- **Place:** a street (`machine`). Along the road, its tail where the road goes on (`tail` in `discoveries.js`).
- **How did it get there?** It was in the car. The car is the point: its hood is up, its lamps are on, and its bay is empty.
- **Why heaps** (the designer, 2027-01-01): neat rows are how a mechanic thinks; this tinkers "out of instinct, not education and organization". Like
  goes with like, flung down any way round. **And it doesn't run.**
- **Picture** (`clues/heapedEngine.js`): a small car, dull green going to rust, at the kerb; in its bay only the battery. On the road before it, the block on
  its side, six open cylinders, red and pale fat out of them; then the heaps: nine pistons, the head and covers, the pulleys and gears, the belts, twelve bolts,
  nine valves. Black under each, and smears where they were dragged from the car.
- **Traps:** rows, a cloth, equal spacing (somebody tidy did it); a red car; oil that shines blue. No tools, no tracks, no hand.
- **Wrong detail / beat:** the sorting. Every 13 s the battery fails: the lamps brown, stutter, and come back. Nothing else moves.
- **Finding it** (`findEngine`, clip `Find_Engine`, 7.5 s): they lean in over the side of the car with the light: there is no engine in it. They turn; the
  light goes from heap to heap. They go down and put a hand out to the pistons; the top one slides, they snatch the hand back, and their palm is wet.
  Up and away from it, the light on the block, and in on that. Sounds: `parts-slide`, `heartbeat`, `atk-gasp`.
- **Camera** (the designer: the first one was "really jerky"): one unbroken, slow move (`glide` in `findActs.js`), no cuts, never in and out again. It starts over the
  heaps, looking past them at the car, and comes back to find them as they turn. Prefer this for new scenes; a move's times must follow the short version's too.

### VN A Wall of Missing Posters · `missingPosters` · 4 sets
*Dozens of faces going back decades. The newest is still wet with paste.*
- **Fits:** the takers of many: the Shambler, the Pishtaco, the Kelpie, the Hidebehind. All it says is that people have been going missing here for a very
  long time; nothing on a poster says how, or what.
- **Place:** a street, at the back of a sidewalk (`curb`: discoveries.js): a side where the road doesn't go on, best with no window or door behind it; clear of a door
  if there is one; across a corner at a crossing.
- **How did it get there?** Old plywood hoarding, where people have always pasted notices.
- **Picture:** three grey boards on posts, sixty-odd sheets one over another: brown and worn almost blank at one end, whiter and whiter toward the other. Thirty-six
  faces, drawn by their own light like bad photocopies (`faceOf`); nobody in the game. A few have come down on the sidewalk.
- **Wrong detail:** the newest is so wet that its top half has come away and hangs over its own face. Paste runs down everything below it.
- **Beat:** every 13 s a gust gets under the loose corners, each in its own time (no wave along the wall). The wet one only swings.
- **Finding it:** they come along it with the light, from the oldest. They lift the sheet by its edge (it follows their hand) and press it flat: MISSING, their own
  face, LAST SEEN TONIGHT. They snatch the hand away, it comes slowly down again, and they turn round to the street with the light, their back to all those faces.
  The photograph is of whoever is there (`kit.likeness({ turn, tip })`), taken by the night's own lights moved for one frame. One slow camera move.
  Sounds: `rustle`, `heartbeat`, `atk-gasp`.

### CP Pavement Cracked by Footsteps · `crackedPavement` (`clues/stampedRoad.js`) · 3 sets
*The road is cracked and crushed down, one stride after another, by something far too heavy. One of them came down on a bicycle.*
- **Fits:** the heavy walkers: the Ushi-Oni, the Golem, the Clockwork Golem. No foot can be made out in any crater: it says heavy, and no more.
- **Place:** a street, down the middle of it, end to end of the space.
- **Picture:** four hollows, left and right. The asphalt is all still there (the designer, 2027-01-02: cracked and depressed, never missing): shattered into slabs, each sunk
  and tipped to the middle, cracks running from one hollow to the next. It is laid on as light and shade only, looked down into (`DEPTH`), so the road's own colour and paint
  carry across the broken slabs. What lies in a hollow is brought up along the line it is seen by, or the road would hide it.
- **Wrong detail:** the bicycle. Its back half is pressed flat in the bottom of a hollow; the rest of it stands up bent. No rider, and no blood.
- **Beat:** every 13 s a gust takes the front wheel a little way round, and lets it settle. (No footfalls: the designer wants no steps of an unseen creature.)
- **Finding it:** they come up the line with the light. The bent front wheel is still turning, and catches twice a turn. They kneel and stop it with a hand. In the quiet
  the road gives once more: a crack runs from the crater to their knee, and stays. They get back, and their light goes along the line, past the last crater.
  One slow camera move: in, and out. Sounds: `bone-tick`, `atk-ground`, `soil-gives`, `atk-gasp`, `heartbeat`.

### HF Hoofprints From Nowhere · `hoofprints` (`clues/hoofWall.js`) · 3 sets
*An even line of hoofprints, as if a horse had walked away from a blank wall. It did not start there. The prints come down the wall, from the top.*
- **The designer's (2027-01-02):** "more regular like a horse's"; "the hoofprint trail walking down the wall to meet the trail he was following". (The first version came down
  in the open and struck a front door: dropped.)
- **Fits:** the Dullahan family (the horse, and the coach's); the Ankou (its cart horses); the Kelpie. A big unshod horse at a walk: no rider, no wheel ruts, no water.
- **Place:** outside, against a plain wall of a building (`outsideWall`).
- **Picture:** one walk, one stride (`STRIDE`, `PAIR`: each hind print just behind the fore), down the wall and straight out over the space to its far edge. On the ground, thin mud
  in the colour of its ground (`GROUNDS`), less of it the farther they go. On the wall each hoof has bitten a groove, with the mud round it running down.
- **Wrong detail:** the wall. The stride doesn't change where it meets the ground.
- **Beat:** every 12 s a lump of wet mud slides off a print on the wall and drops. (Nothing treads, and no print comes or goes.)
- **Finding it:** back along the line with their light on it, to the wall. Along the foot of the wall, left and right, and back over the prints: nothing. Then up, and the prints
  come out of the dark one after another to the top of it. A start, a step back, and they stand looking up. One slow camera move.
  The wall is bare in the picture till the light has been there (`show.seen`); while a scene is filmed walls are higher, and the prints go on to the top (`show.roof`).
  Sounds: `bone-tick`, `atk-gasp`, `soil-gives`, `heartbeat`.

### WD Esoteric Symbols · `tornWards` (`clues/tornWards.js`) · 7 sets
*Charms ripped off a door, and the salt before it swept aside by a hand. Where each one hung, someone has chalked a letter in a script no one here can read.*
- **Fits:** what charms keep out: the Night Hag, the Duppy, the Jiangshi, the Lesser Rakshasa (it defiles rites), the Hellhounds (whoever called them opened the way).
  What letters wake: the Golem and the Clockwork Golem. The charms are of no one country and the letters of no alphabet: no cross, no paper talisman, no runes.
- **How it got there:** somebody was afraid, and hung the door with everything they knew. A hand (the salt) took it all down, and wrote in its place.
- **Place:** a door, from either side (`door`).
- **Picture:** nine clean places in the dirt of the door, each with its bent nail and its letter, chalked so hard that it crumbled down the wood. One charm left, in the
  middle: twigs and bones bound in cord, and a holed stone. The rest lie broken at the foot of the door, on both sides of a line of salt with four fingers and a palm drawn through it.
- **Wrong detail / beat:** every 13 s the last charm lifts off the door with no wind, strains on its cord straight out into the room, and drops and knocks on the wood.
- **Finding it:** the light goes from the floor up over the letters to the charm. A hand out to still it; it lifts before they touch it, and points past them. They turn round, and
  search the dark with the light: nothing. It drops, and the knock brings them round again. One slow camera move, from the side of the hinges. Nobody is seen or heard.
  Sounds: `bone-tick`, `husk-dent`, `atk-gasp`, `heartbeat`.

## The Lairs

A Lair with an entry in `CLUES` is drawn and found like any other clue (`discoveries.js` build, `LAIR_FINDS` in `findSights.js`); the others keep their old
decal and props till they are redesigned. What marks it as the Lair on the board is a faint glow round it (`LAIR_GLOW`), which the scene doesn't show. A Lair that
shows itself at midnight has nobody to find it, so no scene.

### TS Transformation Site

- **Look:** somebody knew it was coming. Shoes side by side, clothes folded, glasses on top. From there their hands and knees go off across the floor, and every handprint
  is longer in the fingers than the last, and more crooked, until the fingers are gouges. Nails, teeth and a split ring lie along the way. `clues/changedHands.js`.
- **Wrong detail:** the prints begin as a person's and end as nobody's; and then they stop.
- **Beat (9 s):** the last of them steam, more and less, as at a breath: it has only just happened.
- **Ground:** pale splinters in a wood floor or carpet, turned soil out of doors, stone dust on tile.
- **Fit:** Werewolf, Malformed Werewolf, Prime Werewolf, Wendigo strong; Skinwalker good; Adze fair (its human shape put off). Five fingers to the end: no fur, paw or wing. No blood.
- **Finding it (`findChanged`, 7.5 s, 3.9 s short):** the light goes ahead of them along the hands. They kneel and lay their own hand in one: it covers the palm, no more. It steams
  round it: the floor is warm. They snatch the hand back, get up and back off, and the light goes on, to the last one and the dark past it. One slow camera move. Nobody is seen or heard.
  Sounds: `atk-press`, `atk-gasp`, `heartbeat`.

## The Lairs' places

The Lairs follow the same rules (fit first, then the trail; the Lair rises where its picture is, and a Lair
still hidden at midnight is dealt to an open spot that fits it): the Transformation Site anywhere but a street;
the Ritual Site anywhere; the Hidden Cavern by water or on open ground; the Uncovered Grave on open ground;
the Lightless Room, the Disturbed Room, the Bloodstained Room and the Impossible Labyrinth in a room;
the Ossuary in a room or a cemetery.

## Retired clues

The 32 codes in `RETIRED_OBSERVATIONS` (`cards/evidence.js`) are gone from every card. Their old paint
routines were removed from `render/discoveries.js` on 2026-12-17; git history keeps them. Saves from before are
moved to the new set by `realignEvidence` (`game/rules.js`).
