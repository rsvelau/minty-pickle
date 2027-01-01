// The contact sheet of the clue placeholders (docs/EVIDENCE_ART.md): one tile a staging, the board's three-quarter
// view. A clue that dresses a door, a wall or a window (`on` / `lean` in src/render/clues.js) is shown against a
// stand-in for the board's own (render/board.js: a 1.2 x 2.1 m door ajar in its casing, a 2.6 m wall, a storefront
// window), at true size; any other stands on a patch of floor or ground, as on a space of its own. A clue with two
// stagings (a room, out of doors) gets a tile for each.
import * as THREE from 'three';
import { CLUES, createClueKit, buildClue } from '../../src/render/clues.js';
import { OBSERVATIONS } from '../../src/game/cards/evidence.js';
import { METERS_PER_CELL } from '../../src/core/scale.js';

const q = new URLSearchParams(location.search);
const frozen = q.has('t') ? Number(q.get('t')) : null;
const only = q.get('only');

// Which side of a door or window the tile looks from, and the stagings drawn twice.
const OUTDOORS = new Set(['glassOut', 'hoofprints', 'childShoe', 'dragMarks', 'pawprints', 'marshLights', 'crackedPavement', 'missingPosters', 'runningEngine']);
const TWO = { overnightRoots: [true, false], coldBurn: [true, false], skyTorn: [true, false] };
const SHUT = new Set(['lockedClaws']);   // the locked room: its door shut, the red mark under it
const entries = Object.entries(OBSERVATIONS).filter(([, o]) => !only || o.visual === only)
  .flatMap(([code, o]) => (TWO[o.visual] ?? [!OUTDOORS.has(o.visual)]).map((indoor) => ({ code, o, indoor, two: !!TWO[o.visual] })));

const COLS = only ? Math.min(2, entries.length) : Number(q.get('cols') ?? 6), TILE = Number(q.get('tile') ?? (only ? 640 : 300)), LABEL = 44;
const rows = Math.ceil(entries.length / COLS);
const W = COLS * TILE, H = rows * (TILE + LABEL);

const sheet = document.getElementById('sheet');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);
sheet.style.width = `${W}px`;
sheet.appendChild(renderer.domElement);

const kit = createClueKit();
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (par, mat, w, h, d, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; par.add(m); return m;
};

