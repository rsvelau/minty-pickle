// Kuchisake-onna (designer, 2026-12-15): ★, a plain Kill; the Question before every blow, answered as chosen on your
// turn: Yes, No, "You're average…" (Faith) or the candy from the Market (game/kuchisake.js).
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

test('the card: 18 health, toughness 3, 2 dice, ★; Mental, weak to silver and Magic; not a raider (the candy)', () => {
  assert.deepEqual([KO.hp, KO.toughness, KO.badge, KO.stars], [18, 3, 2, 1]);
  assert.deepEqual(KO.weakness, ['silver', 'crystal']);
  assert.match(KO.objective, /^Kill/);
  assert.ok(!RAIDERS.includes(KO));
  assert.deepEqual(scriptOf('kuchisake-onna').needs, ['market']);
  assert.equal(MONSTER_TEXT['kuchisake-onna'].track.length, KO.weaknessTrack.length);
  for (const a of KO.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('her evidence is her own: Mental, Lingering Terror, Echoing Voices, Discarded Mask, Bloodstained Room', () => {
  assert.deepEqual(KO.evidence, { attack: 'M', observations: ['LT', 'EV', 'DM'], lair: 'BR' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== KO) assert.notEqual(key(c.evidence), key(KO.evidence), c.name);
});

test('Yes (the default): the blow as rolled, and she hunts them through her next turn, past anyone nearer', () => {
  const s = setup({ ps: [[6, 4], [8, 4]] });
  assert.equal(answerOf(s.P[1]), 'yes');
  s.P[1].pos = s.g.index(4, 4);
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 5]], 'die 3 + 2');
  assert.deepEqual(s.monster.fixed, { seat: 0, until: s.state.round + 1 });
  // Next round P1 has stepped away, P2 stands beside her: she goes after P1.
  s.state.round += 1;
  s.P[0].pos = s.g.index(9, 4);
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')).map(([seat]) => seat), [0]);
});

test('No: the blow lands 2 harder, and she stops hunting them', () => {
  const s = setup();
  assert.ok(s.answer(0, 'no').ok);
  s.monster.fixed = { seat: 0, until: s.state.round + 1 };
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 7]]);
  assert.equal(s.monster.fixed, undefined);
});

test('"You’re average…": a Faith test; passed, no blow and the rest of her turn is lost; not two turns running', () => {
  assert.deepEqual(FAITH_NEED, { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 });
  const s = setup({ die: 4 });
  assert.ok(s.answer(0, 'average').ok);
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?', 'Scissors')), [], 'baffled: neither blow lands');
  assert.equal(s.monster.baffledRound, s.state.round);
  s.state.round += 1;
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 6]], 'the turn after: taken as a Yes (die 4 + 2)');
  assert.equal(s.monster.fixed.seat, 0);
});

test('"You’re average…" failed is heard as a No', () => {
  const s = setup({ die: 3 });
  s.answer(0, 'average');
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?')), [[0, 7]], 'Faith 3 against 4+: die 3 + 2 + 2');
});

test('Candy from the Market: thrown, she stops to gather it; no blow, the bag is gone, the rest of her turn goes on', () => {
  const s = setup();
  assert.match(s.answer(0, 'candy').error, /candy/);
  s.P[0].carry = [{ item: 'candy' }];
  assert.ok(s.answer(0, 'candy').ok);
  assert.deepEqual(s.dmg(s.turn('Am I Pretty?', 'Scissors')), [[0, 6]], 'the first blow stopped; the second (2 dice of 3) lands');
  assert.deepEqual(s.P[0].carry, []);
  assert.equal(answerOf(s.P[0]), 'yes');
});

test('the answers are skills: the chosen one Automatic, the others ready to pick', () => {
  const s = setup();
  s.state.cur = 0; s.state.phase = 'idle';
  const rows = skillStatus(s.state, s.board, s.P[0]).filter((e) => e.item === 'answer');
  assert.deepEqual(rows.map((e) => e.status), ['auto', 'now', 'now', 'not']);
});
