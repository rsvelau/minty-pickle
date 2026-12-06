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

// url: ws://host/play. join: { create: true } or { code }. Handlers: onRoom(room), onUpdate(state, events, by) (by:
// who acted, { seat, bot, type }; the handler shows it, then calls session.show(state) — the game the screen is on may
// run behind the server's while a bot's moves play out: app/online.js),
// onEnd(results), onError(error, fatal), onClose().
// playback: true when the handler decides when each update is shown (calls show); else state follows the server.
export function connectOnline({ url, name, join, id = clientId(), WebSocketImpl = globalThis.WebSocket, playback = false,
  onRoom = () => {}, onUpdate = () => {}, onEnd = () => {}, onError = () => {}, onClose = () => {} }) {
  let state = null, room = null, you = null, code = join.code ?? null, seq = -1;
  const ws = new WebSocketImpl(url);
  const send = (msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  ws.onopen = () => send(join.create ? { kind: 'create', clientId: id, name, rulesVersion: RULES_VERSION } : { kind: 'join', code, clientId: id, name, rulesVersion: RULES_VERSION });
  ws.onmessage = (ev) => {
    let msg; try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch { return; }
    if (msg.kind === 'welcome') { you = msg.you; code = msg.code; } else if (msg.kind === 'room') { room = msg.room; onRoom(room); } else if (msg.kind === 'update' && msg.seq > seq) { seq = msg.seq; if (!playback) state = msg.state; onUpdate(msg.state, msg.events ?? [], msg.by ?? null); } else if (msg.kind === 'end') onEnd(msg.results); else if (msg.kind === 'error') onError(msg.error, !!msg.fatal);
  };
  ws.onclose = () => onClose();
  return {
    get state() { return state; },
    // The game state the screen now shows (online.js plays updates out at the player's bot speed).
    show(s) { state = s; },
    get room() { return room; },
    get you() { return you; },
    get code() { return code; },
    // The seats this player holds.
    mySeats: () => (room?.seats ?? []).filter((s) => s?.owner === you && !s.bot).map((s) => s.seat),
    dispatch(action) { send({ kind: 'action', action }); return { ok: true, pending: true }; },
    takeSeat: (seat, character) => send({ kind: 'seat', seat, character }),
    botSeat: (seat, character) => send({ kind: 'botSeat', seat, character }),
    leaveSeat: (seat) => send({ kind: 'leaveSeat', seat }),
    settings: (s) => send({ kind: 'settings', ...s }),
    start: () => send({ kind: 'start' }),
    voteSkip: () => send({ kind: 'voteSkip' }),
    close: () => ws.close(),
  };
}
