// Survivors (phase 2 of the roster plan): templates on the roster models, names in their style, stats dealt to
// the rating a fight earns (★ C … ★★★★★ SS, upward variance only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEMPLATES, ARCHETYPES, ARCHETYPE_ODDS, LOOKS, HUNT_RANK, POWER_RANGE, dealGrades, generateSurvivor, survivorName } from '../src/game/cards/survivors.js';
import { STATS, GRADES, powerLevel } from '../src/game/cards/characters.js';

const manifest = JSON.parse(readFileSync(new URL('../public/models/manifest.json', import.meta.url), 'utf8'));

test('forty templates, each a roster model in the manifest; ranks and leanings for law and military', () => {
  assert.equal(TEMPLATES.length, 40);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, 40);
  for (const t of TEMPLATES) {
    assert.ok(manifest.investigators[t.model], `${t.id} model`);
    assert.ok(['m', 'f'].includes(t.sex));
    if (t.style === 'law') { assert.ok(t.title, `${t.id} rank`); assert.equal(t.lean.length, 2); for (const s of t.lean) assert.ok(STATS.some((x) => x.id === s)); }
    // The model's own name carries the same rank.
    if (t.style === 'law') assert.ok(manifest.investigators[t.model].name.startsWith(t.title), `${t.id}: ${manifest.investigators[t.model].name}`);
  }
  assert.equal(TEMPLATES.filter((t) => t.style === 'law').length, 10);
});

test('slow progression (designer, 2026-12-07): the best stat above the hunt\'s rank only now and then, Power varied', () => {
  assert.deepEqual(HUNT_RANK, { 1: 'D', 2: 'C', 3: 'B', 4: 'A', 5: 'S', 6: 'SS' });
  // At least 1, 2, 3 ranks above: ★ B 45%, A 5%; ★★★★ S 10%, SS 0.5%; ☠ always SS.
  const want = { 1: [0.90, 0.45, 0.05], 2: [0.60, 0.20, 0.015], 3: [0.30, 0.05, 0.002], 4: [0.10, 0.005, 0], 5: [0.03, 0, 0], 6: [0, 0, 0] };
  const N = 4000;
  for (let stars = 1; stars <= 6; stars++) {
    const base = GRADES.indexOf(HUNT_RANK[stars]);
    const above = [0, 0, 0];
    const scores = new Set();
    for (let seed = 1; seed <= N; seed++) {
      const c = generateSurvivor(seed * 7919 + stars, stars);
      const vals = STATS.map((s) => GRADES.indexOf(c.stats[s.id]));
      const top = Math.max(...vals);
      assert.ok(top >= base, `${stars}★ seed ${seed}: best stat under the hunt's rank`);
      for (let k = 1; k <= 3; k++) if (top >= base + k) above[k - 1]++;
      assert.ok(!vals.every((v) => v === GRADES.length - 1), 'never all SS');
      if (!c.quirks) scores.add(vals.reduce((a, b) => a + b, 0));
    }
    above.forEach((n, k) => assert.ok(Math.abs(n / N - want[stars][k]) <= Math.max(0.025, want[stars][k] * 0.2), `${stars}★ +${k + 1}: ${n / N} vs ${want[stars][k]}`));
    assert.ok(scores.size >= 4, `${stars}★ Power varies (${[...scores]})`);
    const [lo, hi] = POWER_RANGE[stars];
    for (const sc of scores) assert.ok(sc <= hi && sc >= Math.min(lo, base), `${stars}★ score ${sc}`);
  }
});

test('rescued survivors: the same table, more quirks, whose grades sometimes go a rank past the peak', () => {
  let over = 0, quirky = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const c = generateSurvivor(seed * 31 + 4, 4, { rescued: true });
    if (c.quirks) quirky++;
    if (STATS.filter((s) => GRADES.indexOf(c.stats[s.id]) >= GRADES.indexOf('S')).length) over++;
  }
  assert.ok(quirky > 1500, `quirky ${quirky}`);
  assert.ok(over / 3000 > 0.08 && over / 3000 < 0.2, `S or better ${over / 3000}`);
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

test('archetypes: five looks a stat (not Marksmanship), three women and two men among the goths, all in the manifest', () => {
  assert.equal(ARCHETYPES.length, 35);
  assert.equal(new Set(LOOKS.map((t) => t.id)).size, 75);
  for (const s of STATS) {
    const l = ARCHETYPES.filter((a) => a.suits === s.id);
    assert.equal(l.length, s.id === 'marksmanship' ? 0 : 5, s.id);
    if (l.length) assert.ok(l.some((a) => a.sex === 'm') && l.some((a) => a.sex === 'f'), `${s.id}: a look for anyone`);
  }
  assert.equal(ARCHETYPES.filter((a) => a.suits === 'arcane' && a.sex === 'f').length, 3);
  for (const a of ARCHETYPES) assert.ok(manifest.investigators[a.model], a.id);
});

test('an archetype is only worn by a survivor best at its stat, about as often as the odds say, and changes no stats', () => {
  const byId = Object.fromEntries(LOOKS.map((t) => [t.id, t]));
  let could = 0, did = 0;
  const seen = new Set();
  for (let seed = 1; seed <= 4000; seed++) {
    const c = generateSurvivor(seed * 7919, 1 + (seed % 5));
    const t = byId[c.template];
    const top = Math.max(...STATS.map((s) => GRADES.indexOf(c.stats[s.id])));
    const best = STATS.filter((s) => GRADES.indexOf(c.stats[s.id]) === top).map((s) => s.id);
    if (t.style !== 'law' && best.some((s) => s !== 'marksmanship')) could++;
    if (t.suits) {
      did++; seen.add(t.id);
      assert.ok(best.includes(t.suits), `${c.name} (${t.id}) is best at ${best}`);
      if (t.title) assert.ok(c.name.startsWith(`${t.title} `), c.name);
      assert.ok(!/^(Dr\.|Father|Sister|Rabbi|Imam|Venerable) /.test(c.short), c.short);
    }
  }
  assert.ok(Math.abs(did / could - ARCHETYPE_ODDS) < 0.04, `${did} of ${could}`);
  assert.equal(seen.size, 35, 'every look turns up');
  // Forced: a specialist, best at their own stat.
  for (const a of ARCHETYPES) {
    const c = generateSurvivor(11, 3, { template: a.id });
    assert.equal(c.model, a.id);
    assert.equal(GRADES.indexOf(c.stats[a.suits]), Math.max(...STATS.map((s) => GRADES.indexOf(c.stats[s.id]))), a.id);
  }
  // With `taken`, never one of those looks.
  const taken = new Set(ARCHETYPES.filter((a) => a.id !== 'vesper').map((a) => a.id));
  for (let seed = 1; seed <= 400; seed++) assert.ok(!taken.has(generateSurvivor(seed, 2, { template: 'linda', taken }).template));
});
