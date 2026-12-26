// All the rooms on one host (the local server; on Cloudflare each room is its own object: server/worker.js), and the first message of a connection (server/room.js is one room).
//
// A connection's first message creates a room or joins one:
//   { kind: 'create', clientId, name, rulesVersion }
//   { kind: 'join', code, clientId, name, rulesVersion }
// clientId is the client's own secret (kept on the device: rejoining with it after a drop gets the seat back).
// Everything after that goes to the room. A room no one has been in for ROOM_IDLE_MS is closed.
import { createRoom } from './room.js';

export const ROOM_IDLE_MS = 30 * 60_000;
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0, 1: read aloud without mistakes

export const okId = (id) => typeof id === 'string' && id.length >= 8 && id.length <= 64;
// How a connection ends when the same player opens the game somewhere else: it must not try to come back.
export const REPLACED = 4001;

export function createRooms({ makeBoard, layouts = [], random = Math.random, now = Date.now, botPace = null, setTimer, clearTimer }) {
  const rooms = new Map();   // code → { room, sockets: Map(clientId → { send, end }), emptySince }
  const newCode = () => {
    for (;;) {
      const code = Array.from({ length: 5 }, () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]).join('');
      if (!rooms.has(code)) return code;
    }
  };

  // A new connection. `send(message)` delivers to it; `end(code)` closes it. Returns { receive(message), close() }.
  function connect(send, end = () => {}) {
    let entry = null;
    let clientId = null;
    const fail = (error) => { send({ kind: 'error', error, fatal: true }); end(1000); };
    return {
      receive(msg) {
        if (!msg || typeof msg !== 'object') return;
        if (!entry) {
          if (!okId(msg.clientId)) return fail('bad client id');
          if (msg.kind === 'create') {
            const code = newCode();
            const e = { sockets: new Map(), emptySince: null };
            e.room = createRoom({ code, makeBoard, layouts, random, now, botPace, setTimer, clearTimer, send: (id, m) => e.sockets.get(id)?.send(m) });
            rooms.set(code, e);
            entry = e;
          } else if (msg.kind === 'join') {
            entry = rooms.get(String(msg.code ?? '').trim().toUpperCase()) ?? null;
            if (!entry) return fail('no game with that code');
          } else return fail('create or join a room first');
          clientId = msg.clientId;
          entry.sockets.get(clientId)?.end(REPLACED);
          entry.sockets.set(clientId, { send, end });
          entry.emptySince = null;
          if (!entry.room.join(clientId, msg)) { entry.sockets.delete(clientId); entry = null; clientId = null; end(1000); }
          return;
        }
        entry.room.receive(clientId, msg);
      },
      close() {
        if (!entry) return;
        // Only this connection's: a newer one for the same client (a reconnect) keeps the seat.
        if (entry.sockets.get(clientId)?.send !== send) return;
        entry.sockets.delete(clientId);
        entry.room.leave(clientId);
        if (entry.room.empty()) entry.emptySince = now();
      },
    };
  }

  return {
    connect,
    // Every second or so: bots step in for dropped players; long-empty rooms close.
    tick() {
      for (const [code, e] of rooms) {
        e.room.tick();
        if (e.emptySince != null && now() - e.emptySince > ROOM_IDLE_MS) { e.room.dispose(); rooms.delete(code); }
      }
    },
    get size() { return rooms.size; },
    room: (code) => rooms.get(code)?.room ?? null,
  };
}
