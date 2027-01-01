// No player's aid is in a scene (docs/EVENT_SCENES.md): what is drawn to help the player goes where a scene hides it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const src = (p) => readFile(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('the marks under the doors are on their own, and nothing coloured for the player is in the door frames', async () => {
  const board = await src('render/board.js');
  const marked = board.split('\n').filter((l) => /DOOR_(OPEN|LOCKED)_MARK/.test(l) && /\b(aid|mark)\(/.test(l));
  for (const l of marked) assert.doesNotMatch(l, /\bmark\(/, l.trim());
  assert.match(board, /doorMarks\.visible = on/);
  assert.match(board, /props\.showAids\(on\)/);
  assert.match(await src('app/loop.js'), /showAids\(!play\?\.cinematic\?\.\(\) && !document\.body\.matches\('\.cutscene-on, \.intro'\)\);\s*renderer\.render\(scene, camera\)/);
});

test("the play view's rings, names, health, routes and trails are in `aids`, which a scene hides", async () => {
  const play = await src('play/play.js');
  assert.match(play, /const on = !cinematic\(\); aids\.visible = on/);
  for (const what of ['halo', 'tag', 'f.badge', 'pickMesh', 'reachMesh', 'mv.decoy.tag']) {
    assert.doesNotMatch(play, new RegExp(`\\bgroup\\.add\\([^)]*\\b${what.replaceAll('.', '\\.')}[,)]`), what);
  }
  for (const maker of ['createSwarmGuide', 'createMonsterRoute']) assert.match(play, new RegExp(`${maker}\\(\\{ group: aids,`));
});

test('the page hides its buttons in a scene, the map button too', async () => {
  const css = await src('style.css');
  for (const c of ['combat-cam', 'cutscene-on']) for (const id of ['#mapBtn', '#mapPanel', '.bot-banner']) assert.ok(css.includes(`body.${c} ${id}`), `${c} ${id}`);
});
