import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUIRKS, QUIRK_BY_ID, QUIRK_MAX, gainQuirk, quirksOf, quirkCandidates, survivorQuirkCount, dealSurvivorQuirks, liveQuirks } from '../src/game/cards/quirks.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { CHARACTER_BY_ID, powerLevel } from '../src/game/cards/characters.js';
import { newRoster, settleGame, revive, reviveWithQuirk, findInRoster } from '../src/game/roster.js';
import { newProfile, beginGame, finishGame, decideFallen } from '../src/game/profile.js';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';

// A stand-in catalogue for the tests (the real one has no live quirks until the designer's review).
const TEST = [
  { id: 'qa', name: 'Quirk A', text: 'A', live: true },
  { id: 'qb', name: 'Quirk B', text: 'B', live: true, excludes: ['qc'] },
  { id: 'qc', name: 'Quirk C', text: 'C', live: true },
  { id: 'qd', name: 'Quirk D', text: 'D', live: true },
  { id: 'qe', name: 'Quirk E', text: 'E', live: true },
];
// Run `fn` with the test quirks live in the catalogue.
function withQuirks(fn) {
  const before = QUIRKS.length;
  QUIRKS.push(...TEST);
  for (const q of TEST) QUIRK_BY_ID[q.id] = q;
  try { return fn(); } finally { QUIRKS.splice(before); for (const q of TEST) delete QUIRK_BY_ID[q.id]; }
}
const seq = (...xs) => { let k = 0; return () => xs[k++ % xs.length]; };
const mulberry = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('the catalogue: the designer\'s 31, priced 3 for a pure drawback and 2 with an upside, a few for the dead only', () => {
  assert.equal(QUIRKS.length, 31);
  for (const q of QUIRKS) assert.ok(Number.isInteger(q.power) && q.power >= -4 && q.power <= 4, q.id);
  // Calibrated from play: helpful quirks add Power, the harshest cost the most; nothing the bots never felt is free
  // unless it has an upside.
  assert.equal(QUIRK_BY_ID.gambler.power, 4);
  assert.ok(QUIRK_BY_ID.numb.power < 0 && QUIRK_BY_ID['light-traveller'].power < 0);
  for (const q of QUIRKS) if (!q.upside) assert.ok(q.power >= 1, q.id);
  for (const gone of ['shaky-hands', 'doubter', 'squeamish', 'skeptic', 'second-guesser', 'conspiracy-theorist', 'afraid-to-be-alone', 'marked', 'loud', 'pacifist', 'technophobe']) assert.ok(!QUIRK_BY_ID[gone], gone);
  assert.ok(QUIRK_BY_ID['non-confrontational'] && QUIRK_BY_ID.dropout);
  const deathOnly = QUIRKS.filter((q) => q.origin === 'death').map((q) => q.id);
  assert.ok(deathOnly.length >= 2 && deathOnly.length <= 4, String(deathOnly));
  assert.ok(liveQuirks('survivor').every((q) => q.origin !== 'death'));
  assert.equal(liveQuirks('death').length, 31);
});

test('quirks lower the Power score: Mikey (8) with a pure drawback is 4, with two 1', () => {
  const mikey = { ...CHARACTER_BY_ID.mikey };
  assert.equal(powerLevel(mikey).score, 8);
  assert.equal(powerLevel({ ...mikey, quirks: [{ id: 'gambler' }] }).score, 4);
  assert.equal(powerLevel({ ...mikey, quirks: [{ id: 'gambler' }, { id: 'heavy-footed' }] }).score, 1);
  assert.equal(powerLevel({ ...mikey, quirks: [{ id: 'gambler' }, { id: 'heavy-footed' }, { id: 'glass-jaw' }] }).score, 0);
  // A helpful quirk adds Power.
  assert.equal(powerLevel({ ...mikey, quirks: [{ id: 'numb' }] }).score, 10);
  assert.equal(powerLevel({ ...mikey, quirks: [{ id: 'numb' }, { id: 'glass-jaw' }] }).score, 9);
});

