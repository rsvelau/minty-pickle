// A character's figure turning slowly on a little stand (Extras → Characters).
//
// One small renderer of its own, made the first time it's needed and kept. It draws off the page and
// each frame is copied onto a plain 2D canvas, which is what the page shows (moved into whichever page
// shows it; it only draws while that canvas is on the page). The copy is there because some phone
// browsers displayed the WebGL canvas itself slid up inside its box; a 2D canvas is placed like any
// image. Triple-tap the figure for a line of numbers about its sizes (for reporting a problem). Figures come from the
// same models as the game (public/models/manifest.json, via render/characters.js), loaded once.
import * as THREE from 'three';
import { createCharacters } from './characters.js';

let preview = null;

function build() {
  const canvas = document.createElement('canvas');   // the one on the page
  canvas.className = 'chv-canvas';
  const ctx = canvas.getContext('2d');
  const glCanvas = document.createElement('canvas'); // the renderer's, never on the page
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x3a2c22, 1.6));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.2); key.position.set(2, 3, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 1.4); rim.position.set(-2.5, 2, -2); scene.add(rim);
  // A thin disc to stand on (its top at y = 0), and a soft shadow under the feet.
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 64), new THREE.MeshLambertMaterial({ color: 0x2b2420 }));
  scene.add(stand);
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,0.75)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  })();
  scene.add(blob);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const chars = createCharacters();
  const turntable = new THREE.Group();
  scene.add(turntable);
  const clock = new THREE.Clock();
  let current = null, wanted = null, raf = 0, refit = 0;

  // Stand the figure on the stand and frame it, from where its skin really is in its current pose.
  // The skeleton is brought up to date first (three only does that when it draws, so before the first
  // draw the skin would measure as if every bone were at the origin); and it's measured again after
  // the first frames, in case the pose settles. Feet low in the window, the figure filling its height,
  // seen from a little above.
  const _v = new THREE.Vector3();
  function place(ch) {
    ch.root.position.y = 0;
    ch.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    ch.root.traverse((o) => {
      if (!o.isMesh || !o.visible || o.material?.colorWrite === false) return;
      if (o.isSkinnedMesh) o.skeleton.update();
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) box.expandByPoint(o.getVertexPosition(i, _v).applyMatrix4(o.matrixWorld));
    });
    if (box.isEmpty()) return;
    const h = Math.max(box.max.y - box.min.y, 1e-3);
    ch.root.position.y = -box.min.y;
    stand.scale.set(h * 0.3, h * 0.025, h * 0.3);
    stand.position.y = -h * 0.0125;
    blob.scale.set(h * 0.32, h * 0.32, 1);
    blob.position.y = h * 0.002;
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const dist = (h * 0.6) / Math.tan(half);
    const aimY = h * 0.49;
    camera.position.set(0, aimY + dist * 0.18, dist);
    camera.near = dist / 50; camera.far = dist * 10;
    camera.lookAt(0, aimY, 0);
    camera.updateProjectionMatrix();
    Object.assign(fitInfo, { h, aim: aimY });
    if (typeof window !== 'undefined') window.__chvFit = { h, feet: box.min.y };
  }

  let size = '';
  const fit = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (size === `${w}x${h}`) return;
    size = `${w}x${h}`;
    renderer.setSize(w, h, false);
    canvas.width = glCanvas.width;
    canvas.height = glCanvas.height;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  // Triple-tap: the numbers behind the picture.
  let taps = [], debug = null;
  canvas.addEventListener('pointerup', () => {
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 600), now];
    if (taps.length < 3) return;
    taps = [];
    if (debug) { debug.remove(); debug = null; return; }
    debug = document.createElement('div');
    debug.className = 'chv-debug';
    canvas.after(debug);
  });
  const debugText = () => {
    const r = canvas.getBoundingClientRect(), p = canvas.parentElement?.getBoundingClientRect();
    return `css ${canvas.clientWidth}×${canvas.clientHeight} · px ${canvas.width}×${canvas.height} · gl ${glCanvas.width}×${glCanvas.height} · dpr ${devicePixelRatio.toFixed(2)}` +
      ` · top ${p ? Math.round(r.top - p.top) : '?'} · h ${fitInfo.h?.toFixed(3)} · aim ${fitInfo.aim?.toFixed(3)} · cam ${camera.position.y.toFixed(3)}/${camera.position.z.toFixed(3)}`;
  };
  const fitInfo = {};
  const frame = () => {
    raf = 0;
    if (!canvas.isConnected) { clock.stop(); return; }   // left the page: stop until shown again
    const dt = Math.min(0.05, clock.getDelta());
    fit();
    turntable.rotation.y += dt * 0.5;
    current?.update(dt);
    if (current && refit > 0 && --refit % 15 === 0) place(current);
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(glCanvas, 0, 0, canvas.width, canvas.height);
    if (debug) debug.textContent = debugText();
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
    place(ch);
    refit = 46;   // and again after 1, 16, 31 and 46 frames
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
  if (preview.canvas.parentNode !== host) host.prepend(preview.canvas);
  preview.show(modelId, onState);
}
