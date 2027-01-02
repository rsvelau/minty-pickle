// The Duppy (designer, 2026-12-15): ★, the restless dead; a plain Kill whose counterplay is fetched from the sites:
// dry beans at the Market, beads at the Boutique, scattered for it to count (game/duppy.js).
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
import { scriptOf, missingFor } from '../src/game/objectives/scripts.js';
import { onSiteEnter } from '../src/game/objectives/verbs.js';
import { skillStatus } from '../src/game/skills.js';

const DU = MONSTER_BY_ID.duppy;

// An open yard 20 x 9 with a Market marker at (2,1) and a Boutique marker at (2,7); players at `ps`; the Duppy at `at`.
function setup({ at = [5, 4], ps = [[8, 4], [16, 8]], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  g.apply(g.index(2, 1), { marker: 'objective', site: 'market' }, { silent: true });
  g.apply(g.index(2, 7), { marker: 'objective', site: 'boutique' }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  state.mystery = { ...state.mystery, monster: 'duppy', revealed: true };
  const monster = { id: 'm1', kind: 'duppy', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = DU.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => e.seat);
  const myTurn = () => { state.cur = 0; state.phase = 'slotting'; state.pool = [{ v: 2, kind: 'black' }]; state.slots = []; state.defSlots = []; };
  return { g, board, state, monster, ctx, turn, hits, myTurn, P: state.players };
}

test('the card: 12 health, toughness 4, 2 dice, ★; a Semi-Corporeal Spirit weak to salt and fire; not a raider', () => {
  assert.deepEqual([DU.hp, DU.toughness, DU.badge, DU.stars], [12, 4, 2, 1]);
  assert.deepEqual(DU.traits, ['Semi-Corporeal', 'Spirit']);
  assert.deepEqual(DU.weakness, ['salt', 'fire']);
  assert.match(DU.objective, /^Kill/);
  assert.ok(DU.counts);
  assert.ok(!RAIDERS.includes(DU), 'its counterplay needs the Market and the Boutique');
  assert.equal(MONSTER_TEXT.duppy.track.length, DU.weaknessTrack.length);
  for (const a of DU.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Spiritual, Roots Grown Overnight, Offerings Licked Clean, Esoteric Symbols, Ossuary', () => {
  assert.deepEqual(DU.evidence, { attack: 'S', observations: ['RF', 'OF', 'WD'], lair: 'OS' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== DU) assert.notEqual(key(c.evidence), key(DU.evidence), c.name);
});

test('its script: handfuls at the Market and the Boutique, which a map must have', () => {
  const sc = scriptOf('duppy');
  assert.deepEqual(sc.needs, ['market', 'boutique']);
  assert.deepEqual(sc.steps.filter((st) => st.do === 'collect').map((st) => [st.at, st.item]), [['market', 'beans'], ['boutique', 'beads']]);
  assert.deepEqual(missingFor('duppy', { all: [1], market: [1] }), ['Boutique']);
});

test('a handful at each site, one of each at a time; more once it is scattered', () => {
  const s = setup();
  const market = s.g.index(2, 1), boutique = s.g.index(2, 7);
  onSiteEnter(s.state, s.board, s.P[0], market, s.ctx, []);
  onSiteEnter(s.state, s.board, s.P[0], market, s.ctx, []);
  onSiteEnter(s.state, s.board, s.P[0], boutique, s.ctx, []);
  assert.deepEqual(s.P[0].carry.map((c) => c.item), ['beans', 'beads']);
  onSiteEnter(s.state, s.board, s.P[1], market, s.ctx, []);
  assert.deepEqual(s.P[1].carry.map((c) => c.item), ['beans'], 'not unique: everyone can take some');
});

test('Scatter: on your turn, a handful on your own space (a skill); not twice on one space', () => {
  const s = setup();
  s.P[0].carry = [{ item: 'beans' }, { item: 'beads' }];
  s.myTurn();
  const sk = skillStatus(s.state, s.board, s.P[0]).find((e) => e.item === 'scatter');
  assert.equal(sk.status, 'now');
  assert.ok(applyAction(s.state, s.board, sk.action).ok);
  assert.deepEqual(s.state.scatters, [{ cell: s.P[0].pos, item: 'beans' }]);
  assert.deepEqual(s.P[0].carry.map((c) => c.item), ['beads']);
  assert.equal(applyAction(s.state, s.board, { type: 'scatter', seat: 0 }).ok, false, 'scattered already');
});

test('it stops to count a handful beside the space it steps to: no blow, and the handful is used up', () => {
  const s = setup({ at: [3, 4], ps: [[9, 4], [16, 8]] });
  s.state.scatters = [{ cell: s.P[0].pos, item: 'beans' }];
  const ev = s.turn('Calling Your Name');
  assert.deepEqual(s.hits(ev), [], 'it counts instead of striking');
  assert.equal(s.g.coords(s.monster.pos).x, 8, 'it stops beside the handful');
  assert.deepEqual(s.state.scatters, []);
  const again = s.turn('Calling Your Name');
  assert.deepEqual(s.hits(again), [0], 'counted: next turn it strikes');
});

test('a handful scattered beside it costs it the whole turn, every declared action', () => {
  const s = setup({ at: [5, 4], ps: [[6, 4], [16, 8]] });
  s.state.scatters = [{ cell: s.P[0].pos, item: 'beads' }];
  const a = DU.abilities[0];
  s.monster.intents = [0, 1].map(() => ({ roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }));
  const ev = [];
  executeIntent(s.state, s.board, s.monster, s.ctx, ev);
  assert.deepEqual(s.hits(ev), []);
  assert.ok(!s.monster.counting, 'done counting at the end of its turn');
});
