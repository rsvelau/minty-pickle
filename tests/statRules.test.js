// Character stats, phase 2 (docs/STATS_AND_CARDS_SPEC.md §4): the rules a stat changes. Speed (steps),
// Sleuthing (sight range, Investigate, Evidence), Engineering (the health of doors you shut), Alchemy
// (how long a Salt Circle lasts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { publicState, matchesEvidence } from '../src/game/mystery.js';
import { MONSTER_BY_ID } from '../src/game/cards/monsters.js';
import { lookAround } from '../src/game/sight.js';
import { saltedCells } from '../src/game/monsterTurn.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { GRADES, STATS, CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { sightRange, matRules } from '../src/game/stats.js';

for (const g of GRADES) CHARACTER_BY_ID[`all-${g}`] = { id: `all-${g}`, name: `All ${g}`, stats: Object.fromEntries(STATS.map((s) => [s.id, g])) };

// A street (row 12) with Investigation spaces at x 10..17; objective sites on row 0 for the mystery.
function street() {
  const g = new GridState(20, 26);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 12), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  ['church', 'hotel', 'bar', 'hospital', 'boutique', 'curio', 'funeral', 'outdoor'].forEach((site, k) => g.apply(g.index(k * 2, 0), { marker: 'objective', site }, { silent: true }));
  for (let x = 10; x < 18; x++) g.apply(g.index(x, 12), { marker: 'investigation' }, { silent: true });
  return g;
}
const game = (character, players = 1) => {
  const board = createBoard(street());
  const { state } = newGame(board, { seed: 3, config: { players, litMoveBonus: 0 }, characters: [character, 'all-B'] });   // (no light bonus: tests/movementDefense.test.js)
  const act = (a) => applyAction(state, board, { ...a, seat: state.cur });
  return { board, state, act };
};
// Step one cell west onto the next Investigation space and say yes, with `bag` in the bag.
function investigateNext(state, act, bag) {
  if (state.phase === 'slotting') act({ type: 'end' });
  state.bag = [...bag];
  act({ type: 'roll' });
  state.pool = [{ kind: 'black', v: 1 }];
  act({ type: 'slot', die: 0 });
  act({ type: 'move' });
  if (state.phase === 'choosing') act({ type: 'choose', cell: state.options.reduce((a, o) => (o.i < a.i ? o : a)).i });
  if (state.phase === 'asking') act({ type: 'investigate', yes: true });
}

test('Speed (its own ladder, 2026-12-08: E −2, D and C −1): the turn’s steps + the modifier, never fewer than one per Movement die', () => {
  for (const [who, dice, want] of [['all-E', [1, 2], 2], ['all-E', [6, 5], 9], ['all-D', [6, 5], 10], ['all-C', [6, 5], 10], ['all-SS', [1, 1], 5], ['all-B', [3, 2], 5], [null, [3, 2], 5]]) {
    const { state, act } = game(who);
    act({ type: 'roll' });
    state.pool = dice.map((v) => ({ kind: 'black', v }));
    act({ type: 'slot', die: 0 }); act({ type: 'slot', die: 1 });
    assert.ok(act({ type: 'move' }).ok);
    assert.equal(state.roll, want, `${who} ${dice}`);
  }
});

test('Sleuthing: an investigator below B only reveals markers so far along the line of sight', () => {
  const g = new GridState(20, 3);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 1), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 1), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  for (const x of [3, 5, 8, 12]) g.apply(g.index(x, 1), { marker: 'whiteDice' }, { silent: true });
  const board = createBoard(g);
  const seen = (who) => {
    const st = { seenMarkers: [], config: { stats: true }, players: [] };
    const range = sightRange(st, { character: who });
    return lookAround(st, board, [{ cell: g.index(0, 1), range }], undefined).map((i) => g.coords(i).x).sort((a, b) => a - b);
  };
  assert.deepEqual(seen('all-E'), [3]);
  assert.deepEqual(seen('all-D'), [3, 5]);
  assert.deepEqual(seen('all-C'), [3, 5, 8]);
  assert.deepEqual(seen('all-B'), [3, 5, 8, 12]);
  assert.deepEqual(seen(null), [3, 5, 8, 12]);
});

