// GL Glass Broken Outward (redesigned 2026-12-29). The board's own window with one pane burst: a real hole in its glass
// (render/brokenGlass.js), long teeth still standing in the rim, cracks running from it to the frame. Every piece lies
// out of doors, thrown in a fan far from the wall, the biggest slabs dropped against its foot. On the room's side the
// floor is bare: not one splinter.
// Beat: a glint runs out over the pieces, away from the window, and each one shivers as it passes, as if what broke
// out were only now walking off across them.
//
// True of every holder: something went out through it. No size, no track, no blood.
import * as THREE from 'three';
import { clamp01, noise } from './relief.js';
import { RIM, holeIn, inHole, rimAt } from '../brokenGlass.js';

const TAU = Math.PI * 2, GLASS = 0.061;   // half the thickness of the board's glass, metres
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const SPAN = 1.75, PX = 512;              // the cracks' picture reaches this many half widths from the hole's middle

// The cracks in what is left of the pane: pale lines with a dark side, so they read on glass that is lit or dark.
function bakeCracks() {
  const light = new Float32Array(PX * PX), dark = new Float32Array(PX * PX), r = rand(90210);
  const px = (v) => (v / SPAN / 2 + 0.5) * PX;
  const stroke = (x0, y0, x1, y1, w0, w1) => {
    const X0 = px(x0), Y0 = px(y0), X1 = px(x1), Y1 = px(y1), n = Math.max(2, Math.ceil(Math.hypot(X1 - X0, Y1 - Y0) * 2));
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = X0 + (X1 - X0) * t, y = Y0 + (Y1 - Y0) * t, w = w0 + (w1 - w0) * t;
      for (const [buf, o] of [[light, 0], [dark, 1.6]]) {
        for (let j = Math.floor(y + o - w - 1); j <= y + o + w + 1; j++) {
          for (let i = Math.floor(x + o - w - 1); i <= x + o + w + 1; i++) {
            if (i < 0 || j < 0 || i >= PX || j >= PX) continue;
            const a = clamp01(w + 0.5 - Math.hypot(i - x - o, j - y - o)), q = j * PX + i;
            if (a > buf[q]) buf[q] = a;
          }
        }
      }
    }
  };
  function* paint() {
    // Out from the rim, forking; and here and there across from one to the next, as a web.
    const n = RIM.length, spokes = [];
    for (let i = 0; i < n; i++) {
      if (r() < 0.3) { spokes.push(null); continue; }
      const long = 0.12 + r() ** 1.5 * 0.95, pts = [];
      let a = i / n * TAU, d = RIM[i];
      for (let k = 0; k <= 5; k++) { pts.push([Math.cos(a) * d, Math.sin(a) * d]); d += long / 5; a += (r() - 0.5) * 0.09; }
      for (let k = 0; k < 5; k++) stroke(...pts[k], ...pts[k + 1], 1.35 - k * 0.2, 1.15 - k * 0.2);
      if (r() < 0.55) { const [x, y] = pts[2], b = a + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.5), l = 0.1 + r() * 0.28; stroke(x, y, x + Math.cos(b) * l, y + Math.sin(b) * l, 0.7, 0.2); }
      spokes.push({ pts });
    }
    yield;
    for (let i = 0; i < n; i++) for (const k of [1, 2, 3]) if (r() < 0.34 && spokes[i] && spokes[(i + 1) % n]) { const p = spokes[i].pts[k], q = spokes[(i + 1) % n].pts[k]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.5) stroke(...p, ...q, 0.7, 0.5); }
    yield;
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const q = j * PX + i, x = ((i + 0.5) / PX - 0.5) * 2 * SPAN, y = ((j + 0.5) / PX - 0.5) * 2 * SPAN, o = q * 4;
        if (inHole(x, y)) continue;
        // Crushed white along the broken edge.
        const d = Math.hypot(x, y), a = ((Math.atan2(y, x) / TAU + 1) % 1) * n, f = a % 1, rim = RIM[Math.floor(a) % n] * (1 - f) + RIM[Math.floor(a + 1) % n] * f;
        const frost = clamp01(1 - (d - rim) / 0.10) * clamp01(noise(x * 34, y * 34) * 1.7 - 0.45) * 0.5;
        const L = Math.max(light[q] * 0.95, frost), D = dark[q] * 0.8 * (1 - L), A = L + D, c = A ? L / A : 0;
        data[o] = 214 * c; data[o + 1] = 234 * c; data[o + 2] = 244 * c; data[o + 3] = A * 255;
      }
      if (j % 16 === 15) yield;
    }
    map.needsUpdate = true;
  }
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  return { map, work: paint() };
}

