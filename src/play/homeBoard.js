// The Home Base on the 3D board (designer, 2026-12-09): the rusted factory (game/home/factory.js) with its stations
// drawn by level (render/factoryProps.js), everyone at home standing at their posts, and the Incursion fought on it
// (game/home/raid.js). Tap a station for its services (play/homeBase.js homeSheetHTML); in a raid, tap a defender,
// then a lit square to move or a ringed raider to hit.
//
// The shell (app/gameShell.js) loads the board and calls show / hide; the frame loop calls tick; app/pointer.js
// sends taps here while ui.tool is 'home'.
import * as THREE from 'three';
import { m, METERS_PER_CELL } from '../core/scale.js';
import { ui, TILE, grid } from '../app/config.js';
import { refreshAll } from '../render/tileLook.js';
import { scene, cellToWorld, camera, controls, __set_camTween, board, markShadows, fitPreset } from '../render/scene.js';
import { terrainify } from '../render/terrain.js';
import { createCharacters } from '../render/characters.js';
import { createMonsterModels } from '../render/monsterModels.js';
import { refreshPropsAndWalls } from '../render/board.js';
import { CHARACTER_BY_ID } from '../game/cards/characters.js';
import { MONSTER_CARDS } from '../game/cards/monsters.js';
import { STATIONS, STATION_IDS } from '../game/home/costs.js';
import { assignmentOf, working, slotsOf } from '../game/home/base.js';
import { PLOTS, GATES, ARMORY_FRONT, STATION_SUB, stationAt, posts, VAN, INSIDE, lightSources } from '../game/home/factory.js';
import { options, command, autoDefend, endTurn, waiting, unitAt, litAt as raidLit, raiderToughness } from '../game/home/raid.js';
import { nextIdle } from '../game/home/idle.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STEP_TIME = 0.16;   // seconds a square while a figure walks

let root = null, characters = null, models = null;
let figures = new Map();       // key -> { obj, ch, x, z, path: [[x, y]], dead, tag }
let tags = [];                 // station tags (sprites)
let marks = null;              // raid highlights
let floaters = [];             // rising numbers / words
let queue = [];                // raid events still to show
let busy_ = 0;                  // seconds the current event still takes
let cur = null;                // { prof, raid, home, onStation, onRaidOver, sel }
let puffs = [];                // idle touches (z's, sparks, a thought): not "busy", the board keeps its idle rate
// The floor's height at a point (the stations' concrete pads stand proud of the board): a ray down onto the board.
const _ray = new THREE.Raycaster();
// From knee height (so a table or a bunk doesn't count as floor).
function floorAt(x, z) {
  _ray.set(new THREE.Vector3(x, m(0.6), z), new THREE.Vector3(0, -1, 0));
  _ray.far = m(1);
  const hit = _ray.intersectObjects(scene.children.filter((o) => o !== root && o.visible), true).find((h) => !h.object.isSprite && h.object.isMesh);
  return hit ? Math.max(0, hit.point.y) : 0;
}
// The floor's height on each square, measured once a view is up (cleared when the stations change).
let heights = new Map();
function cellHeight(x, y) {
  const k = `${x},${y}`;
  if (!heights.has(k)) {
    if (!heights.size) scene.updateMatrixWorld();
    const p = cellToWorld(x, y);
    heights.set(k, floorAt(p.x, p.z));
  }
  return heights.get(k);
}
// Figures here are drawn larger than life (a square is 7 m; a 1.8 m person was a speck at the factory's full view).
const FIGURE_SCALE = 1.7;
const WALK_SPEED = 1.4;        // m/s: someone at home strolling about (designer, 2026-12-09: "walking speed")
const STROLL_TIME = METERS_PER_CELL / WALK_SPEED;   // seconds a square (a square is 7 m)

function ensure() {
  if (root) return;
  root = new THREE.Group();
  root.name = 'homeBoard';
  scene.add(root);
  characters = createCharacters({ terrainify, lazyMonsters: true, lazyInvestigators: true });
  characters.load().catch(() => {});
  models = createMonsterModels(terrainify);
  marks = new THREE.Group();
  root.add(marks);
}

// --- materials and little shapes ---------------------------------------------------------------------------------
const mats = {};
function mat(hex, opts = {}) {
  const k = `${hex}|${JSON.stringify(opts)}`;
  if (!mats[k]) {
    mats[k] = opts.basic ? new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: opts.opacity ?? 1, depthWrite: false, fog: false })
      : new THREE.MeshLambertMaterial({ color: hex });
    terrainify(mats[k], { bridge: true });
  }
  return mats[k];
}
// A code-built pawn (anyone with no model yet): a capsule body and a head.
function pawn(hex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(m(0.28), m(0.34), m(1.2), 10).translate(0, m(0.6), 0), mat(hex));
  const head = new THREE.Mesh(new THREE.SphereGeometry(m(0.2), 10, 8).translate(0, m(1.45), 0), mat('#d8a27c'));
  body.castShadow = head.castShadow = true;
  g.add(body, head);
  return g;
}
function label(text, { bg = 'rgba(14,16,22,0.88)', fg = '#fff', sub = '', subFg = '#ffd27a', scale = 0.9 } = {}) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  const font = '800 34px system-ui, sans-serif', font2 = '700 26px system-ui, sans-serif';
  x.font = font;
  let w = x.measureText(text).width;
  x.font = font2;
  w = Math.max(w, sub ? x.measureText(sub).width : 0);
  c.width = Math.ceil(w) + 40; c.height = sub ? 96 : 60;
  x.fillStyle = bg;
  x.beginPath(); x.roundRect(2, 2, c.width - 4, c.height - 4, 14); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = fg; x.font = font; x.fillText(text, c.width / 2, sub ? 32 : c.height / 2 + 1);
  if (sub) { x.fillStyle = subFg; x.font = font2; x.fillText(sub, c.width / 2, 70); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.center.set(0.5, 0);
  s.scale.set(scale * c.width / c.height * 0.42, scale * 0.42, 1);
  s.renderOrder = 20;
  s.raycast = () => {};
  return s;
}
const pips = (n, max) => '●'.repeat(n) + '○'.repeat(Math.max(0, max - n));

