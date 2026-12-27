// The online server as it runs on Cloudflare, tried on this machine: starts server/worker.js in Cloudflare's own
// runtime (wrangler dev), then plays through it. `npm run online:check` (about a minute; not part of `npm test`).
//  - whole nights, two players with two investigators each, everyone seeing the same game;
//  - the server killed mid-game and started again: the players come back by themselves and finish the night;
//  - a nap (nobody acts for a while), then on as before;
//  - a bot's seat plays by itself; unknown codes, second tabs and other websites are turned away.
import { spawn } from 'child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import assert from 'node:assert/strict';
import { WebSocket as WS } from 'ws';
import { gridFromMap } from '../src/core/mapFormat.js';
import { mapWithLayout } from '../src/core/markerLayout.js';
import { createBoard } from '../src/game/board.js';
import { makeBot } from '../src/game/bot.js';
import { CHARACTER_BY_ID } from '../src/game/cards/characters.js';
import { sacrificeSeat } from '../src/game/rules.js';
import { createBucket, MESSAGES, HELLO_MS } from '../server/limits.js';
import { connectOnline } from '../src/net/remoteSession.js';

const root = new URL('..', import.meta.url).pathname;
const MAP = JSON.parse(readFileSync(join(root, 'src/maps/hawthorn-bend.json')));
const dir = mkdtempSync(join(tmpdir(), 'online-check-'));
mkdirSync(join(dir, 'site')); writeFileSync(join(dir, 'site/index.html'), '<!doctype html><title>site</title>');
const PORT = 8700 + Math.floor(Math.random() * 90);
const url = `ws://127.0.0.1:${PORT}/play`;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (fn, what, ms = 20000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error(`timed out: ${what}`); await sleep(5); } };
let wrangler = null, out = '';
async function up() {
  wrangler = spawn(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', PORT, '--ip', '127.0.0.1', '--inspector-port', '0', '--persist-to', join(dir, 'state'), '--assets', join(dir, 'site'), '--show-interactive-dev-session=false'],
    { cwd: root, detached: true, env: { ...process.env, CI: '1' } });
  for (const s of [wrangler.stdout, wrangler.stderr]) s.on('data', (d) => { out += d; });
  for (let k = 0; ; k++) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) return; } catch { /* not yet */ }
    if (k > 150) throw new Error('the server did not start');
    await sleep(200);
  }
}
async function down() {
  const gone = new Promise((r) => { wrangler.on('exit', r); });
  try { process.kill(-wrangler.pid, 'SIGKILL'); } catch { /* already gone */ }   // no goodbyes: a crash
  await gone;
}
const all = [];
function player(name, id, joinAs) {
  const p = { name, log: [], errors: [], results: null, pace: createBucket({ burst: MESSAGES.burst - 15, perSecond: MESSAGES.perSecond - 1 }) };
  p.s = connectOnline({ url, name, id, join: joinAs, onDrop: () => p.log.push('drop'), onBack: () => p.log.push('back'), onClose: (w) => p.log.push(w), onError: (e) => p.errors.push(e), onEnd: (r) => { p.results = r; } });
  all.push(p);
  return p;
}
const ch = (id) => JSON.parse(JSON.stringify(CHARACTER_BY_ID[id]));
// Two players, two investigators each.
async function night(tag, stars = 1) {
  const a = player('Ada', `check-ada-${tag}`, { create: true });
  await until(() => a.s.room, 'a room');
  const b = player('Bo', `check-bo-${tag}`, { code: a.s.code });
  await until(() => b.s.room?.clients.length === 2, 'Bo joins');
  a.s.settings({ stars });
  a.s.takeSeat(0, ch('mikey')); b.s.takeSeat(1, ch('dylan')); a.s.takeSeat(2, ch('monica')); b.s.takeSeat(3, ch('susan'));
  await until(() => a.s.room.seats.every(Boolean), 'the seats');
  a.s.start();
  await until(() => a.s.state && b.s.state && a.s.room.layout != null, 'the start');
  const brain = makeBot(createBoard(gridFromMap(mapWithLayout(MAP, a.s.room.layout)).grid), { expert: true });
  return { a, b, brain, acts: 0 };
}
// Each player plays their own seats, from what the server sends them.
async function play(n, acts = Infinity) {
  const both = [n.a, n.b];
  for (let k = 0; k < acts && !both.every((p) => p.results); k++) {
    await until(() => both.every((p) => p.results) || (!n.a.s.dropped && !n.b.s.dropped && JSON.stringify(n.a.s.state) === JSON.stringify(n.b.s.state)), 'both see the same');
    if (both.every((p) => p.results)) break;
    const st = n.a.s.state;
    if (st.phase === 'over') { await until(() => both.every((p) => p.results), 'the results'); break; }
    const p = both[sacrificeSeat(st) % 2];
    const tryIt = async (action) => {
      while (!p.pace.take()) await sleep(20);   // (as fast as the server lets one player go)
      const errs = p.errors.length, mine = p.s.state;
      p.s.dispatch(action);
      await until(() => p.s.state !== mine || p.errors.length > errs, `an answer to ${action.type}`);
      return p.s.state !== mine;
    };
    if (!(await tryIt(n.brain.act(st) ?? { type: 'end' }))) await tryIt({ type: 'end' });
    n.acts++;
  }
}
const say = (s) => console.log(`${((Date.now() - T0) / 1000).toFixed(1).padStart(6)} s  ${s}`);
const difference = (x, y, at = '') => {
  if (x === y) return null;
  if (typeof x !== 'object' || typeof y !== 'object' || !x || !y) return `${at}: ${JSON.stringify(x)} / ${JSON.stringify(y)}`.slice(0, 300);
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = difference(x[k], y[k], `${at}.${k}`); if (d) return d; }
  return null;
};
const T0 = Date.now();
let failed = false;
try {
  await up();
  say('the server is up');
  assert.match(await (await fetch(`http://127.0.0.1:${PORT}/`)).text(), /site/);
  const stranger = new WS(`${url}?new=1`, { origin: 'https://example.com' });
  assert.match(await new Promise((r) => { stranger.on('error', (e) => r(e.message)); stranger.on('open', () => r('let in')); }), /403/);
  const lost = player('Lost', 'check-lost-0001', { code: 'ZZZZZ' });
  await until(() => lost.log.includes('lost'), 'turned away');
  assert.deepEqual(lost.errors, ['no game with that code']);
  say('serves the site; other websites and unknown codes are turned away');

  // Three nights at once: two straight through, one with the server killed in the middle.
  const nights = await Promise.all([night('n1', 1), night('n2', 6), night('n3', 2)]);
  await Promise.all(nights.map((n) => play(n, 60)));
  const before = nights.map((n) => JSON.stringify(n.a.s.state));
  await down();
  await until(() => nights.every((n) => n.a.s.dropped && n.b.s.dropped), 'everyone notices');
  await up();
  await until(() => nights.every((n) => !n.a.s.dropped && !n.b.s.dropped), 'everyone is back');
  await sleep(200);
  nights.forEach((n, k) => { const d = difference(JSON.parse(before[k]), n.a.s.state); assert.equal(d, null, `the same game after the crash: differs at ${d}`); });
  say('killed and restarted mid-game: everyone came back by themselves, to the same games');
  // During the nap: a connection that never says who it is is closed, and error reports are taken.
  const mute = new WS(`${url}?code=${nights[0].a.s.code}`);
  const muted = new Promise((r) => { mute.on('close', () => r(true)); });
  const report = (init) => fetch(`http://127.0.0.1:${PORT}/report`, init).then((r) => r.status);
  assert.equal(await report({ method: 'POST', body: JSON.stringify({ message: 'check: a made-up error', stack: 'at check', code: 'ABCDE' }) }), 204);
  assert.equal(await report({ method: 'POST', body: '{"no":1}' }), 400);
  assert.equal(await report({ method: 'POST', body: JSON.stringify({ message: 'x'.repeat(9000) }) }), 413);
  assert.equal(await report({ method: 'POST', body: '{"message":"x"}', headers: { origin: 'https://example.com' } }), 403);
  assert.equal(await report({}), 405);
  const nap = sleep(HELLO_MS + 13000);
  // A bot's seat, and a second tab.
  const c = player('Cy', 'check-cy-00001', { create: true });
  await until(() => c.s.room, 'a room');
  c.s.settings({ players: 2 }); c.s.takeSeat(0, ch('mikey')); c.s.botSeat(1, ch('dylan')); c.s.start();
  await until(() => c.s.state?.scouting, 'the start');
  c.s.dispatch({ type: 'scout', card: 0 });
  await until(() => c.s.state.phase !== 'scouting', "the bot's pick");
  const c2 = player('Cy', 'check-cy-00001', { code: c.s.code });
  await until(() => c.log.includes('replaced') && c2.s.state, 'the second tab takes over');
  say('a bot plays its seat; a second tab takes over from the first');

  // One connection flooding its room is cut off, and the others there play on.
  const f = player('Flo', 'check-flo-0001', { create: true });
  await until(() => f.s.room, 'a room');
  const g = player('Gus', 'check-gus-0001', { code: f.s.code });
  await until(() => g.s.room, 'Gus joins');
  for (let k = 0; k < 500; k++) g.s.settings({ stars: 1 });
  await until(() => g.log.includes('lost'), 'the flood is cut off');
  assert.ok(g.errors.includes('too many messages'));
  f.s.settings({ stars: 3 });
  await until(() => f.s.room.settings.stars === 3, 'the host carries on');
  // One network can't keep making rooms.
  const many = Array.from({ length: 12 }, (_, k) => player('Max', `check-max-${1000 + k}`, { create: true }));
  await until(() => many.every((p) => p.s.room || p.log.includes('lost')), 'the rooms');
  const refused = many.filter((p) => p.errors.some((e) => /too many new games/.test(e))).length;
  assert.ok(refused >= 4, `refused ${refused}`);
  say(`a flood is cut off, its room plays on; of 12 rooms at once, ${refused} were refused`);
  await nap;
  assert.equal(await Promise.race([muted, sleep(100)]), true, 'the silent connection was closed');
  assert.match(out, /check: a made-up error/);
  say('error reports reach the log; a silent connection was closed; then a nap');
  await Promise.all(nights.map((n) => play(n)));
  for (const n of nights) {
    assert.deepEqual(n.a.results, n.b.results);
    assert.deepEqual(n.a.results.players.map((p) => p.dropped), [false, false, false, false]);
    say(`a night to the end: ${n.acts} actions, ${n.a.results.monster} (${n.a.results.stars}★), ${n.a.results.won ? 'won' : 'lost'}`);
  }
  assert.equal(nights[1].a.results.stars, 6);

  assert.doesNotMatch(out, /threw|Uncaught/);
  console.log('All good.');
} catch (err) { failed = true; console.error(err, '\n--- the server said ---\n', out.slice(-3000)); } finally {
  for (const p of all) p.s.close();
  await down();
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
