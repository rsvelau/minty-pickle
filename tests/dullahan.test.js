// The Dullahan (designer, 2026-12-14): ★★, a plain Kill with one mechanic, Bloody Lash, and one small rule, Gates
// Flung Open (game/dullahan.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState, edgeKey } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, applyTrackEffect } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, wouldHit } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { RAIDERS } from '../src/game/home/incursion.js';

const DU = MONSTER_BY_ID.dullahan;

// An open yard 20 x 9; players at `ps`; the Dullahan at `at`; every die rolls `die`. `walls(g)` adds edges.
function setup({ at = [5, 4], ps = [[6, 4], [16, 8]], die = 5, walls = null, kind = 'dullahan' } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  walls?.(g);
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  const monster = { id: 'm1', kind, pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const act = (text, name = 'x') => {
    monster.intents = [{ roll: 1, ability: 0, name, kind: 'physical', text, ...parseAbility(text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const turn = (name) => act(DU.abilities.find((x) => x.name === name).text, name);
  const dmg = (events, pl) => events.filter((e) => e.type === 'damage' && e.seat === pl.seat).map((e) => e.amount);
  return { g, board, state, monster, ctx, act, turn, dmg, P: state.players };
}

test('the card: 20 health, toughness 5, 2 dice, ★★; a Corporeal Fae weak to Silver alone; a raider that flings gates open', () => {
  assert.deepEqual([DU.hp, DU.toughness, DU.badge, DU.stars], [20, 5, 2, 2]);
  assert.deepEqual(DU.traits, ['Corporeal', 'Fae']);
  assert.deepEqual(DU.weakness, ['silver']);
  assert.deepEqual(DU.immune, []);
  assert.match(DU.objective, /^Kill/);
  assert.ok(DU.flingsGates);
  assert.ok(RAIDERS.includes(DU), 'an Incursion raider');
  assert.ok(MONSTER_TEXT.dullahan);
  for (const a of DU.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Physical, Every Clock Stopped, Hoofprints From Nowhere, Blood Without a Wound, Bloodstained Room', () => {
  assert.deepEqual(DU.evidence, { attack: 'P', observations: ['CK', 'HF', 'PB'], lair: 'BR' });
  assert.ok(DU.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== DU && c.family !== 'dullahan') assert.notEqual(key(c.evidence), key(DU.evidence), c.name);
});

test('Lash parses as an Attack that splashes', () => {
  const ops = parseAbility('Pursue (8) and Lash (die)').ops;
  assert.deepEqual(ops.map((o) => o.op), ['pursue', 'attack']);
  assert.ok(ops[1].lash);
  assert.deepEqual(ops[1].dmg, { dice: 1 });
});

test('Bloody Lash: the target takes the roll, everyone beside them the same roll, anyone farther nothing', () => {
  // Target (6,4); beside them (7,5) and (6,3); two away (8,4).
  const s = setup({ ps: [[6, 4], [7, 5], [6, 3], [8, 4]], die: 5 });
  const ev = s.turn('Gallop');
  assert.deepEqual(s.dmg(ev, s.P[0]), [5]);
  assert.deepEqual(s.dmg(ev, s.P[1]), [5]);
  assert.deepEqual(s.dmg(ev, s.P[2]), [5]);
  assert.deepEqual(s.dmg(ev, s.P[3]), []);
});

test('flanking from opposite sides is safe from the splash (2 apart)', () => {
  const s = setup({ ps: [[6, 4], [4, 4]], die: 6 });
  const ev = s.turn('Gallop');
  const hit = [s.P[0], s.P[1]].map((p) => s.dmg(ev, p).length);
  assert.deepEqual(hit.sort(), [0, 1], 'one target, no splash');
});

test('the threat preview shows the bystanders too', () => {
  const s = setup({ at: [2, 4], ps: [[6, 4], [7, 4], [12, 4]] });
  const a = DU.abilities.find((x) => x.name === 'Gallop');
  s.monster.intents = [{ roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
  assert.equal(wouldHit(s.state, s.board, s.monster, s.P[1].seat, s.P[1].pos), true, 'beside the target');
  assert.equal(wouldHit(s.state, s.board, s.monster, s.P[2].seat, s.P[2].pos), false, 'far off');
});

test('6 Silver hits: the Lash hits only its target', () => {
  const s = setup({ ps: [[6, 4], [7, 5]] });
  applyTrackEffect(s.monster, DU, DU.weaknessTrack[2].text, s.state);
  assert.equal(s.monster.lashBroken, true);
  const ev = s.turn('Gallop');
  assert.deepEqual(s.dmg(ev, s.P[1]), []);
  assert.equal(s.dmg(ev, s.P[0]).length, 1);
});

// A wall down x=10 with one door at row 4 of type `t`; the Dullahan at (8,4), its prey at (12,4).
const fence = (t) => (g) => { for (let y = 0; y < 9; y++) g.setEdge('v', 10, y, y === 4 ? t : 'wall', { silent: true }); };
const DOOR = edgeKey('v', 10, 4);

test('Gates Flung Open: it rides through a locked door, and the door is breached for good', () => {
  const s = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence('lockedDoor') });
  const ev = s.turn('Gallop');
  assert.ok(s.g.coords(s.monster.pos).x >= 10, 'through');
  assert.equal(s.state.doors[DOOR], 'breached');
  assert.ok(ev.some((e) => e.type === 'doors' && e.edge === DOOR && e.change === 'breach'));
});

test('a one-way door against it, and a nailed (blocked) door, are smashed open too; a plain door is left as it is', () => {
  for (const t of ['oneWayDoor+', 'oneWayDoor-']) {
    const s = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence(t) });
    s.turn('Gallop');
    assert.ok(s.g.coords(s.monster.pos).x >= 10, t);
    // Eastward through a one-way door that opens east is no obstacle: not breached.
    assert.equal(s.state.doors?.[DOOR], t === 'oneWayDoor+' ? undefined : 'breached', t);
  }
  const nailed = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence('door') });
  nailed.state.doors = { [DOOR]: 'blocked' };
  nailed.turn('Gallop');
  assert.ok(nailed.g.coords(nailed.monster.pos).x >= 10);
  assert.equal(nailed.state.doors[DOOR], 'breached');
  const plain = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence('door') });
  plain.turn('Gallop');
  assert.ok(plain.g.coords(plain.monster.pos).x >= 10);
  assert.equal(plain.state.doors?.[DOOR], undefined);
});

test('walls and Wooden Boards still stop it; another monster only bashes at a locked door', () => {
  const w = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence('wall') });
  w.turn('Gallop');
  assert.ok(w.g.coords(w.monster.pos).x < 10, 'a wall');
  const b = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence('lockedDoor') });
  b.state.doorBan = { cell: b.g.index(10, 4), round: b.state.round };
  b.turn('Gallop');
  assert.ok(b.g.coords(b.monster.pos).x < 10, 'boarded up this round');
  assert.equal(b.state.doors?.[DOOR], undefined);
  const o = setup({ at: [8, 4], ps: [[12, 4], [1, 8]], walls: fence('lockedDoor'), kind: 'goblin' });
  o.act('Pursue (8)');
  assert.ok(o.g.coords(o.monster.pos).x < 10, 'no gates fly open for a Goblin');
  assert.notEqual(o.state.doors?.[DOOR], 'breached');
});

test('Ride Down: a charge runs over anyone standing on its own space as it sets off', () => {
  const s = setup({ at: [5, 4], ps: [[5, 4], [16, 8]], die: 4 });
  const ev = s.turn('Ride Down');
  assert.deepEqual(s.dmg(ev, s.P[0]), [4]);
});
