// The campaign between games (designer, 2026-12-01): revival costs, carried injuries, resting, Demoralized after
// an abandoned game, rewards on a win, and profiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRoster, settleGame, revive, layToRest, revivalCost, available, unavailableWhy, rewardSurvivor, findInRoster,
  REVIVE_COST, DEMORALIZED_GAMES, rosterCap, addToRoster } from '../src/game/roster.js';
import { newProfile, readProfile, beginGame, abandonGame, finishGame, takeSurvivor, decideFallen, STAR_BONUS } from '../src/game/profile.js';
import { generateSurvivor, TEMPLATES } from '../src/game/cards/survivors.js';
import { powerLevel } from '../src/game/cards/characters.js';
import { GridState } from '../src/core/state.js';
import { createBoard } from '../src/game/board.js';
import { newGame } from '../src/game/rules.js';

test('revival costs by rating: D free … SS 32', () => {
  assert.deepEqual(REVIVE_COST, { E: 0, D: 0, C: 2, B: 4, A: 8, S: 16, SS: 32 });
  assert.equal(revivalCost(newRoster().characters[0]), 0);               // the starters are D
  for (const stars of [2, 3, 5, 6]) {
    const c = generateSurvivor(99 + stars, stars);
    assert.equal(revivalCost(c), REVIVE_COST[powerLevel(c).rating]);
  }
});

test('injuries carry out of a game; sitting one out heals a tier of each', () => {
  const r = newRoster();
  settleGame(r, { id: 'g1', outcome: 'lost', players: [{ character: 'mikey', injuries: { P: 2, M: 1, S: 0 } }, { character: 'dylan', injuries: { P: 0, M: 0, S: 0 } }] });
  assert.deepEqual(findInRoster(r, 'mikey').injuries, { P: 2, M: 1, S: 0 });
  assert.equal(findInRoster(r, 'dylan').injuries, undefined);
  // Mikey sits the next one out: 1 tier off each track.
  settleGame(r, { id: 'g2', outcome: 'won', players: [{ character: 'dylan', injuries: {} }] });
  assert.deepEqual(findInRoster(r, 'mikey').injuries, { P: 1, M: 0, S: 0 });
  settleGame(r, { id: 'g3', outcome: 'won', players: [{ character: 'dylan', injuries: {} }] });
  assert.equal(findInRoster(r, 'mikey').injuries, undefined);
  // And a new game starts them hurt.
  const g = new GridState(8, 8);
  g.cells[g.index(2, 2)] = { ...g.cells[g.index(2, 2)], type: 'start' };
  const { state } = newGame(createBoard(g), { config: { players: 2, monster: 'none' }, injuries: [{ P: 2, M: 0, S: 1 }, null], gameId: 'g4' });
  assert.deepEqual(state.players[0].injuries, { P: 2, M: 0, S: 1 });
  assert.deepEqual(state.players[1].injuries, { P: 0, M: 0, S: 0 });
  assert.equal(state.gameId, 'g4');
});

test('an abandoned game: everyone in it Demoralized for 3 games, counted down by games played', () => {
  const r = newRoster();
  settleGame(r, { id: 'g1', outcome: 'abandoned', players: [{ character: 'mikey', injuries: { P: 1 } }, { character: 'monica', dead: true, injuries: { P: 3 } }] });
  const m = findInRoster(r, 'mikey');
  assert.equal(m.demoralized, DEMORALIZED_GAMES);
  assert.equal(available(m), false);
  assert.match(unavailableWhy(m), /Demoralized: 3 more games/);
  assert.equal(findInRoster(r, 'monica').down, undefined);               // an abandoned game's deaths don't stand
  assert.equal(findInRoster(r, 'monica').injuries.P, 2);
  for (let k = 0; k < 3; k++) settleGame(r, { id: `x${k}`, outcome: 'lost', players: [{ character: 'susan' }] });
  assert.equal(m.demoralized, undefined);
  assert.equal(available(m), true);
  assert.equal(m.injuries, undefined);                                    // rested all the while
});

