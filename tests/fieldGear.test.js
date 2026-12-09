// Field gear (docs/FIELD_GEAR_SPEC.md): the pile and the pick, identification, Fuse, Trade-up, Salvage, Repair, the
// Pawn Shop, the Collection book, equipping, the loadout in a hunt (and its replay), and what comes home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { createBoard } from '../src/game/board.js';
import { newGame, applyAction } from '../src/game/rules.js';
import { makeBot } from '../src/game/bot.js';
import { publicState } from '../src/game/mystery.js';
import { verifyReplay } from '../src/game/replay.js';
import { craft } from '../src/game/obolcraft.js';
import { newProfile, beginGame, finishGame, closePile, closeReport } from '../src/game/profile.js';
import { findInRoster } from '../src/game/roster.js';
import { assign, seeded } from '../src/game/home/base.js';
import { clearance, receive, newPick, pickPile, peekPile, rescuePile, picksLeft, gearDay, stackKey, findStack, addCard, fuse, fuseCheck,
  tradeUp, salvage, repair, sell, scrapToObols, equip, unequip, autoEquip, loadoutFor, settleLoadout, capacity, armoryCount,
  overCapacity, liftCurse, savePreset, loadPreset } from '../src/game/home/gear.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';

const MAP = JSON.parse(readFileSync(new URL('../src/maps/hawthorn-bend.json', import.meta.url)));
const freshBoard = () => createBoard(gridFromMap(MAP).grid);
const all = (g) => ({ fighting: g, marksmanship: g, arcane: g, alchemy: g, engineering: g, sleuthing: g, speed: g, faith: g });
const rich = () => { const p = newProfile('G'); p.obols = 500; p.scrap = 500; return p; };
const staff = (p, sid, id, g, stat) => { p.home.stations[sid].level = Math.max(1, p.home.stations[sid].level); findInRoster(p.roster, id).stats[stat] = g; assert.equal(assign(p, id, `station:${sid}`).ok, true); };
const known = (cardId, quality = 0) => ({ cardId, quality, state: 'known' });

test('clearance: by rarity, +1 grade per quality step; above it a card comes Unidentified', () => {
  assert.equal(clearance('baseball-bat'), null);
  assert.equal(clearance('pipe-wrench'), 'D');
  assert.equal(clearance('rebar-spear-gun'), 'C');
  assert.equal(clearance('witch-hunters-sword'), 'B');
  assert.equal(clearance('witch-hunters-sword', 2), 'S', 'Legendary +2 = S');
  assert.equal(clearance('baseball-bat', 1), 'E');
  const p = rich();
  receive(p, { cardId: 'pipe-wrench', quality: 0 });
  assert.equal(p.home.armory[0].state, 'unidentified', 'no Library: an Uncommon waits');
  staff(p, 'library', 'monica', 'C', 'arcane');
  receive(p, { cardId: 'pipe-wrench', quality: 0 });
  assert.equal(findStack(p.home, stackKey(known('pipe-wrench'))).count, 1, 'cleared at once now');
  assert.ok(p.home.book['pipe-wrench'] !== undefined, 'logged in the Collection book');
  gearDay(p, seeded(1));
  assert.equal(findStack(p.home, stackKey(known('pipe-wrench'))).count, 2, 'the Library identified the waiting one');
});

test('the pile and the pick: three blind picks, peeks and a rescue from the base; three or fewer, keep them all', () => {
  const p = rich();
  const found = EQUIPMENT_CARDS.filter((c) => (c.rarity ?? 'common') === 'common').slice(0, 10).map((c) => ({ id: c.id, quality: 0 }));
  const pick = newPick(p, found, seeded(2));
  assert.equal(pick.cards.length, 10);
  assert.equal(pick.picks, 3);
  assert.equal(pick.peeks, 0);
  assert.equal(peekPile(pick, 0).ok, false, 'no Situation Room: no peeks');
  for (const k of [4, 2, 7]) assert.equal(pickPile(p, pick, k).ok, true);
  assert.equal(picksLeft(pick), 0);
  assert.equal(pick.done, true);
  assert.equal(pickPile(p, pick, 0).ok, false);
  assert.equal(armoryCount(p.home), 3);
  // Peeks (Situation Room), a 4th pick (Dispatch at S), a rescue (Library at A).
  const q = rich();
  staff(q, 'situation', 'monica', 'A', 'sleuthing');
  staff(q, 'dispatch', 'mikey', 'S', 'speed');
  staff(q, 'library', 'susan', 'A', 'arcane');
  const big = newPick(q, found, seeded(3));
  assert.equal(big.peeks, 2);
  assert.equal(big.picks, 4);
  assert.equal(peekPile(big, 1).ok, true);
  assert.equal(peekPile(big, 2).ok, true);
  assert.equal(peekPile(big, 3).ok, false);
  for (const k of [0, 1, 2, 3]) pickPile(q, big, k);
  assert.equal(rescuePile(q, big, 9).ok, true);
  assert.equal(rescuePile(q, big, 8).ok, false, 'once');
  assert.equal(armoryCount(q.home), 5);
  const small = newPick(rich(), found.slice(0, 3), seeded(4));
  assert.equal(small.done, true);
  assert.equal(small.taken.length, 3);
});

