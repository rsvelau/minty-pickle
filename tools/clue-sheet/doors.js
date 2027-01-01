// Every building's doors, side by side: its front door, and one from inside (src/render/doorSkin.js). In the dev server: /tools/clue-sheet/doors.html
// ?only=<building,building>: those, larger.
import * as THREE from 'three';
import { DOOR_LOOKS, KNOB, doorLook, knobGeometry, knobMaterial, skinLeaf } from '../../src/render/doorSkin.js';
import { LEAF_T } from '../../src/render/doorSize.js';
const only = new URLSearchParams(location.search).get('only')?.split(','), names = [...Object.keys(DOOR_LOOKS), 'house 0', 'house 1', 'house 2', 'house 3', 'house 4', 'house 5'].filter((n) => !only || only.includes(n));
const COLS = Math.min(names.length, only ? 3 : 7), rows = Math.ceil(names.length / COLS), W = innerWidth, H = innerHeight - 4;
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(devicePixelRatio); renderer.setSize(W, H);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#15151a');
const wide = 3.1, tall = 2.55; let n = 0;
for (const name of names) for (const front of [true, false]) {
  const house = name.startsWith('house') ? +name.slice(6) : null, l = doorLook(house === null ? name : null, house ?? 0, front, n * 3 + 1), i = Math.floor(n / 2), g = new THREE.Group();
  g.position.set((i % COLS) * wide + (front ? 0 : 1.42), -Math.floor(i / COLS) * tall, 0); n++;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(1.176, 2.058, LEAF_T).translate(0.588, 1.029, 0), skinLeaf(new THREE.MeshLambertMaterial(), l)));
  const k = new THREE.Mesh(knobGeometry(), knobMaterial(l)); k.position.set(KNOB.u, KNOB.v, 0); g.add(k); scene.add(g);
}
scene.add(new THREE.HemisphereLight('#aab4c8', '#3a3026', 1.1));
const sun = new THREE.DirectionalLight('#ffe8c8', 2.4); sun.position.set(-4, 5, 5); scene.add(sun);
const w = COLS * wide, h = rows * tall, s = Math.max(w / W, h / H), cam = new THREE.OrthographicCamera(-s * W / 2, s * W / 2, s * H / 2, -s * H / 2, 0.1, 50);
cam.position.set(w / 2 - 0.25, -h / 2 + tall - 0.24, 10); renderer.render(scene, cam); window.ready = true; console.log(names.join(' | '));
