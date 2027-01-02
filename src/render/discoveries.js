// Discoveries: how a cell changes when evidence is found there.
//
// An Observation leaves its clue (render/clues.js: a ground stain and a placeholder prop whose one wrong detail
// moves, until the Blender models come; docs/EVIDENCE_ART.md). Attack cards leave a mark painted onto the cell.
// A Lair transforms its cell for good: an opened grave, a cave mouth, a scorched transformation site, a ritual
// circle, a ruin, a wrecked room, a pit of darkness, each with a coloured glow. The Initiative spawn marker lives
// here too.
//
// update(list): list = [{ cell, visual, lair, kind, code, from }] (the evidence found so far; cell: where its picture
// is, from: where it was found, if that's elsewhere: a trail of marks leads from there, game/cluePlaces.js).
// Each visual is drawn once into a canvas texture and shared.
//
// Where a clue stands (designer, 2026-12-17: clues only where they make sense): one that belongs on a door, a wall
// or a window dresses the board's own (game/cluePlaces.js anchorOf picks which side of the cell), at true size, and
// follows the door's leaf as the board draws it (render/board.js doorShown). One that points somewhere (to the
// water, to a front door) turns to face it. The rest stand in the middle of the space, as before.
import * as THREE from 'three';
import { m, METERS_PER_CELL } from '../core/scale.js';
import { edgeKey, isDoor, streetMask } from '../core/state.js';
import { BUILDING_TYPES, typeAt } from '../core/buildings.js';
import { DOOR_H, DOOR_W, INSET, SUB_LOOK, WALL_FULL, WALL_T } from '../app/config.js';
import { anchorOf, sidesOf } from '../game/cluePlaces.js';
import { CLUES, createClueKit, buildClue } from './clues.js';
import { drape } from './clues/relief.js';
import { holes } from './brokenGlass.js';
import { cellLevel, terrainHeight } from './terrain.js';
import { CURB, layout } from './street.js';

const S = 256; // decal texture size

