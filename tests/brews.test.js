// The brews (brews.js; docs/ALCHEMY.md): each one's effect, and who can make it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { rollRecipes, learnRecipe, brewsFor, KNOWN_ODDS } from '../src/game/cards/recipes.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { synergyRng } from '../src/game/cards/synergies.js';
import { newProfile, readProfile } from '../src/game/profile.js';
import { unlockedRecipes, advanceDay } from '../src/game/home/base.js';
import { RECIPES, RECIPE_BY_ID, blocked, payFor, recipeKnown, recipeFor, tocCost } from '../src/game/obolcraft.js';
import { brewTargets } from '../src/game/brews.js';
import { armMonster, toughnessOf, endMonsterTurn } from '../src/game/equipmentPlay.js';
import { applyDamage, defenseValue } from '../src/game/combat.js';
import { litAt } from '../src/game/light.js';
import { hitMods } from '../src/game/synergies.js';

const COINS = ['attack', 'attack', 'attack', 'event', 'event', 'equipment', 'equipment', 'equipment', 'evidence', 'evidence', 'evidence'];
function setup(grade = 'SS', { roll = true } = {}) {
  const g = new GridState(20, 26);
  for (let y = 10; y < 15; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 12), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 2, config: { players: 2 }, characters: ['mikey', 'dylan'] });
  for (const c of Object.values(state.characters)) c.stats = { ...c.stats, alchemy: grade };
  const [a, b] = state.players;
  a.pos = g.index(5, 12); b.pos = g.index(6, 12);
  a.inventory.obolcraft = COINS.map((type) => ({ type }));
  const act = (x) => applyAction(state, board, { ...x, seat: state.cur });
  if (roll) assert.ok(act({ type: 'roll' }).ok);
  const brew = (recipe, more = {}) => {
    a.inventory.obolcraft = COINS.map((type) => ({ type }));   // (a full purse each time)
    return act({ type: 'craft', recipe, ...more });
  };
  const foe = (kind = 'werewolf', x = 8) => {
    const m = { id: 'm1', kind, pos: g.index(x, 12) };
    armMonster(m); state.monsters.push(m); return m;
  };
  return { g, board, state, a, b, act, brew, foe };
}

test('who can brew what: by their own Alchemy, whatever the Apothecary has', () => {
  const list = (grade) => { const { state, a } = setup(grade); state.config.recipes = ['heal-P']; return RECIPES.filter((r) => r.brew && recipeKnown(state, r, a)).length; };
  assert.deepEqual(['E', 'D', 'C', 'B', 'A', 'S', 'SS'].map(list), [0, 5, 7, 9, 11, 12, 12]);
  assert.equal(RECIPE_BY_ID.clairvoyance.name, 'Draught of Clairvoyance');
  assert.equal(RECIPE_BY_ID.clairvoyance.grade, 'A');
  const { state, a, board, brew } = setup('B');
  assert.equal(blocked(state, a, RECIPE_BY_ID.panacea, board), 'Needs Alchemy S');
  assert.equal(brew('clairvoyance').ok, false);
  assert.equal(a.inventory.obolcraft.length, COINS.length);
});

test('the TOC makes them cheaper a step a grade; Numb pays one more for the healing ones', () => {
  assert.deepEqual(['C', 'B', 'A', 'S', 'SS'].map((g) => tocCost(RECIPE_BY_ID['acid-flask'], g).cost), [['attack', 'attack'], ['attack', 'any'], ['attack'], ['any'], ['any']]);
  const { state, a } = setup();
  a.quirks = ['numb'];
  assert.equal(recipeFor(a, RECIPE_BY_ID['field-surgery'], state).cost.length, 5);
  assert.equal(recipeFor(a, RECIPE_BY_ID['acid-flask'], state).cost.length, 2);
});

test('Smelling Salts: +3 against one Mental hit, the rest of the pool unworn', () => {
  const { state, board, b, brew } = setup();
  assert.ok(brew('smelling-salts', { target: 1 }).ok);
  b.defense = [{ v: 4 }];
  const at = (t) => defenseValue(b, t, { state, board });
  assert.equal(at('M') - at('P') > 0, true);
  const without = at('M') - 3;
  applyDamage(state, board, b, 'M', 3, { log() {} }, []);
  assert.equal(at('M'), without);
  assert.equal(b.defenseUsed, 0);
  assert.equal(b.injuries.M, 0);
});

