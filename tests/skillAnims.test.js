// The skill clips (docs/SKILL_ANIMATIONS.md): every skill and action has one, with a fallback to the clips every
// figure has; every card's prop is decided; the shared clip library binds to an investigator; the review reel plays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCharacters, resolveClip, fitClips, LIBRARY } from '../src/render/characters.js';
import { skillClip, listedSkill, SKILL_CLIPS, ACTION_CLIP, TWO_HANDED, exampleCard, MOVE_CLIP, SYNERGY_CLIP, moveClips } from '../src/play/skillAnims.js';
import { HAND_PROP_OF, handPropOf, heldPropOf, KIT_FAMILIES, SIGNATURE_PARTS, SIGNATURE, propBuilt } from '../src/render/handProps.js';
import { skillReel, REVIEW_CLIPS } from '../src/play/skillReel.js';
import { sceneProblems } from '../src/app/cutsceneSteps.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';

const BASIC = ['Idle', 'Walk', 'Run', 'Attack_Close', 'Attack_Ranged', 'Melee_Swing', 'Melee_Stab', 'Shoot_Pistol',
  'Shoot_Long', 'Reload', 'Throw', 'Cast', 'Use', 'Kneel_Check', 'Press_Button'];

test('every skill on every card is in the table (or plays nothing: always-on)', () => {
  for (const card of EQUIPMENT_CARDS) {
    for (const a of card.abilities) {
      const clip = skillClip(card, a);
      if (a.fx?.passive || a.fx?.sacrifice) { assert.equal(clip, null, `${card.id}:${a.name}`); continue; }
      assert.ok(listedSkill(`${card.id}:${a.name}`), `${card.id}:${a.name} is in CLIP_OF`);
      assert.ok(SKILL_CLIPS.includes(clip), `${card.id}:${a.name}: ${clip}`);
    }
  }
});

test('every new clip falls back to one every figure already has', () => {
  const has = (n) => BASIC.includes(n);
  for (const clip of [...SKILL_CLIPS, ...Object.values(ACTION_CLIP), ...Object.values(MOVE_CLIP), ...Object.values(SYNERGY_CLIP)]) {
    assert.ok(BASIC.includes(resolveClip(clip, has)), clip);
  }
  for (const clip of TWO_HANDED) assert.ok(REVIEW_CLIPS.includes(clip), `${clip} is a clip`);
});

test('every card says what is in the hand (or that nothing is)', () => {
  for (const card of EQUIPMENT_CARDS) assert.ok(Object.hasOwn(HAND_PROP_OF, card.id), card.id);
  assert.deepEqual(handPropOf('medical-kit'), { family: 'medkit', hand: 'L', tint: null, model: 'hand-kit' });
  assert.equal(handPropOf('baseball-bat').family, 'bat');
  assert.equal(handPropOf('bonfire'), null);
  assert.equal(exampleCard('Swing_2H'), 'baseball-bat');
});

test('the review reel is a scene that can play', () => {
  assert.deepEqual(sceneProblems(skillReel('mikey'), { vars: { fall: [0, 0, 0] } }), []);
});

const FIXTURE = new URL('./fixtures/placeholder-investigator.glb', import.meta.url);
async function withLibrary() {
  const chars = createCharacters();
  const buf = await readFile(FIXTURE);
  const ab = () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  await chars.fromBuffer('inv:a', ab());
  await chars.fromBuffer(LIBRARY, ab());
  const lib = chars.templateOf(LIBRARY);
  // The library: a new clip (Swing_2H, a copy of Melee_Swing) and its own Use.
  const swing = lib.animations.find((c) => c.name === 'Melee_Swing').clone();
  swing.name = 'Swing_2H';
  const use = lib.animations.find((c) => c.name === 'Use').clone();
  lib.animations = [swing, use];
  lib.scene.getObjectByName('rig').userData.events = JSON.stringify({ Swing_2H: { hit: 0.33, release: 0.2 } });
  return chars;
}

test('the shared clip library plays on an investigator, in place of its own clip of the same name', async () => {
  const chars = await withLibrary();
  const ch = chars.make('inv:a', { keepStatic: true });
  assert.ok(ch.has('Swing_2H'), 'a library clip');
  assert.equal(ch.events.Swing_2H.hit, 0.33, 'with its events');
  assert.equal(ch.events.Swing_2H.release, 0.2);
  const lib = chars.templateOf(LIBRARY);
  assert.equal(ch.actions.Use.getClip().tracks.length, lib.animations[1].tracks.length, "the library's Use");
  assert.ok(ch.play('Swing_2H') > 0);
});

test("the library's hip moves are fitted to each figure's height", async () => {
  const chars = await withLibrary();
  const lib = chars.templateOf(LIBRARY);
  const scene = chars.templateOf('inv:a').scene.clone();
  const hips = scene.getObjectByName('hips');
  const from = lib.scene.getObjectByName('hips').position.clone();
  hips.position.multiplyScalar(0.9);           // a figure 10% shorter
  const tr = (clips) => clips.find((c) => c.name === 'Swing_2H').tracks.find((t) => t.name === 'hips.position');
  const before = tr(lib.animations), after = tr(fitClips(lib, scene));
  if (!before) return;                         // (a library whose hips never move: nothing to fit)
  for (let i = 0; i < before.values.length; i += 3) {
    assert.ok(Math.abs(after.values[i + 1] - (hips.position.y + (before.values[i + 1] - from.y) * 0.9)) < 1e-6);
  }
});

