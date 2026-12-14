// Cape Lament (Claude's map, 2026-12-14): the coastal town, its new tiles and the open sea past the coastline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { gridFromMap } from '../src/core/mapFormat.js';
import { checkMap } from '../src/core/mapCheck.js';
import { AREAS, LANDMARK_SUBS, defaultWalkable, isLandmark, footprintOf } from '../src/core/state.js';
import { monsterAvailability } from '../src/game/objectives/scripts.js';
import { shuffleMarkers, layoutRegions } from '../src/core/markerLayout.js';
import { shoreDistance } from '../src/render/water.js';
import { coastOf, isOpenSea } from '../src/render/openSea.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/maps/${f}`, import.meta.url), 'utf8'));
const map = read('cape-lament.json');
const load = () => gridFromMap(map).grid;
const at = (g, label) => g.index(label.charCodeAt(0) - 65, Number(label.slice(1)) - 1);

test('the coast tiles: beach, dunes and tide pools walkable; shore pines, basalt and the ocean blocked', () => {
  for (const sub of ['beach', 'dunes', 'shorePines', 'basalt']) assert.equal(AREAS.outdoor.subs[sub].cat, 'coast', sub);
  assert.ok(defaultWalkable('outdoor', 'beach') && defaultWalkable('outdoor', 'dunes'));
  assert.ok(!defaultWalkable('outdoor', 'shorePines') && !defaultWalkable('outdoor', 'basalt'));
  assert.ok(!defaultWalkable('water', 'sea') && !defaultWalkable('water', 'seaStack'));
  assert.ok(isLandmark('seaStack') && footprintOf('water', 'seaStack') === 'fill');
  const coast = Object.entries(LANDMARK_SUBS).filter(([, d]) => d.cat === 'coast').map(([s]) => s).sort();
  assert.deepEqual(coast, ['baitShop', 'cannery', 'lighthouse', 'trawler', 'tsunamiSiren']);
});

test('Cape Lament is ready to play, on the coastal bluff, and hosts every monster', () => {
  const g = load();
  const report = checkMap(g);
  assert.ok(report.ok);
  assert.deepEqual(report.problems, []);
  assert.equal(g.terrain, 'coastal');
  assert.deepEqual(monsterAvailability(g).disabled, []);
  assert.equal(map.meta.name, 'Cape Lament');
});

test('three ways across the bay: the bridge, the sandbar and the trail round the bay head', () => {
  const g = load();
  const start = g.startFront(g.cells.findIndex((c) => c.sub === 'start'));
  const lighthouseSteps = at(g, 'C4');
  const reaches = (blocked) => {
    for (const l of blocked) g.cells[at(g, l)].walkable = false;
    const { x, y } = g.coords(start);
    const ok = g.moveField(x, y).dist[lighthouseSteps] >= 0;
    for (const l of blocked) g.cells[at(g, l)].walkable = true;
    return ok;
  };
  const bridge = ['Q10', 'Q11', 'Q12'], sandbar = ['D10', 'D11', 'D12'], trail = ['U10', 'U11', 'U12'];
  assert.ok(bridge.every((l) => g.cells[at(g, l)].bridge));
  assert.ok(sandbar.every((l) => g.cells[at(g, l)].sub === 'sea' && g.cells[at(g, l)].walkable));
  assert.ok(reaches([]));
  // Any one way is enough on its own...
  assert.ok(reaches([...sandbar, ...trail]) && reaches([...bridge, ...trail]) && reaches([...bridge, ...sandbar]));
  // ...and there is no fourth.
  assert.ok(!reaches([...bridge, ...sandbar, ...trail]));
});

test('its random marker layouts are for this map and all still deal', () => {
  const list = read('cape-lament.layouts.json');
  const g = load();
  assert.equal(list.map, map.meta.id);
  assert.ok(list.seeds.length >= 500);
  for (const seed of list.seeds.filter((_, k) => k % 4 === 0)) assert.ok(shuffleMarkers(g, seed).ok, `seed ${seed}: rerun tools/markerSeeds.mjs cape-lament`);
  // The two sealed rooms (the bell stair, the tavern storeroom) each hold an Equipment marker.
  const { sealedRooms } = layoutRegions(g);
  assert.equal(sealedRooms.length, 2);
  for (const room of sealedRooms) assert.ok(room.some((i) => g.cells[i].marker === 'equipment'));
});

test('the surf: distance to the shore, with a sea stack counting as shore', () => {
  const g = load();
  const d = shoreDistance(g);
  assert.equal(d[at(g, 'C14')], 1);        // the sea beside the beach
  assert.equal(d[at(g, 'D14')], 0);        // the beach itself
  assert.equal(d[at(g, 'C16')], 0);        // a sea stack
  assert.equal(d[at(g, 'B16')], 1);        // the surf round it
  assert.equal(d[at(g, 'P4')], Infinity);  // inland
});

test('the open sea: the west edge is a coast, the trees stop there and the sea carries on', () => {
  const g = load();
  const coast = coastOf(g);
  assert.ok(coast.w && !coast.e && !coast.n && !coast.s);
  const hw = g.cols / 2, hd = g.rows / 2;
  assert.ok(isOpenSea(coast, -hw - 5, 0));     // off the west edge
  assert.ok(!isOpenSea(coast, hw + 5, 0));     // the forest to the east
  assert.ok(isOpenSea(coast, -hw - 5, -hd - 5));   // the north-west corner
  assert.ok(isOpenSea(coast, -hw + 0.5, -hd - 3));   // north of the board, off the ocean column
  assert.ok(!isOpenSea(coast, 0, -hd - 3));        // north of the town: forest
  assert.equal(coastOf(gridFromMap(read('hawthorn-bend.json')).grid), null);   // a river town has no coast
});
