// Attack tiers and monster families (docs/ATTACK_TIERS_SPEC.md; designer, 2026-12-10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GridState } from '../src/core/state.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction, canSkipToMidnight } from '../src/game/rules.js';
import { armMonster, strikeMonster } from '../src/game/equipmentPlay.js';
import { parseAbility } from '../src/game/monsterTurn.js';
import { spawnMonsters } from '../src/game/monsters.js';
import { attackObol, matchesEvidence, nameMonster, publicState, foundOf } from '../src/game/mystery.js';
import { ATTACK_BAGS, ATTACK_CAPS, TIERS, splitAttacks, buildAttackBag, tiersFit, tierDamage } from '../src/game/attackTiers.js';
import { raiderPool, chooseRaider, summonMinion, minionsLeft, huntedMonster } from '../src/game/minions.js';
import { MONSTER_BY_ID, MONSTER_CARDS, MONSTER_POOLS } from '../src/game/cards/monsters.js';
import { MONSTER_TEXT } from '../src/game/cards/monsterText.js';
import { RAIDERS } from '../src/game/home/incursion.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const sum = (o) => TIERS.reduce((a, t) => a + o[t], 0);
const noLog = { log: () => {}, cellLabel: () => '', time: () => '' };

// A real game on the Hawthorn Bend map with `monster` the secret one.
function hunt(monster, seed = 4) {
  const board = createBoard(gridFromMap(MAP).grid);
  const { state } = newGame(board, { seed, config: { players: 4, monster: 'mystery', monsterPick: monster } });
  return { board, state };
}
// A street to fight on: a monster of `kind` (and minions added by the test).
function street(kind = 'werewolf') {
  const g = new GridState(20, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 20; x++) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true });
  g.apply(g.index(19, 3), { area: 'outdoor', sub: 'start', walkable: false, facing: 3 }, { silent: true });
  const board = createBoard(g);
  const { state } = newGame(board, { seed: 5, config: { players: 2, monster: 'none' } });
  state.mystery = { monster: kind, pool: [kind], found: [], deck: [], flipped: [], tiersSeen: [], attackBag: [] };
  const ctx = { state, board, log: () => {}, randInt: () => 0, random: () => 0.5 };
  return { g, board, state, ctx };
}

test('the bag at 7 Attack Obols is exactly the table, row by row', () => {
  for (const [stars, row] of Object.entries(ATTACK_BAGS)) {
    assert.equal(sum(row), 7, `row ${stars}`);
    assert.deepEqual(splitAttacks(Number(stars), 7), row, `row ${stars}`);
  }
  assert.deepEqual(ATTACK_BAGS[6], { sluggish: 0, normal: 3, savage: 3, devastating: 1 });
});

test('other totals keep the shares and never break the hard caps (overflow becomes Normal)', () => {
  for (const stars of [1, 2, 3, 4, 5, 6, 7, 8]) {
    for (const total of [0, 1, 2, 3, 5, 10, 14, 20]) {
      const s = splitAttacks(stars, total);
      assert.equal(sum(s), total, `★${stars} × ${total}`);
      for (const [t, cap] of Object.entries(ATTACK_CAPS[stars] ?? {})) assert.ok(s[t] <= cap, `★${stars} × ${total}: ${t} ${s[t]}`);
      if (stars > 2) assert.equal(s.sluggish, 0, 'Sluggish only at ★1-2');
      for (const t of TIERS) if (!ATTACK_BAGS[stars][t]) assert.equal(s[t], 0, `★${stars} × ${total}: no ${t}`);
    }
  }
  assert.deepEqual(splitAttacks(4, 20), { sluggish: 0, normal: 19, savage: 1, devastating: 0 });
  assert.deepEqual(splitAttacks(5, 20), { sluggish: 0, normal: 17, savage: 3, devastating: 0 });
  assert.equal(splitAttacks(6, 20).devastating, 1);
});

