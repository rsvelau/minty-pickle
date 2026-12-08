# Quirks

Semi-permanent afflictions on one investigator that change how that character has to play (designer, 2026-12-04).
Mostly drawbacks, some with a niche use a creative player can find.

## The system (`src/game/cards/quirks.js`, rules in `src/game/quirkRules.js`)

- **Survivors** come with quirks when first found or earned: 35% exactly one, 10% exactly two, 5% exactly three,
  50% none (designer: exclusive bands). Dealt from the survivor's own seed, never the death-only quirks. A quirky
  survivor is dealt more grade points to make up the Power their quirks take, so they still land on the hunt's
  rating (except at the very top, SS, where grades run out).
- **Death**: every time a character dies and is brought back, by any means, they gain one quirk (designer: brought
  back twice, two quirks):
  - the Alchemy **Resurrect** recipe during a game: logged, on at once, and carried home at the end (an abandoned
    game's quirks don't stand, like its deaths);
  - a paid **revival** between games.
- **At most 3.** At the cap no more are gained; a new quirk never pushes an old one off. No duplicates;
  Claustrophobic and Agoraphobic exclude each other.
- **Power**: each quirk changes the Power score by what it does to a team's chances, calibrated from play (below):
  from −4 (Gambler) to +2 (Numb, Loner, Light Traveller). The harmful ones lower the rating, so Luck and revival
  cost too; the helpful ones raise it, in proportion (designer: "the positive quirks should have proportionate
  weighting inverse to the negative").
- **Curing** (later, designer): the Home Base's therapy station will slowly heal quirks; maybe a very rare Event.
- **Online play** (later): the server's results don't carry quirks home yet.
- Character stats off: no one has quirks.
- Shown on the character mat (name, Power cost, text, the upside in italics). Playtests: `QUIRKS=jumpy,numb`
  (and `QUIRK_SEATS=n`) gives the seated investigators quirks.

## The 31 quirks

Power: what the quirk does to the Power score (calibrated, see below). *Death*: only from coming back from the dead.

Rules as of the Movement and Defense rework (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md). Power scores are from before it.

| Quirk | Power | Rule |
|---|---|---|
| Restless | 0 | You can't Stay put: end a turn without having moved, and you move 1 space anyway. |
| Heavy-Footed | −3 | Your Speed counts one grade lower. |
| Claustrophobic | −1 | End your turn indoors: −2 Defense until your next turn. |
| Agoraphobic | −1 | End your turn outdoors: −2 Defense until your next turn. |
| Sleepwalker | 0 | At the end of every round you drift 1 space to the darkest space next to you, if it is darker. |
| Creature of Habit | −1 | End your turn on a space you have ended on before this game: −2 Defense until your next turn. |
| Jinxed | 0 | Your Luck only nudges dice down. |
| Hot-Headed | 0 | Each of your Defense dice counts at most 4; your Fighting skills deal +1 damage. |
| Impatient | 0 | Rolling a white die rolls every white die in your reserve. |
| Night Owl | −2 | Before midnight you roll one black die fewer; from midnight, one more. |
| Gambler | −4 | Each turn your highest black die is rerolled, and you keep the new roll. |
| Glass Jaw | −1 | The first Physical hit that gets through each game gives you two tiers. |
| Old Wound (death) | −1 | For your first 5 turns each game, your Speed counts one grade lower. |
| Death Wish (death) | 0 | You start every game Doomed; at Death's Door you roll two dice, not one. |
| Jumpy | +1 | When the monster ends a move within Mid range of you, you step 1 space away from it at once. |
| Numb | +2 | The first tier of an injury (Sprained, Paranoid, Doomed) does nothing to you; Alchemy heals cost one Obol more. |
| Bleeder | −1 | At midnight and every 4 rounds after, a Physical injury of yours worsens by a tier. |
| Lightning Rod | 0 | When the monster could go for you or another investigator just as near, it goes for you. |
| Thin-Skinned | −1 | Area and Global attacks deal you 1 more damage. |
| Butterfingers | −1 | When a hit gets through, you drop an Obol at random on your space; whoever ends a turn there picks it up. |
| Hoarder | −2 | You can't spend the last Obol of a colour you hold, or hand Obols over. |
| Compulsive | 0 | You investigate every unused Investigation space you stop on. |
| Clumsy | −1 | The first time each game you use an Equipment skill, roll a die: on a 1 the card is lost after use. |
| Light Traveller | +2 | Carrying 3+ Equipment cards, Speed a grade lower; carrying 1 or none, a grade higher. |
| Sentimental | −1 | The first Equipment card you get each game can't be handed over or discarded. |
| Non-Confrontational | −3 | Your skills deal 2 less damage (at least 1); your healing and defense skills are 1 stronger. |
| Dropout | −1 | Your Engineering counts as E, and you can't build Blueprints. |
| Loner | +2 | End your turn with a teammate on your space: −2 Defense until your next turn; start it with no one within Mid range: move 1 further. |
| Bad Influence | −1 | Your Terrified (Mental tier 2) reaches teammates at any range, not just Mid. |
| Night Eyes | 0 | In the dark, each of your Defense dice counts 1 higher (6 at most); lit, no change. |
| Grave Chill (death) | 0 | Spiritual injuries can't be healed on you; Spiritual attacks deal you 1 less damage. |

### Changed from the pitch, to work without new choices (bots and players)
- **Creature of Habit**: was "must end on a new space if one is in reach"; now a lost Defense die when you don't.
- **Gambler**: was "reroll your lowest die" (a net gain); now the highest, a net loss with the odd lucky break.
- **Light Traveller**: was "carry at most 2 cards"; the game has no hand limit to enforce, so now Speed by load.
- **Restless**: the extra space is moved like any move (the player picks the way at a fork).
- **Dropout**: Engineering counts as E everywhere (not only on doors), and no Blueprints.
- **Old Wound** (designer, after playtests): was "start every game Sprained" (0 wins in 45 with the whole team carrying it); now Speed a grade lower for the first 5 turns.
- **Clumsy**: "the card is lost after use" (it leaves the game, as a broken card does).

## Calibrated Power (2026-12-04)
Each quirk on all four investigators against the same team without it, 150 games a cell (10 per monster, every
monster), expert bots, the quirks costing no Power while measured (`QUIRK_FREE=1`, so no Luck feedback):
`JSON_OUT=free.json node tools/quirkImpact.mjs 10 D,C,B,A`. Lightning Rod and Compulsive need teammates without
them: one seat, 300 games a cell, counted ×4 (`QUIRK_SEATS=1 ... 20 D,C,B lightning-rod,compulsive`). Then
`node tools/quirkPower.mjs free.json seat1.json`: the win-rate change at D, C and B (A and up win nearly always),
over what one Power point is worth there (a grade up less a grade down, over 16 points). Baselines: D 30%, C 57%,
B 87%, A 95%.

A change within one standard error of nothing is noise at this many games (or a rule the bots never feel): then a
pure drawback costs 1 and a quirk with an upside 0. Columns D-B: win-rate change in points; Points: the change in
Power points (negative hurts).

| Quirk | D | C | B | Points (± s.e.) | Power |
|---|---|---|---|---|---|
| Gambler | -13 | -21 | -6 | -4.3 ± 0.9 | −4 |
| Non-Confrontational | -5 | -15 | -8 | -3.0 ± 0.9 | −3 |
| Heavy-Footed | -6 | -11 | -7 | -2.7 ± 0.9 | −3 |
| Night Owl | -4 | -13 | -4 | -2.2 ± 0.9 | −2 |
| Hoarder | -1 | -12 | -7 | -2.1 ± 1.0 | −2 |
| Glass Jaw | -1 | -7 | -3 | -1.1 ± 0.9 | −1 |
| Butterfingers | -5 | -2 | -3 | -1.0 ± 0.9 | −1 |
| Creature of Habit | -3 | -3 | -2 | -0.9 ± 0.9 | −1 (noise) |
| Agoraphobic | -3 | -3 | -1 | -0.7 ± 0.9 | −1 (noise) |
| Death Wish | +1 | -2 | -5 | -0.7 ± 1.0 | 0 (noise) |
| Sleepwalker | +1 | -1 | -4 | -0.4 ± 1.0 | 0 (noise) |
| Bleeder | -1 | -2 | -1 | -0.4 ± 0.9 | −1 (noise) |
| Clumsy | +1 | +0 | -5 | -0.4 ± 1.0 | −1 (noise) |
| Claustrophobic | +0 | -1 | -1 | -0.3 ± 0.9 | −1 (noise) |
| Dropout | +0 | +1 | -2 | -0.1 ± 0.9 | −1 (noise) |
| Grave Chill | +0 | -1 | +1 | -0.1 ± 0.9 | 0 (noise) |
| Bad Influence | +1 | -1 | +0 | -0.1 ± 0.9 | −1 (noise) |
| Thin-Skinned | +1 | -1 | +0 | -0.0 ± 0.9 | −1 (noise) |
| Lightning Rod (1 seat ×4) | +0 | +0 | +0 | 0.0 ± 2.7 | 0 (noise) |
| Compulsive (1 seat ×4) | +0 | +0 | +0 | 0.0 ± 2.7 | 0 (noise) |
| Old Wound | +5 | -2 | -2 | 0.1 ± 1.0 | −1 (noise) |
| Jinxed | +1 | +1 | +0 | 0.2 ± 0.9 | 0 (noise) |
| Hot-Headed | +4 | +1 | -2 | 0.3 ± 0.9 | 0 (noise) |
| Night Eyes | +2 | +5 | -5 | 0.3 ± 1.0 | 0 (noise) |
| Restless | +1 | +4 | +0 | 0.6 ± 0.9 | 0 (noise) |
| Sentimental | +3 | +2 | +1 | 0.6 ± 0.9 | −1 (noise) |
| Impatient | +6 | +2 | -2 | 0.6 ± 1.0 | 0 (noise) |
| Jumpy | +7 | +4 | -1 | 1.1 ± 0.9 | +1 |
| Loner | +11 | +3 | -1 | 1.5 ± 1.0 | +2 |
| Light Traveller | +11 | +7 | +0 | 1.9 ± 0.9 | +2 |
| Numb | +13 | +8 | -1 | 2.2 ± 0.9 | +2 |

Caveats: the bots play every quirk the same way and don't hunt for the upsides (a creative player may get more out
of Hot-Headed, Lightning Rod, Butterfingers, Night Eyes). Lightning Rod and Compulsive changed nothing at all: the
bots already investigate every space they stop on, and the monster's targets rarely tie.