test('Cursed cards: Uncommon and up, +1 for free, always Unidentified; identified, the curse is a quirk; the Sanctuary lifts it', () => {
  const p = rich();
  const found = Array.from({ length: 60 }, () => ({ id: 'pipe-wrench', quality: 0 }));
  const pick = newPick(p, found, seeded(9));
  const cursed = pick.cards.filter((c) => c.cursed);
  assert.ok(cursed.length >= 1 && cursed.length <= 15, `${cursed.length} of 60 cursed (about 8%)`);
  for (const c of cursed) assert.equal(c.quality, 1);
  receive(p, cursed[0]);
  assert.equal(p.home.armory[0].state, 'unidentified');
  staff(p, 'library', 'monica', 'C', 'arcane');
  gearDay(p, seeded(1));
  const s = p.home.armory.find((x) => x.state === 'cursed');
  assert.ok(s?.curse, 'the curse (a quirk) is revealed');
  assert.equal(equip(p, 'mikey', stackKey(s)).ok, true, 'a Cursed card can be carried');
  const gear = loadoutFor(p, ['mikey']);
  assert.equal(gear[0].curse, s.curse);
  unequip(p, 'mikey');
  assert.equal(liftCurse(p, stackKey(s)).ok, false, 'no Sanctuary');
  staff(p, 'sanctuary', 'dylan', 'C', 'faith');
  assert.equal(liftCurse(p, stackKey(p.home.armory.find((x) => x.state === 'cursed'))).ok, true);
  assert.ok(findStack(p.home, stackKey(known('pipe-wrench', 1))));
});

test('Fuse: two copies + Scrap make one a quality higher (B for +1, A for +2), Broken copies count as fodder', () => {
  const p = rich();
  addCard(p.home, known('pipe-wrench'));
  addCard(p.home, { cardId: 'pipe-wrench', quality: 0, state: 'broken' });
  assert.match(fuseCheck(p, 'pipe-wrench', 0).error, /Mechanic Shop/);
  staff(p, 'shop', 'dylan', 'C', 'engineering');
  assert.match(fuseCheck(p, 'pipe-wrench', 0).error, /B/);
  findInRoster(p.roster, 'dylan').stats.engineering = 'B';
  const before = p.scrap;
  assert.equal(fuse(p, 'pipe-wrench', 0).ok, true);
  assert.equal(before - p.scrap, 4, 'Uncommon +0 → +1: 2 x Salvage 2');
  assert.deepEqual(p.home.armory.map((s) => [s.cardId, s.quality, s.state, s.count]), [['pipe-wrench', 1, 'known', 1]]);
  addCard(p.home, known('pipe-wrench', 1));
  assert.match(fuseCheck(p, 'pipe-wrench', 1).error, /A/);
  findInRoster(p.roster, 'dylan').stats.engineering = 'A';
  assert.equal(fuse(p, 'pipe-wrench', 1).ok, true);
  assert.equal(fuseCheck(p, 'pipe-wrench', 2).error, '+2 is the cap');
});

