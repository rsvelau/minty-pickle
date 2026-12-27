// Weakness effects (groups 8 and 9): Skinwalker's Curseblood Ritual and its
// reset, White Lady's Trigger Regret, and the discards offered at the moment:
// Banshee (Silver, Swoop), Strigoi (Holy, Exhaust), Shadow People (Fire, any
// attack; Crystal, no light).
import { discardOptions } from '../src/game/equipmentPlay.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { declareIntent, executeIntent, parseAbility, onPlayerEnters, riseOnRoof } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';

// A street along row 5 (van at the east end) and a building (x 5-7, y 2-4)
// with a door at (6,4)|(6,5). P1 at (10,5), P2 at (12,5).
function setup(kind, { players = 2 } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (let y = 2; y < 5; y++) for (let x = 5; x < 8; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'hardwood' }, { silent: true });
  for (let x = 5; x < 8; x++) { g.setEdge('h', x, 2, 'wall'); g.setEdge('h', x, 5, x === 6 ? 'door' : 'wall'); }
  for (let y = 2; y < 5; y++) { g.setEdge('v', 5, y, 'wall'); g.setEdge('v', 8, y, 'wall'); }
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players, monster: 'none' } });
  const [pl, mate] = state.players;
  pl.pos = g.index(10, 5);
  if (mate) mate.pos = g.index(12, 5);
  const monster = { id: 'm1', kind, pos: g.index(2, 5), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const log = [];
  const ctx = { state, log: (s, m) => log.push(m), randInt: () => 3 }; // every die rolls 4
  const act = (a, seat = state.cur) => applyAction(state, board, { ...a, seat });
  // The monster's turn: the named abilities from its card, in order.
  const turn = (...names) => {
    const card = MONSTER_BY_ID[kind];
    monster.intents = names.map((n) => {
      const a = card.abilities.find((x) => x.name === n);
      return { roll: 1, ability: 0, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) };
    });
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  const give = (p, items) => { p.inventory.equipment = items.map((id) => ({ id })); };
  return { g, board, state, pl, mate, monster, act, turn, give, log, ctx };
}

test('Curseblood Ritual: counted each time; the 3rd sets off a Global Attack (10) and the count starts over', () => {
  const s = setup('skinwalker');
  s.pl.defense = [{ v: 6 }];
  s.turn('Curseblood Ritual');
  s.turn('Curseblood Ritual');
  assert.equal(s.monster.rituals, 2);
  assert.deepEqual(s.pl.injuries, { P: 0, M: 0, S: 0 });
  const ev = s.turn('Curseblood Ritual');
  assert.equal(ev.filter((e) => e.type === 'damage').length, 2, 'both players');
  assert.equal(s.pl.injuries.S, 1, '10 against defense 6');
  assert.equal(s.monster.rituals, 0);
});

test('Reset Curseblood Ritual (Skinwalker’s first weakness mark): a Crystal hit sets the count back to 0', () => {
  const s = setup('skinwalker');
  s.monster.rituals = 2;
  s.monster.pos = s.g.index(9, 5);
  assert.ok(s.act({ type: 'roll' }).ok);
  s.give(s.pl, ['crystal-talisman']);
  s.state.pool = [{ kind: 'black', v: 4 }, { kind: 'black', v: 6 }];
  s.state.slots = []; s.state.defSlots = [];
  assert.ok(s.act({ type: 'use', item: 0, ability: 1, dice: [0, 1] }).ok);   // Bind [4, 6], Crystal
  assert.equal(s.monster.rituals, 0);
});

test('Trigger Regret (White Lady): a Salt hit sets off Regret at once, on every player inside her building', () => {
  const s = setup('white-lady');
  s.monster.pos = s.g.index(6, 3);
  s.pl.pos = s.g.index(6, 4);                                  // inside, next to her
  s.mate.pos = s.g.index(12, 5);                               // out on the street
  assert.ok(s.act({ type: 'roll' }).ok);
  s.give(s.pl, ['rock-salt-shotgun']);
  s.state.pool = [{ kind: 'black', v: 6 }, { kind: 'black', v: 6 }];
  s.state.slots = []; s.state.defSlots = [];
  const r = s.act({ type: 'use', item: 0, ability: 0, dice: [0, 1] });   // Salt Shot
  assert.ok(r.ok, r.error);
  const hits = r.events.filter((e) => e.type === 'damage');
  assert.deepEqual(hits.map((e) => e.seat), [0], 'only the player inside');
  assert.equal(s.pl.injuries.M, 1);
  assert.ok(r.events.findIndex((e) => e.type === 'equipUse') < r.events.findIndex((e) => e.type === 'damage'), 'after the shot itself');
});

