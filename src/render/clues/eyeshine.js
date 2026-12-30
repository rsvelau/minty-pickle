// EY Eyes in the Dark (redesigned 2026-12-30; first at a door, moved to a window by the designer, because eyes need a
// great deal of dark round them or they look like a cartoon's). One of the board's own windows with every pane gone
// black, whatever is lit behind it, and a pair of eyes at the glass: higher than a man's, then, the moment they close,
// open in another pane down by the sill, then in a third, level with yours, where the head slowly tips over. Their
// breath clouds the glass, and is still there after they have gone.
// Only ever one pair at a time (designer), so it may be one thing or several. They turn after whoever looks, a moment
// late. From the other side of the window there is nothing, and the room keeps its own light.
//
// True of every holder: eyes that shine, nothing of the face.
import * as THREE from 'three';
import { clamp01 } from './relief.js';
import { breakable } from '../brokenGlass.js';

// The board's glass (render/board.js), metres: 6.3 wide, from the bulkhead to the wall's top.
const WIDE = 6.3, FOOT = 0.6, TOP = 2.6, GLASS_Z = 0.066;
// Where they come, for each pattern of bars: [across, up] high, low and level. A transom's little panes are the high ones.
const SPOTS = [
  [[-1.75, 2.43], [1.25, 0.98], [-1.1, 1.58]],
  [[2.1, 2.28], [-1.95, 0.98], [0.1, 1.58]],
  [[2.1, 2.43], [-1.75, 0.98], [0.45, 1.58]],
  [[-2.36, 2.28], [0.85, 0.98], [-0.79, 1.58]],
];
// When each is there, in a round of ROUND seconds.
const ROUND = 12, STAY = [[-0.15, 3.9], [4.15, 7.4], [7.65, 11.2]];

