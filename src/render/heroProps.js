// Detailed set pieces for cutscenes only (designer, 2026-12-18: "recreate any vehicle or set piece which is in frame
// and near the camera to have a higher quality texture and higher polygon model than the budget would allow for the
// actual game"). The board draws these as a few dozen flat-coloured boxes, instanced; a cutscene (app/cutscene.js)
// hides the near ones and puts one of these in each one's place, for the length of the scene.
//
//   van          the team's early-80s van (the board's own from Blender, taken apart: vanFromBlender): driving, its sliding door opens
//   wreckedCar   the crashed red sedan (landmarks.js B.wreckedCar), door hanging open, windscreen smashed
//   barricade    the sawhorse road closure (props.js `barricade`), striped rails, ROAD CLOSED, a blinking lamp
//   cone         the traffic cone (props.js `cone`), reflective bands
//   lampPost     the cast-iron street lamp (street.js `lampPost`), fluted, its acorn globe lit or dark
//   stopSign     the stop sign (street.js `stopSign`), lettered, weathered, bolted to a punched-steel post
//   cot          an iron-framed cot with a mattress, pillow and an army blanket (Home Base's Dormitory, for the injured:
//                drawn for Home Base's 1.7x people)
//   shutter      Home Base's front gate closed: a roll-up steel shutter (board.js draws the gates rolled up); it rolls up
//
// Each is built in metres in the board piece's own frame (base at y = 0; the van and the wreck along +x, nose at
// +x; the rest as their board copies face), then scaled to cells. Painted with canvas textures (seams, rust,
// lettering, reflective sheeting) on physically based materials, lit by a small night environment map for the
// chrome and glass. Their materials aren't lifted by the terrain in the shader: the cutscene sets them on the
// ground itself (they stand still, or drive).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { m } from '../core/scale.js';
import { terrainify } from './terrain.js';
import { pieceModel, piecesFor } from './pieceModels.js';

export const HERO_KINDS = ['van', 'wreckedCar', 'barricade', 'cone', 'lampPost', 'stopSign', 'shutter', 'cot', 'lantern', 'factoryShell'];
export const COT_TOP = 0.95;   // metres: the cot's mattress top (where someone lies on it)

// --- shared bits ------------------------------------------------------------------------------------------------
let env = null;   // the night environment map (made once, with the renderer)
// A small equirectangular night: deep blue sky, a faint warm horizon (the town's lamps), dark ground. Enough for
// chrome and glass to catch something.
export function initHeroes(renderer) {
  if (env || !renderer) return;
  drawEnv(renderer);
}
// The graphics were lost and came back (app/graphicsLoss.js): the map was drawn on the graphics chip, so draw it again
// and hand it to every material that held the old one.
export function redrawHeroEnv(renderer, scene) {
  if (!env) return;
  const old = env, swap = (mm) => { if (mm?.envMap === old) mm.envMap = env; };
  drawEnv(renderer);
  mats.forEach(swap);
  scene.traverse((o) => [].concat(o.material ?? []).forEach(swap));   // (copies made for one figure or effect)
}
function drawEnv(renderer) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#0d1626'); sky.addColorStop(0.46, '#22304a'); sky.addColorStop(0.5, '#4a3f38');
  sky.addColorStop(0.53, '#141414'); sky.addColorStop(1, '#070707');
  g.fillStyle = sky; g.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 9; k++) {   // street lamps along the horizon
    const x = 14 + k * 28 + (k % 3) * 5, y = 60 + (k % 2) * 3;
    const r = g.createRadialGradient(x, y, 0, x, y, 9);
    r.addColorStop(0, 'rgba(255,214,150,0.9)'); r.addColorStop(1, 'rgba(255,214,150,0)');
    g.fillStyle = r; g.fillRect(x - 9, y - 9, 18, 18);
  }
  const moon = g.createRadialGradient(180, 22, 0, 180, 22, 12);
  moon.addColorStop(0, 'rgba(220,230,255,1)'); moon.addColorStop(1, 'rgba(220,230,255,0)');
  g.fillStyle = moon; g.fillRect(166, 8, 28, 28);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer);
  env = pm.fromEquirectangular(tex).texture;
  pm.dispose();
  tex.dispose();
}

const mats = new Map();
// A material by key, made once: standard (or physical) with the night environment, not lifted in the shader.
function mat(key, make) {
  if (!mats.has(key)) {
    const mm = make();
    if (env && mm.isMeshStandardMaterial) {   // (not what glows: a basic material is multiplied by it, to black)
      mm.envMap = env; mm.envMapIntensity ??= 1;
    }
    if (mm.side === THREE.DoubleSide) mm.shadowSide = THREE.FrontSide;   // (no shadow acne from the inside)
    terrainify(mm, { none: true });
    mats.set(key, mm);
  }
  return mats.get(key);
}
const std = (key, o) => mat(key, () => new THREE.MeshStandardMaterial(o));
const phys = (key, o) => mat(key, () => new THREE.MeshPhysicalMaterial(o));
const glow = (key, color) => mat(key, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));

// Seeded noise for the paint jobs (the same van every time).
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// Blotches (rust, dirt, chips): `n` soft spots inside the box, of colour `col`.
function blotches(g, rnd, n, [x0, y0, x1, y1], col, rmin, rmax, alpha = 0.6) {
  for (let k = 0; k < n; k++) {
    const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = rmin + rnd() * (rmax - rmin);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col.replace('A', alpha)); gr.addColorStop(0.6, col.replace('A', alpha * 0.5)); gr.addColorStop(1, col.replace('A', 0));
    g.fillStyle = gr;
    g.beginPath();
    for (let a = 0; a < 12; a++) {   // ragged edge
      const t = (a / 12) * Math.PI * 2, rr = r * (0.7 + rnd() * 0.4);
      g[a ? 'lineTo' : 'moveTo'](x + Math.cos(t) * rr, y + Math.sin(t) * rr);
    }
    g.closePath(); g.fill();
  }
}
function grain(g, w, h, rnd, n, light = 0.05) {
  for (let k = 0; k < n; k++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${light * rnd()})` : `rgba(0,0,0,${light * 1.6 * rnd()})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

// Geometry helpers (metres).
const rbox = (w, h, d, r, [x, y, z] = [0, 0, 0], seg = 3) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)).translate(x, y, z);
const cyl = (rt, rb, h, seg, [x, y, z] = [0, 0, 0], open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y, z);
// (Points listed from the bottom up: the faces point outward.)
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function meshOf(geo, material, { cast = true, receive = true } = {}) {
  const o = new THREE.Mesh(geo, material);
  o.castShadow = cast; o.receiveShadow = receive;
  o.raycast = () => {};
  return o;
}
// Many geometries, one material: one mesh.
function merged(geos, material, opts) { return meshOf(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), material, opts); }

// A wheel (metres, axle along z, centred): tyre with tread, steel rim and a chrome hubcap; `flat` squashes it.
function wheel({ r = 0.36, w = 0.24, rim = '#9aa0a6', flat = 0 } = {}) {
  const g = new THREE.Group();
  const tyreMat = mat('tyre', () => {
    const tread = canvas(512, 32, (c, W, H) => {
      c.fillStyle = '#1b1b1b'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#0c0c0c';
      for (let x = 0; x < W; x += 16) { c.fillRect(x, 2, 6, H / 2 - 4); c.fillRect(x + 8, H / 2 + 2, 6, H / 2 - 4); }
    });
    tread.wrapS = THREE.RepeatWrapping; tread.repeat.set(3, 1);
    return new THREE.MeshStandardMaterial({ map: tread, roughness: 0.92, bumpMap: tread, bumpScale: 0.6, side: THREE.DoubleSide });
  });
  const hw = w / 2;
  // Tyre profile from the rim out to the tread and back: rounded shoulders.
  const pts = [];
  pts.push([r * 0.66, -hw]);
  for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 + (k / 8) * Math.PI / 2; pts.push([r - 0.04 + Math.cos(a) * 0.04, -hw + 0.04 + Math.sin(a) * 0.04 + 0.04 * 0]); }
  for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI / 2; pts.push([r - 0.04 + Math.cos(a) * 0.04, hw - 0.04 + Math.sin(a) * 0.04]); }
  pts.push([r * 0.66, hw]);
  const tyre = lathe(pts, 64).rotateX(Math.PI / 2);
  g.add(meshOf(tyre, tyreMat));
  const rimMat = std(`rim${rim}`, { color: rim, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide });
  const chrome = std('chrome', { color: '#e8ecef', metalness: 1, roughness: 0.12, side: THREE.DoubleSide });
  g.add(meshOf(lathe([[r * 0.66, -hw + 0.02], [r * 0.6, -hw * 0.2], [r * 0.4, hw * 0.4], [0.02, hw * 0.55]], 48).rotateX(Math.PI / 2), rimMat));
  g.add(meshOf(lathe([[0.001, hw + 0.035], [0.08, hw + 0.03], [0.15, hw + 0.012], [0.2, hw * 0.6]], 48).rotateX(Math.PI / 2), chrome));
  for (let k = 0; k < 5; k++) {   // lug nuts
    const a = (k / 5) * Math.PI * 2;
    g.add(meshOf(cyl(0.014, 0.014, 0.03, 6, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, hw + 0.045]).rotateX(0), chrome, { cast: false }));
  }
  if (flat) g.scale.set(1, 1 - flat, 1);
  return g;
}

