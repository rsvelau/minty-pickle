// The survivors' tally cards and the hazard rules for monsters (designer, 2026-12-04): Grateful Townsfolk,
// Survivor's Guilt, Survivor's Testimony, Town in Panic, Trapped Survivor, Shaken Nurse, Distant Screams;
// Overgrown Brambles (hold a monster once; health; Fire and bladed weapons), Flooded Out (slows monsters within 1;
// floaters unaffected; Wet Trail monsters go further). And the expert bots' judgement of Event cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent } from '../src/game/monsterTurn.js';
import { attackObol } from '../src/game/mystery.js';
import { BRAMBLE_HP } from '../src/game/eventPlay.js';
import { makeBot } from '../src/game/bot.js';

// and a small building (x 2-4, y 2-4) with a door at (3,5)->(3,4).
function setup({ players = 1 } = {}) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (let y = 2; y < 5; y++) for (let x = 2; x < 5; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'hardwood' }, { silent: true });
  for (let x = 2; x < 5; x++) { g.setEdge('h', x, 2, 'wall'); g.setEdge('h', x, 5, x === 3 ? 'door' : 'wall'); }
  for (let y = 2; y < 5; y++) { g.setEdge('v', 2, y, 'wall'); g.setEdge('v', 5, y, 'wall'); }
  for (let x = 6; x < 18; x++) g.apply(g.index(x, 5), { marker: 'investigation' }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players, monster: 'none' } });
  const act = (a) => applyAction(state, board, a);
  // Draw `id` from the Event deck at the next spot (one step west).
  const draw = (id, { obols = [] } = {}) => {
    state.decks.events.push(id);
    state.bag = ['event'];
    state.players[state.cur].inventory.obolcraft = obols.map((type) => ({ type }));
    assert.ok(act({ type: 'roll' }).ok);
    state.pool = [{ kind: 'black', v: 1 }];
    act({ type: 'slot', die: 0, to: 'move' });
    act({ type: 'move' });
    for (let k = 0; k < 5 && state.phase === 'choosing'; k++) act({ type: 'choose', cell: Math.min(...state.options.map((o) => o.i)) });
    assert.equal(state.phase, 'asking');
    act({ type: 'investigate', yes: true });
  };
  const finish = () => {
    for (let k = 0; k < 20 && state.phase !== 'idle'; k++) {
      if (state.phase === 'choosing') act({ type: 'choose', cell: Math.min(...state.options.map((o) => o.i)) });
      else if (state.phase === 'asking') act({ type: 'investigate', yes: false });
      else if (state.phase === 'eventing') act({ type: 'event', choice: 'skip' }).ok || act({ type: 'event', choice: 'die' });
      else if (!act({ type: 'end' }).ok) break;
    }
  };
  return { g, board, state, act, draw, finish };
}


const tally = (s, live, die) => { s.state.survivors = { live, die }; };

test('Grateful Townsfolk: an Obol for each survivor who Lived, up to 3', () => {
  const s = setup();
  tally(s, 5, 0);
  s.draw('grateful-townsfolk');
  // The Event Obol just drawn, plus 3.
  assert.equal(s.state.players[0].inventory.obolcraft.length, 4);
  const t = setup();
  t.draw('grateful-townsfolk');
  assert.equal(t.state.players[0].inventory.obolcraft.length, 1);
});

test('Survivor’s Guilt: one Mental hit, and one more for each survivor who Died (up to 3 more)', () => {
  for (const [die, hits] of [[0, 1], [2, 3], [9, 4]]) {
    const s = setup();
    tally(s, 0, die);
    s.draw('survivors-guilt');
    assert.equal(s.state.log.filter((l) => /Survivor’s Guilt hits/.test(l)).length, hits, `${die} died`);
  }
});

test('Survivor’s Testimony: Evidence only if a survivor Lived', () => {
  const s = setup();
  s.state.mystery = { deck: [{ kind: 'observation', code: 'CM' }], flipped: [], found: [] };
  s.draw('survivors-testimony');
  assert.ok(!s.state.mystery.pendingReveal, 'no one to tell');
  const t = setup();
  t.state.mystery = { deck: [{ kind: 'observation', code: 'CM' }], flipped: [], found: [] };
  tally(t, 1, 0);
  t.draw('survivors-testimony');
  assert.ok(t.state.mystery.pendingReveal, 'an Evidence card to turn');
});

test('Town in Panic: Attack Obols hit 1 harder while more have Died than Lived', () => {
  const s = setup();
  const amount = () => {
    const ev = [];
    s.state.mystery = { monster: 'werewolf', attack: { code: 'P' }, found: [] };
    s.state.players[0].defense = [];
    attackObol(s.state, s.board, s.state.players[0].pos, { log: () => {}, randInt: () => 2, cellLabel: () => '', time: () => '' }, ev);
    return ev.find((e) => e.type === 'damage').amount;
  };
  s.state.global = { id: 'town-in-panic' };
  tally(s, 1, 1);
  assert.equal(amount(), 3);
  tally(s, 0, 1);
  s.state.players[0].injuries = { P: 0, M: 0, S: 0 };
  assert.equal(amount(), 4);
});

test('Trapped Survivor: Live ends your turn and hands you an Equipment card', () => {
  const s = setup();
  s.draw('trapped-survivor');
  const pl = s.state.players[0];
  const before = pl.inventory.equipment.length;
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  assert.equal(pl.inventory.equipment.length, before + 1);
  assert.deepEqual(s.state.survivors, { live: 1, die: 0 });
  assert.notEqual(s.state.phase, 'eventing');
});

