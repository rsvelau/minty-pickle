// Small solid things for a clue, built up piece by piece into one mesh, their light and wear baked into the corners' colours. `tint`: the light's colour.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './relief.js';

export const parts = (tint = [1, 0.93, 0.82]) => {
  const list = [], M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  const put = (g, colour, warm = 0) => {
    g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); g.deleteAttribute('uv');
    const n = g.attributes.normal, p = g.attributes.position, c = new THREE.Color(colour), out = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { const old = 0.8 + 0.35 * noise(p.getX(i) * 23 + p.getZ(i) * 9, p.getY(i) * 7), l = (0.42 + 0.26 * n.getY(i) + 0.22 * n.getZ(i) - 0.2 * n.getX(i) * (warm ? 0 : 1)) * old + warm; out.set([c.r * l * tint[0], c.g * l * tint[1], c.b * l * tint[2]], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3)); list.push(g);
  };
  return {
    rod(a, b, r, c, seg = 5, r2 = r) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); put(new THREE.CylinderGeometry(r2, r, l, seg).translate(0, l / 2, 0).applyMatrix4(M.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).setPosition(A)), c); },
    box(w, h, d, at, rot, c) { put(new THREE.BoxGeometry(w, h, d).applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at)), c); },
    ring(R, r, at, c, seg = 10) { put(new THREE.TorusGeometry(R, r, 3, seg).applyMatrix4(M.makeRotationX(Math.PI / 2).setPosition(...at)), c); },
    geo(g, c) { put(g, c); },
    done: () => mergeGeometries(list),
  };
};
