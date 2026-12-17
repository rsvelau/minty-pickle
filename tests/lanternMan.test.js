// The Lantern Man (designer, 2026-12-15): ★, the marsh light; a plain Kill with one mechanic, Drawn to the Light
// (game/lanternMan.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { lightPrey } from '../src/game/lanternMan.js';

const LM = MONSTER_BY_ID['lantern-man'];

// An open yard 20 x 9, all dark but the cells in `lit`; players at `ps`; the Lantern Man at `at`; every die rolls `die`.
function setup({ at = [5, 4], ps = [[6, 4], [12, 4]], lit = [], die = 3 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  board.light.fill(0);
  for (const c of lit) board.light[g.index(...c)] = 1;
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind: 'lantern-man', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = LM.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const hits = (events) => events.filter((e) => e.type === 'damage').map((e) => e.seat);
  return { g, board, state, monster, ctx, turn, hits, P: state.players };
}

test('the card: 14 health, toughness 4, 2 dice, ★; a Semi-Corporeal Spirit weak to Magic and silver; a raider', () => {
  assert.deepEqual([LM.hp, LM.toughness, LM.badge, LM.stars], [14, 4, 2, 1]);
  assert.deepEqual(LM.traits, ['Semi-Corporeal', 'Spirit']);
  assert.deepEqual(LM.weakness, ['crystal', 'silver']);
  assert.deepEqual(LM.immune, []);
  assert.match(LM.objective, /^Kill/);
  assert.ok(LM.drawnToLight);
  assert.ok(RAIDERS.includes(LM), 'an Incursion raider');
  assert.equal(MONSTER_TEXT['lantern-man'].track.length, LM.weaknessTrack.length);
  for (const a of LM.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Mental, Lights Where No One Walks, A Doorway That Repeats, Drag Marks to the Water, Unsettling Room', () => {
  assert.deepEqual(LM.evidence, { attack: 'M', observations: ['PL', 'LH', 'WT'], lair: 'UR' });
  assert.equal(OBSERVATIONS.PL.label, 'Lights Where No One Walks');   // the heir of Phantom Lights (2026-12-17)
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== LM) assert.notEqual(key(c.evidence), key(LM.evidence), c.name);
});

test('Drawn to the Light: those in light are its prey; with no one lit, everyone is', () => {
  const s = setup({ lit: [[12, 4]] });
  assert.deepEqual(lightPrey(s.state, s.board, s.monster, s.P).map((p) => p.seat), [1]);
  const d = setup();
  assert.deepEqual(lightPrey(d.state, d.board, d.monster, d.P).map((p) => p.seat), [0, 1]);
});

test('it walks past the investigator in the dark to the one in light, and strikes them', () => {
  const s = setup({ at: [5, 4], ps: [[6, 4], [10, 4]], lit: [[10, 4]] });
  const ev = s.turn("Will-o'-the-Wisp");
  assert.deepEqual(s.hits(ev), [1], 'the lit one, not the dark one beside it');
  assert.equal(s.g.coords(s.monster.pos).x, 9, 'beside them');
});

test('beside two, it strikes the one in light', () => {
  const s = setup({ at: [5, 4], ps: [[4, 4], [6, 4]], lit: [[6, 4]] });
  assert.deepEqual(s.hits(s.turn("Will-o'-the-Wisp")), [1]);
  const d = setup({ at: [5, 4], ps: [[4, 4], [6, 4]] });
  assert.equal(d.hits(d.turn("Will-o'-the-Wisp")).length, 1, 'all dark: the nearest, as any monster');
});

test('Lead Astray pulls only those in light (within 4) toward it', () => {
  const s = setup({ at: [5, 4], ps: [[12, 4], [9, 7]], lit: [[12, 4]] });
  const before = s.P.map((p) => p.pos);
  s.turn('Lead Astray');
  assert.notEqual(s.P[0].pos, before[0], 'the lit one is led astray');
  assert.equal(s.P[1].pos, before[1], 'the one in the dark stays put');
});