test('Shaken Nurse: Live costs 2 Obols and heals the worst injury of everyone within 3', () => {
  const s = setup({ players: 2 });
  s.state.players[0].injuries = { P: 2, M: 1, S: 0 };
  s.state.players[1].injuries = { P: 0, M: 0, S: 1 };
  s.state.players[1].pos = s.g.index(0, 5);   // too far
  s.draw('shaken-nurse');
  assert.match(s.act({ type: 'event', choice: 'live' }).error, /not available/);   // 2 Obols needed: only the one just drawn
});
test('Shaken Nurse heals', () => {
  const s = setup({ players: 2 });
  s.state.players[0].injuries = { P: 2, M: 1, S: 0 };
  s.state.players[1].injuries = { P: 0, M: 0, S: 1 };
  s.draw('shaken-nurse', { obols: ['attack', 'event'] });
  s.state.players[1].pos = s.state.players[0].pos;
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  assert.deepEqual(s.state.players[0].injuries, { P: 1, M: 1, S: 0 });
  assert.deepEqual(s.state.players[1].injuries, { P: 0, M: 0, S: 0 });
});

test('Distant Screams: the −2 holds only while no survivor has Died', () => {
  const s = setup();
  s.state.players[0].defense = [];
  s.draw('distant-screams');
  const a = s.state.log.find((l) => /Distant Screams hits/.test(l));
  const t = setup();
  t.state.players[0].defense = [];
  tally(t, 0, 1);
  t.draw('distant-screams');
  const b = t.state.log.find((l) => /Distant Screams hits/.test(l));
  const n = (l) => Number(/for (\d+)/.exec(l)[1]);
  assert.equal(n(b) - n(a), Math.min(2, n(b)), `${a} / ${b}`);   // (a roll of 1 or 2 bottoms out at 0)
});

// --- hazards and monsters ---------------------------------------------------------------
function walker(kind, hazard, { n = 8 } = {}) {
  const s = setup();
  const pl = s.state.players[0];
  pl.pos = s.g.index(6, 5);
  s.state.hazards = [{ id: hazard, cell: s.g.index(12, 5), by: 'found', seat: 0, waitFor: null, used: false }];
  const m = { id: 'm1', kind, pos: s.g.index(16, 5), prev: -1, revealed: true };
  armMonster(m);
  s.state.monsters = [m];
  m.intents = [{ roll: 1, name: 'Walk', kind: 'physical', ops: [{ op: 'pursue', n }], unknown: [] }];
  executeIntent(s.state, s.board, m, { state: s.state, log: () => {}, randInt: () => 2 }, []);
  return { s, m, h: s.state.hazards[0], x: s.g.coords(m.pos).x };
}

test('Overgrown Brambles hold a monster up once, and are torn apart', () => {
  const { m, h, x } = walker('werewolf', 'overgrown-brambles');
  assert.equal(x, 12, 'stopped in the brambles');
  assert.equal(h.used, true, 'and they are gone');
  // An Incorporeal monster drifts through.
  const ghost = walker('poltergeist', 'overgrown-brambles');
  assert.equal(ghost.x, 8);
  assert.equal(ghost.h.used, false);
  void m;
});

test('Flooded Out slows a walking monster within 1; floaters are unaffected; a Wet Trail monster goes further', () => {
  assert.equal(walker('werewolf', 'flooded-out').x, 11, 'three flooded spaces (13, 12, 11) cost a step each');
  for (const kind of ['banshee', 'poltergeist']) assert.equal(walker(kind, 'flooded-out').x, walker(kind, 'none').x, `the ${kind} floats over it`);
  assert.equal(walker('ushi-oni', 'flooded-out', { n: 4 }).x, 11, 'Wet Trail: 5 spaces instead of 4');
  assert.equal(walker('werewolf', 'flooded-out', { n: 4 }).x, 13, 'the same 4 steps for a werewolf: 15, 14, 13 (flooded), and the last one lost');
});

test('Brambles have health: Fire and bladed weapons cut them down; a blunt weapon can’t', () => {
  const s = setup();
  const pl = s.state.players[0];
  pl.pos = s.g.index(10, 5);
  s.state.hazards = [{ id: 'overgrown-brambles', cell: s.g.index(11, 5), by: 'found', seat: 0, waitFor: null, used: false }];
  pl.inventory.equipment = [{ id: 'baseball-bat', label: 'Baseball Bat' }, { id: 'weathered-machete', label: 'Weathered Machete' }];
  s.state.phase = 'slotting'; s.state.slots = []; s.state.defSlots = [];
  s.state.pool = [{ kind: 'black', v: 4 }, { kind: 'black', v: 2 }];
  assert.ok(!s.act({ type: 'use', item: 0, ability: 0, dice: [0], target: { bramble: s.g.index(11, 5) } }).ok, 'a bat won’t cut them');
  const r = s.act({ type: 'use', item: 1, ability: 0, dice: [0], target: { bramble: s.g.index(11, 5) } });
  assert.ok(r.ok, r.error);
  const h = s.state.hazards[0];
  assert.ok(h.hp < BRAMBLE_HP);
  assert.equal(h.used, h.hp === 0);
});

test('expert bots judge Event cards: no Message Cypher without the time, Huddled Survivors costs too much', () => {
  const s = setup();
  const bot = makeBot(s.board, { expert: true });
  s.state.mystery = { deck: [{}, {}], flipped: [], found: [], identified: false };
  s.state.clockShift = s.state.config.turnsToMidnight - 3;   // three rounds left
  s.draw('message-cypher');
  assert.equal(bot.act(s.state).choice, 'skip');
  s.state.clockShift = 0;
  assert.equal(bot.act(s.state).choice, 'use');
  s.finish();
  const t = setup();
  const tb = makeBot(t.board, { expert: true });
  t.draw('huddled-survivors');
  assert.equal(tb.act(t.state).choice, 'die');
});