test('the dead are down until revived (hurt, at most tier 2) or laid to rest', () => {
  const r = newRoster();
  const { fallen } = settleGame(r, { id: 'g1', outcome: 'lost', monster: 'Werewolf', players: [{ character: 'mikey', dead: true, injuries: { P: 3, M: 1 } }, { character: 'dylan', dead: true }] });
  assert.deepEqual(fallen, ['mikey', 'dylan']);
  assert.equal(available(findInRoster(r, 'mikey')), false);
  revive(r, 'mikey');
  assert.deepEqual(findInRoster(r, 'mikey').injuries, { P: 2, M: 1, S: 0 });
  assert.equal(available(findInRoster(r, 'mikey')), true);
  layToRest(r, 'dylan');
  assert.equal(findInRoster(r, 'dylan'), null);
  assert.equal(r.graveyard[0].id, 'dylan');
  assert.equal(r.graveyard[0].fallen.monster, 'Werewolf');
});

test('a won hunt saves a survivor on a look the roster lacks', () => {
  const r = newRoster();
  const c = rewardSurvivor(r, 2, 12345);
  assert.equal(powerLevel(c).rating, 'C');
  assert.ok(TEMPLATES.some((t) => t.id === c.template));
  addToRoster(r, c);
  for (let s = 0; s < 20; s++) assert.notEqual(rewardSurvivor(r, 1, 777 + s).template, c.template);
});

// A finished game's state, enough for finishGame.
const endState = (id, won, players) => ({ gameId: id, won, players: players.map((p) => ({ inventory: { obolcraft: Array(p.obols ?? 0).fill({ type: 'attack' }) }, injuries: { P: 0, M: 0, S: 0 }, ...p })) });

test('profiles: a win deals no survivor (2026-12-20), the fallen wait on Obols, nothing settles twice', () => {
  const p = newProfile('Ada');
  assert.equal(p.roster.characters.length, 4);
  beginGame(p, { id: 'g1', characters: ['mikey', 'dylan', 'monica', 'susan'] });
  assert.equal(p.active.id, 'g1');
  const st = endState('g1', true, [{ character: 'mikey', obols: 3 }, { character: 'dylan', dead: true }, { character: 'monica' }, { character: 'susan', obols: 1 }]);
  const pend = finishGame(p, st, { stars: 1, monster: 'Barghest', seed: 42 });
  assert.deepEqual(pend.earned, { carried: 4, bonus: 0 });   // a 1★ fight: no bonus
  assert.equal(p.obols, 4);
  assert.equal(pend.survivor, null);                                      // no survivor for a won hunt
  assert.deepEqual(pend.fallen, ['dylan']);
  assert.equal(p.active, null);
  assert.deepEqual(p.tally, { games: 1, wins: 1, losses: 0, abandoned: 0 });
  assert.equal(finishGame(p, st, { stars: 1 }), null);                    // a save of it loaded again: already settled
  assert.equal(takeSurvivor(p).ok, false);
  assert.equal(p.roster.characters.length, 4);
  assert.equal(decideFallen(p, 'dylan', true).ok, true);                  // a starter: free
  assert.equal(p.obols, 4);
  assert.equal(p.pending, null);
  // Round-trips through storage.
  const back = readProfile(JSON.parse(JSON.stringify(p)));
  assert.equal(back.roster.characters.length, 4);
  assert.deepEqual(back.settled, ['g1']);
  assert.equal(back.obols, 4);
});

test('the purse: a win brings home the Obols held plus the stars\' bonus; a loss, nothing; revivals spend it', () => {
  assert.deepEqual(STAR_BONUS, { 1: 0, 2: 5, 3: 10, 4: 15, 5: 20 });
  const p = newProfile('Di');
  const b = generateSurvivor(5, 3);                                       // B: reviving costs 4
  addToRoster(p.roster, b);
  beginGame(p, { id: 'g1', characters: ['mikey', b.id] });
  // A teammate from someone else's campaign (online) holds Obols too: not this profile's.
  const won = finishGame(p, endState('g1', true, [{ character: 'mikey', obols: 2 }, { character: b.id, obols: 1 }, { character: 'not-mine', obols: 9 }]), { stars: 3 });
  assert.deepEqual(won.earned, { carried: 3, bonus: 10 });
  assert.equal(p.obols, 13);
  beginGame(p, { id: 'g2', characters: [b.id] });
  finishGame(p, endState('g2', false, [{ character: b.id, dead: true, obols: 5 }]), { stars: 4 });
  assert.deepEqual(p.pending.earned, { carried: 0, bonus: 0 });            // lost: nothing comes home
  assert.equal(decideFallen(p, b.id, true).ok, true);                     // paid from the purse
  assert.equal(p.obols, 9);
});