// --- figures ------------------------------------------------------------------------------------------------------
function figureFor(kind, id) {
  if (kind === 'def') {
    const card = CHARACTER_BY_ID[id];
    const key = card?.model ? `inv:${card.model}` : null;
    const ch = key ? characters.make(key) : null;
    if (key && !ch && !characters.has(key)) characters.want(key).then((ok) => { if (ok) redress(id, key); }).catch(() => {});
    return ch ? { obj: ch.root, ch } : { obj: pawn(card?.colour ?? '#4f8fd0'), ch: null };
  }
  const ch = characters.make(id);
  if (!ch && !characters.has(id)) characters.want(id).then((ok) => { if (ok) redressMonster(id); }).catch(() => {});
  if (ch) return { obj: ch.root, ch };
  const card = MONSTER_CARDS.find((x) => x.id === id);
  const built = card ? models.buildMonster(id, { count: 1 }) : null;
  return { obj: built ?? pawn('#8a2020'), ch: null };
}
function redress(id, key) {
  for (const [, f] of figures) {
    if (f.id !== id || f.ch) continue;
    const ch = characters.make(key);
    if (!ch) continue;
    swap(f, ch);
  }
}
function redressMonster(id) {
  for (const [, f] of figures) if (f.id === id && f.kind === 'raid' && !f.ch && !f.dead) { const ch = characters.make(id); if (ch) swap(f, ch); }
}
function swap(f, ch) {
  ch.root.position.copy(f.obj.position);
  ch.root.rotation.copy(f.obj.rotation);
  ch.root.visible = f.obj.visible;
  root.remove(f.obj);
  root.add(ch.root);
  // The name tag and any thought bubble ride along to the model.
  for (const c of [...f.obj.children]) if (c.isSprite) ch.root.add(c);
  for (const p of puffs) if (p.parent === f.obj) p.parent = ch.root;
  ch.root.rotation.x = 0;
  ch.root.scale.copy(f.obj.scale);
  f.obj = ch.root; f.ch = ch;
  if (f.life?.pose === 'sleep' && ch.play('Death')) f.life.lie = ch.oneShot?.action ?? null;
}
function place(key, { kind, id, x, y, name, face = 0 }) {
  let f = figures.get(key);
  if (!f) {
    const { obj, ch } = figureFor(kind, id);
    f = { key, kind, id, obj, ch, path: [], dead: false, tag: null, name };
    root.add(obj);
    figures.set(key, f);
  }
  const p = cellToWorld(x, y);
  f.obj.scale.setScalar(FIGURE_SCALE);
  f.obj.position.set(p.x, 0, p.z);
  f.obj.rotation.y = face;
  f.gx = x; f.gy = y;
  return f;
}
function clearFigures() {
  for (const [, f] of figures) { root.remove(f.obj); f.ch?.dispose?.(); if (f.tag) root.remove(f.tag); if (f.life?.bed) root.remove(f.life.bed); }
  figures = new Map();
}

