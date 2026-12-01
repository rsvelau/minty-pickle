// The sound framework (src/app/sound.js): the manifest of recordings, and every name the game plays exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { SOUNDS, readSoundManifest } from '../src/app/sound.js';

test('the recordings manifest: a file, variants, or { files, gain, vary }; notes ignored', () => {
  const m = readSoundManifest({
    _about: 'notes',
    'dice-roll': ['sounds/a.ogg', 'sounds/b.ogg'],
    shot: 'sounds/shot.ogg',
    'amb-rain': { files: ['sounds/rain.ogg'], gain: 0.8 },
    empty: [],
  });
  assert.deepEqual([...m.keys()].sort(), ['amb-rain', 'dice-roll', 'shot']);
  assert.equal(m.get('dice-roll').files.length, 2);
  assert.equal(m.get('shot').vary, 0.04, 'effects vary in pitch a little');
  assert.deepEqual(m.get('amb-rain'), { files: ['sounds/rain.ogg'], gain: 0.8, vary: 0 });
});

test('every sound the game plays has a placeholder (no typos)', async () => {
  const used = new Set();
  for (const dir of ['src/play', 'src/app']) {
    for (const f of await readdir(dir)) {
      if (!f.endsWith('.js')) continue;
      const src = await readFile(`${dir}/${f}`, 'utf8');
      for (const m of src.matchAll(/sfx\('([a-z-]+)'/g)) used.add(m[1]);
      for (const m of src.matchAll(/name: '([a-z-]+)' \} \}\)/g)) used.add(m[1]);   // ui-sfx events
    }
  }
  const skill = (await readFile('src/play/play.js', 'utf8')).match(/const SKILL_SOUND = \{([^}]*)\}/)[1];
  for (const m of skill.matchAll(/'([a-z-]+)'/g)) used.add(m[1]);
  assert.ok(used.size > 25, `found ${used.size} sounds in use`);
  for (const name of used) assert.ok(SOUNDS[name], `no sound named ${name}`);
});

test('the placeholder rain and wind: soft, no clipping, a seamless loop of many small taps', async () => {
  const { rainLoop, pinkNoise, seeded } = await import('../src/app/ambienceSynth.js');
  const sr = 22050;
  const [l, r] = rainLoop(sr, 3, { rand: seeded(7) });
  assert.equal(l.length, sr * 3);
  const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  for (const ch of [l, r]) {
    assert.ok(ch.every(Number.isFinite));
    assert.ok(Math.max(...ch.map(Math.abs)) <= 0.6 + 1e-6);
    assert.ok(rms(ch) > 0.01 && rms(ch) < 0.2, `rain rms ${rms(ch)}`);
  }
  assert.notDeepEqual(l.slice(0, 100), r.slice(0, 100), 'each side its own drops');
  // Softer than white noise: most of its energy is low (a first difference keeps only the top).
  const p = pinkNoise(sr, seeded(3));
  const diff = p.slice(1).map((x, i) => x - p[i]);
  assert.ok(rms(diff) < rms(p), 'pink noise is darker than white (white: about 1.4×)');
});