function mesh(pos, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const [name, [list, n]] of Object.entries(extra)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.computeVertexNormals();
  return g;
}

// The pieces on the ground, `out` (±1) being the way out. aRun: when the glint reaches it; aSpark: how it lies to
// the light (0..1), and 1 more on its broken edges.
function pieces(hole, out) {
  const r = rand(5171), pos = [], run = [], spark = [], p = new THREE.Vector3(), e = new THREE.Euler();
  const put = (x, y, z, size, thin, thick, rx, ry, rz) => {
    const n = size > 0.09 ? 4 + Math.floor(r() * 2) : 3, a0 = r() * TAU, ring = [];
    for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - 0.5) * 0.7) / n * TAU, l = size * (0.55 + r() * 0.6); ring.push([Math.cos(a) * l, Math.sin(a) * l * thin]); }
    e.set(rx, ry, rz);
    const at = ([u, v], h) => p.set(u, h, v).applyEuler(e).add({ x, y, z }).toArray(), tri = (...v) => pos.push(...v.flat());
    const top = ring.map((q) => at(q, thick)), was = pos.length;
    let edge = Infinity;
    for (let i = 1; i < n - 1; i++) tri(top[0], top[i + 1], top[i]);
    if (thick > 0.005) { const low = ring.map((q) => at(q, 0)); edge = pos.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(top[i], top[j], low[j]); tri(top[i], low[j], low[i]); } }
    const when = clamp01(Math.abs(z) / 4.6) + (r() - 0.5) * 0.03, s = r() ** 3 * 0.7;
    for (let i = was; i < pos.length; i += 3) { run.push(when); spark.push(i >= edge ? 1 + s : s); }
  };
  const fan = (far) => { const d = 0.3 + far * 3.9; return [hole.u + (r() + r() - 1) * (hole.rx * 0.75 + d * 0.42), out * d]; };
  for (let i = 0; i < 84; i++) { const [x, z] = fan(r() ** 1.25); put(x, 0.012 + r() * 0.01, z, 0.06 + r() ** 2.6 * 0.30, 0.16 + r() ** 1.5 * 0.6, 0.016, (r() - 0.5) * 0.22, r() * TAU, (r() - 0.5) * 0.22); }
  for (let i = 0; i < 150; i++) { const [x, z] = fan(r() ** 0.9); put(x, 0.02, z, 0.018 + r() * 0.035, 0.7, 0.004, (r() - 0.5) * 0.7, r() * TAU, (r() - 0.5) * 0.7); }
  // The slabs that only dropped: leaning on the wall under the sill.
  for (const [x, size, lean] of [[-0.62, 0.34, 1.12], [0.12, 0.26, 1.25], [0.7, 0.38, 1.05]]) put(hole.u + x * hole.rx, size * 0.62, out * (0.21 + size * 0.42), size, 0.75, 0.024, out * lean, 0, (r() - 0.5) * 0.5);
  return mesh(pos, { aRun: [run, 1], aSpark: [spark, 1] });
}

