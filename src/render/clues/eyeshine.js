// EY Eyes in the Dark (redesigned 2026-12-29). The board's own doorway, dark, and a pair of eyes in it: wet, lidded,
// shining back the light, higher than a man's. They close, and open again a hand off the floor, sooner than anything
// could have got down there. Only ever one pair at a time (designer): it may be one thing or several.
// Where they are follows the board's leaf:
//   opened away from this space   the doorway is dark, and they look out of it
//   opened into this space        the dark is behind the leaf: they look over the top of it, then round its foot
//   shut                          the leaf is broken through, high up and at the foot, and they come to the holes
// Beat: that; they turn after whoever looks (a moment late), and up there the head slowly tips over, further than a
// neck goes.
//
// True of every holder: eyes that shine, nothing of the face, and no mark on the wall (rot round the frame was tried
// and taken out: it spoke for the Shadow People). From beyond the door nothing is looking.
import * as THREE from 'three';
import { clamp01, step, fbm } from './relief.js';

const LEAF = 1.2, HEAD = 2.1;   // the board's doorway (render/board.js), metres
const WALL_Z = 0.182, LEAF_Z = 0.105;
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function geometry(pos, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const [name, [list, n]] of Object.entries(extra)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.computeVertexNormals();
  return g;
}

// The two holes in a shut leaf: rims, counter-clockwise from this side.
const HOLES = (() => {
  const r = rand(777), high = [], low = [[-0.33, 0], [0.31, 0]];
  for (let i = 0; i < 17; i++) { const a = i / 17 * Math.PI * 2, q = 0.8 + r() * 0.42; high.push([Math.cos(a) * 0.29 * q, 1.79 + Math.sin(a) * 0.155 * q]); }
  for (let i = 1; i < 13; i++) { const a = i / 13 * Math.PI, q = 0.82 + r() * 0.36; low.push([Math.cos(a) * 0.32 * q, Math.sin(a) * 0.36 * q]); }
  return [[high, 0, 1.79], [low, 0, 0.12]];
})();

// The dark itself. ax, az: the way the leaf runs from its hinge; state: how it stands.
function darkGeometry(state, c, ax, az) {
  const pos = [], col = [];
  const put = (list, normal) => {   // [x, y, z, how dark]
    for (let i = 1; i < list.length - 1; i++) {
      let tri = [list[0], list[i], list[i + 1]];
      const [a, b, d] = tri.map((v) => new THREE.Vector3(v[0], v[1], v[2]));
      if (b.sub(a).cross(d.sub(a)).dot(normal) < 0) tri = [tri[0], tri[2], tri[1]];
      for (const v of tri) { pos.push(v[0], v[1], v[2]); col.push(0, 0, 0, v[3]); }
    }
  };
  const front = new THREE.Vector3(0, 0, 1), s = Math.sign(c.latchX) || 1;
  if (state === 'away') {
    const at = [[-0.6, 0.0], [-0.42, 0.25], [-0.2, 0.86], [0, 0.985], [0.6, 1]];
    for (let i = 0; i < 4; i++) { const [a, p] = at[i], [b, q] = at[i + 1]; put([[a * s, 0, 0.122, p], [b * s, 0, 0.122, q], [b * s, HEAD, 0.122, q], [a * s, HEAD, 0.122, p]], front); }
  } else if (state === 'toward') {
    const tx = c.hingeX + ax * LEAF, tz = az * LEAF, ux = tx - ax * 0.02, uz = tz - 0.09, wx = tx + s * 0.05, top = 2.05;
    put([[ux, 0, uz, 1], [wx, 0, WALL_Z, 1], [wx, top, WALL_Z, 1], [ux, top, uz, 1]], new THREE.Vector3(s, 0, 0));
    put([[c.hingeX + ax * 0.5, top, WALL_Z, 1], [ux, top, uz, 1], [wx, top, WALL_Z, 1]], new THREE.Vector3(0, 1, 0));
  } else for (const [rim, x, y] of HOLES) for (let i = 0; i < rim.length; i++) { const [p, q] = [rim[i], rim[(i + 1) % rim.length]]; put([[x, y, LEAF_Z + 0.008, 1], [...p, LEAF_Z + 0.008, 1], [...q, LEAF_Z + 0.008, 1]], front); }
  return geometry(pos, { color: [col, 4] });
}
// Raw wood round the holes, and splinters bent out of them toward whoever is looking.
function brokenGeometry() {
  const pos = [], r = rand(31), tri = (...v) => pos.push(...v.flat());
  for (const [rim, x, y] of HOLES) for (let i = 0; i < rim.length; i++) {
    const [px, py] = rim[i], [qx, qy] = rim[(i + 1) % rim.length];
    if (py === 0 && qy === 0) continue;
    const o = (a, b, k) => { const l = Math.hypot(a - x, b - y) || 1; return [a + (a - x) / l * k, Math.max(0, b + (b - y) / l * k)]; };
    const w0 = 0.012 + r() * 0.03, w1 = 0.012 + r() * 0.03, z = LEAF_Z + 0.004;
    tri([px, py, z + 0.016], [...o(px, py, w0), z], [...o(qx, qy, w1), z]); tri([px, py, z + 0.016], [...o(qx, qy, w1), z], [qx, qy, z + 0.016]);
    if (r() < 0.8) {
      const t = r(), mx = px + (qx - px) * t, my = py + (qy - py) * t, len = 0.05 + r() * 0.09, out = 0.02 + r() * 0.07;
      const [ix, iy] = o(mx, my, -len), g = 0.012 + r() * 0.012;
      tri([mx, my + g, z + 0.012], [mx, my - g, z + 0.012], [ix, iy, z + out]); tri([mx + g, my, z + 0.012], [mx - g, my, z + 0.004], [ix, iy, z + out]);
    }
  }
  return geometry(pos);
}

