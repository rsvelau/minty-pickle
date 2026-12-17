// The Ahool (designer, 2026-12-16): ★★★★, a Physical plain Kill and a raider. It circles (aloft, out of reach), picks
// its Quarry (the most isolated investigator outdoors) and cries; then it dives, lands beside them and is Down. A
// Talon Dive through Defense Clutches them: carried off and dropped where they are most alone, unless a blow gets
// through its toughness first. With everyone indoors it slams onto a roof (Long range only up there) (game/ahool.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';
import { armMonster, hurtMonster, toughnessOf } from '../src/game/equipmentPlay.js';
import { executeIntent, parseAbility } from '../src/game/monsterTurn.js';
import { MONSTER_BY_ID, MONSTER_CARDS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { OBSERVATIONS } from '../src/game/cards/evidence.js';
import { cellRange } from '../src/game/cards/injuries.js';
import { riseAhool, ahoolIntents, quarryOf, ahoolReach, groundAhool, letGo, canFree } from '../src/game/ahool.js';

const AH = MONSTER_BY_ID.ahool;

// A street, with a building at x 10-12, y 0-2.
function setup({ at = [2, 6], ps = [[5, 4], [14, 6], [15, 6]], die = 6 } = {}) {
  const g = new GridState(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: x >= 10 && x <= 12 && y <= 2 ? 'indoor' : 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 8), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 4, config: { players: ps.length, monster: 'none' } });
  state.players.forEach((pl, n) => { pl.pos = g.index(...ps[n]); pl.defense = []; pl.inventory.equipment = []; });
  const monster = { id: 'm1', kind: 'ahool', pos: g.index(...at), prev: -1, revealed: true };
  armMonster(monster);
  riseAhool(monster);
  state.monsters = [monster];
  const ctx = { state, log: () => {}, randInt: () => die - 1 };
  const turn = () => {
    monster.intents = ahoolIntents(state, board, monster, () => die);
    const events = [];
    executeIntent(state, board, monster, ctx, events);
    return events;
  };
  return { g, board, state, monster, turn, ctx, P: state.players };
}
const hurt = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);

test('the card: 40 health, toughness 4, ★★★★; Physical, weak to fire and iron; a Kill and a raider', () => {
  assert.deepEqual([AH.hp, AH.toughness, AH.stars], [40, 4, 4]);
  assert.deepEqual(AH.weakness, ['fire', 'iron']);
  assert.ok(AH.raider);
  assert.match(AH.objective, /^Kill/);
  assert.equal(MONSTER_TEXT.ahool.track.length, AH.weaknessTrack.length);
  for (const a of AH.abilities) { assert.deepEqual(parseAbility(a.text).unknown, [], a.text); assert.ok(MONSTER_TEXT.ahool.says[a.name], a.name); }
});

test('its evidence is its own (2026-12-17): Physical, Torn Open From the Sky Side, Claw Marks in a Locked Room, Glass Broken Outward, Hidden Cavern', () => {
  assert.deepEqual(AH.evidence, { attack: 'P', observations: ['SY', 'CM', 'GL'], lair: 'HC' });
  assert.ok(AH.evidence.observations.every((o) => OBSERVATIONS[o]?.text));
  const key = (e) => [e.attack, [...e.observations].sort().join(), e.lair].join('|');
  for (const c of MONSTER_CARDS) if (c !== AH) assert.notEqual(key(c.evidence), key(AH.evidence), c.name);
});

test('the Quarry: the investigator outdoors farthest from their nearest teammate; indoors you never are', () => {
  const s = setup();
  assert.equal(quarryOf(s.state, s.board), s.P[0], 'P1 stands alone');
  s.P[0].pos = s.g.index(11, 1);   // indoors
  assert.notEqual(quarryOf(s.state, s.board), s.P[0]);
});

test('aloft nothing reaches it; on a roof only Long range; Down, anything', () => {
  const s = setup();
  assert.equal(ahoolReach(s.monster, { range: 'long' }), false);
  s.monster.aloft = false; s.monster.roofed = true;
  assert.equal(ahoolReach(s.monster, { range: 'close' }), false);
  assert.equal(ahoolReach(s.monster, { range: 'mid' }), false);
  assert.equal(ahoolReach(s.monster, { range: 'long' }), true);
  s.monster.roofed = false;
  assert.equal(ahoolReach(s.monster, { range: 'close' }), true);
  assert.equal(toughnessOf(s.monster), 4);
});