export const glassOut = {
  on: 'window',
  paint(g) {   // a little cold light through the hole
    const gr = g.createRadialGradient(128, 0, 0, 128, 0, 90);
    gr.addColorStop(0, 'rgba(120,150,180,0.16)'); gr.addColorStop(1, 'rgba(120,150,180,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 120);
  },
  prop(k, P, c) {
    const out = c.indoor ? -1 : 1, hole = c.hole = holeIn(c.variant);   // (render/discoveries.js opens it in the glass)
    // What is left of the pane.
    const web = k.bake('glassOut', bakeCracks);
    const w = Math.min(hole.half, SPAN * hole.rx), y0 = Math.max(hole.bottom, hole.v - SPAN * hole.ry), y1 = Math.min(hole.top, hole.v + SPAN * hole.ry);
    const uv = (x, y) => [(x / hole.rx / SPAN + 1) / 2, ((y - hole.v) / hole.ry / SPAN + 1) / 2];
    const quad = [[-w, y0], [w, y0], [w, y1], [-w, y0], [w, y1], [-w, y1]];
    const pane = k.add(c.wall, mesh(quad.flatMap(([x, y]) => [hole.u + x, y, 0]), { uv: [quad.flatMap(([x, y]) => uv(x, y)), 2] }),
      k.ground(new THREE.MeshBasicMaterial({ map: web.map, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    pane.renderOrder = 4;   // (over the board's glass)
    // Its broken edge, as thick as the glass.
    const edge = [], n = RIM.length, spot = (i) => { const [x, y] = rimAt(i); return [Math.max(-hole.half, Math.min(hole.half, x * hole.rx)), Math.max(hole.bottom, Math.min(hole.top, hole.v + y * hole.ry))]; };
    for (let i = 0; i < n; i++) {
      const [ax, ay] = spot(i), [bx, by] = spot(i + 1);
      if ((ay === by && (ay === hole.bottom || ay === hole.top)) || (ax === bx && Math.abs(ax) === hole.half)) continue;   // broken out to the frame
      const [x0, x1] = [ax + hole.u, bx + hole.u];
      edge.push(x0, ay, -GLASS, x1, by, -GLASS, x1, by, GLASS, x0, ay, -GLASS, x1, by, GLASS, x0, ay, GLASS);
    }
    const rim = k.add(c.wall, mesh(edge), k.ground(new THREE.MeshLambertMaterial({ color: '#a9d3cf', emissive: '#3c5a5c', transparent: true, opacity: 0.8, side: THREE.DoubleSide, flatShading: true })));
    rim.renderOrder = 4;

    // The pieces, all of them out of doors, lying on that space's own ground.
    const u = { uRun: { value: -1 }, uStir: { value: 0 } };     // (uStir: how much more it moves with somebody there to see it)
    const glass = new THREE.MeshPhongMaterial({ color: '#5f7f88', emissive: '#0c1417', specular: '#cfe4f2', shininess: 60, transparent: true, opacity: 0.8, side: THREE.DoubleSide, flatShading: true });
    glass.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRun, aSpark;\nuniform float uRun, uStir;\nvarying float vGlint, vSpark;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat past = (aRun - uRun) / (0.055 + 0.035 * uStir);\nvGlint = exp(-past * past); vSpark = aSpark;\ntransformed.y += vGlint * (0.012 * sin(uRun * 700.0 + aRun * 90.0) + uStir * 0.09 * abs(sin(uRun * 55.0 + aRun * 400.0)));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlint, vSpark;\nuniform float uStir;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(0.66, 0.84, 0.90) * (fract(vSpark) * 0.12 + step(1.0, vSpark) * 0.36 + vGlint * (1.0 + 1.2 * uStir) * (0.22 + 0.9 * fract(vSpark) + 0.4 * step(1.0, vSpark)));\ndiffuseColor.a *= mix(0.45 + 0.4 * fract(vSpark), 1.0, max(step(1.0, vSpark), vGlint));');
    };
    glass.customProgramCacheKey = () => 'clue-glass';
    const lay = k.lay(P, pieces(hole, out), k.ground(glass));
    if (out < 0) lay.userData.drape = 'beyond';
    const show = c.show = { beat: null, frame: 'wall', hole: [hole.u, hole.v, hole.rx], out };   // (for whoever finds it)
    return (t) => { const s = show.beat ?? t % 8; u.uStir.value = show.beat === null ? 0 : 1; u.uRun.value = s < 1.5 ? -1 : -0.05 + ((s - 1.5) / 4.5) * 1.3; };
  },
};
