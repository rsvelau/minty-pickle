# Synergies (pitched and built 2026-12-18)

Pitched for the designer, then built on the pitch's defaults (the section below says what changed in the build). It follows the parked rules in `docs/BACKLOG.md` ("Parked: synergies", 2026-12-04):
a character dealt two stats both at A or better rolls a 20% chance of a synergy for that pair; one effect per synergy;
potency A / S / SS set by the lower of the two stats (an S or SS pair can still roll a lower potency); rare; each one
built for **the field, the TOC or Home Base**.

## How the list is shaped
- **8 stats, 28 pairs, 2 synergies a pair: 56.** The old note's "21 effects" was 7 stats; Faith makes it 28.
- **The two synergies of a pair always live in different places**, so the same pair can make a hunter, a van member
  or a base specialist. Split: **19 field, 18 TOC, 19 Home Base** (10 pairs field + Home Base, 9 field + TOC, 9 TOC +
  Home Base).
- **A rolled pair gets one of its two**, at random (question 2).
- **Potency:** A is a taste (usually once a night), S makes it a role, SS makes it the character's signature (more uses,
  a wider reach, or one extra twist). A ladder never adds a new kind of power at A that only SS can stop.
- **Where each one works:**
  - **Field** synergies work only while the character is out hunting.
  - **TOC** synergies work only while they sit in the van. They follow the TOC's rule: the same synergy on two members
    doesn't stack; the higher potency counts. Uses are shared by the team, like Ping's.
  - **Home Base** synergies work only while the character holds the named post. A post that is a station needs that
    station working. The rest is base support that reaches the hunt only through its setup, as the Home Base spec asks.
