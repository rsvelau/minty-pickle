// Home Base in an online night (server/room.js, game/profile.js onlineHome and finishOnlineGame): each player's
// Armory pieces, the host's van, the bases' synergies and recipes, and what everyone takes home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { verifyReplay } from '../src/game/replay.js';
import { RULES_VERSION } from '../src/game/rules.js';
import { newProfile, finishOnlineGame, onlineHome, takeSurvivor } from '../src/game/profile.js';
import { addToRoster, findInRoster } from '../src/game/roster.js';
import { pickPile } from '../src/game/home/gear.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { createRoom } from '../server/room.js';
import { cleanHome } from '../server/investigator.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const makeBoard = () => createBoard(gridFromMap(MAP).grid);
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const survivor = (id, stats, more = {}) => ({ id, name: id, stats: { fighting: 'C', marksmanship: 'C', arcane: 'C', alchemy: 'C', engineering: 'C', sleuthing: 'C', speed: 'C', faith: 'C', ...stats }, ...more });
const copy = (x) => JSON.parse(JSON.stringify(x));
const piece = (cardId, more = {}) => ({ cardId, quality: 0, state: 'known', ...more });

// Ada (the host: a van member, a synergy at the Guard Post...) and Bo, each with their own base and Mikey.
function twoBases() {
  const a = newProfile('Ada'), b = newProfile('Bo');
  addToRoster(a.roster, survivor('scout', { sleuthing: 'S', faith: 'A' }));
  a.home.equipped.mikey = piece(CARDS[0], { quality: 1 });
  b.home.equipped.mikey = piece(CARDS[1], { curse: 'numb' });
  b.home.equipped.dylan = piece(CARDS[0]);
  return { a, b };
}
const CARDS = EQUIPMENT_CARDS.filter((c) => !c.unique && !c.keepsake).slice(0, 2).map((c) => c.id);

function open(seed, { bots = true } = {}) {
  const got = new Map();
  const room = createRoom({ code: 'HOMES', makeBoard, random: rng(seed), now: () => 1e6, send: (id, m) => { const g = got.get(id) ?? { errors: [] }; got.set(id, g); if (m.kind === 'error') g.errors.push(m.error); else g[m.kind] = m; } });
  const { a, b } = twoBases();
  const seat = (id, prof, k, who, mine, van = [], kind = 'seat') => room.receive(id, { kind, seat: k, character: copy(findInRoster(prof.roster, who)), home: onlineHome(prof, mine, van) });
  room.join('ada-client', { name: 'Ada', rulesVersion: RULES_VERSION });
  room.join('bo-client', { name: 'Bo', rulesVersion: RULES_VERSION });
  room.receive('ada-client', { kind: 'settings', players: 3, stars: 1 });
  seat('ada-client', a, 0, 'mikey', ['mikey'], [], bots ? 'botSeat' : 'seat');
  seat('bo-client', b, 1, 'mikey', ['mikey']);
  seat('bo-client', b, 2, 'dylan', ['mikey', 'dylan']);
  room.receive('ada-client', { kind: 'toc', members: [copy(findInRoster(a.roster, 'scout'))], home: onlineHome(a, ['mikey'], ['scout']) });
  return { room, got, a, b };
}

