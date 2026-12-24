// What happens at the two Decision cards that are places (placeSights.js, docs/EVENT_SCENES.md): acts as in eventActs.js.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => { const u = Math.min(1, Math.max(0, k)); return u * u * (3 - 2 * u); };
const past = (kit, t, a, b) => ((t - kit.ev[a]) / (kit.ev[b] - kit.ev[a]));

export const PLACE_ACTS = {
  // The lintel goes, then the beams, across the doorway: a gap left low on one side of them.
  roof(kit) {
    const { root, stand, once, sound, rnd } = kit;
    stand.position.set(0, 0, 1);
    const beams = [[0.05, 0.86, 0.78, 0.62, 0], [0.12, 1.34, 0.86, -0.3, 0.12], [-0.1, 1.7, 1.5, 0.16, 0.3]].map(([x, y, z, tilt, late]) => { const o = kit.part('beam'); o.scale.x *= 0.8; root.add(o); return { o, x, y, z, tilt, late }; });
    const heap = kit.part('rubble'); heap.position.set(0, 0, 0.92); root.add(heap);
    const dust = [], puff = (n, at, size) => { for (let k = 0; k < n; k++) { const o = kit.shape(new THREE.IcosahedronGeometry(0.16, 1), 0x8a8478, { clear: 0.72 }); o.position.set(at.x + rnd(-0.7, 0.7), at.y + rnd(-0.1, 0.5), at.z + rnd(-0.2, 0.2)); root.add(o); dust.push({ o, v: V(rnd(-0.3, 0.3), rnd(0.1, 0.35), rnd(-0.45, -0.05)), age: 0, size: size * rnd(0.7, 1.3) }); } };
    const bits = (n, y) => { for (let k = 0; k < n; k++) { const r = rnd(0.02, 0.05); kit.fling(kit.shape(new THREE.BoxGeometry(r, r, r * 1.4), k % 2 ? 0x8a8478 : 0x6a4030), V(rnd(-0.6, 0.6), y, rnd(0.6, 1)), V(rnd(-0.5, 0.5), rnd(-0.5, 0.2), rnd(-0.5, 0.1)), r / 2, V(rnd(-6, 6), rnd(-6, 6), 0)); } };
    let down = 0;
    return (dt, t) => {
      once('crack', () => { sound('timber'); bits(5, 2.3); });
      once('land', () => { sound('blocked'); puff(9, V(0, 0.3, 0.85), 1.5); bits(9, 1.5); });
      once('go', () => sound('footstep'));
      once('more', () => { sound('timber'); bits(8, 2.2); puff(6, V(0, 0.5, 0.95), 1.3); });
      if (kit.done.land || kit.stage !== 'find') down = 1; else if (t >= kit.ev.fall) down = Math.max(0, past(kit, t, 'fall', 'land'));
      const last = kit.stage === 'pass' ? ease((t - kit.ev.more) / 0.35) : 0;
      beams.forEach((b, k) => {
        const late = k === 2 ? last : Math.min(1, Math.max(0, down * 1.2 - b.late)) ** 2;
        b.o.visible = late > 0;
        b.o.position.set(b.x, (k === 2 ? 0.62 : b.y) + (1 - late) * (2.4 - b.y), k === 2 ? 0.95 : b.z);
        b.o.rotation.z = b.tilt * late;
      });
      heap.visible = down >= 1; heap.scale.setScalar(1);
      for (const d of dust) { d.age += dt; d.o.position.addScaledVector(d.v, dt * Math.max(0, 1 - d.age * 0.6)); d.o.scale.setScalar(d.size * (0.5 + d.age) * Math.max(0.001, 1 - d.age / 2.2)); d.o.visible = d.age < 2.2; }
      // Through it.
      if (kit.stage === 'pass') kit.place(2.05 * ease((t - kit.ev.go) / (kit.ev.through - kit.ev.go)), 0, 0);
    };
  },
  // A jar rolls to the end of a shelf, and off it.
  shelf(kit) {
    const { root, stand, once, sound, rnd } = kit, jar = kit.part('jar'), lip = V(-0.18, 1.483, 0.78);
    stand.position.set(0, 0, 0.72);
    jar.rotation.x = Math.PI / 2; jar.rotation.order = 'YXZ';
    root.add(jar);
    let off = 0;
    return (dt, t) => {
      once('bump', () => sound('blocked'));
      once('roll', () => sound('reload'));
      once('smash', () => {
        sound('smash'); jar.visible = false;
        for (let k = 0; k < 16; k++) { const r = rnd(0.015, 0.045), o = kit.shape(new THREE.TetrahedronGeometry(r), 0x8fb0a8, { glow: 0.15, clear: 0.35 }); kit.fling(o, V(-0.05 + rnd(-0.04, 0.04), 0.06, 0.5), V(rnd(-1.1, 1.1), rnd(0.6, 1.7), rnd(-0.9, 0.7)), r * 0.4, V(rnd(-9, 9), rnd(-9, 9), 0)); }
      });
      if (kit.stage === 'find' && !kit.done.smash) {
        const r = t < kit.ev.roll ? 0 : Math.min(1, (t - kit.ev.roll) / ((kit.ev.smash - kit.ev.roll) * 0.42)), f = Math.max(0, (t - kit.ev.roll) / (kit.ev.smash - kit.ev.roll) - 0.42) / 0.58;
        jar.position.set(lip.x + 0.13 * r, lip.y - 1.43 * f * f, lip.z - 0.13 * r - 0.15 * f);
        jar.rotation.z = 0; jar.rotation.x = Math.PI / 2 - 2.4 * r - 3 * f;
      } else if (kit.stage !== 'find') jar.visible = false;
      once('down', () => sound('rustle'));
      if (kit.stage === 'hide') { const k = ease((t - kit.ev.down * 0.4) / (kit.ev.down * 1.0)); kit.place(0.62 * k, 0, -0.5 * k, true, 1.02 * k); }     // (round the end of it)
      once('scare', () => sound('scream'));
      if (kit.stage === 'heads' || kit.stage === 'tails') {
        off += dt;
        const end = kit.stage === 'tails' ? kit.ev.scare : Infinity, far = 0.5 * Math.max(0, Math.min(t, end) - 0.3) * (kit.short() ? 1.8 : 1), way = -2.3 * ease(off / 0.5);
        kit.place(Math.cos(-2.3) * far, 0, way, true, Math.sin(-2.3) * far);
      }
    };
  },
};
