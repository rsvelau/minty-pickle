// US A Shadow With No Owner (redesigned 2026-12-31; the scene is the designer's own). Somebody's shadow on the wall, and on the floor
// from the feet up, with nobody in them. The people of the house tried to paint it out: coat over coat of whitewash, the runs dried in it,
// the ladder and the pot left where they gave up. It is on top of every coat. The old lantern whoever found it dropped lies on the floor,
// burning low, and throws the ladder's shadow up the wall; the shadow stays where it is, whatever the lantern does.
// Beat: its face is in profile. The flame dips, and when it comes up again it has turned to look out of the wall. The next dip, it is back.
//
// True of every holder: something dark that stands in a house at night with no body of its own. No eyes, only where they would be.
//
// The wall's light is worked out in its own shader (one see-through sheet on the board's wall, one on the floor): the lantern's light and
// the ladder's shadow from where the lantern really is, in a hand or on the floor; and the shadow, which neither touches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp01, step, mix, fbm, noise } from './relief.js';

const FACE = 0.18, AREA = { x0: -1.75, x1: 1.65, h: 2.4 }, PATCH = { x0: -1.5, w: 1.7, h: 2.3 }, PX = 512;
const LAMP = { x: -0.28, z: 0.72, drop: 0.27 }, MAN = -0.8, LADDER = { x: 0.98, half: 0.19, foot: 0.52, lean: 0.225, h: 2.15 };

// --- the shadow's shape: strokes [x0, y0, r0, x1, y1, r1], metres, x from its middle ---------------------------------------------------
const fingers = (x, y, way, spread, long, curl) => [-1.5, -0.5, 0.5, 1.5].map((f, i) => { const a = way + f * spread, l = long * [0.86, 1, 0.97, 0.8][i], u = x + Math.cos(a) * l * 0.55, v = y + Math.sin(a) * l * 0.55, b = a + curl; return [[x, y, 0.017, u, v, 0.0105], [u, v, 0.0105, u + Math.cos(b) * l * 0.5, v + Math.sin(b) * l * 0.5, 0.005]]; }).flat();
const BODY = [[0, 1.38, 0.075, 0.012, 1.54, 0.052], [-0.06, 1.43, 0.05, -0.17, 1.38, 0.056], [0.06, 1.43, 0.05, 0.18, 1.37, 0.056], [-0.08, 1.36, 0.11, -0.05, 0.98, 0.095], [0.08, 1.36, 0.11, 0.05, 0.98, 0.095],
  [-0.05, 0.96, 0.095, -0.1, 0.5, 0.058], [-0.1, 0.5, 0.058, -0.12, 0, 0.05], [0.05, 0.96, 0.095, 0.09, 0.5, 0.058], [0.09, 0.5, 0.058, 0.11, 0, 0.05], [-0.18, 1.38, 0.05, -0.25, 0.98, 0.036], [-0.25, 0.98, 0.036, -0.24, 0.66, 0.026], ...fingers(-0.24, 0.64, -1.5, 0.13, 0.25, -0.1),
  [0.18, 1.37, 0.05, 0.3, 1.0, 0.037], [0.3, 1.0, 0.037, 0.31, 0.68, 0.027], ...fingers(0.31, 0.66, -1.62, 0.17, 0.27, 0.12)];
// Its head, looking along the wall; and looking out of it, bent a little to one side.
const SIDE = [[-0.05, 1.795], [-0.074, 1.765], [-0.085, 1.735], [-0.087, 1.712], [-0.08, 1.696], [-0.092, 1.672], [-0.112, 1.65], [-0.114, 1.638], [-0.096, 1.63], [-0.094, 1.618], [-0.102, 1.607], [-0.099, 1.598], [-0.091, 1.594], [-0.097, 1.584], [-0.093, 1.573], [-0.084, 1.566], [-0.09, 1.55], [-0.082, 1.532], [-0.062, 1.527], [-0.03, 1.538], [0.0, 1.55],
  [0.01, 1.48], [0.075, 1.48], [0.08, 1.57], [0.108, 1.62], [0.123, 1.68], [0.115, 1.74], [0.085, 1.79], [0.035, 1.815], [-0.01, 1.815]];
