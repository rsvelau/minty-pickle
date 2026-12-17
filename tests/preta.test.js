// The Preta (designer, 2026-12-14): ★★, the hungry ghost; a plain Kill with one mechanic, Hunger, and the offering that
// answers it (game/preta.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, applyTrackEffect, discardOptions } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { growHunger } from '../src/game/preta.js';

const PR = MONSTER_BY_ID.preta;

// An open yard 20 x 9; players at `ps`; the Preta at `at`; every die rolls `die`. `walls(g)` adds edges.
function setup({ at = [5, 4], ps = [[6, 4], [16, 8]], die = 3, walls = null } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  walls?.(g);
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'preta', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = PR.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const dmg = (events, pl) => events.filter((e) => e.type === 'damage' && e.seat === pl.seat).map((e) => e.amount);
  return { g, board, state, monster, ctx, turn, dmg, P: state.players };
}

test('the card: 16 health, toughness 4, 2 dice, ★★; an Incorporeal Spirit weak to Fire alone; a raider that hungers', () => {
  assert.deepEqual([PR.hp, PR.toughness, PR.badge, PR.stars], [16, 4, 2, 2]);
  assert.deepEqual(PR.traits, ['Incorporeal', 'Spirit']);
  assert.deepEqual(PR.weakness, ['fire']);
  assert.deepEqual(PR.immune, []);
  assert.match(PR.objective, /^Kill/);
  assert.ok(PR.hungers);
  assert.ok(RAIDERS.includes(PR), 'an Incursion raider');
  assert.ok(MONSTER_TEXT.preta);
  assert.equal(MONSTER_TEXT.preta.track.length, PR.weaknessTrack.length);
  for (const a of PR.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Spiritual, Offerings Licked Clean, Flies at a Sealed Door, A Shadow With No Owner, Occult Ritual', () => {
  assert.deepEqual(PR.evidence, { attack: 'S', observations: ['OF', 'FL', 'US'], lair: 'OR' });
  assert.ok(PR.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== PR && c.family !== 'preta') assert.notEqual(key(c.evidence), key(PR.evidence), c.name);
});

test('Hunger: 1 more each round it rolls, and every attack deals that much more', () => {
  const s = setup({ die: 3 });
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.monster.hunger, 1);
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.monster.hunger, 2);
  assert.deepEqual(s.dmg(s.turn('Grasp'), s.P[0]), [3 + 2]);
});

test('Devour: everyone beside it takes the die + Hunger, and it heals what gets through', () => {
  const s = setup({ ps: [[6, 4], [4, 4], [12, 4]], die: 3 });
  s.monster.hunger = 1;
  s.monster.hp = 10;
  const ev = s.turn('Devour');
  assert.deepEqual(s.dmg(ev, s.P[0]), [4]);
  assert.deepEqual(s.dmg(ev, s.P[1]), [4]);
  assert.deepEqual(s.dmg(ev, s.P[2]), []);
  assert.equal(s.monster.hp, 16, 'healed 8, up to its health');
});

test('6 Fire hits: its Hunger stops growing', () => {
  const s = setup();
  s.monster.hunger = 3;
  applyTrackEffect(s.monster, PR, PR.weaknessTrack[2].text, s.state);
  growHunger(s.state, s.monster, s.ctx);
  assert.equal(s.monster.hunger, 3);
});

test('an offering: only from beside it, any Equipment card, and its Hunger drops to 0', () => {
  const s = setup({ ps: [[6, 4], [9, 4]] });
  s.monster.hunger = 3;
  for (const p of s.P) p.inventory.equipment = [{ id: 'crowbar' }, { id: 'brick' }];
  const feedOf = (p) => discardOptions(s.state, p, s.board).filter((o) => PR.weaknessTrack[o.track].feed);
  assert.equal(feedOf(s.P[1]).length, 0, 'too far');
  assert.equal(feedOf(s.P[0]).length, 2, 'beside it: either card');
  assert.equal(discardOptions(s.state, s.P[0]).filter((o) => PR.weaknessTrack[o.track].feed).length, 0, 'no board, no reach');
  // Played: P1 discards the Brick.
  s.state.cur = 0;
  s.state.phase = 'idle';
  const o = feedOf(s.P[0]).find((x) => s.P[0].inventory.equipment[x.item].id === 'brick');
  const r = applyAction(s.state, s.board, { type: 'discard', item: o.item, track: o.track, monster: o.monster, seat: 0 });
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.hunger, 0);
  assert.deepEqual(s.P[0].inventory.equipment.map((it) => it.id), ['crowbar']);
});

test('Incorporeal: it drifts through a wall to reach its prey', () => {
  const walls = (g) => { for (let y = 0; y < 9; y++) g.setEdge('v', 10, y, 'wall', { silent: true }); };
  const s = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls });
  s.turn('Grasp');
  assert.ok(s.g.coords(s.monster.pos).x >= 10);
});
