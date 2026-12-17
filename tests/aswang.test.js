// The Aswang (designer, 2026-12-15): ★★★, a Physical plain Kill; at midnight it hides among 3 Strangers; Sleuthing
// finds it; hidden, it eats the Stranger nearest itself (and grows); led along unchecked it turns; revealed it hunts the
// most injured; once a night it slips back into the crowd (game/aswang.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { armMonster } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { rescuedCharacters, syncRescues } from '../src/game/rescue.js';
import { publicState } from '../src/game/mystery.js';
import { hide, hiddenTurn, strangers, suspects, lurking, isLurker, lookNeed, sickPrey } from '../src/game/aswang.js';

const AS = MONSTER_BY_ID.aswang;

// A street 30 x 9 with four one-room houses along it (x 2, 10, 18, 26; y 1-2); players at `ps`.
function setup({ ps = [[5, 6], [6, 6], [7, 6]], die = 3 } = {}) {
  const g = new GridState(30, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 30; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  for (const hx of [2, 10, 18, 26]) for (let y = 1; y <= 2; y++) for (let x = hx; x <= hx + 1; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'house' }, { silent: true });
  g.apply(g.index(29, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; });
  state.mystery ??= {};
  state.mystery.deck ??= []; state.mystery.flipped ??= [];
  const monster = { id: 'm1', kind: 'aswang', pos: -1, prev: -1, revealed: true };
  armMonster(monster);
  state.monsters = [];
  const ctx = { state, log: () => {}, randInt: (_s, n) => Math.min(n - 1, die - 1) };
  const pool = (seat, vals) => { state.cur = seat; state.phase = 'slotting'; state.turn = (state.turn ?? 0) + 1; state.pool = vals.map((v) => ({ v, kind: 'black' })); state.slots = []; state.defSlots = []; };
  let k = 0;
  const rnd = (n) => (k++) % n;
  return { g, board, state, monster, ctx, pool, rnd, P: state.players };
}

test('the card: 22 health, toughness 4, 2 dice, ★★★; Physical, weak to salt and holy; not a raider', () => {
  assert.deepEqual([AS.hp, AS.toughness, AS.badge, AS.stars], [22, 4, 2, 3]);
  assert.deepEqual(AS.weakness, ['salt', 'holy']);
  assert.match(AS.objective, /^Kill/);
  assert.ok(!AS.raider);
  assert.equal(MONSTER_TEXT.aswang.track.length, AS.weaknessTrack.length);
  for (const a of AS.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.text);
  assert.deepEqual(parseAbility(AS.abilities[2].text).ops.map((o) => o.op), ['crowd', 'pursue', 'attack']);
});

test('its evidence is its own (2026-12-17): Physical, A Hollow Shape, Mirrors Turned to the Wall, Torn Open From the Sky Side, Bloodstained Room', () => {
  assert.deepEqual(AS.evidence, { attack: 'P', observations: ['HL', 'IR', 'SY'], lair: 'BR' });
  assert.ok(OBSERVATIONS.IR);
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== AS) assert.notEqual(key(c.evidence), key(AS.evidence), c.name);
});

test('midnight: 3 Strangers in 3 different houses, one of them the Aswang (a secret the players never see)', () => {
  const s = setup();
  assert.ok(hide(s.state, s.board, s.monster, 2, s.rnd, s.ctx, []));
  const st = strangers(s.state);
  assert.equal(st.length, 3);
  assert.equal(new Set(st.map((r) => Math.floor(s.g.coords(r.cell).x / 8))).size, 3, 'different houses');
  assert.ok(st.every((r) => s.g.cells[r.cell].area === 'indoor'));
  assert.ok(lurking(s.state));
  assert.equal(st.filter((r) => isLurker(s.state, r)).length, 1);
  assert.equal(s.state.monsters.length, 0, 'no monster on the board');
  const pub = publicState(s.state);
  assert.equal(pub.mystery?.aswang, undefined);
  assert.ok(!JSON.stringify(pub).includes('"stranger":"st'), 'nothing names which one');
});

test('feeding: hidden, it eats the real Stranger nearest itself and grows; the meal is written down', () => {
  const s = setup();
  hide(s.state, s.board, s.monster, 2, s.rnd, s.ctx, []);
  const me = strangers(s.state).find((r) => isLurker(s.state, r));
  const others = strangers(s.state).filter((r) => r !== me);
  const near = others.reduce((b, r) => (Math.abs(s.g.coords(r.cell).x - s.g.coords(me.cell).x) < Math.abs(s.g.coords(b.cell).x - s.g.coords(me.cell).x) ? r : b));
  const [hp, tough] = [s.monster.hp, s.monster.tough];
  hiddenTurn(s.state, s.board, s.ctx, []);
  assert.equal(near.status, 'dead');
  assert.deepEqual([s.monster.hp, s.monster.tough], [hp + 4, tough + 1]);
  assert.equal(s.state.strangerMeals.length, 1);
  assert.equal(s.state.strangerMeals[0].eaten, near.id);
  assert.equal(s.state.survivors.die, 1);
  // The clue: the meal rules out whoever the eaten one wasn't nearest to.
  assert.ok(suspects(s.state, s.board).some((r) => r.id === me.id));
  // The last real one eaten: it reveals itself where it stands.
  hiddenTurn(s.state, s.board, s.ctx, []);
  assert.ok(!lurking(s.state));
  assert.deepEqual(s.state.monsters, [s.monster]);
});

