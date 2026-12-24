// Survivors, second round (designer, 2026-12-04: docs/SURVIVOR_CARDS.md): the new Survivor cards and their twists,
// the safe places, the cards and skills that help survivors live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { applyDamage } from '../src/game/combat.js';
import { syncRescues, settleRescues, baitFor, runRange, SAFE_RUN, SEARCHLIGHT_RUN, SURVIVOR_SPEC } from '../src/game/rescue.js';
import { choicesFor, GUNS } from '../src/game/eventPlay.js';

// A long street (row 5), the van at the east end (x 39), investigation spots at x 6-17; a shop (indoor) at x 20-22
// on row 4, open to the street.
function setup({ players = 1 } = {}) {
  const g = new GridState(40, 10);
  for (let x = 0; x < 40; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(39, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (let x = 6; x < 18; x++) g.apply(g.index(x, 5), { marker: 'investigation' }, { silent: true });
  for (let x = 20; x < 23; x++) g.apply(g.index(x, 4), { area: 'indoor' }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players, monster: 'none' } });
  const act = (a) => applyAction(state, board, a);
  const draw = (id, { obols = [] } = {}) => {
    for (const p of state.players) p.pos = g.index(18, 5);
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
  return { g, board, state, act, draw };
}
const quiet = { log: () => {}, randInt: (st, n) => Math.floor(Math.random() * n) };
const sync = (s) => syncRescues(s.state, s.board, quiet, [], undefined);
const walkTo = (s, x) => { s.state.players[0].pos = s.g.index(x, 5); sync(s); };
const B = (stats) => ({ c: { id: 'c', name: 'C', stats } });

test('the Elderly Couple: two Lives at the van, two Dies if left', () => {
  const s = setup();
  s.draw('elderly-couple', { obols: ['attack', 'attack', 'attack'] });
  const hand = s.state.players[0].inventory.equipment.length;
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  assert.equal(s.state.players[0].inventory.equipment.length, hand + 2, 'two Equipment cards');
  walkTo(s, 36);
  assert.equal(s.state.rescues[0].status, 'safe');
  assert.deepEqual(s.state.survivors, { live: 2, die: 0 });
  const t = setup();
  t.draw('elderly-couple');
  assert.ok(t.act({ type: 'event', choice: 'die' }).ok);
  assert.deepEqual(t.state.survivors, { live: 0, die: 2 });
});

test('the Lost Child: the move ends, 2 spots exposed, and no investigating while they hold your hand', () => {
  const s = setup();
  s.draw('lost-child');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  assert.equal(Object.keys(s.state.exposed).length, 2);
  assert.equal(s.state.rescues[0].status, 'following');
  s.act({ type: 'end' });
  // Next turn: walk west over an Investigation spot: no question asked.
  const pl = s.state.players[0];
  assert.ok(s.act({ type: 'roll' }).ok);
  s.state.pool = [{ kind: 'black', v: 1 }];
  s.act({ type: 'slot', die: 0, to: 'move' });
  s.act({ type: 'move' });
  for (let k = 0; k < 5 && s.state.phase === 'choosing'; k++) s.act({ type: 'choose', cell: Math.min(...s.state.options.map((o) => o.i)) });
  assert.notEqual(s.state.phase, 'asking');
  assert.ok(s.g.coords(pl.pos).x < 17);
});

test('hits: the Deputy lives on a 4-6; Shepherd, the Stretcher, Cover and the Guardian Angel spare them', () => {
  // The Deputy: over many hits, some kill him and some don't.
  const seen = new Set();
  for (let k = 0; k < 30 && seen.size < 2; k++) {
    const s = setup();
    s.state.rng = 1000 + k * 7919;
    s.draw('wounded-deputy');
    s.state.players[0].defense = [{ kind: 'white', v: 3 }];
    assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
    const pl = s.state.players[0];
    pl.defense = []; pl.defenseUsed = 0; pl.injuries = { P: 0, M: 0, S: 0 };
    applyDamage(s.state, s.board, pl, 'P', 3, quiet, []);
    seen.add(s.state.rescues[0].status);
  }
  assert.deepEqual([...seen].sort(), ['dead', 'following']);

  const hitOnce = (prep) => {
    const s = setup();
    s.draw('trapped-survivor');
    assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
    const pl = s.state.players[0];
    pl.defense = []; pl.defenseUsed = 0; pl.injuries = { P: 0, M: 0, S: 0 };
    prep(s, pl);
    applyDamage(s.state, s.board, pl, 'P', 3, quiet, []);
    return s;
  };
  assert.equal(hitOnce(() => {}).state.rescues[0].status, 'dead');
  assert.equal(hitOnce((s, pl) => { pl.mindset = 'shepherd'; }).state.rescues[0].status, 'following');
  assert.equal(hitOnce((s, pl) => { pl.mindset = 'shepherd'; pl.injuries.P = 2; }).state.rescues[0].status, 'dead', 'Shepherd: not the hit that brings Death’s Door');
  const st = hitOnce((s) => { s.state.rescues[0].stretcher = true; });
  assert.equal(st.state.rescues[0].status, 'following');
  assert.equal(st.state.rescues[0].stretcher, false, 'the straps come loose');
  assert.equal(hitOnce((s, pl) => { pl.coverRound = s.state.round; }).state.rescues[0].status, 'following');
  const ga = hitOnce((s) => { s.state.guardianAngel = 1; });
  assert.equal(ga.state.rescues[0].status, 'following');
  assert.equal(ga.state.guardianAngel, 0);
});

test('safe places: a Police Cruiser, a Safe House (lost when breached), the Searchlight and Speed A', () => {
  const s = setup();
  s.draw('trapped-survivor');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  s.state.safePoints = [{ cell: s.g.index(25, 5), name: 'the police cruiser' }];
  walkTo(s, 25 - SAFE_RUN);
  assert.equal(s.state.rescues[0].status, 'safe', `${SAFE_RUN} from the cruiser`);

  // The Barricaded Shopkeeper: his shop becomes a Safe House; he stays in it.
  const t = setup();
  t.draw('barricaded-shopkeeper', { obols: ['attack', 'attack'] });
  assert.ok(t.act({ type: 'event', choice: 'live' }).ok);
  const shop = t.state.rescues[0];
  assert.equal(shop.status, 'sheltered');
  const h = t.state.safeHouses[0];
  assert.ok(h.cells.includes(t.g.index(21, 4)));
  // Another survivor taken inside: safe.
  t.state.rescues.push({ id: 'x', card: 'trapped-survivor', name: 'X', status: 'following', seat: 0, cell: -1 });
  t.state.players[0].pos = t.g.index(21, 4);
  syncRescues(t.state, t.board, quiet, [], undefined);
  assert.equal(t.state.rescues[1].status, 'safe');
  // The night ends with the shop standing: the Shopkeeper is a Live.
  settleRescues(t.state, quiet, []);
  assert.equal(shop.status, 'safe');
  // A breached door takes the Safe House away (and the Shopkeeper with it).
  const u = setup();
  u.draw('barricaded-shopkeeper', { obols: ['attack', 'attack'] });
  assert.ok(u.act({ type: 'event', choice: 'live' }).ok);
  u.state.safeHouses[0].doors = ['h21,5'];
  u.state.doors = { 'h21,5': 'breached' };
  syncRescues(u.state, u.board, quiet, [], undefined);
  assert.equal(u.state.rescues[0].status, 'dead');
  assert.deepEqual(u.state.survivors, { live: 0, die: 1 });

  // Searchlight: the van's run + 5; Speed A: +2.
  const v = setup();
  assert.equal(runRange(v.state, v.state.players[0]), SAFE_RUN);
  v.state.global = { id: 'searchlight' };
  assert.equal(runRange(v.state, v.state.players[0]), SEARCHLIGHT_RUN);
  v.state.global = null;
  v.state.characters = B({ speed: 'A' });
  v.state.players[0].character = 'c';
  assert.equal(runRange(v.state, v.state.players[0]), SAFE_RUN + 2);
});

test('the Sleepwalker walks to the van on his own; any hit next to him kills him', () => {
  const s = setup();
  s.draw('sleepwalker');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  const r = s.state.rescues[0];
  assert.equal(r.status, 'wandering');
  const x0 = s.g.coords(r.cell).x;
  s.state.round++;
  sync(s);
  assert.equal(s.g.coords(r.cell).x, x0 + 3);
  // A hit on someone next to him.
  const pl = s.state.players[0];
  pl.pos = s.g.index(s.g.coords(r.cell).x + 1, 5);
  pl.defense = []; pl.defenseUsed = 0;
  applyDamage(s.state, s.board, pl, 'P', 3, quiet, []);
  assert.equal(r.status, 'dead');
});

test('the Megaphone calls back a survivor left behind; Volunteer Firefighters carry one to the van', () => {
  const s = setup();
  s.draw('trapped-survivor');
  assert.ok(s.act({ type: 'event', choice: 'die' }).ok);
  assert.deepEqual(s.state.survivors, { live: 0, die: 1 });
  const pl = s.state.players[0];
  pl.inventory.equipment.push({ id: 'megaphone', label: 'Megaphone' });
  s.state.pool = [{ kind: 'black', v: 2 }];
  s.state.slots = []; s.state.defSlots = [];
  s.state.phase = 'slotting';
  const res = s.act({ type: 'use', item: pl.inventory.equipment.length - 1, ability: 0, dice: [0] });
  assert.ok(res.ok, res.error);
  assert.equal(s.state.rescues[0].status, 'following');
  assert.deepEqual(s.state.survivors, { live: 0, die: 0 }, 'the Die is undone');

  const t = setup();
  t.draw('trapped-survivor');
  assert.ok(t.act({ type: 'event', choice: 'die' }).ok);
  t.act({ type: 'end' });
  t.state.used = [];
  t.draw('volunteer-firefighters');
  assert.equal(t.state.rescues[0].status, 'safe');
  assert.deepEqual(t.state.survivors, { live: 1, die: 0 });
});

test('the Escaped Inmate stops one monster attack; Consecrated Ash hides a left survivor from a ghost', () => {
  const s = setup();
  const pl = s.state.players[0];
  pl.inventory.equipment.push({ id: 'kitchen-knife', label: 'Kitchen Knife' });
  s.draw('escaped-inmate');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  pl.defense = []; pl.defenseUsed = 0;
  assert.equal(applyDamage(s.state, s.board, pl, 'P', 3, { ...quiet, monster: true }, []), 'blocked');
  assert.notEqual(applyDamage(s.state, s.board, pl, 'P', 3, { ...quiet, monster: true }, []), 'blocked', 'only once');

  const t = setup();
  t.draw('trapped-survivor');
  assert.ok(t.act({ type: 'event', choice: 'die' }).ok);
  const r = t.state.rescues[0];
  t.state.hazards = [{ id: 'consecrated-ash', cell: r.cell, by: 'found', used: false }];
  assert.equal(baitFor(t.state, t.board, { kind: 'poltergeist' }).length, 0, 'not for an Incorporeal monster');
  assert.equal(baitFor(t.state, t.board, { kind: 'werewolf' }).length, 1);
});

test('stats: Alchemy and Faith make survivors cheaper; the Possessed Neighbour’s two ways in', () => {
  const s = setup();
  s.state.characters = B({ faith: 'C', alchemy: 'C' });
  s.state.players[0].character = 'c';
  s.draw('possessed-neighbour');
  const opts = choicesFor('possessed-neighbour', s.state, s.state.players[0]);
  assert.deepEqual(opts.map((o) => [o.value, o.ok]), [['live', false], ['hits', true], ['die', true]]);
  s.state.characters.c.stats.faith = 'A';
  const blessed = choicesFor('possessed-neighbour', s.state, s.state.players[0]);
  assert.deepEqual(blessed.map((o) => [o.value, o.ok]), [['live', true], ['die', true]]);
  assert.match(blessed[0].label, /free/);
});

test('a Hiding Spot can hide a survivor in tow: safe', () => {
  const s = setup();
  s.draw('trapped-survivor');
  assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
  s.act({ type: 'end' });
  const pl = s.state.players[0];
  s.state.travel = { passages: [], mirrors: [], hiding: [{ cell: pl.pos, used: false }], truck: null };
  assert.ok(s.act({ type: 'roll' }).ok);
  const res = s.act({ type: 'stashSurvivor', survivor: s.state.rescues[0].id });
  assert.ok(res.ok, res.error);
  assert.equal(s.state.rescues[0].status, 'safe');
  assert.equal(s.state.travel.hiding[0].used, true);
});

test('the Wounded Deputy and the Frightened Twins cost a white die: from defense first, else the reserve; never a black one', () => {
  for (const card of ['wounded-deputy', 'frightened-twins']) {
    const s = setup();
    s.draw(card);
    const pl = s.state.players[0];
    pl.defense = [{ kind: 'black', v: 6 }];
    pl.white = 0;
    assert.equal(choicesFor(card, s.state, pl).find((o) => o.value === 'live').ok, false, 'a black die can’t pay');
    pl.white = 2;
    assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
    assert.equal(pl.white, 1, 'one from the reserve');
    assert.deepEqual(pl.defense, [{ kind: 'black', v: 6 }], 'the black die stays');
    assert.equal(pl.lostBlack ?? 0, 0);
    const t = setup();
    t.draw(card);
    const q = t.state.players[0];
    q.defense = [{ kind: 'black', v: 6 }, { kind: 'white', v: 4 }];
    q.white = 1;
    assert.ok(t.act({ type: 'event', choice: 'live' }).ok);
    assert.deepEqual(q.defense, [{ kind: 'black', v: 6 }], 'the white defense die goes first');
    assert.equal(q.white, 1);
  }
});

test('the Wounded Deputy always looks like his card', () => {
  for (const seed of [1, 2, 4]) {
    const s = setup({ players: seed });
    s.draw('wounded-deputy');
    const r = s.state.rescues.at(-1), looks = SURVIVOR_SPEC['wounded-deputy'].looks;
    assert.ok(looks.includes(r.model), r.model);
    assert.match(r.name, /^Deputy /);
  }
});

test('the Wounded Deputy only ever gives a gun; what a survivor is handed is told too', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const s = setup();
    s.state.rng = seed * 7919;
    s.draw('wounded-deputy');
    const pl = s.state.players[0], had = new Set(pl.inventory.equipment);
    pl.white = 2;
    assert.ok(s.act({ type: 'event', choice: 'live' }).ok);
    const got = pl.inventory.equipment.filter((e) => !had.has(e));
    assert.ok(got.length <= 1 && got.every((e) => GUNS.has(e.id)), got.map((e) => e.id).join());
  }
});

test('every survivor in the deck looks like their card; the priest, the nurse and the doctor are called so', () => {
  for (const [card, title] of [['priest-at-the-altar', 'Father'], ['shaken-nurse', 'Nurse'], ['doctor-on-call', 'Dr.'], ['night-shift-mechanic', null]]) {
    const s = setup();
    s.draw(card);
    const r = s.state.rescues.at(-1);
    assert.ok(SURVIVOR_SPEC[card].looks.includes(r.model), `${card}: ${r.model}`);
    if (title) assert.ok(r.name.startsWith(`${title} `), r.name);
  }
});
