// Engineering (designer, 2026-12-03): Counterweight (two dice adding up to 7), Blueprints (built one die at a time,
// shaken loose by an injury), the Engineering ladder (Range and Potency), and the six Common and Uncommon inventions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, abilityAt, flooded, blueprintSlots } from '../src/game/equipmentPlay.js';
import { monsterEnters } from '../src/game/eventPlay.js';
import { executeIntent } from '../src/game/monsterTurn.js';
import { toughnessOf } from '../src/game/equipmentPlay.js';
import { applyDamage } from '../src/game/combat.js';
import { checkRequirement, requirementWords } from '../src/game/cards/requirements.js';
import { EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { GRADES, STATS, CHARACTER_BY_ID } from '../src/game/cards/characters.js';

for (const g of GRADES) CHARACTER_BY_ID[`all-${g}`] ??= { id: `all-${g}`, name: `All ${g}`, stats: Object.fromEntries(STATS.map((s) => [s.id, g])) };

// A street (with `door`: a door between (10,5) and (11,5)); the player at (10,5), in `character`; monsters [[kind, x]] on the street.
function setup(kinds, { items = [], pool = [], character = 'all-B', door = false } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  if (door) g.setEdge('v', 11, 5, 'door');
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 1, monster: 'none' }, characters: [character] });
  const pl = state.players[0];
  pl.pos = g.index(10, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = [];
  state.phase = 'slotting';
  state.monsters = kinds.map(([kind, x, y = 5], k) => { const m = { id: `m${k + 1}`, kind, pos: g.index(x, y), prev: -1, revealed: true }; armMonster(m); return m; });
  const use = (item, ability, dice, target) => applyAction(state, board, { type: 'use', item, ability, dice, target, seat: 0 });
  const ctx = { state, log: () => {}, randInt: () => 0 };
  const enters = (m, cell) => monsterEnters(state, board, m, cell, ctx, [], () => {});
  return { state, board, pl, g, use, enters, monster: state.monsters[0] };
}

test('Counterweight: two dice adding up to 7 (6 to 8 at Engineering SS), in words', () => {
  assert.ok(checkRequirement('counterweight', [3, 4]) && checkRequirement('counterweight', [1, 6]));
  assert.ok(!checkRequirement('counterweight', [3, 3]) && !checkRequirement('counterweight', [7]));
  assert.ok(checkRequirement('counterweight 6-8', [3, 3]) && checkRequirement('counterweight 6-8', [4, 4]));
  assert.equal(requirementWords('counterweight', 2), 'a pair adding up to 7');
  const ss = setup([['wendigo', 11]], { items: ['nail-gun'], pool: [3, 3], character: 'all-SS' });
  assert.ok(ss.use(0, 0, [0, 1]).ok, 'SS: a 3 and a 3 counts');
  const b = setup([['wendigo', 11]], { items: ['nail-gun'], pool: [3, 3] });
  assert.match(b.use(0, 0, [0, 1]).error, /dice don't meet/);
});

test('Nail Gun: Tack deals the higher die; a 1 and a 6 jams it for good', () => {
  const s = setup([['werewolf', 12]], { items: ['nail-gun'], pool: [1, 6, 2, 5] });   // Mid range; toughness 4
  const hp = s.monster.hp;
  const r = s.use(0, 0, [2, 3]); assert.ok(r.ok, r.error);
  assert.equal(s.monster.hp, hp - (5 - 4));
  const j = setup([['werewolf', 12]], { items: ['nail-gun'], pool: [1, 6] });
  const rj = j.use(0, 0, [0, 1]); assert.ok(rj.ok, rj.error);
  assert.equal(j.pl.inventory.equipment.length, 0, 'jammed: the card breaks');
});

test('Jumper Cables: Jolt deals 4, its next attack rolls a die fewer; into floodwater, every monster in it', () => {
  const s = setup([['wendigo', 11], ['wendigo', 13]], { items: ['jumper-cables'], pool: [3, 4] });
  const [a, b] = s.state.monsters;
  const hp = a.hp;
  assert.ok(s.use(0, 0, [0, 1], { monster: 'm1' }).ok);
  assert.equal(a.hp, hp - 3);
  assert.equal(b.hp, hp, 'dry: just the one');
  assert.equal(a.mods.diceDown, 1);
  assert.equal(s.pl.inventory.equipment.length, 0, 'it breaks');
  const w = setup([['wendigo', 11], ['wendigo', 13]], { items: ['jumper-cables'], pool: [3, 4] });
  w.state.hazards = [11, 13].map((x) => ({ id: 'flood', cell: w.g.index(x, 5), by: 'player', seat: 0, until: w.state.round + 2, used: false }));
  assert.ok(w.use(0, 0, [0, 1], { monster: 'm1' }).ok);
  assert.deepEqual(w.state.monsters.map((m) => m.hp), [hp - 3, hp - 3]);
});

test('Pipe Wrench: Crank the Hydrant floods a street space and its neighbours for 2 rounds (−2 movement); needs Engineering C', () => {
  const d = setup([['wendigo', 15]], { items: ['pipe-wrench'], pool: [3, 4], character: 'all-D' });
  assert.ok(d.use(0, 1, [0, 1], { cell: d.g.index(9, 5) }).error, 'Engineering D: not yet');
  const s = setup([['wendigo', 15]], { items: ['pipe-wrench'], pool: [3, 4], character: 'all-C' });
  const r = s.use(0, 1, [0, 1], { cell: s.g.index(9, 5) });
  assert.ok(r.ok, r.error);
  for (const x of [8, 9, 10]) assert.ok(flooded(s.state, s.g.index(x, 5)), `${x} flooded`);
  assert.ok(!flooded(s.state, s.g.index(12, 5)));
  assert.equal(s.enters(s.monster, s.g.index(9, 5)).cut, 2);
  s.state.round += 2;
  assert.ok(!flooded(s.state, s.g.index(9, 5)), 'drained after 2 rounds');
  assert.equal(s.enters(s.monster, s.g.index(9, 5)).cut, 0);
});

test('Bolt Cutters: Snip frees a held teammate; Cut the Lock opens a shut door; Live Wire shocks and stops (Engineering C)', () => {
  const s = setup([['wendigo', 11]], { items: ['bolt-cutters'], pool: [2, 5] });
  s.monster.carrying = 0; s.pl.seized = true;   // (a stand-in: someone held)
  const hp = s.monster.hp;
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.hp, hp - 3);
  assert.equal(s.monster.carrying, null);
  // A door chained shut, then cut.
  const c = setup([], { items: ['iron-chain', 'bolt-cutters'], pool: [1, 2, 3, 4], door: true });
  assert.ok(c.use(0, 1, [0, 1]).ok);
  const edge = Object.keys(c.state.doorHp)[0];
  assert.equal(c.state.doors[edge], 'blocked');
  const r = c.use(c.pl.inventory.equipment.findIndex((x) => x.id === 'bolt-cutters'), 1, []);
  assert.ok(r.ok, r.error);
  assert.equal(c.state.doors[edge], undefined, 'a plain door again');
  // Live Wire.
  const w = setup([['wendigo', 15]], { items: ['bolt-cutters'], pool: [3, 4], character: 'all-C' });
  assert.ok(w.use(0, 2, [0, 1], { cell: w.g.index(9, 5) }).ok);
  const hp2 = w.monster.hp;
  assert.equal(w.enters(w.monster, w.g.index(9, 5)).stop, true);
  assert.equal(w.monster.hp, hp2 - 3, '3 through toughness, at any grade');
});