test('Sleuthing: Investigate at A draws 2 and keeps 1 (the other goes back); SS draws 3, keeps 1, and sees the cards first', () => {
  const a = game('all-A');
  investigateNext(a.state, a.act, ['equipment', 'event', 'evidence', 'event']);
  assert.equal(a.state.phase, 'obolPicking');
  assert.equal(a.state.obolPick.drawn.length, 2);
  assert.equal(a.state.obolPick.keep, 1);
  assert.match(a.act({ type: 'keepObols', keep: [0, 1] }).error, /keep 1/);
  const kept = a.state.obolPick.drawn[0];
  assert.ok(a.act({ type: 'keepObols', keep: [0] }).ok);
  assert.equal(a.state.bag.length, 3, 'one back in the bag');
  assert.deepEqual(a.state.players[0].inventory.obolcraft.map((o) => o.type), [kept]);
  // SS: as S (keep 1 of 3), seeing first the Event and Equipment cards those Obols would bring.
  const ss = game('all-SS');
  ss.state.decks.events.push('police-patrol');
  ss.state.decks.equipment.push(ss.state.decks.equipment[0]);
  const topEq = ss.state.decks.equipment.at(-1);
  investigateNext(ss.state, ss.act, ['event', 'equipment', 'attack']);
  assert.equal(ss.state.obolPick.drawn.length, 3);
  assert.equal(ss.state.obolPick.keep, 1);
  assert.deepEqual(ss.state.obolPick.peek, { event: 'police-patrol', equipment: topEq });
  assert.match(ss.act({ type: 'keepObols', keep: [0, 1] }).error, /keep 1/);
  const n = ss.state.obolPick.drawn.indexOf('equipment');
  assert.ok(ss.act({ type: 'keepObols', keep: [n] }).ok);
  assert.equal(ss.state.players[0].inventory.equipment.at(-2).id, topEq, 'the card seen is the first drawn (an Equipment find brings two)');
  // Only the kinds drawn are shown; S sees nothing.
  const ss2 = game('all-SS');
  investigateNext(ss2.state, ss2.act, ['evidence', 'attack', 'attack', 'evidence']);
  assert.deepEqual(ss2.state.obolPick.peek, {});
  const s1 = game('all-S');
  investigateNext(s1.state, s1.act, ['event', 'equipment', 'attack']);
  assert.equal(s1.state.obolPick.peek, undefined);
  // At B (or no character), one Obol as always.
  const b = game('all-B');
  investigateNext(b.state, b.act, ['equipment', 'event']);
  assert.notEqual(b.state.phase, 'obolPicking');
  assert.equal(b.state.players[0].inventory.obolcraft.length, 1);
});

test('Sleuthing: at E the Evidence card turns at random; S and SS also rule out 1 / 2 suspects for the team', () => {
  const e = game('all-E');
  investigateNext(e.state, e.act, ['evidence']);
  assert.notEqual(e.state.phase, 'revealing', 'no choice at E');
  assert.equal(e.state.mystery.flipped.length, 1);
  assert.equal(e.state.mystery.ruledOut, undefined, 'E rules nothing out');
  for (const [who, n] of [['all-S', 1], ['all-SS', 2]]) {
    for (let seed = 1; seed <= 6; seed++) {
      const board = createBoard(street());
      const { state } = newGame(board, { seed, config: { players: 2 }, characters: [who, 'all-B'] });
      const act = (x) => applyAction(state, board, { ...x, seat: state.cur });
      investigateNext(state, act, ['evidence']);
      assert.equal(state.phase, 'revealing', 'still chosen at S / SS');
      assert.ok(act({ type: 'reveal', card: 0 }).ok);
      const m = state.mystery;
      // n struck off, or fewer when no other suspect still fits the evidence (it depends on the seed's deal).
      const left = (m.pool ?? []).filter((id) => id !== m.monster && !m.ruledOut.includes(id)
        && matchesEvidence(MONSTER_BY_ID[id], { attack: m.attack?.code ?? null, cards: m.found.filter((f) => f.kind !== 'attack'), ruledOut: m.ruledOut }));
      assert.ok(m.ruledOut.length === n || (m.ruledOut.length < n && !left.length), `${who} seed ${seed}`);
      assert.ok(!m.ruledOut.includes(m.monster), 'never the real monster');
      assert.deepEqual(publicState(state).mystery.ruledOut, m.ruledOut, 'everyone sees it');
    }
  }
});