// Metres out of an outline (inside: less than none).
const outline = (P, x, y) => { let d = 9, inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j], u = c - a, v = e - b, t = clamp01(((x - a) * u + (y - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * t, y - b - v * t)); if (b > y !== e > y && x < (c - a) * (y - b) / (e - b) + a) inside = !inside; } return inside ? -d : d; };
const FRONT = [[0.004, 1.708, 0.094, 0.0, 1.64, 0.083], [-0.002, 1.64, 0.08, -0.008, 1.565, 0.05], [-0.088, 1.674, 0.019, -0.082, 1.632, 0.014], [0.091, 1.667, 0.019, 0.083, 1.626, 0.014]];
const HOLLOWS = [[-0.043, 1.672, 0.013, -0.03, 1.668, 0.013], [0.03, 1.666, 0.013, 0.043, 1.667, 0.013], [-0.03, 1.588, 0.004, 0.018, 1.586, 0.004]], FACE_AT = [-0.002, 1.65];
const far = (list, x, y) => { let d = 9; for (const [a, b, r, c, e, q] of list) { const u = c - a, v = e - b, t = clamp01(((x - a) * u + (y - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * t, y - b - v * t) - mix(r, q, t)); } return d; };

// One picture of the patch of wall it is on. r: it, its head turned; g: it, looking out; b: how bright the whitewash is; a: how thick.
function bakeWall() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  // The strokes of the brush, coat after coat: [x, y, how it slants, half its length, half its width, how bright].
  const coats = [];
  for (let i = 0; i < 64; i++) { const a = noise(i * 7.3, 1), b = noise(i * 5.1, 9), c = noise(i * 3.7, 17), side = i % 3 === 2; coats.push([MAN + (a - 0.5) * 1.15, 0.25 + 1.75 * ((i * 0.618) % 1), side ? (c - 0.5) * 0.5 : Math.PI / 2 + (c - 0.5) * 0.34, 0.24 + 0.24 * b, 0.05 + 0.025 * c, 0.5 + 0.5 * noise(i * 2.9, 31)]); }
  const runs = Array.from({ length: 26 }, (_, i) => [MAN - 0.62 + 1.24 * noise(i * 4.7, 40), 0.35 + 1.3 * noise(i * 6.1, 44), 0.12 + 0.5 * noise(i * 3.3, 48)]);
  function* paint() {
    for (let j = 0; j < PX; j++) {
      const y = (j + 0.5) / PX * PATCH.h, soft = 0.012 + (y < 1.5 ? 0.02 * (y / 1.5) : 0.02 - 0.0125 * step(1.46, 1.54, y));      // (sharp at the foot, softer the higher)
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, x = PATCH.x0 + (i + 0.5) / PX * PATCH.w; let thick = 0, tone = 0.6;
        for (const [cx, cy, way, l, w, t] of coats) {
          const u = (x - cx) * Math.cos(way) + (y - cy) * Math.sin(way), v = (y - cy) * Math.cos(way) - (x - cx) * Math.sin(way); if (Math.abs(u) > l + 0.08 || Math.abs(v) > w + 0.01) continue;
          const hair = noise(v * 260 + t * 90, u * 3), end = l - 0.1 * noise(v * 190 + t * 50, 3), k = (1 - step(end - 0.05, end + 0.05, Math.abs(u))) * (1 - step(w - 0.012, w, Math.abs(v) + 0.012 * hair)) * (0.5 + 0.65 * hair);
          if (k > 0.04) { tone = mix(tone, t * (0.78 + 0.3 * hair), Math.min(1, k * 1.2)); thick = Math.max(thick, k, Math.min(0.96, thick + k * 0.35)); }
        }
        for (const [rx, ry, l] of runs) { const d = Math.abs(x - rx - 0.004 * Math.sin(y * 20 + rx * 90)), down = ry - y; if (down > 0 && down < l) { const w = 0.004 + (down > l - 0.012 ? 0.003 : 0), k = 1 - step(w * 0.6, w, d); if (k > 0) { thick = Math.max(thick, 0.95 * k); tone = mix(tone, x < rx ? 1 : 0.62, k); } } }
        const u = x - MAN, stand = far(BODY, u, y), at = (d) => 1 - step(-soft, soft, d), ragged = 0.94 + 0.06 * fbm(x * 9, y * 9, 2), high = y > 1.45;
        // (Looking out, it is a little thinner over the face, but for where its eyes and its mouth are.)
        const thin = high ? 0.13 * (1 - step(0.035, 0.085, Math.hypot(u - FACE_AT[0], (y - FACE_AT[1]) * 0.75))) * (1 - 0.95 * (1 - step(-0.006, 0.014, far(HOLLOWS, u, y)))) : 0;
        data[o] = 255 * at(high ? Math.min(stand, outline(SIDE, u, y)) : stand) * ragged; data[o + 1] = 255 * at(high ? Math.min(stand, far(FRONT, u, y)) : stand) * ragged * (1 - thin); data[o + 2] = 255 * clamp01(tone); data[o + 3] = 255 * clamp01(thick);
      }
      if (j % 4 === 3) yield;
    }
    map.needsUpdate = true;
  }
  return { map, work: paint() };
}

