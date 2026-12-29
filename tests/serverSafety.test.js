// The online game against the real world: tampered investigators and actions, the Skull difficulty, phones that drop out
// of the lobby, players who leave, rooms that nap, and the browser finding its own way back (docs/ONLINE.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { RULES_VERSION } from '../src/game/rules.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { MONSTER_BY_ID, SKULL } from '../src/game/cards/monsters.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { createRoom, actorSeat, DROP_GRACE_MS, LOBBY_GRACE_MS } from '../server/room.js';
import { cleanInvestigator } from '../server/investigator.js';
import { startServer } from '../server/node.js';
import { connectOnline, retryDelay } from '../src/net/remoteSession.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const makeBoard = () => createBoard(gridFromMap(MAP).grid);
const ch = (id) => JSON.parse(JSON.stringify(CHARACTER_BY_ID[id]));
const A = 'client-ada-0001', B = 'client-bo-00002';

function table({ seats = { [A]: 'mikey', [B]: 'dylan' }, random } = {}) {
  let t = 1_000_000;
  const sent = [];
  const opts = { code: 'ABCDE', makeBoard, now: () => t, send: (id, m) => sent.push([id, m]), ...(random ? { random } : {}) };
  const room = createRoom(opts);
  Object.keys(seats).forEach((id, k) => { room.join(id, { name: id, rulesVersion: RULES_VERSION }); if (!k) room.receive(id, { kind: 'settings', players: Object.keys(seats).length }); });
  Object.entries(seats).forEach(([id, c], seat) => room.receive(id, { kind: 'seat', seat, character: ch(c) }));
  return { room, sent, opts, add: (ms) => { t += ms; }, errors: () => sent.filter(([, m]) => m.kind === 'error').map(([, m]) => m.error) };
}

test('an investigator from a browser: only what the rules know comes through', () => {
  // Every real one comes through whole.
  for (const id of ['mikey', 'dylan', 'monica', 'susan']) assert.deepEqual(cleanInvestigator(ch(id)).stats, ch(id).stats);
  for (let seed = 1; seed <= 300; seed++) {
    const c = generateSurvivor(seed, 1 + (seed % 6), { rescued: seed % 2 === 0 });
    const got = cleanInvestigator(JSON.parse(JSON.stringify(c)));
    for (const k of ['id', 'name', 'short', 'model', 'template', 'stats', 'quirks', 'synergies', 'recipes']) assert.deepEqual(got[k], c[k], `${c.name}: ${k}`);
  }
  const sv = generateSurvivor(5, 2);
  assert.equal(cleanInvestigator({ ...sv, stats: { ...sv.stats, fighting: 'SSS' } }), null, 'no such grade');
  assert.equal(cleanInvestigator({ ...sv, stats: { fighting: 'A' } }), null, 'grades missing');
  assert.equal(cleanInvestigator({ ...sv, id: '__proto__ x' }), null);
  assert.equal(cleanInvestigator({ ...sv, demoralized: 2 }), null, 'not fit to play');
  assert.equal(cleanInvestigator({ ...ch('mikey'), stats: Object.fromEntries(Object.keys(sv.stats).map((k) => [k, 'SS'])) }).stats.arcane, 'E', 'a starter is their card');
  const odd = cleanInvestigator({ ...sv, name: '<img src=x onerror=alert(1)>Eve', injuries: { P: 99, M: -4, S: 'x' }, quirks: [{ id: 'constructor' }, { id: 'nope' }], synergies: [{ id: 'gunsmith', grade: 'Z' }], recipes: ['nope', 7], extra: { big: 1 } });
  assert.doesNotMatch(odd.name, /[<>]/);
  assert.deepEqual(odd.injuries, { P: 3, M: 0, S: 0 });
  assert.equal(odd.quirks, undefined);
  assert.equal(odd.synergies, undefined);
  assert.deepEqual(odd.recipes, []);
  assert.equal(odd.extra, undefined);
});

test('the Skull is a difficulty online: the monster is a Skull one', () => {
  for (let k = 0; k < 8; k++) {
    const T = table({ random: () => (k + 0.5) / 8 });
    T.room.receive(A, { kind: 'settings', stars: SKULL });
    assert.equal(T.room.info().settings.stars, SKULL);
    T.room.receive(A, { kind: 'start' });
    assert.equal(MONSTER_BY_ID[T.room.state.mystery.monster].stars, SKULL);
  }
});

test('malformed actions are refused, and the game stands as it was', () => {
  const T = table();
  T.room.receive(A, { kind: 'start' });
  const logged = console.error;
  console.error = () => {};
  try {
    for (const type of ['scout', 'move', 'walk', 'use', 'craft', 'slot', 'give', 'answer', 'choose', 'event', 'strike', 'setDie', 'synergy']) {
      for (const junk of [null, -1, 1e9, 'x', {}, [], { a: { b: null } }]) {
        T.room.receive(A, { kind: 'action', action: { type, card: junk, cell: junk, index: junk, target: junk, to: junk, path: junk, dice: junk, id: junk } });
        assert.ok(T.room.state.players.length === 2);
      }
    }
  } finally { console.error = logged; }
  assert.ok(['scouting', 'idle'].includes(T.room.state.phase), T.room.state.phase);
});

