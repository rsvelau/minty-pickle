# Field gear: spec for the build session

**Status: built 2026-12-09 (`docs/HOME_BASE.md`).** Part of Home Base (`docs/HOME_BASE_SPEC.md`: the Armory, §5; the
Library, §3.4; the Mechanic Shop, §3.1; the Pawn Shop, §3.7). "Decided" is the designer's word, "Proposed" is Claude's
draft awaiting a yes. All numbers are first drafts: put them in `src/game/home/costs.js` (or a `gear.js` table) and tune
them with the harnesses.

## 1. The idea
Equipment the team finds in the field comes home after a **successful hunt** and becomes **field gear**: a collection in
the Armory that you equip on characters. Getting it should feel like **opening a pack of trading cards**. The collection then
raises the usual problem (many copies of the same card), solved by **Fuse**, **Trade-up**, **Scrap** and a **Collection book**.

Hard rules (as in Home Base): the gear system only exists when `config.home` is present, so every existing playtest, balance
run and star rating is unchanged; the pure rules stay deterministic and replayable; everything is public (cooperative).

## 2. After a hunt: the pile and the pick (decided 2026-12-09)
- **A win only.** A loss, a called-off hunt or an abandoned game loses the pile.
- **The pile** = every Equipment card the team collected in the hunt, **including cards they broke or spent** (the
  engine must record discarded and broken gear: `equipmentPlay.js` breaks and spends cards today without keeping them).
  Alchemy's Equipment recipe, Scouting and Care Package cards all count. **Your loadout items are not in the pile:** they come
  home automatically (broken ones come back Broken, to be repaired). **Open:** nothing for the build session to
  decide here: confirmed by the designer (2026-12-09).
- **How many** (designer, 2026-12-28: fewer for a single night, more for an Operation, by its length; `costs.js`
  `operationPicks`; it was 3 for either): **2** after a single hunt; an Operation gives **2 a night won, +1 for finishing
  it** (2 / 3 / 4 / 5 nights: 5 / 7 / 9 / 11). Called off: 2 a night won, at least 2. The mission list says how many.
- **Open picks** (designer, 2026-12-28): the first pick (on an Operation, one for every night won) is a card the team still
  **carried** at the end, chosen by name; it comes home identified and never Cursed. The others are blind, as below. The
  player may pass and pick them blind too; with nothing carried, all are blind.
- **Reveal flow:** the pile is shuffled and laid out face-down. You **pick the rest blind**; each flips as you take it
  (rarity light, a foil shimmer on +1/+2, a flourish for Legendary). Then **every card you didn't take flips** and
  is gone ("the ones that got away").