// --- the van --------------------------------------------------------------------------------------------------
// Two-tone cream and brown with an orange stripe, as the board's van. Its side panels are one painted texture:
// u along the van (x -2.5..2.5 m), v up it (y 0..2.2 m).
function vanSideTexture() {
  return canvas(2048, 900, (g, W, H) => {
    const X = (x) => ((x + 2.5) / 5) * W, Y = (y) => H - (y / 2.2) * H;
    const rnd = rng(1987);
    g.fillStyle = '#e4d3a2'; g.fillRect(0, 0, W, H);                         // cream
    g.fillStyle = '#7e4c2a'; g.fillRect(0, Y(2.02), W, Y(1.2) - Y(2.02));    // brown upper
    g.fillStyle = '#cf7a2e'; g.fillRect(0, Y(1.2), W, Y(1.04) - Y(1.2));     // the orange stripe
    g.fillStyle = '#5a341c'; g.fillRect(0, Y(1.215), W, 4); g.fillRect(0, Y(1.035), W, 4);   // pinstripes
    g.fillStyle = '#f2c066'; g.fillRect(0, Y(1.125), W, 3);
    // Window rubber (the glass sits over these).
    const win = (x0, x1, y0, y1, r = 18) => { g.fillStyle = '#121416'; g.beginPath(); g.roundRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1), r); g.fill(); };
    win(-2.0, -0.55, 1.32, 1.88); win(-0.45, 0.85, 1.32, 1.88); win(1.0, 1.66, 1.3, 1.9);
    // Panel seams: cab door, sliding door, rear doors.
    g.strokeStyle = 'rgba(30,18,10,0.85)'; g.lineWidth = 3;
    for (const [x0, x1, y0, y1] of [[0.95, 1.8, 0.4, 1.95], [-0.5, 0.9, 0.36, 1.95], [-2.36, -2.36, 0.4, 2.0]]) {
      g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x0), Y(y1)); g.moveTo(X(x1), Y(y0)); g.lineTo(X(x1), Y(y1)); g.stroke();
    }
    g.beginPath(); g.moveTo(X(-0.5), Y(0.36)); g.lineTo(X(0.9), Y(0.36)); g.moveTo(X(0.95), Y(0.4)); g.lineTo(X(1.8), Y(0.4)); g.stroke();
    // The sliding door's track along the body.
    g.fillStyle = 'rgba(40,26,16,0.9)'; g.fillRect(X(-2.3), Y(1.27), X(0.9) - X(-2.3), 5);
    // Wheel arches.
    for (const x of [1.55, -1.6]) {
      g.fillStyle = '#0d0d0d';
      g.beginPath(); g.arc(X(x), Y(0.36), (0.46 / 5) * W, Math.PI, 0); g.fill();
    }
    // Rust round the arches and the sills, dirt low down, chips.
    for (const x of [1.55, -1.6]) blotches(g, rnd, 14, [X(x - 0.6), Y(0.85), X(x + 0.6), Y(0.35)], 'rgba(122,62,28,A)', 6, 26, 0.75);
    blotches(g, rnd, 24, [X(-2.4), Y(0.6), X(2.4), Y(0.33)], 'rgba(122,62,28,A)', 5, 18, 0.6);
    blotches(g, rnd, 6, [X(-2.2), Y(1.9), X(2.2), Y(1.3)], 'rgba(90,50,24,A)', 5, 14, 0.5);
    const dirt = g.createLinearGradient(0, Y(0.9), 0, Y(0.3));
    dirt.addColorStop(0, 'rgba(60,46,30,0)'); dirt.addColorStop(1, 'rgba(60,46,30,0.55)');
    g.fillStyle = dirt; g.fillRect(0, Y(0.9), W, Y(0.3) - Y(0.9));
    grain(g, W, H, rnd, 9000, 0.06);
    // Drips of grime from the window corners.
    g.strokeStyle = 'rgba(50,34,20,0.25)'; g.lineWidth = 2;
    for (let k = 0; k < 40; k++) { const x = X(-2.2 + rnd() * 4), y = Y(1.3 + rnd() * 0.05); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 3, y + 20 + rnd() * 60); g.stroke(); }
  });
}
function plateTexture(text) {
  return canvas(256, 128, (g, W, H) => {
    g.fillStyle = '#e9e4d2'; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, 10); g.fill();
    g.strokeStyle = '#2a4a7a'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#2a4a7a'; g.font = '700 22px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('HAWTHORN BEND', W / 2, 30);
    g.fillStyle = '#1a2a44'; g.font = '800 54px ui-monospace, monospace'; g.fillText(text, W / 2, 92);
    g.fillStyle = 'rgba(90,60,30,0.35)'; g.fillRect(0, H - 22, W, 22);
  });
}