test('look them in the eye: a die of your Sleuthing need; a real one follows you; the Aswang strikes', () => {
  const s = setup();
  hide(s.state, s.board, s.monster, 2, s.rnd, s.ctx, []);
  const st = strangers(s.state);
  const real = st.find((r) => !isLurker(s.state, r));
  const me = st.find((r) => isLurker(s.state, r));
  const need = lookNeed(s.state, s.P[0]);
  s.P[0].pos = real.cell;
  if (need > 1) { s.pool(0, [need - 1]); assert.match(applyAction(s.state, s.board, { type: 'look', seat: 0, stranger: real.id, die: 0 }).error, /Sleuthing/); }
  s.pool(0, [need]);
  assert.ok(applyAction(s.state, s.board, { type: 'look', seat: 0, stranger: real.id, die: 0 }).ok);
  assert.equal(real.checked, true);
  assert.deepEqual([real.status, real.seat], ['following', 0]);
  s.P[1].pos = me.cell;
  s.pool(1, [6]);
  assert.ok(applyAction(s.state, s.board, { type: 'look', seat: 1, stranger: me.id, die: 0 }).ok);
  assert.ok(!lurking(s.state));
  assert.equal(s.state.monsters[0], s.monster);
  assert.ok(s.monster.intents?.length, 'it declares its next action');
  assert.ok(strangers(s.state).every((r) => r.checked), 'everyone else is known to be real now');
});

test('taken along unchecked, it turns on its escort at the end of the round', () => {
  const s = setup();
  hide(s.state, s.board, s.monster, 2, s.rnd, s.ctx, []);
  const me = strangers(s.state).find((r) => isLurker(s.state, r));
  s.P[0].pos = me.cell;
  s.state.cur = 0; s.state.phase = 'idle';
  assert.ok(applyAction(s.state, s.board, { type: 'lead', seat: 0, stranger: me.id }).ok);
  assert.equal(me.status, 'following');
  const events = [];
  hiddenTurn(s.state, s.board, s.ctx, events);
  assert.ok(!lurking(s.state));
  assert.ok(events.some((e) => e.type === 'damage' && e.seat === 0));
});

test('a rescued Stranger is a Live, never a recruit', () => {
  const s = setup();
  hide(s.state, s.board, s.monster, 2, s.rnd, s.ctx, []);
  const real = strangers(s.state).find((r) => !isLurker(s.state, r));
  assert.equal(real.character, null);
  real.status = 'safe';
  s.state.won = true;
  assert.deepEqual(rescuedCharacters(s.state, 3), []);
});

test('revealed, it hunts the most injured; once a night it slips back into the crowd, then its 6 is a blow', () => {
  const s = setup();
  s.P[1].injuries = { P: 2 };
  assert.deepEqual(sickPrey(s.P).map((p) => p.seat), [1]);
  s.monster.pos = s.g.index(14, 6);
  s.state.monsters = [s.monster];
  const a = AS.abilities[2];
  const turn = () => {
    s.monster.intents = [{ roll: 6, ability: 2, name: a.name, kind: a.kind, text: a.text, ...parseAbility(a.text) }];
    const events = [];
    executeIntent(s.state, s.board, s.monster, s.ctx, events);
    return events;
  };
  turn();
  assert.ok(lurking(s.state));
  assert.equal(s.state.monsters.length, 0);
  assert.equal(strangers(s.state).length, 3);
  // Out again, the 6 is a blow now.
  const me = strangers(s.state).find((r) => isLurker(s.state, r));
  s.P[0].pos = me.cell; s.pool(0, [6]);
  applyAction(s.state, s.board, { type: 'look', seat: 0, stranger: me.id, die: 0 });
  assert.ok(!lurking(s.state));
  const events = turn();
  assert.ok(!lurking(s.state), 'no second slip');
  assert.ok(events.some((e) => e.type === 'monsterAttack' || e.type === 'monsterStep'));
});

test('an unchecked Stranger in tow does not die with a blow on the escort: the Aswang shrugs it off', () => {
  const s = setup();
  hide(s.state, s.board, s.monster, 2, s.rnd, s.ctx, []);
  const me = strangers(s.state).find((r) => isLurker(s.state, r));
  Object.assign(me, { status: 'following', seat: 0, cell: s.P[0].pos });
  s.P[0].dead = true;
  syncRescues(s.state, s.board, s.ctx, [], null);
  assert.ok(!lurking(s.state));
  assert.equal(me.status, 'gone');
});
