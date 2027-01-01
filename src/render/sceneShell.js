// Rooms with a roof over them, while a scene is filmed (designer, 2027-01-01: "I do not want the sky visible through the lack
// of roof"). On the board the walls stop at 2.6 m and nothing covers them, so the player can look in; from eye level that
// left the night sky over every room. For as long as a scene is filmed, each building near it has its walls carried up
// to its own ceiling (one storey; a church, a library and a few others taller), a ceiling over it with what holds it up, and,
// in the tall ones, high windows, which is where the sky belongs. docs/EVENT_SCENES.md "A roof over it".
// Seen from above the ceiling isn't there (its faces look down), and nothing here casts a shadow: the scenes keep their light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { m, METERS_PER_CELL } from '../core/scale.js';
import { buildingIds, typeAt } from '../core/buildings.js';
import { terrainify } from './terrain.js';
import { wallEndCode } from './wallEnds.js';
import { tornCeiling, tornEdge } from './clues/skyTorn.js';

// Metres from floor to ceiling, what the ceiling is, and its high windows.
export const ROOMS = {
  home: { h: 3.3, look: 'plaster' },
  church: { h: 8.5, look: 'timber', high: 'lancet' },
  library: { h: 5.6, look: 'panel', high: 'clerestory' },
  market: { h: 4.4, look: 'tile', high: 'clerestory' },
  mansion: { h: 4.4, look: 'panel' },
  hotel: { h: 3.7, look: 'plaster' },
  funeral: { h: 3.7, look: 'panel' },
  bar: { h: 3.4, look: 'timber' },
  curio: { h: 3.4, look: 'timber' },
  outdoor: { h: 3.7, look: 'timber' },
  hospital: { h: 3.3, look: 'tile' },
  pharmacy: { h: 3.3, look: 'tile' },
};
export const roomOf = (type) => ROOMS[type] ?? ROOMS.home;
const LAP = m(0.008);  // each piece of wall runs this far into the next: no pinholes along the joins (the finish is by place, so it doesn't show)
const REACH = 5;       // spaces round a scene whose buildings get theirs

