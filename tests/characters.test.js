// Tests for animated figures (src/render/characters.js) against docs/CHARACTER_RIGS.md, using the
// placeholder investigator made by tools/blender/make_rig.py (tests/fixtures). Plain Node, no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import {
  createCharacters, resolveClip, strideTimeScale, readExtras, FADE, clipMoves, seatPlan, base64Buffer,
} from '../src/render/characters.js';
import { skillClip, abilityClip, SKILL_CLIPS } from '../src/play/skillAnims.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';

const FIXTURE = new URL('./fixtures/placeholder-investigator.glb', import.meta.url);

async function investigator() {
  const chars = createCharacters();
  const buf = await readFile(FIXTURE);
  await chars.fromBuffer('investigator', buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  // (keepStatic: the fixture's clips may still be placeholders that hold the rest pose.)
  return chars.make('investigator', { keepStatic: true });
}

test('clip fallbacks follow the docs', () => {
  const has = (set) => (n) => set.includes(n);
  assert.equal(resolveClip('Run', has(['Walk', 'Idle'])), 'Walk');
  assert.equal(resolveClip('Attack_Ranged', has(['Attack_Close'])), 'Attack_Close');
  assert.equal(resolveClip('Shoot_Long', has(['Attack_Close'])), 'Attack_Close');   // via Attack_Ranged
  assert.equal(resolveClip('Melee_Stab', has(['Attack_Close'])), 'Attack_Close');
  assert.equal(resolveClip('Hit', has(['Idle'])), null);         // the game keeps its code flinch
  assert.equal(resolveClip('Swoop', has(['Idle'])), null);       // an ability with no clip
  assert.equal(resolveClip('Swoop', has(['Swoop'])), 'Swoop');
});

test('walk speed keeps the feet planted', () => {
  // 1 s cycle covering 1.4 m, moving at 2.8 m/s: two cycles a second.
  assert.equal(strideTimeScale(2.8, 1.4, 1), 2);
  assert.equal(strideTimeScale(0, 1.4, 1), 1);
  assert.equal(strideTimeScale(3, 0, 1), 1);
});

test('rig extras are read safely', () => {
  assert.deepEqual(readExtras({ stride: 1.2, stride_run: 2, events: '{"Swoop":{"hit":0.6}}' }),
    { stride: 1.2, strideRun: 2, events: { Swoop: { hit: 0.6 } }, clipStrides: {} });
  assert.deepEqual(readExtras({ stride_drag: 0.8, stride_stumble: '0.99' }).clipStrides, { Drag_Pull: 0.8, Stumble_Walk: 0.99 });
  const d = readExtras({ events: 'not json' });
  assert.equal(d.stride, 1.4);
  assert.deepEqual(d.events, {});
});

test('no manifest: nothing loads, every figure stays built-in', async () => {
  const chars = createCharacters({ fetchFn: async () => ({ ok: false }) });
  await chars.load();
  assert.equal(chars.make('investigator'), null);
});

test('the placeholder investigator loads to the contract', async () => {
  const ch = await investigator();
  assert.ok(ch, 'made a character');
  for (const clip of ['Idle', 'Walk', 'Run', 'Hit', 'Death', 'Attack_Close', 'Shoot_Long']) assert.ok(ch.has(clip), clip);
  for (const s of ['socket_head', 'socket_hand_L', 'socket_hand_R']) assert.ok(ch.socket(s), s);
  assert.equal(ch.stride, 1.4);
  assert.ok(ch.events.Attack_Close.hit > 0);
  let shadowCasters = 0, hidden = 0;
  ch.model.traverse((o) => {
    if (!o.isMesh) return;
    assert.ok(o.isSkinnedMesh, `${o.name} is skinned`);
    if (o.castShadow) shadowCasters++;
    if (o.material.colorWrite === false) hidden++;
  });
  assert.equal(shadowCasters, 1, 'only the shadow stand-in casts');
  assert.equal(hidden, 1, 'the stand-in is hidden from the camera');
  // Scaled from metres to cells: 1.75 m tall is 0.25 cells.
  assert.ok(Math.abs(ch.model.scale.x - 1 / 7) < 1e-9);
});

test('idle, walk, run and back, by speed', async () => {
  const ch = await investigator();
  ch.update(0.016);
  assert.equal(ch.baseName, 'Idle');
  ch.update(0.016, { moving: true, speed: 1.5 });
  assert.equal(ch.baseName, 'Walk');
  const walk = ch.actions.Walk;
  assert.ok(Math.abs(walk.timeScale - strideTimeScale(1.5, ch.stride, walk.getClip().duration)) < 1e-9);
  ch.update(0.016, { moving: true, speed: 3.2 });   // the game's jog
  assert.equal(ch.baseName, 'Run');
  ch.update(0.016, { moving: false });
  assert.equal(ch.baseName, 'Idle');
  for (let i = 0; i < 20; i++) ch.update(FADE / 10);
  assert.ok(ch.actions.Idle.getEffectiveWeight() > 0.99, 'cross-faded back to Idle');
});

test('a one-shot fires its hit, then returns to the loop', async () => {
  const ch = await investigator();
  let hits = 0;
  const dur = ch.play('Melee_Swing', { onHit: () => hits++ });
  assert.ok(dur > 0);
  const hitAt = ch.oneShot.hit;
  assert.ok(Math.abs(hitAt - ch.events.Melee_Swing.hit) < 1e-9);
  for (let t = 0; t < dur + 0.5; t += 0.02) ch.update(0.02);
  assert.equal(hits, 1);
  assert.equal(ch.oneShot, null);
  assert.equal(ch.baseName, 'Idle');
});

test('Death holds, and nothing plays after it', async () => {
  const ch = await investigator();
  ch.die();
  for (let t = 0; t < 3; t += 0.05) ch.update(0.05, { moving: true, speed: 2 });
  assert.equal(ch.oneShot.name, 'Death');
  assert.equal(ch.play('Hit'), 0);
});

test('a clip that moves nothing counts as missing', () => {
  const still = new THREE.AnimationClip('Idle', 1, [new THREE.QuaternionKeyframeTrack('hips.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])]);
  const moving = new THREE.AnimationClip('Walk', 1, [new THREE.NumberKeyframeTrack('hips.position[y]', [0, 0.5, 1], [0, 0.02, 0])]);
  assert.equal(clipMoves(still), false);
  assert.equal(clipMoves(moving), true);
});

test('a model whose Idle and Walk are still is refused: the code-built figure stays', async () => {
  const chars = createCharacters();
  const buf = await readFile(FIXTURE);
  await chars.fromBuffer('investigator', buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const kept = chars.make('investigator', { keepStatic: true });
  const moves = ['Idle', 'Walk'].some((n) => clipMoves(kept.actions[n].getClip()));
  assert.equal(!!chars.make('investigator'), moves, moves ? 'a moving model is used' : 'the still placeholder is refused');
});

test('every Equipment skill has an animation (or none for always-on ones)', () => {
  for (const card of EQUIPMENT_CARDS) {
    for (const a of card.abilities) {
      const clip = skillClip(card, a);
      if (a.fx?.passive || a.fx?.sacrifice) assert.equal(clip, null, `${card.id} ${a.name}`);
      else assert.ok(SKILL_CLIPS.includes(clip), `${card.id} ${a.name}: ${clip}`);
    }
  }
  const by = (id, name) => { const c = EQUIPMENT_CARDS.find((x) => x.id === id); return skillClip(c, c.abilities.find((a) => a.name === name)); };
  assert.equal(by('hunting-rifle', 'Sniper Shots'), 'Shoot_Long');
  assert.equal(by('compact-revolver', 'Hip Fire'), 'Shoot_Pistol');
  assert.equal(by('kitchen-knife', 'Pierce'), 'Melee_Stab');
  assert.equal(by('baseball-bat', 'Bludgeon'), 'Melee_Swing');
  assert.equal(by('molotov-cocktail', 'Immolate'), 'Throw');
  assert.equal(by('medical-kit', 'Dress Wound'), 'Use');
  assert.equal(by('compact-boombox', 'Rally'), 'Cast');
  assert.equal(skillClip({ id: 'x' }, { name: 'Reload Sniper Shots', fx: { reload: true } }), 'Reload');
  assert.equal(abilityClip('Death Gaze'), 'Death_Gaze');
});

test('dead, then revived; busy only while a one-shot plays', async () => {
  const ch = await investigator();
  assert.equal(ch.busy(), false);
  ch.play('Melee_Swing');
  ch.update(0.05);
  assert.equal(ch.busy(), true);
  ch.die();
  for (let t = 0; t < 2; t += 0.05) ch.update(0.05);
  assert.equal(ch.dead, true);
  assert.equal(ch.busy(), false, 'Death holds without keeping the game drawing');
  ch.revive();
  assert.equal(ch.dead, false);
  ch.update(0.05);
  assert.equal(ch.baseName, 'Idle');
  assert.ok(ch.play('Hit') > 0, 'plays again after reviving');
});

test('the flashlight aim turns the arm on top of the clip, without drifting', async () => {
  const ch = await investigator();
  const arm = ch.model.getObjectByName('upperarm_L');
  ch.update(0.016);
  const rest = arm.quaternion.clone();
  ch.aim(0.5, 0);
  ch.update(0.016);
  const turned = arm.quaternion.clone();
  assert.ok(rest.angleTo(turned) > 0.4, 'turned by about the aim');
  ch.update(0.016);
  assert.ok(turned.angleTo(arm.quaternion) < 0.05, 'the same next frame (the mixer resets it first)');
});

// make_test_anims.py: every clip of the placeholder moves (none is left at the rest pose), and Death
// ends lying down.
function trackRange(track) {
  const w = track.getValueSize();
  let most = 0;
  for (let c = 0; c < w; c++) {
    let lo = Infinity, hi = -Infinity;
    for (let i = c; i < track.values.length; i += w) {
      lo = Math.min(lo, track.values[i]);
      hi = Math.max(hi, track.values[i]);
    }
    most = Math.max(most, hi - lo);
  }
  return most;
}

test('every placeholder clip has real motion', async () => {
  const ch = await investigator();
  const names = Object.keys(ch.actions);
  assert.equal(names.length, 15, `15 clips (${names.join(', ')})`);
  for (const name of names) {
    const clip = ch.actions[name].getClip();
    const moving = clip.tracks.filter((t) => trackRange(t) > 0.05).length;
    assert.ok(moving >= 3, `${name}: ${moving} tracks move more than 0.05`);
  }
  const death = ch.actions.Death.getClip().tracks.find((t) => t.name.endsWith('hips.position'));
  assert.ok(death, 'Death keys the hips');
  const y0 = death.values[1], y1 = death.values[death.values.length - 2];   // glTF is Y-up
  assert.ok(y0 - y1 > 0.5, `Death drops the hips (from ${y0.toFixed(2)} m to ${y1.toFixed(2)} m)`);
});

test('the manifest names each character and gives them seats', () => {
  const plan = seatPlan({
    investigators: { mikey: { name: 'Mikey', file: 'investigators/grunge.glb' }, other: 'investigators/other.glb' },
    seats: ['mikey', null, 'nobody'],
  });
  assert.deepEqual(plan.bySeat, ['mikey', null, null]);
  assert.deepEqual(plan.files, { mikey: 'investigators/grunge.glb' }, 'only characters in a seat are loaded');
  assert.equal(plan.names.mikey, 'Mikey');
  // The older one-model form: every seat gets it.
  assert.deepEqual(seatPlan({ investigator: 'investigator.glb' }).bySeat, ['investigator', 'investigator', 'investigator', 'investigator']);
  assert.deepEqual(seatPlan({ investigator: null, monsters: {} }).bySeat, []);
});

test('a seat whose model is missing keeps the code-built figure; the others get theirs', async () => {
  const manifest = { investigators: { mikey: { name: 'Mikey', file: 'investigators/grunge.glb' } }, seats: ['mikey', null] };
  const warn = console.warn; console.warn = () => {};
  const chars = createCharacters({ base: 'http://localhost.invalid/', fetchFn: async () => ({ ok: true, json: async () => manifest }) });
  await chars.load();   // the .glb isn't there: it fails quietly
  console.warn = warn;
  assert.equal(chars.forSeat(0), null);
  assert.equal(chars.seatName(0), 'Mikey');
  const buf = await readFile(FIXTURE);
  await chars.fromBuffer('inv:mikey', buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  assert.ok(chars.forSeat(0), 'P1 is Mikey');
  assert.equal(chars.forSeat(1), null, 'P2 stays code-built');
  assert.equal(chars.forSeat(3), null, 'seats past the list too');
});

test('a model wrapped as { glb: base64 } in a .json file loads like the .glb', async () => {
  const buf = await readFile(FIXTURE);
  const manifest = { investigators: { mikey: { name: 'Mikey', file: 'investigators/grunge.glb.json' } }, seats: ['mikey'] };
  const fetchFn = async (u) => ({ ok: true, json: async () => (u.endsWith('manifest.json') ? manifest : { glb: buf.toString('base64') }) });
  const chars = createCharacters({ base: 'http://x/', fetchFn });
  await chars.load();
  assert.ok(chars.forSeat(0), 'P1 loaded from the wrapped file');
  assert.equal(base64Buffer(buf.toString('base64')).byteLength, buf.length);
});

test('a figure with a colour texture keeps it (tinted by its vertex colours), shared by every copy', async () => {
  const chars = createCharacters();
  const buf = await readFile(FIXTURE);
  await chars.fromBuffer('inv:tex', buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const map = new THREE.DataTexture(new Uint8Array([200, 40, 40, 255]), 1, 1);
  chars.templateOf('inv:tex').scene.traverse((o) => { if (o.isMesh && o.name !== 'shadow') o.material = new THREE.MeshStandardMaterial({ map }); });
  const a = chars.make('inv:tex', { keepStatic: true }), b = chars.make('inv:tex', { keepStatic: true });
  const body = (ch) => { let m = null; ch.model.traverse((o) => { if (o.isMesh && o.name !== 'shadow' && !m) m = o; }); return m; };
  const mat = body(a).material;
  assert.equal(mat.map, map, 'the texture is kept');
  assert.ok(mat.isMeshLambertMaterial, "the game's own lighting model");
  assert.equal(mat.vertexColors, !!body(a).geometry.attributes.color, 'tinted by vertex colours when it has them');
  assert.equal(body(b).material, mat, 'one material for every copy');
});

test('lazy monsters and props: fetched only when wanted', async () => {
  const buf = await readFile(FIXTURE);
  const manifest = { monsters: { wolf: 'monsters/wolf.glb.json' }, props: { box: 'props/box.glb.json' } };
  const asked = [];
  const fetchFn = async (u) => { asked.push(u); return { ok: true, json: async () => (u.endsWith('manifest.json') ? manifest : { glb: buf.toString('base64') }) }; };
  const chars = createCharacters({ base: 'http://x/', fetchFn, lazyMonsters: true });
  await chars.load();
  assert.deepEqual(asked, ['http://x/models/manifest.json'], 'only the manifest at first');
  assert.equal(chars.make('wolf'), null);
  assert.equal(await chars.want('wolf'), true);
  assert.equal(await chars.want('wolf'), true, 'twice: fetched once');
  assert.equal(asked.filter((u) => u.includes('wolf')).length, 1);
  assert.ok(chars.make('wolf', { keepStatic: true }));
  assert.equal(await chars.want('ghost'), false, 'not in the manifest');
  assert.equal(chars.prop('box'), null);
  assert.equal(await chars.want('prop:box'), true);
  assert.ok(chars.prop('box')?.isObject3D);
});

test('a pack acts as one figure, each member its own size and shade', async () => {
  const chars = createCharacters();
  const buf = await readFile(FIXTURE);
  await chars.fromBuffer('hounds', buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const map = new THREE.DataTexture(new Uint8Array([200, 40, 40, 255]), 1, 1);
  chars.templateOf('hounds').scene.traverse((o) => { if (o.isMesh && o.name !== 'shadow') o.material = new THREE.MeshStandardMaterial({ map }); });
  const pack = chars.makePack('hounds', 4);
  assert.ok(pack, 'a pack');
  assert.equal(pack.members.length, 4);
  assert.equal(pack.root.userData.character, pack);
  const mats = new Set(pack.members.map((ch) => { let m = null; ch.model.traverse((o) => { if (o.isMesh && o.name !== 'shadow' && !m) m = o.material; }); return m; }));
  assert.equal(mats.size, 4, 'four shades');
  const sizes = new Set(pack.members.map((ch) => ch.root.scale.x));
  assert.ok(sizes.size > 1, 'not all one size');
  let hits = 0;
  const dur = pack.play('Hit', { onHit: () => hits++ });
  if (dur > 0) {
    assert.ok(pack.busy());
    for (let k = 0; k < 60; k++) pack.update(0.05);
    assert.equal(hits, 1, 'one strike, however many jaws');
  }
  pack.die();
  if (pack.has('Death')) assert.ok(pack.dead);
});

test('every card monster has a model in the manifest, with a clip for each of its abilities', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { MONSTER_CARDS } = await import('../src/game/cards/monsters.js');
  const manifest = JSON.parse(readFileSync(new URL('../public/models/manifest.json', import.meta.url), 'utf8'));
  const clipsOf = (file) => {
    const b = readFileSync(new URL(`../public/models/${file}`, import.meta.url));
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    return new Set((j.animations ?? []).map((a) => a.name));
  };
  for (const card of MONSTER_CARDS) {
    if (card.figure === 'code') continue;   // drawn in code until its Blender model exists (render/monsterModels.js)
    const file = manifest.monsters?.[card.id];
    assert.ok(file, `${card.name} isn't in models/manifest.json`);
    const clips = clipsOf(file);
    for (const n of ['Idle', 'Walk', 'Hit']) assert.ok(clips.has(n), `${card.name}: no ${n}`);
    for (const a of card.abilities ?? []) assert.ok(clips.has(a.name.replace(/\s+/g, '_')), `${card.name}: no clip for ${a.name}`);
  }
  assert.ok(existsSync(new URL(`../public/models/${manifest.props.coffin}`, import.meta.url)), 'the coffin prop');
  assert.ok(clipsOf(manifest.monsters.strigoi).has('Coffin_Rise'));
});

test('investigators: the seated ones load up front, the rest only when wanted', async () => {
  const buf = await readFile(FIXTURE);
  const manifest = { investigators: { a: { name: 'A', file: 'investigators/a.glb.json' }, b: { name: 'B', file: 'investigators/b.glb.json' } }, seats: ['a'] };
  const asked = [];
  const fetchFn = async (u) => { asked.push(u); return { ok: true, json: async () => (u.endsWith('manifest.json') ? manifest : { glb: buf.toString('base64') }) }; };
  const chars = createCharacters({ base: 'http://x/', fetchFn, lazyMonsters: true });
  await chars.load();
  assert.ok(asked.some((u) => u.includes('investigators/a')), 'the seated one');
  assert.ok(!asked.some((u) => u.includes('investigators/b')), 'not the others');
  assert.equal(await chars.want('inv:b'), true);
  assert.ok(asked.some((u) => u.includes('investigators/b')));
});

// The cutscene clips (docs/BLENDER_ASSETS.md P1-B), on Mikey as he ships.
// (Its texture taken out: Node has no images to decode it into.)
function untextured(glb) {
  const len = glb.readUInt32LE(12), j = JSON.parse(glb.subarray(20, 20 + len).toString());
  delete j.textures; delete j.images; delete j.samplers;
  for (const mat of j.materials ?? []) { if (mat.pbrMetallicRoughness) delete mat.pbrMetallicRoughness.baseColorTexture; delete mat.emissiveTexture; delete mat.normalTexture; }
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (j[k]) j[k] = j[k].filter((e) => !/texture/i.test(e));
  let text = Buffer.from(JSON.stringify(j));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const rest = glb.subarray(20 + len), head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + text.length + rest.length, 8);
  head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([head, text, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}
async function mikey() {
  const chars = createCharacters();
  await chars.fromBuffer('inv:mikey', untextured(await readFile(new URL('../public/models/investigators/grunge.glb', import.meta.url))));
  return chars.make('inv:mikey');
}
const weight = (ch, name) => ch.actions[name].getEffectiveWeight();

test('a held loop: in place of Idle and Walk, up from Death, timed by its stride; null lets go', async () => {
  const ch = await mikey();
  assert.ok(ch.clipStrides.Drag_Pull > 0 && ch.clipStrides.Stumble_Walk > 0, 'the rig carries stride_drag and stride_stumble');
  assert.equal(ch.loop('No_Such_Clip'), false, 'a clip it lacks changes nothing');
  assert.equal(ch.loopName, null);
  ch.die();
  for (let t = 0; t < 2; t += 0.05) ch.update(0.05);
  assert.equal(ch.dead, true);
  assert.equal(ch.loop('Dragged'), true);
  assert.equal(ch.dead, false, 'out of Death into Dragged');
  for (let t = 0; t < 0.5; t += 0.05) ch.update(0.05);
  assert.equal(ch.baseName, 'Dragged');
  assert.ok(weight(ch, 'Dragged') > 0.99 && weight(ch, 'Death') < 0.01, 'blended over from Death');
  ch.revive();
  assert.equal(ch.loopName, null, 'rise lets go of it');
  ch.update(0.05);
  assert.equal(ch.baseName, 'Idle');
  // Drag_Pull walks: played to the ground speed by its own stride.
  ch.loop('Drag_Pull');
  ch.update(0.05, { moving: true, speed: 1.1 });
  const a = ch.actions.Drag_Pull;
  assert.ok(Math.abs(a.timeScale - strideTimeScale(1.1, ch.clipStrides.Drag_Pull, a.getClip().duration)) < 1e-9);
  ch.loop('Lie_Rest', { speed: 3 });
  ch.update(0.05);
  assert.equal(ch.actions.Lie_Rest.timeScale, 3, 'standing still: at the asked speed');
  ch.loop(null);
  ch.update(0.05, { moving: true, speed: 1.2 });
  assert.equal(ch.baseName, 'Walk');
});

test('a held one-shot stays on its last frame until the next clip, or moving off', async () => {
  const ch = await mikey();
  const dur = ch.play('Kneel_Check', { hold: true });
  assert.ok(dur > 1);
  for (let t = 0; t < dur + 1; t += 0.05) ch.update(0.05);
  assert.equal(ch.clipNow(), 'Kneel_Check', 'still kneeling');
  assert.equal(ch.dead, false);
  assert.ok(ch.play('Kneel_Rise') > 0);
  for (let t = 0; t < 1.5; t += 0.05) ch.update(0.05);
  assert.equal(ch.clipNow(), 'Idle', 'up again');
  ch.play('Flashlight_Raise', { hold: true });
  for (let t = 0; t < 2; t += 0.05) ch.update(0.05);
  assert.equal(ch.clipNow(), 'Flashlight_Raise');
  ch.update(0.05, { moving: true, speed: 1.4 });
  assert.equal(ch.clipNow(), 'Walk', 'walking off lets go');
  // Press_Button falls back to Use on a model without it.
  assert.equal(resolveClip('Press_Button', (n) => n === 'Use'), 'Use');
});

test('hand props: the revolver shows only while a pistol clip plays; the flashlight always', async () => {
  const { giveHandProps } = await import('../src/render/handProps.js');
  const ch = await mikey();
  const props = { revolver: new THREE.Group(), flashlight: new THREE.Group() };
  const got = await giveHandProps((id) => props[id], ch);
  assert.deepEqual(Object.keys(got).sort(), ['flashlight', 'revolver']);
  assert.equal(props.revolver.parent, ch.socket('socket_hand_R'));
  assert.equal(props.flashlight.parent, ch.socket('socket_hand_L'));
  ch.update(0.05);
  assert.equal(props.revolver.visible, false);
  assert.equal(props.flashlight.visible, true);
  ch.loop('Aim_Pistol');
  ch.update(0.05);
  assert.equal(props.revolver.visible, true, 'aiming');
  ch.play('Shoot_Pistol');
  ch.update(0.05);
  assert.equal(props.revolver.visible, true, 'firing');
  ch.loop(null);
  for (let t = 0; t < 2; t += 0.05) ch.update(0.05);
  assert.equal(props.revolver.visible, false, 'put away');
  assert.deepEqual(await giveHandProps(() => null, ch, ['revolver']), {}, 'a prop that is not there: empty hand');
});
