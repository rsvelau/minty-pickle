// A landmark on its own (tools/landmark-sheet/index.html): the same model the board draws, built through
// createLandmarks on a small grid with a street in front of it, lit plainly so its parts can be judged.
import * as THREE from 'three';
import { createLandmarks } from '../../src/render/landmarks.js';
import { setPowerOut } from '../../src/render/tileLook.js';
import { GridState, LANDMARK_SUBS, landmarkDims } from '../../src/core/state.js';

const q = new URLSearchParams(location.search);
const sub = q.get('sub') ?? 'substation';
const frozen = q.has('t') ? Number(q.get('t')) : null;
const fp = landmarkDims(sub, 0) ?? [1, 1];
// Facing south (2): the street runs along the bottom row, the building above it.
const [w, h] = fp;
const grid = new GridState(w + 2, h + 2);
grid.cells.forEach((c, i) => {
  const { x, y } = grid.coords(i);
  Object.assign(c, { area: 'outdoor', sub: y === h + 1 ? 'street' : 'ground', walkable: true });
  if (x >= 1 && x <= w && y >= 1 && y <= h) Object.assign(c, { sub, walkable: false, facing: 2, faces: 'south', flip: false });
});
document.getElementById('label').textContent = `${LANDMARK_SUBS[sub]?.label ?? sub} (${w}×${h}); top: power on, bottom: power out`;

const W = 1200, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(W, H);
renderer.setScissorTest(true);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b2230');
scene.add(new THREE.HemisphereLight('#dfe8ff', '#3a3428', 1.6));
const sun = new THREE.DirectionalLight('#ffffff', 1.6);
sun.position.set(3, 6, 4);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, h + 2), new THREE.MeshLambertMaterial({ color: '#3b3d3a' }));
ground.rotation.x = -Math.PI / 2;
ground.position.set(w / 2 + 0.5, -0.01, h / 2 + 0.5);
scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, 1), new THREE.MeshLambertMaterial({ color: '#25272a' }));
road.rotation.x = -Math.PI / 2;
road.position.set(w / 2 + 0.5, 0, h + 1.5);
scene.add(road);

const lm = createLandmarks(scene, { terrainify: () => {}, flickerize: () => {} });
lm.update(grid, { visible: true, cellToWorld: (x, y) => ({ x: x + 0.5, z: y + 0.5 }), baseY: () => 0, deckY: 0 });

const centre = new THREE.Vector3(w / 2 + 0.5, 0.25, h / 2 + 0.5);
const cam = (dx, dz) => {
  const c = new THREE.PerspectiveCamera(35, (W / 2) / (H / 2), 0.05, 100);
  const r = Math.max(w, h) * 1.9 + 1;
  c.position.set(centre.x + dx * r, r * 0.75, centre.z + dz * r);
  c.lookAt(centre);
  return c;
};
const views = [cam(-0.45, 1), cam(0.55, -0.9)];
function frame(now) {
  const t = frozen ?? now / 1000;
  for (const [row, out] of [[0, false], [1, true]]) {
    try { setPowerOut(out); } catch { /* no board here: the switch is set all the same */ }
    lm.tick(t);
    views.forEach((c, k) => {
      const x = k * W / 2, y = (1 - row) * H / 2;
      renderer.setViewport(x, y, W / 2, H / 2);
      renderer.setScissor(x, y, W / 2, H / 2);
      renderer.render(scene, c);
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
