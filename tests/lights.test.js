// The team's lights (src/game/lights.js; designer, 2026-12-27): the light-source Equipment lights the board, each with
// one use of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, toughnessOf, targetsFor } from '../src/game/equipmentPlay.js';
import { executeIntent, previewRoute } from '../src/game/monsterTurn.js';
import { shadeLight } from '../src/game/shade.js';
import { litAt } from '../src/game/light.js';
import { lightOn } from '../src/game/lights.js';
import { defenseValue } from '../src/game/combat.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';

// An open, dark field; the first player at (10,5), the second at (3,5), a monster at (13,5).
function setup(kind = 'werewolf', { items = [], pool = [6, 5, 4, 3], at = [13, 5] } = {}) {
  const g = new GridState(24, 11);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 23; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(23, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  board.light.fill(0);
  const { state } = newGame(board, { seed: 1, config: { players: 2, monster: 'none' } });
  const [pl, mate] = state.players;
  pl.pos = g.index(10, 5); mate.pos = g.index(3, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = []; state.phase = 'slotting';
  const monster = { id: 'm1', kind, pos: g.index(...at), prev: -1, revealed: true, intents: [], danger: [] };
  armMonster(monster);
  state.monsters = [monster];
  const use = (item, name, dice, target) => applyAction(state, board, { type: 'use', item,
    ability: EQUIPMENT_BY_ID[items[item]].abilities.findIndex((a) => a.name === name), dice, ...(target ? { target } : {}) });
  const lit = (x, y) => litAt(state, board, g.index(x, y));
  const act = (ops, more = {}) => { monster.intents = [{ roll: 1, ability: 0, name: 'Test', kind: 'physical', ops, unknown: [] }];
    const events = []; executeIntent(state, board, monster, { state, log: (st, t) => st.log.unshift(t), randInt: () => 0, ...more }, events); return events; };
  return { g, board, state, pl, mate, monster, use, lit, act };
}
const cell = (s, x, y) => ({ cell: s.g.index(x, y) });

test('Spotlight: a line of 6 spaces, and attacks on a monster in it ignore 1 toughness', () => {
  const s = setup('werewolf', { items: ['powerful-flashlight', 'baseball-bat'], pool: [1, 5], at: [11, 5] });
  assert.match(s.use(0, 'Spotlight', [0], cell(s, 12, 6)).error, /along the beam/);
  assert.ok(s.use(0, 'Spotlight', [0], cell(s, 14, 5)).ok);
  assert.ok(s.lit(11, 5) && s.lit(16, 5));
  assert.ok(!s.lit(17, 5) && !s.lit(11, 6) && !s.lit(10, 5) && !s.lit(9, 5));
  const hp = s.monster.hp;
  assert.ok(s.use(1, 'Bludgeon', [1]).ok);
  assert.equal(s.monster.hp, hp - (5 - (4 - 1)));
  assert.match(s.state.log.join(' '), /weak spot/);
});

test('a wall stops the beam', () => {
  const s = setup('werewolf', { items: ['powerful-flashlight'] });
  s.g.setEdge('v', 13, 5, 'wall', { silent: true });
  assert.ok(s.use(0, 'Spotlight', [0], cell(s, 11, 5)).ok);
  assert.ok(s.lit(12, 5) && !s.lit(13, 5));
});

test('Blind reaches Mid, caps its dice and lights its space: the Shade loses its toughness', () => {
  const s = setup('shade', { items: ['powerful-flashlight'], at: [12, 5] });
  shadeLight(s.state, s.board, s.monster);
  assert.equal(toughnessOf(s.monster), 4);
  assert.ok(s.use(0, 'Blind', [0], { monster: 'm1' }).ok);
  assert.equal(s.monster.mods.capDie, 3);
  assert.ok(s.lit(12, 5) && !s.lit(11, 5));
  assert.equal(toughnessOf(s.monster), 0);
});

test('Hold It Back: carried, and each space in it costs a monster 2 more', () => {
  const s = setup('werewolf', { items: ['makeshift-torch'], at: [16, 5] });
  s.act([{ op: 'pursue', n: 5 }]);
  assert.equal(s.monster.pos, s.g.index(11, 5));
  s.monster.pos = s.g.index(16, 5);
  assert.ok(s.use(0, 'Hold It Back', [0]).ok);
  assert.ok(s.lit(10, 5) && s.lit(11, 6) && !s.lit(12, 5));
  s.act([{ op: 'pursue', n: 5 }]);
  assert.equal(s.monster.pos, s.g.index(12, 5), '4 steps; the fifth would cost 3');
  s.act([{ op: 'pursue', n: 3 }]);
  assert.equal(s.monster.pos, s.g.index(11, 5));
  s.pl.pos = s.g.index(5, 5);
  assert.ok(s.lit(4, 5) && !s.lit(10, 5), 'it goes where its holder goes');
});

test('a light held up goes down at its holder’s next turn; one set down lasts two rounds', () => {
  const s = setup('werewolf', { items: ['makeshift-torch', 'kerosene-lantern'] });
  s.state.monsters = [];
  assert.ok(s.use(0, 'Hold It Back', [0]).ok);
  assert.ok(s.use(1, 'Set It Down', [1]).ok);
  const r = s.state.round;
  const next = () => { assert.ok(applyAction(s.state, s.board, { type: 'end', seat: s.state.cur }).ok); };
  next();
  assert.equal(s.state.cur, 1);
  assert.ok(applyAction(s.state, s.board, { type: 'roll' }).ok);
  assert.ok(lightOn(s.state, s.board, s.pl.pos, 'torch'), 'through the others’ turns');
  next();
  assert.equal(s.state.round, r + 1);
  assert.ok(applyAction(s.state, s.board, { type: 'roll' }).ok);
  assert.ok(!lightOn(s.state, s.board, s.pl.pos, 'torch'));
  assert.ok(lightOn(s.state, s.board, s.pl.pos, 'lantern'));
  s.state.round++;
  assert.ok(!s.lit(10, 5));
});

test('the lantern: its first search each round draws an Obol more; not smashed while it is down', () => {
  const s = setup('werewolf', { items: ['kerosene-lantern'], at: [12, 5] });
  assert.ok(s.use(0, 'Set It Down', [0]).ok);
  assert.match(s.use(0, 'Smash Lantern', [1], { monster: 'm1' }).error, /set down/);
  s.state.monsters = [];
  s.state.config.stats = false;
  s.g.cells[s.pl.pos].marker = 'investigation';
  s.state.phase = 'asking'; s.state.ask = { i: s.pl.pos };
  s.state.bag = ['attack', 'event', 'equipment', 'evidence'];
  applyAction(s.state, s.board, { type: 'investigate', yes: true });
  assert.equal(s.state.obolPick?.drawn.length, 2);
  assert.equal(s.state.obolPick.keep, 1);
  assert.equal(s.state.lights[0].searched, s.state.round);
});

test('Keep the Flame: +2 against Mental and Spiritual, for whoever stands in it, and Snuff the Lights spares it', () => {
  const s = setup('werewolf', { items: ['blessed-candle', 'makeshift-torch'] });
  s.mate.pos = s.g.index(11, 5);
  for (const p of [s.pl, s.mate]) p.defense = [];
  s.state.config.stats = false;
  const at = (p, t) => defenseValue(p, t, { state: s.state, board: s.board });
  const was = at(s.mate, 'M');
  assert.ok(s.use(0, 'Keep the Flame', [0]).ok);
  assert.equal(at(s.mate, 'M'), was + 2);
  assert.equal(at(s.pl, 'S'), was + 2);
  assert.equal(at(s.mate, 'P'), was);
  s.state.snuff = { cells: s.g.cells.map((_, i) => i), until: s.state.round + 1 };
  assert.ok(s.lit(10, 5));
  s.state.lights = [];
  assert.ok(s.use(1, 'Hold It Back', [1]).ok);
  assert.ok(!s.lit(10, 5), 'the torch goes out');
  assert.ok(!lightOn(s.state, s.board, s.pl.pos, 'torch'));
});

test('Ominous Illumination: the monster comes for its holder first, but strikes whoever is there if it can’t get to them', () => {
  const s = setup('werewolf', { items: ['bronze-skull-lantern'], at: [5, 5] });
  s.act([{ op: 'pursue', n: 1 }]);
  assert.equal(s.monster.pos, s.g.index(4, 5), 'the nearest');
  s.monster.pos = s.g.index(5, 5);
  assert.ok(s.use(0, 'Ominous Illumination', [0]).ok);
  assert.ok(s.lit(10, 5) && !s.lit(11, 5));
  s.act([{ op: 'pursue', n: 1 }]);
  assert.equal(s.monster.pos, s.g.index(6, 5), 'drawn the other way');
  s.monster.pos = s.g.index(4, 5);
  const ev = s.act([{ op: 'attack', dmg: { fixed: 3 } }]);
  assert.equal(ev.find((e) => e.type === 'damage')?.seat, 1);
});

test('Salt Glow: no teleport into it or out of it', () => {
  const s = setup('shade', { items: ['glowing-salt-lamp'], at: [20, 5] });
  assert.ok(s.use(0, 'Salt Glow', [0, 1]).ok);
  assert.ok(s.lit(12, 5) && !s.lit(13, 5));
  s.monster.pos = s.g.index(12, 5);
  s.act([{ op: 'teleport', to: 'dark' }]);
  assert.equal(s.monster.pos, s.g.index(12, 5));
  assert.match(s.state.log.join(' '), /salt light holds/);
  s.monster.pos = s.g.index(20, 5);
  s.act([{ op: 'teleport', to: 'player' }]);
  assert.equal(s.monster.pos, s.g.index(20, 5));
});

test('the Flare Gun: a flare within 10, and Mid attacks reach a monster under it', () => {
  const s = setup('werewolf', { items: ['flare-gun', 'molotov-cocktail'], at: [18, 5] });
  const molotov = EQUIPMENT_BY_ID['molotov-cocktail'].abilities[0];
  assert.equal(targetsFor(s.state, s.board, s.pl, molotov).length, 0);
  assert.match(s.use(0, 'Illuminate', [0], cell(s, 21, 5)).error, /within reach/);
  assert.ok(s.use(0, 'Illuminate', [0], cell(s, 17, 5)).ok);
  assert.ok(s.lit(20, 5) && s.lit(14, 8) && !s.lit(13, 5));
  assert.equal(targetsFor(s.state, s.board, s.pl, molotov).length, 1);
});

test('Mark the Way: thrown up to 5, +2 steps on stepping into it, once a turn; the card is gone', () => {
  const s = setup('werewolf', { items: ['road-flare'] });
  s.state.monsters = [];
  assert.match(s.use(0, 'Mark the Way', [0], cell(s, 16, 5)).error, /within reach/);
  assert.ok(s.use(0, 'Mark the Way', [0], cell(s, 13, 5)).ok);
  assert.equal(s.pl.inventory.equipment.length, 0);
  s.state.phase = 'choosing'; s.state.steps = 4; s.state.roll = 4;
  s.state.config.movement = 'tactical';
  const go = (x) => { s.state.phase = 'choosing'; s.state.options = [{ i: s.g.index(x, 5) }]; return applyAction(s.state, s.board, { type: 'choose', cell: s.g.index(x, 5) }); };
  assert.ok(go(11).ok); assert.equal(s.state.steps, 3);
  assert.ok(go(12).ok); assert.equal(s.state.steps, 4, '3 − 1 + 2');
  assert.ok(go(11).ok); assert.ok(go(12).ok);
  assert.equal(s.state.steps, 2, 'once a turn');
});

test('the preview of a monster’s route knows the lights too', () => {
  const s = setup('werewolf', { items: ['bronze-skull-lantern'], at: [5, 5] });
  s.monster.intents = [{ roll: 1, ability: 0, name: 'Test', kind: 'physical', ops: [{ op: 'pursue', n: 2 }], unknown: [] }];
  assert.ok(s.use(0, 'Ominous Illumination', [0]).ok);
  assert.deepEqual(previewRoute(s.state, s.board, s.monster)[0].steps.at(-1), s.g.index(7, 5));
});
