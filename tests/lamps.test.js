// Street lamp posts: one at every junction, and posts spaced evenly along the
// streets between them, never clustered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridState, streetLampCells, LAMP_SPACING, isJunction, pathLanternCells } from '../src/core/state.js';
import { buildingCells } from '../src/core/buildings.js';
// The Lit lamp brush (src/app/config.js BRUSHES.lamp): only where a cell has a lamp.
const BRUSHES = { lamp: (c, i, g) => (g.lampKind(i) ? { lamp: true, lit: true } : null) };

const street = (g, cells) => { for (const [x, y] of cells) g.apply(g.index(x, y), { area: 'outdoor', sub: 'street' }, { silent: true }); };
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, k) => [x0 + k, y]);
const col = (x, y0, y1) => Array.from({ length: y1 - y0 + 1 }, (_, k) => [x, y0 + k]);
const xy = (g, set) => [...set].map((i) => Object.values(g.coords(i)));
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

test('a straight street between two crossings gets evenly spaced posts', () => {
  const g = new GridState(30, 12);
  street(g, row(5, 0, 29));
  street(g, col(4, 0, 11));
  street(g, col(25, 0, 11));
  const lamps = xy(g, streetLampCells(g)).filter(([, y]) => y === 5).map(([x]) => x).sort((a, b) => a - b);
  assert.ok(lamps.includes(4) && lamps.includes(25), 'the crossings');
  const between = lamps.filter((x) => x > 4 && x < 25);
  assert.ok(between.length >= 3, 'posts along the street');
  const gaps = [4, ...between, 25].slice(1).map((x, k, a) => x - [4, ...between][k]);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 1, `even gaps: ${gaps}`);
  assert.ok(gaps.every((d) => d >= LAMP_SPACING - 1 && d <= LAMP_SPACING + 1));
});

test('no post stands within one cell of another lamp (parallel streets, stubs, junctions)', () => {
  const g = new GridState(30, 16);
  street(g, row(5, 0, 29));
  street(g, row(7, 0, 29));                       // a parallel street two cells away
  street(g, col(10, 0, 4));                       // a stub into a junction
  street(g, col(20, 8, 15));
  const lamps = xy(g, streetLampCells(g));
  const posts = lamps.filter(([x, y]) => !isJunction(g, x, y));
  assert.ok(posts.length >= 6, 'posts along all of them');
  for (const p of posts) {
    const close = lamps.filter((o) => o !== p && cheb(o, p) <= 1);
    assert.deepEqual(close, [], `post at ${p} has a lamp next to it`);
  }
});

test('a short run gets no post; a loop of street gets posts too', () => {
  const g = new GridState(20, 20);
  street(g, row(5, 0, 19));
  street(g, col(6, 0, 19));
  street(g, col(8, 0, 19));                       // the run between x 6 and 8 is one cell: no post
  const lamps = xy(g, streetLampCells(g));
  assert.ok(!lamps.some(([x, y]) => x === 7 && y === 5));
  const h = new GridState(12, 12);
  street(h, [...row(1, 1, 10), ...row(10, 1, 10), ...col(1, 2, 9), ...col(10, 2, 9)]);
  assert.ok(streetLampCells(h).size >= 4, 'a ring road');
});

test('posts start off, and switch on like any lamp', () => {
  const g = new GridState(30, 12);
  street(g, row(5, 0, 29));
  const post = [...g.streetLamps()][0];
  assert.ok(post !== undefined);
  assert.equal(g.lampOn(post), null, 'off until switched on');
  g.apply(post, { lamp: true, lit: true });
  assert.equal(g.lampOn(post), 'street');
  assert.ok(g.lightLevels()[post] > 0.9);
});

// Path lanterns (designer, 2026-12-10): at path junctions, switched on with Lit lamp.
const paint = (g, cells, sub) => { for (const [x, y] of cells) g.apply(g.index(x, y), { area: 'outdoor', sub }, { silent: true }); };

