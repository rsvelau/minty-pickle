// Floodwater over some of the board's spaces: one sheet, a hand's breadth deep, that spreads from where it comes from and
// stops raggedly at its edge (docs/EVENT_SCENES.md). Board units.
import * as THREE from 'three';

const N = 6;           // each space, this many a side
// `cells`: [{ x, z, y }] the middles of the wet spaces; `wet(x, z)`: is there water in the space there; `from`: the source.
export function floodGeometry(cells, wet, depth, from) {
  const pos = [], edge = [], far = [], index = [];
  for (const c of cells) {
    const at = pos.length / 3;
    // How near this point is to a dry space (up to half a space).
    const dry = [];
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) if ((dx || dz) && !wet(c.x + dx, c.z + dz)) dry.push([dx, dz]);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N - 0.5, v = j / N - 0.5;
      let d = 0.5;
      for (const [dx, dz] of dry) d = Math.min(d, Math.hypot(dx ? 0.5 - dx * u : 0, dz ? 0.5 - dz * v : 0));
      pos.push(c.x + u, c.y + depth, c.z + v);
      edge.push(d);
      far.push(Math.hypot(c.x + u - from.x, c.z + v - from.z));
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = at + j * (N + 1) + i; index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('wetEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('wetFar', new THREE.Float32BufferAttribute(far, 1));
  g.setIndex(index);
  return g;
}

// `time`: { value } seconds, shared. userData.spread: { value } how far it has come (board units).
export function floodMaterial(time, terrainify) {
  const spread = { value: 0 };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { floodTime: time, floodSpread: spread });
    sh.vertexShader = `attribute float wetEdge, wetFar;\nvarying float vEdge, vFar;\nvarying vec2 vWet;\n${sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vEdge = wetEdge; vFar = wetFar; vWet = terrainWorld.xz;`)}`;
    sh.fragmentShader = `varying float vEdge, vFar;\nvarying vec2 vWet;\nuniform float floodTime, floodSpread;\n${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vWet * 7.0;
    float wob = 0.5 * sin( p.x * 1.3 + sin( p.y * 0.9 ) ) + 0.5 * sin( p.y * 1.7 + 1.3 * sin( p.x * 0.6 ) );
    float a = smoothstep( 0.03, 0.055, vEdge + 0.035 * wob ) * smoothstep( 0.0, 0.05, floodSpread - vFar - 0.05 * wob );
    // Slow ripples, their crests in flat strokes.
    float w = sin( p.x * 4.1 + floodTime * 1.3 + 1.7 * sin( p.y * 1.7 - floodTime * 0.6 ) ) + sin( p.y * 5.3 - floodTime * 1.1 + 1.5 * sin( p.x * 2.3 + floodTime * 0.5 ) );
    float crest = 1.0 - smoothstep( 0.03, 0.1, abs( w - 1.05 ) ), dip = 1.0 - smoothstep( -0.9, -0.8, w );
    float foam = 1.0 - smoothstep( 0.02, 0.05, floodSpread - vFar - 0.05 * wob - 0.03 );
    vec3 c = mix( vec3( 0.022, 0.056, 0.08 ), vec3( 0.014, 0.04, 0.062 ), dip );
    c = mix( c, vec3( 0.2, 0.25, 0.27 ), max( crest * 0.5, foam * 0.8 ) );
    diffuseColor = vec4( c, a * mix( 0.72, 0.85, max( crest, foam ) ) );
  }`)}`;
  };
  mat.customProgramCacheKey = () => 'flood';
  terrainify(mat, { bridge: true });
  mat.userData.spread = spread;
  return mat;
}
