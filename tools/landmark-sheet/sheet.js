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
  if (x >= 1 && x <= w && y >= 1 && y <= h) Object.assign(c, { sub, walkable: false, facing: 2, faces: 'south', flip: q.has('flip') });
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
lm.update(grid, { visible: true, cellToWorld: (x, y) => ({ x: x + 0.5, z: y + 0.5 }), baseY: () => 0, deckY: 0,
  levels: q.has('level') ? { [sub]: { level: Number(q.get('level')), damaged: q.has('damaged') } } : null });   // &level=3[&damaged]: a Home Base bay

const centre = new THREE.Vector3(w / 2 + 0.5, 0.25, h / 2 + 0.5);
const cam = (dx, dz) => {
  const c = new THREE.PerspectiveCamera(35, (W / 2) / (H / 2), 0.05, 100);
  const r = Math.max(w, h) * 1.9 + 1;
  c.position.set(centre.x + dx * r, r * 0.75, centre.z + dz * r);
  c.lookAt(centre);
  return c;
};
const views = [cam(-0.45, 1), cam(0.55, -0.9)];
// &view=<bearing°>,<height°>,<distance m>[,<x>,<y>,<z> m looked at]: one picture instead, with shadows (bearing 0: from
// the front, 90: from its right). &flip=1 lays it flipped.
if (q.has('view')) {
  const [az, el, dist, tx = 0, ty = 2.5, tz = 0] = q.get('view').split(',').map(Number);
  const at = new THREE.Vector3(w / 2 + 1 + tx / 7, ty / 7, h / 2 + 1 + tz / 7);
  const c = new THREE.PerspectiveCamera(32, W / H, 0.05, 100);
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  c.position.set(at.x + Math.sin(a) * Math.cos(e) * dist / 7, at.y + Math.sin(e) * dist / 7, at.z + Math.cos(a) * Math.cos(e) * dist / 7);
  c.lookAt(at);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.position.set(centre.x + 4, 6, centre.z + 5);
  sun.target.position.copy(centre);
  scene.add(sun.target);
  sun.castShadow = ground.receiveShadow = road.receiveShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  sun.shadow.normalBias = 0.01;
  renderer.setScissorTest(false);
  document.getElementById('label').textContent = '';
  const one = (now) => { lm.tick(frozen ?? now / 1000); renderer.render(scene, c); window.tris = renderer.info.render.triangles; requestAnimationFrame(one); };
  requestAnimationFrame(one);
} else requestAnimationFrame(frame);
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