test('profiles: reviving costs what the rating says; short of Obols in the purse, only the Graveyard', () => {
  const p = newProfile('Bo');
  const b = generateSurvivor(5, 3);                                       // B: 4 Obols
  addToRoster(p.roster, b);
  beginGame(p, { id: 'g1', characters: [b.id] });
  p.obols = 3;
  finishGame(p, endState('g1', false, [{ character: b.id, dead: true, obols: 3 }]), { stars: 2 });
  assert.equal(p.pending.survivor, null);                                 // a loss saves no one
  assert.equal(p.obols, 3);                                               // and brings no Obols home
  const r = decideFallen(p, b.id, true);
  assert.equal(r.ok, false);
  assert.match(r.error, /4 Obols \(3 in the purse\)/);
  decideFallen(p, b.id, false);
  assert.equal(p.roster.graveyard[0].id, b.id);
});

test('profiles: starting another game abandons the one under way; a full roster retires to make room', () => {
  const p = newProfile('Cy');
  beginGame(p, { id: 'g1', characters: ['mikey', 'dylan'] });
  const out = beginGame(p, { id: 'g2', characters: ['monica', 'susan'] });
  assert.deepEqual(out.characters, ['mikey', 'dylan']);
  assert.equal(findInRoster(p.roster, 'mikey').demoralized, 3);
  assert.equal(p.tally.abandoned, 1);
  assert.equal(abandonGame(p).characters.length, 2);
  assert.equal(rosterCap(p.roster), 10, 'a level-1 Dormitory (docs/HOME_BASE_SPEC.md §4)');
  while (p.roster.characters.length < rosterCap(p.roster)) addToRoster(p.roster, generateSurvivor(p.roster.characters.length * 31, 1));
  beginGame(p, { id: 'g3', characters: ['monica'] });
  finishGame(p, endState('g3', true, [{ character: 'monica' }]), { stars: 1, seed: 9 });
  // A survivor waiting (a rescue or an Operation's reward; a won hunt deals none any more).
  p.pending = { game: 'g3', outcome: 'won', survivor: generateSurvivor(99, 1), rescued: [], fallen: [], earned: { carried: 0, bonus: 0 } };
  assert.equal(takeSurvivor(p).ok, false);                                // full
  assert.equal(takeSurvivor(p, { retireId: 'susan' }).ok, true);
  assert.equal(p.roster.characters.length, rosterCap(p.roster));
  assert.equal(findInRoster(p.roster, 'susan'), null);
});

test('the starters\' Faith: each at 8 Power points (D on average), and an old roster takes it from the cards', async () => {
  const { CHARACTERS, powerLevel } = await import('../src/game/cards/characters.js');
  const { readRoster } = await import('../src/game/roster.js');
  const faith = Object.fromEntries(CHARACTERS.map((c) => [c.id, c.stats.faith]));
  assert.deepEqual(faith, { mikey: 'D', dylan: 'D', monica: 'D', susan: 'C' });
  for (const c of CHARACTERS) assert.equal(powerLevel(c).score, 8, c.id);
  // A roster saved before Faith (none), and one with Mikey's old E: both take the card's; others missing it get D.
  const old = newRoster();
  delete old.characters[0].stats.faith;
  old.characters[1].stats.faith = 'E';
  old.characters.push({ id: 'sv-x', name: 'X', stats: { fighting: 'C' } });
  const r = readRoster(JSON.parse(JSON.stringify(old)));
  assert.equal(r.characters[0].stats.faith, faith[r.characters[0].id]);
  assert.equal(r.characters[1].stats.faith, faith[r.characters[1].id]);
  assert.equal(r.characters.find((c) => c.id === 'sv-x').stats.faith, 'D');
});