test('the game deals the secret tiers by the real monster\'s stars, without touching the dice', () => {
  for (const id of ['malformed-werewolf', 'werewolf', 'prime-werewolf', 'redcap']) {
    const { state } = hunt(id);
    const bag = state.mystery.attackBag;
    const want = splitAttacks(MONSTER_BY_ID[id].stars, state.bag.filter((t) => t === 'attack').length);
    for (const t of TIERS) assert.equal(bag.filter((x) => x === t).length, want[t], `${id} ${t}`);
    assert.ok(state.bag.every((t) => typeof t === 'string'), 'the bag itself holds colours only');
  }
  const st = { rng: 1234 };
  buildAttackBag(st, 6, 7);
  assert.equal(st.rng, 1234);
  assert.deepEqual(buildAttackBag({ rng: 9 }, 6, 7), buildAttackBag({ rng: 9 }, 6, 7), 'deterministic');
  // Settings: 3 Attack Obols at ☠ → 1 Normal, 1 Savage, 1 Devastating... within the caps.
  const { state } = (() => {
    const board = createBoard(gridFromMap(MAP).grid);
    return newGame(board, { seed: 2, config: { players: 4, monster: 'mystery', monsterPick: 'prime-werewolf', obols: { attack: 3, event: 7, equipment: 7, evidence: 7 } } });
  })();
  assert.equal(state.mystery.attackBag.length, 3);
  assert.ok(state.mystery.attackBag.filter((t) => t === 'devastating').length <= 1);
});

test('Sluggish damage is 1d6 − 2 (at least 0); Normal, Savage and Devastating are 1d6', () => {
  assert.deepEqual([1, 2, 3, 6].map((d) => tierDamage('sluggish', d)), [0, 0, 1, 4]);
  for (const t of ['normal', 'savage', 'devastating']) assert.deepEqual([1, 6].map((d) => tierDamage(t, d)), [1, 6]);
  const s = street('malformed-werewolf');
  const hit = (tier, die) => {
    const ev = [];
    s.state.mystery.attackBag = [tier];
    s.state.players[0].defense = [];
    s.state.players[0].injuries = { P: 0, M: 0, S: 0 };
    const got = attackObol(s.state, s.board, s.state.players[0].pos, { ...noLog, randInt: () => die - 1 }, ev);
    return { got, ev };
  };
  const a = hit('sluggish', 2);
  assert.equal(a.got, 'sluggish');
  assert.equal(a.ev.find((e) => e.type === 'attacked').amount, 0);
  assert.ok(!a.ev.some((e) => e.type === 'damage'), 'nothing to defend');
  assert.equal(hit('sluggish', 6).ev.find((e) => e.type === 'attacked').amount, 4);
  assert.equal(hit('normal', 6).ev.find((e) => e.type === 'attacked').amount, 6);
  // Town in Panic: +1 on every tier, Sluggish included.
  s.state.global = { id: 'town-in-panic' };
  s.state.survivors = { live: 0, die: 1 };
  assert.equal(hit('sluggish', 2).ev.find((e) => e.type === 'attacked').amount, 1);
  assert.deepEqual(s.state.mystery.tiersSeen, ['sluggish', 'normal']);
});

test('an old save (no tiers): its Attack Obols strike as Normal', () => {
  const s = street('werewolf');
  delete s.state.mystery.attackBag;
  delete s.state.mystery.tiersSeen;
  const ev = [];
  assert.equal(attackObol(s.state, s.board, s.state.players[0].pos, { ...noLog, randInt: () => 3 }, ev), 'normal');
  assert.equal(ev.find((e) => e.type === 'attacked').amount, 4);
  assert.deepEqual(s.state.mystery.tiersSeen, ['normal']);
});

test('raider pools: ★1 for Savage (with a Mental one now), ★3-4 for Devastating', () => {
  const savage = raiderPool('savage').map((c) => c.id).sort();
  assert.deepEqual(savage, ['barghest-whelp', 'goblin', 'gremlin', 'kappa', 'lantern-man', 'malformed-werewolf', 'night-foal', 'shade']);   // + the Night Foal (2026-12-17)   // + the Lantern Man, the Kappa, the Gremlin (2026-12-15)
  assert.deepEqual(new Set(raiderPool('savage').map((c) => c.evidence.attack)), new Set(['P', 'M', 'S']));
  assert.deepEqual(raiderPool('devastating').map((c) => c.id).sort(), ['ahool', 'nachzehrer', 'redcap', 'weeping-kappa', 'wendigo', 'werewolf']);   // + the Ahool, the Nachzehrer (2026-12-16); − the Skinwalker, the Ushi-Oni (★★ since 2026-12-27)
  assert.deepEqual(raiderPool('normal'), []);
});