const ARCH_R = 0.47;     // the van's wheel arches (the wheels: radius ~0.36 at y 0.36)
// The van the board has (render/pieceModels.js; tools/blender/make_set_street.py `van`), taken apart: it is one mesh, and
// here its wheels turn and its passenger door (+z) slides.
const DOOR = [-0.62, 0.62];          // metres along it: the door's edges, as painted
const AXLES = [1.55, -1.6], TYRE = 0.36;
function vanFromBlender(geo) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).scale(1 / m(1), 1 / m(1), 1 / m(1));
  const { position: P, normal: N, color: C } = g.attributes;
  const bins = { body: [], door: [], wheels: [[], [], [], []] };
  const vert = (i) => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), C.getX(i), C.getY(i), C.getZ(i)];
  // The part of a polygon on one side of x = at.
  const cut = (poly, at, side) => poly.flatMap((p, k) => {
    const q = poly[(k + 1) % poly.length], a = (p[0] - at) * side, b = (q[0] - at) * side;
    const mid = a * b < 0 ? [p.map((v, j) => v + (q[j] - v) * (a / (a - b)))] : [];
    return a >= 0 ? [p, ...mid] : mid;
  });
  const add = (bin, poly) => { for (let k = 1; k + 1 < poly.length; k++) bin.push(poly[0], poly[k], poly[k + 1]); };
  for (let i = 0; i < P.count; i += 3) {
    const tri = [vert(i), vert(i + 1), vert(i + 2)];
    const w = AXLES.findIndex((x) => tri.every((p) => Math.abs(p[2]) > 0.74 && Math.hypot(p[0] - x, p[1] - TYRE) < TYRE + 0.03));
    if (w >= 0) add(bins.wheels[w * 2 + (tri[0][2] < 0 ? 1 : 0)], tri);
    else if (tri.every((p) => p[2] > 0.85)) {
      add(bins.door, cut(cut(tri, DOOR[0], 1), DOOR[1], -1));
      add(bins.body, cut(tri, DOOR[0], -1));
      add(bins.body, cut(tri, DOOR[1], 1));
    } else add(bins.body, tri);
  }
  g.dispose();
  const made = (list, [x, y, z] = [0, 0, 0]) => {
    const out = new THREE.BufferGeometry();
    for (const [name, at] of [['position', 0], ['normal', 3], ['color', 6]]) out.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap((v) => v.slice(at, at + 3)), 3));
    return meshOf(out.translate(-x, -y, -z), std('piece', { vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
  };
  const door = made(bins.door), wheels = bins.wheels.map((list, k) => {
    const at = [AXLES[k >> 1], TYRE, 0], w = made(list, at);
    w.position.set(...at);
    root.add(w);
    return w;
  });
  body.add(made(bins.body), door);
  // Dark inside, behind the door.
  body.add(meshOf(new THREE.BoxGeometry(3.4, 1.5, 1.66).translate(-0.4, 1.16, 0), std('vanInside', { color: '#0b0a09', roughness: 1, side: THREE.BackSide }), { cast: false }));
  for (const z of [0.68, -0.68]) {
    body.add(meshOf(cyl(0.12, 0.12, 0.03, 24).rotateZ(Math.PI / 2).translate(2.49, 0.72, z), glow('lampOn', '#fff1cf'), { cast: false }));
    body.add(meshOf(rbox(0.04, 0.28, 0.16, 0.02, [-2.45, 0.94, z * 1.26]), glow('tail', '#ff2a18'), { cast: false }));
  }
  return driven({ root, body, wheels, door });
}
function buildVan() {
  const model = pieceModel('van');
  if (model) return vanFromBlender(model.geo);
  const root = new THREE.Group();
  const body = new THREE.Group();     // pitches when it brakes
  root.add(body);
  const side = vanSideTexture();
  side.wrapS = side.wrapT = THREE.ClampToEdgeWrapping;
  side.repeat.set(1 / 5, 1 / 2.2); side.offset.set(0.5, 0);
  const paintSide = phys('vanSide', { map: side, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.5 });
  const paintWall = phys('vanWall', { vertexColors: true, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.5 });
  // The body's side profile (x along, y up), extruded across. Short hood, raked windscreen, square back.
  const P = new THREE.Shape();
  // (The wheel arches cut out of the bottom, so the wheels sit in open wells: before, the panel ran across them and
  // its pale bottom edge showed over the black tyres.)
  P.moveTo(-2.36, 0.32);
  for (const x of [-1.6, 1.55]) { P.lineTo(x - ARCH_R, 0.32); P.absarc(x, 0.36, ARCH_R, Math.PI, 0, true); P.lineTo(x + ARCH_R, 0.32); }
  P.lineTo(2.3, 0.32); P.quadraticCurveTo(2.44, 0.32, 2.44, 0.46);
  P.lineTo(2.44, 1.04); P.quadraticCurveTo(2.44, 1.18, 2.28, 1.2);
  P.lineTo(1.9, 1.23);
  P.lineTo(1.56, 1.96); P.quadraticCurveTo(1.5, 2.04, 1.38, 2.04);
  P.lineTo(-2.22, 2.05); P.quadraticCurveTo(-2.4, 2.05, -2.4, 1.9);
  P.lineTo(-2.405, 2.0); P.lineTo(-2.41, 1.2); P.lineTo(-2.415, 1.04);   // (the back in its colour bands)
  P.lineTo(-2.42, 0.44); P.quadraticCurveTo(-2.42, 0.32, -2.36, 0.32);
  const W = 1.9;
  let shell = new THREE.ExtrudeGeometry(P, { depth: W, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 4, curveSegments: 10 });
  shell.translate(0, 0, -W / 2);
  shell = shell.toNonIndexed();
  // Its walls (front, roof, back, the bevels) coloured by height, face by face: cream, orange, brown, cream roof.
  {
    const pos = shell.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      c.set(y > 2.0 ? '#e4d3a2' : y > 1.2 ? '#7e4c2a' : y > 1.04 ? '#cf7a2e' : '#e4d3a2');
      // The arches' tunnels (the wheel wells): dark.
      const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      if (y < 0.36 + ARCH_R + 0.06 && [-1.6, 1.55].some((ax) => Math.hypot(x - ax, y - 0.36) < ARCH_R + 0.06)) c.set('#141414');
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    shell.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const shellMesh = meshOf(shell, [paintSide, paintWall]);
  body.add(shellMesh);

  // Glass: windscreen, cab windows, side and rear windows (dark, glossy, catching the sky).
  const glass = phys('vanGlass', { color: '#0b1014', metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.82, clearcoat: 1, side: THREE.DoubleSide });
  const ws = new THREE.PlaneGeometry(1.68, 0.81);
  const wsMesh = meshOf(ws, glass, { cast: false });
  wsMesh.position.set(1.79, 1.62, 0);
  wsMesh.rotation.set(0, Math.PI / 2, 0);
  wsMesh.rotateX(-Math.atan2(0.34, 0.73));
  body.add(wsMesh);
  for (const s of [1, -1]) {
    const zs = s * (W / 2 + 0.052);
    const pane = (x0, x1, y0, y1) => {
      const gg = rbox(x1 - x0, y1 - y0, 0.01, 0.05, [(x0 + x1) / 2, (y0 + y1) / 2, zs]);
      body.add(meshOf(gg, glass, { cast: false }));
    };
    pane(-1.96, -0.59, 1.36, 1.84); pane(-0.41, 0.81, 1.36, 1.84);
    // Cab door window: a trapezoid under the raked pillar.
    const t = new THREE.Shape();
    t.moveTo(1.04, 1.34); t.lineTo(1.82, 1.34); t.lineTo(1.6, 1.86); t.lineTo(1.04, 1.86); t.closePath();
    const tg = new THREE.ShapeGeometry(t).translate(0, 0, zs);
    body.add(meshOf(tg, glass, { cast: false }));
  }
  // (Rear windows and tail lights stand 2-3 cm proud of the back: closer, they flickered against it.)
  for (const z of [-0.45, 0.45]) body.add(meshOf(rbox(0.01, 0.42, 0.78, 0.05, [-2.485, 1.62, z]), glass, { cast: false }));
  // Inside, seen through the glass: the seats, the dash and the wheel.
  const vinyl = std('vinyl', { color: '#3a2a20', roughness: 0.7 });
  for (const z of [-0.45, 0.45]) {
    body.add(meshOf(rbox(0.5, 0.14, 0.52, 0.05, [1.05, 0.98, z]), vinyl));
    body.add(meshOf(rbox(0.14, 0.62, 0.52, 0.05, [0.78, 1.3, z]).rotateZ(0.12), vinyl));
  }
  body.add(meshOf(rbox(0.3, 0.2, 1.7, 0.05, [1.78, 1.2, 0]), std('dash', { color: '#1c1a18', roughness: 0.8 })));
  const steer = new THREE.TorusGeometry(0.19, 0.018, 10, 40).rotateY(Math.PI / 2).rotateZ(0.5).translate(1.5, 1.38, -0.45);
  body.add(meshOf(steer, std('rubber', { color: '#101010', roughness: 0.85 })));

  // Chrome: bumpers, grille, trims; the lamps.
  const chrome = std('chrome', { color: '#e8ecef', metalness: 1, roughness: 0.12, side: THREE.DoubleSide });
  const black = std('rubber', { color: '#101010', roughness: 0.85 });
  for (const x of [2.5, -2.48]) body.add(meshOf(rbox(0.16, 0.24, 2.06, 0.06, [x, 0.42, 0], 4), chrome));
  body.add(meshOf(rbox(0.05, 0.36, 0.98, 0.03, [2.465, 0.76, 0]), chrome));
  for (let k = 0; k < 6; k++) body.add(meshOf(rbox(0.03, 0.025, 0.9, 0.01, [2.475, 0.63 + k * 0.052, 0]), black, { cast: false }));
  const lampOn = glow('lampOn', '#fff1cf'), tail = glow('tail', '#ff2a18'), amber = glow('amber', '#ffae3a');
  const heads = [];
  for (const z of [0.7, -0.7]) {
    body.add(meshOf(rbox(0.06, 0.26, 0.4, 0.04, [2.455, 0.78, z]), chrome));
    const lens = meshOf(cyl(0.1, 0.1, 0.02, 32).rotateZ(Math.PI / 2).translate(2.49, 0.78, z), lampOn, { cast: false });
    body.add(lens); heads.push(lens);
    body.add(meshOf(rbox(0.03, 0.08, 0.22, 0.02, [2.48, 0.56, z]), amber, { cast: false }));
    body.add(meshOf(rbox(0.04, 0.42, 0.16, 0.03, [-2.49, 0.86, z * 1.24]), tail, { cast: false }));
  }
  // Plates.
  for (const [x, yaw] of [[2.59, Math.PI / 2], [-2.57, -Math.PI / 2]]) {
    const pl = meshOf(new THREE.PlaneGeometry(0.34, 0.17).rotateY(yaw).translate(x, 0.44, 0), std(`plate`, { map: plateTexture('HWB 427'), roughness: 0.6, metalness: 0.2 }), { cast: false });
    body.add(pl);
  }
  // Mirrors on arms, door handles, wipers, the arch trims.
  for (const s of [1, -1]) {
    body.add(meshOf(cyl(0.012, 0.012, 0.28, 8).rotateX(Math.PI / 2).translate(1.78, 1.62, s * 1.1), chrome));
    body.add(meshOf(rbox(0.06, 0.28, 0.16, 0.03, [1.78, 1.66, s * 1.25]), black));
    body.add(meshOf(rbox(0.012, 0.24, 0.13, 0.01, [1.81, 1.66, s * 1.25]), chrome, { cast: false }));
    for (const x of [1.0, 0.7]) body.add(meshOf(rbox(0.16, 0.035, 0.03, 0.012, [x, 1.0, s * 1.0]), chrome, { cast: false }));
    for (const x of [1.55, -1.6]) body.add(meshOf(new THREE.TorusGeometry(0.47, 0.035, 8, 40, Math.PI).translate(x, 0.36, s * 0.985), black));
    body.add(meshOf(rbox(0.6, 0.04, 0.2, 0.02, [0.2, 0.28, s * 1.0]), black));   // the step
  }
  for (const z of [-0.4, 0.3]) body.add(meshOf(rbox(0.5, 0.015, 0.02, 0.006, [1.96, 1.27, z]).rotateY(0.15), black, { cast: false }));
  // Roof rack, a tarp bundle, the rear ladder, the spare on the back door, mud flaps and the exhaust.
  const rack = std('rack', { color: '#2d3033', metalness: 0.7, roughness: 0.45 });
  for (const z of [-0.78, 0.78]) body.add(meshOf(cyl(0.022, 0.022, 2.6, 10).rotateZ(Math.PI / 2).translate(-0.6, 2.2, z), rack));
  for (const x of [-1.8, -1.0, -0.2, 0.6]) {
    body.add(meshOf(cyl(0.02, 0.02, 1.6, 10).rotateX(Math.PI / 2).translate(x, 2.2, 0), rack));
    for (const z of [-0.78, 0.78]) body.add(meshOf(cyl(0.016, 0.016, 0.14, 8, [x, 2.13, z]), rack));
  }
  const tarp = canvas(256, 256, (g, w, h) => { g.fillStyle = '#3f5a3a'; g.fillRect(0, 0, w, h); grain(g, w, h, rng(5), 4000, 0.12); g.strokeStyle = '#2c2c22'; g.lineWidth = 6; for (const x of [70, 180]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 10, h); g.stroke(); } });
  body.add(meshOf(rbox(1.3, 0.3, 1.2, 0.12, [-0.9, 2.38, 0], 5), std('tarp', { map: tarp, roughness: 0.95 })));
  for (const z of [-0.3, 0.3]) body.add(meshOf(cyl(0.015, 0.015, 1.5, 8, [-2.47, 1.3, z]), rack));
  for (let k = 0; k < 6; k++) body.add(meshOf(cyl(0.012, 0.012, 0.6, 8).rotateX(Math.PI / 2).translate(-2.47, 0.7 + k * 0.25, 0), rack));
  const spare = wheel();
  spare.rotation.y = Math.PI / 2;
  spare.position.set(-2.6, 1.05, 0.55);
  body.add(spare);
  for (const s of [1, -1]) for (const x of [1.15, -1.95]) body.add(meshOf(rbox(0.02, 0.28, 0.3, 0.01, [x, 0.3, s * 0.85]), black));
  body.add(meshOf(cyl(0.035, 0.035, 0.3, 12).rotateZ(Math.PI / 2).translate(-2.5, 0.26, 0.6), rack));

  // The sliding door (the passenger side: +z, when it faces +x): a panel painted from the same side texture,
  // over a dark doorway. door(k): 0 shut, 1 open (out, then back along its track).
  const doorway = meshOf(new THREE.PlaneGeometry(1.36, 1.56).translate(0.2, 1.16, W / 2 + 0.049), std('doorway', { color: '#050505', roughness: 1, side: THREE.DoubleSide }), { cast: false });
  doorway.visible = false;
  body.add(doorway);
  const doorGeo = new THREE.BoxGeometry(1.38, 1.58, 0.03);
  {
    // Its outer face samples the side texture where it sits.
    const uv = doorGeo.attributes.uv, pos = doorGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 0.2 + 2.5) / 5, (pos.getY(i) + 1.16) / 2.2);
  }
  doorGeo.translate(0.2, 1.16, 0);
  const doorMat = phys('vanDoor', { map: (() => { const t = side.clone(); t.repeat.set(1, 1); t.offset.set(0, 0); t.needsUpdate = true; return t; })(), roughness: 0.5, clearcoat: 0.35 });
  const door = meshOf(doorGeo, doorMat);
  door.position.z = W / 2 + 0.065;
  door.visible = false;
  body.add(door);
  const doorGlass = meshOf(rbox(1.2, 0.48, 0.01, 0.05, [0.2, 1.6, 0.02]), glass, { cast: false });
  door.add(doorGlass);

  // Wheels (spin as it drives).
  const wheels = [];
  for (const [x, z] of [[1.55, 0.86], [1.55, -0.86], [-1.6, 0.86], [-1.6, -0.86]]) {
    const wg = wheel();
    if (z < 0) wg.rotation.y = Math.PI;
    const hub = new THREE.Group();
    hub.position.set(x, 0.36, z);
    hub.add(wg);
    root.add(hub);
    wheels.push(hub);
  }
  return driven({ root, body, wheels, door, doorway, shut: W / 2 + 0.065 });
}
// What makes a van go: its beams and real headlights, its wheels, its nose dipping as it brakes, its sliding door (which
// rests at z = `shut`; with a `doorway`, both are out of sight until it opens).
function driven({ root, body, wheels, door, doorway = null, shut = 0 }) {
  // Headlight beams in the air: soft cones from each lamp.
  const beamMat = mat('vanBeamHero', () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  for (const z of [0.7, -0.7]) {
    let gg = new THREE.CylinderGeometry(1.6, 0.1, 12, 32, 16, true).rotateZ(-Math.PI / 2).translate(2.5 + 6, 0.78, z);
    gg = gg.toNonIndexed();
    const pos = gg.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { pos.setY(i, Math.max(pos.getY(i), 0.03)); const f = Math.max(0, 1 - (pos.getX(i) - 2.5) / 12) ** 1.6; col.set([f, f * 0.86, f * 0.62], i * 3); }
    gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    body.add(meshOf(gg, beamMat, { cast: false, receive: false }));
  }
  // The real headlights (they light the street and the figures): spot lights, made with the van.
  const spots = [];
  for (const z of [0.7, -0.7]) {
    const sp = new THREE.SpotLight('#ffe6bf', 5, 6, 0.45, 0.6, 1.2);   // (distance in board cells: the light isn't scaled with the van)
    sp.position.set(2.5, 0.8, z);
    sp.target.position.set(12, 0, z * 1.6);
    body.add(sp, sp.target);
    spots.push(sp);
  }

  root.scale.setScalar(m(1));
  let roll = 0, lastSpeed = 0, pitch = 0;
  root.userData.hero = {
    kind: 'van',
    lights: spots,
    // Moved `d` metres this frame at `speed` m/s: the wheels turn, the nose dips as it brakes.
    drive(d, speed, dt) {
      roll += d / 0.36;
      for (const w of wheels) w.rotation.z = -roll;
      const brake = dt > 0 ? (lastSpeed - speed) / dt : 0;
      lastSpeed = speed;
      pitch += ((brake > 0.5 ? -0.025 : 0) - pitch) * Math.min(1, dt * 6);
      body.rotation.z = pitch;
    },
    settle(dt) { lastSpeed = 0; pitch += (0 - pitch) * Math.min(1, dt * 4); body.rotation.z = pitch + Math.sin(performance.now() / 90) * 0.0008 * Math.abs(pitch) * 40; },
    // The sliding door: out from the body, then back along its track.
    door(k) {
      if (doorway) door.visible = doorway.visible = k > 0;
      const out = Math.min(1, k * 3), back = Math.max(0, (k - 0.33) / 0.67);
      door.position.z = shut + 0.08 * out;
      door.position.x = -1.25 * back;
    },
  };
  return root;
}

// --- the wrecked car --------------------------------------------------------------------------------------------
function wreckSideTexture() {
  return canvas(1536, 640, (g, W, H) => {
    const X = (x) => ((x + 2.4) / 4.8) * W, Y = (y) => H - (y / 2) * H;
    const rnd = rng(523);
    g.fillStyle = '#6e2b24'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#5a221d'; g.fillRect(0, Y(0.75), W, Y(0.3) - Y(0.75));     // the lower panels in shade
    g.fillStyle = '#1a1c1e'; g.fillRect(0, Y(0.72), W, 10);                    // rubbing strip
    g.fillStyle = '#d6d8da'; g.fillRect(0, Y(1.07), W, 4);                     // chrome belt line
    g.fillStyle = '#121416'; g.beginPath(); g.roundRect(X(-1.45), Y(1.42), X(0.85) - X(-1.45), Y(1.12) - Y(1.42), 14); g.fill();
    g.strokeStyle = 'rgba(20,8,6,0.9)'; g.lineWidth = 3;
    for (const x of [-0.3, 0.75, -1.35]) { g.beginPath(); g.moveTo(X(x), Y(0.35)); g.lineTo(X(x), Y(1.1)); g.stroke(); }
    for (const x of [1.4, -1.4]) { g.fillStyle = '#0d0d0d'; g.beginPath(); g.arc(X(x), Y(0.36), (0.45 / 4.8) * W, Math.PI, 0); g.fill(); }
    // Scrapes along the side where it slid, dents, rust, mud.
    g.strokeStyle = 'rgba(200,190,180,0.55)'; g.lineWidth = 1.5;
    for (let k = 0; k < 60; k++) { const x = X(-1 + rnd() * 3.2), y = Y(0.45 + rnd() * 0.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + rnd() * 160, y + (rnd() - 0.5) * 10); g.stroke(); }
    blotches(g, rnd, 12, [X(0.6), Y(1.0), X(2.4), Y(0.3)], 'rgba(20,6,4,A)', 10, 40, 0.5);
    blotches(g, rnd, 18, [X(-2.4), Y(0.7), X(2.4), Y(0.3)], 'rgba(110,62,30,A)', 5, 18, 0.6);
    blotches(g, rnd, 10, [X(1.2), Y(0.8), X(2.4), Y(0.3)], 'rgba(70,52,34,A)', 12, 40, 0.7);
    grain(g, W, H, rnd, 7000, 0.06);
  });
}
function crackTexture() {
  return canvas(512, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const rnd = rng(77);
    g.strokeStyle = 'rgba(230,240,245,0.85)';
    const cx = W * 0.62, cy = H * 0.42;
    for (let k = 0; k < 22; k++) {
      let x = cx, y = cy, a = (k / 22) * Math.PI * 2 + rnd() * 0.2;
      g.lineWidth = 1 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 14; s++) { a += (rnd() - 0.5) * 0.4; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); }
      g.stroke();
    }
    for (let r = 20; r < 200; r += 26 + rnd() * 20) { g.lineWidth = 0.8; g.beginPath(); for (let a = 0; a <= 40; a++) { const t = (a / 40) * Math.PI * 2; const rr = r * (0.85 + rnd() * 0.3); g[a ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * rr, cy + Math.sin(t) * rr); } g.stroke(); }
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 60); gr.addColorStop(0, 'rgba(230,240,245,0.7)'); gr.addColorStop(1, 'rgba(230,240,245,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
}
function buildWreck() {
  const root = new THREE.Group();
  const side = wreckSideTexture();
  side.repeat.set(1 / 4.8, 1 / 2); side.offset.set(0.5, 0);
  const paint = phys('wreckSide', { map: side, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.6 });
  const wall = phys('wreckWall', { color: '#6a2a24', roughness: 0.6, clearcoat: 0.2 });
  // A late-70s sedan: long bonnet, cabin, boot.
  const P = new THREE.Shape();
  P.moveTo(-2.2, 0.3); P.lineTo(2.1, 0.3); P.quadraticCurveTo(2.24, 0.3, 2.24, 0.45);
  P.lineTo(2.22, 0.82); P.lineTo(0.95, 0.98); P.lineTo(0.55, 1.46); P.lineTo(-0.95, 1.48); P.lineTo(-1.35, 1.02);
  P.lineTo(-2.15, 0.98); P.quadraticCurveTo(-2.24, 0.96, -2.24, 0.82); P.lineTo(-2.24, 0.42); P.quadraticCurveTo(-2.24, 0.3, -2.2, 0.3);
  let shell = new THREE.ExtrudeGeometry(P, { depth: 1.74, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 4, curveSegments: 8, steps: 1 });
  shell.translate(0, 0, -0.87);
  // Crumple the front: the bonnet buckles up and the nose folds in (a few subdivisions' worth of noise).
  {
    const pos = shell.attributes.position, rnd = rng(9);
    const seen = new Map();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (x < 0.9) continue;
      const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      if (!seen.has(k)) seen.set(k, [(rnd() - 0.5) * 0.08, (rnd() - 0.2) * 0.12, (rnd() - 0.5) * 0.06]);
      const [dx, dy, dz] = seen.get(k), f = (x - 0.9) / 1.35;
      pos.setXYZ(i, x - f * f * 0.35 + dx * f, y + (y > 0.7 ? f * 0.22 * Math.sin(z * 3 + 1) + dy * f : dy * f * 0.3), z + dz * f);
    }
    shell.computeVertexNormals();
  }
  root.add(meshOf(shell, [paint, wall]));
  const glass = phys('wreckGlass', { color: '#0b1014', roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1 });
  for (const s of [1, -1]) root.add(meshOf(rbox(1.25, 0.26, 0.01, 0.04, [-0.25, 1.26, s * 0.925]), glass, { cast: false }));
  // The smashed windscreen: crazed glass, sagging in.
  const ws = meshOf(new THREE.PlaneGeometry(0.66, 1.6, 8, 8), phys('wreckScreen', { color: '#1a2228', map: crackTexture(), roughness: 0.1, transparent: true, opacity: 0.9, side: THREE.DoubleSide }), { cast: false });
  {
    const pos = ws.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / 0.33, v = pos.getY(i) / 0.8; pos.setZ(i, -0.05 * (1 - u * u) * (1 - v * v)); }
    ws.geometry.computeVertexNormals();
  }
  ws.position.set(0.78, 1.23, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-Math.atan2(0.4, 0.48));
  root.add(ws);
  // The driver's door hangs open (road side, -z), hinged at its front edge.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.75, 0, -0.93);
  doorPivot.rotation.y = -1.0;
  const doorGeo = rbox(1.08, 0.72, 0.06, 0.03, [-0.54, 0.7, 0]);
  doorPivot.add(meshOf(doorGeo, paint));
  doorPivot.add(meshOf(rbox(0.9, 0.34, 0.01, 0.03, [-0.5, 1.24, 0]), glass, { cast: false }));
  doorPivot.add(meshOf(rbox(1.0, 0.6, 0.02, 0.02, [-0.54, 0.7, 0.04]), std('doorCard', { color: '#2a2420', roughness: 0.8 })));
  root.add(doorPivot);
  // Inside: seats, a wheel.
  const vinyl = std('wreckVinyl', { color: '#2b2622', roughness: 0.75 });
  for (const x of [0.15, -0.8]) root.add(meshOf(rbox(0.5, 0.5, 1.5, 0.08, [x, 0.85, 0]), vinyl));
  root.add(meshOf(new THREE.TorusGeometry(0.18, 0.02, 10, 40).rotateY(Math.PI / 2).rotateZ(0.5).translate(0.55, 1.08, -0.42), std('rubber', { color: '#101010', roughness: 0.85 })));
  // Bumpers (the front one torn half off), grille, the lamps (one still burning, one smashed).
  const chrome = std('chrome', { color: '#e8ecef', metalness: 1, roughness: 0.12, side: THREE.DoubleSide });
  root.add(meshOf(rbox(0.14, 0.18, 1.9, 0.05, [2.2, 0.28, 0.05], 4).rotateY(0.25).rotateZ(0.3), chrome));
  root.add(meshOf(rbox(0.14, 0.18, 1.86, 0.05, [-2.3, 0.42, 0], 4), chrome));
  root.add(meshOf(rbox(0.04, 0.24, 1.0, 0.02, [1.98, 0.66, 0]), std('grilleDark', { color: '#151515', roughness: 0.6, metalness: 0.5 })));
  root.add(meshOf(cyl(0.085, 0.085, 0.03, 28).rotateZ(Math.PI / 2).translate(2.0, 0.68, 0.62), glow('lampOn', '#fff1cf'), { cast: false }));
  root.add(meshOf(cyl(0.085, 0.085, 0.03, 28).rotateZ(Math.PI / 2).translate(1.98, 0.66, -0.62), std('lampDead', { color: '#2a2a28', roughness: 0.4 }), { cast: false }));
  for (const z of [0.6, -0.6]) root.add(meshOf(rbox(0.04, 0.16, 0.36, 0.02, [-2.27, 0.74, z]), glow('tailDim', '#6a140c'), { cast: false }));
  // Wheels: the front one on the road side burst flat.
  for (const [x, z, flat] of [[1.4, 0.78, 0], [1.4, -0.78, 0.22], [-1.4, 0.78, 0], [-1.4, -0.78, 0]]) {
    const w = wheel({ rim: '#7a7e82', flat });
    if (z < 0) w.rotation.y = Math.PI;
    w.position.set(x, 0.36 - flat * 0.3, z);
    root.add(w);
  }
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'wreckedCar' };
  return root;
}

