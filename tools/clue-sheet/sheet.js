// The contact sheet of the clue placeholders (docs/EVIDENCE_ART.md): one tile a clue, the board's three-quarter
// view, a stretch of night ground with the clue's stain and its prop, the label and code underneath.
import * as THREE from 'three';
import { CLUES, createClueKit, buildClue } from '../../src/render/clues.js';
import { OBSERVATIONS } from '../../src/game/cards/evidence.js';
import { METERS_PER_CELL } from '../../src/core/scale.js';

const q = new URLSearchParams(location.search);
const frozen = q.has('t') ? Number(q.get('t')) : null;
const only = q.get('only');
const entries = Object.entries(OBSERVATIONS).filter(([, o]) => !only || o.visual === only);
const COLS = only ? 1 : Number(q.get('cols') ?? 6), TILE = Number(q.get('tile') ?? (only ? 640 : 300)), LABEL = 34;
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
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
const tiles = entries.map(([code, o], i) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141a22');
  scene.add(new THREE.HemisphereLight('#9fb0d0', '#2a2620', 1.1));
  const moon = new THREE.DirectionalLight('#c8d4ff', 1.6);
  moon.position.set(-4, 9, 6); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  scene.add(moon);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3a3c34' }));
  ground.receiveShadow = true; scene.add(ground);
  const clue = CLUES[o.visual];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  clue.paint(c.getContext('2d'), rng(o.visual.length * 7919 + o.visual.charCodeAt(0)));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const decalMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: clue.glow ? THREE.AdditiveBlending : THREE.NormalBlending });
  if (!clue.glow) decalMat.color.setScalar(0.75);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * METERS_PER_CELL, 0.9 * METERS_PER_CELL).rotateX(-Math.PI / 2), decalMat);
  decal.position.y = 0.01; scene.add(decal);
  const { group, tick } = buildClue(kit, o.visual);
  group.scale.setScalar(METERS_PER_CELL * 0.8);          // as it stands on a cell of its own (discoveries.js)
  group.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  scene.add(group);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 6.2, 7.2); camera.lookAt(0, 0.7, 0);
  const label = document.createElement('div');
  label.className = 'label';
  label.style.left = `${(i % COLS) * TILE}px`; label.style.top = `${Math.floor(i / COLS) * (TILE + LABEL) + TILE}px`; label.style.width = `${TILE - 12}px`;
  label.innerHTML = `<b>${o.label}</b> <i>${code} · ${o.visual}</i>`;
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
