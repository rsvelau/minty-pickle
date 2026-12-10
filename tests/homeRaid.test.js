// The Home Base board (game/home/factory.js) and the Incursion fought on it (game/home/raid.js; designer, 2026-12-09).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMap } from '../src/core/mapFormat.js';
import { factoryMap, PLOTS, stationAt, walkableAt, GATES, ARMORY_FRONT, posts, STATION_SUB, isInside } from '../src/game/home/factory.js';
import { STATION_IDS } from '../src/game/home/costs.js';
import { newRaid, options, command, endTurn, autoRaid, autoDefend, waiting, adjacent, movesOf } from '../src/game/home/raid.js';
import { newProfile, readProfile, finishGame, beginGame, startRaid, endRaid } from '../src/game/profile.js';
import { startIncursion, runIncursion, fortifications, resolveWaitingRaid } from '../src/game/home/incursion.js';
import { assign, seeded } from '../src/game/home/base.js';
import { addCard } from '../src/game/home/gear.js';

test('the factory board: a valid map, every station on its plot with floor in front, walls and four gates', () => {
  const file = factoryMap();
  const { data } = readMap(file);
  assert.equal(data.cols * data.rows, data.cells.length);
  for (const id of STATION_IDS) {
    const { building: b, floor: f } = PLOTS[id];
    for (let dx = 0; dx < b.w; dx++) {
      for (let dy = 0; dy < b.h; dy++) {
        const c = file.cells[(b.y + dy) * file.cols + b.x + dx];
        assert.equal(c.sub, STATION_SUB[id], `${id} at ${b.x + dx},${b.y + dy}`);
        assert.equal(c.walkable, false);
        assert.equal(stationAt(b.x + dx, b.y + dy), id);
      }
      assert.ok(walkableAt(f.x + dx, f.y), `${id} floor`);
      assert.equal(stationAt(f.x + dx, f.y), id);
    }
  }
  const doors = file.edges.filter((e) => e.type === 'door');
  const outer = doors.filter((e) => (e.edge === 'h' && (e.y === 1 || e.y === 18)) || (e.edge === 'v' && (e.x === 1 || e.x === 14)));
  assert.equal(outer.length, GATES.length);   // (the rest: the stations' room doors)
  assert.ok(file.edges.filter((e) => e.type === 'wall').length > 50);
  // Every station's floor reaches every gate (the board is one open floor).
  const seen = new Set(['7,17']), q = [[7, 17]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (!walkableAt(nx, ny) || !isInside(nx, ny) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`); q.push([nx, ny]);
    }
  }
  for (const id of STATION_IDS) assert.ok(seen.has(`${PLOTS[id].floor.x},${PLOTS[id].floor.y}`), id);
  for (const g of GATES) assert.ok(seen.has(`${g.in[0]},${g.in[1]}`), g.id);
});

test('posts: staff at their station, the Watch at the gates, the rest by the Dormitory, no two on one square', () => {
  const at = posts([{ id: 'a', where: 'station:library' }, { id: 'b', where: 'watch' }, { id: 'c', where: 'rest' }, { id: 'd', where: 'rest' }, { id: 'e', where: 'watch' }]);
  assert.equal(stationAt(...at.get('a')), 'library');
  assert.ok(GATES.some((g) => Math.abs(g.in[0] - at.get('b')[0]) + Math.abs(g.in[1] - at.get('b')[1]) <= 1));
  assert.equal(stationAt(...at.get('c')), 'dorm');
  assert.equal(new Set([...at.values()].map(String)).size, 5);
});

function base(n = 4, grade = 'B') {
  const p = newProfile('R');
  p.obols = 100;
  p.home.day = 5;
  for (const c of p.roster.characters.slice(0, n)) c.stats = { fighting: grade, marksmanship: grade, speed: grade, arcane: 'C', alchemy: 'C', engineering: 'C', sleuthing: 'C', faith: 'C' };
  p.roster.characters = p.roster.characters.slice(0, n);
  addCard(p.home, { cardId: 'pipe-wrench', quality: 0, state: 'known' });
  addCard(p.home, { cardId: 'baseball-bat', quality: 0, state: 'known' });
  return p;
}

test('a raid: defenders move and hit by command, raiders batter the gates, the same seed plays the same', () => {
  const p = base();
  assign(p, p.roster.characters[0].id, 'watch');
  const raid = startIncursion(p, { raiders: ['goblin', 'goblin'], stars: 1, seed: 9 });
  const defs = raid.units.filter((u) => u.side === 'def');
  assert.equal(defs.length, 4);
  assert.ok(defs[0].armed, 'the Watch starts armed');
  assert.ok(!defs[1].armed, 'the Resting do not');
  assert.equal(movesOf({ stats: { speed: 'B' } }), 3);
  // A defender's options: squares within their moves, none blocked.
  const opt = options(raid, defs[1].k, p.home);
  assert.ok(opt.moves.length > 0);
  assert.ok(opt.moves.every((m) => m.path.length <= defs[1].moves && walkableAt(m.x, m.y)));
  const to = opt.moves[0];
  assert.ok(command(raid, { type: 'move', k: defs[1].k, x: to.x, y: to.y }, p.home).ok);
  assert.equal(command(raid, { type: 'move', k: defs[1].k, x: 0, y: 0 }, p.home).ok, false);
  for (const u of waiting(raid)) command(raid, { type: 'wait', k: u.k }, p.home);
  const ev = endTurn(raid, p.home);
  assert.ok(ev.length > 0);
  assert.equal(raid.round, 2);
  // Determinism: the bots play the same fight from the same seed.
  const a = autoRaid(startIncursion(base(), { raiders: ['goblin', 'redcap'], stars: 2, seed: 4 }), p.home);
  const b = autoRaid(startIncursion(base(), { raiders: ['goblin', 'redcap'], stars: 2, seed: 4 }), p.home);
  assert.deepEqual(a.lines, b.lines);
  assert.ok(a.over);
});

test('adjacency goes through a gate, never through a wall', () => {
  const g = GATES.find((x) => x.id === 'west');
  assert.ok(adjacent({ x: g.in[0], y: g.in[1] }, { x: g.out[0], y: g.out[1] }));
  assert.ok(!adjacent({ x: 1, y: 5 }, { x: 0, y: 5 }));
});

test('no one home: the raiders walk in, break the Armory and the base falls', () => {
  const p = base();
  beginGame(p, { id: 'g', characters: p.roster.characters.map((c) => c.id) });
  const raid = startIncursion(p, { raiders: ['goblin'], stars: 1, seed: 3 });
  assert.equal(raid.units.filter((u) => u.side === 'def').length, 0);
  autoRaid(raid, p.home);
  assert.equal(raid.over, 'lost');
});

test('raiders grab from the Armory and run; a carrier brought down drops it', () => {
  const p = base(1, 'D');
  const raid = newRaid({ defenders: [], party: ['goblin'], fort: { perimeter: 0, door: 0 }, home: p.home, seed: 2 });
  // Nobody home: it walks to the door, grabs, and runs out.
  let guard = 0;
  while (!raid.over && guard++ < 40) endTurn(raid, p.home);
  assert.equal(raid.over, 'lost');
  const p2 = base(2, 'S');
  const r2 = startIncursion(p2, { raiders: ['goblin'], stars: 1, seed: 8 });
  autoRaid(r2, p2.home);
  assert.equal(r2.over, 'won');
  assert.equal(r2.stolen.length, 0);
  void autoDefend; void ARMORY_FRONT; void fortifications;
});

test('fight: after a hunt the raid waits at the base (kept when saved) to be fought on the board, then settles', () => {
  const p = base();
  p.home.sinceIncursion = 99;   // the pity timer: it comes
  beginGame(p, { id: 'h1', characters: [p.roster.characters[0].id] });
  const state = { gameId: 'h1', won: false, players: [{ character: p.roster.characters[0].id, injuries: { P: 0, M: 0, S: 0 } }] };
  const rec = finishGame(p, state, { seed: 3, fight: true });
  assert.ok(rec.home.raid);
  assert.ok(p.home.raid?.raiders.length);
  const again = readProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(again.home.raid, p.home.raid);
  const raid = startRaid(p);
  assert.ok(raid);
  autoRaid(raid, p.home);
  const rep = endRaid(p, raid);
  assert.ok(['won', 'partial', 'lost'].includes(rep.outcome));
  assert.equal(p.home.raid, undefined);
  assert.equal(p.home.incursions, 1);
  assert.equal(p.home.lastReport.incursion.outcome, rep.outcome);
});

test('a raid left unfought: the bots play it before the next hunt leaves', () => {
  const p = base();
  p.home.raid = { raiders: ['goblin'], stars: 1, seed: 5 };
  beginGame(p, { id: 'h2', characters: [p.roster.characters[0].id] });
  assert.equal(p.home.raid, undefined);
  assert.equal(p.home.incursions, 1);
  assert.equal(resolveWaitingRaid(p), null);
  void runIncursion; void seeded;
});

test('raid light: the lit squares come from the base; lit defenders move farther', async () => {
  const { newRaid, litAt, RAID_LIGHT } = await import('../src/game/home/raid.js');
  const { STATIONS } = await import('../src/game/home/costs.js');
  const p = newProfile();
  for (const id in p.home.stations) p.home.stations[id].level = STATIONS[id].max;
  const c = p.roster.characters[0];
  const raid = newRaid({ defenders: [{ c, where: 'rest', ready: true }], party: ['goblin'], fort: { perimeter: 4, door: 4 }, home: p.home, seed: 3 });
  const u = raid.units[0];
  assert.equal(litAt(raid, u.x, u.y), true);
  assert.equal(u.steps, u.moves + RAID_LIGHT.moves);
  const copy = JSON.parse(JSON.stringify(raid));   // (saved and loaded)
  assert.equal(litAt(copy, u.x, u.y), true);
});

// A base with every station at level 1: some of the floor lit, most of it dark.
async function dimBase() {
  const { STATIONS } = await import('../src/game/home/costs.js');
  const p = newProfile();
  for (const id in p.home.stations) p.home.stations[id].level = Math.min(1, STATIONS[id].max);
  return p;
}
const floor = () => [...Array(15).keys()].flatMap((x) => [...Array(21).keys()].map((y) => [x, y])).filter(([x, y]) => isInside(x, y) && walkableAt(x, y));

test('raid light and the Shade: no toughness on a lit square, 2 more on a dark one (and the dark\'s cover)', async () => {
  const { newRaid, litAt, raiderToughness, command, RAID_LIGHT } = await import('../src/game/home/raid.js');
  const p = await dimBase();
  const c = p.roster.characters[0];
  const make = () => newRaid({ defenders: [{ c, where: 'rest', ready: true }], party: ['shade', 'goblin'], fort: { perimeter: 4, door: 4 }, home: p.home, seed: 3 });
  const raid = make();
  const shade = raid.units.find((u) => u.id === 'shade'), gob = raid.units.find((u) => u.id === 'goblin');
  // A lit square and a dark one, each with a free floor square beside it for the defender.
  const beside = ([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
    .find((q) => isInside(...q) && walkableAt(...q) && adjacent({ x, y }, { x: q[0], y: q[1] }));
  const lit = floor().find((q) => litAt(raid, ...q) && beside(q));
  const dark = floor().find((q) => !litAt(raid, ...q) && beside(q));
  assert.ok(lit && dark);
  [shade.x, shade.y] = lit;
  assert.equal(raiderToughness(raid, shade), 0);
  [shade.x, shade.y] = dark;
  assert.equal(raiderToughness(raid, shade), 2 + 2);
  [gob.x, gob.y] = lit;
  assert.equal(raiderToughness(raid, gob), 3, 'other raiders as printed');
  assert.equal(raiderToughness({ ...raid, lit: null }, shade), 2, 'a raid saved before light: as printed');
  // The same blow (same seed) in the light and in the dark: the dark takes 4 toughness and 1 cover off it.
  const blow = (q) => {
    const r = make();
    const s = r.units.find((u) => u.id === 'shade'), d = r.units[0];
    r.units.find((u) => u.id === 'goblin').x = -9;   // (out of the way)
    s.hp = s.maxHp = 99;
    [s.x, s.y] = q; [d.x, d.y] = beside(q);
    const ev = command(r, { type: 'attack', k: d.k, target: s.k }, p.home).events[0];
    return ev.type === 'hit' ? ev.dmg : 0;
  };
  const inLight = blow(lit), inDark = blow(dark);
  assert.ok(inLight > 0);
  assert.equal(inDark, Math.max(0, inLight - 4 - RAID_LIGHT.darkCover));
});
