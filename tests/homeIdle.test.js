import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIdle, pathTo, benches, bunks } from '../src/game/home/idle.js';
import { walkableAt, isInside, stepOpen, factoryMap } from '../src/game/home/factory.js';
import { newHome } from '../src/game/home/base.js';

function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const adj = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

test('idle plans walk only over open floor inside the walls, one square at a time', () => {
  const r = rng(7);
  const home = newHome();
  const acts = new Set();
  for (const who of ['rest', 'staff', 'watch']) {
    let at = who === 'watch' ? [7, 1] : [4, 16];
    for (let i = 0; i < 300; i++) {
      const plan = nextIdle(r, at, { who, home, post: who === 'watch' ? [7, 1] : null, blocked: new Set(['5,16']) });
      acts.add(`${who}:${plan.act}`);
      let p = at;
      for (const s of plan.steps) {
        if (!s.walk) { assert.ok(['idle', 'think', 'tinker', 'sleep'].includes(s.pose)); assert.ok(s.secs > 0); continue; }
        for (const c of s.walk) {
          assert.ok(adj(p, c), `${who} ${plan.act}: ${p} -> ${c}`);
          assert.ok(stepOpen(p, c), `${who} ${plan.act}: through a wall ${p} -> ${c}`);
          assert.ok(walkableAt(...c) && isInside(...c));
          p = c;
        }
      }
      assert.deepEqual(p, plan.to);
      if (who === 'rest' && plan.act !== 'pace') assert.notDeepEqual(plan.to, [5, 16]);   // passes others, doesn't stop on them
      if (who === 'staff') assert.deepEqual(plan.to, at);
      at = plan.to;
    }
  }
  for (const a of ['rest:tour', 'rest:wander', 'rest:pace', 'rest:think', 'rest:tinker', 'rest:sleep', 'staff:tinker', 'watch:pace'])
    assert.ok(acts.has(a), `never chose ${a}`);
});

test('tinkering happens at working stations, sleeping by the Dormitory', () => {
  const home = newHome();
  const b = benches(home).map(String);
  assert.ok(b.length > 0);
  const r = rng(3);
  for (let i = 0; i < 200; i++) {
    const plan = nextIdle(r, [7, 13], { home });
    if (plan.act === 'tinker') assert.ok(b.includes(String(plan.to)));
    if (plan.act === 'sleep') assert.ok(bunks().map(String).includes(String(plan.to)));
  }
});

test('pathTo finds a way round the bays', () => {
  const p = pathTo([2, 4], [12, 16]);
  assert.ok(p && p.length >= 22);
  assert.equal(pathTo([2, 4], [3, 2]), null);   // a building
});

test('the stations are rooms: walled from each other, a door onto the aisle', () => {
  assert.equal(stepOpen([1, 5], [2, 5]), false);   // a bay's side wall
  assert.equal(stepOpen([4, 4], [5, 4]), true);    // the Mechanic Shop's floor strip: its door
  assert.equal(pathTo([4, 4], [6, 4]).length, 2);  // through two doors into the next room
  const m = factoryMap();
  assert.ok(m.edges.filter((e) => e.type === 'door').length >= 30);
});

test('people spread over the factory: tours and walks reach every part of the floor', () => {
  const r = rng(11);
  const home = newHome();
  const seen = new Set();
  let at = [4, 16];
  for (let i = 0; i < 400; i++) {
    const plan = nextIdle(r, at, { home });
    for (const s of plan.steps) for (const c of s.walk ?? []) seen.add(`${Math.floor(c[0] / 5)},${Math.floor(c[1] / 6)}`);
    at = plan.to;
  }
  assert.equal(seen.size, 9, [...seen].join(' '));   // every third of the floor, across and down
});

test('factory light: very dark at first, patchy as it grows, all lit at the top', async () => {
  const { factoryLight, factoryProgress } = await import('../src/game/home/factory.js');
  const { STATIONS } = await import('../src/game/home/costs.js');
  const home = newHome();
  const share = () => {
    const L = factoryLight(home);
    let lit = 0, n = 0;
    for (let y = 1; y <= 17; y++) for (let x = 1; x <= 13; x++) if (walkableAt(x, y)) { n++; if (L.lit(x, y)) lit++; }
    return lit / n;
  };
  assert.ok(share() < 0.1, `start ${share()}`);
  for (const id in home.stations) home.stations[id].level = Math.ceil(STATIONS[id].max / 2);
  const mid = share();
  assert.ok(mid > 0.1 && mid < 0.6, `mid ${mid}`);
  for (const id in home.stations) home.stations[id].level = STATIONS[id].max;
  assert.equal(factoryProgress(home), 1);
  assert.equal(share(), 1);
});