// --- the home view ----------------------------------------------------------------------------------------------
// prof: the profile. onStation(sid): a station was tapped. raid: a raid state to fight (or null).
export function show(prof, { onStation, raid = null, onRaidOver = null } = {}) {
  ensure();
  root.visible = true;
  reset();
  cur = { prof, home: prof.home, onStation, raid, onRaidOver, sel: null };
  levels(prof);
  clearFigures();
  drawTags();
  if (raid) startRaidView();
  else drawResidents();
  drawMarks();
}
export function hide() {
  if (!root) return;
  root.visible = false;
  reset();
  cur = null;
  ui.homeLevels = null;
  ui.homeWalls = null;
  ui.homeDoor = null;
}
// Everything the last view put on the board (figures, tags, highlights, numbers, the raid's HUD) taken away.
function reset() {
  clearFigures();
  for (const t of [...tags, ...gateSprites]) root.remove(t);
  tags = []; gateSprites = [];
  marks.clear();
  for (const f of [...floaters, ...puffs]) (f.parent ?? root).remove(f.s);
  floaters = []; puffs = []; queue = []; busy_ = 0;
  raidHud(null);
}
export const shown = () => !!cur;
export const inRaid = () => !!cur?.raid && !cur.raid.over;
// Anything moving (the frame loop runs at full rate meanwhile): figures walking, numbers rising, a raid playing.
// People idling about at home don't count: that's ambient, drawn at the idle rate.
export const busy = () => !!cur && (busy_ > 0 || queue.length > 0 || floaters.length > 0 || [...figures.values()].some((f) => f.path?.length && !f.life));
// The stations' looks on the board (render/landmarks.js reads ui.homeLevels).
function levels(prof) {
  heights = new Map();
  // The factory's walls drawn tall (render/board.js): 6 m round the outside, 4.6 m between the stations.
  const outerEdge = (o, x, y) => (o === 'h' && (y === INSIDE.y0 || y === INSIDE.y1 + 1)) || (o === 'v' && (x === INSIDE.x0 || x === INSIDE.x1 + 1));
  // Roll-up factory doors, tall enough for the home's 1.7x people (about 3.1 m) to walk under the rolled shutter (it
  // hangs 0.7 m below the opening's top; designer, 2026-12-19: heads were clipping the inner doors' 3 m).
  ui.homeDoor = (o, x, y) => (outerEdge(o, x, y) ? { w: m(5), h: m(4.8) } : { w: m(4.2), h: m(4.2) });
  // The light: the stations' lamps and the ceiling lamps still working (game/home/factory.js lightSources).
  const src = lightSources(prof.home);
  for (let y = INSIDE.y0; y <= INSIDE.y1; y++) for (let x = INSIDE.x0; x <= INSIDE.x1; x++) {
    const c = grid.cells[grid.index(x, y)];
    if (!c) continue;
    const r = src.get(`${x},${y}`);
    c.lit = r !== undefined;
    c.radius = r ?? 0;
  }
  refreshAll();
  ui.homeWalls = (o, x, y, outer) => ((o === 'h' && (y === INSIDE.y0 || y === INSIDE.y1 + 1)) || (o === 'v' && (x === INSIDE.x0 || x === INSIDE.x1 + 1)) ? outer : m(4.6));
  ui.homeLevels = Object.fromEntries(STATION_IDS.map((id) => {
    const st = prof.home.stations[id];
    return [STATION_SUB[id], { level: st.renovating && st.level === 0 ? 0 : st.level, damaged: !!st.damaged }];
  }));
  refreshPropsAndWalls();
}
// Refresh after a change in a station's sheet (an upgrade, a new assignment).
export function refresh(prof) {
  if (!cur || cur.raid) return;
  cur.prof = prof;
  levels(prof);
  clearFigures();
  drawTags();
  drawResidents();
}
function drawTags() {
  for (const t of tags) root.remove(t);
  tags = [];
  const h = cur.prof.home;
  for (const id of STATION_IDS) {
    const st = h.stations[id], card = STATIONS[id], { building: b } = PLOTS[id];
    const status = st.damaged ? 'Damaged' : st.renovating ? 'Renovating' : st.level === 0 ? 'Derelict · tap to renovate'
      : `${pips(st.level, card.max)}${card.staffed && working(h, id) ? ` · ${st.staff.length}/${slotsOf(h, id)} staff` : ''}`;
    const t = label(card.name, { sub: status, subFg: st.damaged ? '#ff8a7a' : st.level === 0 ? '#c8c0b0' : '#ffd27a', scale: cur.raid ? 1.1 : 1.9 });
    const p = cellToWorld(b.x + (b.w - 1) / 2, b.y + 0.5);
    t.position.set(p.x, m(cur.raid ? 12 : 10), p.z);
    t.material.opacity = cur.raid ? 0.55 : 1;
    t.userData.station = id;
    root.add(t);
    tags.push(t);
  }
}
function drawResidents() {
  const prof = cur.prof;
  const home = prof.roster.characters.filter((c) => !['mission', 'toc', 'down'].includes(assignmentOf(prof, c.id)));
  const spots = posts(home.map((c) => ({ id: c.id, where: assignmentOf(prof, c.id) })));
  for (const c of home) {
    const at = spots.get(c.id);
    if (!at) continue;
    const f = place(`c:${c.id}`, { kind: 'def', id: c.id, x: at[0], y: at[1], name: c.short ?? c.name, face: Math.PI });
    const where = assignmentOf(prof, c.id);
    f.tag = label(c.short ?? c.name, { scale: 0.55, bg: where === 'watch' ? 'rgba(90,60,20,0.9)' : 'rgba(14,16,22,0.8)' });
    f.tag.position.set(0, m(2.5), 0);
    f.tag.scale.multiplyScalar(1 / FIGURE_SCALE);   // (the figure is scaled up; its name isn't)
    f.obj.add(f.tag);
    f.nameTag = f.tag;
    f.tag = null;   // (rides on the figure)
    // Their own little life (game/home/idle.js): the unassigned wander, pace, think, tinker and sleep; staff
    // tinker at their station; the Watch paces by the gate. A staggered start so they don't all move at once.
    const who = where === 'watch' ? 'watch' : where?.startsWith('station:') ? 'staff' : 'rest';
    f.life = { who, post: [...at], steps: [], t: Math.random() * 3, pose: null, to: [...at] };
  }
}

