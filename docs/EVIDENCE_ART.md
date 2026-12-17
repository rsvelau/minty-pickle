# Evidence art: the 29 clues

Paint notes for the Observations (the evidence realignment, designer, 2026-12-17; the cards are in
`src/game/cards/evidence.js`). Each clue will become one Blender asset with one animation. Until then, every
clue has a placeholder built in code, in `src/render/clues.js`: a ground stain, a small prop, and its wrong
detail moving.

**See them:** run `npx vite --port 5179` and open `/tools/clue-sheet/` for all 29, moving. Add `?t=4` to freeze
the clock and `?only=<visual>` for one at a time. `docs/evidence-art/clue-sheet.png` is a still of the sheet.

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
6. **Indoors or out.** A clue can turn up on a street, a yard, a park or in a room. So each one brings what it
   needs with it, like a stage flat: the door, the piece of wall, the window, the bed.
7. **Footprint.** Fit within a 5 m circle at the centre of the space (a space is 7 m), and no piece taller than
   about 3 m. The board shows the prop at 80% on a space of its own and at 55% when the space holds more than
   one find. Build at true scale; the game scales it.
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

    When the first asset lands, `clues.js` swaps that clue's builder for a loader for
    `public/models/clues/<visual>.glb` that plays `Beat`.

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

### PA Pawprints Too Large · `pawprints` · 4 sets
*A dog's prints as wide as a dinner plate, sunk deep, the stride far too long.*
- **Fits:** the Werewolf family (wolf); the Barghest family (the great black dog); the Hellhounds; the
  Skinwalker (it runs as an animal).
- **Picture:** a line of five canine prints across mud, each pad about 0.5 m wide and sunk deep, about 1.2 m
  apart. The mud is wetter than the ground around it.
- **Wrong detail / beat:** the next print presses into the mud, then the next, with nothing there to make them.
  After the fifth they fade out and the loop starts over (7 s).
- **Placeholder:** brown pad-and-toe discs fading in one after another; paw stains on the decal.

### CM Claw Marks in a Locked Room · `lockedClaws` · 3 sets
*Deep gouges on the inside of a door that was locked.*
- **Fits:** the Werewolf family (the man locked himself in before he turned); the Redcap family (iron talons);
  the Ahool (claws).
- **Picture:** a panelled door in its frame. The bolt is shot home on the near side, and two sets of four
  gouges run across that same side. Splinters lie on the floor.
- **Wrong detail / beat:** the bolted door shudders in its frame once every few seconds, struck from the side
  the bolt is on (4 s).
- **Placeholder:** door and frame, gouges, a brass bolt and keeper, a pale splinter stain.

### GL Glass Broken Outward · `glassOut` · 5 sets
*A window smashed, and every shard lies outside: something broke out.*
- **Fits:** the Werewolf family (it breaks out); the Banshee (her keen shatters glass); the Poltergeist (things
  thrown from inside); the Golem (a body of clay through the wall); the Ahool (it takes its prey out through
  the window).
- **Picture:** a short piece of wall with a window. Jagged teeth of glass are left in the frame, and every
  shard lies on the outside, fanned away.
- **Wrong detail / beat:** the shards catch the light one after another, all of them on the outer side (4 s).
- **Placeholder:** wall, frame, two teeth, fourteen pale shards glinting in turn, a cold glow on the decal.

### EY Eyeshine That Isn't Animal · `eyeshine` · 6 sets
*Eyes in a dark doorway catch the flashlight. They don't blink.*
- **Fits:** the Barghest family (eyes like saucers); the Skinwalker (a man's eyes in an animal's head); the
  Wendigo; the Shadow People; the Gremlin family (eyes in the dark of a machine); the Corrupted Yaksha.
- **Picture:** a doorway into perfect black, with a pair of eyes about 2 m up: too high for a dog and too far
  apart for a cat.
- **Wrong detail / beat:** they never blink. They drift slowly sideways to keep you in view, and the flashlight
  glint swells (continuous).
- **Placeholder:** wall, frame, a black opening, two yellow-green glowing eyes.

### CK Every Clock Stopped · `stoppedClocks` · 6 sets
*Every clock in the house stopped at the same minute, the mirror draped, as for a death. No one here has died. Yet.*
- **Fits:** omens of death. The Barghest family (seen before a death); the Banshee; the White Lady; the
  Dullahan family (where it stops, someone dies); the Ankou (the collector of the dead); the Sluagh (it comes
  for the dying).
