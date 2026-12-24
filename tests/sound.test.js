// The sound framework (src/app/sound.js): the manifest of recordings, and every name the game plays exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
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

test('the placeholder wind: soft (pink) noise, no clipping', async () => {
  const { pinkNoise, seeded } = await import('../src/app/ambienceSynth.js');
  const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  const p = pinkNoise(22050, seeded(3));
  assert.ok(p.every(Number.isFinite));
  assert.ok(Math.max(...p.map(Math.abs)) <= 0.5 + 1e-6);
  // Darker than white noise (a first difference keeps only the top; white: about 1.4×).
  const diff = p.slice(1).map((x, i) => x - p[i]);
  assert.ok(rms(diff) < rms(p));
});

test('the made sounds: every name has its files, no strays, and not too much to download', async () => {
  const m = readSoundManifest(JSON.parse(await readFile('public/sounds/manifest.json', 'utf8')));
  for (const name of Object.keys(SOUNDS)) assert.ok(m.has(name), `${name} has no file (tools/sounds/make.py ${name})`);
  for (const [name, e] of m) {
    assert.ok(SOUNDS[name] || name.startsWith('amb-'), `the manifest names an unknown sound, ${name}`);
    assert.ok(e.gain > 0 && e.gain < 3, `${name}: gain ${e.gain}`);
  }
  const listed = [...m.values()].flatMap((e) => e.files);
  let total = 0;
  for (const f of listed) total += (await stat(`public/${f}`)).size;
  assert.ok(total < 4e6, `${(total / 1e6).toFixed(1)} MB of sounds`);
  for (const f of await readdir('public/sounds/made')) assert.ok(listed.includes(`sounds/made/${f}`), `${f} is not in the manifest`);
});

test('the Attack Obols: every sound their scenes play exists, and none is made for nothing', async () => {
  const src = await readFile('src/play/attackActs.js', 'utf8') + await readFile('src/play/play.js', 'utf8');
  const used = new Set([...src.matchAll(/'(atk-[a-z-]+)'/g)].map((m) => m[1]));
  for (const m of src.matchAll(/`(atk-[a-z]+)-\$\{made\}`/g)) for (const made of ['wood', 'metal']) used.add(`${m[1]}-${made}`);
  const made = Object.keys(SOUNDS).filter((n) => n.startsWith('atk-'));
  assert.deepEqual([...used].sort(), made.sort());
});