- **Online (decided):** everyone picks **separately** from the same shuffled pile (one server seed), each into their **own
  Armory** (never the host's); the same card can be taken by several players (a copy each, as survivors are).
- **If the pile has no more cards than you have picks, you keep them all.**
- **Proposed ways to bend the odds** (each tied to a station's staffed average, B/A/S/SS = 1/2/3/4 steps):
  - **Situation Room (Sleuthing):** peek at that many face-down cards before picking.
  - **Dispatch (Speed):** +1 pick at S, +2 at SS.
  - **Library (Arcane):** after your picks, rescue **one** revealed card once (A and up).
- **Measure first:** the build session instruments how many Equipment cards a hunt actually collects (a playtest counter) and
  tunes the picks and these bonuses so a pile is roughly 3 to 5 times the picks.

## 3. What a card in the Armory is
A **stack**: `{ cardId, quality: 0|1|2, state: 'known'|'unidentified'|'cursed'|'broken', count }`. Stacks merge on
(cardId, quality, state). **Capacity** counts total cards (Proposed 12 / 20 / 32 / 48 by Armory level), so hoarding costs and
fusing, salvaging and trading up are the relief. Over the cap after a pack: discard down to it.

### Identification (decided: stronger cards are locked behind stronger Arcane staffing)
Concern: a **Legendary +2** card too early would trivialise a hunt. So cards don't arrive usable.
- Every card's **clearance** = a grade: the base by rarity, +1 grade per quality step. **Proposed:** Common none · Uncommon D ·
  Rare C · Legendary B; **+1 adds a grade, +2 adds two** (so Legendary +2 = S). The Library's **staffed Arcane average**
  must reach that grade to identify it.
- A card above your clearance is **Unidentified**: it flips in the pack as a **"?" card with its rarity glow** (you know it's
  something big and can't use it yet; that's part of the thrill), is stored face-down, and **can't be equipped, fused,
  traded up or sold** until identified. Identification takes **one settled game per card** (a queue of the Library's slots). Cards at or
  below clearance identify at once when picked.
- **Cursed** (the optional spice, designer likes it): a small share of Uncommon+ cards come home **Cursed**, always as Unidentified;
  identification reveals the curse. **Proposed:** a Cursed card is **+1 quality for free** but **gives its holder one
  quirk while they carry it** (dealt from the existing quirk list, `cards/quirks.js`, shown at identification); the
  Sanctuary can lift a curse for Obols. Curse odds start at about 8%.
- Why this protects difficulty: a Legendary +2 needs the duplicate Legendary (rare), a Library staffed to S, a Mechanic Shop
  staffed to A, and lots of Scrap, and every one of those rises together with the roster's power.

## 4. Fuse, Trade-up, Scrap (decided 2026-12-09: they work together)
- **Scrap** is a new currency (kept on the profile, shown with the purse). Sources: **Salvage** any card (value by
  rarity: Common 1 · Uncommon 2 · Rare 4 · Legendary 10, +1 per quality step; Broken cards salvage at full value),
  Incursion loot, Dispatch runs. Sinks: Fuse, Repair, Obols at the Pawn Shop (Proposed 1 Scrap = 1 Obol, low).
- **Fuse (Mechanic Shop):** **2 identified copies of the same card at the same quality + Scrap** make **1 copy one quality
  higher**. Scrap cost is rarity x quality (Proposed: for +0 → +1, 2 x the Salvage value; for +1 → +2, 6 x). Needs the shop's
  staffed Engineering average: **B for +1, A for +2.** **Broken copies count as fodder** (no repair needed). +2 is the cap;
  no Obols cost, Scrap is the price.
- **Trade-up (Pawn Shop, unstaffed):** **5 cards of one rarity** (Known, **+0 only**, any state but Cursed) become **1 random
  card of the next rarity**, the result going through identification like any pack card. A +1 or +2 can't be fed in (it's
  worth more fused). Output is always +0: it never creates a boosted card, which is the other brake on trivialising
  difficulty.
- **Repair (Mechanic Shop):** Broken → Known for Scrap (about half Salvage value), queue by slots.
- **Collection book:** the first copy of each card logs it. Milestones (every 10 distinct cards, every Legendary,
  full rarity tiers) pay Obols and a Scrap bundle. This gives a reason to keep a copy of everything.

## 5. Equipping
- **One piece per character** (decided). A character has `gear: stackKey | null`. Exceptions for specialised synergies are a later
  hook (`carry: n` on a character card), not v1.
- Equipping **checks the item out of the Armory**; it always comes home, even after a loss (you lose the pile, never what you
  owned). **Decided (2026-12-09), what state it comes home in:**
  - **Team wiped: every loadout item comes home Broken.**
  - **A player killed in a hunt: their item has a 50% chance of coming home Broken** (rolled at settlement from the game's seed;
    revived or buried makes no difference).
  - Otherwise it comes home as it left (a piece that broke in play comes home Broken, as in §2).
  - A called-off hunt or an abandoned game: the loadout comes home as it left (Proposed; the pile is lost).
  Broken items are repaired at the Mechanic Shop for Scrap, or used as Fuse fodder.
- A hunt's team starts with that item in hand, **in addition to** what Scouting offers (so expect difficulty creep:
  that's progression; stars are rated without Home Base).
- **At home:** a Watch character stands guard armed with theirs. A **Resting or working** character, at the start of an
  Incursion, runs to the Armory and grabs their assigned piece, or a **random** one if unassigned. A character on a mission
  is away with theirs. **Raiders can only steal what is still in the Armory:** a carried piece is safe, but also unavailable
  elsewhere, so equipping is a real choice.
- **Auto-equip** (best by a simple score) and saved **loadout presets**: 40 characters need them. Bots equip by the same score.

## 6. Data and engine notes
- `profile.home.armory = [stack...]`, `profile.scrap`, `profile.collection = { cardId: firstSeenAt }`, `profile.pending.pile`
  (the unpicked pile, so a closed app doesn't lose the pick; picking is a recorded action so replays still verify).
- `newGame` setup gets `gear: { characterId: stackKey }` (the card's `quality` is already a card field from
  `docs/EQUIPMENT_QUALITY.md`). `settleGame` (`roster.js`) returns the found, broken and spent cards.
- The pile shuffle uses a seed saved with the game (deterministic, server-supplied online).
- Online: the server hands out the pile seed; each client owns its Armory (the online server doesn't verify it yet; that stays on
  the back burner, `docs/ONLINE.md`).
- Tests: pile contents (found, broken, spent, loadout excluded), pick rules, identification clearance, fuse and trade-up
  maths, stack caps, Incursion grab rules, replays of equipped hunts.

## 7. Still open
1. The list of Cursed odds (the curse itself is decided: a free +1 and a quirk while carried; start at about 8%).
2. The exact numbers: Salvage values, Fuse Scrap costs, capacities, picks, clearance grades. Calibrate with the playtest harness:
   the target is that a Legendary +2 isn't reachable in the first 10 games.
3. A called-off or abandoned hunt returning the loadout as it left (Proposed; confirm).
4. **Decided:** cards found at +1/+2 in the field are Unidentified under the same clearance rule.
