# Event scenes

When an Event card turns up, the investigator who drew it sees something and reacts (designer, 2026-12-23). Mindsets
come first. State: **all seven Mindsets are in** (Reckless approved, the other six built the same way, 2026-12-24); next, if asked,
Cursed Objects (7), Hazards (5), Opportunities (4), the plain Events (16), Decisions (20) and Globals (8: sky and light).

## The rule: a sight is not a clue
- **Evidence** is an ordinary thing with one *wrong* detail, and it stays on the board.
- **A sight** is something *people* did: jarring, infuriating or intriguing, never impossible. It is gone when the scene ends.
- Never in a sight: blood, bones, claw or drag marks, prints, shoes, missing posters, stopped clocks, mirrors, offerings,
  wards, barricades, dropped flashlights.

## The Mindsets
Three beats each: notice, react, resolve. The last pose says the Mindset without the card, and stays: while they have it
they stand that way (`Idle_<Name>`). First picks approved by the designer; several per Mindset, by place.

| Mindset | Indoors | Outdoors | Certain buildings | Acting |
|---|---|---|---|---|
| Reckless | police reports, all "Animal attack, closed" | a memorial used as a beer table (ground); souvenir shirts (street, shops) | a pool on who's next (bar, hotel); the sick sent home (hospital, pharmacy, mansion); final demands (funeral parlor, church) | takes one, reads it, flings it; hurls the box down; fists |
| Rushed | a family supper, "Home by midnight - Dad" | a payphone off the hook, still swinging | an ambulance's empty stretcher, its radio calling (hospital, pharmacy, mansion) | listens (or reads), drops it, checks the time, turns to go |
| Meticulous | a case board, one string pinned wrong | the town map, the walk marked to the wrong place | a ledger with a month missing (hotel, library, curio, church) | traces the string, moves the pin, steps back, nods |
| Protective | a coat, "Take it if you're cold" | a firefighter's helmet, "He went back in" (ground); a chalk family (street, apartments) | | kneels, brushes the leaves off, hand to chest, looks round for the team |
| Curious | a tape recorder, "DON'T" | a briefcase chained to a bench | a key, "Not this one" (hotel, bar, curio, mansion) | circles, looks round, presses it, leans in |
| Mighty | a cat under a fallen bookcase | a cat under a newspaper box (street); a dog under a strength tester (ground) | | fails, heaves it up, stares at their hands |
| Shepherd | a nursery's walking rope, three rucksacks left | a crossing guard's vest and STOP paddle (street) | a tour guide's flag, "24 out, 23 back" (ground, hotel, mansion, church) | takes it, holds it high, beckons |

## The Cursed Objects
**Ordinary until used** (designer, 2026-12-24): the object looks like nothing much, and the impossible happens only while
someone is using it. Evidence is already wrong when it's found, so the two can't be mixed up. Nobody carries a sign of it
afterwards (the stances belong to the Mindsets).

A scene has parts, because the game stops for a choice: **find** (~2 s), **hold** (they weigh it up for as long as the player
takes; a companion decides after a moment), then **use**, one clip or several for each way it can end, or **leave** (`Leave_Plain`; the
hourglass and the board have their own). After the first time a part plays its short version. A line under the scene says what came of it.

| Object | Find | Use |
|---|---|---|
| Enigmatic Hourglass | lifts it to the light, tilts it | turns it over; the sand runs, stops, and runs *up*. Heads: on up out of the glass. Tails: it all drops, and an Obol in their palm goes to sand (none to lose: an empty palm) |
| Spirit Board | kneels, wipes off the dust | the pointer drags their hands about; it flies off, and they're thrown back, hands to their chest |
| Ominous VHS | takes the tape, reads it | feeds it in, bends to the static, blue on them; the town is on it. One recoil an Attack; none: backs away |
| Tarot Cards | fans the deck, face down | lays three, turns one, then one more slowly; the third turns itself. The last comes up to them |
| Haunted Portrait | pulls off the dust sheet, meets its eyes | a hand on the canvas; their pain goes along the arm into the paint. Then it's smiling |
| Chalk-Scrawled Narrative | follows the lines with a finger | the chalk writes on without them, faster; the last line is their name |
| Peculiar Mirror | looks it over (no leaving it) | the hand goes in, and out; every finger counted. The board's own mirror takes its place after |