test('Barkskin Draught: +4 until their next turn; brewed before the roll it lasts that turn too', () => {
  const { a, brew, act, b, state } = setup('SS', { roll: false });
  assert.ok(brew('barkskin', { target: 0 }).ok);
  act({ type: 'roll' });
  assert.equal(a.bonusDefense.length, 1);
  assert.ok(brew('barkskin', { target: 1 }).ok);
  assert.equal(brew('barkskin', { target: 1 }).ok, false);   // one at a time
  act({ type: 'end' });
  assert.equal(state.cur, 1);
  act({ type: 'roll' });
  assert.equal(b.bonusDefense.length, 0);   // their turn: gone
  act({ type: 'end' });
  act({ type: 'roll' });
  assert.equal(a.bonusDefense.length, 0);
});

test('Quickstep Tonic: steps now, or saved for a teammate’s turn', () => {
  const { state, b, brew, act } = setup();
  brew('quickstep', { target: 0 });
  assert.equal(state.moveBonus, 3);
  brew('quickstep', { target: 1 });
  assert.equal(b.synMove, 3);
  act({ type: 'end' }); act({ type: 'roll' });
  assert.equal(state.moveBonus, 3);
});

test('Lamp Oil: this space and those beside it, this round and the next', () => {
  const { state, board, g, brew } = setup();
  state.config.litThreshold = 2;   // (nothing on the map lights a space)
  assert.ok(brew('lamp-oil').ok);
  assert.equal(litAt(state, board, g.index(6, 13)), true);
  assert.equal(litAt(state, board, g.index(7, 12)), false);
  state.round += 1; assert.equal(litAt(state, board, g.index(5, 12)), true);
  state.round += 1; assert.equal(litAt(state, board, g.index(5, 12)), false);
});

test('Acid Flask: 2 through toughness within 3 spaces; not farther', () => {
  const { state, foe, brew, a, board } = setup();
  const m = foe('werewolf', 8), hp = m.hp;
  assert.ok(brew('acid-flask', { monster: 'm1' }).ok);
  assert.equal(m.hp, hp - 2);
  m.pos += 1;
  assert.equal(brewTargets(state, board, a, 'acid-flask').length, 0);
});

test('Corrosive Vial and Quicksilver Snare: this round’s toughness, its next move', () => {
  const { foe, brew, state } = setup();
  const m = foe('werewolf'), t = toughnessOf(m);
  assert.ok(brew('corrosive-vial').ok);
  assert.equal(toughnessOf(m), Math.max(0, t - 2));
  assert.ok(brew('quicksilver-snare').ok);
  assert.equal(m.immobileRounds, 1);
  assert.deepEqual(state.brewed, { 'quicksilver-snare': true });
  m.immobileRounds = 0;
  assert.match(brew('quicksilver-snare').error, /once a night/);
  endMonsterTurn(m);
  assert.equal(toughnessOf(m), t);
});

test('Weapon Oil: the next attack counts as the element too, once', () => {
  const { state, a, brew, foe } = setup();
  const m = foe('shade');   // weak to Fire and Holy
  assert.equal(brew('weapon-oil', { target: 0 }).ok, false);
  assert.ok(brew('weapon-oil', { target: 0, element: 'fire' }).ok);
  const hit = { kind: null, range: 'close', fx: { dmg: 1 } };
  assert.deepEqual(hitMods(state, a, m, hit, null).kinds, ['fire']);
  assert.deepEqual(hitMods(state, a, m, hit, null).kinds, []);
});

test('Second Wind: a white die, or dice in hand rolled again', () => {
  const { state, b, brew } = setup();
  brew('second-wind', { target: 1 });
  assert.equal(b.white, 1);
  assert.equal(brew('second-wind', { target: 0, mode: 'reroll', dice: [9] }).ok, false);
  const r = brew('second-wind', { target: 0, mode: 'reroll', dice: [0] });
  assert.ok(r.ok, r.error);
  assert.ok(state.pool[0].v >= 1 && state.pool[0].v <= 6);
});

test('Field Surgery and Panacea heal a tier a track', () => {
  const { a, b, brew } = setup();
  b.injuries = { P: 2, M: 1, S: 1 };
  assert.ok(brew('field-surgery', { target: 1, tracks: ['P', 'S'] }).ok);
  assert.deepEqual(b.injuries, { P: 1, M: 1, S: 0 });
  a.injuries = { P: 1, M: 0, S: 2 };
  a.inventory.obolcraft = COINS.map((type) => ({ type }));
  assert.ok(brew('panacea').ok);
  assert.deepEqual([a.injuries, b.injuries], [{ P: 0, M: 0, S: 1 }, { P: 0, M: 0, S: 0 }]);
});