// --- the barricade, the cone ------------------------------------------------------------------------------------
function stripes(w, h, ink = '#e3702a') {
  return canvas(w, h, (g, W, H) => {
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, W, H);
    g.fillStyle = ink;
    for (let x = -H; x < W + H; x += H * 1.6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H * 0.8, 0); g.lineTo(x + H * 1.8, H); g.lineTo(x + H, H); g.closePath(); g.fill(); }
    blotches(g, rng(w + h), 18, [0, 0, W, H], 'rgba(60,50,40,A)', 3, 12, 0.35);
    grain(g, W, H, rng(3), 2500, 0.08);
  });
}
function buildBarricade() {
  const root = new THREE.Group();
  const sheet = std('barricadeRail', { map: stripes(1024, 96), roughness: 0.35, metalness: 0.05 });
  const steel = std('sawhorse', { color: '#5a5c5a', roughness: 0.6, metalness: 0.6 });
  for (const y of [0.86, 0.51]) root.add(meshOf(rbox(2.4, 0.22, 0.03, 0.01, [0, y, 0.0]), sheet));
  // Legs: an A-frame at each end, splayed, braced.
  for (const x of [-1.0, 1.0]) {
    for (const s of [1, -1]) {
      const leg = cyl(0.022, 0.022, 1.06, 10).rotateX(s * 0.32).translate(x, 0.5, s * 0.16);
      root.add(meshOf(leg, steel));
    }
    root.add(meshOf(cyl(0.012, 0.012, 0.36, 8).rotateX(Math.PI / 2).translate(x, 0.28, 0), steel));
    root.add(meshOf(rbox(0.08, 0.03, 0.7, 0.01, [x, 0.97, 0]), steel));
    // A sandbag across its feet.
    const bag = new THREE.SphereGeometry(0.2, 20, 12).scale(1.5, 0.45, 0.8).translate(x, 0.07, 0.34);
    root.add(meshOf(bag, std('sandbag', { color: '#8a7a58', roughness: 1 })));
  }
  // ROAD CLOSED.
  const sign = canvas(512, 160, (g, W, H) => {
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = '#111'; g.font = '900 62px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ROAD CLOSED', W / 2, H / 2 + 4);
    blotches(g, rng(4), 10, [0, 0, W, H], 'rgba(70,60,40,A)', 4, 16, 0.3);
  });
  for (const s of [1, -1]) root.add(meshOf(new THREE.PlaneGeometry(0.9, 0.28).rotateY(s < 0 ? Math.PI : 0).translate(0, 1.15, s * 0.02), std('roadClosed', { map: sign, roughness: 0.5, side: THREE.FrontSide })));
  root.add(meshOf(rbox(0.94, 0.32, 0.02, 0.01, [0, 1.15, 0]), steel));
  // A blinking amber lamp on one end.
  root.add(meshOf(cyl(0.06, 0.07, 0.08, 16, [0.95, 1.03, 0]), std('lampHousing', { color: '#d8a020', roughness: 0.5 })));
  const lamp = meshOf(new THREE.SphereGeometry(0.075, 24, 16).translate(0.95, 1.12, 0), glow('blink', '#ffb030'), { cast: false });
  lamp.onBeforeRender = () => { lamp.visible = (performance.now() % 1100) < 520; };
  root.add(lamp);
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'barricade' };
  return root;
}
function buildCone() {
  const root = new THREE.Group();
  const bands = canvas(64, 512, (g, W, H) => {
    g.fillStyle = '#e8642a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f4f2ea'; g.fillRect(0, H * 0.22, W, H * 0.12); g.fillRect(0, H * 0.46, W, H * 0.08);
    blotches(g, rng(8), 10, [0, H * 0.6, W, H], 'rgba(50,40,30,A)', 4, 14, 0.4);
  });
  // Lathe's v runs along the profile, from its first point (the bottom) to the last (the tip).
  const cone = lathe([[0.17, 0.04], [0.165, 0.07], [0.12, 0.32], [0.07, 0.58], [0.035, 0.7], [0.0, 0.71]], 48);
  root.add(meshOf(cone, std('cone', { map: bands, roughness: 0.55 })));
  const base = rbox(0.4, 0.04, 0.4, 0.02, [0, 0.02, 0]);
  root.add(meshOf(base, std('coneBase', { color: '#b8542a', roughness: 0.7 })));
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'cone' };
  return root;
}

