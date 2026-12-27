# Monster Design Principles

Draft 3 (2026-12-14, the win-condition mix 2026-12-15, the cost of a win and the night's clock 2026-12-16): the designer's answers are in (section 4); gameplay first, then the lore. This is the brief Claude designs new monsters and variants against.
It collects what has been decided about monsters so far, from card comments, specs, playtests and the tracker, and puts it
in priority order. The checklist for building a monster stays in `CLAUDE.md` ("Adding a monster"); this file is about
what makes a monster good.

**Where each principle comes from:**
- **[D]** the designer said it (date and source given).
- **[L]** learned from playtests: the results show it, but it was never stated as a rule.
- **[P]** Claude's proposal, extrapolated from the above. Confirm, change or strike these.

Priority: **P1** must hold, or the monster doesn't ship. **P2** should hold; break it only on purpose and say why.
**P3** a guideline or taste.

---

## 0. Lessons in brief (read before pitching)

Distilled 2026-12-16 from building about twenty monsters (the Mare through the Night Hag). Each per-monster entry under
§4 "Lessons from…" holds the numbers behind these. **[D]** marks the designer's feedback; the rest was learned from
playtests **[L]**.

**What the designer looks for in a pitch**
1. **Start from the legend** [D]: list what the folklore says, then turn each item into a rule. A story fitted to a
   roster gap shows.
2. **Every ability must play differently** [D, said more than once]: two "Pursue and Attack" rows with different
   numbers are one ability. Give at least one row a disruptive, flavourful effect: move a victim, take gear, change
   the board, force a choice. Not just more damage.
3. **Disruption over damage** [D]: "it just does damage" is a weak pitch. Ask what the attack *does* to the team: drags
   someone into water, carries them off, floods the street, jams a weapon.
4. **Choices should leave a lasting mark** [D]: every answer to a monster's question, "No" included, should change
   something for the rest of the night (a Wrath, a grudge, an Interest), not only that one blow.
5. **Weakness hits build up, not discard** [D]: a weakness blow advances a track (three ruin the legs) rather than
   ending the monster on the first salt.
6. **Unique items stay unique** [D]: a fetched counter (the bridle, the bekko-ame, the Hag Stone) is one copy for the
   whole game. Decide what happens if its carrier dies.
7. **No griefing**: no rule one player can trigger to undo the team's work (the Ghūl's healing was cut).
8. **Rescues must not feed the roster** [D]: people saved from a monster are Lives, not recruits.
9. **Close the loopholes in the pitch** [D]: ask yourself "why wouldn't the players just...?" (check every Stranger at
   leisure, slot a 9+ every turn, camp in the safe house) and answer it before the designer does.
10. **Ask numbered questions with a default for each**, and refine the pitch until the designer approves, before
    building. Record the answers in code comments.

**Evidence** [D 2026-12-17]: pitch the evidence from the 29 Observations on the cards: each must fit the monster's own
lore through its one wrong detail, and the set must share at most 3 of its 5 pieces with any other monster's (§1 rule 7,
§3 rule 7, `docs/EVIDENCE_ART.md`). Every clue is a thing on the board, never a sound, a smell or a feeling.

