# Survivors: proposals for review (2026-12-04)

The framework is built (`src/game/rescue.js`): a Survivor card's **Live** pays an up-front cost for its benefit, and
the survivor then follows the player; within 5 walking spaces of the van and in sight of it they run there (a Live).
A hit that gets through the escort's defense kills them (a Die). **Die** leaves them where they were found (a Die
at once); from midnight a monster can go for them. Survivors brought to the van join the roster after a win.

**Status (2026-12-04): built**, all but A8 (Teenager Filming) and A11 (Hunter in a Tree Stand), as the designer asked.
Numbers are starting points for playtests. How each was built, where it differs from the proposal:
- A3: the key ring finds the key of the nearest building still locked (+1 Key); no separate Lockdown rule.
- A2 / A13 (designer, 2026-12-04): the cost is a white die only: a white defense die if one is committed, else one
  from the white reserve. A black die is never lost to them.
- A10: she heals the most injured investigator within 3.
- A13: the passage goes to the farthest unsearched Investigation space within 10 (no pick).
- A15: "give him a Weapon" is any Equipment card that deals damage.
- B1 Safe House is an Event (lasting), not a Hazard: inside the building is safe (the 5-space run is for the van
  and the cruiser only).
- B6 Volunteer Firefighters: the drawer picks among those left behind (one: no question).
- C2 / C5: survivors ride and travel with their escort; reaching safety is checked wherever they end up.
- C3: survivors in the boarded-up building are safe (they count as a Live then).
- C6 Police Patrol (after midnight): a survivor left within 5 is taken to safety *instead of* the lure.
- D2 Adrenaline: each escort rolls a die and adds it to their defense this round.
- D5 Protective: a Protective investigator within Close (or the escort) with defense left spends all of it to spare
  the survivors from a hit that got through.
- E4 Signal is a Flare Gun skill (one die, Reload), E5 Megaphone (Uncommon) and E7 Stretcher (Common) are new
  Equipment; the Stretcher's protection is used up by the hit it stops (strap them in again).

The proposals as written:

## A. New Survivor cards
Each has a cost (Live), a benefit (given at once), and some have a **twist** while they're in tow.

| # | Card | Cost (Live) | Benefit | Twist while in tow |
|---|---|---|---|---|
| A1 | **Lost Child** (out of the deck, 2026-12-24: no playable children) | Your movement ends now | They know where things are hidden: expose 2 ❓ | Won't let go of your hand: you can't investigate |
| A2 | **Wounded Deputy** | Exhaust a defense 🎲 (bandage) | His gun: draw Equipment until a gun (revolver, flare gun, rifle or either shotgun: designer, 2026-12-24; the rest are reshuffled) | None: they can shoot. A hit kills them only on a roll of 1-3 |
| A3 | **Drunk Groundskeeper** | 1 ◉ Obol (for a drink) | His key ring: +1 Key, and every Lockdown/locked door opens for you | Stumbles: your movement is 1 less each turn |
| A4 | **Priest at the Altar** | 💥 [S] (the thing that clings to him) | Blessing: draw a Holy Equipment card | Prays: your Spiritual hits are rolled −1 |
| A5 | **Ranting Prophet** | 💥 [M] | His visions: rule out 2 suspects on the Casebook (never the real one) | Raves at midnight: the monster's first move heads for you |
| A6 | **Elderly Couple** | 3 ◉ Obols | They insist on paying you back: 2 Equipment cards | **Two survivors**: two Lives if saved, two Dies if lost |
| A7 | **Night-Shift Mechanic** | End your turn | He gets the old truck going: a **Decrepit Truck** appears on the nearest road | None |
| A8 | **Teenager Filming** | 1 ◉ Obol (for his battery) | His footage: the Attack card is revealed | His phone light: you count as standing in light |
| A9 | **Barricaded Shopkeeper** | 2 ◉ Obols | **Doesn't follow**: his building becomes a **Safe House** (see B1) | (stays inside: a Live once the night ends with the Safe House standing) |
| A10 | **Doctor on Call** | 2 ◉ Obols | Heals one investigator within 3: 1 tier on every track | Field medicine: once, she heals her escort 1 tier at the start of their turn |
| A11 | **Hunter in a Tree Stand** | End your movement (talk him down) | His rifle: draw Equipment until a Long range skill | Spots for you: you see markers 2 spaces farther |
| A12 | **Possessed Neighbour** | Discard a Holy card, or take 💥 [S] twice | The thing inside talks: reveal an Evidence card | At midnight flip 🪙: tails, it takes over: he attacks you (💥 [S]) and is lost |
| A13 | **Frightened Twins** (out of the deck, 2026-12-24) | Exhaust a defense 🎲 | One knows a shortcut: a **Hidden Passage** from here to an Investigation space within 10 | Two survivors (as A6) |
| A14 | **Sleepwalker** | None up front | Nothing: he just wanders | He walks on his own: each round he moves 3 toward the van, and is killed by any hit on anyone within 1 |
| A15 | **Escaped Inmate** | Give him a Weapon | He fights: once, he cancels a monster attack on his escort | He may run: on any turn you end in the dark, flip 🪙: tails, he's gone (neither Live nor Die) |

