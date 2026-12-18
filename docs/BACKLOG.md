# Backlog: effects the game doesn't play yet

Everything here is **in the game as data** (shown, logged, paid for) but its **effect does not happen**.
Grouped by the mechanic each needs, so they can be built one mechanic at a time, with the designer
confirming the rules for each group before it's built. Keep this file up to date: tick items off and
delete them when they work.

Current state (2026-11-22): rules version 5, 95 tests. Equipment, Events (most), Mindsets (most),
monster weaknesses/immunities/health, objectives (Kill automatic, others marked by hand) all work.

---

## The Tactical Operations Center (designer, 2026-12-05) — core built 2026-12-06
0 to 3 roster characters sit in the van and give the hunters broad benefits from their best grade in each stat
(B to SS; nothing stacks). Rules: docs/TOC.md. Built: members, grades, the New game picker, the always-on stats
(Fighting, Speed, Marksmanship, Alchemy, Engineering quality). To build next: Ping, Sanctify, Pillar of Light, Arcane;
then the bots, then balance. Seats are a stand-in by roster rank until Home Base's Mechanic Shop.

## Blender models for the code-drawn monsters (designer, 2026-12-06) — later
New models to design in Blender (tools/blender/, public/models/manifest.json), each with Idle, Walk, Hit and a clip per
ability (tests/characters.test.js checks this once a card drops `figure: 'code'`). Drawn in code until then
(render/monsterModels.js): the Shambler, the Lesser Rakshasa, the Malformed Werewolf (stunted, lopsided: one swollen
arm, one withered; Vicious Pursuit, Terrifying Howl, Lick Wounds), the Prime Werewolf (a ~3 m pale-grey alpha, dark
spiked mane, red eyes; Savage Pursuit, Rallying Call, Blood Feast, Alpha’s Hide), the Goblin (a scrawny ~0.9 m redcap, green-grey, a
grubby cap and a rusty knife; Chase, Route, Skulk; it also needs a run-away for the Red Monarch's fleeing court), the
Red Monarch (~1.6 m, a dripping crimson cap-crown, red-black cloak, iron boots and gauntlets, a great pike; Iron-Shod
Charge, Flanking Hunt, Muster the Court, Blood-Soaked Crown), the Alpha Barghest (a third bigger than the Barghest,
an ash-pale mane, a longer chain; Death Gaze, Stalk, Flush Out, Shadow Trap; the Pack of Barghests uses the Barghest's
model), the Mare (a crouched, gaunt hag under a curtain of matted, knotted hair, pale eyes; Creep, Ride (climbing
onto a chest), Ridden Hard (crouched on a rider's back), Slip Away, and squeezing through a keyhole), the Dullahan (a headless rider in a long dark coat on a gaunt black horse, its own
grinning head held up in one hand, a whip of vertebrae in the other; Gallop, Lash, Ride Down, Wheel Away, and kicking
a door off its hinges), the Preta (a floating, emaciated grey-green ghost, a vast swollen belly, a needle-thin neck and a
pinhole mouth, legs fading into smoke; Grasp, Devour, Drift, and taking an offering), the Ankou (a tall gaunt figure in a
long cloak and broad-brimmed hat, long white hair, on a creaking cart drawn by a pale horse, the scythe's blade turned
outward; Drive On, The Head Turns (the head swivelling all the way round), The Scythe, the companion walking to a door, and
the wheel coming off), the Lantern Man (a pale yellow-green flame at head height inside a stretched figure of mist,
no legs, a trailing tail of fog; Will-o'-the-Wisp, Lead Astray, Gutter Out), the Kappa (a child-sized green river imp,
turtle shell, beak, webbed hands, a fringe of hair round the water-filled dish on its head; Wrestle, Pull Under, Back to
the River, and bowing back as the water spills), the Duppy (a gaunt figure in a tattered grey-white burial gown, a cloth
tied under the jaw, green light in hollow sockets; Calling Your Name, Duppy Breath, Fade Among the Graves, and stopping
to count a handful of beans), the Pontianak (a woman in a long white burial dress, black hair to her knees hiding her
face, long hooked nails, a hole at the nape of her neck under the hair; Frangipani on the Wind, Long Nails, The Cry Falls
Silent, and the iron nail driven in, turning her into a still, pale woman), the Jiangshi (a stiff corpse in Qing
official's robes and a round hat with a button on top, arms held straight out, green-grey skin; Hop (both feet, arms
out), Drain Qi, Stiff-Armed Lunge, and the yellow paper talisman slapped onto its forehead, freezing it mid-hop), the
Ghūl (a hunched, hyena-thin desert ghoul with donkey's hooves, grey dust-caked hide, a long jaw, rags of a traveller's
robe; Calling by Name, Rend, Among the Ruins, and staggering from the one blow), the Erlking (tall and thin, a long
mist-grey robe trailing over the ground behind him, a pale narrow face, a wispy beard, a tarnished crown of alder twigs;
Soft Whispers (leaning down, one long hand beckoning), His Daughters (arms spread, mist rising round him), Come With Me
(stepping out of the mist beside the Child), and fading into the mist when the Child is home), the Nachzehrer (a
swollen, ruddy corpse in a grave shroud torn to rags, grave dirt in its hair; Grave Hunger (lurching, arms out), Chewing
the Shroud (hunched, a strip of the shroud at its teeth), The Bell (head thrown back, as if hearing it), and falling
still with a coin between its teeth). Add new monsters here as
they come.

## Calling off the hunt (designer, 2026-12-05) — to build
All living players back on the start space, objective not completed by that move → the host can quit the round
after a team vote (the host decides); the hunters are Demoralized, the team keeps its Obols and survivors, the
dead stay dead. Rules and open points: docs/CAMPAIGN.md.

## Rescued survivors: the designer's changes (2026-12-05) — to build
Escorting, safe places and joining after a win are built (rescue.js). Built 2026-12-05: a little worse than the win's survivor. To build
with calling off the hunt: joining then (van only). docs/CAMPAIGN.md.

## Equipment quality (+1 / +2) (designer, 2026-12-05) — built for badged skills (2026-12-06)
From the TOC's Engineering. Rules: docs/TOC.md. Built: every grade rule on a +1/+2 card moves. Still to build: the
unique upgrades for skills with no stat badge (drafted in docs/EQUIPMENT_QUALITY.md, waiting on the designer).

## Parked: synergies (designer, 2026-12-04)
The rules so far: a character dealt with two stats both at A or better gets a 20% chance of a synergy for that pair,
rolled for every such pair. One effect per synergy, at three potencies set by the lower of the two stats (A, S, SS),
and an S or SS pair can still roll a lower potency. They should be rare, and several at full potency should be very
unlikely. They'll be designed for one of the field, the TOC or Home Base rather than all changing the night itself.
The first list of ideas (two per stat pair) is set aside to be rerolled. **New pitch (2026-12-18): `docs/SYNERGIES.md`**
(56 synergies, 28 pairs, field / TOC / Home Base, with questions for the designer). `powerLevel()` already has a `synergies`
slot (0 for now).

## The survivor roster (designer, 2026-12-01) — done
All five phases are in (docs/CAMPAIGN.md): survivor templates and the generator (★ D+, ★★ C+, ★★★ B+, ★★★★ A+ with
a rare S+, ★★★★★ SS), the roster and Graveyard, rewards and revivals after a game (Obols by rating), carried
injuries and resting, Demoralized after an abandoned game, roster management (rename, retire), profiles, and the
dev / player editions. Still open:
- ~~Campaign Obol purse~~ done (2026-12-02): wins bring home held Obols plus a stars bonus; revivals spend it.
- **Online rules** (designed in docs/CAMPAIGN.md): events decided by their player only, vote to skip after a minute,
  a survivor copy for everyone, dropped players Demoralized but never killed.
- **Synergies and quirks** feed the Power Level (and so the revival cost) once they exist.

## Character stats and the card rewrite (docs/STATS_AND_CARDS_SPEC.md) — done (2026-12-01)
All five phases are in, with the designer's changes: Engineering as door health, Sleuthing S / SS rule suspects out
(no private peek), Hand over, and Luck in place of the bend. Still to come (designed, not built):
- **Synergies and quirks**: they add to a character's Power Level (`powerLevel` in cards/characters.js counts them
  as 0 for now) and so to their rating and Luck.
