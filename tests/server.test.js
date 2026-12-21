// The online game server (server/room.js, server/rooms.js, server/node.js) and its client (src/net/remoteSession.js):
// lobby, seats, who may act, bots for empty and dropped seats, voting past an idle player, rebuilding a room from its
// replay, and each player's campaign settling their own investigators.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { makeBot } from '../src/game/bot.js';
import { RULES_VERSION } from '../src/game/rules.js';
import { verifyReplay } from '../src/game/replay.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { newProfile, finishOnlineGame, leaveOnlineGame } from '../src/game/profile.js';
import { findInRoster } from '../src/game/roster.js';
import { createRooms } from '../server/rooms.js';
import { createRoom, actorSeat, IDLE_MS, DROP_GRACE_MS, BOT_PACE } from '../server/room.js';
import { startServer } from '../server/node.js';
import { connectOnline } from '../src/net/remoteSession.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const LAYOUTS = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.layouts.json', import.meta.url))).seeds;
const makeBoard = (layout) => createBoard(gridFromMap(layout == null ? MAP : mapWithLayout(MAP, layout)).grid);
const ch = (id) => JSON.parse(JSON.stringify(CHARACTER_BY_ID[id]));

// A seeded random, and a clock the test moves.
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
function world(seed = 1) {
  let t = 1_000_000;
  const clock = { now: () => t, add: (ms) => { t += ms; } };
  const rooms = createRooms({ makeBoard, layouts: LAYOUTS, random: seeded(seed), now: clock.now });
  return { rooms, clock };
}
// A test client: a connection that keeps everything it is sent.
function client(rooms, id, name) {
  const c = { id, name, inbox: [], state: null, room: null, you: null, code: null, results: null, errors: [] };
  c.conn = rooms.connect((m) => {
    c.inbox.push(m);
    if (m.kind === 'welcome') { c.you = m.you; c.code = m.code; }
    if (m.kind === 'room') c.room = m.room;
    if (m.kind === 'update') c.state = m.state;
    if (m.kind === 'end') c.results = m.results;
    if (m.kind === 'error') c.errors.push(m.error);
  });
  c.send = (m) => c.conn.receive(m);
  c.hello = (kind, code) => c.send({ kind, code, clientId: id, name, rulesVersion: RULES_VERSION });
  return c;
}
// A room: the host makes it, the others join; seats as given ([owner client, character id, bot?]).
function lobby({ seed = 1, players = 4, seating }) {
  const w = world(seed);
  const host = client(w.rooms, 'client-host-0001', 'Ada');
  host.hello('create');
  const others = [client(w.rooms, 'client-guest-0002', 'Bo'), client(w.rooms, 'client-guest-0003', 'Cy')];
  for (const o of others) o.hello('join', host.code);
  const all = [host, ...others];
  host.send({ kind: 'settings', players, stars: 1 });
  seating.forEach(([who, id, bot], k) => all[who].send({ kind: bot ? 'botSeat' : 'seat', seat: k, character: ch(id) }));
  return { ...w, host, others, all, room: w.rooms.room(host.code) };
}
// Each human client plays its own seats with a bot brain, from what it is sent, until the night ends.
function playOut(clients, room, maxSteps = 20000) {
  const brains = new Map(clients.map((c) => [c.id, makeBot(makeBoard(c.room.layout), { expert: true })]));
  for (let k = 0; k < maxSteps && !clients[0].results; k++) {
    const seat = actorSeat(clients[0].state);
    const owner = clients.find((c) => c.room.seats[seat]?.owner === c.you && !c.room.seats[seat].bot);
    if (!owner) { room.tick(); continue; }
    const before = owner.errors.length;
    owner.send({ kind: 'action', action: brains.get(owner.id).act(owner.state) ?? { type: 'end' } });
    if (owner.errors.length > before) owner.send({ kind: 'action', action: { type: 'end' } });
  }
}

