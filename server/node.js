// The game server on this computer (local development): node server/node.js [port]  (default 8787).
// WebSocket at ws://localhost:<port>/play; GET /health says it's up. Online, server/worker.js hosts the same
// rooms on Cloudflare (server/room.js has no networking of its own).
import { createServer } from 'http';
import { readFileSync } from 'fs';
import { WebSocketServer } from 'ws';
import { createRooms } from './rooms.js';
import { BOT_PACE } from './room.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { RULES_VERSION } from '../src/game/rules.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const LAYOUTS = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.layouts.json', import.meta.url))).seeds;
const makeBoard = (layout) => createBoard(gridFromMap(layout == null ? MAP : mapWithLayout(MAP, layout)).grid);

// `pace`: false for bots that act at once (tests).
export function startServer(port = 8787, { pace = true } = {}) {
  const rooms = createRooms({ makeBoard, layouts: LAYOUTS, botPace: pace ? BOT_PACE : null });
  const http = createServer((req, res) => {
    if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, rulesVersion: RULES_VERSION, rooms: rooms.size })); return; }
    res.writeHead(404); res.end();
  });
  const wss = new WebSocketServer({ server: http, path: '/play', maxPayload: 64 * 1024 });
  wss.on('connection', (ws) => {
    const conn = rooms.connect((msg) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)); }, (code) => ws.close(code));
    ws.on('message', (data) => { if (String(data) === 'ping') { ws.send('pong'); return; } let msg; try { msg = JSON.parse(String(data)); } catch { return; } conn.receive(msg); });
    ws.on('close', () => conn.close());
  });
  const timer = setInterval(() => rooms.tick(), 1000);
  return new Promise((resolve) => http.listen(port, () => resolve({
    port: http.address().port, rooms,
    close: () => new Promise((done) => { clearInterval(timer); for (const c of wss.clients) c.terminate(); wss.close(); http.close(() => done()); }),
  })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await startServer(Number(process.argv[2] ?? 8787));
  console.log(`Midnight Shift game server: ws://localhost:${s.port}/play (rules ${RULES_VERSION})`);
}
