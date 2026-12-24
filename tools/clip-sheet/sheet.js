// Clips of the shared libraries on one investigator, a row a clip, posed at even moments (nothing plays: each is a still).
import * as THREE from 'three';
import { createCharacters } from '../../src/render/characters.js';
import { m } from '../../src/core/scale.js';

const q = new URLSearchParams(location.search), num = (k, d) => Number(q.get(k) ?? d);
const [W, H] = (q.get('size') ?? '1600,900').split(',').map(Number), clips = q.get('clips').split(','), N = num('frames', 10);
const chars = createCharacters({ base: '/', lazyMonsters: true, lazyInvestigators: true });
const key = `inv:${q.get('who') ?? 'mikey'}`;
await chars.want(key);
const ch = chars.make(key), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setScissorTest(true);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#ffffff', 2);
scene.background = new THREE.Color('#39435a');
sun.position.set(1, 2, 1.5);
ch.root.scale.setScalar(1 / m(1));                      // metres
scene.add(new THREE.HemisphereLight('#dfe8ff', '#4a4438', 1.8), sun, ch.root, new THREE.GridHelper(4, 8, '#8a93a8', '#5a6378'));
const az = THREE.MathUtils.degToRad(num('az', 35)), el = THREE.MathUtils.degToRad(num('el', 12)), cw = W / N, h = H / clips.length;
const cam = new THREE.OrthographicCamera(-1.1 * cw / h, 1.1 * cw / h, 1.1, -1.1, 0.01, 50);
cam.position.set(Math.sin(az) * Math.cos(el) * 8, 0.95 + Math.sin(el) * 8, Math.cos(az) * Math.cos(el) * 8);
cam.lookAt(0, 0.95, 0);
clips.forEach((name, row) => {
  const a = ch.actions[name];
  for (let k = 0; k < N; k++) {
    const t = a ? (a.getClip().duration * k) / (N - 1) : 0;
    if (a) { ch.mixer.stopAllAction(); a.reset().play(); a.time = Math.min(t, a.getClip().duration - 1e-3); ch.mixer.update(0); }
    const l = document.createElement('div');
    l.className = 'l'; l.style.left = `${k * cw}px`; l.style.top = `${row * h}px`;
    l.textContent = `${k ? '' : `${a ? '' : 'MISSING '}${name} `}${t.toFixed(2)}`;
    document.body.appendChild(l);
    renderer.setViewport(k * cw, H - (row + 1) * h, cw - 1, h - 1);
    renderer.setScissor(k * cw, H - (row + 1) * h, cw - 1, h - 1);
    renderer.render(scene, cam);
  }
});
document.title = 'done';
