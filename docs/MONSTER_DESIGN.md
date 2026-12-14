# Monster Design Principles

Draft 1 (2026-12-14), for the designer to dial in. This is the brief Claude designs new monsters and variants against.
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

## 1. Individual monsters

### P1: must hold

1. **It is rated by the star rule, and designed to a target star.** [D 2026-12-06] Its stars are the lowest team grade
   that wins **75%** at 4 players (expert bots, `TEAM_GRADE`, no TOC, 10 games a grade, D to SS): ★ D, ★★ C, ★★★ B,
   ★★★★ A, ★★★★★ S, ☠ SS. A design starts with its target star, and it isn't finished until the protocol puts it there.
2. **Its win curve climbs with team grade.** [L: Barghest packs, Alpha Pack, 2026-12-06] Every grade above the target
   should win at least as often as the target grade, and every grade below it clearly less often. If the danger can't be
   answered by anything that improves with grade (damage against toughness, Defense against damage, Speed against reach,
   Faith, Sleuthing), the curve goes flat and the monster can't be rated: the Alpha Pack's gaze injured everyone whatever
   their grade, and every lever moved all the grades together. When you add a threat, name the stat that answers it.
3. **Balanced at 4 players first.** [D, PLAYTEST.md] If it's too soft for a full table, give it a "With 4 investigators"
   rule (`fourPlayers`: more dice, health, swarm dice) rather than changing its printed numbers, so solo to 3 players
   still play as printed. *Plain health rarely helps: a team of four burns through it. More threat does.*