async function rootNames(file) {
  const buf = await readFile(new URL(`../public/models/props/${file}`, import.meta.url));
  const len = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  return gltf.scenes[gltf.scene ?? 0].nodes.map((i) => gltf.nodes[i].name);
}

test('the hand kit holds exactly the families listed as built', async () => {
  assert.deepEqual((await rootNames('hand-kit.glb')).sort(), [...KIT_FAMILIES].sort());
});

test('the signature props hold exactly the parts listed, and every legendary has one', async () => {
  assert.deepEqual((await rootNames('signature-props.glb')).sort(), [...SIGNATURE_PARTS].sort());
  for (const c of EQUIPMENT_CARDS.filter((c) => c.rarity === 'legendary')) {
    const p = handPropOf(c.id);
    assert.equal(p?.model, SIGNATURE, c.id);
    assert.ok(propBuilt(p), c.id);
  }
  assert.deepEqual(handPropOf('hunting-bow'), { family: 'bow', hand: 'L', tint: null, model: SIGNATURE });
});

test('every card that names a prop names a built one', () => {
  for (const id of Object.keys(HAND_PROP_OF)) {
    const p = handPropOf(id);
    if (p) assert.ok(propBuilt(p), `${id}: ${p.model}/${p.family}`);
  }
});

test('the review reel shows a modelled prop where a card for the clip has one', () => {
  const built = (id) => propBuilt(handPropOf(id));
  for (const clip of SKILL_CLIPS) {        // wherever some card for the clip has a built prop, the reel shows one
    const ids = [...new Set(EQUIPMENT_CARDS.filter((c) => c.abilities.some((a) => skillClip(c, a) === clip)).map((c) => c.id))];
    if (ids.some(built)) assert.ok(built(exampleCard(clip, built)), clip);
  }
  assert.ok(built(exampleCard('Reload', built)), 'Reload');
});

test('a clip can set the hand: the grimoire open in the left hand to read aloud, in the right to cast', () => {
  assert.equal(heldPropOf('grimoire', 'Read_Aloud').hand, 'L');
  assert.equal(heldPropOf('grimoire', 'Cast_Bolt').hand, 'R');
  assert.equal(heldPropOf('cut-spike', 'Hammer_Nail').hand, 'L');
  assert.equal(heldPropOf('nothing-such', 'Read_Aloud'), null);
});

test('the review reel takes a named card: Clip@card', () => {
  const scene = skillReel('mikey', ['Present@saints-relic']);
  assert.ok(scene.steps.some((s) => s.grip && s.R === 'kit:relic'));
  assert.ok(scene.steps.some((s) => s.together?.some((t) => t.anim && t.clip === 'Present')));
});

test('board actions play their clip on the actor, and a hand-over on the teammate too', () => {
  assert.deepEqual(moveClips({ type: 'bow', seat: 2 }), [{ seat: 2, clip: 'Bow' }]);
  assert.deepEqual(moveClips({ type: 'give', seat: 0, to: 3, item: 1 }), [{ seat: 0, clip: 'Hand_Over' }, { seat: 3, clip: 'Hand_Over' }]);
  assert.deepEqual(moveClips({ type: 'sacrifice', seat: 1, yes: false }), []);
  assert.deepEqual(moveClips({ type: 'move', seat: 1 }), []);
  assert.deepEqual(moveClips({ type: 'force' }), []);              // no seat: nobody to animate
});

test('every action type with a clip is one the rules know, every synergy with a clip exists', async () => {
  const rules = await readFile(new URL('../src/game/rules.js', import.meta.url), 'utf8');
  for (const t of Object.keys(MOVE_CLIP)) assert.match(rules, new RegExp(`case '${t}'`), t);
  const { ACTIVE_SYNERGIES } = await import('../src/game/synergies.js');
  for (const id of Object.keys(SYNERGY_CLIP)) assert.ok(ACTIVE_SYNERGIES.includes(id), id);
});

test('a hand prop grows into the hand and shrinks away at the ends of its clip', async () => {
  const { propGrow } = await import('../src/render/handProps.js');
  assert.equal(propGrow(0, 1), 0);
  assert.equal(propGrow(1, 1), 0);
  assert.equal(propGrow(0.5, 1), 1);
  assert.ok(propGrow(0.1, 1) > 0 && propGrow(0.1, 1) < 1);
  assert.ok(propGrow(0.2, 1) === 1 && propGrow(0.8, 1) === 1);
});

test('lanterns hang from the hand: raised plumb and lobbed underhand, never swung overhand', () => {
  for (const id of ['kerosene-lantern', 'bronze-skull-lantern', 'glowing-salt-lamp']) {
    const card = EQUIPMENT_CARDS.find((c) => c.id === id);
    for (const a of card.abilities) assert.ok(!['Throw', 'Hold_Up'].includes(skillClip(card, a)), `${id}: ${a.name}`);
  }
  const lamp = EQUIPMENT_CARDS.find((c) => c.id === 'kerosene-lantern');
  assert.equal(skillClip(lamp, lamp.abilities.find((a) => a.name === 'Smash Lantern')), 'Lob');
});
