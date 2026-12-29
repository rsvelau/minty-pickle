// A game room: the online game's authority (roadmap phase 2, designer's online rules of 2026-12-02).
//
// Pure logic, no networking: whatever hosts it (server/node.js locally, server/worker.js on Cloudflare) passes
// messages in with receive() and delivers what send() gives it. The rules are the game's own (src/game/rules.js):
// the room only decides WHO may act, and lets bots act for the seats no one is playing.
//
// Lifecycle: 'lobby' (players join with the room code, take seats, the host sets up) → 'playing' → 'over'.
//
// Messages, plain JSON. Client → room:
//   { kind: 'seat', seat, character }               take a seat with one of your own investigators (character data)
//   { kind: 'botSeat', seat, character }            host: a bot plays this seat, as one of the host's investigators
//   { kind: 'leaveSeat', seat }
//   { kind: 'toc', members }                        host: who sits in the van (character data, up to TOC_MAX)
//     (seat, botSeat, leaveSeat and toc also carry `home`: what the sender's Home Base brings to the night with the
//     investigators they now have in it: game/profile.js onlineHome)
//   { kind: 'leave' }                               going on purpose: no waiting for them to come back
//   { kind: 'settings', players?, stars? }          host: how many investigators (1–4), the monster's stars (0 any, 6 the Skull)
//   { kind: 'start' }                               host
//   { kind: 'action', action }                      a game action (rules.js ACTIONS) for a seat you hold
//   { kind: 'voteSkip' }                            the player to act has been idle a minute: let a bot finish their turn
// Room → client:
//   { kind: 'welcome', code, you }                  joined: the room's code and your public id (p1...)
//   { kind: 'room', room }                          who's here, the seats, the settings, votes (after every change)
//   { kind: 'update', seq, state, events }          the game as players may see it (publicState), after every action
//   { kind: 'end', results }                        the game is over: what each owner takes home (game/profile.js)
//   { kind: 'error', error }
//
// The designer's online rules: only the player who must act decides (an Event: the one who drew it); no turn timer,
// but after IDLE_MS without an action from them, the others may vote to skip (a bot finishes that turn); a player
// who drops is played by a bot after DROP_GRACE_MS and is Demoralized afterwards, but never dies for it.
import { newGame, applyAction, sacrificeSeat, realignEvidence, ACTIONS, RULES_VERSION } from '../src/game/rules.js';
import { publicState } from '../src/game/mystery.js';
import { makeBot } from '../src/game/bot.js';
import { cleanInvestigator, cleanHome, cleanName } from './investigator.js';
import { heldLoadout } from '../src/game/profile.js';
import { rescuedCharacters } from '../src/game/rescue.js';
import { spoilsFor } from '../src/game/gremlin.js';
import { carriedOf } from '../src/game/home/gear.js';
import { seeded } from '../src/game/home/base.js';
import { TOC_MAX } from '../src/game/toc.js';
import { POTENCIES } from '../src/game/cards/synergies.js';
import { MONSTER_CARDS, SKULL } from '../src/game/cards/monsters.js';

export const IDLE_MS = 60_000;        // a player idle this long can be voted past
export const DROP_GRACE_MS = 15_000;  // a dropped player's seat waits this long before a bot steps in
export const LOBBY_GRACE_MS = 120_000;  // in the lobby, a dropped player's seat is kept this long (they may be off sharing the code)
const BOT_STEPS = 5000;               // the most actions bots take in one go (a guard against a loop)

// Who must act now: the player answering a discard or the Sacrificial Fetish, else whoever's turn it is.
export const actorSeat = (state) => sacrificeSeat(state);

// `makeBoard(layout)`: the board for a marker layout seed (null: the map's own). `layouts`: the map's seeds.
// `random()`: for seeds (tests pass their own). `now()`: the clock.
// Bot pacing (`botPace(type)`: ms to wait after a bot's action of that type before its next; null: bots act at once,
// as the tests have it). The local server paces them like the game's own bots on Fast (BOT_PACE): everyone watches
// a bot's turn unfold instead of receiving it in one burst; each player's screen then plays updates out at their own
// Bot speed (app/online.js). `setTimer` / `clearTimer`: the host's timers (tests pass their own).
export const BOT_PACE = (type) => (type === 'roll' ? 1300 : type === 'move' || type === 'choose' ? 700 : 400);

