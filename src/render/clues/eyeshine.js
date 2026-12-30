// EY Eyes in the Dark (redesigned 2026-12-30; first at a door, moved to a window by the designer, because eyes need a
// great deal of dark round them or they look like a cartoon's). It is there only while it is being found (designer:
// "have it end and the scenery return to normal"; src/play/findActs.js plays it): the dark spreads over one of the
// board's own windows from where the eyes are, whatever is lit behind it; they watch whoever walks by, close, open in
// another pane; and when they are faced they draw back into the dark, which closes after them. The glass is the
// board's own again, with a little breath on it, and then not even that.
// Only ever one pair at a time (designer), so it may be one thing or several. From the other side of the window there
// is nothing, and the room keeps its own light.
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
// The patches of breath there can be on it at once.
const BREATHS = 2;

const pane = () => breakable(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uUp: { value: 1 }, uCam: { value: new THREE.Vector3(0, 2, 8) }, uAt: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector2(0.062, 0.108) }, uLid: { value: 1 }, uRoll: { value: 0 },
    uGaze: { value: new THREE.Vector2() }, uBreath: { value: Array.from({ length: BREATHS }, () => new THREE.Vector3()) }, uShow: { value: 1 }, uTall: { value: 1 }, uDark: { value: 0 }, uFar: { value: 0 }, uBeam: { value: new THREE.Vector3() } },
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
    uniform float uUp, uLid, uRoll, uShow, uTall, uDark, uFar;
    uniform vec3 uCam, uBreath[${BREATHS}], uBeam;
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
      p = mat2(c, -sn, sn, c) * p;
      float bright = (1.0 - uFar) * (1.0 - uFar), found = uBeam.z * exp(-dot(uAt - uBeam.xy, uAt - uBeam.xy) * 1.5);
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
        eye *= (0.35 + 0.65 * smoothstep(0.0, 0.5, upper)) * bright * (1.0 + 0.7 * found);                               // sunk under the lid
        float rim = smoothstep(0.22, 0.0, abs(min(upper, lower))) * step(abs(q.x), 1.3) * smoothstep(1.35, 0.8, abs(q.x)) * here;
        rgb += vec3(0.036, 0.014, 0.009) * rim * (1.0 - open) * bright;
        rgb += vec3(0.50, 0.55, 0.20) * exp(-dot(q, q) * 0.42) * 0.042 * here * (1.0 - open) * bright;
        rgb = mix(rgb, eye, open);
      }

      // Breath on the glass, a patch for each place they have been, and drops run out of it.
      float mist = 0.0;
      for (int i = 0; i < ${BREATHS}; i++) {
        vec2 b = vG - uBreath[i].xy;
        b.y /= uTall;
        float edge = length(b * vec2(1.0, 1.25)) + (cloud(vG * 7.0 + float(i) * 9.0) - 0.5) * 0.20;
        float patch_ = smoothstep(0.30, 0.05, edge / (0.55 + 0.45 * uBreath[i].z)) * uBreath[i].z;
        float drop = smoothstep(0.74, 0.95, smoke(vec2(vG.x * 46.0, float(i) * 3.0 + vG.y * 0.6))) * smoothstep(0.08, -0.05, b.y);
        mist = max(mist, patch_ * (0.72 + 0.28 * smoke(vG * 90.0)) * (1.0 - 0.75 * drop));
      }
      rgb = rgb * (1.0 - mist * 0.35) + vec3(0.050, 0.060, 0.068) * mist;
      // Their light on it: the dirt and the breath take it, the dark doesn't.
      float ring = length((vG - uBeam.xy) * vec2(1.0, 1.1));
      rgb += vec3(0.95, 0.88, 0.70) * uBeam.z * (exp(-ring * ring * 5.0) * (0.012 + 0.05 * dirt + 0.05 * runs + 0.035 * mist) + exp(-ring * ring * 160.0) * 0.05);
      #ifdef TONE_MAPPING
        rgb *= 1.6 / max(1.6, toneMappingExposure);   // (a scene in a dark place is filmed brighter: the glass stays black)
      #endif

      // How far the dark has spread from where they are, its edge like smoke; past it the board's own glass, with only
      // the breath on it.
      float reach_ = length((vG - uAt) * vec2(1.0, 1.5)) + (cloud(vG * 1.7) - 0.5) * 1.5;
      float dark = smoothstep(0.0, 1.1, uDark * 8.6 - reach_ - 0.4) * 0.985;
      float solid = max(dark, mist * 0.3);
      rgb = mix(vec3(0.20, 0.23, 0.25), rgb, clamp(dark / max(solid, 0.001), 0.0, 1.0));
      gl_FragColor = vec4(rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * solid * uShow;
    }`,
}));

export const eyeshine = {
  on: 'window',
  passing: true,     // nothing of it stays on the board (render/discoveries.js)
  paint() {},
  // `c.show`: what the scene sets, each frame. dark, lid, far (how deep in it they have drawn back), mist (a patch for each
  // place), beam: 0 to 1; eyes: which of `spots` they are at; look: the world point they watch (null: whoever is looking).
  prop(k, P, c) {
    if (c.edge !== 'window') return null;      // no glass, no eyes: only the card says it (an old save, a map of the editor's)
    const spots = SPOTS[c.variant] ?? SPOTS[2];
    const show = c.show = { spots, dark: 1, lid: 1, far: 0, roll: 0, eyes: 0, creep: 0, mist: [0, 0], breathAt: [0, 2], look: null, beam: new THREE.Vector3() };
    // Its face, and the top edge of the glass (which shows, lit, from above).
    const geo = new THREE.BufferGeometry(), w = WIDE / 2, quad = (a, b, d, e) => [a, b, d, a, d, e].flat();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      ...quad([-w, FOOT, GLASS_Z], [w, FOOT, GLASS_Z], [w, TOP + 0.004, GLASS_Z], [-w, TOP + 0.004, GLASS_Z]),
      ...quad([-w, TOP + 0.004, GLASS_Z], [w, TOP + 0.004, GLASS_Z], [w, TOP + 0.004, -GLASS_Z], [-w, TOP + 0.004, -GLASS_Z])], 3));
    const at = geo.attributes.position.array;
    geo.setAttribute('aGlass', new THREE.Float32BufferAttribute([...at].filter((_, i) => i % 3 !== 2), 2));
    const glass = k.add(c.wall, geo, k.ground(pane()));
    glass.renderOrder = 4;   // (over the board's glass, under its bars)
    glass.castShadow = false;
    const u = glass.material.uniforms;
    let spot = -1, was = null, last = 0;
    const eye = new THREE.Vector3(), seen = new THREE.Vector3();
    glass.onBeforeRender = (_r, _s, camera) => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
      eye.setFromMatrixPosition(camera.matrixWorld); glass.worldToLocal(eye); eye.y *= u.uUp.value;
      u.uCam.value.copy(eye);
      u.uShow.value = clamp01((eye.z - 0.1) / 0.4);
      const x = eye.x - u.uAt.value.x, y = eye.y - u.uAt.value.y, far = Math.hypot(x, y, eye.z), level = Math.hypot(x, eye.z) || 1;
      // Seen from above they would be squashed, so they are drawn taller; from far off a little larger, to be seen at all.
      u.uTall.value = Math.min(1.4, Math.max(1, far / level));
      const big = Math.min(1.55, Math.max(spot === 2 ? 1.4 : 1.15, far / 8)) * (1 - 0.62 * show.far);
      u.uEye.value.set(0.062 * big, 0.112 * big);
      // Where they look, as it shows from here: straight out of the glass at the camera, or off to whoever they watch.
      const yaw = Math.atan2(x, eye.z), tilt = Math.atan2(y, level);
      let gx = 0, gy = 0;
      if (show.look) {
        glass.worldToLocal(seen.copy(show.look)); seen.y *= u.uUp.value;
        const sx = seen.x - u.uAt.value.x, sy = seen.y - u.uAt.value.y;
        gx = Math.atan2(sx, Math.max(0.3, seen.z)) - yaw; gy = Math.atan2(sy, Math.hypot(sx, seen.z)) - tilt;
      } else {
        const f = 1 - Math.exp(-dt * 1.5);
        was ??= { yaw, tilt };
        was.yaw += (yaw - was.yaw) * f; was.tilt += (tilt - was.tilt) * f;
        gx = was.yaw - yaw; gy = was.tilt - tilt;
      }
      u.uGaze.value.set(Math.max(-0.85, Math.min(0.85, gx * 0.9)), Math.max(-0.55, Math.min(0.55, gy * 0.9)));
      glass.material.uniformsNeedUpdate = true;
    };
    return () => {
      if (show.eyes !== spot) { spot = show.eyes; was = null; }   // (they come back already looking)
      const up = u.uUp.value = c.wall.scale.y || 1;
      u.uAt.value.set(spots[spot][0] + show.creep, spots[spot][1] * up);
      u.uDark.value = show.dark; u.uLid.value = show.lid; u.uFar.value = show.far; u.uRoll.value = show.roll;
      u.uBeam.value.set(show.beam.x, show.beam.y * up, show.beam.z);
      show.breathAt.forEach((n, i) => u.uBreath.value[i].set(spots[n][0], spots[n][1] * up - 0.27, show.mist[i]));
      glass.visible = show.dark > 0.001 || show.mist.some((x) => x > 0.01);
    };
  },
};