test('matching: the family variant first, then the Attack type, then any (seeded)', () => {
  const first = () => 0;
  assert.equal(chooseRaider('savage', 'werewolf', first), 'malformed-werewolf');
  assert.equal(chooseRaider('devastating', 'prime-werewolf', first), 'werewolf');
  assert.equal(chooseRaider('savage', 'red-monarch', first), 'goblin');
  assert.equal(chooseRaider('devastating', 'red-monarch', first), 'redcap');
  assert.equal(chooseRaider('savage', 'alpha-pack', first), 'barghest-whelp');
  assert.equal(chooseRaider('devastating', 'alpha-pack', first), 'wendigo', 'no ★3-4 barghest: the Mental raider');
  assert.equal(chooseRaider('savage', 'adze', first), 'shade', 'Spiritual');
  assert.equal(chooseRaider('savage', 'lesser-rakshasa', first), 'barghest-whelp', 'Mental');
  assert.equal(chooseRaider('devastating', 'adze', first), 'nachzehrer');
  // Two Physical ★1 raiders and no family: the dice choose.
  const picks = new Set([0, 1].map((k) => chooseRaider('savage', 'hellhounds', () => k)));
  assert.deepEqual([...picks].sort(), ['goblin', 'malformed-werewolf']);
  // Nothing known about the monster: any of the pool.
  assert.ok(raiderPool('savage').some((c) => c.id === chooseRaider('savage', null, () => 2)));
});

test('a Savage or Devastating Attack raises exactly one raider on the investigator\'s cell, revealed and hunting', () => {
  const s = street('werewolf');
  const cell = s.state.players[0].pos;
  const ev = [];
  const m = summonMinion(s.state, s.board, 'savage', cell, s.ctx, ev);
  assert.equal(m.kind, 'malformed-werewolf');
  assert.equal(m.pos, cell);
  assert.ok(m.minion && m.revealed);
  assert.equal(s.state.monsters.length, 1);
  assert.ok(Array.isArray(m.intents), 'it declares its first action at once');
  assert.ok(ev.some((e) => e.type === 'monsterSpawn' && e.minion && e.kind === 'malformed-werewolf'));
  assert.equal(summonMinion(s.state, s.board, 'normal', cell, s.ctx, ev), null);
  assert.equal(summonMinion(s.state, s.board, 'sluggish', cell, s.ctx, ev), null);
  assert.equal(s.state.monsters.length, 1);
  // A second one can't share the first's cell: the nearest free one.
  const m2 = summonMinion(s.state, s.board, 'devastating', cell, s.ctx, ev);
  assert.equal(m2.kind, 'werewolf');
  assert.notEqual(m2.pos, cell);
  assert.equal(minionsLeft(s.state).length, 2);
});

test('the hunted monster rises at midnight first in the list; minions don\'t stop it', () => {
  const { board, state } = hunt('werewolf');
  const ctx = { state, board, log: () => {}, randInt: () => 0, random: () => 0.5 };
  summonMinion(state, board, 'savage', state.players[0].pos, ctx, []);
  spawnMonsters(state, board, [], (st) => { st.rng = (st.rng + 1) >>> 0; return 0.5; }, () => {});
  assert.equal(state.monsters.length, 2);
  assert.equal(state.monsters[0].kind, 'werewolf');
  assert.ok(!state.monsters[0].minion);
  assert.notEqual(state.monsters[0].id, state.monsters[1].id);
  assert.equal(huntedMonster(state), state.monsters[0]);
});

