# Online play

The game server runs locally today (roadmap phase 2, online alpha). It isn't on the internet yet: that needs the
Cloudflare and Supabase accounts (see "Going online" below). Everything here is tested without them.

## How it fits together
- **The room** (`server/room.js`) is one game: its lobby, its seats, and the game itself. It has no networking of its
  own: whoever hosts it passes messages in and sends out what it says. It runs the game's own rules
  (`src/game/rules.js`), so new monsters, weapons, cards and rules work online with no server change.
- **The rooms** (`server/rooms.js`): every room on one host, five-letter codes (no I, O, 0 or 1, so they read aloud
  well), the first message of a connection (create or join), rooms closed after 30 minutes empty.
- **The local host** (`server/node.js`): `npm run server` starts it at `ws://localhost:8787/play` (`/health` says
  it's up). Online, a Cloudflare Durable Object will host the same rooms.
- **The browser's side** (`src/net/remoteSession.js`): connects, keeps a client id on the device (rejoining with it
  gets your seat back), and offers a session shaped like the local one, so the play view can draw an online game.

## The screens (`src/app/online.js`)
- **Title → Play online**: your name, **Create a game** (you're the host) or **Join** with a five-letter code. The
  dev edition also has the server's address (default the local server); the player edition offers online play only
  when built with `VITE_SERVER_URL`.
- **The lobby**: the code, big, with Copy; who's here (a dot for connected, host and you marked); a card per seat:
  take it with one of your investigators (only those who can play: not Demoralized, not fallen), change them, leave;
  the host also sets the number of investigators and the difficulty, can fill a seat with a bot playing one of
  theirs, and starts the night once every seat is filled.
- **In the game**: the same board, dock and sheets as a local game, drawing the server's game. A bar at the top says
  whose decision it is ("Your decision", "Waiting for Bo · Susan", "a bot is playing (Bo dropped)"), with the room's
  code; after a minute of waiting, a **Vote to skip** button. The controls wait while it isn't your decision, as
  they do for a bot.
- **The menu**: Resume, or Leave the game (a bot plays your investigators; they're Demoralized afterwards). No
  saves, Restart or Abandon: the server keeps the game. Dropped by accident: join again with the same code.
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
  Demoralized afterwards, but never dies for it, even if the bot's does.
- Seats: each player seats investigators from their own roster; the host can fill empty seats with bots playing the
  host's investigators. Two players can both bring a Mikey.
- Settings are the default rules (online games can't change a rule mid-game); the host picks the number of
  investigators and the difficulty; the marker layout is random.
- When the game ends, each player's profile settles only their own investigators (`finishOnlineGame` in
  `src/game/profile.js`): everyone on a winning team gets a copy of the same survivor; Obols by owner plus the stars'
  bonus.

## Safety
- The server is the only judge: browsers send actions, never results.
- Players are sent `publicState` only: never the monster's identity before it's known, the evidence deck's order,
  the dice generator or the replay record.
- A client's id is its own secret; others see a public id (p1, p2...), so no one can take another's seat.
- A client on other rules is turned away with "reload to update"; a game in progress keeps its rules.
- A room can be rebuilt from its saved replay record (`persist` / `restore`), after a restart or on another machine.

## Tested
`tests/server.test.js`: a full online night (two players, two bot seats) where everyone sees the same game and the
server's record replays; who may act; dropping and rejoining; voting past an idle player; rebuilding a room; rules
mismatch; each player's campaign; and the real WebSocket server with the browser client.

## Still to build
- [x] Lobby and online screens in the game: create or join with a code, seats, the vote button, the results.
- [x] Bot pacing (below).
- [ ] Going online: Cloudflare (the rooms as Durable Objects, the website), Supabase (sign-in, profiles in the cloud,
  campaign results settled on the server instead of each browser).