test('the lobby: a dropped phone keeps its seat for two minutes; leaving on purpose gives it up at once', () => {
  const T = table();
  T.room.leave(A);   // the host goes off to send the code
  assert.equal(T.room.info().host, 'p1');
  assert.equal(T.room.info().seats[0].character.id, 'mikey');
  assert.equal(T.room.nextTick(), 1_000_000 + LOBBY_GRACE_MS);
  T.room.join(A, { name: 'Ada', rulesVersion: RULES_VERSION });
  assert.equal(T.room.info().host, 'p1', 'back, and still the host');
  T.room.leave(A);
  T.add(LOBBY_GRACE_MS + 1);
  T.room.tick();
  assert.equal(T.room.info().host, 'p2', 'gone too long');
  assert.equal(T.room.info().seats[0], null);
  T.room.receive(B, { kind: 'leave' });
  assert.equal(T.room.info().seats[1], null);
});

test('leaving a game on purpose: a bot takes over at once, and hanging up afterwards changes nothing', () => {
  const T = table();
  T.room.receive(A, { kind: 'start' });
  assert.equal(actorSeat(T.room.state), 0);
  T.room.receive(A, { kind: 'leave' });
  assert.notEqual(T.room.state.scouting?.at, 0, 'the bot picked');
  T.room.leave(A);
  assert.ok(T.room.info().dropped.includes(0));
});

test('a nap: the room comes back with the same game, votes and numbering, and its players still connected', () => {
  const T = table();
  T.room.receive(A, { kind: 'start' });
  T.room.receive(A, { kind: 'action', action: { type: 'scout', card: 0 } });
  const saved = JSON.parse(JSON.stringify(T.room.persist()));
  const room = createRoom(T.opts);
  assert.equal(room.restore(saved, { connected: [A, B] }), true);
  assert.deepEqual(room.state, T.room.state);
  assert.deepEqual(room.info(), T.room.info());
  T.sent.length = 0;
  room.receive(B, { kind: 'action', action: { type: 'scout', card: 0 } });
  const up = T.sent.find(([id, m]) => id === A && m.kind === 'update')[1];
  assert.equal(up.seq, saved.seq + 1, 'screens ignore an update numbered below the last one they saw');
  // A restart instead: nobody is connected, and their grace runs from now.
  const cold = createRoom(T.opts);
  cold.restore(saved);
  assert.ok(cold.empty());
  assert.equal(cold.nextTick(), 1_000_000 + DROP_GRACE_MS);
  // Saved under other rules: refused.
  assert.equal(createRoom(T.opts).restore({ ...saved, rulesVersion: RULES_VERSION - 1 }), false);
});

test('a nap across the Ushi-Oni\'s evidence swap (2026-12-29): the hunt comes back on its current cards', () => {
  const T = table();
  T.room.receive(A, { kind: 'start' });
  const saved = JSON.parse(JSON.stringify(T.room.persist()));
  saved.state.mystery.monster = 'ushi-oni';
  saved.state.mystery.deck = [['observation', 'HF'], ['lair', 'HC'], ['observation', 'WT'], ['observation', 'CP']].map(([kind, code]) => ({ kind, code }));
  const room = createRoom(T.opts);
  assert.equal(room.restore(saved, { connected: [A, B] }), true);
  assert.deepEqual(room.state.mystery.deck.map((c) => c.code), ['BN', 'HC', 'WT', 'CP']);
});

test('the browser finds its own way back after a drop, and stops when told to', async () => {
  assert.ok(retryDelay(0) < 1000 && retryDelay(20) <= 8000);
  const srv = await startServer(0);
  const until = async (fn) => { for (let k = 0; k < 300; k++) { if (fn()) return; await new Promise((r) => { setTimeout(r, 20); }); } throw new Error(`timed out: ${fn}`); };
  try {
    const url = `ws://localhost:${srv.port}/play`;
    const socks = [], log = [];
    class Spy extends WebSocket { constructor(u) { super(u); socks.push(this); } }
    const open = (join) => connectOnline({ url, name: 'Ada', id: A, WebSocketImpl: Spy, join, onDrop: () => log.push('drop'), onBack: () => log.push('back'), onClose: (why) => log.push(why), onError: (e) => log.push(e) });
    const a = open({ create: true });
    await until(() => a.room);
    a.settings({ players: 1 });
    a.takeSeat(0, ch('mikey'));
    a.start();
    await until(() => a.state);
    const { you, code } = a;
    socks[0].close();                       // the line goes
    await until(() => log.includes('back'));
    await until(() => a.state?.scouting);
    assert.deepEqual(log, ['drop', 'back']);
    assert.deepEqual([a.you, a.code], [you, code]);
    a.dispatch({ type: 'scout', card: 0 });
    await until(() => !a.state.scouting);    // the controls work again
    // The same player opens it in another tab: this one stops, for good.
    const b = open({ code });
    await until(() => log.includes('replaced'));
    assert.equal(b.you ?? you, you);
    b.close();
    const lost = open({ code: 'ZZZZZ' });
    await until(() => log.includes('lost'));
    assert.ok(log.includes('no game with that code'));
    assert.equal(lost.code, 'ZZZZZ');
  } finally { await srv.close(); }
});
