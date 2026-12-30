// HL A Hollow Body (redesigned 2026-12-30). An iron deathbed against the wall, a chair drawn up to it where somebody sat with the dead,
// the basin and cloth they washed them with; and on the bed somebody under a sheet: chest, folded legs, the points of the feet, the
// cloth fallen into the eyes and the open mouth. The linen is stained in the shape of them. There is nobody in it.
// Beat: slowly the whole of it sinks, the chest first and the face last, until the sheet lies flat; and slowly it fills again.
//
// True of every holder (a skin left behind, a false body, somebody emptied): the sheet is never lifted, so nothing says which.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin } from './relief.js';

const PX = 512, TAU = Math.PI * 2, BED = { l: 2.0, d: 0.9, y: 0.54 }, LONG = 2.1, ROUND = 1.32;      // the sheet: metres along, and across and down its front
const HEAD = -0.77, FRONT = 0.455, CHEST = -0.3;

// --- the shape under it: how high it stands over the mattress at (x, z) -----------------------------------------------
const BODY = [   // [x, z, x, z, how far round, how high]
  [HEAD, 0, HEAD, 0, 0.105, 0.2], [-0.62, 0, -0.55, 0, 0.09, 0.1], [-0.5, -0.15, -0.5, 0.15, 0.1, 0.165], [-0.42, -0.05, -0.2, -0.04, 0.15, 0.2], [-0.42, 0.05, -0.2, 0.04, 0.15, 0.2], [-0.12, 0, 0.0, 0, 0.15, 0.135],
  [0.07, -0.07, 0.07, 0.07, 0.12, 0.155], [-0.44, -0.25, 0.1, -0.26, 0.055, 0.095], [-0.44, 0.25, 0.1, 0.26, 0.055, 0.095],
  [0.14, -0.09, 0.8, -0.07, 0.07, 0.115], [0.14, 0.09, 0.8, 0.075, 0.07, 0.115], [0.45, -0.085, 0.45, -0.085, 0.07, 0.14], [0.47, 0.085, 0.47, 0.085, 0.07, 0.145], [0.87, -0.07, 0.87, -0.07, 0.045, 0.205], [0.875, 0.085, 0.875, 0.085, 0.045, 0.2]];
function body(x, z) {
  let h = 0;
  for (const [ax, az, bx, bz, r, top] of BODY) {
    const ux = bx - ax, uz = bz - az, l = ux * ux + uz * uz, t = l ? clamp01(((x - ax) * ux + (z - az) * uz) / l) : 0, d = Math.hypot(x - ax - ux * t, z - az - uz * t) / r;
    if (d < 2) h = Math.max(h, top * (d < 1 ? mix(1, 0.72, d * d) : 0.72 * (1 - step(0.85, 2, d) ** 0.8)));
  }
  return h;
}
const dip = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
// The face: brow, nose and chin; the eyes and the mouth, where the cloth has gone in.
const hollows = (x, z) => 0.032 * (dip(x, z, -0.795, -0.036, 0.021, 0.02) + dip(x, z, -0.795, 0.036, 0.021, 0.02)) + 0.055 * dip(x, z, -0.688, 0, 0.03, 0.023);
const face = (x, z) => 0.026 * dip(x, z, -0.752, 0, 0.032, 0.013) + 0.012 * dip(x, z, -0.825, 0, 0.018, 0.06) + 0.018 * dip(x, z, -0.645, 0, 0.018, 0.03) - hollows(x, z);
const pillow = (x, z) => 0.075 * (1 - step(0.12, 0.19, Math.abs(x + 0.8))) * (1 - step(0.27, 0.38, Math.abs(z)));
const crease = (x, z) => 0.012 * (fbm(x * 7 + z * 3, z * 9, 3) - 0.4) + 0.006 * Math.sin(x * 23 + 6 * fbm(x * 3, z * 3, 2)) * step(0.1, 0.4, Math.abs(z));