## B. New safe places (cards that create them)
| # | Card | Category | Effect |
|---|---|---|---|
| B1 | **Safe House** (from A9, or its own card) | Hazard (lasting) | A building becomes safe: survivors who enter it (or come within 5 in sight of its door) are safe. A monster that breaks a door in loses it. |
| B2 | **Police Cruiser** | Event | A cruiser parks on the nearest road: a second van for the 5-space rule. |
| B3 | **Church Sanctuary** | Global | The church (or the nearest chapel/graveyard site) is safe until another Global replaces it. |
| B4 | **Emergency Shelter** | Global | Every lit building is safe. **Power Outage** (another Global) ends it, as Globals replace each other. |
| B5 | **Rescue Helicopter** | Event (after midnight only: before, a Police Patrol) | Every survivor in tow, and every one left behind, within 3 of the drawer is lifted to safety. The one last bit of hope. |
| B6 | **Volunteer Firefighters** | Event | One survivor left behind (the drawer's choice) is taken to the van: a Die becomes a Live. |

## C. Existing cards adapted
| # | Card | Change |
|---|---|---|
| C1 | **Hiding Spot** | One survivor can be left in it: they're safe there (a Live), and the spot is used up. |
| C2 | **Decrepit Truck** | Survivors in tow ride along; a drive ending within 5 of the van in sight of it delivers them. |
| C3 | **Wooden Boards** (after midnight) | A building with every door boarded is safe for survivors inside this round. |
| C4 | **Consecrated Ash** | A survivor left on it can't be taken by an Incorporeal monster. |
| C5 | **Hidden Passage / Peculiar Mirror** | Survivors travel with their escort; one end at the van counts as reaching it. |
| C6 | **Police Patrol** | After midnight it also escorts one survivor left behind within 5 of the drawer to the van. |

## D. Cards that help survivors live
| # | Card | Category | Effect |
|---|---|---|---|
| D1 | **Guardian Angel** | Event | The next hit that would kill a survivor in tow (anyone's) doesn't. |
| D2 | **Adrenaline** | Event | Every escort rolls +1 defense 🎲 this round. |
| D3 | **Searchlight** | Global | The van's safe range is 10 instead of 5. |
| D4 | **Shepherd** | Mindset | Your survivors in tow die only when you're put at Death's Door (not by any hit). |
| D5 | **Protective** (Mindset, adapted) | Mindset | Your defense also covers survivors in tow of a teammate within Close range. |

## E. Stats, skills and equipment
| # | Idea | Effect |
|---|---|---|
| E1 | **Speed A+** | Survivors in tow break away from 7 spaces instead of 5. |
| E2 | **Alchemy** (medicine) | B+: an Injured or Insane survivor's cost is halved (2 Obols; the 💥 is rolled −2). |
| E3 | **Faith** | B+: the Priest and the Possessed Neighbour cost nothing. |
| E4 | **Flare Gun: Signal** | New skill: a survivor in tow within 10 of the van runs for it (uses the shot). |
| E5 | **Megaphone** (new Equipment) | Call: every survivor left behind within 6 comes to you and follows you (no cost). |
| E6 | **Riot Shield: Cover** | Can cover a survivor in tow: their escort's next hit is blocked for them. |
| E7 | **Stretcher** (new Equipment) | Carry one survivor without them dying to the first hit; your movement is 2 less. |

## Open questions
1. Can a player come back for a survivor left behind and still pay to save them (a Die turned into a Live), or is
   leaving them final?
2. Should survivors left behind be **bait**? Today a monster goes for the nearest of them or the investigators, so
   leaving someone can pull the monster away: a dark tactic, and a strong one.
3. Roster: one rescued survivor per hunt, or every one the team saves? (Today: every one, after the hunt's survivor.)
