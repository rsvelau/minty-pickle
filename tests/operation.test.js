// Operations (designer, 2026-12-20; docs/OPERATIONS.md; game/operation.js): several nights back to back, the same
// squad, items and injuries carried, Cleanups at midnight with a known monster, one settlement at the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { verifyReplay } from '../src/game/replay.js';
import { newProfile, readProfile, closePile, closeReport } from '../src/game/profile.js';
import { findInRoster, DEMORALIZED_GAMES } from '../src/game/roster.js';
import { assignmentOf } from '../src/game/home/base.js';
import { addCard, equip, stackKey } from '../src/game/home/gear.js';
import { monsterAvailability } from '../src/game/objectives/scripts.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { planOperation, startOperation, beginNight, finishNight, callOffOperation, abandonOperation, defaultLineup,
  lineupProblem, cleanupMonsters, carriedItem, standing, COMPLETION_SHARE } from '../src/game/operation.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const freshBoard = () => createBoard(gridFromMap(MAP).grid);
const AVAILABLE = monsterAvailability(gridFromMap(MAP).grid).available;
const MAPS = [{ key: 'hawthorn-bend', available: AVAILABLE }];
const STARTERS = ['mikey', 'dylan', 'monica', 'susan'];
const known = (cardId, quality = 0) => ({ cardId, quality, state: 'known' });
// A night's end, enough for finishNight.
const endState = (id, won, players, extra = {}) => ({ gameId: id, won, home: { found: [], loadout: [] },
  players: players.map((p) => ({ inventory: { equipment: p.equipment ?? [], obolcraft: Array(p.obols ?? 0).fill({ type: 'attack' }) }, injuries: { P: 0, M: 0, S: 0 }, ...p })), ...extra });
const opProfile = (missions = [{ kind: 'investigation', map: 'hawthorn-bend' }, { kind: 'cleanup', map: 'hawthorn-bend', monster: 'goblin' }]) => {
  const p = newProfile('Op');
  startOperation(p, { squad: STARTERS, missions, stars: 1, id: 'op-1' });
  return p;
};

test('planning: the first night investigates, a later one is a Cleanup with its monster named on this map', () => {
  for (let seed = 1; seed < 40; seed++) {
    for (const length of [2, 3, 4]) {
      const ms = planOperation({ length, stars: 1, seed, maps: MAPS });
      assert.equal(ms.length, length);
      assert.equal(ms[0].kind, 'investigation');
      const cleanups = ms.filter((m) => m.kind === 'cleanup');
      assert.ok(cleanups.length >= 1);
      for (const m of cleanups) {
        assert.ok(AVAILABLE.includes(m.monster), m.monster);
        assert.equal(MONSTER_BY_ID[m.monster].stars, 1);
        assert.ok(!MONSTER_BY_ID[m.monster].summonOnly);
      }
    }
  }
  assert.ok(cleanupMonsters(0).every((id) => (MONSTER_BY_ID[id].stars ?? 1) < 6));
});

test('the squad is away for the whole Operation, between nights too', () => {
  const p = opProfile();
  assert.equal(p.operation.squad.length, 4);
  for (const id of STARTERS) assert.equal(assignmentOf(p, id), 'mission');
  assert.equal(startOperation(p, { squad: ['mikey'], missions: [{ kind: 'investigation' }] }).error, 'an Operation is already under way');
  // Kept on the profile when it is stored and read back.
  const back = readProfile(JSON.parse(JSON.stringify(p)));
  assert.equal(back.operation.id, 'op-1');
});

test('the lineup: 1-4 hunters, the TOC within its seats, last night\'s split kept', () => {
  const p = newProfile('Op');
  p.home.tocSeats = 1;
  const extra = { ...findInRoster(p.roster, 'mikey'), id: 'extra', name: 'Extra' };
  p.roster.characters.push(extra);
  startOperation(p, { squad: [...STARTERS, 'extra'], missions: [{ kind: 'investigation' }, { kind: 'investigation' }], id: 'op-2' });
  const op = p.operation;
  assert.equal(op.seats, 1);
  assert.deepEqual(defaultLineup(op), { hunters: STARTERS, toc: ['extra'] });
  assert.match(lineupProblem(op, { hunters: [], toc: [] }), /someone/);
  assert.match(lineupProblem(op, { hunters: ['mikey'], toc: ['dylan', 'monica'] }), /1 TOC seat/);
  assert.equal(lineupProblem(op, { hunters: ['mikey', 'extra'], toc: ['dylan'] }), null);   // the rest benched
  const n = beginNight(p, { hunters: ['extra', 'mikey'], toc: ['dylan'] }, { gameId: 'n1' });
  assert.deepEqual(n.characters, ['extra', 'mikey']);
  assert.deepEqual(n.toc.map((t) => t.character), ['dylan']);
  assert.equal(p.active.id, 'n1');
  finishNight(p, endState('n1', true, [{ character: 'extra' }, { character: 'mikey' }]), { stars: 1, seed: 3 });
  assert.deepEqual(defaultLineup(op), { hunters: ['extra', 'mikey'], toc: ['dylan'] }, 'monica and susan stay benched');
});