// The dark on the floor at the sill, soon gone.
function spillGeometry() {
  const NX = 22, NZ = 9, pos = [], col = [], X = (i) => (i / NX - 0.5) * 1.9, Z = (j) => 0.02 + (j / NZ) ** 1.25 * 0.95;
  const dark = (x, z) => clamp01(1 - step(0.42 + z * 0.12, 0.62 + z * 0.35, Math.abs(x))) * (1 - step(0.05, 0.92, z * (0.8 + 0.5 * fbm(x * 2.4 + 11, z * 2 + 4)))) * 0.85;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [X(a), Z(b), dark(X(a), Z(b))]);
    if (Math.max(...q.map((v) => v[2])) < 0.01) continue;
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0], 0.012, q[k][1]); col.push(0, 0, 0, q[k][2]); }
  }
  return geometry(pos, { color: [col, 4] });
}

// The eyes, high and low, drawn on two cards that turn to the camera.
const eyes = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uAt: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uSize: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uLid: { value: new Float32Array([1, 0]) }, uHere: { value: new Float32Array([1, 0]) },
    uRoll: { value: new Float32Array(2) }, uGaze: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uShow: { value: 1 }, uTurn: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `
    attribute float aPair;
    uniform vec3 uAt[2];
    uniform float uTurn;
    uniform vec4 uSize[2];     // an eye's radius, half the way between them, the dark round them (x, y)
    varying vec2 vP;
    varying float vPair;
    void main() {
      int i = int(aPair + 0.5);
      vec4 mid = modelMatrix * vec4(uAt[i], 1.0);
      float m = length(modelMatrix[0].xyz);
      vec3 to = cameraPosition - mid.xyz;
      vec3 right = normalize(mix(modelMatrix[0].xyz / m, normalize(vec3(to.z, 0.0, -to.x)), uTurn));   // never so far round that it cuts the door
      float flatness = length(to.xz) / length(to);                 // seen from above they would be squashed: drawn taller
      float far = clamp(length(to) / m / 13.0, 1.0, 1.45);         // and from far off a little larger, to be seen at all
      vP = position.xy * (uSize[i].zw + 0.10);
      vPair = aPair;
      vec3 w = mid.xyz + (right * vP.x + vec3(0.0, 1.0, 0.0) * vP.y * clamp(1.0 / flatness, 1.0, 1.5)) * m * far;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`,
  fragmentShader: `
    uniform vec4 uSize[2];
    uniform float uLid[2], uHere[2], uRoll[2], uShow, uTime;
    uniform vec2 uGaze[2];
    varying vec2 vP;
    varying float vPair;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float smoke(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      int i = int(vPair + 0.5);
      vec4 s = uSize[i];
      float lid = uLid[i], c = cos(uRoll[i]), sn = sin(uRoll[i]);
      vec2 p = mat2(c, -sn, sn, c) * vP;
      // The dark they are in.
      float cloud = length(vP / s.zw) + (smoke(vP * 11.0 + vec2(0.0, -uTime * 0.12)) - 0.5) * 0.5;
      float here = smoothstep(0.02, 0.3, lid), dark = (1.0 - smoothstep(0.55, 1.0, cloud)) * uHere[i];
      vec3 rgb = vec3(0.0);
      for (int k = 0; k < 2; k++) {
        float side = k == 0 ? -1.0 : 1.0, R = s.x;
        vec2 q = (p - vec2(side * s.y, 0.0)) / R;
        q.y += q.x * side * 0.07;
        float w = 1.0 - q.x * q.x / 1.5;
        float upper = mix(-0.80, 0.98, lid) * w - q.y, lower = q.y + 0.74 * w;
        float open = smoothstep(0.0, 0.09, min(upper, lower)) * step(abs(q.x), 1.23);
        vec2 e = q - uGaze[i] * 0.5;
        float d = length(e), veins = smoothstep(0.62, 0.8, smoke(vec2(atan(e.y, e.x) * 7.0 + d * 2.0, d * 1.6 + side * 5.0)));
        vec3 ball = mix(vec3(0.26, 0.22, 0.12), vec3(0.24, 0.05, 0.03), veins * 0.75) * (1.0 - 0.55 * dot(q, q) / 1.5);
        float grain = smoke(vec2(atan(e.y, e.x) * 14.0, d * 3.0));
        vec3 iris = mix(vec3(0.42, 0.30, 0.05), vec3(0.80, 0.72, 0.22), grain) * smoothstep(0.80, 0.62, d) * 0.6 * smoothstep(0.40, 0.56, d);
        vec3 shine = mix(vec3(0.30, 0.42, 0.10), vec3(1.15, 1.25, 0.62), smoothstep(0.46, 0.05, length(e - vec2(0.05, -0.10))));
        vec3 eye = mix(ball, iris, smoothstep(0.80, 0.74, d));
        eye = mix(eye, shine, smoothstep(0.47, 0.40, d));
        eye += vec3(1.4) * smoothstep(0.13, 0.06, length(q - vec2(-0.24, 0.30)));      // the wet
        eye *= 0.55 + 0.45 * smoothstep(0.0, 0.42, upper);                              // under the lid
        float rim = smoothstep(0.17, 0.0, abs(min(upper, lower))) * step(abs(q.x), 1.3) * smoothstep(1.35, 0.9, abs(q.x)) * here;
        rgb = mix(rgb + vec3(0.17, 0.07, 0.045) * rim * (1.0 - open), eye, open);
        dark = max(dark, max(open, rim));
        rgb += vec3(0.50, 0.62, 0.20) * exp(-dot(q, q) * 0.55) * 0.13 * lid * (1.0 - open);   // light thrown back
      }
      vec2 edge = smoothstep(vec2(1.0), vec2(0.75), abs(vP) / (s.zw + 0.10));
      float show = uShow * edge.x * edge.y;
      gl_FragColor = vec4(rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * show, dark * show);
    }`,
});
const cards = () => { const pos = [], pair = []; for (const p of [0, 1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); pair.push(p); } return geometry(pos, { aPair: [pair, 1] }); };

