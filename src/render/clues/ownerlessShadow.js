// US A Shadow With No Owner (redesigned 2026-12-31). Somebody's shadow on the wall, and on the floor from the feet up, with nobody in
// them. The people of the house tried to paint it out: coat over coat of whitewash, the runs dried in it, the ladder and the pot left where
// they gave up. It is on top of every coat. A lantern swings on its bracket, and the shadow of the ladder swings with it; this one doesn't.
// Beat: the flame dips, and when it comes up again an arm is held out that was hanging. The next time it dips, it hangs again.
//
// True of every holder: something dark that stands in a house at night with no body of its own. No face, no eyes, nothing to say which.
//
// The wall's light is worked out in its own shader (one see-through sheet on the board's wall): the lantern's light, the ladder's shadow and
// a hand's from where the lantern really is; the flashlight; and the shadow, which none of them touches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp01, step, mix, fbm, noise } from './relief.js';

const FACE = 0.18, AREA = { x0: -1.75, x1: 1.65, h: 2.4 }, PATCH = { x0: -1.5, w: 1.7, h: 2.3 }, PX = 512;
const LAMP = { x: 0.3, y: 2.1, out: 0.5, drop: 0.4 }, MAN = -0.8, LADDER = { x: 0.98, half: 0.19, foot: 0.52, lean: 0.225, h: 2.15 };

// --- the shadow's shape: strokes [x0, y0, r0, x1, y1, r1], metres, x from its middle ---------------------------------------------------
const BODY = [[0.0, 1.575, 0.062, -0.012, 1.68, 0.088], [-0.012, 1.68, 0.088, -0.02, 1.71, 0.082], [0, 1.38, 0.075, 0.0, 1.55, 0.05], [-0.06, 1.44, 0.05, -0.165, 1.385, 0.056], [0.06, 1.44, 0.05, 0.17, 1.37, 0.056], [-0.08, 1.36, 0.11, -0.05, 0.98, 0.095], [0.08, 1.36, 0.11, 0.05, 0.98, 0.095],
  [-0.05, 0.96, 0.095, -0.1, 0.5, 0.058], [-0.1, 0.5, 0.058, -0.12, 0, 0.05], [0.05, 0.96, 0.095, 0.09, 0.5, 0.058], [0.09, 0.5, 0.058, 0.11, 0, 0.05], [-0.17, 1.38, 0.05, -0.24, 0.98, 0.036], [-0.24, 0.98, 0.036, -0.23, 0.62, 0.026]];