test('a summoned raider blocks the win until it dies; nothing rises once the hunted monster is dead', () => {
  const s = street('werewolf');
  const boss = { id: 'm1', kind: 'werewolf', pos: s.g.index(5, 1), prev: -1, revealed: true };
  armMonster(boss);
  s.state.monsters.push(boss);
  const minion = summonMinion(s.state, s.board, 'savage', s.g.index(10, 1), s.ctx, []);
  strikeMonster(s.state, s.board, boss, 99, null, s.ctx, []);
  assert.ok(!s.state.won, 'a minion still lives');
  assert.ok(s.state.bossDown);
  assert.equal(summonMinion(s.state, s.board, 'savage', s.g.index(12, 1), s.ctx, []), null, 'the monster is dead: nothing more');
  strikeMonster(s.state, s.board, minion, 99, null, s.ctx, []);
  assert.ok(s.state.won);
});

test('killing a minion before midnight wins nothing', () => {
  const s = street('werewolf');
  const minion = summonMinion(s.state, s.board, 'savage', s.g.index(10, 1), s.ctx, []);
  strikeMonster(s.state, s.board, minion, 99, null, s.ctx, []);
  assert.ok(!s.state.won);
  assert.equal(s.state.monsters.length, 0);
});

test('the tiers seen narrow the suspects: Sluggish ★1-2, Savage ★4 and up, Devastating a skull; Normal fits all', () => {
  const fam = ['malformed-werewolf', 'werewolf', 'prime-werewolf'].map((id) => MONSTER_BY_ID[id]);
  const fits = (tiers) => fam.filter((c) => matchesEvidence(c, { attack: 'P', cards: [], tiers })).map((c) => c.id);
  assert.deepEqual(fits([]), ['malformed-werewolf', 'werewolf', 'prime-werewolf']);
  assert.deepEqual(fits(['normal']), ['malformed-werewolf', 'werewolf', 'prime-werewolf']);
  assert.deepEqual(fits(['sluggish']), ['malformed-werewolf']);
  assert.deepEqual(fits(['savage']), ['werewolf', 'prime-werewolf']);
  assert.deepEqual(fits(['devastating']), ['prime-werewolf']);
  assert.deepEqual(fits(['sluggish', 'savage']), []);
  assert.ok(tiersFit(2, ['sluggish']) && !tiersFit(3, ['sluggish']) && tiersFit(3, ['normal']) && !tiersFit(5, ['devastating']));
});

test('counts narrow too (3 Normals rule out ★1, 4 rule out ☠, 5 rule out ★2 and ★5)', () => {
  const fam = ['barghest', 'barghest-pack', 'alpha-pack'].map((id) => MONSTER_BY_ID[id]);
  const fits = (n, total = 7) => fam.filter((c) => matchesEvidence(c, { attack: 'M', cards: [], tiers: ['normal'],
    tierCounts: { normal: n }, attackTotal: total })).map((c) => c.id);
  assert.deepEqual(fits(2), ['barghest', 'barghest-pack', 'alpha-pack']);
  assert.deepEqual(fits(3), ['barghest-pack', 'alpha-pack']);
  assert.deepEqual(fits(4), ['barghest-pack', 'alpha-pack']);
  assert.deepEqual(fits(5), ['barghest-pack'], 'five Normals: only the ★4 pack is left');
  assert.ok(tiersFit(2, ['normal'], { normal: 4 }) && !tiersFit(2, ['normal'], { normal: 5 }));
  assert.ok(tiersFit(5, ['normal'], { normal: 4 }) && !tiersFit(5, ['normal'], { normal: 5 }));
  // The counts follow the game's Attack total (Game settings): 14 Obols double every share.
  assert.deepEqual(fits(4, 14), ['barghest', 'barghest-pack', 'alpha-pack']);
  // No counts (an old save): as before, only which tiers were seen.
  assert.ok(matchesEvidence(MONSTER_BY_ID.barghest, { attack: 'M', cards: [], tiers: ['normal'] }));
});