- **"A night"** is one game. **"Not what its own rules hide"** means Fog, an incorporeal monster's hiding and a
  disguise stay as they are (Ping's rule, `docs/TOC.md`).

## Built (2026-12-18)
All 56 are in the game, on the defaults of the questions at the end (except question 6: see the Altar below).
- **Code:** the cards and dealing in `src/game/cards/synergies.js` (20% a pair, at most 3, rolled once per pair:
  new survivors, old roster characters on load, and a pair that first reaches A in the Training Yard); the hunt's
  rules in `src/game/synergies.js` (field and TOC, and the Home Base effects a hunt carries); the base's in
  `src/game/home/synergies.js`. Power Level counts them (field +2/+3/+4, TOC and Home Base +1/+2/+3).
- **Play:** the ✦ Synergies button lists every synergy in the hunt and offers the active ones (free actions on your
  own turn). The character mat, the team panel and an SS survivor read show them; a station shows the ones at work there.
- **Bots** use every active synergy, with simple rules of thumb (`bot.js synergyPlay`). Passive ones work for bots as for anyone.
- **Balance runs:** `TEAM_GRADE` teams have no synergies, so the stars stand. `SYNERGY=<id>:<grade>,...` gives a hunt
  synergies (every hunter, the TOC and Home Base); `SYNERGIES=0` turns them off.
- **Tests:** `tests/synergies.test.js`.

### Flags: what didn't fit the game as it is, and what I did
The game's rules differ from what some of the pitch assumed. Each of these was reworked; the card text says what is built.
| Synergy | The problem | Built instead |
|---|---|---|
| **Spotter** (TOC) | Attacks need no line of sight here, so "shoot what a teammate sees" does nothing. | The TOC spots for a hunter: shots reach 2 farther that turn (2 / 4 / 6 a night). |
| **Second Sight** (field) | The monster is never hidden on the board (only markers are). | Hidden markers within 2 / 3 / 4 are known, walls no bar. |
| **Luminol** (TOC) | Same: "learn the monster's space" is always known. | Once 3 / 2 / 1 Evidence cards are turned, the Lair is shown: where it will rise. |
| **Blood Sample** (field) | The monster is identified when it rises, weaknesses and all, so "learn a weakness" gives nothing. | After 2 hits your hits on it +1; S after 4 +2; SS +1 after 1, +2 after 3. |
| **Called Shot** (field) | "Once identified" is always true by the time you can shoot it. | The condition is dropped; the rest as pitched. |
| **Tripwire** (field) | "The team learns where it is": always known. | Only the lost steps (and the SS stop). |
| **Transmuter, Supply Drop, Supply Runner** | There is no black Obol: "black" is a recipe slot (any colour). | Transmuter changes an Obol's colour; the others give Obols drawn from the bag. |
| **Overwatch** (field) | No reaction shots exist, and the "stay" action is hiding. | Set on your turn after midnight (1 / 2 / 3 a night); the first time the monster steps into sight (A: within Mid) a free 2d6 shot of your weapon's element, toughness applies. |
| **Guardian Angel** (field) | No reactions on others' turns. | On your own turn: go to an injured teammate within 3 / 4 / 5 spaces; their next hit before your next turn lands on your Defense (as Protective). |
| **Surveillance Cams** (TOC) | Cameras "at the start" have no place to stand before the night. | A placed reveal (like a Ping, radius 3), 1 / 2 / 3 a night. |
| **Courier of Secrets** (Home Base) | The Dossier (an Evidence hint) doesn't exist. First built as suspects ruled out, which duplicated Profiler. | Safe houses: 1 / 2 / 3 Investigation spaces start known and Sanctified. |
| **Drill Sergeant S** | The Watch already starts a raid armed. | S: every defender starts armed. |
| **Watch Commander S** | Defenders start at their posts; moving them to lit squares fights the raid's layout. | S: the defenders fight as if lit for the first two rounds. |
| **Omen Reader S** | The raiders are already shown before a raid. | S: the raiding party is one raider smaller. |
| **Enchanter's Bench SS** | Cursed cards are already identified as Cursed by the Library. | SS: three more identifications, clearance two grades lower. |
| **Exorcist SS** | Cures already run side by side (no limit to lift). | SS: cures take 2 games less. |
| **Altar Keeper S, and its post** | Picking a quirk needs a screen the revival doesn't have; the Altar has no staff. | S: the revived come back no worse than tier 1. It works for anyone at Home Base (not on a run), with no new post. |
| **Blessed Salt S** | Circles don't "stop" a monster in a way the rules mark. | A monster that ends its turn beside a hunter's circle takes a Holy hit (once a night). |
| **Handloader, Silver Caster** (Home Base) | "1 hunter starts with...": nobody holds a gun at the start (weapons come at Scouting and later). | A team store anyone's shots draw on: 1 / 2 / 6 Reloads made, 2 / 3 / 6 silver rounds. |
| **Sentry Gun, Wayside Shrine** | No "attack on a space": monsters attack people. | Smashed when the monster steps onto its space or attacks a hunter on it. |

### Measured (2026-12-18; expert bots, 4 players, all-C team, no TOC)
A forced synergy (`SYNERGY=`) is given to **every** hunter, so a field one counts four times over; a real team has a few,
spread out. Read these as upper bounds.
| Run | Wins |
|---|---|
| No synergies (3 games a monster) | 95 / 156 (61%) |
| All 56 at A | 136 / 156 (87%) |
| Only the 19 field ones at A | 120 / 156 (77%) |
| Only the 18 TOC ones at A | 120 / 156 (77%) |

One at a time, at SS, 2 games a monster (no synergies: 64 / 105, 22 clean wins). About ±10 games is chance.
- **Biggest:** Ley Surveyor +14 games, Profiler +9, Courier of Secrets +9, Last Stand +8, Field Tonic +7 (and clean wins
  22 → 51: four hunters with three heals each), Blood Sample +7, Guardian Angel +5.
- **Small (+1 to +4):** Scout Ahead, Litany, Ward Caster, Called Shot, Handloader, Combat Analyst, Wayside Shrine,
  Supply Runner, Pilgrimage, Grenadier, Benediction.
- **No change: the bots don't use them or the run can't show them:** Overwatch, Spotter, Blink, Transmuter, Field
  Fortifier (bots don't use them); Radio Relay, Discernment (they need the TOC's Ping and Sanctify: no TOC in these
  runs); Luminol, Express Delivery, Supply Drop, Sentry Gun, Runed Blade, Run and Gun, Spell Gunner, Barricader,
  Adrenal Brew, Silver Caster (they fire rarely or don't change a bot's game). Home Base's base-side ones need a
  campaign, not a hunt.
- **Below the line (likely chance, worth a second look):** Second Sight −11, Spirit Box −6, Scramble Drill −5.
- No anomalies (stuck or blocked games) in any run.

### Retuned and measured again (2026-12-18, round 2)
**Changes.** Too strong: Field Tonic (2 Obols at A, 1 from S; 1 / 1 / 2 a night), Ley Surveyor (remote attune 1 / 2 a
night from the next space, was unlimited and from Mid), Profiler (1 at the start; S +1 after the first Evidence card;
SS 2 + 1), Last Stand (2 dice at Death's Door, SS all; the death-save is gone). Replaced: Courier of Secrets (safe
houses). Stronger: Overwatch (set any time after midnight, movement kept), Spotter (+1 damage too), Transmuter (now
passive: recipe colours), Runed Blade (+1 on every melee hit), Spell Gunner (S +1 damage), Adrenal Brew (any craft),
Sentry Gun (3d6 within 3, 3 / 5 rounds), Express Delivery (2 / 3 turns sooner, a card from S, a midnight crate at
SS), Supply Drop (3 / 2 / 3), Luminol (the monster rises into an ambush and loses its first turn), Omen Reader
(−3 / −5 / −8 %), Pilgrimage (2 hunters / all / all and one +2). Bots now use every active synergy. A bug fixed: Spotter
never applied (it keyed on the turn counter, which ticks over at the roll).

**Runs.** All-C team, 4 players, expert bots, **10 games a monster** (about 535 games a run). Field synergies on **one
hunter only** (`SYNERGY_SEAT=0`); TOC and Home Base ones for the team. Chance is about ±4 points (two standard errors).
No synergies: **64.0%** (38% of wins clean). With an all-A TOC (for Ping and Sanctify): **87.5%** (69% clean).

| Synergy | A | SS | Clean wins (SS) | Read |
|---|---|---|---|---|
| Ley Surveyor (TOC) | +5.4 | +7.7 | 38% | **Still the strongest.** Even A (one more Black Dice marker known) gives +5: more dice for everyone. Next lever: no extra marker at A. |
| Sentry Gun (TOC) | +1.9 | +5.7 | 44% | Strong at SS (two guns). Fine for a TOC signature; watch it. |
| Courier of Secrets (Home) | −4.7 | +4.1 | 43% | Chance both ways; the safe houses help clean wins. |
| Field Tonic (field) | +1.3 | +2.1 | **51%** | Wins are fine now, but clean wins jump 38% → 51% on one hunter. Next lever: 2 Obols at every grade. |
| Blood Sample, Runed Blade | +1 to +2 | +1.5 to +2 | 37% | Small and steady: good. |
| Discernment (TOC) | 0 | +1.7 | 74% | Small. |
| Guardian Angel, Overwatch, Second Sight, Transmuter, Radio Relay, Spotter | about 0 | about 0 | 34-43% | **Still no measurable effect.** They fire (Overwatch rarely gets its shot; Radio Relay, Spotter and Luminol fire often) but don't move a bot's game; the all-A TOC runs are near their ceiling too. |
| Luminol (TOC) | −1.8 | −1.8 | 39% | Ambushes happen; no gain measured. |
| Last Stand (field) | −1.5 | −1.8 | 38% | Now about neutral (was +8 for four hunters with the death-save). |
| Profiler (TOC) | −3.0 | **−6.8** | 40% | **Ruling suspects out early hurts the bots**: they name the monster and skip to midnight sooner, less ready. A bot issue more than a card issue; with players it should help. |

No anomalies in any run.

### Overwatch reworked (2026-12-18, the designer: a leg shot, the gun's own damage, a reload after)
**Built** (synergies.js `overwatch`, `overwatchFire`): on your turn after midnight, hold a shot: a loaded projectile skill
and dice from your pool that meet its requirement (the roll to hit; the rules pick the dice: the most damage, the lowest
dice). Before your next turn it fires the first time the monster is in sight and reach (as it steps, or where it stands
as its turn begins; A: no farther than Mid): the skill's own damage (the stat applies) and element, synergy bonuses,
toughness. The gun is then empty (Handloader applies). 2 / 3 / 4 a night. Leg shot by `config.overwatch` (playtest
`OVERWATCH=`): **V1** aim to kill, or for the legs (half damage, −2 / −3 steps, SS stops it); **V2** every hit is a leg
shot too, at full damage; **V3** no leg shot. A leg shot slows it even when toughness stops the damage.

**Doesn't fit as built:** none of the four starters carries a projectile weapon, and the bots pick up few (4 in 10
games): Overwatch mostly had nothing to fire (much of its old "no effect"). For these runs its hunter starts with a
Compact Revolver (playtest `GEAR=0:compact-revolver`), and the baseline has the same revolver.

