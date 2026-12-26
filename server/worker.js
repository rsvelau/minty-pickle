// The game online: a Cloudflare Worker (wrangler.jsonc). It serves the player edition's files, and passes each
// /play connection to its room: one Durable Object per game code, running the same room as the local server
// (server/room.js). docs/ONLINE.md has the whole picture.
//
//   /play?new=1        a new room (the Worker deals the code)
//   /play?code=ABCDE   that room
//   /health            it's up, and its rules version
//
// A room naps (hibernates) whenever nobody has done anything for about ten seconds: its players stay connected, its
// memory goes, and it stops costing anything. So the room is saved after every change, and rebuilt from the save.
/* global WebSocketPair, WebSocketRequestResponsePair */
import { DurableObject } from 'cloudflare:workers';
import MAP from '../src/maps/hawthorn-bend.json';
import LAYOUTS from '../src/maps/hawthorn-bend.layouts.json';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { RULES_VERSION } from '../src/game/rules.js';
import { createRoom, BOT_PACE } from './room.js';
import { ROOM_IDLE_MS, CODE_LETTERS, REPLACED, okId } from './rooms.js';

const makeBoard = (layout) => createBoard(gridFromMap(layout == null ? MAP : mapWithLayout(MAP, layout)).grid);
const MAX_MESSAGE = 64 * 1024;
const MAX_SOCKETS = 16;   // a room holds 8 players; the rest is slack for reconnects
const CODE = new RegExp(`^[${CODE_LETTERS}]{5}$`);
const TAKEN = 409;

const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('');

// Only the game's own page (or one on a developer's machine) may open a connection from a browser.
function fromOurPage(request, url) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;   // not a browser
  try { const o = new URL(origin); return o.host === url.host || ['localhost', '127.0.0.1'].includes(o.hostname); } catch { return false; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') return Response.json({ ok: true, rulesVersion: RULES_VERSION });
    if (url.pathname !== '/play') return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!fromOurPage(request, url)) return new Response('Not from here', { status: 403 });
    const open = (code, fresh) => {
      const to = new URL(url);
      to.search = new URLSearchParams({ code, ...(fresh ? { new: '1' } : {}) });
      return env.ROOMS.getByName(code).fetch(new Request(to, request));
    };
    if (url.searchParams.has('new')) {
      for (let k = 0; k < 5; k++) { const res = await open(newCode(), true); if (res.status !== TAKEN) return res; }
      return new Response('No free code', { status: 503 });
    }
    const code = (url.searchParams.get('code') ?? '').trim().toUpperCase();
    // (A browser can't read a refused connection's reason: a code that can't exist still gets a room to say so.)
    return open(CODE.test(code) ? code : 'none', false);
  },
};

// One game. Who a connection belongs to is kept with the connection itself (its attachment), which outlives a nap.
export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));   // answered without waking the room
    this.room = null;
    this.outdated = false;   // a game saved under older rules, before an update
    this.promised = false;   // the code was dealt to someone who is about to create the room
    this.alarmAt = null;
    this.outbox = [];        // what the room has said since its last save
    const saved = ctx.storage.kv.get('room');
    if (saved) {
      this.emptySince = saved.emptySince;
      this.make(saved.room.code);
      if (!this.room.restore(saved.room, { connected: this.sockets().map((s) => s.id) })) { this.room = null; this.outdated = true; }
    }
  }

  make(code) {
    this.room = createRoom({
      code, makeBoard, layouts: LAYOUTS.seeds, botPace: BOT_PACE,
      send: (id, msg) => this.outbox.push([id, msg]),
      setTimer: (fn, ms) => setTimeout(() => { fn(); this.save(); }, ms),
    });
  }
  // The connections that have said who they are, and are still open.
  sockets() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, id: ws.deserializeAttachment()?.id })).filter((s) => s.id);
  }
  say(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch { /* it has just closed */ } }
  deliver() {
    if (!this.outbox.length) return;
    const to = this.sockets();
    for (const [id, msg] of this.outbox.splice(0)) for (const s of to) if (s.id === id) this.say(s.ws, msg);
  }
  refuse(ws, error) { this.say(ws, { kind: 'error', error, fatal: true }); ws.close(1000); }

  // After every change: keep the room, then tell its players (in that order: Cloudflare holds a message back until what
  // was stored before it is safe, so a crash can never take back a move someone has seen), and wake up when it next
  // needs to do something by itself.
  save() {
    if (!this.room) return;
    this.emptySince = this.room.empty() ? this.emptySince ?? Date.now() : null;
    this.ctx.storage.kv.put('room', { room: this.room.persist(), emptySince: this.emptySince });
    this.deliver();
    const at = Math.min(this.room.nextTick() ?? Infinity, this.emptySince != null ? this.emptySince + ROOM_IDLE_MS : Infinity);
    // (An alarm that comes early does no harm, so a later one never replaces it: fewer writes.)
    if (at < (this.alarmAt ?? Infinity)) { this.alarmAt = at; this.ctx.storage.setAlarm(at); }
  }
  async alarm() {
    this.alarmAt = null;
    if (!this.room || (this.emptySince != null && Date.now() - this.emptySince >= ROOM_IDLE_MS)) {
      this.room?.dispose();
      this.room = null;
      this.outdated = false;
      await this.ctx.storage.deleteAll();
      return;
    }
    this.room.tick();
    this.save();
  }

  async fetch(request) {
    const url = new URL(request.url);
    const fresh = url.searchParams.has('new');
    if (fresh && (this.room || this.outdated || this.promised)) return new Response('Taken', { status: TAKEN });
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response('Full', { status: 503 });
    if (fresh) this.promised = true;
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: null, code: url.searchParams.get('code'), fresh });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return;
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const who = ws.deserializeAttachment();
    if (who.id) this.room?.receive(who.id, msg);
    else this.hello(ws, who, msg);
    this.save();
  }
  // A connection's first message: create the room (its code dealt by the Worker) or join it.
  hello(ws, { code, fresh }, msg) {
    if (!okId(msg.clientId)) return this.refuse(ws, 'bad client id');
    if (msg.kind === 'create' && fresh && !this.room) this.make(code);
    else if (msg.kind !== 'join') return this.refuse(ws, 'create or join a room first');
    this.promised = false;
    if (this.outdated) return this.refuse(ws, 'the game has been updated, and that night can\'t go on: start a new one');
    if (!this.room) return this.refuse(ws, 'no game with that code');
    for (const s of this.sockets()) if (s.id === msg.clientId) { s.ws.serializeAttachment({ id: null }); s.ws.close(REPLACED); }
    ws.serializeAttachment({ id: msg.clientId });
    if (this.room.join(msg.clientId, msg)) return undefined;
    this.deliver();                         // the room has said why
    ws.serializeAttachment({ id: null });
    ws.close(1000);
    if (fresh) this.room = null;            // (nobody ever got in)
    return undefined;
  }

  async webSocketClose(ws) { this.gone(ws); }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const { id } = ws.deserializeAttachment() ?? {};
    ws.serializeAttachment({ id: null });
    // (Unless they are already back on another connection.)
    if (id && this.room && !this.sockets().some((s) => s.id === id)) { this.room.leave(id); this.save(); }
  }
}