**The portrait's curse** (`CURSE`): whoever draws the card again. The portrait is there with their own face on it (`likeness`, a
picture of the investigator taken as the scene starts), and they fall. No blood, no choice, no short version.

What the rules did waits for the scene (`later`, `happened` in play.js): a blow lands at the clip's `hurt`, evidence at `reveal`, the
Tarot's cards one by one as they're turned (their own scenes follow, short), a death, the end of the turn or of the game when the scene has come to it. A tap brings them all at once.

The card fixes the object, so the place it was left varies: a hall table; a yard sale, "FREE, PLEASE TAKE" (outdoors); a
counter, marked down three times (curio shop, market, boutique); the donations (church, funeral parlor); lost property (hotel, bar).
No clocks in the hourglass's props ("Every Clock Stopped" is evidence). The portrait, the blackboard and the mirror stand by
themselves, with a tag. The mirror always stands upright, facing them; the blackboard has plain sentences, never symbols; the Spirit Board is a toy in its box.

## The Hazards
**Rule (designer, 2026-12-24): the town falling apart, never a creature's doing; each has a plain cause that can be seen.** No
choice: they notice it, it happens to them, they get clear. The object then **stays on its space all night in place of the red
disc**. **Held** (0.38 s), it shows a small label (name and rule); a tap goes there, and shows the label too where there's no going. Traps the players lay keep their discs.

| Hazard | Scene | On the board | Indoors / street / other ground |
|---|---|---|---|
| Sinkhole | The ground goes under one foot; arms windmilling, back off it, a look over the edge | A deep hole, its edge broken | Rotten floorboards, a plank tips in / tarmac, a traffic cone slides in / earth, the cone |
| Flooded Out | Water over the shoes: a foot out of it, then the other, then wading, arms out | Rippling water over every space it slows (up to 9), and where it comes from | Burst pipe / blocked storm drain / hotel, hospital: a sink left running |
| Flickering Lights | A look up, a finger to it, it goes dark: a flinch, an arm up | A lamp that never settles | Bare bulb / sunken work light / bar, café: neon sign |
| Overgrown Brambles | One sleeve snags, then the other; they tear loose and look at their hands | A waist-high thicket, until torn through or cut down | In through a broken window / over a fence |
| Consecrated Ash | Down on a knee, a handful runs through their fingers, head bowed | A pale ring, until a ghost uses it up | Spilled urn / cold bonfire "BLESSED BY FR. DOYLE" / church: Ash Wednesday bowl |

**Walking into one later** (`enter`: `Enter_Sinkhole`, `_Flood`, `_Brambles`, under a second): `play.js` puts it on the step
(`hazardClip`) and the walk waits for it (`a.waits`); no camera. A flood once, not every space of it. The lamp and the ash don't slow
anyone, so they have none.

**Not like evidence:** one deep hole: no footprints, no cracks spreading from it, no soil heaped beside it. Water: no drag marks, no hair.
Lamps: warm, fixed, wired. Brambles: dead and dry, no blossom, never up through a floor, the broken glass *inside*. Ash: loose and pale,
nothing scorched, no candles or signs.

- `src/play/hazardSights.js` (pure): sights, clips, the line, the label's rule. `src/play/hazardProps.js`: the objects that stay;
  `open(k)` shows them, which is the scene's to do. `play.js` `placeHazard` picks the spot: near enough to the finder's feet, clear of furniture
  (else the hole is smaller); a `wall` sight goes against one. Furniture that loads after it moves it (`furnished`). La Llorona's floods
  are the water alone. `src/play/hazardLabel.js`: the label.