**What makes a mechanic matter at the table**
11. **A counter must be cheap to reach or pay more than it undoes.** A trip across the map costs about what the counter
    saves (the Pishtaco's burn was worth 0 until each burnt jar also scalded it).
12. **Tie a counter to the body, not to who suffers.** A burden that always lands on *someone* only moves who suffers
    (the Night Hag's Weight). Toughness or health changes win games (toughness −2 in the light was worth 10-15 points).
13. **Undo speed decides grabs.** If any ranged hit breaks a grab, it never lands. Require a teammate *beside* the
    victim (the Mare, the Ahool's Clutch); that is the positioning decision.
14. **A rescue the team makes anyway, or one that only saves lives, doesn't move wins**, above all at ★, where a team
    that loses one investigator still wins. Count deaths as well as wins, and say which one a rule moves.
15. **Clocks: count in teammates' turns, not rounds.** "2 rounds" gives four rescuers 8 turns. A stick or grab that waits
    a turn is shaken off before it matters: act at once.
16. **Refuges need a clock.** A shelter the monster can never reach stalls the fight; one that never matters is never
    besieged. Shutters that give way (the Sluagh) made sheltering a repeated decision.
17. **A counter must not strip everything.** If the counter removes all toughness, health stops mattering. Leave work
    to do after it lands (the Golem keeps 4 toughness).
18. **Locks and stalls:** a one-round effect is a timing play, an endless one is a lock (the Kappa's dish). Give a
    counter that freezes a monster a cooldown (the Ankou's horses).
19. **Area and position rules:** an area tied to the monster's own row or space usually hits no one (the first
    Westward Sweep); aim it at a target's row. A rule that always finds someone (the farthest, the nearest) is a
    who-takes-it choice, not a positioning puzzle. Two opposite position punishers cancel out: one per monster.
20. **Home bonuses only matter where the fight happens.** A monster that chases the team out of its territory never
    uses its home bonus. Make the territory pay through what grows on it.
21. **Resets on a 2-dice monster fire a third of its turns:** limit them (once a night).
22. **Alternate wins need a wait:** an objective that is only fetch-and-roll ends the night early. Keep the standing rule
    that an objective holds from 3 rounds after the monster rises.
23. **Payoffs tied to common gear leak:** check weaknesses and triggers against the starter kits (holy and iron are
    everywhere; fire is rarer).
24. **Displacement the bots just walk back from moves little in tests,** but it's still tempo and drama for people.
    Report it honestly.

**Balance levers (what actually moves win rates)**
25. **Toughness is the steepest lever**, then health and how often blows get through. +N damage means little when
    any blow that gets through is one injury.
26. **At ★, a body that dies in about six rounds never lets a mechanic build** (the Kuchisake-onna's Interest peaked at
    +3). If a mechanic needs time, the monster needs a ★★ body.
27. **Speeding up a monster that walks into its counter makes it easier** (the Golem).
28. **A pass/fail gate on a single die roll flattens the grade curve** (a 6 at any grade).
29. **A blow-triggered rule needs blows that get through** (the Gremlin's first build jammed once a game).
30. **Monsters only hittable half the time still die fast** if they attack half as often (the Ahool's first build).

**How to measure**
31. **Switch every mechanic off and compare** on the same grades (40 games; differences under about 8 points are
    noise). Report a table: as built, then each part off. A rule that moves nothing is one players learn for
    nothing: say so and offer a lever.
32. **Count what happens in traced games** (`TRACE=1`): how often each rule fires, who dies to what. A clean win rate
    can hide a rule that never fires.
33. **Check the tool when numbers repeat** (three monsters at exactly 73% was a miscount), and run the bots' habit on and
    off before trusting either number (the Dullahan's Trample bug).
34. **Test positional rules on the real map**, not just the test grid (walls stalemated the Pontianak).
35. **A secret needs a test** that `publicState` doesn't leak it.
36. **Report fun honestly**: which choices people make each turn, and where the bots underplay a mechanic (luring,
    ambushes) that players will use.
37. **Report what a win costs** [D 2026-12-16]: injuries go home (slow healing, back-to-back Operations), so a
    bloody win is barely better than a loss. Give the clean-win rate and the deaths and tiers per win beside every
    win table (§1.3a), and prefer threats the team can dodge, block or pay off over damage that always lands.
38. **Don't make a monster waste the team's time** [D 2026-12-16]: the night's limit is the team's resource (regroup,
    heal, try a wild plan), never the monster's weapon. No healing to full, no progress resets, no fleeing to heal, no
    unreachable stretches the team can't end. Urgency that rewards acting sooner is fine (§1.3b).

---

## 1. Individual monsters

### P1: must hold

1. **Fun, engaging, varied gameplay.** [D 2026-12-14] The first test of every design, above balance and lore. The
   monster gives the team real decisions, moments of tension and a counterplay that feels clever, and it plays
   differently from every monster already in the roster. A rule that is faithful to the legend but dull gets changed; a
   monster that is balanced but plays like one we already have hasn't earned its place.
2. **It is rated by the star rule, and designed to a target star.** [D 2026-12-06] Its stars are the lowest team grade
   that wins **75%** at 4 players (expert bots, `TEAM_GRADE`, no TOC, 10 games a grade, D to SS): ★ D, ★★ C, ★★★ B,
   ★★★★ A, ★★★★★ S, ☠ SS. A design starts with its target star, and it isn't finished until the protocol puts it there.
   **Until the full rebalance, stars are placeholders** [D 2026-12-14]: a new monster is rated on the current rules and
   carries that rating; the full rebalance later re-rates every monster.
3. **Its win curve climbs with team grade.** [L: Barghest packs, Alpha Pack, 2026-12-06] Every grade above the target
   should win at least as often as the target grade, and every grade below it clearly less often. If the danger can't be
   answered by anything that improves with grade (damage against toughness, Defense against damage, Speed against reach,
   Faith, Sleuthing), the curve goes flat and the monster can't be rated: the Alpha Pack's gaze injured everyone whatever
   their grade, and every lever moved all the grades together. When you add a threat, name the stat that answers it.
   **The target curve** [D 2026-12-14]: the grade just below the target loses most of its games (under 50%), the
   target grade wins 75%+, and grades two or more above the target win nearly always (90%+ as a working number). A ★★
   monster beats most D teams; S teams beat it almost every time. With 10 games a grade, read the shape, not one cell.
3a. **What the hunt costs: injuries carried home count almost as much as the result.** [D 2026-12-16] Injuries outlast
   the night. A low-grade squad can't heal them cheaply: only Resting characters heal at Home Base, at the Dormitory's
   rate (1 tier every 2 games at its first level), or the team pays Obols at the Sanctuary. And **Operations** (coming:
   several investigations back to back, the same team, no Home Base between them) carry every injury into the next
   hunt. So **a win that leaves the team badly hurt is only slightly better than a loss.** Judge a monster by its win
   rate *and* what its wins cost:
   - **Measure it.** `tools/playtest.mjs` reports **clean wins** (a win with no one dead and at most `CLEAN_TIERS`
     injury tiers carried home by the team, default 4: about one a head) and, on wins only, the deaths, the injury
     tiers carried home and how many survivors end at Death's Door. A death is the worst cost: the investigator is gone.
   - **The target** [P]: at its star grade, about half its wins or more are clean, and fewer than 0.3 deaths a win. Two
     grades above, most wins are clean. Baseline 2026-12-16 (10 games a cell, clean-win share of all games): ★ D 48%,
     C 62%, B 73%; ★★ D 12%, C 21%, B 48%; ★★★ D 19%, C 27%, B 42%. Most of the roster misses this today; the full
     rebalance re-tunes for it.
   - **Design for it.** Prefer threats the team can answer to avoid harm (move out of a row, block a line, spend a die,
     cleanse) over harm that lands whatever they do. Unpreventable, Defense-free damage (an aura, a drain, a curse that
     ticks every round) is the most expensive kind of rule now: each tick goes home with the team. A monster that is
     won against by trading investigators (the Pack of Barghests: 2.6 dead a win at B) is failing, whatever its win
     rate. When a rule exists to make a monster harder, say whether it does so by killing the team's chances or by
     taxing their health, and prefer the first.
   - **Report it** next to the win table for every new monster (clean wins per grade, deaths and tiers on a win).
3b. **The night's clock belongs to the team, not the monster.** [D 2026-12-16] The time limit is there for the
   players: room to fall back, heal up and regroup for another push, or to try an unorthodox plan against a monster
   that outclasses them. Nobody wants to be trapped in a game with a monster that is trying to waste their time. So
   **don't design mechanics meant to drag the fight toward the end of the night**:
   - no healing back to full, no resets that undo the team's progress, no "it gorges / regrows" payoffs for being left
     alone; a monster's lasting gains are capped and the team can answer them;
   - no fleeing to heal, no stretches where it can't be reached or hurt that the team can't end on purpose (an
     untouchable phase needs a counter the team can play, not a wait; see lessons 16 and 18);
   - urgency is fine when it **rewards acting sooner** (it grows stronger while it feeds, up to a cap), not when it
     rewards the monster for running out the clock.
   The night running out should be the team's choice to spend, not the monster's win condition. Existing cards to
   review in the full rebalance [P]: the Werewolf's Lick Wounds (runs 5 away and heals 6), the Malformed Werewolf's
   Lick Wounds, the Wendigo's Regeneration (heals 4 every turn) and the Prime's Alpha's Hide.
4. **Balanced at 4 players first.** [D, PLAYTEST.md] If it's too soft for a full table, give it a "With 4 investigators"
   rule (`fourPlayers`: more dice, health, swarm dice) rather than changing its printed numbers, so solo to 3 players
   still play as printed. *Plain health rarely helps: a team of four burns through it. More threat does.*
5. **Cooperative: nothing about it is private.** [D] Once the team learns something, everyone knows it. A monster can
   hide things from the whole team (the Rakshasa's weaknesses until the Library, its clones), but never from just one
   player.
6. **The fight happens at night.** [D/L: Barghest, Banshee, 2026-11] An objective only finishes the monster 3 rounds
   after it rises (`FINISH_AFTER`). Knowing early buys preparation, never a way to skip the fight. Any new win condition
   (escape, ritual, delivery) has to respect this.
7. **It fits the mystery.** [D] Evidence is 3 Observations, a Lair and an Attack type. Outside a family, its set must
   differ from every other monster's. Sharing two Observations is fine if the Attack type and Lair still tell it apart
   (the Shade and the Shadow People, 2026-12-09). [D 2026-12-17, the evidence realignment] Pick the Observations from
   the 29 on the cards (`cards/evidence.js`, `docs/EVIDENCE_ART.md`) whose wrong detail truly fits the monster's lore;
   outside a cousin pair, share at most 3 of the 5 pieces with any other set (`tests/evidence.test.js`). A new clue
   is a last resort: it must be a thing on the board (not a sound, smell or feeling), an ordinary object with one
   wrong detail, true for every monster that holds it, and used by 3 sets or more; it needs a board asset in
   `render/clues.js` and its paint notes in `docs/EVIDENCE_ART.md`.
8. **It works on every map and on random layouts.** [D] The player edition always uses random marker layouts. An
   objective needs sites the maps can host (`core/sites.js`); a plain Kill works anywhere.
9. **The expert bots can play its intended counterplay before it's rated.** [L: Shade, Pack of Barghests, Red Monarch]
   A rating measures the bots. If they don't use the answer (standing in light against the Shade, hiding from the
   gaze, starving the Red Monarch's crown), the rating is wrong. Teach the bot (`bot.js`), or record that it doesn't know.
10. **Ask before guessing.** [D, CLAUDE.md] If a spec is ambiguous, ask numbered questions. Record the answers in the
   code comments of the monster's rules file.

### P2: should hold

11. **Threats can be read and answered.** [L] Declared actions, the route preview and the danger rings let the team see
    what's coming. A good mechanic gives them a move to make: step into light, hide out of line of sight, salt a doorway,
    break a clone. An attack nothing can answer decides the game on its own: the Prime's Savage Pursuit reaches 12
    spaces and "can't be run from" (25 of 52 deaths), and Death Gaze lands as a full injury whatever its size.
    Unavoidable damage belongs on the ☠ tier, if anywhere.
12. **Low tiers are simple; complexity climbs with the stars.** [D 2026-12-14] Signature mechanics, on top of the
    standard verbs:

    | Stars | Signature mechanics |
    |---|---|
    | ★ | 1 |
    | ★★ | 1-2 |
    | ★★★ | 2 |
    | ★★★★ and ★★★★★ | 2-3, plus one passive |
    | ☠ | one new layer on top of that |

    The Shade has "two mechanics, both about light"; the Goblin's Skulk is one behaviour.
13. **Follow the lore where possible; mechanics have a theme.** [D 2026-12-14; P from the Shade, Goblin and Red Monarch]
    Start from the legend, not from the roster gap. Before pitching, list what the folklore says the creature is, how it
    moves, what it does and wants, what it fears, and how people escape or defeat it. Build the mechanics from that
    list, then pick, among the legends that fit, the one that fills a gap. Each mechanic should express one idea the
    folklore and the name already suggest (a redcap dies when its cap dries, so the Red Monarch's crown must drink). A
    player who knows the legend should be able to guess the answer. Gameplay comes first (§1.1): depart from the legend
    when play needs it, and name each departure in the pitch. *The first Ankou pitch (2026-12-14) parked Death's cart at
    a lair while he walked the streets, and banished him by sitting on it; the legend supports neither.*

14. **Use the shared vocabulary first.** [L] Abilities are written in the verbs the monster turn already plays:
    Pursue, Attack, Area Attack, Retreat, Heal, Teleport, Outflank, Exhaust, Pin, Seize, Drag, Lure, Consume, Trap,
    Trample, LoS Attack, Target, Block, Summon, Global Attack. A new verb is fine when it earns its keep. Build it to be
    reused (the Shambler's Encumbered is "a status other monsters can use too").
15. **Traits and body carry rules, so pick them on purpose.** [L] The body (Corporeal, Semi-Corporeal, Incorporeal)
    decides doors, walls, floodwater and traps. Traits also hook into equipment and events: Intelligent avoids traps;
    a Beast is hit by Bright Moon; a Demon by Summoning Circle and Saint Michael's Lance; a Fae by the Rusty Bear Trap for
    2 turns. A trait the cards ignore is just flavour; one they use is free interaction.
    *Keyholes* [D 2026-12-14, the Mare]: a card flag (`keyholes`) that lets a Semi-Corporeal monster slip through any
    door, locked, chained or nailed, but not walls, salt or Wooden Boards. Look for other Semi-Corporeal creatures it
    suits, and maybe a future piece of equipment that grants or blocks it.
    *Gates Flung Open* [D 2026-12-14, the Dullahan]: the loud cousin of Keyholes (`flingsGates`). A Corporeal monster
    that smashes through every locked, blocked or one-way door it crosses and leaves it breached for good, for
    everyone. Keyholes hides the monster's path; Gates Flung Open changes the map for the rest of the night.
16. **The weakness track can't break the monster.** [L: Malformed Werewolf] Its steps (usually 1-2, 3-4 and 6+ hits)
    should weaken the monster in ways that still leave it a functioning monster: a 1-die monster can't lose a die. The
    last step usually disables its signature ability. At low tiers the track shouldn't punish the team: the Goblin's
    track gives no extra dice, the Redcap's does.
17. **Weaknesses and immunities make elements matter.** [D/L] The play deck weights the monster's weakness elements
    1.5×, and Care Packages always hold one, so a weakness is always reachable. Immunities set the problem the team has
    to solve (the Barghest is immune to four elements, so it can only be escaped). Immune to everything but the
    objective is for objective monsters only.

### P3: guidelines

18. **The usual ability layout.** [L] Action dice = the badge. Faces 1-3: the main move, usually Pursue and Attack.
    Faces 4-5: the signature or area threat. Face 6: the rare one, an escape, heal or big move. A Persistent ability
    covers rules that happen every turn. Break the layout when the idea needs it (the Shambler has no dice at all).
19. **Raider-ready if it can be.** [D 2026-12-09] A monster with health and a plain Kill can raid (Incursions) and be
    summoned (Attack tiers). Tag it `raider: true` unless its rules need sites.
20. **Levers to tune by** (what has moved win rates). [L]
    - **Toughness** is the sharpest lever against low grades. Goblin at D: toughness 2 won 98%, 3 won 75%, 4 won 53%.
    - **Action dice** set how much it threatens per turn (the Rakshasa went from 3 dice to 2).
    - **Reach and speed** decide who can run (Pursue range; the Shambler's growth).
    - **Timing:** when the objective or way out opens.
    - **Summon caps** and which monster answers a summon (Prime: a Werewolf 53%, a Malformed Werewolf 78%).
    - Health matters least.
    - **For the cost of a win** (§1.3a): unpreventable damage and Defense-free drains raise tiers carried home without
      moving wins much; blows that Defense answers, and threats the team can step away from, keep the cost in line
      with grade. Check clean wins as well as wins when you pull a lever.

    Test each lever with `CARD=` before you change the card.

---

## 2. Monster families

A family is a group of monsters that **share almost all their evidence**, so they're easily confused with each other,
and that have **similar looks or mechanics** [D 2026-12-14]. How close the relation is varies:

- **Siblings** share the family's evidence exactly; only the Attack tiers tell them apart. The werewolf, barghest and
  redcap families are all siblings (2026-12-06, 2026-12-10, `ATTACK_TIERS_SPEC.md` §4), built as difficulty ladders.
  The gremlin family (the Gremlin ★, the Gremlin Swarm ★★★; 2026-12-16) is the fourth, the preta family (the Preta ★★,
  the Hungry Host ★★★★; 2026-12-17) the fifth, the dullahan family (the Dullahan ★★, the Death Coach ★★★★;
  2026-12-17) the sixth; and the first grown from a
  base monster under the designer's new direction: family members that reuse the original's rules with one or two
  added mechanics for higher stars, dreamlike variations rather than folklore.
- **Cousins** share all the evidence but one Observation, swapped for a new one that hints at the cousin's twist. The
  designer's example: a lightning-infused werewolf with the Werewolf's evidence, except Static Shocks in place of
  Strange Howl, designed like a werewolf with a lightning mechanic added.

The three sibling ladders are one good way to build a family, not the only one. The first cousin is the Clockwork
Golem (2026-12-17): the Golem's evidence with Odd Tracks swapped for the Gremlin's Sabotaged Machinery (since the
realignment: Glass Broken Outward for the Gremlin's Machinery Gone Wrong), the designer's
"fusion" idea (a donor monster's signature clue marks the borrowed mechanic). In code: `cousinOf: 'golem'`, no `family`.
The second is the Weeping Kappa (2026-12-17): the Kappa with La Llorona's Distant Weeping and her Into the River.

### P1: must hold

1. **Siblings have the family's evidence, exactly.** [D 2026-12-10] Only the Attack tiers tell them apart. A test
   checks it.
2. **A cousin differs by one Observation.** [D 2026-12-14; P: exactly one, and an Observation] Its Attack type, Lair
   and other two Observations are the family's. The new Observation is the strong clue: finding it names the cousin,
   and not finding it leaves the team guessing between relatives.
3. **Siblings sit on different Attack-tier rows.** [D 2026-12-10, a consequence] Siblings are only told apart by
   tiers. ★1-2 draw Sluggish, ★3 only Normal, ★4-5 Savage, ☠ Devastating. Two siblings on the same row (★1 and ★2, or
   ★4 and ★5) can't be told apart. Cousins can sit at any star, because their Observation tells them apart.
   *The ★3 blind spot (fixed 2026-12-14):* a ★3 sibling's all-Normal bag used to fit every row, so it couldn't be
   identified before midnight. Now the tiers are counted, not just seen (`attackTiers.js tiersFit`): 4 Normals name a
   ★3 between a ★1 and a ☠ sibling. Section 4 has the details.

### P2: should hold

4. **Relatives look and play alike.** [D 2026-12-14] Similar looks or mechanics. The usual way is shared weaknesses,
   body, traits and signature rules: all werewolves move at half speed indoors and leap through windows, and all
   redcaps survive a Piercing killing blow. [P] A cousin may trade one of these for its twist, but it should still read
   as the same kind of creature at a glance.
5. **The sibling ladder.** [D 2026-12-06, the three families]
   - **Entry (★):** a straight downgrade. Same mechanics with lower numbers (fewer dice, less health and toughness), the
     punishing parts removed, maybe a gentler behaviour (the Goblin's Skulk: "it knows it's fighting humans that can
     kill it"). Target: a D team wins about 75%.
   - **Original (★3-4):** the reference monster.
   - **Apex (☠):** "the original pushed to extremes". The same core, bigger numbers, **one new layer** (summoning, a
     court, Flush Out), and a passive that can be answered (Alpha's Hide: silver stops it; the Crown: starve it).
6. **The apex summons the family's entry rung.** [D 2026-12-06] The Prime summons Malformed Werewolves (at most 3) and
   the Red Monarch summons Goblins (at most 2), the Mother of Mares Night Foals (at most 2; 2026-12-17, a summon-only
   ★1 made for her, as the family had no ★1). Summons are capped, and the night is won only when every monster is
   dead. Pick which monster answers by testing.
7. **Each family has a raider at ★1, and ideally one at ★3-4.** [D 2026-12-10] Savage and Devastating Attacks summon
   the hunt's own family variant first. The Barghest Whelp was added for that. A summon-only minion (`summonOnly`) is
   never hunted, because it would share stars and evidence.
8. **Minions are a speed bump.** [D 2026-12-10 §6] A summoned member is a plain-kill raider card: no objective, no
   gimmick, no summons of its own. One log line a turn, no camera pans. A summon that hints at the family is accepted.

### P3: guidelines

9. **Base monsters first; families later.** [D 2026-12-14] Many more base monsters come before any new family member.
   Some monsters stay unique entities and never get a family. [P] When a base monster might grow a family one day, give
   it a common Observation that a cousin could swap out; don't build the relatives yet.
10. **Art reuse.** [D/L] Relatives may share the original's model (the Pack uses the Barghest's) or start as a
    procedural figure (`figure: 'code'`) until a Blender model is made. The tracker asks for animation sets reused
    across similar bodies.
11. **In code** [P]: `family` on a card means siblings today (`minions.js` matches summons on it, and a test requires
    identical evidence). The first cousin needs its own field (e.g. `cousinOf: 'werewolf'`), so that test and summon
    matching keep meaning siblings.

---

## 3. The whole roster

### P1: must hold

1. **The current goal: a base of simple monsters that challenge D to B teams.** [D, CLAUDE.md] That means ★ to ★★★
   with simple mechanics, and **new base monsters, not new family members** [D 2026-12-14]. Tougher variants, complex
   high-rank monsters and the "fight a known monster from midnight" mode come later.
2. **Every star tier has monsters, then variety within it.** [D, the tracker: "at least 4 per star tier"] The
   campaign depends on it: a team climbs the table as it wins (survivors and Obols scale with stars), so an empty tier
   is a hole in the progression. Current counts (cards' stars, placeholders: they predate the Movement and Defense
   rework of 2026-12-08):

   | Stars | Hunted monsters | Count |
   |---|---|---|
   | ★ | Malformed Werewolf, Barghest, Goblin, Shade, Lantern Man, Kappa, Duppy, Pontianak, Gremlin (2026-12-15), Kelpie (2026-12-16) | 10 |
   | ★★ | Mare, Dullahan, Preta, Ankou (2026-12-14), Jiangshi, Ghūl, Golem, Manananggal, Kuchisake-onna, La Llorona (2026-12-15), Erlking (2026-12-16), Gloam, Hidebehind (2026-12-27, not yet rated) | 13 |
   | ★★★ | Pack of Barghests, Hellhounds, Skinwalker, Banshee, Ushi-Oni, Redcap, Poltergeist, White Lady, Strigoi, Shadow People, Shambler, Aswang (2026-12-15), Pishtaco (2026-12-15), Sluagh (2026-12-15), Nachzehrer (2026-12-16), Gremlin Swarm (2026-12-16), Weeping Kappa (2026-12-17), Twin Shades (2026-12-27, not yet rated), Kage-onna (2026-12-27, not yet rated) | 19 |
   | ★★★★ | Werewolf, Wendigo, Lesser Rakshasa, Corrupted Yaksha (2026-12-15), Ahool, Night Hag (2026-12-16), Hungry Host, Death Coach, Clockwork Golem (2026-12-17), Snuffer (2026-12-27, not yet rated), Borrowed Shadow (2026-12-27, not yet rated) | 11 |
   | ★★★★★ | Adze, Umbra (2026-12-27, not yet rated) | 2 |
   | ☠ | Prime Werewolf, Red Monarch, Alpha Pack, Mother of Mares (2026-12-17), Long Dark (2026-12-27, not yet rated) | 5 |

   ★★ was the biggest gap: the Mare, the Dullahan and the Preta are the first (M, P and S); the Ankou (S, an
   objective, borderline ★★★) makes four, the tracker's minimum. ★ then had only one standalone base monster (the
   Shade; the rest are family entry rungs): the Lantern Man (M), the Kappa (P) and the Duppy (S) fill it (2026-12-15).
   Win conditions: ★ is now 6 Kills (the Duppy a hybrid, its counterplay fetched from sites) and 2 objectives
   (the Barghest's Escape, the Pontianak's nail); ★★ 4 Kills and 2 objectives (the Ankou's linchpins, the Jiangshi's
   talisman), the 2/3-1/3 mix of §3.5. The Pontianak and the Ghūl (2026-12-15) are Mental, the attack type ★★ had
   only one of (the Mare). The Golem, the Manananggal (★★, P, Kills) and the Kuchisake-onna (★★, M, a Kill; built ★,
   moved up so her answers matter) came after (2026-12-15), then La Llorona (★★, S, a Kill, the third ★★ Spiritual)
   and the Gremlin (★, P, a Kill and a raider, the first to go for the team's gear): ★ is 7 Kills and 2 objectives,
   ★★ 8 and 2. The Erlking (★★, M, an escort, 2026-12-16) makes ★★ 8 Kills and 3 objectives, the 2/3-1/3 mix, and is
   the first monster below ★★★★★ that has the team protect someone. The Nachzehrer (★★★, S, a Kill and a raider,
   2026-12-16) makes ★★★ 8 Kills and 7 objectives, its fourth Spiritual and its fourth raider (and the first ★3-4
   Spiritual raider since the Skinwalker); the first monster designed to the cost of a win (§1.3a) and the night's clock
   (§1.3b): no damage past Defense, a dodgeable bell, a penalty that lifts at dawn, no healing.
3. **Each tier has all three Attack types.** [D 2026-12-10 §5] Summons match the hunt's Attack type, so raider pools
   need Physical, Mental and Spiritual at ★1 and at ★3-4. ★1 has all three today (P Malformed Werewolf, Goblin,
   Kappa and Gremlin, M Whelp and Lantern Man, S Shade; the Duppy isn't a raider, its counterplay needs sites). The Ghūl (★★, M)
   is a raider too (2026-12-15), and the Golem (★★, P) another. ★3-4 raiders have P (Werewolf, Ushi-Oni, Redcap), M (Wendigo) and S (Skinwalker): one each of
   M and S.

### P2: should hold

4. **Every monster asks a different question.** [P, from how the roster plays] Hide from it (Barghests), fight it in
   the light (Shade), escort and defend (Adze), carry things across town (White Lady, Shadow People), race a clock
   (Shambler), find the answer first (Rakshasa, Strigoi). A new monster that a team beats the same way it beats an
   existing one adds a name, not a game.
5. **A mix of win conditions per tier: about 2/3 plain Kills, 1/3 pure objectives.** [D 2026-12-15] Kill, Escape,
   Disrupt a ritual, Collect and deliver, Destroy anchors, Survive, Defend. Plain Kills keep the raider pools and
   Incursions stocked; objective monsters keep hunts varied. Aim for about two plain Kills to every pure objective in
   each tier, with wiggle room in the middle for hybrids: monsters that can be beaten either way, or Kills whose
   counterplay sends the team to the sites (the Duppy's scatter, picked up at the Market and the Boutique).
6. **Elements share the work.** [L] Of the 23 cards, holy is a weakness of 14, salt of 8, fire and iron of 6 each,
   silver of 5, and Magic of 4. The play deck leans toward the monster's weakness, so a lopsided spread makes some cards dead weight.
   [P] Steer new monsters toward silver, Magic and fire, and keep holy only where the folklore demands it.
7. **Evidence stays a puzzle.** [D 2026-12-17, the evidence realignment] Each family uses one evidence set; each
   standalone monster and each cousin needs a unique one. The rules the 29 Observations keep: every one is a thing
   on the board, one picture for all its holders (a per-monster variant would name the monster); an ordinary thing
   with one wrong detail (the animation beat); true to each holder's own lore, and true to the night (the team
   searches in the evening before midnight, so a clue is what earlier nights left, or what is happening now). Every
   Observation and Lair is used by 3 to 7 sets (siblings count once, a cousin on its own), so most cards narrow the
   suspects to a handful without naming one: the common ones are the red herrings, the few at 3 the strong clues.
   Lairs set where the monster rises: spread them (each is used 3 to 7 times). `tests/evidence.test.js` checks it.
8. **Pools stay meaningful.** [L] Game settings has pools: flesh and blood (Corporeal), spirits and shadows (the rest),
   old-world folklore. A balanced roster gives each pool monsters at every tier.

### P3: guidelines

9. **Folklore first, originals welcome.** [L/D] Most of the roster is world folklore (Barghest, Ushi-Oni, Strigoi,
   Adze, Rakshasa); the Shambler and Shade are originals. A folklore monster follows its legend where play allows (§1.13). The tracker asks that names be free to use. Avoid recreating
   a monster from a specific existing game.
10. **Production cost scales with complexity.** [D, tracker] Each monster needs rules, a model, animations, cards and
    balance runs. Simple monsters with existing mechanics and familiar body types are cheap, and fit the current goal.

---

## 4. Decisions and open questions

**The designer's answers (2026-12-14), folded in above:**
1. Stars are rated on the current rules as placeholders; a full rebalance comes later (§1.2).
2. Target curve: the grade below the target under 50%, two or more above nearly always (§1.3).
3. Mechanics per tier as drafted (§1.12).
4. Families are broader than exact-evidence ladders: siblings and cousins (§2).
5. The ★3 blind spot must be fixed (§2.3; fix below).
6. Some monsters stay unique entities; not every monster becomes a family (§2.9).
7. Many more base monsters before more family members (§3.1, §2.9).
8. The tracker's star rule updated to the 75% rule.
9. The first priority is fun, engaging, varied gameplay (§1.1); the lore is followed where possible (§1.13).

**Built (2026-12-14): the ★3 blind-spot fix.** Narrowing today asks only *whether* a tier has been
seen, so Normal Attacks fit every row. Proposal: also count them. A row fits only if its bag holds at least as many of
each tier as the team has seen (`splitAttacks` for the game's Attack total; an Event's plain attack doesn't count, as
it isn't from the bag). With the default bags, 3 Normals rule out ★1, 4 rule out ☠, and 5 rule out ★2 and ★5, so a ★3
barghest or redcap (between a ★1 and a ☠ sibling) is named after 4 Normals. Expert bots draw 4.0 Attack Obols before midnight at D, 5.2 at B and 2.6 at S
(20 games each, Pack of Barghests and Redcap, 2026-12-14). No bag changes, so no balance change. The Casebook's
"Attacks seen" line shows the counts, and the Field Guide shows each star's bag, so players can do the same sum.

**Lessons from the Mare (2026-12-14):**
- *A grab that any ranged hit breaks never lands.* As pitched, any blow through its toughness threw the Mare off, so
  ranged teams broke every ride before it had a turn (100% wins at every grade). Freeing a teammate now needs someone
  beside them, which is the decision the mechanic is for. Check how fast the team can undo a mechanic before tuning
  its numbers.
- *Disrupt the rescue, not just the victim* [D]: Ridden Hard steers the rider away from the team and into the dark,
  so coming to their aid costs movement. Moving the victim is a lever that doesn't add damage.

**Lessons from the Dullahan (2026-12-14):**
- *Measure the counterplay, not just the monster.* The bots' spacing habit at first lost games. Comparing the same
  seeded games with and without it found an old Trample bug: a target on the monster's own space was never hit, so
  crowding it was a shield. Run the habit on and off before trusting either number.
- *A splash at half damage is a nudge, not a question.* Half of a die (1-3) is mostly blocked by Defense, so spacing
  won little (D 25-33% either way). The designer made it full damage. Then spacing nearly halved the splash hits, but
  Ride Down's Trample hit the spread-out team more and the wins came out even.
- *Two position punishers cancel out.* A monster that punishes both clumps (Lash) and lines (Trample) has no right
  formation, so the formation question disappears. Give a monster one positional threat, and make its other actions
  neutral about where the team stands.
- *Pairs of opposites make the evidence matter.* The Mare (stay together) and the Dullahan (spread out) want opposite
  formations at midnight, so naming the right one is worth something beyond the objective.

**Lessons from the Ankou (2026-12-14):**
- *Start from the legend.* The first pitch fit a story to a roster gap, and it showed. Listing what the folklore says,
  then turning each item into a rule, gave a stronger monster with fewer invented parts (§1.13).
- *An unkillable monster needs a clock that hurts.* With no health to whittle, the pressure is the Mark and the time
  it takes to pull the pins; as pitched, the pins came out in a round and every grade won.
- *Predictable stops make ambushes trivial.* A cart that stopped beside its target let the team wait there; stopping
  far from everyone else, and bolting after each pin, made reaching it the work.
- *Watch for counterplay that freezes a monster.* Shying the horses every turn from range held the cart out of reach
  all night: a stall nobody enjoys. A cooldown (steady horses) keeps the counter without the lock.
- *A die-roll gate flattens the curve.* Pulling a pin needs a 6 at any grade, so D to B sit within 30 points. If a
  monster's win rests on luck rather than stats, expect a flat curve.

**Lessons from the Preta (2026-12-14):**
- *A cost the team chooses to pay is a good question.* Feeding it (one Equipment card from beside it) is the whole
  counterplay: with bots that never feed it, C teams won 40%; feeding at Hunger 2, 78%. The tension holds because the
  card comes out of the kit that kills it.
- *Check the tool when numbers repeat.* Three monsters landing on exactly 73% at C was a miscount in balance.mjs (games
  lost in the night counted twice), not balance. Read the raw wins and games before trusting a rate.

**Lessons from the Lantern Man, the Kappa and the Duppy (2026-12-15):**
- *Switch the mechanic off and compare.* Every counterplay was measured with and without it on the same games: the
  Kappa's bow is worth 28 points at D, the Duppy's scatter 32, Drawn to the Light 12; the Lantern Man's Lie Low 1. A
  rule that moves nothing is a rule players learn for nothing: cut it.
- *A spill that never ends is a lock; one round's spill is a timing play.* Spilled until a face-6 refill, the Kappa
  lost its toughness for the rest of the fight. Spilled through its next turn, the bow has a moment (early in the round,
  before the blows), which is the decision.
- *At ★, toughness and threat matter, not health.* At 10 health, toughness 2 and 1 die, four D investigators killed the
  Lantern Man in two rounds whatever its mechanic. Toughness 4, 2 dice and die + 2 attacks gave its mechanic time to
  matter.
- *Not every Kill is a raider.* A monster whose counterplay needs sites (the Duppy's handfuls) can't raid Home Base or
  answer another hunt's summons fairly: leave `raider` off (§1.19).

**Lessons from the Golem, the Kuchisake-onna and the Manananggal (2026-12-15):**
- *A counterplay that strips all toughness decides the fight on its own.* The Golem's fall first left it no
  toughness: D teams won 100% at 20 health and 65% even at 40, because health never mattered once it fell. With the
  clay keeping half its toughness (4), health is a lever again (18 health: D 38%, C 83%). Leave the team work to do
  after the counterplay lands.
- *Speeding up a monster that comes to its counterplay makes it easier.* A faster Golem (Pursue 6/8) walked into the
  erasers sooner: D won 85%.
- *Toughness is a steep lever at ★.* The Kuchisake-onna at toughness 5 fell from 80% to 15% at D; 18 health with
  toughness 3 kept her blows hard and her ★ (D 78%; after the Interest rework, 16 health).
- *A counterplay needs a fight long enough to matter.* The Kuchisake-onna's Interest (each blow harder, 2 blows a
  turn) peaks at +3 because a ★ body dies within about six rounds of midnight: the answers move all-D wins by 0-10
  points. At ★★ numbers (24 health, toughness 4) they are worth 12-17; the designer moved her to ★★ for it.
- *Build-up, not discard (designer).* Weakness blows on the Manananggal's legs build up (three ruin them) rather than
  the first salt ending it; ruined legs cost her Rejoin and 2 toughness but don't win the night, which kept her ★★.

**Lessons from the Aswang (2026-12-15):**
- *A hidden-identity puzzle needs a clock that costs something and a clue that pays for waiting.* As first pitched,
  checking was nearly free and waiting cost only a Die on the tally, so the best play was to check them all at
  leisure (the designer's catch). Feeding (+4 health, +1 toughness a meal) is the clock; the meal, always the Stranger
  nearest it, is the clue. Looking them in the eye is worth 30 points at B (88% vs 58% never looking).
- *A rescue mechanic must not feed the roster.* Strangers are survivors with no character: a Live, never a recruit.
- *A reset rule on a 2-dice monster fires a third of its turns.* Back into the Crowd on every 6 restarted the hunt
  without end; once a night (then its 6 is a blow) kept the twist. Without it at all, B wins 95%.
- *publicState strips only what it is told to.* The hidden Stranger's id lived in state.mystery and leaked until
  publicState deleted it: a secret needs a test that the players' view doesn't hold it.

**Lessons from the Night Hag (2026-12-16):**
- *A burden that always lands on someone moves who suffers, not whether you win.* The Weight settles on whoever is in
  the dark, and with a fight on, someone always is: bots that run to the light cut Smothered turns by a third and
  Smothered deaths from 14 to 11 in 40 B games, but the Weight settled as often (236 vs 225) and wins didn't move.
- *A safe house no one needs is never besieged.* Hung in 39 of 40 games, the Hag Stone was clawed 13 times and cracked 3:
  only the heavily Weighted went inside, and she had others to hunt. It saves the Weighted; it doesn't change the fight.
- *What decides a ★★★★ Kill at B is its body.* 32 health and toughness 4: B 93%; toughness 5: 85%; 40 and 5: 65%.
- *To make a counter decide fights, tie it to the body.* "Only an old woman in the light" (toughness −2 on a lit space)
  made the light worth 15 points at B (80% vs 65%) where steering the Weight was worth none; toughness 6 then put her
  back at ★★★★, with light still worth 10 (65% vs 55%). Bots don't lure her: she follows them into the light herself.

**Lessons from the Nachzehrer (2026-12-16):**
- *A fight of about five monster turns never builds a track.* Chewing on 4-5, then on 3-5, gave 1-2 chews a game:
  the Shroud rarely reached 2. The mechanic only decides games when it's left to build (the coin off: C 20%, B 70%).
- *Walls, not distance, hide the Kin in a town.* Its sight at 6 or 12 played the same; the Kin was out of sight behind
  buildings far more often than out of range.
- *Starting a gain already built hands the team an automatic answer.* Rising fed (Shroud 2) made the coin a first-turn
  play: guarding, hiding and chewing then never happened (each switched off: no change). Rated on toughness instead.
- *A guard the monster's own move can sidestep needs to stand by the one it guards.* Standing anywhere on the line
  rarely held after the monster's first die moved it; beside the Kin, it holds. Bots still prefer hiding the Kin
  (3 hidden turns a game at C against fewer than 1 guarded).
- *A dodgeable area attack costs little either way:* the Bell with its turn's warning moved nothing (the bots' dodge on
  and off within noise), which is what §1.3a asks of it.

**Lessons from the Erlking (2026-12-16):**
- *A burden the team holds in its arms is undone in its arms.* As first built, at full Enchantment the Child let go
  beside the carrier and walked to him only at his next turn: the escort calmed them first every time (a Child taken in
  fewer than 1 game in 5, D 75%). A tighter cap or a costlier calm moved nothing. The Child running to him at once (and
  each Whisper reaching them, blocked or not) moved the threat to *before* the cap: calm early, or lose them. D 58%.
- *Defense that blocks the mechanic as well as the damage hides it.* With "through Defense" the Child's track barely
  moved against a carrier with dice in Defense; "only the child hears him" kept Defense for the carrier's health and gave
  the escort's calm a job every round.
- *An escort monster that hits only the carrier still kills the team,* one carrier at a time: about half the D losses
  were the whole team dead, each new carrier taking the blows.

**Lessons from the Kelpie (2026-12-16):**
- *A rescue clock counted in rounds is no clock with four rescuers.* "2 turns" counted as 2 rounds gave the team up
  to 8 investigator turns, several dice each, to roll one 4+: no one drowned in 40 D games. Counted as teammates'
  turns (designer's wording: "teammates on the shore have only 2 turns") it bites: about 1 in 4 dragged under drown.
- *A stick that waits a turn is shaken off before it matters.* Stuck at the end of its turn, the victim's own next
  turn freed them 3 times in 4 before any drag. It now gallops for the water at once (the rest of its roll).
- *An alternate win that's only fetch-and-roll ends the night early.* With no wait, the bridle won 36 of 40 D games
  within a few rounds of midnight. The standing rule (an objective holds from 3 rounds after it rises) and a tougher
  body (toughness 5) make it the team's counter: worth 27 points at D (90% vs 63% never bridling).
- *Saving lives isn't winning at ★.* Pulling free halves the deaths (0.8 vs 1.3 a game at D) but moves the win rate
  only 2 points: a ★ D team wins with a drowned investigator.

**Lessons from the Ahool (2026-12-16):**
- *A monster that is only hittable half the time still dies fast if it attacks half as often.* As pitched (30
  health, toughness 3) it died within 2-3 dives (B 80%): Down for a whole round, everyone reached it.
- *A payoff tied to common gear is a leak.* Grounding on any weakness hit (fire or iron, in most kits) came 2-4
  times a game, a free round Down each; fire only, about once a game, is worth 8-10 points to the team.
- *A rescue the team makes anyway doesn't move wins.* A Clutch is let go before the carry 3 times in 5 (C) and 5 in 6
  (B): striking it while it's Down is what everyone does. The drop still kills (14 deaths in 40 games at C), but
  turning the Clutch off moved nothing (C 48% vs 45%). Freed only by a teammate beside the victim (like the Mare's
  rider) it bites: C 40% vs 48% without the Clutch, B 70% vs 75%; carried off 1.0 times a game at C (was 0.8).
  The Quarry is the most isolated by definition, so a team spread out can't reach them in time.
- *Where you stand while it's aloft matters by keeping you outdoors.* The ambush (waiting 2-3 spaces from the Quarry)
  is worth 5 points at C and 10 at B, mostly by keeping the team out in the open: without it they duck indoors and
  draw the Roof Slam (3.9 a game against 2.1).

**Lessons from the Corrupted Yaksha (2026-12-15):**
- *A home bonus only matters if the fight happens at home.* The Yaksha pursues the investigators out of its grove: at
  B, 6.7 blows a game land on it outside and 0.8 inside. +2 toughness and healing in the grove (even +4 and 6) moved
  nothing; neither did cutting it back, though cutting did its job (in-grove blows 4.2 to 0.8, healing 6.9 to 2.9).
- *Territory pays through what grows on it.* Without its grove (cap 1) C wins 55% instead of 28%: the grove's worth
  is its attacks (Root Surge, rooting, stepping out of the trees) and the rough ground, not the Yaksha's home.
- *Clearing territory that grows back feeds it.* With severing and no home bonus, bots that cut won less (C 45% vs
  55%): under its cap the grove kept regrowing toward them (27 spaces a game), and the cutter stood where Root Surge
  lands. Stumps (cut ground never regrows) cut Root Surge hits to a quarter; a wound per space severed made a cut die
  worth about a blow. Cutting is now an even trade, a real choice, not a must (C 53% vs 50%, B 70% vs 75%).

**Lessons from the Sluagh (2026-12-15):**
- *+N damage means little when any blow that gets through is one injury.* The host's souls (+1 damage each) changed
  nothing (C 55% without, 53% with); raising its blows from die + 2 to 2 dice or die + 4 moved nothing either. What
  moves this game's monsters is how often a blow gets through and how long the fight lasts (health, toughness),
  not how hard a blow lands.
- *An area tied to the monster's own position whiffs.* The Westward Sweep crossed an empty row 3 times in 4: four
  investigators rarely share the monster's row. An attack that is a weaker blow is a gift: with the Sweep or Soul Pull
  replaced by The Flock it is harder (C 43%).
- *A shelter rule pays when it shields the ones the monster hunts.* Shutting the west side is worth 18 points at C
  (53% vs 35%), the one mechanic that changes results.
- *A refuge needs a clock.* Protecting the sheltered changed nothing while The Flock could still fly in; a shelter
  it could never reach stalled the fight (it found no one 13 times a game). Shutters that give way after 12 damage
  made sheltering pay (17-22 points at D and C) with no stall: a decision the team makes again and again.
- *Check the weakness against the starting kit.* Holy and iron are on many starter weapons (Swinging Censer, Cut
  Spike, Gravedigger's Shovel): as pitched (20 health, toughness 3) it was ★ (D 78%).

**Lessons from the Pishtaco (2026-12-15):**
- *A counter that sits across the map is only worth what the trip costs.* Render and its healing are most of the
  threat (C wins 83% with no Render, 73% with no healing, 38% as printed), but burning the tallow at its Lair barely
  moves the bots (B 88% vs 85% never burning; C 38% vs 38%), whoever goes and at 1, 2 or 3 jars, and with slower
  jars (heal 1). The burner's lost turns cost about what the burn saves. A counter that is meant to pay has to be
  cheap to reach, or pay more than it undoes. The designer's fix: each jar burnt scalds it for 2, through toughness.
  Burning is now worth 13 points at D (23% vs 10%) and 10 at C (48% vs 38%); still ★★★.

**Lessons from the Gremlin (2026-12-15):**
- *A rule triggered by a blow getting through needs blows that get through.* Built with die + 1 and 1-die blows, it
  jammed about once a game and lost 100% at every grade. Gnaw at die + 2, Into the Works at 2 dice and toughness 4
  made it a ★ (all D 83%).
- *Gear as the target makes Engineering a combat stat, until the chase costs more than the gear.* At toughness 4
  with one item and a 6-space bolt, never fixing or fetching cost all-D teams 18 points (83% → 65%). With two items
  and an 8-space bolt (the designer's harsher version) it costs nothing measurable (78% vs 83%): running 8 spaces
  after your gear is a turn not spent hitting it.

**Lessons from the Gremlin Swarm (2026-12-16):**
- *Three bodies multiply the blows, not the health.* Three full Gremlins played as ★★★★ (B 50%); 10 health and
  toughness 2 each still left B at 70%. Gnaw at a die instead of die + 2 brought it to ★★★ (B 78%, C 43% over 40).
- *A rule the bots undo anyway measures as nothing.* Jams held until the last one falls (vs. unjammed on each death)
  moved nothing at C or B (43 / 78 on, 45 / 78 off): the bots fix jams as they come. Kept for the fiction (one swarm).

**Lessons from the Clockwork Golem (2026-12-17):**
- *Health is no lever on a monster whose counter strips its toughness.* 18 to 32 health moved B from 70% to 50% at
  most, and A not at all; a third action die (badge 3) made it ★★★★ (B 45%, A 93% over 40).
- *A borrowed mechanic the bots undo shrinks.* Sabotage jammed 58 items in 10 traced B games, but the bots fixed 22 and
  struck with the rest: switched off, B 53% (vs 45%), A 95% (vs 93%). For people, who weigh a jammed weapon, it may
  count for more.

**Lessons from the Mother of Mares (2026-12-17):**
- *A rule that needs the team to slip up is rare against expert bots.* Ride takes someone alone; the bots keep
  together, so she rode 4 times in 10 S games, and Deep Sleep (her passive) measured as nothing (off: S 68 vs 65).
  Widening "alone" to 4 spaces didn't raise the rides. Her ☠ came from 48 health and toughness 7. People, who split up
  to search, will meet the ride far more often.
- *A ride that replaces the turn is a gift at high grades.* Making her ride more (a straggler, 2026-12-17 trial) made
  her easier: four dice traded for one Nightmare, and S teams carry iron to throw her off. An apex's signature should
  add to her turn, not stand in for it.
- *Pair a rule that punishes splitting with one that punishes bunching.* Stampede (a Trample of 2 dice, 10 spaces, on
  her 1-2) ran over two or three at once in 11 of 26 charges and made wins bloodier (S 3.7 tiers a win vs 2.8). The
  bots don't spread out against it, so the dilemma is for people.
- *A summon's fallback should be a fallback.* Brood's "If it can’t: Pursue" walked her even when a foal answered; fixed
  in planMovement.

**Lessons from the Weeping Kappa (2026-12-17):**
- *A fusion's new rule should feed on the borrowed one.* Overflowing (a 3-die Dish in floodwater) only fires where Into
  the River has flooded the ground: 28% of Dishes in traced B games. It is worth 5-10 points (off: C 50 / B 100 vs 45 /
  90), more than the Swarm's or the Host's rules, because the bots can't undo floodwater.
- *Action dice again, not body.* 28 health or toughness 7 left C at 65-70%; a third action die made it ★★★ (C 45%).

**Lessons from the Death Coach (2026-12-17):**
- *Two different bodies beat three of the same.* A Coach (main health, Trample) and a Driver (Lash) landed on ★★★★ as
  built (B 25%, A 83% over 40), with no tuning. The rule that ties them together pays: Driven off, B 38%, A 88%.
- *A body whose death feeds the other is a target the team chooses.* Killing the 10-health Driver lands 10 on the
  30-health Coach through its toughness; the Driver comes back, so it's a repeated choice, not a one-off.

**Lessons from the Hungry Host (2026-12-17):**
- *A pack again multiplied the blows:* three full Pretas played ★★★★★ (A 65%); toughness 3 moved nothing, 12 health
  each made it ★★★★ (A 83%, B 15% over 40).
- *Sharing a counter between bodies cuts both ways and nets out.* One Hunger (one offering feeds all, but all bite at
  it) vs. three separate Hungers: B 15 / 18, A 83 / 78, noise. Feeding itself is worth about 10 points at A (73% never
  feeding). A shared rule needs a bias to matter: shared growth that is faster, or an offering that isn't shared.
- *No ★1 family raider, no family summon.* Savage Attacks draw from the ★1 raiders; the Preta is ★2, so the Host's
  Savage Attack raises a Shade (the Spiritual ★1), not a Preta (§2.7).

**Lessons from La Llorona (2026-12-15):**
- *A rule that always finds someone isn't a positioning puzzle, it's a who-takes-it choice.* Someone is always the
  farthest, so the Cry always lands: the decision is who stands at the back (a Faith-strong investigator with Defense
  slotted soaks it). The Cry is most of her threat (off: all D 48% → 65%).
- *Displacement the bots simply walk back from moves little.* Swept Downstream with its floods: all D 48%; without the
  sweep 50%, without the floods 53% (40 games, within noise). It's flavour and tempo for people; a bigger lever
  (`sweep.n` 6, `rounds` 3) is there if it should bite.

**Lessons from the Pontianak, the Jiangshi and the Ghūl (2026-12-15):**
- *A facing rule meets the map's walls.* "Directly behind her" stalemated: with her back to a wall she faced the
  decoy all night (SS teams lost a third of their nights). Behind became any of the three spaces at her back, and the
  bots learned to draw her out to open ground. Test a positional rule on the real map, not just the open test grid.
- *A rule can save lives without moving wins.* The Jiangshi's Breath (it finds only those who moved) cut deaths at D
  from 1.7 to 1.2 a game but wins hardly moved (78% against 80%). It stays: it makes the talisman a stealth play, which
  is the legend. Measure deaths too, not only wins.
- *Speed bonuses overshoot exact spaces.* An SS carrier ran past the nail's space; a run now stops on the seal space
  for whoever holds the seal.
- *A punishing rule must not be triggerable by one player against the rest.* The Ghūl's legend heals on the second
  blow; the designer cut the healing (a griefer could undo the team's work). One blow a round does damage, the rest do
  nothing: still the decision, no sabotage.