test('path lanterns stand at path junctions (T and crossing), never side by side; a plain path has none', () => {
  const g = new GridState(20, 12);
  paint(g, row(5, 0, 19), 'path');
  assert.equal(pathLanternCells(g).size, 0, 'a straight path');
  paint(g, col(4, 0, 4), 'path');                  // a T at (4, 5)
  paint(g, col(12, 0, 11), 'cemeteryPath');        // a crossing at (12, 5), path meeting cemetery path
  const at = xy(g, pathLanternCells(g)).map(String).sort();
  assert.deepEqual(at, ['12,5', '4,5']);
  paint(g, row(6, 0, 19), 'path');                 // a path two cells wide: lanterns, but never adjacent
  const wide = xy(g, pathLanternCells(g));
  for (const p of wide) assert.deepEqual(wide.filter((o) => o !== p && cheb(o, p) <= 1), [], `lantern at ${p} has a neighbour`);
});

test('Lit lamp switches a lantern on (its cell and its neighbours Lit); nowhere else on a path', () => {
  const g = new GridState(20, 12);
  paint(g, row(5, 0, 19), 'path');
  paint(g, col(4, 0, 4), 'path');
  const T = g.index(4, 5);
  assert.equal(BRUSHES.lamp(g.cells[g.index(9, 5)], g.index(9, 5), g), null, 'a plain path cell has no lantern');
  g.apply(T, BRUSHES.lamp(g.cells[T], T, g));
  assert.equal(g.lampOn(T), 'lantern');
  const L = g.lightLevels();
  assert.ok(L[T] >= 0.85 && L[T] < 1, `its own cell: ${L[T]}`);
  assert.ok(L[g.index(5, 5)] >= 0.5, 'beside it: Lit');
  assert.ok(L[g.index(5, 4)] > 0 && L[g.index(5, 4)] < 0.5, 'diagonally: lit a little');
});

// A Creepy Mansion, 5 x 3 (x 2-6, y 2-4), one room, and its gaslights.
function mansion() {
  const g = new GridState(10, 8);
  for (let y = 2; y < 5; y++) for (let x = 2; x < 7; x++) g.apply(g.index(x, y), { area: 'indoor', sub: 'hardwood', use: 'mansion' }, { silent: true });
  for (let x = 2; x < 7; x++) { g.setEdge('h', x, 2, 'wall', { silent: true }); g.setEdge('h', x, 5, 'wall', { silent: true }); }
  for (let y = 2; y < 5; y++) { g.setEdge('v', 2, y, 'wall', { silent: true }); g.setEdge('v', 7, y, 'wall', { silent: true }); }
  return g;
}
const LIT = 0.5;   // config.litThreshold's default (src/game/light.js)

test('a Creepy Mansion gaslight: its own cell Lit, its neighbours lit a little but not Lit (walkable or blocked)', () => {
  for (const walkable of [true, false]) {
    const g = mansion();
    const c = g.index(4, 3);
    g.apply(c, { walkable });
    assert.equal(g.lampKind(c), 'gaslight');
    g.apply(c, BRUSHES.lamp(g.cells[c], c, g));
    assert.equal(g.lampOn(c), 'gaslight');
    const L = g.lightLevels();
    assert.ok(L[c] >= LIT, `own cell Lit: ${L[c]}`);
    for (const [x, y] of [[3, 3], [5, 3], [4, 2], [4, 4], [3, 2], [5, 4]]) {
      const v = L[g.index(x, y)];
      assert.ok(v > 0 && v < LIT, `(${x}, ${y}) glows but isn't Lit: ${v}`);
    }
    assert.equal(L[g.index(2, 3)], 0, 'two cells away: dark');
  }
});

test('two gaslights either side of a dark cell still leave it short of Lit; walls keep their light in', () => {
  const g = mansion();
  for (const x of [3, 5]) { const c = g.index(x, 3); g.apply(c, BRUSHES.lamp(g.cells[c], c, g)); }
  const L = g.lightLevels();
  assert.ok(L[g.index(4, 3)] > 0 && L[g.index(4, 3)] < LIT, `between them: ${L[g.index(4, 3)]}`);
  // Outside the mansion, beyond its wall: no light.
  const h = mansion();
  const edge = h.index(2, 3);
  h.apply(edge, BRUSHES.lamp(h.cells[edge], edge, h));
  assert.equal(h.lightLevels()[h.index(1, 3)], 0);
  // Any other building has no gaslights.
  const k = mansion();
  for (const i of buildingCells(k, k.index(3, 3))) k.apply(i, { use: 'hotel' });
  assert.equal(BRUSHES.lamp(k.cells[k.index(3, 3)], k.index(3, 3), k), null);
});
