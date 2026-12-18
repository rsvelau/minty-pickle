// A detailed set piece beside the board's own (tools/hero-sheet/index.html).
import * as THREE from 'three';
import { makeHero, initHeroes, triangles } from '../../src/render/heroProps.js';
import { buildKinds } from '../../src/render/props.js';

const q = new URLSearchParams(location.search);
const kind = q.get('kind') ?? 'van';
const W = 1500, H = 560;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
initHeroes(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#121826');
scene.add(new THREE.HemisphereLight('#8fa2c8', '#2a2620', 1.1));
const key = new THREE.DirectionalLight('#ffe2b8', 1.8);
key.position.set(2, 3, 2.5);
key.castShadow = true;
scene.add(key);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const hero = makeHero(kind, { lit: true });
hero.traverse((o) => { if (o.material) [].concat(o.material).forEach((mm) => { mm.onBeforeCompile = () => {}; mm.needsUpdate = true; }); });
if (q.has('open')) hero.userData.hero.door?.(1);
scene.add(hero);
// The board's own, beside it (props.js kinds; the street furniture has no export, so only props' own).
const boardKinds = buildKinds();
const flat = boardKinds[kind] ? new THREE.Mesh(boardKinds[kind], new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })) : null;
if (flat) { flat.position.x = 1.4; scene.add(flat); }
const box = new THREE.Box3();
hero.updateMatrixWorld(true);
hero.traverse((o) => { if (o.isMesh && o.material.blending !== THREE.AdditiveBlending) box.expandByObject(o); });
const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
const r = Math.max(size.x, size.y, size.z) * 1.7 + 0.02;
const cam = (dx, dy, dz, at = centre) => {
  const c = new THREE.PerspectiveCamera(32, (W / 3) / H, 0.01, 50);
  c.position.set(at.x + dx * r, at.y + dy * r, at.z + dz * r);
  c.lookAt(at);
  return c;
};
const views = [cam(0.75, 0.35, 0.9), cam(-0.8, 0.25, -0.7), flat ? cam(0.75, 0.35, 0.9, centre.clone().setX(centre.x + 1.4)) : cam(0, 0.1, 1.2)];
document.getElementById('label').textContent = `${kind}: ${triangles(hero).toLocaleString()} triangles (detailed, left two views)${flat ? `; the board's: ${(flat.geometry.attributes.position.count / 3).toLocaleString()} (right)` : ''}`;
function frame() {
  views.forEach((c, k) => {
    const x = k * W / 3;
    hero.visible = !flat || k < 2;
    if (flat) flat.visible = k === 2;
    renderer.setViewport(x, 0, W / 3, H);
    renderer.setScissor(x, 0, W / 3, H);
    renderer.render(scene, c);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