test('Draught of Clairvoyance: a piece of evidence, once, before midnight only', () => {
  const { state, a, board, brew } = setup();
  const r = brew('clairvoyance');
  assert.ok(r.ok, r.error);
  assert.equal(state.mystery.found.length, 1);
  assert.equal(state.phase, 'slotting');
  delete state.brewed; state.midnightDone = true;
  assert.equal(blocked(state, a, RECIPE_BY_ID.clairvoyance, board), 'Only before midnight');
  assert.ok(payFor(a, RECIPE_BY_ID['acid-flask'], state));
});

// --- who knows what (cards/recipes.js; designer, 2026-12-26) ---
const listed = (state, pl) => RECIPES.filter((r) => recipeKnown(state, r, pl)).map((r) => r.id);

test('dealing recipes: the odds by grade, only what the grade allows', () => {
  for (const [g, odds] of Object.entries(KNOWN_ODDS)) {
    assert.equal(odds.reduce((a, x) => a + x, 0), 100, g);
    const r = synergyRng(7), n = 4000, seen = odds.map(() => 0);
    for (let k = 0; k < n; k++) {
      const c = { stats: { alchemy: g } };
      const got = rollRecipes(c, r);
      assert.equal(new Set(got).size, got.length);
      assert.ok(got.every((id) => brewsFor(c).includes(id)));
      seen[got.length]++;
    }
    odds.forEach((o, k) => assert.ok(Math.abs(100 * seen[k] / n - o) < 4, `${g}: ${k} known ${seen[k]} times`));
  }
});

test('profiles: starters know Equipment, differ by profile, and keep theirs; survivors are dealt by their seed', () => {
  const a = newProfile('A', { id: 'p-a' });
  assert.ok(a.roster.characters.every((c) => c.recipes.includes('equipment')));
  const all = (p) => JSON.stringify(p.roster.characters.map((c) => c.recipes));
  assert.ok(new Set(Array.from({ length: 8 }, () => all(newProfile('X')))).size > 1);
  assert.equal(all(readProfile(JSON.parse(JSON.stringify(a)))), all(a));
  const old = JSON.parse(JSON.stringify(a));   // a profile from before recipes: dealt once, the same each time it's read
  for (const c of old.roster.characters) delete c.recipes;
  assert.equal(all(readProfile(old)), all(readProfile(old)));
  assert.ok(readProfile(old).roster.characters.every((c) => c.recipes.includes('equipment')));
  assert.deepEqual(generateSurvivor(99, 3).recipes, generateSurvivor(99, 3).recipes);
  assert.ok(!generateSurvivor(99, 3).recipes.includes('equipment'));
});

test('in the hunt: your own recipes, and what the Apothecary’s staff teach if your Alchemy is up to it', () => {
  const { state, a, b, board } = setup('D');
  state.config.recipes = ['heal-P', 'heal-M', 'heal-S'];
  state.characters.mikey.recipes = ['equipment', 'acid-flask'];
  state.characters.dylan.recipes = [];
  assert.deepEqual(listed(state, a), ['heal-P', 'heal-M', 'heal-S', 'equipment', 'acid-flask']);
  assert.deepEqual(listed(state, b), ['heal-P', 'heal-M', 'heal-S']);
  assert.equal(blocked(state, a, RECIPE_BY_ID.barkskin, board), 'They don’t know this recipe');
  state.config.recipes.push('barkskin', 'weapon-oil');   // taught: Weapon Oil needs a C
  assert.ok(listed(state, b).includes('barkskin'));
  assert.ok(!listed(state, b).includes('weapon-oil'));
  assert.equal(blocked(state, b, RECIPE_BY_ID['weapon-oil'], board), 'Needs Alchemy C');
});

test('the Apothecary teaches its staff’s brews while it works; training Alchemy teaches one more', () => {
  const p = newProfile('A', { id: 'p-a' }), [m] = p.roster.characters;
  m.recipes = ['equipment', 'acid-flask'];
  const st = p.home.stations.apothecary;
  st.level = 1; st.staff = [m.id];
  assert.deepEqual(unlockedRecipes(p.home, p.roster), ['heal-P', 'heal-M', 'heal-S', 'equipment', 'acid-flask']);
  st.damaged = true;
  assert.deepEqual(unlockedRecipes(p.home, p.roster), ['heal-P', 'heal-M', 'heal-S']);
  st.damaged = false; st.staff = [];
  p.home.training.push({ id: m.id, stat: 'alchemy', to: 'C', daysLeft: 1 });
  advanceDay(p, {});
  assert.equal(m.stats.alchemy, 'C');
  assert.equal(m.recipes.length, 3);
  const full = { stats: { alchemy: 'D' }, recipes: brewsFor({ stats: { alchemy: 'D' } }) };
  assert.equal(learnRecipe(full, Math.random), null);
});