test('items, Obols and injuries carry from night to night; a Cleanup starts at midnight against its monster', () => {
  const p = opProfile();
  const n1 = beginNight(p, { hunters: STARTERS, toc: [] }, { gameId: 'n1' });
  assert.equal(n1.startMode, 'standard');
  assert.equal(n1.config.monsterStars, 1);
  const st = endState('n1', true, [
    { character: 'mikey', injuries: { P: 2, M: 0, S: 1 }, obols: 2, equipment: [{ id: 'pipe-wrench', label: 'Pipe Wrench', from: 'Marker', found: 0, spent: [0], usedTurn: 9 }] },
    { character: 'dylan' }, { character: 'monica', dead: true }, { character: 'susan' }]);
  const r = finishNight(p, st, { stars: 1, monster: 'Goblin', seed: 4 });
  assert.equal(r.over, null);
  assert.equal(finishNight(p, st, { stars: 1 }), null, 'never twice');
  const op = p.operation;
  assert.deepEqual(op.carry.mikey.injuries, { P: 2, M: 0, S: 1 });
  assert.deepEqual(op.carry.mikey.equipment, [{ id: 'pipe-wrench', label: 'Pipe Wrench', from: 'Carried' }], 'the night\'s own marks are gone');
  assert.equal(op.carry.mikey.obolcraft.length, 2);
  assert.deepEqual(op.dead, ['monica']);
  assert.deepEqual(standing(op), ['mikey', 'dylan', 'susan']);
  assert.equal(op.survivors.length, 1);
  assert.equal(op.at, 1);
  assert.match(lineupProblem(op, { hunters: ['monica'] }), /living/);
  // Night 2: a Cleanup. On the real board: midnight, the Goblin out, Mikey hurt and holding his wrench and Obols.
  const n2 = beginNight(p, { hunters: ['mikey', 'dylan', 'susan'], toc: [] }, { gameId: 'n2' });
  assert.equal(n2.startMode, 'midnight');
  assert.equal(n2.config.monsterPick, 'goblin');
  const board = freshBoard();
  const { state } = newGame(board, { seed: 11, scout: true, startMode: n2.startMode, config: { players: 3, ...n2.config }, characters: n2.characters, injuries: n2.injuries, toc: n2.toc, carry: n2.carry, home: { gear: [] }, gameId: 'n2' });
  assert.equal(state.mystery.monster, 'goblin');
  assert.equal(state.mystery.revealed, true);
  assert.ok(state.monsters.length >= 1);
  assert.deepEqual(state.players[0].injuries, { P: 2, M: 0, S: 1 });
  assert.ok(state.players[0].inventory.equipment.some((it) => it.id === 'pipe-wrench'));
  assert.equal(state.players[0].inventory.obolcraft.length, 2);
  assert.deepEqual(state.home.found, [], 'carried cards aren\'t found again');
  const v = verifyReplay(freshBoard(), state);
  assert.ok(v.ok, v.error);
});

test('a complete Operation: one settlement, the survivors, the stars\' Obols and half again, a day per night', () => {
  const p = opProfile([{ kind: 'investigation' }, { kind: 'investigation' }]);
  p.home.tocSeats = 0;
  const day = p.home.day;
  beginNight(p, { hunters: STARTERS }, { gameId: 'n1' });
  finishNight(p, endState('n1', true, STARTERS.map((character) => ({ character }))), { stars: 3, seed: 1 });
  assert.equal(p.pending, null, 'nothing settles between nights');
  assert.equal(p.home.day, day);
  beginNight(p, { hunters: STARTERS }, { gameId: 'n2' });
  const r = finishNight(p, endState('n2', true, STARTERS.map((character, k) => ({ character, obols: k === 0 ? 3 : 0, injuries: { P: 1, M: 0, S: 0 } }))), { stars: 2, seed: 2 });
  assert.equal(r.over, 'complete');
  assert.equal(p.operation, null);
  const bonus = 10 + 5;
  assert.deepEqual(r.record.earned, { carried: 3, bonus: bonus + Math.ceil(bonus * COMPLETION_SHARE) });
  assert.equal(p.obols, 3 + bonus + Math.ceil(bonus * COMPLETION_SHARE));
  assert.equal(r.record.survivor && r.record.rescued.length, 1, 'a survivor a night won');
  assert.notEqual(r.record.survivor.template, r.record.rescued[0].template);
  assert.equal(p.home.day, day + 2);
  assert.deepEqual(findInRoster(p.roster, 'mikey').injuries, { P: 1, M: 0, S: 0 });
  assert.deepEqual(p.tally, { games: 2, wins: 2, losses: 0, abandoned: 0 });
  assert.equal(assignmentOf(p, 'mikey'), 'rest');
});