const pane = () => breakable(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uUp: { value: 1 }, uCam: { value: new THREE.Vector3(0, 2, 8) }, uAt: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector2(0.062, 0.108) }, uLid: { value: 1 }, uRoll: { value: 0 },
    uGaze: { value: new THREE.Vector2() }, uBreath: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uShow: { value: 1 }, uTall: { value: 1 }, uBare: { value: 0 } },
  vertexShader: `
    #include <common>
    uniform float uUp;
    attribute vec2 aGlass;
    varying vec2 vG;
    void main() {
      #include <begin_vertex>
      vG = vec2(aGlass.x, aGlass.y * uUp);     // on the glass, in true metres, though the wall is cut down
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    #include <common>
    uniform float uUp, uLid, uRoll, uShow, uTall, uBare;
    uniform vec3 uCam, uBreath[3];
    uniform vec2 uAt, uEye, uGaze;
    varying vec2 vG;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float smoke(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float cloud(vec2 p) { return smoke(p) * 0.55 + smoke(p * 2.3 + 7.0) * 0.3 + smoke(p * 5.1 + 3.0) * 0.15; }
    void main() {
      // The glass: black, with a little of the night lying on it, and years of dirt run down it.
      vec2 way = (vG - uCam.xy) / max(uCam.z, 0.5);
      float band = dot(vG, vec2(0.62, 0.78)) + way.x * 0.7 + way.y * 0.4;
      float sheen = smoothstep(0.55, 1.0, sin(band * 2.1) * 0.6 + sin(band * 5.3 + 1.0) * 0.4);
      vec3 rgb = vec3(0.0016, 0.0020, 0.0028) + vec3(0.0065, 0.0085, 0.012) * sheen;
      float foot = 0.72 * uUp, low = clamp((vG.y - foot) / max(0.01, 1.9 * uUp), 0.0, 1.0);
      float runs = smoothstep(0.62, 0.9, smoke(vec2(vG.x * 19.0, vG.y * 0.9))) * smoke(vec2(vG.x * 41.0, vG.y * 2.0 + 5.0));
      float dirt = smoothstep(0.45, 0.8, cloud(vG * vec2(3.0, 4.0)) + (1.0 - low) * 0.28 - 0.1) * (1.0 - low * 0.7);
      rgb += vec3(0.013, 0.0125, 0.011) * (dirt * 0.42 + runs * 0.5);

      // What is just the other side of it.
      float lid = uLid, c = cos(uRoll), sn = sin(uRoll), R = uEye.x;
      vec2 p = vG + clamp(way * 0.07, vec2(-0.05), vec2(0.05)) - uAt;
      p.y /= uTall;
      vec2 flat_ = p;
      p = mat2(c, -sn, sn, c) * p;
      float seen = 0.0;
      for (int k = 0; k < 2; k++) {
        float side = k == 0 ? -1.0 : 1.0;
        vec2 q = (p - vec2(side * uEye.y, 0.0)) / R;
        if (dot(q, q) > 30.0) continue;
        q.y += q.x * side * 0.07;
        float w = 1.0 - q.x * q.x / 1.5;
        float upper = mix(-0.80, 0.90, lid) * w - q.y, lower = q.y + 0.72 * w;
        float open = smoothstep(0.0, 0.10, min(upper, lower)) * step(abs(q.x), 1.23), here = smoothstep(0.02, 0.3, lid);
        vec2 e = q - uGaze * 0.5;
        float d = length(e), a = atan(e.y, e.x), veins = smoothstep(0.60, 0.8, smoke(vec2(a * 7.0 + d * 2.0, d * 1.6 + side * 5.0)));
        vec3 ball = mix(vec3(0.085, 0.072, 0.045), vec3(0.075, 0.014, 0.008), veins * 0.8) * (1.0 - 0.6 * dot(q, q) / 1.5);
        vec3 iris = mix(vec3(0.13, 0.085, 0.012), vec3(0.34, 0.27, 0.07), smoke(vec2(a * 14.0, d * 3.0))) * smoothstep(0.80, 0.60, d) * smoothstep(0.36, 0.54, d);
        vec3 shine = mix(vec3(0.10, 0.13, 0.03), vec3(0.62, 0.66, 0.32), smoothstep(0.46, 0.0, length(e - vec2(0.05, -0.10))));
        vec3 eye = mix(ball, iris, smoothstep(0.80, 0.72, d));
        eye = mix(eye, shine, smoothstep(0.47, 0.38, d));
        eye += vec3(0.75) * smoothstep(0.12, 0.05, length(q - vec2(-0.24, 0.30)));     // the wet
        eye *= 0.35 + 0.65 * smoothstep(0.0, 0.5, upper);                               // sunk under the lid
        float rim = smoothstep(0.22, 0.0, abs(min(upper, lower))) * step(abs(q.x), 1.3) * smoothstep(1.35, 0.8, abs(q.x)) * here;
        rgb += vec3(0.036, 0.014, 0.009) * rim * (1.0 - open);
        rgb += vec3(0.50, 0.55, 0.20) * exp(-dot(q, q) * 0.42) * 0.042 * here * (1.0 - open);
        rgb = mix(rgb, eye, open);
        seen = max(seen, max(open, exp(-dot(q, q) * 0.3) * here));
      }

      // Breath on the glass, a patch for each place they have been, and drops run out of it.
      float mist = 0.0;
      for (int i = 0; i < 3; i++) {
        vec2 b = vG - uBreath[i].xy;
        b.y /= uTall;
        float edge = length(b * vec2(1.0, 1.25)) + (cloud(vG * 7.0 + float(i) * 9.0) - 0.5) * 0.20;
        float patch_ = smoothstep(0.30, 0.05, edge / (0.55 + 0.45 * uBreath[i].z)) * uBreath[i].z;
        float drop = smoothstep(0.74, 0.95, smoke(vec2(vG.x * 46.0, float(i) * 3.0 + vG.y * 0.6))) * smoothstep(0.08, -0.05, b.y);
        mist = max(mist, patch_ * (0.72 + 0.28 * smoke(vG * 90.0)) * (1.0 - 0.75 * drop));
      }
      rgb = rgb * (1.0 - mist * 0.35) + vec3(0.050, 0.060, 0.068) * mist;

      gl_FragColor = vec4(rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float solid = mix(0.985, smoothstep(0.62, 0.15, length(flat_) + (cloud(vG * 5.0) - 0.5) * 0.3), uBare);
      gl_FragColor = vec4(gl_FragColor.rgb * mix(1.0, max(solid, seen), uBare), solid) * uShow;
    }`,
}));

const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dip = (t, at, len) => smooth(at, at + len * 0.35, t) - smooth(at + len * 0.55, at + len, t);   // 0, up to 1, and back
const there = ([from, to], s) => smooth(from, from + 0.15, s) - smooth(to - 0.15, to, s);
// The cloud their breath leaves: it comes up while they stay, and is some seconds going.
const breath = ([from, to], s) => Math.max(...[s, s + ROUND].map((q) => smooth(from + 0.5, from + 2.6, q) * (1 - smooth(to + 0.3, to + 5, q))));

