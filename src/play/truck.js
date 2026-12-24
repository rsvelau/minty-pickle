// The Decrepit Truck on the board (docs/EVENT_SCENES.md): tools/blender/make_truck.py's parts on their hinges, one headlight,
// and what's left of it. In metres, facing +z, the driver's side at +x.
import * as THREE from 'three';
import { m } from '../core/scale.js';

export const TRUCK_PROPS = 'truck';
export const TRUCK_PARTS = new Set(['cab', 'bed', 'doorl', 'doorr', 'bonnet', 'wheel']);
// Where they stand to get in: beside the driver's door, facing it (metres from its middle).
export const TRUCK_SIDE = { x: 1.5, z: -0.02 };
export const TRUCK_TOP = 1.95;
const DOOR = 1.15, LAMP = [0.6, 0.76, 2.31], R = 0.36, STARTS = 1.9;   // radians; metres; seconds for the engine to catch

export function createTruck({ characters, terrainify, sound = () => {} }) {
  const mat = (opts) => { const x = new THREE.MeshBasicMaterial(opts); terrainify(x, { bridge: true }); return x; };
  const part = (name) => { const o = characters.propPart(TRUCK_PROPS, name); o?.scale.setScalar(1); return o; };
  // Null until its model is here.
  function make() {
    const cab = part('cab');
    if (!cab) return null;
    const root = new THREE.Group(), body = new THREE.Group();
    root.scale.setScalar(m(1));
    root.add(body);
    body.add(cab, part('bed'));
    const hung = (name, x, y, z) => { const h = new THREE.Group(); h.position.set(x, y, z); h.add(part(name)); body.add(h); return h; };
    const door = hung('doorl', 0.86, 1, 0.72), bonnet = hung('bonnet', 0, 1.03, 0.76), wheels = [];
    hung('doorr', -0.86, 1, 0.72);
    for (const x of [0.8, -0.8]) for (const z of [1.59, -1.49]) { const w = part('wheel'), h = new THREE.Group(); h.position.set(x, R, z); if (x < 0) h.rotation.y = Math.PI; h.add(w); root.add(h); wheels.push({ w, s: Math.sign(x), h }); }
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.066, 14), mat({ color: 0xffe2a0 })), glow = mat({ color: 0xffd890, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    lens.position.set(...LAMP); body.add(lens);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.85, 4.2, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 2.1), glow);
    beam.position.set(...LAMP); beam.rotation.x = 0.1; body.add(beam);
    const steam = Array.from({ length: 5 }, (_, k) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), mat({ color: 0xb8bcc0, transparent: true, opacity: 0, depthWrite: false })); o.userData.k = k / 5; root.add(o); return o; });
    root.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; });
    let t = 0, starting = null, on = false, light = 0, dead = false, shake = 0;
    const said = new Set();
    const truck = {
      root,
      open(k) { door.rotation.y = -DOOR * k; },
      // It coughs, coughs again, and catches. `running`: straight to it.
      start() { starting = 0; said.clear(); },
      run() { on = true; },
      get starting() { return starting !== null; }, get on() { return on; },
      // Along the road by `d` metres.
      roll(d) { for (const { w, s } of wheels) w.rotation.x += (s * d) / R; shake = 0.4; },
      // Dead for good; `hit`: into something.
      wreck(hit) {
        dead = true; on = false; starting = null; light = 0;
        bonnet.rotation.set(hit ? -0.75 : -0.12, hit ? 0.06 : 0, hit ? 0.09 : 0.02);
        wheels[0].h.rotation.z = hit ? 0.3 : 0.12;
        body.rotation.set(0.02, 0, hit ? -0.045 : -0.02);
        truck.open(0.22);
      },
      get dead() { return dead; },
      tick(dt) {
        t += dt;
        if (starting !== null) {
          const was = starting;
          starting += dt;
          for (const [at, what] of [[0.05, 'truck-cough'], [0.75, 'truck-cough'], [1.4, 'truck']]) if (starting >= at && !said.has(at)) { said.add(at); sound(what); }
          const k = starting < 0.5 ? 1 - starting / 0.5 : starting > 0.75 && starting < 1.25 ? 1 - (starting - 0.75) / 0.5 : 0;
          light = starting > 1.4 ? 1 : k > 0.3 ? 0.25 + 0.3 * Math.sin(t * 60) : 0;
          shake = starting > 1.4 ? 1.4 : k;
          if (was < STARTS && starting >= STARTS) { starting = null; on = true; }
        } else light += ((on ? 1 : 0) - light) * Math.min(1, dt * 10);
        shake = Math.max(on ? 0.3 : 0, shake - dt * 1.5);
        if (!dead) body.position.y = Math.sin(t * 47) * 0.012 * shake;
        lens.material.color.setRGB(0.12 + 0.88 * light, 0.11 + 0.78 * light, 0.09 + 0.54 * light);
        glow.opacity = 0.11 * Math.max(0, light);
        beam.visible = light > 0.02;
        for (const o of steam) {
          const u = (t * 0.28 + o.userData.k) % 1;
          o.visible = dead;
          o.position.set(0.25 * Math.sin(9 * o.userData.k + t * 0.4), 1.05 + u * 1.5, 1.5 + 0.2 * Math.cos(7 * o.userData.k));
          o.scale.setScalar(0.35 + u * 1.3);
          o.material.opacity = 0.2 * Math.sin(Math.PI * u);
        }
      },
    };
    truck.tick(0);
    return truck;
  }
  return { make };
}