- **Picture:** a tall-case clock and a standing mirror draped in black crape, on a dark rug. This is the old
  custom of a house in mourning.
- **Wrong detail / beat:** the second hand tries to tick on and falls back to the same second, every few
  seconds (4 s). Don't show a readable time.
- **Placeholder:** the clock with its face, hands, pendulum and glass; the mirror frame and crape.

### WT Drag Marks to the Water · `dragMarks` · 6 sets
*Two heel furrows down to the water's edge. None come back.*
- **Fits:** the water dwellers, who take people under: the Kappa, the Weeping Kappa, the Ushi-Oni (coast and
  rivers), the Lantern Man (into the marsh), La Llorona, the Kelpie. This code also marks them in the rules:
  they move 1 further through Flooded Out.
- **Picture:** two parallel heel furrows through mud, ending in dark water.
- **Wrong detail / beat:** rings spread on the water where the marks end, as if something just went under
  (continuous, slow).
- **Placeholder:** furrow segments, a dark pool, three widening rings.

### OF Offerings Licked Clean · `lickedBowl` · 5 sets
*A bowl left out for the dead or the spirits, licked down to the glaze, its rim gnawed.*
- **Fits:** the Preta family (hungry ghosts); the Kappa and Weeping Kappa (offerings to the river); the Duppy
  (food and rum left for the dead); the Corrupted Yaksha (a shrine spirit).
- **Picture:** a low stone or step with a plain glazed bowl and a short candle. The bowl is spotless, too
  clean, and the rim is gnawed in small bites. Keep it plain: no one culture's shrine.
- **Wrong detail / beat:** the bowl rocks on its foot as if just set down by whatever emptied it, and the candle
  gutters (5 s).
- **Placeholder:** a lathe-turned white bowl with five gnaw notches, a candle with a flickering flame.

