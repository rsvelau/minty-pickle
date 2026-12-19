// The window glass burst (props/glass-burst.glb, docs/BLENDER_ASSETS.md P1-E): 30 shards (`shard_01`..`shard_30`,
// each its own object, its origin its own centre) in the plane of a pane facing +X, and the `remnant` left in the
// frame. burstMotion(model) returns burst(k), k from 0 to 1 over BURST_TIME seconds (a cutscene's act, eased
// linear): the shards fly out along +X (the way the wolf leaps), spread from the impact, tumble, fall and lie flat
// on the ground `floor` metres below the pane's centre. The remnant stays. All in the model's own metres.
import * as THREE from 'three';

export const BURST_TIME = 1.4;   // seconds the act should last (the shards are all down by then)
const G = 9.8;

export function burstMotion(model, { floor = -1.5, seed = 7 } = {}) {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
  const shards = [];
  model.traverse((o) => { if (/^shard_/.test(o.name)) shards.push(o); });
  const fly = shards.map((o) => {
    const p0 = o.position.clone(), q0 = o.quaternion.clone();
    const r = Math.hypot(p0.y, p0.z) || 1;
    const v = new THREE.Vector3(2.2 + rnd() * 3.2, 0.6 + rnd() * 1.6 + (p0.y / r) * 1.2, (p0.z / r) * (0.6 + rnd() * 1.4));
    const axis = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    const spin = 7 + rnd() * 12;
    // When it lands (y reaches the floor), it stops there, lying flat at a random turn.
    const y0 = p0.y - floor - 0.004;
    const land = (v.y + Math.sqrt(v.y * v.y + 2 * G * Math.max(0, y0))) / G;
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * Math.PI * 2, Math.PI / 2));
    return { o, p0, q0, v, axis, spin, land, flat };
  });
  const q = new THREE.Quaternion();
  return function burst(k) {
    const t = Math.max(0, k) * BURST_TIME;
    for (const f of fly) {
      const u = Math.min(t, f.land);
      f.o.position.set(f.p0.x + f.v.x * u, f.p0.y + f.v.y * u - 0.5 * G * u * u, f.p0.z + f.v.z * u);
      if (t >= f.land) f.o.quaternion.copy(f.flat);
      else f.o.quaternion.copy(f.q0).premultiply(q.setFromAxisAngle(f.axis, f.spin * u));
    }
  };
}