// --- the lamp post, the stop sign -------------------------------------------------------------------------------
function ironTexture() {
  return canvas(256, 512, (g, W, H) => {
    g.fillStyle = '#1f2c25'; g.fillRect(0, 0, W, H);
    const rnd = rng(31);
    blotches(g, rnd, 40, [0, 0, W, H], 'rgba(110,64,34,A)', 2, 8, 0.7);       // chipped paint, rust beneath
    blotches(g, rnd, 20, [0, H * 0.8, W, H], 'rgba(30,26,20,A)', 6, 20, 0.6); // grime at the foot
    grain(g, W, H, rnd, 3000, 0.07);
  });
}
function buildLampPost({ lit = true } = {}) {
  const root = new THREE.Group();
  const iron = mat('iron', () => new THREE.MeshStandardMaterial({ map: ironTexture(), roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }));
  const add = (geo) => root.add(meshOf(geo, iron));
  // Octagonal plinth, flared base, collars.
  add(new THREE.CylinderGeometry(0.28, 0.32, 0.22, 8).translate(0, 0.11, 0));
  add(lathe([[0.27, 0.22], [0.25, 0.28], [0.18, 0.4], [0.14, 0.6], [0.13, 0.75], [0.15, 0.78], [0.15, 0.84], [0.1, 0.86]], 48));
  // The fluted shaft: sixteen flutes.
  const shaft = new THREE.CylinderGeometry(0.075, 0.095, 2.5, 96, 20, true);
  {
    const pos = shaft.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), f = 1 + 0.07 * Math.max(0, Math.cos(a * 16));
      pos.setX(i, x * f); pos.setZ(i, z * f);
    }
    shaft.computeVertexNormals();
  }
  add(shaft.translate(0, 0.84 + 1.25, 0));
  for (const [r, h, y] of [[0.11, 0.07, 1.6], [0.12, 0.1, 3.32], [0.21, 0.04, 4.09]]) add(lathe([[r * 0.8, y - h / 2], [r, y - h / 3], [r, y + h / 3], [r * 0.8, y + h / 2]], 48));
  // Ladder bar with ball ends.
  add(rbox(0.8, 0.05, 0.05, 0.015, [0, 3.05, 0]));
  for (const x of [0.42, -0.42]) add(new THREE.SphereGeometry(0.045, 20, 14).translate(x, 3.05, 0));
  // Fitter, ribbed cap, finial.
  add(lathe([[0.09, 3.37], [0.13, 3.45], [0.13, 3.52], [0.1, 3.54]], 48));
  const cap = lathe([[0.21, 4.08], [0.22, 4.11], [0.15, 4.22], [0.07, 4.3], [0.03, 4.33]], 64);
  {
    const pos = cap.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), f = 1 + 0.04 * Math.cos(a * 12); pos.setX(i, x * f); pos.setZ(i, z * f); }
    cap.computeVertexNormals();
  }
  add(cap);
  add(new THREE.SphereGeometry(0.045, 20, 14).translate(0, 4.36, 0));
  add(cyl(0.004, 0.025, 0.12, 12, [0, 4.46, 0]));
  // The acorn globe: frosted glass, a filament glowing inside when lit.
  const globeMat = lit
    ? mat('globeLit', () => new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: '#ffd9a0', emissiveIntensity: 1.6, roughness: 0.3, transparent: true, opacity: 0.95, side: THREE.DoubleSide }))
    : phys('globeDark', { color: '#3d4441', roughness: 0.15, transparent: true, opacity: 0.85, clearcoat: 1, side: THREE.DoubleSide });
  const acorn = lathe([[0.09, 3.54], [0.2, 3.6], [0.24, 3.72], [0.23, 3.86], [0.17, 3.98], [0.1, 4.05], [0.06, 4.08]], 64);
  root.add(meshOf(acorn, globeMat, { cast: false }));
  if (lit) root.add(meshOf(new THREE.SphereGeometry(0.05, 16, 12).scale(1, 1.6, 1).translate(0, 3.76, 0), glow('filament', '#fff6e0'), { cast: false }));
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'lampPost', lit };
  return root;
}
function buildStopSign() {
  const root = new THREE.Group();
  const face = canvas(512, 512, (g, W, H) => {
    const oct = (r, fill) => { g.fillStyle = fill; g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k / 8) * Math.PI * 2; g[k ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); };
    g.fillStyle = '#c9c4b8'; g.fillRect(0, 0, W, H);
    oct(256, '#e6e1d4'); oct(232, '#a52a22');
    g.fillStyle = '#ebe6da'; g.font = '900 150px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('STOP', W / 2, H / 2 + 8);
    const rnd = rng(12);
    blotches(g, rnd, 26, [30, 30, W - 30, H - 30], 'rgba(220,200,190,A)', 3, 14, 0.25);   // faded
    blotches(g, rnd, 8, [30, 30, W - 30, H - 30], 'rgba(60,40,30,A)', 2, 6, 0.5);         // pocks
    g.strokeStyle = 'rgba(240,230,220,0.35)'; g.lineWidth = 1.5;
    for (let k = 0; k < 30; k++) { const x = 60 + rnd() * 390, y = 60 + rnd() * 390; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 20); g.stroke(); }
    g.fillStyle = '#d8d4c8'; g.fillRect(360, 360, 70, 28); g.fillStyle = '#3a3a3a'; g.font = '700 14px sans-serif'; g.fillText('NO BILLS', 395, 375);   // a sticker
  });
  const back = canvas(256, 256, (g, W, H) => { g.fillStyle = '#9ea2a4'; g.fillRect(0, 0, W, H); grain(g, W, H, rng(2), 3000, 0.1); blotches(g, rng(3), 12, [0, 0, W, H], 'rgba(80,80,80,A)', 4, 18, 0.4); });
  // The plate: an octagon, rounded at the corners, a few millimetres thick.
  const sh = new THREE.Shape();
  const R = 0.38;
  for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k / 8) * Math.PI * 2; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); }
  sh.closePath();
  const plate = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false, curveSegments: 6 });
  // Caps get the face texture (u, v from x, y): map -R..R onto 0..1.
  const uv = plate.attributes.uv, pos = plate.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / (2 * R) + 0.5, pos.getY(i) / (2 * R) + 0.5);
  const plateMesh = meshOf(plate, [std('stopFace', { map: face, roughness: 0.45, metalness: 0.1 }), std('stopEdge', { color: '#a8acae', roughness: 0.4, metalness: 0.7 })]);
  plateMesh.position.set(0, 2.05, 0.04);
  root.add(plateMesh);
  root.add(meshOf(new THREE.ShapeGeometry(sh, 6).rotateY(Math.PI).translate(0, 2.05, 0.039), std('stopBack', { map: back, roughness: 0.5, metalness: 0.5 }), { cast: false }));
  // The post: a punched square steel tube, galvanized, holes up its face; two bolts through the plate.
  const galv = std('galv', { color: '#9aa0a3', roughness: 0.42, metalness: 0.85 });
  root.add(meshOf(rbox(0.06, 2.3, 0.06, 0.006, [0, 1.15, 0]), galv));
  const holeMat = std('hole', { color: '#141414', roughness: 1 });
  const holes = [];
  for (let y = 0.2; y < 2.2; y += 0.0254 * 4) holes.push(cyl(0.006, 0.006, 0.002, 10).rotateX(Math.PI / 2).translate(0, y, 0.031));
  root.add(merged(holes, holeMat, { cast: false }));
  for (const y of [1.82, 2.28]) root.add(meshOf(cyl(0.012, 0.012, 0.02, 6).rotateX(Math.PI / 2).translate(0, y, 0.05), galv, { cast: false }));
  root.add(meshOf(lathe([[0.06, 0], [0.07, 0.02], [0.05, 0.08], [0.04, 0.1]], 24), std('concrete', { color: '#77756f', roughness: 0.95, side: THREE.DoubleSide })));
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'stopSign' };
  return root;
}

