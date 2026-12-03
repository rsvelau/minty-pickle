// The weapons added 2026-12-03 (Splitting Maul, Chainsaw, Harpoon Gun) and the traps-and-teleports rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster, abilityAt } from '../src/game/equipmentPlay.js';
import { executeIntent, pullBlocked } from '../src/game/monsterTurn.js';
import { requirementWords } from '../src/game/cards/requirements.js';

// A street along y = 5; the player at (4,5), a monster of `kind` at `mx`.
function setup(kind, { items = [], pool = [], mx = 5 } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 2, monster: 'none', stats: false } });
  const pl = state.players[0];
  pl.pos = g.index(4, 5);
  state.players[1].pos = g.index(0, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = pool.map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = [];
  state.phase = 'slotting';
  const monster = { id: 'm1', kind, pos: g.index(mx, 5), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const use = (item, ability, dice, more = {}) => applyAction(state, board, { type: 'use', item, ability, dice, ...more });
  return { state, board, pl, monster, use, g };
}
const ctxOf = (state) => ({ state, log: (s, t) => s.log.push(t), randInt: () => 2 });

test('Splitting Maul: Heave needs a total of 9 or more and deals the total − 3', () => {
  const s = setup('werewolf', { items: ['splitting-maul'], pool: [3, 4, 5, 6] });   // hp 20, toughness 4
  assert.match(s.use(0, 0, [0, 1]).error, /\[9\+\]/);                                // 7 isn't enough
  assert.ok(s.use(0, 0, [2, 3]).ok);
  assert.equal(s.monster.hp, 20 - (11 - 3 - 4));
});

test('Leaky Old Chainsaw: Rip deals the total, runs 3 Rips on a tank, then Refuel and Pull-start', () => {
  const s = setup('ushi-oni', { items: ['chainsaw'], pool: [2, 5, 6, 6, 5, 6, 4, 4, 4, 3, 3, 3, 4, 5, 6] });   // hp 30, toughness 5
  assert.match(s.use(0, 0, [0, 1, 2]).error, /dice don't meet/);                     // a 2 stalls it
  assert.ok(s.use(0, 0, [1, 2, 3]).ok);
  assert.equal(s.monster.hp, 30 - (17 - 5));
  const item = s.pl.inventory.equipment[0];
  assert.equal(abilityAt(item, 0).name, 'Rip', 'fuel for 2 more: no stall');
  s.state.turn++; assert.ok(s.use(0, 0, [6, 7, 8]).ok);
  assert.equal(abilityAt(item, 0).name, 'Rip');
  s.state.turn++; assert.ok(s.use(0, 0, [9, 10, 11]).ok);
  assert.equal(abilityAt(item, 0).name, 'Refuel', 'the third Rip runs it dry');
  s.state.turn++;
  assert.match(s.use(0, 0, [0]).error, /dice don't meet/);                           // Refuel [4+]
  assert.ok(s.use(0, 0, [12]).ok);
  assert.equal(abilityAt(item, 0).name, 'Pull-start');
  assert.ok(s.use(0, 0, [14]).ok);                                                     // a 6: still only next turn
  assert.equal(abilityAt(item, 0).name, 'Rip');
  assert.match(s.use(0, 0, [1, 4, 5]).error, /next turn/);
  assert.equal(requirementWords('3+, 3+, 3+', 3), 'each 3 or more');
});

test('Harpoon Gun: Reel In hurts and drags the monster up to 2 spaces toward you, stopping beside you', () => {
  const s = setup('werewolf', { items: ['harpoon-gun'], pool: [2, 3], mx: 6 });
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.hp, 20);                                                      // 4 − toughness 4
  assert.equal(s.monster.pos, s.g.index(5, 5));                                        // one step: now beside you
});

test('Harpoon Gun: no pull on ghosts, the Barghest, the Adze, a perched Banshee or a monster held fast', () => {
  for (const kind of ['poltergeist', 'barghest', 'adze']) {
    const s = setup(kind);
    assert.ok(pullBlocked(s.state, s.monster), kind);
  }
  const b = setup('banshee');
  b.monster.perched = true;
  assert.match(pullBlocked(b.state, b.monster), /roof/);
  b.monster.perched = false;
  assert.equal(pullBlocked(b.state, b.monster), null);
  b.monster.immobileRounds = 1;
  assert.match(pullBlocked(b.state, b.monster), /held fast/);
  // It still hurts: the line just doesn't move it.
  const s = setup('ushi-oni', { items: ['harpoon-gun'], pool: [1, 1], mx: 6 });
  s.monster.immobileRounds = 1;
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.pos, s.g.index(6, 5));
  assert.match(s.state.log[0], /held fast/);
});

test('Harpoon Gun: a monster dragged onto a Rusty Bear Trap is caught', () => {
  const s = setup('werewolf', { items: ['harpoon-gun'], pool: [1, 2], mx: 6 });
  s.state.hazards = [{ id: 'rusty-bear-trap', cell: s.g.index(5, 5), by: 'player', used: false }];
  assert.ok(s.use(0, 0, [0, 1]).ok);
  assert.equal(s.monster.pos, s.g.index(5, 5));
  assert.equal(s.monster.immobileRounds, 1);
  assert.deepEqual(s.monster.trap, { id: 'rusty-bear-trap', element: 'iron' });
});

test('traps and teleports: a teleporting skill takes it out of a trap, unless the trap is of its weakness', () => {
  const teleport = [{ roll: 5, name: 'Swoop', kind: 'physical', ops: [{ op: 'teleport', to: 'player' }], unknown: [] }];
  // Werewolf (weak to Silver) in an Iron bear trap: it vanishes out of it.
  const w = setup('werewolf', { mx: 12 });
  w.monster.immobileRounds = 1; w.monster.trap = { id: 'rusty-bear-trap', element: 'iron' };
  w.monster.intents = teleport;
  executeIntent(w.state, w.board, w.monster, ctxOf(w.state), []);
  assert.notEqual(w.monster.pos, w.g.index(12, 5));
  assert.equal(w.monster.trap, undefined);
  assert.equal(w.monster.immobileRounds, 0);
  // Banshee (weak to Iron): the same trap holds her.
  const b = setup('banshee', { mx: 12 });
  b.monster.immobileRounds = 1; b.monster.trap = { id: 'rusty-bear-trap', element: 'iron' };
  b.monster.intents = teleport;
  executeIntent(b.state, b.board, b.monster, ctxOf(b.state), []);
  assert.equal(b.monster.pos, b.g.index(12, 5));
  assert.ok(b.state.log.some((t) => /trap holds it fast/.test(t)));
  // Choke (this turn) isn't a trap: it still stops the teleport.
  const c = setup('werewolf', { mx: 12 });
  c.monster.mods.immobile = true;
  c.monster.intents = teleport;
  executeIntent(c.state, c.board, c.monster, ctxOf(c.state), []);
  assert.equal(c.monster.pos, c.g.index(12, 5));
});

test('Death’s Door Knocker (Legendary): Knock Knock needs Fighting C, adds 2 a tier, pierces at Death’s Door', () => {
  const s = setup('werewolf', { items: ['deaths-door-knocker'], pool: [4, 4, 4] });   // hp 20, toughness 4
  s.state.config.stats = true;
  s.pl.character = 'monica';                                                          // Fighting E
  assert.match(s.use(0, 1, [0]).error, /needs Fighting C or better/);
  assert.ok(s.use(0, 0, [0]).ok, 'the mundane Bludgeon is anyone’s');
  s.pl.character = null;                                                               // no character: B
  s.pl.injuries = { P: 1, M: 1, S: 0 };
  assert.ok(s.use(0, 1, [1]).ok);
  assert.equal(s.monster.hp, 20 - (4 + 4 - 4));                                        // 4 + 2×2, − toughness 4 (the Bludgeon's 4 didn't get through)
  s.state.turn++;
  s.pl.injuries = { P: 3, M: 0, S: 0 };                                                // Death's Door: ignores toughness
  assert.ok(s.use(0, 1, [2]).ok);
  assert.equal(s.monster.hp, 16 - 10);                                                 // 4 + 2×3, no toughness
});

test('Commons: Skillet ignores 1 toughness, Brick is thrown and breaks, the Extinguisher blinds, the Flare sears, the 2×4 snaps on a 1', () => {
  const sk = setup('werewolf', { items: ['cast-iron-skillet'], pool: [4, 6] });          // toughness 4
  assert.match(sk.use(0, 0, [0]).error, /\[5\+\]/);
  assert.ok(sk.use(0, 0, [1]).ok);
  assert.equal(sk.monster.hp, 20 - (6 - 3));
  const br = setup('werewolf', { items: ['brick'], pool: [3], mx: 6 });                   // Mid: 2 away
  assert.ok(br.use(0, 0, [0]).ok);
  assert.equal(br.monster.hp, 20);                                                         // 4 − toughness 4
  assert.equal(br.pl.inventory.equipment.length, 0);
  const ex = setup('werewolf', { items: ['fire-extinguisher'], pool: [2] });
  assert.ok(ex.use(0, 0, [0]).ok);
  assert.equal(ex.monster.mods.blind, true);
  const fl = setup('wendigo', { items: ['road-flare'], pool: [1] });                       // weak to Fire
  assert.ok(fl.use(0, 0, [0]).ok);
  assert.equal(fl.monster.hp, 18);
  assert.equal(fl.monster.weakHits, 1);
  const nb = setup('banshee', { items: ['nail-board'], pool: [5, 1] });                     // toughness 2
  assert.ok(nb.use(0, 0, [0]).ok);
  assert.equal(nb.monster.hp, 15 - (6 - 2));
  assert.equal(nb.pl.inventory.equipment.length, 1, 'a 5: still whole');
  nb.state.turn++;
  nb.state.pool.push({ kind: 'black', v: 2 });
  assert.ok(nb.use(0, 0, [2]).ok);
  assert.equal(nb.pl.inventory.equipment.length, 0, 'a 2: it snaps (Fragile 1–2)');
});

test('Pin-Cushion Poppet: 2 through toughness, anywhere on the map, even in the Fog', () => {
  const s = setup('ushi-oni', { items: ['pin-cushion-poppet'], pool: [2, 1], mx: 18 });    // toughness 5, 14 away
  assert.match(s.use(0, 0, [0]).error, /\[1\]/);
  s.monster.fog = true;
  assert.ok(s.use(0, 0, [1]).ok);
  assert.equal(s.monster.hp, 28);
});
