// The browser's side of an online game (server/room.js): one WebSocket to the game server, a lobby, and a session
// shaped like the local one (game/session.js), so the play view can draw an online game as it draws a local one:
//   session.state            the game as the server sends it (publicState)
//   session.dispatch(action) ask the server; the result comes back as an update for everyone
// Rejoining: the client id is kept on the device, so after a drop (a locked phone, a tunnel) connecting again with
// the same code gets the seat back.
import { RULES_VERSION } from '../game/rules.js';

const ID_KEY = 'minty-pickle.clientId';
export function clientId(storage = globalThis.localStorage) {
  try {
    let id = storage?.getItem(ID_KEY);
    if (!id) { id = `c-${crypto.randomUUID()}`; storage?.setItem(ID_KEY, id); }
    return id;
  } catch { return `c-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`; }
}

// How long a dropped connection keeps trying to come back (the server holds the room 30 minutes), and how it waits
// between tries: quickly at first, as a bot takes the seat after 15 seconds.
export const RETRY_FOR_MS = 20 * 60_000;
export const retryDelay = (tries) => Math.min(8000, 400 * 2 ** tries);
const PING_MS = 15_000, SILENT_MS = 35_000;   // nothing heard for this long, pings included: the line is dead
const REPLACED = 4001;                        // server/rooms.js: the same player opened the game somewhere else

// url: ws://host/play. join: { create: true } or { code }. Handlers: onRoom(room), onUpdate(state, events, by) (by:
// who acted, { seat, bot, type }; the handler shows it, then calls session.show(state) — the game the screen is on may
// run behind the server's while a bot's moves play out: app/online.js),
// onEnd(results), onError(error, fatal), onDrop() (the connection dropped, and is being retried), onBack() (it's back),
// onClose(why) (it's over: 'replaced', or 'lost').
// playback: true when the handler decides when each update is shown (calls show); else state follows the server.
export function connectOnline({ url, name, join, id = clientId(), WebSocketImpl = globalThis.WebSocket, playback = false,
  onRoom = () => {}, onUpdate = () => {}, onEnd = () => {}, onError = () => {}, onDrop = () => {}, onBack = () => {}, onClose = () => {} }) {
  let state = null, room = null, you = null, code = join.code ?? null, seq = -1;
  let ws = null, done = false, joined = false, fatal = false;
  let droppedAt = 0, tries = 0, retryTimer = 0, heard = 0;
  const send = (msg) => { if (ws?.readyState !== 1) return false; ws.send(JSON.stringify(msg)); return true; };

  function open() {
    clearTimeout(retryTimer); retryTimer = 0;
    // The room is in the address too: online, each room is a place of its own (server/worker.js). Once in, it's
    // always a join: the room exists.
    const making = join.create && !joined;
    const sock = new WebSocketImpl(`${url}?${making ? 'new=1' : `code=${encodeURIComponent(code)}`}`);
    ws = sock;
    heard = Date.now();
    const hello = { clientId: id, name, rulesVersion: RULES_VERSION };
    sock.onopen = () => { if (sock === ws) send(making ? { kind: 'create', ...hello } : { kind: 'join', code, ...hello }); };
    sock.onmessage = (ev) => { if (sock === ws) receive(ev); };
    sock.onclose = (ev) => { if (sock === ws) dropped(ev?.code); };
  }
  function receive(ev) {
    heard = Date.now();
    let msg; try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch { return; }   // (a pong)
    if (msg.kind === 'welcome') {
      you = msg.you; code = msg.code;
      joined = true;
      if (droppedAt) { droppedAt = 0; tries = 0; seq = -1; onBack(); }   // the game so far comes next, whatever we last saw
    } else if (msg.kind === 'room') { room = msg.room; onRoom(room); } else if (msg.kind === 'update' && msg.seq > seq) { seq = msg.seq; if (!playback) state = msg.state; onUpdate(msg.state, msg.events ?? [], msg.by ?? null); } else if (msg.kind === 'end') onEnd(msg.results); else if (msg.kind === 'error') { fatal ||= !!msg.fatal; onError(msg.error, !!msg.fatal); }
  }
  function dropped(closeCode) {
    ws = null;
    if (done) return;
    if (!joined || fatal || closeCode === REPLACED || (droppedAt && Date.now() - droppedAt > RETRY_FOR_MS)) { finish(); onClose(closeCode === REPLACED ? 'replaced' : 'lost'); return; }
    if (!droppedAt) { droppedAt = Date.now(); onDrop(); }
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, retryDelay(tries++) * (0.75 + Math.random() / 2));   // (spread out, so everyone doesn't come back at once)
  }
  // A dead line (a tunnel, a locked phone) often says nothing: ask, and hang up on silence.
  function check() {
    if (ws && Date.now() - heard > SILENT_MS) { const old = ws; ws = null; old.close(); dropped(); return; }
    if (ws?.readyState === 1) ws.send('ping');
  }
  const pinger = setInterval(check, PING_MS);
  // Back on the screen, or back on a network: don't sit out the wait.
  const wake = () => {
    if (done || globalThis.document?.visibilityState === 'hidden') return;
    if (retryTimer) open(); else check();
  };
  globalThis.window?.addEventListener('online', wake);
  globalThis.document?.addEventListener('visibilitychange', wake);
  function finish() {
    done = true;
    clearInterval(pinger); clearTimeout(retryTimer);
    globalThis.window?.removeEventListener('online', wake);
    globalThis.document?.removeEventListener('visibilitychange', wake);
  }

  open();
  return {
    get state() { return state; },
    // The game state the screen now shows (online.js plays updates out at the player's bot speed).
    show(s) { state = s; },
    get room() { return room; },
    get you() { return you; },
    get code() { return code; },
    get dropped() { return !!droppedAt; },
    // The seats this player holds.
    mySeats: () => (room?.seats ?? []).filter((s) => s?.owner === you && !s.bot).map((s) => s.seat),
    dispatch(action) { return send({ kind: 'action', action }) ? { ok: true, pending: true } : { ok: false, error: 'Reconnecting to the game…' }; },
    // `home`: what this player's Home Base brings with the investigators they have in it now (game/profile.js onlineHome).
    takeSeat: (seat, character, home = null) => send({ kind: 'seat', seat, character, home }),
    botSeat: (seat, character, home = null) => send({ kind: 'botSeat', seat, character, home }),
    leaveSeat: (seat, home = null) => send({ kind: 'leaveSeat', seat, home }),
    // The host: who sits in the van.
    toc: (members, home = null) => send({ kind: 'toc', members, home }),
    settings: (s) => send({ kind: 'settings', ...s }),
    start: () => send({ kind: 'start' }),
    voteSkip: () => send({ kind: 'voteSkip' }),
    // Going on purpose: the room needn't wait for us.
    close() { finish(); send({ kind: 'leave' }); ws?.close(); ws = null; },
  };
}