const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function blot(g, r, x, y, size, rgb, a) {
  for (let k = 0; k < 9; k++) {
    const q = size * (0.4 + r() * 0.6), px = x + (r() - 0.5) * size, py = y + (r() - 0.5) * size, gr = g.createRadialGradient(px, py, 0, px, py, q);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.75, `rgba(${rgb},${a * 0.7})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    // (Over the edge of the picture and in again at the other side: it repeats.)
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (px + dx + q < 0 || px + dx - q > 512 || py + dy + q < 0 || py + dy - q > 512) continue; g.save(); g.translate(dx, dy); g.fillStyle = gr; g.fillRect(px - q, py - q, 2 * q, 2 * q); g.restore(); }
  }
}
function grain(g, r, n, a) { for (let k = 0; k < n; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,245,220'},${r() * a})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); } }
function crack(g, r, x, y, n, a) {
  g.strokeStyle = `rgba(20,14,10,${a})`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); let t = r() * 6.3;
  for (let k = 0; k < n; k++) { t += (r() - 0.5) * 1.1; x += Math.cos(t) * 16; y += Math.sin(t) * 16; g.lineTo(x, y); }
  g.stroke();
}
// 512 px over this many metres of ceiling.
const SPAN = { plaster: 9, timber: 4.2, panel: 4.2, tile: 4.2 };
const PAINT = {
  plaster(g, r) {
    g.fillStyle = '#9a9282'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 14; k++) blot(g, r, r() * 512, r() * 512, 90, '60,52,40', 0.05);
    for (const [x, y, s] of [[150, 170, 90], [390, 360, 60]]) { blot(g, r, x, y, s * 0.7, '84,58,30', 0.1); blot(g, r, x, y, s * 0.35, '48,32,18', 0.1); }      // where water came through
    for (let k = 0; k < 7; k++) crack(g, r, 60 + r() * 390, 60 + r() * 390, 9, 0.5);
    for (let k = 0; k < 5; k++) { g.fillStyle = '#4b4034'; g.beginPath(); const x = 130 + r() * 260, y = 120 + r() * 280; for (let q = 0; q < 9; q++) { const t = q / 9 * 6.28, d = 5 + r() * 9; g.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d); } g.fill(); }      // fallen off the laths
    grain(g, r, 5000, 0.1);
  },
  timber(g, r) {
    for (let k = 0; k < 16; k++) {      // boards
      const v = 46 + r() * 22; g.fillStyle = `rgb(${v + 22},${v + 4},${v - 14})`; g.fillRect(0, k * 32, 512, 32);
      for (let q = 0; q < 12; q++) { g.fillStyle = `rgba(${r() < 0.6 ? '15,8,4' : '150,110,70'},${0.06 + r() * 0.14})`; g.fillRect(r() * 300 - 40, k * 32 + r() * 30, 120 + r() * 300, 1); }
      g.fillStyle = 'rgba(8,4,2,.85)'; g.fillRect(0, k * 32, 512, 2.5); g.fillRect((k * 197) % 512, k * 32, 2.5, 32);
    }
    for (let k = 0; k < 4; k++) blot(g, r, r() * 512, r() * 512, 70, '10,8,6', 0.14);
    grain(g, r, 3000, 0.1);
  },
  panel(g, r) {
    g.fillStyle = '#4a3222'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 220; k++) { g.fillStyle = `rgba(${r() < 0.6 ? '12,6,3' : '150,100,60'},${r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 40 + r() * 120, 1.4); }
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {      // sunk panels, a moulding round each
      const s = 512 / 3, X = x * s, Y = y * s;
      g.fillStyle = 'rgba(6,3,2,.62)'; g.fillRect(X + 24, Y + 24, s - 48, s - 48);
      g.strokeStyle = 'rgba(190,140,90,.3)'; g.lineWidth = 3; g.strokeRect(X + 20, Y + 20, s - 40, s - 40); g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeRect(X + 26, Y + 26, s - 52, s - 52); g.strokeRect(X, Y, s, s);
    }
    for (let k = 0; k < 3; k++) blot(g, r, r() * 512, r() * 512, 60, '170,160,140', 0.03);
    grain(g, r, 3000, 0.08);
  },
  tile(g, r) {
    const n = 7, s = 512 / n;      // 60 cm tiles on a metal grid
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
      const gone = (x * 5 + y * 3) % 23 === 4, v = 138 + r() * 18; g.fillStyle = gone ? '#0b0a09' : `rgb(${v},${v},${v - 10})`; g.fillRect(x * s, y * s, s, s);
      if (gone) { g.strokeStyle = 'rgba(70,60,50,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x * s, y * s + 20); g.lineTo(x * s + s, y * s + 46); g.stroke(); } else {
        for (let q = 0; q < 50; q++) { g.fillStyle = 'rgba(40,38,34,.35)'; g.fillRect(x * s + 5 + r() * (s - 10), y * s + 5 + r() * (s - 10), 1.6, 1.6); }
        if (r() < 0.16) { g.save(); g.beginPath(); g.rect(x * s, y * s, s, s); g.clip(); blot(g, r, x * s + s * r(), y * s + s * r(), 34, '92,58,24', 0.2); g.restore(); }
      }
    }
    g.strokeStyle = '#6d6f6c'; g.lineWidth = 4; for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, 512); g.moveTo(0, k * s); g.lineTo(512, k * s); g.stroke(); }
    grain(g, r, 2500, 0.08);
  },
};
// Leaded glass, clouded: the sky is there, dimly, behind it.
function paintLancet(g, r) {
  const c = ['#3a1418', '#16243f', '#1c3324', '#3c2c12', '#241a36', '#1a2c38'];
  g.clearRect(0, 0, 256, 512); g.lineWidth = 3; g.strokeStyle = '#050505';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) {
    const X = x * 43 - (y % 2) * 21, Y = y * 32; g.beginPath(); g.moveTo(X + 21, Y - 16); g.lineTo(X + 43, Y + 16); g.lineTo(X + 21, Y + 48); g.lineTo(X, Y + 16); g.closePath();
    const out = r() < 0.05; g.globalAlpha = out ? 0 : 0.78; g.fillStyle = c[Math.floor(r() * c.length)]; g.fill(); g.globalAlpha = 1; g.stroke();
  }
}
const LOOKS = { timber: { beam: '#33241a', trim: '#2a1d14' }, plaster: { trim: '#7d7668' }, panel: { beam: '#2b1b12', trim: '#3a2618' }, tile: { trim: '#70726e' } };

