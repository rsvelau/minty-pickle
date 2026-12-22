// Every piece of a pack in a grid, each in its own little view, on a floor a sub (7/6 m) square a tile, daylit.
import * as THREE from 'three';
import { buildKinds } from '../../src/render/props.js';
import { modelManifest } from '../../src/render/buildingModels.js';
import { pieceModel, pieceMaterial, wantPieces } from '../../src/render/pieceModels.js';

const q = new URLSearchParams(location.search);
const [W, H] = (q.get('size') ?? '1200,900').split(',').map(Number);
const man = await modelManifest();
const kinds = q.has('pack') ? man.pieces[q.get('pack')].kinds : q.get('kinds').split(',');
const from = Number(q.get('from') ?? 0), list = kinds.slice(from, from + Number(q.get('n') ?? 99));
const old = q.has('old') ? buildKinds() : null;
if (!old) {
  const packs = new Set(Object.values(man.pieces).filter((p) => p.kinds.some((k) => list.includes(k))));
  await new Promise((ok) => { let n = packs.size; if (!n) ok(); wantPieces(new Set(list), () => { if (--n <= 0) ok(); }); });
}
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const cols = Number(q.get('cols') ?? Math.ceil(Math.sqrt(list.length * W / H))), rows = Math.ceil(list.length / cols);
const cw = W / cols, ch = H / rows;
const mat = pieceMaterial(), oldMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const az = THREE.MathUtils.degToRad(Number(q.get('az') ?? 28)), el = THREE.MathUtils.degToRad(Number(q.get('el') ?? 24));
list.forEach((kind, i) => {
  const geo = old ? old[kind] : pieceModel(kind)?.geo;
  const col = i % cols, row = Math.floor(i / cols);
  const l = document.createElement('div');
  l.className = 'l'; l.style.left = `${col * cw}px`; l.style.top = `${row * ch}px`;
  l.textContent = geo ? `${kind} ${(geo.index ? geo.index.count : geo.attributes.position.count) / 3}` : `${kind}: none`;
  document.body.appendChild(l);
  if (!geo) return;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#242c3a');
  scene.add(new THREE.HemisphereLight('#dfe8ff', '#4a4438', q.has('night') ? 0.5 : 1.7));
  const sun = new THREE.DirectionalLight('#ffffff', q.has('night') ? 0.4 : 1.6);
  scene.add(sun, sun.target);
  const mesh = new THREE.Mesh(geo, old ? oldMat : mat);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  geo.computeBoundingSphere();
  const { center: c, radius: r } = geo.boundingSphere;
  sun.position.set(c.x + 2 * r, c.y + 4 * r, c.z + 2.4 * r); sun.target.position.copy(c);
  sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.normalBias = 0.004;
  Object.assign(sun.shadow.camera, { left: -r * 1.3, right: r * 1.3, top: r * 1.3, bottom: -r * 1.3, near: 0.01, far: r * 9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: '#6e675c' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.0006; floor.receiveShadow = true;
  scene.add(floor);
  const cam = new THREE.PerspectiveCamera(26, cw / ch, 0.001, 100);
  const dist = (r * 1.04) / Math.sin(THREE.MathUtils.degToRad(13)) / Math.min(1, cw / ch);
  cam.position.set(c.x + Math.sin(az) * Math.cos(el) * dist, c.y + Math.sin(el) * dist, c.z + Math.cos(az) * Math.cos(el) * dist);
  cam.lookAt(c);
  const x = col * cw, y = H - (row + 1) * ch;
  renderer.setViewport(x, y, cw - 2, ch - 2);
  renderer.setScissor(x, y, cw - 2, ch - 2);
  renderer.render(scene, cam);
});
document.title = 'done';
