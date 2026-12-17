// The Mare (designer, 2026-12-14): ★★, a plain Kill with one mechanic, Ride (Ridden Hard and the Nightmare), and
// one small rule, Keyholes (game/mare.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, hurtMonster, targetsFor } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility, declareIntent } from '../src/game/monsterTurn.js';
import { turnLimits } from '../src/game/combat.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';
import { mount, wakes, throwOff, syncRides, isLone, ridHard } from '../src/game/mare.js';

const MA = MONSTER_BY_ID.mare;

// An open yard 20 x 9, all dark; P1 at `p1`, P2 at `p2`; the Mare at `at`; every die rolls `die`.
function setup({ at = [1, 4], p1 = [6, 4], p2 = [16, 4], die = 4, walls = null } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  walls?.(g);
  const board = createBoard(g);
  board.light.fill(0);
  const { state } = newGame(board, { seed: 4, config: { players: 2, monster: 'none' } });
  const [pl, mate] = state.players;
  pl.pos = g.index(...p1); mate.pos = g.index(...p2);
  pl.defense = []; mate.defense = [];
  const monster = { id: 'm1', kind: 'mare', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = (name) => {
    const a = MA.abilities.find((x) => x.name === name);
    monster.intents = [{ roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  // Its turn while it rides (no roll: the ride is the turn).
  const rideOn = () => { const events = []; monster.intents = []; executeIntent(state, board, monster, ctx, events); return events; };
  const hurt = (p) => Object.values(p.injuries ?? {}).reduce((t, v) => t + v, 0);
  return { g, board, state, pl, mate, monster, ctx, turn, rideOn, hurt };
}

test('the card: 20 health, toughness 6, 2 dice, ★★; a Semi-Corporeal Spirit weak to Iron and Magic; a raider with Keyholes', () => {
  assert.deepEqual([MA.hp, MA.toughness, MA.badge, MA.stars], [20, 6, 2, 2]);
  assert.deepEqual(MA.traits, ['Semi-Corporeal', 'Spirit']);
  assert.deepEqual(MA.weakness, ['iron', 'crystal']);
  assert.deepEqual(MA.immune, []);
  assert.match(MA.objective, /^Kill/);
  assert.ok(MA.keyholes);
  assert.ok(RAIDERS.includes(MA), 'an Incursion raider');
  assert.ok(MONSTER_TEXT.mare);
  for (const a of MA.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
});

test('its evidence is its own (2026-12-17): Mental, Sheets Knotted in Sleep, A Doorway That Repeats, Barricade, Empty Room, Unsettling Room', () => {
  assert.deepEqual(MA.evidence, { attack: 'M', observations: ['TB', 'LH', 'BA'], lair: 'UR' });
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== MA && c.family !== 'mare') assert.notEqual(key(c.evidence), key(MA.evidence), c.name);
});

test('Ride parses first, and its Attack is only the fallback', () => {
  const ops = parseAbility(MA.abilities.find((a) => a.name === 'Ride').text).ops;
  assert.equal(ops[0].op, 'ride');
  assert.equal(ops[0].n, 8);
  const atk = ops.find((o) => o.op === 'attack');
  assert.ok(atk?.ifNoRide);
});

test('Ride: it reaches a lone investigator, climbs on, and rides them hard away from the team at once', () => {
  const s = setup();
  const start = s.pl.pos;
  const events = s.turn('Ride');
  assert.equal(s.monster.riding, s.pl.seat);
  assert.equal(s.pl.ridden, s.monster.id);
  assert.equal(s.monster.pos, s.pl.pos, 'on their back');
  assert.ok(events.some((e) => e.type === 'ridden'));
  // Steered away from the mate at (16,4): no closer than they started.
  const d = (c) => Math.abs(s.g.coords(c).x - 16) + Math.abs(s.g.coords(c).y - 4);
  assert.ok(d(s.pl.pos) > d(start), 'farther from the team');
  assert.equal(s.hurt(s.pl), 0, 'no Attack the turn it climbs on');
});

test('Ride with nobody alone in reach: the Attack instead, and no ride', () => {
  const s = setup({ p2: [7, 4] });   // two together
  assert.equal(isLone(s.state, s.board, s.pl), false);
  s.turn('Ride');
  assert.equal(s.monster.riding ?? null, null);
  assert.equal(s.pl.ridden, undefined);
});

test('mount needs the rider beside it and alone', () => {
  const s = setup({ at: [5, 4] });
  const far = setup({ at: [1, 4] });
  assert.equal(mount(far.state, far.board, far.monster, far.pl, far.ctx, []), null, 'too far');
  const pair = setup({ at: [5, 4], p2: [8, 4] });
  assert.equal(mount(pair.state, pair.board, pair.monster, pair.pl, pair.ctx, []), null, 'a teammate within 2');
  assert.equal(mount(s.state, s.board, s.monster, s.pl, s.ctx, []), s.pl);
  assert.equal(s.monster.pos, s.pl.pos);
});

test('the rider: Encumbered (one die), and the Mare is off their list of targets', () => {
  const s = setup({ at: [5, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  const lim = turnLimits(s.state, s.board, s.pl);
  assert.equal(lim.encumbered, true);
  assert.equal(lim.dice, 1);
  const knife = EQUIPMENT_CARDS.flatMap((c) => c.abilities ?? []).find((a) => a.fx?.dmg !== undefined && a.fx?.target === 'monster');
  assert.ok(knife, 'a Close-range weapon');
  assert.deepEqual(targetsFor(s.state, s.board, s.pl, knife).filter((t) => t.monster === s.monster.id), [], 'not the rider');
  s.mate.pos = s.g.index(7, 4);
  assert.equal(targetsFor(s.state, s.board, s.mate, knife).filter((t) => t.monster === s.monster.id).length, 1, 'a teammate beside them can');
});

test('while it rides it declares no dice: its turn is Ridden Hard', () => {
  const s = setup({ at: [5, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  declareIntent(s.state, s.board, s.monster, s.ctx, []);
  assert.equal(s.monster.intents.length, 1);
  assert.equal(s.monster.intents[0].name, 'Ridden Hard');
  assert.equal(s.monster.intents[0].roll, 0);
});

test('the Nightmare: Mental 3 the first turn, 4 the next', () => {
  const s = setup({ at: [5, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  const dmg = (ev) => ev.filter((e) => e.type === 'damage' && e.seat === s.pl.seat && e.attack === 'M').map((e) => e.amount);
  assert.deepEqual(dmg(s.rideOn()), [3]);
  assert.equal(s.monster.rideTurns, 1);
  assert.ok(s.hurt(s.pl) > 0, 'an injury');
  assert.deepEqual(dmg(s.rideOn()), [4]);
  assert.equal(s.monster.rideTurns, 2);
});

test('Ridden Hard steers into the dark: a lit space is worth less to it', () => {
  // Rider at (10,4), mate at (2,4): east is away; the far east spaces are lit, the near ones dark.
  const s = setup({ at: [9, 4], p1: [10, 4], p2: [2, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  for (let y = 0; y < 9; y++) for (let x = 13; x < 20; x++) s.board.light[s.g.index(x, y)] = 1;
  const field = (from) => { const { x, y } = s.g.coords(from); return s.g.moveField(x, y, { keys: false }); };
  ridHard(s.state, s.board, s.monster, s.pl, s.ctx, [], { field });
  const { x } = s.g.coords(s.pl.pos);
  assert.ok(x > 10, 'away from the team');
  assert.equal(s.board.light[s.pl.pos], 0, 'kept in the dark');
  assert.equal(s.monster.pos, s.pl.pos);
});

test('Ridden Hard never crosses salt', () => {
  const s = setup({ at: [9, 4], p1: [10, 4], p2: [2, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  const salted = [];
  for (let y = 0; y < 9; y++) salted.push(s.g.index(11, y));
  const field = (from) => { const { x, y } = s.g.coords(from); return s.g.moveField(x, y, { keys: false }); };
  ridHard(s.state, s.board, s.monster, s.pl, s.ctx, [], { field, salted });
  assert.ok(s.g.coords(s.pl.pos).x <= 10);
});

test('thrown off only from beside the rider; it lands beside them and the ride is over', () => {
  const s = setup({ at: [5, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  assert.equal(wakes(s.board, s.mate, s.monster), false, 'from across the yard: no');
  assert.equal(wakes(s.board, s.pl, s.monster), false, 'the rider can\'t');
  s.mate.pos = s.g.index(7, 4);
  assert.equal(wakes(s.board, s.mate, s.monster), true, 'from beside them: yes');
  const at = s.pl.pos;
  const line = throwOff(s.state, s.board, s.monster, s.ctx, []);
  assert.match(line, /thrown off/);
  assert.equal(s.monster.riding, null);
  assert.equal(s.pl.ridden, undefined);
  assert.notEqual(s.monster.pos, at);
  assert.equal(Math.abs(s.g.coords(s.monster.pos).x - s.g.coords(at).x) + Math.abs(s.g.coords(s.monster.pos).y - s.g.coords(at).y), 1);
});

test('a trap that bites through its toughness throws it off', () => {
  const s = setup({ at: [5, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  const through = hurtMonster(s.state, s.board, s.monster, 2, null, () => 6, s.ctx, []);
  assert.ok(through > 0);
  assert.equal(s.monster.riding, null);
  assert.equal(s.pl.ridden, undefined);
});

test('the ride ends when the rider dies or the Mare is gone', () => {
  const s = setup({ at: [5, 4] });
  mount(s.state, s.board, s.monster, s.pl, s.ctx, []);
  s.pl.dead = true;
  syncRides(s.state);
  assert.equal(s.monster.riding, null);
  assert.equal(s.pl.ridden, undefined);
  const k = setup({ at: [5, 4] });
  mount(k.state, k.board, k.monster, k.pl, k.ctx, []);
  k.state.monsters = [];
  syncRides(k.state);
  assert.equal(k.pl.ridden, undefined);
  // And a rider moved by something else carries it along.
  const m = setup({ at: [5, 4] });
  mount(m.state, m.board, m.monster, m.pl, m.ctx, []);
  m.pl.pos = m.g.index(6, 6);
  syncRides(m.state);
  assert.equal(m.monster.pos, m.pl.pos);
});

test('Keyholes: through a locked door, but never a wall', () => {
  // A wall down column x=10 with one locked door at row 4. The Mare at (8,4), its prey at (12,4).
  const walls = (doorType) => (g) => { for (let y = 0; y < 9; y++) g.setEdge('v', 10, y, y === 4 ? doorType : 'wall', { silent: true }); };
  const s = setup({ at: [8, 4], p1: [12, 4], p2: [2, 8], walls: walls('lockedDoor') });
  s.turn('Creep');
  assert.ok(s.g.coords(s.monster.pos).x >= 10, 'slipped through the keyhole');
  // A wall all the way down: no way through.
  const w = setup({ at: [8, 4], p1: [12, 4], p2: [2, 8], walls: walls('wall') });
  w.turn('Creep');
  assert.ok(w.g.coords(w.monster.pos).x < 10, 'walls still stop it');
  // Another Semi-Corporeal monster can't pass the locked door.
  const o = setup({ at: [8, 4], p1: [12, 4], p2: [2, 8], walls: walls('lockedDoor') });
  o.monster.kind = 'shade';
  armMonster(o.monster);
  o.monster.intents = [{ roll: 1, ability: 0, name: 'x', kind: 'none', text: 'Pursue (8)', ...parseAbility('Pursue (8)') }];
  executeIntent(o.state, o.board, o.monster, o.ctx, []);
  assert.ok(o.g.coords(o.monster.pos).x < 10, 'no keyholes, no way in');
});

test('in play: an Iron Crowbar from beside the rider throws it off (a weakness hit, none through); a Javelin from mid range hurts it but does not', () => {
  // P2 is ridden at (6,4); P1 uses the weapon (seat 0 acts).
  const run = (item, ability, from, dice) => {
    const s = setup({ at: [5, 4], p1: [14, 4], p2: [6, 4] });   // apart while it climbs on
    assert.ok(mount(s.state, s.board, s.monster, s.mate, s.ctx, []));
    s.pl.pos = s.g.index(...from);
    s.pl.inventory.equipment = [{ id: item, label: item }];
    s.state.pool = dice.map((v) => ({ kind: 'black', v }));
    s.state.slots = []; s.state.defSlots = [];
    s.state.phase = 'slotting';
    const r = applyAction(s.state, s.board, { type: 'use', item: 0, ability, dice: dice.map((_, i) => i), target: { monster: s.monster.id } });
    assert.ok(r.ok, r.error);
    return s;
  };
  const close = run('crowbar', 0, [7, 4], [5]);
  assert.equal(close.monster.riding, null, 'thrown off');
  assert.equal(close.mate.ridden, undefined);
  const far = run('improvised-spear', 1, [8, 4], [1, 2]);
  assert.ok(far.monster.hp < MA.hp, 'through its toughness');
  assert.equal(far.monster.riding, far.mate.seat, 'still riding');
});
