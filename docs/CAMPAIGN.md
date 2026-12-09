# The campaign

The designer's rules (2026-12-01) for playing from the first four investigators up, and where they live.

## Profiles
- A profile is one campaign: its own roster (Mikey, Dylan, Monica and Susan to begin with, all D), Graveyard,
  tally and saved game. Create, rename, switch and delete them from the title screen (the profile button under the
  name). The last one played loads by itself.
- Saved games belong to a profile (`<profile id>.autosave`, `.slot1`…). The first profile on a device takes over the
  roster and saves from before profiles.
- Code: `src/game/profile.js` (pure rules), `src/play/profileStore.js` (on the device), `src/core/storage.js` profiles.

## A game in the campaign
- **New game → Characters** offers only those who can play: not Demoralized, not fallen, not in the game under way.
  Hurt ones say so. **Difficulty** chooses the monster's stars (Any, ★, ★★, ★★★: the stars with monsters); the
  suspects are still the whole pool.
- Players start with the injuries they carried in (`newGame` setup.injuries).
- **Abandoning** a game (pause menu or More → Abandon game, or starting a new one while one is under way) leaves
  everyone in it **Demoralized** for 3 games. They keep the injuries they had; an abandoned game's deaths don't
  stand. Quit to title doesn't abandon: Continue picks the game up.

