// A character's figure turning slowly on a little stand (Extras → Characters).
//
// One small renderer of its own, made the first time it's needed and kept: its canvas is moved into
// whichever page shows it, and it only draws while that canvas is on the page. Figures come from the
// same models as the game (public/models/manifest.json, via render/characters.js), loaded once.
import * as THREE from 'three';
import { createCharacters } from './characters.js';

let preview = null;

function build() {
  const canvas = document.createElement('canvas');
  canvas.className = 'chv-canvas';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x3a2c22, 1.6));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.2); key.position.set(2, 3, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 1.4); rim.position.set(-2.5, 2, -2); scene.add(rim);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 48), new THREE.MeshLambertMaterial({ color: 0x2b2420 }));
  scene.add(stand);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const chars = createCharacters();
  const turntable = new THREE.Group();
  scene.add(turntable);
  const clock = new THREE.Clock();
  let current = null, wanted = null, raf = 0;

  const fit = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  };
  const frame = () => {
    raf = 0;
    if (!canvas.isConnected) { clock.stop(); return; }   // left the page: stop until shown again
    const dt = Math.min(0.05, clock.getDelta());
    fit();
    turntable.rotation.y += dt * 0.5;
    current?.update(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf) { clock.start(); raf = requestAnimationFrame(frame); } };

  async function show(modelId, onState = () => {}) {
    wanted = modelId;
    if (current) { turntable.remove(current.root); current.dispose(); current = null; }
    if (!modelId) { onState('none'); run(); return; }
    onState('loading');
    await chars.load();
    if (wanted !== modelId) return;   // another was picked meanwhile
    const ch = chars.make(`inv:${modelId}`, { keepStatic: true });
    if (!ch) { onState('none'); run(); return; }
    current = ch;
    turntable.add(ch.root);
    ch.update(0);
    // Stand it on the stand, and frame it: full height, a little room above.
    const box = new THREE.Box3().setFromObject(ch.root);
    const size = box.getSize(new THREE.Vector3());
    const h = Math.max(size.y, 1e-3);
    ch.root.position.y -= box.min.y;
    stand.scale.set(h * 0.32, 1, h * 0.32);
    stand.position.y = -0.02 * h;
    const dist = (h * 0.62) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, h * 0.62, dist);
    camera.near = dist / 50; camera.far = dist * 10;
    camera.lookAt(0, h * 0.5, 0);
    camera.updateProjectionMatrix();
    onState('ready');
    run();
  }
  return { canvas, show };
}

// Put the preview canvas into `host` and show `modelId` (an investigators id from the manifest).
// onState('loading' | 'ready' | 'none') says what's on the stand.
export function showCharacter(host, modelId, onState) {
  try {
    preview ??= build();
  } catch (err) {               // no WebGL: the page just shows no figure
    console.warn('Character preview unavailable', err);
    onState?.('none');
    return;
  }
  if (preview.canvas.parentNode !== host) host.appendChild(preview.canvas);
  preview.show(modelId, onState);
}