test('Attack Obols from the bag are counted, an Event\'s plain attack is not; the 5th Normal names the ★4 sibling', () => {
  const { board, state } = hunt('barghest-pack');
  const m = state.mystery;
  assert.equal(m.attackTotal, 7);
  m.flipped = m.deck.map((_, i) => i);
  m.found = m.deck.map((c) => ({ ...c, cell: 0, seat: 0, time: '' }));
  const ctx = { ...noLog, randInt: () => 0 };
  const strike = (opts) => attackObol(state, board, state.players[0].pos, ctx, [], opts);
  strike({ tier: 'normal' });   // an Event's attack
  assert.deepEqual(m.tierCounts, {});
  m.attackBag = ['savage', ...Array(6).fill('normal')];   // (the ★4 bag, its Savage last)
  for (let k = 0; k < 4; k++) strike();
  assert.equal(m.tierCounts.normal, 4);
  assert.ok(!m.identified, 'four Normals: the pack or the Alpha Pack');
  const ev = [];
  attackObol(state, board, state.players[0].pos, ctx, ev);
  assert.equal(m.tierCounts.normal, 5);
  assert.ok(m.identified && ev.some((e) => e.type === 'identified' && e.monster === 'barghest-pack'));
  // The counts are public (the team saw every one); the tiers still in the bag are not.
  assert.deepEqual(publicState(state).mystery.tierCounts, { normal: 5 });
});

test('all the evidence names the monster only when one suspect is left; naming still earns Initiative', () => {
  const play = (id, tier) => {
    const { board, state } = hunt(id);
    const m = state.mystery;
    m.flipped = m.deck.map((_, i) => i);
    m.found = m.deck.map((c) => ({ ...c, cell: 0, seat: 0, time: '' }));
    m.attackBag = [tier];
    const ev = [];
    attackObol(state, board, state.players[0].pos, { ...noLog, randInt: () => 0 }, ev);
    return { state, ev };
  };
  const a = play('malformed-werewolf', 'normal');
  assert.ok(!a.state.mystery.identified, 'Normal: the whole werewolf family still fits');
  const b = play('malformed-werewolf', 'sluggish');
  assert.ok(b.state.mystery.identified);
  assert.ok(b.ev.some((e) => e.type === 'identified' && e.monster === 'malformed-werewolf'));
  const c = play('prime-werewolf', 'savage');
  assert.ok(!c.state.mystery.identified, 'Savage: the Werewolf or the Prime');
  // A later Devastating tells them apart.
  c.state.mystery.attackBag = ['devastating'];
  attackObol(c.state, createBoard(gridFromMap(MAP).grid), c.state.players[0].pos, { ...noLog, randInt: () => 0 }, []);
  assert.ok(c.state.mystery.identified);
  // A unique monster (no family) is named by its evidence as before.
  assert.ok(play('hellhounds', 'normal').state.mystery.identified);
  // Naming: a correct name still earns Initiative.
  const { state } = hunt('werewolf');
  assert.equal(nameMonster(state, 'werewolf', noLog, []), null);
  assert.ok(state.mystery.initiative);
});

test('a family with all the evidence in: naming the right one identifies it, so the team can skip to midnight', () => {
  const setup = () => {
    const board = createBoard(gridFromMap(MAP).grid);
    const { state } = newGame(board, { seed: 3, config: { players: 1, monsterPick: 'barghest' } });
    const m = state.mystery;
    m.found = m.deck.map((c) => ({ ...c, cell: 0, seat: 0, time: '' }));
    m.attack = 'M';
    state.phase = 'idle';
    return { board, state, m };
  };
  const name = (s, monster) => applyAction(s.state, s.board, { type: 'name', monster, seat: 0 });
  const a = setup();
  a.m.flipped = a.m.deck.map((_, i) => i);
  assert.match(canSkipToMidnight(a.state), /evidence/);
  const r = name(a, 'barghest');
  assert.deepEqual(r.events.filter((e) => ['named', 'identified'].includes(e.type)).map((e) => e.type), ['named', 'identified']);
  assert.equal(canSkipToMidnight(a.state), null);
  // The wrong one settles nothing; nor does the right one with evidence still out.
  const b = setup();
  b.m.flipped = b.m.deck.map((_, i) => i);
  name(b, 'alpha-pack');
  assert.ok(!b.m.identified);
  const c = setup();
  c.m.flipped = [0]; c.m.found = c.m.found.slice(0, 1);
  name(c, 'barghest');
  assert.ok(c.m.guess.correct && !c.m.identified);
  // ...until the last of it turns up.
  c.m.flipped = c.m.deck.map((_, i) => i).slice(0, -1);
  c.m.pendingReveal = { cell: c.state.players[0].pos, seat: 0 };
  c.state.phase = 'revealing';
  assert.ok(applyAction(c.state, c.board, { type: 'reveal', card: c.m.deck.length - 1, seat: 0 }).ok);
  assert.ok(c.m.identified);
});