// --- life at home ----------------------------------------------------------------------------------------------
// Squares the others stand on or are heading for.
function takenBy(me) {
  const s = new Set();
  for (const [, f] of figures) {
    if (f === me || !f.life) continue;
    s.add(`${f.gx},${f.gy}`);
    s.add(`${f.life.to[0]},${f.life.to[1]}`);
    if (f.path?.length) s.add(`${f.path[0][0]},${f.path[0][1]}`);
  }
  return s;
}
function puff(f, text, { hex = '#fff', life = 1.6, rise = m(1.2), dx = 0, h = 2.0, scale = 0.45, onHead = false } = {}) {
  const s = label(text, { scale, bg: 'rgba(0,0,0,0)', fg: hex });
  if (onHead) { s.position.set(dx, m(h), 0); f.obj.add(s); }
  else { s.position.set(f.obj.position.x + dx, m(h), f.obj.position.z); root.add(s); }
  const p = { s, t: 0, life, rise, parent: onHead ? f.obj : root };
  puffs.push(p);
  return p;
}
function endPose(f) {
  const L = f.life;
  if (L.pose === 'sleep') {
    if (f.ch) { if (L.lie) L.lie.timeScale = 1; L.lie = null; f.ch.revive(); } else f.obj.rotation.x = 0;
    if (L.bed) { root.remove(L.bed); L.bed = null; }
    if (f.nameTag) f.nameTag.material.opacity = 1;
    const cell = cellToWorld(f.gx, f.gy);
    f.obj.position.set(cell.x, cellHeight(f.gx, f.gy), cell.z);
  }
  if (L.bubble) { L.bubble.t = L.bubble.life; L.bubble = null; }
  L.pose = null;
}
function startPose(f, step) {
  const L = f.life;
  L.pose = step.pose; L.t = step.secs; L.every = 0;
  if (step.face != null) L.turnTo = step.face;
  if (step.pose === 'think') L.bubble = puff(f, Math.random() < 0.5 ? '?' : '…', { onHead: true, h: 2.0, rise: 0, life: step.secs, scale: 0.7, hex: '#ffe9a8' });
  if (step.pose === 'sleep') {
    if (f.nameTag) f.nameTag.material.opacity = 0.35;   // (faded, not gone: they're still there)
    // Step up into the bay by the bunks, lie down on a bedroll (the rig's fall, slowed), z's drifting up.
    const cell = cellToWorld(f.gx, f.gy), north = cellToWorld(f.gx, f.gy - 1);
    const z = cell.z + (north.z - cell.z) * 0.6;
    f.obj.position.set(cell.x, floorAt(cell.x, z), z);   // up on the bay's concrete pad
    f.obj.rotation.y = Math.atan2(north.x - cell.x, north.z - cell.z) + Math.PI / 2;
    L.bed = new THREE.Group();
    const roll = new THREE.Mesh(new THREE.BoxGeometry(m(0.95), m(0.1), m(2.1)).translate(0, m(0.05), 0), mat('#a8623c'));
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(m(0.7), m(0.14), m(0.4)).translate(0, m(0.08), -m(0.8)), mat('#e0d8c4'));
    roll.receiveShadow = pillow.receiveShadow = true;
    L.bed.add(roll, pillow);
    L.bed.scale.setScalar(FIGURE_SCALE);
    L.bed.position.copy(f.obj.position);
    L.bed.rotation.y = f.obj.rotation.y;
    L.bed.position.x -= Math.sin(f.obj.rotation.y) * m(0.9 * FIGURE_SCALE); L.bed.position.z -= Math.cos(f.obj.rotation.y) * m(0.9 * FIGURE_SCALE);   // they fall backwards
    L.bed.position.y = floorAt(L.bed.position.x, L.bed.position.z) + m(0.01);
    root.add(L.bed);
    if (f.ch && f.ch.play('Death')) { L.lie = f.ch.oneShot?.action ?? null; if (L.lie) L.lie.timeScale = 0.6; }
    else f.obj.rotation.x = -Math.PI / 2;
  }
}
function live(f, dt) {
  const L = f.life;
  if (f.path.length) return;
  // Turning to face something, gently.
  if (L.turnTo != null) {
    let d = ((L.turnTo - f.obj.rotation.y + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const k = Math.min(Math.abs(d), dt * 3);
    f.obj.rotation.y += Math.sign(d) * k;
    if (Math.abs(d) < 0.02) L.turnTo = null;
  }
  if (L.t > 0) {
    L.t -= dt;
    L.every -= dt;
    if (L.every <= 0) {
      if (L.pose === 'tinker') { L.every = 1.2 + Math.random() * 0.8; if (!f.ch?.play('Use')) L.bob = 0.3; if (Math.random() < 0.6) puff(f, Math.random() < 0.5 ? '✦' : 'tink', { hex: '#ffcf6a', h: 1.0, dx: m(Math.random() - 0.5), life: 0.8, scale: 0.35 }); }
      else if (L.pose === 'sleep') { L.every = 1.3; puff(f, 'z', { hex: '#bcd4ff', h: 1.0, dx: m(0.4), life: 2.2, rise: m(1.0), scale: 0.4 }); }
      else if (L.pose === 'think') { L.every = 1.6 + Math.random(); L.turnTo = f.obj.rotation.y + (Math.random() - 0.5) * 1.2; }
      else L.every = 99;
    }
    if (L.bob > 0) { L.bob -= dt; f.obj.position.y = cellHeight(f.gx, f.gy) + Math.max(0, Math.sin(L.bob * 20)) * m(0.15); }
    return;
  }
  endPose(f);
  if (!L.steps.length) {
    const plan = nextIdle(Math.random, [f.gx, f.gy], { who: L.who, home: cur.prof.home, blocked: takenBy(f), post: L.post });
    L.steps = plan.steps; L.to = plan.to; L.act = plan.act;
  }
  const step = L.steps.shift();
  if (!step) return;
  if (step.walk) { f.path = step.walk.map((c) => [...c]); f.stepT = 0; }
  else startPose(f, step);
}


// --- taps ------------------------------------------------------------------------------------------------------
// A tap on the board (cell { x, y } or null). Returns true when it was used.
export function tap(cell) {
  if (!cur || !cell) return false;
  if (!cur.raid) {
    const sid = stationAt(cell.x, cell.y);
    if (sid) { cur.onStation?.(sid); pulse(sid); return true; }
    if (cell.x === VAN.x && cell.y >= VAN.y - 1) { cur.onStation?.('van'); return true; }
    return false;
  }
  return raidTap(cell);
}
// The station whose sign is under the pointer (a raycaster aimed at it), or null: the signs float over the rooms
// behind them, so they come before the floor.
export function signAt(ray) {
  if (!cur || cur.raid || !tags.length) return null;
  const hits = [];
  for (const t of tags) if (t.visible) THREE.Sprite.prototype.raycast.call(t, ray, hits);   // (the labels take no rays of their own: `label`)
  return hits.sort((a, b) => a.distance - b.distance)[0]?.object.userData.station ?? null;
}
export function tapSign(sid) { if (cur && !cur.raid) { cur.onStation?.(sid); pulse(sid); } }
// Would a tap here do something? (the pointer's cursor)
export function tappable(cell) {
  if (!cur || !cell) return false;
  if (!cur.raid) return !!stationAt(cell.x, cell.y) || (cell.x === VAN.x && cell.y >= VAN.y - 1);
  const u = unitAt(cur.raid, cell.x, cell.y);
  if (u?.side === 'def' && !u.acted) return true;
  if (cur.sel === null) return false;
  const opt = options(cur.raid, cur.sel, cur.home);
  return (u && opt.attacks.includes(u.k)) || opt.moves.some((mo) => mo.x === cell.x && mo.y === cell.y);
}
function pulse(sid) {
  const { building: b } = PLOTS[sid];
  const g = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h + 1).rotateX(-Math.PI / 2), mat('#ffd27a', { basic: true, opacity: 0.35 }));
  const p = cellToWorld(b.x + (b.w - 1) / 2, b.y + 1);
  g.position.set(p.x, 0.12, p.z);
  g.renderOrder = 8;
  g.raycast = () => {};
  root.add(g);
  floaters.push({ s: g, t: 0, life: 0.5, fade: true, rise: 0 });
}