test('everyone brings their own Armory piece, the host fills the van, and the night still replays', () => {
  const { room, got } = open(3);
  const info = got.get('bo-client').room.room;
  assert.deepEqual(info.toc.map((c) => c.id), ['scout']);
  assert.deepEqual(info.seats.slice(0, 3).map((s) => s.gear?.id), [CARDS[0], CARDS[1], CARDS[0]]);
  room.receive('ada-client', { kind: 'start' });
  const st = room.state;
  assert.deepEqual(st.players.map((p) => p.inventory.equipment.filter((e) => e.from === 'Armory').map((e) => [e.id, e.quality ?? 0])), [[[CARDS[0], 1]], [[CARDS[1], 0]], [[CARDS[0], 0]]]);
  assert.equal(new Set(st.home.loadout).size, 3, 'two Mikeys, two pieces');
  assert.ok(st.characters['s1:mikey'].quirks.some((q) => q.id === 'numb'), 'the Cursed piece\'s quirk, for this night');
  assert.ok(!(st.characters['s0:mikey'].quirks ?? []).some((q) => q.id === 'numb'), 'on its holder only');
  assert.deepEqual(st.toc.members, ['t0:scout']);
  assert.equal(st.toc.grades.sleuthing, 'S');
  assert.ok(Array.isArray(st.config.recipes));
  assert.ok(verifyReplay(makeBoard(), copy(st)).ok);
  // Saved and rebuilt (a restart), it is the same room.
  const again = createRoom({ code: 'HOMES', makeBoard, send: () => {} });
  again.restore(copy(room.persist()));
  assert.deepEqual(again.info().toc, room.info().toc);
  assert.deepEqual(again.info().seats, room.info().seats);
});

test('the id players see says nothing of the seed', () => {
  const { room, got } = open(5);
  room.receive('ada-client', { kind: 'start' });
  const seed = room.persist().state.replay.setup.seed;
  const seen = JSON.stringify([got.get('bo-client').room, got.get('bo-client').update]);
  assert.ok(!seen.includes(seed.toString(36)) && !seen.includes(String(seed)));
});

test('only the host fills the van and Pings; nobody hunts and sits in it at once', () => {
  const { room, got, a, b } = open(7, { bots: false });
  room.receive('bo-client', { kind: 'toc', members: [copy(findInRoster(b.roster, 'monica'))] });
  assert.match(got.get('bo-client').errors.at(-1), /only the host/);
  assert.deepEqual(room.info().toc.map((c) => c.id), ['scout']);
  room.receive('ada-client', { kind: 'seat', seat: 0, character: copy(findInRoster(a.roster, 'scout')), home: onlineHome(a, ['scout']) });
  assert.deepEqual(room.info().toc, [], 'out of the van, onto the hunt');
  const other = open(7, { bots: false });
  other.room.receive('ada-client', { kind: 'start' });
  while (other.room.state.phase === 'scouting') {
    const who = other.room.state.scouting.order[other.room.state.scouting.at] === 0 ? 'ada-client' : 'bo-client';
    assert.ok(other.room.receive(who, { kind: 'action', action: { type: 'scout', card: 0 } }));
  }
  const first = other.room.state.cur;
  if (first === 0) { other.room.receive('ada-client', { kind: 'action', action: { type: 'ping', cell: 0 } }); assert.match(other.got.get('ada-client').errors.at(-1), /recharging/); other.room.state.cur = 1; }
  other.room.receive('bo-client', { kind: 'action', action: { type: 'ping', cell: 0 } });
  assert.match(other.got.get('bo-client').errors.at(-1), /only the host can Ping/);
});

test('what the bases do for the team: the best grade of each synergy, every recipe unlocked', () => {
  const { room } = open(9);
  const at = (id, k, character, home) => room.receive(id, { kind: id === 'ada-client' ? 'botSeat' : 'seat', seat: k, character, home });
  const mikey = copy(findInRoster(newProfile('x').roster, 'mikey'));
  at('ada-client', 0, mikey, { gear: [], synergies: { handloader: 'A', pilgrimage: 'S' }, recipes: ['equipment'] });
  at('bo-client', 1, mikey, { gear: [], synergies: { handloader: 'SS' }, recipes: ['resurrect'] });
  room.receive('ada-client', { kind: 'start' });
  assert.deepEqual(room.state.home.synergies, { handloader: 'SS', pilgrimage: 'S' });
  assert.deepEqual([...room.state.config.recipes].sort(), ['equipment', 'resurrect']);
});

