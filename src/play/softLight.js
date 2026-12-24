// Light in the air with no edge to it, for additive materials with vertexColors: shapes that fade to black.
import * as THREE from 'three';

// `k(x, y, z)`: how bright a corner is, 0 to 1.
export function fade(geo, k) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let n = 0; n < p.count; n++) c.fill(Math.max(0, Math.min(1, k(p.getX(n), p.getY(n), p.getZ(n)))), n * 3, n * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
// A pool on the ground, bright in the middle.
export const poolOf = (r) => fade(new THREE.RingGeometry(0.001, r, 28, 5).rotateX(-Math.PI / 2).translate(0, 0.03, 0), (x, y, z) => { const u = 1 - Math.hypot(x, z) / r; return u * (2 - u); });
// A glow round a lamp: a disc that turns to whoever looks at it, a little nearer them than the lamp (see `halo`).
export const softBall = (r) => fade(new THREE.RingGeometry(0.001, r, 24, 7), (x, y) => (1 - Math.hypot(x, y) / r) ** 2);
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), K = new THREE.Vector3(), E = new THREE.Vector3();
export function halo(mesh, r) {
  mesh.onBeforeRender = (renderer, scene, camera) => {
    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(P, Q, K);
    camera.getWorldPosition(E).sub(P).normalize();
    mesh.matrixWorld.compose(P.addScaledVector(E, K.x * r * 0.5), camera.getWorldQuaternion(Q), K);
  };
  return mesh;
}