const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dip = (t, at, len) => smooth(at, at + len * 0.35, t) - smooth(at + len * 0.55, at + len, t);   // 0, up to 1, and back

export const eyeshine = {
  on: 'door',
  paint() {},   // (what comes out over the floor is laid on it: spillGeometry)
  prop(k, P, c) {
    const dark = k.add(c.wall, geometry([]), k.ground(new THREE.MeshBasicMaterial({ color: '#010102', vertexColors: true, transparent: true, depthWrite: false, fog: false })));
    const wood = k.add(c.wall, brokenGeometry(), k.ground(new THREE.MeshLambertMaterial({ color: '#7d5230', emissive: '#1c1008', flatShading: true, side: THREE.DoubleSide })));
    const look = k.add(c.wall, cards(), k.ground(eyes()));
    k.lay(P, spillGeometry(), k.ground(new THREE.MeshBasicMaterial({ color: '#010102', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })));
    dark.renderOrder = 4; look.renderOrder = 5; look.frustumCulled = false;
    const u = look.material.uniforms, [high, low] = u.uAt.value;

    let hung = '';
    const hang = () => {   // as the board's leaf stands now
      const a = c.leaf ? c.leaf.rotation.y : 0, ax = Math.cos(a), az = -Math.sin(a), state = az > 0.05 ? 'toward' : az < -0.05 ? 'away' : 'shut';
      const s = Math.sign(c.latchX) || 1;
      if (hung === state) return;
      hung = state;
      dark.geometry.dispose(); dark.geometry = darkGeometry(state, c, ax, az);
      wood.visible = state === 'shut';
      u.uTurn.value = { shut: 0, away: 0.3, toward: 0.5 }[state];
      const tx = c.hingeX + ax * LEAF, tz = az * LEAF, [hi, lo] = u.uSize.value;
      if (state === 'away') { high.set(s * 0.10, 1.84, 0.15); low.set(s * 0.17, 0.27, 0.15); hi.set(0.066, 0.115, 0.30, 0.2); lo.set(0.05, 0.082, 0.24, 0.16); }
      else if (state === 'toward') { high.set(c.hingeX + ax * 0.80, 2.19, 0.40); low.set(tx + s * 0.15, 0.2, tz - 0.10); hi.set(0.066, 0.115, 0.32, 0.16); lo.set(0.05, 0.082, 0.21, 0.19); }
      else { high.set(0, 1.79, 0.135); low.set(0, 0.15, 0.135); hi.set(0.062, 0.11, 0.2, 0.09); lo.set(0.05, 0.085, 0.18, 0.09); }
      home.copy(low);
    };
    const home = new THREE.Vector3();
    hang();

    // They look at whoever is looking, a moment late; and only from this side.
    const eye = new THREE.Vector3(), was = [null, null];
    let last = 0;
    look.onBeforeRender = (_r, _s, camera) => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
      eye.setFromMatrixPosition(camera.matrixWorld); look.worldToLocal(eye);
      u.uShow.value = clamp01((eye.z - 0.2) / 0.6);
      u.uAt.value.forEach((at, i) => {
        const yaw = Math.atan2(eye.x - at.x, eye.z - at.z), tilt = Math.atan2(eye.y - at.y, Math.hypot(eye.x - at.x, eye.z - at.z));
        const w = was[i] ??= { yaw, tilt }, f = 1 - Math.exp(-dt * (i ? 2.2 : 1.3));
        w.yaw += (yaw - w.yaw) * f; w.tilt += (tilt - w.tilt) * f;
        u.uGaze.value[i].set(Math.max(-0.9, Math.min(0.9, (w.yaw - yaw) * 1.6)), Math.max(-0.6, Math.min(0.6, (w.tilt - tilt) * 1.6)));
      });
    };
    return (t) => {
      hang();
      const s = t % 10;
      u.uTime.value = t % 1000;
      // High; shut; low, a fifth of a second after; shut; high again.
      const up = 1 - smooth(5.4, 5.55, s) + smooth(9.8, 10, s), down = smooth(5.75, 5.9, s) - smooth(9.35, 9.5, s);
      u.uLid.value[0] = up * (1 - Math.max(dip(s, 1.3, 0.4), 0.3 * smooth(2.4, 4.6, s)));   // (narrowed while the head is over)
      u.uLid.value[1] = down * (1 - dip(s, 7.7, 0.35));
      u.uHere.value[0] = 1 - smooth(5.5, 6.1, s) + smooth(9.2, 9.8, s);
      u.uHere.value[1] = smooth(5.2, 5.8, s) - smooth(9.5, 9.9, s);
      u.uRoll.value[0] = s > 6 ? 0 : -(Math.sign(c.latchX) || 1) * 0.95 * smooth(2.2, 4.8, s);
      u.uRoll.value[1] = Math.sin(t * 0.63) * 0.07;
      if (hung === 'away') low.x = home.x + smooth(6.2, 9, s) * -0.2 * (Math.sign(c.latchX) || 1);   // it creeps along the floor
    };
  },
};