// The Home Base front gate's roll-up shutter, down (designer, 2026-12-19: "Monica opens the front door"): galvanised
// slats in the 5 m x 4.8 m opening (homeBoard.js homeDoor), a yellow bottom rail with a handle, the roll's drum
// housing and side guides, a push-button box on the right guide. Built across local z (the opening), facing +x;
// door(k) rolls it up (0 down, 1 rolled away into the drum).
function slatTexture() {
  return canvas(256, 1024, (g, W, H) => {
    const rnd = rng(17);
    for (let y = 0; y < H; y += 16) {
      const l = 118 + Math.floor(rnd() * 14);
      const grd = g.createLinearGradient(0, y, 0, y + 16);
      grd.addColorStop(0, `rgb(${l + 30},${l + 32},${l + 34})`); grd.addColorStop(0.5, `rgb(${l},${l + 2},${l + 4})`); grd.addColorStop(1, `rgb(${l - 40},${l - 38},${l - 36})`);
      g.fillStyle = grd; g.fillRect(0, y, W, 16);
    }
    blotches(g, rnd, 40, [0, H * 0.55, W, H], 'rgba(120,70,30,A)', 6, 28, 0.35);   // rust low down
    blotches(g, rnd, 30, [0, 0, W, H], 'rgba(40,40,40,A)', 4, 18, 0.25);
    grain(g, W, H, rnd, 6000, 0.07);
  });
}
function buildShutter() {
  const root = new THREE.Group();
  const W = 5.0, H = 4.8;
  const curtain = new THREE.Group();   // origin at the top: it shrinks upward
  const slats = new THREE.BoxGeometry(0.06, H, W, 1, 64, 1).translate(0, -H / 2, 0);
  // Ribbed: each slat's face bulges a little.
  const pos = slats.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getX(i) > 0) pos.setX(i, pos.getX(i) + Math.abs(Math.sin((pos.getY(i) / 0.105) * Math.PI)) * 0.025);
  slats.computeVertexNormals();
  curtain.add(meshOf(slats, std('shutterSlats', { map: slatTexture(), roughness: 0.55, metalness: 0.65 })));
  const rail = std('shutterRail', { color: '#c8a020', roughness: 0.5, metalness: 0.3 });
  curtain.add(meshOf(rbox(0.12, 0.14, W - 0.04, 0.02, [0, -H + 0.07, 0]), rail));
  curtain.add(meshOf(cyl(0.02, 0.02, 0.4, 10).rotateX(Math.PI / 2).translate(0.1, -H + 0.35, 0), std('shutterHandle', { color: '#2a2a2a', roughness: 0.4, metalness: 0.8 })));
  curtain.position.y = H;
  root.add(curtain);
  const steel = std('shutterSteel', { color: '#4a4e52', roughness: 0.6, metalness: 0.7 });
  root.add(meshOf(rbox(0.6, 0.6, W + 0.5, 0.06, [-0.15, H + 0.3, 0]), steel));            // the drum housing
  for (const s of [-1, 1]) root.add(meshOf(rbox(0.14, H, 0.12, 0.02, [0, H / 2, s * (W / 2 + 0.06)]), steel));   // guides
  root.add(meshOf(rbox(0.12, 0.3, 0.2, 0.02, [0.12, 1.5, W / 2 + 0.25]), std('shutterBox', { color: '#d8b020', roughness: 0.5 })));
  root.add(meshOf(new THREE.SphereGeometry(0.035, 12, 8).translate(0.19, 1.56, W / 2 + 0.25), glow('shutterBtn', '#40ff60'), { cast: false }));
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'shutter', door(k) { curtain.scale.y = Math.max(0.015, 1 - k); curtain.visible = k < 0.995; } };
  return root;
}
// The Dormitory's cot (designer, 2026-12-19: Mikey laid up in bed through the time lapse). Home Base draws people
// 1.7x life size (homeBoard.js FIGURE_SCALE), so the cot is too: 1.6 m x 3.6 m, its mattress top at COT_TOP. Along +x
// (the pillow at -x: whoever lies on it faces +x, their head falling back to the pillow).
function blanketTexture() {
  return canvas(512, 512, (g, W, H) => {
    g.fillStyle = '#56603e'; g.fillRect(0, 0, W, H);
    const rnd = rng(23);
    g.fillStyle = 'rgba(30,34,20,0.55)'; for (const y of [0.12, 0.16, 0.84, 0.88]) g.fillRect(0, y * H, W, H * 0.018);
    blotches(g, rnd, 30, [0, 0, W, H], 'rgba(30,30,20,A)', 8, 40, 0.25);
    blotches(g, rnd, 6, [W * 0.2, H * 0.3, W * 0.7, H * 0.7], 'rgba(110,30,20,A)', 6, 18, 0.35);   // he bled on it
    grain(g, W, H, rnd, 9000, 0.09);
  });
}
function buildCot() {
  const root = new THREE.Group();
  const L = 3.6, W = 1.6, T = COT_TOP;
  const iron = std('cotIron', { color: '#3e4240', roughness: 0.55, metalness: 0.7 });
  // Frame: two rails, the legs, a head and a foot rail.
  for (const s of [-1, 1]) root.add(meshOf(cyl(0.05, 0.05, L, 12).rotateZ(Math.PI / 2).translate(0, T - 0.28, s * W / 2), iron));
  for (const x of [-L / 2, L / 2]) for (const s of [-1, 1]) root.add(meshOf(cyl(0.05, 0.05, T - 0.2, 10, [x, (T - 0.2) / 2, s * W / 2]), iron));
  root.add(meshOf(cyl(0.05, 0.05, 1.1, 10, [-L / 2, T + 0.25, -W / 2]), iron), meshOf(cyl(0.05, 0.05, 1.1, 10, [-L / 2, T + 0.25, W / 2]), iron));
  for (const y of [T + 0.25, T + 0.75]) root.add(meshOf(cyl(0.04, 0.04, W, 10).rotateX(Math.PI / 2).translate(-L / 2, y, 0), iron));
  root.add(meshOf(cyl(0.04, 0.04, W, 10).rotateX(Math.PI / 2).translate(L / 2, T - 0.05, 0), iron));
  // Mattress (ticking), pillow, the blanket thrown over the lower half.
  root.add(meshOf(rbox(L - 0.1, 0.22, W - 0.1, 0.08, [0, T - 0.11, 0], 4), std('cotMattress', { color: '#c8c2ae', roughness: 0.95 })));
  root.add(meshOf(new THREE.SphereGeometry(0.5, 20, 12).scale(0.7, 0.28, 1.25).translate(-L / 2 + 0.45, T + 0.08, 0), std('cotPillow', { color: '#e4dfd0', roughness: 1 })));
  const blanket = new THREE.BoxGeometry(L * 0.55, 0.05, W + 0.2, 24, 1, 12).translate(L * 0.2, T + 0.03, 0);
  const pos = blanket.attributes.position;
  for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i); if (Math.abs(z) > W / 2 - 0.05) pos.setY(i, pos.getY(i) - (Math.abs(z) - (W / 2 - 0.05)) * 2.6); pos.setY(i, pos.getY(i) + Math.sin(pos.getX(i) * 5) * 0.02); }
  blanket.computeVertexNormals();
  root.add(meshOf(blanket, std('cotBlanket', { map: blanketTexture(), roughness: 1, side: THREE.DoubleSide })));
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'cot' };
  return root;
}
// --- the factory's roof (Home Base, a cutscene's interior) -----------------------------------------------------
// Designer, 2026-12-20: indoor scenes get a roof and their own light; Home Base looks like the inside of a dingy
// factory. Over the board's outer walls (6 m, render/board.js ui.homeWalls): a band of corrugated sheet up to a high
// flat roof (11.5 m), a row of grimy steel-sashed windows round it (they brighten by day: userData.daylight(k)),
// steel trusses every 7 m across the short span with purlins over them, columns down the long walls, and dead
// pendant lamps hanging from the trusses. Built in metres, centred, the long side along x (`d` by `w`); the roof and
// the band cast the moon's shadow, so inside only the scene's own lights show.
const SHELL_WALL = 5.9, SHELL_H = 11.5;
function corrugated(seed, base, rust) {
  return canvas(256, 256, (g, w, h) => {
    const rnd = rng(seed);
    for (let x = 0; x < w; x += 16) {
      const gr = g.createLinearGradient(x, 0, x + 16, 0);
      gr.addColorStop(0, base[0]); gr.addColorStop(0.5, base[1]); gr.addColorStop(1, base[0]);
      g.fillStyle = gr; g.fillRect(x, 0, 16, h);
    }
    blotches(g, rnd, 26, [0, 0, w, h], rust, 6, 30, 0.55);
    for (let k = 0; k < 40; k++) {   // run-down streaks
      const x = rnd() * w, y = rnd() * h * 0.6;
      g.fillStyle = `rgba(40,24,14,${0.15 + rnd() * 0.25})`; g.fillRect(x, y, 2 + rnd() * 3, 30 + rnd() * 120);
    }
    grain(g, w, h, rnd, 3000, 0.08);
  });
}
function sashTexture() {
  return canvas(256, 192, (g, w, h) => {
    const rnd = rng(77);
    g.fillStyle = '#1a1c1a'; g.fillRect(0, 0, w, h);
    const cols = 6, rows = 4, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const broken = rnd() < 0.08, dark = rnd() < 0.12;
      const v = broken ? 8 : dark ? 60 : 120 + rnd() * 50;
      g.fillStyle = `rgb(${v * 0.82},${v * 0.92},${v * 0.8})`;
      g.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
    }
    blotches(g, rnd, 30, [0, 0, w, h], 'rgba(48,40,26,A)', 6, 26, 0.6);   // grime
    grain(g, w, h, rnd, 2500, 0.1);
  });
}
// A box (metres) whose UVs run in metres over its faces (`per` metres a texture repeat).
function planarBox(w, h, d, [x, y, z], per = 4) {
  const gg = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const pos = gg.attributes.position, nor = gg.attributes.normal, uv = gg.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i));
    const [u, v] = ax > 0.5 ? [pos.getZ(i), pos.getY(i)] : ay > 0.5 ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)];
    uv.setXY(i, u / per, v / per);
  }
  return gg;
}
function buildFactoryShell({ d = 119, w = 91 } = {}) {
  const root = new THREE.Group();
  const sheetTex = corrugated(31, ['#4a3a30', '#6a5446'], 'rgba(120,60,26,A)');
  sheetTex.wrapS = sheetTex.wrapT = THREE.RepeatWrapping;
  const sheet = new THREE.MeshLambertMaterial({ map: sheetTex });
  terrainify(sheet, { none: true });
  const roofTex = corrugated(53, ['#2c2a28', '#3e3a36'], 'rgba(90,50,24,A)');
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
  const roofMat = new THREE.MeshLambertMaterial({ map: roofTex });
  terrainify(roofMat, { none: true });
  const steel = new THREE.MeshLambertMaterial({ color: '#3a3c3e' });
  terrainify(steel, { none: true });
  const H = SHELL_H, T = 0.35, top = 10.2, low = 7.2, win = 4.6, bay = 7;
  // The band round the top of the walls, with a window in every 7 m bay.
  const band = [];
  const panes = [];
  for (const [len, at, along] of [[d, w / 2, 'x'], [d, -w / 2, 'x'], [w, d / 2, 'z'], [w, -d / 2, 'z']]) {
    const box = (a, b, y0, y1) => {   // from a to b along the side, y0..y1 up
      const c = (a + b) / 2, l = b - a;
      band.push(along === 'x' ? planarBox(l, y1 - y0, T, [c, y0, at]) : planarBox(T, y1 - y0, l, [at, y0, c]));
    };
    box(-len / 2 - T, len / 2 + T, SHELL_WALL, low);
    box(-len / 2 - T, len / 2 + T, top, H + 0.2);
    const n = Math.round(len / bay), step = len / n;
    for (let k = 0; k <= n; k++) {
      const c = -len / 2 + k * step, half = k === 0 || k === n ? (step - win) / 2 : (step - win) / 2;
      box(c - half, c + half, low, top);
      if (k < n) {
        const pc = c + step / 2;
        const pg = new THREE.PlaneGeometry(win, top - low).translate(0, (low + top) / 2, 0);
        if (along === 'z') pg.rotateY(Math.PI / 2);
        panes.push(along === 'x' ? pg.translate(pc, 0, at) : pg.translate(at, 0, pc));
      }
    }
  }
  root.add(merged(band, sheet, { cast: true, receive: false }));
  const sash = sashTexture();
  const glassMat = new THREE.MeshLambertMaterial({ map: sash, emissive: '#ffffff', emissiveMap: sash, emissiveIntensity: 0.012, side: THREE.DoubleSide });
  terrainify(glassMat, { none: true });
  root.add(merged(panes, glassMat, { cast: true, receive: false }));
  // The roof: one slab, a lip past the walls.
  root.add(meshOf(planarBox(d + 1.2, 0.4, w + 1.2, [0, H, 0], 6), roofMat, { cast: true, receive: false }));
  // Steel: trusses across the short span every bay, purlins along, columns down the long walls (one batch).
  const parts = [];   // [size x, size y, size z, x, y, z, tilt about x]
  const chordLo = H - 2.6, chordHi = H - 0.25, panel = 3.5;
  const nt = Math.round(d / bay);
  for (let k = 0; k <= nt; k++) {
    const x = -d / 2 + k * (d / nt);
    parts.push([0.3, 0.35, w, x, chordHi, 0, 0], [0.3, 0.3, w, x, chordLo, 0, 0]);
    const np = Math.round(w / panel), ps = w / np;
    for (let j = 0; j <= np; j++) {
      const z = -w / 2 + j * ps;
      parts.push([0.16, chordHi - chordLo, 0.16, x, (chordHi + chordLo) / 2, z, 0]);
      if (j < np) {
        const len = Math.hypot(ps, chordHi - chordLo), ang = Math.atan2(chordHi - chordLo, ps) * (j % 2 ? 1 : -1);
        parts.push([0.12, 0.12, len, x, (chordHi + chordLo) / 2, z + ps / 2, ang]);
      }
    }
    for (const s of [-1, 1]) parts.push([0.5, H, 0.35, x, H / 2, s * (w / 2 - 0.4), 0]);
  }
  for (let z = -w / 2 + panel / 2; z < w / 2; z += panel) parts.push([d, 0.2, 0.14, 0, H - 0.1, z, 0]);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(unit, steel, parts.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  parts.forEach(([a, b, c, x, y, z, rx], i) => {
    // ([x, y, z] sizes: a chord or a brace runs along z, a post up y, a purlin along x; a brace tilted about x)
    q.setFromEuler(e.set(rx, 0, 0));
    M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(a, b, c));
    inst.setMatrixAt(i, M);
  });
  inst.castShadow = false; inst.receiveShadow = false; inst.raycast = () => {};
  root.add(inst);
  // Dead pendant lamps on chains from the bottom chords: every other truss, three across.
  const shades = [], chains = [];
  for (let k = 1; k < nt; k += 2) for (const zf of [-0.3, 0, 0.3]) {
    const x = -d / 2 + k * (d / nt), z = zf * w;
    chains.push(cyl(0.03, 0.03, 1.6, 6, [x, chordLo - 0.8, z]));
    shades.push(new THREE.ConeGeometry(0.75, 0.55, 14, 1, true).translate(x, chordLo - 1.85, z));
  }
  root.add(merged(chains, steel, { cast: false, receive: false }));
  const shadeMat = new THREE.MeshLambertMaterial({ color: '#2e3a30', side: THREE.DoubleSide });
  terrainify(shadeMat, { none: true });
  root.add(merged(shades, shadeMat, { cast: false, receive: false }));
  root.scale.setScalar(m(1));
  // Day through the windows (0 night .. 1 noon): the panes glow with the sky.
  root.userData.daylight = (k) => { glassMat.emissiveIntensity = 0.012 + 0.9 * k; };
  root.userData.hero = { kind: 'factoryShell' };
  return root;
}

