// Walls share corners without overlapping (render/wallEnds.js), and street doors stand at the street (render/terrain.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { wallEnds } from '../src/render/wallEnds.js';
import { setTerrain, updateOverrides, cellLevel } from '../src/render/terrain.js';
import { gridFromMap } from '../src/core/mapFormat.js';
import { doorFlights, flightBoxes, flightLift } from '../src/render/doorSteps.js';
import { isDoor, parseEdgeKey } from '../src/core/state.js';
import { METERS_PER_CELL } from '../src/core/scale.js';

const T = 0.05;
const MAPS = ['hawthorn-bend', 'hawthorn-bend-tutorial', 'elderwood-manor', 'cape-lament'];
const load = (f) => gridFromMap(JSON.parse(readFileSync(new URL(`../src/maps/${f}.json`, import.meta.url), 'utf8'))).grid;
const edge = (o, x, y, top = 1) => ({ k: `${o}:${x},${y}`, o, x, y, top });
// The walls' footprints as boxes, [x0, x1, z0, z1].
const box = (e, [a, b]) => (e.o === 'h' ? [e.x - a, e.x + 1 + b, e.y - T / 2, e.y + T / 2] : [e.x - T / 2, e.x + T / 2, e.y - a, e.y + 1 + b]);

test('walls meeting at a corner never overlap, and between them fill it', () => {
  const all = [edge('h', 0, 1), edge('h', 1, 1), edge('v', 1, 0), edge('v', 1, 1)];
  for (let mask = 1; mask < 16; mask++) {
    for (const low of [-1, 0, 1, 2, 3]) {
      const list = all.map((e, i) => ({ ...e, top: i === low ? 0.5 : 1 })).filter((_, i) => mask & (1 << i));
      const ends = wallEnds(list, T), boxes = list.map((e) => box(e, ends.get(e.k)));
      let filled = 0;
      boxes.forEach((a, i) => {
        filled += Math.max(0, Math.min(a[1], 1 + T / 2) - Math.max(a[0], 1 - T / 2)) * Math.max(0, Math.min(a[3], 1 + T / 2) - Math.max(a[2], 1 - T / 2));
        for (const b of boxes.slice(i + 1)) {
          const w = Math.min(a[1], b[1]) - Math.max(a[0], b[0]), d = Math.min(a[3], b[3]) - Math.max(a[2], b[2]);
          assert.ok(w < 1e-9 || d < 1e-9, `overlap: walls ${mask}, low ${low}`);
        }
      });
      assert.ok(Math.abs(filled - T * T) < 1e-9, `corner filled once: walls ${mask}, low ${low}`);
    }
  }
});

test('the Elderwood mansion\'s back door (S7) has steps to the ground; no other built-in door needs them', () => {
  for (const f of MAPS) {
    const g = load(f);
    setTerrain(g.terrain);
    updateOverrides(g);
    const flights = doorFlights(g, 0.06, () => 0.06);
    assert.equal(flights.length, f === 'elderwood-manor' ? 1 : 0, f);
    for (const s of flights) {
      assert.deepEqual([s.x + g.cols / 2, s.z + g.rows / 2, s.dx, s.dz], [18.5, 7, 0, 1]);
      assert.ok(s.run <= 0.42, 'clear of the middle of the space');
      const rise = (s.top - s.foot) / (s.n + 1) * METERS_PER_CELL;
      assert.ok(rise > 0.1 && rise < 0.24, `a step a person can climb: ${rise.toFixed(2)} m`);
      assert.equal(flightBoxes(s).length, 3 * (s.n + 1));
      // Walked: at the floor by the door, at the ground at the foot, never up on the way down.
      const y = (d) => s.foot + flightLift([s], s.x, s.z + d, s.foot);
      assert.ok(Math.abs(y(0) - s.top) < 1e-6 && Math.abs(y(s.run) - s.foot) < 1e-6);
      for (let d = 0; d < s.run - 0.02; d += 0.02) assert.ok(y(d + 0.02) <= y(d) + 1e-9);
      assert.equal(flightLift([s], s.x + 0.2, s.z + 0.2, s.foot), 0, 'none beside them');
    }
  }
  setTerrain('flat');
});

test('no street buries a building\'s door', () => {
  for (const f of MAPS) {
    const g = load(f);
    setTerrain(g.terrain);
    updateOverrides(g);
    for (const [k, t] of g.allEdges()) {
      if (!isDoor(t)) continue;
      const { o, x, y } = parseEdgeKey(k);
      const sides = g.edgeCells(o, x, y).filter((c) => g.inBounds(c.x, c.y)).map((c) => ({ ...c, cell: g.cells[g.index(c.x, c.y)] }));
      const inn = sides.find((c) => c.cell.area === 'indoor'), out = sides.find((c) => c.cell.sub === 'street');
      if (!inn || !out) continue;
      const over = (cellLevel(out.x, out.y) - cellLevel(inn.x, inn.y)) * METERS_PER_CELL;
      assert.ok(over < 0.3, `${f} ${k}: the street is ${over.toFixed(2)} m over the floor`);
    }
  }
  setTerrain('flat');
});