export function createRoom({ code, makeBoard, layouts = [], send, random = Math.random, now = Date.now,
  botPace = null, setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t) }) {
  // clientId: the client's own secret (it rejoins with it), never shown to anyone else; pid: its public id (p1, p2...).
  const clients = new Map();   // clientId → { pid, name, connected, leftAt }
  let nextPid = 1;
  const pidOf = (id) => clients.get(id)?.pid ?? null;
  let host = null;
  let phase = 'lobby';
  const settings = { players: 4, stars: 0 };
  // seats[k]: { owner: clientId, character: data, bot: false } | null. bot: a bot plays it for its owner (the host).
  const seats = [null, null, null, null];
  let toc = [];               // the van: characters from the host's roster (designer: the host fills it)
  const homes = new Map();    // clientId → what their Home Base sends (server/investigator.js cleanHome)
  let game = null;   // { state, board, layout, bot, ids: [in-game character id per seat] }
  let seq = 0;
  let idleSince = now();
  let lastActor = -1;
  const votes = new Set();
  const dropped = new Set();   // seats a bot played because their player had gone (Demoralized afterwards)
  const skipping = new Set();  // seats voted past: a bot finishes their turn
  let results = null;

  // The Armory piece a seat brings (its owner's), or null.
  const gearOf = (s) => homes.get(s.owner)?.gear.find((g) => g.character === s.character.id) ?? null;
  // What the players' bases do for the whole team (it's a cooperative game): each Home Base synergy at the best grade
  // any of them has (they don't stack, as at one base), and every recipe any of them has unlocked (designer, 2026-12-26). Null: no bases.
  function teamHome() {
    const from = [...new Set(seats.filter(Boolean).map((s) => s.owner))].map((id) => homes.get(id)).filter(Boolean);
    if (!from.length) return null;
    const synergies = {};
    for (const h of from) for (const [id, g] of Object.entries(h.synergies)) if (POTENCIES.indexOf(g) > POTENCIES.indexOf(synergies[id])) synergies[id] = g;
    return { synergies, recipes: [...new Set(from.flatMap((h) => h.recipes))] };
  }
  const roomInfo = () => ({
    code, phase, host: pidOf(host), settings: { ...settings }, rulesVersion: RULES_VERSION,
    clients: [...clients.values()].map((c) => ({ pid: c.pid, name: c.name, connected: c.connected })),
    seats: seats.map((s, k) => (s ? { seat: k, owner: pidOf(s.owner), bot: !!s.bot, character: { id: s.character.id, name: s.character.name, model: s.character.model ?? null, stats: s.character.stats }, gear: gearOf(s) } : null)),
    toc: toc.map((c) => ({ id: c.id, name: c.name, stats: c.stats, ...(c.injuries ? { injuries: c.injuries } : {}) })),
    synergies: teamHome()?.synergies ?? {},
    votes: [...votes].map(pidOf), skipping: [...skipping], dropped: [...dropped],
    idleFor: phase === 'playing' ? Math.max(0, now() - idleSince) : 0,
    layout: game?.layout ?? null,   // the marker layout dealt (the map's seed): clients draw the same board
  });
  const toAll = (msg) => { for (const [id, c] of clients) if (c.connected) send(id, msg); };
  const announce = () => toAll({ kind: 'room', room: roomInfo() });
  const error = (id, e) => { send(id, { kind: 'error', error: e }); return false; };
  const turnAway = (id, e) => { send(id, { kind: 'error', error: e, fatal: true }); return false; };
  const view = () => publicState(game.state);
  // `by`: who acted ({ seat, bot, type }), so screens can pace a bot's moves.
  const update = (events, by = null) => { seq++; toAll({ kind: 'update', seq, state: view(), events, by }); };
  let botTimer = null;
  let lastBotType = '';

  // --- joining and leaving ---------------------------------------------------------------------
  function join(clientId, { name = 'Player', rulesVersion } = {}) {
    if (rulesVersion !== RULES_VERSION) {
      return turnAway(clientId, `this game needs rules ${RULES_VERSION} (you have ${rulesVersion}): reload to update`);
    }
    const known = clients.get(clientId);
    if (!known && phase !== 'lobby') return turnAway(clientId, 'that game has already started');
    if (!known && clients.size >= 8) return turnAway(clientId, 'the room is full');
    clients.set(clientId, { pid: known?.pid ?? `p${nextPid++}`, name: cleanName(name, 40), connected: true });
    host ??= clientId;
    send(clientId, { kind: 'welcome', code, you: pidOf(clientId) });
    announce();
    if (game) send(clientId, { kind: 'update', seq, state: view(), events: [{ type: 'loaded' }] });   // catch up: the game so far
    if (results) send(clientId, { kind: 'end', results });
    pump();
    return true;
  }
  function leave(clientId, { forGood = false } = {}) {
    const c = clients.get(clientId);
    if (!c?.connected) return;   // (someone who left on purpose, then hung up: already gone)
    c.connected = false;
    // Gone on purpose: no grace, a bot steps in at once (in the lobby, their seat is free).
    c.leftAt = forGood ? now() - DROP_GRACE_MS : now();
    if (forGood && phase === 'lobby') forget(clientId);
    votes.delete(clientId);
    announce();
    if (forGood) pump();
  }
  function forget(clientId) {
    clients.delete(clientId);
    for (let k = 0; k < 4; k++) if (seats[k]?.owner === clientId) seats[k] = null;
    homes.delete(clientId);
    if (host === clientId) toc = [];   // (the next host's van is their own)
    if (host === clientId) host = ([...clients].find(([, c]) => c.connected) ?? [...clients][0])?.[0] ?? null;
  }
  // The lobby: whoever has been gone too long gives up their seat (and the host's chair), once someone is there to see it.
  function tidyLobby() {
    if (phase !== 'lobby' || ![...clients.values()].some((c) => c.connected)) return;
    const gone = [...clients].filter(([, c]) => !c.connected && now() - c.leftAt >= LOBBY_GRACE_MS);
    for (const [id] of gone) forget(id);
    if (gone.length) announce();
  }
  const connected = (id) => !!clients.get(id)?.connected;

  const setHome = (clientId, msg) => { const h = cleanHome(msg.home); if (h) homes.set(clientId, h); };

  // --- the lobby ------------------------------------------------------------------------------
  function lobby(clientId, msg) {
    if (phase !== 'lobby') return error(clientId, 'the game has started');
    const isHost = clientId === host;
    const k = msg.seat | 0;
    switch (msg.kind) {
      case 'seat':
      case 'botSeat': {
        if (k < 0 || k >= settings.players) return error(clientId, 'no such seat');
        if (msg.kind === 'botSeat' && !isHost) return error(clientId, 'only the host seats bots');
        if (seats[k] && seats[k].owner !== clientId && !(isHost && seats[k].bot)) return error(clientId, 'that seat is taken');
        const character = cleanInvestigator(msg.character);
        if (!character) return error(clientId, 'pick an investigator');
        // Not the same investigator twice from one roster.
        if (seats.some((s, j) => j !== k && s?.owner === clientId && s.character.id === character.id)) return error(clientId, `${character.name} is already seated`);
        seats[k] = { owner: clientId, character, bot: msg.kind === 'botSeat' };
        if (isHost) toc = toc.filter((c) => c.id !== character.id);   // hunting or in the van, never both
        setHome(clientId, msg);
        break;
      }
      case 'leaveSeat':
        if (seats[k] && (seats[k].owner === clientId || (isHost && seats[k].bot))) seats[k] = null;
        setHome(clientId, msg);
        break;
      case 'toc': {
        if (!isHost) return error(clientId, 'only the host fills the van');
        const mine = new Set(seats.filter((s) => s?.owner === clientId).map((s) => s.character.id));
        const members = (Array.isArray(msg.members) ? msg.members : []).slice(0, TOC_MAX).map(cleanInvestigator).filter(Boolean);
        toc = members.filter((c, j) => !mine.has(c.id) && members.findIndex((x) => x.id === c.id) === j);
        setHome(clientId, msg);
        break;
      }
      case 'settings':
        if (!isHost) return error(clientId, 'only the host changes the settings');
        if (msg.players != null) {
          settings.players = Math.max(1, Math.min(4, msg.players | 0));
          for (let j = settings.players; j < 4; j++) seats[j] = null;
        }
        if (msg.stars != null) settings.stars = Math.max(0, Math.min(SKULL, msg.stars | 0));
        break;
      case 'start':
        if (!isHost) return error(clientId, 'only the host starts the game');
        if (seats.slice(0, settings.players).some((s) => !s)) return error(clientId, 'every seat needs an investigator');
        start();
        return true;
      default:
        return error(clientId, 'unknown message');
    }
    announce();
    return true;
  }

  // --- the game ------------------------------------------------------------------------------
  function start() {
    const seed = Math.floor(random() * 2 ** 32) >>> 0;
    const layout = layouts.length ? layouts[Math.floor(random() * layouts.length)] : null;
    const board = makeBoard(layout);
    // In-game ids: two players may both bring a Mikey, so each seat's character is its own ("s0:mikey").
    const used = seats.slice(0, settings.players);
    const ids = used.map((s, k) => `s${k}:${s.character.id}`);
    const characterData = Object.fromEntries(used.map((s, k) => [ids.at(k), { ...s.character, id: ids.at(k) }]));
    // The van, and the players' Home Bases: the setup a night from Home Base has (game/rules.js setupHome).
    const vanIds = toc.map((c, k) => `t${k}:${c.id}`);
    toc.forEach((c, k) => { characterData[vanIds[k]] = { ...c, id: vanIds[k] }; });
    const base = teamHome();
    const gear = used.flatMap((s, k) => { const g = gearOf(s); return g ? [{ ...g, character: ids[k], key: ids[k] }] : []; });
    const { state, events } = newGame(board, {
      seed, scout: true,
      config: { players: settings.players, bots: 0, monsterStars: settings.stars, ...(base ? { recipes: base.recipes } : {}) },
      ...(base ? { home: { gear, synergies: base.synergies } } : {}),
      toc: toc.map((c, k) => ({ character: vanIds[k], injuries: c.injuries ?? null })),
      characters: ids, characterData, names: used.map((s) => s.character.name),
      injuries: used.map((s) => s.character.injuries ?? null),
      // (Not the seed: players see the id, and the seed gives the monster away.)
      gameId: `online-${code}-${Math.floor(random() * 2 ** 32).toString(36)}`,
    });
    game = { state, board, layout, bot: makeBot(board, { expert: true }), ids };
    phase = 'playing';
    idleSince = now();
    lastActor = actorSeat(state);
    announce();
    update(events);
    pump();
  }

  // May this client act for the seat that must act? (They hold it, and it isn't a bot's.)
  function action(clientId, msg) {
    if (phase !== 'playing' || !game) return error(clientId, 'no game under way');
    const a = msg.action;
    if (!a || !ACTIONS.includes(a.type)) return error(clientId, 'unknown action');
    if (a.type === 'setting') return error(clientId, 'settings are fixed in an online game');
    if (a.type === 'order' || a.type === 'control') return error(clientId, 'no orders in an online game yet');
    const seat = actorSeat(game.state);
    const s = seats.at(seat);
    if (!s || s.owner !== clientId || s.bot) return error(clientId, s?.owner === clientId ? 'a bot is playing that seat' : `it's ${game.state.players[seat].name}'s decision`);
    if (a.type === 'ping' && clientId !== host) return error(clientId, 'only the host can Ping: the van is theirs');   // (docs/TOC.md)
    if (skipping.has(seat)) return error(clientId, 'your turn was skipped: a bot is finishing it');
    if (!apply({ ...a, seat }, clientId)) return false;
    pump();   // a bot's seat next: it starts now, not at the host's next tick
    return true;
  }
  function apply(a, clientId = null) {
    // An action the rules choke on (a malformed one from a tampered browser, or a bug) must not take the night down:
    // the game goes back to how it was before it.
    const before = JSON.stringify(game.state);
    let r;
    try { r = applyAction(game.state, game.board, a); } catch (err) {
      console.error(`room ${code}: ${a.type} threw (update ${seq}) ${JSON.stringify(a).slice(0, 500)}`, err);
      game.state = JSON.parse(before);
      r = { ok: false, error: "that can't be done" };
    }
    if (!r.ok) return clientId ? error(clientId, r.error) : false;
    if (clientId) lastBotType = '';   // a player acted: the next bot run starts with a short pause
    moved();
    update(r.events, { seat: a.seat, bot: !clientId, type: a.type });
    if (game.state.phase === 'over') finish();
    return true;
  }
  // After an action: a new player to act clears the votes and the idle clock.
  function moved() {
    idleSince = now();
    const seat = actorSeat(game.state);
    if (seat !== lastActor) { skipping.delete(lastActor); votes.clear(); lastActor = seat; announce(); }
  }

  // Bots act while the seat to act is theirs: a bot seat, a player gone longer than the grace, or a turn voted past.
  function botsTurn(seat) {
    const s = seats.at(seat);
    if (!s) return true;
    if (s.bot || skipping.has(seat)) return true;
    const c = clients.get(s.owner);
    return !c?.connected && now() - (c?.leftAt ?? 0) >= DROP_GRACE_MS;
  }
  // One bot action for the seat that must act, if it's a bot's to take. Returns false when it isn't (or the bot is
  // stuck, which is said to everyone).
  function botStep() {
    if (phase !== 'playing' || !game || game.state.phase === 'over') return false;
    const seat = actorSeat(game.state);
    if (!botsTurn(seat)) return false;
    if (!seats.at(seat).bot && !skipping.has(seat)) dropped.add(seat);
    let a = null;
    try { a = game.bot.act(view()); } catch (err) { console.error(`room ${code}: the bot threw (update ${seq})`, err); }
    a ??= { type: 'end' };
    lastBotType = a.type;
    if (apply({ ...a, seat })) return true;
    lastBotType = 'end';
    if (apply({ type: 'end', seat })) return true;
    console.error(`room ${code}: a bot is stuck (update ${seq}, seat ${seat}, ${game.state.phase})`);
    toAll({ kind: 'error', error: 'a bot is stuck: the game cannot go on' });
    return false;
  }
  // Let the bots play: all at once (no pacing), or one action at a time with botPace's pauses.
  function pump() {
    if (phase !== 'playing' || !game) return;
    if (!botPace) {
      for (let step = 0; step < BOT_STEPS && botStep(); step++);
      return;
    }
    if (botTimer || !botsTurn(actorSeat(game.state)) || game.state.phase === 'over') return;
    // The first action of a bot's run waits a short pause; each next one, as long as the last one asks.
    botTimer = setTimer(() => { botTimer = null; if (botStep()) pump(); }, botPace(lastBotType || 'pause'));
  }

  // Vote to skip: the player to act has been idle IDLE_MS; every other connected player in the game may vote, and a
  // majority of them lets a bot finish the turn.
  function voteSkip(clientId) {
    if (phase !== 'playing') return error(clientId, 'no game under way');
    const seat = actorSeat(game.state);
    const s = seats.at(seat);
    if (!s || s.owner === clientId) return error(clientId, "it's your own decision");
    if (s.bot || skipping.has(seat)) return error(clientId, 'a bot is already playing it');
    if (now() - idleSince < IDLE_MS) return error(clientId, `wait until ${game.state.players[seat].name} has been idle a minute`);
    const voters = new Set(seats.filter((x) => x && !x.bot && x.owner !== s.owner && connected(x.owner)).map((x) => x.owner));
    if (!voters.has(clientId)) return error(clientId, 'only the other players can vote');
    votes.add(clientId);
    if (votes.size * 2 > voters.size) { skipping.add(seat); votes.clear(); pump(); }
    announce();
    return true;
  }

  // The night is over: what each owner takes home. Their profile settles it (game/profile.js finishOnlineGame).
  function finish() {
    if (botTimer) { clearTimer(botTimer); botTimer = null; }
    const st = game.state;
    phase = 'over';
    const card = MONSTER_CARDS.find((c) => c.id === st.mystery?.monster);
    const stars = card?.stars ?? 1;
    const held = heldLoadout(st);
    results = {
      gameId: st.gameId, won: !!st.won, stars, monster: card?.name ?? null,
      // No survivor for a won hunt (designer, 2026-12-20: only in-game rescues and the Operations ladder add to a roster).
      survivor: null,
      // The survivors the team brought to safety (a win only): everyone gets a copy of each (designer, 2026-12-02).
      rescued: rescuedCharacters(st, stars),
      players: seats.slice(0, settings.players).map((s, k) => {
        const pl = st.players[k];
        // The quirks a Resurrect left on them this night (obolcraft.js).
        const gained = (st.characters[game.ids[k]]?.quirks ?? []).filter((q) => q.from === 'death' && q.at === st.gameId);
        return {
          seat: k, owner: pidOf(s.owner), character: s.character.id,
          injuries: pl.injuries, dead: !!pl.dead, obols: pl.inventory?.obolcraft?.length ?? 0,
          dropped: dropped.has(k),
          ...(gained.length ? { quirks: gained } : {}),
          ...(gearOf(s) ? { gear: { id: gearOf(s).id, held: held.includes(game.ids[k]) } } : {}),   // their Armory piece: still in someone's hands?
        };
      }),
      ...(toc.length ? { toc: { owner: pidOf(host), members: toc.map((c) => c.id) } } : {}),
      // A win: the Equipment the team found, and one seed, so everyone picks from the same shuffled pile (each into their
      // own Armory: docs/FIELD_GEAR_SPEC.md §2).
      ...(st.won && st.home ? { pile: pileOf(st, card) } : {}),
    };
    announce();
    toAll({ kind: 'end', results });
  }

  function pileOf(st, card) {
    const seed = Math.floor(random() * 2 ** 32) >>> 0;
    return { seed, found: [...st.home.found, ...spoilsFor(card?.id, seeded(seed))], carried: st.players.flatMap((pl) => carriedOf(pl.inventory?.equipment)) };
  }

  // --- the host's side ----------------------------------------------------------------------------
  return {
    code,
    join, leave,
    receive(clientId, msg) {
      if (!msg || typeof msg !== 'object' || !clients.has(clientId)) return false;
      if (msg.kind === 'action') return action(clientId, msg);
      if (msg.kind === 'voteSkip') return voteSkip(clientId);
      if (msg.kind === 'leave') { leave(clientId, { forGood: true }); return true; }
      return lobby(clientId, msg);
    },
    // Call every second or so: dropped players' grace runs out, the idle clock is shown.
    tick() { tidyLobby(); pump(); },
    // When tick() is next needed (a time, or null): for a host that sleeps between messages (server/worker.js).
    nextTick() {
      const gone = [...clients.values()].filter((c) => !c.connected);
      if (phase === 'lobby') return gone.length && gone.length < clients.size ? Math.min(...gone.map((c) => c.leftAt)) + LOBBY_GRACE_MS : null;
      if (phase !== 'playing' || !game) return null;
      const seat = actorSeat(game.state);
      if (botsTurn(seat)) return now() + 5000;   // its timer is running: this is the safety net
      const c = clients.get(seats.at(seat)?.owner);
      return c && !c.connected ? c.leftAt + DROP_GRACE_MS : null;
    },
    // The room is closing: no bot timer left behind.
    dispose() { if (botTimer) { clearTimer(botTimer); botTimer = null; } },
    get phase() { return phase; },
    get state() { return game?.state ?? null; },
    get results() { return results; },
    info: roomInfo,
    empty: () => ![...clients.values()].some((c) => c.connected),
    // What a host keeps to rebuild the room (a restart, a nap, another machine): the lobby, and the whole game (its
    // secrets and replay record too: never sent to anyone).
    persist: () => JSON.parse(JSON.stringify({
      rulesVersion: RULES_VERSION, code, host, phase, settings, seats, toc, homes: [...homes], seq, idleSince, results,
      clients: [...clients].map(([id, c]) => ({ id, pid: c.pid, name: c.name, leftAt: c.connected ? null : c.leftAt })),
      layout: game?.layout ?? null, ids: game?.ids ?? null, state: game?.state ?? null,
      votes: [...votes], skipping: [...skipping], dropped: [...dropped],
    })),
    // `connected`: the clients whose connection outlived the room's memory (a nap); everyone else has to rejoin, and
    // their grace runs from now. False: the save is from other rules, and its game can't go on.
    restore(saved, { connected = [] } = {}) {
      if (saved.rulesVersion !== RULES_VERSION) return false;
      host = saved.host; phase = saved.phase; seq = saved.seq; idleSince = saved.idleSince; results = saved.results ?? null;
      Object.assign(settings, saved.settings);
      saved.seats.forEach((s, k) => { seats[k] = s; });
      toc = saved.toc ?? [];
      for (const [id, h] of saved.homes ?? []) homes.set(id, h);
      const live = new Set(connected);
      for (const c of saved.clients) clients.set(c.id, { pid: c.pid, name: c.name, connected: live.has(c.id), leftAt: c.leftAt ?? now() });
      nextPid = 1 + Math.max(0, ...saved.clients.map((c) => Number(c.pid.slice(1)) || 0));
      for (const id of saved.votes) votes.add(id);
      for (const k of saved.skipping) skipping.add(k);
      for (const k of saved.dropped) dropped.add(k);
      if (saved.state) {
        const board = makeBoard(saved.layout);
        realignEvidence(saved.state);   // a hunt under way when its monster's evidence changed
        game = { state: saved.state, board, layout: saved.layout, bot: makeBot(board, { expert: true }), ids: saved.ids };
        lastActor = actorSeat(game.state);
      }
      return true;
    },
  };
}