test('a lost night fails the Operation: nights won keep their bonus and survivors, the hands come home empty', () => {
  const p = opProfile([{ kind: 'investigation' }, { kind: 'investigation' }, { kind: 'investigation' }]);
  addCard(p.home, known('baseball-bat', 1)); equip(p, 'dylan', stackKey(known('baseball-bat', 1)));
  p.operation = null;
  startOperation(p, { squad: STARTERS, missions: [{ kind: 'investigation' }, { kind: 'investigation' }], id: 'op-3' });
  assert.equal(p.operation.carry.dylan.equipment[0].loadout, 'dylan', 'the Armory piece goes along for the whole Operation');
  beginNight(p, { hunters: STARTERS }, { gameId: 'n1' });
  finishNight(p, endState('n1', true, STARTERS.map((character) => ({ character, obols: 1, ...(character === 'dylan' ? { equipment: [{ id: 'baseball-bat', label: 'Baseball Bat +1', quality: 1, loadout: 'dylan' }] } : {}) }))), { stars: 2, seed: 1 });
  assert.equal(p.operation.carry.dylan.equipment[0].loadout, 'dylan');
  beginNight(p, { hunters: STARTERS }, { gameId: 'n2' });
  const r = finishNight(p, endState('n2', false, STARTERS.map((character) => ({ character, dead: character === 'susan', obols: 2, ...(character === 'dylan' ? { equipment: [{ id: 'baseball-bat', label: 'Baseball Bat +1', quality: 1, loadout: 'dylan' }] } : {}) }))), { stars: 2, seed: 2 });
  assert.equal(r.over, 'failed');
  assert.deepEqual(r.record.earned, { carried: 0, bonus: 5 });
  assert.equal(r.record.operation.won, 1);
  assert.ok(r.record.survivor);
  assert.deepEqual(r.record.fallen, ['susan']);
  assert.equal(r.record.pile, undefined);
  assert.equal(p.home.equipped.dylan?.cardId, 'baseball-bat', 'held to the end: home as it left');
});

test('called off between nights: home with what they hold; abandoned mid-night: the night\'s hunters Demoralized', () => {
  const p = opProfile([{ kind: 'investigation' }, { kind: 'investigation' }]);
  beginNight(p, { hunters: STARTERS }, { gameId: 'n1' });
  finishNight(p, endState('n1', true, STARTERS.map((character) => ({ character, obols: 1 }))), { stars: 1, seed: 1 });
  const rec = callOffOperation(p, { seed: 3 });
  assert.equal(rec.operation.outcome, 'called-off');
  assert.equal(rec.earned.carried, 4);
  assert.equal(rec.earned.bonus, 0);
  assert.equal(p.operation, null);
  closePile(p); closeReport(p);

  const q = opProfile([{ kind: 'investigation' }, { kind: 'investigation' }]);
  beginNight(q, { hunters: ['mikey', 'dylan'], toc: [] }, { gameId: 'n1' });
  assert.equal(callOffOperation(q), null, 'not in the middle of a night');
  const out = abandonOperation(q, [{ character: 'mikey', injuries: { P: 3 }, dead: true }, { character: 'dylan', injuries: { M: 1 } }], { seed: 2 });
  assert.equal(out.operation.outcome, 'abandoned');
  assert.equal(findInRoster(q.roster, 'mikey').down, undefined, 'an abandoned night\'s deaths don\'t stand');
  assert.equal(findInRoster(q.roster, 'mikey').injuries.P, 2);
  assert.equal(findInRoster(q.roster, 'mikey').demoralized, DEMORALIZED_GAMES);
  assert.equal(findInRoster(q.roster, 'monica').demoralized, undefined, 'benched: not Demoralized');
  assert.equal(q.active, null);
  assert.equal(q.tally.abandoned, 1);
});

test('a carried item keeps its card, quality, Armory key and curse; a jammed one stays behind', () => {
  assert.deepEqual(carriedItem({ id: 'pipe-wrench', label: 'Pipe Wrench +1', quality: 1, loadout: 'mikey', curse: 'numb', empty: [0], built: { 0: true } }),
    { id: 'pipe-wrench', label: 'Pipe Wrench +1', from: 'Armory', quality: 1, loadout: 'mikey', curse: 'numb' });
  assert.equal(carriedItem({ id: 'pipe-wrench', sabotaged: true }), null);
  assert.equal(carriedItem({ id: 'no-such-card' }), null);
});

test('a Cleanup plays to its end for every 1★ and 2★ monster (expert bots)', () => {
  for (const id of [...cleanupMonsters(1, AVAILABLE), ...cleanupMonsters(2, AVAILABLE)]) {
    const board = freshBoard();
    const { state } = newGame(board, { seed: 5, startMode: 'midnight', config: { players: 4, monster: 'mystery', monsterPick: id }, characters: STARTERS });
    assert.equal(state.mystery.monster, id);
    const bot = makeBot(board, { expert: true });
    for (let k = 0; k < 30000 && state.phase !== 'over'; k++) {
      const a = bot.act(publicState(state)) ?? { type: 'end', seat: state.cur };
      if (!applyAction(state, board, a).ok && a.type !== 'end') applyAction(state, board, { type: 'end', seat: state.cur });
    }
    assert.equal(state.phase, 'over', `${id}: the Cleanup ends`);
  }
});