// A storm lantern (designer, 2026-12-20: "a single lit lantern inside the dorm where Mikey rests"), at the home's
// figure scale (1.7x, as the cot): a tin base and cap, a wire guard round a lit glass globe, a bail handle. Its
// light (a point light) is the lantern's own; a cutscene keeps it with the scene's lights.
function buildLantern() {
  const root = new THREE.Group();
  const tin = std('lanternTin', { color: '#6a5a3a', roughness: 0.6, metalness: 0.6 });
  root.add(meshOf(cyl(0.2, 0.22, 0.12, 20, [0, 0.06, 0]), tin));
  root.add(meshOf(cyl(0.12, 0.2, 0.12, 20, [0, 0.62, 0]), tin));
  root.add(meshOf(cyl(0.05, 0.05, 0.06, 10, [0, 0.71, 0]), tin));
  root.add(meshOf(lathe([[0.001, 0.12], [0.11, 0.14], [0.16, 0.26], [0.17, 0.36], [0.15, 0.48], [0.1, 0.56], [0.001, 0.57]], 24), glow('lanternGlass', '#ffcf7a'), { cast: false }));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    root.add(meshOf(cyl(0.012, 0.012, 0.46, 6, [Math.cos(a) * 0.19, 0.35, Math.sin(a) * 0.19]), tin, { cast: false }));
  }
  root.add(meshOf(new THREE.TorusGeometry(0.17, 0.012, 6, 24, Math.PI).translate(0, 0.72, 0), tin, { cast: false }));
  const light = new THREE.PointLight('#ffc070', 3.2, 3.4, 1.2);   // (distance in board cells: not scaled with the lantern)
  light.position.set(0, 0.35, 0);
  root.add(light);
  root.scale.setScalar(m(1));
  root.userData.hero = { kind: 'lantern', light };
  return root;
}