- `src/render/flood.js`: the water is one sheet, its edge ragged, spreading from the source as `userData.spread` grows.
- `src/render/pit.js`: the hole is one flat piece whose shader looks down into it: nothing is cut out of the floor. Its outline `edge()` is
  also in `make_hazard_props.py`, whose rims fit it: change both.

## The Opportunities

The rule (designer, 2026-12-24): **an Opportunity is something a person left behind that helps**. Always ordinary, never supernatural; the mood
is relief. Like a Cursed Object it stops for a choice (`src/play/offers.js` serves both); like a Hazard it stays on the board.

**Hiding Spot** (the trial):

| Where | What | Left ajar at |
|---|---|---|
| Indoors | a wardrobe | a missing slat in its door |
| Outdoors | crates under a tarp | a tear in the tarp |
| Church | the confessional | beside the curtain |
| Hotel | the laundry cart | a fold in the sheets |
| Bar | the cellar hatch | under the lid, propped a little |

- Lifts the cover, looks in, looks behind them (`Find_Hide`, `_Low` from the ground); then in, round, and it's pulled shut (`Use_Hide`), or the cover goes
  back with a pat (`Leave_Hide`). The way in is moved by `eventActs.js` `hiding` (`sight.way`, `kit.place`): the clips stay on the spot.
- On the board: `src/play/hideouts.js` (the objects, their hinges), put within reach of the finder by `play.js` `placeHideout`. It stays all night: used up and empty, it's left open (designer).
- Someone in it (designer): out of sight, the cover left ajar on the dark, and their name above it. **No eyes at the gap**: tried, and too cartoonish. Imagination does it.
- Hiding in one later: the short find and use, one after the other. Coming out: `Out_Hide`, under a second.

**The other three** (2026-12-24):