export const eyeshine = {
  on: 'window',
  paint() {},
  prop(k, P, c) {
    const free = c.edge !== 'window', spots = free ? [[0.6, 1.95], [-0.5, 1.1], [0, 1.5]] : SPOTS[c.variant] ?? SPOTS[2];
    // Its face, and the top edge of the glass (which shows, lit, from above).
    const geo = new THREE.BufferGeometry(), w = WIDE / 2, quad = (a, b, d, e) => [a, b, d, a, d, e].flat();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      ...quad([-w, FOOT, GLASS_Z], [w, FOOT, GLASS_Z], [w, TOP + 0.004, GLASS_Z], [-w, TOP + 0.004, GLASS_Z]),
      ...quad([-w, TOP + 0.004, GLASS_Z], [w, TOP + 0.004, GLASS_Z], [w, TOP + 0.004, -GLASS_Z], [-w, TOP + 0.004, -GLASS_Z])], 3));
    const at = geo.attributes.position.array;
    geo.setAttribute('aGlass', new THREE.Float32BufferAttribute([...at].filter((_, i) => i % 3 !== 2), 2));
    const glass = free ? k.lay(P, geo, k.ground(pane())) : k.add(c.wall, geo, k.ground(pane()));
    glass.renderOrder = 4;   // (over the board's glass, under its bars)
    glass.castShadow = false;
    const u = glass.material.uniforms;
    u.uBare.value = free ? 1 : 0;   // a map with no window, or an old save: only the dark round them

    let spot = 0, was = null, last = 0, creep = 0;
    const eye = new THREE.Vector3(), place = () => {
      const up = u.uUp.value;
      u.uAt.value.set(spots[spot][0] + creep, spots[spot][1] * up);
      spots.forEach(([x, y], i) => { u.uBreath.value[i].x = x; u.uBreath.value[i].y = y * up - 0.17; });
    };
    glass.onBeforeRender = (_r, _s, camera) => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
      eye.setFromMatrixPosition(camera.matrixWorld); glass.worldToLocal(eye); eye.y *= u.uUp.value;
      u.uCam.value.copy(eye);
      u.uShow.value = clamp01((eye.z - 0.1) / 0.4);
      const x = eye.x - u.uAt.value.x, y = eye.y - u.uAt.value.y, far = Math.hypot(x, y, eye.z), level = Math.hypot(x, eye.z) || 1;
      // Seen from above they would be squashed, so they are drawn taller; from far off a little larger, to be seen at all.
      u.uTall.value = Math.min(1.4, Math.max(1, far / level));
      const big = Math.min(1.55, Math.max(1, far / 9)) * (spot === 2 ? 1.12 : 1);
      u.uEye.value.set(0.062 * big, 0.112 * big);
      const yaw = Math.atan2(x, eye.z), tilt = Math.atan2(y, level), f = 1 - Math.exp(-dt * 1.5);
      was ??= { yaw, tilt };
      was.yaw += (yaw - was.yaw) * f; was.tilt += (tilt - was.tilt) * f;
      u.uGaze.value.set(Math.max(-0.9, Math.min(0.9, (was.yaw - yaw) * 1.6)), Math.max(-0.6, Math.min(0.6, (was.tilt - tilt) * 1.6)));
      glass.material.uniformsNeedUpdate = true;
    };
    return (t) => {
      const s = ((t % ROUND) + ROUND) % ROUND, now = s > 11.6 ? 0 : s > 7.52 ? 2 : s > 4.02 ? 1 : 0;
      if (now !== spot) { spot = now; was = null; }   // (they come back already looking at you)
      u.uUp.value = c.wall.scale.y || 1;
      const lid = Math.max(...STAY.map((when) => there(when, s)), smooth(11.8, 11.98, s));
      u.uLid.value = lid * (1 - Math.max(dip(s, 1.7, 0.38), dip(s, 6.0, 0.35), 0.28 * smooth(8.4, 10.2, s)));   // (narrowed as the head goes over)
      u.uRoll.value = spot === 2 ? -0.8 * smooth(8.3, 10.4, s) : 0;
      creep = spot === 1 ? -0.3 * smooth(4.7, 7.2, s) : 0;
      STAY.forEach((when, i) => { u.uBreath.value[i].z = breath(when, s) * (0.86 + 0.14 * Math.sin(t * 2.1)); });
      place();
    };
  },
};