**Runs** (all-C team, 4 players, 10 games a monster, Overwatch on one hunter; ±4 points is chance):

| Run | Wins | Clean wins (of wins) |
|---|---|---|
| Baseline (revolver, no synergy) | 65.0% | 35% |
| V1 A / SS | 65.6% / 65.1% | 36% / 37% |
| V2 A / SS | 66.9% / 66.4% | 38% / 39% |
| V3 A / SS | 66.9% / 66.7% | 38% / 39% |
| V1 SS without the revolver | 63.9% | 37% |

How often (a traced 2-games-a-monster sample at SS, 104 games): about 0.9 shots held and 0.5 fired a game; at SS the
leg shot stopped the monster 43 times (V1) and 40 (V2). Still no measurable change: one gun is either fired on your
turn or held, so Overwatch moves a shot rather than adding one, and the shooter is C (the revolver does 7, half on a
leg shot). No anomalies. Card default for now: V1.

**Retest with random guns and V4** (2026-12-18). The Overwatch hunter starts with a random reloading projectile weapon
(playtest `GEAR=0:ranged`: the ten that Overwatch can fire, picked by seed and monster), the baseline the same gun.
**V4, the pinning shot** (the designer): A half damage and −3 steps, S full damage and −5, SS full damage and it stops.
All-C team, 10 games a monster:

