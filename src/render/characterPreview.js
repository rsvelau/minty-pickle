// A character's figure turning slowly on a little stand (Extras → Characters).
//
// One small renderer of its own, made when a page shows a figure and let go when that page closes (phones
// have little graphics memory, and the board needs it). It draws off the page and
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
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.style.transition = 'opacity 0.2s';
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
  const chars = createCharacters({ lazyMonsters: true, lazyInvestigators: true });   // just the one on the stand, when shown
  const turntable = new THREE.Group();
  scene.add(turntable);
  const clock = new THREE.Clock();
  let current = null, wanted = null, raf = 0, sinceShow = -1, freed = false;
  const view = { h: 1, aimY: 0.49, dist: 2 };   // the camera, from the figure's height (place) and then the picture (fitPicture)
  function aimCamera() {
    camera.position.set(0, view.aimY + view.dist * 0.18, view.dist);
    camera.near = view.dist / 50; camera.far = view.dist * 10;
    camera.lookAt(0, view.aimY, 0);
    camera.updateProjectionMatrix();
  }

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
    Object.assign(view, { h, aimY: h * 0.49, dist: (h * 0.6) / Math.tan(half) });
    aimCamera();
    if (typeof window !== 'undefined') window.__chvFit = { h, feet: box.min.y };
  }

  let size = '';
  const fit = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (size === `${w}x${h}`) return false;
    size = `${w}x${h}`;
    renderer.setSize(w, h, false);
    canvas.width = glCanvas.width;
    canvas.height = glCanvas.height;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return true;
  };

  // Framing from the picture itself: draw the figure alone (no stand) off the page, find the rows it
  // covers, and move the camera until its head is near the top and its feet low (TOP, FEET of the
  // height). Whatever a device does differently, this goes by what it actually drew. Runs on the first
  // frames after a figure appears (or the size changes), until it's right.
  const TOP = 0.08, FEET = 0.86;
  const pic = { top: -1, bottom: -1, tries: 0, done: false };
  const probe = document.createElement('canvas');
  const probeCtx = probe.getContext('2d', { willReadFrequently: true });
  function figureRows() {
    const W = glCanvas.width, H = glCanvas.height;
    if (!W || !H) return null;
    stand.visible = blob.visible = false;
    renderer.render(scene, camera);
    stand.visible = blob.visible = true;
    if (probe.width !== W || probe.height !== H) { probe.width = W; probe.height = H; }
    probeCtx.clearRect(0, 0, W, H);
    probeCtx.drawImage(glCanvas, 0, 0);
    const data = probeCtx.getImageData(0, 0, W, H).data;
    let top = -1, bottom = -1;
    for (let y = 0; y < H && top < 0; y++) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 24) { top = y; break; }
    for (let y = H - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 24) { bottom = y; break; }
    return top < 0 ? null : { top, bottom, H };
  }
  function fitPicture() {
    const r = figureRows();
    if (!r) return;
    Object.assign(pic, { top: r.top, bottom: r.bottom });
    const { H } = r;
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const perPx = (2 * view.dist * Math.tan(half)) / H;            // world units per pixel at the figure
    const cutTop = r.top <= 1, cutBottom = r.bottom >= H - 2;
    if (cutTop || cutBottom) {
      // Off an edge: its drawn size says too little. Turn toward the missing part and step back.
      view.aimY += (cutTop ? 1 : -1) * 0.25 * H * perPx;
      if (cutTop && cutBottom) view.dist *= 1.25;
    } else {
      const span = (r.bottom - r.top) / H, want = FEET - TOP;
      const centre = (r.top + r.bottom) / 2 / H, wantCentre = (TOP + FEET) / 2;
      view.aimY -= (centre - wantCentre) * H * perPx;               // drawn too low → aim lower
      view.dist *= Math.min(1.4, Math.max(0.7, span / want));
      pic.done = Math.abs(centre - wantCentre) < 0.012 && Math.abs(span / want - 1) < 0.03;
    }
    aimCamera();
  }

  // Triple-tap the figure: guide lines and numbers, for reporting a problem.
  //   cyan: the middle of the picture; green: where the top and bottom should be; magenta: where the
  //   figure and stand were found; yellow: where the camera's maths says the head and feet should be.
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
  const rowOf = (y) => { const v = new THREE.Vector3(0, y, 0).project(camera); return Math.round((1 - v.y) / 2 * canvas.height); };
  function drawGuides() {
    const W = canvas.width, H = canvas.height, line = (y, c, dash = []) => { ctx.strokeStyle = c; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); };
    ctx.lineWidth = 2;
    line(H / 2, '#3fd0ff'); ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    line(TOP * H, '#5fd36a', [6, 6]); line(FEET * H, '#5fd36a', [6, 6]);
    if (pic.top >= 0) { line(pic.top, '#ff4fd8'); line(pic.bottom, '#ff4fd8'); }
    line(rowOf(view.h), '#ffd24a', [2, 4]); line(rowOf(0), '#ffd24a', [2, 4]);
    ctx.setLineDash([]);
  }
  const debugText = () => {
    const gl = renderer.getContext();
    const vp = gl.getParameter(gl.VIEWPORT);
    return `css ${canvas.clientWidth}×${canvas.clientHeight} · canvas ${canvas.width}×${canvas.height} · gl ${glCanvas.width}×${glCanvas.height}` +
      ` (buffer ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}, viewport ${[...vp].join(',')}) · dpr ${devicePixelRatio.toFixed(2)}` +
      ` · found rows ${pic.top}–${pic.bottom} · maths head ${rowOf(view.h)} feet ${rowOf(0)} · h ${view.h.toFixed(3)} aim ${view.aimY.toFixed(3)} dist ${view.dist.toFixed(3)}` +
      ` · framed in ${pic.tries} pass${pic.tries === 1 ? "" : "es"}`;
  };
  const frame = () => {
    raf = 0;
    if (!canvas.isConnected) { free(); return; }   // left the page
    const dt = Math.min(0.05, clock.getDelta());
    if (fit() && current) { pic.done = false; pic.tries = 0; }
    turntable.rotation.y += dt * 0.5;
    current?.update(dt);
    if (current && sinceShow >= 0) {
      sinceShow++;
      if (sinceShow === 1) place(current);                  // once the pose has settled a frame
    }
    // Framing: every pass at once, inside this frame, before anything is shown (each pass draws the
    // figure off the page and looks at it), so the camera is never seen settling.
    if (current && sinceShow >= 1 && !pic.done) {
      while (!pic.done && pic.tries < 12) { pic.tries++; fitPicture(); }
      pic.done = true;                                       // good enough, if it never got exact
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ready = !!current && pic.done;
    if (ready) {
      renderer.render(scene, camera);
      ctx.drawImage(glCanvas, 0, 0, canvas.width, canvas.height);
    }
    if (canvas.style.opacity !== (ready ? '1' : '0')) canvas.style.opacity = ready ? '1' : '0';
    if (debug) { drawGuides(); debug.textContent = debugText(); }
    raf = requestAnimationFrame(frame);
  };
  // Give the graphics memory back: everything here goes, and the next page to show a figure builds it afresh.
  function free() {
    freed = true;
    clock.stop();
    if (current) { turntable.remove(current.root); current.dispose(); current = null; }
    renderer.dispose();
    renderer.forceContextLoss();
    if (preview?.canvas === canvas) preview = null;
  }
  const run = () => { if (!raf) { clock.start(); raf = requestAnimationFrame(frame); } };

  async function show(modelId, onState = () => {}) {
    wanted = modelId;
    if (current) { turntable.remove(current.root); current.dispose(); current = null; }
    if (!modelId) { onState('none'); run(); return; }
    onState('loading');
    await chars.want(`inv:${modelId}`);   // (only the seated investigators load up front)
    if (freed || wanted !== modelId) return;   // the page closed, or another was picked meanwhile
    const ch = chars.make(`inv:${modelId}`, { keepStatic: true });
    if (!ch) { onState('none'); run(); return; }
    current = ch;
    turntable.add(ch.root);
    ch.update(0);
    place(ch);
    sinceShow = 0;                    // measured again next frame, then framed from the picture
    Object.assign(pic, { top: -1, bottom: -1, tries: 0, done: false });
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