// The board's pieces, in metres, in the clue's own frame (the edge along x at z = 0, this space toward +z).
const WALL = lam('#5e5468'), CASING = lam('#4a3020'), LEAF = lam('#8a5a34'), RAIL = lam('#2e2118'), BRASS = lam('#c9a23a');
function standIn(c, edge, shut) {
  const T = 0.35, HW = 3.5;   // wall thickness; half the span shown
  if (edge === 'window') {
    for (const s of [-1, 1]) box(c.wall, WALL, 0.35, 2.6, T, s * (HW - 0.175), 0, 0);   // piers
    box(c.wall, lam('#2a2a36'), 2 * HW - 0.7, 0.6, T, 0, 0, 0);                         // bulkhead
    const glass = new THREE.MeshLambertMaterial({ color: '#d8cfa8', emissive: '#4a4430', transparent: true, opacity: 0.55 });
    box(c.wall, glass, 2 * HW - 0.7, 2.0, 0.12, 0, 0.6, 0);
    box(c.wall, lam('#20202a'), 2 * HW - 0.7, 0.12, 0.31, 0, 0.6, 0);                  // sill rail
    return;
  }
  if (edge === 'wall') { box(c.wall, WALL, 2 * HW, 2.6, T, 0, 0, 0); return; }
  for (const s of [-1, 1]) box(c.wall, WALL, HW - 0.72, 2.6, T, s * (HW + 0.72) / 2, 0, 0);
  box(c.wall, WALL, 1.44, 0.5, T, 0, 2.1, 0);
  for (const s of [-1, 1]) box(c.wall, CASING, 0.12, 2.1, 0.525, s * 0.66, 0, 0);
  box(c.wall, CASING, 1.44, 0.12, 0.525, 0, 2.1, 0);
  box(c.wall, lam(shut ? '#d0382c' : '#4fc46a'), 0.96, 0.05, 0.9, 0, 0, 0);            // the mark under the door
  box(c.leaf, LEAF, 1.18, 2.06, 0.21, 0.59, 0, 0);
  for (const v of [0.3, 0.7]) box(c.leaf, RAIL, 0.86, 0.07, 0.252, 0.6, 2.06 * v, 0);
  box(c.leaf, BRASS, 0.09, 0.09, 0.385, 1.06, 0.9, 0);
  c.leaf.rotation.y = shut ? 0 : -0.4;   // ajar toward this space (render/discoveries.js follow())
}

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
const tiles = entries.map(({ code, o, indoor, two }, i) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141a22');
  scene.add(new THREE.HemisphereLight('#9fb0d0', '#2a2620', 1.1));
  const moon = new THREE.DirectionalLight('#c8d4ff', 1.6);
  moon.position.set(-4, 9, 6); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(moon);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), lam(indoor ? '#4a3a2c' : '#3a3c34'));
  ground.receiveShadow = true; scene.add(ground);
  const clue = CLUES[o.visual];
  // What it stands against, as render/discoveries.js finds it: its `on`, else (in a room) its `lean`; the roof come
  // down into a room stands on its own.
  const edge = o.visual === 'skyTorn' && indoor ? null : clue.on ?? (indoor ? clue.lean : null) ?? null;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  clue.paint(c.getContext('2d'), rng(o.visual.length * 7919 + o.visual.charCodeAt(0)));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const decalMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: clue.glow ? THREE.AdditiveBlending : THREE.NormalBlending });
  if (!clue.glow) decalMat.color.setScalar(0.75);
  const S = edge ? METERS_PER_CELL : METERS_PER_CELL * 0.8;   // on an edge at true size, else as on a space of its own
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * S, 0.9 * S).rotateX(-Math.PI / 2), decalMat);
  decal.position.y = 0.01; scene.add(decal);
  const ctx = edge ? { indoor, edge, door: edge === 'door', hingeX: -0.6, latchX: 0.6, face: 1, beyondIndoor: false } : { indoor };
  const { group, tick, ctx: c2 } = buildClue(kit, o.visual, ctx);
  group.scale.setScalar(S);
  if (edge) { group.position.z = -0.5 * S; decal.position.z = 0; standIn(c2, edge, SHUT.has(o.visual)); }
  group.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  scene.add(group);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  if (edge) { camera.position.set(1.5, 3.4, 3.4); camera.lookAt(0, 1.0, -2.3); } else { camera.position.set(0, 6.2, 7.2); camera.lookAt(0, 0.7, 0); }
  const label = document.createElement('div');
  label.className = 'label';
  label.style.left = `${(i % COLS) * TILE}px`; label.style.top = `${Math.floor(i / COLS) * (TILE + LABEL) + TILE}px`; label.style.width = `${TILE - 12}px`;
  const where = two ? (indoor ? ' · in a room' : ' · out of doors') : '';
  label.innerHTML = `<b>${o.label}</b> <i>${code} · ${o.place}${where}</i>`;
  sheet.appendChild(label);
  return { scene, camera, tick, i };
});

const clock = new THREE.Clock();
function frame() {
  const t = frozen ?? clock.getElapsedTime();
  for (const { scene, camera, tick, i } of tiles) {
    tick?.(t);
    const x = (i % COLS) * TILE, y = H - (Math.floor(i / COLS) + 1) * (TILE + LABEL) + LABEL;
    renderer.setViewport(x, y, TILE, TILE); renderer.setScissor(x, y, TILE, TILE);
    renderer.render(scene, camera);
  }
  if (frozen == null) requestAnimationFrame(frame);
  else document.body.dataset.ready = '1';
}
frame();