- **Pair bonuses** (two stats at A / S / SS unlock one of 21 effects): the designer has them; not built until asked.
- **Defense** now has stats (2026-12-08: Physical ← Fighting, Spiritual ← Faith, Mental ← Arcane; MOVEMENT_DEFENSE_SPEC.md).
- **Alpha Pack redesign** (follow-up to MOVEMENT_DEFENSE_SPEC.md): its pack rules lean on the old slot counts.
- **Rebalance after the Movement and Defense rework**: the designer asked to wait; docs/BALANCE.md is stale until then.
- **Balance**: with the four D-rated investigators, expert bots win 25% at 4 players against 79% before stats
  (docs/PLAYTEST.md). Speed and sight ranges are the strongest levers.
- **Networked play**: Sleuthing's rule-out and Luck are shared; nothing is private any more.


## ~~1. Doors (equipment)~~ — done (2026-11-24)
Breach, Nail Shut and Lock are played (`src/game/doors.js`): Breach makes an open doorway for good, for
everyone; Nail Shut and Lock both block a door for everyone, monsters too, until breached, and the spike or
chain is lost. Event-blocked doors (Nailed Shut, Roof Collapse) now stop monsters and are drawn boarded over.
Still not drawn: Lockdown's locked doors (they work, but look as before).