test('a full online night: two players and two bot seats see the same game to the end; the server replays it', () => {
  const L = lobby({ seed: 3, seating: [[0, 'mikey'], [1, 'mikey'], [0, 'monica', true], [1, 'susan']] });
  const [ada, bo] = L.all;
  // Both brought a Mikey: in the game they are two investigators.
  L.host.send({ kind: 'start' });
  assert.equal(L.room.phase, 'playing');
  assert.deepEqual(L.room.state.players.map((p) => p.character), ['s0:mikey', 's1:mikey', 's2:monica', 's3:susan']);
  assert.equal(ada.state.replay, undefined);                        // players never get the record (its seed)
  playOut([ada, bo], L.room);
  assert.ok(ada.results, 'the game ended');
  assert.deepEqual(ada.state, bo.state);                            // everyone saw the same night
  assert.deepEqual(ada.results, bo.results);
  assert.ok(verifyReplay(makeBoard(L.room.info().layout), L.room.state).ok);
  assert.deepEqual(ada.results.players.map((p) => [p.owner, p.character]), [['p1', 'mikey'], ['p2', 'mikey'], ['p1', 'monica'], ['p2', 'susan']]);
});

test('who may act: only the seat that must act, by its holder; settings are fixed; the lobby has rules', () => {
  const L = lobby({ seating: [[0, 'mikey'], [1, 'dylan']], players: 2 });
  const [ada, bo, cy] = L.all;
  bo.send({ kind: 'start' });
  assert.match(bo.errors.at(-1), /only the host/);
  ada.send({ kind: 'seat', seat: 1, character: ch('monica') });
  assert.match(ada.errors.at(-1), /taken/);
  cy.send({ kind: 'settings', players: 4 });
  assert.match(cy.errors.at(-1), /only the host/);
  ada.send({ kind: 'start' });
  // Scouting starts with P1 (Ada's): Bo may not act for it; nor may anyone change a setting.
  bo.send({ kind: 'action', action: { type: 'scout', card: 0 } });
  assert.match(bo.errors.at(-1), /Mikey's decision/);
  ada.send({ kind: 'action', action: { type: 'setting', key: 'markerSight', value: false } });
  assert.match(ada.errors.at(-1), /fixed/);
  ada.send({ kind: 'action', action: { type: 'scout', card: 0 } });
  assert.equal(L.room.state.scouting?.at ?? 99, 1);                 // Ada took her card; Bo's pick now
  // Late joiners can't come into a game under way.
  const late = client(L.rooms, 'client-late-0009', 'Di');
  late.hello('join', ada.code);
  assert.match(late.errors.at(-1), /already started/);
});

test('a dropped player: a bot steps in after the grace, they are marked dropped, and they get their seat back', () => {
  const L = lobby({ seating: [[0, 'mikey'], [1, 'dylan']], players: 2 });
  const [ada, bo] = L.all;
  ada.send({ kind: 'start' });
  ada.send({ kind: 'action', action: { type: 'scout', card: 0 } });  // Bo's pick next
  bo.conn.close();
  L.rooms.tick();
  assert.equal(L.room.state.scouting.at, 1, 'within the grace, the seat waits');
  L.clock.add(DROP_GRACE_MS + 1);
  L.rooms.tick();
  assert.ok(L.room.state.phase !== 'scouting', 'a bot picked for Bo');
  assert.ok(L.room.info().dropped.includes(1));
  // Bo comes back on a new connection with the same client id: the seat is theirs again.
  const bo2 = client(L.rooms, bo.id, 'Bo');
  bo2.hello('join', ada.code);
  assert.equal(bo2.you, 'p2');
  assert.ok(bo2.state, 'caught up at once');
  // And a stranger can't take it by guessing the public id.
  const thief = client(L.rooms, 'client-thief-0099', 'Eve');
  thief.hello('join', ada.code);
  assert.match(thief.errors.at(-1), /already started/);
});

test('voting past an idle player: only after a minute, by the others, by majority', () => {
  const L = lobby({ seating: [[0, 'mikey'], [1, 'dylan'], [2, 'monica']], players: 3 });
  const [ada, bo, cy] = L.all;
  ada.send({ kind: 'start' });
  // Ada must pick and doesn't.
  bo.send({ kind: 'voteSkip' });
  assert.match(bo.errors.at(-1), /idle a minute/);
  L.clock.add(IDLE_MS + 1);
  ada.send({ kind: 'voteSkip' });
  assert.match(ada.errors.at(-1), /your own decision/);
  bo.send({ kind: 'voteSkip' });
  assert.equal(L.room.state.scouting.at, 0, 'one vote of two is not a majority');
  assert.deepEqual(L.room.info().votes, ['p2']);
  cy.send({ kind: 'voteSkip' });
  assert.notEqual(L.room.state.scouting?.at ?? 1, 0, 'a bot finished Ada\'s pick');
  assert.equal(L.room.info().dropped.includes(0), false, 'skipped, not dropped: no Demoralized');
});

test('rebuilding a room from what it persisted gives the same game', () => {
  const L = lobby({ seed: 5, seating: [[0, 'mikey'], [0, 'dylan', true]], players: 2 });
  L.host.send({ kind: 'start' });
  playOut([L.host], L.room, 60);
  // What a host would keep (a restart, another machine), restored into a fresh room.
  const saved = JSON.parse(JSON.stringify(L.room.persist()));
  const r = createRoom({ code: saved.code, makeBoard, layouts: LAYOUTS, send: () => {} });
  r.restore(saved);
  assert.deepEqual(r.state, L.room.state);
  assert.equal(r.phase, 'playing');
  assert.deepEqual(r.info().seats, L.room.info().seats);
});

test('clients on other rules are turned away; unknown codes too', () => {
  const w = world();
  const old = client(w.rooms, 'client-old-000001', 'Old');
  old.send({ kind: 'create', clientId: old.id, name: 'Old', rulesVersion: RULES_VERSION - 1 });
  assert.match(old.errors.at(-1), /reload to update/);
  const lost = client(w.rooms, 'client-lost-00001', 'Lost');
  lost.hello('join', 'ZZZZZ');
  assert.match(lost.errors.at(-1), /no game with that code/);
});

test('each player settles their own: no survivor for a win, dropped means Demoralized not dead, Obols by owner', () => {
  const a = newProfile('Ada'), b = newProfile('Bo');
  const results = {
    gameId: 'online-ABCDE-x', won: true, stars: 2, monster: 'Werewolf',
    survivor: { id: 'sv-1', name: 'Rosa Park', short: 'Rosa Park', model: 'jpark', template: 'jpark', stats: ch('mikey').stats, survivor: { seed: 1, stars: 2, lean: [] } },
    players: [
      { seat: 0, owner: 'p1', character: 'mikey', injuries: { P: 1, M: 0, S: 0 }, dead: false, obols: 3, dropped: false },
      { seat: 1, owner: 'p2', character: 'mikey', injuries: { P: 3, M: 0, S: 0 }, dead: true, obols: 2, dropped: true },
      { seat: 2, owner: 'p2', character: 'dylan', injuries: { P: 0, M: 0, S: 0 }, dead: true, obols: 0, dropped: false },
    ],
  };
  const ra = finishOnlineGame(a, results, 'p1');
  const rb = finishOnlineGame(b, results, 'p2');
  assert.deepEqual(ra.earned, { carried: 3, bonus: 5 });
  assert.deepEqual(rb.earned, { carried: 2, bonus: 5 });
  assert.equal(ra.survivor, null);                                    // no survivor for a won hunt (2026-12-20)
  assert.deepEqual(findInRoster(a.roster, 'mikey').injuries, { P: 1, M: 0, S: 0 });
  const bm = findInRoster(b.roster, 'mikey');
  assert.equal(bm.down, undefined, 'dropped: the bot\'s death does not count');
  assert.equal(bm.demoralized, 3);
  assert.equal(bm.injuries.P, 2);
  assert.deepEqual(rb.fallen, ['dylan'], 'Bo\'s own Dylan really fell');
  assert.equal(finishOnlineGame(a, results, 'p1'), null, 'settled once');
  // Someone watching, with no investigator in the game, takes nothing home (no survivor).
  const c = newProfile('Cy');
  assert.equal(finishOnlineGame(c, results, 'p3'), null);
  assert.equal(c.roster.characters.length, 4);
  // Leaving on purpose: Demoralized at once.
  leaveOnlineGame(c, ['monica']);
  assert.equal(findInRoster(c.roster, 'monica').demoralized, 3);
});

test('over a real WebSocket: the local server and the browser client', async () => {
  const srv = await startServer(0);
  try {
    const url = `ws://localhost:${srv.port}/play`;
    const waitFor = (fn, ms = 4000) => new Promise((res, rej) => { const t0 = Date.now(); const k = setInterval(() => { const v = fn(); if (v) { clearInterval(k); res(v); } else if (Date.now() - t0 > ms) { clearInterval(k); rej(new Error('timed out')); } }, 20); });
    let started = null;
    const a = connectOnline({ url, name: 'Ada', join: { create: true }, id: 'client-ws-a-0001', onUpdate: (s) => { started = s; } });
    await waitFor(() => a.code && a.room);
    const b = connectOnline({ url, name: 'Bo', join: { code: a.code }, id: 'client-ws-b-0001' });
    await waitFor(() => b.room && b.room.clients.length === 2);
    a.settings({ players: 2 });
    a.takeSeat(0, ch('mikey'));
    b.takeSeat(1, ch('dylan'));
    await waitFor(() => a.room.seats[1]);
    a.start();
    await waitFor(() => started && b.state);
    assert.equal(started.players.length, 2);
    assert.deepEqual(a.mySeats(), [0]);
    a.dispatch({ type: 'scout', card: 0 });
    await waitFor(() => b.state.scouting?.at === 1);
    a.close(); b.close();
  } finally { await srv.close(); }
});

test('bot pacing: a bot acts one action at a time, waiting longer after a roll; updates say who acted', () => {
  const timers = [];
  const setTimer = (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; };
  const clearTimer = (t) => { const k = timers.indexOf(t); if (k >= 0) timers.splice(k, 1); };
  const fire = () => { const t = timers.shift(); t.fn(); return t.ms; };
  const rooms = createRooms({ makeBoard, layouts: LAYOUTS, random: seeded(4), botPace: BOT_PACE, setTimer, clearTimer });
  const host = client(rooms, 'client-pace-host-1', 'Ada');
  host.hello('create');
  host.send({ kind: 'settings', players: 2 });
  host.send({ kind: 'seat', seat: 0, character: ch('mikey') });
  host.send({ kind: 'botSeat', seat: 1, character: ch('dylan') });
  host.send({ kind: 'start' });
  const room = rooms.room(host.code);
  host.send({ kind: 'action', action: { type: 'scout', card: 0 } });  // Ada's pick: now the bot's
  const before = room.state.replay.actions.length;
  assert.equal(timers.length, 1, 'the bot waits for its timer');
  assert.equal(room.state.replay.actions.length, before, 'nothing happens at once');
  assert.equal(fire(), 400);                                          // a short pause first
  assert.equal(room.state.replay.actions.length, before + 1, 'one action per tick');
  const last = host.inbox.filter((m) => m.kind === 'update').at(-1);
  assert.deepEqual(last.by, { seat: 1, bot: true, type: 'scout' });
  // Play on until the bot rolls: the wait after a roll is the long one.
  let waited = 0;
  const brain = makeBot(makeBoard(host.room.layout), { expert: true });
  for (let k = 0; k < 400 && room.state.phase !== 'over'; k++) {
    if (room.state.replay.actions.at(-1).a.type === 'roll' && room.state.replay.actions.at(-1).a.seat === 1) { waited = timers[0].ms; break; }
    if (actorSeat(room.state) === 0) {
      const n = host.errors.length;
      host.send({ kind: 'action', action: brain.act(host.state) ?? { type: 'end' } });
      if (host.errors.length > n) host.send({ kind: 'action', action: { type: 'end' } });
    } else if (timers.length) fire();
  }
  assert.equal(waited, 1300);
  room.dispose();
  assert.equal(timers.length, 0, 'a closed room leaves no timer');
});
