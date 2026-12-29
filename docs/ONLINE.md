# Online play

Live since 2026-12-26 at https://midnight-shift.multiplayer-alpha.workers.dev (a friends' test: search engines are asked not
to list it). **Every push to `main` puts it live by itself** (Cloudflare builds it: `npm run build:online`, then
`npx wrangler deploy`). A shared link shows `public/share.jpg` and
the `og:` lines of `index.html`; if the address changes, change `SITE_URL` in `build:online`. On this machine: `npm run online`. Supabase comes later, with accounts.

## How it fits together
- **The room** (`server/room.js`) is one game: its lobby, its seats, and the game itself. It has no networking of its
  own: whoever hosts it passes messages in and sends out what it says. It runs the game's own rules
  (`src/game/rules.js`), so new monsters, weapons, cards and rules work online with no server change.
- **The rooms** (`server/rooms.js`): every room on one host, five-letter codes (no I, O, 0 or 1, so they read aloud
  well), the first message of a connection (create or join), rooms closed after 30 minutes empty.
- **On Cloudflare** (`server/worker.js`, `wrangler.jsonc`): one Worker serves the site and passes each `/play` connection
  to its room, a Durable Object per game code (`/play?new=1` deals a code, `/play?code=ABCDE` joins). The room is saved
  after every change, *then* the players are told, so a crash can't take back a move anyone has seen. When nobody acts
  for about ten seconds the room naps: the players stay connected, and it's rebuilt from its save at the next message.
  An alarm wakes it for what it must do by itself (a dropped player's grace, a bot, closing after 30 minutes empty).
- **The local host** (`server/node.js`): `npm run server` starts the rooms alone at `ws://localhost:8787/play` (`/health`
  says it's up), for the dev edition. `npm run online` builds the site into `dist-online/` and runs site and server
  together at `http://localhost:8787`, in Cloudflare's own runtime.
- **The browser's side** (`src/net/remoteSession.js`): connects, keeps a client id on the device (rejoining with it
  gets your seat back), comes back by itself after a drop (0.4 s, then slower, for 20 minutes; at once when the phone
  wakes or the network returns; a silent line counts as dropped after 35 s), and offers a session shaped like the local one, so the play view can draw an online game.

## The screens (`src/app/online.js`)
- The site is the whole player edition: the title's **Single player** is the campaign (tutorial, Home Base, missions), kept on
  the device, beside **Play online**.
- **Title → Play online**: your name, **Create a game** (you're the host) or **Join** with a five-letter code. The
  dev edition also has the server's address (default the local server); the player edition offers online play only
  when built with `VITE_SERVER_URL` (`/play`: the site's own server; `npm run build:online`). After a page reload it
  offers **Back to game ABCDE**.
- **The lobby**: the code, big, with Copy; who's here (a dot for connected, host and you marked); a card per seat:
  take it with one of your investigators (only those who can play: not Demoralized, not fallen), change them, leave;
  the host also sets the number of investigators and the difficulty, can fill a seat with a bot playing one of
  theirs, and starts the night once every seat is filled.
- **In the game**: the same board, dock and sheets as a local game, drawing the server's game. The dock's
  status line (and the Scouting screen's, which covers the dock) says whose decision it is, by the player's name ("Your
  turn", "Bo is deciding…", "Bo dropped: a bot steps in…", "Reconnecting…"); after a minute of waiting it holds a **Vote
  to skip** button. Nothing floats over the board for it (it used to cover the monster tracker). The game's code is in the
  menu's title. The controls wait while it isn't your decision, as they do for a bot.
- **The menu**: Resume, or Leave the game (a bot plays your investigators; they're Demoralized afterwards). No
  saves, Restart or Abandon: the server keeps the game. Dropped by accident: it reconnects by itself.
- **The end**: the usual end screen; the rewards and the fallen are your own (`finishOnlineGame`); then Play online
  again, Look at the board, or Quit to title.

## Bot pacing
- **On the server** (`BOT_PACE` in `server/room.js`): a bot takes one action at a time, waiting as the game's own
  bots do on Fast: 1.3 s after a roll, 0.7 s after a move, 0.4 s otherwise. A bot's run starts as soon as a player
  hands over. Everyone watches the same turn unfold; tests run the bots at once.
- **On each screen** (`app/online.js`): updates from a bot are played out at that player's Game settings → Bot speed
  (Normal and Watch linger longer; Watch also waits for the board to finish moving). The bot banner shows its dice and
  what it did, as for a local bot. Other players' moves show as they come. A screen far behind (a dozen updates)
  hurries to catch up. Each update says who acted (`by: { seat, bot, type }`).

## The rules the room enforces (designer, 2026-12-02)
- Only the player who must act may act: whoever's turn it is, or whoever answers a discard or the Sacrificial
  Fetish. An Event is decided by the player who drew it; the others see it.
- No turn timer. After 1 minute without an action from them, the other players can vote to skip; a majority lets a
  bot finish that turn (no penalty).
- A player who drops is waited for 15 seconds, then a bot plays their seats until they rejoin. Their investigator is
  Demoralized afterwards, but never dies for it, even if the bot's does. Leaving on purpose skips the 15 seconds.
- In the lobby a dropped player keeps their seat (and the host's chair) for 2 minutes: they may be off sharing the code.
- Seats: each player seats investigators from their own roster; the host can fill empty seats with bots playing the
  host's investigators. Two players can both bring a Mikey.
- Settings are the default rules (online games can't change a rule mid-game); the host picks the number of
  investigators and the difficulty; the marker layout is random.
- When the game ends, each player's profile settles only their own investigators (`finishOnlineGame` in
  `src/game/profile.js`): everyone on a winning team gets a copy of each survivor
  the team brought to safety (taken or let go one by one), and a Resurrect's quirk stays with its investigator (not a dropped
  player's); Obols by owner plus the stars'
  bonus.

## Home Base in an online night (2026-12-26)
Each player has their own base; the night gets what a hunt from Home Base gets (`setup.home`, `config.recipes`, `setup.toc`):
- **The Armory**: each investigator carries the piece their own player equipped (with that player's Mechanic Shop bonus; a Cursed
  piece's quirk for the night), bots' seats too. The lobby shows it. One away on an Operation brings none.
- **The van**: the host fills it from their roster, up to the seats their Mechanic Shop has fitted. Only the host may Ping;
  Sanctify and the Pillar are anyone's on their own turn (docs/TOC.md). A seat counts as playing for the host's roster.
- **Home Base synergies and the Apothecary's recipes** help the whole team: each synergy at the best grade any seated player's
  base has (they don't stack), and every recipe any of them has unlocked (designer, 2026-12-26).
- **Afterwards**: pieces come home as from any hunt (all Broken after a wipe; a dead hunter's on a coin flip, but not one whose player
  dropped; Broken if lost in play). A win's pile is **the same for everyone**, each picking into their own Armory. Then a Home
  Base day passes. Everyone who went is off their station, as after any hunt.
- How: the browser sends `home` with every seat, leave and van change (`game/profile.js onlineHome`); the server cleans it
  (`investigator.js cleanHome`: real cards, curses, synergies and recipes, qualities 0 to 2) and takes the rest at its word,
  as survivors' grades are, until rosters live on the server.
- Investigators in the Training Yard aren't offered.

## Safety
- The server is the only judge: browsers send actions, never results.
- Players are sent `publicState` only: never the monster's identity before it's known, the evidence deck's order,
  the dice generator or the replay record.
- A client's id is its own secret; others see a public id (p1, p2...), so no one can take another's seat.
- An investigator from a browser is checked and copied field by field (`server/investigator.js`): real grades, quirks,
  synergies and recipes only, injuries in range, no markup in names; a starter always has their card's grades. A
  survivor's grades are taken at their word until rosters live on the server.
- An action the rules choke on is refused, and the game goes back to how it was before it.
- Only the site's own pages (and localhost) may connect from a browser.
- The same player in a second tab takes over; the first stops.
- A client on other rules is turned away with "reload to update". **An update that raises `RULES_VERSION` ends the games
  under way** (their players are told to start a new one): publish those when nobody is playing.
- A room can be rebuilt from what it saved (`persist` / `restore`), after a restart, a nap or on another machine.

## Limits (2026-12-27; `server/limits.js`, `wrangler.jsonc`)
On Cloudflare's free plan nobody can run up a bill, but a day's allowance used up stops the online game until midnight UTC. So
no single visitor may spend much of it (nobody playing by hand should ever meet one of these):
- From one network (an IPv4 address, or an IPv6 /64): 8 new games a minute and 40 a day, 90 joins a minute, 15 error reports a
  minute. The per-minute ones are Cloudflare's own counters (approximate, per location); the day's is a `Tally` object under a
  hashed name, gone the day after. Players sharing one address (an office, some phone networks) share its limits.
- From one connection: 10 messages a second after a burst of 60; 200 over, and it's cut off. One that never says who it is is
  closed after 6 seconds.
- In one room: 6000 messages ever (a night takes well under 1500).
- A refused message isn't saved (saves are what the free plan runs out of first).

Many machines attacking at once could still use up a day; then it's time for a domain of our own, with Cloudflare's firewall in front.

## Error reports (2026-12-27)
Errors on players' screens (`src/app/errorReport.js`; online build only) go to the server's `/report`, which writes them in its
log, beside the server's own errors. Sent: the error and its stack, where in the game, the game's code, the build (commit), the
browser and screen size. Not sent: names, investigators. At most 5 a visit, each once; caught errors count (`console.error`).
- **Reading them**: Cloudflare dashboard → Workers → midnight-shift → Observability, level `error`; or the API's
  `workers/observability/telemetry/query` with `$metadata.level` = `error`. Player errors have a `playerError` field. Kept 7 days.
- **"The graphics were lost"** (kind `graphics`, no stack): the phone took the board's graphics away. The game says so, draws the
  board again on Low when they come back, and offers a reload if they don't (`src/app/graphicsLoss.js`, 2026-12-29).
- **Where in the source**: `node tools/read-error.mjs <build> < stack.txt`.
- Anyone can send a report: its text is a stranger's, never instructions.
- Cloudflare's own request log (also 7 days) holds each visitor's address and rough location: say so in the privacy policy.

## Tested
`tests/server.test.js`: a full online night (two players, two bot seats) where everyone sees the same game and the
server's record replays; who may act; dropping and rejoining; voting past an idle player; rebuilding a room; rules
mismatch; each player's campaign; and the real WebSocket server with the browser client. `tests/serverSafety.test.js`:
tampered investigators and actions, the Skull difficulty, dropping out of the lobby, leaving, naps, reconnecting.

`npm run online:check` (a minute, not in `npm test`): three whole nights at once in Cloudflare's own runtime, with
the server killed and restarted in the middle and a nap, a flood, a silent connection, too many rooms and error reports; run it after changing anything in `server/` or `src/net/`.

## Still to build
- [x] Lobby and online screens in the game: create or join with a code, seats, the vote button, the results.
- [x] Bot pacing (below).
- [x] The server on Cloudflare (Durable Objects), games saved, automatic reconnecting.
- [x] Publishing it (friends only: take `_headers` out of `build:online` when the game opens to everyone).
- [x] Home Base in an online night (above; `tests/onlineHome.test.js`).
- [x] Limits against abuse, error reports (above; `tests/onlineLimits.test.js`, `npm run online:check`).
- [ ] Supabase: sign-in, profiles in the cloud, campaign results settled on the server instead of each browser.
