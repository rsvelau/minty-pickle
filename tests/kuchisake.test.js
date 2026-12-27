// Kuchisake-onna (designer, 2026-12-15): ★★★, a plain Kill; her Interest (she sticks to the one she asks, each blow
// harder), Wrath (each No), and the answer chosen on your turn: Yes, No, "You're average…" (Faith) or the one bag of
// bekko-ame from the Market (game/kuchisake.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { skillStatus } from '../src/game/skills.js';
import { scriptOf } from '../src/game/objectives/scripts.js';
import { FAITH_NEED, answerOf } from '../src/game/kuchisake.js';

const KO = MONSTER_BY_ID['kuchisake-onna'];

// An open yard 20 x 9; players at `ps`; she stands at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [12, 4]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'kuchisake-onna', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (...names) => {
    monster.intents = names.map((name) => {
      const a = KO.abilities.find((x) => x.name === name);
      return { roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const dmg = (events) => events.filter((e) => e.type === 'damage').map((e) => [e.seat, e.amount]);
  const answer = (seat, key) => { state.cur = seat; state.phase = 'idle'; return applyAction(state, board, { type: 'answer', seat, answer: key }); };
  return { g, board, state, monster, turn, dmg, answer, P: state.players };
}

test('the card: 24 health, toughness 4, 2 dice, ★★★, very fast; Mental, weak to silver and Magic; not a raider', () => {
  assert.deepEqual([KO.hp, KO.toughness, KO.badge, KO.stars], [24, 4, 2, 3]);
  assert.deepEqual(KO.question, { cap: 10, wrathCap: 3 });
  assert.deepEqual(KO.weakness, ['silver', 'crystal']);
  assert.match(KO.objective, /^Kill/);
  assert.ok(!RAIDERS.includes(KO));
  assert.deepEqual(scriptOf('kuchisake-onna').needs, ['market']);
  assert.ok(scriptOf('kuchisake-onna').steps[0].unique, 'one bag of bekko-ame in the whole game');
  assert.equal(MONSTER_TEXT['kuchisake-onna'].track.length, KO.weaknessTrack.length);
  for (const a of KO.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  for (const a of KO.abilities.slice(0, 2)) assert.match(a.text, /Pursue \(8\)/);
});

test('her evidence is her own (2026-12-17): Mental, A Child\'s Shoe, Blood Without a Wound, Long Wet Hair, Bloodstained Room', () => {
  assert.deepEqual(KO.evidence, { attack: 'M', observations: ['CH', 'PB', 'HR'], lair: 'BR' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== KO) assert.notEqual(key(c.evidence), key(KO.evidence), c.name);
});

test('her Interest: the first she asks; she hunts them past anyone nearer, each blow 1 harder than the last', () => {
  const s = setup({ ps: [[6, 4], [8, 4]] });
  assert.equal(answerOf(s.P[0]), 'yes');
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 5]], 'die 3 + 2, +0');
  assert.deepEqual(s.monster.interest, { seat: 0, bonus: 1 });
  // P1 steps away, P2 stands beside her: she goes after P1, now +1, then +2.
  s.P[0].pos = s.g.index(12, 4); s.P[1].pos = s.g.index(4, 4);
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 6]]);
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 7]]);
  assert.equal(s.monster.interest.bonus, 3);
});

test('the Interest bonus counts blocked blows too, and stops at +10', () => {
  const s = setup();
  s.monster.interest = { seat: 0, bonus: 9 };
  s.P[0].bonusDefense = [{ v: 99, label: 'test' }];
  const ev = s.turn('Am I Pretty?').filter((e) => e.type === 'damage');
  assert.deepEqual(ev.map((e) => [e.amount, e.outcome]), [[14, 'blocked']], 'die 3 + 2 + 9, blocked');
  assert.equal(s.monster.interest.bonus, 10);
  s.turn('Am I Pretty?');
  assert.equal(s.monster.interest.bonus, 10, 'the cap');
});

test('Right Behind You lands beside her Interest, not the nearest', () => {
  const s = setup({ ps: [[6, 4], [15, 4]] });
  s.monster.interest = { seat: 1, bonus: 0 };
  assert.deepEqual(s.dmg(s.turn('Right Behind You')).map(([seat]) => seat), [1]);
  assert.ok(Math.abs(s.g.coords(s.monster.pos).x - 15) + Math.abs(s.g.coords(s.monster.pos).y - 4) === 1);
});

test('No: the blow lands with her bonus; then she lets go, and her Wrath (+1 on every blow, at anyone) grows to 3', () => {
  const s = setup();
  assert.ok(s.answer(0, 'no').ok);
  s.monster.interest = { seat: 0, bonus: 2 };
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 7]], 'die 3 + 2 + 2');
  assert.equal(s.monster.interest, undefined);
  assert.equal(s.monster.wrath, 1);
  // Her next Interest starts from +0, but Wrath adds to it.
  s.answer(0, 'yes');
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 6]], 'die 3 + 2 + Wrath 1');
  s.monster.wrath = 3; s.answer(0, 'no');
  s.turn('Am I Pretty?');
  assert.equal(s.monster.wrath, 3, 'the cap');
});

test('"You’re average…": passed, no blow, the rest of her turn is lost, the bonus stays; not two turns running', () => {
  assert.deepEqual(FAITH_NEED, { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 });
  const s = setup({ die: 4 });
  assert.ok(s.answer(0, 'average').ok);
  s.monster.interest = { seat: 0, bonus: 2 };
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?', 'Scissors')), [], 'baffled: neither blow lands');
  assert.equal(s.monster.baffledRound, s.state.round);
  assert.deepEqual(s.monster.interest, { seat: 0, bonus: 2 }, 'only the bekko-ame clears her Interest');
  s.state.round += 1;
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 8]], 'the turn after: taken as a Yes (die 4 + 2 + 2)');
  assert.equal(s.monster.interest.bonus, 3);
});

test('"You’re average…" failed is heard as a Yes', () => {
  const s = setup({ die: 3 });
  s.answer(0, 'average');
  s.monster.interest = { seat: 0, bonus: 1 };
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 6]], 'Faith 3 against 4+: die 3 + 2 + 1');
  assert.equal(s.monster.interest.bonus, 2);
  assert.equal(s.monster.wrath ?? 0, 0);
});

test('the bekko-ame: no blow, she lets you go with no Wrath, the bag is gone; the rest of her turn goes on', () => {
  const s = setup({ ps: [[6, 4], [4, 4]] });
  assert.match(s.answer(0, 'candy').error, /bekko-ame/);
  s.P[0].carry = [{ item: 'candy' }];
  assert.ok(s.answer(0, 'candy').ok);
  s.monster.interest = { seat: 0, bonus: 5 };
  const hit = s.dmg(s.turn('Am I Pretty?', 'Scissors'));
  assert.equal(hit.length, 1, 'the first blow stopped; the second lands');
  assert.deepEqual(hit[0][1], 6, 'from +0: a new Interest');
  assert.deepEqual(s.P[0].carry, []);
  assert.equal(s.monster.wrath ?? 0, 0);
  assert.equal(answerOf(s.P[0]), 'yes');
});

test('the answers are skills: the chosen one Automatic, the others ready to pick', () => {
  const s = setup();
  s.state.cur = 0; s.state.phase = 'idle';
  const rows = skillStatus(s.state, s.board, s.P[0]).filter((e) => e.item === 'answer');
  assert.deepEqual(rows.map((e) => e.status), ['auto', 'now', 'now', 'not']);
});