test('Trade-up: five +0 of a rarity for one random card of the next, through identification; Salvage, Repair, Pawn', () => {
  const p = rich();
  const commons = EQUIPMENT_CARDS.filter((c) => (c.rarity ?? 'common') === 'common').slice(0, 5).map((c) => known(c.id));
  for (const c of commons) addCard(p.home, c);
  assert.equal(tradeUp(p, commons.slice(0, 4).map(stackKey), seeded(1)).ok, false);
  const r = tradeUp(p, commons.map(stackKey), seeded(1));
  assert.equal(r.ok, true);
  assert.equal(EQUIPMENT_CARDS.find((c) => c.id === r.card.cardId).rarity, 'uncommon');
  assert.equal(p.home.armory.length, 1);
  assert.equal(p.home.armory[0].state, 'unidentified', 'no Library');
  assert.equal(sell(p, stackKey(p.home.armory[0])).ok, false, 'can\'t sell an Unidentified card');
  addCard(p.home, known('pipe-wrench', 1));
  assert.equal(tradeUp(p, Array(5).fill(stackKey(known('pipe-wrench', 1))), seeded(2)).ok, false, '+1 can\'t trade up');
  // Salvage: by rarity, +1 a quality step.
  const s0 = p.scrap;
  assert.equal(salvage(p, stackKey(known('pipe-wrench', 1))).scrap, 3);
  assert.equal(p.scrap, s0 + 3);
  // Repair: Broken → repairing (Scrap) → Known after a day at the shop.
  addCard(p.home, { cardId: 'rebar-spear-gun', quality: 0, state: 'broken' });
  assert.equal(repair(p, stackKey({ cardId: 'rebar-spear-gun', quality: 0, state: 'broken' })).ok, false, 'no shop');
  p.home.stations.shop.level = 1;
  assert.equal(repair(p, stackKey({ cardId: 'rebar-spear-gun', quality: 0, state: 'broken' })).ok, true);
  gearDay(p, seeded(1));
  assert.ok(findStack(p.home, stackKey(known('rebar-spear-gun'))));
  // The Pawn Shop: sell and change Scrap to Obols.
  const o = p.obols;
  assert.equal(sell(p, stackKey(known('rebar-spear-gun'))).obols, 4);
  scrapToObols(p, 10);
  assert.equal(p.obols, o + 14);
});

test('the Armory: capacity counts equipped pieces; equipping checks a piece out; auto-equip and presets', () => {
  const p = rich();
  assert.equal(capacity(p.home), 12);
  for (let k = 0; k < 13; k++) addCard(p.home, known('baseball-bat'));
  assert.equal(overCapacity(p.home), 1);
  addCard(p.home, known('pipe-wrench', 1));
  assert.equal(equip(p, 'mikey', stackKey(known('pipe-wrench', 1))).ok, true);
  assert.equal(armoryCount(p.home), 14);
  assert.equal(findStack(p.home, stackKey(known('pipe-wrench', 1))), null, 'checked out');
  autoEquip(p, ['mikey', 'dylan']);
  assert.equal(p.home.equipped.dylan.cardId, 'baseball-bat');
  savePreset(p, 'night');
  unequip(p, 'mikey'); unequip(p, 'dylan');
  assert.equal(loadPreset(p, 'night').ok, true);
  assert.equal(p.home.equipped.mikey.cardId, 'pipe-wrench');
  addCard(p.home, { cardId: 'tarot-deck', quality: 0, state: 'unidentified' });
  assert.equal(equip(p, 'susan', stackKey({ cardId: 'tarot-deck', quality: 0, state: 'unidentified' })).ok, false);
});

test('what comes home: a wiped team\'s loadout Broken, a fallen hunter\'s half the time, a piece broken in play Broken', () => {
  const p = rich();
  for (const [id, card] of [['mikey', 'baseball-bat'], ['dylan', 'pipe-wrench'], ['monica', 'tarot-deck']]) { addCard(p.home, known(card)); equip(p, id, stackKey(known(card))); }
  settleLoadout(p, { outcome: 'lost', players: [{ character: 'mikey', dead: true }, { character: 'dylan', dead: true }], held: ['mikey', 'dylan'] }, seeded(1));
  assert.equal(p.home.equipped.mikey, undefined);
  assert.ok(findStack(p.home, stackKey({ cardId: 'baseball-bat', quality: 0, state: 'broken' })));
  assert.equal(p.home.equipped.monica.cardId, 'tarot-deck', 'not in the hunt: untouched');
  // One death: 50%.
  let broke = 0;
  for (let s = 1; s <= 40; s++) {
    const q = rich();
    addCard(q.home, known('baseball-bat')); equip(q, 'mikey', stackKey(known('baseball-bat')));
    settleLoadout(q, { outcome: 'won', players: [{ character: 'mikey', dead: true }, { character: 'dylan', dead: false }], held: ['mikey'] }, seeded(s));
    if (!q.home.equipped.mikey) broke++;
  }
  assert.ok(broke > 8 && broke < 32, `${broke} of 40`);
  // Broken in play (not held at the end), and abandoned (as it left).
  const r = rich();
  addCard(r.home, known('baseball-bat')); equip(r, 'mikey', stackKey(known('baseball-bat')));
  settleLoadout(r, { outcome: 'abandoned', players: [{ character: 'mikey', dead: true }], held: [] }, seeded(1));
  assert.ok(r.home.equipped.mikey);
  settleLoadout(r, { outcome: 'won', players: [{ character: 'mikey', dead: false }], held: [] }, seeded(1));
  assert.equal(r.home.equipped.mikey, undefined);
});