test('Welding Torch: Torch deals 5 ignoring 2 toughness; Weld Shut is a Blueprint [1-3][4-6] for a 15-health door', () => {
  const s = setup([['werewolf', 11]], { items: ['welding-torch'], pool: [3, 4] });   // toughness 4
  const hp = s.monster.hp;
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.hp, hp - (5 - 2));
  const w = setup([], { items: ['welding-torch'], pool: [2, 2, 5], door: true });
  const item = w.pl.inventory.equipment[0];
  assert.equal(abilityAt(item, 1, w).name, 'Build Weld Shut');
  assert.ok(w.use(0, 1, [0]).ok);
  assert.match(w.use(0, 1, [1]).error, /fits no empty slot/, 'a second low die has nowhere to go');
  assert.ok(w.use(0, 1, [2]).ok, 'parts go in the same turn, as dice allow');
  assert.equal(abilityAt(item, 1, w).name, 'Weld Shut', 'built');
  const r = w.use(0, 1, []);
  assert.ok(r.ok, r.error);
  assert.equal(Object.values(w.state.doorHp)[0], 15);
  assert.equal(abilityAt(item, 1, w).name, 'Build Weld Shut', 'used up: build it again');
  // 15 at any grade (no Potency).
  const e = setup([], { items: ['welding-torch'], pool: [1, 6], door: true, character: 'all-E' });
  assert.ok(e.use(0, 1, [0]).ok && e.use(0, 1, [1]).ok && e.use(0, 1, []).ok);
  assert.equal(Object.values(e.state.doorHp)[0], 15);
});

test('Blueprints: Range widens a slot by a face (A) or narrows the widest (E); a new injury shakes the parts loose', () => {
  const a = EQUIPMENT_BY_ID['tripwire-alarm'].abilities[0];
  assert.deepEqual(blueprintSlots(a, -1).map((s) => s.label), ['1', '3-4', '5-6']);
  const e = setup([], { items: ['welding-torch'], pool: [3], character: 'all-E' });
  assert.match(e.use(0, 1, [0]).error, /fits no empty slot/, 'E: [1-2][4-6]');
  const s = setup([], { items: ['welding-torch'], pool: [4, 4], character: 'all-A' });
  assert.ok(s.use(0, 1, [0]).ok);
  assert.ok(s.use(0, 1, [1]).ok, 'A: the second 4 goes into [1-3], a face wider');
  assert.equal(abilityAt(s.pl.inventory.equipment[0], 1, s).name, 'Weld Shut');
  // Shaken loose.
  const t = setup([], { items: ['tripwire-alarm'], pool: [1, 3] });
  for (const d of [0, 1]) { const r = t.use(0, 0, [d]); assert.ok(r.ok, r.error); }
  assert.equal(t.pl.inventory.equipment[0].bp[0].filter(Boolean).length, 2);
  applyDamage(t.state, t.board, t.pl, 'P', 1, { log: () => {} }, []);
  assert.ok(!t.pl.inventory.equipment[0].bp?.[0]?.some((v) => v), 'every part lost');
});