test('Regret on her own turn: an Area Attack on everyone inside her building', () => {
  const s = setup('white-lady');
  s.monster.pos = s.g.index(6, 3);
  s.pl.pos = s.g.index(6, 4);
  const ev = s.turn('Regret');
  assert.deepEqual(ev.filter((e) => e.type === 'damage').map((e) => e.seat), [0]);
});

test('Swoop lands beside the nearest player, then she Perches; Silver is no longer a reaction', () => {
  const s = setup('banshee');
  s.give(s.pl, ['heavy-silver-chain']);
  const ev = s.turn('Swoop');
  const landed = ev.find((e) => e.type === 'monsterTeleport').to;
  assert.equal(Math.abs(s.g.coords(landed).x - 10) + Math.abs(s.g.coords(landed).y - 5), 1, 'landed next to P1');
  assert.ok(s.monster.perched, 'then back up on a rooftop (Perch)');
  assert.equal(s.pl.injuries.P, 1);
  assert.ok(!s.state.reactions?.length, 'nothing to answer');
});

test('Banshee: discard Silver on your turn and she drops to the ground on your space at once', () => {
  const s = setup('banshee');
  s.give(s.pl, ['heavy-silver-chain']);
  s.monster.pos = s.g.index(6, 3);
  s.monster.perched = true;
  const opts = discardOptions(s.state, s.pl);
  assert.equal(opts.length, 1);
  assert.ok(s.act({ type: 'discard', item: opts[0].item, track: opts[0].track, monster: opts[0].monster }, 0).ok);
  assert.equal(s.monster.pos, s.pl.pos);
  assert.equal(s.monster.perched, false, 'grounded: in Close range');
  assert.equal(s.pl.inventory.equipment.length, 0);
});

test('Strigoi: discard Holy and the Exhaust is undone (the die is back)', () => {
  const s = setup('strigoi');
  s.monster.pos = s.g.index(9, 5);
  s.give(s.pl, ['heavy-silver-crucifix']);                    // Smite is Holy
  s.pl.defense = [{ kind: 'black', v: 2 }];
  s.state.reactions = [];
  s.turn('Drain');                                            // no Cosor holder: Attack (die) up close, then Exhaust (defensive die)
  assert.equal(s.pl.lostBlack, 1);
  const r = s.state.reactions.find((x) => x.what === 'exhaust');
  assert.ok(r, 'offered for the Exhaust');
  s.state.reactions = [r];
  assert.ok(s.act({ type: 'react', yes: true }, 0).ok);
  assert.equal(s.pl.lostBlack ?? 0, 0);
  assert.deepEqual(s.pl.defense, [{ kind: 'black', v: 2 }]);
});

test('Strigoi Drain: the Cosor holder, wherever they are; one die, then their strongest defense die is exhausted', () => {
  const s = setup('strigoi');
  s.monster.pos = s.g.index(1, 5);                            // far from everyone
  s.mate.carry = [{ item: 'cosor', sharp: true }];
  s.mate.defense = [{ kind: 'black', v: 1 }, { kind: 'black', v: 2 }];
  const ev = s.turn('Drain');
  assert.equal(s.mate.injuries.S, 1, 'the die (4) beats defense 3');
  assert.equal(s.pl.injuries.S, 0, 'not P1, though nearer');
  assert.deepEqual(s.mate.defense, [{ kind: 'black', v: 1 }], 'the 2 is exhausted');
  assert.equal(s.mate.lostBlack, 1);
  assert.ok(ev.some((e) => e.type === 'monsterAttack' && e.seat === 1 && e.ranged), 'a ranged strike');
});