// What it casts on the floor, from the foot of the wall out to where its owner's feet would be.
const FLOOR = { w: 0.66, d: 1.02 };
function bakeFloor() {
  const W = 64, H = 96, data = new Uint8Array(W * H * 4), map = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  const legs = [[-0.12, 0, 0.05, -0.105, 0.72, 0.04], [0.11, 0, 0.05, 0.1, 0.72, 0.04], [-0.105, 0.72, 0.042, -0.13, 0.9, 0.047], [0.1, 0.72, 0.042, 0.13, 0.9, 0.047]];
  function* paint() { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const z = (j + 0.5) / H * FLOOR.d, d = far(legs, ((i + 0.5) / W - 0.5) * FLOOR.w, z); data.set([3, 3, 5, 244 * (1 - step(-0.008, 0.01, d))], (j * W + i) * 4); } map.needsUpdate = true; yield; }
  return { map, work: paint() };
}

// --- what is really there -------------------------------------------------------------------------------------------------------------
const parts = () => {
  const list = [], M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  const put = (g, colour, warm = 0) => {
    g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); g.deleteAttribute('uv');
    const n = g.attributes.normal, p = g.attributes.position, c = new THREE.Color(colour), out = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { const old = 0.8 + 0.35 * noise(p.getX(i) * 23 + p.getZ(i) * 9, p.getY(i) * 7), l = (0.42 + 0.26 * n.getY(i) + 0.22 * n.getZ(i) - 0.2 * n.getX(i) * (warm ? 0 : 1)) * old + warm; out.set([c.r * l, c.g * l * 0.93, c.b * l * 0.82], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3)); list.push(g);
  };
  return {
    rod(a, b, r, c, seg = 5, r2 = r) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); put(new THREE.CylinderGeometry(r2, r, l, seg).translate(0, l / 2, 0).applyMatrix4(M.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).setPosition(A)), c); },
    box(w, h, d, at, rot, c) { put(new THREE.BoxGeometry(w, h, d).applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at)), c); },
    ring(R, r, at, c, seg = 10) { put(new THREE.TorusGeometry(R, r, 3, seg).applyMatrix4(M.makeRotationX(Math.PI / 2).setPosition(...at)), c); },
    done: () => mergeGeometries(list),
  };
};
let mist = null;
function haze() {      // a soft round of light
  if (mist) return mist;
  const N = 48, data = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const q = Math.min(1, Math.hypot((i % N) - 23.5, (i / N | 0) - 23.5) / 23), v = 255 * (0.75 * (1 - q) ** 3 + 0.25 * (1 - q) ** 1.5); data.set([v, v, v, 255], i * 4); }
  mist = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); mist.magFilter = mist.minFilter = THREE.LinearFilter; mist.needsUpdate = true; return mist;
}
function lantern() {      // held by its bail; the flame at -LAMP.drop
  const k = parts(), y = -LAMP.drop, IRON = '#6a5a48', RUST = '#5c4030';
  for (const s of [-1, 1]) { k.rod([0, 0, 0], [s * 0.075, y + 0.13, 0], 0.004, IRON, 3); k.rod([s * 0.075, y + 0.14, 0], [s * 0.082, y - 0.09, 0], 0.008, RUST, 4); }
  k.rod([0, y + 0.08, 0], [0, y + 0.13, 0], 0.052, IRON, 9, 0.036); k.rod([0, y + 0.13, 0], [0, y + 0.17, 0], 0.03, RUST, 9, 0.018); k.rod([0, y - 0.15, 0], [0, y - 0.09, 0], 0.078, RUST, 10, 0.07); k.rod([0, y - 0.09, 0], [0, y - 0.055, 0], 0.045, IRON, 8, 0.03);
  k.ring(0.052, 0.0035, [0, y + 0.02, 0], IRON); return k.done();
}
function left() {
  const k = parts(), WOOD = '#8a6a48', WASH = '#c9c3b2', IRON = '#5d5248', at = (y) => FACE + LADDER.foot - LADDER.lean * y;
  for (const s of [-1, 1]) k.rod([LADDER.x + s * LADDER.half, 0, at(0)], [LADDER.x + s * LADDER.half * 0.94, LADDER.h, at(LADDER.h)], 0.024, WOOD, 4);
  for (let i = 1; i < 7; i++) if (i !== 5) k.rod([LADDER.x - LADDER.half, i * 0.3, at(i * 0.3)], [LADDER.x + LADDER.half, i * 0.3 + (i === 3 ? 0.02 : 0), at(i * 0.3)], 0.015, i % 2 ? WASH : WOOD, 4);
  // The pot, whitewash dried down its side, the brush stuck in it; a second brush worn to the wood.
  k.rod([0.5, 0, 0.62], [0.5, 0.2, 0.62], 0.1, IRON, 11, 0.115); k.rod([0.5, 0.17, 0.62], [0.5, 0.203, 0.62], 0.112, WASH, 11, 0.108); k.box(0.07, 0.15, 0.012, [0.53, 0.12, 0.73], [-0.06, 0.25, 0], WASH);
  k.rod([0.47, 0.17, 0.6], [0.36, 0.44, 0.55], 0.012, WOOD, 4); k.box(0.1, 0.05, 0.03, [0.468, 0.21, 0.6], [0, 0, 0.4], WASH);
  k.rod([0.16, 0.015, 0.8], [-0.04, 0.015, 0.92], 0.012, WOOD, 4); k.box(0.07, 0.03, 0.1, [0.19, 0.015, 0.78], [0, 1.0, 0], WASH);
  return k.done();
}
export const ownerlessShadow = {
  on: 'wall',
  clears: (c) => (c.edge ? [-1.2, -0.7, -0.2, 0.4, 1.0].flatMap((x) => [[x, 0.5, 0.55], [x, 1.1, 0.4]]) : []),
  paint(g, r) {   // whitewash spattered along the foot of the wall
    for (let i = 0; i < 130; i++) { const v = r(); g.fillStyle = `rgba(${196 - 50 * v},${190 - 50 * v},${174 - 50 * v},${0.25 + r() * 0.5})`; const w = 0.5 + r() ** 5 * 3.4; g.beginPath(); g.ellipse(66 + r() * 92, 6 + r() ** 2 * 40, w, w * 0.8, 0, 0, 7); g.fill(); }
  },
  prop(k, P, c) {
    const baked = k.bake('ownerlessShadow', bakeWall), feet = k.bake('ownerlessShadow-feet', bakeFloor), W = c.wall, f = (x) => x.toFixed(3);
    const u = { uWall: { value: baked.map }, uFeet: { value: feet.map }, uLamp: { value: new THREE.Vector3() }, uFlame: { value: 1 }, uFront: { value: 0 }, uBase: { value: 0.1 }, uReach: { value: 0 }, uTight: { value: 1 } };
    const sheet = (vertexShader, fragmentShader) => k.ground(new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader, fragmentShader }));
    const lit = 'uniform float uTight; float fall(vec3 d) { float q = dot(d, d) + 0.03; return uFlame * mix(0.2 * exp(-q * uTight) / q, 0.2 / (q + 0.35), uReach); }', end = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
    const wall = sheet('varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `
      varying vec2 vAt; uniform sampler2D uWall; uniform vec3 uLamp; uniform float uFlame, uFront, uBase, uReach;
      ${lit}
      void main() {
        vec2 w = vAt, e = (w - vec2(${f(PATCH.x0)}, 0.0)) / vec2(${f(PATCH.w)}, ${f(PATCH.h)});
        vec4 s = (e.x > 0.0 && e.x < 1.0 && e.y < 1.0) ? texture2D(uWall, e) : vec4(0.0);
        float it = mix(s.r, s.g, uFront);
        // The ladder: from this spot to the lantern, where does the way cross it?
        vec2 to = uLamp.xy - w; float t = (${f(LADDER.foot)} - ${f(LADDER.lean)} * w.y) / max(0.02, uLamp.z + ${f(LADDER.lean)} * to.y);
        vec2 q = w + to * t; float blur = 0.012 + 0.05 * t, rail = abs(abs(q.x - ${f(LADDER.x)}) - ${f(LADDER.half)}) - 0.024, n = floor(q.y / 0.3 + 0.5);
        float rung = max(abs(q.y - n * 0.3) - 0.015, abs(q.x - ${f(LADDER.x)}) - ${f(LADDER.half)}); if (n < 0.5 || n > 6.5 || abs(n - 5.0) < 0.5) rung = 1.0;
        float shade = (1.0 - smoothstep(-blur * 0.5, blur, min(rail, rung))) * step(0.0, t) * step(t, 1.0) * step(0.0, q.y) * step(q.y, ${f(LADDER.h)});
        vec3 d = vec3(to, uLamp.z);
        float edge = smoothstep(${f(AREA.x0)}, ${f(AREA.x0 + 0.95)}, w.x) * smoothstep(${f(AREA.x1)}, ${f(AREA.x1 - 0.95)}, w.x) * smoothstep(${f(AREA.h)}, ${f(AREA.h - 0.8)}, w.y);
        float lamp = fall(d) * mix(0.35 + 0.65 * uLamp.z / length(d), 0.8, uReach);
        vec3 light = vec3(1.0, 0.62, 0.29) * lamp * (1.0 - 0.9 * shade), wash = vec3(0.80, 0.77, 0.69) * (0.45 + 0.6 * s.b);
        vec3 seen = mix(vec3(0.42, 0.37, 0.31) * light * edge, wash * (light + 0.35 * uBase), s.a);
        float dark = it * (0.985 - 0.045 * s.a * s.b), gone = 1.0 - (1.0 - s.a) * (1.0 - 0.45 * shade * edge * min(1.0, lamp * 3.0));
        gl_FragColor = vec4(seen * (1.0 - dark) + vec3(0.004, 0.004, 0.006) * dark, 1.0 - (1.0 - gone) * (1.0 - dark));${end}`);
    k.add(W, new THREE.PlaneGeometry(AREA.x1 - AREA.x0, AREA.h).translate((AREA.x0 + AREA.x1) / 2, AREA.h / 2, FACE + 0.008), wall).castShadow = false;
    // On the floor: its legs, out from the wall to where somebody's feet would be; and the lantern's light.
    const floor = sheet('varying vec2 vAt; attribute vec2 aAt; void main() { vAt = aAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `
      varying vec2 vAt; uniform sampler2D uFeet; uniform vec3 uLamp; uniform float uFlame, uReach;
      ${lit}
      void main() {
        vec2 e = vec2((vAt.x - ${f(MAN)}) / ${f(FLOOR.w)} + 0.5, vAt.y / ${f(FLOOR.d)}); float legs = (e.x > 0.0 && e.x < 1.0 && e.y < 1.0) ? texture2D(uFeet, e).a : 0.0;
        vec3 d = vec3(uLamp.x - vAt.x, uLamp.y, uLamp.z - vAt.y); float rim = smoothstep(${f(AREA.x0)}, ${f(AREA.x0 + 0.95)}, vAt.x) * smoothstep(${f(AREA.x1)}, ${f(AREA.x1 - 0.95)}, vAt.x) * smoothstep(2.2, 1.5, vAt.y);
        float lamp = fall(d) * (0.4 + 0.6 * uLamp.y / length(d)) * rim;
        gl_FragColor = vec4(vec3(0.30, 0.19, 0.09) * lamp * (1.0 - legs), legs);${end}`);
    const ground = new THREE.PlaneGeometry(AREA.x1 - AREA.x0, 2.2, 6, 4).rotateX(-Math.PI / 2).translate((AREA.x0 + AREA.x1) / 2, 0, FACE + 1.1), gp = ground.attributes.position;
    ground.setAttribute('aAt', new THREE.Float32BufferAttribute(Array.from({ length: gp.count }, (_, i) => [gp.getX(i), gp.getZ(i) - FACE]).flat(), 2)); k.lay(P, ground, floor);
    const old = k.ground(new THREE.MeshBasicMaterial({ vertexColors: true })), hot = k.flat('#ffffff', { vertexColors: true });      // (the lantern moves: lifted with the ground under it)
    k.add(W, left(), old).castShadow = true;
    const lamp = k.group(P); k.add(lamp, lantern(), hot); const core = k.ball(lamp, k.flat('#ffd9a0'), 0.017, 0, -LAMP.drop, 0); core.scale.set(0.75, 1.7, 0.75); core.castShadow = false;
    const glow = k.plane(lamp, k.flat('#ffa650', { map: haze(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0.36, 0.36, 0, -LAMP.drop, 0); glow.castShadow = false;
    const facing = new THREE.Quaternion(); glow.onBeforeRender = (_r, _s, camera) => { lamp.getWorldQuaternion(facing).invert(); glow.quaternion.copy(facing).multiply(camera.quaternion); glow.updateMatrixWorld(true); glow.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, glow.matrixWorld); };
    // (For whoever finds it. `lamp`: the ring it hangs by, in metres, x along the wall, y up, z out from the wall's line, and how it is turned; it lies as `rests`.
    // `front` 1: it is looking out; `dim` 0-1: how dark the room is.)
    const rests = { at: [LAMP.x + 0.25, 0.1, FACE + LAMP.z], turn: [0, 0.35, -1.62] };
    const show = c.show = { beat: null, frame: 'wall', hand: [-0.12, 1.35], out: FACE, man: [MAN, 1.66], arm: [MAN + 0.27, 0.95], rests, lamp: [...rests.at, ...rests.turn], lit: 1, front: 0, dim: 0, zoom: 0, close: { at: [MAN + 0.25, 1.1, 0.1], from: [MAN + 0.3, 1.3, 1.6] } };
    const at = new THREE.Vector3(), turn = new THREE.Euler();
    return (t) => {
      const own = show.beat === null, s = t % 16, dip = (a) => Math.exp(-(((s - a) / 0.28) ** 2));
      const flick = 0.86 + 0.14 * noise(t * 9, 3) + 0.08 * Math.sin(t * 23) * noise(t * 2, 9) - 0.3 * step(0.8, 0.95, noise(t * 3.1, 21)), lit_ = flick * (own ? 1 - 0.96 * Math.max(dip(8), dip(13)) : show.lit);
      const [x, y, z, a, b, r] = own ? [...rests.at, ...rests.turn] : show.lamp;
      lamp.position.set(x, y, z); lamp.rotation.set(a, b, r); at.set(0, -LAMP.drop, 0).applyEuler(turn.set(a, b, r)).add(lamp.position);
      u.uLamp.value.set(at.x, Math.max(0.05, at.y), Math.max(0.12, at.z - FACE)); u.uFlame.value = lit_ * (own ? 1.5 : show.bright ?? 1); u.uFront.value = own ? (s > 8 && s < 13 ? 1 : 0) : show.front; u.uBase.value = own ? 0.1 : 0.1 * (1 - show.dim); u.uReach.value = own ? 1 : show.reach ?? 0;
      const see = own ? 1 : 1 + 4.5 * show.dim;      // (in a room gone dark, what the lantern lights is as bright as it was)
      core.scale.y = 1.7 * (0.3 + 0.7 * lit_); core.visible = lit_ > 0.06; glow.material.opacity = 0.75 * Math.min(1, lit_); core.material.color.set('#ffb24e').multiplyScalar(see); old.color.setScalar((own ? 0.3 : 0.3 * (1 - show.dim)) + 0.35 * lit_ * (own ? 1 : 1 + 1.5 * show.dim)); hot.color.setScalar(0.25 + 0.8 * lit_ * see); u.uTight.value = own ? 1 : show.tight;
    };
  },
};