test('Hand over: one card or Obol a turn, free, to a teammate on your space', () => {
  const board = createBoard(street());
  const { state } = newGame(board, { seed: 5, config: { players: 3 } });
  const [a, b, c] = state.players;
  state.phase = 'slotting';
  a.inventory.equipment = [{ id: 'hunting-rifle', label: 'Hunting Rifle' }, { id: 'kitchen-knife', label: 'Kitchen Knife' }];
  a.inventory.obolcraft = [{ type: 'event' }];
  c.pos = a.pos + 1;                                  // not on the space
  const give = (x) => applyAction(state, board, { type: 'give', seat: 0, ...x });
  assert.match(give({ item: 0, to: 2 }).error, /isn't on your space/);
  assert.ok(give({ item: 0, to: 1 }).ok);
  assert.deepEqual(b.inventory.equipment.map((e) => e.id), ['hunting-rifle']);
  assert.deepEqual(a.inventory.equipment.map((e) => e.id), ['kitchen-knife']);
  assert.match(give({ obol: 0, to: 1 }).error, /already handed something over/);
  state.round++;                                     // a later turn
  assert.ok(give({ obol: 0, to: 1 }).ok);
  assert.equal(b.inventory.obolcraft.length, 1);
  b.dead = true;
  state.round++;
  assert.match(give({ item: 0, to: 1 }).error, /can't take it/);
});

// A street with a door at (11|12, 5) and the player beside it, for shutting doors; a Wendigo to fight.
function doorFight(character, items) {
  const g = new GridState(20, 10);
  for (let x = 0; x < 20; x++) g.apply(g.index(x, 5), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 5), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  g.setEdge('v', 11, 5, 'door');
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 1, config: { players: 1, monster: 'none' }, characters: [character] });
  const pl = state.players[0];
  pl.pos = g.index(10, 5);
  pl.inventory.equipment = items.map((id) => ({ id, label: id }));
  state.pool = [1, 2, 3, 4].map((v) => ({ kind: 'black', v }));
  state.slots = []; state.defSlots = [];
  state.phase = 'slotting';
  const monster = { id: 'm1', kind: 'wendigo', pos: g.index(14, 5), prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [monster];
  const use = (item, ab, dice, target) => applyAction(state, board, { type: 'use', item, ability: ab, dice, target, seat: 0 });
  return { state, use };
}

test('Engineering: a door you nail or chain shut has more health, or less (not turns)', () => {
  const nail = (who) => { const f = doorFight(who, ['cut-spike']); assert.ok(f.use(0, 1, [1, 2]).ok, who); return Object.values(f.state.doorHp ?? {})[0]; };
  assert.equal(nail('all-B'), undefined, 'B: a plain door’s 10, as it always was');
  assert.equal(nail('all-E'), 6);                     // 10 − 2 × 2 (Engineering Potency −2)
  assert.equal(nail('all-SS'), 12);                   // 10 + 1 × 2 (Potency +1)
  const lock = (who) => { const f = doorFight(who, ['iron-chain']); assert.ok(f.use(0, 1, [0, 1]).ok); return Object.values(f.state.doorHp)[0]; };
  assert.equal(lock('all-B'), 12);
  assert.equal(lock('all-E'), 8);                     // 12 − 2 × 2
});

test('Alchemy: a Salt Circle lasts the monster’s next 1 / 2 / 4 turns at C / A / SS', () => {
  for (const [who, turns] of [['all-C', 1], ['all-A', 2], ['all-SS', 4], [null, 1]]) {
    const f = doorFight(who, ['salt-lick']);
    assert.ok(f.use(0, 1, [0]).ok);
    const r0 = f.state.round;
    const held = [];
    for (let k = 0; k < 6; k++) { f.state.round = r0 + k; held.push(saltedCells(f.state).length > 0); }
    assert.deepEqual(held, Array.from({ length: 6 }, (_, k) => k < turns), `${who}`);
  }
});

test('the mat’s lines at a character’s grades', () => {
  const m = matRules(CHARACTER_BY_ID['all-D']);
  assert.equal(m.speed, 'Moves −1 each turn');                 // (SPEED_MOD, 2026-12-08)
  assert.equal(m.defense, 'Defense: Physical −1 · Spiritual −1 · Mental −1');
  assert.equal(matRules(CHARACTER_BY_ID['all-SS']).defense, 'Defense: Physical +3 · Spiritual +3 · Mental +3');
  assert.match(m.sleuthing, /Sight: 5 spaces/);
  assert.equal(m.engineering, 'Inventions: Range 0, Potency −2');
  assert.equal(matRules(CHARACTER_BY_ID['all-SS']).engineering, 'Inventions: Range +2, Potency +1 · Counterweight takes 6 to 8');
  assert.match(matRules(CHARACTER_BY_ID['all-SS']).sleuthing, /draw 3, keep 1, seeing the Event and Equipment cards first · Evidence: rules out 2 more suspects/);
});

test('the dice tray’s move number is the move: every bonus included before Move (movePreview)', async () => {
  const { movePreview } = await import('../src/game/rules.js');
  for (const [who, setup, want] of [
    ['all-B', {}, 5],                                   // 3 + 2
    ['all-E', {}, 3],                                   // Speed E: 5 − 2
    ['all-B', { drinking: true }, 10],                  // Drink ×2
    ['all-B', { moveBonus: 4 }, 9],                     // Close Gap +4
    ['all-SS', { drinking: true, moveBonus: 4 }, 17],   // (5 × 2 + 4) + 3
    ['all-B', { mindset: 'rushed' }, 10],
  ]) {
    const { state, act } = game(who);
    act({ type: 'roll' });
    state.pool = [3, 2].map((v) => ({ kind: 'black', v }));
    if (setup.drinking) state.players[0].drinking = true;
    if (setup.mindset) state.players[0].mindset = setup.mindset;
    if (setup.moveBonus) state.moveBonus = setup.moveBonus;
    act({ type: 'slot', die: 0 }); act({ type: 'slot', die: 1 });
    assert.equal(movePreview(state).total, want, `${who} ${JSON.stringify(setup)} (preview)`);
    assert.ok(act({ type: 'move' }).ok);
    assert.equal(state.roll, want, `${who} ${JSON.stringify(setup)} (the move)`);
  }
});