test('Strigoi Charm: everyone within 8 takes 4; the ones it hurts are pulled 4 toward it and lose every defense die', () => {
  const s = setup('strigoi');
  s.monster.pos = s.g.index(4, 5);
  s.pl.defense = [{ kind: 'black', v: 1 }];                   // P1 at 10: 6 away, hurt
  s.mate.defense = [{ kind: 'black', v: 6 }];                 // P2 at 12: 8 away, blocks
  const ev = s.turn('Charm');
  assert.equal(s.pl.injuries.S, 1);
  assert.equal(s.mate.injuries.S, 0);
  assert.equal(s.pl.pos, s.g.index(6, 5), 'pulled 4 spaces toward it');
  assert.equal(s.mate.pos, s.g.index(12, 5), 'its defense held: not pulled');
  assert.equal(s.pl.defense.length, 0, 'its defense dice exhausted');
  assert.deepEqual(s.mate.defense, [{ kind: 'black', v: 6 }]);
  assert.equal(ev.filter((e) => e.type === 'step' && e.seat === 0).length, 4);
});

test('Strigoi Unholy Burn: 4 to the Cosor holder, the Cosor drops, and they can’t move or take it back next turn', () => {
  const s = setup('strigoi');
  s.monster.pos = s.g.index(1, 5);
  s.pl.carry = [{ item: 'cosor', sharp: true, blessed: true }];
  s.turn('Unholy Burn');
  assert.equal(s.pl.injuries.P, 1);
  assert.equal(s.pl.carry.length, 0);
  assert.deepEqual(s.state.objective.dropped.map((d) => [d.item, d.cell, d.banned]), [['cosor', s.g.index(10, 5), 0]]);
  assert.ok(s.pl.pinned);
  // Their next turn: pinned, and the Cosor stays on the ground.
  s.state.round += 1;
  assert.ok(s.act({ type: 'roll' }).ok);
  assert.equal(s.pl.carry.length, 0);
  assert.ok(s.state.noMove);
  // The turn after: they pick it up where they stand.
  s.state.round += 1;
  s.state.phase = 'idle'; s.state.pool = []; s.state.cur = 0;
  assert.ok(s.act({ type: 'roll' }).ok);
  assert.equal(s.pl.carry[0]?.item, 'cosor');
  assert.equal(s.pl.carry[0].blessed, true, 'still blessed');
});

test('Shadow People: Fire undoes an Umbral Stab; Crystal keeps lit spaces safe until your next turn', () => {
  const s = setup('shadow-people');
  s.give(s.pl, ['dragons-breath-shotgun']);                   // Fire
  const lit = s.pl.pos;
  s.board.light[lit] = 1;
  onPlayerEnters(s.state, s.board, s.pl, lit, s.ctx, []);
  assert.equal(s.pl.injuries.P, 1);
  assert.ok(s.act({ type: 'react', yes: true }, 0).ok);
  assert.equal(s.pl.injuries.P, 0);
  s.state.flags.noLight = { seat: 0, round: s.state.round };
  const ev = [];
  onPlayerEnters(s.state, s.board, s.pl, lit, s.ctx, ev);
  assert.ok(!ev.some((e) => e.type === 'damage'), 'safe');
});

test('Ushi-Oni Run Down: charges 5 through the nearest player and on; everyone in its path takes a die', () => {
  const s = setup('ushi-oni');
  s.monster.pos = s.g.index(7, 5);                            // P1 at 10, P2 at 12
  s.pl.defense = []; s.mate.defense = [];
  s.turn('Run Down');
  assert.equal(s.monster.pos, s.g.index(12, 5), 'through P1 and on, 5 spaces');
  assert.equal(s.pl.injuries.P, 1, 'P1 trampled');
  assert.equal(s.mate.injuries.P, 1, 'P2 at the end of the charge too');
});

test('Run Down: no one in the path, no one hurt', () => {
  const s = setup('ushi-oni');
  s.monster.pos = s.g.index(1, 5);                            // P1 is 9 away: the charge stops short
  s.turn('Run Down');
  assert.equal(s.monster.pos, s.g.index(6, 5));
  assert.equal(s.pl.injuries.P + s.mate.injuries.P, 0);
});