| | Find | Use | After midnight |
|---|---|---|---|
| Message Cypher | takes the page, holds it to the light | sits, strikes letters off with a pencil, rings one word (LOOK), looks up | a finger along the last line, then shouts it, waving the page |
| Wooden Boards | weighs a plank, takes the hammer | prises off two nailed planks, feels about behind them | on a cut, at the building's nearest door: nails two planks, then back to it (`toDoor`) |
| Decrepit Truck | keys off a hook, or off the sign | no choice: the camera cuts to the truck (`filmTruck`, the clip's `truck` event) | the same |

- By place: a crossword / a note in a phone box / a library book / hymn numbers; shelves / a storm-shutter kit / a shop's window kit; a hook / a roadside sign.
- The page (`eventArt.js` `cypher`) is drawn again as they work, and follows the hands (`kit.toEyes`). Plain letters and numbers, never symbols.
- Boarded doors look boarded for the round (`barredDoors`, `doorLooks`). No door near enough: the scene ends there.
- The truck on the board: `src/play/truck.js`. Getting in is a scene of its own (`BOARDING`): duck first, then in, or they go through the roof. The engine starts
  with its turn, the board slides along under it, and `travel.wreck` keeps what's left where it died.
- Part names are shared by every prop file (`eventStage.js` `propOf`): a new one must be new to all of them.
- Never like evidence: no mirror on the wardrobe's door, no knotted sheets in it; nothing stacked against a door.

## The plain Events
The rule (designer, 2026-12-24): **the town's night, going on around them**. A plain human or natural cause for each; only the
Hidden Passage stops for a choice. `src/play/townSights.js` (what, clips, result lines), `townActs.js` (props), `townVisits.js` (what comes
from outside).

| Event | What's seen | Left on the board |
|---|---|---|
| Police Patrol | headlights sweep over them, they flag it down; cut to the road: it stops, or drives by | |
| Police Cruiser | the same, and it pulls up | the cruiser, its lights turning |
| Rescue Helicopter | shield their eyes, wave; cut to it over the roofs: it flies on, or lifts the survivor up on a line | |
| Volunteer Firefighters | called over; cut to two of them with a stretcher, the survivor on it (or empty) | |
| Safe House | tries the lock, lights a lamp, hangs a sign: COME IN | lamp and sign by the door |
| Fall Through | a tread snaps, in to the knee, and there's something under it | |
| Hidden Passage | rolls back a rug (leaves, outdoors), lifts a trapdoor; cut to where it comes out | a trapdoor at each end |
| Nailed Shut | tugs a door, steps back: planks | the planks, while it lasts |
| Lockdown | an alarm over the door, bolts, they try it | |
| Distant Gunshots | three far flashes; ducks, counts, waves the team on | |
| Distant Screams | freezes, covers their ears; cut to each of the others in turn | |
| Grateful Townsfolk | a covered dish and a jar, FOR THE ONES WHO STAYED | |
| Survivor's Guilt | an answering machine; they slide down against the sideboard | |
| Survivor's Testimony | someone they saved in a blanket talks, they write (nobody: the blanket, folded) | |
| Guardian Angel | a chandelier (a sign, outdoors) misses them by inches | |
| Adrenaline | their hands shake, then don't; they set their feet | |

- `resolveEvent` puts what came of it on the event as `out` (`witnessed`): the scene and its line are told from that.
- `door` scenes play at the nearest fitting door (`doorPose`); a clip's `cut` brings what `visit` names, its own camera with it.
- What's left on the board is hidden until its scene is over. Light in the air (`softLight.js`) has no edge: shells and plain cones look like bubbles and paper.
- The Lost Child and the Frightened Twins are out of the deck (designer, 2026-12-24: no playable children): `off: true` in `cards/events.js`; their rules stay for saved games.

## The survivors (Decisions)
Two people acting together. Three parts: they **meet**, you choose, then the survivor is **helped** or **left**. Leaving is the same for
each (designer: a quiet walk away): a hand reaches out, they hesitate, and go. Never a death, never blood: bandages, slings, splints.

| Survivor | What's seen | By place |
|---|---|---|
| Wounded Deputy | down, holding his arm; they bandage it, he hands something over, they help him up | against his cruiser; indoors a sideboard, a counter, a pew |
| Injured Survivor | down, holding a shin; splinted, pulled up | off their bicycle at a wall; indoors a sideboard, counter, pew |
| Huddled Survivors | under a table; handed a weapon, they crawl out holding it | a workbench; outdoors a market table |
| Insane Survivor | hands in their hair; an elbow, then held until it passes | a chair over, papers; outdoors dustbins |
| Trapped Survivor | face down; a pipe lifts what's on them, they drag themselves clear | a roof beam; outdoors a tree |
| Shaken Nurse | her hands held, two Obols; she opens her kit, bandages them | her trolley; a bus stop |
| Drunk Groundskeeper | shaken awake, hauled up; keys, at the third pocket | the cemetery gate; as the Injured Survivor indoors |
| Priest at the Altar | they kneel beside him; both breaths show; he blesses them | altar; a table with a cross; a wayside cross. Never candles or circles ("Ritual Site") |
| Ranting Prophet | up on a crate; steps down, takes their collar, points | crate and placard; the pulpit |
| Elderly Couple | an arm to each; they insist on giving something | a bench; a sofa |
| Night-shift Mechanic | knock on what he's under; he rolls out | a car on stands; a generator |
| Barricaded Shopkeeper | coins under the door, the sign turns to OPEN, he's in the doorway | a boarded shop door |
| Doctor on Call | her bag picked up for her; a light in each eye | a street lamp; a hallway |
| Possessed Neighbour | still, off the ground, he speaks; it goes, he's caught. The only supernatural one, only while he speaks | his fence; his hall |
| Sleepwalker | walks up; a hand before his eyes; they step aside, he walks on | the road; beside a bed |
| Escaped Inmate | weighed up; a weapon handed over, a nod. Cuffs, their chain broken | a roadblock; lockers |

The two **places** (`placeSights.js`, `placeActs.js`): **Roof Collapse** (the doorway comes down; they dive under the beams or stay) and **Bumped Shelf** (a jar
rolls off and smashes; they crouch behind the shelves or creep off, and tails, it's heard). Wounds are only ever a splint, a sling, a bandage: no blood.

- `src/play/survivorSights.js` (pure): where the survivor is (`at`, `turn`), their clips beside the investigator's (`theirs`, the same length), what they
  wear afterwards (`wears`). `survivorActs.js`: `other()` runs the survivor, `walkOff()` the leaving. Clips: `make_event_anims_4.py` to `_6.py`. `dress` is worn from the start (also on the board),
  `mate` is the other of two (`mates` in `SURVIVOR_SPEC`), and `theirs` may name a loop. Clips 5 and 6 store no `_Short` clips: an event `short` (seconds) has the game make one (`withShorts`, characters.js).
- They always look like their card: `rescue.js` `SURVIVOR_SPEC` `looks` (the first nobody on the team is wearing).
- The board's own figure waits for the scene's to go, then stays where it was (`view.found`), in its `rest` loop until helped.
- What's handed over is the card dealt (`answer.got`), with its own hand prop. A shot with `pair` keeps either from hiding the other.

## The Globals
*The town acts.* The camera goes up over the town (`cut`, 0.04 s), the change comes over it for about 2 s, and it comes
back to whoever drew the card (`back`) for one short reaction. What changed stays while the card is in effect
(`src/render/townMood.js`; the cards in `src/play/globalSights.js`, the clips in `make_event_anims_7.py`).

| Global | Coming | While it lasts |
|---|---|---|
| Bright Moon | Cloud draws off the roofs | Silver light over everything, midnight's red too, though less |
| Strong Winds | A gust; leaves and paper | Trees bend further and faster, litter streams past, rain slants |
| Lightning Storm | One strike behind the town | Rain, and a far flash every 10 to 24 s (never a strobe; faint with reduced motion) |
| Power Outage | The lights go a block at a time, the clocktower last | Every light off but the van's |
| Town in Panic | Windows flare; shouting, an alarm; curtains pulled | The curtains stay shut |
| Church Sanctuary | Its doors stand open (for the scene only), its windows glow | The glow |
| Emergency Shelter | SHELTER signs go on, one by one | The signs, over the doors of buildings with a light on |
| Searchlight | A beam from the van's roof | It goes round the town and back, slowly |

- Until the scene shows it (`cut`), the town stays as it was, the old Global's look included. A loaded game has it at once.
- The searchlight is always a whole beam from the van: a light with nothing behind it is evidence. Church and shelter
  light is warm or signed, and doors are never left looking open: the rules read them as they are.
- `mood` (moon, wind, storm, flash) is read by `app/loop.js` and `surroundings.js`. No new lights: a new light compiles
  every shader again. Added light is drawn after the water and the glass (`last`), or they'd hide it.
- The still board's low frame rate is lifted for the three that never rest (`townRestless`). Measured here: 5 to 10% more a
  frame than without a Global.

## How it works
- `src/play/eventSights.js` (pure): each Mindset's sights: places (`at`), parts, words. `sightFor` takes a sight of the
  very building first, then a general one. `firstTime`: a sight plays in full once per device, then the ~2 s version.
- `src/play/eventActs.js`: what the props do, one act per Mindset, at the clip's events (`take`, `drop`, `lift`...).
  `src/play/eventArt.js`: what's drawn on the boards. A Mindset's sights share one acting, so a new sight needs only props
  that meet the hands at the same points (`PARTS_OF` says which part plays which role).
- `src/play/eventStage.js`: sets the props up and gives the acts their tools (hold, let go, fling, a cord). The words are
  drawn here, so one box serves many sights. Planes must not be frustum culled (the terrain lifts them in the shader).
- `src/play/cursedSights.js` (pure): the Cursed Objects' stands, clips, endings and result lines. The rules say what came of
  it in an `eventAnswer` event (`src/game/eventPlay.js` `answerEvent`: choice, heads, lost, moved, late); `sceneAnswer` plays the
  rest on the same scene. An act reads `kit.stage` ('find', 'hold', an ending, 'leave') and `kit.answer`.
- `src/play/play.js` (`eventScene`): waits for the pawn to arrive and any clip to end, turns them to the nearest open
  side with the clearest floor (`clutter`), takes the camera (`filmScene`, `SHOTS`: it stays in their building, glass or not) and clears the menus. A tap ends it, and
  so does moving. The bots wait for it. It waits up to 4 s for the props to load.
- `render/characters.js`: the event clip libraries (`manifest.eventClips`); `stand(clip)` sets the idle.
- Models: `tools/blender/make_event_anims.py`, `make_event_props.py`, then `node tools/blender/meshopt_glb.mjs` on both (`--thin=0.25` for the clips).

- **Two people in a crowded room**: a survivor's scene tries nine spots in the space for clear floor (`startScene`), and puts
  whoever found them back after.
- **The bar** is filmed brighter (`BAR_LIGHT` in play.js): dark walnut and low lamps.

## No player's aids in a scene
A scene shows the town as somebody standing there would see it (designer, 2027-01-01): no coloured marks under the doors, rings,
names, health, routes, trails, badges or buttons. Two switches do it, for every kind of scene (finds, Events, attacks, blows up
close, cutscenes), and both let go the moment it ends or a choice is up:
- `play.js`: anything drawn to help the player goes in the `aids` group, never in `group`. `cinematic()` hides it all.
- `board.js`: the board's own aids (`doorMarks`, the markers' badges, the start space's box, the edge letters) go by `showAids(on)`, set each frame in `loop.js`.
- The page's buttons and panels: the `body.combat-cam` and `body.cutscene-on` rules in `style.css`.

## A roof over it
On the board the walls stop at 2.6 m and no building has a roof, so the player can look in. A scene filmed from eye level would
show the night sky over every room, so while one is filmed (designer, 2027-01-01) `render/sceneShell.js` carries the walls of the
buildings near it up to a ceiling: 3.3 m for most, a few a little more, the market 4.4, the library 5.6, the church 8.5 (`ROOMS`). Each
ceiling has its own look (stained plaster, timber, panels, hospital tiles). Only the church, library and market have high windows,
and only there is sky meant to be seen from inside, besides the ordinary windows and doors.
- The camera stays under the ceiling (`underRoof` in `play.js`). A shot from higher up comes down to it and is chosen again on what it can see.
- Out of doors at eye level the buildings have theirs too, for what shows through a door or a broken window.
- A prop may stand as tall as the room (`shell.ceilingAt(cell)`), and one that falls "from above" now has a ceiling to fall from.
- It casts no shadow and takes no light away: a scene is as bright as it was. From above, the ceiling isn't there.

## Budgets
`event-clips.glb` 450 KB (436 with the Mindsets and the Cursed Objects: nearly full, so from the Hazards on it's `event-clips-2.glb`, 450 KB (298), `make_event_anims_2.py`; packed with `--thin=0.25`), `event-props.glb` 150 KB (150: full), `cursed-props.glb`
150 KB (57), `hazard-props.glb` 150 KB (105), `opportunity-props.glb` 150 KB (95), `truck.glb` 100 KB (31), `event-clips-4.glb` 450 KB (89) and `event-clips-5.glb` (227) and `-6.glb` (253), 450 KB each, `survivor-props.glb` 150 KB (70) and `survivor-stands.glb` 150 KB (112) for the survivors, 460 triangles a part, no new bones. A stand is
0.74 m high and a box 0.38 x 0.30 x 0.24 m, so the acting fits every sight. Full version 6 s at most, short 2.5.

## Checking one
Dev edition: Extras → Cutscenes → Mindset · <name> plays every sight (a man, a woman, an officer), then the short one. From a
test page: `__reviewMindset('reckless', 'pool')`; `__sceneStep = 0.1` moves a scene on by that much (0: it holds still). A Cursed Object's scenes take
the endings in turn; `__reviewEnding = n` picks one (−1: left), `__reviewShort = 1` its short version (`review` in cursedSights.js). Check at a phone's shape too
(390 x 844): the camera stands further back there, and walls get in the way.