| Run | Wins | Clean wins | Held / fired / slowed or stopped |
|---|---|---|---|
| Baseline (random gun) | 64.0% | 35% | |
| V1 A / SS | 65.0% / 64.2% | 35% / 35% | 289 / 166 / 117 slowed · 463 / 248 / 189 stopped |
| V2 A / SS | 65.8% / 65.5% | 36% / 36% | 282 / 161 / 140 slowed · 452 / 239 / 207 stopped |
| V3 A / SS | 65.4% / 64.9% | 36% / 36% | 282 / 161 · 440 / 231 |
| V4 A / SS | 65.2% / 65.5% | 35% / 36% | 289 / 166 / 154 slowed · 452 / 239 / 207 stopped |

(**Caveat, found later:** the bots handed the given gun to teammates, so in most of these games the Overwatch hunter
had no gun after midnight; these two retests understate Overwatch.) Every variant is within +0.2 to +1.8 points of the baseline (chance is ±4); V4 SS plays exactly as V2 SS (full damage
and a stop). A shot fires 0.3 (A) to 0.45 (SS) times a game, and even ~200 stops in 530 games don't move the result.
No anomalies.

**Overwatch as a toggle** (the designer's rule, 2026-12-18; now built). No dice and no nightly limit: after midnight
switch it on or off on your turn (free; it stays on). While on, once a round, the first time the monster is in sight
where a loaded projectile weapon that reloads reaches (A: no farther than Mid), it fires the strongest such shot: its
own damage (the stat applies) and element, synergy bonuses, toughness; it always hits. The only cost: the gun is empty
after. The leg shot by variant as before (V1-V4). Bots switch it on once they can, and a hunter with Overwatch keeps
the last gun it can fire (bot.js handOver). Playtest control `OVERWATCH=V0`: the synergy and the kept gun, never fired.

All-C team, 10 games a monster, a random reloading gun for the Overwatch hunter (and for the baseline's):

| Run | Wins | vs baseline | Clean wins | Switched on / fired / slowed or stopped |
|---|---|---|---|---|
| Baseline (gun, no synergy) | 64.0% | | 35% | |
| Control V0 (gun kept, never fires) | 64.5% | +0.5 | 35% | |
| V1 aim to kill or the legs, A / SS | 66.9% / 68.7% | +2.9 / +4.7 | 35% / 36% | 1092 / 560 / 368 slowed · 1070 / 642 / 409 stopped |
| V2 every shot slows, A / SS | 67.9% / **70.7%** | +3.9 / **+6.7** | 37% / 37% | 502 / 542 / 469 slowed · 502 / 605 / 516 stopped |
| V3 no leg shot, A / SS | 68.6% / 69.5% | +4.6 / +5.5 | 36% / 37% | 502 / 530 · 502 / 606 |
| V4 pinning shot, A / SS | 64.5% / **70.7%** | +0.5 / **+6.7** | 35% / 37% | 502 / 595 / 564 slowed · 502 / 605 / 516 stopped |

Overwatch now counts: about 1.1 shots a game, +3 to +7 points from one hunter (the control shows keeping the gun alone
is worth nothing). V4 at A is the exception: halving every shot costs more than the 3 steps gain. V2 SS and V4 SS are the
same rule (full damage and a stop). Between V1-V3 the gaps are inside chance (±4). No anomalies.

**Decided (the designer, 2026-12-18): V2 is the rule** (every shot also slows: −2 / −3 steps, SS stops it; full damage).
A weapon whose damage comes from its dice fires a random result of them (rolled until they meet its requirement), not
the most it could do. (Every reloading projectile weapon today prints a number, so this only matters for new cards.)

## Guard rails (no synergy breaks the game or answers a monster alone)
- **Uses are counted.** Anything that touches a weakness, a stun or a monster's movement is a few times a night at
  most, so a weakness track still needs the team's own hits (Monster Design lesson 5), and a stop is a timing play,
  never a lock (lesson 18).
- **Hidden things stay hidden.** No synergy undoes what a monster's own rules hide (Fog, incorporeal, disguise).
  Seeing it is still Ping's job, and the Ping's own rules don't change.
- **Nothing ignores toughness wholesale.** At most −1, on one hit (Called Shot S).
- **Safe places keep their clocks.** Barricades, Salt Circles and the shrine all still give way (lesson 16).
- **Loopholes closed in the text:** no Blink out of a grab; any monster attack on its space puts out a shrine or
  smashes a sentry; every deduction help rules out only suspects the evidence still fits, never the real monster.
- **Stars don't move.** Balance runs (`TEAM_GRADE=A` and up) deal no synergies unless a switch turns them on
  (question 7). A stars rating stays a rating of the base game.

---

## The 56

### 1. Fighting + Marksmanship: the gunfighter
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Overwatch** | Field | End your turn without moving: until your next turn, the first time the monster moves into your sight within Mid range, take one free projectile shot at it (its Reload as normal) | The trigger reaches Long range | And once a night the hit ends the monster's movement where it stands |
| **Drill Sergeant** | Home Base: Guard Post | Watch members' hits on raiders +1 | +1, and every Watch member starts a raid already armed (no walk to the Armory) | +2, and the Incursion chance −2% |

### 2. Fighting + Arcane: the spellblade
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Runed Blade** | Field | Once a night, a melee hit of yours also counts as Magic (a Magic weakness hit where it has one) | Twice a night | Three times; that hit adds your Arcane modifier as one more badge |
| **Ward Caster** | TOC | Once a night, on a hunter's turn, ward them: +2 Defense against the next hit before their next turn, any damage type | Twice a night | Three times, +3 |

### 3. Fighting + Alchemy: the combat medic
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Field Tonic** | Field | Once a night, a free action: pay any 1 Obol to heal one Physical tier on yourself or a teammate on your space | Twice a night | Three times, Physical or Mental |
| **Liniment** | Home Base: Apothecary | 1 character in the Training Yard heals as if Resting | 2 characters | Every trainee and everyone on the Watch |

### 4. Fighting + Engineering: the barricader
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Barricader** | Field | Doors you Nail Shut or Lock get +4 health | +8 | +8, and once a night the monster that breaks one of your doors loses its next action |
| **Field Fortifier** | TOC | Once a night, a hunter may Nail Shut a door they're beside with no card, at the TOC member's Engineering grade | Twice a night | Three times, the door +4 health |

### 5. Fighting + Sleuthing: the tactician
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Combat Analyst** | TOC | Once the monster has made 3 attacks on hunters this night, every hunter gets +1 Defense against its Close Physical attacks | After 2 attacks | After 2, +2 |
| **Watch Commander** | Home Base: Situation Room | In a raid, the defenders take round 1 before the raiders move | And the defenders start on lit squares of the player's choice | And raiders' toughness −1 in the raid |

### 6. Fighting + Speed: the skirmisher
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Hit and Run** | Field | After a melee hit, move 1 step for free | 2 steps | 3 steps, after a hit or a miss |
| **Scramble Drill** | TOC | The first round after midnight, every hunter moves +2 steps | +3 | +4, and once a night the team may call one more scramble (+2 to every hunter that round) |

### 7. Fighting + Faith: the last stand
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Last Stand** | Field | At Death's Door you keep all your Defense slots (not one die) | And your melee hits +2 while at Death's Door | And once a night a hit that would kill you leaves you at Death's Door instead (after Close Call) |
| **Chaplain** | Home Base: Sanctuary | 1 Demoralized character a game counts down 1 more | 2 characters | Every Demoralized character |

### 8. Marksmanship + Arcane: the hexslinger
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Spell Gunner** | Field | Your spells reach as projectiles do: the TOC's Marksmanship range bonus applies to them, and Close spells reach 2 | And Mid spells reach 3 | +1 more reach on each, and your spells' Reloads are a pip easier |
| **Ley Surveyor** | TOC | 1 more Black Dice marker known at the start (on top of the TOC's Arcane, up to all) | And hunters may attune a known marker from 1 space away | From Mid range, and 2 more known |

### 9. Marksmanship + Alchemy: the grenadier
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Grenadier** | Field | Your thrown Alchemy (Molotov, Splash, Hurl...) reaches +1 | +1, and its damage +1 | And once a night a thrown item isn't spent |
| **Handloader** | Home Base: Apothecary | 1 hunter's projectile weapon starts the next hunt loaded: its first Reload succeeds by itself | 2 hunters | Every hunter, the first two Reloads |

### 10. Marksmanship + Engineering: the gunsmith
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Sentry Gun** | TOC | Once a night after midnight, a hunter sets a sentry on their space: each round it shoots the monster if it's in sight within Mid, 2d6 (a projectile; toughness applies), for 3 monster turns; any monster attack on its space smashes it | 4 monster turns | Twice a night |
| **Gunsmith** | Home Base: Mechanic Shop | One more repair a game | Marksmanship weapons repair free | And fusing them costs half the Scrap |

### 11. Marksmanship + Sleuthing: the sniper
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Called Shot** | Field | Once the monster is identified, once a night a projectile hit counts as one of its weaknesses (your pick) | And that hit ignores 1 toughness | Twice a night |
| **Spotter** | TOC | Twice a night, a hunter may shoot at a monster a teammate sees though they can't (range still counts) | 4 times | 6 times |

### 12. Marksmanship + Speed: the run-and-gunner
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Run and Gun** | Field | Once a turn, shoot in the middle of your move and finish the move after | And after 3+ steps this turn, your Reload is a pip easier | And a quick reload on a 5 or 6 |
| **Poacher** | Home Base: Dispatch | A run that brings home a card brings a Marksmanship weapon, +1 | Runs always bring a card | The card is +2 |

### 13. Marksmanship + Faith: the witch hunter
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Benediction of Arms** | TOC | Once a night, bless a hunter's projectile weapon for their next 2 turns: its shots count as Holy | Twice a night | Three times, and blessed shots +1 damage |
| **Silver Caster** | Home Base: Mechanic Shop | 1 hunter starts the next hunt with 2 silver rounds (those shots count as silver) | 3 rounds | 2 hunters, 3 rounds each |

### 14. Arcane + Alchemy: the transmuter
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Transmuter** | Field | Twice a night, one Obol you spend counts as any colour | 4 times | Once every round |
| **Curse-Breaker** | Home Base: Library | Curses lifted at half the cost | Free | Free, and the freed card rises one quality (+2 at most) |

### 15. Arcane + Engineering: the techno-occultist
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Spirit Box** | TOC | Once a night, after the first Evidence card is turned, the team rules out 1 suspect the evidence still fits (never the real one) | Twice a night | Three times |
| **Enchanter's Bench** | Home Base: Mechanic Shop | One more identification a game | Two more, and clearance one grade lower | Identification free, and they can identify Cursed cards (the curse shows before anyone carries it) |

### 16. Arcane + Sleuthing: the occult detective
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Second Sight** | Field | You know where the monster is through walls within 2 spaces (not what its own rules hide) | Within 3 | Within 4, and points of interest too |
| **Profiler** | TOC | The Casebook starts with 1 suspect ruled out | 2 | 3 |

### 17. Arcane + Speed: the blinker
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Blink** | Field | Once a night, instead of moving, appear on any open space within 2, walls no bar; not while grabbed, carried or held | Twice a night | Three times, within 3 |
| **Courier of Secrets** | Home Base: Dispatch | A run comes home with a Dossier: a free starting Evidence hint for the next hunt | And its Obols as usual | Two hints |

### 18. Arcane + Faith: the exorcist
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Litany** | TOC | Hunters standing lit: +1 Defense against Mental and Spiritual hits | +1 lit or dark | +2 lit, +1 dark |
| **Exorcist** | Home Base: Sanctuary | Quirk cures take 1 game less (at least 1) | And cost a third less | And two cures at once |

### 19. Alchemy + Engineering: the industrial chemist
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Supply Drop** | TOC | The first Care Package holds 2 more black Obols | Every package 1 more | Every package 2 more |
| **Distillery** | Home Base: Apothecary | Injury heals at the Apothecary cost 1 Obol less (at least 1) | 2 less | And one heal a game is free |

### 20. Alchemy + Sleuthing: the forensic chemist
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Blood Sample** | Field | After you've hit the monster 2 times, the team learns one of its weaknesses, identified or not | And after 4 hits, a second | After 1 hit, then 3 |
| **Luminol** | TOC | Once a night, the team learns the monster's space and the spaces it crossed last round (not what its own rules hide) | Twice a night | Three times |

### 21. Alchemy + Speed: the runner's brew
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Adrenal Brew** | Field | Once a night, craft a heal recipe in the middle of your move without stopping, and your next commit gets +2 steps | Twice a night | Three times, +3 steps |
| **Supply Runner** | Home Base: Dispatch | Each game they're out on a run, 1 hunter starts the next hunt with a black Obol | 2 hunters | Every hunter |

### 22. Alchemy + Faith: the chrismist
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Blessed Salt** | TOC | Salt Circles hunters lay last 1 monster turn longer | And once a night a monster stopped by one takes a Holy weakness hit (where it has one) | +2 monster turns |
| **Hospice** | Home Base: Sanctuary | Resting characters heal 1 more Spiritual or Mental tier every 2 games | Every game | And one Resting character a game heals fully |

### 23. Engineering + Sleuthing: the trapper
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Tripwire** | Field | Once a night, set a tripwire on your space or one beside it: when the monster enters it, everyone learns where it is and it loses 2 steps | Twice a night | Three times, and once a night it stops there |
| **Surveillance Cams** | TOC | Before round 1, set 1 camera on any space: points of interest within 3 are known, and the monster is seen there in line of sight | 2 cameras | 3 cameras |

### 24. Engineering + Speed: the wheelman
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Express Delivery** | TOC | Care Packages land 1 turn earlier | 2 turns earlier | And the crate may open on any space within 3 of its marker |
| **Pit Crew** | Home Base: Mechanic Shop | Renovations work at once (not after the next game) | And station upgrades 10% cheaper | 20% cheaper |

### 25. Engineering + Faith: the shrine-builder
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Wayside Shrine** | Field | Once a night, build a shrine on your space: it stays lit for the rest of the night; any monster attack on its space puts it out | It lights the spaces round it too | Two shrines |
| **Altar Keeper** | Home Base: the altar (a new one-seat post) | Revivals cost a quarter less | And the revived choose their new quirk from 2 | Half the cost |

### 26. Sleuthing + Speed: the scout
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Scout Ahead** | Field | Before round 1, move up to 4 steps for free | 6 steps | 8 steps |
| **Radio Relay** | TOC | Ping recharges 1 round faster (every 2 at the fastest) | And the hunter nearest its centre gets +2 steps that turn | 2 rounds faster (every 2 at the fastest) |

### 27. Sleuthing + Faith: the discerner
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Discernment** | TOC | Each Sanctify also reveals points of interest within 2 | Within 3, and 1 more Sanctify a night | 2 more Sanctify a night |
| **Omen Reader** | Home Base: Situation Room | Incursion chance −2% | −4%, and the party (which raiders, how many) is known before the raid, so the loadout can change | −6% (the 4% floor stands) |

### 28. Speed + Faith: the guardian angel
| Synergy | Where | A | S | SS |
|---|---|---|---|---|
| **Guardian Angel** | Field | Once a night, when a teammate within 3 is about to be hit, move up to 3 steps first; if you end beside them, you may Protect (take the hit with your own pool) | Twice a night, 4 steps | Three times, 5 steps |
| **Pilgrimage** | Home Base: Dispatch | A run to a shrine: no Obols, but 1 hunter has +1 Luck next hunt | 2 hunters | Every hunter |

---

## Identities and strategies they open
Some characters the rolls could make (each needs two rolled pairs):
- **The Sentry** (Fighting, Marksmanship, Sleuthing at A+): Overwatch + Called Shot. Holds a crossroads and punishes the
  monster's approach.
- **The Paladin** (Fighting, Speed, Faith): Last Stand + Guardian Angel. Runs to whoever is in trouble and won't die
  doing it.
- **The Quartermaster** (Engineering with Marksmanship and Speed): Gunsmith + Pit Crew. Never hunts; the base runs on them.
- **The Oracle in the van** (Arcane, Sleuthing, Engineering): Profiler + Spirit Box. The team walks out with the
  Casebook half done.

What they ask of the team or the organization:
- **Field, TOC or Home Base?** A character with one field and one TOC synergy has two jobs, and you choose each night.
  This is the TOC's trade-off ("your strongest character either hunts or helps from the van") made personal.
- **Staffing beyond the station's stat.** A Fighting + Alchemy medic belongs at the Apothecary even though Fighting
  does nothing there. Home Base synergies make the roster's second stats matter.
- **Team builds:** a **fortress** team (Barricader, Field Fortifier, Blessed Salt, Wayside Shrine) holds ground and
  makes the monster come to it; a **hunter-killer** team (Called Shot, Blood Sample, Runed Blade) fights the monster's
  weaknesses early; a **ghost** team (Scout Ahead, Second Sight, Surveillance Cams, Luminol) wins on information and
  tempo.

## Watch out for
- **Deduction can stack:** Profiler, Spirit Box and Sleuthing's own rule-outs on one team could empty the Casebook
  early. Each is capped, but a TOC of three deducers is the case to playtest first.
- **Healing can stack at home:** Liniment, Distillery and Hospice all cut injury time. A base with all three makes
  back-to-back Operations cheaper. That's the reward, but measure it against the cost-of-a-win rule.
- **Many "once / twice / three times a night" ladders.** They are easy to read and to balance. If you'd rather each
  ladder grows in a different way, I can rework the duller ones.

## Questions (each with a default)
1. **28 pairs, not 21?** Default: 28 (Faith included).
2. **Which of a pair's two:** Default: rolled at random (rare and surprising). Or the player picks when it's dealt.
3. **Training a stat to A:** does a newly qualifying pair roll? Default: yes, one roll per pair the first time it
   qualifies, never again (no farming).
4. **How many at most:** a character with 5 stats at A+ has 10 pairs and rolls about 2 synergies on average. Default:
   at most 3, like quirks.
5. **Power Level:** Default: field synergies +2 / +3 / +4 (A / S / SS), TOC and Home Base +1 / +2 / +3 (they don't
   change the hunter's own night). Calibrate from play, as the quirks were.
6. **Home Base posts:** Default: a Home Base synergy works only on its named post. The altar gets a new one-seat
   keeper post for Altar Keeper.
7. **Balance runs:** Default: synergies off in `TEAM_GRADE` runs (stars unchanged), with a `SYNERGIES=on` switch and
   a `SYNERGY=<id>:<grade>` override to playtest one at a time.
8. **Survivors:** do rescued survivors joining after a win roll synergies? Default: yes, as anyone dealt stats.