test('Tripwire Alarm: built, set at your feet; a monster trips it and everyone sets dice by the setter’s Engineering', () => {
  const s = setup([['werewolf', 15]], { items: ['tripwire-alarm'], pool: [1, 3, 6], character: 'all-C' });
  for (const d of [0, 1, 2]) assert.ok(s.use(0, 0, [d]).ok);
  const r = s.use(0, 0, []);
  assert.ok(r.ok, r.error);
  const h = s.state.hazards.find((x) => x.id === 'tripwire-alarm');
  assert.equal(h.cell, s.pl.pos);
  assert.equal(h.dice, 3, 'Engineering C: 3 dice');
  s.enters(s.monster, h.cell);
  assert.equal(h.used, true);
  assert.equal(s.pl.tripwire, 3);
});

test('Rebar Spear-Gun: Shoot deals 6; Pin It (Blueprint [1-2][3-4][5-6]) deals 6 and holds it a turn', () => {
  const s = setup([['ushi-oni', 12]], { items: ['rebar-spear-gun'], pool: [6, 1, 2, 4, 5] });   // toughness 5, health 30
  const hp = s.monster.hp;
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.hp, hp - (6 - 5));
  s.state.turn++;   // (Shoot was this turn's use; parts don't count)
  for (const d of [2, 3, 4]) { const r = s.use(0, 1, [d]); assert.ok(r.ok, r.error); }
  const hp2 = s.monster.hp;
  const r = s.use(0, 1, []);
  assert.ok(r.ok, r.error);
  assert.equal(s.monster.hp, hp2 - (6 - 5));
  assert.equal(s.monster.immobileRounds, 1);
});

test('Spring Snare: a monster walking in is hauled up (no turn, toughness −2); Release drops it for 4; the card stays', () => {
  const s = setup([['werewolf', 15]], { items: ['spring-snare'], pool: [1, 3, 5, 6] });   // toughness 4
  for (const d of [0, 1, 2, 3]) { const r = s.use(0, 0, [d]); assert.ok(r.ok, r.error); }
  assert.match(s.use(0, 1, []).error, /no monster hangs/);
  const r = s.use(0, 0, []);
  assert.ok(r.ok, r.error);
  assert.equal(s.pl.inventory.equipment.length, 1, 'the card stays in hand');
  const h = s.state.hazards.find((x) => x.id === 'spring-snare');
  assert.equal(h.cell, s.pl.pos);
  assert.equal(s.enters(s.monster, h.cell).stop, true);
  assert.deepEqual(s.monster.hoisted, { seat: 0 });
  assert.equal(toughnessOf(s.monster), 2);
  // Its next turn: it hangs there and does nothing, then it's free.
  const pos = s.monster.pos = h.cell;
  s.pl.pos = s.g.index(14, 5);
  s.monster.intents = [{ roll: 6, name: 'Vicious Pursuit', kind: 'physical', ops: [{ op: 'pursue', n: 8 }], unknown: [] }];
  const inj = JSON.stringify(s.pl.injuries);
  executeIntent(s.state, s.board, s.monster, { state: s.state, log: () => {}, randInt: () => 2 }, []);
  assert.equal(s.monster.pos, pos);
  assert.equal(JSON.stringify(s.pl.injuries), inj);
  assert.equal(s.monster.hoisted, undefined);
  // Release: 4 against toughness 2.
  const t = setup([['werewolf', 15]], { items: ['spring-snare'], pool: [] });
  t.monster.hoisted = { seat: 0 };
  const hp = t.monster.hp;
  const rr = t.use(0, 1, []);
  assert.ok(rr.ok, rr.error);
  assert.equal(t.monster.hp, hp - 2);
  assert.equal(t.monster.hoisted, undefined);
});

test('Expert bots: Live Wire toward the monster, Weld Shut a door it is behind', async () => {
  const { makeBot } = await import('../src/game/bot.js');
  // Live Wire: the monster at (14,5), me at (10,5): the wire goes on (11,5).
  const w = setup([['werewolf', 14]], { items: ['bolt-cutters'], pool: [3, 4], character: 'all-C' });
  w.state.cur = 0;
  const act = makeBot(w.board).act(w.state);
  assert.equal(act?.type, 'use');
  assert.equal(act.ability, 2);
  assert.equal(act.target.cell, w.g.index(11, 5));
  // Weld Shut: a built torch, the door on my east side (between 10 and 11), the monster beyond it.
  const d = setup([['werewolf', 14]], { items: ['welding-torch'], pool: [1, 6], door: true });
  d.state.cur = 0;
  d.pl.inventory.equipment[0].built = { 1: true };
  const act2 = makeBot(d.board).act(d.state);
  assert.equal(act2?.ability, 1);
  assert.ok(act2.target?.edge);
});
