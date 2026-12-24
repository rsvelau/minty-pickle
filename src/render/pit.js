// A hole in the ground: one flat piece whose shader looks down into it (where the ray from the eye meets the sides or the
// bottom), so nothing has to be cut out of the floor. Lit as the ground is, darker the deeper. Metres; y up.
import * as THREE from 'three';

// How far it reaches at angle `a` (tools/blender/make_hazard_props.py edge(), whose rims fit it: change both. Blender's y is
// the game's -z).
export const edge = (a) => 1.1 + 0.09 * Math.sin(2 * a + 1) + 0.07 * Math.sin(5 * a + 2.1);
export const PIT_R = 1.27;
// What its sides show, from the top: [the surface, how thick], what's under that, how thick, then the earth.
const LAYERS = {
  road: { top: ['#4a4c50', 0.1], mid: ['#8a8070', 0.28], deep: '#5a4632' },
  ground: { top: ['#33331f', 0.05], mid: ['#4a3828', 0.35], deep: '#5e4a34' },
  boards: { top: ['#a07c50', 0.04], mid: ['#4a3420', 0.3], deep: '#4c4034' },
};

export function pitGeometry(n = 40) {
  const pos = [0, 0, 0], index = [];
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, r = edge(a); pos.push(Math.cos(a) * r, 0, -Math.sin(a) * r); }
  for (let k = 0; k < n; k++) index.push(0, 1 + k, 1 + ((k + 1) % n));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
}

export function pitMaterial(kind, terrainify) {
  const { top, mid, deep } = LAYERS[kind], col = (c) => ({ value: new THREE.Color(c) });
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { pitTop: col(top[0]), pitMid: col(mid[0]), pitDeep: col(deep), pitAt: { value: new THREE.Vector2(top[1], mid[1]) } });
    sh.vertexShader = `varying vec2 vPit;\nvarying vec3 vPitRay;\n${sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vPit = position.xz;
  vPitRay = ( vec4( ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz, 0.0 ) * modelMatrix ).xyz;`)}`;
    sh.fragmentShader = `varying vec2 vPit;\nvarying vec3 vPitRay;\nuniform vec3 pitTop, pitMid, pitDeep;\nuniform vec2 pitAt;\n${sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 d = normalize( vPitRay );
    d.y = min( d.y, -0.02 );
    float R = ${PIT_R.toFixed(3)}, D = 2.7;
    float a = max( dot( d.xz, d.xz ), 1e-5 ), b = dot( vPit, d.xz ), c = dot( vPit, vPit ) - R * R;
    float t = ( -b + sqrt( max( b * b - a * c, 0.0 ) ) ) / a;
    float down = -d.y * t;
    float floorHit = step( D, down );
    t = mix( t, D / -d.y, floorHit );
    vec2 q = vPit + d.xz * t;
    float ang = atan( q.y, q.x );
    // Broken faces, no two the same shade, as everything here is flat-sided.
    float row = floor( down * 4.5 + 0.35 * sin( ang * 9.0 ) );
    vec2 face = vec2( floor( ang * 3.2 + row * 0.37 + 0.12 * sin( down * 17.0 ) ), row );
    float rough = fract( sin( dot( face, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    float dip = down + 0.05 * sin( ang * 7.0 ) + 0.03 * sin( ang * 19.0 );
    vec3 side = dip < pitAt.x ? pitTop : ( dip < pitAt.y ? pitMid : pitDeep );
    side *= 0.6 + 0.55 * rough;
    vec3 bed = pitDeep * ( 0.5 + 0.5 * step( 0.55, fract( sin( dot( floor( q * 5.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) ) );
    diffuseColor.rgb = mix( side, bed, floorHit ) * exp( -min( down, D ) * 1.9 );
  }`)}`;
  };
  mat.customProgramCacheKey = () => 'pit';
  terrainify(mat, { bridge: true });
  return mat;
}