// --- its picture ---------------------------------------------------------------------------------------------------------
const PLAIN = { iron: '#2a2522', rust: '#5b3320', enamel: '#a9a698', water: '#3a332a', rag: '#8b8272' }, NAMES = Object.keys(PLAIN), SHEET = 330;
function bakeSheet() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  const LINEN = lin('#a69e88'), GREY = lin('#7d786c'), SEEP = lin('#6f5730'), DARK = lin('#33261a'), MOULD = lin('#4f5546'), TICK = lin('#8f8570'), STRIPE = lin('#3d4654'), OAK = lin('#4a3020'), PALE = lin('#75563c'), plain = NAMES.map((n) => lin(PLAIN[n]));
  const to = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp01(t)));
  const linen = (x, s) => {
    const z = s - 0.45, on = z < FRONT, wob = 0.03 * (fbm(x * 11, z * 11, 3) - 0.5), h = on ? body(x + wob, z + wob) : 0, weave = 0.94 + 0.06 * Math.sin(x * 1500) * Math.sin(z * 1500);
    let c = to(LINEN, GREY, 0.2 + 0.7 * step(0.4, 0.75, fbm(x * 4 + 8, z * 4, 4)));
    // What came through it: dark where they lay, a tide line round them; worst at the mouth and the middle.
    c = to(c, SEEP, 0.5 * step(0.03, 0.12, h) * (0.5 + 0.8 * fbm(x * 6, z * 6, 3)) + 0.6 * step(0.022, 0.0, Math.abs(h - 0.045)) * step(0.35, 0.6, fbm(x * 5 + 3, z * 5, 2)));
    c = to(c, DARK, (0.35 + 0.9 * fbm(x * 38, z * 38, 3)) * (0.6 * dip(x, z, -0.683, 0.006, 0.036, 0.026) + 0.42 * dip(x, z, -0.665, 0.07, 0.03, 0.06)) + 0.2 * (0.4 + fbm(x * 30, z * 30, 2)) * dip(x, z, -0.795, 0, 0.03, 0.075) + 0.4 * step(0.5, 0.72, fbm(x * 5 + 40, z * 5, 3)) * step(0.05, 0.14, h));
    c = to(c, MOULD, 0.65 * step(0.6, 0.8, fbm(x * 8 + 70, z * 8, 3)) + 0.7 * step(0.86, 0.95, noise(x * 55, z * 55)) * step(0.5, 0.7, fbm(x * 3, z * 3 + 9, 2)));
    // Folded away for years: its creases; the hem.
    const fold = Math.min(Math.abs(((x + 1.05) % 0.35) - 0.175), Math.abs(((s + 0.02) % 0.33) - 0.165));
    c = to(c, GREY, 0.5 * (1 - step(0, 0.006, fold))); if (s > ROUND - 0.03) c = to(c, DARK, 0.35 + 0.4 * noise(x * 30, 2));
    return c.map((v) => v * weave);
  };
  function* paint() {
    for (let j = 0; j < PX; j++) {
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, x = (i + 0.5) / PX, y = (j - SHEET) / (PX - SHEET - 12); let c;
        if (j < SHEET) c = linen((x - 0.5) * LONG, (j + 0.5) / SHEET * ROUND);
        else if (j >= PX - 12) c = plain[Math.min(NAMES.length - 1, i >> 4)];
        else if (i < 256) { const f = (x * 14) % 1; c = to(f > 0.42 && f < 0.6 ? STRIPE : TICK, SEEP, 0.9 * step(0.42, 0.7, fbm(x * 9, y * 3, 3))); }
        else c = to(to(OAK, PALE, step(0.45, 0.8, fbm(x * 60, y * 4, 3))), DARK, 0.6 * fbm(x * 14, y * 5 + 4, 3));
        for (let n = 0; n < 3; n++) data[o + n] = 255 * (c[n] <= 0.0031308 ? c[n] * 12.92 : 1.055 * Math.min(1, c[n]) ** (1 / 2.4) - 0.055);
        data[o + 3] = 255;
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// --- the bed, the chair, the basin ------------------------------------------------------------------------------------------
function furniture() {
  const pos = [], uv = [], M = new THREE.Matrix4(), v = new THREE.Vector3(); let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const patch = (n) => { const t = [(NAMES.indexOf(n) * 16 + 8) / PX, (PX - 6) / PX]; return [t, t, t, t]; };
  const part = (name) => { if (PLAIN[name]) return patch(name); const [u0, w, y0, h] = name === 'tick' ? [0.01, 0.48, SHEET + 4, 160] : [0.52 + rnd() * 0.36, 0.08, SHEET + 6, 150]; return [[u0, y0 / PX], [u0 + w, y0 / PX], [u0 + w, (y0 + h) / PX], [u0, (y0 + h) / PX]]; };
  const quad = (p, t) => { for (const i of [0, 1, 2, 0, 2, 3]) { v.set(...p[i]).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(...t[i]); } };
  const put = (x, y, z, rx = 0, ry = 0, rz = 0) => M.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  const box = (w, h, d, name, bottom = false) => {
    const X = w / 2, Z = d / 2, a = () => part(name);
    quad([[-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z]], a()); quad([[X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z]], a()); quad([[-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z]], a()); quad([[-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z]], a());
    if (bottom) quad([[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z]], a());
  };
  // The bedstead: posts, rails and bars, the head higher than the foot, one bar gone.
  for (const [s, high] of [[-1, 1.12], [1, 0.86]]) {
    const x = s * (BED.l / 2 + 0.03);
    for (const z of [-1, 1]) { put(x, 0, z * 0.45); box(0.045, high, 0.045, 'iron'); put(x, high, z * 0.45, 0, 0.78); box(0.06, 0.05, 0.06, 'rust'); }
    for (const y of [0.3, high - 0.07]) { put(x, y, 0); box(0.028, 0.032, 0.88, 'iron', true); }
    for (let i = 0; i < 5; i++) if (!(s > 0 && i === 3)) { put(x, 0.32, -0.3 + i * 0.15, i === 1 ? 0.04 : 0); box(0.016, high - 0.38, 0.016, i % 2 ? 'rust' : 'iron'); }
  }
  put(0, 0.29, 0.43); box(BED.l, 0.05, 0.03, 'iron'); put(0, 0.34, 0); box(BED.l, BED.y - 0.345, BED.d - 0.02, 'tick');
  // The chair by their head, turned to them, and on it the basin.
  const C = new THREE.Matrix4().makeRotationY(2.5).setPosition(-1.42, 0, 0.62), on = (...a) => { put(...a); M.premultiply(C); };
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { on(x * 0.17, 0, z * 0.17, 0, 0, x * 0.03); box(0.035, z < 0 ? 0.93 : 0.45, 0.035, 'wood'); }
  on(0, 0.44, 0); box(0.42, 0.03, 0.4, 'wood'); for (const y of [0.62, 0.82]) { on(0, y, -0.17); box(0.34, 0.07, 0.02, 'wood', true); }
  const N = 10, ring = (r, y) => (i) => [Math.sin(i / N * TAU) * r, y, Math.cos(i / N * TAU) * r], bowl = [ring(0.09, 0.47), ring(0.165, 0.55), ring(0.15, 0.55), ring(0.13, 0.52)];
  on(0, 0, 0.01);
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) quad([bowl[k](i), bowl[k](i + 1), bowl[k + 1](i + 1), bowl[k + 1](i)], patch(k === 1 ? 'iron' : 'enamel')); quad([bowl[3](i), bowl[3](i + 1), [0, 0.52, 0], [0, 0.52, 0]], patch('water')); }
  quad([[-0.05, 0.553, 0.08], [0.06, 0.556, 0.1], [0.05, 0.558, 0.17], [-0.06, 0.556, 0.165]], patch('rag')); quad([[-0.06, 0.40, 0.205], [0.055, 0.36, 0.21], [0.05, 0.558, 0.17], [-0.06, 0.556, 0.165]], patch('rag'));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

// --- the sheet ------------------------------------------------------------------------------------------------------------------
// Fine over the face, coarse over the rest; its front hangs down, `s` metres across from the back.
const XS = [-1.0, -0.955, ...Array.from({ length: 14 }, (_, i) => -0.915 + i * 0.0245), -0.54, -0.46, -0.38, -0.3, -0.21, -0.11, 0, 0.11, 0.23, 0.35, 0.47, 0.6, 0.72, 0.79, 0.84, 0.885, 0.93, 1.0];
const ZS = [-0.44, -0.29, -0.19, -0.12, -0.075, -0.045, -0.02, 0, 0.02, 0.045, 0.075, 0.12, 0.19, 0.29, 0.4, FRONT, 0.54, 0.68, 0.84];
function sheet() {
  const nx = XS.length, n = nx * ZS.length, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), glow = new Float32Array(n), ix = [];
  const H = [], A = [], IN = [], G = [];      // (the body's height here, the sheet's own, the hollow of a feature, how late it goes)
  ZS.forEach((z, j) => XS.forEach((x, i) => {
    const k = j * nx + i, on = Math.min(z, FRONT); uv.set([x / LONG + 0.5, (z + 0.45) / ROUND * SHEET / PX], k * 2);
    H.push(body(x, on) + (Math.hypot(x - HEAD, z) < 0.2 ? face(x, z) : 0)); A.push(pillow(x, on) + 0.012 + crease(x, on)); IN.push(hollows(x, z)); G.push(x < CHEST ? (CHEST - x) * 2.2 : (x - CHEST) * 0.8);
    if (i < nx - 1 && j < ZS.length - 1) ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1)); g.setIndex(ix);
  const L = new THREE.Vector3();
  // `gone`: 0 as it lay, 1 flat; `press` at (px, pz): a hand gone into it; the light: [x, z] it's on, how strong, and from where.
  return { g, set(gone, press, px, pz, torch, lamp) {
    ZS.forEach((z, j) => XS.forEach((x, i) => {
      const k = j * nx + i, left = 1 - step(0, 0.5, gone * 1.55 - G[k]), into = press * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / 0.017), sag = 1 - 0.2 * press * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / 0.12);
      const y = BED.y + A[k] + H[k] * left * sag * (1 - into), down = Math.max(0, z - FRONT), wave = Math.sin(x * 13 + 2 * Math.sin(x * 5));
      pos[k * 3] = x; pos[k * 3 + 1] = down ? BED.y + A[k] - down * (1 + 0.06 * wave) : y; pos[k * 3 + 2] = down ? FRONT + 0.012 + down * 0.05 + (0.035 + 0.045 * wave) * step(0, 0.12, down) : z;
    }));
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    const N = g.attributes.normal;
    for (let k = 0; k < n; k++) {
      L.set(lamp[0] - pos[k * 3], lamp[1] - pos[k * 3 + 1], lamp[2] - pos[k * 3 + 2]).normalize();
      const f = Math.max(0, N.getX(k) * L.x + N.getY(k) * L.y + N.getZ(k) * L.z), d = Math.hypot(pos[k * 3] - torch[0], (pos[k * 3 + 2] - torch[1]) * 1.1), shut = 1 - Math.min(0.85, IN[k] * 17);
      glow[k] = (0.07 * (0.35 + 0.65 * f * f) + torch[2] * f ** 1.6 * Math.exp(-d * d * 5)) * shut;
    }
    g.attributes.aGlow.needsUpdate = true;
  } };
}
const lamplit = {
  onBeforeCompile(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.88, 0.7) * vGlow;');
  },
  customProgramCacheKey: () => 'clue-sheet',
};

