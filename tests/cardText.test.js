// Phase 5 (docs/STATS_AND_CARDS_SPEC.md §5b, §6): requirements in words, the card text with {N}, badges,
// final numbers in a holder's hands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requirementWords } from '../src/game/cards/requirements.js';
import { EQUIPMENT_CARDS, EQUIPMENT_BY_ID } from '../src/game/cards/equipment.js';
import { skillText, skillChips, matHTML } from '../src/play/cardText.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';

test('requirements in words (§5b table)', () => {
  const cases = [['4+', 1, '4 or more'], ['4+', 2, 'total 4 or more'], ['4-', 1, '4 or less'], ['11-', 3, 'total 11 or less'],
    ['2-3', 1, '2 or 3'], ['2-3', 2, 'total 2 to 3'], ['12', 2, 'total of exactly 12'], ['6', 1, 'exactly 6'], ['1,2', 1, '1 or 2'],
    ['4, 6', 2, 'a 4 and a 6'], ['2, 5+', 2, 'a 2 and a 5 or more'], ['Any', 1, 'any'], ['2x Target’s', 1, 'twice its die'], ['2x Target’s', 2, 'total twice its die']];
  for (const [r, d, want] of cases) assert.equal(requirementWords(r, d), want, `${r} (${d})`);
});

test('every badged skill says {N}, and no other does; every skill has new words', () => {
  for (const c of EQUIPMENT_CARDS) for (const a of c.abilities) {
    assert.equal(/\{N/.test(a.text), !!a.stat, `${c.name}: ${a.name}`);
    assert.ok(!/🎲 damage|Reduce target’s/.test(a.text), `${c.name}: ${a.name} still has the old wording`);
  }
});

const ab = (card, name) => EQUIPMENT_BY_ID[card].abilities.find((a) => a.name === name);
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('printed (no holder): the number and one badge per badge', () => {
  const html = skillText(ab('hunting-rifle', 'Sniper Shots'));
  assert.match(strip(html), /^Deal 18 damage. Ignores toughness. The dice it needs depend on your Marksmanship/);
  assert.equal((html.match(/class="stat-badge"/g) ?? []).length, 3);
  assert.match(strip(skillText(ab('baseball-bat', 'Bludgeon'))), /Deal 🎲 damage/);
  assert.match(skillChips(ab('crystal-talisman', 'Bind')), /a 4 and a 6/);
});

test('in a holder’s hands: the final number, red or green, with its working', () => {
  const state = { config: { stats: true } };
  const monica = { state, pl: { character: 'monica' } };
  const html = skillText(ab('hunting-rifle', 'Sniper Shots'), monica);
  assert.match(html, /class="sk-n tap lower" data-working="18 printed − 6 \(Marksmanship D × 3\) = 12">12</);
  assert.match(skillText(ab('kitchen-knife', 'Pierce'), monica), /5 printed − 2 \(Marksmanship D\) = 3/);
  assert.match(skillText(ab('baseball-bat', 'Bludgeon'), { state, pl: { character: 'monica' } }), /your die − 3 \(Fighting E\), at least 1/);
  CHARACTER_BY_ID['all-SS'] = { id: 'all-SS', name: 'SS', stats: { fighting: 'SS', marksmanship: 'SS', arcane: 'SS', alchemy: 'SS', engineering: 'SS', sleuthing: 'SS', speed: 'SS' } };
  assert.match(skillText(ab('salt-lick', 'Salt Circle'), { state, pl: { character: 'all-SS' } }), /higher[^>]*>4<.*turns\./);
  assert.match(strip(skillText(ab('salt-lick', 'Salt Circle'))), /its next 1 turn\./);
});

test('the mat: Power rating, Luck, every stat with its modifier and the rules at its grade', () => {
  const html = strip(matHTML(CHARACTER_BY_ID.mikey, { luckLeft: 1 }));
  assert.match(html, /Power D · 7 points/);
  assert.match(html, /Luck 1 of 1 left/);
  assert.match(html, /EngineeringE−3Inventions: Range −1, Potency −2/);
  assert.match(html, /SpeedC−1Moves −1 each turn/);
});