// `walls()`: what the board drew (board.js `wallLooks`: the edges, and each indoor cell's own finish).
export function createSceneShell({ scene, wallMat, unitBox, grid, toWorld, cellLevel, floor, wallT, walls }) {
  const root = new THREE.Group(); root.name = 'sceneShell'; root.visible = false; scene.add(root);
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), rng(w + h + 7)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const mats = {}, flat = (mat) => { terrainify(mat, { none: true }); return mat; };
  const ceilingMat = (look) => (mats[look] ??= (() => { const map = canvas(512, 512, PAINT[look]); return flat(new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#5a5c62' })); })());
  const trimMat = () => (mats.trim ??= flat(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0c0b0a' })));
  const glassMat = (kind) => (mats[kind] ??= (() => {
    const mat = flat(kind === 'lancet' ? new THREE.MeshBasicMaterial({ map: canvas(256, 512, paintLancet), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })
      : new THREE.MeshBasicMaterial({ color: '#1b2430', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    mat.userData.glass = true; return mat;
  })());
  let at = -1, made = null, on = false, torn = () => [];      // (`torn`: the spaces whose ceiling has a hole in it)

  const ceilingOver = (i, ids, base) => base.get(ids[i]) + floor + m(roomOf(typeAt(grid, i)).h);
  function bases(ids) {
    const base = new Map();
    ids.forEach((id, i) => { if (id >= 0 && grid.cells[i].area === 'indoor') { const { x, y } = grid.coords(i); base.set(id, Math.max(base.get(id) ?? -Infinity, cellLevel(x, y))); } });
    return base;
  }
  // The height (as drawn) of the ceiling over a space; null: it is out of doors.
  function ceilingAt(i) {
    if (!grid.cells[i] || grid.cells[i].area !== 'indoor') return null;
    const ids = buildingIds(grid); return ceilingOver(i, ids, bases(ids));
  }

  function build(cell) {
    drop();
    const ids = buildingIds(grid), base = bases(ids), c0 = grid.coords(cell), near = new Set();
    ids.forEach((id, i) => { const c = grid.coords(i); if (id >= 0 && Math.max(Math.abs(c.x - c0.x), Math.abs(c.y - c0.y)) <= REACH) near.add(id); });
    const indoor = (c) => (grid.inBounds(c.x, c.y) && grid.cells[grid.index(c.x, c.y)].area === 'indoor' && near.has(ids[grid.index(c.x, c.y)]) ? grid.index(c.x, c.y) : -1);
    const { edges, cells } = walls(), rows = [], trims = [], panes = { lancet: [], clerestory: [] }, tops = {}, tint = new THREE.Color();
    const open = new Set(torn()), skies = [];
    const box = (w, h, d, x, y, z, hex, rot = null) => {
      const g = new THREE.BoxGeometry(w, h, d); if (rot) g.applyMatrix4(rot); g.translate(x, y, z); tint.set(hex);
      const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let k = 0; k < n; k++) tint.toArray(col, k * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); trims.push(g);
    };
    // A length of wall: along the edge from `a` to `b`, from `y0` up to `y1`.
    const wall = (e, a, b, y0, y1) => { if (b - a > 1e-5 && y1 - y0 > 1e-5) rows.push({ e, a, b, y0, y1 }); };
    const done = new Set();
    for (const e of edges) {
      const [ca, cb] = grid.edgeCells(e.o, e.x, e.y), ia = indoor(ca), ib = indoor(cb); if (ia < 0 && ib < 0) continue;
      done.add(e.k);
      const tall = Math.max(...[ia, ib].filter((i) => i >= 0).map((i) => ceilingOver(i, ids, base))), from = e.top, L = -0.5 - (e.ends[0]), R = 0.5 + e.ends[1]; if (tall <= from) continue;
      const own = ia >= 0 ? ia : ib, high = (ia < 0 || ib < 0) && roomOf(typeAt(grid, own)).high, dark = LOOKS[roomOf(typeAt(grid, own)).look].trim;
      const put = (along, y, out, w, h, d, hex) => box(e.vertical ? d : w, h, e.vertical ? w : d, e.cx + (e.vertical ? out : along), y, e.cz + (e.vertical ? along : out), hex);
      const holes = high === 'lancet' ? [-1.75, 1.75].map((x) => ({ x: m(x), w: m(1.3), y0: from + m(1), y1: Math.min(tall - m(0.9), from + m(4.6)) }))
        : high ? [-1.6, 1.6].map((x) => ({ x: m(x), w: m(2.3), y0: tall - m(1.35), y1: tall - m(0.4) })) : [];
      if (!holes.length) wall(e, L, R, from, tall);
      else {
        const { y0, y1 } = holes[0]; let a = L;
        wall(e, L, R, from, y0); wall(e, L, R, y1, tall);
        for (const h of holes) {
          wall(e, a, h.x - h.w / 2, y0, y1); a = h.x + h.w / 2;
          const g = new THREE.PlaneGeometry(h.w, y1 - y0); if (e.vertical) g.rotateY(Math.PI / 2); g.translate(e.cx + (e.vertical ? 0 : h.x), (y0 + y1) / 2, e.cz + (e.vertical ? h.x : 0)); panes[high].push(g);
          const t = wallT * 0.9, b = m(0.08);
          if (high === 'lancet') {      // the head of it comes to a point
            const s = new THREE.Shape(), hw = h.w / 2, H = y1 - y0, sp = H - m(1.25);
            s.moveTo(-hw, sp); s.lineTo(-hw, H); s.lineTo(hw, H); s.lineTo(hw, sp); s.quadraticCurveTo(hw, H - m(0.45), 0, H - m(0.06)); s.quadraticCurveTo(-hw, H - m(0.45), -hw, sp);
            const q = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -t / 2), k = mergeable(q, '#8d8672'); if (e.vertical) k.rotateY(Math.PI / 2);
            k.translate(e.cx + (e.vertical ? 0 : h.x), y0, e.cz + (e.vertical ? h.x : 0)); trims.push(k);
            put(h.x, (y0 + y1) / 2, 0, b * 0.7, y1 - y0, t * 0.4, '#1a1815'); put(h.x, y0 + m(0.05), 0, h.w, m(0.1), wallT * 1.5, '#8d8672');
          } else {
            for (const x of [-0.5, -1 / 6, 1 / 6, 0.5]) put(h.x + x * (h.w - b), (y0 + y1) / 2, 0, b, y1 - y0, t, dark);
            for (const y of [y0 + b / 2, y1 - b / 2]) put(h.x, y, 0, h.w, b, t, dark);
          }
        }
        wall(e, a, R, y0, y1);
      }
      if (e.type === 'window') put(0, from + m(0.05), 0, 1 - m(0.7), m(0.1), wallT * 1.06, e.frame);      // the head of the glass
      // A cornice where it meets each ceiling.
      for (const [i, s] of [[ia, -1], [ib, 1]]) if (i >= 0) put(0, ceilingOver(i, ids, base) - m(0.07), s * (wallT / 2 + m(0.05)), 1, m(0.14), m(0.1), LOOKS[roomOf(typeAt(grid, i)).look].trim);
    }
    // Where there is no wall: a drop from the higher ceiling to the lower, or over the open side of a room.
    const over = (i) => (i >= 0 ? ceilingOver(i, ids, base) : null);
    for (let i = 0; i < ids.length; i++) {
      const { x, y } = grid.coords(i); if (indoor({ x, y }) < 0) continue;
      for (const [o, ex, ey] of [['v', x, y], ['v', x + 1, y], ['h', x, y], ['h', x, y + 1]]) {
        const k = `${o}:${ex},${ey}`; if (done.has(k) || edges.some((e) => e.o === o && e.x === ex && e.y === ey)) continue;
        done.add(k);
        const [ca, cb] = grid.edgeCells(o, ex, ey), A = over(indoor(ca)), B = over(indoor(cb)), p = toWorld(x, y), mine = over(i);
        const y0 = A !== null && B !== null ? Math.min(A, B) : mine - m(0.7), y1 = Math.max(A ?? mine, B ?? mine); if (y1 - y0 < 1e-4) continue;
        const f = cells.get(i) ?? { colour: '#8a8272', tex: 3 }, vertical = o === 'v';
        rows.push({ e: { vertical, cx: vertical ? p.x + (ex - x - 0.5) : p.x, cz: vertical ? p.z : p.z + (ey - y - 0.5), neg: f, pos: f, end: f }, a: -0.5, b: 0.5, y0, y1 });
      }
      // The ceiling, and what holds it up.
      const room = roomOf(typeAt(grid, i)), look = LOOKS[room.look], p = toWorld(x, y), h = over(i), holed = open.has(i), g = (holed ? withHole() : new THREE.PlaneGeometry(1, 1)).rotateX(Math.PI / 2).translate(p.x, h, p.z), uv = g.attributes.uv, q = g.attributes.position;
      if (holed) skies.push([p.x, h, p.z]);
      for (let k = 0; k < uv.count; k++) uv.setXY(k, q.getX(k) * METERS_PER_CELL / SPAN[room.look], q.getZ(k) * METERS_PER_CELL / SPAN[room.look]);
      (tops[room.look] ??= []).push(g);
      if (look.beam) {
        const big = room.h > 7, b = m(big ? 0.34 : 0.2), deep = m(big ? 0.45 : 0.22);
        for (const s of [-0.25, 0.25]) {
          const drop1 = big ? m(1.5) : 0; box(1, deep, b, p.x, h - deep / 2 - drop1, p.z + s, look.beam);      // (a church's ties hang below its roof, on posts)
          if (big) { box(b * 0.8, drop1, b * 0.8, p.x, h - drop1 / 2, p.z + s, look.beam); for (const t of [-1, 1]) box(m(0.2), m(2.2), m(0.2), p.x + t * m(0.8), h - m(0.78), p.z + s, look.beam, new THREE.Matrix4().makeRotationZ(t * 0.85)); }
        }
      }
      if (room.look === 'tile' && !holed) { box(m(1.2), m(0.09), m(0.34), p.x + m(0.6), h - m(0.05), p.z + m(0.9), '#8f928c'); box(m(1.06), m(0.02), m(0.24), p.x + m(0.6), h - m(0.1), p.z + m(0.9), '#c9cbc2'); }      // strip lights, dead
      if (room.look === 'plaster' && !holed) { const r = new THREE.CylinderGeometry(m(0.34), m(0.42), m(0.05), 14); trims.push(mergeable(r.translate(p.x, h - m(0.025), p.z), look.trim)); }      // a plaster rose
    }
    made = { meshes: [] };
    const add = (o) => { o.castShadow = false; o.raycast = o.userData.solid ? o.raycast : () => {}; made.meshes.push(o); root.add(o); return o; };
    const n = rows.length;
    if (n) {
      const g = unitBox.clone(), buf = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); g.setAttribute(k, a); return a.array; };
      const neg = buf('aWallTex', 1), pos = buf('aPosTex', 1), cn = buf('aNegColor', 3), cp = buf('aPosColor', 3), ce = buf('aEndColor', 3), en = buf('aEnd', 2);
      const mesh = new THREE.InstancedMesh(g, wallMat, n), mx = new THREE.Matrix4(), q = new THREE.Quaternion();
      rows.forEach(({ e, a, b, y0, y1 }, k) => {
        const mid = (a + b) / 2, len = b - a;
        mesh.setMatrixAt(k, mx.compose(new THREE.Vector3(e.cx + (e.vertical ? 0 : mid), y0 - LAP, e.cz + (e.vertical ? mid : 0)), q, e.vertical ? new THREE.Vector3(wallT, y1 - y0 + 2 * LAP, len + 2 * LAP) : new THREE.Vector3(len + 2 * LAP, y1 - y0 + 2 * LAP, wallT)));
        tint.set(e.neg.colour).toArray(cn, k * 3); tint.set(e.pos.colour).toArray(cp, k * 3); tint.set(e.end.colour).toArray(ce, k * 3);
        neg[k] = e.neg.tex; pos[k] = e.pos.tex; en[k * 2] = e.end.tex; en[k * 2 + 1] = wallEndCode(e.vertical, a <= -0.5 + 1e-6 && !(e.ends?.[0] > 0), b >= 0.5 - 1e-6 && !(e.ends?.[1] > 0), !!e.k);
      });
      mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.userData.solid = true; add(mesh);
    }
    for (const [look, gs] of Object.entries(tops)) add(new THREE.Mesh(mergeGeometries(gs), ceilingMat(look)));
    if (trims.length) add(new THREE.Mesh(mergeGeometries(trims.map((g) => (g.index ? g.toNonIndexed() : g))), trimMat()));
    for (const [kind, gs] of Object.entries(panes)) if (gs.length) add(new THREE.Mesh(mergeGeometries(gs), glassMat(kind))).renderOrder = 3;
    for (const [x, y, z] of skies) for (const o of tornCeiling(flat)) { o.geometry.scale(m(1), m(1), m(1)).translate(x, y, z); add(o); }
    for (const o of made.meshes) if (!o.userData.solid) o.userData.seeThrough = true;      // (play.js piecesNear: nothing up there hides anybody)
    at = cell; made.rev = walls().rev; made.torn = torn().join();
  }
  // A space's ceiling, with the roof gone over the middle of it (Torn Open From Above).
  function withHole() {
    const s = new THREE.Shape([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
    s.holes.push(new THREE.Path(tornEdge().map(([x, z]) => new THREE.Vector2(m(x), m(z))))); return new THREE.ShapeGeometry(s);
  }
  const stale = () => made?.rev !== walls().rev || made.torn !== torn().join();
  function mergeable(g, hex) {
    const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, col = new Float32Array(n * 3), t = new THREE.Color(hex);
    for (let k = 0; k < n; k++) t.toArray(col, k * 3);
    q.deleteAttribute('uv'); q.setAttribute('color', new THREE.BufferAttribute(col, 3)); return q;
  }
  function drop() { for (const o of made?.meshes ?? []) { root.remove(o); o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } made = null; at = -1; }
  return {
    ceilingAt,
    // tornAt(() => [spaces]): where the roof has been torn open.
    tornAt(fn) { torn = fn; },
    enter(cell) { on = true; if (at !== cell || stale()) build(cell); root.visible = true; },
    leave() { on = false; root.visible = false; drop(); },
    // (The board was drawn again in the middle of it: a door went, a light came on.)
    tick() { if (on && stale()) build(at); },
    get on() { return on; },
  };
}