## ~~2. Holding the monster back (equipment)~~ — done (2026-11-24)
Salt Circle, Distract, Camouflage and Brace are played; each lasts through the monster's next turn. Salt
stops every monster (ghosts too) entering or crossing the space; Distract picks a space within Mid range (2)
on the board; Camouflage hides you from pursuit and Close attacks (not Area/Global) and stops your
movement; Brace is recorded (`bracedRound`) for when monsters can move players (group 7).

## ~~3. Spiritual damage tricks (equipment)~~ — done (2026-11-24)
Weeping Barrier (one Spiritual tier healed per hit), Wrathful Penance (reflected at the nearest monster as
Holy, through toughness, a weakness hit where Holy is one) and Spiritual Backlash (onto a chosen monster,
untyped through toughness, or a teammate, their defense applies) are played, through the monster's next
turn, on the whole hit before defense (`turnAside` in `src/game/combat.js`).

## ~~4. Dice and injury tricks (equipment)~~ — done (2026-11-24)
Lucky (set any of your dice this turn, from a picker in the dice tray), Rally (one die: you and teammates
within Mid get +4 Mental defense through the monster's next turn), Toss (injury effects held off until the
next injury; covers Death's Door, but a hit that gets through still kills), Drink (movement doubled and
Physical injuries ignored for the rest of the turn), Sacrifice (when someone would die, the game waits for
the Fetish's carrier to spend it, or not) and Lunge (always on: Close damage skills reach Mid) are played.
Toss and Drink used mid-turn give back the slots and dice the injuries took (a lost die is rolled at once).

## ~~5. Travel (events)~~ — done (2026-11-27)
Played in `src/game/travel.js`, drawn by `src/render/travelProps.js`:
- **Hidden Passage**: the finder taps an Investigation space within 10 for the far end (two holes in the
  floor); anyone standing on either end can go through for 5 movement (not with less); monsters can't.
- **Peculiar Mirror**: the twin goes on any Investigation space the finder taps; anyone can step through
  for free, then flips a coin: tails, they lose an Obol (the kind they hold most of).
- **Hiding Spot**: left where it was found; once in the game, anyone on it (the finder at once, or anyone
  later, from Skills) hides: their turn ends, they're immune to new attacks (injuries stay) and can't defend
  the Adze's victims, for up to 2 rounds; on their turn, roll to come out or Stay hidden.
- **Decrepit Truck**: on the road space nearest the finder; anyone within a space gets in from Skills; after
  the players' turns and before the monster's, if the finder is aboard, they drive it up to 25 road / bridge
  spaces one at a time (arrows, Park to stop), riders with it; into the monster: 🎲🎲🎲 through its toughness
  and a Stun (its queued actions are lost); when the drive ends the truck is wrecked. A rusty brown pickup.
- Lockdown's locked doors are now drawn locked (and every door drawn plain after a Key breaks it).

## ~~6. Mindset~~ — done (2026-11-24)
Curious: after an Event drawn while investigating is resolved, the player is asked to keep investigating
(only with a die in Defense and Obols in the bag); yes spends the lowest Defense die and draws another Obol
at the same spot.

## 7. Monster abilities not played yet (logged as "not played yet")
Keywords in the monster cards' abilities the monster turn doesn't do yet. Each monster's rules
need going through with the designer.
- [x] **Pin** (an attack; if it injures, no moving next turn)
- [x] **Seize / Drop / Carry** (2026-11-26: Abduct's 🎲🎲 attack Seizes if it lands; at Death's Door, can't move; carried 10 toward the Lair at the end of its turn, killed there at the end of the round; damage through its toughness or a weakness hit frees them)
  Carried to Lair = killed"; weakness: "drop player")
- [x] **Drag** (2026-11-26: if Bear Maul's attack lands, up to 5 spaces into the nearest building)
- [x] **Lure** (2026-11-26: everyone within 4, the same die of spaces toward it)
- [x] **Consume** (2026-11-26: everyone then in Close range; it heals all that got through; a landed Consume restarts Regeneration)
- [x] **Trap** (2026-11-26: sprung at once where the Barghest lands: 🎲🎲 to everyone beside it; gone before players act)
- [x] **Trample** (Ushi-Oni: Run Down: a 5-space charge at the nearest player, straight through them and on; everyone in its path takes a die)
- [x] **Block / Unblock (All Doors)** (White Lady: Infatuation, Regret)
- [x] **Target** (White Lady: Wrath; Poltergeist: Heave)
- [x] **LoS Attack** (2026-11-26: Death Gaze, end of its turn, 10 to everyone in a straight line not cut by walls, doors or buildings)
- [x] **Ritual**
- [x] Persistent rules on cards (2026-11-26): Banshee Perch (rooftops of real buildings, out of Close range; the heirloom, a signed ring at the Funeral Parlor, carried or set down), Wendigo Regeneration, Barghest outdoors only, Skinwalker stunned at its Lair once, Redcap (toughness-ignoring hits can't kill it)
  (candle, coin flip), Redcap "piercing attacks can't land the killing blow", Strigoi "only damaged
  by the Blessed Cosor", Poltergeist "discard salt items inside targeted buildings"...

## 8. Weakness-track effects only announced — mostly done (2026-11-24)
- [x] Skinwalker 1: **Reset Curseblood Ritual** (with the ritual counter: the 3rd ritual sets off its
  Global Attack (10), then the count starts over)
- [x] Banshee 1 and 3: **Grounded until next Perch** (2026-11-26) (waits for Perch, see 7: on hold until the objective
  marker rework, which decides what the "heirloom" is)
- [x] White Lady 1, 3, 6: **Trigger Regret** (Regret strikes at once: Area Attack on every player inside
  her building; its Unblock waits for Infatuation's Block, see 7)

## 9. Discard weaknesses (∞) — mostly done (2026-11-24)
- [x] Banshee: **Discard Silver to avoid Swoop damage** (offered when a Swoop hurts you; Swoop now lands
  beside the nearest player)
- [x] Strigoi: **Discard Holy to prevent Exhaust** (offered when an Exhaust takes a die)
- [x] Shadow People: **Discard Fire & avoid 1 attack** (offered when an attack hurts you),
  **Discard Crystal & no light for ⌛** (lit spaces safe from Umbral Stab until your next turn)
- [ ] Shadow People: **Discard Fire & keep candle lit** (waits for the candle: the objective rework)
- Played at the moment (`src/game/reactions.js`): the hit happens, then the game waits for the player;
  discarding undoes it. Known gap: an Exhaust undone after the same action's Attack doesn't change that
  Attack (Drain).

## 10. Objectives other than "Kill"  ·  in progress (the objective system)
Three layers: **sites** (what an Objective marker stands for, `src/core/sites.js`), **verbs** (collect,
deliver, cleanse, escape, defend, destroy, perform: shared handlers, next) and **monster scripts** (steps
over sites, `src/game/objectives/scripts.js`).
- [x] Step 1 (2026-11-25): site types on Objective markers (picked in Markers → Objective, or from a Church /
  Hospital floor), fixtures per site type, the map check and the Markers panel name the monsters a map can't
  host (they're never drawn there), only the revealed monster's sites appear and stop the pawn, the Adze's
  victims lie at the Hotel {1}, Bar {5} and Hospital {13}, the Casebook lists the steps and where they are.
- [x] Step 2 (2026-11-25): the verbs (collect, deliver, cleanse, escape) and carried items; Shadow People
  (candles, Suffocating Darkness, the Fire discard) and Barghest (cleanse, the river, escape) are played;
  all five pieces of evidence identify the monster early.
- [x] Step 3 (2026-11-25): Hellhounds (holy water stops the respawn), Poltergeist (anchors: a 6 at 4
  markers, then the Lair), Strigoi (Cosor: Lair → sharpen at the Outdoor Store {12} → bless at the Church;
  Close strike, one die ignoring toughness, once a turn; it hunts the holder; Drop), White Lady (gown, ring,
  finger bone to the Church, then hold it 3 rounds), with Pin, Target, Demonic Fire, Torment, Infatuation,
  Block / Unblock and Drop from group 7. The Adze already plays its objective (kill the nest, defend the
  victims). Left: Banshee Perch (what is the heirloom?).
- Sites named: Boutique {3} (the gown), Curio shop {7} (the ring), Funeral parlor {11} (the finger bone),
  Outdoor store (sharpens the Cosor; number to confirm). Monster cards still print the old objective
  lines (Shadow People's {11}, White Lady's "Lair + 3 ⏳", Strigoi's {13}): to update with the designer.
---

### Suggested order
~~1~~ → ~~2~~ → ~~3~~ → ~~4~~ · ~~9 and 8~~ (Perch and the candle wait for the objective rework) ·
~~6~~ · ~~5~~ · 7 and 10 together, one monster at a time.


## Alpha Pack ☠: Faith check on the Death Gaze (designer, 2026-12-08: after the movement and Defense changes)
The Alpha Pack's win curve is flat (B 70%, A 73%, S 70%, SS 77% over 30 games a grade) because its gaze injures everyone
it sees whatever their grade. Proposed (option 1): on this card only, each investigator the gaze sees rolls against
their Faith to look away unharmed (E 0, D 1 in 6, C 2/6, B 3/6, A 4/6, S 5/6, SS always). Then make the card harder
(stronger gaze, more Barghests, later way out) until S stays under 75% and SS reaches it, with 30 games a grade.
Wait for the designer's movement and Defense changes first.
