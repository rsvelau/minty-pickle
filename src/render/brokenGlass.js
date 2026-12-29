// Holes in the board's window glass (the evidence redesign, designer, 2026-12-29: what dresses a window must mesh with
// it). The glass of every window is one instanced mesh (render/board.js); a broken pane is that same glass with a
// jagged hole left out by its material, so what shows through it is really what is behind it. render/discoveries.js says
// each frame which windows are broken (`holes`), render/clues/glassOut.js draws the broken edge round the same rim.

// The rim's corners: [which of STEPS equal steps round the hole, how far out], 1 being the hole's own half width or
// height; glass breaks in straight lines between them. The short ones are teeth still standing in it; along the bottom
// it is broken out down to the sill.
const STEPS = 56;
const CORNERS = [[0, 0.95], [3, 1.10], [5, 0.80], [6, 1.08], [9, 1.24], [12, 1.02], [14, 0.50], [15, 1.00], [17, 1.10], [19, 0.95], [21, 0.28],
  [22, 0.94], [25, 1.18], [27, 0.78], [28, 1.00], [31, 1.04], [33, 0.68], [34, 1.02], [36, 1.20], [38, 1.50], [40, 0.90], [41, 1.40], [46, 1.45],
  [47, 0.74], [48, 1.42], [52, 1.12], [54, 0.66]];
export const RIM = Array.from({ length: STEPS }, (_, i) => {
  const k = CORNERS.findLastIndex(([at]) => at <= i), [a, r] = CORNERS[k], [b, q] = CORNERS[k + 1] ?? [STEPS, CORNERS[0][1]];
  const w = (n) => Math.sin(n / STEPS * Math.PI * 2);
  return r * q * w(b - a) / (r * w(i - a) + q * w(b - i));   // where that step's ray meets the straight line
});
const MAX = 2, TAU = Math.PI * 2;
// Is a spot inside it? (x, y from the hole's middle, in half widths and half heights.)
export function inHole(x, y) {
  const n = RIM.length, a = ((Math.atan2(y, x) / TAU + 1) % 1) * n, i = Math.floor(a) % n, j = (i + 1) % n;
  const [ax, ay] = rimAt(i), [bx, by] = rimAt(j);
  return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0;
}
export const rimAt = (i) => { const a = i / RIM.length * TAU, r = RIM[i % RIM.length]; return [Math.cos(a) * r, Math.sin(a) * r]; };

// The hole for a window as the board builds it (render/board.js: 6.3 m of glass over a 0.6 m sill, its bars by
// `variant`), in metres: its middle, half sizes, and the pane it is in (half width, bottom, top). One pane breaks; the
// bars stand.
export function holeIn(variant = 2) {
  const n = [2, 3, 1, 4][variant] ?? 1, w = 6.3 / n, bottom = 0.72, top = variant === 0 || variant === 2 ? 2.15 : 2.6;
  const half = w / 2 - 0.05;
  return { u: n % 2 ? 0 : w / 2, v: (bottom + top) / 2, rx: Math.min(1.2, half * 0.9), ry: (top - bottom) / 2 * 0.92, half, bottom, top };
}

const uniforms = { uHoles: { value: 0 }, uHoleAt: { value: new Float32Array(MAX * 4) }, uHoleMid: { value: new Float32Array(MAX * 4) },
  uHoleSize: { value: new Float32Array(MAX * 4) }, uHoleTop: { value: new Float32Array(MAX * 2) } };
export const holes = {
  clear() { uniforms.uHoles.value = 0; },
  // hole: holeIn(); (x, y, z): the foot of the window's middle in the world, (ax, az) the way it runs there (length 1),
  // and how long a metre is, across and up (the cut-away view lowers the walls).
  add(hole, x, y, z, ax, az, across, up) {
    const i = uniforms.uHoles.value;
    if (i >= MAX) return;
    uniforms.uHoles.value = i + 1;
    uniforms.uHoleAt.value.set([x, z, ax / across, az / across], i * 4);
    uniforms.uHoleMid.value.set([y, 1 / up, hole.u, hole.v], i * 4);
    uniforms.uHoleSize.value.set([hole.rx, hole.ry, hole.half, 0], i * 4);
    uniforms.uHoleTop.value.set([hole.bottom, hole.top], i * 2);
  },
};
// A glass material that leaves the holes out.
export function breakable(mat) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat), n = RIM.length;
  mat.onBeforeCompile = function glassOBC(sh, renderer) {
    was.call(this, sh, renderer);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlassWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 glassWP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          glassWP = instanceMatrix * glassWP;
        #endif
        vGlassWP = (modelMatrix * glassWP).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vGlassWP;
        uniform int uHoles;
        uniform vec4 uHoleAt[${MAX}], uHoleMid[${MAX}], uHoleSize[${MAX}];
        uniform vec2 uHoleTop[${MAX}];
        const float RIM[${n}] = float[${n}](${RIM.map((r) => r.toFixed(4)).join(', ')});
        bool inHole(vec2 p) {
          float a = fract(atan(p.y, p.x) / 6.2831853 + 1.0) * ${n}.0;
          int i = int(a) % ${n}, j = (i + 1) % ${n};
          float ai = float(i) * ${(TAU / n).toFixed(7)}, aj = float(i + 1) * ${(TAU / n).toFixed(7)};
          vec2 q = vec2(cos(ai), sin(ai)) * RIM[i], e = vec2(cos(aj), sin(aj)) * RIM[j] - q;
          return e.x * (p.y - q.y) - e.y * (p.x - q.x) > 0.0;
        }`)
      .replace('void main() {', `void main() {
        for (int i = 0; i < ${MAX}; i++) {
          if (i >= uHoles) break;
          vec2 d = vGlassWP.xz - uHoleAt[i].xy, run = uHoleAt[i].zw;
          if (abs(d.x * run.y - d.y * run.x) > 0.3) continue;   // (another window)
          float u = dot(d, run) - uHoleMid[i].z, v = (vGlassWP.y - uHoleMid[i].x) * uHoleMid[i].y;
          if (abs(u) < uHoleSize[i].z && v > uHoleTop[i].x - 0.2 && v < uHoleTop[i].y && inHole(vec2(u / uHoleSize[i].x, (v - uHoleMid[i].w) / uHoleSize[i].y))) discard;
        }`);
  };
  mat.customProgramCacheKey = () => `${key}|broken`;
  return mat;
}