// What the board has from Blender stands in a cutscene as it is (designer, 2026-12-25: the cutscenes still had the old
// van); the copies made in code here are for what has no model, and for a pack that didn't come.
const FROM_BOARD = new Set(['barricade', 'cone']);
export const heroPieces = () => Promise.race([piecesFor(['van', ...FROM_BOARD]), new Promise((ok) => { setTimeout(ok, 8000); })]);
const BUILD = { factoryShell: buildFactoryShell, lantern: buildLantern, cot: buildCot, shutter: buildShutter, van: buildVan, wreckedCar: buildWreck, barricade: buildBarricade, cone: buildCone, lampPost: buildLampPost, stopSign: buildStopSign };
// A detailed `kind` (HERO_KINDS), in cells, base at y = 0. opts: lampPost { lit }.
export function makeHero(kind, opts = {}) {
  const model = FROM_BOARD.has(kind) && pieceModel(kind);
  if (model) return new THREE.Group().add(meshOf(model.geo.clone(), std('piece', { vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })));
  const build = BUILD[kind];
  return build ? build(opts) : null;
}
// How many triangles it has (for the record: these are well over the board's budget).
export function triangles(obj) {
  let n = 0;
  obj.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return Math.round(n);
}
export function disposeHero(obj) {
  obj.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
}