test('every member of a family has the same evidence; no card outside a family shares it', () => {
  const families = {};
  for (const c of MONSTER_CARDS) if (c.family) (families[c.family] ??= []).push(c);
  assert.deepEqual(Object.keys(families).sort(), ['barghest', 'dullahan', 'gremlin', 'mare', 'preta', 'redcap', 'shade', 'werewolf']);   // + the shade family (2026-12-27)   // + the mare family (2026-12-17)   // + the dullahan family (2026-12-17)   // + the preta family (2026-12-17)   // + the gremlin family (2026-12-16)
  const key = (c) => JSON.stringify([c.evidence.attack, [...c.evidence.observations].sort(), c.evidence.lair]);
  for (const [fam, cards] of Object.entries(families)) {
    for (const c of cards) assert.equal(key(c), key(cards[0]), `${fam}: ${c.name}`);
    for (const c of MONSTER_CARDS) if (c.family !== fam) assert.notEqual(key(c), key(cards[0]), `${c.name} outside ${fam}`);
  }
  assert.deepEqual(MONSTER_BY_ID.werewolf.evidence, { attack: 'P', observations: ['PA', 'CM', 'GL'], lair: 'TS' });
  assert.deepEqual(MONSTER_BY_ID.barghest.evidence, { attack: 'M', observations: ['PA', 'EY', 'CK'], lair: 'UD' });
  assert.deepEqual(MONSTER_BY_ID.redcap.evidence, { attack: 'P', observations: ['PB', 'CM', 'BN'], lair: 'BR' });
  // The three family monsters that moved lairs still rise and the map still hosts them.
  for (const id of ['prime-werewolf', 'barghest-pack', 'alpha-pack', 'red-monarch', 'goblin', 'malformed-werewolf']) {
    const { state } = hunt(id);
    assert.equal(state.mystery.monster, id);
    assert.ok(state.mystery.spawnCell >= 0, id);
  }
});

test('publicState hides the tiers still in the bag (the bag shows only colours)', () => {
  const { state } = hunt('prime-werewolf');
  const pub = publicState(state);
  assert.equal(pub.mystery.attackBag, undefined);
  assert.ok(pub.bag.every((t) => ['attack', 'event', 'equipment', 'evidence'].includes(t)));
  assert.ok(!JSON.stringify(pub).includes('devastating'));
  assert.ok(state.mystery.attackBag.length, 'the real state keeps them');
  assert.deepEqual(foundOf(pub.mystery).tiers, []);
});

test('the Barghest Whelp: a ★ Mental raider, summoned only, a plain Kill', () => {
  const w = MONSTER_BY_ID['barghest-whelp'];
  assert.deepEqual([w.hp, w.toughness, w.badge, w.stars, w.evidence.attack, w.family], [8, 2, 1, 1, 'M', 'barghest']);
  assert.ok(w.raider && w.summonOnly);
  assert.match(w.objective, /^Kill/);
  for (const a of w.abilities) assert.deepEqual(parseAbility(a.text).unknown, [], a.name);
  assert.ok(MONSTER_TEXT['barghest-whelp']);
  for (const pool of Object.values(MONSTER_POOLS)) assert.ok(!pool.ids.includes('barghest-whelp'));
  assert.ok(RAIDERS.some((c) => c.id === 'barghest-whelp'), 'an Incursion raider too');
  // Never drawn as the hunted monster, even when picked.
  const { state } = hunt('barghest-whelp');
  assert.notEqual(state.mystery.monster, 'barghest-whelp');
});