// --- the raid --------------------------------------------------------------------------------------------------
// The Shade's Shadow-bound (game/shade.js) on the factory floor: where each one stands now, and its toughness there.
function shadeNote(r) {
  const shades = r.units.filter((x) => x.side === 'raid' && !x.dead && !x.gone && x.shadowBound && raidLit(r, x.x, x.y) !== null);
  if (!shades.length) return '';
  return ' ' + shades.map((x) => `The ${esc(x.name)} is ${raidLit(r, x.x, x.y) ? 'in the light: toughness 0' : `in the dark: toughness ${raiderToughness(r, x)}`}.`).join(' ');
}
// A defender's first name for their tag (the whole of it when two share it).
function firstName(u) {
  const first = (x) => { const c = cur.prof.roster.characters.find((y) => y.id === x.id); return (c?.short ?? x.name).split(' ')[0]; };
  const mine = first(u);
  return cur.raid.units.some((x) => x !== u && x.side === 'def' && first(x) === mine) ? u.name : mine;
}
function startRaidView() {
  for (const u of cur.raid.units) {
    const f = place(`u:${u.k}`, { kind: u.side, id: u.id, x: u.x, y: u.y, name: u.name, face: u.side === 'def' ? Math.PI : 0 });
    f.unit = u.k;
    // (The defenders line up a square apart: first names, small enough not to cover the next one's.)
    const t = label(u.side === 'def' ? firstName(u) : u.name, { scale: u.side === 'def' ? 0.55 : 0.8, bg: u.side === 'def' ? 'rgba(20,50,90,0.92)' : 'rgba(120,20,20,0.92)' });
    t.position.set(0, m(u.side === 'def' ? 2.6 : 3.4), 0);
    f.obj.add(t);
    f.hpTag = t;
    // A coloured base under each piece (blue: the defenders; red: the raiders), so they read from above.
    const base = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2), mat(u.side === 'def' ? '#3a8ad8' : '#d83a2a', { basic: true, opacity: 0.6 }));
    base.position.y = 0.025;
    base.renderOrder = 7;
    base.raycast = () => {};
    f.obj.add(base);
    f.base = base;
  }
  frame(true);
  pickNext();
  raidHud(cur.raid);
  gateTags();
}
let gateSprites = [];
function gateTags() {
  for (const s of gateSprites) root.remove(s);
  gateSprites = [];
  if (!cur?.raid) return;
  const r = cur.raid;
  for (const g of GATES) {
    const hp = r.gates[g.id];
    const s = label(hp > 0 ? `Gate ${hp}/${r.gateMax}` : 'Gate broken', { scale: 0.5, bg: hp > 0 ? 'rgba(40,40,40,0.85)' : 'rgba(140,30,20,0.9)' });
    const a = cellToWorld(...g.in), b = cellToWorld(...g.out);
    s.position.set((a.x + b.x) / 2, m(4), (a.z + b.z) / 2);
    root.add(s); gateSprites.push(s);
  }
  const [dx, dy] = ARMORY_FRONT[1];
  const d = label(r.door > 0 ? `Armory door ${r.door}/${r.doorMax}` : 'Armory open!', { scale: 0.55, bg: r.door > 0 ? 'rgba(60,50,20,0.9)' : 'rgba(140,30,20,0.9)' });
  const p = cellToWorld(dx, dy - 0.5);
  d.position.set(p.x, m(5), p.z);
  root.add(d); gateSprites.push(d);
}
function frame(instant = false) {
  // The board's perspective view, a little closer (the factory is small), looking in from the van's side.
  const fit = fitPreset('persp');
  const target = fit.target.clone().setZ(board.d * 0.06);
  const portrait = window.innerHeight > window.innerWidth;
  const pos = target.clone().add(fit.pos.clone().sub(fit.target).multiplyScalar(portrait ? (cur?.raid ? 0.72 : 0.6) : 0.78));   // (a raid on a phone: the raiders stand outside the walls)
  // The far row's names clear of the bar at the top: back, and over that way, until they do.
  const bar = document.querySelector('#homeHud')?.getBoundingClientRect().bottom || 100;
  const top = 1 - (2 * (bar + 10)) / window.innerHeight;
  const cam = camera.clone(), back = pos.clone().sub(target), v = new THREE.Vector3();
  const high = () => {
    cam.position.copy(pos); cam.lookAt(target); cam.updateMatrixWorld();
    return Math.max(-1, ...tags.map((t) => v.set(t.position.x, t.position.y + t.scale.y, t.position.z).project(cam).y));
  };
  for (let k = 0; k < 40 && high() > top; k++) {
    target.z -= board.d * 0.012; back.multiplyScalar(1.012); pos.copy(target).add(back);
  }
  if (instant) { __set_camTween(null); camera.position.copy(pos); controls.target.copy(target); controls.update(); }
  else __set_camTween({ t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), toPos: pos, toTarget: target });
}
export const frameHome = frame;