test('a tampered Home Base: only real cards, curses, synergies and recipes come through', () => {
  assert.equal(cleanHome(null), null);
  assert.equal(cleanHome('x'), null);
  assert.deepEqual(cleanHome({ gear: 'no', synergies: null, recipes: { a: 1 } }), { gear: [], synergies: {}, recipes: [] });
  const h = cleanHome({
    gear: [{ character: 'mikey', id: CARDS[0], quality: 99, curse: '__proto__', damage: 500 }, { character: 'dylan', id: 'nuke' }, { character: '<b>', id: CARDS[0] }, null],
    synergies: { handloader: 'Z', pilgrimage: 'A', 'field-medic': 'SS', constructor: 'A' },
    recipes: ['equipment', 'nonsense', 'toString', 'equipment'],
  });
  assert.deepEqual(h, { gear: [{ character: 'mikey', id: CARDS[0], quality: 2 }], synergies: { pilgrimage: 'A' }, recipes: ['equipment'] });
});

test('a base sends what it would send on a hunt, and isn\'t changed by it', () => {
  const { a } = twoBases();
  const before = JSON.stringify(a);
  const h = onlineHome(a, ['mikey'], ['scout']);
  assert.equal(JSON.stringify(a), before);
  assert.deepEqual(h.gear.map((g) => [g.character, g.id, g.quality]), [['mikey', CARDS[0], 1]]);
  a.operation = { squad: ['mikey'] };
  assert.deepEqual(onlineHome(a, ['mikey']).gear, [], 'away on an Operation: the piece is with them there');
});

const found = Array.from({ length: 9 }, (_, k) => ({ id: CARDS[k % 2], quality: k % 3 === 0 ? 1 : 0 }));
const results = (more = {}) => ({
  gameId: 'online-HOMES-1', won: true, stars: 1, monster: 'The Barghest', survivor: null, pile: { seed: 77, found }, toc: { owner: 'p1', members: ['scout'] },
  players: [
    { seat: 0, owner: 'p1', character: 'mikey', injuries: { P: 1, M: 0, S: 0 }, dead: false, obols: 1, dropped: false, gear: { id: CARDS[0], held: true } },
    { seat: 1, owner: 'p2', character: 'mikey', injuries: { P: 0, M: 0, S: 0 }, dead: false, obols: 0, dropped: false, gear: { id: CARDS[1], held: false } },
    { seat: 2, owner: 'p2', character: 'dylan', injuries: { P: 0, M: 0, S: 0 }, dead: false, obols: 0, dropped: false, gear: { id: CARDS[0], held: true } },
  ], ...more,
});

test('a win: the same pile for everyone, each picking into their own Armory; a piece lost in play comes home Broken', () => {
  const { a, b } = twoBases();
  findInRoster(a.roster, 'scout').injuries = { P: 1, M: 0, S: 0 };
  a.home.assign.scout = 'watch';
  const ra = finishOnlineGame(a, results(), 'p1'), rb = finishOnlineGame(b, results(), 'p2');
  assert.equal(ra.pile.cards.length, 9);
  assert.deepEqual(ra.pile.cards, rb.pile.cards);
  assert.ok(pickPile(a, ra.pile, 4).ok);
  assert.ok(pickPile(b, rb.pile, 4).ok, 'the same card, a copy each');
  assert.ok(a.home.armory.length && b.home.armory.length);
  assert.ok(a.home.equipped.mikey && b.home.equipped.dylan, 'held at the end: as they left');
  assert.equal(b.home.equipped.mikey, undefined);
  assert.ok(b.home.armory.some((c) => c.cardId === CARDS[1] && c.state === 'broken'));
  assert.equal(findInRoster(a.roster, 'scout').injuries.P, 1, 'the van is a seat: no healing');
  assert.equal(a.home.assign.scout, undefined, 'one assignment each: off the Watch');
  assert.equal(finishOnlineGame(a, results(), 'p1'), null, 'settled once');
});