## Markers
- Normal missions in the player edition always deal a **random** marker layout (one of the map's seeds); there's
  no choice on the New game screen. The dev edition can still pick Default or Random.
- The **default** layout (the hand-placed markers) is kept in each map file itself and never changed by a game
  (random layouts are dealt onto a copy). `src/maps/story.js` lists the maps with a hand-placed layout, for the
  story mode to come.

## When a game ends
Settled at once (closing the app afterwards changes nothing), then shown:
1. **A survivor joins** (a win only): one survivor dealt for the monster's stars, on a look the roster doesn't have
   yet where it can. ★ about D, ★★ C, ★★★ B, ★★★★ A, ★★★★★ S, ☠ S with an SS (designer, 2026-12-07: slow progression; the best stat above the hunt's rank only now and then: cards/survivors.js PEAK_ODDS). With 30 on the roster, retire someone to take them on, or let them go.
2. **The fallen**: revive each from the purse, by Power rating: E and D free, C 2, B 4, A 8, S 16, SS 32; the
   revived come back hurt (no track past tier 2). Or lay them to rest: the Graveyard.
- **The purse** (designer, 2026-12-02): Obols are the game's currency, kept on the profile between games. Win, and
  every Obol your roster's investigators still hold at the end comes home (the fallen's too), plus a bonus for the
  monster's stars: ★ 0, ★★ 5, ★★★ 10, ★★★★ 15, ★★★★★ 20. Lose, and none do. After a game they lose their colour
  (Attack, Event, Equipment, Evidence) and are just Obols. The title screen shows the purse.
- Everyone who played carries their injuries out. Everyone who sat it out heals 1 tier in every track and counts
  1 game off being Demoralized.
- Until the choices are made they come first: the title screen shows them before anything else.

## Calling off the hunt (designer, 2026-12-05; not built yet)
A way out of a fight that's going badly, to avoid a team wipe: when **every living player is back on the start
space** (the van) and the move that brought them there didn't complete the objective, the **host** is offered the
option to quit that round. The team votes on it; quitting leaves every player who was hunting **Demoralized** (as
abandoning does), never the TOC. **The host decides** (the vote is the team's say). The team **keeps its Obols** (they come home, but **no stars bonus**) and the **survivors rescued during the hunt**;
the survivor who joins after a win does not join. **The dead stay dead**: revive them from the purse or lay them to
rest, as after any game. 

## Rescued survivors join the roster
**Built** (survivors in the night, 2026-12-04, `src/game/rescue.js`; README "Survivors in the night"): a saved survivor
is a figure on the escort's space and follows them (handed over to a teammate on the same space). A hit that gets
through the escort's defense, or the escort's death, kills them. Safe places: the van (they run the last 5 spaces in
sight of it), and those Event cards make (Police Cruiser, Safe House, Church Sanctuary, Emergency Shelter, Wooden Boards
after midnight, Hiding Spot). After a **win**, everyone brought to safety joins the roster; the game's end screen shows
them, one at a time, after the hunt's own survivor. Their stars are rolled when met (1★ 50%, 2★ 35%, 3★ 15%) and they
get quirks at the same odds as the win's survivor (cards/quirks.js SURVIVOR_QUIRK_ODDS).

**Designer, 2026-12-05 (to build):**
- When the **hunt is called off**, survivors **brought to the van** still join. Other safe places count only when the
  monster is defeated (a win). **No one joins after a team wipe.**
- The roster's size limit becomes a Home Base upgrade. **Built (2026-12-09):** the Dormitory, 10 / 20 / 30 / 40.
- **A hit that gets through the escort's defense kills the survivor** (confirmed: as built).
- **Built (2026-12-05):** rescued survivors get quirks at 40% / 15% / 5% for 1 / 2 / 3 (the win's survivor: 35 / 10 / 5)
  and are dealt 1 or 2 fewer Power points (`generateSurvivor(seed, stars, { rescued: true })`).

## The Tactical Operations Center (in design)
Up to 3 more of the roster can sit in the van and help the hunters from there: docs/TOC.md. How it fits the
campaign: hurt characters can sit in the van but don't heal there, Demoralized ones can't; a TOC seat counts as
playing; it shares the account's rewards; it unlocks above roster rank D and grows with Obols spent at Home Base's Mechanic Shop (seats bought stay if
the rank later drops). Demoralized never falls on the TOC.
**Built (2026-12-09): Home Base** (docs/HOME_BASE.md). The sitting-out heal is gone: only Resting characters heal on their
own, at the Dormitory's rate; the Apothecary and the Sanctuary heal for Obols. Seats are bought at the Mechanic Shop (up to
4); the roster-rank gate is gone. A won hunt's found Equipment comes home as a pile to pick from (field gear).

## Online play (designer, 2026-12-02; the server enforces it: docs/ONLINE.md)
- **Events**: everyone sees the event and the choice made, but only the player who drew it decides.
- **No turn timer**; if a player hasn't confirmed their action within 1 minute, the others can vote to skip them.
- **Survivors**: after a win, everyone on the team gets a copy of the same survivor on their own roster.
- **Dropped players**: a bot plays their character; the character is Demoralized afterwards but never dies, even
  if the bot's investigator does.
- The purse fills per player: each brings home what their own investigators hold, plus the stars' bonus.

## Replays
Every game is its setup plus every action, in order (`src/game/replay.js`): the state carries the record, saves keep
it, players are never sent it (its seed would give the monster away). `verifyReplay` plays a game back on a fresh
board and compares every field; the tests do it for a full bot game against every monster, and
`REPLAY=1 node tools/playtest.mjs` checks every game it plays. In the dev edition, `window.__replayCheck()` checks
the game on the board.

## The two editions
`src/app/edition.js`, set at build time with `VITE_EDITION=player`.

| | dev (`npm run build`) | player (`npm run build:player`) |
| --- | --- | --- |
| Game settings | everything | display only (Following the bots); the rules are the defaults |
| Maps | built-in, My maps, the editor's board | built-in |
| Monster | pools and any one monster, Difficulty | Difficulty |
| Start | 11 PM or Midnight | 11 PM |
| Markers | Default or Random | Random |
| Characters | the roster, plus every look (outside the campaign) | the roster |
| Saves | Continue, three slots, Load, Restart | Continue |
| Extras | Characters, Card viewer, Map editor | Characters, Card viewer |
| Tools | Characters screen: add a survivor of any stars, heal and cheer everyone; `window.__addSurvivor(stars)`; the Hidden markers switch | none |