// --- decal painters (canvas 2D, centre = cell centre) ---------------------------
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
export const PAINT = {
  scattered(g, r) {
    // Dropped belongings: a shoe, a torn bag, papers.
    g.fillStyle = 'rgba(230,225,210,0.8)';
    for (let k = 0; k < 6; k++) { g.save(); g.translate(40 + r() * 170, 40 + r() * 170); g.rotate(r() * 6); g.fillRect(-10, -14, 20, 28); g.restore(); }
    g.fillStyle = 'rgba(60,40,30,0.9)'; g.beginPath(); g.ellipse(160, 90, 22, 10, 0.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(40,60,90,0.9)'; g.fillRect(80, 150, 40, 30);
  },
  bones(g, r) {
    g.fillStyle = 'rgba(230,222,200,0.95)';
    for (let k = 0; k < 7; k++) {
      g.save(); g.translate(50 + r() * 156, 50 + r() * 156); g.rotate(r() * 6.3);
      g.fillRect(-20, -3, 40, 6);
      for (const e of [-20, 20]) { g.beginPath(); g.arc(e, -3, 5, 0, 7); g.arc(e, 3, 5, 0, 7); g.fill(); }
      g.restore();
    }
  },
  cracks(g, r) {
    g.strokeStyle = 'rgba(10,8,6,0.95)'; g.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      let x = 128, y = 128, a = (k / 5) * 6.3 + r();
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 8; s++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 15; y += Math.sin(a) * 15; g.lineTo(x, y); }
      g.stroke();
    }
  },
  puddles(g, r) {
    g.fillStyle = 'rgba(40,70,90,0.65)';
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(50 + r() * 156, 50 + r() * 156, 18 + r() * 22, 10 + r() * 12, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(180,210,230,0.5)'; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(60 + r() * 136, 60 + r() * 136, 12, 6, 0, 0, 7); g.stroke(); }
  },
  whispers(g, r) {
    g.fillStyle = 'rgba(200,210,255,0.55)';
    g.font = 'italic 22px Georgia, serif';
    const words = ['help', 'stay', 'below', 'listen', 'go', 'mine'];
    for (let k = 0; k < 7; k++) { g.save(); g.translate(30 + r() * 180, 40 + r() * 180); g.rotate((r() - 0.5) * 1.2); g.fillText(words[k % words.length], 0, 0); g.restore(); }
  },
  blood(g, r, a = 0.9) {
    g.fillStyle = `rgba(110,8,14,${a})`;
    g.beginPath(); g.ellipse(128, 128, 60, 42, r(), 0, 7); g.fill();
    for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(128 + (r() - 0.5) * 200, 128 + (r() - 0.5) * 200, 3 + r() * 9, 0, 7); g.fill(); }
  },
  shadow(g, r) {
    const gr = g.createRadialGradient(128, 128, 20, 128, 128, 126);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(0,0,0,0.9)';
    for (let k = 0; k < 6; k++) { g.save(); g.translate(128, 128); g.rotate(k + r()); g.beginPath(); g.ellipse(70, 0, 50, 8, 0, 0, 7); g.fill(); g.restore(); }
  },
  struggle(g, r) {
    PAINT.blood(g, r, 0.6);
    g.strokeStyle = 'rgba(40,20,15,0.8)'; g.lineWidth = 6; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(60 + r() * 40, 60 + r() * 140); g.lineTo(150 + r() * 60, 60 + r() * 140); g.stroke(); }
  },
  psychic(g) {
    g.strokeStyle = 'rgba(120,150,255,0.75)';
    for (let k = 0; k < 7; k++) { g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 14 + k * 16, k * 0.7, k * 0.7 + 4.2); g.stroke(); }
  },
  ectoplasm(g, r) {
    g.fillStyle = 'rgba(120,255,160,0.55)';
    g.beginPath(); g.ellipse(128, 128, 70, 45, r(), 0, 7); g.fill();
    for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(128 + (r() - 0.5) * 190, 128 + (r() - 0.5) * 190, 5 + r() * 10, 0, 7); g.fill(); }
  },
  // --- lairs (painted under their 3D pieces) ---
  scorched(g, r) {
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, 'rgba(5,3,2,0.97)'); gr.addColorStop(0.7, 'rgba(25,15,8,0.85)'); gr.addColorStop(1, 'rgba(25,15,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    PAINT.bones(g, r);
    g.fillStyle = 'rgba(90,60,40,0.9)';
    for (let k = 0; k < 5; k++) { g.save(); g.translate(60 + r() * 136, 60 + r() * 136); g.rotate(r() * 6); g.fillRect(-16, -5, 32, 10); g.restore(); }
  },
  grave(g, r) {
    g.fillStyle = 'rgba(60,42,28,0.95)';
    g.beginPath(); g.ellipse(128, 128, 110, 80, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(5,4,3,1)'; g.fillRect(88, 70, 80, 120);
    void r;
  },
  cave(g, r) {
    g.fillStyle = 'rgba(40,60,40,0.85)';
    for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(30 + r() * 196, 30 + r() * 196, 10 + r() * 22, 0, 7); g.fill(); }
    PAINT.puddles(g, r);
  },
  ritual(g) {
    g.strokeStyle = 'rgba(255,60,40,0.95)'; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke();
    g.beginPath(); g.arc(128, 128, 84, 0, 7); g.stroke();
    g.beginPath();
    for (let k = 0; k <= 5; k++) { const a = -Math.PI / 2 + (k * 2 * 2 * Math.PI) / 5; const x = 128 + Math.cos(a) * 84, y = 128 + Math.sin(a) * 84; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  },
  ruin(g, r) { PAINT.blood(g, r, 0.8); PAINT.cracks(g, r); },
  room(g, r) { PAINT.scattered(g, r); PAINT.cracks(g, r); PAINT.whispers(g, r); },
  pit(g) {
    const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.92)'); gr.addColorStop(1, 'rgba(10,0,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  },
  // Initiative: where the monster will rise.
  spawn(g) {
    g.strokeStyle = 'rgba(255,40,30,1)'; g.lineWidth = 7;
    g.beginPath(); g.arc(128, 128, 110, 0, 7); g.stroke();
    g.setLineDash([14, 10]); g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 88, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,60,40,0.95)'; g.font = 'bold 84px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('☠', 128, 132);
  },
  sigil(g) { PAINT.ritual(g); },
  // The Ossuary (Lair; the Ankou first): skulls and long bones stacked in an arched niche, candle stubs before it.
  ossuary(g, r) {
    g.fillStyle = 'rgba(40,34,28,0.92)'; g.beginPath(); g.moveTo(40, 230); g.lineTo(40, 100); g.arc(128, 100, 88, Math.PI, 0); g.lineTo(216, 230); g.fill();
    g.strokeStyle = 'rgba(200,190,160,0.9)'; g.lineWidth = 7; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) { const y = 190 + (k % 3) * 12; g.beginPath(); g.moveTo(58 + (k > 2 ? 70 : 0), y); g.lineTo(128 + (k > 2 ? 70 : 0), y + (r() - 0.5) * 6); g.stroke(); }
    for (const [x, y] of [[84, 160], [128, 156], [172, 160], [106, 120], [150, 120], [128, 84]]) {
      g.fillStyle = 'rgba(225,215,185,0.95)'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill();
      g.fillStyle = 'rgba(20,14,10,0.95)'; g.beginPath(); g.arc(x - 5, y - 1, 4, 0, 7); g.arc(x + 5, y - 1, 4, 0, 7); g.fill();
      g.fillRect(x - 1.5, y + 4, 3, 4);
    }
    g.fillStyle = 'rgba(240,230,200,0.9)'; for (const x of [70, 186]) g.fillRect(x - 4, 236, 8, 14);
  },
  // The Impossible Labyrinth (Shambler's Lair): a door into geometry that folds in on itself.
  labyrinth(g) {
    g.strokeStyle = 'rgba(170,120,255,0.85)'; g.lineWidth = 4;
    for (let k = 0; k < 6; k++) {
      const s0 = 24 + k * 18;
      g.save(); g.translate(128, 128); g.rotate(k * 0.26);
      g.strokeRect(-s0, -s0, s0 * 2, s0 * 2);
      g.restore();
    }
    g.fillStyle = 'rgba(10,6,18,0.95)'; g.fillRect(112, 96, 32, 56);                               // the door
    g.strokeStyle = 'rgba(90,230,170,0.8)'; g.lineWidth = 2; g.strokeRect(112, 96, 32, 56);
  },
};
// Which looks glow (additive, unlit) rather than stain the ground.
const GLOWS = new Set(['psychic', 'ectoplasm', 'whispers', 'ritual', 'spawn', 'labyrinth']);
const glows = (visual) => GLOWS.has(visual) || !!CLUES[visual]?.glow;
// Lair glow colours.
const LAIR_GLOW = { scorched: '#ff6a20', grave: '#7aff9a', cave: '#4ab0ff', ritual: '#ff2a1a', ruin: '#c01020', room: '#b080ff', pit: '#6a20c0', labyrinth: '#8a40ff', ossuary: '#e8dcb0' };