4. **Cooperative: nothing about it is private.** [D] Once the team learns something, everyone knows it. A monster can
   hide things from the whole team (the Rakshasa's weaknesses until the Library, its clones), but never from just one
   player.
5. **The fight happens at night.** [D/L: Barghest, Banshee, 2026-11] An objective only finishes the monster 3 rounds
   after it rises (`FINISH_AFTER`). Knowing early buys preparation, never a way to skip the fight. Any new win condition
   (escape, ritual, delivery) has to respect this.
6. **It fits the mystery.** [D] Evidence is 3 Observations, a Lair and an Attack type. Outside a family, its set must
   differ from every other monster's. Sharing two Observations is fine if the Attack type and Lair still tell it apart
   (the Shade and the Shadow People, 2026-12-09). New evidence needs paint in `render/discoveries.js`.
7. **It works on every map and on random layouts.** [D] The player edition always uses random marker layouts. An
   objective needs sites the maps can host (`core/sites.js`); a plain Kill works anywhere.
8. **The expert bots can play its intended counterplay before it's rated.** [L: Shade, Pack of Barghests, Red Monarch]
   A rating measures the bots. If they don't use the answer (standing in light against the Shade, hiding from the
   gaze, starving the Red Monarch's crown), the rating is wrong. Teach the bot (`bot.js`), or record that it doesn't know.
9. **Ask before guessing.** [D, CLAUDE.md] If a spec is ambiguous, ask numbered questions. Record the answers in the
   code comments of the monster's rules file.

### P2: should hold

10. **Threats can be read and answered.** [L] Declared actions, the route preview and the danger rings let the team see
    what's coming. A good mechanic gives them a move to make: step into light, hide out of line of sight, salt a doorway,
    break a clone. An attack nothing can answer decides the game on its own: the Prime's Savage Pursuit reaches 12
    spaces and "can't be run from" (25 of 52 deaths), and Death Gaze lands as a full injury whatever its size.
    Unavoidable damage belongs on the ☠ tier, if anywhere.
11. **Low tiers are simple.** [D 2026-12-09 and the current goal] ★ to ★★★ monsters have **one or two signature
    mechanics**, on top of the standard verbs. The Shade has "two mechanics, both about light", and the Goblin's Skulk is
    one behaviour. Complexity goes up with the stars.
12. **Mechanics have a theme.** [P, from the Shade, Goblin and Red Monarch] Each mechanic should express one idea that
    the folklore and the name already suggest (a redcap dies when its cap dries, so the Red Monarch's crown must drink).
    A player who knows the legend should be able to guess the answer.
13. **Use the shared vocabulary first.** [L] Abilities are written in the verbs the monster turn already plays:
    Pursue, Attack, Area Attack, Retreat, Heal, Teleport, Outflank, Exhaust, Pin, Seize, Drag, Lure, Consume, Trap,
    Trample, LoS Attack, Target, Block, Summon, Global Attack. A new verb is fine when it earns its keep. Build it to be
    reused (the Shambler's Encumbered is "a status other monsters can use too").
14. **Traits and body carry rules, so pick them on purpose.** [L] The body (Corporeal, Semi-Corporeal, Incorporeal)
    decides doors, walls, floodwater and traps. Traits also hook into equipment and events: Intelligent avoids traps;
    a Beast is hit by Bright Moon; a Demon by Summoning Circle and Saint Michael's Lance; a Fae by the Rusty Bear Trap for
    2 turns. A trait the cards ignore is just flavour; one they use is free interaction.
15. **The weakness track can't break the monster.** [L: Malformed Werewolf] Its steps (usually 1-2, 3-4 and 6+ hits)
    should weaken the monster in ways that still leave it a functioning monster: a 1-die monster can't lose a die. The
    last step usually disables its signature ability. At low tiers the track shouldn't punish the team: the Goblin's
    track gives no extra dice, the Redcap's does.
16. **Weaknesses and immunities make elements matter.** [D/L] The play deck weights the monster's weakness elements
    1.5×, and Care Packages always hold one, so a weakness is always reachable. Immunities set the problem the team has
    to solve (the Barghest is immune to four elements, so it can only be escaped). Immune to everything but the
    objective is for objective monsters only.

### P3: guidelines

17. **The usual ability layout.** [L] Action dice = the badge. Faces 1-3: the main move, usually Pursue and Attack.
    Faces 4-5: the signature or area threat. Face 6: the rare one, an escape, heal or big move. A Persistent ability
    covers rules that happen every turn. Break the layout when the idea needs it (the Shambler has no dice at all).
18. **Raider-ready if it can be.** [D 2026-12-09] A monster with health and a plain Kill can raid (Incursions) and be
    summoned (Attack tiers). Tag it `raider: true` unless its rules need sites.
19. **Levers to tune by** (what has moved win rates). [L]
    - **Toughness** is the sharpest lever against low grades. Goblin at D: toughness 2 won 98%, 3 won 75%, 4 won 53%.
    - **Action dice** set how much it threatens per turn (the Rakshasa went from 3 dice to 2).
    - **Reach and speed** decide who can run (Pursue range; the Shambler's growth).
    - **Timing:** when the objective or way out opens.
    - **Summon caps** and which monster answers a summon (Prime: a Werewolf 53%, a Malformed Werewolf 78%).
    - Health matters least.

    Test each lever with `CARD=` before you change the card.

---

## 2. Monster families

A family is a monster at several difficulty levels: the werewolves, barghests and redcaps today
(designer, 2026-12-06 and 2026-12-10, `ATTACK_TIERS_SPEC.md` §4).

### P1: must hold

1. **Every member of a family has the original's evidence, exactly.** [D 2026-12-10] Only the Attack tiers (Sluggish,
   Normal, Savage, Devastating, set by stars) tell the members apart. A test checks it.
2. **Members share the family's identity.** [L, all three families; P as a rule] Same weaknesses, same body and traits,
   same signature rules (all werewolves move at half speed indoors and leap through windows; all redcaps survive a
   Piercing killing blow). A player who has beaten one member has learned something about the others.
3. **Members sit at different Attack-tier rows.** [D 2026-12-10, a consequence] Members are only told apart by tiers,
   so put them on rows with different bags. ★1-2 draw Sluggish, ★3 draws only Normal, ★4-5 draw Savage, ☠ draws
   Devastating. Two members on the same row (★1 and ★2, or ★4 and ★5) can't be told apart by Attack Obols. **A ★3 member
   can never be identified before midnight** (an all-Normal bag fits every row): the Pack of Barghests never is.

### P2: should hold

4. **The rungs.** [D 2026-12-06, the three families]
   - **Entry (★):** a straight downgrade. Same mechanics with lower numbers (fewer dice, less health and toughness), the
     punishing parts removed, maybe a gentler behaviour (the Goblin's Skulk: "it knows it's fighting humans that can
     kill it"). Target: a D team wins about 75%.
   - **Original (★3-4):** the reference monster.
   - **Apex (☠):** "the original pushed to extremes". The same core, bigger numbers, **one new layer** (summoning, a
     court, Flush Out), and a passive that can be answered (Alpha's Hide: silver stops it; the Crown: starve it).
5. **The apex summons the family's entry rung.** [D 2026-12-06] The Prime summons Malformed Werewolves (at most 3) and
   the Red Monarch summons Goblins (at most 2). Summons are capped, and the night is won only when every monster is
   dead. Pick which monster answers by testing.
6. **Each family has a raider at ★1, and ideally one at ★3-4.** [D 2026-12-10] Savage and Devastating Attacks summon
   the hunt's own family variant first. The Barghest Whelp was added for that. A summon-only minion (`summonOnly`) is
   never hunted, because it would share stars and evidence.
7. **Minions are a speed bump.** [D 2026-12-10 §6] A summoned member is a plain-kill raider card: no objective, no
   gimmick, no summons of its own. One log line a turn, no camera pans. A summon that hints at the family is accepted.

### P3: guidelines

8. **Art reuse.** [D/L] Variants may share the original's model (the Pack uses the Barghest's) or start as a procedural
   figure (`figure: 'code'`) until a Blender model is made. The tracker asks for animation sets reused across similar
   bodies.
9. **Fill rungs where the family has gaps** [P]. Werewolf: ★1, ★4, ☠. Barghest: ★1, ★3, ☠. Redcap: ★1, ★3, ☠. Point 3
   limits where a new member can go: a ★2 next to a ★1 can't be told apart from it.

---

## 3. The whole roster

### P1: must hold

1. **The current goal: a base of simple monsters that challenge D to B teams.** [D, CLAUDE.md] That means ★ to ★★★
   with simple mechanics. Tougher variants, complex high-rank monsters and the "fight a known monster from midnight"
   mode come later.
2. **Every star tier has monsters, then variety within it.** [D, the tracker: "at least 4 per star tier"] The
   campaign depends on it: a team climbs the table as it wins (survivors and Obols scale with stars), so an empty tier
   is a hole in the progression. Current counts (cards' stars; **stale since the Movement and Defense rework of
   2026-12-08**):

   | Stars | Hunted monsters | Count |
   |---|---|---|
   | ★ | Malformed Werewolf, Barghest, Goblin, Shade | 4 |
   | ★★ | none | **0** |
   | ★★★ | Pack of Barghests, Hellhounds, Skinwalker, Banshee, Ushi-Oni, Redcap, Poltergeist, White Lady, Strigoi, Shadow People, Shambler | 11 |
   | ★★★★ | Werewolf, Wendigo, Lesser Rakshasa | 3 |
   | ★★★★★ | Adze | 1 |
   | ☠ | Prime Werewolf, Red Monarch, Alpha Pack | 3 |

   ★★ is the biggest gap, and the one that fits the current goal.
3. **Each tier has all three Attack types.** [D 2026-12-10 §5] Summons match the hunt's Attack type, so raider pools
   need Physical, Mental and Spiritual at ★1 and at ★3-4. ★1 has all three today (P Malformed Werewolf and Goblin,
   M Whelp, S Shade). ★3-4 raiders have P (Werewolf, Ushi-Oni, Redcap), M (Wendigo) and S (Skinwalker): one each of
   M and S.

### P2: should hold

4. **Every monster asks a different question.** [P, from how the roster plays] Hide from it (Barghests), fight it in
   the light (Shade), escort and defend (Adze), carry things across town (White Lady, Shadow People), race a clock
   (Shambler), find the answer first (Rakshasa, Strigoi). A new monster that a team beats the same way it beats an
   existing one adds a name, not a game.
5. **A mix of win conditions per tier.** [L] Kill, Escape, Disrupt a ritual, Collect and deliver, Destroy anchors,
   Survive, Defend. Plain Kills keep the raider pools and Incursions stocked; objective monsters keep hunts varied.
   [P] Aim for about half plain Kills at ★ to ★★, and more objectives higher up.
6. **Elements share the work.** [L] Of the 23 cards, holy is a weakness of 14, salt of 8, fire and iron of 6 each,
   silver of 5, and Magic of 4. The play deck leans toward the monster's weakness, so a lopsided spread makes some cards dead weight.
   [P] Steer new monsters toward silver, Magic and fire, and keep holy only where the folklore demands it.
7. **Evidence stays a puzzle.** [L] Each new family uses one evidence set; each standalone monster needs a unique one.
   Reuse common Observations (Cold Spot, Strange Howl, Feeling of Being Watched) so no single card gives a monster away,
   and keep a few rare ones as strong clues. Lairs set where the monster rises: spread them. Counting only standalone monsters and one per family, Uncovered
   Grave already has four (Banshee, White Lady, Strigoi, Shade) and Transformation Site three (werewolves, Skinwalker,
   Adze); the other six lairs have one or two each.
8. **Pools stay meaningful.** [L] Game settings has pools: flesh and blood (Corporeal), spirits and shadows (the rest),
   old-world folklore. A balanced roster gives each pool monsters at every tier.

### P3: guidelines

9. **Folklore first, originals welcome.** [L/D] Most of the roster is world folklore (Barghest, Ushi-Oni, Strigoi,
   Adze, Rakshasa); the Shambler and Shade are originals. The tracker asks that names be free to use. Avoid recreating
   a monster from a specific existing game.
10. **Production cost scales with complexity.** [D, tracker] Each monster needs rules, a model, animations, cards and
    balance runs. Simple monsters on existing bodies are cheap, and fit the current goal; a new body plan should pay
    for itself with a family.

---

## 4. Open questions for the designer

1. **The baseline.** `docs/BALANCE.md` is stale since the Movement and Defense rework, and you asked to hold the
   rebalance. Should new monsters be rated on the current rules anyway (their stars then come from a fresh run), or
   wait for the rebalance?
2. **How steep should the curve be?** The rule fixes only where 75% falls. Should a ★★ monster also *beat* D teams
   (say under 50% at D), and should grades well above the target win nearly always? A target shape would make
   "too easy" and "too hard" measurable.
3. **How many mechanics per tier?** Draft: ★ 1, ★★ 1-2, ★★★ 2, ★★★★+ 2-3 plus one passive, ☠ one new layer on top.
4. **Is family identity a rule?** Shared weaknesses and signature rules hold in all three families, but were never
   stated (§2.2).
5. **The ★3 identification blind spot** (§2.3). Is it acceptable that a ★3 family member can't be identified before
   midnight, or should the ★3 bag hold one Savage (or one Sluggish)?
6. **Should every monster become a family eventually,** or should standalone monsters stay the norm?
7. **Priorities for the next monsters:** fill ★★ first? New families, or new rungs on the three existing ones?
8. **The tracker's star rule is the old one** (80% / 60%). Update it to the 75% rule?