test('survivor odds: 35% one, 10% two, 5% three, 50% none', () => {
  assert.equal(survivorQuirkCount(() => 0.0), 1);
  assert.equal(survivorQuirkCount(() => 0.349), 1);
  assert.equal(survivorQuirkCount(() => 0.36), 2);
  assert.equal(survivorQuirkCount(() => 0.46), 3);
  assert.equal(survivorQuirkCount(() => 0.51), 0);
  const r = mulberry(7), tally = [0, 0, 0, 0], N = 20000;
  for (let k = 0; k < N; k++) tally[survivorQuirkCount(r)]++;
  for (const [n, p] of [[0, 0.5], [1, 0.35], [2, 0.10], [3, 0.05]]) assert.ok(Math.abs(tally[n] / N - p) < 0.015, `${n}: ${tally[n] / N}`);
});

test('at most three, never a duplicate, never a clash, and a new one never pushes an old one off', () => {
  const c = { id: 'x' };
  const r = mulberry(3);
  for (let k = 0; k < 10; k++) gainQuirk(c, r, { pool: TEST });
  assert.equal(quirksOf(c).length, QUIRK_MAX);
  const ids = quirksOf(c).map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!(ids.includes('qb') && ids.includes('qc')));
  const before = JSON.stringify(c.quirks);
  assert.equal(gainQuirk(c, r, { pool: TEST }), null);
  assert.equal(JSON.stringify(c.quirks), before);
  // Exclusion works both ways.
  assert.ok(!quirkCandidates({ quirks: [{ id: 'qb' }] }, TEST).some((q) => q.id === 'qc'));
  assert.ok(!quirkCandidates({ quirks: [{ id: 'qc' }] }, TEST).some((q) => q.id === 'qb'));
});

test('survivors: same seed, same quirks; a quirky one is dealt more grades so their Power holds', () => {
  const a = generateSurvivor(1234, 2, { quirkPool: TEST });
  const b = generateSurvivor(1234, 2, { quirkPool: TEST });
  assert.deepEqual(a, b);
  let cRated = 0;
  for (let s = 1; s <= 300; s++) {
    const c = generateSurvivor(s, 2);
    const p = powerLevel(c);
    if (p.rating === 'C') cRated++;   // (a ★★ survivor is about C: the Power varies, 2026-12-07)
    assert.ok(quirksOf(c).every((q) => QUIRK_BY_ID[q.id].origin !== 'death'));
    if (quirksOf(c).length) assert.equal(p.parts.stats + p.parts.quirks + p.parts.synergies, p.score);
  }
  assert.ok(cRated > 270, `C-rated ${cRated} of 300`);
  const counts = [0, 0, 0, 0];
  for (let s = 1; s <= 4000; s++) counts[quirksOf(generateSurvivor(s, 1, { quirkPool: TEST })).length]++;
  assert.ok(Math.abs(counts[0] / 4000 - 0.5) < 0.04 && Math.abs(counts[1] / 4000 - 0.35) < 0.04, String(counts));
  assert.ok(counts[3] > 100, String(counts));
  for (let s = 1; s <= 50; s++) assert.ok(quirksOf(generateSurvivor(s, 1, { quirkPool: TEST })).every((q) => q.from === 'survivor'));
});

test('a revival between games deals a quirk (none past the cap)', () => withQuirks(() => {
  const roster = newRoster();
  settleGame(roster, { id: 'g1', outcome: 'lost', players: [{ character: 'mikey', dead: true }] });
  const { quirk } = reviveWithQuirk(roster, 'mikey', seq(0.1));
  const m = findInRoster(roster, 'mikey');
  assert.ok(quirk);
  assert.deepEqual(m.quirks, [{ id: quirk.id, from: 'death', at: 'g1' }]);
  m.quirks = [{ id: 'qa' }, { id: 'qd' }, { id: 'qe' }];
  settleGame(roster, { id: 'g2', outcome: 'lost', players: [{ character: 'mikey', dead: true }] });
  revive(roster, 'mikey', seq(0.5));
  assert.deepEqual(m.quirks.map((q) => q.id), ['qa', 'qd', 'qe']);
}));

