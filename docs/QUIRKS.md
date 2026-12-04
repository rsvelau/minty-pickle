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
  - the Obolcraft **Resurrect** recipe during a game: logged, on at once, and carried home at the end (an abandoned
    game's quirks don't stand, like its deaths);
  - a paid **revival** between games.
- **At most 3.** At the cap no more are gained; a new quirk never pushes an old one off. No duplicates;
  Claustrophobic and Agoraphobic exclude each other.
- **Power**: each quirk lowers the Power score: 3 for a pure drawback, 2 for one with an upside (designer: "a fair
  amount, pure negatives more"). That lowers the rating, so Luck and revival cost too.
- **Curing** (later, designer): the Home Base's therapy station will slowly heal quirks; maybe a very rare Event.
- **Online play** (later): the server's results don't carry quirks home yet.
- Character stats off: no one has quirks.
- Shown on the character mat (name, Power cost, text, the upside in italics). Playtests: `QUIRKS=jumpy,numb`
  (and `QUIRK_SEATS=n`) gives the seated investigators quirks.

## The 31 quirks

Power: **3** pure drawback, **2** with an upside. *Death*: only from coming back from the dead.

| Quirk | Power | Rule |
|---|---|---|
| Restless | 2 | You can't Stay put: end a turn without having moved, and you move 1 space anyway. |
| Heavy-Footed | 3 | Your Speed counts one grade lower. |
| Claustrophobic | 3 | End your turn indoors and your lowest Defense die is lost. |
| Agoraphobic | 3 | End your turn outdoors and your lowest Defense die is lost. |
| Sleepwalker | 2 | At the end of every round you drift 1 space to the darkest space next to you, if it is darker. |
| Creature of Habit | 3 | End your turn on a space you have ended on before this game and your lowest Defense die is lost. |
| Jinxed | 2 | Your Luck only nudges dice down. |
| Hot-Headed | 2 | At most one die in your Defense slots; your Fighting skills deal +1 damage. |
| Impatient | 2 | Rolling a white die rolls every white die in your reserve. |
| Night Owl | 2 | Before midnight you roll one black die fewer; from midnight, one more. |
| Gambler | 2 | Each turn your highest black die is rerolled, and you keep the new roll. |
| Glass Jaw | 3 | The first Physical hit that gets through each game gives you two tiers. |
| Old Wound (death) | 3 | For your first 5 turns each game, your Speed counts one grade lower. |
| Death Wish (death) | 2 | You start every game Doomed; at Death's Door you roll two dice, not one. |
| Jumpy | 2 | When the monster ends a move within Mid range of you, you step 1 space away from it at once. |
| Numb | 2 | The first tier of an injury (Sprained, Paranoid, Doomed) does nothing to you; Obolcraft heals cost one Obol more. |
| Bleeder | 3 | At midnight and every 4 rounds after, a Physical injury of yours worsens by a tier. |
| Lightning Rod | 2 | When the monster could go for you or another investigator just as near, it goes for you. |
| Thin-Skinned | 3 | Area and Global attacks deal you 1 more damage. |
| Butterfingers | 2 | When a hit gets through, you drop an Obol at random on your space; whoever ends a turn there picks it up. |
| Hoarder | 2 | You can't spend the last Obol of a colour you hold, or hand Obols over. |
| Compulsive | 2 | You investigate every unused Investigation space you stop on. |
| Clumsy | 3 | The first time each game you use an Equipment skill, roll a die: on a 1 the card is lost after use. |
| Light Traveller | 2 | Carrying 3+ Equipment cards, Speed a grade lower; carrying 1 or none, a grade higher. |
| Sentimental | 3 | The first Equipment card you get each game can't be handed over or discarded. |
| Non-Confrontational | 2 | Your skills deal 2 less damage (at least 1); your healing and defense skills are 1 stronger. |
| Dropout | 3 | Your Engineering counts as E, and you can't build Blueprints. |
| Loner | 2 | End your turn with a teammate on your space: lowest Defense die lost; start it with no one within Mid range: move 1 further. |
| Bad Influence | 3 | Your Terrified (Mental tier 2) reaches teammates at any range, not just Mid. |
| Night Eyes | 2 | Starting your turn lit doesn't give you the extra slots; starting it in the dark does. |
| Grave Chill (death) | 2 | Spiritual injuries can't be healed on you; Spiritual attacks deal you 1 less damage. |

### Changed from the pitch, to work without new choices (bots and players)
- **Creature of Habit**: was "must end on a new space if one is in reach"; now a lost Defense die when you don't.
- **Gambler**: was "reroll your lowest die" (a net gain); now the highest, a net loss with the odd lucky break.
- **Light Traveller**: was "carry at most 2 cards"; the game has no hand limit to enforce, so now Speed by load.
- **Restless**: the extra space is moved like any move (the player picks the way at a fork).
- **Dropout**: Engineering counts as E everywhere (not only on doors), and no Blueprints.
- **Old Wound** (designer, after playtests): was "start every game Sprained" (0 wins in 45 with the whole team carrying it); now Speed a grade lower for the first 5 turns.
- **Clumsy**: "the card is lost after use" (it leaves the game, as a broken card does).

## Measured effect
See the table in docs/PLAYTEST.md (Quirks): each quirk on all four investigators against the same team without,
grades D to S.