// The first defender still to act (the player's turn), selected.
function pickNext() {
  const r = cur.raid;
  if (!r || r.over || r.phase !== 'defend') { cur.sel = null; drawMarks(); return; }
  if (cur.sel === null || r.units[cur.sel]?.acted || r.units[cur.sel]?.out) cur.sel = waiting(r)[0]?.k ?? null;
  drawMarks();
  raidHud(r);
}
function raidTap(cell) {
  const r = cur.raid;
  if (busy_ > 0 || queue.length || r.over || r.phase !== 'defend') return true;
  const u = unitAt(r, cell.x, cell.y);
  if (u && u.side === 'def' && !u.acted) { cur.sel = u.k; drawMarks(); raidHud(r); return true; }
  if (cur.sel === null) return true;
  const opt = options(r, cur.sel, cur.home);
  if (u && u.side === 'raid' && opt.attacks.includes(u.k)) { run(command(r, { type: 'attack', k: cur.sel, target: u.k }, cur.home)); return true; }
  const mv = opt.moves.find((mo) => mo.x === cell.x && mo.y === cell.y);
  if (mv) { run(command(r, { type: 'move', k: cur.sel, x: cell.x, y: cell.y }, cur.home)); return true; }
  return true;
}
function run(res) {
  if (res && res.ok === false) { flash(res.error); return; }
  queue.push(...(res?.events ?? res ?? []));
  cur.next = true;   // once these have played: carry on (tick)
  marks.clear();
  raidHud(cur.raid);
}
// After the events have played: the raiders' turn when every defender has acted, the bots' when on Auto-fight,
// else the player's next defender.
function carryOn() {
  const r = cur?.raid;
  if (!r) return;
  gateTags();
  if (r.over) { raidHud(r); drawMarks(); return; }
  if (r.phase === 'defend' && !waiting(r).length) {
    run([{ type: 'turn', who: 'raid' }, ...endTurn(r, cur.home), { type: 'turn', who: 'def' }]);
    return;
  }
  if (cur.autoAll) { run(autoDefend(r, cur.home)); return; }
  pickNext();
}
// The HUD's buttons.
export function raidAction(what) {
  const r = cur?.raid;
  if (!r || busy_ > 0 || queue.length) return;
  if (r.over) { cur.onRaidOver?.(r); return; }
  if (r.phase !== 'defend') return;
  if (what === 'arm' && cur.sel !== null) run(command(r, { type: 'arm', k: cur.sel }, cur.home));
  else if (what === 'wait' && cur.sel !== null) run(command(r, { type: 'wait', k: cur.sel }, cur.home));
  else if (what === 'auto') run(autoDefend(r, cur.home));
  else if (what === 'end') { for (const u of waiting(r)) command(r, { type: 'wait', k: u.k }, cur.home); run([]); }
  else if (what === 'all') { cur.autoAll = true; run(autoDefend(r, cur.home)); }
}
function drawMarks() {
  if (!marks) return;
  marks.clear();
  const r = cur?.raid;
  if (!r || r.over || r.phase !== 'defend' || cur.sel === null || busy_ > 0 || queue.length) return;
  const opt = options(r, cur.sel, cur.home);
  const tile = (x, y, hex, op, sz = 0.86) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz).rotateX(-Math.PI / 2), mat(hex, { basic: true, opacity: op }));
    const p = cellToWorld(x, y);
    o.position.set(p.x, 0.1, p.z);
    o.renderOrder = 9;
    o.raycast = () => {};
    marks.add(o);
  };
  const ring = (x, y, hex) => {
    const o = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 28).rotateX(-Math.PI / 2), mat(hex, { basic: true, opacity: 0.95 }));
    const p = cellToWorld(x, y);
    o.position.set(p.x, 0.12, p.z);
    o.renderOrder = 10;
    o.raycast = () => {};
    marks.add(o);
  };
  for (const mo of opt.moves) tile(mo.x, mo.y, '#5fd08a', 0.35);
  const u = r.units[cur.sel];
  ring(u.x, u.y, '#7fc8ff');
  for (const w of waiting(r)) if (w.k !== cur.sel) ring(w.x, w.y, '#3a6a9a');
  for (const k of opt.attacks) ring(r.units[k].x, r.units[k].y, '#ff4a3a');
  if (opt.arm) for (const [x, y] of ARMORY_FRONT) tile(x, y, '#ffd27a', 0.25, 0.6);
}