test('the Banshee rises onto the rooftop over her Lair (the nearest roof to an outdoor Lair)', () => {
  const s = setup('banshee');
  s.monster.pos = s.g.index(9, 5);                    // a street: her Lair outdoors
  s.monster.perched = false;
  assert.ok(riseOnRoof(s.state, s.board, s.monster));
  const { x } = s.g.coords(s.monster.pos);
  assert.equal(s.g.cells[s.monster.pos].area, 'indoor');
  assert.equal(x, 7, 'the nearest building’s roof');
  assert.ok(s.monster.perched);
  const w = setup('werewolf');
  assert.ok(!riseOnRoof(w.state, w.board, w.monster), 'only monsters that Perch');
});

// Poltergeist: Salt disrupts a whole attack (react 'disrupt', reactions.js offerGroup).
function polter() {
  const s = setup('poltergeist');
  s.state.mystery = { ...(s.state.mystery ?? {}), spawnCell: s.g.index(6, 2) };
  s.pl.pos = s.g.index(6, 3);
  s.state.players[1].pos = s.g.index(7, 3);
  return s;
}
test('Poltergeist Torment hits everyone inside; one Salt discard undoes it for all of them', () => {
  const s = polter();
  s.give(s.state.players[1], ['salt-lick']);          // only P2 carries salt
  s.turn('Torment');
  assert.equal(s.pl.injuries.M, 1);
  assert.equal(s.state.players[1].injuries.M, 1);
  assert.equal(s.state.reactions.length, 1);
  assert.equal(s.state.reactions[0].seat, 1, 'P2 decides');
  assert.ok(s.act({ type: 'react', yes: true }, 1).ok);
  assert.deepEqual(s.pl.injuries, { P: 0, M: 0, S: 0 });
  assert.deepEqual(s.state.players[1].injuries, { P: 0, M: 0, S: 0 });
  assert.equal(s.state.players[1].inventory.equipment.length, 0);
  assert.ok(!s.state.reactions.length);
});
test('Poltergeist: declined, the next one hit with Salt is asked; kept by all, the hits stand', () => {
  const s = polter();
  s.give(s.pl, ['salt-lick']);
  s.give(s.state.players[1], ['salt-lick']);
  s.turn('Torment');
  assert.ok(s.act({ type: 'react', yes: false }, 0).ok);
  assert.equal(s.state.reactions[0].seat, 1);
  assert.ok(s.act({ type: 'react', yes: false }, 1).ok);
  assert.equal(s.pl.injuries.M, 1);
  assert.equal(s.pl.inventory.equipment.length, 1);
});
test('Poltergeist Heave disrupted: the damage and the Pin are undone', () => {
  const s = polter();
  s.give(s.pl, ['salt-lick']);
  s.turn('Heave');
  assert.ok(s.pl.pinned, 'P1 (nearest the Lair) is pinned');
  assert.equal(s.state.reactions.length, 1);
  assert.ok(s.act({ type: 'react', yes: true }, 0).ok);
  assert.ok(!s.pl.pinned);
  assert.deepEqual(s.pl.injuries, { P: 0, M: 0, S: 0 });
});

test('Poltergeist: two attacks waiting on one Salt item: the second answer finds it spent, and that hit stands', () => {
  const s = polter();
  s.give(s.pl, ['salt-lick']);
  s.turn('Heave');
  s.state.reactions.push({ ...s.state.reactions[0] });
  assert.ok(s.act({ type: 'react', yes: true }, 0).ok);
  assert.equal(s.pl.inventory.equipment.length, 0);
  if (s.state.reactions.length) assert.ok(s.act({ type: 'react', yes: true }, 0).ok);
  assert.ok(!s.state.reactions?.length);
});
test('Poltergeist: with 4 investigators its hits deal 1 more', () => {
  const dealt = (players) => {
    const s = polter();
    s.state.config.players = players;
    s.ctx.randInt = () => 4;                            // every die rolls 5: Heave
    declareIntent(s.state, s.board, s.monster, s.ctx, []);
    return s.monster.intents[0].ops.find((o) => o.dmg)?.dmg.fixed;
  };
  assert.equal(dealt(3), 5);
  assert.equal(dealt(4), 6);
});