export const hollowShape = {
  lean: 'wall',
  // (The furniture along that wall makes way, and what would stand between them and the bed.)
  clears: (c) => [-1.35, -0.6, 0.1, 0.8].flatMap((x) => [[x, c.edge ? 0.7 : 0, 0.72], [x, c.edge ? 1.6 : 0.9, 0.6]]),
  paint(g) {
    const s = g.createRadialGradient(128, 128, 10, 128, 128, 60); s.addColorStop(0, 'rgba(6,5,6,0.75)'); s.addColorStop(0.6, 'rgba(6,5,6,0.5)'); s.addColorStop(1, 'rgba(6,5,6,0)');
    g.save(); g.translate(0, -104); g.fillStyle = s; g.fillRect(60, 60, 136, 136); g.restore();
  },
  prop(k, P, c) {
    const baked = k.bake('hollowShape', bakeSheet), wall = !!c.edge, Z = wall ? 0.18 + 0.05 + BED.d / 2 : 0, K = wall ? 1 : 0.8, G = k.group(P, 0, 0, Z);
    const frame = k.texMat(baked.map, { transparent: false, emissive: '#ffe0b8', emissiveMap: baked.map, emissiveIntensity: 0.1 });
    k.add(G, furniture(), frame).castShadow = true;
    const cloth = sheet(), linen = k.add(G, cloth.g, k.texMat(baked.map, { transparent: false, flatShading: false, ...lamplit }));
    linen.castShadow = true;
    // (For whoever finds it, in their own metres: x along the wall, z out from it. `close`: where the camera goes, and at what.)
    const at = (x, y, z) => [x * K, y * K, (z + Z) * K];
    const show = c.show = { beat: null, frame: 'wall', stands: true, hand: [(CHEST - 0.14) * K, BED.y * K], out: (Z + FRONT + 0.06) * K, K, Z, chest: at(CHEST, BED.y + 0.2, 0.06), face: at(HEAD, BED.y + 0.2, 0), gone: 0, press: 0, at: [CHEST, 0.1], light: [CHEST, 0, 0], zoom: 0,
      close: { at: at(HEAD + 0.05, BED.y + 0.1, -0.07), from: at(HEAD + 0.84, BED.y + 0.62, -0.12) } };
    let was = '';
    return (t) => {
      const own = show.beat === null, s = t % 14, gone = own ? step(5, 8, s) * (1 - step(9.5, 13.5, s)) : show.gone, key = [gone, own ? 0 : show.press, ...show.at, ...show.light].map((x) => x.toFixed(3)).join();
      if (key === was) return;
      was = key;
      cloth.set(gone, own ? 0 : show.press, ...show.at, own ? [0, 0, 0] : show.light, own ? [-1.6, 2, 1.1] : [0.35, 1.75, 0.95]);
      frame.emissiveIntensity = 0.1 + 0.05 * (own ? 0 : show.light[2]);
    };
  },
};