test('in a hunt: the loadout is in hand, the shop\'s +1 applies, the found cards are noted, the replay verifies', () => {
  const p = rich();
  for (const c of p.roster.characters) c.stats.engineering = 'A';
  staff(p, 'shop', 'susan', 'A', 'engineering');
  addCard(p.home, known('pipe-wrench')); equip(p, 'mikey', stackKey(known('pipe-wrench')));
  addCard(p.home, known('baseball-bat', 1)); equip(p, 'dylan', stackKey(known('baseball-bat', 1)));
  const gear = loadoutFor(p, ['mikey', 'dylan', 'monica']);
  assert.deepEqual(gear.map((g) => [g.character, g.id, g.quality]), [['mikey', 'pipe-wrench', 1], ['dylan', 'baseball-bat', 1]], 'A: all +1, not stacking');
  const board = freshBoard();
  const setup = { seed: 77, scout: true, config: { players: 3, monsterPick: 'goblin', recipes: ['heal-P', 'heal-M', 'heal-S'] }, characters: ['mikey', 'dylan', 'monica'], home: { gear }, gameId: 'g-77' };
  const { state } = newGame(board, setup);
  assert.equal(state.players[0].inventory.equipment[0].loadout, 'mikey');
  assert.equal(state.players[0].inventory.equipment[0].quality, 1);
  assert.deepEqual(state.home.found, [], 'the loadout isn\'t in the pile');
  // The Apothecary's recipes: the Equipment recipe isn't unlocked (on a copy of the game).
  const probe = newGame(freshBoard(), setup).state;
  probe.players[0].inventory.obolcraft = Array(4).fill({ type: 'attack' });
  assert.match(craft(probe, probe.players[0], { type: 'craft', recipe: 'equipment' }, { log() {} }, []), /apothecary/i);
  const bot = makeBot(board, { expert: true });
  for (let k = 0; k < 20000 && state.phase !== 'over' && state.round <= 40; k++) {
    const a = bot.act(publicState(state)) ?? { type: 'end', seat: state.cur };
    if (!applyAction(state, board, a).ok && a.type !== 'end') applyAction(state, board, { type: 'end', seat: state.cur });
  }
  assert.ok(state.home.found.length >= 3, `found ${state.home.found.length} (Scouting at least)`);
  const v = verifyReplay(freshBoard(), state);
  assert.ok(v.ok, v.error);
  // Settled on the profile: the loadout comes home, a win's pile waits.
  beginGame(p, { id: 'g-77', characters: ['mikey', 'dylan', 'monica'] });
  const rec = finishGame(p, state, { stars: 1, seed: 5 });
  if (state.won) {
    assert.equal(rec.pile.cards.length, state.home.found.length);
    closePile(p); closeReport(p);
  } else assert.equal(rec.pile, undefined);
  assert.ok(p.home.equipped.monica === undefined);
});

test('a Cursed piece gives its holder the quirk in the hunt, and the quirk doesn\'t come home', () => {
  const p = rich();
  const board = freshBoard();
  const { state } = newGame(board, { seed: 3, config: { players: 1, monsterPick: 'goblin' }, characters: ['mikey'], home: { gear: [{ character: 'mikey', id: 'pipe-wrench', quality: 1, key: 'mikey', curse: 'numb' }] }, gameId: 'g-3' });
  assert.ok(state.players[0].quirks?.includes('numb'));
  beginGame(p, { id: 'g-3', characters: ['mikey'] });
  state.won = false; state.phase = 'over';
  finishGame(p, state, { seed: 1 });
  assert.ok(!(findInRoster(p.roster, 'mikey').quirks ?? []).some((q) => q.id === 'numb'), 'curses stay on the card');
});