### HL A Hollow Shape · `hollowShape` · 4 sets
*A human form under a sheet. It weighs almost nothing.*
- **Fits:** the Skinwalker (a skin worn and left); the Manananggal (her standing lower half, left behind); the
  Aswang (the false body it leaves in the victim's place); the Pishtaco (it takes the fat and leaves the rest).
- **Picture:** a body-shaped form under a white sheet on a low bed or table.
- **Wrong detail / beat:** the sheet slowly sinks flat, with nothing under it, and slowly fills out again (9 s).
- **Placeholder:** a bed, and a sheeted capsule and head that flatten and refill.

### IR Mirrors Turned to the Wall · `turnedMirrors` · 4 sets
*Every mirror in the house turned to face the wall, and the hooks are scratched.*
- **Fits:** the Strigoi (no reflection); the Lesser Rakshasa (a mirror shows its true shape); the Jiangshi
  (frightened by its own reflection); the Aswang (its reflection is upside down).
- **Picture:** a piece of wall with two framed mirrors hung backwards. You see the brown backing board, the
  hanging wire and a framer's label. The wall round each hook is scratched.
- **Wrong detail / beat:** one mirror swings on its nail as if just turned, and settles (6 s).
- **Placeholder:** gilt frames from behind, backing boards, labels, wires, scratch marks.

### GS Grave Soil Indoors · `graveSoil` · 6 sets
*Churchyard earth across the floor, with a splinter of coffin wood in it.*
- **Fits:** the risen dead and the grave-haunters: the Strigoi, the Shade, the Ankou, the Jiangshi, the Ghūl,
  the Nachzehrer.
- **Picture:** clods of dark earth trailing across the floor and up a short stair, with a pale splinter of
  coffin wood and a wilted funeral lily.
- **Wrong detail / beat:** a clod tumbles down the stairs, step by step, dropped from above by nothing (5 s).
- **Placeholder:** four steps, a clod trail, the splinter, a lily, the falling clod.

### FL Flies at a Sealed Door · `sealedFlies` · 3 sets
*A swarm at a door no one has opened. Inside, a meal set out today is black with rot.*
- **Fits:** the Adze (it travels as a swarm of insects); the Preta family (hunger and rot); the Nachzehrer
  (plague).
- **Picture:** a closed door, its gap sealed with old tape crossed over it, and a dense cloud of flies at the
  seam.
- **Wrong detail / beat:** the flies are never still; the swarm boils at the crack (continuous).
- **Placeholder:** wall, door, crossed tape, 46 black flies circling.

### TB Sheets Knotted in Sleep · `knottedSheets` · 4 sets
*Sheets braided into knots around a hollow pressed deep at the chest. The sleeper is too weak to rise.*
- **Fits:** the night-riders, who sit on the chest and drain the sleeper: the Strigoi, the Mare family (the
  mare-knot), the Night Hag, the Nachzehrer (its kin waste away).
- **Picture:** an iron or wooden bed. The sheets are braided into one hard knot, with a deep hollow pressed
  into the mattress where a chest would be. One braid trails to the floor.
- **Wrong detail / beat:** the knot draws itself tighter, slowly turning (continuous).
- **Placeholder:** a bed, a torus-knot of sheet, two trailing braids, a dark hollow.

### US A Shadow With No Owner · `ownerlessShadow` · 5 sets
*A shadow on the wall that doesn't move when the lamp does.*
- **Fits:** the Shadow People; the Shade (a shadow of the dead); the Preta family (hungry ghosts at the edge of
  the light: the weakest fit); the Sluagh (the dead in a dark flock); the Night Hag (the figure at the foot
  of the bed).
- **Picture:** a lamp on a pole swaying in front of a bare wall. On the wall is a person's shadow, and no one
  is standing there.
- **Wrong detail / beat:** the lamp swings and every other shadow moves; this one doesn't. Now and then it is
  suddenly facing the other way (7 s).
- **Placeholder:** a wall, a silhouette in profile, a swinging lamp with a warm glow; the silhouette flips.

### CS Frost That Won't Melt · `frostHands` · 4 sets
*Frost on a window beside a lit stove, with handprints in it on the outside.*
- **Fits:** the cold of the dead and the hungry: the Wendigo, the Poltergeist (cold spots), the White Lady, the
  Shade.
- **Picture:** a window furred with frost beside a lit iron stove. The fire is real and warm, and the frost
  doesn't care.
- **Wrong detail / beat:** a handprint presses into the frost from the outside, then another (9 s). The stove
  burns on.
- **Placeholder:** wall, a frosted pane, three handprints fading in, a stove with a flickering fire, frost ferns
  on the decal.

### BA Barricade, Empty Room · `emptyBarricade` · 4 sets
*Furniture stacked against the door from the inside, and no one was in the room to stack it.*
- **Fits:** the Poltergeist (furniture moves itself); the Shadow People (who stacked it?); the Shambler (a room
  folded shut); the Mare family (a sleeper walled in against the night visitor, gone in the morning).
- **Picture:** a door with a dresser hard against it, a table on top and a chair on top of that. Scrape marks
  on the floor lead to it.
- **Wrong detail / beat:** the top of the pile shifts and settles, though no one is there to touch it (5.5 s).
- **Placeholder:** wall, door, dresser, table, chair; the chair jolts.

### LH A Doorway That Repeats · `repeatingDoor` · 4 sets
*Through the doorway is the same room again, and your own back.*
- **Fits:** the Shambler (impossible geometry); the Lesser Rakshasa (illusion); the Mare family (dream logic);
  the Lantern Man (it leads you in circles).
- **Picture:** a doorway standing on its own with no wall round it. Through it is the same doorway again, and
  again, getting smaller. At the end, tiny, is someone with their back turned: you.
- **Wrong detail / beat:** the inner frames slide endlessly inward (continuous). The only glow is a faint violet
  along the frames.
- **Placeholder:** a wooden frame, seven violet glowing frames receding, a dark backing, a small figure.

### PL Lights Where No One Walks · `marshLights` · 3 sets
*Pale lights bobbing low over wet ground; a dropped flashlight on the path, still on.*
- **Fits:** the Adze (a firefly); the Lantern Man (the marsh light); the Erlking (lights in the wood that lead
  children off).
- **Picture:** wet ground with two or three pale lights at about head height, and a flashlight lying on the
  path with its beam across the ground. Whoever dropped it is gone.
- **Wrong detail / beat:** the lights bob and drift; the flashlight beam stutters once a loop (continuous, 3.7 s
  stutter).
- **Placeholder:** a black flashlight and an additive beam cone, three drifting green-white orbs.

### RF Roots Overnight · `overnightRoots` · 4 sets
*Roots through the floorboards that weren't there yesterday, with blossoms that smell sweet and rotten.*
- **Fits:** tree spirits. The Duppy (the silk-cotton tree); the Pontianak (the banana tree and the frangipani's
  smell); the Corrupted Yaksha; the Erlking (the forest).
- **Picture:** floorboards split and lifted by thick dark roots rising through them, with pale blossoms at the
  root tips. Indoors, wrong.
- **Wrong detail / beat:** the blossoms open and close slowly, as if breathing, and the roots swell very slightly
  (continuous).
- **Placeholder:** six planks (two lifted), five tube roots, five-petal blossoms that pulse.

### CH A Child's Shoe · `childShoe` · 5 sets
*One small shoe, laces still tied, pointing away from home.*
- **Fits:** the child-takers: the Adze, the Kappa (children who swim), the Kuchisake-onna (children walking
  home), La Llorona, the Erlking.
- **Picture:** a doorstep and mat, and a few metres off one small red sneaker, laces still tied, its toe
  pointing away from the door. Its pair is nowhere.
- **Wrong detail / beat:** the laces stir with no wind (continuous). Made 2.2× life size to read.
- **Placeholder:** a stone step and mat; a red canvas shoe, white sole and bow loops.

### HR Long Wet Hair · `wetHair` · 6 sets
*A strand wound round a door handle, wet, longer than anyone in town wears it.*
- **Fits:** the long-haired women of the water and the night: the Banshee (combing it), the White Lady, the
  Pontianak, the Weeping Kappa (its cousin clue, from La Llorona), the Kuchisake-onna, La Llorona.
- **Picture:** a door with long black hair wound round its knob, hanging to the step and coiling in a small wet
  patch.
- **Wrong detail / beat:** it drips, steadily, on a night with no rain on this step (continuous).
- **Placeholder:** wall, door, a brass knob, nine black strands coiled round it and pooling, falling drops.

### PB Blood Without a Wound · `woundlessBlood` · 5 sets
*A pool with no trail and no victim; a drop falls from a dry ceiling.*
- **Fits:** the Redcap family (the cap dyed in blood); the Dullahan family (the basin of blood it throws); the
  Pontianak; the Kuchisake-onna; the Manananggal (it drips through the roof as it feeds).
- **Picture:** a dark pool on the floor under a porch roof or ceiling, with no trail leading to it or from it.
- **Wrong detail / beat:** a drop forms on the dry ceiling above it, falls, and rings out in the pool (1.8 s).
- **Placeholder:** two posts and a roof, a dark blood decal, a falling drop and its ring.

### SY Torn Open From the Sky Side · `skyTorn` · 4 sets
*A roof or upper window forced from outside and above; black feathers and a leathery scrap on a nail.*
- **Fits:** the fliers: the Manananggal, the Aswang (in its bird form), the Sluagh (the flock from the west), the
  Ahool. Keep the scrap and the feathers both: one says bat, the other bird, and it must not pick between them.
- **Picture:** a small house or shed with a hole ripped in its roof. The rafters' splinters are bent up and out,
  so it was opened from above. Shingles lie strewn on the ground.
- **Wrong detail / beat:** black feathers drift down past the hole, and a leathery scrap caught on a nail lifts
  and falls (continuous).
- **Placeholder:** four walls, a gable roof, a black hole, upturned rafters, falling feathers, the scrap.

### BN Bones Picked Clean · `pickedBones` · 3 sets
*Bones picked clean and stacked by size; the tooth marks are too fine and too many.*
- **Fits:** the eaters of people: the Wendigo, the Redcap family, the Ghūl.
- **Picture:** long bones stacked neatly in crosswise courses by size, like firewood, with a few small bones
  round it. Don't show a skull: let the neatness do the work.
- **Wrong detail / beat:** the top bone rolls and settles back exactly where it was (6 s).
- **Placeholder:** four courses of ivory bones with knuckled ends.

### BU A Burn That Didn't Spread · `coldBurn` · 3 sets
*A scorch in the floorboards that nothing around it caught from. It smells like a struck match.*
- **Fits:** the Hellhounds (hellfire); the Ghūl (a jinn of smokeless fire); the Gremlin family (a short, an
  arc).
- **Picture:** clean floorboards with one black scorch burned deep into them, shaped almost like a print. Not
  a scorch mark round it, not a cinder anywhere else.
- **Wrong detail / beat:** thin smoke still rises, and embers in it breathe (continuous).
- **Placeholder:** planks, a scorch texture (a pad and four toes), an ember glow, four rising smoke puffs.

### SM Machinery Gone Wrong · `machinery` · 3 sets
*An engine taken apart bolt by bolt and laid out in a row, still ticking over, slick with something that isn't oil.*
- **Fits:** the Gremlin family (they take machines apart); the Clockwork Golem (its cousin clue, from the
  Gremlin); the Pishtaco (its victims' fat greases the machines).
- **Picture:** an engine block on a tarp, its bolts, pistons and gaskets laid out in neat rows. A dark red
  slick spreads under it.
- **Wrong detail / beat:** with half its parts on the ground, its fan still turns and the block shudders
  (continuous).
- **Placeholder:** a block and valve covers, a four-blade fan, twelve bolts, four pistons, a ring, a red slick.

### VN A Wall of Missing Posters · `missingPosters` · 3 sets
*Dozens of faces going back decades. The newest is still wet with paste.*
- **Fits:** the takers of many: the Shambler (people vanish without a trace), the Pishtaco, the Kelpie.
- **Picture:** a noticeboard covered in MISSING posters. The oldest are brown, then cream, and one is fresh
  white. A few torn ones lie on the ground.
- **Wrong detail / beat:** the newest poster's corner peels and lifts, and it glistens with wet paste (continuous).
- **Placeholder:** a board on two posts, eighteen aged posters, one fresh one with a peeling corner.

### CP Pavement Cracked Underfoot · `crackedPavement` · 3 sets
*A line of cracks in the asphalt, one stride apart, from something far too heavy.*
- **Fits:** the heavy walkers: the Ushi-Oni, the Golem, the Clockwork Golem.
- **Picture:** four star-shaped cracks in the asphalt about 1.6 m apart, each a shallow crater with raised
  slabs.
- **Wrong detail / beat:** the footfalls land again, one after another, each a jolt and a puff of grit, with
  nothing there (6 s).
- **Placeholder:** raised asphalt chunks per step, a dust puff per footfall, crack stars on the decal.

### HF Hoofprints From Nowhere · `hoofprints` · 4 sets
*Hoofprints that begin in the middle of the road, or at the water's edge, and end at a front door.*
- **Fits:** the Ushi-Oni (an ox); the Dullahan family (the horse); the Ankou (its cart horses); the Kelpie.
  Make the prints a plain cloven-or-shod blur; the placeholder's horseshoe arc reads as either at board size.
- **Picture:** a line of hoofprints that starts from nothing in open ground and leads to a front step and a
  closed door.
- **Wrong detail / beat:** the prints press in again from where they begin, one after another, up to the step
  (7.5 s).
- **Placeholder:** a step, wall and door, six arc-shaped prints fading in.

### WD Wards Torn Down · `tornWards` · 7 sets
*Charms torn from a doorframe, a salt line scattered, and fresh letters chalked beside them in a script no one here reads.*
- **Fits:**
  - the Hellhounds (whoever called them broke the wards);
  - the Lesser Rakshasa (it defiles rites);
  - the Duppy (charms and salt against the dead);
  - the Jiangshi (its talismans torn off);
  - the Golem and the Clockwork Golem (the letters that wake them);
  - the Night Hag (the charms and hagstones that keep her out).

  The charms and letters must belong to no real script or one tradition. They should look old and deliberate,
  and unreadable.
- **Picture:** a doorway with one paper charm still nailed up and another torn half off. A salt line runs across
  the threshold, broken in the middle and scattered. Chalk letters on the wall beside it. A broken stone
  ward lies on the ground.
- **Wrong detail / beat:** the torn charm flutters with no wind, and the chalk glows faintly and fades (continuous).
- **Placeholder:** wall, door, yellow-and-red charms, a broken salt line on the decal, glowing chalk glyphs,
  stone pieces.

## Retired clues

The 32 codes in `RETIRED_OBSERVATIONS` (`cards/evidence.js`) are gone from every card. Their old paint
routines were removed from `render/discoveries.js` on 2026-12-17; git history keeps them. Saves from before are
moved to the new set by `realignEvidence` (`game/rules.js`).
