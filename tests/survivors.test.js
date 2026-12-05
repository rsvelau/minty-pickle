// Survivors (phase 2 of the roster plan): templates on the roster models, names in their style, stats dealt to
// the rating a fight earns (★ C … ★★★★★ SS, upward variance only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEMPLATES, STAR_RATING, scoreRange, dealGrades, generateSurvivor, survivorName } from '../src/game/cards/survivors.js';
import { STATS, GRADES, powerLevel } from '../src/game/cards/characters.js';

const manifest = JSON.parse(readFileSync(new URL('../public/models/manifest.json', import.meta.url), 'utf8'));

test('thirty templates, each a roster model in the manifest; ranks and leanings for law and military', () => {
  assert.equal(TEMPLATES.length, 30);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, 30);
  for (const t of TEMPLATES) {
    assert.ok(manifest.investigators[t.model], `${t.id} model`);
    assert.ok(['m', 'f'].includes(t.sex));
    if (t.style === 'law') { assert.ok(t.title, `${t.id} rank`); assert.equal(t.lean.length, 2); for (const s of t.lean) assert.ok(STATS.some((x) => x.id === s)); }
    // The model's own name carries the same rank.
    if (t.style === 'law') assert.ok(manifest.investigators[t.model].name.startsWith(t.title), `${t.id}: ${manifest.investigators[t.model].name}`);
  }
  assert.equal(TEMPLATES.filter((t) => t.style === 'law').length, 10);
});

test('stars → rating, from the rating up but never to the next ("+"); ★ just above the starters', () => {
  assert.deepEqual(STAR_RATING, { 1: 'D', 2: 'C', 3: 'B', 4: 'A', 5: 'SS' });
  assert.deepEqual(scoreRange('A'), [32, 35]);
  assert.deepEqual(scoreRange('S'), [40, 43]);
  assert.deepEqual(scoreRange('D'), [9, 11]);                     // above the starters (7–8)
  assert.deepEqual(scoreRange('C'), [16, 19]);
  assert.deepEqual(scoreRange('B'), [24, 27]);
  assert.deepEqual(scoreRange('SS'), [45, 48]);
  let rareS = 0;
  for (let stars = 1; stars <= 5; stars++) {
    const [lo, hi] = scoreRange(STAR_RATING[stars]);
    const seen = new Set();
    for (let seed = 1; seed <= 400; seed++) {
      const c = generateSurvivor(seed * 7919 + stars, stars);
      const p = powerLevel(c);
      if (stars === 4 && p.rating === 'S') { const [slo, shi] = scoreRange('S'); assert.ok(p.score >= slo && p.score <= shi); rareS++; continue; }
      // A quirky survivor is dealt more grades to make up their quirks' power, except where the grades top out (SS).
      if (p.parts.quirks && p.parts.stats === 48) continue;
      assert.equal(p.rating, STAR_RATING[stars], `${stars}★ seed ${seed}: ${p.score}`);
      assert.ok(p.score >= lo && p.score <= hi, `${stars}★ score ${p.score}`);
      seen.add(p.score);
      for (const s of STATS) assert.ok(GRADES.includes(c.stats[s.id]));
    }
    assert.ok(seen.size >= 3, `${stars}★ varies (${[...seen]})`);
  }
  // ★★★★: mostly A+, now and then S+ (about 15%).
  assert.ok(rareS > 20 && rareS < 100, `rare S+ in 400: ${rareS}`);
});

test('the same seed, the same survivor; a template can be forced; leanings show', () => {
  assert.deepEqual(generateSurvivor(42, 2), generateSurvivor(42, 2));
  assert.notDeepEqual(generateSurvivor(42, 2).name, generateSurvivor(43, 2).name);
  const v = generateSurvivor(7, 1, { template: 'vance' });
  assert.equal(v.model, 'vance');
  assert.match(v.name, /^Detective \S+ \S+$/);
  // Across many 2★ SWAT operators, Fighting (a leaning) outgrows Alchemy (not one).
  let fight = 0, alch = 0;
  for (let k = 0; k < 300; k++) { const c = generateSurvivor(k + 1, 2, { template: 'oconnor' }); fight += GRADES.indexOf(c.stats.fighting); alch += GRADES.indexOf(c.stats.alchemy); }
  assert.ok(fight > alch * 1.4, `fighting ${fight} vs alchemy ${alch}`);
});

test('dealt grades add up to the score; names fit the template', () => {
  let s = 1;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (const score of [0, 7, 17, 30, 42]) {
    const g = dealGrades(score, ['speed'], r);
    assert.equal(Object.values(g).reduce((a, x) => a + GRADES.indexOf(x), 0), score);
  }
  const law = TEMPLATES.find((t) => t.id === 'oconnor'), civ = TEMPLATES.find((t) => t.id === 'linda');
  for (let k = 0; k < 50; k++) {
    assert.match(survivorName(law, r), /^SWAT Operator /);
    assert.doesNotMatch(survivorName(civ, r), /Operator|Officer|Detective/);
  }
});