test('circling: it picks its Quarry and cries at everyone beside them (a Mental die)', () => {
  const s = setup({ ps: [[5, 4], [6, 4], [15, 6], [16, 6]] });
  // P1 and P2 together, P3 and P4 together: equally alone; the tie goes to the lower seat.
  s.turn();
  assert.equal(s.monster.quarry, 0);
  assert.equal(s.monster.aloft, true);
  assert.equal(s.monster.beat, 'dive');
  assert.ok((s.P[1].injuries?.M ?? 0) >= 1, 'P2, beside the Quarry, takes the call');
  assert.equal(hurt(s.P[2]), 0);
});

test('the Talon Dive: it lands beside the Quarry, Down, and a blow through Defense Clutches them', () => {
  const t = setup({ die: 1 });
  t.turn();                                     // circle
  assert.equal(t.monster.quarry, 0);
  t.ctx.randInt = () => 5;                      // its damage dice: 6s
  t.monster.intents = ahoolIntents(t.state, t.board, t.monster, () => 1);
  assert.equal(t.monster.intents[0].name, 'Talon Dive');
  executeIntent(t.state, t.board, t.monster, t.ctx, []);
  assert.equal(t.monster.aloft, false, 'Down');
  assert.equal(cellRange(t.g, t.monster.pos, t.P[0].pos), 1, 'beside the Quarry');
  assert.equal(t.monster.clutch, 0, 'Clutched');
});

test('Clutched: at the start of its next turn it carries them off, up to 4 spaces, as far from the team as it can', () => {
  const t = setup({ die: 1 });
  t.turn();
  t.ctx.randInt = () => 5;
  t.monster.intents = ahoolIntents(t.state, t.board, t.monster, () => 1);
  executeIntent(t.state, t.board, t.monster, t.ctx, []);
  const from = t.P[0].pos;
  const before = hurt(t.P[0]);
  t.turn();                                     // circle: the carry first
  assert.equal(t.monster.clutch, null);
  assert.ok(cellRange(t.g, from, t.P[0].pos) <= 4 && t.P[0].pos !== from, 'carried off');
  assert.ok(cellRange(t.g, t.P[0].pos, t.P[1].pos) > cellRange(t.g, from, t.P[1].pos), 'farther from the team');
  assert.equal(t.g.cells[t.P[0].pos].area, 'outdoor');
  assert.ok(hurt(t.P[0]) > before, 'the fall');
});

test('only a teammate beside the Clutched investigator can strike it free (not from range, not the victim, not a trap)', () => {
  const t = setup({ die: 1 });
  t.turn();
  t.ctx.randInt = () => 5;
  t.monster.intents = ahoolIntents(t.state, t.board, t.monster, () => 1);
  executeIntent(t.state, t.board, t.monster, t.ctx, []);
  assert.equal(t.monster.clutch, 0);
  hurtMonster(t.state, t.board, t.monster, 2, null, () => 6, t.ctx, []);   // a trap's damage: no one beside
  assert.equal(t.monster.clutch, 0);
  assert.equal(letGo(t.state, t.monster, t.board, t.P[1]), null, 'from across the street');
  assert.equal(letGo(t.state, t.monster, t.board, t.P[0]), null, 'the victim');
  const v = t.P[0].pos;
  t.P[1].pos = t.g.cells.map((_, i) => i).find((i) => i !== v && i !== t.monster.pos && cellRange(t.g, i, v) === 1);
  assert.equal(canFree(t.state, t.board, t.monster, t.P[1]), true);
  assert.match(letGo(t.state, t.monster, t.board, t.P[1]), /lets go/);
  assert.equal(t.monster.clutch, null);
});

test('a fire hit while it is Down grounds it: it thrashes next turn instead of climbing', () => {
  const t = setup({ ps: [[5, 4], [14, 6], [15, 6]] });
  t.monster.aloft = false; t.monster.beat = 'circle';
  t.monster.pos = t.g.index(6, 4);
  assert.equal(groundAhool(t.state, t.monster, 'iron'), null, 'iron does not ground it');
  assert.match(groundAhool(t.state, t.monster, 'fire'), /Grounded/);
  t.turn();
  assert.equal(t.monster.aloft, false, 'still Down');
  assert.equal(t.monster.grounded, false);
  assert.ok(hurt(t.P[0]) >= 1, 'it thrashed at P1 beside it');
});

test('everyone indoors: the Roof Slam, on the middle of the roof with the most inside, 2 dice to each; then Long range only', () => {
  const t = setup({ ps: [[10, 0], [12, 2], [11, 0]] });
  t.ctx.randInt = () => 5;
  assert.equal(quarryOf(t.state, t.board), null);
  t.turn();
  assert.equal(t.monster.roofed, true);
  assert.equal(t.monster.pos, t.g.index(11, 1), 'the middle of the roof');
  for (const pl of t.P) assert.ok(hurt(pl) >= 1, pl.name);
  assert.equal(ahoolReach(t.monster, { range: 'close' }), false);
});