test('profiles: decideFallen reports the quirk; quirks gained in a game come home', () => withQuirks(() => {
  const p = newProfile('Ada');
  p.obols = 10;
  beginGame(p, { id: 'g1', characters: ['mikey', 'dylan'] });
  const st = {
    gameId: 'g1', won: true,
    players: [{ character: 'mikey', injuries: {}, inventory: { obolcraft: [] } }, { character: 'dylan', dead: true, injuries: {}, inventory: { obolcraft: [] } }],
    characters: { mikey: { id: 'mikey', quirks: [{ id: 'qa', from: 'death', at: 'g1' }] } },
  };
  finishGame(p, st, { stars: 1, seed: 5 });
  assert.deepEqual(findInRoster(p.roster, 'mikey').quirks, [{ id: 'qa', from: 'death', at: 'g1' }]);
  const r = decideFallen(p, 'dylan', true, seq(0));
  assert.ok(r.ok && r.quirk);
  assert.equal(findInRoster(p.roster, 'dylan').quirks.length, 1);
}));

test('an abandoned game\'s quirks don\'t stand', () => {
  const roster = newRoster();
  settleGame(roster, { id: 'g1', outcome: 'abandoned', players: [{ character: 'mikey', quirks: [{ id: 'qa' }] }] });
  assert.equal(findInRoster(roster, 'mikey').quirks, undefined);
});

test('the Resurrect recipe deals a quirk to the character in the game', () => withQuirks(() => {
  const g = new GridState(20, 26);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 12), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 2, config: { players: 2 }, characters: ['mikey', 'dylan'] });
  const [a, b] = state.players;
  b.character ??= 'dylan';
  state.characters[b.character] ??= { id: b.character, stats: {} };
  b.dead = true; b.pos = 0;
  for (const type of ['attack', 'event', 'equipment', 'evidence', 'attack', 'attack', 'evidence']) a.inventory.obolcraft.push({ type });
  const r = applyAction(state, board, { type: 'craft', recipe: 'resurrect', target: 1, seat: state.cur });
  assert.ok(r.ok, r.error);
  assert.equal(b.dead, false);
  assert.equal(quirksOf(state.characters[b.character]).length, 1);
  assert.ok(r.events.some((e) => e.type === 'quirk' && e.seat === 1));
}));

// Rescued survivors (designer, 2026-12-05): a tiny bit worse than the hunt's own survivor.
test('rescued survivors: more quirks and 1-2 fewer Power points than the hunt survivor of the same seed', async () => {
  const { generateSurvivor } = await import('../src/game/cards/survivors.js');
  const { powerLevel } = await import('../src/game/cards/characters.js');
  let qWin = 0, qRes = 0, pWin = 0, pRes = 0;
  const N = 2000;
  for (let s = 1; s <= N; s++) {
    const w = generateSurvivor(s * 7919, 2), r = generateSurvivor(s * 7919, 2, { rescued: true });
    if (w.template === r.template) assert.equal(w.name, r.name);    // the same person, dealt the same way (a point
    // fewer can change what they're best at, and so which archetype's look and title suits them)
    assert.ok([1, 2].includes(r.survivor.rescuedLoss));
    qWin += (w.quirks ?? []).length; qRes += (r.quirks ?? []).length;
    pWin += powerLevel(w).score; pRes += powerLevel(r).score;
  }
  assert.ok(qRes > qWin, `rescued quirks ${qRes} vs ${qWin}`);
  assert.ok(pRes < pWin, `rescued power ${pRes} vs ${pWin}`);
});