export function createDiscoveries(parent, { cellToWorld, cellTop, terrainify, doorShown = new Map(), wallShown = { h: 0 }, onClear = () => {} }) {
  const root = new THREE.Group(), trails = new THREE.Group();      // (`trails`: a player's aid, not in a scene)
  root.add(trails);
  root.name = 'discoveries';
  parent.add(root);
  const textures = {};
  const texFor = (visual) => {
    if (!textures[visual]) {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      (CLUES[visual]?.paint ?? PAINT[visual] ?? PAINT.sigil)(c.getContext('2d'), rng(visual.length * 7919 + visual.charCodeAt(0)));
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      textures[visual] = t;
    }
    return textures[visual];
  };
  const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lit = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const mats = {
    dirt: lit('#4a3524'), stone: lit('#7c7d78'), rock: lit('#4e554c'), wood: lit('#4a2f1c'), wax: new THREE.MeshBasicMaterial({ color: '#efe6cc' }),
    flame: new THREE.MeshBasicMaterial({ color: '#ffb040' }), black: new THREE.MeshBasicMaterial({ color: '#030303' }),
  };
  for (const mat of Object.values(mats)) terrainify(mat, { instance: true });
  const clueKit = createClueKit(terrainify, { lazy: true });
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  const acted = new Set();   // (being found just now: stage())
  let items = []; // { key, group, anim? }
  const box = (mat, w, h, d, x, y, z, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(m(w), m(h), m(d)), mat);
    o.position.set(m(x), m(y) + m(h) / 2, m(z)); o.rotation.set(0, ry, rz);
    o.castShadow = true; o.raycast = () => {};
    return o;
  };
  // The 3D pieces a Lair adds on top of its painted ground.
  const LAIR_PROPS = {
    grave: (g) => {
      g.add(box(mats.dirt, 1.6, 0.7, 2.4, 2.2, 0, 0.2, 0.2));        // heaped earth
      g.add(box(mats.stone, 0.9, 1.1, 0.25, -1.9, 0, -1.8, 0.3, 1.2)); // toppled headstone
      g.add(box(mats.wood, 0.7, 0.12, 2.0, -0.2, 0.05, 2.3, 0.7));    // splintered coffin lid
    },
    cave: (g) => {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(m(2.6), 0), mats.rock);
      mound.scale.set(1.2, 0.75, 1); mound.position.set(0, m(0.6), m(-0.8)); mound.castShadow = true; mound.raycast = () => {};
      g.add(mound);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(m(1.1), 16, 0, Math.PI), mats.black);
      mouth.position.set(0, m(0.02), m(1.15)); mouth.raycast = () => {};
      g.add(mouth);
    },
    scorched: (g) => {
      for (let k = 0; k < 5; k++) g.add(box(mats.wood, 0.15, 1.6 - k * 0.2, 0.15, Math.cos(k * 1.3) * 2.2, 0, Math.sin(k * 1.3) * 2.2, 0, (k - 2) * 0.3));
    },
    ritual: (g) => {
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
        const x = Math.cos(a) * 2.4, z = Math.sin(a) * 2.4;
        g.add(box(mats.wax, 0.12, 0.35, 0.12, x, 0, z));
        const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffa040', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        f.position.set(m(x), m(0.48), m(z)); f.scale.setScalar(m(0.45)); f.raycast = () => {};
        g.add(f);
      }
    },
    ruin: (g) => {
      g.add(box(mats.stone, 1.4, 1.6, 0.5, -2.0, 0, -1.6, 0.2));
      g.add(box(mats.stone, 0.9, 0.9, 0.9, 1.8, 0, 1.4, 0.7, 0.3));
      g.add(box(mats.stone, 2.2, 0.4, 0.6, 0.6, 0, -2.4, -0.3));
    },
    room: (g) => {
      g.add(box(mats.wood, 0.6, 0.45, 0.6, -1.6, 0, 1.2, 0.4, 1.4));   // overturned chair
      g.add(box(mats.wood, 1.6, 0.08, 0.9, 1.4, 0, -1.0, -0.6, 0.5));  // tipped table top
    },
    pit: () => {},
  };

  // What the clue on space d.cell leans on: a side of the space ({ side, o, x, y, type, dx, dy }: the edge, and the
  // step out through it), or the way it points ({ toward: { dx, dy } }), or nothing.
  function anchorFor(d) {
    const def = CLUES[d.visual];
    if (!grid || d.lair || !def) return null;
    let a = d.code ? anchorOf(grid, { kind: d.kind ?? 'observation', code: d.code }, d.cell) : null;
    if (!a && def.lean) a = sidesOf(grid, d.cell).find((s) => s.type === def.lean) ?? null;   // a clock stands against a wall if it can
    return a;
  }

  function build(d) {
    const g = new THREE.Group();
    const lair = d.lair;
    const size = lair ? 1.25 : d.visual === 'spawn' ? 0.95 : 0.9;
    const glow = glows(d.visual);
    const mat = new THREE.MeshBasicMaterial({
      map: texFor(d.visual), transparent: true, depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    if (!glow) mat.color.setScalar(0.75); // stains sit in the night's dimness
    terrainify(mat, { centre: true });
    const decal = new THREE.Mesh(decalGeo, mat);
    decal.scale.setScalar(size);
    decal.position.y = 0.012 + (lair ? 0.002 : 0);
    decal.renderOrder = 2;
    decal.raycast = () => {};
    g.add(decal);
    const anim = { decal, visual: d.visual, phase: (d.cell * 1.37) % 6.28 };
    // The space is turned so the clue faces what it leans on: the edge it stands against is at its local -z (the
    // top of its ground stain), or the way it points is its local +x.
    const anchor = anchorFor(d);
    const edge = anchor?.side ? anchor : null;
    if (edge) g.rotation.y = Math.atan2(-edge.dx, -edge.dy);
    else if (d.pond) { const a = cellXY(d.pond.from), b = cellXY(d.cell); g.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]); }     // (over its spaces, from where they come to it)
    else if (anchor?.toward) g.rotation.y = Math.atan2(-anchor.toward.dy, anchor.toward.dx);
    // Tracks on a street run along it (north-south when only those ends are open).
    else if (CLUES[d.visual]?.along && grid?.cells[d.cell]?.sub === 'street') {
      const { x, y } = grid.coords(d.cell), mask = streetMask(grid, x, y);
      const up = (mask & 5) && !(mask & 10), open = (bit) => (mask & bit) !== 0;
      if (up) g.rotation.y = Math.PI / 2;
      if (CLUES[d.visual].tail && (up ? !open(4) : !open(8))) g.rotation.y += Math.PI;      // (the way its tail lies, the road must go on)
    }
    // At the back of a sidewalk: a side of the street where the road doesn't go on, best with no window or door behind (`byDoor`: there is one). At a crossing, across a corner.
    let byDoor = false;
    if (CLUES[d.visual]?.curb && grid?.cells[d.cell]?.sub === 'street') {
      const { x, y } = grid.coords(d.cell), mask = streetMask(grid, x, y), worth = (t) => (!t || t === 'wall' ? 0 : isDoor(t) ? 2 : 1);      // (north first, where the board is usually seen from)
      const shut = sidesOf(grid, d.cell).filter((_, n) => !(mask & (1 << n))).sort((p, q) => worth(p.type) - worth(q.type))[0];
      g.rotation.y = shut ? Math.atan2(-shut.dx, -shut.dy) : Math.PI / 4; byDoor = !!shut && isDoor(shut.type);
    }
    const cellOf = (i) => (grid && i >= 0 && i < grid.cells.length ? grid.cells[i] : null);
    const ctx = { indoor: cellOf(d.cell)?.area === 'indoor', edge: edge?.type ?? null, door: !!edge && isDoor(edge.type), toward: !!anchor?.toward, sub: cellOf(d.cell)?.sub ?? null, floor: (grid && BUILDING_TYPES[typeAt(grid, d.cell)]?.floor) ?? cellOf(d.cell)?.sub ?? null };
    ctx.byDoor = byDoor;
    ctx.wallLook = wallShown.look?.(d.cell);      // (the finish of this room's walls)
    if (d.pond) { ctx.long = d.pond.cells.length; anim.pond = d.pond.cells; decal.visible = false; }
    ctx.floorTint = SUB_LOOK[ctx.floor]?.unlit;
    // In a corner: which way along the wall the other one is (its local x), and what that is.
    if (edge?.turn) { ctx.corner = Math.round(edge.turn.dx * Math.cos(g.rotation.y) - edge.turn.dy * Math.sin(g.rotation.y)); ctx.side = edge.turn.type; }
    let beyond = -1;
    if (edge) {
      const [a, b] = grid.edgeCells(edge.o, edge.x, edge.y);
      const other = edge.side === 'n' || edge.side === 'w' ? a : b;   // the space beyond the edge
      ctx.beyondIndoor = grid.inBounds(other.x, other.y) && grid.cells[grid.index(other.x, other.y)].area === 'indoor';
      ctx.variant = wallShown.windows?.get(edgeKey(edge.o, edge.x, edge.y));   // a window's bars
      if (grid.inBounds(other.x, other.y)) beyond = grid.index(other.x, other.y);
      // The door's hinge jamb, along the edge (the board hangs every leaf on its west or north jamb), in metres.
      ctx.hingeX = (edge.side === 'n' || edge.side === 'e' ? -1 : 1) * (DOOR_W / 2) * METERS_PER_CELL;
      ctx.latchX = -ctx.hingeX;
      ctx.doorLook = doorShown.get(edgeKey(edge.o, edge.x, edge.y))?.look;      // (what it is made of: render/doorSkin.js)
      ctx.face = ctx.hingeX < 0 ? 1 : -1;   // which face of the leaf (its local z) looks into this space
    }
    const clue = !lair && buildClue(clueKit, d.visual, ctx);
    if (clue) {
      g.add(clue.group);
      anim.prop = clue.group; anim.clueTick = clue.tick; anim.ctx = clue.ctx;
      if (edge) {
        clue.group.position.z = -0.5;   // on the edge itself
        anim.edgeKey = edgeKey(edge.o, edge.x, edge.y);
        anim.edgeFloor = wallShown.floor ? wallShown.floor(edge.o, edge.x, edge.y) : null;
        anim.swingSign = edge.side === 'n' || edge.side === 'w' ? 1 : -1;   // a positive swing opens into the east/south space
      }
      anim.anchored = !!edge; anim.beyond = beyond; anim.side = edge?.side;
    }
    if (lair) {
      LAIR_PROPS[d.visual]?.(g);
      // A lasting glow over the lair, in its colour.
      const halo = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({
        map: glowTex, color: LAIR_GLOW[d.visual] ?? '#ff4030', transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      terrainify(halo.material, { centre: true });
      halo.scale.setScalar(2.1);
      halo.position.y = 0.02;
      halo.renderOrder = 3;
      halo.raycast = () => {};
      g.add(halo);
      anim.halo = halo;
    }
    // The shader stands every piece on its space's ground level, which the CPU's bounds don't know: on a lowered or
    // raised space a tall piece would be culled while in plain view. A few found clues cost nothing to draw anyway.
    g.traverse((o) => { o.frustumCulled = false; });
    return { group: g, anim };
  }

  function update(list) {
    const want = new Map(list.filter((d) => d.lair || !CLUES[d.visual]?.passing).map((d) => [`${d.cell}:${d.visual}:${d.lair ? 1 : 0}`, d]));
    items = items.filter((it) => {
      if (want.has(it.key)) return true;
      root.remove(it.group);
      if (it.trail) trails.remove(it.trail);
      return false;
    });
    const have = new Set(items.map((it) => it.key));
    for (const [key, d] of want) {
      if (have.has(key)) continue;
      const { group, anim } = build(d);
      items.push({ key, group, anim, cell: d.cell, trail: d.from >= 0 && d.from !== d.cell ? buildTrail(d.from, d.cell, anim) : null });
    }
    for (const it of items) if (it.anim.ctx) it.anim.ctx.cut = !!want.get(it.key).cut;      // (the roots, cut down)
    // Several finds on one cell sit side by side, slightly apart.
    const perCell = new Map();
    const perCellCount = new Map();
    for (const it of items) perCellCount.set(it.cell, (perCellCount.get(it.cell) ?? 0) + 1);
    for (const it of items) {
      const n = perCell.get(it.cell) ?? 0;
      perCell.set(it.cell, n + 1);
      place(it, n ? [[0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]][(n - 1) % 3] : [0, 0], perCellCount.get(it.cell) > 1);
    }
    makeRoom();
  }
  // The furniture where some clues stand makes way for them (CLUES `clears`).
  function makeRoom() {
    const spots = [];
    for (const { anim, group: g } of [...items, ...acted]) {
      const sin = Math.sin(g.rotation.y), cos = Math.cos(g.rotation.y);
      for (const [x, z, r] of CLUES[anim.visual]?.clears?.(anim.ctx) ?? []) { const X = m(x), Y = m(z) - (anim.edgeKey ? 0.5 : 0); spots.push({ x: g.position.x + X * cos + Y * sin, z: g.position.z + Y * cos - X * sin, r: m(r) }); }
    }
    onClear(spots);
  }
  function place(it, off, shared) {
    const p = cellToWorld(...cellXY(it.cell)), pond = it.anim.pond;
    if (pond) p.add(cellToWorld(...cellXY(pond[0]))).add(cellToWorld(...cellXY(pond.at(-1)))).sub(cellToWorld(...cellXY(it.cell))).multiplyScalar(0.5);
    it.group.position.set(p.x, cellTop(it.cell), p.z);
    it.anim.decal.position.x = off[0]; it.anim.decal.position.z = off[1];
    // A clue sharing its cell stands smaller, so the pieces don't run into each other; one on a door, a wall or a
    // window is at true size, to fit them.
    // What hangs on a door or wall stands on that edge's floor, at its final height (render/board.js).
    if (it.anim.edgeFloor != null) {
      const y = (it.anim.edgeFloor - it.group.position.y) * METERS_PER_CELL;
      it.anim.ctx.wall.position.y = y; it.anim.ctx.leaf.position.y = y;
      const level = (cell) => { const { x, y: row } = grid.coords(cell); return cellLevel(x, row); };
      // (Off the edge of the map, the land goes on: render/board.js.)
      const [ox, oy] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[it.anim.side] ?? [0, 0], own = grid.coords(it.cell);
      it.anim.bank = Math.max(0, (it.anim.beyond >= 0 ? level(it.anim.beyond) : cellLevel(own.x + ox, own.y + oy)) - level(it.cell)) * METERS_PER_CELL;
    }
    if (it.anim.prop && !it.anim.anchored) {
      it.anim.prop.position.set(off[0], 0, off[1]);
      it.anim.prop.scale.setScalar(pond || (CLUES[it.anim.visual]?.full && !shared) ? 1 : shared ? 0.55 : 0.8);
    }
    if (!it.group.parent) root.add(it.group);
    if (it.trail && !it.trail.parent) trails.add(it.trail);
    it.group.traverse((o) => { if (o.userData.drape) drape(o, o.userData.drape === 'beyond' ? groundBeyond(it) : pond ? groundOver(it) : tileGround(it.cell)); });
  }
  // A clue as it is being found (src/play/findSights.js), for as long as its scene lasts. `show`: what its picture lets the
  // scene set, and its `frame`, what somebody finding it faces: the 'wall' it is on, the 'leaf' of its door as it hangs, or
  // the way its 'trail' goes. at(x, z): the world point x metres to their right, z metres back from it, whoever faces it
  // (or, on a trail, from the middle of the space); face: the way they look. null: there's nothing here for it to be at.
  const hinge = new THREE.Vector3();
  function stage(d) {
    const { group, anim } = build(d), it = { cell: d.cell, group, anim }, show = anim.ctx?.show, frame = show?.frame ?? 'wall';
    const drop = () => { if (acted.delete(it)) makeRoom(); root.remove(group); group.traverse((o) => { if (o.isMesh && o !== anim.decal) { o.geometry.dispose(); o.material.dispose?.(); } }); anim.decal.material.dispose(); };
    if (!show || (frame !== 'trail' && !anim.edgeKey && !show.stands)) {     // (`stands`: with no wall to be on, it stands in the middle)
      drop(); return null; }
    place(it, [0, 0], false);
    if (CLUES[d.visual].passing) anim.decal.visible = false;
    let yaw = group.rotation.y;
    const from = group.position.clone();
    if (frame === 'trail') yaw += (show.way ?? 0) - Math.PI / 2;      // (`way`: how far round from its own x axis the trail goes)
    else if (frame === 'leaf') {
      follow(anim);
      const leaf = anim.ctx.leaf;
      if (!leaf.visible) { drop(); return null; }
      leaf.updateWorldMatrix(true, false);
      const y = from.y;
      root.worldToLocal(from.copy(leaf.localToWorld(hinge.set(show.reach, 0, 0)))).y = y;
      yaw += leaf.rotation.y + (anim.ctx.face < 0 ? Math.PI : 0);
    } else if (anim.edgeKey) from.add(new THREE.Vector3(-Math.sin(yaw) / 2, 0, -Math.cos(yaw) / 2));
    acted.add(it);
    makeRoom();
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    let ground = null;
    return {
      show, face: yaw + Math.PI, beyond: anim.beyond ?? -1,      // (`beyond`: the space on the other side of its edge)
      // How far the clue's ground is above the smooth land there, metres: whoever acts on it stands on that (a deep pond's spaces).
      rise(x, z) { if (!anim.pond) return 0; ground ??= groundOver(it); const p = this.at(x, z); return Math.max(0, ground(p.x, p.z) - terrainHeight(p.x, p.z)) * METERS_PER_CELL; },
      at(x, z) { const X = m(x), Z = m(z); return from.clone().add(new THREE.Vector3(X * cos + Z * sin, 0, Z * cos - X * sin)); },
      end: drop,
    };
  }
  // Have a clue's textures painted (a little each frame) before its scene cuts to it.
  function prepare(d) { const { group, anim } = build(d); group.traverse((o) => { if (o.isMesh && o !== anim.decal) o.geometry.dispose(); }); anim.decal.material.dispose(); }
  // The ground of every space it lies on, from the clue's own level.
  function groundOver(it) {
    const over = it.anim.pond.map((c) => ({ c, p: cellToWorld(...cellXY(c)), at: tileGround(c), up: cellTop(c) - cellTop(it.cell) }));
    const ground = (x, z) => { const o = over.reduce((a, b) => (Math.hypot(b.p.x - x, b.p.z - z) < Math.hypot(a.p.x - x, a.p.z - z) ? b : a)); return o.at(x, z) + o.up; };
    // A tile folds along its diagonal, and two don't meet quite level: a mesh stretched straight over such a ridge would dip
    // under it between its corners, so the whole of it lies as much higher as the worst of that comes to.
    let lift = 0;
    for (const { p } of over) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const x = p.x + a * 0.1, z = p.z + b * 0.1, mid = ground(x, z);
      for (const [dx, dz] of [[0.08, 0], [0, 0.14], [0.07, 0.12], [0.07, -0.12]]) lift = Math.max(lift, mid - (ground(x + dx, z + dz) + ground(x - dx, z - dz)) / 2);
    }
    return (x, z) => ground(x, z) + lift;
  }
  // The ground past the edge a clue stands against, from the clue's own level.
  function groundBeyond(it) {
    const far = it.anim.beyond;
    if (!(far >= 0)) return tileGround(it.cell);
    const at = tileGround(far), up = cellTop(far) - cellTop(it.cell);
    return (x, z) => at(x, z) + up;
  }
  // The ground of a space as it is drawn, above its own level: its tile (or its road: render/street.js, which fills the
  // whole space) is one quad between its corners, whatever the terrain does in between (render/scene.js tileGeoBase).
  // A quad that isn't flat folds along one diagonal or the other: the higher of the two is never below the tile.
  function tileGround(cell) {
    const road = grid?.cells[cell]?.sub === 'street', size = road ? 1 : INSET;
    // A road's sidewalks: what reaches one goes up over its curb (from a little before it, a mesh having no steps).
    const walks = road ? layout(streetMask(grid, ...cellXY(cell))).sidewalks : [], lap = 0.02;
    const c = cellToWorld(...cellXY(cell)), h = size / 2 - 1e-4;
    const at = (sx, sz) => terrainHeight(c.x + sx * h, c.z + sz * h);
    const nw = at(-1, -1), ne = at(1, -1), sw = at(-1, 1), se = at(1, 1);
    return (x, z) => {
      const u = (x - c.x) / size + 0.5, w = (z - c.z) / size + 0.5;
      const a = u > w ? nw + (ne - nw) * u + (se - ne) * w : nw + (sw - nw) * w + (se - sw) * u;
      const b = u + w < 1 ? nw + (ne - nw) * u + (sw - nw) * w : se + (sw - se) * (1 - u) + (ne - se) * (1 - w);
      const up = walks.some(([u0, v0, u1, v1]) => u > u0 - lap && u < u1 + lap && w > v0 - lap && w < v1 + lap);
      return Math.max(a, b) + (up ? CURB : 0);
    };
  }
  // The trail (game/cluePlaces.js): where a card turned up somewhere its clue doesn't belong, a line of pale marks
  // runs from there to where its picture is. It draws itself out once, then stays, faint.
  const trailGeo = new THREE.CircleGeometry(0.045, 8).rotateX(-Math.PI / 2);
  const trailMat = new THREE.MeshBasicMaterial({ color: '#e8dcc0', transparent: true, opacity: 0.4, depthWrite: false });
  function buildTrail(from, to, anim) {
    const a = cellToWorld(...cellXY(from)), b = cellToWorld(...cellXY(to));
    const n = Math.max(2, Math.round(a.distanceTo(b) / 0.2));
    const mesh = new THREE.InstancedMesh(trailGeo, trailMat, n);
    const m4 = new THREE.Matrix4();
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
      const side = (k % 2 ? 1 : -1) * 0.05;   // a little left, a little right, like steps
      const px = x + side * (b.z - a.z) / Math.max(1e-6, a.distanceTo(b)), pz = z - side * (b.x - a.x) / Math.max(1e-6, a.distanceTo(b));
      m4.makeTranslation(px, cellTop(cellAt(px, pz)) + 0.006, pz);
      mesh.setMatrixAt(k, m4);
    }
    mesh.count = 0;
    mesh.frustumCulled = false;   // its bounds would be taken while it shows no marks yet
    mesh.renderOrder = 2;
    mesh.raycast = () => {};
    anim.trail = { mesh, n, born: null };
    return mesh;
  }
  let grid = null;
  let cellXY = () => [0, 0];
  let cellAt = () => 0;
  function setGrid(g) {
    grid = g;
    cellXY = (i) => { const c = g.coords(i); return [c.x, c.y]; };
    cellAt = (x, z) => g.index(Math.max(0, Math.min(g.cols - 1, Math.floor(x + g.cols / 2))), Math.max(0, Math.min(g.rows - 1, Math.floor(z + g.rows / 2))));
  }

  // A frame's share for painting a clue's textures. While a scene waits for them (hurry) it's half of however long the
  // frames are: at a set 8 ms a slow machine would take too many frames, and the scene would be given up.
  const PAINT_MS = 8;
  let ticked = 0;
  let unhung = new Set();
  function tick(t, hurry = false) {
    const now = performance.now(), frame = Math.min(1200, now - ticked);
    ticked = now;
    clueKit.work(hurry ? Math.max(PAINT_MS * 1.5, frame / 2) : PAINT_MS);
    holes.clear();
    const mine = new Set();
    for (const { anim } of [...items, ...acted]) {
      const a = anim.phase + t;
      if (anim.trail) { anim.trail.born ??= t; anim.trail.mesh.count = Math.min(anim.trail.n, Math.ceil(anim.trail.n * (t - anim.trail.born) / 1.6)); }
      if (anim.edgeKey) follow(anim);
      // (A clue with a leaf of its own in the doorway: the board takes its own away, and hangs it back once the clue has gone.)
      if (anim.ctx?.ownLeaf && root.visible && parent.visible && doorShown.has(anim.edgeKey)) mine.add(doorShown.get(anim.edgeKey));
      if (anim.visual === 'psychic') anim.decal.scale.setScalar(0.9 * (0.85 + 0.15 * Math.sin(a * 1.5)));
      else if (anim.visual === 'spawn') { anim.decal.material.opacity = 0.6 + 0.4 * Math.sin(a * 3); anim.decal.rotation.y = t * 0.4; }
      if (anim.halo) anim.halo.material.opacity = 0.42 + 0.15 * Math.sin(a * 1.2);
      anim.clueTick?.(a);
    }
    for (const ds of mine) ds.hang?.(false);
    for (const ds of unhung) if (!mine.has(ds)) ds.hang?.(true);
    unhung = mine;
  }
  // A clue on a door or a wall keeps up with the board: the leaf as it hangs now (ajar, shut, gone), and the wall's
  // height (the cut-away view lowers the walls; what hangs on them comes down with them).
  const mid = new THREE.Vector3(), run = new THREE.Vector3(), tall = new THREE.Vector3();
  function follow(anim) {
    const c = anim.ctx;
    if (!c) return;
    const ds = doorShown.get(anim.edgeKey);
    if (c.leaf) {
      c.leaf.visible = !!ds;
      if (ds) {
        const s = ds.swing * anim.swingSign, along = c.hingeX < 0 ? 1 : -1;
        c.leaf.rotation.y = Math.atan2(-Math.sin(s), along * Math.cos(s));
        c.leaf.scale.y = ds.leafH / (DOOR_H * 0.98);
      }
    }
    if (c.wall && wallShown.h > 0) c.wall.scale.y = c.door ? Math.min(DOOR_H, wallShown.h) / DOOR_H : wallShown.h / WALL_FULL;
    // Where the building is dug into a slope, its retaining stone stands out from the wall's foot (render/board.js): what hangs there hangs on that.
    if (c.wall && c.edge === 'wall') c.wall.position.z = (anim.bank ?? 0) > 1.25 * c.wall.scale.y ? WALL_T * 0.25 * METERS_PER_CELL + 0.005 : 0;
    if (c.foot) c.foot.position.z = (anim.bank ?? 0) > 0.02 ? WALL_T * 0.25 * METERS_PER_CELL + 0.03 : 0;     // (and what is only on the foot of it, under a window)
    // A window broken by its clue: the hole in the board's glass.
    if (c.hole && root.visible && parent.visible) {
      c.wall.updateWorldMatrix(true, false);
      mid.setFromMatrixPosition(c.wall.matrixWorld);
      run.setFromMatrixColumn(c.wall.matrixWorld, 0); tall.setFromMatrixColumn(c.wall.matrixWorld, 1);
      const across = run.length();
      holes.add(c.hole, mid.x, mid.y, mid.z, run.x / across, run.z / across, across, tall.length());
    }
  }
  // The spaces with a hole in the ceiling (Torn Open From Above), shown or being found.
  const torn = () => [...new Set([...items, ...acted].filter((it) => it.anim.visual === 'skyTorn').map((it) => it.cell))].sort((a, b) => a - b);
  return { torn, showTrails: (on) => { trails.visible = on; }, update, stage, prepare, get painting() { return clueKit.busy; }, tick, setGrid, setVisible: (v) => { root.visible = v; if (!v) holes.clear(); } };
}