test('a loss: no pile; a wiped team\'s pieces are Broken, a changed one is left alone', () => {
  const { a, b } = twoBases();
  const lost = results({ won: false, pile: undefined });
  for (const p of lost.players) { p.dead = true; p.gear.held = true; }
  a.home.equipped.mikey = piece(CARDS[1]);   // changed since (they came back after a reload): not the one in the game
  const ra = finishOnlineGame(a, lost, 'p1');
  assert.equal(ra.pile, undefined);
  assert.equal(a.home.equipped.mikey.cardId, CARDS[1]);
  finishOnlineGame(b, lost, 'p2');
  assert.deepEqual(Object.keys(b.home.equipped), []);
});

test('a whole online night with two bases: played out by bots, replayed, and settled on both', () => {
  for (const seed of [11, 12]) {
    const { room, got, a, b } = open(seed);
    room.receive('ada-client', { kind: 'start' });
    room.leave('bo-client', { forGood: true });   // Bo goes: bots finish the night
    assert.equal(room.phase, 'over');
    assert.ok(verifyReplay(makeBoard(), copy(room.persist().state)).ok);
    const r = copy(got.get('ada-client').end.results);
    assert.equal(!!r.pile, r.won);
    assert.deepEqual(r.toc, { owner: 'p1', members: ['scout'] });
    assert.ok(r.players.every((p) => typeof p.gear.held === 'boolean'));
    assert.ok(finishOnlineGame(a, r, 'p1'));
    assert.ok(finishOnlineGame(b, r, 'p2'));
    assert.equal(findInRoster(b.roster, 'mikey').demoralized, 3);
    assert.equal(findInRoster(b.roster, 'mikey').quirks, undefined, 'the curse stays on the card');
  }
});

test('survivors brought to safety: a copy for everyone on a win, by the server\'s word; a Resurrect\'s quirk comes home', () => {
  const { room, got, a, b } = open(21);
  room.receive('ada-client', { kind: 'start' });
  // The night ends won, with one survivor in the van, one lost, and Dylan brought back from the dead along the way.
  const st = room.state;
  st.rescues = [{ id: 'sv1', status: 'safe', name: 'Joan', character: generateSurvivor(5, 1, { rescued: true }) }, { id: 'sv2', status: 'dead', name: 'Al', character: generateSurvivor(6, 1, { rescued: true }) }];
  st.characters['s2:dylan'].quirks = [...(st.characters['s2:dylan'].quirks ?? []), { id: 'hoarder', from: 'death', at: st.gameId }];
  const joan = st.rescues[0].character;
  assert.ok(!JSON.stringify(got.get('bo-client').update).includes(joan.id), 'not shown in full before the end');
  room.leave('bo-client', { forGood: true });
  const r = copy(got.get('ada-client').end.results);
  assert.deepEqual(r.rescued.map((c) => c.id).filter((id) => id === joan.id), r.won ? [joan.id] : []);
  assert.deepEqual(r.players[2].quirks?.map((q) => q.id), ['hoarder']);
  assert.ok(!r.players[1].quirks, 'not the Cursed piece\'s');
  // Settled on each profile, from a won night.
  const won = results({ rescued: [joan] });
  won.players[2].quirks = r.players[2].quirks;
  finishOnlineGame(a, copy(won), 'p1'); finishOnlineGame(b, copy(won), 'p2');
  for (const p of [a, b]) {
    assert.equal(p.pending.survivor.id, joan.id);
    assert.ok(takeSurvivor(p).ok);
    assert.ok(findInRoster(p.roster, joan.id));
  }
  assert.deepEqual(findInRoster(b.roster, 'dylan').quirks.map((q) => q.id), ['hoarder']);
  const c = twoBases().b, lost = results({ won: false, pile: undefined, rescued: [joan] });
  lost.players[2].quirks = r.players[2].quirks; lost.players[2].dropped = true;
  finishOnlineGame(c, lost, 'p2');
  assert.equal(c.pending?.survivor ?? null, null, 'a loss: no one joins');
  assert.equal(findInRoster(c.roster, 'dylan').quirks, undefined, 'dropped: it never really died');
});