// The raid HUD (DOM): whose turn, what the selected defender can do, the buttons, the latest lines.
function raidHud(r) {
  let el = document.getElementById('raidHud');
  if (!r) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'raidHud';
    el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-raid]'); if (b) raidAction(b.dataset.raid); });
    document.body.appendChild(el);
  }
  const u = cur.sel !== null ? r.units[cur.sel] : null;
  const opt = u ? options(r, u.k, cur.home) : null;
  const foes = r.units.filter((x) => x.side === 'raid');
  const left = foes.filter((x) => !x.dead && !x.gone).length;
  const anim = busy_ > 0 || queue.length;
  const outcome = { won: 'The base holds!', partial: 'The raiders are driven off.', lost: 'The base falls.' }[r.over];
  el.className = r.over ? `over ${r.over}` : '';
  el.innerHTML = r.over
    ? `<b class="rh-title">${esc(outcome)}</b><ul class="rh-lines">${r.lines.slice(-5).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
       <div class="rh-btns"><button class="primary" data-raid="done">Continue</button></div>`
    : `<div class="rh-head"><b>Incursion · Round ${r.round}</b><span>${left} raider${left === 1 ? '' : 's'} left · ${foes.filter((x) => x.dead).length} down</span></div>
       <p class="rh-note">${anim ? (r.phase === 'raid' ? 'The raiders move…' : '…') : u ? `<b>${esc(u.name)}</b>${u.armed ? (u.weapon ? ` · ${esc(u.weapon.cardId ? cardLabel(u.weapon) : '')}` : ' · bare-handed') : ' · unarmed (arm at the Armory door)'} · ${u.steps} move${u.steps === 1 ? '' : 's'} left${u.hurt ? ` · hurt ${u.hurt}` : ''}. Tap a green square to move, a red ring to hit.` : 'Tap a defender.'}${shadeNote(r)}</p>
       <div class="rh-btns">
         ${opt?.arm ? '<button class="primary" data-raid="arm">Arm</button>' : ''}
         <button data-raid="wait" ${u && !anim ? '' : 'disabled'}>${u?.steps < u?.moves ? 'Done' : 'Hold'}</button>
         <button data-raid="auto" ${anim ? 'disabled' : ''} title="The bots play your defenders this round">Auto round</button>
         <button data-raid="end" ${anim ? 'disabled' : ''}>End turn</button>
         <button class="ghost" data-raid="all" ${anim ? 'disabled' : ''} title="The bots play out the rest of the fight">Auto-fight</button>
       </div>
       <ul class="rh-lines">${r.lines.slice(-2).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
}
const cardLabel = (c) => c.cardId.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()) + (c.quality ? ` +${c.quality}` : '');
let flashTimer = 0;
function flash(text) {
  const el = document.getElementById('raidHud');
  const n = el?.querySelector('.rh-note');
  if (n) { n.textContent = text; clearTimeout(flashTimer); flashTimer = setTimeout(() => raidHud(cur?.raid), 1400); }
}

// --- animation ---------------------------------------------------------------------------------------------------
function floatText(x, y, text, hex) {
  const s = label(text, { scale: 0.6, bg: 'rgba(0,0,0,0)', fg: hex });
  const p = cellToWorld(x, y);
  s.position.set(p.x, m(3), p.z);
  root.add(s);
  floaters.push({ s, t: 0, life: 1.1, rise: m(3) });
}
function startEvent(ev) {
  const k = cur.autoAll ? 0.35 : 1;   // Auto-fight plays faster
  return k * startEvent1(ev);
}
function startEvent1(ev) {
  const r = cur.raid;
  const fig = (k) => figures.get(`u:${k}`);
  if (ev.type === 'move') { const f = fig(ev.k); if (f) { f.path = ev.path.map((p) => [...p]); f.stepT = 0; } return ev.path.length * STEP_TIME + 0.05; }
  if (ev.type === 'hit' || ev.type === 'miss') {
    const a = fig(ev.k), t = r.units[ev.target];
    if (a) { const tp = cellToWorld(t.x, t.y); a.obj.rotation.y = Math.atan2(tp.x - a.obj.position.x, tp.z - a.obj.position.z); a.ch?.play?.('Attack'); a.lunge = 0.3; }
    if (ev.type === 'miss') floatText(t.x, t.y, 'miss', '#c8c8c8');
    else {
      floatText(t.x, t.y, t.side === 'raid' ? `−${ev.dmg}` : 'wounded', t.side === 'raid' ? '#ffd27a' : '#ff6a5a');
      const tf = fig(ev.target);
      if (tf) { if (ev.killed) { tf.dead = true; if (tf.hpTag) tf.hpTag.visible = false; tf.ch?.die?.(); tf.fall = 0; if (tf.base) tf.base.material = mat('#555555', { basic: true, opacity: 0.4 }); } else tf.ch?.hit?.(); }
    }
    return 0.55;
  }
  if (ev.type === 'bash') {
    const u = r.units[ev.k];
    floatText(u.x, u.y, ev.broken ? (ev.gate === 'armory' ? 'Door smashed!' : 'Gate down!') : `bash ${ev.blow}`, ev.broken ? '#ff4a3a' : '#e0a060');
    fig(ev.k)?.ch?.play?.('Attack');
    return 0.45;
  }
  if (ev.type === 'grab') { const u = r.units[ev.k]; floatText(u.x, u.y, ev.card ? `grabs ${ev.card}` : 'finds nothing', '#ff8a4a'); return 0.6; }
  if (ev.type === 'escape') { const f = fig(ev.k); if (f) f.fade = 0; return 0.4; }
  if (ev.type === 'arm') { const u = r.units[ev.k]; floatText(u.x, u.y, ev.card ? `arms: ${ev.card}` : 'arms', '#7fe08a'); return 0.4; }
  if (ev.type === 'turn') { raidHud(r); return ev.who === 'raid' ? 0.2 : 0.1; }
  return 0;
}

export function tick(dt) {
  if (!cur || !root?.visible) return;
  dt *= timeScale;
  if (busy_ > 0) busy_ -= dt;
  while (busy_ <= 0 && queue.length) busy_ = startEvent(queue.shift());
  if (busy_ <= 0 && !queue.length && cur.next) { busy_ = 0; cur.next = false; carryOn(); }
  for (const [, f] of figures) {
    let moving = false;
    if (f.path?.length) {
      f.stepT = (f.stepT ?? 0) + dt;
      const [nx, ny] = f.path[0];
      const to = cellToWorld(nx, ny);
      const dx = to.x - f.obj.position.x, dz = to.z - f.obj.position.z;
      const d = Math.hypot(dx, dz), step = dt / (f.life ? STROLL_TIME : STEP_TIME * (cur.autoAll ? 0.35 : 1));
      if (d <= step) { f.obj.position.x = to.x; f.obj.position.z = to.z; f.path.shift(); f.gx = nx; f.gy = ny; }
      else { f.obj.position.x += dx / d * step; f.obj.position.z += dz / d * step; f.obj.rotation.y = Math.atan2(dx, dz); }
      moving = true;
    }
    if (f.lunge > 0) { f.lunge -= dt; }
    if (f.dead && !f.ch && f.fall !== undefined && f.fall < 1) { f.fall = Math.min(1, f.fall + dt * 3); f.obj.rotation.x = -f.fall * Math.PI / 2; }
    if (f.fade !== undefined) { f.fade += dt * 2.5; f.obj.visible = f.fade < 1; }
    if (f.life && !cur.raid) live(f, dt);
    // Up onto the stations' pads and down again (the square ahead once past halfway).
    if (!f.dead && f.life?.pose !== 'sleep' && f.fall === undefined && !(f.life?.bob > 0)) {
      const ahead = f.path?.length && Math.hypot(cellToWorld(...f.path[0]).x - f.obj.position.x, cellToWorld(...f.path[0]).z - f.obj.position.z) < TILE / 2;
      const want = ahead ? cellHeight(...f.path[0]) : cellHeight(f.gx, f.gy);
      f.obj.position.y += (want - f.obj.position.y) * Math.min(1, dt * 12);
    }
    f.ch?.update(dt, { moving, speed: moving ? (f.life ? WALK_SPEED : 1) : 0 });
    if (moving || f.fade !== undefined || f.life?.turnTo != null) markShadows();
  }
  puffs = puffs.filter((p) => {
    p.t += dt;
    p.s.position.y += p.rise * dt;
    p.s.material.opacity = Math.max(0, Math.min(1, 1 - (p.t / p.life) ** 3));
    if (p.t >= p.life) { p.parent.remove(p.s); return false; }
    return true;
  });
  floaters = floaters.filter((fl) => {
    fl.t += dt;
    if (fl.rise) fl.s.position.y += fl.rise * dt;
    if (fl.s.material) fl.s.material.opacity = Math.max(0, 1 - fl.t / fl.life);
    if (fl.t >= fl.life) { root.remove(fl.s); return false; }
    return true;
  });
}

// --- the cutscene stage (app/cutscene.js; play/cutscenes.js HOMECOMING) ---------------------------------------
// The same as the game board's (play.js stage): a scene's cast built fresh, at the home's figure scale, the home's own
// people hidden while it plays. And two of the home's own: `live` lets the people at home go about their day round the
// scene's cast (a time lapse: their clock sped up; some of them left out, names off), and `spot('bed')` is where a
// bunk's lower mattress is, `spot('cot')` a clear spot on the Dormitory's pad for a cot, `spot('altar')` the foot of
// the ??? room's altar (render/factoryProps.js B.hbDorm userData.beds and .cot, B.hbAltar userData.altar).
let timeScale = 1;
export const stage = {
  get grid() { return grid; },
  scale: FIGURE_SCALE,
  async actor({ investigator, monster, colour = 0 }) {
    ensure();
    let ch = null;
    if (investigator) {
      const card = CHARACTER_BY_ID[investigator];
      const key = card?.model ? `inv:${card.model}` : null;
      if (key && (characters.has(key) || await characters.want(key).catch(() => false))) ch = characters.make(key);
      if (!ch) { const p = pawn(card?.colour ?? ['#4f8fd0', '#d0a04f', '#7fd04f', '#d04f8f'][colour % 4]); p.scale.setScalar(FIGURE_SCALE); return { root: p, ch: null }; }
    } else if (monster) {
      ch = characters.make(monster);
      if (!ch) { const b = models.buildMonster(monster, { count: 1 }) ?? pawn('#8a2020'); b.scale.setScalar(FIGURE_SCALE); return { root: b, ch: null }; }
    }
    ch.root.scale.setScalar(FIGURE_SCALE);
    return { root: ch.root, ch };
  },
  point(i) { const { x, y } = grid.coords(i); const p = cellToWorld(x, y); return new THREE.Vector3(p.x, cellHeight(x, y), p.z); },
  async prop(id) {
    ensure();
    if (!characters.has(`prop:${id}`)) await characters.want(`prop:${id}`).catch(() => false);
    return characters.prop(id);
  },
  // The home's own piece a scene's model stands in for while it plays: 'altar' (the ??? room's altar stone, its
  // standing posts and glyph panel: render/factoryProps.js B.hbAltar userData.altarPieces).
  hidePiece(name, on) {
    if (name !== 'altar' || !root) return;
    scene.traverse((o) => { for (const p of o.userData?.altarPieces ?? []) p.visible = !on; });
  },
  // Indoors after dark (a cutscene's `indoor`, designer 2026-12-20): the home's lamps, glows and lit signs off (shrunk
  // away, so the stations' own blinking ticks can't bring them back), but the ??? room's altar, which glows of itself.
  powerDown(on) {
    scene.traverse((o) => {
      if (!o.userData?.glow) return;
      for (let x = o.parent; x; x = x.parent) if (x.userData?.altar) return;
      if (on) { o.userData.glowScale ??= o.scale.clone(); o.scale.setScalar(1e-4); }
      else if (o.userData.glowScale) { o.scale.copy(o.userData.glowScale); delete o.userData.glowScale; }
    });
  },
  // While a scene plays the home's tags are off; its people come back (and at their own speed) when it ends.
  hideBoard(on) {
    if (!root) return;
    root.visible = !on;
    if (!on) { timeScale = 1; for (const [, f] of figures) f.obj.visible = true; }
    for (const [, f] of figures) if (f.nameTag) f.nameTag.visible = !on;
    for (const t of [...tags, ...gateSprites]) t.visible = !on;
  },
  // The time lapse: the home's people shown round the scene, their clock at `speed` (`without`: left out, as the
  // scene has its own of them). Off: back to their own speed, still there for the scene's last shots.
  live(on, { speed = 1, without = [] } = {}) {
    if (!root) return;
    timeScale = on ? speed : 1;
    if (!on) return;
    root.visible = true;
    for (const [, f] of figures) f.obj.visible = !without.includes(f.id);
  },
  spot(name) {
    const key = name === 'bed' ? 'beds' : name;
    if (!['beds', 'cot', 'altar', 'altarFront'].includes(key)) return null;
    let bay = null;
    scene.traverse((o) => { if (!bay && o.userData?.[key] && o.visible !== false) bay = o; });
    const b = key === 'beds' ? bay?.userData.beds?.[0] : bay?.userData[key];
    if (!b) return null;
    bay.updateMatrixWorld(true);
    return new THREE.Vector3(m(b[0]), m(b[1]), m(b[2])).applyMatrix4(bay.matrixWorld);
  },
};

// (For checking the board from a test page: where cell (x, y) is on screen, and the raid under way.)
if (typeof window !== 'undefined') {
  window.__homeCellScreen = (x, y) => {
    const v = cellToWorld(x, y).project(camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight };
  };
  window.__homeRaid = () => cur?.raid ?? null;
  window.__homeState = () => ({ shown: !!cur, tool: ui.tool, mode: ui.mode });
  window.__homeTap = (x, y) => tap({ x, y });
  window.__homeSkip = (secs) => { for (let t = 0; t < secs; t += 0.1) tick(0.1); };
  window.__homeLife = () => [...figures.values()].filter((f) => f.life).map((f) => ({ id: f.id, at: [f.gx, f.gy], who: f.life.who, act: f.life.act, pose: f.life.pose }));
}
