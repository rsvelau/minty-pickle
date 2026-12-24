// Board props for the travel Events (src/game/travel.js): the holes of a Hidden
// Passage, a Peculiar Mirror's pair of mirrors (Hiding
// Spots: play/hideouts.js; the Decrepit Truck: play/truck.js). Small, low-poly, and sized to one cell (1 unit across).
import * as THREE from 'three';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const add = (group, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.raycast = () => {};
  m.castShadow = true;
  group.add(m);
  return m;
};

// A ragged hole in the floor: a dark pit with a rim of broken boards and earth.
export function makeHole() {
  const g = new THREE.Group();
  const pit = add(g, new THREE.CircleGeometry(0.34, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050403 }), 0, 0.012, 0);
  pit.castShadow = false;
  const rim = add(g, new THREE.TorusGeometry(0.35, 0.05, 5, 18).rotateX(Math.PI / 2), lambert(0x6a5038), 0, 0.02, 0);
  rim.scale.set(1, 1, 0.6);
  // Splintered boards around it.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const b = add(g, new THREE.BoxGeometry(0.18, 0.02, 0.05), lambert(k % 2 ? 0x5e4630 : 0x7a5a3a), Math.cos(a) * 0.4, 0.025, Math.sin(a) * 0.4);
    b.rotation.y = -a + (k % 2 ? 0.4 : -0.3);
    b.rotation.z = k % 3 ? 0.25 : -0.15;
  }
  return g;
}

// A tall standing mirror in a dark wooden frame; its glass glows blue.
export function makeMirror() {
  const g = new THREE.Group();
  const wood = lambert(0x2e2118);
  for (const [w, h, x, y] of [[0.36, 0.05, 0, 0.71], [0.36, 0.05, 0, 0.13], [0.05, 0.62, -0.165, 0.42], [0.05, 0.62, 0.165, 0.42]]) add(g, new THREE.BoxGeometry(w, h, 0.06), wood, x, y, 0);   // the frame
  const glass = add(g, new THREE.BoxGeometry(0.27, 0.54, 0.05), new THREE.MeshBasicMaterial({ color: 0x6fb8ff, transparent: true, opacity: 0.9 }), 0, 0.42, 0);   // glass on both faces
  glass.castShadow = false;
  // Feet, and a soft blue glow on the floor.
  add(g, new THREE.BoxGeometry(0.4, 0.04, 0.16), wood, 0, 0.1, 0);
  const glow = add(g, new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a90ff, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0.015, 0.1);
  glow.castShadow = false;
  const light = new THREE.PointLight(0x5aa0ff, 0.9, 2.2);
  light.position.set(0, 0.45, 0.25);
  g.add(light);
  g.userData.glass = glass;
  return g;
}