const fingers = (x, y, way, spread, long, curl) => [-1.5, -0.5, 0.5, 1.5].map((f, i) => { const a = way + f * spread, l = long * [0.86, 1, 0.97, 0.8][i], u = x + Math.cos(a) * l * 0.55, v = y + Math.sin(a) * l * 0.55, b = a + curl; return [[x, y, 0.017, u, v, 0.0105], [u, v, 0.0105, u + Math.cos(b) * l * 0.5, v + Math.sin(b) * l * 0.5, 0.005]]; }).flat();
const HANGS = [[0.17, 1.38, 0.05, 0.25, 0.98, 0.036], [0.25, 0.98, 0.036, 0.25, 0.62, 0.026], ...fingers(0.25, 0.6, -1.6, 0.13, 0.25, 0.1)], LEFT = fingers(-0.23, 0.6, -1.5, 0.13, 0.25, -0.1);
const REACH = [[0.17, 1.38, 0.05, 0.4, 1.26, 0.036], [0.4, 1.26, 0.036, 0.6, 1.36, 0.026], ...fingers(0.615, 1.36, -0.62, 0.3, 0.32, -0.75)];
const far = (list, x, y) => { let d = 9; for (const [a, b, r, c, e, q] of list) { const u = c - a, v = e - b, t = clamp01(((x - a) * u + (y - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * t, y - b - v * t) - mix(r, q, t)); } return d; };

// One picture of the patch of wall it is on. r: it, its arm hanging; g: its arm held out; b: how bright the whitewash is; a: how thick.
function bakeWall() {
  const data = new Uint8Array(PX * PX * 4), map = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  // The strokes of the brush, coat after coat: [x, y, how it slants, half its length, half its width, how bright].
  const coats = [];
  for (let i = 0; i < 64; i++) { const a = noise(i * 7.3, 1), b = noise(i * 5.1, 9), c = noise(i * 3.7, 17), side = i % 3 === 2; coats.push([MAN + (a - 0.5) * 1.15, 0.25 + 1.75 * ((i * 0.618) % 1), side ? (c - 0.5) * 0.5 : Math.PI / 2 + (c - 0.5) * 0.34, 0.24 + 0.24 * b, 0.05 + 0.025 * c, 0.5 + 0.5 * noise(i * 2.9, 31)]); }
  const runs = Array.from({ length: 26 }, (_, i) => [MAN - 0.62 + 1.24 * noise(i * 4.7, 40), 0.35 + 1.3 * noise(i * 6.1, 44), 0.12 + 0.5 * noise(i * 3.3, 48)]);
  function* paint() {
    for (let j = 0; j < PX; j++) {
      const y = (j + 0.5) / PX * PATCH.h, soft = 0.008 + 0.026 * (y / 1.8);      // (sharp at the foot, softer the higher)
      for (let i = 0; i < PX; i++) {
        const o = (j * PX + i) * 4, x = PATCH.x0 + (i + 0.5) / PX * PATCH.w; let thick = 0, tone = 0.6;
        for (const [cx, cy, way, l, w, t] of coats) {
          const u = (x - cx) * Math.cos(way) + (y - cy) * Math.sin(way), v = (y - cy) * Math.cos(way) - (x - cx) * Math.sin(way); if (Math.abs(u) > l + 0.08 || Math.abs(v) > w + 0.01) continue;
          const hair = noise(v * 260 + t * 90, u * 3), end = l - 0.1 * noise(v * 190 + t * 50, 3), k = (1 - step(end - 0.05, end + 0.05, Math.abs(u))) * (1 - step(w - 0.012, w, Math.abs(v) + 0.012 * hair)) * (0.5 + 0.65 * hair);
          if (k > 0.04) { tone = mix(tone, t * (0.78 + 0.3 * hair), Math.min(1, k * 1.2)); thick = Math.max(thick, k, Math.min(0.96, thick + k * 0.35)); }
        }
        for (const [rx, ry, l] of runs) { const d = Math.abs(x - rx - 0.004 * Math.sin(y * 20 + rx * 90)), down = ry - y; if (down > 0 && down < l) { const w = 0.004 + (down > l - 0.012 ? 0.003 : 0), k = 1 - step(w * 0.6, w, d); if (k > 0) { thick = Math.max(thick, 0.95 * k); tone = mix(tone, x < rx ? 1 : 0.62, k); } } }
        const stand = far(BODY, x - MAN, y), left = far(LEFT, x - MAN, y), at = (d) => 1 - step(-soft, soft, d), ragged = 0.94 + 0.06 * fbm(x * 9, y * 9, 2);
        const rest = Math.min(stand, left);
        data[o] = 255 * at(Math.min(rest, far(HANGS, x - MAN, y))) * ragged; data[o + 1] = 255 * at(Math.min(rest, far(REACH, x - MAN, y))) * ragged; data[o + 2] = 255 * clamp01(tone); data[o + 3] = 255 * clamp01(thick);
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
  function* paint() { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const z = (j + 0.5) / H * FLOOR.d, d = far(legs, ((i + 0.5) / W - 0.5) * FLOOR.w, z); data.set([3, 3, 5, 240 * (1 - step(-0.008, 0.01, d))], (j * W + i) * 4); } map.needsUpdate = true; yield; }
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
function lantern() {      // hung from its bail; the flame at -LAMP.drop
  const k = parts(), y = -LAMP.drop, IRON = '#6a5a48', RUST = '#7c4a2c';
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
function bracket() { const k = parts(), I = '#54473b'; k.rod([LAMP.x, LAMP.y, FACE], [LAMP.x, LAMP.y, FACE + LAMP.out + 0.03], 0.011, I, 4); k.rod([LAMP.x, LAMP.y - 0.3, FACE + 0.01], [LAMP.x, LAMP.y - 0.01, FACE + 0.36], 0.009, I, 4); k.box(0.05, 0.42, 0.015, [LAMP.x, LAMP.y - 0.14, FACE + 0.007], [0, 0, 0], I); return k.done(); }

export const ownerlessShadow = {
  on: 'wall',
  clears: (c) => (c.edge ? [-1.2, -0.7, -0.2, 0.4, 1.0].flatMap((x) => [[x, 0.5, 0.55], [x, 1.1, 0.4]]) : []),
  paint(g, r) {   // whitewash spattered along the foot of the wall
    for (let i = 0; i < 130; i++) { const v = r(); g.fillStyle = `rgba(${196 - 50 * v},${190 - 50 * v},${174 - 50 * v},${0.25 + r() * 0.5})`; const w = 0.5 + r() ** 5 * 3.4; g.beginPath(); g.ellipse(66 + r() * 92, 6 + r() ** 2 * 40, w, w * 0.8, 0, 0, 7); g.fill(); }
  },
  prop(k, P, c) {
    const baked = k.bake('ownerlessShadow', bakeWall), feet = k.bake('ownerlessShadow-feet', bakeFloor), W = c.wall;
    const u = { uWall: { value: baked.map }, uLamp: { value: new THREE.Vector3(LAMP.x, 1.7, LAMP.out) }, uFlame: { value: 1 }, uPose: { value: 0 }, uTorch: { value: new THREE.Vector3() }, uHand: { value: new THREE.Vector4(0, 0, 0, 0) } };
    const sheet = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vAt; uniform sampler2D uWall; uniform vec3 uLamp, uTorch; uniform float uFlame, uPose; uniform vec4 uHand;
        float cap(vec2 p, vec2 a, vec2 b, float r, float q) { vec2 d = b - a; float t = clamp(dot(p - a, d) / max(1e-5, dot(d, d)), 0.0, 1.0); return length(p - a - d * t) - mix(r, q, t); }
        // Where the lantern throws a point (z: out from the wall) on the wall; and how much bigger.
        vec3 thrown(vec3 p) { float g = uLamp.z / max(0.05, uLamp.z - p.z); return vec3(uLamp.xy + (p.xy - uLamp.xy) * g, g); }
        void main() {
          vec2 w = vAt, e = (w - vec2(${PATCH.x0.toFixed(3)}, 0.0)) / vec2(${PATCH.w.toFixed(3)}, ${PATCH.h.toFixed(3)});
          vec4 s = (e.x > 0.0 && e.x < 1.0 && e.y < 1.0) ? texture2D(uWall, e) : vec4(0.0);
          float it = mix(s.r, s.g, uPose);
          // The ladder: from this spot to the lantern, where does the way cross it?
          vec2 to = uLamp.xy - w; float t = (${LADDER.foot.toFixed(3)} - ${LADDER.lean.toFixed(3)} * w.y) / (uLamp.z + ${LADDER.lean.toFixed(3)} * to.y);
          vec2 q = w + to * t; float blur = 0.012 + 0.05 * t, rail = abs(abs(q.x - ${LADDER.x.toFixed(3)}) - ${LADDER.half.toFixed(3)}) - 0.024, n = floor(q.y / 0.3 + 0.5);
          float rung = max(abs(q.y - n * 0.3) - 0.015, abs(q.x - ${LADDER.x.toFixed(3)}) - ${LADDER.half.toFixed(3)}); if (n < 0.5 || n > 6.5 || abs(n - 5.0) < 0.5) rung = 1.0;
          float shade = (1.0 - smoothstep(-blur * 0.5, blur, min(rail, rung))) * step(0.0, t) * step(t, 1.0) * step(0.0, q.y) * step(q.y, ${LADDER.h.toFixed(3)});
          // The hand of whoever is here, and their arm.
          if (uHand.w > 0.01) {
            vec3 h = uHand.xyz, a = thrown(h), b = thrown(h + vec3(0.07, -0.05, clamp(uLamp.z - h.z - 0.14, 0.0, 0.2))); float d = cap(w, a.xy, b.xy, 0.036 * a.z, 0.04 * b.z);
            for (int i = 0; i < 4; i++) { float f = (float(i) - 1.5) * 0.24 + 2.5; vec3 g = thrown(h + vec3(cos(f), sin(f), -0.1) * 0.13); d = min(d, cap(w, a.xy, g.xy, 0.014 * a.z, 0.008 * g.z)); }
            shade = max(shade, uHand.w * (1.0 - smoothstep(-0.008, 0.02, d)) * (1.0 - smoothstep(0.25, 0.7, distance(w, a.xy))));
          }
          float far = dot(to, to) + uLamp.z * uLamp.z, lamp = uFlame * uLamp.z / (far * sqrt(far)) * 0.28, edge = smoothstep(${AREA.x0.toFixed(2)}, ${(AREA.x0 + 0.5).toFixed(2)}, w.x) * smoothstep(${AREA.x1.toFixed(2)}, ${(AREA.x1 - 0.5).toFixed(2)}, w.x) * smoothstep(${AREA.h.toFixed(2)}, ${(AREA.h - 0.35).toFixed(2)}, w.y);
          vec2 o = w - uTorch.xy; float beam = uTorch.z * (exp(-dot(o, o) * 7.0) + 0.25 * exp(-dot(o, o) * 1.6));
          vec3 light = vec3(1.0, 0.66, 0.34) * lamp * (1.0 - 0.9 * shade) + vec3(1.0, 0.9, 0.72) * beam * 0.5;
          vec3 wash = vec3(0.80, 0.77, 0.69) * (0.45 + 0.6 * s.b);
          vec3 lit = mix(vec3(0.42, 0.37, 0.31) * light * edge, wash * (light + 0.035), s.a);
          float dark = it * (0.985 - 0.045 * s.a * s.b), gone = 1.0 - (1.0 - s.a) * (1.0 - 0.45 * shade * edge * min(1.0, uFlame));
          gl_FragColor = vec4(lit * (1.0 - dark) + vec3(0.004, 0.004, 0.006) * dark, 1.0 - (1.0 - gone) * (1.0 - dark));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    k.ground(sheet);
    const wide = AREA.x1 - AREA.x0; k.add(W, new THREE.PlaneGeometry(wide, AREA.h).translate((AREA.x0 + AREA.x1) / 2, AREA.h / 2, FACE + 0.008), sheet).castShadow = false;
    k.lay(P, new THREE.PlaneGeometry(FLOOR.w, FLOOR.d, 2, 4).rotateX(-Math.PI / 2).translate(MAN, 0, FACE + FLOOR.d / 2), k.ground(new THREE.MeshBasicMaterial({ map: feet.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }))).geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2) a[i] = 1 - v; });
    const old = k.ground(new THREE.MeshBasicMaterial({ vertexColors: true })), hot = k.ground(new THREE.MeshBasicMaterial({ vertexColors: true }));
    k.add(W, mergeGeometries([left(), bracket()]), old).castShadow = true;
    const lamp = k.group(W, LAMP.x, LAMP.y, FACE + LAMP.out); k.add(lamp, lantern(), hot);
    const flame = k.orb(lamp, '#ffb860', 0.03, 0, -LAMP.drop, 0); flame.core.scale.set(0.8, 1.5, 0.8);
    // (For whoever finds it, in the wall's own metres: x along it, y up. `swing`: how hard the lantern goes; `pose` 1: the arm held out.)
    const show = c.show = { beat: null, frame: 'wall', hand: [-0.12, 1.35], out: FACE, man: [MAN, 1.35], lamp: [LAMP.x, LAMP.y - LAMP.drop], flame: 1, pose: 0, swing: 0, palm: [0, 0, 0, 0], torch: [0, 0, 0], zoom: 0, close: { at: [MAN + 0.42, 1.36, 0.05], from: [MAN + 0.15, 1.5, 1.35] } };
    let held = 0, last = 0;
    return (t) => {
      const own = show.beat === null, s = t % 16, dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      const dip = (at) => Math.exp(-(((s - at) / 0.28) ** 2)), flick = 0.93 + 0.07 * noise(t * 7, 3) + 0.05 * Math.sin(t * 23) * noise(t * 2, 9);
      const low = own ? 1 - 0.95 * Math.max(dip(8), dip(13)) : show.flame;
      held = own ? (s > 8 && s < 13 ? 1 : held > 0.01 && s < 8 ? Math.max(0, held - dt) : 0) : show.pose;
      const a = own ? 0.17 * Math.sin(t * 2.2) : show.swing; lamp.rotation.z = a;
      u.uPose.value = held; u.uFlame.value = flick * low; u.uLamp.value.set(LAMP.x + Math.sin(a) * LAMP.drop, LAMP.y - Math.cos(a) * LAMP.drop, LAMP.out);
      if (own) { u.uTorch.value.z = 0; u.uHand.value.w = 0; } else { u.uTorch.value.set(...show.torch); u.uHand.value.set(...show.palm); }
      flame.set(0.25 + 0.75 * flick * low); old.color.setScalar(0.3 + 0.5 * flick * low); hot.color.setScalar(0.3 + 0.8 * flick * low);
    };
  },
};
